import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import test from 'node:test';
const require = createRequire(import.meta.url);
Reflect.set(globalThis,'window',globalThis);
require('../ui/model.js');
const M = Reflect.get(window,'S88');
let stops = 0, requests = 0;
let grant = () => {};
const mediaDevices = {getUserMedia() {
  ++requests;
  return new Promise(resolve => {
    grant = () => resolve({getTracks:()=>[{stop:()=>++stops}]});
  });
}};
Reflect.set(window,'document',{createElement() {}});
Object.defineProperty(globalThis,'navigator',{value:{mediaDevices},configurable:true});
Reflect.set(window,'AudioContext',class { resume() {} close() {} });
require('../ui/os/host/host.js');
require('../ui/os/host/browser.js');
const host = Reflect.get(window,'S88Host');

test('Off cancels karaoke permission and cannot close a later owner',async()=>{
  const pending = host.mic(true), late = grant;
  assert.ok(M.mic.busy());
  await host.mic(false);
  const owner={}, current=M.mic.acquire(owner,mediaDevices);
  late();
  assert.equal(await pending,false);
  assert.equal(stops,1);
  assert.equal(host.micRead(),null);
  grant();
  assert.ok(await current);
  await host.mic(false);
  assert.equal(stops,1);
  M.mic.release(owner);
  assert.equal(stops,2);
});

test('Model cannot take karaoke input and stops a grant after Finish',async()=>{
  Reflect.set(window,'S88FitJob',{RATE:48000});
  Reflect.set(window,'S88App',{modelFrom:{}});
  Reflect.set(window,'S88Rooms',{});
  require('../ui/room-model-audio.js');
  const audio=Reflect.get(window,'S88Rooms').modelAudio(()=>{});
  const before=requests, stopped=stops;
  const pending=audio.record(()=>{});
  assert.equal(await host.mic(true),false);
  assert.equal(requests,before+1);
  await audio.finish(true);
  grant(); await pending;
  assert.equal(stops,stopped+1);
  assert.equal(M.mic.busy(),false);
});

test('Talk gives up its pending request on Leave',async()=>{
  const Talk = await import('../ui/lib/atlas/talk.js');
  Reflect.set(window,'RTCPeerConnection',class {});
  const talk=Talk.create({send:()=>false});
  const stopped=stops;
  const pending=talk.talk();
  assert.ok(M.mic.busy());
  talk.leave();
  assert.equal(M.mic.busy(),false);
  grant(); await pending;
  assert.equal(stops,stopped+1);
  assert.equal(talk.state().mic,'off');
  talk.close();
});
