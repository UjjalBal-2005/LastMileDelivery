/* ============================================================
   CUSTOMER / SENDER LIVE TRACKING & BOOKING LAYER
   Connected with Admin Console via localStorage so:
   - Point 1: Right-side Google Map on Overview + Drawer mini-map
   - Point 2: Real Bhubaneswar Latitude / Longitude GPS coordinates
   - Point 3: Live tracking on the map so sender sees estimated time left (ETA)
   - New bookings created by Customer appear in Admin's "Order requests"
   ============================================================ */

const STATUS = { TRANSIT:'transit', DELIVERED:'delivered', DELAYED:'delayed', PENDING:'pending' };

const currentCustomer = {
  id: 'CUST-3391',
  name: 'Ipsita Das',
  phone: '+91 94370 11023',
  address: 'Saheed Nagar, Bhubaneswar'
};

// Bhubaneswar neighborhood coordinate lookup for realistic geocoding
const BBSR_COORDS = {
  'saheed nagar': { lat: 20.2918, lng: 85.8453 },
  'patia':        { lat: 20.3548, lng: 85.8189 },
  'nayapalli':    { lat: 20.2921, lng: 85.8130 },
  'old town':     { lat: 20.2415, lng: 85.8338 },
  'khandagiri':   { lat: 20.2569, lng: 85.7792 },
  'jaydev vihar': { lat: 20.2995, lng: 85.8245 },
  'chandrasekharpur': { lat: 20.3302, lng: 85.8180 },
  'rasulgarh':    { lat: 20.2912, lng: 85.8625 },
  'vani vihar':   { lat: 20.2965, lng: 85.8410 },
  'baramunda':    { lat: 20.2775, lng: 85.7960 },
  'bapuji nagar': { lat: 20.2588, lng: 85.8390 }
};

function resolveCoords(addressText, fallback){
  const lower = (addressText || '').toLowerCase();
  for (const [zone, coords] of Object.entries(BBSR_COORDS)){
    if (lower.includes(zone)) return { ...coords };
  }
  return fallback || { lat: 20.2960, lng: 85.8245 };
}

const DEFAULT_CUSTOMER_BOOKINGS = [
  { id:'LMD-8801', placed:'09:12 today', pickup:'Master Canteen Hub, Bhubaneswar', drop:'Saheed Nagar, Bhubaneswar', driver:'Rahul Sahoo', status:STATUS.TRANSIT, eta:'12 min left', etaMin:12, curLat:20.2810, curLng:85.8440, destLat:20.2918, destLng:85.8453, parcel:{ id:'PKG-8801-1', count:1, weightKg:2.4, dimensionsCm:'30×20×15' } },
  { id:'LMD-8756', placed:'Yesterday, 14:20', pickup:'Saheed Nagar, Bhubaneswar', drop:'Old Town, Bhubaneswar', driver:'Priya Nayak', status:STATUS.DELIVERED, eta:'delivered 15:05', etaMin:0, curLat:20.2415, curLng:85.8338, destLat:20.2415, destLng:85.8338, parcel:{ id:'PKG-8756-1', count:1, weightKg:1.1, dimensionsCm:'22×18×12' } },
  { id:'LMD-8690', placed:'3 days ago', pickup:'Saheed Nagar, Bhubaneswar', drop:'Khandagiri, Bhubaneswar', driver:'Suresh Behera', status:STATUS.DELIVERED, eta:'delivered', etaMin:0, curLat:20.2569, curLng:85.7792, destLat:20.2569, destLng:85.7792, parcel:{ id:'PKG-8690-1', count:2, weightKg:3.6, dimensionsCm:'35×25×20' } },
];

let myBookings = [];

// Sync LMD-8801 with Admin's live order state if available
function syncWithAdminOrders(){
  try {
    const adminOrders = JSON.parse(localStorage.getItem('lmd_orders'));
    if (Array.isArray(adminOrders)){
      myBookings.forEach(b => {
        const match = adminOrders.find(o => o.id === b.id);
        if (match){
          b.curLat = match.curLat;
          b.curLng = match.curLng;
          b.destLat = match.destLat;
          b.destLng = match.destLng;
          b.status = match.status;
          b.eta = match.eta;
          b.driver = match.driver;
        }
      });
    }
  } catch(e){}
}

function saveCustomerBookings(){
  localStorage.setItem('lmd_customer_bookings', JSON.stringify(myBookings));
}

const pillLabel = { transit:'In transit', delivered:'Delivered', delayed:'Delayed', pending:'Pending pickup' };
const paymentLabel = { cod:'Cash on Delivery', upi:'UPI', card:'Card', wallet:'Wallet' };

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

function computeEtaMinutes(b){
  const distKm = haversineKm(b.curLat, b.curLng, b.destLat, b.destLng);
  return Math.max(1, Math.round((distKm / 26) * 60));
}

/* ============================================================
   AUTH / NAV
   ============================================================ */
function signOut(){
  fetch('/api/logout', { method: 'POST', keepalive: true });
  try { localStorage.removeItem('lmd_session'); } catch(e){}
  window.location.href = 'login.html';
}

document.querySelectorAll('.nav-item').forEach(item => {
  item.addEventListener('click', () => {
    document.querySelectorAll('.nav-item').forEach(i => i.classList.remove('active'));
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    item.classList.add('active');
    document.getElementById('view-' + item.dataset.view).classList.add('active');
    if (customerMap) setTimeout(() => customerMap.invalidateSize(), 150);
  });
});

document.querySelectorAll('.payment-option').forEach(opt => {
  opt.addEventListener('click', () => {
    document.querySelectorAll('.payment-option').forEach(o => o.classList.remove('selected'));
    opt.classList.add('selected');
    opt.querySelector('input[type="radio"]').checked = true;
  });
});

function initials(name){
  return name.split(' ').map(n => n[0]).join('').slice(0,2).toUpperCase();
}

/* ============================================================
   RIGHT-SIDE GOOGLE MAP & LIVE TRACKING (POINTS 1, 2, 3)
   ============================================================ */
let customerMap = null;
let vehicleMarker = null;
let destMarker = null;
let routeLine = null;
let focusedBookingId = 'LMD-8801';

function initCustomerLiveMap(){
  const mapEl = document.getElementById('customer-live-map');
  if (!mapEl || typeof L === 'undefined') return;

  customerMap = L.map('customer-live-map', { attributionControl: false }).setView([20.2865, 85.8445], 13);
  // Real Google Maps Road Tiles
  L.tileLayer('https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}', {
    maxZoom: 20,
    subdomains: ['mt0', 'mt1', 'mt2', 'mt3']
  }).addTo(customerMap);

  renderMapPanel();
}

function getActiveBooking(){
  return myBookings.find(b => b.id === focusedBookingId) ||
         myBookings.find(b => b.status === STATUS.TRANSIT || b.status === STATUS.DELAYED || b.status === STATUS.PENDING) ||
         myBookings[0];
}

function renderMapPanel(){
  const chip = document.getElementById('map-chip');
  const banner = document.getElementById('sender-eta-banner');
  const current = getActiveBooking();
  if (!current) return;

  const distKm = haversineKm(current.curLat, current.curLng, current.destLat, current.destLng).toFixed(2);

  if (chip){
    chip.innerHTML = `<b>${current.id}</b> · ${current.pickup} → ${current.drop}`;
  }
  if (banner){
    banner.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <span>Driver: <b>${current.driver}</b> (${distKm} km remaining)</span>
        <span class="mono" style="color:var(--teal);font-weight:700;font-size:13px;">ETA: ${current.eta}</span>
      </div>
      <div class="coord-sub">Live GPS: ${current.curLat.toFixed(4)}° N, ${current.curLng.toFixed(4)}° E → Drop: ${current.destLat.toFixed(4)}° N, ${current.destLng.toFixed(4)}° E</div>
    `;
  }

  if (!customerMap) return;
  if (vehicleMarker) customerMap.removeLayer(vehicleMarker);
  if (destMarker) customerMap.removeLayer(destMarker);
  if (routeLine) customerMap.removeLayer(routeLine);

  vehicleMarker = L.circleMarker([current.curLat, current.curLng], {
    radius: 9,
    fillColor: '#2F7C74',
    color: '#fff',
    weight: 2.5,
    fillOpacity: 0.95
  }).addTo(customerMap).bindPopup(`
    <b>${current.id} · ${current.driver}</b><br>
    Live Coords: ${current.curLat.toFixed(4)}, ${current.curLng.toFixed(4)}<br>
    <b>Estimated time left: ${current.eta}</b>
  `);

  destMarker = L.circleMarker([current.destLat, current.destLng], {
    radius: 6,
    fillColor: '#C1443C',
    color: '#fff',
    weight: 2,
    fillOpacity: 0.95
  }).addTo(customerMap).bindPopup(`<b>Destination:</b> ${current.drop}`);

  routeLine = L.polyline([[current.curLat, current.curLng], [current.destLat, current.destLng]], {
    color: '#4A90D9',
    weight: 3.5,
    dashArray: '6, 6'
  }).addTo(customerMap);
}

function stepCustomerLiveTracking(){
  let updated = false;
  myBookings.forEach(b => {
    if (b.status === STATUS.TRANSIT || b.status === STATUS.DELAYED){
      const dLat = b.destLat - b.curLat;
      const dLng = b.destLng - b.curLng;
      const dist = Math.sqrt(dLat * dLat + dLng * dLng);

      if (dist > 0.0010){
        b.curLat += dLat * 0.07;
        b.curLng += dLng * 0.07;
        const mins = computeEtaMinutes(b);
        b.etaMin = mins;
        b.eta = `${mins} min left`;
        updated = true;
      } else {
        b.curLat = b.destLat;
        b.curLng = b.destLng;
        b.status = STATUS.DELIVERED;
        b.etaMin = 0;
        b.eta = 'delivered just now';
        updated = true;
      }
    }
  });

  if (updated){
    saveCustomerBookings();
    renderStats();
    renderCurrentDelivery();
    renderRecentBookings();
    renderMapPanel();
    renderBookings();
  }
}

/* ============================================================
   RENDER: OVERVIEW
   ============================================================ */
function renderStats(){
  const active = myBookings.filter(b => b.status === STATUS.TRANSIT || b.status === STATUS.PENDING).length;
  const delivered = myBookings.filter(b => b.status === STATUS.DELIVERED).length;
  const delayed = myBookings.filter(b => b.status === STATUS.DELAYED).length;

  const stats = [
    { label:'Active bookings', value: active, delta: active ? 'live GPS active' : 'nothing active', up:true },
    { label:'Delivered', value: delivered, delta:'all-time', up:true },
    { label:'Delayed', value: delayed, delta: delayed ? 'check tracking' : 'none right now', up: !delayed },
    { label:'Total bookings', value: myBookings.length, delta:'since joining', up:true },
  ];

  document.getElementById('stat-strip').innerHTML = stats.map(s => `
    <div class="stat">
      <div class="label">${s.label}</div>
      <div class="num">${s.value}</div>
      <div class="delta ${s.up ? 'up' : 'down'}">${s.delta}</div>
    </div>
  `).join('');

  document.getElementById('nav-badge-active').textContent = active;
}

function renderCurrentDelivery(){
  const current = myBookings.find(b => b.status === STATUS.TRANSIT || b.status === STATUS.PENDING) || myBookings[0];
  const el = document.getElementById('current-delivery');
  if (!current){
    el.innerHTML = `<div class="empty">No active deliveries right now.</div>`;
    return;
  }
  const distKm = haversineKm(current.curLat, current.curLng, current.destLat, current.destLng).toFixed(2);
  el.innerHTML = `
    <div class="drawer-block"><div class="k">Tracking ID</div><div class="v track-id">${current.id}</div></div>
    <div class="drawer-block"><div class="k">Route</div><div class="v">${current.pickup} → ${current.drop}</div></div>
    <div class="drawer-block"><div class="k">Live Coordinates</div><div class="v mono">${current.curLat.toFixed(4)}° N, ${current.curLng.toFixed(4)}° E (${distKm} km away)</div></div>
    <div class="drawer-block"><div class="k">Assigned Driver</div><div class="v">${current.driver}</div></div>
    <div class="drawer-block"><div class="k">Estimated Time Left (ETA)</div><div class="v"><b style="color:var(--teal);">${current.eta}</b></div></div>
    <span class="pill ${current.status}">${pillLabel[current.status]}</span>
  `;
}

function renderRecentBookings(){
  const el = document.getElementById('recent-bookings');
  const recent = myBookings.slice(0, 4);
  el.innerHTML = recent.map(b => `
    <div class="request-row" style="cursor:pointer" onclick="focusedBookingId='${b.id}'; renderMapPanel(); openBookingDrawer('${b.id}')">
      <div>
        <div class="request-top">
          <span class="track-id">${b.id}</span>
          <span class="mono" style="color:var(--slate-light)">${b.placed} · ETA: ${b.eta}</span>
        </div>
        <div class="request-meta">${b.pickup} → ${b.drop}</div>
        <div class="coord-sub">GPS: ${b.curLat.toFixed(4)}°N, ${b.curLng.toFixed(4)}°E</div>
      </div>
      <span class="pill ${b.status}">${pillLabel[b.status]}</span>
    </div>
  `).join('');
}

/* ============================================================
   TRACKING STEPPER & MINI GOOGLE MAP IN DRAWER
   ============================================================ */
function trackingStepsHTML(status){
  const steps = ['Order placed', 'Picked up', 'In transit', 'Delivered'];
  let doneCount;
  if (status === STATUS.PENDING) doneCount = 1;
  else if (status === STATUS.TRANSIT || status === STATUS.DELAYED) doneCount = 2;
  else if (status === STATUS.DELIVERED) doneCount = 4;
  else doneCount = 0;

  return `<div class="tracking-steps">` + steps.map((label, i) => {
    let cls = '';
    if (i < doneCount) cls = 'done';
    else if (i === doneCount) cls = 'current';
    return `<div class="step ${cls}"><span class="dot"></span><span class="step-label">${label}</span></div>`;
  }).join('') + `</div>`;
}

function miniTrackHTML(status){
  const steps = ['Placed', 'Picked up', 'In transit', 'Delivered'];
  let doneCount;
  if (status === STATUS.PENDING) doneCount = 1;
  else if (status === STATUS.TRANSIT || status === STATUS.DELAYED) doneCount = 2;
  else if (status === STATUS.DELIVERED) doneCount = 4;
  else doneCount = 0;

  let dots = '';
  steps.forEach((label, i) => {
    let dotCls = i < doneCount ? 'done' : i === doneCount ? 'current' : '';
    dots += `<span class="mdot ${dotCls}"></span>`;
    if (i < steps.length - 1){
      let lineCls = i < doneCount ? 'done' : '';
      dots += `<span class="mline ${lineCls}"></span>`;
    }
  });

  const currentLabel = doneCount >= steps.length ? 'Delivered' : steps[doneCount];
  return `<div class="mini-track"><div class="mini-track-dots">${dots}</div><div class="mini-track-label">${currentLabel}</div></div>`;
}

function liveMiniMapHTML(b){
  return `
    <div class="mini-map">
      <div id="drawer-mini-map"></div>
      <div class="mini-map-label">Live GPS: ${b.curLat.toFixed(4)}°N, ${b.curLng.toFixed(4)}°E · ETA: ${b.eta}</div>
    </div>
  `;
}

/* ============================================================
   RENDER: MY BOOKINGS
   ============================================================ */
function renderBookingFilters(){
  const statuses = ['all', STATUS.TRANSIT, STATUS.PENDING, STATUS.DELIVERED, STATUS.DELAYED];
  const labels = { all:'All', transit:'In transit', pending:'Pending', delivered:'Delivered', delayed:'Delayed' };
  const row = document.getElementById('booking-filters');
  row.innerHTML = statuses.map((s,i) => `<div class="filter-chip ${i===0?'active':''}" data-status="${s}">${labels[s]}</div>`).join('');
  row.querySelectorAll('.filter-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      row.querySelectorAll('.filter-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      renderBookings();
    });
  });
}

function renderBookings(){
  const q = (document.getElementById('booking-search').value || '').toLowerCase();
  const activeChip = document.querySelector('.filter-chip.active');
  const statusFilter = activeChip ? activeChip.dataset.status : 'all';

  let rows = myBookings.filter(b => b.id.toLowerCase().includes(q));
  if (statusFilter !== 'all') rows = rows.filter(b => b.status === statusFilter);

  const body = document.getElementById('bookings-body');
  if (!rows.length){
    body.innerHTML = `<tr><td colspan="8" class="empty">No bookings match this search.</td></tr>`;
    return;
  }
  body.innerHTML = rows.map(b => `
    <tr onclick="focusedBookingId='${b.id}'; renderMapPanel(); openBookingDrawer('${b.id}')" style="cursor:pointer">
      <td class="track-id">${b.id}</td>
      <td class="mono">${b.placed}</td>
      <td>
        <div>${b.pickup} → ${b.drop}</div>
        <div class="coord-sub">Lat ${b.curLat.toFixed(4)}, Lng ${b.curLng.toFixed(4)}</div>
      </td>
      <td>
        <div>${b.parcel.count} parcel${b.parcel.count>1?'s':''} · ${b.parcel.weightKg} kg</div>
        <div class="track-id">${b.parcel.id}</div>
      </td>
      <td>${b.driver}</td>
      <td class="mono" style="color:var(--teal);font-weight:600;">${b.eta}</td>
      <td><span class="pill ${b.status}">${pillLabel[b.status]}</span></td>
      <td>${miniTrackHTML(b.status)}</td>
    </tr>
  `).join('');
}

/* ============================================================
   DETAIL DRAWER
   ============================================================ */
let drawerMapInstance = null;

function openDrawer(html){
  document.getElementById('drawer-content').innerHTML = html;
  document.getElementById('drawer').classList.add('open');
  document.getElementById('drawer-backdrop').classList.add('open');
}
function closeDrawer(){
  document.getElementById('drawer').classList.remove('open');
  document.getElementById('drawer-backdrop').classList.remove('open');
}
function openBookingDrawer(id){
  const b = myBookings.find(x => x.id === id);
  if (!b) return;
  openDrawer(`
    <div class="drawer-title">${b.id}</div>
    <div class="drawer-sub">Placed ${b.placed}</div>
    <span class="pill ${b.status}">${pillLabel[b.status]}</span>
    ${trackingStepsHTML(b.status)}
    ${liveMiniMapHTML(b)}
    <hr class="drawer-divider">
    <div class="drawer-block"><div class="k">Pickup</div><div class="v">${b.pickup}</div></div>
    <div class="drawer-block"><div class="k">Drop</div><div class="v">${b.drop}</div></div>
    <div class="drawer-block"><div class="k">Live Coordinates</div><div class="v mono">${b.curLat.toFixed(4)}° N, ${b.curLng.toFixed(4)}° E</div></div>
    <div class="drawer-block"><div class="k">Destination Coordinates</div><div class="v mono">${b.destLat.toFixed(4)}° N, ${b.destLng.toFixed(4)}° E</div></div>
    <div class="drawer-block"><div class="k">Driver</div><div class="v">${b.driver}</div></div>
    <div class="drawer-block"><div class="k">Estimated Time Left (ETA)</div><div class="v"><b style="color:var(--teal);">${b.eta}</b></div></div>
    <hr class="drawer-divider">
    <div class="drawer-block"><div class="k">Parcel ID</div><div class="v">${b.parcel.id}</div></div>
    <div class="drawer-block"><div class="k">Parcel count &amp; Weight</div><div class="v">${b.parcel.count} · ${b.parcel.weightKg} kg (${b.parcel.dimensionsCm} cm)</div></div>
    ${b.receiverPhone ? `
    <hr class="drawer-divider">
    <div class="drawer-block"><div class="k">Receiver phone</div><div class="v">${b.receiverPhone}</div></div>
    <div class="drawer-block"><div class="k">Receiver email</div><div class="v">${b.receiverEmail}</div></div>
    <div class="drawer-block"><div class="k">Payment method</div><div class="v">${paymentLabel[b.paymentMethod] || b.paymentMethod}</div></div>
    ` : ''}
  `);

  setTimeout(() => {
    const miniEl = document.getElementById('drawer-mini-map');
    if (miniEl && typeof L !== 'undefined'){
      if (drawerMapInstance) drawerMapInstance.remove();
      drawerMapInstance = L.map('drawer-mini-map', { attributionControl: false, zoomControl: false }).setView([b.curLat, b.curLng], 13);
      L.tileLayer('https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}', {
        maxZoom: 20,
        subdomains: ['mt0', 'mt1', 'mt2', 'mt3']
      }).addTo(drawerMapInstance);
      L.circleMarker([b.curLat, b.curLng], { radius:7, fillColor:'#2F7C74', color:'#fff', weight:2, fillOpacity:1 }).addTo(drawerMapInstance);
      L.circleMarker([b.destLat, b.destLng], { radius:5, fillColor:'#C1443C', color:'#fff', weight:1.5, fillOpacity:1 }).addTo(drawerMapInstance);
      L.polyline([[b.curLat, b.curLng], [b.destLat, b.destLng]], { color:'#4A90D9', weight:2.5, dashArray:'4, 4' }).addTo(drawerMapInstance);
    }
  }, 120);
}

/* ============================================================
   NEW BOOKING FORM (SYNCS WITH ADMIN ORDER REQUESTS)
   ============================================================ */
document.getElementById('booking-form').addEventListener('submit', function(e){
  e.preventDefault();
  const errorEl = document.getElementById('bookingFormError');
  errorEl.textContent = '';

  const pickup = document.getElementById('pickupAddress').value.trim();
  const drop = document.getElementById('dropAddress').value.trim();
  const weight = parseFloat(document.getElementById('parcelWeight').value);
  const dims = document.getElementById('parcelDims').value.trim();
  const count = parseInt(document.getElementById('parcelCount').value, 10);
  const receiverPhone = document.getElementById('receiverPhone').value.trim();
  const receiverEmail = document.getElementById('receiverEmail').value.trim();
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const paymentMethod = document.querySelector('input[name="paymentMethod"]:checked').value;

  if (!pickup || !drop || !dims || !weight || !count){
    errorEl.textContent = 'Please fill in all delivery and parcel fields.';
    return;
  }
  if (!receiverPhone){
    errorEl.textContent = 'Receiver phone is required for delivery OTP.';
    return;
  }
  if (!receiverEmail || !emailPattern.test(receiverEmail)){
    errorEl.textContent = 'Enter a valid receiver email.';
    return;
  }

  const startCoords = resolveCoords(pickup, { lat: 20.2918, lng: 85.8453 });
  const endCoords = resolveCoords(drop, { lat: 20.3548, lng: 85.8189 });
  fetch('/api/orders', { method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      pickup: { text: pickup, ...startCoords },
      dropoff: { text: drop, ...endCoords },
      receiver: { phone: receiverPhone, email: receiverEmail },
      parcels: [{ count, weightKg: weight, dimensionsCm: dims }],
      payment: paymentMethod }) })
    .then(r => r.ok ? loadBookings() : alert('Booking was not saved'));

  const btn = document.getElementById('bookingSubmitBtn');
  btn.textContent = 'Booking confirmed ✓';
  btn.disabled = true;

  setTimeout(() => {
    btn.textContent = 'Confirm booking';
    btn.disabled = false;
    document.getElementById('booking-form').reset();

    document.querySelectorAll('.payment-option').forEach(o => o.classList.remove('selected'));
    const codOption = document.querySelector('.payment-option[data-method="cod"]');
    if (codOption){
      codOption.classList.add('selected');
      codOption.querySelector('input[type="radio"]').checked = true;
    }

    document.querySelector('.nav-item[data-view="overview"]').click();
    renderStats();
    renderCurrentDelivery();
    renderRecentBookings();
    renderMapPanel();
    renderBookingFilters();
    renderBookings();
  }, 900);
});

/* ============================================================
   INIT
   ============================================================ */
function initDashboard(){
  syncWithAdminOrders();
  document.getElementById('today-chip').textContent = new Date().toLocaleDateString(undefined, { weekday:'long', month:'short', day:'numeric' });
  document.getElementById('sidebar-name').textContent = currentCustomer.name;
  document.getElementById('profile-avatar').textContent = initials(currentCustomer.name);
  document.getElementById('profile-name-field').textContent = currentCustomer.name;
  document.getElementById('profile-phone-field').textContent = currentCustomer.phone;
  document.getElementById('profile-id-field').textContent = currentCustomer.id;
  document.getElementById('profile-address-field').textContent = currentCustomer.address;

  renderStats();
  renderCurrentDelivery();
  renderRecentBookings();
  renderBookingFilters();
  renderBookings();
  initCustomerLiveMap();
}

initDashboard();

const clean = s => String(s ?? '').replace(/[<>&"']/g, '');
async function loadBookings(){
  const me = await fetch('/api/me').then(r => r.ok ? r.json() : null);
  if (!me) return location.href = 'login.html';
  Object.assign(currentCustomer, { id: me._id, name: clean(me.name),
    phone: me.phone, address: me.address || '-' });
  document.getElementById('sidebar-name').textContent = currentCustomer.name;
  document.getElementById('profile-name-field').textContent = currentCustomer.name;
  document.getElementById('profile-phone-field').textContent = me.phone;
  document.getElementById('profile-id-field').textContent = me._id;
  document.getElementById('profile-address-field').textContent = currentCustomer.address;
  const all = await fetch('/api/orders').then(r => r.json());
  const list = all.filter(o => !['declined', 'cancelled'].includes(o.status));
  myBookings = await Promise.all(list.map(async o => {
    const [pLng, pLat] = o.pickup.location.coordinates;
    const [dLng, dLat] = o.dropoff.location.coordinates;
    const status = o.status === 'delivered' ? 'delivered'
      : ['picked_up', 'in_transit', 'assigned'].includes(o.status) ? 'transit' : 'pending';
    const ping = status === 'transit' &&
      await fetch('/api/tracking/' + o._id).then(r => r.json());
    const [lng, lat] = ping ? ping.location.coordinates
      : status === 'delivered' ? [dLng, dLat] : [pLng, pLat];
    const b = { id: o.orderNo, placed: new Date(o.createdAt).toLocaleString(),
      pickup: clean(o.pickup.text), drop: clean(o.dropoff.text), status,
      driver: clean(o.driverId?.userId?.name || 'Not assigned'),
      curLat: lat, curLng: lng, destLat: dLat, destLng: dLng,
      parcel: { id: o.orderNo, count: o.parcels[0].count,
        weightKg: o.parcels[0].weightKg,
        dimensionsCm: clean(o.parcels[0].dimensionsCm) } };
    b.eta = status === 'transit' ? computeEtaMinutes(b) + ' min left' : status;
    return b;
  }));
  renderStats(); renderCurrentDelivery(); renderRecentBookings();
  renderBookings(); renderMapPanel();
}
loadBookings();
setInterval(loadBookings, 5000);