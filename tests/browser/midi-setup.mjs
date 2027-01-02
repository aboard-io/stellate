import assert from 'node:assert/strict';
import {chromium,home} from './site.mjs';

const browser = await chromium.launch();
try {
  const page = await browser.newPage({viewport:{width:390,height:820},hasTouch:true});
  /** @type {string[]} */
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(8000);
  await page.goto(home('#song'));
  await page.waitForFunction(()=>window.S88Surface?.whole,null,{timeout:60000});
  await page.evaluate(()=>{
    const M = window.S88;
    window.requests = 0;
    Object.defineProperty(navigator,'requestMIDIAccess',{value:()=>{}});
    M.enableMidi = async ()=>++window.requests>1;
    M.midiPorts = ()=>({
      inputs:[{id:'1',name:'Keys'.repeat(30)}],
      outputs:[{id:'2',name:'Port 2'}]
    });
  });
  const sheet = page.locator('.midi-setup');
  /** @param {string} name */
  const press = name=>sheet.getByRole('button',{name,exact:true}).click();
  async function check() {
    assert.deepEqual(await sheet.evaluate(d=>{
      const issues = [];
      for (const e of d.querySelectorAll('.ms-body,button,select,[role=slider]')) {
        if (e.scrollWidth>e.clientWidth+1 || e.offsetHeight<44 || e.offsetWidth<44)
          issues.push([e.className,e.innerText,e.offsetHeight,e.scrollWidth,e.clientWidth]);
      }
      return issues;
    }),[]);
  }
  assert.equal(await sheet.count(),0);
  await page.locator('.bar [data-k=side]').click();
  await page.locator('.finder .of-song').getByText('Settings',{exact:true}).click();
  await page.getByText('MIDI setup…',{exact:true}).click();
  await sheet.waitFor();
  assert.equal(await page.evaluate(()=>window.requests),0);
  await press('Web MIDI');
  await sheet.getByText(/Allow MIDI/).waitFor();
  await press('Web MIDI');
  await sheet.getByText(/KeysKeys/).waitFor();
  await check();
  await press('Keys by channel');
  await press('Lower');
  await press('24');
  assert.deepEqual(await page.evaluate(()=>[S88App.keysByChannel(),S88App.mpe.lower,S88App.mpe.bend]),
    [true,15,24]);
  await check();
  await press('Clock');
  await press('MIDI');
  await press('B');
  await press('Port 2');
  await press('Clock out');
  await sheet.getByRole('slider').press('ArrowRight');
  assert.deepEqual(await page.evaluate(()=>{
    const m = S88App.U.midi;
    return [m.src,m.out[1],m.clock[1],m.offset[1]];
  }),[1,'2',1,1]);
  await check();
  await sheet.getByRole('slider').press('Enter');
  await sheet.locator('input').press('Escape');
  assert(await sheet.isVisible());
  assert.equal(await sheet.locator('input').count(),0);
  await press('Controllers');
  await press('Learn a controller');
  await page.evaluate(()=>S88.onMidiIn(0xb0,21,80));
  await sheet.getByText(/CC 21 ·/).waitFor();
  await check();
  await press('Forget CC 21');
  assert(!await page.evaluate(()=>S88App.knobsLearned().some(q=>q.cc===21)));
  await page.setViewportSize({width:320,height:568});
  assert.equal(await sheet.evaluate(d=>d.offsetWidth),296);
  await check();
  await press('Keys');
  await check();
  await press('Clock');
  await check();
  await page.evaluate(()=>{
    const midi = Object(window).S88, ports = midi.midiPorts();
    for (let i=2;i<=5;i++) ports.inputs.push({id:String(i),name:'Keyboard '+i});
    midi.midiPorts = ()=>ports;
  });
  const input = sheet.getByRole('combobox',{name:'Clock input'});
  await input.selectOption({label:'Keys'.repeat(30)});
  assert.equal(await input.inputValue(),'1');
  await check();
  await page.keyboard.press('Escape');
  await sheet.waitFor({state:'detached'});
  assert.deepEqual(errors,[]);
} finally { await browser.close(); }
