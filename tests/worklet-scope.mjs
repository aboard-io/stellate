// ui/worklet.js in node: the audio worklet's scope with a clock set by hand. engine: what S88Engine gives (the real one's module, or
// a stand-in). channel: a MessageChannel, for a scope that has one. pieces: S88Engine's, for the files a piece at a time. turn(blocks, wall): blocks made one after another, the wall's clock at each (ms).
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
const FILE = new URL('../ui/worklet.js', import.meta.url);
export async function worklet({ engine, pieces, options = {}, rate = 48000, channel }) {
  const said = [], waits = new Map(); let id = 0, Made;
  class AudioWorkletProcessor { constructor() { this.port = { onmessage: null, close() { this.closed = true; }, postMessage: (m, t) => { m = structuredClone(m, { transfer: t || [] }); said.push(m); if (m.type === 'result') waits.get(m.id)?.(m.data || JSON.parse(m.json)); } }; } }
  const scope = vm.createContext({ AudioWorkletProcessor, registerProcessor: (_, c) => { Made = c; }, sampleRate: rate, currentTime: 0, currentFrame: 0, wall: 0, S88Engine: Object.assign(async () => engine, { pieces }),
    Int32Array, Uint8Array, Float32Array, ArrayBuffer, SharedArrayBuffer, Atomics, structuredClone, ...(channel ? { MessageChannel: channel } : {}) });
  vm.runInContext(readFileSync(new URL('clockin.js', FILE), 'utf8') + '\n' + readFileSync(FILE, 'utf8') + '\nglobalThis.__s88now = () => wall;', scope);
  const p = new Made({ processorOptions: { wasm: null, ...options } }); await new Promise(r => setTimeout(r, 0));
  const out = [[new Float32Array(128), new Float32Array(128)]];
  return {
    said, out, p,
    tell: (m, t) => p.port.onmessage({ data: structuredClone(m, { transfer: t || [] }) }),
    ask(m, t) { return new Promise(ok => { waits.set(++id, ok); this.tell({ ...m, id }, t); }); },
    turn(blocks, wall) { let on = true; for (let k = 0; k < blocks && on; ++k) { if (wall != null) scope.wall = wall; on = p.process([], [out[0]]); scope.currentFrame += 128; scope.currentTime = scope.currentFrame / rate; } return on; },
  };
}
