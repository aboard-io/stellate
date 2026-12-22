// Looks at every page of the Studio at phone, tablet, desk and wide sizes and counts what a person would trip on: a page
// wider than the screen, text cut off, controls without a name, too small for a finger or not reached by the keyboard,
// and words too faint to read (WCAG 2.2 AA: 1.4.3, 1.4.10, 2.1.1, 2.5.8, 4.1.2). Canvas pages count only their HTML.
//   NODE_PATH=<node_modules with playwright> node tools/ui_review.mjs [outDir=build/review] [page name pattern] [widths]
// Writes res.json, table.md and a picture of each page at each size.
import {chromium, studio} from '../tests/browser/site.mjs';
import {mkdirSync, writeFileSync} from 'node:fs';
import {pages, modules, pool, KIND} from './ui_pages.mjs';
const out = (process.argv[2] || 'build/review').replace(/\/?$/, '/'), want = new RegExp(process.argv[3] || '.');
const WIDTHS = (process.argv[4] || '390,768,1280,1920').split(',').map(Number), H = {390: 844, 768: 1024, 1280: 900, 1920: 1080};
mkdirSync(out, {recursive: true});

function look() { // in the page (what is open over it alone, when something is)
  const top = [...document.querySelectorAll('.raw-modal')].pop(), all = s => [...(top || document).querySelectorAll(s)];
  const vis = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && +s.opacity > .05 && s.display !== 'none' && e.checkVisibility() && !e.closest('[aria-hidden=true]'); }; // (checkVisibility: what is in a closed fold is not there)
  const say = e => ((e.id ? '#' + e.id : '') + '.' + String(e.className?.baseVal ?? e.className ?? '').split(' ').filter(Boolean).slice(0, 2).join('.') + ' ' + (e.innerText || e.getAttribute('aria-label') || e.title || '').trim().replace(/\s+/g, ' ').slice(0, 24)).trim();
  const ctl = [...all('button,a[href],input:not([type=hidden]),select,textarea,summary,[role=button],[role=slider],[role=radio],[role=tab],[role=option]')].filter(vis);
  const name = e => (e.getAttribute('aria-label') || (e.getAttribute('aria-labelledby') && 'x') || e.innerText || e.title || e.getAttribute('placeholder') || (e.labels && e.labels[0] && e.labels[0].innerText) || (e.querySelector('[aria-label],title') && 'x') || '').trim();
  const unnamed = ctl.filter(e => !name(e)), box = e => e.getBoundingClientRect();
  // too small: under 24 px either way, with another control within the 24 px circle (2.5.8's spacing exception)
  const small = ctl.filter(e => { const r = box(e); if (r.width >= 23.5 && r.height >= 23.5) return false; if (e.matches('a') && getComputedStyle(e).display === 'inline') return false;
    const cx = r.x + r.width / 2, cy = r.y + r.height / 2; return ctl.some(o => { if (o === e || o.contains(e) || e.contains(o)) return false; const q = box(o); return cx + 12 > q.left && cx - 12 < q.right && cy + 12 > q.top && cy - 12 < q.bottom; }); });
  // (one stop for a group, the arrows inside it: a tabindex of -1 beside one of 0 with the same class)
  const kin = e => e.classList[0] && e.getAttribute('tabindex') === '-1' && document.querySelector('.' + CSS.escape(e.classList[0]) + '[tabindex="0"]');
  const roving = e => kin(e) || e.closest('.k-rove,[data-rove],[role=radiogroup],[role=tablist],[role=listbox],[role=menu],[role=toolbar],[role=grid]');
  const unreached = [...all('[role=button],[role=slider],[role=tab],[role=option],canvas,div,span,li')].filter(e => vis(e) && getComputedStyle(e).cursor === 'pointer' && (e._s88On && e._s88On.click || e.matches('[role]')) && e.tabIndex < 0 && !roving(e) && !e.querySelector('button,a[href],input') && !e.closest('button,a[href],label,summary,[tabindex="0"]'));
  const lum = c => { const a = c.map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * a[0] + .7152 * a[1] + .0722 * a[2]; };
  const rgb = s => { const m = /rgba?\(([^)]+)\)/.exec(s); if (!m) return null; const a = m[1].split(/[ ,/]+/).map(Number); return a.length > 3 ? a : [...a, 1]; };
  const back = e => { let c = [0, 0, 0, 0]; for (let n = e; n && c[3] < 1; n = n.parentElement) { const s = getComputedStyle(n); if (s.backgroundImage !== 'none') return null; const b = rgb(s.backgroundColor); if (b && b[3]) { const k = b[3] * (1 - c[3]); c = [c[0] + b[0] * k, c[1] + b[1] * k, c[2] + b[2] * k, c[3] + k]; } } return c[3] < 1 ? [c[0] + 255 * (1 - c[3]), c[1] + 255 * (1 - c[3]), c[2] + 255 * (1 - c[3])] : c; };
  const faint = [], cut = [];
  for (const e of all(top ? '*' : 'body *')) {
    const own = [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()); if (!own || !vis(e) || e.closest('svg,script,style,[disabled],[aria-disabled=true]')) continue;
    const s = getComputedStyle(e), f = rgb(s.color), b = back(e);
    if (f && b) { const mix = [0, 1, 2].map(i => f[i] * f[3] + b[i] * (1 - f[3])), l1 = lum(mix), l2 = lum(b), k = (Math.max(l1, l2) + .05) / (Math.min(l1, l2) + .05), px = parseFloat(s.fontSize), big = px >= 24 || (px >= 18.6 && +s.fontWeight >= 700); if (k < (big ? 3 : 4.5) - .02) faint.push(say(e) + ' ' + k.toFixed(1)); }
    if (!e.matches('input,textarea,select') && e.scrollWidth > e.clientWidth + 2 && s.overflowX === 'hidden' && s.display !== 'inline') cut.push(say(e));
  }
  const de = document.documentElement, few = l => [...new Set(l.map(e => typeof e === 'string' ? e : say(e)))].slice(0, 8);
  const wide = de.scrollWidth > innerWidth + 1 ? de.scrollWidth : 0;
  const off = ctl.filter(e => { const r = box(e); if (r.right <= innerWidth + 1) return false; for (let n = e.parentElement; n && n !== document.body; n = n.parentElement) { const s = getComputedStyle(n); if (/(auto|scroll)/.test(s.overflowX) && n.scrollWidth > n.clientWidth) return false; } return true; });
  const dialogs = [...document.querySelectorAll('.raw-modal')].filter(d => !d.getAttribute('aria-label') && !d.getAttribute('aria-labelledby'));
  return { controls: ctl.length, wide, off: off.length, small: small.length, unnamed: unnamed.length, unreached: unreached.length, faint: faint.length, cut: cut.length, dialogs: dialogs.length, canvas: document.querySelectorAll('canvas').length, frame: !!document.querySelector('iframe'),
    some: { off: few(off), small: few(small), unnamed: few(unnamed), unreached: few(unreached), faint: few(faint), cut: few(cut) } };
}

const browser = await chromium.launch(), ctx = await browser.newContext(), res = [];
const first = await ctx.newPage(); await first.goto(studio('index.html') + '#/'); await first.waitForFunction(() => window.S88SplHome?.ui.ready, null, {timeout: 60000});
const list = pages(await modules(first)).filter(p => want.test(p.name)); await first.close();
await pool(list, 4, async p => {
  const q = await ctx.newPage(), errors = []; q.on('pageerror', e => errors.push(String(e.message).slice(0, 120)));
  try {
    q.setDefaultTimeout(30000);
    for (const w of WIDTHS) {
      await q.setViewportSize({width: w, height: H[w] || 900});
      if (w === WIDTHS[0]) { const own = /^[a-z]+\.html/.test(p.url); await q.goto(own ? studio(p.url) : studio('index.html') + p.url); if (!own) await q.waitForFunction(() => window.S88SplHome?.ui.ready); await q.waitForTimeout(own ? 3500 : 2600); } else await q.waitForTimeout(700);
      const m = await q.evaluate(look); res.push({...p, w, ...m, errors: [...errors]}); await q.screenshot({path: out + p.name + '-' + w + '.png'});
    }
  } catch (e) { res.push({...p, err: String(e.message).split('\n')[0].slice(0, 140)}); }
  await q.close();
});
await browser.close();
writeFileSync(out + 'res.json', JSON.stringify(res, null, 1));
const KEYS = ['off', 'cut', 'small', 'unnamed', 'unreached', 'faint'];
const lines = [];
for (const k of Object.keys(KIND)) {
  const names = [...new Set(list.filter(p => p.kind === k).map(p => p.name))]; if (!names.length) continue;
  lines.push('', '### ' + KIND[k], '', '| Page | Controls | Off the screen | Cut text | Small | No name | No keyboard | Faint |', '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |');
  for (const n of names) { const r = res.filter(x => x.name === n && !x.err); if (!r.length) { lines.push('| ' + n + ' | did not open | | | | | | |'); continue; }
    r.sort((a, b) => a.w - b.w); lines.push('| ' + n + ' | ' + r[r.length - 1].controls + ' | ' + KEYS.map(key => { const v = r.map(x => x[key]); return new Set(v).size === 1 ? v[0] : v.join(' '); }).join(' | ') + ' |'); }
}
writeFileSync(out + 'table.md', lines.join('\n') + '\n');
const sum = w => KEYS.map(k => k + ' ' + res.filter(r => r.w === w).reduce((n, r) => n + (r[k] || 0), 0)).join(', ');
for (const w of WIDTHS) console.log(w + ' px: ' + sum(w) + ', wider than the screen ' + res.filter(r => r.w === w && r.wide).length);
for (const r of res.filter(r => r.err || (r.errors && r.errors.length))) console.log(r.name, r.err || r.errors[0]);
