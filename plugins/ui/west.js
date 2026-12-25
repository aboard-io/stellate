// The West Distributor's face is its paper page (ui/west-distributor.js), which speaks to the shell itself. Here it is put in its place,
// and opened again when the shell has another state (a preset, a session). It plays on by itself from a first note, so it has Play and Stop.
(function (root) {
'use strict';
const msg = root.S88L10n.t;
const face = root.S88Face, page = root.S88Page, K = root.S88Plain, W = root.S88WestDistributor; let box = null, bar = null, on = null, last = 0;
const turnOn = () => { page.ask('wdPower', on ? 0 : 1); show(!on); };
const show = x => { x = !!x; if (W.runtime.state) W.runtime.state.power = x; if (x === on) return; on = x; bar.replaceChildren(K.h('button', { type: 'button', class: 'pl-b play', 'aria-pressed': String(on), onclick: turnOn }, K.icon(on ? 'stop' : 'play', 18), on ? msg('plugin-stop') : msg('plugin-play'))); };
const draw = () => { W.stop(); W.mount(box, { runSplCode() {} }); show(on); };
// a parameter the host moved, in the page's own copy of the state, which it sends back whole (the order is plugins/bake.mjs's)
const AT = [['master'], ['spring'], ...[0, 1, 2, 3].map(c => ['distLevel', c]), ...[0, 1, 2, 3].map(c => ['rates', c]), ['mixer', 0, 1], ['mixer', 0, 2]], seen = [];
const follow = () => AT.forEach((p, i) => { const v = page.p[i]; if (v === seen[i]) return; seen[i] = v; let o = W.runtime.state; if (!o) return; for (const k of p.slice(0, -1)) o = o[k]; o[p[p.length - 1]] = v; });
// and the ones a hand has turned here since: the host hears of those alone, and what it moves itself is left to it
page.turned = s => AT.map((p, i) => [i, p.reduce((o, k) => o[k], s)]).filter(([i, v]) => Math.abs(v - page.p[i]) > 1e-6).map(([i, v]) => { seen[i] = v; page.mine(i, v); return i; });
const hear = async () => { try { show(JSON.parse(await page.ask('wdTelemetry')).power); } catch { /* (the page alone in a browser) */ } };
Object.assign(face, { mount(el) { box = K.h('div', { class: 'face-paper' }); el.append(box); box.addEventListener('click', ev => { if (ev.target.closest('[data-wd-btn=power]')) { ev.stopPropagation(); turnOn(); } }, true); bar = K.h('div', { class: 'set' }); document.querySelector('#head .gap').after(bar); on = null; draw(); show(false); }, opened() { if (box) { seen.length = 0; draw(); follow(); hear(); } }, moved: follow, tick(now) { if (now - last > 200) { last = now; hear(); } } });
})(window);
