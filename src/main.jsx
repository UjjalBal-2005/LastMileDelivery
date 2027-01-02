import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import './app.css';

const HUB = { lat: 20.266, lng: 85.8435 };
const ZONES = {
  'saheed nagar': { lat: 20.2918, lng: 85.8453 },
  patia: { lat: 20.3548, lng: 85.8189 },
  nayapalli: { lat: 20.2921, lng: 85.813 },
  'old town': { lat: 20.2415, lng: 85.8338 },
  khandagiri: { lat: 20.2569, lng: 85.7792 },
  'jaydev vihar': { lat: 20.2995, lng: 85.8245 },
  chandrasekharpur: { lat: 20.3302, lng: 85.818 },
  rasulgarh: { lat: 20.2912, lng: 85.8625 },
  'vani vihar': { lat: 20.2965, lng: 85.841 },
  baramunda: { lat: 20.2775, lng: 85.796 },
  'bapuji nagar': { lat: 20.2588, lng: 85.839 }
};

const STATUS_LABEL = {
  requested: 'Pending approval',
  approved: 'Approved',
  assigned: 'Assigned',
  picked_up: 'Picked up',
  in_transit: 'In transit',
  delivered: 'Delivered',
  declined: 'Declined',
  cancelled: 'Cancelled'
};

async function api(path, options = {}) {
  const response = await fetch(`/api${path}`, {
    credentials: 'same-origin',
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers
    }
  });
  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.message || `Request failed (${response.status})`);
  return data;
}

function jsonPost(body) {
  return { method: 'POST', body: JSON.stringify(body) };
}

function resolveCoords(text) {
  const normalized = String(text || '').toLowerCase();
  return Object.entries(ZONES).find(([zone]) => normalized.includes(zone))?.[1] || HUB;
}

function BrandMark() {
  return (
    <div className="brand">
      <span className="glyph">
        <svg viewBox="0 0 48 48" role="img" aria-label="LastMileDelivery">
          <rect x="2" y="2" width="44" height="44" rx="13" fill="#29362e" />
          <path d="M12 34h8c4 0 6-2.4 6-6v-7c0-3.6 2.2-6 6-6h4" fill="none" stroke="#a9c1aa" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" />
          <circle cx="12" cy="34" r="3" fill="#a9c1aa" />
          <path d="M36 10.5c-3.4 0-6 2.6-6 5.8 0 4.1 6 10 6 10s6-5.9 6-10c0-3.2-2.6-5.8-6-5.8Z" fill="#1c231f" stroke="#a9c1aa" strokeLinejoin="round" strokeWidth="2" />
          <circle cx="36" cy="16" r="1.7" fill="#a9c1aa" />
        </svg>
      </span>
      <span className="brand-word">LastMileDelivery</span>
    </div>
  );
}

function Login() {
  const [role, setRole] = useState('customer');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice] = useState(() => {
    try {
      const message = localStorage.getItem('lmd_signout_notice') || '';
      localStorage.removeItem('lmd_signout_notice');
      return message;
    } catch {
      return '';
    }
  });

  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const id = String(form.get('identity') || '').trim();
    const password = String(form.get('password') || '');
    if (!id || !password) {
      setError('Enter your account ID and password.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const result = await api('/login', jsonPost({ role, id, password }));
      if (!result?.success) {
        setError('Wrong ID or password');
        return;
      }
      try {
        localStorage.setItem('lmd_session', JSON.stringify({ role, id }));
      } catch {
        // The server session remains authoritative if browser storage is disabled.
      }
      window.location.assign(`${role}.html`);
    } catch {
      setError('Unable to reach the delivery service. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-container">
      <section className="login-card">
        <div className="logo-wrap">
          <BrandMark />
        </div>
        <div className="role-tabs" role="tablist" aria-label="Account type">
          {['customer', 'driver', 'admin'].map(item => (
            <button key={item} type="button" className={`tab ${role === item ? 'active' : ''}`}
              role="tab" aria-selected={role === item} onClick={() => { setRole(item); setError(''); }}>
              {item[0].toUpperCase() + item.slice(1)}
            </button>
          ))}
        </div>
        <p className="login-eyebrow">WELCOME BACK</p>
        <h1>Sign in to your account</h1>
        <form onSubmit={submit}>
          <div className="input-group">
            <label htmlFor="identity">{role === 'customer' ? 'Email address' : 'Account ID'}</label>
            <input id="identity" name="identity" type={role === 'customer' ? 'email' : 'text'}
              autoComplete="username" placeholder={role === 'customer' ? 'you@example.com' : 'Enter your ID'} required />
          </div>
          <div className="input-group">
            <label htmlFor="password">Password</label>
            <input id="password" name="password" type="password" autoComplete="current-password"
              placeholder="Enter password" minLength="6" required />
          </div>
          {notice && <p className="error-msg" role="alert">{notice}</p>}
          {error && <p className="error-msg" role="alert">{error}</p>}
          <button type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        </form>
      </section>
    </main>
  );
}

function useRoleData(role) {
  const [data, setData] = useState({ me: null, orders: [], drivers: [], vehicles: [], offers: [] });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const refresh = useCallback(async () => {
    try {
      const me = await api('/me');
      // Older running APIs may omit role; their guarded endpoints still authorize each request.
      if (me.role && me.role !== role) {
        window.location.replace('login.html');
        return;
      }
      const requests = [api('/orders')];
      if (role === 'admin') requests.push(api('/drivers'), api('/vehicles'));
      if (role === 'driver') requests.push(api('/offers'));
      const results = await Promise.all(requests);
      setData(current => {
        const next = { ...current, me, orders: results[0] || [] };
        if (role === 'admin') {
          next.drivers = results[1] || [];
          next.vehicles = results[2] || [];
        }
        if (role === 'driver') next.offers = results[1] || [];
        return next;
      });
      setError('');
    } catch (err) {
      if (err.message.includes('(401)')) {
        window.location.replace('login.html');
        return;
      }
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [role]);

  useEffect(() => {
    refresh();
    const timer = window.setInterval(refresh, 5000);
    return () => window.clearInterval(timer);
  }, [refresh]);
  return { ...data, error, loading, refresh };
}

function Shell({ role, me, navItems, active, setActive, children, map }) {
  const name = me?.name || (role === 'admin' ? 'Admin' : role === 'driver' ? 'Driver' : 'Customer');
  const links = navItems || [];
  const [signingOut, setSigningOut] = useState(false);
  async function signOut() {
    if (signingOut) return;
    setSigningOut(true);
    let timeout;
    try {
      await Promise.race([
        api('/logout', { method: 'POST', keepalive: true }),
        new Promise((_, reject) => {
          timeout = window.setTimeout(() => reject(new Error('The server did not confirm sign-out. Retry while connected, especially on a shared device.')), 4000);
        })
      ]);
    } catch (err) {
      try { localStorage.setItem('lmd_signout_notice', err.message); } catch {}
    } finally {
      if (timeout) window.clearTimeout(timeout);
      try { localStorage.removeItem('lmd_session'); } catch {}
      window.location.replace('/login.html');
    }
  }
  return (
    <div className={`app-shell ${role}-shell ${map ? 'has-map' : ''}`}>
      <aside className="app-sidebar">
        <BrandMark />
        <nav aria-label="Main navigation">
          {links.map(({ id, label, icon }) => (
            <button type="button" key={id} className={`nav-item ${active === id ? 'active' : ''}`}
              onClick={() => setActive(id)}>{icon}<span>{label}</span></button>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="admin-chip">
            <span className="admin-avatar">{name.charAt(0).toUpperCase()}</span>
            <span><span className="admin-name">{name}</span><small className="admin-role">{role}</small></span>
          </div>
        </div>
        <button type="button" className="logout-link shell-signout" onClick={signOut} disabled={signingOut} aria-busy={signingOut}>{signingOut ? 'Signing out…' : 'Sign out'}</button>
      </aside>
      <main className="app-main">{children}</main>
      {map && <aside className="map-sidebar">{map}</aside>}
    </div>
  );
}

function PageHeader({ title, subtitle, action }) {
  return <header className="topbar"><div><h1>{title}</h1><p className="subline">{subtitle}</p></div>{action}</header>;
}

function Metrics({ values }) {
  return <div className="stat-strip">{values.map(({ label, value, detail }) => (
    <div className="stat" key={label}><div className="label">{label}</div><div className="num">{value}</div><div className="delta">{detail}</div></div>
  ))}</div>;
}

function Status({ status }) {
  const className = ['delivered', 'free', 'available'].includes(status) ? 'delivered'
    : ['in_transit', 'assigned', 'picked_up', 'approved', 'inuse'].includes(status) ? 'transit'
      : ['declined', 'cancelled', 'inactive'].includes(status) ? 'offline'
        : ['delayed'].includes(status) ? 'delayed' : 'pending';
  return <span className={`pill ${className}`}>{STATUS_LABEL[status] || status || 'Unknown'}</span>;
}

let googleMapsLoadPromise;

function loadGoogleMaps(apiKey) {
  if (window.google?.maps) return Promise.resolve(window.google.maps);
  if (googleMapsLoadPromise) return googleMapsLoadPromise;

  googleMapsLoadPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&v=weekly`;
    script.async = true;
    script.onload = () => {
      if (window.google?.maps) resolve(window.google.maps);
      else reject(new Error('Google Maps did not initialize.'));
    };
    script.onerror = () => reject(new Error('Google Maps could not be loaded.'));
    document.head.appendChild(script);
  }).catch(error => {
    googleMapsLoadPromise = null;
    throw error;
  });

  return googleMapsLoadPromise;
}

function orderCoordinates(order) {
  const point = order.currentPoint || order.pickup?.location?.coordinates;
  const destination = order.dropoff?.location?.coordinates;
  if (!point || !destination) return null;
  return {
    position: { lat: point[1], lng: point[0] },
    destination: { lat: destination[1], lng: destination[0] }
  };
}

function drawGoogleOrders(mapsApi, googleMap, orders) {
  const overlays = [];
  orders.forEach(order => {
    const points = orderCoordinates(order);
    if (!points) return;
    overlays.push(new mapsApi.Marker({
      map: googleMap,
      position: points.position,
      title: `Pickup for ${order.trackingNumber || 'delivery'}`,
      icon: {
        path: mapsApi.SymbolPath.CIRCLE,
        scale: 8,
        fillColor: '#245b31',
        fillOpacity: 1,
        strokeColor: '#ffffff',
        strokeWeight: 2
      }
    }));
    overlays.push(new mapsApi.Marker({
      map: googleMap,
      position: points.destination,
      title: `Drop-off for ${order.trackingNumber || 'delivery'}`,
      icon: {
        path: mapsApi.SymbolPath.CIRCLE,
        scale: 6,
        fillColor: '#a77a51',
        fillOpacity: 1,
        strokeColor: '#ffffff',
        strokeWeight: 2
      }
    }));
    overlays.push(new mapsApi.Polyline({
      map: googleMap,
      path: [points.position, points.destination],
      strokeColor: '#52765b',
      strokeOpacity: 0.8,
      strokeWeight: 3
    }));
  });
  return overlays;
}

function MapView({ orders = [], focusOrder }) {
  const element = useRef(null);
  const leafletMap = useRef(null);
  const leafletLayers = useRef(null);
  const googleMap = useRef(null);
  const googleApi = useRef(null);
  const googleOverlays = useRef([]);
  const ordersRef = useRef(orders);
  const focusOrderRef = useRef(focusOrder);
  ordersRef.current = orders;
  focusOrderRef.current = focusOrder;
  useEffect(() => {
    if (!element.current) return undefined;
    let active = true;
    leafletMap.current = L.map(element.current, { attributionControl: true }).setView([20.2961, 85.8245], 12);
    leafletLayers.current = L.layerGroup().addTo(leafletMap.current);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(leafletMap.current);

    const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim();
    if (apiKey) {
      loadGoogleMaps(apiKey).then(mapsApi => {
        if (!active || !element.current) return;
        leafletMap.current?.remove();
        leafletMap.current = null;
        leafletLayers.current = null;
        googleApi.current = mapsApi;
        googleMap.current = new mapsApi.Map(element.current, {
          center: { lat: 20.2961, lng: 85.8245 },
          zoom: 12,
          mapTypeControl: false,
          streetViewControl: false,
          gestureHandling: 'greedy'
        });
        googleOverlays.current = drawGoogleOrders(mapsApi, googleMap.current, ordersRef.current);
        const focused = ordersRef.current.find(order => order._id === focusOrderRef.current);
        const point = focused && orderCoordinates(focused)?.position;
        if (point) {
          googleMap.current.setCenter(point);
          googleMap.current.setZoom(13);
        }
      }).catch(error => {
        console.error(error);
      });
    }

    return () => {
      active = false;
      leafletMap.current?.remove();
      leafletMap.current = null;
      leafletLayers.current = null;
      googleOverlays.current.forEach(overlay => overlay.setMap(null));
      googleOverlays.current = [];
      googleMap.current = null;
      googleApi.current = null;
    };
  }, []);
  useEffect(() => {
    if (googleMap.current && googleApi.current) {
      googleOverlays.current.forEach(overlay => overlay.setMap(null));
      googleOverlays.current = drawGoogleOrders(googleApi.current, googleMap.current, orders);
      return;
    }
    if (!leafletMap.current || !leafletLayers.current) return;
    leafletLayers.current.clearLayers();
    orders.forEach(order => {
      const points = orderCoordinates(order);
      if (!points) return;
      const position = [points.position.lat, points.position.lng];
      const destination = [points.destination.lat, points.destination.lng];
      leafletLayers.current.addLayer(L.circleMarker(position, { radius: 8, color: '#fff', weight: 2, fillColor: '#55765b', fillOpacity: 1 }));
      leafletLayers.current.addLayer(L.circleMarker(destination, { radius: 6, color: '#fff', weight: 2, fillColor: '#a77a51', fillOpacity: 1 }));
      leafletLayers.current.addLayer(L.polyline([position, destination], { color: '#7b9980', dashArray: '6 6', weight: 3 }));
    });
  }, [orders]);
  useEffect(() => {
    if (!focusOrder) return;
    const focused = ordersRef.current.find(order => order._id === focusOrder);
    const point = focused && orderCoordinates(focused)?.position;
    if (!point) return;
    if (googleMap.current) {
      googleMap.current.setCenter(point);
      googleMap.current.setZoom(13);
    } else {
      leafletMap.current?.setView([point.lat, point.lng], 13, { animate: false });
    }
  }, [focusOrder]);
  return <div ref={element} className="react-map" aria-label="Delivery map" />;
}

function useTrackingPoints(orders) {
  const [points, setPoints] = useState({});
  useEffect(() => {
    let alive = true;
    const active = orders.filter(order => ['assigned', 'picked_up', 'in_transit'].includes(order.status));
    Promise.all(active.map(order => api(`/tracking/${order._id}`).catch(() => null))).then(results => {
      if (!alive) return;
      const next = {};
      active.forEach((order, index) => {
        if (results[index]?.location?.coordinates) next[order._id] = results[index].location.coordinates;
      });
      setPoints(next);
    });
    return () => { alive = false; };
  }, [orders]);
  return points;
}

const CUSTOMER_NAV = [
  { id: 'overview', label: 'Overview', icon: '▥' },
  { id: 'bookings', label: 'My bookings', icon: '▤' },
  { id: 'newbooking', label: 'New booking', icon: '+' },
  { id: 'profile', label: 'Profile', icon: '◉' }
];

function CustomerConsole() {
  const { me, orders, error, loading, refresh } = useRoleData('customer');
  const [active, setActive] = useState('overview');
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');
  const [message, setMessage] = useState('');
  const [focusOrder, setFocusOrder] = useState('');
  const pings = useTrackingPoints(orders);
  const filtered = useMemo(() => orders.filter(order => !query || order.orderNo?.toLowerCase().includes(query.toLowerCase())), [orders, query]);
  const activeOrders = orders.filter(order => ['assigned', 'picked_up', 'in_transit'].includes(order.status));

  const mapOrders = orders.map(order => ({ ...order, currentPoint: pings[order._id] }));
  async function createBooking(event) {
    event.preventDefault();
    const formNode = event.currentTarget;
    setBusy(true);
    setFormError('');
    setMessage('');
    const form = new FormData(formNode);
    const pickupText = String(form.get('pickup') || '').trim();
    const dropText = String(form.get('drop') || '').trim();
    try {
      await api('/orders', jsonPost({
        pickup: { text: pickupText, ...resolveCoords(pickupText) },
        dropoff: { text: dropText, ...resolveCoords(dropText) },
        receiver: { phone: form.get('phone'), email: form.get('email') },
        parcels: [{ count: Number(form.get('count')), weightKg: Number(form.get('weight')), dimensionsCm: form.get('dimensions') }],
        payment: form.get('payment')
      }));
      await refresh();
      setMessage('Booking submitted. You can follow its status in My bookings.');
      formNode.reset();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const statusCounts = {
    active: activeOrders.length,
    delivered: orders.filter(order => order.status === 'delivered').length
  };
  const mapPanel = <><div className="map-header"><div><strong>Delivery map</strong><small className="map-sub">Live driver locations</small></div><span className="live-pill">TRACKING</span></div><MapView orders={mapOrders} focusOrder={focusOrder} /></>;

  return (
    <Shell role="customer" me={me} navItems={CUSTOMER_NAV} active={active} setActive={setActive} map={mapPanel}>
      {error && <div className="banner error" role="alert">{error}</div>}
      {loading && !me ? <div className="panel empty">Loading your account…</div> : <>
        {active === 'overview' && <>
          <PageHeader title={`Welcome${me?.name ? `, ${me.name.split(' ')[0]}` : ''}`} subtitle="Your deliveries, all in one place." />
          <Metrics values={[
            { label: 'Active bookings', value: statusCounts.active, detail: 'On the way or assigned' },
            { label: 'Delivered', value: statusCounts.delivered, detail: 'Completed orders' },
            { label: 'All bookings', value: orders.length, detail: 'Your delivery history' },
            { label: 'Account', value: 'Ready', detail: 'You can book a delivery' }
          ]} />
          <section className="panel"><h2>Recent bookings</h2><OrderTable orders={orders.slice(0, 5)} onSelect={setFocusOrder} /></section>
        </>}
        {active === 'bookings' && <>
          <PageHeader title="My bookings" subtitle="Track order status and delivery progress." action={<input className="search-box react-search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search tracking ID" />} />
          <section className="panel react-table-panel"><OrderTable orders={filtered} onSelect={setFocusOrder} /></section>
        </>}
        {active === 'newbooking' && <>
          <PageHeader title="New booking" subtitle="Enter the delivery and receiver details." />
          <section className="panel react-form-panel">
            <form onSubmit={createBooking}>
              <div className="form-divider">Delivery details</div>
              <div className="form-row"><label>Pickup address</label><input name="pickup" required placeholder="Area, city" /></div>
              <div className="form-row"><label>Drop address</label><input name="drop" required placeholder="Area, city" /></div>
              <div className="form-divider">Parcel details</div>
              <div className="form-split"><div className="form-row"><label>Weight (kg)</label><input name="weight" type="number" min="0.1" step="0.1" required /></div><div className="form-row"><label>Parcel count</label><input name="count" type="number" min="1" value="1" required /></div></div>
              <div className="form-row"><label>Dimensions (cm)</label><input name="dimensions" placeholder="30x20x15" required /></div>
              <div className="form-divider">Receiver</div>
              <div className="form-split"><div className="form-row"><label>Phone</label><input name="phone" type="tel" required /></div><div className="form-row"><label>Email</label><input name="email" type="email" required /></div></div>
              <div className="form-row"><label>Payment method</label><select name="payment" defaultValue="cod"><option value="cod">Cash on delivery</option><option value="upi">UPI</option><option value="card">Card</option><option value="wallet">Wallet</option></select></div>
              {formError && <p className="error-msg" role="alert">{formError}</p>}
              {message && <p className="success-msg" role="status">{message}</p>}
              <button className="btn-solid" type="submit" disabled={busy}>{busy ? 'Submitting…' : 'Confirm booking'}</button>
            </form>
          </section>
        </>}
        {active === 'profile' && <>
          <PageHeader title="Profile" subtitle="Your account information." />
          <section className="panel react-profile">
            <Info label="Name" value={me?.name} /><Info label="Email" value={me?.email} /><Info label="Phone" value={me?.phone} /><Info label="Saved address" value={me?.address} />
          </section>
        </>}
      </>}
    </Shell>
  );
}

function OrderTable({ orders, onSelect }) {
  if (!orders.length) return <div className="empty">No bookings to show yet.</div>;
  return <div className="table-scroll"><table><thead><tr><th>Tracking</th><th>Route</th><th>Parcel</th><th>Driver</th><th>Status</th><th>Placed</th></tr></thead>
    <tbody>{orders.map(order => <tr key={order._id} onClick={() => onSelect?.(order._id)}>
      <td className="track-id">{order.orderNo}</td><td>{order.pickup?.text} → {order.dropoff?.text}</td>
      <td>{order.parcels?.[0]?.count || 0} · {order.parcels?.[0]?.weightKg || 0} kg</td>
      <td>{order.driverId?.userId?.name || 'Not assigned'}</td><td><Status status={order.status} /></td>
      <td>{new Date(order.createdAt).toLocaleDateString()}</td>
    </tr>)}</tbody></table></div>;
}

function Info({ label, value }) {
  return <div className="drawer-block"><div className="k">{label}</div><div className="v">{value || '—'}</div></div>;
}

const DRIVER_NAV = [
  { id: 'dashboard', label: 'Dashboard', icon: '▥' },
  { id: 'orders', label: 'Orders', icon: '▤' },
  { id: 'profile', label: 'Profile', icon: '◉' }
];

function DriverConsole() {
  const { me, orders, offers, error, loading, refresh } = useRoleData('driver');
  const [active, setActive] = useState('dashboard');
  const [busyId, setBusyId] = useState('');
  const [statusSaving, setStatusSaving] = useState('');
  const [statusError, setStatusError] = useState('');
  const [driverStatus, setDriverStatus] = useState(null);
  const driver = me?.driver;
  const serverInService = driver?.inService !== false;
  const serverAvailable = driver?.availability === 'available';
  const currentDriverStatus = driverStatus || { inService: serverInService, available: serverAvailable };
  const activeOrders = orders.filter(order => ['assigned', 'picked_up', 'in_transit'].includes(order.status));

  useEffect(() => {
    setDriverStatus({ inService: serverInService, available: serverAvailable });
  }, [serverInService, serverAvailable]);

  async function updateDriverStatus(type, value) {
    if (statusSaving) return;
    const previous = currentDriverStatus;
    const next = type === 'service'
      ? { inService: value, available: value && previous.available }
      : { ...previous, available: value };
    setDriverStatus(next);
    setStatusSaving(type);
    setStatusError('');
    try {
      await api(type === 'service' ? '/me/service' : '/me/availability',
        jsonPost(type === 'service' ? { inService: value } : { available: value }));
      await refresh();
    } catch (err) {
      setDriverStatus(previous);
      setStatusError(err.message);
    } finally {
      setStatusSaving('');
    }
  }
  async function respond(offer, accept) {
    setBusyId(offer._id);
    try {
      await api(`/offers/${offer._id}/respond`, jsonPost({ accept }));
      await refresh();
    } catch (err) {
      window.alert(err.message);
    } finally {
      setBusyId('');
    }
  }
  async function markDelivered(order) {
    setBusyId(order._id);
    try {
      await api(`/orders/${order._id}/status`, jsonPost({ status: 'delivered' }));
      await refresh();
    } catch (err) {
      window.alert(err.message);
    } finally {
      setBusyId('');
    }
  }
  function shareLocation(order) {
    if (!navigator.geolocation) return window.alert('Location sharing is not supported by this browser.');
    navigator.geolocation.getCurrentPosition(async position => {
      try {
        await api('/tracking', jsonPost({ orderId: order._id, lat: position.coords.latitude, lng: position.coords.longitude, speed: position.coords.speed }));
        window.alert(`Location shared for ${order.orderNo}.`);
      } catch (err) {
        window.alert(err.message);
      }
    }, () => window.alert('Location permission is required to share your position.'));
  }

  return <Shell role="driver" me={me} navItems={DRIVER_NAV} active={active} setActive={setActive}>
    {error && <div className="banner error" role="alert">{error}</div>}
    {loading && !me ? <div className="panel empty">Loading your driver account…</div> : <>
      {active === 'dashboard' && <>
        <PageHeader title="Driver dashboard" subtitle="Manage requests and active deliveries." action={<div className="driver-status-action">
          <div className="driver-controls">
            <label className="availability-control">
              <span>In service</span>
              <input type="checkbox" checked={currentDriverStatus.inService} disabled={Boolean(statusSaving)}
                onChange={event => updateDriverStatus('service', event.target.checked)} />
            </label>
            <label className="availability-control">
              <span>{currentDriverStatus.available ? 'Available' : 'Offline'}</span>
              <input type="checkbox" checked={currentDriverStatus.available}
                disabled={Boolean(statusSaving) || !currentDriverStatus.inService || !me?.vehicle}
                aria-label="Driver availability"
                onChange={event => updateDriverStatus('availability', event.target.checked)} />
            </label>
          </div>
          {!me?.vehicle
            ? <span className="driver-status-hint">A vehicle must be assigned before you can go available.</span>
            : !currentDriverStatus.inService && <span className="driver-status-hint">Turn service on to change availability.</span>}
          {statusError && <span className="driver-status-feedback" role="alert">{statusError}</span>}
          {statusSaving && <span className="driver-status-feedback" role="status" aria-live="polite">Saving status…</span>}
        </div>} />
        <Metrics values={[
          { label: 'New requests', value: offers.length, detail: 'Available offers' },
          { label: 'Active deliveries', value: activeOrders.length, detail: 'Assigned to you' },
          { label: 'Completed', value: orders.filter(order => order.status === 'delivered').length, detail: 'Delivered orders' },
          { label: 'Vehicle', value: me?.vehicle?.regNo || 'Unassigned', detail: me?.vehicle?.type || 'Contact dispatch' }
        ]} />
        <section className="grid-2">
          <div className="panel"><h2>Order requests <span className="count-badge">{offers.length}</span></h2>
            {offers.length ? offers.map(offer => <div className="request-row" key={offer._id}>
              <div><strong>{offer.orderId?.orderNo}</strong><div className="request-meta">{offer.orderId?.pickup?.text} → {offer.orderId?.dropoff?.text}</div></div>
              <div className="request-actions"><button className="btn-ghost" disabled={busyId === offer._id} onClick={() => respond(offer, false)}>Decline</button><button className="btn-solid" disabled={busyId === offer._id} onClick={() => respond(offer, true)}>Accept</button></div>
            </div>) : <div className="empty">No pending requests.</div>}
          </div>
          <div className="panel"><h2>Vehicle status</h2><Info label="Vehicle" value={me?.vehicle ? `${me.vehicle.type} · ${me.vehicle.regNo}` : 'No vehicle assigned'} /><Info label="Service status" value={driver?.inService === false ? 'Out of service' : 'In service'} /><Info label="Availability" value={driver?.availability || 'offline'} /><Info label="Licence" value={driver?.licence?.number} /></div>
        </section>
      </>}
      {active === 'orders' && <><PageHeader title="Orders" subtitle="Your active deliveries and completed history." /><section className="panel react-table-panel">
        <div className="table-scroll"><table><thead><tr><th>Order</th><th>Route</th><th>Customer</th><th>Status</th><th>Actions</th></tr></thead><tbody>
          {orders.map(order => <tr key={order._id}><td className="track-id">{order.orderNo}</td><td>{order.pickup?.text} → {order.dropoff?.text}</td><td>{order.customerId?.name || 'Customer'}</td><td><Status status={order.status} /></td>
            <td className="row-actions">{['assigned', 'picked_up', 'in_transit'].includes(order.status) && <><button className="btn-ghost" onClick={() => shareLocation(order)}>Share location</button><button className="btn-solid" disabled={busyId === order._id} onClick={() => markDelivered(order)}>Mark delivered</button></>}</td></tr>)}
        </tbody></table></div>
      </section></>}
      {active === 'profile' && <><PageHeader title="Profile" subtitle="Driver and vehicle details on file." /><section className="panel react-profile">
        <Info label="Name" value={me?.name} /><Info label="Phone" value={me?.phone} /><Info label="Driver code" value={driver?.driverCode} /><Info label="Licence" value={driver?.licence?.number} /><Info label="Vehicle" value={me?.vehicle?.regNo} /><Info label="Vehicle type" value={me?.vehicle?.type} />
      </section></>}
    </>}
  </Shell>;
}

const ADMIN_NAV = [
  { id: 'overview', label: 'Overview', icon: '▥' },
  { id: 'deliveries', label: 'Live deliveries', icon: '⌖' },
  { id: 'drivers', label: 'Drivers', icon: '▣' },
  { id: 'vehicles', label: 'Vehicles', icon: '▱' },
  { id: 'orders', label: 'Orders & customers', icon: '▤' }
];

function AdminConsole() {
  const { me, orders, drivers, vehicles, error, loading, refresh } = useRoleData('admin');
  const [active, setActive] = useState('overview');
  const [busyId, setBusyId] = useState('');
  const [focusOrder, setFocusOrder] = useState('');
  const pending = orders.filter(order => order.status === 'requested');
  const activeOrders = orders.filter(order => ['assigned', 'picked_up', 'in_transit'].includes(order.status));
  const trackingPoints = useTrackingPoints(orders);
  const mapOrders = useMemo(
    () => orders.map(order => ({ ...order, currentPoint: trackingPoints[order._id] })),
    [orders, trackingPoints]
  );
  const mapPanel = <><div className="map-header"><div><strong>Fleet tracking</strong><small className="map-sub">Active deliveries</small></div><span className="live-dot">LIVE</span></div><MapView orders={mapOrders} focusOrder={focusOrder} /></>;

  async function changeOrder(order, status) {
    setBusyId(order._id);
    try {
      await api(`/orders/${order._id}/status`, jsonPost({ status }));
      await refresh();
    } catch (err) {
      window.alert(err.message);
    } finally {
      setBusyId('');
    }
  }
  async function createDriver(event) {
    event.preventDefault();
    const formNode = event.currentTarget;
    const form = new FormData(formNode);
    try {
      await api('/drivers', jsonPost(Object.fromEntries(form.entries())));
      formNode.reset();
      await refresh();
    } catch (err) {
      window.alert(err.message);
    }
  }
  async function createVehicle(event) {
    event.preventDefault();
    const formNode = event.currentTarget;
    const form = new FormData(formNode);
    try {
      await api('/vehicles', jsonPost({ reg: form.get('reg'), type: form.get('type'), status: 'free' }));
      formNode.reset();
      await refresh();
    } catch (err) {
      window.alert(err.message);
    }
  }
  async function allot(vehicle, driverId) {
    try {
      await api(`/vehicles/${vehicle._id}/allot`, jsonPost({ driverId }));
      await refresh();
    } catch (err) {
      window.alert(err.message);
    }
  }
  async function updateVehicle(vehicle, status) {
    try {
      await api(`/vehicles/${vehicle._id}/status`, jsonPost({ status }));
      await refresh();
    } catch (err) {
      window.alert(err.message);
    }
  }
  async function removeVehicle(vehicle) {
    if (!window.confirm(`Remove ${vehicle.regNo} from the fleet?`)) return;
    try {
      await api(`/vehicles/${vehicle._id}/remove`, jsonPost({}));
      await refresh();
    } catch (err) {
      window.alert(err.message);
    }
  }
  async function removeDriver(driver) {
    if (!window.confirm(`Remove ${driver.name} from the fleet?`)) return;
    try {
      await api(`/drivers/${driver._id}/remove`, jsonPost({}));
      await refresh();
    } catch (err) {
      window.alert(err.message);
    }
  }

  return <Shell role="admin" me={me} navItems={ADMIN_NAV} active={active} setActive={setActive} map={mapPanel}>
    {error && <div className="banner error" role="alert">{error}</div>}
    {loading && !me ? <div className="panel empty">Loading operations data…</div> : <>
      {active === 'overview' && <>
        <PageHeader title="Operations overview" subtitle="Fleet and delivery activity from the service database." />
        <Metrics values={[
          { label: 'Open requests', value: pending.length, detail: 'Awaiting dispatch' },
          { label: 'Active deliveries', value: activeOrders.length, detail: 'Currently assigned' },
          { label: 'Drivers', value: drivers.length, detail: 'Onboarded' },
          { label: 'Free vehicles', value: vehicles.filter(vehicle => vehicle.status === 'free').length, detail: 'Ready for assignment' }
        ]} />
        <div className="grid-2">
          <section className="panel"><h2>Requests to review</h2><RequestList orders={pending} busyId={busyId} onAction={changeOrder} /></section>
          <section className="panel"><h2>Delivery status</h2><div className="status-summary">{Object.keys(STATUS_LABEL).slice(0, 6).map(status => <div key={status}><Status status={status} /><b>{orders.filter(order => order.status === status).length}</b></div>)}</div></section>
        </div>
      </>}
      {active === 'deliveries' && <><PageHeader title="Live deliveries" subtitle="Active orders and their route positions." /><div className="panel react-table-panel"><OrderTable orders={activeOrders} onSelect={setFocusOrder} /></div></>}
      {active === 'drivers' && <><PageHeader title="Drivers" subtitle="Onboard drivers and review active accounts." />
        <section className="panel react-form-panel"><h2>Onboard a driver</h2><form onSubmit={createDriver}>
          <div className="form-split"><div className="form-row"><label>Name</label><input name="name" required /></div><div className="form-row"><label>Age</label><input name="age" type="number" min="18" required /></div></div>
          <div className="form-split"><div className="form-row"><label>Phone</label><input name="mobile" type="tel" required /></div><div className="form-row"><label>Driving licence</label><input name="license" required /></div></div>
          <div className="form-split"><div className="form-row"><label>Licence expiry</label><input name="expiry" type="date" required /></div><div className="form-row"><label>Temporary password</label><input name="password" type="password" minLength="6" required /></div></div>
          <button className="btn-solid" type="submit">Create driver account</button>
        </form></section>
        <section className="driver-grid react-driver-grid" aria-label="Onboarded drivers">
          {drivers.map(driver => {
            const identity = /^(.*?)\s+\[([^\]]+)\]$/.exec(driver.name || '');
            const name = identity?.[1] || driver.name || 'Unnamed driver';
            const code = identity?.[2];
            return <article className="driver-card" key={driver._id}>
              <header className="driver-card-header">
                <span className="driver-avatar" aria-hidden="true">{name.trim().charAt(0).toUpperCase() || 'D'}</span>
                <div className="driver-card-identity">
                  <strong className="driver-name">{name}</strong>
                  <span className="driver-card-caption">{code ? `Driver ID · ${code}` : 'Delivery partner'}</span>
                </div>
                <span className="driver-card-status"><span aria-hidden="true" />Onboarded</span>
              </header>
              <div className="driver-card-details">
                <div className="driver-card-field"><span>Phone number</span><b>{driver.mobile || '—'}</b></div>
                <div className="driver-card-field"><span>Driving licence</span><b>{driver.license || '—'}</b></div>
              </div>
              <footer className="driver-card-footer">
                <button type="button" className="btn-ghost driver-remove-btn" onClick={() => removeDriver(driver)}>Remove driver</button>
              </footer>
            </article>;
          })}
        </section>
      </>}
      {active === 'vehicles' && <><PageHeader title="Vehicles" subtitle="Register fleet vehicles and assign available units." />
        <section className="panel react-form-panel"><h2>Register a vehicle</h2><form onSubmit={createVehicle}>
          <div className="form-split"><div className="form-row"><label>Registration</label><input name="reg" required /></div><div className="form-row"><label>Vehicle type</label><select name="type" defaultValue="Bike">{['Bike', 'Scooter', 'Auto', 'Van', 'Mini truck'].map(type => <option key={type}>{type}</option>)}</select></div></div>
          <button className="btn-solid" type="submit">Register vehicle</button>
        </form></section>
        <section className="panel react-table-panel"><div className="table-scroll"><table><thead><tr><th>Registration</th><th>Type</th><th>Status</th><th>Assignment</th><th>Actions</th></tr></thead><tbody>
          {vehicles.map(vehicle => <tr key={vehicle._id}><td className="vreg">{vehicle.regNo}</td><td>{vehicle.type}</td><td><Status status={vehicle.status} /></td>
            <td>{vehicle.status === 'free' ? <select aria-label={`Assign ${vehicle.regNo}`} defaultValue="" onChange={event => event.target.value && allot(vehicle, event.target.value)}><option value="">Select driver</option>{drivers.filter(driver => !driver.currentVehicleId).map(driver => <option value={driver._id} key={driver._id}>{driver.name}</option>)}</select> : drivers.find(driver => String(driver._id) === String(vehicle.driverId))?.name || '—'}</td>
            <td className="row-actions">{vehicle.status === 'inuse' ? <button className="btn-ghost" onClick={() => updateVehicle(vehicle, 'free')}>Release</button> : <><button className="btn-ghost" onClick={() => updateVehicle(vehicle, vehicle.status === 'inactive' ? 'free' : 'inactive')}>{vehicle.status === 'inactive' ? 'Activate' : 'Deactivate'}</button><button className="btn-ghost" onClick={() => removeVehicle(vehicle)}>Remove</button></>}</td>
          </tr>)}
        </tbody></table></div></section>
      </>}
      {active === 'orders' && <><PageHeader title="Orders & customers" subtitle="Delivery requests and lifecycle status." />
        <section className="panel"><RequestList orders={pending} busyId={busyId} onAction={changeOrder} /></section>
        <section className="panel react-table-panel"><OrderTable orders={orders} onSelect={setFocusOrder} /></section>
      </>}
    </>}
  </Shell>;
}

function RequestList({ orders, busyId, onAction }) {
  if (!orders.length) return <div className="empty">No pending requests.</div>;
  return orders.map(order => <div className="request-row" key={order._id}>
    <div><strong>{order.orderNo} · {order.customerId?.name || 'Customer'}</strong><div className="request-meta">{order.pickup?.text} → {order.dropoff?.text}</div></div>
    <div className="request-actions"><button className="btn-ghost" disabled={busyId === order._id} onClick={() => onAction(order, 'declined')}>Decline</button><button className="btn-solid" disabled={busyId === order._id} onClick={() => onAction(order, 'approved')}>Approve</button></div>
  </div>);
}

function App() {
  const page = document.body.dataset.page || 'login';
  if (page === 'customer') return <CustomerConsole />;
  if (page === 'driver') return <DriverConsole />;
  if (page === 'admin') return <AdminConsole />;
  return <Login />;
}

if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  let motionFrame = 0;
  const updateAmbientMotion = event => {
    if (event.pointerType === 'touch') return;
    const x = ((event.clientX / window.innerWidth) - 0.5) * 28;
    const y = ((event.clientY / window.innerHeight) - 0.5) * 20;
    cancelAnimationFrame(motionFrame);
    motionFrame = requestAnimationFrame(() => {
      document.documentElement.style.setProperty('--motion-x', `${x.toFixed(1)}px`);
      document.documentElement.style.setProperty('--motion-y', `${y.toFixed(1)}px`);
    });
  };
  const resetAmbientMotion = () => {
    cancelAnimationFrame(motionFrame);
    document.documentElement.style.setProperty('--motion-x', '0px');
    document.documentElement.style.setProperty('--motion-y', '0px');
  };
  window.addEventListener('pointermove', updateAmbientMotion, { passive: true });
  window.addEventListener('pointerleave', resetAmbientMotion);
}

createRoot(document.getElementById('root')).render(<App />);
