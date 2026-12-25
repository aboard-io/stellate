// The first open tank owns the glass. A tap is played, never written.
(function () {
'use strict';
const { S88: M, S88C: C, S88App: A } = window;
const msg = /** @type {any} */ (window).S88L10n.t;
const type = 'AQUARIUM', icon = 'fx:TANK';
const presets = {
  shallows: M.insert({ type }),
  cathedral: M.insert({ type, p: [36, 6, 0, 95], mix: 54 }),
  soda: M.insert({ type, p: [14, 86, 0, 27], mix: 61 }),
  feeding: M.insert({ type, p: [87, 55, 100, 46], mix: 79 }),
};
const keys = ['sink', 'bubbles', 'hunger', 'water', 'mix'];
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
  const preset = a.preset ?? 'shallows';
  if (!track || typeof preset !== 'string' || !Object.hasOwn(presets, preset))
    return msg('aquarium-invalid');
  return slot < 0 && A.insertFree(list) >= M.MAX_INSERTS ? msg('aquarium-full') : '';
}

function editError(c, a) {
  if (locate(c, a).slot < 0) return msg('aquarium-missing');
  return keys.includes(a.key) && Number.isInteger(a.value) && a.value >= 0 && a.value <= 100
    ? '' : msg('aquarium-bad-value');
}

const needs = c => locate(c, {}).on < 0 ? ['aquarium.use', {}] : null;
C.defs('aquarium', [
  { id: 'aquarium.use', args: { t: 'int?', preset: 'str?' }, writes, icon,
    label: () => msg('aquarium-use'), tip: () => msg('aquarium-use-tip'),
    when: (c, a) => !addError(c, a), whyNot: addError,
    gen: () => ({ preset: 'shallows' }),
    run(c, a) {
      const { t, slot } = locate(c, a);
      return A.insertOps(t, list => {
        if (slot >= 0 && a.preset == null) list[slot].on = 1;
        else {
          const x = presets[a.preset ?? 'shallows'];
          list[slot < 0 ? A.insertFree(list) : slot] = { ...x, p: x.p.slice() };
        }
        return list;
      });
    } },
  { id: 'aquarium.set', args: { t: 'int?', key: 'str', value: 'int' }, writes, icon, needs,
    label: () => msg('aquarium-set'), tip: () => msg('aquarium-about'),
    when: (c, a) => !editError(c, a), whyNot: editError,
    gen: () => ({ key: 'sink', value: 70 }),
    run(c, a) {
      const { t, slot } = locate(c, a);
      return A.insertOps(t, list => {
        const x = list[slot];
        if (a.key === 'mix') x.mix = a.value;
        else {
          x.p = presets.shallows.p.map((v, i) => x.p?.[i] ?? v);
          x.p[keys.indexOf(a.key)] = a.value;
        }
        return list;
      });
    } },
  { id: 'aquarium.tap', args: { t: 'int?' }, icon, needs,
    label: () => msg('aquarium-tap'), tip: () => msg('aquarium-tap-help'),
    when: (c, a) => locate(c, a).on >= 0, whyNot: () => msg('aquarium-closed'),
    gen: () => ({}),
    run(c, a) {
      const { t, on } = locate(c, a);
      if (on < 0) return null;
      M.flush?.();
      return Promise.resolve(M.start?.()).then(() => M.call?.('tapGlass', t, on))
        .then(() => null);
    } },
]);
})();
