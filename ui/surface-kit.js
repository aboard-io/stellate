// What a page lends the controls, read late: a name may load it.
(function (W) {
'use strict';
const P = W.S88Plain;
if (!P) return;
const song = () => W.S88.song;
P._undo = W.S88Doc;
P.meters = {
  get source() { return W.S88; },
  said: (...a) => W.S88RackLabs.said(...a)
};
P.onEdit = heard => {
  const list = W.S88Doc?.listeners;
  list?.push(heard);
  return () => {
    const i = list?.indexOf(heard) ?? -1;
    if (i >= 0) list.splice(i, 1);
  };
};
P.filterPlot = {
  get types() { return W.S88.FILTERS; },
  uses: (...a) => W.S88.filterUses(...a),
  curve: (...a) => W.S88D.filterCurve(...a)
};
P.commandIcon = id => W.S88C?.get?.(id)?.icon;
P.tableSets = () => W.S88D.tableSets(song());
P.mainControls = t => W.S88Hosts.main(song(), t);
P.setting = path => W.S88Ops.get(song(), path.map(key => /^\d+$/.test(key) ? +key : key));
P.instruments = {
  get catalog() { return W.S88Instruments; },
  get model() { return W.S88; },
  get commands() { return W.S88C; }
};
/**
 * @param {Window} page
 * @returns {page is Window & { S88SoundKinds: { mainOp(patch: Patch): number } }}
 */
function hasKinds(page) { return 'S88SoundKinds' in page; }
P.instrumentArt = {
  model: (type, wave) => W.S88.KINDS[type]?.models[wave] || '',
  main(patch) {
    if (!hasKinds(W)) return null;
    const k = W.S88SoundKinds.mainOp(patch);
    return k < 0 ? null : W.S88.layers(patch)[k];
  },
  racked(track) {
    const s = W.S88?.song, t = s ? s.tracks.indexOf(track) : -1;
    if (t < 0) return false;
    if (track.mode === 3) {
      return !!track.kit?.some(q => q?.ops?.[0]?.type === 'DRUM') && !!W.S88DrumMachines?.of(track);
    }
    return (!track.host || track.host.id === 'rack') && !!s.micro?.length && W.S88Racks?.rackAt(s, t) != null;
  }
};
P.equalizer = W.S88;
P.lfo = {
  get model() { return W.S88; },
  get points() { return W.S88D.lfoPoints; }
};
P.envelopeEditor = {
  song,
  get model() { return W.S88; },
  get definitions() { return W.S88D; },
  get shapes() { return W.S88App.MSEG_SHAPES; },
  exec: (...args) => W.S88C.exec(...args)
};
P.filterEditor = {
  song,
  get model() { return W.S88; },
  get definitions() { return W.S88D; },
  get labels() { return W.S88Settings; },
  exec: (...args) => W.S88C.exec(...args)
};
P.transformGrid = {
  get transforms() { return W.S88Transforms; },
  get tiles() { return W.S88TransformTiles; },
  get current() { return W.S88App?.transforms?.current; },
  get key() { return song()?.key || 0; },
  get scale() { return song()?.scale || 'MAJOR'; },
  get bpm() { return song()?.bpm; },
  get track() { return W.S88State?.U?.track || 0; },
  get notePreview() { return W.S88?.notePreview?.bind(W.S88); },
  get preview() { return W.S88?.preview?.bind(W.S88); },
  play() {
    if (!W.S88C?.exec) return false;
    W.S88C.exec('transport.play');
    return true;
  },
  tried: () => W.S88Doc?.tried?.(),
  select(program) { if (W.S88App?.transforms) W.S88App.transforms.current = program; },
  programs: () => W.S88App?.transforms?.allPrograms?.(song()),
  save: (name, program) => W.S88C?.exec('transform.save', { name, program })
};
})(window);
