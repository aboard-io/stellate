// STELLATE 88 system software: zero-dependency WebGPU compute audio accelerator for offline
// synthesis and processing (modal resonator banks of 512-2048+ damped modes and parallel linear
// convolution), with an exact JS CPU fallback when navigator.gpu is unavailable.
(function (/** @type {{ S88GpuAudio?: S88GpuAudioApi }} */ root) {
  'use strict';

  const TWO_PI = Math.PI * 2;
  const MAX_WORKGROUPS_PER_DISPATCH = 65535;
  const MODE_STRIDE_FLOATS = 8; // 32 bytes, 16-byte aligned WGSL struct

  /** @type {Promise<S88GpuDevice | null> | null} */
  let devicePromise = null;

  const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) =>
    v < lo ? lo : v > hi ? hi : v;

  const sanitizeWorkgroupSize = (/** @type {number | undefined} */ n) => {
    const v = Math.floor(Number(n) || 64);
    return clamp(v, 1, 256);
  };

  /** @param {unknown} v @returns {v is S88GpuNavigator} */
  function isGpuNavigator(v) {
    return typeof v === 'object' && v !== null && 'requestAdapter' in v && typeof v.requestAdapter === 'function';
  }

  /** @returns {S88GpuNavigator | null} */
  function getGpu() {
    if (typeof navigator === 'undefined' || !navigator || !('gpu' in navigator)) return null;
    return isGpuNavigator(navigator.gpu) ? navigator.gpu : null;
  }

  function isAvailable() {
    return getGpu() !== null;
  }

  /** @returns {{ available: boolean, backend: 'webgpu' | 'cpu' }} */
  function info() {
    const available = isAvailable();
    return { available, backend: available ? 'webgpu' : 'cpu' };
  }

  /** @returns {Promise<S88GpuDevice | null>} */
  async function getDevice() {
    const gpu = getGpu();
    if (!gpu) return null;
    if (!devicePromise) {
      devicePromise = (async () => {
        try {
          const adapter = await gpu.requestAdapter();
          if (!adapter) return null;
          const device = await adapter.requestDevice();
          if (device && device.lost && typeof device.lost.then === 'function') {
            device.lost.then(() => { devicePromise = null; });
          }
          return device || null;
        } catch (e) {
          return null;
        }
      })();
    }
    return devicePromise;
  }

  function wgslModalShader(workgroupSize = 64) {
    const wg = sanitizeWorkgroupSize(workgroupSize);
    return [
      'struct ModalParams {',
      '  frames: u32,',
      '  modeCount: u32,',
      '  channels: u32,',
      '  frameOffset: u32,',
      '  sampleRate: f32,',
      '  pad0: f32,',
      '  pad1: f32,',
      '  pad2: f32,',
      '};',
      '',
      'struct ModalMode {',
      '  freq: f32,',
      '  amp: f32,',
      '  decayRate: f32,',
      '  phase: f32,',
      '  gainL: f32,',
      '  gainR: f32,',
      '  pad0: f32,',
      '  pad1: f32,',
      '};',
      '',
      '@group(0) @binding(0) var<uniform> params: ModalParams;',
      '@group(0) @binding(1) var<storage, read> modes: array<ModalMode>;',
      '@group(0) @binding(2) var<storage, read_write> outL: array<f32>;',
      '@group(0) @binding(3) var<storage, read_write> outR: array<f32>;',
      '',
      'const TWO_PI: f32 = 6.283185307179586;',
      '',
      `@compute @workgroup_size(${wg})`,
      'fn main(@builtin(global_invocation_id) gid: vec3<u32>) {',
      '  let frame = params.frameOffset + gid.x;',
      '  if (frame >= params.frames) {',
      '    return;',
      '  }',
      '  let t = f32(frame) / params.sampleRate;',
      '  var accL: f32 = 0.0;',
      '  var accR: f32 = 0.0;',
      '  for (var m: u32 = 0u; m < params.modeCount; m = m + 1u) {',
      '    let mode = modes[m];',
      '    let env = exp(-mode.decayRate * t);',
      '    let s = mode.amp * env * sin(TWO_PI * mode.freq * t + mode.phase);',
      '    if (params.channels == 1u) {',
      '      accL = accL + s;',
      '    } else {',
      '      accL = accL + s * mode.gainL;',
      '      accR = accR + s * mode.gainR;',
      '    }',
      '  }',
      '  outL[frame] = accL;',
      '  if (params.channels == 2u) {',
      '    outR[frame] = accR;',
      '  }',
      '}',
      '',
    ].join('\n');
  }

  function wgslConvolveShader(workgroupSize = 64) {
    const wg = sanitizeWorkgroupSize(workgroupSize);
    return [
      'struct ConvParams {',
      '  signalLen: u32,',
      '  irLen: u32,',
      '  outLen: u32,',
      '  outOffset: u32,',
      '};',
      '',
      '@group(0) @binding(0) var<uniform> params: ConvParams;',
      '@group(0) @binding(1) var<storage, read> signal: array<f32>;',
      '@group(0) @binding(2) var<storage, read> ir: array<f32>;',
      '@group(0) @binding(3) var<storage, read_write> output: array<f32>;',
      '',
      `@compute @workgroup_size(${wg})`,
      'fn main(@builtin(global_invocation_id) gid: vec3<u32>) {',
      '  let n = params.outOffset + gid.x;',
      '  if (n >= params.outLen) {',
      '    return;',
      '  }',
      '  var kMin: u32 = 0u;',
      '  if (n >= params.signalLen) {',
      '    kMin = n - params.signalLen + 1u;',
      '  }',
      '  var kMax: u32 = params.irLen;',
      '  if (n + 1u < kMax) {',
      '    kMax = n + 1u;',
      '  }',
      '  var acc: f32 = 0.0;',
      '  for (var k: u32 = kMin; k < kMax; k = k + 1u) {',
      '    acc = acc + signal[n - k] * ir[k];',
      '  }',
      '  output[n] = acc;',
      '}',
      '',
    ].join('\n');
  }

  /**
   * @param {readonly GpuAudioMode[]} modes
   * @param {1 | 2} channels
   * @returns {Float32Array<ArrayBuffer>}
   */
  function packModes(modes, channels) {
    const modeCount = modes.length;
    const packed = new Float32Array(Math.max(1, modeCount) * MODE_STRIDE_FLOATS);
    for (let i = 0; i < modeCount; ++i) {
      const m = modes[i] || { freq: 0 };
      const freq = Number.isFinite(m.freq) ? m.freq : 0;
      const amp = m.amp !== undefined && Number.isFinite(m.amp) ? m.amp : 1;
      let decayRate = 0;
      if (m.decayRate !== undefined && Number.isFinite(m.decayRate)) {
        decayRate = Math.max(0, m.decayRate);
      } else if (m.decay !== undefined && Number.isFinite(m.decay) && m.decay > 0) {
        decayRate = 1 / m.decay;
      }
      const phase = m.phase !== undefined && Number.isFinite(m.phase) ? m.phase : 0;
      let gainL = 1;
      let gainR = 1;
      if (channels === 2) {
        const pan = m.pan !== undefined && Number.isFinite(m.pan) ? clamp(m.pan, -1, 1) : 0;
        const theta = ((pan + 1) * 0.25) * Math.PI;
        gainL = Math.cos(theta);
        gainR = Math.sin(theta);
      }
      const o = i * MODE_STRIDE_FLOATS;
      packed[o] = freq;
      packed[o + 1] = amp;
      packed[o + 2] = decayRate;
      packed[o + 3] = phase;
      packed[o + 4] = gainL;
      packed[o + 5] = gainR;
    }
    return packed;
  }

  /**
   * @param {Float32Array<ArrayBuffer>} packed
   * @param {number} modeCount
   * @param {number} frames
   * @param {number} sampleRate
   * @param {1 | 2} channels
   * @returns {GpuAudioModalResult}
   */
  function renderModalBankCpu(packed, modeCount, frames, sampleRate, channels) {
    const outL = new Float32Array(frames);
    const outR = channels === 2 ? new Float32Array(frames) : outL;
    for (let i = 0; i < frames; ++i) {
      const t = i / sampleRate;
      let accL = 0;
      let accR = 0;
      for (let m = 0; m < modeCount; ++m) {
        const o = m * MODE_STRIDE_FLOATS;
        const freq = packed[o] ?? 0;
        const amp = packed[o + 1] ?? 0;
        const decayRate = packed[o + 2] ?? 0;
        const phase = packed[o + 3] ?? 0;
        const env = decayRate > 0 ? Math.exp(-decayRate * t) : 1;
        const s = amp * env * Math.sin(TWO_PI * freq * t + phase);
        if (channels === 1) {
          accL += s;
        } else {
          accL += s * (packed[o + 4] ?? 0);
          accR += s * (packed[o + 5] ?? 0);
        }
      }
      outL[i] = accL;
      if (channels === 2) outR[i] = accR;
    }
    return channels === 1
      ? { samples: outL, left: outL, right: outL, channels: 1, frames, sampleRate, modeCount, backend: 'cpu' }
      : { left: outL, right: outR, channels: 2, frames, sampleRate, modeCount, backend: 'cpu' };
  }

  /**
   * @param {S88GpuDevice} device
   * @param {Float32Array<ArrayBuffer>} packed
   * @param {number} modeCount
   * @param {number} frames
   * @param {number} sampleRate
   * @param {1 | 2} channels
   * @param {number} workgroupSize
   * @returns {Promise<GpuAudioModalResult>}
   */
  async function renderModalBankGpu(device, packed, modeCount, frames, sampleRate, channels, workgroupSize) {
    const gpuBufUsage = GPUBufferUsage;
    const gpuMapMode = GPUMapMode;
    const wg = sanitizeWorkgroupSize(workgroupSize);
    const outBytes = Math.max(4, frames * 4);
    const modeBuf = device.createBuffer({
      size: Math.max(32, packed.byteLength),
      usage: gpuBufUsage.STORAGE | gpuBufUsage.COPY_DST,
    });
    const outLBuf = device.createBuffer({
      size: outBytes,
      usage: gpuBufUsage.STORAGE | gpuBufUsage.COPY_SRC,
    });
    const outRBuf = device.createBuffer({
      size: channels === 2 ? outBytes : 4,
      usage: gpuBufUsage.STORAGE | gpuBufUsage.COPY_SRC,
    });
    const uniformBuf = device.createBuffer({
      size: 32,
      usage: gpuBufUsage.UNIFORM | gpuBufUsage.COPY_DST,
    });
    const readL = device.createBuffer({
      size: outBytes,
      usage: gpuBufUsage.MAP_READ | gpuBufUsage.COPY_DST,
    });
    const readR = channels === 2 ? device.createBuffer({
      size: outBytes,
      usage: gpuBufUsage.MAP_READ | gpuBufUsage.COPY_DST,
    }) : null;
    try {
      device.queue.writeBuffer(modeBuf, 0, packed);
      const module = device.createShaderModule({ code: wgslModalShader(wg) });
      const pipeline = device.createComputePipeline({
        layout: 'auto',
        compute: { module, entryPoint: 'main' },
      });
      const bindGroup = device.createBindGroup({
        layout: pipeline.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: { buffer: uniformBuf } },
          { binding: 1, resource: { buffer: modeBuf } },
          { binding: 2, resource: { buffer: outLBuf } },
          { binding: 3, resource: { buffer: outRBuf } },
        ],
      });
      const maxChunk = MAX_WORKGROUPS_PER_DISPATCH * wg;
      const uBuf = new ArrayBuffer(32);
      const u32 = new Uint32Array(uBuf);
      const f32 = new Float32Array(uBuf);
      for (let offset = 0; offset < frames; offset += maxChunk) {
        const count = Math.min(maxChunk, frames - offset);
        u32[0] = frames;
        u32[1] = modeCount;
        u32[2] = channels;
        u32[3] = offset;
        f32[4] = sampleRate;
        device.queue.writeBuffer(uniformBuf, 0, uBuf);
        const enc = device.createCommandEncoder();
        const pass = enc.beginComputePass();
        pass.setPipeline(pipeline);
        pass.setBindGroup(0, bindGroup);
        pass.dispatchWorkgroups(Math.ceil(count / wg));
        pass.end();
        device.queue.submit([enc.finish()]);
      }
      const copyEnc = device.createCommandEncoder();
      copyEnc.copyBufferToBuffer(outLBuf, 0, readL, 0, frames * 4);
      if (channels === 2 && readR) copyEnc.copyBufferToBuffer(outRBuf, 0, readR, 0, frames * 4);
      device.queue.submit([copyEnc.finish()]);
      await readL.mapAsync(gpuMapMode.READ);
      const outL = new Float32Array(readL.getMappedRange(0, frames * 4)).slice();
      readL.unmap();
      let outR = outL;
      if (channels === 2 && readR) {
        await readR.mapAsync(gpuMapMode.READ);
        outR = new Float32Array(readR.getMappedRange(0, frames * 4)).slice();
        readR.unmap();
      }
      return channels === 1
        ? { samples: outL, left: outL, right: outL, channels: 1, frames, sampleRate, modeCount, backend: 'webgpu' }
        : { left: outL, right: outR, channels: 2, frames, sampleRate, modeCount, backend: 'webgpu' };
    } finally {
      modeBuf.destroy();
      outLBuf.destroy();
      outRBuf.destroy();
      uniformBuf.destroy();
      readL.destroy();
      if (readR) readR.destroy();
    }
  }

  /**
   * Renders a bank of damped resonant sine modes in parallel offline.
   * @param {GpuAudioModalOptions | null} [opts]
   * @returns {Promise<GpuAudioModalResult>}
   */
  async function renderModalBank(opts) {
    const modes = opts && Array.isArray(opts.modes) ? opts.modes : [];
    const frames = Math.max(0, Math.floor(Number(opts ? opts.frames : 0) || 0));
    const sampleRate = opts && typeof opts.sampleRate === 'number' && Number.isFinite(opts.sampleRate) && opts.sampleRate > 0 ? opts.sampleRate : 48000;
    /** @type {1 | 2} */
    const channels = opts && (opts.stereo || opts.channels === 2) ? 2 : 1;
    const workgroupSize = sanitizeWorkgroupSize(opts ? opts.workgroupSize : undefined);
    if (frames === 0 || modes.length === 0) {
      const emptyL = new Float32Array(frames);
      const emptyR = channels === 2 ? new Float32Array(frames) : emptyL;
      return channels === 1
        ? { samples: emptyL, left: emptyL, right: emptyL, channels: 1, frames, sampleRate, modeCount: modes.length, backend: 'cpu' }
        : { left: emptyL, right: emptyR, channels: 2, frames, sampleRate, modeCount: modes.length, backend: 'cpu' };
    }
    const packed = packModes(modes, channels);
    if (!opts || opts.preferGpu !== false) {
      const device = await getDevice();
      if (device) {
        try {
          return await renderModalBankGpu(device, packed, modes.length, frames, sampleRate, channels, workgroupSize);
        } catch (e) {
          // Graceful fallback to CPU when WebGPU execution fails.
        }
      }
    }
    return renderModalBankCpu(packed, modes.length, frames, sampleRate, channels);
  }

  /**
   * @param {GpuAudioConvolveInput} input
   * @returns {input is GpuAudioStereoBuffer | readonly [ArrayLike<number>, ArrayLike<number>]}
   */
  function isStereo(input) {
    if (!input || ArrayBuffer.isView(input)) return false;
    if (Array.isArray(input)) {
      return input.length === 2 && (ArrayBuffer.isView(input[0]) || Array.isArray(input[0]));
    }
    return 'left' in input && 'right' in input && !!input.left && !!input.right;
  }

  /**
   * @param {Float32Array | ArrayLike<number>} input
   * @returns {Float32Array<ArrayBuffer>}
   */
  function toFloat32(input) {
    if (input instanceof Float32Array && input.buffer instanceof ArrayBuffer) {
      return new Float32Array(input.buffer, input.byteOffset, input.length);
    }
    return Float32Array.from(input || []);
  }

  /**
   * @param {GpuAudioStereoBuffer | readonly [ArrayLike<number>, ArrayLike<number>]} input
   * @returns {{ left: Float32Array<ArrayBuffer>, right: Float32Array<ArrayBuffer> }}
   */
  function toStereo(input) {
    if (Array.isArray(input)) return { left: toFloat32(input[0]), right: toFloat32(input[1]) };
    if ('left' in input && 'right' in input) return { left: toFloat32(input.left), right: toFloat32(input.right) };
    return { left: new Float32Array(0), right: new Float32Array(0) };
  }

  /**
   * @param {Float32Array<ArrayBuffer>} signal
   * @param {Float32Array<ArrayBuffer>} ir
   * @param {number} outLen
   * @returns {Float32Array<ArrayBuffer>}
   */
  function convolveMonoCpu(signal, ir, outLen) {
    const out = new Float32Array(outLen);
    const sLen = signal.length;
    const hLen = ir.length;
    if (sLen === 0 || hLen === 0 || outLen === 0) return out;
    const fullLen = sLen + hLen - 1;
    const limit = Math.min(outLen, fullLen);
    for (let n = 0; n < limit; ++n) {
      const kMin = n >= sLen ? n - sLen + 1 : 0;
      const kMax = Math.min(n, hLen - 1);
      let acc = 0;
      for (let k = kMin; k <= kMax; ++k) {
        acc += (signal[n - k] ?? 0) * (ir[k] ?? 0);
      }
      out[n] = acc;
    }
    return out;
  }

  /**
   * @param {S88GpuDevice} device
   * @param {Float32Array<ArrayBuffer>} signal
   * @param {Float32Array<ArrayBuffer>} ir
   * @param {number} outLen
   * @param {number} workgroupSize
   * @returns {Promise<Float32Array<ArrayBuffer>>}
   */
  async function convolveMonoGpu(device, signal, ir, outLen, workgroupSize) {
    const gpuBufUsage = GPUBufferUsage;
    const gpuMapMode = GPUMapMode;
    const wg = sanitizeWorkgroupSize(workgroupSize);
    const sigBuf = device.createBuffer({ size: Math.max(4, signal.byteLength), usage: gpuBufUsage.STORAGE | gpuBufUsage.COPY_DST });
    const irBuf = device.createBuffer({ size: Math.max(4, ir.byteLength), usage: gpuBufUsage.STORAGE | gpuBufUsage.COPY_DST });
    const outBuf = device.createBuffer({ size: Math.max(4, outLen * 4), usage: gpuBufUsage.STORAGE | gpuBufUsage.COPY_SRC });
    const uniformBuf = device.createBuffer({ size: 16, usage: gpuBufUsage.UNIFORM | gpuBufUsage.COPY_DST });
    const readBuf = device.createBuffer({ size: Math.max(4, outLen * 4), usage: gpuBufUsage.MAP_READ | gpuBufUsage.COPY_DST });
    try {
      device.queue.writeBuffer(sigBuf, 0, signal);
      device.queue.writeBuffer(irBuf, 0, ir);
      const module = device.createShaderModule({ code: wgslConvolveShader(wg) });
      const pipeline = device.createComputePipeline({
        layout: 'auto',
        compute: { module, entryPoint: 'main' },
      });
      const bindGroup = device.createBindGroup({
        layout: pipeline.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: { buffer: uniformBuf } },
          { binding: 1, resource: { buffer: sigBuf } },
          { binding: 2, resource: { buffer: irBuf } },
          { binding: 3, resource: { buffer: outBuf } },
        ],
      });
      const maxChunk = MAX_WORKGROUPS_PER_DISPATCH * wg;
      const params = new Uint32Array(4);
      for (let offset = 0; offset < outLen; offset += maxChunk) {
        const count = Math.min(maxChunk, outLen - offset);
        params[0] = signal.length;
        params[1] = ir.length;
        params[2] = outLen;
        params[3] = offset;
        device.queue.writeBuffer(uniformBuf, 0, params);
        const enc = device.createCommandEncoder();
        const pass = enc.beginComputePass();
        pass.setPipeline(pipeline);
        pass.setBindGroup(0, bindGroup);
        pass.dispatchWorkgroups(Math.ceil(count / wg));
        pass.end();
        device.queue.submit([enc.finish()]);
      }
      const copyEnc = device.createCommandEncoder();
      copyEnc.copyBufferToBuffer(outBuf, 0, readBuf, 0, outLen * 4);
      device.queue.submit([copyEnc.finish()]);
      await readBuf.mapAsync(gpuMapMode.READ);
      const out = new Float32Array(readBuf.getMappedRange(0, outLen * 4)).slice();
      readBuf.unmap();
      return out;
    } finally {
      sigBuf.destroy();
      irBuf.destroy();
      outBuf.destroy();
      uniformBuf.destroy();
      readBuf.destroy();
    }
  }

  /**
   * Parallel offline linear convolution for mono or stereo buffers.
   * @param {GpuAudioConvolveInput} signal
   * @param {GpuAudioConvolveInput} ir
   * @param {GpuAudioConvolveOptions} [opts]
   */
  async function convolve(signal, ir, opts = {}) {
    const preferGpu = opts.preferGpu !== false;
    const workgroupSize = sanitizeWorkgroupSize(opts.workgroupSize);
    const sigStereo = isStereo(signal);
    const irStereo = isStereo(ir);

    const runOne = async (/** @type {Float32Array<ArrayBuffer>} */ s, /** @type {Float32Array<ArrayBuffer>} */ h) => {
      const fullLen = s.length > 0 && h.length > 0 ? s.length + h.length - 1 : 0;
      const outLen = opts.outputLength !== undefined ? Math.max(0, Math.floor(opts.outputLength)) : fullLen;
      if (outLen === 0 || s.length === 0 || h.length === 0) return new Float32Array(outLen);
      if (preferGpu) {
        const device = await getDevice();
        if (device) {
          try {
            return await convolveMonoGpu(device, s, h, outLen, workgroupSize);
          } catch (e) {
            // Fall through to CPU fallback.
          }
        }
      }
      return convolveMonoCpu(s, h, outLen);
    };

    if (!sigStereo && !irStereo) {
      return runOne(toFloat32(signal), toFloat32(ir));
    }
    const sPair = sigStereo ? toStereo(signal) : { left: toFloat32(signal), right: toFloat32(signal) };
    const hPair = irStereo ? toStereo(ir) : { left: toFloat32(ir), right: toFloat32(ir) };
    const [left, right] = await Promise.all([
      runOne(sPair.left, hPair.left),
      runOne(sPair.right, hPair.right),
    ]);
    return { left, right };
  }

  /** @type {S88GpuAudioApi} */
  const api = {
    isAvailable,
    info,
    wgslModalShader,
    wgslConvolveShader,
    renderModalBank,
    convolve,
  };

  root.S88GpuAudio = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
