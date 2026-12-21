// Numbers as the page writes them.

import { clamp } from './base.js';

export function fmtMs(ms) {
  const r = Math.round(Number(ms) || 0);
  if (r < 1000) return r + 'ms';
  if (r < 10000) return (r / 1000).toFixed(2) + 's';
  return (r / 1000).toFixed(1) + 's';
}

function eqLogThrough(v, lo, mid, hi, d) {
  return v <= d ? lo * Math.pow(mid / lo, v / d) : mid * Math.pow(hi / mid, (v - d) / (127 - d));
}

function fmtEqHz(hz) {
  return hz >= 1000 ? (hz >= 9950 ? Math.round(hz / 1000) + 'k' : (hz / 1000).toFixed(1) + 'k') : Math.round(hz) + 'Hz';
}

export function formatInfoSliderVal(v, fmt, unit) {
  if (fmt === 'time') {
    return fmtMs(v);
  }
  if (fmt === 'pan') {
    const r = Math.round(v);
    return r === 0 ? 'C' : (r < 0 ? 'L' + Math.abs(r) : 'R' + r);
  }
  if (fmt === 'eq_db') {
    const db = Math.round(((v >= 64 ? (v - 64) / 63 : (v - 64) / 64) * 15) * 10) / 10;
    return (db > 0 ? '+' : '') + db + 'dB';
  }
  if (fmt === 'eq_cut') {
    return v <= 0.5 ? 'OFF' : fmtEqHz(eqLogThrough(clamp(v, 0, 127), 20, 100, 500, 64));
  }
  if (fmt === 'eq_lo_hz') {
    return fmtEqHz(eqLogThrough(clamp(v, 0, 127), 20, 100, 500, 64));
  }
  if (fmt === 'eq_mid_hz') {
    return fmtEqHz(eqLogThrough(clamp(v, 0, 127), 200, 1000, 8000, 55));
  }
  if (fmt === 'eq_hi_hz') {
    return fmtEqHz(eqLogThrough(clamp(v, 0, 127), 1500, 8000, 16000, 90));
  }
  if (fmt === 'eq_q') {
    return 'Q' + eqLogThrough(clamp(v, 0, 127), 0.3, 1, 6, 51).toFixed(1);
  }
  if (fmt === 'pct127') {
    return Math.round(clamp(v, 0, 127) / 127 * 100) + '%';
  }
  if (fmt === 'dx7alg') {
    const algs = ['ALG 5 E.PNO', 'ALG 1 BRASS', 'ALG 16 BELL', 'ALG 18 LEAD', 'ALG 22 CLAV', 'ALG 32 ORGAN'];
    return algs[clamp(Math.round((clamp(v, 0, 127) / 127) * 5), 0, 5)];
  }
  if (fmt === 'dx7alg100') {
    const algs = ['ALG 5 E.PNO', 'ALG 1 BRASS', 'ALG 16 BELL', 'ALG 18 LEAD', 'ALG 22 CLAV', 'ALG 32 ORGAN'];
    return algs[clamp(Math.round((clamp(v, 0, 100) / 100) * 5), 0, 5)];
  }
  const clean = Math.abs(v - Math.round(v)) < 1e-6 ? String(Math.round(v)) : String(Math.round(v * 10) / 10);
  return clean + (unit || '');
}
