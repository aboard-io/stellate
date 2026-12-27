// SPINDRIFT (docs/COMPLEX-VOICES.md): a complex oscillator with no oscillator in it. Its two sources are noise and impulses, each
// blown into a comb: a delay a period long that comes round again, so that only what fits the note is kept, and its response is teeth, one
// to a partial. How long a comb rings is how fine its teeth are: from breath, through glass, to metal. The sound of each comb
// moves the length of the other, which is what a complex oscillator does with frequency, and what comes of it is the same: partials
// beside partials, in step with the note when the combs are, and clangorous when they are not.
//
// The delay of everything in a loop is known at the note's own frequency and taken off its length. Twice the rate.
#include "Unit.h"
#include "Coast.h"

namespace s88 {
namespace unit {
namespace {
using namespace coast;

struct Comb {
    static constexpr int BARS = 6; int MOST = 8192; // (a power of two: a period of 16 Hz and room to move)
    std::vector<float> line; int at = 0; double lp = 0, bars[BARS] = {}, tail = 0; Lead dc; float out = 0;
    // a period less the parts' own share, how much comes round, how soon the top goes, how stiff
    Slide len, back, cut, stiff; double feed = 1, loud = 0, rise = .004, fall = .0004, ease = .004;
    void room(double rate) { rise = paced(.004, 96000, rate); fall = paced(.0004, 96000, rate); ease = rise; MOST = 8192; while (MOST < rate / 16 * 1.3) MOST *= 2; line.assign(size_t(MOST), 0.f); }
    void reset() { std::fill(line.begin(), line.end(), 0.f); at = 0; lp = tail = loud = 0; out = 0; for (double& b : bars) b = 0; dc.s = 0; len = back = cut = stiff = Slide(); }
    void set(double hz, double rate, double ring, double top, double bend, bool over, bool now) {
        const double w = TAU * hz / rate, T = rate / hz, half = over ? .5 : 1, c = 1 - s88m::exp(-TAU * std::min(.4 * rate, top) / rate), q = 1 - c;
        const double a = -std::min(.82, std::max(0., (bend * .42 * T * half / BARS - 1) / (bend * .42 * T * half / BARS + 1))); // (the bars may have so much of the period and no more)
        const double lagLp = s88m::atan2(q * s88m::sin(w), 1 - q * s88m::cos(w)), lagBar = w - 2 * s88m::atan2(a * s88m::sin(w), 1 + a * s88m::cos(w)), lead = s88m::atan2(.04 * w, w);
        // (what is under the note is kept out, a comb has a tooth at nought too; and no partial is given more than it brought)
        dc.set(0, .04 * w * rate, rate); auto kept = [&](double v) { return c / std::sqrt(1 + q * q - 2 * q * s88m::cos(v)) * v / std::sqrt(v * v + .0016 * w * w); }; const double left = std::max({ .9, kept(w), kept((over ? 3 : 2) * w) });
        cut.set(c, now); stiff.set(a, now); len.set(std::clamp(T * half - (lagLp + BARS * lagBar - lead) / w, 2.5, MOST - 8.), now);
        const double g = s88m::exp(-6.9078 * T * half / rate / ring); back.set((over ? -1 : 1) * std::min(1.6, g / left), now); feed = std::sqrt(1 - std::min(.9999999, g * g));
    }
    double read(double d) const {
        const double p = at - d; const int i = int(std::floor(p)); const float f = float(p - i), a = line[size_t((i - 1) & (MOST - 1))], b = line[size_t(i & (MOST - 1))], c = line[size_t((i + 1) & (MOST - 1))], e = line[size_t((i + 2) & (MOST - 1))];
        const float c1 = c - a * (1.f / 3) - b * .5f - e * (1.f / 6), c2 = .5f * (a + c) - b, c3 = (e - a) * (1.f / 6) + .5f * (b - c); return ((c3 * f + c2) * f + c1) * f + b; // (Lagrange, through four of them)
    }
    // X in, its length moved by BY of itself; GRIP: how much is lent it while it is quiet
    double run(double x, double by, double grip) {
        double y = read(std::clamp(len.run(ease) * (1 + by), 2.1, MOST - 6.)); const double c = cut.run(ease), a = stiff.run(ease); lp += (y - lp) * c; y = lp;
        for (double& b : bars) { const double v = y - a * b, u = a * v + b; b = v; y = u; }
        y = dc.run(y); const double m = std::fabs(y); loud += (m - loud) * (m > loud ? rise : fall);
        const double g = back.run(ease) * (1 + grip * (.34 - loud)); line[size_t(at)] = float(soft(x + g * y)); at = (at + 1) & (MOST - 1); return out = float(y), y;
    }
    bool sane() const { double sum = std::fabs(lp) + std::fabs(dc.s) + std::fabs(loud) + std::fabs(double(out)); for (double b : bars) sum += std::fabs(b); return sum < 1e5; }
    void clear() { std::fill(line.begin(), line.end(), 0.f); lp = loud = dc.s = 0; out = 0; for (double& b : bars) b = 0; }
    void calm() { for (double* v : { &lp, &dc.s, &bars[0], &bars[1], &bars[2], &bars[3], &bars[4], &bars[5] }) if (std::fabs(*v) < 1e-18) *v = 0; if (loud < 1e-12) loud = 0; }
};

// an impulse between two samples: a sinc under a window, eight samples long, for every thirty-second of a sample
struct Blips {
    double h[33][8];
    Blips() { for (int k = 0; k < 33; ++k) { double sum = 0; for (int i = 0; i < 8; ++i) { const double x = i - 4 + k / 32., a = 1.5707963267948966 * x; h[k][i] = std::fabs(x) >= 4 ? 0 : (std::fabs(a) < 1e-9 ? 1 : s88m::sin(a) / a) * (.42 + .5 * s88m::cos(x * .7853981633974483) + .08 * s88m::cos(x * 1.5707963267948966)); sum += h[k][i]; } for (double& v : h[k]) v /= sum; } }
};
const Blips& blips() { static const Blips b; return b; }

struct Spindrift : Unit {
    enum { Tune, Breath, Colour, Grain, Pulse, Strike, Ring, Top, Grip, Stiff, Odd, Second, Ring2, Meet, Answer, Pass, Mix, Attack, Decay, Sustain, Release, Touch, Wide, Volume, In_ };
    Comb a, b; Half left, right, halfA, halfB; Dice dice; Swell env; Slide meet, answer, pass, mix, vol, wide, grip, noise, pulse, pitch, apart, tops, press; double tap[8] = {};
    double ph = 0, inc = 0, lp = 0, lp2 = 0, hp = 0, stroke = 0, lickK = .3, near_ = 1, pace = .012, lpK = .5, hpK = .01, often = 1, big = 1, quiet = 0, vel = 1, shake = 1, hzA = 0, hzB = 0, bright = 1, lick = 0, ragged = 0;
    bool held = false, fresh = true; const Blips* blip = &blips();

    void reset() override {
        a.reset(); b.reset(); left.reset(); right.reset(); dice.seed(5); env = Swell(); for (Slide* q : { &meet, &answer, &pass, &mix, &vol, &wide, &grip, &noise, &pulse, &pitch, &apart, &tops, &press }) *q = Slide(); for (double& v : tap) v = 0;
        ph = lp = lp2 = hp = stroke = quiet = lick = 0; pace = paced(.012, 48000, sr); vel = shake = 1; held = false; fresh = true;
    }
    void start(const NoteOn& n) override {
        vel = n.vel; if (n.slur && held) return; if (a.loud + b.loud < 1e-3) { dice.seed(n.seed); ph = 0; fresh = true; } // (nothing sounds: it does not slide from the last key)
        held = true; env.at = 1; stroke = 1; shake = 1 + .15 * dice.draw(); quiet = 0; // (no two strokes are quite the same)
    }
    void control(const Block& c) override {
        const float* in = c.in; const bool f = fresh; fresh = false; held = c.held; const double rate = 2 * sr, touch = 1 - in[Touch] * (1 - vel);
        pitch.set(s88m::log2(std::clamp(c.hz * s88m::exp2(in[Tune] / 12.0), 16., .1 * sr)), f); apart.set(in[Second], f); if (std::fabs(pitch.to - pitch.v) < 1e-7) pitch.v = pitch.to;
        const double hz = hzA = s88m::exp2(pitch.run(step(.0046, sr / c.n))), hz2 = hzB = std::clamp(hz * s88m::exp2(apart.run(step(.008, sr / c.n)) / 12.0), 16., .19 * sr);
        const double high = s88m::log2(hz / 261.63), cap = held ? 1e9 : double(in[Release]);
        tops.set(in[Top], f); tops.run(step(.0032, sr / c.n)); const double top = std::min(.42 * rate, hz * s88m::exp2(1.2 + 6 * tops.v) * (.5 + .5 * touch) * s88m::exp2(-.35 * std::max(0., high)) + 900 * tops.v);
        auto rings = [&](double t) { return std::min(cap, t * s88m::exp2(-.3 * high)); };
        a.set(hz, rate, rings(in[Ring]), top, in[Stiff], in[Odd] >= .5f, f); b.set(hz2, rate, rings(in[Ring2]), top, in[Stiff], false, f);
        env.set(in[Attack], in[Decay], in[Sustain], in[Release], sr); if (!held) env.at = 0;
        // what the noise is: dark to bright, and from a steady hiss to a spark now and then, as strong in all
        const double low = std::min(.4 * rate, 260 * s88m::exp2(6.4 * in[Colour])); lpK = step(1 / (TAU * low), rate); hpK = step(1 / (TAU * std::min(.2 * low, .6 * hz)), rate);
        const double few = std::min(1., s88m::pow(10, -4.2 * in[Grain]) * 96000 / rate), near = step(1 / (TAU * low), 96000); often = few; big = std::min(26., 1 / std::sqrt(few)); // (as many sparks a second at any rate)
        // (a comb with room for the note alone takes in what the length of its ring lets it: made as loud whether it rings long or not)
        noise.set(1.5 * in[Breath] * in[Breath] * touch / std::sqrt(std::max(.02, 4 * lpK)) * (.35 + .65 * std::min(1., 4 * near)), f); pulse.set(double(in[Pulse]) * in[Pulse] * touch, f); inc = hz / rate; ragged = .2 * in[Breath]; near_ = rate / 96000; lickK = paced(.25 + .5 * step(1 / (TAU * low), 96000), 96000, rate); press.set(vel, f);
        bright = in[Strike] * (.35 + .65 * vel) * shake; grip.set(held ? .5 * in[Grip] * in[Grip] : 0, f);
        meet.set(.12 * in[Meet] * in[Meet] * touch, f); answer.set(.12 * in[Answer] * in[Answer] * touch, f); pass.set(in[Pass], f); mix.set(in[Mix], f); vol.set(in[Volume], f); wide.set(in[Wide], f);
        // (each comb is in the other, so a value that is no number in one is soon in all of it: then the whole chain is emptied)
        if (!a.sane() || !b.sane() || !(std::fabs(lp) + std::fabs(lp2) + std::fabs(hp) + std::fabs(lick) < 1e5)) { a.clear(); b.clear(); left.reset(); right.reset(); lp = lp2 = hp = lick = stroke = 0; for (double& v : tap) v = 0; }
        a.calm(); b.calm(); left.calm(); right.calm(); if (std::fabs(lp) < 1e-18) lp = 0; if (std::fabs(hp) < 1e-18) hp = 0;
        quiet = held || a.loud + b.loud > 2.5e-4 ? 0 : quiet + c.n / sr;
    }
    void end(const float* in, float* o) override {
        const double k = pace, E = env.run(), n = noise.run(k) * E, p = pulse.run(.12 * k) * E, m = meet.run(k), r = answer.run(k), s = pass.run(k), x = mix.run(k), G = grip.run(k), side = .5 * wide.run(k), loudness = 4.5 * vol.run(k) * (.6 + .4 * press.run(.25 * k)), into = sound(in[In_]); double L[2], R[2];
        for (int i = 0; i < 2; ++i) {
            // noise: each sample of it is there or is not, by chance
            const uint32_t throw_ = dice.next(); const double white = double(throw_ & 0xffffff) / 16777216. < often ? big * dice.draw() : 0; lp += (white - lp) * lpK; lp2 += (lp - lp2) * lpK; hp += (lp2 - hp) * hpK; const double hiss = 1.25 * (lp2 - hp); // (twice, so that it is dark and does not only lean)
            ph += inc; // (an impulse a period, set down between the samples; the more breath, the less one is like the last)
            if (ph >= 1) { ph -= 1; const double t = 32 * std::min(1., ph / inc), h = 1 + ragged * dice.draw(); const int j = std::min(31, int(t)); const double *a0 = blip->h[j], *a1 = blip->h[j + 1]; for (int q = 0; q < 8; ++q) tap[q] += h * (a0[q] + (a1[q] - a0[q]) * (t - j)); }
            const double tick = tap[0]; for (int q = 0; q < 7; ++q) tap[q] = tap[q + 1]; tap[7] = 0;
            lick += (tick * std::sqrt(near_ / std::max(1e-5, inc)) * .5 - lick) * lickK;
            // the stroke: one turn of the note itself, that swells and is gone, and a little of the noise under it
            double blow = 0; if (stroke > 0) { const double t = 1 - stroke, win = .5 - .5 * sine(t + .25); blow = bright * win * (.5 * sine(t) + .5 * hiss / std::sqrt(big)); stroke -= inc; }
            const double go = n * hiss + p * lick + into;
            const double ya = a.out, yb = b.out; // (what each gave a moment ago is what moves the other)
            const double A = a.run(go * a.feed + blow, r * std::clamp(yb * 2.2, -1., 1.), G), B = b.run((1 - s) * (go * b.feed + blow) + s * .9 * b.feed * (ya * 1.6) + s * .25 * blow, m * std::clamp(ya * 2.2, -1., 1.), G);
            const double wa = (1 - x) * A, wb = x * B; L[i] = soft(loudness * (wa * (1 + side) + wb * (1 - side))); R[i] = soft(loudness * (wa * (1 - side) + wb * (1 + side)));
        }
        o[0] = float(left.down(L[0], L[1])); o[1] = float(right.down(R[0], R[1]));
        o[2] = a.out; o[3] = b.out; o[4] = float(a.loud); o[5] = float(b.loud); o[6] = float(s88m::log2(std::max(1e-3, double(hzA)))); o[7] = float(s88m::log2(std::max(1e-3, double(hzB)))); o[8] = float(E);
    }
    bool done() const override { return !held && quiet > .05; }
};
} // namespace

const Decl& spindrift() {
    static const Decl d = { "spindrift", "Noise and impulses blown into two tuned combs that move one another: breath, bowed glass, metal, and always a note", {
        { "tune", "semitones", -36, 36, 0, Rate::Control, Curve::Lin, "Both combs" },
        { "breath", "", 0, 1, .25f, Rate::Control, Curve::Lin, "Noise blown in while the key is down" },
        { "colour", "", 0, 1, .4f, Rate::Control, Curve::Lin, "The noise, dark to bright" },
        { "grain", "", 0, 1, 0, Rate::Control, Curve::Lin, "A steady hiss, to a spark now and then" },
        { "pulse", "", 0, 1, .3f, Rate::Control, Curve::Lin, "An impulse for each period of the note, as a reed gives" },
        { "strike", "", 0, 1, .2f, Rate::Control, Curve::Lin, "One blow as the key goes down" },
        { "ring", "s", .02f, 30, .6f, Rate::Control, Curve::Log, "How fine the first comb's teeth are: how long it rings at middle C" },
        { "top", "", 0, 1, .35f, Rate::Control, Curve::Lin, "How far up the teeth go before they are worn down" },
        { "grip", "", 0, 1, 0, Rate::Control, Curve::Lin, "The noise takes hold, as a bow or a wet finger does, and the combs sing" },
        { "stiff", "", 0, 1, 0, Rate::Control, Curve::Lin, "The teeth spread as they go up: a bar, a plate" },
        { "odd", "", 0, 1, 0, Rate::Control, Curve::Lin, "Every other tooth of the first is out: a pipe shut at one end" },
        { "second", "semitones", -24, 36, 12, Rate::Control, Curve::Lin, "The second comb, from the first" },
        { "ring2", "s", .02f, 30, .6f, Rate::Control, Curve::Log, "How long the second rings" },
        { "meet", "", 0, 1, 0, Rate::Control, Curve::Lin, "The first moves the second's teeth" },
        { "answer", "", 0, 1, 0, Rate::Control, Curve::Lin, "And the second the first's" },
        { "pass", "", 0, 1, 0, Rate::Control, Curve::Lin, "The second is blown by the first, and no more by the noise" },
        { "mix", "", 0, 1, .4f, Rate::Control, Curve::Lin, "The first, to the second" },
        { "attack", "s", .001f, 8, .05f, Rate::Control, Curve::Log, "How soon the breath is there" },
        { "decay", "s", .01f, 12, 1, Rate::Control, Curve::Log, "How soon it has settled" },
        { "sustain", "", 0, 1, .8f, Rate::Control, Curve::Lin, "To how much" },
        { "release", "s", .03f, 20, .4f, Rate::Control, Curve::Log, "How long they ring on when the key is let go" },
        { "touch", "", 0, 1, .6f, Rate::Control, Curve::Lin, "How much a harder key brightens it" },
        { "wide", "", 0, 1, .5f, Rate::Control, Curve::Lin, "The first to the left and the second to the right" },
        { "volume", "", 0, 1, .7f, Rate::Control, Curve::Lin, "" },
        { "in", "", -1, 1, 0, Rate::Audio, Curve::Lin, "Into both combs, from a cord" },
    }, { { "left" }, { "right" }, { "first", "The first comb by itself" }, { "other", "The second comb by itself" }, { "loud1", "How loud the first is" }, { "loud2", "How loud the second is" }, { "note1", "What the first is tuned to, in octaves over 1 Hz" }, { "note2", "What the second is tuned to" }, { "wind", "How much is being blown" } },
    {}, { 10, 1, true, true }, Life::Player, [](const Decl& D, const Json&, double sr, std::string*) -> std::unique_ptr<Unit> { auto u = std::make_unique<Spindrift>(); u->decl = &D; u->sr = sr; u->a.room(2 * sr); u->b.room(2 * sr); u->reset(); return u; } };
    return d;
}
S88_UNIT(spindrift)
} // namespace unit
} // namespace s88
