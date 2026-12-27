// Opt-in integration comparison. Requires Playwright Chromium, ffmpeg and ffprobe.
import assert from 'node:assert/strict';
import {chromium} from './site.mjs';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { encoder } from '../../tools/ffmpeg-encoder.mjs';

// Same test card in both hosts. A flash and a single nonmusical impulse mark the sync point.
async function card(o, host) {
  const e = await host.encoder(o);
  if (e.why) throw Error(e.why);
  const {w,h,fps,rate} = o, block = rate/fps;
  const pixels = new Uint8Array(w*h*4), sound = new Float32Array(block);
  try {
    for (let k=0; k<o.frames; k++) {
      const flash = k === 12;
      for (let y=0,i=0; y<h; y++) for (let x=0; x<w; x++) {
        pixels[i++]=flash ? 255 : (x+k*3)%128;
        pixels[i++]=flash ? 255 : y%128;
        pixels[i++]=flash ? 255 : 80;
        pixels[i++]=x<40 ? 0 : x<80 ? 128 : 255;
      }
      sound[0]=flash ? 0.8 : 0;
      e.frame(pixels,k);
      e.audio(sound,sound);
      await e.ready();
    }
    const out = await e.end(o.frames*1000/fps);
    return {kind:e.kind, data:Array.from(out.bytes)};
  } finally { e.close(); }
}

function inspect(out,o,alpha) {
  const mp4 = o.format === 'mp4', file = join(dir,mp4 ? 'card.mp4' : 'card.webm');
  writeFileSync(file,Buffer.from(out.data));
  const decode = (...args) => execFileSync('ffmpeg',['-v','error',...(mp4 ? [] : ['-c:v','libvpx-vp9']),'-i',file,...args,'-'],{maxBuffer:100<<20});
  const times = JSON.parse(execFileSync('ffprobe',['-v','error','-show_frames','-show_entries','frame=media_type,pts_time','-of','json',file])).frames;
  const video = times.filter(x=>x.media_type==='video');
  // (ffmpeg plays an MP4 by its edit list, as a browser and a phone do: what it decodes begins at nought)
  const start = mp4 ? 0 : Number(times.find(x=>x.media_type==='audio').pts_time);
  const pcm = decode('-vn','-ac','1','-f','f32le');
  const pixels = decode('-an','-pix_fmt','rgba','-f','rawvideo');
  const stride = o.w*o.h*4*o.scale**2;
  assert.equal(video.length,o.frames);
  assert.equal(pixels.length,stride*o.frames);
  const levels = [10,60,100].map(x=>pixels[x*o.scale*4+3]);
  assert.ok(levels.every((v,i)=>Math.abs(v-(alpha?[0,128,255]:[255,255,255])[i])<=4));
  let peak=0;
  for(let i=0;i<pcm.length;i+=4) if(Math.abs(pcm.readFloatLE(i))>Math.abs(pcm.readFloatLE(peak))) peak=i;
  assert.ok(Math.abs(pcm.readFloatLE(peak))>0.1);
  const flash=video.findIndex((_,i)=>pixels[i*stride+120*o.scale*4]>220);
  assert.equal(flash,12);
  const delta = 1000*(start+peak/4/o.rate-Number(video[flash].pts_time));
  console.log(out.kind,o.fps,'fps',out.data.length,'bytes',levels,'audio offset',delta.toFixed(2),'ms',pcm.length/4,'samples');
  // (AAC comes in blocks of 1024, so a film can end up to one block after its sound does)
  const over = pcm.length/4 - o.rate*o.frames/o.fps;
  assert.ok(mp4 ? over >= 0 && over < 1024 : over === 0, 'as long as the film: ' + over);
  assert.ok(Math.abs(delta)<1);
}

const dir=mkdtempSync(join(tmpdir(),'movie-test-'));
// The test browser has no H.264 and no AAC. An installed Chrome has both: MP4=1 runs the same card through that one
const real = !!process.env.MP4;
const browser=await chromium.launch(real ? { channel: 'chrome' } : {});
try {
  const page=await browser.newPage();
  await page.route('http://localhost/**',r=>r.fulfill({contentType:'text/html',body:'<!doctype html>'}));
  await page.goto('http://localhost/');
  await page.evaluate(()=>{ window.S88Host={encoder:o=>window.S88Encoder.open(o)}; });
  for(const name of ['mkv','encoder']) await page.addScriptTag({path:'ui/os/host/'+name+'.js'});
  if (real) await page.addScriptTag({path:'ui/vendor/mp4-muxer.js'});
  await page.addScriptTag({content:card.toString()});
  for(const [fps,frames] of [[25,25],[30,30],[30,31],[30,32]]) {
    const o={w:320,h:200,scale:3,rate:48000,fps,frames};
    if (real) {
      const m = { ...o, format: 'mp4' };
      inspect(await page.evaluate(o=>window.card(o,window.S88Host),m),m,false);
      continue;
    }
    inspect(await card(o,{encoder}),o,true);
    inspect(await page.evaluate(o=>window.card(o,window.S88Host),o),o,false);
  }
} finally { await browser.close(); rmSync(dir,{recursive:true,force:true}); }
