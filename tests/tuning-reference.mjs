// Compare the JS importer, engine and Surge using identical in-memory files.
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
globalThis.window = { S88:{} };
await import('../ui/os/core/defs.js');
const D = window.S88D;
const edo = n => Array.from({length:n}, (_,i)=>(1200*(i+1)/n).toFixed(10));
const cases = [];
function compare(name, degrees, mapping=[], ref=69, hz=440, period=degrees.length, range=[0,127], expanded) {
  const scl = ['! test', name, degrees.length, ...degrees, ''].join('\n');
  const file = (keys,step) => [keys.length, ...range, 60, ref, hz, step, ...keys, ''].join('\n');
  const kbm = file(mapping,period);
  const tuning = D.parseKbm(kbm,D.parseScl(scl,name));
  assert.ok(tuning,name);
  const screen=D.tuningTable(tuning);
  if (expanded) assert.deepEqual(screen,D.tuningTable(D.parseKbm(file(expanded,degrees.length),tuning)));
  cases.push({name,scl,kbm:expanded ? file(expanded,degrees.length) : kbm,tuning,screen});
}
compare('Concert A',edo(12),[],69,432);
compare('19 divisions',edo(19));
compare('Ratios',['9/8','5/4','4/3','3/2','5/3','15/8','2/1']);
compare('Tritave',['9/7','5/3','15/7','3/1'],[],60,261.625565);
compare('White keys',edo(7),[0,'x',1,'x',2,3,'x',4,'x',5,'x',6]);
compare('Reference below root',edo(12),[],45,110);
compare('Retune one octave',edo(12),[],69,432,12,[60,71]);
compare('Leading gap',edo(3),['x',0,1,2],61,440);
// This Surge revision advances by the full scale on this partial map.
// Compare its equivalent full cycle and require both encodings to agree in Stellate.
compare('Partial period',edo(12),[0,2,4],60,261.625565,6,[0,127],[0,2,4,6,8,10]);
const result = spawnSync(process.argv[2],[],{input:cases.map(c=>JSON.stringify(c)).join('\n')+'\n',stdio:['pipe','inherit','inherit']});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
