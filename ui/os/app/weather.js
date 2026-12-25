// The first Weather insert on a track belongs to its pier.
(function () {
'use strict';
const { S88: M, S88C: C, S88App: A } = window;
const msg = /** @type {any} */ (window).S88L10n.t;
const type = 'WEATHER';
const presets = {
  pier: M.insert({ type }),
  drizzle: M.insert({ type, p: [8, 82, 16, 0, 0], mix: 76 }),
  channel: M.insert({ type, p: [64, 12, 85, 0, 1], mix: 52 }),
  storm: M.insert({ type, p: [48, 70, 60, 88, 1], mix: 78 }),
};
const keys = ['wind', 'rain', 'fog', 'thunder', 'distance', 'mix'];
const sides = ['auto', 'left', 'right'];
const writes = ['tracks.*.inserts', 'tracks.*.insert'];

function locate(c, a) {
  const t = a.t ?? c.t;
  const track = c.s.tracks[t];
  const list = track ? A.inserts(track) : [];
  const slot = list.findIndex(x => x.type === type);
  return { t, track, list, slot };
}

function addError(c, a) {
  const { track, list, slot } = locate(c, a);
  if (!track || !Object.hasOwn(presets, a.preset ?? 'pier')) return msg('weather-invalid');
  return slot < 0 && A.insertFree(list) >= M.MAX_INSERTS ? msg('weather-full') : '';
}

function editError(c, a) {
  if (locate(c, a).slot < 0) return msg('weather-missing');
  const distance = a.key === 'distance';
  if (!keys.includes(a.key) || !Number.isInteger(a.value)
      || a.value < (distance ? 1 : 0) || a.value > (distance ? 2 : 100))
    return msg('weather-bad-value');
  return '';
}

function umbrellaError(c, a) {
  if (locate(c, a).slot < 0) return msg('weather-missing');
  return sides.includes(a.side) ? '' : msg('weather-bad-side');
}

C.defs('weather', [
  { id: 'weather.use', args: { t: 'int?', preset: 'str?' }, writes,
    label: () => msg('weather-use'), tip: () => msg('weather-use-tip'), icon: 'fx:CLOUD',
    when: (c, a) => !addError(c, a), whyNot: addError,
    gen: () => ({ preset: 'pier' }),
    run(c, a) {
      const { t, slot } = locate(c, a);
      return A.insertOps(t, list => {
        if (slot >= 0 && a.preset == null) list[slot].on = 1;
        else {
          const target = slot < 0 ? A.insertFree(list) : slot;
          const x = presets[a.preset ?? 'pier'];
          list[target] = { ...x, p: x.p.slice() };
        }
        return list;
      });
    } },
  { id: 'weather.umbrella', args: { t: 'int?', side: 'str' }, writes,
    label: () => msg('weather-umbrella'), tip: () => msg('weather-umbrella-help'),
    icon: 'fx:CLOUD',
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
    label: () => msg('weather-set'), tip: () => msg('weather-about'), icon: 'fx:CLOUD',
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
          x.p[keys.indexOf(a.key)] = a.value - (a.key === 'distance' ? 1 : 0);
        }
        return list;
      });
    } },
]);
})();
