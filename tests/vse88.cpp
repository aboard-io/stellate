// The VSE-88's first pass (docs/STELLATE88.md section 43): blends, the envelope, KEY-OVER, the budget dropping the frame
// rate (never the frame), determinism from a seed and a frame checksum as a golden, video RAM.
#include "../src/vse88/Vse88.h"

#include <cstdio>
#include <memory>
#include <cstdlib>
#include <string>
#include <vector>

using namespace vse88;

static int fails = 0;
#define CHECK(cond, ...)                                    \
  do {                                                      \
    if (!(cond)) {                                          \
      ++fails;                                              \
      std::printf("FAIL %s:%d %s: ", __FILE__, __LINE__, #cond); \
      std::printf(__VA_ARGS__);                             \
      std::printf("\n");                                    \
    }                                                       \
  } while (0)

static void blends() {
  CHECK(gun4to5(0) == 0 && gun4to5(15) == 31 && gun4to5(8) == 17, "widening");
  CHECK(widen(0xFFF) == 0x7FFF && widen(0) == 0, "white and black widen");
  CHECK(widen(0xF00) == rgb15(31, 0, 0), "red widens");
  CHECK(blendGun(Blend::ADD, 20, 20) == 31 && blendGun(Blend::ADD, 3, 4) == 7, "ADD saturates");
  for (int a = 0; a < 32; ++a) {
    CHECK(blendGun(Blend::MULTIPLY, a, 31) == a && blendGun(Blend::MULTIPLY, a, 0) == 0, "MULTIPLY by white, black: %d", a);
    CHECK(blendGun(Blend::SCREEN, a, 0) == a && blendGun(Blend::SCREEN, a, 31) == 31, "SCREEN by black, white: %d", a);
    CHECK(blendGun(Blend::DIFFERENCE, a, a) == 0 && blendGun(Blend::DIFFERENCE, a, 0) == a, "DIFFERENCE: %d", a);
    for (int b = 0; b < 32; ++b) {
      CHECK(blendGun(Blend::MULTIPLY, a, b) == blendGun(Blend::MULTIPLY, b, a), "MULTIPLY commutes");
      CHECK(blendGun(Blend::SCREEN, a, b) >= (a > b ? a : b), "SCREEN never darkens");
    }
  }
  Rgb15 d = rgb15(10, 20, 30), s = rgb15(31, 5, 0);
  for (Blend b : {Blend::ADD, Blend::MULTIPLY, Blend::SCREEN, Blend::DIFFERENCE, Blend::KEY}) {
    CHECK(blendPixel(b, d, s, 0) == d, "opacity 0 leaves the picture below");
    Rgb15 whole = rgb15(blendGun(b, 10, 31), blendGun(b, 20, 5), blendGun(b, 30, 0));
    CHECK(blendPixel(b, d, s, 255) == whole, "opacity 255 is the blend whole");
  }
  CHECK(blendPixel(Blend::KEY, rgb15(0, 0, 0), rgb15(30, 30, 30), 128) == rgb15(15, 15, 15), "half opacity is halfway");
}

static void envelope() {
  Adsr p{true, 3, 2, 128, 4};
  Envelope e;
  e.tick(p);
  CHECK(e.level() == 0, "silent before a note");
  e.noteOn(127);
  e.tick(p); int l1 = e.level();
  e.tick(p); int l2 = e.level();
  e.tick(p); int l3 = e.level();
  CHECK(0 < l1 && l1 < l2 && l2 < l3 && l3 == 255, "attack over 3 frames: %d %d %d", l1, l2, l3);
  e.tick(p); e.tick(p);
  CHECK(e.level() == 128, "decayed to sustain in 2 frames: %d", e.level());
  for (int i = 0; i < 10; ++i) e.tick(p);
  CHECK(e.level() == 128, "sustain holds");
  e.noteOff();
  e.tick(p); e.tick(p); e.tick(p);
  CHECK(e.level() > 0, "releasing");
  e.tick(p);
  CHECK(e.level() == 0, "released in 4 frames: %d", e.level());
  Envelope soft;
  soft.noteOn(64);
  soft.tick(Adsr{true, 0, 0, 255, 0});
  CHECK(soft.level() == 64 * 255 / 127, "velocity sets the peak: %d", soft.level());
}

static Channel plasma(uint32_t seed, Blend b) {
  Channel c;
  c.gen = Gen::PLASMA, c.seed = seed, c.blend = b, c.fader = 255;
  return c;
}

static void paletteMix() {
  // The low byte supplies green and blue. A second indexed channel adds red.
  Chip c;
  for (int i = 0; i < 2; ++i) {
    auto &ch = c.ch[i];
    ch.gen = Gen::CLIP, ch.clip = i, ch.fader = 255, ch.blend = Blend::ADD;
    auto &clip = c.clips[i];
    clip.frames.emplace_back(PIXELS, 0);
    for (int k = 0; k < 256; ++k) clip.pal[k] = i ? (k & 15) << 8 : k;
    for (int k = 0; k < 4096; ++k) clip.frames[0][k] = uint8_t(i ? k >> 8 : k & 255);
  }
  Picture out;
  c.render(0, out);
  int matches = 0;
  for (int k = 0; k < 4096; ++k) matches += out.px[k] == widen(k);
  CHECK(matches == 4096, "two indexed channels can show all 4096 source colours together: %d", matches);
}

static void keyOver() {
  // BARS keyed over a PLASMA: where a bars row is colour 0 the plasma shows through untouched.
  Chip a, b;
  a.ch[0] = plasma(3, Blend::ADD);
  b.ch[0] = plasma(3, Blend::ADD);
  a.ch[1].gen = Gen::BARS, a.ch[1].blend = Blend::KEY, a.ch[1].fader = 255, a.ch[1].seed = 5;
  a.tick();
  b.tick();
  int same = 0, differ = 0;
  for (int y = 0; y < H; ++y) {
    bool clear = a.ch[1].frame.at(0, y) == 0;
    bool eq = true;
    for (int x = 0; x < W; ++x) eq &= a.picture().px[size_t(y * W + x)] == b.picture().px[size_t(y * W + x)];
    if (clear) { CHECK(eq, "a keyed-out row shows the plasma: %d", y); ++same; }
    else differ += !eq;
  }
  CHECK(same > 20 && differ > 20, "some rows clear, some bars: %d %d", same, differ);
}

static int drawnIn(Chip &c, int ticks) {
  int n = 0;
  for (int i = 0; i < ticks; ++i) n += c.tick();
  return n;
}

static void budget() {
  {
    Chip c;
    CHECK(c.budget() == 512000, "512,000 cycles a frame at 30: %u", c.budget());
    CHECK(c.frameCost() == 0 && drawnIn(c, 30) == 30, "a black chip costs nothing");
  }
  {
    Chip c;
    c.ch[0].gen = Gen::BARS, c.ch[0].fader = 255;
    CHECK(drawnIn(c, 30) == 30, "one BARS: 30 fps");
  }
  {
    Chip c;
    c.ch[0] = plasma(1, Blend::ADD), c.ch[1] = plasma(2, Blend::ADD);
    CHECK(c.frameCost() == c.budget(), "two PLASMAs added are the budget exactly: %u", c.frameCost());
    CHECK(drawnIn(c, 30) == 30, "and hold 30 fps");
  }
  {
    Chip c;
    // (multiplied onto black is black: the first is added)
    for (int i = 0; i < 4; ++i) c.ch[size_t(i)] = plasma(uint32_t(i + 1), i ? Blend::MULTIPLY : Blend::ADD);
    CHECK(c.frameCost() == 64000u * 19u, "a PLASMA and three multiplied over it: %u", c.frameCost());
    Chip ref = c;
    Picture held, fresh;
    for (int t = 0; t < 30; ++t) {
      bool drew = c.tick();
      CHECK(drew == (t % 3 == 0), "over budget 2.4 times: a frame every 3 periods (t %d)", t);
      if (drew) {
        ref.render(t, fresh);  // whole, and drawn at its own time: the motion steps, never slows
        CHECK(c.picture().px == fresh.px, "the frame at %d is whole and of its time", t);
        CHECK(t == 0 || c.picture().px != held.px, "the picture moved by %d", t);
        held = c.picture();
      } else {
        CHECK(c.picture().px == held.px, "held between frames (t %d)", t);
      }
    }
    CHECK(c.framesDrawn() == 10, "10 fps: %u", c.framesDrawn());
    c.ch[2].mute = c.ch[3].mute = true;  // the muted give their cycles back
    drawnIn(c, 3);
    CHECK(drawnIn(c, 30) == 15, "two left: 15 fps");
    c.ch[1].solo = true;
    drawnIn(c, 3);
    CHECK(drawnIn(c, 30) == 30, "one soloed: 30 fps");
  }
  {
    // A channel whose envelope is idle costs nothing; a note brings its cost in, its release takes it out.
    Chip c;
    c.ch[0] = plasma(1, Blend::ADD), c.ch[1] = plasma(2, Blend::ADD);
    c.ch[2] = plasma(3, Blend::ADD);
    c.ch[2].env = Adsr{true, 0, 0, 255, 2};
    CHECK(drawnIn(c, 30) == 30, "an idle third channel: 30 fps");
    c.ch[2].envelope.noteOn(100);
    drawnIn(c, 2);
    CHECK(drawnIn(c, 30) == 15, "the note on: 15 fps");
    c.ch[2].envelope.noteOff();
    drawnIn(c, 4);
    CHECK(drawnIn(c, 30) == 30, "released: 30 fps again");
  }
  {
    // 25 fps has more cycles a frame: a mix over budget at 30 fits at 25.
    Chip a(30), b(25);
    a.ch[0] = b.ch[0] = plasma(1, Blend::ADD);
    a.ch[1] = b.ch[1] = plasma(2, Blend::MULTIPLY);
    CHECK(b.budget() == 614400, "614,400 at 25");
    CHECK(drawnIn(a, 30) == 15 && drawnIn(b, 25) == 25, "30: 15 fps; 25: 25 fps");
  }
  {
    // Zoom costs a cycle a pixel more, counted on the pixels covered.
    Chip c;
    c.ch[0].gen = Gen::BARS, c.ch[0].fader = 255, c.ch[0].zoom = 128;
    CHECK(c.frameCost() == 160u * 100u * 3u, "half size: a quarter of the screen at 3: %u", c.frameCost());
    c.ch[0].zoom = 512;
    CHECK(c.frameCost() == 64000u * 3u, "double about the centre: the screen: %u", c.frameCost());
    c.ch[0].x = W, c.ch[0].y = H;
    CHECK(c.frameCost() == 160u * 100u * 3u, "double, its centre moved to the corner: clipped: %u", c.frameCost());
    c.ch[0].x = 2 * W;
    CHECK(c.frameCost() == 0, "off the screen: nothing");
  }
}

static void pitch() {
  // A note's pitch class turns the colours; its octave sets the scale; no note, the generator's own.
  for (Gen g : {Gen::BARS, Gen::PLASMA, Gen::CYCLE}) {
    Frame none, c4, e4, c5, c4b;
    generate(g, 9, 64, 10, none);
    generate(g, 9, 64, 10, c4, 60);
    generate(g, 9, 64, 10, c4b, 60);
    generate(g, 9, 64, 10, e4, 64);
    generate(g, 9, 64, 10, c5, 72);
    CHECK(c4.px == c4b.px && c4.pal == c4b.pal, "the same note, the same frame (gen %d)", int(g));
    CHECK(c4.pal != e4.pal, "C and E are other colours (gen %d)", int(g));
    CHECK(c4.pal == c5.pal, "C an octave up keeps its colours (gen %d)", int(g));
    CHECK(c4.px != c5.px, "an octave up changes the scale (gen %d)", int(g));
  }
  // through the chip: a note on a channel changes the picture, and stays after its release
  Chip a, b;
  for (Chip *c : {&a, &b}) {
    c->ch[0] = plasma(4, Blend::ADD);
    c->ch[0].env = Adsr{true, 0, 0, 255, 0};
  }
  a.noteOn(0, 48, 127);
  b.noteOn(0, 55, 127);
  a.tick(), b.tick();
  CHECK(a.picture().px != b.picture().px, "C3 and G3 draw differently");
  a.noteOff(0, 48);
  CHECK(a.ch[0].note == 48, "the pitch is held after the note");
  // a chord: the newest note's pitch; letting it go returns to the one still held, without a new attack
  Chip m;
  m.ch[0] = plasma(4, Blend::ADD);
  m.ch[0].env = Adsr{true, 2, 0, 200, 3};
  m.noteOn(0, 60, 127);
  m.tick(), m.tick(), m.tick();
  m.noteOn(0, 64, 127);
  m.noteOn(0, 67, 127);
  m.tick(), m.tick(), m.tick();
  CHECK(m.ch[0].note == 67, "the newest note: %d", m.ch[0].note);
  int before = m.ch[0].envelope.level();
  m.noteOff(0, 67);
  m.tick();
  CHECK(m.ch[0].note == 64 && m.ch[0].envelope.level() == before, "back to E, still sounding: %d %d", m.ch[0].note, m.ch[0].envelope.level());
  m.noteOff(0, 60);
  CHECK(m.ch[0].note == 64, "an older note let go changes nothing");
  m.noteOff(0, 64);
  m.tick(), m.tick(), m.tick();
  CHECK(m.ch[0].envelope.level() == 0 && m.ch[0].note == 64, "the last let go: released, the pitch kept");
}

// (flip: the channels laid out the other way round, 4 for 1, as a song from before channel 1 was the top is read, 43.2)
static uint32_t run(uint32_t seed, int frames, bool flip = false) {
  Chip c;
  auto ch = [&](int i) -> Channel & { return c.ch[size_t(flip ? CHANNELS - 1 - i : i)]; };
  ch(0) = plasma(seed, Blend::ADD);
  ch(1).gen = Gen::BARS, ch(1).seed = seed + 1, ch(1).blend = Blend::KEY, ch(1).fader = 200;
  ch(2).gen = Gen::CYCLE, ch(2).seed = seed + 2, ch(2).blend = Blend::DIFFERENCE, ch(2).fader = 255;
  ch(2).x = 40, ch(2).y = 20, ch(2).zoom = 192;
  ch(3) = plasma(seed + 3, Blend::SCREEN);
  ch(3).env = Adsr{true, 4, 4, 160, 8};
  uint32_t h = 0;
  for (int t = 0; t < frames; ++t) {
    if (t % 15 == 0) ch(3).envelope.noteOn(90 + t % 30);
    if (t % 15 == 8) ch(3).envelope.noteOff();
    c.tick();
    h = h * 31u + c.picture().checksum();
  }
  return h;
}

// The scenario tests/vse88.test.mjs plays through the wasm module's C API: the same checksum there, bit for bit.
static uint32_t apiRun() {
  Chip c;
  c.ch[0] = plasma(11, Blend::ADD);
  c.ch[0].env = Adsr{true, 3, 6, 180, 10};
  c.ch[1].gen = Gen::BARS, c.ch[1].seed = 12, c.ch[1].blend = Blend::KEY, c.ch[1].fader = 220;
  c.ch[2].gen = Gen::CYCLE, c.ch[2].seed = 13, c.ch[2].blend = Blend::SCREEN, c.ch[2].fader = 160;
  c.ch[2].zoom = 384, c.ch[2].x = -30, c.ch[2].y = 15;
  static const int tune[8] = {48, 55, 60, 64, 67, 60, 72, 43};
  uint32_t h = 0;
  for (int t = 0; t < 90; ++t) {
    if (t % 10 == 0) c.noteOn(0, tune[(t / 10) % 8], 70 + t % 50), c.noteOn(1, tune[(t / 10 + 3) % 8], 100);
    if (t % 10 == 6) c.noteOff(0, tune[(t / 10) % 8]);
    c.tick();
    h = h * 31u + c.picture().checksum();
  }
  return h;
}

static uint32_t secondRun();
static uint32_t broadcastRun();
static uint32_t paintRun();
static void determinism() {
  uint32_t a = run(7, 60), b = run(7, 60), c = run(8, 60);
  CHECK(a == b, "the same seed, the same frames: %08x %08x", a, b);
  CHECK(a != c, "another seed, other frames");
  // The golden: 60 frames of seed 7. A change here changes every picture; say why in the commit.
  const uint32_t GOLDEN = 0x206c8ca0u;
  CHECK(a == GOLDEN, "the golden checksum: %08x", a);
  // channel 1 on top (43.2): the same channels laid out the other way round draw what the chip drew when 4 was the top
  // (0x462e3080, the golden before), so a song read with its channels turned round looks as it did, bit for bit
  const uint32_t flipped = run(7, 60, true);
  CHECK(flipped == 0x462e3080u, "the channels turned round: the picture from before, %08x", flipped);
  const uint32_t API_GOLDEN = 0xe023f52cu;  // also in tests/vse88.test.mjs
  uint32_t api = apiRun();
  CHECK(api == API_GOLDEN, "the API scenario's checksum: %08x", api);
  uint32_t two = secondRun();
  CHECK(two == secondRun(), "the second pass, the same each time");
  // Both title scenarios include small letters filtered over the full source pixel footprint.
  const uint32_t SECOND_GOLDEN = 0xbae1510fu;  // also in tests/vse88.test.mjs
  CHECK(two == SECOND_GOLDEN, "the second pass's golden: %08x", two);
  uint32_t three = broadcastRun();
  CHECK(three == broadcastRun(), "the broadcast look, the same each time");
  const uint32_t BROADCAST_GOLDEN = 0xb64c8b37u;  // also in tests/vse88.test.mjs
  CHECK(three == BROADCAST_GOLDEN, "the broadcast look's golden: %08x", three);
  uint32_t paint = paintRun();
  CHECK(paint == paintRun(), "the cycling and the DVE, the same each time");
  const uint32_t PAINT_GOLDEN = 0xd51fdac4u;  // also in tests/vse88.test.mjs
  CHECK(paint == PAINT_GOLDEN, "the cycling and the DVE's golden: %08x", paint);
}

// The generators after the first three (43.8): each draws, from its seed, the same each time; a note changes it.
static void generators() {
  for (Gen g : {Gen::TUNNEL, Gen::STARS, Gen::NOISE, Gen::CUBE, Gen::GRID, Gen::SWOOP, Gen::GLOBE, Gen::FLARE, Gen::LASER}) {
    Frame a, b, n, later;
    generate(g, 5, 64, 20, a);
    generate(g, 5, 64, 20, b);
    generate(g, 5, 64, 20, n, 64);
    generate(g, 5, 64, 60, later);
    int lit = 0;
    for (uint8_t v : a.px) lit += v != 0;
    CHECK(a.px == b.px && a.pal == b.pal, "the same each time (gen %d)", int(g));
    CHECK(lit > 200, "draws something (gen %d): %d", int(g), lit);
    CHECK(a.px != n.px || a.pal != n.pal, "a note changes it (gen %d)", int(g));
    CHECK(a.px != later.px, "it moves (gen %d)", int(g));
  }
  Frame w, w2, none;
  words("STELLATE", 3, 64, 10, w);
  words("STELLATE", 3, 64, 10, w2, 67);
  words("", 3, 64, 10, none);
  int face = 0, under = 0;
  for (uint8_t v : w.px) face += v >= 64, under += v >= 1 && v < 64;
  CHECK(face > 2000 && under > 300, "WORDS: a face and what is under it: %d %d", face, under);
  {  // every font in every look: something drawn, and each different
    std::vector<uint32_t> seen;
    for (int font = 0; font < FONTS; ++font)
      for (int look = 0; look < LOOKS; ++look) {
        Frame k;
        words("Stellate/88", 3, 64, 10, k, -1, font, look);
        int lit = 0;
        uint32_t h = 2166136261u;
        for (uint8_t v : k.px) lit += v >= 64, h = (h ^ v) * 16777619u;
        for (Rgb12 v : k.pal) h = (h ^ v) * 16777619u;
        CHECK(lit > 1500, "WORDS font %d look %d draws its face: %d", font, look, lit);
        for (uint32_t o : seen) CHECK(o != h, "WORDS font %d look %d differs from the others", font, look);
        seen.push_back(h);
      }
  }
  CHECK(w.pal != w2.pal, "WORDS: a note recolours it");
  bool empty = true;
  for (uint8_t v : none.px) empty &= v == 0;
  CHECK(empty, "WORDS with nothing to say: nothing");
  CHECK(glyphRow('A', 0) == 0x0E && glyphRow('a', 3) == 0x1F && glyphRow('~', 2) == 0, "the letters");
}

static void wipes() {
  // FNV-1a of each complete ramp before the classic patterns moved to SPL.
  constexpr uint32_t golden[2][WIPES] = {
    {0xe474a9c5u, 0x50f775c5u, 0x930d5385u, 0x47320d85u, 0x98ac99c0u, 0xd3517b40u, 0x693371fau, 0x8a4d363eu,
     0x9d4f9e95u, 0x7abcda81u, 0x0441bfd2u, 0x7c527b33u, 0x357000cfu, 0xf771dfc5u, 0x81b88485u, 0x0fd39215u,
     0x03f05445u, 0x9a307a45u, 0x68600305u, 0xa7b79f85u, 0xd3593aa0u, 0x174e79c5u, 0x03d01e3du, 0x44e42b5au,
     0x2234d3a5u, 0xaf4a7fe3u, 0x0ffd74f1u, 0x1e53170du, 0x2de1e0c5u, 0x3762dae5u, 0xb31d1285u, 0x485511c5u},
    {0x867c25c5u, 0xc612d9c5u, 0x6ed94645u, 0xbb244245u, 0x3ae88b44u, 0xecd72044u, 0x2e663c9au, 0xf43b9af6u,
     0x12cf1eecu, 0xf023d01cu, 0x1722defeu, 0x6c5e7edfu, 0xea378733u, 0xd012b4c5u, 0x41580d45u, 0x2d3db1eeu,
     0x5e0a5345u, 0x47b9e445u, 0xe689c045u, 0x37acdf45u, 0xf9062143u, 0x1c271245u, 0xad031b45u, 0xdbe228bau,
     0x7f0d8febu, 0xb92eb75bu, 0x12f8f754u, 0x9eb0ca3du, 0x9a39aae5u, 0x43179eb5u, 0xadca0a45u, 0x98906dc5u}
  };
  PixRaster raster;
  PixCtx context;
  for (int wide : {1, 0}) {
    setWide(wide);
    for (int i = 0; i < WIPES; ++i) {
      const auto &program = *wipeProgram(i);
      CHECK(!*pixVerify(program), "valid classic wipe %d", i);
      raster.begin(program, context);
      uint32_t hash = 2166136261u;
      for (int y = 0; y < H; ++y) {
        raster.row(context, y);
        for (int x = 0; x < W; ++x)
          hash = (hash ^ uint32_t(std::clamp(raster.at(x), 0, 255))) * 16777619u;
      }
      CHECK(hash == golden[wide][i], "classic wipe %d at width %d", i, W);
    }
  }
  // All remaining shapes, hashed in saved cue order from the old renderer.
  constexpr uint32_t families[] = {0x0e86d436u, 0x0b6a62aeu};
  CHECK(wipeCount() == 372 && wipeFamilies() == 17, "the complete wipe ROM");
  for (int wide : {1,0}) {
    setWide(wide);
    uint32_t hash = 2166136261u;
    for (int id = WIPES; id < wipeCount(); ++id) {
      const auto *program = wipeProgram(id);
      CHECK(program && !*pixVerify(*program), "valid family wipe %d", id);
      if (!program || *pixVerify(*program)) continue;
      raster.begin(*program,context);
      for (int y = 0; y < H; ++y) {
        raster.row(context,y);
        for (int x = 0; x < W; ++x)
          hash = (hash ^ uint32_t(std::clamp(raster.at(x),0,255))) * 16777619u;
      }
    }
    CHECK(hash == families[wide], "wipe family pixels at width %d", W);
    // FIT needs a separate measurement for each display size.
    CHECK(wipeRamp(56,W-1,H-1) >= 250 && wipeRamp(56,W-1,H-1) <= 255, "iris at width %d", W);
  }
  for (int w = 0; w < WIPES; ++w) {
    int lo = 255, hi = 0;
    for (int y = 0; y < H; y += 3)
      for (int x = 0; x < W; x += 3) {
        int v = wipeAt(w, x, y);
        CHECK(v >= 0 && v <= 255, "wipe %d in range at %d,%d: %d", w, x, y, v);
        lo = v < lo ? v : lo, hi = v > hi ? v : hi;
      }
    CHECK(hi - lo > 120, "wipe %d ramps: %d..%d", w, lo, hi);
  }
  // a channel wiping in: none of it at 0, all of it at 256, half the screen halfway across (left to right)
  Chip c;
  c.ch[0] = plasma(2, Blend::ADD);
  c.ch[0].wipe = 0, c.ch[0].wipePos = 0;
  c.tick();
  bool black = true;
  for (Rgb15 v : c.picture().px) black &= v == 0;
  CHECK(black, "a wipe at 0 shows nothing");
  Chip whole;
  whole.ch[0] = plasma(2, Blend::ADD);
  c.ch[0].wipePos = 256;
  Picture a, b;
  c.render(5, a), whole.render(5, b);
  CHECK(a.px == b.px, "a wipe at 256 shows it all");
  c.ch[0].wipePos = 128;
  c.render(5, a);
  CHECK(a.px[size_t(100 * W + 10)] == b.px[size_t(100 * W + 10)] && a.px[size_t(100 * W + 300)] == 0, "halfway: the left shown, the right not");
  CHECK(c.frameCost() == whole.frameCost() + uint32_t(PIXELS), "a wipe costs a cycle a pixel");
  // (43.35) wiped all the way out costs nothing; done, at 256, as no wipe
  c.ch[0].wipePos = 0;
  CHECK(c.frameCost() == 0, "a wipe at 0 costs nothing: %u", c.frameCost());
  c.ch[0].wipePos = 256;
  CHECK(c.frameCost() == whole.frameCost(), "a wipe done costs nothing more: %u", c.frameCost());
  // the cell map: a starfield keyed over black costs the cells its stars are in, not the screen
  Chip st;
  st.ch[0].gen = Gen::STARS, st.ch[0].fader = 255;
  const uint32_t unseen = st.frameCost();
  st.tick();
  CHECK(unseen == 64000u * 2u && st.lastCost() > 0 && st.lastCost() < unseen / 4, "STARS cost their cells: %u of %u", st.lastCost(), unseen);
}

// The pattern generator (43.9): hundreds of wipes, each named once, each a ramp over the screen; soft, bordered, turned.
static void patterns() {
  int n = wipeCount();
  CHECK(n >= 300, "hundreds of wipes: %d", n);
  std::vector<std::string> names;
  for (int id = 0; id < n; ++id) {
    std::string nm = wipeName(id);
    CHECK(!nm.empty() && nm.size() <= 14, "wipe %d named, short: '%s'", id, nm.c_str());
    for (auto &o : names) CHECK(o != nm, "wipe %d's name is its own: %s", id, nm.c_str());
    names.push_back(nm);
    CHECK(wipeFamily(id) >= 0 && wipeFamily(id) < wipeFamilies(), "wipe %d has a family", id);
    int lo = 255, hi = 0, under = 0;
    for (int y = 0; y < H; y += 4)
      for (int x = 0; x < W; x += 4) {
        int v = wipeRamp(id, x, y);
        CHECK(v >= 0 && v <= 255, "wipe %d in range: %d", id, v);
        lo = v < lo ? v : lo, hi = v > hi ? v : hi, under += v < 128;
      }
    CHECK(lo < 64 && hi > 215, "wipe %d (%s) runs the whole ramp: %d..%d", id, nm.c_str(), lo, hi);
    CHECK(under > 0 && under < 4000, "wipe %d (%s) is part way at half: %d of 4000", id, nm.c_str(), under);
  }
  CHECK(wipeRamp(0, 5, 5) == wipeAt(0, 5, 5), "the first 32 are the classic ramps");
  // on a channel: hard, soft, a border, turned round
  Chip c;
  c.ch[0] = plasma(2, Blend::ADD);
  c.ch[0].wipe = 40, c.ch[0].wipePos = 128;  // a LINEAR wipe
  Picture hard, soft, bord, rev;
  c.render(3, hard);
  c.ch[0].wipeSoft = 48;
  c.render(3, soft);
  int partial = 0;
  for (int i = 0; i < PIXELS; ++i) partial += soft.px[size_t(i)] != hard.px[size_t(i)];
  CHECK(partial > 1000, "a soft edge blends a band: %d", partial);
  c.ch[0].wipeSoft = 0, c.ch[0].wipeBorder = 12, c.ch[0].wipeBorderCol = 0xF80;
  c.render(3, bord);
  int bordered = 0;
  for (Rgb15 v : bord.px) bordered += v == widen(0xF80);
  CHECK(bordered > 500 && bordered < 20000, "a border along the edge: %d", bordered);
  c.ch[0].wipeBorder = 0, c.ch[0].wipeRev = true;
  c.render(3, rev);
  int flipped = 0;
  for (int i = 0; i < PIXELS; ++i) flipped += (rev.px[size_t(i)] == 0) != (hard.px[size_t(i)] == 0);
  CHECK(flipped > PIXELS / 2, "turned round: the other side shows: %d", flipped);
  c.ch[0].wipeRev = false, c.ch[0].wipeSoft = 30;
  c.ch[0].wipePos = 256;
  Picture all, whole;
  c.render(3, all);
  Chip w;
  w.ch[0] = plasma(2, Blend::ADD);
  w.render(3, whole);
  CHECK(all.px == whole.px, "a soft wipe at 256 shows it all");
}

static void master() {
  Chip c;
  c.ch[0].gen = Gen::CUBE, c.ch[0].fader = 255, c.ch[0].seed = 4;
  Chip plain = c;
  c.master.trails = 230;
  for (int i = 0; i < 8; ++i) c.tick(), plain.tick();
  int litT = 0, litP = 0;
  for (Rgb15 v : c.picture().px) litT += v != 0;
  for (Rgb15 v : plain.picture().px) litP += v != 0;
  CHECK(litT > litP * 2, "TRAILS: the cube leaves its trail: %d over %d", litT, litP);
  CHECK(c.frameCost() == plain.frameCost() + uint32_t(PIXELS), "TRAILS costs a cycle a pixel");
  Chip s;
  s.master.strobe = 4;
  s.tick();
  CHECK(s.picture().px[0] == rgb15(24, 24, 24), "STROBE: a flash on its frame: %04x", s.picture().px[0]);
  s.tick();
  CHECK(s.picture().px[0] == 0, "and dark between");
  Chip sc;
  sc.ch[0] = plasma(3, Blend::ADD);
  Chip ref = sc;
  sc.master.scan = 255;
  sc.tick(), ref.tick();
  CHECK(sc.picture().px[size_t(W + 5)] == 0 && sc.picture().px[5] == ref.picture().px[5], "SCANLINES: the odd lines dark, the even as they were");
  Chip e;
  e.ch[0].gen = Gen::STARS, e.ch[0].fader = 255;
  Chip eref = e;
  e.master.echo = 6, e.master.echoMix = 255;
  for (int i = 0; i < 9; ++i) e.tick(), eref.tick();
  int litE = 0, litR = 0;
  for (Rgb15 v : e.picture().px) litE += v != 0;
  for (Rgb15 v : eref.picture().px) litR += v != 0;
  CHECK(litE > litR, "FRAME ECHO: the held frame shows through: %d over %d", litE, litR);
}

static void title() {
  Chip c;
  c.title.line1 = "HELLO WORLD", c.title.line2 = "NEXT LINE", c.title.sung = 5, c.title.frac = 128, c.title.dots = 3;
  c.tick();
  int sung = 0, white = 0, grey = 0, dots = 0;
  for (Rgb15 v : c.picture().px)
    sung += v == rgb15(4, 26, 31), white += v == rgb15(31, 31, 31), grey += v == rgb15(22, 22, 24), dots += v == rgb15(31, 22, 0);
  CHECK(sung > 100 && white > 100 && grey > 100 && dots == 48, "the sung, the waiting, the next line, three dots: %d %d %d %d", sung, white, grey, dots);
  Chip later = c;
  later.title.sung = 11;
  later.tick();
  int sung2 = 0, white2 = 0;
  for (Rgb15 v : later.picture().px) sung2 += v == rgb15(4, 26, 31), white2 += v == rgb15(31, 31, 31);
  CHECK(sung2 > sung && white2 == 0, "the line sung whole: %d, none left white: %d", sung2, white2);
  // the pitch bars: a note passed (gold), one under the line (lit), one to come (blue), higher ones higher
  Chip p;
  p.title.bars = {{-6 * 16, 4 * 16, 60}, {0, 4 * 16, 64}, {6 * 16, 4 * 16, 67}};
  p.tick();
  auto rowOf = [&](Rgb15 col) { for (int y = 0; y < H; ++y) for (int x = 0; x < W; ++x) if (p.picture().px[size_t(y * W + x)] == col) return y; return -1; };
  int gold = rowOf(rgb15(31, 24, 4)), lit = rowOf(rgb15(18, 30, 31)), blue = rowOf(rgb15(6, 18, 30));
  CHECK(gold > lit && lit > blue && blue > 0, "the pitch bars by pitch, passed, under the line, to come: %d %d %d", gold, lit, blue);
  CHECK(p.frameCost() > 2 * 36 * W, "the pitch bars' band costs");
}

// The crawl (43.12): the band at the bottom, the text coming in from the right and moving left, round again once gone
static void crawl() {
  Chip c;
  Picture before;
  c.render(0, before);
  c.crawl.text = "COMMUNITY NOTICES", c.crawl.speed = 32;
  auto fgAt = [&](int t, int &minX) {
    Picture p; c.render(t, p); int n = 0; minX = W;
    for (int y = Crawl::y0() + 1; y < Crawl::y1(); ++y) for (int x = 0; x < W; ++x) if (p.px[size_t(y * W + x)] == widen(c.crawl.fg)) ++n, minX = std::min(minX, x);
    return n;
  };
  int x0 = 0, x1 = 0, x2 = 0;
  CHECK(fgAt(0, x0) == 0, "at its start the text is just off the right edge");
  int n1 = fgAt(60, x1), n2 = fgAt(90, x2);
  CHECK(n1 > 20 && x1 < W && x2 < x1, "it comes in and moves left: %d letters' dots at %d, then at %d", n1, x1, x2);
  CHECK(n2 >= n1, "more of it in view as it comes: %d %d", n1, n2);
  const int run = (W + int(c.crawl.text.size()) * 6 + 40) * 16 / c.crawl.speed;
  int xr = 0; fgAt(60 + run, xr);
  CHECK(xr == x1, "round again once it has gone by: %d %d", x1, xr);
  Picture p; c.render(60, p);
  bool aboveSame = true;
  for (int i = 0; i < Crawl::y0() * W; ++i) aboveSame = aboveSame && p.px[size_t(i)] == before.px[size_t(i)];
  CHECK(aboveSame, "nothing above the band touched");
  CHECK(c.frameCost() >= 2u * (Crawl::y1() - Crawl::y0()) * W, "the band costs");
  c.crawl.text.clear();
  Picture off; c.render(60, off);
  CHECK(off.checksum() == before.checksum(), "no text: no band");
}

static void cart() {
  // TYPE CARTRIDGE 1 (43.13): each face its own letters; out of the slot, a cartridge face is drawn as SANS
  uint32_t all = 2166136261u;
  for (int k = 0; k < CART_FACES; ++k) {
    Frame f, sans;
    words("Stellate/88", 3, 64, 10, f, -1, CART_FIRST + k, 3);
    words("Stellate/88", 3, 64, 10, sans, -1, 0, 3);
    int lit = 0;
    for (int i = 0; i < PIXELS; ++i) { uint8_t v = f.px[size_t(i)]; lit += v >= 64, all = (all ^ v) * 16777619u; }  // (the picture's pixels: the frame is laid out for WIDE)
    CHECK(lit > 1500 && f.px != sans.px, "cartridge face %d draws, not as SANS: %d", k, lit);
  }
  const uint32_t CART_GOLDEN = 0x40d34088u;
  CHECK(all == CART_GOLDEN, "the cartridge's golden: %08x", all);
  Chip c;
  c.ch[1].gen = Gen::WORDS, c.ch[1].text = "NEWS AT 11", c.ch[1].fader = 255, c.ch[1].blend = Blend::KEY;
  Picture sans, in, out;
  c.ch[1].font = 0; c.render(0, sans);
  c.ch[1].font = CART_FIRST; c.render(0, in);
  c.cart = false; c.render(0, out);
  CHECK(in.checksum() != sans.checksum(), "the cartridge in: its face");
  CHECK(out.checksum() == sans.checksum(), "the cartridge out: SANS");
}

static void disk() {
  // FACES DISK 1 (43.32): eight pixel faces, each its own letters; out of the drive, a disk face is drawn as SANS
  uint32_t all = 2166136261u;
  std::vector<uint32_t> seen;
  for (int k = 0; k < DISK_FACES; ++k) {
    Frame f, sans;
    words("Stellate/88", 3, 64, 10, f, -1, DISK_FIRST + k, 3);
    words("Stellate/88", 3, 64, 10, sans, -1, 0, 3);
    int lit = 0;
    uint32_t h = 2166136261u;
    for (int i = 0; i < PIXELS; ++i) { uint8_t v = f.px[size_t(i)]; lit += v >= 64, all = (all ^ v) * 16777619u, h = (h ^ v) * 16777619u; }
    CHECK(lit > 1500 && f.px != sans.px, "disk face %d draws, not as SANS: %d", k, lit);
    for (uint32_t o : seen) CHECK(o != h, "disk face %d differs from the others", k);
    seen.push_back(h);
  }
  const uint32_t DISK_GOLDEN = 0x1000ab31u;
  CHECK(all == DISK_GOLDEN, "the disk's golden: %08x", all);
  Chip c;
  c.ch[1].gen = Gen::WORDS, c.ch[1].text = "SIDE B", c.ch[1].fader = 255, c.ch[1].blend = Blend::KEY;
  Picture sans, in, out, cartOut;
  c.ch[1].font = 0; c.render(0, sans);
  c.ch[1].font = DISK_FIRST; c.render(0, in);
  c.cart = false; c.render(0, cartOut);
  c.cart = true, c.disk = false; c.render(0, out);
  CHECK(in.checksum() != sans.checksum(), "the disk in: its face");
  CHECK(cartOut.checksum() == in.checksum(), "the cartridge out: the disk's face still");
  CHECK(out.checksum() == sans.checksum(), "the disk out: SANS");
}

static void clips() {
  Chip c;
  Clip &k = c.clips[2];
  k.pal[1] = 0xF00, k.pal[2] = 0x0F0, k.pal[3] = 0x00F, k.pal[4] = 0xFFF;
  for (int f = 0; f < 4; ++f) k.frames.push_back(std::vector<uint8_t>(size_t(PIXELS), uint8_t(f + 1)));
  c.ch[0].gen = Gen::CLIP, c.ch[0].clip = 2, c.ch[0].fader = 255, c.ch[0].speed = 64;
  auto at = [&](int t) { Picture p; c.render(t, p); return p.px[0]; };
  const Rgb15 R = widen(0xF00), G = widen(0x0F0), B = widen(0x00F), Wt = widen(0xFFF);
  CHECK(at(0) == R && at(1) == G && at(3) == Wt && at(4) == R && at(5) == G, "a clip loops whole, a frame a period");
  auto beatAt = [&](int pos) { c.ch[0].songStep = pos; return at(17); };
  c.ch[0].clipBeats = 1;
  CHECK(beatAt(0) == R && beatAt(255) == R && beatAt(256) == G && beatAt(1023) == Wt && beatAt(1024) == R, "one beat loop");
  CHECK(beatAt(512) == B && beatAt(128) == R && beatAt(512) == B, "scrub independently of the frame clock");
  c.ch[0].clipBeats = 4;
  c.ch[0].loopA = 1, c.ch[0].loopB = 3, c.ch[0].pingpong = true;
  CHECK(beatAt(0) == G && beatAt(1024) == B && beatAt(2048) == B && beatAt(3072) == G, "loop region and return in four beats");
  c.ch[0].pingpong = false;
  c.ch[0].clipBeats = 0, c.ch[0].songStep = -1;
  c.ch[0].loopA = 1, c.ch[0].loopB = 3;
  CHECK(at(2) == B && at(3) == G && at(4) == B && at(5) == G, "through, then its loop 1..3");
  c.ch[0].pingpong = true;
  CHECK(at(3) == B && at(4) == G && at(5) == G && at(6) == B, "back and forth");
  c.ch[0].loopA = 0, c.ch[0].loopB = 0, c.ch[0].pingpong = false, c.ch[0].speed = 32;
  CHECK(at(0) == R && at(1) == R && at(2) == G, "half speed");
  c.ch[0].speed = 64;
  for (int i = 0; i < 6; ++i) c.tick();
  c.noteOn(0, 60, 100);
  c.tick();
  CHECK(c.picture().px[0] == R, "a note starts it again from its first frame");
  c.ch[0].clip = 3;
  c.tick();
  CHECK(c.picture().px[0] == 0, "an empty slot: black");
}

// Colour cycling (43.18): a clip's ranges turned as it plays. Each expectation is worked out here from the rule, not
// from cyclePalette: after t frame periods, steps = floor(t x rate / fps) (with beat: floor(t x tempo x rate / (6000
// fps))), s = steps mod n; forward, entry a + i shows what a + ((i - s) mod n) had; reversed, a + ((i + s) mod n).
static Rgb12 turned(const std::array<Rgb12, 256> &p0, int a, int b, int64_t steps, bool rev, int e) {
  int n = b - a + 1, s = int(steps % n), i = e - a;
  return e < a || e > b ? p0[size_t(e)] : p0[size_t(a + (rev ? (i + s) % n : (i - s + n) % n))];
}
static void cycling() {
  std::array<Rgb12, 256> p0{};
  for (int k = 0; k < 256; ++k) p0[size_t(k)] = Rgb12((k * 37 + 5) & 0xFFF);
  {  // forward, 6 steps a second at 30 fps over entries 10..13 (given high to low: either way round)
    std::vector<Cycle> cy{{13, 10, 6, false, false, true}};
    for (int t : {0, 4, 5, 9, 10, 17, 61, 300}) {
      std::array<Rgb12, 256> p = p0;
      cyclePalette(p, cy, t, 30, 12000);
      bool ok = true;
      for (int e = 0; e < 256; ++e) ok &= p[size_t(e)] == turned(p0, 10, 13, t * 6 / 30, false, e);
      CHECK(ok, "cycling forward at frame %d", t);
    }
    std::array<Rgb12, 256> p = p0;
    cyclePalette(p, cy, 5, 30, 12000);
    CHECK(p[11] == p0[10] && p[10] == p0[13] && p[9] == p0[9] && p[14] == p0[14], "a step on: each colour one entry up, the last round to the first");
  }
  {  // reversed, at 25 fps, 3 steps a second over 200..207
    std::vector<Cycle> cy{{200, 207, 3, false, true, true}};
    for (int t : {1, 9, 25, 26, 77, 1000}) {
      std::array<Rgb12, 256> p = p0;
      cyclePalette(p, cy, t, 25, 12000);
      bool ok = true;
      for (int e = 0; e < 256; ++e) ok &= p[size_t(e)] == turned(p0, 200, 207, t * 3 / 25, true, e);
      CHECK(ok, "cycling reversed at frame %d", t);
    }
  }
  {  // two ranges overlapping: the second turns what the first left; a beat's steps at the tempo
    std::vector<Cycle> cy{{1, 6, 30, false, false, true}, {4, 9, 2, true, true, true}};
    for (int t : {1, 7, 15, 31, 45, 92}) {
      std::array<Rgb12, 256> p = p0, mid{}, want{};
      cyclePalette(p, cy, t, 30, 9000);  // 90 beats a minute: a beat every 20 frames
      for (int e = 0; e < 256; ++e) mid[size_t(e)] = turned(p0, 1, 6, t, false, e);
      for (int e = 0; e < 256; ++e) want[size_t(e)] = turned(mid, 4, 9, int64_t(t) * 9000 * 2 / (6000 * 30), true, e);
      CHECK(p == want, "two ranges in order at frame %d", t);
    }
  }
  {  // a range off, at rate 0, or of one entry does nothing
    std::vector<Cycle> cy{{1, 9, 5, false, false, false}, {1, 9, 0, false, false, true}, {7, 7, 9, false, false, true}};
    std::array<Rgb12, 256> p = p0;
    cyclePalette(p, cy, 77, 30, 12000);
    CHECK(p == p0, "off, still, or one entry: nothing turns");
    CHECK(cycleCost(cy) == 0, "and costs nothing");
  }
  // through the chip: a CLIP whose frame is columns of entries 20..27 shows them turned, frame by frame, as it plays;
  // the cost is 2 cycles an entry turned; a clip without ranges is drawn as it was
  auto cp = std::make_unique<Chip>(30);
  Chip &c = *cp;
  Clip &k = c.clips[5];
  k.pal = p0;
  k.frames.assign(1, std::vector<uint8_t>(size_t(CLIP_PIXELS), 0));
  for (int y = 0; y < CLIP_H; ++y) for (int x = 0; x < CLIP_W; ++x) k.frames[0][size_t(y * CLIP_W + x)] = uint8_t(20 + x % 8);
  c.ch[0].gen = Gen::CLIP, c.ch[0].clip = 5, c.ch[0].fader = 255;
  const uint32_t still = c.frameCost();
  Picture flat; c.render(40, flat);
  k.cycle = {{20, 27, 10, false, false, true}};
  CHECK(c.frameCost() == still + 2 * 8, "cycling costs 2 cycles an entry: %u over %u", c.frameCost(), still);
  bool ok = true;
  for (int t = 0; t < 40; ++t) {
    c.tick();
    for (int x = 0; x < 8; ++x) ok &= c.picture().px[size_t(50 * W + x)] == widen(turned(p0, 20, 27, t * 10 / 30, false, 20 + x));
  }
  CHECK(ok, "the chip's picture turns as the rule says, a frame at a time");
  k.cycle.clear();
  Picture again; c.render(40, again);
  CHECK(again.px == flat.px, "no ranges: drawn as before");
}

// The DVE on a channel (43.19): flat with no turn (whatever the eye), a quarter turn about Z stands the frame on end,
// a half turn about Y mirrors it, edge on draws nothing; ZOOM scales the frame before the turn; the budget counts its box
static void dve() {
  CHECK(dveSin(0) == 0 && dveSin(256) == 4096 && dveSin(512) == 0 && dveSin(768) == -4096 && dveSin(-256) == -4096 && dveSin(128) == 2896, "the sine table's quadrants");
  auto cp = std::make_unique<Chip>(30);
  Chip &c = *cp;
  Clip &k = c.clips[0];
  for (int i = 0; i < 256; ++i) k.pal[size_t(i)] = Rgb12(i == 0 ? 0 : ((i * 53 + 7) & 0xFFF) | 0x111);
  k.frames.assign(1, std::vector<uint8_t>(size_t(CLIP_PIXELS), 0));
  for (int y = 0; y < CLIP_H; ++y) for (int x = 0; x < CLIP_W; ++x) k.frames[0][size_t(y * CLIP_W + x)] = uint8_t(1 + x % 200);  // (the column, so a mirror shows)
  Channel &ch = c.ch[0];
  ch.gen = Gen::CLIP, ch.clip = 0, ch.fader = 255, ch.blend = Blend::ADD;
  auto lit = [](const Picture &p) { int n = 0; for (int i = 0; i < PIXELS; ++i) n += p.px[size_t(i)] != 0; return n; };
  Picture flat, p;
  c.render(0, flat);
  const uint32_t flatCost = c.frameCost();
  ch.eye = 90; c.render(0, p);
  CHECK(p.px == flat.px && c.frameCost() == flatCost && !dveOf(ch).on, "no turn: flat as before, whatever the eye");
  ch.eye = 256, ch.rotZ = 1024; c.render(0, p);
  CHECK(p.px == flat.px, "a whole turn is no turn");
  ch.rotZ = 256; c.render(0, p);  // (320 x 200 stood on end: 200 across, all 200 rows of it on the picture)
  CHECK(lit(p) == 200 * 200, "a quarter turn about Z: 200 wide, clipped top and bottom: %d", lit(p));
  CHECK(p.px[size_t(100 * W + 59)] == 0 && p.px[size_t(100 * W + 60)] != 0 && p.px[size_t(100 * W + 259)] != 0 && p.px[size_t(100 * W + 260)] == 0, "centred");
  const Dve dz = dveOf(ch);
  CHECK(c.frameCost() == dz.box() * uint32_t(genCost(Gen::CLIP) + blendCost(Blend::ADD) + DVE_COST) && dz.box() >= 200u * 200u, "its cost: the box it walks, %u pixels", dz.box());
  ch.zoom = 128; c.render(0, p);
  CHECK(lit(p) == 100 * 160, "ZOOM before the turn: half size, on end: %d", lit(p));
  ch.zoom = 256, ch.rotZ = 0, ch.rotY = 512; c.render(0, p);
  bool mirror = true;
  for (int y = 0; y < H; y += 7) for (int x = 0; x < W; ++x) mirror &= p.px[size_t(y * W + x)] == flat.px[size_t(y * W + (W - 1 - x))];
  CHECK(mirror, "half a turn about Y: its back, mirrored");
  ch.rotY = 256; c.render(0, p);
  CHECK(lit(p) == 0 && dveOf(ch).box() == 0 && c.frameCost() == 0, "edge on: nothing, at no cost");
  ch.rotY = 128, ch.x = 40; c.render(0, p);  // (45 degrees about Y, moved right: narrower, its near side taller)
  int x0 = W, x1 = -1, top = H, bottom = -1;
  for (int y = 0; y < H; ++y) for (int x = 0; x < W; ++x) if (p.px[size_t(y * W + x)]) x0 = std::min(x0, x), x1 = std::max(x1, x);
  for (int y = 0; y < H; ++y) { if (p.px[size_t(y * W + x0)]) top = std::min(top, y), bottom = std::max(bottom, y); }
  CHECK(x1 - x0 + 1 < 300 && x1 - x0 + 1 > 150 && x0 > 0, "turned 45 degrees: narrower: %d..%d", x0, x1);
  int topR = H, bottomR = -1;
  for (int y = 0; y < H; ++y) if (p.px[size_t(y * W + x1)]) topR = std::min(topR, y), bottomR = std::max(bottomR, y);
  CHECK(bottom - top != bottomR - topR, "in perspective: one side taller than the other: %d %d", bottom - top, bottomR - topR);
  ch.x = 0, ch.rotY = 0, ch.rotX = 400, ch.eye = 64; c.render(0, p);  // (tipped past the eye: drawn where it is in front)
  CHECK(lit(p) > 0 && lit(p) < PIXELS && dveOf(ch).box() == uint32_t(PIXELS), "tipped toward the eye: the whole picture walked, part drawn: %d", lit(p));
}

// CLIP's STEP (its eighth setting): NOTES turns a page a note (a flipbook, through to its loop as time does); PITCH
// picks the frame by the note, C3 the first
static void clipStep() {
  Chip c;
  Clip &k = c.clips[1];
  for (int f = 0; f < 5; ++f) { k.frames.push_back(std::vector<uint8_t>(size_t(CLIP_PIXELS), uint8_t(f + 1))); k.pal[size_t(f + 1)] = Rgb12(0x100 * (f + 1) + 0x0F0); }
  c.ch[0].gen = Gen::CLIP, c.ch[0].clip = 1, c.ch[0].fader = 255, c.ch[0].knob[7] = 1;
  auto shown = [&]() { c.tick(); for (int f = 0; f < 5; ++f) if (c.picture().px[0] == widen(k.pal[size_t(f + 1)])) return f; return -1; };
  int a = shown(), b = shown(), d = shown();
  CHECK(a == 0 && b == 0 && d == 0, "NOTES: still until a note: %d %d %d", a, b, d);
  std::string seen;
  for (int n = 0; n < 7; ++n) { c.noteOn(0, 60, 100); seen += char('0' + shown()); seen += char('0' + shown()); }
  CHECK(seen == "11223344001122", "a page a note, round again: %s", seen.c_str());
  c.ch[0].loopA = 2, c.ch[0].loopB = 4, c.ch[0].pingpong = true;
  seen.clear();
  for (int n = 0; n < 6; ++n) { c.noteOn(0, 60, 100); seen += char('0' + shown()); }
  CHECK(seen == "322332", "its loop, back and forth (each end twice, as time plays it): %s", seen.c_str());
  c.ch[0].knob[7] = 2, c.ch[0].loopA = 0, c.ch[0].loopB = 0, c.ch[0].pingpong = false;
  seen.clear();
  for (int note : {48, 49, 52, 53, 47, 60}) { c.noteOn(0, note, 100); seen += char('0' + shown()); }
  CHECK(seen == "014042", "PITCH: C3 the first frame, round the clip: %s", seen.c_str());
}

// The colour cycling and the DVE through the API (tests/vse88.test.mjs plays the same to the same checksum): a clip
// turned and cycled, a PLASMA tipped back, a CLIP cycling on the beat spun about Z and zoomed
static uint32_t paintRun() {
  auto cp = std::make_unique<Chip>(30);
  Chip &c = *cp;
  Clip &k = c.clips[3];
  for (int i = 0; i < 256; ++i) k.pal[size_t(i)] = Rgb12(i ? ((i * 97 + 31) & 0xFFF) : 0);
  for (int f = 0; f < 3; ++f) {
    k.frames.push_back(std::vector<uint8_t>(size_t(CLIP_PIXELS), 0));
    for (int y = 0; y < CLIP_H; ++y) for (int x = 0; x < CLIP_W; ++x) k.frames[size_t(f)][size_t(y * CLIP_W + x)] = uint8_t(((x / 10 + y / 10 + f) % 3) ? 0 : 1 + (x + y) % 64);
  }
  k.cycle = {{1, 32, 12, false, false, true}, {20, 64, 3, true, true, true}};
  c.master.tempo = 13000;
  c.ch[0].gen = Gen::PLASMA, c.ch[0].seed = 5, c.ch[0].fader = 255, c.ch[0].rotX = 960, c.ch[0].eye = 300;
  c.ch[1].gen = Gen::CLIP, c.ch[1].clip = 3, c.ch[1].fader = 255, c.ch[1].blend = Blend::KEY, c.ch[1].speed = 32;
  c.ch[1].x = 20, c.ch[1].y = -10, c.ch[1].zoom = 200;
  uint32_t h = 0;
  for (int t = 0; t < 45; ++t) {
    c.ch[1].rotY = t * 9, c.ch[1].rotZ = t * 5;
    if (t % 15 == 0) c.noteOn(1, 60, 100);
    c.tick();
    h = h * 31u + c.picture().checksum();
  }
  return h;
}

static void level() {
  Chip c;
  c.ch[0] = plasma(1, Blend::ADD);
  c.ch[0].level = 128;
  CHECK(c.ch[0].opacity() == 128, "LEVEL scales the opacity: %d", c.ch[0].opacity());
  c.ch[0].level = 0;
  CHECK(c.frameCost() == 0, "a silent track's channel costs nothing");
}

// Everything at once, for a golden of the second pass: WORDS, a wipe, a clip, the master, the title.
static uint32_t secondRun() {
  Chip c;
  c.ch[0].gen = Gen::TUNNEL, c.ch[0].seed = 3, c.ch[0].fader = 255;
  c.ch[1].gen = Gen::WORDS, c.ch[1].text = "VSE-88", c.ch[1].fader = 255, c.ch[1].blend = Blend::KEY;
  c.ch[2].gen = Gen::STARS, c.ch[2].fader = 200, c.ch[2].blend = Blend::SCREEN, c.ch[2].wipe = 8;
  c.ch[3].gen = Gen::CUBE, c.ch[3].fader = 255, c.ch[3].level = 180;
  c.master.trails = 120, c.master.scan = 64, c.master.echo = 10, c.master.echoMix = 90;
  c.title.line1 = "ONE MACHINE", c.title.line2 = "TWO CHIPS";
  uint32_t h = 0;
  for (int t = 0; t < 60; ++t) {
    c.ch[2].wipePos = t * 5;
    c.title.sung = t / 5, c.title.frac = (t % 5) * 51;
    if (t % 12 == 0) c.noteOn(1, 60 + t / 12, 100), c.noteOn(3, 48 + t / 6, 100);
    c.tick();
    h = h * 31u + c.picture().checksum();
  }
  return h;
}

// The broadcast look (43.10): a GRID floor, airbrushed WIDE type, SWOOPs and a FLARE, the title in SANS.
static uint32_t broadcastRun() {
  Chip c;
  c.ch[0].gen = Gen::GRID, c.ch[0].seed = 1, c.ch[0].fader = 255;
  c.ch[1].gen = Gen::WORDS, c.ch[1].text = "Stellate/88", c.ch[1].font = 1, c.ch[1].look = 1, c.ch[1].fader = 255, c.ch[1].blend = Blend::KEY;
  c.ch[2].gen = Gen::SWOOP, c.ch[2].seed = 7, c.ch[2].fader = 200, c.ch[2].blend = Blend::SCREEN;
  c.ch[3].gen = Gen::FLARE, c.ch[3].seed = 3, c.ch[3].fader = 140;
  c.title.line1 = "Down by the river", c.title.line2 = "where the water runs";
  uint32_t h = 0;
  for (int t = 0; t < 30; ++t) {
    c.title.sung = t / 3, c.title.frac = (t % 3) * 85;
    if (t % 10 == 0) c.noteOn(0, 50 + t / 10, 100), c.noteOn(1, 62 + t / 10, 100);
    c.tick();
    h = h * 31u + c.picture().checksum();
  }
  return h;
}

static void vram() {
  CHECK(Chip::vramUsed() <= VRAM_BYTES, "video RAM: %u of %u", Chip::vramUsed(), VRAM_BYTES);
}

// WIDE (43.16): 384 x 216; every source drawn at it, a clip filled to it, the title and the crawl at its foot, STUTTER
// off (its buffer the picture's), within the video RAM; and back to 320 x 200 with every golden as it was
static void wide() {
  uint32_t before = broadcastRun();
  setWide(true);
  CHECK(W == 384 && H == 216 && PIXELS == 384 * 216, "WIDE: 384 x 216");
  CHECK(Chip::vramUsed() <= VRAM_BYTES, "WIDE fits the video RAM: %u of %u", Chip::vramUsed(), VRAM_BYTES);
  auto cp = std::make_unique<Chip>(30);  // (on the heap: a WIDE chip is too big for the stack beside another)
  Chip &c = *cp;
  for (int g = 0; g < GENS; ++g) {
    c.ch[0].gen = Gen(g); c.ch[0].fader = 255; c.ch[0].text = "WIDE/SCREEN"; c.ch[0].clip = 0;
    if (g == int(Gen::CLIP)) { c.clips[0].frames.assign(1, std::vector<uint8_t>(size_t(CLIP_PIXELS), 1)); c.clips[0].pal[1] = 0xF00; }
    c.tick();
    int lit = 0, right = 0;
    for (int y = 0; y < H; ++y) for (int x = 0; x < W; ++x) if (c.picture().px[size_t(y * W + x)]) { ++lit; if (x >= 320) ++right; }
    if (g != int(Gen::WORDS) && g != int(Gen::USER)) CHECK(lit > 0, "WIDE: source %d draws", g);
    if (g == int(Gen::BARS) || g == int(Gen::PLASMA) || g == int(Gen::NOISE) || g == int(Gen::CLIP)) CHECK(right > 0, "WIDE: source %d reaches past x 320", g);
  }
  c.crawl.text = "WIDE"; c.title.line1 = "SING"; c.master.echo = 4; c.tick();
  CHECK(c.picture().px[size_t((H - 1) * W + 5)] != 0, "WIDE: the crawl at its foot");
  setWide(false);
  CHECK(W == 320 && H == 200, "back to 320 x 200");
  CHECK(broadcastRun() == before, "and every frame as it was");
}

// The pixel microcode (43.20): its arithmetic, its refusals, a USER generator, a USER effect held pixel for pixel to
// the clip's MIRROR, a USER wipe of the ROM's held to the ROM's, and its price in the budget
static std::shared_ptr<const PixProg> pix(int kind, int pal, std::vector<std::vector<int>> code) {
  std::vector<int32_t> w{kind, pal, int(code.size())};
  for (auto &q : code) for (int k = 0; k < 5; ++k) w.push_back(k < int(q.size()) ? q[size_t(k)] : 0);
  return pixFrom(w.data(), int(w.size()));
}
static int32_t pixOne(std::vector<std::vector<int>> code, int x = 0, int y = 0) {
  auto p = pix(0, 0, code);
  if (!p) return -999999;
  PixCtx c;
  return pixRun(*p, c, x, y);
}
static void pixel() {
  {
    const auto black = pix(0, 16 + 8, {{PX_CONST, 0}});
    CHECK(black && black->black && black->pal == 8, "source reserves black with Earth palette");
    CHECK(!pix(0, 16 + 9, {{PX_CONST, 0}}), "reject unknown palette with reserved black");
    CHECK(!pix(1, 16, {{PX_CONST, 0}}) && !pix(2, 16, {{PX_CONST, 0}}), "effects and wipes cannot change colour zero");
  }
  // Verify the scheduled path against independent, scalar register execution.
  // Reassign X to Y, use a varying SEL condition, and read a frozen frame.
  {
    PixRaster raster;
    Frame src;
    for (size_t i = 0; i < src.px.size(); ++i) src.px[i] = uint8_t(i * 7 + i / 23);
    PixCtx ctx; ctx.src = &src;
    auto checkFrame = [&](const std::shared_ptr<const PixProg> &p) {
      if (!p) return false;
      raster.begin(*p, ctx);
      for (int y = 0; y < H; ++y) {
        raster.row(ctx, y);
        for (int x = 0; x < W; ++x) if (raster.at(x) != pixRun(*p, ctx, x, y)) return false;
      }
      return true;
    };
    for (bool wide : {false, true}) {
      setWide(wide);
      ctx.t = wide ? 103 : 17;
      CHECK(checkFrame(pix(1, 0, {{PX_IN, 1, 0, 0, I_X}, {PX_IN, 2, 0, 0, I_T}, {PX_ADD, 2, 2, 1},
        {PX_IN, 1, 0, 0, I_Y}, {PX_LT, 3, 1, 2}, {PX_SEL, 3, 2, 1, 3}, {PX_BOX2, 0, 3, 1}})), "raster BOX2 and SEL");
      CHECK(checkFrame(pix(1, 0, {{PX_IN, 1, 0, 0, I_Y}, {PX_READ, 0, 4, 1}})), "row output and unwritten input");
      CHECK(checkFrame(pix(0, 0, {{PX_IN, 0, 0, 0, I_X}, {PX_IN, 2, 0, 0, I_Y}, {PX_SIN, 0, 0, 2}})), "column output");
      CHECK(checkFrame(pix(2, 0, {{PX_WIPE, 0, 0, 0, 2}})), "ROM wipe depends on both axes");
      CHECK(checkFrame(pix(0, 0, std::vector<std::vector<int>>(64, {PX_IN, 0, 0, 0, I_T}))), "last slot, uniform output");
    }
    setWide(false);
  }
  CHECK(pixOne({{PX_CONST, 1, 0, 0, 256}, {PX_ROLL, 0, 1, 0, 1}}) == 33, "first seeded draw");
  CHECK(!pix(2, 0, {{PX_ROLL, 0, 1, 0, 1}}) && !pix(0, 0, {{PX_ROLL, 0, 1, 0, 9}}), "ROLL needs a channel and a valid draw");
  CHECK(pixOne({{PX_CONST, 1, 0, 0, 2147483647}, {PX_AVG, 0, 1, 1}}) == 2147483647, "AVG does not overflow");
  CHECK(pixOne({{PX_CONST, 1, 0, 0, -5}, {PX_AVG, 0, 1, 0}}) == -2, "AVG rounds toward zero");
  // arithmetic: wrapping, no trap, floored MOD
  CHECK(pixOne({{PX_CONST, 1, 0, 0, 7}, {PX_CONST, 2, 0, 0, 0}, {PX_DIV, 0, 1, 2}}) == 0, "a division by zero is 0");
  CHECK(pixOne({{PX_CONST, 1, 0, 0, -7}, {PX_CONST, 2, 0, 0, 3}, {PX_MOD, 0, 1, 2}}) == 2, "MOD -7 3 is 2");
  CHECK(pixOne({{PX_CONST, 1, 0, 0, 7}, {PX_CONST, 2, 0, 0, -3}, {PX_MOD, 0, 1, 2}}) == -2, "MOD 7 -3 is -2");
  CHECK(pixOne({{PX_CONST, 1, 0, 0, 65536}, {PX_MUL, 0, 1, 1}}) == 0, "MUL wraps");
  CHECK(pixOne({{PX_CONST, 1, 0, 0, -2147483647 - 1}, {PX_CONST, 2, 0, 0, -1}, {PX_DIV, 0, 1, 2}}) == -2147483647 - 1, "the one overflowing division wraps");
  CHECK(pixOne({{PX_CONST, 1, 0, 0, -1}, {PX_SHRU, 0, 1, 0, 28}}) == 15 && pixOne({{PX_CONST, 1, 0, 0, -16}, {PX_SHR, 0, 1, 0, 2}}) == -4, "SHRU, SHR");
  CHECK(pixOne({{PX_CONST, 1, 0, 0, 3}, {PX_CONST, 2, 0, 0, 4}, {PX_DIST, 0, 1, 2}}) == 5, "DIST 3 4");
  CHECK(pixOne({{PX_CONST, 1, 0, 0, 1}, {PX_ANGLE, 0, 1, 2}}) == 64 && pixOne({{PX_CONST, 1, 0, 0, 64}, {PX_SIN, 0, 1, 0}}) == 127, "ANGLE, SIN");
  CHECK(pixOne({{PX_IN, 1, 0, 0, I_X}, {PX_IN, 2, 0, 0, I_Y}, {PX_CONST, 3, 0, 0, 1}, {PX_SEL, 0, 1, 2, 3}}, 5, 9) == 5, "SEL");
  // refusals
  CHECK(!pix(0, 0, {{PX_READ, 0, 1, 2}}), "a generator reads no frame");
  CHECK(!pix(2, 0, {{PX_IN, 0, 0, 0, I_T}}) && !pix(2, 0, {{PX_IN, 0, 0, 0, I_K0}}) && pix(2, 0, {{PX_IN, 0, 0, 0, I_X}}), "a wipe reads the pixel alone");
  CHECK(!pix(0, 0, {{PX_SHL, 0, 1, 0, 32}}) && !pix(0, 0, {{PX_ADD, 16, 1, 2}}) && !pix(0, 9, {{PX_CONST, 0}}) && !pix(0, 0, {{PIX_OPS, 0}}), "shifts, registers, palettes, instructions");
  CHECK(!pix(2, 0, {{PX_WIPE, 0, 0, 0, wipeCount()}}) && !pix(0, 0, {{PX_IN, 0, 0, 0, PIX_INS}}) && !pix(0, 0, {}), "wipes, inputs, empty");
  CHECK(!pix(0, 0, std::vector<std::vector<int>>(65, std::vector<int>{PX_CONST, 0})) && pix(0, 0, std::vector<std::vector<int>>(64, std::vector<int>{PX_CONST, 0})), "64 instructions at most");
  // a USER generator: X XOR Y, the seed's palette
  auto cp = std::make_unique<Chip>(30);
  Chip &c = *cp;
  c.ch[0].gen = Gen::USER; c.ch[0].fader = 255; c.ch[0].pixGen = pix(0, 0, {{PX_IN, 1, 0, 0, I_X}, {PX_IN, 2, 0, 0, I_Y}, {PX_XOR, 0, 1, 2}});
  CHECK(!!c.ch[0].pixGen, "the generator taken");
  uint32_t plain = c.frameCost();
  c.tick();
  bool same = true;
  for (int y = 0; y < H; ++y) for (int x = 0; x < W; ++x) same &= c.ch[0].frame.px[size_t(y * W + x)] == uint8_t((x ^ y) & 255);
  CHECK(same, "USER draws its program");
  c.ch[0].pixGen = pix(0, 0, std::vector<std::vector<int>>(9, std::vector<int>{PX_CONST, 0}));
  CHECK(c.frameCost() == plain, "nine frame constants share setup");
  c.ch[0].pixGen = pix(0, 0, {{PX_IN, 1, 0, 0, I_X}, {PX_IN, 2, 0, 0, I_Y}, {PX_ADD, 0, 1, 2},
    {PX_ABS, 0, 0}, {PX_SIN, 0, 0}, {PX_ADD, 0, 0, 1}});
  CHECK(c.frameCost() == plain + uint32_t(PIXELS), "four pixel instructions plus setup take two cycles");
  // BOX2 is a final read. The four palette indices stay separate until mixing.
  CHECK(!pix(0, 0, {{PX_BOX2, 0}}) && !pix(2, 0, {{PX_BOX2, 0}}), "BOX2 only in FX");
  CHECK(!pix(1, 0, {{PX_BOX2, 1}}) && !pix(1, 0, {{PX_BOX2, 0}, {PX_CONST, 0}}), "BOX2 writes the output");
  {
    Chip mix;
    auto &front = mix.ch[0];
    front.gen = Gen::CLIP; front.clip = 0; front.fader = 255; front.blend = Blend::KEY;
    front.pixFx = pix(1, 0, {{PX_IN, 1, 0, 0, I_X}, {PX_IN, 2, 0, 0, I_Y}, {PX_BOX2, 0, 1, 2}});
    CHECK(front.pixFx && pixCost(*front.pixFx) == 2, "four reads and two inputs");
    auto &clip = mix.clips[0];
    clip.frames.emplace_back(PIXELS, 0);
    clip.pal[0] = 0x0f0; clip.pal[247] = 0xf00; clip.pal[15] = 0x00f;
    clip.frames[0][W + 1] = 247;
    clip.frames[0][4] = clip.frames[0][5] = 247;
    clip.frames[0][W + 4] = clip.frames[0][W + 5] = 15;
    auto &back = mix.ch[1];
    back.gen = Gen::CLIP; back.clip = 1; back.fader = 255; back.blend = Blend::ADD;
    mix.clips[1].frames.emplace_back(PIXELS, 1);
    mix.clips[1].pal[1] = 0x00f;
    Picture picture;
    mix.render(0, picture);
    CHECK(picture.px[0] == blendPixel(Blend::KEY, widen(0x00f), widen(0xf00), 64), "quarter coverage over blue");
    CHECK(picture.px[2] == widen(0x00f), "empty sample retains the layer beneath");
    CHECK(picture.px[4] == rgb15(16, 0, 16), "average colours, never indices");
    back.fader = 0; front.blend = Blend::ADD;
    mix.render(0, picture);
    CHECK(picture.px[0] == rgb15(8, 23, 0), "opaque palette zero counts in the average");
  }
  // a USER effect: the clip's MIRROR (left to right) written in it, pixel for pixel
  auto mirror = pix(1, 0, {{PX_IN, 1, 0, 0, I_X}, {PX_IN, 2, 0, 0, I_W}, {PX_CONST, 3, 0, 0, 1}, {PX_SHR, 4, 2, 0, 1}, {PX_LT, 5, 1, 4}, {PX_SUB, 6, 2, 1},
                        {PX_SUB, 6, 6, 3}, {PX_SEL, 7, 1, 6, 5}, {PX_IN, 8, 0, 0, I_Y}, {PX_READ, 0, 7, 8}});
  CHECK(!!mirror, "MIRROR taken");
  for (int t : {0, 7, 40}) {
    Frame a; generate(Gen::PLASMA, 3, 64, t, a);
    Frame b = a;
    Knobs k{}; k[0] = 1; clipLook(a, t, &k);
    PixCtx x; x.src = &b; x.t = t;
    Frame m = b;
    for (int y = 0; y < H; ++y) for (int xx = 0; xx < W; ++xx) m.px[size_t(y * W + xx)] = uint8_t(pixRun(*mirror, x, xx, y) & 255);
    CHECK(m.px == a.px, "MIRROR in microcode is the clip's, frame %d", t);
  }
  c.ch[0].gen = Gen::PLASMA; c.ch[0].pixGen = nullptr; c.ch[0].pixFx = mirror; c.tick();
  bool sym = true;
  for (int y = 0; y < H; ++y) for (int x = 0; x < W; ++x) sym &= c.picture().px[size_t(y * W + x)] == c.picture().px[size_t(y * W + W - 1 - x)];
  CHECK(sym, "a channel with the effect is mirrored");
  // a USER wipe: the ROM's wipe 9 called from it is the ROM's
  auto two = [](int wipe, std::shared_ptr<const PixProg> own) {
    auto k = std::make_unique<Chip>(30);
    k->ch[0].gen = Gen::PLASMA; k->ch[0].fader = 255; k->ch[0].wipe = wipe; k->ch[0].pixWipe = own; k->ch[0].wipePos = 128; k->tick();
    return k->picture().checksum();
  };
  CHECK(two(WIPE_USER, pix(2, 0, {{PX_WIPE, 0, 0, 0, 9}})) == two(9, nullptr), "a USER wipe of the ROM's is the ROM's");
  CHECK(two(WIPE_USER, pix(2, 0, {{PX_IN, 0, 0, 0, I_X}})) != two(WIPE_USER, nullptr), "a USER wipe wipes");
}

// MOTION and SOLID (43.33, 43.34): a scene list (ui/os/app/motion-core.js's MO.encode of a box that eases across and
// turns, and a smooth-shaded cube that tips and spins on a CURVE) drawn into slot 3 and played by a CLIP channel: refused
// when cut short; its cost in the frame's; the picture moves with its time; sixteen frames as a golden, which
// tests/vse88.test.mjs holds the wasm chip to from the same list
static const int32_t MOTION_LIST[] = {1297035313, 16, 1, 0, 0, 3, 1, 0, 0, 0, 0, 400, 20, -40, 40, 80, 120, 10, 0, 0, 2, 1, 2, 1, 0, 0, 0, 0, 1, 0, 60, 2, 0, 3, 0, 60, 100, 0, 100, 0, 0, 0, 0, 16, 0, 0, 260, 100, 0, 100, 90, 0, 0, 0, 0, 1, 4, -480, -320, 480, -320, 480, 320, -480, 320, 6, 120, 1, 0, 0, 0, 1, 1, 0, 120, 3, 0, 6, 0, 160, 100, 0, 100, 0, 20, 0, 0, 8, 0, 0, 160, 100, 100, 100, 0, 0, 90, 0, 16, 0, 0, 160, 100, 0, 100, 0, 20, 180, 0, 0, 8, -2363, -2363, -2363, -2365, -2365, -2365, 2363, -2363, -2363, 2365, -2365, -2365, 2363, 2363, -2363, 2365, 2365, -2365, -2363, 2363, -2363, -2365, 2365, -2365, -2363, -2363, 2363, -2365, -2365, 2365, 2363, -2363, 2363, 2365, -2365, 2365, 2363, 2363, 2363, 2365, 2365, 2365, -2363, 2363, 2363, -2365, 2365, 2365, 6, 4, 0, 3, 2, 1, 0, 0, -4096, 4, 4, 5, 6, 7, 0, 0, 4096, 4, 0, 1, 5, 4, 0, -4096, 0, 4, 3, 7, 6, 2, 0, 4096, 0, 4, 0, 4, 7, 3, -4096, 0, 0, 4, 1, 2, 6, 5, 4096, 0, 0, 12, 0, 3, 3, 2, 2, 1, 1, 0, 4, 5, 5, 6, 6, 7, 7, 4, 1, 5, 4, 0, 3, 7, 6, 2};
static uint32_t motionRun(Chip &c) {
  c.clips[3].frames.assign(1, std::vector<uint8_t>(size_t(CLIP_PIXELS), 0));
  for (int i = 0; i < 256; ++i) c.clips[3].pal[size_t(i)] = Rgb12(i * 16);
  c.scene[3] = sceneFrom(MOTION_LIST, int(sizeof MOTION_LIST / 4));
  c.ch[0].gen = Gen::CLIP, c.ch[0].clip = 3, c.ch[0].fader = 255;
  uint32_t h = 0;
  for (int t = 0; t < 16; ++t) {
    c.sceneTime[3] = t * 64;
    c.tick();
    h = h * 31 + c.picture().checksum();
  }
  return h;
}
static void motion() {
  const int n = int(sizeof MOTION_LIST / 4);
  CHECK(sceneFrom(MOTION_LIST, n) != nullptr, "the scene list is taken");
  CHECK(sceneFrom(MOTION_LIST, n - 1) == nullptr && sceneFrom(MOTION_LIST + 1, n - 1) == nullptr, "cut short, or without its mark, it is refused");
  Chip a(30), b(30);
  const uint32_t h = motionRun(a);
  CHECK(h == motionRun(b), "the same scene, the same pictures");
  CHECK(h == 0x4235c3a9u, "the scene's golden: %08x", h);
  const SceneDraw d = a.drawScene(3, 0);
  CHECK(d.tris == 6 || d.tris == 4 || d.tris == 2, "the cube's faces toward the eye: %u", d.tris);
  CHECK(d.pixels > 2000 && d.cost > d.pixels, "drawn and priced: %u pixels, %u cycles", d.pixels, d.cost);
  Chip c(30);
  c.clips[3].frames.assign(1, std::vector<uint8_t>(size_t(CLIP_PIXELS), 0));
  c.ch[0].gen = Gen::CLIP, c.ch[0].clip = 3, c.ch[0].fader = 255;
  c.tick();
  const uint32_t bare = c.lastCost();
  c.scene[3] = sceneFrom(MOTION_LIST, n);
  c.tick();
  CHECK(c.lastCost() == bare + c.drawScene(3, 0).cost, "the scene's cost is the frame's: %u + %u", bare, c.lastCost() - bare);
  c.ch[0].mute = true;
  CHECK(c.frameCost() == 0, "a scene no channel plays costs nothing");
}

// Channel 1 on top (43.2): a channel drawn over another is channel 1 over 2, KEY's colour 0 showing what is under it;
// ANTIALIAS (43.36): edges smoothed, flat areas untouched, priced, the same each time
static void order() {
  Chip c;
  c.ch[1] = plasma(3, Blend::ADD);
  c.ch[0].gen = Gen::WORDS, c.ch[0].text = "HI", c.ch[0].blend = Blend::KEY, c.ch[0].fader = 255, c.ch[0].look = 3;
  Picture over; c.render(0, over);
  Picture under; { Chip p; p.ch[1] = plasma(3, Blend::ADD); p.render(0, under); }
  int same = 0, words = 0;
  for (int i = 0; i < PIXELS; ++i) (over.px[size_t(i)] == under.px[size_t(i)] ? same : words)++;
  CHECK(words > 200 && same > PIXELS / 2, "the words over the plasma, the plasma round them: %d %d", words, same);
  // KEY on channel 2 under a plasma on 1: the plasma covers it whole
  Chip d; d.ch[0] = plasma(3, Blend::ADD); d.ch[1].gen = Gen::WORDS, d.ch[1].text = "HI", d.ch[1].blend = Blend::KEY, d.ch[1].fader = 255;
  Picture top; d.render(0, top);
  Chip e; e.ch[0] = plasma(3, Blend::ADD); Picture alone; e.render(0, alone);
  int diff = 0; for (int i = 0; i < PIXELS; ++i) diff += top.px[size_t(i)] != alone.px[size_t(i)];
  CHECK(diff > 0, "ADD on top adds to the words under it");

  Picture sharp, low, high; Chip a; a.ch[0] = c.ch[0]; a.ch[1] = plasma(3, Blend::ADD);
  a.render(0, sharp); const uint32_t c0 = a.frameCost();
  a.master.aa = 1; a.render(0, low); const uint32_t c1 = a.frameCost();
  a.master.aa = 2; a.render(0, high); const uint32_t c2 = a.frameCost();
  CHECK(low.checksum() != sharp.checksum() && high.checksum() != low.checksum(), "LOW and HIGH each smooth the edges");
  CHECK(c1 == c0 + uint32_t(PIXELS) / 2 && c2 == c0 + uint32_t(PIXELS), "priced: half a cycle a pixel LOW, one HIGH (%u %u %u)", c0, c1, c2);
  Picture again; a.render(0, again); CHECK(again.checksum() == high.checksum(), "the same each time");
  Picture flat, flatAa; Chip f; f.ch[0].gen = Gen::BARS, f.ch[0].fader = 0; f.render(0, flat); f.master.aa = 2; f.render(0, flatAa);
  CHECK(flat.checksum() == flatAa.checksum(), "black stays black");
  int changed = 0; for (int i = 0; i < PIXELS; ++i) changed += low.px[size_t(i)] != sharp.px[size_t(i)];
  CHECK(changed > 0 && changed < PIXELS / 2, "only the edges: %d pixels", changed);
}

int main() {
  blends();
  envelope();
  paletteMix();
  keyOver();
  budget();
  pitch();
  generators();
  wipes();
  patterns();
  master();
  title();
  crawl();
  cart();
  disk();
  clips();
  cycling();
  dve();
  clipStep();
  level();
  determinism();
  vram();
  wide();
  pixel();
  motion();
  order();
  if (fails) {
    std::printf("vse88: %d failures\n", fails);
    return EXIT_FAILURE;
  }
  std::printf("vse88: ok (video RAM %u of %u bytes)\n", Chip::vramUsed(), VRAM_BYTES);
  return EXIT_SUCCESS;
}
