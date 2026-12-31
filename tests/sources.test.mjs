import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { document, ledger, scan, validate } from '../tools/sources/check.mjs';
import { checkPages, instrumentIds } from '../tools/sources/pages.mjs';

const data = ledger();
assert.deepEqual(validate(data), []);
assert.equal(document(data), readFileSync(new URL('../docs/SOUND-SOURCES.md', import.meta.url), 'utf8'));

const bad = structuredClone(data);
const phil = bad.sources.find(s => s.id === 'phil');
assert.ok(phil);
phil.license = '';
bad.uses = bad.uses.filter(u => !['spl-violin', 'neural9-morph', 'drum-38', 'gm-2'].includes(u.id));
assert.ok(bad.uses[0]);
bad.uses[0].sources.push('unlisted');
const errors = validate(bad).join('\n');
for (const item of ['phil missing license', 'violin.spl', 'neural9-morph.bin', 'drum-38', 'gm-2', 'unlisted'])
  assert.ok(errors.includes(item), item);

const reader = 'read("/Library/Application Support/Logic/EXS Factory Samples/Piano")';
const flag = { group: 'Evaluation', tool: 'tools/listen.py', allowCommercial: 'listen' };
assert.ok(scan(flag.tool, reader, []).length);
assert.deepEqual(scan(flag.tool, reader, [flag]), []);
assert.ok(scan('tools/train.py', reader, [{ ...flag, tool: 'tools/train.py' }]).length);
assert.ok(scan('tools/fit/train.py', "heard.library_index('oud')", []).length);
assert.ok(scan('tools/fit/guess.mjs', "learn([...kept('judge')])", data.uses).length);

// Keep historical pluck inputs visible through SPL and GM without a live sampler exception.
const installed = ['sitar', 'oud', 'koto', 'dulcimer', 'muted', 'harmonics', 'fretless', 'slap', 'pop'];
const inherited = data.uses.filter(u => installed.some(n => u.via === 'pluck-' + n));
// The named oud, gayageum and santur share these profiles too.
assert.equal(inherited.length, 19);
for (const id of ['spl-oud', 'spl-gayageum', 'spl-santur'])
  assert.ok(inherited.some(u => u.id === id), id);
for (const use of [...installed.map(n => data.uses.find(u => u.id === 'pluck-' + n)), ...inherited]) {
  assert.ok(use);
  assert.ok(use.sources.includes('gb'), use.id);
  assert.equal(use.verdict, 'must be redone', use.id);
  assert.ok(!use.allowCommercial, use.id);
}
const sitar = data.uses.find(u => u.id === 'pluck-sitar');
assert.ok(sitar);
assert.ok(sitar.sources.includes('sitar'));
assert.ok(scan('tools/pluck/refs.py', "heard.library_load(path)", data.uses).length);
const winds = new Set(['soprano-sax', 'alto-sax', 'tenor-sax', 'baritone-sax', 'oboe',
  'english-horn', 'bassoon', 'contrabassoon', 'trumpet', 'trombone', 'french-horn',
  'tuba', 'brass-section', 'muted-trumpet']);
for (const row of data.uses.filter(r => winds.has(r.id) || (r.via !== undefined && winds.has(r.via)))) {
  assert.ok(row.sources.includes('cd'), row.id);
  assert.equal(row.verdict, 'must be redone', row.id);
  assert.equal(row.sources.includes('phil'), ['english-horn', 'bassoon', 'contrabassoon']
    .includes(winds.has(row.id) ? row.id : (row.via ?? '')), row.id);
}
for (const id of ['gestures', 'wind-player']) {
  const row = data.uses.find(r => r.id === id);
  assert.ok(row);
  assert.equal(row.verdict, 'own terms');
  assert.ok(row.sources.includes('phil'));
}

// Per-instrument source pages cover every modeled instrument in kits/instrument-kit/instruments.json.
const ids = instrumentIds();
assert.equal(ids.length, 170);
assert.deepEqual(checkPages(data, ids), []);
/** @type {{ sources: { id: string; open?: boolean; verdict?: string }[] }} */
const guessSources = JSON.parse(readFileSync(new URL('../tools/fit/guess-sources.json', import.meta.url), 'utf8'));
const panGuess = guessSources.sources.find(s => s.id === 'steelpan');
assert.ok(panGuess);
assert.equal(panGuess.open, false);
assert.equal(panGuess.verdict, 'unknown');
assert.ok(guessSources.sources.filter(s => s.id !== 'steelpan').every(s => s.open === true && s.verdict === 'open'));
const fit = data.uses.find(r => r.id==='gestures');
assert.ok(fit);
assert.deepEqual(fit.direct,['phil','iowa','tiny','vsco']);
assert.deepEqual(fit.sources,fit.direct);
assert.equal(data.uses.find(r=>r.id==='touch')?.verdict,'must be redone');

// Player evidence stays checkable without the study library.
/** @param {string} path */
const read = path => readFileSync(new URL('../'+path, import.meta.url), 'utf8');

// Follow the actual oscillators. HAND and WILD both have a model called CLAPS.
const voices = JSON.parse(read('tools/model-lab-voices.json'));
const byId = new Map(data.uses.map(row => [row.id, row]));
/** @type {[string, string, number, string][]} */
const sourceRoutes = [
  ['handclaps', 'HAND', 0, 'vcsl'], ['finger-snaps', 'HAND', 1, 'vcsl'], ['tap-shoes', 'HAND', 2, 'vcsl'],
  ['slow-handclap', 'WILD', 16, 'film'], ['applause', 'WILD', 16, 'film'],
  ['bandoneon', 'PHYS', 13, 'tiny'], ['melodica', 'PHYS', 32, 'tiny'],
  ['clarinet', 'WIND', 8, 'iowa'], ['bass-clarinet', 'WIND', 9, 'iowa'],
  ['flute', 'WIND', 10, 'iowa'], ['piccolo', 'WIND', 11, 'vsco'],
];
for (const [id, type, wave, source] of sourceRoutes) {
  assert.deepEqual([voices[id].type, voices[id].wave], [type, wave], id);
  const row = byId.get('spl-' + id);
  assert.deepEqual(row?.sources, [source], id);
  assert.deepEqual(byId.get(row?.via ?? '')?.sources, [source], id);
}
assert.deepEqual(byId.get('Unit crowd')?.sources, ['red']);

// d9c0a571f adapted the accordion's endpoints to the shorter keyboard.
const free = JSON.parse(read('tools/fit/fitted/FREE.json'));
const { FREE_RAD } = JSON.parse(read('tools/fit/radiation.json'));
assert.deepEqual(FREE_RAD[3].bands, FREE_RAD[0].bands);
for (const name of ['REST', 'SIZE', 'MASS', 'EVEN']) {
  const { rows } = free.params[name];
  const [low, high] = rows[0];
  for (const [i, key] of [53, 89].entries()) {
    const expected = low + (high - low) * (key - 28) / (108 - 28);
    assert.ok(Math.abs(rows[3][i] - expected) <= 0.00005, name);
  }
}

/** @param {string} file */
const table = file => read('tools/listen/open/'+file+'.tsv').trimEnd().split('\n').slice(1);
const inputs = new Set();
for (const line of table('inputs')) {
  const [source, hash = '', file = ''] = line.split('\t');
  const s = data.sources.find(entry => entry.id === source);
  assert.ok(s && s.verdict === 'open' && s.terms_read && s.touchEvidence === 'tools/listen/open/inputs.tsv');
  assert.match(hash, /^[\da-f]{64}$/);
  assert.match(file, /^(keys|strings|winds-iowa|open-more|open-sfz)\//);
  assert.ok(!file.split('/').includes('..'));
  inputs.add(source);
}
const comparison = table('comparison');
assert.equal(comparison.length, 270);
const proposals = [];
const gesture = read('src/stellate88/GestureFit.h');
const times = [0,15,35,65,110,170,250,350];
assert.ok(gesture.includes('gestureMs[] = {' + times.join(', ') + '}'));
const curves = [...gesture.matchAll(/\/\/ ([^\n]+)\n +\{([^}]+)\},\n +\{([^}]+)\}/g)];
assert.equal(curves.length,10);
const previous = table('previous');
assert.equal(previous.length,20);
assert.equal(createHash('sha256').update(read('tools/listen/open/previous.tsv')).digest('hex'),
  '4dcec117a4fafefb2dcaa80b49fd220219759a6e4cee884e2eba35d9faa57cbd');
const limits = table('slope-limits');
assert.equal(limits.length,17);
let measured = 0;
let adopted = 0;
const celloTrial = [
  0.1598263, 0.1997040, 0.2529159, 0.3392249, 0.4806748, 0.5746569, 0.6875393, 0.7774924,
  0.2015598, 0.2984304, 0.3943413, 0.5014078, 0.6175279, 0.6697413, 0.7232198, 0.8326203
];
assert.deepEqual(table('listening'), [
  ...['flute','oboe','trumpet'].map(name=>name+'\t0\t4\t0\tuse open'),
  'violin\t0\t1\t3\tuse open',
  'cello\t2\t2\t0\topen declined by ear'
]);
// The comparison generator never writes this fixture. Recheck each ID even if
// an inside/outside swap would leave the totals untouched.
/** @type {Map<string, string>} */
const expected = new Map();
for (const line of read('tests/touch-verdicts.tsv').trimEnd().split('\n').slice(1)) {
  const [id,verdict,decision] = line.split('\t');
  assert.ok(id && verdict && decision && !expected.has(id));
  expected.set(id,verdict+'\t'+decision);
}
assert.equal(expected.size,270);

// Source snapshots also catch edits made before rebuilding the WASM. Ignore
// comments and formatting. Re-render engine.tsv before reviewing a change.
const snapshots = {
  'Touch.h': '8182a07488d844b89b7ee2b59aaf49c924417febd43e7b81761eb92535dce0f8',
  'BowPlayer.h': '1ff45401669d6c2b7ebd8cafcf226179a863c4cd9ecf818065e910247bbbfaee',
  'KindVoice.cpp': 'd1de536306f8af35d2bfc4a68b8e623dec61aa6375c19cabdd63e173082e2bdf',
  'Performer.h': '4d398f37c1b942bcefd0668dfb2376971d5e44f4213845c96376480ddfdde383',
  'BuiltKind.cpp': '65c429e14e67d000d127ef22cc7e43e04f012b22e7ce9990f173aeb5ae3cfd3f',
  'Brass.cpp': '122c274ec62c3f501dbb3f711f1fd068e47530226733204f5b4ecfa29ca34940',
  'Flue.cpp': '8410df07a3897d922566563f849e631237776ffee59a8e297fcb1fd73fbfb030',
  'Reed.cpp': '4fc739453411579c3a1e0a8a226cbf06b9b32a764ea02ec36653f4ab83904541',
  'Wood.cpp': 'd2d8c70df6385bfe95ac6147274dd397e2e54cecb2d979d8e06276d609bf31bc',
  'Bowed.cpp': '711f8d16130dd07aafb1900245f6ef7ecf0b9e4e62050b211bcd2548582f48f7',
};
for (const [file,hash] of Object.entries(snapshots)) {
  const code = read('src/stellate88/'+file).replace(/\/\/.*|\/\*[\s\S]*?\*\//g,'').replace(/\s+/g,'');
  assert.equal(createHash('sha256').update(code).digest('hex'),hash,file+' changed, remeasure touch');
}
assert.equal(createHash('sha256').update(read('tools/listen/open/engine.tsv')).digest('hex'),
  '28c90a14d3ba09c07fbe9f325da3cc1984d86100efca93a4ffd7791fb733aee8');
const engine = table('engine').flatMap((line,i)=>{
  const [family,measure,,,,,values] = line.split('\t');
  assert.ok(values);
  return values.split(',').map(v=>({family,measure,value:Number(v),location:'engine.tsv#'+(i+2)}));
});
assert.equal(engine.length,110);
const now = read('docs/PLAYER.md').split('\n\n').filter(block=>block.startsWith('|') && block.includes('| Now |'))
  .flatMap(block=>block.split('\n').slice(2).flatMap(line=>line.split('|')[4]?.trim().split(', ') ?? []));
assert.deepEqual(now,engine.map(row=>row.value.toFixed(3)));
const seen = new Set();
for (const [index, line] of comparison.entries()) {
  const [family, measure, point, value, median, low, high, ciLow, ciHigh, status, count, sources, location, decision] = line.split('\t');
  assert.ok(family && measure && point && value && location && status);
  const key = [family,measure,point].join('/');
  assert.ok(!seen.has(key), key);
  seen.add(key);
  assert.equal(status+'\t'+decision,expected.get(key),key);
  let current;
  if (index < 160) {
    const curve = curves[Math.floor(index/16)];
    assert.ok(curve);
    assert.equal(family,curve[1]);
    assert.equal(measure,index%16<8?'soft':'firm');
    assert.equal(point,times[index%8]+' ms');
    assert.equal(location,'GestureFit.h');
    const cells = (curve[index%16<8?2:3] ?? '').split(', ');
    assert.equal(cells.length,8);
    current = Number(cells[index%8]?.replace(/f$/,''));
    const prior = previous[Math.floor(index/8)]?.split('\t');
    assert.deepEqual(prior?.slice(0,2),[family,measure]);
    if (Number(count)>=5 && new Set(sources?.split(',')).size>=2) {
      if (family==='cello') {
        assert.equal(decision,'open declined by ear',key);
        assert.equal(Number(median),celloTrial[index%16],key);
        assert.equal(current,Number(prior?.[2+index%8]),key);
      } else {
        assert.equal(decision,'use open',key);
        assert.equal(current,Number(median),key);
        adopted++;
      }
      if (index%8===0) {
        for (const id of sources?.split(',') ?? []) {
          assert.ok(fit.direct.includes(id),key);
          assert.equal(data.sources.find(s=>s.id===id)?.gestureEvidence,'tools/listen/open/sessions.tsv',key);
        }
        const bound = limits[measured++]?.split('\t');
        assert.deepEqual(bound?.slice(0,2),[family,measure]);
        const y = cells.map(c=>Number(c.replace(/f$/,'')));
        const slopes = times.slice(1).map((t,i)=>
          (Number(y[i+1])-Number(y[i]))/(t-Number(times[i])));
        for (const [i,slope] of slopes.slice(1).entries())
          assert.ok(Math.abs(slope-Number(slopes[i]))<=Number(bound?.[i+2]),key+' bend at '+times[i+1]);
      }
    } else {
      assert.equal(current,Number(prior?.[2+index%8]),key);
    }
  } else {
    const rendered = engine[index-160];
    assert.ok(rendered);
    assert.deepEqual([family,measure,location],[rendered.family,rendered.measure,rendered.location]);
    current = rendered.value;
  }
  assert.equal(current,Number(value),key);
  const n = Number(count);
  const sessions = new Set(sources ? sources.split(',') : []);
  assert.ok(Number.isInteger(n) && n >= sessions.size,key);
  if(!n || measure==='phrase') {
    assert.equal(n,0,key);
    assert.deepEqual([median,low,high,ciLow,ciHigh,sources],['','','','','',''],key);
    assert.equal(status,'no match',key);
    continue;
  }
  assert.ok(median && low && high && ciLow && ciHigh && sessions.size,key);
  for(const session of sessions) assert.ok(inputs.has(session.replace(/-\d+$/,'')),key);
  assert.ok(Number(low)<=Number(median) && Number(median)<=Number(high),key);
  assert.ok(Number(ciLow)<=Number(median) && Number(median)<=Number(ciHigh),key);
  if (family==='oboe' && index<160 && index%8<4) {
    assert.equal(status,'unused at runtime',key);
  } else if (n<5 || sessions.size<2) {
    assert.equal(status,'too little evidence',key);
  } else {
    const inside = Number(low)<=current && current<=Number(high);
    assert.equal(status, inside?'inside':'outside',key);
    if(!inside) proposals.push(line);
  }
}
assert.equal(measured,17);
assert.equal(adopted,120);
assert.deepEqual(proposals,table('proposals'));
const factory = table('factory');
assert.equal(factory.length,45);
const changed = new Set(factory.map(line=>line.split('\t')[0]));
for (const name of ['Cello','Bass viol']) assert.ok(!changed.has(name+', model'));
for (const name of ['Viola','Double bass']) assert.ok(changed.has(name+', model'));
for (const line of factory) {
  const [name,level,lowAttack,highAttack,spectrum,lowLevel,highLevel] = line.split('\t');
  assert.ok(name && [level,lowLevel,highLevel].every(d=>d && Math.abs(Number(d))<=1),line);
  assert.ok(Number(spectrum)>=0 && [lowAttack,highAttack].every(t=>Number(t)%5===0),line);
}
const ways = [...read('src/stellate88/KindVoice.cpp').matchAll(/constexpr Ways (\w+) \{ ([^}]+) \}/g)];
assert.equal(ways.length,12);
assert.equal(new Set(ways.map(m=>m[1])).size,11);
assert.equal(ways.filter(m=>m[1]==='PANS').length,2);
assert.deepEqual(table('ways'), ways.map(([,name,values])=>{
  const controls = (values ?? '').split(', ').map(x=>Number(x.replace(/f$/,'')));
  while(controls.length<10) controls.push(0);
  return [name,...controls.map(x=>x.toFixed(6))].join('\t');
}));
for (const [subset,counts] of /** @type {const} */ ([
  [comparison.slice(0,160),[128,0,8,16,8]], [comparison.slice(160),[61,7,20,22,0]]
])) {
  const statuses = ['inside','outside','too little evidence','no match','unused at runtime'];
  assert.deepEqual(statuses.map(status=>subset.filter(line=>line.split('\t')[9]===status).length),counts);
}
