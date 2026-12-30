// Node tests for the 3D Room HUD kit (ui/room/hud/*) without a browser:
// - Plate layout for all 66 things (all controls present, no overlap, >= 44 px, phone <= 50% height, no duplicate group heading)
// - Numerical 1:1 label aspect-ratio check & >= 7:1 WCAG text contrast check
// - Desk plate placement never covers its own thing
// - Hit testing for slide, switch, choice, panel, ring, tray (lid, add, rooms folders, room, mix)
// - Focus order & Escape step-back stack (never leaves room)
// - Springs convergence & reduced-motion snap
// - Menu & action ring verified against the live S88C command graph
// - Frame-time micro-benchmark for layout + springs + 3D emit
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync, existsSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { room } from './machine.mjs';

const HUD_FILES = [
  'ui/room/hud/springs.js',
  'ui/room/hud/sound.js',
  'ui/room/hud/label.js',
  'ui/room/hud/slide.js',
  'ui/room/hud/switch.js',
  'ui/room/hud/choice.js',
  'ui/room/hud/panel.js',
  'ui/room/hud/ring.js',
  'ui/room/hud/tray.js',
  'ui/room/hud/focus.js',
  'ui/room/hud/hud.js',
];

function rectsOverlap(a, b) {
  return a.x < b.x + b.w - 0.5 && a.x + a.w > b.x + 0.5
    && a.y < b.y + b.h - 0.5 && a.y + a.h > b.y + 0.5;
}

function assertNoOverlap(rects, label) {
  for (let i = 0; i < rects.length; ++i) {
    for (let j = i + 1; j < rects.length; ++j) {
      assert(
        !rectsOverlap(rects[i], rects[j]),
        `${label}: overlap between ${rects[i].tag} (${JSON.stringify(rects[i])}) and ${rects[j].tag} (${JSON.stringify(rects[j])})`,
      );
    }
  }
}

const r = await room();
const { w, C, A, T, did } = r;

for (const file of HUD_FILES) {
  vm.runInThisContext(readFileSync(file, 'utf8'), { filename: file });
}

const Springs = w.S88HudSprings;
const Sound = w.S88HudSound;
const Label = w.S88HudLabel;
const Slide = w.S88HudSlide;
assert.equal(w.S88HudThumbs, undefined, 'thumbs.js should be removed');
const Switch = w.S88HudSwitch;
const Choice = w.S88HudChoice;
const Panel = w.S88HudPanel;
const Ring = w.S88HudRing;
const Tray = w.S88HudTray;
const Focus = w.S88HudFocus;
const Hud = w.S88RoomHud;

// -----------------------------------------------------------------------------
// 0. Label 1:1 aspect ratio & >= 7:1 WCAG text contrast
// -----------------------------------------------------------------------------
{
  const sizes = [
    [780, 540], [740, 320], [460, 420], [374, 395], [440, 260],
    [92, 44], [680, 180], [300, 220], [760, 320], [420, 480],
  ];
  for (const dpr of [1, 2, 3]) {
    for (const [sw, sh] of sizes) {
      const tex = Label.sizeFor(sw, sh, dpr);
      const quadAspect = sw / sh;
      const texAspect = tex.w / tex.h;
      const drift = Math.abs(texAspect / quadAspect - 1);
      assert(drift < 0.015, `label aspect stretched at ${sw}x${sh}@${dpr}x -> ${tex.w}x${tex.h} (drift=${drift.toFixed(4)})`);
    }
  }

  for (const hc of [false, true]) {
    const pal = Label.palette(hc);
    assert(Label.contrastRatio(pal.plateInk, pal.plateBg) >= 7.0, `plateInk contrast < 7:1 (hc=${hc})`);
    assert(Label.contrastRatio(pal.plateMuted, pal.plateBg) >= 7.0, `plateMuted contrast < 7:1 (hc=${hc})`);
    assert(Label.contrastRatio(pal.plateInk, pal.brassTag) >= 7.0, `brassTag contrast < 7:1 (hc=${hc})`);
    assert(Label.contrastRatio(pal.plateInk, pal.ivoryTag) >= 7.0, `ivoryTag contrast < 7:1 (hc=${hc})`);
    assert(Label.contrastRatio(pal.ink, pal.caseBg) >= 7.0, `case ink contrast < 7:1 (hc=${hc})`);
    assert(Label.contrastRatio(pal.muted, pal.caseBg) >= 7.0, `case muted contrast < 7:1 (hc=${hc})`);
    assert(Label.contrastRatio(pal.darkInk, '#ebe6da') >= 7.0, `up choice key contrast < 7:1 (hc=${hc})`);
    assert(Label.contrastRatio(pal.keyOnInk, '#22252b') >= 7.0, `pressed choice key contrast < 7:1 (hc=${hc})`);
  }
}

// -----------------------------------------------------------------------------
// 1. Plate layout for EVERY thing we have (desk + phone upright & landscape)
// -----------------------------------------------------------------------------
const VIEWPORTS = [
  { name: 'desk', w: 1440, h: 900 },
  { name: 'phone-portrait', w: 390, h: 844 },
  { name: 'phone-landscape', w: 844, h: 390 },
  { name: 'phone-small', w: 360, h: 640 },
];

assert(T.THINGS.length >= 60, `expected all things, got ${T.THINGS.length}`);
let totalPlatesChecked = 0;
let totalControlsChecked = 0;

for (const k of T.THINGS) {
  const thing = { slot: 0, kind: k.id, x: 0, y: 0, turn: 0, set: {} };
  const spec = Panel.specFor(k, thing, T);
  assert.equal(spec.dialCount, k.dials.length, `${k.id}: spec dropped dials`);

  for (const vp of VIEWPORTS) {
    const first = Panel.layout(spec, vp, 0);
    totalPlatesChecked++;
    assert(first.w <= vp.w - 16, `${k.id} @ ${vp.name}: plate wider than viewport (${first.w} > ${vp.w - 16})`);
    if (first.phone) {
      assert(first.h <= Math.floor(vp.h * 0.50), `${k.id} @ ${vp.name}: phone plate ${first.h}px exceeds 50% of ${vp.h}px`);
    }

    const tex = Label.sizeFor(first.w, first.h, 2);
    assert(Math.abs((tex.w / tex.h) / (first.w / first.h) - 1) < 0.015, `${k.id} @ ${vp.name}: plate label aspect mismatch`);

    const seenIds = new Set();
    for (let p = 0; p < first.pageCount; ++p) {
      const lay = Panel.layout(spec, vp, p);
      const boxes = [];

      assert(lay.dragRect.w >= 44 && lay.dragRect.h >= 44, `${k.id} @ ${vp.name}: dragRect < 44px`);
      boxes.push({ ...lay.dragRect, tag: 'drag' });
      for (const b of lay.headButtons) {
        assert(b.w >= 44 && b.h >= 44, `${k.id} @ ${vp.name}: head button ${b.id} < 44px (${b.w}x${b.h})`);
        boxes.push({ ...b, tag: 'head:' + b.id });
      }
      for (const tab of lay.tabs) {
        assert(tab.w >= 44 && tab.h >= 44, `${k.id} @ ${vp.name}: tab ${tab.index} < 44px (${tab.w}x${tab.h})`);
        assert(tab.x >= 0 && tab.x + tab.w <= lay.w + 0.5, `${k.id} @ ${vp.name}: tab ${tab.index} overflows plate width`);
        boxes.push({ ...tab, tag: 'tab:' + tab.index + ':' + tab.label });
      }
      // On phone single-group tabs avoid duplicating the active tab; on desk EVERY group keeps its engraved heading!
      const activeTab = lay.tabs.find(t => t.active);
      if (lay.phone && activeTab && lay.headings.length && activeTab.groups?.length === 1) {
        assert.notEqual(
          lay.headings[0].title.toLowerCase(),
          activeTab.label.toLowerCase(),
          `${k.id} @ ${vp.name} p${p}: duplicate group heading "${lay.headings[0].title}" under active single-group phone tab`,
        );
      }
      if (!lay.phone && lay.items.length) {
        assert(lay.headings.length >= 1, `${k.id} @ ${vp.name} p${p}: desk page must keep its engraved group heading(s)`);
      }
      for (const tab of lay.tabs) {
        assert(!/^more$/i.test(tab.label) && !tab.label.includes('·'), `${k.id} @ ${vp.name}: forbidden tab label "${tab.label}"`);
      }
      for (const hd of lay.headings) boxes.push({ ...hd, tag: 'head:' + hd.title });
      for (const it of lay.items) {
        seenIds.add(it.id);
        totalControlsChecked++;
        assert(it.w >= 44 && it.h >= 44, `${k.id}.${it.id} @ ${vp.name}: target < 44px (${it.w}x${it.h})`);
        assert(it.x >= 0 && it.x + it.w <= lay.w + 0.5, `${k.id}.${it.id} @ ${vp.name}: out of horizontal bounds`);
        assert(it.y >= 0 && it.y + it.h <= lay.h + 0.5, `${k.id}.${it.id} @ ${vp.name}: out of vertical bounds (${it.y + it.h} > ${lay.h})`);
        boxes.push({ ...it, tag: 'item:' + it.id });

        if (it.type === 'choice') {
          const keys = Choice.keyRects(it, it.marks);
          assert.equal(keys.length, it.marks.length, `${k.id}.${it.id}: missing choice keys`);
          for (const key of keys) {
            assert(key.w >= 44 && key.h >= 44, `${k.id}.${it.id} choice ${key.label} @ ${vp.name}: key < 44px (${key.w}x${key.h})`);
            assert(key.x >= it.x - 0.5 && key.x + key.w <= it.x + it.w + 0.5, `${k.id}.${it.id}: choice key overflows width`);
            assert(key.y >= it.y - 0.5 && key.y + key.h <= it.y + it.h + 0.5, `${k.id}.${it.id}: choice key overflows height`);
            const needText = Label.measure(key.label, 12, 700).width + 8;
            if (needText <= it.w) {
              assert(key.w >= needText, `${k.id}.${it.id} choice "${key.label}" @ ${vp.name}: truncated (${key.w} < ${needText})`);
            }
          }
          assertNoOverlap(keys.map(q => ({ ...q, tag: 'key:' + q.index })), `${k.id}.${it.id} choices @ ${vp.name}`);
        }
      }
      assertNoOverlap(boxes, `${k.id} page ${p} @ ${vp.name}`);
    }

    assert.equal(seenIds.size, spec.totalControls, `${k.id} @ ${vp.name}: missing controls across pages (${seenIds.size}/${spec.totalControls})`);
    for (const d of k.dials) {
      assert(seenIds.has(d.id), `${k.id} @ ${vp.name}: missing dial ${d.id}`);
    }
    // No group may ever be named "More", and titles use sentence case (first word large only).
    for (const g of spec.groups) {
      assert(!/^more$/i.test(g.title), `${k.id}: forbidden group name "${g.title}"`);
    }
    assert(!/[A-Z]/.test(spec.title.slice(1).replace(/\b(TV|EQ|FM|HP|LP|LFO|MIDI|BPM|ON|OFF)\b/g, '')), `${k.id}: title "${spec.title}" not sentence case`);
  }
}

// Piano-specific checks: named groups (no "More"), desk keeps THE PEDALS heading & single-word tabs, LID is a 4-position lever
{
  const pianoSpec = Panel.specFor(T.kind('piano'), { slot: 0, kind: 'piano', set: {} }, T, { table: T.state(T.START[0]), song: r.M.song, A });
  assert.equal(pianoSpec.title, 'Prepared piano', 'Piano title must use sentence case');
  assert(!pianoSpec.groups.some(g => g.title === 'More'), 'Piano must have no "More" group');
  for (const name of ['Made of', 'Player', 'Cords', 'Water']) {
    assert(pianoSpec.groups.some(g => g.title === name), `Piano should expose "${name}" group`);
  }
  const desk0 = Panel.layout(pianoSpec, { w: 1440, h: 900 }, 0);
  assert(desk0.headings.some(hd => /pedals/i.test(hd.title)), 'Desk Piano page 0 must keep THE PEDALS heading');
  for (const tab of desk0.tabs) {
    assert(!tab.label.includes('·') && tab.label !== 'More', `Desk Piano tab "${tab.label}" must be a single group name`);
  }
  const lidCtrl = desk0.items.find(it => it.id === 'LID');
  assert(lidCtrl && lidCtrl.lever === true, 'Piano LID control should use 4-position mechanical lever');
  assert.equal(Choice.leverValueFrom(lidCtrl, lidCtrl.marks, lidCtrl.x), 0);
  assert.equal(Choice.leverValueFrom(lidCtrl, lidCtrl.marks, lidCtrl.x + lidCtrl.w), 100);
}

// Round 6 & 7: Post-tone() material depth + EVERY 3D key, ring, title, & tab >= 7:1 contrast!
{
  const M = Label.HUD_MAT;
  const feltHex = Label.toneOf(M.drawerFelt, 'damperFelt');
  const walnutHex = Label.toneOf(M.walnut, 'walnut');
  const walnutDarkHex = Label.toneOf(M.walnutDark, 'walnut');
  const beechHex = Label.toneOf(M.beech, 'beech');
  const feltLum = Label.luminance(feltHex);
  assert(feltLum >= 0.10 && feltLum <= 0.18, `drawerFelt post-tone ${feltHex} luminance ${feltLum.toFixed(3)} out of Round 4 warm-grey range`);
  assert(Label.luminance(walnutHex) < 0.09, `walnut post-tone ${walnutHex} too pale`);
  assert(Label.luminance(beechHex) < 0.35, `beech post-tone ${beechHex} too pale`);

  const pal = Label.palette(false);
  for (const kind of ['add', 'rooms', 'room', 'mix', 'film', 'songs']) {
    const bgHex = Tray.titleSurfaceHex(kind);
    const titleInk = (kind === 'rooms' || kind === 'songs') ? pal.plateInk : pal.ink;
    const ratio = Label.contrastRatio(titleInk, bgHex);
    assert(ratio >= 7.0, `title contrast for "${kind}" is ${ratio.toFixed(2)} < 7:1 (${titleInk} on ${bgHex})`);
  }
  assert(Label.contrastRatio(pal.ink, walnutDarkHex) >= 7.0, `Sample drawer walnutDark rail ${walnutDarkHex} contrast < 7:1`);

  // Every 3D choice key (chosen dark Bakelite & unchosen ivory) and ring badge through toneOf()!
  const keyUpHex = Label.toneOf(Choice.KEY_UP, 'plain');
  const keyHoverHex = Label.toneOf(Choice.KEY_HOVER, 'plain');
  const keyDownHex = Label.toneOf(Choice.KEY_DOWN, 'plain');
  assert(keyUpHex !== '#ffffff' && Label.luminance(keyUpHex) < 0.85, `unchosen 3D key ${keyUpHex} is blown-out pure white`);
  assert(Label.contrastRatio(Label.toneHex(pal.darkInk), keyUpHex) >= 7.0, `unchosen 3D key contrast < 7:1 (${pal.darkInk} on ${keyUpHex})`);
  assert(Label.contrastRatio(Label.toneHex(pal.darkInk), keyHoverHex) >= 7.0, `hover 3D key contrast < 7:1 (${pal.darkInk} on ${keyHoverHex})`);
  assert(Label.contrastRatio(Label.toneHex(pal.keyOnInk), keyDownHex) >= 7.0, `chosen 3D key contrast < 7:1 (${pal.keyOnInk} on ${keyDownHex})`);

  // Ring enamel badges through toneOf()
  const ringIvoryHex = Label.toneOf(Ring.ENAMEL_IVORY, 'plain');
  const ringRedHex = Label.toneOf(Ring.ENAMEL_RED, 'plain');
  const ringRedOnHex = Label.toneOf(Ring.ENAMEL_RED_ACTIVE, 'plain');
  assert(Label.contrastRatio(Label.toneHex(pal.plateInk), ringIvoryHex) >= 7.0, `ring ivory contrast < 7:1 (${ringIvoryHex})`);
  assert(Label.contrastRatio(Label.toneHex(pal.ink), ringRedHex) >= 7.0, `ring red contrast < 7:1 (${ringRedHex})`);
  assert(Label.contrastRatio(Label.toneHex(pal.ink), ringRedOnHex) >= 7.0, `ring active red contrast < 7:1 (${ringRedOnHex})`);

  // Round 8 #2: Measure ACTUAL drawn colour after full light + specular + clearcoat + reflection (`litColourOf`)
  // for EVERY chosen AND unchosen key across ALL 5 studio light environments (including peak phone lamp glare!).
  assert.notEqual(Choice.KEY_DOWN_MAT, 'dark', 'chosen key must use matte material, not glossy bakelite');
  for (const env of Label.LIGHT_ENVS) {
    const upDrawn = Label.litColourOf(Choice.KEY_UP, Choice.KEY_UP_MAT, env);
    const hoverDrawn = Label.litColourOf(Choice.KEY_HOVER, Choice.KEY_UP_MAT, env);
    const downDrawn = Label.litColourOf(Choice.KEY_DOWN, Choice.KEY_DOWN_MAT, env);
    const upRatio = Label.contrastRatio(Label.toneHex(pal.darkInk), upDrawn);
    const hoverRatio = Label.contrastRatio(Label.toneHex(pal.darkInk), hoverDrawn);
    const downRatio = Label.contrastRatio(Label.toneHex('#fffdf7'), downDrawn);
    assert(upRatio >= 7.0, `unchosen key @ ${env.id} contrast ${upRatio.toFixed(2)} < 7:1 (${upDrawn})`);
    assert(hoverRatio >= 7.0, `hover key @ ${env.id} contrast ${hoverRatio.toFixed(2)} < 7:1 (${hoverDrawn})`);
    assert(downRatio >= 7.0, `chosen key ("Wood") @ ${env.id} contrast ${downRatio.toFixed(2)} < 7:1 (${downDrawn})`);
  }

  // All 2D tab surfaces (active & inactive on drawer, book, mix, plate) through toneHex()!
  for (const [fg, bg, label] of [
    [pal.plateInk, pal.ivoryTag, 'drawer active tab'],
    [pal.ink, '#2b2926', 'drawer inactive tab'],
    [pal.ink, '#231f1b', 'book/mix active tab'],
    [pal.plateInk, '#e5dac4', 'book/mix inactive tab'],
    [pal.keyOnInk, '#1b1d22', 'plate active tab'],
    [pal.plateInk, pal.plateBg, 'plate inactive tab'],
  ]) {
    const tfg = Label.toneHex(fg), tbg = Label.toneHex(bg);
    const ratio = Label.contrastRatio(tfg, tbg);
    assert(ratio >= 7.0, `${label} post-toneHex contrast ${ratio.toFixed(2)} < 7:1 (${tfg} on ${tbg})`);
  }
}

// Round 6 + Round 9: ALL 71 kinds + clockwork machines + 47 drawn synths fitted strictly inside their Sample drawer recess (>= 6% margin, feet above nameplate) at desk & phone
{
  const viewports = [
    { name: 'desk', w: 1440, h: 900, fov: 0.72 },
    { name: 'phone', w: 390, h: 844, fov: 0.86 },
  ];
  const shelves = Tray.addShelves(T, C);
  let fittedCount = 0;
  for (const vp of viewports) {
    const scTray = (Math.tan(vp.fov * 0.5) * (48 - 1.5) * 2) / vp.h;
    for (const sh of shelves) {
      const first = Tray.layout({ section: 'add', shelf: sh.id, page: 0 }, vp, T, C);
      const pages = first.pager ? first.pager.pageCount : 1;
      for (let p = 0; p < pages; ++p) {
        const lay = Tray.layout({ section: 'add', shelf: sh.id, page: p }, vp, T, C);
        const tabBottom = lay.tabs.reduce((m, t) => Math.max(m, t.y + t.h), 0);
        for (const c of lay.cells) {
          const k = c.repKind ? { id: c.repKind, size: c.size, faces: c.faces } : T.kind(c.id);
          const fit = Tray.fitMini(k, c, lay, scTray);
          const mX = fit.recess.rw * 0.06 - 0.5;
          const mY = fit.recess.rh * 0.06 - 0.5;
          assert(fit.projected.minU >= fit.recess.rx0 + mX, `${c.id} @ ${vp.name}: overhangs left margin (${fit.projected.minU.toFixed(1)} < ${(fit.recess.rx0 + mX).toFixed(1)})`);
          assert(fit.projected.maxU <= fit.recess.rx1 - mX, `${c.id} @ ${vp.name}: overhangs right margin (${fit.projected.maxU.toFixed(1)} > ${(fit.recess.rx1 - mX).toFixed(1)})`);
          assert(fit.projected.minV >= fit.recess.ry0 + mY, `${c.id} @ ${vp.name}: overhangs top margin (${fit.projected.minV.toFixed(1)} < ${(fit.recess.ry0 + mY).toFixed(1)})`);
          assert(fit.projected.minV > tabBottom, `${c.id} @ ${vp.name}: sticks over index tabs (${fit.projected.minV.toFixed(1)} <= ${tabBottom})`);
          assert(fit.projected.maxV <= fit.recess.ry1 - mY, `${c.id} @ ${vp.name}: overhangs bottom margin (${fit.projected.maxV.toFixed(1)} > ${(fit.recess.ry1 - mY).toFixed(1)})`);
          assert(fit.projected.maxV < fit.nameplateTop, `${c.id} @ ${vp.name}: feet cover nameplate (${fit.projected.maxV.toFixed(1)} >= ${fit.nameplateTop})`);
          const fill = Math.max((fit.projected.maxU - fit.projected.minU) / fit.recess.rw, (fit.projected.maxV - fit.projected.minV) / fit.recess.rh);
          assert(fill > 0.75, `${c.id} @ ${vp.name}: too small in its drawer (${fill.toFixed(2)})`);
          fittedCount++;
        }
      }
    }
  }
  const clockworkCount = T.START.filter(p => p.folder === 'clockwork').length;
  const wholesCount = w.S88Wholes?.ALL?.length || 0;
  const extraVoices = w.S88.SINGERS.length - 2; // two bodies serve all six voices
  const expectedItems = extraVoices + (wholesCount ? (T.THINGS.length - 1 + wholesCount + clockworkCount) : (T.THINGS.length + clockworkCount));
  assert(clockworkCount >= 8, 'expected clockwork machine sets in T.START');
  assert.equal(fittedCount, expectedItems * 2, `expected all things + drawn synths + clockwork machines fitted at both sizes, got ${fittedCount}`);

  // Piano must be posed from the keys' side in 3/4 view (never end-on!)
  const pYaw = Tray.bestTurn(T.kind('piano'));
  assert(-Math.sin(pYaw) > 0.5 && -Math.cos(pYaw) < -0.5, `piano bestTurn (${pYaw}) must face keys front-left toward viewer`);
}

// Round 9 #2: Synths shelf offers all app drawn synths by exact app-shown name (zero brand names) with existing rendered fronts & clear openings
{
  const wholes = w.S88Wholes?.ALL || [];
  assert(wholes.length >= 40, `expected all drawn synths from S88Wholes.ALL, got ${wholes.length}`);
  const shelf = Tray.addShelves(T, C).find(s => s.id === 'synths'), synthsShelf = shelf && { ...shelf, items: shelf.items.filter(q => q.id !== 'speaker') }; // (the loudspeaker for any other track is there too)
  assert(synthsShelf, 'Synths shelf missing');
  assert.equal(synthsShelf.items.length, wholes.length, 'Synths shelf must offer every drawn synth');
  const BRANDS = /\b(moog|yamaha|roland|korg|casio|oberheim|arp|buchla|prophet|juno|dx7|cz-?101|solina|mellotron|vcs3|ems|ppg|kawai)\b/i;
  for (let i = 0; i < wholes.length; ++i) {
    const it = synthsShelf.items[i];
    assert.equal(it.title, String(wholes[i].title).trim(), `synth ${it.id} must use exact app title`);
    assert(!BRANDS.test(it.title), `synth title "${it.title}" must not contain a brand name`);
    assert(it.imgPath && it.imgPath.startsWith('kit/shelf/rack-'), `synth ${it.id} must specify rendered front imgPath`);
    assert(existsSync('ui/' + it.imgPath), `rendered front missing on disk: ui/${it.imgPath}`);
  }
  // Verify paintFace cuts clean transparent openings over every synth front photo (never paints opaque over them!)
  for (const vp of [{ w: 1440, h: 900 }, { w: 390, h: 844 }]) {
    const lay = Tray.layout({ section: 'add', shelf: 'synths', page: 0 }, vp, T, C);
    const ops = [];
    const recCtx = {
      fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: 'left', textBaseline: 'alphabetic',
      clearRect(x, y, rw, rh) { ops.push({ op: 'clear', x, y, w: rw, h: rh }); },
      fillRect(x, y, rw, rh) { ops.push({ op: 'fill', x, y, w: rw, h: rh }); },
      strokeRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {}, fillText() {},
      createLinearGradient() { return { addColorStop() {} }; },
      measureText(s) { return { width: String(s || '').length * 7 }; },
    };
    Tray.paintFace(recCtx, lay.w, lay.h, Label.palette(false), lay, {});
    for (const c of lay.cells.filter(q => q.id !== 'speaker')) {
      const pr = Tray.photoRect(c);
      const lastClear = ops.findLastIndex(o => o.op === 'clear' && o.x <= pr.x && o.y <= pr.y && o.x + o.w >= pr.x + pr.w && o.y + o.h >= pr.y + pr.h);
      assert(lastClear >= 0, `synth ${c.id}: photo opening not cleared in paintFace`);
      const paintedAfter = ops.slice(lastClear + 1).some(o => o.op === 'fill' && o.x < pr.x + pr.w && o.x + o.w > pr.x && o.y < pr.y + pr.h && o.y + o.h > pr.y);
      assert(!paintedAfter, `synth ${c.id}: opaque fill painted over photo opening!`);
    }
  }
}

// Round 9 #4: Headers & tabs stay 100% still across pages/tabs for Add, Rooms, Walls & air, Mix, Film, Songs, AND all Adjust plates
{
  const multiSong = {
    name: 'Long Song',
    tracks: r.M.song.tracks,
    sections: Array.from({ length: 14 }, (_, i) => ({ name: 'Part ' + (i + 1), bars: 8 })),
  };
  const extras = { tableState: A.tabletop(), song: multiSong, A, C };
  for (const vp of [{ name: 'phone', w: 390, h: 844 }, { name: 'desk', w: 1440, h: 900 }]) {
    // Add: all shelves & pages
    const shelves = Tray.addShelves(T, C);
    const add0 = Tray.layout({ section: 'add', shelf: shelves[0].id, page: 0 }, vp, T, C, T.START, extras);
    for (const sh of shelves) {
      const first = Tray.layout({ section: 'add', shelf: sh.id, page: 0 }, vp, T, C, T.START, extras);
      const pages = first.pager?.pageCount || 1;
      for (let pg = 0; pg < pages; ++pg) {
        const l = Tray.layout({ section: 'add', shelf: sh.id, page: pg }, vp, T, C, T.START, extras);
        assert.equal(l.x, add0.x, `add ${vp.name} ${sh.id} p${pg}: x moved`);
        assert.equal(l.y, add0.y, `add ${vp.name} ${sh.id} p${pg}: y moved`);
        assert.equal(l.backBtn.y, add0.backBtn.y, `add ${vp.name} ${sh.id} p${pg}: backBtn moved`);
        assert.equal(l.closeBtn.y, add0.closeBtn.y, `add ${vp.name} ${sh.id} p${pg}: closeBtn moved`);
        for (let i = 0; i < l.tabs.length; ++i) {
          assert.equal(l.tabs[i].x, add0.tabs[i].x, `add ${vp.name} tab ${i} x moved`);
          assert.equal(l.tabs[i].y, add0.tabs[i].y, `add ${vp.name} tab ${i} y moved`);
          assert.equal(l.tabs[i].w, add0.tabs[i].w, `add ${vp.name} tab ${i} w moved`);
        }
      }
    }
    // Rooms: all folders & pages
    const folders = Tray.roomFolders(T, T.START);
    const rm0 = Tray.layout({ section: 'rooms', folder: folders[0].id, page: 0 }, vp, T, C, T.START, extras);
    for (const fo of folders) {
      const first = Tray.layout({ section: 'rooms', folder: fo.id, page: 0 }, vp, T, C, T.START, extras);
      const pages = first.pager?.pageCount || 1;
      for (let pg = 0; pg < pages; ++pg) {
        const l = Tray.layout({ section: 'rooms', folder: fo.id, page: pg }, vp, T, C, T.START, extras);
        assert.equal(l.x, rm0.x, `rooms ${vp.name} ${fo.id} p${pg}: x moved`);
        assert.equal(l.y, rm0.y, `rooms ${vp.name} ${fo.id} p${pg}: y moved`);
        for (let i = 0; i < l.tabs.length; ++i) {
          assert.equal(l.tabs[i].x, rm0.tabs[i].x, `rooms ${vp.name} tab ${i} x moved`);
          assert.equal(l.tabs[i].y, rm0.tabs[i].y, `rooms ${vp.name} tab ${i} y moved`);
        }
      }
    }
    // Walls & air, Mix (Levels & In room), Film, Songs across all pages
    for (const sec of ['room', 'mix', 'film', 'songs']) {
      const ref = Tray.layout({ section: sec, mixTab: 'levels', page: 0 }, vp, T, C, T.START, extras);
      for (const mixTab of sec === 'mix' ? ['levels', 'list'] : ['levels']) {
        const first = Tray.layout({ section: sec, mixTab, page: 0 }, vp, T, C, T.START, extras);
        const pages = first.pager?.pageCount || 1;
        for (let pg = 0; pg < pages; ++pg) {
          const l = Tray.layout({ section: sec, mixTab, page: pg }, vp, T, C, T.START, extras);
          assert.equal(l.x, ref.x, `${sec} ${vp.name} ${mixTab} p${pg}: x moved`);
          assert.equal(l.y, ref.y, `${sec} ${vp.name} ${mixTab} p${pg}: y moved`);
          assert.equal(l.backBtn.y, ref.backBtn.y, `${sec} ${vp.name}: backBtn moved`);
          assert.equal(l.closeBtn.y, ref.closeBtn.y, `${sec} ${vp.name}: closeBtn moved`);
          for (let i = 0; i < l.tabs.length; ++i) {
            assert.equal(l.tabs[i].x, ref.tabs[i].x, `${sec} ${vp.name} tab ${i} x moved`);
            assert.equal(l.tabs[i].y, ref.tabs[i].y, `${sec} ${vp.name} tab ${i} y moved`);
          }
        }
      }
    }
    // Plates: every multi-page thing keeps header, tabs, width, and stableH 100% still across all pages
    for (const k of T.THINGS) {
      const spec = Panel.specFor(k, { slot: 0, kind: k.id, set: {}, _table: extras.tableState }, T, { table: extras.tableState, song: multiSong, A });
      const l0 = Panel.layout(spec, vp, 0);
      for (let pg = 1; pg < l0.pageCount; ++pg) {
        const lp = Panel.layout(spec, vp, pg);
        assert.equal(lp.w, l0.w, `plate ${k.id} ${vp.name} p${pg}: w changed`);
        assert.equal(lp.stableH, l0.stableH, `plate ${k.id} ${vp.name} p${pg}: stableH changed`);
        assert.equal(lp.tabs.length, l0.tabs.length, `plate ${k.id} ${vp.name} p${pg}: tab count changed`);
        for (let i = 0; i < lp.tabs.length; ++i) {
          assert.equal(lp.tabs[i].x, l0.tabs[i].x, `plate ${k.id} ${vp.name} p${pg} tab ${i} x moved`);
          assert.equal(lp.tabs[i].y, l0.tabs[i].y, `plate ${k.id} ${vp.name} p${pg} tab ${i} y moved`);
          assert.equal(lp.tabs[i].w, l0.tabs[i].w, `plate ${k.id} ${vp.name} p${pg} tab ${i} w moved`);
        }
        for (let i = 0; i < lp.headButtons.length; ++i) {
          assert.equal(lp.headButtons[i].x, l0.headButtons[i].x, `plate ${k.id} ${vp.name} headBtn ${i} x moved`);
          assert.equal(lp.headButtons[i].y, l0.headButtons[i].y, `plate ${k.id} ${vp.name} headBtn ${i} y moved`);
        }
      }
    }
  }
}

// Round 6: Phone tab grid equal width & vertical alignment (drawer & proof book), Singers tab next to Robots
{
  const shelfIds = Tray.SHELVES.map(s => s.id);
  const rIdx = shelfIds.indexOf('robots');
  const sIdx = shelfIds.indexOf('singers');
  assert.equal(sIdx, rIdx + 1, 'Singers tab must stand right next to Robots');
  const singersShelf = Tray.addShelves(T, C).find(s => s.id === 'singers');
  const expectedSingers = T.THINGS.filter(k => k.shelf === 'singers').map(k => k.id).sort();
  const bodies = new Set(singersShelf.items.map(i => i.args.kind));
  assert.deepEqual([...bodies].sort(),expectedSingers,'Singers tab must hold all singing bodies');

  const phoneVp = { w: 390, h: 844 };
  for (const st of [{ section: 'add', shelf: 'pianos', page: 0 }, { section: 'rooms', folder: 'first', page: 0 }]) {
    const lay = Tray.layout(st, phoneVp, T, C);
    const w0 = lay.tabs[0].w;
    for (const tab of lay.tabs) {
      assert.equal(tab.w, w0, `${st.section} phone tab "${tab.label}" width ${tab.w} != ${w0} (ragged row!)`);
    }
    const row0 = lay.tabs.filter(t => t.row === 0);
    const row1 = lay.tabs.filter(t => t.row === 1);
    assert(row1.length > 0, `${st.section} on phone should span 2 aligned rows`);
    for (let c = 0; c < row1.length; ++c) {
      assert.equal(row1[c].x, row0[c].x, `${st.section} phone row 1 col ${c} x=${row1[c].x} misaligned with row 0 x=${row0[c].x}`);
    }
  }
}

// Round 8 #1: Effects strip reads S88.LABS dynamically (no removed PLATE/ROOM/HALL/TAPE/DELAY/CHORUS)
// and every offered lab name is accepted by insert.add for every thing that has a track.
{
  if (A.tabletopTrack() < 0) C.exec('room.use', { preset: 'piano-prepared' });
  const liveLabs = Object.keys(w.S88.LABS);
  assert(liveLabs.length >= 7, 'S88.LABS must provide the active labs');
  const hostTrack = A.tabletopTrack();
  assert(hostTrack >= 0, 'test room must have a tabletop host track');
  let trackedThings = 0;
  for (const k of T.THINGS) {
    const spec = Panel.specFor(k, { slot: 0, kind: k.id, x: 0, y: 0, set: {} }, T, { table: A.tabletop(), song: w.S88.song, A, C });
    const fxGroup = spec.groups.find(g => g.title === 'Effects');
    if (!fxGroup) continue;
    trackedThings++;
    const addFx = fxGroup.items.find(it => it.command === 'insert.add');
    assert(addFx, `${k.id}: Effects group must offer Add effect`);
    assert.deepEqual(addFx.labTypes, liveLabs, `${k.id}: Effects must offer exact S88.LABS list`);
    for (const oldName of ['PLATE', 'ROOM', 'HALL', 'TAPE', 'DELAY', 'CHORUS']) {
      assert(!addFx.labTypes.includes(oldName), `${k.id}: removed effect ${oldName} must not be offered`);
    }
    for (const lab of addFx.labTypes) {
      assert.equal(C.when('insert.add', { t: addFx.fxTrack, type: lab }), true, `${k.id}: insert.add rejected offered lab ${lab}`);
    }
  }
  assert(trackedThings >= 15, `expected many things with tracks to expose Effects, got ${trackedThings}`);

  // Dynamic future-lab check: adding a lab to LABS context automatically appears without hardcoding
  const futureSpec = Panel.specFor(T.kind('piano'), { slot: 0, kind: 'piano', x: 0, y: 0, set: {} }, T, {
    table: A.tabletop(), song: w.S88.song, A,
    C: { when: () => true },
    LABS: { ...w.S88.LABS, FUTURELAB: {} },
  });
  const futureAdd = futureSpec.groups.find(g => g.title === 'Effects').items.find(it => it.command === 'insert.add');
  assert(futureAdd.labTypes.includes('FUTURELAB'), 'Effects strip must read S88.LABS dynamically, never hardcoded');
}

// Round 8 #5: Desk plates must NEVER squeeze a lone group in column 0 beside an empty column 1 (e.g. THE PEDALS)
{
  const deskVp = { w: 1440, h: 900 };
  const pianoSpec = Panel.specFor(T.kind('piano'), { slot: 0, kind: 'piano', x: 0, y: 0, set: {} }, T, { table: A.tabletop(), song: w.S88.song, A, C });
  const pianoLay = Panel.layout(pianoSpec, deskVp, 0);
  const fullW = pianoLay.w - 28;
  for (const pedalId of ['SOFT', 'SOSTENUTO', 'PEDAL']) {
    const it = pianoLay.items.find(q => q.id === pedalId);
    assert(it, `Piano desk page 0 must contain ${pedalId}`);
    assert.equal(it.w, fullW, `Piano ${pedalId} must span full width (${fullW} px), not squeezed ${it.w} px`);
  }
  for (const k of T.THINGS) {
    const spec = Panel.specFor(k, { slot: 0, kind: k.id, x: 0, y: 0, set: {} }, T, { table: A.tabletop(), song: w.S88.song, A, C });
    const lay0 = Panel.layout(spec, deskVp, 0);
    for (let p = 0; p < lay0.pageCount; ++p) {
      const lay = Panel.layout(spec, deskVp, p);
      const fw = lay.w - 28;
      const rightItems = lay.items.filter(it => it.x > lay.w * 0.4);
      if (rightItems.length === 0) {
        for (const it of lay.items) {
          assert.equal(it.w, fw, `${k.id} desk page ${p} item ${it.id}: lone column must use full width (${fw}), got ${it.w}`);
        }
      }
    }
  }
}

{
  const baseLay = Tray.layout({ section: 'room', page: 0 }, { w: 1440, h: 900 }, T, C, null, { tableState: A.tabletop() });
  assert(!baseLay.controls.some(c => c.id === 'frailty'), 'Frailty must not appear when state has no frailty');

  const withFrailty = { ...A.tabletop(), frailty: 40 };
  const frailtyLayout = Tray.layout({ section: 'room', page: 0 }, { w: 1440, h: 900 }, T, C, null, { tableState: withFrailty });
  const allRoomCtrls = [];
  const pCount = frailtyLayout.pager ? frailtyLayout.pager.pageCount : 1;
  for (let p = 0; p < pCount; ++p) {
    allRoomCtrls.push(...Tray.layout({ section: 'room', page: p }, { w: 1440, h: 900 }, T, C, null, { tableState: withFrailty }).controls);
  }
  const fIdx = allRoomCtrls.findIndex(c => c.id === 'frailty');
  assert(fIdx >= 0 && allRoomCtrls[fIdx].name === 'Frailty' && allRoomCtrls[fIdx].shown === '40%', 'Frailty must appear when state has frailty');
}

// Round 6: k.breaks without k.wears (cello, guitar, pane) expose room.mend & room.scars, plus k.made -> room.make
{
  for (const id of ['cello', 'guitar', 'pane']) {
    const k = T.kind(id);
    assert(k.breaks && !k.wears, `${id} should be a breaking non-wearing kind`);
    const spec = Panel.specFor(k, { slot: 0, kind: id, x: 0, y: 0, set: {} }, T);
    const items = spec.groups.flatMap(g => g.items);
    assert(items.some(it => it.command === 'room.mend'), `${id} plate must expose room.mend`);
    assert(items.some(it => it.command === 'room.scars'), `${id} plate must expose room.scars`);
    const actions = Ring.actionsFor({ slot: 0, kind: id, turn: 0, set: {} }, T, null, null);
    assert(actions.some(a => a.command === 'room.mend'), `${id} ring must expose room.mend`);
  }
  for (const id of ['guitar', 'marimba', 'piano', 'snare', 'trombone']) {
    const spec = Panel.specFor(T.kind(id), { slot: 0, kind: id, x: 0, y: 0, set: {} }, T);
    const items = spec.groups.flatMap(g => g.items);
    assert(items.some(it => it.command === 'room.make'), `${id} plate must expose room.make materials`);
  }
}

// Procedural interface sound model: ON by default, silent while playing OR recording, one-switch off
{
  let playing = false, recording = false;
  const sfx = Sound.make({ isPlaying: () => playing, isRecording: () => recording });
  assert.equal(sfx.enabled, true, 'interface sounds must be ON by default');
  assert(Sound.speedOf('brass') > 3000 && Sound.speedOf('walnut') > 3000);
  assert.equal(sfx.play('caseOpen', 0), true);
  assert.equal(sfx.recent().at(-1).kind, 'caseOpen');
  playing = true;
  assert.equal(sfx.play('detent', 0.2), false, 'interface sounds must be silent while a song plays');
  playing = false;
  recording = true;
  assert.equal(sfx.play('detent', 0.2), false, 'interface sounds must be silent while recording');
  recording = false;
  sfx.setEnabled(false);
  assert.equal(sfx.play('paper', 0), false, 'interface sounds must mute when disabled');
  sfx.setEnabled(true);
  assert.equal(sfx.play('reel', 0.4), true);
  sfx.off();
}

// Round 5: Proof-book openings, Score parts only, Editing table no empty nag, Sample drawer 6/4 & tab contrast, Focus contrast
{
  const makePixelCtx = (wPx, hPx) => {
    const alpha = new Uint8Array(wPx * hPx);
    const texts = [];
    const fills = [];
    const fillBox = (x, y, rw, rh, val) => {
      const x0 = Math.max(0, Math.floor(x)), y0 = Math.max(0, Math.floor(y));
      const x1 = Math.min(wPx, Math.ceil(x + rw)), y1 = Math.min(hPx, Math.ceil(y + rh));
      for (let py = y0; py < y1; ++py) for (let px = x0; px < x1; ++px) alpha[py * wPx + px] = val;
    };
    return {
      alpha, texts, fills,
      fillStyle: '#000000', strokeStyle: '#000000', lineWidth: 1, font: '', textAlign: 'left', textBaseline: 'alphabetic',
      createLinearGradient() { return { addColorStop() {} }; },
      clearRect(x, y, rw, rh) { fillBox(x, y, rw, rh, 0); },
      fillRect(x, y, rw, rh) {
        if (typeof this.fillStyle === 'string' && this.fillStyle.startsWith('#')) {
          fills.push({ x, y, w: rw, h: rh, col: this.fillStyle });
        }
        fillBox(x, y, rw, rh, 255);
      },
      strokeRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {},
      measureText(s) { return { width: String(s || '').length * 7 }; },
      fillText(s, x, y) {
        texts.push({ text: String(s), x, y, fill: this.fillStyle });
        fillBox(x - 10, y - 5, 20, 10, 255);
      },
    };
  };

  // 1. Proof book: every room photo opening is completely clear (alpha === 0) after paintFace
  for (const vp of [{ w: 1440, h: 900 }, { w: 390, h: 844 }]) {
    const lay = Tray.layout({ section: 'rooms', folder: 'first', page: 0 }, vp, T, C);
    assert(lay.cells.length >= 2, 'proof book should show room cells');
    const ctx = makePixelCtx(lay.w, lay.h);
    Tray.paintFace(ctx, lay.w, lay.h, Label.palette(false), lay, {});
    for (const c of lay.cells.filter(q => q.id !== 'speaker')) {
      const r = Tray.photoRect(c);
      let opaque = 0;
      for (let py = Math.ceil(r.y); py < Math.floor(r.y + r.h); ++py) {
        for (let px = Math.ceil(r.x); px < Math.floor(r.x + r.w); ++px) {
          if (ctx.alpha[py * lay.w + px] !== 0) opaque++;
        }
      }
      assert.equal(opaque, 0, `proof book photo opening for ${c.id} @ ${vp.w}x${vp.h} had ${opaque} opaque pixels painted over it`);
    }
  }

  // 2. Score: ink on cream rag paper (NO heavy black panel!), preserves exact song casing ("VERSE"), NO room pictures
  const onePartSong = { name: 'Nocturne', sections: [{ name: 'VERSE', bars: 26 }] };
  const s1 = Tray.layout({ section: 'songs', page: 0 }, { w: 1440, h: 900 }, T, C, null, { song: onePartSong });
  assert.equal(s1.cells.length, 0, 'Score must not repeat room pictures');
  assert.equal(s1.parts.length, 1);
  assert.equal(s1.parts[0].large, true, 'single-part song should show one large part card');
  assert.equal(s1.parts[0].name, 'VERSE', 'Score must preserve exact part casing as the song writes it');
  assert.equal(s1.parts[0].barsLabel, '26 bars');
  const s1Ctx = makePixelCtx(s1.w, s1.h);
  Tray.paintFace(s1Ctx, s1.w, s1.h, Label.palette(false), s1, {});
  const cardFill = s1Ctx.fills.find(f => Math.abs(f.x - s1.parts[0].x) <= 1 && f.w >= s1.parts[0].w - 2 && f.h >= 60);
  assert(cardFill && Label.luminance(cardFill.col) > 0.75, `Score single-part card should be cream paper, got ${cardFill?.col}`);
  const verseText = s1Ctx.texts.find(t => t.text === 'VERSE');
  assert(verseText && Label.contrastRatio(verseText.fill, cardFill.col) >= 7.0, 'Score VERSE ink contrast < 7:1 on cream paper');

  const multiPartSong = {
    sections: [{ name: 'Intro', bars: 1 }, { name: 'Verse', bars: 8 }, { name: 'Chorus', bars: 16 }],
  };
  const s3 = Tray.layout({ section: 'songs', page: 0 }, { w: 390, h: 844 }, T, C, null, { song: multiPartSong, activeSection: 1 });
  assert.equal(s3.cells.length, 0, 'Score must have zero room pictures');
  assert.deepEqual(s3.parts.map(p => p.barsLabel), ['1 bar', '8 bars', '16 bars']);
  assert.equal(s3.parts[1].active, true);

  // 3. Editing table: no empty-state message; Add camera is larger with 3D camera geometry
  const emptyTable = { things: [], mics: [], strings: [], room: { w: 800, d: 600, h: 300, walls: 'WOOD', mix: 50 } };
  const fLay = Tray.layout({ section: 'film', page: 0 }, { w: 1440, h: 900 }, T, C, null, { tableState: emptyTable });
  const fCtx = makePixelCtx(fLay.w, fLay.h);
  Tray.paintFace(fCtx, fLay.w, fLay.h, Label.palette(false), fLay, {});
  assert(!fCtx.texts.some(t => /no camera/i.test(t.text)), 'Editing table must not display an empty-state message');
  const addBtn = fLay.actions.find(a => a.id === 'add-camera');
  assert(addBtn && addBtn.large && addBtn.h >= 100, 'Add camera button should be large when no cameras stand yet');

  // 4. Sample drawer: 6 on desk, 4 on phone, and >= 7:1 contrast on active & inactive tabs
  const addDesk = Tray.layout({ section: 'add', shelf: 'drums', page: 0 }, { w: 1440, h: 900 }, T, C);
  const addPhone = Tray.layout({ section: 'add', shelf: 'drums', page: 0 }, { w: 390, h: 844 }, T, C);
  assert.equal(addDesk.cells.length, 6, `Sample drawer on desk should show 6 at a time, got ${addDesk.cells.length}`);
  assert.equal(addPhone.cells.length, 4, `Sample drawer on phone should show 4 at a time, got ${addPhone.cells.length}`);
  const addCtx = makePixelCtx(addDesk.w, addDesk.h);
  Tray.paintFace(addCtx, addDesk.w, addDesk.h, Label.palette(false), addDesk, {});
  for (const tab of addDesk.tabs) {
    const txt = addCtx.texts.find(t => t.text === tab.label);
    const bg = addCtx.fills.find(f => Math.abs(f.x - tab.x) <= 1 && Math.abs(f.w - tab.w) <= 1 && f.h >= 20);
    assert(txt && bg, `missing painted tab ${tab.label}`);
    const ratio = Label.contrastRatio(txt.fill, bg.col);
    assert(ratio >= 7.0, `Sample drawer tab "${tab.label}" (active=${tab.active}) contrast ${ratio.toFixed(2)} < 7:1 (${txt.fill} on ${bg.col})`);
  }

  // 5. Double-ring focus indicator (#0b1018 + #fff9e2) achieves >= 7:1 on EVERY studio material
  const materials = ['#2e0c10', '#efe7d6', '#e2d8c5', '#545450', '#141518', '#3d2110', '#c9ad6e'];
  for (const mat of materials) {
    const best = Math.max(Label.contrastRatio('#0b1018', mat), Label.contrastRatio('#fff9e2', mat));
    assert(best >= 7.0, `focus indicator contrast < 7:1 on material ${mat} (got ${best.toFixed(2)})`);
  }
}

// Ring drag-pick mechanical ritual + red enamel reserved strictly for Take away
{
  const pianoActions = Ring.actionsFor({ slot: 0, kind: 'piano', turn: 0, set: {} }, T, null, null);
  const reds = pianoActions.filter(a => a.accent === 'red');
  assert.equal(reds.length, 1);
  assert.equal(reds[0].id, 'take', 'red enamel must be reserved strictly for removal');
  const toks = Ring.layout(pianoActions, 720, 450, { w: 1440, h: 900 }, 1);
  for (const tok of toks) {
    const picked = Ring.pickByDrag(toks, tok.anchorX, tok.anchorY, tok.anchorX + Math.cos(tok.angle) * 60, tok.anchorY + Math.sin(tok.angle) * 60);
    assert.equal(picked?.id, tok.id, `drag toward ${tok.id} should seat ${tok.id}`);
  }
}

// -----------------------------------------------------------------------------
// 2. Desk plate placement never covers its own thing
// -----------------------------------------------------------------------------
{
  const desk = { w: 1440, h: 900 };
  // Piano centered at x=540..900 -> 540px room on left wall side -> fits 460px plate cleanly with zero overlap!
  const pianoBox = { minX: 540, maxX: 900, minY: 220, maxY: 660 };
  const pLeft = Hud.placePlate(pianoBox, 460, 420, desk, 0);
  assert.equal(pLeft.side, 'left');
  assert(pLeft.x + 460 <= pianoBox.minX - 20, `desk plate overlapped piano (${pLeft.x + 460} > ${pianoBox.minX - 20})`);

  // Thing on far left (x=80..380) -> places on right side clear of thing!
  const leftThing = { minX: 80, maxX: 380, minY: 240, maxY: 600 };
  const pRight = Hud.placePlate(leftThing, 460, 420, desk, 0);
  assert.equal(pRight.side, 'right');
  assert(pRight.x >= leftThing.maxX + 20, `desk plate overlapped left thing (${pRight.x} < ${leftThing.maxX + 20})`);

  // Huge centered thing (x=360..1080) -> requests positive camera pan so it shifts clear!
  const hugeThing = { minX: 360, maxX: 1080, minY: 180, maxY: 700 };
  const pPan = Hud.placePlate(hugeThing, 460, 420, desk, 0);
  assert(Math.abs(pPan.panPx) > 0, 'expected camera pan request when thing leaves no room on either side');
}

// -----------------------------------------------------------------------------
// 3. Hit testing: slide, switch, choice, panel, ring, tray (lid, add, rooms, room, mix)
// -----------------------------------------------------------------------------
{
  const sRect = { x: 10, y: 50, w: 200, h: 48 };
  assert.equal(Slide.hit(sRect, 100, 70), true);
  assert.equal(Slide.hit(sRect, 5, 70), false);
  assert.equal(Slide.valueFrom(sRect, 18), 0);
  assert.equal(Slide.valueFrom(sRect, 202), 100);
  const mid = Slide.valueFrom(sRect, 110);
  assert(mid >= 49 && mid <= 51, `expected ~50 at slide centre, got ${mid}`);

  const swRect = { x: 10, y: 110, w: 200, h: 46 };
  assert.equal(Switch.hit(swRect, 120, 130), true);
  assert.equal(Switch.hit(swRect, 120, 100), false);

  const marks = [[0, 'Wood'], [33, 'Plaster'], [67, 'Stone'], [100, 'Felt']];
  const chH = Choice.heightFor(marks.length, 220);
  const chRect = { x: 10, y: 170, w: 220, h: chH };
  const keys = Choice.keyRects(chRect, marks);
  for (const key of keys) {
    assert.equal(Choice.hit(chRect, marks, key.x + key.w * 0.5, key.y + key.h * 0.5), key.index);
    const v = Choice.valueFor(marks, key.index);
    assert.equal(Choice.activeIndex(marks, v), key.index);
  }

  // Ring layout & hit test (no overlaps on desk and phone)
  const sampleActions = [
    { id: 'adjust', label: 'Adjust', command: 'room.adjust', args: {} },
    { id: 'play', label: 'Play', command: 'room.look', args: {} },
    { id: 'turn', label: 'Turn', command: 'room.turn', args: {} },
    { id: 'solo', label: 'Hear alone', command: 'room.choose', args: {} },
    { id: 'mend', label: 'Mend', command: 'room.mend', args: {} },
    { id: 'take', label: 'Take away', command: 'room.take', args: {} },
  ];
  for (const vp of VIEWPORTS) {
    const tokens = Ring.layout(sampleActions, vp.w * 0.5, vp.h * 0.5, vp, 1);
    assert.equal(tokens.length, 6);
    for (const tok of tokens) {
      assert(tok.w >= 44 && tok.h >= 44, `ring token ${tok.id} < 44px @ ${vp.name}`);
      assert.equal(Ring.hit(tokens, tok.cx, tok.cy).id, tok.id);
    }
    assertNoOverlap(tokens.map(t => ({ ...t, tag: 'ring:' + t.id })), `ring @ ${vp.name}`);
  }

  // Add Pianos (2 items) uses compact height and 2 large cubbies (no empty felt slab!)
  const pianoAdd = Tray.layout({ section: 'add', shelf: 'pianos', page: 0 }, { w: 1440, h: 900 }, T, C);
  assert.equal(pianoAdd.cells.length, 2);
  assert(pianoAdd.cells[0].w >= 340, `Pianos cubby should be large when only 2 items, got w=${pianoAdd.cells[0].w}`);
  assert(pianoAdd.h <= 420, `Pianos shelf height should hug contents, got h=${pianoAdd.h}`);

  // 3D overlap checker sanity
  assert.deepEqual(Hud.checkOverlap3d([
    { tag: 'a', x: 0, y: 0, w: 100, h: 100, z0: 0, z1: 1 },
    { tag: 'b', x: 120, y: 0, w: 100, h: 100, z0: 0, z1: 1 },
  ]), []);
  assert.equal(Hud.checkOverlap3d([
    { tag: 'a', x: 0, y: 0, w: 100, h: 100, z0: 0, z1: 1 },
    { tag: 'b', x: 50, y: 50, w: 100, h: 100, z0: 0.5, z1: 1.5 },
  ]).length, 1);

  // Flight-case tray layout & hit test across lid, add (9 shelves), rooms (all folders), room, mix, film, songs
  const folders = Tray.roomFolders(T);
  assert(folders.length >= 6, `expected Rooms grouped into folders, got ${folders.length}`);
  assert(!folders.some(f => ['First', 'How', 'Pieces'].includes(f.label)), 'old vague folder labels should be replaced');
  assert(Tray.SECTIONS.every(s => s.ready && !s.sub), 'all six first-tray sections must be live with no subtitle clutter');
  assert(!Tray.SECTIONS.some(s => s.label === 'Room'), 'touring case section should use "Walls & air" instead of repeating "Room"');
  const sampleTable = T.state(T.START[0]);
  const sampleSong = {
    sections: [{ name: 'Intro', bars: 4 }, { name: 'Verse', bars: 8 }],
    tracks: [{ name: 'Room', level: 90, mute: 0, solo: 0, host: { id: 'tabletop' } }],
  };
  for (const vp of VIEWPORTS) {
    for (const st of [
      { section: '', shelf: 'pianos', folder: 'first', page: 0 },
      ...Tray.SHELVES.map(s => ({ section: 'add', shelf: s.id, folder: 'first', page: 0 })),
      ...folders.map(f => ({ section: 'rooms', shelf: 'pianos', folder: f.id, page: 0 })),
      { section: 'room', shelf: 'pianos', folder: 'first', page: 0 },
      { section: 'mix', shelf: 'pianos', folder: 'first', page: 0 },
      { section: 'film', shelf: 'pianos', folder: 'first', page: 0 },
      { section: 'songs', shelf: 'pianos', folder: 'first', page: 0 },
    ]) {
      const lay = Tray.layout(st, vp, T, C, null, { tableState: sampleTable, song: sampleSong, A });
      const boxes = [{ ...lay.closeBtn, tag: 'close' }];
      if (lay.backBtn) boxes.push({ ...lay.backBtn, tag: 'back' });
      for (const tab of lay.tabs) boxes.push({ ...tab, tag: 'tab:' + tab.id });
      for (const c of lay.cells) boxes.push({ ...c, tag: 'cell:' + c.id });
      for (const it of lay.controls) boxes.push({ ...it, tag: 'ctrl:' + it.id });
      for (const strip of lay.strips) {
        boxes.push({ ...strip.slide, tag: 'mix:' + strip.id });
        if (strip.muteBtn) boxes.push({ ...strip.muteBtn, tag: 'mute:' + strip.id });
        if (strip.soloBtn) boxes.push({ ...strip.soloBtn, tag: 'solo:' + strip.id });
      }
      for (const act of lay.actions) boxes.push({ ...act, tag: 'act:' + act.id });
      for (const cam of lay.cameras) boxes.push({ ...cam.lookBtn, tag: 'camLook:' + cam.slot }, { ...cam.adjustBtn, tag: 'camAdj:' + cam.slot });
      for (const part of lay.parts) boxes.push({ ...part, tag: 'part:' + part.index });
      if (lay.pager) boxes.push({ ...lay.pager.prev, tag: 'prev' }, { ...lay.pager.next, tag: 'next' });
      for (const b of boxes) {
        assert(b.w >= 44 && b.h >= 44, `tray ${st.section}/${st.shelf}/${st.folder} ${b.tag} < 44px @ ${vp.name} (${b.w}x${b.h})`);
      }
      assertNoOverlap(boxes, `tray ${st.section}/${st.shelf}/${st.folder} @ ${vp.name}`);
      assert.equal(Tray.hit(lay, lay.closeBtn.x + 10, lay.closeBtn.y + 10).kind, 'close');
    }
  }
}

// -----------------------------------------------------------------------------
// 4. Focus order & Escape step-back stack
// -----------------------------------------------------------------------------
{
  const pianoSpec = Panel.specFor(T.kind('piano'), { slot: 0, kind: 'piano', set: {} }, T);
  const pianoLay = Panel.layout(pianoSpec, { w: 1440, h: 900 }, 0);
  const trayLay = Tray.layout({ section: 'room', shelf: 'pianos', folder: 'first', page: 0 }, { w: 1440, h: 900 }, T, C, null, { tableState: T.state(T.START[0]) });
  const ringToks = Ring.layout([
    { id: 'adjust', label: 'Adjust' },
    { id: 'play', label: 'Play' },
    { id: 'turn', label: 'Turn' },
  ], 720, 450, { w: 1440, h: 900 }, 1);

  const canvas = { inert:false, tabIndex:0, classList:{ contains:k => k === 'rh-canvas' } };
  const bar = { inert:false };
  const doc = { createElement: () => ({
    setAttribute(){}, removeAttribute(){}, append(){}, replaceChildren(){},
    addEventListener(){}, focus(){ doc.activeElement = this; }, remove(){}
  }) };
  const stage = { ownerDocument:doc, children:[canvas,bar], append(...nodes){ this.children.push(...nodes); } };
  const menu = Focus.mount(stage,{});
  for (let i=0;i<2;i++) {
    menu.sync({tray:trayLay});
    assert.equal(canvas.inert,false,'the menu receives presses through the canvas');
    assert.equal(canvas.tabIndex,-1);
    assert.equal(bar.inert,true);
  }
  menu.sync({});
  assert.equal(canvas.tabIndex,0);
  assert.equal(bar.inert,false);
  menu.off();

  const ord = Focus.order({
    playing: false, canUndo: true,
    tray: trayLay,
    plates: [{ slot: 0, spec: pianoSpec, layout: pianoLay, frame: { x: 400, y: 200 } }],
    ring: ringToks,
  });
  assert(ord.slice(0, 4).map(x => x.id).join(',') === 'hud:menu,hud:play,hud:undo,hud:out');
  assert(ord.some(x => x.id.startsWith('tray:room:')));
  assert(ord.some(x => x.id.startsWith('plate:0:ctrl:')));
  assert(ord.some(x => x.id === 'ring:adjust'));
  for (const item of ord) {
    if (item.rect) assert(item.rect.w >= 44 && item.rect.h >= 44, `focus rect < 44px for ${item.id}`);
  }

  const steps = [
    [{ placing: true, trayOpen: true, traySection: 'add', platesCount: 1, ringOpen: true, nearOpen: true, selected: true }, 'cancel-place'],
    [{ placing: false, trayOpen: true, traySection: 'add', platesCount: 1, ringOpen: true, nearOpen: true, selected: true }, 'tray-back'],
    [{ placing: false, trayOpen: true, traySection: '', platesCount: 1, ringOpen: true, nearOpen: true, selected: true }, 'tray-close'],
    [{ placing: false, trayOpen: false, traySection: '', platesCount: 1, ringOpen: true, nearOpen: true, selected: true }, 'plate-close'],
    [{ placing: false, trayOpen: false, traySection: '', platesCount: 0, ringOpen: true, nearOpen: true, selected: true }, 'ring-close'],
    [{ placing: false, trayOpen: false, traySection: '', platesCount: 0, ringOpen: false, nearOpen: true, selected: true }, 'look-back'],
    [{ placing: false, trayOpen: false, traySection: '', platesCount: 0, ringOpen: false, nearOpen: false, selected: true }, 'deselect'],
    [{ placing: false, trayOpen: false, traySection: '', platesCount: 0, ringOpen: false, nearOpen: false, selected: false }, 'none'],
  ];
  for (const [st, want] of steps) {
    const got = Focus.escapeStep(st);
    assert.equal(got, want);
    assert.notEqual(got, 'leave');
    assert.notEqual(got, 'out');
  }
}

// -----------------------------------------------------------------------------
// 5. Springs come to rest (all presets) & reduced motion snaps immediately
// -----------------------------------------------------------------------------
{
  for (const [name, preset] of Object.entries(Springs.PRESETS)) {
    const s = Springs.make(0, preset);
    Springs.aim(s, 1);
    let maxVal = 0;
    let frames = 0;
    while (!Springs.settled(s) && frames < 120) {
      Springs.step(s, 1 / 60, false);
      maxVal = Math.max(maxVal, s.x);
      frames++;
    }
    assert(Springs.settled(s), `spring preset '${name}' did not settle within 2s (x=${s.x}, v=${s.v})`);
    assert.equal(s.x, 1);
    assert(maxVal < 1.08, `spring preset '${name}' overshot excessively (${maxVal})`);

    const rSpring = Springs.make(0, preset);
    Springs.aim(rSpring, 1);
    Springs.step(rSpring, 1 / 60, true);
    assert.equal(rSpring.x, 1);
    assert.equal(rSpring.v, 0);
    assert.equal(Springs.settled(rSpring), true);
  }
  const b = Springs.bank();
  const s0 = b.get('k', 0, 'plate');
  b.snap(s0, 1);
  assert.equal(b.value('k'), 1);
}

// -----------------------------------------------------------------------------
// 6. Menu & Action Ring against the live S88C command graph
// -----------------------------------------------------------------------------
{
  r.fresh();
  const useRes = await did('room.use', { preset: 'first' });
  assert(useRes.ok, `room.use failed: ${useRes.why}`);

  const shelves = Tray.addShelves(T, C);
  assert.equal(shelves.length, 11);
  assert.deepEqual(Array.from(shelves.find(s=>s.id==='sequencers').items,i=>i.id).sort(),['drumgrid','stepseq']);
  const allAdd = shelves.flatMap(s => s.items);
  const machines = allAdd.filter(x => x.repKind === 'machine');
  assert.equal(machines.length,0);
  const plainThings = new Set(allAdd.filter(x => !x.repKind || x.args.singer != null)
    .map(x => x.repKind || x.id));
  const drawnSynths = allAdd.filter(x => x.synthFace);
  const bringMachines = allAdd.filter(x => x.bring);
  const expectedPlain = w.S88Wholes?.ALL?.length ? T.THINGS.length - 1 : T.THINGS.length;
  assert.equal(plainThings.size, expectedPlain, `Add shelves have ${plainThings.size} things, expected ${expectedPlain}`);
  if (w.S88Wholes?.ALL?.length) assert.equal(drawnSynths.length, w.S88Wholes.ALL.length, `Add shelves have ${drawnSynths.length} drawn synths, expected ${w.S88Wholes.ALL.length}`);
  assert(bringMachines.length >= 8, `Machines shelf should include clockwork machine sets, got ${bringMachines.length}`);
  assert.equal(new Set(allAdd.map(x => x.id)).size, allAdd.length, 'duplicate item in Add shelves');
  for (const it of allAdd) assert(C.get(it.command), `Add item ${it.id} command ${it.command} not in S88C`);

  for (const sec of Tray.SECTIONS) assert(C.get(sec.command), `Section ${sec.id} command ${sec.command} not in S88C`);
  for (const b of Tray.roomBoxes(T)) assert(C.get(b.command), `Room ${b.id} command ${b.command} not in S88C`);
  for (const rc of Tray.roomControls(r.table())) assert(C.get(rc.command), `Room ctrl ${rc.id} command ${rc.command} not in S88C`);
  for (const st of Tray.mixStrips(r.table(), r.M.song, A)) assert(C.get(st.command), `Mix strip ${st.id} command ${st.command} not in S88C`);
  for (const act of Tray.filmData(r.table(), T).actions) assert(C.get(act.command), `Film act ${act.id} command ${act.command} not in S88C`);
  for (const part of Tray.songsData(r.M.song, T).parts) assert(C.get(part.command), `Song part command ${part.command} not in S88C`);

  const s = r.table();
  for (const t of s.things) {
    const actions = Ring.actionsFor(t, T, C, A);
    assert(actions.length >= 3 && actions.length <= 6, `thing ${t.kind} ring has ${actions.length} actions (expected 3..6)`);
    for (const a of actions) assert(C.get(a.command), `Ring action ${a.id} command ${a.command} not in S88C`);
  }

  const m1 = await did('room.menu', { open: true, section: 'add', shelf: 'pianos' });
  assert(m1.ok && m1.steps === 0);
  const slot0 = s.things[0].slot;
  const a1 = await did('room.adjust', { slot: slot0, open: true });
  assert(a1.ok && a1.steps === 0);
  const l1 = await did('room.look', { slot: slot0, at: 'keys' });
  assert(l1.ok && l1.steps === 0);
  await did('room.adjust', { slot: slot0, open: false });
  await did('room.menu', { open: false });
}

// -----------------------------------------------------------------------------
// 6b. Round 10: room.add { kind: 'synth', face } (1 command, 1 undo, SPL script)
//     + placement prompt/free-spot + idle heads-up bar >= 4.5:1 contrast on brightest wall
// -----------------------------------------------------------------------------
{
  // (1) room.add with face: single undo for rack synth & drum machine, plus SPL script
  await did('room.use', { preset: 'first' });
  const tracks0 = r.M.song.tracks.length;
  const things0 = A.tabletop().things.length;
  const rw = await did('room.add', { kind: 'synth', face: 'walnut', x: 42, y: 36 });
  assert.equal(rw.ok, true, rw.why || rw.threw);
  assert.equal(rw.steps, 1, `room.add walnut must be 1 undo step, got ${rw.steps}`);
  assert.equal(r.M.song.tracks.length, tracks0 + 1);
  assert.equal(A.tabletop().things.length, things0 + 1);
  assert.equal(r.M.song.tracks.at(-1).stands, A.tabletop().things.at(-1).slot);
  await did('edit.undo', {});
  assert.equal(r.M.song.tracks.length, tracks0, 'one undo must remove walnut track');
  assert.equal(A.tabletop().things.length, things0, 'one undo must remove walnut from room');

  const rm = await did('room.add', { kind: 'synth', face: 'mayfly', x: -42, y: 36 });
  assert.equal(rm.ok, true, rm.why || rm.threw);
  assert.equal(rm.steps, 1, `room.add mayfly must be 1 undo step, got ${rm.steps}`);
  assert.equal(r.M.song.tracks.at(-1).mode, 3, 'mayfly drum machine must create a drum track');
  await did('edit.undo', {});
  assert.equal(r.M.song.tracks.length, tracks0);
  assert.equal(A.tabletop().things.length, things0);

  const sc = await r.script('room.use preset="first"\nroom.add kind="synth" face="walnut" x=50 y=50\n');
  assert.equal(sc.ok, true, `SPL script room.add face failed: ${sc.error}`);
  const badFace = await did('room.add', { kind: 'synth', face: 'no-such-synth' });
  assert.equal(badFace.ok, false, 'unknown face must be refused cleanly');
  const badKind = await did('room.add', { kind: 'piano', face: 'walnut' });
  assert.equal(badKind.ok, false, 'non-synth kind with face must be refused cleanly');

  // (2) Placement prompts (<= 5 words, distinct for touch vs mouse) & free-spot solver
  const Hud = w.S88RoomHud;
  const pTouch = Hud.placePrompt(true);
  const pMouse = Hud.placePrompt(false);
  assert(pTouch !== pMouse, 'placement prompt must differ for touch vs mouse');
  assert(pTouch.trim().split(/\s+/).length <= 5, `touch prompt "${pTouch}" exceeds 5 words`);
  assert(pMouse.trim().split(/\s+/).length <= 5, `mouse prompt "${pMouse}" exceeds 5 words`);

  for (const presetId of ['first', 'two-hands', 'piano-prepared', 'cello-bricks']) {
    const pDef = T.START.find(p => p.id === presetId);
    if (!pDef) continue;
    const st = T.state(pDef);
    const others = T.bodies(st);
    for (const [kId, face] of [['cello', ''], ['synth', 'mayfly'], ['piano', '']]) {
      const [fx, fy] = Hud.findFreeSpot(kId, face, [0, 0], null, st, T, { w: 390, h: 844 });
      const box = face ? T.stands.faceSize(face) : T.kind(kId).size;
      const solids = face ? [['box', 0, 0, 0, box[0], box[1], box[2]]] : T.kind(kId).solids;
      assert(w.S88TableSolid.clear({ id: 'place', x: fx, y: fy, turn: 0, solids }, others, 0.4),
        `${presetId} placing ${face || kId} at (${fx},${fy}) overlapped an existing thing`);
    }
  }

  // (5) Heads-up line idle fade readability: >= 4.5:1 on the brightest wall (and pure #ffffff)
  const css = readFileSync('ui/room/hud/hud.css', 'utf8');
  const idleM = /\.rh-root\[data-idle="1"\]\s*\.rh-top\s*\{\s*opacity:\s*([0-9.]+)/.exec(css);
  const bgM = /\.rh-sign\s*\{[^}]*background:\s*rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*([0-9.]+)\s*\)/.exec(css);
  const inkM = /\.rh-sign\s*\{[^}]*color:\s*(#[0-9a-fA-F]{6})/.exec(css);
  const playM = /\.rh-bar\[data-playing="1"\]\s*\{\s*color:\s*(#[0-9a-fA-F]{6})/.exec(css);
  const disM = /\.rh-sign:disabled\s*\{[^}]*color:\s*(#[0-9a-fA-F]{6})/.exec(css);
  assert(idleM && bgM && inkM && playM && disM, 'hud.css must define idle opacity, dark sign pill, ink, playing orange, and disabled Undo colour');
  const idleA = Number(idleM[1]);
  const [br, bg, bb, ba] = bgM.slice(1).map(Number);
  const parseHex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const toHex = ([r, g, b]) => '#' + [r, g, b].map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
  const blend = (fg, bgRgb, a) => fg.map((c, i) => c * a + bgRgb[i] * (1 - a));

  // Brightest plaster wall under full lamp (#e8e0d2) AND absolute white (#ffffff)
  for (const [wallName, wallRgb] of [['brightest plaster wall', [232, 224, 210]], ['pure white', [255, 255, 255]]]) {
    const pillOverWall = blend([br, bg, bb], wallRgb, ba);
    const idleBg = blend(pillOverWall, wallRgb, idleA);
    for (const [role, hex] of [['Menu/Play/Out', inkM[1]], ['Stop & Counter (playing)', playM[1]], ['Undo (disabled)', disM[1]]]) {
      const idleFg = blend(parseHex(hex), wallRgb, idleA);
      const ratio = Label.contrastRatio(toHex(idleFg), toHex(idleBg));
      assert(ratio >= 4.5, `Idle ${role} on ${wallName} contrast ${ratio.toFixed(2)} < 4.5:1 (${toHex(idleFg)} on ${toHex(idleBg)})`);
    }
  }
  // Round 11 #3: "Set down" (satin brass) & "Put back" (dark matte enamel/felt, NOT red) >= 4.5:1 across all 5 light envs
  const styles = Hud.PLACE_BTN_STYLE;
  assert(styles && styles.set && styles.cancel, 'PLACE_BTN_STYLE must define set and cancel materials');
  assert(styles.cancel.albedo[0] < 0.15 && styles.cancel.albedo[0] <= styles.cancel.albedo[2] + 0.05,
    `Put back must be dark neutral case material (not red), got albedo=${styles.cancel.albedo}`);
  for (const [role, st] of [['Set down', styles.set], ['Put back', styles.cancel]]) {
    for (const env of Label.LIGHT_ENVS) {
      const lit = Label.litColourOf(st.albedo, st.mat, env);
      const ratio = Label.contrastRatio(st.ink, lit);
      assert(ratio >= 4.5, `${role} contrast ${ratio.toFixed(2)} < 4.5:1 under ${env.id} (${st.ink} on ${lit})`);
    }
  }

  // Round 12 #4: Dark letterbox margin cropping & aspect fitting for synth front textures
  {
    const W = 120, H = 80;
    const rgba = new Uint8Array(W * H * 4);
    for (let y = 0; y < H; ++y) {
      for (let x = 0; x < W; ++x) {
        const o = (y * W + x) * 4;
        const inside = y >= 12 && y < 68 && x >= 6 && x < 114;
        rgba[o] = inside ? 210 : 32;
        rgba[o + 1] = inside ? 206 : 33;
        rgba[o + 2] = inside ? 198 : 36;
        rgba[o + 3] = 255;
      }
    }
    const cropped = Label.cropBoundsFromRgba(rgba, W, H);
    assert.equal(cropped.x, 6, 'cropBoundsFromRgba must trim left dark margin');
    assert.equal(cropped.y, 12, 'cropBoundsFromRgba must trim top dark margin');
    assert.equal(cropped.w, 108, 'cropBoundsFromRgba must keep exact panel width');
    assert.equal(cropped.h, 56, 'cropBoundsFromRgba must keep exact panel height');
    const targetAspect = 63.5 / 39.3;
    const fitted = Label.fitRectToAspect(cropped, targetAspect);
    assert(Math.abs((fitted.w / fitted.h) - targetAspect) < 0.02, 'fitRectToAspect must match case aspect without stretching');
  }

  // Round 12 #1: room.add { kind: 'synth', face, horn } places loudspeaker on the chosen side in ONE undo
  {
    C.exec('room.use', { preset: 'first' });
    const count0 = A.tabletop().things.length;
    const tracks0 = w.S88.song.tracks.length;
    const leftHorn = Hud.defaultSynthHorn(T.stands.faceSize('mayfly'), -1);
    assert(leftHorn[0] < 0, 'left-side horn must have negative local X');
    await C.exec('room.add', { kind: 'synth', face: 'mayfly', x: 120, y: -40, turn: 15, horn: leftHorn });
    const added = A.tabletop().things.at(-1);
    assert(added && added.kind === 'synth', 'room.add with face + horn must add synth');
    assert(added.horn && added.horn[0] < 0, `expected left-side horn on standing synth, got ${added.horn}`);
    await C.exec('edit.undo', {});
    assert.equal(A.tabletop().things.length, count0, 'one undo must remove synth + horn');
    assert.equal(w.S88.song.tracks.length, tracks0, 'one undo must also remove the synth track');
  }

  // Band starts carrying CC BY-SA attribution (e.g. bricks.json) copy their note into song.note
  {
    const prevNote = w.S88.song.note;
    assert(C.exec('room.use', { preset: 'bricks' }), 'room.use bricks succeeds');
    assert.match(w.S88.song.note || '', /BWV 1068/, 'bricks band copies attribution note to song.note');
    assert.match(w.S88.song.note || '', /CC BY-SA 4\.0/, 'bricks band copies CC BY-SA licence to song.note');
    C.exec('edit.undo', {});
    assert.equal(w.S88.song.note, prevNote, 'undo restores prior song.note');
  }
}

// -----------------------------------------------------------------------------
// 7. CPU frame-budget micro-benchmark (layout + springs + 3D emit)
// -----------------------------------------------------------------------------
{
  const harpSpec = Panel.specFor(T.kind('harp'), { slot: 0, kind: 'harp', set: {} }, T);
  const harpLay = Panel.layout(harpSpec, { w: 1440, h: 900 }, 0);
  const trayLay = Tray.layout({ section: 'add', shelf: 'pianos', page: 0 }, { w: 1440, h: 900 }, T, C);
  const bank = Springs.bank();
  let emitted = 0;
  const dummyEmit = () => { emitted++; };

  const N = 1000;
  const t0 = performance.now();
  for (let i = 0; i < N; ++i) {
    bank.aim('plate', (i & 1) ? 1 : 0.99, Springs.PRESETS.plate);
    bank.step(1 / 60, false);
    Panel.emit3d(dummyEmit, harpLay, 0.05, null, null, {});
    Tray.emit3d(dummyEmit, trayLay, 0.05, 1, 1, i * 0.01, null, null, null, null, {});
  }
  const ms = (performance.now() - t0) / N;
  console.log(
    `hud.test.mjs: OK (${T.THINGS.length} things, ${totalPlatesChecked} plate layouts, `
    + `${totalControlsChecked} controls checked, CPU emit+springs ${ms.toFixed(3)} ms/frame, ${Math.round(emitted / N)} parts/frame)`,
  );
  assert(ms < 2.0, `HUD CPU frame cost ${ms.toFixed(3)} ms exceeded 2 ms budget`);
}
