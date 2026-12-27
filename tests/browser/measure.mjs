// What a face owes the eye and the finger, measured as it is shown, in CSS pixels: print of 12 at the least, a target of 44 on a phone and 36 at a
// desk, and nothing outside its border or the screen's width (docs/synths/ROUND-2.md, B2 and B3). Shared by the scripts of the faces.
//   await watched(context)                          before a page opens: what is written on a canvas is remembered with its size on the screen
//   await measured(p, '.cl-face', { phone, grips })     the faults, as words; an empty list is a face that is right. GRIPS are what must stand apart
export const watched = context => context.addInitScript(() => {
  const real = CanvasRenderingContext2D.prototype.fillText, said = window.S88Written = new Map();
  CanvasRenderingContext2D.prototype.fillText = function (t, ...a) {
    const px = +(/([\d.]+)px/.exec(this.font) || [])[1], q = this.getTransform(), k = this.canvas.isConnected ? this.canvas.getBoundingClientRect().width / this.canvas.width : 0;
    if (k && String(t).trim()) said.set(this.canvas.className + '|' + t, { px: px * Math.hypot(q.a, q.b) * k, canvas: this.canvas });
    return real.call(this, t, ...a);
  };
});
export const measured = (p, face, { phone = false, grips = '', skip = '' } = {}) => p.evaluate(([face, phone, grips, skip]) => {
  const box = document.querySelector(face), R = box.getBoundingClientRect(), bad = new Set(), n = v => Math.round(v * 10) / 10, least = phone ? 44 : 36, of = e => (e.getAttribute('aria-label') || e.dataset.k || e.textContent || e.className || e.tagName).trim().slice(0, 40);
  const seen = e => e.checkVisibility({ visibilityProperty: true }) && e.getBoundingClientRect().width > 0;
  // print: letters of a font, letters drawn as lines (a capital is .716 of its size), and letters on a canvas
  const walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
  for (let t = walk.nextNode(); t; t = walk.nextNode()) {
    const e = t.parentElement; if (!t.data.trim() || !seen(e) || e.closest('.hw-val, option, title')) continue;
    const k = e.offsetWidth ? e.getBoundingClientRect().width / e.offsetWidth : 1, px = parseFloat(getComputedStyle(e).fontSize) * k; if (px < 11.95) bad.add(`print ${n(px)}: ${t.data.trim().slice(0, 30)}`);
  }
  for (const e of box.querySelectorAll('path[data-t], .pt-name path')) {
    if (!seen(e) || e.dataset.t && !/[A-Z0-9]/i.test(e.dataset.t) || !e.getAttribute('d')) continue;
    const b = e.getBBox(), m = e.getScreenCTM(), px = b.height * Math.hypot(m.c, m.d) / .716; if (px < 11.95 && b.height) bad.add(`print ${n(px)}: ${e.dataset.t || of(e.closest('[aria-label]'))}`);
  }
  for (const [t, q] of window.S88Written || []) if (q.canvas.isConnected && box.contains(q.canvas) && seen(q.canvas) && q.px < 11.95) bad.add(`print ${n(q.px)} on a canvas: ${t.split('|')[1]}`);
  // what is pressed or pulled
  for (const e of box.querySelectorAll('button, select, input, [role=slider], [role=button], .pc-grip')) {
    if (!seen(e) || e.disabled || skip && e.matches(skip)) continue;
    const hit = e.querySelector('.pt-hit') || e, b = hit.getBoundingClientRect(), q = getComputedStyle(e, '::before'), z = e.offsetWidth ? e.getBoundingClientRect().width / e.offsetWidth : 1, grow = q.content !== 'none' && q.position === 'absolute' && parseFloat(q.top) < 0 ? -2 * parseFloat(q.top) * z : 0, w = b.width + grow, h = b.height + grow;
    if (w < least - .25 || h < least - .25) bad.add(`target ${n(w)} x ${n(h)}: ${of(e)}`);
  }
  // borders
  const wide = document.documentElement.clientWidth; if (document.documentElement.scrollWidth > wide + 1) bad.add('the page goes sideways'); if (R.left < -1 || R.right > wide + 1) bad.add(`the face is ${n(R.left)} to ${n(R.right)} of ${wide}`);
  for (const e of box.querySelectorAll('button, select, canvas, path[data-t], .pc-grip svg, .pt-hit')) { if (!seen(e)) continue; const b = e.getBoundingClientRect(); if (b.left < R.left - 1.5 || b.right > R.right + 1.5 || b.top < R.top - 1.5 || b.bottom > R.bottom + 1.5) bad.add(`outside: ${e.dataset.t || of(e.closest('[aria-label]') || e)}`); }
  for (const e of box.querySelectorAll('button')) { if (!seen(e)) continue; const b = e.getBoundingClientRect(); for (const t of e.querySelectorAll('path[data-t]')) { const q = t.getBoundingClientRect(); if (q.left < b.left - 1 || q.right > b.right + 1) bad.add('wider than its key: ' + t.dataset.t); } }
  if (grips && phone) { const l = [...box.querySelectorAll(grips)].filter(seen).map(e => { const b = e.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2, e.dataset.pc || of(e)]; }); l.forEach((a, i) => l.slice(i + 1).forEach(b => { const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d < 43.75) bad.add(`${n(d)} apart: ${a[2]}, ${b[2]}`); })); }
  return [...bad];
}, [face, phone, grips, skip]);
