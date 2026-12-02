import net from 'node:net';
import dns from 'node:dns/promises';
import { performance } from 'node:perf_hooks';

const DEFAULT_TIMEOUT_MS = 2000;

/**
 * Open a TCP connection and measure how long the handshake takes.
 * Resolves instead of rejecting so one bad target cannot fail a whole run.
 */
export function tcpCheck({ host, port, timeoutMs = DEFAULT_TIMEOUT_MS }) {
  return new Promise((resolve) => {
    const started = performance.now();
    let settled = false;
    let timer;

    const finish = (ok, detail) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      socket.destroy();
      resolve({
        ok,
        latencyMs: Math.round(performance.now() - started),
        detail
      });
    };

    const socket = net.createConnection({ host, port });
    timer = setTimeout(
      () => finish(false, `Timed out after ${timeoutMs} ms`),
      timeoutMs
    );

    socket.once('connect', () => finish(true, 'TCP connection established'));
    socket.once('error', (error) => finish(false, error.code ?? error.message));
  });
}

/** Resolve a hostname and report the returned addresses. */
export async function dnsCheck({ host, timeoutMs = DEFAULT_TIMEOUT_MS }) {
  const started = performance.now();
  let timer;

  try {
    const records = await Promise.race([
      dns.lookup(host, { all: true }),
      new Promise((_, reject) => {
        timer = setTimeout(
          () => reject(new Error(`DNS lookup timed out after ${timeoutMs} ms`)),
          timeoutMs
        );
      })
    ]);

    return {
      ok: records.length > 0,
      latencyMs: Math.round(performance.now() - started),
      detail: records.map((record) => `${record.address} (IPv${record.family})`).join(', ')
    };
  } catch (error) {
    return {
      ok: false,
      latencyMs: Math.round(performance.now() - started),
      detail: error.code ?? error.message
    };
  } finally {
    clearTimeout(timer);
  }
}

/** Perform an HTTP GET and treat 2xx/3xx as healthy. */
export async function httpCheck({ url, timeoutMs = DEFAULT_TIMEOUT_MS }) {
  const started = performance.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: { 'user-agent': 'js-network-monitor/1.0' }
    });

    return {
      ok: response.status >= 200 && response.status < 400,
      latencyMs: Math.round(performance.now() - started),
      detail: `HTTP ${response.status} ${response.statusText}`.trim()
    };
  } catch (error) {
    const detail =
      error.name === 'AbortError' ? `Timed out after ${timeoutMs} ms` : error.message;
    return {
      ok: false,
      latencyMs: Math.round(performance.now() - started),
      detail
    };
  } finally {
    clearTimeout(timer);
  }
}

export function describeTarget(target) {
  if (target.type === 'http') return target.url;
  if (target.type === 'dns') return target.host;
  return `${target.host}:${target.port}`;
}

/** Run the correct check for one target and normalise the result shape. */
export async function checkTarget(target) {
  const kind = target.type ?? 'tcp';
  const checkedAt = new Date().toISOString();
  const base = {
    name: target.name ?? describeTarget(target),
    target: describeTarget(target),
    checkedAt
  };

  if (kind === 'dns') {
    return { ...base, kind, ...(await dnsCheck(target)) };
  }

  if (kind === 'http') {
    return { ...base, kind, ...(await httpCheck(target)) };
  }

  return { ...base, kind: 'tcp', ...(await tcpCheck(target)) };
}

/** Run every target concurrently and preserve config order in the output. */
export async function runChecks(targets) {
  return Promise.all(targets.map((target) => checkTarget(target)));
}
