// A kind's models by themselves (docs/WILD.md, docs/HANDS.md): one note to a WAV, or measured, without a song or an engine. WILD's,
// unless another kind's name comes first: build/s88wild HAND play SURDO out.wav
//   build/s88wild net '{"slots": [...]}'|FILE out.wav [note=60 secs=2 hold=1.5 vel=0.8 seed=3 x= y= z=]
//   build/s88wild play MODEL out.wav [note=60 secs=2 hold=1.5 vel=0.8 bpm=120 pos= posY= posZ= dens= detune= snap= cons= damp= breath= sub= sus= key=0..11 feed=HZ]
//   build/s88wild song song.json out.wav SECS       a whole song through the engine (run from the repository's root)
//   build/s88wild fuzz [rounds]     every model at chance settings, moved and pushed at chance: nothing breaks
//   build/s88wild cost              each model's time a sample
#include "../../tests/NetPlay.h"
#include "../../src/stellate88/Kinds.h"
#include "../../src/stellate88/Model.h"
#include "../../src/stellate88/Studio.h"
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <fstream>
#include <map>
#include <sstream>
#include <string>
#include <vector>
using namespace s88;
namespace {
constexpr double SR = 48000;
struct Note {
    kind::State st;
    alignas(16) float buf[kind::memLen];
    Op op;
    kind::Ctl c;
    uint64_t now = 0;
    void begin(int model, double note, float vel, double bpm, uint32_t seed) {
        op.wave = model;
        c.op = &op; c.wave = model; c.note = int(note); c.key = c.hz = 440 * std::pow(2, (note - 69) / 12); c.sr = SR; c.bpm = bpm; c.vel = vel; c.env = 1; c.seed = seed;
        knobs();
        kind::noteOn(st, buf, c);
    }
    void knobs() { c.pos = kind::clip(op.pos / 127, 0, 1); c.posY = kind::clip(op.posY / 127, 0, 1); c.posZ = kind::clip(op.posZ / 127, 0, 1); }
    template <class F> void run(int n, bool held, F feed, std::vector<float>& L, std::vector<float>& R) {
        knobs();
        c.n = n; c.held = held; c.now = now;
        kind::control(st, buf, c);
        for (int i = 0; i < n; ++i) {
            float side = 0;
            kind::Mem m { buf, st.st };
            m.side = &side;
            const float y = st.tick(m, feed(now + uint64_t(i)));
            L.push_back(y - side); R.push_back(y + side);
        }
        now += uint64_t(n);
    }
};
void wav(const char* path, const std::vector<float>& L, const std::vector<float>& R) {
    std::ofstream f(path, std::ios::binary);
    auto u32 = [&](uint32_t v) { f.write(reinterpret_cast<const char*>(&v), 4); };
    auto u16 = [&](uint16_t v) { f.write(reinterpret_cast<const char*>(&v), 2); };
    const auto n = uint32_t(L.size() * 4);
    f.write("RIFF", 4); u32(36 + n); f.write("WAVEfmt ", 8); u32(16); u16(1); u16(2); u32(uint32_t(SR)); u32(uint32_t(SR) * 4); u16(4); u16(16); f.write("data", 4); u32(n);
    for (size_t i = 0; i < L.size(); ++i) for (float v : { L[i], R[i] }) u16(uint16_t(int16_t(std::lround(kind::clip(v, -1, 1) * 32767))));
}
int modelOf(const kind::Def& d, const std::string& n) { for (int i = 0; i < d.nModels; ++i) if (n == d.models[i].name) return i; return -1; }
}
int main(int argc, char** argv) {
    int type = OP_WILD;
    if (argc > 1) for (int i = OP_PHYS; i < OP_TYPE_COUNT; ++i) if (!std::strcmp(argv[1], OP_TYPE_NAMES[i])) { type = i; --argc; ++argv; break; }
    const kind::Def& d = *kind::defOf(type);
    const std::string what = argc > 1 ? argv[1] : "";
    if (what == "play" && argc > 3) {
        std::map<std::string, double> a;
        for (int i = 4; i < argc; ++i) if (const char* q = std::strchr(argv[i], '=')) a[std::string(static_cast<const char*>(argv[i]), q)] = std::atof(q + 1);
        auto get = [&](const char* k, double v) { return a.count(k) ? a[k] : v; };
        static Note n;
        applyTypeDefaults(n.op, type);
        Op& o = n.op;
        o.pos = float(get("pos", o.pos)); o.posY = float(get("posY", o.posY)); o.posZ = float(get("posZ", o.posZ)); o.dens = float(get("dens", o.dens)); o.detune = float(get("detune", o.detune));
        o.snap = float(get("snap", o.snap)); o.cons = float(get("cons", o.cons)); o.damp = float(get("damp", o.damp)); o.breath = float(get("breath", o.breath)); o.sub = float(get("sub", o.sub)); o.env.s = float(get("sus", o.env.s));
        const int m = modelOf(d, argv[2]);
        if (m < 0) { std::printf("no model %s\n", argv[2]); return 1; }
        const double secs = get("secs", 2), hold = get("hold", 1.5), feed = get("feed", 0);
        n.c.fed = feed > 0; n.c.root = int(get("key", 0));
        n.begin(m, get("note", 60), float(get("vel", 0.8)), get("bpm", 120), uint32_t(get("seed", 1)) * 2654435761u + 1);
        std::vector<float> L, R;
        while (double(L.size()) < secs * SR) n.run(32, double(L.size()) < hold * SR, [&](uint64_t t) { return feed > 0 ? float(std::sin(2 * M_PI * feed * double(t) / SR) * std::exp(-3 * double(t) / SR)) : 0.f; }, L, R);
        wav(argv[3], L, R);
        double e = 0, p = 0;
        for (size_t i = 0; i < L.size(); ++i) { e += 0.5 * (double(L[i]) * L[i] + double(R[i]) * R[i]); p = std::max(p, double(std::max(std::fabs(L[i]), std::fabs(R[i])))); }
        std::printf("%s rms %.3f peak %.3f\n", argv[2], std::sqrt(e / double(L.size())), p);
        return 0;
    }
    if (what == "net" && argc > 3) { // a patch of units (docs/MODELLER-GUIDE.md), as text or a file of it
        std::map<std::string, double> a;
        for (int i = 4; i < argc; ++i) if (const char* q = std::strchr(argv[i], '=')) a[std::string(static_cast<const char*>(argv[i]), q)] = std::atof(q + 1);
        auto get = [&](const char* k, double v) { return a.count(k) ? a[k] : v; };
        std::string j = argv[2]; if (j[0] != '{') { std::ifstream f(j); std::stringstream b; b << f.rdbuf(); j = b.str(); }
        NetPlay n(j); if (!n.ok) { std::printf("%s\n", n.why.c_str()); return 1; }
        n.note(get("note", 60), float(get("vel", .8)), uint32_t(get("seed", 3)));
        n.c.knob[0] = float(get("x", 0)); n.c.knob[1] = float(get("y", 0)); n.c.knob[2] = float(get("z", 0));
        const double hold = get("hold", 1.5), secs = get("secs", 2);
        const auto t0 = std::chrono::steady_clock::now();
        const auto y = n.play(secs, [&](double t) { n.c.held = t < hold; });
        const double ns = std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count() * 1e9 / double(y.size() / 2);
        std::vector<float> L, R; double e = 0, p = 0; bool bad = false;
        for (size_t i = 0; i < y.size(); i += 2) { L.push_back(y[i]); R.push_back(y[i + 1]); e += .5 * (double(y[i]) * y[i] + double(y[i + 1]) * y[i + 1]); p = std::max(p, double(std::max(std::fabs(y[i]), std::fabs(y[i + 1])))); bad = bad || !std::isfinite(y[i] + y[i + 1]); }
        wav(argv[3], L, R);
        std::printf("rms %.3f peak %.3f, %.0f ns a sample%s\n", std::sqrt(e / double(L.size())), p, ns, bad || n.run.broken() ? ", BROKEN" : "");
        return 0;
    }
    if (what == "song" && argc > 4) {
        auto read = [](const std::string& f) { std::ifstream i(f, std::ios::binary); std::stringstream b; b << i.rdbuf(); return b.str(); };
        const std::string lj = read("ui/samples.json"), lw = read("ui/samples.wav"), tj = read("ui/tables.json"), tw = read("ui/tables.wav");
        Studio st;
        st.prepare(SR, 256);
        st.loadLibrary(lj, reinterpret_cast<const uint8_t*>(lw.data()), lw.size());
        st.loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
        st.setSong(read(argv[2]), true);
        st.setTransport(1, 0, 0, 100);
        std::vector<float> l(256), r(256), L, R;
        st.engine().process(l.data(), r.data(), nullptr, 256); // (stopped, it takes the song's tempo at once; begun playing, it glided there from 120)
        st.command({ Command::Play });
        double e = 0, p = 0;
        int bad = 0;
        const auto t0 = std::chrono::steady_clock::now();
        while (double(L.size()) < std::atof(argv[4]) * SR) { st.engine().process(l.data(), r.data(), nullptr, 256); st.idle(); L.insert(L.end(), l.begin(), l.end()); R.insert(R.end(), r.begin(), r.end()); }
        const double took = std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count();
        for (size_t i = 0; i < L.size(); ++i) { if (!std::isfinite(L[i] + R[i])) ++bad; e += 0.5 * (double(L[i]) * L[i] + double(R[i]) * R[i]); p = std::max(p, double(std::max(std::fabs(L[i]), std::fabs(R[i])))); }
        wav(argv[3], L, R);
        std::printf("rms %.3f peak %.3f, %d not finite, %.0f%% of real time\n", std::sqrt(e / double(L.size())), p, bad, 100 * took / (double(L.size()) / SR));
        return bad > 0;
    }
    if (what == "fuzz") {
        const int rounds = argc > 2 ? std::atoi(argv[2]) : 200;
        kind::Rng r { 12345 };
        int bad = 0;
        static Note n;
        for (int m = 0; m < d.nModels; ++m) {
            double worst = 0;
            for (int k = 0; k < rounds; ++k) {
                n = Note {};
                applyTypeDefaults(n.op, type);
                const auto dice = [&](float top) { const float u = r.uni(); return u < 0.2f ? 0.f : u > 0.8f ? top : r.uni() * top; };
                const auto all = [&] { Op& o = n.op; o.pos = dice(127); o.posY = dice(127); o.posZ = dice(127); for (float* q : { &o.dens, &o.detune, &o.snap, &o.cons, &o.damp, &o.breath, &o.sub }) *q = dice(100); };
                all();
                n.c.fed = r.uni() < 0.3f;
                n.begin(m, r.uni() < 0.1f ? 127 : r.uni() * 127, dice(1), 20 + r.uni() * 280, r.next());
                std::vector<float> L, R;
                const float size = r.uni() < 0.3f ? 0.f : r.uni() < 0.1f ? 1000.f : r.uni() * 8;
                for (int b = 0; b < 750; ++b) { // half a second
                    if (r.uni() < 0.02f) all();
                    if (r.uni() < 0.01f) { n.c.hz = n.c.key = 8 * std::pow(2.0, double(r.uni()) * 11); }
                    n.run(1 + int(r.uni() * 63), r.uni() < 0.97f, [&](uint64_t) { return size * r.bi(); }, L, R);
                }
                for (size_t i = 0; i < L.size(); ++i) {
                    if (!std::isfinite(L[i]) || !std::isfinite(R[i])) { ++bad; std::printf("%s: not a number, round %d sample %zu\n", d.models[m].name, k, i); break; }
                    worst = std::max(worst, double(std::max(std::fabs(L[i]), std::fabs(R[i]))));
                }
            }
            if (worst > 4) ++bad;
            std::printf("%-10s largest %.2f\n", d.models[m].name, worst);
        }
        std::printf(bad ? "FAIL %d\n" : "ok, none broke\n", bad);
        return bad ? 1 : 0;
    }
    if (what == "cost") {
        static Note n;
        for (int m = 0; m < d.nModels; ++m) for (int most = 0; most < 2; ++most) {
            n = Note {};
            applyTypeDefaults(n.op, type);
            n.op.dens = most ? 100 : 20; n.op.posZ = most ? 100 : 30;
            n.begin(m, 60, 0.8f, 120, 7);
            std::vector<float> L, R;
            L.reserve(200000); R.reserve(200000);
            double best = 1e9; // (the quickest of forty stretches: a busy machine only ever adds)
            for (int k = 0; k < 40; ++k) {
                const auto t0 = std::chrono::steady_clock::now();
                for (int b = 0; b < 75; ++b) n.run(32, true, [](uint64_t) { return 0.f; }, L, R);
                best = std::min(best, std::chrono::duration<double, std::nano>(std::chrono::steady_clock::now() - t0).count() / (75 * 32));
            }
            std::printf("%-10s %s %5.0f ns a sample\n", d.models[m].name, most ? "most " : "usual", best);
        }
        return 0;
    }
    std::printf("s88wild play|fuzz|cost\n");
    return 1;
}
