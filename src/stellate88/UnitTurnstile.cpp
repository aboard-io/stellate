// TURNSTILE (docs/CLASSICS.md): four oscillators and one way out. With one key down all four are on it. With two they go two and
// two, and with four each has a key of its own: a chord, but through one filter and one amplifier, so that every new key opens
// the door for all of them. That is a paraphonic: many come in, and there is one turnstile.
//
// It stands once for its track (Life::Instrument) and reads which keys are down from the track's own notes.
#include "Unit.h"
#include "FxPack.h"
#include "OscLanes.h"

namespace s88 {
namespace unit {
namespace {
using namespace analog;
constexpr int BLOCK = 16; constexpr double C4 = 8.0313597;

struct Turnstile final : Unit {
    enum { Tune, Bend, Glide, Share, Again, Unwell, Touch, Octave1, Freq1, Wave1, Mix1, Octave2, Freq2, Wave2, Mix2, Octave3, Freq3, Wave3, Mix3, Octave4, Freq4, Wave4, Mix4,
           Slow4, Noise, Sync, Wheel, ModPitch, ModFilter, Cutoff, Emphasis, Contour_, Follow, Drive, Attack, Decay, Sustain, LetGo, LoudAttack, LoudDecay, LoudSustain,
           LoudLetGo, Volume };
    Lanes osc; FastLadder ladder; Half half; Contour filt, loud; Lead dc; uint32_t rng = 1, was[4] = {}, seen[4] = {}; int has[4] = { 60, 60, 60, 60 }; bool on_[4] = { true, true, true, true }, mine[4] = {}; int dealt = -1; // (mine: it has been given the key it has; dealt: by which way of sharing)
    int keys = 0, next = 0, last = 60, at = 0, ready = 0; bool gate = false, first = true;
    double pitch[4] = {}, inc[4] = {}, mix[4] = {}, tol[8] = {}, wander[4] = {}, k = 0, g = .01, vel = 1, quiet = 0, wheel = 0, cutNow = 0, tellLoud = 0, waited = 0, vol = 0, tall = 0; float out_[BLOCK] = {}, fourth[BLOCK] = {}; double root = 1, luck = 0;
    double draw() { rng = rng * 1664525u + 1013904223u; return double(int32_t(rng)) / 2147483648.; }

    void reset() override {
        osc = Lanes(); ladder = FastLadder(); half.reset(); filt = loud = Contour(); filt.over = loud.over = 1.3; dc = Lead(); dc.set(0, TAU * 6, sr); rng = 77; for (double& t : tol) t = draw(); for (double& w : wander) w = 0;
        ladder.fb.set(0, TAU * 12, 2 * sr); ladder.into(47e3, .068e-6, 2 * sr); ladder.lean = .04; for (int i = 0; i < 4; ++i) { osc.ph[i] = Lanes::phase(.5 + .5 * draw()); osc.high[i] = osc.ph[i] < osc.duty[i]; osc.line(i); }
        for (uint32_t& w : was) w = 0; for (uint32_t& w : seen) w = 0; for (int& h : has) h = 60; for (bool& q : on_) q = true; for (bool& q : mine) q = false; dealt = -1; luck = tall = 0; root = std::sqrt(sr / 48000); at = ready = next = keys = 0; last = 60; gate = false; first = true; vel = 1; quiet = wheel = cutNow = tellLoud = waited = vol = 0;
    }
    void start(const NoteOn& n) override { vel = n.vel; }
    void strike() { luck = draw(); filt.at = loud.at = Contour::Up; }
    // who has which key. Returns whether there is a key that was not there
    bool share(const Block& c, int how, int newest) {
        uint32_t down[4] = {}; bool some = false;
        if (c.song.struck != nullptr) for (int i = 0; i < 4; ++i) { down[i] = c.song.struck->down[i]; }
        if (c.song.struck != nullptr) for (int q = 0; q < c.song.struck->n; ++q) { const auto& s = c.song.struck->now[q]; if (s.at >= c.song.at + c.n && s.note >= 0) down[s.note >> 5 & 3] &= ~(1u << (s.note & 31)); } // (one that is struck later in this block)
        for (uint32_t d : down) some = some || d != 0;
        if (!some && c.held) down[newest >> 5 & 3] |= 1u << (newest & 31);
        int list[128], n = 0; bool fresh = false; for (int k_ = 0; k_ < 128; ++k_) if (down[k_ >> 5] >> (k_ & 31) & 1) { list[n++] = k_; fresh = fresh || !(seen[k_ >> 5] >> (k_ & 31) & 1); }
        // (the keys of a chord do not come up together. While keys only go up, those who had them keep them a moment: if all are up by then, the
        // chord is let go as it was. A key that comes down ends the wait, one that was up for less than that too)
        bool gone = false; for (int i = 0; i < 4; ++i) gone = gone || (was[i] & ~down[i]) != 0;
        const bool turned = how != dealt && n > 0; if (turned) dealt = how; // (another way of sharing is dealt out there and then, with the keys that are down)
        if (n > 0 && gone && !fresh && !turned && (waited += c.n / sr) < .025) { keys = n; for (int i = 0; i < 4; ++i) seen[i] = down[i]; return false; }
        waited = 0;
        bool changed = false; for (int i = 0; i < 4; ++i) { changed = changed || was[i] != down[i]; }
        if (n > 0 && how == 0) for (int o = 0; o < 4; ++o) { has[o] = newest; mine[o] = true; }
        else if (n > 0 && (changed || turned) && how == 1) {
            // (those who have a key that is still down keep it while they can: nobody is moved who need not be)
            const int most = std::min(n, 4), * const from = list + (n - most); int count[4] = {}, room[4]; for (int i = 0; i < most; ++i) room[i] = 4 / most + (i < 4 % most);
            bool set[4] = {}; for (int o = 0; o < 4; ++o) for (int i = 0; i < most; ++i) if (from[i] == has[o] && count[i] < room[i]) { ++count[i]; set[o] = true; }
            for (int o = 0; o < 4; ++o) if (!set[o]) for (int i = 0; i < most; ++i) if (count[i] < room[i]) { has[o] = from[i]; ++count[i]; break; }
            for (bool& q : mine) q = true;
        } else if (how == 2) {
            if (turned) for (bool& q : mine) q = false;
            const auto give = [&](int key) { for (int o = 0; o < 4; ++o) if (has[o] == key) mine[o] = false; has[next] = key; mine[next] = true; next = (next + 1) & 3; }; // (whoever had it before has it no more: one key, one oscillator)
            for (int i = turned ? std::max(0, n - 4) : 0; i < n; ++i) if (turned || !(seen[list[i] >> 5] >> (list[i] & 31) & 1)) give(list[i]);
        }
        // (in turn, one key is one oscillator, and one whose key has gone up is silent while another is down. A key that nobody has any more gets the next)
        if (how != 2) for (bool& q : on_) q = true;
        else if (n > 0) { bool some_ = false; for (int o = 0; o < 4; ++o) { on_[o] = mine[o] && (down[has[o] >> 5] >> (has[o] & 31) & 1); some_ = some_ || on_[o]; } if (!some_) { has[next] = list[0]; on_[next] = mine[next] = true; next = (next + 1) & 3; } }
        for (int i = 0; i < 4; ++i) was[i] = seen[i] = down[i];
        keys = n; return fresh;
    }
    void control(const Block& c) override {
        const float* in = c.in; const auto on = [&](int i) { return in[i] >= .5f; }; const auto sw = [&](int i, int hi) { return std::clamp(int(in[i] + .5f), 0, hi); };
        const int count = std::clamp(c.n, 1, BLOCK); const double oct = s88m::log2(std::max(1., c.hz)), exact = 69 + 12 * (oct - 8.7813597); // (log2 of 440)
        if (c.held || first) last = std::clamp(int(std::lround(exact)), 0, 127); const double off = exact - double(std::lround(exact)); const bool struck = share(c, sw(Share, 2), last), open = keys > 0 || c.held;
        if (open && (!gate || (struck && on(Again)))) { strike(); vel = c.vel > 0 ? double(c.vel) : vel; } if (!open && gate) filt.at = loud.at = Contour::Rest; gate = open;
        const double u = in[Unwell], less = in[Touch] * (1 - vel), gl = in[Glide], glide = gl <= 0 ? 1 : step(3 * gl * gl * gl, sr / count); double want[4], top = 0; float shape[4][3]; const bool slow = on(Slow4);
        for (int i = 0; i < 4; ++i) {
            const int j = 4 * i; const bool free = i == 3 && slow; const double key = (c.song.tune != nullptr && has[i] >= 0 ? double(c.song.tune[has[i]]) : double(has[i])), to = C4 + (key - 60 + off) / 12;
            pitch[i] = first ? to : pitch[i] + (to - pitch[i]) * glide; top = i == 0 ? pitch[0] : std::max(top, pitch[i]); wander[i] += .003 * std::sqrt(48000 / sr) * draw() - .0002 * 48000 / sr * wander[i];
            want[i] = pow2(std::clamp((free ? C4 - 5 : pitch[i]) + sw(Octave1 + j, 4) - 2 + (in[Freq1 + j] * (free ? 4 : 1) + in[Tune] + in[Bend]) / 12 + u * (8 * tol[i] + 25 * wander[i]) / 1200, -6., 14.3)) / (2 * sr);
            const int w = sw(Wave1 + j, 5); shape[i][0] = w == 0 ? 1 : w == 1 ? .75f : 0; shape[i][1] = w == 2 ? 1 : w == 1 ? .25f : 0; shape[i][2] = w > 2; if (first) { osc.tri[i] = shape[i][0]; osc.saw[i] = shape[i][1]; osc.pulse[i] = shape[i][2]; }
            osc.width(i, w == 4 ? .29 : w == 5 ? .15 : .5); osc.line(i); if (first) { inc[i] = want[i]; mix[i] = 0; }
        }
        for (int e = 0; e < 2; ++e) { const int a = e ? LoudAttack : Attack; (e ? loud : filt).set(in[a], in[a + 1] / 3, in[a + 3] / 3, in[a + 2], sr); }
        const double push = .22 + .5 * in[Drive], kTo = 4.24 * s88m::pow(std::max(1e-4, in[Emphasis] / .7), 1.2), noise = .9 * in[Noise] * in[Noise] * push * root, base = s88m::log2(double(in[Cutoff])) + in[Follow] * (top - C4) - 2.5 * less + .12 * luck, amount = 10 * in[Contour_], amp = 1.7 * (1 + .04 * luck) * (1 - .75 * less), wheelTo = double(in[Wheel]) * in[Wheel];
        const bool bent = (wheelTo > 0 || wheel > 1e-5) && (on(ModPitch) || on(ModFilter)), mp = on(ModPitch), mf = on(ModFilter), sync = on(Sync); double by[4], gs = 0; for (int i = 0; i < 4; ++i) { by[i] = (want[i] - inc[i]) / count; if (first) k = kTo; } if (first) vol = in[Volume]; if (first || loud.v < 1e-3) tall = amp; const double toVol = step(.0015, sr); ladder.sane(); half.calm();
        bool waving = false; for (int j = 0; j < 4; ++j) waving = waving || osc.tri[j] != shape[j][0] || osc.saw[j] != shape[j][1] || osc.pulse[j] != shape[j][2];
        for (int i = 0; i < count; ++i) {
            if (waving) for (int j = 0; j < 4; ++j) { osc.tri[j] = near_(osc.tri[j], shape[j][0], sr); osc.saw[j] = near_(osc.saw[j], shape[j][1], sr); osc.pulse[j] = near_(osc.pulse[j], shape[j][2], sr); osc.line(j); }
            const double ef = filt.run(), el = loud.run(), hiss = (noise + 2e-5) * draw(), tuned = base + amount * ef; k += (kTo - k) * .01; wheel += (wheelTo - wheel) * .005; double y[2];
            for (int j = 0; j < 4; ++j) { inc[j] += by[j]; mix[j] += (push * in[Mix1 + 4 * j] * ((j == 3 && slow) || !on_[j] ? 0 : 1) - mix[j]) * .01; osc.inc[j] = Lanes::step(inc[j]); }
            if ((i & 3) == 0) { const double g_ = gOf(tuned); if (first) g = g_; gs = (g_ - g) / 4; cutNow = tuned; } first = false;
            for (double& q : y) {
                double gn = g; if (bent) { const double m = wheel * osc.plain(3); if (mp) { const double f = pow2(m); for (int j = 0; j < 3; ++j) osc.inc[j] = Lanes::step(inc[j] * f); } if (mf) gn = gOf(tuned + 3 * m); }
                osc.run(sync); q = soft(tall * el * ladder.run(mix[0] * osc.y[0] + mix[1] * osc.y[1] + mix[2] * osc.y[2] + mix[3] * osc.y[3] + hiss, gn, k));
            }
            g += gs; vol += (in[Volume] - vol) * toVol; tall += (amp - tall) * toVol; out_[i] = float(1.2 * vol * dc.run(half.down(y[0], y[1]))); fourth[i] = osc.plain(3);
        }
        for (int i = 0; i < 4; ++i) inc[i] = want[i]; tellLoud = loud.v;
        at = 0; ready = count; quiet = !gate && loud.v < 2e-4 ? quiet + count / sr : 0;
    }
    double gOf(double oct) const { return tanPi(std::min(.42, pow2(std::clamp(oct, 3., 14.4)) / (2 * sr))); }
    void end(const float*, float* o) override { o[0] = ready < 1 ? 0 : out_[std::min(at, ready - 1)]; o[1] = ready < 1 ? 0 : fourth[std::min(at, ready - 1)]; ++at; }
    bool done() const override { return !gate && quiet > .05; }
    // what its face draws: whether a key is down, how many, the key each oscillator has, how loud each is, how open the way out is, and the loudness
    int says(float* o, int most) override {
        if (most < 12) return 0;
        o[0] = gate; o[1] = float(keys); for (int i = 0; i < 4; ++i) { o[2 + i] = float(has[i]); o[6 + i] = float(mix[i]); } o[10] = float(std::clamp((cutNow - 5) / 9, 0., 1.)); o[11] = float(tellLoud); return 12;
    }
};
} // namespace

const Decl& turnstile() {
    static const Decl d = [] {
        Decl w { "turnstile", "Four oscillators and one transistor ladder: all on one key, or shared out among as many as four", {
        { "tune", "semitones", -2, 2, 0, Rate::Control, Curve::Lin, "" },
        { "bend", "semitones", -7, 7, 0, Rate::Control, Curve::Lin, "The pitch wheel" },
        { "glide", "", 0, 1, 0, Rate::Control, Curve::Lin, "Each oscillator from its last key to its next" },
        { "share", "", 0, 2, 1, Rate::Control, Curve::Lin, "The four on one key; shared out among the keys held; or each new key to the next in turn" },
        { "again", "", 0, 1, 1, Rate::Control, Curve::Lin, "Every new key strikes the contours, and not the first alone" },
        { "unwell", "", 0, 1, .3f, Rate::Control, Curve::Lin, "How far the four wander from each other" },
        { "touch", "", 0, 1, .2f, Rate::Control, Curve::Lin, "How much a harder key opens it" },
        { "octave1", "", 0, 4, 2, Rate::Control, Curve::Lin, "32', 16', 8', 4', 2'" },
        { "freq1", "semitones", -7, 7, 0, Rate::Control, Curve::Lin, "Oscillator 1 against the key it has" },
        { "wave1", "", 0, 5, 2, Rate::Control, Curve::Lin, "Triangle, triangle and saw, saw, square, wide, narrow" },
        { "mix1", "", 0, 1, .7f, Rate::Control, Curve::Lin, "" },
        { "octave2", "", 0, 4, 2, Rate::Control, Curve::Lin, "32', 16', 8', 4', 2'" },
        { "freq2", "semitones", -7, 7, .06f, Rate::Control, Curve::Lin, "Oscillator 2 against the key it has" },
        { "wave2", "", 0, 5, 2, Rate::Control, Curve::Lin, "Triangle, triangle and saw, saw, square, wide, narrow" },
        { "mix2", "", 0, 1, .7f, Rate::Control, Curve::Lin, "" },
        { "octave3", "", 0, 4, 1, Rate::Control, Curve::Lin, "32', 16', 8', 4', 2'" },
        { "freq3", "semitones", -7, 7, -.05f, Rate::Control, Curve::Lin, "Oscillator 3 against the key it has" },
        { "wave3", "", 0, 5, 2, Rate::Control, Curve::Lin, "Triangle, triangle and saw, saw, square, wide, narrow" },
        { "mix3", "", 0, 1, .7f, Rate::Control, Curve::Lin, "" },
        { "octave4", "", 0, 4, 1, Rate::Control, Curve::Lin, "32', 16', 8', 4', 2'" },
        { "freq4", "semitones", -7, 7, .03f, Rate::Control, Curve::Lin, "Oscillator 4 against the key it has" },
        { "wave4", "", 0, 5, 3, Rate::Control, Curve::Lin, "Triangle, triangle and saw, saw, square, wide, narrow" },
        { "mix4", "", 0, 1, .6f, Rate::Control, Curve::Lin, "" },
        { "slow4", "", 0, 1, 0, Rate::Control, Curve::Lin, "Oscillator 4 off the keys, as slow as an LFO" },
        { "noise", "", 0, 1, 0, Rate::Control, Curve::Lin, "" },
        { "sync2", "", 0, 1, 0, Rate::Control, Curve::Lin, "2 starts again each time 1 does" },
        { "wheel", "", 0, 1, 0, Rate::Control, Curve::Lin, "How much of oscillator 4 goes where it is sent" },
        { "mod_pitch", "", 0, 1, 1, Rate::Control, Curve::Lin, "To the pitch of the first three" },
        { "mod_filter", "", 0, 1, 0, Rate::Control, Curve::Lin, "To the filter" },
        { "cutoff", "Hz", 16, 20000, 600, Rate::Control, Curve::Log, "The one way out" },
        { "emphasis", "", 0, 1, .2f, Rate::Control, Curve::Lin, "It sings from about seven and a half marks" },
        { "contour", "", 0, 1, .4f, Rate::Control, Curve::Lin, "How far the contour opens it" },
        { "follow", "", 0, 1, .5f, Rate::Control, Curve::Lin, "The filter follows the highest key held" },
        { "drive", "", 0, 1, .3f, Rate::Control, Curve::Lin, "How hard all four are pushed at it" },
        { "attack", "s", .001f, 10, .005f, Rate::Control, Curve::Log, "The filter's contour" },
        { "decay", "s", .002f, 20, .6f, Rate::Control, Curve::Log, "" },
        { "sustain", "", 0, 1, .4f, Rate::Control, Curve::Lin, "" },
        { "let_go", "s", .002f, 20, .4f, Rate::Control, Curve::Log, "" },
        { "loud_attack", "s", .001f, 10, .004f, Rate::Control, Curve::Log, "The loudness's" },
        { "loud_decay", "s", .002f, 20, 1.0f, Rate::Control, Curve::Log, "" },
        { "loud_sustain", "", 0, 1, .9f, Rate::Control, Curve::Lin, "" },
        { "loud_let_go", "s", .002f, 20, .35f, Rate::Control, Curve::Log, "" },
        { "volume", "", 0, 1, .7f, Rate::Control, Curve::Lin, "" },
        }, { { "out" }, { "osc4", "Oscillator 4 by itself" } }, {}, { 6, 1, false, true }, Life::Instrument, [](const Decl& D, const Json&, double sr, std::string*) -> std::unique_ptr<Unit> {
            auto u = std::make_unique<Turnstile>(); u->decl = &D; u->sr = sr; u->reset(); return u; } };
        w.spread = true; return w;
    }();
    return d;
}
S88_UNIT(turnstile)
} // namespace unit
} // namespace s88
