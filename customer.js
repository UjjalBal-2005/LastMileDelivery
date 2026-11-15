/* ============================================================
   MOCK DATA LAYER
   currentCustomer + myBookings simulate "Ipsita Das" logged in —
   the same customer Admin's dashboard already tracks (LMD-8801).
   Replace with a real API call once the backend exists, e.g.:
     const myBookings = await fetch('/api/my-bookings').then(r => r.json());
   ============================================================ */

const STATUS = { TRANSIT:'transit', DELIVERED:'delivered', DELAYED:'delayed', PENDING:'pending' };

const currentCustomer = {
  id: 'CUST-3391',
  name: 'Ipsita Das',
  phone: '+91 94370 11023',
  address: 'Saheed Nagar, Bhubaneswar'
};

// LMD-8801 matches the live order Admin's dashboard shows for this same customer.
let myBookings = [
  { id:'LMD-8801', placed:'09:12 today', pickup:'Saheed Nagar, Bhubaneswar', drop:'Nayapalli, Bhubaneswar', driver:'Rahul Sahoo', status:STATUS.TRANSIT, eta:'12 min', parcel:{ id:'PKG-8801-1', count:1, weightKg:2.4, dimensionsCm:'30×20×15' } },
  { id:'LMD-8756', placed:'Yesterday, 14:20', pickup:'Saheed Nagar, Bhubaneswar', drop:'Old Town, Bhubaneswar', driver:'Priya Nayak', status:STATUS.DELIVERED, eta:'delivered 15:05', parcel:{ id:'PKG-8756-1', count:1, weightKg:1.1, dimensionsCm:'22×18×12' } },
  { id:'LMD-8690', placed:'3 days ago', pickup:'Saheed Nagar, Bhubaneswar', drop:'Khandagiri, Bhubaneswar', driver:'Suresh Behera', status:STATUS.DELIVERED, eta:'delivered', parcel:{ id:'PKG-8690-1', count:2, weightKg:3.6, dimensionsCm:'35×25×20' } },
];

const pillLabel = { transit:'In transit', delivered:'Delivered', delayed:'Delayed', pending:'Pending pickup' };
const paymentLabel = { cod:'Cash on Delivery', upi:'UPI', card:'Card', wallet:'Wallet' };

/* ============================================================
   AUTH / NAV
   ============================================================ */
function signOut(){
  try { localStorage.removeItem('lmd_session'); } catch(e){}
  window.location.href = 'login.html'; // matches your login file name
}

document.querySelectorAll('.nav-item').forEach(item => {
  item.addEventListener('click', () => {
    document.querySelectorAll('.nav-item').forEach(i => i.classList.remove('active'));
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    item.classList.add('active');
    document.getElementById('view-' + item.dataset.view).classList.add('active');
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
   RENDER: OVERVIEW
   ============================================================ */
function renderStats(){
  const active = myBookings.filter(b => b.status === STATUS.TRANSIT || b.status === STATUS.PENDING).length;
  const delivered = myBookings.filter(b => b.status === STATUS.DELIVERED).length;
  const delayed = myBookings.filter(b => b.status === STATUS.DELAYED).length;

  const stats = [
    { label:'Active bookings', value: active, delta: active ? 'currently on the way' : 'nothing active', up:true },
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
  const current = myBookings.find(b => b.status === STATUS.TRANSIT || b.status === STATUS.PENDING);
  const el = document.getElementById('current-delivery');
  if (!current){
    el.innerHTML = `<div class="empty">No active deliveries right now.</div>`;
    return;
  }
  el.innerHTML = `
    <div class="drawer-block"><div class="k">Tracking ID</div><div class="v track-id">${current.id}</div></div>
    <div class="drawer-block"><div class="k">Route</div><div class="v">${current.pickup} → ${current.drop}</div></div>
    <div class="drawer-block"><div class="k">Driver</div><div class="v">${current.driver}</div></div>
    <div class="drawer-block"><div class="k">ETA</div><div class="v">${current.eta}</div></div>
    <span class="pill ${current.status}">${pillLabel[current.status]}</span>
  `;
}

// Map entry card: no Maps API yet. The card just links to map.html (built later in the
// backend phase) and passes the active booking's ID so that page knows what to show.
function renderMapPanel(){
  const link = document.getElementById('map-link');
  const chip = document.getElementById('map-chip');
  if (!link || !chip) return;
  const current = myBookings.find(b => b.status === STATUS.TRANSIT || b.status === STATUS.PENDING || b.status === STATUS.DELAYED);
  if (current){
    link.href = 'map.html?booking=' + encodeURIComponent(current.id);
    chip.textContent = current.id + ' · ' + current.pickup + ' → ' + current.drop;
  } else {
    link.href = 'map.html';
    chip.textContent = 'No active delivery';
  }
}

function renderRecentBookings(){
  const el = document.getElementById('recent-bookings');
  const recent = myBookings.slice(0, 3);
  el.innerHTML = recent.map(b => `
    <div class="request-row" style="cursor:pointer" onclick="openBookingDrawer('${b.id}')">
      <div>
        <div class="request-top">
          <span class="track-id">${b.id}</span>
          <span class="mono" style="color:var(--slate-light)">${b.placed}</span>
        </div>
        <div class="request-meta">${b.pickup} → ${b.drop}</div>
      </div>
      <span class="pill ${b.status}">${pillLabel[b.status]}</span>
    </div>
  `).join('');
}

/* ============================================================
   TRACKING (dummy — swap for real Google Maps/live data later)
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

// Compact version of the same progress, sized to fit inside a table cell.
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

// Dummy static route map — swap for a real Google Maps embed once wired up.
function dummyMapHTML(b){
  return `
    <div class="mini-map">
      <svg viewBox="0 0 360 130" xmlns="http://www.w3.org/2000/svg">
        <rect width="360" height="130" fill="var(--paper-dim)"/>
        <g opacity="0.5" stroke="var(--line)" stroke-width="1">
          <line x1="0" y1="32" x2="360" y2="32"/>
          <line x1="0" y1="65" x2="360" y2="65"/>
          <line x1="0" y1="98" x2="360" y2="98"/>
          <line x1="90" y1="0" x2="90" y2="130"/>
          <line x1="180" y1="0" x2="180" y2="130"/>
          <line x1="270" y1="0" x2="270" y2="130"/>
        </g>
        <path d="M40 95 C 120 35, 220 110, 320 35" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-dasharray="6 5"/>
        <circle cx="40" cy="95" r="6" fill="var(--teal)"/>
        <circle cx="320" cy="35" r="6" fill="var(--navy)"/>
      </svg>
      <div class="mini-map-label">${b.pickup} → ${b.drop} · map view coming soon</div>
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
    body.innerHTML = `<tr><td colspan="6" class="empty">No bookings match this search.</td></tr>`;
    return;
  }
  body.innerHTML = rows.map(b => `
    <tr onclick="openBookingDrawer('${b.id}')" style="cursor:pointer">
      <td class="track-id">${b.id}</td>
      <td class="mono">${b.placed}</td>
      <td>${b.pickup} → ${b.drop}</td>
      <td>
        <div>${b.parcel.count} parcel${b.parcel.count>1?'s':''} · ${b.parcel.weightKg} kg</div>
        <div class="track-id">${b.parcel.id}</div>
      </td>
      <td>${b.driver}</td>
      <td><span class="pill ${b.status}">${pillLabel[b.status]}</span></td>
      <td>${miniTrackHTML(b.status)}</td>
    </tr>
  `).join('');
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
function openBookingDrawer(id){
  const b = myBookings.find(x => x.id === id);
  if (!b) return;
  openDrawer(`
    <div class="drawer-title">${b.id}</div>
    <div class="drawer-sub">Placed ${b.placed}</div>
    <span class="pill ${b.status}">${pillLabel[b.status]}</span>
    ${trackingStepsHTML(b.status)}
    ${dummyMapHTML(b)}
    <hr class="drawer-divider">
    <div class="drawer-block"><div class="k">Pickup</div><div class="v">${b.pickup}</div></div>
    <div class="drawer-block"><div class="k">Drop</div><div class="v">${b.drop}</div></div>
    <div class="drawer-block"><div class="k">Driver</div><div class="v">${b.driver}</div></div>
    <div class="drawer-block"><div class="k">ETA / outcome</div><div class="v">${b.eta}</div></div>
    <hr class="drawer-divider">
    <div class="drawer-block"><div class="k">Parcel ID</div><div class="v">${b.parcel.id}</div></div>
    <div class="drawer-block"><div class="k">Parcel count</div><div class="v">${b.parcel.count}</div></div>
    <div class="drawer-block"><div class="k">Weight</div><div class="v">${b.parcel.weightKg} kg</div></div>
    <div class="drawer-block"><div class="k">Dimensions (L×W×H)</div><div class="v">${b.parcel.dimensionsCm} cm</div></div>
    ${b.receiverPhone ? `
    <hr class="drawer-divider">
    <div class="drawer-block"><div class="k">Receiver phone</div><div class="v">${b.receiverPhone}</div></div>
    <div class="drawer-block"><div class="k">Receiver email</div><div class="v">${b.receiverEmail}</div></div>
    <div class="drawer-block"><div class="k">Payment method</div><div class="v">${paymentLabel[b.paymentMethod] || b.paymentMethod}</div></div>
    ` : ''}
  `);
}

/* ============================================================
   NEW BOOKING FORM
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

  const newId = 'LMD-' + Math.floor(9000 + Math.random() * 900);
  const newBooking = {
    id: newId,
    placed: 'Just now',
    pickup, drop,
    driver: '—',
    status: STATUS.PENDING,
    eta: 'awaiting pickup',
    parcel: { id: 'PKG-' + newId.split('-')[1] + '-1', count, weightKg: weight, dimensionsCm: dims },
    receiverPhone, receiverEmail, paymentMethod
  };

  myBookings.unshift(newBooking);

  const btn = document.getElementById('bookingSubmitBtn');
  btn.textContent = 'Booking confirmed ✓';
  btn.disabled = true;

  setTimeout(() => {
    btn.textContent = 'Confirm booking';
    btn.disabled = false;
    document.getElementById('booking-form').reset();

    // reset payment picker back to Cash on Delivery
    document.querySelectorAll('.payment-option').forEach(o => o.classList.remove('selected'));
    const codOption = document.querySelector('.payment-option[data-method="cod"]');
    if (codOption){
      codOption.classList.add('selected');
      codOption.querySelector('input[type="radio"]').checked = true;
    }

    // Jump to "My bookings" so the new entry is visible immediately
    document.querySelector('.nav-item[data-view="bookings"]').click();
    renderStats();
    renderCurrentDelivery();
    renderRecentBookings();
    renderMapPanel();
    renderBookingFilters();
    renderBookings();
  }, 1000);
});

/* ============================================================
   INIT
   ============================================================ */
function initDashboard(){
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
  renderMapPanel();
  renderBookingFilters();
  renderBookings();
}

initDashboard();
