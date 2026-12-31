// THE ROOM (docs/ROOM.md, docs/ROOM-INSIDE.md), at #room and #room/NAME.
// Full-screen WebGL2 room with 3D studio interface (ui/room/hud/): heads-up line,
// throw belt, radial action ring, 3D Adjust plates, and flight-case menu.
// Everything done here runs commands (ui/os/app/tabletop.js, stand.js).
// Defines window.S88Table: mount(element, host), stop(), targets().
(function (/** @type {Window & typeof globalThis} */ root) {
'use strict';

const msg = root.S88L10n?.t || ((/** @type {string} */ id) => id);
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
/** @type {TablePageInstance | null} */
let page = null;
let drags = 0;

function stop() {
  if (!page) return;
  const p = page;
  page = null;
  p.off();
}

/** Place non-overlapping 44 px screen targets clear of reserved boxes.
 * @param {number} width @param {number} height @param {HTMLElement | null | undefined} views @param {HTMLElement | null | undefined} tray @param {HTMLElement | null | undefined} pin
 * @returns {(x: number, y: number, name?: number) => TableVec2 | null} */
function targets(width, height, views, tray, pin) {
  /** @type {Array<[HTMLElement | null | undefined, number]>} */
  const raw = [[views, 0], [tray, 90], [pin, 90]];
  /** @type {Array<[number, number, number, number]>} */
  const used = [];
  for (const [e, more] of raw) {
    if (e && e.offsetWidth) used.push([e.offsetLeft, e.offsetTop, e.offsetLeft + e.offsetWidth + more, e.offsetTop + e.offsetHeight]);
  }
  return (/** @type {number} */ x, /** @type {number} */ y, name = 0) => {
    const left = (/** @type {number} */ a) => a - (a > width / 2 ? name : 0) - 22;
    const right = (/** @type {number} */ a) => a + (a > width / 2 ? 0 : name) + 22;
    const free = (/** @type {number} */ a, /** @type {number} */ b) => used.every(([l, t, r, d]) =>
      right(a) <= l || b + 22 <= t || left(a) >= r || b - 22 >= d);
    let bestX = NaN, bestY = NaN;
    let distance = Infinity;
    const tryAt = (/** @type {number} */ a, /** @type {number} */ b) => {
      a = Math.round(clamp(a, 22, width - 22));
      b = Math.round(clamp(b, 22, height - 22));
      const gap = (a - x) ** 2 + (b - y) ** 2;
      if (gap < distance && free(a, b)) { bestX = a; bestY = b; distance = gap; }
    };
    tryAt(x, y);
    if (Number.isNaN(bestX)) for (const [l, t, r, d] of used) {
      tryAt(l - 22, y); tryAt(r + 22, y); tryAt(l - 22 - name, y); tryAt(r + 22 + name, y);
      tryAt(x, t - 22); tryAt(x, d + 22);
    }
    if (Number.isNaN(bestX)) for (let a = 22; a <= width - 22; a += 44)
      for (let b = 22; b <= height - 22; b += 44) tryAt(a, b);
    if (Number.isNaN(bestX)) return null;
    used.push([left(bestX), bestY - 22, right(bestX), bestY + 22]);
    return [bestX, bestY];
  };
}

/** @typedef {{ what: 'pinch' | 'view' | 'pan' | 'part' | 'move' | 'shift' | 'turn' | 'play' | 'peg' | 'pin' | 'level' | 'lock-pan' | 'lock-scribble' | 'lock-hold', from?: TableVec2, last?: TableVec2, was?: [TableVec2, TableVec2], yaw?: number, pitch?: number, menu?: boolean, camera?: boolean, moved?: boolean, gripped?: boolean, onDevice?: boolean, pick?: string, id?: string, k?: number, slot?: number, dx?: number, dy?: number, handles?: ReadonlyArray<readonly [string, string]>, z?: number, by?: number, goNear?: boolean, part?: TapePartDrag, step?: number, high?: number, q?: TablePin | undefined, along?: TableVec2, a?: number, way?: string, at?: number, now?: number | null, i?: number, value?: number, dial?: S88BenchDial }} PageHandGesture */

/** @param {HTMLElement} el @param {TablePageHost} [host] */
function mount(el, host) {
  if (page && el.contains(page.box)) return;
  stop();
  const { S88: M, S88C: C, S88App: A, S88Plain: P, S88Tabletop: T } = root;
  const { h } = P;

  const canvas = /** @type {HTMLCanvasElement & { feedbackAt?: (x: number, y: number) => string }} */ (h('canvas', { class: 'rh-canvas tt-room', tabindex: 0, role: 'application', 'aria-label': msg('tabletop-room') }));
  const long = h('div', { class: 'rh-say-float', hidden: true, 'aria-hidden': 'true' });
  const line = h('p', { class: 'rh-status', role: 'status' });
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let said;
  const say = (/** @type {string} */ text) => {
    line.textContent = text || '';
    clearTimeout(said);
    if (text) said = setTimeout(() => { line.textContent = ''; }, 4500);
  };

  let begun = '';
  /** @type {unknown} */
  let begunIn = null;
  /** @type {TableRunFn} */
  const run = (id, args = {}, merge, at) => {
    if (id === 'room.use') {
      if (typeof args.preset === 'string' && args.preset) { begun = args.preset; begunIn = M.song.id; }
      releaseKeys();
      if (host?.playing?.() || M.status?.playing) {
        if (M.stop) M.stop();
        else host?.play?.();
      }
      room?.clearFraming?.();
      hud?.closeRing?.();
      for (const sl of (hud?.openPlates?.() || []).slice()) hud?.closePlate?.(sl);
    }
    if (!at && !C.when(id, args)) { const why = C.whyNot(id, args); if (why) say(why); return false; }
    if (M.start) M.start();
    const r = C.exec(id, args, { ...(merge !== undefined ? { merge } : {}), ...(at !== undefined ? { at } : {}) });
    if (id === 'room.listen') say(msg('tabletop-listen-tip'));
    if ((id === 'room.lay' || id === 'room.make') && typeof args.slot === 'number' && A.standBy(args.slot).some((/** @type {number} */ t) => (M.song.tracks[t]?.stands ?? -1) >= 0))
      say(msg('room-prepared'));
    if (id === 'room.use') {
      stand?.assemble?.(calm.matches);
      if (room && String(args.preset).startsWith('crane-')) {
        sel=''; leaveClose(); follow(); room.all(true);
      }
    }
    soon();
    return r;
  };
  const track = () => A.tabletopTrack();
  // Reading a table settles its solids. A mixer value leaves them alone.
  /** @type {unknown} */
  let lastState;
  /** @type {unknown} */
  let lastTape;
  /** @type {number | undefined} */
  let width;
  /** @type {TableState | null} */
  let settled = null;
  const table = () => {
    const s = M.song, state = s.tracks[track()]?.host?.state;
    const size = T.stands?.deskWidth?.(s);
    if (!settled || state !== lastState || lastTape !== s.tapeTable || width !== size) {
      lastState = state; lastTape = s.tapeTable; width = size;
      settled = A.tabletop();
    }
    return settled;
  };
  const here = () => (track() < 0 ? host?.selectedTrack?.() ?? C.ctx().t : track());

  // Off-screen edge grip slider (e.g. clavkeys mute when zoomed into keys)
  /** @type {{ slot: number, dial: string } | null} */
  let pinned = null;
  /** @type {{ by: number, id: string } | null} */
  let pull = null;
  const pinTo = (/** @type {number} */ y, /** @type {string} */ id) => {
    if (!pinned) return;
    const b = pin.getBoundingClientRect();
    run('room.set', { slot: pinned.slot, key: pinned.dial, value: Math.round(clamp((b.bottom - 20 - y) / Math.max(1, b.height - 54), 0, 1) * 1000) / 10 }, id);
  };
  const pin = h('div', {
    class: 'tb-pin', role: 'slider', tabindex: '0', hidden: true,
    'aria-orientation': 'vertical', 'aria-valuemin': '0', 'aria-valuemax': '100',
    onpointerdown: (/** @type {PointerEvent} */ ev) => { if (pull || ev.button) return; ev.preventDefault(); pin.setPointerCapture(ev.pointerId); pull = { by: ev.pointerId, id: 'pi' + (++drags) }; pinTo(ev.clientY, pull.id); },
    onpointermove: (/** @type {PointerEvent} */ ev) => { if (pull?.by === ev.pointerId) pinTo(ev.clientY, pull.id); },
    onpointerup: (/** @type {PointerEvent} */ ev) => { if (pull?.by === ev.pointerId) pull = null; },
    onpointercancel: (/** @type {PointerEvent} */ ev) => { if (pull?.by === ev.pointerId) pull = null; },
    onkeydown: (/** @type {KeyboardEvent} */ ev) => {
      /** @type {Record<string, number>} */
      const delta = { ArrowUp: 5, ArrowRight: 5, ArrowDown: -5, ArrowLeft: -5 };
      const by = delta[ev.key];
      if (!by || !pinned) return;
      const t = T.at(table(), pinned.slot);
      if (!t) return;
      ev.preventDefault(); ev.stopPropagation();
      run('room.set', { slot: pinned.slot, key: pinned.dial, value: clamp(T.value(t, pinned.dial) + by, 0, 100) });
    },
  }, h('span'), h('i'));

  const txRoomBtn = h('button', {
    type: 'button',
    class: 'rh-sign',
    'data-k': 'room-transform',
    onclick: () => hud?.openTransform?.(chosen()?.slot),
  }, msg('tx-title'));
  const lockSvg = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
  const unlockSvg = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.4-2"/></svg>';
  const lockBtn = h('button', {
    type: 'button',
    class: 'pl-b',
    'data-k': 'room-lock-chip',
    onclick: (/** @type {MouseEvent} */ ev) => {
      ev.stopPropagation();
      const sl = lockChipSlot;
      if (sl >= 0) run('room.lock', { slot: sl, on: true });
    },
  });
  const unlockKey = h('button', {
    type: 'button',
    class: 'pl-b',
    'data-k': 'room-unlock',
    'aria-pressed': 'true',
    onclick: (/** @type {MouseEvent} */ ev) => {
      ev.stopPropagation();
      run('room.lock', { on: false });
    },
  });
  const lockChip = h('div', { class: 'rh-lock-chip', hidden: true }, lockBtn);
  const unlockBtn = h('div', { class: 'rh-unlock', hidden: true }, unlockKey);
  // Keep the camera lock independent of the instrument name beside it.
  /** @param {HTMLElement} chip @param {HTMLElement} key @param {number} slot @param {string} title */
  function namePlate(chip, key, slot, title) {
    const t = A.standBy(slot)[0], unlock = key === unlockKey;
    const stamp = [t, title].join('/');
    if (chip.dataset.title === stamp) return;
    chip.dataset.title = stamp;
    const choose = t == null ? null : (root.parent || root).S88InstrumentName?.button(t, title);
    key.setAttribute('aria-label', msg(unlock ? 'room-unlock-from' : 'room-lock-to', { name: title }));
    key.innerHTML = unlock ? unlockSvg : lockSvg;
    // Room has no command to replace a free object in place. Only the lock is a button.
    if (unlock && !choose) key.append(h('span', null, msg('room-unlock')));
    chip.replaceChildren(key, choose || h('span', { class: 'rh-object-name' }, title));
  }
  const scribbleBar = h('div', {
    class: 'rh-scribble',
    'data-k': 'room-scribble',
    role: 'toolbar',
    'aria-label': msg('room-scribble-strip'),
    hidden: true,
  });
  /** @type {{ id: number; x: number; panX: number; moved: boolean } | null} */
  let scribbleDrag = null;
  scribbleBar.addEventListener('pointerdown', ev => {
    if (!locked || ev.button) return;
    scribbleDrag = { id: ev.pointerId, x: ev.clientX, panX: locked.panX, moved: false };
  });
  scribbleBar.addEventListener('pointermove', ev => {
    if (!scribbleDrag || scribbleDrag.id !== ev.pointerId || !locked) return;
    const dx = ev.clientX - scribbleDrag.x;
    if (Math.abs(dx) > 6) scribbleDrag.moved = true;
    if (scribbleDrag.moved) {
      ev.preventDefault();
      const span = Math.max(200, scribbleBar.scrollWidth);
      const nextX = scribbleDrag.panX - (dx / span) * (locked.totalW || 120);
      panLockedTo(nextX, locked.panY);
    }
  });
  for (const n of /** @type {const} */ (['pointerup', 'pointercancel'])) scribbleBar.addEventListener(n, ev => {
    if (scribbleDrag?.id === ev.pointerId) scribbleDrag = null;
  });
  let lockChipSlot = -1;
  const box = h('div', { class: 'rh-root pl' }, canvas, pin, long, line, txRoomBtn, lockChip, unlockBtn, scribbleBar);
  el.replaceChildren(box);

  const calm = root.matchMedia('(prefers-reduced-motion: reduce)');
  const room = root.S88TapeRoom.make(canvas);
  const crew = root.S88TablePlayers.make({ btn: () => null, set: () => null, byDrag: () => null, run, say, choose: id => choose(id, true) });
  const stand = room ? root.S88TableStand.make(room, T, t => crew.units(t)) : null;
  const tape = room ? root.S88TapeRoom.feed(room, root) : null;
  const taped = () => A.tabletopTape(table());
  let barked = false;
  /** @type {TableTapeController} */
  let parts;
  let sel = '', live = true, frameAsked = 0, wants = 0, stamp = '';
  /** @type {Song | null} */
  let was = null;
  /** @type {TapeRoomView[]} */
  const trail = [];

  const slot = () => (sel[0] === 'g' ? +sel.slice(1) : -1);
  const chosen = () => { const s = table(); return s && sel[0] === 'g' ? T.at(s, slot()) ?? null : null; };
  const name = (/** @type {TableThing} */ t) => T.called(table(), t);
  const called = (/** @type {string} */ id) => {
    const s = table(); if (!s) return '';
    if (parts?.mine(id)) return parts.called(id);
    const k = +id.slice(1);
    if (id[0] === 'g') { const t = T.at(s, k); return t ? name(t) : ''; }
    if (id[0] === 'm') return msg('tabletop-microphone', { index: k + 1 });
    const q = s.strings[k];
    if (!q) return '';
    const a = T.at(s, q[0]), b = T.at(s, q[2]);
    return a && b ? msg(q[5] ? 'tabletop-belt-between' : 'tabletop-string-between', { from: name(a), to: name(b) }) : '';
  };
  const all = () => {
    const s = table();
    return s ? ['', ...s.things.map(t => 'g' + t.slot), ...(parts ? parts.ids() : []), ...s.strings.map((_, i) => 's' + i), 'm0', 'm1'] : [''];
  };
  /** @param {number} sl @param {string} [merge] */
  const take = (sl, merge = undefined) => {
    handTo(sl);
    const s = table(), t = s && T.at(s, sl);
    if (t && s.chosen !== t.slot && T.playable(t.kind) && !['videosynth', 'monitor', 'scope'].includes(t.kind) && !A.standBy(t.slot).length && !T.plain(t.kind) && T.kind(t.kind).dials.length) {
      run('room.choose', { slot: t.slot }, merge);
    }
  };
  /** @param {string} id @param {boolean} [quiet] @param {string} [merge] */
  const choose = (id, quiet, merge) => {
    // (a thing that is only being moved about is not taken up to be played)
    if (id[0] === 'g' && !quiet) take(+id.slice(1), merge);
    if (id === sel) return;
    sel = id;
    if (room && stand) { room.select(id[0] === 's' ? '' : (parts ? parts.at(id) : id)); stand.string(id[0] === 's' ? +id.slice(1) : -1); }
    if (!quiet && id) say(called(id));
    paint();
    syncLockUi?.();
  };
  /** a MIDI keyboard plays what is in hand here: whoever stands at the thing, or the Room's own track @param {number} sl */
  const handTo = sl => {
    const thing = T.at(table(), sl), alone = thing && T.stands.PLAYED.includes(thing.kind);
    const t = A.standBy(sl)[0] ?? (alone ? track() : -1);
    if (t < 0 || t === host?.selectedTrack?.()) return;
    A.selectTrack(t);
    host?.changed?.(t);
  };

  // ---- Camera views, near view, and flying to piano keys & pedals
  const kept = () => { if (!room) return; trail.push({ ...room.state.view }); if (trail.length > 20) trail.shift(); };
  let nearTo = -1, nearAt = '', nearD = 0;
  /** @type {Array<TapeRoomView | null>} */
  let inner = [];
  /** @type {boolean | TableStartPreset | { playerIds: string[] }} */
  let opens = false;
  const sized = () => canvas.clientWidth + 'x' + canvas.clientHeight;
  const onlyOne = () => { const l = (table()?.things || []).filter(t => !T.plain(t.kind)); const first = l[0]; return l.length === 1 && first && T.kind(first.kind).near ? first.slot : -1; };
  /** @param {number} sl @param {boolean} [slowly] */
  const nearer = (sl, slowly) => {
    if (!room || !stand || !stand.hasNear(sl)) return false;
    desk?.focus.clear();
    handTo(sl);
    nearTo = sl; inner = [null];
    const camera=T.at(table(),sl)?.kind==='camera';
    if(camera) choose('g'+sl,true);
    nearAt = sized(); stand.goNear(sl, slowly);
    const view=room.state.goal || room.state.view;
    nearD=view.d*(camera ? view.lens || 1 : 1);
    soon(); return true;
  };
  const deeper = () => { if (!room) return; if (nearTo >= 0) inner.push(room.state.goal || { ...room.state.view }); else kept(); };
  const desk = root.S88RoomDesk;
  /** @param {number} sl @param {unknown} pick @param {boolean} [keyboard] */
  const moduleAt = (sl, pick, keyboard = false) => {
    if (!desk || !room || !stand || !stand.hasNear(sl)) return;
    hud?.closeRing();
    if (pick && typeof pick === 'object' && 'wing' in pick && 'x' in pick && pick.wing) {
      run('room.lock',{slot:sl,on:true,pan:Number(pick.x)});
      return;
    }
    if (nearTo !== sl) { desk.focus.clear(); nearTo = sl; inner = [null]; }
    else if (!keyboard) deeper();
    desk.focus.set(sl, pick);
    nearAt = sized();
    stand.goNear(sl, false);
    nearD = room.state.goal?.d || room.state.view.d;
    soon();
  };
  const outer = () => {
    desk?.focus.delete(nearTo);
    const v = inner.pop();
    if (v && room) { nearD = v.d; room.state.follow = false; room.state.quick = true; room.state.goal = v; soon(); return; }
    if (nearTo < 0) return;
    nearTo = -1; inner = [];
    const prev = trail.pop();
    if (prev && room) { room.state.follow = false; room.state.quick = false; room.state.goal = prev; }
    else room?.all(true);
    soon();
  };
  const leaveClose = () => { opens = false; nearTo = -1; inner = []; };
  // ---- Lock in: square-on device view that holds the room still while moving controls
  /** @type {{ slot: number; panX: number; panY: number; maxPanX: number; maxPanY: number; viewW: number; viewH: number; totalW: number; totalH: number; savedView: TapeRoomView } | null} */
  let locked = null;
  let wheelMerge = '', wheelAt = 0;
  /** @param {TableThing | null | undefined} t */
  const deviceLabel = t => {
    if (!t) return '';
    return name(t);
  };
  /** @type {unknown} */
  let lastStrips;
  let lastPan = NaN;
  let lastSlot = -2;
  const syncScribble = () => {
    if (!locked || !room) { scribbleBar.hidden = true; return; }
    const s = table(), t = s && T.at(s, locked.slot);
    if (!t) { scribbleBar.hidden = true; return; }
    if (t.kind !== 'desk') { scribbleBar.hidden = true; return; }
    const keep = desk?.entryOf(t, room);
    const strips = keep?.panel?.strips;
    if (!strips) return;
    const wing = keep?.panel.wing;
    const selSlot = A.U.mix.slot;
    const activeSlot = typeof selSlot === 'number' && wing?.labs?.some(q => q.slot === selSlot) ? selSlot : (wing?.active?.slot ?? -1);
    if (lastStrips === strips && lastPan === locked.panX && lastSlot === activeSlot) {
      scribbleBar.hidden = false;
      return;
    }
    lastStrips = strips;
    lastPan = locked.panX;
    lastSlot = activeSlot;
    /** @type {{x:number,label:string,aria:string,master:boolean,slot?:number,select?:()=>void}[]} */
    const items = [];
    for (const st of strips) {
      const { t: ti, g } = st.at;
      const num = g != null ? 'B' + (g + 1) : String(ti + 1).padStart(2, '0');
      const nm = g != null ? (M.song.buses?.[g]?.name || '') : (M.song.tracks?.[ti]?.name || '');
      items.push({ x: st.x, label: nm ? num + ' ' + nm.slice(0, 8) : num, aria: nm ? num + ' ' + nm : num, master: false,
        select: () => {
          if (g!=null) run('bus.select',{g});
          else run('track.select',{t:ti});
        } });
    }
    items.push({ x: 0, label: msg('room-scribble-master'), aria: msg('room-scribble-master'),
      master:true, select:()=>{ A.U.mix.sel={g:-1}; A.U.mix.slot=0; } });
    if (wing) {
      items.push({x:wing.field,label:msg('hud-patch'),aria:msg('hud-patch-field'),master:false});
      for (const q of wing.labs) {
        const label = (q.slot+1)+' '+q.type.replace(/LAB$/,'');
        items.push({x:wing.module,label,aria:label,master:false,slot:q.slot});
      }
    }
    items.sort((a, b) => a.x - b.x);
    const sig = items.map(q => q.x + ':' + q.label + ':' + q.aria).join('|');
    if (scribbleBar.dataset.sig !== sig) {
      scribbleBar.dataset.sig = sig;
      scribbleBar.replaceChildren(...items.map(it => h('button', {
        type: 'button',
        class: 'rh-scribble-tab' + (it.master ? ' is-master' : ''),
        'data-x': String(it.x),
        'data-slot': String(it.slot ?? -1),
        'aria-label': it.aria,
        onclick: () => {
          if (scribbleDrag?.moved || !locked) return;
          it.select?.();
          if (it.slot!=null) A.U.mix.slot=it.slot;
          panLockedTo(it.x, 0);
        },
      }, it.label)));
    }
    scribbleBar.hidden = false;
    const halfView = (locked.viewW || 14) * 0.55;
    /** @type {HTMLElement | null} */
    let scrollTarget = null;
    for (const btn of scribbleBar.children) {
      const bx = Number(btn.getAttribute('data-x'));
      const slot = Number(btn.getAttribute('data-slot'));
      const inView = Math.abs(bx - locked.panX) <= halfView &&
        (slot<0 || slot===activeSlot);
      btn.setAttribute('aria-pressed', String(inView));
      if (inView && btn instanceof HTMLElement && (bx===locked.panX || slot===activeSlot && activeSlot>=0))
        scrollTarget = btn;
    }
    if (scrollTarget)
      scribbleBar.scrollLeft = scrollTarget.offsetLeft-(scribbleBar.clientWidth-scrollTarget.offsetWidth)/2;
  };
  /** @param {number} nx @param {number} ny */
  const panLockedTo = (nx, ny) => {
    if (!locked || !room || !stand) return;
    const res = stand.lockFrame(locked.slot, nx, ny, false);
    if (!res) return;
    locked.panX = res.panX; locked.panY = res.panY;
    locked.maxPanX = res.maxPanX; locked.maxPanY = res.maxPanY;
    locked.viewW = res.viewW; locked.viewH = res.viewH;
    locked.totalW = res.totalW; locked.totalH = res.totalH;
    if (A.roomUi?.lock) A.roomUi.lock.pan = res.panX;
    syncScribble();
    soon();
  };
  /** @param {number} dxCm @param {number} dyCm */
  const panLockedBy = (dxCm, dyCm) => {
    if (!locked || (locked.maxPanX <= 0.5 && locked.maxPanY <= 0.5)) return;
    const nx = clamp(locked.panX + dxCm, -locked.maxPanX, locked.maxPanX);
    const ny = clamp(locked.panY + dyCm, -locked.maxPanY, locked.maxPanY);
    if (Math.abs(nx - locked.panX) < 1e-4 && Math.abs(ny - locked.panY) < 1e-4) return;
    panLockedTo(nx, ny);
  };
  const syncLockUi = () => {
    const s = table();
    if (locked) {
      const t = s && T.at(s, locked.slot);
      if (!t) { unlockNow(false); return; }
      const title = deviceLabel(t);
      box.dataset.locked = '1';
      lockChip.hidden = true;
      lockChipSlot = -1;
      unlockBtn.hidden = false;
      namePlate(unlockBtn, unlockKey, locked.slot, title);
      syncScribble();
      return;
    }
    delete box.dataset.locked;
    unlockBtn.hidden = true;
    scribbleBar.hidden = true;
    if (!room || !stand || !s || hud?.isModal?.() || hud?.openPlates?.().length) {
      lockChip.hidden = true;
      lockChipSlot = -1;
      return;
    }
    const overId = room.state.over || '';
    const pickId = (overId[0] === 'g' ? overId : '') || (sel[0] === 'g' ? sel : '');
    const sl = pickId ? +pickId.slice(1) : -1;
    const t = sl >= 0 ? T.at(s, sl) : null;
    if (!t || !stand.offersLock(sl)) {
      lockChip.hidden = true;
      lockChipSlot = -1;
      return;
    }
    const m = room.middle('g' + sl);
    const z = T.sizeOf(t);
    const [fx, fy, fw] = m ? room.at([m[0], 0, m[2]]) : [0, 0, -1];
    // Project the thing's 3D bounding box so the lock chip always sits UNDER the feet or BESIDE it,
    // never covering a singer's face or the playing surface.
    let minSx = Infinity, maxSx = -Infinity, minSy = Infinity, maxSy = -Infinity, anyInFront = false;
    if (m && z) {
      const rad = (t.turn || 0) * Math.PI / 180, ca = Math.cos(rad), sa = Math.sin(rad);
      const hx = (z[0] || 40) * 0.5, hz = (z[1] || 40) * 0.5, hh = z[2] || 90;
      for (const ix of [-1, 1]) for (const iz of [-1, 1]) for (const iy of [0, hh]) {
        const wx = m[0] + ix * hx * ca - iz * hz * sa;
        const wz = m[2] + ix * hx * sa + iz * hz * ca;
        const [px, py, pw] = room.at([wx, iy, wz]);
        if (pw >= 0.5) {
          anyInFront = true;
          if (px < minSx) minSx = px;
          if (px > maxSx) maxSx = px;
          if (py < minSy) minSy = py;
          if (py > maxSy) maxSy = py;
        }
      }
    }
    const W = room.state.w, H = room.state.h;
    if (!anyInFront || maxSx < -40 || minSx > W + 40 || maxSy < -20 || minSy > H + 20) {
      lockChip.hidden = true;
      lockChipSlot = -1;
      return;
    }
    const title = deviceLabel(t);
    lockChipSlot = sl;
    namePlate(lockChip, lockBtn, sl, title);
    lockChip.hidden = false;
    const cw = lockChip.offsetWidth || 120;
    const ch = lockChip.offsetHeight || 44;
    const footX = fw >= 0.5 ? fx : (minSx + maxSx) * 0.5;
    const footY = Math.max(fw >= 0.5 ? fy : -Infinity, maxSy);
    const botPad = W < 700 ? 128 : 68;
    let cx, cy;
    // 1. Prefer directly under the feet / base of the thing
    if (footY + 10 + ch <= H - botPad) {
      cx = clamp(footX - cw * 0.5, 12, Math.max(12, W - cw - 12));
      cy = Math.max(60, footY + 10);
    } else {
      // 2. Otherwise sit beside the lower silhouette (never over a singer's face or keys)
      const rightSpace = W - 12 - (maxSx + 12);
      const leftSpace = minSx - 24;
      const lowerY = clamp(minSy + (maxSy - minSy) * 0.72 - ch * 0.5, 64, Math.max(64, H - ch - botPad));
      if (rightSpace >= cw && rightSpace >= leftSpace) {
        cx = maxSx + 12;
        cy = lowerY;
      } else if (leftSpace >= cw) {
        cx = minSx - cw - 12;
        cy = lowerY;
      } else {
        // 3. Very close up filling screen width: tuck cleanly above bottom chrome, away from face/controls
        cx = clamp(footX - cw * 0.5, 12, Math.max(12, W - cw - 12));
        cy = Math.max(64, H - ch - botPad);
      }
    }
    lockChip.style.transform = `translate(${Math.round(cx)}px, ${Math.round(cy)}px)`;
  };
  const unlockNow = (restoreView = true) => {
    if (!locked) return;
    cancelNavigation();
    const prev = locked.savedView;
    locked = null;
    clearTimeout(lingers); long.hidden = true;
    nearTo = -1; inner = [];
    desk?.focus.clear();
    room?.setFocus?.('', false);
    if (A.roomUi) A.roomUi.lock = { on: false, slot: null, pan: 0 };
    if (restoreView && prev && room) room.setView?.(prev, false);
    say(msg('room-unlocked-status'));
    syncLockUi();
    soon();
  };
  /** @param {{ on?: boolean; slot?: number | null; pan?: number } | null | undefined} goal */
  const applyLock = goal => {
    if (!room || !stand || !goal) return;
    if (!goal.on || goal.slot == null) { unlockNow(true); return; }
    const s = table();
    if (s && M.song !== was) follow();
    const t = s && T.at(s, goal.slot);
    if (!t || !stand.canLock(t.slot)) return;
    hud?.closeRing?.();
    hud?.setPan?.(false);
    clearTimeout(lingers); long.hidden = true;
    desk?.focus.clear();
    const savedView = locked ? locked.savedView : { ...(room.state.goal || room.state.view) };
    choose('g' + t.slot, true);
    handTo(t.slot);
    // On a phone locking into a wide console, begin at Strip 01 so live strips fill the screen immediately.
    let initPan = goal.pan || 0;
    if (goal.pan == null && t.kind === 'desk' && room.state.w < 700) {
      const keep = desk?.entryOf(t, room);
      const firstX = keep?.panel?.strips?.[0]?.x ?? desk?.panel?.(M.song)?.strips?.[0]?.x;
      if (typeof firstX === 'number' && Number.isFinite(firstX)) initPan = firstX + 4;
    }
    const res = stand.lockFrame(t.slot, initPan, 0, false);
    if (!res) return;
    cancelNavigation();
    locked = { ...res, savedView };
    nearTo = t.slot; inner = [null]; nearAt = sized();
    nearD = room.state.goal?.d || room.state.view.d;
    say(msg('room-locked-status', { name: deviceLabel(t) }));
    syncLockUi();
    soon();
  };

  const whole = () => { if (locked) unlockNow(false); desk?.focus.clear(); kept(); leaveClose(); room?.overview(); soon(); };
  const zoom = (/** @type {number} */ by) => {
    if (!room || locked) return;
    opens = false;
    room.zoom(room.state.w / 2, room.state.h / 2, by);
    canvas.focus({ preventScroll: true });
  };
  const goTo = (/** @type {string} */ id) => {
    if (!room || !stand || !id || id[0] === 's') return;
    if (id[0] === 'g' && stand.hasNear(+id.slice(1))) { kept(); nearer(+id.slice(1)); return; }
    kept();
    if (parts?.mine(id)) { room.go([parts.at(id)]); return; }
    const t = taped();
    room.go(t && id === 'g' + t.slot ? [id, ...t.tape.things.map((_, i) => 't' + i), ...t.tape.heads.map((_, i) => 'h' + i)] : [id]);
  };
  const back = () => {
    if (locked) return;
    if (nearTo >= 0) { outer(); return; }
    const v = trail.pop();
    if (v && room) { room.state.follow = false; room.state.quick = false; room.state.goal = v; }
    else room?.all(true);
  };
  /** @param {{ at?: string, slot?: number | null } | null | undefined} goal */
  const flyLook = goal => {
    if (!room || !stand || !goal) return;
    const s = table();
    if (goal.at === 'all') { whole(); return; }
    if (goal.at === 'back') { back(); return; }
    // Commands can arrive before the next paint has installed the new guests.
    if (s && M.song !== was) follow();
    opens = false;
    const sl = goal.slot ?? slot();
    const t = s && sl >= 0 ? T.at(s, sl) : null;
    if (t && (goal.at === 'keys' || goal.at === 'pedals')) {
      const l = stand.look(t.kind);
      if (l?.close) {
        kept();
        choose('g' + t.slot, true);
        if (T.playable(t.kind)) run('room.choose', { slot: t.slot });
        nearTo = t.slot; inner = [null]; nearAt = sized();
        if (goal.at === 'pedals') stand.close(t.slot, 'pedals', 0, 36);
        else {
          // On a 390 px phone, 34 cm frames ~2 full octaves (~27 px/white key) so both hands play comfortably.
          const span = room.state.w < 500 ? 34 : Math.min(124, room.state.w / 43 * (l.wide || 2.35));
          stand.close(t.slot, 'keys', 0, span);
        }
        nearD = room.state.goal?.d || 80;
        soon();
        return;
      }
    }
    if (t) goTo('g' + t.slot);
  };

  // ---- 3D HUD (heads-up top line, flight case, action ring, Adjust plates)
  const startsHere = () => host?.roomStarts?.().map(e => ({ id: e.table, name: e.name, folder: e.src.folder, path: e.src.path })) || T.START;
  /** @param {number} sl @returns {TableWornInfo | null} */
  const worn = sl => {
    const n = /** @type {TableStatus | null | undefined} */ (M.status?.tabletop), more = T.more(n, sl), t = T.at(table(), sl), k = t ? T.kind(t.kind) : null;
    return more || (n?.things?.[sl] && (!k?.lays || k.wear))
      ? { told: n?.things?.[sl]?.slice(3) || [], more: more || [] } : T.asWorn(t);
  };
  const hud = room && stand && root.S88RoomHud ? root.S88RoomHud.make({
    patch: (/** @type {number} */ sl) => cables?.start(sl, 'note'),
    room, stand, stage: box, host, run, table, T, C, A, say, startsHere, worn,
    /** the bar and the beat that are heard, as the song's own counter counts them */
    where: () => { const atPos = M.heardSteps ? M.heardSteps() : 0, { bar = 16, beat = 4 } = root.S88Piece?.metre?.(M.song) || {}; return `${Math.floor(atPos / bar) + 1}.${Math.floor(atPos % bar / beat) + 1}`; },
    onBack: back,
    onControl(/** @type {number} */ sl, /** @type {RoomHudControl} */ q, /** @type {number | undefined} */ delta) {
      /** @type {TableVec2} */
      const xy = [room.state.w / 2, room.state.h / 2 + 20];
      if (delta == null) {
        moduleAt(sl, q, true);
        says(xy, (q.label || '') + ' ' + root.S88RoomHand.shown(q));
        hands_?.linger();
      } else panels?.adjust(q, delta, xy);
    },
    onLook: flyLook, onLock: applyLock, zoom,
    onModal: (/** @type {boolean} */ modal) => tray?.paint(table(), modal),
    isNear: () => nearTo >= 0 || Boolean(locked),
    isPlaying: () => Boolean(A.playing?.() || host?.playing?.()),
    isRecording: () => A.tapeNow()?.state === 'REC' || Boolean(host?.recording?.()),
    selected: () => Boolean(sel),
    deselect: () => choose('', true),
  }) : null;
  if (stand && hud) stand.lift(sl => hud.liftOf(sl));
  const session = root.S88RoomSession ? root.S88RoomSession.make({
    stage: box, run, host,
    onFocusSlot: (/** @type {number} */ sl) => { choose('g' + sl); flyLook({ slot: sl }); },
    chosenSlot: () => chosen()?.slot ?? -1,
  }) : null;

  // ---- Live note playing on instruments directly in the room (finger, keyboard & screen readers)
  /** @type {Map<number, { t: number, slot: number, n: number, count: number }>} */
  const down = new Map();
  /** @type {Map<string, { note: number, slot: number }>} */
  const keyDown = new Map();
  let keyOct = 0, lastPlayedSlot = -1;
  /** @param {number} n @param {boolean} on @param {unknown} [slotOverride] @param {number} [how] */
  const press = (n, on, slotOverride, how = 104) => {
    const targetSlot = typeof slotOverride === 'number' ? slotOverride : (chosen()?.slot ?? (nearTo >= 0 ? nearTo : (lastPlayedSlot >= 0 ? lastPlayedSlot : (table()?.chosen ?? -1))));
    const id = targetSlot * 128 + n, prev = down.get(id);
    if (on) {
      if (prev) { ++prev.count; return; }
      const own = track(), t = own < 0 ? own : crew.hand(targetSlot, own);
      if (t < 0) return;
      if (targetSlot >= 0) lastPlayedSlot = targetSlot;
      if (M.start) M.start();
      M.liveNoteOn(t, n, how);
      last = '';
      down.set(id, { t, slot: targetSlot, n, count: 1 });
      stand?.liveNote?.(targetSlot, n, true);
    } else if (prev && --prev.count === 0) {
      M.liveNoteOff(prev.t, n);
      last = '';
      down.delete(id);
      stand?.liveNote?.(prev.slot, n, false);
    }
  };
  const releaseKeys = () => {
    for (const key of down.values()) { key.count = 1; press(key.n, false, key.slot); stand?.userTouch?.(key.slot, false); }
    keyDown.clear();
  };
  const playTarget = () => {
    const s = table(); if (!s || !stand) return null;
    for (const sl of [nearTo, chosen()?.slot, lastPlayedSlot, s.chosen]) {
      if (sl == null || sl < 0) continue;
      const t = T.at(s, sl), l = t && stand.look(t.kind);
      if (t && (l?.play || l?.touch)) return { t, l };
    }
    return null;
  };
  /** @type {Record<string, number>} */
  const KEY_SEMI = { a: 0, w: 1, s: 2, e: 3, d: 4, f: 5, t: 6, g: 7, y: 8, h: 9, u: 10, j: 11, k: 12, o: 13, l: 14, p: 15, z: -12, x: -10, c: -8, v: -7, n: -5 };

  // ---- Physics shove & throw belt & instrument hands
  /** @type {TableHandGrip | null} */
  let grip = null;
  let held = '', written = 0, handsAsked = false;
  const Hands = root.S88TableHands, solids = () => T.loop(M.song);
  const write = () => { if (!grip) return; const p = grip.places(); if (p.things.length || p.mics.length) run('room.place', { ...p, held: !!(hand && hand.gripped) }, held); grip.song = M.song; written = performance.now(); };
  const drop = () => { if (!grip) return; const g = grip; grip = null; stand?.grip(null); g.end(); };
  const settle = () => { if (!grip) return; if (M.song !== grip.song) { drop(); return; } grip.let_go(); for (let i = 0; i < 300 && grip.step(1 / 120); ++i); write(); drop(); soon(); };
  const hold = (/** @type {string} */ id, /** @type {string} */ name_) => { settle(); const s = table(); if (!s) return false; grip = Hands.make(T, s, solids(), id); held = name_; if (grip) { grip.song = M.song; stand?.grip(grip); } return !!grip; };
  const shove = (/** @type {number} */ dt) => {
    if (!grip) return;
    if (M.song !== grip.song) { drop(); soon(); return; }
    const more = grip.step(dt), free = !hand || !hand.gripped;
    if (!more && free) { write(); drop(); soon(); return; }
    if (more && performance.now() - written > 60) write();
  };
  /** @param {string} id @param {number} x @param {number} y @param {number | null} turn @param {string} name_ */
  const stepMove = (id, x, y, turn, name_) => {
    settle();
    const s = table();
    const p = s && Hands.ready() ? Hands.push(T, s, solids(), id, x, y, turn) : null;
    if (p) return run('room.place', { ...p }, name_);
    return id[0] === 'm' ? run('room.mic', { k: +id.slice(1), x, y }, name_)
      : turn != null ? run('room.turn', { slot: +id.slice(1), value: turn }, name_)
      : run('room.move', { slot: +id.slice(1), x, y }, name_);
  };

  /** @type {Map<number, TableVec2>} */
  const fingers = new Map();
  /** @type {PageHandGesture | null} */
  let hand = null;
  let tapped = 0, tappedPick = '';
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let lingers;
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let holdAdd;
  const clearHoldAdd = () => { clearTimeout(holdAdd); holdAdd = undefined; };
  // A camera drag belongs to the view in which it began. A lost capture
  // need not send a pointerup here, so discard its fingers as well.
  const cancelNavigation = () => {
    clearHoldAdd();
    if (hand && !['pan', 'view', 'pinch', 'lock-pan', 'lock-scribble', 'lock-hold'].includes(hand.what)) return;
    fingers.clear();
    hand = null;
    canvas.style.cursor = '';
  };
  const says = (/** @type {TableVec2} */ xy, /** @type {string} */ text) => {
    long.hidden = false;
    if (long.textContent !== text) { long.textContent = text; hud?.announce(text); }
    const w = long.offsetWidth;
    long.style.transform = `translate(${clamp(xy[0] - w / 2, 8, Math.max(8, canvas.clientWidth - w - 8))}px, ${xy[1] > 110 ? xy[1] - 78 : xy[1] + 44}px)`;
  };
  const wheels = (/** @type {TableState} */ s) => s.things.filter(t => T.kind(t.kind).pins);
  const pegAt = (/** @type {TableThing} */ t, /** @type {number} */ i) => t.pins.filter(q => Math.floor(q[0] + 0.5) % T.steps(t) === i).sort((a, b) => b[1] - a[1])[0];
  const noted = (/** @type {TableThing} */ t, /** @type {number} */ high) => { const n = T.noteAt(t, high, M.song); return n == null ? null : M.noteName(n); };
  /** @param {number} sl @param {number} i @param {TablePin | undefined} q @param {number | undefined} high @param {string | undefined} merge */
  const toggle = (sl, i, q, high, merge) => {
    const t = T.at(table(), sl);
    if (!t) return;
    if (q && (high == null || noted(t, q[1]) === noted(t, high))) run('room.unpin', { slot: sl, step: q[0] }, merge);
    else run('room.pin', { slot: sl, step: q ? q[0] : i, high: high ?? (noted(t, 50) ? t.pins.reduce((b, p) => (Math.abs(p[0] - i) < Math.abs(b[0] - i) ? p : b), /** @type {TablePin} */ ([99, 50]))[1] : i % 4 ? 66 : 84) }, merge);
  };
  /** @param {StandHoleInfo} o @param {TableVec2} xy */
  const cell = (o, xy) => { let best = { d: 1e9, step: 0, high: 0 }; if (!room) return best; for (let i = 0; i < o.n; ++i) for (const high of o.tracks) { const p = room.at(o.spot(i, high)), d = Math.hypot(p[0] - xy[0], p[1] - xy[1]); if (d < best.d) best = { d, step: i, high }; } return best; };
  /** @param {TableThing} x @param {TableVec2} xy @param {TableVec2 | null} f @param {string} id @param {boolean} touch @returns {{ d: number, hand: PageHandGesture } | null} */
  const holeOf = (x, xy, f, id, touch) => {
    if (!room || !stand) return null;
    const o = stand.holes(x.slot), pick = 'g' + x.slot; if (!o) return null;
    if (o.tracks.length) {
      const tr0 = o.tracks[0] ?? 0;
      const near = cell(o, xy), z = o.tracks.length > 1 ? Math.abs(room.at(o.spot(0, tr0))[0] - room.at(o.spot(o.n / 2, tr0))[0]) / o.n : 0;
      return near.d < Math.max(touch ? 16 : 9, z) && z > (touch ? 9 : 5) ? { d: near.d, hand: { what: 'pin', pick, slot: x.slot, step: near.step, high: near.high, q: pegAt(x, near.step), id, from: xy } } : null;
    }
    const l = o.at.map(p => room.at(p)), near = l.map((p, i) => /** @type {[number, number]} */ ([Math.hypot(p[0] - xy[0], p[1] - xy[1]), i])).sort((a, b) => a[0] - b[0]);
    const n0 = near[0]; if (!n0) return null;
    const j = n0[1], lj = l[j], next = l[(j + 1) % o.n]; if (!lj || !next) return null;
    const gap = Math.hypot(next[0] - lj[0], next[1] - lj[1]);
    if (!(gap > (touch ? 17 : 9) && n0[0] < Math.max(touch ? 20 : 11, gap * 0.6))) return null;
    const q = pegAt(x, j), t = room.at(o.spot(j + 0.4)), w = Math.hypot(t[0] - lj[0], t[1] - lj[1]) || 1;
    return { d: n0[0], hand: { what: 'peg', pick, slot: x.slot, step: j, q, id, from: xy, along: [(t[0] - lj[0]) / w, (t[1] - lj[1]) / w], a: f ? Math.atan2(f[1] - o.y, f[0] - o.x) : 0 } };
  };
  const soon = () => { if (frameAsked) return; frameAsked = root.requestAnimationFrame(() => { frameAsked = 0; if (live) { if (P.dragging || grip) follow(); else paint(); } }); };
  /** @type {TableGripController | null} */
  let grips = null;
  /** @type {(TableHandsContext & { quietClose?: () => void; hasGrip?: (xy: TableVec2) => boolean }) | null} */
  const hands_ = room && stand ? {
    run, say, keep: () => {}, worn, says, stand, room, table, choose: id => choose(id, true), press,
    takes: sl => take(sl), quietClose: () => hud?.closeRing?.(), hasGrip: (/** @type {TableVec2} */ xy) => Boolean(grips?.over(xy)), kept: () => kept(), deeper, mine: sl => !hud || nearTo === sl || sel === 'g' + sl,
    chosen: sl => { choose('g' + sl); hud?.openRing(sl); }, twice: sl => { if (nearTo !== sl && stand.hasNear(sl)) goTo('g' + sl); },
    // A monitoring or selection button can change a lamp without editing the song.
    paint: () => { last = ''; soon(); }, hush: () => { long.hidden = true; },
    linger: () => { clearTimeout(lingers); lingers = setTimeout(() => { if (!hand) long.hidden = true; }, 1800); },
  } : null;
  const piano = hands_ ? root.S88TablePiano.make(hands_) : null;
  grips = hands_ ? root.S88TableGrip.make(hands_) : null;
  const cables = hands_ && root.S88RoomCables ? root.S88RoomCables.make({ ...hands_, reveal: () => { if (nearTo < 0 || locked) return false; outer(); return true; } }) : null;
  const panels = hands_ ? root.S88RoomHand.make({ ...hands_,
    approach(/** @type {number} */ sl, /** @type {unknown} */ module) {
      hud?.closeRing();
      if (module) moduleAt(sl, module);
      else nearer(sl, true);
    },
  }) : null;
  /** @type {TableHandSubController[]} */
  const held_ = [];
  if (cables) held_.push(cables);
  if (panels) held_.push(panels);
  if (piano) held_.push(piano);
  if (grips) held_.push(grips);
  const tray = room ? root.S88TableThrow.make({ run, room, table, says, stage: box, chosen: () => chosen()?.slot, paint: soon, hush: () => { long.hidden = true; } }) : null;
  if (tray) box.append(tray.box);
  // Tape controls are local to the selected reel or head. Keep the room
  // canvas live behind them. Close the sheet to reach the floor again.
  /** @type {TablePanelBtnFn} */
  const tapeButton=(label,sign,go,o={})=>h('button',{type:'button',class:'pl-b '+(o.cls||''),
    title:o.tip,disabled:o.off,'data-k':'tape.'+o.k,'aria-label':o.name||label,
    'aria-pressed':o.on==null?null:String(!!o.on),onclick:(/** @type {MouseEvent} */ e)=>{ if (e.currentTarget instanceof HTMLElement) go(e.currentTarget); }},label,sign&&P.icon(sign,16));
  /** @type {TablePanelSetFn} */
  const tapeSection=(label,...items)=>h('section',{},h('h3',{},label),...items.filter(Boolean));
  const sheet=h('div',{class:'rh-tape-panel pl',hidden:true});
  const tapeToggle=h('button',{type:'button',class:'rh-tape-open',hidden:true,
    onclick:()=>{sheet.hidden=!sheet.hidden;tapeView();}},msg('room-kind-tape'));
  box.append(tapeToggle,sheet);
  /** @type {{media:number, job:ReturnType<typeof root.S88WaveView.overview>} | undefined} */
  let overview;
  /** @type {unknown[] | undefined} */
  let seenTape;
  function tapeView() {
    const on=taped(), id=parts.mine(sel)?sel:'';
    tapeToggle.hidden=!on;
    if(!on) sheet.hidden=true;
    tapeToggle.setAttribute('aria-expanded',String(!sheet.hidden));
    if(!on || sheet.hidden) {seenTape=undefined;return;}
    const key=[id,parts.stamp(),M.song.tapeTable];
    if(seenTape&&key.every((x,i)=>x===seenTape?.[i])) return;
    seenTape=key;
    const buttons=h('div',{class:'rh-tape-actions'},
      tapeButton('Loop',null,()=>choose('g'+on.slot),{k:'loop'}),
      tapeButton('Add','plus',el=>P.menu(el,parts.shelf(),{label:msg('hud-add-to-tape')}),{k:'add'}));
    const at=sheet.scrollTop;
    sheet.replaceChildren(buttons,...parts.sets(id));
    sheet.scrollTop=at;
    const media=M.song.tapeTable?.tape?.media, info=M.takes?.find(t=>t.id===media);
    if(!media || !info?.frames || !root.S88WaveView) return;
    const wave=document.createElement('canvas');
    wave.width=700; wave.height=128; wave.setAttribute('aria-label',msg('hud-stereo-tape')); wave.setAttribute('role','img');
    buttons.after(wave);
    if(overview?.media!==media) overview={media,job:root.S88WaveView.overview(info.frames,
      (a,b)=>M.call('audioPcm',media,a,b),()=>live&&M.song.tapeTable?.tape?.media===media)};
    overview.job.then(view=>{
      const ctx=wave.getContext('2d');
      if(wave.isConnected && ctx) view?.draw(ctx,{first:0,last:info.frames,reverse:false,ink:'#16806a'},700,128);
    }).catch(()=>{wave.remove();overview=undefined;});
  }
  parts = root.S88TableTape.make({ run, btn:tapeButton, set:tapeSection, say, says, room, table, taped, choose: id => choose(id), sel: () => sel, paint: soon, canvas, stage: box, hush: () => { long.hidden = true; } });

  /** @param {PointerEvent | WheelEvent} ev @returns {TableVec2} */
  const at = ev => { const r = canvas.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; };
  const drivesAll = (/** @type {number | undefined} */ sl) => { const s = table(), t = s && sl != null ? T.at(s, sl) : null; return !!s && !!t && !!T.kind(t.kind).gear?.drives && Object.values(T.trains(s)).filter(q => q.root === sl).length > 1; };

  /** @param {PointerEvent} ev */
  const begin = ev => {
    if (!room || !stand) return;
    clearHoldAdd();
    const xy = at(ev);
    const wasRingSlot = hud?.ringSlot?.() ?? -1;
    // (a right click never presses what is in an open ring: it asks again, at its own place)
    if (ev.button === 2 || (ev.button === 0 && ev.ctrlKey)) hud?.closeRing();
    if (hud?.onPointerDown(ev, xy)) { tapped = 0; tappedPick = ''; canvas.setPointerCapture(ev.pointerId); ev.preventDefault(); return; }
    const dismissedRingSlot = wasRingSlot >= 0 && (hud?.ringSlot?.() ?? -1) < 0 ? wasRingSlot : -1;
    const s = table();
    if (!s) return;
    canvas.focus({ preventScroll: true });
    if ((ev.button===2 || ev.ctrlKey) && panels?.begin(ev,xy,false)) return;
    // While locked in: controls take priority, two fingers pan within edges, floor tap unlocks, room never moves.
    if (locked) {
      const touch = ev.pointerType === 'touch';
      canvas.setPointerCapture(ev.pointerId);
      if (!grip && grips?.aboveKeys(xy) && grips.begin(ev, xy, fingers.size > 0)) return;
      if (!grip && held_.some(q => q.begin(ev, xy, fingers.size > 0))) return;
      fingers.set(ev.pointerId, xy);
      if (fingers.size === 2) {
        const vals = [...fingers.values()];
        if (vals[0] && vals[1]) hand = { what: 'lock-pan', was: [vals[0], vals[1]], from: xy, last: xy };
        ev.preventDefault();
        return;
      }
      if (fingers.size > 2) return;
      const onDevice = stand.sees(locked.slot, ...xy) || Boolean(panels?.hitAt?.(xy, touch)?.t?.slot === locked.slot);
      // Allow dragging horizontally directly on the 3D console's scribble strip area to move across strips
      const hitDesk = table() && T.at(table(), locked.slot);
      let onScribble = false;
      if (ev.button === 0 && hitDesk?.kind === 'desk' && locked.maxPanX > 0.5) {
        const line = stand.line(locked.slot, ...xy);
        const u = desk?.under?.(hitDesk, line, touch, room.state.unit, true, room);
        if (u && u.z > 27) onScribble = true;
      }
      hand = { what: onScribble ? 'lock-scribble' : 'lock-hold', from: xy, last: xy, onDevice, moved: false };
      ev.preventDefault();
      return;
    }
    // Camera gestures own their pointer before a key, handle or part can
    // start a note or move a body. Ordinary play still supports chords.
    const right = ev.button === 2 || (ev.button === 0 && ev.ctrlKey);
    const navigate = hud?.panning() || ev.button === 1 || right || ev.altKey || (ev.shiftKey && ev.button === 0);
    if (navigate && !grip && !hud?.isModal()) {
      ev.preventDefault();
      tapped = 0; tappedPick = ''; opens = false;
      canvas.setPointerCapture(ev.pointerId);
      fingers.set(ev.pointerId, xy);
      if (fingers.size === 2) { const vals = [...fingers.values()]; if (vals[0] && vals[1]) hand = { what: 'pinch', was: [vals[0], vals[1]] }; }
      else if (fingers.size === 1) hand = right || ev.altKey
        ? { what: 'view', menu: right, from: xy, yaw: room.state.view.yaw, pitch: room.state.view.pitch }
        : { what: 'pan', from: xy, last: xy, camera: true };
      return;
    }
    if (tray?.begin(ev, xy, canvas)) { tapped = 0; tappedPick = ''; return; }
    const touch = ev.pointerType === 'touch';
    canvas.setPointerCapture(ev.pointerId);
    if (!grip && grips?.aboveKeys(xy) && grips.begin(ev, xy, fingers.size > 0)) return;
    if (!grip && held_.some(q => !cables?.watching(ev.pointerId) && q.begin(ev, xy, fingers.size > 0))) return;
    fingers.set(ev.pointerId, xy);
    if (fingers.size === 2) { if (hand?.part && hand.id) parts.end(hand.part, ev, hand.id); if (hand && hand.moved) let_go(); const vals = [...fingers.values()]; if (vals[0] && vals[1]) hand = { what: 'pinch', was: [vals[0], vals[1]] }; return; }
    if (cables?.watching(ev.pointerId) && ev.button === 0) {
      hand = { what: 'pan', from: xy, last: xy };
      return;
    }
    if (ev.button === 2 || ev.altKey) { hand = { what: 'view', from: xy, yaw: room.state.view.yaw, pitch: room.state.view.pitch }; return; }

    const past = nearTo >= 0 && !stand.sees(nearTo, xy[0], xy[1]), near_ = room.pick(xy[0], xy[1], touch ? 22 : 10);
    const got = past && near_?.id === 'g' + nearTo ? null : near_, id = 'tb' + (++drags);
    hand = { what: 'pan', from: xy, last: xy, id };
    const gotThing = got?.id[0] === 'g' ? T.at(s, +got.id.slice(1)) : null;
    if (!got || (gotThing && T.kind(gotThing.kind).gear)) {
      const f = room.floor(xy[0], xy[1]);
      const candidates = wheels(s).map(x => holeOf(x, xy, f, id, touch)).filter(/** @returns {q is { d: number, hand: PageHandGesture }} */ q => Boolean(q && (!got || q.hand.pick === got.id || q.d < (touch ? 9 : 5)))).sort((a, b) => a.d - b.d);
      const best = candidates[0];
      if (best) { hand = best.hand; ev.preventDefault(); return; }
    }
    const part = !got || parts.mine(got.id) || parts.mine(sel) ? (stand.near(xy[0], xy[1], touch ? 22 : 12) >= 0 && !got ? null : parts.begin(xy, touch, got)) : null;
    if (part) { hand = { what: 'part', from: xy, id, pick: part.pick, part }; ev.preventDefault(); return; }
    if (got) {
      const k = +got.id.slice(1), f = room.floor(xy[0], xy[1]);
      const isThing = got.id[0] === 'g', thingAt = isThing ? T.at(s, k) : null, micAt = !isThing ? s.mics[k] : null;
      if (isThing && !thingAt) return;
      if (!isThing && !micAt) return;
      const foot = room.at(thingAt ? [thingAt.x, 0, thingAt.y] : [micAt ? micAt[0] : 0, 0, micAt ? micAt[1] : 0]);
      const up = room.middle(got.id) || [0, 0, 0, 0], head = room.at([up[0], up[1] * 1.8, up[2]]);
      const high = (foot[1] - xy[1]) / Math.max(20, foot[1] - head[1]);
      const xPos = thingAt ? thingAt.x : (micAt ? micAt[0] : 0), yPos = thingAt ? thingAt.y : (micAt ? micAt[1] : 0);
      const kind = thingAt ? T.kind(thingAt.kind) : null;
      const flat = !!(f && thingAt && kind?.gear && room.state.view.pitch > 0.6 && Math.hypot(f[0] - xPos, f[1] - yPos) > T.rim(thingAt) * 0.6 && Math.hypot(f[0] - xPos, f[1] - yPos) < T.rim(thingAt) + 1);
      const hs = kind ? kind.handles : [];
      hand = { what: !flat && !(thingAt && (kind?.lays || kind?.strings)) && high > 0.34 && (hs.length || got.id[0] === 'm') ? 'play' : 'move', pick: got.id, k, id, from: xy, dx: f ? xPos - f[0] : 0, dy: f ? yPos - f[1] : 0, ...(thingAt ? { slot: thingAt.slot } : {}), handles: hs, z: micAt ? micAt[2] : 0, by: micAt ? head[2] / room.state.unit : 1, goNear: dismissedRingSlot >= 0 && got.id === 'g' + dismissedRingSlot && stand.hasNear(dismissedRingSlot) };
      ev.preventDefault(); return;
    }
    const i = stand.near(xy[0], xy[1], touch ? 22 : 12);
    const str = i >= 0 ? s.strings[i] : undefined;
    if (i >= 0 && str) { hand = { what: 'level', pick: 's' + i, i, id, from: xy, value: str[4] }; return; }
    // A long hold on empty floor brings up Add at that spot (touch equivalent of right-click).
    if (touch && ev.isPrimary !== false && fingers.size === 1 && room.floor(...xy)) {
      const holdId = ev.pointerId;
      holdAdd = setTimeout(() => {
        holdAdd = undefined;
        if (!live || locked || hand?.id !== id || hand.what !== 'pan' || hand.moved || fingers.size !== 1 || !fingers.has(holdId)) return;
        hand = null;
        tapped = 0; tappedPick = '';
        hud?.addAt(xy);
      }, 700);
    }
  };

  /** @param {PointerEvent} ev */
  const move = ev => {
    if (!room || !stand) return;
    const xy = at(ev);
    if (hud?.onPointerMove(ev, xy)) return;
    const s = table();
    if (!s || tray?.move(ev)) return;
    if (held_.some(q => q.move(ev, xy))) return;
    if (!fingers.has(ev.pointerId)) {
      const got = room.pick(xy[0], xy[1], 10);
      room.hover(got && got.id !== parts.at(sel) ? got.id : '');
      canvas.style.cursor = held_.some(q => q.over(xy)) ? 'pointer' : got || stand.near(xy[0], xy[1], 10) >= 0 ? 'grab' : '';
      return;
    }
    fingers.set(ev.pointerId, xy);
    if (!hand) return;
    const far = hand.from ? Math.hypot(xy[0] - hand.from[0], xy[1] - hand.from[1]) : 9;
    if (far >= 4) clearHoldAdd();
    if (hand.what === 'lock-pan') {
      if (fingers.size < 2 || !hand.was) return;
      const vals = [...fingers.values()], a = vals[0], b = vals[1], [c, d] = hand.was;
      if (!a || !b) return;
      const mid0x = (c[0] + d[0]) / 2, mid0y = (c[1] + d[1]) / 2, mid1x = (a[0] + b[0]) / 2, mid1y = (a[1] + b[1]) / 2;
      hand.was = [a, b];
      hand.moved = true;
      const cmPerPx = (locked?.viewW || 40) / Math.max(200, room.state.w);
      panLockedBy((mid0x - mid1x) * cmPerPx, (mid1y - mid0y) * cmPerPx);
      return;
    }
    if (hand.what === 'lock-scribble') {
      if (far > 5) hand.moved = true;
      const cmPerPx = (locked?.viewW || 14) / Math.max(200, room.state.w);
      if (hand.last) panLockedBy((hand.last[0] - xy[0]) * cmPerPx, 0);
      hand.last = xy;
      return;
    }
    if (hand.what === 'lock-hold') {
      if (far > 8) hand.moved = true;
      return;
    }
    if (hand.what === 'pinch') {
      if (fingers.size < 2 || !hand.was) return;
      const vals = [...fingers.values()], a = vals[0], b = vals[1], [c, d] = hand.was;
      if (!a || !b) return;
      const mid = (/** @type {TableVec2} */ p, /** @type {TableVec2} */ q) => /** @type {TableVec2} */ ([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]);
      const l0 = Math.max(12, Math.hypot(c[0] - d[0], c[1] - d[1])), l1 = Math.max(12, Math.hypot(a[0] - b[0], a[1] - b[1])), m = mid(a, b);
      let w = Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.atan2(d[1] - c[1], d[0] - c[0]); w -= Math.round(w / 6.2832) * 6.2832;
      hand.was = [a, b]; room.pan(mid(c, d), m); room.pinch(m[0], m[1], l1 / l0, l0 > 60 ? w : 0); return;
    }
    if (hand.menu && far < 5) return; // (a right click trembles)
    if (hand.what === 'view' && hand.from) { hand.menu = false; room.turn((hand.yaw ?? 0) - (xy[0] - hand.from[0]) * 0.006, (hand.pitch ?? 0) + (xy[1] - hand.from[1]) * 0.005); return; }
    if (!hand.moved && far < 5) return;
    if (!hand.moved) {
      hand.moved = true;
      hud?.closeRing();
      if (hand.pick) choose(hand.pick, true, hand.id);
      if (hand.what === 'move' && drivesAll(hand.slot)) hand.what = 'shift';
      if (hand.what !== 'pan') { P.dragging = true; room.held(true); }
      if ((hand.what === 'move' || hand.what === 'turn') && hand.id) hand.gripped = hold(hand.pick || 'g' + hand.slot, hand.id); else settle();
      canvas.style.cursor = hand.what === 'pan' ? 'move' : 'grabbing';
    }
    if (hand.what === 'pan' && hand.last) { room.pan(hand.last, xy); hand.last = xy; return; }
    if (hand.what === 'part' && hand.part && hand.id) { parts.move(hand.part, xy, ev, hand.id); return; }
    const f = room.floor(xy[0], xy[1]);
    if (hand.what === 'move' && hand.pick) {
      if (!f) return; const x = f[0] + (hand.dx ?? 0), y = f[1] + (hand.dy ?? 0);
      if (hand.gripped) { if (grip) grip.to(x, y); const p = grip && grip.pose(hand.pick); says(xy, p && hand.pick[0] === 'g' ? msg('tabletop-at', { x: Math.round(p.x), y: Math.round(p.y) }) : called(hand.pick)); return; }
      if (hand.pick[0] === 'g' && hand.slot != null) { run('room.move', { slot: hand.slot, x, y }, hand.id); const t = T.at(table(), hand.slot); if (t) says(xy, msg('tabletop-at', { x: Math.round(t.x), y: Math.round(t.y) })); }
      else { run('room.mic', { k: hand.k, x, y }, hand.id); says(xy, called(hand.pick)); }
      return;
    }
    if (hand.what === 'shift' && hand.slot != null) { if (!f) return; run('room.shift', { slot: hand.slot, x: f[0] + (hand.dx ?? 0), y: f[1] + (hand.dy ?? 0) }, hand.id); const t = T.at(table(), hand.slot); if (t) says(xy, msg('tabletop-at', { x: Math.round(t.x), y: Math.round(t.y) })); return; }
    if (hand.what === 'peg' && hand.slot != null && hand.from && hand.along) {
      const o = stand.holes(hand.slot), dx = xy[0] - hand.from[0], dy = xy[1] - hand.from[1]; if (!o) return;
      if (!hand.way) { hand.way = hand.q && Math.abs(dx * hand.along[0] + dy * hand.along[1]) > Math.hypot(dx, dy) * 0.72 ? 'round' : 'high'; hand.at = hand.q ? hand.q[0] : (hand.step ?? 0); hand.high = hand.q ? hand.q[1] : 60; hand.a = f ? Math.atan2(f[1] - o.y, f[0] - o.x) : (hand.a ?? 0); hand.now = hand.at; }
      if (hand.way === 'high') { const high = clamp(Math.round((hand.high ?? 60) - dy * 0.9), 5, 100); run('room.pin', { slot: hand.slot, step: hand.at, high }, hand.id); says(xy, msg('tabletop-strikes-with', { high })); return; }
      if (!f) return; let d = Math.atan2(f[1] - o.y, f[0] - o.x) - (hand.a ?? 0); d -= Math.round(d / 6.28319) * 6.28319; let to = (hand.at ?? 0) - o.sign * d * o.n / 6.28319; const near = Math.round(to); if (Math.abs(to - near) < 0.16 && !ev.shiftKey) to = near; to = Math.round((((to % o.n) + o.n) % o.n) * 100) / 100;
      if (C.when('room.slide', { slot: hand.slot, step: hand.now, to })) { run('room.slide', { slot: hand.slot, step: hand.now, to }, hand.id); hand.now = to; }
      says(xy, msg('tabletop-peg-at', { step: Math.round(((hand.now ?? 0) + 1) * 100) / 100 })); return;
    }
    if (hand.what === 'pin' && hand.slot != null) {
      const o = stand.holes(hand.slot), c = o && cell(o, xy), t = T.at(s, hand.slot); if (!c || !t) return;
      hand.now ??= hand.q ? hand.q[0] : null;
      if (hand.now == null) { if (!t.pins.some(q => Math.abs(q[0] - c.step) < 0.2)) { run('room.pin', { slot: hand.slot, step: c.step, high: c.high }, hand.id); hand.now = c.step; } }
      else if (Math.abs(hand.now - c.step) < 0.5) run('room.pin', { slot: hand.slot, step: hand.now, high: c.high }, hand.id);
      else if (C.when('room.slide', { slot: hand.slot, step: hand.now, to: c.step, high: c.high })) { run('room.slide', { slot: hand.slot, step: hand.now, to: c.step, high: c.high }, hand.id); hand.now = c.step; }
      const noteText = noted(t, c.high);
      if (noteText) says(xy, noteText); return;
    }
    if (hand.what === 'level' && hand.from) { const value = clamp((hand.value ?? 0) + (hand.from[1] - xy[1]) * 0.6, 0, 100); run('room.string', { string: hand.i, value }, hand.id); says(xy, root.S88Units.percent(value)); return; }
    if (hand.pick?.[0] === 'm' && hand.from) { const z = clamp((hand.z ?? 0) + (hand.from[1] - xy[1]) * (hand.by ?? 1), 5, 220); run('room.mic', { k: hand.k, z }, hand.id); says(xy, msg('tabletop-cm', { value: Math.round(z) })); return; }
    if (!hand.dial && hand.from && hand.handles && hand.slot != null) { const dx = Math.abs(xy[0] - hand.from[0]), dy = Math.abs(xy[1] - hand.from[1]), way = dx > dy * 1.3 ? 'across' : 'up', q = hand.handles.find(x => x[1] === way) || hand.handles[0], t = T.at(s, hand.slot); if (!q || !t) return; hand.dial = T.dial(T.kind(t.kind), q[0]); hand.way = q[1]; hand.value = T.value(t, q[0]); hand.from = xy; }
    if (!hand.dial || !hand.from) return;
    const by = (hand.way === 'across' ? xy[0] - hand.from[0] : hand.from[1] - xy[1]) * (ev.shiftKey ? 0.08 : 0.4), value = clamp((hand.value ?? 0) + by, 0, 100);
    run('room.set', { slot: hand.slot, key: hand.dial.id, value }, hand.id);
    says(xy, hand.dial.name + ' ' + T.shown(hand.dial, value));
  };

  const let_go = () => { if (grip) grip.let_go(); if (calm.matches) settle(); P.dragging = false; long.hidden = true; room?.held(false); soon(); };

  // A right click: what is under it opens its menu, and the open floor or a wall offers what can stand there.
  const listen = () => {
    run('room.menu', { open: true, section: 'room' });
    say(msg('tabletop-listen-tip'));
  };
  const offer = (/** @type {TableVec2} */ xy) => {
    if (!room) return;
    const got = room.pick(xy[0], xy[1], 6), tapeSlot = got && parts.mine(got.id) ? taped()?.slot : null;
    const sl = tapeSlot ?? (got?.id[0] === 'g' ? +got.id.slice(1) : -1);
    const part = piano?.over(xy), panel = panels?.hitAt?.(xy)?.q;
    if (part === 'key' || part === 'string' || part === 'pedal' || grips?.over(xy, 'play') || (panel && 'key' in panel && panel.key)) return;
    if (panels?.over(xy, 'looper')) return;
    if (got?.id[0] === 'm') { listen(); return; }
    if (sl < 0) { hud?.addAt(xy); return; }
    choose('g' + sl);
    hud?.openRing(sl);
  };
  /** @param {PointerEvent} ev */
  const end = ev => {
    clearHoldAdd();
    if (hud?.onPointerUp(ev)) return;
    if (tray && tray.end(ev)) return;
    if (room && held_.some(q => q === cables ? cables.end(ev, at(ev)) : q.end(ev))) {
      if (fingers.delete(ev.pointerId)) hand = null;
      return;
    }
    if (!fingers.delete(ev.pointerId)) return;
    const g = hand; if (g && (g.what === 'pinch' || g.what === 'lock-pan') && fingers.size) return;
    hand = null; canvas.style.cursor = '';
    if (!g) return;
    if (g.what === 'lock-pan' || g.what === 'lock-scribble') return;
    if (g.what === 'lock-hold') {
      if (ev.type === 'pointerup' && ev.button === 0 && !g.moved && !g.onDevice && locked) {
        run('room.lock', { on: false });
      }
      return;
    }
    if (g.part && g.id) { parts.end(g.part, ev, g.id); if (!g.moved && g.part.held) return; }
    if (g.camera) return;
    if (g.menu && g.from && ev.type === 'pointerup') { offer(g.from); return; }
    if (g.moved) { if (g.what !== 'pan' && g.what !== 'view') let_go(); return; }
    if (ev.type !== 'pointerup' || g.what === 'pinch' || g.what === 'view') return;
    const t = performance.now(), pickId = g.pick || '', twice = tapped > 0 && t - tapped < 330 && tappedPick === pickId;
    tapped = twice ? 0 : t; tappedPick = twice ? '' : pickId;
    if (g.from && panels?.tap(g.from, ev.pointerType === 'touch', g.slot)) {
      tapped = 0;
      return;
    }
    if (!g.pick && desk?.focus.has(nearTo)) { outer(); return; }
    if (twice || g.goNear) {
      tapped = 0; tappedPick = '';
      hud?.closeRing();
      if (g.pick && g.pick[0] === 'g' && stand?.canLock(+g.pick.slice(1))) {
        run('room.lock', { slot: +g.pick.slice(1), on: true });
        return;
      }
      if (g.pick && g.pick[0] !== 's') goTo(g.pick); else whole();
      return;
    }
    if (nearTo >= 0 && g.pick !== 'g' + nearTo) { outer(); if (!g.pick) return; }
    if (g.what === 'pin' && g.pick && g.slot != null && g.step != null) {
      tapped = 0;
      choose(g.pick, true, g.id);
      toggle(g.slot, g.step, g.q, g.high, g.id);
      return;
    }
    if (g.what === 'peg' && g.pick && g.slot != null && g.step != null) {
      tapped = 0;
      choose(g.pick, true, g.id);
      toggle(g.slot, g.step, g.q, undefined, g.id);
      return;
    }
    if (g.pick?.[0] === 'm') { listen(); return; }
    choose(g.pick || '');
    if (g.pick && g.pick[0] === 'g') hud?.openRing(+g.pick.slice(1));
    else if (g.pick && parts.mine(g.pick)) { const tp = taped(); if (tp) hud?.openRing(tp.slot); }
    else hud?.closeRing();
  };

  canvas.feedbackAt = (x, y) => { const got = room && table() ? room.pick(x, y, 10) : null; return got ? called(parts.named(got.id)) : ''; };
  // A second finger may land outside the canvas, for example on the tray.
  root.addEventListener?.('pointerdown', clearHoldAdd, true);
  root.addEventListener?.('blur', cancelNavigation);
  canvas.addEventListener('lostpointercapture', ev => {
    if (fingers.has(ev.pointerId)) cancelNavigation();
  });
  canvas.addEventListener('pointerdown', begin);
  canvas.addEventListener('pointermove', move);
  for (const n of /** @type {const} */ (['pointerup', 'pointercancel'])) canvas.addEventListener(n, end);
  canvas.addEventListener('pointerleave', () => { if (room) room.hover(''); });
  canvas.addEventListener('contextmenu', ev => ev.preventDefault());
  canvas.addEventListener('wheel', ev => {
    if (!room || !table()) return;
    clearHoldAdd();
    ev.preventDefault();
    opens = false;
    const xy = at(ev);
    const rawY = ev.deltaY * (ev.deltaMode === 1 ? 30 : ev.deltaMode === 2 ? 400 : 1);
    const rawX = ev.deltaX * (ev.deltaMode === 1 ? 30 : ev.deltaMode === 2 ? 400 : 1);
    if (locked) {
      // Wheel ON a control adjusts ONLY that control (coalesced undo step), never the room.
      const hit = panels?.hitAt?.(xy, false);
      const q = hit && hit.t.slot === locked.slot && !hit.q.zoom && hit.q.p;
      if (q && q.kind !== 'switch' && !q.action) {
        const nowMs = performance.now();
        if (nowMs - wheelAt > 500 || !wheelMerge.startsWith('wh:' + q.key)) wheelMerge = 'wh:' + q.key + ':' + (++drags);
        wheelAt = nowMs;
        const delta = Math.sign(-rawY) * (ev.shiftKey ? 1 : 4);
        if (delta) panels?.adjust(q, delta, xy, wheelMerge);
        return;
      }
      // Check TV / dialed thing grips under pointer when locked
      const gList = stand?.grips(locked.slot) || [];
      const nearGrip = gList.find(g => g.xy && Math.hypot(g.xy[0] - xy[0], g.xy[1] - xy[1]) < 28);
      if (nearGrip?.dial) {
        const t = T.at(table(), locked.slot);
        const nowMs = performance.now();
        if (nowMs - wheelAt > 500 || !wheelMerge.startsWith('whg:' + nearGrip.dial)) wheelMerge = 'whg:' + nearGrip.dial + ':' + (++drags);
        wheelAt = nowMs;
        if (t) {
          const cur = T.value(t, nearGrip.dial);
          const next = clamp(cur + Math.sign(-rawY) * (ev.shiftKey ? 1 : 4), 0, 100);
          if (next !== cur) {
            run('room.set', { slot: locked.slot, key: nearGrip.dial, value: next }, wheelMerge);
            const d = T.dial(T.kind(t.kind), nearGrip.dial);
            if (d) says(xy, d.name + ' ' + T.shown(d, next));
            hands_?.linger();
          }
        }
        return;
      }
      // Wheel OFF controls pans along a wide locked device within its edges, never zooms the room.
      if (locked.maxPanX > 0.5 || locked.maxPanY > 0.5) {
        const useX = Math.abs(rawX) > Math.abs(rawY) || ev.shiftKey || locked.maxPanY <= 0.5;
        const dx = useX ? (Math.abs(rawX) > Math.abs(rawY) ? rawX : rawY) * 0.08 : 0;
        const dy = !useX ? -rawY * 0.08 : 0;
        panLockedBy(dx, dy);
      }
      return;
    }
    if (ev.ctrlKey || ev.metaKey) {
      room.zoom(xy[0], xy[1], Math.exp(-clamp(rawY * 0.012, -0.9, 0.9)));
      soon();
      return;
    }
    if (ev.altKey) {
      const v = room.state.goal || room.state.view;
      room.turn(v.yaw - rawX * 0.004, v.pitch - rawY * 0.004);
      soon();
      return;
    }
    if (ev.shiftKey || Math.abs(rawX) > 1.5) {
      const cx = room.state.w * 0.5, cy = room.state.h * 0.5;
      const dx = (ev.shiftKey && Math.abs(rawX) <= 1.5 ? rawY : rawX);
      const dy = (ev.shiftKey && Math.abs(rawX) <= 1.5 ? 0 : rawY);
      room.pan([cx, cy], [cx - dx, cy - dy]);
      soon();
      return;
    }
    room.zoom(xy[0], xy[1], Math.exp(-clamp(rawY * 0.0028, -0.9, 0.9)));
    soon();
  }, { passive: false });

  /** @param {KeyboardEvent} ev */
  const onKey = ev => {
    if (cables?.key(ev, chosen())) { ev.preventDefault(); ev.stopPropagation(); return; }
    if (ev.key === 'Escape' && locked) { run('room.lock', { on: false }); ev.preventDefault(); ev.stopPropagation(); return; }
    if (ev.key === 'Escape' && hud?.panning()) { hud.setPan(false); ev.preventDefault(); ev.stopPropagation(); return; }
    if (hud?.onKeyDown(ev)) { ev.preventDefault(); ev.stopPropagation(); return; }
    const s = table(); if (!s || !room || ev.metaKey || ev.ctrlKey || ev.altKey) return;
    // Musical keyboard play for screen readers and keyboard users on any playable instrument
    const pt = playTarget();
    const kLow = ev.key.length === 1 ? ev.key.toLowerCase() : '';
    if (keyDown.has(kLow)) { ev.preventDefault(); ev.stopPropagation(); return; }
    const semi = Object.hasOwn(KEY_SEMI, kLow) ? KEY_SEMI[kLow] : undefined;
    if (pt && !ev.repeat && semi !== undefined && (nearTo >= 0 || kLow !== 's')) {
      const notes = pt.l.play && root.S88TablePlayMap ? root.S88TablePlayMap.notes(pt.l.play) : null;
      const base = pt.l.play?.range ? Math.round((pt.l.play.range[0] + pt.l.play.range[1]) / 2 / 12) * 12 : 60;
      let note = clamp(base + keyOct * 12 + semi, pt.l.play?.range?.[0] ?? 21, pt.l.play?.range?.[1] ?? 108);
      const firstNote = notes?.[0];
      if (notes && firstNote !== undefined && !notes.includes(note)) {
        note = notes.reduce((a, b) => (Math.abs(b - note) < Math.abs(a - note) ? b : a), firstNote);
      }
      take(pt.t.slot);
      stand?.userTouch?.(pt.t.slot, true);
      press(note, true, pt.t.slot, 96);
      keyDown.set(kLow, { note, slot: pt.t.slot });
      say(msg('tabletop-played-note', { name: name(pt.t), note: M.noteName(note) }));
      ev.preventDefault(); ev.stopPropagation();
      return;
    }
    if (pt && (ev.key === 'PageUp' || ev.key === 'PageDown')) {
      keyOct = clamp(keyOct + (ev.key === 'PageUp' ? 1 : -1), -2, 2);
      say(name(pt.t) + ' ' + (keyOct >= 0 ? '+' : '') + keyOct);
      ev.preventDefault(); ev.stopPropagation();
      return;
    }
    const l = all(), t = chosen(), big = ev.shiftKey ? 10 : 2;
    /** @type {Record<string, TableVec2>} */
    const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const d = arrows[ev.key];
    let did = true;
    if (parts.key(ev)) { ev.preventDefault(); ev.stopPropagation(); return; }
    if (ev.key === 'l' || ev.key === 'L') {
      if (locked) run('room.lock', { on: false });
      else run('room.lock', { slot: t && stand?.canLock(t.slot) ? t.slot : undefined, on: true });
    }
    else if (locked && d) { panLockedBy(d[0] * (ev.shiftKey ? 14 : 6), -d[1] * (ev.shiftKey ? 10 : 4)); }
    else if (locked && (ev.key === '0' || ev.key === 'Home' || ev.key === 'b' || ev.key === '+' || ev.key === '=' || ev.key === '-')) { /* locked view stays put */ }
    else if (ev.key === '0' || ev.key === 'Home') whole();
    else if (ev.key === 's' && !ev.ctrlKey && !ev.metaKey) session?.toggle();
    else if (ev.key === 'b') back();
    else if (ev.key === '+' || ev.key === '=' || ev.key === '-') room.zoom(room.state.w / 2, room.state.h / 2, ev.key === '-' ? 1 / 1.4 : 1.4);
    else if (ev.key === ',' || ev.key === '.') { const next = l[(l.indexOf(sel) + (ev.key === '.' ? 1 : -1) + l.length) % l.length] || ''; choose(next); if (next[0] === 'g') hud?.openRing(+next.slice(1)); }
    else if (ev.key === 'Enter' && t) hud?.openPlate(t.slot);
    else if (d && t) stepMove(sel, t.x + d[0] * big, t.y + d[1] * big, null, 'key' + sel);
    else if (d && sel[0] === 'm') { const k = +(sel[1] ?? 0), mic = s.mics[k]; if (mic) stepMove(sel, mic[0] + d[0] * big, mic[1] + d[1] * big, null, 'key' + sel); }
    else if (d) { if (ev.shiftKey) { const v = room.state.view; room.turn(v.yaw + d[0] * 0.12, v.pitch - d[1] * 0.08); } else room.step(d[0], -d[1]); }
    else if ((ev.key === '[' || ev.key === ']') && t) stepMove(sel, t.x, t.y, t.turn + (ev.key === ']' ? 15 : -15), 'key' + sel);
    else if (ev.key === 'Delete' || ev.key === 'Backspace') { if (t) { choose('', true); run('room.take', { slot: t.slot }); } else did = false; }
    else did = false;
    if (did) { ev.preventDefault(); ev.stopPropagation(); }
  };
  /** @param {KeyboardEvent} ev */
  const onWindowKey = ev => {
    if (ev.defaultPrevented || ev.target === canvas) return;
    if (ev.key === 'Escape' && locked) { run('room.lock', { on: false }); ev.preventDefault(); ev.stopPropagation(); return; }
    if (ev.key === 'Escape' && hud?.panning()) { hud.setPan(false); ev.preventDefault(); ev.stopPropagation(); return; }
    if (ev.key === 'Escape' && hud?.onKeyDown(ev)) { ev.preventDefault(); ev.stopPropagation(); return; }
    const tag = ev.target instanceof Element ? ev.target.tagName : undefined;
    if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT' && tag !== 'BUTTON') onKey(ev);
  };
  /** @param {KeyboardEvent} ev */
  const onKeyUp = ev => {
    const kLow = ev.key.length === 1 ? ev.key.toLowerCase() : '';
    const heldKey = keyDown.get(kLow);
    if (!heldKey) return;
    keyDown.delete(kLow);
    press(heldKey.note, false, heldKey.slot);
    if (![...keyDown.values()].some(x => x.slot === heldKey.slot)) stand?.userTouch?.(heldKey.slot, false);
  };
  canvas.addEventListener('keydown', onKey);
  canvas.addEventListener('keyup', onKeyUp);
  root.addEventListener?.('keydown', onWindowKey);
  root.addEventListener?.('keyup', onKeyUp);
  root.addEventListener?.('blur', releaseKeys);

  // ---- Paint & frame loop (sleeps when nothing moves)
  const firstStart = T.START[0];
  const PREVIEW = firstStart ? T.state(firstStart) : null;
  const bare = (/** @type {TableState | null} */ s) => { const t = s && taped(); const looks = { light: s ? s.light : 80, style: s?.style };
    return t ? { ...t.tape, ...looks } : { things: [], heads: [], way: [], ...looks }; };
  const key = () => JSON.stringify([track(), M.song.tracks[track()]?.host?.state || 0, M.song.tracks.map(t => [t.name, t.stands, t.host?.id === 'stand' && t.host]), M.song.key, M.song.scale, taped() ? { .../** @type {Record<string, unknown>} */ (M.song.tapeTable), tape: 0 } : 0, parts.stamp()]);
  const follow = () => { const s = table(); if (room && stand && s) { stand.table(s); room.table(bare(s)); } };

  const pins = (/** @type {TableState | null} */ s) => {
    if (!room || !stand) return;
    const w = room.state.w, H = room.state.h;
    /** @type {{ slot: number, dial: string } | null} */
    let to = null;
    if (s) for (const t of s.things) { const g = stand.look(t.kind)?.grips ? stand.grips(t.slot).find(q => q.edge) : undefined; if (g && g.dial && (g.xy[0] < 12 || g.xy[1] < 12 || g.xy[0] > w - 12 || g.xy[1] > H - 12) && stand.touch(t.slot, w / 2, H * 0.6)) { to = { slot: t.slot, dial: g.dial }; break; } }
    if (pull && pinned) to = pinned; pin.hidden = !to; pinned = to; if (!to) return;
    const t = T.at(s, to.slot); if (!t) { pinned = pull = null; pin.hidden = true; return; }
    const d = T.dial(T.kind(t.kind), to.dial), v = T.value(t, to.dial), shown = T.shown(d, v);
    if (pin.dataset.at === d.name + shown) return;
    pin.dataset.at = d.name + shown; pin.style.setProperty('--at', String(v / 100));
    pin.setAttribute('aria-label', d.name); pin.setAttribute('aria-valuenow', String(Math.round(v))); pin.setAttribute('aria-valuetext', shown);
    if (pin.firstChild) pin.firstChild.textContent = d.name;
  };

  function paint() {
    if (P.dragging) return;
    last = '';
    const s = table();
    if (s && !all().includes(sel)) { sel = ''; if (room) room.select(''); hud?.closeRing(); }
    if (nearTo >= 0 && !(s && T.at(s, nearTo))) { nearTo = -1; inner = []; if (room) room.all(true); }
    if(parts) tapeView();
    tray?.paint(s, Boolean(hud?.isModal?.()));
    session?.paint();
    if (room && stand) {
      room.pads(16, 56, 16, 16);
      room.table(bare(s));
      stand.table(s || PREVIEW);
      room.select(sel[0] === 's' ? '' : parts.at(sel));
    }
    was = M.song; stamp = key();
  }

  let t0 = 0, turned = '', last = '', stirred = 0, arrived = 0, inView = true;
  /** @type {TableStatus | null | undefined} */
  let heard = null;
  /** @type {string | null | undefined} */
  let told = null;
  const turns = () => { const n = A.tapeNow(); return !!taped() && (n?.state === 'REC' || (n?.state === 'PLAY' && Math.abs(n.speed || 0) > 1e-3)); };
  /** @type {unknown} */
  let lastHeld = null;
  // Don't serialize every track's attack history on every status tick.
  /** @param {unknown} a @param {unknown} b */
  const different = (a, b) => {
    if (a === b) return false;
    if (!Array.isArray(a) && !Array.isArray(b)) return false;
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return true;
    for (let i = 0; i < a.length; ++i) {
      const x = a[i], y = b[i];
      if (x === y) continue;
      if (!Array.isArray(x) && !Array.isArray(y)) continue;
      if (!Array.isArray(x) || !Array.isArray(y) || x.length !== y.length) return true;
      for (let j = 0; j < x.length; ++j) if (x[j] !== y[j]) return true;
    }
    return false;
  };
  /** @param {TableStatus | null | undefined} n @param {number} ms @param {boolean} hudBusy */
  const stirs = (n, ms, hudBusy) => {
    if (!room || !stand) return false;
    const v = room.state.view, g = room.state.goal, w = canvas.clientWidth + ' ' + canvas.clientHeight + ' ' + root.devicePixelRatio;
    const loops = M.looper?.loops?.map(l => [l.state, l.pend, l.armBar, l.steps, l.track, l.level, l.fade, l.frames]);
    const is = [root.S88RoomMachine?.presetRevision, loops, M.looper?.inputMissing, M.looper?.sel, A.U?.track, A.U?.mix?.sel?.g, A.U?.mix?.sel?.pad, A.U?.mix?.slot, A.U?.mix?.ab?.cur, M.monoMonitor, M.pdc, v.x, v.y, v.d, v.h, v.lens, v.yaw, v.pitch, g ? 1 : 0, sel, room.state.over, w, stamp, calm.matches, hud?.openPlates().join(',') || ''].join();
    let moves = is !== last || !!grip || !!tray?.busy() || !!hand || stand.waits || stand.assembling?.() || A.playing() || turns() || hudBusy;
    last = is;
    if (different(lastHeld, M.status?.heldNotes) || different(heard?.attacks, n?.attacks)) moves = true;
    lastHeld = M.status?.heldNotes;
    if (n !== heard) { const now = n && JSON.stringify([Object.values(n.things || {}).map(l => l.map(q => Math.round(q * 200))), n.loose, n.bodies]); if (now !== told) moves = true; told = now; heard = n; }
    if (stand && (room.state.guests?.video || room.state.guests?.optics?.some(o => o.kind === 'monitor'))) { const v = root.S88VideoPlay?.revision; if (arrived !== v) { arrived = v; moves = true; } }
    if (moves) stirred = ms;
    return ms - stirred < 2000;
  };
  const tapeNow = (/** @type {number} */ ms) => {
    if (!room || !tape) return;
    const q = taped(); if (!q) { room.now(null); return; }
    if (!barked) { barked = true; tape.barks(); }
    const n = tape.now(), moves = n.moves && n.moves.slice();
    if (moves) q.tape.things.forEach((x, i) => { if (x.kind === 'MARBLE' && 4 * i + 1 < moves.length) { moves[4 * i] = (moves[4 * i] ?? 0) + q.x; moves[4 * i + 1] = (moves[4 * i + 1] ?? 0) + q.y; } });
    room.state.bpm = M.song.bpm; room.now({ ...n, ...(moves ? { moves } : {}) }); tape.map(ms, n);
    if (n.state !== turned) { turned = n.state || ''; soon(); }
  };

  const watching = new IntersectionObserver(([entry]) => {
    if (!entry) return;
    inView = entry.isIntersecting;
    if (!inView) desk?.listen?.();
    if (inView) last = '';
    else if (room?.state.guests?.optics?.some(o => o.kind === 'monitor') && !root.S88VideoPanel?.shown() && !root.S88BenchPanel?.shown()) root.S88VideoPlay.release();
  });
  watching.observe(canvas);

  let cranePlaying=false;
  /** @param {number} ms */
  const frame = ms => {
    if (!live) return;
    if (!box.isConnected) { stop(); return; }
    wants = root.requestAnimationFrame(frame);
    if (document.hidden) return;
    if (M.song !== was) { if (table()?.things.some(t => t.seq || t.kind === 'looper')) last = ''; was = M.song; stirred = ms; if (key() !== stamp) { if (P.dragging || grip) follow(); else paint(); } }
    if (!room || !stand || !inView || root.S88VideoPanel?.shown() || root.S88BenchPanel?.shown()) return;
    const secs = ms / 1000, dt = clamp(secs - t0, 0, 0.1); t0 = secs;
    const s = table(), n = /** @type {TableStatus | null | undefined} */ (M.status?.tabletop);
    // Refit only at a transport transition, never on a moving frame.
    const playing=!!A.playing();
    if(playing!==cranePlaying && s && nearTo>=0 && !locked && T.at(s,nearTo)?.kind==='camera' && !hud?.isModal?.())
      nearer(nearTo,true);
    cranePlaying=playing;
    if (opens && typeof opens === 'object' && 'playerIds' in opens && opens.playerIds && s) {
      // (the song's players fill the picture, and the desk is one press of Whole room away)
      if (room.state.shown && !stand.assembling?.()) { const { playerIds } = opens; opens = false; if (!hud?.isModal?.() && playerIds.length > 1) room.go(playerIds); }
    } else if (opens && s) {
      const nearSlot = typeof opens === 'object' && 'nearSlot' in opens ? opens.nearSlot : undefined;
      const sl = nearSlot ?? onlyOne();
      if (s.things.some(t => stand.look(t.kind)?.overview) && nearSlot == null) {
        if (room.state.shown && !stand.assembling?.()) { opens = false; if (!hud?.isModal?.()) room.overview(); }
      } else if (sl < 0) opens = false;
      else if (room.state.shown) { opens = false; if (!hud?.isModal?.()) nearer(sl, true); }
    } else if (locked && nearAt !== sized() && !hud?.isModal?.()) {
      nearAt = sized();
      panLockedTo(locked.panX, locked.panY);
    } else if (nearTo >= 0 && !locked && inner.length === 1 && nearAt !== sized() && !hud?.isModal?.()) nearer(nearTo, true);
    if (nearTo >= 0 && !locked && !room.state.goal && room.state.view.d * (room.state.view.lens || 1) > nearD * 2.6) { nearTo = -1; inner = []; soon(); }
    if (s && !handsAsked && room.state.shown) { handsAsked = true; Hands.load(); }
    shove(dt); tapeNow(ms); room.still(calm.matches);
    stand.now(s ? (n ?? null) : null, secs, dt, calm.matches);
    pins(s); piano?.follow(); parts.frame(ms);
    syncLockUi();
    if(!sheet.hidden&&!P.dragging) tapeView();
    const hudBusy = hud ? hud.step(dt, ms) : false;
    if (session?.isOpen()) session.paint();
    if (!stirs(n, ms, hudBusy)) return;
    room.draw(secs);
    desk?.listen?.(secs);
  };

  page = {
    box, room, stand, hud, choose, get sel() { return sel; }, get grip() { return grip; }, get locked() { return locked; },
    off() {
      root.removeEventListener?.('pointerdown', clearHoldAdd, true);
      root.removeEventListener?.('blur', cancelNavigation);
      root.removeEventListener?.('keydown', onWindowKey);
      root.removeEventListener?.('keyup', onKeyUp);
      root.removeEventListener?.('blur', releaseKeys);
      watching.disconnect();
      root.S88PictureBay?.close();
      root.S88VideoPanel?.close(); root.S88BenchPanel?.close();
      desk?.listen?.();
      desk?.laid.clear(); desk?.focus.clear();
      live = false; root.cancelAnimationFrame(wants); root.cancelAnimationFrame(frameAsked);
      clearTimeout(said); clearTimeout(lingers); clearHoldAdd();
      hud?.off(); tray?.off(); session?.off();
      if (room) held_.forEach(q => q.off());
      releaseKeys();
      P.closeMenu(); P.dragging = false; parts.off();
      if (room && tape) {
        if (room.state.guests?.optics?.some(o => o.kind === 'monitor')) root.S88VideoPlay.release();
        settle(); tape.end(); room.end();
      }
      box.remove();
    },
  };
  opens = !!room && !!table();
  paint();
  wants = root.requestAnimationFrame(frame);

  // ---- Bookmarkable address: #room/NAME and open plate (#room/NAME@plate=SLOT)
  const kinds = (/** @type {{ things: ReadonlyArray<{ kind: string }> }} */ q) => q.things.map(t => t.kind).sort().join();
  const like = (/** @type {TableStartPreset} */ p) => { const cur = table(); return !!cur && kinds(p) === kinds(cur) && (!p.tape || /** @type {TapeTableState | null} */ (M.song.tapeTable)?.name === p.tape); };
  const stood = (/** @type {TableState} */ q) => JSON.stringify([q.things.map(t => [t.slot, t.kind, t.x, t.y, t.turn, t.set]), q.strings]);
  const other_ = (/** @type {string} */ v) => { const cur = table(); return cur ? T.START.find(p => p.id !== v && like(p) && stood(T.state(p, solids())) === stood(cur)) : undefined; };
  const pieceHere = (/** @type {string} */ id) => begunIn === M.song.id && startsHere().some(p => p.id === id && p.path);
  const begin_ = (/** @type {string} */ preset) => {
    if (startsHere().find(p => p.id === preset)?.path) { stand?.assemble?.(calm.matches); return C.exec('room.use', { preset }); }
    run('room.use', { t: here(), preset });
    sel = ''; if (room) { follow(); room.state.shown = false; nearTo = -1; inner = []; room.all(true); opens = T.START.find(p => p.id === preset) || true; }
    paint();
    return undefined;
  };

  root.S88Rooms?.stand({
    bare: true, // (opened by its name alone it has work to do: the song's players take their places)
    view: () => {
      const preset = (table() && (pieceHere(begun) ? begun : T.START.find(p => p.id === begun && like(p))?.id)) || '';
      if (locked != null) return preset + '@lock=' + locked.slot;
      const plateSlot = hud?.openPlates?.().at(-1);
      if (plateSlot != null) return preset + '@plate=' + plateSlot;
      return preset;
    },
    go: raw => {
      const [v = '', sub = ''] = String(raw || '').split('@');
      const pm = /^plate=(\d+)$/.exec(sub);
      const lm = /^lock=(\d+)$/.exec(sub);
      const wantPlate = pm ? Number(pm[1]) : null;
      const wantLock = lm ? Number(lm[1]) : null;
      if (v) {
        if (A.roomUi?.menu?.open) run('room.menu', { open: false });
        const piece = A.shelves?.get('room/' + v);
        if (piece?.src.path) {
          if (piece.opened !== M.song.id) return begin_(v);
          delete piece.opened; begun = v; begunIn = M.song.id; paint();
        } else {
          const start = T.START.find(p => p.id === v), other = table();
          if (start) {
            const same = !!other && like(start) && (!begun || begun === v || begunIn !== M.song.id) && !other_(v);
            begun = v; begunIn = M.song.id;
            if (!same) {
              begin_(v);
              if (other) host?.toast?.(msg('files-is-open-undo-brings-the-last', { name: start.name }));
            }
          }
        }
      } else if (wantPlate == null && wantLock == null && C.when('stand.all', {})) {
        // Seat every unseated playable track of the song when entering the Room.
        run('stand.all', {});
        if (room) { follow(); room.state.shown = false; room.all(true); opens = { playerIds: M.song.tracks.map((_, t) => A.standOf(t)).filter(/** @returns {q is TableThing} */ q => Boolean(q)).map(q => 'g' + q.slot) }; }
      } else if (!table() && hud && !A.roomUi?.menu?.open) {
        // Nobody can be seated: say why if the song has players, and open the flight case either way.
        if (M.song.tracks.some(tr => tr.patterns.some(p => p.notes.length))) host?.toast?.(C.whyNot('stand.all', {}));
        run('room.menu', { open: true, section: 'rooms' });
      }
      if (wantLock != null && table() && T.at(table(), wantLock) && stand?.canLock(wantLock)) {
        opens = false;
        run('room.lock', { slot: wantLock, on: true });
      } else if (wantPlate != null && table() && T.at(table(), wantPlate)) hud?.openPlate(wantPlate);
      else if (!v && table()) {
        // Preserve the selected track's standing thing when switching into the Room.
        const st = host?.selectedTrack?.() ?? A.U?.track;
        const sl = st != null ? A.standOf?.(st)?.slot : null;
        if (sl != null && T.at(table(), sl)) choose('g' + sl, true);
      }
      return undefined;
    },
  });
}

root.S88Table = { mount, stop, targets, get page() { return page; } };
})(window);
