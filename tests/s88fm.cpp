// Section 70 (docs/STELLATE88.md): FM6 and FM4, a whole FM voice in one operator slot (src/stellate88/Fm6.cpp, Fm4.cpp,
// FmVoice.h). The models run alone here (kind::noteOn, control, the tick), and once through the whole engine:
//   the algorithms: FM6's 32 against their diagrams written out again here; each heard as its table says (a carrier
//     alone sounds, a modulator alone does not; two operators on, the second changes the first exactly when it is
//     wired into it); FM4's 8 the same
//   the envelopes: a decay falls at the rate the chip's table gives (20, 50, 80, within 3%); an attack is the chip's
//     curve, reached when the chip's integer steps reach it; the sustain holds; the release lets the note end
//   keyboard scaling: level (each curve's sign, the depth in decibels) and rate (faster up the keyboard)
//   velocity on its sensitivity; feedback from a sine to a saw's harmonics; fixed frequency; the pitch envelope; the LFO
//   a reference voice of our own (an electric piano) rendered twice the same, bounded, ending; VINTAGE close to CLEAN
//   through the engine: an FM6 operator in a song plays, and its note ends when its carriers have died away
#include "../src/stellate88/Kinds.h"
#include "../src/stellate88/FmVoice.h"
#include "../src/stellate88/Model.h"
#include "../src/stellate88/Studio.h"
#include <cmath>
#include <cstdio>
#include <cstring>
#include <fstream>
#include <sstream>
#include <string>
#include <vector>

using namespace s88;

namespace {
int failures = 0;
void check(bool ok, const std::string& what) {
    std::printf("%s %s\n", ok ? "ok  " : "FAIL", what.c_str());
    if (!ok) ++failures;
}
std::string num(double v) { char b[32]; std::snprintf(b, sizeof b, "%.4g", v); return b; }
constexpr double SR = 48000;
constexpr int BLK = 64;

// a voice's numbers: INIT's, each operator silent
struct Voice6 {
    uint8_t p[fmv::LEN6];
    Voice6() { std::memcpy(p, fmv::INIT6, sizeof p); for (int n = 1; n <= 6; ++n) op(n)[fmv::OL] = 0; }
    uint8_t* op(int n) { return p + (6 - n) * fmv::OPLEN6; } // operator n (1..6)
};
struct Voice4 {
    uint8_t p[fmv::LEN4];
    Voice4() { std::memcpy(p, fmv::INIT4, sizeof p); for (int n = 1; n <= 4; ++n) op(n)[fmv::OUT] = 0; }
    uint8_t* op(int n) { return p + fmv::block4(n) * fmv::OPLEN4; }
    uint8_t* ext(int n) { return p + fmv::VLEN4 + fmv::block4(n) * 5; }
};

// a note of the model alone: held for `hold` seconds of `secs`
std::vector<float> play(int type, const uint8_t* p, int len, int note, double hz, double secs, double hold, int model = 0, float vel = 1, double sr = SR) {
    static float buf[kind::memLen];
    static kind::State st;
    Op o;
    applyTypeDefaults(o, type);
    std::memcpy(o.fm.data(), p, size_t(len));
    o.fmLen = len;
    o.wave = model;
    kind::Ctl c;
    c.op = &o; c.hz = hz; c.sr = sr; c.note = note; c.vel = vel; c.wave = model; c.seed = 7;
    c.pos = 64 / 127.f; c.posY = 64 / 127.f;
    kind::noteOn(st, buf, c);
    std::vector<float> out;
    const int n = int(secs * sr);
    for (int i = 0; i < n; i += BLK) {
        c.n = BLK;
        c.held = i < hold * sr;
        kind::control(st, buf, c);
        for (int j = 0; j < BLK; ++j) out.push_back(st.tick({ buf, st.st }, 0));
    }
    return out;
}
std::vector<float> play6(const Voice6& v, double secs = 0.25, double hold = 1e9, int note = 60, float vel = 1, int model = 0) {
    return play(OP_FM6, v.p, fmv::LEN6, note, 440 * std::pow(2.0, (note - 69) / 12.0), secs, hold, model, vel);
}
std::vector<float> play4(const Voice4& v, double secs = 0.25, double hold = 1e9, int note = 60, float vel = 1, int model = 0) {
    return play(OP_FM4, v.p, fmv::LEN4, note, 440 * std::pow(2.0, (note - 69) / 12.0), secs, hold, model, vel);
}
double energy(const std::vector<float>& a, size_t from = 0) { double e = 0; for (size_t i = from; i < a.size(); ++i) e += double(a[i]) * a[i]; return e; }
double rms(const std::vector<float>& a, double t0, double t1, double sr = SR) {
    double e = 0;
    const size_t i0 = size_t(t0 * sr), i1 = std::min(a.size(), size_t(t1 * sr));
    for (size_t i = i0; i < i1; ++i) e += double(a[i]) * a[i];
    return i1 > i0 ? std::sqrt(e / double(i1 - i0)) : 0;
}
double db(double x) { return 20 * std::log10(std::max(x, 1e-12)); }
// the amplitude at hz over t0..t1 (a Hann window)
double at(const std::vector<float>& a, double hz, double t0, double t1) {
    const size_t i0 = size_t(t0 * SR), i1 = std::min(a.size(), size_t(t1 * SR));
    double re = 0, im = 0;
    for (size_t i = i0; i < i1; ++i) {
        const double w = 0.5 - 0.5 * std::cos(2 * M_PI * double(i - i0) / double(i1 - i0)), ph = 2 * M_PI * hz * double(i) / SR;
        re += a[i] * w * std::cos(ph); im += a[i] * w * std::sin(ph);
    }
    return i1 > i0 ? 4 * std::sqrt(re * re + im * im) / double(i1 - i0) : 0;
}
// the time (s) the signal first falls `down` dB under its level at t0: its RMS over four periods (of `hz`), stepped a
// period at a time (each window the same phase of the wave), the crossing found between two steps
double fallTime(const std::vector<float>& a, double t0, double down, double hz = 261.6256) {
    const double per = 1 / hz, w = 4 * per, ref = db(rms(a, t0, t0 + w));
    double prev = ref;
    for (double t = t0 + per; t + w < double(a.size()) / SR; t += per) {
        const double now = db(rms(a, t, t + w));
        if (now <= ref - down) return t - t0 - per * (now - (ref - down)) / (now - prev);
        prev = now;
    }
    return 1e9;
}
// the pitch by zero crossings (upward) over t0..t1
double zcHz(const std::vector<float>& a, double t0, double t1) {
    const size_t i0 = size_t(t0 * SR), i1 = std::min(a.size(), size_t(t1 * SR));
    double first = -1, last = -1; int n = 0;
    for (size_t i = i0 + 1; i < i1; ++i) if (a[i - 1] <= 0 && a[i] > 0) { const double x = double(i - 1) + a[i - 1] / (a[i - 1] - a[i]); if (first < 0) first = x; last = x; ++n; }
    return n > 1 ? (n - 1) * SR / (last - first) : 0;
}

// the 32 algorithms as their diagrams draw them, written out again: "a>b" a modulates b, "*" the carriers, "f" feedback
const char* const DIAGRAMS6[32] = {
    "2>1 6>5 5>4 4>3 *13 f66", "2>1 6>5 5>4 4>3 *13 f22", "3>2 2>1 6>5 5>4 *14 f66", "3>2 2>1 6>5 5>4 *14 f46",
    "2>1 4>3 6>5 *135 f66", "2>1 4>3 6>5 *135 f56", "2>1 4>3 5>3 6>5 *13 f66", "2>1 4>3 5>3 6>5 *13 f44",
    "2>1 4>3 5>3 6>5 *13 f22", "3>2 2>1 5>4 6>4 *14 f33", "3>2 2>1 5>4 6>4 *14 f66", "2>1 4>3 5>3 6>3 *13 f22",
    "2>1 4>3 5>3 6>3 *13 f66", "2>1 4>3 5>4 6>4 *13 f66", "2>1 4>3 5>4 6>4 *13 f22", "2>1 3>1 4>3 5>1 6>5 *1 f66",
    "2>1 3>1 4>3 5>1 6>5 *1 f22", "2>1 3>1 4>1 5>4 6>5 *1 f33", "3>2 2>1 6>4 6>5 *145 f66", "3>1 3>2 5>4 6>4 *124 f33",
    "3>1 3>2 6>4 6>5 *1245 f33", "2>1 6>3 6>4 6>5 *1345 f66", "3>2 6>4 6>5 *1245 f66", "6>3 6>4 6>5 *12345 f66",
    "6>4 6>5 *12345 f66", "3>2 5>4 6>4 *124 f66", "3>2 5>4 6>4 *124 f33", "2>1 4>3 5>4 *136 f55",
    "4>3 6>5 *1235 f66", "4>3 5>4 *1236 f55", "6>5 *12345 f66", "*123456 f66",
};

// a pair of runs differs (beyond float rounding) from the sum of their parts: the second operator reached the first
bool linked(const std::vector<float>& both, const std::vector<float>& a, const std::vector<float>& b) {
    double r = 0;
    for (size_t i = 0; i < both.size(); ++i) { const double d = double(both[i]) - a[i] - b[i]; r += d * d; }
    return r > 1e-4 * std::max(1e-9, energy(both));
}
} // namespace

int main() {
    // ---------------------------------------------------------------- FM6's algorithms
    {
        bool same = true, carriers = true, heard = true;
        std::string bad;
        const int CARRIERS[32] = { 2, 2, 2, 2, 3, 3, 2, 2, 2, 2, 2, 2, 2, 2, 2, 1, 1, 1, 3, 3, 4, 4, 4, 5, 5, 3, 3, 3, 4, 4, 5, 6 };
        for (int a = 0; a < 32; ++a) {
            fmv::Alg want {};
            for (const char* s = DIAGRAMS6[a]; *s; ++s) {
                if (s[1] == '>') { want.mods[s[2] - '1'] |= uint8_t(1u << (s[0] - '1')); s += 2; }
                else if (*s == '*') { while (s[1] >= '1' && s[1] <= '6') { want.out |= uint8_t(1u << (s[1] - '1')); ++s; } }
                else if (*s == 'f') { want.fbFrom = int8_t(s[1] - '0'); want.fbTo = int8_t(s[2] - '0'); s += 2; }
            }
            const fmv::Alg& g = fmv::ALGS6[a];
            if (std::memcmp(g.mods, want.mods, 6) != 0 || g.out != want.out || g.fbFrom != want.fbFrom || g.fbTo != want.fbTo) { same = false; bad += " " + std::to_string(a + 1); }
            carriers = carriers && __builtin_popcount(g.out) == CARRIERS[a];
            // each operator alone (ratio n): sounds exactly when it is a carrier
            std::vector<std::vector<float>> alone(6);
            for (int n = 1; n <= 6; ++n) {
                Voice6 v; v.p[fmv::ALG] = uint8_t(a); v.op(n)[fmv::OL] = 90; v.op(n)[fmv::FC] = uint8_t(n);
                alone[size_t(n - 1)] = play6(v, 0.08);
                if ((energy(alone[size_t(n - 1)]) > 1) != bool((g.out >> (n - 1)) & 1)) { heard = false; bad += " " + std::to_string(a + 1) + ":" + std::to_string(n); }
            }
            // two on: the higher reaches the lower exactly when the table wires it in (through the lower's carrier when it
            // is a modulator: a carrier it modulates directly, on as well)
            for (int t = 1; t <= 6; ++t)
                for (int j = t + 1; j <= 6; ++j) {
                    int c = t;
                    if (!((g.out >> (t - 1)) & 1)) { c = 0; for (int k = 1; k < t; ++k) if (((g.mods[k - 1] >> (t - 1)) & 1) && ((g.out >> (k - 1)) & 1)) { c = k; break; } }
                    if (c == 0) continue; // (two levels down: covered by the levels above)
                    Voice6 base; base.p[fmv::ALG] = uint8_t(a);
                    base.op(c)[fmv::OL] = 90; base.op(c)[fmv::FC] = 1;
                    if (t != c) { base.op(t)[fmv::OL] = 75; base.op(t)[fmv::FC] = 5; }
                    Voice6 with = base; with.op(j)[fmv::OL] = 80; with.op(j)[fmv::FC] = 11;
                    Voice6 only; only.p[fmv::ALG] = uint8_t(a); only.op(j)[fmv::OL] = 80; only.op(j)[fmv::FC] = 11;
                    const bool want2 = ((g.mods[t - 1] >> (j - 1)) & 1) || ((g.mods[c - 1] >> (j - 1)) & 1);
                    if (linked(play6(with, 0.08), play6(base, 0.08), play6(only, 0.08)) != want2) { heard = false; bad += " " + std::to_string(a + 1) + ":" + std::to_string(j) + ">" + std::to_string(t); }
                }
        }
        check(same, "FM6's 32 algorithms are their diagrams" + bad);
        check(carriers, "each algorithm has its diagram's number of carriers");
        check(heard, "each algorithm sounds as wired: a carrier alone heard, a modulator alone not, a modulator heard exactly in what it feeds" + (heard ? std::string() : bad));
    }
    // ---------------------------------------------------------------- FM4's algorithms
    {
        const char* const D4[8] = { "4>3 3>2 2>1 *1", "4>2 3>2 2>1 *1", "3>2 2>1 4>1 *1", "4>3 3>1 2>1 *1", "2>1 4>3 *13", "4>1 4>2 4>3 *123", "4>3 *123", "*1234" };
        bool same = true, heard = true;
        for (int a = 0; a < 8; ++a) {
            fmv::Alg want {};
            want.fbFrom = want.fbTo = 4;
            for (const char* s = D4[a]; *s; ++s) {
                if (s[1] == '>') { want.mods[s[2] - '1'] |= uint8_t(1u << (s[0] - '1')); s += 2; }
                else if (*s == '*') { while (s[1] >= '1' && s[1] <= '4') { want.out |= uint8_t(1u << (s[1] - '1')); ++s; } }
            }
            const fmv::Alg& g = fmv::ALGS4[a];
            same = same && std::memcmp(g.mods, want.mods, 4) == 0 && g.out == want.out && g.fbFrom == 4 && g.fbTo == 4;
            for (int n = 1; n <= 4; ++n) { Voice4 v; v.p[fmv::ALG4] = uint8_t(a); v.op(n)[fmv::OUT] = 90; heard = heard && (energy(play4(v, 0.06)) > 1) == bool((g.out >> (n - 1)) & 1); }
            for (int t = 1; t <= 4; ++t) for (int j = t + 1; j <= 4; ++j) {
                if (!((g.out >> (t - 1)) & 1)) continue;
                Voice4 base; base.p[fmv::ALG4] = uint8_t(a); base.op(t)[fmv::OUT] = 90; base.op(t)[fmv::CRS] = 4;
                Voice4 with = base; with.op(j)[fmv::OUT] = 85; with.op(j)[fmv::CRS] = 25;
                Voice4 only; only.p[fmv::ALG4] = uint8_t(a); only.op(j)[fmv::OUT] = 85; only.op(j)[fmv::CRS] = 25;
                heard = heard && linked(play4(with, 0.06), play4(base, 0.06), play4(only, 0.06)) == bool((g.mods[t - 1] >> (j - 1)) & 1);
            }
        }
        check(same, "FM4's 8 algorithms are their diagrams");
        check(heard, "FM4's algorithms sound as wired");
    }
    // ---------------------------------------------------------------- the envelope's rates, against the chip's table
    {
        // a decay from L1 99 to L2 0: the level falls at the table's step a sample (44.1 kHz's), 6.02 dB an octave
        for (int rate : { 30, 50, 80 }) {
            Voice6 v; v.op(1)[fmv::OL] = 99; v.op(1)[fmv::R2] = uint8_t(rate); v.op(1)[fmv::L2] = 0; v.op(1)[fmv::L3] = 0;
            v.op(1)[fmv::MODE] = 1; v.op(1)[fmv::FC] = 3; v.op(1)[fmv::FF] = 0; // (1 kHz: short windows for a fast decay)
            const auto a = play6(v, rate < 40 ? 4 : 1);
            const double perSec = double(fmv::egInc(fmv::egQrate(rate, 0))) * 44100.0 / double(1 << 24) * 6.0206; // dB a second
            const double want = 20 / perSec, got = fallTime(a, 0.01, 20, 1000);
            check(std::fabs(got / want - 1) < 0.03, "a decay at rate " + std::to_string(rate) + " falls 20 dB in " + num(got * 1000) + " ms, the table's " + num(want * 1000));
        }
        // the attack: the chip's curve, from 1716 (in 1/256 octaves) up by whole octaves still to go times the rate's step
        for (int rate : { 40, 50, 60 }) {
            Voice6 v; v.op(1)[fmv::OL] = 99; v.op(1)[fmv::R1] = uint8_t(rate);
            const auto a = play6(v, 1.5);
            long long lv = 1716LL << 16, inc = fmv::egInc(fmv::egQrate(rate, 0));
            const long long tgt = fmv::egTarget(99, 127 << 5);
            double t = 0;
            while (lv < tgt) { lv += (((17LL << 24) - lv) >> 24) * inc; t += 1 / 44100.0; }
            // where the output reaches 1 dB under its top
            const double top = db(rms(a, 1.3, 1.4));
            double got = 0;
            for (double x = 0; x < 1.3; x += 0.0005) if (db(rms(a, x, x + 0.002)) >= top - 1) { got = x; break; }
            // and the chip's: where it is 1 dB under (its level 1/6.02 octave under the target)
            long long l2 = 1716LL << 16; double t2 = 0;
            while (l2 < tgt - (long long)((1 / 6.0206) * (1 << 24))) { l2 += (((17LL << 24) - l2) >> 24) * inc; t2 += 1 / 44100.0; }
            check(std::fabs(got - t2) < 0.004 + 0.04 * t2, "an attack at rate " + std::to_string(rate) + " is 1 dB under its top at " + num(got * 1000) + " ms, the chip's " + num(t2 * 1000) + " (all of it " + num(t * 1000) + ")");
            // its shape: half way in time it is much more than half way in decibels (fast from far down, slowing near the top)
            const double mid = db(rms(a, t2 / 2, t2 / 2 + 0.002));
            check(top - mid < 20, "the attack at rate " + std::to_string(rate) + " climbs fast then slows: half way in time, " + num(top - mid) + " dB of its 50 still to go");
        }
        // the sustain holds at L3; the release lets the note end; the model says when it is over
        {
            Voice6 v; v.op(1)[fmv::OL] = 99; v.op(1)[fmv::R2] = 60; v.op(1)[fmv::L2] = 80; v.op(1)[fmv::L3] = 80; v.op(1)[fmv::R4] = 70;
            const auto a = play6(v, 2, 1);
            check(std::fabs(db(rms(a, 0.5, 0.55)) - db(rms(a, 0.9, 0.95))) < 0.1, "the sustain holds at level 3 while the key is down");
            check(rms(a, 1.6, 2) < 1e-5, "and after the release the note is silent");
            // L2 80 is 19 levels under 99: (127 - 108) / 2 * 64 / 256 = 4.75 octaves... on the chip's scale (scaleOut 99 127, 80 108)
            const double want = ((fmv::scaleOut(99) >> 1) - (fmv::scaleOut(80) >> 1)) * 64 / 256.0 * 6.0206;
            check(std::fabs((db(rms(a, 0.001, 0.003)) - db(rms(a, 0.5, 0.55))) - want) < 1.5, "level 3 at 80 is " + num(want) + " dB under level 1 at 99, on the chip's log scale");
        }
    }
    // ---------------------------------------------------------------- keyboard scaling, velocity
    {
        auto level = [](int note, int depth, int curve, int side) {
            Voice6 v; uint8_t* o = v.op(1); o[fmv::OL] = 90; o[fmv::BP] = 39;
            if (side) { o[fmv::RD] = uint8_t(depth); o[fmv::RC] = uint8_t(curve); } else { o[fmv::LD] = uint8_t(depth); o[fmv::LC] = uint8_t(curve); }
            return db(rms(play6(v, 0.1, 1e9, note), 0.05, 0.1));
        };
        const double base = level(57, 0, 0, 1);
        // -LIN 99 on the right: two octaves up from the break point, the table's levels down (each 1/8 octave, 0.75 dB)
        const int lin = fmv::scaleLevel(84, 39, 0, 99, 0, 0);
        check(std::fabs((level(84, 99, 0, 1) - level(84, 0, 0, 1)) - lin * 0.75257) < 0.3, "level scaling -LIN 99 two octaves up: " + num(lin * 0.75257) + " dB");
        check(level(84, 60, 3, 1) > level(84, 0, 3, 1) + 3, "+LIN raises it");
        check(level(84, 60, 1, 1) < level(84, 0, 1, 1) - 3 && level(84, 60, 2, 1) > level(84, 0, 2, 1) + 3, "-EXP lowers it, +EXP raises it");
        check(level(30, 99, 0, 0) < base - 6 && std::fabs(level(57, 99, 0, 0) - base) < 0.5, "the left side scales under the break point, not at it");
        { const double lin = double(fmv::scaleLevel(101, 0, 0, 99, 0, 0)) / fmv::scaleLevel(59, 0, 0, 99, 0, 0), ex = double(fmv::scaleLevel(101, 0, 0, 99, 0, 1)) / fmv::scaleLevel(59, 0, 0, 99, 0, 1);
          check(std::fabs(lin - 2) < 0.1 && ex > 5 && fmv::scaleLevel(32, 0, 0, 99, 0, 1) > fmv::scaleLevel(32, 0, 0, 99, 0, 0), "an exponential curve starts gentler than the linear and steepens (twice as far: " + num(ex) + " times, linear's " + num(lin) + ")"); }
        // rate scaling: RS 7, the same decay a key three octaves up is faster by the table's steps
        auto fall = [](int note, int rs) { Voice6 v; uint8_t* o = v.op(1); o[fmv::OL] = 99; o[fmv::R2] = 40; o[fmv::L2] = 0; o[fmv::L3] = 0; o[fmv::RS] = uint8_t(rs); return fallTime(play6(v, 4, 1e9, note), 0.01, 30); };
        const double lo = fall(36, 7), hi = fall(84, 7), flat = fall(84, 0);
        const double want = double(fmv::egInc(fmv::egQrate(40, fmv::scaleRate(36, 7)))) / double(fmv::egInc(fmv::egQrate(40, fmv::scaleRate(84, 7))));
        check(hi < lo && std::fabs(hi / lo / want - 1) < 0.05 && flat > hi * 1.5, "rate scaling 7: three octaves up decays " + num(lo / hi) + " times as fast, the table's " + num(1 / want));
        // velocity: KVS 7, a soft note under a hard one by the chip's curve
        auto vel = [](float vv, int kvs) { Voice6 v; v.op(1)[fmv::OL] = 90; v.op(1)[fmv::KVS] = uint8_t(kvs); return db(rms(play6(v, 0.1, 1e9, 60, vv), 0.05, 0.1)); };
        const double dv = vel(1, 7) - vel(40 / 127.f, 7), wantv = (fmv::scaleVel(127, 7) - fmv::scaleVel(40, 7)) / 256.0 * 6.0206;
        check(std::fabs(dv - wantv) < 0.5 && std::fabs(vel(1, 0) - vel(40 / 127.f, 0)) < 0.01, "velocity 127 over 40 at KVS 7: " + num(dv) + " dB (the chip's " + num(wantv) + "); KVS 0 none");
    }
    // ---------------------------------------------------------------- feedback, frequency, pitch envelope, LFO
    {
        auto fb = [](int f) { Voice6 v; v.op(6)[fmv::OL] = 99; v.p[fmv::ALG] = 31; v.p[fmv::FB] = uint8_t(f); const auto a = play6(v, 0.3); const double h = 261.6256; return at(a, 2 * h, 0.1, 0.3) / at(a, h, 0.1, 0.3); };
        const double f0 = fb(0), f5 = fb(5), f7 = fb(7);
        check(f0 < 0.01 && f5 > 0.1 && f7 > 0.3 && f7 > f5, "feedback: a sine at 0 (" + num(f0) + "), the second harmonic growing to a saw's at 7 (" + num(f5) + ", " + num(f7) + ")");
        { Voice6 v; v.op(1)[fmv::OL] = 99; v.op(1)[fmv::MODE] = 1; v.op(1)[fmv::FC] = 2; v.op(1)[fmv::FF] = 0;
          const double a = zcHz(play6(v, 0.3, 1e9, 48), 0.05, 0.3), b = zcHz(play6(v, 0.3, 1e9, 72), 0.05, 0.3);
          check(std::fabs(a - 100) < 0.5 && std::fabs(b - 100) < 0.5, "FIXED: coarse 2 is 100 Hz on any key (" + num(a) + ", " + num(b) + ")"); }
        { Voice6 v; v.op(1)[fmv::OL] = 99; v.op(1)[fmv::FC] = 2; v.op(1)[fmv::FF] = 50;
          check(std::fabs(zcHz(play6(v, 0.3), 0.05, 0.3) / (261.6256 * 3) - 1) < 0.002, "a ratio of 2 and fine 50 is 3 times the key"); }
        { Voice6 v; v.op(1)[fmv::OL] = 99; v.op(1)[fmv::DET] = 14;
          const double c = 1200 * std::log2(zcHz(play6(v, 0.5, 1e9, 36), 0.05, 0.5) / 65.406);
          check(c > 5 && c < 25, "DETUNE 14 is a few cents sharp at the bottom (" + num(c) + ")"); }
        { Voice6 v; v.op(1)[fmv::OL] = 99; v.p[fmv::PL1 + 3] = 81; v.p[fmv::PL1] = 50; v.p[fmv::PR1] = 30;
          const auto a = play6(v, 2);
          check(zcHz(a, 0.0, 0.03) > 400 && std::fabs(zcHz(a, 1.5, 2) / 261.6256 - 1) < 0.003, "the pitch envelope: from level 4 (an octave up) down to level 1 (the key)"); }
        { Voice6 v; v.op(1)[fmv::OL] = 99; v.p[fmv::PMD] = 99; v.p[fmv::PMS] = 7; v.p[fmv::LFS] = 35; v.p[fmv::LFW] = 4;
          const auto a = play6(v, 2);
          double lo = 1e9, hi = 0;
          for (double t = 0.2; t < 1.9; t += 0.02) { const double f = zcHz(a, t, t + 0.02); if (f > 0) { lo = std::min(lo, f); hi = std::max(hi, f); } }
          check(hi / lo > 2.5, "the LFO at PMD 99, PMS 7 moves the pitch about an octave each way (" + num(lo) + " .. " + num(hi) + ")");
          check(std::fabs(fmv::lfoHz(35) - 5.8) < 0.3, "LFO speed 35 is about 5.8 Hz"); }
        { Voice6 v; v.op(1)[fmv::OL] = 99; v.op(1)[fmv::AMS] = 3; v.p[fmv::AMD] = 99; v.p[fmv::LFS] = 50; v.p[fmv::LFW] = 3;
          const auto a = play6(v, 1);
          double lo = 1e9, hi = 0;
          for (double t = 0.1; t < 0.9; t += 0.01) { const double r = rms(a, t, t + 0.01); lo = std::min(lo, r); hi = std::max(hi, r); }
          check(db(hi) - db(lo) > 20, "amp mod at AMS 3, AMD 99 swings the level by " + num(db(hi) - db(lo)) + " dB"); }
        { Voice6 v; v.op(1)[fmv::OL] = 99; v.p[fmv::TRNSP] = 36;
          check(std::fabs(zcHz(play6(v, 0.3), 0.05, 0.3) / 523.25 - 1) < 0.002, "TRANSPOSE 36 is an octave up"); }
        { Voice6 v; v.op(1)[fmv::OL] = 99; v.p[fmv::OKS] = 1; const auto a = play6(v, 0.01); check(std::fabs(a[0]) < 1e-6, "OSC KEY SYNC: the note starts at the top of the cycle"); }
    }
    // ---------------------------------------------------------------- the instrument's one LFO (70.1)
    {
        // two notes on one LFO, the second 0.385 s (about two and a half of its cycles) after the first; a square wave's
        // tremolo deep on each: with LFO SYNC off their swings line up (the one LFO); with it on, the second note restarts it
        // for both; with an LFO each, synced, they would be half a cycle apart
        auto two = [](int sync, bool shared, double& match) {
            Voice6 v; v.op(1)[fmv::OL] = 99; v.op(1)[fmv::AMS] = 3; v.p[fmv::AMD] = 99; v.p[fmv::LFS] = 40; v.p[fmv::LFW] = 3; v.p[fmv::LKS] = uint8_t(sync);
            static float bufA[kind::memLen], bufB[kind::memLen];
            static kind::State sa, sb;
            Op o; applyTypeDefaults(o, OP_FM6); std::memcpy(o.fm.data(), v.p, fmv::LEN6); o.fmLen = fmv::LEN6;
            kind::Lfo L;
            kind::Ctl a, b;
            a.op = b.op = &o; a.hz = b.hz = 261.6256; a.sr = b.sr = SR; a.note = b.note = 60; a.pos = b.pos = a.posY = b.posY = 64 / 127.f;
            a.seed = 7; b.seed = 99;
            a.lfo = b.lfo = shared ? &L : nullptr;
            const int t1 = int(0.385 * SR) / BLK * BLK, N = int(1.2 * SR);
            std::vector<float> ya, yb;
            a.now = 0; kind::noteOn(sa, bufA, a);
            for (int i = 0; i < N; i += BLK) {
                if (i == t1) { b.now = uint64_t(i); kind::noteOn(sb, bufB, b); }
                a.n = BLK; a.now = uint64_t(i); kind::control(sa, bufA, a);
                for (int j = 0; j < BLK; ++j) ya.push_back(sa.tick({ bufA, sa.st }, 0));
                if (i >= t1) { b.n = BLK; b.now = uint64_t(i); kind::control(sb, bufB, b); for (int j = 0; j < BLK; ++j) yb.push_back(sb.tick({ bufB, sb.st }, 0)); }
                else for (int j = 0; j < BLK; ++j) yb.push_back(0);
            }
            // the share of 5 ms windows past the second note's start where both are loud or both quiet together
            int same = 0, all = 0;
            for (double t = 0.42; t < 1.15; t += 0.005) { const bool la = rms(ya, t, t + 0.005) > 0.05, lb = rms(yb, t, t + 0.005) > 0.05; same += la == lb; ++all; }
            match = double(same) / all;
        };
        double offShared, offOwn, onShared;
        two(0, true, offShared); two(1, false, offOwn); two(1, true, onShared);
        check(offShared > 0.97, "one LFO, SYNC off: a second note's tremolo swings with the first's (" + num(offShared) + " of the time)");
        check(offOwn < 0.8, "an LFO a voice, synced, would not (" + num(offOwn) + ")");
        check(onShared > 0.97, "one LFO, SYNC on: the second note restarts it for both (" + num(onShared) + ")");
        // S&H: the same value for every voice in a cycle
        kind::Lfo L; L.noteOn(1000, false, 0, 5); L.speed(1000, SR, 3);
        check(L.held(2000, SR) == L.held(2000, SR) && L.held(1000 + 48000, SR) != L.held(1000 + 48000 + 16000, SR), "S&H: a cycle's value the same however asked, the next cycle's another");
    }
    // ---------------------------------------------------------------- a reference voice of our own: an electric piano
    {
        Voice6 v; v.p[fmv::ALG] = 4; v.p[fmv::FB] = 6; // algorithm 5: three pairs
        const int ratios[6] = { 1, 1, 1, 14, 1, 1 }, levels[6] = { 98, 70, 96, 58, 90, 62 }, kvs[6] = { 2, 6, 2, 7, 2, 4 };
        for (int n = 1; n <= 6; ++n) {
            uint8_t* o = v.op(n);
            o[fmv::FC] = uint8_t(ratios[n - 1]); o[fmv::OL] = uint8_t(levels[n - 1]); o[fmv::KVS] = uint8_t(kvs[n - 1]);
            o[fmv::R1] = 96; o[fmv::R2] = uint8_t(n & 1 ? 30 : 55); o[fmv::R3] = 20; o[fmv::R4] = 60;
            o[fmv::L1] = 99; o[fmv::L2] = uint8_t(n & 1 ? 88 : 75); o[fmv::L3] = 0; o[fmv::L4] = 0;
            o[fmv::DET] = uint8_t(n == 3 ? 9 : n == 5 ? 5 : 7); o[fmv::BP] = 48; o[fmv::RD] = 30; o[fmv::RS] = 3;
        }
        const auto a = play6(v, 3, 1.5, 60), b = play6(v, 3, 1.5, 60);
        bool fin = true; double pk = 0;
        for (float x : a) { fin = fin && std::isfinite(x); pk = std::max(pk, double(std::fabs(x))); }
        check(fin && a == b, "the reference voice renders the same twice, every sample finite");
        check(pk > 0.1 && pk < 1.5, "its peak " + num(pk) + " is in range");
        check(rms(a, 0.05, 0.1) > rms(a, 1.0, 1.1) && rms(a, 2.7, 3) < 1e-4, "it decays while held and dies away after the release");
        double mean = 0; for (size_t i = 0; i < size_t(SR); ++i) mean += a[i]; mean /= SR;
        check(std::fabs(mean) < 0.01, "no DC");
        const auto vt = play6(v, 1, 1e9, 60, 1, 1);
        double d = 0; for (size_t i = 0; i < vt.size(); ++i) d += std::fabs(double(vt[i]) - a[i]);
        check(d / double(vt.size()) < 0.01 && d > 0, "VINTAGE is the same voice through the chip's steps, close to CLEAN");
        // at 44.1 kHz and 96 kHz the envelopes keep their times
        const auto r44 = play(OP_FM6, v.p, fmv::LEN6, 60, 261.6256, 2, 1e9, 0, 1, 44100), r96 = play(OP_FM6, v.p, fmv::LEN6, 60, 261.6256, 2, 1e9, 0, 1, 96000);
        check(std::fabs(db(rms(r44, 1, 1.05, 44100)) - db(rms(r96, 1, 1.05, 96000))) < 0.5, "the envelopes take the same time at 44.1 and 96 kHz");
    }
    // ---------------------------------------------------------------- FM4: its waves, its envelope, fixed frequencies
    {
        auto wave = [](int w) { Voice4 v; v.op(1)[fmv::OUT] = 99; v.ext(1)[fmv::OSW] = uint8_t(w); return play4(v, 0.2); };
        const auto w3 = wave(2);
        float mn = 0; for (size_t i = 4800; i < w3.size(); ++i) mn = std::min(mn, w3[i]);
        check(mn > -1e-4f, "W3 is half a sine: nothing under the line");
        const auto w5 = wave(4), w1 = wave(0);
        check(at(w5, 2 * 261.6256, 0.05, 0.2) > at(w1, 2 * 261.6256, 0.05, 0.2) + 0.05, "W5 is the sine at twice the speed in half the cycle: its second harmonic strong");
        const auto w2 = wave(1);
        check(at(w2, 3 * 261.6256, 0.05, 0.2) > 0.03 && at(w1, 3 * 261.6256, 0.05, 0.2) < 0.003, "W2 is the sine squared: odd harmonics the sine has not");
        bool all = true; for (int w = 0; w < 8; ++w) { const auto a = wave(w); for (float x : a) all = all && std::isfinite(x) && std::fabs(x) < 2; all = all && energy(a) > 1; }
        check(all, "all eight waves sound, bounded");
        { Voice4 v; v.op(1)[fmv::OUT] = 99; v.ext(1)[fmv::FIX] = 1; v.ext(1)[fmv::FIXRG] = 1; v.op(1)[fmv::CRS] = 4 * 4;
          check(std::fabs(zcHz(play4(v, 0.3, 1e9, 40), 0.05, 0.3) - 128) < 0.5, "a fixed frequency: coarse 4 in range 1 is 128 Hz"); }
        { Voice4 v; v.op(1)[fmv::OUT] = 99; v.op(1)[fmv::D1R] = 12; v.op(1)[fmv::D1L] = 10; v.op(1)[fmv::RR4] = 8;
          const auto a = play4(v, 3, 1.5);
          check(std::fabs((db(rms(a, 0.002, 0.004)) - db(rms(a, 1.2, 1.3))) - 15) < 1, "the first decay stops at D1L (10: 15 dB down) and holds");
          check(rms(a, 2.8, 3) < 1e-5, "and the release ends it"); }
        { Voice4 v; v.op(1)[fmv::OUT] = 99; v.op(1)[fmv::D1R] = 12; v.op(1)[fmv::D1L] = 0;
          Voice4 s = v; s.ext(1)[fmv::SHFT] = 2;
          const double full = db(rms(play4(v, 2), 1.8, 1.9)), shifted = db(rms(play4(s, 2), 1.8, 1.9)), top = db(rms(play4(v, 0.1), 0.01, 0.02));
          check(shifted > full + 6 && top - shifted < 25, "EG SHIFT 2 keeps the envelope in its top 24 dB"); }
        { Voice4 v; v.op(4)[fmv::OUT] = 99; v.p[fmv::ALG4] = 7; v.p[fmv::FBL] = 7;
          const auto a = play4(v, 0.3); check(at(a, 2 * 261.6256, 0.1, 0.3) > 0.2 * at(a, 261.6256, 0.1, 0.3), "operator 4 feeds back on itself"); }
        { Voice4 v; v.op(1)[fmv::OUT] = 99; v.op(1)[fmv::CRS] = 8; v.ext(1)[fmv::FINE4] = 8;
          check(std::fabs(zcHz(play4(v, 0.3), 0.05, 0.3) / (261.6256 * 2.5) - 1) < 0.003, "a ratio of 2.00 with fine 8 is 2.5"); }
        { // the pitch envelope the file stores: from PL3 (an octave up) to PL1 (the key) and PL2 (held); at the release back up
          Voice4 v; v.op(1)[fmv::OUT] = 99; v.op(1)[fmv::RR4] = 2;
          v.p[fmv::PEG4] = 30; v.p[fmv::PEG4 + 1] = 99; v.p[fmv::PEG4 + 2] = 40; v.p[fmv::PEG4 + 3] = 50; v.p[fmv::PEG4 + 4] = 50; v.p[fmv::PEG4 + 5] = 81;
          const auto a = play4(v, 3.5, 2);
          check(zcHz(a, 0.0, 0.03) > 400 && std::fabs(zcHz(a, 1.5, 2) / 261.6256 - 1) < 0.003 && zcHz(a, 3.0, 3.3) > 1.6 * 261.6256,
                "FM4's pitch envelope plays: an octave up to the key, held, up again at the release (" + num(zcHz(a, 0.0, 0.03)) + ", " + num(zcHz(a, 1.5, 2)) + ", " + num(zcHz(a, 3.0, 3.3)) + ")");
          Voice4 w; w.op(1)[fmv::OUT] = 99;
          check(std::fabs(zcHz(play4(w, 0.3), 0.05, 0.3) / 261.6256 - 1) < 0.002, "its levels at 50: no pitch moved"); }
    }
    // ---------------------------------------------------------------- through the engine
    {
        std::string fm = "[";
        Voice6 v; v.op(1)[fmv::OL] = 99; v.op(2)[fmv::OL] = 70; v.op(2)[fmv::FC] = 2; v.op(1)[fmv::R4] = 70;
        for (int i = 0; i < fmv::LEN6; ++i) fm += (i ? "," : "") + std::to_string(v.p[i]);
        fm += "]";
        const std::string song = "{\"v\":3,\"name\":\"F\",\"bpm\":120,\"key\":0,\"scale\":\"MINOR\",\"master\":80,\"machine\":{\"dac\":\"CLEAN\"},\"tracks\":[{\"name\":\"A\",\"mode\":0,\"level\":80,\"pan\":0,"
            "\"sends\":[0,0,0],\"follow\":\"OFF\",\"patch\":{\"name\":\"P\",\"algo\":11,\"filter\":0,\"level\":90,\"slop\":0,\"ops\":[{\"type\":\"FM6\",\"wave\":0,\"level\":100,\"env\":{\"a\":2000,\"d\":10,\"s\":0,\"r\":10},\"fm\":" + fm + "},"
            "{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}],\"lfo\":[{\"shape\":0,\"rate\":70},{\"shape\":7,\"rate\":30}],\"mod\":[]},\"patterns\":[{\"name\":\"A\",\"len\":64,\"notes\":[{\"s\":0,\"n\":60,\"l\":4,\"v\":100}]}]}],"
            "\"scenes\":[{\"id\":\"s1\",\"pats\":[0]}],\"sections\":[{\"scene\":\"s1\",\"bars\":4}],\"fx\":[{\"type\":\"HALL\",\"ret\":0},{\"type\":\"ECHO\",\"ret\":0},{\"type\":\"ENSEMBLE\",\"ret\":0}]}";
        Studio st;
        st.prepare(SR, 256);
        std::string ui = "ui";
        for (const char* d : { "ui", "../ui", "../../ui" }) if (std::ifstream(std::string(d) + "/tables.json")) { ui = d; break; }
        const auto rd = [](const std::string& f) { std::ifstream i(f, std::ios::binary); std::stringstream s; s << i.rdbuf(); return s.str(); };
        const std::string tj = rd(ui + "/tables.json"), tw = rd(ui + "/tables.wav");
        st.loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
        st.setSong(song);
        st.command({ Command::Play });
        std::vector<float> L(256), R(256), out;
        for (int b = 0; b < int(2 * SR / 256); ++b) { st.engine().process(L.data(), R.data(), nullptr, 256); st.idle(); out.insert(out.end(), L.begin(), L.end()); }
        // (the operator's own envelope, a 2 s attack, is not applied: the voice's own is)
        check(rms(out, 0.01, 0.05) > 0.02, "an FM6 operator in a song plays at once, its own envelopes, not the slot's (" + num(rms(out, 0.01, 0.05)) + ")");
        check(rms(out, 1.5, 2) < 1e-5, "its note ends when its carriers have died away");
    }
    std::printf("%s\n", failures ? "FAILED" : "all passed");
    return failures ? 1 : 0;
}
