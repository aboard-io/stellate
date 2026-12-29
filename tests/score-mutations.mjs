// A worker lets the parent enforce the deadline even on synchronous readers.
import assert from 'node:assert/strict';
import {parentPort} from 'node:worker_threads';
import {performance} from 'node:perf_hooks';
import {M,Doc,init} from './hosts-kit.mjs';

await init(2);
const {S88MusicXml:X,S88MidiFile:F,S88Score:S,S88L:L,S88Zip:Z} = window;
await L.presetsReady('patches');
await L.presetsReady('kits');
const lib = {patches:L.loadPresets('patches'),kits:L.loadPresets('kits')};
const before = M.song, text = JSON.stringify(before), history = Doc.history.slice();
const encode = s=>new TextEncoder().encode(s);
const xml = `<score-partwise>
<part-list><score-part id="p"><midi-instrument>
<midi-program>41</midi-program></midi-instrument></score-part></part-list>
<part id="p"><measure><attributes><divisions>12</divisions>
<time><beats>4</beats><beat-type>4</beat-type></time>
<key><fifths>1</fifths></key></attributes><sound tempo="120"/>
<harmony><root><root-step>C</root-step><root-alter>1</root-alter></root></harmony>
<note><pitch><step>C</step><octave>4</octave></pitch><duration>12</duration>
<notations><ornaments><trill-mark/></ornaments></notations></note>
<backup><duration>12</duration></backup><forward><duration>12</duration></forward>
</measure></part></score-partwise>`;
const midi = F.file([{name:'Line',events:[
  {at:0,b:[144,60,100]},{at:960,b:[128,60,0]}
]}]);
const zip = await Z.writeAsync([{name:'score.xml',data:xml}]);
const open = bytes=>X.open(bytes,'score.xml');
const cases = [[open,encode(xml)],[open,zip],[F.read,midi]];
let seed = 0x88cafe;
function pick(n) {
  seed = (Math.imul(seed,1664525)+1013904223)>>>0;
  return Math.floor(seed/4294967296*n);
}
for (const [read,good] of cases.slice()) {
  for (let i=0;i<120;i++) {
    const bytes = good.slice(0,i%4 ? good.length : pick(good.length));
    for (let j=0;j<=i%5;j++) bytes[pick(bytes.length)] ^= 1+pick(255);
    cases.push([read,bytes]);
  }
}
const hostile = [
  '<!DOCTYPE '.repeat(15000)+xml,
  xml.replace('>C</step>','>Z</step>'),
  xml.replace('>C</step>','>&#0;</step>'),
  xml.replace('>C</step>','>&#xD800;</step>'),
  xml.replace('<backup><duration>12','<backup><duration>abc'),
  xml.replace('<forward><duration>12','<forward><duration>abc'),
  xml.replace(/<part id=.*<\/part>/s,p=>p.repeat(500))
];
for (const tag of ['divisions','octave','duration']) {
  for (const v of ['-1000','1e-308','1e20','1e999','abc','NaN','1000000000'])
    hostile.push(xml.replace(new RegExp('(<'+tag+'>)[^<]*'),'$1'+v));
}
for (const src of hostile) cases.push([open,encode(src),true]);
// What does not say where a note falls or how high it is does not cost a whole piece.
for (const src of [xml.replace('<trill-mark/>','<tremolo>30</tremolo>'),xml.replace('120','1e-300')])
  cases.push([open,encode(src),false,true]);
for (const tag of ['beats','beat-type','midi-program','fifths','root-alter']) {
  for (const v of ['-1000','1e-308','1e20','1e999','abc','NaN','44.5','0'])
    cases.push([open,encode(xml.replace(new RegExp('(<'+tag+'>)[^<]*'),'$1'+v)),false,true]);
}

let slowest = 0, readCount = 0;
for (const [i,[read,bytes,mustRefuse,mustRead]] of cases.entries()) {
  parentPort.postMessage(i);
  const start = performance.now();
  let result;
  try {
    const score = await read(bytes);
    result = S.toSong(score,lib);
    ++readCount;
  } catch (e) {
    assert.equal(e.name,'Error','file '+i+' '+e);
    assert.match(e.message,/^[A-Za-z].{5,200}$/);
    assert.doesNotMatch(e.message,/undefined|stack|NaN|TypeError|RangeError/);
  }
  slowest = Math.max(slowest,performance.now()-start);
  assert(slowest<1000,'file '+i);
  if (mustRefuse) assert(!result,'accepted hostile file '+i);
  if (i<3 || mustRead) assert(result?.song,'refused file '+i);
  assert.equal(M.song,before);
  assert.equal(JSON.stringify(M.song),text);
  assert.deepEqual(Doc.history,history);
}
parentPort.postMessage({count:cases.length,read:readCount,slowest});
