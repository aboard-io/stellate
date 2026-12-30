// A master limiter can hide a replacement player. Compare the actual stereo
// track stems in the arrangement, leaving the microphone pair on its own strip.
import assert from 'node:assert/strict';
import test from 'node:test';
import { room } from './machine.mjs';
import { playing } from './sound.mjs';
import { seat } from './steady.mjs';
import { loudness } from './open.mjs';

const m = await room();
/** @param {import('./steady.mjs').SongData} song @param {Awaited<ReturnType<typeof seat>>} options */
async function stems(song, options) {
  const { wasm:w } = await playing(m,{song,from:options.from,libraries:options.libraries});
  const base = w._s88_stems(1) >> 2, stride = w._s88_stem_layout(3);
  assert(base && stride >= 128);
  const frames = 48000 * 2;
  const rows = song.tracks.map(() => [new Float32Array(frames),new Float32Array(frames)]);
  rows.push([new Float32Array(frames),new Float32Array(frames)]);
  for (let i=0;i<frames;i+=128) {
    w._s88_process(128);
    for (const [k,row] of rows.entries()) for (const [ch,out] of row.entries()) {
      const p = k < song.tracks.length ? base+(2*k+ch)*stride :
        (ch ? w._s88_out_right() : w._s88_out_left()) >> 2;
      out.set(w.HEAPF32.subarray(p,p+128),i);
    }
  }
  return rows;
}

test('stand.all keeps each patch and its level, including pizzicato on a violin seat',async()=>{
  for (const id of [45,0,'six-in-a-room.json','band-bossa.json']) {
    const q = await seat(m,id);
    const a = await stems(q.arrange,q), b = await stems(q.seated,q);
    let heard = 0;
    for (const [k,row] of a.entries()) {
      const mix = k === q.arrange.tracks.length;
      const other = mix ? b.at(-1) : b[k];
      assert(other);
      const label = id+' '+(mix ? 'mix' : 'track '+(k+1));
      const level = loudness(...row), delta = loudness(...other)-level;
      assert(Math.abs(delta)<=1,label+' '+delta+' LU');
      if (mix || level < -70) continue;
      heard++;
      // A level-matched bowed note would still fail the waveform comparison.
      let signal=0, error=0;
      for (const [ear,x] of row.entries()) {
        const y = other[ear];
        assert(y);
        for (let j=0;j<x.length;j++) {
          const v = x[j] ?? 0;
          signal += v*v;
          error += (v-(y[j] ?? 0))**2;
        }
      }
      assert(error < signal*.01,label+' residual '+10*Math.log10(error/signal)+' dB');
    }
    assert(heard>0,String(id));
  }
});
