import crypto from 'node:crypto';

/** Timing-safe admin token check. Hashing both sides first keeps the
 *  comparison constant-time regardless of the supplied token's length.
 *  Returns false when ADMIN_TOKEN is unset, so admin is closed by default. */
export function isAdminRequest(req, env = process.env) {
  const expected = env.ADMIN_TOKEN || '';
  const supplied = req.headers['x-admin-token'] || '';
  if (!expected || !supplied) return false;
  const a = crypto.createHash('sha256').update(String(supplied)).digest();
  const b = crypto.createHash('sha256').update(String(expected)).digest();
  return crypto.timingSafeEqual(a, b);
}

const sumByType = (ledger, type) =>
  ledger.filter(l => l.type === type).reduce((total, l) => total + (l.amountMinor || 0), 0);

/** Money totals come from the ledger (the record of money that actually
 *  moved), net of refund reversals. All amounts integer kobo, NGN. */
export function adminSummary(db, env = process.env) {
  const bookings = db.find('bookings');
  const orders = db.find('orders');
  const ledger = db.find('ledger');
  const bookingsByStatus = {};
  for (const b of bookings) bookingsByStatus[b.status] = (bookingsByStatus[b.status] || 0) + 1;
  const ordersByStatus = {};
  for (const o of orders) ordersByStatus[o.status] = (ordersByStatus[o.status] || 0) + 1;
  return {
    currency: 'NGN',
    testPaymentsEnabled: env.ALLOW_TEST_PAYMENTS === 'true',
    users: db.find('users').length,
    bookingsTotal: bookings.length,
    bookingsByStatus,
    ordersTotal: orders.length,
    ordersByStatus,
    paidOrders: orders.filter(o => o.status === 'paid').length,
    totalsMinor: {
      customerCollected: sumByType(ledger, 'customer_payment') - sumByType(ledger, 'refund_to_customer'),
      supplierPayable: sumByType(ledger, 'supplier_payable') - sumByType(ledger, 'supplier_payable_reversal'),
      paymentFees: sumByType(ledger, 'payment_fee'),
      marginRetained: sumByType(ledger, 'margin_retained') - sumByType(ledger, 'margin_reversal'),
      refundedToCustomers: sumByType(ledger, 'refund_to_customer'),
    },
    ledgerEntries: ledger.length,
  };
}

/** Latest bookings joined with their order + customer, for the admin table. */
export function adminBookings(db, limit = 100) {
  const capped = Math.min(500, Math.max(1, Number(limit) || 100));
  return db.find('bookings')
    .slice()
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
    .slice(0, capped)
    .map(b => {
      const order = db.findOne('orders', o => o.id === b.orderId);
      const user = db.findOne('users', u => u.id === b.userId);
      return {
        id: b.id, reference: b.reference, title: b.title, serviceType: b.serviceType,
        provider: b.provider, status: b.status, providerRef: b.providerRef || null,
        testPayment: Boolean(b.testPayment), createdAt: b.createdAt, updatedAt: b.updatedAt,
        customer: user ? { name: user.name, email: user.email } : null,
        order: order ? {
          id: order.id, reference: order.reference, status: order.status, currency: order.currency,
          customerAmountMinor: order.customerAmountMinor, supplierAmountMinor: order.supplierAmountMinor,
          paymentFeeMinor: order.paymentFeeMinor, marginMinor: order.marginMinor,
          paidAt: order.paidAt || null, testPayment: Boolean(order.testPayment),
        } : null,
      };
    });
}

/** Self-contained admin page. The token is typed by the admin and kept only
 *  in page memory (never stored, never in code); it is sent as the
 *  x-admin-token header to the JSON endpoints above. */
export const ADMIN_PAGE_HTML = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Najbair Admin</title>
<style>
  *{box-sizing:border-box} body{margin:0;font-family:-apple-system,'Segoe UI',Roboto,sans-serif;background:#edf4f7;color:#10233f}
  header{background:linear-gradient(135deg,#001b48,#02457a);color:#fff;padding:28px 20px 22px}
  header .brand{letter-spacing:3px;font-size:12px;color:#c8a24a;font-weight:800}
  header h1{margin:6px 0 4px;font-size:26px} header p{margin:0;color:#c9d8ea;font-size:14px}
  main{max-width:980px;margin:0 auto;padding:20px 16px 48px}
  .card{background:#fff;border-radius:18px;padding:18px;box-shadow:0 8px 24px rgba(0,27,72,.08);margin-bottom:16px}
  .row{display:flex;gap:10px;flex-wrap:wrap} input{flex:1;min-width:220px;padding:13px 16px;border:1.5px solid #d7e2ee;border-radius:999px;font-size:15px}
  button{background:#001b48;color:#fff;border:0;border-radius:999px;padding:13px 22px;font-size:15px;font-weight:700;cursor:pointer}
  button.gold{background:#c8a24a;color:#001b48} .err{color:#b3261e;font-weight:600;margin-top:10px}
  .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;margin-bottom:16px}
  .stat{background:#fff;border-radius:18px;padding:16px;box-shadow:0 8px 24px rgba(0,27,72,.08)}
  .stat .label{font-size:12px;letter-spacing:1px;color:#5b6b82;font-weight:700;text-transform:uppercase}
  .stat .value{font-size:23px;font-weight:800;color:#001b48;margin-top:6px}
  .stat .sub{font-size:13px;color:#5b6b82;margin-top:2px}
  .pill{display:inline-block;padding:3px 10px;border-radius:999px;background:#eef3fa;color:#02457a;font-size:12px;font-weight:700;margin:0 6px 6px 0}
  table{width:100%;border-collapse:collapse;font-size:14px} th{text-align:left;color:#5b6b82;font-size:12px;letter-spacing:.6px;text-transform:uppercase;padding:8px 6px;border-bottom:2px solid #e4edf6}
  td{padding:10px 6px;border-bottom:1px solid #eef3fa;vertical-align:top} .num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
  .muted{color:#5b6b82;font-size:13px} .test{color:#8a6d1f;font-weight:700}
  @media(max-width:640px){.hide{display:none}}
</style></head><body>
<header><div class="brand">NAJBAIR</div><h1>Admin</h1><p>Bookings, money collected, supplier payable and margin. Test payments are marked.</p></header>
<main>
  <div class="card">
    <div class="row">
      <input id="token" type="password" placeholder="Admin token" autocomplete="off">
      <button id="load" class="gold">Load dashboard</button>
    </div>
    <div id="error" class="err"></div>
    <p class="muted">Token is checked by the server (ADMIN_TOKEN) and kept only in this page's memory.</p>
  </div>
  <div id="dash" hidden>
    <div class="grid" id="stats"></div>
    <div class="card"><h3 style="margin-top:0">Bookings by status</h3><div id="statuses"></div></div>
    <div class="card"><h3 style="margin-top:0">Latest bookings</h3>
      <table><thead><tr><th>Reference</th><th>Service</th><th class="hide">Customer</th><th>Status</th><th class="num">Customer</th><th class="num hide">Supplier</th><th class="num">Margin</th></tr></thead>
      <tbody id="rows"></tbody></table>
    </div>
  </div>
</main>
<script>
  var fmt = function (minor) { return '₦' + Math.round((minor || 0) / 100).toLocaleString('en-NG'); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); };
  document.getElementById('load').addEventListener('click', async function () {
    var token = document.getElementById('token').value.trim();
    var err = document.getElementById('error'); err.textContent = '';
    try {
      var headers = { 'x-admin-token': token };
      var sRes = await fetch('/api/admin/summary', { headers: headers });
      if (!sRes.ok) throw new Error(sRes.status === 401 ? 'Wrong or missing admin token.' : 'Summary failed (' + sRes.status + ')');
      var bRes = await fetch('/api/admin/bookings?limit=100', { headers: headers });
      if (!bRes.ok) throw new Error('Bookings failed (' + bRes.status + ')');
      var s = await sRes.json(); var b = await bRes.json();
      var t = s.totalsMinor;
      var cards = [
        ['Customer collected', fmt(t.customerCollected), s.paidOrders + ' paid orders'],
        ['Supplier payable', fmt(t.supplierPayable), 'owed to suppliers'],
        ['Payment fees', fmt(t.paymentFees), 'gateway cost'],
        ['Najbair margin', fmt(t.marginRetained), 'kept by Najbair'],
        ['Bookings', s.bookingsTotal, s.users + ' users'],
        ['Test payments', s.testPaymentsEnabled ? 'ON' : 'OFF', 'ALLOW_TEST_PAYMENTS'],
      ];
      document.getElementById('stats').innerHTML = cards.map(function (c) {
        return '<div class="stat"><div class="label">' + esc(c[0]) + '</div><div class="value">' + esc(c[1]) + '</div><div class="sub">' + esc(c[2]) + '</div></div>';
      }).join('');
      document.getElementById('statuses').innerHTML = Object.keys(s.bookingsByStatus).length
        ? Object.entries(s.bookingsByStatus).map(function (e) { return '<span class="pill">' + esc(e[0].replace(/_/g, ' ')) + ': ' + e[1] + '</span>'; }).join('')
        : '<span class="muted">No bookings yet.</span>';
      document.getElementById('rows').innerHTML = (b.bookings || []).map(function (x) {
        var o = x.order || {};
        return '<tr><td><strong>' + esc(x.reference) + '</strong>' + (x.testPayment ? ' <span class="test">TEST</span>' : '') +
          '<div class="muted">' + esc((x.createdAt || '').slice(0, 10)) + '</div></td>' +
          '<td>' + esc(x.title) + '<div class="muted">' + esc(x.serviceType) + ' · ' + esc(x.provider || '') + '</div></td>' +
          '<td class="hide">' + esc(x.customer ? x.customer.name : '—') + '<div class="muted">' + esc(x.customer ? x.customer.email : '') + '</div></td>' +
          '<td><span class="pill">' + esc(String(x.status).replace(/_/g, ' ')) + '</span></td>' +
          '<td class="num">' + fmt(o.customerAmountMinor) + '</td>' +
          '<td class="num hide">' + fmt(o.supplierAmountMinor) + '</td>' +
          '<td class="num">' + fmt(o.marginMinor) + '</td></tr>';
      }).join('') || '<tr><td colspan="7" class="muted">No bookings yet.</td></tr>';
      document.getElementById('dash').hidden = false;
    } catch (e) { err.textContent = e.message; }
  });
</script></body></html>`;
