import { test } from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import http from 'node:http';
import { tcpCheck, dnsCheck, httpCheck, checkTarget, describeTarget } from '../src/checks.js';

function listen(server) {
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      resolve(server.address().port);
    });
  });
}

function close(server) {
  return new Promise((resolve) => server.close(resolve));
}

test('tcpCheck succeeds against a listening server', async () => {
  const server = net.createServer((socket) => socket.end());
  const port = await listen(server);

  const result = await tcpCheck({ host: '127.0.0.1', port, timeoutMs: 1000 });
  await close(server);

  assert.equal(result.ok, true);
  assert.match(result.detail, /TCP connection established/);
  assert.ok(result.latencyMs >= 0);
});

test('tcpCheck fails against a closed port', async () => {
  const server = net.createServer();
  const port = await listen(server);
  await close(server);

  const result = await tcpCheck({ host: '127.0.0.1', port, timeoutMs: 1000 });

  assert.equal(result.ok, false);
  assert.ok(result.detail.length > 0);
});

test('tcpCheck reports a timeout when nothing answers', async () => {
  // 203.0.113.0/24 is TEST-NET-3 and should not complete a connection.
  const result = await tcpCheck({ host: '203.0.113.1', port: 9, timeoutMs: 150 });
  assert.equal(result.ok, false);
});

test('dnsCheck resolves localhost', async () => {
  const result = await dnsCheck({ host: 'localhost', timeoutMs: 1000 });

  assert.equal(result.ok, true);
  assert.match(result.detail, /127\.0\.0\.1|::1/);
});

test('httpCheck treats 2xx as healthy', async () => {
  const server = http.createServer((_request, response) => {
    response.writeHead(204);
    response.end();
  });
  const port = await listen(server);

  const result = await httpCheck({ url: `http://127.0.0.1:${port}`, timeoutMs: 1000 });
  await close(server);

  assert.equal(result.ok, true);
  assert.match(result.detail, /HTTP 204/);
});

test('httpCheck treats 5xx as unhealthy', async () => {
  const server = http.createServer((_request, response) => {
    response.writeHead(503);
    response.end('unavailable');
  });
  const port = await listen(server);

  const result = await httpCheck({ url: `http://127.0.0.1:${port}`, timeoutMs: 1000 });
  await close(server);

  assert.equal(result.ok, false);
  assert.match(result.detail, /HTTP 503/);
});

test('describeTarget formats each target type', () => {
  assert.equal(describeTarget({ type: 'http', url: 'https://example.com' }), 'https://example.com');
  assert.equal(describeTarget({ type: 'dns', host: 'example.com' }), 'example.com');
  assert.equal(describeTarget({ type: 'tcp', host: '10.0.0.1', port: 22 }), '10.0.0.1:22');
});

test('checkTarget normalises results', async () => {
  const result = await checkTarget({ name: 'loopback', type: 'dns', host: 'localhost', timeoutMs: 1000 });

  assert.equal(result.name, 'loopback');
  assert.equal(result.kind, 'dns');
  assert.equal(result.target, 'localhost');
  assert.equal(typeof result.checkedAt, 'string');
  assert.equal(typeof result.ok, 'boolean');
});
