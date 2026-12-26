// Takes the manual's figures from the running program: tools/manual/figures/CHAPTER.json into ui/docs/img/NAME.png.
//   node tools/manual/figures.mjs [CHAPTER ...]        (Playwright by NODE_PATH, as tests/browser)
// A figure: "NAME": { "address": "#t1.sound", "size": [1440, 900], "do": ["click:SEL", ...] (drive.mjs's actions),
//   "song": "new" (an empty song in place of the example),
//   "part": TARGET or [x, y, width, height] (the part of the window that is shown; without it, all of it), "pad": 8,
//   "marks": [TARGET or [x, y], ...] (numbered 1, 2, 3 ... at the top left corner of each) }
import { readFileSync, readdirSync, mkdirSync } from 'node:fs';
import { root } from '../../tests/browser/site.mjs';
import { open } from './drive.mjs';
const dir = new URL('./figures/', import.meta.url), want = process.argv.slice(2), out = root + '/ui/docs/img/'; mkdirSync(out, { recursive: true });
let bad = 0;
for (const f of readdirSync(dir).filter(f => f.endsWith('.json') && (!want.length || want.includes(f.slice(0, -5))))) for (const [name, x] of Object.entries(JSON.parse(readFileSync(new URL(f, dir), 'utf8')))) {
  const d = await open({ size: x.size || [1440, 900], scale: 1, fresh: x.song === 'new' });
  try {
    await d.go(x.address); for (const a of x.do || []) await d.act(a);
    const box = async t => (Array.isArray(t) ? { x: t[0], y: t[1], width: t[2] || 0, height: t[3] || 0 } : d.box(t)), at = [];
    for (const m of x.marks || []) at.push(await box(m)); const p = x.part ? await box(x.part) : null;
    await d.page.evaluate(l => l.forEach((b, i) => { const e = document.createElement('div'); e.textContent = i + 1; e.style.cssText = 'position:fixed;z-index:2147483647;width:22px;height:22px;border-radius:50%;background:#c8102e;color:#fff;border:2px solid #fff;box-shadow:0 0 0 1px #000;font:700 13px/22px system-ui;text-align:center;box-sizing:content-box;left:' + Math.max(2, Math.min(innerWidth - 30, b.x - 11)) + 'px;top:' + Math.max(2, b.y - 11) + 'px'; (document.querySelector('dialog[open]') || document.body).append(e); }), at);
    const g = x.pad ?? 8, v = d.page.viewportSize(), clip = p && { x: Math.max(0, p.x - g), y: Math.max(0, p.y - g), width: Math.min(v.width - Math.max(0, p.x - g), p.width + 2 * g), height: Math.min(v.height - Math.max(0, p.y - g), p.height + 2 * g) };
    await d.page.addStyleTag({ content: '#daw .za-tabs button:focus-visible { outline: 0 !important }' }); // (the keyboard's ring says nothing here)
    await d.page.screenshot({ path: out + name + '.png', ...(clip ? { clip } : {}) }); console.log('took ' + name + '.png');
  } catch (e) { ++bad; console.log('FAIL ' + name + ': ' + String(e.message).split('\n')[0]); }
  await d.browser.close();
}
process.exit(bad ? 1 : 0);
