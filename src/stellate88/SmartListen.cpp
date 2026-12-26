// SMART MIX's ears (SmartListen.h)
#include "SmartListen.h"
#include "Maths.h"
#include "SmartEq.h"
#include "SmartMix.h"
#include "Mix.h"
#include "Studio.h"
#include <algorithm>
#include <cmath>
#include <complex>
#include <map>
#include <memory>

namespace s88 {
namespace smart {
namespace {

// BS.1770's K weighting (a shelf, then a high pass), worked out for the rate from the analogue filters
struct KFilter {
    double b[2][3] = {}, a[2][2] = {}, z[2][2] = {};
    explicit KFilter(double sr) {
        {
            const double K = s88m::tan(M_PI * 1681.974450955533 / sr), Q = 0.7071752369554196, Vh = s88m::pow(10.0, 3.999843853973347 / 20), Vb = s88m::pow(Vh, 0.4996667741545416);
            const double n = 1 + K / Q + K * K;
            b[0][0] = (Vh + Vb * K / Q + K * K) / n; b[0][1] = 2 * (K * K - Vh) / n; b[0][2] = (Vh - Vb * K / Q + K * K) / n;
            a[0][0] = 2 * (K * K - 1) / n; a[0][1] = (1 - K / Q + K * K) / n;
        }
        {
            const double K = s88m::tan(M_PI * 38.13547087602444 / sr), Q = 0.5003270373238773, n = 1 + K / Q + K * K;
            b[1][0] = 1; b[1][1] = -2; b[1][2] = 1;
            a[1][0] = 2 * (K * K - 1) / n; a[1][1] = (1 - K / Q + K * K) / n;
        }
    }
    double run(double x) {
        for (int k = 0; k < 2; ++k) {
            const double y = b[k][0] * x + z[k][0];
            z[k][0] = b[k][1] * x - a[k][0] * y + z[k][1];
            z[k][1] = b[k][2] * x - a[k][1] * y;
            x = y;
        }
        return std::isfinite(x) ? x : 0;
    }
};

struct Ear {
    KFilter l, r;
    int hop, at = 0;
    double acc = 0;
    double last[4] = {};
    int have = 0;
    std::vector<std::pair<double, double>> blocks; // (400 ms each 100: mean square, weight)
    explicit Ear(double sr) : l(sr), r(sr), hop(int(sr / 10)) {}
    void fresh() { at = 0; acc = 0; have = 0; }    // (a new passage: no block spans two)
    void push(const float* L, const float* R, int n, double w) {
        for (int i = 0; i < n; ++i) {
            const double x = l.run(L[i]), y = r.run(R[i]);
            acc += x * x + y * y;
            if (++at < hop) continue;
            last[have++ & 3] = acc / hop;
            acc = 0; at = 0;
            if (have >= 4) blocks.emplace_back((last[0] + last[1] + last[2] + last[3]) / 4, w);
        }
    }
    static double db(double ms) { return ms > 1e-12 ? -0.691 + 10 * s88m::log10(ms) : -120; }
    double loudness() const {
        auto over = [&](double gate) {
            double s = 0, n = 0;
            for (const auto& b : blocks) if (db(b.first) > gate) { s += b.first * b.second; n += b.second; }
            return n > 0 ? s / n : 0.0;
        };
        const double abs = over(-70);
        return abs > 0 ? db(over(std::max(-70.0, db(abs) - 10))) : -100;
    }
};

// one part's bands at both ears, a window of 43 ms: left and right through one transform
struct Bands {
    static constexpr int N = 2048;
    std::vector<double> win;
    std::vector<std::complex<double>> turn, a;
    int edge[Sight::NB + 1];
    explicit Bands(double sr) : win(N), turn(N / 2), a(N) {
        for (int i = 0; i < N; ++i) win[size_t(i)] = 0.5 - 0.5 * s88m::cos(2 * M_PI * i / N);
        for (int i = 0; i < N / 2; ++i) turn[size_t(i)] = s88m::polar(1.0, -2 * M_PI * i / N);
        for (int b = 0; b <= Sight::NB; ++b) edge[b] = std::min(N / 2, std::max(b ? edge[b - 1] + 1 : 2, int(Sight::hz(b) * s88m::pow(2.0, -1.0 / 6) * N / sr)));
    }
    void run(const float* L, const float* R, float* l, float* r) {
        for (int i = 0, j = 0; i < N; ++i) { // (in bit-reversed order)
            a[size_t(j)] = { double(L[i]) * win[size_t(i)], double(R[i]) * win[size_t(i)] };
            int m = N >> 1;
            while (m >= 1 && (j & m)) { j ^= m; m >>= 1; }
            j |= m;
        }
        for (int len = 2; len <= N; len <<= 1)
            for (int i = 0, h = len / 2, d = N / len; i < N; i += len)
                for (int k = 0; k < h; ++k) { const auto w = a[size_t(i + k + h)] * turn[size_t(k * d)], u = a[size_t(i + k)]; a[size_t(i + k)] = u + w; a[size_t(i + k + h)] = u - w; }
        for (int b = 0; b < Sight::NB; ++b) {
            double x = 0, y = 0;
            for (int k = edge[b]; k < edge[b + 1]; ++k) { const auto p = a[size_t(k)], q = std::conj(a[size_t(N - k)]); x += std::norm(p + q); y += std::norm(p - q); }
            l[b] = float(x / (4.0 * N * N)); r[b] = float(y / (4.0 * N * N));
        }
    }
};

// (a Song is over a quarter of a megabyte, and the browser engine's stack is one)
std::unique_ptr<Song> songOf(const Json& doc) { return std::unique_ptr<Song>(new Song(songFromJson(doc))); }
Json mixOf(const Json& doc, const Json& opts) { return smartMix(*songOf(doc), doc, opts); }

struct Passage { int bar = 0, bars = 0; double weight = 1; };
// What to play: two bars at a time out of each scene, where it first comes, until every part has been heard for `enough`
// seconds of its own playing (or all it has), then for as long as there is time, more of what the song gives most to.
// Each scene's bars count for all the bars the song gives that scene.
std::vector<Passage> passages(const Song& s, double most, double enough) {
    struct Window { int bar, bars, scene; double share; bool in = false; };
    std::vector<Window> ws;
    std::map<int, double> total, took; // (by scene: its bars in the song, its bars played)
    {
        int bar = 0;
        for (const Section& x : s.sections) for (int r = 0; r < std::max(1, x.repeat); ++r) {
            const int bars = std::max(1, x.bars);
            if (total[x.scene] == 0) for (int b = 0; b < bars; b += 2) ws.push_back({ bar + b, std::min(2, bars - b), x.scene, 0 });
            total[x.scene] += bars;
            bar += bars;
        }
    }
    const double beat = 60 / std::max(BPM_MIN, double(s.bpm));
    const Parts parts = analyze(s);
    std::vector<double> need(parts.tracks.size(), 0);
    auto plays = [&](size_t t, const Window& w) { // seconds of it in the window
        const auto& bt = parts.tracks[t].beats;
        int n = 0;
        for (size_t k = size_t(w.bar) * 4; k < size_t(w.bar + w.bars) * 4 && k < bt.size(); ++k) n += bt[k] != 0;
        return n * beat;
    };
    for (size_t t = 0; t < need.size(); ++t) if (parts.tracks[t].sounds) need[t] = enough;
    double secs = 0;
    for (;;) {
        Window* best = nullptr;
        double top = 0;
        for (Window& w : ws) {
            if (w.in || secs + w.bars * 4 * beat > most) continue;
            double v = 0;
            for (size_t t = 0; t < need.size(); ++t) v += std::min(std::max(0.0, need[t]), plays(t, w));
            v += 0.05 * (total[w.scene] - took[w.scene]) / total[w.scene] * w.bars * beat; // (a scene not heard yet, all else alike)
            v += 0.002 * total[w.scene] * w.bars * beat;
            v /= w.bars;
            if (v > top + 1e-9) { top = v; best = &w; }
        }
        if (best == nullptr) break;
        best->in = true;
        took[best->scene] += best->bars;
        secs += best->bars * 4 * beat;
        for (size_t t = 0; t < need.size(); ++t) need[t] -= plays(t, *best);
    }
    std::vector<Passage> out;
    for (const Window& w : ws) if (w.in) {
        const double weight = total[w.scene] / took[w.scene];
        if (!out.empty() && out.back().bar + out.back().bars == w.bar && out.back().weight == weight) out.back().bars += w.bars;
        else out.push_back({ w.bar, w.bars, weight });
    }
    if (out.empty()) out.push_back({ 0, 2, 1 });
    return out;
}
} // namespace

Json Heard::json() const {
    Json j = Json::object(), t = Json::array();
    for (double x : tracks) t.push(std::round(x * 100) / 100);
    j.set("tracks", t); j.set("master", std::round(master * 100) / 100); j.set("dry", std::round(dry * 100) / 100);
    j.set("seconds", std::round(seconds * 10) / 10); 
    return j;
}
Heard Heard::from(const Json& j) {
    Heard h;
    if (!j["tracks"].isArray()) return h;
    h.ok = true;
    for (const Json& x : j["tracks"].items()) h.tracks.push_back(x.num(-100));
    h.master = j["master"].num(-100); h.dry = j["dry"].num(-100); h.seconds = j["seconds"].num(0);
    return h;
}

Heard listen(Studio& st, const Json& doc, double most, double enough, Sight* sight) {
    Heard h;
    constexpr double SR = 48000;
    constexpr int B = 512;
    // the song from end to end, nothing soloed: a loop or a solo is how it is being worked on, not what it is
    Json d = doc;
    if (Json* ts = d.find("tracks")) for (size_t t = 0; t < ts->size(); ++t) if (ts->at(t)["solo"].num(0) != 0) ts->at(t).set("solo", 0);
    if (Json* gs = d.find("groups")) for (size_t g = 0; g < gs->size(); ++g) if (gs->at(g)["solo"].num(0) != 0) gs->at(g).set("solo", 0);
    const auto held = songOf(d);
    const Song& s = *held;
    int bars = 0;
    for (const Section& x : s.sections) bars += std::max(1, x.repeat) * std::max(1, x.bars);
    if (bars < 1) return h;
    { Json l = Json::array(); l.push(0); l.push(bars); d.set("loop", l); }
    st.prepare(SR, B);
    if (!st.setSong(d)) return h;
    if ((st.lacked = st.waiting())) return h; // (its sounds are on their way: asked again when they are in)
    Engine& e = st.engine();
    std::vector<float> L(B), R(B), stems(size_t(Engine::stemCount) * 2 * B);
    e.setStems(stems.data(), B);
    st.setTransport(1, 0, 0, -1);
    const int nt = std::min(s.nTracks, int(numTracks));
    std::vector<Ear> ears(static_cast<size_t>(nt), Ear { SR });
    Ear out(SR), pre(SR);
    // (a look at every part each 85 ms: the last four blocks of eight)
    std::unique_ptr<Bands> bands;
    std::vector<float> past;
    int seen = 0;
    if (sight != nullptr) { bands = std::make_unique<Bands>(SR); past.resize(size_t(nt) * 2 * Bands::N); sight->nt = nt; sight->frames = 0; sight->e.clear(); }
    auto run = [&](int blocks, double w, bool hear) {
        for (int b = 0; b < blocks; ++b) {
            e.process(L.data(), R.data(), nullptr, B);
            if (b % 8 == 0) st.idle();
            if (!hear) continue;
            for (int t = 0; t < nt; ++t) ears[size_t(t)].push(&stems[size_t(2 * t) * B], &stems[size_t(2 * t + 1) * B], B, w);
            if (sight != nullptr) {
                const int k = seen++ % 8 - 4;
                if (k >= 0) for (int t = 0; t < 2 * nt; ++t) std::copy_n(&stems[size_t(t) * B], B, &past[size_t(t) * Bands::N + size_t(k) * B]);
                if (k == 3) {
                    sight->e.resize(size_t(sight->frames + 1) * size_t(nt) * 2 * Sight::NB);
                    for (int t = 0; t < nt; ++t) bands->run(&past[size_t(2 * t) * Bands::N], &past[size_t(2 * t + 1) * Bands::N], sight->at(sight->frames, t, 0), sight->at(sight->frames, t, 1));
                    ++sight->frames;
                }
            }
            pre.push(&stems[size_t(2 * (Engine::stemCount - 1)) * B], &stems[size_t(2 * (Engine::stemCount - 1) + 1) * B], B, w);
            out.push(L.data(), R.data(), B, w);
        }
    };
    run(int(SR / B), 1, false); // (an engine new to a song glides to its tempo)
    for (const Passage& p : passages(s, most, enough)) {
        for (Ear& x : ears) x.fresh();
        out.fresh(); pre.fresh(); seen = 0;
        const double secs = std::min(std::max(most, 24.0), p.bars * 240 / std::max(BPM_MIN, double(s.bpm))); // (two bars at 1 BPM are eight minutes)
        Command c { Command::Locate };
        c.a = p.bar;
        st.command(c);
        st.command({ Command::Play });
        run(int(std::ceil(secs * SR / B)), p.weight, true);
        st.command({ Command::Stop });
        run(int(0.25 * SR / B), 1, false);
        h.seconds += secs;
    }
    e.setStems(nullptr, 0);
    for (const Ear& x : ears) h.tracks.push_back(x.loudness());
    h.master = out.loudness();
    h.dry = pre.loudness();
    h.ok = true;
    return h;
}

void applyOps(Json& doc, const Json& ops) {
    for (const Json& op : ops.items()) {
        if (op["op"].str("") != "set") continue;
        const Json& path = op["path"];
        if (path.size() == 0) continue;
        Json* at = &doc;
        for (size_t i = 0; at != nullptr && i + 1 < path.size(); ++i) at = path[i].isString() ? at->find(path[i].str()) : at->isArray() && size_t(path[i].integer()) < at->size() ? &at->at(size_t(path[i].integer())) : nullptr;
        if (at == nullptr) continue;
        const Json& k = path[path.size() - 1];
        if (k.isString()) at->set(k.str(), op["value"]);
        else if (at->isArray() && size_t(k.integer()) < at->size()) at->at(size_t(k.integer())) = op["value"];
    }
}

Json smartMixHeard(Studio& st, const Json& doc, const Json& opts) {
    if (opts["set"].num(1) == 0) { // (hear it only, and change nothing)
        const Heard h = listen(st, doc, opts["most"].num(72), opts["enough"].num(24));
        Json res = Json::object(), rep = Json::object();
        rep.set("heard", h.json()); res.set("ops", Json::array()); res.set("report", rep);
        return res;
    }
    // First, briefly and with the tracks' COMPRESSORs off if they are to be set: what each compressor will hear, and the
    // balance to within a decibel or two. (With them on, a second run would hear the first's compressing and set them again)
    Json song = doc, bare = doc;
    const bool sets = !(opts["inserts"].isNumber() && opts["inserts"].num() == 0);
    if (Json* ts = sets ? bare.find("tracks") : nullptr) for (size_t t = 0; t < ts->size(); ++t)
        if (Json* in = ts->at(t).find("inserts")) for (size_t q = 0; q < in->size(); ++q) if (in->at(q)["type"].str("") == "COMPRESSOR") in->at(q).set("on", 0);
    const bool clear = !(opts["clear"].isNumber() && opts["clear"].num() == 0) && !(opts["eq"].isNumber() && opts["eq"].num() == 0);
    Sight sight;
    const Heard first = listen(st, bare, opts["first"].num(24), 6, clear ? &sight : nullptr);
    if (!first.ok) return mixOf(doc, opts);
    Json o1 = opts; o1.set("heard", first.json());
    Json r = mixOf(song, o1);
    applyOps(song, r["ops"]);
    Json raise = Json::array(), shown = Json::array();
    if (clear) {
        const auto was = songOf(doc), now = songOf(song);
        ClearIn in { *was, *now, sight, {}, {}, {}, {} };
        for (int t = 0; t < sight.nt; ++t) {
            const Json& x = r["report"]["tracks"][size_t(t)];
            int role = -1;
            if (x["target"].isNumber()) for (int q = 0; q < ROLE_COUNT; ++q) if (x["role"].str("") == ROLE_NAMES[q]) role = q;
            in.role.push_back(role); in.back.push_back(x["behind"].num(0) != 0);
            in.loud.push_back(x["loudness"].num(-100)); in.want.push_back(x["target"].num(-100));
        }
        const Clear c = clearPlan(in);
        Json ops = Json::array();
        for (int t = 0; t < sight.nt; ++t) {
            raise.push(c.raise[size_t(t)]);
            Json x = Json::object();
            const Clear::Bell& b = c.bells[size_t(t)];
            x.set("before", std::round(c.before[size_t(t)] * 100) / 100); x.set("after", std::round(c.after[size_t(t)] * 100) / 100);
            if (c.raise[size_t(t)] > 0) x.set("raise", c.raise[size_t(t)]);
            if (b.db != 0) {
                x.set("eq", bellNote(b.db, b.hz, b.own ? "to come through" : b.by >= 0 ? "room for " + now->tracks[size_t(b.by)].name : "room for the others"));
                Json op = Json::object(), path = Json::array();
                path.push("tracks"); path.push(t); path.push("eq");
                op.set("op", "set"); op.set("path", path); op.set("value", eqWithBell(now->tracks[size_t(t)].eq, b.db, b.hz, 1));
                ops.push(op);
            }
            shown.push(x);
        }
        applyOps(song, ops);
        Json all = Json::array(); // (a track's EQ is one value: the bell's has the rules' in it)
        for (const Json& a : r["ops"].items()) { bool again = false; for (const Json& b : ops.items()) again = again || b["path"].dump() == a["path"].dump(); if (!again) all.push(a); }
        for (const Json& b : ops.items()) all.push(b);
        r.set("ops", all);
    }
    // then for longer, with everything in: the faders exactly, and the trim. That is all
    // (and who sings words is heard band by band again, among the others as they are now)
    const Words say = Words::of(*songOf(song));
    const int her = say.her;
    const Heard second = listen(st, song, opts["most"].num(72), opts["enough"].num(24), her >= 0 ? &sight : nullptr);
    Json h2 = second.json();
    { // (into a compressor and a limiter a decibel in is less than one out: two listens are two points on that curve)
        const double g0 = doc["mix"]["gain"].num(0), g1 = song["mix"]["gain"].num(0), in = (second.dry + g1) - (first.dry + g0), out = second.master - first.master;
        h2.set("slope", std::fabs(in) > 1.5 ? std::clamp(out / in, 0.4, 1.0) : 1.0);
    }
    Json o2 = opts; o2.set("heard", h2); o2.set("eq", 0); o2.set("inserts", 0); o2.set("raise", raise);
    Json r2 = mixOf(song, o2);
    double told = 0, tells = 0, up = 0;
    if (her >= 0) {
        std::vector<double> moved;
        for (const Json& x : r2["report"]["tracks"].items()) moved.push_back(x["moved"].num(0));
        const Json& hers = r2["report"]["tracks"][size_t(her)]; // (from her place, whether or not she was near enough to it to be left)
        if (hers["target"].isNumber() && hers["loudness"].isNumber()) moved[size_t(her)] = hers["target"].num() - hers["loudness"].num();
        told = say.clear(sight, {}); up = say.move(sight, moved); tells = say.clear(sight, moved, up);
        Json w = Json::object();
        w.set("t", her); w.set("db", up); o2.set("words", w);
        r2 = mixOf(song, o2);
    }
    // one list: a path set twice keeps its last value; the report's before from the first, its after from the second
    Json ops = Json::array();
    for (const Json& a : r["ops"].items()) {
        bool again = false;
        for (const Json& b : r2["ops"].items()) again = again || b["path"].dump() == a["path"].dump();
        if (!again) ops.push(a);
    }
    for (const Json& b : r2["ops"].items()) ops.push(b);
    Json rep = r["report"], tracks = Json::array();
    for (size_t t = 0; t < rep["tracks"].size(); ++t) {
        Json x = rep["tracks"][t];
        const Json& y = r2["report"]["tracks"][t];
        for (const char* k : { "levelAfter", "levelWant", "loudnessAfter", "target" }) if (y[k].isNumber()) x.set(k, y[k]);
        x.set("moved", std::round((x["moved"].num(0) + y["moved"].num(0)) * 10) / 10);
        if (y["why"].str("") == "at the top") x.set("why", "at the top");
        if (t < shown.size()) {
            const Json& c = shown[t];
            x.set("clearBefore", c["before"]); x.set("clear", c["after"]);
            if (c["raise"].num(0) > 0) x.set("raise", c["raise"]);
            if (c["eq"].isObject()) { Json l = x["eq"].isArray() ? x["eq"] : Json::array(); l.push(c["eq"]); x.set("eq", l); }
        }
        tracks.push(x);
    }
    rep.set("tracks", tracks);
    Json m = r2["report"]["master"];
    m.set("before", rep["master"]["before"]); m.set("gainBefore", rep["master"]["gainBefore"]);
    rep.set("master", m);
    if (her >= 0) {
        Json w = Json::object();
        w.set("t", her); w.set("byRole", std::round(told * 1000) / 1000); w.set("after", std::round(tells * 1000) / 1000); w.set("up", std::round(up * 10) / 10);
        rep.set("words", w);
    }
    Json h = Json::object();
    h.set("seconds", first.seconds + second.seconds);
    // (LUFS at the output, of the song as it came: without its compressors, if they were to be set)
    h.set("before", std::round(first.master * 10) / 10);
    rep.set("heard", h);
    Json res = Json::object();
    res.set("ops", ops); res.set("report", rep);
    return res;
}

} // namespace smart
} // namespace s88
