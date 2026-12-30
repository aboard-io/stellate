// The page people get the plug-ins from: index.html beside the disk image (tools/package_mac_vsts.mjs writes it).
// One file that asks for nothing but the pictures and the disk image beside it, so it can be put on any server or opened from a folder.
const esc = (/** @type {string} */ s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'), mb = (/** @type {number} */ n) => (n < 1e7 ? (n / 1e6).toFixed(1) : Math.round(n / 1e6)) + ' MB', url = (/** @type {string} */ f) => f.split('/').map(encodeURIComponent).join('/');
/** the plug-ins by kind, as the installer and the page list them: id, name, a line about it, and the catalogue's categories */
/** @type {[string,string,string,string[]][]} */
export const GROUPS = [['instruments', 'Instruments', 'Modelled instruments and a player for a full Stellate track.', ['Modelled','Instruments']], ['racks', 'Synthesizers', 'Panels of knobs and jacks, from a one-voice bass machine to a wall of modules.', ['Classic', 'Modular']], ['drums', 'Drum machines', 'Drums made by circuits. Notes from C2 up play them.', ['Drums']], ['effects', 'Effects', 'Ten Labs for incoming audio. Use a track in your music program or choose an input in the app.', ['Effects']]];
/** @param {{version:string,disk:{file:string,bytes:number},source?:{file:string,bytes:number}|null,plugins:PluginEntry[]}} options */
export function downloadPage({ version, disk, source, plugins }) {
  const card = (/** @type {PluginEntry} */ p) => `<li style="--own:${esc(p.accent)}"><img src="icons/${esc(p.id)}.png" width="88" height="88" alt=""><div><h3>${esc(p.name)}</h3><p>${esc(p.tagline)}</p></div></li>`;
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Stellate plug-ins</title><style>
:root { color-scheme: light dark; --bg: #eceeee; --card: #fbfbfa; --ink: #1c1e21; --soft: #565d61; --line: #d3d7d7; --go: #1b6e49 }
@media (prefers-color-scheme: dark) { :root { --bg: #202326; --card: #2c3034; --ink: #f1f2f2; --soft: #b0b7ba; --line: #454b50 } }
* { box-sizing: border-box } body { margin: 0; background: var(--bg); color: var(--ink); font: 500 16px/1.45 "Avenir Next", Avenir, system-ui, sans-serif } main { max-width: 1080px; margin: 0 auto; padding: 20px 16px 48px }
.top { background: var(--card); border-radius: 18px; padding: 12px; box-shadow: 0 2px 8px rgba(24,30,34,.12) } .top img { display: block; width: 100%; border-radius: 10px } .top div { display: flex; flex-wrap: wrap; gap: 14px 28px; align-items: center; justify-content: space-between; padding: 16px 8px 6px }
h1 { margin: 0; font-size: 32px; line-height: 1.1; font-weight: 800; letter-spacing: -.02em } h2 { margin: 30px 4px 10px; font-size: 20px } h3 { margin: 0; font-size: 18px; line-height: 1.2 } p { margin: 4px 0 0; color: var(--soft) }
a { display: flex; flex-direction: column; justify-content: center; align-items: center; min-height: 44px; padding: 5px 16px; border-radius: 11px; font-weight: 700; line-height: 1.2; text-decoration: none; color: var(--ink); border: 1px solid var(--line) } a small { font-weight: 500; font-size: 13px; opacity: .8 } a:hover { border-color: var(--ink) } a:focus-visible { outline: 3px solid #ffb800; outline-offset: 2px }
.top a { background: var(--go); border-color: var(--go); color: #fff; padding: 8px 26px; font-size: 18px }
ul { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 330px), 1fr)); gap: 12px } li { display: grid; grid-template-columns: 88px 1fr; gap: 10px 14px; align-items: center; background: var(--card); border-radius: 16px; padding: 12px; box-shadow: 0 2px 8px rgba(24,30,34,.12) } li p { font-size: 15px } .end { margin: 28px 4px 0; display: flex; flex-wrap: wrap; gap: 12px 20px; align-items: center } .end a { flex-direction: row; gap: 8px } li a { grid-column: 1 / -1; flex-direction: row; gap: 8px }
</style></head><body><main>
<section class="top"><img src="top.png" width="680" height="196" alt=""><div><span><h1>Stellate plug-ins</h1><p>${plugins.length} plug-ins for your music program. One download includes one installer and one remover. Each CLAP, VST3 or Audio Unit bundle contains the whole collection. Each plug-in appears separately with its own presets. Stellate.app opens the collection without a music program.</p><p>For macOS 11 or later. Version ${esc(version)}.</p></span><a href="${url(disk.file)}" download>Download Stellate<small>${mb(disk.bytes)}</small></a></div></section>
${GROUPS.map(([, t, , cats]) => ({t,l:plugins.filter(p => cats.includes(p.category))})).filter(({l}) => l.length).map(({t,l}) => `<h2>${t}</h2><ul>${l.map(card).join('\n')}</ul>`).join('\n')}
<p class="end">Our code, CLAP, clap-wrapper and the VST3 SDK use the MIT license. AudioUnitSDK uses the Apache License 2.0.
${source ? 'Source code is included on the disk image.' : ''}</p>
</main></body></html>
`;
}
