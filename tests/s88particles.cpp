// The grain toolkit's newer players (docs/STELLATE88.md 57.11, 71.1), driven directly and through the engine:
//   PARTICLES, WAVE PARTICLES   the stream's rate (counted) from one a second to the key's own pitch; the grains' pitch
//               the key's below the top, the stream's at it whatever the grains' own; SCATTER keeps the count; the level
//               steady over SIZE and RATE; WIDTH stereo
//   HOLD        the sample's moment held while the key is down, and let go on after
//   CROSS       the sample's loudness shape on the tone of a wave, or of the operator that feeds it
//   GRANULAR    a clean delay when nothing is asked of it; its pitch; FREEZE holds; FEEDBACK does not run away
// and for all: the same twice, bounded at every corner of the knobs, and no memory asked for while it plays.
//   build/s88particles bench   each one's time        build/s88particles wav DIR   a short WAV of each to listen to
#include "../src/stellate88/FxLib.h"
#include "../src/stellate88/Insert.h"
#include "../src/stellate88/Kinds.h"
#include "../src/stellate88/Model.h"
#include "../src/stellate88/Samples.h"
#include "../src/stellate88/Studio.h"
#include "../src/stellate88/Tables.h"
#include <atomic>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <fstream>
#include <memory>
#include <new>
#include <sstream>
#include <string>
#include <vector>

static std::atomic<long> asked { 0 }; // every allocation in this program
void* operator new(std::size_t n) { ++asked; if (void* p = std::malloc(n ? n : 1)) return p; std::abort(); }
void operator delete(void* p) noexcept { std::free(p); }
void operator delete(void* p, std::size_t) noexcept { std::free(p); }

using namespace s88;

namespace {
int failures = 0;
void check(bool ok, const std::string& what) { std::printf("%s %s\n", ok ? "ok  " : "FAIL", what.c_str()); if (!ok) ++failures; }
constexpr double SR = 48000;
constexpr int BLOCK = 16;
enum { HOLD = 4, CROSS = 5, PARTICLES = 6, WAVES = 7 };
std::string num(double v) { char b[32]; std::snprintf(b, sizeof b, "%.3g", v); return b; }
double hzOf(int n) { return 440 * std::pow(2.0, (n - 69) / 12.0); }
double cents(double hz, double want) { return 1200 * std::log2(hz / want); }

template <class F> Sample made(double secs, int root, F f) {
    Sample s;
    s.rate = int(SR);
    s.root = root;
    auto d = std::make_shared<std::vector<float>>(size_t(secs * SR));
    for (size_t i = 0; i < d->size(); ++i) (*d)[i] = float(f(double(i) / SR));
    s.data = std::make_shared<Frames>(std::move(*d));
    return s;
}
double saw(double hz, double t) { double x = 0; for (int h = 1; h * hz < 16000 && h <= 60; ++h) x += std::sin(2 * M_PI * hz * h * t) / h; return 0.4 * x; }

struct Knobs { float pos = 0.3f, y = 0.5f, z = 0, dens = 50, detune = 0, pw = 50, snap = 0, breath = 0, cons = 100; double ratio = 1; bool fed = false; double secs = 1.5, down = 1e9; };
struct Out { std::vector<float> l, r; long begun = 0, asked = 0; };
Out play(int model, const Sample* sm, int note, const Knobs& k, uint32_t seed = 7, double (*feed)(double) = nullptr) {
    Op o;
    o.type = OP_SPECTRA; o.wave = model; o.keytrack = 1;
    o.dens = k.dens; o.detune = k.detune; o.pw = k.pw; o.snap = k.snap; o.breath = k.breath; o.cons = k.cons;
    kind::Ctl c;
    c.op = &o; c.smp = sm; c.tab = &builtinTableRom()->sets[0];
    for (const WaveSet& w : builtinTableRom()->sets) if (w.name == "BASICS") c.tab = &w;
    c.key = hzOf(note); c.hz = c.key * k.ratio;
    c.sr = SR; c.note = note; c.wave = model; c.seed = seed; c.fed = k.fed;
    c.pos = k.pos; c.posY = k.y; c.posZ = k.z;
    static kind::State st;
    static float buf[kind::memLen];
    Out out;
    const int blocks = int(k.secs * SR / BLOCK);
    out.l.reserve(size_t(blocks * BLOCK)); out.r.reserve(size_t(blocks * BLOCK));
    const long before = asked;
    kind::noteOn(st, buf, c);
    for (int b = 0, i = 0; b < blocks; ++b) {
        c.n = BLOCK;
        c.held = i < k.down * SR;
        kind::control(st, buf, c);
        for (int j = 0; j < BLOCK; ++j, ++i) {
            kind::Mem m = kind::copyMem(st, buf, 0);
            float side = 0;
            m.side = &side;
            const float x = st.tick(m, feed != nullptr ? float(feed(i / SR)) * 2.2f : 0.f);
            out.l.push_back(x - side); out.r.push_back(x + side);
        }
    }
    out.asked = asked - before;
    if (model >= PARTICLES) out.begun = kind::particlesBegun(st.st);
    return out;
}
double rms(const std::vector<float>& a, double t0, double t1) {
    double e = 0;
    const size_t i0 = size_t(t0 * SR), i1 = std::min(a.size(), size_t(t1 * SR));
    for (size_t i = i0; i < i1; ++i) e += double(a[i]) * a[i];
    return i1 > i0 ? std::sqrt(e / double(i1 - i0)) : 0;
}
double peak(const std::vector<float>& a) { double m = 0; for (float v : a) m = std::max(m, std::isfinite(v) ? double(std::fabs(v)) : 1e9); return m; }
double at(const std::vector<float>& a, double hz, double t0, double t1) { // how much of it is at hz (a Hann window)
    const size_t i0 = size_t(t0 * SR), i1 = std::min(a.size(), size_t(t1 * SR));
    double re = 0, im = 0;
    for (size_t i = i0; i < i1; ++i) {
        const double w = 0.5 - 0.5 * std::cos(2 * M_PI * double(i - i0) / double(i1 - i0)), p = 2 * M_PI * hz * double(i) / SR;
        re += a[i] * w * std::cos(p); im += a[i] * w * std::sin(p);
    }
    return i1 > i0 ? 4 * std::sqrt(re * re + im * im) / double(i1 - i0) : 0;
}
double peakHz(const std::vector<float>& a, double want, double t0 = 0.3, double t1 = 1.3) { // the loudest within a fourth of want
    double best = 0, hz = want;
    for (int c = -500; c <= 500; c += 2) { const double h = want * std::pow(2.0, c / 1200.0), v = at(a, h, t0, t1); if (v > best) { best = v; hz = h; } }
    return hz;
}
// where the sound within a fourth of want lies, by its power (a cloud's grains at chance phases have no one line)
double centre(const std::vector<float>& a, double want) {
    double e = 0, m = 0;
    for (double c = -500; c <= 500; c += 4) { const double h = want * std::pow(2.0, c / 1200), v = std::pow(at(a, h, 1, 2.9), 2); e += v; m += v * c; }
    return want * std::pow(2.0, m / (e + 1e-30) / 1200);
}
// the loudness between lo and hi hertz (a comb of measurements)
double between(const std::vector<float>& a, double lo, double hi, double t0, double t1) { double e = 0; for (double f = lo; f < hi; f += 10) { const double v = at(a, f, t0, t1); e += v * v; } return std::sqrt(e); }

// ---- the insert
struct Fx1 { // GRANULAR alone, in blocks of n
    std::unique_ptr<fxl::Fx> fx = fxl::makeGranular();
    long asked = 0;
    Fx1() { fx->prepare(SR); }
    void run(const float p[7], const std::vector<float>& in, Out& o, int n = 64) {
        const size_t from = o.l.size();
        o.l.resize(from + in.size()); o.r.resize(from + in.size());
        std::vector<float> xl = in, xr = in;
        FxCtx c;
        c.seed = 99;
        const long before = ::asked;
        for (size_t i = 0; i < in.size(); i += size_t(n)) { const int m = int(std::min(size_t(n), in.size() - i)); fx->process(p, &xl[i], &xr[i], &o.l[from + i], &o.r[from + i], m, c); }
        asked += ::asked - before;
    }
};
float knobFor(double (*f)(float, double), double want) { float a = 0, b = 100; for (int i = 0; i < 40; ++i) { const float m = (a + b) / 2; (f(m, SR) < want ? a : b) = m; } return a; }
template <class F> std::vector<float> sound(double secs, F f) { std::vector<float> v(size_t(secs * SR)); for (size_t i = 0; i < v.size(); ++i) v[i] = float(f(double(i) / SR)); return v; }

// ---- through the engine
std::string lj, lw, tj, tw;
std::string readFile(const std::string& p) { std::ifstream f(p, std::ios::binary); std::stringstream s; s << f.rdbuf(); return s.str(); }
const char* const OFF = "{\"type\":\"OFF\"}";
std::string op(int model, const std::string& more, const std::string& env = "\"a\":5,\"d\":400,\"s\":100,\"r\":200") { return "{\"type\":\"SPECTRA\",\"wave\":" + std::to_string(model) + ",\"level\":80,\"env\":{" + env + "}" + more + "}"; }
std::string song(const std::string& ops, const std::string& notes, const std::string& inserts = "", int algo = 11, const std::string& mod = "", int bars = 2) {
    return "{\"v\":3,\"name\":\"K\",\"bpm\":120,\"key\":0,\"scale\":\"MINOR\",\"master\":80,\"machine\":{\"dac\":\"CLEAN\"},\"tracks\":[{\"name\":\"A\",\"mode\":0,\"level\":80,\"pan\":0,"
           "\"sends\":[20,0,0],\"follow\":\"OFF\",\"inserts\":[" + inserts + "],\"patch\":{\"name\":\"P\",\"algo\":" + std::to_string(algo) + ",\"filter\":0,\"level\":90,\"slop\":0,\"ops\":[" + ops + "],"
           "\"lfo\":[{\"shape\":0,\"rate\":30},{\"shape\":7,\"rate\":30}],\"mod\":[" + mod + "]},\"patterns\":[{\"name\":\"A\",\"len\":" + std::to_string(bars * 16) + ",\"notes\":[" + notes + "]}]}],\"scenes\":[{\"id\":\"s1\",\"pats\":[0]}],"
           "\"sections\":[{\"scene\":\"s1\",\"bars\":" + std::to_string(bars) + "}],\"fx\":[{\"type\":\"HALL\",\"ret\":0},{\"type\":\"ECHO\",\"ret\":0},{\"type\":\"ENSEMBLE\",\"ret\":0}]}";
}
std::string note(int s, int n, int l, int v = 100) { return "{\"s\":" + std::to_string(s) + ",\"n\":" + std::to_string(n) + ",\"l\":" + std::to_string(l) + ",\"v\":" + std::to_string(v) + "}"; }
Out render(const std::string& s, double secs) {
    Studio st;
    st.prepare(SR, 256);
    st.loadLibrary(lj, reinterpret_cast<const uint8_t*>(lw.data()), lw.size());
    st.loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
    st.setSong(s);
    st.command({ Command::Play });
    std::vector<float> L(256), R(256);
    Out o;
    for (int b = 0; b < int(secs * SR / 256); ++b) {
        const long before = asked;
        st.engine().process(L.data(), R.data(), nullptr, 256);
        o.asked += asked - before;
        st.idle();
        o.l.insert(o.l.end(), L.begin(), L.end()); o.r.insert(o.r.end(), R.begin(), R.end());
    }
    return o;
}
void library() {
    std::string ui = "ui";
    for (const char* d : { "ui", "../ui" }) if (std::ifstream(std::string(d) + "/tables.json")) { ui = d; break; }
    lj = readFile(ui + "/samples.json"); lw = readFile(ui + "/samples.wav"); tj = readFile(ui + "/tables.json"); tw = readFile(ui + "/tables.wav");
}
void wav(const std::string& path, Out o) {
    const double top = std::max(1e-6, std::max(peak(o.l), peak(o.r)));
    const float g = float(0.8 / top);
    std::ofstream f(path, std::ios::binary);
    const uint32_t n = uint32_t(o.l.size()) * 4, rate = uint32_t(SR);
    auto u32 = [&](uint32_t v) { for (int i = 0; i < 4; ++i) f.put(char(v >> (8 * i))); };
    auto u16 = [&](uint32_t v) { for (int i = 0; i < 2; ++i) f.put(char(v >> (8 * i))); };
    f << "RIFF"; u32(36 + n); f << "WAVEfmt "; u32(16); u16(1); u16(2); u32(rate); u32(rate * 4); u16(4); u16(16); f << "data"; u32(n);
    for (size_t i = 0; i < o.l.size(); ++i) { u16(uint32_t(int(o.l[i] * g * 32767)) & 0xFFFF); u16(uint32_t(int(o.r[i] * g * 32767)) & 0xFFFF); }
    std::printf("%s  (%.1f s, its peak was %.2f)\n", path.c_str(), double(o.l.size()) / SR, top);
}
} // namespace

int main(int argc, char** argv) {
    const Sample sine = made(3, 69, [](double t) { return 0.5 * std::sin(2 * M_PI * 440 * t); });
    // a vowel-like one: a saw at A2 with a bump about 1000 Hz and little else
    const Sample vowel = made(3, 45, [](double t) { double x = 0; for (int h = 1; h < 60; ++h) { const double f = 110.0 * h, d = (f - 1000) / 160; x += std::sin(2 * M_PI * f * t) * (std::exp(-d * d) + 0.003); } return 0.25 * x; });
    const std::string mode = argc > 1 ? argv[1] : "";

    if (mode == "bench") {
        auto time = [&](const char* name, int model, Knobs k, const Sample* sm) {
            k.secs = 4;
            const auto t0 = std::chrono::steady_clock::now();
            const Out o = play(model, sm, 60, k);
            std::printf("%-34s %6.0f ns a sample, a voice\n", name, std::chrono::duration<double, std::nano>(std::chrono::steady_clock::now() - t0).count() / double(o.l.size()));
        };
        Knobs k; k.z = 0.3f;
        time("STRETCH (to compare)", 0, k, &vowel); time("HOLD", HOLD, k, &vowel); time("CROSS", CROSS, k, &vowel);
        Knobs g; g.dens = 100; g.y = 1; time("GRAINS at its deepest (to compare)", 3, g, &vowel);
        time("PARTICLES as it comes", PARTICLES, k, &vowel); time("WAVE PARTICLES as it comes", WAVES, k, nullptr);
        Knobs full; full.dens = 90; full.y = 1; full.z = 1;
        time("PARTICLES at its deepest", PARTICLES, full, &vowel); time("WAVE PARTICLES at its deepest", WAVES, full, nullptr);
        const auto in = sound(4, [](double t) { return saw(110, t); });
        for (const float d : { 50.f, 100.f }) {
            const float p[7] = { 50, d, d, 75, 100, 30, 0 };
            Fx1 f; Out o;
            const auto t0 = std::chrono::steady_clock::now();
            f.run(p, in, o);
            std::printf("GRANULAR, SIZE and DENSITY %-7.0f %6.0f ns a stereo sample\n", double(d), std::chrono::duration<double, std::nano>(std::chrono::steady_clock::now() - t0).count() / double(in.size()));
        }
        return 0;
    }
    if (mode == "wav" && argc > 2) {
        library();
        const std::string dir = std::string(argv[2]) + "/", three = std::string(",") + OFF + "," + OFF + "," + OFF;
        const std::string pad = "\"a\":300,\"d\":2000,\"s\":100,\"r\":1500";
        const std::string chords = note(0, 45, 16) + "," + note(0, 57, 16) + "," + note(0, 60, 16) + "," + note(0, 64, 16) + "," + note(16, 41, 16) + "," + note(16, 57, 16) + "," + note(16, 60, 16) + "," + note(16, 65, 16);
        // one key held eight seconds, RATE swept from separate grains to the key's pitch and back (the LFO on DENSITY)
        wav(dir + "particles-wave-rate-sweep.wav", render(song(op(WAVES, ",\"table\":\"BASICS\",\"pos\":60,\"posY\":50,\"posZ\":0,\"dens\":50,\"snap\":60,\"detune\":0,\"ratio\":5") + three, note(0, 45, 62), "", 11, "{\"src\":1,\"dst\":\"OP A DENSITY\",\"amt\":100}", 4), 9));
        wav(dir + "particles-choir.wav", render(song(op(PARTICLES, ",\"sample\":\"CHOIR AAH\",\"pos\":50,\"posY\":90,\"posZ\":100,\"dens\":70,\"snap\":100,\"detune\":12,\"breath\":40", pad) + three, chords), 6));
        wav(dir + "hold-strings.wav", render(song(op(HOLD, ",\"sample\":\"XYLOPHONE\",\"pos\":18,\"posY\":30,\"posZ\":60", "\"a\":2,\"d\":2000,\"s\":100,\"r\":900") + three, note(0, 60, 14) + "," + note(4, 67, 10) + "," + note(8, 72, 6) + "," + note(16, 57, 14) + "," + note(20, 64, 10) + "," + note(24, 69, 6)), 6));
        wav(dir + "cross-choir-on-a-saw.wav", render(song(op(CROSS, ",\"sample\":\"CHOIR AAH\",\"table\":\"BASICS\",\"pw\":67,\"pos\":30,\"posY\":20,\"posZ\":40,\"dens\":60,\"cons\":100", pad) + three, chords), 6));
        const std::string pluck = "{\"type\":\"PLUCK\",\"wave\":0,\"level\":90,\"pos\":90,\"env\":{\"a\":1,\"d\":900,\"s\":0,\"r\":400}}" + three;
        const std::string line = note(0, 57, 2) + "," + note(4, 64, 2) + "," + note(8, 60, 2) + "," + note(12, 69, 2);
        wav(dir + "granular-pluck-dry.wav", render(song(pluck, line), 6));
        wav(dir + "granular-pluck.wav", render(song(pluck, line, "{\"type\":\"BEATLAB\",\"p\":[50,33,100,10,25,48,0,7,0,42,45,55,65,75,70,55,0],\"mix\":65}"), 6));
        wav(dir + "granular-pluck-frozen.wav", render(song(pluck, line, "{\"type\":\"BEATLAB\",\"p\":[50,33,100,10,25,48,0,7,0,42,35,70,75,50,60,0,0],\"mix\":100}", 11, "{\"src\":1,\"dst\":\"INSERT 1 P7\",\"amt\":100}"), 6));
        return 0;
    }

    // ================================================================ PARTICLES
    for (const int model : { PARTICLES, WAVES }) {
        const std::string who = model == PARTICLES ? "PARTICLES" : "WAVE PARTICLES";
        const double tone = 1; (void)tone;
        for (const float d : { 0.f, 40.f, 70.f, 100.f }) {
            Knobs k; k.dens = d; k.y = 0; k.secs = 4;
            const double want = d >= 100 ? hzOf(57) : std::pow(hzOf(57), d / 100);
            const Out o = play(model, &sine, 57, k);
            check(std::fabs(double(o.begun) - 4 * want) <= 1.01, who + ": RATE " + std::to_string(int(d)) + " is " + std::to_string(o.begun) + " grains in four seconds, " + num(4 * want) + " wanted");
            k.z = 1;
            const Out s = play(model, &sine, 57, k);
            check(std::fabs(double(s.begun) - 4 * want) <= 4 * std::sqrt(4 * want) + 1, "  scattered, about as many (" + std::to_string(s.begun) + ")");
        }
        for (const int n : { 45, 60, 76 }) {
            Knobs k; k.dens = 70; k.y = 0.75f; k.pos = 0;
            const double hz = peakHz(play(model, &sine, n, k).l, hzOf(n));
            check(std::fabs(cents(hz, hzOf(n))) < 5, who + ": key " + std::to_string(n) + " heard at " + num(hz) + " Hz, " + num(cents(hz, hzOf(n))) + " cents off");
            k.dens = 100; k.y = 0.2f; k.ratio = 3.37; // the stream's pitch, the grains' own a formant: every partial a multiple of the key
            const Out o = play(model, &sine, n, k);
            double on = 0, off = 0;
            for (int h = 1; h <= 8; ++h) { on += std::pow(at(o.l, hzOf(n) * h, 0.3, 1.3), 2); off += std::pow(at(o.l, hzOf(n) * (h + 0.37), 0.3, 1.3), 2); }
            check(on > 1e4 * off && on > 1e-4, "  RATE 100, the grains at 3.37 times it: only the key's harmonics (" + num(10 * std::log10(on / (off + 1e-20))) + " dB over what is between)");
        }
        double lo = 1e9, hi = 0;
        for (const float d : { 60.f, 80.f, 90.f }) for (const float y : { 0.7f, 0.85f, 1.f }) for (const float z : { 0.f, 1.f }) {
            Knobs k; k.dens = d; k.y = y; k.z = z; k.pos = 0;
            const double r = rms(play(model, &sine, 60, k).l, 0.5, 1.5) * (model == PARTICLES ? 2 : 1);
            lo = std::min(lo, r); hi = std::max(hi, r);
        }
        check(hi / lo < 2.2, who + ": the level steady over RATE, SIZE and SCATTER (" + num(lo) + " to " + num(hi) + ")");
        Knobs k; k.dens = 75; k.y = 0.6f; k.z = 0.7f; k.detune = 40; k.snap = 80; k.breath = 60;
        const Out a = play(model, &sine, 64, k, 11), b = play(model, &sine, 64, k, 11), c = play(model, &sine, 64, k, 12);
        check(a.l == b.l && a.r == b.r && a.l != c.l, "  a note's seed: the same grains twice, others by another");
        double wide = 0; for (size_t i = 0; i < a.l.size(); ++i) wide += std::fabs(double(a.l[i]) - a.r[i]);
        k.snap = 0;
        const Out mono = play(model, &sine, 64, k, 11);
        check(wide > 100 && mono.l == mono.r, "  WIDTH puts them apart; at 0 both sides are one");
        double top = 0; long mem = 0;
        for (int bits = 0; bits < 256; ++bits) for (const int n : { 12, 127 }) {
            Knobs q; q.secs = 0.15; q.pos = bits & 1; q.y = float(bits >> 1 & 1); q.z = float(bits >> 2 & 1); q.dens = 100.f * (bits >> 3 & 1); q.detune = 100.f * (bits >> 4 & 1); q.pw = 100.f * (bits >> 5 & 1); q.breath = 100.f * (bits >> 6 & 1); q.snap = 100; q.ratio = bits >> 7 & 1 ? 8 : 0.25;
            const Out o = play(model, &sine, n, q, 3, [](double t) { return 3 * std::sin(700 * t); });
            top = std::max(top, std::max(peak(o.l), peak(o.r))); mem += o.asked;
        }
        check(top < 6.1, "  every corner of the knobs bounded, modulated too (" + num(top) + ")");
        check(mem == 0, "  no memory asked for as it plays");
    }

    // ================================================================ HOLD
    {
        const Sample bell = made(3, 69, [](double t) { return 0.6 * std::exp(-2.5 * t) * (std::sin(2 * M_PI * 440 * t) + 0.5 * std::sin(2 * M_PI * 880 * t)); });
        Knobs k; k.pos = 0.1f; k.y = 0; k.secs = 6; k.down = 4;
        const Out o = play(HOLD, &bell, 69, k);
        const double early = rms(o.l, 0.6, 0.8), late = rms(o.l, 3.6, 3.9), after = rms(o.l, 5.5, 5.9);
        check(late / early > 0.8 && late / early < 1.25 && late > 0.1, "HOLD: a bell caught as it dies stays as loud three seconds on (" + num(early) + ", " + num(late) + ")");
        check(after < 0.1 * late, "  let go, it dies as it would have (" + num(after) + ")");
        check(rms(o.l, 0.02, 0.1) > 1.2 * late, "  its attack heard first");
        for (const int n : { 57, 69, 81 }) { const double hz = peakHz(play(HOLD, &bell, n, k).l, hzOf(n), 1, 3); check(std::fabs(cents(hz, hzOf(n))) < 5, "  key " + std::to_string(n) + " held at " + num(hz) + " Hz"); }
        k.y = 1;
        check(play(HOLD, &bell, 69, k).l == play(HOLD, &bell, 69, k).l && play(HOLD, &bell, 69, k).l != o.l, "  DRIFT moves it, the same way twice");
    }

    // ================================================================ CROSS
    {
        Knobs k; k.pos = 0.2f; k.y = 0.1f; k.dens = 60; k.pw = 67; // (BASICS: two thirds along, the saw)
        for (const int n : { 45, 57 }) {
            const Out o = play(CROSS, &vowel, n, k);
            Knobs plain = k; plain.cons = 0;
            const Out p = play(CROSS, &vowel, n, plain);
            const double f = hzOf(n), low = at(o.l, f, 0.3, 1.3), mid = at(o.l, f * std::round(1000 / f), 0.3, 1.3), low0 = at(p.l, f, 0.3, 1.3), mid0 = at(p.l, f * std::round(1000 / f), 0.3, 1.3);
            check(mid > 4 * low && mid0 < 0.5 * low0, "CROSS, key " + std::to_string(n) + ": the sample's 1000 Hz bump is on the saw (" + num(mid / low) + " times its fundamental; " + num(mid0 / low0) + " at AMOUNT 0)");
            const double hz = peakHz(o.l, f * std::round(1000 / f), 0.3, 1.3);
            check(std::fabs(cents(hz, f * std::round(1000 / f))) < 5, "  its partials the key's");
        }
        Knobs fed = k; fed.fed = true;
        const Out o = play(CROSS, &vowel, 57, fed, 7, [](double t) { return saw(300, t); });
        check(between(o.l, 850, 1150, 0.3, 1.3) > 4 * between(o.l, 250, 550, 0.3, 1.3) && std::fabs(cents(peakHz(o.l, 900, 0.3, 1.3), 900)) < 5, "  fed another operator, that is the tone (its third partial, 900 Hz, the loudest)");
        Knobs loud = k, soft = k; loud.dens = 100; soft.dens = 0;
        const double a = rms(play(CROSS, &vowel, 57, loud).l, 0.5, 1.4), b = rms(play(CROSS, &vowel, 57, soft).l, 0.5, 1.4), v = rms(vowel.data->floats(), 0.5, 1.4);
        check(a / v > 0.7 && a / v < 4 && b / v > 0.7 && b / v < 4, "  about as loud as the sample, at either end of DETAIL (" + num(a / v) + ", " + num(b / v) + ")");
    }
    for (const int model : { HOLD, CROSS }) {
        double top = 0; long mem = 0; bool same = true;
        for (int bits = 0; bits < 128; ++bits) for (const int n : { 12, 127 }) {
            Knobs q; q.secs = 0.2; q.pos = bits & 1; q.y = float(bits >> 1 & 1); q.z = float(bits >> 2 & 1); q.dens = 100.f * (bits >> 3 & 1); q.pw = 100.f * (bits >> 4 & 1); q.cons = 100.f * (bits >> 5 & 1); q.fed = bits >> 6 & 1; q.down = 0.1;
            const Out o = play(model, &vowel, n, q, 3, [](double t) { return 3 * std::sin(700 * t); }), p = play(model, &vowel, n, q, 3, [](double t) { return 3 * std::sin(700 * t); });
            top = std::max(top, peak(o.l)); mem += o.asked; same &= o.l == p.l;
        }
        check(top < 4.5 && mem == 0 && same, std::string(model == HOLD ? "HOLD" : "CROSS") + ": every corner bounded (" + num(top) + "), the same twice, no memory asked for");
    }

    // ================================================================ GRANULAR
    {
        const float back = knobFor(fxl::granularBack, 0.25 * SR), size = knobFor(fxl::granularSize, 0.1 * SR);
        const float rate = float(100 * std::log(40.0) / std::log(200.0)); // forty a second, each a tenth: four deep
        const float clean[7] = { back, size, rate, 50, 0, 0, 0 };
        const auto in = sound(3, [](double t) { return 0.3 * (std::sin(2 * M_PI * 330 * t) + std::sin(2 * M_PI * 77 * t * (1 + t))); });
        Fx1 f; Out o; f.run(clean, in, o);
        double best = 0; int lag = 0;
        for (int d = 11900; d < 12200; ++d) { double e = 0, c = 0; for (size_t i = 96000; i < 120000; ++i) { e += double(o.l[i]) * o.l[i]; c += double(o.l[i]) * in[i - size_t(d)]; } const double q = c / std::sqrt(e + 1e-20); if (q > best) { best = q; lag = d; } }
        double err = 0, sig = 0; for (size_t i = 96000; i < 120000; ++i) { err += std::pow(double(o.l[i]) - in[i - size_t(lag)], 2); sig += std::pow(double(in[i - size_t(lag)]), 2); }
        check(10 * std::log10(err / sig) < -35, "GRANULAR, nothing asked: a clean delay of " + num(1000 * lag / SR) + " ms (" + num(10 * std::log10(err / sig)) + " dB apart)");
        const auto a4 = sound(3, [](double t) { return 0.4 * std::sin(2 * M_PI * 440 * t); });
        for (const int st : { -12, 7, 12, 24 }) {
            const float p[7] = { 30, 70, 70, 50 + float(st) / 0.48f, 0, 0, 0 };
            Fx1 g; Out q; g.run(p, a4, q);
            const double want = 440 * std::pow(2.0, st / 12.0), hz = centre(q.l, want);
            check(std::fabs(cents(hz, want)) < 20, "  PITCH " + std::to_string(st) + ": 440 Hz comes out at " + num(hz) + ", " + num(want) + " wanted");
        }
        // the level: noise in, over the knobs
        uint32_t s = 1;
        const auto noise = sound(4, [&](double) { s = s * 1664525u + 1013904223u; return 0.2 * double(int32_t(s)) / 2147483648.0; });
        double lo = 1e9, hi = 0;
        for (const float sz : { 40.f, 100.f }) for (const float d : { 80.f, 100.f }) for (const float sp : { 0.f, 50.f, 100.f }) {
            const float p[7] = { 40, sz, d, 50, sp, 0, 0 };
            Fx1 g; Out q; g.run(p, noise, q);
            const double r = std::sqrt((std::pow(rms(q.l, 2, 4), 2) + std::pow(rms(q.r, 2, 4), 2)) / 2) / rms(noise, 2, 4);
            lo = std::min(lo, r); hi = std::max(hi, r);
        }
        check(hi / lo < 2.2 && hi < 1.6, "  the level steady over SIZE, DENSITY and SPREAD (" + num(lo) + " to " + num(hi) + " of the track's)");
        // FREEZE: silence after it, the cloud goes on, and nothing of what comes in is heard
        float hold[7] = { 30, 70, 80, 50, 60, 0, 0 };
        Fx1 z; Out q; z.run(hold, a4, q); hold[6] = 1;
        z.run(hold, sound(10, [](double) { return 0; }), q);
        const double first = rms(q.l, 4, 5), last = rms(q.l, 11.5, 12.9);
        check(last > 0.05 && last / first > 0.6 && last / first < 1.7, "  FREEZE: ten seconds of silence in, the cloud as loud as it was (" + num(first) + ", " + num(last) + ")");
        double step = 0; for (size_t i = size_t(2.9 * SR); i < q.l.size(); ++i) if (const double e = std::fabs(q.l[i] - q.l[i - 1]); e > step) step = e;
        check(step < 0.12, "  and no click going in or after (the largest step " + num(step) + ")");
        // FEEDBACK at its end, over everything
        double top = 0; long mem = 0; bool same = true;
        const auto rough = sound(2, [&](double t) { s = s * 1664525u + 1013904223u; return (std::fmod(t, 0.3) < 0.001 ? 4 : 0.8) * (0.5 * double(int32_t(s)) / 2147483648.0 + 0.5 * std::sin(2 * M_PI * 50 * t)); });
        for (int bits = 0; bits < 128; ++bits) {
            float p[7]; for (int i = 0; i < 6; ++i) p[i] = 100.f * (bits >> i & 1);
            p[6] = float(bits >> 6 & 1);
            Fx1 g, h; Out x, y; g.run(p, rough, x); h.run(p, rough, y, 37);
            p[6] = 1 - p[6];
            g.run(p, rough, x); h.run(p, rough, y, 200);
            top = std::max(top, std::max(peak(x.l), peak(x.r))); mem += g.asked;
            same &= x.l == y.l && x.r == y.r;
        }
        check(top < 16, "  every corner of the seven knobs bounded under noise, clicks and bass (" + num(top) + ")");
        check(same, "  the same twice, whatever the size of the blocks");
        check(mem == 0, "  no memory asked for as it plays");
        const float tail[7] = { 40, 60, 80, 50, 60, 100, 0 };
        Fx1 t; Out u; t.run(tail, rough, u); t.run(tail, sound(30, [](double) { return 0; }), u);
        check(rms(u.l, 30, 32) < rms(u.l, 2, 4), "  FEEDBACK 100 does not run away once the track stops (" + num(rms(u.l, 2, 4)) + ", then " + num(rms(u.l, 30, 32)) + ")");
    }

    // ================================================================ through the engine
    {
        library();
        const std::string three = std::string(",") + OFF + "," + OFF + "," + OFF, n = note(0, 57, 28);
        const long first = render(song(std::string(OFF) + three, n), 0.5).asked; // (the engine's own, the first time it runs in a program)
        std::printf("     (an empty song asks %ld times the first time)\n", first);
        const Out w = render(song(op(WAVES, ",\"table\":\"BASICS\",\"pos\":0,\"posY\":90,\"dens\":80,\"detune\":0,\"snap\":0") + three, n), 3);
        check(std::fabs(cents(peakHz(w.l, hzOf(57), 1, 2.5), hzOf(57))) < 5 && rms(w.l, 1, 2.5) > 0.005, "in a song: WAVE PARTICLES reads its set and plays the key");
        const Out s = render(song(op(PARTICLES, ",\"sample\":\"CHOIR AAH\",\"posY\":100,\"dens\":80,\"snap\":100") + three, n), 3);
        double apart = 0; for (size_t i = 0; i < s.l.size(); ++i) apart = std::max(apart, double(std::fabs(s.l[i] - s.r[i])));
        check(rms(s.l, 1, 2.5) > 0.005 && apart > 0.01, "  PARTICLES in stereo through the voice (" + num(rms(s.l, 1, 2.5)) + ")");
        // PAIR AND TWO, A into B: A, a 300 Hz wave, is CROSS's tone
        const std::string x = ",\"sample\":\"CHOIR AAH\",\"table\":\"BASICS\",\"pw\":0,\"pos\":40,\"posY\":10,\"dens\":60";
        const Out own = render(song(op(CROSS, x) + three, n), 3);
        const std::string tone = "{\"type\":\"OSC\",\"wave\":2,\"level\":100,\"fixed\":1,\"hz\":300,\"env\":{\"a\":1,\"d\":10,\"s\":100,\"r\":100}},";
        const Out fed = render(song(tone + op(CROSS, x) + "," + OFF + "," + OFF, n, "", 5), 3);
        check(at(fed.l, 600, 1, 2.5) > 10 * at(own.l, 600, 1, 2.5) && rms(own.l, 1, 2.5) > 0.003, "  CROSS takes the operator that feeds it as its tone");
        const std::string pluck = "{\"type\":\"PLUCK\",\"wave\":0,\"level\":90,\"pos\":90,\"env\":{\"a\":1,\"d\":900,\"s\":0,\"r\":400}}" + three;
        const Out dry = render(song(pluck, note(0, 57, 2)), 3), wet = render(song(pluck, note(0, 57, 2), "{\"type\":\"BEATLAB\",\"p\":[50,33,100,10,25,48,0,7,0,42,60,60,70,75,50,60,0],\"mix\":100}"), 3);
        const Out four = render(song(pluck, note(0, 57, 2), "{\"type\":\"BEATLAB\",\"p\":[50,33,100,10,25,48,0,7,0,42,60,60,70,75],\"mix\":100}"), 3);
        check(rms(wet.l, 1.5, 2.5) > 3 * rms(dry.l, 1.5, 2.5), "  Beatlab Grain on the track: heard after the pluck is gone");
        check(rms(four.l, 0.3, 2) > 1e-4, "  written with four settings, the rest are its own (it is not frozen)");
        check(w.asked == 0 && s.asked == 0 && own.asked == 0 && fed.asked == 0 && wet.asked == 0, "  no memory asked for on the audio thread");
    }
    std::printf(failures ? "%d FAILED\n" : "all passed\n", failures);
    return failures ? 1 : 0;
}
