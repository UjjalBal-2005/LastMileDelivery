/* ============================================================
   MOCK DATA LAYER
   Replace these arrays with real API calls, e.g.:
     const orders = await fetch('/api/orders').then(r => r.json());
   Everything below renders purely from these three arrays plus
   the derived stats, so swapping the data source is the only
   integration step needed.
   ============================================================ */

const STATUS = { TRANSIT:'transit', DELIVERED:'delivered', DELAYED:'delayed', PENDING:'pending' };

const drivers = [
  { id:'D-104', name:'Rahul Sahoo',    status:'onroute',   load:3, rating:4.8 },
  { id:'D-108', name:'Priya Nayak',    status:'onroute',   load:5, rating:4.9 },
  { id:'D-111', name:'Suresh Behera',  status:'available', load:0, rating:4.6 },
  { id:'D-114', name:'Anita Mishra',   status:'available', load:0, rating:4.7 },
  { id:'D-119', name:'Manoj Patra',    status:'offline',   load:0, rating:4.5 },
  { id:'D-122', name:'Sneha Rout',     status:'onroute',   load:2, rating:4.9 },
  { id:'D-126', name:'Bikash Dash',    status:'offline',   load:0, rating:4.4 },  // has no vehicle yet, so the allotment flow can be tried
];

/* Vehicle fleet.
   status:
     'inuse'    allotted to a driver (driverId is set)
     'free'     available for transport, not allotted to anyone
     'inactive' out of service
   Rules (enforced in the functions in the VEHICLES section):
     - a vehicle can only be allotted while its status is 'free'
     - an allotted vehicle belongs to exactly one driver, and a driver holds one vehicle at a time
     - an 'inuse' vehicle can only be released when its driver has no active delivery
     - only 'free' vehicles can be marked inactive                                        */
const VSTATUS = { INUSE:'inuse', FREE:'free', INACTIVE:'inactive' };
const vehicleStatusLabel = { inuse:'In use', free:'Free', inactive:'Inactive' };

const vehicles = [
  { id:'V-01', type:'Bike', reg:'OD-05 AB 4410', status:VSTATUS.INUSE,    driverId:'D-104' },
  { id:'V-02', type:'Van',  reg:'OD-02 CD 2210', status:VSTATUS.INUSE,    driverId:'D-108' },
  { id:'V-03', type:'Bike', reg:'OD-05 AB 7788', status:VSTATUS.INUSE,    driverId:'D-111' },
  { id:'V-04', type:'Bike', reg:'OD-02 EF 3391', status:VSTATUS.INUSE,    driverId:'D-114' },
  { id:'V-05', type:'Van',  reg:'OD-05 GH 6620', status:VSTATUS.INUSE,    driverId:'D-119' },
  { id:'V-06', type:'Bike', reg:'OD-02 JK 9012', status:VSTATUS.INUSE,    driverId:'D-122' },
  { id:'V-07', type:'Bike', reg:'OD-05 LM 1537', status:VSTATUS.FREE,     driverId:null },
  { id:'V-08', type:'Van',  reg:'OD-02 NP 8204', status:VSTATUS.FREE,     driverId:null },
  { id:'V-09', type:'Bike', reg:'OD-05 QR 6071', status:VSTATUS.INACTIVE, driverId:null },
];

const orders = [
  { id:'LMD-8801', customer:'Ipsita Das',      phone:'+91 94370 11023', address:'Saheed Nagar, Bhubaneswar',   placed:'09:12', driver:'Rahul Sahoo',   status:STATUS.TRANSIT,   eta:'12 min',              parcel:{ id:'PKG-8801-1', count:1, weightKg:2.4, dimensionsCm:'30×20×15' } },
  { id:'LMD-8802', customer:'Debasish Nayak',  phone:'+91 90783 22417', address:'Patia, Bhubaneswar',          placed:'09:20', driver:'Priya Nayak',   status:STATUS.TRANSIT,   eta:'26 min',              parcel:{ id:'PKG-8802-1', count:2, weightKg:5.1, dimensionsCm:'40×30×25' } },
  { id:'LMD-8803', customer:'Manisha Sahu',    phone:'+91 98610 55381', address:'Chandrasekharpur',            placed:'08:40', driver:'Sneha Rout',    status:STATUS.DELAYED,   eta:'overdue 18 min',      parcel:{ id:'PKG-8803-1', count:1, weightKg:1.2, dimensionsCm:'25×18×10' } },
  { id:'LMD-8804', customer:'Ajit Panda',      phone:'+91 93380 67219', address:'Jaydev Vihar',                placed:'09:35', driver:'—',             status:STATUS.PENDING,   eta:'awaiting pickup',     parcel:{ id:'PKG-8804-1', count:3, weightKg:7.8, dimensionsCm:'45×35×30' } },
  { id:'LMD-8805', customer:'Rashmi Rekha',    phone:'+91 99370 84512', address:'Nayapalli',                   placed:'07:55', driver:'Manoj Patra',   status:STATUS.DELIVERED, eta:'delivered 08:41',    parcel:{ id:'PKG-8805-1', count:1, weightKg:0.8, dimensionsCm:'20×15×8' } },
  { id:'LMD-8806', customer:'Kiran Kumar',     phone:'+91 91787 34490', address:'Old Town, Bhubaneswar',       placed:'08:10', driver:'Suresh Behera', status:STATUS.DELIVERED, eta:'delivered 08:52',    parcel:{ id:'PKG-8806-1', count:1, weightKg:3.5, dimensionsCm:'35×25×20' } },
  { id:'LMD-8807', customer:'Swagatika Jena',  phone:'+91 96921 40275', address:'Khandagiri',                  placed:'09:02', driver:'Rahul Sahoo',   status:STATUS.TRANSIT,   eta:'34 min',              parcel:{ id:'PKG-8807-1', count:1, weightKg:1.9, dimensionsCm:'28×20×12' } },
  { id:'LMD-8808', customer:'Bibhu Prasad',    phone:'+91 90402 78136', address:'Kalinga Nagar',               placed:'08:22', driver:'Sneha Rout',    status:STATUS.DELAYED,   eta:'overdue 6 min',       parcel:{ id:'PKG-8808-1', count:2, weightKg:4.6, dimensionsCm:'38×28×22' } },
  { id:'LMD-8809', customer:'Lopamudra Sahoo', phone:'+91 97768 51360', address:'Vani Vihar',                  placed:'09:41', driver:'—',             status:STATUS.PENDING,   eta:'awaiting pickup',     parcel:{ id:'PKG-8809-1', count:1, weightKg:1.0, dimensionsCm:'22×16×10' } },
  { id:'LMD-8810', customer:'Tapas Ranjan',    phone:'+91 95839 62704', address:'Rasulgarh',                   placed:'07:30', driver:'Priya Nayak',   status:STATUS.DELIVERED, eta:'delivered 08:15',    parcel:{ id:'PKG-8810-1', count:1, weightKg:2.0, dimensionsCm:'26×19×14' } },
];

// Incoming requests that haven't been assigned to a driver yet — the
// admin approves or declines each before it becomes a live delivery.
const orderRequests = [
  { id:'REQ-2231', customer:'Nabin Swain',    address:'Bapuji Nagar, Bhubaneswar', requestedAt:'09:48', parcelCount:1, weightKg:1.8 },
  { id:'REQ-2232', customer:'Sunita Behera',  address:'Chandaka, Bhubaneswar',     requestedAt:'09:52', parcelCount:2, weightKg:4.2 },
  { id:'REQ-2233', customer:'Om Prakash Sahu',address:'Baramunda, Bhubaneswar',    requestedAt:'09:55', parcelCount:1, weightKg:0.9 },
];

/* ============================================================
   AUTH GATE (demo only)
   ============================================================ */

function signOut(){
  window.location.href = 'login.html'; // Make sure this matches your login file name
}

/* ============================================================
   NAVIGATION
   ============================================================ */
document.querySelectorAll('.nav-item').forEach(item => {
  item.addEventListener('click', () => {
    document.querySelectorAll('.nav-item').forEach(i => i.classList.remove('active'));
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    item.classList.add('active');
    document.getElementById('view-' + item.dataset.view).classList.add('active');
  });
});

/* ============================================================
   RENDER: OVERVIEW
   ============================================================ */
function renderStats(){
  const inTransit = orders.filter(o => o.status === STATUS.TRANSIT).length;
  const delivered = orders.filter(o => o.status === STATUS.DELIVERED).length;
  const delayed   = orders.filter(o => o.status === STATUS.DELAYED).length;
  const activeDrivers = drivers.filter(d => d.status !== 'offline').length;

  const stats = [
    { label:'Orders today', value: orders.length, delta:'+8 vs yesterday', up:true },
    { label:'In transit', value: inTransit, delta:`${activeDrivers} drivers moving`, up:true },
    { label:'Delivered', value: delivered, delta:'on pace for target', up:true },
    { label:'Delayed', value: delayed, delta: delayed ? 'needs dispatch review' : 'none right now', up:false },
    { label:'Avg delivery time', value:'34m', delta:'-3m vs last week', up:true },
  ];

  document.getElementById('stat-strip').innerHTML = stats.map(s => `
    <div class="stat">
      <div class="label">${s.label}</div>
      <div class="num">${s.value}</div>
      <div class="delta ${s.up ? 'up' : 'down'}">${s.delta}</div>
    </div>
  `).join('');

  document.getElementById('nav-badge-transit').textContent = inTransit;
}

function renderDonut(){
  const counts = {
    transit: orders.filter(o => o.status === STATUS.TRANSIT).length,
    delivered: orders.filter(o => o.status === STATUS.DELIVERED).length,
    delayed: orders.filter(o => o.status === STATUS.DELAYED).length,
    pending: orders.filter(o => o.status === STATUS.PENDING).length,
  };
  const colors = { transit:'#2F7C74', delivered:'#3F8F5F', delayed:'#C1443C', pending:'#E8A33D' };
  const total = Object.values(counts).reduce((a,b) => a+b, 0);

  let cursor = 0;
  const stops = [];
  Object.entries(counts).forEach(([key, val]) => {
    if (!val) return;
    const start = (cursor / total) * 360;
    cursor += val;
    const end = (cursor / total) * 360;
    stops.push(`${colors[key]} ${start}deg ${end}deg`);
  });
  const donut = document.getElementById('donut');
  donut.style.cssText = `width:120px;height:120px;border-radius:50%;background:conic-gradient(${stops.join(', ')});flex:none;`;

  const labels = { transit:'In transit', delivered:'Delivered', delayed:'Delayed', pending:'Pending pickup' };
  document.getElementById('donut-legend').innerHTML = Object.entries(counts).map(([key,val]) => `
    <div class="legend-row">
      <div class="swatch" style="background:${colors[key]}"></div>
      ${labels[key]}
      <span class="legend-val">${val}</span>
    </div>
  `).join('');
}

/* ============================================================
   RENDER: ORDER REQUESTS (approve / decline)
   ============================================================ */
function renderRequests(){
  const list = document.getElementById('request-list');
  document.getElementById('request-count').textContent = orderRequests.length;
  if (!orderRequests.length){
    list.innerHTML = `<div class="empty">No pending requests — you're caught up.</div>`;
    return;
  }
  list.innerHTML = orderRequests.map(r => `
    <div class="request-row">
      <div>
        <div class="request-top">
          <span class="track-id">${r.id}</span>
          <span class="mono" style="color:var(--slate-light)">${r.requestedAt}</span>
        </div>
        <div class="request-customer">${r.customer}</div>
        <div class="request-meta">${r.address} · ${r.parcelCount} parcel${r.parcelCount>1?'s':''} · ${r.weightKg} kg</div>
      </div>
      <div class="request-actions">
        <button class="btn-ghost btn-decline" onclick="declineRequest('${r.id}')">Decline</button>
        <button class="btn-ghost btn-approve" onclick="approveRequest('${r.id}')">Approve</button>
      </div>
    </div>
  `).join('');
}
function approveRequest(id){
  const i = orderRequests.findIndex(r => r.id === id);
  if (i > -1) orderRequests.splice(i, 1);
  renderRequests();
}
function declineRequest(id){
  const i = orderRequests.findIndex(r => r.id === id);
  if (i > -1) orderRequests.splice(i, 1);
  renderRequests();
}

function renderFlagged(){
  const flagged = orders.filter(o => o.status === STATUS.DELAYED || o.status === STATUS.PENDING);
  const body = document.getElementById('flagged-body');
  if (!flagged.length){
    body.innerHTML = `<tr><td colspan="5" class="empty">Nothing delayed or pending right now.</td></tr>`;
    return;
  }
  body.innerHTML = flagged.map(o => `
    <tr onclick="openOrderDrawer('${o.id}')" style="cursor:pointer">
      <td class="track-id">${o.id}</td>
      <td>${o.customer}</td>
      <td>${o.driver}</td>
      <td class="mono">${o.eta}</td>
      <td><span class="pill ${o.status}">${pillLabel[o.status]}</span></td>
    </tr>
  `).join('');
}

/* ============================================================
   RENDER: LIVE DELIVERIES
   ============================================================ */
let deliveryFilter = 'all';
function renderDeliveryFilters(){
  const options = [
    { key:'all', label:'All' },
    { key:STATUS.TRANSIT, label:'In transit' },
    { key:STATUS.PENDING, label:'Pending pickup' },
    { key:STATUS.DELAYED, label:'Delayed' },
    { key:STATUS.DELIVERED, label:'Delivered' },
  ];
  document.getElementById('delivery-filters').innerHTML = options.map(o => `
    <div class="filter-chip ${deliveryFilter===o.key?'active':''}" onclick="setDeliveryFilter('${o.key}')">${o.label}</div>
  `).join('');
}
function setDeliveryFilter(key){ deliveryFilter = key; renderDeliveryFilters(); renderDeliveries(); }

const pillLabel = { transit:'In transit', delivered:'Delivered', delayed:'Delayed', pending:'Pending' };

function renderDeliveries(){
  const q = (document.getElementById('delivery-search').value || '').toLowerCase();
  let rows = orders.filter(o => deliveryFilter === 'all' || o.status === deliveryFilter);
  rows = rows.filter(o => o.id.toLowerCase().includes(q) || o.customer.toLowerCase().includes(q));

  const body = document.getElementById('deliveries-body');
  if (!rows.length){
    body.innerHTML = `<tr><td colspan="6" class="empty">No deliveries match this search.</td></tr>`;
    return;
  }
  body.innerHTML = rows.map(o => `
    <tr onclick="openOrderDrawer('${o.id}')" style="cursor:pointer">
      <td class="track-id">${o.id}</td>
      <td>${o.customer}</td>
      <td>${o.address}</td>
      <td>${o.driver}</td>
      <td class="mono">${o.eta}</td>
      <td><span class="pill ${o.status}">${pillLabel[o.status]}</span></td>
    </tr>
  `).join('');
}

/* ============================================================
   RENDER: DRIVERS
   ============================================================ */
const driverStatusLabel = { available:'Available', onroute:'On delivery', offline:'Offline' };

function initials(name){ return name.split(' ').map(p => p[0]).join('').slice(0,2).toUpperCase(); }

function renderDrivers(){
  const q = (document.getElementById('driver-search').value || '').toLowerCase();
  const list = drivers.filter(d => d.name.toLowerCase().includes(q));
  const grid = document.getElementById('driver-grid');
  if (!list.length){
    grid.innerHTML = `<div class="empty">No drivers match this search.</div>`;
    return;
  }
  grid.innerHTML = list.map(d => `
    <div class="driver-card status-${d.status}">
      <div class="driver-top">
        <div class="driver-avatar">${initials(d.name)}</div>
        <div>
          <div class="driver-name">${d.name}</div>
          <div class="driver-vehicle">${vehicleLabel(d.id)}</div>
        </div>
      </div>
      <span class="pill ${d.status === 'onroute' ? 'transit' : d.status === 'available' ? 'delivered' : 'offline'}">${driverStatusLabel[d.status]}</span>
      <div class="driver-meta">
        <span>Active load <b>${d.load}</b></span>
        <span>Rating <b>${d.rating}</b></span>
      </div>
      <div class="driver-actions">
        <button class="btn-ghost" id="notify-${d.id}" onclick="notifyDriver('${d.id}')">Notify driver</button>
        <button class="btn-ghost" onclick="openDriverDrawer('${d.id}')">Details</button>
      </div>
    </div>
  `).join('');
}

function notifyDriver(id){
  const btn = document.getElementById('notify-' + id);
  if (!btn || btn.disabled) return;
  const original = btn.textContent;
  btn.textContent = 'Notified ✓';
  btn.disabled = true;
  setTimeout(() => { btn.textContent = original; btn.disabled = false; }, 1800);
}

/* ============================================================
   RENDER: VEHICLES (status + allotment)
   ============================================================ */
function driverById(id){ return drivers.find(d => d.id === id) || null; }
function vehicleOf(driverId){ return vehicles.find(v => v.driverId === driverId) || null; }
function vehicleLabel(driverId){
  const v = vehicleOf(driverId);
  return v ? `${v.type} · ${v.reg}` : 'No vehicle assigned';
}
// A vehicle can only be released when its driver has nothing out for delivery.
function canRelease(v){
  const d = driverById(v.driverId);
  return !!d && d.load === 0 && d.status !== 'onroute';
}

let vehicleFilter = 'all';
function renderVehicleFilters(){
  const count = key => key === 'all' ? vehicles.length : vehicles.filter(v => v.status === key).length;
  const options = [
    { key:'all', label:'All' },
    { key:VSTATUS.FREE, label:'Free' },
    { key:VSTATUS.INUSE, label:'In use' },
    { key:VSTATUS.INACTIVE, label:'Inactive' },
  ];
  document.getElementById('vehicle-filters').innerHTML = options.map(o => `
    <div class="filter-chip ${vehicleFilter===o.key?'active':''}" onclick="setVehicleFilter('${o.key}')">${o.label} · ${count(o.key)}</div>
  `).join('');
}
function setVehicleFilter(key){ vehicleFilter = key; renderVehicleFilters(); renderVehicles(); }

function vehicleActions(v){
  // "Allot" is only ever enabled for Free vehicles.
  const allotBlocked = `<button class="btn-ghost" disabled title="Only free vehicles can be allotted">Allot to driver</button>`;
  if (v.status === VSTATUS.FREE){
    return `<div class="request-actions">
      <button class="btn-ghost btn-approve" onclick="openAllotDrawer('${v.id}')">Allot to driver</button>
      <button class="btn-ghost" onclick="setVehicleInactive('${v.id}')">Mark inactive</button>
    </div>`;
  }
  if (v.status === VSTATUS.INUSE){
    const ok = canRelease(v);
    return `<div class="request-actions">${allotBlocked}
      <button class="btn-ghost" ${ok ? '' : 'disabled title="Driver has an active delivery"'} onclick="releaseVehicle('${v.id}')">Release</button>
    </div>`;
  }
  return `<div class="request-actions">${allotBlocked}
    <button class="btn-ghost" onclick="reactivateVehicle('${v.id}')">Reactivate</button>
  </div>`;
}

function renderVehicles(){
  const q = (document.getElementById('vehicle-search').value || '').toLowerCase();
  let rows = vehicles.filter(v => vehicleFilter === 'all' || v.status === vehicleFilter);
  rows = rows.filter(v => {
    const d = driverById(v.driverId);
    return v.reg.toLowerCase().includes(q) || v.type.toLowerCase().includes(q) || (d && d.name.toLowerCase().includes(q));
  });
  const body = document.getElementById('vehicles-body');
  if (!rows.length){
    body.innerHTML = `<tr><td colspan="4" class="empty">No vehicles match this search.</td></tr>`;
    return;
  }
  body.innerHTML = rows.map(v => {
    const d = driverById(v.driverId);
    return `
    <tr>
      <td><div class="vreg">${v.reg}</div><div class="request-meta">${v.type} · ${v.id}</div></td>
      <td><span class="pill ${v.status}">${vehicleStatusLabel[v.status]}</span></td>
      <td>${d ? `${d.name}<div class="track-id">${d.id}</div>` : '<span class="muted">Not allotted</span>'}</td>
      <td>${vehicleActions(v)}</td>
    </tr>`;
  }).join('');
}

function refreshVehicleViews(){
  renderVehicleFilters();
  renderVehicles();
  renderDrivers();   // driver cards read their vehicle from the fleet list
  document.getElementById('nav-badge-free').textContent = vehicles.filter(v => v.status === VSTATUS.FREE).length;
}

// The core rule: allotment only works on a Free vehicle, and a driver holds one vehicle at a time.
function allotVehicle(vehicleId, driverId){
  const v = vehicles.find(x => x.id === vehicleId);
  const d = driverById(driverId);
  if (!v || !d) return false;
  if (v.status !== VSTATUS.FREE) return false;
  if (vehicleOf(driverId)) return false;
  v.driverId = driverId;
  v.status = VSTATUS.INUSE;
  return true;
}
function releaseVehicle(vehicleId){
  const v = vehicles.find(x => x.id === vehicleId);
  if (!v || v.status !== VSTATUS.INUSE || !canRelease(v)) return false;
  v.driverId = null;
  v.status = VSTATUS.FREE;
  refreshVehicleViews();
  return true;
}
function setVehicleInactive(vehicleId){
  const v = vehicles.find(x => x.id === vehicleId);
  if (!v || v.status !== VSTATUS.FREE) return false;
  v.status = VSTATUS.INACTIVE;
  refreshVehicleViews();
  return true;
}
function reactivateVehicle(vehicleId){
  const v = vehicles.find(x => x.id === vehicleId);
  if (!v || v.status !== VSTATUS.INACTIVE) return false;
  v.status = VSTATUS.FREE;
  refreshVehicleViews();
  return true;
}

function openAllotDrawer(vehicleId){
  const v = vehicles.find(x => x.id === vehicleId);
  if (!v) return;
  if (v.status !== VSTATUS.FREE){
    openDrawer(`
      <div class="drawer-title">Can't allot ${v.reg}</div>
      <div class="drawer-sub">Only free vehicles can be allotted. This one is ${vehicleStatusLabel[v.status].toLowerCase()}.</div>
    `);
    return;
  }
  const eligible = drivers.filter(d => !vehicleOf(d.id));
  openDrawer(`
    <div class="drawer-title">Allot vehicle</div>
    <div class="drawer-sub">${v.type} · ${v.reg}</div>
    <span class="pill free">Free</span>
    <hr class="drawer-divider">
    ${eligible.length ? `
      <div class="drawer-block">
        <div class="k">Allot to driver</div>
        <select id="allot-driver" class="drawer-select">
          ${eligible.map(d => `<option value="${d.id}">${d.name} (${d.id})</option>`).join('')}
        </select>
      </div>
      <button class="btn-solid" style="width:100%;" onclick="confirmAllot('${v.id}')">Confirm allotment</button>
    ` : `<div class="hint">Every driver already has a vehicle. Release one first.</div>`}
  `);
}
function confirmAllot(vehicleId){
  const sel = document.getElementById('allot-driver');
  if (!sel) return;
  if (allotVehicle(vehicleId, sel.value)){
    closeDrawer();
    refreshVehicleViews();
  }
}

/* ============================================================
   RENDER: ORDERS
   ============================================================ */
function renderOrders(){
  const q = (document.getElementById('order-search').value || '').toLowerCase();
  const rows = orders.filter(o =>
    o.id.toLowerCase().includes(q) ||
    o.customer.toLowerCase().includes(q) ||
    o.address.toLowerCase().includes(q)
  );
  const body = document.getElementById('orders-body');
  if (!rows.length){
    body.innerHTML = `<tr><td colspan="8" class="empty">No orders match this search.</td></tr>`;
    return;
  }
  body.innerHTML = rows.map(o => `
    <tr onclick="openOrderDrawer('${o.id}')" style="cursor:pointer">
      <td class="track-id">${o.id}</td>
      <td>${o.customer}</td>
      <td>${o.address}</td>
      <td>
        <div>${o.parcel.count} parcel${o.parcel.count>1?'s':''} · ${o.parcel.weightKg} kg</div>
        <div class="track-id">${o.parcel.id}</div>
      </td>
      <td class="mono">${o.placed}</td>
      <td>${o.driver}</td>
      <td><span class="pill ${o.status}">${pillLabel[o.status]}</span></td>
      <td>
        <button class="btn-ghost" onclick="event.stopPropagation(); contactCustomer(this)">Call / notify</button>
      </td>
    </tr>
  `).join('');
}

function contactCustomer(btn){
  if (!btn || btn.disabled) return;
  const original = btn.textContent;
  btn.textContent = 'Notified ✓';
  btn.disabled = true;
  setTimeout(() => { btn.textContent = original; btn.disabled = false; }, 1800);
}

/* ============================================================
   DETAIL DRAWER
   ============================================================ */
function openDrawer(html){
  document.getElementById('drawer-content').innerHTML = html;
  document.getElementById('drawer').classList.add('open');
  document.getElementById('drawer-backdrop').classList.add('open');
}
function closeDrawer(){
  document.getElementById('drawer').classList.remove('open');
  document.getElementById('drawer-backdrop').classList.remove('open');
}
function openOrderDrawer(id){
  const o = orders.find(x => x.id === id);
  if (!o) return;
  openDrawer(`
    <div class="drawer-title">${o.id}</div>
    <div class="drawer-sub">Placed at ${o.placed} today</div>
    <span class="pill ${o.status}">${pillLabel[o.status]}</span>
    <hr class="drawer-divider">
    <div class="drawer-block"><div class="k">Customer</div><div class="v">${o.customer}</div></div>
    <div class="drawer-block"><div class="k">Phone</div><div class="v">${o.phone}</div></div>
    <div class="drawer-block"><div class="k">Delivery address</div><div class="v">${o.address}</div></div>
    <div class="drawer-block"><div class="k">Assigned driver</div><div class="v">${o.driver}</div></div>
    <div class="drawer-block"><div class="k">ETA / outcome</div><div class="v">${o.eta}</div></div>
    <hr class="drawer-divider">
    <div class="drawer-block"><div class="k">Parcel ID</div><div class="v">${o.parcel.id}</div></div>
    <div class="drawer-block"><div class="k">Parcel count</div><div class="v">${o.parcel.count}</div></div>
    <div class="drawer-block"><div class="k">Weight</div><div class="v">${o.parcel.weightKg} kg</div></div>
    <div class="drawer-block"><div class="k">Dimensions (L×W×H)</div><div class="v">${o.parcel.dimensionsCm} cm</div></div>
    <button class="btn-ghost" style="width:100%;margin-top:4px;" onclick="contactCustomer(this)">Call / notify customer</button>
  `);
}
function openDriverDrawer(id){
  const d = drivers.find(x => x.id === id);
  if (!d) return;
  const activeOrders = orders.filter(o => o.driver === d.name);
  openDrawer(`
    <div class="drawer-title">${d.name}</div>
    <div class="drawer-sub">${d.id} · ${vehicleLabel(d.id)}</div>
    <span class="pill ${d.status === 'onroute' ? 'transit' : d.status === 'available' ? 'delivered' : 'offline'}">${driverStatusLabel[d.status]}</span>
    <hr class="drawer-divider">
    <div class="drawer-block"><div class="k">Rating</div><div class="v">${d.rating} / 5</div></div>
    <div class="drawer-block"><div class="k">Active load</div><div class="v">${d.load} parcel(s)</div></div>
    <div class="drawer-block">
      <div class="k">Assigned orders</div>
      <div class="v">${activeOrders.length ? activeOrders.map(o => o.id + ' — ' + pillLabel[o.status]).join('<br>') : 'None right now'}</div>
    </div>
  `);
}

/* ============================================================
   INIT
   ============================================================ */
function initDashboard(){
  document.getElementById('today-chip').textContent = new Date().toLocaleDateString(undefined, { weekday:'long', month:'short', day:'numeric' });
  renderStats();
  renderDonut();
  renderRequests();
  renderFlagged();
  renderDeliveryFilters();
  renderDeliveries();
  refreshVehicleViews();   // also renders the driver cards
  renderOrders();
}

// Auto-enter for local preview convenience. Remove this line once
// real authentication is wired up, so the login gate is enforced.
initDashboard();
