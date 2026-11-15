/* ============================================================
   SESSION (hooks into your login page)
   login.js should save the session before redirecting:
     localStorage.setItem('lmd_session', JSON.stringify({ role:'driver', id: idValue }));
     window.location.href = 'driver.html';
   Set REQUIRE_LOGIN = true once that is wired, so direct visits bounce to login.
   ============================================================ */
const REQUIRE_LOGIN = false;

function getSession(){
  try { return JSON.parse(localStorage.getItem('lmd_session')); } catch(e){ return null; }
}
let session = getSession();
if (!session || session.role !== 'driver'){
  if (REQUIRE_LOGIN) window.location.href = 'login.html';
  session = { role:'driver', id:'D-130' };            // demo fallback
}
function signOut(){
  try { localStorage.removeItem('lmd_session'); } catch(e){}
  window.location.href = 'login.html';
}

/* ============================================================
   MOCK DATA LAYER
   Swap each of these for a real API call, e.g.:
     GET  /api/driver/profile         -> state.profile
     POST /api/driver/profile         -> submitProfile()  (multipart, files included)
     GET  /api/driver/requests        -> state.requests
     POST /api/driver/requests/:id/accept | /decline
     GET  /api/driver/orders          -> state.orders
     PUT  /api/driver/availability    -> { available }
     PUT  /api/driver/vehicle-status  -> { inService }
   Profile status values the UI understands:
     'none' | 'pending' (under review) | 'verified' | 'rejected'
   ============================================================ */
const STATUS = { TRANSIT:'transit', DELIVERED:'delivered', DECLINED:'declined', CANCELLED:'cancelled' };
const pillLabel = { transit:'In transit', delivered:'Delivered', declined:'Declined', cancelled:'Cancelled' };
const VEHICLE_TYPES = ['Bike','Scooter','Auto','Van','Mini truck'];
const DOCS = [
  { key:'licence',   label:'Driving licence',            required:true  },
  { key:'rc',        label:'Registration certificate (RC)', required:true  },
  { key:'idproof',   label:'ID proof (Aadhaar / Voter ID)', required:true  },
  { key:'insurance', label:'Vehicle insurance',          required:false },
];

let saved = {};
const KEY = 'lmd_driver_' + session.id;
try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch(e){}

const state = {
  profile: saved.profile || { status:'none', data:null, reasons:[] },
  available: !!saved.available,
  inService: saved.inService !== false,
  requests: [
    { id:'REQ-2231', customer:'Nabin Swain',     pickup:'Bapuji Nagar', drop:'Saheed Nagar',  requestedAt:'09:48', parcelCount:1, weightKg:1.8, payout:62 },
    { id:'REQ-2232', customer:'Sunita Behera',   pickup:'Chandaka',     drop:'Patia',         requestedAt:'09:52', parcelCount:2, weightKg:4.2, payout:118 },
    { id:'REQ-2233', customer:'Om Prakash Sahu', pickup:'Baramunda',    drop:'Nayapalli',     requestedAt:'09:55', parcelCount:1, weightKg:0.9, payout:54 },
  ],
  orders: [
    { id:'LMD-8806', date:'Today, 08:10',     customer:'Kiran Kumar',    phone:'+91 91787 34490', pickup:'Saheed Nagar', drop:'Old Town',       parcelCount:1, weightKg:3.5, payment:'Cash on Delivery', payout:96,  status:STATUS.DELIVERED, note:'Delivered 08:52' },
    { id:'LMD-8790', date:'Yesterday, 17:30', customer:'Rashmi Rekha',   phone:'+91 99370 84512', pickup:'Jaydev Vihar', drop:'Nayapalli',      parcelCount:1, weightKg:0.8, payment:'UPI',              payout:58,  status:STATUS.DELIVERED, note:'Delivered 18:04' },
    { id:'LMD-8771', date:'Yesterday, 12:05', customer:'Tapas Ranjan',   phone:'+91 95839 62704', pickup:'Rasulgarh',    drop:'Khandagiri',     parcelCount:2, weightKg:5.0, payment:'Card',             payout:140, status:STATUS.DELIVERED, note:'Delivered 12:58' },
    { id:'LMD-8742', date:'2 days ago',       customer:'Bibhu Prasad',   phone:'+91 90402 78136', pickup:'Kalinga Nagar',drop:'Vani Vihar',     parcelCount:1, weightKg:2.2, payment:'Wallet',           payout:0,   status:STATUS.CANCELLED, note:'Cancelled by customer' },
    { id:'REQ-2190', date:'3 days ago',       customer:'Ajit Panda',     phone:'—',               pickup:'Jaydev Vihar', drop:'Patia',          parcelCount:3, weightKg:7.8, payment:'—',                payout:0,   status:STATUS.DECLINED,  note:'You declined this request' },
  ],
};
// Pool used only to simulate new requests arriving while available. Remove when using a real feed.
const incomingPool = [
  { customer:'Lipsa Dash',    pickup:'Khandagiri',  drop:'Rasulgarh',   parcelCount:1, weightKg:1.4, payout:70 },
  { customer:'Prasant Jena',  pickup:'Old Town',    drop:'Patia',       parcelCount:2, weightKg:3.9, payout:132 },
  { customer:'Mitali Nanda',  pickup:'Vani Vihar',  drop:'Jaydev Vihar',parcelCount:1, weightKg:0.7, payout:48 },
];
let reqCounter = 2240, pendingFiles = {}, editing = false, orderFilter = 'all';

function persist(){
  try { localStorage.setItem(KEY, JSON.stringify({ profile:state.profile, available:state.available, inService:state.inService })); } catch(e){}
}

/* ============================================================
   HELPERS
   ============================================================ */
const $ = id => document.getElementById(id);
const initials = n => (n||'D').split(' ').map(p => p[0]).join('').slice(0,2).toUpperCase();
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const isVerified = () => state.profile.status === 'verified';
const canWork = () => isVerified() && state.inService;
const activeOrders = () => state.orders.filter(o => o.status === STATUS.TRANSIT);

function showView(name){
  document.querySelectorAll('.nav-item').forEach(i => i.classList.toggle('active', i.dataset.view === name));
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + name));
}
document.querySelectorAll('.nav-item').forEach(i => i.addEventListener('click', () => showView(i.dataset.view)));

/* ============================================================
   PROFILE VALIDATION  (client-side stand-in for admin/document review)
   If anything fails, the profile is REJECTED and the driver must create it again.
   ============================================================ */
const RX = {
  phone:   /^(\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}$/,
  licence: /^[A-Z]{2}[\s-]?\d{2}[\s-]?\d{4}\d{7}$/,     // e.g. OD05 20190012345
  vehicle: /^[A-Z]{2}[\s-]?\d{2}[\s-]?[A-Z]{1,3}[\s-]?\d{4}$/, // e.g. OD05 AB 4410
  rc:      /^[A-Z0-9][A-Z0-9\/\- ]{7,19}$/,
};
function readForm(){
  const v = id => ($(id).value || '').trim();
  return {
    name:v('f-name'), phone:v('f-phone'), address:v('f-address'),
    licenceNo:v('f-licenceNo').toUpperCase(), licenceExpiry:v('f-licenceExpiry'),
    regNo:v('f-regNo').toUpperCase(), vehicleNo:v('f-vehicleNo').toUpperCase(), vehicleType:v('f-vehicleType'),
  };
}
function validateProfile(d){
  const r = [];
  if (d.name.length < 3) r.push('Full name is missing or too short.');
  if (!RX.phone.test(d.phone)) r.push('Phone number is not a valid Indian mobile number.');
  if (!RX.licence.test(d.licenceNo)) r.push('Driving licence number format is invalid.');
  if (!d.licenceExpiry || new Date(d.licenceExpiry) <= new Date()) r.push('Driving licence is expired or has no expiry date.');
  if (!RX.rc.test(d.regNo)) r.push('Registration (RC) number is invalid.');
  if (!RX.vehicle.test(d.vehicleNo)) r.push('Vehicle number plate format is invalid.');
  if (!VEHICLE_TYPES.includes(d.vehicleType)) r.push('Select a vehicle type.');
  DOCS.forEach(doc => {
    const f = pendingFiles[doc.key];
    if (!f){ if (doc.required) r.push(doc.label + ' was not uploaded.'); return; }
    if (!/\.(pdf|jpe?g|png)$/i.test(f.name)) r.push(doc.label + ' must be a PDF, JPG or PNG.');
    else if (f.size > 5 * 1024 * 1024) r.push(doc.label + ' is larger than 5 MB.');
  });
  return r;
}
function submitProfile(e){
  e.preventDefault();
  const d = readForm();
  const reasons = validateProfile(d);
  if (reasons.length){
    // REJECTED: wipe the profile and make the driver start over
    state.profile = { status:'rejected', data:null, reasons };
    state.available = false;
    pendingFiles = {}; editing = false;
    persist(); renderAll(); showView('profile'); window.scrollTo(0,0);
    return;
  }
  const docs = {};
  DOCS.forEach(doc => { if (pendingFiles[doc.key]) docs[doc.key] = pendingFiles[doc.key].name; });
  // Mock auto-approves. With a real backend, POST the form and store whatever status it returns
  // ('pending' until your admin verifies the documents).
  state.profile = { status:'verified', data:{ ...d, docs }, reasons:[] };
  pendingFiles = {}; editing = false;
  persist(); renderAll(); showView('dashboard');
}
function startOver(){ state.profile = { status:'none', data:null, reasons:[] }; pendingFiles = {}; persist(); renderAll(); }
function startEdit(){ editing = true; pendingFiles = {}; renderProfile(); }
function cancelEdit(){ editing = false; pendingFiles = {}; renderProfile(); }

/* ============================================================
   BANNERS
   ============================================================ */
function bannerHTML(onProfile){
  const p = state.profile;
  const go = onProfile ? '' : `<button class="btn-solid" onclick="showView('profile')">Go to profile</button>`;
  if (p.status === 'none') return `<div class="banner"><div><b>Complete your profile to start delivering</b>Upload your licence, vehicle details and documents. You can't go available until it's verified.</div>${go}</div>`;
  if (p.status === 'pending') return `<div class="banner"><div><b>Profile under review</b>We're verifying your documents. You'll be able to go available once approved.</div></div>`;
  if (p.status === 'rejected') return `<div class="banner error"><div><b>Profile rejected — please create it again</b>We couldn't verify your submission:<ul>${p.reasons.map(r => `<li>${esc(r)}</li>`).join('')}</ul></div>${onProfile ? '' : `<button class="btn-solid" onclick="showView('profile')">Create profile again</button>`}</div>`;
  return '';
}

/* ============================================================
   RENDER: DASHBOARD
   ============================================================ */
function renderStats(){
  const delivered = state.orders.filter(o => o.status === STATUS.DELIVERED);
  const today = delivered.filter(o => o.date.startsWith('Today'));
  const earned = today.reduce((s,o) => s + o.payout, 0);
  const stats = [
    { label:'New requests',     value:state.requests.length, delta: canWork() && state.available ? 'awaiting your reply' : 'go available to receive', up:true },
    { label:'Active deliveries',value:activeOrders().length, delta: activeOrders().length ? 'in progress' : 'none right now', up:true },
    { label:'Delivered today',  value:today.length,          delta:`${delivered.length} all-time`, up:true },
    { label:'Earned today',     value:'₹' + earned,          delta:'from completed orders', up:true },
  ];
  $('stat-strip').innerHTML = stats.map(s => `
    <div class="stat"><div class="label">${s.label}</div><div class="num">${s.value}</div><div class="delta ${s.up?'up':'down'}">${s.delta}</div></div>`).join('');
}

function renderRequests(){
  const list = $('request-list');
  const live = canWork() && state.available;
  $('request-count').textContent = live ? state.requests.length : 0;
  $('nav-badge-requests').textContent = live ? state.requests.length : 0;
  if (!live){
    const why = !isVerified() ? 'Your profile must be verified before you can receive requests.'
              : !state.inService ? 'Your vehicle is marked out of service.'
              : 'You are offline. Switch to Available to receive requests.';
    list.innerHTML = `<div class="empty">${why}</div>`; return;
  }
  if (!state.requests.length){ list.innerHTML = `<div class="empty">No pending requests right now.</div>`; return; }
  list.innerHTML = state.requests.map(r => `
    <div class="request-row">
      <div>
        <div class="request-top"><span class="track-id">${r.id}</span><span class="mono" style="color:var(--slate-light)">${r.requestedAt}</span></div>
        <div class="request-customer">${esc(r.customer)} · ₹${r.payout}</div>
        <div class="request-meta">${esc(r.pickup)} → ${esc(r.drop)} · ${r.parcelCount} parcel${r.parcelCount>1?'s':''} · ${r.weightKg} kg</div>
      </div>
      <div class="request-actions">
        <button class="btn-ghost btn-decline" onclick="declineRequest('${r.id}')">Decline</button>
        <button class="btn-ghost btn-approve" onclick="acceptRequest('${r.id}')">Accept</button>
      </div>
    </div>`).join('');
}
function takeRequest(id){ const i = state.requests.findIndex(r => r.id === id); return i > -1 ? state.requests.splice(i,1)[0] : null; }
function acceptRequest(id){
  const r = takeRequest(id); if (!r) return;
  state.orders.unshift({ id:'LMD-' + r.id.slice(4), date:'Today, ' + r.requestedAt, customer:r.customer, phone:'—', pickup:r.pickup, drop:r.drop,
    parcelCount:r.parcelCount, weightKg:r.weightKg, payment:'—', payout:r.payout, status:STATUS.TRANSIT, note:'Accepted — head to pickup' });
  renderAll();
}
function declineRequest(id){
  const r = takeRequest(id); if (!r) return;
  state.orders.unshift({ id:r.id, date:'Today, ' + r.requestedAt, customer:r.customer, phone:'—', pickup:r.pickup, drop:r.drop,
    parcelCount:r.parcelCount, weightKg:r.weightKg, payment:'—', payout:0, status:STATUS.DECLINED, note:'You declined this request' });
  renderAll();
}

/* Availability + vehicle status */
function renderAvailability(){
  const t = $('avail-toggle');
  t.checked = state.available && canWork();
  t.disabled = !canWork();
  $('avail-label').textContent = t.checked ? 'Available' : 'Offline';
}
$('avail-toggle').addEventListener('change', e => {
  state.available = e.target.checked && canWork();
  persist(); renderAll();
});

function renderVehicle(){
  const d = state.profile.data, el = $('vehicle-panel');
  if (!isVerified() || !d){ el.innerHTML = `<div class="empty">Vehicle details appear here once your profile is verified.</div>`; return; }
  el.innerHTML = `
    <div class="veh-line"><span>Vehicle</span><span>${esc(d.vehicleType)}</span></div>
    <div class="veh-line"><span>Number</span><span class="mono">${esc(d.vehicleNo)}</span></div>
    <div class="veh-line"><span>Current status</span><span class="pill ${state.inService ? 'delivered' : 'delayed'}">${state.inService ? 'In service' : 'Out of service'}</span></div>
    <div class="seg">
      <button class="${state.inService ? 'on-service' : ''}" onclick="setInService(true)">In service</button>
      <button class="${!state.inService ? 'off-service' : ''}" onclick="setInService(false)">Out of service</button>
    </div>
    <div class="hint">Mark your vehicle out of service if it's under repair or not in use. You'll go offline automatically and stop receiving requests.</div>`;
}
function setInService(on){
  if (!on && activeOrders().length){ alert('Finish your active deliveries before marking the vehicle out of service.'); return; }
  state.inService = on;
  if (!on) state.available = false;
  persist(); renderAll();
}

/* ============================================================
   RENDER: ORDERS
   ============================================================ */
function renderOrderFilters(){
  const opts = [['all','All'],['transit','Active'],['delivered','Delivered'],['declined','Declined'],['cancelled','Cancelled']];
  $('order-filters').innerHTML = opts.map(([k,l]) => `<div class="filter-chip ${orderFilter===k?'active':''}" onclick="orderFilter='${k}';renderOrders()">${l}</div>`).join('');
}
function renderOrders(){
  renderOrderFilters();
  const q = ($('order-search').value || '').toLowerCase();
  const rows = state.orders.filter(o => (orderFilter === 'all' || o.status === orderFilter) &&
    (!q || (o.id + o.customer + o.pickup + o.drop).toLowerCase().includes(q)));
  $('nav-badge-active').textContent = activeOrders().length;
  $('orders-body').innerHTML = rows.length ? rows.map(o => `
    <tr style="cursor:pointer" onclick="openOrderDrawer('${o.id}')">
      <td class="track-id">${o.id}</td><td>${o.date}</td><td>${esc(o.pickup)} → ${esc(o.drop)}</td><td>${esc(o.customer)}</td>
      <td>${o.parcelCount} · ${o.weightKg} kg</td><td>${o.payout ? '₹' + o.payout : '—'}</td>
      <td><span class="pill ${o.status}">${pillLabel[o.status]}</span></td>
    </tr>`).join('') : `<tr><td colspan="7"><div class="empty">No orders match.</div></td></tr>`;
}
function openDrawer(html){ $('drawer-content').innerHTML = html; $('drawer').classList.add('open'); $('drawer-backdrop').classList.add('open'); }
function closeDrawer(){ $('drawer').classList.remove('open'); $('drawer-backdrop').classList.remove('open'); }
function openOrderDrawer(id){
  const o = state.orders.find(x => x.id === id); if (!o) return;
  const blk = (k,v) => `<div class="drawer-block"><div class="k">${k}</div><div class="v">${v}</div></div>`;
  openDrawer(`
    <div class="drawer-title">${o.id}</div>
    <div class="drawer-sub">${o.date}</div>
    <span class="pill ${o.status}">${pillLabel[o.status]}</span>
    <hr class="drawer-divider">
    ${blk('Customer', esc(o.customer))}${blk('Phone', esc(o.phone))}
    ${blk('Pickup', esc(o.pickup))}${blk('Drop', esc(o.drop))}
    ${blk('Parcel', `${o.parcelCount} parcel${o.parcelCount>1?'s':''} · ${o.weightKg} kg`)}
    ${blk('Payment', esc(o.payment))}${blk('Payout', o.payout ? '₹' + o.payout : '—')}${blk('Note', esc(o.note))}
    ${o.status === STATUS.TRANSIT ? `<button class="btn-solid" style="width:100%;margin-top:6px" onclick="markDelivered('${o.id}')">Mark as delivered</button>` : ''}`);
}
function markDelivered(id){
  const o = state.orders.find(x => x.id === id); if (!o) return;
  o.status = STATUS.DELIVERED; o.note = 'Delivered'; o.date = 'Today, ' + new Date().toTimeString().slice(0,5);
  closeDrawer(); renderAll();
}

/* ============================================================
   RENDER: PROFILE
   ============================================================ */
function fileInput(doc, saved){
  const has = pendingFiles[doc.key] ? pendingFiles[doc.key].name : (saved || '');
  return `<div class="form-row"><label>${doc.label}${doc.required ? ' *' : ' (optional)'}</label>
    <div class="upload"><span class="fname ${has?'has':''}" id="fn-${doc.key}">${has ? esc(has) : 'PDF, JPG or PNG · max 5 MB'}</span>
    <label class="pick" for="file-${doc.key}">Choose file</label>
    <input type="file" id="file-${doc.key}" accept=".pdf,.jpg,.jpeg,.png" onchange="pickFile('${doc.key}', this)"></div></div>`;
}
function pickFile(key, input){
  const f = input.files[0];
  if (f) pendingFiles[key] = f; else delete pendingFiles[key];
  const el = $('fn-' + key); el.textContent = f ? f.name : 'PDF, JPG or PNG · max 5 MB'; el.classList.toggle('has', !!f);
}
function formHTML(d){
  d = d || {};
  const val = k => esc(d[k] || '');
  return `<div class="panel" style="max-width:640px;"><form id="profile-form" onsubmit="submitProfile(event)" novalidate>
    <div class="form-divider">Personal details</div>
    <div class="form-row"><label>Full name *</label><input id="f-name" value="${val('name')}" placeholder="As on your licence"></div>
    <div class="form-split">
      <div class="form-row"><label>Phone *</label><input id="f-phone" type="tel" value="${val('phone')}" placeholder="+91 90000 00000"></div>
      <div class="form-row"><label>Address</label><input id="f-address" value="${val('address')}" placeholder="Area, Bhubaneswar"></div>
    </div>
    <div class="form-divider">Driving licence</div>
    <div class="form-split">
      <div class="form-row"><label>Licence number *</label><input id="f-licenceNo" value="${val('licenceNo')}" placeholder="OD05 20190012345"></div>
      <div class="form-row"><label>Licence expiry *</label><input id="f-licenceExpiry" type="date" value="${val('licenceExpiry')}"></div>
    </div>
    <div class="form-divider">Vehicle</div>
    <div class="form-split">
      <div class="form-row"><label>Vehicle type *</label><select id="f-vehicleType"><option value="">Select…</option>${VEHICLE_TYPES.map(t => `<option ${d.vehicleType===t?'selected':''}>${t}</option>`).join('')}</select></div>
      <div class="form-row"><label>Vehicle number *</label><input id="f-vehicleNo" value="${val('vehicleNo')}" placeholder="OD05 AB 4410"></div>
    </div>
    <div class="form-row"><label>Registration (RC) number *</label><input id="f-regNo" value="${val('regNo')}" placeholder="As printed on the RC"></div>
    <div class="form-divider">Documents</div>
    ${DOCS.map(doc => fileInput(doc, '')).join('')}
    <button class="btn-solid" type="submit" style="width:100%;padding:12px;font-size:14px;margin-top:4px">Submit for verification</button>
    ${editing ? `<button class="btn-ghost" type="button" style="width:100%;margin-top:8px" onclick="cancelEdit()">Cancel</button>` : ''}
  </form></div>`;
}
function summaryHTML(d){
  const blk = (k,v) => `<div class="drawer-block"><div class="k">${k}</div><div class="v">${v || '—'}</div></div>`;
  return `<div class="grid-2" style="max-width:900px;">
    <div class="panel"><h2>Details</h2>${blk('Name', esc(d.name))}${blk('Phone', esc(d.phone))}${blk('Address', esc(d.address))}
      ${blk('Licence number', esc(d.licenceNo))}${blk('Licence expiry', esc(d.licenceExpiry))}
      ${blk('Vehicle', esc(d.vehicleType) + ' · ' + esc(d.vehicleNo))}${blk('Registration (RC) number', esc(d.regNo))}</div>
    <div class="panel"><h2>Documents</h2>${DOCS.map(doc => `<div class="doc-row"><span>${doc.label}</span><span class="${d.docs[doc.key] ? 'pill verified' : 'mono'}">${d.docs[doc.key] ? esc(d.docs[doc.key]) : 'Not provided'}</span></div>`).join('')}</div>
  </div>`;
}
function renderProfile(){
  const p = state.profile;
  $('profile-banner').innerHTML = bannerHTML(true);
  const form = p.status === 'none' || p.status === 'rejected' || editing;
  $('profile-tools').innerHTML = !form && p.status !== 'none' ? `<button class="btn-solid" onclick="startEdit()">Update details</button>` : '';
  $('profile-body').innerHTML = form ? formHTML(editing ? p.data : null) : summaryHTML(p.data);
}

/* ============================================================
   INIT
   ============================================================ */
function renderAll(){
  const d = state.profile.data;
  const name = d ? d.name : 'Driver ' + session.id;
  $('sidebar-name').textContent = name;
  $('sidebar-avatar').textContent = initials(d ? d.name : 'Driver');
  $('sidebar-role').textContent = !isVerified() ? 'Profile ' + (state.profile.status === 'none' ? 'incomplete' : state.profile.status)
                                  : !state.inService ? 'Out of service' : state.available ? 'Available' : 'Offline';
  $('dash-banner').innerHTML = bannerHTML(false);
  renderAvailability(); renderStats(); renderRequests(); renderVehicle(); renderOrders(); renderProfile();
}

$('today-chip').textContent = new Date().toLocaleDateString('en-IN', { weekday:'short', day:'numeric', month:'short' });
renderAll();

// Simulated incoming requests (replace with polling / WebSocket / push)
setInterval(() => {
  if (!(canWork() && state.available) || state.requests.length >= 5) return;
  const t = incomingPool[Math.floor(Math.random() * incomingPool.length)];
  state.requests.push({ ...t, id:'REQ-' + (++reqCounter), requestedAt:new Date().toTimeString().slice(0,5) });
  renderStats(); renderRequests();
}, 45000);
