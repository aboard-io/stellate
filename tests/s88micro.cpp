// The DSP-88's microcode (docs/STELLATE88.md section 49; src/stellate88/Micro.h):
//   - the factory ECHO written in it (ui/micro/echo.json) plays sample for sample as the C++ ECHO (Reverb.cpp), at
//     several settings and block lengths, and its price is printed beside the C++ one's;
//   - the verifier refuses the hostile: an unknown instruction, an operand out of range, a write to an input, a line
//     too long, a version too new, a constant not finite, a program too long or over budget;
//   - the engine owns the output: a deafening program through the USER insert comes out finite and within +-4;
//   - a song's USER insert plays its program; a song without one is untouched (its price, its sound);
//   - a native block (NATIVE: one of the machine's own inserts, called from the microcode) plays sample for sample as
//     the insert itself, at its price; the verifier refuses one it does not know, a fifth, a pair past B15.
#include "../src/stellate88/Engine.h"
#include "../src/stellate88/Insert.h"
#include "../src/stellate88/Micro.h"
#include "../src/stellate88/Reverb.h"
#include <array>
#include "../src/stellate88/Samples.h"
#include "../src/stellate88/Studio.h"
#include "../src/stellate88/Dests.h"
#include <chrono>
#include <cmath>
#include <cstdio>
#include <fstream>
#include <sstream>
#include <string>
#include <vector>

using namespace s88;

namespace {
int failures = 0;
void check(bool ok, const std::string& what) { std::printf("%s %s\n", ok ? "ok  " : "FAIL", what.c_str()); if (!ok) ++failures; }
constexpr double SR = 48000;

std::string slurp(const std::string& path) { std::ifstream f(path); std::stringstream b; b << f.rdbuf(); return b.str(); }
Json echoJson() { return Json::parse(slurp(std::string(S88_UI_DIR) + "/micro/echo.json")); }

// a test signal: a chord with a noise burst every half second, then silence (the tail)
std::vector<float> signal(size_t n, int ch) {
    std::vector<float> x(n);
    uint32_t r = 12345u + uint32_t(ch);
    for (size_t i = 0; i < n; ++i) {
        const double t = double(i) / SR;
        double v = t < 3 ? 0.3 * std::sin(2 * M_PI * 220 * t) + 0.2 * std::sin(2 * M_PI * 331 * t + ch) : 0;
        if (std::fmod(t, 0.5) < 0.02 && t < 3) { r = r * 1664525u + 1013904223u; v += (double(r >> 8) / double(1 << 23) - 1) * 0.6; }
        x[i] = float(v);
    }
    return x;
}

// ---- (49.6) the frame instructions: spectra on a hop, the bin instructions, convolution
double dbOf(double x) { return 20 * std::log10(std::max(x, 1e-30)); }
// the level of a frequency in a signal (a Goertzel over n samples from i0)
double toneAt(const std::vector<float>& x, size_t i0, size_t n, double hz) {
    const double w = 2 * M_PI * hz / SR, c = 2 * std::cos(w);
    double s1 = 0, s2 = 0;
    for (size_t i = i0; i < i0 + n && i < x.size(); ++i) { const double s0 = double(x[i]) + c * s1 - s2; s2 = s1; s1 = s0; }
    return std::sqrt(std::max(0.0, s1 * s1 + s2 * s2 - c * s1 * s2)) / double(n);
}
mc::Prog progOf(const std::string& js) { return mc::fromJson(Json::parse(js)); }
// a program run over a signal in blocks of B, the knobs p; the left channel out
std::vector<float> runProg(const mc::Prog& p, const std::vector<float>& L, const std::vector<float>& R, int B, const float* knobs, std::vector<float>* outR = nullptr, double* ns = nullptr) {
    mc::Machine m;
    m.load(p, SR);
    std::vector<float> a(L.size()), b(L.size());
    const auto t0 = std::chrono::steady_clock::now();
    for (size_t i = 0; i < L.size(); i += size_t(B)) { const int n = int(std::min(size_t(B), L.size() - i)); m.run4(&L[i], &R[i], &a[i], &b[i], n, knobs, 120, 0, 0); }
    if (ns) *ns = std::chrono::duration<double, std::nano>(std::chrono::steady_clock::now() - t0).count() / double(L.size());
    if (outR) *outR = b;
    return a;
}
std::vector<float> noise(size_t n, uint32_t seed, double amp) {
    std::vector<float> x(n);
    for (size_t i = 0; i < n; ++i) { seed = seed * 1664525u + 1013904223u; x[i] = float((double(seed >> 8) / double(1 << 23) - 1) * amp); }
    return x;
}
// direct-form convolution (the reference)
std::vector<double> direct(const std::vector<float>& x, const std::vector<float>& h) {
    std::vector<double> y(x.size(), 0.0);
    for (size_t i = 0; i < x.size(); ++i) {
        double acc = 0;
        const size_t kn = std::min(h.size(), i + 1);
        for (size_t k = 0; k < kn; ++k) acc += double(h[k]) * double(x[i - k]);
        y[i] = acc;
    }
    return y;
}

void frameTests() {
    const float k0[4] = { 0, 0, 0, 0 };
    const std::vector<float> nz = noise(size_t(SR), 77u, 0.5), nz2 = noise(size_t(SR), 99u, 0.5);
    // the round trip: FFT then IFFT gives the track back, a frame late, within -90 dB, at every size and in odd blocks
    for (int N : { 256, 512, 1024, 2048 })
        for (int B : { 256, 37 }) {
            const mc::Prog p = progOf("{\"mc\":3,\"frames\":[" + std::to_string(N) + "," + std::to_string(N) + "],\"code\":[[\"FFT\",0,0],[\"IFFT\",2,0],[\"FFT\",1,1],[\"IFFT\",3,1],[\"BMOV\",0,2],[\"BMOV\",1,3]]}");
            std::vector<float> outR;
            const std::vector<float> y = runProg(p, nz, nz2, B, k0, &outR);
            double err = 0, peak = 0;
            for (size_t i = size_t(2 * N); i < nz.size(); ++i) { err = std::max(err, std::max(std::fabs(double(y[i]) - nz[i - size_t(N)]), std::fabs(double(outR[i]) - nz2[i - size_t(N)]))); peak = std::max(peak, double(std::fabs(nz[i]))); }
            check(p.ok && p.latency == N && dbOf(err / peak) < -90, "FFT then IFFT at " + std::to_string(N) + " in blocks of " + std::to_string(B) + ": the track back " + std::to_string(N)
                + " samples late (latency " + std::to_string(p.latency) + "), within " + std::to_string(dbOf(err / peak)) + " dB" + (p.ok ? "" : ": " + p.error));
        }
    // FREEZE: a tone held while the key is down, the track gone silent under it; let go, silence
    {
        const mc::Prog p = progOf("{\"mc\":3,\"frames\":[1024,1024],\"code\":[[\"FFT\",0,0],[\"FFREEZE\",1,0,0],[\"IFFT\",2,1],[\"BMOV\",0,2],[\"BMOV\",1,2]]}");
        const size_t n = size_t(1.5 * SR), half = size_t(0.5 * SR);
        std::vector<float> x(n, 0.f);
        for (size_t i = 0; i < half; ++i) x[i] = float(0.5 * std::sin(2 * M_PI * 440 * double(i) / SR));
        mc::Machine m;
        m.load(p, SR);
        std::vector<float> y(n), r(n);
        for (size_t i = 0; i < n; i += 128) {
            const float held[4] = { i >= half - 4096 && i < size_t(SR) ? 100.f : 0.f, 0, 0, 0 }; // (held from just before the tone stops until a second)
            m.run4(&x[i], &x[i], &y[i], &r[i], int(std::min<size_t>(128, n - i)), held, 120, 0, 0);
        }
        const double before = toneAt(y, size_t(0.3 * SR), 4800, 440), during = toneAt(y, size_t(0.8 * SR), 4800, 440), after = toneAt(y, size_t(1.3 * SR), 4800, 440);
        check(p.ok && during > 0.5 * before && after < 0.01 * before, "FFREEZE holds a 440 Hz tone while held, the track silent under it (" + std::to_string(dbOf(during / before)) + " dB), and lets it go ("
            + std::to_string(dbOf(after / before)) + " dB)" + (p.ok ? "" : ": " + p.error));
    }
    // SHIFT: a sine at bin 40 of 1024 moved 8 bins up, 5 down
    for (int sh : { 8, -5 }) {
        const int N = 1024, kin = 40;
        const double hz = kin * SR / N, to = (kin + sh) * SR / N;
        const mc::Prog p = progOf("{\"mc\":3,\"frames\":[1024,1024],\"init\":[0,0,0,0,0,0,0,0," + std::to_string(sh) + "],\"code\":[[\"FFT\",0,0],[\"FSHIFT\",1,0,8],[\"IFFT\",2,1],[\"BMOV\",0,2],[\"BMOV\",1,2]]}");
        std::vector<float> x(static_cast<size_t>(SR));
        for (size_t i = 0; i < x.size(); ++i) x[i] = float(0.5 * std::sin(2 * M_PI * hz * double(i) / SR));
        const std::vector<float> y = runProg(p, x, x, 256, k0);
        const double moved = toneAt(y, 20000, 19200, to), left = toneAt(y, 20000, 19200, hz), in = toneAt(x, 20000, 19200, hz);
        check(p.ok && moved > 0.5 * in && left < 0.01 * moved, "FSHIFT " + std::to_string(sh) + " bins: " + std::to_string(hz) + " Hz moved to " + std::to_string(to) + " Hz (" + std::to_string(dbOf(moved / in))
            + " dB there, " + std::to_string(dbOf(left / moved)) + " dB left where it was)" + (p.ok ? "" : ": " + p.error));
    }
    // the other bin instructions run, verify and are heard (each into an IFFT)
    {
        const char* ops[] = { "[\"FBAND\",1,0,8]", "[\"FCURVE\",1,0,4]", "[\"FBLUR\",1,0,8]", "[\"FMORPH\",1,0,8,2]", "[\"FKEEP\",1,0,8]", "[\"FROBOT\",1,0,0,0]", "[\"FROBOT\",1,0,0,1]", "[\"FVOCODE\",1,0,8,2]" };
        for (const char* op : ops) {
            const std::string js = std::string("{\"mc\":3,\"frames\":[512,512,512],\"init\":[0,0,0,0,0,0,0,0,200,4000,1,0.1],\"code\":[[\"FFT\",0,0],[\"FFT\",2,1],[\"BSET\",4,0,0,0.7],") + op + ",[\"IFFT\",2,1],[\"BMOV\",0,2],[\"BMOV\",1,2]]}";
            const mc::Prog p = progOf(js);
            const std::vector<float> y = runProg(p, nz, nz2, 128, k0);
            double e = 0; bool fin = true;
            for (size_t i = 4096; i < y.size(); ++i) { e += double(y[i]) * y[i]; fin = fin && std::isfinite(y[i]); }
            check(p.ok && fin && e > 1, std::string("a bin instruction ") + op + " verifies, runs and is heard (" + std::to_string(e) + ")" + (p.ok ? "" : ": " + p.error));
        }
    }
    // KEEP 1: a sine and quiet noise, the sine kept alone
    {
        const mc::Prog p = progOf("{\"mc\":3,\"frames\":[1024,1024],\"init\":[0,0,0,0,0,0,0,0,3],\"code\":[[\"FFT\",0,0],[\"FKEEP\",1,0,8],[\"IFFT\",2,1],[\"BMOV\",0,2],[\"BMOV\",1,2]]}");
        std::vector<float> x(static_cast<size_t>(SR));
        const std::vector<float> q = noise(x.size(), 5u, 0.05);
        for (size_t i = 0; i < x.size(); ++i) x[i] = float(0.5 * std::sin(2 * M_PI * 40 * SR / 1024 * double(i) / SR)) + q[i];
        const std::vector<float> y = runProg(p, x, x, 64, k0);
        const double tone = toneAt(y, 20000, 19200, 40 * SR / 1024), off = toneAt(y, 20000, 19200, 300 * SR / 1024), offIn = toneAt(x, 20000, 19200, 300 * SR / 1024);
        check(p.ok && tone > 0.2 && off < 0.1 * offIn, "FKEEP 3: the sine kept, the noise elsewhere gone (" + std::to_string(dbOf(off / offIn)) + " dB)");
    }
    // CONV: SHORT impulses (a factory cabinet, a sample's 40 ms) against direct form, within -80 dB, no latency
    {
        auto conv = [&](mc::Prog p, const std::string& what) {
            const std::vector<float> x = noise(size_t(0.5 * SR), 3u, 0.5);
            mc::Machine m;
            m.load(p, SR);
            std::vector<float> y(x.size()), r(x.size());
            for (size_t i = 0; i < x.size(); i += 37) { const int n = int(std::min<size_t>(37, x.size() - i)); m.run4(&x[i], &x[i], &y[i], &r[i], n, k0, 120, 0, 0); }
            const std::vector<float>* h = m.frames() ? mc::frameImpulse(*m.frames(), 0) : nullptr;
            if (!p.ok || !h) { check(false, what + ": " + p.error); return; }
            const std::vector<double> ref = direct(x, *h);
            double err = 0, peak = 0;
            for (size_t i = 0; i < x.size(); ++i) { err = std::max(err, std::fabs(double(y[i]) - ref[i])); peak = std::max(peak, std::fabs(ref[i])); }
            check(p.latency == 0 && dbOf(err / peak) < -80 && h->size() > 100, what + " (" + std::to_string(h->size()) + " points, " + std::to_string(p.cost) + " cycles): direct form's to "
                + std::to_string(dbOf(err / peak)) + " dB, no latency");
        };
        conv(progOf("{\"mc\":3,\"irs\":[[\"@BOX 1X12\",0.02]],\"code\":[[\"CONV\",2,0,0,0],[\"BMOV\",0,2],[\"BMOV\",1,2]]}"), "CONV through the factory's BOX 1X12");
        mc::Prog sp = progOf("{\"mc\":3,\"irs\":[[\"MY BODY\",0.05]],\"code\":[[\"CONV\",2,0,0,0],[\"BMOV\",0,2],[\"BMOV\",1,2]]}");
        auto body = std::make_shared<std::vector<float>>(noise(size_t(0.04 * 32000), 11u, 1.0));
        for (size_t i = 0; i < body->size(); ++i) (*body)[i] *= float(std::exp(-double(i) / 300));
        if (!sp.irs.empty()) { sp.irs[0].data = body; sp.irs[0].rate = 32000; }
        conv(sp, "CONV through a sample's 40 ms (at 32 kHz, resampled)");
        mc::Prog none = progOf("{\"mc\":3,\"irs\":[[\"NOT THERE\",0.05]],\"code\":[[\"CONV\",2,0,0,0],[\"BMOV\",0,2],[\"BMOV\",1,2]]}");
        const std::vector<float> y = runProg(none, nz, nz, 64, k0);
        double e = 0; for (float v : y) e += double(v) * v;
        check(none.ok && e == 0, "CONV through a sample not found: silence");
        // (spec 73) outside a song: the program's impulse found in the library by its name (resolveImpulses, as microRun does)
        Bank lib;
        lib.addSample(body->data(), body->size(), 32000, "MY BODY");
        mc::Prog out = progOf("{\"mc\":3,\"irs\":[[\"MY BODY\",0.05]],\"code\":[[\"CONV\",2,0,0,0],[\"BMOV\",0,2],[\"BMOV\",1,2]]}");
        resolveImpulses(out, lib);
        const std::vector<float> yo = runProg(out, nz, nz, 64, k0);
        double eo = 0; for (float v : yo) eo += double(v) * v;
        check(out.ok && out.irs[0].data && eo > 1e-3, "CONV on a sample outside a song: found in the library by its name, heard (" + std::to_string(eo) + ")");
    }
    // LONG: the CONVOLVER's partitions (64 direct, then 64, 512, 4096) against direct form, a 2 s impulse
    {
        const std::vector<float> h = mc::factoryImpulse(1, 0, SR, 2.0);
        mc::Convolver cv;
        cv.build({ h }, 1, { 64, 512, 4096 }, { 1024, 8192, 1 << 30 });
        const std::vector<float> x = noise(size_t(0.4 * SR), 8u, 0.5);
        std::vector<double> y(x.size());
        for (size_t i = 0; i < x.size(); ++i) { const double v = x[i]; cv.tick(&v, &y[i]); }
        const std::vector<double> ref = direct(x, h);
        double err = 0, peak = 0;
        for (size_t i = 0; i < x.size(); ++i) { err = std::max(err, std::fabs(y[i] - ref[i])); peak = std::max(peak, std::fabs(ref[i])); }
        check(h.size() == size_t(2 * SR) && dbOf(err / peak) < -80, "the CONVOLVER's partitions over SHEET's 2 s: direct form's to " + std::to_string(dbOf(err / peak)) + " dB, no latency");
    }
    // the CONVOLVER keeps its spectra in floats, half the memory: how far that is from the doubles a program's CONV keeps
    for (int k = 0; k < mc::NIMPULSE; ++k) {
        const std::vector<std::vector<float>> h = { mc::factoryImpulse(k, 0, SR, 2.4), mc::factoryImpulse(k, 1, SR, 2.4) };
        mc::Convolver a;
        mc::InsertConvolver b;
        a.build(h, 2, { 64, 512, 4096 }, { 1024, 8192, 1 << 30 });
        b.build(h, 2, { 64, 512, 4096 }, { 1024, 8192, 1 << 30 });
        const std::vector<float> l = noise(size_t(4 * SR), 8u, 0.5), r = noise(size_t(4 * SR), 9u, 0.5);
        double diff = 0, all = 0, most = 0, peak = 0;
        for (size_t i = 0; i < l.size(); ++i) {
            const double x[2] = { l[i], r[i] };
            double ya[2], yb[2];
            a.tick(x, ya); b.tick(x, yb);
            for (int c = 0; c < 2; ++c) { const double d = std::fabs(ya[c] - yb[c]); diff += d * d; all += ya[c] * ya[c]; most = std::max(most, d); peak = std::max(peak, std::fabs(ya[c])); }
        }
        check(dbOf(most / peak) < -110, std::string("the CONVOLVER in floats, ") + mc::IMPULSE_NAMES[k] + ": " + std::to_string(10 * std::log10(diff / all)) + " dB from doubles, " + std::to_string(dbOf(most / peak)) + " at the most");
    }
    // the factory's impulses: made, finite, each its length, the right channel apart from the left
    for (int k = 0; k < mc::NIMPULSE; ++k) {
        const std::vector<float> l = mc::factoryImpulse(k, 0, SR, 8), r = mc::factoryImpulse(k, 1, SR, 8);
        double e = 0, d = 0; bool fin = true;
        for (size_t i = 0; i < l.size(); ++i) { e += double(l[i]) * l[i]; d += std::fabs(double(l[i]) - r[i]); fin = fin && std::isfinite(l[i]); }
        check(fin && std::fabs(e - 1) < 1e-3 && d > 0 && mc::impulseIndex(std::string("@") + mc::IMPULSE_NAMES[k]) == k,
            std::string("the factory's impulse ") + mc::IMPULSE_NAMES[k] + ": " + std::to_string(double(l.size()) / SR) + " s, its energy 1, the right apart from the left");
    }
    // the verifier: the declarations and the order
    {
        auto bad = [](const std::string& js, const std::string& what) { const mc::Prog p = progOf(js); check(!p.ok, "refused: " + what + (p.ok ? "" : " (" + p.error + ")")); };
        bad("{\"mc\":3,\"frames\":[300],\"code\":[]}", "a spectrum of 300 points");
        bad("{\"mc\":3,\"frames\":[256,256,256,256,256,256,256,256,256],\"code\":[]}", "nine spectra");
        bad("{\"mc\":3,\"frames\":[256],\"code\":[[\"IFFT\",2,0]]}", "a spectrum heard before it is made");
        bad("{\"mc\":3,\"frames\":[256],\"code\":[[\"FFT\",0,0],[\"FFT\",0,1]]}", "a spectrum made twice");
        bad("{\"mc\":3,\"frames\":[256],\"code\":[[\"FFT\",0,0],[\"IFFT\",2,0],[\"IFFT\",3,0]]}", "a spectrum heard twice");
        bad("{\"mc\":3,\"frames\":[256,512],\"code\":[[\"FFT\",0,0],[\"FBLUR\",1,0,8]]}", "spectra of two sizes");
        bad("{\"mc\":3,\"frames\":[256],\"code\":[[\"FFT\",1,0]]}", "a spectrum not declared");
        bad("{\"mc\":3,\"frames\":[256],\"code\":[[\"FFT\",0,0,0,0,1]]}", "a frame instruction with the float flag");
        bad("{\"mc\":2,\"frames\":[256],\"code\":[[\"FFT\",0,0]]}", "a frame instruction in a version 2 program");
        bad("{\"mc\":3,\"irs\":[[\"@SHEET\",0.06]],\"code\":[]}", "an impulse of 60 ms in a program");
        bad("{\"mc\":3,\"irs\":[[\"A\",0.01],[\"B\",0.01],[\"C\",0.01]],\"code\":[]}", "three impulses");
        bad("{\"mc\":3,\"irs\":[[\"A\",0.01]],\"code\":[[\"CONV\",2,0,0,1]]}", "an impulse not declared");
        const mc::Prog live = progOf("{\"mc\":3,\"frames\":[256],\"code\":[[\"FFT\",0,0],[\"IFFT\",0,0]]}");
        check(live.ok && !mc::liveOk(live), "a program with spectra may not run LIVE");
    }
    // the prices: each instruction's time measured, beside its price (against BQ's 10, as the others are priced)
    {
        const std::vector<float> x = noise(size_t(2 * SR), 21u, 0.5);
        double nsBase = 0, nsBq = 0;
        runProg(progOf("{\"mc\":3,\"code\":[]}"), x, x, 256, k0, nullptr, &nsBase);
        runProg(progOf("{\"mc\":3,\"init\":[0,0,0,0,0,0,0,0,1000],\"code\":[[\"QLP\",0,8,0,0.7],[\"BQ\",2,0,0,0],[\"BQ\",3,1,0,1],[\"BQ\",4,0,0,0],[\"BQ\",5,1,0,1]]}"), x, x, 256, k0, nullptr, &nsBq);
        const double perCycle = (nsBq - nsBase) / 40; // (four BQs, 40 cycles)
        std::printf("     a cycle is %.3f ns here (four BQs: %.1f ns a sample)\n", perCycle, nsBq - nsBase);
        for (int N : { 256, 512, 1024, 2048 }) {
            const std::string fr = std::to_string(N);
            double nsF = 0, nsFI = 0;
            const mc::Prog pf = progOf("{\"mc\":3,\"frames\":[" + fr + "],\"code\":[[\"FFT\",0,0]]}");
            const mc::Prog pfi = progOf("{\"mc\":3,\"frames\":[" + fr + "],\"code\":[[\"FFT\",0,0],[\"IFFT\",2,0]]}");
            runProg(pf, x, x, 256, k0, nullptr, &nsF);
            runProg(pfi, x, x, 256, k0, nullptr, &nsFI);
            std::printf("     %4d: FFT %.1f ns a sample (%.1f cycles; priced %d), IFFT %.1f (%.1f; priced %d)", N, nsF - nsBase, (nsF - nsBase) / perCycle, pf.cost, nsFI - nsF, (nsFI - nsF) / perCycle, pfi.cost - pf.cost);
            const char* bins[] = { "FBAND\",1,0,8", "FCURVE\",1,0,4", "FFREEZE\",1,0,8", "FBLUR\",1,0,8", "FSHIFT\",1,0,8", "FMORPH\",1,0,8,0", "FKEEP\",1,0,8", "FROBOT\",1,0,0,1", "FVOCODE\",1,0,8,0" };
            for (const char* b : bins) {
                double ns = 0;
                const mc::Prog pb = progOf("{\"mc\":3,\"frames\":[" + fr + "," + fr + "],\"init\":[0,0,0,0,0,0,0,0,100,1000,0.5,0.5],\"code\":[[\"FFT\",0,0],[\"" + std::string(b) + "],[\"IFFT\",2,1]]}");
                runProg(pb, x, x, 256, k0, nullptr, &ns);
                std::printf(" %s %.1f/%d", std::string(b).substr(1, std::string(b).find('"') - 1).c_str(), (ns - nsFI) / perCycle, pb.cost - pfi.cost);
            }
            std::printf("\n");
        }
        for (double secs : { 0.005, 0.02, 0.05 }) {
            double ns = 0;
            const mc::Prog pc = progOf("{\"mc\":3,\"irs\":[[\"@SHEET\"," + std::to_string(secs) + "]],\"code\":[[\"CONV\",2,0,0,0]]}");
            runProg(pc, x, x, 256, k0, nullptr, &ns);
            std::printf("     CONV %.0f ms: %.1f ns a sample (%.1f cycles; priced %d)\n", secs * 1000, ns - nsBase, (ns - nsBase) / perCycle, pc.cost);
        }
    }
}

// ---- (49.6) the CONVOLVER insert: an impulse (the factory's, a sample's), heard, finite, priced by its length, its time
void convolverTests() {
    const std::vector<float> x = noise(size_t(2 * SR), 31u, 0.3);
    auto run = [&](InsertSlot s, double* ns) {
        InsertProc ip;
        ip.prepare(SR);
        ip.provision(s.type);
        ip.provisionConv(s);
        std::vector<float> L = x, R = x;
        Clock clk;
        const auto t0 = std::chrono::steady_clock::now();
        for (size_t i = 0; i < L.size(); i += 128) ip.process(s, &L[i], &R[i], int(std::min<size_t>(128, L.size() - i)), clk, 1);
        if (ns) *ns = std::chrono::duration<double, std::nano>(std::chrono::steady_clock::now() - t0).count() / double(L.size());
        return std::make_pair(L, R);
    };
    // (its price against the HALL's 196, timed here beside it)
    double nsHall = 0;
    { InsertSlot h; h.type = INS_HALL; h.mix = 100; run(h, &nsHall); }
    std::printf("     the HALL insert: %.1f ns a stereo sample (priced %d)\n", nsHall, INS_COST[INS_HALL]);
    for (int mode = 0; mode < mc::NIMPULSE; ++mode) {
        InsertSlot s;
        s.type = INS_CONVOLVER; s.mode = mode; s.mix = 100;
        s.p[0] = 0; s.p[1] = 100; s.p[2] = 0; s.p[3] = 100;
        double ns = 0;
        const auto [L, R] = run(s, &ns);
        double e = 0, d = 0; bool fin = true;
        for (size_t i = 0; i < L.size(); ++i) { e += double(L[i]) * L[i]; d += std::fabs(double(L[i]) - R[i]); fin = fin && std::isfinite(L[i]) && std::isfinite(R[i]); }
        check(fin && e > 100 && d > 1, std::string("the CONVOLVER through ") + mc::IMPULSE_NAMES[mode] + ": heard, finite, the sides apart (" + std::to_string(ns) + " ns a stereo sample, priced "
            + std::to_string(convolverCost(mc::impulseSecs(mode))) + ")");
    }
    for (double secs : { 0.5, 2.0, 8.0 }) {
        InsertSlot s;
        s.type = INS_CONVOLVER; s.mode = CONV_SAMPLE; s.mix = 100; s.ir = "MY HALL";
        auto h = std::make_shared<std::vector<float>>(noise(size_t(secs * 32000), 9u, 0.5));
        for (size_t i = 0; i < h->size(); ++i) (*h)[i] *= float(std::exp(-double(i) / (0.3 * 32000)));
        s.irData = h; s.irRate = 32000;
        double ns = 0;
        const auto res = run(s, &ns);
        double e = 0;
        for (float v : res.first) e += double(v) * v;
        std::printf("     the CONVOLVER through a sample's %.1f s: %.1f ns a stereo sample (%.0f cycles against the HALL's time; priced %d; %.1f%% of a core at 48 kHz)\n", secs, ns, ns / nsHall * INS_COST[INS_HALL], convolverCost(convolverSecs(s)), ns * 48000 / 1e7);
        check(e > 100 && convolverSecs(s) == secs, "the CONVOLVER through a sample of " + std::to_string(secs) + " s: heard");
    }
    {
        InsertSlot s;
        s.type = INS_CONVOLVER; s.mode = CONV_SAMPLE; s.mix = 100; s.ir = "NOT THERE";
        const auto res = run(s, nullptr);
        double e = 0;
        for (size_t i = size_t(0.2 * SR); i < res.first.size(); ++i) e += double(res.first[i]) * res.first[i];
        check(e < 1e-6, "the CONVOLVER with a sample not found: nothing wet (at MIX 100, silence once it has faded in)");
    }
    {
        Json j = Json::parse("{\"type\":\"CONVOLVER\",\"mode\":9,\"ir\":\"MY HALL\",\"p\":[10,90,20,80]}");
        InsertSlot s;
        insertSlotFromJson(j, s);
        check(s.type == INS_CONVOLVER && s.mode == CONV_SAMPLE && s.ir == "MY HALL" && std::string(INSERT_NAMES[INS_CONVOLVER]) == "CONVOLVER", "a CONVOLVER read from a song: its impulse a sample by name");
    }
}
} // namespace

int main() {
    // ---- the ECHO, sample for sample
    const mc::Prog echo = mc::fromJson(echoJson());
    check(echo.ok, "ui/micro/echo.json loads and verifies" + (echo.ok ? std::string() : ": " + echo.error));
    std::printf("     the microcode ECHO costs %d cycles a sample (the C++ ECHO is priced %d)\n", echo.cost, FX_COST[FX_ECHO]);
    const size_t N = size_t(5 * SR);
    const std::vector<float> inL = signal(N, 0), inR = signal(N, 1);
    const float settings[][4] = { { 50, 50, 50, 50 }, { 0, 100, 0, 100 }, { 100, 90, 100, 0 }, { 23, 71, 38, 12 } };
    const int blocks[] = { 128, 37, 256 };
    constexpr float BIT = 1.5e-8f; // (a float's last place at the level of a tail: compilers differ in how they order a sum, once in 240000)
    double nsC = 0, nsM = 0;
    for (const auto& pp : settings)
        for (int B : blocks) {
            Echo e;
            e.prepare(SR);
            float np[4];
            for (int q = 0; q < 4; ++q) np[q] = clampf(pp[q], 0, 100) / 100;
            e.set(FX_ECHO, np, 0, 0, 120);
            mc::Machine m;
            m.load(echo, SR);
            std::vector<float> aL(N), aR(N), bL(N), bR(N);
            auto t0 = std::chrono::steady_clock::now();
            for (size_t i = 0; i < N; i += size_t(B)) { const int n = int(std::min(size_t(B), N - i)); e.process(&inL[i], &inR[i], &aL[i], &aR[i], n); }
            auto t1 = std::chrono::steady_clock::now();
            for (size_t i = 0; i < N; i += size_t(B)) { const int n = int(std::min(size_t(B), N - i)); m.run4(&inL[i], &inR[i], &bL[i], &bR[i], n, pp, 120, 0, 0); }
            auto t2 = std::chrono::steady_clock::now();
            nsC += std::chrono::duration<double, std::nano>(t1 - t0).count() / double(N);
            nsM += std::chrono::duration<double, std::nano>(t2 - t1).count() / double(N);
            size_t first = N;
            double peak = 0;
            for (size_t i = 0; i < N && first == N; ++i) if (std::fabs(aL[i] - bL[i]) > BIT || std::fabs(aR[i] - bR[i]) > BIT) first = i;
            for (size_t i = 0; i < N; ++i) peak = std::max(peak, double(std::fabs(aL[i])));
            char what[160];
            std::snprintf(what, sizeof what, "ECHO %g/%g/%g/%g in blocks of %d: the microcode's samples are the C++'s, all %zu (peak %.2f)%s",
                          double(pp[0]), double(pp[1]), double(pp[2]), double(pp[3]), B, N, peak, first == N ? "" : (" -- apart from sample " + std::to_string(first)).c_str());
            check(first == N && peak > 0.05, what);
        }
    const double runs = double(std::size(settings) * std::size(blocks));
    std::printf("     time: the C++ ECHO %.1f ns a stereo sample, the microcode's %.1f (x%.2f)\n", nsC / runs, nsM / runs, nsM / nsC);

    // ---- the verifier
    auto refused = [](Json j, const std::string& what) {
        const mc::Prog p = mc::fromJson(j);
        check(!p.ok, "refused: " + what + (p.ok ? "" : " (" + p.error + ")"));
    };
    auto withCode = [](const std::string& code, const std::string& extra = "") { return Json::parse("{\"mc\":1,\"lines\":[0.1]" + extra + ",\"code\":[" + code + "]}"); };
    refused(withCode("[\"JUMP\",0,0,0]"), "an instruction it does not know");
    refused(withCode("[\"BADD\",16,0,1]"), "a block register past B15");
    refused(withCode("[\"KSET\",3,0,0,1]"), "a write to an input (P4)");
    refused(withCode("[\"KADD\",8,64,0]"), "a scalar register past K63");
    refused(withCode("[\"DTAP\",2,0,1]"), "a line it did not ask for");
    refused(withCode("[\"BQ\",2,0,16]"), "a biquad past Q15");
    refused(withCode("[\"BQ\",2,0,0,2]"), "a biquad's third channel");
    refused(withCode("[\"QLP\",0,8,0,0]"), "a Q of 0");
    { mc::Prog p = mc::fromJson(withCode("[\"KSET\",8,0,0,1]")); p.code[0].imm = INFINITY; check(!mc::verify(p), "refused: a constant not finite (" + p.error + ")"); }
    refused(Json::parse("{\"mc\":1,\"lines\":[4,4],\"code\":[]}"), "8 s of lines (6.4 at most)");
    refused(Json::parse("{\"mc\":1,\"lines\":[1,1,1,1,1],\"code\":[]}"), "five lines");
    refused(Json::parse("{\"mc\":99,\"code\":[]}"), "a microcode newer than the engine's");
    {
        std::string many;
        for (int i = 0; i < 257; ++i) many += std::string(i ? "," : "") + "[\"BADD\",2,0,1]";
        refused(withCode(many), "257 instructions");
        std::string dear;
        for (int i = 0; i < 128; ++i) dear += std::string(i ? "," : "") + "[\"BSIN\",2,0,0]";
        const mc::Prog p = mc::fromJson(withCode(dear));
        check(p.ok && p.cost == 1536, "128 sines cost 1536 cycles, the DSP-88 whole: allowed (" + std::to_string(p.cost) + ")");
        mc::Prog q = p;
        check(!mc::verify(q, 1535), "and refused where there are only 1535");
    }

    // ---- the engine owns the output: a deafening program, a NaN
    {
        Song song;
        song.micro.push_back(mc::fromJson(withCode("[\"BSET\",0,0,0,1e30],[\"BSET\",1,0,0,-1e30]")));
        song.micro.push_back(mc::fromJson(withCode("[\"KSET\",8,0,0,-1],[\"BK\",2,8,0],[\"KPOW\",9,8,8],[\"BK\",0,9,0],[\"BK\",1,9,0],[\"BMUL\",1,1,0]")));
        for (int k = 0; k < 2; ++k) {
            InsertSlot s;
            s.type = INS_USER;
            s.prog = k;
            InsertProc ip;
            ip.prepare(SR);
            ip.provisionMicro(s, song);
            std::vector<float> L(4096, 0.5f), R(4096, -0.5f);
            Clock clk;
            for (int i = 0; i < 4096; i += 128) ip.process(s, &L[size_t(i)], &R[size_t(i)], 128, clk, 1);
            double worst = 0;
            bool finite = true;
            for (size_t i = 0; i < L.size(); ++i) { finite = finite && std::isfinite(L[i]) && std::isfinite(R[i]); worst = std::max(worst, double(std::max(std::fabs(L[i]), std::fabs(R[i])))); }
            check(finite && worst <= 4, std::string(k ? "a program of NaNs" : "a program at 1e30") + " comes out finite and within +-4 (" + std::to_string(worst) + ")");
        }
    }

    // Read the two note inputs through a real track insert. Encode both
    // into its meter so the test observes the track-to-chip connection.
    {
        Studio st;
        st.prepare(SR, 256);
        st.setSong(std::string(R"({"v":3,"micro":[{"mc":4,"name":"KEY","code":[["KNOTE",8,0,0,0],["KNOTE",9,0,0,1],
            ["KMULI",9,9,0,0.25],["KADD",8,8,9],["BK",0,8],["BK",1,8]]}],
            "tracks":[{"name":"A","mode":0,"inserts":[{"type":"USER","prog":0,"mix":100}],
            "patch":{"name":"P","level":0,"ops":[{"type":"OSC","level":0,"env":{"s":100,"r":500}}]}}]})"));
        auto& engine = st.engine();
        auto level = [&](int blocks) {
            float l[256], r[256];
            for (int b = 0; b < blocks; ++b) { engine.process(l, r, nullptr, 256); st.idle(); }
            struct { int prog = -1; float input = 0, output = 0; } now;
            if (const InsertPlace* p = engine.insertPlace(0, 0); p != nullptr && p->prog >= 0) { now.prog = p->prog; now.input = p->input; now.output = p->output; }
            return now;
        };
        const auto empty = level(8);
        engine.noteOn(0, 60, 32);
        const float first = level(32).output;
        engine.noteOn(0, 67, 96);
        const float overlap = level(8).output;
        engine.noteOff(0, 67);
        const float older = level(12).output;
        engine.noteOff(0, 60);
        const float tail = level(140).output; // allow the peak meter to fall
        check(empty.prog == 0 && empty.output == 0 && std::abs(first - (1 + 8.f/127)) < 0.001f &&
              std::abs(overlap - (1 + 24.f/127)) < 0.001f && std::abs(older - overlap) < 0.001f &&
              std::abs(tail - 24.f/127) < 0.001f,
              "track gate holds until the final key lifts and keeps the latest strike velocity: " +
              std::to_string(empty.output) + ", " + std::to_string(first) + ", " + std::to_string(overlap) +
              ", " + std::to_string(older) + ", " + std::to_string(tail));
    }

    // ---- a song's USER insert: its price, and its sound against the C++ ECHO's
    {
        Json songJ = Json::parse(slurp(std::string(S88_UI_DIR) + "/songs/init.json"));
        Song plain = songFromJson(songJ);
        const int before = dspLoad(plain);
        Song with = plain;
        with.micro.push_back(echo);
        with.tracks[0].inserts.size(1);
        with.tracks[0].inserts[0].type = INS_USER;
        with.tracks[0].inserts[0].prog = 0;
        check(dspLoad(with) == before + echo.cost, "a USER insert costs its program's cycles in the DSP-88's budget (" + std::to_string(before) + " + " + std::to_string(echo.cost) + ")");
        with.tracks[0].inserts[0].prog = 1;
        check(dspLoad(with) == before, "a USER insert with no program costs nothing");
        check(insertTypeIndex("USER") == INS_USER && std::string(INSERT_NAMES[INS_USER]) == "USER", "the insert is called USER");
    }

    // ---- (spec 73) a route reaches a USER insert's knobs past four: an LFO on INSERT 1 P5 moves a program whose gain is P5
    {
        auto render = [&](const std::string& dst) {
            const std::string op = "{\"type\":\"OSC\",\"wave\":0,\"fixed\":1,\"hz\":440,\"level\":90,\"env\":{\"a\":5,\"d\":300,\"s\":90,\"r\":120}}";
            const std::string js = "{\"v\":3,\"name\":\"Z\",\"bpm\":120,\"key\":0,\"scale\":\"MINOR\",\"master\":80,"
                "\"micro\":[{\"mc\":4,\"name\":\"P5\",\"code\":[[\"BMULK\",0,0,128],[\"BMULK\",1,1,128]]}],"
                "\"tracks\":[{\"name\":\"A\",\"mode\":0,\"level\":80,\"follow\":\"OFF\",\"inserts\":[{\"type\":\"USER\",\"prog\":0,\"mix\":100}],"
                "\"patch\":{\"name\":\"P\",\"algo\":11,\"filter\":0,\"level\":90,\"slop\":0,\"width\":0,\"ops\":[" + op + "],"
                "\"lfo\":[{\"shape\":0,\"rate\":100}],\"mod\":[{\"src\":2,\"dst\":\"" + dst + "\",\"amt\":80}]},"
                "\"patterns\":[{\"name\":\"A\",\"len\":64,\"notes\":[{\"s\":0,\"n\":60,\"l\":64,\"v\":100}],\"lanes\":[]}]}],"
                "\"scenes\":[{\"id\":\"s1\",\"pats\":[0]}],\"sections\":[{\"scene\":\"s1\",\"bars\":8}],\"fx\":[{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}],"
                "\"mix\":{\"comp\":0,\"glue\":0,\"tape\":0,\"limiter\":0,\"bits\":24,\"dither\":0,\"monoBass\":0}}";
            Studio st;
            st.prepare(SR, 256);
            st.setSong(js);
            st.command({ Command::Play });
            std::vector<float> L(256), R(256), out;
            for (int b = 0; b < int(1.0 * SR / 256); ++b) { st.engine().process(L.data(), R.data(), nullptr, 256); st.idle(); out.insert(out.end(), L.begin(), L.end()); }
            return out;
        };
        // the level in windows of 20 ms: still, steady; moved, it swings
        auto swing = [](const std::vector<float>& y) {
            double lo = 1e9, hi = 0;
            for (size_t w = size_t(0.2 * SR); w + 960 <= y.size(); w += 960) { double e = 0; for (size_t i = w; i < w + 960; ++i) e += double(y[i]) * y[i]; lo = std::min(lo, e); hi = std::max(hi, e); }
            return hi / std::max(lo, 1e-12);
        };
        const double still = swing(render("OFF")), moved = swing(render("INSERT 1 P5"));
        check(destIndex("INSERT 3 P16") > 0 && still < 1.2 && moved > 2, "an LFO routed to INSERT 1 P5 moves a USER program's fifth knob (its level swings x" + std::to_string(moved) + ", still x" + std::to_string(still) + ")");
    }

    // ---- native blocks: the machine's own inserts called from the microcode, each sample for sample as the insert
    {
        refused(withCode("[\"NATIVE\",2,0,8,0]", ",\"natives\":[\"WOBBLE\"]"), "a native block it does not know");
        refused(withCode("[\"NATIVE\",2,0,8,0]", ",\"natives\":[\"USER\"]"), "a program calling a program (USER)");
        refused(withCode("[\"NATIVE\",2,0,8,1]", ",\"natives\":[\"PHASER\"]"), "a native block not declared");
        refused(withCode("[\"NATIVE\",15,0,8,0]", ",\"natives\":[\"PHASER\"]"), "a native block's pair past B15");
        refused(withCode("[\"NATIVE\",2,0,61,0]", ",\"natives\":[\"PHASER\"]"), "a native block's settings past K63");
        refused(withCode("[\"NATIVE\",2,0,8,0.5]", ",\"natives\":[\"PHASER\"]"), "a native block's number not whole");
        refused(withCode("[\"NATIVE\",2,0,8,0]", ",\"natives\":[\"FILTER:x\"]"), "a mode that is not a digit");
        refused(withCode("", ",\"natives\":[\"ECHO\",\"ECHO\",\"ECHO\",\"ECHO\",\"ECHO\"]"), "five native blocks");
        // (a list's place where the insert keeps one: PING-PONG II's STYLE and TIME, ECHO's TIME, a 1/8 at 120)
        struct Kind { const char* nm; float set[4]; };
        const Kind kinds[] = { { "PHASER", { 37, 64, 20, 81 } }, { "FILTER:2", { 37, 64, 20, 81 } }, { "COMPRESSOR", { 37, 64, 20, 81 } },
                               { "HALL", { 37, 64, 20, 81 } }, { "WAH", { 37, 64, 20, 81 } }, { "CHOPPER", { 1, 64, 20, 81 } },
                               { "PING-PONG II", { 0, 2, 60, 70 } }, { "FUZZ", { 37, 64, 20, 81 } }, { "ECHO", { 2, 64, 20, 81 } } };
        for (const Kind& kd : kinds) {
            const char* nm = kd.nm;
            const float* set = kd.set;
            // the program: K8..K11 the settings (as the slot keeps them), B0, B1 through the block into B2, B3, out
            const std::string js = std::string("{\"mc\":1,\"natives\":[\"") + nm + "\"],\"init\":[0,0,0,0,0,0,0,0,"
                + std::to_string(set[0]) + "," + std::to_string(set[1]) + "," + std::to_string(set[2]) + "," + std::to_string(set[3])
                + "],\"code\":[[\"NATIVE\",2,0,8,0],[\"BMOV\",0,2],[\"BMOV\",1,3]]}";
            const mc::Prog p = mc::fromJson(Json::parse(js));
            int mode = 0;
            const int t = mc::nativeType(nm, &mode);
            check(p.ok && t > 0 && p.cost == INS_COST[t] + 4, std::string("a native ") + nm + " verifies at the insert's price, and two moves' (" + std::to_string(p.cost) + ")" + (p.ok ? "" : ": " + p.error));
            mc::Machine m;
            m.load(p, SR);
            InsertProc ref;
            ref.prepare(SR, true, false, false);
            ref.provision(t);
            InsertSlot sl;
            sl.type = t; sl.mode = mode;
            for (int q = 0; q < 4; ++q) sl.p[q] = set[q];
            const size_t n = size_t(2 * SR);
            std::vector<float> aL(inL.begin(), inL.begin() + long(n)), aR(inR.begin(), inR.begin() + long(n)), bL = aL, bR = aR;
            const float zero[4] = { 0, 0, 0, 0 };
            const double bpm = 120, inc16 = bpm / 60 * 4 / SR;
            bool same = true;
            double diff = 0;
            for (size_t i0 = 0; i0 < n; i0 += 256) {
                const int b = int(std::min<size_t>(256, n - i0));
                m.run4(&aL[i0], &aR[i0], &aL[i0], &aR[i0], b, zero, bpm, double(i0) * inc16, inc16);
                for (int j0 = 0; j0 < b; j0 += mc::CHUNK) { // (the machine's chunks)
                    Clock c;
                    c.pos16 = double(i0 + size_t(j0)) * inc16; c.inc16 = inc16; c.bpm = bpm; c.sr = SR; c.running = true;
                    ref.process(sl, &bL[i0 + size_t(j0)], &bR[i0 + size_t(j0)], std::min(mc::CHUNK, b - j0), c, 0x5338u);
                }
            }
            for (size_t i = 0; i < n; ++i) { if (aL[i] != bL[i] || aR[i] != bR[i]) same = false; diff += std::fabs(bL[i] - inL[i]); }
            check(same && diff > 1, std::string("a native ") + nm + " plays sample for sample as the insert (and is heard: " + std::to_string(diff) + ")");
        }
    }

    // ---- (49.3) the inserts' instructions: what they do at a few values, and what the verifier refuses of them
    {
        const mc::Prog p = mc::fromJson(Json::parse(R"({"mc":2,"code":[["BSET",2,0,0,-2.5],["BROUND",3,2],["BFLOOR",4,2],["BSET",5,0,0,2],["BDIV",6,2,5],["BSET",7,0,0,0],["BDIV",8,2,7],
            ["BSET",9,0,0,1],["BSEL",10,3,4,9],["BSEL",11,3,4,7],["BFN",12,5,0,1],["KSET",8,0,0,1000],["KFN",9,8,0,2],["BK",13,9]]})"));
        check(p.ok, "the inserts' instructions verify" + (p.ok ? std::string() : ": " + p.error));
        mc::Machine m; m.load(p, SR);
        const float z[4] = { 0, 0, 0, 0 }, k[4] = { 0, 0, 0, 0 };
        float l[4], r[4];
        m.run4(z, z, l, r, 4, k, 120, 0, 0);
        const double* B3 = m.b(3); const double* B4 = m.b(4); const double* B6 = m.b(6); const double* B8 = m.b(8);
        check(B3[0] == -3 && B4[0] == -3 && B6[0] == -1.25 && B8[0] == 0 && m.b(10)[0] == -3 && m.b(11)[0] == -3 && m.b(12)[0] == 4 && m.b(13)[0] == 3,
              "BROUND -2.5 is -3 (halves away from 0), BFLOOR -3, BDIV -1.25 (and 0 over 0), BSEL picks by its block, BFN 2^2 is 4, KFN log10 1000 is 3");
        const mc::Prog env = mc::fromJson(Json::parse(R"({"mc":2,"init":[0,0,0,0,0,0,0,0,0,0.5,0.25,0,0,0.5],"code":[["BENV",2,0,8,0],["BENV",3,0,11,1],["BMOV",0,2],["BMOV",1,3]]})"));
        mc::Machine me; me.load(env, SR);
        const float in[3] = { 1, 0, 0 };
        float el[3], er[3];
        me.run4(in, in, el, er, 3, k, 120, 0, 0);
        check(env.ok && el[0] == 0.5f && el[1] == 0.375f && er[0] == 1 && er[1] == 0.5f && er[2] == 0.25f, "BENV: up by its rise, down by its fall; a peak up at once and down by x its fall");
        auto no = [](const std::string& c) { return !mc::fromJson(Json::parse("{\"mc\":2,\"code\":[" + c + "]}")).ok; };
        check(no("[\"BSEL\",2,0,1,16]") && no("[\"BFN\",2,0,0,8]") && no("[\"KFN\",3,0,0,1]") && no("[\"BENV\",2,0,126,0]") && no("[\"BENV\",2,0,8,2]") && no("[\"BSVF\",2,0,8,1280]") && no("[\"QBP\",0,8,0,0]"),
              "refused: BSEL past B15, a function that is none, KFN into an input, BENV's memory past K127, a mode that is none, BSVF's, a band-pass of Q 0");
    }

    // ---- (49.3) the inserts in microcode (ui/micro/<name>.json, tools/make_micro_ports.mjs): each sounds as its C++ does.
    // Not to the bit: written in the microcode's own pieces (a sine of musl's, a biquad where the C++ has a one-pole, a
    // peak follower without the C++'s mix of the two), so each is held to how loud it is (within 1.5 dB of the insert)
    // and how far its samples stray from the insert's (the difference's RMS against the insert's, at most its own
    // tolerance, printed: most are the C++'s within rounding; the DE-ESSER turns its band down by subtracting it where the
    // C++ moves a shelf, the MEGAPHONE's horn is a band-pass added where the C++ has a peaking EQ), at its defaults and elsewhere; the CHOPPER, whose slices are its own dice, by its level alone.
    {
        struct Set { float nat[4], knob[4]; double tol = 0; }; // (tol: the port's own unless said; under 0, its level alone)
        struct Port { const char* file; const char* ins; double tol; std::vector<Set> sets; };
        const std::vector<Set> ensemble = {
            { { 30, 50, 80, 60 }, { 30, 50, 80, 60 } },
            { { 0, 100, 0, 0 }, { 0, 100, 0, 0 } },
            { { 100, 100, 100, 100 }, { 100, 100, 100, 100 } } };
        const std::vector<Port> ports = {
            { "vinyl", "VINYL", 0.0002, {
                { { 0, 30, 20, 0 }, { 0, 30, 20, 0 } },
                { { 1, 90, 85, 0 }, { 50, 90, 85, 0 } },
                { { 2, 100, 100, 0 }, { 100, 100, 100, 0 } } } },
            { "vhs", "VHS", 0.00005, {
                { { 40, 30, 20, 40 }, { 40, 30, 20, 40 } },
                { { 0, 0, 0, 0 }, { 0, 0, 0, 0 } },
                { { 100, 100, 100, 100 }, { 100, 100, 100, 100 } } } },
            { "tape", "TAPE", 0.001, {
                { { 40, 20, 0, 0 }, { 40, 20, 0, 0 } },
                { { 100, 100, 100, 0 }, { 100, 100, 100, 0 } } } },
            { "formant", "FORMANT", 0.001, {
                { { 0, 0, 0, 0 }, { 0, 0, 0, 0 } },
                { { 100, 100, 100, 0 }, { 100, 100, 100, 0 } },
                { { 50, 95, 23, 100 }, { 50, 95, 23, 100 } } } },
            { "ensemble", "ENSEMBLE", 0.001, ensemble },
            { "trance-gate", "TRANCE GATE", 0.01, { { { 0, 100, 20, 0 }, { 0, 100, 20, 0 } }, { { 1, 70, 50, 40 }, { 50, 70, 50, 40 } } } },
            // (their curves are the insert's, a few samples sooner: the insert's are 3.75 late. So by level)
            { "drive", "DRIVE", -1, { { { 40, 60, 20, 60 }, { 40, 60, 20, 60 } }, { { 90, 30, 60, 80 }, { 90, 30, 60, 80 } } } },
            { "crusher", "CRUSHER", 0.01, { { { 50, 30, 20, 70 }, { 50, 30, 20, 70 } }, { { 80, 60, 50, 40 }, { 80, 60, 50, 40 } } } },
            { "autopan", "AUTOPAN", 0.01, { { { 4, 70, 0, 0 }, { 400.f / 7, 70, 0, 0 } }, { { 2, 100, 80, 30 }, { 200.f / 7, 100, 80, 30 } } } },
            { "filter", "FILTER", 0.01, { { { 55, 50, 40, 2 }, { 55, 50, 40, 200.f / 7 } }, { { 30, 80, 70, 4 }, { 30, 80, 70, 400.f / 7 } } } },
            { "compressor", "COMPRESSOR", 0.06, { { { 60, 46, 50, 50 }, { 60, 46, 50, 50 } }, { { 30, 80, 20, 70 }, { 30, 80, 20, 70 } } } },
            { "transient", "TRANSIENT", 0.001, {
                { { 70, 50, 50, 50 }, { 70, 50, 50, 50 } },
                { { 50, 50, 50, 50 }, { 50, 50, 50, 50 } },
                { { 0, 100, 0, 20 }, { 0, 100, 0, 20 } },
                { { 100, 0, 100, 80 }, { 100, 0, 100, 80 } } } },
            { "noise-gate", "NOISE GATE", 0.01, { { { 50, 100, 30, 45 }, { 50, 100, 30, 45 } }, { { 70, 60, 10, 30 }, { 70, 60, 10, 30 } } } },
            { "wah", "WAH", 0.03, { { { 1, 20, 70, 50 }, { 50, 20, 70, 50 } }, { { 0, 60, 0, 80 }, { 0, 60, 0, 80 } }, { { 2, 80, 60, 30 }, { 100, 80, 60, 30 } } } },
            { "tremolo", "TREMOLO", 0.01, { { { 0, 45, 50, 0 }, { 0, 45, 50, 0 } }, { { 1, 60, 80, 0 }, { 50, 60, 80, 0 } }, { { 2, 40, 50, 0 }, { 100, 40, 50, 0 } }, { { 0, 45, 70, 5 }, { 0, 45, 70, 62.5f } } } },
            { "exciter", "EXCITER", -1, { { { 40, 40, 40, 30 }, { 40, 40, 40, 30 } }, { { 70, 80, 90, 70 }, { 70, 80, 90, 70 } } } },
            { "de-esser", "DE-ESSER", 0.2, { { { 40, 45, 50, 0 }, { 40, 45, 50, 0 } }, { { 20, 20, 80, 0 }, { 20, 20, 80, 0 } }, { { 40, 45, 50, 1 }, { 40, 45, 50, 100 } } } },
            { "ring-mod", "RING MOD", 0.01, { { { 0, 40, 0, 0 }, { 40, 0, 0, 38 } }, { { 0, 70, 0, 60 }, { 70, 0, 60, 38 } }, { { 0, 70, 50, 60 }, { 70, 50, 60, 38 }, -1 } } },
            { "lo-fi", "LO-FI", 0.25, { { { 0, 30, 10, 50 }, { 0, 30, 10, 50 } }, { { 1, 50, 0, 70 }, { 50, 50, 0, 70 } }, { { 2, 70, 0, 30 }, { 100, 70, 0, 30 } } } },
            { "chopper", "CHOPPER", -1, { { { 1, 40, 25, 15 }, { 100.f / 3, 40, 25, 15 } }, { { 2, 80, 50, 30 }, { 200.f / 3, 80, 50, 30 } } } },
            // At 48 kHz the shortest delay reads within the current 64-sample block.
            { "wider", "WIDER", 0.001, {
                { { 70, 40, 0, 30 }, { 70, 40, 0, 30 } },
                { { 100, 0, 0, 100 }, { 100, 0, 0, 100 } },
                { { 85, 100, 1, 0 }, { 85, 100, 100, 0 } } } },
            { "flanger", "FLANGER", 0.001, {
                { { 30, 50, 40, 50 }, { 30, 50, 40, 50 } },
                { { 77, 100, 85, 0 }, { 77, 100, 85, 0 } },
                { { 0, 0, 100, 100 }, { 0, 0, 100, 100 } } } },
            { "doubler", "DOUBLER", 0.001, {
                { { 40, 50, 80, 60 }, { 40, 50, 80, 60 } },
                { { 0, 100, 100, 0 }, { 0, 100, 100, 0 } },
                { { 100, 0, 0, 100 }, { 100, 0, 0, 100 } } } },
            // Native TIME indexes the nine divisions. The SPL knob spans the whole list.
            { "ping-pong", "PING-PONG", 0.001, {
                { { 5, 35, 60, 80 }, { 63, 35, 60, 80 } },
                { { 0, 95, 30, 100 }, { 0, 95, 30, 100 } },
                { { 1, 80, 20, 50 }, { 13, 80, 20, 50 } },
                { { 2, 65, 10, 90 }, { 25, 65, 10, 90 } },
                { { 3, 70, 40, 0 }, { 38, 70, 40, 0 } },
                { { 4, 60, 70, 75 }, { 50, 60, 70, 75 } },
                { { 6, 50, 90, 60 }, { 75, 50, 90, 60 } },
                { { 7, 45, 50, 20 }, { 88, 45, 50, 20 } },
                { { 8, 35, 60, 80 }, { 100, 35, 60, 80 } } } },
        };
        const size_t n = size_t(3.5 * SR), skip = size_t(0.1 * SR);
        const double bpm = 120, inc16 = bpm / 60 * 4 / SR;
        for (const Port& pt : ports) {
            const mc::Prog p = mc::fromJson(Json::parse(slurp(std::string(S88_UI_DIR) + "/micro/" + pt.file + ".json")));
            const int t = insertTypeIndex(pt.ins);
            check(p.ok && t > 0, std::string("ui/micro/") + pt.file + ".json verifies: " + std::to_string(p.cost) + " cycles a sample, the C++ " + pt.ins + " " + std::to_string(t > 0 ? INS_COST[t] : -1) + (p.ok ? "" : " (" + p.error + ")"));
            if (!p.ok || t <= 0) continue;
            for (const Set& st : pt.sets) {
                const double tol = st.tol != 0 ? st.tol : pt.tol;
                InsertProc ref;
                ref.prepare(SR, true, false, false);
                ref.provision(t);
                InsertSlot sl;
                sl.type = t;
                for (int q = 0; q < 4; ++q) sl.p[q] = st.nat[q];
                mc::Machine m;
                m.load(p, SR);
                std::vector<float> aL(inL.begin(), inL.begin() + long(n)), aR(inR.begin(), inR.begin() + long(n)), bL(n), bR(n);
                for (size_t i0 = 0; i0 < n; i0 += 128) {
                    const int b = int(std::min<size_t>(128, n - i0));
                    m.run4(&inL[i0], &inR[i0], &bL[i0], &bR[i0], b, st.knob, bpm, double(i0) * inc16, inc16);
                    Clock c;
                    c.pos16 = double(i0) * inc16; c.inc16 = inc16; c.bpm = bpm; c.sr = SR; c.running = true;
                    FxCtx context;
                    context.pos16 = c.pos16; context.inc16 = inc16;
                    context.bpm = bpm; context.running = true;
                    ref.process(sl, &aL[i0], &aR[i0], b, c, 0x5338u, &context);
                }
                double ea = 0, eb = 0, ed = 0;
                bool finite = true;
                for (size_t i = skip; i < n; ++i) {
                    finite = finite && std::isfinite(bL[i]) && std::isfinite(bR[i]);
                    ea += double(aL[i]) * aL[i] + double(aR[i]) * aR[i];
                    eb += double(bL[i]) * bL[i] + double(bR[i]) * bR[i];
                    ed += (double(aL[i]) - bL[i]) * (double(aL[i]) - bL[i]) + (double(aR[i]) - bR[i]) * (double(aR[i]) - bR[i]);
                }
                const double db = 10 * std::log10((eb + 1e-30) / (ea + 1e-30)), err = std::sqrt(ed / (ea + 1e-30));
                char what[240];
                std::snprintf(what, sizeof what, "%s %g/%g/%g/%g in microcode sounds as the C++: its level %+.2f dB from the insert's, its samples %.2f%% astray (at most %g%%)",
                              pt.ins, double(st.nat[0]), double(st.nat[1]), double(st.nat[2]), double(st.nat[3]), db, err * 100, tol < 0 ? 0.0 : tol * 100);
                check(finite && ea > 1 && std::fabs(db) < (tol < 0 ? 3 : 1.5) && (tol < 0 || err <= tol), tol < 0 ? std::string(what).substr(0, std::string(what).find(", its samples")) + " (" + (pt.tol < 0 ? "its slices its own" : "its drift its own") + ")" : what);
            }
        }
    }

    // Seek across both sides of the final beat, then stop while ducking.
    {
        const auto p = mc::fromJson(Json::parse(slurp(std::string(S88_UI_DIR) + "/micro/sponsor-duck.json")));
        const double inc = 8 / double(SR);
        double energy = 0, error = 0;
        bool released = true;
        for (int period = 0; period < 4; ++period) for (int length = 0; length < 3; ++length) {
            InsertProc ref;
            ref.prepare(SR); ref.provision(INS_SPONSOR);
            InsertSlot slot;
            slot.type = INS_SPONSOR; slot.mix = 100;
            slot.p[0] = float(period); slot.p[1] = 60; slot.p[2] = float(length); slot.p[3] = 0;
            const float knobs[] = { float(std::round(period * 100.0 / 3)), 60, float(length * 50), 0 };
            mc::Machine dsp;
            dsp.load(p, SR);
            for (int step = 0; step < 5; ++step) {
                Clock c;
                c.running = step != 4; c.bpm = 120; c.sr = SR; c.inc16 = inc;
                dsp.setTrack(-1, c.running);
                const double positions[] = { -2, 128 - (4 << length) - 61 * inc, 128 - 61 * inc, 126, 126 };
                for (int i = 0; i < 8192; i += 128) {
                    c.pos16 = positions[step] + i * inc;
                    float in[128], l[128], r[128], x[128], y[128];
                    std::fill_n(in, 128, 0.25f);
                    std::copy_n(in, 128, l); std::copy_n(in, 128, r);
                    ref.process(slot, l, r, 128, c, 1);
                    dsp.run4(in, in, x, y, 128, knobs, c.bpm, c.pos16, inc);
                    for (int j = 0; j < 128; ++j) {
                        energy += l[j] * l[j];
                        error += (l[j] - x[j]) * (l[j] - x[j]);
                    }
                    if (i == 8064 && (step == 3 || step == 4)) released = released && (step == 3 ? x[127] < 0.04f : x[127] > 0.249f);
                }
            }
        }
        check(p.ok && released && energy > 0 && error < 1e-6 * energy, "SPONSOR DUCK all periods and lengths, seek and stop, relative RMS " + std::to_string(std::sqrt(error / energy)));
    }

    // Match both mixer ramps so their residual dry signal cancels. Keep
    // the seed running across dropout, tracking and bandwidth changes.
    {
        Song song;
        song.micro.push_back(mc::fromJson(Json::parse(slurp(std::string(S88_UI_DIR) + "/micro/vhs.json"))));
        InsertProc native, user;
        native.prepare(SR, true, false, false); native.provision(INS_VHS);
        user.prepare(SR, false, false, true);
        InsertSlot a, b;
        a.type = INS_VHS; b.type = INS_USER; b.prog = 0;
        a.mix = b.mix = 100;
        user.provisionMicro(b, song);
        Clock clock; clock.sr = SR;
        double peak = 0, energy = 0;
        for (size_t k = 0; k < 1200; ++k) {
            float l[127], r[127], x[127], y[127];
            a.p[0] = b.p[0] = float((k * 13) % 101);
            a.p[1] = b.p[1] = 80;
            a.p[2] = b.p[2] = k < 40 ? 0.f : 100.f;
            // (TONE stands: turned, the engine's goes in pieces of 16 and the program's by the sample)
            for (size_t i = 0; i < 127; ++i) {
                l[i] = x[i] = inL[k * 127 + i];
                r[i] = y[i] = inR[k * 127 + i];
            }
            native.process(a, l, r, 127, clock, 1);
            user.process(b, x, y, 127, clock, 1);
            for (int i = 0; i < 127; ++i) {
                energy += x[i] * x[i] + y[i] * y[i];
                peak = std::max({peak, std::abs(double(l[i]) - x[i]), std::abs(double(r[i]) - y[i])});
            }
        }
        check(energy > 1 && peak < 0.0001, "VHS automation through the mixer, peak difference " + std::to_string(peak));
    }

    // Release the brake during a slowdown, then stop completely and restart.
    // Use uneven blocks so a ramp cannot accidentally restart every 64 samples.
    {
        Song song;
        song.micro.push_back(mc::fromJson(Json::parse(slurp(std::string(S88_UI_DIR) + "/micro/tape.json"))));
        InsertProc native, user;
        native.prepare(SR, true, false, false); native.provision(INS_TAPE);
        user.prepare(SR, false, false, true);
        InsertSlot a, b;
        a.type = INS_TAPE; b.type = INS_USER; b.prog = 0;
        a.mix = b.mix = 100;
        user.provisionMicro(b, song);
        double energy = 0, error = 0;
        bool stopped = true, resumed = false;
        Clock clock; clock.bpm = 120; clock.sr = SR;
        for (int k = 0; k < 680; ++k) {
            float l[127], r[127], x[127], y[127];
            a.p[0] = b.p[0] = 70;
            a.p[1] = b.p[1] = float((k * 13) % 101);
            a.p[2] = b.p[2] = float((k * 27) % 101);
            a.p[3] = (k >= 50 && k < 100) || (k >= 200 && k < 520) ? 1.f : 0.f;
            b.p[3] = a.p[3] * 100;
            for (int i = 0; i < 127; ++i) {
                const size_t j = size_t(k * 127 + i);
                l[i] = x[i] = inL[j]; r[i] = y[i] = inR[j];
            }
            native.process(a, l, r, 127, clock, 1);
            user.process(b, x, y, 127, clock, 1);
            for (int i = 0; i < 127; ++i) {
                energy += l[i] * l[i] + r[i] * r[i];
                error += (l[i] - x[i]) * (l[i] - x[i]) + (r[i] - y[i]) * (r[i] - y[i]);
                if (k >= 480 && k < 520) stopped = stopped && std::abs(x[i]) + std::abs(y[i]) < 0.001f;
                if (k > 600 && std::abs(x[i]) > 0.01f) resumed = true;
            }
        }
        check(stopped && resumed && energy > 0 && error < 1e-6 * energy,
              "TAPE wow and hiss ramps, partial brake, full stop and restart, relative RMS " + std::to_string(std::sqrt(error / energy)));
    }

    // Exercise the actual mixer ramp, including gain changes between blocks.
    {
        Song song;
        song.micro.push_back(mc::fromJson(Json::parse(slurp(std::string(S88_UI_DIR) + "/micro/transient.json"))));
        InsertProc native, user;
        native.prepare(SR); user.prepare(SR);
        InsertSlot a, b;
        a.type = INS_TRANSIENT; b.type = INS_USER; b.prog = 0;
        a.mix = b.mix = 100;
        user.provisionMicro(b, song);
        double energy = 0, error = 0;
        for (int k = 0; k < 160; ++k) {
            float l[128], r[128], x[128], y[128];
            for (int q = 0; q < 4; ++q) a.p[q] = b.p[q] = float((k * (13 + q * 14)) % 101);
            for (int i = 0; i < 128; ++i) {
                const size_t j = size_t(k * 128 + i);
                l[i] = x[i] = 0.01f * inL[j];
                r[i] = y[i] = 0.01f * inR[j];
            }
            native.process(a, l, r, 128, Clock{}, 1);
            user.process(b, x, y, 128, Clock{}, 1);
            for (int i = 0; i < 128; ++i) {
                energy += l[i] * l[i] + r[i] * r[i];
                error += (l[i] - x[i]) * (l[i] - x[i]) + (r[i] - y[i]) * (r[i] - y[i]);
            }
        }
        check(energy > 0 && error < 1e-6 * energy, "TRANSIENT moving all four knobs every block, relative RMS " + std::to_string(std::sqrt(error / energy)));
    }

    // ---- (49.4) the second input (BSIDE), the song's clock (BCLOCK), the band bank (VBANK and the vectors)
    {
        auto prog = [](const std::string& code) { return mc::fromJson(Json::parse("{\"mc\":2,\"name\":\"T\",\"lines\":[],\"init\":[],\"code\":[" + code + "]}")); };
        const float k0[4] = { 0, 0, 0, 0 };
        {
            const auto p = prog("[\"KSET\",8,0,0,2],[\"KMUL\",9,8,0],[\"KMULI\",8,1,0,1.4],[\"BK\",0,9],[\"BK\",1,8]");
            mc::Machine m; m.load(p, SR);
            const float changeA[4] = { 50, 0, 0, 0 };
            float l[4], r[4];
            m.run4(k0, k0, l, r, 4, k0, 120, 0, 0);
            m.run4(k0, k0, l, r, 4, changeA, 120, 0, 0);
            check(p.ok && m.hoistedCount() == 3 && l[0] == 1 && r[0] == 0,
                  "changing one knob restores a reused coefficient before reading and overwriting it");
        }
        // The right channel carries a constant so the wet fade cancels.
        for (int interval : { 0, 16, 32, mc::Prog::STEP }) {
            Song song;
            auto ramp = prog("[\"BK\",0,0],[\"BK\",1,1]");
            const auto original = ramp.hash;
            ramp.automation = interval;
            bool ok = mc::verify(ramp) && (ramp.hash != original) == (interval != 0);
            song.micro.push_back(ramp);
            InsertSlot slot;
            slot.type = INS_USER; slot.prog = 0; slot.mix = 100;
            slot.p[0] = 0; slot.p[1] = 100;
            InsertProc ip;
            ip.prepare(SR);
            ip.provisionMicro(slot, song);
            for (int n : { 128, 67, 9, 128 }) {
                float l[128] = {}, r[128] = {};
                ip.process(slot, l, r, n, Clock{}, 1);
                slot.p[0] = 100;
                std::fill_n(l, n, 0.f); std::fill_n(r, n, 0.f);
                ip.process(slot, l, r, n, Clock{}, 1);
                for (int i = 0; i < n; ++i) {
                    const int point = interval == mc::Prog::STEP ? n : interval ? i / interval * interval + 1 : std::min(n, (i / ramp.turn + 1) * ramp.turn);
                    ok = ok && r[i] > 0 && std::fabs(l[i] / r[i] - float(point) / float(n)) < 1e-6f;
                }
                slot.p[0] = 0;
            }
            check(ok, "USER knob ramp including short tails, automation " + std::to_string(interval));
        }
        // A replacement program needs its note inputs on the first block.
        {
            Song song;
            song.micro.push_back(prog("[\"KNOTE\",8,0,0,2],[\"KMULI\",8,8,0,0.01],[\"KNOTE\",9,0,0,1],[\"BK\",0,8],[\"BK\",1,9]"));
            InsertSlot slot;
            slot.type = INS_USER; slot.prog = 0; slot.mix = 100;
            InsertProc ip;
            ip.prepare(SR);
            ip.provisionMicro(slot, song);
            FxCtx ctx;
            ctx.note = 50; ctx.velocity = 0.25f;
            float l[16] = {}, r[16] = {};
            ip.process(slot, l, r, 16, Clock{}, 1, &ctx);
            check(l[0] > 0 && r[0] > 0 && l[0] == 2 * r[0],
                  "a new insert sees the track note and strike on its very first sample");
        }
        // BSIDE: the KEY, and whether there is one; KNOTE 2: the track's note
        {
            const mc::Prog p = prog("[\"BSIDE\",0,0,0,0],[\"BSIDE\",1,0,0,1],[\"KNOTE\",8,0,0,2],[\"BK\",2,8],[\"BADD\",1,1,2]");
            mc::Machine m; m.load(p, SR);
            const float z[4] = { 0, 0, 0, 0 }, key[4] = { 0.5f, -0.25f, 0.125f, 1 };
            float l[4], r[4], l2[4], r2[4];
            m.run4(z, z, l, r, 4, k0, 120, 0, 0);
            m.setSide(key); m.setTrack(60, true); m.run4(z, z, l2, r2, 4, k0, 120, 0, 0);
            check(p.ok && l[0] == 0 && l[3] == 0 && r[0] == -1 && l2[1] == -0.25f && l2[3] == 1 && r2[0] == 61,
                  "BSIDE reads the KEY (0 with none) and whether there is one; KNOTE 2 the track's newest note (-1 with none)");
            // (the decoded executor) KNOTE 2 and KFN hoisted, run again when the note moves; BSIDE and BCLOCK never hoisted
            const mc::Prog h = prog("[\"KNOTE\",8,0,0,2],[\"KFN\",9,8,0,6],[\"BSIDE\",2,0,0,0],[\"BCLOCK\",3,0,10,0],[\"BK\",0,9],[\"BADD\",1,2,3]");
            mc::Machine mh; mh.load(h, SR);
            float hl[4], hr[4];
            mh.setTrack(16, true); mh.run4(z, z, hl, hr, 4, k0, 120, 0, 0);
            const float a0 = hl[0];
            mh.setTrack(64, true); mh.run4(z, z, hl, hr, 4, k0, 120, 0, 0);
            const bool upRefused = !prog("[\"BUP\",2,0,8],[\"BSIDE\",2,0,0,0],[\"BDOWN\",2,2,20]").ok && !prog("[\"BUP\",2,0,8],[\"BCLOCK\",2,0,40,0],[\"BDOWN\",2,2,20]").ok;
            check(h.ok && mh.hoistedCount() == 2 && mh.runCount() == 4 && a0 == 4 && hl[0] == 8 && upRefused,
                  "decoded: KNOTE 2 and KFN hoisted (worked out again when the note moves: 4, then 8), BSIDE and BCLOCK run every chunk; the KEY and the clock refused between UP and DOWN");
        }
        // BCLOCK: its phase over 4 beats is 0 on the bar's downbeat, wherever the block starts; stopped, it runs on at the
        // tempo (imm 0) or holds (imm 1)
        {
            const mc::Prog p = prog("[\"KSET\",8,0,0,4],[\"BCLOCK\",0,0,8,0],[\"KSET\",12,0,0,4],[\"BCLOCK\",1,0,12,1]");
            check(p.ok && p.cost == 9, "BCLOCK verifies, at 4 cycles a sample (two, and two KSETs: " + std::to_string(p.cost) + ")");
            const double inc16 = 120.0 / 15 / SR;
            mc::Machine m; m.load(p, SR);
            std::vector<float> z(1000, 0.f), l(1000), r(1000);
            const double start = 16 - 300 * inc16; // (the downbeat of bar 2, 300 samples in)
            m.run4(z.data(), z.data(), l.data(), r.data(), 1000, k0, 120, start, inc16);
            int wrap = -1;
            for (int i = 1; i < 1000; ++i) if (l[size_t(i)] < l[size_t(i - 1)]) { wrap = wrap < 0 ? i : 9999; }
            check((wrap == 300 || wrap == 301) && l[299] > 0.99 && l[302] < 1e-3 && m.k()[9] == 1 && m.k()[10] == 4,
                  "BCLOCK: the phase over a bar wraps to 0 once, on the downbeat (sample " + std::to_string(wrap) + " of 300); its cycles 1, its beats 4");
            m.setTrack(-1, false);
            const double last = l[999];
            m.run4(z.data(), z.data(), l.data(), r.data(), 100, k0, 120, 0, inc16);
            check(std::fabs(l[0] - (last + inc16 / 16)) < 1e-9 && std::fabs(l[99] - (last + 100 * inc16 / 16)) < 1e-9 && r[0] == r[99],
                  "stopped, BCLOCK runs on from where the song was (imm 0), or holds (imm 1)");
        }
        // VBANK: a sine at a band's middle comes out of its lane at its level, and far less from the others; the verifier
        // counts the lanes
        {
            const mc::Prog p = prog("[\"KSET\",8,0,0,100],[\"KSET\",9,0,0,1600],[\"KSET\",10,0,0,4],[\"VBANK\",0,0,8,5],[\"VLANE\",2,0,0,2],[\"VLANE\",3,0,0,0],[\"BMOV\",0,2],[\"BMOV\",1,3]");
            mc::Machine m; m.load(p, SR);
            const size_t n = 24000;
            std::vector<float> x(n), l(n), r(n);
            for (size_t i = 0; i < n; ++i) x[i] = float(std::sin(2 * M_PI * 400 * double(i) / SR)); // (lane 2 of 100, 200, 400, 800, 1600)
            m.run4(x.data(), x.data(), l.data(), r.data(), int(n), k0, 120, 0, 0);
            double el = 0, er = 0;
            for (size_t i = n / 2; i < n; ++i) { el += double(l[i]) * l[i]; er += double(r[i]) * r[i]; }
            el = std::sqrt(el / (n / 2) * 2); er = std::sqrt(er / (n / 2) * 2);
            check(p.ok && p.cost == 10 * 5 + 2 * 2 + 2 * 2 + 1 && !mc::liveOk(p) && std::fabs(el - 1) < 0.02 && er < 0.1,
                  "VBANK: five bands, log-spaced; a sine in the middle of one at its level (" + std::to_string(el) + "), " + std::to_string(er) + " out of a band two octaves away; " + std::to_string(p.cost) + " cycles; not LIVE");
            const mc::Prog c16 = prog("[\"KSET\",8,0,0,120],[\"KSET\",9,0,0,7200],[\"KSET\",10,0,0,2.6],[\"VBANK\",0,0,8,80],[\"VBANK\",1,1,8,80],[\"VMUL\",1,1,0]");
            check(c16.ok && c16.cost == 2 * 320 + 32 + 1, "VBANK: sixteen bands two deep cost 320 a bank (two banks and their product " + std::to_string(c16.cost) + " of 1536)");
            check(!prog("[\"VBANK\",0,0,8,0]").ok && !prog("[\"VBANK\",0,0,8,33]").ok && !prog("[\"VENV\",0,1,8]").ok && !prog("[\"VBANK\",0,0,8,4],[\"VBANK\",1,0,8,5],[\"VMUL\",2,0,1]").ok
                  && !prog("[\"VBANK\",0,0,8,4],[\"VROT\",0,0,8]").ok && !prog("[\"VBANK\",0,0,8,4],[\"VLANE\",2,0,0,4]").ok && !prog("[\"VBANK\",4,0,8,4]").ok
                  && !prog("[\"VBANK\",0,0,8,4],[\"VMIX\",15,0,8,1]").ok && !prog("[\"VBANK\",0,0,8,4],[\"VMIX\",2,0,126,1]").ok && !prog("[\"VBANK\",0,0,8,4,1]").ok,
                  "refused: a bank of none or of 33, a vector not yet written, vectors of different lanes, one turned into itself, a lane past them, V4, a stereo mix past B15 or K127, a flag on a vector");
        }
        // the factory's own: each verifies, fits with room, and is heard; the CHAOS VOCODER about as loud as the
        // VOCODER (its carrier the KEY, the track the modulator: the VOCODER's the other way round), centred on the
        // downbeat and wide between
        {
            const size_t n = size_t(4 * SR), skip = size_t(0.2 * SR);
            const double bpm = 120, inc16 = bpm / 60 * 4 / SR;
            std::vector<float> car(n), mod(n);
            uint32_t rs = 77;
            for (size_t i = 0; i < n; ++i) {
                const double t = double(i) / SR;
                car[i] = float(0.25 * (std::fmod(t * 110, 1.0) * 2 - 1) + 0.15 * (std::fmod(t * 165, 1.0) * 2 - 1));
                rs = rs * 1664525u + 1013904223u;
                const double f = std::array<double, 3>{ 300, 800, 2200 }[size_t(t * 4) % 3];
                mod[i] = float(0.3 * std::sin(2 * M_PI * f * t) * (0.5 + 0.5 * std::sin(2 * M_PI * 3 * t)) + (double(rs >> 8) / double(1 << 23) - 1) * 0.05);
            }
            InsertProc ref;
            ref.prepare(SR, true, false, false);
            ref.provision(INS_VOCODER);
            InsertSlot sl;
            sl.type = INS_VOCODER; sl.mix = 100;
            const float vp[4] = { 30, 0, 0, 50 };
            for (int q = 0; q < 4; ++q) sl.p[q] = vp[q];
            std::vector<float> aL(car), aR(car);
            for (size_t i0 = 0; i0 < n; i0 += 128) {
                const int b = int(std::min<size_t>(128, n - i0));
                Clock c; c.pos16 = double(i0) * inc16; c.inc16 = inc16; c.bpm = bpm; c.sr = SR; c.running = true;
                FxCtx fc; fc.pos16 = c.pos16; fc.inc16 = inc16; fc.bpm = bpm; fc.running = true; fc.side = &mod[i0];
                ref.process(sl, &aL[i0], &aR[i0], b, c, 0x5338u, &fc);
            }
            double ea = 0;
            for (size_t i = skip; i < n; ++i) ea += double(aL[i]) * aL[i] + double(aR[i]) * aR[i];
            for (const char* file : { "chaos-vocoder", "band-shuffle" }) {
                const Json j = Json::parse(slurp(std::string(S88_UI_DIR) + "/micro/" + file + ".json"));
                const mc::Prog p = mc::fromJson(j);
                float knob[4];
                for (int q = 0; q < 4; ++q) knob[q] = float(j["defaults"][size_t(q)].num(50));
                mc::Machine m;
                m.load(p, SR);
                std::vector<float> bL(n), bR(n), cL(n), cR(n);
                for (size_t i0 = 0; i0 < n; i0 += 128) {
                    const int b = int(std::min<size_t>(128, n - i0));
                    m.setSide(&car[i0]); m.setTrack(-1, true);
                    m.run4(&mod[i0], &mod[i0], &bL[i0], &bR[i0], b, knob, bpm, double(i0) * inc16, inc16);
                }
                double eb = 0, ec = 0;
                bool finite = true;
                for (size_t i = skip; i < n; ++i) { finite = finite && std::isfinite(bL[i]) && std::isfinite(bR[i]); eb += double(bL[i]) * bL[i] + double(bR[i]) * bR[i]; }
                // with no KEY: the saws at the track's note (the CHAOS VOCODER), the track itself (BAND SHUFFLE)
                m.reset();
                for (size_t i0 = 0; i0 < n; i0 += 128) {
                    const int b = int(std::min<size_t>(128, n - i0));
                    m.setSide(nullptr); m.setTrack(57, true);
                    m.run4(&mod[i0], &mod[i0], &cL[i0], &cR[i0], b, knob, bpm, double(i0) * inc16, inc16);
                }
                for (size_t i = skip; i < n; ++i) ec += double(cL[i]) * cL[i] + double(cR[i]) * cR[i];
                const double db = 10 * std::log10((eb + 1e-30) / (ea + 1e-30)), dbc = 10 * std::log10((ec + 1e-30) / (ea + 1e-30));
                char what[240];
                std::snprintf(what, sizeof what, "%s verifies (%d cycles, %zu instructions) and is heard: on a KEY %+.1f dB from the VOCODER's level, with none %+.1f dB",
                              p.name.c_str(), p.cost, p.code.size(), db, dbc);
                check(p.ok && p.cost < 1000 && finite && std::fabs(db) < 4 && std::fabs(dbc) < 8, what);
                if (std::string(file) == "chaos-vocoder") {
                    // its width (side over mid) a quarter-beat either side of each 8-beat downbeat, against the beats between
                    auto width = [&](size_t a, size_t b) { double mm = 0, ss = 0; for (size_t i = a; i < b; ++i) { const double M = bL[i] + bR[i], S = bL[i] - bR[i]; mm += M * M; ss += S * S; } return ss / (mm + 1e-30); };
                    const size_t beat = size_t(SR / 2);
                    const double at = width(0, beat / 8), mid = width(beat, 3 * beat);
                    check(at < 0.01 && mid > 0.03, "the CHAOS VOCODER's bands meet in the middle on the downbeat (side/mid " + std::to_string(at) + "), wander between (" + std::to_string(mid) + ")");
                }
            }
        }
    }

    // ---- (spec 74, plan 1q) the rates around a BUP .. BDOWN: x2, x4, x8, /2, /4
    {
        auto p4 = [](const std::string& code, int v = 4) { return mc::fromJson(Json::parse("{\"mc\":" + std::to_string(v) + ",\"name\":\"T\",\"lines\":[],\"init\":[],\"code\":[" + code + "]}")); };
        auto err = [](const mc::Prog& p, const char* w) { return !p.ok && p.error.find(w) != std::string::npos; };
        auto pair = [](int r, const std::string& mid) { const std::string R = std::to_string(r); return "[\"BUP\",2,0,8," + R + "]," + mid + "[\"BDOWN\",2,2,20," + R + "],[\"BMOV\",0,2],[\"BMOV\",1,2]"; };
        bool prices = true;
        const int want[5] = { 2 * 12 + 8 * 2, 2 * 36 + 8 * 4, 2 * 84 + 8 * 8, 2 * 12 + 8 / 2, 2 * 18 + 8 / 4 }; // (the pair, BTANH inside)
        for (int r = 0; r < 5; ++r) { const mc::Prog p = p4(pair(r, "[\"BTANH\",2,2],")); prices = prices && p.ok && p.cost == want[r] + 2 * 2 && (r > 0) == p.rate && (r == 0) == mc::liveOk(p); }
        check(prices && err(p4(pair(1, ""), 3), "LATER MICROCODE") && err(p4("[\"BUP\",2,0,8,1],[\"BDOWN\",2,2,20,2]"), "ANOTHER RATE")
              && err(p4("[\"BUP\",2,0,8,5],[\"BDOWN\",2,2,20,5]"), "OUT OF RANGE") && p4(pair(2, "[\"SAMPLE\"],[\"BTANH\",2,2],[\"END\"],")).ok,
              "rates: x2, x4, x8 price what is inside by 2, 4, 8 and /2, /4 by a half and a quarter, the pair by its half-bands; the DOWN at its UP's rate; version 4; a region inside; not LIVE");
        // a sine through each rate and back (nothing between): its level and its delay, chunks of 37
        auto runOf = [&](const mc::Prog& p, const std::vector<float>& x) {
            std::vector<float> y(x.size());
            mc::Machine m; m.load(p, SR);
            const float kn[mc::NKNOB] = {};
            for (size_t i0 = 0; i0 < x.size(); i0 += 37) { const int b = int(std::min<size_t>(37, x.size() - i0)); m.run(&x[i0], &x[i0], &y[i0], &y[i0], b, kn, 120, 0, 0); }
            return y;
        };
        auto rmsOf = [](const std::vector<float>& y, size_t a) { double e = 0; for (size_t i = a; i < y.size(); ++i) e += double(y[i]) * y[i]; return std::sqrt(e / double(y.size() - a)); };
        std::vector<float> lo(9600), hi(9600);
        for (size_t i = 0; i < lo.size(); ++i) { lo[i] = float(0.5 * std::sin(2 * M_PI * 300 * double(i) / SR)); hi[i] = float(0.5 * std::sin(2 * M_PI * 15000 * double(i) / SR)); }
        bool thru = true; std::string got;
        for (int r = 0; r < 5; ++r) {
            const mc::Prog p = p4(pair(r, ""));
            const double a = rmsOf(runOf(p, lo), 2400) / (0.5 / std::sqrt(2.0)), h = rmsOf(runOf(p, hi), 2400) / (0.5 / std::sqrt(2.0));
            got += " " + std::to_string(a).substr(0, 5) + "/" + std::to_string(h).substr(0, 5);
            thru = thru && p.ok && std::fabs(a - 1) < 0.02 && (r < 3 ? std::fabs(h - 1) < 0.05 : h < (r == 3 ? 0.02 : 0.02));
        }
        check(thru, "rates: 300 Hz through each and back at its level; 15 kHz through x2, x4, x8 and stopped by /2, /4 (the half-bands before the slow part):" + got);
        // aliasing: a hard clip of 5 kHz at the song's rate, x2, x8: what lands off its odd harmonics (the folded) falls
        auto alias = [&](int r) {
            std::vector<float> x(9600);
            for (size_t i = 0; i < x.size(); ++i) x[i] = float(0.9 * std::sin(2 * M_PI * 4700 * double(i) / SR));
            const std::string mid = "[\"BMULI\",2,2,0,8],[\"BCLIP\",2,2,0,1],";
            const mc::Prog p = r < 0 ? p4("[\"BMOV\",2,0]," + mid + "[\"BMOV\",0,2],[\"BMOV\",1,2]") : p4(pair(r, mid));
            const std::vector<float> y = runOf(p, x);
            // energy at 1 kHz .. 4 kHz (no harmonic of 4.7 kHz there; an alias would be)
            double e = 0;
            for (int f = 1000; f <= 4000; f += 100) { double re = 0, im = 0; for (size_t i = 2400; i < y.size(); ++i) { const double w = 2 * M_PI * f * double(i) / SR; re += y[i] * std::cos(w); im += y[i] * std::sin(w); } e += re * re + im * im; }
            return 10 * std::log10(e + 1e-30);
        };
        const double a0 = alias(-1), a2 = alias(0), a8 = alias(2);
        check(a2 < a0 - 6 && a8 < a2 - 6, "rates: a clip's aliases fall with the rate (" + std::to_string(int(a0)) + ", x2 " + std::to_string(int(a2)) + ", x8 " + std::to_string(int(a8)) + " dB)");
        // /4 around a one-pole region: the same filter at a quarter of the rate, coefficients for 12 kHz
        const mc::Prog slow = p4("[\"BUP\",2,0,8,4],[\"SAMPLE\"],[\"BMULI\",3,3,0,0.9],[\"BMULI\",4,2,0,0.1],[\"BADD\",3,3,4],[\"BMOV\",5,3],[\"END\"],[\"BDOWN\",2,5,20,4],[\"BMOV\",0,2],[\"BMOV\",1,2]");
        const double s3 = rmsOf(runOf(slow, lo), 2400) / (0.5 / std::sqrt(2.0)), w = 2 * M_PI * 300 / (SR / 4);
        const double s3want = 0.1 / std::hypot(1 - 0.9 * std::cos(w), 0.9 * std::sin(w)); // (the one-pole's gain at a quarter of the rate)
        check(slow.ok && slow.cost == 2 * 18 + 1 + 4 * 1 + 2 * 2 && std::fabs(s3 - s3want) < 0.01, "rates: a one-sample loop inside /4 is the filter at a quarter of the rate (300 Hz at " + std::to_string(s3) + " against " + std::to_string(s3want) + "), priced a quarter (" + std::to_string(slow.cost) + " cycles)");
    }

    // ---- (spec 72, version 4) SAMPLE regions, sixteen knobs, the larger programs
    {
        auto p4 = [](const std::string& code, const std::string& extra = "") { return mc::fromJson(Json::parse("{\"mc\":4,\"name\":\"T\"" + (extra.empty() ? std::string(",\"lines\":[]") : extra) + ",\"init\":[],\"code\":[" + code + "]}")); };
        auto err = [](const mc::Prog& p, const char* w) { return !p.ok && p.error.find(w) != std::string::npos; };
        check(err(p4("[\"SAMPLE\"]"), "WITHOUT AN END") && err(p4("[\"END\"]"), "END WITHOUT") && err(p4("[\"SAMPLE\"],[\"SAMPLE\"],[\"END\"]"), "INSIDE A SAMPLE")
              && err(p4("[\"SAMPLE\"],[\"BSIDE\",2,0,0,0],[\"END\"]"), "KEY OR THE CLOCK") && err(p4("[\"SAMPLE\"],[\"BUP\",2,0,8],[\"BDOWN\",2,2,20],[\"END\"]"), "UP OR DOWN")
              && p4("[\"BUP\",2,0,8],[\"SAMPLE\"],[\"END\"],[\"BDOWN\",2,2,20]").ok // (spec 74: a region inside an UP runs at its rate)
              && err(p4("[\"SAMPLE\"],[\"DWRITE\",0,0],[\"END\"],[\"BSET\",2,0,0,1],[\"DTAP\",3,2,0]", ",\"lines\":[0.1]"), "IN AND OUT")
              && err(mc::fromJson(Json::parse("{\"mc\":3,\"code\":[[\"SAMPLE\"],[\"END\"]]}")), "LATER MICROCODE"),
              "SAMPLE regions: an END each, not nested, no KEY, clock or UP inside, one inside an UP allowed, a line one region's alone, version 4");
        // y[n] = x[n] + 0.5 y[n - 1]: B2 read before the region writes it is last sample's
        const mc::Prog fb = p4("[\"SAMPLE\"],[\"BMULI\",2,2,0,0.5],[\"BADD\",2,2,0],[\"END\"],[\"BMOV\",0,2],[\"BMOV\",1,2]");
        std::vector<float> x(1000), y(1000);
        for (size_t i = 0; i < x.size(); ++i) x[i] = float(std::sin(double(i) * 0.37) * 0.5 + (i == 3 ? 1 : 0));
        {
            mc::Machine m; m.load(fb, SR);
            const float kn[mc::NKNOB] = {};
            for (size_t i0 = 0; i0 < x.size(); i0 += 37) { const int b = int(std::min<size_t>(37, x.size() - i0)); m.run(&x[i0], &x[i0], &y[i0], &y[i0], b, kn, 120, 0, 0); }
        }
        double z = 0; bool same = true;
        for (size_t i = 0; i < x.size(); ++i) { z = z * 0.5 + double(x[i]); same = same && y[i] == float(z); }
        check(fb.ok && fb.region && !mc::liveOk(fb) && fb.cost == 4 + (2 + mc::REGION_STEP) * 2 + 2 * 2 && same,
              "a SAMPLE region: a register read before it is written is its last sample (a one-pole, to the bit, across chunks of 37); each step priced +2 (" + std::to_string(fb.cost) + " cycles)");
        // The decoder groups subtract/multiply/add. Every intermediate
        // write is observable, and any float flag must round at its own step.
        for (int roundAt = 0; roundAt <= 3; ++roundAt) {
            auto flag = [roundAt](int i) { return roundAt == i ? ",0,1]" : "]"; };
            const auto p = p4(std::string("[\"KSET\",8,0,0,1],[\"SAMPLE\"],[\"KLAST\",9,0],[\"KSUB\",9,8,9") + flag(1)
                + ",[\"KMUL\",10,9,8" + flag(2) + ",[\"KADD\",11,10,7" + flag(3)
                + ",[\"KSUB\",12,11,8],[\"BK\",2,12],[\"BK\",3,9],[\"END\"],[\"BMOV\",0,2],[\"BMOV\",1,3]");
            mc::Machine m; m.load(p, SR);
            const float k[mc::NKNOB] = {}, tiny = 0x1p-26f;
            float left = 0, right = 0;
            m.run(&tiny, &tiny, &left, &right, 1, k, 120, 0, 0);
            check(p.ok && left == (roundAt ? 0 : -tiny) && right == 1,
                  "SAMPLE filter arithmetic preserves register writes and rounding at step " + std::to_string(roundAt));
        }
        // Keep a sub-float increment alive through each integrator group.
        // An explicit rounding flag anywhere in the group must erase it.
        for (bool residual : {false, true}) for (int roundAt = 0; roundAt <= (residual ? 4 : 3); ++roundAt) {
            auto flag = [roundAt](int i) { return roundAt == i ? ",0,1]" : "]"; };
            std::string code = "[\"KSET\",8,0,0,1],[\"KSET\",12,0,0,0],[\"SAMPLE\"],[\"KLAST\",9,0],"
                               "[\"KADD\",9,8,9],[\"KMUL\",9,9,8";
            code += flag(1);
            if (residual) code += std::string(",[\"KSUB\",10,9,12") + flag(2) + ",[\"KSUB\",11,10,12" + flag(3)
                                + ",[\"KMUL\",11,11,8" + flag(4);
            else code += std::string(",[\"KADD\",10,9,12") + flag(2) + ",[\"KADD\",11,10,12" + flag(3);
            const auto p = p4(code + ",[\"KSUB\",11,11,8],[\"KSUB\",10,10,8],[\"BK\",2,11],[\"BK\",3,10],"
                                     "[\"END\"],[\"BMOV\",0,2],[\"BMOV\",1,3]");
            mc::Machine m; m.load(p, SR);
            const float k[mc::NKNOB] = {}, tiny = 0x1p-26f;
            float left = 0, right = 0;
            m.run(&tiny, &tiny, &left, &right, 1, k, 120, 0, 0);
            check(p.ok && left == (roundAt ? 0 : tiny) && right == (roundAt && roundAt <= 2 ? 0 : tiny),
                  std::string(residual ? "residual" : "integrator") + " rounding at step " + std::to_string(roundAt));
        }
        // Splitting a group with NOP must leave the intermediate results
        // unchanged, including writes to two different block registers.
        {
            auto circuit = [&](std::string gap) {
                return p4(std::string("[\"KSET\",8,0,0,-1],[\"KSET\",9,0,0,0],[\"SAMPLE\"],[\"KLAST\",10,0],")
                    + "[\"BK\",4,10]," + gap + "[\"BTANH\",5,4],[\"KLAST\",11,5],"
                    + "[\"KSUB\",12,10,9]," + gap + "[\"KIFNEG\",12,8],[\"KMIN\",13,12,9],[\"KMULI\",13,13,0,-1],"
                    + "[\"KMUL\",14,11,13]," + gap + "[\"KADDI\",14,14,0,0.125],[\"BK\",2,14],"
                    + "[\"BADD\",3,4,5],[\"END\"],[\"BMOV\",0,2],[\"BMOV\",1,3]");
            };
            auto grouped = circuit(""), separate = circuit("[\"NOP\"],");
            mc::Machine a, b; a.load(grouped, SR); b.load(separate, SR);
            const float knobs[mc::NKNOB] = {};
            std::vector<float> l(x.size()), r(x.size()), other(x.size());
            a.run(x.data(), x.data(), l.data(), r.data(), int(x.size()), knobs, 120, 0, 0);
            b.run(x.data(), x.data(), y.data(), other.data(), int(x.size()), knobs, 120, 0, 0);
            check(grouped.ok && separate.ok && l == y && r == other && l[0] == 0.125f && r[3] > 1,
                  "SAMPLE saturation, comparison and polynomial groups preserve scalar and buffer writes");
        }
        // Delay pairs preserve both buffers and the scalar result across
        // chunks. The neighbouring copy can also refer to a different buffer.
        for (bool paired : {false, true}) {
            const std::string read = paired ? "5" : "1", write = paired ? "4" : "1";
            const auto p = p4("[\"BSET\",2,0,0,1],[\"SAMPLE\"],[\"KLAST\",8,0],[\"DTAP\",5,2,0],[\"KLAST\",9," + read +
                "],[\"BK\",4,8],[\"DWRITE\",0," + write +
                "],[\"BK\",6,9],[\"END\"],[\"BADD\",0,5,4],[\"BMOV\",1,6]", ",\"lines\":[0.001]");
            mc::Machine m; m.load(p, SR);
            const float knobs[mc::NKNOB] = {};
            std::vector<float> other(x.size(), 0.25f), right(x.size());
            m.run(x.data(), other.data(), y.data(), right.data(), int(x.size()), knobs, 120, 0, 0);
            bool exact = p.ok;
            for (size_t i = 0; i < x.size(); ++i) {
                const float back = i ? (paired ? x[i-1] : other[i-1]) : 0;
                exact = exact && y[i] == back + x[i] && right[i] == (paired ? back : other[i]);
            }
            check(exact, paired ? "SAMPLE keeps both delay transfer buffers" : "SAMPLE respects unrelated delay operands");
        }
        // sixteen knobs: P16 is K139, read; written, refused; not in version 3
        const mc::Prog k16 = p4("[\"BK\",0,139],[\"BK\",1,128]");
        float kn[mc::NKNOB]; for (int q = 0; q < mc::NKNOB; ++q) kn[q] = float(q * 6);
        float l = 0, r = 0, in = 0;
        { mc::Machine m; m.load(k16, SR); m.run(&in, &in, &l, &r, 1, kn, 120, 0, 0); }
        check(k16.ok && l == float(double(90.f / 100)) && r == float(double(24.f / 100)) && err(p4("[\"KSET\",130,0,0,1]"), "OUT OF RANGE")
              && err(mc::fromJson(Json::parse("{\"mc\":3,\"code\":[[\"BK\",0,139]]}")), "OUT OF RANGE"),
              "sixteen knobs: P5..P16 read in K128..K139 (P16 " + std::to_string(l) + ", P5 " + std::to_string(r) + "), never written; version 3 has none");
        // more lines, priced past 6.4 seconds; more instructions
        const mc::Prog big = p4("[\"BSET\",2,0,0,0.01],[\"DTAP\",3,2,0],[\"DWRITE\",0,0]", ",\"lines\":[10,2,1,1,1,1,1,1]");
        std::string many; for (int i = 0; i < 600; ++i) many += std::string(i ? "," : "") + "[\"KADDI\",9,9,0,1]";
        check(big.ok && big.cost == 2 + 10 + 2 + mc::linePrice(18) && mc::linePrice(18) == 29 && mc::linePrice(6.4) == 0
              && err(mc::fromJson(Json::parse("{\"mc\":3,\"lines\":[7],\"code\":[]}")), "LINE MEMORY") && p4(many).ok && err(mc::fromJson(Json::parse("{\"mc\":3,\"code\":[" + many + "]}")), "TOO LONG"),
              "version 4: eight lines, 25.6 s in all, a cycle each 0.4 s past 6.4 (" + std::to_string(big.cost) + " cycles); 1024 instructions (600 refused in version 3)");
        // the factory's own written a sample at a time: the ZDF FILTER low-passes and rings, the PLUCKED STRING sings at its pitch
        auto own = [](const char* file) { return mc::fromJson(Json::parse(slurp(std::string(S88_UI_DIR) + "/micro/" + file + ".json"))); };
        const mc::Prog zdf = own("zdf-filter"), pl = own("plucked-string");
        auto level = [](const std::vector<float>& v, double hz, size_t a) { double re = 0, im = 0; for (size_t i = a; i < v.size(); ++i) { const double w = 2 * M_PI * hz * double(i) / SR; re += v[i] * std::cos(w); im += v[i] * std::sin(w); } return 2 * std::hypot(re, im) / double(v.size() - a); };
        auto runK = [&](const mc::Prog& p, const std::vector<float>& in, std::array<float, 4> k4) {
            mc::Machine m; m.load(p, SR); std::vector<float> o(in.size()), o2(in.size());
            for (size_t i0 = 0; i0 < in.size(); i0 += 128) { const int b = int(std::min<size_t>(128, in.size() - i0)); m.run4(&in[i0], &in[i0], &o[i0], &o2[i0], b, k4.data(), 120, 0, 0); }
            return o;
        };
        auto sine = [](double hz, size_t n) { std::vector<float> v(n); for (size_t i = 0; i < n; ++i) v[i] = float(0.5 * std::sin(2 * M_PI * hz * double(i) / SR)); return v; };
        const double lo = level(runK(zdf, sine(100, 9600), { 40, 0, 0, 0 }), 100, 4800), hi = level(runK(zdf, sine(5000, 9600), { 40, 0, 0, 0 }), 5000, 4800);
        const double hp = level(runK(zdf, sine(100, 9600), { 40, 0, 100, 0 }), 100, 4800), rs = level(runK(zdf, sine(251, 9600), { 40, 95, 0, 0 }), 251, 4800);
        check(zdf.ok && zdf.region && zdf.cost < 200 && lo > 0.4 && hi < 0.005 && hp < 0.06 && rs > 1,
              "the ZDF FILTER (" + std::to_string(zdf.cost) + " cycles): at 316 Hz it passes 100 Hz (" + std::to_string(lo) + "), stops 5 kHz (" + std::to_string(hi) + "); HIGH stops 100 Hz; resonance rings");
        std::vector<float> imp(48000); imp[0] = 1;
        const std::vector<float> ps = runK(pl, imp, { 40, 70, 60, 0 });
        const double f0 = 440 * std::pow(2.0, (28 + 60 * 0.4 - 69) / 12);
        const std::vector<float> head(ps.begin(), ps.begin() + 9600);
        bool fin = true; for (float v : ps) fin = fin && std::isfinite(v);
        check(pl.ok && pl.region && pl.cost < 200 && fin && level(head, f0, 0) > 10 * level(head, f0 * 1.5, 0),
              "the PLUCKED STRING (" + std::to_string(pl.cost) + " cycles): an impulse rings at its pitch (" + std::to_string(level(head, f0, 0)) + " against " + std::to_string(level(head, f0 * 1.5, 0)) + " between harmonics)");
    }

    // ---- (52, LIVE) a voice's machine: run a sample at a time, its rate moved, it plays as one run on the whole block
    {
        // (ui/os/core/micro.js compiles: an LFO at 3 Hz added to IN's L, through a LOWPASS whose Hz is KNOB 1, 2 to 20)
        const mc::Prog p = mc::fromJson(Json::parse(R"({"mc":1,"name":"LIVE","lines":[],"init":[0,0,0,0,0,0,0,0],"code":[["KSET",8,0,0,3],["KSET",9,0,0,1],["KMUL",10,8,6],["BPHASE",2,11,10],["BSIN",2,2,0],["BADD",3,2,0],["KMULI",12,0,0,18],["KADDI",12,12,0,2],["QLP",0,12,0,3],["BQ",2,3,0,0],["BSET",3,0,0,0],["BMOV",0,2,0],["BMOV",1,3,0]]})"));
        check(mc::liveOk(p), "a program with no lines and no native blocks may run LIVE");
        mc::Prog withLine = p; withLine.lines.push_back(0.01);
        check(!mc::liveOk(withLine), "a program with a delay line may not run LIVE");
        if (p.ok) {
            const int n = 1024;
            std::vector<float> ph(n), a(n), aR(n), b(n);
            for (int i = 0; i < n; ++i) ph[size_t(i)] = float(i % 256) / 256;
            const float k[4] = { 30, 50, 50, 50 };
            mc::Machine whole, one;
            whole.load(p, 256); one.load(p, 48000);
            whole.run4(ph.data(), ph.data(), a.data(), aR.data(), n, k, 120, 0, 0);
            float r = 0;
            for (int i = 0; i < n; ++i) { one.setRate(256); one.run4(&ph[size_t(i)], &ph[size_t(i)], &b[size_t(i)], &r, 1, k, 120, 0, 0); }
            double d = 0;
            for (int i = 0; i < n; ++i) d = std::max(d, double(std::fabs(a[size_t(i)] - b[size_t(i)])));
            check(d < 1e-6, "a voice's machine run a sample at a time at its rate plays as the whole block (" + std::to_string(d) + ")");
        } else check(false, "the LIVE test's program verifies: " + p.error);
    }

    // ---- THE RACKS' blocks (roadmap 6): what the verifier refuses of them, and one run a sample at a time as a voice does
    {
        auto prog = [](const std::string& code) { return mc::fromJson(Json::parse("{\"mc\":1,\"name\":\"R\",\"lines\":[],\"init\":[],\"code\":[" + code + "]}")); };
        check(prog("[\"BVCO\",2,0,59,2]").ok && !prog("[\"BVCO\",2,0,60,2]").ok && !prog("[\"BLADDER\",2,0,59,0]").ok && !prog("[\"BDRIFT\",2,0,59]").ok, "refused: a rack block whose memory would run past K63");
        check(!prog("[\"BVCO\",2,0,4,0]").ok && !prog("[\"BSLEW\",2,0,7]").ok, "refused: a rack block's memory among the inputs");
        check(!prog("[\"BVCO\",2,0,8,65536]").ok && !prog("[\"BFUNC\",2,0,8,3]").ok && !prog("[\"BSH\",2,0,8,1.5]").ok && !prog("[\"BQUANT\",2,0,0,-1]").ok && !prog("[\"BLPG\",2,0,8,48]").ok,
            "refused: a rack block's immediate naming a register or a mode that is not there");
        // (version 2) KNOTE: the voice's gate and velocity; refused in a program written for version 1
        {
            const mc::Prog v2 = mc::fromJson(Json::parse("{\"mc\":2,\"name\":\"N\",\"lines\":[],\"init\":[],\"code\":[[\"KNOTE\",8,0,0,0],[\"KNOTE\",9,0,0,1],[\"BK\",0,8],[\"BK\",1,9]]}"));
            const mc::Prog v3 = mc::fromJson(Json::parse("{\"mc\":5,\"name\":\"N\",\"lines\":[],\"init\":[],\"code\":[]}"));
            check(mc::VERSION == 4 && v2.ok && !prog("[\"KNOTE\",8,0,0,0]").ok && prog("[\"KNOTE\",8,0,0,0]").error.find("LATER MICROCODE") != std::string::npos && !v3.ok
                && !mc::fromJson(Json::parse("{\"mc\":2,\"code\":[[\"KNOTE\",8,0,0,3]]}")).ok && !mc::fromJson(Json::parse("{\"mc\":2,\"code\":[[\"KNOTE\",4,0,0,0]]}")).ok,
                "KNOTE (version 2): allowed in a version 2 program; refused in a version 1 program, with an immediate past 2, or writing an input; version 5 not known");
            mc::Machine m; m.load(v2, 48000);
            const float k[4] = { 0, 0, 0, 0 }, z[2] = { 0, 0 };
            float l[2], r[2], l2[2], r2[2];
            m.run4(z, z, l, r, 2, k, 120, 0, 0);
            m.setNote(1, 0.25); m.run4(z, z, l2, r2, 1, k, 120, 0, 0);
            m.setNote(0, 0.25); m.run4(z, z, l2 + 1, r2 + 1, 1, k, 120, 0, 0);
            check(l[0] == 1 && r[0] == 1 && l2[0] == 1 && r2[0] == 0.25f && l2[1] == 0 && r2[1] == 0.25f, "KNOTE reads 1 and 1 until told, then the key: held, let go, its velocity");
        }
        // a saw into the ladder, the whole block against a sample at a time (the state all in the scalar registers)
        const mc::Prog p = prog("[\"BSET\",2,0,0,0],[\"KSET\",13,0,0,3],[\"BVCO\",3,2,8,546],[\"BSET\",4,0,0,40],[\"BSET\",5,0,0,0.9],[\"KSET\",21,0,0,1],[\"BLADDER\",6,3,16,84],[\"BFOLD\",7,6,24,4],[\"BMOV\",0,6],[\"BMOV\",1,7]");
        check(p.ok && mc::liveOk(p), "a program of rack blocks verifies and may run LIVE" + (p.ok ? std::string() : ": " + p.error));
        if (p.ok) {
            const int n = 2048;
            std::vector<float> z(n, 0.f), a(n), aR(n), b(n), bR(n);
            const float k[4] = { 50, 50, 50, 50 };
            mc::Machine whole, one;
            whole.load(p, 256); one.load(p, 256);
            whole.run4(z.data(), z.data(), a.data(), aR.data(), n, k, 120, 0, 0);
            for (int i = 0; i < n; ++i) one.run4(&z[size_t(i)], &z[size_t(i)], &b[size_t(i)], &bR[size_t(i)], 1, k, 120, 0, 0);
            bool same = true; double peak = 0;
            for (int i = 0; i < n; ++i) { same = same && a[size_t(i)] == b[size_t(i)] && aR[size_t(i)] == bR[size_t(i)]; peak = std::max(peak, double(std::fabs(a[size_t(i)]))); }
            check(same && peak > 0.05, "rack blocks run a sample at a time (a voice's machine) play as the whole block, to the bit (peak " + std::to_string(peak) + ")");
        }
    }

    frameTests();
    convolverTests();

    // ---- the core's table of instructions (ui/os/core/micro.js, S88Micro.OPS) is the engine's
    {
        const std::string src = slurp(std::string(S88_UI_DIR) + "/os/core/micro.js");
        const size_t a = src.find("/*OPS*/"), b = src.find("/*END*/");
        const Json ops = a != std::string::npos && b != std::string::npos ? Json::parse(src.substr(a + 7, b - a - 7)) : Json();
        bool same = ops.isArray() && int(ops.items().size()) == mc::OP_COUNT;
        const char kinds[] = { '-', 'B', 'K', 'W', 'Q', 'L', 'C', 'V', 'F' };
        for (int i = 0; same && i < mc::OP_COUNT; ++i) {
            const mc::OpInfo& o = mc::info(i);
            const Json& r = ops[size_t(i)];
            same = r[size_t(0)].str("") == o.name && r[size_t(1)].str("") == std::string(1, kinds[o.d]) && r[size_t(2)].str("") == std::string(1, kinds[o.a])
                && r[size_t(3)].str("") == std::string(1, kinds[o.b]) && r[size_t(4)].integer(-1) == o.cost && (r[size_t(5)].integer(-1) != 0) == o.scalar && (r[size_t(6)].integer(-1) != 0) == o.imm
                && r[size_t(7)].integer(0) == o.span && r[size_t(8)].integer(0) == o.immMax // (THE RACKS' blocks: their memory from K b, their immediate's most)
                && r[size_t(9)].integer(1) == o.since; // (the version that first has it)
            if (!same) std::printf("     differs at %d (%s)\n", i, o.name);
        }
        check(same, "the core's instructions (S88Micro.OPS) are the engine's, in its order, at its prices");
        const size_t c = src.find("/*NATIVE*/"), e = src.find("/*NEND*/");
        const Json nat = c != std::string::npos && e != std::string::npos ? Json::parse(src.substr(c + 10, e - c - 10)) : Json();
        bool natSame = nat.isArray() && nat.items().size() == size_t(INS_COUNT - 3);
        for (int t = 1, i = 0; natSame && t < INS_COUNT; ++t) {
            if (t == INS_USER || t == INS_MULTIMODE) continue;
            natSame = nat[size_t(i)][size_t(0)].str("") == INSERT_NAMES[t] && nat[size_t(i)][size_t(1)].integer(-1) == INS_COST[t] && (t == INS_CONVOLVER || mc::nativeCost(INSERT_NAMES[t]) == INS_COST[t]); // (the CONVOLVER: by its impulse)
            ++i;
        }
        check(natSame && mc::nativeCost("MULTIMODE") < 0 && mc::nativeCost("USER") < 0 && mc::nativeCost("CONVOLVER:5") < 0 && mc::nativeCost("CONVOLVER:1") == convolverCost(2.4)
              && mc::nativeCost("FIR ECHO:5") == INS_COST[INS_FIRECHO] && mc::nativeCost("FIR ECHO:6") < 0 && mc::nativeCost("BBD:4") == INS_COST[INS_BBD] && mc::nativeCost("BBD:5") < 0, "the core's native blocks (S88Micro.NATIVES) are the engine's inserts but USER and MULTIMODE, in its order, at its prices");
    }

    std::printf(failures ? "%d FAILED\n" : "all passed\n", failures);
    return failures ? 1 : 0;
}
