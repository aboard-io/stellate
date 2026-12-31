// A PAGE OF THE SYNTH BOOK (ui/spl/sounds, docs/SYNTH-BOOK.md): the drawing, large; under it, from left to right, what goes in, the few
// dials that matter, and what comes out. The drawing follows the dials and the sound. What is open, turned and heard is the desk's
// (ui/synthbook/desk.js), by command (ui/os/app/synth-book.js). ui/synthbook/page.js mounts it in the book.
// Defines S88SynthbookLeaf: { show(box, host), told(what), stop(), picture(page, w, h) }
(function (root) {
'use strict';
const msg = root.S88L10n.t, Desk = () => root.S88SynthbookDesk, Play = () => root.S88SynthbookPlay, Scene = () => root.S88SketchScene;
const run = (/** @type {string} */ id, args = {}) => root.S88C.exec('synthbook.' + id, args), h = (...a) => root.S88Plain.h(...a);
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
const FEEDS = ['voice', 'drums', 'chord', 'noise', 'track'], BANDS = 96, SLOTS = 160;
const FEED_KEY = { voice: 'synthbook-feed-voice', drums: 'synthbook-feed-drums', chord: 'synthbook-feed-chord', noise: 'synthbook-feed-noise', track: 'synthbook-feed-track' };
let leaf = null, dry = null;

// ------------------------------------------------------------------------------------------------- the drawing
// Whole instruments and mechanisms without a shelf portrait, in a 320 by 180 frame.
const outlines = {
  'paired-disc': 'M35 89A59 59 0 1 0 153 89A59 59 0 1 0 35 89M80 89A14 14 0 1 0 108 89A14 14 0 1 0 80 89M167 89A59 59 0 1 0 285 89A59 59 0 1 0 167 89M212 89A14 14 0 1 0 240 89A14 14 0 1 0 212 89M94 89H226M42 89Q45 48 86 38M278 89Q275 130 234 140',
  'op:BUILT.SLAP TUBE': 'M53 102Q31 114 49 137Q67 159 91 139L267 66Q286 54 272 32Q259 13 235 25ZM53 102C90 85 115 132 82 144M59 108C83 98 102 131 79 138C60 145 39 116 59 108ZM105 135L123 159H79L86 142M226 84L245 110H195L202 94M125 104L239 56',
  'op:BUILT.FLUTEPIANO': 'M57 142H263V88H57ZM62 88V18H258V88M72 75V29H248V75ZM69 101H251V121H69ZM71 142V160H85V142M235 142V160H249V142M82 101V114M98 101V114M130 101V114M146 101V114M162 101V114M194 101V114M210 101V114M39 52H281V63H39ZM53 52V63M95 52V63M81 57H87M142 57H146M158 57H162M174 57H178M201 57H205M217 57H221M233 57H237M260 52V63',
  'op:BUILT.TROMBORGAN': 'M48 147H272V158H48ZM78 147V95H242V147M86 106H234V121H86ZM92 95V19H109V95M116 95V33H133V95M140 95V46H157V95M164 95V59H181V95M188 95V72H205V95M227 95V65Q227 44 268 36V24H179V36Q217 44 217 65V95M10 87H42Q67 87 67 115V133H78M10 79V95M17 79V95M17 79H10M17 95H10M107 106V116M123 106V116M155 106V116M171 106V116M187 106V116M219 106V116',
  'op:WILD.BRAKE': 'M207 48A65 65 0 1 0 207 132L182 112A34 34 0 1 1 182 68ZM132 90A25 25 0 1 0 182 90A25 25 0 1 0 132 90M147 90A10 10 0 1 0 167 90A10 10 0 1 0 147 90M192 65L217 46Q249 90 217 134L192 115Q210 90 192 65ZM232 88H271V30H281V98H232',
  'op:WILD.PRESS': 'M67 156H253V140H67ZM82 140V36Q82 18 100 18H220Q238 18 238 36V140M98 140V59H222V140M98 127H222M131 59V85H189V59M114 85H206V104H114ZM135 104V111H185V104M203 38A9 9 0 1 1 221 38A9 9 0 1 1 203 38M108 37H175M238 50H258V95H238',
  'op:WILD.STEAM': 'M47 117H275V128H47ZM58 117V48H133V117M48 48V39H143V48ZM72 61H116V90H72ZM133 65H250Q281 90 250 117M156 65V50H172V65M212 65V44L202 24H244L234 44V65M212 44H234M69 128A23 23 0 1 0 115 128A23 23 0 1 0 69 128M134 128A23 23 0 1 0 180 128A23 23 0 1 0 134 128M211 135A16 16 0 1 0 243 135A16 16 0 1 0 211 135M92 133H157L205 107H235V95H205V107M33 151H287',
  'op:WILD.GEARS': 'M100 23H120L124 37L139 44L152 36L165 51L157 64L163 80L178 83V102L163 105L157 120L165 133L151 147L137 139L122 145L120 160H100L97 145L82 139L69 147L55 133L63 120L56 105L42 102V83L56 80L63 64L55 51L69 36L82 44L97 37ZM80 92A30 30 0 1 0 140 92A30 30 0 1 0 80 92M214 34H231L234 47L251 54L263 48L275 61L269 73L275 85L288 88V104L275 107L269 120L275 132L262 144L250 138L235 144L232 156H214L211 144L195 138L183 144L171 132L178 120L187 105V83L177 68L190 55L202 59L212 47ZM204 95A22 22 0 1 0 248 95A22 22 0 1 0 204 95',
  airbed: 'M45 133H275V151H45ZM55 133L67 119L55 105L67 91L55 77H164L152 91L164 105L152 119L164 133M67 91H152M55 105H164M67 119H152M39 74H177L133 29H102L145 74M181 133V58H194V133M204 133V36H217V133M227 133V67H240V133M250 133V44H263V133',
  anvil: 'M58 155H145V147H98V30H235V41H110V147H98M110 84L156 41M226 41V86M220 41V86M213 87H241V99H266L249 111Q233 119 248 135H198Q215 115 188 109L170 99H213ZM198 135H248V142H198ZM91 50H63V82H91M78 50V33H49',
  automaton: 'M82 158H238V130H82ZM131 130V107Q95 99 97 60Q99 19 158 19Q218 19 221 58L239 78L219 80L217 99L193 111H177V130M131 111H177M158 62A9 9 0 1 0 176 62A9 9 0 1 0 158 62M217 89H184L195 97H216M109 60H75V106H55M100 142H170M186 142H220',
  axe: 'M68 155H145V128H68ZM106 128L227 30L235 40L119 134M194 48Q219 63 243 95Q258 83 272 54L231 35ZM102 155V131M90 155V131M115 155V131',
  ball: 'M92 110Q160 78 228 110V140Q160 173 92 140ZM92 110Q160 143 228 110M113 119V147M207 119V147M152 126V155M136 45A24 24 0 1 0 184 45A24 24 0 1 0 136 45M142 30Q172 32 177 61M160 77V96',
  boot: 'M83 31H160L163 88L204 107Q249 106 248 133H73L80 91ZM73 133V149H123V139L172 148H248V133M84 48H159M144 65L167 60M145 79L168 73M149 93L171 87M163 102L181 95',
  fan: 'M160 137A59 59 0 1 1 160 19A59 59 0 1 1 160 137M160 86A8 8 0 1 1 160 70A8 8 0 1 1 160 86M160 70Q143 23 184 34Q201 45 166 73M168 79Q216 62 204 99Q189 120 166 84M159 86Q174 135 137 120Q119 108 153 83M152 78Q105 96 116 54Q129 40 155 72M153 137V153H116V161H204V153H167V137',
  glasswheel: 'M104 78A56 56 0 1 1 216 78A56 56 0 1 1 104 78M112 78A48 48 0 1 1 208 78A48 48 0 1 1 112 78M160 30V126M112 78H208M126 44L194 112M126 112L194 44M93 153H227L160 78ZM160 78H241V55H259',
  kaleidoscope: 'M71 102L222 26Q255 24 260 70L105 149Q68 155 71 102ZM71 102Q106 96 105 149M195 40Q230 41 231 85M90 111L99 130L80 130ZM134 70L163 108M162 56L192 93',
  lens: 'M66 86Q160 11 254 86Q160 162 66 86ZM66 86H254M110 68L142 56M148 129V150H109V159H211V150H172V129',
  mainspring: 'M157 89Q168 78 175 93Q179 113 151 115Q119 113 123 80Q131 45 174 51Q218 62 210 105Q199 155 140 146Q82 135 93 73Q109 12 173 23Q244 38 240 105H269M158 82V100',
  mallets: 'M63 127H259V151H63ZM74 127L102 48L113 52L85 127M119 127L147 48L158 52L130 127M175 127L203 48L214 52L186 127M231 127L259 48L270 52L242 127M91 37L133 52L128 65L86 50ZM136 37L178 52L173 65L131 50ZM192 37L234 52L229 65L187 50ZM248 37L290 52L285 65L243 50Z',
  mirror: 'M110 23H210V133H110ZM118 31H202V125H118ZM132 78L174 42M147 87L188 51M98 65V143H222V65M98 81H110M210 81H222M158 144V157H124H196',
  needleplate: 'M70 22H250V158H70ZM100 90A60 60 0 1 1 220 90A60 60 0 1 1 100 90M160 90L203 50L212 56L168 98ZM203 50L175 44L172 65M120 77Q157 121 192 81Q164 47 120 77ZM160 91V95',
  pane: 'M83 27H237V153H83ZM91 35H229V145H91ZM98 102L159 41M121 105L154 72M182 126L219 89',
  paper: 'M90 43Q130 9 169 36Q212 57 240 26L229 135Q197 161 160 140Q119 119 79 151ZM101 59Q127 35 163 53M96 79Q122 56 153 69',
  pendulum: 'M65 155H255M86 155L160 28L234 155ZM160 28L189 104M172 122A19 19 0 1 0 210 122A19 19 0 1 0 172 122M139 28H181M127 134Q146 144 166 141',
  prism: 'M53 139L111 42L169 139ZM111 42L206 22L264 119L169 139M53 139L148 119H264M148 119L206 22M178 60L196 31M189 82L207 53',
  sticks: 'M84 147L207 36Q204 25 221 22Q230 35 215 42L96 156ZM236 147L113 36Q116 25 99 22Q90 35 105 42L224 156Z',
  'the-drop': 'M77 141H251V155H77ZM101 141V25H222V35H112V141M193 35V65M172 65H214V94H172ZM193 104V129M184 120L193 129L202 120M129 141L144 110H155L166 141M209 141L221 110H232L244 141M154 114H222M158 123H216',
  tuner: 'M67 145H253V157H67ZM90 145V92H116V145M104 92V62H196V75H115M188 75V108H202V75M182 108H208V122H182ZM170 136H220V145H170M89 62A16 16 0 1 0 121 62A16 16 0 1 0 89 62M104 45V25H78'
};
function relatedName(/** @type {string} */ name) {
  const [kind, id] = name.split(':');
  if (kind === 'filter' || kind === 'lab') return id;
  const words = id.replace(/-model$/, '').replace(/[-.]/g, ' ').replace('glasswheel', 'glass wheel').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}
const shaped = patch => root.S88.layers(patch).find(op => op.type !== 'OFF' && root.S88ModelShapes.of(op)) || null;
/** what PAGE is drawn from, whatever kind of thing it is: a function of (w, h, now) that gives SVG text. SHARE(name): where a dial stands, 0 to 1 */
async function drawer(page, turned = {}, share = () => null) {
  const S = Scene(), set = { ...page.set, ...turned }, label = page.title;
  if (page.draw) return { moves: true, svg: (/** @type {number} */ w, /** @type {number} */ _h, /** @type {number} */ now, /** @type {boolean} */ small) => S.svg(S.blocks(small ? page.draw.slice(0, 1) : page.draw, w, share, now), { label }) };
  const drawn = Play().pageOf(page.sound);
  if (drawn && !drawn.customMount) {
    const sheet = root.S88SynthbookLab.sheetOf(drawn); for (const k in set) if (k in sheet) sheet[k] = set[k];
    return { sheet: true, svg: () => root.S88Sheet.svg(drawn, root.S88Sheet.stateOf(drawn, sheet)) };
  }
  const path = outlines[page.sound.startsWith('thing:') ? page.sound.slice(6) : page.sound];
  if (!page.photo && path) return { svg: (/** @type {number} */ w) => `<svg viewBox="0 0 320 180" width="${Math.min(w, 520)}" role="img" aria-label="${page.sound}"><path d="${path}" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>` };
  if (page.photo || page.sound.startsWith('thing:')) {
    const op = { instrument: page.photo || page.sound.slice(6) };
    return { photo: root.S88ModelPictures.photo(op), svg: (/** @type {number} */ w, /** @type {number} */ high) =>
      S.svg(S.model(op, null, w, high || Math.round(w * .625)), { label }) };
  }
  const face = page.sound.startsWith('racks:') && (root.S88Wholes?.classicDefs || {})[page.sound.slice(6).replace(/-/g, '')];
  if (face?.controls?.length) return { svg: (/** @type {number} */ w) => S.svg(S.panel(face, Math.min(w, face.w), share), { label }) };
  if (drawn || page.sound.startsWith('racks:') || /^kits:/.test(page.sound)) return { moves: true, svg: (/** @type {number} */ w, /** @type {number} */ _h, /** @type {number} */ now, /** @type {boolean} */ small) => S.svg(S.blocks(small ? [['wave', 0.7]] : [['wave', 0.7], ['filter', 0.6, 0.3], ['curve', 0.1, 0.5]], w, share, now), { label }) };
  const patch = (await Play().song(page, { set: turned, notes: [] })).tracks[0].patch, op = shaped(patch);
  const id = Play().body?.(page.sound), source = id ? {instrument:id} : op || patch.ops?.[0];
  const photo = page.section !== 'voices' && root.S88ModelPictures.photo(source, patch);
  if (photo) return { photo, svg: (/** @type {number} */ w, /** @type {number} */ high) =>
    S.svg(S.model(source, patch, w, high), { label, cls:'is-model' }) };
  // Without a portrait, draw the signal chain from the sounding layers.
  const list = S.chain(patch);
  return { moves: true, svg: (/** @type {number} */ w, /** @type {number} */ _h, /** @type {number} */ now, /** @type {boolean} */ small) => S.svg(S.blocks(small ? list.slice(0, 1) : list, w, () => null, now), { label }) };
}
const keyOf = page => (page.play?.keys ? Play().keyOf(page.play.keys[1]) : 60);
/** a small one, for the contents */
async function picture(page, w = 220, high = 124) { const d = await drawer(page); return d.svg(d.moves ? 300 : w, high, null, true); }

/** the drawing's height: a long thin instrument has a low one */
function tall(op, /** @type {number} */ w) { const { w: across, d: deep } = root.S88ModelShapes.of(op), most = Math.min(400, w * 0.62); return Math.round(clamp(deep > across ? most : w * deep / across + 40, 170, most)); }
async function draw() {
  const l = leaf, D = Desk(); if (!l || !D.page) return;
  const mine = ++l.drawn, made = await drawer(D.page, D.turned, D.share);
  if (leaf !== l || mine !== l.drawn) return;
  l.art = made;
  if (made.photo) {
    const bars = [...l.box.querySelectorAll('.lf-dials .rg')];
    l.sketch.replaceChildren(root.S88ModelPictures.portrait(made.photo, D.page.title, bars));
  } else paint(null);
}
function paint(/** @type {number} */ now) {
  const l = leaf, box = l.sketch, w = box.clientWidth; if (!l.art || l.art.photo || !w) return;
  box.classList.toggle('is-sheet', !!l.art.sheet);
  box.innerHTML = l.art.svg(l.art.sheet ? w : Math.min(w, 980), l.art.op ? tall(l.art.op, Math.min(w, 980)) : 0, now);
}

// ------------------------------------------------------------------------------------------------- what comes out
const hzAt = u => 40 * 400 ** u;
/** the 1024 bins of an analyser as BANDS of a log scale, each its loudest */
function bandsOf(bins, rate = 48000) { return Array.from({ length: BANDS }, (_, i) => { const at = u => hzAt(u) / rate * 2048, a = at(i / BANDS), b = Math.max(a + 0.01, at((i + 1) / BANDS)); if (b - a < 1) { const k = Math.floor(a), t = a - k; return ((bins[k] || 0) * (1 - t) + (bins[k + 1] || 0) * t) / 255; } let top = 0; for (let k = Math.ceil(a); k <= b; ++k) top = Math.max(top, bins[k] || 0); return top / 255; }); }
const fresh = () => ({ spec: new Float32Array(BANDS), env: new Float32Array(SLOTS), n: 0 });
/** what one frame adds to what is remembered of a sound: its spectrum, slowly, and how loud each part of the round is */
function remember(into, seen, /** @type {number} */ slot) {
  const b = bandsOf(seen.bins, seen.sampleRate), k = Math.max(0.03, 1 / ++into.n); for (let i = 0; i < BANDS; ++i) into.spec[i] += (b[i] - into.spec[i]) * k;
  if (slot >= 0) { let top = 0; for (const v of seen.mono) top = Math.max(top, Math.abs(v)); into.env[slot] = into.env[slot] ? into.env[slot] * 0.4 + top * 0.6 : top; }
}
function plot(seen) {
  if (!Desk().page) return; // (a record is open in its place)
  const l = leaf, c = l.canvas, D = Desk(), w = c.clientWidth, high = c.clientHeight, r = Math.min(2, root.devicePixelRatio || 1); if (!w) return;
  if (c.width !== Math.round(w * r)) { c.width = Math.round(w * r); c.height = Math.round(high * r); }
  const g = c.getContext('2d'), fx = D.page.effect; g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, high); g.lineJoin = g.lineCap = 'round';
  const line = (n, f) => { g.beginPath(); for (let i = 0; i < n; ++i) { const x = i / (n - 1) * w, y = f(i); if (i) g.lineTo(x, y); else g.moveTo(x, y); } }, ghost = fx && ghostOf(), INK = '#221e19', RED = '#b3341a';
  g.lineWidth = 1; g.strokeStyle = 'rgba(34,30,25,.22)'; const mid = l.see === 'wave' ? high / 2 : high - 18; g.beginPath(); g.moveTo(0, mid); g.lineTo(w, mid); g.stroke();
  if (l.see === 'spectrum') {
    const y = v => mid - Math.max(0, v) * (mid - 8), now = l.wet;
    g.fillStyle = 'rgba(102,93,81,.9)'; g.font = '11px system-ui, sans-serif'; g.textAlign = 'center'; for (const hz of [100, 1000, 10000]) { const x = Math.log(hz / 40) / Math.log(400) * w; g.fillText(hz < 1000 ? msg('unit-hz', { value: root.S88Units.number(hz) }) : msg('unit-khz', { value: root.S88Units.number(hz / 1000) }), x, high - 4); g.fillRect(x, mid, 1, 4); }
    if (now.n) { line(BANDS, (/** @type {number} */ i) => y(now.spec[i])); g.lineTo(w, mid); g.lineTo(0, mid); g.closePath(); g.fillStyle = 'rgba(179,52,26,.16)'; g.fill(); line(BANDS, (/** @type {number} */ i) => y(now.spec[i])); g.strokeStyle = RED; g.lineWidth = 2.2; g.stroke(); }
    if (ghost?.spec) { line(BANDS, (/** @type {number} */ i) => y(ghost.spec[i])); g.setLineDash([4, 4]); g.strokeStyle = INK; g.lineWidth = 1.5; g.stroke(); g.setLineDash([]); }
  } else if (fx) {
    // (one round, from left to right, and over again: what went in stands behind it)
    const top = Math.max(0.05, ...(ghost?.env || [0]), ...l.wet.env), bars = (env, colour, wide) => { g.fillStyle = colour; const s = w / SLOTS; for (let i = 0; i < SLOTS; ++i) { const v = env[i] / top * (high / 2 - 6); if (v > 0.5) g.fillRect(i * s, mid - v, s * wide, 2 * v); } };
    if (ghost?.env) bars(ghost.env, 'rgba(34,30,25,.26)', 1); bars(l.wet.env, 'rgba(179,52,26,.85)', 0.5);
    if (l.slot >= 0) { g.fillStyle = INK; g.fillRect(l.slot / SLOTS * w, 0, 1.5, high); }
  } else if (seen) {
    const m = seen.mono; let from = 0, top = 0.02; for (let i = 1; i < 1000; ++i) if (m[i - 1] <= 0 && m[i] > 0) { from = i; break; } for (let i = 0; i < 1024; ++i) top = Math.max(top, Math.abs(m[from + i] || 0));
    line(256, (/** @type {number} */ i) => mid - (m[from + i * 4] || 0) / top * (high / 2 - 8)); g.strokeStyle = RED; g.lineWidth = 2.2; g.stroke();
  }
}
const ghostOf = () => leaf.heard[Desk().input] || dry?.[Desk().input] || null;

let last = 0;
function frame(ts) {
  const l = leaf; if (!l) return; if (!Desk().page) { l.raf = 0; return; }
  const D = Desk(), seen = D.sees(); l.raf = 0;
  if (!seen && D.on) { l.raf = root.requestAnimationFrame(frame); return; } // (the engine is still coming)
  if (!seen || !(D.on || D.down.size || ts < l.until)) { l.box.classList.remove('is-on'); l.vu = 0; if (l.art?.moves) paint(null); l.slot = -1; plot(null); return; }
  if (D.on || D.down.size) l.until = ts + 1500; // (what rings on is still seen)
  l.raf = root.requestAnimationFrame(frame);
  if (ts - last < 38) return; last = ts;
  const rms = Math.sqrt(seen.mono.reduce((s, v) => s + v * v, 0) / seen.mono.length), vu = clamp(Math.sqrt(rms) * 1.5, 0, 1); l.vu += (vu - l.vu) * (vu > l.vu ? 0.6 : 0.2);
  // (the time of day: the desk is the page's, and a room's own clock begins when the room does)
  if (D.page.effect && D.song && D.on) { const p = D.song.tracks[0].patterns[0], round = (p.len || 32) / 4 * 60 / D.song.bpm; l.slot = Math.floor(((Date.now() - D.began) / 1000 % round) / round * SLOTS); if (l.slot < 0) l.slot = 0; } else l.slot = -1;
  // (just after a change what is heard is still the old one, partly)
  if (ts > l.settles) { if (D.past) remember(l.heard[D.input] ||= fresh(), seen, l.slot); else remember(l.wet, seen, l.slot); }
  l.box.classList.add('is-on'); l.box.style.setProperty('--vu', l.vu.toFixed(3));
  if (l.art?.moves && !root.S88True?.still?.()) paint({ t: ts / 1000, on: true, vu: l.vu });
  plot(seen);
}
const wake = () => { if (leaf && !leaf.raf) { leaf.until = performance.now() + 2500; leaf.raf = root.requestAnimationFrame(frame); } };

// ------------------------------------------------------------------------------------------------- the page
const button = (cls, /** @type {string} */ name, act, more = {}) => h('button', { type: 'button', class: cls, onclick: act, ...more }, name);
const cap = s => String(s).charAt(0).toUpperCase() + String(s).slice(1).replace(/-/g, ' ');
function sliderOf(q) {
  const D = Desk(), many = q.choices || q.list, whole = many || q.flag, lo = q.choices ? 0 : q.lo, hi = q.choices ? q.choices.length - 1 : q.hi, span = hi - lo;
  const step = whole ? 1 : span > 20 ? 1 : span / 100, at = v => (q.choices ? Math.max(0, q.choices.indexOf(v)) : +v || 0);
  return root.S88Plain.range({ id: q.name, label: q.title, about: q.about || q.title, min: lo, max: hi, step, value: at(D.stands(q)), def: at(q.now), color: '#b3341a',
    format: v => (q.shown ? q.shown(v) : q.choices ? cap(q.choices[Math.round(v)]) : q.list ? cap(String(q.list[Math.round(v)]).toLowerCase()) : q.flag ? msg(v ? 'controls-on' : 'controls-off') : span > 20 ? String(Math.round(v)) : span <= 1.001 ? Math.round((v - lo) / (span || 1) * 100) + '%' : v.toFixed(span > 5 ? 1 : 2)),
    set: v => { run('turn', { name: q.name, value: q.choices ? q.choices[Math.round(v)] : v }); } });
}
// A pin plays the comparison through the very same slider. Press again
// to return to the page's sound. Moving the slider releases the pin.
function pinnedSlider(q) {
  const D = Desk(), pin = D.page.pins?.[q.name], slider = sliderOf(q);
  if (!pin) return slider;
  const [value, words] = pin;
  const toggle = () => run('turn', { name: q.name, value: D.stands(q) === value ? q.now : value });
  return h('div', { class: 'lf-pair' }, slider, button('lf-pin', words, toggle,
    { 'data-pin': q.name, 'aria-label': q.title + ' — ' + words, 'aria-pressed': String(D.stands(q) === value) }));
}
function keysOf(page) {
  const mid = keyOf(page), low = clamp(Math.round((mid - 6) / 12) * 12, 12, 96), { whites, keys } = root.S88Keybed.lay(low, low + 12), names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const bed = h('div', { class: 'lf-keys', role: 'group', 'aria-label': msg('synthbook-keys') }, keys.slice().sort((a, b) => a.black - b.black).map(k => h('button', { type: 'button', class: k.black ? 'is-black' : '', 'data-n': k.n, 'aria-label': names[k.n % 12] + (Math.floor(k.n / 12) - 1), style: { left: k.x * 100 + '%', width: k.w * 100 + '%' } })));
  bed.style.setProperty('--whites', whites);
  // (one finger: drawn along the keys it plays them one after another. One that only taps, or is on its way to scroll the page, is told apart by the hold)
  let down = null; const at = e => document.elementFromPoint(e.clientX, e.clientY)?.closest('.lf-keys button'), up = () => { if (down != null) run('key', { value: down, up: true }); down = null; };
  const on = b => { const n = b ? +b.dataset.n : down; if (n === down) return; up(); down = n; run('key', { value: n }); }, tapped = b => { if (!b) return; const n = +b.dataset.n; run('key', { value: n }); setTimeout(() => run('key', { value: n, up: true }), 500); };
  root.S88Hold.over(bed, e => { if (!e.button && root.S88Hold.start(e, { move: q => on(at(q)), end: up, cancel: up })) on(at(e)); }, e => tapped(at(e)));
  bed.addEventListener('click', e => { if (!e.detail) tapped(e.target.closest('button')); });
  return bed;
}
const seg = (/** @type {string} */ name, list) => h('div', { class: 'lf-seg', role: 'group', 'aria-label': name }, list.map(([id, text, act]) => button('', text, act, { 'data-seg': id, 'aria-pressed': 'false' })));
async function show(box, host) {
  stop();
  const D = Desk(), page = D.page, list = await D.sections(), all = list.flatMap(s => s.pages.map(p => ({ id: s.id + '/' + p[0], name: p[1] }))), at = all.findIndex(p => p.id === page.id), sec = list.find(s => s.id === page.section);
  if (D.page !== page) return;
  if (page.effect && !dry) { dry = {}; root.S88L.fetchText('synthbook/pages/dry.json').then(t => { if (t) dry = JSON.parse(t); if (leaf) plot(null); }, () => {}); }
  const drawing = Play().pageOf(page.sound), open = (/** @type {string} */ id) => () => { host.moved(); run('page', { value: id, stay: true }); }, turn = (p, way) => (p ? h('button', { type: 'button', class: 'bk-turn is-' + way, onclick: open(p.id) }, h('small', null, msg(way === 'before' ? 'synthbook-before' : 'synthbook-after')), p.name) : h('span'));
  const play = h('button', { type: 'button', class: 'bk-play', 'aria-pressed': 'false', 'data-lf-play': true, onclick: () => run(D.on ? 'hush' : 'hear'), html: '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="is-go" d="M7 4l13 8-13 8z"/><path class="is-stop" d="M6 5h12v14H6z"/></svg><span></span>' });
  const sketch = h('div', { class: 'lf-sketch' }), canvas = h('canvas', { class: 'lf-out', role: 'img', 'aria-label': msg('synthbook-out') }), say = h('p', { class: 'lf-say', 'aria-live': 'polite' });
  const see = page.effect && !/^(echo|rooms|dynamics)$/.test(page.section) || !page.effect && /^(voices|grains)$/.test(page.section) ? 'spectrum' : 'wave';
  const looks = v => () => { leaf.see = v; marks(); plot(D.sees()); };
  const part = (/** @type {string} */ name, title, ...kids) => h('section', { class: 'lf-part is-' + name, 'aria-label': title }, h('h2', null, title), kids);
  const el = h('article', { class: 'lf' },
    h('nav', { class: 'bk-top' }, button('', msg('synthbook-how'), () => { host.moved(); host.contents(''); }), button('lf-sec', sec.name, () => { host.moved(); host.contents(sec.id); }), h('span', { class: 'lf-gap' }),
      button('lf-look', msg('synthbook-by-hand'), () => run('sketch'), { 'data-lf-look': true })),
    h('h1', { tabindex: '-1' }, page.title), sketch,
    h('div', { class: 'lf-row' },
      part('in', msg('synthbook-in'), play, page.effect ? seg(msg('synthbook-in'), FEEDS.map(f => [f, msg(FEED_KEY[f] || 'synthbook-feed-voice'), () => run('feed', { value: f })])) : keysOf(page)),
      part('dials', msg('synthbook-dials'), h('div', { class: 'lf-dials' }, D.dials.map(pinnedSlider))),
      part('out', msg('synthbook-out'), canvas, h('div', { class: 'lf-ways' }, page.effect && seg(msg('synthbook-out'), [['dry', msg('synthbook-dry'), () => run('past', { value: true })], ['wet', msg('synthbook-wet'), () => run('past', { value: false })]]),
        seg(msg('synthbook-out'), [['wave', msg('synthbook-see-wave'), looks('wave')], ['spectrum', msg('synthbook-see-spectrum'), looks('spectrum')]])))),
    say, h('p', { class: 'lf-words' }, page.say),
    !!page.of?.length && h('p', { class: 'lf-also' }, h('b', null, msg('synthbook-also')), ' ',
      page.of.map(relatedName).join(' · ')),
    h('div', { class: 'lf-acts' }, button('lf-use', msg('synthbook-use'), () => run('use')), page.record && button('lf-link', msg('synthbook-more'), () => { host.moved(); run('record', { value: page.record, stay: true }); }), drawing && button('lf-link', msg('synthbook-to-drawing'), () => host.drawing(drawing.id))),
    h('nav', { class: 'bk-foot' }, turn(all[at - 1], 'before'), turn(all[at + 1], 'after')));
  box.innerHTML = ''; const outer = h('div', { class: 'bk is-leaf' }, el); box.append(outer);
  leaf = { box: outer, sketch, canvas, say, see, art: null, drawn: 0, raf: 0, until: 0, settles: 0, vu: 0, slot: -1, wet: fresh(), heard: {}, input: D.input };
  let wide = 0; leaf.size = new root.ResizeObserver(() => { const w = sketch.clientWidth; if (w && w !== wide) { wide = w; paint(null); plot(D.sees()); } }); leaf.size.observe(sketch);
  marks(); await draw(); wake();
}
function marks() {
  const l = leaf, D = Desk(), q = s => l.box.querySelector(s), press = (/** @type {string} */ id, /** @type {boolean} */ on) => q(`[data-seg="${id}"]`)?.setAttribute('aria-pressed', String(!!on)); if (!D.page) return;
  const clean = D.sketchOff(); root.S88Sketch.plain = clean; l.box.classList.toggle('is-clean', clean); q('[data-lf-look]').setAttribute('aria-pressed', String(!clean));
  const play = q('[data-lf-play]'); play.setAttribute('aria-pressed', String(D.on)); play.querySelector('span').textContent = msg(D.on ? 'synthbook-stop' : 'synthbook-hear');
  for (const f of FEEDS) press(f, D.input === f); press('dry', D.past); press('wet', !D.past); press('wave', l.see === 'wave'); press('spectrum', l.see === 'spectrum');
  for (const b of l.box.querySelectorAll('.lf-keys button')) b.classList.toggle('is-down', D.down.has(+b.dataset.n));
  l.say.textContent = D.say; l.say.hidden = !D.say;
}
/** the desk has changed */
function told(what) {
  const l = leaf, D = Desk(); if (!l || !D.page) return;
  if (what === 'turned') {
    l.wet = fresh();
    l.settles = performance.now() + 250;
    for (const q of D.dials) {
      const e = l.box.querySelector(`.rg[data-k="${q.name}"]`), v = D.stands(q);
      if (e && !e.classList.contains('turning')) e.sees(q.choices ? q.choices.indexOf(v) : v);
      l.box.querySelector(`[data-pin="${q.name}"]`)?.setAttribute('aria-pressed', String(v === D.page.pins?.[q.name][0]));
    }
    if (l.art?.photo) { wake(); return; }
    if (l.art?.moves && D.page.draw) { if (!l.raf) paint(null); } else draw();
    wake();
    return;
  }
  marks();
  if (what === 'sketch') { if (!l.art?.photo) draw(); return; }
  if (what !== 'struck') { l.settles = performance.now() + 300; if (l.input !== D.input) { l.wet = fresh(); l.input = D.input; } }
  if (D.on || D.down.size) wake();
}
function stop() { if (!leaf) return; if (leaf.raf) root.cancelAnimationFrame(leaf.raf); leaf.size.disconnect(); leaf = null; }
root.S88SynthbookLeaf = { show, told, stop, picture, bandsOf, BANDS, SLOTS };
})(typeof window !== 'undefined' ? window : globalThis);
