// SHOUT (docs/WILD.md): one person who yells a word, with a mouth that can be held to things. Sing it into a piano and the
// strings push back on the throat. The folds are worked out as a flow: how long they stay open, how sharply they shut and how
// loud they are all follow from EFFORT. ROUGH is folds pushed past where they repeat (Shout.cpp has the mechanism). The
// climb into the note and the fall out of it are the middle of 43 recorded shouts (tools/wild/shouts.mjs).
#include "UnitThroat.h"
#include "WildWords.h"

namespace s88 {
namespace unit {
namespace {
using s88::wild::WORDS; using s88::wild::nWords; using s88::wild::Word; using s88::wild::Part;

struct Dice { uint32_t s = 1; double uni() { s ^= s << 13; s ^= s >> 17; s ^= s << 5; return s * (1.0 / 4294967296.0); } double bi() { return 2 * uni() - 1; } };

struct Shout : Unit {
    enum { Push, Effort, Tune, Word_, Size, Rough, Breath, Scoop, Fall, Pace };
    Throat t; Dice d;
    double ph = 0, inc = 0, cycT = 1, cycA = 1, x = .6, mean = .6, oq = .6, tilt = 0, tiltK = 1, amp = 0, dAmp = 0, air = 0, dAir = 0, hiss = 0, map = 2.85, jit = 0, shim = 0;
    double F[3] = {}, voice = 0, breath = 0, at = 0, sank = 0, climb = 1, vel = 1, lungs = 0, wander = 0, sway = 0, area = 0;
    int word = 0, part = 0; bool on = false, held = false, first = true;
    bool prepare() { t.prepare(sr, 1.2 * 345 / 4e-4); return true; }
    double nominalY(int) const override { return t.nominalY(); }
    void reset() override { t.rest(); ph = tilt = amp = air = hiss = voice = breath = at = sank = lungs = wander = sway = 0; dAmp = dAir = 0; cycT = cycA = climb = 1; x = mean = .6; on = false; first = true; effort[0] = 0; line[0] = { 0, 1e-6 }; }
    void start(const NoteOn& n) override {
        d.s = (n.seed * 2654435761u) | 1u; for (int i = 0; i < 4; ++i) d.uni();
        vel = n.vel; on = true; at = 0; part = n.slur ? part : 0; sank = 0; climb = .6 + .8 * d.uni(); first = first || !n.slur;
    }
    void control(const Block& c) override {
        t.bank.still();
        const double dt = c.n / sr, pace = c.in[Pace];
        word = std::min(nWords - 1, std::max(0, int(c.in[Word_] + .5f)));
        const Word& w = WORDS[word];
        held = c.held;
        double v = 0, b = 0;
        if (on) {
            at += dt * 1000 * pace;
            part = std::min(part, w.n - 1);
            while (at >= w.p[part].ms) { if (part == w.hold && held) { at = w.p[part].ms; break; } at -= w.p[part].ms; if (++part >= w.n) { on = false; part = w.n - 1; break; } }
            if (on) { v = w.p[part].voice; b = w.p[part].breath; }
            const Part& q = w.p[part]; const double k = first ? 1 : 1 - s88m::exp(-dt * pace / .022);
            F[0] += (q.f1 - F[0]) * k; F[1] += (q.f2 - F[1]) * k; F[2] += (q.f3 - F[2]) * k; first = false;
        }
        voice += (v - voice) * (1 - s88m::exp(-dt * pace / (v > voice ? .010 : .030))); breath += (b - breath) * (1 - s88m::exp(-dt * pace / .008));
        // pitch: a climb, a fall once the word is on its way out, and never quite still
        climb *= s88m::exp(-dt / .085);
        if (part > w.hold || !held) sank += (1 - sank) * (1 - s88m::exp(-dt * pace / .075));
        wander += (d.bi() - wander) * std::min(1.0, dt * 14); sway += (d.bi() - sway) * std::min(1.0, dt * 3);
        const double hz = std::min(.25 * sr, std::max(20.0, c.hz * s88m::exp2((c.in[Tune] - c.in[Scoop] * climb - c.in[Fall] * 1.25 * sank + .35 * wander) / 12)));
        inc = hz / sr;
        const double e = std::min(1.0, std::max(0.0, c.in[Effort] * (.55 + .45 * vel) + .12 * sway + .15 * std::min(1.0, std::max(0.0, lungs)))), r = c.in[Rough];
        oq = .74 - .36 * e;
        tiltK = 1 - s88m::exp(-2 * 3.14159265358979 * std::min(.4 * sr, 600 * s88m::exp2(2.9 * e)) / sr);
        map = 2.85 + 1.08 * r; jit = .003 + .014 * r; shim = .02 + .08 * r;
        // the throat: a raised voice opens the jaw, and its third to fifth resonances draw together
        const double s = c.in[Size], ring = .3 + .7 * e;
        t.hz[0] = std::max(F[0] * s * (1 + .30 * std::max(0.0, e - .25) / .75), std::min(hz * 1.02, 1500.0));
        t.hz[1] = std::max(F[1] * s, t.hz[0] * 1.18); t.hz[2] = std::max(F[2] * s * (1 - .03 * e), t.hz[1] * 1.12);
        t.hz[3] = std::max((3500 - 480 * ring) * s, t.hz[2] * 1.1); t.hz[4] = std::max((4400 - 850 * ring) * s, t.hz[3] * 1.1);
        t.wide[0] = 85 + .09 * t.hz[0]; t.wide[1] = 80 + .035 * t.hz[1]; t.wide[2] = 90 + .03 * t.hz[2]; t.wide[3] = 160; t.wide[4] = 220;
        t.shape(5, 1000 * s);
        const double level = s88m::exp2(-3.2 * (1 - e)), top = 5.5e-4;
        dAmp = (top * level * voice - amp) / c.n;
        dAir = (top * c.in[Breath] * (.9 * breath * (.3 + .7 * level) + level * voice * (1.9 + .5 * (1 - e) * (1 - e) + .6 * r)) - air) / c.n;
        line[0].Y = t.Y(); lineMoved = true;
    }
    static double opened(double p, double oq) { const double u = std::min(1.0, p / oq); return 6.75 * oq * u * u * u * (1 / 3.0 - u / 4); } // (the flow's total to a point in the cycle)
    void begin(const float* in) override {
        const double push = std::min(6.0, std::max(-6.0, double(in[Push])));
        lungs += (push - lungs) * .002;
        amp += dAmp; air += dAir;
        const double blow = std::min(3.0, std::max(0.0, 1 + .8 * push)), step = inc * (1 + .04 * std::max(-2.0, std::min(2.0, push))) / cycT;
        double p = ph + step, sum;
        if (p < 1) sum = opened(p, oq) - opened(ph, oq);
        else {
            sum = (opened(1, oq) - opened(ph, oq));
            const double wasA = cycA;
            x = std::min(.98, std::max(.02, map * x * (1 - x))); mean += (x - mean) * .04;
            const double dev = x - mean;
            cycT = std::min(1.5, std::max(.6, 1 + .45 * dev + jit * d.bi())); cycA = std::min(1.8, std::max(.1, 1 + .9 * dev + shim * d.bi()));
            p -= 1; sum = (sum * wasA + opened(p, oq) * cycA) / cycA;
        }
        ph = p;
        const double flow = amp * blow * cycA * sum / std::max(1e-6, step);
        tilt += (flow - tilt) * tiltK;
        const double open = ph < oq ? ph / oq : 0, white = d.bi();
        hiss += (white - hiss) * .75;
        line[0].f0 = t.free(tilt + (white - hiss) * air * blow * (.35 + 4 * open * open * (1 - open)));
    }
    void end(const float*, float* out) override {
        out[0] = t.speak(effort[0], books) * 14; out[1] = float(ph < oq ? 1 - 2 * ph / oq : -1);
    }
    double energy() const override { return t.energy(); }
    double work() const override { return t.src; }
    double lost() const override { return t.bank.lost; }
    bool done() const override { return !on && voice < 1e-4 && breath < 1e-4; }
};

} // namespace

const Decl& shout() {
    static const Decl d { "shout", "One person yelling a word, with a mouth that can be held to things",
        { { "push", "", -4, 4, 0, Rate::Audio, Curve::Lin, "On the lungs: a kick can shout" },
          { "effort", "", 0, 1, .8f, Rate::Control, Curve::Lin, "From a murmur to a yell" },
          { "tune", "semitones", -48, 48, 0, Rate::Control, Curve::Lin, "From the note" },
          { "word", "", 0, float(nWords - 1), 1, Rate::Control, Curve::Lin, "AH YEAH HEY GO HO WOO OI YO HUH NO WHOA UP" },
          { "size", "times", .6f, 1.8f, 1, Rate::Control, Curve::Log, "The throat: a giant's, a man's, a child's" },
          { "rough", "", 0, 1, .3f, Rate::Control, Curve::Lin, "Folds overblown: cycles in pairs, then none alike" },
          { "breath", "", 0, 2, 1, Rate::Control, Curve::Lin, "The air heard in it" },
          { "scoop", "semitones", 0, 12, 2.8f, Rate::Control, Curve::Lin, "The climb into the note" },
          { "fall", "semitones", 0, 24, 5.3f, Rate::Control, Curve::Lin, "The drop as it ends" },
          { "pace", "times", .25f, 4, 1, Rate::Control, Curve::Log, "How fast the word is said" } },
        { { "sound", "What it gives the air" }, { "folds", "A ramp for each opening of the folds" } },
        { { "mouth", Domain::Acoustic, Role::Line, "The lips" } },
        { 5, 1, true }, Life::Note,
        [](const Decl& decl, const Json&, double sr, std::string*) -> std::unique_ptr<Unit> { auto u = std::make_unique<Shout>(); u->decl = &decl; u->sr = sr; u->prepare(); u->reset(); return u; } };
    return d;
}

S88_UNIT(shout)

} // namespace unit
} // namespace s88
