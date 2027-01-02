// The sound thread reports up to a second later. Keep a little history so
// what was done after a click doesn't get the blame for it.
(function (root) {
'use strict';
const F = root.S88Faults;
const list = [], waiting = [];
const round = x => Math.round(x * 1000) / 1000;
const now = () => root.performance.now();
const release = F?.build() || 'not built', browser = F?.browser() || '';
function history() {
  const times = new Float64Array(256), values = new Array(256);
  let n = 0;
  return {
    mark(value = '') {
      times[n & 255] = now();
      values[n++ & 255] = value;
    },
    before(ms) {
      for (let i = n - 1; i >= Math.max(0, n - 256); --i) {
        const at = times[i & 255];
        if (at <= ms) return { ago: round((ms - at) / 1000), value: values[i & 255] };
      }
      return { ago: null, value: '' };
    },
  };
}
const press = history(), scroll = history(), song = history(), commands = history();
const view = history(), size = history();
const on = (type, fn) => root.addEventListener(type, fn, { passive: true, capture: true });
for (const type of ['pointerdown', 'keydown']) on(type, () => press.mark());
for (const type of ['wheel', 'scroll']) on(type, () => scroll.mark());
root.S88Doc?.listeners.push((why, ops, recorded, more) => {
  if (!more?.played && !more?.look) song.mark();
});
let hash = '';
function moved() {
  hash = root.location.hash;
  view.mark(F?.address() || '#');
}
const resized = () => size.mark([root.innerWidth, root.innerHeight]
  .map(v => Math.round(v * (root.devicePixelRatio || 1))).join('x'));
on('hashchange', moved); moved();
on('resize', resized); resized();

// The worklet may use Date.now or have its own time origin. The quickest
// delivery gives the offset. Due is when the first request for a turn left.
// A busy page can hold up either that request or the reply.
const due = new Float64Array(128), got = new Float64Array(128), bars = new Float64Array(128);
let offset = Infinity, n = 0, printed = -Infinity;
function reset() { n = 0; offset = Infinity; }
function status(at, d, bar) {
  if (!Number.isFinite(d.now)) return;
  if (root.location.hash !== hash) moved(); // pushState and replaceState
  offset = Math.min(offset, at - d.now);
  due[n & 127] = d.due + offset;
  got[n & 127] = at;
  bars[n++ & 127] = bar;
  const batch = d.glitches;
  if (!batch) return;
  for (const g of batch.items) {
    const ms = Math.round(Math.max(0, g.wall + offset));
    let stall = 0, where = null;
    for (let i = Math.max(0, n - 128); i < n; ++i) {
      const j = i & 127;
      if (due[j] > ms) break;
      where = bars[j];
      if (got[j] >= ms - 1000) stall = Math.max(stall, Math.min(ms, got[j]) - due[j]);
    }
    const cmd = commands.before(ms), since = scroll.before(ms).ago;
    const row = {
      ms, time: new Date(Date.now() - (now() - ms)).toISOString(), release, browser,
      kind: g.kind, count: g.count, amount: round(g.amount), blocks: g.blocks,
      call: g.call, callMs: round(g.callMs), bar: Number.isFinite(where) ? where : null,
      view: view.before(ms).value, size: size.before(ms).value,
      press: press.before(ms).ago, scroll: since, scrolling: since !== null && since < .2,
      command: cmd.value, commandAgo: cmd.ago, songAgo: song.before(ms).ago,
      stall: Math.round(stall), avg: round(batch.avg), peak: round(batch.peak),
      heap: root.performance.memory?.usedJSHeapSize ?? null,
    };
    list.push(row);
    if (kept !== false) waiting.push(row);
  }
  list.sort((a, b) => a.ms - b.ms);
  if (list.length > 200) list.splice(0, list.length - 200);
  if (waiting.length > 200) waiting.splice(0, waiting.length - 200);
  if (at - printed >= 10000) {
    printed = at;
    root.console.info('STELLATE  audio  ' + line(list.at(-1)));
  }
  schedule();
}

/** does the server that gave the page keep the log (tools/audio-log/store.mjs)? It says so with whatever it gives. null: not asked yet.
 * Nothing is sent anywhere else
 * @type {boolean | null} */
let kept = null;
let timer = 0;
const local = () => /^https?:$/.test(root.location.protocol || '') && !root.__S88_APP__;
async function ask() {
  kept = false;
  if (local()) try { kept = !!(await root.fetch(root.location.pathname, { method: 'HEAD', cache: 'no-store' })).headers.get('x-stellate-log'); } catch { /* (the server has gone away) */ }
  if (!kept) waiting.length = 0;
}
function schedule() {
  if (kept === false || timer || !waiting.length) return;
  timer = root.setTimeout(async () => {
    if (kept === null) await ask();
    timer = 0;
    if (!kept || !waiting.length) return;
    root.fetch('/audio-log', {
      method: 'POST', mode: 'same-origin', redirect: 'error',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(waiting.splice(0)),
    }).catch(() => {});
  }, 10000);
}

function line(r) {
  const age = s => s ?? '-';
  const detail = r.kind === 'jump' ? r.amount : r.amount + 'ms';
  return [r.time.slice(11, 23), r.ms, r.kind, r.count, detail, r.blocks || '-',
    r.call ? r.call + '/' + r.callMs : '-', age(r.bar), r.view, age(r.press),
    age(r.scroll) + (r.scrolling ? '*' : ''), r.command || '-', age(r.commandAgo),
    age(r.songAgo), r.stall, r.size, r.avg + '/' + r.peak, age(r.heap)].join(' ');
}
function text() {
  if (!list.length) return '';
  const totals = {}, minutes = {};
  for (const r of list) {
    const m = Math.floor(r.ms / 60000);
    totals[r.kind] = (totals[r.kind] || 0) + r.count;
    minutes[m] = (minutes[m] || 0) + r.count;
  }
  const show = o => Object.entries(o).map(([k, v]) => k + '=' + v).join(' ');
  return ['Audio  ' + release + '  ' + browser + '  ' + list[0].time.slice(0, 10),
    'By kind  ' + show(totals), 'By page minute  ' + show(minutes),
    'UTC ageMs kind count worst blocks call/ms bar view pressS scrollS* command agoS songS stallMs px avg/peakMs heapB',
    ...list.map(line)].join('\n');
}
/** the sound's clock stood still, though the browser said that it ran (ui/web-backend.js, attend) */
function stood(state) {
  const ms = Math.round(now()), cmd = commands.before(ms);
  const row = { ms, time: new Date().toISOString(), release, browser, kind: 'stood', count: 1, amount: 0, view: view.before(ms).value, size: size.before(ms).value,
    press: press.before(ms).ago, scroll: scroll.before(ms).ago, command: cmd.value, commandAgo: cmd.ago, call: state };
  list.push(row);
  if (kept !== false) waiting.push(row);
  schedule();
}
root.S88Glitches = { list, text, reset, stood, status, command: id => commands.mark(id) };
if (F) F.onCommand = root.S88Glitches.command;
if (root.S88Web) root.S88Web.glitches = root.S88Glitches;
})(globalThis);
