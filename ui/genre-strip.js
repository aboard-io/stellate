// @ts-nocheck
// STELLATE 88: a genre's dials where a song is composed (COMPOSE and MOTIF, step one). They change the songs made there and
// leave the genre as it is: its own page (genre-page.js) is where it is edited.
(function (root) {
'use strict';
const turned = {}; let wait = 0;
/** the dials turned for a genre, or nothing */
const of = name => turned[name] && Object.keys(turned[name]).length ? { ...turned[name] } : undefined;
/** the dials of a genre into a box. again(): make the songs anew */
function draw(box, name, again) {
  const D = root.S88GenreDials, B = root.S88 && root.S88.band, g = B && B.genre(name), own = (g && g.dials) || {}, names = D.NAMES.filter(n => own[n] !== undefined), key = name + ':' + names.join();
  if (box.dataset.of === key) return; const was = box.contains(document.activeElement) && document.activeElement.name;
  box.dataset.of = key; box.textContent = ''; box.hidden = !names.length; if (!names.length) return;
  const head = document.createElement('div'), h = document.createElement('h3'), back = document.createElement('button'), rows = document.createElement('div');
  head.className = 'cw-part-head'; h.className = 'cw-h'; h.textContent = 'How it is played'; back.type = 'button'; back.className = 'p-btn'; back.textContent = 'AS IT COMES'; back.title = 'Every dial back where the genre has it'; rows.className = 'cw-dials';
  const lit = () => { back.disabled = !of(name); }, later = () => { clearTimeout(wait); wait = setTimeout(again, 350); };
  back.onclick = () => { delete turned[name]; box.dataset.of = ''; draw(box, name, again); later(); }; head.append(h, back); box.append(head, rows); lit();
  for (const n of names) { const d = D.DIALS[n], l = document.createElement('label'), t = document.createElement('span'), v = document.createElement('output'), r = document.createElement('input');
    const say = () => { const x = +r.value; v.textContent = x === d.rest ? (d.mid ? 'EVEN' : 'NONE') : d.mid ? (x > 50 ? '+' : '−') + Math.abs(x - 50) : x + '%'; r.setAttribute('aria-valuetext', v.textContent); };
    t.textContent = d.label; Object.assign(r, { type: 'range', min: 0, max: 100, name: n, value: (turned[name] || {})[n] ?? own[n], title: d.about }); l.className = 'cw-dial'; r.setAttribute('aria-label', d.label);
    r.oninput = () => { const o = turned[name] ||= {}; if (+r.value === own[n]) delete o[n]; else o[n] = +r.value; say(); lit(); later(); }; say(); l.append(t, v, r); rows.append(l); }
  if (was) { const r = box.querySelector('[name="' + was + '"]'); if (r) r.focus(); }
}
root.S88GenreStrip = { of, draw };
})(window);
