// HOSTED PLUGIN CARD (CLAP / AU / VST3) on the Surface / Drawer:
// Vendor/format badge, live health status (Live / Frozen / Crashed — Reload),
// 8 learnable Macro knobs with Learn mode, expandable searchable All Parameters list
// with live display text, Automate, and Map to Macro, Open Window (native floating editor),
// Freeze for Web, and resilient fallback when running in Web/WASM without native host plugins.
(function () {
'use strict';
const msg = window.S88L10n.t;
const M = window.S88, P = window.S88Plain, { h, menu } = P;
const S = () => M.song;
const paramCache = new Map();
/** @typedef {{ id: number; name?: string; unit?: string; value?: number; displayText?: string }} PluginParam */
/** @typedef {{ slot: number; uid?: string; isInstrument?: number | boolean; pluginId?: string; name?: string; vendor?: string; format?: string; state?: string; preferFreeze?: boolean | number; frozenMediaId?: number; frozenHash?: string; stateRef?: string; uniqueId?: number; bypass?: boolean | number; macros?: number[]; macroNames?: string[]; macroMap?: unknown[]; params?: Record<string, number> }} HostedPlugin */
/** @typedef {{ U: { t: number }; act: (id: string, args?: object, merge?: string) => void; say: (text: string) => void; enter?: (where: string) => void }} PluginG */
/** @type {{ t: number; slot: number; index: number; isInstrument: boolean; slotId: string } | null} */
let learning = null;
/** @type {Set<string>} */
const freezingSlots = new Set();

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
.hp-stale { font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 999px; background: #faeed7; color: #a16508 }
.hp-stale-note { margin: 0; font-size: 11px; color: #a16508 }
.hp-macros { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px 8px }
.hp-mac { display: flex; flex-direction: column; gap: 2px; font-size: 11px; font-weight: 600; color: var(--pl-soft) }
.hp-mac input[type=range] { width: 100%; accent-color: #1b7d90; margin: 0 }
.hp-mac span { display: flex; justify-content: space-between; align-items: center; gap: 4px }
.hp-learn { font-size: 9px; padding: 0 5px; border-radius: 4px; border: 1px solid #c5cfd2; background: #f4f7f8; color: #365059; cursor: pointer }
.hp-learn.on { background: #1b7d90; border-color: #1b7d90; color: #fff }
.hp-params { border-top: 1px solid #e6ecee; padding-top: 6px; display: flex; flex-direction: column; gap: 6px }
.hp-search { width: 100%; box-sizing: border-box; font-size: 12px; padding: 4px 8px; border-radius: 6px; border: 1px solid #cfd7da }
.hp-prow { display: grid; grid-template-columns: minmax(90px, 1.3fr) 1fr 64px auto auto; gap: 6px; align-items: center; font-size: 11px }
.hp-prow input[type=range] { width: 100%; accent-color: #1b7d90; margin: 0 }
.hp-pval { color: var(--pl-soft); text-align: right; font-variant-numeric: tabular-nums }
.hp-actions { display: flex; flex-wrap: wrap; gap: 6px; align-items: center }
.pl .hp-actions .pl-b { min-height: 30px; font-size: 12px; padding: 0 10px !important }
.pl .hp-reload { background: #c03a3a; color: #fff; box-shadow: none }
.hp-empty { margin: 0; font-size: 12px; color: var(--pl-soft) }
`));

if (M.host && typeof M.host.onEvent === 'function') {
  M.host.onEvent((/** @type {{ type?: string; slotId?: string; paramId?: number; name?: string; value?: number } | null | undefined} */ ev) => {
    if (!ev) return;
    const parseSlot = (/** @type {string | undefined} */ slotId) => {
      if (typeof slotId !== 'string') return null;
      const tracks = S()?.tracks || [];
      for (let t = 0; t < tracks.length; ++t) {
        const tr = tracks[t];
        if (!tr) continue;
        const inst = (tr.extPlugins || []).find((/** @type {HostedPlugin} */ p) => p && p.uid === slotId);
        if (inst) return { t, slot: inst.slot ?? 0, isInstrument: !!inst.isInstrument };
        for (let k = 0; k < (tr.inserts || []).length; ++k) {
          const ins = tr.inserts?.[k];
          if (ins?.ext && Reflect.get(ins.ext, 'uid') === slotId) return { t, slot: k, isInstrument: false };
        }
      }
      const m = /^t(\d+)\.(?:inst|p(\d+))$/.exec(slotId);
      if (!m?.[1]) return null;
      const t = +m[1];
      const isInstrument = m[2] == null;
      const tr = tracks[t];
      const slot = m[2] == null ? tr?.extPlugins?.find((/** @type {HostedPlugin} */ p) => p.isInstrument)?.slot : +m[2];
      return slot != null ? { t, slot, isInstrument } : null;
    };
    if (ev.type === 'crashed') {
      const target = parseSlot(ev.slotId);
      if (target) window.S88C?.exec('plugin.state', { ...target, state: 'Crashed' });
      return;
    }
    if (ev.type === 'paramCommit' && typeof ev.paramId === 'number' && typeof ev.value === 'number') {
      const target = parseSlot(ev.slotId);
      if (target) {
        window.S88C?.exec('plugin.param', {
          ...target,
          paramId: ev.paramId,
          value: ev.value,
          ...(ev.name ? { name: ev.name } : {}),
        });
      }
      return;
    }
    if (learning && ev.type === 'paramTouched' && ev.slotId === learning.slotId) {
      const target = learning;
      learning = null;
      window.S88C?.exec('plugin.macroMap', {
        t: target.t, slot: target.slot, isInstrument: target.isInstrument, index: target.index,
        paramId: ev.paramId ?? 0, name: ev.name || msg('plugins-param-n', { id: ev.paramId ?? 0 }),
      });
    }
  });
}

/** @param {HostedPlugin} p */
const isStateHeld = p => !!(M.hosting && p.stateRef && M.pendingStateApproval?.has(p.stateRef));
/** @param {HostedPlugin} p */
const isStateDeclined = p => !!(M.hosting && p.stateRef && M.declinedStateRefs?.has(p.stateRef));

/** @param {HostedPlugin} p */
const effectiveState = p => {
  if (!M.hosting) return (p.preferFreeze || p.frozenMediaId || p.state === 'Frozen') ? 'Frozen' : 'Missing';
  if (isStateHeld(p) || isStateDeclined(p)) return (p.preferFreeze || p.frozenMediaId) ? 'Frozen' : 'Missing';
  if (p.state === 'Crashed') return 'Crashed';
  if (p.preferFreeze || p.state === 'Frozen') return 'Frozen';
  if (p.state === 'Live') return 'Live';
  return !p.state || p.state === 'Missing' ? 'Missing' : p.state;
};

/** @param {HostedPlugin} p */
const statusText = p => {
  if (isStateHeld(p)) return p.frozenMediaId ? msg('plugins-state-held-frozen') : msg('plugins-state-held-silent');
  if (isStateDeclined(p)) return p.frozenMediaId ? msg('plugins-state-frozen') : msg('plugins-state-declined');
  const st = effectiveState(p);
  if (st === 'Crashed') return msg('plugins-state-crashed');
  if (st === 'Frozen') return msg('plugins-state-frozen');
  if (st === 'Live') return msg('plugins-state-live');
  return st === 'Missing' ? msg('plugins-state-missing') : st;
};

/** @param {number} t @param {HostedPlugin} p */
const isStaleFreeze = (t, p) => {
  if (effectiveState(p) !== 'Frozen') return false;
  return typeof M.isFreezeStale === 'function' ? M.isFreezeStale(S(), t, p) : false;
};

/** @param {PluginG} g @param {number} t @param {HostedPlugin} p @param {Element} box @param {string} filterText */
const renderParamList = (g, t, p, box, filterText) => {
  const { act, say } = g;
  const slotId = M.pluginAddress(t, p), target = { t, slot: p.slot, isInstrument: !!p.isInstrument };
  /** @type {PluginParam[]} */
  const list = paramCache.get(slotId) || [];
  const q = String(filterText || '').trim().toLowerCase();
  const shown = q ? list.filter(x => String(x.name || '').toLowerCase().includes(q) || String(x.unit || '').toLowerCase().includes(q)) : list;
  const rows = shown.map(pr => {
    const val = (p.params && p.params[String(pr.id)] != null) ? (p.params[String(pr.id)] ?? 0) : (pr.value ?? 0);
    return h('div', { class: 'hp-prow', 'data-param-id': String(pr.id) },
      h('span', null, pr.name || msg('plugins-param-n', { id: pr.id })),
      h('input', {
        type: 'range', min: 0, max: 100, step: 1, value: Math.round(val * 100),
        'aria-label': pr.name || msg('plugins-param-n', { id: pr.id }),
        oninput: (/** @type {Event} */ e) => { const v = e.target instanceof HTMLInputElement ? +e.target.value : 0; act('plugin.param', { ...target, paramId: pr.id, value: v / 100, name: pr.name }, 'pparam:' + slotId + ':' + pr.id); },
      }),
      h('span', { class: 'hp-pval' }, pr.displayText || (pr.unit ? Math.round(val * 100) + ' ' + pr.unit : msg('plugins-percent', { value: Math.round(val * 100) }))),
      h('button', {
        type: 'button', class: 'hp-learn',
        onclick: () => {
          const targetParam = 'plugin:' + (p.isInstrument ? 'inst' : 'p' + p.slot) + ':' + pr.id;
          if (window.S88C?.can?.('auto.add')) {
            window.S88C.exec('auto.add', { track: t, param: targetParam, lo: 0, hi: 1 });
          } else {
            say(msg('plugins-automation-lane', { targetParam }));
          }
        },
      }, msg('plugins-automate')),
      h('button', {
        type: 'button', class: 'hp-learn',
        onclick: (/** @type {Event} */ e) => { if (e.currentTarget instanceof HTMLElement) menu(e.currentTarget, Array.from({ length: 8 }, (_, idx) => ({
          label: msg('plugins-macro', { index: idx + 1 }),
          go: () => act('plugin.macroMap', { ...target, index: idx, paramId: pr.id, name: pr.name || msg('plugins-param-n', { id: pr.id }) }),
        })), { label: msg('plugins-map-to-macro') }); },
      }, msg('plugins-map')));
  });
  box.replaceChildren(...(rows.length ? rows : [h('p', { class: 'hp-empty' }, list.length ? msg('plugins-no-matching-parameters') : msg('plugins-no-parameters-reported'))]));
};

/** @param {PluginG} g @param {number} t @param {HostedPlugin} p */
async function openEditor(g, t, p) {
  const r = await M.host?.openEditor?.(M.pluginAddress(t, p));
  if (!r?.ok) g.say(r?.error || msg('plugins-floating-plugin-windows-run-in-the'));
}
/** @param {PluginG} g @param {number} t @param {HostedPlugin} p */
const renderCard = (g, t, p) => {
  const { act, say } = g;
  const slotId = M.pluginAddress(t, p), target = { t, slot: p.slot, isInstrument: !!p.isInstrument };
  const name = p.name || p.pluginId || msg('plugins-external-plugin');
  const pick = p.isInstrument && window.S88InstrumentName?.button(t, name);
  const macros = Array.isArray(p.macros) ? p.macros : [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5];
  const names = Array.isArray(p.macroNames) ? p.macroNames : [];
  const stateCls = effectiveState(p);
  const held = isStateHeld(p);
  const declined = isStateDeclined(p);
  const stale = isStaleFreeze(t, p);
  const isFreezing = freezingSlots.has(slotId);
  /** where the plug-in is now: by its uid, or, in a song from before there were any, still in its place */
  const here = () => {
    if (p.uid) return M.findPlugin(p.uid);
    const tr = S()?.tracks?.[t], q = p.isInstrument ? tr?.extPlugins?.find(x => x.isInstrument && x.slot === p.slot) : tr?.inserts?.[p.slot]?.ext;
    return q && q.pluginId === p.pluginId ? { t, p: q, isInst: !!p.isInstrument, slot: p.slot } : null;
  };
  const doFreeze = async () => {
    const from = here(), song = S();
    if (!from || freezingSlots.has(slotId)) return;
    freezingSlots.add(slotId);
    try {
      const r = M.host?.freezeSlot ? await M.host.freezeSlot(from.t, from.slot, from.isInst) : await M.host?.freezeTrack?.(from.t);
      if (r && r.cancelled) return say(msg('plugins-freeze-cancelled'));
      if (!r || !r.ok) return say((r && r.error) || msg('plugins-it-could-not-be-frozen'));
      // (the song went on meanwhile: the plug-in may be elsewhere in it, or gone, and the stem with it)
      const now = here();
      if (!now) return say(msg('plugins-it-could-not-be-frozen'));
      const stateRef = r.stateRef || from.p.stateRef;
      const ins = from.isInst ? null : song.tracks[from.t]?.inserts?.[from.slot];
      // (what was frozen is the song as it was then: an edit since makes it out of date)
      const hash = M.pluginFreezeHash?.(song, from.t, { ...from.p, slot: from.slot, ...(ins ? { bypass: !ins.on } : {}), ...(stateRef ? { stateRef } : {}) }) || r.frozenHash;
      if (r.stateRef && now.p.uid && now.p.stateRef === from.p.stateRef)
        M.stampPluginStates?.({ refs: { [now.p.uid]: r.stateRef }, plugins: { [now.p.uid]: now.p.pluginId || '' } });
      act('plugin.freeze', {
        t: now.t, slot: now.slot, isInstrument: now.isInst,
        frozen: true,
        ...(r.frozenMediaId != null ? { frozenMediaId: r.frozenMediaId } : {}),
        ...(hash ? { frozenHash: hash } : {}),
      });
      say(msg('plugins-frozen-stem-active-for-web-playback'));
    } finally {
      freezingSlots.delete(slotId);
    }
  };
  if (!M.hosting) {
    return h('div', { class: 'hp-card', 'data-plugin-slot': slotId },
      h('div', { class: 'hp-head' },
        h('span', { class: 'hp-name' }, name),
        p.vendor ? h('span', { class: 'hp-vendor' }, p.vendor) : null,
        h('span', { class: 'hp-badge ' + (p.format || 'CLAP') }, p.format || msg('plugins-clap')),
        h('span', { class: 'hp-state ' + stateCls }, statusText(p)),
        stale ? h('span', { class: 'hp-stale' }, msg('plugins-freeze-stale')) : null),
      stale ? h('p', { class: 'hp-stale-note' }, msg('plugins-freeze-stale-detail')) : null);
  }
  const paramsPanel = h('div', { class: 'hp-params', hidden: true });
  const rowsBox = h('div', { class: 'hp-list' });
  const search = h('input', {
    type: 'search', class: 'hp-search', placeholder: msg('plugins-search-parameters'),
    oninput: (/** @type {Event} */ e) => renderParamList(g, t, p, rowsBox, e.target instanceof HTMLInputElement ? e.target.value : ''),
  });
  paramsPanel.append(search, rowsBox);

  return h('div', { class: 'hp-card', 'data-plugin-slot': slotId },
    h('div', { class: 'hp-head' },
      pick || h('span', { class: 'hp-name' }, name),
      p.vendor ? h('span', { class: 'hp-vendor' }, p.vendor) : null,
      h('span', { class: 'hp-badge ' + (p.format || 'CLAP') }, p.format || msg('plugins-clap')),
      h('span', { class: 'hp-state ' + stateCls }, statusText(p)),
      stale ? h('span', { class: 'hp-stale' }, msg('plugins-freeze-stale')) : null),
    stale ? h('p', { class: 'hp-stale-note' }, msg('plugins-freeze-stale-detail')) : null,
    held ? h('p', { class: 'hp-stale-note', 'data-k': 'hp-trust-note' }, msg('plugins-state-held-detail')) : null,
    held ? h('div', { class: 'hp-actions' },
      h('button', {
        type: 'button', class: 'pl-b', 'data-k': 'hp-trust-allow',
        onclick: async () => {
          await M.approveOpenedStates?.(true);
          say(msg('plugins-state-approved'));
        },
      }, msg('plugins-state-allow')),
      h('button', {
        type: 'button', class: 'pl-b pl-q', 'data-k': 'hp-trust-decline',
        onclick: async () => {
          await M.approveOpenedStates?.(false);
          say(msg('plugins-state-declined-note'));
        },
      }, msg('plugins-state-decline'))) : null,
    declined ? h('p', { class: 'hp-stale-note' }, msg('plugins-state-declined-note')) : null,
    declined ? h('div', { class: 'hp-actions' },
      h('button', {
        type: 'button', class: 'pl-b', 'data-k': 'hp-trust-allow',
        onclick: async () => {
          await M.approveOpenedStates?.(true, p.stateRef ? [p.stateRef] : []);
          say(msg('plugins-state-approved'));
        },
      }, msg('plugins-state-allow'))) : null,
    h('div', { class: 'hp-macros' },
      Array.from({ length: 8 }, (_, i) => {
        const val = macros[i] ?? 0.5;
        const isLearning = !!(learning && learning.slotId === slotId && learning.index === i);
        return h('label', { class: 'hp-mac' },
          h('span', null,
            h('em', { style: { fontStyle: 'normal' } }, names[i] || msg('plugins-m', { index: (i + 1) })),
            M.host?.supportsParamTouch ? h('button', {
              type: 'button',
              class: 'hp-learn' + (isLearning ? ' on' : ''),
              'aria-pressed': String(isLearning),
              onclick: (/** @type {Event} */ e) => {
                e.preventDefault();
                learning = isLearning ? null : { ...target, index: i, slotId };
                if (e.currentTarget instanceof Element) e.currentTarget.classList.toggle('on', !isLearning);
                if (!isLearning) say(msg('plugins-touch-to-map', { index: i + 1 }));
              },
            }, msg('plugins-learn')) : null,
            h('b', null, Math.round(val * 100))),
          h('input', {
            type: 'range',
            min: 0,
            max: 100,
            step: 1,
            value: Math.round(val * 100),
            'aria-label': msg('plugins-macro-of', { plugin: p.name || msg('plugins-plugin'), macro: names[i] || msg('plugins-macro', { index: i + 1 }) }),
            oninput: (/** @type {Event} */ e) => { const v = e.target instanceof HTMLInputElement ? +e.target.value : 0; act('plugin.macro', { ...target, index: i, value: v / 100 }, 'pmac' + slotId + i); },
          }));
      })),
    h('div', { class: 'hp-actions' },
      p.state === 'Crashed'
        ? h('button', {
            type: 'button',
            class: 'pl-b hp-reload',
            'data-k': 'hp-reload-' + p.slot,
            onclick: async () => {
              const r = M.host?.reloadPlugin ? await M.host.reloadPlugin(slotId) : { ok: true };
              act('plugin.state', { ...target, state: r && r.ok !== false ? 'Live' : 'Crashed' });
              say(r && r.ok !== false ? msg('plugins-plugin-reloaded') : (r && r.error) || msg('plugins-reload-failed'));
            },
          }, msg('plugins-reload'))
        : null,
      h('button', {
        type: 'button',
        class: 'pl-b',
        'data-k': 'hp-open-' + p.slot,
        onclick: () => openEditor(g, t, p),
      }, msg('plugins-open-window')),
      h('button', {
        type: 'button',
        class: 'pl-b',
        'data-k': 'hp-params-' + p.slot,
        onclick: async () => {
          paramsPanel.hidden = !paramsPanel.hidden;
          if (!paramsPanel.hidden && M.host && typeof M.host.getParams === 'function') {
            const list = await M.host.getParams(slotId);
            if (Array.isArray(list)) paramCache.set(slotId, list);
            renderParamList(g, t, p, rowsBox, search instanceof HTMLInputElement ? search.value : '');
          }
        },
      }, msg('plugins-all-parameters')),
      h('button', {
        type: 'button',
        class: 'pl-b' + (p.preferFreeze ? ' on' : ''),
        'data-k': 'hp-freeze-' + p.slot,
        disabled: isFreezing,
        onclick: async () => {
          if (p.preferFreeze) {
            act('plugin.freeze', { ...target, frozen: false });
            say(msg('plugins-switched-back-to-live-plugin'));
            return;
          }
          await doFreeze();
        },
      }, isFreezing ? msg('plugins-freezing') : (p.preferFreeze ? msg('plugins-unfreeze') : msg('plugins-freeze-for-web'))),
      isFreezing ? h('button', {
        type: 'button',
        class: 'pl-b pl-q',
        'data-k': 'hp-freeze-cancel-' + p.slot,
        onclick: () => { void M.host?.cancelExport?.(); },
      }, msg('plugins-cancel')) : null,
      stale && p.preferFreeze && !isFreezing ? h('button', {
        type: 'button',
        class: 'pl-b',
        'data-k': 'hp-refreeze-' + p.slot,
        onclick: () => doFreeze(),
      }, msg('plugins-refreeze')) : null,
      h('button', { type: 'button', class: 'pl-b pl-q', onclick: () => act('plugin.bypass', target) }, p.bypass ? msg('plugins-enable') : msg('plugins-bypass')),
      h('button', {
        type: 'button', class: 'pl-b pl-q',
        onclick: () => act('plugin.remove', target),
      }, msg('app-remove'))),
    paramsPanel);
};

/** @param {{ say: (text: string) => void }} g */
const runRescan = async g => {
  await M.host?.scanPlugins?.();
  await window.S88App?.shelves?.again?.();
  g.say(msg('plugins-plugin-scan-complete'));
};

/**
 * @param {Element | null} el
 * @param {{ act: (id: string, args?: object) => void; say: (text: string) => void }} g
 * @param {number} t
 * @param {number} [cell]
 */
const openPicker = async (el, g, t, cell) => {
  const listed = M.host?.listPlugins ? await M.host.listPlugins() : [];
  const effects = Array.isArray(listed) ? listed.filter(x => !x.blacklisted && !x.isInstrument) : [];
  const rescan = M.plugin ? [{ label: msg('plugins-scan-clap-au-vst3-folders'), go: () => runRescan(g) }] : [];
  const items = effects.length
    ? [
        ...effects.map(x => ({
          label: x.name + ' (' + (x.format || 'CLAP') + ')',
          go: () => g.act('plugin.load', { t, ...(cell != null && { cell }), plugin: x }),
        })),
        ...rescan,
      ]
    : [
        { head: M.plugin ? msg('plugins-no-scanned-plugins-yet') : msg('plugins-web-mode-plugins-play-frozen-stems') },
        ...rescan,
        { label: msg('plugins-add-frozen-placeholder-clap'), go: () => g.act('plugin.load', { t, ...(cell != null && { cell }), plugin: { pluginId: 'placeholder://clap', name: msg('plugins-external-clap'), vendor: 'Host', format: 'CLAP', state: 'Frozen', preferFreeze: 1 } }) },
      ];
  menu(el, items, { label: msg('plugins-add-hosted-plugin') });
};

/** @param {PluginG} g */
const buildModule = g => {
  const t = g.U.t | 0;
  const tr = (S().tracks || [])[t];
  if (!tr) return [];
  const plugins = [...(tr.extPlugins || []), ...(tr.inserts || []).flatMap((x, slot) =>
    x.ext ? [{ ...x.ext, slot, bypass: !x.on }] : [])];
  if (!M.hosting && !plugins.length) return [];
  return [{
    id: 'hosted-plugins-' + t,
    name: msg('plugins-hosted-plugins'),
    sections: [{
      w: [4, 5, 6],
      body: () => h('div', { class: 'hp-list' },
        plugins.length ? plugins.map(p => renderCard(g, t, p)) : h('p', { class: 'hp-empty' }, msg('plugins-host-native-clap-au-or-vst3')),
        M.hosting ? h('div', { class: 'hp-actions' },
          h('button', { type: 'button', class: 'pl-b', 'data-k': 'hp-add', onclick: (/** @type {Event} */ e) => openPicker(e.currentTarget instanceof Element ? e.currentTarget : null, g, t) }, msg('plugins-add-plugin')),
          M.plugin ? h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'hp-rescan', onclick: () => runRescan(g) }, msg('plugins-scan-clap-au-vst3-folders')) : null,
          g.enter ? h('button', { type: 'button', class: 'pl-b pl-q', onclick: () => g.enter?.('room:io') }, msg('plugins-i-o-patchbay')) : null) : null),
    }],
  }];
};

if (window.S88Daw && window.S88Daw.plug) {
  window.S88Daw.plug('effects', buildModule);
}

window.S88Plugins = { statusText, isStaleFreeze, renderCard, openPicker, openEditor };
})();
