// Five gaps from the old instruments and chips (docs/STELLATE88.md sections 64..68). Checks:
//   MSEG (64): a leg's time on a real voice (its level at the points' times); the walk itself: a curve's bend either way,
//     the sustain point held and let go into the release legs, REPEAT and ALTERNATE loops, HOLD past the sustain, the
//     output inverted; a song without one renders as before (s88golden's)
//   PARAPHONIC (65): the keys summed through one linear filter (two keys together = each alone, summed); one filter
//     envelope (a key struck late is as dark as the filter has become, where a POLY voice starts bright; ANY retriggers
//     it); one amp envelope (FIRST: a late key arrives at the level the envelope has reached, no attack of its own);
//     DIVIDE: two keys an octave apart in phase whenever they are struck
//   BBD (66): the delay is stages / (2 clock) for three chips and clocks; the band narrows as the clock slows (a longer
//     delay on the same chip); the compander halves the level in dB inside the line and gives it back outside (unity);
//     every mode finite and bounded as an insert
//   PLACE (67): the binaural head's ITD (the lag between the ears) and ILD (high frequencies louder at the near ear, low
//     ones nearly equal) at 90, 30, 0 and -90 degrees; ahead, the ears identical; DOPPLER's delay is distance / c; the
//     speakers' image: inside them a pan, beyond them the far speaker's inverted cross-feed
//   the chips' filters (68): CHIP 12's modes (low passes the lows, high the highs), its stepped cutoff (two cutoffs on
//     one register step are the same filter), its resonance quirk (the passband down as the resonance goes up); LED 12
//     fixed at 3.3 kHz, its LED stage switched by SHAPE; the master's LED low-pass
#include "../src/stellate88/Studio.h"
#include "../src/stellate88/Mseg.h"
#include "../src/stellate88/Bbd.h"
#include "../src/stellate88/Spatial.h"
#include "../src/stellate88/Led.h"
#include "../src/stellate88/Filter.h"
#include "../src/stellate88/Insert.h"
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdio>
#include <string>
#include <vector>

using namespace s88;

namespace {
int failures = 0;
void check(bool ok, const char* fmt, double a = 0, double b = 0, double c = 0) {
    char buf[400];
    std::snprintf(buf, sizeof buf, fmt, a, b, c);
    std::printf("%s %s\n", ok ? "ok  " : "FAIL", buf);
    if (!ok) ++failures;
}
constexpr double SR = 48000, kPi = 3.14159265358979323846;
constexpr int BLOCK = 240; // (5 ms)
double db(double x) { return 20 * std::log10(std::max(1e-12, x)); }
double rms(const std::vector<float>& v, size_t a, size_t b) { double s = 0; for (size_t i = a; i < b && i < v.size(); ++i) s += double(v[i]) * v[i]; return std::sqrt(s / double(std::max<size_t>(1, b - a))); }
uint32_t rs = 0x2468ACEu;
float noise() { rs = rs * 1664525u + 1013904223u; return float(int32_t(rs)) / 2147483648.f; }

// ---- the engine with a one-track song: a patch, the track's own settings, MIDI notes at blocks
struct Rig {
    Studio studio;
    std::vector<float> L = std::vector<float>(BLOCK), R = std::vector<float>(BLOCK);
    Rig() { studio.prepare(SR, BLOCK); }
    Engine& e() { return studio.engine(); }
    void load(const std::string& patch, const std::string& track) {
        const std::string s = "{\"v\":4,\"name\":\"V\",\"bpm\":120,\"key\":0,\"scale\":\"MINOR\",\"master\":80,\"tracks\":[{\"name\":\"T\",\"mode\":0,\"midiCh\":1,\"level\":100,\"pan\":0,\"follow\":\"OFF\"" +
                              track + ",\"patch\":" + patch + ",\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[]}]}],\"scenes\":[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[0]}],\"sections\":[{\"scene\":\"s1\",\"bars\":4}]," +
                              "\"fx\":[{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}],\"mix\":{\"glue\":0,\"tape\":0,\"limiter\":0,\"monoBass\":0,\"comp\":0}}";
        studio.setSong(s);
        studio.command({ Command::AllOff });
        std::vector<float> l, r;
        run(80, {}, l, r);
        studio.idle();
    }
    struct Ev { int block, key, vel; }; // vel 0: off
    void run(int blocks, const std::vector<Ev>& evs, std::vector<float>& outL, std::vector<float>& outR) {
        outL.clear(); outR.clear();
        for (int b = 0; b < blocks; ++b) {
            std::vector<MidiEvent> m;
            for (const Ev& x : evs) if (x.block == b) { MidiEvent q; q.offset = 0; q.status = uint8_t(x.vel ? 0x90 : 0x80); q.d1 = uint8_t(x.key); q.d2 = uint8_t(x.vel ? x.vel : 64); m.push_back(q); }
            e().process(L.data(), R.data(), nullptr, BLOCK, m.empty() ? nullptr : m.data(), int(m.size()));
            outL.insert(outL.end(), L.begin(), L.end());
            outR.insert(outR.end(), R.begin(), R.end());
        }
    }
};
// a patch: one sine (or saw) operator, its envelope given, the filter given
std::string patch(const std::string& env, int wave = 0, const std::string& filter = "\"filter\":0", const std::string& menv = "") {
    return "{\"name\":\"P\",\"algo\":11," + filter + ",\"level\":90,\"slop\":0,\"keytrack\":0" + (menv.empty() ? "" : ",\"menv\":" + menv) +
           ",\"ops\":[{\"type\":\"OSC\",\"wave\":" + std::to_string(wave) + ",\"level\":100,\"env\":" + env + "}]}";
}
// the level of a tone over 2.5 ms windows (an RMS envelope), at ms
double levelAt(const std::vector<float>& v, double ms) { const size_t c = size_t(ms / 1000 * SR); return rms(v, c > 60 ? c - 60 : 0, c + 60) * std::sqrt(2.0); }
// the high frequencies' share: the RMS of the first difference over the RMS, 20 ms from ms
double brightAt(const std::vector<float>& v, double ms) {
    const size_t a = size_t(ms / 1000 * SR), b = a + size_t(0.02 * SR);
    double d = 0, s = 0;
    for (size_t i = a + 1; i < b && i < v.size(); ++i) { d += double(v[i] - v[i - 1]) * (v[i] - v[i - 1]); s += double(v[i]) * v[i]; }
    return std::sqrt(d / std::max(1e-18, s));
}
// the lag (samples, from a to b) that best lines b up with a, within +-maxLag
int lagOf(const std::vector<float>& a, const std::vector<float>& b, int maxLag, size_t from, size_t to) {
    int best = 0;
    double bv = -1e300;
    for (int k = -maxLag; k <= maxLag; ++k) {
        double s = 0;
        for (size_t i = from; i < to; ++i) { const long j = long(i) + k; if (j >= 0 && size_t(j) < b.size()) s += double(a[i]) * b[size_t(j)]; }
        if (s > bv) { bv = s; best = k; }
    }
    return best;
}
// a sine through f (one sample in, one out), its gain in dB once settled
template <class F> double sineGain(F f, double hz, double amp = 0.25, size_t n = 24000) {
    std::vector<float> in(n), out(n);
    for (size_t i = 0; i < n; ++i) { in[i] = float(amp * std::sin(2 * kPi * hz * double(i) / SR)); out[i] = f(in[i]); }
    return db(rms(out, n / 2, n) / rms(in, n / 2, n));
}

// ---- the MSEG's walk, stepped a block (16 samples) at a time: its output at ms
struct Walk {
    Mseg m;
    MsegRt r;
    std::vector<float> out; // a value every 1/3 ms
    void go(double ms, bool released, float relMs = 100) { for (double t = 0; t < ms; t += 1000.0 * 16 / SR) out.push_back(msegStep(r, m, released, 1000.0 * 16 / SR, relMs, false)); }
    float at(double ms) const { const size_t i = size_t(ms / (1000.0 * 16 / SR)); return i < out.size() ? out[i] : -1; }
};
Mseg mseg(std::initializer_list<std::array<float, 3>> pts, int sus = -1, int ls = -1, int le = -1, int loop = ML_NONE, int inv = 0) {
    Mseg m;
    for (const auto& p : pts) { m.t[m.n] = p[0]; m.l[m.n] = p[1]; m.c[m.n] = p[2]; ++m.n; }
    m.sus = sus; m.ls = ls; m.le = le; m.loop = loop; m.inv = inv;
    return m;
}
} // namespace

int main() {
    // ================================================================ MSEG (64)
    {
        Walk w; w.m = mseg({ { 100, 1, 0 }, { 100, 0.5f, 0 } }, 1); // up in 100 ms, down to half in 100, held there
        w.go(400, false); w.go(300, true);
        check(std::fabs(w.at(50) - 0.5) < 0.03 && std::fabs(w.at(100) - 1) < 0.03 && std::fabs(w.at(150) - 0.75) < 0.03, "MSEG straight legs: %.2f at 50 ms, %.2f at 100, %.2f at 150", w.at(50), w.at(100), w.at(150));
        check(std::fabs(w.at(350) - 0.5) < 1e-3, "MSEG: held at the sustain point while the key is down (%.3f)", w.at(350));
        check(w.at(690) < 0.02 && w.at(450) < 0.5, "MSEG let go with nothing after the sustain: falls away over R (%.3f at 50 ms, %.4f at 290)", w.at(450), w.at(690));
        Walk q; q.m = mseg({ { 100, 1, 1 } }); q.go(200, false);
        Walk p; p.m = mseg({ { 100, 1, -1 } }); p.go(200, false);
        check(q.at(50) > 0.85 && p.at(50) < 0.15, "MSEG curves: halfway along, %.2f bent up, %.2f bent down", q.at(50), p.at(50));
        Walk rl; rl.m = mseg({ { 50, 1, 0 }, { 50, 0.8f, 0 }, { 100, 0, 0 } }, 1); rl.go(200, false); rl.go(200, true);
        check(std::fabs(rl.at(250) - 0.4) < 0.04 && rl.r.done, "MSEG let go: on into the release legs from the sustain point (%.2f halfway down), then done (%.0f)", rl.at(250), rl.r.done);
        Walk rp; rp.m = mseg({ { 50, 1, 0 }, { 50, 0, 0 } }, -1, 0, 1, ML_REPEAT); rp.go(300, false);
        check(std::fabs(rp.at(125) - 0.5) < 0.05 && std::fabs(rp.at(175) - 0.5) < 0.05 && std::fabs(rp.at(140) - 0.2) < 0.05, "MSEG REPEAT: the fall again every 50 ms (%.2f at 125, %.2f at 140, %.2f at 175)", rp.at(125), rp.at(140), rp.at(175));
        Walk al; al.m = mseg({ { 50, 1, 0 }, { 50, 0, 0 } }, -1, 0, 1, ML_ALTERNATE); al.go(400, false);
        check(al.at(149) > 0.93 && al.at(199) < 0.07 && std::fabs(al.at(125) - 0.5) < 0.05, "MSEG ALTERNATE: back and forth, a triangle (%.2f at 125, %.2f at 150, %.2f at 200)", al.at(125), al.at(149), al.at(199));
        Walk hd; hd.m = mseg({ { 50, 1, 0 }, { 50, 0.3f, 0 }, { 50, 0.7f, 0 } }, 1, -1, -1, ML_HOLD); hd.go(400, false);
        check(std::fabs(hd.at(300) - 0.7) < 1e-3, "MSEG HOLD: past the sustain point to the last, held there (%.3f)", hd.at(300));
        Walk iv; iv.m = mseg({ { 100, 1, 0 } }, 0, -1, -1, ML_NONE, 1); iv.go(200, false);
        check(std::fabs(iv.at(25) - 0.75) < 0.03 && iv.at(150) < 1e-3, "MSEG inverted: 1 - the level (%.2f at 25 ms, %.3f held)", iv.at(25), iv.at(150));
    }
    {
        Rig rig;
        rig.load(patch("{\"a\":2,\"d\":400,\"s\":80,\"r\":50,\"pts\":[[100,100,0],[100,50,0]],\"sus\":1}"), "");
        std::vector<float> l, r;
        rig.run(100, { { 0, 69, 127 } }, l, r);
        const double pk = levelAt(l, 100);
        check(pk > 0.01, "MSEG on a voice: it sounds (%.3f at 100 ms)", pk);
        check(std::fabs(levelAt(l, 50) / pk - 0.5) < 0.05 && std::fabs(levelAt(l, 150) / pk - 0.75) < 0.05 && std::fabs(levelAt(l, 300) / pk - 0.5) < 0.04,
              "MSEG on a voice, timed to the block: %.2f at 50 ms, %.2f at 150, %.2f held", levelAt(l, 50) / pk, levelAt(l, 150) / pk, levelAt(l, 300) / pk);
    }

    // ================================================================ PARAPHONIC (65)
    {
        Rig rig;
        // a saw through a low 12 dB filter whose envelope falls quickly (D 80 ms, S 0): the filter opens at a key and closes
        const std::string P = patch("{\"a\":1,\"d\":10,\"s\":100,\"r\":40}", 2, "\"filter\":1,\"cut\":40,\"res\":0,\"fenv\":60", "{\"a\":1,\"d\":80,\"s\":0,\"r\":60}");
        std::vector<float> poly, para, any, l2;
        rig.load(P, ""); rig.run(120, { { 0, 48, 110 }, { 80, 55, 110 } }, poly, l2);
        rig.load(P, ",\"para\":\"PARA\",\"paraTrig\":\"FIRST\""); rig.run(120, { { 0, 48, 110 }, { 80, 55, 110 } }, para, l2);
        rig.load(P, ",\"para\":\"PARA\",\"paraTrig\":\"ANY\""); rig.run(120, { { 0, 48, 110 }, { 80, 55, 110 } }, any, l2);
        const double t2 = 80 * 5 + 2; // (ms: the second key)
        check(brightAt(poly, t2) > 1.3 * brightAt(para, t2), "PARA FIRST: one filter envelope, a late key as dark as the filter is (%.3f against POLY's own bright start %.3f)", brightAt(para, t2), brightAt(poly, t2));
        check(brightAt(any, t2) > 1.3 * brightAt(para, t2), "PARA ANY: a new key opens the shared filter again (%.3f, FIRST %.3f)", brightAt(any, t2), brightAt(para, t2));
        // the shared VCA: a slow attack (300 ms); FIRST, a key at 400 ms arrives at full level at once; POLY's ramps up
        const std::string Q = patch("{\"a\":300,\"d\":10,\"s\":100,\"r\":40}", 0);
        rig.load(Q, ""); rig.run(100, { { 0, 57, 110 }, { 80, 64, 110 } }, poly, l2);
        rig.load(Q, ",\"para\":\"PARA\",\"paraTrig\":\"FIRST\""); rig.run(100, { { 0, 57, 110 }, { 80, 64, 110 } }, para, l2);
        std::vector<float> one;
        rig.load(Q, ",\"para\":\"PARA\",\"paraTrig\":\"FIRST\""); rig.run(100, { { 0, 57, 110 } }, one, l2);
        // (the level the late key adds, 10 ms after it: as two keys' sum minus the first's alone)
        auto added = [&](const std::vector<float>& two) { std::vector<float> d(two.size()); for (size_t i = 0; i < d.size(); ++i) d[i] = two[i] - one[i]; return levelAt(d, 412); };
        std::vector<float> polyOne;
        rig.load(Q, ""); rig.run(100, { { 0, 57, 110 } }, polyOne, l2);
        std::vector<float> dp(poly.size()); for (size_t i = 0; i < dp.size(); ++i) dp[i] = poly[i] - polyOne[i];
        const double paraAdd = added(para), polyAdd = levelAt(dp, 412), first = levelAt(one, 395);
        check(paraAdd > 0.8 * first && polyAdd < 0.2 * first, "PARA FIRST: one amp envelope, a late key at its level at once (%.3f of %.3f; POLY's own attack %.3f)", paraAdd, first, polyAdd);
        // summed through one linear filter: two keys together are each alone, summed
        const std::string S = patch("{\"a\":1,\"d\":10,\"s\":100,\"r\":40}", 2, "\"filter\":1,\"cut\":70,\"res\":0,\"fenv\":0");
        std::vector<float> a, b, ab;
        rig.load(S, ",\"para\":\"PARA\""); rig.run(40, { { 0, 48, 100 } }, a, l2);
        rig.load(S, ",\"para\":\"PARA\""); rig.run(40, { { 0, 55, 100 } }, b, l2);
        rig.load(S, ",\"para\":\"PARA\""); rig.run(40, { { 0, 48, 100 }, { 0, 55, 100 } }, ab, l2);
        double err = 0, ref = 0;
        for (size_t i = 0; i < ab.size(); ++i) { const double d = double(ab[i]) - a[i] - b[i]; err += d * d; ref += double(ab[i]) * ab[i]; }
        check(ref > 0 && std::sqrt(err / ref) < 0.02, "PARA: the keys summed into one linear filter (two together against each alone, summed: %.4f of the level)", std::sqrt(err / std::max(1e-18, ref)));
        // DIVIDE: two keys an octave apart, struck at different times, lock in phase (their sum the same whenever struck)
        const std::string D = patch("{\"a\":0,\"d\":10,\"s\":100,\"r\":40}", 2);
        std::vector<float> d1, d2;
        // (each on a fresh engine: the same clock at every block)
        { Rig x; x.load(D, ",\"para\":\"DIVIDE\""); x.run(60, { { 0, 48, 100 }, { 10, 60, 100 } }, d1, l2); }
        { Rig x; x.load(D, ",\"para\":\"DIVIDE\""); x.run(60, { { 0, 48, 100 }, { 13, 60, 100 } }, d2, l2); }
        double e2 = 0, r2 = 0;
        for (size_t i = size_t(0.1 * SR); i < size_t(0.28 * SR); ++i) { const double d = double(d1[i]) - d2[i]; e2 += d * d; r2 += double(d1[i]) * d1[i]; }
        check(r2 > 0 && std::sqrt(e2 / r2) < 0.05, "DIVIDE: an octave struck 15 ms apart either time sounds the same (%.4f): one top octave, divided down", std::sqrt(e2 / std::max(1e-18, r2)));
        std::vector<float> o1, o2;
        { Rig x; x.load(D, ""); x.run(60, { { 0, 48, 100 }, { 10, 60, 100 } }, o1, l2); }
        { Rig x; x.load(D, ""); x.run(60, { { 0, 48, 100 }, { 13, 60, 100 } }, o2, l2); }
        double e3 = 0;
        for (size_t i = size_t(0.1 * SR); i < size_t(0.28 * SR); ++i) { const double d = double(o1[i]) - o2[i]; e3 += d * d; }
        check(std::sqrt(e3 / r2) > 0.1, "and POLY's free oscillators do not lock (%.3f)", std::sqrt(e3 / std::max(1e-18, r2)));
    }

    // ================================================================ BBD (66)
    {
        struct Case { int stages; double clock; };
        for (const Case c : { Case { 512, 25600 }, Case { 1024, 25600 }, Case { 4096, 20480 } }) {
            Bbd b;
            b.prepare(SR, 0.5);
            const double d = Bbd::delayOf(c.stages, c.clock);
            b.set(c.stages, d, 0);
            const size_t n = size_t(SR * 0.6);
            std::vector<float> in(n), out(n);
            for (size_t i = 0; i < n; ++i) { in[i] = 0.3f * noise(); out[i] = b.tick(in[i]); }
            const int lag = lagOf(in, out, int(d * SR) + 200, size_t(0.15 * SR), size_t(0.35 * SR));
            check(std::fabs(b.clock() - c.clock) < 1 && std::fabs(lag / SR - d) < 0.0006, "BBD %.0f stages at a %.0f Hz clock: %.2f ms late", c.stages, c.clock, lag / SR * 1000);
        }
        auto gainThrough = [](int stages, double d, double hz) {
            Bbd b; b.prepare(SR, 0.6); b.set(stages, d, 0);
            const size_t n = size_t(SR * 1.2);
            std::vector<float> in(n), out(n);
            for (size_t i = 0; i < n; ++i) { in[i] = float(0.2 * std::sin(2 * kPi * hz * double(i) / SR)); out[i] = b.tick(in[i]); }
            return db(rms(out, n / 2, n) / rms(in, n / 2, n));
        };
        const double fast = gainThrough(4096, 0.05, 3000), slow = gainThrough(4096, 0.5, 3000), low = gainThrough(4096, 0.5, 300);
        check(std::fabs(fast) < 1.5 && slow < fast - 20 && std::fabs(low) < 1.5, "BBD 4096 stages: 3 kHz through at 50 ms (%.1f dB), cut at 500 ms (%.1f dB: the clock slowed, the band with it); 300 Hz still through (%.1f dB)", fast, slow, low);
        check(std::fabs(Bbd::bandwidthOf(Bbd::clockFor(4096, 0.5), SR) - 1556.5) < 1, "BBD band at a 4096 Hz clock: %.0f Hz", Bbd::bandwidthOf(Bbd::clockFor(4096, 0.5), SR));
        // the compander: 20 dB less in, 10 dB less inside the line; the same out as in
        auto comp = [](double amp, double& inner) {
            Bbd b; b.prepare(SR, 0.1); b.set(256, 0.004, 0); b.noiseAmp = b.whineAmp = 0;
            const size_t n = size_t(SR * 1.0);
            std::vector<float> in(n), out(n), mid(n);
            for (size_t i = 0; i < n; ++i) { in[i] = float(amp * std::sin(2 * kPi * 500 * double(i) / SR)); out[i] = b.tick(in[i]); mid[i] = b.inner; }
            inner = db(rms(mid, n / 2, n));
            return db(rms(out, n / 2, n) / rms(in, n / 2, n));
        };
        double iLoud = 0, iQuiet = 0;
        const double gLoud = comp(0.3, iLoud), gQuiet = comp(0.03, iQuiet);
        check(std::fabs((iLoud - iQuiet) - 10) < 1.5, "BBD compander: 20 dB less in, %.1f dB less inside the line (2:1)", iLoud - iQuiet);
        check(std::fabs(gLoud) < 1.5 && std::fabs(gQuiet) < 1.5, "BBD compander: given back outside (%.2f dB loud, %.2f dB quiet)", gLoud, gQuiet);
        // the insert, every mode: finite, bounded, and a chorus wide in stereo and still there in mono
        InsertProc ip;
        ip.prepare(SR);
        for (int m = 0; m < 5; ++m) {
            InsertSlot is; is.type = INS_BBD; is.mode = m; is.mix = 100; is.p[0] = 50; is.p[1] = 80; is.p[2] = 60; is.p[3] = 70;
            Clock clk; clk.sr = SR;
            bool fin = true; double pk = 0, side = 0, mono = 0;
            std::vector<float> L(256), R(256);
            for (int blk = 0; blk < 400; ++blk) {
                for (int i = 0; i < 256; ++i) { const float x = blk < 300 ? 0.5f * float(std::sin(2 * kPi * 220 * (blk * 256 + i) / SR)) : 0.f; L[size_t(i)] = R[size_t(i)] = x; }
                ip.process(is, L.data(), R.data(), 256, clk, 1);
                for (int i = 0; i < 256; ++i) { fin &= std::isfinite(L[size_t(i)]) && std::isfinite(R[size_t(i)]); pk = std::max(pk, double(std::fabs(L[size_t(i)]))); if (blk > 100 && blk < 300) { side += std::fabs(L[size_t(i)] - R[size_t(i)]); mono += std::fabs(0.5 * (L[size_t(i)] + R[size_t(i)]) - 0.5 * std::sin(2 * kPi * 220 * (blk * 256 + i) / SR)); } }
            }
            check(fin && pk < 4 && (m > 2 || side > 1), "BBD mode %.0f as an insert: finite, bounded (peak %.2f), the chorus wide (%.0f)", m, pk, side);
            check(mono > 1000, "and heard in mono (%.0f)", mono);
        }
    }

    // ================================================================ PLACE (67)
    {
        auto place = [](int render, float az, float el, float dist, bool doppler, std::vector<float>& in, std::vector<float>& L, std::vector<float>& R) {
            Spatial s; s.prepare(SR);
            L = in; R = in;
            for (size_t i = 0; i < in.size(); i += 256) s.process(render, az, el, dist, doppler, false, L.data() + i, R.data() + i, int(std::min<size_t>(256, in.size() - i)));
        };
        const size_t n = size_t(SR * 0.5);
        std::vector<float> nz(n), L, R;
        for (auto& x : nz) x = 0.3f * noise();
        for (const float az : { 90.f, 30.f, -90.f }) {
            place(PLACE_PHONES, az, 0, 2, false, nz, L, R);
            const int lag = lagOf(R, L, 60, 2000, n - 100); // (L later than R: positive)
            const double itd = Spatial::itdOf(az, 0) * SR;
            check(std::abs(lag - int(std::lround(itd))) <= 1, "PHONES at %.0f degrees: the far ear %.0f samples late (the head's ITD %.1f)", az, lag, itd);
        }
        auto ild = [&](float az, double hz) {
            std::vector<float> s(n);
            for (size_t i = 0; i < n; ++i) s[i] = float(0.3 * std::sin(2 * kPi * hz * double(i) / SR));
            place(PLACE_PHONES, az, 0, 2, false, s, L, R);
            return db(rms(R, n / 2, n) / rms(L, n / 2, n));
        };
        const double hi = ild(90, 6000), lo = ild(90, 200), hi30 = ild(30, 6000), back = ild(-90, 6000);
        check(hi > 12 && lo < 3 && lo > 0 && hi30 > 3 && hi30 < hi, "PHONES ILD: at 90 degrees %.1f dB at 6 kHz, %.1f dB at 200 Hz; at 30, %.1f dB", hi, lo, hi30);
        check(std::fabs(back + hi) < 0.5, "PHONES ILD at -90 the mirror (%.1f dB)", back);
        place(PLACE_PHONES, 0, 0, 2, false, nz, L, R);
        double diff = 0; for (size_t i = 0; i < n; ++i) diff = std::max(diff, double(std::fabs(L[i] - R[i])));
        check(diff < 1e-6, "PHONES ahead: the ears the same (%.1g)", diff);
        // DOPPLER: the distance delays it, distance / c
        place(PLACE_PHONES, 0, 0, 20, true, nz, L, R);
        const int dl = lagOf(nz, L, 3200, 4000, n - 4000);
        check(std::abs(dl - int(std::lround(20 / Spatial::C * SR))) <= 2, "DOPPLER at 20 m: %.0f samples late (%.0f)", dl, 20 / Spatial::C * SR);
        // SPEAKERS: a pan inside them; beyond, the far one's cross-feed inverted
        std::vector<float> s(n);
        for (size_t i = 0; i < n; ++i) s[i] = float(0.3 * std::sin(2 * kPi * 300 * double(i) / SR));
        place(PLACE_SPEAKERS, 15, 0, 2, false, s, L, R);
        const double inside = db(rms(R, n / 2, n) / rms(L, n / 2, n));
        place(PLACE_SPEAKERS, 90, 0, 2, false, s, L, R);
        double corr = 0; for (size_t i = n / 2; i < n; ++i) corr += double(L[i]) * R[i];
        check(inside > 3 && inside < 30 && corr < 0, "SPEAKERS: 15 degrees right a pan (%.1f dB), 90 degrees past the right speaker the left one inverted (correlation %.3f)", inside, corr);
    }

    // ================================================================ the chips' filters (68)
    {
        using isd::Filter;
        auto gain = [](int m, double hz, double fc, double res, double shape) {
            Filter f; size_t i = 0;
            return sineGain([&](float x) { if (i++ % 16 == 0) f.set(m, fc, res, SR, false, i == 1 ? 0 : 16, shape); return f.tickMono(x); }, hz, 0.1);
        };
        using namespace isd;
        const double lpLo = gain(FILTER_CHIP12, 100, 1000, 0.2, 0), lpHi = gain(FILTER_CHIP12, 8000, 1000, 0.2, 0);
        const double hpLo = gain(FILTER_CHIP12, 100, 1000, 0.2, 0.65), hpHi = gain(FILTER_CHIP12, 8000, 1000, 0.2, 0.65);
        check(std::fabs(lpLo) < 2 && lpHi < -25 && hpHi > -2 && hpLo < -25, "CHIP 12: LOW passes 100 Hz (%.1f dB), cuts 8 kHz (%.1f); HIGH cuts 100 Hz (%.1f)", lpLo, lpHi, hpLo);
        const double s1 = gain(FILTER_CHIP12, 120, 100.9, 0.5, 0), s2 = gain(FILTER_CHIP12, 120, 103.0, 0.5, 0), s3 = gain(FILTER_CHIP12, 120, 106.5, 0.5, 0);
        check(std::fabs(s1 - s2) < 1e-6 && std::fabs(s3 - s1) > 0.05, "CHIP 12: the cutoff an 11-bit register (two cutoffs on one step the same: %.4f, %.4f; the next step %.4f)", s1, s2, s3);
        const double q0 = gain(FILTER_CHIP12, 100, 2000, 0, 0), q1 = gain(FILTER_CHIP12, 100, 2000, 1, 0), pk = gain(FILTER_CHIP12, 2000, 2000, 1, 0);
        check(q1 < q0 - 3 && pk > q1 + 3, "CHIP 12 resonance quirk: the passband down as it rises (%.1f dB to %.1f), the peak over it (%.1f)", q0, q1, pk);
        const double led0 = gain(FILTER_LED12, 8000, 500, 0, 0), led1 = gain(FILTER_LED12, 8000, 500, 0, 1), led1b = gain(FILTER_LED12, 8000, 15000, 1, 1), ledLo = gain(FILTER_LED12, 100, 500, 0, 1);
        check(led1 < led0 - 12 && std::fabs(led1 - led1b) < 0.01 && std::fabs(ledLo) < 0.5, "LED 12 at 8 kHz: %.1f dB, %.1f with the LED on; fixed whatever the cutoff; 100 Hz through (%.2f dB)", led0, led1, ledLo);
        LedFilter led; led.prepare(SR);
        auto ledGain = [&](double hz) { led.reset(); return sineGain([&](float x) { float l = x, r = x; led.process(&l, &r, 1); return l; }, hz); };
        const double a = ledGain(1000), b = ledGain(3300), c = ledGain(10000);
        check(std::fabs(a) < 1 && std::fabs(b + 3) < 0.5 && c < -18, "the master's LED low-pass: %.1f dB at 1 kHz, %.1f at 3.3 kHz, %.1f at 10 kHz", a, b, c);
    }

    std::printf(failures ? "\n%d FAILED\n" : "\nall passed\n", failures);
    return failures ? 1 : 0;
}
