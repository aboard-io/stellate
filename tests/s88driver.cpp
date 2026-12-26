// The music driver (docs/STELLATE88.md section 24): a patch's tick tables, the way a STELLATE 84 player ran its instruments.
// Checks: the ticks land on their samples at every rate (50 Hz, 60 Hz, 2X, 4X, synced to the tempo) and at another
// speed; an ARP table plays 0 4 7 round and round at the tick rate, LOOP and END do what they say, a chord struck
// together folds into one voice; the STELLATE 84's AND-ed waves are the AND of the digital waves; hard sync and STELLATE 84 ring
// between operators; the test bit; a PULSE sweep and a FILTER program move the sound; hard restart lets the note before
// go so the next attacks; vibrato waits for its delay; portamento is a straight line; a song of driven patches plays
// the same samples on the SIMD engine and the scalar reference; and a patch without a driver is untouched.
#include "../src/stellate88/Studio.h"
#include "../tools/preset_names.h"
#include <algorithm>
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
constexpr double SR = 48000;

// one track playing `patch` (mode 0 POLY, 1 MONO), its notes (a pattern) or none; no effects, no arbiter
std::string song(const std::string& patch, int mode = 0, const std::string& notes = "", double bpm = 125) {
    char b[64];
    std::snprintf(b, sizeof b, "%g", bpm);
    return std::string("{\"v\":3,\"name\":\"T\",\"bpm\":") + b + ",\"swing\":50,\"key\":0,\"scale\":\"MINOR\",\"master\":80,"
           "\"mix\":{\"arbiter\":0,\"comp\":0,\"glue\":0,\"tape\":0,\"limiter\":0,\"monoBass\":0},\"machine\":{\"dac\":\"CLEAN\"}," // (the CLEAN converter: the voice as it is)
           "\"tracks\":[{\"name\":\"A\",\"mode\":" + std::to_string(mode) + ",\"level\":100,\"pan\":0,\"human\":0,\"follow\":\"OFF\",\"patch\":" + patch +
           ",\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[" + notes + "]}]}],\"scenes\":[{\"id\":\"s1\",\"pats\":[0]}],"
           "\"sections\":[{\"scene\":\"s1\",\"bars\":4}],\"fx\":[{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}]}";
}
// a patch: ops (JSON list), a driver ("" none), the filter
std::string patch(const std::string& ops, const std::string& drv, int filter = 0, const std::string& extra = "") {
    return "{\"name\":\"P\",\"algo\":11,\"filter\":" + std::to_string(filter) + ",\"cut\":90,\"res\":10,\"level\":100,\"slop\":0" + extra + ",\"ops\":[" + ops + "]" +
           (drv.empty() ? "" : ",\"drv\":" + drv) + "}";
}
const std::string SINE = "{\"type\":\"OSC\",\"wave\":0,\"level\":100,\"env\":{\"a\":0,\"d\":1000,\"s\":100,\"r\":5}}";
std::string osc(int wave, const std::string& more = "") { return "{\"type\":\"OSC\",\"wave\":" + std::to_string(wave) + ",\"level\":100,\"env\":{\"a\":0,\"d\":1000,\"s\":100,\"r\":5}" + more + "}"; }

struct Rig {
    Studio studio;
    std::vector<float> L, R, TL, TR;
    std::vector<float*> outs;
    explicit Rig(const std::string& s, int block = 256, bool simd = true) : L(size_t(block)), R(size_t(block)) {
        studio.prepare(SR, block);
        studio.setSong(s);
        e().setSimd(simd);
        TL.resize(size_t(block)); TR.resize(size_t(block));
        outs.assign(size_t(2 * numTracks), nullptr);
        outs[0] = TL.data(); outs[1] = TR.data();
        run(block, nullptr, block); // (the song goes in at the first block)
    }
    Engine& e() { return studio.engine(); }
    // n samples (block by block); the track's own output (its strip, before the master) into out
    void run(int n, std::vector<float>* out = nullptr, int block = 256) {
        for (int d = 0; d < n; d += block) {
            const int m = std::min(block, n - d);
            e().process(L.data(), R.data(), outs.data(), m);
            studio.idle();
            if (out) out->insert(out->end(), TL.begin(), TL.begin() + m);
        }
    }
};

// the samples at which the ARP table's row changes, sample by sample (blocks of 1), over n samples from a note
std::vector<long> rowChanges(const std::string& s, int n, std::vector<int>* rows = nullptr) {
    Rig r(s, 64);
    r.run(64);
    r.e().noteOn(0, 69, 100);
    std::vector<long> at;
    int last = -9;
    for (int i = 0; i < n; ++i) {
        r.run(1, nullptr, 1);
        const Status st = r.e().status();
        const int row = st.drvOn[0] ? st.drvRow[0][0] : -9;
        if (row != last) { at.push_back(i); if (rows) rows->push_back(row); last = row; }
    }
    return at;
}
// a table of single-tick rows 0, 1, 2 ... looping: a new row every tick
std::string ticker(const std::string& rate) {
    return "{" + rate + ",\"arp\":{\"rows\":[{\"t\":1,\"v\":0},{\"t\":1,\"v\":1},{\"t\":1,\"v\":2},{\"t\":1,\"v\":3},{\"c\":1,\"v\":0}]}}";
}

// zero crossings upward over [a, b): the mean frequency
double freqOf(const std::vector<float>& x, size_t a, size_t b) {
    std::vector<double> up;
    for (size_t i = std::max<size_t>(a, 1); i < b && i < x.size(); ++i)
        if (x[i - 1] < 0 && x[i] >= 0) up.push_back(double(i - 1) + double(-x[i - 1] / (x[i] - x[i - 1])));
    if (up.size() < 2) return 0;
    return SR * double(up.size() - 1) / (up.back() - up.front());
}
double rms(const std::vector<float>& x, size_t a, size_t b) {
    double s = 0;
    for (size_t i = a; i < b && i < x.size(); ++i) s += double(x[i]) * x[i];
    return std::sqrt(s / double(std::max<size_t>(1, b - a)));
}
double corr(const std::vector<double>& a, const std::vector<double>& b) {
    double ma = 0, mb = 0;
    for (size_t i = 0; i < a.size(); ++i) { ma += a[i]; mb += b[i]; }
    ma /= double(a.size()); mb /= double(b.size());
    double sab = 0, saa = 0, sbb = 0;
    for (size_t i = 0; i < a.size(); ++i) { sab += (a[i] - ma) * (b[i] - mb); saa += (a[i] - ma) * (a[i] - ma); sbb += (b[i] - mb) * (b[i] - mb); }
    return sab / std::sqrt(saa * sbb + 1e-30);
}
uint64_t hashOf(const std::vector<float>& x) {
    uint64_t h = 1469598103934665603ull;
    for (float f : x) { uint32_t u; std::memcpy(&u, &f, 4); h = (h ^ u) * 1099511628211ull; }
    return h;
}
} // namespace

int main() {
    // ---------------------------------------------------------------- the ticks: on their samples, at every rate
    {
        struct Case { const char* name; std::string rate; double hz; double bpm; };
        const Case cases[] = {
            { "50 Hz", "\"rate\":0", 50, 125 }, { "60 Hz", "\"rate\":1", 60, 125 }, { "2X (100 Hz)", "\"rate\":2", 100, 125 },
            { "4X (200 Hz)", "\"rate\":3", 200, 125 }, { "SYNC 6 a sixteenth at 125 BPM (50 Hz)", "\"rate\":4,\"sync\":6", 50, 125 },
            { "SYNC 4 a sixteenth at 97 BPM", "\"rate\":4,\"sync\":4", 97.0 / 15 * 4, 97 }, { "50 Hz at SPEED 150", "\"rate\":0,\"speed\":150", 75, 125 },
        };
        for (const Case& c : cases) {
            const auto at = rowChanges(song(patch(SINE, ticker(c.rate)), 0, "", c.bpm), int(SR * 0.3));
            bool ok = double(at.size()) >= 0.3 * c.hz - 1;
            long worst = 0;
            for (size_t k = 0; k < at.size(); ++k) {
                const long want = std::lround(double(k) * SR / c.hz);
                worst = std::max(worst, std::labs(at[k] - want));
            }
            ok = ok && worst <= 1; // (the rounding of a tick that falls between samples)
            check(ok, std::string("ticks at ") + c.name + ": " + std::to_string(at.size()) + " ticks, each on its sample (worst " + std::to_string(worst) + ")");
        }
        // the same at another host block size: the ticks do not move
        Rig a(song(patch(SINE, ticker("\"rate\":3")), 0), 256), b(song(patch(SINE, ticker("\"rate\":3")), 0), 100);
        std::vector<float> xa, xb;
        a.e().noteOn(0, 69, 100); b.e().noteOn(0, 69, 100);
        a.run(24000, &xa, 256); b.run(24000, &xb, 100);
        double d = 0;
        for (size_t i = 0; i < xa.size(); ++i) d = std::max(d, double(std::fabs(xa[i] - xb[i])));
        check(d < 1e-4, "a note's ticks are where they are whatever the host's block size (max difference " + std::to_string(d) + ")");
    }
    // ---------------------------------------------------------------- the ARP table: 0 4 7, LOOP, END
    {
        const std::string arp = "{\"rate\":0,\"arp\":{\"rows\":[{\"t\":2,\"v\":0},{\"t\":2,\"v\":4},{\"t\":2,\"v\":7},{\"c\":1,\"v\":0}]}}";
        std::vector<int> rows;
        rowChanges(song(patch(SINE, arp)), int(SR * 0.4), &rows);
        bool ok = rows.size() >= 9;
        for (size_t k = 0; k < rows.size(); ++k) ok = ok && rows[k] == int(k % 3);
        check(ok, "an ARP table of three rows and a LOOP plays rows 0 1 2 0 1 2 ...");
        Rig r(song(patch(SINE, arp)));
        std::vector<float> x;
        r.e().noteOn(0, 69, 100);
        r.run(int(SR * 0.25), &x);
        const double want[3] = { 440, 440 * std::pow(2.0, 4 / 12.0), 440 * std::pow(2.0, 7 / 12.0) };
        bool pitches = true;
        std::string got;
        for (int k = 0; k < 6; ++k) { // each row 40 ms (two ticks): the middle 30 ms of it
            const size_t a = size_t(k * 1920 + 300), b = size_t(k * 1920 + 1700);
            const double f = freqOf(x, a, b);
            got += " " + std::to_string(int(std::lround(f)));
            pitches = pitches && std::fabs(f / want[k % 3] - 1) < 0.01;
        }
        check(pitches, "the chord arp plays A, C#, E at the tick rate on one voice (Hz:" + got + ")");
        // END: the table stops, the last row holds; an absolute row plays its note whatever the key
        const std::string endT = "{\"rate\":0,\"arp\":{\"rows\":[{\"t\":1,\"v\":12},{\"t\":1,\"m\":1,\"v\":57},{\"c\":2}]}}";
        Rig e2(song(patch(SINE, endT)));
        std::vector<float> y;
        e2.e().noteOn(0, 69, 100);
        e2.run(int(SR * 0.3), &y);
        const double fEnd = freqOf(y, 4800, 14400);
        check(std::fabs(fEnd / 220 - 1) < 0.01, "an absolute ARP row (57) then END: the note holds at 220 Hz (" + std::to_string(fEnd) + ")");
        // a chord struck together, on one voice: the driver cycles C E G a tone every 2 ticks
        const std::string fold = "{\"rate\":0,\"chord\":2}";
        Rig f(song(patch(SINE, fold)));
        std::vector<float> z;
        f.e().noteOn(0, 69, 100); f.e().noteOn(0, 73, 100); f.e().noteOn(0, 76, 100);
        f.run(int(SR * 0.25), &z);
        int voices = 0;
        for (float a : f.e().status().activity[0]) voices += a >= 0.2f ? 1 : 0;
        bool cyc = true;
        for (int k = 0; k < 6; ++k) { const double fq = freqOf(z, size_t(k * 1920 + 300), size_t(k * 1920 + 1700)); cyc = cyc && std::fabs(fq / want[k % 3] - 1) < 0.01; }
        check(cyc && voices == 1, "a chord struck together folds into one voice that cycles through it (" + std::to_string(voices) + " voice)");
        { // on a MONO track: its first key let go is nothing to come back to
            Rig f(song(patch(SINE, fold), 1));
            f.run(480);
            const auto heard = [&](double hz) { std::vector<float> x; f.run(4800, &x); int n = 0; for (size_t i = 0; i + 480 <= x.size(); i += 480) n += std::fabs(freqOf(x, i, i + 480) / hz - 1) < 0.01; return n; };
            f.e().noteOn(0, 60, 100); f.e().noteOn(0, 64, 100);
            f.run(9600);
            f.e().noteOff(0, 60, 64);
            f.run(2400);
            f.e().noteOn(0, 67, 100);
            f.run(2400);
            const int g = heard(391.995);
            f.e().noteOff(0, 67, 64);
            f.run(2400);
            const int e = heard(329.628);
            f.e().noteOff(0, 64, 64);
            f.run(4800);
            check(g > 8 && e > 8 && f.e().status().heldNotes[0][0] == 0, "MONO: C and E, C let go, G over it and let go: back to E, and nothing is left when that comes up (" + std::to_string(g) + ", " + std::to_string(e) + ", key " + std::to_string(f.e().status().heldNotes[0][0]) + ")");
        }
        // the key that started it is let go first: the others go on without it
        for (const bool first : { true, false }) {
            Rig f(song(patch(SINE, fold)));
            f.run(480);
            for (int n : { 60, 64, 67 }) f.e().noteOn(0, n, 100);
            f.run(9600);
            f.e().noteOff(0, first ? 60 : 64, 64);
            std::vector<float> left;
            f.run(48000, &left);
            const Status st = f.e().status();
            int c = 0, e = 0, g = 0; // (how many of its stretches of 10 ms are at each)
            for (size_t i = 0; i + 480 <= left.size(); i += 480) {
                const double hz = freqOf(left, i, i + 480);
                c += std::fabs(hz / 261.626 - 1) < 0.01; e += std::fabs(hz / 329.628 - 1) < 0.01; g += std::fabs(hz / 391.995 - 1) < 0.01;
            }
            check(st.heldNotes[0][0] != 0 && g > 30 && (first ? e : c) > 30 && (first ? c : e) == 0, std::string(first ? "the first" : "the second") + " key of it let go: the other two go on at their pitches (" + std::to_string(c) + ", " + std::to_string(e) + ", " + std::to_string(g) + ")");
            for (int n : { 60, 64, 67 }) f.e().noteOff(0, n, 64);
            f.run(4800);
            check(f.e().status().heldNotes[0][0] == 0, "and it ends with the last of them");
        }
    }
    // ---------------------------------------------------------------- the STELLATE 84's AND-ed waves
    {
        // a fixed 375 Hz (128 samples a cycle): one cycle of the track's output against the AND of the digital waves
        auto cycle = [&](int wave) {
            Rig r(song(patch(osc(wave, ",\"fixed\":1,\"hz\":375,\"pw\":50"), "")));
            std::vector<float> x;
            r.e().noteOn(0, 60, 127);
            r.run(48000, &x);
            return std::vector<double>(x.begin() + 40000, x.begin() + 40128);
        };
        auto model = [](int wave) {
            std::vector<double> m(128);
            for (int i = 0; i < 128; ++i) {
                const double p = (i + 0.5) / 128;
                const int tri = int((p < 0.5 ? p * 2 : 2 - p * 2) * 4095), saw = int(p * 4095), pul = p < 0.5 ? 4095 : 0;
                const int v = wave == 4 ? (tri & saw) : wave == 5 ? (pul & saw) : wave == 11 ? (pul & tri) : (pul & tri & saw);
                m[size_t(i)] = v / 2047.5 - 1;
            }
            return m;
        };
        for (int wave : { 4, 5, 11, 12 }) {
            const auto x = cycle(wave), m = model(wave);
            double best = -2;
            for (int sh = 0; sh < 128; ++sh) { std::vector<double> r(128); for (int i = 0; i < 128; ++i) r[size_t(i)] = m[size_t((i + sh) % 128)]; best = std::max(best, corr(x, r)); }
            static const char* const names[13] = { "", "", "", "", "TRI&SAW", "PULSE&SAW", "", "", "", "", "", "PULSE&TRI", "PULSE&TRI&SAW" };
            check(best > 0.95, std::string(names[wave]) + " is the AND of the digital waves (correlation " + std::to_string(best) + ")");
        }
    }
    // ---------------------------------------------------------------- the chip tricks: hard sync, ring, the test bit
    {
        // A at 480 Hz (100 samples) runs silent; B a saw at 1210 Hz synced to it: the output repeats every 100 samples
        auto two = [&](const std::string& b, const std::string& drv = "") {
            const std::string ops = "{\"type\":\"OSC\",\"wave\":1,\"fixed\":1,\"hz\":480,\"level\":0,\"env\":{\"a\":0,\"d\":1000,\"s\":100,\"r\":5}}," + b;
            Rig r(song(patch(ops, drv)));
            std::vector<float> x;
            r.e().noteOn(0, 60, 127);
            r.run(24000, &x);
            return x;
        };
        auto periodic = [](const std::vector<float>& x, int P) {
            double d = 0, m = 0;
            for (size_t i = 12000; i < 20000; ++i) { d = std::max(d, double(std::fabs(x[i] - x[i + size_t(P)]))); m = std::max(m, double(std::fabs(x[i]))); }
            return d / (m + 1e-12);
        };
        const auto synced = two(osc(2, ",\"fixed\":1,\"hz\":1210,\"sync\":1")), free = two(osc(2, ",\"fixed\":1,\"hz\":1210"));
        const double ds = periodic(synced, 100), df = periodic(free, 100);
        check(ds < 0.02 && df > 0.3, "hard sync: B restarts with A, so it repeats at A's period (off by " + std::to_string(ds) + "; free " + std::to_string(df) + ")");
        // the same from the WAVE table's SYNC flag (from the operator before: A)
        const auto rowSync = two(osc(2, ",\"fixed\":1,\"hz\":1210"), "{\"wave\":{\"ops\":2,\"rows\":[{\"t\":1,\"v\":-1,\"f\":1}]}}");
        check(periodic(rowSync, 100) < 0.02, "a WAVE row's SYNC flag syncs the operator to the one before it");
        // STELLATE 84 ring: B's triangle with its sign flipped by A's square: |ring| = |plain| sample for sample, the signs differ half the time
        const auto rung = two(osc(1, ",\"fixed\":1,\"hz\":1500,\"ring\":1")), plain = two(osc(1, ",\"fixed\":1,\"hz\":1500"));
        double absd = 0, m = 0;
        int flips = 0, n = 0;
        // (the voices' DC blocker leaves a slow offset: compare the shapes about it, over a short stretch)
        for (size_t i = 12000; i < 12400; ++i) { absd = std::max(absd, std::fabs(std::fabs(double(rung[i])) - std::fabs(double(plain[i])))); m = std::max(m, std::fabs(double(plain[i]))); if (std::fabs(plain[i]) > 0.05 * m) { ++n; flips += (rung[i] > 0) != (plain[i] > 0); } }
        check(absd < 0.05 * m && flips > n / 3 && flips < 2 * n / 3, "STELLATE 84 ring: the triangle's sign follows A's square (" + std::to_string(flips) + " of " + std::to_string(n) + " flipped)");
        // the test bit: the operator is held at zero for the rows that set it
        const auto tested = two(osc(2, ",\"fixed\":1,\"hz\":1210"), "{\"rate\":0,\"wave\":{\"ops\":2,\"rows\":[{\"t\":10,\"v\":-1,\"f\":4},{\"t\":1,\"v\":-1}]}}");
        check(rms(tested, 2000, 9000) < 1e-3 && rms(tested, 12000, 20000) > 0.05, "the test bit holds the operator silent until the row lets it go");
    }
    // ---------------------------------------------------------------- the WAVE table: the STELLATE 84 drum (noise, then pulse, then a falling triangle)
    {
        const std::string drv = "{\"rate\":0,\"wave\":{\"rows\":[{\"t\":2,\"v\":6},{\"t\":2,\"v\":3},{\"t\":1,\"v\":1}]},\"arp\":{\"rows\":[{\"t\":2,\"m\":1,\"v\":96},{\"t\":1,\"v\":0},{\"t\":1,\"v\":-3},{\"t\":1,\"v\":-6},{\"t\":1,\"v\":-9}]}}";
        Rig r(song(patch(osc(1), drv)));
        std::vector<float> x;
        r.e().noteOn(0, 57, 127);
        r.run(int(SR * 0.2), &x);
        // noise: many crossings; then the pitched tone at 220 Hz; at the end a triangle 9 semitones down
        double zc0 = 0;
        for (size_t i = 100; i < 1800; ++i) zc0 += (x[i - 1] < 0) != (x[i] < 0);
        const double fEnd = freqOf(x, size_t(SR * 0.12), size_t(SR * 0.19));
        check(zc0 > 100 && std::fabs(fEnd / (220 * std::pow(2.0, -9 / 12.0)) - 1) < 0.02, "the WAVE and ARP tables make the STELLATE 84 drum: noise, then the tone falling (" + std::to_string(int(zc0)) + " crossings, then " + std::to_string(fEnd) + " Hz)");
    }
    // ---------------------------------------------------------------- PULSE and FILTER programs move the sound; vibrato's delay; portamento
    {
        auto render = [&](const std::string& p, int note = 57, double secs = 0.6) { Rig r(song(p)); std::vector<float> x; r.e().noteOn(0, note, 127); r.run(int(SR * secs), &x); return x; };
        const auto still = render(patch(osc(3, ",\"pw\":50"), "{\"rate\":0}"));
        const auto swept = render(patch(osc(3, ",\"pw\":50"), "{\"rate\":0,\"pulse\":{\"rows\":[{\"t\":1,\"v\":200},{\"t\":40,\"m\":1,\"v\":40},{\"t\":40,\"m\":1,\"v\":-40},{\"c\":1,\"v\":1}]}}"));
        double d = 0;
        for (size_t i = 0; i < still.size(); ++i) d = std::max(d, double(std::fabs(still[i] - swept[i])));
        check(d > 0.1, "a PULSE table sweeps the width (it moves the sound)");
        // the status the screen animates from (section 38): the ticks so far, the WAVE table's wave, the width now
        {
            Rig r(song(patch(osc(3, ",\"pw\":50"), "{\"rate\":0,\"wave\":{\"rows\":[{\"t\":2,\"v\":6},{\"t\":1,\"v\":3}]},\"pulse\":{\"rows\":[{\"t\":1,\"v\":200},{\"t\":40,\"m\":1,\"v\":40}]}}")));
            r.e().noteOn(0, 57, 127);
            r.run(960 * 10 + 10, nullptr, 1);
            const Status st = r.e().status();
            check(st.drvOn[0] && st.drvTick[0] == 11 && st.drvWave[0] == 3 && st.drvPw[0] == 200 + 40 * 10,
                  "the status says the ticks (" + std::to_string(st.drvTick[0]) + "), the wave (" + std::to_string(st.drvWave[0]) + ") and the width (" + std::to_string(st.drvPw[0]) + ")");
        }
        const auto open = render(patch(osc(2), "{\"rate\":0}", 1)), shut = render(patch(osc(2), "{\"rate\":0,\"filter\":{\"rows\":[{\"t\":1,\"v\":20,\"r\":40}]}}", 1));
        check(rms(shut, 10000, 20000) < 0.6 * rms(open, 10000, 20000), "a FILTER table's SET row closes the filter");
        const auto vib = render(patch(SINE, "{\"rate\":0,\"vib\":{\"depth\":100,\"speed\":8,\"delay\":10}}"), 69, 0.8);
        const double f0 = freqOf(vib, 1000, 9000);
        double lo = 1e9, hi = 0;
        for (int k = 0; k < 16; ++k) { const double f = freqOf(vib, size_t(14400 + k * 1200), size_t(14400 + k * 1200 + 900)); lo = std::min(lo, f); hi = std::max(hi, f); }
        check(std::fabs(f0 / 440 - 1) < 0.003 && hi / lo > 1.05, "vibrato waits for its delay (" + std::to_string(f0) + " Hz), then swings (" + std::to_string(lo) + " to " + std::to_string(hi) + ")");
        // portamento on a MONO track: 100 cents a tick from A3 up to A4 takes 12 ticks, in a straight line
        Rig m(song(patch(SINE, "{\"rate\":0,\"porta\":100}", 0, ",\"glideMode\":0"), 1));
        std::vector<float> y;
        m.e().noteOn(0, 57, 127);
        m.run(9600, &y);
        m.e().noteOn(0, 69, 127);
        y.clear();
        m.run(int(SR * 0.4), &y);
        const double fa = freqOf(y, 5 * 960 + 100, 5 * 960 + 900), fb = freqOf(y, 15 * 960, 16 * 960);
        const double semisA = 12 * std::log2(fa / 220);
        check(std::fabs(semisA - 6) < 0.3 && std::fabs(fb / 440 - 1) < 0.005, "portamento moves a semitone a tick (" + std::to_string(semisA) + " semitones on the sixth) and lands on the note");
    }
    // ---------------------------------------------------------------- hard restart: the note before goes, so the next attacks
    {
        const std::string notes = "{\"s\":0,\"n\":57,\"l\":4.5,\"v\":100},{\"s\":4,\"n\":60,\"l\":4,\"v\":100}"; // overlapping: legato on MONO
        auto play = [&](int hr) {
            Rig r(song(patch(osc(3), "{\"rate\":0,\"hr\":" + std::to_string(hr) + "}", 0, ",\"glideMode\":1"), 1, notes, 125));
            std::vector<float> x;
            r.studio.setTransport(1, 0, 0, -1);
            r.studio.command({ Command::Play });
            r.run(int(SR * 0.6), &x);
            return x;
        };
        const auto withHr = play(2), without = play(0);
        // the second note at step 4: 0.48 s at 125 BPM; the two ticks before it (40 ms)
        const size_t at = size_t(4 * 0.12 * SR);
        const double gapHr = rms(withHr, at - 600, at), gap0 = rms(without, at - 600, at);
        check(gapHr < 0.1 * gap0 && rms(withHr, at + 200, at + 2000) > 0.5 * gap0, "hard restart: two ticks before the next note the old one is let go (" + std::to_string(gapHr) + " against " + std::to_string(gap0) + "), and the new one attacks");
    }
    // ---------------------------------------------------------------- the SIMD engine and the reference: the same samples
    {
        const std::string notes = "{\"s\":0,\"n\":57,\"l\":3,\"v\":100},{\"s\":0,\"n\":60,\"l\":3,\"v\":90},{\"s\":0,\"n\":64,\"l\":3,\"v\":80},{\"s\":4,\"n\":62,\"l\":2,\"v\":100},{\"s\":8,\"n\":65,\"l\":6,\"v\":100,\"a\":1},{\"s\":9,\"n\":69,\"l\":5,\"v\":70}";
        const std::string drv = "{\"rate\":2,\"vib\":{\"depth\":30,\"speed\":6,\"delay\":4},\"arp\":{\"rows\":[{\"t\":1,\"v\":0},{\"t\":1,\"v\":12},{\"c\":1,\"v\":0}]},"
                                "\"pulse\":{\"ops\":3,\"rows\":[{\"t\":1,\"v\":800},{\"t\":30,\"m\":1,\"v\":50},{\"t\":30,\"m\":1,\"v\":-50},{\"c\":1,\"v\":1}]},"
                                "\"wave\":{\"ops\":2,\"rows\":[{\"t\":1,\"v\":6},{\"t\":3,\"v\":11,\"f\":1},{\"t\":1,\"v\":3}]},\"filter\":{\"rows\":[{\"t\":1,\"v\":100,\"r\":50},{\"t\":40,\"m\":1,\"v\":-1}]}}";
        const std::string p = patch(osc(3, ",\"pw\":30") + "," + osc(2, ",\"ratio\":5") + "," + osc(1, ",\"ring\":2"), drv, 2);
        uint64_t h[2];
        for (int simd = 0; simd < 2; ++simd) {
            Rig r(song(p, 0, notes, 125), 256, simd == 1);
            r.studio.setTransport(1, 0, 0, -1);
            r.studio.command({ Command::Play });
            std::vector<float> x;
            r.run(int(SR * 2), &x);
            h[simd] = hashOf(x);
        }
        check(h[0] == h[1], "a driven POLY patch plays the same samples on the SIMD engine and the scalar reference");
        // the new waves on a plain patch (no driver: the lanes take it) against the reference
        const std::string plain = patch(osc(11, ",\"pw\":40") + "," + osc(12, ",\"pw\":60,\"ratio\":5"), "");
        for (int simd = 0; simd < 2; ++simd) {
            Rig r(song(plain, 0, notes, 125), 256, simd == 1);
            r.studio.setTransport(1, 0, 0, -1);
            r.studio.command({ Command::Play });
            std::vector<float> x;
            r.run(int(SR * 2), &x);
            h[simd] = hashOf(x);
        }
        check(h[0] == h[1], "PULSE&TRI and PULSE&TRI&SAW play the same samples in the SIMD lanes and the reference");
    }
    // ---------------------------------------------------------------- a patch without a driver: untouched
    {
        const std::string notes = "{\"s\":0,\"n\":57,\"l\":3,\"v\":100},{\"s\":4,\"n\":62,\"l\":2,\"v\":100}";
        const std::string a = patch(osc(2) + "," + osc(3, ",\"ratio\":5"), "", 1), b = a.substr(0, a.size() - 1) + ",\"drv\":null}";
        uint64_t h[2];
        int i = 0;
        for (const std::string& p : { a, b }) {
            Rig r(song(p, 0, notes));
            r.studio.setTransport(1, 0, 0, -1);
            r.studio.command({ Command::Play });
            std::vector<float> x;
            r.run(int(SR), &x);
            h[i++] = hashOf(x);
        }
        check(h[0] == h[1], "a patch whose drv is null plays as one without (the golden renders hold every other)");
    }
    // ---------------------------------------------------------------- the S84 DRUMS kit with a pad muted (section 23): the snare
    // (a driver program) is gone, the kick (another) plays sample for sample as without the mute
    {
        std::string ui = "ui";
        for (const char* d : { "ui", "../ui", "../../ui" }) if (std::ifstream(std::string(d) + "/presets/kits.json")) { ui = d; break; }
        std::ifstream kf(ui + "/presets/kits.json");
        std::stringstream ks; ks << kf.rdbuf();
        bool ok = false;
        const Json kits = Json::parse(ks.str(), &ok);
        std::string kit;
        for (const auto& k : kits.items()) if (presetIs(k, "Chip noise kit")) kit = k["kit"].dump();
        auto drums = [&](int mute) {
            const std::string s = "{\"v\":3,\"name\":\"K\",\"bpm\":125,\"swing\":50,\"key\":0,\"scale\":\"MINOR\",\"master\":80,\"mix\":{\"arbiter\":0,\"limiter\":0},"
                "\"tracks\":[{\"name\":\"D\",\"mode\":3,\"level\":100,\"padMute\":" + std::to_string(mute) + ",\"kit\":" + kit +
                ",\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[{\"s\":0,\"n\":0,\"l\":1,\"v\":110},{\"s\":8,\"n\":1,\"l\":1,\"v\":110}]}]}],"
                "\"scenes\":[{\"id\":\"s1\",\"pats\":[0]}],\"sections\":[{\"scene\":\"s1\",\"bars\":2}],\"fx\":[{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}]}";
            Rig r(s);
            r.studio.setTransport(1, 0, 0, -1);
            r.studio.command({ Command::Play });
            std::vector<float> x;
            r.run(int(SR * 1.5), &x);
            return x;
        };
        const auto all = drums(0), noSnare = drums(2);
        const size_t snare = size_t(8 * 0.12 * SR);
        double same = 0;
        for (size_t i = 0; i < snare - 2000; ++i) same = std::max(same, double(std::fabs(all[i] - noSnare[i])));
        check(ok && !kit.empty() && same < 1e-6 && rms(all, snare, snare + 6000) > 0.01 && rms(noSnare, snare + 100, snare + 6000) < 0.1 * rms(all, snare + 100, snare + 6000),
              "the S84 DRUMS kit with its snare pad muted: the snare is gone, the kick plays as ever");
    }
    // ---------------------------------------------------------------- the demo: FIFTY HERTZ, whole, into s88_fifty_hertz.wav
    {
        std::string ui = "ui";
        for (const char* d : { "ui", "../ui", "../../ui" }) if (std::ifstream(std::string(d) + "/songs/fifty-hertz.json")) { ui = d; break; }
        auto rd = [](const std::string& p) { std::ifstream f(p, std::ios::binary); std::stringstream s; s << f.rdbuf(); return s.str(); };
        const std::string lj = rd(ui + "/samples.json"), lw = rd(ui + "/samples.wav"), tj = rd(ui + "/tables.json"), tw = rd(ui + "/tables.wav"), sj = rd(ui + "/songs/fifty-hertz.json");
        Studio st;
        st.prepare(SR, 256);
        st.loadLibrary(lj, reinterpret_cast<const uint8_t*>(lw.data()), lw.size());
        st.loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
        bool ok = false;
        const Json song = Json::parse(sj, &ok);
        st.setSong(song);
        std::vector<float> L(256), R(256), out;
        std::vector<float*> outs(size_t(2 * numTracks), nullptr);
        std::vector<std::vector<float>> tb(size_t(2 * numTracks), std::vector<float>(256));
        for (int c = 0; c < 2 * numTracks; ++c) outs[size_t(c)] = tb[size_t(c)].data();
        st.engine().process(L.data(), R.data(), outs.data(), 256);
        st.setTransport(1, 0, 0, -1);
        st.command({ Command::Play });
        const double secs = 36 * 4 * 60 / 125.0 + 2;
        double peak[6] = {};
        for (int b = 0; b < int(secs * SR / 256); ++b) {
            st.engine().process(L.data(), R.data(), outs.data(), 256);
            st.idle();
            for (int i = 0; i < 256; ++i) { out.push_back(L[size_t(i)]); out.push_back(R[size_t(i)]); }
            for (int t = 0; t < 6; ++t) for (int i = 0; i < 256; ++i) peak[t] = std::max(peak[t], double(std::fabs(tb[size_t(2 * t)][size_t(i)])));
        }
        std::ofstream f("s88_fifty_hertz.wav", std::ios::binary);
        auto u32 = [&](uint32_t v) { f.write(reinterpret_cast<const char*>(&v), 4); };
        auto u16 = [&](uint16_t v) { f.write(reinterpret_cast<const char*>(&v), 2); };
        const uint32_t bytes = uint32_t(out.size() * 2);
        f.write("RIFF", 4); u32(36 + bytes); f.write("WAVEfmt ", 8); u32(16); u16(1); u16(2); u32(uint32_t(SR)); u32(uint32_t(SR) * 4); u16(4); u16(16);
        f.write("data", 4); u32(bytes);
        for (float x : out) u16(uint16_t(int16_t(std::lround(std::clamp(x, -1.f, 1.f) * 32767))));
        bool all = ok;
        std::string got;
        for (int t = 0; t < 6; ++t) { all = all && peak[t] > 0.01; got += " " + std::to_string(int(std::lround(peak[t] * 100))); }
        check(all, "FIFTY HERTZ plays, every track heard (peaks x100:" + got + "), written to s88_fifty_hertz.wav");
    }
    std::printf("%s\n", failures ? "STELLATE 88 DRIVER TEST FAILED" : "STELLATE 88 DRIVER TEST PASSED");
    return failures ? 1 : 0;
}
