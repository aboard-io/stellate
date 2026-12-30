import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { document, ledger, scan, validate } from '../tools/sources/check.mjs';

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
assert.equal(inherited.length, 16);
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

// Player evidence stays checkable without the study library.
/** @param {string} path */
const read = path => readFileSync(new URL('../'+path, import.meta.url), 'utf8');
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
const player = read('docs/PLAYER.md').split('\n');
const seen = new Set();
/** @type {Map<string, number>} */
const positions = new Map();
for (const [index, line] of comparison.entries()) {
  const [family, measure, point, value, median, low, high, status, count, sources, location] = line.split('\t');
  assert.ok(family && measure && point && value && location);
  const key = [family,measure,point].join('/');
  assert.ok(!seen.has(key), key);
  seen.add(key);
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
  } else {
    assert.match(location,/^PLAYER\.md#\d+$/);
    const position = positions.get(location) ?? 0;
    positions.set(location,position+1);
    const at = Number(location.split('#')[1])-1;
    const cols = player[at+Math.floor(position/4)]?.split('|');
    assert.ok(cols);
    const now = cols[4]?.trim()==='the same'?cols[3]:cols[4];
    current = Number(now?.split(',')[position%4]);
  }
  if(status==='no repeat') {
    assert.deepEqual([median,low,high],['','','']);
    assert.ok(Number(count)<2);
  } else {
    assert.ok(median && low && high && sources && Number(count)>=2,key);
    for(const session of sources.split(',')) assert.ok(inputs.has(session.replace(/-\d+$/,'')),key);
    assert.ok(Number(low)<=Number(median) && Number(median)<=Number(high),key);
    const inside = Number(low)<=current && current<=Number(high);
    assert.equal(status, inside?'inside':'outside',key);
    if(!inside) proposals.push(line);
  }
  assert.equal(current,Number(value),key);
}
assert.deepEqual(proposals,table('proposals'));
const ways = [...read('src/stellate88/KindVoice.cpp').matchAll(/constexpr Ways (\w+) \{ ([^}]+) \}/g)];
assert.equal(ways.length,11);
assert.deepEqual(table('ways'), ways.map(([,name,values])=>{
  const controls = (values ?? '').split(', ').map(x=>Number(x.replace(/f$/,'')));
  while(controls.length<10) controls.push(0);
  return [name,...controls.map(x=>x.toFixed(6))].join('\t');
}));
// Regenerating the tables must not silently demote supported observations.
for (const [subset, supported, pending] of /** @type {const} */ ([
  [comparison.slice(0,160),123,21], [comparison.slice(160),80,12]
])) {
  assert.equal(subset.filter(line=>line.split('\t')[7]==='inside').length,supported);
  assert.equal(subset.filter(line=>line.split('\t')[7]==='outside').length,pending);
}
