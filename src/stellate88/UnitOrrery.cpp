// ORRERY (docs/CLASSICS.md): the twelve-voice machine in which anything moves anything. A voice is two oscillators, noise, the
// filter chip with all of its stages brought out (nineteen shapes), and two amplifiers in a row. Round it stand its movers:
// five envelopes, five LFOs and a vibrato, four ramps, three tracks that bend another mover to a drawn shape, and a lag.
// Twenty routes take any of them, or the hand, to any of thirty-eight places, a mover's own speed and depth among them. On a
// POLY track of twelve voices this is one of them; STACK puts up to six circuits on one key.
//   What moves is worked out every sixteen samples and drawn straight between, as fast again as the machine it is studied
// from; what is heard is run at twice the rate. Where no figure was published, CLASSICS.md says so.
#include "Unit.h"
#include "Expr.h"
#include "Analog.h"
#include <array>
#include <string>

namespace s88 {
namespace unit {
namespace {
using namespace analog;

constexpr int ENVS = 5, LFOS = 5, RAMPS = 4, TRACKS = 3, ROUTES = 20, STACK = 6, SHAPES = 19;
// what can move something. The names are the panel's
enum From { FNone, FEnv, FLfo = FEnv + ENVS, FVib = FLfo + LFOS, FRamp, FTrack = FRamp + RAMPS, FLag = FTrack + TRACKS, FKey, FVel, FPress, FWheel, FBend, FDice, FVoice, FROMS };
// and what can be moved
enum Dest { DNone, DPitch, DFreq1, DFreq2, DWidth1, DWidth2, DVol1, DVol2, DNoise, DFm, DCut, DRes, DDrive, DLoud, DPan, DDetune, DGlide, DVib, DLfoRate, DLfoDepth = DLfoRate + LFOS, DEnvTime = DLfoDepth + LFOS, DEnvDepth = DEnvTime + ENVS, DLagTime = DEnvDepth + ENVS, DESTS };

struct Vco { // saw, pulse and triangle at once, their corners rounded together, set back to the start by another inside a sample
    double ph = 0; bool high = true; Rounded r; double saw = 0, tri = 0, pulse = 0, plain = 0, at = 0; bool wrapped = false;
    void go(double dist, double rest, double step, double d) {
        auto after = [&](double past) { return std::clamp(past / step + rest, 0., 1.); };
        const double was = ph; ph += dist;
        if (was < .5 && ph >= .5 && tri > 0) r.c.bend(after(ph - .5), -8 * step * tri);
        if (high && ph >= d) { high = false; r.c.jump(after(ph - std::max(d, was)), -2 * pulse); }
        if (ph >= 1) {
            ph -= 1; wrapped = true; at = after(ph); r.c.jump(at, -2 * saw); if (tri > 0) r.c.bend(at, 8 * step * tri);
            if (!high && d > 0) { high = true; r.c.jump(at, 2 * pulse); }
            if (high && ph >= d) { high = false; r.c.jump(after(ph - d), -2 * pulse); }
        }
    }
    double run(double step, double d, bool sync, double syncAt) {
        // (driven below nothing it runs backwards, which is its mirror image running forwards)
        if (step < 0) { auto mirror = [&] { ph = 1 - ph; high = !high; saw = -saw; pulse = -pulse; }; mirror(); const double y = run(-step, 1 - d, sync, syncAt); mirror(); return y; }
        step = std::clamp(step, 1e-9, .45); wrapped = false; at = 0;
        if (sync) {
            go(step * (1 - syncAt), syncAt, step, d); r.c.jump(syncAt, -2 * ph * saw);
            if (tri > 0) { if (ph >= .5) r.c.bend(syncAt, 8 * step * tri); r.c.jump(syncAt, (ph < .5 ? -4 * ph : 4 * ph - 4) * tri); }
            if (!high && d > 0) { high = true; r.c.jump(syncAt, 2 * pulse); }
            ph = 0; go(step * syncAt, 0, step, d);
        } else go(step, 0, step, d);
        if ((ph < d) != high) { high = ph < d; r.c.jump(.5, high ? 2 * pulse : -2 * pulse); }
        plain = saw * (2 * ph - 1) + tri * (ph < .5 ? 4 * ph - 1 : 3 - 4 * ph) + pulse * (high ? 1 : -1);
        return r.put(plain) - pulse * (2 * std::clamp(d, 0., 1.) - 1);
    }
};
struct Slide { // a value drawn straight from where it is to where it will be
    double v = 0, by = 0;
    void to(double x, double n, bool now) { if (now) { v = x; by = 0; } else by = (x - v) / n; }
    double go() { return v += by; }
};
struct Env { // delay, attack, decay, sustain, release; LOOP: round again from its attack for as long as the key is down
    enum { Rest, Wait, Up, Down, Off }; int at = Rest; double v = 0, t = 0;
    void on(double delay) { at = delay > 0 ? Wait : Up; t = 0; }
    void off() { if (at != Rest) at = Off; }
    void run(double dt, double delay, double a, double d, double s, double r, bool loop) {
        double left = dt;
        for (int guard = 0; guard < 4 && left > 1e-9; ++guard) switch (at) {
            case Wait: { const double need = delay - t; if (need > left) { t += left; return; } left -= std::max(0., need); at = Up; break; }
            case Up: { // a capacitor on its way to 1.3 times what it is let reach
                const double tau = std::max(3e-4, a) / 1.46634, w = 1.3 - (1.3 - v) * s88m::exp(-left / tau); if (w < 1) { v = w; return; }
                left -= tau * s88m::log((1.3 - v) / .3); v = 1; at = Down; break; }
            case Down: { v = s + (v - s) * s88m::exp(-left * 4 / std::max(1e-3, d)); if (loop && std::fabs(v - s) < .02) { at = delay > 0 ? Wait : Up; t = 0; } return; }
            case Off: v *= s88m::exp(-left * 4 / std::max(1e-3, r)); if (v < 1e-5) { v = 0; at = Rest; } return;
            default: v = 0; return;
        }
    }
};
struct Lfo { double ph = 0, hold = 0, next = 0, v = 0; bool over = false; };

// one circuit: what is heard
struct Circuit {
    Vco a, b; FilterChip chip; StateFilter two; Half half; Lead dc; double tol[6] = {}, wander[2] = {}, wide = 0, turned = 0; uint32_t rng = 1;
    Slide incA, incB, wa, wb, lvA, lvB, noise, fm, oct, k, drive, gain, left, right;
    double draw() { rng = rng * 1664525u + 1013904223u; return double(int32_t(rng)) / 2147483648.; }
    void reset(uint32_t who, double sr) { *this = Circuit(); rng = (who + 1) * 2654435769u; for (int i = 0; i < 8; ++i) draw(); for (double& t : tol) t = draw(); a.ph = .5 + .5 * draw(); b.ph = .5 + .5 * draw(); dc.set(0, TAU * 6, sr); }
};

struct Orrery : Unit {
    enum { Tune, Bend, Wheel, Glide, Spread, Wide, Volume, Stack, Detune,
           Freq1, Fine1, Tri1, Saw1, Pulse1, Width1, Vol1, Freq2, Fine2, Tri2, Saw2, Pulse2, Width2, Vol2, Noise, Sync, Fm, FmTo,
           Cut, Res, Shape, ChipOf, Follow, EnvCut, Drive, Touch, TouchCut,
           E1, L1 = E1 + 7 * ENVS, R1 = L1 + 4 * LFOS, T1 = R1 + RAMPS, LagFrom = T1 + 6 * TRACKS, LagTime, VibRate, VibDepth, M1, COUNT = M1 + 3 * ROUTES };
    Circuit c[STACK]; Env env[ENVS]; Lfo lfo[LFOS], vib; double from[FROMS] = {}, to[DESTS] = {}, ramp[RAMPS] = {}, lag = 0, pitch = 8, dice = 0, vel = .8;
    int who = 0, n = 1; bool gate = false, fresh = true; double quiet = 0, age = 0; uint32_t rng = 1; int kind = 0, shape = 0; bool sync = false, fmFilter = false, fmOn = false, filterMoves = false; const Chip* chip = &CHIP_POLES;

    double draw() { rng = rng * 1664525u + 1013904223u; return double(int32_t(rng)) / 2147483648.; }
    void reset() override {
        for (int i = 0; i < STACK; ++i) c[i].reset(uint32_t(who * 7 + i), sr);
        for (Env& e : env) e = Env(); for (int i = 0; i < LFOS; ++i) lfo[i] = Lfo(); vib = Lfo();
        for (double& x : from) x = 0; for (double& x : to) x = 0; for (double& x : ramp) x = 0; lag = 0; gate = false; fresh = true; quiet = 0; age = 0; rng = 77 + uint32_t(who) * 7919u;
    }
    void start(const NoteOn& note) override {
        const int w = std::max(0, note.voice) % 12; if (w != who) { who = w; for (int i = 0; i < STACK; ++i) c[i].reset(uint32_t(who * 7 + i), sr); rng = 77 + uint32_t(who) * 7919u; fresh = true; }
        vel = note.vel; dice = draw(); quiet = 0; if (note.slur && gate) return;
        gate = true; age = 0; struck = true;
    }
    bool struck = false;

    static double bent(const float* p, double x) { x = std::clamp(x, -1., 1.) * 2 + 2; const int i = std::min(3, int(x)); return p[i] + (p[i + 1] - p[i]) * (x - i); }
    double wave(Lfo& l, int w, double hz, double dt, bool once) {
        const double step = std::min(.5, hz * dt); l.ph += step; bool round = false;
        if (l.ph >= 1) { l.ph -= std::floor(l.ph); round = true; if (once) l.over = true; }
        if (round) { l.hold = l.next; l.next = draw(); }
        const double p = l.over ? 0 : l.ph;
        switch (w) {
        case 0: return p < .25 ? 4 * p : p < .75 ? 2 - 4 * p : 4 * p - 4;             // triangle, from nothing upward
        case 1: return 2 * p - 1; case 2: return 1 - 2 * p; case 3: return p < .5 ? 1 : -1; // rising, falling, square
        case 4: return l.hold;                                                        // a new height each time round
        default: { const double s = p * p * (3 - 2 * p); return l.hold + (l.next - l.hold) * s; } // and the same, wandering
        }
    }
    double gOf(double oct) const { return tanPi(std::min(.42, s88m::exp2(std::clamp(oct, 3., 14.6)) / (2 * sr))); }

    void control(const Block& b) override {
        const float* in = b.in; auto on = [&](int i) { return in[i] >= .5f; }; auto sw = [&](int i, int hi) { return std::clamp(int(in[i] + .5f), 0, hi); };
        const double dt = b.n / sr; const bool now = fresh;
        if (b.held && !gate) { gate = true; struck = true; quiet = 0; age = 0; }
        if (struck) { struck = false; for (int i = 0; i < ENVS; ++i) env[i].on(in[E1 + 7 * i]); for (int i = 0; i < LFOS; ++i) if (int s = sw(L1 + 4 * i + 2, 2)) { lfo[i].ph = 0; lfo[i].over = false; lfo[i].hold = draw(); lfo[i].next = draw(); (void)s; } }
        if (!b.held && gate) { gate = false; for (Env& e : env) e.off(); }
        // ---- the movers, each from where the routes had it a moment ago
        auto times = [&](int d) { return s88m::exp2(-4 * std::clamp(to[d], -2., 2.)); };
        const double p0 = s88m::log2(std::max(1., b.hz));
        for (int i = 0; i < ENVS; ++i) { const float* e = in + E1 + 7 * i; const double t = times(DEnvTime + i); env[i].run(dt, e[0] * t, e[1] * t, e[2] * t, e[3], e[4] * t, e[6] >= .5f); from[FEnv + i] = env[i].v * std::clamp(e[5] + to[DEnvDepth + i], 0., 2.); }
        for (int i = 0; i < LFOS; ++i) {
            const float* l = in + L1 + 4 * i; const int s = sw(L1 + 4 * i + 2, 2), w = sw(L1 + 4 * i + 1, 5); const double hz = std::min(200., l[0] * s88m::exp2(5 * to[DLfoRate + i]));
            if (now && s == 0) { lfo[i].ph = b.song.time * hz; lfo[i].ph -= std::floor(lfo[i].ph); lfo[i].hold = draw(); lfo[i].next = draw(); } // (one that is free is where the machine's clock is, so that the voices agree)
            else if (s == 0 && to[DLfoRate + i] == 0) { double d = b.song.time * hz - lfo[i].ph; d -= std::round(d); lfo[i].ph += .02 * d; lfo[i].ph -= std::floor(lfo[i].ph); }
            from[FLfo + i] = wave(lfo[i], w, hz, dt, s == 2) * std::clamp(l[3] + to[DLfoDepth + i], 0., 2.);
        }
        from[FVib] = wave(vib, 0, in[VibRate], dt, false);
        age += dt; for (int i = 0; i < RAMPS; ++i) from[FRamp + i] = std::min(1., age / std::max(1e-3, double(in[R1 + i])));
        from[FKey] = std::clamp((p0 - 8.0313) / 5, -1., 1.); from[FVel] = vel; from[FPress] = b.expr ? b.expr->now.press : 0; from[FWheel] = in[Wheel]; from[FBend] = in[Bend] / 7.; from[FDice] = dice; from[FVoice] = who / 5.5 - 1;
        for (int i = 0; i < TRACKS; ++i) { const float* t = in + T1 + 6 * i; from[FTrack + i] = bent(t + 1, from[std::clamp(int(t[0] + .5f), 0, FROMS - 1)]); }
        { const double x = from[sw(LagFrom, FROMS - 1)], t = in[LagTime] * times(DLagTime); lag = now || t < 1e-4 ? x : lag + (x - lag) * step(t / 3, 1 / dt); from[FLag] = lag; }
        // ---- the routes
        for (double& x : to) x = 0;
        for (int i = 0; i < ROUTES; ++i) { const float* m = in + M1 + 3 * i; const int f = sw(M1 + 3 * i, FROMS - 1), d = sw(M1 + 3 * i + 1, DESTS - 1); if (f && d && m[2] != 0) to[d] += from[f] * m[2]; }
        // ---- and the circuits they move
        const double gl = in[Glide] + to[DGlide]; pitch = now || gl <= 0 ? p0 : pitch + (p0 - pitch) * step(1.6 * gl * gl * gl, 1 / dt);
        // (a pitch is moved by the square of what comes, so that a cent and four octaves are both to be had)
        auto oct = [](double x) { return 4 * x * std::fabs(x); };
        const double vd = in[VibDepth] + to[DVib], all = pitch + (in[Tune] + in[Bend]) / 12. + .5 * vd * std::fabs(vd) * from[FVib] + oct(to[DPitch]), spread = in[Spread], sep = std::max(0., in[Detune] + to[DDetune]);
        n = sw(Stack, STACK); if (n < 1) n = 1;
        shape = sw(Shape, SHAPES - 1); kind = shape >= poleModes; const int make = sw(ChipOf, 2); chip = make == 1 ? &CHIP_CLEAN : make == 2 ? &CHIP_ROUND : &CHIP_POLES;
        sync = on(Sync); fmFilter = on(FmTo);
        const double res = std::clamp(in[Res] + to[DRes], 0., 1.), k = kind ? StateFilter::damping(res) : (POLES[shape].first ? 4 : 6.8) * s88m::pow(std::max(1e-6, res / .82), 1.25); // (three poles need 8 to sing: nearer the top of the knob than four)
        const double cut = s88m::log2(double(in[Cut])) + in[Follow] * (pitch - 8.0313) + 10 * in[EnvCut] * env[0].v * (1 - in[TouchCut] * (1 - vel)) + 8 * to[DCut];
        const double drv = std::max(0., in[Drive] * (1 + to[DDrive])), loud = env[1].v * std::max(0., 1 + to[DLoud]) * (1 - in[Touch] * (1 - vel * vel)), fm = std::clamp(in[Fm] + to[DFm], 0., 1.);
        fmOn = fm > 0 || c[0].fm.v > 1e-9; const double sum = std::sqrt(1. / n);
        for (int i = 0; i < n; ++i) {
            Circuit& q = c[i]; const double N = b.n, at = n > 1 ? 2. * i / (n - 1) - 1 : 0, sp = spread;
            for (double& w : q.wander) w += .003 * q.draw() - .0001 * w;
            const double stack = at * sep * sep * .5 / 12, k1 = all + stack + (in[Freq1] - 24 + in[Fine1]) / 12. + oct(to[DFreq1]) + (10 * q.wander[0] + 6 * sp * q.tol[0]) / 1200, k2 = all + stack + (in[Freq2] - 24 + in[Fine2]) / 12. + oct(to[DFreq2]) + (10 * q.wander[1] + 6 * sp * q.tol[1]) / 1200;
            q.incA.to(s88m::exp2(std::clamp(k1, -5., 14.5)) / (2 * sr), N, now); q.incB.to(s88m::exp2(std::clamp(k2, -5., 14.5)) / (2 * sr), N, now);
            q.a.tri = on(Tri1); q.a.saw = on(Saw1); q.a.pulse = on(Pulse1); q.b.tri = on(Tri2); q.b.saw = on(Saw2); q.b.pulse = on(Pulse2);
            q.wa.to(in[Width1] + .5 * to[DWidth1] + .015 * sp * q.tol[2], N, now); q.wb.to(in[Width2] + .5 * to[DWidth2] + .015 * sp * q.tol[3], N, now);
            q.lvA.to(.5 * std::clamp(in[Vol1] + to[DVol1], 0., 1.), N, now); q.lvB.to(.5 * std::clamp(in[Vol2] + to[DVol2], 0., 1.), N, now); { const double z = std::clamp(in[Noise] + to[DNoise], 0., 1.); q.noise.to(.7 * z * z, N, now); }
            q.fm.to(fm * fm, N, now); q.k.to(kind ? k * (1 + .1 * sp * q.tol[4]) : k * (1 + .12 * sp * q.tol[4]), N, now); q.drive.to(drv, N, now);
            q.oct.to(gOf(cut + .14 * sp * q.tol[5] + (kind ? 0 : (make == 2 ? -.015 : make == 1 ? .03 : .178) * std::clamp(k - 4, 0., 1.4))), N, now); q.turned = cut + .14 * sp * q.tol[5];
            q.gain.to(loud * sum, N, now);
            const double place = std::clamp(in[Wide] * (n > 1 ? at : ((who * 5) % 12) / 5.5 - 1) + to[DPan], -1., 1.) * .785398 + .785398; q.left.to(1.41421 * s88m::cos(place), N, now); q.right.to(1.41421 * s88m::sin(place), N, now);
            if (!q.chip.sane() || !q.two.sane()) q.half.reset(); q.half.calm();
        }
        level = in[Volume]; fresh = false;
    }
    double level = 1, over[2] = {};
    void end(const float*, float* o) override {
        double L = 0, R = 0; const Chip& ch = *chip; const analog::Shape& mix = POLES[kind ? 0 : shape];
        for (int i = 0; i < n; ++i) {
            Circuit& q = c[i]; const double ia = q.incA.go(), ib = q.incB.go(), wa = q.wa.go(), wb = q.wb.go(), la = q.lvA.go(), lb = q.lvB.go(), ns = q.noise.go(), fm = q.fm.go(), g0 = q.oct.go(), k = q.k.go(), dr = q.drive.go(), gn = q.gain.go(), pl = q.left.go(), pr = q.right.go(), white = q.draw(); double y[2];
            for (int h = 0; h < 2; ++h) {
                const double b = q.b.run(ib, wb, false, 0); double step = ia, g = g0;
                if (fmOn) { if (fmFilter) g = std::min(3., g0 * s88m::exp2(4 * fm * q.b.plain)); else step = ia * (1 + 6 * fm * q.b.plain); }
                const double a = q.a.run(step, wa, sync && q.b.wrapped, q.b.at), x = dr * (la * a + lb * b + ns * white * .8) + 1e-5 * white;
                if (kind) { q.two.run(1.2 * x, g, k); y[h] = shape == 18 ? 1.3 * q.two.band : q.two.at(.5 * (shape - 15)); }
                else y[h] = q.chip.run(x, g, k, ch, mix);
                y[h] = soft(1.1 * gn * y[h]); // (the two amplifiers, one after the other)
            }
            const double z = q.dc.run(q.half.down(y[0], y[1])); L += pl * z; R += pr * z;
        }
        if (!gate) quiet = c[0].gain.v < 1e-4 && c[0].gain.v + 16 * c[0].gain.by < 1e-4 ? quiet + 1 / sr : 0;
        o[0] = float(level * L); o[1] = float(level * R);
    }
    bool done() const override { return !gate && quiet > .05; }
};

// (its inputs are many and alike: their names are kept here, where a Decl can point at them)
struct Names { std::vector<std::string> all; const char* add(std::string s) { all.push_back(std::move(s)); return all.back().c_str(); } Names() { all.reserve(256); } };
std::vector<In> inputs() {
    static Names N; std::vector<In> v; auto add = [&](const std::string& n, const char* u, float lo, float hi, float d, Curve c = Curve::Lin, const char* what = "") { v.push_back({ N.add(n), u, lo, hi, d, Rate::Control, c, what }); };
    add("tune", "semitones", -2, 2, 0, Curve::Lin, "The whole machine"); add("bend", "semitones", -7, 7, 0, Curve::Lin, "The pitch wheel"); add("wheel", "", 0, 1, 0, Curve::Lin, "The other wheel: it moves what a route takes it to"); add("glide", "", 0, 1, 0, Curve::Lin, "Each voice from its last note to its next");
    add("spread", "", 0, 1, .3f, Curve::Lin, "How unlike each other the voices are"); add("wide", "", 0, 1, .5f, Curve::Lin, "How far apart the voices stand"); add("volume", "", 0, 1, .7f); add("stack", "", 1, STACK, 1, Curve::Lin, "How many circuits a key sounds"); add("detune", "", 0, 1, .4f, Curve::Lin, "How far apart a stack is tuned: half a semitone either way at the top");
    for (int i = 1; i <= 2; ++i) { const std::string k = std::to_string(i); add("freq" + k, "semitones", 0, 60, 24, Curve::Lin, "Semitones up from its lowest; 24 is the key's own pitch"); add("fine" + k, "semitones", -1, 1, i == 1 ? 0 : .06f); add("tri" + k, "", 0, 1, 0); add("saw" + k, "", 0, 1, 1); add("pulse" + k, "", 0, 1, 0); add("width" + k, "", 0, 1, .5f, Curve::Lin, "How long the pulse is up"); add("vol" + k, "", 0, 1, .8f); }
    add("noise", "", 0, 1, 0); add("sync_1", "", 0, 1, 0, Curve::Lin, "Oscillator 1 starts again each time 2 does"); add("fm", "", 0, 1, 0, Curve::Lin, "Oscillator 2, as it runs, moves the first or the filter"); add("fm_to", "", 0, 1, 0, Curve::Lin, "Off: oscillator 1. On: the filter");
    add("cutoff", "Hz", 16, 24000, 1200, Curve::Log); add("resonance", "", 0, 1, .1f, Curve::Lin, "The four-pole shapes sing from about eight marks"); add("shape", "", 0, SHAPES - 1, 0, Curve::Lin, "Low 24, 18, 12, 6; high 18, 12, 6; band 12, 6; notch; phase; high 12, high 18, notch and phase, each through a low 6; then the two-pole filter's low, notch, high and band");
    add("chip", "", 0, 2, 0, Curve::Lin, "Which chip the four-pole shapes are made from: its own, a cleaner one, a rounder one"); add("follow", "", 0, 2, .5f, Curve::Lin, "The filter follows the keys: 1 is all the way"); add("env_cut", "", -1, 1, .3f, Curve::Lin, "How far envelope 1 opens the filter: ten octaves at the top"); add("drive", "", 0, 4, 1, Curve::Lin, "How hard the filter is driven");
    add("touch", "", 0, 1, .4f, Curve::Lin, "How much a harder touch is louder"); add("touch_cut", "", 0, 1, .3f, Curve::Lin, "How much a harder touch opens the filter further");
    for (int i = 1; i <= ENVS; ++i) { const std::string k = "env" + std::to_string(i) + "_"; add(k + "delay", "s", 0, 10, 0); add(k + "attack", "s", .001f, 30, .004f, Curve::Log); add(k + "decay", "s", .004f, 30, .8f, Curve::Log); add(k + "sustain", "", 0, 1, i == 2 ? .8f : .4f); add(k + "release", "s", .004f, 30, .5f, Curve::Log); add(k + "depth", "", 0, 1, 1); add(k + "loop", "", 0, 1, 0, Curve::Lin, "Round again for as long as the key is down"); }
    for (int i = 1; i <= LFOS; ++i) { const std::string k = "lfo" + std::to_string(i) + "_"; const float rate[LFOS] = { 5, .3f, .11f, 1, 7 }; add(k + "rate", "Hz", .01f, 60, rate[i - 1], Curve::Log); add(k + "wave", "", 0, 5, 0, Curve::Lin, "Triangle, rising, falling, square, steps, wandering"); add(k + "start", "", 0, 2, 0, Curve::Lin, "Free, all voices together; again at each key; once at each key"); add(k + "depth", "", 0, 1, 1); }
    for (int i = 1; i <= RAMPS; ++i) add("ramp" + std::to_string(i), "s", .01f, 60, i == 1 ? 1.f : float(4 * i), Curve::Log, "From nothing to all of it, once at each key");
    for (int i = 1; i <= TRACKS; ++i) { const std::string k = "track" + std::to_string(i) + "_"; add(k + "from", "", 0, FROMS - 1, FKey, Curve::Lin, "What it bends"); for (int p = 0; p < 5; ++p) add(k + std::to_string(p + 1), "", -1, 1, -1 + .5f * float(p)); }
    add("lag_from", "", 0, FROMS - 1, FWheel, Curve::Lin, "What it slows"); add("lag_time", "s", 0, 10, .3f); add("vib_rate", "Hz", .1f, 20, 5.4f, Curve::Log); add("vib", "", 0, 1, 0, Curve::Lin, "Vibrato, half an octave either way at the top");
    for (int i = 1; i <= ROUTES; ++i) { const std::string k = "m" + std::to_string(i) + "_"; add(k + "from", "", 0, FROMS - 1, 0, Curve::Lin, "What moves"); add(k + "to", "", 0, DESTS - 1, 0, Curve::Lin, "What is moved"); add(k + "amount", "", -1, 1, 0); }
    return v;
}
} // namespace

const Decl& orrery() {
    static const Decl d = { "orrery", "The twelve-voice machine: two oscillators, nineteen shapes of filter, and seventeen movers that move the sound and one another", inputs(), { { "left" }, { "right" } }, {}, { 16, 1, false, true }, Life::Player, [](const Decl& D, const Json& c, double sr, std::string* why) -> std::unique_ptr<Unit> {
        static_assert(Orrery::COUNT <= maxIn, "more inputs than a unit has"); auto u = std::make_unique<Orrery>(); u->decl = &D; u->sr = sr; (void)c; (void)why; u->reset(); return u; } };
    return d;
}
S88_UNIT(orrery)
} // namespace unit
} // namespace s88
