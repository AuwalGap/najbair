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

async function start(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'najbair-'));
  const store = new JsonStore(path.join(dir, 'db.json'));
  const server = createApp({ store, env: { AUTH_SECRET: 'test-auth', PAYMENT_WEBHOOK_SECRET: PAY_SECRET, ALKISWAH_WEBHOOK_SECRET: AK_SECRET } });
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
