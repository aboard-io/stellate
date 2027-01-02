// STELLATE 88: host layer declarations (ui/os/host/{host,browser,gpu-audio,mkv,encoder}.js).
// Not loaded by the page.

interface S88FilmEncoderOptions {
  w: number;
  h: number;
  fps: number;
  rate: number;
  scale?: number;
  format?: 'auto' | 'mp4' | 'webm' | string;
  asBlob?: boolean;
}

/** a way for sound or MIDI to come in or go out */
interface S88Device { id: string; name: string }

interface S88HostHandlers {
  pictures(): unknown;
  picturePanel(slot?: number, focus?: number): void;
  mic(on: boolean): Promise<boolean>;
  click(high: boolean): void;
  soundDevices(): Promise<{ inputs: S88Device[]; outputs: S88Device[] } | null>;
  soundOutput(id: string): Promise<boolean>;
  soundBuffer(way: string, playing: boolean): boolean;
  midiInputs(changed: (list: S88Device[]) => void): Promise<S88Device[] | null>;
  midiHear(id: string | null, heard?: (status: number, key: number, velocity: number, ms: number) => void): void;
  micRead(): { buf: Float32Array; rate: number } | null;
  say(text: string): void;
  now(): number;
  confirm(q: { title: string; text: string; ok?: string }, yes: () => void): void;
  prompt(q: { title: string; text: string; value: string; max?: number; upper?: boolean | undefined }, answer: (v: string) => void): void;
  frame(): number;
  gesture(): string | null;
  hidden(): boolean;
  script(src: string): Promise<boolean>;
  go(page: string): void;
  pickFile(exts: string[]): Promise<{ name: string; bytes: Uint8Array } | null>;
  copy(text: string): Promise<boolean>;
  copied(): Promise<string | null>;
  download(name: string, bytes: Uint8Array | Blob, mime?: string): boolean;
  kept(name: string): string | null;
  keep(name: string, text: string | null): boolean;
  encoder(o: S88FilmEncoderOptions): Promise<S88FilmEncoder | { why: string }>;
  hear(o: S88HeardSong | null): Promise<boolean>;
  sound(o: S88Sound | null, over?: () => void): Promise<boolean>;
  decode(bytes: ArrayBuffer, rate?: number): Promise<{ left: Float32Array, right: Float32Array, rate: number } | null>;
  sungParts(f: S88SungPart | null): void;
  compare(o: S88Compare | null, tell?: (id: string, args?: Record<string, string>) => void): boolean;
  band(song: any): Promise<boolean>; press(t: number, n: number, vel: number, heard?: boolean): void;
}
/** a song heard beside the open one: its id (the same one goes on, changed), the recordings that came with it, its bar and its gain */
interface S88HeardSong { id: string; song: any; media?: TakeFile[]; at?: number; section?: number; still?: boolean; gain?: number }
/** a sound by itself: tones, each at its moment for so long (seconds), or samples */
interface S88Sound { tones?: S88Tone[]; left?: Float32Array; right?: Float32Array; rate?: number; gain?: number; fade?: number; secs?: number }
/** two versions of the song, as the engine is given them, from a bar for so many seconds, and which is heard */
interface S88Compare { songs?: string[]; bar?: number; secs?: number; on: number }
type S88SungPart = (job: { media: number, sung: any }, from: number, data: Float32Array) => void;
interface S88Tone { hz: number; at?: number; len?: number; level?: number }

interface S88HostApi {
  hear(o: S88HeardSong | null): Promise<boolean>;
  sound(o: S88Sound | null, over?: () => void): Promise<boolean>;
  decode(bytes: ArrayBuffer, rate?: number): Promise<{ left: Float32Array, right: Float32Array, rate: number } | null>;
  sungParts(f: S88SungPart | null): void;
  compare(o: S88Compare | null, tell?: (id: string, args?: Record<string, string>) => void): boolean;
  band(song: any): Promise<boolean>; press(t: number, n: number, vel: number, heard?: boolean): void;
  ear: { song: S88HeardSong | null; sound: S88Sound | null; band: any; keys: { t: number, n: number, vel: number }[]; parts: S88SungPart | null; compare: S88Compare | null };
  hold(f: File | object[]): string; file(key: string): File | null; letGo(key: string): void;
  textMask?(pt:PaintApi,name:string,size:number,s:string):ReturnType<PaintApi['typeset']>;
  fontReady?(font:string): boolean;
  _trimMp4?(file: Uint8Array, lead: number, ms: number, moovFilePos?: number): Uint8Array;
}

// ======================================================================= mkv.js: window.S88Mkv

interface MkvVideoTrackInput {
  codec: string;
  w?: number;
  h?: number;
  fps?: number;
  priv?: Uint8Array | null;
}

interface MkvAudioTrackInput {
  codec: string;
  rate?: number;
  channels?: number;
  priv?: Uint8Array | null;
  delayNs?: number;
  prerollNs?: number;
}

interface MkvChunkInput {
  track: number;
  ms: number;
  key: boolean;
  data: Uint8Array;
  discardNs?: number;
}

interface MkvMuxInput {
  video: MkvVideoTrackInput & { w: number; h: number };
  audio?: (MkvAudioTrackInput & { rate: number; channels: number }) | null;
  chunks: readonly MkvChunkInput[];
  ms: number;
  app?: string;
}

interface MkvReadTrack {
  n: number;
  type: 'video' | 'audio' | 'other' | '';
  codec: string;
  w: number;
  h: number;
  rate: number;
  channels: number;
  priv: Uint8Array | null;
}

interface MkvReadBlock {
  track: number;
  ms: number;
  key: boolean;
  size: number;
  discardNs: number;
}

interface MkvReadCue {
  ms: number;
  pos: number;
}

interface MkvReadResult {
  doc: string;
  ms: number;
  scale: number;
  tracks: MkvReadTrack[];
  blocks: MkvReadBlock[];
  clusters: number;
  cues: MkvReadCue[];
  cuesOk: boolean;
}

interface S88MkvApi {
  plan(o:{bpm:number;bars:number;fps:number;rate?:number;tail?:number;map?:TempoMap|null}): {
    fps:number; rate:number; bpm:number; bars:number; frames:number; songFrames:number;
    samples:number; stopAt:number; ms:number; at(k:number):number; stepAt(k:number):number; frameOfBar(b:number):number;
  };
  webm(v: MkvVideoTrackInput, a?: MkvAudioTrackInput | null): boolean;
  opusHead(channels: number, rate: number, preskip: number): Uint8Array<ArrayBuffer>;
  muxParts(o: MkvMuxInput): Uint8Array<ArrayBuffer>[];
  mux(o: MkvMuxInput): Uint8Array<ArrayBuffer>;
  read(u: Uint8Array): MkvReadResult | null;
}

declare var S88Mkv: S88MkvApi;

// ======================================================================= encoder.js: window.S88Encoder

interface S88EncoderApi {
  open(o: S88FilmEncoderOptions): Promise<S88FilmEncoder | { why: string }>;
}

declare var S88Encoder: S88EncoderApi;

interface S88WebCodecsColorSpace {
  primaries?: string;
  transfer?: string;
  matrix?: string;
  fullRange?: boolean;
}

interface S88WebCodecsDecoderConfig {
  codec: string;
  codedWidth?: number;
  codedHeight?: number;
  numberOfChannels?: number;
  sampleRate?: number;
  description?: BufferSource;
  colorSpace?: S88WebCodecsColorSpace;
}

interface S88WebCodecsChunkMeta {
  decoderConfig?: S88WebCodecsDecoderConfig;
}

interface S88WebCodecsEncodedChunk {
  readonly type: 'key' | 'delta';
  readonly timestamp: number;
  readonly duration: number | null;
  readonly byteLength: number;
  copyTo(destination: BufferSource): void;
}

interface S88WebCodecsVideoConfig {
  codec: string;
  width: number;
  height: number;
  bitrate?: number;
  framerate?: number;
  latencyMode?: 'quality' | 'realtime';
  hardwareAcceleration?: 'no-preference' | 'prefer-hardware' | 'prefer-software';
  avc?: { format: 'annexb' | 'avc' };
}

interface S88WebCodecsAudioConfig {
  codec: string;
  sampleRate: number;
  numberOfChannels: number;
  bitrate?: number;
}

interface S88WebCodecsVideoFrame {
  close(): void;
}

interface S88WebCodecsVideoFrameCtor {
  new (
    data: BufferSource,
    init: { format: string; codedWidth: number; codedHeight: number; timestamp: number; duration?: number },
  ): S88WebCodecsVideoFrame;
}

interface S88WebCodecsAudioData {
  readonly numberOfFrames: number;
  copyTo(destination: BufferSource, options: { planeIndex: number; format?: string }): void;
  close(): void;
}

interface S88WebCodecsAudioDataCtor {
  new (init: {
    format: string;
    sampleRate: number;
    numberOfFrames: number;
    numberOfChannels: number;
    timestamp: number;
    data: BufferSource;
  }): S88WebCodecsAudioData;
}

interface S88WebCodecsVideoEncoder {
  readonly state: string;
  readonly encodeQueueSize: number;
  configure(config: S88WebCodecsVideoConfig): void;
  encode(frame: S88WebCodecsVideoFrame, options?: { keyFrame?: boolean }): void;
  flush(): Promise<void>;
  close(): void;
}

interface S88WebCodecsVideoEncoderCtor {
  new (init: {
    output: (chunk: S88WebCodecsEncodedChunk, meta?: S88WebCodecsChunkMeta) => void;
    error: (err: Error) => void;
  }): S88WebCodecsVideoEncoder;
  isConfigSupported(config: S88WebCodecsVideoConfig): Promise<{ supported?: boolean }>;
}

interface S88WebCodecsAudioEncoder {
  readonly state: string;
  readonly encodeQueueSize: number;
  configure(config: S88WebCodecsAudioConfig): void;
  encode(data: S88WebCodecsAudioData): void;
  flush(): Promise<void>;
  close(): void;
}

interface S88WebCodecsAudioEncoderCtor {
  new (init: {
    output: (chunk: S88WebCodecsEncodedChunk, meta?: S88WebCodecsChunkMeta) => void;
    error: (err: Error) => void;
  }): S88WebCodecsAudioEncoder;
  isConfigSupported(config: S88WebCodecsAudioConfig): Promise<{ supported?: boolean }>;
}

interface S88WebCodecsAudioDecoder {
  configure(config: S88WebCodecsDecoderConfig): void;
  decode(chunk: S88WebCodecsEncodedChunk): void;
  flush(): Promise<void>;
  close(): void;
}

interface S88WebCodecsAudioDecoderCtor {
  new (init: {
    output: (data: S88WebCodecsAudioData) => void;
    error: (err: Error) => void;
  }): S88WebCodecsAudioDecoder;
}

interface S88Mp4StreamTarget {
  readonly onData?: (data: Uint8Array<ArrayBuffer>, position: number) => void;
}

interface S88Mp4MuxerInstance {
  addVideoChunkRaw(
    data: Uint8Array,
    type: 'key' | 'delta',
    timestamp: number,
    duration: number,
    meta?: S88WebCodecsChunkMeta,
  ): void;
  addAudioChunkRaw(
    data: Uint8Array,
    type: 'key' | 'delta',
    timestamp: number,
    duration: number,
    meta?: S88WebCodecsChunkMeta,
  ): void;
  finalize(): void;
}

interface S88Mp4MuxerLib {
  StreamTarget: new (opts: { onData: (data: Uint8Array<ArrayBuffer>, position: number) => void }) => S88Mp4StreamTarget;
  Muxer: new (opts: {
    target: S88Mp4StreamTarget;
    video: { codec: string; width: number; height: number; frameRate: number };
    audio: { codec: string; numberOfChannels: number; sampleRate: number };
    fastStart: boolean;
    firstTimestampBehavior: string;
  }) => S88Mp4MuxerInstance;
}

// ======================================================================= gpu-audio.js: window.S88GpuAudio

interface S88GpuBuffer {
  mapAsync(mode: number): Promise<void>;
  getMappedRange(offset?: number, size?: number): ArrayBuffer;
  unmap(): void;
  destroy(): void;
}

interface S88GpuShaderModule {}
interface S88GpuBindGroupLayout {}
interface S88GpuBindGroup {}

interface S88GpuComputePipeline {
  getBindGroupLayout(index: number): S88GpuBindGroupLayout;
}

interface S88GpuComputePassEncoder {
  setPipeline(pipeline: S88GpuComputePipeline): void;
  setBindGroup(index: number, bindGroup: S88GpuBindGroup): void;
  dispatchWorkgroups(workgroupCountX: number): void;
  end(): void;
}

interface S88GpuCommandBuffer {}

interface S88GpuCommandEncoder {
  beginComputePass(): S88GpuComputePassEncoder;
  copyBufferToBuffer(
    source: S88GpuBuffer,
    sourceOffset: number,
    destination: S88GpuBuffer,
    destinationOffset: number,
    size: number,
  ): void;
  finish(): S88GpuCommandBuffer;
}

interface S88GpuQueue {
  writeBuffer(buffer: S88GpuBuffer, bufferOffset: number, data: BufferSource): void;
  submit(commandBuffers: readonly S88GpuCommandBuffer[]): void;
}

interface S88GpuDevice {
  readonly queue: S88GpuQueue;
  readonly lost?: Promise<unknown>;
  createBuffer(descriptor: { size: number; usage: number }): S88GpuBuffer;
  createShaderModule(descriptor: { code: string }): S88GpuShaderModule;
  createComputePipeline(descriptor: {
    layout: 'auto';
    compute: { module: S88GpuShaderModule; entryPoint: string };
  }): S88GpuComputePipeline;
  createBindGroup(descriptor: {
    layout: S88GpuBindGroupLayout;
    entries: readonly { binding: number; resource: { buffer: S88GpuBuffer } }[];
  }): S88GpuBindGroup;
  createCommandEncoder(): S88GpuCommandEncoder;
}

interface S88GpuAdapter {
  requestDevice(): Promise<S88GpuDevice | null>;
}

interface S88GpuNavigator {
  requestAdapter(): Promise<S88GpuAdapter | null>;
}

interface GpuAudioMode {
  freq: number;
  amp?: number;
  decay?: number;
  decayRate?: number;
  phase?: number;
  pan?: number;
}

interface GpuAudioModalOptions {
  modes: readonly GpuAudioMode[];
  frames: number;
  sampleRate?: number;
  channels?: number;
  stereo?: boolean;
  preferGpu?: boolean;
  workgroupSize?: number;
}

type GpuAudioModalResult =
  | {
      samples: Float32Array<ArrayBuffer>;
      left: Float32Array<ArrayBuffer>;
      right: Float32Array<ArrayBuffer>;
      channels: 1;
      frames: number;
      sampleRate: number;
      modeCount: number;
      backend: 'cpu' | 'webgpu';
    }
  | {
      left: Float32Array<ArrayBuffer>;
      right: Float32Array<ArrayBuffer>;
      channels: 2;
      frames: number;
      sampleRate: number;
      modeCount: number;
      backend: 'cpu' | 'webgpu';
    };

interface GpuAudioStereoBuffer {
  left: ArrayLike<number>;
  right: ArrayLike<number>;
}

type GpuAudioConvolveInput =
  | Float32Array
  | ArrayLike<number>
  | GpuAudioStereoBuffer
  | readonly [ArrayLike<number>, ArrayLike<number>];

interface GpuAudioConvolveOptions {
  preferGpu?: boolean;
  outputLength?: number;
  workgroupSize?: number;
}

interface S88GpuAudioApi {
  isAvailable(): boolean;
  info(): { available: boolean; backend: 'webgpu' | 'cpu' };
  wgslModalShader(workgroupSize?: number): string;
  wgslConvolveShader(workgroupSize?: number): string;
  renderModalBank(opts?: GpuAudioModalOptions | null): Promise<GpuAudioModalResult>;
  convolve(
    signal: GpuAudioConvolveInput,
    ir: GpuAudioConvolveInput,
    opts?: GpuAudioConvolveOptions,
  ): Promise<Float32Array<ArrayBuffer> | { left: Float32Array<ArrayBuffer>; right: Float32Array<ArrayBuffer> }>;
}

declare var S88GpuAudio: S88GpuAudioApi;

interface Window {
  S88Encoder?: S88EncoderApi;
  S88GpuAudio?: S88GpuAudioApi;
  webkitAudioContext?: typeof AudioContext;
  Mp4Muxer?: S88Mp4MuxerLib;
  VideoEncoder?: S88WebCodecsVideoEncoderCtor;
  AudioEncoder?: S88WebCodecsAudioEncoderCtor;
  VideoFrame?: S88WebCodecsVideoFrameCtor;
  AudioData?: S88WebCodecsAudioDataCtor;
  AudioDecoder?: S88WebCodecsAudioDecoderCtor;
}
