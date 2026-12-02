#!/usr/bin/env node
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { runChecks } from './checks.js';

export async function loadTargets(configPath) {
  const config = JSON.parse(await readFile(configPath, 'utf8'));

  if (!Array.isArray(config.targets) || config.targets.length === 0) {
    throw new Error(`No targets found in ${configPath}`);
  }

  return config.targets;
}

function sendJson(response, statusCode, body) {
  const payload = JSON.stringify(body, null, 2);
  response.writeHead(statusCode, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store'
  });
  response.end(payload);
}

function sendHtml(response, body) {
  response.writeHead(200, {
    'content-type': 'text/html; charset=utf-8',
    'cache-control': 'no-store'
  });
  response.end(body);
}

export function dashboardPage() {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Network Monitor</title>
  <style>
    :root { color-scheme: dark; --bg:#0b1220; --panel:#111c30; --line:#1f2f4a; --text:#e8eef8; --muted:#8fa3bf; --pass:#22c55e; --fail:#ef4444; }
    * { box-sizing: border-box; }
    body { margin:0; font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif; background:var(--bg); color:var(--text); }
    main { max-width: 1100px; margin:0 auto; padding:40px 20px 60px; }
    header { display:flex; flex-wrap:wrap; gap:12px; justify-content:space-between; align-items:baseline; margin-bottom:24px; }
    h1 { margin:0; font-size:1.9rem; letter-spacing:-.02em; }
    .muted { color:var(--muted); }
    .summary { font-variant-numeric: tabular-nums; }
    .grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(240px,1fr)); gap:16px; }
    .card { background:var(--panel); border:1px solid var(--line); border-radius:14px; padding:18px; border-top:4px solid var(--muted); }
    .card.pass { border-top-color:var(--pass); }
    .card.fail { border-top-color:var(--fail); }
    .card-top { display:flex; justify-content:space-between; align-items:center; }
    .badge { font-size:.72rem; font-weight:700; letter-spacing:.08em; padding:4px 8px; border-radius:999px; background:#1c2a42; }
    .pass .badge { color:var(--pass); }
    .fail .badge { color:var(--fail); }
    h2 { font-size:1.05rem; margin:14px 0 4px; }
    p { margin:4px 0; line-height:1.45; }
    .detail { font-size:.92rem; }
    .error { color:var(--fail); }
    footer { margin-top:28px; color:var(--muted); font-size:.85rem; }
  </style>
</head>
<body>
  <main>
    <header>
      <div>
        <h1>Network Monitor</h1>
        <p class="muted" id="updated">Loading…</p>
      </div>
      <strong class="summary" id="summary">—</strong>
    </header>
    <p class="error" id="error" hidden></p>
    <section class="grid" id="cards"></section>
    <footer>Auto-refreshes every 15 seconds · js-network-monitor · Cole Scott</footer>
  </main>
  <script>
    const cards = document.querySelector('#cards');
    const summary = document.querySelector('#summary');
    const updated = document.querySelector('#updated');
    const errorBox = document.querySelector('#error');

    function escapeHtml(value) {
      return String(value ?? '')
        .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
    }

    function render(data) {
      summary.textContent = data.summary.passed + '/' + data.summary.total + ' checks passed';
      updated.textContent = 'Generated ' + new Date(data.generatedAt).toLocaleString();
      cards.innerHTML = data.results.map((result) => \`
        <article class="card \${result.ok ? 'pass' : 'fail'}">
          <div class="card-top">
            <span class="badge">\${result.ok ? 'PASS' : 'FAIL'}</span>
            <span class="muted">\${escapeHtml(result.latencyMs)} ms</span>
          </div>
          <h2>\${escapeHtml(result.name)}</h2>
          <p class="muted">\${escapeHtml(result.target)}</p>
          <p class="detail">\${escapeHtml(result.detail)}</p>
          <p class="muted">\${escapeHtml(result.kind.toUpperCase())}</p>
        </article>\`).join('');
    }

    async function refresh() {
      try {
        errorBox.hidden = true;
        const response = await fetch('/api/status', { cache: 'no-store' });
        if (!response.ok) throw new Error('HTTP ' + response.status);
        render(await response.json());
      } catch (error) {
        errorBox.hidden = false;
        errorBox.textContent = 'Could not refresh status: ' + error.message;
      }
    }

    refresh();
    setInterval(refresh, 15000);
  </script>
</body>
</html>`;
}

export function createMonitorServer({ configPath = 'targets.json', run = runChecks } = {}) {
  return http.createServer(async (request, response) => {
    const url = new URL(request.url ?? '/', 'http://localhost');

    if (request.method !== 'GET') {
      return sendJson(response, 405, { message: 'Method not allowed.' });
    }

    if (url.pathname === '/health') {
      return sendJson(response, 200, { status: 'ok', utc: new Date().toISOString() });
    }

    if (url.pathname === '/api/status') {
      try {
        const targets = await loadTargets(configPath);
        const results = await run(targets);
        return sendJson(response, 200, {
          generatedAt: new Date().toISOString(),
          summary: {
            total: results.length,
            passed: results.filter((result) => result.ok).length,
            failed: results.filter((result) => !result.ok).length
          },
          results
        });
      } catch (error) {
        return sendJson(response, 500, { message: error.message });
      }
    }

    if (url.pathname === '/') {
      return sendHtml(response, dashboardPage());
    }

    return sendJson(response, 404, { message: 'Not found.' });
  });
}

const invokedDirectly =
  process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (invokedDirectly) {
  const port = Number(process.env.PORT ?? 8080);
  const configPath = process.env.TARGETS ?? 'targets.json';
  const server = createMonitorServer({ configPath });

  server.listen(port, () => {
    console.log(`Network monitor dashboard: http://localhost:${port}`);
    console.log(`JSON status endpoint:      http://localhost:${port}/api/status`);
    console.log(`Config:                    ${resolve(configPath)}`);
  });
}
