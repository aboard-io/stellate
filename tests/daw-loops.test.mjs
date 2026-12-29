// Exercise the Arrange dock with the same card factory used in the other views.
import { existsSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { glass } from './gestures/glass.mjs';

for (const innerWidth of [390, 1360]) test('Arrange sound editor at ' + innerWidth + ' offers the four loops', () => {
  let reads = 0, tick, visible = true, into = -1;
  const calls = [], loops = Array.from({ length: 4 }, () => ({ state: 'EMPTY' }));
  const tracks = [{ mode: 3, name: 'Drums' }, { mode: 0, name: 'Keys', patch: { instrument: { id: 'piano', controls: {} } } }];
  const { win, root } = glass(['ui/kit/plain.js', 'ui/daw-loops.js', 'ui/daw-loop-edit.js', 'ui/daw-devices.js'], {
    innerWidth, S88: { song: { tracks }, looper: { loops }, whos: () => tracks.map((_, id) => ({ id })) },
    S88App: { loopOf: k => (reads++, loops[k]), loopProgress: () => 0 }, S88C: { when: () => true, exec: (id, args) => calls.push([id, args]) },
    S88L10n: { t: id => id, number: String, table: f => f() }, S88Frames: { on(el, f) { tick = f; }, sees: () => visible },
    S88DawTracks: {}, S88DawMixing: () => ({}), S88DawVoice: { singing: () => false },
    S88DawRacks: () => ({ card: () => null }), S88SynthIcons: { of: () => ({}) },
    S88Doc: {}, S88Controls: {}, S88InstrumentSpecs: { piano: {} },
  });
  const { h } = win.S88Plain;
  win.S88ModelLab = { face: () => Object.assign(h('article'), { sync() {} }) };
  const U = { t: 0, open: new Set() };
  const dock = win.S88DawDevices({
    U, TR: { midiInto: () => into, midiTo: () => h('select') }, Z: {}, nice: String, tint() {}, color: () => 'red',
    paint() {}, playing: () => true, soundCards: () => [{ id: 'pads' }, { id: 'pad0' }],
    D: { lay(body, list) {
      for (const q of list) body.append(h('div', { 'data-card': q.id }, q.sections?.[0].body()));
    } },
  });
  dock.draw(root);
  assert.equal(root.querySelectorAll('[data-card=loops] .py-ring').length, 4);
  assert.equal(root.querySelector('[data-card=keys]'), null);
  tick();
  assert.equal(reads, 0, 'opening Sound and drawing idle rings does not use the looper');
  root.querySelector('[data-k="playing-what-is-recorded:mic"]').click();
  dock.draw(root);
  U.t = 1;
  dock.draw(root);
  assert.equal(root.querySelector('[data-k="playing-what-is-recorded:sound"]').getAttribute('aria-pressed'), 'true');
  U.t = 0;
  dock.draw(root);
  assert.equal(root.querySelector('[data-k="playing-what-is-recorded:mic"]').getAttribute('aria-pressed'), 'true');
  root.querySelector('[data-k="playing-what-is-recorded:sound"]').click();
  root.querySelector('[data-k=loop0]').click();
  assert.ok(calls.some(([cmd, a]) => cmd === 'loss.send' && a.t === 0 && a.value === 100));
  assert.equal(calls.at(-1)[0], 'loop.rec');
  U.t = 1;
  dock.draw(root);
  const panel = root.querySelector('article');
  assert.ok(panel);
  const ring = root.querySelector('.py-ring');
  dock.draw(root);
  assert.equal(root.querySelector('.py-ring'), ring);
  assert.ok(root.querySelector('.ml-strip').dataset.scroll);
  assert.ok(root.querySelector('.py-loops').dataset.scroll);
  loops[0].state = 'PLAY';
  dock.draw(root);
  visible = false;
  assert.equal(tick(), false);
  assert.ok(root.querySelectorAll('.py-side button').every(el => el.dataset.k));
  const toggle = root.querySelector('.py-side > button').dataset.k;
  loops[0].state = 'STOP';
  dock.draw(root);
  assert.equal(root.querySelector('.py-side > button').dataset.k, toggle);
  dock.draw(root);
  assert.equal(root.querySelector('article'), panel);
  U.t = 0; into = 1;
  dock.draw(root);
  assert.ok(root.querySelector('.ml-strip select'));
  assert.notEqual(root.querySelector('select').parentElement, root.querySelector('article').parentElement);
  into = -1;
  tracks[0].mode = 4;
  dock.draw(root);
  assert.equal(root.querySelector('.py-ring'), null);
  tracks[0].clips = [{media:'sample'}];
  dock.draw(root);
  assert.equal(root.querySelectorAll('[data-card=loops] .py-ring').length, 4);
});

for (const width of [820,821,960,961,1090,1091]) test('song menu fills gaps in the bar at '+width, () => {
  const {win, root} = glass(['ui/daw-files.js'], {
    innerWidth:width, S88:{}, S88L10n:{t:id=>id}, S88App:{capture:{fresh:()=>false}},
    S88Doc:{canUndo:()=>false,canRedo:()=>false},
  });
  const rows = win.S88DawFiles.items({}, root).map(item=>item.label);
  assert.equal(rows.includes('app-key-and-scale…'), width <= 1090);
  assert.equal(rows.includes('app-back-to-start'), width <= 960);
  assert.equal(rows.includes('app-tempo…'), width <= 820);
});

test('Model Lab and Loops fit the dock at touch and desktop sizes', async t => {
  const { chromium } = await import('playwright-core');
  const executablePath = process.env.CHROME_PATH || chromium.executablePath();
  if (!existsSync(executablePath)) return t.skip('Set CHROME_PATH to a Chromium executable.');
  const browser = await chromium.launch({ executablePath });
  t.after(() => browser.close());
  const page = await browser.newPage({ hasTouch: true });
  await page.setContent('<main id="daw" class="pl"><div id="dock" style="position:fixed;inset:0"></div></main>');
  const file = name => new URL('../ui/'+name,import.meta.url).pathname;
  for (const name of ['kit/plain','daw','daw-mixer','kit/fx-face','kit/model-lab']) await page.addStyleTag({path:file(name+'.css')});
  await page.evaluate(() => {
    const tracks = [{name:'Midi'}, {name:'Electric concert piano', mode:0, patch:{instrument:{id:'piano',controls:{}}}}];
    Object.assign(window, {
      S88: {song:{tracks},whos:()=>[{id:1},{id:2}],looper:{loops:Array.from({length:4},()=>({state:'EMPTY'}))}},
      S88Doc:{}, S88App:{}, S88C:{when:()=>true}, S88Frames:{on(){}}, S88Icons:{svg:()=>''},
      S88L10n:{t:id=>id.replace(/^playing-/,'').replaceAll('-',' '),number:String,table:f=>f()},
      S88DawTracks:{}, S88DawMixing:()=>({}), S88Controls:{gather:v=>v}, S88InstrumentSpecs:{piano:{}},
      S88ModelLab:{face(){
        const el=document.createElement('article');
        el.className='ff inside ff-lab model-lab';
        el.innerHTML='<div class="ml-frame"><header>Model</header><div class="ff-body"><div style="height:940px">Settings</div></div></div>';
        return Object.assign(el,{sync(){}});
      }},
    });
  });
  for (const name of ['kit/plain','daw-grid','daw-loops','daw-devices']) await page.addScriptTag({path:file(name+'.js')});
  await page.evaluate(() => {
    const g = {U:{t:0,open:new Set()},TR:{midiInto:()=>1,midiTo:()=>document.createElement('select')},
      Z:{},color:()=>'red',tint:()=>'',nice:String,paint:()=>window.draw(),playing:()=>true};
    g.D = S88DawGrid(g);
    const devices = S88DawDevices(g);
    window.draw = () => devices.draw(document.querySelector('#dock'));
  });
  for (const width of [320,390,720,820,1280]) {
    await page.setViewportSize({width,height:640});
    for (const state of ['EMPTY','PLAY']) {
      const issues = await page.evaluate(state => {
        S88.looper.loops[0].state = state;
        draw();
        const strip = document.querySelector('.ml-strip'), errors = [];
        if (strip.querySelectorAll('.py-ring').length !== 4) errors.push('missing rings');
        const route = strip.querySelector('select').getBoundingClientRect();
        if (route.bottom > strip.querySelector('article').getBoundingClientRect().top) errors.push('covered route');
        const phone = innerWidth <= 820;
        if (phone === !!strip.querySelector('.ml-next').offsetWidth) errors.push('Loops shortcut');
        if (phone) {
          if (strip.scrollHeight <= strip.clientHeight || strip.scrollWidth > strip.clientWidth) errors.push('outer scroll');
          for (const e of strip.querySelectorAll('.ff-body,.grid-lay,.py-loops'))
            if (e.scrollHeight > e.clientHeight + 1 && getComputedStyle(e).overflowY !== 'visible') errors.push(e.className);
        }
        for (const b of strip.querySelectorAll('[data-card=loops] button')) {
          const r=b.getBoundingClientRect();
          if (r.width < 44 || r.height < 44 || b.scrollWidth > b.clientWidth+1 || b.scrollHeight > b.clientHeight+1 ||
            (phone && (r.left < 0 || r.right > innerWidth))) errors.push([b.textContent,r.width,r.height,b.scrollWidth,b.scrollHeight]);
        }
        return errors;
      },state);
      assert.deepEqual(issues,[],width+' '+state+' '+JSON.stringify(issues));
    }
  }
});

for (const deleted of [false, true]) test('overdub routes the current track, original deleted=' + deleted, () => {
  const tracks = [{ name:'Drums', lossSends:[100] }, { name:'Keys' }];
  const song = { tracks, loss:[{ on:1, length:64 }] };
  const calls = [];
  const { win } = glass(['ui/daw-loop-edit.js'], {
    S88:{ song, looper:{sel:0} }, S88Plain:{}, S88L10n:{t:id=>id},
    S88App:{ loopOf:()=>({state:'PLAY'}) },
    S88C:{ exec(id, args) {
      calls.push(id);
      if (id === 'loss.send') tracks[args.t].lossSends = [args.value];
    } },
  });
  if (deleted) tracks.shift();
  win.S88DawLoopEdit({ paint(){}, playing:()=>true }, tracks.length-1, {src:'sound',bars:1}).press(0);
  assert.deepEqual(tracks.map(tr=>tr.lossSends?.[0]), deleted ? [100] : [0,100]);
  assert.equal(calls.at(-1),'loop.dub');
  assert.ok(!calls.includes('loss.length') && !calls.includes('loop.length'));
});

test('empty audio track keeps active loops controllable and explains missing input', () => {
  const loops = [{state:'EMPTY'}, {state:'PLAY'}], calls = [], messages = [];
  const { win } = glass(['ui/kit/plain.js','ui/daw-loops.js','ui/daw-loop-edit.js'], {
    S88:{song:{tracks:[{mode:4,name:'Audio'}], loss:[{}, {on:1}]}, whos:()=>[{id:2}], looper:{sel:1,loops}},
    S88App:{loopOf:k=>loops[k]}, S88C:{when:()=>true,exec:id=>calls.push(id)},
    S88L10n:{t:id=>id,number:String,table:f=>f()}, S88Frames:{on(){}},
  });
  const g = { U:{t:0,open:new Set()}, nice:String, paint(){}, playing:()=>true, say:m=>messages.push(m) };
  const body = () => win.S88DawLoops(g).sections[0].body();
  const card = body();
  assert.ok(card.querySelector('[data-k="loop.clear"]'));
  card.querySelector('[data-k=loop1]').click();
  card.querySelector('[data-k=loop0]').click();
  assert.equal(messages.filter(Boolean).length, 2);
  assert.ok(!calls.includes('loop.rec') && !calls.includes('loop.dub'));
  loops[1].state = 'DUB';
  body().querySelector('[data-k="loop.toggle"]').click();
  assert.equal(calls.at(-1),'loop.stop');
});

test('overdub respects an explicit mic choice and refuses unavailable sends', () => {
  const track = { name: 'Keys', mute: 1 }, calls = [], messages = [];
  const { win } = glass(['ui/daw-loop-edit.js'], {
    S88:{ song:{tracks:[track], loss:[{on:1}]}, looper:{sel:0} }, S88Plain:{}, S88L10n:{t:id=>id},
    S88App:{ loopOf:()=>({state:'PLAY'}) },
    S88C:{ exec(id) { calls.push(id); return id !== 'loss.send'; } },
  });
  const g = { paint(){}, playing:()=>true, say:m=>messages.push(m) };
  const press = src => win.S88DawLoopEdit(g, 0, {src, bars:1}).press(0);
  press('sound');
  track.mute = 0;
  track.level = 0;
  press('sound');
  track.level = 80;
  press('sound');
  assert.equal(messages.filter(Boolean).length, 3);
  assert.deepEqual(calls, ['loss.send']);
  press('mic');
  assert.deepEqual(calls.slice(1), ['loss.source','loop.dub']);
});
