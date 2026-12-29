// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { distribution, payloads } from '../tools/package_mac_vsts.mjs';
import { downloadPage } from '../plugins/installer/page.mjs';

const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const {plugins} = JSON.parse(read('plugins/catalog.json'));
const wrapper = name => read('third_party/clap-wrapper/src/' + name);

test('one installer, three suite bundles and one self-contained app for the collection', () => {
  assert.equal(plugins.length, 26);
  const labs = plugins.filter(p => p.kind === 'effect');
  assert.equal(labs.length,10);
  const retired = ['StBu','StWt','StSp','StGr','StSq'];
  for (const k of ['code','id','target','name']) assert.equal(new Set(plugins.map(p=>p[k])).size,26);
  for (const p of labs) assert(!retired.includes(p.code) && /^St[A-Za-z]{2}$/.test(p.code));
  for (const list of [plugins, plugins.slice(0,1), labs]) {
    const parts = {};
    for (const {p,f} of payloads(list)) {
      const id = p.id + '.' + f.id;
      parts[id] = {id,kb:10,file:id+'.pkg'};
    }
    const xml = distribution(list,'1','Test',parts);
    const page = downloadPage({disk:{file:'test.dmg',bytes:500},version:'1',plugins:list});
    assert.equal(page.match(/<h3>/g).length,list.length);
    assert.equal(page.match(/ download>/g).length,1);
    assert.match(page,/one installer and one remover/);
    assert.doesNotMatch(page + xml, /Bucket|Worn Tape|Spring Tank|Grains|Surgical EQ|runtime|dylib|href="[^"]*pkg/);
    assert.equal(xml.match(/<choice id=/g).length,4);
    assert.deepEqual([...xml.matchAll(/<choice id="[^"]+" title="([^"]+)"/g)].map(m=>m[1]),
      ['CLAP','VST3','Audio Unit','App']);
    for (const id of ['suite.clap','suite.vst3','suite.au','suite.app'])
      assert.equal(xml.split('>'+id+'.pkg<').length,2);
  }
});

test('host parameter publication cannot wake a sleeping thread', () => {
  const core = read('plugins/Core.h');
  assert.doesNotMatch(core,/pthread_main_np/);
  const set = core.slice(core.indexOf('void setValue(float v)'),core.indexOf('const Knob &is()'));
  assert.match(set,/stirred.store/);
  assert.doesNotMatch(set,/wake|nudge|notify_one/);
  assert.match(core,/void timerCallback\(\) [^]*?stirred.load\(\)[^]*?wake\(\)/);
});

test('a paused drag and repeated keys each have one pair of gesture boundaries', async () => {
  const events = {}, messages = [];
  const on = (name, f) => (events[name] ||= []).push(f);
  const send = (name, event) => events[name].forEach(f => f(event));
  const doc = { documentElement:{style:{setProperty(){}}}, body:{style:{}}, addEventListener(name,fn) {
    if (name==='focusin' || name==='focusout') on(name,fn);
  } };
  const window = {
    document:doc, addEventListener:on, requestAnimationFrame(){}, matchMedia:() => ({addEventListener(){}}),
    S88Plain:{ICONS:{}, h:() => ({})}, S88Plugin:{kind:'model', size:[850,600],params:[{}]},
    S88L10n:{t:k => k}, webkit:{messageHandlers:{s88:{postMessage:a => messages.push([...a])}}}
  };
  vm.runInNewContext(read('plugins/ui/shell.js'), {window, performance, innerWidth:850, innerHeight:600,
    setTimeout, queueMicrotask});
  for (const tag of ['button','input','body']) {
    doc.activeElement={matches:s=>s.split(',').includes(tag)};
    send(tag==='body'?'focusout':'focusin');
    await Promise.resolve();
    const [cmd,editing,notes,interactive]=messages.at(-1);
    assert.equal(cmd,'focus');
    assert.equal(editing,tag==='input');
    assert(notes.includes('a'));
    assert.equal(interactive,tag==='button');
  }
  const page = window.S88Page, e = {pointerId:1, target:{param:0}, code:'ArrowUp', key:'ArrowUp'};
  send('pointerdown', e);
  page.turn(0, .5);
  await new Promise(r => setTimeout(r, 370));
  page.mine(0, .6);
  send('pointerup', e);
  await new Promise(r => setTimeout(r, 5));
  send('keydown', e);
  send('keydown', e);
  page.turn(0, .7);
  send('keyup', e);
  send('pointerdown', e);
  send('blur', e);
  assert.deepEqual(messages.filter(m => m[0] === 'grip').map(m => m[2]), [1,0,1,0,1,0]);
});

// Source boundaries complement the executable queue, host and page checks.
// An installed AU and a window server are deliberately unnecessary here.
test('AU ownership of reset, parameter lookup, idle notifications and tail', () => {
  const au = wrapper('wrapasauv2.cpp'), h = wrapper('detail/auv2/auv2_base_classes.h');
  const reset = au.slice(au.indexOf('::Reset(AudioUnitScope'), au.indexOf('::Render(AudioUnitRender'));
  assert.match(reset, /\+\+_epoch/);
  assert.doesNotMatch(reset, /\.drain|_processAdapter|_plugin->reset/);
  assert.doesNotMatch(au, /#define NOTIFYDIRECT|_flushing|Base::ScheduleParameter/);
  assert.match(au, /_notes\.drain[^]*?_renderEpoch = epoch[^]*?_plugin->reset\(\)/);
  assert.match(au, /_instrument->drain[^]*?if \(!_initialized && _requestedFlush/);
  assert.match(au, /PropertyChanged\(kAudioUnitProperty_Latency/);
  assert.match(h, /SupportsTail\(\)[^]*?_ext\._tail/);
  assert.doesNotMatch(wrapper('detail/auv2/process.cpp'), /_parametertree/);
  for (const s of [au,wrapper('wrapasvst3.cpp')])
    assert.equal(s.match(/_queueToUI\.tryPush/g).length, 3);
  assert.match(wrapper('wrapasvst3.h'), /atomic_bool _active[^]*?atomic_bool _processing/);
  assert.doesNotMatch(wrapper('wrapasvst3.cpp').split('if (_requestedFlush)').pop(), /AlwaysAudioThread/);
});

test('native view, keyboard, lifecycle and standalone guards', () => {
  const mac = read('plugins/Mac.mm');
  for (const name of ['nextResponder keyDown', 'performKeyEquivalent:', 'isValidJSONObject:',
    'webViewWebContentProcessDidTerminate:', 'allowsDirectories', 'navigationDelegate = nil',
    'UIDelegate = nil', 'timer.valid', 'dispatch_sync', 'underPageBackgroundColor'])
    assert.ok(mac.includes(name), name);
  assert.match(read('plugins/ui/plugin.html'), /default-src 'none'; script-src 'self' s88:;/);
  assert.match(read('plugins/ui/shell.css'), /color-scheme:\s*light/);
  assert.match(mac,/self\.interactive &&/);
  const view = wrapper('detail/vst3/plugview.cpp');
  const attach = view.slice(view.indexOf('WrappedView::attached('),view.indexOf('WrappedView::removed('));
  assert.match(attach,/getWidth\(\) <= 0[^]*?get_size\(_plugin, &w, &h\)/);
  assert.match(attach,/_rect.right = _rect.left \+ w;\s*_rect.bottom = _rect.top \+ h;/);
  assert.match(view,/WrappedView::removed\(\)\s*\{\s*if \(_attached\) _extgui->hide\(_plugin\)/);
  const menu = wrapper('detail/standalone/macos/MainMenu.xib');
  for (const action of ['cut','copy','paste','undo','redo','selectAll'])
    assert.ok(menu.includes(action + ':'));
  const app = wrapper('detail/standalone/macos/AppDelegate.mm');
  assert.doesNotMatch(app.slice(app.indexOf('- (void)doSetup'),app.indexOf('- (void)applicationDidFinishLaunching')), /requestAccessForMediaType/);
  assert.match(app, /shown.useInput[^]*?requestAccessForMediaType/);
  assert.match(wrapper('detail/standalone/standalone_host_audio.cpp'), /defaultInputToOpen\(\)\s*\{\s*return \{\};/);
  assert.doesNotMatch(wrapper('detail/standalone/standalone_host.cpp'), /std::terminate\(/);
  assert.match(wrapper('detail/vst3/aravst3.h'), /Celemony[^]*?Apache/);
});

test('device chunks, suspended workers and scope publication', () => {
  const host = wrapper('detail/standalone/standalone_host.cpp');
  assert.match(host, /at < total; at \+= frameCount/);
  assert.match(host, /std::min<uint32_t>\(total - at, utilityBufferSize\)/);
  assert.match(host, /memcpy\(outputs\[ch\] \+ at,/);
  const core = read('plugins/Core.h'), clap = read('plugins/Clap.cpp');
  assert.match(core, /awake\.wait\(false\)/);
  assert.doesNotMatch(core, /sleep_for/);
  assert.match(clap, /active = false; if \(!self\(p\).restart \|\| !self\(p\).core.lab\) self\(p\)\.core\.releaseResources/);
  assert.match(core, /releaseResources\(\) \{ reset\(\);/);
  assert.match(core, /heard\[0\][^]*?memory_order_relaxed[^]*?heard\[1\][^]*?memory_order_relaxed[^]*?heardAt.store\(at, std::memory_order_release\)/);
  assert.match(read('plugins/ui/shell.js'), /devicePixelRatio[^]*?dispatchEvent\(new Event\('resize'\)\)/);
  assert.match(wrapper('detail/vst3/process.cpp'), /!_automation->canEdit\(\)[^]*?return false/);
  assert.match(read('third_party/clap-wrapper/cmake/wrap_auv2.cmake'), /AUMusicDeviceFactory[^]*?"aufx"[^]*?AUBaseFactory/);
  for (const file of ['Core.h','Clap.cpp','Page.h','Mac.h','Mac.mm'])
    assert.match(read('plugins/' + file), /^\/\/ SPDX-License-Identifier: MIT/);
});

test('a nested rack repaint during removal keeps the newer controls', () => {
  const window = {}, document = {
    createElement:()=>({content:{}}),
    importNode:()=>({firstElementChild:{nextSibling:null}})
  };
  vm.runInNewContext(read('ui/kit/keep.js'),{window,document});
  const K = window.S88Keep, panel = {}, parts = K.pieces();
  const bones = parts.group([['filter','<b>cutoff</b>']]);
  const mark = {parentNode:{insertBefore(){assert.fail('insert into a stale panel');}}};
  const newer = new Map([['filter',{}]]);
  const old = {_was:'old value',remove(){mark._pieces = newer;}};
  mark._pieces = new Map([['filter',old]]);
  panel._keep = {bones,marks:[mark]};
  K.again(panel,bones,parts);
  assert.equal(mark._pieces,newer);
});
