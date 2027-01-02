// TELLTALE (docs/RACK-MACHINES.md): one oscillator, a ladder, and a story of up to 32 steps that it tells again and again while a key is down.
// Each time round it gets some of it wrong: a note becomes its neighbour in the scale, or itself an octave away, two change places, one is
// left out, or one it had left out comes back; and now and then it remembers what was written. The telling with a number N is the
// same telling whenever it is asked for: it is worked out from what is written, a seed and N. So a song is the same twice, and a telling that
// is liked can be kept by its number. ECHO gives what was said so many steps ago, for another voice to say after it.
#include "MonoUnit.h"

namespace s88 {
namespace unit {
namespace {
using namespace mono;

struct Telltale : MonoUnit {
    static constexpr int N = 32, TELLINGS = 64;
    enum { Tune, Bend, Glide, Wave, Width, Sub, Noise, Drive, LfoRate, LfoShape, LfoPitch, LfoWidth, LfoCut, Cut, Res, High, Env, EnvPitch, Keys, A, D, S, R, Open, AccentBy, Volume, Run, Clock, Swing, Steps, Gate, Retell, Seed, Keep, Echo, P1, How1 = P1 + N, ClockIn = How1 + N, ResetIn };
    enum { Rest, Note, Hard, Tie, Twice, Thrice };
    struct Step { float p = 0; int how = Rest; bool operator==(const Step& o) const { return p == o.p && how == o.how; } };
    struct Said { double p = 0; int how = Rest; };

    Vco v; Divider sub; TransistorLadder ladder; Contour env; Slow lfo; ClockJacks clock; Tick ticked, round_; Slew saw, sq, low, nz, k, hi, vol, wd, dr, opens, hard;
    Step written[N], tale[N]; int count = 0, telling = -1; uint32_t seed = 0; uint16_t scale = 0; int key = 0, root_ = 0; float retell = -1;
    Said said[N]; int last = 0, step = -1; double age = 0, inc = 0, to = 0, base = 9, baseTo = 9, cut = 9, eA = 0, eP = 0, kf = 0, lp = 0, lw = 0, lc = 0, seq = 0, seqTo = 0, lfoStep = 0, shut = 1, inK = .05, outK = .001, vel = 1, gateLong = .5; bool fresh = false, held = false, waits = false, open = false, turning = true, square = false; double echoP = 0, echoG = 0, gateNow = 0, sus = 1; int echo = 0;

    void reset() override {
        anew(*this); rest(); v = Vco(); sub = Divider(); drift[0].reset(311, 2.5); drift[1].reset(313, 2); ladder = TransistorLadder(); ladder.lean = .05; ladder.fb.set(0, TAU * 12, 2 * sr); env = Contour(); lfo = Slow(); lfo.d.r = 77; clock.rest(); ticked = round_ = Tick(); telling = -1; retell = -1; step = -1; last = 0; shut = 1; for (Said& q : said) q = Said();
    }
    void start(const NoteOn& n) override { if (!gate || !n.slur || !turning) fresh = true; gate = true; quiet = 0; vel = n.vel; }

    // ---- the story. P moved up or down the song's scale by one
    static float beside(float p, int from, uint16_t mask, int key, int by) { float q = p; for (int i = 0; i < 12; ++i) { q += float(by); const int pc = ((int(std::lround(q)) + from - key) % 12 + 12) % 12; if (mask >> pc & 1) return q; } return p + float(by); }
    void tell(const float* in, int n, const Block& c) {
        bool same = count == n && seed == uint32_t(in[Seed] + .5f) && retell == in[Retell] && scale == c.song.scale && key == c.song.keyPc && root_ == int(std::lround((pitchTo - C4) * 12));
        for (int i = 0; i < n; ++i) { const Step w = { in[P1 + i], std::clamp(int(in[How1 + i] + .5f), 0, 5) }; if (!(w == written[i])) { same = false; written[i] = w; } }
        const int want = retell_(in, c, n); if (same && want == telling) return;
        count = n; seed = uint32_t(in[Seed] + .5f); retell = in[Retell]; scale = c.song.scale; key = c.song.keyPc; root_ = int(std::lround((pitchTo - C4) * 12));
        if (!same || want < telling || telling < 0) { for (int i = 0; i < n; ++i) tale[i] = written[i]; telling = 0; }
        while (telling < want) { ++telling; wrong(n); }
    }
    int round = 0;
    int retell_(const float* in, const Block&, int) const { const int kept = choice(in, Keep, TELLINGS); return in[Retell] <= 0 ? 0 : kept ? kept - 1 : round % TELLINGS; }
    void wrong(int n) {
        Dice d; d.r = (seed * 7919u + uint32_t(telling) * 104729u) ^ 0x9E3779B9u; for (int i = 0; i < 6; ++i) d.draw(); const auto u = [&] { return .5 + .5 * d.draw(); };
        const double slip = .34 * retell, mend = .30 * (1 - retell) + .02;
        for (int i = 0; i < n; ++i) {
            const double a = u(), b = u(), e = u();
            if (a < mend) { tale[i] = written[i]; continue; }
            if (b >= slip) continue;
            Step& s = tale[i]; const double w = b / slip; const int by = e < .5 ? 1 : -1;
            if (w < .46) s.p = std::clamp(beside(s.p, root_, scale, key, by), -24.f, 24.f);
            else if (w < .62) { const float q = s.p + 12.f * float(by); if (q >= -24 && q <= 24) s.p = q; }
            else if (w < .80) { Step& o = tale[(i + 1) % n]; std::swap(s.p, o.p); }
            else if (w < .93) { if (i) s.how = s.how == Rest ? Note : Rest; } // (the first is never left out: it is how one knows the story has begun)
            else s.how = s.how == Rest ? Note : s.how == Twice || s.how == Thrice ? Note : e < .6 ? Twice : Thrice;
        }
    }
    // is a step that was said so held, X of its length from its start
    double opened(int how, double x, bool tied) const { if (how == Rest) return 0; if (how == Twice || how == Thrice) { const double q = x * (how == Twice ? 2 : 3); return q - std::floor(q) < std::min(.6, gateLong) ? 1 : 0; } return tied || x < gateLong ? 1 : 0; }

    void control(const Block& c) override {
        const float* in = c.in; told(c, double(in[Tune]) + in[Bend], in[Glide]); const bool run = turning = on(in, Run), corded = plug(ClockIn); const int n = 1 + choice(in, Steps, N - 1); static const double PER[6] = { 1, 2, 3, 4, 6, 8 }; const double per = PER[choice(in, Clock, 5)], x = c.song.beat * per + 1e-6, pair = std::floor(x / 2), late = .5 + .25 * in[Swing];
        const long long at = (long long)(2 * pair) + (x / 2 - pair >= late ? 1 : 0); const int go = clock.steps(corded, at, 1 / std::max(1e-9, per * c.song.step));
        held = c.held; if (!held) gate = false; else if (!gate) { gate = true; fresh = true; }
        gateLong = .04 + .96 * in[Gate]; echo = choice(in, Echo, N / 2); const bool back = clock.reset(); int by = 0;
        if (fresh || back) { step = -1; waits = true; }
        if (gate && run && (go > 0 || (waits && !corded))) by = std::max(1, go);
        if (by) {
            const int was = step; step = waits ? 0 : (step + by) % n; if (!waits && step <= was) { round_.go(sr); }
            // (which telling this is: with the song, by the song's own clock, so that it is the same each time it is played; with a cord, by counting)
            if (step == 0) { if (!corded) round = int(((at / n) % TELLINGS + TELLINGS) % TELLINGS); else if (!waits) round = (round + 1) % TELLINGS; }
            waits = false; tell(in, n, c); // (at every step: a tab that is moved is heard the next time it is reached)
            const Step& s = tale[step]; const bool tied = said[last].how == Tie; last = (last + 1) % N; said[last] = { s.p / 12., s.how };
            if (s.how != Rest) { seqTo = s.p / 12.; if (!(tied && gateNow > 0) || s.how == Hard) strike(s.how == Hard); }
            age = 0; ticked.go(sr); hops = s.how == Twice ? 1 : s.how == Thrice ? 2 : 0; hop = clock.apart / (hops + 1); next_ = hop;
        } else if (fresh && !run) { seqTo = 0; strike(vel > .86); }
        if (!run) { seqTo = 0; }
        fresh = false; if (seq != seqTo && !(in[Glide] > 0)) seq = seqTo; seqK = in[Glide] > 0 ? pitchK : 1;
        const auto L = [](double q) { return .8 * q * q; }; const double wv = in[Wave]; saw.set(L(std::min(1., 2 - 2 * wv)) , first); sq.set(L(std::min(1., 2 * wv)), first); low.set(.9 * L(in[Sub]), first); nz.set(1.1 * L(in[Noise]), first); wd.set(.5 - .46 * in[Width], first); dr.set(s88m::exp2(2.6 * in[Drive]), first); hi.set(on(in, High), first); k.set(4.55 * in[Res], first); vol.set(in[Volume], first);
        lfoStep = in[LfoRate] / sr * 4; square = on(in, LfoShape); lp = in[LfoPitch] * in[LfoPitch] * 1.0; lw = .44 * in[LfoWidth]; lc = 3 * in[LfoCut]; cut = s88m::log2(std::max(1., double(in[Cut]))) + in[Keys] * (pitchTo - C4 + 1); eA = 7 * in[Env]; eP = 2 * in[EnvPitch] * std::fabs(in[EnvPitch]); acc = in[AccentBy]; opens.set(on(in, Open), first);
        sus = in[S]; env.set(in[A], in[D] / 4.6, in[R] / 4.6, sus * sus, sr); inK = analog::step(.0008, sr); outK = analog::step(.018, sr); if (!ladder.sane()) half.reset(); if (first) { move(true); first = false; }
    }
    int hops = 0; double hop = 0, next_ = 0, seqK = 1, acc = 0, hardTo = 0;
    void strike(bool accent) { env.at = Contour::Up; hardTo = accent ? 1 : 0; }
    void move(bool now) {
        slide(); seq += (seqTo - seq) * seqK; lfo.run(lfoStep); const double w = square ? lfo.square() : lfo.tri(); wob += (w - wob) * .2; lcNow += (lc - lcNow) * (now ? 1 : .015); lpNow += (lp - lpNow) * (now ? 1 : .015); const double e = env.v;
        to = stepOf(pitch + seq + drift[0].at() / 1200 + lpNow * wob + eP * e); baseTo = cut + eA * e * (1 + .5 * acc * hard.v) + lcNow * wob; if (now) { inc = to; base = baseTo; }
    }
    double wob = 0, lcNow = 0, lpNow = 0;
    void end(const float* in, float* o) override {
        clock.hear(in[ClockIn], in[ResetIn]);
        // what is said now, and what was said ECHO steps ago, each held as long as it was
        const double x = std::min(1.5, age / std::max(1., clock.apart)); age += 1; const auto g_ = [&](int ago) { const int i = ((last - ago) % N + N) % N; return opened(said[i].how, std::min(x, .9999), said[i].how == Tie) * (x < 1.02 || said[i].how == Tie ? 1 : 0); };
        const bool sounding = held && turning && step >= 0; gateNow = turning ? (sounding ? g_(0) : 0) : (held ? 1 : 0); echoG = sounding && echo ? g_(echo) : sounding ? gateNow : 0; echoP = said[((last - echo) % N + N) % N].p;
        if (hops > 0 && age >= next_) { --hops; next_ += hop; if (sounding) strike(false); }
        if (gateNow < .5 && env.at != Contour::Up) env.at = Contour::Rest; const double ev = env.run();
        if (tick == 0) move(false); tick = (tick + 1) & 3; inc += (to - inc) * .4; base += (baseTo - base) * .4;
        const double w = white_(), a = saw.run(.01), b = sq.run(.01), s = low.run(), n = nz.run() * w, kk = k.run(), h = hi.run(), D_ = dr.run(), width = std::clamp(wd.run() + lw * wob, .04, .96), g = gOf(std::min(14.4, base)); double y[2];
        shut += ((held ? 1 : 0) - shut) * (held ? inK : outK); hard.to = hardTo; const double ac = hard.run(.01), op = opens.run(.004), e = (ev + op * (1 - ev)) * shut * (1 + .7 * acc * ac); 
        v.saw = a; v.pulse = b;
        for (int i = 0; i < 2; ++i) {
            const double m = v.run(inc, width), u = s > 1e-5 ? s * sub.run(v.wrapped, v.at, 2, 1) : (void(sub.run(v.wrapped, v.at, 2, 1)), 0.), x_ = D_ * (m + u + n) + 1e-5 * w, lo = ladder.run(x_, g, kk);
            y[i] = .95 * soft(2.6 * e / std::sqrt(D_) * (lo * (1 - h) * (1 + .35 * kk) + h * .8 * (soft(ladder.u) - 4 * ladder.v[0] + 6 * ladder.v[1] - 4 * ladder.v[2] + ladder.v[3])));
        }
        const double out = 2.2 * soft(dc.run(half.down(y[0], y[1])) / 2.2); listen(std::max(e, held ? 1. : 0.));
        o[0] = float(vol.run() * out); o[1] = float(std::max(0, step)); o[2] = float(seqTo); o[3] = float(gateNow); o[4] = float(hardTo * gateNow); o[5] = float(ev); o[6] = float(wob); o[7] = float(echoP); o[8] = float(echoG); o[9] = ticked.run(); o[10] = round_.run(); o[11] = float(in[Retell] > 0 ? telling : 0); o[12] = float(e); o[13] = float(w);
    }
    // what its face shows: the telling as it is now, a pitch and a how for each step
    int says(float* out, int most) override { const int n = std::min(count, most / 2); for (int i = 0; i < n; ++i) { out[2 * i] = tale[i].p; out[2 * i + 1] = float(tale[i].how); } return 2 * n; }
};
} // namespace

const Decl& telltale() {
    static const Decl d = [] {
        Decl q = { "telltale", "One oscillator and a ladder, and a story of up to 32 steps that it retells a little wrong each time", {
            dial("tune", "semitones", -2, 2, 0), dial("bend", "semitones", -12, 12, 0, "The pitch wheel"), dial("glide", "", 0, 1, 0), dial("wave", "", 0, 1, .25f, "From a saw, through both, to a pulse"), dial("width", "", 0, 1, 0, "The pulse, from a square to a needle"), dial("sub", "", 0, 1, .3f, "A square an octave below"), dial("noise", "", 0, 1, 0), dial("drive", "", 0, 1, .2f, "How hard the ladder is pushed"),
            span("lfo_rate", "Hz", .05f, 40, 4), dial("lfo_shape", "", 0, 1, 0, "Triangle, or square"), dial("lfo_pitch", "", 0, 1, 0), dial("lfo_width", "", 0, 1, 0), dial("lfo_filter", "", -1, 1, 0),
            span("cutoff", "Hz", 20, 20000, 620), dial("resonance", "", 0, 1, .35f), dial("high", "", 0, 1, 0, "The ladder cuts from below"), dial("env", "", -1, 1, .4f, "The envelope to the filter"), dial("env_pitch", "", -1, 1, 0, "And to the pitch"), dial("keys", "", 0, 1, .4f, "How much the filter follows the keyboard"),
            span("attack", "s", .001f, 10, .002f), span("decay", "s", .01f, 10, .35f), dial("sustain", "", 0, 1, .35f), span("release", "s", .005f, 10, .12f), dial("open", "", 0, 1, 0, "It sounds as long as the key is down, whatever the envelope does"), dial("accent", "", 0, 1, .6f, "How much louder and brighter a hard step is"), dial("volume", "", 0, 1, .7f),
            dial("run", "", 0, 1, 1, "On: it tells its story while a key is down. Off: a key is one note"), dial("clock", "", 0, 5, 3, "Quarters, eighths, triplets, sixteenths, sixteenth triplets, thirty-seconds"), dial("swing", "", 0, 1, 0, "Every second step late"), dial("steps", "", 0, 31, 15, "How long the story is, 1 to 32"), dial("gate", "", 0, 1, .5f, "How long a note is held"),
            dial("retell", "", 0, 1, 0, "How much it gets wrong each time round"), dial("seed", "", 0, 99, 1, "Who is telling it"), dial("keep", "", 0, 64, 0, "Nothing: each time another telling. Else the one with this number, again and again"), dial("echo", "", 0, 16, 4, "How many steps behind the echo is"),
        }, { { "out" }, { "step", "Which step" }, { "step_pitch", "What it says, 1 an octave" }, { "gate_out", "While it says it" }, { "accent_out", "While it says it hard" }, { "env_out", "The envelope" }, { "lfo", "The slow wave" }, { "echo_pitch", "What it said ECHO steps ago" }, { "echo_gate", "While it would have been saying it" }, { "clock_out", "A pulse a step" }, { "round", "A pulse each time round" }, { "telling", "Which telling this is" }, { "loud", "How loud" }, { "noise_out", "Noise" } }, {}, { 7, 1, false, true }, Life::Player, made<Telltale> };
        static std::vector<std::string> names; names.reserve(2 * Telltale::N); static const int P[16] = { 0, 0, 12, 0, 3, 0, 7, 10, 0, 0, 12, 15, 0, 7, 5, 3 }, H[16] = { 2, 0, 1, 1, 3, 1, 0, 1, 2, 0, 1, 4, 0, 1, 1, 1 };
        for (int i = 0; i < Telltale::N; ++i) { names.push_back("pitch" + std::to_string(i + 1)); q.in.push_back(dial(names.back().c_str(), "semitones", -24, 24, float(P[i % 16]))); }
        for (int i = 0; i < Telltale::N; ++i) { names.push_back("how" + std::to_string(i + 1)); q.in.push_back(dial(names.back().c_str(), "", 0, 5, float(H[i % 16]), "A rest, a note, a hard one, one tied to the next, two, three")); }
        q.in.push_back(jack("clock_in", "A step a rise. With a cord in it the song's beat is not counted")); q.in.push_back(jack("reset_in", "Back to the first step"));
        return q;
    }();
    return d;
}
S88_UNIT(telltale)

} // namespace unit
} // namespace s88
