// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { distribution, payloads } from '../tools/package_mac_vsts.mjs';
import { hosts, missingParts } from '../plugins/page-parts.mjs';
import { downloadPage } from '../plugins/installer/page.mjs';

const read = (/** @type {string} */ f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
/** @type {{plugins:(PluginEntry & {target:string})[]}} */
const {plugins} = JSON.parse(read('plugins/catalog.json'));
const wrapper = (/** @type {string} */ name) => read('third_party/clap-wrapper/src/' + name);

test('page declarations require actual providers, including the math behind a plot', () => {
  const track = ['kit/plain.js', 'kit/controls.js', 'model.js', 'os/core/defs.js', '@track.js'];
  const filter = hosts('analog', track);
  assert.deepEqual(missingParts('analog', [...track, ...filter]), []);
  assert.match(missingParts('analog', track).join(), /@track.js needs S88Plain.filterPlot/);
  assert.match(missingParts('analog', [...track, 'surface-filter-plot.js']).join(), /needs S88D.filterCurve/);
  assert.deepEqual(hosts('effects-grid', ['@track.js']), []);
  assert.deepEqual(missingParts('fm', track), []);
  assert.match(missingParts('loop-lab', ['kit/lfo-shape.js']).join(), /needs S88Plain.lfo/);
  const drone = ['kit/plain.js', 'surface-meters.js', '@drone.js'];
  assert.match(missingParts('drone-lab', drone).join(), /needs S88.watch/);
  assert.deepEqual(missingParts('drone-lab', [...drone, '@shell.js']), []);
});

test('one installer, three suite bundles and one self-contained app for the collection', () => {
  assert.deepEqual(plugins.map(p=>p.id),['model','rack','analog','cubic','fm','sampler','voice','drums',
    'clockwork','drone-lab','effects-grid','loop-lab']);
  const labs = plugins.filter(p => p.kind === 'effect');
  assert.deepEqual(labs.map(p=>p.code),['StEg','StLp']);
  const retired = ['StBu','StWt','StSp','StGr','StSq'];
  for (const k of /** @type {const} */ (['code','id','target','name'])) assert.equal(new Set(plugins.map(p=>p[k])).size,12);
  for (const p of plugins) assert(!retired.includes(p.code) && /^St[A-Za-z]{2}$/.test(p.code));
  for (const list of [plugins, plugins.slice(0,1), labs]) {
    /** @type {Record<string,{id:string,kb:number,file:string}>} */
    const parts = {};
    for (const {p,f} of payloads(list)) {
      const id = p.id + '.' + f.id;
      parts[id] = {id,kb:10,file:id+'.pkg'};
    }
    const xml = distribution(list,'1','Test',parts);
    const page = downloadPage({disk:{file:'test.dmg',bytes:500},version:'1',source:'https://example.org/tree/abc',plugins:list});
    assert.equal(page.match(/<h3>/g)?.length,list.length);
    assert.equal(page.match(/ download>/g)?.length,1);
    assert.match(page,/one installer and one remover/);
    assert.match(page,/CLAP, clap-wrapper and the VST3 SDK use the MIT license/);
    assert.match(page,/AudioUnitSDK uses the Apache License 2.0/);
    assert.doesNotMatch(page,/AGPL/);
    assert.doesNotMatch(page + xml, /Bucket|Worn Tape|Spring Tank|Grains|Surgical EQ|runtime|dylib|href="[^"]*pkg/);
    assert.equal(xml.match(/<choice id=/g)?.length,4);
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
  // Publish the time and value together, then consume the same ordered
  // changes in the audio snapshot and when saving the song.
  assert.match(core,/static_assert\(std::atomic<Point>::is_always_lock_free\)/);
  assert.match(set,/proc\.moved\[k\]\.point\.store\(\{\+\+proc\.clock,x\}\);\s*value=x;/);
  assert.doesNotMatch(set,/wake|nudge|notify|wait|mutex|lock_guard/);
  assert.match(core,/void changesSince\([^]*?moved\[k\]\.point\.load\(\)[^]*?std::sort\(list\.begin/);
  assert.match(core,/snap\.applyControls=[^]*?changesSince\(when,list\)[^]*?write\(change\.value\)/);
  assert.match(core,/std::string editedSong\(\) const [^]*?changesSince\(loadedAt\.load\(\),list\)/);
});

test('a paused drag and repeated keys each have one pair of gesture boundaries', async () => {
  /** @typedef {(e:object)=>void} Listener */
  /** @type {Record<string,Listener[]>} */
  const events = {};
  /** @type {PlugMessage[]} */
  const messages = [];
  const on = (/** @type {string} */ name, /** @type {Listener} */ f) => (events[name] ||= []).push(f);
  /** @param {string} name @param {object} [event] */
  const send = (name, event={}) => { const list = events[name]; assert(list); list.forEach(f => f(event)); };
  const doc = { activeElement:{matches:(/** @type {string} */ _s)=>false},documentElement:{style:{setProperty(){}}}, body:{style:{}}, addEventListener(/** @type {string} */ name,/** @type {Listener} */ fn) {
    if (name==='focusin' || name==='focusout') on(name,fn);
  } };
  const window = {
    document:doc, addEventListener:on, requestAnimationFrame(){}, matchMedia:() => ({addEventListener(){}}),
    S88Plain:{ICONS:{}, h:() => ({})}, S88Plugin:{kind:'model', size:[850,600],params:[{}]},
    S88L10n:{t:(/** @type {string} */ k) => k}, webkit:{messageHandlers:{s88:{postMessage:(/** @type {PlugMessage} */ a) => messages.push([...a])}}}
  };
  vm.runInNewContext(read('plugins/ui/shell.js'), {window, performance, innerWidth:850, innerHeight:600,
    setTimeout, queueMicrotask});
  for (const tag of ['button','input','body']) {
    doc.activeElement={matches:(/** @type {string} */ s)=>s.split(',').includes(tag)};
    send(tag==='body'?'focusout':'focusin');
    await Promise.resolve();
    const message=messages.at(-1); assert(message);
    const [cmd,editing,notes,interactive]=message;
    assert.equal(cmd,'focus');
    assert.equal(editing,tag==='input');
    assert(typeof notes==='string' && notes.includes('a'));
    assert.equal(interactive,tag==='button');
  }
  /** @type {PlugPage} */
  const page = Reflect.get(window,'S88Page');
  const e = {pointerId:1, target:{param:0}, code:'ArrowUp', key:'ArrowUp'};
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
    assert.equal(s.match(/_queueToUI\.tryPush/g)?.length, 3);
  assert.match(wrapper('wrapasvst3.h'), /atomic_bool _active[^]*?atomic_bool _processing/);
  assert.doesNotMatch(wrapper('wrapasvst3.cpp').split('if (_requestedFlush)').pop() || '', /AlwaysAudioThread/);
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

test('device chunks, idle processing and scope publication', () => {
  const host = wrapper('detail/standalone/standalone_host.cpp');
  assert.match(host, /at < total; at \+= frameCount/);
  assert.match(host, /std::min<uint32_t>\(total - at, utilityBufferSize\)/);
  assert.match(host, /memcpy\(outputs\[ch\] \+ at,/);
  const core = read('plugins/Core.h'), clap = read('plugins/Clap.cpp');
  // Core no longer owns a worker. The host timer settles preset requests.
  assert.doesNotMatch(core,/std::(j?thread|async)|pthread_create|sleep_for|sleep_until/);
  assert.match(core,/void settle\(\) [^]*?wanted\.exchange\(0\)[^]*?load\(/);
  assert.match(core,/void timerCallback\(\) \{\s*settle\(\);[^]*?studio->idle\(\)/);
  assert.match(clap,/void tick\(\) \{\s*reporting = true;\s*core\.timerCallback\(\);\s*reporting = false;\s*\}/);
  assert.match(clap,/s\.tick\(\)/);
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
  /** @type {{pieces():{group(rows:string[][]):object},again(panel:object,bones:object,parts:object):void}} */
  const K = Reflect.get(window,'S88Keep');
  const panel = {}, parts = K.pieces();
  const bones = parts.group([['filter','<b>cutoff</b>']]);
  const mark = {_pieces:new Map(),parentNode:{insertBefore(){assert.fail('insert into a stale panel');}}};
  const newer = new Map([['filter',{}]]);
  const old = {_was:'old value',remove(){mark._pieces = newer;}};
  mark._pieces = new Map([['filter',old]]);
  panel._keep = {bones,marks:[mark]};
  K.again(panel,bones,parts);
  assert.equal(mark._pieces,newer);
});

test('the track page uses the declared page and typed song editing API',()=>{
  const track=read('plugins/ui/track.js');
  assert(!/Reflect\.(get|set)/.test(track));
  assert.match(track,/root\.S88Page/);
});
