// PHYS: SECTIONS OF STRINGS (docs/BOWED-STRINGS.md, "Sections"). Up to eight players on a note, each with a start, a tuning,
// a vibrato, a bow and an instrument of their own, for about what one string of Bowed.cpp costs. What makes that cheap is
// that a settled bow leaves one corner running round the string, so the bridge is pushed by a saw's wave with the corner
// rounded off: a player here is that wave and the bow's noise, not the string that made it. The section's radiation is the
// single instrument's (Radiation.h) and its wood is Wood.h's, as for the strings of Bowed.cpp.
//
// VIOLINS, VIOLAS, CELLOS, BASSES are bowed; TREMOLO turns each bow round on its own, several times a second (about ten strokes a
// second in the middle of its range).
// The four PIZZICATO ones are plucked: four players at most, each a string of modes let go by a finger.
#include "BridgeMute.h"
#include "Kinds.h"
#include "Maths.h"
#include "Model.h"
#include "Radiation.h"
#include "Touch.h"

namespace s88 {
namespace kind {
namespace {

constexpr double TAU = 6.283185307179586;
constexpr int PLAYERS = 8;

// Each section's build. `size` scales an instrument's own colour from the violin's; `corner` is how many harmonics the
// corner of the wave keeps at middle C, halved every `fall` keys; `rock` is the vibrato in cents. The last four are the keys
// where a section comes in and goes out when the four share the keyboard.
struct Build { float size, corner, fall, rock, level; int fromLow, fromHigh, toLow, toHigh; };
constexpr Build builds[4] = {
    { 1.f, 28.f, 30.f, 15.f, 1.3f, 57, 65, 200, 201 },
    { .8f, 28.f, 24.f, 14.f, .8f, 52, 58, 67, 74 },
    { .5f, 25.f, 24.f, 12.f, 1.5f, 33, 40, 56, 63 },
    { .34f, 20.f, 24.f, 7.f, 1.1f, -2, -1, 40, 47 },
};
// How much of a key a section takes when the four share the keyboard (SCORE): its own compass, and where two meet both play,
// their powers adding up to one.
float shareOf(const Build& b, int key) {
    const float up = clip(float(key - b.fromLow) / float(b.fromHigh - b.fromLow), 0, 1);
    const float down = clip(float(b.toHigh - key) / float(b.toHigh - b.toLow), 0, 1);
    return std::sqrt(up * down);
}
// a number for player i that never changes: where they sit and what they play is theirs, whatever the note
float trait(int section, int i, uint32_t what) {
    Rng r { (uint32_t(section * 8 + i) * 0x9E3779B9u ^ what * 0x85EBCA6Bu) | 1u };
    r.next(); r.next();
    return r.bi();
}
bool ownPart(const Ctl& c) { return c.op->cons < 50; }
int playersOf(const Ctl& c, int most) { return std::clamp(1 + int(c.posZ * 7.99f), 1, most); }
// the players spread about the note, not to one side of it: each hears the others
void centre(float* cents, int n) {
    float sum = 0;
    for (int i = 0; i < n; ++i) sum += cents[i];
    for (int i = 0; i < n; ++i) cents[i] -= sum / float(n);
}
// left and right in turn from the middle out, so that any number of them sits evenly
float seat(int i) { return (i & 1 ? 1.f : -1.f) * (.18f + .1f * float(i)); }

// How far a sum of n equal waves is from the level n players have together, in either direction: 0 is right.
float uneven(double x, double y, float n) { return std::abs(float(s88m::log((x * x + y * y) / double(n) + 1e-3))); }

struct Bowed {
    float ph[PLAYERS], inc[PLAYERS], per[PLAYERS];       // the wave: where the corner is
    float bow[PLAYERS], to[PLAYERS], rate[PLAYERS];      // the bow's speed, up or down: the wave's height and sign
    float weight[PLAYERS], press[PLAYERS];               // its weight, which the noise follows: it stays on as the bow turns
    float a1[PLAYERS], a2[PLAYERS], a3[PLAYERS], colour[PLAYERS], i1[PLAYERS], i2[PLAYERS]; // the player's own instrument
    float mid[PLAYERS], side[PLAYERS], was[PLAYERS];
    uint32_t dice[PLAYERS];
    // what the hands do, a control block at a time
    float cents[PLAYERS], late[PLAYERS], stop[PLAYERS], rise[PLAYERS], wobble[PLAYERS], vib[PLAYERS], ratio[PLAYERS];
    float stroke[PLAYERS], beat[PLAYERS], hold[PLAYERS]; // TREMOLO: how far through a stroke, how long it is, how strong
    float way[PLAYERS], last[PLAYERS];
    // THE TOUCH (Touch.h). A player's own on this note, as thrown: when his vibrato comes, how wide, how quick; when his bow turned
    // last and which turn that was; and the half cycle his wave moves on by when the bow next stands still
    float waits[PLAYERS], rocks[PLAYERS], quicker[PLAYERS], began[PLAYERS], falls[PLAYERS];
    int turns[PLAYERS];
    uint32_t own;
    Rng rng;
    int n, section, turn;
    float age, off, gain, hiss, grit, open, bite, pole, lock, m1, m2, s1, s2, share;
    bool let;
    strings::BridgeMute muteM, muteS;
    radiation::RadiatorOf<radiation::BANDS> radM, radS;
};
static_assert(sizeof(Bowed) <= size_t(memLen) * sizeof(float));
// Player i's throw for his nth turn, 0..1: by the note's own dice and nothing counted in blocks, so it is the same at any block or rate
float turnOf(const Bowed& s, int i, int n, uint32_t what) {
    uint32_t x = (s.own + uint32_t(i) * 7919u) ^ (uint32_t(n) * 8 + what) * 0x9E3779B9u;
    x ^= x >> 16; x *= 0x7FEB352Du; x ^= x >> 15; x *= 0x846CA68Bu; x ^= x >> 16;
    return float(x >> 8) / float(1 << 24);
}
inline Bowed& bowed(Mem m) { return *static_cast<Bowed*>(static_cast<void*>(m.buf)); }

void bowSet(Mem m, const Ctl& c) {
    const double pitch = safeHz(c.hz);
    Bowed& s = bowed(m);
    if (s.share <= 0) return;
    const Build& b = builds[s.section];
    const float dt = float(c.n / c.sr), touch = c.vel, lean = c.pos, apart = clip(c.op->detune / 12, 0, 4);
    s.age += dt;
    if (!c.held && !s.let) { s.let = true; s.off = s.age; }
    if (c.held) s.let = false;
    // The corner's sharpness: more harmonics from a harder bow, nearer the bridge, and on a lower string.
    const float keep = b.corner * float(s88m::exp2((60 - c.note) / double(b.fall) + 1.6 * (touch - .63) + 1.6 * (lean - .5) + 1.4 * (.4 - c.posY)));
    s.pole = float(s88m::exp(-TAU * std::min(pitch * std::max(1.5f, keep), .42 * c.sr) / c.sr));
    const float weight = .5f + lean;
    s.lock = clip(float(c.note - 34) / 20, .1f, .97f);
    s.hiss = weight * .05f;
    s.grit = weight * .35f;
    s.open = 6; // (the corner is under the bow for a sixth of the cycle, about)
    const float shake = clip(c.op->damp / 50, 0, 2) * b.rock, tremolo = clip(c.op->snap / 50 - 1, 0, 1);
    const float base = float(pitch / c.sr), loose = std::min(1.5f, c.loose);
    const bool touched = c.loose > 0;
    // A held note is longer than a bow: each desk turns when its own bow is out, and swells in its own time (Touch.h). Tremolo has
    // its own bows, a stroke of them a tenth as long
    const auto bowLasts = [&](int i, int n) { return tremolo > 0 ? float((1 / (5.8 + 8.8 * double(tremolo))) * (1 + .16 * (2 * double(turnOf(s, i, n, 0)) - 1))) : 1.5f + 1.1f * turnOf(s, i, n, 0); };
    for (int i = 0; i < s.n; ++i) {
        const float t = s.age - s.late[i];
        const bool on = t >= 0 && !(s.let && s.age - s.off >= s.stop[i]);
        float speed = 1, scratch = .08f + s.bite;
        // A bow that turns: each stroke its own length and strength, and no two players together. The sign is the wave's.
        if (!touched) s.turns[i] = -1;
        else if (on) {
            if (s.turns[i] < 0 || (tremolo > 0) != (s.beat[i] < .4f)) { s.turns[i] = std::max(0, s.turns[i]); s.beat[i] = bowLasts(i, s.turns[i]); s.began[i] = std::max(0.f, t) - s.beat[i] * (tremolo > 0 ? 1.f : .5f) * turnOf(s, i, s.turns[i], 1); } // (part of the way along it)
            for (int most = 0; t - s.began[i] >= s.beat[i]; ++most) {
                if (most > 8) { s.began[i] = t; break; }
                s.began[i] += s.beat[i]; ++s.turns[i]; s.way[i] = -s.way[i];
                s.beat[i] = bowLasts(i, s.turns[i]); s.hold[i] = 1 + .22f * (2 * turnOf(s, i, s.turns[i], 2) - 1);
                if (turnOf(s, i, s.turns[i], 3) < s.lock) s.falls[i] = .5f;
            }
            s.stroke[i] = clip((t - s.began[i]) / s.beat[i], 0, 1);
        }
        if (tremolo > 0 && on) {
            if (!touched) s.stroke[i] += dt / s.beat[i];
            if (s.stroke[i] >= 1) {
                s.stroke[i] -= 1; s.way[i] = -s.way[i];
                s.beat[i] = float((1 / (5.8 + 8.8 * double(tremolo))) * (1 + .16 * s.rng.bi()));
                s.hold[i] = 1 + .22f * s.rng.bi();
            }
            const float x = s.stroke[i];
            speed = s.hold[i] * (s.way[i] > 0 ? 1.08f : .92f) * std::min(1.f, .35f + 3.2f * x) * (1 - .45f * x * x);
            scratch = .12f + 2.2f * std::max(0.f, 1 - 6 * x); // (the hairs drag as they turn)
        }
        const bool turns = touched && tremolo <= 0 && on;
        if (turns) {
            const float edge = std::min(s.turns[i] > 0 ? s.stroke[i] : 1.f, 1 - s.stroke[i]) * s.beat[i]; // (seconds to the nearest turn)
            const float dip = clip(1 - edge / .07f, 0, 1), deep = std::min(1.f, c.loose) * .75f;
            speed = float(s88m::exp(.115 * double(c.loose) * 1.9 * double(bow::restless(s.own + uint32_t(i) * 7919u, .9 * s.age + i)))) * c.air * (1 - deep * dip * dip);
            scratch += .6f * dip;
        }
        // As the bow turns the string rings on, and mostly the new stroke falls in with it: the wave turned over and moved half
        // a period on, which leaves the note itself unbroken. Without this a tremolo's fundamental splits in two,
        // as it does in recordings of a double bass below its middle: long heavy strings fall in less often.
        // (with a player, to the sample: bowTick)
        if (tremolo > 0 && !touched && s.bow[i] * s.last[i] < 0 && s.rng.uni() < s.lock) s.ph[i] += s.ph[i] < .5f ? .5f : -.5f;
        s.last[i] = s.bow[i];
        s.to[i] = on ? s.way[i] * speed : 0.f;
        s.press[i] = on ? scratch * c.grip : 0.f;
        const float rise = tremolo > 0 || (turns && t > .15f) ?
            std::min(.012f, s.rise[i]) : s.rise[i] * (1 - .6f * c.brisk);
        // Release the desks a little sooner under the next step, retaining
        // their individual stop times and the full decay at phrase ends.
        const float tail = .065f + .009f * float(s.section) + .02f * trait(s.section, i, 7);
        const float ring = c.nextString ? tail * (1 - .42f * clip(2 * c.player, 0, 1)) : tail;
        s.rate[i] = dt > 0 ? float(1 / (std::max(.0025f, on ? rise : ring) * c.sr)) : 0.f;
        // The hands, two players a block: a slow drift, a trembling, and the finger's rocking once the note is settled.
        if (c.n == 0 || ((i ^ s.turn) & 3) == 0) {
            const float settle = 1 + 1.2f * float(s88m::exp(-std::max(0.f, t) / .1f));
            const float rock = .68f * shake * (c.loose > 0 ? clip((t - .23f - loose * s.waits[i]) * 2.2f, 0, 1) * (1 + loose * s.rocks[i]) : clip((t - .23f) * 3, 0, 1));
            const float at = t * s.vib[i] * (touched ? 1 + loose * s.quicker[i] : 1) + s.wobble[i];
            const float drift = 2.5f * bow::restless((touched ? s.own : c.seed) + uint32_t(i) * 7919u, 1.1 * s.age + i) + 1.2f * (touched ? bow::restless(s.own ^ (uint32_t(i) * 104729u + 0x5bd1u), 60. * s.age) : s.rng.bi());
            const float cents = apart * (s.cents[i] * settle + drift) + rock * float(s88m::sin(TAU * at));
            s.ratio[i] = 1 + cents * .00057762f + cents * cents * 1.6682e-7f;
        }
        s.inc[i] = std::clamp(base * s.ratio[i], 1e-6f, .45f);
        s.per[i] = 1 / s.inc[i];
    }
    ++s.turn;
    if (c.n > 0) s.bite = snap0(s.bite * float(s88m::exp(-dt / .045)));
}
void bowStart(Mem m, const Ctl& c) {
    const double pitch = safeHz(c.hz);
    Bowed& s = bowed(m);
    s.section = (c.wave - PHYS_SECTIONS) & 3;
    s.share = ownPart(c) ? shareOf(builds[s.section], c.note) : 1.f;
    if (s.share <= 0) return;
    s.own = c.loose > 0 ? c.dice : c.gesture();
    s.rng.s = (c.loose > 0 ? s.own : c.seed) * 2654435761u | 1u;
    s.n = playersOf(c, PLAYERS);
    const Build& b = builds[s.section];
    const float apart = clip(c.op->detune / 12, 0, 4), quick = 1.35f - .8f * c.vel;
    s.radM.set(radiation::BOWED_RAD[s.section], c.sr);
    s.radS.set(radiation::BOWED_RAD[s.section], c.sr);
    s.muteM.set(c.muted, s.section, c.sr, true);
    s.muteS.set(c.muted, s.section, c.sr, true);
    s.gain = b.level * s.share / std::sqrt(float(s.n));
    s.bite = 1.2f * c.vel;
    const int first = int(s.rng.uni() * float(s.n)); // (somebody is always on time, so the section answers the key)
    for (int i = 0; i < s.n; ++i) {
        s.ph[i] = s.rng.uni();
        s.cents[i] = 4.5f * trait(s.section, i, 1) + 2.f * s.rng.bi();
        s.late[i] = i == first ? 0.f : apart * .034f * s.rng.uni() * quick;
        s.stop[i] = apart * .045f * s.rng.uni();
        s.rise[i] = .034f * quick * (1 + .5f * s.rng.bi());
        s.wobble[i] = s.rng.uni();
        s.vib[i] = 5.4f + .55f * trait(s.section, i, 3);
        s.way[i] = s.rng.uni() < .7f ? 1.f : -1.f; // (most of them bow alike)
        s.beat[i] = .09f; s.stroke[i] = s.rng.uni(); s.hold[i] = 1;
        s.dice[i] = s.rng.next();
        s.mid[i] = 1 + .12f * trait(s.section, i, 4);
        s.side[i] = .8f * seat(i);
        // One broad peak or dip each, where a violin's plates differ most from the next violin's.
        const double hz = 1500. * b.size * s88m::exp2(1.1 * double(trait(s.section, i, 5)));
        const double g = s88m::tan(TAU / 2 * std::min(hz / c.sr, .4)), k = 1 / 1.8;
        s.a1[i] = float(1 / (1 + g * (g + k))); s.a2[i] = float(g * s.a1[i]); s.a3[i] = float(g * s.a2[i]);
        s.colour[i] = float(k * (trait(s.section, i, 6) > 0 ? .9 : -.55));
        s.ratio[i] = 1;
    }
    // the desks: each its own moment, its own weight on the string, its own hand (Touch.h). Thrown for every note, though there is no
    // player on it yet: PLAYER may be turned up under it
    touch::Dice d(s.own);
    for (int i = 0; i < s.n; ++i) { s.waits[i] = .45f * d.uni(); s.rocks[i] = .45f * d.bi(); s.quicker[i] = .07f * d.bi(); s.turns[i] = -1; }
    if (c.loose > 0) {
        const float k = std::min(1.5f, c.loose);
        for (int i = 0; i < s.n; ++i) {
            s.late[i] = i == first ? 0.f : apart * .024f * d.uni() * quick;
            s.rise[i] *= float(s88m::exp2(double(k) * (.3 * d.throw_() - .4 * double(c.vel))));
            s.stop[i] = apart * (.017f + .012f * trait(s.section, i, 8) + .009f * d.bi());
            s.way[i] = (d.uni() < .85f ? 1.f : -1.f) * (c.wet > 0 ? -1.f : 1.f);
        }
        s.bite *= (c.wet > 0 ? 1.f : s.section < 2 ? 1.2f : 1.7f) * // (low strings are dug into)
            float(s88m::exp2(double(k) * .3 * d.throw_()));
    }
    centre(s.cents, s.n);
    // Players a few cents apart drift slowly against each other. Left to chance, some notes would be 12 dB softer than others:
    // so of twelve throws of their phases, the one whose first two harmonics keep the most even level over half a second.
    constexpr int THROWS = 12, TIMES = 4;
    constexpr double times[TIMES] = { .04, .12, .24, .48 };
    double turnX[PLAYERS][TIMES], turnY[PLAYERS][TIMES];
    for (int i = 0; i < s.n; ++i)
        for (int t = 0; t < TIMES; ++t) { // (how far each has moved against the note by then: bowSet's `settle`, summed)
            const double along = times[t] + .12 * (1 - s88m::exp(-times[t] / .1));
            const double by = TAU * pitch * double(apart * s.cents[i]) * .00057762 * along;
            turnX[i][t] = s88m::cos(by); turnY[i][t] = s88m::sin(by);
        }
    float best = 1e9f, thrown[PLAYERS];
    for (int k = 0; s.n > 1 && k < THROWS; ++k) {
        double x1[TIMES] = {}, y1[TIMES] = {}, x2[TIMES] = {}, y2[TIMES] = {};
        for (int i = 0; i < s.n; ++i) {
            thrown[i] = s.rng.uni();
            const double x = s88m::cos(TAU * double(thrown[i])), y = s88m::sin(TAU * double(thrown[i])), way = double(s.way[i]);
            for (int t = 0; t < TIMES; ++t) {
                const double a = x * turnX[i][t] - y * turnY[i][t], quad = x * turnY[i][t] + y * turnX[i][t];
                x1[t] += way * a; y1[t] += way * quad;
                x2[t] += way * (a * a - quad * quad); y2[t] += way * 2 * a * quad;
            }
        }
        float is = 0;
        for (int t = 0; t < TIMES; ++t) {
            const float one = uneven(x1[t], y1[t], float(s.n)), two = uneven(x2[t], y2[t], float(s.n));
            is += one * one + .3f * two * two;
        }
        if (is < best) { best = is; std::copy(thrown, thrown + s.n, s.ph); }
    }
    bowSet(m, c);
}
float bowTick(Mem m, float pm) {
    Bowed& s = bowed(m);
    if (s.share <= 0) return 0;
    float M[PLAYERS], S[PLAYERS];
    for (int i = 0; i < PLAYERS; ++i) {
        s.dice[i] = s.dice[i] * 1664525u + 1013904223u;
        const float n = float(int32_t(s.dice[i])) * (1 / 2147483648.f), hair = .5f * (n + s.was[i]);
        s.was[i] = n;
        float p = s.ph[i] + s.inc[i];
        p -= p >= 1 ? 1.f : 0.f;
        s.ph[i] = p;
        // the saw's corner spread over two samples (polyBLEP), then rounded below as the string's losses round it
        const float a = p * s.per[i], b = (p - 1) * s.per[i];
        const float w = 2 * p - 1 - (a < 1 ? a * (2 - a) - 1 : 0.f) - (b > -1 ? b * (b + 2) + 1 : 0.f);
        const float slip = 1 - p * s.open, under = slip > 0 ? slip * slip : 0.f;
        const float was = s.bow[i], now = was + (s.to[i] - was) * s.rate[i];
        s.bow[i] = snap0(now);
        const float falls = was * now <= 0 ? s.falls[i] : 0.f; // (the bow stands still: here the wave may move and nothing is heard of it)
        s.ph[i] = p + falls;
        s.falls[i] -= falls;
        s.weight[i] = snap0(s.weight[i] + (s.press[i] - s.weight[i]) * (s.press[i] > 0 ? s.rate[i] : .01f));
        const float x = s.bow[i] * w + s.weight[i] * hair * (s.hiss + s.grit * under);
        const float v3 = x - s.i2[i], v1 = s.a1[i] * s.i1[i] + s.a2[i] * v3, v2 = s.i2[i] + s.a2[i] * s.i1[i] + s.a3[i] * v3;
        s.i1[i] = snap0(2 * v1 - s.i1[i]);
        s.i2[i] = snap0(2 * v2 - s.i2[i]);
        const float y = x + s.colour[i] * v1;
        M[i] = y * s.mid[i];
        S[i] = y * s.side[i];
    }
    const float mid = s.gain * (M[0] + M[1] + M[2] + M[3] + M[4] + M[5] + M[6] + M[7]) + .05f * finiteSample(pm);
    const float side = s.gain * (S[0] + S[1] + S[2] + S[3] + S[4] + S[5] + S[6] + S[7]);
    s.m1 = snap0(s.m1 + (1 - s.pole) * (mid - s.m1));
    s.m2 = snap0(s.m2 + (1 - s.pole) * (s.m1 - s.m2));
    s.s1 = snap0(s.s1 + (1 - s.pole) * (side - s.s1));
    s.s2 = snap0(s.s2 + (1 - s.pole) * (s.s1 - s.s2));
    if (m.side) *m.side = s.radS.run(s.muteS.run(s.s2));
    return s.radM.run(s.muteM.run(s.m2));
}

// ---- plucked: every player a string of modes, let go by the flesh of a finger
constexpr int STRINGS = 4, MODES = 24, LANES = 8;
// `flesh` is the harmonics a finger's softness leaves. `ring` is the seconds a low mode takes to die away (60 dB) at key `at`, halved every `half` keys; a mode at `dull` hertz
// dies twice as fast. Measured on Iowa's plucked runs, 1418 notes (docs/BOWED-STRINGS.md).
struct Gut { float ring, at, half, dull; int most; float level, flesh; };
constexpr Gut guts[4] = {
    { 1.2f, 60, 18, 1000, 4, 1.f, 6.5f }, { 1.15f, 54, 15, 900, 4, 1.f, 4.4f }, { 1.8f, 45, 20, 800, 4, 1.5f, 3.9f }, { 2.f, 40, 26, 2000, 3, 1.1f, 4.f },
};
struct Plucked {
    float re[STRINGS * MODES], im[STRINGS * MODES], cr[STRINGS * MODES], ci[STRINGS * MODES], gl[STRINGS * MODES], gr[STRINGS * MODES];
    float dec[STRINGS][MODES], cents[STRINGS], late[STRINGS], strong[STRINGS], place[STRINGS], knock[STRINGS];
    double tuned[STRINGS];
    Rng rng;
    int n, section, turn, live;
    float age, share, gain, nc, thump, lp, kd;
    bool gone[STRINGS], let;
    strings::BridgeMute muteM, muteS;
    radiation::RadiatorOf<radiation::BANDS> radM, radS;
};
static_assert(sizeof(Plucked) <= size_t(memLen) * sizeof(float));
inline Plucked& plucked(Mem m) { return *static_cast<Plucked*>(static_cast<void*>(m.buf)); }

constexpr double STIFF = 6e-5; // (a gut or wound string's partials are a little wide)
void pitchOf(Plucked& s, int i, double hz, double sr) {
    s.tuned[i] = hz;
    const double w0 = TAU * hz * s88m::exp2(double(s.cents[i]) / 1200) / sr;
    for (int k = 0; k < MODES; ++k) {
        const int at = i * MODES + k;
        const double w = w0 * (k + 1) * std::sqrt(1 + STIFF * (k + 1) * (k + 1));
        const float r = w < 2.8 ? s.dec[i][k] : 0.f; // (over the top of the band: not there)
        s.cr[at] = r * float(s88m::cos(w));
        s.ci[at] = r * float(s88m::sin(w));
    }
}
// How fast each mode dies: the string's own losses, DAMP, and the finger lifted when the key comes up.
void lossOf(Plucked& s, int i, const Ctl& c) {
    const double pitch = safeHz(c.hz);
    const Gut& g = guts[s.section];
    const double low = double(g.ring) * s88m::exp2((double(g.at) - c.note) / double(g.half)) * s88m::exp2((50 - double(c.op->damp)) / 25);
    for (int k = 0; k < MODES; ++k) {
        double t60 = low / (1 + pitch * (k + 1) / double(g.dull)) + .03;
        if (s.let) t60 = std::min(t60, c.stays ? 1.27 : .22);
        s.dec[i][k] = float(s88m::exp(-6.9078 / (t60 * c.sr)));
    }
}
void pluckSet(Mem m, const Ctl& c) {
    const double pitch = safeHz(c.hz);
    Plucked& s = plucked(m);
    if (s.share <= 0 || s.live == 0) return;
    const float dt = float(c.n / c.sr);
    s.age += dt;
    if (!c.held && !s.let) { s.let = true; for (int i = 0; i < s.n; ++i) { lossOf(s, i, c); if (s.gone[i]) pitchOf(s, i, pitch, c.sr); } }
    for (int i = 0; i < s.n; ++i) {
        if (s.gone[i]) { // (a bend: one player's string a block)
            if (((i ^ s.turn) & 3) == 0 && std::abs(s.tuned[i] / pitch - 1) > 1e-6) pitchOf(s, i, pitch, c.sr);
            continue;
        }
        if (s.age < s.late[i]) continue;
        s.gone[i] = true;
        lossOf(s, i, c);
        pitchOf(s, i, pitch, c.sr);
        // Pulled aside at `place` and let go: the bridge feels a wave whose modes are sin(n pi place) / n, less the ones
        // shorter than the finger is wide. Taken up in the middle of its first fall, so there is no step.
        for (int k = 0; k < MODES; ++k) {
            const int at = i * MODES + k;
            const float n = float(k + 1), x = n / s.nc;
            const double arc = TAU / 2 * double(n * s.place[i]);
            const float a = s.strong[i] * float(s88m::sin(arc)) / n * float(s88m::exp(-double(x)));
            s.re[at] = a * float(s88m::cos(TAU / 4 + arc));
            s.im[at] = a * float(s88m::sin(TAU / 4 + arc));
        }
        s.knock[i] = s.strong[i];
        // Up or down: a finger may pull either way, and it goes the way that does not cancel the strings already sounding.
        double x = 0, y = 0;
        float going = 1;
        for (int j = 0; j < s.n; ++j) if (j != i && s.gone[j]) { x += double(s.re[j * MODES]); y += double(s.im[j * MODES]); ++going; }
        const double own = double(s.re[i * MODES]), im = double(s.im[i * MODES]), one = std::sqrt(own * own + im * im) + 1e-9;
        if (uneven((x - own) / one, (y - im) / one, going) < uneven((x + own) / one, (y + im) / one, going))
            for (int k = 0; k < MODES; ++k) { s.re[i * MODES + k] *= -1; s.im[i * MODES + k] *= -1; }
    }
    ++s.turn;
    // spent: nothing more to do until the voice is taken again
    if ((s.turn & 63) == 0) {
        float e = 0;
        for (int k = 0; k < STRINGS * MODES; ++k) e = std::max(e, std::abs(s.re[k]) + std::abs(s.im[k]));
        bool all = true;
        for (int i = 0; i < s.n; ++i) all = all && s.gone[i];
        if (all && e < 1e-6f) s.live = 0;
    }
}
void pluckStart(Mem m, const Ctl& c) {
    Plucked& s = plucked(m);
    s.section = (c.wave - PHYS_SECTIONS) & 3;
    const Gut& g = guts[s.section];
    s.share = ownPart(c) ? shareOf(builds[s.section], c.note) : 1.f;
    if (s.share <= 0) return;
    s.live = 1;
    s.rng.s = c.seed * 2654435761u | 1u;
    s.n = std::min(playersOf(c, PLAYERS), g.most);
    s.radM.set(radiation::BOWED_RAD[s.section], c.sr);
    s.radS.set(radiation::BOWED_RAD[s.section], c.sr);
    s.muteM.set(c.muted, s.section, c.sr, true);
    s.muteS.set(c.muted, s.section, c.sr, true);
    s.gain = g.level * s.share / std::sqrt(float(s.n));
    // (the finger is as wide on a short string as on a long one, so a high note keeps fewer of its harmonics)
    s.nc = float(double(g.flesh) * s88m::exp2(1.8 * (double(c.pos) - .5) + 1.1 * (double(c.vel) - .63) + (double(g.at) - c.note) / 40));
    s.thump = 1;
    // One player alone is heard for himself: no two of his plucks are as firm, or in the same place.
    float along = 0;
    if (s.n == 1) {
        Rng hand { c.gesture() * 2654435761u | 1u };
        hand.next();
        s.nc *= float(s88m::exp2(.4 * double(hand.bi())));
        s.thump = .75f + .35f * hand.bi();
        along = .05f * hand.bi();
        if (s.section == 1) s.gain *= 1.12f; // (a viola's was 7 to 8 dB under its bow, the furthest of the four)
    }
    s.kd = float(s88m::exp(-1 / (.0035 * c.sr)));
    const float apart = clip(c.op->detune / 12, 0, 4);
    const int first = int(s.rng.uni() * float(s.n));
    for (int i = 0; i < s.n; ++i) {
        s.cents[i] = apart * (3.5f * trait(s.section, i, 1) + 2.5f * s.rng.bi());
        s.late[i] = i == first ? 0.f : apart * .02f * s.rng.uni();
        s.strong[i] = 1 + .13f * s.rng.bi();
        s.place[i] = clip(.12f + .5f * c.posY + .07f * trait(s.section, i, 7) + .03f * s.rng.bi() + along, .04f, .48f);
        const float side = s.n > 1 ? .9f * seat(i) : 0.f;
        for (int k = 0; k < MODES; ++k) { s.gl[i * MODES + k] = 1; s.gr[i * MODES + k] = side; }
    }
    centre(s.cents, s.n);
    pluckSet(m, c);
}
float pluckTick(Mem m, float pm) {
    Plucked& s = plucked(m);
    if (s.share <= 0 || s.live == 0) return 0;
    float M[LANES] = {}, S[LANES] = {};
    const int count = s.n * MODES;
    for (int i = 0; i < count; i += LANES)
        for (int j = 0; j < LANES; ++j) {
            const int k = i + j;
            const float p = s.cr[k] * s.re[k] - s.ci[k] * s.im[k], q = s.ci[k] * s.re[k] + s.cr[k] * s.im[k];
            s.re[k] = snap0(p);
            s.im[k] = snap0(q);
            M[j] += q * s.gl[k];
            S[j] += q * s.gr[k];
        }
    // the finger leaving the string knocks the instrument: a few milliseconds, which the wood answers
    float hit = 0;
    for (int i = 0; i < s.n; ++i) { hit += s.knock[i]; s.knock[i] = snap0(s.knock[i] * s.kd); }
    s.lp = snap0(s.lp + .25f * (s.rng.bi() * hit - s.lp));
    const float mid = s.gain * (M[0] + M[1] + M[2] + M[3] + M[4] + M[5] + M[6] + M[7] + s.thump * s.lp) + .05f * finiteSample(pm);
    const float side = s.gain * (S[0] + S[1] + S[2] + S[3] + S[4] + S[5] + S[6] + S[7]);
    if (m.side) *m.side = s.radS.run(s.muteS.run(snap0(side)));
    return s.radM.run(s.muteM.run(snap0(mid)));
}

} // namespace
const Model SECTION_MODELS[8] = {
    { "VIOLINS", bowStart, bowSet, bowTick }, { "VIOLAS", bowStart, bowSet, bowTick },
    { "CELLOS", bowStart, bowSet, bowTick }, { "BASSES", bowStart, bowSet, bowTick },
    { "PIZZ VIOLINS", pluckStart, pluckSet, pluckTick }, { "PIZZ VIOLAS", pluckStart, pluckSet, pluckTick },
    { "PIZZ CELLOS", pluckStart, pluckSet, pluckTick }, { "PIZZ BASSES", pluckStart, pluckSet, pluckTick },
};
} // namespace kind
} // namespace s88
