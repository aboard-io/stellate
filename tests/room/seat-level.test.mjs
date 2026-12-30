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
  // Room return below the outside mix, rounded to the nearest LU. A second
  // player on this strip can slip past both the dry stems and the limiter.
  for (const [id,tracks,below] of /** @type {const} */ ([
    [45,1,24],[0,1,22],['six-in-a-room.json',7,24],['band-bossa.json',6,25]
  ])) {
    const q = await seat(m,id);
    if (id === 'six-in-a-room.json') q.from = 50; // LAST plays all seven tracks.
    const a = await stems(q.arrange,q), b = await stems(q.seated,q);
    const n = q.arrange.tracks.length, air = b[n];
    assert.equal(q.seated.tracks.length,n+1);
    assert.equal(q.seated.tracks[n]?.host?.id,'tabletop');
    assert(air);
    let heard = 0;
    for (const [k,row] of a.entries()) {
      const mix = k === n;
      const other = mix ? b.at(-1) : b[k];
      assert(other);
      const label = id+' '+(mix ? 'mix' : 'track '+(k+1));
      const level = loudness(...row), delta = loudness(...other)-level;
      assert(Math.abs(delta)<=1,label+' '+delta+' LU');
      if (mix) {
        const gap = level-loudness(...air);
        assert(Math.abs(gap-below)<=1,id+' Room return '+gap+' LU below mix');
        continue;
      }
      // Only the synthetic GM solos have an intentionally empty drum strip.
      if (typeof id === 'number' && k === 0) { assert.equal(level,-100); continue; }
      assert(level > -70 && level+delta > -70,label+' silent');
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
    assert.equal(heard,tracks,String(id));
  }
});
