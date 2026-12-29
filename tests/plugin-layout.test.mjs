// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');

for (const [unit,width,left] of [['boom',60,30],['club',80,40]]) test(unit+' printed strokes stay inside the columns',()=>{
  const window={S88L10n:{t:()=>''}, S88ClassicDrums:{lane:()=>''}};
  for(const name of ['os/core/drum-machines','kit/lettering','kit/classic-panel','kit/classics/'+unit])
    vm.runInNewContext(read('ui/'+name+'.js'),{window});
  const {S88Type:T,S88Classics:C}=window, spec=C.defs[unit];
  let count=0;
  function check(label,o,room) {
    const size=T.draw(label,o).w+Number(o.pen||T.nib(o.size));
    // The panel scales as a unit. Include pen width in the bounds.
    assert(size<=room-8,label+' needs '+size+' in '+room);
    count++;
  }
  window.S88Parts={metal:()=>'',plate:()=>'',middle:()=>0,print(label,o) {
    if(o.y>50) {
      const double=Number.isInteger((o.x-left)/width);
      check(label,o,double?2*width:width);
    }
    return '';
  }};
  window.S88HwControls={renderKnobHtml(o) {
    const [size,track,wide]=o.set;
    check(o.label,{size,track,wide},width);
    return '';
  }};
  const knobs=spec.controls.map(c=>({node:c.voice,param:c.k,name:c.k,value:0}));
  C.html({spec,unit,name:unit,module:{knobs}},{dial:()=>({scale:1}),reading:()=>''});
  assert(count>spec.controls.length);
});

test('the suite makes narrow slider names visible and splits step rows evenly',()=>{
  const css=read('plugins/ui/shell.css');
  assert.match(css,/@container lab-slider [^{]+\{[^}]*\.rg b\s*\{[^}]*display:block/);
  assert.match(css,/\.lab-path-beat .*data-n="16".*repeat\(8,/);
  assert.match(css,/\.loop-steps .*repeat\(8,/);
  assert.match(css,/\.lab-path-delay .*data-n="5".*repeat\(5,/);
});
test('Orrery labels and caption cover the rays inside the rim',()=>{
  const s=read('ui/kit/classics/orrery.js');
  assert(s.indexOf('data-or="caption"')>s.indexOf('data-or="rays"'));
  assert.match(s,/class="or-label"/);
  assert.match(s,/RIM = 14\d/);
});
