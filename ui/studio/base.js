// What every Studio module stands on: the engine's model and the document (made by the scripts before this one),
// and small helpers.

export const M = window.S88;
export const O = window.S88Ops;
export const E = window.S88Edits;
export const Doc = window.S88Doc;
export const H = window.S88Chords;
export const SPL = window.S88SplBridge;

export const SVG_NS = 'http://www.w3.org/2000/svg';
export const BAR_W = 112;
export const STEP_W = 34;
export const mod = (a, n) => ((a % n) + n) % n;
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export const appEl = document.getElementById('app');

export const song = () => M.song;
export const isPlaying = () => !!(M.transport && M.transport.playing);
export const clone = x => JSON.parse(JSON.stringify(x));

const TRACK_COLS = ['#ff6633', '#ffbb22', '#99dd44', '#33ccbb', '#55aaff', '#8877ff', '#cc66ee', '#ff77bb'];
export function trackCol(ti) { return TRACK_COLS[((ti | 0) % 8 + 8) % 8]; }

export function escHtml(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

let s88ToastTimer = null;

export function showToast(msg) {
  let el = document.getElementById('s88-toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 's88-toast';
    el.className = 's88-toast';
    document.body.appendChild(el);
  }
  el.textContent = String(msg || '');
  el.style.display = 'block';
  el.classList.add('show');
  if (s88ToastTimer) clearTimeout(s88ToastTimer);
  s88ToastTimer = setTimeout(() => { el.classList.remove('show'); el.style.display = 'none'; }, 3200);
}
