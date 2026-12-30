// Compare the actual picker files, including preset and rack portraits.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { boot } = require('./headless.js');
await boot().ready;
/** @type {TestS88InstrumentsApi} */
const catalog = Reflect.get(globalThis,'S88Instruments');
await catalog.ready();

// Median-threshold low frequency DCT (pHash). Average over area before
// measuring so fine frets and grille lines don't alias at picker size.
const basis = Array.from({length:16},(_,k)=>Array.from({length:32},(_,x)=>Math.cos(Math.PI*k*(x+.5)/32)));
/** @param {string} picture */
function hash(picture) {
  const ppm = execFileSync('dwebp',[new URL('../ui/'+picture,import.meta.url).pathname,'-quiet','-resize','32','32','-ppm','-o','-']);
  const header = 'P6\n32 32\n255\n';
  assert.equal(ppm.subarray(0,header.length).toString(),header,picture);
  return [0,1,2].flatMap(channel=>{
    const values = Array.from({length:1024},(_,i)=>ppm[header.length+3*i+channel]??0);
    const dct = basis.flatMap(v=>basis.map(u=>{
      let sum=0;
      for (let j=0;j<1024;j++) sum+=(values[j]??0)*(u[j%32]??0)*(v[j>>5]??0);
      return sum;
    }));
    const median = [...dct].sort((a,b)=>a-b)[127]??0;
    return dct.map(x=>x>median);
  });
}
const entries=catalog.all();
assert.equal(entries.length,282);
const seen=[];
for (const {id,kind,picture} of entries) {
  assert.ok(picture,id+' has no portrait');
  const bits=hash(picture);
  for (const other of seen) if (other.kind===kind) {
    const distance=bits.filter((b,i)=>b!==other.bits[i]).length;
    // Reject more than 90% agreement on the three 256-bit hashes.
    assert.ok(distance>=bits.length*.10,id+' resembles '+other.id+' ('+distance+' differing bits)');
  }
  seen.push({id,kind,bits});
}
console.log('ok',seen.length,'portraits, no near duplicates within a kind');
