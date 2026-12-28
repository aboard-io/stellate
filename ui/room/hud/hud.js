// 3D Room HUD coordinator: connects the heads-up top line, action ring,
// Adjust plates, flight-case menu (Add & Rooms), floor placement preview,
// parallax, idle auto-fade, and accessible focus tree to ui/tape-room.js.
// Defines window.S88RoomHud.
(function (root) {
'use strict';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const IDLE_MS = 4500;
const HUD_DEPTH = 48; // cm in front of the camera for foreground 3D plates & case

const ICONS = {
  menu: 'M4 7h16M4 12h16M4 17h16',
  play: 'M7 5l12 7-12 7z',
  stop: 'M6 6h12v12H6z',
  undo: 'M9 7L4 12l5 5M4 12h10a5 5 0 0 1 0 10h-2',
  out: 'M15 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3',
};

/** Create the 3D HUD bound to a room, stand, stage element, and command runner. */
function make(o) {
  const { room, stand, stage, host, run, table, T, C, A, say, startsHere, onBack, onLook } = o;
  const Springs = root.S88HudSprings;
  const Label = root.S88HudLabel;
  const Slide = root.S88HudSlide;
  const Panel = root.S88HudPanel;
  const Ring = root.S88HudRing;
  const Tray = root.S88HudTray;
  const Focus = root.S88HudFocus;

  const doc = stage.ownerDocument;
  const springs = Springs.bank();
  const labels = Label.cache(room);
  const calm = root.matchMedia?.('(prefers-reduced-motion: reduce)');
  const highC = root.matchMedia?.('(prefers-contrast: more)');

  // ---- UI state
  const ui = {
    ringSlot: -1,
    plates: [],           // [{ slot, x, y, page, vx, vy, dragging }]
    tray: { open: false, section: '', shelf: 'pianos', page: 0 },
    placing: null,        // { kind, x, y, turn, playable }
    hoverId: '',
    hoverChoice: -1,
    focusId: '',
    drag: null,           // active HUD pointer drag
    parallax: [0, 0],     // -1..1 pointer/tilt offset
    lastInput: performance.now(),
    idle: false,
    spin: 0,
    dragSeq: 0,
  };

  // ---- Shared WebGL2 primitive meshes for HUD hardware
  const shapes = root.S88TapeRoom?.shapes;
  const K = root.S88TableStand?.K;
  let hudMeshes = null;
  function ensureMeshes() {
    if (hudMeshes || !room || !shapes) return hudMeshes;
    const quad = {
      v: [-0.5, -0.5, 0, 0, 0, 1, 0, 1, 0.5, -0.5, 0, 0, 0, 1, 1, 1,
        -0.5, 0.5, 0, 0, 0, 1, 0, 0, 0.5, 0.5, 0, 0, 0, 1, 1, 0],
      i: [0, 1, 2, 2, 1, 3],
    };
    const nut = shapes.lathe([[0.001, 0], [1, 0], [1, 0.7], [0.7, 1], [0.001, 1]], 6);
    const led = shapes.lathe([[0.001, 0], [1, 0], [0.95, 0.6], [0.55, 1], [0.001, 1]], 16);
    const disc = shapes.lathe([[0.001, 0.02], [1, 0.02], [1, 0.06], [0.001, 0.06]], 32);
    const wire = shapes.tube([[0, 0, 0], [0, 1, 0]], 0.14, 6);
    hudMeshes = {
      box: room.mesh(shapes.box(1, 1, 1, 0.06)),
      quad: room.mesh(quad),
      nut: room.mesh(nut),
      led: room.mesh(led),
      disc: room.mesh(disc),
      wire: room.mesh(wire),
    };
    return hudMeshes;
  }

  // ---- Heads-up top line: Menu, Play/Stop, Bar, Undo, Out
  const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const mkBtn = (id, label, ic, fn) => {
    const b = doc.createElement('button');
    b.type = 'button';
    b.className = 'rh-sign';
    b.dataset.hud = id;
    b.setAttribute('aria-label', label);
    b.innerHTML = svg(ic) + `<span>${label}</span>`;
    b.addEventListener('click', () => { wake(); fn(); });
    return b;
  };
  const bMenu = mkBtn('menu', 'Menu', ICONS.menu, () => dispatch('menu'));
  const bPlay = mkBtn('play', 'Play', ICONS.play, () => dispatch('play'));
  const bBar = doc.createElement('span');
  bBar.className = 'rh-bar';
  bBar.setAttribute('aria-label', 'Bar');
  bBar.textContent = '1.1';
  const bUndo = mkBtn('undo', 'Undo', ICONS.undo, () => dispatch('undo'));
  const bOut = mkBtn('out', 'Out', ICONS.out, () => dispatch('out'));
  const gap = doc.createElement('span');
  gap.className = 'rh-top-gap';

  const topBar = doc.createElement('header');
  topBar.className = 'rh-top';
  topBar.setAttribute('role', 'toolbar');
  topBar.setAttribute('aria-label', 'Room controls');
  topBar.append(bMenu, bPlay, bBar, bUndo, gap, bOut);
  stage.append(topBar);

  // ---- Accessible backing tree
  const focusTree = Focus.mount(stage, {
    dispatch,
    onFocus(id) { ui.focusId = id; wake(); },
    activate: activateProxy,
    nudge: nudgeProxy,
  });

  // ---- Idle wake & parallax listeners
  function wake() {
    ui.lastInput = performance.now();
    if (ui.idle) {
      ui.idle = false;
      stage.dataset.idle = '0';
    }
  }

  const onMoveParallax = ev => {
    const r = stage.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      ui.parallax[0] = clamp(((ev.clientX - r.left) / r.width) * 2 - 1, -1, 1);
      ui.parallax[1] = clamp(((ev.clientY - r.top) / r.height) * 2 - 1, -1, 1);
    }
    wake();
  };
  const onTilt = ev => {
    if (typeof ev.gamma === 'number' && typeof ev.beta === 'number') {
      ui.parallax[0] = clamp(ev.gamma / 35, -1, 1);
      ui.parallax[1] = clamp((ev.beta - 45) / 35, -1, 1);
    }
  };
  stage.addEventListener('pointermove', onMoveParallax, { passive: true });
  stage.addEventListener('pointerdown', wake, { passive: true });
  root.addEventListener('deviceorientation', onTilt, { passive: true });

  // ---- Viewport helpers
  const viewport = () => ({ w: Math.max(320, stage.clientWidth || 1440), h: Math.max(320, stage.clientHeight || 900) });
  const isPhone = () => { const vp = viewport(); return vp.w < 700 || vp.h < 540; };

  // ---- Sync with commands: room.menu, room.adjust, room.look
  if (A?.roomUi) {
    A.roomUi.emit = (kind, data) => {
      wake();
      if (kind === 'menu') {
        ui.tray.open = Boolean(data.open);
        ui.tray.section = data.section || '';
        if (data.shelf) ui.tray.shelf = data.shelf;
        ui.tray.page = 0;
        springs.aim('tray:open', ui.tray.open ? 1 : 0, 'lid');
        springs.snap(springs.get('tray:slide', 0, 'lid'), 0);
        springs.aim('tray:slide', 1, 'lid');
        if (ui.tray.open) closeRing();
      } else if (kind === 'adjust') {
        syncPlates(data.plates || []);
      } else if (kind === 'look') {
        onLook?.(data);
      }
    };
  }

  function syncPlates(slots) {
    const vp = viewport();
    const phone = isPhone();
    const keep = phone ? slots.slice(-1) : slots;
    ui.plates = ui.plates.filter(p => keep.includes(p.slot));
    for (const slot of keep) {
      if (ui.plates.some(p => p.slot === slot)) continue;
      const p = createPlateState(slot, vp);
      if (p) {
        ui.plates.push(p);
        springs.snap(springs.get('plate:open:' + slot, 0, 'plate'), 0);
        springs.aim('plate:open:' + slot, 1, 'plate');
      }
    }
    if (ui.plates.length) closeRing();
  }

  function createPlateState(slot, vp) {
    const s = table();
    const thing = s && T.at(s, slot);
    if (!thing) return null;
    const spec = Panel.specFor(T.kind(thing.kind), { ...thing, _table: s }, T);
    const lay = Panel.layout(spec, vp, 0);
    let x, y;
    if (lay.phone) {
      x = Math.round((vp.w - lay.w) * 0.5);
      y = Math.round(vp.h - lay.h - 10);
    } else {
      const m = room?.middle?.('g' + slot);
      const proj = m ? room.at([m[0], m[1], m[2]]) : [vp.w * 0.5, vp.h * 0.5, 100];
      const offset = ui.plates.length * 28;
      x = proj[0] < vp.w * 0.5 ? proj[0] + 64 + offset : proj[0] - lay.w - 64 - offset;
      y = proj[1] - lay.h * 0.45 + offset;
      x = clamp(Math.round(x), 16, Math.max(16, vp.w - lay.w - 16));
      y = clamp(Math.round(y), 62, Math.max(62, vp.h - lay.h - 16));
    }
    return { slot, x, y, page: 0, vx: 0, vy: 0 };
  }

  // ---- Ring control
  function openRing(slot) {
    wake();
    const s = table();
    const thing = s && T.at(s, slot);
    if (!thing) return;
    if (ui.ringSlot >= 0 && ui.ringSlot !== slot) {
      springs.aim('lift:' + ui.ringSlot, 0, 'lift');
    }
    ui.ringSlot = slot;
    springs.snap(springs.get('ring:open', 0, 'ring'), 0);
    springs.aim('ring:open', 1, 'ring');
    springs.aim('lift:' + slot, 1, 'lift');
    focusTree.announce(T.called(s, thing));
  }

  function closeRing() {
    if (ui.ringSlot >= 0) {
      springs.aim('lift:' + ui.ringSlot, 0, 'lift');
      ui.ringSlot = -1;
    }
    springs.aim('ring:open', 0, 'ring');
  }

  function openPlate(slot) {
    if (slot == null || slot < 0) return;
    run('room.adjust', { slot, open: true });
  }

  function closePlate(slot) {
    if (slot == null) {
      run('room.adjust', { open: false });
      return;
    }
    run('room.adjust', { slot, open: false });
  }

  // ---- Floor placement mode (picking up a thing from Add tray)
  function startPlacement(item) {
    wake();
    run('room.menu', { open: false });
    const v = room?.state?.view || { x: 0, y: 0 };
    ui.placing = { kind: item.id, title: item.title, x: v.x, y: v.y, turn: 0, playable: item.playable };
    say?.('Move to place ' + item.title + ' — click to set down, [ / ] to turn, Esc to cancel');
  }

  function confirmPlacement() {
    if (!ui.placing) return;
    const p = ui.placing;
    ui.placing = null;
    const ok = run('room.add', { kind: p.kind, x: Math.round(p.x), y: Math.round(p.y), turn: Math.round(p.turn) });
    if (ok !== false) {
      const added = table()?.things?.at(-1);
      if (added) openRing(added.slot);
    }
  }

  function cancelPlacement() {
    if (!ui.placing) return;
    ui.placing = null;
    say?.('');
  }

  // ---- Pointer-free logical action dispatcher (ready for gamepad binding)
  function dispatch(action) {
    wake();
    if (action === 'menu') {
      run('room.menu', { open: !ui.tray.open, section: '' });
      return true;
    }
    if (action === 'play') {
      host?.play?.();
      return true;
    }
    if (action === 'undo') {
      host?.undo?.();
      return true;
    }
    if (action === 'out') {
      host?.leave?.();
      return true;
    }
    if (action === 'back') {
      const step = Focus.escapeStep({
        placing: Boolean(ui.placing),
        trayOpen: ui.tray.open,
        traySection: ui.tray.section,
        platesCount: ui.plates.length,
        ringOpen: ui.ringSlot >= 0,
        nearOpen: Boolean(o.isNear?.()),
        selected: Boolean(o.selected?.()),
      });
      if (step === 'cancel-place') cancelPlacement();
      else if (step === 'tray-back') run('room.menu', { open: true, section: '' });
      else if (step === 'tray-close') run('room.menu', { open: false });
      else if (step === 'plate-close') closePlate(ui.plates.at(-1)?.slot);
      else if (step === 'ring-close') closeRing();
      else if (step === 'look-back') onBack?.();
      else if (step === 'deselect') o.deselect?.();
      return step !== 'none';
    }
    return false;
  }

  // ---- Backing DOM proxy activation & keyboard nudges
  function activateProxy(id) {
    wake();
    if (id === 'tray:back') { run('room.menu', { open: true, section: '' }); return; }
    if (id === 'tray:close') { run('room.menu', { open: false }); return; }
    if (id === 'tray:prev') { ui.tray.page = Math.max(0, ui.tray.page - 1); return; }
    if (id === 'tray:next') { ui.tray.page += 1; return; }
    if (id.startsWith('tray:shelf:')) {
      ui.tray.shelf = id.slice(11);
      ui.tray.page = 0;
      return;
    }
    if (id.startsWith('tray:cell:')) {
      const lay = currentTrayLayout();
      const cell = lay?.cells.find(c => c.id === id.slice(10));
      if (cell) runTrayCell(cell);
      return;
    }
    if (id.startsWith('ring:')) {
      const tok = currentRingTokens().find(t => t.id === id.slice(5));
      if (tok) runRingAction(tok);
      return;
    }
    const pm = /^plate:(\d+):(head|tab|ctrl):(.+)$/.exec(id);
    if (!pm) return;
    const slot = Number(pm[1]), kind = pm[2], rest = pm[3];
    const plate = ui.plates.find(p => p.slot === slot);
    if (!plate) return;
    if (kind === 'head') runPlateHead(plate, rest);
    else if (kind === 'tab') plate.page = Number(rest);
    else if (kind === 'ctrl') {
      const parts = rest.split(':');
      const dialId = parts[0];
      const s = table(), thing = s && T.at(s, slot);
      if (!thing) return;
      const d = T.dial(T.kind(thing.kind), dialId);
      if (!d) return;
      if (d.curve === 'switch') {
        run('room.set', { slot, key: dialId, value: T.value(thing, dialId) > 0 ? 0 : 100 });
      } else if (d.marks && parts[1] != null) {
        const mark = d.marks[Number(parts[1])];
        if (mark) run('room.set', { slot, key: dialId, value: mark[0] });
      } else {
        // Double/Enter on slide resets to default
        run('room.set', { slot, key: dialId, value: d.rest });
      }
    }
  }

  function nudgeProxy(id, delta) {
    const pm = /^plate:(\d+):ctrl:([^:]+)$/.exec(id);
    if (!pm) return;
    const slot = Number(pm[1]), dialId = pm[2];
    const s = table(), thing = s && T.at(s, slot);
    if (!thing) return;
    const next = clamp(Math.round((T.value(thing, dialId) + delta) * 10) / 10, 0, 100);
    run('room.set', { slot, key: dialId, value: next }, 'key:' + slot + ':' + dialId);
  }

  // ---- Command execution helpers for tray, ring, and plate headers
  function runTrayCell(cell) {
    if (cell.kind === 'section') {
      if (cell.ready) {
        run('room.menu', { open: true, section: cell.id });
      } else {
        run('room.menu', { open: false });
        run(cell.command, cell.args || {});
        say?.(cell.label + ' — full tray arrives next round');
      }
    } else if (cell.kind === 'thing') {
      startPlacement(cell);
    } else if (cell.kind === 'room') {
      run('room.menu', { open: false });
      run('room.use', { preset: cell.id });
    }
  }

  function runRingAction(tok) {
    closeRing();
    run(tok.command, tok.args || {});
  }

  function runPlateHead(plate, btnId) {
    const s = table(), thing = s && T.at(s, plate.slot);
    if (btnId === 'close') { closePlate(plate.slot); return; }
    if (btnId === 'mend' && thing) { run('room.mend', { slot: thing.slot }); return; }
    if (btnId === 'preset' && thing) {
      const k = T.kind(thing.kind);
      if (!k.presets.length) return;
      plate.presetIndex = ((plate.presetIndex ?? -1) + 1) % k.presets.length;
      const p = k.presets[plate.presetIndex];
      run('room.preset', { slot: thing.slot, name: p[0] });
      say?.(k.title + ': ' + (p[2] || p[0]));
    }
  }

  // ---- Live layout helpers
  function currentTrayLayout() {
    if (!ui.tray.open && springs.value('tray:open', 0) < 0.02) return null;
    return Tray.layout(ui.tray, viewport(), T, C, startsHere?.());
  }

  function currentRingTokens() {
    const open = springs.value('ring:open', 0);
    if (ui.ringSlot < 0 || open < 0.05) return [];
    const s = table(), thing = s && T.at(s, ui.ringSlot);
    if (!thing) return [];
    const actions = Ring.actionsFor(thing, T, C, A);
    const m = room?.middle?.('g' + thing.slot);
    const proj = m ? room.at([m[0], m[1], m[2]]) : [viewport().w * 0.5, viewport().h * 0.5, 100];
    return Ring.layout(actions, proj[0], proj[1], viewport(), open);
  }

  function currentPlates() {
    const s = table(), vp = viewport();
    if (!s) return [];
    const out = [];
    for (const p of ui.plates) {
      const thing = T.at(s, p.slot);
      if (!thing) continue;
      const spec = Panel.specFor(T.kind(thing.kind), { ...thing, _table: s }, T);
      const lay = Panel.layout(spec, vp, p.page);
      if (lay.phone) {
        p.x = Math.round((vp.w - lay.w) * 0.5);
        p.y = Math.round(vp.h - lay.h - 10);
      } else {
        p.x = clamp(p.x, 8, Math.max(8, vp.w - lay.w - 8));
        p.y = clamp(p.y, 56, Math.max(56, vp.h - lay.h - 8));
      }
      out.push({ state: p, slot: p.slot, spec, layout: lay, frame: { x: p.x, y: p.y, w: lay.w, h: lay.h } });
    }
    return out;
  }

  // ---- Pointer hit-testing & drag handling (returns true if HUD consumed event)
  function onPointerDown(ev, xy) {
    wake();
    if (ui.placing) {
      const f = room?.floor?.(xy[0], xy[1]);
      if (f) { ui.placing.x = f[0]; ui.placing.y = f[1]; }
      confirmPlacement();
      return true;
    }

    // 1. Flight case menu
    const trayLay = ui.tray.open ? currentTrayLayout() : null;
    if (trayLay) {
      const hit = Tray.hit(trayLay, xy[0] - trayLay.x, xy[1] - trayLay.y);
      if (!hit) { run('room.menu', { open: false }); return true; }
      if (hit.kind === 'close') run('room.menu', { open: false });
      else if (hit.kind === 'back') run('room.menu', { open: true, section: '' });
      else if (hit.kind === 'shelf') { ui.tray.shelf = hit.shelf; ui.tray.page = 0; }
      else if (hit.kind === 'page') { ui.tray.page = Math.max(0, ui.tray.page + hit.delta); }
      else if (hit.kind === 'cell') runTrayCell(hit.cell);
      return true;
    }

    // 2. Adjust plates (front-most first)
    const plates = currentPlates();
    for (let i = plates.length - 1; i >= 0; --i) {
      const p = plates[i];
      const u = xy[0] - p.frame.x, v = xy[1] - p.frame.y;
      const h = Panel.hit(p.layout, u, v);
      if (!h) continue;
      // Bring to front
      ui.plates = [...ui.plates.filter(q => q.slot !== p.slot), p.state];
      if (h.kind === 'head') { runPlateHead(p.state, h.id); return true; }
      if (h.kind === 'tab') { p.state.page = h.index; return true; }
      if (h.kind === 'drag') {
        ui.drag = {
          kind: 'plate', slot: p.slot, pointerId: ev.pointerId,
          startX: xy[0], startY: xy[1], ox: p.state.x, oy: p.state.y,
          lastX: xy[0], lastY: xy[1], lastT: performance.now(), vx: 0, vy: 0,
        };
        return true;
      }
      if (h.kind === 'control') {
        const it = h.item;
        if (it.type === 'switch') {
          const next = it.value > 0 ? 0 : 100;
          run('room.set', { slot: p.slot, key: it.id, value: next });
          springs.aim('sw:' + it.id, next > 0 ? 1 : 0, 'crisp');
          return true;
        }
        if (it.type === 'choice' && h.choiceIndex >= 0) {
          const mark = it.marks[h.choiceIndex];
          if (mark) run('room.set', { slot: p.slot, key: it.id, value: mark[0] });
          return true;
        }
        if (it.type === 'slide') {
          const merge = 'hud' + (++ui.dragSeq);
          const val = Slide.valueFrom(it, u, it.min, it.max);
          run('room.set', { slot: p.slot, key: it.id, value: val }, merge);
          ui.drag = { kind: 'slide', slot: p.slot, item: it, frame: p.frame, pointerId: ev.pointerId, merge };
          return true;
        }
      }
      return true;
    }

    // 3. Radial action ring
    const ring = currentRingTokens();
    if (ring.length) {
      const tok = Ring.hit(ring, xy[0], xy[1]);
      if (tok) { runRingAction(tok); return true; }
      // Click outside ring closes it (and lets the room handle the press).
      closeRing();
    }
    return false;
  }

  function onPointerMove(ev, xy) {
    if (ui.placing) {
      const f = room?.floor?.(xy[0], xy[1]);
      if (f) { ui.placing.x = f[0]; ui.placing.y = f[1]; }
      return true;
    }
    if (ui.drag && ui.drag.pointerId === ev.pointerId) {
      wake();
      if (ui.drag.kind === 'slide') {
        const u = xy[0] - ui.drag.frame.x;
        const val = Slide.valueFrom(ui.drag.item, u, ui.drag.item.min, ui.drag.item.max);
        run('room.set', { slot: ui.drag.slot, key: ui.drag.item.id, value: val }, ui.drag.merge);
        return true;
      }
      if (ui.drag.kind === 'plate') {
        const plate = ui.plates.find(p => p.slot === ui.drag.slot);
        if (!plate) return true;
        const now = performance.now();
        const dt = Math.max(0.008, (now - ui.drag.lastT) / 1000);
        ui.drag.vx = (xy[0] - ui.drag.lastX) / dt;
        ui.drag.vy = (xy[1] - ui.drag.lastY) / dt;
        ui.drag.lastX = xy[0]; ui.drag.lastY = xy[1]; ui.drag.lastT = now;
        plate.x = ui.drag.ox + (xy[0] - ui.drag.startX);
        plate.y = ui.drag.oy + (xy[1] - ui.drag.startY);
        return true;
      }
    }
    // Update hover highlight
    ui.hoverId = '';
    ui.hoverChoice = -1;
    const trayLay = ui.tray.open ? currentTrayLayout() : null;
    if (trayLay) {
      const h = Tray.hit(trayLay, xy[0] - trayLay.x, xy[1] - trayLay.y);
      if (h?.kind === 'cell') ui.hoverId = h.cell.id;
      return true;
    }
    for (const p of currentPlates()) {
      const h = Panel.hit(p.layout, xy[0] - p.frame.x, xy[1] - p.frame.y);
      if (h?.kind === 'control') { ui.hoverId = h.item.id; ui.hoverChoice = h.choiceIndex ?? -1; }
    }
    for (const tok of currentRingTokens()) {
      if (Ring.hit([tok], xy[0], xy[1])) ui.hoverId = tok.id;
    }
    return false;
  }

  function onPointerUp(ev) {
    if (!ui.drag || ui.drag.pointerId !== ev.pointerId) return false;
    const d = ui.drag;
    ui.drag = null;
    if (d.kind === 'plate') {
      const speed = Math.hypot(d.vx, d.vy);
      const flickDown = isPhone() && d.vy > 480;
      const flickAway = !isPhone() && speed > 950;
      if (flickDown || flickAway) closePlate(d.slot);
    }
    return true;
  }

  function onKeyDown(ev) {
    if (ev.metaKey || ev.ctrlKey || ev.altKey) return false;
    wake();
    if (ui.placing) {
      if (ev.key === '[' || ev.key === 'ArrowLeft') { ui.placing.turn = (ui.placing.turn - 15 + 360) % 360; return true; }
      if (ev.key === ']' || ev.key === 'ArrowRight') { ui.placing.turn = (ui.placing.turn + 15) % 360; return true; }
      if (ev.key === 'Enter' || ev.key === ' ') { confirmPlacement(); return true; }
      if (ev.key === 'Escape') { cancelPlacement(); return true; }
    }
    if (ev.key === 'Escape') {
      return dispatch('back');
    }
    if (ev.key === 'm' || ev.key === 'M') {
      return dispatch('menu');
    }
    return false;
  }

  // ---- Screen-to-camera-space projection for foreground 3D plates & case
  function cameraBasis() {
    const S = room.state;
    const fov = S.w / S.h < 0.95 ? 0.86 : 0.72;
    const halfH = Math.tan(fov * 0.5) * HUD_DEPTH;
    const scale = (halfH * 2) / Math.max(1, S.h);
    const right = S.right || [1, 0, 0];
    const up = S.up || [0, 1, 0];
    const dir = S.dir || [0, 0, 1]; // points from look to eye
    const eye = S.eye || [0, 50, 100];
    const forward = [-dir[0], -dir[1], -dir[2]];
    const px = (calm?.matches ? 0 : ui.parallax[0]) * 0.045;
    const py = (calm?.matches ? 0 : ui.parallax[1]) * 0.032;
    return { S, scale, right, up, dir, forward, eye, px, py };
  }

  function screenToCam(B, sx, sy, zOff = 0) {
    const dx = (sx - B.S.w * 0.5) * B.scale;
    const dy = (B.S.h * 0.5 - sy) * B.scale;
    const dist = HUD_DEPTH - zOff;
    return [
      B.eye[0] + B.forward[0] * dist + B.right[0] * dx + B.up[0] * dy,
      B.eye[1] + B.forward[1] * dist + B.right[1] * dx + B.up[1] * dy,
      B.eye[2] + B.forward[2] * dist + B.right[2] * dx + B.up[2] * dy,
    ];
  }

  function frameMatrix(B, cx, cy, zOff, tiltX = 0, tiltY = 0) {
    const pos = screenToCam(B, cx, cy, zOff);
    const R = B.right, U = B.up, Z = B.dir;
    const base = new Float32Array([
      R[0], R[1], R[2], 0,
      U[0], U[1], U[2], 0,
      Z[0], Z[1], Z[2], 0,
      pos[0], pos[1], pos[2], 1,
    ]);
    if (!tiltX && !tiltY) return base;
    return K.mul(K.mul(base, K.turn(tiltX)), K.roll(tiltY));
  }

  function makeEmitter(out, rootMat, ownKind, ownId) {
    const M = ensureMeshes();
    const MAT = root.S88TableStand?.MATERIAL || { aluminium: 56, walnut: 38, brass: 50, damperFelt: 59, dark: 3, enamel: 21, lamp: 6, wood: 20 };
    return (meshName, matName, col, t = {}, glow = 0, tex = null) => {
      const m = M?.[meshName];
      if (!m) return;
      let mat = rootMat;
      if (t.x || t.y || t.z) mat = K.mul(mat, K.at(t.x || 0, t.y || 0, t.z || 0));
      if (t.turn) mat = K.mul(mat, K.turn(t.turn));
      if (t.tip) mat = K.mul(mat, K.tip(t.tip));
      if (t.roll) mat = K.mul(mat, K.roll(t.roll));
      if (t.size) mat = K.mul(mat, Array.isArray(t.size) ? K.size(...t.size) : K.size(t.size));
      const matNum = matName === 'print' ? 100 : matName === 'printAlpha' ? 101 : (MAT[matName] ?? 21);
      out.push([m, mat, matNum, col || [1, 1, 1], glow, tex, { kind: tex ? ownKind + '.' + ownId + '.tx' : ownKind, one: ownId, id: -1 }]);
    };
  }

  // ---- Per-frame step & WebGL2 HUD geometry provider
  function step(dt, ms) {
    const reduced = Boolean(calm?.matches);
    const moving = springs.step(dt, reduced);
    if (ui.tray.open && ui.tray.section === 'add' && !reduced) {
      ui.spin = (ui.spin + dt * 0.75) % (Math.PI * 2);
    }

    // Update heads-up top line (Play/Stop, Bar, Undo)
    const playing = Boolean(host?.playing?.());
    bPlay.dataset.on = playing ? '1' : '0';
    bPlay.innerHTML = svg(playing ? ICONS.stop : ICONS.play) + `<span>${playing ? 'Stop' : 'Play'}</span>`;
    bBar.textContent = host?.bar?.() || '1.1';
    bBar.dataset.playing = playing ? '1' : '0';
    bUndo.disabled = host?.canUndo ? !host.canUndo() : false;
    bMenu.dataset.on = ui.tray.open ? '1' : '0';

    const modal = ui.tray.open || ui.plates.length > 0;
    stage.dataset.modal = modal ? '1' : '0';

    // Auto-fade heads-up & throw belt after IDLE_MS of inactivity
    const wantIdle = !modal && ui.ringSlot < 0 && !ui.placing && !ui.drag && (ms - ui.lastInput > IDLE_MS);
    if (wantIdle !== ui.idle) {
      ui.idle = wantIdle;
      stage.dataset.idle = wantIdle ? '1' : '0';
    }

    // Sync accessible backing tree
    focusTree.sync({
      playing,
      canUndo: !bUndo.disabled,
      tray: ui.tray.open ? currentTrayLayout() : null,
      plates: currentPlates(),
      ring: currentRingTokens(),
    });
    labels.sweep();

    return moving || (ui.tray.open && ui.tray.section === 'add' && !reduced) || Boolean(ui.placing);
  }

  /** Build world-space & foreground-space 3D solids for `ui/tape-room.js`. */
  function drawSolids() {
    const world = [];
    const front = [];
    if (!room || !ensureMeshes()) return { world, front };
    const B = cameraBasis();
    const hc = Boolean(highC?.matches);

    // 1. Floor placement preview ghost + grounded shadow disc (in world space!)
    if (ui.placing) {
      const p = ui.placing;
      const X = B.S.view.x, Z = B.S.view.y;
      const k = T.kind(p.kind);
      const r = k ? Math.max(k.size[0], k.size[1]) * 0.52 : 14;
      const M = ensureMeshes();
      // Ground shadow disc
      world.push([M.disc, K.mul(K.at(p.x - X, 0.05, p.y - Z), K.size(r, 1, r)), 3, [0.02, 0.02, 0.025], 0, null, { kind: 'hud.place', one: 0, id: -1 }]);
      // Real 3D thing at true size on the floor
      if (stand?.miniature) {
        const ghostMat = K.mul(K.at(p.x - X, 0.3, p.y - Z), K.turn(p.turn * Math.PI / 180));
        stand.miniature(p.kind, ghostMat, 1, world);
      }
    }

    // 2. Thin brass tether lines from open plates to their things (in world space)
    const plates = currentPlates();
    for (const p of plates) {
      const prog = springs.value('plate:open:' + p.slot, 1);
      if (prog < 0.05) continue;
      const m = room.middle('g' + p.slot);
      if (m && !p.layout.phone) {
        const a = [m[0] - B.S.view.x, m[1], m[2] - B.S.view.y];
        const b = screenToCam(B, p.frame.x + p.frame.w * 0.5, p.frame.y + p.frame.h * 0.5, -0.5);
        const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
        const len = Math.hypot(dx, dy, dz);
        if (len > 1) {
          const ux = dx / len, uy = dy / len, uz = dz / len;
          // Basis with Y along tether
          const tx = Math.abs(uy) < 0.9 ? -uz : 1, tz = Math.abs(uy) < 0.9 ? ux : 0;
          const tl = Math.hypot(tx, tz) || 1;
          const rx = tx / tl, rz = tz / tl;
          const fx = uy * rz, fy = uz * rx - ux * rz, fz = -uy * rx;
          const tm = new Float32Array([
            rx, 0, rz, 0,
            dx, dy, dz, 0,
            fx, fy, fz, 0,
            a[0], a[1], a[2], 1,
          ]);
          world.push([hudMeshes.wire, tm, 50, Panel.TETHER_COL, 0.12, null, { kind: 'hud.wire', one: p.slot, id: -1 }]);
        }
      }
    }

    // 3. Radial action ring tokens around pressed thing (foreground)
    const ringTokens = currentRingTokens();
    if (ringTokens.length) {
      const rootM = frameMatrix(B, B.S.w * 0.5, B.S.h * 0.5, 0, B.px * 0.4, B.py * 0.4);
      const emit = makeEmitter(front, rootM, 'hud.ring', 0);
      Ring.emit3d(emit, ringTokens, (sx, sy) => ({
        x: (sx - B.S.w * 0.5) * B.scale,
        y: (B.S.h * 0.5 - sy) * B.scale,
        z: 0,
        scale: B.scale,
      }), labels, { hoverId: ui.hoverId, focusId: ui.focusId.replace(/^ring:/, ''), highContrast: hc });
    }

    // 4. Adjust plates (foreground, lit by the room's lamps)
    for (const p of plates) {
      const prog = springs.value('plate:open:' + p.slot, 1);
      if (prog < 0.02) continue;
      const dropY = (1 - prog) * (p.layout.phone ? 120 : 26);
      const cx = p.frame.x + p.frame.w * 0.5;
      const cy = p.frame.y + p.frame.h * 0.5 + dropY;
      const tiltX = B.px + (1 - prog) * 0.14;
      const tiltY = B.py;
      const plateM = frameMatrix(B, cx, cy, 0.5, tiltX, tiltY);
      const sig = [
        p.spec.title, p.layout.page, ui.drag?.item?.id || '', ui.focusId,
        ...p.layout.items.map(it => it.id + ':' + it.shown),
      ].join('|');
      const pic = labels.draw('plate:' + p.slot, sig, p.layout.w, p.layout.h, (ctx, w, h, pal) => {
        Panel.paintFace(ctx, w, h, pal, p.spec, p.layout, {
          dragId: ui.drag?.slot === p.slot ? ui.drag.item?.id : '',
          focusId: ui.focusId.replace(/^plate:\d+:ctrl:/, ''),
        });
      }, hc);
      const emit = makeEmitter(front, plateM, 'hud.plate', p.slot);
      Panel.emit3d(emit, p.layout, B.scale, pic?.tex || null, {
        hoverId: ui.hoverId,
        hoverChoice: ui.hoverChoice,
        dragId: ui.drag?.slot === p.slot ? ui.drag.item?.id : '',
        focusId: ui.focusId.replace(/^plate:\d+:ctrl:/, ''),
        spring: (k, def) => springs.value(k, def),
      });
    }

    // 5. Flight-case menu (foreground, heavy damped lid + spinning Add miniatures + Rooms dioramas)
    const trayOpen = springs.value('tray:open', 0);
    const trayLay = trayOpen > 0.02 ? currentTrayLayout() : null;
    if (trayLay) {
      const traySlide = springs.value('tray:slide', 1);
      const dropY = (1 - trayOpen) * 160;
      const cx = trayLay.x + trayLay.w * 0.5;
      const cy = trayLay.y + trayLay.h * 0.5 + dropY;
      const caseM = frameMatrix(B, cx, cy, 1.5, B.px * 0.7, B.py * 0.7 + (1 - trayOpen) * 0.25);
      const sig = [
        trayLay.kind, trayLay.shelf || '', trayLay.pager?.page || 0, ui.focusId,
        trayLay.cells.map(c => c.id).join(','),
      ].join('|');
      const pic = labels.draw('tray:face', sig, trayLay.w, trayLay.h, (ctx, w, h, pal) => {
        Tray.paintFace(ctx, w, h, pal, trayLay, { focusId: ui.focusId.replace(/^tray:cell:/, '') });
      }, hc);
      const emit = makeEmitter(front, caseM, 'hud.tray', 0);
      const emitMini = stand?.miniature ? (kind, mx, my, mz, targetSize, angle) => {
        const k = T.kind(kind);
        const dim = k ? Math.max(k.size[0], k.size[1], k.size[2], 12) : 24;
        const sc = targetSize / dim;
        const localM = K.mul(K.mul(K.at(mx, my, mz), K.roll(0.28)), K.turn(angle));
        stand.miniature(kind, K.mul(caseM, localM), sc, front);
      } : null;
      Tray.emit3d(emit, trayLay, B.scale, trayOpen, traySlide, ui.spin, pic?.tex || null, emitMini, {
        hoverId: ui.hoverId,
        focusId: ui.focusId.replace(/^tray:cell:/, ''),
      });
    }

    return { world, front };
  }

  /** Dim/soften factor (0..1) for the room behind an open plate or flight case. */
  function dim() {
    const t = springs.value('tray:open', 0);
    let p = 0;
    for (const q of ui.plates) p = Math.max(p, springs.value('plate:open:' + q.slot, 0));
    return Math.max(t * 0.9, p * 0.55);
  }

  /** Vertical lift in cm for a pressed thing whose ring is open. */
  function liftOf(slot) {
    return springs.value('lift:' + slot, 0) * 5.5;
  }

  /** Register with room renderer. */
  if (room?.hud) {
    room.hud({
      active: () => Boolean(ui.placing || ui.ringSlot >= 0 || ui.plates.length || ui.tray.open || springs.active()),
      dim,
      solids: drawSolids,
    });
  }
  if (room?.renewed) {
    const prev = room.state?.renewed;
    room.renewed(() => { prev?.(); hudMeshes = null; labels.clear(); });
  }

  function off() {
    stage.removeEventListener('pointermove', onMoveParallax);
    stage.removeEventListener('pointerdown', wake);
    root.removeEventListener('deviceorientation', onTilt);
    topBar.remove();
    focusTree.off();
    labels.clear();
    if (A?.roomUi) A.roomUi.emit = null;
    if (room?.hud) room.hud(null);
  }

  return {
    step,
    openRing,
    closeRing,
    openPlate,
    closePlate,
    dispatch,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onKeyDown,
    liftOf,
    openPlates: () => ui.plates.map(p => p.slot),
    busy: () => Boolean(ui.drag || ui.placing || springs.active() || (ui.tray.open && ui.tray.section === 'add')),
    off,
  };
}

root.S88RoomHud = { make };
})(typeof window !== 'undefined' ? window : globalThis);
