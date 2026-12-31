// The first active Weather insert on a track belongs to its pier.
(function () {
'use strict';
const { S88: M, S88C: C, S88App: A } = window;
const msg = /** @type {any} */ (window).S88L10n.t;
const type = 'WEATHER';
let cachedPresets = null;
const presets = () => (cachedPresets ||= {
  pier: M.insert({ type }),
  drizzle: M.insert({ type, p: [8, 82, 16, 0, 0, 1], mix: 76 }),
  channel: M.insert({ type, p: [64, 12, 85, 0, 1, 1], mix: 52 }),
  storm: M.insert({ type, p: [48, 70, 60, 88, 1, 1], mix: 78 }),
});
const keys = ['wind', 'rain', 'fog', 'thunder', 'distance', 'step', 'mix'];
const steps = [4, 8, 16];
const sides = ['auto', 'left', 'right'];
const writes = ['tracks.*.inserts', 'tracks.*.joins', 'tracks.*.insert'];

function locate(c, a) {
  const t = a.t ?? c.t;
  const track = c.s.tracks[t];
  const list = track ? A.inserts(track) : [];
  const active = list.findIndex(x => x.type === type && x.on !== 0);
  const slot = active >= 0 ? active : list.findIndex(x => x.type === type);
  return { t, track, list, slot };
}

function addError(c, a) {
  const { track, list, slot } = locate(c, a);
  if (!track || !Object.hasOwn(presets(), a.preset ?? 'pier')) return msg('weather-invalid');
  if (slot < 0 && A.insertFree(list) >= 15) return 'The grid holds 15 effects.';
  return '';
}

function editError(c, a) {
  if (locate(c, a).slot < 0) return msg('weather-missing');
  if (!keys.includes(a.key) || !Number.isInteger(a.value)) return msg('weather-bad-value');
  if (a.key === 'distance') return a.value === 1 || a.value === 2 ? '' : msg('weather-bad-value');
  if (a.key === 'step') return steps.includes(a.value) ? '' : msg('weather-bad-value');
  return a.value >= 0 && a.value <= 100 ? '' : msg('weather-bad-value');
}

function umbrellaError(c, a) {
  if (locate(c, a).slot < 0) return msg('weather-missing');
  return sides.includes(a.side) ? '' : msg('weather-bad-side');
}

C.defs('weather', [
  { id: 'weather.use', args: { t: 'int?', preset: 'str?' }, writes,
    label: () => msg('weather-use'), tip: () => msg('weather-use-tip'), icon: 'fx:DELAYLAB',
    when: (c, a) => !addError(c, a), whyNot: addError,
    gen: () => ({ preset: 'pier' }),
    run(c, a) {
      const { t, slot } = locate(c, a);
      return A.insertOps(t, list => {
        if (slot >= 0 && a.preset == null) list[slot].on = 1;
        else {
          const target = slot < 0 ? A.insertFree(list) : slot;
          const x = presets()[a.preset ?? 'pier'];
          list[target] = { ...x, p: x.p.slice(), cell: list[target]?.cell };
        }
        return list;
      });
    } },
  { id: 'weather.umbrella', args: { t: 'int?', side: 'str' }, writes,
    label: () => msg('weather-umbrella'), tip: () => msg('weather-umbrella-help'),
    icon: 'fx:DELAYLAB',
    when: (c, a) => !umbrellaError(c, a), whyNot: umbrellaError,
    needs: c => locate(c, {}).slot < 0 ? ['weather.use', {}] : null,
    gen: () => ({ side: 'right' }),
    run(c, a) {
      const { t, slot } = locate(c, a);
      return A.insertOps(t, list => {
        list[slot].mode = sides.indexOf(a.side);
        return list;
      });
    } },
  { id: 'weather.set', args: { t: 'int?', key: 'str', value: 'int' }, writes,
    label: () => msg('weather-set'), tip: () => msg('weather-about'), icon: 'fx:DELAYLAB',
    when: (c, a) => !editError(c, a), whyNot: editError,
    needs: c => locate(c, {}).slot < 0 ? ['weather.use', {}] : null,
    gen: () => ({ key: 'rain', value: 70 }),
    run(c, a) {
      const { t, slot } = locate(c, a);
      return A.insertOps(t, list => {
        const x = list[slot];
        if (a.key === 'mix') x.mix = a.value;
        else {
          x.p = x.p.slice();
          while (x.p.length < 6) x.p.push(1);
          const i = keys.indexOf(a.key);
          x.p[i] = a.key === 'distance' ? a.value - 1
            : a.key === 'step' ? steps.indexOf(a.value) : a.value;
        }
        return list;
      });
    } },
]);
})();
