// Broken heads, and bias: TapeHeads.h says what they are.
//   Wallace, The Reproduction of Magnetically Recorded Signals, Bell System Technical Journal 1951: spacing and thickness
//   Westmijze, Studies on Magnetic Recording, Philips Research Reports 1953: the gap, the face's length, the field that freezes
//   Karlqvist, Calculation of the Magnetic Field in the Ferromagnetic Layer of a Magnetic Drum, 1954: the field over a gap
//   Preisach 1935; Woodward and Della Torre, Particle Interaction in Magnetic Recording Tapes, J. Applied Physics 1960;
//   Schwantke, The Magnetic Tape Recording Process in Terms of the Preisach Representation, J. Audio Engineering Society 1961
//   Bertram, Long Wavelength AC Bias Recording Theory, IEEE Trans. Magnetics 1974; Theory of Magnetic Recording, 1994
//   Camras, Magnetic Recording Handbook, 1988: heads magnetised, worn and out of line; noise by a constant field
#include "TapeHeads.h"
#include "Maths.h"
#include <cstdlib>
#include <algorithm>
#include <cmath>
#include <cstdlib>
#include <cstddef>

namespace s88 {
namespace {
constexpr double PI = 3.141592653589793;
constexpr float TRACK = 2080, APART = 3950;                        // microns: a side's width, and between their middles (two tracks on a quarter inch)
constexpr float DEPTH[TapeHeadWorks::layers] = { 1, 3, 6, 9 }, SHARE[TapeHeadWorks::layers] = { .2f, .2f, .3f, .3f };
constexpr float GAP = 20, RIGHT = 2.1f, SOUND = .8f;              // a record gap in microns; the bias at its face when lined up, and full sound, in fields that turn the middle particle
constexpr float SPREAD = .28f, LEAN = .12f, BACK = .5f;           // how unlike the particles are, how much their neighbours lean on them, and how the magnetism pushes back
constexpr float WIPE = 9.7f, EDGE = 6;                              // an erase head's field at its face, and how fast it falls off with depth (as over a gap of so many microns)
constexpr int BN = 97, SN = 257;
constexpr float BS = 16, SS = 64;                                   // the curve's table: steps to one

uint32_t mix32(uint32_t x) { x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu; return x ^ (x >> 16); }
uint32_t hash2(uint32_t a, uint32_t b) { return mix32(a ^ mix32(b + 0x9E3779B9u)); }
float unit(uint32_t x) { return float(x >> 8) * (1.f / 16777216.f); }
float ease(float x) { return x * x * (3 - 2 * x); }
float smooth(uint32_t seed, double x) { // -1..1
    const double i = std::floor(x); const uint32_t k = uint32_t(int64_t(i));
    const float a = unit(hash2(seed, k)), b = unit(hash2(seed, k + 1));
    return (a + (b - a) * ease(float(x - i))) * 2 - 1;
}
int16_t q16(float v, uint32_t h) { const float x = std::floor(v * 32767.f + unit(h)); return int16_t(x < -32767 ? -32767 : x > 32767 ? 32767 : x); }
float ceiling(float v) { // (the Tape Table's own)
    const float a = std::fabs(v);
    if (a <= 0.7f) return v;
    const float x = (a - 0.7f) / 0.3f, y = 0.7f + 0.3f * x / (1 + x);
    return v < 0 ? -y : y;
}
// how much of the field at the face reaches a depth, through whatever holds the tape off
float reaches(float depth, float gap) { return float(2 / PI) * s88m::atan(gap / (2 * depth)); }

// M(sound, bias), the share of the particles that need more than a bias, and the level that makes a small sound at the right bias itself
struct Curve {
    float m[BN][SN], still[BN], level = 1;
    Curve() {
        constexpr int N = 21;
        double c[N], w[N], sum = 0;
        for (int i = 0; i < N; ++i) { c[i] = 1 + SPREAD * 3 * (2. * i / (N - 1) - 1); const double q = (c[i] - 1) / SPREAD; w[i] = s88m::exp(-q * q / 2); sum += w[i]; }
        for (int b = 0; b < BN; ++b) {
            const double B = float(b) / BS;
            double over = 0;
            for (int i = 0; i < N; ++i) over += w[i] / sum * std::clamp((c[i] - B) / (SPREAD * .6) + .5, 0., 1.);
            still[b] = float(over);
            const auto inside = [&](double s) {
                double y = 0;
                for (int i = 0; i < N; ++i) {
                    if (c[i] < B) y += w[i] * s88m::tanh(s * c[i] / B / LEAN);
                    else { const double d = c[i] - B; y += w[i] * .5 * (s88m::tanh((s - d) / LEAN) + s88m::tanh((s + d) / LEAN)); }
                }
                return y / sum;
            };
            // (the magnetism pushes back on the sound: the field in the tape is s, the one from the head s + BACK M(s))
            double s0 = 0, y0 = 0; int k = 0;
            for (int i = 1; k < SN; ++i) {
                const double s = i / double(SS), y = inside(s), e0 = s0 + BACK * y0, e = s + BACK * y;
                for (; k < SN && float(k) / SS <= e; ++k) m[b][k] = float(y0 + (y - y0) * (float(k) / SS - e0) / (e - e0));
                s0 = s; y0 = y;
            }
        }
        double slope = 0;
        for (int j = 0; j < TapeHeadWorks::layers; ++j) { const float h = reaches(DEPTH[j], GAP); slope += SHARE[j] * at(h * SOUND * .02f, h * RIGHT) / .02; }
        level = float(1 / slope);
    }
    static float cut(float v, float hi) { return v < 0 ? 0 : v > hi ? hi : v; }
    float at(float s, float b) const {
        const float x = cut(std::fabs(s) * SS, SN - 1.001f), y = cut(b * BS, BN - 1.001f);
        const int i = int(x), j = int(y);
        const float f = x - float(i), g = y - float(j), p = m[j][i] + (m[j][i + 1] - m[j][i]) * f, q = m[j + 1][i] + (m[j + 1][i + 1] - m[j + 1][i]) * f, v = p + (q - p) * g;
        return s < 0 ? -v : v;
    }
    float stays(float b) const { const float y = cut(b * BS, BN - 1.001f); const int j = int(y); return still[j] + (still[j + 1] - still[j]) * (y - float(j)); }
};
const Curve& theCurve() { static const Curve c; return c; }

// What averages short waves away in writing, microns: the depth itself, and the stretch over which the bias falls through
// the fields of all the particles (all but the hardest and the softest few), as one pole of the same spread
float blur(int j, float bias, float gap) {
    const float zone = gap / 2 * bias * (1 / (1 - 1.5f * SPREAD) - 1 / (1 + 1.5f * SPREAD));
    return DEPTH[j] + .29f * zone;
}
float pole(float microns, double um) { return s88m::exp(-float(std::max(um, 2.) / std::max(.05f, microns))); }

TapeHeadSet with(void (*f)(TapeHeadSet&)) { TapeHeadSet s; f(s); return s; }
} // namespace

const TapeHeadPreset tapeHeadPresets[] = {
    { "GOOD", TW_PLAY, {} },
    { "WORN", TW_PLAY, with([](TapeHeadSet& s) { s.worn = .7f; }) },
    { "DIRTY", TW_PLAY, with([](TapeHeadSet& s) { s.dirt = .4f; s.cakes = .5f; }) },
    { "CROOKED", TW_PLAY, with([](TapeHeadSet& s) { s.tilt = .6f; }) },
    { "MAGNETISED", TW_PLAY, with([](TapeHeadSet& s) { s.magnet = .7f; }) },
    { "LOOSE", TW_PLAY, with([](TapeHeadSet& s) { s.loose = .6f; }) },
    { "CRACKED", TW_PLAY, with([](TapeHeadSet& s) { s.crack = .6f; }) },
    { "ONE SIDE", TW_PLAY, with([](TapeHeadSet& s) { s.right = 0; }) },
    { "HUMMING", TW_PLAY, with([](TapeHeadSet& s) { s.hum = .5f; }) },
    { "LEAKING", TW_PLAY, with([](TapeHeadSet& s) { s.cross = .6f; }) },
    { "OLD TIMER", TW_PLAY, with([](TapeHeadSet& s) { s.worn = .4f; s.dirt = .15f; s.cakes = .3f; s.tilt = .25f; s.loose = .2f; s.hum = .2f; s.right = .7f; }) },
    { "LINED UP", TW_REC, {} },
    { "UNDER-BIASED", TW_REC, with([](TapeHeadSet& s) { s.bias = .3f; }) },
    { "OVER-BIASED", TW_REC, with([](TapeHeadSet& s) { s.bias = 1.8f; }) },
    { "NO BIAS", TW_REC, with([](TapeHeadSet& s) { s.bias = 0; s.drive = 12; }) },
    { "DC BIAS", TW_REC, with([](TapeHeadSet& s) { s.dc = 1; }) },
    { "UNSTEADY", TW_REC, with([](TapeHeadSet& s) { s.unsteady = .8f; }) },
    { "TOO LOUD", TW_REC, with([](TapeHeadSet& s) { s.drive = 12; }) },
    { "WIPES CLEAN", TW_ERASE, {} },
    { "WEAK", TW_ERASE, with([](TapeHeadSet& s) { s.bias = .35f; }) },
    { "MAGNET", TW_ERASE, with([](TapeHeadSet& s) { s.dc = 1; }) },
    { nullptr, 0, {} },
};

float TapeHeadWorks::curve(float x, float bias, float dc) {
    const Curve& C = theCurve();
    float y = 0;
    for (int j = 0; j < layers; ++j) { const float h = reaches(DEPTH[j], GAP), D = h * dc * bias * 1.35f, B = h * RIGHT * bias * (1 - dc); y += SHARE[j] * (C.at(h * SOUND * x + D, B) - C.at(D, B)); }
    return y * C.level;
}

void TapeHeadWorks::prepare(double rate, uint32_t s) {
    theCurve();
    const float a = cakedOn[0], b = cakedOn[1];
    *this = TapeHeadWorks {};
    cakedOn[0] = a; cakedOn[1] = b;
    sr = rate; seed = mix32(s + 7919); chance = seed | 1;
    quick = 1 - s88m::exp(-1.f / float(.012 * sr)); slowly = 1 - s88m::exp(-1.f / float(.05 * sr));
}

bool TapeHeadWorks::atRest() const {
    if (crooked) return false;
    const TapeHeadSet plain;
    Glide g; g.v = plain; g.v.mains = to.v.mains;
    // (what a head does not use does not wake it)
    for (int i = 0; i < count; ++i) {
        const bool writing = i >= int(offsetof(TapeHeadSet, bias) / sizeof(float)), hearing = i == int(offsetof(TapeHeadSet, hum) / sizeof(float)) || i == int(offsetof(TapeHeadSet, cross) / sizeof(float));
        if ((writing && kind == TW_PLAY) || (hearing && kind != TW_PLAY) || (kind == TW_ERASE && i == int(offsetof(TapeHeadSet, tilt) / sizeof(float)))) continue;
        if (now.f[i] != g.f[i] || to.f[i] != g.f[i]) return false;
    }
    return cakedOn[0] == 0 && cakedOn[1] == 0 && stuck[0] == 0 && stuck[1] == 0 && gapZ <= 0 && awake == 0 && fade == 0 && std::fabs(knock) + std::fabs(ring[0]) + std::fabs(rub[0]) < 1e-5f && shut == 1;
}

void TapeHeadWorks::begin(const TapeHeadSet& s, int k, double microns, bool tiltedTape) {
    crooked = tiltedTape && k == TW_PLAY;
    const auto in = [](float v, float lo, float hi, float d) { return std::isfinite(v) ? std::clamp(v, lo, hi) : d; };
    TapeHeadSet& t = to.v;
    t.worn = in(s.worn, 0, 1, 0); t.dirt = in(s.dirt, 0, 1, 0); t.cakes = in(s.cakes, 0, 1, 0); t.tilt = in(s.tilt, -2, 2, 0); t.magnet = in(s.magnet, 0, 1, 0);
    t.loose = in(s.loose, 0, 1, 0); t.crack = in(s.crack, 0, 1, 0); t.left = in(s.left, 0, 1, 1); t.right = in(s.right, 0, 1, 1);
    t.hum = in(s.hum, 0, 1, 0); t.mains = in(s.mains, 40, 70, 60); t.cross = in(s.cross, 0, 1, 0);
    t.bias = in(s.bias, 0, 2, 1); t.dc = in(s.dc, 0, 1, 0); t.unsteady = in(s.unsteady, 0, 1, 0); t.drive = in(s.drive, 0, 24, 0);
    if (k != kind) { // (another head in its place)
        kind = k; now = to; awake = 0; endAt = -1; rubAt = -1; refSum = 0; for (Side& q : side) q = Side {};
    }
    now.v.mains = t.mains;
    if (microns > 0 && std::fabs(microns - um) > 1e-9) { um = microns; for (Kernel& q : cur) q.gap = -1; refSum = 0; }
    if (refSum == 0 || refP[0] == 0) lineUp();
    const bool was = idle;
    idle = atRest();
    if (was && !idle) { kernels(); fade = 0; tick = 0; }
}

// each depth's part in the short waves: of a recording at the right bias; and for an eraser, of what a head hears of it
void TapeHeadWorks::lineUp() {
    refSum = 0;
    for (int j = 0; j < layers; ++j) { refP[j] = pole(kind == TW_ERASE ? DEPTH[j] : blur(j, RIGHT * reaches(DEPTH[j], GAP), GAP), um); refA[j] = 1 - refP[j]; refSum += SHARE[j] * refA[j]; }
}

double TapeHeadWorks::sideways(int ch) const {
    const double t = (now.v.tilt + (kind == TW_PLAY ? now.v.loose * .35f * std::min(1.f, gapZ / 25) : 0.f)) * PI / 180;
    return (ch ? -.5 : .5) * APART * t / um; // (so small an angle is its own tangent)
}

// a gap and a slant, each a stretch of tape averaged over, heard from a place between two frames: as exact as the frames allow
void TapeHeadWorks::build(int ch, double gap, double wide, double by) {
    Kernel& k = cur[ch];
        const long base = std::lround(by);
    const double part = by - double(base);
    k.gap = gap; k.wide = wide; k.by = by; k.base = base;
    const int flat = std::min(half - 10, int(std::ceil((gap + wide) / 2)) + 2);
    k.reach = gap + wide < 1e-9 && part == 0 ? 0 : flat + 10;
    const auto si = [](double x) { return std::fabs(x) < 1e-4 ? 1 - x * x / 6 : s88m::sin(x) / x; };
    float t[most] = {};
    const int n = 2 * k.reach + 1, M = k.reach + 24; // (so many bins that it does not come round on itself)
    for (int m = 0; m <= M; ++m) { // (cos of each tap by turning: two sines a bin)
        const double w = PI * m / M, h = si(w * gap / 2) * si(w * wide / 2) * (m == 0 || m == M ? .5 : 1) / M;
        const double x = w * (-k.reach - part), c1 = s88m::cos(w), s1 = s88m::sin(w);
        double c = s88m::cos(x) * h, s = s88m::sin(x) * h;
        for (int i = 0; i < n; ++i) { t[i] += float(c); const double q = c * c1 - s * s1; s = s * c1 + c * s1; c = q; }
    }
    float sum = 0;
    for (int i = 0; i < n; ++i) { const int d = std::abs(i - k.reach) - flat; if (d > 0) t[i] *= .5f + .5f * float(s88m::cos(PI * d / 11)); sum += t[i]; }
    for (int i = 0; i < n; ++i) k.t[i] = t[i] / sum;
}

void TapeHeadWorks::kernels() {
    const double gap = 1.14 * 24 * now.v.worn / um, lean = now.v.tilt + now.v.loose * .35 * std::min(1.f, gapZ / 25) - slanted;
    const double room = 2 * (half - 12), g = std::min(gap, room * .6), wide = std::min(std::fabs(lean) * PI / 180 * TRACK / um, room - g);
    const double slack = gapZ > 0 ? .05 : 1e-3; // (a head that bounces need not be followed so finely)
    bool any = false;
    for (int ch = 0; ch < 2; ++ch) {
        const double by = sideways(ch);
        any |= std::fabs(cur[ch].gap - g) > 1e-3 || std::fabs(cur[ch].wide - wide) > slack || std::fabs(cur[ch].by - by) > slack;
    }
    if (!any) return;
    for (int ch = 0; ch < 2; ++ch) { old[ch] = cur[ch]; build(ch, g, wide, sideways(ch)); }
    fade = every;
}

float TapeHeadWorks::take(TapeBed& bed, long i, int ch) const {
    alignas(16) float in[most];
    const auto one = [&](const Kernel& k) {
        const int n = 2 * k.reach + 1;
        bed.read(i + k.base - k.reach, n, ch, in);
        float sum = 0;
        for (int j = 0; j < n; ++j) sum += in[j] * k.t[j];
        return sum;
    };
    const float y = one(cur[ch]);
    if (fade <= 0 || old[ch].gap < 0) return y;
    return y + (one(old[ch]) - y) * float(fade) / every;
}

const float* TapeHeadWorks::look(TapeHeadView& v, TapeBed& bed, long i, int ch) {
    constexpr int W = 2 * tapeLook + 1;
    if (v.at != i) {
        long d = v.at < 0 ? W : i - v.at;
        if (v.at >= 0) { if (d > bed.n / 2) d -= bed.n; else if (d < -bed.n / 2) d += bed.n; }
        const int a = int(std::min(std::labs(d), long(W)));
        slanted = bed.slant(i);
        for (int c = 0; c < 2; ++c) {
            float* z = v.z[c];
            if (d > 0) { std::copy(z + a, z + W, z); for (int k = W - a; k < W; ++k) z[k] = take(bed, i - tapeLook + k, c); }
            else { std::copy_backward(z, z + W - a, z + W); for (int k = 0; k < a; ++k) z[k] = take(bed, i - tapeLook + k, c); }
        }
        v.at = i;
    }
    return v.z[ch] + tapeLook;
}

void TapeHeadWorks::step(double moved, double run) {
    if (idle) return;
    const float was = now.v.tilt;
    for (int i = 0; i < count; ++i) { const float d = to.f[i] - now.f[i]; now.f[i] = std::fabs(d) < 1e-5f ? to.f[i] : now.f[i] + d * quick; }
    { const float d = to.v.tilt - was; now.v.tilt = std::fabs(d) < 1e-5f ? to.v.tilt : was + d * slowly; } // (turned by hand: the sides slide past each other)
    travel = run;
    const float fast = float(std::fabs(moved));
    speed += (fast - speed) * quick;
    const TapeHeadSet& s = now.v;
    // chance goes by the tape: so many throws to a centimetre, whatever its speed
    const long g = long(std::floor(run * um / 1600));
    if (g != grid) {
        const bool near = std::labs(g - grid) == 1;
        grid = g;
        if (near) {
            const uint32_t h = hash2(seed, uint32_t(g)), a = mix32(h ^ 11), b = mix32(h ^ 23), c = mix32(h ^ 37);
            if (s.loose > 0 && unit(h) < .02f + .10f * s.loose) gapV = std::max(gapV, (.35f + unit(a)) * 1900 * std::sqrt(s.loose));
            if (s.crack > 0 && unit(b) < .13f * s.crack * s.crack + .02f * s.crack) { const float u = unit(c); open = int((.002f + .11f * u * u * u) * float(sr)); }
            for (int ch = 0; ch < 2; ++ch) if (cakedOn[ch] > 4) { const float x = cakedOn[ch] / 40; if (unit(mix32(h ^ (91 + uint32_t(ch)))) < .006f * x * x) cakedOn[ch] *= .25f + .5f * unit(mix32(h ^ 131)); } // (a lump comes away)
        }
    }
    // a loose head is thrown off the tape and falls back on it, and rings when it lands
    knock = 0;
    if (gapV != 0 || gapZ > 0) {
        gapV -= float(60000 / sr); gapZ += gapV / float(sr);
        if (gapZ <= 0) { const float v = -gapV; gapZ = 0; if (v > 0) { knock = std::min(1.f, v / 1900); gapV = v > 300 ? v * .32f : 0; } }
        if (gapZ > 60) { gapZ = 60; gapV = 0; }
    }
    if (s.loose > 0 || std::fabs(ring[0]) + std::fabs(rub[0]) > 1e-6f) {
        chance = chance * 1664525u + 1013904223u;
        const float w = float(2 * PI * 870 / sr), w2 = float(2 * PI * 2100 / sr), n = unit(hash2(seed ^ 5, uint32_t(int64_t(std::floor(run))))) * 2 - 1;
        ring[1] += w * (knock * 1.6f - ring[0]) - ring[1] * w * .09f; ring[0] += w * ring[1];
        rub[1] += w2 * (n * s.loose * std::min(1.f, speed) - rub[0]) - rub[1] * w2 * .12f; rub[0] += w2 * rub[1];
        if (std::fabs(ring[0]) + std::fabs(ring[1]) < 1e-9f) ring[0] = ring[1] = 0;
        if (std::fabs(rub[0]) + std::fabs(rub[1]) < 1e-9f) rub[0] = rub[1] = 0;
        scrape = (rub[0] * 1.5 + gapZ * .25) / um; // (off the head, the tape goes round by a longer way)
    } else { scrape = 0; ring[0] = ring[1] = rub[0] = rub[1] = 0; }
    if (open > 0) { --open; want = open % 97 < 9 && (hash2(seed, uint32_t(open / 97)) & 3) == 0 ? .6f : .03f; } else want = 1; // (it chatters)
    shut += (want - shut) * .12f; if (std::fabs(want - shut) < 1e-5f) shut = want;
    for (int ch = 0; ch < 2; ++ch) {
        const float c = cakedOn[ch] - stuck[ch]; stuck[ch] = std::fabs(c) < 1e-4f ? cakedOn[ch] : stuck[ch] + c * quick;
        off[ch] = stuck[ch] + 24 * s.dirt * (ch ? .85f : 1.f) + 1.5f * s.worn + gapZ;
    }
    osc = 1;
    if (s.unsteady > 0) {
        const double cm = run * um / 1e4;
        const float a = .5f + .5f * smooth(seed ^ 401, cm / 4.1), b = .5f + .5f * smooth(seed ^ 402, cm / .9);
        osc = 1 - s.unsteady * std::min(1.f, 1.35f * a * a + .5f * b * b * a);
    }
    if (kind == TW_PLAY) {
        if (fade > 0) --fade;
        if (++tick >= every) { tick = 0; kernels(); }
    }
    const bool field = s.bias != 1 || s.dc > 0 || s.unsteady > 0 || s.drive > 0 || s.magnet > 0 || off[0] > 0 || off[1] > 0 || s.left < 1 || s.right < 1;
    if (kind != TW_PLAY) { const float d = (field ? 1.f : 0.f) - awake; awake = std::fabs(d) < 1e-4f ? (field ? 1.f : 0.f) : awake + d * quick; }
}

void TapeHeadWorks::pass(float dirt) {
    if (to.v.cakes <= 0 || dirt <= 0) return;
    for (int ch = 0; ch < 2; ++ch) cakedOn[ch] += to.v.cakes * std::min(1.f, dirt) * .003f * (ch ? .8f : 1.f) * (1 - cakedOn[ch] / 40);
}

void TapeHeadWorks::air(long i, uint32_t lap, float out[2]) const {
    out[0] = out[1] = 0;
    if (now.v.magnet <= 0) return;
    // (a constant field shows up every clump in the coating: the same ones each time round, and a little that is new)
    const auto of = [&](long k, uint32_t c) { return unit(hash2(uint32_t(k) * 2 + c, seed + 17)) - .5f; };
    const float g = .009f * now.v.magnet;
    for (uint32_t c = 0; c < 2; ++c) out[c] = g * (.7f * of(i, c) + .5f * of(i / 3, c + 7) + .5f * of(i / 11, c + 9) + .4f * (unit(hash2(uint32_t(i) * 2 + c, lap + seed)) - .5f));
}

void TapeHeadWorks::hear(float& l, float& r) {
    if (idle) return;
    const TapeHeadSet& s = now.v;
    float x[2] = { l, r };
    const float turn = float(2 * PI) * speed * float(um); // (over a wavelength in microns: radians a sample)
    if (s.cross > 0) { // waves longer than the space between the sides reach over it; a little of all goes through the wires
        const float a = std::min(.9f, turn / 1900);
        near_[0] += (x[0] - near_[0]) * a; near_[1] += (x[1] - near_[1]) * a;
        const float p = x[0], q = x[1], c = s.cross;
        x[0] += c * (.35f * q + .45f * near_[1]); x[1] += c * (.35f * p + .45f * near_[0]);
        const float g = 1 / (1 + .35f * c); x[0] *= g; x[1] *= g;
    } else { near_[0] = x[0]; near_[1] = x[1]; }
    if (s.worn > 0) { // the face touches along more of its length: a bump where the wave is that long, and a dip above it
        const float len = 2600 + 2400 * s.worn, w = std::min(.5f, turn / len), w2 = std::min(.5f, turn / (len * .56f)), up = .75f * s.worn, down = .28f * s.worn;
        for (int ch = 0; ch < 2; ++ch) {
            float* z = lowS[ch]; z[1] += w * (x[ch] - z[0] - .8f * z[1]); z[0] += w * z[1];
            float* y = dipS[ch]; y[1] += w2 * (x[ch] - y[0] - .9f * y[1]); y[0] += w2 * y[1];
            x[ch] += up * .8f * z[1] - down * .9f * y[1];
        }
    } else for (int ch = 0; ch < 2; ++ch) lowS[ch][0] = lowS[ch][1] = dipS[ch][0] = dipS[ch][1] = 0;
    const float side_[2] = { s.left, s.right };
    for (int ch = 0; ch < 2; ++ch) {
        float v = x[ch];
        if (s.magnet > 0) { const float q = v * v; square[ch] += (q - square[ch]) * float(150 / sr); v += .30f * s.magnet * (q - square[ch]); } // (its core works to one side of its middle)
        else square[ch] = v * v;
        if (s.crack > 0) { const float a = float(2 * PI * 260 / sr); thin[ch] += (v - thin[ch]) * a; v -= .75f * s.crack * thin[ch]; } else thin[ch] = 0; // (less core: less of the bottom)
        v *= shut * side_[ch];
        x[ch] = v;
    }
    const float tock = ring[0] * .05f; // (knocked, a head is a microphone)
    x[0] += tock; x[1] += tock * .8f;
    const float buzz = s.hum + (1 - shut) * .5f * s.crack; // (an open wire picks up more)
    if (buzz > 1e-6f) {
        const double w = 2 * PI * s.mains / sr, c = 1 - w * w / 2 + w * w * w * w / 24, n = w - w * w * w / 6 + w * w * w * w * w / 120, a = humS * c + humC * n, b = humC * c - humS * n, fix = 1.5 - .5 * (a * a + b * b);
        humS = a * fix; humC = b * fix;
        const float s1 = float(humS), c1 = float(humC), s2 = 2 * s1 * c1, c2 = 1 - 2 * s1 * s1, s3 = s2 * c1 + c2 * s1, c3 = c2 * c1 - s2 * s1, s5 = s3 * c2 + c3 * s2, s7 = s5 * c2 + (c3 * c2 - s3 * s2) * s2;
        const float y = buzz * buzz * .07f * (s1 + .35f * s2 + .42f * s3 + .22f * s5 + .15f * s7);
        x[0] += y; x[1] += y * .85f;
    }
    l = x[0]; r = x[1];
}

void TapeHeadWorks::put(TapeBed& bed, double from, double go, const float x0[2], const float x1[2], float level, float keep, uint32_t salt, bool mirrored) {
    if (idle || go <= 0 || go > 16 || bed.n < 4) return;
    const TapeHeadSet& s = now.v;
    const auto round = [&](long k) { k %= bed.n; return k < 0 ? k + bed.n : k; };
    if (kind == TW_PLAY) { // magnetised, it takes a little of the shortest waves each time
        if (s.magnet <= 0) return;
        const float e = .14f * s.magnet * s.magnet;
        for (long k = long(std::floor(from)) + 1; double(k) <= from + go; ++k) {
            const long at = round(k);
            int16_t* m = bed.write(at);
            if (!m) continue;
            float next[2]; for (int ch = 0; ch < 2; ++ch) bed.read(at + 1, 1, ch, next + ch);
            const bool on = rubAt == round(at - 1);
            for (int ch = 0; ch < 2; ++ch) {
                const float is = m[ch] * (1.f / 32767), top = on ? .25f * (2 * is - rubWas[ch] - next[ch]) : 0;
                rubWas[ch] = is;
                m[ch] = q16(is - e * top, hash2(uint32_t(2 * at + ch), salt));
            }
            rubAt = at;
        }
        return;
    }
    const Curve& C = theCurve();
    { double d = std::fabs(from - endAt); d = std::min(d, std::fabs(d - double(bed.n))); if (endAt < 0 || d > .5) for (int ch = 0; ch < 2; ++ch) { side[ch] = Side {}; side[ch].edge = kind == TW_REC ? (mirrored ? -sideways(ch) : sideways(ch)) : 0; side[ch].was = 1e9f; } }
    endAt = from + go; if (endAt >= double(bed.n)) endAt -= double(bed.n);
    const float gap = GAP + 10 * s.worn, drive = s.drive > 0 ? s88m::exp(s.drive * .11512925f) : 1.f;
    for (int ch = 0; ch < 2; ++ch) {
        Side& q = side[ch];
        const double by = kind == TW_REC ? (mirrored ? -sideways(ch) : sideways(ch)) : 0, a = from + q.edge, b = from + go + by;
        q.edge = by;
        if (b <= a) { q.edge = a - from - go; continue; } // (turned faster than the tape runs: it waits for the tape)
        const float strong = ch ? s.right : s.left;
        // the fields at each depth
        float p[layers], hs[layers], B[layers], D[layers], rest[layers], still = 0;
        for (int j = 0; j < layers; ++j) {
            const float h = reaches(DEPTH[j] + off[ch], kind == TW_REC ? gap : EDGE);
            if (kind == TW_REC) {
                B[j] = h * RIGHT * s.bias * osc * (1 - s.dc) * strong; hs[j] = h * SOUND * drive * strong; D[j] = h * (1.35f * s.dc * s.bias * osc + .3f * s.magnet) * strong;
                p[j] = pole(blur(j, B[j], gap), um); rest[j] = D[j] > 0 ? C.at(D[j], B[j]) : 0; still += SHARE[j] * C.stays(B[j]);
            } else { B[j] = h * WIPE * s.bias * osc * level * strong; rest[j] = C.stays(B[j]); }
        }
        for (long k = long(std::floor(a)) + 1; double(k) <= b; ++k) {
            const long at = round(k);
            int16_t* m = bed.write(at);
            if (!m) continue;
            const float f = float((double(k) - a) / (b - a)), is = m[ch] * (1.f / 32767), x = (x0[ch] + (x1[ch] - x0[ch]) * f) * level;
            const uint32_t h = hash2(uint32_t(2 * at + ch), salt);
            const float old_ = kind == TW_REC ? 0 : is, in = kind == TW_REC ? x : old_;
            if (q.was > 1e8f) for (int j = 0; j < layers; ++j) q.ref[j] = q.out[j] = in;
            q.was = in;
            // lined up for the right bias: what goes in is what comes out of these four, there
            float e = in;
            for (int j = 0; j < layers; ++j) e -= SHARE[j] * refP[j] * q.ref[j];
            e /= refSum;
            float y = 0, load = 0;
            const float fine = unit(mix32(h ^ 71)) - .5f;
            q.coarse += (fine - q.coarse) * .15f;
            for (int j = 0; j < layers; ++j) {
                q.ref[j] = refP[j] * q.ref[j] + refA[j] * e;
                if (kind == TW_REC) {
                    const float M = C.at(hs[j] * e + D[j], B[j]);
                    load += SHARE[j] * std::fabs(M);
                    q.out[j] = p[j] * q.out[j] + (1 - p[j]) * (M - rest[j]) * C.level;
                } else { q.out[j] = refP[j] * q.out[j] + refA[j] * e * rest[j]; load += SHARE[j] * (1 - rest[j]); }
                y += SHARE[j] * q.out[j];
            }
            const float grain = fine + 2.5f * q.coarse;
            float v;
            if (kind == TW_REC) {
                y += grain * C.level * .010f * load * (1 + 3 * still); // (clumps: more of them the more it is magnetised, and the fewer the bias has shaken)
                v = ceiling(is * keep + x + (y - x) * awake);
            } else { const float clean_ = is * (1 - level); y += grain * .030f * s.dc * load; v = clean_ + (y - clean_) * awake; }
            m[ch] = q16(v, h);
            if (ch == 0 && kind == TW_REC && level > .01f) bed.slant(at, s.tilt);
        }
        for (float& z : q.out) if (std::fabs(z) < 1e-15f) z = 0;
        for (float& z : q.ref) if (std::fabs(z) < 1e-15f) z = 0;
    }
}

} // namespace s88
