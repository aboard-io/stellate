// HOSTED PLUGIN CARD (CLAP / AU / VST3) on the Surface / Drawer:
// Vendor/format badge, live health status (Live / Frozen / Crashed — Reload),
// 8 learnable Macro knobs, Open Window (native floating editor), Freeze for Web,
// and resilient fallback when running in Web/WASM without native host plugins.
(function () {
'use strict';
const M = window.S88, P = window.S88Plain, { h, menu } = P;
const S = () => M.song;

document.head.append(h('style', null, `
.hp-list { display: flex; flex-direction: column; gap: 8px }
.hp-card { background: #fff; border-radius: 12px; padding: 10px 12px; box-shadow: 0 1px 3px rgba(24,30,34,.14); display: flex; flex-direction: column; gap: 8px }
.hp-head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap }
.hp-name { font-weight: 700; font-size: 14px; color: var(--pl-ink) }
.hp-vendor { font-size: 12px; color: var(--pl-soft) }
.hp-badge { font-size: 10px; font-weight: 800; letter-spacing: .05em; padding: 2px 7px; border-radius: 6px; background: #e6ecee; color: #2b4a54 }
.hp-badge.CLAP { background: #e2eff5; color: #1b6580 }
.hp-badge.AU { background: #ece5f7; color: #5b3c9e }
.hp-badge.VST3 { background: #e3f2ea; color: #1e6e48 }
.hp-state { margin-left: auto; font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 999px; background: #e7ecec; color: var(--pl-ink) }
.hp-state.Live { background: #dff1e8; color: #27855a }
.hp-state.Frozen { background: #e3eef6; color: #1b6a90 }
.hp-state.Crashed { background: #f8dfdf; color: #c03a3a }
.hp-state.Missing { background: #faeed7; color: #a16508 }
.hp-macros { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px 8px }
.hp-mac { display: flex; flex-direction: column; gap: 2px; font-size: 11px; font-weight: 600; color: var(--pl-soft) }
.hp-mac input[type=range] { width: 100%; accent-color: #1b7d90; margin: 0 }
.hp-mac span { display: flex; justify-content: space-between }
.hp-actions { display: flex; flex-wrap: wrap; gap: 6px; align-items: center }
.pl .hp-actions .pl-b { min-height: 30px; font-size: 12px; padding: 0 10px !important }
.pl .hp-reload { background: #c03a3a; color: #fff; box-shadow: none }
.hp-empty { margin: 0; font-size: 12px; color: var(--pl-soft) }
`));

const statusText = p => {
  if (p.state === 'Crashed') return 'Crashed \u2014 Reload';
  if (p.preferFreeze || p.state === 'Frozen') return 'Frozen';
  if (p.state === 'Live') return 'Live';
  return p.state || 'Missing';
};

const renderCard = (g, t, p) => {
  const { act, say } = g;
  const slotId = 't' + t + '.p' + p.slot;
  const macros = Array.isArray(p.macros) ? p.macros : [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5];
  const names = Array.isArray(p.macroNames) ? p.macroNames : [];
  const stateCls = p.preferFreeze ? 'Frozen' : (p.state || 'Missing');
  return h('div', { class: 'hp-card', 'data-plugin-slot': slotId },
    h('div', { class: 'hp-head' },
      h('span', { class: 'hp-name' }, p.name || p.pluginId || 'External Plugin'),
      p.vendor ? h('span', { class: 'hp-vendor' }, p.vendor) : null,
      h('span', { class: 'hp-badge ' + (p.format || 'CLAP') }, p.format || 'CLAP'),
      h('span', { class: 'hp-state ' + stateCls }, statusText(p))),
    h('div', { class: 'hp-macros' },
      Array.from({ length: 8 }, (_, i) => {
        const val = macros[i] ?? 0.5;
        return h('label', { class: 'hp-mac' },
          h('span', null, h('em', { style: { fontStyle: 'normal' } }, names[i] || 'M' + (i + 1)), h('b', null, Math.round(val * 100))),
          h('input', {
            type: 'range',
            min: 0,
            max: 100,
            step: 1,
            value: Math.round(val * 100),
            'aria-label': (p.name || 'Plugin') + ' ' + (names[i] || 'Macro ' + (i + 1)),
            oninput: e => act('plugin.macro', { t, slot: p.slot, index: i, value: (+e.target.value) / 100 }, 'pmac' + slotId + i),
          }));
      })),
    h('div', { class: 'hp-actions' },
      p.state === 'Crashed'
        ? h('button', {
            type: 'button',
            class: 'pl-b hp-reload',
            'data-k': 'hp-reload-' + p.slot,
            onclick: async () => {
              const r = M.host ? await M.host.reloadPlugin(slotId) : { ok: true };
              act('plugin.state', { t, slot: p.slot, state: r && r.ok !== false ? 'Live' : 'Crashed' });
              say(r && r.ok !== false ? 'Plugin reloaded' : (r && r.error) || 'Reload failed');
            },
          }, 'Reload')
        : null,
      h('button', {
        type: 'button',
        class: 'pl-b',
        'data-k': 'hp-open-' + p.slot,
        onclick: async () => {
          const r = M.host ? await M.host.openEditor(slotId) : { ok: false };
          if (!r || !r.ok) say((r && r.error) || 'Floating plugin windows run in the native app');
        },
      }, 'Open Window'),
      h('button', {
        type: 'button',
        class: 'pl-b' + (p.preferFreeze ? ' on' : ''),
        'data-k': 'hp-freeze-' + p.slot,
        onclick: async () => {
          const next = !p.preferFreeze;
          if (next) { const r = await M.host.freezeTrack(t); if (!r || !r.ok) return say((r && r.error) || 'It could not be frozen'); }
          act('plugin.freeze', { t, slot: p.slot, frozen: next });
          say(next ? 'Frozen stem active for Web playback' : 'Switched back to Live plugin');
        },
      }, p.preferFreeze ? 'Unfreeze' : 'Freeze for Web'),
      h('button', { type: 'button', class: 'pl-b pl-q', onclick: () => act('plugin.bypass', { t, slot: p.slot }) }, p.bypass ? 'Enable' : 'Bypass'),
      h('button', { type: 'button', class: 'pl-b pl-q', onclick: () => act('plugin.remove', { t, slot: p.slot }) }, 'Remove')));
};

const openPicker = async (el, g, t) => {
  const listed = M.host ? await M.host.listPlugins() : [];
  const items = Array.isArray(listed) && listed.length
    ? listed.filter(x => !x.blacklisted).map(x => ({
        label: x.name + ' (' + (x.format || 'CLAP') + ')',
        note: x.vendor || '',
        go: () => g.act('plugin.load', { t, plugin: x }),
      }))
    : [
        { head: M.plugin ? 'No scanned plugins yet' : 'Web mode: plugins play frozen stems' },
        ...(M.plugin ? [{ label: 'Scan CLAP / AU / VST3 folders\u2026', go: async () => { await M.host.scanPlugins(); g.say('Plugin scan complete'); } }] : []),
        { label: 'Add Frozen Placeholder (CLAP)', go: () => g.act('plugin.load', { t, plugin: { pluginId: 'placeholder://clap', name: 'External CLAP', vendor: 'Host', format: 'CLAP', state: 'Frozen', preferFreeze: 1 } }) },
      ];
  menu(el, items, { label: 'Add Hosted Plugin' });
};

const buildModule = g => {
  const t = g.U.t | 0;
  const tr = (S().tracks || [])[t];
  if (!tr) return [];
  const plugins = Array.isArray(tr.extPlugins) ? tr.extPlugins : [];
  return [{
    id: 'hosted-plugins-' + t,
    name: 'Hosted Plugins',
    sections: [{
      w: [4, 5, 6],
      body: () => h('div', { class: 'hp-list' },
        plugins.length ? plugins.map(p => renderCard(g, t, p)) : h('p', { class: 'hp-empty' }, 'Host native CLAP, AU, or VST3 plugins in an isolated sandbox worker, or freeze them for Web.'),
        h('div', { class: 'hp-actions' },
          h('button', { type: 'button', class: 'pl-b', 'data-k': 'hp-add', onclick: e => openPicker(e.currentTarget, g, t) }, '+ Add Plugin'),
          g.enter ? h('button', { type: 'button', class: 'pl-b pl-q', onclick: () => g.enter('room:io') }, 'I/O Patchbay') : null)),
    }],
  }];
};

if (M.hosting && window.S88Daw && window.S88Daw.plug) {
  window.S88Daw.plug('effects', buildModule);
}

window.S88Plugins = { statusText, renderCard };
})();
