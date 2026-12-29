// CHANDELIER (docs/CLASSICS.md): eighteen oscillators into six ladders. Each arm is a voice and holds three candles, its oscillators, and is
// always itself: every candle leans a little its own way, and every filter opens a little sooner or later than the next.
// Three candles push a ladder further than one can, and it bends, which is most of why it sounds so large. The third, and
// the filter's contour, may move the first two and the filter at any rate they run at. On a POLY track of six voices this
// is one arm; with UNISON it is all six on one key.
//
// The cost is in the ladders and the corners. The three oscillators are worked out side by side (Lanes.h), sixteen samples at a time;
// a filter's cutoff every fourth sample and drawn straight between, but for one that oscillator 3 is moving.
#include "Unit.h"
#include "OscLanes.h"

namespace s88 {
namespace unit {
namespace {
using namespace analog;
constexpr int ARMS = 6, BLOCK = 16; constexpr double C4 = 8.0313597; // (log2 of middle C)

struct Now { // what the panel says, the same for every arm
    double pitch[3] = {}, width[3] = { .5, .5, .5 }, mix[3] = {}, glide = 1, noise = 0, cut = 9, res = 0, env = 0, keys = 1, unwell = .3, vel = 1, open = 0, drive = 1;
    float saw[3] = {}, tri[3] = {}, pulse[3] = {}; bool sync = false, low = false, keyed = true, release = true, zero = false, whole = false, follow = false;
    double v3 = 0, vEnv = 0, way = 1; bool shaped = false, vf[2] = {}, vw[2] = {}, vFl = false, lf[3] = {}, lw[3] = {}, lFl = false;
    double A[2] = {}, D[2] = {}, S[2] = {}, R[2] = {};
};

struct Arm {
    Lanes osc; FastLadder ladder; Half half; Contour filt, loud; Lead dc; bool first = true;
    double tol[14] = {}, wander[3] = {}, pitch = 0, inc[3] = {}, k = 0, mix[3] = {}, g = .01, base = 9, gain = 0, fell[2] = {}, luck = 0; uint32_t rng = 1; // (fell: what the contours were at when they were set back to nothing, dying away)
    double draw() { rng = rng * 1664525u + 1013904223u; return double(int32_t(rng)) / 2147483648.; }
    void reset(int who, double sr) {
        *this = Arm(); rng = uint32_t(who + 1) * 2654435769u ^ 0x18u; for (int i = 0; i < 9; ++i) draw();
        for (double& t : tol) t = draw(); // (what its parts are off by: always the same for this arm)
        for (int i = 0; i < 3; ++i) osc.ph[i] = Lanes::phase(.5 + .5 * draw());
        for (int i = 0; i < 4; ++i) { osc.high[i] = osc.ph[i] < osc.duty[i]; osc.line(i); }
        filt.over = loud.over = 1.3; dc.set(0, TAU * 6, sr);
        ladder.fb.set(0, TAU * 12, 2 * sr); ladder.into(47e3, .068e-6, 2 * sr); ladder.lean = .04 + .02 * tol[12];
    }
    void strike(bool zero) { filt.at = loud.at = Contour::Up; luck = draw(); if (zero) { fell[0] = std::max(fell[0], filt.v); fell[1] = std::max(fell[1], loud.v); filt.v = loud.v = 0; } }
    void letGo(bool whole) { for (Contour* c : { &filt, &loud }) if (!whole || c->at != Contour::Up) c->at = Contour::Rest; }
    bool quiet() const { return std::max(loud.v, fell[1]) < 2e-4 && loud.at == Contour::Rest; }

    // N samples of it, added to OUT; LFO as it is at the start and what it moves by in a sample
    void run(const Now& n, double to, const double* lean, double arm, double lfo, double lfoStep, double sr, int count, float* out, float* third) {
        const double u = n.unwell, tick = .5 / sr, slow_ = 48000 / sr, soften = step(.0015, sr); if (first) pitch = to;
        const double quick = n.follow ? pow2(-.5 * (to - C4)) : 1;
        for (int c = 0; c < 2; ++c) { const double t = quick * (1 + .2 * u * tol[8 + c]); (c ? loud : filt).set(n.A[c] * t, n.D[c] * t, n.release ? n.R[c] * t : .012, n.S[c], sr); }
        // where its candles are: each its own way off, wandering, and leant by hand; the LFO; the key
        for (int i = 0; i < count; i += 4) pitch += (to - pitch) * n.glide;
        const double vib = (lfo + .5 * count * lfoStep); double want[3];
        for (int i = 0; i < 3; ++i) {
            wander[i] += .004 * std::sqrt(slow_) * draw() - .0002 * slow_ * wander[i];
            const double off = (u * (9 * tol[i] + 30 * wander[i]) + lean[i]) / 1200, bend = n.lf[i] ? .7 * vib : 0;
            const double at = i == 2 && !n.keyed ? C4 : pitch, slow = i == 2 && n.low ? -7 : 0;
            want[i] = pow2(std::clamp(at + n.pitch[i] + slow + off + bend, -6., 14.5)) / (2 * sr);
            if (first) { osc.saw[i] = n.saw[i]; osc.tri[i] = n.tri[i]; osc.pulse[i] = n.pulse[i]; inc[i] = want[i]; mix[i] = n.mix[i]; }
        }
        // (the pulse's own trim differs a little too, and a held level moves to where the knob is)
        double wide[3]; for (int i = 0; i < 3; ++i) { wide[i] = std::clamp(n.width[i] + .02 * u * tol[3 + i] + (n.lw[i] ? .45 * vib : 0), .01, .99); osc.width(i, wide[i]); osc.line(i); }
        // resonance: they start to sing at seven marks and a half, one sooner than another
        const double kTo = 4.24 * s88m::pow(std::max(1e-4, n.res / .7), 1.2) * (1 + .1 * u * tol[6]); if (first) k = kTo;
        base = n.cut + n.keys * (pitch - C4) + arm / 12 + .22 * u * tol[7] + n.open + (n.lFl ? 2.5 * vib : 0) + .03 * std::clamp(k - 4, 0., 1.) + .15 * u * luck; // (LUCK: no two blows are quite alike, by how unwell it is)
        const bool voiced = n.v3 > 0 || n.vEnv > 0, bent = voiced && (n.vf[0] || n.vf[1] || n.vw[0] || n.vw[1]), sung = voiced && n.vFl, fast = sung && n.v3 > 0;
        const double amp = 1.6 * n.drive * (1 + .08 * u * tol[10]) * n.vel; if (first || std::max(loud.v, fell[1]) < 1e-3) gain = amp; double step[3], ks = (kTo - k) / count, mixs[3];
        for (int i = 0; i < 3; ++i) { step[i] = (want[i] - inc[i]) / count; mixs[i] = (n.mix[i] - mix[i]) * .2 / count; if (!bent) osc.inc[i] = Lanes::step(want[i]); }
        const bool still = std::fabs(step[0]) + std::fabs(step[1]) + std::fabs(step[2]) < 1e-12; double gs = 0; ladder.sane(); half.calm();
        // When oscillator 3 bends only the filter, the oscillators go first, then every corner side by side, and then the ladder. Otherwise
        // a sample at a time: the ladder waits on itself, and the oscillators cost little meanwhile.
        bool waving = false; const bool falling = fell[0] + fell[1] > 0; for (int j = 0; j < 3; ++j) waving = waving || osc.saw[j] != n.saw[j] || osc.tri[j] != n.tri[j] || osc.pulse[j] != n.pulse[j];
        const bool ahead = fast && !bent; double in[2 * BLOCK], bends[2 * BLOCK], loudness[BLOCK], ring[BLOCK];
        for (int i = 0; i < count; ++i) {
            if (waving) for (int j = 0; j < 3; ++j) { osc.saw[j] = near_(osc.saw[j], n.saw[j], sr); osc.tri[j] = near_(osc.tri[j], n.tri[j], sr); osc.pulse[j] = near_(osc.pulse[j], n.pulse[j], sr); osc.line(j); }
            const double ef = std::max(filt.run(), fell[0]), el = std::max(loud.run(), fell[1]), white = draw(); if (falling) for (double& f : fell) f = f < 1e-6 ? 0 : f - f * soften; gain += (amp - gain) * soften; if (n.whole) for (Contour* c : { &filt, &loud }) if (c->at == Contour::Down) c->at = Contour::Rest;
            const double push = n.way * (n.v3 * (n.shaped ? ef : 1)), sweep = n.way * 5 * n.vEnv * ef, tuned = base + 10 * n.env * ef;
            for (int j = 0; j < 3; ++j) { inc[j] += step[j]; mix[j] += mixs[j]; } k += ks;
            if (!still && !bent) for (int j = 0; j < 3; ++j) osc.inc[j] = Lanes::step(inc[j]);
            if (!fast && (i & 3) == 0) { const double to_ = cornerOf(tuned + (sung ? sweep : 0), tick); if (first) g = to_; gs = (to_ - g) / 4; }
            double y[2] = {}; const double loudly = el * gain, hiss = (n.noise + 2e-5) * white; first = false;
            for (int h = 0; h < 2; ++h) {
                const double m = voiced ? sweep + 3 * push * osc.plain(2) : 0;
                if (bent) {
                    const double f = pow2(std::clamp(m, -9., 9.)); for (int j = 0; j < 2; ++j) osc.inc[j] = Lanes::step(n.vf[j] ? inc[j] * f : inc[j]); osc.inc[2] = Lanes::step(inc[2]);
                    for (int j = 0; j < 2; ++j) if (n.vw[j]) osc.width(j, std::clamp(wide[j] + .16 * m, .01, .99));
                }
                osc.run(n.sync);
                const double x = mix[0] * osc.y[0] + mix[1] * osc.y[1] + mix[2] * osc.y[2] + hiss;
                if (ahead) { in[2 * i + h] = x; bends[2 * i + h] = tuned + m; }
                else y[h] = soft(ladder.run(x, fast ? cornerOf(tuned + m, tick) : g, k) * loudly);
            }
            g += gs; third[i] = osc.plain(2); loudness[i] = loudly; ring[i] = k;
            if (!ahead) out[i] = float(dc.run(half.down(y[0], y[1])));
        }
        if (ahead) {
            for (int i = 0; i < 2 * count; ++i) bends[i] = cornerOf(bends[i], tick);
            for (int i = 0; i < count; ++i) {
                double y[2]; for (int h = 0; h < 2; ++h) y[h] = soft(ladder.run(in[2 * i + h], bends[2 * i + h], ring[i]) * loudness[i]);
                out[i] = float(dc.run(half.down(y[0], y[1])));
            }
        }
        for (int i = 0; i < 3; ++i) inc[i] = want[i];
    }
};

struct Chandelier final : Unit {
    enum { Tune, Bend, Glide, Unison, Unwell, Wide, Touch, Octave1, Saw1, Tri1, Pulse1, Width1, Octave2, Freq2, Saw2, Tri2, Pulse2, Width2, Sync, Octave3, Freq3, Saw3, Tri3, Pulse3,
           Width3, Low3, Keyed3, Mix1, Mix2, Mix3, Noise, Cut, Emph, Amount, Third, Two, AF, DF, SF, RF, AL, DL, SL, RL, Release, Zero, Whole, Follow, V3, VEnv, VShaped, VInvert,
           VF1, VF2, VW1, VW2, VFl, LfoHz, LfoWave, LfoDepth, Wheel, LF1, LF2, LF3, LW1, LW2, LW3, LFl, Level, Volume, Lean, Arm_ = 88, ByKey = 94 };
    Arm arm[ARMS]; Now n; int who = 0, at = 0, ready = 0; bool all = false, gate = false; double to = C4, quiet = 0, place[ARMS][2] = {}, stand[ARMS][2] = {}, part[ARMS] = {}, volume = 1, was = 0, vel = 1; bool hit = false; // (hit: a key has come, and it is struck once this block's switches are read)
    float L[BLOCK] = {}, R[BLOCK] = {}, third[BLOCK] = {}; bool fresh = true;

    void reset() override { for (int i = 0; i < ARMS; ++i) arm[i].reset(i, sr); who = 0; at = ready = 0; gate = hit = false; for (auto& s : stand) s[0] = s[1] = 0; volume = 1; quiet = 0; was = 0; vel = 1; n = Now(); all = false; fresh = true; for (double& p : part) p = 0; }
    void start(const NoteOn& note) override {
        who = std::clamp(note.voice, 0, 31) % ARMS; if (note.slur && gate) return;
        gate = hit = true; quiet = 0; vel = note.vel;
    }
    // the LFO, one for the whole machine: every arm reads the engine's own clock, so they agree
    static double wave(int what, double t) {
        const double turn = std::floor(t), p = t - turn;
        if (what == 4) { uint32_t h = uint32_t(int64_t(turn)) * 2654435769u; h ^= h >> 15; h *= 2246822519u; h ^= h >> 13; return double(h) / 2147483648. - 1; }
        return what == 0 ? (p < .5 ? 4 * p - 1 : 3 - 4 * p) : what == 1 ? p : what == 2 ? 1 - p : p < .5 ? 1 : 0; // (the saws and the square only go up)
    }
    void control(const Block& c) override {
        const float* in = c.in; auto on = [&](int i) { return in[i] >= .5f; }; auto sw = [&](int i, int hi) { return std::clamp(int(in[i] + .5f), 0, hi); };
        to = s88m::log2(std::max(1., c.hz)) + (double(in[Tune]) + in[Bend]) / 12; all = on(Unison);
        const int o[3] = { Octave1, Octave2, Octave3 }, w[3] = { Width1, Width2, Width3 }, s[3] = { Saw1, Saw2, Saw3 }, l[3] = { LF1, LF2, LF3 }, p[3] = { LW1, LW2, LW3 };
        for (int i = 0; i < 3; ++i) {
            n.saw[i] = on(s[i]); n.tri[i] = on(s[i] + 1); n.pulse[i] = on(s[i] + 2); n.width[i] = in[w[i]]; n.pitch[i] = sw(o[i], 3) - 1; n.lf[i] = on(l[i]); n.lw[i] = on(p[i]);
            n.mix[i] = .47 * in[Mix1 + i] * (1 + .15 * in[Mix1 + i]) / 1.15;
        }
        n.sync = on(Sync); n.low = on(Low3); n.keyed = on(Keyed3); n.pitch[1] += in[Freq2] / 12; n.pitch[2] += in[Freq3] / 12 * (n.keyed ? 1 : 30 / 7.);
        const double gl = in[Glide]; n.glide = gl <= 0 ? 1 : step(3 * gl * gl * gl, sr / 4);
        n.noise = .9 * in[Noise] * in[Noise] * std::sqrt(sr / 48000); n.cut = s88m::log2(double(in[Cut])); n.res = in[Emph]; n.env = in[Amount]; n.keys = (on(Third) ? 1 : 0) / 3. + (on(Two) ? 2 : 0) / 3.; n.keys *= in[ByKey]; /* (the one slider: the two switches are as they were made, both on) */ n.unwell = in[Unwell];
        const double soft_ = in[Touch] * (1 - vel); n.vel = 1 - .75 * soft_; n.open = -2.5 * soft_;
        for (int e = 0; e < 2; ++e) { const int at_ = e ? AL : AF; n.A[e] = in[at_]; n.D[e] = in[at_ + 1] / 3; n.S[e] = in[at_ + 2]; n.R[e] = in[at_ + 3] / 3; }
        n.release = on(Release); n.zero = on(Zero); n.whole = on(Whole); n.follow = on(Follow);
        n.v3 = double(in[V3]) * in[V3]; n.vEnv = in[VEnv]; n.shaped = on(VShaped); n.way = on(VInvert) ? -1 : 1; n.vf[0] = on(VF1); n.vf[1] = on(VF2); n.vw[0] = on(VW1); n.vw[1] = on(VW2); n.vFl = on(VFl); n.lFl = on(LFl);
        for (int i = 0; i < ARMS; ++i) { const double a = (1 + in[Wide] * (((i * 3 + i / 2) % 6) / 2.5 - 1)) * .785398; place[i][0] = s88m::cos(a); place[i][1] = s88m::sin(a); } // (each has its own place, and keeps it)
        // (the program's own level drives the last stage as it rises)
        n.drive = .8 + 2.2 * in[Level] * in[Level]; volume = 2 * in[Volume] * in[Level] / (.5 + in[Level]) * (all ? .43 : 1);
        if (c.held && !gate) { gate = hit = true; quiet = 0; }
        if (hit) for (int i = 0; i < ARMS; ++i) { // (one that is silent joins with this note, where it now stands and not where it stood)
            if ((all || i == who) && (part[i] == 0 || arm[i].quiet())) { part[i] = 1; for (int s_ = 0; s_ < 2; ++s_) stand[i][s_] = volume * place[i][s_]; } arm[i].strike(n.zero);
        }
        hit = false; if (!c.held && gate) { gate = false; for (Arm& a : arm) a.letGo(n.whole); }
        const int count = std::clamp(c.n, 1, BLOCK); const double deep = std::min(1., double(in[LfoDepth]) * in[LfoDepth] + double(in[Wheel]) * in[Wheel]), t = c.song.time * in[LfoHz], now = deep * wave(sw(LfoWave, 4), t);
        for (int i = 0; i < BLOCK; ++i) L[i] = R[i] = 0;
        bool still = true; const double from = was; was += (now - was) * .4; // (a square's edge does not click)
        // (an arm that is let go of, as UNISON is turned off, is out in 4 ms, and one that joins is in as soon; the volume takes some 5)
        const double fade = 1 / (.004 * sr), quick = step(.0015, sr);
        for (int i = 0; i < ARMS; ++i) if (const double to_ = all || i == who ? 1 : 0; to_ > 0 || part[i] > 0) {
            if (fresh) part[i] = to_; const double a[2] = { volume * place[i][0], volume * place[i][1] }; if (fresh || part[i] == 0 || arm[i].quiet()) { stand[i][0] = a[0]; stand[i][1] = a[1]; }
            float x[BLOCK]; double lean[3]; for (int j = 0; j < 3; ++j) lean[j] = in[Lean + 3 * i + j];
            arm[i].run(n, to, lean, in[Arm_ + i], from, (was - from) / count, sr, count, x, third);
            for (int k = 0; k < count; ++k) {
                if (part[i] != to_) part[i] = to_ > 0 ? std::min(1., part[i] + fade) : std::max(0., part[i] - fade);
                for (int channel = 0; channel < 2; ++channel) stand[i][channel] += (a[channel] - stand[i][channel]) * quick; L[k] += float(stand[i][0] * part[i] * x[k]); R[k] += float(stand[i][1] * part[i] * x[k]);
            }
            if (to_ == 0 && part[i] == 0) arm[i].filt.v = arm[i].loud.v = arm[i].fell[0] = arm[i].fell[1] = 0; still = still && arm[i].quiet();
        }
        fresh = false; at = 0; ready = count; quiet = still && !gate ? quiet + count / sr : 0;
    }
    void end(const float*, float* o) override { const int i = std::min(at, ready - 1); if (ready < 1) { o[0] = o[1] = o[2] = 0; return; } o[0] = L[i]; o[1] = R[i]; o[2] = third[i]; ++at; }
    bool done() const override { return !gate && quiet > .05; }
};
} // namespace

const Decl& chandelier() {
    static const Decl d = { "chandelier", "Eighteen oscillators in six arms, three to a transistor ladder: the third may move the others, and no two arms are quite alike", {
        { "tune", "semitones", -2, 2, 0, Rate::Control, Curve::Lin, "All eighteen together" },
        { "bend", "semitones", -7, 7, 0, Rate::Control, Curve::Lin, "The pitch wheel: a fifth either way" },
        { "glide", "", 0, 1, 0, Rate::Control, Curve::Lin, "Each arm from its last note to its next" },
        { "unison", "", 0, 1, 0, Rate::Control, Curve::Lin, "All eighteen on one key (the track MONO)" },
        { "unwell", "", 0, 1, .35f, Rate::Control, Curve::Lin, "How far the six arms are from each other, and how much each wanders" },
        { "wide", "", 0, 1, .4f, Rate::Control, Curve::Lin, "How far apart the six arms stand" },
        { "touch", "", 0, 1, .25f, Rate::Control, Curve::Lin, "How much a harder key opens the filter and the loudness" },
        { "octave1", "", 0, 3, 1, Rate::Control, Curve::Lin, "16', 8', 4', 2'" },
        { "saw1", "", 0, 1, 1, Rate::Control, Curve::Lin, "" },
        { "tri1", "", 0, 1, 0, Rate::Control, Curve::Lin, "" },
        { "pulse1", "", 0, 1, 0, Rate::Control, Curve::Lin, "" },
        { "width1", "", .02f, .98f, .5f, Rate::Control, Curve::Lin, "How long the pulse is up" },
        { "octave2", "", 0, 3, 1, Rate::Control, Curve::Lin, "16', 8', 4', 2'" },
        { "freq2", "semitones", -7, 7, .07f, Rate::Control, Curve::Lin, "Oscillator 2 against the first" },
        { "saw2", "", 0, 1, 1, Rate::Control, Curve::Lin, "" },
        { "tri2", "", 0, 1, 0, Rate::Control, Curve::Lin, "" },
        { "pulse2", "", 0, 1, 0, Rate::Control, Curve::Lin, "" },
        { "width2", "", .02f, .98f, .5f, Rate::Control, Curve::Lin, "How long the pulse is up" },
        { "sync2", "", 0, 1, 0, Rate::Control, Curve::Lin, "2 starts again each time 1 does" },
        { "octave3", "", 0, 3, 0, Rate::Control, Curve::Lin, "16', 8', 4', 2'" },
        { "freq3", "semitones", -7, 7, -.05f, Rate::Control, Curve::Lin, "Oscillator 3 against the first; off the keys, five octaves of it" },
        { "saw3", "", 0, 1, 0, Rate::Control, Curve::Lin, "" },
        { "tri3", "", 0, 1, 0, Rate::Control, Curve::Lin, "" },
        { "pulse3", "", 0, 1, 1, Rate::Control, Curve::Lin, "" },
        { "width3", "", .02f, .98f, .5f, Rate::Control, Curve::Lin, "How long the pulse is up" },
        { "low3", "", 0, 1, 0, Rate::Control, Curve::Lin, "3 as slow as an LFO" },
        { "keyed3", "", 0, 1, 1, Rate::Control, Curve::Lin, "3 follows the keys" },
        { "mix1", "", 0, 1, .75f, Rate::Control, Curve::Lin, "Past the middle, the ladder starts to bend" },
        { "mix2", "", 0, 1, .7f, Rate::Control, Curve::Lin, "" },
        { "mix3", "", 0, 1, .6f, Rate::Control, Curve::Lin, "" },
        { "noise", "", 0, 1, 0, Rate::Control, Curve::Lin, "" },
        { "cutoff", "Hz", 16, 20000, 700, Rate::Control, Curve::Log, "" },
        { "emphasis", "", 0, 1, .15f, Rate::Control, Curve::Lin, "It sings from about seven and a half marks" },
        { "contour", "", 0, 1, .4f, Rate::Control, Curve::Lin, "How far the filter's contour opens it: ten octaves at the top" },
        { "key_third", "", 0, 1, 1, Rate::Control, Curve::Lin, "The filter follows the keys by a third" },
        { "key_two", "", 0, 1, 1, Rate::Control, Curve::Lin, "By two thirds; both, all the way" },
        { "attack", "s", .001f, 10, .01f, Rate::Control, Curve::Log, "The filter's contour" },
        { "decay", "s", .002f, 20, .8f, Rate::Control, Curve::Log, "" },
        { "sustain", "", 0, 1, .45f, Rate::Control, Curve::Lin, "" },
        { "let_go", "s", .002f, 20, .6f, Rate::Control, Curve::Log, "" },
        { "loud_attack", "s", .001f, 10, .004f, Rate::Control, Curve::Log, "The loudness's" },
        { "loud_decay", "s", .002f, 20, 1, Rate::Control, Curve::Log, "" },
        { "loud_sustain", "", 0, 1, .8f, Rate::Control, Curve::Lin, "" },
        { "loud_let_go", "s", .002f, 20, .6f, Rate::Control, Curve::Log, "" },
        { "release", "", 0, 1, 1, Rate::Control, Curve::Lin, "Off: both stop as soon as the key is up" },
        { "zero", "", 0, 1, 0, Rate::Control, Curve::Lin, "Return to zero: a voice struck again starts from nothing, and not from where it was" },
        { "whole", "", 0, 1, 0, Rate::Control, Curve::Lin, "Unconditional: the attack is finished however short the key, and then it falls however long" },
        { "follow", "", 0, 1, 0, Rate::Control, Curve::Lin, "Higher keys have shorter contours" },
        { "voice3", "", 0, 1, 0, Rate::Control, Curve::Lin, "Oscillator 3, to wherever VOICE MODULATION sends it: three octaves either way" },
        { "voice_env", "", 0, 1, 0, Rate::Control, Curve::Lin, "The filter's contour, to the same places: five octaves" },
        { "voice_shaped", "", 0, 1, 0, Rate::Control, Curve::Lin, "The contour is how much of oscillator 3 there is" },
        { "voice_invert", "", 0, 1, 0, Rate::Control, Curve::Lin, "The other way up" },
        { "voice_freq1", "", 0, 1, 0, Rate::Control, Curve::Lin, "" },
        { "voice_freq2", "", 0, 1, 0, Rate::Control, Curve::Lin, "" },
        { "voice_width1", "", 0, 1, 0, Rate::Control, Curve::Lin, "" },
        { "voice_width2", "", 0, 1, 0, Rate::Control, Curve::Lin, "" },
        { "voice_filter", "", 0, 1, 0, Rate::Control, Curve::Lin, "" },
        { "lfo", "Hz", .05f, 40, 5, Rate::Control, Curve::Log, "One for all six arms" },
        { "lfo_wave", "", 0, 4, 0, Rate::Control, Curve::Lin, "Triangle, saw, a saw the other way, square, sample and hold" },
        { "lfo_depth", "", 0, 1, 0, Rate::Control, Curve::Lin, "What there is of it before the wheel" },
        { "wheel", "", 0, 1, 0, Rate::Control, Curve::Lin, "More of it" },
        { "lfo_freq1", "", 0, 1, 1, Rate::Control, Curve::Lin, "" },
        { "lfo_freq2", "", 0, 1, 1, Rate::Control, Curve::Lin, "" },
        { "lfo_freq3", "", 0, 1, 1, Rate::Control, Curve::Lin, "" },
        { "lfo_width1", "", 0, 1, 0, Rate::Control, Curve::Lin, "" },
        { "lfo_width2", "", 0, 1, 0, Rate::Control, Curve::Lin, "" },
        { "lfo_width3", "", 0, 1, 0, Rate::Control, Curve::Lin, "" },
        { "lfo_filter", "", 0, 1, 0, Rate::Control, Curve::Lin, "" },
        { "level", "", 0, 1, .7f, Rate::Control, Curve::Lin, "The program's own loudness, kept with it: at the top, the output bends too" },
        { "volume", "", 0, 1, .8f, Rate::Control, Curve::Lin, "" },
        { "lean11", "cents", -50, 50, 0, Rate::Control, Curve::Lin, "Arm 1, oscillator 1: how far it leans" },
        { "lean12", "cents", -50, 50, 0, Rate::Control, Curve::Lin, "Arm 1, oscillator 2: how far it leans" },
        { "lean13", "cents", -50, 50, 0, Rate::Control, Curve::Lin, "Arm 1, oscillator 3: how far it leans" },
        { "lean21", "cents", -50, 50, 0, Rate::Control, Curve::Lin, "Arm 2, oscillator 1: how far it leans" },
        { "lean22", "cents", -50, 50, 0, Rate::Control, Curve::Lin, "Arm 2, oscillator 2: how far it leans" },
        { "lean23", "cents", -50, 50, 0, Rate::Control, Curve::Lin, "Arm 2, oscillator 3: how far it leans" },
        { "lean31", "cents", -50, 50, 0, Rate::Control, Curve::Lin, "Arm 3, oscillator 1: how far it leans" },
        { "lean32", "cents", -50, 50, 0, Rate::Control, Curve::Lin, "Arm 3, oscillator 2: how far it leans" },
        { "lean33", "cents", -50, 50, 0, Rate::Control, Curve::Lin, "Arm 3, oscillator 3: how far it leans" },
        { "lean41", "cents", -50, 50, 0, Rate::Control, Curve::Lin, "Arm 4, oscillator 1: how far it leans" },
        { "lean42", "cents", -50, 50, 0, Rate::Control, Curve::Lin, "Arm 4, oscillator 2: how far it leans" },
        { "lean43", "cents", -50, 50, 0, Rate::Control, Curve::Lin, "Arm 4, oscillator 3: how far it leans" },
        { "lean51", "cents", -50, 50, 0, Rate::Control, Curve::Lin, "Arm 5, oscillator 1: how far it leans" },
        { "lean52", "cents", -50, 50, 0, Rate::Control, Curve::Lin, "Arm 5, oscillator 2: how far it leans" },
        { "lean53", "cents", -50, 50, 0, Rate::Control, Curve::Lin, "Arm 5, oscillator 3: how far it leans" },
        { "lean61", "cents", -50, 50, 0, Rate::Control, Curve::Lin, "Arm 6, oscillator 1: how far it leans" },
        { "lean62", "cents", -50, 50, 0, Rate::Control, Curve::Lin, "Arm 6, oscillator 2: how far it leans" },
        { "lean63", "cents", -50, 50, 0, Rate::Control, Curve::Lin, "Arm 6, oscillator 3: how far it leans" },
        { "arm1", "semitones", -12, 12, 0, Rate::Control, Curve::Lin, "Arm 1: its filter, higher or lower than the others'" },
        { "arm2", "semitones", -12, 12, 0, Rate::Control, Curve::Lin, "Arm 2: its filter, higher or lower than the others'" },
        { "arm3", "semitones", -12, 12, 0, Rate::Control, Curve::Lin, "Arm 3: its filter, higher or lower than the others'" },
        { "arm4", "semitones", -12, 12, 0, Rate::Control, Curve::Lin, "Arm 4: its filter, higher or lower than the others'" },
        { "arm5", "semitones", -12, 12, 0, Rate::Control, Curve::Lin, "Arm 5: its filter, higher or lower than the others'" },
        { "arm6", "semitones", -12, 12, 0, Rate::Control, Curve::Lin, "Arm 6: its filter, higher or lower than the others'" },
        { "key_follow", "", 0, 1, 1, Rate::Control, Curve::Lin, "How far the filter follows the keys: at the top, all the way" },
    }, { { "left" }, { "right" }, { "osc3", "Oscillator 3 by itself" } }, {}, { 12, 1, false, true }, Life::Player, [](const Decl& D, const Json&, double sr, std::string*) -> std::unique_ptr<Unit> {
        auto u = std::make_unique<Chandelier>(); u->decl = &D; u->sr = sr; u->reset(); return u; } };
    return d;
}
S88_UNIT(chandelier)
} // namespace unit
} // namespace s88
