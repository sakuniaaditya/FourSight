import { config } from '../config/env.js';

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40, silent: 100 };
const threshold = LEVELS[config.LOG_LEVEL] ?? 20;

// Keys that must never reach logs.
const REDACT = /pass(word)?|secret|token|authorization|cookie|apikey/i;

function redact(value, depth = 0) {
  if (depth > 4 || value === null || typeof value !== 'object') return value;
  if (value instanceof Error) return { name: value.name, message: value.message, stack: value.stack };
  if (Array.isArray(value)) return value.map((v) => redact(v, depth + 1));
  return Object.fromEntries(
    Object.entries(value).map(([k, v]) => [k, REDACT.test(k) ? '[REDACTED]' : redact(v, depth + 1)]),
  );
}

function write(level, msg, meta) {
  if (LEVELS[level] < threshold) return;
  const line = JSON.stringify({ ts: new Date().toISOString(), level, msg, ...redact(meta || {}) });
  (level === 'error' || level === 'warn' ? process.stderr : process.stdout).write(line + '\n');
}

function make(bound = {}) {
  return {
    debug: (msg, meta) => write('debug', msg, { ...bound, ...meta }),
    info: (msg, meta) => write('info', msg, { ...bound, ...meta }),
    warn: (msg, meta) => write('warn', msg, { ...bound, ...meta }),
    error: (msg, meta) => write('error', msg, { ...bound, ...meta }),
    child: (extra) => make({ ...bound, ...extra }),
  };
}

export const logger = make({ service: 'handover-vault-api' });
