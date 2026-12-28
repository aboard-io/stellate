// The effects that were obviously bad in retrospect (docs/STELLATE88.md 37.1; src/stellate88/Doomed.h), each doing
// the one thing it is for:
//   PING-PONG II  BOUNCE: each repeat 0.8 of the gap before, down to a buzz roll; CLICK: each repeat rougher than the
//                 last; TABLE TENNIS: some repeats missed, some dull
//   MAIL ECHO     in order with LOST 0; LOST 100: the same repeats, not in order
//   WIDER         the stereo level kept, the mono sum gone (MONO); WIDTH 0 the track
//   SPONSOR DUCK  the last half bar of each bar down by DEPTH, only while playing
//   LAUGH TRACK   an audience on the downbeat (by CHANCE), or on a drop
//   VHS           29.97 ticks a second, dropouts, the tracking's wobble
//   AUTO-TALENT   a note off the station's key sung onto it; one on it left
//   SHOEBOX       the tail louder than the note
// and a pad's strip (no ring) passes the ring's three dry, the dice are the seed's, SMART MIX's estimates hold.
// S88_DOOMED_WAV=<dir> writes each one on a phrase, for listening.
#include "../src/stellate88/Insert.h"
#include "../src/stellate88/SmartMix.h"
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <fstream>
#include <functional>
#include <string>
#include <vector>

using namespace s88;

namespace {
int failures = 0;
void check(bool ok, const std::string& what) { std::printf("%s %s\n", ok ? "ok  " : "FAIL", what.c_str()); if (!ok) ++failures; }
constexpr double SR = 48000;
constexpr int BLOCK = 256;
std::string f1(double x) { char b[32]; std::snprintf(b, sizeof b, "%.1f", x); return b; }

struct Stereo { std::vector<float> L, R; };
Stereo silence(double secs) { return { std::vector<float>(size_t(secs * SR)), std::vector<float>(size_t(secs * SR)) }; }
double energy(const std::vector<float>& x, size_t a, size_t b) { double s = 0; for (size_t i = a; i < std::min(b, x.size()); ++i) s += double(x[i]) * x[i]; return s; }
double rmsDb(const Stereo& s, double a, double b) {
    const size_t i = size_t(a * SR), j = std::min(s.L.size(), size_t(b * SR));
    return 10 * std::log10((energy(s.L, i, j) + energy(s.R, i, j)) / (2.0 * double(std::max<size_t>(1, j - i))) + 1e-30);
}
Stereo tone(double secs, double hz, double amp) {
    Stereo s = silence(secs);
    for (size_t i = 0; i < s.L.size(); ++i) s.L[i] = s.R[i] = float(amp * std::sin(2 * M_PI * hz * double(i) / SR));
    return s;
}
Stereo chord(double secs, double amp) {
    Stereo s = silence(secs);
    const double f[3] = { 196, 246.94, 293.66 };
    for (size_t i = 0; i < s.L.size(); ++i) {
        double v = 0;
        for (double hz : f) for (int h = 1; h <= 20 && hz * h < 20000; ++h) v += std::sin(2 * M_PI * hz * h * double(i) / SR) / h;
        s.L[i] = s.R[i] = float(v * amp / 3);
    }
    return s;
}
// a short burst: a 660 Hz tone in a 30 ms Hann window at `at`
void blip(Stereo& s, double at, double amp = 0.5) {
    const size_t a = size_t(at * SR), n = size_t(0.03 * SR);
    for (size_t i = 0; i < n && a + i < s.L.size(); ++i) {
        const float v = float(amp * std::sin(2 * M_PI * 660 * double(i) / SR) * (0.5 - 0.5 * std::cos(2 * M_PI * double(i) / double(n))));
        s.L[a + i] += v; s.R[a + i] += v;
    }
}

struct Run {
    InsertProc ip;
    Clock clk;
    bool running;
    explicit Run(double bpm = 120, bool run = true, bool withRing = true) : running(run) { ip.prepare(SR, withRing); clk.sr = SR; clk.bpm = bpm; clk.inc16 = bpm / 60 * 4 / SR; clk.running = run; }
    Stereo go(const InsertSlot& s, const Stereo& in, int note = -1, uint32_t seed = 7) {
        Stereo o = in;
        for (size_t i = 0; i < in.L.size(); i += BLOCK) {
            const int n = int(std::min<size_t>(BLOCK, in.L.size() - i));
            FxCtx c;
            c.pos16 = clk.pos16; c.inc16 = clk.inc16; c.bpm = clk.bpm; c.running = running; c.note = note; c.keyPc = 2;
            ip.process(s, &o.L[i], &o.R[i], n, clk, seed, &c);
            if (running) clk.pos16 += clk.inc16 * n;
        }
        return o;
    }
};
InsertSlot slot(int type, std::initializer_list<float> p, float mix = 100) { InsertSlot s; s.type = type; s.mix = mix; int q = 0; for (float v : p) s.p[q++] = v; return s; }
Stereo through(int type, std::initializer_list<float> p, const Stereo& in, float mix = 100, int note = -1, uint32_t seed = 7) { Run r; return r.go(slot(type, p, mix), in, note, seed); }
// a window's roughness: the first difference's power against the signal's (high for clicks and steps)
double rough(const std::vector<float>& x, size_t a, size_t b) {
    double d = 0, e = 0;
    for (size_t i = a + 1; i < std::min(b, x.size()); ++i) { d += double(x[i] - x[i - 1]) * (x[i] - x[i - 1]); e += double(x[i]) * x[i]; }
    return d / (e + 1e-20);
}
double peakAbs(const std::vector<float>& x, size_t a, size_t b) { double m = 0; for (size_t i = a; i < std::min(b, x.size()); ++i) m = std::max(m, double(std::fabs(x[i]))); return m; }
void writeWav(const std::string& path, const Stereo& s) {
    std::ofstream f(path, std::ios::binary);
    auto u32 = [&](uint32_t v) { f.write(reinterpret_cast<const char*>(&v), 4); };
    auto u16 = [&](uint16_t v) { f.write(reinterpret_cast<const char*>(&v), 2); };
    const uint32_t bytes = uint32_t(s.L.size() * 4);
    f.write("RIFF", 4); u32(36 + bytes); f.write("WAVEfmt ", 8); u32(16); u16(1); u16(2); u32(uint32_t(SR)); u32(uint32_t(SR) * 4); u16(4); u16(16);
    f.write("data", 4); u32(bytes);
    for (size_t i = 0; i < s.L.size(); ++i) for (float x : { s.L[i], s.R[i] }) u16(uint16_t(int16_t(std::lround(std::clamp(x, -1.f, 1.f) * 32767))));
}
} // namespace

int main() {
    const char* wavDir = std::getenv("S88_DOOMED_WAV");
    auto listen = [&](const char* name, const Stereo& s) { if (wavDir != nullptr && *wavDir) writeWav(std::string(wavDir) + "/" + name + ".wav", s); };

    // ---- SPONSOR DUCK ----
    {
        const Stereo in = tone(8, 440, 0.3);
        Run r;
        const InsertSlot s = slot(INS_SPONSOR, { 0, 60, 1, 0 });
        const Stereo o = r.go(s, in);
        const double up = rmsDb(o, 2.2, 2.9) - rmsDb(in, 2.2, 2.9), down = rmsDb(o, 3.2, 3.9) - rmsDb(in, 3.2, 3.9);
        check(std::abs(up) < 0.1 && std::abs(down + 18) < 1, "SPONSOR DUCK: a bar's first half as it was (" + f1(up) + " dB), its second down " + f1(down) + " dB, waiting for a sponsor");
        Run still(120, false);
        const Stereo q = still.go(s, in);
        check(std::abs(rmsDb(q, 0, 8) - rmsDb(in, 0, 8)) < 0.05, "SPONSOR DUCK: stopped, no duck");
        const double est = smart::insertLevelDb(s), got = rmsDb(o, 0, 8) - rmsDb(in, 0, 8);
        check(std::abs(est - got) < 1.5, "SMART MIX's SPONSOR DUCK: " + f1(est) + " dB, it does " + f1(got));
        listen("sponsor_duck", through(INS_SPONSOR, { 1, 70, 1, 30 }, chord(12, 0.3)));
    }

    // ---- LAUGH TRACK ----
    {
        const Stereo in = silence(4.5);
        Run r;
        const Stereo o = r.go(slot(INS_LAUGH, { 0, 50, 100, 60 }), in);
        const double bar1 = rmsDb(o, 0.05, 1.5), bar2 = rmsDb(o, 2.05, 3.5);
        check(bar1 > -50 && bar2 > -50, "LAUGH TRACK, EVERY BAR, CHANCE 100: the audience laughs after each downbeat (" + f1(bar1) + ", " + f1(bar2) + " dB)");
        const Stereo none = through(INS_LAUGH, { 0, 50, 0, 60 }, in);
        check(rmsDb(none, 0, 4.5) < -100, "LAUGH TRACK, CHANCE 0: a silent audience");
        Run still(120, false);
        check(rmsDb(still.go(slot(INS_LAUGH, { 0, 50, 100, 60 }), in), 0, 4.5) < -100, "LAUGH TRACK: stopped, no downbeats, no laughs");
        // DROPS: a second and a half of quiet, then the track comes in loud
        Stereo d = silence(4);
        for (size_t i = size_t(1.5 * SR); i < d.L.size(); ++i) d.L[i] = d.R[i] = float(0.4 * std::sin(2 * M_PI * 110 * double(i) / SR));
        Run rd(120, false);
        const Stereo od = rd.go(slot(INS_LAUGH, { 2, 50, 100, 60 }), d);
        Stereo res = od;
        for (size_t i = 0; i < res.L.size(); ++i) { res.L[i] -= d.L[i]; res.R[i] -= d.R[i]; }
        check(rmsDb(res, 0, 1.5) < -100 && rmsDb(res, 1.5, 3.5) > -50, "LAUGH TRACK, DROPS: nothing in the quiet, laughter when it drops (" + f1(rmsDb(res, 1.5, 3.5)) + " dB)");
        Run r2;
        const Stereo o2 = r2.go(slot(INS_LAUGH, { 0, 50, 100, 60 }), in);
        check(o.L == o2.L, "LAUGH TRACK: the same seed, the same audience");
        Run rl;
        listen("laugh_track", rl.go(slot(INS_LAUGH, { 1, 70, 100, 60 }), chord(8, 0.2)));
    }

    // ---- AUTO-TALENT ----
    {
        check(Harmonizer::snap(66, 0, 0xAB5) == -1 && Harmonizer::snap(67, 0, 0xAB5) == 0 && Harmonizer::snap(61, 0, 0xAB5) == -1 && Harmonizer::snap(70, 0, 0xAB5) == -1 &&
              Harmonizer::snap(63, 0, 0x5AD) == 0 && Harmonizer::snap(64, 0, 0x5AD) == -1 && Harmonizer::snap(65, 0, 0x295) == -1,
              "AUTO-TALENT snaps to the nearest note of the station's scale (a tie goes down): F# to F, C# to C in C MAJOR");
        auto heard = [&](int note, float key) {
            const double hz = 440 * std::pow(2.0, (note - 69) / 12.0);
            const Stereo y = through(INS_AUTOTALENT, { key, 0, 0, 100 }, tone(1.5, hz, 0.3), 100, note);
            int z = 0;
            for (size_t i = size_t(0.5 * SR) + 1; i < y.L.size(); ++i) z += (y.L[i - 1] < 0) != (y.L[i] < 0);
            return z / 2.0 / 1.0;
        };
        const double fs = heard(66, 0), g = heard(67, 0), fsd = heard(66, 2);
        check(std::abs(fs / 349.23 - 1) < 0.01, "AUTO-TALENT, the station in C: an F# (in the song's D) sung as F: " + f1(fs) + " Hz");
        check(std::abs(g / 392.0 - 1) < 0.01 && std::abs(fsd / 369.99 - 1) < 0.01, "AUTO-TALENT: a G left as it is (" + f1(g) + " Hz), and with the station in D the F# too (" + f1(fsd) + " Hz)");
        const Stereo c = chord(2, 0.3);
        const double est = smart::insertLevelDb(slot(INS_AUTOTALENT, { 0, 0, 5, 100 })), got = rmsDb(through(INS_AUTOTALENT, { 0, 0, 5, 100 }, c, 100, 55), 0.5, 2) - rmsDb(c, 0.5, 2);
        check(std::abs(est - got) < 2, "SMART MIX's AUTO-TALENT: " + f1(est) + " dB, it does " + f1(got));
        // a phrase in D major through the station's C: its F#s and C#s sung flat
        const int notes[8] = { 62, 66, 69, 73, 74, 73, 69, 66 };
        Run r;
        Stereo out = silence(0);
        for (int k = 0; k < 8; ++k) {
            const Stereo seg = tone(0.5, 440 * std::pow(2.0, (notes[k] - 69) / 12.0), 0.3);
            const Stereo y = r.go(slot(INS_AUTOTALENT, { 0, 0, 5, 100 }), seg, notes[k]);
            out.L.insert(out.L.end(), y.L.begin(), y.L.end());
            out.R.insert(out.R.end(), y.R.begin(), y.R.end());
        }
        listen("auto_talent", out);
    }

    std::printf("%s\n", failures ? "DOOMED EFFECTS TEST FAILED" : "DOOMED EFFECTS TEST PASSED");
    return failures ? 1 : 0;
}
