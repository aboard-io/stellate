// TONEWHEEL (docs/WIND.md 13): an electric organ of the tonewheel sort through a rotary speaker, simulated. Ninety-one
// steel wheels turn on one shaft, their teeth past pickups, so every note takes its nine drawbars' pitches from the same
// wheels, geared a hair off equal temperament, their phases never set by the key: two notes that share a wheel share its
// phase, here read from the song's own clock. The highest pitches fold back an octave where the wheels run out. A key
// closes nine contacts a few thousandths of a second apart, wherever each wave happens to be: the click. Percussion on
// the second or third harmonic; the scanner's vibrato and chorus; a valve's push; then the speaker: over 800 Hz a horn,
// under it a drum, both turning. Each comes toward the listener and goes (its pitch bent by its own motion, its level and
// brightness by where it points), the horn's back wall answering half a turn late. The speaker is worked out a voice at
// a time but turns on the same clock, so a chord is one speaker's, not one each. The key's velocity does little.
#include "Bore.h"
#include "Kinds.h"
#include "Model.h"
#include <algorithm>

namespace s88 {
namespace kind {
namespace {
using namespace wind;
// the gears: a wheel's turns for the shaft's 20 a second, C to B
const double GEAR[12] = { 85. / 104, 71. / 82, 67. / 73, 105. / 108, 103. / 100, 84. / 77, 74. / 64, 98. / 80, 96. / 74, 88. / 64, 67. / 46, 108. / 70 };
// wheel 1 is the C of 32.7 Hz; two teeth, doubling an octave; the top seven have 192
double wheelHz(int n) { const int i = n - 1; return i >= 84 ? 20 * 192 * GEAR[i - 84 + 5] : 20 * double(2 << (i / 12)) * GEAR[i % 12]; }
const int BARS[9] = { -12, 7, 0, 12, 19, 24, 28, 31, 36 }; // 16', 5 1/3', 8', 4', 2 2/3', 2', 1 3/5', 1 1/3', 1'
// registrations, the drawbars 0 to 8: a ballad's, jazz, a shout, gospel, all out
const float SETS[5][9] = { { 0, 0, 8, 4, 0, 0, 0, 0, 0 }, { 8, 8, 8, 0, 0, 0, 0, 0, 0 }, { 8, 8, 8, 6, 4, 3, 2, 2, 2 }, { 8, 6, 8, 8, 5, 6, 4, 5, 6 }, { 8, 8, 8, 8, 8, 8, 8, 8, 8 } };
const Line SCAN { 0, 255 }, HORN { 256, 511 }, DRUM { 768, 511 };

struct Wheels {
    float ph[9], inc[9], g[9], gT[9], kOn[9], wait[9];
    float perc, percK, percG, percPh, percInc, drive, bias, comp, out;
    float chor, vibD, vibPh, vibInc, hornPh, hornInc, hornT, drumPh, drumInc, drumT, kHorn, kDrum, turn, turnTarget, turnStep;
    float lpK, tr, trK, dcX, dcY, sr, kill, lpz;
    Biquad xl, xh, cab, low;
    int w;
    bool held;
    double startClock;
    Rng rng;
};
static_assert(sizeof(Wheels) <= stateBytes, "the tonewheels' state fits an operator's");
inline float wrap(double x) { const double i = double((long long)x); return float(x - i < 0 ? x - i + 1 : x - i); }

void control(Mem m, const Ctl& c, bool first) {
    auto& S = state<Wheels>(m);
    const Op& o = *c.op;
    const double sr = c.sr, clock = double(c.now) / sr;
    S.sr = float(sr);
    const auto rate = [sr](double secs) { return float(1 - s88m::exp(-1 / (secs * sr))); };
    int key = c.note; while (key < 36) key += 12; while (key > 96) key -= 12; // (the manual: five octaves)
    const double bend = c.hz / (440 * s88m::pow(2.0, (c.note - 69) / 12.0)); // (the wheel's own pitch, moved as the note is)
    const float reg = clip(c.pos, 0, 1) * 4; const int r0 = std::min(3, int(reg)); const float rf = reg - float(r0);
    for (int i = 0; i < 9; ++i) {
        int n = key - 23 + BARS[i]; // (MIDI 36's 8' is wheel 13)
        while (n > 91) n -= 12; while (n < 13 && BARS[i] < 0) n += 12; while (n < 1) n += 12;
        const double f = wheelHz(n) * bend;
        S.inc[i] = f < sr * .45 ? float(f / sr) : 0;
        const float bar = SETS[r0][i] + (SETS[r0 + 1][i] - SETS[r0][i]) * rf;
        // (3 dB a step; the wheels' own levels fall toward the top, as their filters are set)
        S.gT[i] = bar < .05f || f >= sr * .45 ? 0 : float(s88m::pow(2.0, (double(bar) - 8) / 2)) * float(1 / (1 + f / 7000));
        if (first) {
            S.ph[i] = wrap(clock * wheelHz(n));
            S.wait[i] = S.rng.uni() * float(.0045 * sr);
            { const double clean = double(1 - clip(o.damp / 100, 0, 1)); S.kOn[i] = rate(.00004 + .004 * clean * clean * clean * clean); } // CLICK: from a soft start (4 ms) to bare contacts
        }
    }
    if (first) {
        const int h = o.cons >= 50 ? 4 : 3; // HARMONIC: the second (4') or the third (2 2/3')
        S.percPh = S.ph[h]; S.percInc = S.inc[h]; S.perc = 1;
        S.percK = float(s88m::exp(-1 / ((o.cons >= 25 && o.cons < 75 ? .28 : .10) * sr)));
    }
    S.percG = clip(c.posY, 0, 1) * 1.3f;
    const float dr = clip(o.snap / 100, 0, 1);
    S.drive = .5f + 3.5f * dr * dr; S.comp = 1 / (.35f + .65f * S.drive) ; S.bias = .12f + .12f * dr;
    S.chor = clip(o.breath / 100, 0, 1); S.vibD = float(.00038 * sr) * std::min(1.f, S.chor * 2); S.vibInc = float(6.9 / sr);
    if (first) S.vibPh = wrap(clock * 6.9);
    // ROTARY: braked at the bottom, slow, to fast at the top; the horn takes up a new speed in a second, the drum in four
    const float z = clip(c.posZ, 0, 1);
    const double h = z < .06f ? 0 : .8 * s88m::pow(8.4, std::max(0., (double(z) - .3) / .7));
    const double d = h * .86;
    S.hornT = float(h / sr); S.drumT = float(d / sr); S.kHorn = rate(.45); S.kDrum = rate(1.8);
    S.turnTarget = z < .02f ? 0 : 1;
    // The first block also has the modulation routes (including chased
    // CC1). Settle once before sounding, then let the motors accelerate.
    if (first) S.startClock = c.rotor.frame ? double(c.rotor.frame) / sr : clock;
    if (first || S.startClock >= 0) {
        S.hornPh = wrap(S.startClock * h + .1);
        S.drumPh = wrap(1 - wrap(S.startClock * d));
        S.hornInc = S.hornT; S.drumInc = S.drumT; S.turn = S.turnTarget;
        if (!first || !c.running) S.startClock = -1;
    }
    S.turnStep = float(1 / (.010 * sr));
    S.held = c.held;
    S.kill = rate(.0012); S.trK = rate(.003);
    S.xl.lowpass(800, .7071, sr);
    { const double wv = 2 * PI * 800 / sr, cw = s88m::cos(wv), a = s88m::sin(wv) / 1.4142; S.xh.set((1 + cw) / 2, -(1 + cw), (1 + cw) / 2, 1 + a, -2 * cw, 1 - a); }
    S.cab.lowpass(5200, .6, sr); S.low.lowpass(3000, .5, sr);
    S.lpK = rate(1 / (2 * PI * 2600));
    S.out = 1.f * (.88f + .12f * clip(c.vel, 0, 1));
}
void start(Mem m, const Ctl& c) { state<Wheels>(m).rng.s = c.seed | 1; control(m, c, true); }
void block(Mem m, const Ctl& c) { control(m, c, false); }
inline float valve(float x) { return x / std::sqrt(1 + x * x); }

float tick(Mem m, float pm) {
    auto& S = state<Wheels>(m);
    float* b = m.buf;
    // ---- the wheels, each through its contact
    float x = 0;
    for (int i = 0; i < 9; ++i) {
        S.ph[i] += S.inc[i]; if (S.ph[i] >= 1) S.ph[i] -= 1;
        if (S.wait[i] > 0) { S.wait[i] -= 1; continue; }
        const float to = S.held ? S.gT[i] : 0;
        S.g[i] = snap0(S.g[i] + (to - S.g[i]) * (S.held ? S.kOn[i] : S.kill));
        if (S.g[i] < 1e-6f) continue;
        const float s = s88m::sin(2 * float(PI) * (S.ph[i] + pm * .05f));
        x += S.g[i] * (s + .012f * s * s);
    }
    if (S.perc > 1e-4f) {
        S.percPh += S.percInc; if (S.percPh >= 1) S.percPh -= 1;
        S.tr += ((S.held ? 1.f : 0.f) - S.tr) * S.trK;
        x += S.perc * S.percG * S.tr * s88m::sin(2 * float(PI) * S.percPh);
        S.perc *= S.percK;
    }
    x *= .5f;
    // ---- the scanner: a line of a thousandth of a second read to and fro (CHORUS: with the straight tone)
    wr(b, SCAN, S.w, x);
    if (S.chor > .01f) {
        S.vibPh += S.vibInc; if (S.vibPh >= 1) S.vibPh -= 1;
        const float tri = S.vibPh < .5f ? 4 * S.vibPh - 1 : 3 - 4 * S.vibPh;
        const float v = lagrange(b, SCAN, S.w, double(3 + S.vibD * (1 + tri)));
        x = S.chor > .5f ? .7f * (x + v) : v;
    }
    // ---- the amplifier's valves
    const float d = x * S.drive + S.bias;
    x = (valve(d) - valve(S.bias)) * S.comp;
    x = S.cab.run(x);
    // ---- the speaker: the horn over 800 Hz, the drum under it
    const float hi = S.xh.run(x), lo = S.low.run(S.xl.run(x));
    S.hornInc = snap0(S.hornInc + (S.hornT - S.hornInc) * S.kHorn);
    S.drumInc = snap0(S.drumInc + (S.drumT - S.drumInc) * S.kDrum);
    S.hornPh += S.hornInc; if (S.hornPh >= 1) S.hornPh -= 1;
    S.drumPh -= S.drumInc; if (S.drumPh < 0) S.drumPh += 1;
    wr(b, HORN, S.w, hi); wr(b, DRUM, S.w, lo);
    float o;
    // Crossfade the direct and delayed paths only while crossing the brake.
    if (S.turn != S.turnTarget)
        S.turn += std::clamp(S.turnTarget - S.turn, -S.turnStep, S.turnStep);
    if (S.turn > 0) {
        const float ch = s88m::cos(2 * float(PI) * S.hornPh), cd = s88m::cos(2 * float(PI) * S.drumPh), sh = s88m::sin(2 * float(PI) * S.hornPh);
        const float R = S.sr * (.19f / 345), D = S.sr * (.16f / 345);
        const float near = lagrange(b, HORN, S.w, double(4 + R * (1 - ch)));               // (toward the listener: the nearest)
        const float wall = lagrange(b, HORN, S.w, double(4 + R * (3.6f + ch + .5f * sh)));  // (its back, off the cabinet)
        const float a = .5f + .5f * ch;
        S.lpz = snap0(S.lpz + (near - S.lpz) * S.lpK);                                                    // (away: duller)
        const float front = S.lpz + (near - S.lpz) * (.25f + .75f * a);
        o = front * (.34f + .66f * a) + .30f * wall * (1 - .6f * a);
        o = 1.25f * o + lagrange(b, DRUM, S.w, double(4 + D * (1 - cd))) * (.72f + .28f * cd);
        if (S.turn < 1) o = (hi + lo) * (1 - S.turn) + o * S.turn;
    } else o = hi + lo;
    S.w = (S.w + 1) & 4095;
    const float dc = o - S.dcX + .9985f * S.dcY;
    S.dcX = o; S.dcY = snap0(dc);
    return dc * S.out;
}
} // namespace
const Model TONEWHEEL = { "TONEWHEEL", start, block, tick };
} // namespace kind
} // namespace s88
