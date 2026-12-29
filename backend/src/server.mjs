import http from 'node:http';
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JsonStore } from './store.mjs';
import { hashPassword, verifyPassword, signToken, verifyToken, publicUser } from './auth.mjs';
import { AlKiswahAdapter } from './providers/alkiswah.mjs';
import { PlatnovaAdapter } from './providers/platnova.mjs';
import { findCatalogueItem, priceItem, publicCatalogue } from './catalogue.mjs';
import { adminActivity, adminBookingDetail, adminBookings, adminCatalogue, adminCustomers, adminLedger, adminOrders, adminQuotes, adminSettings, adminSummary, adminSuppliers, isAdminRequest } from './admin.mjs';
import { ADMIN_PAGE_HTML } from './admin-page.mjs';

const ref = (prefix) => `${prefix}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

function timingSafeHexEqual(a, b) {
  try {
    const x = Buffer.from(String(a || ''), 'hex'), y = Buffer.from(String(b || ''), 'hex');
    return x.length > 0 && x.length === y.length && crypto.timingSafeEqual(x, y);
  } catch { return false; }
}
/** Al Kiswah signature: header "t=<unix>,v1=<hmac hex>" over "<t>.<rawBody>". */
export function verifyAlKiswahSignature(raw, header, secret, nowSeconds = Math.floor(Date.now() / 1000)) {
  if (!secret || !header) return false;
  const parts = Object.fromEntries(String(header).split(',').map(p => { const i = p.indexOf('='); return [p.slice(0, i).trim(), p.slice(i + 1).trim()]; }));
  if (!parts.t || !parts.v1 || Math.abs(nowSeconds - Number(parts.t)) > 300) return false;
  const expected = crypto.createHmac('sha256', secret).update(`${parts.t}.${raw}`).digest('hex');
  return timingSafeHexEqual(parts.v1, expected);
}
/** Mock payment signature: hex HMAC-SHA256 of the raw body. */
export function verifyPaymentSignature(raw, header, secret) {
  if (!secret || !header) return false;
  const expected = crypto.createHmac('sha256', secret).update(raw).digest('hex');
  return timingSafeHexEqual(String(header).trim(), expected);
}


const APP_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'app');
const MIME = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.json':'application/json', '.css':'text/css', '.png':'image/png', '.jpg':'image/jpeg', '.svg':'image/svg+xml', '.ico':'image/x-icon' };
function serveApp(reqPath, res, send) {
  const rel = decodeURIComponent(reqPath.replace(/^\/app\/?/, '')) || 'index.html';
  const file = path.normalize(path.join(APP_DIR, rel));
  const target = file.startsWith(APP_DIR) && fs.existsSync(file) && fs.statSync(file).isFile() ? file : path.join(APP_DIR, 'index.html');
  if (!fs.existsSync(target)) return false;
  send(res, 200, fs.readFileSync(target), MIME[path.extname(target)] || 'application/octet-stream');
  return true;
}

export function createApp({ store, env = process.env, alkiswah, platnova } = {}) {
  const authSecret = env.AUTH_SECRET || 'dev-only-change-me';
  if (!env.AUTH_SECRET) console.warn('[najbair] AUTH_SECRET not set: using dev-only secret. Set it in production.');
  const db = store || new JsonStore(env.DATA_FILE || path.join(process.cwd(), 'data', 'db.json'));
  const providers = {
    alkiswah: alkiswah || new AlKiswahAdapter({ apiKey: env.ALKISWAH_API_KEY || '', baseUrl: env.ALKISWAH_BASE_URL || undefined }),
    platnova: platnova || new PlatnovaAdapter({ apiKey: env.PLATNOVA_API_KEY || '', baseUrl: env.PLATNOVA_BASE_URL || '' }),
  };

  const send = (res, status, body, type = 'application/json') => {
    res.writeHead(status, { 'Content-Type': type, 'Access-Control-Allow-Origin': env.CORS_ORIGIN || '*', 'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Admin-Token, X-AlKiswah-Signature, X-AlKiswah-Delivery, X-Webhook-Signature, X-Event-Id', 'Access-Control-Allow-Methods': 'GET,POST,PATCH,OPTIONS' });
    res.end(type === 'application/json' ? JSON.stringify(body) : body);
  };
  const fail = (res, status, code, message) => send(res, status, { error: { code, message } });

  function currentUser(req) {
    const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    const payload = token && verifyToken(token, authSecret);
    return payload ? db.findOne('users', u => u.id === payload.sub) : null;
  }
  function ledger(order, booking, entries) {
    return entries.filter(e => e.amountMinor > 0).map(e => db.insert('ledger', {
      orderId: order.id, bookingId: booking.id, userId: order.userId, currency: 'NGN', ...e,
    }));
  }

  async function confirmPayment(order, booking, event) {
    const entries = ledger(order, booking, [
      { type: 'customer_payment', direction: 'credit', amountMinor: order.customerAmountMinor },
      { type: 'supplier_payable', direction: 'debit', amountMinor: order.supplierAmountMinor },
      { type: 'payment_fee', direction: 'debit', amountMinor: order.paymentFeeMinor },
      { type: 'margin_retained', direction: 'debit', amountMinor: order.marginMinor },
    ]);
    db.update('orders', order.id, { status: 'paid', paidAt: new Date().toISOString(), paymentProviderRef: event.providerRef || null });
    let updated = db.update('bookings', booking.id, { status: 'paid_awaiting_supplier' });
    // Automatic supplier booking: only when a provider key is configured
    // in env AND the booking carries a provider payload. Otherwise the
    // paid booking waits in a visible queue state, never silently lost.
    const payload = booking.details?.providerPayload;
    if (booking.provider === 'alkiswah' && providers.alkiswah.configured && payload) {
      try {
        const result = await providers.alkiswah.book(payload, booking.id);
        const data = result.data || result;
        updated = db.update('bookings', booking.id, { status: 'supplier_confirmed', providerRef: data.bookingRef || null, providerStatus: data.status || 'confirmed' });
      } catch (err) {
        updated = db.update('bookings', booking.id, { status: 'supplier_booking_failed', providerError: String(err.message || err) });
      }
    }
    return { entries, booking: updated };
  }

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const route = `${req.method} ${url.pathname}`;
    if (req.method === 'OPTIONS') return send(res, 204, '');
    let raw = '';
    req.on('data', c => { raw += c; if (raw.length > 1_000_000) req.destroy(); });
    req.on('end', async () => {
      let body = {};
      if (raw) { try { body = JSON.parse(raw); } catch { return fail(res, 400, 'bad_json', 'Request body must be JSON'); } }
      try {
        if (route === 'GET /') return send(res, 200, 'Najbair backend is live. Health: GET /health · API: /api · Webhooks: POST /webhooks/payment, POST /webhooks/alkiswah', 'text/plain');
        if (req.method === 'GET' && (url.pathname === '/app' || url.pathname.startsWith('/app/'))) { if (serveApp(url.pathname, res, send)) return; return fail(res, 404, 'app_not_built', 'App build not found'); }
        if (route === 'GET /health') return send(res, 200, { ok: true, service: 'najbair-backend', time: new Date().toISOString(), testPayments: env.ALLOW_TEST_PAYMENTS === 'true', providers: { alkiswah: providers.alkiswah.configured, platnova: providers.platnova.configured } });

        // ---------- Admin (ADMIN_TOKEN header; closed when unset) ----------
        if (route === 'GET /admin') return send(res, 200, ADMIN_PAGE_HTML, 'text/html; charset=utf-8');
        if (req.method === 'GET' && url.pathname.startsWith('/api/admin/')) {
          if (!isAdminRequest(req, env)) return fail(res, 401, 'admin_unauthorized', 'Valid x-admin-token header required');
          const q = Object.fromEntries(url.searchParams);
          if (route === 'GET /api/admin/summary') return send(res, 200, adminSummary(db, env));
          if (route === 'GET /api/admin/bookings') return send(res, 200, adminBookings(db, { ...q, pageSize: q.pageSize || q.limit }));
          const adminBookingMatch = url.pathname.match(/^\/api\/admin\/bookings\/([^/]+)$/);
          if (adminBookingMatch) {
            const detail = adminBookingDetail(db, decodeURIComponent(adminBookingMatch[1]));
            if (!detail) return fail(res, 404, 'not_found', 'Booking not found');
            return send(res, 200, detail);
          }
          if (route === 'GET /api/admin/orders') return send(res, 200, adminOrders(db, q));
          if (route === 'GET /api/admin/ledger') return send(res, 200, adminLedger(db, q));
          if (route === 'GET /api/admin/customers') return send(res, 200, adminCustomers(db, q));
          if (route === 'GET /api/admin/quotes') return send(res, 200, adminQuotes(db, q));
          if (route === 'GET /api/admin/catalogue') return send(res, 200, adminCatalogue(env));
          if (route === 'GET /api/admin/suppliers') return send(res, 200, adminSuppliers(db, env, providers));
          if (route === 'GET /api/admin/settings') return send(res, 200, adminSettings(db, env, providers));
          if (route === 'GET /api/admin/activity') return send(res, 200, adminActivity(db, q));
          return fail(res, 404, 'not_found', 'Admin route not found');
        }

        // ---------- Auth ----------
        if (route === 'POST /api/auth/register') {
          const { name, email, password, phone } = body;
          if (!name || !/^\S+@\S+\.\S+$/.test(email || '') || String(password || '').length < 8)
            return fail(res, 422, 'validation', 'name, valid email and password of 8+ characters required');
          if (db.findOne('users', u => u.email === email.toLowerCase())) return fail(res, 409, 'email_taken', 'Email already registered');
          const user = db.insert('users', { name, email: email.toLowerCase(), phone: phone || null, passwordHash: hashPassword(password) });
          return send(res, 201, { user: publicUser(user), token: signToken({ sub: user.id }, authSecret) });
        }
        if (route === 'POST /api/auth/login') {
          const user = db.findOne('users', u => u.email === String(body.email || '').toLowerCase());
          if (!user || !verifyPassword(String(body.password || ''), user.passwordHash)) return fail(res, 401, 'bad_credentials', 'Email or password is incorrect');
          return send(res, 200, { user: publicUser(user), token: signToken({ sub: user.id }, authSecret) });
        }

        // ---------- Payment webhook (mock provider, idempotent) ----------
        if (route === 'POST /webhooks/payment') {
          const secret = env.PAYMENT_WEBHOOK_SECRET || '';
          if (!secret) return fail(res, 503, 'webhook_not_configured', 'PAYMENT_WEBHOOK_SECRET not set');
          if (!verifyPaymentSignature(raw, req.headers['x-webhook-signature'], secret)) return fail(res, 401, 'bad_signature', 'Invalid payment webhook signature');
          const eventId = body.eventId || req.headers['x-event-id'];
          if (!eventId || !body.type || !body.orderId) return fail(res, 422, 'validation', 'eventId, type and orderId required');
          if (db.findOne('paymentEvents', e => e.eventId === eventId)) return send(res, 200, { received: true, duplicate: true });
          const order = db.findOne('orders', o => o.id === body.orderId || o.reference === body.orderId);
          if (!order) return fail(res, 404, 'order_not_found', 'Order not found');
          const booking = db.findOne('bookings', b => b.id === order.bookingId);
          if (body.type === 'payment.confirmed') {
            if (order.status === 'paid') { db.insert('paymentEvents', { eventId, type: body.type, orderId: order.id, duplicateOfPaidOrder: true }); return send(res, 200, { received: true, duplicate: true }); }
            if (body.amountMinor !== order.customerAmountMinor || (body.currency && body.currency !== 'NGN'))
              return fail(res, 422, 'amount_mismatch', 'Paid amount does not match order total');
            db.insert('paymentEvents', { eventId, type: body.type, orderId: order.id, providerRef: body.providerRef || null });
            const result = await confirmPayment(order, booking, body);
            return send(res, 200, { received: true, duplicate: false, orderStatus: 'paid', bookingStatus: result.booking.status, ledgerEntries: result.entries.length });
          }
          if (body.type === 'payment.failed') {
            db.insert('paymentEvents', { eventId, type: body.type, orderId: order.id });
            db.update('orders', order.id, { status: 'payment_failed' });
            return send(res, 200, { received: true, orderStatus: 'payment_failed' });
          }
          if (body.type === 'payment.refunded') {
            if (order.status !== 'paid') return fail(res, 409, 'not_paid', 'Only a paid order can be refunded');
            db.insert('paymentEvents', { eventId, type: body.type, orderId: order.id, providerRef: body.providerRef || null });
            ledger(order, booking, [
              { type: 'refund_to_customer', direction: 'debit', amountMinor: order.customerAmountMinor },
              { type: 'supplier_payable_reversal', direction: 'credit', amountMinor: order.supplierAmountMinor },
              { type: 'margin_reversal', direction: 'credit', amountMinor: order.marginMinor },
            ]);
            db.update('orders', order.id, { status: 'refunded', refundedAt: new Date().toISOString() });
            db.update('bookings', booking.id, { status: 'refunded' });
            return send(res, 200, { received: true, orderStatus: 'refunded', bookingStatus: 'refunded' });
          }
          return fail(res, 422, 'unknown_event', `Unknown payment event type: ${body.type}`);
        }

        // ---------- Al Kiswah webhook (HMAC, duplicate-safe) ----------
        if (route === 'POST /webhooks/alkiswah') {
          const secret = env.ALKISWAH_WEBHOOK_SECRET || '';
          if (!secret) return fail(res, 503, 'webhook_not_configured', 'ALKISWAH_WEBHOOK_SECRET not set');
          if (!verifyAlKiswahSignature(raw, req.headers['x-alkiswah-signature'], secret)) return fail(res, 401, 'bad_signature', 'Invalid Al Kiswah webhook signature');
          const deliveryId = req.headers['x-alkiswah-delivery'] || crypto.createHash('sha256').update(raw).digest('hex');
          if (db.findOne('webhookDeliveries', d => d.deliveryId === deliveryId)) return send(res, 200, { received: true, duplicate: true });
          const eventType = body.eventType || body.type || req.headers['x-alkiswah-event'] || 'unknown';
          const data = body.data || {};
          const bookingRef = data.bookingRef || body.bookingRef || null;
          const providerStatus = data.status || body.status || null;
          const booking = bookingRef ? db.findOne('bookings', b => b.providerRef === bookingRef) : null;
          db.insert('webhookDeliveries', { deliveryId, provider: 'alkiswah', eventType, bookingRef, providerStatus, environment: data.environment || null, matchedBookingId: booking?.id || null });
          if (booking) {
            const map = { confirmed: 'supplier_confirmed', completed: 'completed', cancelled: 'cancelled', no_show: 'no_show', rejected: 'supplier_rejected' };
            db.update('bookings', booking.id, { providerStatus, status: map[providerStatus] || booking.status, lastProviderEvent: eventType });
          }
          console.log(JSON.stringify({ webhook: 'alkiswah', eventType, bookingRef, providerStatus, matched: Boolean(booking) }));
          return send(res, 200, { received: true, duplicate: false, matched: Boolean(booking) });
        }

        // ---------- Everything below needs auth ----------
        const user = currentUser(req);
        if (!user) return fail(res, 401, 'unauthorized', 'Login required');
        const own = (row) => row && row.userId === user.id;

        if (route === 'GET /api/profile') return send(res, 200, { user: publicUser(user) });
        if (route === 'PATCH /api/profile') {
          const patch = {};
          if (body.name) patch.name = String(body.name);
          if (body.phone !== undefined) patch.phone = body.phone;
          return send(res, 200, { user: publicUser(db.update('users', user.id, patch)) });
        }

        if (route === 'POST /api/trips') {
          if (!body.title) return fail(res, 422, 'validation', 'title required');
          const trip = db.insert('trips', { userId: user.id, title: body.title, destination: body.destination || null, startDate: body.startDate || null, endDate: body.endDate || null, status: 'planning' });
          return send(res, 201, { trip });
        }
        if (route === 'GET /api/trips') return send(res, 200, { trips: db.find('trips', t => t.userId === user.id) });
        const tripMatch = url.pathname.match(/^\/api\/trips\/([^/]+)$/);
        if (req.method === 'GET' && tripMatch) {
          const trip = db.findOne('trips', t => t.id === tripMatch[1]);
          if (!own(trip)) return fail(res, 404, 'not_found', 'Trip not found');
          return send(res, 200, { trip, bookings: db.find('bookings', b => b.tripId === trip.id && b.userId === user.id) });
        }

        // ---------- Server-side locked quotes ----------
        // Client picks a catalogue sku; server prices and locks amounts.
        // Client-supplied prices are never accepted anywhere.
        if (route === 'GET /api/catalogue') return send(res, 200, { items: publicCatalogue(env), sample: true, note: 'Test/sample prices. Real supplier prices replace these before live money.' });
        if (route === 'POST /api/quotes') {
          const item = findCatalogueItem(body.sku);
          if (!item) return fail(res, 422, 'unknown_sku', 'sku must be a catalogue item; see GET /api/catalogue');
          if (body.serviceType && body.serviceType !== item.serviceType)
            return fail(res, 422, 'service_type_mismatch', `sku ${item.sku} is a ${item.serviceType}, not ${body.serviceType}`);
          const quantity = body.quantity === undefined ? 1 : body.quantity;
          if (!Number.isInteger(quantity) || quantity < 1 || quantity > 30)
            return fail(res, 422, 'validation', 'quantity must be an integer 1-30 (nights for hotels, passengers for flights)');
          if (body.tripId && !own(db.findOne('trips', t => t.id === body.tripId))) return fail(res, 404, 'not_found', 'Trip not found');
          const priced = priceItem(item, { quantity, env });
          if (priced.marginMinor < 0) return fail(res, 422, 'negative_margin', 'Server price does not cover supplier amount + payment fee; check NGN_PER_SAR / PAYMENT_FEE_BPS');
          const ttlMinutes = Number(env.QUOTE_TTL_MINUTES) > 0 ? Number(env.QUOTE_TTL_MINUTES) : 30;
          const quote = db.insert('quotes', {
            userId: user.id, tripId: body.tripId || null, sku: item.sku,
            serviceType: item.serviceType, provider: item.provider, title: item.title,
            quantity, details: body.details || {}, currency: 'NGN', sample: true,
            customerAmountMinor: priced.customerAmountMinor,
            supplierAmountMinor: priced.supplierAmountMinor,
            paymentFeeMinor: priced.paymentFeeMinor,
            marginMinor: priced.marginMinor,
            supplierOriginal: priced.supplierOriginal,
            pricingBasis: priced.pricingBasis, ngnPerSar: priced.ngnPerSar,
            status: 'active', usedAt: null, bookingId: null,
            expiresAt: new Date(Date.now() + ttlMinutes * 60_000).toISOString(),
          });
          return send(res, 201, { quote });
        }
        const quoteMatch = url.pathname.match(/^\/api\/quotes\/([^/]+)$/);
        if (req.method === 'GET' && quoteMatch) {
          const quote = db.findOne('quotes', q => q.id === quoteMatch[1]);
          if (!own(quote)) return fail(res, 404, 'not_found', 'Quote not found');
          return send(res, 200, { quote });
        }

        // One service at a time: each booking is its own order + checkout.
        // Amounts come ONLY from the locked quote; any price fields the
        // client sends are ignored (and reported back as ignored).
        if (route === 'POST /api/bookings') {
          if (!body.quoteId) return fail(res, 422, 'quote_required', 'Create a quote first: POST /api/quotes with a catalogue sku, then book with quoteId');
          const quote = db.findOne('quotes', q => q.id === body.quoteId);
          if (!own(quote)) return fail(res, 404, 'not_found', 'Quote not found');
          if (quote.status === 'used' || quote.usedAt) return fail(res, 409, 'quote_already_used', 'Quote already used for a booking; create a new quote');
          if (new Date(quote.expiresAt).getTime() <= Date.now()) {
            db.update('quotes', quote.id, { status: 'expired' });
            return fail(res, 410, 'quote_expired', 'Quote expired; create a new quote for current prices');
          }
          const tripId = body.tripId || quote.tripId || null;
          if (tripId && !own(db.findOne('trips', t => t.id === tripId))) return fail(res, 404, 'not_found', 'Trip not found');
          const ignoredClientPrices = ['customerAmountMinor','supplierAmountMinor','paymentFeeMinor','marginMinor','priceNGN','amountMinor']
            .some(k => body[k] !== undefined);
          const booking = db.insert('bookings', {
            userId: user.id, tripId, quoteId: quote.id, sku: quote.sku,
            serviceType: quote.serviceType, title: quote.title,
            provider: quote.provider,
            details: { ...quote.details, ...(body.details || {}) },
            status: 'pending_payment', providerRef: null, providerStatus: null,
            reference: ref('NJB'),
          });
          const order = db.insert('orders', {
            userId: user.id, bookingId: booking.id, quoteId: quote.id, reference: ref('ORD'), status: 'awaiting_payment', currency: 'NGN',
            customerAmountMinor: quote.customerAmountMinor,
            supplierAmountMinor: quote.supplierAmountMinor,
            paymentFeeMinor: quote.paymentFeeMinor,
            marginMinor: quote.marginMinor,
            supplierOriginal: quote.supplierOriginal,
          });
          db.update('bookings', booking.id, { orderId: order.id });
          db.update('quotes', quote.id, { status: 'used', usedAt: new Date().toISOString(), bookingId: booking.id });
          return send(res, 201, { booking: db.findOne('bookings', b => b.id === booking.id), order, quote: db.findOne('quotes', q => q.id === quote.id), ignoredClientPrices });
        }
        if (route === 'GET /api/bookings') return send(res, 200, { bookings: db.find('bookings', b => b.userId === user.id).map(b => ({ ...b, order: db.findOne('orders', o => o.id === b.orderId) })) });
        const bookingMatch = url.pathname.match(/^\/api\/bookings\/([^/]+)(\/cancel|\/test-pay)?$/);
        if (bookingMatch) {
          const booking = db.findOne('bookings', b => b.id === bookingMatch[1]);
          if (!own(booking)) return fail(res, 404, 'not_found', 'Booking not found');
          if (req.method === 'GET' && !bookingMatch[2]) {
            const order = db.findOne('orders', o => o.id === booking.orderId);
            return send(res, 200, { booking, order, ledger: order ? db.find('ledger', l => l.orderId === order.id) : [] });
          }
          if (req.method === 'POST' && bookingMatch[2] === '/test-pay') {
            // TEST money circle only: hard-disabled unless the host env
            // explicitly allows it. Never enable with real customers.
            if (env.ALLOW_TEST_PAYMENTS !== 'true')
              return fail(res, 403, 'test_payments_disabled', 'Test payments are disabled (ALLOW_TEST_PAYMENTS is not true)');
            const order = db.findOne('orders', o => o.id === booking.orderId);
            if (!order) return fail(res, 404, 'order_not_found', 'Order not found');
            if (order.status === 'paid') {
              // Idempotent: second tap returns the paid state, ledger untouched.
              return send(res, 200, { test: true, duplicate: true, booking, order, ledgerEntries: db.find('ledger', l => l.orderId === order.id).length, note: 'Already test-paid; no money moved again.' });
            }
            if (['cancelled', 'refunded', 'completed', 'cancellation_requested'].includes(booking.status) || !['awaiting_payment', 'payment_failed'].includes(order.status))
              return fail(res, 409, 'not_payable', `Booking ${booking.status} / order ${order.status} cannot be test-paid`);
            db.insert('paymentEvents', { eventId: `test-pay:${order.id}`, type: 'payment.test_confirmed', orderId: order.id, providerRef: `test-${booking.reference}` });
            const result = await confirmPayment(order, booking, { providerRef: `test-${booking.reference}` });
            db.update('orders', order.id, { testPayment: true, paymentProvider: 'test' });
            const paidBooking = db.update('bookings', booking.id, { testPayment: true });
            return send(res, 200, { test: true, duplicate: false, booking: paidBooking, order: db.findOne('orders', o => o.id === order.id), ledgerEntries: result.entries.length, note: 'TEST payment only — no real money moved. Supplier not booked without a supplier key.' });
          }
          if (req.method === 'POST' && bookingMatch[2] === '/cancel') {
            if (['cancelled', 'refunded', 'completed'].includes(booking.status)) return fail(res, 409, 'not_cancellable', `Booking is ${booking.status}`);
            const order = db.findOne('orders', o => o.id === booking.orderId);
            if (order?.status === 'paid') {
              // Paid cancellation needs provider cancel + refund; mark the
              // state honestly instead of pretending money already moved.
              const updated = db.update('bookings', booking.id, { status: 'cancellation_requested' });
              return send(res, 202, { booking: updated, note: 'Paid booking: provider cancellation and refund still required.' });
            }
            if (order) db.update('orders', order.id, { status: 'cancelled' });
            return send(res, 200, { booking: db.update('bookings', booking.id, { status: 'cancelled' }) });
          }
        }
        if (route === 'GET /api/orders') return send(res, 200, { orders: db.find('orders', o => o.userId === user.id) });
        const orderMatch = url.pathname.match(/^\/api\/orders\/([^/]+)$/);
        if (req.method === 'GET' && orderMatch) {
          const order = db.findOne('orders', o => o.id === orderMatch[1]);
          if (!own(order)) return fail(res, 404, 'not_found', 'Order not found');
          return send(res, 200, { order, ledger: db.find('ledger', l => l.orderId === order.id) });
        }

        // ---------- Provider adapters (env keys only) ----------
        if (route === 'GET /api/providers/alkiswah/products') return send(res, 200, await providers.alkiswah.products());
        if (route === 'POST /api/providers/alkiswah/quote') return send(res, 200, await providers.alkiswah.quote(body));
        if (route === 'POST /api/providers/alkiswah/book') return send(res, 201, await providers.alkiswah.book(body.payload || body, body.idempotencyKey || crypto.randomUUID()));
        if (route === 'POST /api/providers/alkiswah/cancel') return send(res, 200, await providers.alkiswah.cancel(body.bookingRef, body.payload || {}));
        if (route === 'GET /api/providers/platnova/status') return send(res, 200, providers.platnova.status());

        return fail(res, 404, 'not_found', 'Route not found');
      } catch (err) {
        return fail(res, err.status || 500, err.code || 'server_error', err.message || 'Server error');
      }
    });
  });
  server.db = db;
  server.providers = providers;
  return server;
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
if (isMain) {
  const port = Number(process.env.PORT || 3000);
  createApp().listen(port, '0.0.0.0', () => console.log(`Najbair backend listening on ${port}`));
}
