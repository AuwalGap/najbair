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
async function register(base) {
  const r = await call(base, 'POST', '/api/auth/register', { body: { name: 'Test User', email: 'test@example.com', password: 'password123' } });
  assert.equal(r.status, 201);
  return r.body.token;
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

test('booking creates order with margin; payment webhook writes ledger once (duplicate-safe)', async (t) => {
  const { base, store } = await start(t);
  const token = await register(base);
  const trip = await call(base, 'POST', '/api/trips', { token, body: { title: 'Umrah trip', destination: 'Makkah' } });
  assert.equal(trip.status, 201);
  // Customer ₦100,000.00, supplier ₦80,000.00, fee ₦1,500.00 => margin ₦18,500.00 (kobo below)
  const created = await call(base, 'POST', '/api/bookings', { token, body: {
    tripId: trip.body.trip.id, serviceType: 'transfer', title: 'Jeddah Airport to Makkah Hotel',
    customerAmountMinor: 10_000_000, supplierAmountMinor: 8_000_000, paymentFeeMinor: 150_000,
    supplierOriginal: { amountMinor: 20_000, currency: 'SAR' },
    details: { passengers: 2 },
  }});
  assert.equal(created.status, 201);
  assert.equal(created.body.order.marginMinor, 1_850_000);
  assert.equal(created.body.booking.status, 'pending_payment');
  const orderId = created.body.order.id;

  const negative = await call(base, 'POST', '/api/bookings', { token, body: { serviceType: 'hotel', title: 'X', customerAmountMinor: 100, supplierAmountMinor: 200 } });
  assert.equal(negative.status, 422);

  const payload = JSON.stringify({ eventId: 'evt-1', type: 'payment.confirmed', orderId, amountMinor: 10_000_000, currency: 'NGN', providerRef: 'mock-1' });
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

test('Al Kiswah webhook: signature accept/reject, duplicate delivery, status update', async (t) => {
  const { base, store } = await start(t);
  const token = await register(base);
  const created = await call(base, 'POST', '/api/bookings', { token, body: {
    serviceType: 'transfer', title: 'Jeddah Airport to Makkah Hotel',
    customerAmountMinor: 10_000_000, supplierAmountMinor: 8_000_000, paymentFeeMinor: 150_000,
  }});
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
