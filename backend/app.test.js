const assert = require('node:assert/strict');
const { createHmac } = require('node:crypto');
const http = require('node:http');
const test = require('node:test');
const session = require('express-session');
const createApp = require('./app');
const Driver = require('./models/Driver');
const Order = require('./models/Order');
const User = require('./models/User');
const Vehicle = require('./models/Vehicle');

async function startAuthenticatedServer(t, role = 'admin') {
  const originalSecret = process.env.SESSION_SECRET;
  const originalNodeEnv = process.env.NODE_ENV;
  const secret = 'test-session-secret';
  const store = new session.MemoryStore();
  const sid = `test-${role}-${Math.random().toString(16).slice(2)}`;
  process.env.SESSION_SECRET = secret;
  process.env.NODE_ENV = 'test';
  await new Promise((resolve, reject) => {
    store.set(sid, {
      cookie: { path: '/', httpOnly: true, sameSite: 'lax' },
      user: { id: 'test-user', role }
    }, err => err ? reject(err) : resolve());
  });
  const signature = createHmac('sha256', secret).update(sid).digest('base64').replace(/=+$/, '');
  const cookie = `connect.sid=${encodeURIComponent(`s:${sid}.${signature}`)}`;
  const server = createApp(store).listen(0);
  t.after(async () => {
    await new Promise((resolve, reject) => {
      server.close(err => err ? reject(err) : resolve());
    });
    if (originalSecret === undefined) delete process.env.SESSION_SECRET;
    else process.env.SESSION_SECRET = originalSecret;
    if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = originalNodeEnv;
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.once('listening', resolve);
  });
  return { server, cookie };
}

function stub(t, target, key, replacement) {
  const original = target[key];
  target[key] = replacement;
  t.after(() => {
    target[key] = original;
  });
}

function postJson(server, path, cookie, body) {
  const payload = JSON.stringify(body);
  return new Promise((resolve, reject) => {
    const request = http.request({
      host: '127.0.0.1',
      port: server.address().port,
      path,
      method: 'POST',
      headers: {
        cookie,
        'content-type': 'application/json',
        'content-length': Buffer.byteLength(payload)
      }
    }, response => {
      const chunks = [];
      response.on('data', chunk => chunks.push(chunk));
      response.on('end', () => {
        const text = Buffer.concat(chunks).toString();
        resolve({
          statusCode: response.statusCode,
          body: text ? JSON.parse(text) : null
        });
      });
    });
    request.on('error', reject);
    request.end(payload);
  });
}

test('health endpoint confirms the API process is ready', async t => {
  const originalSecret = process.env.SESSION_SECRET;
  process.env.SESSION_SECRET = 'test-session-secret';
  const server = createApp(new session.MemoryStore()).listen(0);
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    if (originalSecret === undefined) delete process.env.SESSION_SECRET;
    else process.env.SESSION_SECRET = originalSecret;
  });
  await new Promise(resolve => server.once('listening', resolve));

  const response = await new Promise((resolve, reject) => {
    http.get({
      host: '127.0.0.1',
      port: server.address().port,
      path: '/api/health'
    }, resolve).on('error', reject);
  });
  let body = '';
  for await (const chunk of response) body += chunk;

  assert.equal(response.statusCode, 200);
  assert.deepEqual(JSON.parse(body), { status: 'ok' });
});

test('logout destroys the session and expires the session cookie', async t => {
  const originalSecret = process.env.SESSION_SECRET;
  const originalNodeEnv = process.env.NODE_ENV;
  const secret = 'test-session-secret';
  process.env.SESSION_SECRET = secret;
  process.env.NODE_ENV = 'test';
  const store = new session.MemoryStore();
  const sid = 'logout-session-id';
  await new Promise((resolve, reject) => {
    store.set(sid, {
      cookie: { path: '/', httpOnly: true, sameSite: 'lax' },
      user: { id: 'test-user', role: 'admin' }
    }, err => err ? reject(err) : resolve());
  });
  const signature = createHmac('sha256', secret).update(sid).digest('base64').replace(/=+$/, '');
  const cookie = `connect.sid=${encodeURIComponent(`s:${sid}.${signature}`)}`;
  const server = createApp(store).listen(0);
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    if (originalSecret === undefined) delete process.env.SESSION_SECRET;
    else process.env.SESSION_SECRET = originalSecret;
    if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = originalNodeEnv;
  });
  await new Promise(resolve => server.once('listening', resolve));

  const response = await new Promise((resolve, reject) => {
    const request = http.request({
      host: '127.0.0.1',
      port: server.address().port,
      path: '/api/logout',
      method: 'POST',
      headers: { cookie }
    }, resolve);
    request.on('error', reject);
    request.end();
  });
  const savedSession = await new Promise((resolve, reject) => {
    store.get(sid, (err, value) => err ? reject(err) : resolve(value));
  });

  assert.equal(response.statusCode, 204);
  assert.match(response.headers['set-cookie'].join('; '), /connect\.sid=;/);
  assert.equal(savedSession, undefined);
});

test('approving orders only offers them to operational drivers', async t => {
  const { server, cookie } = await startAuthenticatedServer(t);
  const order = { _id: 'order-1', status: 'requested', save: async () => {} };
  let eligibilityFilter;
  stub(t, Order, 'findById', async () => order);
  stub(t, Driver, 'find', async filter => {
    eligibilityFilter = filter;
    return [];
  });

  const response = await postJson(server, '/api/orders/order-1/status', cookie, { status: 'approved' });

  assert.equal(response.statusCode, 200);
  assert.equal(eligibilityFilter.availability, 'available');
  assert.equal(eligibilityFilter.inService, true);
  assert.deepEqual(eligibilityFilter.currentVehicleId, { $ne: null });
  assert.ok(eligibilityFilter['licence.expiry'].$gt instanceof Date);
  assert.equal(eligibilityFilter.deboardedAt, null);
});

test('releasing a vehicle with an active delivery preserves its assignment', async t => {
  const { server, cookie } = await startAuthenticatedServer(t);
  let updatedVehicle = false;
  let updatedDriver = false;
  stub(t, Vehicle, 'findById', async () => ({
    _id: 'vehicle-1',
    status: 'inuse',
    driverId: 'driver-1',
    deboardedAt: null
  }));
  stub(t, Order, 'exists', async () => ({ _id: 'order-1' }));
  stub(t, Vehicle, 'findOneAndUpdate', async () => {
    updatedVehicle = true;
    return { _id: 'vehicle-1' };
  });
  stub(t, Driver, 'updateMany', async () => {
    updatedDriver = true;
  });

  const response = await postJson(server, '/api/vehicles/vehicle-1/status', cookie, { status: 'free' });

  assert.equal(response.statusCode, 409);
  assert.equal(updatedVehicle, false);
  assert.equal(updatedDriver, false);
});

test('releasing a vehicle clears and offlines its assigned driver', async t => {
  const { server, cookie } = await startAuthenticatedServer(t);
  let driverUpdate;
  stub(t, Vehicle, 'findById', async () => ({
    _id: 'vehicle-1',
    status: 'inuse',
    driverId: 'driver-1',
    deboardedAt: null
  }));
  stub(t, Order, 'exists', async () => null);
  stub(t, Vehicle, 'findOneAndUpdate', async () => ({ _id: 'vehicle-1' }));
  stub(t, Driver, 'updateMany', async (filter, update) => {
    driverUpdate = { filter, update };
  });

  const response = await postJson(server, '/api/vehicles/vehicle-1/status', cookie, { status: 'free' });

  assert.equal(response.statusCode, 200);
  assert.deepEqual(driverUpdate, {
    filter: { currentVehicleId: 'vehicle-1' },
    update: { currentVehicleId: null, availability: 'offline' }
  });
});

test('removing an in-use vehicle returns a conflict instead of false success', async t => {
  const { server, cookie } = await startAuthenticatedServer(t);
  let removed = false;
  stub(t, Vehicle, 'findById', async () => ({
    _id: 'vehicle-1',
    status: 'inuse',
    driverId: 'driver-1',
    deboardedAt: null
  }));
  stub(t, Vehicle, 'findOneAndUpdate', async () => {
    removed = true;
    return { _id: 'vehicle-1' };
  });

  const response = await postJson(server, '/api/vehicles/vehicle-1/remove', cookie, {});

  assert.equal(response.statusCode, 409);
  assert.equal(removed, false);
});

test('driver removal is blocked while that driver has an active delivery', async t => {
  const { server, cookie } = await startAuthenticatedServer(t);
  let deboarded = false;
  stub(t, Driver, 'findOne', async () => ({ _id: 'driver-1' }));
  stub(t, Order, 'exists', async () => ({ _id: 'order-1' }));
  stub(t, Driver, 'findOneAndUpdate', async () => {
    deboarded = true;
    return { _id: 'driver-1' };
  });
  stub(t, User, 'findByIdAndUpdate', async () => {});
  stub(t, Vehicle, 'updateMany', async () => {});

  const response = await postJson(server, '/api/drivers/driver-1/remove', cookie, {});

  assert.equal(response.statusCode, 409);
  assert.equal(deboarded, false);
});
