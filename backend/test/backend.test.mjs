import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { createApp } from '../src/server.mjs';
import { JsonStore } from '../src/store.mjs';

const PAY_SECRET = 'test-payment-secret';
const AK_SECRET = 'test-alkiswah-secret';

async function start(t, envExtra = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'najbair-'));
  const store = new JsonStore(path.join(dir, 'db.json'));
  const server = createApp({ store, env: { AUTH_SECRET: 'test-auth', PAYMENT_WEBHOOK_SECRET: PAY_SECRET, ALKISWAH_WEBHOOK_SECRET: AK_SECRET, ...envExtra } });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  t.after(() => server.close());
  return { server, store, base: `http://127.0.0.1:${server.address().port}` };
}
const json = async (res) => ({ status: res.status, body: await res.json().catch(() => ({})) });
async function call(base, method, pathname, { token, body, headers } = {}) {
  return json(await fetch(base + pathname, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers },
    body: body === undefined ? undefined : (typeof body === 'string' ? body : JSON.stringify(body)),
  }));
}
async function register(base, email = 'test@example.com') {
  const r = await call(base, 'POST', '/api/auth/register', { body: { name: 'Test User', email, password: 'password123' } });
  assert.equal(r.status, 201);
  return r.body.token;
}

async function quoteAndBook(base, token, sku = 'transfer-jeddah-airport-makkah-sedan', extra = {}) {
  const q = await call(base, 'POST', '/api/quotes', { token, body: { sku, ...extra.quote } });
  assert.equal(q.status, 201, JSON.stringify(q.body));
  const created = await call(base, 'POST', '/api/bookings', { token, body: { quoteId: q.body.quote.id, ...extra.booking } });
  return { quote: q.body.quote, created };
}

test('health, register, login, profile', async (t) => {
  const { base } = await start(t);
  assert.equal((await call(base, 'GET', '/health')).body.ok, true);
  const token = await register(base);
  const dup = await call(base, 'POST', '/api/auth/register', { body: { name: 'X', email: 'test@example.com', password: 'password123' } });
  assert.equal(dup.status, 409);
  const bad = await call(base, 'POST', '/api/auth/login', { body: { email: 'test@example.com', password: 'wrong-password' } });
  assert.equal(bad.status, 401);
  const login = await call(base, 'POST', '/api/auth/login', { body: { email: 'test@example.com', password: 'password123' } });
  assert.equal(login.status, 200);
  const profile = await call(base, 'GET', '/api/profile', { token });
  assert.equal(profile.body.user.email, 'test@example.com');
  assert.equal(profile.body.user.passwordHash, undefined);
  assert.equal((await call(base, 'GET', '/api/profile')).status, 401);
});

test('quote locks server prices; booking + payment webhook use locked amounts (duplicate-safe)', async (t) => {
  const { base, store } = await start(t);
  const token = await register(base);
  const trip = await call(base, 'POST', '/api/trips', { token, body: { title: 'Umrah trip', destination: 'Makkah' } });
  assert.equal(trip.status, 201);
  // Server catalogue: Jeddah Airport -> Makkah sedan, Al Kiswah list 200 SAR
  // x NGN_PER_SAR 400 = customer 8,000,000 kobo; supplier assumed 80% =
  // 6,400,000; fee 1.5% = 120,000; margin = 1,480,000.
  const { quote, created } = await quoteAndBook(base, token, 'transfer-jeddah-airport-makkah-sedan', {
    quote: { tripId: trip.body.trip.id, details: { passengers: 2 } },
    // Client tries to pay almost nothing: must be ignored.
    booking: { customerAmountMinor: 100, supplierAmountMinor: 1, paymentFeeMinor: 0, title: 'Hacked title', serviceType: 'hotel' },
  });
  assert.equal(quote.customerAmountMinor, 8_000_000);
  assert.equal(quote.supplierAmountMinor, 6_400_000);
  assert.equal(quote.paymentFeeMinor, 120_000);
  assert.equal(quote.marginMinor, 1_480_000);
  assert.equal(quote.sample, true);
  assert.ok(new Date(quote.expiresAt).getTime() > Date.now());
  assert.equal(created.status, 201);
  assert.equal(created.body.ignoredClientPrices, true);
  assert.equal(created.body.order.customerAmountMinor, 8_000_000, 'locked quote amount wins over client price');
  assert.equal(created.body.order.marginMinor, 1_480_000);
  assert.equal(created.body.booking.title, quote.title);
  assert.equal(created.body.booking.serviceType, 'transfer');
  assert.equal(created.body.booking.status, 'pending_payment');
  assert.equal(created.body.quote.status, 'used');
  const orderId = created.body.order.id;

  const payload = JSON.stringify({ eventId: 'evt-1', type: 'payment.confirmed', orderId, amountMinor: 8_000_000, currency: 'NGN', providerRef: 'mock-1' });
  const sig = crypto.createHmac('sha256', PAY_SECRET).update(payload).digest('hex');
  const wrongSig = await call(base, 'POST', '/webhooks/payment', { body: payload, headers: { 'x-webhook-signature': '00'.repeat(32) } });
  assert.equal(wrongSig.status, 401);
  const paid = await call(base, 'POST', '/webhooks/payment', { body: payload, headers: { 'x-webhook-signature': sig } });
  assert.equal(paid.status, 200);
  assert.equal(paid.body.orderStatus, 'paid');
  assert.equal(paid.body.bookingStatus, 'paid_awaiting_supplier'); // no Al Kiswah key in tests: queued, not faked
  assert.equal(paid.body.ledgerEntries, 4);
  const ledgerAfterPay = store.find('ledger').length;

  const duplicate = await call(base, 'POST', '/webhooks/payment', { body: payload, headers: { 'x-webhook-signature': sig } });
  assert.equal(duplicate.body.duplicate, true);
  assert.equal(store.find('ledger').length, ledgerAfterPay, 'duplicate webhook must not write ledger again');

  const detail = await call(base, 'GET', `/api/bookings/${created.body.booking.id}`, { token });
  assert.equal(detail.body.order.status, 'paid');
  assert.deepEqual(detail.body.ledger.map(l => l.type), ['customer_payment', 'supplier_payable', 'payment_fee', 'margin_retained']);
});

test('quote protections: required, single-use, owner-only, expiry, unknown sku', async (t) => {
  const { base, store } = await start(t);
  const token = await register(base);
  const other = await register(base, 'other@example.com');

  const noQuote = await call(base, 'POST', '/api/bookings', { token, body: { serviceType: 'transfer', title: 'X', customerAmountMinor: 100 } });
  assert.equal(noQuote.status, 422);
  assert.equal(noQuote.body.error.code, 'quote_required');

  const unknown = await call(base, 'POST', '/api/quotes', { token, body: { sku: 'transfer-free-ride' } });
  assert.equal(unknown.status, 422);
  assert.equal((await call(base, 'POST', '/api/quotes', { body: { sku: 'hotel-makkah-standard' } })).status, 401);

  const catalogue = await call(base, 'GET', '/api/catalogue', { token });
  assert.equal(catalogue.status, 200);
  assert.ok(catalogue.body.items.some(i => i.sku === 'flight-lagos-jeddah-economy' && i.customerAmountMinor === 84_000_000));

  // Hotel quantity = nights multiplies server price.
  const hotel = await call(base, 'POST', '/api/quotes', { token, body: { sku: 'hotel-makkah-standard', quantity: 3 } });
  assert.equal(hotel.body.quote.customerAmountMinor, 14_500_000 * 3);

  const { quote, created } = await quoteAndBook(base, token);
  assert.equal(created.status, 201);
  const reuse = await call(base, 'POST', '/api/bookings', { token, body: { quoteId: quote.id } });
  assert.equal(reuse.status, 409);
  assert.equal(reuse.body.error.code, 'quote_already_used');

  const fresh = await call(base, 'POST', '/api/quotes', { token, body: { sku: 'transfer-makkah-ziyarat-sedan' } });
  const stolen = await call(base, 'POST', '/api/bookings', { token: other, body: { quoteId: fresh.body.quote.id } });
  assert.equal(stolen.status, 404, 'other user cannot use or see the quote');
  assert.equal((await call(base, 'GET', `/api/quotes/${fresh.body.quote.id}`, { token: other })).status, 404);

  store.update('quotes', fresh.body.quote.id, { expiresAt: new Date(Date.now() - 1000).toISOString() });
  const expired = await call(base, 'POST', '/api/bookings', { token, body: { quoteId: fresh.body.quote.id } });
  assert.equal(expired.status, 410);
  assert.equal(expired.body.error.code, 'quote_expired');
  assert.equal(store.findOne('quotes', q => q.id === fresh.body.quote.id).status, 'expired');
});

test('Al Kiswah webhook: signature accept/reject, duplicate delivery, status update', async (t) => {
  const { base, store } = await start(t);
  const token = await register(base);
  const { created } = await quoteAndBook(base, token);
  // Simulate the provider reference assigned when the supplier booking was made.
  store.update('bookings', created.body.booking.id, { providerRef: 'AKT-TEST-1', status: 'paid_awaiting_supplier' });

  const payload = JSON.stringify({ eventType: 'booking.confirmed', data: { bookingRef: 'AKT-TEST-1', status: 'confirmed', environment: 'test' } });
  const ts = Math.floor(Date.now() / 1000);
  const sig = crypto.createHmac('sha256', AK_SECRET).update(`${ts}.${payload}`).digest('hex');
  const headers = { 'x-alkiswah-signature': `t=${ts},v1=${sig}`, 'x-alkiswah-delivery': 'delivery-1', 'x-alkiswah-event': 'booking.confirmed' };

  const rejected = await call(base, 'POST', '/webhooks/alkiswah', { body: payload, headers: { ...headers, 'x-alkiswah-signature': `t=${ts},v1=${'00'.repeat(32)}` } });
  assert.equal(rejected.status, 401);
  const staleTs = ts - 3600;
  const staleSig = crypto.createHmac('sha256', AK_SECRET).update(`${staleTs}.${payload}`).digest('hex');
  const stale = await call(base, 'POST', '/webhooks/alkiswah', { body: payload, headers: { ...headers, 'x-alkiswah-signature': `t=${staleTs},v1=${staleSig}` } });
  assert.equal(stale.status, 401);

  const accepted = await call(base, 'POST', '/webhooks/alkiswah', { body: payload, headers });
  assert.equal(accepted.status, 200);
  assert.equal(accepted.body.matched, true);
  assert.equal(store.findOne('bookings', b => b.id === created.body.booking.id).status, 'supplier_confirmed');

  const duplicate = await call(base, 'POST', '/webhooks/alkiswah', { body: payload, headers });
  assert.equal(duplicate.body.duplicate, true);
  assert.equal(store.find('webhookDeliveries').length, 1);
});

test('provider adapters refuse without env keys (no accidental live calls)', async (t) => {
  const { base } = await start(t);
  const token = await register(base);
  const products = await call(base, 'GET', '/api/providers/alkiswah/products', { token });
  assert.equal(products.status, 503);
  const platnova = await call(base, 'GET', '/api/providers/platnova/status', { token });
  assert.equal(platnova.body.configured, false);
});

test('serves exported web app at /app without breaking health', async (t) => {
  const { base } = await start(t);
  const app = await fetch(base + '/app');
  assert.equal(app.status, 200);
  const html = await app.text();
  assert.match(html, /<title>Najbair<\/title>/);
  const asset = html.match(/src="(\/app\/[^"]+\.js)"/)?.[1];
  assert.ok(asset, 'index references /app JS bundle');
  const js = await fetch(base + asset);
  assert.equal(js.status, 200);
  assert.match(js.headers.get('content-type'), /javascript/);
  const health = await call(base, 'GET', '/health');
  assert.equal(health.status, 200);
  assert.equal(health.body.ok, true);
});

test('test-pay: disabled by default (403), enabled pays once, idempotent, owner-only', async (t) => {
  // Disabled: no ALLOW_TEST_PAYMENTS in env.
  const off = await start(t);
  const offToken = await register(off.base);
  const offBooking = (await quoteAndBook(off.base, offToken)).created.body.booking;
  const denied = await call(off.base, 'POST', `/api/bookings/${offBooking.id}/test-pay`, { token: offToken, body: {} });
  assert.equal(denied.status, 403);
  assert.equal(denied.body.error.code, 'test_payments_disabled');
  assert.equal(off.store.find('ledger').length, 0, 'disabled test-pay writes no ledger');

  // Enabled.
  const { base, store } = await start(t, { ALLOW_TEST_PAYMENTS: 'true' });
  const token = await register(base);
  const other = await register(base, 'other2@example.com');
  const { created } = await quoteAndBook(base, token);
  const bookingId = created.body.booking.id;
  assert.equal((await call(base, 'POST', `/api/bookings/${bookingId}/test-pay`, { body: {} })).status, 401);
  assert.equal((await call(base, 'POST', `/api/bookings/${bookingId}/test-pay`, { token: other, body: {} })).status, 404);

  const paid = await call(base, 'POST', `/api/bookings/${bookingId}/test-pay`, { token, body: {} });
  assert.equal(paid.status, 200, JSON.stringify(paid.body));
  assert.equal(paid.body.test, true);
  assert.equal(paid.body.duplicate, false);
  assert.equal(paid.body.booking.status, 'paid_awaiting_supplier'); // no supplier key: queued, clearly test
  assert.equal(paid.body.booking.testPayment, true);
  assert.equal(paid.body.order.status, 'paid');
  assert.equal(paid.body.order.testPayment, true);
  assert.equal(paid.body.ledgerEntries, 4);
  assert.deepEqual(store.find('ledger').map(l => [l.type, l.amountMinor]), [
    ['customer_payment', 8_000_000], ['supplier_payable', 6_400_000],
    ['payment_fee', 120_000], ['margin_retained', 1_480_000],
  ]);

  const again = await call(base, 'POST', `/api/bookings/${bookingId}/test-pay`, { token, body: {} });
  assert.equal(again.status, 200);
  assert.equal(again.body.duplicate, true);
  assert.equal(store.find('ledger').length, 4, 'second test-pay must not write ledger again');

  const list = await call(base, 'GET', '/api/bookings', { token });
  assert.equal(list.body.bookings[0].order.customerAmountMinor, 8_000_000, 'My Trips list carries order amount');
});

test('admin: token required (unset/wrong 401), summary totals + bookings, /admin page', async (t) => {
  // ADMIN_TOKEN unset: admin closed even with a header.
  const closed = await start(t, { ALLOW_TEST_PAYMENTS: 'true' });
  assert.equal((await call(closed.base, 'GET', '/api/admin/summary', { headers: { 'x-admin-token': 'anything' } })).status, 401);

  const { base } = await start(t, { ALLOW_TEST_PAYMENTS: 'true', ADMIN_TOKEN: 'test-admin-token' });
  const token = await register(base);
  const { created } = await quoteAndBook(base, token);
  await call(base, 'POST', `/api/bookings/${created.body.booking.id}/test-pay`, { token, body: {} });
  await quoteAndBook(base, token, 'transfer-makkah-ziyarat-sedan'); // stays pending_payment

  assert.equal((await call(base, 'GET', '/api/admin/summary')).status, 401);
  assert.equal((await call(base, 'GET', '/api/admin/summary', { headers: { 'x-admin-token': 'wrong' } })).status, 401);
  assert.equal((await call(base, 'GET', '/api/admin/bookings', { headers: { 'x-admin-token': 'wrong' } })).status, 401);

  const summary = await call(base, 'GET', '/api/admin/summary', { headers: { 'x-admin-token': 'test-admin-token' } });
  assert.equal(summary.status, 200);
  assert.equal(summary.body.testPaymentsEnabled, true);
  assert.equal(summary.body.bookingsTotal, 2);
  assert.equal(summary.body.bookingsByStatus.paid_awaiting_supplier, 1);
  assert.equal(summary.body.bookingsByStatus.pending_payment, 1);
  assert.equal(summary.body.paidOrders, 1);
  assert.deepEqual(summary.body.totalsMinor, {
    customerCollected: 8_000_000, supplierPayable: 6_400_000,
    paymentFees: 120_000, marginRetained: 1_480_000, refundedToCustomers: 0,
  });

  const bookings = await call(base, 'GET', '/api/admin/bookings', { headers: { 'x-admin-token': 'test-admin-token' } });
  assert.equal(bookings.status, 200);
  assert.equal(bookings.body.bookings.length, 2);
  const paidRow = bookings.body.bookings.find(b => b.status === 'paid_awaiting_supplier');
  assert.equal(paidRow.testPayment, true);
  assert.equal(paidRow.order.marginMinor, 1_480_000);
  assert.equal(paidRow.customer.email, 'test@example.com');

  const page = await fetch(base + '/admin');
  assert.equal(page.status, 200);
  const html = await page.text();
  assert.match(html, /Najbair Admin|NAJBAIR/);
  assert.match(html, /x-admin-token/);
  assert.ok(!html.includes('test-admin-token'), 'admin page must not contain the token value');
});

test('admin dashboard APIs: filters, detail, orders, ledger, customers, quotes, catalogue, suppliers, settings, activity', async (t) => {
  const { base } = await start(t, { ALLOW_TEST_PAYMENTS: 'true', ADMIN_TOKEN: 'dash-token' });
  const H = { headers: { 'x-admin-token': 'dash-token' } };
  const token = await register(base);
  const other = await register(base, 'amina@example.com');
  const paid = (await quoteAndBook(base, token, 'flight-abuja-madinah-economy')).created.body;
  await call(base, 'POST', `/api/bookings/${paid.booking.id}/test-pay`, { token, body: {} });
  await quoteAndBook(base, other, 'transfer-makkah-ziyarat-sedan'); // pending
  await call(base, 'POST', '/api/quotes', { token, body: { sku: 'hotel-makkah-standard', quantity: 2 } }); // active quote

  // Every admin endpoint is closed without the token.
  for (const path of ['summary', 'bookings', `bookings/${paid.booking.id}`, 'orders', 'ledger', 'customers', 'quotes', 'catalogue', 'suppliers', 'settings', 'activity']) {
    assert.equal((await call(base, 'GET', `/api/admin/${path}`)).status, 401, path);
    assert.equal((await call(base, 'GET', `/api/admin/${path}`, { headers: { 'x-admin-token': 'wrong' } })).status, 401, path);
  }

  const summary = (await call(base, 'GET', '/api/admin/summary', H)).body;
  assert.equal(summary.bookingsTotal, 2);
  assert.equal(summary.byService.flight.bookings, 1);
  assert.equal(summary.byProvider.platnova.paidBookings, 1);
  assert.equal(summary.revenueByDay.length, 7);
  assert.equal(summary.today.customerCollected, 87_500_000);
  assert.equal(summary.today.marginRetained, 7_437_500);
  assert.equal(summary.recentBookings.length, 2);
  assert.ok(summary.recentActivity.length >= 1);

  const filtered = (await call(base, 'GET', '/api/admin/bookings?status=pending_payment&serviceType=transfer', H)).body;
  assert.equal(filtered.total, 1);
  assert.equal(filtered.rows[0].customer.email, 'amina@example.com');
  const searched = (await call(base, 'GET', `/api/admin/bookings?q=${paid.booking.reference}`, H)).body;
  assert.equal(searched.total, 1);
  const paged = (await call(base, 'GET', '/api/admin/bookings?pageSize=1&page=2', H)).body;
  assert.equal(paged.rows.length, 1);
  assert.equal(paged.pages, 2);

  const detail = (await call(base, 'GET', `/api/admin/bookings/${paid.booking.id}`, H)).body;
  assert.equal(detail.reference, paid.booking.reference);
  assert.equal(detail.quote.sku, 'flight-abuja-madinah-economy');
  assert.equal(detail.ledger.length, 4);
  assert.equal(detail.paymentEvents.length, 1);
  assert.equal((await call(base, 'GET', '/api/admin/bookings/nope', H)).status, 404);

  const orders = (await call(base, 'GET', '/api/admin/orders?status=paid', H)).body;
  assert.equal(orders.total, 1);
  assert.equal(orders.rows[0].marginMinor, 7_437_500);
  const ledger = (await call(base, 'GET', '/api/admin/ledger?type=margin_retained', H)).body;
  assert.equal(ledger.total, 1);
  assert.equal(ledger.byType.customer_payment.amountMinor, 87_500_000);

  const customers = (await call(base, 'GET', '/api/admin/customers', H)).body;
  assert.equal(customers.total, 2);
  assert.equal(customers.rows[0].totalSpentMinor, 87_500_000);
  assert.equal(customers.rows[0].passwordHash, undefined);

  const quotes = (await call(base, 'GET', '/api/admin/quotes?status=active', H)).body;
  assert.equal(quotes.total, 1);
  assert.equal(quotes.rows[0].quantity, 2);

  const catalogue = (await call(base, 'GET', '/api/admin/catalogue', H)).body;
  assert.equal(catalogue.items.length, 15);
  assert.equal(catalogue.sample, true);
  assert.ok(catalogue.items.every(i => i.marginMinor > 0));

  const suppliers = (await call(base, 'GET', '/api/admin/suppliers', H)).body;
  assert.equal(suppliers.suppliers.length, 2);
  assert.equal(suppliers.suppliers.find(s => s.id === 'alkiswah').configured, false);
  assert.ok(!JSON.stringify(suppliers).includes('dash-token'));

  const settings = (await call(base, 'GET', '/api/admin/settings', H)).body;
  assert.equal(settings.secretsSet.ADMIN_TOKEN, true);
  assert.equal(settings.testPaymentsEnabled, true);
  assert.ok(settings.warnings.some(w => w.includes('Test payments')));
  assert.ok(!JSON.stringify(settings).includes('dash-token'), 'settings must never leak secret values');

  const activity = (await call(base, 'GET', '/api/admin/activity', H)).body;
  assert.ok(activity.rows.some(a => a.type === 'payment.test_confirmed'));

  const html = await (await fetch(base + '/admin')).text();
  for (const label of ['Dashboard', 'Bookings', 'Payments', 'Ledger', 'Customers', 'Quotes', 'Catalogue', 'Suppliers', 'Settings']) {
    assert.ok(html.includes(label), `admin page menu: ${label}`);
  }
  assert.ok(!html.includes('dash-token'));
});
