import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderTable, toJsonReport, renderHtml, escapeHtml } from '../src/report.js';
import { parseArgs } from '../src/cli.js';

const sample = [
  { name: 'Router', target: '10.0.0.1:22', kind: 'tcp', ok: true, latencyMs: 12, detail: 'TCP connection established' },
  { name: 'Bad HTTP', target: 'https://down.example', kind: 'http', ok: false, latencyMs: 900, detail: 'HTTP 503 Service Unavailable' }
];

test('renderTable includes status, names, and summary', () => {
  const output = renderTable(sample);

  assert.match(output, /PASS/);
  assert.match(output, /FAIL/);
  assert.match(output, /Router/);
  assert.match(output, /1\/2 checks passed/);
});

test('toJsonReport includes summary counts', () => {
  const report = JSON.parse(toJsonReport(sample));

  assert.equal(report.summary.total, 2);
  assert.equal(report.summary.passed, 1);
  assert.equal(report.summary.failed, 1);
  assert.equal(report.results.length, 2);
});

test('renderHtml emits one card per result', () => {
  const html = renderHtml(sample);

  assert.equal((html.match(/<article/g) ?? []).length, 2);
  assert.match(html, /1\/2 checks passed/);
  assert.match(html, /Cole Scott/);
});

test('escapeHtml neutralises markup', () => {
  assert.equal(escapeHtml('<script>alert("x")</script>'), '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;');
});

test('parseArgs handles config and output paths', () => {
  const options = parseArgs(['--config', 'lab.json', '--json', 'out.json', '--html', 'out.html']);

  assert.deepEqual(options, {
    config: 'lab.json',
    json: 'out.json',
    html: 'out.html',
    help: false
  });
});

test('parseArgs rejects unknown flags', () => {
  assert.throws(() => parseArgs(['--wat']), /Unknown argument/);
});
