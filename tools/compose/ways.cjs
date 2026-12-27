// THE WAYS OF A HAND to a strip, a card, an effect, an LFO and the finder, at a desk and on a phone, for the jobs beside this file.
// They go where the page has the thing today: when the page has a shorter way, it is written here, and the jobs stay as they are.
'use strict';
const DRUMS = 0, BASS = 1, KEYS = 2, PAD = 3, PERC = 4, LEAD = 5, VOICE = 6, TEXTURE = 7;
const near = (a, b, by) => Math.abs(a - b) <= by, inserts = (s, t) => (s.tracks[t].inserts || []).filter(x => x && x.type !== 'OFF');
const routes = (s, t) => (s.tracks[t].patch.mod || []).filter(r => r.src && r.dst !== 'OFF');

// ---- the mixer
/** a strip of the mixer: at a desk they all stand there, on a phone it is the one that was gone into */
const strip = async (p, phone, t) => {
  if (!p.view().startsWith('mixer')) await p.press('dock.mixer');
  if (!phone) return;
  if (p.find('got' + t)) return p.find('got' + t).getAttribute('aria-pressed') === 'true' || p.press('got' + t); // (the others are over the one that is open)
  if (p.find('mx.back')) { if (p.find('mxt' + t + '.out')) return; await p.press('mx.back'); }
  await p.press('stt' + t);
};
const level = (t, v) => async (p, phone) => { if (phone && !p.view().startsWith('mixer')) await p.press('dock.mixer'); if (phone && p.find('mx.back')) await p.press('mx.back'); if (!phone) await strip(p, phone, t); await p.turn(p.find('t' + t) || 'mxlt' + t, v); };
const pan = (t, v) => async (p, phone) => { await strip(p, phone, t); await p.turn('mxpant' + t, v); };
/** a send to bus K, wherever the page has it out. The first of a track is chosen from a menu of the buses */
const send = (t, k, v) => async (p, phone) => { await strip(p, phone, t); if (!p.find(`mxt${t}.send`)) await p.press('mx.snd'); if (!p.find(`tracks.${t}.sends.${k}`)) await p.pick(`mxt${t}.send`, p.S().buses[k].name); await p.turn(`tracks.${t}.sends.${k}`, v); };
/** an effect of a track: its card, in Devices */
const card = async (p, t, i = 0) => { if (!p.find(`mxt${t}.fx${i}`)) await p.press('dock.mixer'); await p.press(`mxt${t}.fx${i}`); };
/** an effect put on a track by a word typed into the list */
const effect = async (p, phone, t, word) => { await strip(p, phone, t); await p.press(`mxt${t}.add`); await p.type(word); };
async function off(p, t) { await card(p, t); await p.press(`fx${t}.0.remove`); await p.press('dock.mixer'); }
/** how much of its first effect is heard: on its name in the strip, or else on its card */
const some = async (p, t, v) => { const bar = p.find(`mxt${t}.fx0`); if (bar?.getAttribute('role') !== 'slider') return false; await p.turn(bar.dataset.k, v); return true; };
async function deeper(p, t, v) { if (await some(p, t, v)) return; await card(p, t); await p.turn(`tracks.${t}.inserts.0.p.0`, v); }
async function wetness(p, t, v) { if (await some(p, t, v)) return; await card(p, t); await p.turn(`tracks.${t}.inserts.0.mix`, v); }
/** the mix as it was (0) or as it is being tried (1). Where nothing compares two mixes, Undo and Redo do, for as long as both are there */
async function compare(p, v) {
  if (!p.view().startsWith('mixer')) await p.press('dock.mixer'); 
  if (p.find('mx.' + 'ab'[v])) { if (p.since == null) p.since = 0; else await p.press('mx.' + 'ab'[v]); return; } // (A is there from the first, so nothing is to be remembered)
  if (p.find('mx.back')) await p.press('mx.back');
  // (the first time there is nothing to compare: what is done from here on is what is tried)
  const depth = window.S88Doc.history.length; if (p.since == null) { p.since = depth; return; }
  const far = p.far ??= depth - p.since, name = ['undo', 'redo'][v];
  for (let i = 0; i < far; ++i) await (p.find(name) ? p.press(name) : p.pick('song', new RegExp('^' + name, 'i')));
}

// ---- the sound
/** the cards of a track */
const cards = async (p, phone, t) => {
  if (p.view().startsWith('devices ' + t) && !(phone && p.view().includes('finder'))) return;
  if (phone && !p.view().startsWith('tracks')) await p.press('dock.tracks');
  await p.press('tr' + t); if (!p.view().startsWith('devices')) await p.press('dock.devices');
};
/** the finder, to put another sound on this track */
const replace = async p => { if (p.find('sound')) await p.press('sound'); else await p.pick('instrument.menu', /replace/i); };
const keep = async (p, name) => { await p.pick('instrument.menu', /save/i); await p.type(name); };
const closeFinder = async (p, phone) => { if (!p.finder.shut) await p.press(phone ? 'dock.devices' : 'side'); };
const cut = t => `shape.tracks.${t}.patch.cut`;
/** how far a wave goes: the bubble that comes with it */
/** how long it takes to go round: in the same bubble, or else on its card */
const slow = async (p, t, i, name) => { if (p.find('mvtime')) return p.select('mvtime', name); if (p.words().includes('Settings')) await p.choose('Settings'); await p.select(`tracks.${t}.patch.lfo.${i}.div`, name); };
const depth = async (p, v) => p.turn('mvamount', v, { near: 2 });
/** an LFO's chip carried to what it is to move: from the head of the dock, or on a phone from the sheet of them */
const wave = async (p, src, to) => { if (!p.find('mover.' + src)) await p.press('movers.all'); await p.carry('mover.' + src, to); };
const kept = name => (window.S88L.user.patches || []).some(x => x.name === name);
/** what moves CONTROL is taken off it again */
async function still(p, t) { const i = p.S().tracks[t].patch.mod.findIndex(r => r.src === 2 && r.dst === 'CUTOFF'); if (!p.find('lfobin' + i)) { if (!p.find('mover.2')) await p.press('movers.all'); await p.press('mover.2'); } await p.press('lfobin' + i); }
module.exports = { DRUMS, BASS, KEYS, PAD, PERC, LEAD, VOICE, TEXTURE, near, inserts, routes, strip, level, pan, send, effect, off, deeper, wetness, compare, cards, replace, keep, kept, closeFinder, cut, depth, slow, wave, still };
