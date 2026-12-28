// The effects pack (docs/STELLATE88.md 37): each program's core behaviour, the sends' programs as inserts, the pack's
// send programs, determinism and the SIMD voices, SMART MIX's estimates against what each does, and the cost.
//   HARMONIZER shifts by its interval (a fifth, an octave down), its HARMONY follows the key, the scale and the chord
//   VOCODER: its bands' energy follows the modulator, the output gates with it
//   SPRING: an impulse rings on and dies; its echoes are chirps (the lows late)
//   ROTARY: SLOW to FAST ramps, the horn quicker than the drum; BRAKE stops them
//   WAH: the pedal moves the sound; ENV UP opens with the level
//   TREMOLO: its depth, its synced period; VIBRATO moves the pitch
//   EXCITER adds harmonics over FREQ; FORMANT's vowels differ; DE-ESSER takes the 6..9 kHz down and leaves the rest
//   RING MOD: the sum and the difference, not the note; SPACE: the mono sum untouched
//   TAPE: STOP decelerates to nothing, and starts again; RESONATOR rings at the key; LO-FI: the telephone's band
//   a send's program as an insert: dry until provisioned, MIX 0 is the track, a HALL rings on
#include "../src/stellate88/Studio.h"
#include "../src/stellate88/Insert.h"
#include "../src/stellate88/FxPack.h"
#include "../src/stellate88/SmartMix.h"
#include "../src/stellate88/Dests.h"
#include <algorithm>
#include <chrono>
#include <cmath>
#include <complex>
#include <cstdio>
#include <cstring>
#include <fstream>
#include <functional>
#include <memory>
#include <sstream>
#include <string>
#include <vector>

using namespace s88;

namespace {
int failures = 0;
void check(bool ok, const std::string& what) { std::printf("%s %s\n", ok ? "ok  " : "FAIL", what.c_str()); if (!ok) ++failures; }
constexpr double SR = 48000;
constexpr int BLOCK = 256;
std::string f2(double x) { char b[32]; std::snprintf(b, sizeof b, "%.2f", x); return b; }
std::string readFile(const std::string& p) { std::ifstream f(p, std::ios::binary); std::stringstream s; s << f.rdbuf(); return s.str(); }
Json parsed(const std::string& s) { bool ok = false; Json j = Json::parse(s, &ok); if (!ok) std::printf("bad json: %.300s\n", s.c_str()); return j; }

struct Stereo { std::vector<float> L, R; };
double energy(const std::vector<float>& x, size_t a, size_t b) { double s = 0; for (size_t i = a; i < std::min(b, x.size()); ++i) s += double(x[i]) * x[i]; return s; }
double db(double e) { return 10 * std::log10(e + 1e-30); }
double rmsDb(const Stereo& s, size_t a, size_t b) { return db((energy(s.L, a, b) + energy(s.R, a, b)) / (2.0 * double(std::max<size_t>(1, std::min(b, s.L.size()) - a)))); }
std::vector<double> spectrum(const std::vector<float>& x, size_t a, size_t N) {
    std::vector<std::complex<double>> v(N);
    for (size_t i = 0; i < N; ++i) v[i] = (a + i < x.size() ? x[a + i] : 0.f) * (0.5 - 0.5 * std::cos(2 * M_PI * double(i) / double(N)));
    for (size_t i = 1, j = 0; i < N; ++i) { size_t bit = N >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) std::swap(v[i], v[j]); }
    for (size_t len = 2; len <= N; len <<= 1) {
        const std::complex<double> w = std::polar(1.0, -2 * M_PI / double(len));
        for (size_t i = 0; i < N; i += len) { std::complex<double> u(1); for (size_t k = 0; k < len / 2; ++k) { const auto t = v[i + k + len / 2] * u; v[i + k + len / 2] = v[i + k] - t; v[i + k] += t; u *= w; } }
    }
    std::vector<double> p(N / 2);
    for (size_t i = 0; i < N / 2; ++i) p[i] = std::norm(v[i]);
    return p;
}
double peakHz(const std::vector<double>& p, size_t N, double lo = 20, double hi = 20000) {
    size_t best = 1;
    for (size_t i = 1; i + 1 < p.size(); ++i) { const double hz = double(i) * SR / double(N); if (hz < lo || hz > hi) continue; if (p[i] > p[best] || best == 1) best = i; }
    // (a parabola through the peak and its neighbours)
    const double a = std::log(p[best - 1] + 1e-30), b = std::log(p[best] + 1e-30), c = std::log(p[best + 1] + 1e-30), d = 0.5 * (a - c) / (a - 2 * b + c);
    return (double(best) + d) * SR / double(N);
}
double bandPower(const std::vector<double>& p, size_t N, double lo, double hi) { double s = 0; for (size_t i = 1; i < p.size(); ++i) { const double hz = double(i) * SR / double(N); if (hz >= lo && hz < hi) s += p[i]; } return s; }
// the pitch heard round f: the power's centre within a semitone and a half either side (a shifter's crossfades put
// sidebands either side of it)
double pitchNear(const std::vector<double>& p, size_t N, double f) { double a = 0, b = 0; for (size_t i = 1; i < p.size(); ++i) { const double hz = double(i) * SR / double(N); if (hz < f * 0.917 || hz > f * 1.09) continue; a += p[i] * hz; b += p[i]; } return a / (b + 1e-30); }
double centroid(const std::vector<double>& p, size_t N) { double a = 0, b = 0; for (size_t i = 1; i < p.size(); ++i) { a += p[i] * double(i) * SR / double(N); b += p[i]; } return a / (b + 1e-30); }

Stereo tone(double secs, double hz, double amp) {
    Stereo s { std::vector<float>(size_t(secs * SR)), {} };
    for (size_t i = 0; i < s.L.size(); ++i) s.L[i] = float(amp * std::sin(2 * M_PI * hz * double(i) / SR));
    s.R = s.L;
    return s;
}
Stereo noise(double secs, double amp, uint32_t seed = 9) {
    Stereo s { std::vector<float>(size_t(secs * SR)), {} };
    uint32_t r = seed;
    for (auto& x : s.L) { r = r * 1664525u + 1013904223u; x = (float(r >> 8) / float(1 << 24) * 2 - 1) * float(amp * std::sqrt(3.0)); }
    s.R = s.L;
    return s;
}
// a saw chord (mono), as the fxchain test's: three saws
Stereo chord(double secs, double amp) {
    Stereo s { std::vector<float>(size_t(secs * SR)), {} };
    const double f[3] = { 196, 246.94, 293.66 };
    for (size_t i = 0; i < s.L.size(); ++i) {
        const double t = double(i) / SR;
        double v = 0;
        for (double hz : f) for (int h = 1; h <= 20 && hz * h < 20000; ++h) v += std::sin(2 * M_PI * hz * h * t) / h;
        s.L[i] = float(v * amp / 3);
    }
    s.R = s.L;
    return s;
}

// an insert alone; the context per block from `ctxOf` (the block's first sample), its key from `side`
struct Run {
    InsertProc ip;
    Clock clk;
    explicit Run(double bpm = 120) { ip.prepare(SR); clk.sr = SR; clk.bpm = bpm; clk.inc16 = bpm / 60 * 4 / SR; clk.running = true; }
    Stereo go(const InsertSlot& s, const Stereo& in, const std::function<void(FxCtx&, size_t)>& ctxOf = nullptr, const std::vector<float>* side = nullptr,
              const std::function<void(InsertSlot&, size_t)>& move = nullptr) {
        Stereo o = in;
        InsertSlot cur = s;
        for (size_t i = 0; i < in.L.size(); i += BLOCK) {
            const int n = int(std::min<size_t>(BLOCK, in.L.size() - i));
            FxCtx c;
            c.pos16 = clk.pos16; c.inc16 = clk.inc16; c.bpm = clk.bpm; c.running = true;
            if (ctxOf) ctxOf(c, i);
            if (side) c.side = side->data() + i;
            if (move) move(cur, i);
            ip.process(cur, &o.L[i], &o.R[i], n, clk, 7, &c);
            clk.pos16 += clk.inc16 * n;
        }
        return o;
    }
};
InsertSlot slot(int type, std::initializer_list<float> p, float mix = 100) { InsertSlot s; s.type = type; s.mix = mix; int q = 0; for (float v : p) s.p[q++] = v; return s; }
Stereo through(int type, std::initializer_list<float> p, const Stereo& in, float mix = 100) { Run r; return r.go(slot(type, p, mix), in); }

// ---------------------------------------------------------------- the engine
struct Rig {
    std::unique_ptr<Studio> st;
    std::vector<float> L = std::vector<float>(BLOCK), R = std::vector<float>(BLOCK);
    Rig() { fresh(); }
    void fresh() { st = std::make_unique<Studio>(); st->prepare(SR, BLOCK); }
    Engine& e() { return st->engine(); }
    Stereo render(const Json& song, double secs, bool simd = true) {
        fresh();
        st->setSong(song);
        e().setSimd(simd);
        Stereo o;
        e().process(L.data(), R.data(), nullptr, BLOCK);
        st->setTransport(1, 0, 0, -1);
        st->command({ Command::Play });
        for (int b = 0; b < int(secs * SR / BLOCK); ++b) {
            e().process(L.data(), R.data(), nullptr, BLOCK);
            o.L.insert(o.L.end(), L.begin(), L.end());
            o.R.insert(o.R.end(), R.begin(), R.end());
        }
        return o;
    }
};
uint64_t hashOf(const Stereo& s) {
    uint64_t h = 1469598103934665603ull;
    for (size_t i = 0; i < s.L.size(); ++i) for (float x : { s.L[i], s.R[i] }) { uint32_t u; std::memcpy(&u, &x, 4); h = (h ^ u) * 1099511628211ull; }
    return h;
}
const char* SAW = "{\"name\":\"SAW\",\"algo\":11,\"filter\":0,\"level\":90,\"ops\":[{\"type\":\"OSC\",\"wave\":2,\"level\":100,\"env\":{\"a\":0,\"d\":100,\"s\":100,\"r\":120}}]}";
std::string track(const std::string& name, const std::string& inserts, int base, bool silent = false) {
    std::string notes;
    for (int s = 0; s < 16 && !silent; s += 4) notes += std::string(notes.empty() ? "" : ",") + "{\"s\":" + std::to_string(s) + ",\"n\":" + std::to_string(base + s) + ",\"l\":3,\"v\":100}";
    return "{\"name\":\"" + name + "\",\"mode\":0,\"level\":80,\"pan\":0,\"follow\":\"OFF\",\"sends\":[20,20,20],\"patch\":" + SAW + ",\"inserts\":" + inserts +
           ",\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[" + notes + "]}]}";
}
Json song(const std::vector<std::string>& tracks, const std::string& fx) {
    std::string t, pats;
    for (size_t i = 0; i < tracks.size(); ++i) { t += (i ? "," : "") + tracks[i]; pats += (i ? ",0" : "0"); }
    return parsed("{\"v\":3,\"name\":\"P\",\"bpm\":120,\"key\":9,\"scale\":\"MINOR\",\"master\":80,\"seed\":1,\"tracks\":[" + t + "],"
                  "\"scenes\":[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[" + pats + "],\"chords\":\"i VI III VII\"}],\"sections\":[{\"scene\":\"s1\",\"bars\":8}],"
                  "\"fx\":" + fx + ",\"machine\":{\"dac\":\"CLEAN\",\"dsp\":\"C\"}}");
}
} // namespace

int main() {
    const size_t N = 8192;
    // ================================================================ HARMONIZER
    {
        const Stereo in = tone(1.5, 440, 0.25);
        const Stereo up5 = through(INS_HARMONIZER, { 12 + 7, 0, 0, 0 }, in), down8 = through(INS_HARMONIZER, { 0, 0, 0, 0 }, in);
        const double f5 = pitchNear(spectrum(up5.R, size_t(0.5 * SR), 32768), 32768, 659.26), f8 = pitchNear(spectrum(down8.R, size_t(0.5 * SR), 32768), 32768, 220);
        check(std::fabs(1200 * std::log2(f5 / 440) - 700) < 8, "HARMONIZER SHIFT +7: 440 Hz comes out at " + f2(f5) + " Hz (659.26)");
        check(std::fabs(1200 * std::log2(f8 / 440) + 1200) < 12, "HARMONIZER SHIFT -12: an octave down, " + f2(f8) + " Hz (220)");
        // the wanted shift is most of what comes out (the windows' crossfades leave a little of the rest)
        const auto sp = spectrum(up5.R, size_t(0.5 * SR), N);
        const double share = bandPower(sp, N, 640, 680) / (bandPower(sp, N, 50, 20000) + 1e-30);
        check(share > 0.85, "HARMONIZER: " + f2(share * 100) + "% of what comes out is the fifth");
        // HARMONY: a diatonic interval in the key and scale, the chord track's tones first
        const uint16_t cmaj = pack::scaleMask(scaleSteps("MAJOR")), amin = pack::scaleMask(scaleSteps("MINOR"));
        check(pack::harmonyShift(64, 4, 0, cmaj, 0) == 3 && pack::harmonyShift(60, 4, 0, cmaj, 0) == 4 && pack::harmonyShift(62, 3, 0, cmaj, 0) == 3,
              "HARMONY a third up in C major: E > G (3), C > E (4), D > F (3)");
        check(pack::harmonyShift(69, 7, 9, amin, 0) == 7 && pack::harmonyShift(71, 7, 9, amin, 0) == 6 && pack::harmonyShift(64, -12, 9, amin, 0) == -12,
              "HARMONY a fifth up in A minor: A > E (7), B > F (6, the scale's); an octave down stays one");
        // over a G chord (G B D) in C major: a third above C is E, off the chord, a semitone under F... it goes to D? (E is a
        // semitone from neither: kept); a third above A is C, a semitone from B: moved onto it
        const uint16_t g = uint16_t((1 << 7) | (1 << 11) | (1 << 2));
        check(pack::harmonyShift(60, 4, 0, cmaj, g) == 4 && pack::harmonyShift(69, 4, 0, cmaj, g) == 2,
              "HARMONY on the chord track: C+E over G kept (E is a tone from it), A+C over G becomes A+B (onto the chord)");
        // through the insert: the track's note leads
        Run r;
        const Stereo e5 = r.go(slot(INS_HARMONIZER, { 12 + 4, 1, 0, 0 }), tone(1.2, 329.63, 0.25), [&](FxCtx& c, size_t) { c.note = 64; c.keyPc = 0; c.scale = cmaj; });
        const double fe = pitchNear(spectrum(e5.R, size_t(0.3 * SR), 32768), 32768, 392);
        check(std::fabs(1200 * std::log2(fe / 392) ) < 10 && std::fabs(r.ip.harmonizer().shiftNow() - 3) < 0.05,
              "HARMONIZER HARMONY on E in C major: a third up is G (" + f2(fe) + " Hz, shift " + f2(r.ip.harmonizer().shiftNow()) + ")");
        // DETUNE: two voices either side, apart
        const Stereo dt = through(INS_HARMONIZER, { 12, 2, 50, 100 }, tone(1.2, 440, 0.25));
        const double fl = peakHz(spectrum(dt.L, size_t(0.5 * SR), 32768), 32768, 400, 480), fr = peakHz(spectrum(dt.R, size_t(0.5 * SR), 32768), 32768, 400, 480);
        check(fl > 440.5 && fr < 439.5, "HARMONIZER DETUNE: the left " + f2(fl) + " Hz, the right " + f2(fr) + " Hz");
    }
    // ================================================================ VOCODER
    {
        // the carrier: noise on the track; the modulator: a 1 kHz tone, then a 4 kHz one, then nothing
        const Stereo car = noise(1.5, 0.1);
        std::vector<float> side(car.L.size());
        for (size_t i = 0; i < side.size(); ++i) { const double t = double(i) / SR; side[i] = t < 0.5 ? float(0.1 * std::sin(2 * M_PI * 1000 * t)) : t < 1.0 ? float(0.1 * std::sin(2 * M_PI * 4000 * t)) : 0.f; }
        Run r;
        float envAt1[Vocoder::BANDS] = {}, envAt2[Vocoder::BANDS] = {};
        Stereo o = car;
        InsertSlot s = slot(INS_VOCODER, { 30, 0, 0, 50 });
        for (size_t i = 0; i < car.L.size(); i += BLOCK) {
            FxCtx c; c.side = side.data() + i; c.inc16 = r.clk.inc16;
            r.ip.process(s, &o.L[i], &o.R[i], int(std::min<size_t>(BLOCK, o.L.size() - i)), r.clk, 7, &c);
            if (i + BLOCK == size_t(0.45 * SR) / BLOCK * BLOCK) for (int k = 0; k < Vocoder::BANDS; ++k) envAt1[k] = r.ip.vocoder().bandEnv(k);
            if (i + BLOCK == size_t(0.95 * SR) / BLOCK * BLOCK) for (int k = 0; k < Vocoder::BANDS; ++k) envAt2[k] = r.ip.vocoder().bandEnv(k);
        }
        auto near = [](double hz) { int b = 0; for (int k = 0; k < Vocoder::BANDS; ++k) if (std::fabs(std::log(Vocoder::bandHz(k) / hz)) < std::fabs(std::log(Vocoder::bandHz(b) / hz))) b = k; return b; };
        const int b1 = near(1000), b4 = near(4000);
        check(envAt1[b1] > 10 * envAt1[b4] && envAt2[b4] > 10 * envAt2[b1],
              "VOCODER: the bands follow the modulator (1 kHz: its band " + f2(db(envAt1[b1] * envAt1[b1] / (envAt1[b4] * envAt1[b4] + 1e-30))) + " dB over the 4 kHz band; then the other way)");
        const auto s1 = spectrum(o.L, size_t(0.2 * SR), N), s2 = spectrum(o.L, size_t(0.7 * SR), N);
        check(bandPower(s1, N, 800, 1250) > 10 * bandPower(s1, N, 3200, 5000) && bandPower(s2, N, 3200, 5000) > 10 * bandPower(s2, N, 800, 1250),
              "VOCODER: the noise carrier comes out where the modulator is");
        const double on = rmsDb(o, size_t(0.1 * SR), size_t(0.5 * SR)), off = rmsDb(o, size_t(1.2 * SR), size_t(1.5 * SR));
        check(on - off > 40, "VOCODER: silent when the modulator is (" + f2(on - off) + " dB down)");
    }
    // ================================================================ RESONATOR, LO-FI
    {
        const Stereo nz = noise(1.5, 0.1);
        Run r;
        const Stereo o = r.go(slot(INS_RESONATOR, { 0, 0, 90, 20 }), nz, [](FxCtx& c, size_t) { c.keyPc = 9; });
        const auto sp = spectrum(o.L, size_t(0.5 * SR), 16384);
        auto dens = [](const std::vector<double>& p, double a, double b) { return bandPower(p, 16384, a, b) / (b - a); };
        check(dens(sp, 108, 112) > 4 * dens(sp, 118, 160), "RESONATOR KEY (A): rings at 110 Hz (" + f2(db(dens(sp, 108, 112) / dens(sp, 118, 160))) + " dB over between)");
        Run rc;
        const Stereo oc = rc.go(slot(INS_RESONATOR, { 2, 0, 90, 20 }), nz, [](FxCtx& c, size_t) { c.chordRoot = 0; c.chord = (1 << 0) | (1 << 4) | (1 << 7); });
        const auto sc = spectrum(oc.L, size_t(0.5 * SR), 16384);
        check(dens(sc, 129, 133) > 4 * dens(sc, 138, 158) && dens(sc, 163, 167) > 4 * dens(sc, 138, 158),
              "RESONATOR CHORD (C E G): rings at C3 and E3");
    }
    std::printf("%s\n", failures ? "FX PACK TEST FAILED" : "FX PACK TEST PASSED");
    return failures ? 1 : 0;
}
