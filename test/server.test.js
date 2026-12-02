import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMonitorServer, dashboardPage } from '../src/server.js';

function listen(server) {
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve(server.address().port));
  });
}

function close(server) {
  return new Promise((resolve) => server.close(resolve));
}

const stubResults = [
  { name: 'Test target', target: '127.0.0.1:80', kind: 'tcp', ok: true, latencyMs: 5, detail: 'TCP connection established' }
];

test('dashboardPage contains the refresh script', () => {
  const html = dashboardPage();
  assert.match(html, /api\/status/);
  assert.match(html, /setInterval/);
});

test('GET /api/status returns a JSON summary', async () => {
  const server = createMonitorServer({
    configPath: 'targets.json',
    run: async () => stubResults
  });
  const port = await listen(server);

  const response = await fetch(`http://127.0.0.1:${port}/api/status`);
  const body = await response.json();
  await close(server);

  assert.equal(response.status, 200);
  assert.equal(body.summary.total, 1);
  assert.equal(body.summary.passed, 1);
  assert.equal(body.results[0].name, 'Test target');
});

test('GET /health returns ok', async () => {
  const server = createMonitorServer({ run: async () => stubResults });
  const port = await listen(server);

  const response = await fetch(`http://127.0.0.1:${port}/health`);
  const body = await response.json();
  await close(server);

  assert.equal(response.status, 200);
  assert.equal(body.status, 'ok');
});

test('unknown route returns 404', async () => {
  const server = createMonitorServer({ run: async () => stubResults });
  const port = await listen(server);

  const response = await fetch(`http://127.0.0.1:${port}/nope`);
  await close(server);

  assert.equal(response.status, 404);
});
