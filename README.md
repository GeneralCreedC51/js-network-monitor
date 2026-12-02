# Network Monitor (JavaScript / Node.js)

A dependency-free network health monitor that checks **TCP ports**, **DNS resolution**, and **HTTP endpoints**, then reports results to the terminal, JSON, HTML, or a live dashboard.

> **Author:** Cole Scott

## Why this project exists

Monitoring is a core network administration task. This project demonstrates asynchronous JavaScript, `net`/`dns`/`fetch` APIs, clean module boundaries, testable I/O, and operational reporting — without pulling in a framework.

## Features

- Concurrent TCP, DNS, and HTTP checks
- Per-check timeout and latency measurement
- CLI with JSON and HTML report generation
- Built-in dashboard at `/` with 15-second auto-refresh
- JSON API at `/api/status` and health probe at `/health`
- 18 tests using Node's built-in test runner (no test dependencies)
- No runtime npm dependencies

## Tech stack

- Node.js 20+ (developed on Node 26)
- ES modules
- `node:net`, `node:dns`, `node:http`, global `fetch`
- `node:test` + `node:assert`

## Project layout

```
src/
  checks.js    TCP, DNS, and HTTP checks
  report.js    Terminal, JSON, and HTML report rendering
  cli.js       Command-line interface
  server.js    Dashboard + JSON API
targets.json   Example targets
test/          Unit and integration tests
```

## Run the CLI

No install step is required.

```bash
node src/cli.js
```

Write reports too:

```bash
node src/cli.js --config targets.json --json report.json --html report.html
```

Example output:

```
STATUS  NAME                     TARGET              KIND  LATENCY  DETAIL
------  -----------------------  ------------------  ----  -------  ------------------------------
PASS    Local DNS resolver       localhost           dns   2 ms     127.0.0.1 (IPv4)
PASS    Example HTTPS            https://example.com http  341 ms   HTTP 200 OK
PASS    Cloudflare DNS (TCP 53)  1.1.1.1:53          tcp   24 ms    TCP connection established

3/3 checks passed
```

Exit codes: `0` when every check passes, `1` when any check fails, `2` on configuration or runtime errors — suitable for CI or cron.

## Run the dashboard

```bash
npm start
```

Open <http://localhost:8080>. Change the port with `PORT=9090` and the config with `TARGETS=lab.json`.

## Configure targets

```json
{
  "targets": [
    { "name": "Local DNS", "type": "dns", "host": "localhost", "timeoutMs": 1500 },
    { "name": "Example HTTPS", "type": "http", "url": "https://example.com", "timeoutMs": 3000 },
    { "name": "SSH on core router", "type": "tcp", "host": "10.0.0.1", "port": 22, "timeoutMs": 1500 }
  ]
}
```

## Run the tests

```bash
npm test
```

Expected result:

```
tests 18
pass 18
fail 0
```

## Design notes

- **Failures are data, not exceptions.** Each check returns `{ ok, latencyMs, detail }`, so one unreachable target never aborts the run.
- **Dependency injection at the edges.** `createMonitorServer({ run })` accepts a check function, which keeps the HTTP tests fast and deterministic.
- **No framework, no lock-in.** The dashboard and API use `node:http`, and the client is plain JavaScript.
- **HTML escaping.** Report output escapes every dynamic value to avoid injecting markup into reports.

## Possible next steps

- Persist historical results and chart uptime trends
- Add UDP, ICMP, and TLS certificate-expiry checks
- Add Slack/Teams/webhook alerting
- Add a Prometheus `/metrics` endpoint
- Package as a container image

---

**Cole Scott**
