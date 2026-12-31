const assert = require('node:assert/strict');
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
