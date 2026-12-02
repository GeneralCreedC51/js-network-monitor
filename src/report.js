const MAX_DETAIL_WIDTH = 48;

function truncate(value, width = MAX_DETAIL_WIDTH) {
  const text = String(value ?? '');
  return text.length > width ? `${text.slice(0, width - 1)}…` : text;
}

export function renderTable(results) {
  const headers = ['STATUS', 'NAME', 'TARGET', 'KIND', 'LATENCY', 'DETAIL'];
  const rows = results.map((result) => [
    result.ok ? 'PASS' : 'FAIL',
    result.name,
    result.target,
    result.kind,
    `${result.latencyMs} ms`,
    truncate(result.detail)
  ]);

  const widths = headers.map((header, index) =>
    Math.max(header.length, ...rows.map((row) => String(row[index]).length))
  );

  const formatRow = (row) =>
    row.map((cell, index) => String(cell).padEnd(widths[index])).join('  ');

  const separator = widths.map((width) => '-'.repeat(width)).join('  ');
  const passed = results.filter((result) => result.ok).length;

  return [
    formatRow(headers),
    separator,
    ...rows.map(formatRow),
    '',
    `${passed}/${results.length} checks passed`
  ].join('\n');
}

export function toJsonReport(results) {
  return JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      summary: {
        total: results.length,
        passed: results.filter((result) => result.ok).length,
        failed: results.filter((result) => !result.ok).length
      },
      results
    },
    null,
    2
  );
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function renderHtml(results, generatedAt = new Date()) {
  const passed = results.filter((result) => result.ok).length;
  const cards = results
    .map(
      (result) => `
      <article class="card ${result.ok ? 'pass' : 'fail'}">
        <div class="card-top">
          <span class="badge">${result.ok ? 'PASS' : 'FAIL'}</span>
          <span class="latency">${escapeHtml(result.latencyMs)} ms</span>
        </div>
        <h2>${escapeHtml(result.name)}</h2>
        <p class="target">${escapeHtml(result.target)}</p>
        <p class="detail">${escapeHtml(result.detail)}</p>
        <p class="kind">${escapeHtml(result.kind.toUpperCase())}</p>
      </article>`
    )
    .join('\n');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Network Monitor Report</title>
  <style>
    :root { color-scheme: dark; --bg:#0b1220; --panel:#111c30; --text:#e8eef8; --muted:#8fa3bf; --pass:#22c55e; --fail:#ef4444; }
    * { box-sizing: border-box; }
    body { margin:0; font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif; background:var(--bg); color:var(--text); }
    main { max-width: 1100px; margin: 0 auto; padding: 40px 20px 60px; }
    header { display:flex; flex-wrap:wrap; gap:12px; align-items:baseline; justify-content:space-between; margin-bottom: 24px; }
    h1 { margin:0; font-size: 1.9rem; letter-spacing:-0.02em; }
    .meta, .kind, .target { color: var(--muted); }
    .summary { font-variant-numeric: tabular-nums; }
    .grid { display:grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 16px; }
    .card { background:var(--panel); border:1px solid #1f2f4a; border-radius:14px; padding:18px; border-top:4px solid var(--muted); }
    .card.pass { border-top-color: var(--pass); }
    .card.fail { border-top-color: var(--fail); }
    .card-top { display:flex; justify-content:space-between; align-items:center; }
    .badge { font-size:.72rem; font-weight:700; letter-spacing:.08em; padding:4px 8px; border-radius:999px; background:#1c2a42; }
    .pass .badge { color: var(--pass); }
    .fail .badge { color: var(--fail); }
    h2 { font-size: 1.05rem; margin: 14px 0 4px; }
    p { margin: 4px 0; line-height:1.45; }
    .detail { font-size:.92rem; }
    footer { margin-top: 28px; color: var(--muted); font-size: .85rem; }
  </style>
</head>
<body>
  <main>
    <header>
      <div>
        <h1>Network Monitor</h1>
        <p class="meta">Generated ${escapeHtml(generatedAt.toISOString())}</p>
      </div>
      <strong class="summary">${passed}/${results.length} checks passed</strong>
    </header>
    <section class="grid">
      ${cards}
    </section>
    <footer>js-network-monitor · Cole Scott</footer>
  </main>
</body>
</html>`;
}
