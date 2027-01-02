// What a monosynth's unit has round its circuit (docs/CLONES.md): the key's pitch and its glide, the gate, when it is over, and
// the way down from the doubled rate its oscillators and filter run at.
#pragma once
#include "Unit.h"
#include "Monos.h"

namespace s88 {
namespace unit {

struct MonoUnit : Unit {
    static constexpr double C4 = 8.03136; // log2 of middle C's hertz
    double pitch = 8, pitchTo = 8, pitchK = 1, over = 0, overTo = 0, quiet = 0, top = 1; bool first = true, gate = false; int tick = 0; double stroll = 0; mono::Drift drift[2]; // (of two oscillators: an own walk each)
   
    analog::Half half; analog::Lead dc; mono::Dice dice;
    static int choice(const float* in, int i, int hi) { return std::min(hi, std::max(0, int(in[i] + .5f))); }
    static bool on(const float* in, int i) { return in[i] >= .5f; }
    // a noise as loud in what can be heard whatever the rate: the faster it is thrown, the wider it is spread
    double root = 1; double white_() { return dice.draw() * root; }
    void rest() { root = std::sqrt(sr / 48000); half.reset(); dc.set(0, analog::TAU * 7, sr); dc.s = 0; first = true; gate = false; quiet = 0; tick = 0; stroll = 0; dice.r = 7; over = overTo = 0; }
    // GLIDE 0 to 1: from nothing to five seconds
    void told(const Block& c, double semitones, double glide) {
        pitchTo = s88m::log2(std::max(1., c.hz)) + semitones / 12; overTo = c.over / 12; pitchK = glide <= 0 ? 1 : analog::step(2.5 * glide * glide * glide, sr / 4); half.calm();
        if (first) { pitch = pitchTo; over = overTo; }
    }
    // every fourth sample
    void slide() { if ((stroll += 4 * 187.5 / sr) >= 1) { stroll -= 1; for (mono::Drift& d : drift) d.run(); } pitch += (pitchTo - pitch) * pitchK; over += (overTo - over) * pitchK; }
    double stepOf(double oct) const { return s88m::exp2(std::clamp(oct, -6., 14.4)) / (2 * sr); }
    double gOf(double oct) const { return tanPi(std::min(.45, s88m::exp2(std::clamp(oct, 2.5, 14.6)) / (2 * sr))); }
    // as it was made, but for what the graph gave it: the first thing a reset does, so that nothing can be forgotten
    template <class U> void anew(U& me) { U made; static_cast<Unit&>(made) = me; me = made; }
    // L: how open its last amplifier is
    void listen(double l) { quiet = !gate && l < 2e-4 ? quiet + 1 / sr : 0; }
    bool done() const override { return !gate && quiet > .05; }
};
// (OUT is worked out at the doubled rate too: an amplifier that bends a bright saw at the plain one folds it back)
// a level that goes where it is told in some ten milliseconds, so that nothing clicks
struct Slew { double v = 0, to = 0; void set(double x, bool now) { to = x; if (now) v = x; } double run(double k = .004) { return v += (to - v) * k; } };
inline In jack(const char* name, const char* tip) { return { name, "", -10, 10, 0, Rate::Audio, Curve::Lin, tip }; }
template <class U> std::unique_ptr<Unit> made(const Decl& D, const Json&, double sr, std::string*) { auto u = std::make_unique<U>(); u->decl = &D; u->sr = sr; u->reset(); return u; }
// CLOCK and RESET, two jacks that hear an edge (docs/RACK-MACHINES.md). With a cord in CLOCK a step is a rise through a half, and the
// song's beat is not looked at; with none, PER steps go to a beat. An edge is heard where it is, and acted on in the next control block
struct ClockJacks {
    double was[2] = { 0, 0 }; int due = 0; bool back = false; long long seen = -1; double since = 0, apart = 6000; // (apart: samples from one step to the next, as it last was)
    void rest() { *this = ClockJacks(); }
    void hear(double clock, double reset) { since += 1; if (clock > .5 && was[0] <= .5) { ++due; if (since > 8) apart = since; since = 0; } if (reset > .5 && was[1] <= .5) back = true; was[0] = clock; was[1] = reset; }
    // how many steps have gone by since this was last asked. STEP of the song: the number it is at, with none in CLOCK
    int steps(bool corded, long long step, double long_) { if (corded) { seen = -1; const int n = due; due = 0; return n; } due = 0; apart = long_; const int n = seen >= 0 && step != seen; seen = step; return n; }
    bool reset() { const bool b = back; back = false; return b; }
};
// a pulse, five thousandths of a second long: what a jack gives for "now"
struct Tick { int left = 0; void go(double sr) { left = std::max(1, int(.005 * sr)); } float run() { if (left <= 0) return 0; --left; return 1; } };
// an input of the panel's
inline In dial(const char* name, const char* unit, float lo, float hi, float def, const char* tip = "", Curve c = Curve::Lin) { return { name, unit, lo, hi, def, Rate::Control, c, tip }; }
inline In span(const char* name, const char* unit, float lo, float hi, float def, const char* tip = "") { return dial(name, unit, lo, hi, def, tip, Curve::Log); }

} // namespace unit
} // namespace s88
