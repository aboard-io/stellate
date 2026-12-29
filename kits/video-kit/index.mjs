// Stellate 88 VideoKit — Layer 1 (optional, MIT)
// Fantasy video chip (VSE-88) constants, modes, budgets, and instantiable facade.

export const VIDEO_SPEC = Object.freeze({
  chip: 'VSE-88',
  cmakeTarget: 'vse88',
  maxInstructions: 64,
  presets: Object.freeze({
    classic: { width: 320, height: 200 },
    wide: { width: 384, height: 216 },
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
]);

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
    setSize: (width, height) => host.call('setSize', Math.round(width), Math.round(height)),
    renderFrame: (time = 0) => host.call('renderFrame', Number(time)),
    dispose: () => host.dispose?.(),
  };
}
