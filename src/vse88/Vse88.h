// The VSE-88: the STELLATE 88's video chip (docs/STELLATE88.md section 43). Four indexed channels from a 4,096-colour
// palette, mixed in 15-bit RGB at 320x200, with a budget in cycles that drops the frame rate, never the frame.
// Integer only, so a frame is the same everywhere and its checksum is a golden. Not linked by the audio engine.
#pragma once
#include <algorithm>
#include <array>
#include <cstdint>
#include <string>
#include <memory>
#include <vector>

#include "Pix.h"

namespace vse88 {

// The picture's size (43.16): 320 x 200, or WIDE, 384 x 216 (16:9), which takes the master's second buffer (STUTTER)
// to fit the video RAM. W, H and PIXELS are the size now; the frames are laid out for the larger. Clips stay 320 x 200
// (the clip memory's own size), scaled to the picture as they are copied.
constexpr int MAX_W = 384, MAX_H = 216, MAX_PIXELS = MAX_W * MAX_H;
constexpr int CLIP_W = 320, CLIP_H = 200, CLIP_PIXELS = CLIP_W * CLIP_H;
inline int W = 320, H = 200, PIXELS = 320 * 200;
inline void setWide(bool wide) { W = wide ? MAX_W : 320; H = wide ? MAX_H : 200; PIXELS = W * H; }
inline bool isWide() { return W != 320; }
constexpr int CHANNELS = 4;
constexpr uint32_t VRAM_BYTES = 512 * 1024;
constexpr uint32_t CLOCK_HZ = 15360000;  // 512,000 cycles a frame at 30 fps: 8 a pixel (43.1, a first guess)

// ---- colour -------------------------------------------------------------------------------------------------------
// A palette entry is 12-bit RGB (0x0RGB, 4 bits a gun): 4,096 colours. The mix is 15-bit RGB (0RRRRRGGGGGBBBBB).
using Rgb12 = uint16_t;
using Rgb15 = uint16_t;

constexpr int gun4to5(int c4) { return (c4 << 1) | (c4 >> 3); }  // 0 -> 0, 15 -> 31
constexpr Rgb15 rgb15(int r, int g, int b) { return Rgb15((r << 10) | (g << 5) | b); }
constexpr int r15(Rgb15 c) { return (c >> 10) & 31; }
constexpr int g15(Rgb15 c) { return (c >> 5) & 31; }
constexpr int b15(Rgb15 c) { return c & 31; }
constexpr Rgb15 widen(Rgb12 c) { return rgb15(gun4to5((c >> 8) & 15), gun4to5((c >> 4) & 15), gun4to5(c & 15)); }

// The pixels of a frame or a picture, laid out for the largest size, on the heap (a chip holds seven: too many for a
// stack, as the tests keep several chips at once). Indexed and filled as the std::array they were.
template <class T> struct Pixels {
  std::vector<T> v = std::vector<T>(size_t(MAX_PIXELS), T(0));
  T &operator[](size_t i) { return v[i]; }
  const T &operator[](size_t i) const { return v[i]; }
  void fill(T x) { std::fill(v.begin(), v.end(), x); }
  typename std::vector<T>::iterator begin() { return v.begin(); }
  typename std::vector<T>::iterator end() { return v.end(); }
  typename std::vector<T>::const_iterator begin() const { return v.begin(); }
  typename std::vector<T>::const_iterator end() const { return v.end(); }
  size_t size() const { return v.size(); }
  T *data() { return v.data(); }
  const T *data() const { return v.data(); }
  bool operator==(const Pixels &o) const { return v == o.v; }
  bool operator!=(const Pixels &o) const { return v != o.v; }
};

// ---- a frame: indexed pixels and their palette ---------------------------------------------------------------------
struct Frame {
  Pixels<uint8_t> px;
  std::array<Rgb12, 256> pal{};
  uint8_t at(int x, int y) const { return px[size_t(y * W + x)]; }
};

// The mixed picture: 15-bit RGB, one word a pixel.
struct Picture {
  Pixels<Rgb15> px;
  uint32_t checksum() const;  // (over the picture's PIXELS)  // FNV-1a over the pixels
};

// ---- blends (43.2) ------------------------------------------------------------------------------------------------
enum class Blend : uint8_t { ADD, MULTIPLY, SCREEN, DIFFERENCE, KEY };
// One gun, 0..31.
int blendGun(Blend b, int dst, int src);
// A whole colour: the blend, then the opacity (0: dst untouched; 255: the blend whole).
Rgb15 blendPixel(Blend b, Rgb15 dst, Rgb15 src, int opacity);

// ---- generators: the chip's oscillators ----------------------------------------------------------------------------
// (the order is the song's and the API's: new ones go at the end)
enum class Gen : uint8_t { BARS, PLASMA, CYCLE, TUNNEL, STARS, NOISE, CUBE, WORDS, CLIP, GRID, SWOOP, GLOBE, FLARE, LASER, USER };
constexpr int GENS = 15;  // (USER, 43.20: the channel's own program in the pixel microcode)
inline uint32_t xorshift(uint32_t &s) {
  s ^= s << 13; s ^= s >> 17; s ^= s << 5;
  return s;
}
int sin8(int phase);  // an integer sine: phase 0..255 a turn, -127..127
// USER's palette (43.20): 0 the seed's own (as PLASMA's), 1..8 the named; turned by the note's pitch class
void userPalette(int which, uint32_t seed, int note, Frame &f);
// Draws `f` at frame number `t` (the song's time in frame periods) from the seed; speed 0..255 (64 is 1x). `note` is
// the channel's last pitch (0..127; -1: none): its pitch class turns the colours, its octave sets the scale.
// A source's page (43.15): eight settings a channel, each 0..255, 0 the generator's own (so a song without them draws
// as it did). What each means is the generator's (see generate); the screen names them.
constexpr int KNOBS = 8;
using Knobs = std::array<int, KNOBS>;
void generate(Gen g, uint32_t seed, int speed, int t, Frame &f, int note = -1, const Knobs *k = nullptr);
// WORDS (43.10): the channel's text from the type ROM, as big as fits, one line or two at a '/', up to 24 letters a
// line. font: SANS, WIDE, SERIF or PIXEL (the chip's 5x7). look: CHROME (extruded, a chrome face), AIRBRUSH (a soft
// glow and shadow, an airbrushed face), NEON (a glowing tube) or SOLID (flat, a hard shadow). Fonts 4..11 are TYPE
// CARTRIDGE 1's (43.13): NEWS, ROUND, SCRIPT, TECHNO, SLAB, TERMINAL, SPORT, STENCIL; the chip draws them only with the
// cartridge in (Chip::cart), else SANS. Fonts 12..19 are FACES DISK 1's (43.32), pixel faces of the machine's own:
// BLOCK, DOTS, OUTLINE, STRIPES, SLANT, SHADOW, BUBBLE, TALL; drawn only with the disk in (Chip::disk), else SANS.
constexpr int CART_FIRST = 4, CART_FACES = 8, DISK_FIRST = CART_FIRST + CART_FACES, DISK_FACES = 8, FONTS = DISK_FIRST + DISK_FACES, LOOKS = 4;
void words(const std::string &text, uint32_t seed, int speed, int t, Frame &f, int note = -1, int font = 0, int look = 0, const Knobs *k = nullptr);
// one line of type as a coverage mask (W x H) for PAINT's TEXT (43.18): left 8 px in, baseline size * 5 / 4 + 4; its width
int typeLine(std::vector<uint8_t> &m, int font, const std::string &s, int size);
// The line art (43.10): GRID, SWOOP, GLOBE, FLARE and LASER.
void lineArt(Gen g, uint32_t seed, int speed, int t, Frame &f, int note, const Knobs *k = nullptr);
// A CLIP's own settings (43.16) on its frame as the chip copies it: MIRROR, TINT, NEGATIVE, DUST, WEAVE
void clipLook(Frame &f, int t, const Knobs *k);

// ---- the chip's letters: 5 x 7 in a 6 x 8 cell (A-Z, 0-9 and some marks; lower case drawn as upper) --------------
// A row's five bits, left to right from bit 4; 0 for a letter it does not have.
uint8_t glyphRow(char c, int row);

// ---- the wipe ROM (43.8): 32 greyscale ramps, 0..255 a pixel; a channel with a wipe shows where ramp < position ----
constexpr int WIPES = 32;
constexpr int WIPE_USER = -2;  // a channel's wipe: its own, in the pixel microcode (43.20)
const PixProg *wipeProgram(int id);
int wipeAt(int wipe, int x, int y);
// ---- the wipe pattern generator (43.9): the classic 32, then families made by rule (shapes from the middle or a
// corner, clocks, blinds, checkers, spirals, waves, matrices ...), hundreds in all; each a ramp 0..255 over the screen
int wipeCount();
int wipeFamilies();
int wipeFamily(int id);
const char *wipeFamilyName(int family);
std::string wipeName(int id);
int wipeRamp(int id, int x, int y);

// ---- colour cycling (43.18): a range of a clip's palette turned round as it plays, at no cost to its memory --------
// Its entries lo..hi (either way round: a = the lower, b = the higher, n = b - a + 1); `rate` steps a second, or with
// `beat` steps a beat at the master's tempo. After `steps` (floor(seconds x rate), or floor(beats x rate)), s = steps
// mod n: forward, entry a + i shows the colour entry a + ((i - s) mod n) had; with `rev`, a + ((i + s) mod n). Off, at
// rate 0 or with fewer than two entries it does nothing. PAINT's preview keeps the same rule (PT.cyclePal), and
// tests/vse88.test.mjs holds the chip to it written out in JavaScript.
struct Cycle {
  int lo = 1, hi = 1, rate = 0;
  bool beat = false, rev = false, on = true;
  bool live() const { return on && rate > 0 && lo != hi; }
};
constexpr int CYCLES = 4;  // the most a clip has
// The ranges (the first CYCLES) turned in order, each on what the one before left, at frame period t of a chip at fps,
// its tempo in hundredths of a beat a minute. Integers throughout.
void cyclePalette(std::array<Rgb12, 256> &pal, const std::vector<Cycle> &cycles, int t, int fps, int tempo);
// What turning them costs a frame: 2 cycles an entry (a read and a write), every live range
uint32_t cycleCost(const std::vector<Cycle> &cycles);

// ---- clips (43.8): frames of indexed pixels with one palette, loaded into the chip's clip memory -------------------
struct Clip {
  std::array<Rgb12, 256> pal{};
  std::vector<std::vector<uint8_t>> frames;  // each CLIP_PIXELS long
  std::vector<Cycle> cycle;                  // its colour cycling (43.18): none, or up to CYCLES ranges
};
// The first bank holds Paint frames and sprite sources. The second is
// a residency cache for scenes in the sequence. Address masks require 2^n.
constexpr int PAINT_SLOTS = 8;
constexpr int CLIP_SLOTS = 2 * PAINT_SLOTS;
constexpr int CLIP_FRAMES = 64;  // the most a clip holds (4 MB of clip memory: a card's, not video RAM)

// ---- MOTION and SOLID (43.33, 43.34): a scene drawn by the chip into a clip slot's frame -------------------------
// The screen loads a scene list (integers: ui/os/app/motion-core.js's MO.encode) into a slot; sceneFrom reads it (null:
// refused). Each frame the chip draws the scene at the time the screen gives (256ths of a sixteenth) into the slot's
// scene frame, which a CLIP channel playing the slot shows in place of the clip's frames (the clip's palette, its
// colour cycling and its page kept), and what it cost is the frame's (Chip::frameCost).
constexpr int32_t SCENE_LIST_ID = 0x4D4F3031;  // ('MO01')
struct Scene;
// One clock per appearance. Units are Q16 sixteenths, independent of frame rate.
struct ClipClock {
  static constexpr int64_t step = 65536;
  int age = -1, rate = 100, offset = 0, repeat = 0;
  bool reverse = false, hold = false;
  int stride = 0;
  bool alternate = false, flip = false;
  int window() const { return repeat ? repeat : (stride || alternate || flip ? 4 : 0); }
  int64_t pass() const;
  bool mirrors(bool base) const { return base != (flip && (pass() & 1)); }
  int64_t at(int64_t period, bool stop, int scale = 1) const;
};
int64_t scenePosition(const Scene &sc, const ClipClock &clock);
struct SceneDraw { uint32_t cost = 0, pixels = 0, tris = 0; };
std::shared_ptr<const Scene> sceneFrom(const int32_t *p, int n);
// the scene at T into px (CLIP_PIXELS): the slot's clip's first frame under it if it says so, its sprites from the clip memory
SceneDraw sceneDraw(const Scene &sc, int64_t T, const std::array<Clip, CLIP_SLOTS> &clips, uint8_t *px, int resident = PAINT_SLOTS);

// ---- the opacity envelope: an ADSR on notes, counted in frame periods ---------------------------------------------
struct Adsr {
  bool on = false;
  int a = 0, d = 0, s = 255, r = 0;  // frames, frames, 0..255, frames
};
class Envelope {
 public:
  void noteOn(int velocity);  // 1..127: the peak
  void noteOff();
  void tick(const Adsr &p);   // one frame period
  int level() const { return level_ >> 8; }  // 0..255
 private:
  enum Stage : uint8_t { IDLE, ATTACK, DECAY, SUSTAIN, RELEASE } stage_ = IDLE;
  int level_ = 0;  // 0..255 << 8
  int peak_ = 0;   // 0..255 << 8
  int from_ = 0;   // where the attack or the release started
  int n_ = 0;      // frames into the stage
};

// ---- a channel: a video voice --------------------------------------------------------------------------------------
struct Channel {
  Gen gen = Gen::BARS;
  uint32_t seed = 1;
  int speed = 64;
  int fader = 0;          // 0..255 (a new chip is black)
  Blend blend = Blend::ADD;
  bool mute = false, solo = false;
  Adsr env;
  int x = 0, y = 0;       // the frame's centre moved from the screen's
  int zoom = 256;         // 8.8 about the frame's centre: 256 is 1:1
  // The DVE (43.19): the frame turned about X, Y and Z (1024ths of a turn, R = Ry Rx Rz) and seen in perspective from
  // EYE pixels in front of the picture, as ui/os/app/dve.js's S88Dve.stamp puts a brush down. All three 0: drawn flat
  int rotX = 0, rotY = 0, rotZ = 0;
  int eye = 256;
  Envelope envelope;
  Knobs knob{};          // its source page's settings (43.15): 0 each, the generator's own
  int note = -1;          // the newest held note's pitch, kept after the release (-1: none yet)
  std::vector<int> held;  // the notes held, oldest first (at most 16)
  Frame frame;
  int level = 255;        // the LEVEL follower: the track's loudness, 0..255 (255 when it does not follow)
  int wipe = -1;          // a wipe from the pattern generator (0 .. wipeCount() - 1), or -1: the whole frame
  uint32_t splicePixels = 0;  // pixels processed on the last splice
  int join = 0;  // 1 dissolve, 2 wipe from outgoing picture
  int wipePos = 256;      // how far the wipe has come: a pixel shows where its ramp is under this (0 none, 256 all)
  int wipeSoft = 0;       // the edge's softness, in ramp steps (0 hard, up to 64)
  int wipeBorder = 0;     // a border along the edge, in ramp steps (0 none, up to 32) ...
  Rgb12 wipeBorderCol = 0xFFF;  // ... in this colour
  bool wipeRev = false;   // the ramp turned round (an iris that closes instead of opening)
  std::string text;       // WORDS: what it says ...
  std::string textWas;    // ... (what it said, and the frame it changed: its ENTRANCE)
  int textAt = -1000;
  int font = 0, look = 0; // ... in this font, with this look
  int clip = 0;           // CLIP: the clip slot it plays
  int loopA = 0, loopB = 0;  // CLIP: the loop's frames (B 0: to the clip's end)
  bool pingpong = false;  // CLIP: back and forth (the stutter)
  int clipBeats = 0;      // TIME: beats per loop, 0 follows the local frame clock
  int songStep = -1;      // 256ths of a sixteenth, negative when free-running
  ClipClock clock;
  int clockTempo = 0;     // playlist snapshots keep their tempo, zero follows the song
  bool mirror = false;
  int hueStep = 0;        // palette rotation, preserving key index zero
  int clipStart = 0;      // CLIP: the frame period its last note started it
  int notes = 0;          // the notes started on it (CLIP's STEP, NOTES: a flipbook, a page a note)
  // the pixel microcode (43.20): its USER generator, a USER effect on whatever it draws, its USER wipe (wipe WIPE_USER)
  std::shared_ptr<const PixProg> pixGen, pixFx, pixWipe;
  // The cell map (43.35): a bit for each 8 pixels of a row of its frame, set where one of them changes the picture
  // (not colour 0 keyed, not black added, screened or differenced). The source's write port sets it as the frame is
  // drawn; the mixer reads only the set cells. Empty: not drawn yet, every cell counts.
  std::vector<uint8_t> cells;
  int opacity() const { return (env.on ? fader * envelope.level() / 255 : fader) * level / 255; }
};

// ---- the DVE (43.19): a channel turned in 3D, in perspective -------------------------------------------------------
// ui/os/app/dve.js's maths, integer for integer: the angles 1024ths of a turn, the sines Q12 from the same quarter table
// written out, the frame's axes R = Ry Rx Rz, and each picture pixel traced back from the eye through its centre to the
// frame's plane, (P N + K S) / (Q N), floored. The frame is the brush, its handle at its centre, posed at the picture's
// centre moved by the channel's X and Y, z 0. ZOOM scales the frame about its centre in its own plane before it is
// turned (a frame pixel is zoom/256 pixels of the plane), so at 256 a turned channel is the pixels S88Dve.stamp makes of
// its frame. The drawing and the budget read one setup (its box: the frame's corners projected, a pixel wider).
int dveSin(int a);  // Q12, a in 1024ths of a turn
struct Dve {
  bool on = false;                    // turned: drawn by the DVE (else flat, as before)
  int64_t c1[3]{}, c2[3]{}, n[3]{};   // the frame's axes across and down, and its normal (Q12)
  int64_t P1 = 0, P2 = 0, K = 0;      // the plane seen from the eye (K 0: edge on, through the eye: nothing drawn)
  int e = 256, cx = 0, cy = 0, ox = 0, oy = 0, zoom = 256;
  int x0 = 0, y0 = 0, x1 = -1, y1 = -1;  // the box of the picture it walks (none: x1 < x0)
  uint32_t box() const { return x1 < x0 || y1 < y0 ? 0 : uint32_t(x1 - x0 + 1) * uint32_t(y1 - y0 + 1); }
  // where picture pixel (u, v) reads the frame: (i, j), or false where the frame is not
  bool at(int u, int v, int &i, int &j) const;
};
Dve dveOf(const Channel &c);
constexpr int DVE_COST = 2;  // cycles a pixel of its box: the address traced (two sums and a divide), pipelined

// ---- the master (43.8): its effects over the mixed picture, and the title layer --------------------------------------
struct Master {
  int previewFrame = -1;  // ruler position for time-based sources, -1 runs the video clock
  int trails = 0;     // TRAILS (its reverb): how much of the last picture stays, 0..255 (0 off)
  int echo = 0;       // FRAME ECHO (its delay): the picture held every `echo` frame periods (0 off) ...
  int echoMix = 128;  // ... and mixed back by this, 0..255
  int strobe = 0;     // STROBE: a white flash every `strobe` frame periods (0 off). The screen no longer sends it (43.15)
  int pulse = 0;      // PULSE: the picture lifted toward white by pulse/256, at most 64 (a quarter): never a flash (43.15)
  int scan = 0;       // SCANLINES (its tape): the odd lines darkened by this, 0..255
  int tempo = 12000;  // the song's tempo, hundredths of a beat a minute: a beat to colour cycling (43.18)
  int aa = 0;         // ANTIALIAS (43.36): the mixed picture's edges smoothed, 0 off, 1 LOW, 2 HIGH (antialias())
};
// ANTIALIAS (43.36): where a pixel and its four neighbours differ by more than a step of brightness (an edge), the
// pixel is blended with them: LOW (1) half itself and an eighth each of the four, past a contrast of 24; HIGH (2) the
// 3x3 1-2-1 kernel, past 12. Flat areas are untouched, so it costs no sharpness where there is no edge. Over the
// channels' mix (after SMEAR and STUTTER), before the title and the crawl (kept sharp), the scanlines and PULSE. src is the picture as mixed (a copy: the filter reads it
// whole). Its price: half a cycle a pixel LOW, one HIGH (a line buffer of three lines, in the pipeline).
void antialias(int level, const Picture &src, Picture &out);
constexpr uint32_t aaCost(int level) { return level <= 0 ? 0 : level == 1 ? 1 : 2; }  // half-cycles a pixel
struct Title {        // the karaoke lines (43.8): the one sung, the next; how far the singing has come; the dots
  std::string line1, line2;
  int sung = 0;       // letters of line 1 sung whole ...
  int frac = 0;       // ... and how far into the next, 0..255
  int dots = 0;       // the countdown: 0..4 dots over the line
  // the pitch bars (43.11): the singer's notes from half a bar back to a bar and a half on, in 1/16 steps from now
  struct Bar { int start, len, note; };
  std::vector<Bar> bars;  // (at most 64)
  bool on() const { return !line1.empty() || !line2.empty() || dots > 0 || !bars.empty(); }
};
void titleDraw(const Title &title, Picture &pic);  // (Type.cpp)
// The crawl (43.12, the cable channel): a band along the bottom (its last 14 lines) where a line of the chip's 5x7
// letters runs right to left, over and over, as the information channels ran it. The text moves `speed` sixteenths of
// a pixel a frame period from the frame it was set; between the band's two rules, in the band's colour.
struct Crawl {
  std::string text;
  int speed = 32;        // 1/16 px a frame period (32: 2 px, 60 px a second at 30 fps)
  int start = 0;         // the frame period the text was set
  Rgb12 bg = 0x018, fg = 0xFF0;
  bool on() const { return !text.empty(); }
  static int y0() { return H - 14; }
  static int y1() { return H; }
};
void crawlDraw(const Crawl &crawl, int t, Picture &pic);  // (Type.cpp)

// ---- the budget (43.1) --------------------------------------------------------------------------------------------
int genCost(Gen g);      // cycles a pixel
int blendCost(Blend b);  // cycles a pixel (palettes load in the vertical blank, free)

// ---- the chip -----------------------------------------------------------------------------------------------------
// Scratch for one scanline, shared by all channels and programs. Each write
// gets its own slot so a reused register cannot overwrite a cached column.
class PixRaster {
  std::vector<int32_t> values;
  PixInstr ops[PIX_MAX];
  PixRange fit;
  int end = 0, output = 0, mask = 0;
 public:
  void begin(const PixProg &p, const PixCtx &c);
  void row(const PixCtx &c, int y);
  int32_t at(int x) const {
    int32_t v = values[size_t(output + (x & mask))];
    return fit.lo > fit.hi ? v : fit.scale(v);
  }
};

class Chip {
 public:
  explicit Chip(int fps = 30);
  std::array<Channel, CHANNELS> ch;
  std::array<Channel, CHANNELS> outgoing;
  Master master;
  Title title;
  Crawl crawl;
  bool cart = true;  // TYPE CARTRIDGE 1 in its slot (43.13): without it a cartridge face is drawn as SANS
  bool disk = true;  // FACES DISK 1 in the drive (43.32): without it a disk face is drawn as SANS
  std::array<Clip, CLIP_SLOTS> clips;
  // MOTION and SOLID (43.33): a scene drawn into a slot each frame, at the time the screen gives it (256ths of a sixteenth)
  std::array<std::shared_ptr<const Scene>, CLIP_SLOTS> scene;
  std::array<int64_t, CLIP_SLOTS> sceneTime{};
  // the scene in a slot drawn now at T (the tests, and the frame): what it cost
  SceneDraw drawScene(int slot, int64_t T);
  const std::vector<uint8_t> &sceneFrame(int slot) const { return sceneFrame_[size_t(slot & (CLIP_SLOTS - 1))]; }

  /// Available cycles per frame at this frame rate. The 15.36 MHz clock
  /// supplies 512,000 cycles at 30 fps and 614,400 cycles at 25 fps.
  uint32_t budget() const { return CLOCK_HZ / uint32_t(fps_); }
  // What a frame costs, as the chip counts it: the channels that will be drawn, the pixels each mixes (its cells, 43.35,
  // as its frame was last drawn). tick() counts it once the frame is drawn, so the meter is that frame's.
  uint32_t frameCost(std::array<uint32_t, CHANNELS> *layers = nullptr) const;
  std::array<uint32_t, CHANNELS> layerCost{};
  /// Advance one frame period (1/fps seconds). Envelopes advance even
  /// when a costly frame has used up the next period's cycle budget.
  /// @return True when a new picture is ready. Otherwise display the last
  /// picture again. The next redraw uses the current time, keeping video
  /// synchronized with the song.
  bool tick();
  // A stopped ruler sample can wait for a complete picture.
  bool sample() { if (master.previewFrame >= 0) debt_ = 0; return tick(); }
  // A note from the VID bus: its pitch to the channel's generator, its velocity to the envelope.
  void noteOn(int channel, int pitch, int velocity);
  void noteOff(int channel, int pitch);
  // Draws the frame at frame period t into out, as tick() does (the channels' frames are its scratch).
  void render(int t, Picture &out);
  const Picture &picture() const { return pic_; }
  int frameNo() const { return t_; }           // frame periods elapsed
  uint32_t framesDrawn() const { return drawn_; }
  uint32_t lastCost() const { return lastCost_; }  // the meter: lastCost() / budget()

  // Video RAM as the chip lays it out (43.1): four channel frames, the master's two, the title layer, palettes, tables.
  static uint32_t vramUsed();

 private:
  bool audible(int i) const;
  int fps_;
  int t_ = 0;
  uint32_t drawn_ = 0, lastCost_ = 0;
  uint64_t debt_ = 0;  // cycles still owed by the frame in hand
  Picture pic_, splice_;
  Picture prev_;  // TRAILS: the picture before
  Picture held_;  // FRAME ECHO: the picture held
  Picture aaSrc_; // ANTIALIAS: the picture as mixed, read whole by the filter
  PixRaster raster_;
  Frame fxSrc_;   // a USER effect's source (43.20): the frame as the channel's source drew it
  // each channel's wipe drawn once (the pattern generator computes it live; this is the emulator's copy)
  std::array<std::vector<uint8_t>, CHANNELS> ramp_;
  std::array<int, CHANNELS> rampId_{{-1, -1, -1, -1}};
  std::array<std::vector<uint8_t>, CLIP_SLOTS> sceneFrame_;  // each slot's scene drawn (CLIP_PIXELS)
  std::array<SceneDraw, CLIP_SLOTS> sceneLast_{};             // what drawing it last cost
  int sceneOwner(int slot) const;                             // an audible CLIP channel plays the slot, and a scene is there
  void drawChannel(int i, Channel &c, int t, Picture &pic);
  const uint8_t *wipeRamp(int i, const Channel &c);
  void splice(int i, int t, Picture &pic);
  void drawMaster(int t, Picture &pic);
  void drawTitle(Picture &pic) const;
};

}  // namespace vse88
