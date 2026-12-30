// Standalone bench for ui/room/hud/demo.html: try every 3D HUD part alone
// in the real WebGL2 room renderer at desk or phone (390 px) sizes.
(function (root) {
'use strict';

const T = root.S88Tabletop;
const Panel = root.S88HudPanel;
const Ring = root.S88HudRing;
const Tray = root.S88HudTray;
const Slide = root.S88HudSlide;
const Label = root.S88HudLabel;
const Springs = root.S88HudSprings;

const frame = document.getElementById('frame');
const cvs = document.getElementById('cvs');
const pick = /** @type {HTMLSelectElement | null} */ (document.getElementById('thing-pick'));
const stat = document.getElementById('stat');
const sizeBtn = document.getElementById('size-toggle');
const hcBtn = document.getElementById('hc-toggle');
if (!frame || !(cvs instanceof HTMLCanvasElement) || !pick || !stat || !sizeBtn || !hcBtn) return;

// Populate thing picker from thing.spl definitions.
for (const k of T.THINGS) {
  const opt = document.createElement('option');
  opt.value = k.id;
  opt.textContent = `${k.title} (${k.dials.length})`;
  pick.append(opt);
}
pick.value = 'piano';

const room = root.S88TapeRoom.make(cvs);
if (!room) {
  stat.textContent = 'WebGL2 unavailable';
  return;
}
const K = root.S88TableStand.K;
const labels = Label.cache(room);
const springs = Springs.bank();

// Minimal fake room state so the real studio walls, floor, and lamps render behind the part.
room.table({ things: [], heads: [], way: [], light: 82 });

let part = 'plate';
let highContrast = false;
let platePage = 0;
let trayShelf = 'pianos';
let trayFolder = 'first';
let trayPage = 0;
let spin = 0;
/** @type {{ key: string; item: HudPanelPlacedControl; fx: number } | null} */
let drag = null;
/** @type {Record<string, number>} */
const values = {};

/** @returns {HudThingLike} */
const currentThing = () => {
  const k = T.kind(pick.value) || /** @type {S88BenchKind} */ (T.THINGS[0]);
  /** @type {Record<string, number>} */
  const set = {};
  for (const d of k.dials) set[d.id] = values[k.id + ':' + d.id] ?? d.rest;
  return { slot: 0, kind: k.id, x: 0, y: 0, turn: 0, set };
};

// Shared HUD primitive meshes
const shapes = root.S88TapeRoom.shapes;
/** @type {Record<string, RoomMeshHandle>} */
const M = {
  box: room.mesh(shapes.box(1, 1, 1, 0.06)),
  quad: room.mesh({ v: [-0.5, -0.5, 0, 0, 0, 1, 0, 1, 0.5, -0.5, 0, 0, 0, 1, 1, 1, -0.5, 0.5, 0, 0, 0, 1, 0, 0, 0.5, 0.5, 0, 0, 0, 1, 1, 0], i: [0, 1, 2, 2, 1, 3] }),
  nut: room.mesh(shapes.lathe([[0.001, 0], [1, 0], [1, 0.7], [0.7, 1], [0.001, 1]], 6)),
  led: room.mesh(shapes.lathe([[0.001, 0], [1, 0], [0.95, 0.6], [0.55, 1], [0.001, 1]], 16)),
};
const MAT = root.S88TableStand.MATERIAL;

const vp = () => ({ w: Math.max(320, frame.clientWidth), h: Math.max(320, frame.clientHeight) });
/** @returns {HudPanelSpec} */
const activeSpec = () => {
  if (part === 'slide') {
    return {
      slot: 0, kind: 'demo', title: 'Kit parts', wears: false, presets: [], totalControls: 3,
      groups: [{
        title: 'Studio controls',
        items: [
          { id: 'S1', name: 'Fader', type: 'slide', value: values.S1 ?? 62, def: 50, min: 0, max: 100, shown: Math.round(values.S1 ?? 62) + '%' },
          { id: 'W1', name: 'Power', type: 'switch', value: values.W1 ?? 100, def: 0, min: 0, max: 100, shown: (values.W1 ?? 100) > 0 ? 'On' : 'Off' },
          { id: 'C1', name: 'Mode', type: 'choice', value: values.C1 ?? 50, def: 0, min: 0, max: 100, marks: [[0, 'Close'], [50, 'Room'], [100, 'Hall']], shown: 'Room' },
        ],
      }],
    };
  }
  const t = currentThing();
  return Panel.specFor(T.kind(t.kind), t, T);
};

room.hud({
  active: () => true,
  dim: () => (part === 'ring' ? 0.15 : 0.45),
  solids() {
    /** @type {RoomDrawRow[]} */
    const front = [];
    const S = room.state;
    const fov = S.w / S.h < 0.95 ? 0.86 : 0.72;
    const depth = 48;
    const scale = (Math.tan(fov * 0.5) * depth * 2) / Math.max(1, S.h);
    /** @type {TableVec3} */
    const R = S.right || [1, 0, 0];
    /** @type {TableVec3} */
    const U = S.up || [0, 1, 0];
    /** @type {TableVec3} */
    const Z = S.dir || [0, 0, 1];
    /** @type {TableVec3} */
    const E = S.eye || [0, 50, 100];
    /** @type {TableVec3} */
    const F = [-Z[0], -Z[1], -Z[2]];
    /**
     * @param {number} sx
     * @param {number} sy
     */
    const frameAt = (sx, sy) => {
      const dx = (sx - S.w * 0.5) * scale, dy = (S.h * 0.5 - sy) * scale;
      return new Float32Array([
        R[0], R[1], R[2], 0, U[0], U[1], U[2], 0, Z[0], Z[1], Z[2], 0,
        E[0] + F[0] * depth + R[0] * dx + U[0] * dy,
        E[1] + F[1] * depth + R[1] * dx + U[1] * dy,
        E[2] + F[2] * depth + R[2] * dx + U[2] * dy, 1,
      ]);
    };
    /**
     * @param {Float32Array} rootM
     * @param {string} tag
     * @returns {HudEmitFn}
     */
    const emitTo = (rootM, tag) => (meshName, matName, col, t = {}, glow = 0, tex = null) => {
      const m = M[meshName]; if (!m) return;
      let mat = rootM;
      if (t.x || t.y || t.z) mat = K.mul(mat, K.at(t.x || 0, t.y || 0, t.z || 0));
      if (t.turn) mat = K.mul(mat, K.turn(t.turn));
      if (t.tip) mat = K.mul(mat, K.tip(t.tip));
      if (t.roll) mat = K.mul(mat, K.roll(t.roll));
      if (t.size) mat = K.mul(mat, Array.isArray(t.size) ? K.size(t.size[0], t.size[1], t.size[2]) : K.size(/** @type {number} */ (t.size)));
      const num = matName === 'print' ? 100 : matName === 'printAlpha' ? 101 : (MAT[matName] ?? 21);
      /** @type {TableRgb} */
      const rgb = col ? [col[0] ?? 1, col[1] ?? 1, col[2] ?? 1] : [1, 1, 1];
      front.push([m, mat, num, rgb, glow, tex, { kind: tex ? tag + '.tx' : tag, one: 0, id: -1 }]);
    };

    const view = vp();
    if (part === 'plate' || part === 'slide') {
      const spec = activeSpec();
      const lay = Panel.layout(spec, view, platePage);
      const sx = view.w * 0.5;
      const sy = lay.phone ? view.h - lay.h * 0.5 - 10 : view.h * 0.52;
      const sig = [spec.title, lay.page, highContrast, ...lay.items.map(i => i.id + ':' + i.value)].join('|');
      const pic = labels.draw('demo:plate', sig, lay.w, lay.h, (ctx, w, h, pal) => {
        Panel.paintFace(ctx, w, h, pal, spec, lay, {});
      }, highContrast);
      const keyPic = lay.hasChoices ? labels.draw('demo:plate-keys', sig, lay.w, lay.h, (ctx, w, h, pal) => {
        Panel.paintKeyOverlay(ctx, w, h, pal, lay);
      }, highContrast) : null;
      Panel.emit3d(emitTo(frameAt(sx, sy), 'demo.plate'), lay, scale, pic?.tex || null, keyPic?.tex || null, {
        spring: (k, d) => springs.value(k, d),
      });
    } else if (part === 'ring') {
      const t = currentThing();
      const actions = Ring.actionsFor(t, T, null, null);
      const tokens = Ring.layout(actions, view.w * 0.5, view.h * 0.5, view, springs.value('ring', 1));
      Ring.emit3d(emitTo(frameAt(view.w * 0.5, view.h * 0.5), 'demo.ring'), tokens, (x, y) => ({
        x: (x - S.w * 0.5) * scale, y: (S.h * 0.5 - y) * scale, z: 0, scale,
      }), labels, { highContrast });
    } else {
      const sec = part === 'case' ? '' : part;
      const lay = Tray.layout({ open: true, section: sec, shelf: trayShelf, folder: trayFolder, page: trayPage }, view, T, null, T.START);
      const sig = [lay.kind, lay.shelf || '', lay.folder || '', trayPage, highContrast].join('|');
      const pic = labels.draw('demo:tray', sig, lay.w, lay.h, (ctx, w, h, pal) => {
        Tray.paintFace(ctx, w, h, pal, lay, {});
      }, highContrast);
      const keyPic = lay.hasChoices ? labels.draw('demo:tray-keys', sig, lay.w, lay.h, (ctx, w, h, pal) => {
        Tray.paintKeyOverlay(ctx, w, h, pal, lay);
      }, highContrast) : null;
      Tray.emit3d(emitTo(frameAt(lay.x + lay.w * 0.5, lay.y + lay.h * 0.5), 'demo.tray'), lay, scale, 1, 1, spin, pic?.tex || null, keyPic?.tex || null, null, id => labels.roomThumb(id), {});
    }
    return { world: [], front };
  },
});

// Pointer interaction on the bench canvas
cvs.addEventListener('pointerdown', ev => {
  const r = cvs.getBoundingClientRect();
  const x = ev.clientX - r.left, y = ev.clientY - r.top, view = vp();
  if (part === 'plate' || part === 'slide') {
    const spec = activeSpec(), lay = Panel.layout(spec, view, platePage);
    const fx = (view.w - lay.w) * 0.5, fy = lay.phone ? view.h - lay.h - 10 : (view.h - lay.h) * 0.52;
    const h = Panel.hit(lay, x - fx, y - fy);
    if (!h) return;
    if (h.kind === 'tab') { platePage = h.index; return; }
    if (h.kind === 'control') {
      const key = (part === 'slide' ? '' : pick.value + ':') + h.item.id;
      if (h.item.type === 'switch') {
        values[key] = (h.item.value ?? 0) > 0 ? 0 : 100;
        springs.aim('sw:' + h.item.id, (values[key] ?? 0) > 0 ? 1 : 0, 'crisp');
      } else if (h.item.type === 'choice' && h.choiceIndex >= 0) {
        const mk = h.item.marks?.[h.choiceIndex];
        if (mk) values[key] = mk[0];
      } else if (h.item.type === 'slide') {
        values[key] = Slide.valueFrom(h.item, x - fx, 0, 100);
        drag = { key, item: h.item, fx };
      }
    }
  } else if (part !== 'ring') {
    const sec = part === 'case' ? '' : part;
    const lay = Tray.layout({ open: true, section: sec, shelf: trayShelf, folder: trayFolder, page: trayPage }, view, T, null, T.START);
    const h = Tray.hit(lay, x - lay.x, y - lay.y);
    if (h?.kind === 'shelf') { trayShelf = h.shelf; trayPage = 0; }
    else if (h?.kind === 'folder') { trayFolder = h.folder; trayPage = 0; }
    else if (h?.kind === 'page') trayPage = Math.max(0, trayPage + h.delta);
    else if (h?.kind === 'cell' && h.cell.kind === 'section' && h.cell.ready) selectPart(h.cell.id);
    else if (h?.kind === 'back') selectPart('case');
  }
});
cvs.addEventListener('pointermove', ev => {
  if (!drag) return;
  const r = cvs.getBoundingClientRect();
  values[drag.key] = Slide.valueFrom(drag.item, ev.clientX - r.left - drag.fx, 0, 100);
});
root.addEventListener('pointerup', () => { drag = null; });

/** @param {string} next */
function selectPart(next) {
  part = next;
  platePage = 0;
  trayPage = 0;
  for (const b of document.querySelectorAll('#controls [data-part]')) {
    b.setAttribute('aria-pressed', String(b.getAttribute('data-part') === next));
  }
  if (next === 'ring') { springs.snap(springs.get('ring', 0, 'ring'), 0); springs.aim('ring', 1, 'ring'); }
}

document.getElementById('controls')?.addEventListener('click', ev => {
  const b = ev.target instanceof Element ? ev.target.closest('[data-part]') : null;
  const next = b?.getAttribute('data-part');
  if (next) selectPart(next);
});
pick.addEventListener('change', () => { platePage = 0; });
sizeBtn.addEventListener('click', () => {
  const on = frame.classList.toggle('phone');
  sizeBtn.setAttribute('aria-pressed', String(on));
});
hcBtn.addEventListener('click', () => {
  highContrast = !highContrast;
  hcBtn.setAttribute('aria-pressed', String(highContrast));
});

let t0 = 0;
/** @param {number} ms */
const tick = ms => {
  requestAnimationFrame(tick);
  const dt = Math.min(0.05, (ms - (t0 || ms)) / 1000);
  t0 = ms;
  spin = (spin + dt * 0.7) % (Math.PI * 2);
  springs.step(dt, false);
  const a = performance.now();
  room.draw(ms / 1000);
  const cost = performance.now() - a;
  stat.textContent = `${frame.clientWidth}×${frame.clientHeight} · ${cost.toFixed(2)} ms · ${room.state.calls || 0} calls`;
};
requestAnimationFrame(tick);
})(window);
