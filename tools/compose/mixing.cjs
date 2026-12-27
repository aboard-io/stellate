// SOMEBODY MIXES what they have just written: a first balance, room for the kick, a voice in a space, and was it better before?
//   node tools/compose/mixing.cjs            JOB=duck LOG=1 node tools/compose/mixing.cjs
'use strict';
const { rehearse } = require('./jobs.cjs');
const { DRUMS, BASS, KEYS, PAD, PERC, LEAD, VOICE, TEXTURE, near, inserts, routes, strip, level, pan, send, effect, off, deeper, wetness, compare, cards, replace, closeFinder, wave } = require('./ways.cjs');
/** it dips when the kick hits: the kick of the track of drums is heard, and no joke, and not a compressor that hears itself */
const ducks = (s, t) => inserts(s, t).find(x => x.type === 'USER' && s.micro[x.prog]?.name === 'PUMP' && x.key === DRUMS);

const JOBS = [
  { id: 'rough', asks: 'A rough mix: the bass and the pad down, the lead forward, keys and texture apart, the drums as one; then the pad was too quiet', way: [
    ['the bass down', level(BASS, 78)], ['the pad down', level(PAD, 55)], ['the texture down', level(TEXTURE, 60)], ['the keys to the left', pan(KEYS, -35)], ['the texture to the right', pan(TEXTURE, 35)],
    ['the drums into a group', async (p, phone) => { await strip(p, phone, DRUMS); await p.pick('mxt0.out', /new group/i); }],
    ['the percussion into it too', async (p, phone) => { await strip(p, phone, PERC); await p.pick('mxt4.out', /group 1/i); }],
    ['the group down a little', async (p, phone) => { if (phone) { if (p.find('mx.back')) await p.press('mx.back'); await p.turn('mxlgroup0', 80); } else await p.turn('group0', 80); }],
    ['the pad was too quiet', level(PAD, 68)],
  ], lacks: (s, was, p) => { const up = t => p.W.S88DawTracks.toUp(s.tracks[t].level); return [
    !near(up(BASS), 78, 2) && 'the bass is not down', !near(up(PAD), 68, 2) && 'the pad is not where it was wanted', s.tracks[KEYS].pan > -30 && 'the keys are not at the left', s.tracks[TEXTURE].pan < 30 && 'the texture is not at the right',
    !(s.tracks[DRUMS].out === 1 && s.tracks[PERC].out === 1) && 'the drums are not one group', !(s.groups?.[0] && near(p.W.S88DawTracks.toUp(s.groups[0].level), 80, 2)) && 'the group is not down']; } },

  { id: 'duck', asks: 'The bass makes room for the kick; too much, so less; then the pad does too', way: [
    ['the bass ducks under the kick', async (p, phone) => { await effect(p, phone, BASS, 'duck'); if (p.menu().length) await p.choose(/drums/i); }],
    ['is it the right thing', async (p, phone) => { // (what came instead is taken off again, and it is looked for in the list)
      if (ducks(p.S(), BASS)) return; await p.press(phone ? 'mx.back' : 'undo'); if (inserts(p.S(), BASS).length) { await strip(p, phone, BASS); await off(p, BASS); }
      await strip(p, phone, BASS); await p.press('mxt1.add'); await p.choose(/make room/i); await p.choose(/drums/i); }],
    ['less of it', async p => { await deeper(p, BASS, 35); }],
    ['the pad too', async (p, phone) => { await strip(p, phone, PAD); await p.press('mxt3.add'); await (p.words().some(w => /make room/i.test(w)) ? p.choose(/make room/i) : p.type('room for')); await p.choose(/drums/i); }],
  ], lacks: s => [!ducks(s, BASS) && 'the bass does not duck under the drums', ducks(s, BASS) && !(ducks(s, BASS).keyPad === 0) && 'it hears the whole kit, not the kick', ducks(s, BASS)?.p[0] > 45 && 'it still ducks too far', !ducks(s, PAD) && 'the pad does not duck', inserts(s, BASS).length > 1 && 'something that was not wanted is left on the bass'] },

  { id: 'space', asks: 'The voice in a hall; too wet, so less; then an echo on the voice alone, and no hall', way: [
    ['the voice into the hall', send(VOICE, 2, 45)], ['less of it', send(VOICE, 2, 25)],
    ['an echo of its own', async (p, phone) => { await effect(p, phone, VOICE, 'echo'); }],
    ['quieter than that', async p => { await wetness(p, VOICE, 20); }],
    ['and the hall away', send(VOICE, 2, 0)],
  ], lacks: s => [s.tracks[VOICE].sends[2] > 1 && 'it is still in the hall', !inserts(s, VOICE).some(x => /ECHO/.test(x.type)) && 'it has no echo', inserts(s, VOICE).some(x => /ECHO/.test(x.type) && x.mix > 25) && 'the echo is too loud'] },

  { id: 'before', asks: 'Try the mix another way, hear it against what it was, twice, and keep what it was', way: [
    ['remember this one', async (p, phone, A) => { await compare(p, 0); }],
    ['the bass up', level(BASS, 98)], ['the voice down', level(VOICE, 70)], ['the lead to the left', pan(LEAD, -40)],
    ['hear it as it was', async (p, phone) => { await compare(p, 0); p.heard = [p.S().tracks[BASS].level]; }],
    ['hear the new one', async (p, phone) => { await compare(p, 1); p.heard?.push(p.S().tracks[BASS].level); }],
    ['no: as it was', async (p, phone) => { await compare(p, 0); }],
  ], lacks: (s, was, p) => [new Set(p.heard).size !== 2 && 'the two were not heard one against the other', s.tracks[BASS].level !== was.tracks[BASS].level && 'the bass is not as it was', s.tracks[LEAD].pan !== was.tracks[LEAD].pan && 'the lead is not as it was'] },
  { id: 'guest', held: true, asks: 'A new lead in a finished mix: another sound, swaying from side to side, in the echo, out of the way of the voice; is the mix better with it? Yes', way: [
    ['remember the mix', async p => { await compare(p, 0); }],
    ['another sound for the lead', async (p, phone) => { await cards(p, phone, LEAD); await replace(p); await p.type('glass'); await closeFinder(p, phone); }],
    ['it sways', async (p, phone) => { await cards(p, phone, LEAD); await wave(p, 3, `tracks.${LEAD}.pan`); }],
    ['into the echo', send(LEAD, 0, 30)],
    ['it makes room for the voice', async (p, phone) => { await strip(p, phone, LEAD); await p.press('mxt5.add'); await p.choose(/make room/i); await p.choose(/voice/i); }],
    ['a little quieter', level(LEAD, 74)],
    ['the mix without it', async p => { await compare(p, 0); p.heard = [p.S().tracks[LEAD].level]; }],
    ['the new one, and it stays', async p => { await compare(p, 1); p.heard?.push(p.S().tracks[LEAD].level); }],
  ], lacks: (s, was, p) => [s.tracks[LEAD].patch.name === was.tracks[LEAD].patch.name && 'it is the old sound', !routes(s, LEAD).some(r => r.dst === 'PAN') && 'it does not sway', !near(s.tracks[LEAD].sends[0], 30, 3) && 'it is not in the echo',
    !inserts(s, LEAD).some(x => x.type === 'USER' && x.key === VOICE) && 'it is in the way of the voice', !near(p.W.S88DawTracks.toUp(s.tracks[LEAD].level), 74, 2) && 'it is not quieter', new Set(p.heard).size !== 2 && 'the two were not heard one against the other'] },
];
rehearse(JOBS).then(() => process.exit(), e => { process.stdout.write(e.stack + '\n'); process.exit(1); });
