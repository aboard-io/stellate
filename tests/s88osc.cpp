// Section 31 (docs/STELLATE88.md): the oscillator library, the noises, SUB, ADDITIVE and SUPERSAW; the mod matrix's
// units, PITCH MOD, VIA and LFO DEPTH; the LFO's new divisions, DRAWN steps and GLIDE S&H.
//   every new wave sounds, plays the same twice and the same in the SIMD lanes as in the scalar voice (bit for bit)
//   the library's waves, SUPERSAW and ADDITIVE do not fold over on the high keys (nothing between the harmonics)
//   a noise is seeded per voice: two notes differ, the song plays the same twice
//   an older song's LFO sync is the same division; SUB, PITCH MOD 100, VIA and DEPTH at rest change nothing they should not
#include "../src/stellate88/Dests.h"
#include "../src/stellate88/OscLib.h"
#include "../src/stellate88/Studio.h"
#include <cmath>
#include <complex>
#include <cstdio>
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
std::string lj, lw, tj, tw;
std::string readFile(const std::string& p) { std::ifstream f(p, std::ios::binary); std::stringstream s; s << f.rdbuf(); return s.str(); }

// a song of one POLY track: its patch's operators, LFOs and routes as given, notes [s, n, l] in sixteenths
std::string song(const std::string& ops, const std::string& notes, const std::string& lfo = "", const std::string& mod = "[]", const std::string& extra = "") {
    const std::string lf = lfo.empty() ? "[{\"shape\":0,\"rate\":70},{\"shape\":7,\"rate\":30}]" : lfo;
    return "{\"v\":3,\"name\":\"O\",\"bpm\":120,\"key\":0,\"scale\":\"MINOR\",\"master\":80,\"machine\":{\"dac\":\"CLEAN\"},\"tracks\":[{\"name\":\"A\",\"mode\":0,\"level\":80,\"pan\":0,"
           "\"sends\":[0,0,0],\"follow\":\"OFF\",\"patch\":{\"name\":\"P\"" + extra + ",\"algo\":11,\"filter\":0,\"level\":90,\"slop\":0,\"ops\":[" + ops + "],\"lfo\":" + lf +
           ",\"mod\":" + mod + "},\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[" + notes + "]}]}],\"scenes\":[{\"id\":\"s1\",\"pats\":[0]}],"
           "\"sections\":[{\"scene\":\"s1\",\"bars\":4}],\"fx\":[{\"type\":\"HALL\",\"ret\":0},{\"type\":\"ECHO\",\"ret\":0},{\"type\":\"ENSEMBLE\",\"ret\":0}]}";
}
std::string osc(int wave, const std::string& more = "") {
    return "{\"type\":\"OSC\",\"wave\":" + std::to_string(wave) + ",\"level\":70,\"env\":{\"a\":2,\"d\":400,\"s\":90,\"r\":100}" + more + "}";
}
const char* const OFF3 = ",{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}";
const char* const CHORD = "{\"s\":0,\"n\":48,\"l\":8,\"v\":100},{\"s\":0,\"n\":55,\"l\":8,\"v\":90},{\"s\":0,\"n\":60,\"l\":8,\"v\":110},{\"s\":0,\"n\":64,\"l\":8,\"v\":80},"
                          "{\"s\":8,\"n\":72,\"l\":8,\"v\":100},{\"s\":8,\"n\":79,\"l\":8,\"v\":100}";

std::vector<float> render(const std::string& s, double secs = 1.2, bool simd = true, float wheel = 0) {
    Studio st;
    st.prepare(SR, 256);
    st.loadLibrary(lj, reinterpret_cast<const uint8_t*>(lw.data()), lw.size());
    st.loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
    st.setSong(s);
    st.engine().setSimd(simd);
    if (wheel > 0) { Command c { Command::SetModWheel }; c.x = wheel; st.command(c); }
    st.command({ Command::Play });
    std::vector<float> L(256), R(256), out;
    for (int b = 0; b < int(secs * SR / 256); ++b) { st.engine().process(L.data(), R.data(), nullptr, 256); st.idle(); out.insert(out.end(), L.begin(), L.end()); }
    return out;
}
double diff(const std::vector<float>& a, const std::vector<float>& b) {
    double m = 0;
    for (size_t i = 0; i < a.size() && i < b.size(); ++i) m = std::max(m, double(std::fabs(a[i] - b[i])));
    return m;
}
double peak(const std::vector<float>& a) { double m = 0; for (float x : a) { if (!std::isfinite(x)) return 1e9; m = std::max(m, double(std::fabs(x))); } return m; }

void fft(std::vector<std::complex<double>>& a) {
    const size_t n = a.size();
    for (size_t i = 1, j = 0; i < n; ++i) { size_t bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) std::swap(a[i], a[j]); }
    for (size_t len = 2; len <= n; len <<= 1) {
        const double ang = -2 * 3.14159265358979323846 / double(len);
        const std::complex<double> wl(std::cos(ang), std::sin(ang));
        for (size_t i = 0; i < n; i += len) { std::complex<double> w(1); for (size_t j = 0; j < len / 2; ++j) { const auto u = a[i + j], v = a[i + j + len / 2] * w; a[i + j] = u + v; a[i + j + len / 2] = u - v; w *= wl; } }
    }
}
// the power between the harmonics of f0 (farther than `away` Hz from every one), against the whole, in dB
double offHarmonic(const std::vector<float>& x, size_t from, double f0, double away) {
    const size_t N = 32768;
    std::vector<std::complex<double>> a(N);
    for (size_t i = 0; i < N; ++i) { const double w = 0.5 - 0.5 * std::cos(2 * 3.14159265358979323846 * double(i) / double(N - 1)); a[i] = double(x[from + i]) * w * w; }
    fft(a);
    double all = 0, off = 0;
    for (size_t b = 1; b < N / 2; ++b) {
        const double f = double(b) * SR / double(N), p = std::norm(a[b]), h = std::round(f / f0) * f0;
        all += p;
        if (std::fabs(f - h) > away && f > 40) off += p;
    }
    return 10 * std::log10(std::max(off, 1e-30) / std::max(all, 1e-30));
}
} // namespace

int main() {
    std::string ui = "ui";
    for (const char* d : { "ui", "../ui", "../../ui" }) if (std::ifstream(std::string(d) + "/tables.json")) { ui = d; break; }
    lj = readFile(ui + "/samples.json"); lw = readFile(ui + "/samples.wav"); tj = readFile(ui + "/tables.json"); tw = readFile(ui + "/tables.wav");

    // ---------------------------------------------------------------- every new wave: sounds, twice the same, SIMD = scalar
    {
        std::string bad, simdBad, twiceBad;
        for (int w = W_LIB0; w < W_COUNT; ++w) {
            const std::string more = ",\"pos\":70,\"dens\":60,\"sub\":" + std::string(w % 3 == 0 && !isNoiseWave(w) ? "40" : "0") +
                                     (w == W_ADDITIVE ? ",\"partials\":[100,50,0,30,0,20,0,10,0,5,0,4,0,3,0,2]" : "");
            const std::string s = song(osc(w, more) + "," + osc(2, ",\"level\":30") + ",{\"type\":\"OFF\"},{\"type\":\"OFF\"}", CHORD);
            const auto a = render(s), b = render(s), c = render(s, 1.2, false);
            const double pk = peak(a);
            if (!(pk > 0.01 && pk < 4)) bad += " " + std::to_string(w) + "(" + std::to_string(pk) + ")";
            if (diff(a, b) != 0) twiceBad += " " + std::to_string(w);
            if (diff(a, c) != 0) simdBad += " " + std::to_string(w) + "(" + std::to_string(diff(a, c)) + ")";
        }
        if (!bad.empty()) std::printf("     silent or wild:%s\n", bad.c_str());
        if (!simdBad.empty()) std::printf("     SIMD differs:%s\n", simdBad.c_str());
        check(bad.empty(), "every library wave, SUPERSAW, ADDITIVE and noise kind sounds (in a chord, finite, not wild)");
        check(twiceBad.empty(), "every one plays the same twice (the noises seeded from the note, not a clock)");
        check(simdBad.empty(), "every one plays the same in the SIMD lanes as in the scalar voice, bit for bit");
    }
    // ---------------------------------------------------------------- no folding on the high keys
    {
        std::string worst;
        double worstDb = -200;
        bool ok = true;
        for (int w = W_LIB0; w <= W_ADDITIVE; ++w) {
            if (w == W_SUPERSAW) continue; // (seven saws apart on purpose: each a classic SAW's BLEP)
            for (int note : { 84, 96, 103 }) {
                const std::string more = ",\"pos\":100" + std::string(w == W_ADDITIVE ? ",\"partials\":[100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100]" : "");
                const std::string s = song(osc(w, more) + OFF3, "{\"s\":0,\"n\":" + std::to_string(note) + ",\"l\":16,\"v\":100}");
                const auto x = render(s, 1.4);
                const double f0 = 440 * std::pow(2.0, (note - 69) / 12.0) / (w == W_ORGAN ? 2 : 1); // (ORGAN: a cycle of its 16')
                const double db = offHarmonic(x, 9600, f0, 40);
                if (db > worstDb) { worstDb = db; worst = std::to_string(w) + " at " + std::to_string(note); }
                if (db > -60) { ok = false; std::printf("     wave %d at note %d: %.1f dB between the harmonics\n", w, note, db); }
            }
        }
        std::printf("     the worst: wave %s, %.1f dB between the harmonics\n", worst.c_str(), worstDb);
        check(ok, "the library and ADDITIVE keep under -60 dB between the harmonics up to G7 (nothing folds over)");
        // and the classic SAW for comparison (the four-sample BLEP)
        const auto x = render(song(osc(2) + OFF3, "{\"s\":0,\"n\":96,\"l\":16,\"v\":100}"), 1.4);
        std::printf("     (the classic SAW at C7: %.1f dB)\n", offHarmonic(x, 9600, 440 * std::pow(2.0, 27 / 12.0), 40));
    }
    // ---------------------------------------------------------------- the library's tables
    {
        OscLib& L = oscLib();
        bool ok = true;
        for (int w = W_LIB0; w <= W_LIB1; ++w) {
            if (L.count[w] < 1) ok = false;
            for (int i = 0; i < L.count[w]; ++i) { double m = 0; const float* f = L.frame0(w, i); for (int j = 0; j < OscLib::N0; ++j) m = std::max(m, double(std::fabs(f[j]))); if (!(m > 0.5 && m <= 1.0001)) ok = false; }
        }
        check(ok, "every library wave has its frames, each at full scale");
        check(OscLib::levelFor(440.0 / SR) == 4 && OscLib::levelFor(20.0 / SR) == 0, "a mip level keeps every harmonic under Nyquist (A4: 32 harmonics, 20 Hz: all 512)");
    }
    // ---------------------------------------------------------------- noises: per voice
    {
        bool ok = true;
        for (int w : { W_PINK, W_BROWN, W_VELVET, W_SHNOISE, W_DIGITAL }) {
            const auto x = render(song(osc(w) + OFF3, "{\"s\":0,\"n\":60,\"l\":3,\"v\":100},{\"s\":4,\"n\":60,\"l\":3,\"v\":100}"), 1.0);
            const size_t a = 2000, b = a + size_t(SR / 8); // the same moment of each note (a sixteenth apart at 120 BPM)
            double d = 0;
            for (size_t i = 0; i < 2000; ++i) d = std::max(d, double(std::fabs(x[a + i] - x[b + i])));
            if (d < 1e-3) ok = false;
        }
        check(ok, "a noise is seeded per voice: two notes of the same patch are different noise");
        // TONE darkens: the brightest tenth of the spectrum falls
        auto hi = [](const std::vector<float>& x) { double e = 0; for (size_t i = 1; i < x.size(); ++i) e += double(x[i] - x[i - 1]) * double(x[i] - x[i - 1]); return e; };
        const auto open = render(song(osc(W_PINK) + OFF3, "{\"s\":0,\"n\":60,\"l\":8,\"v\":100}"), 0.8), dark = render(song(osc(W_PINK, ",\"pos\":110") + OFF3, "{\"s\":0,\"n\":60,\"l\":8,\"v\":100}"), 0.8);
        check(hi(dark) < hi(open) * 0.3, "TONE darkens a noise");
    }
    // ---------------------------------------------------------------- the budget
    {
        Patch p;
        p.ops[0].type = OP_OSC; p.ops[0].wave = W_SUPERSAW; p.ops[0].unison = 2;
        p.ops[1].type = OP_OSC; p.ops[1].wave = W_ADDITIVE;
        p.ops[2].type = OP_OSC; p.ops[2].wave = W_PINK; p.ops[2].unison = 4;
        p.ops[3].type = OP_OSC; p.ops[3].wave = W_HALFSINE; p.ops[3].sub = 50;
        check(patchCost(p) == 3 * 2 + 2 + 1 + 1 + voiceCost(p), "SUPERSAW costs 3 slots a unison voice, ADDITIVE 2, a noise 1 whatever its unison, a library wave with SUB 1 (and the voice its filter)");
        { Patch q = p; q.filter = 6; q.drive = 10; q.bits = 8; q.rate = 1; q.crush = 5; q.age = 5; check(voiceCost(q) == 11 && patchCost(q) == 3 * 2 + 2 + 1 + 1 + 11, "the voice's own parts priced (section 22.10): ACID 6, drive, bits, rate, crush and age 1 each"); }
        { Patch q; q.filter = 2; check(patchCost(q) == 0, "a patch that sounds nothing costs nothing, its filter too"); }
    }
    // ---------------------------------------------------------------- LFO divisions: an older song's sync is its division
    {
        bool ok = true;
        for (int i = 0; i < 13; ++i) if (std::fabs(LFO_DIV_BEATS[lfoDivOfSync(i)] - SYNC_BEATS[i]) > 1e-12) ok = false;
        check(ok, "every older LFO sync (4 BARS .. 1/8 DOT) maps to the same length in the new divisions");
        const std::string m = "[{\"src\":2,\"dst\":\"CUTOFF\",\"amt\":40}]", f = ",\"filter\":1,\"cut\":60";
        const auto old = render(song(osc(2) + OFF3, CHORD, "[{\"shape\":1,\"rate\":50,\"sync\":3}]", m, f)), now = render(song(osc(2) + OFF3, CHORD, "[{\"shape\":1,\"rate\":50,\"div\":14}]", m, f));
        check(diff(old, now) == 0, "an older song's LFO at sync 3 (1 BAR) plays as div 14 (1 BAR), sample for sample");
        const auto three = render(song(osc(2) + OFF3, CHORD, "[{\"shape\":1,\"rate\":50,\"div\":16}]", m, f));
        check(diff(three, now) > 1e-3, "3 BARS is a division of its own");
    }
    // ---------------------------------------------------------------- DRAWN steps and GLIDE S&H
    {
        const std::string m = "[{\"src\":2,\"dst\":\"CUTOFF\",\"amt\":50}]", f = ",\"filter\":1,\"cut\":60";
        const auto table = render(song(osc(2) + OFF3, CHORD, "[{\"shape\":11,\"rate\":80}]", m, f));
        const auto drawn = render(song(osc(2) + OFF3, CHORD, "[{\"shape\":11,\"rate\":80,\"steps\":[100,-100,50,-50,0,0,100,100,-100,0,30,60,90,-30,-60,-90]}]", m, f));
        const auto glided = render(song(osc(2) + OFF3, CHORD, "[{\"shape\":11,\"rate\":80,\"glide\":60,\"steps\":[100,-100,50,-50,0,0,100,100,-100,0,30,60,90,-30,-60,-90]}]", m, f));
        check(diff(table, drawn) > 1e-3 && diff(drawn, glided) > 1e-3, "DRAWN plays the drawn steps (none drawn: the old curve); GLIDE glides between them");
        const auto sh = render(song(osc(2) + OFF3, CHORD, "[{\"shape\":6,\"rate\":80}]", m, f)), gsh0 = render(song(osc(2) + OFF3, CHORD, "[{\"shape\":12,\"rate\":80}]", m, f));
        const auto gsh = render(song(osc(2) + OFF3, CHORD, "[{\"shape\":12,\"rate\":80,\"glide\":50}]", m, f));
        check(diff(sh, gsh0) == 0 && diff(gsh, sh) > 1e-3, "GLIDE S&H without glide is SAMPLE & HOLD; with glide it slides into each step");
    }
    // ---------------------------------------------------------------- PITCH MOD, VIA, DEPTH, SUB
    {
        const std::string vib = "[{\"src\":2,\"dst\":\"PITCH\",\"amt\":4}]", lf = "[{\"shape\":0,\"rate\":95}]";
        const auto plain = render(song(osc(2) + OFF3, CHORD, lf, vib)), p100 = render(song(osc(2, ",\"pmod\":100") + OFF3, CHORD, lf, vib));
        const auto p0 = render(song(osc(2, ",\"pmod\":0") + OFF3, CHORD, lf, vib)), none = render(song(osc(2) + OFF3, CHORD, lf));
        check(diff(plain, p100) == 0, "PITCH MOD 100% is as before, sample for sample");
        check(diff(p0, none) < diff(plain, none) * 0.05, "PITCH MOD 0% keeps the operator still under a vibrato route");
        const auto via0 = render(song(osc(2) + OFF3, CHORD, lf, "[{\"src\":2,\"dst\":\"PITCH\",\"amt\":4,\"via\":7}]"));
        const auto viaW = render(song(osc(2) + OFF3, CHORD, lf, "[{\"src\":2,\"dst\":\"PITCH\",\"amt\":4,\"via\":7}]"), 1.2, true, 1.f);
        check(diff(via0, none) == 0, "a route via the MOD WHEEL does nothing with the wheel at rest");
        check(diff(viaW, plain) < 1e-6, "and with the wheel at the top it is the route itself");
        const auto d0 = render(song(osc(2) + OFF3, CHORD, "[{\"shape\":0,\"rate\":95,\"depth\":0}]", vib));
        check(diff(d0, none) == 0, "LFO DEPTH 0: the LFO moves nothing");
        const auto sub0 = render(song(osc(2, ",\"sub\":0") + OFF3, CHORD)), sub = render(song(osc(2, ",\"sub\":60") + OFF3, CHORD)), saw = render(song(osc(2) + OFF3, CHORD));
        check(diff(sub0, saw) == 0 && diff(sub, saw) > 1e-3, "SUB 0 is as before; SUB adds the octave under");
    }
    if (failures) { std::printf("SECTION 31 TEST FAILED (%d)\n", failures); return 1; }
    std::printf("section 31: all ok\n");
    return 0;
}
