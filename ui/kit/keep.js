// A PAGE DRAWN AGAIN IN PLACE. A page here is one text, made from the song. Put whole into the page it throws away every
// element that was there, though an undo of one knob changes one panel of it. So the parts that can change by themselves (a
// module's panel, a row's meter) are given to it as pieces, and the text round them, the bones, has a mark where they go.
// Each piece keeps the text it was made from. While the bones are the same, only a piece with another text is made again.
//
//   const P = S88Keep.pieces();  html = `<div>${P.group([[name, text], …])}</div>`     each text is one element. After TEXT
//                                may come what else it was made from, where that is more than the text shows
//   K.settle(box, html, P)       after HTML was put in BOX: its pieces found, and what each was made from
//   K.again(box, html, P, carry) the pieces brought up to date: the elements made new, or null when BOX has to be drawn whole
//                                (OTHER on the list: a piece came or went, so BOX may be another size).
//                                CARRY(old, new) may take over what was put into the old one after it was drawn
//   K.stale(el)                  EL was moved by hand: its piece no longer shows the text it was made from, and is made again
//   K.blend(parent, was, text, before)   elements with nothing of their own bound to them (a bar, a list of keys) made like
//                                TEXT, each where it is: only the letters and attributes that differ are written
(function (root) {
'use strict';
const MARK = /^keep(\d+)$/;
const made = text => { const t = document.createElement('template'); t.innerHTML = text; return t.content; };

function pieces() {
  const groups = [];
  /** ITEMS: [name, text, also] each, next to each other. A name is used once in a group */
  const group = items => {
    const had = new Set();
    groups.push(items.map(([name, text, also = ''], i) => { const key = had.has(name) ? name + ' ' + i : name; had.add(key); return [key, text, text + also]; }));
    return `<!--keep${groups.length - 1}-->`;
  };
  /** the text with its pieces in it. (each group's mark stays after them: a new last piece goes in before it) */
  const whole = html => html.replace(/<!--keep(\d+)-->/g, (mark, i) => groups[i].map(q => q[1]).join('') + mark);
  return { groups, group, whole };
}

function settle(box, html, P) {
  const walk = document.createTreeWalker(box, root.NodeFilter.SHOW_COMMENT), marks = [];
  for (let c = walk.nextNode(); c; c = walk.nextNode()) { const m = MARK.exec(c.data); if (m) marks[m[1]] = c; }
  marks.forEach((mark, i) => {
    let n = mark; mark._pieces = new Map();
    for (const [name, , from] of [...P.groups[i]].reverse()) { n = n.previousElementSibling; n._was = from; mark._pieces.set(name, n); }
  });
  box._keep = { bones: html, marks };
}

function again(box, html, P, carry) {
  const keep = box && box._keep; if (!keep || keep.bones !== html || keep.marks.length !== P.groups.length) return null;
  const fresh = [];
  P.groups.forEach((items, i) => {
    const mark = keep.marks[i], had = mark._pieces, now = new Map(), names = new Set(items.map(q => q[0]));
    for (const [name, n] of had) if (!names.has(name)) { n.remove(); fresh.other = true; }
    let next = mark; // (from the last to the first, each before the one after it)
    for (const [name, text, from] of [...items].reverse()) {
      const was = had.get(name); let n = was;
      if (!was || was._was !== from) {
        n = document.importNode(made(text), true).firstElementChild; n._was = from; fresh.push(n); if (was && carry) carry(was, n);
        // Removing a focused control can synchronously redraw the panel on blur.
        // Let that finish before inserting, and never replace a stale child.
        if (was) was.remove(); else fresh.other = true;
      }
      if (box._keep !== keep || mark._pieces !== had) return;
      if (n.nextSibling !== next) mark.parentNode.insertBefore(n, next);
      now.set(name, n); next = n;
    }
    mark._pieces = now;
  });
  return fresh;
}

function stale(el) {
  for (let n = el; n; n = n.parentElement) if (n._was !== undefined) { n._was = null; return; }
}

/** what the page itself gives an element after it is drawn, and TEXT does not have: which of a row the Tab key stops at */
const OWN = new Set(['tabindex']);
const alike = (a, b) => a.length === b.length && a.every((n, i) => n.nodeType === b[i].nodeType && n.nodeName === b[i].nodeName);
function like(a, b) {
  if (a.nodeType !== 1) { if (a.data !== b.data) a.data = b.data; return; }
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name) && !OWN.has(name)) a.removeAttribute(name);
  for (const { name, value } of b.attributes) if (a.getAttribute(name) !== value && !(OWN.has(name) && a.hasAttribute(name))) a.setAttribute(name, value);
  const was = [...a.childNodes], now = [...b.childNodes], { value, checked } = b;
  if (alike(was, now)) was.forEach((n, i) => like(n, now[i])); else a.replaceChildren(...now);
  // (what was chosen or typed is no attribute)
  if (/^(SELECT|INPUT|TEXTAREA)$/.test(a.nodeName)) { if (a.value !== value) a.value = value; if ('checked' in a) a.checked = checked; }
}
function blend(parent, was, text, before) {
  const now = [...document.importNode(made(text), true).children];
  if (alike(was, now)) { was.forEach((n, i) => like(n, now[i])); return; }
  for (const n of was) n.remove();
  for (const n of now) parent.insertBefore(n, before);
}

root.S88Keep = { pieces, settle, again, stale, blend };
})(typeof window !== 'undefined' ? window : globalThis);
