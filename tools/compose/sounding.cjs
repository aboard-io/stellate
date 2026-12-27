// SOMEBODY LOOKS FOR A SOUND, makes it fit the song, sets it moving and keeps it. The page's own finder, cards and LFO chips.
//   node tools/compose/sounding.cjs            with --held, the job that is kept back for the end too
'use strict';
const { rehearse } = require('./jobs.cjs');
const { PAD, LEAD, near, routes, cards, replace, keep, kept, closeFinder, cut, depth, wave, still } = require('./ways.cjs');
const JOBS = [
  { id: 'find', asks: 'A warm pad for the Pad; not the first one; darker; that was too much; keep it under a name', way: [
    ['look for a warm pad', async (p, phone) => { await cards(p, phone, PAD); await replace(p); await p.type('warm pad'); }],
    ['not that one: the next', async p => { p.first = p.S().tracks[PAD].patch.name; await p.row(1); }],
    ['back to its cards', closeFinder],
    ['darker', async (p, phone) => { await cards(p, phone, PAD); await p.turn(cut(PAD), 40, { near: 2 }); }],
    ['too much: open it a little', async p => { await p.turn(cut(PAD), 60, { near: 2 }); }],
    ['keep it', async p => { await keep(p, 'Night pad'); }],
  ], lacks: (s, was, p) => [s.tracks[PAD].patch.name === was.tracks[PAD].patch.name && 'it is the old sound', !near(s.tracks[PAD].patch.cut, 60, 4) && `it is not as dark as it was wanted: ${s.tracks[PAD].patch.cut}`, !kept('Night pad') && 'it was not kept'] },

  { id: 'move', asks: 'The filter of the pad opens and closes slowly; less far; its place moves too, twice as slowly; then the filter still again', way: [
    ['an LFO on the filter', async (p, phone) => { await cards(p, phone, PAD); await wave(p, 2, cut(PAD)); }],
    ['less far', async p => { await depth(p, 15); }],
    ['one turn a bar', async p => { if (p.words().includes('Settings')) await p.choose('Settings'); await p.select(`tracks.${PAD}.patch.lfo.0.div`, /^1 bar$|^1\/1$|^Bar/i); }],
    ['another on its place', async p => { await wave(p, 3, `tracks.${PAD}.pan`); }],
    ['two bars a turn', async p => { await p.choose('Settings'); await p.select(`tracks.${PAD}.patch.lfo.1.div`, /^2 bars$/i); }],
    ['the filter still again', async p => { await still(p, PAD); }],
  ], lacks: s => { const l = routes(s, PAD), f = s.tracks[PAD].patch.lfo; return [l.some(r => r.src === 2 && r.dst === 'CUTOFF') && 'the filter still moves', !l.some(r => r.dst === 'PAN' && r.src === 3) && 'its place does not move', !f[1].div && 'the second LFO is not in time']; } },

  { id: 'again', asks: 'The lead softer and kept; then another sound is tried; the one that was kept was better', way: [
    ['softer', async (p, phone) => { await cards(p, phone, LEAD); await p.turn(cut(LEAD), 45, { near: 2 }); }],
    ['keep it', async p => { await keep(p, 'Soft lead'); }],
    ['try another', async p => { await replace(p); await p.type('glass'); }],
    ['no: the one that was kept', async p => { await p.press(p.finder.el.querySelector('input[type=search]')); await p.type('soft lead'); }],
    ['back to its cards', closeFinder],
  ], lacks: s => [!kept('Soft lead') && 'it was not kept', !/soft lead/i.test(s.tracks[LEAD].patch.name || s.tracks[LEAD].name) && `the lead is ${s.tracks[LEAD].patch.name}`, !near(s.tracks[LEAD].patch.cut, 45, 4) && 'it is not as soft as it was kept'] },
];
rehearse(JOBS).then(() => process.exit(), e => { process.stdout.write(e.stack + '\n'); process.exit(1); });
