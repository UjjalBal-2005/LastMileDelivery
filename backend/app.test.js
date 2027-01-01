const assert = require('node:assert/strict');
const { createHmac } = require('node:crypto');
const http = require('node:http');
const test = require('node:test');
const session = require('express-session');
const createApp = require('./app');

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
