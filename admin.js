/* ============================================================
   STATE & PERSISTENCE LAYER (localStorage backed)
   All 7 Priority Points Included:
   1. Right-side Interactive Map on Dashboard
   2. Real Latitude / Longitude GPS Coordinates (Bhubaneswar)
   3. Live Tracking + Dynamic Sender ETA Countdown
   4. Vehicle Registration (Onboarding & De-boarding)
   5. Driver Registration (Name, Age, Mobile, Valid License Check — Rejects if no valid license)
   6. Each Vehicle Assigned to a Driver + Status (In Use, Free, Inactive)
   7. Vehicle Allotment Possible ONLY for "Free" State
   ============================================================ */

const STATUS = { TRANSIT:'transit', DELIVERED:'delivered', DELAYED:'delayed', PENDING:'pending' };
const VSTATUS = { INUSE:'inuse', FREE:'free', INACTIVE:'inactive' };
const vehicleStatusLabel = { inuse:'In use', free:'Free', inactive:'Inactive' };
const pillLabel = { transit:'In transit', delivered:'Delivered', delayed:'Delayed', pending:'Pending' };
const driverStatusLabel = { available:'Available', onroute:'On delivery', offline:'Offline' };

// Central Hub: Master Canteen / Central Bhubaneswar
const HUB_COORDS = { lat: 20.2660, lng: 85.8435 };

const DEFAULT_DRIVERS = [
  { id:'D-104', name:'Rahul Sahoo',   age:28, mobile:'9437011223', license:'OD05-20190012345', status:'onroute',   load:2, rating:4.8 },
  { id:'D-108', name:'Priya Nayak',   age:26, mobile:'9078322411', license:'OD02-20200054321', status:'onroute',   load:1, rating:4.9 },
  { id:'D-111', name:'Suresh Behera', age:32, mobile:'9861055312', license:'OD05-20170098765', status:'available', load:0, rating:4.6 },
  { id:'D-114', name:'Anita Mishra',  age:29, mobile:'9338067299', license:'OD02-20180045678', status:'available', load:0, rating:4.7 },
  { id:'D-119', name:'Manoj Patra',   age:35, mobile:'9937084500', license:'OD05-20150011223', status:'offline',   load:0, rating:4.5 },
  { id:'D-122', name:'Sneha Rout',    age:25, mobile:'9178734488', license:'OD02-20210077889', status:'onroute',   load:2, rating:4.9 },
  { id:'D-126', name:'Bikash Dash',   age:30, mobile:'9692140211', license:'OD05-20180033445', status:'available', load:0, rating:4.4 },
];

const DEFAULT_VEHICLES = [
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

const DEFAULT_ORDERS = [
  { id:'LMD-8801', customer:'Ipsita Das',      phone:'+91 94370 11023', address:'Saheed Nagar, Bhubaneswar',   placed:'09:12', driver:'Rahul Sahoo',   status:STATUS.TRANSIT,   eta:'12 min', etaMin:12, curLat:20.2810, curLng:85.8440, destLat:20.2918, destLng:85.8453, parcel:{ id:'PKG-8801-1', count:1, weightKg:2.4, dimensionsCm:'30×20×15' } },
  { id:'LMD-8802', customer:'Debasish Nayak',  phone:'+91 90783 22417', address:'Patia, Bhubaneswar',          placed:'09:20', driver:'Priya Nayak',   status:STATUS.TRANSIT,   eta:'26 min', etaMin:26, curLat:20.3210, curLng:85.8220, destLat:20.3548, destLng:85.8189, parcel:{ id:'PKG-8802-1', count:2, weightKg:5.1, dimensionsCm:'40×30×25' } },
  { id:'LMD-8803', customer:'Manisha Sahu',    phone:'+91 98610 55381', address:'Chandrasekharpur',            placed:'08:40', driver:'Sneha Rout',    status:STATUS.DELAYED,   eta:'overdue 18 min', etaMin:9, curLat:20.3190, curLng:85.8165, destLat:20.3302, destLng:85.8180, parcel:{ id:'PKG-8803-1', count:1, weightKg:1.2, dimensionsCm:'25×18×10' } },
  { id:'LMD-8804', customer:'Ajit Panda',      phone:'+91 93380 67219', address:'Jaydev Vihar',                placed:'09:35', driver:'—',             status:STATUS.PENDING,   eta:'awaiting pickup', etaMin:20, curLat:20.2660, curLng:85.8435, destLat:20.2995, destLng:85.8245, parcel:{ id:'PKG-8804-1', count:3, weightKg:7.8, dimensionsCm:'45×35×30' } },
  { id:'LMD-8805', customer:'Rashmi Rekha',    phone:'+91 99370 84512', address:'Nayapalli',                   placed:'07:55', driver:'Manoj Patra',   status:STATUS.DELIVERED, eta:'delivered 08:41', etaMin:0, curLat:20.2921, curLng:85.8130, destLat:20.2921, destLng:85.8130, parcel:{ id:'PKG-8805-1', count:1, weightKg:0.8, dimensionsCm:'20×15×8' } },
  { id:'LMD-8806', customer:'Kiran Kumar',     phone:'+91 91787 34490', address:'Old Town, Bhubaneswar',       placed:'08:10', driver:'Suresh Behera', status:STATUS.DELIVERED, eta:'delivered 08:52', etaMin:0, curLat:20.2415, curLng:85.8338, destLat:20.2415, destLng:85.8338, parcel:{ id:'PKG-8806-1', count:1, weightKg:3.5, dimensionsCm:'35×25×20' } },
  { id:'LMD-8807', customer:'Swagatika Jena',  phone:'+91 96921 40275', address:'Khandagiri',                  placed:'09:02', driver:'Rahul Sahoo',   status:STATUS.TRANSIT,   eta:'34 min', etaMin:34, curLat:20.2630, curLng:85.8050, destLat:20.2569, destLng:85.7792, parcel:{ id:'PKG-8807-1', count:1, weightKg:1.9, dimensionsCm:'28×20×12' } },
  { id:'LMD-8808', customer:'Bibhu Prasad',    phone:'+91 90402 78136', address:'Kalinga Nagar',               placed:'08:22', driver:'Sneha Rout',    status:STATUS.DELAYED,   eta:'overdue 6 min', etaMin:7, curLat:20.2890, curLng:85.7790, destLat:20.2960, destLng:85.7680, parcel:{ id:'PKG-8808-1', count:2, weightKg:4.6, dimensionsCm:'38×28×22' } },
  { id:'LMD-8809', customer:'Lopamudra Sahoo', phone:'+91 97768 51360', address:'Vani Vihar',                  placed:'09:41', driver:'—',             status:STATUS.PENDING,   eta:'awaiting pickup', etaMin:15, curLat:20.2660, curLng:85.8435, destLat:20.2965, destLng:85.8410, parcel:{ id:'PKG-8809-1', count:1, weightKg:1.0, dimensionsCm:'22×16×10' } },
  { id:'LMD-8810', customer:'Tapas Ranjan',    phone:'+91 95839 62704', address:'Rasulgarh',                   placed:'07:30', driver:'Priya Nayak',   status:STATUS.DELIVERED, eta:'delivered 08:15', etaMin:0, curLat:20.2912, curLng:85.8625, destLat:20.2912, destLng:85.8625, parcel:{ id:'PKG-8810-1', count:1, weightKg:2.0, dimensionsCm:'26×19×14' } },
];

const DEFAULT_REQUESTS = [
  { id:'REQ-2231', customer:'Nabin Swain',     address:'Bapuji Nagar, Bhubaneswar', requestedAt:'09:48', parcelCount:1, weightKg:1.8, destLat:20.2588, destLng:85.8390 },
  { id:'REQ-2232', customer:'Sunita Behera',   address:'Chandaka, Bhubaneswar',     requestedAt:'09:52', parcelCount:2, weightKg:4.2, destLat:20.3650, destLng:85.7680 },
  { id:'REQ-2233', customer:'Om Prakash Sahu', address:'Baramunda, Bhubaneswar',    requestedAt:'09:55', parcelCount:1, weightKg:0.9, destLat:20.2775, destLng:85.7960 },
];

let drivers = JSON.parse(localStorage.getItem('lmd_drivers')) || DEFAULT_DRIVERS;
let vehicles = JSON.parse(localStorage.getItem('lmd_vehicles')) || DEFAULT_VEHICLES;
let orders = JSON.parse(localStorage.getItem('lmd_orders')) || DEFAULT_ORDERS;
let orderRequests = JSON.parse(localStorage.getItem('lmd_requests')) || DEFAULT_REQUESTS;

function saveState(){
  localStorage.setItem('lmd_drivers', JSON.stringify(drivers));
  localStorage.setItem('lmd_vehicles', JSON.stringify(vehicles));
  localStorage.setItem('lmd_orders', JSON.stringify(orders));
  localStorage.setItem('lmd_requests', JSON.stringify(orderRequests));
}

function resetDemoData(){
  localStorage.removeItem('lmd_drivers');
  localStorage.removeItem('lmd_vehicles');
  localStorage.removeItem('lmd_orders');
  localStorage.removeItem('lmd_requests');
  location.reload();
}

function signOut(){
  window.location.href = 'login.html';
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
    if (mapInstance) setTimeout(() => mapInstance.invalidateSize(), 150);
  });
});

/* ============================================================
   HAVERSINE DISTANCE & LIVE ETA CALCULATOR (POINTS 2 & 3)
   ============================================================ */
function haversineKm(lat1, lon1, lat2, lon2){
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat/2)**2 + Math.cos(lat1*Math.PI/180)*Math.cos(lat2*Math.PI/180)*Math.sin(dLon/2)**2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function computeEtaMinutes(order){
  const distKm = haversineKm(order.curLat, order.curLng, order.destLat, order.destLng);
  // Assuming average city speed ~26 km/h
  return Math.max(1, Math.round((distKm / 26) * 60));
}

/* ============================================================
   RIGHT-SIDE LIVE MAP & REAL-TIME TRACKING (POINTS 1, 2, 3)
   ============================================================ */
let mapInstance = null;
let mapMarkers = {};
let mapLines = {};
let selectedOrderId = 'LMD-8801';

function initLiveMap(){
  const mapEl = document.getElementById('live-map');
  if (!mapEl || typeof L === 'undefined') return;

 mapInstance = L.map('live-map', { attributionControl: false }).setView([20.2961, 85.8245], 12);
  L.tileLayer('https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}', {
    maxZoom: 20,
    subdomains: ['mt0', 'mt1', 'mt2', 'mt3']
  }).addTo(mapInstance);
  syncMapMarkers();
  renderMapFeed();
  updateTrackerCard();

  // Move transit vehicles toward destination every 3 seconds
  setInterval(stepLiveTracking, 3000);
}

function syncMapMarkers(){
  if (!mapInstance) return;

  // Clear old layers
  Object.values(mapMarkers).forEach(m => mapInstance.removeLayer(m));
  Object.values(mapLines).forEach(l => mapInstance.removeLayer(l));
  mapMarkers = {};
  mapLines = {};

  orders.forEach(o => {
    if (o.status !== STATUS.TRANSIT && o.status !== STATUS.DELAYED) return;

    const isFocused = o.id === selectedOrderId;
    const color = o.status === STATUS.DELAYED ? '#C1443C' : '#2F7C74';

    // Vehicle live marker
    const vehicleMarker = L.circleMarker([o.curLat, o.curLng], {
      radius: isFocused ? 9 : 7,
      fillColor: color,
      color: '#fff',
      weight: 2,
      fillOpacity: 0.95
    }).addTo(mapInstance);

    vehicleMarker.bindPopup(`
      <b>${o.id} (${o.driver})</b><br>
      Customer: ${o.customer}<br>
      Current GPS: ${o.curLat.toFixed(4)}, ${o.curLng.toFixed(4)}<br>
      <b>Sender ETA: ${o.eta}</b>
    `);

    vehicleMarker.on('click', () => focusOrderOnMap(o.id));
    mapMarkers[o.id] = vehicleMarker;

    // Destination pin + route line for focused or active orders
    const destMarker = L.circleMarker([o.destLat, o.destLng], {
      radius: 4,
      fillColor: '#181C22',
      color: '#fff',
      weight: 1,
      fillOpacity: 0.85
    }).addTo(mapInstance);
    mapMarkers[o.id + '_dest'] = destMarker;

    const line = L.polyline([[o.curLat, o.curLng], [o.destLat, o.destLng]], {
      color: isFocused ? '#4A90D9' : color,
      weight: isFocused ? 3 : 1.8,
      dashArray: '5, 5',
      opacity: isFocused ? 0.95 : 0.55
    }).addTo(mapInstance);
    mapLines[o.id] = line;
  });
}

function stepLiveTracking(){
  let changed = false;
  orders.forEach(o => {
    if (o.status === STATUS.TRANSIT || o.status === STATUS.DELAYED){
      const dLat = o.destLat - o.curLat;
      const dLng = o.destLng - o.curLng;
      const dist = Math.sqrt(dLat * dLat + dLng * dLng);

      if (dist > 0.0012){
        // Move 7% closer each tick
        o.curLat += dLat * 0.07;
        o.curLng += dLng * 0.07;
        const mins = computeEtaMinutes(o);
        o.etaMin = mins;
        o.eta = o.status === STATUS.DELAYED ? `delayed · ${mins} min left` : `${mins} min left`;
        changed = true;
      } else {
        o.curLat = o.destLat;
        o.curLng = o.destLng;
        o.status = STATUS.DELIVERED;
        o.etaMin = 0;
        o.eta = 'delivered just now';
        changed = true;
      }
    }
  });

  if (changed){
    saveState();
    syncMapMarkers();
    renderMapFeed();
    updateTrackerCard();
    renderDeliveries();
    renderFlagged();
    renderStats();
    renderDonut();
  }
}

function focusOrderOnMap(orderId){
  selectedOrderId = orderId;
  const o = orders.find(x => x.id === orderId);
  if (o && mapInstance){
    mapInstance.setView([o.curLat, o.curLng], 13, { animate: true });
    syncMapMarkers();
    if (mapMarkers[o.id]) mapMarkers[o.id].openPopup();
  }
  updateTrackerCard();
  renderMapFeed();
}

function updateTrackerCard(){
  const box = document.getElementById('tracker-details');
  if (!box) return;
  const o = orders.find(x => x.id === selectedOrderId) || orders.find(x => x.status === STATUS.TRANSIT);
  if (!o){
    box.innerHTML = `No active transit selected.`;
    return;
  }
  const distKm = haversineKm(o.curLat, o.curLng, o.destLat, o.destLng).toFixed(2);
  box.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
      <b>${o.id} · ${o.customer}</b>
      <span class="feed-eta">${o.eta}</span>
    </div>
    <div style="color:var(--slate);font-size:11.5px;">Driver: <b>${o.driver}</b> · Remaining: <b>${distKm} km</b></div>
    <div class="coord-tag">Live GPS: ${o.curLat.toFixed(4)}° N, ${o.curLng.toFixed(4)}° E → Dest: ${o.destLat.toFixed(4)}° N, ${o.destLng.toFixed(4)}° E</div>
  `;
}

function renderMapFeed(){
  const list = document.getElementById('map-feed-list');
  if (!list) return;
  const active = orders.filter(o => o.status === STATUS.TRANSIT || o.status === STATUS.DELAYED);
  if (!active.length){
    list.innerHTML = `<div class="empty">All active deliveries completed!</div>`;
    return;
  }
  list.innerHTML = active.map(o => {
    const distKm = haversineKm(o.curLat, o.curLng, o.destLat, o.destLng).toFixed(1);
    return `
      <div class="feed-item ${o.id === selectedOrderId ? 'active' : ''}" onclick="focusOrderOnMap('${o.id}')">
        <div class="feed-top">
          <span class="track-id">${o.id} · ${o.customer}</span>
          <span class="feed-eta">${o.eta}</span>
        </div>
        <div style="font-size:11.5px;color:var(--slate);">${o.address} (${distKm} km away)</div>
        <div class="coord-tag">Lat ${o.curLat.toFixed(4)}, Lng ${o.curLng.toFixed(4)} · Driver: ${o.driver}</div>
      </div>
    `;
  }).join('');
}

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
    { label:'In transit', value: inTransit, delta:`${activeDrivers} drivers active`, up:true },
    { label:'Delivered', value: delivered, delta:'live GPS verified', up:true },
    { label:'Delayed', value: delayed, delta: delayed ? 'needs dispatch review' : 'none right now', up:false },
    { label:'Registered fleet', value: vehicles.length, delta:`${vehicles.filter(v=>v.status===VSTATUS.FREE).length} free now`, up:true },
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
  const total = Object.values(counts).reduce((a,b) => a+b, 0) || 1;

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
  donut.style.cssText = `width:115px;height:115px;border-radius:50%;background:conic-gradient(${stops.join(', ')});flex:none;`;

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
  if (id.startsWith('DBO-')) return decide(id, 'approved');
  const i = orderRequests.findIndex(r => r.id === id);
  if (i > -1){
    const req = orderRequests[i];
    const availDriver = drivers.find(d => d.status !== 'offline' && vehicleOf(d.id));
    const driverName = availDriver ? availDriver.name : 'Rahul Sahoo';
    const newOrder = {
      id: 'LMD-' + Math.floor(8811 + Math.random() * 180),
      customer: req.customer,
      phone: '+91 94370 99112',
      address: req.address,
      placed: req.requestedAt,
      driver: driverName,
      status: STATUS.TRANSIT,
      eta: '18 min left',
      etaMin: 18,
      curLat: HUB_COORDS.lat,
      curLng: HUB_COORDS.lng,
      destLat: req.destLat || 20.2850,
      destLng: req.destLng || 85.8300,
      parcel: { id: 'PKG-' + Math.floor(1000 + Math.random()*9000), count: req.parcelCount, weightKg: req.weightKg, dimensionsCm: '30×22×15' }
    };
    orders.unshift(newOrder);
    orderRequests.splice(i, 1);
    saveState();
    renderRequests();
    renderStats();
    renderDonut();
    renderDeliveries();
    renderOrders();
    syncMapMarkers();
    renderMapFeed();
  }
}

function declineRequest(id){
  if (id.startsWith('DBO-')) return decide(id, 'declined');
  const i = orderRequests.findIndex(r => r.id === id);
  if (i > -1) orderRequests.splice(i, 1);
  saveState();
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
    <tr onclick="focusOrderOnMap('${o.id}'); openOrderDrawer('${o.id}')" style="cursor:pointer">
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
    <tr onclick="focusOrderOnMap('${o.id}'); openOrderDrawer('${o.id}')" style="cursor:pointer">
      <td class="track-id">${o.id}</td>
      <td>${o.customer}</td>
      <td>
        <div>${o.address}</div>
        <div class="coord-tag">${o.curLat.toFixed(4)}°N, ${o.curLng.toFixed(4)}°E</div>
      </td>
      <td>${o.driver}</td>
      <td class="mono">${o.eta}</td>
      <td><span class="pill ${o.status}">${pillLabel[o.status]}</span></td>
    </tr>
  `).join('');
}

/* ============================================================
   RENDER: DRIVERS (WITH POINT 5 ONBOARDING & DE-BOARDING)
   ============================================================ */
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
          <div class="driver-name">${d.name} <span style="font-weight:400;font-size:11.5px;color:var(--slate);">(${d.age || 28}y)</span></div>
          <div class="driver-vehicle">${vehicleLabel(d.id)}</div>
        </div>
      </div>
      <span class="pill ${d.status === 'onroute' ? 'transit' : d.status === 'available' ? 'delivered' : 'offline'}">${driverStatusLabel[d.status]}</span>
      <div class="driver-meta">
        <span>License: <b class="mono">${d.license || 'Verified'}</b></span>
      </div>
      <div class="driver-meta">
        <span>Mobile: <b>${d.mobile || '—'}</b></span>
        <span>Load: <b>${d.load}</b></span>
      </div>
      <div class="driver-actions">
        <button class="btn-ghost" id="notify-${d.id}" onclick="notifyDriver('${d.id}')">Notify</button>
        <button class="btn-ghost" onclick="openDriverDrawer('${d.id}')">Details</button>
        <button class="btn-ghost btn-decline" onclick="deboardDriver('${d.id}')">De-board</button>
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
   RENDER: VEHICLES (POINTS 4, 6 & 7 — STATUS + FREE ALLOTMENT)
   ============================================================ */
function driverById(id){ return drivers.find(d => d.id === id) || null; }
function vehicleOf(driverId){ return vehicles.find(v => v.driverId === driverId) || null; }
function vehicleLabel(driverId){
  const v = vehicleOf(driverId);
  return v ? `${v.type} · ${v.reg}` : 'No vehicle assigned';
}
function canRelease(v){
  const d = driverById(v.driverId);
  return !d || (d.load === 0 && d.status !== 'onroute');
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
  // Point 7: "Allot" is strictly enabled ONLY for Free vehicles
  const allotBlocked = `<button class="btn-ghost" disabled title="Only free vehicles can be allotted">Allot to driver</button>`;
  const deboardBtn = `<button class="btn-ghost btn-decline" ${v.status === VSTATUS.INUSE ? 'disabled title="Release vehicle before de-boarding"' : ''} onclick="deboardVehicle('${v.id}')">De-board</button>`;

  if (v.status === VSTATUS.FREE){
    return `<div class="request-actions">
      <button class="btn-ghost btn-approve" onclick="openAllotDrawer('${v.id}')">Allot to driver</button>
      <button class="btn-ghost" onclick="setVehicleInactive('${v.id}')">Mark inactive</button>
      ${deboardBtn}
    </div>`;
  }
  if (v.status === VSTATUS.INUSE){
    const ok = canRelease(v);
    return `<div class="request-actions">${allotBlocked}
      <button class="btn-ghost" ${ok ? '' : 'disabled title="Driver has an active delivery"'} onclick="releaseVehicle('${v.id}')">Release</button>
      ${deboardBtn}
    </div>`;
  }
  return `<div class="request-actions">${allotBlocked}
    <button class="btn-ghost" onclick="reactivateVehicle('${v.id}')">Reactivate</button>
    ${deboardBtn}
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
  saveState();
  renderVehicleFilters();
  renderVehicles();
  renderDrivers();
  renderStats();
  document.getElementById('nav-badge-free').textContent = vehicles.filter(v => v.status === VSTATUS.FREE).length;
}

// Point 6 & 7: Allotment only works on a Free vehicle, and each vehicle is assigned to a single driver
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
  if (vehicleId.startsWith('DBV-')) {
    send('/api/vehicles/' + vehicleId.slice(4) + '/status', { status: 'free' });
    return;
  }
  const v = vehicles.find(x => x.id === vehicleId);
  if (!v || v.status !== VSTATUS.INUSE || !canRelease(v)) return false;
  v.driverId = null;
  v.status = VSTATUS.FREE;
  refreshVehicleViews();
  return true;
}
function setVehicleInactive(vehicleId){
  if (vehicleId.startsWith('DBV-')) {
    send('/api/vehicles/' + vehicleId.slice(4) + '/status', { status: 'inactive' });
    return;
  }
  const v = vehicles.find(x => x.id === vehicleId);
  if (!v || v.status !== VSTATUS.FREE) return false;
  v.status = VSTATUS.INACTIVE;
  refreshVehicleViews();
  return true;
}
function reactivateVehicle(vehicleId){
  if (vehicleId.startsWith('DBV-')) {
    send('/api/vehicles/' + vehicleId.slice(4) + '/status', { status: 'free' });
    return;
  }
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
        <div class="k">Allot to driver (without vehicle)</div>
        <select id="allot-driver" class="drawer-select">
          ${eligible.map(d => `<option value="${d.id}">${d.name} (${d.id})</option>`).join('')}
        </select>
      </div>
      <button class="btn-solid" style="width:100%;" onclick="confirmAllot('${v.id}')">Confirm allotment</button>
    ` : `<div class="hint">Every registered driver already has a vehicle. Onboard a new driver or release an existing vehicle first.</div>`}
  `);
}
function confirmAllot(vehicleId){
  const sel = document.getElementById('allot-driver');
  if (!sel) return;
  if (vehicleId.startsWith('DBV-')) {
    send('/api/vehicles/' + vehicleId.slice(4) + '/allot',
      { driverId: sel.value.replace('DB-', '') });
    return;
  }
  if (allotVehicle(vehicleId, sel.value)){
    closeDrawer();
    refreshVehicleViews();
  }
}

/* ============================================================
   ONBOARDING & DE-BOARDING (POINTS 4 & 5)
   ============================================================ */
function openDriverOnboardDrawer(){
  openDrawer(`
    <div class="drawer-title">Onboard new driver</div>
    <div class="drawer-sub">Point 5 Rule: Valid driving license details are mandatory. Missing license rejects enrollment.</div>
    <hr class="drawer-divider">
    <div id="driver-onboard-error" style="display:none;background:#fdecea;color:var(--red);padding:10px 12px;border-radius:4px;font-size:12.5px;margin-bottom:14px;border:1px solid #f5c6cb;font-weight:500;"></div>
    <div class="drawer-block">
      <div class="k">Driver Full Name *</div>
      <input id="ob-d-name" class="drawer-select" placeholder="e.g. Rakesh Mohanty">
    </div>
    <div class="drawer-block">
      <div class="k">Age (Years) *</div>
      <input id="ob-d-age" type="number" class="drawer-select" placeholder="e.g. 27">
    </div>
    <div class="drawer-block">
      <div class="k">Mobile Number *</div>
      <input id="ob-d-mobile" class="drawer-select" placeholder="e.g. 9861012345">
    </div>
    <div class="drawer-block">
      <div class="k">Valid Driving License Number *</div>
      <input id="ob-d-license" class="drawer-select" placeholder="e.g. OD05-20220012345">
    </div>
    <div class="drawer-block" style="display:flex;align-items:center;gap:8px;">
      <input type="checkbox" id="ob-d-valid" checked style="width:auto;">
      <label for="ob-d-valid" style="font-size:12.5px;color:var(--text);">License verified &amp; currently valid</label>
    </div>
        <div class="drawer-block"><div class="k">License expiry *</div>
      <input id="ob-d-expiry" type="date" class="drawer-select"></div>
    <div class="drawer-block"><div class="k">Driver password *</div>
      <input id="ob-d-pass" type="password" class="drawer-select"></div>
    <button class="btn-solid" style="width:100%;" onclick="submitDriverOnboard()">Enroll Driver</button>
  `);
}

function submitDriverOnboard(){
  const name = document.getElementById('ob-d-name').value.trim();
  const age = parseInt(document.getElementById('ob-d-age').value, 10);
  const mobile = document.getElementById('ob-d-mobile').value.trim();
  const license = document.getElementById('ob-d-license').value.trim();
  const isValid = document.getElementById('ob-d-valid').checked;
  const errBox = document.getElementById('driver-onboard-error');

  // Strict Point 5 Enforcement: If no valid license details, Driver enrollment gets rejected
  if (!license || license.length < 6 || !isValid){
    errBox.textContent = 'ENROLLMENT REJECTED: Valid driving license details are mandatory for driver onboarding.';
    errBox.style.display = 'block';
    return;
  }
  if (!name || !age || age < 18 || !mobile){
    errBox.textContent = 'Please provide valid Name, Age (18+), and Mobile Number.';
    errBox.style.display = 'block';
    return;
  }
    send('/api/drivers', { name, age, mobile, license,
    expiry: document.getElementById('ob-d-expiry').value,
    password: document.getElementById('ob-d-pass').value });

  }

function deboardDriver(driverId){
    if (driverId.startsWith('DB-')) {
    send('/api/drivers/' + driverId.slice(3) + '/remove');
    return;
  }
  const idx = drivers.findIndex(d => d.id === driverId);
  if (idx === -1) return;
  const d = drivers[idx];
  if (d.load > 0 || d.status === 'onroute'){
    alert(`Cannot de-board ${d.name} while they have active deliveries on route.`);
    return;
  }
  // Automatically release any assigned vehicle back to Free
  const v = vehicleOf(driverId);
  if (v){
    v.driverId = null;
    v.status = VSTATUS.FREE;
  }
  drivers.splice(idx, 1);
  refreshVehicleViews();
}

function openVehicleOnboardDrawer(){
  openDrawer(`
    <div class="drawer-title">Onboard new vehicle</div>
    <div class="drawer-sub">Register a vehicle into the fleet (Point 4)</div>
    <hr class="drawer-divider">
    <div id="veh-onboard-error" style="display:none;background:#fdecea;color:var(--red);padding:10px 12px;border-radius:4px;font-size:12.5px;margin-bottom:14px;border:1px solid #f5c6cb;"></div>
    <div class="drawer-block">
      <div class="k">Vehicle Registration Number *</div>
      <input id="ob-v-reg" class="drawer-select" placeholder="e.g. OD-02 XY 9988">
    </div>
    <div class="drawer-block">
      <div class="k">Vehicle Type *</div>
      <select id="ob-v-type" class="drawer-select">
        <option value="Bike">Bike</option>
        <option value="Van">Van</option>
        <option value="Mini truck">Mini truck</option>
      </select>
    </div>
    <div class="drawer-block">
      <div class="k">Initial Fleet State</div>
      <select id="ob-v-status" class="drawer-select">
        <option value="free">Free (available for transport)</option>
        <option value="inactive">Inactive</option>
      </select>
    </div>
    <button class="btn-solid" style="width:100%;" onclick="submitVehicleOnboard()">Register Vehicle</button>
  `);
}

function submitVehicleOnboard(){
  const reg = document.getElementById('ob-v-reg').value.trim().toUpperCase();
  const type = document.getElementById('ob-v-type').value;
  const status = document.getElementById('ob-v-status').value;
  const errBox = document.getElementById('veh-onboard-error');

  if (!reg){
    errBox.textContent = 'Vehicle registration number is required.';
    errBox.style.display = 'block';
    return;
  }
  send('/api/vehicles', { reg, type, status });
}

function deboardVehicle(vehicleId){
  if (vehicleId.startsWith('DBV-')) {
    send('/api/vehicles/' + vehicleId.slice(4) + '/remove');
    return;
  }
  const idx = vehicles.findIndex(v => v.id === vehicleId);
  if (idx === -1) return;
  if (vehicles[idx].status === VSTATUS.INUSE){
    alert('Release this vehicle from its assigned driver before de-boarding.');
    return;
  }
  vehicles.splice(idx, 1);
  refreshVehicleViews();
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
    <tr onclick="focusOrderOnMap('${o.id}'); openOrderDrawer('${o.id}')" style="cursor:pointer">
      <td class="track-id">${o.id}</td>
      <td>${o.customer}</td>
      <td>
        <div>${o.address}</div>
        <div class="coord-tag">Dest: ${o.destLat.toFixed(4)}°N, ${o.destLng.toFixed(4)}°E</div>
      </td>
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
    <div class="drawer-block"><div class="k">Live GPS Coordinates</div><div class="v mono">${o.curLat.toFixed(4)}° N, ${o.curLng.toFixed(4)}° E</div></div>
    <div class="drawer-block"><div class="k">Destination Coordinates</div><div class="v mono">${o.destLat.toFixed(4)}° N, ${o.destLng.toFixed(4)}° E</div></div>
    <div class="drawer-block"><div class="k">Assigned driver</div><div class="v">${o.driver}</div></div>
    <div class="drawer-block"><div class="k">Live Sender ETA</div><div class="v"><b>${o.eta}</b></div></div>
    <hr class="drawer-divider">
    <div class="drawer-block"><div class="k">Parcel ID</div><div class="v">${o.parcel.id}</div></div>
    <div class="drawer-block"><div class="k">Parcel count &amp; Weight</div><div class="v">${o.parcel.count} · ${o.parcel.weightKg} kg (${o.parcel.dimensionsCm} cm)</div></div>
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
    <div class="drawer-block"><div class="k">Age &amp; Mobile</div><div class="v">${d.age || 28} yrs · ${d.mobile || '—'}</div></div>
    <div class="drawer-block"><div class="k">Valid Driving License</div><div class="v mono">${d.license || 'Verified'}</div></div>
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
  refreshVehicleViews();
  renderOrders();
  initLiveMap();
}

initDashboard();

function send(url, data){
  fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data || {}) })
    .then(res => res.json().then(d => {
      if (!res.ok) return alert(d.message);
      closeDrawer(); loadDrivers();
      if (typeof loadVehicles === 'function') loadVehicles();
    }));
}
function loadDrivers(){
  fetch('/api/drivers').then(r => r.ok ? r.json() : []).then(rows => {
    const saved = rows.map(d => ({ ...d, id: 'DB-' + d._id,
      status: 'available', load: 0, rating: 5 }));
    drivers = saved.concat(drivers.filter(d => !d.id.startsWith('DB-')));
    refreshVehicleViews();
  });
}
loadDrivers();

function loadVehicles(){
  fetch('/api/vehicles').then(r => r.ok ? r.json() : []).then(rows => {
    const saved = rows.map(v => ({ id: 'DBV-' + v._id, type: v.type,
      reg: v.regNo, status: v.status,
      driverId: v.driverId ? 'DB-' + v.driverId : null }));
    vehicles = saved.concat(vehicles.filter(v => !v.id.startsWith('DBV-')));
    refreshVehicleViews();
  });
}
loadVehicles();

function loadRequests(){
  fetch('/api/orders').then(r => r.ok ? r.json() : []).then(list => {
    const clean = s => String(s ?? '').replace(/[<>&"']/g, '');
    const saved = list.filter(o => o.status === 'requested').map(o => ({
      id: 'DBO-' + o._id, customer: clean(o.customerId?.name) + ' · ' + o.orderNo,
      address: clean(o.dropoff.text), parcelCount: o.parcels[0].count,
      weightKg: o.parcels[0].weightKg,
      requestedAt: new Date(o.createdAt).toTimeString().slice(0, 5) }));
    orderRequests = saved.concat(orderRequests.filter(r => !r.id.startsWith('DBO-')));
    renderRequests();
  });
}
function decide(id, status){
  fetch('/api/orders/' + id.slice(4) + '/status', { method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }) }).then(loadRequests);
}
loadRequests();
setInterval(loadRequests, 5000);