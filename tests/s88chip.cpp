// CHIP (docs/STELLATE88.md section 63): the old chips' ways. Checks: the cases in tests/chip_cases.json (the macros'
// stepping with loops and release points, the period registers, the 4-bit level table, the buzzer's shapes, the
// console's mixer), which tests/chip.test.mjs checks against the screen's copy (ui/os/app/chip.js): the two agree; the
// macro ticks on their samples at every rate and at another host block size; an ARP macro's chord; a release point held
// and let go; the buzzer's period from the note and from a ratio, and its stepped shape; the four duties; the VOL steps and
// an operator's level on the 4-bit table; the short noise a loop of 93 steps (a tone), the long one not; the period
// register's tuning, out in the high notes; the console's mixer, two pulses less than twice one; a patch without a chip
// untouched (chip: null). And (63.1-63.3): the CONSOLE bus across two tracks, two pulses there squeezed as in one
// sound's mixer, each track its share; the noise on its chip's period table (the shared cases, and its short loop's
// period); the stepped TRIANGLE band-limited (BLEP): its alias less, its harmonics the same.
#include "../src/stellate88/Studio.h"
#include "../src/stellate88/Chip.h"
#include "../src/stellate88/Json.h"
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

std::string song(const std::string& patch, double bpm = 125) {
    char b[64];
    std::snprintf(b, sizeof b, "%g", bpm);
    return std::string("{\"v\":3,\"name\":\"T\",\"bpm\":") + b + ",\"swing\":50,\"key\":0,\"scale\":\"MINOR\",\"master\":80,"
           "\"mix\":{\"arbiter\":0,\"comp\":0,\"glue\":0,\"tape\":0,\"limiter\":0,\"monoBass\":0},\"machine\":{\"dac\":\"CLEAN\"},"
           "\"tracks\":[{\"name\":\"A\",\"mode\":0,\"level\":100,\"pan\":0,\"human\":0,\"follow\":\"OFF\",\"patch\":" + patch +
           ",\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[]}]}],\"scenes\":[{\"id\":\"s1\",\"pats\":[0]}],"
           "\"sections\":[{\"scene\":\"s1\",\"bars\":4}],\"fx\":[{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}]}";
}
// a patch: its operators (a JSON list) and its chip ("" none)
std::string patch(const std::string& ops, const std::string& chip) {
    return "{\"name\":\"P\",\"algo\":11,\"filter\":0,\"cut\":90,\"res\":10,\"level\":100,\"slop\":0,\"ops\":[" + ops + "]" + (chip.empty() ? "" : ",\"chip\":" + chip) + "}";
}
std::string osc(int wave, const std::string& more = "") {
    return "{\"type\":\"OSC\",\"wave\":" + std::to_string(wave) + ",\"level\":100,\"vel\":0,\"env\":{\"a\":0,\"d\":1000,\"s\":100,\"r\":2000}" + more + "}";
}
const std::string SINE = osc(0);

struct Rig {
    Studio studio;
    std::vector<float> L, R, TL, TR;
    std::vector<float*> outs;
    explicit Rig(const std::string& s, int block = 256) : L(size_t(block)), R(size_t(block)) {
        studio.prepare(SR, block);
        studio.setSong(s);
        TL.resize(size_t(block)); TR.resize(size_t(block));
        outs.assign(size_t(2 * numTracks), nullptr);
        outs[0] = TL.data(); outs[1] = TR.data();
        run(block, nullptr, block);
    }
    Engine& e() { return studio.engine(); }
    void run(int n, std::vector<float>* out = nullptr, int block = 256) {
        for (int d = 0; d < n; d += block) {
            const int m = std::min(block, n - d);
            e().process(L.data(), R.data(), outs.data(), m);
            studio.idle();
            if (out) out->insert(out->end(), TL.begin(), TL.begin() + m);
        }
    }
};
// a note's samples (n), from a fresh rig
std::vector<float> render(const std::string& s, int note, int n, int vel = 127) {
    Rig r(s);
    std::vector<float> x;
    r.e().noteOn(0, note, vel);
    r.run(n, &x);
    return x;
}
double freqOf(const std::vector<float>& x, size_t a, size_t b) {
    std::vector<double> up;
    for (size_t i = std::max<size_t>(a, 1); i < b && i < x.size(); ++i)
        if (x[i - 1] < 0 && x[i] >= 0) up.push_back(double(i - 1) + double(-x[i - 1] / (x[i] - x[i - 1])));
    if (up.size() < 2) return 0;
    return SR * double(up.size() - 1) / (up.back() - up.front());
}
double rms(const std::vector<float>& x, size_t a, size_t b) {
    double s = 0, m = 0;
    for (size_t i = a; i < b && i < x.size(); ++i) m += x[i];
    m /= double(std::max<size_t>(1, b - a));
    for (size_t i = a; i < b && i < x.size(); ++i) s += (x[i] - m) * (x[i] - m);
    return std::sqrt(s / double(std::max<size_t>(1, b - a)));
}
double corr(const float* a, const float* b, size_t n) {
    double ma = 0, mb = 0;
    for (size_t i = 0; i < n; ++i) { ma += a[i]; mb += b[i]; }
    ma /= double(n); mb /= double(n);
    double sab = 0, saa = 0, sbb = 0;
    for (size_t i = 0; i < n; ++i) { sab += (a[i] - ma) * (b[i] - mb); saa += (a[i] - ma) * (a[i] - ma); sbb += (b[i] - mb) * (b[i] - mb); }
    return sab / std::sqrt(saa * sbb + 1e-30);
}
uint64_t hashOf(const std::vector<float>& x) {
    uint64_t h = 1469598103934665603ull;
    for (float f : x) { uint32_t u; std::memcpy(&u, &f, 4); h = (h ^ u) * 1099511628211ull; }
    return h;
}
std::string cents(double a, double b) { char t[32]; std::snprintf(t, sizeof t, "%+.1f c", 1200 * std::log2(a / b)); return t; }
} // namespace

int main() {
    // ---------------------------------------------------------------- the shared cases (the screen's copy checks the same)
    {
        std::ifstream f(std::string(S88_SRC) + "/tests/chip_cases.json");
        std::stringstream ss;
        ss << f.rdbuf();
        bool ok = false;
        const Json J = Json::parse(ss.str(), &ok);
        check(ok, "tests/chip_cases.json reads");
        for (const Json& c : J["macros"].items()) {
            Macro m;
            for (const Json& x : c["m"]["v"].items()) m.v[size_t(m.n++)] = int16_t(x.integer(0));
            m.loop = c["m"]["loop"].integer(-1);
            m.rel = c["m"]["rel"].integer(-1);
            const int rel = c["release"].integer(-1), n = c["ticks"].integer(0);
            int pos = 0;
            bool held = true, same = true;
            std::string got;
            for (int t = 0; t < n; ++t) {
                if (t == rel) { held = false; macroRelease(m, pos); }
                const int v = macroStep(m, pos, held);
                got += " " + std::to_string(v);
                same = same && v == c["out"][size_t(t)].integer(-999);
            }
            check(same, "macro: " + c["name"].str() + ":" + got);
        }
        int qbad = 0;
        for (const Json& c : J["quant"].items()) {
            const double got = chipQuantHz(c["hz"].num(), c["clock"].integer(), c["voice"].integer(), c["env"].num() != 0);
            if (std::fabs(got - c["out"].num()) > 1e-4) { ++qbad; std::printf("  %g Hz clock %d: %f, not %f\n", c["hz"].num(), c["clock"].integer(), got, c["out"].num()); }
        }
        check(qbad == 0, "the period registers: " + std::to_string(J["quant"].size()) + " pitches each as its register gives it");
        int lbad = 0;
        for (const Json& c : J["levels"].items()) lbad += chipLevelIndex(float(c[size_t(0)].num())) != c[size_t(1)].integer() ? 1 : 0;
        check(lbad == 0, "a level to its 4-bit step on the log table (3 dB a step)");
        int bbad = 0;
        for (const Json& c : J["buzz"].items()) bbad += buzzStep(c[size_t(0)].integer(), c[size_t(1)].num()) != c[size_t(2)].integer() ? 1 : 0;
        check(bbad == 0, "the buzzer's eight shapes, step by step");
        int mbad = 0;
        for (const Json& c : J["mix"].items()) mbad += std::fabs(consoleMix(float(c[size_t(0)].num()), float(c[size_t(1)].num()), float(c[size_t(2)].num())) - c[size_t(3)].num()) > 1e-5 ? 1 : 0;
        check(mbad == 0, "the console's two DACs' mixer");
        int nbad = 0;
        for (const Json& c : J["noise"].items()) nbad += std::fabs(chipNoiseHz(c["hz"].num(), c["clock"].integer()) - c["out"].num()) > 1e-3 ? 1 : 0;
        check(nbad == 0, "the noise period tables: " + std::to_string(J["noise"].size()) + " rates, each its chip's nearest");
        check(std::fabs(CHIP_VOL[12] / CHIP_VOL[15] - std::pow(10.0, -9 / 20.0)) < 1e-4 && CHIP_VOL[0] == 0, "the volume table: 3 dB a step, 0 silent");
    }
    // ---------------------------------------------------------------- the ticks: on their samples, at every rate
    {
        struct Case { const char* name; std::string rate; double hz; double bpm; };
        const Case cases[] = {
            { "50 Hz", "\"rate\":0", 50, 125 }, { "60 Hz", "\"rate\":1", 60, 125 }, { "2X", "\"rate\":2", 100, 125 }, { "4X", "\"rate\":3", 200, 125 },
            { "SYNC 6 at 125 BPM", "\"rate\":4,\"sync\":6", 50, 125 }, { "SYNC 4 at 97 BPM", "\"rate\":4,\"sync\":4", 97.0 / 15 * 4, 97 },
        };
        for (const Case& c : cases) {
            Rig r(song(patch(SINE, "{" + c.rate + ",\"vol\":{\"v\":[15,14],\"loop\":0}}"), c.bpm), 64);
            r.run(64, nullptr, 64);
            r.e().noteOn(0, 69, 100);
            std::vector<long> at;
            int last = 0;
            for (int i = 0; i < int(SR * 0.3); ++i) {
                r.run(1, nullptr, 1);
                const int tk = r.e().status().chipTick[0];
                if (tk != last) { at.push_back(i); last = tk; }
            }
            long worst = 0;
            for (size_t k = 0; k < at.size(); ++k) worst = std::max(worst, std::labs(at[k] - std::lround(double(k) * SR / c.hz)));
            check(double(at.size()) >= 0.3 * c.hz - 1 && worst <= 1, std::string("macro ticks at ") + c.name + ": " + std::to_string(at.size()) + " ticks, each on its sample (worst " + std::to_string(worst) + ")");
        }
        const std::string s = song(patch(osc(3), "{\"rate\":3,\"voice\":[1],\"vol\":{\"v\":[15,9,12,4],\"loop\":0},\"arp\":{\"v\":[0,5,9],\"loop\":0}}"));
        Rig a(s, 256), b(s, 100);
        std::vector<float> xa, xb;
        a.e().noteOn(0, 69, 100); b.e().noteOn(0, 69, 100);
        a.run(24000, &xa, 256); b.run(24000, &xb, 100);
        double d = 0;
        for (size_t i = 0; i < xa.size(); ++i) d = std::max(d, double(std::fabs(xa[i] - xb[i])));
        check(d < 1e-4, "the macros land on the same samples whatever the host's block size (max difference " + std::to_string(d) + ")");
    }
    // ---------------------------------------------------------------- ARP: a chord on one voice; a release point held, then let go
    {
        const auto x = render(song(patch(SINE, "{\"rate\":0,\"arp\":{\"v\":[0,0,4,4,7,7],\"loop\":0}}")), 69, int(SR * 0.3));
        const double want[3] = { 440, 440 * std::pow(2.0, 4 / 12.0), 440 * std::pow(2.0, 7 / 12.0) };
        bool ok = true;
        std::string got;
        for (int k = 0; k < 6; ++k) { const double f = freqOf(x, size_t(k * 1920 + 300), size_t(k * 1920 + 1700)); got += " " + std::to_string(int(std::lround(f))); ok = ok && std::fabs(f / want[k % 3] - 1) < 0.01; }
        check(ok, "an ARP macro 0 0 4 4 7 7, looped: A, C#, E at the tick rate (Hz:" + got + ")");
        // ARP 0, 12 (release point), 24: held, it waits an octave up; let go, it goes on to two
        Rig r(song(patch(SINE, "{\"rate\":0,\"arp\":{\"v\":[0,12,24],\"rel\":1}}")));
        std::vector<float> y;
        r.e().noteOn(0, 57, 127);
        r.run(int(SR * 0.3), &y);
        r.e().noteOff(0, 57);
        r.run(int(SR * 0.1), &y);
        const double fHeld = freqOf(y, size_t(SR * 0.1), size_t(SR * 0.29)), fRel = freqOf(y, size_t(SR * 0.32), size_t(SR * 0.39));
        check(std::fabs(fHeld / 440 - 1) < 0.005 && std::fabs(fRel / 880 - 1) < 0.005, "a release point: held at +12 (" + std::to_string(int(fHeld)) + " Hz), let go to +24 (" + std::to_string(int(fRel)) + " Hz)");
        // PITCH, relative: -25 cents a tick from the note, 8 ticks then 0s: two semitones down
        const auto z = render(song(patch(SINE, "{\"rate\":0,\"pitch\":{\"v\":[-25,-25,-25,-25,-25,-25,-25,-25,0]}}")), 69, int(SR * 0.4));
        const double fP = freqOf(z, size_t(SR * 0.25), size_t(SR * 0.39));
        check(std::fabs(fP / (440 * std::pow(2.0, -2 / 12.0)) - 1) < 0.003, "a PITCH macro, relative: eight ticks of -25 cents leave the note two semitones down (" + std::to_string(fP) + " Hz)");
    }
    // ---------------------------------------------------------------- the four duties
    {
        auto duty = [&](const std::string& more, const std::string& chipMore) {
            const auto x = render(song(patch(osc(3, ",\"fixed\":1,\"hz\":375" + more), "{\"voice\":[1]" + chipMore + "}")), 60, 48000);
            // one cycle (128 samples): the share above the middle of its range
            float lo = 1e9f, hi = -1e9f;
            for (size_t i = 40000; i < 40128; ++i) { lo = std::min(lo, x[i]); hi = std::max(hi, x[i]); }
            int above = 0;
            for (size_t i = 40000; i < 40128; ++i) above += x[i] > (lo + hi) / 2 ? 1 : 0;
            return above / 128.0;
        };
        const double want[4] = { 0.125, 0.25, 0.5, 0.75 };
        const int pws[4] = { 12, 25, 50, 75 };
        bool ok = true;
        std::string got;
        for (int k = 0; k < 4; ++k) { const double d = duty(",\"pw\":" + std::to_string(pws[k]), ""); got += " " + std::to_string(d); ok = ok && std::fabs(d - want[k]) < 0.02; }
        check(ok, "PULSE: the four duties, 12.5 25 50 75 % (got" + got + ")");
        const double dm = duty(",\"pw\":50", ",\"duty\":{\"v\":[1]}");
        check(std::fabs(dm - 0.25) < 0.02, "the DUTY macro picks 25 % over the operator's 50 (" + std::to_string(dm) + ")");
        const double odd = duty(",\"pw\":33", "");
        check(std::fabs(odd - 0.25) < 0.02, "an operator's width between: the nearest duty (33 -> 25 %: " + std::to_string(odd) + ")");
    }
    // ---------------------------------------------------------------- 4-bit volume: the VOL macro's steps, an operator's level
    {
        auto level = [&](const std::string& more, const std::string& chipMore) {
            const auto x = render(song(patch(osc(3, ",\"fixed\":1,\"hz\":375" + more), "{\"voice\":[1]" + chipMore + "}")), 60, 24000);
            return rms(x, 12000, 24000);
        };
        const double full = level("", "");
        bool ok = true;
        std::string got;
        for (int v : { 14, 12, 8, 4, 1 }) {
            const double r = level("", ",\"vol\":{\"v\":[" + std::to_string(v) + "]}") / full;
            got += " " + std::to_string(v) + ":" + std::to_string(r).substr(0, 6);
            ok = ok && std::fabs(r / CHIP_VOL[v] - 1) < 0.01;
        }
        check(ok, "VOL steps: each 3 dB below the last (" + got + ")");
        const double r0 = level("", ",\"vol\":{\"v\":[0]}");
        check(r0 < 1e-6, "VOL 0 is silent");
        const double r40 = rms(render(song(patch("{\"type\":\"OSC\",\"wave\":3,\"level\":40,\"vel\":0,\"fixed\":1,\"hz\":375,\"env\":{\"a\":0,\"d\":1000,\"s\":100,\"r\":2000}}", "{\"voice\":[1]}")), 60, 24000), 12000, 24000) / full;
        check(std::fabs(r40 / CHIP_VOL[12] - 1) < 0.01, "an operator at level 40 plays the 4-bit step nearest (12: " + std::to_string(r40) + ", not 0.40)");
    }
    // ---------------------------------------------------------------- the stepped triangle and wave RAM
    {
        const auto x = render(song(patch(osc(1, ",\"fixed\":1,\"hz\":375"), "{\"voice\":[2]}")), 60, 48000);
        int jumps = 0; // (the track's way out lets a little of the average go: a step is a jump between flats)
        for (size_t i = 40001; i <= 40128; ++i) jumps += std::fabs(x[i] - x[i - 1]) > 0.01f ? 1 : 0;
        check(jumps == 30, "TRIANGLE: 4-bit steps, 32 a cycle (15 down to 0, 0 up to 15: " + std::to_string(jumps) + " steps)");
        // wave RAM: a square drawn in 32 steps of 4 bits
        std::string sq = "[";
        for (int i = 0; i < 32; ++i) sq += std::string(i ? "," : "") + (i < 8 ? "15" : "0");
        sq += "]";
        const auto w = render(song(patch(osc(0, ",\"fixed\":1,\"hz\":375"), "{\"voice\":[3],\"wram\":[" + sq + "]}")), 60, 48000);
        int hiN = 0;
        float lo = 1e9f, hi = -1e9f;
        for (size_t i = 40000; i < 40128; ++i) { lo = std::min(lo, w[i]); hi = std::max(hi, w[i]); }
        for (size_t i = 40000; i < 40128; ++i) hiN += w[i] > (lo + hi) / 2 ? 1 : 0;
        check(std::abs(hiN - 32) <= 1, "WAVE: 32 steps of RAM, a quarter drawn high is a quarter of the cycle (" + std::to_string(hiN) + " of 128 samples)");
    }
    // ---------------------------------------------------------------- noise: the short loop a tone, the long one not
    {
        auto lagCorr = [&](int mode) {
            const auto x = render(song(patch(osc(6, ",\"fixed\":1,\"hz\":375"), "{\"voice\":[4],\"noise\":{\"v\":[" + std::to_string(mode) + "]}}")), 60, 48000);
            return corr(&x[30000], &x[30000 + 128], 4096);
        };
        const double cs = lagCorr(2), cl = lagCorr(1);
        check(cs > 0.95, "NOISE short: 93 steps a loop, the note's period (lag-one-cycle correlation " + std::to_string(cs) + ")");
        check(std::fabs(cl) < 0.2, "NOISE long: 15 bits, no period at the note (" + std::to_string(cl) + ")");
        // noise then tone on a PULSE voice, by tick: a chip drum's first ticks
        const auto d = render(song(patch(osc(3, ",\"fixed\":1,\"hz\":375,\"pw\":50"), "{\"voice\":[1],\"noise\":{\"v\":[1,1,0]}}")), 60, 4800);
        const double nC = corr(&d[100], &d[100 + 128], 512), tC = corr(&d[2200], &d[2200 + 128], 512);
        check(nC < 0.5 && tC > 0.99, "NOISE macro 1 1 0 on a PULSE: two ticks of noise, then the tone (" + std::to_string(nC) + ", " + std::to_string(tC) + ")");
    }
    // ---------------------------------------------------------------- the buzzer: its period from the note, or a ratio
    {
        auto buzzF = [&](const std::string& more, int note) {
            const auto x = render(song(patch(osc(2), "{\"voice\":[5]" + more + "}")), note, 48000);
            return freqOf(x, 10000, 40000);
        };
        const double f1 = buzzF(",\"buzz\":0", 57), fh = buzzF(",\"buzz\":0,\"ratio\":0.5", 57), ft = buzzF(",\"buzz\":2", 57);
        check(std::fabs(f1 / 220 - 1) < 0.005, "BUZZ saw down: its period the note's (" + std::to_string(f1) + " Hz at A3)");
        check(std::fabs(fh / 110 - 1) < 0.005, "BUZZ at a ratio of 1/2: an octave under (" + std::to_string(fh) + " Hz)");
        check(std::fabs(ft / 110 - 1) < 0.005, "BUZZ triangle: down then up, two ramps a period (" + std::to_string(ft) + " Hz)");
        const double fq = buzzF(",\"buzz\":0,\"clock\":2", 93);
        const double want = chipQuantHz(440 * std::pow(2.0, 24 / 12.0), CK_BUZZER, CV_BUZZ, true);
        check(std::fabs(fq / want - 1) < 0.003 && std::fabs(want / 1760 - 1) > 0.003, "BUZZ on the 16-bit envelope register at 2 MHz: " + std::to_string(fq) + " Hz for A6 (" + cents(fq, 1760) + ")");
        // its shape: one ramp of a fixed 375 Hz, 16 steps on the log table
        const auto x = render(song(patch(osc(2, ",\"fixed\":1,\"hz\":375"), "{\"voice\":[5],\"buzz\":0}")), 60, 48000);
        std::vector<double> model(128), got(128);
        for (int i = 0; i < 128; ++i) { model[size_t(i)] = CHIP_VOL[15 - i / 8]; got[size_t(i)] = x[size_t(40000 + i)]; }
        // the cycle starts where the envelope starts: find it as the largest rise
        size_t st = 0;
        float best = 0;
        for (size_t i = 1; i < 128; ++i) if (x[40000 + i] - x[40000 + i - 1] > best) { best = x[40000 + i] - x[40000 + i - 1]; st = i; }
        std::vector<float> cyc(x.begin() + long(40000 + st), x.begin() + long(40000 + st + 128));
        std::vector<float> mf(model.begin(), model.end());
        const double c = corr(cyc.data(), mf.data(), 128);
        check(c > 0.999, "BUZZ saw down: 16 steps down the log table, a cycle (correlation " + std::to_string(c) + ")");
        // the square at the note gating it (the chip's AND), the envelope at half the note: the envelope's period, not the square's
        const auto g = render(song(patch(osc(2, ",\"fixed\":1,\"hz\":375"), "{\"voice\":[5],\"buzz\":0,\"ratio\":0.5,\"sq\":100}")), 60, 48000);
        const double c256 = corr(&g[30000], &g[30256], 2048), c128 = corr(&g[30000], &g[30128], 2048);
        check(c256 > 0.99 && c128 < 0.95, "BUZZ gated by a square at the note, the envelope at half: its period two of the square's (" + std::to_string(c256) + ", " + std::to_string(c128) + ")");
    }
    // ---------------------------------------------------------------- the period register: the tuning goes out in the high notes
    {
        auto f = [&](int clock, int note) {
            const auto x = render(song(patch(osc(3, ",\"pw\":50"), "{\"voice\":[1],\"clock\":" + std::to_string(clock) + "}")), note, 48000);
            return freqOf(x, 10000, 46000);
        };
        const double c8 = 440 * std::pow(2.0, 39 / 12.0), a4 = f(CK_CONSOLE, 69), hi = f(CK_CONSOLE, 108), free8 = f(CK_FREE, 108);
        const double wantHi = chipQuantHz(c8, CK_CONSOLE, CV_PULSE);
        check(std::fabs(a4 / chipQuantHz(440, CK_CONSOLE, CV_PULSE) - 1) < 0.001, "11 bits at 1.79 MHz: A4 at " + std::to_string(a4) + " Hz (" + cents(a4, 440) + ")");
        check(std::fabs(hi / wantHi - 1) < 0.002 && 1200 * std::log2(hi / c8) < -15, "11 bits at 1.79 MHz: C8 at " + std::to_string(hi) + " Hz (" + cents(hi, c8) + ": out, as the chip)");
        check(std::fabs(free8 / c8 - 1) < 0.002, "FREE: C8 in tune (" + cents(free8, c8) + ")");
        const double lo = f(CK_CONSOLE, 21);
        check(std::fabs(lo / chipQuantHz(27.5, CK_CONSOLE, CV_PULSE) - 1) < 0.01, "11 bits: A0 is as low as the register goes (" + std::to_string(lo) + " Hz)");
    }
    // ---------------------------------------------------------------- the console's mixer
    {
        auto level = [&](const std::string& ops, int mix) {
            const auto x = render(song(patch(ops, "{\"voice\":[1,1],\"mix\":" + std::to_string(mix) + "}")), 60, 24000);
            return rms(x, 12000, 24000);
        };
        const std::string a = osc(3, ",\"fixed\":1,\"hz\":375,\"pw\":50");
        const double one = level(a, 1), two = level(a + "," + a, 1), lin1 = level(a, 0), lin2 = level(a + "," + a, 0);
        const double want = consoleMix(30, 0, 0) / consoleMix(15, 0, 0);
        check(std::fabs(two / one / want - 1) < 0.02, "CONSOLE: two pulses " + std::to_string(two / one) + " times one (the mixer's " + std::to_string(want) + "), not 2");
        check(std::fabs(lin2 / lin1 - 2) < 0.01, "LINEAR: two pulses twice one");
        check(std::fabs(one / lin1 - 1) < 0.05, "CONSOLE: one pulse as loud as in the linear mix (" + std::to_string(one / lin1) + ")");
    }
    // ---------------------------------------------------------------- 63.1 the CONSOLE bus: two tracks, one mixer
    {
        const std::string a = osc(3, ",\"fixed\":1,\"hz\":375,\"pw\":50");
        auto two = [&](bool bus, bool second, std::vector<float>* t0 = nullptr) {
            auto tr = [&](const char* name) {
                return std::string("{\"name\":\"") + name + "\",\"mode\":0,\"level\":100,\"pan\":0,\"human\":0,\"follow\":\"OFF\"" + (bus ? ",\"console\":1" : "") +
                       ",\"patch\":" + patch(a, "{\"voice\":[1],\"mix\":1}") + ",\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[]}]}";
            };
            const std::string s = "{\"v\":3,\"name\":\"T\",\"bpm\":125,\"swing\":50,\"key\":0,\"scale\":\"MINOR\",\"master\":80,"
                "\"mix\":{\"arbiter\":0,\"comp\":0,\"glue\":0,\"tape\":0,\"limiter\":0,\"monoBass\":0},\"machine\":{\"dac\":\"CLEAN\"},\"tracks\":[" + tr("A") + "," + tr("B") +
                "],\"scenes\":[{\"id\":\"s1\",\"pats\":[0,0]}],\"sections\":[{\"scene\":\"s1\",\"bars\":4}],\"fx\":[{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}]}";
            Studio st;
            st.prepare(SR, 256);
            st.setSong(s);
            std::vector<std::vector<float>> b(4, std::vector<float>(256));
            std::vector<float> L(256), R(256);
            float* o[2 * numTracks] = {};
            for (int c = 0; c < 4; ++c) o[c] = b[size_t(c)].data();
            st.engine().process(L.data(), R.data(), o, 256);
            st.engine().noteOn(0, 60, 127);
            if (second) st.engine().noteOn(1, 60, 127);
            std::vector<float> sum;
            for (int k = 0; k < 96; ++k) {
                st.engine().process(L.data(), R.data(), o, 256);
                for (int i = 0; i < 256; ++i) { sum.push_back(b[0][size_t(i)] + b[2][size_t(i)]); if (t0) t0->push_back(b[0][size_t(i)]); }
            }
            return rms(sum, 12000, 24000);
        };
        const double alone = two(false, false), apart = two(false, true), busOne = two(true, false);
        std::vector<float> a0;
        const double busTwo = two(true, true, &a0);
        const double want = consoleMix(30, 0, 0) / consoleMix(15, 0, 0);
        check(std::fabs(apart / alone - 2) < 0.01, "two tracks off the bus: twice one (" + std::to_string(apart / alone) + ")");
        check(std::fabs(busOne / alone - 1) < 0.05, "one track on the bus: as loud as its own mixer (" + std::to_string(busOne / alone) + ")");
        check(std::fabs(busTwo / busOne / want - 1) < 0.02, "two tracks on the CONSOLE bus: " + std::to_string(busTwo / busOne) + " times one, as one sound's mixer squeezes two pulses (" + std::to_string(want) + ")");
        check(std::fabs(rms(a0, 12000, 24000) / busTwo - 0.5) < 0.01, "each track its share of the mixer's output, on its own strip");
    }
    // ---------------------------------------------------------------- 63.2 the noise on its chip's period table
    {
        auto period = [&](int clock, double lo, double hi) { // (the short loop's: the lag it repeats at)
            const auto x = render(song(patch(osc(3, ",\"fixed\":1,\"hz\":10"), "{\"voice\":[4],\"noise\":{\"v\":[2]},\"clock\":" + std::to_string(clock) + "}")), 60, 48000);
            int best = 0;
            double bc = -2;
            for (int lag = int(lo); lag <= int(hi); ++lag) { const double c = corr(&x[8000], &x[size_t(8000 + lag)], 16384); if (c > bc) { bc = c; best = lag; } }
            return best;
        };
        const double qf = chipQuantHz(10, CK_CONSOLE, CV_NOISE);
        const double rate = chipNoiseHz(qf * 93, CK_CONSOLE), want = 93 * SR / rate, free = 93 * SR / (qf * 93);
        const int got = period(CK_CONSOLE, want * 0.8, want * 1.2);
        check(std::fabs(got / want - 1) < 0.01 && std::fabs(want / free - 1) > 0.03,
              "SHORT noise at 11 bits: its LFSR at " + std::to_string(rate) + " Hz, a period of the table's (" + std::to_string(got) + " samples; the pitch's would be " + std::to_string(free) + ")");
    }
    // ---------------------------------------------------------------- 63.3 the stepped triangle band-limited
    {
        auto alias = [&](bool blep) { // (what is not the note's harmonics, against all of it)
            const double f0 = 1234.5;
            const auto x = render(song(patch(osc(3, ",\"fixed\":1,\"hz\":1234.5"), std::string("{\"voice\":[2]") + (blep ? ",\"blep\":1" : "") + "}")), 60, 48000 + 24000);
            const size_t a = 24000, N = 48000;
            std::vector<double> r(N);
            double mean = 0;
            for (size_t i = 0; i < N; ++i) mean += x[a + i];
            mean /= double(N);
            for (size_t i = 0; i < N; ++i) r[i] = x[a + i] - mean;
            double tot = 0;
            for (double v : r) tot += v * v;
            for (int k = 1; k * f0 < SR / 2; ++k) {
                double c = 0, s = 0;
                const double w = 2 * M_PI * k * f0 / SR;
                for (size_t i = 0; i < N; ++i) { c += r[i] * std::cos(w * double(i)); s += r[i] * std::sin(w * double(i)); }
                c *= 2.0 / double(N); s *= 2.0 / double(N);
                for (size_t i = 0; i < N; ++i) r[i] -= c * std::cos(w * double(i)) + s * std::sin(w * double(i));
            }
            double res = 0;
            for (double v : r) res += v * v;
            return 10 * std::log10(res / tot);
        };
        const double off = alias(false), on = alias(true);
        check(on < off - 10, "TRIANGLE, BLEP: the alias " + std::to_string(on) + " dB of it, not " + std::to_string(off) + " dB");
        const auto a = render(song(patch(osc(3), "{\"voice\":[2]}")), 60, 9600), b = render(song(patch(osc(3), "{\"voice\":[2],\"blep\":0}")), 60, 9600);
        check(hashOf(a) == hashOf(b), "BLEP off (the default): the steps as the chip made them, sample for sample");
    }
    // ---------------------------------------------------------------- a patch without a chip: untouched
    {
        const auto a = render(song(patch(osc(3), "")), 60, 9600), b = render(song(patch(osc(3), "null")), 60, 9600);
        check(hashOf(a) == hashOf(b), "chip: null plays as no chip at all");
    }
    std::printf("%s\n", failures ? "FAILED" : "all passed");
    return failures ? 1 : 0;
}
