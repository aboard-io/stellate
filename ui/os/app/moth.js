// The settings belong to the song. Holding the lamp is a performance.
(function () {
'use strict';
const { S88: M, S88C: C, S88App: A } = window;
const msg = /** @type {any} */ (window).S88L10n.t;
const type = 'MOTH', icon = 'fx:FILTER';
const presets = {
  best: M.insert({ type }),
  brushed: M.insert({ type, p: [32, 24, 9, 73], mix: 42 }),
  night: M.insert({ type, p: [93, 42, 64, 82], mix: 85 }),
  lace: M.insert({ type, p: [84, 100, 98, 8], mix: 100 }),
};
const keys = ['flutter', 'appetite', 'fray', 'mending', 'mix'];
const writes = ['tracks.*.inserts', 'tracks.*.insert'];

function locate(c, a) {
  const t = a.t ?? c.t;
  const track = Number.isInteger(t) && c.s.tracks[t];
  const list = track ? A.inserts(track) : [];
  const on = list.findIndex(x => x?.type === type && x.on !== 0);
  const slot = on >= 0 ? on : list.findIndex(x => x?.type === type);
  return { t, track, list, slot, on };
}

function addError(c, a) {
  const { track, list, slot } = locate(c, a);
  const preset = a.preset ?? 'best';
  if (!track || typeof preset !== 'string' || !Object.hasOwn(presets, preset))
    return msg('moth-invalid');
  return slot < 0 && A.insertFree(list) >= M.MAX_INSERTS ? msg('moth-full') : '';
}

function editError(c, a) {
  if (locate(c, a).slot < 0) return msg('moth-missing');
  return keys.includes(a.key) && Number.isInteger(a.value) && a.value >= 0 && a.value <= 100
    ? '' : msg('moth-bad-value');
}

const needs = c => locate(c, {}).on < 0 ? ['moth.use', {}] : null;
C.defs('moth', [
  { id: 'moth.use', args: { t: 'int?', preset: 'str?' }, writes, icon,
    label: () => msg('moth-use'), tip: () => msg('moth-use-tip'),
    when: (c, a) => !addError(c, a), whyNot: addError,
    gen: () => ({ preset: 'best' }),
    run(c, a) {
      const { t, slot } = locate(c, a);
      return A.insertOps(t, list => {
        if (slot >= 0 && a.preset == null) list[slot].on = 1;
        else {
          const x = presets[a.preset ?? 'best'];
          list[slot < 0 ? A.insertFree(list) : slot] = { ...x, p: x.p.slice() };
        }
        return list;
      });
    } },
  { id: 'moth.set', args: { t: 'int?', key: 'str', value: 'int' }, writes, icon, needs,
    label: () => msg('moth-set'), tip: () => msg('moth-about'),
    when: (c, a) => !editError(c, a), whyNot: editError,
    gen: () => ({ key: 'flutter', value: 70 }),
    run(c, a) {
      const { t, slot } = locate(c, a);
      return A.insertOps(t, list => {
        const x = list[slot];
        if (a.key === 'mix') x.mix = a.value;
        else {
          x.p = presets.best.p.map((v, i) => x.p?.[i] ?? v);
          x.p[keys.indexOf(a.key)] = a.value;
        }
        return list;
      });
    } },
  { id: 'moth.lamp', args: { t: 'int?', hz: 'int' }, icon, needs,
    label: () => msg('moth-lamp'), tip: () => msg('moth-lamp-help'),
    when: (c, a) => locate(c, a).on >= 0 && Number.isInteger(a.hz)
      && (a.hz === 0 || (a.hz >= 63 && a.hz <= 16000)),
    whyNot: (c, a) => msg(locate(c, a).on < 0 ? 'moth-closed' : 'moth-bad-hz'),
    gen: () => ({ hz: 2400 }),
    run(c, a) {
      const { t, on } = locate(c, a);
      if (on < 0) return null;
      M.flush?.();
      return Promise.resolve(M.start?.()).then(() => M.call?.('mothLamp', t, on, a.hz))
        .then(() => null);
    } },
]);
})();
