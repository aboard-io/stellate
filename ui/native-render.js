// The song rendered by the app itself, for one with other makers' plug-ins: no browser can open them, and in the app there is
// no engine beside the page. ui/export-page.js makes the job and says what came of it; the sound is made by an engine of its own
// in the app (src/host/OfflineRender.h), which has the takes and the samples already. Defines window.S88NativeRender.
(function (root) {
'use strict';
const M = root.S88, X = () => root.S88Export;
const msg = root.S88L10n.t;
const base64 = (/** @type {Uint8Array} */ u8) => btoa(String.fromCharCode(...u8));

/** whether this page has the app's renderer: hosted plug-ins are what it is for */
const can = () => !!(M.plugin && M.hosting && M.host?.render);

/** what the app is told of a job of ui/export-page.js's; the song goes as text, so that the window does not wait for it
 * @param {any} job @param {any} more */
const ask = (job, more) => ({ song: JSON.stringify(job.song), name: X().safe(job.name), rate: job.rate, times: Array.from(job.times),
  from: job.from, to: job.to, tail: job.tail, format: job.format, automation: job.auto, ...more });

const run = async (/** @type {any} */ job, /** @type {any} */ more, /** @type {{ progress?: (p: number) => void, signal?: AbortSignal }} */ how) => {
  if (M.tableSnapshot) await M.tableSnapshot(job.song); // (the Tape Table's tape as worn as it is now)
  if (how.signal?.aborted) return null;
  const r = await M.host.render(ask(job, more), how);
  if (r.error) throw new Error(r.error);
  return r.stopped ? null : r;
};

/** a track as a take: its number, or 0 when it was stopped. needs: the tracks whose plug-ins it takes
 * @param {any} job @param {{ parts?: number[], group?: number }} outputs @param {number[]} needs @param {any} how */
async function print(job, outputs, needs, how) {
  const lay = await M.host.stemLayout();
  const take = outputs.parts || [lay.tracks + Number(outputs.group)];
  const r = await run(job, { take, needs: [...new Set([...needs, ...take.filter(k => k < lay.tracks)])], title: job.song.tracks[take[0]]?.name || job.name }, how);
  if (!r) return 0;
  await M.refreshTakes();
  return r.media;
}

/** the mix and the stems, as files in the app's Exports folder: { name, where, size, took, over }, or null when stopped */
async function files(/** @type {any} */ job, /** @type {any} */ how) {
  if (job.stemsThroughMaster && job.stems) throw new Error(msg('export-native-through-master'));
  const name = X().safe(job.name), F = X().FORMATS[job.format];
  const file = (/** @type {number} */ of, /** @type {string} */ path, seed = 1, adds = 0) => ({ of, adds, seed, name: path,
    chunk: job.bext ? base64(X().bextChunk({ ...(typeof job.bext === 'object' ? job.bext : {}), originator: 'STELLATE 88', description: name + ' - ' + path.replace(/^.*\/|\.wav$/g, '') }, job.rate, F.bits, F.float)) : '' });
  const list = job.mix ? [file(-1, name + '.wav')] : [];
  if (job.stems) {
    for (const l of X().stemLabels(job.song, await M.host.stemLayout())) list.push(file(l.k, l.name, 10 + l.k, l.sum ? 1 : 0));
    list.push(file(-2, 'Stems/Mix before the master.wav', 5), file(-3, 'Stems/Rest of the mix.wav', 6, 1));
  }
  const r = await run(job, { files: list }, how);
  return r && { name: r.name, where: r.where, size: r.size, took: r.took, over: r.over, files: r.files, blob: null };
}

root.S88NativeRender = { can, print, files };
})(window);
