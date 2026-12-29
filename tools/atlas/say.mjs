// Tiny, fast CLI and tool-hook reporter for the live atlas (docs/ZUI.md §9).
// Usage:
//   node tools/atlas/say.mjs edit src/app.js --who worker-1 --what "the pinch" --lines 40-90
//   node tools/atlas/say.mjs --print-hook
//   <hook-json> | node tools/atlas/say.mjs --hook
// Uses raw node:net instead of node:http to save ~20 ms of startup latency so it always stays
// well under 60 ms, exits 0 always, and is silent when no server is running.
// MIT
import net from 'node:net';
import path from 'node:path';

/** @template T @typedef {import('../../ui/lib/atlas/peers.js').Raw<T>} Raw */
/** What a thing is called: a node of the atlas, or a file. @typedef {{ id: string, file?: undefined } | { file: string, id?: undefined }} Target */
/** What is sent to the atlas. @typedef {Target & { who: string, kind: 'agent' | 'person', verb: string, what: string, from?: number, to?: number,
 *   branch?: string }} Report */
/** @typedef {{ ok: boolean, status: number }} Answer */
/** The way `http.request` sends something. @typedef {(options: import('node:http').RequestOptions,
 *   onAnswer: (res: import('node:http').IncomingMessage) => void) => import('node:http').ClientRequest} Send */
/** @typedef {{ url?: string | undefined, token?: string | undefined, timeoutMs?: number | undefined, request?: Send | undefined }} SendOptions */
/** What a tool hook is given, as far as this looks. @typedef {Raw<{ hook_event_name: string, event: string, cwd: string, tool_name: string,
 *   tool_input: ToolInput, tool_response: object, session_id: string, agent_name: string, agent_id: string, subagent_id: string,
 *   error: string }>} HookEvent */
/** @typedef {{ command: string, file_path: string, path: string, notebook_path: string, target_file: string, offset: number, limit: number }} ToolInput */

const VERBS = new Set(['read', 'edit', 'test', 'run', 'wait', 'done', 'failed']);
const DEFAULT_PORT = 8097;
const DEFAULT_TIMEOUT_MS = 25;
const MAX_STDIN_BYTES = 32 * 1024;

/** @param {unknown} v @returns {v is number} */
const isWhole = v => typeof v === 'number' && Number.isInteger(v) && v >= 0;
/** @param {unknown} v @returns {v is HookEvent} */
const isHookEvent = v => !!v && typeof v === 'object';
/** @param {unknown} v @returns {v is Raw<ToolInput>} */
const isToolInput = v => !!v && typeof v === 'object';
/** @param {unknown} v @returns {v is Raw<{ is_error: boolean, isError: boolean }>} */
const isToolResponse = v => !!v && typeof v === 'object';

function defaultBaseUrl() {
  const url = process.env['ATLAS_URL'];
  if (url) return url.replace(/\/+$/, '');
  const port = parseInt(process.env['ATLAS_PORT'] || '', 10) || DEFAULT_PORT;
  return `http://127.0.0.1:${port}/atlas`;
}

/** Normalize a file path or atlas node id into { id?, file? }. Never names a path outside cwd.
 * @param {unknown} rawTarget @param {string} [cwd] @returns {Target} */
export function resolveTarget(rawTarget, cwd = process.cwd()) {
  if (typeof rawTarget !== 'string' || !rawTarget.trim()) return { id: 'system' };
  const s = rawTarget.trim();
  if (/[\x00-\x1f\x7f]/.test(s)) return { id: 'system' };
  if (s === 'system' || /^(?:f|d|p|s|g|r):/.test(s)) return { id: s };
  const normInput = s.replace(/\\/g, '/');
  const resolved = path.resolve(cwd, normInput);
  const rel = path.relative(cwd, resolved);
  // Reject any absolute or relative path that escapes the repository working directory.
  if (!rel || rel === '.' || rel.startsWith('..') || path.isAbsolute(rel)) return { id: 'system' };
  const clean = rel.split(path.sep).join('/');
  if (clean.split('/').some(seg => seg === '..')) return { id: 'system' };
  return { file: clean };
}

/** Parse `--lines 40-90` or `--lines 40` into { from, to } (0-based integers). @param {string} raw @returns {{ from?: number, to?: number }} */
function parseLines(raw) {
  if (typeof raw !== 'string') return {};
  const m = /^(\d+)(?:\s*[-:,]\s*(\d+))?$/.exec(raw.trim());
  if (!m?.[1]) return {};
  const from = parseInt(m[1], 10);
  const to = m[2] !== undefined ? Math.max(from, parseInt(m[2], 10)) : from;
  return { from, to };
}

/** Parse CLI arguments without external dependencies. @param {string[]} argv */
export function parseArgs(argv) {
  /** @type {{ mode: 'cli' | 'hook' | 'print-hook', verb: string, target: string, who: string, what: string, from: number | undefined,
   *   to: number | undefined, branch: string, kind: 'agent' | 'person', url: string, token: string, timeoutMs: number }} */
  const out = {
    mode: 'cli',
    verb: '',
    target: '',
    who: process.env['ATLAS_WHO'] || '',
    what: '',
    from: undefined,
    to: undefined,
    branch: process.env['ATLAS_BRANCH'] || '',
    kind: 'agent',
    url: defaultBaseUrl(),
    token: process.env['ATLAS_TOKEN'] || '',
    timeoutMs: DEFAULT_TIMEOUT_MS,
  };
  /** @type {string[]} */
  const pos = [];
  for (let i = 0; i < argv.length; ++i) {
    const a = argv[i] ?? '';
    if (a === '--print-hook') { out.mode = 'print-hook'; continue; }
    if (a === '--hook') { out.mode = 'hook'; continue; }
    const eq = a.indexOf('=');
    const key = eq > 0 && a.startsWith('--') ? a.slice(0, eq) : a;
    let val = '';
    if (eq > 0 && a.startsWith('--')) {
      val = a.slice(eq + 1);
    } else if (a.startsWith('--')) {
      const next = argv[i + 1];
      if (next !== undefined) {
        val = next;
        ++i;
      }
    }
    if (key === '--who') out.who = val;
    else if (key === '--what') out.what = val;
    else if (key === '--lines') {
      const r = parseLines(val);
      out.from = r.from;
      out.to = r.to;
    } else if (key === '--branch') out.branch = val;
    else if (key === '--kind') out.kind = val === 'person' ? 'person' : 'agent';
    else if (key === '--url') out.url = String(val || '').replace(/\/+$/, '');
    else if (key === '--token') out.token = val;
    else if (key === '--timeout') {
      const n = parseInt(val, 10);
      if (Number.isFinite(n) && n >= 5 && n <= 5000) out.timeoutMs = n;
    } else if (!a.startsWith('--')) {
      pos.push(a);
    }
  }
  const [verb, target] = pos;
  if (verb !== undefined) out.verb = verb;
  if (target !== undefined) out.target = target;
  return out;
}

/**
 * Format ready-to-paste hook settings JSON for PreToolUse, PostToolUse, Stop, and SubagentStop.
 * Printed as plain text only; never writes or installs any config file.
 */
export function formatHookConfig(scriptPath = 'tools/atlas/say.mjs') {
  const cmd = `node ${scriptPath} --hook`;
  const entry = { hooks: [{ type: 'command', command: cmd }] };
  const cfg = {
    hooks: {
      PreToolUse: [{ matcher: 'Read|Edit|Write|MultiEdit|NotebookEdit|Grep|Glob|Bash', ...entry }],
      PostToolUse: [{ matcher: 'Read|Edit|Write|MultiEdit|NotebookEdit|Grep|Glob|Bash', ...entry }],
      Stop: [entry],
      SubagentStop: [entry],
    },
  };
  return JSON.stringify(cfg, null, 2) + '\n';
}

/** @param {string} toolName @param {Raw<ToolInput>} toolInput */
function verbForTool(toolName, toolInput) {
  const t = String(toolName || '').toLowerCase();
  if (t === 'edit' || t === 'write' || t === 'multiedit'
    || t === 'notebookedit' || t === 'patch') {
    return 'edit';
  }
  if (t === 'read' || t === 'grep' || t === 'glob' || t === 'ls' || t === 'view') return 'read';
  if (t === 'bash' || t === 'shell' || t === 'terminal') {
    const cmd = String(toolInput.command || '').toLowerCase();
    if (/\b(test|ctest|vitest|jest|pytest)\b/.test(cmd)) return 'test';
    return 'run';
  }
  return 'run';
}

/**
 * Convert a tool-hook stdin JSON object (PreToolUse, PostToolUse, Stop, SubagentStop)
 * into a Doing request payload. Never copies file body text from tool_input.
 * @param {unknown} hooked @param {{ who?: string, branch?: string, cwd?: string }} [opts] @returns {Report | null}
 */
export function parseHookEvent(hooked, opts = {}) {
  if (!isHookEvent(hooked)) return null;
  const payload = hooked;
  const ev = String(payload.hook_event_name || payload.event || '');
  const cwd = typeof payload.cwd === 'string' && payload.cwd ? payload.cwd : (opts.cwd || process.cwd());
  const toolName = String(payload.tool_name || '');
  const input = isToolInput(payload.tool_input) ? payload.tool_input : {};
  const filePath = input.file_path || input.path || input.notebook_path || input.target_file || '';

  const sessionTag = typeof payload.session_id === 'string' && payload.session_id
    ? 'agent-' + payload.session_id.slice(0, 8)
    : '';
  const rawWho = opts.who
    || payload.agent_name
    || payload.agent_id
    || payload.subagent_id
    || sessionTag
    || 'agent';

  let verb = 'run';
  let what = '';
  if (ev === 'PreToolUse') {
    verb = verbForTool(toolName, input);
    const label = filePath ? path.basename(String(filePath)) : '';
    what = label ? `${toolName} ${label}` : (toolName || 'tool');
  } else if (ev === 'PostToolUse') {
    const resp = isToolResponse(payload.tool_response) ? payload.tool_response : {};
    const errored = !!(payload.error || resp.is_error || resp.isError);
    verb = errored ? 'failed' : 'done';
    const label = filePath ? path.basename(String(filePath)) : '';
    what = label ? `${toolName} ${label}` : (toolName || 'tool');
  } else if (ev === 'Stop') {
    verb = 'done';
    what = 'stopped';
  } else if (ev === 'SubagentStop') {
    verb = 'done';
    what = 'subagent stopped';
  } else {
    return null;
  }

  const target = resolveTarget(String(filePath || ''), cwd);
  /** @type {Report} */
  const out = {
    who: String(rawWho).slice(0, 60),
    kind: 'agent',
    ...target,
    verb,
    what: what.slice(0, 120),
  };
  if (isWhole(input.offset)) {
    out.from = input.offset;
    out.to = isWhole(input.limit) && input.limit > 0 ? input.offset + input.limit - 1 : input.offset;
  }
  if (opts.branch) out.branch = opts.branch;
  return out;
}

/**
 * Send one Doing payload to POST <base>/doing over raw HTTP/1.1 with a strict timeout.
 * Resolves with { ok, status } and never throws.
 * @param {Report} payload @param {SendOptions} [opts] @returns {Promise<Answer>}
 */
export function sendDoing(payload, opts = {}) {
  const baseUrl = (opts.url || defaultBaseUrl()).replace(/\/+$/, '');
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  /** @type {URL} */
  let u;
  try { u = new URL(baseUrl + '/doing'); } catch { return Promise.resolve({ ok: false, status: 0 }); }
  if (u.protocol !== 'http:') return Promise.resolve({ ok: false, status: 0 });

  const body = Buffer.from(JSON.stringify(payload), 'utf8');
  const hostHeader = u.port ? `${u.hostname}:${u.port}` : u.hostname;
  const reqPath = u.pathname + u.search;

  // Optional injected HTTP request transport for sandboxed in-memory Duplex tests.
  const { request } = opts;
  if (typeof request === 'function') {
    /** @type {import('node:http').OutgoingHttpHeaders} */
    const headers = {
      Host: hostHeader,
      'Content-Type': 'application/json',
      'Content-Length': body.length,
      Connection: 'close',
    };
    if (opts.token) headers['Authorization'] = `Bearer ${opts.token}`;
    return new Promise(resolve => {
      let settled = false;
      const finish = (/** @type {Answer} */ val) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(val);
      };
      const req = request({
        hostname: u.hostname,
        port: u.port || 80,
        path: reqPath,
        method: 'POST',
        headers,
      }, res => {
        res.resume();
        res.on('end', () => {
          const code = res.statusCode || 0;
          finish({ ok: code >= 200 && code < 300, status: code });
        });
        res.on('error', () => finish({ ok: false, status: 0 }));
      });
      const timer = setTimeout(() => {
        try {
          req.destroy();
        } catch {
          // Ignore destroy failure.
        }
        finish({ ok: false, status: 0 });
      }, timeoutMs);
      timer.unref();
      req.on('error', () => finish({ ok: false, status: 0 }));
      req.end(body);
    });
  }

  // Raw TCP HTTP/1.1 avoids loading node:http (~20 ms faster startup).
  let head = [
    `POST ${reqPath} HTTP/1.1`,
    `Host: ${hostHeader}`,
    'Content-Type: application/json',
    `Content-Length: ${body.length}`,
    'Connection: close',
  ].join('\r\n') + '\r\n';
  if (opts.token) head += `Authorization: Bearer ${opts.token}\r\n`;
  head += '\r\n';
  const rawReq = Buffer.concat([Buffer.from(head, 'utf8'), body]);

  return new Promise(resolve => {
    let settled = false;
    let firstChunk = '';
    const sock = net.createConnection({ host: u.hostname, port: parseInt(u.port, 10) || 80 });
    const finish = (/** @type {Answer} */ val) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { sock.destroy(); } catch { /* ignore */ }
      resolve(val);
    };
    const timer = setTimeout(() => finish({ ok: false, status: 0 }), timeoutMs);
    timer.unref();
    sock.on('connect', () => { sock.end(rawReq); });
    sock.on('data', (/** @type {Buffer} */ chunk) => {
      if (firstChunk.length < 32) {
        firstChunk += chunk.toString('latin1', 0, 32);
        const m = /^HTTP\/1\.[01]\s+(\d{3})/.exec(firstChunk);
        if (m?.[1]) {
          const code = parseInt(m[1], 10);
          finish({ ok: code >= 200 && code < 300, status: code });
        }
      }
    });
    sock.on('end', () => finish({ ok: false, status: 0 }));
    sock.on('error', () => finish({ ok: false, status: 0 }));
  });
}

/** @returns {Promise<string>} */
function readStdinBounded(timeoutMs = 15) {
  return new Promise(resolve => {
    if (process.stdin.isTTY) return resolve('');
    /** @type {Buffer[]} */
    const chunks = [];
    let total = 0;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      process.stdin.pause();
      resolve(Buffer.concat(chunks).toString('utf8'));
    };
    const timer = setTimeout(finish, timeoutMs);
    timer.unref();
    process.stdin.on('data', (/** @type {Buffer} */ part) => {
      if (done) return;
      total += part.length;
      if (total > MAX_STDIN_BYTES) {
        chunks.push(part.subarray(0, Math.max(0, part.length - (total - MAX_STDIN_BYTES))));
        return finish();
      }
      chunks.push(part);
    });
    process.stdin.on('end', finish);
    process.stdin.on('error', finish);
    process.stdin.resume();
  });
}

/** Run say logic programmatically (used by CLI entry and tests). Always returns 0.
 * @param {string[]} argv @param {string} [stdinText]
 * @param {SendOptions & { cwd?: string, stdout?: { write(text: string): unknown }, scriptPath?: string }} [opts] */
export async function runSay(argv, stdinText = '', opts = {}) {
  try {
    const parsed = parseArgs(argv);
    const cwd = opts.cwd || process.cwd();
    const outStream = opts.stdout || process.stdout;
    if (parsed.mode === 'print-hook') {
      outStream.write(formatHookConfig(opts.scriptPath || 'tools/atlas/say.mjs'));
      return 0;
    }

    /** @type {Report | null} */
    let payload = null;
    if (parsed.mode === 'hook' || !parsed.verb) {
      if (!stdinText || !stdinText.trim()) return 0;
      /** @type {unknown} */
      let hookObj;
      try { hookObj = JSON.parse(stdinText); } catch { return 0; }
      payload = parseHookEvent(hookObj, { who: parsed.who, branch: parsed.branch, cwd });
    } else {
      if (!VERBS.has(parsed.verb)) return 0;
      const target = resolveTarget(parsed.target, cwd);
      payload = {
        who: parsed.who || 'agent',
        kind: parsed.kind,
        ...target,
        verb: parsed.verb,
        what: parsed.what,
      };
      if (parsed.from !== undefined) {
        payload.from = parsed.from;
        payload.to = parsed.to !== undefined ? parsed.to : parsed.from;
      }
      if (parsed.branch) payload.branch = parsed.branch;
    }

    if (!payload) return 0;
    await sendDoing(payload, {
      url: opts.url || parsed.url,
      token: opts.token || parsed.token,
      timeoutMs: opts.timeoutMs ?? parsed.timeoutMs,
      request: opts.request,
    });
  } catch {
    // Silent failure by design: never break or slow down the calling worker.
  }
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  process.exitCode = 0;
  try {
    const argv = process.argv.slice(2);
    const parsed = parseArgs(argv);
    const stdinText = (parsed.mode === 'hook' || (parsed.mode === 'cli' && !parsed.verb))
      ? await readStdinBounded(15)
      : '';
    await runSay(argv, stdinText);
  } catch {
    // Always exit 0 silently.
  }
}
