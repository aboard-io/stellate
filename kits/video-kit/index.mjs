// Stellate 88 VideoKit — Layer 1 (optional, MIT)
// Fantasy video chip (VSE-88) constants, modes, budgets, and instantiable facade.

export const VIDEO_SPEC = Object.freeze({
  chip: 'VSE-88',
  cmakeTarget: 'vse88',
  maxInstructions: 64,
  presets: Object.freeze({
    classic: Object.freeze({ width: 320, height: 200 }),
    wide: Object.freeze({ width: 384, height: 216 }),
  }),
  glitchEffects: 16,
  wipes: 10,
});

export const VIDEO_MODES = Object.freeze([
  { id: 'plasma', name: 'Plasma' },
  { id: 'munch', name: 'Munching squares' },
  { id: 'tunnel', name: 'Tunnel' },
  { id: 'kaleido', name: 'Kaleidoscope' },
  { id: 'orbit', name: 'Orbits' },
  { id: 'bloom', name: 'Bloom' },
  { id: 'spiral', name: 'Spiral' },
  { id: 'pendwave', name: 'Pendulums' },
  { id: 'lava', name: 'Lava' },
  { id: 'scope', name: 'Bars' },
].map(mode => Object.freeze(mode)));

function dimension(value) {
  const pixels = Math.round(value);
  if (!Number.isSafeInteger(pixels) || pixels < 1) throw new RangeError('Expected a positive pixel count');
  return pixels;
}

/** Wrap a VSE-88 backend host (WASM or mock) in a clean VideoEngine interface. */
export function createVideoEngine(host) {
  if (!host || typeof host.call !== 'function') {
    throw new TypeError('createVideoEngine requires a host with .call(cmd, ...args)');
  }
  return {
    spec: VIDEO_SPEC,
    modes: VIDEO_MODES,
    call: (cmd, ...args) => host.call(cmd, ...args),
    setMode: mode => host.call('setMode', String(mode)),
    setSize: (width, height) => host.call('setSize', dimension(width), dimension(height)),
    renderFrame(time = 0) {
      const seconds = Number(time);
      if (!Number.isFinite(seconds)) throw new RangeError('Frame time must be finite');
      return host.call('renderFrame', seconds);
    },
    dispose: () => host.dispose?.(),
  };
}
