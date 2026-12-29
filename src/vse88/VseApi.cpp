// The VSE-88's C API, for its WebAssembly module (wasm/build_vse88.sh -> ui/vse88.js + ui/vse88.wasm) and for tests.
// One chip. The screen sets the channels' parameters by number, sends notes, ticks once a frame period and reads the
// picture as RGBA for a canvas (docs/STELLATE88.md 43.7).
#include "Vse88.h"

#include <algorithm>
#include <memory>
#include <string>
#include <vector>

#ifdef __EMSCRIPTEN__
#include <emscripten/emscripten.h>
#define VSE_API extern "C" EMSCRIPTEN_KEEPALIVE
#else
#define VSE_API extern "C"
#endif

namespace {
std::unique_ptr<vse88::Chip> chip;
uint8_t rgba[vse88::MAX_PIXELS * 4];
vse88::Chip &the() {
  if (!chip) chip = std::make_unique<vse88::Chip>(30);
  return *chip;
}
}  // namespace

// The channel's parameters, by number (the screen's ui/os/hires/vid.js keeps the same list).
enum VseParam {
  P_GEN, P_SEED, P_SPEED, P_FADER, P_BLEND, P_MUTE, P_SOLO, P_ENV_ON, P_A, P_D, P_S, P_R, P_X, P_Y, P_ZOOM,
  P_LEVEL, P_WIPE, P_WIPE_POS, P_CLIP, P_LOOP_A, P_LOOP_B, P_PINGPONG, P_WIPE_SOFT, P_WIPE_BORDER, P_WIPE_BCOL, P_WIPE_REV, P_FONT, P_LOOK,
  P_K0, P_K1, P_K2, P_K3, P_K4, P_K5, P_K6, P_K7,  // the source page's settings (43.15)
  P_ROT_X, P_ROT_Y, P_ROT_Z, P_EYE,                // the DVE (43.19): 1024ths of a turn each; the eye, 64..1024 pixels
  P_CLIP_BEATS, P_SONG_STEP,
  P_CLIP_AGE, P_CLIP_RATE, P_CLIP_OFFSET, P_CLIP_REPEAT, P_CLIP_REVERSE, P_CLIP_HOLD, P_MIRROR, P_HUE_STEP, P_JOIN, P_STRIDE, P_ALTERNATE, P_FLIP, P_CLOCK_TEMPO,
  P_COUNT
};
// The master's, by number. TEMPO: the song's, hundredths of a beat a minute (what a beat is to colour cycling, 43.18).
// AA: the edges smoothed, 0 off, 1 LOW, 2 HIGH (43.36).
enum VseMaster { M_TRAILS, M_ECHO, M_ECHO_MIX, M_STROBE, M_SCAN, M_PULSE, M_TEMPO, M_AA, M_PREVIEW_FRAME, M_COUNT };

namespace {
// Registers, picture programs and titles share the same bank addresses.
vse88::Channel &bank(int ch) { return ch < vse88::CHANNELS ? the().ch[size_t(ch)] : the().outgoing[size_t(ch - vse88::CHANNELS)]; }
char text[256];  // the screen writes a string here (vse_buf), then names what it is for
}

// the pixel microcode (43.20): the screen writes a program's integers here (vse_ibuf: [kind, pal, n, n x (op, d, a, b,
// imm)]), then gives it to a channel's slot: 0 its USER generator, 1 its USER effect, 2 its USER wipe. count 0 clears
// the slot. 1 if taken, 0 if refused (the slot cleared).
namespace {
int32_t ibuf[3 + vse88::PIX_MAX * 5];
}
VSE_API int32_t *vse_ibuf() { return ibuf; }
/// Load a pixel program from the shared buffer returned by `vse_ibuf()`.
/// @param ch Zero-based channel in the active or outgoing bank.
/// @param slot Select 0 for a source, 1 for an effect or 2 for a wipe.
/// @param count Number of 32-bit integers. Zero clears the slot.
/// @return One on success. Zero after clearing, on an invalid address, or
/// if verification fails. An invalid program clears a valid target slot.
VSE_API int vse_prog(int ch, int slot, int count) {
  if (ch < 0 || ch >= 2 * vse88::CHANNELS || slot < 0 || slot > 2) return 0;
  vse88::Channel &c = bank(ch);
  auto p = count > 0 ? vse88::pixFrom(ibuf, count < int(sizeof ibuf / 4) ? count : int(sizeof ibuf / 4)) : nullptr;
  if (p && int(p->kind) != slot) p = nullptr;
  (slot == 0 ? c.pixGen : slot == 1 ? c.pixFx : c.pixWipe) = p;
  return p ? 1 : 0;
}

// (the tests: the program in vse_ibuf run at one pixel, as a channel with seed 1, no note, speed 64 and its settings 0
// runs it; -999999 if it is refused) so the core's interpreter (ui/os/core/micro-pix.js) is held to the chip's
VSE_API int vse_pix_eval(int count, int x, int y, int t) {
  auto p = vse88::pixFrom(ibuf, count < int(sizeof ibuf / 4) ? count : int(sizeof ibuf / 4));
  if (!p) return -999999;
  vse88::PixCtx c; c.t = t;
  return vse88::pixRun(*p, c, x, y);
}

VSE_API void vse_init(int fps) { chip = std::make_unique<vse88::Chip>(fps); }
// the picture's size (43.16): 0 320 x 200, 1 WIDE 384 x 216; a new chip after (as vse_init), the clips kept by the screen
VSE_API void vse_size(int wide) { vse88::setWide(wide != 0); }
VSE_API int vse_w() { return vse88::W; }
VSE_API int vse_h() { return vse88::H; }

VSE_API void vse_set(int ch, int param, int v) {
  if (ch < 0 || ch >= 2 * vse88::CHANNELS) return;
  vse88::Channel &c = bank(ch);
  auto clamp = [](int x, int lo, int hi) { return x < lo ? lo : x > hi ? hi : x; };
  switch (param) {
    case P_GEN: c.gen = vse88::Gen(clamp(v, 0, vse88::GENS - 1)); break;
    case P_SEED: c.seed = uint32_t(v); break;
    case P_SPEED: c.speed = clamp(v, 0, 255); break;
    case P_FADER: c.fader = clamp(v, 0, 255); break;
    case P_BLEND: c.blend = vse88::Blend(clamp(v, 0, 4)); break;
    case P_MUTE: c.mute = v != 0; break;
    case P_SOLO: c.solo = v != 0; break;
    case P_ENV_ON: c.env.on = v != 0; break;
    case P_A: c.env.a = clamp(v, 0, 300); break;
    case P_D: c.env.d = clamp(v, 0, 300); break;
    case P_S: c.env.s = clamp(v, 0, 255); break;
    case P_R: c.env.r = clamp(v, 0, 300); break;
    case P_X: c.x = clamp(v, -640, 640); break;
    case P_Y: c.y = clamp(v, -400, 400); break;
    case P_ZOOM: c.zoom = clamp(v, 32, 2048); break;
    case P_LEVEL: c.level = clamp(v, 0, 255); break;
    case P_WIPE: c.wipe = clamp(v, vse88::WIPE_USER, vse88::wipeCount() - 1); break;  // (WIPE_USER, -2: its own, 43.20)
    case P_WIPE_POS: c.wipePos = clamp(v, 0, 256); break;
    case P_CLIP: c.clip = clamp(v, 0, vse88::CLIP_SLOTS - 1); break;
    case P_LOOP_A: c.loopA = clamp(v, 0, vse88::CLIP_FRAMES - 1); break;
    case P_LOOP_B: c.loopB = clamp(v, 0, vse88::CLIP_FRAMES); break;
    case P_PINGPONG: c.pingpong = v != 0; break;
    case P_WIPE_SOFT: c.wipeSoft = clamp(v, 0, 64); break;
    case P_WIPE_BORDER: c.wipeBorder = clamp(v, 0, 32); break;
    case P_WIPE_BCOL: c.wipeBorderCol = vse88::Rgb12(clamp(v, 0, 4095)); break;
    case P_WIPE_REV: c.wipeRev = v != 0; break;
    case P_FONT: c.font = clamp(v, 0, vse88::FONTS - 1); break;
    case P_LOOK: c.look = clamp(v, 0, vse88::LOOKS - 1); break;
    case P_K0: case P_K1: case P_K2: case P_K3: case P_K4: case P_K5: case P_K6: case P_K7: c.knob[size_t(param - P_K0)] = clamp(v, 0, 255); break;
    case P_ROT_X: c.rotX = ((v % 1024) + 1024) % 1024; break;  // (a turn and back is where it was: kept 0..1023)
    case P_ROT_Y: c.rotY = ((v % 1024) + 1024) % 1024; break;
    case P_ROT_Z: c.rotZ = ((v % 1024) + 1024) % 1024; break;
    case P_CLIP_BEATS: c.clipBeats = clamp(v, 0, 16); break;
    case P_SONG_STEP: c.songStep = v; break;
    case P_CLIP_AGE: c.clock.age = v; break;
    case P_CLIP_RATE: c.clock.rate = clamp(v, 25, 400); break;
    case P_CLIP_OFFSET: c.clock.offset = clamp(v, 0, 255); break;
    case P_CLIP_REPEAT: c.clock.repeat = clamp(v, 0, 256); break;
    case P_CLIP_REVERSE: c.clock.reverse = v != 0; break;
    case P_CLIP_HOLD: c.clock.hold = v != 0; break;
    case P_STRIDE: c.clock.stride = clamp(v, -256, 256); break;
    case P_ALTERNATE: c.clock.alternate = v != 0; break;
    case P_CLOCK_TEMPO: c.clockTempo = v ? clamp(v, 1000, 60000) : 0; break;
    case P_FLIP: c.clock.flip = v != 0; break;
    case P_MIRROR: c.mirror = v != 0; break;
    case P_JOIN: c.join = clamp(v, 0, 2); break;
    case P_HUE_STEP: c.hueStep = clamp(v, 0, 254); break;
    case P_EYE: c.eye = clamp(v, 64, 1024); break;
    default: break;
  }
}

VSE_API void vse_master(int param, int v) {
  vse88::Master &m = the().master;
  auto clamp = [](int x, int lo, int hi) { return x < lo ? lo : x > hi ? hi : x; };
  switch (param) {
    case M_TRAILS: m.trails = clamp(v, 0, 255); break;
    case M_ECHO: m.echo = clamp(v, 0, 60); break;
    case M_ECHO_MIX: m.echoMix = clamp(v, 0, 255); break;
    case M_STROBE: m.strobe = clamp(v, 0, 120); break;
    case M_SCAN: m.scan = clamp(v, 0, 255); break;
    case M_PULSE: m.pulse = clamp(v, 0, 64); break;
    case M_TEMPO: m.tempo = clamp(v, 1000, 60000); break;
    case M_PREVIEW_FRAME: m.previewFrame = clamp(v, -1, 1000000); break;
    case M_AA: m.aa = clamp(v, 0, 2); break;
    default: break;
  }
}

// A string for the chip: the screen writes up to 255 bytes at vse_buf(), then says what they are.
VSE_API char *vse_buf() { return text; }
// WORDS: channel ch says the n bytes written.
VSE_API void vse_text(int ch, int n) {
  if (ch < 0 || ch >= 2 * vse88::CHANNELS) return;
  bank(ch).text.assign(text, size_t(n < 0 ? 0 : n > 255 ? 255 : n));
}
// PAINT's TEXT (43.18): the n bytes written, one line in font at cap height size, as a coverage mask (0..255) of
// vse_w() x vse_h() a byte a pixel: its left 8 px in, its baseline at size * 5 / 4 + 4. Returns the mask; vse_type_w()
// is the width the line takes, in px
namespace { std::vector<uint8_t> typeBuf; int typeW = 0; }
VSE_API uint8_t *vse_type(int font, int size, int n) {
  typeW = vse88::typeLine(typeBuf, font, std::string(text, size_t(n < 0 ? 0 : n > 255 ? 255 : n)), size);
  return typeBuf.data();
}
VSE_API int vse_type_w() { return typeW; }
// The karaoke title: line 1 is the first n1 bytes written, line 2 the n2 after; sung letters, the fraction, the dots.
VSE_API void vse_title(int n1, int n2, int sung, int frac, int dots) {
  vse88::Title &t = the().title;
  n1 = n1 < 0 ? 0 : n1 > 255 ? 255 : n1;
  n2 = n2 < 0 ? 0 : n1 + n2 > 255 ? 255 - n1 : n2;
  t.line1.assign(text, size_t(n1));
  t.line2.assign(text + n1, size_t(n2));
  t.sung = sung < 0 ? 0 : sung, t.frac = frac < 0 ? 0 : frac > 255 ? 255 : frac, t.dots = dots < 0 ? 0 : dots > 4 ? 4 : dots;
}

// The crawl (43.12): the n bytes written run along the bottom at speed (1/16 px a frame period), in the band's colour
// and the text's (12-bit); n 0 takes it away. New text starts from the right; the same text goes on where it was.
VSE_API void vse_crawl(int n, int speed, int bg, int fg) {
  vse88::Chip &c = the();
  n = n < 0 ? 0 : n > 255 ? 255 : n;
  std::string s(text, size_t(n));
  if (s != c.crawl.text) c.crawl.text = s, c.crawl.start = c.frameNo();
  c.crawl.speed = speed < 0 ? 0 : speed > 256 ? 256 : speed;
  c.crawl.bg = vse88::Rgb12(bg < 0 ? 0 : bg > 4095 ? 4095 : bg), c.crawl.fg = vse88::Rgb12(fg < 0 ? 0 : fg > 4095 ? 4095 : fg);
}

// TYPE CARTRIDGE 1 in (1) or out (0) of the card's slot (43.13)
VSE_API void vse_cart(int on) { the().cart = on != 0; }
// FACES DISK 1 in (1) or out (0) of the drive (43.32)
VSE_API void vse_disk(int on) { the().disk = on != 0; }

// Clip memory: slot's frames made (each CLIP_PIXELS bytes, 320 x 200) and its palette (256 12-bit words), for the screen to fill.
VSE_API int vse_clip_alloc(int slot, int frames) {
  if (slot < 0 || slot >= vse88::CLIP_SLOTS) return 0;
  frames = frames < 0 ? 0 : frames > vse88::CLIP_FRAMES ? vse88::CLIP_FRAMES : frames;
  vse88::Clip &k = the().clips[size_t(slot)];
  k.frames.assign(size_t(frames), std::vector<uint8_t>(size_t(vse88::CLIP_PIXELS), 0));
  k.pal.fill(0);
  k.cycle.clear();
  return frames;
}
// A clip's colour cycling (43.18): its ranges cleared, then each added in order, at most four: its entries lo..hi
// (either way round), rate (steps a second; with beat, steps a beat), rev (the other way), on.
VSE_API void vse_clip_cycle_clear(int slot) { if (slot >= 0 && slot < vse88::CLIP_SLOTS) the().clips[size_t(slot)].cycle.clear(); }
VSE_API void vse_clip_cycle_add(int slot, int lo, int hi, int rate, int beat, int rev, int on) {
  if (slot < 0 || slot >= vse88::CLIP_SLOTS) return;
  auto &cy = the().clips[size_t(slot)].cycle;
  auto clamp = [](int x, int lo_, int hi_) { return x < lo_ ? lo_ : x > hi_ ? hi_ : x; };
  if (cy.size() < size_t(vse88::CYCLES)) cy.push_back({clamp(lo, 0, 255), clamp(hi, 0, 255), clamp(rate, 0, 255), beat != 0, rev != 0, on != 0});
}
VSE_API int vse_clip_cycles(int slot) { return slot >= 0 && slot < vse88::CLIP_SLOTS ? int(the().clips[size_t(slot)].cycle.size()) : 0; }
VSE_API uint8_t *vse_clip_frame(int slot, int i) {
  if (slot < 0 || slot >= vse88::CLIP_SLOTS) return nullptr;
  vse88::Clip &k = the().clips[size_t(slot)];
  return i >= 0 && i < int(k.frames.size()) ? k.frames[size_t(i)].data() : nullptr;
}
VSE_API uint16_t *vse_clip_pal(int slot) { return slot >= 0 && slot < vse88::CLIP_SLOTS ? the().clips[size_t(slot)].pal.data() : nullptr; }
VSE_API int vse_clip_frames(int slot) { return slot >= 0 && slot < vse88::CLIP_SLOTS ? int(the().clips[size_t(slot)].frames.size()) : 0; }

// MOTION and SOLID (43.33, 43.34): the screen writes a scene list's n integers at vse_scene_buf(n), then loads them
// into a slot (n 0: the slot's scene taken away). 1 if taken, 0 if refused (the slot then has none). Each frame period
// the screen gives the slot's time, in 256ths of a sixteenth; the chip draws the scene at it when a channel plays it.
namespace { std::vector<int32_t> sceneBuf; vse88::SceneDraw sceneGot; }
VSE_API int32_t *vse_scene_buf(int n) { sceneBuf.assign(size_t(n < 1 ? 1 : n > (1 << 22) ? (1 << 22) : n), 0); return sceneBuf.data(); }
VSE_API int vse_scene(int slot, int n) {
  if (slot < 0 || slot >= vse88::CLIP_SLOTS) return 0;
  auto sc = n > 0 && size_t(n) <= sceneBuf.size() ? vse88::sceneFrom(sceneBuf.data(), n) : nullptr;
  the().scene[size_t(slot)] = sc;
  return sc ? 1 : 0;
}
VSE_API void vse_scene_time(int slot, int t) { if (slot >= 0 && slot < vse88::CLIP_SLOTS) the().sceneTime[size_t(slot)] = t; }
// (the tests, and a frame drawn for the screen: the slot's scene drawn now at t; its cost returned, its pixels and
// triangles from vse_scene_stat (0, 1), its frame (CLIP_PIXELS) at vse_scene_px)
VSE_API unsigned vse_scene_draw(int slot, int t) { if (slot < 0 || slot >= vse88::CLIP_SLOTS) return 0; sceneGot = the().drawScene(slot, t); return sceneGot.cost; }
VSE_API unsigned vse_scene_stat(int k) { return k == 0 ? sceneGot.pixels : k == 1 ? sceneGot.tris : sceneGot.cost; }
VSE_API const uint8_t *vse_scene_px(int slot) { return slot >= 0 && slot < vse88::CLIP_SLOTS && !the().sceneFrame(slot).empty() ? the().sceneFrame(slot).data() : nullptr; }

// The pitch bars (43.11): cleared, then each of the singer's notes near now added (start and length in 1/16 steps
// from now, the pitch)
VSE_API void vse_pitch_clear() { the().title.bars.clear(); }
VSE_API void vse_pitch_add(int start, int len, int note) {
  auto &b = the().title.bars;
  if (b.size() < 64 && len > 0) b.push_back({start, len, note < 0 ? 0 : note > 127 ? 127 : note});
}

// The wipe pattern generator: how many, their families, a name (written at vse_buf, its length returned), and an
// icon: the ramp sampled at w x h (at most 64 x 40), a byte a pixel, for the screen to draw its geometry.
VSE_API int vse_wipe_count() { return vse88::wipeCount(); }
VSE_API int vse_wipe_families() { return vse88::wipeFamilies(); }
VSE_API int vse_wipe_family(int id) { return vse88::wipeFamily(id); }
namespace { int putText(const std::string &s) { size_t n = s.size() < 255 ? s.size() : 255; std::copy(s.begin(), s.begin() + long(n), text); return int(n); } }
VSE_API int vse_wipe_name(int id) { return putText(vse88::wipeName(id)); }
VSE_API int vse_wipe_family_name(int f) { return putText(vse88::wipeFamilyName(f)); }
namespace { uint8_t icon[64 * 40]; }
VSE_API uint8_t *vse_wipe_icon(int id, int w, int h) {
  w = w < 1 ? 1 : w > 64 ? 64 : w, h = h < 1 ? 1 : h > 40 ? 40 : h;
  for (int y = 0; y < h; ++y)
    for (int x = 0; x < w; ++x) icon[y * w + x] = uint8_t(vse88::wipeRamp(id, (x * 2 + 1) * vse88::W / (2 * w), (y * 2 + 1) * vse88::H / (2 * h)));
  return icon;
}

VSE_API void vse_note_on(int ch, int pitch, int vel) { if (ch >= 0 && ch < vse88::CHANNELS) the().noteOn(ch, pitch, vel); }
VSE_API void vse_note_off(int ch, int pitch) { if (ch >= 0 && ch < vse88::CHANNELS) the().noteOff(ch, pitch); }
// Every channel's notes let go (the transport stopped).
VSE_API void vse_all_off() {
  for (int i = 0; i < vse88::CHANNELS; ++i) {
    vse88::Channel &c = the().ch[size_t(i)];
    c.held.clear();
    c.envelope.noteOff();
  }
}

// One frame period: 1 if a new frame was drawn.
VSE_API int vse_sample() { return the().sample() ? 1 : 0; }
VSE_API unsigned vse_layer_cost(int i) {
  return i >= 0 && i < vse88::CHANNELS ? the().layerCost[size_t(i)] : 0;
}
VSE_API int vse_tick() { return the().tick() ? 1 : 0; }
VSE_API unsigned vse_cost() { return the().lastCost(); }
VSE_API unsigned vse_next_cost() { return the().frameCost(); }
VSE_API unsigned vse_budget() { return the().budget(); }
VSE_API unsigned vse_frames_drawn() { return the().framesDrawn(); }
VSE_API int vse_frame_no() { return the().frameNo(); }
VSE_API unsigned vse_checksum() { return the().picture().checksum(); }
VSE_API int vse_opacity(int ch) { return ch >= 0 && ch < vse88::CHANNELS ? the().ch[size_t(ch)].opacity() : 0; }
VSE_API int vse_note(int ch) { return ch >= 0 && ch < vse88::CHANNELS ? the().ch[size_t(ch)].note : -1; }
VSE_API unsigned vse_vram() { return vse88::Chip::vramUsed(); }

/// Read the current picture as RGBA. Each 5-bit color component expands
/// to 8 bits and alpha is always 255. Use `vse_w()` and `vse_h()` to
/// distinguish the standard 320 × 200 picture from wide mode (384 × 216).
/// @return Borrowed buffer of width × height × 4 bytes. Copy before the next call.
VSE_API uint8_t *vse_rgba() {
  const auto &px = the().picture().px;
  for (int i = 0; i < vse88::PIXELS; ++i) {
    vse88::Rgb15 c = px[size_t(i)];
    int r = vse88::r15(c), g = vse88::g15(c), b = vse88::b15(c);
    rgba[i * 4 + 0] = uint8_t((r << 3) | (r >> 2));
    rgba[i * 4 + 1] = uint8_t((g << 3) | (g >> 2));
    rgba[i * 4 + 2] = uint8_t((b << 3) | (b >> 2));
    rgba[i * 4 + 3] = 255;
  }
  return rgba;
}
