/** Self-contained professional admin dashboard (no external deps).
 *  Token typed by admin, kept only in page memory, sent as x-admin-token. */
export const ADMIN_PAGE_HTML = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Najbair Admin</title>
<style>
*{box-sizing:border-box}html,body{margin:0}body{font-family:-apple-system,'Segoe UI',Roboto,Helvetica,sans-serif;background:#e9f0f6;color:#10233f}
a{color:#02457a}button{font-family:inherit;cursor:pointer}
#login{min-height:100vh;display:flex;align-items:center;justify-content:center;padding:20px;background:radial-gradient(900px 500px at 80% -10%,#0a4d8f,transparent),linear-gradient(150deg,#001b48,#02457a 70%,#018abe)}
.login-card{background:#fff;border-radius:26px;padding:34px 30px;max-width:420px;width:100%;box-shadow:0 30px 70px rgba(0,10,40,.45)}
.logo{width:64px;height:64px;border-radius:18px;background:linear-gradient(145deg,#001b48,#02457a);color:#c8a24a;display:flex;align-items:center;justify-content:center;font-size:32px;font-weight:800;box-shadow:0 12px 26px rgba(0,27,72,.35)}
.brand{letter-spacing:4px;font-size:12px;color:#c8a24a;font-weight:800;margin-top:18px}
.login-card h1{margin:6px 0 6px;font-size:28px;color:#001b48}.login-card p{color:#5b6b82;font-size:14px;line-height:1.5}
.pill-input{width:100%;padding:14px 18px;border:1.5px solid #d7e2ee;border-radius:999px;font-size:15px;margin:14px 0 10px;background:#f4f8fc}
.pill-input:focus{outline:2px solid #c8a24a;border-color:transparent}
.btn{background:#001b48;color:#fff;border:0;border-radius:999px;padding:13px 24px;font-size:15px;font-weight:700}
.btn.gold{background:linear-gradient(145deg,#dcbc66,#c8a24a);color:#001b48}.btn.ghost{background:#eef3fa;color:#02457a}
.btn.small{padding:8px 16px;font-size:13px}.btn:disabled{opacity:.55;cursor:wait}
.err{color:#b3261e;font-weight:600;font-size:14px;min-height:20px}
#app{display:none;min-height:100vh}
aside{position:fixed;inset:0 auto 0 0;width:248px;background:linear-gradient(180deg,#001233,#001b48 55%,#02325f);color:#dbe7f5;padding:24px 16px;overflow-y:auto;z-index:20}
aside .logo{width:52px;height:52px;font-size:26px;border-radius:15px}
aside .brand{margin-top:14px}aside h2{margin:4px 0 2px;color:#fff;font-size:21px}
aside .sub{color:#93a9c4;font-size:12.5px;margin-bottom:22px}
.nav{display:flex;flex-direction:column;gap:4px}
.nav button{display:flex;align-items:center;gap:12px;width:100%;text-align:left;background:transparent;border:0;color:#c9d8ea;padding:12px 14px;border-radius:14px;font-size:15px;font-weight:600}
.nav button .ic{width:22px;text-align:center;font-size:17px;color:#c8a24a}
.nav button:hover{background:rgba(255,255,255,.08);color:#fff}
.nav button.active{background:linear-gradient(145deg,#c8a24a,#b18f35);color:#001b48}
.nav button.active .ic{color:#001b48}
.side-note{margin-top:26px;background:rgba(255,255,255,.07);border:1px solid rgba(200,162,74,.4);border-radius:16px;padding:14px;font-size:12.5px;line-height:1.55;color:#c9d8ea}
main{margin-left:248px;padding:0 26px 60px;max-width:1280px}
.topbar{position:sticky;top:0;z-index:15;background:rgba(233,240,246,.92);backdrop-filter:blur(8px);display:flex;gap:12px;align-items:center;padding:18px 0 14px;flex-wrap:wrap}
.topbar h1{margin:0;font-size:25px;color:#001b48;flex:0 0 auto}
.search{flex:1;min-width:190px;display:flex;align-items:center;gap:8px;background:#fff;border:1.5px solid #d7e2ee;border-radius:999px;padding:4px 8px 4px 18px}
.search input{flex:1;border:0;outline:0;font-size:15px;background:transparent;padding:9px 0}
.badge{display:inline-block;padding:3px 10px;border-radius:999px;font-size:11.5px;font-weight:800;letter-spacing:.4px;background:#eef3fa;color:#02457a;white-space:nowrap}
.badge.test{background:#f7ead0;color:#8a6d1f}.badge.green{background:#dcf2e3;color:#146c2e}.badge.amber{background:#fdeecd;color:#8a5a00}
.badge.red{background:#fbe3e1;color:#b3261e}.badge.navy{background:#001b48;color:#f0d48a}.badge.grey{background:#e8edf3;color:#5b6b82}
.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:14px;margin:8px 0 18px}
.kpi{background:#fff;border-radius:20px;padding:18px;box-shadow:0 10px 28px rgba(0,27,72,.08);border-top:4px solid #c8a24a}
.kpi.navy{border-top-color:#001b48}.kpi.blue{border-top-color:#018abe}.kpi.green{border-top-color:#1d9d57}
.kpi .label{font-size:11.5px;letter-spacing:1.1px;color:#5b6b82;font-weight:800;text-transform:uppercase}
.kpi .value{font-size:26px;font-weight:800;color:#001b48;margin:7px 0 3px;font-variant-numeric:tabular-nums}
.kpi .sub{font-size:13px;color:#5b6b82}
.grid2{display:grid;grid-template-columns:1.6fr 1fr;gap:14px;margin-bottom:14px}
.card{background:#fff;border-radius:20px;padding:20px;box-shadow:0 10px 28px rgba(0,27,72,.08);margin-bottom:14px}
.card h3{margin:0 0 4px;color:#001b48;font-size:17px}.card .hint{color:#5b6b82;font-size:13px;margin:0 0 14px}
.bars{display:flex;align-items:flex-end;gap:10px;height:150px;padding-top:16px}
.bar-col{flex:1;display:flex;flex-direction:column;align-items:center;gap:7px;height:100%;justify-content:flex-end;min-width:0}
.bar{width:min(44px,80%);border-radius:9px 9px 3px 3px;background:linear-gradient(180deg,#018abe,#001b48);position:relative}
.bar.margin{background:linear-gradient(180deg,#dcbc66,#c8a24a)}
.bar-col .day{font-size:11px;color:#5b6b82;font-weight:700;white-space:nowrap}
.bar-col .amt{font-size:11px;color:#001b48;font-weight:800;white-space:nowrap}
.legend{display:flex;gap:16px;font-size:12.5px;color:#5b6b82;margin-top:10px;flex-wrap:wrap}
.dot{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px}
.donut-wrap{display:flex;gap:18px;align-items:center;flex-wrap:wrap}
.donut{width:132px;height:132px;border-radius:50%;flex:0 0 auto;display:flex;align-items:center;justify-content:center}
.donut-hole{width:82px;height:82px;border-radius:50%;background:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center}
.donut-hole b{font-size:23px;color:#001b48}.donut-hole span{font-size:11px;color:#5b6b82;font-weight:700}
.hbar{margin:11px 0}.hbar .row{display:flex;justify-content:space-between;font-size:13.5px;margin-bottom:5px;gap:10px}
.track{height:10px;background:#e8eef6;border-radius:999px;overflow:hidden}.fill{height:100%;border-radius:999px;background:linear-gradient(90deg,#02457a,#018abe)}
.fill.gold{background:linear-gradient(90deg,#b18f35,#dcbc66)}
.filters{display:flex;gap:9px;flex-wrap:wrap;margin-bottom:14px}
.filters select,.filters input{padding:10px 14px;border:1.5px solid #d7e2ee;border-radius:999px;font-size:14px;background:#fff}
.list{display:flex;flex-direction:column;gap:10px}
.row-card{display:grid;grid-template-columns:1.5fr 1.2fr auto auto;gap:14px;align-items:center;background:#f8fbfe;border:1px solid #e4edf6;border-radius:16px;padding:14px 16px;text-align:left;width:100%}
button.row-card:hover{border-color:#c8a24a;background:#fffdf6}
.row-card .title{font-weight:800;color:#001b48;font-size:15px}
.muted{color:#5b6b82;font-size:13px;line-height:1.45}
.money{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.money b{color:#001b48;font-size:16px}.money .muted{font-size:12px}
.pager{display:flex;gap:10px;align-items:center;justify-content:center;margin-top:16px;flex-wrap:wrap}
.empty{text-align:center;padding:38px 16px;color:#5b6b82}
.empty .big{font-size:36px;margin-bottom:8px}
.kv{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px}
.kv div{background:#f8fbfe;border:1px solid #e4edf6;border-radius:14px;padding:12px 14px}
.kv .label{font-size:11px;letter-spacing:.8px;color:#5b6b82;font-weight:800;text-transform:uppercase}
.kv .value{font-weight:800;color:#001b48;margin-top:4px;word-break:break-word}
#drawer{position:fixed;inset:0;z-index:40;display:none}
#drawer.open{display:block}
.scrim{position:absolute;inset:0;background:rgba(0,18,51,.55)}
.panel{position:absolute;top:0;right:0;bottom:0;width:min(520px,94vw);background:#f4f8fc;overflow-y:auto;padding:22px;box-shadow:-20px 0 50px rgba(0,10,40,.35)}
.panel h2{color:#001b48;margin:4px 0}.close{float:right;background:#fff;border:1px solid #d7e2ee;width:38px;height:38px;border-radius:50%;font-size:17px}
.timeline{border-left:3px solid #dbe7f5;margin:8px 0 0 6px;padding-left:18px}
.timeline div{position:relative;padding:0 0 14px}
.timeline div:before{content:'';position:absolute;left:-25px;top:3px;width:11px;height:11px;border-radius:50%;background:#c8a24a;border:2px solid #fff}
.warn{background:#fff7e0;border:1px solid #ecd28a;color:#6d5200;border-radius:14px;padding:13px 16px;font-size:14px;margin-bottom:12px;line-height:1.5}
.ok{color:#146c2e;font-weight:800}.off{color:#b3261e;font-weight:800}
.toast{position:fixed;bottom:22px;left:50%;transform:translateX(-50%);background:#001b48;color:#fff;padding:13px 22px;border-radius:999px;font-weight:700;z-index:60;display:none;box-shadow:0 16px 40px rgba(0,10,40,.4);max-width:92vw;text-align:center}
@media(max-width:900px){
 aside{position:static;width:auto;padding:16px}
 aside .side-note{display:none}
 .nav{flex-direction:row;overflow-x:auto;padding-bottom:6px}
 .nav button{width:auto;white-space:nowrap;padding:10px 14px}
 main{margin-left:0;padding:0 14px 50px}
 .grid2{grid-template-columns:1fr}
 .row-card{grid-template-columns:1fr auto}
 .row-card .hide-m{display:none}
 .kpi .value{font-size:22px}
}
</style></head><body>

<div id="login">
  <div class="login-card">
    <div class="logo">N</div>
    <div class="brand">NAJBAIR</div>
    <h1>Admin Dashboard</h1>
    <p>Bookings, payments, ledger, customers, quotes, catalogue, suppliers and settings — one place.</p>
    <input id="token" class="pill-input" type="password" placeholder="Admin token" autocomplete="off">
    <button id="load" class="btn gold" style="width:100%">Open dashboard</button>
    <div id="loginErr" class="err"></div>
    <p class="muted">Token is checked by the server (ADMIN_TOKEN) and kept only in this page's memory. Never share it.</p>
  </div>
</div>

<div id="app">
  <aside>
    <div class="logo">N</div>
    <div class="brand">NAJBAIR</div>
    <h2>Admin</h2>
    <div class="sub">Hotels · Flights · Transfers<br>Saudi Arabia, paid in Naira</div>
    <nav class="nav" id="nav"></nav>
    <div class="side-note" id="sideNote">Loading system status…</div>
  </aside>
  <main>
    <div class="topbar">
      <h1 id="viewTitle">Dashboard</h1>
      <div class="search"><span>🔎</span><input id="globalSearch" placeholder="Search reference, customer, service…"><button class="btn gold small" id="searchBtn">Search</button></div>
      <span id="testBadge"></span>
      <button class="btn ghost small" id="refresh">↻ Refresh</button>
    </div>
    <div id="view"><div class="empty"><div class="big">⏳</div>Loading…</div></div>
  </main>
</div>

<div id="drawer"><div class="scrim" id="scrim"></div><div class="panel" id="panel"></div></div>
<div class="toast" id="toast"></div>

<script>
var token = '', summary = null, currentView = 'dashboard';
var state = { bookings:{page:1,status:'',serviceType:'',provider:'',q:''},
  payments:{page:1,status:'',q:''}, ledger:{page:1,type:'',q:''},
  customers:{page:1,q:''}, quotes:{page:1,status:'',q:''} };
var MENUS = [
  ['dashboard','▦','Dashboard'],['bookings','🧾','Bookings'],['payments','💳','Payments'],
  ['ledger','📒','Ledger'],['customers','👥','Customers'],['quotes','🔒','Quotes'],
  ['catalogue','🏷️','Catalogue'],['suppliers','🤝','Suppliers'],['settings','⚙️','Settings']
];
var $ = function(id){ return document.getElementById(id); };
var esc = function(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); };
var fmt = function(minor){ return '₦'+Math.round((minor||0)/100).toLocaleString('en-NG'); };
var fmtK = function(minor){ var n=Math.round((minor||0)/100); return n>=1000000?'₦'+(n/1000000).toFixed(1)+'m':n>=1000?'₦'+Math.round(n/1000)+'k':'₦'+n; };
var pretty = function(s){ return String(s||'').replace(/_/g,' '); };
var when = function(iso){ if(!iso) return '—'; var d=new Date(iso); return d.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})+' · '+d.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}); };
function badge(status){
  var s=String(status||'');
  var cls = /paid|confirmed|completed|active|used/.test(s)?'green':/pending|awaiting|requested/.test(s)?'amber':/cancel|fail|reject|refund|expired/.test(s)?'red':'grey';
  return '<span class="badge '+cls+'">'+esc(pretty(s))+'</span>';
}
function testBadge(on){ return on?'<span class="badge test">TEST</span>':''; }
function toast(msg){ var t=$('toast'); t.textContent=msg; t.style.display='block'; setTimeout(function(){t.style.display='none';},3400); }
async function api(path){
  var res = await fetch(path,{headers:{'x-admin-token':token}});
  var data = await res.json().catch(function(){return {};});
  if(!res.ok) throw new Error(res.status===401?'Wrong or missing admin token.':((data.error&&data.error.message)||('Request failed ('+res.status+')')));
  return data;
}
function qs(obj){ var p=new URLSearchParams(); Object.keys(obj).forEach(function(k){ if(obj[k]!==''&&obj[k]!=null) p.set(k,obj[k]); }); var s=p.toString(); return s?'?'+s:''; }
function emptyState(icon,title,sub){ return '<div class="empty"><div class="big">'+icon+'</div><b>'+esc(title)+'</b><div class="muted">'+esc(sub||'')+'</div></div>'; }
function pager(view,data){
  if(!data||data.pages<=1) return '<div class="pager muted">'+(data?data.total:0)+' record(s)</div>';
  return '<div class="pager"><button class="btn ghost small" data-page="'+view+':'+(data.page-1)+'" '+(data.page<=1?'disabled':'')+'>← Prev</button>'+
    '<span class="muted">Page '+data.page+' of '+data.pages+' · '+data.total+' records</span>'+
    '<button class="btn ghost small" data-page="'+view+':'+(data.page+1)+'" '+(data.page>=data.pages?'disabled':'')+'>Next →</button></div>';
}
function bindPager(){
  document.querySelectorAll('[data-page]').forEach(function(b){ b.onclick=function(){
    var parts=b.getAttribute('data-page').split(':'); state[parts[0]].page=Number(parts[1]); render(currentView);
  };});
}
function kpi(label,value,sub,cls){ return '<div class="kpi '+(cls||'')+'"><div class="label">'+esc(label)+'</div><div class="value">'+esc(value)+'</div><div class="sub">'+esc(sub)+'</div></div>'; }

function renderNav(){
  $('nav').innerHTML = MENUS.map(function(m){
    return '<button data-view="'+m[0]+'" class="'+(currentView===m[0]?'active':'')+'"><span class="ic">'+m[1]+'</span>'+m[2]+'</button>';
  }).join('');
  document.querySelectorAll('#nav button').forEach(function(b){ b.onclick=function(){ render(b.getAttribute('data-view')); }; });
}

async function render(view){
  currentView = view; renderNav();
  $('viewTitle').textContent = MENUS.filter(function(m){return m[0]===view;})[0][2];
  $('view').innerHTML = '<div class="empty"><div class="big">⏳</div>Loading…</div>';
  try{
    if(view==='dashboard') return viewDashboard();
    if(view==='bookings') return viewBookings();
    if(view==='payments') return viewPayments();
    if(view==='ledger') return viewLedger();
    if(view==='customers') return viewCustomers();
    if(view==='quotes') return viewQuotes();
    if(view==='catalogue') return viewCatalogue();
    if(view==='suppliers') return viewSuppliers();
    if(view==='settings') return viewSettings();
  }catch(e){ $('view').innerHTML='<div class="card"><div class="err">'+esc(e.message)+'</div></div>'; }
}

function bookingCard(b){
  var o=b.order||{};
  return '<button class="row-card" data-booking="'+esc(b.id)+'">'+
    '<span><span class="title">'+esc(b.title)+'</span> '+testBadge(b.testPayment)+
    '<div class="muted">'+esc(b.reference)+' · '+esc(pretty(b.serviceType))+' · '+esc(b.provider||'')+' · '+when(b.createdAt)+'</div></span>'+
    '<span class="hide-m"><b>'+esc(b.customer?b.customer.name:'—')+'</b><div class="muted">'+esc(b.customer?b.customer.email:'')+'</div></span>'+
    '<span>'+badge(b.status)+'</span>'+
    '<span class="money"><b>'+fmt(o.customerAmountMinor)+'</b><div class="muted">margin '+fmt(o.marginMinor)+'</div></span></button>';
}
function bindBookings(){
  document.querySelectorAll('[data-booking]').forEach(function(el){ el.onclick=function(){ openBooking(el.getAttribute('data-booking')); }; });
}

async function viewDashboard(){
  summary = await api('/api/admin/summary');
  var s=summary, t=s.totalsMinor;
  $('testBadge').innerHTML = s.testPaymentsEnabled?'<span class="badge test">TEST PAYMENTS ON</span>':'<span class="badge green">LIVE MODE</span>';
  $('sideNote').innerHTML = (s.testPaymentsEnabled?'⚠️ <b>Test payments ON.</b> No real money moves. Turn off before real customers.':'✅ Test payments off.')+
    '<br><br>'+s.bookingsTotal+' bookings · '+s.users+' customers<br>'+s.awaitingSupplier+' paid awaiting supplier';
  var maxRev = Math.max.apply(null,s.revenueByDay.map(function(d){return d.customerCollectedMinor;}).concat([1]));
  var bars = s.revenueByDay.map(function(d){
    var h1=Math.max(3,Math.round(d.customerCollectedMinor/maxRev*118));
    var h2=Math.max(3,Math.round(d.marginMinor/maxRev*118));
    return '<div class="bar-col"><span class="amt">'+(d.customerCollectedMinor?fmtK(d.customerCollectedMinor):'')+'</span>'+
      '<div style="display:flex;gap:3px;align-items:flex-end"><div class="bar" style="height:'+h1+'px"></div><div class="bar margin" style="height:'+h2+'px"></div></div>'+
      '<span class="day">'+esc(d.day.slice(5))+'</span></div>';
  }).join('');
  var colors=['#001b48','#c8a24a','#018abe','#1d9d57','#e08a00','#b3261e','#7a5af5'];
  var statuses=Object.entries(s.bookingsByStatus), total=Math.max(1,s.bookingsTotal), acc=0, stops=[];
  statuses.forEach(function(e,i){ var from=acc/total*360; acc+=e[1]; stops.push(colors[i%colors.length]+' '+from+'deg '+(acc/total*360)+'deg'); });
  var donut = statuses.length?('conic-gradient('+stops.join(',')+')'):'#e8eef6';
  var svcMax=Math.max.apply(null,Object.values(s.byService).map(function(x){return x.customerCollectedMinor;}).concat([1]));
  var svcRows=Object.entries(s.byService).map(function(e){
    return '<div class="hbar"><div class="row"><span><b>'+esc(pretty(e[0]))+'</b> <span class="muted">'+e[1].bookings+' bookings · '+e[1].paidBookings+' paid</span></span><b>'+fmt(e[1].customerCollectedMinor)+'</b></div>'+
      '<div class="track"><div class="fill" style="width:'+Math.round(e[1].customerCollectedMinor/svcMax*100)+'%"></div></div></div>';
  }).join('')||emptyState('🧾','No bookings yet','Bookings will appear here.');
  var provRows=Object.entries(s.byProvider).map(function(e){
    return '<div class="hbar"><div class="row"><span><b>'+esc(e[0])+'</b> <span class="muted">'+e[1].bookings+' bookings</span></span><span>margin <b>'+fmt(e[1].marginMinor)+'</b></span></div>'+
      '<div class="track"><div class="fill gold" style="width:'+Math.round(e[1].customerCollectedMinor/svcMax*100)+'%"></div></div></div>';
  }).join('')||emptyState('🤝','No supplier bookings yet','');
  $('view').innerHTML =
    '<div class="kpis">'+
      kpi('Customer collected',fmt(t.customerCollected),s.paidOrders+' paid orders','navy')+
      kpi('Najbair margin',fmt(t.marginRetained),'kept by Najbair')+
      kpi('Supplier payable',fmt(t.supplierPayable),'owed to suppliers','blue')+
      kpi('Payment fees',fmt(t.paymentFees),'gateway cost','blue')+
      kpi('Bookings',s.bookingsTotal,s.awaitingPayment+' awaiting payment · '+s.awaitingSupplier+' awaiting supplier','green')+
      kpi('Customers',s.users,s.quotesTotal+' locked quotes created','green')+
    '</div>'+
    '<div class="kpis">'+
      kpi('Today collected',fmt(s.today.customerCollected),s.today.bookings+' bookings · '+s.today.newUsers+' new customers','navy')+
      kpi('Today margin',fmt(s.today.marginRetained),'Africa/Lagos today')+
      kpi('Last 7 days collected',fmt(s.last7Days.customerCollected),s.last7Days.bookings+' bookings','blue')+
      kpi('Last 7 days margin',fmt(s.last7Days.marginRetained),s.last7Days.newUsers+' new customers','green')+
    '</div>'+
    '<div class="grid2"><div class="card"><h3>Revenue — last 7 days</h3><p class="hint">Customer collected vs Najbair margin, per day.</p>'+
      '<div class="bars">'+bars+'</div><div class="legend"><span><span class="dot" style="background:#001b48"></span>Collected</span><span><span class="dot" style="background:#c8a24a"></span>Margin</span></div></div>'+
    '<div class="card"><h3>Bookings by status</h3><p class="hint">Where every booking stands now.</p><div class="donut-wrap">'+
      '<div class="donut" style="background:'+donut+'"><div class="donut-hole"><b>'+s.bookingsTotal+'</b><span>BOOKINGS</span></div></div><div>'+
      (statuses.map(function(e,i){return '<div style="margin:7px 0"><span class="dot" style="background:'+colors[i%colors.length]+'"></span>'+esc(pretty(e[0]))+' — <b>'+e[1]+'</b></div>';}).join('')||'<span class="muted">No bookings yet.</span>')+
      '</div></div></div></div>'+
    '<div class="grid2"><div class="card"><h3>By service</h3><p class="hint">Hotels, flights and transfers.</p>'+svcRows+'</div>'+
    '<div class="card"><h3>By supplier</h3><p class="hint">Al Kiswah transfers · Platnova flights/hotels.</p>'+provRows+'</div></div>'+
    '<div class="card"><h3>Recent bookings</h3><p class="hint">Tap a booking for full detail.</p><div class="list">'+
      (s.recentBookings.map(bookingCard).join('')||emptyState('🧾','No bookings yet','New bookings will appear here.'))+'</div></div>'+
    '<div class="card"><h3>Recent activity</h3><p class="hint">Payment events and supplier webhooks.</p>'+activityList(s.recentActivity)+'</div>';
  bindBookings();
}
function activityList(rows){
  if(!rows||!rows.length) return emptyState('🕘','No activity yet','Payment and supplier events will appear here.');
  return '<div class="timeline">'+rows.map(function(a){
    return '<div><b>'+esc(pretty(a.type))+'</b> '+(a.kind==='payment'?'<span class="badge navy">PAYMENT</span>':'<span class="badge">SUPPLIER</span>')+
      '<div class="muted">'+when(a.createdAt)+(a.orderReference?' · '+esc(a.orderReference):'')+(a.bookingRef?' · '+esc(a.bookingRef):'')+
      (a.providerStatus?' · '+esc(pretty(a.providerStatus)):'')+(a.duplicate?' · duplicate ignored':'')+'</div></div>';
  }).join('')+'</div>';
}

function filterBar(view,fields){
  return '<div class="filters">'+fields+'</div>';
}
function selectFilter(view,key,label,options,current){
  return '<select data-filter="'+view+':'+key+'"><option value="">'+label+': all</option>'+
    options.map(function(o){return '<option value="'+esc(o)+'" '+(current===o?'selected':'')+'>'+esc(pretty(o))+'</option>';}).join('')+'</select>';
}
function bindFilters(){
  document.querySelectorAll('[data-filter]').forEach(function(el){ el.onchange=function(){
    var p=el.getAttribute('data-filter').split(':'); state[p[0]][p[1]]=el.value; state[p[0]].page=1; render(currentView);
  };});
}

async function viewBookings(){
  var st=state.bookings;
  var data=await api('/api/admin/bookings'+qs({page:st.page,pageSize:15,status:st.status,serviceType:st.serviceType,provider:st.provider,q:st.q}));
  $('view').innerHTML='<div class="card"><h3>All bookings</h3><p class="hint">One service at a time, each with its own order. Tap for detail, quote, ledger and events.</p>'+
    filterBar('bookings',
      selectFilter('bookings','status','Status',['pending_payment','paid_awaiting_supplier','supplier_confirmed','completed','cancelled','cancellation_requested','refunded','supplier_booking_failed','supplier_rejected','no_show'],st.status)+
      selectFilter('bookings','serviceType','Service',['hotel','flight','transfer'],st.serviceType)+
      selectFilter('bookings','provider','Supplier',['alkiswah','platnova'],st.provider)+
      (st.q?'<span class="badge navy">Search: '+esc(st.q)+' <a href="#" id="clearQ" style="color:#f0d48a">✕</a></span>':'')
    )+'<div class="list">'+(data.rows.map(bookingCard).join('')||emptyState('🧾','No bookings found','Try another filter or search.'))+'</div>'+pager('bookings',data)+'</div>';
  bindFilters(); bindBookings(); bindPager();
  var c=$('clearQ'); if(c) c.onclick=function(e){e.preventDefault();st.q='';st.page=1;render('bookings');};
}

async function viewPayments(){
  var st=state.payments;
  var data=await api('/api/admin/orders'+qs({page:st.page,pageSize:15,status:st.status,q:st.q}));
  var t=data.totalsMinor;
  $('view').innerHTML='<div class="kpis">'+kpi('Collected',fmt(t.customerCollected),'net of refunds','navy')+
    kpi('Supplier payable',fmt(t.supplierPayable),'owed to suppliers','blue')+kpi('Fees',fmt(t.paymentFees),'gateway cost','blue')+
    kpi('Margin kept',fmt(t.marginRetained),'Najbair profit before costs')+kpi('Refunded',fmt(t.refundedToCustomers),'returned to customers','green')+'</div>'+
    '<div class="card"><h3>Payments / orders</h3><p class="hint">Every checkout: customer money split into supplier, fee and margin.</p>'+
    filterBar('payments',selectFilter('payments','status','Status',['awaiting_payment','paid','payment_failed','refunded','cancelled'],st.status))+
    '<div class="list">'+(data.rows.map(function(o){
      return '<div class="row-card"><span><span class="title">'+esc(o.booking?o.booking.title:o.reference)+'</span> '+testBadge(o.testPayment)+
        '<div class="muted">'+esc(o.reference)+(o.booking?' · '+esc(o.booking.reference):'')+' · '+when(o.paidAt||o.createdAt)+'</div></span>'+
        '<span class="hide-m"><b>'+esc(o.customer?o.customer.name:'—')+'</b><div class="muted">supplier '+fmt(o.supplierAmountMinor)+' · fee '+fmt(o.paymentFeeMinor)+'</div></span>'+
        '<span>'+badge(o.status)+'</span><span class="money"><b>'+fmt(o.customerAmountMinor)+'</b><div class="muted">margin '+fmt(o.marginMinor)+'</div></span></div>';
    }).join('')||emptyState('💳','No payments found',''))+'</div>'+pager('payments',data)+'</div>';
  bindFilters(); bindPager();
}

async function viewLedger(){
  var st=state.ledger;
  var data=await api('/api/admin/ledger'+qs({page:st.page,pageSize:20,type:st.type,q:st.q}));
  var typeCards=Object.entries(data.byType).map(function(e){return kpi(pretty(e[0]),fmt(e[1].amountMinor),e[1].entries+' entries','blue');}).join('');
  $('view').innerHTML='<div class="kpis">'+typeCards+'</div>'+
    '<div class="card"><h3>Money ledger</h3><p class="hint">The record of money that actually moved. Totals come from here, never from guesses.</p>'+
    filterBar('ledger',selectFilter('ledger','type','Type',Object.keys(data.byType),st.type))+
    '<div class="list">'+(data.rows.map(function(l){
      return '<div class="row-card"><span><span class="title">'+esc(pretty(l.type))+'</span><div class="muted">'+esc(l.bookingReference||'')+' · '+esc(l.orderReference||'')+' · '+when(l.createdAt)+'</div></span>'+
        '<span class="hide-m muted">'+esc(l.bookingTitle||'')+'</span><span>'+badge(l.direction)+'</span>'+
        '<span class="money"><b>'+fmt(l.amountMinor)+'</b><div class="muted">'+esc(l.currency||'NGN')+'</div></span></div>';
    }).join('')||emptyState('📒','No ledger entries','Ledger writes when a payment confirms.'))+'</div>'+pager('ledger',data)+'</div>';
  bindFilters(); bindPager();
}

async function viewCustomers(){
  var st=state.customers;
  var data=await api('/api/admin/customers'+qs({page:st.page,pageSize:20,q:st.q}));
  $('view').innerHTML='<div class="card"><h3>Customers</h3><p class="hint">Registered users, bookings and lifetime spend (paid orders).</p>'+
    '<div class="list">'+(data.rows.map(function(c){
      return '<div class="row-card"><span><span class="title">'+esc(c.name)+'</span><div class="muted">'+esc(c.email)+(c.phone?' · '+esc(c.phone):'')+' · joined '+when(c.createdAt)+'</div></span>'+
        '<span class="hide-m muted">'+c.bookings+' bookings · '+c.paidBookings+' paid'+(c.lastBookingAt?'<br>last '+when(c.lastBookingAt):'')+'</span>'+
        '<span></span><span class="money"><b>'+fmt(c.totalSpentMinor)+'</b><div class="muted">margin '+fmt(c.marginMinor)+'</div></span></div>';
    }).join('')||emptyState('👥','No customers found',''))+'</div>'+pager('customers',data)+'</div>';
  bindPager();
}

async function viewQuotes(){
  var st=state.quotes;
  var data=await api('/api/admin/quotes'+qs({page:st.page,pageSize:15,status:st.status,q:st.q}));
  $('view').innerHTML='<div class="card"><h3>Locked price quotes</h3><p class="hint">Server-decided prices, locked 30 minutes, one quote = one booking. App-sent prices are ignored.</p>'+
    filterBar('quotes',selectFilter('quotes','status','Status',['active','used','expired'],st.status))+
    '<div class="list">'+(data.rows.map(function(x){
      return '<div class="row-card"><span><span class="title">'+esc(x.title)+'</span> <span class="badge test">SAMPLE</span>'+
        '<div class="muted">'+esc(x.sku)+' · qty '+x.quantity+' · '+when(x.createdAt)+' · expires '+when(x.expiresAt)+'</div></span>'+
        '<span class="hide-m"><b>'+esc(x.customer?x.customer.name:'—')+'</b><div class="muted">supplier '+fmt(x.supplierAmountMinor)+' · fee '+fmt(x.paymentFeeMinor)+'</div></span>'+
        '<span>'+badge(x.status)+'</span><span class="money"><b>'+fmt(x.customerAmountMinor)+'</b><div class="muted">margin '+fmt(x.marginMinor)+'</div></span></div>';
    }).join('')||emptyState('🔒','No quotes found','Quotes are created when a customer checks out.'))+'</div>'+pager('quotes',data)+'</div>';
  bindFilters(); bindPager();
}

async function viewCatalogue(){
  var data=await api('/api/admin/catalogue');
  var groups={hotel:[],flight:[],transfer:[]};
  data.items.forEach(function(i){ (groups[i.serviceType]=groups[i.serviceType]||[]).push(i); });
  $('view').innerHTML='<div class="warn">⚠️ '+esc(data.note)+'<br>Planning rate ₦'+data.ngnPerSar+' = 1 SAR · payment fee '+(data.paymentFeeBps/100)+'%</div>'+
    Object.entries(groups).map(function(g){
      return '<div class="card"><h3>'+esc(pretty(g[0]))+'s</h3><p class="hint">Server price book — customer / supplier / fee / margin per unit.</p><div class="list">'+
        g[1].map(function(i){
          return '<div class="row-card"><span><span class="title">'+esc(i.title)+'</span> <span class="badge test">SAMPLE</span>'+
            '<div class="muted">'+esc(i.sku)+' · '+esc(i.provider)+(i.supplierListSar?' · list '+i.supplierListSar+' SAR':'')+'</div></span>'+
            '<span class="hide-m muted">supplier '+fmt(i.supplierAmountMinor)+'<br>fee '+fmt(i.paymentFeeMinor)+'</span><span></span>'+
            '<span class="money"><b>'+fmt(i.customerAmountMinor)+'</b><div class="muted">margin '+fmt(i.marginMinor)+'</div></span></div>';
        }).join('')+'</div></div>';
    }).join('');
}

async function viewSuppliers(){
  var data=await api('/api/admin/suppliers');
  $('view').innerHTML=(data.testPaymentsEnabled?'<div class="warn">⚠️ Test payments are ON. Supplier bookings are not sent with real money in test mode.</div>':'')+
    data.suppliers.map(function(s){
      return '<div class="card"><h3>'+esc(s.name)+' '+(s.configured?'<span class="badge green">CONNECTED</span>':'<span class="badge amber">NOT CONNECTED</span>')+'</h3>'+
        '<p class="hint">'+esc(s.note)+'</p><div class="kv">'+
        '<div><div class="label">Services</div><div class="value">'+esc(s.services.map(pretty).join(', '))+'</div></div>'+
        '<div><div class="label">API key</div><div class="value '+(s.configured?'ok':'off')+'">'+(s.configured?'Set in env':'Not set')+'</div></div>'+
        '<div><div class="label">Webhook secret</div><div class="value '+(s.webhookSecretSet?'ok':'off')+'">'+(s.webhookSecretSet?'Set in env':'Not set')+'</div></div>'+
        '<div><div class="label">Bookings</div><div class="value">'+s.bookings+' ('+s.paidBookings+' paid)</div></div>'+
        '<div><div class="label">Collected</div><div class="value">'+fmt(s.customerCollectedMinor)+'</div></div>'+
        '<div><div class="label">Margin</div><div class="value">'+fmt(s.marginMinor)+'</div></div>'+
        '</div></div>';
    }).join('');
}

async function viewSettings(){
  var s=await api('/api/admin/settings');
  var act=await api('/api/admin/activity?pageSize=15');
  $('view').innerHTML=s.warnings.map(function(w){return '<div class="warn">⚠️ '+esc(w)+'</div>';}).join('')+
    '<div class="card"><h3>System</h3><p class="hint">Health and non-secret configuration. Secret values are never shown.</p><div class="kv">'+
    '<div><div class="label">Service</div><div class="value">'+esc(s.service)+'</div></div>'+
    '<div><div class="label">Environment</div><div class="value">'+esc(s.environment)+'</div></div>'+
    '<div><div class="label">Node</div><div class="value">'+esc(s.nodeVersion)+'</div></div>'+
    '<div><div class="label">Uptime</div><div class="value">'+Math.floor(s.uptimeSeconds/60)+' min</div></div>'+
    '<div><div class="label">Test payments</div><div class="value '+(s.testPaymentsEnabled?'off':'ok')+'">'+(s.testPaymentsEnabled?'ON':'OFF')+'</div></div>'+
    '<div><div class="label">Quote lock</div><div class="value">'+s.config.quoteTtlMinutes+' minutes</div></div>'+
    '<div><div class="label">NGN per SAR</div><div class="value">₦'+s.config.ngnPerSar+'</div></div>'+
    '<div><div class="label">Payment fee</div><div class="value">'+(s.config.paymentFeeBps/100)+'%</div></div>'+
    '</div></div>'+
    '<div class="grid2"><div class="card"><h3>Secrets in env</h3><p class="hint">Set / not set only — values never leave the server.</p>'+
      Object.entries(s.secretsSet).map(function(e){return '<div class="hbar"><div class="row"><span>'+esc(e[0])+'</span><span class="'+(e[1]?'ok':'off')+'">'+(e[1]?'● Set':'○ Not set')+'</span></div></div>';}).join('')+'</div>'+
    '<div class="card"><h3>Records</h3><p class="hint">Rows stored per collection.</p>'+
      Object.entries(s.records).map(function(e){return '<div class="hbar"><div class="row"><span>'+esc(pretty(e[0]))+'</span><b>'+e[1]+'</b></div></div>';}).join('')+'</div></div>'+
    '<div class="card"><h3>Audit / activity</h3><p class="hint">Payment events and supplier webhook deliveries, newest first.</p>'+activityList(act.rows)+'</div>';
}

async function openBooking(id){
  $('drawer').className='open';
  $('panel').innerHTML='<button class="close" id="closePanel">✕</button><div class="empty">Loading…</div>';
  $('closePanel').onclick=closeDrawer;
  try{
    var b=await api('/api/admin/bookings/'+encodeURIComponent(id));
    var o=b.order||{};
    $('panel').innerHTML='<button class="close" id="closePanel">✕</button>'+
      '<div class="brand" style="margin-top:0">BOOKING</div><h2>'+esc(b.title)+'</h2>'+
      '<div>'+badge(b.status)+' '+testBadge(b.testPayment)+' <span class="badge navy">'+esc(b.reference)+'</span></div>'+
      '<p class="muted">'+esc(pretty(b.serviceType))+' · '+esc(b.provider||'')+' · created '+when(b.createdAt)+'</p>'+
      '<div class="kpis" style="grid-template-columns:1fr 1fr">'+
        kpi('Customer',fmt(o.customerAmountMinor),'order '+(o.reference||'—'),'navy')+
        kpi('Margin',fmt(o.marginMinor),'kept by Najbair')+
        kpi('Supplier',fmt(o.supplierAmountMinor),'payable','blue')+
        kpi('Fee',fmt(o.paymentFeeMinor),'gateway','blue')+'</div>'+
      '<div class="card"><h3>Customer</h3><div class="kv">'+
        '<div><div class="label">Name</div><div class="value">'+esc(b.customer?b.customer.name:'—')+'</div></div>'+
        '<div><div class="label">Email</div><div class="value">'+esc(b.customer?b.customer.email:'—')+'</div></div>'+
        '<div><div class="label">Phone</div><div class="value">'+esc(b.customer&&b.customer.phone?b.customer.phone:'—')+'</div></div>'+
        '<div><div class="label">Supplier ref</div><div class="value">'+esc(b.providerRef||'—')+'</div></div></div></div>'+
      (b.quote?'<div class="card"><h3>Locked quote 🔒</h3><p class="hint">'+esc(b.quote.pricingBasis||'')+'</p><div class="kv">'+
        '<div><div class="label">SKU</div><div class="value">'+esc(b.quote.sku)+'</div></div>'+
        '<div><div class="label">Quantity</div><div class="value">'+b.quote.quantity+'</div></div>'+
        '<div><div class="label">Status</div><div class="value">'+esc(pretty(b.quote.status))+'</div></div>'+
        '<div><div class="label">Expires</div><div class="value">'+when(b.quote.expiresAt)+'</div></div></div></div>':'')+
      '<div class="card"><h3>Ledger</h3>'+(b.ledger.length?b.ledger.map(function(l){
        return '<div class="hbar"><div class="row"><span>'+esc(pretty(l.type))+'</span><b>'+fmt(l.amountMinor)+'</b></div></div>';
      }).join(''):'<p class="muted">No ledger entries yet — payment not confirmed.</p>')+'</div>'+
      '<div class="card"><h3>Events</h3>'+activityList(
        b.paymentEvents.map(function(e){return {kind:'payment',type:e.type,createdAt:e.createdAt,orderReference:o.reference};})
        .concat(b.supplierEvents.map(function(e){return {kind:'supplier_webhook',type:e.eventType,createdAt:e.createdAt,bookingRef:e.bookingRef,providerStatus:e.providerStatus};}))
        .sort(function(a,c){return String(c.createdAt).localeCompare(String(a.createdAt));})
      )+'</div>'+
      '<div class="card"><h3>Booking details</h3><pre style="white-space:pre-wrap;font-size:13px;color:#33475f">'+esc(JSON.stringify(b.details||{},null,2))+'</pre></div>';
    $('closePanel').onclick=closeDrawer;
  }catch(e){ $('panel').innerHTML='<button class="close" id="closePanel">✕</button><div class="err">'+esc(e.message)+'</div>'; $('closePanel').onclick=closeDrawer; }
}
function closeDrawer(){ $('drawer').className=''; }
$('scrim').onclick=closeDrawer;
document.addEventListener('keydown',function(e){ if(e.key==='Escape') closeDrawer(); });

async function openDashboard(){
  token=$('token').value.trim();
  $('loginErr').textContent='';
  if(!token){ $('loginErr').textContent='Enter the admin token.'; return; }
  $('load').disabled=true; $('load').textContent='Checking…';
  try{
    summary=await api('/api/admin/summary');
    $('login').style.display='none'; $('app').style.display='block';
    await render('dashboard');
    toast('Welcome, Prince 👑 Admin loaded.');
  }catch(e){ $('loginErr').textContent=e.message; }
  $('load').disabled=false; $('load').textContent='Open dashboard';
}
$('load').onclick=openDashboard;
$('token').addEventListener('keydown',function(e){ if(e.key==='Enter') openDashboard(); });
$('refresh').onclick=function(){ render(currentView); toast('Refreshed'); };
function doSearch(){
  var q=$('globalSearch').value.trim();
  state.bookings.q=q; state.bookings.page=1;
  state.customers.q=q; state.payments.q=q; state.quotes.q=q; state.ledger.q=q;
  render('bookings');
}
$('searchBtn').onclick=doSearch;
$('globalSearch').addEventListener('keydown',function(e){ if(e.key==='Enter') doSearch(); });
</script></body></html>`;
