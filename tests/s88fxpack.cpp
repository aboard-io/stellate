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
        ip.provision(s.type);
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
Stereo throughFx(int type, std::initializer_list<float> p, const Stereo& in, const FxCtx* ctx = nullptr) {
    FxSlotProc fx;
    fx.prepare(SR);
    FxSlot s;
    s.type = type;
    int q = 0;
    for (float v : p) s.p[q++] = v;
    Stereo o { std::vector<float>(in.L.size()), std::vector<float>(in.L.size()) };
    for (size_t i = 0; i < in.L.size(); i += BLOCK) {
        const int n = int(std::min<size_t>(BLOCK, in.L.size() - i));
        fx.set(s, 120);
        fx.setClock(double(i) / SR * 8, 8 / SR);
        fx.setCtx(ctx);
        fx.process(&in.L[i], &in.R[i], &o.L[i], &o.R[i], n);
    }
    return o;
}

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
        // as a send
        const Stereo sd = throughFx(FX_HARMONIZER, { 12 + 12, 0, 0, 0 }, in);
        check(std::fabs(1200 * std::log2(pitchNear(spectrum(sd.L, size_t(0.5 * SR), 32768), 32768, 880) / 880)) < 8, "HARMONIZER as a send: an octave up");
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
        r.ip.provision(s.type);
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
    // ================================================================ SPRING
    {
        Stereo imp { std::vector<float>(size_t(3 * SR)), {} };
        imp.L[100] = 1; imp.R = imp.L;
        const Stereo o = throughFx(FX_SPRING, { 1, 50, 60, 30 }, imp);
        const double e1 = rmsDb(o, size_t(0.05 * SR), size_t(0.3 * SR)), e2 = rmsDb(o, size_t(1.0 * SR), size_t(1.25 * SR)), e3 = rmsDb(o, size_t(2.6 * SR), size_t(2.9 * SR));
        check(e1 > e2 + 6 && e2 > e3 + 6 && e1 > -80, "SPRING: an impulse rings on and dies (" + f2(e1) + ", " + f2(e2) + ", " + f2(e3) + " dB)");
        // the drip: in the first echo the highs come before the lows (the energy's time over 2 kHz against under 500 Hz)
        auto arrival = [&](double lo, double hi) {
            Biquad a, b; a.highpass(lo, 0.7, SR); b.lowpass(hi, 0.7, SR);
            double num = 0, den = 0;
            for (size_t i = 0; i < size_t(0.075 * SR); ++i) { const double y = b.run(float(a.run(o.L[i], 0)), 0), e = y * y; num += e * double(i); den += e; }
            return num / (den + 1e-30) / SR * 1000;
        };
        const double tHi = arrival(2000, 4000), tLo = arrival(150, 500);
        check(tLo > tHi + 1, "SPRING: dispersive, its lows " + f2(tLo - tHi) + " ms after its highs in the first echo");
        const Stereo o3 = throughFx(FX_SPRING, { 2, 50, 60, 30 }, imp);
        double lr = 0, ll = 0, rr = 0;
        for (size_t i = 0; i < size_t(1.5 * SR); ++i) { lr += double(o3.L[i]) * o3.R[i]; ll += double(o3.L[i]) * o3.L[i]; rr += double(o3.R[i]) * o3.R[i]; }
        check(lr / std::sqrt(ll * rr) < 0.6, "SPRING 3 TANKS: wide (L/R correlation " + f2(lr / std::sqrt(ll * rr)) + ")");
    }
    // ================================================================ ROTARY
    {
        Run r;
        const Stereo in = chord(6, 0.2);
        std::vector<double> horn, drum;
        r.ip.provision(INS_ROTARY);
        Stereo o = in;
        for (size_t i = 0; i < in.L.size(); i += BLOCK) {
            InsertSlot s = slot(INS_ROTARY, { double(i) / SR < 1 ? 1.f : double(i) / SR < 4 ? 2.f : 0.f, 30, 60, 50 });
            r.ip.process(s, &o.L[i], &o.R[i], int(std::min<size_t>(BLOCK, o.L.size() - i)), r.clk, 7);
            horn.push_back(r.ip.rotaryProc().hornHz()); drum.push_back(r.ip.rotaryProc().drumHz());
        }
        auto at = [&](std::vector<double>& v, double t) { return v[std::min(v.size() - 1, size_t(t * SR / BLOCK))]; };
        check(std::fabs(at(horn, 0.9) - 0.83) < 0.01 && at(horn, 1.3) > 2 && at(horn, 1.3) < 6.2 && at(horn, 2.2) > 6.4,
              "ROTARY SLOW to FAST: the horn " + f2(at(horn, 0.9)) + " Hz, " + f2(at(horn, 1.3)) + " 0.3 s on, " + f2(at(horn, 2.2)) + " at 1.2 s");
        check(at(drum, 2.2) < 0.85 * 5.83 && at(drum, 3.9) > 0.8 * 5.83, "ROTARY: the drum is slower (" + f2(at(drum, 2.2)) + " Hz at 1.2 s, " + f2(at(drum, 3.9)) + " at 2.9 s)");
        check(at(horn, 5.9) < 0.5 && at(drum, 5.9) < 2.5 && at(drum, 5.9) < at(drum, 4.9), "ROTARY BRAKE: they stop (" + f2(at(horn, 5.9)) + ", " + f2(at(drum, 5.9)) + " Hz)");
        // the horn's turning is heard: the left's level moves at its rate when FAST
        double lo = 1e9, hi = 0;
        for (size_t i = size_t(2.5 * SR); i < size_t(3.5 * SR); i += 480) { double e = 0; for (size_t j = i; j < i + 480; ++j) e += double(o.L[j]) * o.L[j]; lo = std::min(lo, e); hi = std::max(hi, e); }
        check(db(hi / lo) > 2, "ROTARY FAST: the level swings " + f2(db(hi / lo)) + " dB");
    }
    // ================================================================ WAH
    {
        const Stereo in = chord(1, 0.2);
        const double c0 = centroid(spectrum(through(INS_WAH, { 0, 10, 0, 60 }, in).L, size_t(0.4 * SR), N), N);
        const double c1 = centroid(spectrum(through(INS_WAH, { 0, 90, 0, 60 }, in).L, size_t(0.4 * SR), N), N);
        check(c1 > c0 * 1.5, "WAH PEDAL: heel " + f2(c0) + " Hz, toe " + f2(c1) + " Hz (the centroid)");
        const double q = centroid(spectrum(through(INS_WAH, { 1, 10, 80, 60 }, chord(1, 0.02)).L, size_t(0.4 * SR), N), N);
        const double lq = centroid(spectrum(through(INS_WAH, { 1, 10, 80, 60 }, chord(1, 0.3)).L, size_t(0.4 * SR), N), N);
        check(lq > q * 1.3, "WAH ENV UP: quiet " + f2(q) + " Hz, loud " + f2(lq) + " Hz");
    }
    // ================================================================ TREMOLO
    {
        const Stereo in = tone(2, 440, 0.25);
        // synced to 1/8 at 120: 4 Hz; DEPTH 80: down to 0.2
        const Stereo o = through(INS_TREMOLO, { 0, 50, 80, 1 + 5 }, in);
        double lo = 1, hi = 0;
        std::vector<double> env;
        for (size_t i = size_t(0.5 * SR); i + 240 < size_t(1.5 * SR); i += 240) { double m = 0; for (size_t j = i; j < i + 240; ++j) m = std::max(m, double(std::fabs(o.L[j]))); env.push_back(m); lo = std::min(lo, m); hi = std::max(hi, m); }
        check(std::fabs(lo / hi - 0.2) < 0.04, "TREMOLO DEPTH 80: the level from 1 down to " + f2(lo / hi));
        int peaks = 0;
        for (size_t i = 1; i + 1 < env.size(); ++i) if (env[i] > env[i - 1] && env[i] >= env[i + 1] && env[i] > 0.9 * hi) ++peaks;
        check(peaks == 4, "TREMOLO SYNC 1/8 at 120: four swells a second (" + std::to_string(peaks) + ")");
        const Stereo v = through(INS_TREMOLO, { 2, 50, 100, 0 }, in);
        double fmin = 1e9, fmax = 0;
        for (size_t a = size_t(0.5 * SR); a + 4096 < size_t(1.8 * SR); a += 2400) { const double f = peakHz(spectrum(v.L, a, 2048), 2048); fmin = std::min(fmin, f); fmax = std::max(fmax, f); }
        check(1200 * std::log2(fmax / fmin) > 25, "VIBRATO: the pitch swings " + f2(1200 * std::log2(fmax / fmin)) + " cents (a short window's peak)");
        const Stereo h = through(INS_TREMOLO, { 1, 50, 0, 0 }, chord(0.5, 0.2));
        const Stereo c = chord(0.5, 0.2);
        double err = 0; for (size_t i = 0; i < c.L.size(); ++i) err = std::max(err, double(std::fabs(h.L[i] - c.L[i])));
        check(err < 1e-5, "HARMONIC at DEPTH 0: the bands sum back to the track (" + f2(err * 1e6) + "e-6)");
    }
    // ================================================================ EXCITER, FORMANT, DE-ESSER
    {
        const Stereo in = tone(1, 3000, 0.25);
        const auto a = spectrum(in.L, size_t(0.3 * SR), N), b = spectrum(through(INS_EXCITER, { 30, 70, 60, 50 }, in).L, size_t(0.3 * SR), N);
        const double add = db(bandPower(b, N, 5800, 6200) + bandPower(b, N, 8800, 9200)) - db(bandPower(a, N, 5800, 6200) + bandPower(a, N, 8800, 9200));
        check(add > 40, "EXCITER: a 3 kHz tone gains its harmonics (6 and 9 kHz up " + f2(add) + " dB)");
        const Stereo ch = chord(1, 0.2);
        const auto ee = spectrum(through(INS_FORMANT, { 0, 60, 50, 0 }, ch).L, size_t(0.3 * SR), N), aa = spectrum(through(INS_FORMANT, { 50, 60, 50, 0 }, ch).L, size_t(0.3 * SR), N);
        const double eeHi = bandPower(ee, N, 1800, 2800) / bandPower(ee, N, 600, 1300), aaHi = bandPower(aa, N, 1800, 2800) / bandPower(aa, N, 600, 1300);
        check(eeHi > 3 * aaHi, "FORMANT: EE's second formant high, AH's low (2 kHz against 1 kHz: " + f2(db(eeHi)) + " dB, " + f2(db(aaHi)) + " dB)");
        // the de-esser: a voice-ish part (the chord) with esses (noise over 5 kHz) half the time
        Stereo vs = chord(2, 0.15), ns = noise(2, 0.12, 3);
        Biquad hp; hp.highpass(5500, 0.7, SR);
        for (size_t i = 0; i < vs.L.size(); ++i) { const float s = std::fmod(double(i) / SR, 0.5) < 0.15 ? float(hp.run(ns.L[i], 0)) : 0.f; vs.L[i] += s; vs.R[i] = vs.L[i]; }
        Run rd;
        float grMax = 0;
        const Stereo ds = rd.go(slot(INS_DEESSER, { 40, 40, 70, 0 }), vs, [&](FxCtx&, size_t) { grMax = std::max(grMax, rd.ip.packInsert().deessReductionDb()); });
        std::printf("     DE-ESSER: at most %.1f dB off the band\n", double(grMax));
        const auto x = spectrum(vs.L, size_t(0.9 * SR), 16384), y = spectrum(ds.L, size_t(0.9 * SR), 16384); // (the window's middle in an ess)
        const double cut = db(bandPower(x, 16384, 6000, 9000)) - db(bandPower(y, 16384, 6000, 9000)), lows = db(bandPower(x, 16384, 100, 2000)) - db(bandPower(y, 16384, 100, 2000));
        check(cut > 6 && std::fabs(lows) < 0.5, "DE-ESSER: 6..9 kHz down " + f2(cut) + " dB, under 2 kHz " + f2(lows) + " dB");
        const Stereo li = through(INS_DEESSER, { 40, 40, 70, 1 }, vs);
        const auto z = spectrum(li.L, size_t(0.9 * SR), 16384);
        check(db(bandPower(z, 16384, 100, 2000)) < db(bandPower(x, 16384, 100, 2000)) - 30, "DE-ESSER LISTEN: the band alone");
    }
    // ================================================================ RING MOD, SPACE
    {
        const Stereo in = tone(1, 440, 0.25);
        const Stereo o = through(INS_RINGMOD, { 0, float(100 * std::log(100.0 / 30) / std::log(100.0)), 0, 0 }, in);
        const auto sp = spectrum(o.L, size_t(0.3 * SR), N);
        check(bandPower(sp, N, 330, 350) > 100 * bandPower(sp, N, 430, 450) && bandPower(sp, N, 530, 550) > 100 * bandPower(sp, N, 430, 450),
              "RING MOD at 100 Hz on 440: 340 and 540 Hz, no 440");
        Run r;
        const Stereo nt = r.go(slot(INS_RINGMOD, { 1, 50, 0, 0 }), in, [](FxCtx& c, size_t) { c.note = 57; });
        const auto sn = spectrum(nt.L, size_t(0.3 * SR), N);
        check(bandPower(sn, N, 650, 670) > 100 * bandPower(sn, N, 430, 450) && bandPower(sn, N, 210, 230) > 100 * bandPower(sn, N, 430, 450),
              "RING MOD NOTE: the carrier on the track's note (A3, 220 Hz): 440 becomes 220 and 660");
        Stereo st = chord(1, 0.2);
        for (size_t i = 0; i < st.R.size(); ++i) st.R[i] = 0.5f * st.L[i] + 0.1f * float(std::sin(2 * M_PI * 3000 * double(i) / SR));
        const Stereo d = through(INS_SPACE, { 3, 100, 60 }, st);
        double err = 0, side = 0;
        for (size_t i = 0; i < st.L.size(); ++i) { err = std::max(err, double(std::fabs((d.L[i] + d.R[i]) - (st.L[i] + st.R[i])))); side += std::fabs((d.L[i] - d.R[i]) - (st.L[i] - st.R[i])); }
        check(err < 1e-5 && side > 1, "SPACE: the mono sum untouched (" + f2(err * 1e6) + "e-6), the sides moved");
    }
    // ================================================================ TAPE
    {
        Run r(120);
        const Stereo in = tone(3, 440, 0.25);
        Stereo o = in;
        std::vector<float> speed;
        r.ip.provision(INS_TAPE);
        for (size_t i = 0; i < in.L.size(); i += BLOCK) {
            const double t = double(i) / SR;
            const InsertSlot s = slot(INS_TAPE, { 20, 0, 0, t >= 0.5 && t < 1.6 ? 1.f : 0.f });
            FxCtx c; c.bpm = 120; c.inc16 = r.clk.inc16;
            r.ip.process(s, &o.L[i], &o.R[i], int(std::min<size_t>(BLOCK, o.L.size() - i)), r.clk, 7, &c);
            speed.push_back(r.ip.packInsert().tapeSpeed());
        }
        auto sAt = [&](double t) { return speed[std::min(speed.size() - 1, size_t(t * SR / BLOCK))]; };
        check(sAt(0.75) < 0.6 && sAt(0.75) > 0.4 && sAt(1.02) == 0 && sAt(1.5) == 0, "TAPE STOP: the transport slows over a beat (" + f2(sAt(0.75)) + " a quarter in) and stops");
        const double f1 = peakHz(spectrum(o.L, size_t(0.52 * SR), 4096), 4096, 50), f2_ = peakHz(spectrum(o.L, size_t(0.82 * SR), 4096), 4096, 50);
        check(f2_ < f1 * 0.6, "TAPE STOP: the pitch falls (" + f2(f1) + " Hz, then " + f2(f2_) + " Hz)");
        check(rmsDb(o, size_t(1.1 * SR), size_t(1.55 * SR)) < -90, "TAPE STOP: stopped, silent");
        check(sAt(1.85) == 1 && std::fabs(rmsDb(o, size_t(2.2 * SR), size_t(2.9 * SR)) - rmsDb(in, size_t(2.2 * SR), size_t(2.9 * SR))) < 0.5,
              "TAPE: started again, at speed, the track as it was");
        const Stereo w = through(INS_TAPE, { 40, 100, 0, 0 }, in);
        double fmin = 1e9, fmax = 0;
        for (size_t a = size_t(0.3 * SR); a + 4096 < size_t(2.8 * SR); a += 4800) { const double f = peakHz(spectrum(w.L, a, 4096), 4096); fmin = std::min(fmin, f); fmax = std::max(fmax, f); }
        check(1200 * std::log2(fmax / fmin) > 3, "TAPE WOW: the pitch wanders " + f2(1200 * std::log2(fmax / fmin)) + " cents");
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
        const auto lf = spectrum(through(INS_LOFI, { 0, 20, 0, 50 }, nz).L, size_t(0.5 * SR), N), dry = spectrum(nz.L, size_t(0.5 * SR), N);
        const double lowCut = db(bandPower(dry, N, 20, 150)) - db(bandPower(lf, N, 20, 150)), hiCut = db(bandPower(dry, N, 6000, 20000)) - db(bandPower(lf, N, 6000, 20000));
        check(lowCut > 20 && hiCut > 20, "LO-FI PHONE: under 150 Hz down " + f2(lowCut) + " dB, over 6 kHz " + f2(hiCut) + " dB");
    }
    // ================================================================ VINYL
    {
        const size_t M = 8192;
        // a 78: one channel, its band
        const Stereo nz = noise(1.5, 0.1);
        const Stereo s78 = through(INS_VINYL, { 2, 0, 0, 0 }, nz);
        double lr = 0; for (size_t i = 0; i < s78.L.size(); ++i) lr = std::max(lr, double(std::fabs(s78.L[i] - s78.R[i])));
        const auto v = spectrum(s78.L, size_t(0.5 * SR), M), dry = spectrum(nz.L, size_t(0.5 * SR), M);
        const double lo = db(bandPower(dry, M, 20, 45)) - db(bandPower(v, M, 20, 45)), hi = db(bandPower(dry, M, 9000, 20000)) - db(bandPower(v, M, 9000, 20000));
        check(lr < 1e-6 && lo > 10 && hi > 15, "VINYL 78: mono (" + f2(lr) + "), under 45 Hz down " + f2(lo) + " dB, over 9 kHz " + f2(hi) + " dB");
        // a 33: the bass in mono (a 60 Hz tone on the left alone reaches the right), the top kept while new
        Stereo left = tone(1.5, 60, 0.3); std::fill(left.R.begin(), left.R.end(), 0.f);
        const Stereo s33 = through(INS_VINYL, { 0, 0, 0, 0 }, left);
        const double bal = rmsDb(Stereo { s33.L, s33.L }, size_t(0.5 * SR), s33.L.size()) - rmsDb(Stereo { s33.R, s33.R }, size_t(0.5 * SR), s33.R.size());
        check(std::fabs(bal) < 1, "VINYL 33: the bass cut in mono (left against right " + f2(bal) + " dB)");
        const auto n33 = spectrum(through(INS_VINYL, { 0, 0, 0, 0 }, nz).L, size_t(0.5 * SR), M);
        const double top0 = db(bandPower(dry, M, 9000, 12000)) - db(bandPower(n33, M, 9000, 12000));
        const auto w33 = spectrum(through(INS_VINYL, { 0, 100, 0, 0 }, nz).L, size_t(0.5 * SR), M);
        const double top1 = db(bandPower(dry, M, 9000, 12000)) - db(bandPower(w33, M, 9000, 12000));
        check(top0 < 1.5 && top1 > 6, "VINYL WEAR: 9 .. 12 kHz down " + f2(top0) + " dB new, " + f2(top1) + " dB worn");
        // the surface on silence: ticks and hiss, more as it wears
        const Stereo quiet { std::vector<float>(size_t(4 * SR)), std::vector<float>(size_t(4 * SR)) };
        auto ticks = [&](float wear, double& lvl) {
            const Stereo o = through(INS_VINYL, { 0, wear, 0, 0 }, quiet);
            int k = 0; bool in = false;
            for (size_t i = 1; i < o.L.size(); ++i) { const bool t = std::fabs(o.L[i] - o.L[i - 1]) > 0.01f; if (t && !in) ++k; in = t; }
            lvl = rmsDb(o, 0, o.L.size());
            return k / 4.0;
        };
        double l0 = 0, l1 = 0;
        const double t0 = ticks(0, l0), t1 = ticks(80, l1);
        check(t0 < 3 && t1 > 15 && l1 > l0 + 10 && l0 < -60, "VINYL surface: " + f2(t0) + " ticks a second new, " + f2(t1) + " worn; " + f2(l0) + " dB, then " + f2(l1) + " dB");
        // WARP: the pitch wanders once a turn
        const Stereo a = tone(4, 1000, 0.25);
        const Stereo w = through(INS_VINYL, { 0, 0, 100, 0 }, a);
        double fmin = 1e9, fmax = 0;
        for (size_t s = size_t(0.3 * SR); s + 4096 < size_t(3.9 * SR); s += 2400) { const double f = pitchNear(spectrum(w.L, s, 4096), 4096, 1000); fmin = std::min(fmin, f); fmax = std::max(fmax, f); }
        const double wander = 1200 * std::log2(fmax / fmin);
        check(wander > 15 && wander < 40, "VINYL WARP: the pitch wanders " + f2(wander) + " cents");
        // STOP: the platter slows over two beats (a second at 120), stops, silent while new; spins up again
        Run r(120);
        const Stereo in = tone(3.5, 440, 0.25);
        Stereo o = in;
        std::vector<float> speed;
        r.ip.provision(INS_VINYL);
        for (size_t i = 0; i < in.L.size(); i += BLOCK) {
            const double t = double(i) / SR;
            const InsertSlot s = slot(INS_VINYL, { 0, 0, 0, t >= 0.5 && t < 2.0 ? 1.f : 0.f });
            FxCtx c; c.bpm = 120; c.inc16 = r.clk.inc16;
            r.ip.process(s, &o.L[i], &o.R[i], int(std::min<size_t>(BLOCK, o.L.size() - i)), r.clk, 7, &c);
            speed.push_back(r.ip.packInsert().vinylSpeed());
        }
        auto sAt = [&](double t) { return speed[std::min(speed.size() - 1, size_t(t * SR / BLOCK))]; };
        check(sAt(1.0) < 0.6 && sAt(1.0) > 0.4 && sAt(1.52) == 0, "VINYL STOP: the platter slows over two beats (" + f2(sAt(1.0)) + " half way) and stops");
        check(rmsDb(o, size_t(1.6 * SR), size_t(1.95 * SR)) < -90, "VINYL STOP: stopped, silent");
        check(sAt(2.3) < 1 && sAt(2.3) > 0.5 && sAt(2.45) == 1 && std::fabs(rmsDb(o, size_t(2.8 * SR), size_t(3.4 * SR)) - rmsDb(in, size_t(2.8 * SR), size_t(3.4 * SR))) < 1,
              "VINYL: on again, up to speed in 0.4 s, the track as it was");
    }
    // ================================================================ the sends' programs as inserts
    {
        Stereo imp { std::vector<float>(size_t(2 * SR)), {} };
        for (size_t i = 0; i < size_t(0.05 * SR); ++i) imp.L[i] = float(0.3 * std::sin(2 * M_PI * 300 * double(i) / SR));
        imp.R = imp.L;
        {
            InsertProc ip; ip.prepare(SR);
            Stereo o = imp;
            Clock clk; clk.inc16 = 8 / SR;
            const InsertSlot s = slot(INS_HALL, { 60, 20, 50, 80 }, 50);
            for (size_t i = 0; i < o.L.size(); i += BLOCK) ip.process(s, &o.L[i], &o.R[i], int(std::min<size_t>(BLOCK, o.L.size() - i)), clk, 7);
            check(!ip.hosting() && rmsDb(o, size_t(0.3 * SR), size_t(1 * SR)) < -200, "a HALL insert not provisioned: dry (no tail)");
        }
        const Stereo h = through(INS_HALL, { 60, 20, 50, 80 }, imp, 50);
        check(rmsDb(h, size_t(0.3 * SR), size_t(1 * SR)) > -50, "a HALL insert: the tail goes on (" + f2(rmsDb(h, size_t(0.3 * SR), size_t(1 * SR))) + " dB after the note)");
        const Stereo z = through(INS_HALL, { 60, 20, 50, 80 }, imp, 0);
        double err = 0; for (size_t i = 0; i < imp.L.size(); ++i) err = std::max(err, double(std::fabs(z.L[i] - imp.L[i])));
        check(err == 0, "a HALL insert at MIX 0: the track, sample for sample");
        const Stereo e = through(INS_ECHO, { 5, 40, 60, 0 }, imp, 50); // 1/4 at 120: 0.5 s
        check(rmsDb(e, size_t(0.5 * SR), size_t(0.55 * SR)) > rmsDb(e, size_t(0.3 * SR), size_t(0.45 * SR)) + 20, "an ECHO insert: synced, a quarter at 120 is half a second");
        // every one of them runs and stays finite
        bool fine = true;
        for (int t = INS_HARMONIZER; t < INS_COUNT; ++t) { const Stereo o = through(t, { 1, 50, 50, 50 }, chord(0.5, 0.3), 70); for (float x : o.L) fine &= std::isfinite(x) && std::fabs(x) < 8; }
        check(fine, "every pack insert and every send as an insert: finite, bounded");
        for (int t = FX_SPRING; t <= FX_RESONATOR; ++t) { const Stereo o = throughFx(t, { 1, 50, 50, 50 }, chord(0.5, 0.3)); for (float x : o.L) fine &= std::isfinite(x) && std::fabs(x) < 8; }
        check(fine, "every pack send: finite, bounded");
    }
    // ================================================================ in a song: determinism, the SIMD voices, a VOCODER's key
    {
        Rig rig;
        const std::string ins1 = "[{\"type\":\"HARMONIZER\",\"p\":[16,1,10,50],\"mix\":50},{\"type\":\"ROTARY\",\"p\":[2,30,60,50]},{\"type\":\"SPRING\",\"p\":[1,50,60,30],\"mix\":30}]";
        const std::string ins2 = "[{\"type\":\"VOCODER\",\"p\":[30,40,40,50],\"key\":2},{\"type\":\"TAPE\",\"p\":[40,40,20,0]},{\"type\":\"HALL\",\"p\":[60,20,50,80],\"mix\":30}]";
        const std::string ins3 = "[{\"type\":\"TREMOLO\",\"p\":[1,50,60,6]},{\"type\":\"RESONATOR\",\"p\":[2,0,80,30],\"mix\":40},{\"type\":\"ECHO\",\"p\":[5,40,60,0],\"mix\":30}]";
        const std::string fx = "[{\"type\":\"SPRING\",\"p\":[2,60,70,40],\"ret\":60},{\"type\":\"HARMONIZER\",\"p\":[24,0,0,0],\"ret\":40},{\"type\":\"SPACE\",\"p\":[2,100,60,50],\"ret\":50}]";
        const Json s = song({ track("A", ins1, 57), track("B", ins2, 45), track("C", ins3, 64) }, fx);
        const Stereo a = rig.render(s, 4), b = rig.render(s, 4), c = rig.render(s, 4, false);
        check(hashOf(a) == hashOf(b), "a song with the pack on its inserts and sends renders the same twice");
        check(hashOf(a) == hashOf(c), "and the same through the scalar voices");
        double peak = 0; bool fin = true;
        for (float x : a.L) { fin &= std::isfinite(x); peak = std::max(peak, double(std::fabs(x))); }
        check(fin && peak > 0.01 && peak < 2, "and it plays (peak " + f2(peak) + ")");
        // the VOCODER hears its key: with the key track silent the vocoded track is (nearly) silent
        const std::string keyed = "[{\"type\":\"VOCODER\",\"p\":[30,0,0,50],\"key\":1}]";
        const Json k1 = song({ track("A", keyed, 57), track("K", "[]", 45) }, "[]");
        const Json k2 = song({ track("A", keyed, 57), track("K", "[]", 45, true) }, "[]");
        const Stereo w1 = rig.render(k1, 2), w0 = rig.render(k2, 2);
        check(rmsDb(w1, 0, w1.L.size()) > rmsDb(w0, 0, w0.L.size()) + 30, "a VOCODER keyed by a track: heard with the key, not without (" + f2(rmsDb(w1, 0, w1.L.size()) - rmsDb(w0, 0, w0.L.size())) + " dB)");
    }
    // ================================================================ SMART MIX's estimates against what each does
    {
        const Stereo in = chord(2, 0.125);
        const double base = rmsDb(in, size_t(0.5 * SR), in.L.size());
        int good = 0, all = 0;
        struct P { int type; std::vector<float> p; float mix; };
        const std::vector<P> cases = {
            { INS_HARMONIZER, { 19, 0, 0, 0 }, 100 }, { INS_HARMONIZER, { 12, 2, 40, 80 }, 50 }, { INS_SPRING, { 1, 50, 60, 30 }, 30 }, { INS_ROTARY, { 1, 30, 60, 50 }, 100 },
            { INS_WAH, { 0, 50, 0, 50 }, 100 }, { INS_TREMOLO, { 0, 50, 60, 0 }, 100 }, { INS_TREMOLO, { 1, 50, 60, 0 }, 100 }, { INS_TREMOLO, { 2, 50, 60, 0 }, 100 },
            { INS_EXCITER, { 40, 50, 50, 30 }, 100 }, { INS_FORMANT, { 50, 50, 50, 0 }, 100 }, { INS_DEESSER, { 40, 50, 50, 0 }, 100 }, { INS_RINGMOD, { 0, 40, 0, 0 }, 100 },
            { INS_SPACE, { 1, 100, 60 }, 100 }, { INS_TAPE, { 40, 30, 10, 0 }, 100 }, { INS_RESONATOR, { 1, 0, 70, 30 }, 50 }, { INS_LOFI, { 0, 30, 10, 50 }, 100 },
            { INS_LOFI, { 2, 60, 10, 50 }, 100 }, { INS_VINYL, { 0, 30, 30, 0 }, 100 }, { INS_VINYL, { 2, 60, 0, 0 }, 100 }, { INS_HALL, { 60, 20, 50, 80 }, 30 }, { INS_PLATE, { 50, 40, 20, 80 }, 30 }, { INS_ECHO, { 5, 40, 60, 0 }, 30 },
            { INS_ENSEMBLE, { 30, 50, 80, 60 }, 50 }, { INS_FLANGER, { 30, 50, 40, 50 }, 100 }, { INS_PHASER, { 30, 50, 40, 50 }, 100 }, { INS_VOCODER, { 30, 30, 30, 50 }, 100 },
        };
        for (const P& c : cases) {
            InsertSlot s = slot(c.type, {}, c.mix);
            for (size_t q = 0; q < c.p.size(); ++q) s.p[q] = c.p[q];
            Run r;
            const Stereo o = r.go(s, in);
            const double got = rmsDb(o, size_t(0.5 * SR), o.L.size()) - base, est = smart::insertLevelDb(s);
            ++all;
            const bool ok = std::fabs(got - est) < 1.5;
            good += ok;
            std::printf("     %-11s MIX %3.0f: %+6.2f dB, SMART MIX's %+6.2f%s\n", INSERT_NAMES[c.type], double(c.mix), got, est, ok ? "" : "  <");
        }
        check(good == all, "SMART MIX's estimate of each pack insert's level within 1.5 dB of what it does on a chord (" + std::to_string(good) + " of " + std::to_string(all) + ")");
    }
    // ================================================================ the cost
    {
        const Stereo nz = noise(2, 0.1);
        std::printf("     cost, ns a stereo sample (native) and the price, cycles a sample:\n");
        auto ns = [&](const std::function<void()>& f) { const auto t0 = std::chrono::steady_clock::now(); f(); return std::chrono::duration<double, std::nano>(std::chrono::steady_clock::now() - t0).count() / double(nz.L.size()); };
        for (int t = INS_HARMONIZER; t < INS_COUNT; ++t) {
            Run r;
            r.ip.provision(t);
            const InsertSlot s = slot(t, { 1, 60, 60, 50 }, 70);
            Stereo o = nz;
            r.go(s, o); // (warm)
            double best = 1e9;
            for (int k = 0; k < 3; ++k) best = std::min(best, ns([&] { o = nz; r.go(s, o); }));
            std::printf("       %-11s %6.1f ns  %4d cycles\n", INSERT_NAMES[t], best, INS_COST[t]);
        }
        for (int t = FX_SPRING; t <= FX_RESONATOR; ++t) {
            double best = 1e9;
            for (int k = 0; k < 3; ++k) best = std::min(best, ns([&] { throughFx(t, { 1, 60, 60, 50 }, nz); }));
            std::printf("       %-11s %6.1f ns  %4d cycles (send)\n", FX_NAMES[t], best, FX_COST[t]);
        }
    }
    { // a send slot sleeps on silence (ENGINE-REVIEW change 7): a burst, 40 s of nothing, a burst. Every program:
      // the same as awake (to -120 dB) until it sleeps; asleep once its tail is under -140 dB; the second burst as loud
      // (within 1.5 dB: a PHASER's or HARMONIZER's oscillators woken where a reset puts them colour it a little)
        const Stereo burst = noise(0.3, 0.2);
        const size_t B = size_t(40.3 * SR), N = B + size_t(2 * SR);
        Stereo in { std::vector<float>(N), std::vector<float>(N) };
        for (size_t i = 0; i < burst.L.size(); ++i) { in.L[i] = in.L[B + i] = burst.L[i]; in.R[i] = in.R[B + i] = burst.R[i]; }
        int slept = 0, same = 0, loud = 0, n = 0;
        std::string odd;
        for (int t = FX_OFF + 1; t < FX_COUNT; ++t) {
            Stereo o[2];
            bool asleep = false;
            for (int on = 0; on < 2; ++on) {
                FxSlotProc::sleepOn = on == 1;
                FxSlotProc fx;
                fx.prepare(SR);
                FxSlot sl; sl.type = t; sl.p[0] = sl.p[1] = sl.p[2] = sl.p[3] = 60;
                o[on] = { std::vector<float>(N), std::vector<float>(N) };
                for (size_t i = 0; i < N; i += BLOCK) {
                    const int m = int(std::min<size_t>(BLOCK, N - i));
                    fx.set(sl, 120);
                    fx.setClock(double(i) / SR * 8, 8 / SR);
                    if (on && i + BLOCK > B && i <= B) asleep = fx.sleeping(); // (before the block the burst wakes it in)
                    fx.process(&in.L[i], &in.R[i], &o[on].L[i], &o[on].R[i], m);
                }
            }
            FxSlotProc::sleepOn = true;
            ++n;
            double dmax = 0; // before the second burst
            for (size_t i = 0; i < B; ++i) dmax = std::max(dmax, double(std::max(std::fabs(o[0].L[i] - o[1].L[i]), std::fabs(o[0].R[i] - o[1].R[i]))));
            const double a = rmsDb(o[0], B, N), b = rmsDb(o[1], B, N);
            if (asleep) ++slept; else odd += std::string(" ") + FX_NAMES[t] + "(awake)";
            if (dmax < 1e-6) ++same; else odd += std::string(" ") + FX_NAMES[t] + "(differs " + f2(20 * std::log10(dmax)) + " dB)";
            if (std::fabs(a - b) < 1.5) ++loud; else odd += std::string(" ") + FX_NAMES[t] + "(burst " + f2(b - a) + " dB)";
        }
        check(slept == n, "a send slot asleep after 40 s of silence: " + std::to_string(slept) + " of " + std::to_string(n) + " programs" + odd);
        check(same == n, "asleep, the same as awake to -120 dB until it slept: " + std::to_string(same) + " of " + std::to_string(n));
        check(loud == n, "woken, the next burst as loud (1.5 dB: its oscillators start again from where a reset puts them): " + std::to_string(loud) + " of " + std::to_string(n));
    }
    { // a slot does not sleep on what its lines still hold: a click, then nothing at all, and every echo still comes (as
      // awake, sample for sample), however slow: a send free and in time, an insert, and a quiet click into a long REVERSE
        const auto differs = [&](const char* what, double secs, const std::function<void(Stereo&)>& play, double from) {
            const size_t N = size_t(secs * SR);
            Stereo o[2];
            for (int on = 0; on < 2; ++on) {
                FxSlotProc::sleepOn = on == 1;
                o[on] = { std::vector<float>(N), std::vector<float>(N) };
                play(o[on]);
            }
            FxSlotProc::sleepOn = true;
            double most = 0, d = 0; // (the late sound: after `from`, past the half second a slot used to wait)
            for (size_t i = size_t(from * SR); i < N; ++i) {
                most = std::max(most, double(std::max(std::fabs(o[0].L[i]), std::fabs(o[0].R[i]))));
                d = std::max(d, double(std::max(std::fabs(o[0].L[i] - o[1].L[i]), std::fabs(o[0].R[i] - o[1].R[i]))));
            }
            check(most > 2e-7 && d <= 1e-7, std::string(what) + " after a click and silence: its late sound " + f2(20 * std::log10(most + 1e-30)) + " dB, lost " + f2(20 * std::log10(d + 1e-30)) + " dB");
        };
        const auto send = [&](FxSlot sl, float click, double bpm) {
            return [=](Stereo& o) {
                FxSlotProc fx;
                fx.prepare(SR);
                const size_t N = o.L.size();
                std::vector<float> l(N), r(N);
                l[0] = r[0] = click;
                for (size_t i = 0; i < N; i += BLOCK) {
                    const int m = int(std::min<size_t>(BLOCK, N - i));
                    fx.set(sl, bpm);
                    fx.setClock(double(i) / SR * bpm / 15, bpm / 15 / SR);
                    fx.process(&l[i], &r[i], &o.L[i], &o.R[i], m);
                }
            };
        };
        for (int t : { FX_ECHO, FX_PINGPONG, FX_TAPE }) {
            FxSlot sl; sl.type = t; sl.p[0] = 100; sl.p[1] = 60; sl.p[2] = 60; sl.p[3] = 50;
            differs((std::string(FX_NAMES[t]) + " at its longest free time").c_str(), 6, send(sl, 0.5f, 120), 0.6);
            sl.sync = 1; sl.div = numEchoSync - 1;
            differs((std::string(FX_NAMES[t]) + " in time, at its longest").c_str(), 14, send(sl, 0.5f, 100), 0.6);
        }
        { FxSlot sl; sl.type = FX_REVERSE; sl.p[0] = 100; sl.p[1] = 50; sl.p[2] = 0; sl.p[3] = 100; differs("REVERSE at its longest, a quiet click", 3, send(sl, 1e-5f, 120), 0.6); }
        differs("ECHO as an insert, at its longest", 14, [&](Stereo& o) {
            o.L[0] = o.R[0] = 0.5f;
            Run r(100);
            o = r.go(slot(INS_ECHO, { float(numEchoSync - 1), 60, 60, 0 }), o);
        }, 0.6);
    }
    std::printf("%s\n", failures ? "FX PACK TEST FAILED" : "FX PACK TEST PASSED");
    return failures ? 1 : 0;
}
