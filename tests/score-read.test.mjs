// A MUSICXML FILE READ AS IT IS PLAYED (ui/os/doc/musicxml.js, score-marks.js, note-score.js): ties and slurs by voice, what a
// repeat and its endings carry, grace notes, ornaments under ties, and that a song made from it in the page keeps all of it.
// Small scores written here by hand, a quarter note 12 long.   node tests/score-read.test.mjs
import assert from 'node:assert/strict';
import { writeFileSync, readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { C, M, root } from './hosts-kit.mjs';
const { S88Score: S, S88MusicXml: MX, S88L: L, S88ScoreMarks: Marks, S88Schema: Schema } = window;
await L.presetsReady('patches'); await L.presetsReady('kits');
const lib = { patches: L.loadPresets('patches'), kits: L.loadPresets('kits') }, ok = t => console.log('ok   ' + t);

// ---- a small score
const tag = (name, inside) => inside ? `<${name}>${inside}</${name}>` : '';
/** one note: 'C4' and its length; o: v voice, s staff, tie, slur and orn as signs, chord, grace, hide, dot, dyn */
const nt = (key, d, o = {}) => {
  const m = /^([A-G])(\d)$/.exec(key), ties = [].concat(o.tie || []), slurs = [].concat(o.slur || []);
  const signs = slurs.map(x => `<slur type="${x.split(' ')[0]}" number="${x.split(' ')[1] || 1}"/>`).join('')
    + tag('articulations', o.dot && '<staccato/>') + tag('ornaments', o.orn && `<${o.orn}/>`);
  return `<note${o.hide ? ' print-object="no"' : ''}>${o.grace ? '<grace/>' : ''}${o.chord ? '<chord/>' : ''}`
    + `<pitch><step>${m[1]}</step><octave>${m[2]}</octave></pitch>${o.grace ? '' : `<duration>${d}</duration>`}`
    + ties.map(x => `<tie type="${x}"/>`).join('') + `<voice>${o.v || 1}</voice><staff>${o.s || 1}</staff>${tag('notations', signs)}</note>`;
};
const rest = (d, v = 1) => `<note><rest/><duration>${d}</duration><voice>${v}</voice></note>`;
const back = d => `<backup><duration>${d}</duration></backup>`;
const mark = (x, more = '') => `<direction><direction-type><dynamics><${x}/></dynamics></direction-type>${more}</direction>`;
const say = (text, more = '') => `<direction><direction-type><words>${text}</words></direction-type>${more}</direction>`;
const wedge = x => `<direction><direction-type><wedge type="${x}"/></direction-type></direction>`;
const ending = (n, type, more = '') => `<barline><ending number="${n}" type="${type}"/>${more}</barline>`;
const BACK = '<repeat direction="backward"/>', FORWARD = '<barline location="left"><repeat direction="forward"/></barline>';
const attrs = (beats = 4) => `<attributes><divisions>12</divisions><time><beats>${beats}</beats><beat-type>4</beat-type></time></attributes>`;
/** a score of parts, each a list of bars; a bar is its notes, or [its notes, what its tag says] */
const score = (...parts) => '<score-partwise><part-list>' + parts.map((p, i) => `<score-part id="P${i}"><part-name>${p.name || 'Violin'}</part-name></score-part>`).join('')
  + '</part-list>' + parts.map((p, i) => `<part id="P${i}">` + (p.bars || p).map((b, k) => {
    const [body, at] = [].concat(b); return `<measure number="${k + 1}"${at || ''}>${body}</measure>`; }).join('') + '</part>').join('') + '</score-partwise>';
const read = (bars, opt) => MX.read(score(bars), 'x.xml', opt);
const line = p => p.notes.map(x => [x.t, x.n, x.d]);
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a}, not ${b}`);
const tests = [];
const test = (name, run) => tests.push([name, run]);

// ---- ties and slurs
test('two voices tie the same key, each to its own', () => {
  const p = read([attrs() + nt('A4', 48, { tie: 'start' }) + back(24) + nt('A4', 24, { v: 2, tie: 'start' }),
    nt('A4', 12, { tie: 'stop' }) + rest(36) + back(48) + nt('A4', 48, { v: 2, tie: 'stop' })]).parts[0];
  assert.deepEqual(line(p), [[0, 69, 5], [2, 69, 6]]);
});
test('a tie goes on from one staff to the other', () => {
  const parts = read([attrs() + nt('C4', 48, { tie: 'start' }), nt('C4', 48, { tie: 'stop', s: 2 })]).parts;
  assert.deepEqual(parts.map(line), [[[0, 60, 8]]]);
});
test('a slur over two staves is one, and another voice with its number is not ended by it', () => {
  const parts = read([attrs() + nt('C5', 12, { slur: 'start' }) + nt('B4', 12) + nt('A3', 12, { s: 2 }) + nt('G3', 12, { s: 2, slur: 'stop' })
    + back(48) + nt('C4', 12, { v: 2, slur: 'start' }) + nt('D4', 12, { v: 2, slur: 'stop' }) + nt('E4', 24, { v: 2 })]).parts;
  const j = n => parts.flatMap(p => p.notes).find(x => x.n === n).j;
  assert.deepEqual([71, 57, 55].map(j), [1, 1, 1], 'the line that crosses'); assert.deepEqual([62, 64].map(j), [1, 2], 'the lower voice');
  const two = read([attrs() + nt('C5', 12, { slur: 'start' }) + nt('B4', 12) + back(24) + nt('C4', 12, { v: 2, slur: 'start' }) + nt('D4', 12, { v: 2, slur: 'stop' })
    + nt('E5', 12) + nt('F5', 12, { slur: 'stop' })]).parts[0].notes;
  assert.deepEqual([76, 77].map(n => two.find(x => x.n === n).j), [1, 1], 'still under the first slur');
});
test('voices numbered afresh on each staff are not one voice', () => {
  const parts = read([attrs() + nt('C5', 12, { slur: 'start' }) + nt('D5', 12) + nt('E5', 12) + nt('F5', 12, { slur: 'stop' })
    + back(48) + nt('C3', 24, { s: 2 }) + nt('D3', 24, { s: 2 })]).parts;
  assert.deepEqual(parts[1].notes.map(x => x.j), [2, 2]);
});

// ---- repeats and endings
const twice = (one, two, more = '') => [attrs() + mark('p', '<sound tempo="60"/>') + nt('C4', 48), FORWARD + nt('D4', 48),
  ending(1, 'start') + one + nt('E4', 48) + ending(1, 'stop', BACK), ending(2, 'start') + two + nt('F4', 48) + ending(2, 'stop'), more + nt('G4', 48)];
test('what the first ending says is not carried into the second, nor back to the beginning of the repeat', () => {
  const sc = read(twice(mark('ff', '<sound tempo="40"/>'), '')), v = sc.parts[0].notes.map(x => x.v);
  assert.deepEqual(v, [54, 54, 104, 54, 54, 54]);
  const at = t => sc.tempos.filter(x => x.t <= t + 1e-6).pop().bpm;
  assert.deepEqual([0, 4, 8, 12, 16, 20].map(at), [60, 60, 40, 60, 60, 60]);
  const swell = sc.parts[0].swell; assert.ok(!swell.some(([t, q]) => t > 12.01 && q !== 54), JSON.stringify(swell));
});
test('a rit. in the first ending is over where the music goes back', () => {
  const sc = read(twice(say('rit.'), '')), at = t => sc.tempos.filter(x => x.t <= t + 1e-6).pop().bpm;
  assert.ok(at(11.5) < 50); assert.equal(at(12), 60); assert.equal(at(16), 60);
});
test('only the first note after a jump has a new stroke', () => {
  const sc = read([attrs() + FORWARD + nt('C4', 12, { slur: 'start' }) + nt('D4', 12) + nt('E4', 12) + nt('F4', 12),
    ending(1, 'start') + nt('G4', 48, { slur: 'stop' }) + ending(1, 'stop', BACK),
    ending(2, 'start') + nt('A4', 12, { slur: 'start 2' }) + nt('B4', 12) + nt('C5', 24, { slur: 'stop 2' }) + ending(2, 'stop')]);
  assert.deepEqual(sc.parts[0].notes.slice(-3).map(x => x.j), [2, 1, 1]);
});

// ---- grace notes, hidden notes, ornaments
test('a grace note belongs to its voice, waits over a bar line, and is not struck with its note', () => {
  const p = read([attrs() + nt('C5', 48) + nt('D5', 0, { grace: true, v: 1 }) + back(48) + nt('C4', 48, { v: 2 }), nt('E5', 48) + back(48) + nt('G4', 48, { v: 2 })]).parts[0].notes;
  const g = p.find(x => x.n === 74); assert.ok(g, 'it is played'); assert.ok(g.t < 4 && g.t > 3.7, 'before the bar: ' + g.t);
  const q = read([attrs() + nt('D5', 0, { grace: true }) + nt('C5', 1) + nt('E5', 1, { chord: true }) + nt('F5', 47)]).parts[0].notes.slice(0, 3);
  assert.deepEqual(q.map(x => x.n), [74, 72, 76]); assert.ok(q[1].t > q[0].t + 0.01, 'one after the other'); assert.equal(q[1].t, q[2].t);
  assert.ok(Math.abs(q[1].t + q[1].d - 1 / 12) < 1e-6, 'and over in time');
});
test('a sign on a hidden note is for the note of its own key', () => {
  const notes = read([attrs() + nt('C5', 48) + nt('E5', 48, { chord: true }) + back(24) + nt('E5', 24, { v: 2, hide: true, orn: 'turn' })]).parts[0].notes;
  assert.equal(notes.filter(x => x.n === 72).length, 1, 'C is held'); assert.ok(notes.filter(x => x.n === 77).length === 1, 'the turn is on E: ' + notes.map(x => x.n));
});
test('a trill tied over the bar line goes on without another attack', () => {
  const notes = read([attrs() + nt('C5', 48, { tie: 'start', orn: 'trill-mark' }), nt('C5', 48, { tie: 'stop' })]).parts[0].notes, last = notes[notes.length - 1];
  assert.ok(last.t < 4 && Math.abs(last.t + last.d - 8) < 1e-6, 'the last note is held: ' + [last.t, last.d]);
});

// ---- marks and words
test('a loudness said for playback alone is heard', () => {
  assert.deepEqual(read([attrs() + '<sound dynamics="50"/>' + nt('C5', 24) + '<sound dynamics="100"/>' + nt('D5', 24)]).parts[0].notes.map(x => x.v), [45, 90]);
});
test('strings do not hurry, nor does ritmico slow', () => {
  for (const word of ['strings', 'tutti strings', 'on the G string', 'ritmico', 'ritornello']) assert.equal(Marks.tempoWords([{ t: 4, text: word }], [], [0], 40).length, 0, word);
  for (const word of ['string.', 'stringendo', 'poco string.', 'rit.', 'ritard.', 'accel.']) assert.ok(Marks.tempoWords([{ t: 4, text: word }], [], [0], 40).length, word);
});
test('a later movement that begins with an upbeat keeps it short', () => {
  const bars = ['1', '2', '3', '1', '2'].map((n, i) => `<measure number="${n}">${i ? '' : attrs()}${nt('C5', i === 3 ? 12 : 48)}</measure>`).join('');
  const file = `<score-partwise><part-list><score-part id="P"><part-name>Violin</part-name></score-part></part-list><part id="P">${bars}</part></score-partwise>`;
  assert.deepEqual(MX.read(file, '', { movement: 2 }).bars.map(b => b.len), [1, 4]);
});

// ---- what the hands do
const hows = p => p.notes.map(x => x.how || 0);
test('pizz., arco and con sord. as they are said, in brackets or in other words', () => {
  const says = text => Marks.hands(text);
  for (const word of ['pizz.', 'Pizzicato', '[pizz]].', 'pizz. e dolce', 'arco, poi pizz.']) assert.deepEqual(says(word), { plucks: true }, word);
  for (const word of ['arco', '[arco]', "coll'arco", 'pizz. poi arco']) assert.deepEqual(says(word), { plucks: false }, word);
  for (const word of ['con sord.', 'con sordino', 'sord.', 'avec sourdine', 'mettez la sourdine', 'mit Dämpfer']) assert.deepEqual(says(word), { muted: true }, word);
  for (const word of ['senza sord.', 'via sordino', 'sans sourdine', 'ôtez la sourdine', 'ohne Dämpfer', 'mutes off']) assert.deepEqual(says(word), { muted: false }, word);
  assert.deepEqual(says('arco con sord.'), { plucks: false, muted: true });
  for (const word of ['quasi pizz.', 'dolce', 'marcato', 'arcadian']) assert.equal(says(word), null, word);
});
test('a plucked note is under no slur, is lifted by no dot and rings its whole length', () => {
  const n = read([attrs() + nt('C5', 12) + say('pizz.') + nt('D5', 12, { dot: true }) + nt('E5', 12) + say('arco') + nt('F5', 12, { dot: true })]).parts[0].notes;
  assert.deepEqual(n.map(x => x.how || 0), [0, 4, 4, 0]); assert.deepEqual(n.map(x => x.j), [2, 0, 0, 3]);
  near(n[1].d, 1, 1e-6, 'the whole of it'); assert.ok(n[3].d < 0.7, 'the bow is short');
});
test('what a file tells a machine is enough, and each part has its own hands', () => {
  const sc = MX.read(score([attrs() + '<sound pizzicato="yes"/>' + nt('C5', 24) + '<sound pizzicato="no"/>' + nt('D5', 24)],
    [attrs() + '<sound><play><mute>on</mute></play></sound>' + nt('C4', 24) + '<sound><play><mute>off</mute></play></sound>' + nt('D4', 24)], [attrs() + nt('C3', 48)]), 'x.xml');
  assert.deepEqual(sc.parts.map(hows), [[4, 0], [8, 0], [0]]);
});
test('going back is going back to the bow, or the finger, of that bar', () => {
  const p = read([attrs() + nt('C4', 48), FORWARD + nt('D4', 48), say('pizz.') + nt('E4', 48) + `<barline>${BACK}</barline>`, nt('F4', 48)]).parts[0];
  assert.deepEqual(p.notes.map(x => [x.n, x.how || 0]), [[60, 0], [62, 0], [64, 4], [62, 0], [64, 4], [65, 4]]);
});
test('a new movement begins with the bow and no mute', () => {
  const numbers = ['1', '2', '3', '1', '2'], bar = i => (i ? '' : attrs() + say('con sord.')) + (i === 2 ? say('pizz.') : i === 4 ? say('pizz.') : '') + nt('C5', 48);
  const file = '<score-partwise><part-list><score-part id="P"><part-name>Violin</part-name></score-part></part-list><part id="P">'
    + numbers.map((n, i) => `<measure number="${n}">${bar(i)}</measure>`).join('') + '</part></score-partwise>';
  assert.deepEqual(hows(MX.read(file, 'x.xml').parts[0]), [8, 8, 12, 0, 4]);
});
test('a song made of it, and a page made of that, say it too, whatever sound it is on', () => {
  const bars = [attrs() + say('con sord.') + nt('C5', 24) + say('pizz.') + nt('D5', 24), nt('E5', 24) + say('arco') + nt('F5', 12) + say('senza sord.') + nt('G5', 12)];
  const made = S.toSong(MX.read(score(bars, { name: 'Piano', bars }), 'x.xml'), lib).song; assert.deepEqual(Schema.validate(Schema.migrate(JSON.parse(JSON.stringify(made)))), []);
  const j = made.tracks.map(t => t.patterns.flatMap(p => p.notes.map(x => (x.j || 0) & 12)));
  assert.deepEqual(j, [[8, 12, 12, 8, 0], [8, 12, 12, 8, 0]]);
  assert.ok(made.tracks[1].patterns.every(p => p.notes.every(x => !((x.j || 0) & 3))), 'with no bow there are no strokes to tell');
  const page = MX.write(S.fromSong(made)).text;
  assert.deepEqual(hows(MX.read(page, 'y.xml').parts[0]), [8, 12, 12, 8, 0], page);
});

test('in a score of many parts those who pluck are players who can, and the marks stay', () => {
  const pizz = [attrs() + say('pizz.') + nt('C5', 24) + say('arco') + nt('D5', 24)], plain = [attrs() + nt('C4', 48)];
  const names = ['Violin', 'Violin 2', 'Viola', 'Violoncello', 'Contrabass', 'Flute', 'Oboe', 'Clarinet', 'Bassoon'];
  const made = S.toSong(MX.read(score(...names.map((name, i) => ({ name, bars: i === 0 || i === 5 ? pizz : plain }))), 'x.xml'), lib).song;
  const hands = t => t.patterns.flatMap(p => p.notes.map(x => (x.j || 0) & 12)), model = t => t.patch?.instrument?.family === 'model' || !!t.patch?.ops?.some(o => o.type === 'PHYS');
  assert.deepEqual(hands(made.tracks[0]), [4, 0]); assert.ok(model(made.tracks[0]), made.tracks[0].patch.name);
  assert.ok(!model(made.tracks[1]), 'a light sound for one who only bows: ' + made.tracks[1].patch.name);
  assert.deepEqual(hands(made.tracks[5]), [4, 0]);
});

// ---- and the song made of it in the page
test('a note is written, changed and drawn with what the hands do', async () => {
  await C.exec('song.init', {}, { confirmed: true });
  await C.exec('track.select', { t: 1 }); // Track zero is the drum kit.
  const now = () => { const t = M.song.tracks[1]; return t.patterns[t.cur || 0].notes.map(x => x.j || 0); };
  await C.exec('notes.put', { notes: [{ s: 0, n: 67, j: 4 }, { s: 4, n: 67, j: 14 }] }); assert.deepEqual(now(), [4, 14]);
  await C.exec('notes.set', { to: [[0, { j: 13 }]] }); assert.deepEqual(now(), [13, 14]);
  await C.exec('note.add', { notes: [{ s: 8, n: 67, j: 8 }] }); assert.deepEqual(now(), [13, 14, 8]);
});
const bowed = (name, bar) => ({ name, bars: Array.from({ length: 16 }, (_, k) => (k ? '' : attrs() + mark('p')) + bar(k)) });
const under = name => bowed(name, () => nt('G3', 24) + nt('F3', 24, { dot: true }));
const tune = k => (k === 6 ? wedge('crescendo') : k === 8 ? wedge('stop') + mark('f') : '') + nt('CEGE'[k % 4] + '5', 12, { slur: 'start' })
  + nt('D5', 12) + nt('D5', 12, { slur: 'stop' }) + nt(k % 4 === 3 ? 'C5' : 'F5', 12);
const quartet = () => score(bowed('Violin I', tune), under('Violin II'), under('Viola'), under('Violoncello'));
test('a quartet opened in the page keeps its strokes, phrases, tune and swells, and through being saved', async () => {
  await C.exec('song.init', {}, { confirmed: true }); await C.exec('song.import', { text: quartet(), name: 'q.musicxml' });
  const s = Schema.migrate(JSON.parse(JSON.stringify(M.song))); assert.deepEqual(Schema.validate(s), []);
  const all = s.tracks.map(t => t.patterns.flatMap(p => p.notes));
  assert.ok(all[0].some(x => x.j === 1), 'slurred on one key'); assert.ok(all[0].some(x => x.j === 2), 'a stroke of its own'); assert.ok(all[1].some(x => x.j === 3), 'lifted');
  assert.ok(s.play && s.play.amount === 50); const ph = s.play.phrases; assert.ok(ph.length >= 6, 'phrases: ' + ph); assert.equal(ph[ph.length - 1], 256);
  assert.equal(s.play.tune[0][1], 0, 'the first violin'); assert.ok(s.play.loud[0].length, 'the crescendo'); assert.equal(s.play.loud[1].length, 0);
});
test('a file that is a performance is left as it was played', () => {
  const dyn = [40, 55, 62, 71, 84, 97, 103, 60], text = score([attrs() + dyn.map((v, i) => nt(i % 2 ? 'C5' : 'D5', 6).replace('<note', `<note dynamics="${v}"`)).join('')]);
  assert.equal(S.toSong(MX.read(text, 'x.xml'), lib).song.play, undefined);
});
test('a tempo inside a bar is at its place for the engine as for the page', () => {
  const s = S.toSong(read([attrs() + '<sound tempo="60"/>' + nt('C5', 12) + '<sound tempo="90"/>' + nt('D5', 12) + '<sound tempo="50"/>' + nt('E5', 24), nt('C5', 48)]), lib).song;
  assert.deepEqual(s.tempo.map(p => [p.bar, p.bpm, p.to]), [[0, 60, 'HOLD'], [0.25, 90, 'HOLD'], [0.5, 50, 'HOLD']]);
});

test('seeded damaged scores finish within one second and leave the song alone',async()=>{
  const {Worker} = await import('node:worker_threads');
  const timers = await import('node:timers');
  const worker = new Worker(new URL('./score-mutations.mjs',import.meta.url));
  let timer;
  try {
    await new Promise((resolve,reject)=>{
      worker.on('error',reject);
      worker.on('exit',code=>reject(Error('reader exited early '+code)));
      worker.on('message',n=>{
        timers.clearTimeout(timer);
        if (typeof n==='number')
          timer = timers.setTimeout(()=>reject(Error('reader stuck on file '+n)),1000);
        else { console.log(n); resolve(); }
      });
    });
  } finally {
    timers.clearTimeout(timer);
    await worker.terminate();
  }
});

test('what notation programs really write is read, not refused',()=>{
  const plain = read([attrs()+nt('C4',48)]), one = (body,head=attrs()) => read([head+body]);
  const voiced = v => nt('C4',48).replace(/<voice>[^<]*/,'<voice>'+v);
  for (const v of ['soprano','1a','0']) assert.deepEqual(line(one(voiced(v)).parts[0]),line(plain.parts[0]));
  const at = x => one(`<direction><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${x}</per-minute></metronome></direction-type></direction>`+nt('C4',48)).tempos[0].bpm;
  assert.deepEqual(['108-112','ca. 120','96'].map(at),[108,120,96]);
  assert.equal(one('<sound tempo="0"/>'+nt('C4',48)).parts[0].notes.length,1);
  const roll = nt('C4',48,{orn:'x'}).replace('<x/>','<tremolo type="single">5</tremolo>');
  assert(one(roll).parts[0].notes.length>=64);
  const text = score([attrs()+nt('C4',48)]);
  for (const [tag,v] of [['midi-program',0],['midi-channel',0]])
    assert.equal(MX.read(text.replace('</score-part>',`<midi-instrument id="I"><${tag}>${v}</${tag}></midi-instrument></score-part>`)).parts[0].notes.length,1);
  const bar = nt('C4',1).repeat(48), big = Array.from({length:32},()=>Array.from({length:52},(_,k)=>(k?'':attrs())+bar));
  const start = performance.now(), sum = MX.read(score(...big)).parts.reduce((n,p)=>n+p.notes.length,0);
  assert.equal(sum,32*52*48); assert(performance.now()-start<5000);
});

test('a song with words and a long set of instruments is read, not refused',()=>{
  const F = window.S88MidiFile, vowels = ['la','lo','li'];
  const tracks = Array.from({length:5},(_,t)=>({name:'T'+t,events:Array.from({length:4000},(_,i)=>[
    ...(!t && i<600 ? [{at:i*240,b:[255,5,2,...Buffer.from(vowels[i%3])]}] : []),
    {at:i*240,b:[144+t,60+t,100]},{at:i*240+200,b:[128+t,60+t,0]}]).flat()}));
  const sung = F.read(F.file(tracks));
  assert.equal(sung.parts.length,5); assert.equal(sung.parts[0].notes.filter(n=>n.w).length,600);
  const many = Array.from({length:16},(_,t)=>({name:'M'+t,events:Array.from({length:7},(_,i)=>[
    {at:i*960,b:[192+(t===9?0:t),i]},{at:i*960,b:[144+(t===9?0:t),60,100]},{at:i*960+900,b:[128+(t===9?0:t),60,0]}]).flat()}));
  const wide = F.read(F.file(many)); assert.equal(wide.parts.length,112);
  assert(S.toSong(wide,lib).song.tracks.length>0);
});

test('a picture named first in the archive is passed over, and damage is called damage',async()=>{
  const Z = window.S88Zip, root = (p,m)=>`<rootfile full-path="${p}" media-type="${m}"/>`;
  const files = [{name:'META-INF/container.xml',data:'<container><rootfiles>'+root('cover.png','image/png')+
    root('s.musicxml','application/vnd.recordare.musicxml+xml')+'</rootfiles></container>'},
    {name:'cover.png',data:'x'},{name:'s.musicxml',data:score([attrs()+nt('C4',48).repeat(9)])}];
  const b = await Z.writeAsync(files); assert((await MX.open(b)).parts[0].notes.length);
  const e = Z.open ? new TextDecoder('latin1').decode(b).lastIndexOf('s.musicxml',b.length/2) : 0;
  const hurt = b.slice(); for (let i=0;i<12;i++) hurt[e+14+i]^=255;
  await assert.rejects(MX.open(hurt),/damaged/);
});

test('a hairpin that ends at a note does not cut it short, and a wedge over a note does',()=>{
  const n = (step, more = '') => `<note><pitch><step>${step}</step><octave>4</octave></pitch><duration>1</duration><voice>1</voice>${more}</note>`, pin = type => `<direction><direction-type><wedge type="${type}"/></direction-type></direction>`;
  const read = MX.read(`<score-partwise version="4.0"><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1"><measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>${pin('crescendo') + n('C') + pin('stop') + n('D') + n('E', '<notations><articulations><staccatissimo/></articulations></notations>') + n('F')}</measure></part></score-partwise>`);
  assert.deepEqual(read.parts[0].notes.map(x => x.d), [1, 1, 0.4, 1]);
});
test('140000 overlapping MIDI notes and truncated events',()=>{
  const F = window.S88MidiFile, count = 140000;
  const head = F.file([{name:'Long',events:[]}]);
  const b = new Uint8Array(head.length+8*count);
  b.set(head.subarray(0,-4));
  let at = head.length-4;
  for (const kind of [144,128]) for (let i=0;i<count;i++) {
    b.set([kind===128 && !i ? 1 : 0,kind,60,100],at);
    at += 4;
  }
  b.set([0,255,47,0],at);
  new DataView(b.buffer).setUint32(18,b.length-22);
  b[9] = 2;
  const start = process.hrtime.bigint();
  const score = F.read(b);
  console.log('MIDI ms',Number(process.hrtime.bigint()-start)/1e6);
  assert.equal(score.parts[0].notes.length,count);
  assert.equal(score.parts[0].notes.at(-1).d,.005);
  for (const tail of [[0,255,1,16],[0,240,16,0],[0,247,128,128],[0,255,1,128]]) {
    const file = F.file([{name:'A',events:[]},{name:'B',events:[]}]);
    file.set(tail,18+4+new DataView(file.buffer).getUint32(18)-4);
    assert(F.read(file).left.some(x=>x.includes('damaged')));
  }
});

test('a score archive reads only its declared root and enforces a shared limit',async()=>{
  const Z = window.S88Zip, path = 'A&B.xml';
  const container = '<container><rootfiles><!-- full-path="bad.xml" -->'+
    '<rootfile full-path="/A&amp;B.xml"/></rootfiles></container>';
  const entries = [
    {name:'META-INF/container.xml',data:container},
    {name:path,data:score([attrs()+nt('C4',12)])},
    {name:'bad.xml',data:'x'.repeat(2000000)}
  ];
  const packed = await Z.writeAsync(entries);
  assert.equal((await MX.open(packed,'',{maxBytes:1024})).parts[0].notes[0].n,60);
  for (const name of ['../bad','a\\..\\bad','bad\0file'])
    assert.throws(()=>Z.read(Z.write([{name,data:'bad'}])),/ZIP/);
  const over = await Z.writeAsync(['a','b'].map(name=>({name,data:'x'.repeat(800)})));
  const limits = {maxBytes:1024,maxTotalBytes:1024};
  await assert.rejects(Z.readAsync(over,limits),/too big/);
  assert.throws(()=>Z.read(over,limits),/too big/);
  const forged = await Z.writeAsync(entries.slice(2));
  const v = new DataView(forged.buffer);
  v.setUint32(v.getUint32(forged.length-6,true)+24,100,true);
  assert.throws(()=>Z.read(forged,limits),/too big/);
  await assert.rejects(Z.readAsync(forged,limits),/too big/);
  const commented = new Uint8Array(over.length+22);
  commented.set(over);
  commented[over.length-2] = 22;
  commented.set([80,75,5,6],over.length);
  assert.equal(Z.read(commented).size,2);
  const d = new DataView(over.buffer), cd = d.getUint32(over.length-6,true);
  d.setUint32(cd+47+42,0,true);
  assert.throws(()=>Z.read(over),/ZIP/);
});

let bad = 0; const only = process.argv[2];
for (const [name, run] of tests) if (!only || name.includes(only)) try { await run(); ok(name); } catch (e) { ++bad; console.log('FAIL ' + name + '\n     ' + String(e.message).split('\n').slice(0, 6).join('\n     ')); }
console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
