import crypto from 'node:crypto';
import { CATALOGUE, priceItem } from './catalogue.mjs';

/** Timing-safe admin token check; closed when ADMIN_TOKEN unset. */
export function isAdminRequest(req, env = process.env) {
  const expected = env.ADMIN_TOKEN || '';
  const supplied = req.headers['x-admin-token'] || '';
  if (!expected || !supplied) return false;
  const a = crypto.createHash('sha256').update(String(supplied)).digest();
  const b = crypto.createHash('sha256').update(String(expected)).digest();
  return crypto.timingSafeEqual(a, b);
}

const sumByType = (ledger, type) => ledger.filter(l => l.type === type).reduce((s, l) => s + (l.amountMinor || 0), 0);
const countBy = (rows, key) => { const o = {}; for (const r of rows) { const k = r[key] || 'unknown'; o[k] = (o[k] || 0) + 1; } return o; };
const byNewest = (rows) => rows.slice().sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
const lagosDay = (iso) => {
  try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso)); }
  catch { return String(iso || '').slice(0, 10); }
};
const lastNDays = (n) => Array.from({ length: n }, (_, i) => lagosDay(new Date(Date.now() - (n - 1 - i) * 86400000).toISOString()));
const matches = (q, ...f) => !q || f.some(x => String(x || '').toLowerCase().includes(q));

export function paginate(rows, { page = 1, pageSize = 20 } = {}) {
  const size = Math.min(100, Math.max(1, Number(pageSize) || 20));
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const current = Math.min(pages, Math.max(1, Number(page) || 1));
  return { rows: rows.slice((current - 1) * size, current * size), total: rows.length, page: current, pageSize: size, pages };
}
const pageOut = (rows, options, key) => {
  const p = paginate(rows, options);
  return { rows: p.rows, [key]: p.rows, total: p.total, page: p.page, pageSize: p.pageSize, pages: p.pages };
};

function totalsFor(ledger) {
  return {
    customerCollected: sumByType(ledger, 'customer_payment') - sumByType(ledger, 'refund_to_customer'),
    supplierPayable: sumByType(ledger, 'supplier_payable') - sumByType(ledger, 'supplier_payable_reversal'),
    paymentFees: sumByType(ledger, 'payment_fee'),
    marginRetained: sumByType(ledger, 'margin_retained') - sumByType(ledger, 'margin_reversal'),
    refundedToCustomers: sumByType(ledger, 'refund_to_customer'),
  };
}

/** Dashboard summary: KPIs, today/7-days (Africa/Lagos), breakdowns,
 *  revenue series, recent bookings/activity. Money from ledger only. */
export function adminSummary(db, env = process.env) {
  const bookings = db.find('bookings'), orders = db.find('orders'), ledger = db.find('ledger'), users = db.find('users');
  const today = lagosDay(new Date().toISOString()), week = lastNDays(7);
  const period = (pred) => ({
    bookings: bookings.filter(b => pred(b.createdAt)).length,
    newUsers: users.filter(u => pred(u.createdAt)).length,
    ...totalsFor(ledger.filter(l => pred(l.createdAt))),
  });
  const revenueByDay = week.map(day => {
    const t = totalsFor(ledger.filter(l => lagosDay(l.createdAt) === day));
    return { day, bookings: bookings.filter(b => lagosDay(b.createdAt) === day).length,
      customerCollectedMinor: t.customerCollected, marginMinor: t.marginRetained };
  });
  const byService = {}, byProvider = {};
  for (const b of bookings) {
    const order = db.findOne('orders', o => o.id === b.orderId);
    for (const [bucket, key] of [[byService, b.serviceType], [byProvider, b.provider]]) {
      const k = key || 'unknown';
      bucket[k] = bucket[k] || { bookings: 0, paidBookings: 0, customerCollectedMinor: 0, marginMinor: 0 };
      bucket[k].bookings += 1;
      if (order?.status === 'paid') {
        bucket[k].paidBookings += 1;
        bucket[k].customerCollectedMinor += order.customerAmountMinor || 0;
        bucket[k].marginMinor += order.marginMinor || 0;
      }
    }
  }
  return {
    currency: 'NGN', timezone: 'Africa/Lagos', generatedAt: new Date().toISOString(),
    testPaymentsEnabled: env.ALLOW_TEST_PAYMENTS === 'true',
    users: users.length, bookingsTotal: bookings.length, bookingsByStatus: countBy(bookings, 'status'),
    ordersTotal: orders.length, ordersByStatus: countBy(orders, 'status'),
    paidOrders: orders.filter(o => o.status === 'paid').length,
    awaitingPayment: bookings.filter(b => b.status === 'pending_payment').length,
    awaitingSupplier: bookings.filter(b => b.status === 'paid_awaiting_supplier').length,
    quotesTotal: db.find('quotes').length, quotesByStatus: countBy(db.find('quotes'), 'status'),
    totalsMinor: totalsFor(ledger),
    today: period(iso => lagosDay(iso) === today),
    last7Days: period(iso => week.includes(lagosDay(iso))),
    revenueByDay, byService, byProvider, ledgerEntries: ledger.length,
    recentBookings: adminBookings(db, { pageSize: 5 }).rows,
    recentActivity: adminActivity(db, { pageSize: 8 }).rows,
  };
}

function bookingRow(db, b) {
  const order = db.findOne('orders', o => o.id === b.orderId);
  const user = db.findOne('users', u => u.id === b.userId);
  return {
    id: b.id, reference: b.reference, title: b.title, sku: b.sku || null,
    serviceType: b.serviceType, provider: b.provider, status: b.status,
    providerRef: b.providerRef || null, providerStatus: b.providerStatus || null,
    tripId: b.tripId || null, quoteId: b.quoteId || null,
    testPayment: Boolean(b.testPayment), createdAt: b.createdAt, updatedAt: b.updatedAt,
    customer: user ? { id: user.id, name: user.name, email: user.email, phone: user.phone || null } : null,
    order: order ? {
      id: order.id, reference: order.reference, status: order.status, currency: order.currency,
      customerAmountMinor: order.customerAmountMinor, supplierAmountMinor: order.supplierAmountMinor,
      paymentFeeMinor: order.paymentFeeMinor, marginMinor: order.marginMinor,
      paidAt: order.paidAt || null, testPayment: Boolean(order.testPayment),
      paymentProvider: order.paymentProvider || null,
    } : null,
  };
}

/** Search/filter/pagination; plain number = limit (back-compat). */
export function adminBookings(db, options = {}) {
  const opts = typeof options === 'number' ? { pageSize: options } : options;
  const q = String(opts.q || '').trim().toLowerCase();
  let rows = byNewest(db.find('bookings')).map(b => bookingRow(db, b));
  if (opts.status) rows = rows.filter(r => r.status === opts.status);
  if (opts.serviceType) rows = rows.filter(r => r.serviceType === opts.serviceType);
  if (opts.provider) rows = rows.filter(r => r.provider === opts.provider);
  if (q) rows = rows.filter(r => matches(q, r.reference, r.title, r.sku, r.providerRef, r.customer?.name, r.customer?.email, r.order?.reference));
  return pageOut(rows, opts, 'bookings');
}

export function adminBookingDetail(db, id) {
  const booking = db.findOne('bookings', b => b.id === id || b.reference === id);
  if (!booking) return null;
  const order = db.findOne('orders', o => o.id === booking.orderId);
  const quote = booking.quoteId ? db.findOne('quotes', x => x.id === booking.quoteId) : null;
  return {
    ...bookingRow(db, booking), details: booking.details || {},
    quote: quote ? {
      id: quote.id, sku: quote.sku, quantity: quote.quantity, status: quote.status,
      customerAmountMinor: quote.customerAmountMinor, supplierAmountMinor: quote.supplierAmountMinor,
      paymentFeeMinor: quote.paymentFeeMinor, marginMinor: quote.marginMinor,
      pricingBasis: quote.pricingBasis, supplierOriginal: quote.supplierOriginal || null,
      sample: Boolean(quote.sample), expiresAt: quote.expiresAt, usedAt: quote.usedAt || null, createdAt: quote.createdAt,
    } : null,
    ledger: order ? db.find('ledger', l => l.orderId === order.id) : [],
    paymentEvents: order ? byNewest(db.find('paymentEvents', e => e.orderId === order.id)) : [],
    supplierEvents: byNewest(db.find('webhookDeliveries', d => d.matchedBookingId === booking.id)),
  };
}

export function adminOrders(db, options = {}) {
  const q = String(options.q || '').trim().toLowerCase();
  let rows = byNewest(db.find('orders')).map(o => {
    const booking = db.findOne('bookings', b => b.id === o.bookingId);
    const user = db.findOne('users', u => u.id === o.userId);
    return {
      id: o.id, reference: o.reference, status: o.status, currency: o.currency,
      customerAmountMinor: o.customerAmountMinor, supplierAmountMinor: o.supplierAmountMinor,
      paymentFeeMinor: o.paymentFeeMinor, marginMinor: o.marginMinor,
      paidAt: o.paidAt || null, refundedAt: o.refundedAt || null,
      testPayment: Boolean(o.testPayment), paymentProvider: o.paymentProvider || null,
      paymentProviderRef: o.paymentProviderRef || null,
      booking: booking ? { id: booking.id, reference: booking.reference, title: booking.title, status: booking.status, serviceType: booking.serviceType, provider: booking.provider } : null,
      customer: user ? { name: user.name, email: user.email } : null,
      createdAt: o.createdAt, updatedAt: o.updatedAt,
    };
  });
  if (options.status) rows = rows.filter(r => r.status === options.status);
  if (q) rows = rows.filter(r => matches(q, r.reference, r.booking?.reference, r.booking?.title, r.customer?.name, r.customer?.email));
  return { ...pageOut(rows, options, 'orders'), totalsMinor: totalsFor(db.find('ledger')) };
}

export function adminLedger(db, options = {}) {
  const q = String(options.q || '').trim().toLowerCase();
  let rows = byNewest(db.find('ledger')).map(l => {
    const order = db.findOne('orders', o => o.id === l.orderId);
    const booking = db.findOne('bookings', b => b.id === l.bookingId);
    return { ...l, orderReference: order?.reference || null, bookingReference: booking?.reference || null, bookingTitle: booking?.title || null };
  });
  if (options.type) rows = rows.filter(r => r.type === options.type);
  if (q) rows = rows.filter(r => matches(q, r.type, r.orderReference, r.bookingReference, r.bookingTitle));
  const byType = {};
  for (const l of db.find('ledger')) {
    byType[l.type] = byType[l.type] || { entries: 0, amountMinor: 0 };
    byType[l.type].entries += 1; byType[l.type].amountMinor += l.amountMinor || 0;
  }
  return { ...pageOut(rows, options, 'entries'), byType };
}

export function adminCustomers(db, options = {}) {
  const q = String(options.q || '').trim().toLowerCase();
  let rows = db.find('users').map(u => {
    const bookings = db.find('bookings', b => b.userId === u.id);
    const paid = db.find('orders', o => o.userId === u.id && o.status === 'paid');
    return {
      id: u.id, name: u.name, email: u.email, phone: u.phone || null, createdAt: u.createdAt,
      bookings: bookings.length, paidBookings: paid.length,
      totalSpentMinor: paid.reduce((s, o) => s + (o.customerAmountMinor || 0), 0),
      marginMinor: paid.reduce((s, o) => s + (o.marginMinor || 0), 0),
      lastBookingAt: bookings.length ? byNewest(bookings)[0].createdAt : null,
    };
  }).sort((a, b) => b.totalSpentMinor - a.totalSpentMinor || String(b.createdAt).localeCompare(String(a.createdAt)));
  if (q) rows = rows.filter(r => matches(q, r.name, r.email, r.phone));
  return pageOut(rows, options, 'customers');
}

export function adminQuotes(db, options = {}) {
  const q = String(options.q || '').trim().toLowerCase();
  let rows = byNewest(db.find('quotes')).map(x => {
    const user = db.findOne('users', u => u.id === x.userId);
    const expired = x.status === 'active' && new Date(x.expiresAt).getTime() <= Date.now();
    return {
      id: x.id, sku: x.sku, title: x.title, serviceType: x.serviceType, provider: x.provider,
      quantity: x.quantity, status: expired ? 'expired' : x.status, sample: Boolean(x.sample),
      customerAmountMinor: x.customerAmountMinor, supplierAmountMinor: x.supplierAmountMinor,
      paymentFeeMinor: x.paymentFeeMinor, marginMinor: x.marginMinor,
      pricingBasis: x.pricingBasis, expiresAt: x.expiresAt, usedAt: x.usedAt || null,
      bookingId: x.bookingId || null, createdAt: x.createdAt,
      customer: user ? { name: user.name, email: user.email } : null,
    };
  });
  if (options.status) rows = rows.filter(r => r.status === options.status);
  if (options.serviceType) rows = rows.filter(r => r.serviceType === options.serviceType);
  if (q) rows = rows.filter(r => matches(q, r.sku, r.title, r.customer?.name, r.customer?.email));
  return { ...pageOut(rows, options, 'quotes'), byStatus: countBy(rows, 'status') };
}

/** Full server price book (customer/supplier/fee/margin). */
export function adminCatalogue(env = process.env) {
  return {
    sample: true,
    note: 'Sample/test prices. Supplier amounts are assumptions until partner rates are agreed in writing.',
    ngnPerSar: Number(env.NGN_PER_SAR) > 0 ? Number(env.NGN_PER_SAR) : 400,
    paymentFeeBps: Number(env.PAYMENT_FEE_BPS) > 0 ? Number(env.PAYMENT_FEE_BPS) : 150,
    items: CATALOGUE.map(item => {
      const p = priceItem(item, { env });
      return {
        sku: item.sku, title: item.title, serviceType: item.serviceType, provider: item.provider,
        currency: 'NGN', sample: true,
        customerAmountMinor: p.customerAmountMinor, supplierAmountMinor: p.supplierAmountMinor,
        paymentFeeMinor: p.paymentFeeMinor, marginMinor: p.marginMinor,
        supplierListSar: item.supplierListSar || null, pricingBasis: p.pricingBasis,
      };
    }),
  };
}

/** Supplier status: configured flags only, never key values. */
export function adminSuppliers(db, env = process.env, providers = {}) {
  const byProvider = adminSummary(db, env).byProvider;
  const defs = [
    { id: 'alkiswah', name: 'Al Kiswah', services: ['transfers'],
      configured: Boolean(providers.alkiswah?.configured ?? env.ALKISWAH_API_KEY),
      webhookSecretSet: Boolean(env.ALKISWAH_WEBHOOK_SECRET),
      note: 'Saudi transfers. Sandbox booking + webhook verified; live key after management agreement on partner prices.' },
    { id: 'platnova', name: 'Platnova', services: ['flights', 'hotels', 'ngn_checkout'],
      configured: Boolean(providers.platnova?.configured ?? (env.PLATNOVA_API_KEY && env.PLATNOVA_BASE_URL)),
      webhookSecretSet: Boolean(env.PAYMENT_WEBHOOK_SECRET),
      note: 'Flights, hotels, Naira checkout. Placeholder: no live calls until management account, fees and Travel enablement are confirmed.' },
  ];
  return {
    testPaymentsEnabled: env.ALLOW_TEST_PAYMENTS === 'true',
    suppliers: defs.map(d => ({ ...d, ...(byProvider[d.id] || { bookings: 0, paidBookings: 0, customerCollectedMinor: 0, marginMinor: 0 }) })),
  };
}

/** System/settings: flags + non-secret config only. */
export function adminSettings(db, env = process.env, providers = {}) {
  return {
    service: 'najbair-backend', nodeVersion: process.version,
    uptimeSeconds: Math.round(process.uptime()), timezone: 'Africa/Lagos',
    environment: env.NODE_ENV || 'development',
    testPaymentsEnabled: env.ALLOW_TEST_PAYMENTS === 'true',
    config: {
      ngnPerSar: Number(env.NGN_PER_SAR) > 0 ? Number(env.NGN_PER_SAR) : 400,
      paymentFeeBps: Number(env.PAYMENT_FEE_BPS) > 0 ? Number(env.PAYMENT_FEE_BPS) : 150,
      quoteTtlMinutes: Number(env.QUOTE_TTL_MINUTES) > 0 ? Number(env.QUOTE_TTL_MINUTES) : 30,
      corsOrigin: env.CORS_ORIGIN || '*',
      alkiswahBaseUrl: env.ALKISWAH_BASE_URL || 'https://www.kiswahumrahcab.com/api/v1',
    },
    secretsSet: Object.fromEntries(['ADMIN_TOKEN', 'AUTH_SECRET', 'ALKISWAH_API_KEY', 'ALKISWAH_WEBHOOK_SECRET', 'PLATNOVA_API_KEY', 'PAYMENT_WEBHOOK_SECRET']
      .map(k => [k, Boolean(env[k])])),
    providers: {
      alkiswah: Boolean(providers.alkiswah?.configured ?? env.ALKISWAH_API_KEY),
      platnova: Boolean(providers.platnova?.configured ?? (env.PLATNOVA_API_KEY && env.PLATNOVA_BASE_URL)),
    },
    records: Object.fromEntries(['users', 'trips', 'quotes', 'bookings', 'orders', 'ledger', 'paymentEvents', 'webhookDeliveries']
      .map(c => [c, db.find(c).length])),
    warnings: [
      ...(env.ALLOW_TEST_PAYMENTS === 'true' ? ['Test payments are ON — turn ALLOW_TEST_PAYMENTS off before real customers.'] : []),
      ...(!env.AUTH_SECRET ? ['AUTH_SECRET is not set — set a long random value in Render Environment.'] : []),
      'Prices are sample/test until supplier partner rates are agreed.',
      'JSON file store (single process) — move to PostgreSQL on the VPS before real customers.',
    ],
  };
}

/** Audit feed: payment events + supplier webhook deliveries. */
export function adminActivity(db, options = {}) {
  const payments = db.find('paymentEvents').map(e => {
    const order = db.findOne('orders', o => o.id === e.orderId);
    return { kind: 'payment', id: e.id, type: e.type, createdAt: e.createdAt,
      orderReference: order?.reference || null, providerRef: e.providerRef || null,
      duplicate: Boolean(e.duplicateOfPaidOrder) };
  });
  const webhooks = db.find('webhookDeliveries').map(d => ({
    kind: 'supplier_webhook', id: d.id, type: d.eventType, createdAt: d.createdAt,
    provider: d.provider, bookingRef: d.bookingRef || null,
    providerStatus: d.providerStatus || null, environment: d.environment || null,
    matched: Boolean(d.matchedBookingId),
  }));
  return pageOut(byNewest([...payments, ...webhooks]), options, 'activity');
}
