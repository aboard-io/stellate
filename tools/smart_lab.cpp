// THE SMART MIX LAB: does it work? SMART MIX's own test used to ask SMART MIX's own rule, so it passed whatever came out.
// Here the judge shares nothing with the mixer: the whole song is played, not the mixer's passages, through the
// tests' meter (tests/Loudness.h), not the mixer's (SmartListen.cpp), and a hearing model the mixer never sees
// says how much of each part comes through the others.
//   build/s88smartlab [--jobs 4] [--secs 90] [--profiles corpus.json] [--json out.jsonl] song.json ...
// Each song mixed two ways, by the notes alone and by ear, and judged:
//   lands     how far each part is from the place SMART MIX says it gave it (the middle one taken off)
//   passage   how far what it heard in its passages is from the whole song
//   scramble  every fader thrown up to 12 dB either way, mixed again: how far the balance is from the first answer
//   again     mixed twice: what the second run still moves
//   master    the output against the loudness asked for
//   heard     how much of each part comes through (1: as if alone), both ears counted; buried: under a tenth. A part doubled
//             left and right is one part, and one that never sounds is none
//   plain     by ear, with nothing let through (SmartClear.h): what its EQ and its lifts are worth
// The limits were written down before the mixer was (docs/SMART-MIX.md). Exit 1 when one is missed.
#include "../src/stellate88/SmartListen.h"
#include "../src/stellate88/SmartMix.h"
#include "../src/stellate88/Studio.h"
#include "../tests/Loudness.h"
#include <algorithm>
#include <array>
#include <atomic>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <fstream>
#include <map>
#include <mutex>
#include <random>
#include <sstream>
#include <pthread.h>

using namespace s88;
namespace {
constexpr double SR = 48000;
constexpr int B = 512;
std::string lj, lw, tj, tw;
std::string readFile(const std::string& p) { std::ifstream f(p, std::ios::binary); std::stringstream s; s << f.rdbuf(); return s.str(); }
std::unique_ptr<Studio> fresh() {
    auto st = std::make_unique<Studio>();
    st->loadLibrary(lj, reinterpret_cast<const uint8_t*>(lw.data()), lw.size());
    st->loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
    st->prepare(SR, B);
    return st;
}
double at(std::vector<double> v, double q) { if (v.empty()) return 0; std::sort(v.begin(), v.end()); return v[size_t(q * double(v.size() - 1) + 0.5)]; }

// how much of each part comes through the others. In each third of an octave and each 85 ms, a part's loudness beside
// the rest is what it adds to them, (part + rest)^0.23 - rest^0.23, against what it would be alone (the shape of
// Moore and Glasberg's partial loudness, with a plain spread of masking to the bands above and below)
struct Hearing {
    static constexpr size_t N = 4096;
    static constexpr int NB = 27; // 50 Hz to 16 kHz
    int nt;
    std::vector<std::vector<float>> buf[2];
    std::vector<int> unit; // (a double: what it doubles)
    std::vector<double> alone, through;
    std::vector<double> win;
    int edge[NB + 1];
    explicit Hearing(const std::vector<int>& u) : nt(int(u.size())), unit(u), alone(u.size()), through(u.size()), win(N) {
        for (auto& b : buf) b.resize(u.size());
        for (size_t i = 0; i < N; ++i) win[i] = 0.5 - 0.5 * std::cos(2 * M_PI * double(i) / N);
        for (int b = 0; b <= NB; ++b) edge[b] = std::max(b ? edge[b - 1] + 1 : 3, int(45 * std::pow(2.0, b / 3.0) * N / SR));
    }
    void push(int t, const float* L, const float* R, int n) { for (int i = 0; i < n; ++i) { buf[0][size_t(t)].push_back(L[i]); buf[1][size_t(t)].push_back(R[i]); } }
    void frame() { if (nt > 0 && buf[0][0].size() >= N) { ear(buf[0]); ear(buf[1]); } }
    void ear(std::vector<std::vector<float>>& buf) {
        std::vector<std::array<double, NB>> e(static_cast<size_t>(nt));
        std::array<double, NB> sum {};
        std::vector<std::complex<double>> a(N);
        for (int t = 0; t < nt; ++t) {
            for (size_t i = 0; i < N; ++i) a[i] = buf[size_t(t)][i] * win[i];
            buf[size_t(t)].clear();
            meas::fft(a);
            std::array<double, NB> p {};
            for (int b = 0; b < NB; ++b) for (int k = edge[b]; k < edge[b + 1] && k < int(N / 2); ++k) p[size_t(b)] += std::norm(a[size_t(k)]) / double(N * N);
            for (int b = 0; b < NB; ++b) { // (a third of an octave up 8 dB down, a third down 20)
                double x = 0;
                for (int c = 0; c < NB; ++c) x += p[size_t(c)] * std::pow(10.0, -(b > c ? 0.8 * (b - c) : 2.0 * (c - b)));
                e[size_t(unit[size_t(t)])][size_t(b)] += x; sum[size_t(b)] += x;
            }
        }
        constexpr double floor = 1e-8; // (what is too quiet to matter: -80 dBFS a band)
        for (int t = 0; t < nt; ++t) for (int b = 0; b < NB; ++b) {
            const double x = e[size_t(t)][size_t(b)], rest = std::max(0.0, sum[size_t(b)] - x) + floor;
            alone[size_t(t)] += std::pow(x + floor, 0.23) - std::pow(floor, 0.23);
            through[size_t(t)] += std::pow(x + rest, 0.23) - std::pow(rest, 0.23);
        }
    }
};

struct Verdict { std::vector<int> unit; std::vector<double> lufs, clear; double master = 0; };
Verdict judge(const Json& doc, double secsMost) {
    auto st = fresh();
    Json d = doc;
    const Song s = songFromJson(d);
    int bars = 0;
    for (const Section& x : s.sections) bars += std::max(1, x.repeat) * std::max(1, x.bars);
    { Json l = Json::array(); l.push(0); l.push(bars); d.set("loop", l); }
    st->setSong(d, true);
    st->setTransport(1, 0, 0, -1);
    Engine& e = st->engine();
    std::vector<float> L(B), R(B), sb(size_t(Engine::stemCount) * 2 * B);
    e.setStems(sb.data(), B);
    const int nt = s.nTracks;
    for (int b = 0; b < int(SR / B); ++b) { e.process(L.data(), R.data(), nullptr, B); st->idle(); }
    st->command({ Command::Play });
    std::vector<meas::LoudnessMeter> m(static_cast<size_t>(nt), meas::LoudnessMeter { SR });
    meas::LoudnessMeter out(SR);
    std::vector<int> unit(static_cast<size_t>(nt)); // (the same notes in every pattern, at two sides)
    auto notes = [&](int t) { std::string k; const Json& ps = doc["tracks"][size_t(t)]["patterns"]; size_t n = 0; for (const Json& p : ps.items()) { k += "|"; for (const Json& q : p["notes"].items()) { k += q["s"].dump() + "," + q["n"].dump() + ";"; ++n; } } return n ? k : std::string(); };
    for (int t = 0; t < nt; ++t) {
        unit[size_t(t)] = t;
        const std::string mine = notes(t);
        for (int u = 0; u < t && !mine.empty(); ++u) if (unit[size_t(u)] == u && s.tracks[size_t(t)].mode != MODE_DRUMS && notes(u) == mine) { unit[size_t(t)] = u; break; }
    }
    Hearing h(unit);
    const double secs = std::min(secsMost, bars * 240 / std::max(20.0, double(s.bpm)));
    for (int b = 0; b < int(secs * SR / B); ++b) {
        e.process(L.data(), R.data(), nullptr, B);
        if (b % 8 == 0) st->idle();
        for (int t = 0; t < nt; ++t) {
            float *l = &sb[size_t(2 * t) * B], *r = &sb[size_t(2 * t + 1) * B];
            double g = 1; // (a bus's fader, as SMART MIX counts it)
            if (const int o = s.outOf(s.tracks[size_t(t)]); o > 0) g = s.buses[size_t(o - 1)].mute ? 0 : s.buses[size_t(o - 1)].level / 100.0;
            if (g != 1) for (int i = 0; i < B; ++i) { l[i] *= float(g); r[i] *= float(g); }
            m[size_t(t)].push(l, r, B); h.push(t, l, r, B);
        }
        out.push(L.data(), R.data(), B);
        h.frame();
    }
    Verdict v;
    for (int t = 0; t < nt; ++t) { v.lufs.push_back(m[size_t(t)].result().integrated); const size_t u = size_t(unit[size_t(t)]); v.clear.push_back(h.alone[u] > 0 ? h.through[u] / h.alone[u] : 0); }
    v.unit = unit;
    v.master = out.result().integrated;
    return v;
}
Json mixed(const Json& doc, const Json& opts, bool ear, Json* rep, double* secs = nullptr) {
    auto st = fresh();
    st->setSong(doc, true);
    const Json d = st->song();
    const auto t0 = std::chrono::steady_clock::now();
    const Json r = ear ? smart::smartMixHeard(*st, d, opts) : smart::smartMix(songFromJson(d), d, opts);
    if (secs) *secs = std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count();
    Json x = d;
    smart::applyOps(x, r["ops"]);
    if (rep) *rep = r["report"];
    return x;
}
std::vector<double> rel(const std::vector<double>& a, const std::vector<double>& b, const std::vector<char>& on) { // a - b, its middle off
    std::vector<double> d;
    for (size_t k = 0; k < a.size(); ++k) if (on[k]) d.push_back(a[k] - b[k]);
    const double m = at(d, 0.5);
    for (double& x : d) x = std::fabs(x - m);
    return d;
}
} // namespace

int main(int argc, char** argv) {
    int jobs = 4; double secs = 90; std::string out;
    std::vector<std::string> files;
    std::map<std::string, Json> profs;
    bool quick = false;
    for (int a = 1; a < argc; ++a) {
        const std::string x = argv[a];
        if (x == "--jobs") jobs = std::atoi(argv[++a]); else if (x == "--secs") secs = std::atof(argv[++a]); else if (x == "--json") out = argv[++a];
        else if (x == "--quick") quick = true;
        else if (x == "--profiles") { const Json c = Json::parse(readFile(argv[++a])); for (const Json& e : c.items()) profs[e["file"].str("")] = e["smart"]; }
        else files.push_back(x);
    }
    const std::string ui = S88_UI_DIR;
    lj = readFile(ui + "/samples.json"); lw = readFile(ui + "/samples.wav"); tj = readFile(ui + "/tables.json"); tw = readFile(ui + "/tables.wav");
    std::map<std::string, std::vector<double>> all;
    std::map<std::string, std::vector<std::string>> worst;
    std::vector<std::string> lines(files.size());
    std::mutex mu;
    std::atomic<size_t> next { 0 };
    auto work = [&] {
        for (size_t i; (i = next++) < files.size();) {
            const std::string base = files[i].substr(files[i].rfind('/') + 1);
            bool ok = false;
            const Json doc = Json::parse(readFile(files[i]), &ok);
            if (!ok || !doc["tracks"].isArray() || doc["tracks"].size() < 2) continue;
            const Json opts = profs.count(base) ? profs[base] : Json::object();
            Json line = Json::object(); line.set("file", base);
            std::map<std::string, std::vector<double>> got;
            auto arm = [&](const std::string& name, bool ear, bool brief = false) {
                Json rep; double took = 0;
                Json op = opts; if (name == "plain") op.set("clear", 0);
                const Json x = mixed(doc, op, ear, &rep, &took);
                const Verdict v = judge(x, secs);
                std::vector<double> want, heard; std::vector<char> on;
                Json rows = Json::array();
                for (size_t t = 0; t < v.lufs.size(); ++t) {
                    const Json& r = rep["tracks"][t];
                    on.push_back(r["target"].isNumber() && v.lufs[t] > -60 && r["why"].str("") != "at the top");
                    want.push_back(r["target"].num(0)); heard.push_back(r["loudnessAfter"].num(0));
                    Json q = Json::object(); q.set("name", r["name"]); q.set("role", r["role"]); q.set("why", r["why"]); q.set("lufs", v.lufs[t]); q.set("want", want.back()); q.set("clear", v.clear[t]); q.set("level", r["levelAfter"]);
                    q.set("eq", r["eq"]); q.set("raise", r["raise"].num(0)); q.set("sii", r["clear"]);
                    rows.push(q);
                    if (r["target"].isNumber() && v.lufs[t] > -60 && v.unit[t] == int(t)) { if (r["role"].str("") == "VOICE" || (r["role"].str("") == "LEAD" && r["behind"].num(0) == 0)) got[name + ".tune"].push_back(v.clear[t]); got[name + ".clear"].push_back(v.clear[t]); got[name + ".buried"].push_back(v.clear[t] < 0.1); }
                }
                got[name + ".lands"] = rel(v.lufs, want, on);
                if (ear) got[name + ".passage"] = rel(v.lufs, heard, on);
                got[name + ".master"].push_back(std::fabs(v.master - opts["target"].num(-14)));
                got[name + ".secs"].push_back(took);
                line.set(name, rows); line.set(name + "Master", v.master);
                if (quick || brief) return;
                // again, and scrambled
                Json rep2; mixed(x, opts, ear, &rep2);
                for (size_t t = 0; t < rep2["tracks"].size(); ++t) if (on[t]) got[name + ".again"].push_back(std::fabs(rep2["tracks"][t]["moved"].num(0)));
                Json y = doc;
                std::mt19937 rng(unsigned(1 + i));
                for (size_t t = 0; t < y["tracks"].size(); ++t) { // (a LEVEL lane is the fader while it holds: they go together, or it is another song)
                    Json& tr = y.find("tracks")->at(t);
                    std::vector<Json*> lanes;
                    double top = 0;
                    if (Json* ps = tr.find("patterns")) for (size_t p = 0; p < ps->size(); ++p) if (Json* ls = ps->at(p).find("lanes")) for (size_t l = 0; l < ls->size(); ++l) if (ls->at(l)["dst"].str("") == "LEVEL") { lanes.push_back(&ls->at(l)); for (const Json& v : ls->at(l)["vals"].items()) top = std::max(top, v.num(0)); }
                    const double room = top > 0 ? 20 * std::log10(127 / top) : 12;
                    const double g = std::pow(10, std::uniform_real_distribution<double>(-12, std::min(12.0, room))(rng) / 20);
                    tr.set("level", std::clamp(tr["level"].num(80) * g, 1.0, 200.0));
                    for (Json* l : lanes) { Json v = Json::array(); for (const Json& q : (*l)["vals"].items()) v.push(q.num(-1) < 0 ? Json(-1) : Json(int(std::lround(q.num(0) * g)))); l->set("vals", v); }
                }
                const Verdict w = judge(mixed(y, opts, ear, nullptr), secs);
                got[name + ".scramble"] = rel(w.lufs, v.lufs, on);
                if (ear) { size_t k = 0; for (size_t t = 0; t < on.size(); ++t) if (on[t]) { const double x = got[name + ".scramble"][k++]; if (x > 0.4) std::fprintf(stderr, "  scramble %s %s %.2f level %.1f -> %.1f\n", base.c_str(), rep["tracks"][t]["name"].str("").c_str(), x, doc["tracks"][t]["level"].num(0), y["tracks"][t]["level"].num(0)); } }
            };
            arm("notes", false, true);
            arm("plain", true, true);
            arm("ear", true);
            { const Verdict v = judge(doc, secs); Json rows = Json::array(); for (size_t t = 0; t < v.lufs.size(); ++t) { Json q = Json::object(); q.set("lufs", v.lufs[t]); q.set("clear", v.clear[t]); rows.push(q); if (v.lufs[t] > -60 && v.unit[t] == int(t)) { got["made.clear"].push_back(v.clear[t]); got["made.buried"].push_back(v.clear[t] < 0.1); } } line.set("made", rows); }
            std::lock_guard<std::mutex> g(mu);
            lines[i] = line.dump();
            for (auto& kv : got) { auto& a = all[kv.first]; a.insert(a.end(), kv.second.begin(), kv.second.end()); }
            std::fprintf(stderr, "%s\n", base.c_str());
        }
    };
    // (a thread's own half megabyte of stack is too little for a song being read)
    std::vector<pthread_t> th(static_cast<size_t>(jobs));
    pthread_attr_t big; pthread_attr_init(&big); pthread_attr_setstacksize(&big, 16 << 20);
    for (auto& t : th) pthread_create(&t, &big, [](void* w) -> void* { (*static_cast<decltype(work)*>(w))(); return nullptr; }, &work);
    for (auto& t : th) pthread_join(t, nullptr);
    if (!out.empty()) { std::ofstream f(out); for (auto& l : lines) if (!l.empty()) f << l << "\n"; }
    std::printf("%-16s %7s %7s %7s %7s\n", "", "middle", "95 in 100", "worst", "parts");
    for (const auto& kv : all) {
        if (kv.first.find("buried") != std::string::npos) { double n = 0; for (double x : kv.second) n += x; std::printf("%-16s %7.0f of %zu\n", kv.first.c_str(), n, kv.second.size()); continue; }
        const bool low = kv.first.find("clear") != std::string::npos;
        std::printf("%-16s %7.2f %7.2f %7.2f %7zu\n", kv.first.c_str(), at(kv.second, 0.5), at(kv.second, low ? 0.05 : 0.95), at(kv.second, low ? 0 : 1), kv.second.size());
    }
    if (all.empty()) { std::printf("MISS no song was judged\n"); return 1; }
    int missed = 0;
    auto hold = [&](const char* k, double q, double most) { if (!all.count(k)) return; const double x = at(all[k], q); const bool ok = x <= most; missed += !ok; std::printf("%s %s: %.2f, at most %.2f\n", ok ? "pass" : "MISS", k, x, most); };
    hold("ear.passage", 0.95, 1.0); hold("ear.lands", 0.95, 1.0); hold("ear.scramble", 0.95, 0.5); hold("ear.again", 0.95, 0.5); hold("ear.master", 0.9, 1.0);
    { double e = 0, n = 0; for (double x : all["ear.buried"]) e += x; for (double x : all["notes.buried"]) n += x; double p = 0; for (double x : all["plain.buried"]) p += x;
      const bool ok = e <= n && 2 * e <= p; missed += !ok; std::printf("%s buried parts: %.0f by ear, at most half of the %.0f with nothing let through, nor over the notes' %.0f\n", ok ? "pass" : "MISS", e, p, n);
      const double a = at(all["ear.tune"], 0.5), b = at(all["plain.tune"], 0.5); const bool well = a >= b - 0.01; missed += !well; std::printf("%s the tune (singers and leads) comes through %.2f, %.2f with nothing let through\n", well ? "pass" : "MISS", a, b); }
    return missed ? 1 : 0;
}
