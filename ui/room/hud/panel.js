// 3D vintage broadcast Adjust plate: champagne anodised aluminium face with
// black screen-printing (>= 12:1 contrast), dark Bakelite switches, ivory
// fader caps, 4-position mechanical lid lever, walnut cheeks, brass corner
// screws, dynamic per-page height, and tabs naming every single group.
// Pure layout engine runs in Node without a browser.
// Defines window.S88HudPanel.
(function (root) {
'use strict';

/**
 * @param {number} v
 * @param {number} lo
 * @param {number} hi
 */
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

const MIN_TARGET = 44;
const PAD = 14;
const GAP = 8;
const HEAD_H = 44;
const TAB_H = 44;
const SLIDE_H = 48;
const SWITCH_H = 46;
const GROUP_LABEL_H = 18;

/** @type {HudColor} */
const ALUM_CHASSIS = [0.64, 0.56, 0.43]; // warm champagne anodised aluminium under studio lamp
/** @type {HudColor} */
const ALUM_TRIM = [0.74, 0.66, 0.52];
/** @type {HudColor} */
const FACE_TINT = [0.58, 0.57, 0.54];    // calibrates #e2d8c5 face through tone() to ~#e2d8c5 without glare
/** @type {HudColor} */
const BRASS_SCREW = [0.84, 0.64, 0.30];
/** @type {HudColor} */
const SHADOW_DARK = [0.015, 0.016, 0.020];
/** @type {HudColor} */
const TETHER_COL = [0.84, 0.64, 0.30];

const ACTION_H = 44;
const msg = root.S88L10n?.t || ((/** @type {string} */ id) => id);

function panelMat() {
  const m = root.S88HudLabel?.HUD_MAT;
  return {
    walnut: m?.walnut || /** @type {HudColor} */ ([0.068, 0.031, 0.015]),
    oxblood: m?.oxblood || /** @type {HudColor} */ ([0.076, 0.010, 0.015]),
  };
}

/**
 * Read available effect labs dynamically from `S88.LABS` (never hardcoded).
 * @param {HudPanelSpecCtx} ctx
 */
function availableLabs(ctx) {
  const labs = ctx?.LABS || root.S88?.LABS || {};
  const C = ctx?.C || root.S88C;
  const ids = Object.keys(labs);
  if (ctx?.fxTrack != null && C?.when) {
    const ok = ids.filter(type => C.when('insert.add', { t: ctx.fxTrack, type }));
    if (ok.length) return ok;
  }
  return ids;
}

/** @param {string | null | undefined} s */
function niceTitle(s) {
  return root.S88HudLabel?.sentenceCase ? root.S88HudLabel.sentenceCase(s || '') : String(s || '');
}

/**
 * Build a complete plate specification from a thing's `thing.spl` definition & live room context.
 * @param {S88BenchKind} kindDef
 * @param {HudThingLike} thingState
 * @param {S88TabletopApi | null} [T]
 * @param {HudPanelSpecCtx} [ctx]
 * @returns {HudPanelSpec}
 */
function specFor(kindDef, thingState, T, ctx = {}) {
  const k = kindDef;
  const tbl = ctx.table || thingState?._table || null;
  /** @param {string} id */
  const val = id => (T?.value ? T.value(/** @type {TableThing} */ (thingState), id) : (thingState?.set?.[id] ?? k.dials.find(d => d.id === id)?.rest ?? 0));
  /**
   * @param {S88BenchDial} d
   * @param {number} v
   */
  const fmt = (d, v) => (T?.shown ? T.shown(d, v) : String(Math.round(v)));
  const targets = k.id === 'camera' && tbl && T ? tbl.things
    .filter(q => q.slot !== thingState.slot)
    .map(q => ({slot:q.slot,name:T.called(tbl,q)})) : null;
  const shafts = k.id === 'camera' && tbl && T ? tbl.things
    .filter(q => T.kind(q.kind).gear)
    .map(q => ({slot:q.slot === thingState.slot ? -1 : q.slot,name:T.called(tbl,q)})) : null;
  const rawGroups = k.groups?.length ? k.groups : (k.dials.length ? [[niceTitle(k.title), k.dials.map(d => d.id)]] : []);
  const dialById = new Map(k.dials.map(d => [d.id, d]));
  const seen = new Set();

  /** @type {HudPanelGroup[]} */
  const groups = [];
  for (const rawG of rawGroups) {
    const title = String(rawG[0] || '');
    const ids = /** @type {readonly string[]} */ (rawG[1] || []);
    /** @type {HudPanelControl[]} */
    const items = [];
    for (const id of ids) {
      const d = dialById.get(id);
      if (!d || seen.has(id)) continue;
      seen.add(id);
      items.push(controlOf(d, val(d.id), fmt, k.id === 'screen' ? ctx.filmList : d.id.endsWith('FROM') ? shafts : targets));
    }
    if (items.length) groups.push({ title: title || niceTitle(k.title), items });
  }
  /** @type {HudPanelControl[]} */
  const extra = [];
  for (const d of k.dials) {
    if (seen.has(d.id)) continue;
    seen.add(d.id);
    extra.push(controlOf(d, val(d.id), fmt, k.id === 'screen' ? ctx.filmList : d.id.endsWith('FROM') ? shafts : targets));
  }
  if (extra.length) groups.push({ title: niceTitle(k.title), items: extra });

  // ---- Wear & Breakage (BOTH k.wears AND k.breaks, e.g. cello, guitar, pane, piano, singers)
  const hurts = Boolean(k.wears || k.breaks);
  if (hurts) {
    /** @type {HudPanelControl[]} */
    const wearItems = [
      { id: 'act:mend', name: msg('hud-mend'), type: 'action', command: 'room.mend', shown: '' },
      { id: 'act:scars', name: msg('hud-keep-scars'), type: 'action', command: 'room.scars', shown: '' },
    ];
    if (k.wear && ctx.worn) {
      const lines = root.S88PianoRoll.partWear(k.wear, /** @type {number[]} */ (ctx.worn(thingState.slot)?.told || []));
      const shown = lines.join('\n') || msg('tabletop-whole');
      wearItems.unshift({ id: 'wear', type: 'status', name: shown, shown });
    }
    const ruinGroup = groups.find(g => /ruin|wear/i.test(g.title));
    if (ruinGroup) ruinGroup.items.push(...wearItems);
    else groups.push({ title: msg('hud-wear'), items: wearItems });
  }

  // ---- Named studio groups (never "More"): Made of, Player, Cords, Pegs, Print, Screen, Tape, Effects, Water
  if (k.made?.length) {
    /** @type {HudPanelControl[]} */
    const madeItems = [];
    for (const q of k.made) {
      const curOf = thingState?.made?.[q.part] || q.of[0] || '';
      const idx = Math.max(0, q.of.indexOf(curOf));
      /** @type {HudMark[]} */
      const marks = q.of.map((of, i) => [Math.round((i / Math.max(1, q.of.length - 1)) * 100), capWord(of)]);
      madeItems.push({
        id: 'made:' + q.part,
        part: q.part,
        ofList: q.of,
        name: capWord(q.part.toLowerCase()),
        type: 'choice',
        lever: false,
        value: marks[idx]?.[0] ?? 0,
        def: 0,
        min: 0,
        max: 100,
        marks,
        shown: capWord(curOf),
        command: 'room.make',
      });
    }
    if (madeItems.length) groups.push({ title: msg('hud-made-of'), items: madeItems });
  }

  // Player / Crew assignment (stand.by) & synth extras (stand.hear, stand.knob, stand.speaker, rack)
  /** @type {HudPanelControl[]} */
  const playerItems = [];
  const canPlayer = Boolean(T?.stands?.PLAYED?.includes(k.id) || k.id === 'synth' || k.id === 'speaker');
  if (canPlayer) {
    const standing = ctx.A?.standBy && thingState ? ctx.A.standBy(thingState.slot) : [];
    const st0 = standing[0];
    const who = st0 != null && ctx.song?.tracks?.[st0]
      ? (ctx.song.tracks[st0]?.name || ('Track ' + (st0 + 1)))
      : 'Nobody';
    playerItems.push({ id: 'act:player', name: msg('hud-player-assigned', { who }), type: 'action', command: 'stand.by', shown: '' });
    if (standing.length) {
      playerItems.push({ id: 'act:playerNew', name: msg('hud-new-player'), type: 'action', command: 'stand.by', shown: '' });
    }
  }
  if (k.id === 'synth') {
    const standing = ctx.A?.standBy && thingState ? ctx.A.standBy(thingState.slot) : [];
    const st0 = standing[0];
    const host = /** @type {{ hears?: boolean } | null | undefined} */ (st0 != null ? ctx.song?.tracks?.[st0]?.host : null);
    playerItems.push({
      id: 'sw:hear', name: msg('hud-hears-room'), type: 'switch',
      value: host?.hears ? 100 : 0, def: 0, min: 0, max: 100,
      shown: msg(host?.hears ? 'hud-switch-on' : 'hud-switch-off'), command: 'stand.hear',
    });
    playerItems.push({ id: 'act:knob', name: msg('hud-rod-turns'), type: 'action', command: 'stand.knob', shown: '' });
    playerItems.push({ id: 'act:rack', name: msg('hud-open-rack'), type: 'action', command: 'room.menu', shown: '' });
    if (thingState?.horn) {
      playerItems.push({ id: 'act:speaker', name: msg('hud-speaker'), type: 'action', command: 'stand.speaker', shown: '' });
    }
  }
  if (playerItems.length) groups.push({ title: msg('hud-player'), items: playerItems });

  // Cords: live connected strings & belts + Lead/Belt to next
  /** @type {HudPanelControl[]} */
  const cordItems = [];
  if (tbl && thingState) {
    (tbl.strings || []).forEach((st, idx) => {
      if (st[0] !== thingState.slot && st[2] !== thingState.slot) return;
      const otherSlot = st[0] === thingState.slot ? st[2] : st[0];
      const other = T?.at ? T.at(tbl, otherSlot) : null;
      const otherName = other && T?.called ? niceTitle(T.called(tbl, other)) : ('Thing ' + otherSlot);
      if (!st[5]) {
        cordItems.push({
          id: 'str:' + idx,
          stringIndex: idx,
          name: (st[0] === thingState.slot ? 'To ' : 'From ') + otherName,
          type: 'slide',
          value: st[4] ?? 50,
          def: 50,
          min: 0,
          max: 100,
          shown: Math.round(st[4] ?? 50) + '%',
          command: 'room.string',
        });
      }
      cordItems.push({
        id: 'act:untie:' + idx,
        stringIndex: idx,
        name: msg('hud-untie', { name: otherName }),
        type: 'action',
        command: 'room.untie',
        shown: '',
      });
    });
  }
  if (k.outs?.length || k.belt) {
    cordItems.push({
      id: 'act:tie',
      name: msg(k.belt && !k.outs?.length ? 'hud-belt-to-next' : 'hud-lead-to-next'),
      type: 'action',
      command: 'room.tie',
      shown: '',
    });
  }
  if (cordItems.length) groups.push({ title: msg('hud-cords'), items: cordItems });

  // Pegs & Clockwork
  /** @type {HudPanelControl[]} */
  const pegItems = [];
  if (k.pins) {
    pegItems.push(
      { id: 'act:pattern', name: msg('hud-next-pattern'), type: 'action', command: 'room.pattern', shown: '' },
      { id: 'act:learn', name: msg('hud-learn-drums'), type: 'action', command: 'room.learn', shown: '' },
      { id: 'act:clearPegs', name: msg('hud-clear-pegs'), type: 'action', command: 'room.pins', shown: '' },
    );
  }
  if (k.gear?.drives) pegItems.push({ id: 'act:printAll', name: msg('hud-print-all'), type: 'action', command: 'room.printAll', shown: '' });
  if (k.prints) pegItems.push({ id: 'act:print', name: msg('hud-print-hits'), type: 'action', command: 'room.print', shown: '' });
  if (pegItems.length) groups.push({ title: msg(k.pins || k.gear?.drives ? 'hud-pegs' : 'hud-print'), items: pegItems });

  // Screen / Video / Scope / Tape
  /** @type {HudPanelControl[]} */
  const mediaItems = [];
  if (k.id==='camera' && tbl && T) {
    for (const t of tbl.things) if (t.kind==='monitor')
      mediaItems.push({id:'act:watch:'+t.slot,name:T.called(tbl,t),type:'action',command:'videosynth.source',shown:''});
  }
  if (k.id === 'screen') mediaItems.push({ id: 'act:clip', name: msg('hud-clip-tv'), type: 'action', command: 'room.clip', shown: '' });
  if (['glitch','projector','screen'].includes(k.id)) mediaItems.push({ id:'act:channel', name:msg(k.id==='glitch'?'hud-patch-panel':'hud-channel'), type:'action', command:'room.menu', shown:'' });
  if (k.id === 'scope' || k.id === 'videosynth' || k.id === 'monitor') {
    mediaItems.push({ id: 'act:panel', name: msg('hud-open-panel'), type: 'action', command: k.id === 'scope' ? 'scope.open' : 'room.menu', shown: '' });
  }
  if (mediaItems.length) groups.push({ title: msg('hud-screen'), items: mediaItems });

  if (k.id === 'tape') {
    groups.push({
      title: msg('room-kind-tape'),
      items: [
        { id: 'act:tapeRec', name: msg('hud-record-tape'), type: 'action', command: 'room.tape.record', shown: '' },
        { id: 'act:tapeRun', name: msg('hud-run-stop'), type: 'action', command: 'room.tape.run', shown: '' },
        { id: 'act:tapeDub', name: msg('hud-overdub'), type: 'action', command: 'room.tape.dub', shown: '' },
        { id: 'act:tapeHold', name: msg('hud-hold-tape'), type: 'action', command: 'room.tape.hold', shown: '' },
        { id: 'act:tapeBack', name: msg('hud-backwards'), type: 'action', command: 'room.tape.back', shown: '' },
        { id: 'act:tapeClear', name: msg('hud-clear-tape'), type: 'action', command: 'room.tape.clear', shown: '' },
      ],
    });
  }

  // Effects rack drawer (insert.* on the thing's track: list, bypass, take away, add lab, open full face)
  const standTracks = ctx.A?.standBy && thingState ? ctx.A.standBy(thingState.slot) : [];
  const hostTrack = ctx.A?.tabletopTrack ? ctx.A.tabletopTrack() : -1;
  const fxTrack = standTracks[0] != null ? standTracks[0] : (k.id === 'rack' || T?.playable?.(k.id) ? hostTrack : -1);
  const fxTr = fxTrack >= 0 ? ctx.song?.tracks?.[fxTrack] : undefined;
  if (fxTrack >= 0 && fxTr) {
    const grid = root.S88?.gridOf?.(fxTr) || { inserts: fxTr.inserts || [], joins: fxTr.joins || [] };
    /** @type {Array<{ slot: number; cell: number; type: string; on: boolean }>} */
    const inserts = [];
    grid.inserts.forEach((x, slot) => {
      if (x && x.type !== 'OFF') {
        inserts.push({
          slot,
          cell: typeof x.cell === 'number' ? x.cell : slot,
          type: String(x.ext?.name || x.type),
          on: x.on !== 0,
        });
      }
    });
    inserts.sort((a, b) => a.cell - b.cell);
    /** @type {HudPanelControl[]} */
    const fxItems = [];
    /** @type {Record<string, string>} */
    const LABGRID_KIND = {
      none: 'labgrid-none', all: 'labgrid-all', lows: 'labgrid-lows', highs: 'labgrid-highs',
      loud: 'labgrid-loud', quiet: 'labgrid-quiet', removed: 'labgrid-removed', listens: 'labgrid-listens',
    };
    for (const u of inserts) {
      fxItems.push({
        id: `ins:byp:${fxTrack}:${u.slot}`,
        fxTrack,
        fxSlot: u.slot,
        name: (u.cell+1)+' '+niceTitle(u.type)+grid.joins.filter(j=>j.from===u.cell)
          .map(j=>{ const lk = Object.hasOwn(LABGRID_KIND, j.kind) ? LABGRID_KIND[j.kind] : ''; return ' \u2192 '+(j.to+1)+(j.kind==='all'?'':' \u00b7 '+(lk?root.S88L10n?.t(lk):j.kind)); }).join(''),
        type: 'switch',
        value: u.on ? 100 : 0,
        def: 100,
        min: 0,
        max: 100,
        shown: u.on ? 'ON' : 'OFF',
        command: 'insert.bypass',
      });
      fxItems.push({
        id: `ins:rem:${fxTrack}:${u.slot}`,
        fxTrack,
        fxSlot: u.slot,
        name: msg('hud-take-item', { name: niceTitle(u.type).toLowerCase() }),
        type: 'action',
        command: 'insert.remove',
        shown: '',
      });
    }
    const labs = availableLabs({ ...ctx, fxTrack });
    if (labs.length) {
      /** @type {HudMark[]} */
      const labMarks = labs.map((id, i) => [
        Math.round((i / Math.max(1, labs.length - 1)) * 100),
        niceTitle(id),
      ]);
      fxItems.push({
        id: `ins:add:${fxTrack}`,
        fxTrack,
        labTypes: labs,
        name: msg('hud-add-effect'),
        type: 'choice',
        lever: false,
        value: -1,
        def: 0,
        min: 0,
        max: 100,
        marks: labMarks,
        shown: '',
        command: 'insert.add',
      });
    }
    fxItems.push({ id: 'act:rack', fxTrack, name: msg('hud-open-rack'), type: 'action', command: 'room.menu', shown: '' });
    groups.push({ title: msg('hud-effects'), items: fxItems });
  }

  // Water: Pour water (and Dry room if water currently lies on the floor)
  if (!T?.plain?.(k.id)) {
    /** @type {HudPanelControl[]} */
    const waterItems = [{ id: 'act:pour', name: msg('hud-pour-water'), type: 'action', command: 'room.pour', shown: '' }];
    if (tbl?.pour) waterItems.push({ id: 'act:dry', name: msg('hud-dry-room'), type: 'action', command: 'room.pour', shown: '' });
    groups.push({ title: msg('hud-water'), items: waterItems });
  }

  const totalControls = groups.reduce((acc, g) => acc + g.items.length, 0);
  const presets = (k.presets || []).map(p => ({ name: p[0], label: p[2] || p[0] }));
  const scopePresetCmd = k.id === 'scope' ? root.S88C?.get?.('scope.preset') : undefined;
  const scopePresetOpts = scopePresetCmd && typeof scopePresetCmd.opts === 'function'
    ? /** @type {Array<{ value: string; label: string }>} */ (scopePresetCmd.opts(root.S88C.ctx(), {}) || [])
    : [];
  const scopePresets = scopePresetOpts.map(o => ({ name: o.value, label: o.label }));
  const rawTitle = T?.called && tbl ? T.called(tbl, /** @type {TableThing} */ (thingState)) : k.title;

  return {
    slot: thingState?.slot ?? 0,
    kind: k.id,
    title: niceTitle(rawTitle),
    ...(standTracks.length && (root.parent || root).S88Instruments ? {
      chooseInstrument: root.S88L10n.t('instruments-button', { name: niceTitle(rawTitle) })
    } : {}),
    about: k.about || '',
    main: k.main || '',
    wears: Boolean(k.wears),
    breaks: Boolean(k.breaks),
    hurts,
    presets: presets.length ? presets : scopePresets,
    groups,
    dialCount: seen.size,
    totalControls,
  };
}

/** @param {string} s */
function capWord(s) {
  const t = String(s || '').replace(/[_-]+/g, ' ').trim();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
}

/**
 * @param {S88BenchDial} d
 * @param {number} value
 * @param {(d: S88BenchDial, v: number) => string} fmt
 * @param {ReadonlyArray<{ ref?: string; name?: string; slot?: number }> | null | undefined} filmList
 * @returns {HudPanelControl}
 */
function controlOf(d, value, fmt, filmList) {
  /** @type {readonly HudMark[] | null} */
  let marks = /** @type {readonly HudMark[] | null} */ (/** @type {unknown} */ (d.marks || null));
  if (d.id.endsWith('FROM') && filmList) {
    marks = filmList.map(q => [((q.slot ?? -1)+1)*100/64,q.name || '']);
  }
  if (d.id === 'AIM' && filmList) {
    marks = [[0, root.S88L10n?.t('optics-straight') || ''], ...filmList.map(q =>
      /** @type {HudMark} */ ([((q.slot ?? 0)+1)*100/64,q.name || '']))];
  }
  if (d.id === 'SHOWS' && Array.isArray(filmList) && filmList.length) {
    marks = [[0,'Film'],...filmList.slice(0,5).map((q,i)=>
      /** @type {HudMark} */ ([((q.ref ? Number(q.ref.slice(7)) : i)+1)*100/64,q.name || String(q)])
    )];
  }
  const type = d.curve === 'switch' ? 'switch' : (marks && marks.length <= 6 ? 'choice' : 'slide');
  const lever = Boolean(type === 'choice' && d.id === 'LID' && marks && marks.length <= 4);
  return {
    id: d.id,
    name: d.name,
    type,
    lever,
    value,
    def: d.rest,
    min: 0,
    max: 100,
    unit: d.unit || '',
    hint: d.hint || '',
    marks,
    shown: marks?.find(([v]) => Math.abs(v-value)<.01)?.[1] || fmt(d,value),
    command: 'room.set',
  };
}

/**
 * Compact tab label so up to 6 group tabs fit comfortably even on a 360 px phone.
 * @param {string} title
 */
function shortGroupLabel(title) {
  const s = String(title || '').replace(/^The\s+/i, '').trim() || String(title || '');
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

/**
 * Measure one control's required height at column width `colW`.
 * @param {HudPanelControl} item
 * @param {number} colW
 */
function itemHeight(item, colW) {
  const Choice = root.S88HudChoice;
  if (item.type === 'status') return 64;
  if (item.type === 'action') return Math.max(MIN_TARGET, ACTION_H);
  if (item.type === 'switch') return Math.max(MIN_TARGET, SWITCH_H);
  if (item.type === 'choice') {
    return Choice ? Choice.heightFor(item.marks, colW, 18, Boolean(item.lever)) : Math.max(MIN_TARGET, 64);
  }
  return Math.max(MIN_TARGET, SLIDE_H);
}

/**
 * Pure layout for a plate on desk or phone.
 * - Every group is discoverable in the tabs (one tab per group when <= 5 groups
 *   fit cleanly, or every page's tab names ALL groups held on that page).
 * - Plate height adapts dynamically to the active page so shorter pages never
 *   leave half the plate empty.
 * @param {HudPanelSpec} spec
 * @param {HudViewport | null | undefined} viewport
 * @param {number} [pageIndex]
 * @returns {HudPanelLayout}
 */
function layout(spec, viewport, pageIndex = 0) {
  const vw = Math.max(320, viewport?.w || 1440);
  const vh = Math.max(320, viewport?.h || 900);
  const phone = vw < 700 || vh < 540;
  const landscapePhone = phone && vw >= 640 && vh < 540;
  const pad = landscapePhone ? 6 : PAD;
  const gap = landscapePhone ? 6 : GAP;
  const maxH = phone
    ? Math.min(Math.floor(vh * 0.50), Math.floor((vh - 20) * 0.48))
    : Math.min(580, Math.floor(vh * 0.72));
  const plateW = landscapePhone
    ? Math.min(vw - 16, spec.totalControls > 1 ? 720 : 400)
    : phone
      ? Math.min(vw - 16, 440)
      : Math.min(vw - 48, spec.totalControls > 6 ? 488 : 316);

  // Header buttons: Close (always), Mend (if wears), Preset (if presets exist).
  /** @type {HudPanelHeadButton[]} */
  const headButtons = [];
  let rx = plateW - pad;
  /**
   * @param {string} id
   * @param {string} label
   * @param {string} command
   */
  const addHeadBtn = (id, label, command) => {
    const bw = Math.max(MIN_TARGET, id === 'close' || spec.chooseInstrument && plateW < 380 ? MIN_TARGET : Math.min(88, Math.max(MIN_TARGET, label.length * 9 + 18)));
    rx -= bw;
    headButtons.push({ id, label, command, x: rx, y: 0, w: bw, h: HEAD_H });
    rx -= 4;
  };
  addHeadBtn('close', 'Close', 'room.adjust');
  if (spec.hurts) addHeadBtn('mend', 'Mend', 'room.mend');
  if (spec.presets.length) addHeadBtn('preset', 'Preset', spec.kind === 'scope' ? 'scope.preset' : 'room.preset');
  const dragRect = { x: pad, y: 0, w: spec.chooseInstrument ? MIN_TARGET : Math.max(MIN_TARGET, rx - pad), h: HEAD_H };
  if (spec.chooseInstrument) {
    const x = pad + MIN_TARGET + 4;
    headButtons.unshift({ id: 'instrument', label: spec.chooseInstrument, command: 'track.instrument', x, y: 0, w: rx - x, h: HEAD_H });
  }

  const cols = landscapePhone ? (spec.totalControls > 1 ? 2 : 1) : (!phone && spec.totalControls > 6 ? 2 : 1);
  const colW = Math.floor((plateW - pad * 2 - (cols - 1) * gap) / cols);

  /** @type {Array<{ kind: 'group'; title: string } | { kind: 'item'; item: HudPanelControl }>} */
  const flat = [];
  for (const g of spec.groups) {
    flat.push({ kind: 'group', title: g.title });
    for (const item of g.items) flat.push({ kind: 'item', item });
  }

  /**
   * @param {number} bodyMaxH
   * @param {boolean} suppressFirstHeading
   * @param {boolean} breakOnGroup
   */
  const packPages = (bodyMaxH, suppressFirstHeading, breakOnGroup) => {
    /** @typedef {{ items: HudPanelPlacedControl[]; headings: HudPanelHeading[]; groups: string[]; firstGroup: string; h: number }} RawPage */
    /** @type {RawPage[]} */
    const pages = [];
    /** @type {RawPage} */
    let cur = { items: [], headings: [], groups: [], firstGroup: '', h: 0 };
    let col = 0;
    /** @type {number[]} */
    let colY = new Array(cols).fill(0);
    let lastGroup = '';
    /** @type {string | null} */
    let pendingGroup = null;

    /** @param {RawPage} p */
    const finishPage = p => {
      // Expand any vertical band (between full-width items or across a whole page)
      // that only uses column 0 so a lone group (e.g. THE PEDALS) gets full width
      // instead of squeezing beside an empty right column.
      if (cols > 1 && p.items.length) {
        const fullW = plateW - pad * 2;
        /** @type {Array<{ items: HudPanelPlacedControl[]; headings: HudPanelHeading[]; usedCol1: boolean }>} */
        const bands = [];
        /** @type {{ items: HudPanelPlacedControl[]; headings: HudPanelHeading[]; usedCol1: boolean }} */
        let curBand = { items: [], headings: [], usedCol1: false };
        const flushBand = () => {
          if (curBand.items.length || curBand.headings.length) bands.push(curBand);
          curBand = { items: [], headings: [], usedCol1: false };
        };
        /** @type {Array<{ kind: 'h'; y: number; obj: HudPanelHeading } | { kind: 'i'; y: number; obj: HudPanelPlacedControl }>} */
        const events = [
          ...p.headings.map(hd => /** @type {const} */ ({ kind: 'h', y: hd.y, obj: hd })),
          ...p.items.map(it => /** @type {const} */ ({ kind: 'i', y: it.y, obj: it })),
        ].sort((a, b) => a.y - b.y || (a.kind === 'h' ? -1 : 1));
        for (const ev of events) {
          if (ev.obj._spanAll) {
            flushBand();
          } else {
            if ((ev.obj._col ?? 0) > 0) curBand.usedCol1 = true;
            if (ev.kind === 'h') curBand.headings.push(ev.obj);
            else curBand.items.push(ev.obj);
          }
        }
        flushBand();
        for (const band of bands) {
          if (band.usedCol1) continue;
          for (const hd of band.headings) hd.w = fullW;
          for (const it of band.items) it.w = fullW;
        }
      }
      for (const hd of p.headings) { delete hd._col; delete hd._spanAll; }
      for (const it of p.items) { delete it._col; delete it._spanAll; }
      return p;
    };

    const pushPage = () => {
      cur.h = Math.max(...colY, 0);
      if (cur.items.length || !pages.length) pages.push(finishPage(cur));
      cur = { items: [], headings: [], groups: [], firstGroup: '', h: 0 };
      col = 0;
      colY = new Array(cols).fill(0);
    };

    for (const entry of flat) {
      if (entry.kind === 'group') {
        if (breakOnGroup && cur.items.length > 0) pushPage();
        lastGroup = entry.title;
        pendingGroup = entry.title;
        continue;
      }
      const it = entry.item;
      const fullW = plateW - pad * 2;
      let useW = colW;
      let spanAll = false;
      let h = itemHeight(it, useW);
      // Span wide choices/levers (e.g. LID lever, 7-lab Effects strip) across all columns.
      const Choice = root.S88HudChoice;
      const marksLen = it.marks?.length || 0;
      const leverNeedsWide = cols > 1 && it.lever && Choice && (Choice.minWidthFor(it.marks) * marksLen + (marksLen - 1) * 4 > colW);
      const manyMarks = cols > 1 && it.type === 'choice' && marksLen >= 5;
      if (cols > 1 && it.type === 'choice' && (leverNeedsWide || manyMarks || (h > bodyMaxH && itemHeight(it, fullW) <= bodyMaxH))) {
        spanAll = true;
        useW = fullW;
        h = itemHeight(it, fullW);
      }
      if (pendingGroup) col = spanAll ? 0 : shortestCol(colY);

      const curColY = spanAll ? Math.max(...colY) : (colY[col] ?? 0);
      const isTopOfFreshPage = cur.items.length === 0 && curColY === 0;
      const skipHeading = suppressFirstHeading && isTopOfFreshPage && pendingGroup;
      const headH = (pendingGroup && !skipHeading) ? GROUP_LABEL_H + 2 : 0;
      const need = headH + h;

      if (curColY > 0 && curColY + need > bodyMaxH) {
        const other = spanAll ? -1 : colY.findIndex(y => y + need <= bodyMaxH);
        if (other >= 0) col = other;
        else {
          pushPage();
          col = 0;
          if (!pendingGroup && lastGroup) pendingGroup = lastGroup;
        }
      }
      const startY = spanAll ? Math.max(...colY) : (colY[col] ?? 0);
      const nowFreshTop = cur.items.length === 0 && startY === 0;
      const activeGroup = pendingGroup || lastGroup;
      if (activeGroup) {
        if (!cur.firstGroup) cur.firstGroup = activeGroup;
        if (!cur.groups.includes(activeGroup)) cur.groups.push(activeGroup);
      }
      const skipNow = suppressFirstHeading && nowFreshTop && Boolean(pendingGroup);
      let y = startY;
      if (pendingGroup && !skipNow && y + GROUP_LABEL_H + 2 + h <= bodyMaxH) {
        cur.headings.push({
          title: pendingGroup,
          x: pad + (spanAll ? 0 : col * (colW + gap)),
          y,
          w: useW,
          h: GROUP_LABEL_H,
          _col: col,
          _spanAll: spanAll,
        });
        y += GROUP_LABEL_H + 2;
      }
      pendingGroup = null;
      cur.items.push({
        ...it,
        x: pad + (spanAll ? 0 : col * (colW + gap)),
        y,
        w: useW,
        h,
        _col: col,
        _spanAll: spanAll,
      });
      const nextY = y + h + gap;
      if (spanAll) colY.fill(nextY);
      else colY[col] = nextY;
    }
    cur.h = Math.max(...colY, 0);
    if (cur.items.length || !pages.length) pages.push(finishPage(cur));
    return pages;
  };

  const singleLimit = Math.max(MIN_TARGET, maxH - HEAD_H - pad * 2);
  let pages = packPages(singleLimit, false, false);
  const paged = pages.length > 1;
  const availW = plateW - pad * 2;
  const tabGap = 4;
  if (paged) {
    const pagedLimit = Math.max(MIN_TARGET, maxH - HEAD_H - TAB_H - pad * 2 - gap);
    // On a phone, give each group its own dedicated tab when <= 6 groups fit >= 44 px wide;
    // on a desk, pack full 2-column studio pages AND keep every group's engraved heading!
    const wantGroupTabs = phone && spec.groups.length > 1 && spec.groups.length <= 6
      && (spec.groups.length * MIN_TARGET + (spec.groups.length - 1) * tabGap <= availW);
    pages = packPages(pagedLimit, phone, wantGroupTabs);
    if (wantGroupTabs && pages.length * MIN_TARGET + (pages.length - 1) * tabGap > availW) {
      pages = packPages(pagedLimit, phone, false);
    }
  }

  const bodyTop = HEAD_H + pad + (paged ? TAB_H + gap : 0);
  /** @type {HudPanelPage[]} */
  const placedPages = pages.map(p => ({
    firstGroup: p.firstGroup,
    groups: p.groups.length ? p.groups : (p.firstGroup ? [p.firstGroup] : []),
    headings: p.headings.map(hd => ({ ...hd, y: hd.y + bodyTop })),
    items: p.items.map(it => ({ ...it, y: it.y + bodyTop })),
    height: Math.min(maxH, Math.max(HEAD_H + pad * 2 + MIN_TARGET, bodyTop + p.h + pad)),
  }));

  const page = clamp(pageIndex | 0, 0, placedPages.length - 1);
  /** @type {HudPanelTab[]} */
  const tabs = [];
  if (paged) {
    const n = placedPages.length;
    const fitsAll = n <= 6 && n * MIN_TARGET + (n - 1) * tabGap <= availW;
    if (fitsAll) {
      const tw = Math.floor((availW - (n - 1) * tabGap) / n);
      for (let i = 0; i < n; ++i) {
        const pg = placedPages[i];
        const label = shortGroupLabel(pg?.firstGroup || '') || ('Page ' + (i + 1));
        tabs.push({
          index: i,
          active: i === page,
          label,
          groups: pg?.groups || [],
          x: pad + i * (tw + tabGap),
          y: HEAD_H + pad,
          w: tw,
          h: TAB_H,
        });
      }
    } else {
      const btnW = Math.max(MIN_TARGET, Math.min(72, Math.floor((availW - gap * 2) * 0.24)));
      const midW = Math.max(MIN_TARGET, availW - btnW * 2 - gap * 2);
      const pg = placedPages[page];
      const curTitle = shortGroupLabel(pg?.firstGroup || '') || 'Controls';
      tabs.push(
        { index: Math.max(0, page - 1), active: false, label: msg('hud-prev'), x: pad, y: HEAD_H + pad, w: btnW, h: TAB_H },
        { index: page, active: true, label: `${curTitle} (${page + 1}/${n})`, groups: pg?.groups || [], x: pad + btnW + gap, y: HEAD_H + pad, w: midW, h: TAB_H },
        { index: Math.min(n - 1, page + 1), active: false, label: msg('hud-next'), x: pad + btnW + gap + midW + gap, y: HEAD_H + pad, w: btnW, h: TAB_H },
      );
    }
  }

  const active = /** @type {HudPanelPage} */ (placedPages[page]);
  // Plate height adapts to the current active page so short pages never leave empty dead space,
  // while `stableH` anchors the plate's top so headers & tabs NEVER jump when pages change.
  const plateH = active.height;
  const stableH = Math.max(...placedPages.map(p => p.height));

  return {
    phone,
    w: plateW,
    h: plateH,
    stableH,
    maxH,
    page,
    pageCount: placedPages.length,
    pages: placedPages,
    dragRect,
    headButtons,
    tabs,
    headings: active.headings,
    items: active.items,
    hasChoices: active.items.some(it => it.type === 'choice' && !it.lever),
  };
}

/** @param {readonly number[]} ys */
function shortestCol(ys) {
  let best = 0;
  for (let i = 1; i < ys.length; ++i) if ((ys[i] ?? 0) < (ys[best] ?? 0)) best = i;
  return best;
}

/**
 * Hit-test local plate coordinates (u, v) against header, tabs, and controls.
 * @param {HudPanelLayout} lay
 * @param {number} u
 * @param {number} v
 * @returns {HudPanelHit | null}
 */
function hit(lay, u, v) {
  if (u < 0 || v < 0 || u > lay.w || v > lay.h) return null;
  for (const b of lay.headButtons) {
    if (u >= b.x && u <= b.x + b.w && v >= b.y && v <= b.y + b.h) {
      return { kind: 'head', id: b.id, button: b };
    }
  }
  if (u >= lay.dragRect.x && u <= lay.dragRect.x + lay.dragRect.w && v >= lay.dragRect.y && v <= lay.dragRect.y + lay.dragRect.h) {
    return { kind: 'drag' };
  }
  for (const t of lay.tabs) {
    if (u >= t.x && u <= t.x + t.w && v >= t.y && v <= t.y + t.h) {
      return { kind: 'tab', index: t.index };
    }
  }
  const Choice = root.S88HudChoice;
  for (const it of lay.items) {
    if (u >= it.x && u <= it.x + it.w && v >= it.y && v <= it.y + it.h) {
      if (it.type === 'status') return { kind: 'plate' };
      if (it.type === 'choice' && Choice) {
        const idx = Choice.hit(it, it.marks || [], u, v);
        if (idx >= 0) return { kind: 'control', item: it, choiceIndex: idx };
      }
      return { kind: 'control', item: it, choiceIndex: -1 };
    }
  }
  return { kind: 'plate' };
}

/**
 * Paint the champagne anodised aluminium face with black screen-printing (>= 12:1 contrast).
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w
 * @param {number} h
 * @param {HudPalette} pal
 * @param {HudPanelSpec} spec
 * @param {HudPanelLayout} lay
 * @param {HudPanelUiState} [uiState]
 */
function paintFace(ctx, w, h, pal, spec, lay, uiState = {}) {
  const L = root.S88HudLabel;

  // Champagne anodised aluminium face lit obliquely from upper left (calibrated to ~#e2d8c5 under studio lamp)
  const grad = ctx.createLinearGradient(0, 0, w * 0.25, h);
  grad.addColorStop(0, '#eee4cf');
  grad.addColorStop(0.5, pal.plateBg);
  grad.addColorStop(1, '#d4c6ac');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle horizontal brushed-aluminium grain lines
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1;
  for (let y = 3; y < h; y += 6) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Screen-printed perimeter hair-rule (vintage broadcast panel detail)
  ctx.strokeStyle = 'rgba(20,21,24,0.20)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(3, 3, w - 6, h - 6);

  // Header divider rule
  ctx.strokeStyle = pal.plateRule;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(10, HEAD_H);
  ctx.lineTo(w - 10, HEAD_H);
  ctx.stroke();

  // Title (black screen-printed lettering)
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = pal.plateInk;
  ctx.font = `700 16px ${L.FONT_FAMILY}`;
  const drag = lay.dragRect;
  if (spec.chooseInstrument) {
    for (const y of [16, 22, 28]) ctx.fillRect(drag.x + 12, y, 20, 2);
  } else L.fitText(ctx, spec.title, drag.x + 6, HEAD_H * 0.52, drag.w - 12);

  // Header buttons
  for (const b of lay.headButtons) {
    if (b.id === 'instrument') {
      const focused = uiState.focusId === 'head:instrument';
      ctx.strokeStyle = focused ? pal.plateBlue : pal.plateInk;
      ctx.lineWidth = focused ? 3 : 1;
      ctx.strokeRect(b.x, b.y, b.w, b.h);
      // Three ivory keys and two black keys, with a separate down mark.
      ctx.strokeRect(b.x + 5, 13, 18, 18);
      for (const x of [b.x + 11, b.x + 17]) {
        ctx.fillRect(x - 2, 13, 4, 10);
        ctx.fillRect(x, 23, 1, 8);
      }
      ctx.fillText('\u2304', b.x + b.w - 15, HEAD_H / 2);
      L.fitText(ctx, spec.title, b.x + 28, HEAD_H * 0.52, b.w - 46);
      continue;
    }
    const bx = b.x, by = b.y + 6, bw = b.w, bh = b.h - 12;
    const focused = uiState.focusId === 'head:' + b.id;
    ctx.fillStyle = b.id === 'close' ? 'rgba(20,21,24,0.10)' : 'rgba(22,73,164,0.12)';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = focused ? '#0b1018' : 'rgba(20,21,24,0.26)';
    ctx.lineWidth = focused ? 2.5 : 1;
    ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
    ctx.fillStyle = focused ? pal.plateBlue : pal.plateInk;
    ctx.font = `700 ${b.id === 'close' ? 16 : 12}px ${L.FONT_FAMILY}`;
    ctx.textAlign = 'center';
    L.fitText(ctx, b.id === 'close' ? '×' : b.label, bx + bw * 0.5, by + bh * 0.52, bw - 6);
  }

  // Page tabs (naming every single group on the thing)
  for (const t of lay.tabs) {
    const on = t.active ?? (t.index === lay.page);
    const focused = uiState.focusId === 'tab:' + t.index;
    const tx = t.x, ty = t.y + 4, tw = t.w, th = t.h - 8;
    ctx.fillStyle = on ? '#1b1d22' : 'rgba(20,21,24,0.07)';
    ctx.fillRect(tx, ty, tw, th);
    if (on) {
      ctx.fillStyle = pal.orange;
      ctx.fillRect(tx, ty + th - 3, tw, 3);
    } else {
      ctx.strokeStyle = focused ? '#0b1018' : 'rgba(20,21,24,0.22)';
      ctx.lineWidth = focused ? 2.5 : 1;
      ctx.strokeRect(tx + 0.5, ty + 0.5, tw - 1, th - 1);
    }
    if (focused && on) {
      ctx.strokeStyle = '#fff9e2';
      ctx.lineWidth = 2;
      ctx.strokeRect(tx + 1, ty + 1, tw - 2, th - 2);
    }
    ctx.fillStyle = on ? pal.keyOnInk : pal.plateInk;
    ctx.font = `700 11px ${L.FONT_FAMILY}`;
    ctx.textAlign = 'center';
    L.fitText(ctx, t.label, tx + tw * 0.5, ty + th * 0.5, tw - 6);
  }

  // Group headings (never repeated if the tab already carries it)
  for (const hd of lay.headings) {
    ctx.textAlign = 'left';
    ctx.fillStyle = pal.plateMuted;
    ctx.font = `700 11px ${L.FONT_FAMILY}`;
    L.fitText(ctx, String(hd.title || '').toUpperCase(), hd.x + 8, hd.y + hd.h * 0.55, hd.w - 16);
  }

  // Control labels, graduated scales, & live values on the champagne face
  const Slide = root.S88HudSlide;
  const Switch = root.S88HudSwitch;
  const Choice = root.S88HudChoice;
  for (const it of lay.items) {
    const active = uiState.dragId === it.id;
    const focused = uiState.focusId === it.id;
    if (it.type === 'slide' && Slide) {
      Slide.paintLabel(ctx, it, pal, { name: it.name, shown: it.shown, active, focused });
    } else if (it.type === 'switch' && Switch) {
      Switch.paintLabel(ctx, it, pal, { name: it.name, on: (it.value ?? 0) > 0, focused });
    } else if (it.type === 'choice' && Choice) {
      Choice.paintLabel(ctx, it, pal, { name: it.name, focused, marks: it.marks, value: it.value });
    } else if (it.type === 'status') {
      const lines = it.shown.split('\n');
      ctx.fillStyle = pal.plateInk;
      ctx.font = `700 12px ${L.FONT_FAMILY}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      lines.forEach((line, i) => L.fitText(ctx, line, it.x + it.w / 2,
        it.y + it.h / 2 + (i - (lines.length - 1) / 2) * 15, it.w - 14));
    } else if (it.type === 'action') {
      const ay = it.y + 4, ah = it.h - 8;
      ctx.fillStyle = pal.ivoryTag;
      ctx.fillRect(it.x, ay, it.w, ah);
      ctx.strokeStyle = focused ? '#0b1018' : 'rgba(20,21,24,0.32)';
      ctx.lineWidth = focused ? 2.5 : 1;
      ctx.strokeRect(it.x + 0.5, ay + 0.5, it.w - 1, ah - 1);
      ctx.fillStyle = focused ? pal.plateBlue : pal.plateInk;
      ctx.font = `700 12px ${L.FONT_FAMILY}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      L.fitText(ctx, it.name, it.x + it.w * 0.5, ay + ah * 0.52, it.w - 14);
    }
  }
}

/**
 * Paint choice key captions onto the transparent front overlay drawn IN FRONT of 3D key tops.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} _w
 * @param {number} _h
 * @param {HudPalette} pal
 * @param {HudPanelLayout} lay
 */
function paintKeyOverlay(ctx, _w, _h, pal, lay) {
  const Choice = root.S88HudChoice;
  if (!Choice) return;
  for (const it of lay.items) {
    if (it.type === 'choice' && !it.lever) Choice.paintKeyCaps(ctx, it, it.marks || [], pal, { value: it.value ?? 0 });
  }
}

/**
 * Emit the lit 3D vintage broadcast hardware plate.
 * @param {HudEmitFn} emit
 * @param {HudPanelLayout} lay
 * @param {number} scale
 * @param {WebGLTexture | null} faceTex
 * @param {WebGLTexture | null} keyTex
 * @param {HudPanelUiState} [uiState]
 */
function emit3d(emit, lay, scale, faceTex, keyTex, uiState = {}) {
  const pw = lay.w * scale;
  const ph = lay.h * scale;
  const thick = 0.85;
  const cheek = 10 * scale;
  const trim = 4 * scale;

  // Soft drop shadow behind the plate
  emit('box', 'dark', SHADOW_DARK, {
    x: 0.42, y: -0.52, z: -thick - 0.55, size: [pw + cheek * 2.2, ph + trim * 2.2, 0.14],
  }, 0);

  // Main champagne anodised aluminium chassis & calibrated oxblood felt backing
  const pm = panelMat();
  emit('box', 'aluminium', ALUM_CHASSIS, { x: 0, y: 0, z: -thick * 0.5 - 0.04, size: [pw, ph, thick] }, 0);
  emit('box', 'damperFelt', pm.oxblood, { x: 0, y: 0, z: -thick - 0.12, size: [pw - 0.4, ph - 0.4, 0.12] }, 0);

  // Bevelled top & bottom champagne aluminium trim rails
  for (const s of [-1, 1]) {
    emit('box', 'aluminium', ALUM_TRIM, {
      x: 0, y: s * (ph * 0.5 + trim * 0.45), z: -thick * 0.36, size: [pw + cheek * 0.4, trim, thick + 0.18],
    }, 0);
  }

  // Deep oiled walnut side cheeks (Round 4 depth)
  for (const s of [-1, 1]) {
    emit('box', 'walnut', pm.walnut, {
      x: s * (pw * 0.5 + cheek * 0.48), y: 0, z: -thick * 0.34, size: [cheek, ph + trim * 2.2, thick + 0.36],
    }, 0);
  }

  // Four gleaming brass corner screws
  const screwR = 5.5 * scale;
  const sx = pw * 0.5 - 10 * scale;
  const sy = ph * 0.5 - 10 * scale;
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    emit('nut', 'brass', BRASS_SCREW, { x: a * sx, y: b * sy, z: 0.10, size: [screwR, screwR, 0.16] }, 0);
  }

  // Lit screen-printed champagne face (warm tint keeps rendered luminance near #e2d8c5 without glare)
  if (faceTex) {
    emit('quad', 'print', FACE_TINT, { x: 0, y: 0, z: 0.02, size: [pw, ph, 1] }, 0, faceTex);
  }

  // 3D hardware controls mounted on the plate
  const Slide = root.S88HudSlide;
  const Switch = root.S88HudSwitch;
  const Choice = root.S88HudChoice;
  for (const it of lay.items) {
    const hover = uiState.hoverId === it.id;
    const active = uiState.dragId === it.id;
    if (it.type === 'slide' && Slide) {
      Slide.emit3d(emit, it, lay.w, lay.h, scale, {
        value: it.value ?? 0, def: it.def, hover, active, sound: uiState.soundId === it.id,
      });
    } else if (it.type === 'switch' && Switch) {
      const on = (it.value ?? 0) > 0;
      const pos = uiState.spring?.('sw:' + it.id, on ? 1 : 0) ?? (on ? 1 : 0);
      Switch.emit3d(emit, it, lay.w, lay.h, scale, { on, pos, hover });
    } else if (it.type === 'choice' && Choice) {
      const marks = it.marks || [];
      const val = it.value ?? 0;
      Choice.emit3d(emit, it, marks, lay.w, lay.h, scale, {
        value: val,
        active,
        hoverIndex: uiState.hoverId === it.id ? (uiState.hoverChoice ?? -1) : -1,
        focusIndex: uiState.focusId === it.id ? (uiState.focusChoice ?? -1) : -1,
        pressAt: i => uiState.spring?.('ch:' + it.id + ':' + i, Choice.activeIndex(marks, val) === i ? 1 : 0) ?? 0,
      });
    }
  }

  // Crisp key-cap captions rendered IN FRONT of 3D choice keys
  if (keyTex && lay.hasChoices) {
    const kz = (Choice?.KEY_FRONT_Z || 0.46) + 0.03;
    emit('quad', 'printAlpha', [1, 1, 1], { x: 0, y: 0, z: kz, size: [pw, ph, 1] }, 1.0, keyTex);
  }
}

root.S88HudPanel = {
  MIN_TARGET, HEAD_H, TAB_H, TETHER_COL,
  shortGroupLabel, specFor, layout, hit, paintFace, paintKeyOverlay, emit3d,
};
})(typeof window !== 'undefined' ? window : globalThis);
