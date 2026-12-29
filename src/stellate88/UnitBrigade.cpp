// BRIGADE (docs/COMPLEX-VOICES.md): a voice made of a bucket-brigade delay line. The line is the oscillator: its end is
// joined to its beginning, and its clock is set so that a sound goes round once in a period of the key. So the clock IS the pitch, there are
// as many pails in the ring as were chosen, and what folds back at a slow clock lands on the note's own partials.
//
// What is modelled, all of it in continuous time, so that the clock may run at any rate beside the engine's (Holters and Parker, 2018):
//   the filter before the line and the one after it, four poles each, worked out exactly at the instant of every tick;
//   the staircase between ticks; what a pail leaves behind for the next, and what it loses while it waits (at a slow clock, more);
//   the compander, which squeezes what goes in and lets it out again, each by a slow meter of its own, so that the line's hiss
//   breathes with the note and a hard stroke pumps.
// The delay of every part at the note's own frequency is taken off the ring, so it is in tune. A second line hears the first: so
// much of a period behind it is a comb that keeps to the key, and a few milliseconds, swaying, an ensemble.
#include "Unit.h"
#include "Coast.h"
#include <complex>

namespace s88 {
namespace unit {
namespace {
using namespace coast;
using C = std::complex<double>;
// (written out: the library's own product asks of every one whether it is infinite)
inline C mul(C a, C b) { return { a.real() * b.real() - a.imag() * b.imag(), a.real() * b.imag() + a.imag() * b.real() }; }
inline C exp_(C a) { const double m = s88m::exp(a.real()); return { m * s88m::cos(a.imag()), m * s88m::sin(a.imag()) }; }
inline C over(C a) { const double n = a.real() * a.real() + a.imag() * a.imag(); return { a.real() / n, -a.imag() / n }; }

struct Pails {
    static constexpr int MOST = 1024;
    float pail[MOST] = {}; int n = 64, at = 0; double wait = 0, period = 1, held = 0, last = 0, corner = 0;
    // two pairs of poles (Butterworth), their weights in the filter before (r) and in the staircase's after it (q); the sound in each
    C p[2], r[2], q[2], x[2], y[2], one[2], tick[2], in[2], out[2];
    void reset() { *this = Pails(); }
    /** the filters at CORNER, radians a sample */
    void filters(double c) {
        if (std::fabs(c - corner) < 1e-6 * c) return;
        corner = c;
        const double a[2] = { 1.9634954084936207, 2.748893571891069 };
        for (int i = 0; i < 2; ++i) p[i] = C(c * s88m::cos(a[i]), c * s88m::sin(a[i]));
        const double all = c * c * c * c;
        for (int i = 0; i < 2; ++i) { const C o = p[1 - i]; C d = mul(p[i] - std::conj(p[i]), mul(p[i] - o, p[i] - std::conj(o))); r[i] = over(d) * all; one[i] = exp_(p[i]); q[i] = mul(r[i], over(p[i])); }
    }
    /** the phase each of the two filters is late by at W radians a sample, and what it leaves of it */
    double late(double w) const { double l = 0; for (int i = 0; i < 2; ++i) for (int s = -1; s < 2; s += 2) { const double re = -p[i].real(), im = w - s * p[i].imag(); l += s88m::atan2(im, re); } return l; }
    double leaves(double w) const { const double u = w / corner, v = u * u * u * u; return 1 / std::sqrt(1 + v * v); }
    /** N pails now: what is in the line stays, spread over them */
    void count(int m) {
        m = std::clamp(m, 4, MOST); if (m == n) return; float old[MOST]; for (int i = 0; i < n; ++i) old[i] = pail[(at + i) % n];
        for (int i = 0; i < m; ++i) { const double position = double(i) * n / m; const int k = int(position); const float f = float(position - k); pail[i] = old[k] + (old[std::min(n - 1, k + 1)] - old[k]) * f; }
        n = m; at = 0;
    }
    /** a tick every PERIOD samples from here */
    void clock(double t) { period = t; if (wait > t) wait = t; for (int i = 0; i < 2; ++i) { tick[i] = exp_(p[i] * period); in[i] = exp_(p[i] * wait); out[i] = exp_(p[i] * (1 - wait)); back[i] = over(tick[i]); undo[i] = over(one[i]); } }
    C back[2], undo[2];
    /** X in, a sample on, what comes out. STAY: what a pail keeps of what it was given; LEFT: what it leaves for the next; HISS: what it adds */
    double run(double v, double stay, double left, double hiss) {
        for (int i = 0; i < 2; ++i) { x[i] = mul(x[i], one[i]) + v; y[i] = mul(y[i], one[i]); }
        while (wait < 1) {
            const double now = 2 * (mul(r[0], mul(x[0], in[0])).real() + mul(r[1], mul(x[1], in[1])).real());
            const double give = pail[at] * stay; pail[at] = float(now + hiss); if (++at >= n) at = 0;
            const double to = give + (last - give) * left; last = give; const double d = to - held; held = to;
            for (int i = 0; i < 2; ++i) { y[i] += mul(q[i], out[i]) * d; in[i] = mul(in[i], tick[i]); out[i] = mul(out[i], back[i]); }
            wait += period;
        }
        wait -= 1; for (int i = 0; i < 2; ++i) { in[i] = mul(in[i], undo[i]); out[i] = mul(out[i], one[i]); }
        return held + 2 * (y[0].real() + y[1].real());
    }
    void calm() { for (int i = 0; i < 2; ++i) for (C* s : { &x[i], &y[i] }) { if (!(std::fabs(s->real()) < 1e6) || !(std::fabs(s->imag()) < 1e6)) { *s = 0; held = last = 0; for (float& f : pail) f = 0; } if (std::fabs(s->real()) + std::fabs(s->imag()) < 1e-18) *s = 0; } if (std::fabs(held) < 1e-18) held = 0; }
};

struct Brigade : Unit {
    enum { Tune, Count_, Leak, Tone, Ring, Bow, Air, Hard, Grit, Over, Breath, Hiss, Droop, Second, Place, Apart, Sway, SwayHz, Attack, Release, Touch, Volume, In_ };
    Pails a, b; Lead dc, dcB; Dice dice; Slide back, bow, second, vol, squeeze, hiss, line, pitch, tone, count, dull, place, apart;
    double round_ = 0, levelB = 0, pace[5] = {}, w = 0, blow = 0, blown = 0, width = 100, meterIn = 0, meterOut = 0, cIn = 1, cOut = 1, dIn = 0, dOut = 0, stay = 1, left = 0, stayB = 1, sway = 0, last = 0, level = 0, quiet = 0, vel = 1, grit = 0, air = 0, breeze = 0, breezeTo = 0, breezeK = 0, side = 1, soft_ = 0, hz_ = 0, lowNoise = 0, drive = 1, slope = 1;
    bool held = false, fresh = true;

    void reset() override {
        a.reset(); b.reset(); dc.s = dcB.s = 0; dcB.set(0, TAU * 12, sr); dice.seed(11); { const double k[5] = { .01, .02, .003, .02, .0004 }; for (int i = 0; i < 5; ++i) pace[i] = paced(k[i], 48000, sr); } mUp = step(.004, sr); mDown = step(.045, sr); for (Slide* q : { &back, &bow, &second, &vol, &squeeze, &hiss, &line, &pitch, &tone, &count, &dull, &place, &apart }) *q = Slide();
        blow = 0; meterIn = meterOut = 0; cIn = cOut = 1; dIn = dOut = 0; round_ = sway = last = level = levelB = quiet = breeze = breezeTo = lowNoise = hz_ = 0; held = false; fresh = true; vel = 1;
    }
    /** what one time round leaves of a sound at V radians a sample */
    double kept(double v, double k, double foot) const { const double q = 1 - k, l = a.leaves(v); return s88m::pow(l * l * stay, 1 + squeeze.to) * k / std::sqrt(1 + q * q - 2 * q * s88m::cos(v)) * v / std::sqrt(v * v + foot * foot); }
    void start(const NoteOn& n) override {
        vel = n.vel; if (n.slur && held) return; if (level < 2e-4) { dice.seed(n.seed); sway = .5 * dice.part(); } if (level < 2e-3) fresh = true; // (nothing sounds: it does not slide from the last key)
        held = true; blow = 1; quiet = 0;
    }
    void control(const Block& c) override {
        const float* in = c.in; const bool f = fresh; fresh = false; held = c.held; const double beat = sr / c.n; auto by = [&](double k) { return paced(k, 3000, beat); };
        const double sing = held ? in[Bow] : 0; bow.set(sing, f); // (first: what is made good below is made good for this)
        if (f && level < 2e-4) { a.reset(); b.reset(); } // (nothing of the last note is left in the pails, or it would come round with this one)
        pitch.set(s88m::log2(std::clamp(c.hz * s88m::exp2(in[Tune] / 12.0), 16., .11 * sr)), f); if (std::fabs(pitch.to - pitch.v) < 1e-7) pitch.v = pitch.to;
        const double hz = s88m::exp2(pitch.run(step(.00353, sr / c.n))), W = TAU * hz / sr, T = sr / hz, half = in[Over] >= .5f ? .5 : 1, touch = 1 - in[Touch] * (1 - vel); side = half < 1 ? -1 : 1; w = W; hz_ = hz;
        // how many pails, and no more than four ticks a sample: past that the clock is far above hearing, and more of them change nothing
        count.set(in[Count_], f); int want = int(std::floor(s88m::exp2(5 + 5. * count.run(by(.1))) * half + .5)); tone.set(in[Tone], f); const double wants = std::min(3 * s88m::exp2(4.2 * tone.run(by(.1)) * (.55 + .45 * touch)), .21 * sr / hz), room = std::max(2., T * half - 5.4 / (wants * W)); if (want > 4 * room) want = a.n <= 4.2 * room && a.n >= 3 * room && !f ? int(a.n) : int(3.8 * room);
        a.count(want);
        // the filters go with the key, and only as high as the clock can carry, unless LEAK lets more of it by
        const double carry = .5 * a.n / half * (.62 + 1.7 * in[Leak] * in[Leak]), open = std::min(wants, carry); line.set(std::max(2.6, open), f); line.run(by(.35));
        a.filters(line.v * W);
        const double smear = left = .02 + .2 * in[Droop], kD = 1 - s88m::exp(-TAU * std::min(8., 2.2 / s88m::pow(std::max(1e-4, double(in[Bow])), .35) * hz / sr)), away = 1 - kD, foot = .04 + .16 * in[Bow], lag = 2 * a.late(W) + s88m::atan2(away * s88m::sin(W), 1 - away * s88m::cos(W)) - s88m::atan2(foot * W, W);
        // (a ring that gives more than it gets would sing on every partial at once, each a little out. What comes round is dulled, so the note alone is given more: the rest is what the stage makes of it)
        dull.set(kD, f); dc.set(0, foot * W * sr, sr);
        // (a stage that leans is a little late as well: bowed, it fell 2 to 11 cents flat, by how hard and by how dark. Measured, and taken off; a
        // struck one, or one let go of, is not touched)
        const double B = bow.v, dusk = std::min(4.6, 88 / (line.v * line.v)), flat = half < 1 ? B * (1.57 + 1.58 * B) + .65 * dusk * B : B * B * (12.46 - 5.08 * B) + dusk * s88m::pow(std::max(B, 1e-9), 1.6), sharper = B < 1e-6 ? 1 : s88m::exp2(-flat / 1200);
        a.clock(std::max(.2, (T * half * sharper - lag / W) / (a.n + .5 + smear))); stay = s88m::exp(-T * half / sr * (1 + 60 * in[Droop] * in[Droop]));
        // round once, and so much is left: what the filters take at the note itself is given back, the compander's share of it too
        const double squeezed = in[Breath]; squeeze.set(squeezed, f); const double ring = held ? double(in[Ring]) : std::min(double(in[Ring]), double(in[Release])), lost = std::max(kept(W, kD, foot * W), kept(2 * W, kD, foot * W)); // (no partial is given more than it brought but the first)
        double g = s88m::exp(-6.9078 * T * half / sr / ring); g += (1 + .03 + .15 * sing - g) * std::min(1., 3 * sing);
        { const double lean = .45 * bow.v, e = 1e-3; slope = (soft(lean + e) - soft(lean - e)) / (2 * e); } // (the stage leans over as it is bowed, and gives back less of what is small: that is made good)
        back.set(side * std::min(12., g / std::max(.05, lost)), f); hiss.set(held ? s88m::pow(10, -4.6 + 3.1 * in[Hiss]) : 0, f); hissK = held ? pace[0] : step(.3 * in[Release], sr); vol.set(in[Volume], f);
        width = std::max(6., T * (1 - .86 * in[Hard] * (.4 + .6 * touch))); blown = 1 / width; grit = in[Grit];
        breezeTo = held ? .5 * double(in[Air]) * in[Air] * touch : 0; breezeK = step(held ? double(in[Attack]) : .06, sr);
        soft_ = step(1 / (TAU * std::min(9000., hz * line.v)), sr);
        // the two meters, each a little slower to fall than to rise, and alike: but the second hears what the first did a time round later
        auto gain = [](double m, double k) { return s88m::exp(k * s88m::log(m + .01)); }; const double nI = gain(meterIn, -squeeze.v), nO = gain(meterOut, squeeze.v); dIn = (nI - cIn) / c.n; dOut = (nO - cOut) / c.n; if (f) { cIn = nI; cOut = nO; dIn = dOut = 0; }
        // the second line: so much of a period behind, and so many milliseconds, swaying
        sway += in[SwayHz] * float(c.n) / sr; sway -= std::floor(sway); place.set(in[Place], f); apart.set(in[Apart], f); const double far = place.run(by(.12)) * T + apart.run(by(.12)) * .001 * sr, moved = far * (1 + .5 * in[Sway] * std::min(1., 1.1 / (1 + .01 * far)) * sine(sway));
        const double top = std::min(.2 * TAU, std::max(3 * W, 2.2 / std::max(1., .18 * moved))); b.filters(top); const double runs = std::max(2., moved - 2 * b.late(W) / W);
        const int nb = std::clamp(int(runs * 2.5), 6, 512); if (f || b.n > 4 * runs || b.n < 1.4 * runs) b.count(nb); b.clock(runs / (b.n + .5)); second.set(in[Second], f);
        a.calm(); b.calm(); for (Lead* q : { &dc, &dcB }) if (!(std::fabs(q->s) < 1e4) || std::fabs(q->s) < 1e-18) q->s = 0;
        for (double* q : { &last, &round_, &meterIn, &meterOut }) if (!(std::fabs(*q) < 100)) *q = 0;
        quiet = held || level > 1.2e-4 || levelB > 1.2e-4 ? 0 : quiet + c.n / sr;
    }
    void end(const float* in, float* o) override {
        const double k = pace[0]; double hit = 0; const double white = dice.draw(); lowNoise += (white - lowNoise) * soft_;
        if (blow > 0) { const double t = 1 - blow, win = sine(.5 * t); hit = (.35 + .65 * vel) * ((1 - grit) * 1.5 * sine(t) + grit * 2.6 * lowNoise * win); blow -= blown; }
        breeze += (breezeTo - breeze) * breezeK;
        // round again, with the stroke and the breath, into a stage that gives way before it clips: what a bowed note leans on
        const double g = back.run(pace[1]), s = bow.run(k), push = 1 + 2 * s, bias = .45 * s; round_ += (last - round_) * dull.run(pace[1]);
        const double x = (soft(push * (g * round_ + hit + breeze * lowNoise + sound(in[In_])) + bias) - soft(bias)) / (push * slope);
        cIn += dIn; cOut += dOut; squeeze.run(pace[2]);
        const double u = 1.6 * soft(x * cIn / 1.6), m = std::fabs(u); meterIn += (m - meterIn) * (m > meterIn ? mUp : mDown);
        const double y = a.run(u, stay, left, hiss.run(hissK) * dice.draw()); const double n = std::fabs(y); meterOut += (n - meterOut) * (n > meterOut ? mUp : mDown);
        last = dc.run(y * cOut);
        const double two = dcB.run(b.run(last, 1, .02, 0)), S = second.run(k), V = 1.7 * vol.run(k) / std::sqrt(1 + .8 * S * S);
        const double e = std::fabs(last); level += (e - level) * (e > level ? pace[3] : pace[4]); const double eB = std::fabs(S * two); levelB += (eB - levelB) * (eB > levelB ? pace[3] : pace[4]);
        o[0] = float(V * soft(last + S * two)); o[1] = float(V * soft(last - S * two)); o[2] = float(last); o[3] = float(two); o[4] = float(level); o[5] = float(s88m::log2(std::max(1e-3, double(a.n)))); o[6] = float(s88m::log2(std::max(1e-3, double(sr / a.period / 1000)))); o[7] = float(s88m::log2(std::max(1e-3, double(hz_)))); o[8] = float(cOut); o[9] = float(sway); o[10] = float(b.n * b.period / sr);
    }
    double mUp = .004, mDown = .0006, hissK = .01;
    bool done() const override { return !held && quiet > .05; }
};
} // namespace

const Decl& brigade() {
    static const Decl d = { "brigade", "A ring of pails: a bucket-brigade line joined end to end, whose clock is the pitch, and a second one that follows it", {
        { "tune", "semitones", -36, 36, 0, Rate::Control, Curve::Lin, "The clock, from the key" },
        { "pails", "", 0, 1, .4f, Rate::Control, Curve::Lin, "How many pails the ring has, 32 to 1024. Few are coarse, and what folds back is heard" },
        { "leak", "", 0, 1, 0, Rate::Control, Curve::Lin, "How much above half the clock the filters let by: it comes back on the note's own partials" },
        { "tone", "", 0, 1, .55f, Rate::Control, Curve::Lin, "How many partials the filters pass, 3 to 55. Those near the top are flat, as a stiff thing's are not" },
        { "ring", "s", .05f, 40, 5, Rate::Control, Curve::Log, "How long a stroke goes round, to a thousandth" },
        { "bow", "", 0, 1, 0, Rate::Control, Curve::Lin, "The ring gives back more than it was given, and sings while the key is down" },
        { "air", "", 0, 1, 0, Rate::Control, Curve::Lin, "Breath blown into it while the key is down" },
        { "hard", "", 0, 1, .4f, Rate::Control, Curve::Lin, "The stroke: a push as long as a period, to a click" },
        { "grit", "", 0, 1, .3f, Rate::Control, Curve::Lin, "How much of the stroke is noise" },
        { "over", "", 0, 1, 0, Rate::Control, Curve::Lin, "Each time round it is turned over: half the ring, and odd partials only" },
        { "breath", "", 0, 1, .6f, Rate::Control, Curve::Lin, "The compander: what it squeezes and lets out again" },
        { "hiss", "", 0, 1, .15f, Rate::Control, Curve::Lin, "What the pails add. The ring tunes it" },
        { "droop", "", 0, 1, .1f, Rate::Control, Curve::Lin, "What they spill and what they leave behind. More at a slow clock" },
        { "second", "", 0, 1, .35f, Rate::Control, Curve::Lin, "The second line: added on the left and taken away on the right" },
        { "place", "period", 0, 4, .29f, Rate::Control, Curve::Lin, "How far behind it is, in periods: a comb that keeps to the key" },
        { "apart", "ms", 0, 20, 0, Rate::Control, Curve::Lin, "And in milliseconds: a chorus" },
        { "sway", "", 0, 1, .2f, Rate::Control, Curve::Lin, "How far its clock goes up and down" },
        { "sway_hz", "Hz", .03f, 9, .5f, Rate::Control, Curve::Log, "How often" },
        { "attack", "s", .002f, 8, .15f, Rate::Control, Curve::Log, "How soon the breath is there" },
        { "release", "s", .03f, 20, .5f, Rate::Control, Curve::Log, "How long it rings on when the key is let go" },
        { "touch", "", 0, 1, .6f, Rate::Control, Curve::Lin, "How much a harder key brightens it" },
        { "volume", "", 0, 1, .7f, Rate::Control, Curve::Lin, "" },
        { "in", "", -1, 1, 0, Rate::Audio, Curve::Lin, "Into the ring, from a cord" },
    }, { { "left" }, { "right" }, { "line", "The ring by itself" }, { "behind", "The second line by itself" }, { "level", "How loud the ring is" }, { "pails", "How many there are now, in doublings" }, { "clock", "Its clock, in octaves over 1 kHz" }, { "note", "What it is tuned to, in octaves over 1 Hz" }, { "lets_out", "What the second half of the compander multiplies by" }, { "sway", "Where the sway is" }, { "gap", "How far behind the second line is, in seconds" } },
    {}, { 14, 1, true, true }, Life::Player, [](const Decl& D, const Json&, double sr, std::string*) -> std::unique_ptr<Unit> { auto u = std::make_unique<Brigade>(); u->decl = &D; u->sr = sr; u->reset(); return u; } };
    return d;
}
S88_UNIT(brigade)
} // namespace unit
} // namespace s88
