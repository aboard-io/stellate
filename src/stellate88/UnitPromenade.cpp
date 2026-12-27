// PROMENADE (docs/CLASSICS.md): six voices of one oscillator each, a square under it, a round four-pole filter and one envelope; and
// then the promenade, which is most of the sound. The one who plays stands in the middle. Up to three others play the very
// same a few milliseconds late, and stroll to and fro, so that each is now a little sharp and now a little flat.
//
// The machine has one promenade for all six voices. A delay adds what goes into it, so six voices each with a promenade of their
// own, in step by the engine's own clock, are the same sound, and nothing need be shared between them.
#include "Unit.h"
#include "OscLanes.h"

namespace s88 {
namespace unit {
namespace {
using namespace analog;
constexpr int VOICES = 6, BLOCK = 16; constexpr double C4 = 8.0313597;
double tri(double t) { const double p = t - std::floor(t); return p < .5 ? 4 * p - 1 : 3 - 4 * p; }
double round_(double t) { const double x = tri(t); return x * (1.5 - .5 * x * x); } // (a triangle with its corners off, near a sine)

struct Now { double glide = 1, oct = 0, width = .5, wide = 0, sub = 0, noise = 0, cut = 9, res = 0, env = 0, keys = 0, unwell = 0, vel = 1, open = 0, A = 0, D = 0, S = 0, R = 0, vib = 0, wah = 0, trem = 0; bool saw = true, pulse = false, two = false, gate = false; };

struct Voice {
    double door = 0, sub = 0, hiss = 0, luck = 0; Lanes osc; FilterChip filter; Half half; Contour env; Lead dc; double tol[8] = {}, wander = 0, pitch = C4, inc[2] = {}, k = 0, g = .01, open = 0, high = 0; uint32_t rng = 1; bool first = true;
    double draw() { rng = rng * 1664525u + 1013904223u; return double(int32_t(rng)) / 2147483648.; }
    void reset(int who, double sr) {
        *this = Voice(); rng = uint32_t(who + 1) * 2654435769u ^ 0x6au; for (int i = 0; i < 9; ++i) draw(); for (double& t : tol) t = draw();
        osc.ph[0] = Lanes::phase(.5 + .5 * draw()); for (int i = 0; i < 4; ++i) { osc.high[i] = osc.ph[i] < osc.duty[i]; osc.line(i); } env.over = 1.3; dc.set(0, TAU * 6, sr);
    }
    void run(const Now& n, double to, bool held, double sr, int count, float* out) {
        if (first) pitch = to; const double u = n.unwell, t = 1 + .18 * u * tol[0]; env.set(n.A * t, n.D * t, n.R * t, n.S, sr);
        for (int i = 0; i < count; i += 4) pitch += (to - pitch) * n.glide;
        const double slow_ = 48000 / sr, soften = step(.0015, sr), shutK = step(.0052, sr), openK = step(.00103, sr); wander += .003 * std::sqrt(slow_) * draw() - .0002 * slow_ * wander; const double at = std::clamp(pitch + n.oct + n.vib + u * (8 * tol[1] + 14 * wander) / 1200, 3., 14.), want = pow2(at) / (2 * sr);
        if (first) { osc.saw[0] = n.saw; osc.pulse[0] = n.pulse; door = n.gate; sub = n.sub; hiss = n.noise; } const bool waving = osc.saw[0] != n.saw || osc.pulse[0] != n.pulse; osc.pulse[1] = 1; osc.width(0, std::clamp(n.width + n.wide + .02 * u * tol[2], .01, .99)); osc.line(0); osc.line(1);
        const double kTo = 4 * s88m::pow(std::max(1e-6, n.res / .8), 1.25) * (1 + .12 * u * tol[3]), low = n.two ? .25 : .5;
        const double tall = n.vel * n.trem; if (first || (open - env.v) * door + env.v < 1e-3) high = tall; if (first) { inc[0] = want; k = kTo; } const double by = (want - inc[0]) / count, base = n.cut + n.keys * (pitch - C4) + .2 * u * tol[4] + n.open + n.wah + .15 * u * luck - .015 * std::clamp(k - 4, 0., 1.4); double gs = 0; filter.sane(); half.calm(); dc.s = std::fabs(dc.s) < 1e-18 ? 0 : dc.s;
        for (int i = 0; i < count; ++i) {
            if (waving) { osc.saw[0] = near_(osc.saw[0], n.saw, sr); osc.pulse[0] = near_(osc.pulse[0], n.pulse, sr); osc.line(0); }
            const double e = env.run(), white = draw(); door += (n.gate - door) * .22 * soften; sub += (n.sub - sub) * soften; hiss += (n.noise - hiss) * soften; inc[0] += by; k += (kTo - k) * .01; open += ((held ? 1 : 0) - open) * (held ? openK : shutK); high += (tall - high) * soften; osc.inc[0] = Lanes::step(inc[0]); osc.inc[1] = Lanes::step(inc[0] * low);
            if ((i & 3) == 0) { const double g_ = tanPi(std::min(.42, pow2(std::clamp(base + 10 * n.env * e, 3., 14.4)) / (2 * sr))); if (first) g = g_; gs = (g_ - g) / 4; } first = false;
            const double loud = (e + (open - e) * door) * high * (1 + .06 * u * tol[5]); double y[2];
            for (double& q : y) { osc.run(false); q = soft(1.15 * loud * filter.run(1.5 * (.5 * osc.y[0] + sub * osc.y[1]) + (hiss + 1e-5) * white, g, k, CHIP_ROUND, POLES[0])); }
            g += gs; out[i] = float(dc.run(half.down(y[0], y[1])));
        }
        inc[0] = want;
    }
    bool quiet(bool gated) const { return (gated ? open : env.v) < 2e-4 && (door > .01 && door < .99 ? open < 2e-4 : true) && env.at == Contour::Rest; }
};

struct Promenade final : Unit {
    enum { Tune, Bend, Glide, Unison, Unwell, Touch, Octave, Saw, Pulse, Width, WidthDepth, WidthRate, Sub, SubTwo, Noise, Cutoff, Resonance, EnvAmount, Follow, Attack, Decay,
           Sustain, LetGo, Gate, Lfo, LfoWait, LfoPitch, LfoFilter, LfoLoud, Wheel, Walkers, Late, Stride, Pace, Fidget, Apart, Company, Volume };
    Voice voice[VOICES]; Now n; Bucket line; double part[VOICES] = {}, volume = 0, dark = 0, dark2 = 0, late[3] = {}, now[3] = {}, side[3][2] = {}, vel = 1, age = 0, quiet = 0; int who = 0, at = 0, ready = 0; bool all = false, gate = false, fresh = true; float L[BLOCK] = {}, R[BLOCK] = {};

    void reset() override { for (int i = 0; i < VOICES; ++i) voice[i].reset(i, sr); line = Bucket(); dark = dark2 = volume = 0; for (int w = 0; w < 3; ++w) late[w] = now[w] = side[w][0] = side[w][1] = 0; at = ready = who = 0; gate = false; fresh = true; all = false; n = Now(); vel = 1; quiet = age = 0; for (double& p : part) p = 0; }
    void start(const NoteOn& note) override { who = std::clamp(note.voice, 0, 31) % VOICES; if (note.slur && gate) return; gate = true; quiet = age = 0; vel = note.vel; for (int i = 0; i < VOICES; ++i) { if ((all || i == who) && voice[i].env.v < 1e-3 && voice[i].open < 1e-3) part[i] = 1; voice[i].env.at = Contour::Up; voice[i].luck = voice[i].draw(); } }
    void control(const Block& c) override {
        const float* in = c.in; const auto on = [&](int i) { return in[i] >= .5f; }; const double t = c.song.time; const int count = std::clamp(c.n, 1, BLOCK);
        const double to = s88m::log2(std::max(1., c.hz)) + (double(in[Tune]) + in[Bend]) / 12, gl = in[Glide], less = in[Touch] * (1 - vel); all = on(Unison);
        n.glide = gl <= 0 ? 1 : step(3 * gl * gl * gl, sr / 4); n.oct = std::clamp(int(in[Octave] + .5f), 0, 2) - 1; n.saw = on(Saw); n.pulse = on(Pulse); n.width = in[Width]; n.wide = .46 * in[WidthDepth] * tri(t * in[WidthRate]); n.sub = .5 * in[Sub]; n.two = on(SubTwo); n.noise = .8 * in[Noise] * in[Noise] * std::sqrt(sr / 48000);
        n.cut = s88m::log2(double(in[Cutoff])); n.res = in[Resonance]; n.env = in[EnvAmount]; n.keys = in[Follow]; n.A = in[Attack]; n.D = in[Decay] / 3; n.S = in[Sustain]; n.R = in[LetGo] / 3; n.gate = on(Gate); n.unwell = in[Unwell]; n.vel = 1 - .75 * less; n.open = -2.5 * less;
        const double wait = in[LfoWait], come = wait <= 0 ? 1 : std::clamp((age - wait) / std::max(.05, .5 * wait), 0., 1.), lfo = come * round_(t * in[Lfo]); age += count / sr;
        n.vib = lfo * (.5 * in[LfoPitch] * in[LfoPitch] + .08 * in[Wheel]); n.wah = 2 * lfo * in[LfoFilter]; n.trem = 1 - .45 * in[LfoLoud] * (come * 1 + lfo) ;
        if (!c.held && gate) { gate = false; for (Voice& v : voice) v.env.at = Contour::Rest; }
        if (c.held && !gate) { gate = true; quiet = 0; for (Voice& v : voice) v.env.at = Contour::Up; }
        for (float& x : L) x = 0; bool still = true;
        // (a voice let go of, as UNISON is turned off, is out in 4 ms, and one that joins is in as soon)
        for (int i = 0; i < VOICES; ++i) if (const double to_ = all || i == who ? 1 : 0; to_ > 0 || part[i] > 0) {
            if (fresh) part[i] = to_; float x[BLOCK]; voice[i].run(n, to, gate, sr, count, x);
            for (int j = 0; j < count; ++j) { if (part[i] != to_) part[i] = to_ > 0 ? std::min(1., part[i] + 1 / (.004 * sr)) : std::max(0., part[i] - 1 / (.004 * sr)); L[j] += float(part[i] * x[j]); }
            if (to_ == 0 && part[i] == 0) voice[i].env.v = voice[i].open = 0; still = still && voice[i].quiet(n.gate);
        }
        // the promenade: a line of buckets, dark at the top as they are, and where each walker is on it
        const int walkers = std::clamp(int(in[Walkers] + .5f), 0, 3); const double band = step(1 / (TAU * 9500), sr), loud = 1.35 * in[Volume] * (all ? .45 : 1), quick = step(.0015, sr), beside = in[Company] * (walkers > 1 ? .8 : 1);
        double by[3], sideTo[3][2];
        for (int w = 0; w < 3; ++w) {
            const double turn = double(w) / std::max(1, walkers), step_ = in[Stride] * round_(t * in[Pace] + turn) + in[Fidget] * round_(t * 6.1 + turn), ms = std::max(.3, in[Late] + step_);
            late[w] = ms * .001 * sr; if (fresh) now[w] = late[w]; by[w] = std::clamp((late[w] - now[w]) / count, -.2, .2); // (a hand that jumps it is followed at a walk, a third of a tone or so off, and not in a leap)
            const double across = walkers < 2 ? (walkers == 1 ? .6 : 0) : 2. * w / (walkers - 1) - 1, a = (1 + in[Apart] * across) * .785398, on_ = w < walkers ? beside : 0; sideTo[w][0] = on_ * s88m::cos(a); sideTo[w][1] = on_ * s88m::sin(a);
            if (fresh) { side[w][0] = sideTo[w][0]; side[w][1] = sideTo[w][1]; }
        }
        if (fresh) volume = loud; fresh = false;
        for (int j = 0; j < count; ++j) {
            const double x = L[j]; dark += (x - dark) * band; dark2 += (dark - dark2) * band; line.put(float(dark2)); double l = .7071 * x, r = l;
            for (int w = 0; w < 3; ++w) { now[w] += by[w]; for (int s = 0; s < 2; ++s) side[w][s] += (sideTo[w][s] - side[w][s]) * .01; if (side[w][0] + side[w][1] > 1e-5) { const double y = line.read(now[w]); l += side[w][0] * y; r += side[w][1] * y; } }
            volume += (loud - volume) * quick; L[j] = float(volume * l); R[j] = float(volume * r);
        }
        if (std::fabs(dark) < 1e-18) dark = 0; if (std::fabs(dark2) < 1e-18) dark2 = 0;
        at = 0; ready = count; quiet = still && !gate ? quiet + count / sr : 0;
    }
    void end(const float*, float* o) override { const int i = std::min(at++, ready - 1); if (ready < 1) { for (int k = 0; k < 5; ++k) o[k] = 0; return; } o[0] = L[i]; o[1] = R[i]; for (int w = 0; w < 3; ++w) o[2 + w] = float(now[w] / sr * 1000 / 38); }
    bool done() const override { return !gate && quiet > .08; }
};
} // namespace

const Decl& promenade() {
    static const Decl d = { "promenade", "Six voices of one oscillator each, and up to three who walk beside them playing the same a little late", {
        { "tune", "semitones", -2, 2, 0, Rate::Control, Curve::Lin, "" },
        { "bend", "semitones", -7, 7, 0, Rate::Control, Curve::Lin, "The pitch wheel" },
        { "glide", "", 0, 1, 0, Rate::Control, Curve::Lin, "Each voice from its last note to its next" },
        { "unison", "", 0, 1, 0, Rate::Control, Curve::Lin, "All six on one key (the track MONO)" },
        { "unwell", "", 0, 1, .25f, Rate::Control, Curve::Lin, "How unlike each other the six voices are" },
        { "touch", "", 0, 1, .2f, Rate::Control, Curve::Lin, "How much a harder key opens it" },
        { "octave", "", 0, 2, 1, Rate::Control, Curve::Lin, "16', 8', 4'" },
        { "saw", "", 0, 1, 1, Rate::Control, Curve::Lin, "" },
        { "pulse", "", 0, 1, 0, Rate::Control, Curve::Lin, "" },
        { "width", "", .02f, .98f, .5f, Rate::Control, Curve::Lin, "How long the pulse is up" },
        { "width_depth", "", 0, 1, 0, Rate::Control, Curve::Lin, "How far the pulse breathes" },
        { "width_rate", "Hz", .05f, 20, .6f, Rate::Control, Curve::Log, "How fast" },
        { "sub", "", 0, 1, .4f, Rate::Control, Curve::Lin, "A square below it" },
        { "sub_two", "", 0, 1, 0, Rate::Control, Curve::Lin, "Two octaves below, not one" },
        { "noise", "", 0, 1, 0, Rate::Control, Curve::Lin, "" },
        { "cutoff", "Hz", 16, 20000, 900, Rate::Control, Curve::Log, "" },
        { "resonance", "", 0, 1, .1f, Rate::Control, Curve::Lin, "It sings from about eight marks" },
        { "env_amount", "", -1, 1, .35f, Rate::Control, Curve::Lin, "How far the envelope opens the filter, or closes it: ten octaves at the end" },
        { "follow", "", 0, 1, .6f, Rate::Control, Curve::Lin, "How far the filter follows the keys" },
        { "attack", "s", .001f, 10, .02f, Rate::Control, Curve::Log, "One envelope, for the filter and the loudness" },
        { "decay", "s", .002f, 20, .9f, Rate::Control, Curve::Log, "" },
        { "sustain", "", 0, 1, .6f, Rate::Control, Curve::Lin, "" },
        { "let_go", "s", .002f, 20, .7f, Rate::Control, Curve::Log, "" },
        { "gate", "", 0, 1, 0, Rate::Control, Curve::Lin, "The loudness follows the key alone, and not the envelope" },
        { "lfo", "Hz", .05f, 30, 5, Rate::Control, Curve::Log, "One for all six voices" },
        { "lfo_wait", "s", 0, 4, 0, Rate::Control, Curve::Lin, "How long after a key it comes" },
        { "lfo_pitch", "", 0, 1, 0, Rate::Control, Curve::Lin, "" },
        { "lfo_filter", "", 0, 1, 0, Rate::Control, Curve::Lin, "" },
        { "lfo_loud", "", 0, 1, 0, Rate::Control, Curve::Lin, "" },
        { "wheel", "", 0, 1, 0, Rate::Control, Curve::Lin, "More of it, on the pitch" },
        { "walkers", "", 0, 3, 2, Rate::Control, Curve::Lin, "How many walk beside it: the same sound, a little late" },
        { "late", "ms", .5f, 30, 4.5f, Rate::Control, Curve::Log, "How far behind they walk" },
        { "stride", "ms", 0, 8, 1.8f, Rate::Control, Curve::Lin, "How far to and fro" },
        { "pace", "Hz", .02f, 8, .55f, Rate::Control, Curve::Log, "How often" },
        { "fidget", "ms", 0, .6f, 0, Rate::Control, Curve::Lin, "A small quick step besides, six in a second" },
        { "apart", "", 0, 1, .9f, Rate::Control, Curve::Lin, "How far to the sides they walk" },
        { "company", "", 0, 1, .8f, Rate::Control, Curve::Lin, "How loud they are beside the one who stands" },
        { "volume", "", 0, 1, .7f, Rate::Control, Curve::Lin, "" },
    }, { { "left" }, { "right" }, { "walk1", "Where the first walker is: 1 is 38 ms behind" }, { "walk2", "" }, { "walk3", "" } }, {}, { 10, 1, false, true }, Life::Player, [](const Decl& D, const Json&, double sr, std::string*) -> std::unique_ptr<Unit> {
        auto u = std::make_unique<Promenade>(); u->decl = &D; u->sr = sr; u->reset(); return u; } };
    return d;
}
S88_UNIT(promenade)
} // namespace unit
} // namespace s88
