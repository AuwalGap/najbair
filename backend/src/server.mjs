import http from 'node:http';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JsonStore } from './store.mjs';
import { hashPassword, verifyPassword, signToken, verifyToken, publicUser } from './auth.mjs';
import { AlKiswahAdapter } from './providers/alkiswah.mjs';
import { PlatnovaAdapter } from './providers/platnova.mjs';

const SERVICE_TYPES = new Set(['flight', 'hotel', 'transfer']);
const isInt = (n) => Number.isInteger(n) && n >= 0;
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

export function createApp({ store, env = process.env, alkiswah, platnova } = {}) {
  const authSecret = env.AUTH_SECRET || 'dev-only-change-me';
  if (!env.AUTH_SECRET) console.warn('[najbair] AUTH_SECRET not set: using dev-only secret. Set it in production.');
  const db = store || new JsonStore(env.DATA_FILE || path.join(process.cwd(), 'data', 'db.json'));
  const providers = {
    alkiswah: alkiswah || new AlKiswahAdapter({ apiKey: env.ALKISWAH_API_KEY || '', baseUrl: env.ALKISWAH_BASE_URL || undefined }),
    platnova: platnova || new PlatnovaAdapter({ apiKey: env.PLATNOVA_API_KEY || '', baseUrl: env.PLATNOVA_BASE_URL || '' }),
  };

  const send = (res, status, body, type = 'application/json') => {
    res.writeHead(status, { 'Content-Type': type, 'Access-Control-Allow-Origin': env.CORS_ORIGIN || '*', 'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-AlKiswah-Signature, X-AlKiswah-Delivery, X-Webhook-Signature, X-Event-Id', 'Access-Control-Allow-Methods': 'GET,POST,PATCH,OPTIONS' });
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
        if (route === 'GET /health') return send(res, 200, { ok: true, service: 'najbair-backend', time: new Date().toISOString(), providers: { alkiswah: providers.alkiswah.configured, platnova: providers.platnova.configured } });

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

        // One service at a time: each booking is its own order + checkout.
        if (route === 'POST /api/bookings') {
          const { serviceType, title, tripId, provider, details, customerAmountMinor, supplierAmountMinor, paymentFeeMinor = 0, supplierOriginal } = body;
          if (!SERVICE_TYPES.has(serviceType) || !title) return fail(res, 422, 'validation', 'serviceType (flight|hotel|transfer) and title required');
          if (![customerAmountMinor, supplierAmountMinor, paymentFeeMinor].every(isInt) || customerAmountMinor === 0)
            return fail(res, 422, 'validation', 'customerAmountMinor, supplierAmountMinor, paymentFeeMinor must be non-negative integers (kobo)');
          const marginMinor = customerAmountMinor - supplierAmountMinor - paymentFeeMinor;
          if (marginMinor < 0) return fail(res, 422, 'negative_margin', 'Customer price must cover supplier amount + payment fee');
          if (tripId && !own(db.findOne('trips', t => t.id === tripId))) return fail(res, 404, 'not_found', 'Trip not found');
          const booking = db.insert('bookings', {
            userId: user.id, tripId: tripId || null, serviceType, title,
            provider: provider || (serviceType === 'transfer' ? 'alkiswah' : 'platnova'),
            details: details || {}, status: 'pending_payment', providerRef: null, providerStatus: null,
            reference: ref('NJB'),
          });
          const order = db.insert('orders', {
            userId: user.id, bookingId: booking.id, reference: ref('ORD'), status: 'awaiting_payment', currency: 'NGN',
            customerAmountMinor, supplierAmountMinor, paymentFeeMinor, marginMinor,
            supplierOriginal: supplierOriginal || null, // e.g. { amountMinor: 20000, currency: 'SAR' }
          });
          db.update('bookings', booking.id, { orderId: order.id });
          return send(res, 201, { booking: db.findOne('bookings', b => b.id === booking.id), order });
        }
        if (route === 'GET /api/bookings') return send(res, 200, { bookings: db.find('bookings', b => b.userId === user.id) });
        const bookingMatch = url.pathname.match(/^\/api\/bookings\/([^/]+)(\/cancel)?$/);
        if (bookingMatch) {
          const booking = db.findOne('bookings', b => b.id === bookingMatch[1]);
          if (!own(booking)) return fail(res, 404, 'not_found', 'Booking not found');
          if (req.method === 'GET' && !bookingMatch[2]) {
            const order = db.findOne('orders', o => o.id === booking.orderId);
            return send(res, 200, { booking, order, ledger: order ? db.find('ledger', l => l.orderId === order.id) : [] });
          }
          if (req.method === 'POST' && bookingMatch[2]) {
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
