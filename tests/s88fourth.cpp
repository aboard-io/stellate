// The Fourth Hand's movement and its sound (docs/FOURTH-HAND.md): each part of it makes a difference that can be
// measured, and the answer never depends on where or how it was asked for.
#include "../src/stellate88/FourthHand.h"
#include "../src/stellate88/FxPack.h"
#include "../src/stellate88/Insert.h"
#include "../src/stellate88/fourth/Steel.h"
#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <functional>
#include <new>
#include <string>

using namespace s88;
using namespace s88::fourth;

// every allocation is counted while it is asked for: the audio thread makes none
static long made = 0;
static bool counting = false;
static void* got(size_t n) { if (counting) ++made; return std::malloc(n ? n : 1); }
void* operator new(size_t n) { return got(n); }
void* operator new[](size_t n) { return got(n); }
void* operator new(size_t n, const std::nothrow_t&) noexcept { return got(n); }
void* operator new[](size_t n, const std::nothrow_t&) noexcept { return got(n); }
void operator delete(void* p) noexcept { std::free(p); }
void operator delete[](void* p) noexcept { std::free(p); }
void operator delete(void* p, size_t) noexcept { std::free(p); }
void operator delete[](void* p, size_t) noexcept { std::free(p); }

static int failed = 0;
static void check(bool ok, const char* what, double got = 0) {
    std::printf("%s  %s  (%.4g)\n", ok ? "ok  " : "FAIL", what, got);
    if (!ok) ++failed;
}

// the works as the engine is given them: chains of gears, a disc or a cam on each
static std::string arbors(const std::vector<int>& teeth) {
    std::string a = "{\"arbors\":[", l = "],\"links\":[";
    for (size_t i = 0; i < teeth.size(); ++i) {
        a += std::string(i ? "," : "") + "[" + std::to_string(teeth[i]) + "]";
        if (i) l += std::string(i > 1 ? "," : "") + "[\"teeth\"," + std::to_string(i - 1) + "," + std::to_string(i) + "," + std::to_string(teeth[i - 1] / 2.) + "," + std::to_string(teeth[i] / 2.) + "]";
    }
    return a + l + "]";
}
static std::string box(int arbor, const std::string& pins, int low = 60) { return "\"box\":{\"arbor\":" + std::to_string(arbor) + ",\"low\":" + std::to_string(low) + ",\"pins\":[" + pins + "]}"; }
static std::string cam(int arbor, const std::string& falls, const std::string& more = "") { return "{\"arbor\":" + std::to_string(arbor) + ",\"falls\":[" + falls + "]" + more + "}"; }
// a chord with one loud pin and two quiet ones, then a quiet one alone; two blows of a hammer; a wheel of fifteen
static const std::string PINS_ = arbors({ 16, 16, 15 }) + "," + box(1, "[0,0.34,0],[0,0.12,4],[0,0.12,7],[0.2,0.2,12],[0.5,0.12,9],[0.7,0.3,14]") + ",\"cams\":[" + cam(1, "[0.25,0.3],[0.8125,0.3]") + "]";
static std::shared_ptr<const Spec> with(const std::string& more = "") { return read(PINS_ + more + "}"); }
static std::shared_ptr<const Spec> one(const std::string& pins, const std::string& more = "") { return read(arbors({ 16, 16 }) + "," + box(1, pins) + more + "}"); }
static std::shared_ptr<const Spec> beats(const std::string& falls, const std::string& more = "", const std::string& own = "") { return read(arbors({ 16, 16 }) + ",\"cams\":[" + cam(1, falls, own) + "]" + more + "}"); }
static int count(const std::vector<Event>& v, Kind k) {
    int n = 0;
    for (const Event& e : v) n += e.kind == k;
    return n;
}
static const Event* first(const std::vector<Event>& v, Kind k, int lane) {
    for (const Event& e : v) if (e.kind == k && e.lane == lane) return &e;
    return nullptr;
}
static double late(const Event* e) { return e ? (e->at - e->meant) * 125 : 1e9; } // (ms at 120 a minute)

static std::vector<float> play(const Spec& s, double from, double sixteenths, int block, double bpm = 120, double sr = 48000) {
    Unit u;
    u.provision(s, sr);
    Clock clk {};
    clk.bpm = bpm; clk.sr = sr; clk.inc16 = bpm / 15 / sr; clk.running = true;
    FxCtx c;
    c.held = true; c.note = 0; c.velocity = 1; c.running = true;
    const long n = long(sixteenths / clk.inc16);
    std::vector<float> L(size_t(n + block)), R(size_t(n + block));
    for (long i = 0; i < n; i += block) {
        clk.pos16 = from + double(i) * clk.inc16;
        u.process(s, &L[size_t(i)], &R[size_t(i)], block, clk, c);
    }
    L.resize(size_t(n));
    return L;
}
static double apart(const std::vector<float>& a, size_t skip, const std::vector<float>& b, size_t from) { // dB under a
    double d = 0, e = 1e-20;
    for (size_t i = from; i < b.size() && i + skip < a.size(); ++i) {
        d += double(a[i + skip] - b[i]) * double(a[i + skip] - b[i]);
        e += double(a[i + skip]) * double(a[i + skip]);
    }
    return 10 * std::log10((d + 1e-20) / e);
}
static double loud(const std::vector<float>& a) {
    double e = 0;
    for (float v : a) e += double(v) * double(v);
    return 10 * std::log10(e / double(a.size()) + 1e-20);
}

// a machine whose clock and crank the test holds
struct Rig {
    Unit u;
    Clock clk {};
    FxCtx c;
    double sr;
    std::vector<float> L, R;
    explicit Rig(const Spec& s, double rate = 48000, double bpm = 120) : sr(rate) {
        u.provision(s, sr);
        clk.bpm = bpm; clk.sr = sr; clk.inc16 = bpm / 15 / sr; clk.running = true;
        c.velocity = 1; c.running = true;
        L.resize(8192); R.resize(8192);
    }
    void crank(bool on) { c.held = on; c.note = on ? 0 : c.note; }
    // a block; the loudest sample of it
    float block(const Spec& s, int n) {
        u.process(s, L.data(), R.data(), n, clk, c);
        if (clk.running) clk.pos16 += clk.inc16 * n;
        float most = 0;
        for (int i = 0; i < n; ++i) most = std::max(most, std::fabs(L[size_t(i)]));
        return most;
    }
    float run(const Spec& s, double secs, int n = 128) { float m = 0; for (long k = long(secs * sr / n); k > 0; --k) m = std::max(m, block(s, n)); return m; }
};
// how high it sounds: how often it goes up through nothing, a second
static double pitch(const float* v, int n, double sr) {
    double a = -1, b = 0; int k = 0;
    for (int i = 1; i < n; ++i) if (v[i - 1] < 0 && v[i] >= 0) { if (a < 0) a = i; else ++k; b = i; }
    return k ? k * sr / (b - a) : 0;
}
// as much as a plate holds: forty arbors, a box of 128 pins, eight hammers of 16 steps, two bellows, a rod, crosses, ovals and a clutch
static std::string fullest(const std::string& more = "") {
    std::string a = "{\"arbors\":[[16]", l = "],\"links\":[", c, pins;
    for (int i = 1; i < ARBORS; ++i) {
        a += ",[16]";
        const std::string up = std::to_string(i < 6 ? i - 1 : i - 5), to = std::to_string(i), way = "," + up + "," + to;
        l += std::string(i > 1 ? "," : "") + (i == 36 || i == 37 ? "[\"cross\"" + way + ",4,0.5]" : i == 38 ? "[\"oval\"" + way + ",0.3,0]" : i == 39 ? "[\"clutch\"" + way + ",4,1,0]" : "[\"teeth\"" + way + ",8,8]");
    }
    for (int i = 0; i < PINS; ++i) pins += std::string(i ? "," : "") + "[" + std::to_string(double(i) / PINS) + ",0.14," + std::to_string(i % TONGUES) + "]";
    const char* what[] = { "skin", "snare", "bell", "block", "hat", "openhat", "crash", "ride" };
    for (int q = 0; q < CAMS; ++q) {
        std::string f;
        for (int i = 0; i < FALLS; ++i) f += std::string(i ? "," : "") + "[" + std::to_string(double(i) / FALLS) + ",0.12]";
        c += std::string(q ? "," : "") + cam(10 + q, f, std::string(",\"what\":\"") + what[q] + "\",\"hz\":" + std::to_string(q < 2 ? 120 : 400));
    }
    const std::string air = ",\"voices\":4,\"falls\":[[0,0.3,0.3],[0.5,0.3,0.3]]}";
    return a + l + "]," + box(6, pins, 40) + ",\"cams\":[" + c + "],\"bellows\":[{\"arbor\":18" + air + ",{\"arbor\":19" + air + "],\"rod\":{\"arbor\":20},\"drive\":{\"weight\":8,\"fly\":50}" + more + "}";
}

// ---------------------------------------------------------------- the movement
static const Hand NONE_;
static double turned(const Train& t, int i) { return t.angle[i] / ROUND; }
static void run(Train& t, const Works& w, double to, const Hand& h = NONE_) { while (double(t.at) / STEPS < to) { t.step(w, h); t.heard(t.events); } }

static void movement() {
    // 1: ratios and ways are the teeth's, and stay so: ten minutes at 120 (4800 sixteenths)
    {
        const auto s = read(R"({"arbors":[[16],[24],[40],[32],[24],[16],[16],[15],[16]],"links":[["teeth",0,1,8,12],["teeth",1,2,12,20],["teeth",2,3,20,16],["teeth",1,4,12,12],["teeth",2,5,20,8],["cross",5,6,4,0.9375],["teeth",1,7,12,7.5],["adder",4,7,8,0.5,0.5]]})");
        const Works& w = s->works;
        Train t; t.begin(w, 0); run(t, w, 4800);
        const double want[] = { 300, 200, 120, 150, 200, 300, 75, 320, 260 };
        double most = 0;
        for (int i = 0; i < 9; ++i) most = std::max(most, std::fabs(turned(t, i) - want[i]));
        check(most < 0.03, "after ten minutes every arbor has made the turns its teeth say, turns out", most);
        check(std::fabs(t.behind(w)) < 0.2, "and the first is with the song, mm of its rim", t.behind(w));
        check(t.lost == 0, "with no tooth lost", t.lost);
    }
    // 2: as true after three hours as at the start
    {
        const auto s = with(); const Works& w = s->works;
        Train a, b; a.begin(w, 0); run(a, w, 32); b.begin(w, 86400L * STEPS); run(b, w, 86432);
        double most = 0;
        for (int i = 0; i < w.arbors; ++i) { const double x = turned(a, i), y = turned(b, i); most = std::max(most, std::fabs((x - std::floor(x)) - (y - std::floor(y)))); }
        check(most < 5e-4, "the same three hours in as at the start, turns", most);
    }
    // 3: too much to lift: it stops where it is held, and one sees where; lightened, it goes and comes back in time
    {
        const std::string pins = "[0.5,0.4,0],[0.5,0.4,3],[0.5,0.4,5],[0.5,0.4,8],[0.5,0.4,11],[0.5,0.4,14],[0.5,0.4,17],[0.5,0.4,20]";
        const auto s = one(pins, ",\"drive\":{\"weight\":0.4},\"comb\":{\"held\":1}"), light = one(pins, ",\"drive\":{\"weight\":4},\"comb\":{\"held\":1}");
        Train t; t.begin(s->works, 0); run(t, s->works, 40);
        const double there = turned(t, 1);
        check(there > 0.45 && there < 0.5 && std::fabs(t.speed[1]) < 1e-3, "too light a weight and it stands with the pins on their tongues, turns", there);
        check(t.load[1] > 0.7f && t.load[1] < 1.1f, "all the weight is on that mesh", double(t.load[1]));
        check(t.force >= 0.4 - 1e-6, "and the escapement gives all there is", t.force);
        run(t, light->works, 60);
        const double u = turned(t, 0) - 60 / 16.;
        check(std::fabs(u - std::round(u)) < 0.01 && std::fabs(t.behind(light->works)) < 0.6, "with weight enough it goes, and falls in with the song, turns out", u - std::round(u));
        check(u < -0.5, "having lost whole turns, as a clock does", u);
    }
    // 4: nothing comes from nothing: what is in it is never more than was put in
    for (const std::string& t : { PINS_ + "}", fullest(), PINS_ + ",\"drive\":{\"fly\":0,\"error\":190,\"weight\":4}}" }) {
        const auto s = read(t); const Works& w = s->works;
        Train x; x.begin(w, 0);
        const double had = x.energy(w); double over = -1e9;
        for (long k = 0; k < 256L * STEPS; ++k) { x.step(w, NONE_); x.heard(x.events); over = std::max(over, x.energy(w) - had - x.worked); }
        check(over < 1e-3 * std::max(1., x.worked), "energy kept is never more than the weight gave, over by", over);
    }
    // 4b: trains that go up in speed as far as they can, down, and a cross of three before one: nothing shakes itself to pieces
    for (const std::string& t : { arbors({ 16, 64, 8, 64, 8 }) + "}", arbors({ 16, 8, 64, 8, 64, 8, 64 }) + "}", arbors({ 16, 64, 8, 64, 8, 64, 8 }) + ",\"drive\":{\"weight\":4}}",
             std::string(R"({"arbors":[[16],[8],[8],[8],[8]],"links":[["teeth",0,1,8,4],["cross",1,2,3,0.5],["teeth",2,3,4,4],["cross",3,4,8,0]]})") }) {
        const auto s = read(t); const Works& w = s->works;
        Train x; x.begin(w, 0); double most = 0, rate = 0; const double had = x.energy(w); double over = 0;
        for (int i = 0; i < w.arbors; ++i) rate = std::max(rate, w.rate[i]);
        for (long k = 0; k < 128L * STEPS; ++k) { x.step(w, NONE_); x.heard(x.events); over = std::max(over, x.energy(w) - had - x.worked); for (int i = 0; i < w.arbors; ++i) most = std::max(most, std::fabs(x.speed[i]) * SECONDS * 16 / ROUND); }
        check(std::isfinite(most) && most < 40 * std::max(1., rate) && over < 0.05 * std::max(1., x.worked), "a steep train keeps its head: its quickest arbor, times the first's pace", most);
    }
    // 5: a finger. It brakes, the load is felt, and let go it is in time again; pushed with the song still, all of it turns
    {
        const auto s = with(); const Works& w = s->works;
        Train t; t.begin(w, 0); run(t, w, 16);
        Hand h; h.arbor = 2; h.to = t.angle[2]; h.far = 7;
        run(t, w, 24, h); const double held = t.behind(w);
        check(held > 5 * PI_, "a finger on the last wheel stops the first, mm behind", held);
        check(t.load[2] > 0.5f, "through its mesh", double(t.load[2]));
        run(t, w, 80); check(std::fabs(t.behind(w)) < 0.6 && t.lost > -2, "let go, it makes it up, mm", t.behind(w));
        Train f; f.begin(w, 0); f.frozen = true; const double was = f.angle[1]; h.arbor = 0; h.far = 8;
        for (long k = 0; k < 4L * STEPS; ++k) { h.to = f.angle[0] + 0.3; f.step(w, h); f.heard(f.events); }
        check(f.angle[1] - was > 1 && std::fabs(f.angle[1] - f.angle[0]) < 0.1, "with the song still a push turns it all, radians", f.angle[1] - was);
        for (long k = 0; k < 40L * STEPS; ++k) { f.step(w, NONE_); f.heard(f.events); }
        check(!f.moves(w), "and it runs down");
    }
    // 6: a cam is felt before it lets go
    {
        const auto s = beats("[0.5,0.4]", ",\"drive\":{\"fly\":30,\"weight\":0.8}"); const Works& w = s->works;
        Train t; t.begin(w, 0); run(t, w, 16); double least = 9, most = 0;
        while (t.at < 24L * STEPS + STEPS / 2) { t.step(w, NONE_); t.heard(t.events); if (t.at > 20L * STEPS) { if (t.at < 24L * STEPS - 40) least = std::min(least, t.speed[1] * 8 / PACE); else most = std::max(most, t.speed[1] * 8 / PACE); } }
        check(most > least + 0.1, "slower as the cam lifts its hammer than as it springs on, times its even speed", most - least);
    }
}

// what a review found, each as a thing that must hold
static void reviewed() {
    // 1: the sound is made with no memory asked for: turning, sought, looped, a setting turned
    {
        const auto s = read(fullest()), t = read(fullest(",\"comb\":{\"stiff\":5}"));
        Rig r(*s); r.crank(true);
        made = 0; counting = true;
        r.run(*s, 1); r.clk.pos16 = 800; r.run(*s, 0.3); r.run(*t, 0.3);
        counting = false;
        check(made == 0, "no memory is asked for on the audio thread", double(made));
    }
    // 2: the longest block there can be, at bar 1000 with all a plate can hold (the quickest of 25 tries: other work is running)
    {
        const auto s = read(fullest()), soft = read(fullest(",\"level\":50")), other = read(fullest(",\"comb\":{\"stiff\":3}"));
        const auto took = [&](const std::function<void(Rig&)>& before, const Spec& then) {
            double best = 1e9;
            for (int k = 0; k < 25; ++k) {
                Rig r(*s); r.crank(true); r.clk.pos16 = 15990; r.run(*s, 0.02); before(r);
                const auto t0 = std::chrono::steady_clock::now(); r.block(then, 128);
                best = std::min(best, std::chrono::duration<double, std::micro>(std::chrono::steady_clock::now() - t0).count());
            }
            return best;
        };
        const double plain = took([](Rig&) {}, *s), seek = took([](Rig& r) { r.clk.pos16 = 16000; }, *s), level = took([](Rig&) {}, *soft), works = took([](Rig&) {}, *other);
        std::printf("      a block of 128, in microseconds: %.0f; sought to bar 1000 %.0f; its volume turned %.0f; its comb turned %.0f\n", plain, seek, level, works);
        check(seek < 6000, "a seek is worked out in one block, microseconds", seek);
        check(level < plain + 0.35 * (seek - plain), "a setting of the sound alone moves nothing in the works", level);
    }
    // 3: the engine's rate changes under it
    {
        const auto s = one("[0,0.04,0]");
        const auto hz = [&](Rig& r) { r.clk.running = false; r.c.held = true; r.c.note = 60; StruckNotes n; n.add(0, 60, false); r.c.struck = &n; r.block(*s, 128); r.c.struck = nullptr; r.run(*s, 0.4); r.block(*s, 8192); return pitch(r.L.data(), 8192, r.sr); };
        Rig a(*s, 96000); const double right = hz(a);
        Rig b(*s, 44100); hz(b); b.sr = b.clk.sr = 96000; b.u.prepare(96000); const double now = hz(b);
        check(std::fabs(now / right - 1) < 0.002, "the same note after 44.1 becomes 96 kHz", now / right);
        const auto drum = beats("[0.25,0.3]");
        const auto at = [&](double sr) { return loud(play(*drum, 0, 32, 128, 120, sr)); };
        check(std::fabs(at(96000) - at(48000)) < 0.5, "a drum as loud at 96 kHz as at 48, dB", at(96000) - at(48000));
    }
    // 4: silent, then cranked in the middle of a piece: what is past is not heard now
    {
        const auto s = one("[0.0625,0.3,3],[0.125,0.3,9],[0.5,0.3,9]");
        Rig r(*s); r.run(*s, 3.5 / 8 + 2); // (sixteenth 19.5; its pins at 17 and 18 are past)
        r.crank(true); const float burst = r.run(*s, 0.2);
        check(burst < 1e-6f, "waking does not play what is past", double(burst));
        check(r.run(*s, 0.6) > 0.01f, "and goes on from there");
    }
    // 5: a seek
    {
        const auto s = with(), low = beats("[0,0.12]", "", ",\"spring\":150");
        Rig r(*s); r.run(*s, 0.1); r.clk.pos16 = 68.3; const float ghost = r.run(*s, 0.02);
        check(ghost < 1e-6f, "a machine that is not cranked is silent after a seek", double(ghost));
        const auto none = one(""), low1 = one("[0,0.4,0]", ",\"board\":100");
        Rig b(*low1); b.crank(true); b.run(*low1, 0.02); b.clk.pos16 = 400; const float rang = b.block(*none, 64);
        check(rang < 1e-6f, "what the board rang with before a seek is not heard after it", double(rang));
        Rig d(*low); d.crank(true); const float first = d.run(*low, 0.1); Rig e(*low); e.crank(true); e.clk.pos16 = 16; const float later = e.run(*low, 0.1);
        check(first > 0.5f * later && later > 0.01f, "a soft blow on the very first beat is heard as in the next bar", double(first / later));
        Rig f(*s); f.crank(true); f.clk.pos16 = 100; f.run(*s, 0.1); f.clk.pos16 = -0.5; f.crank(true); const float pre = f.run(*s, 0.03);
        Rig g(*s); g.crank(true); g.clk.pos16 = -0.5; g.run(*s, 0.03);
        check(std::fabs(pre - g.run(*s, 0)) < 10 && std::fabs(f.L[5] - g.L[5]) < 1e-6f, "before the song's start it is where it should be", double(f.L[5] - g.L[5]));
    }
    // 6: the crank, whatever the block
    {
        const auto s = read(arbors({ 16, 8 }) + "," + box(1, "[0.64,0.3,3],[0.78,0.3,6]") + "}");
        const auto lets = [&](int n) { Rig r(*s); r.crank(true); r.clk.pos16 = 4.75; r.run(*s, 2048 / 48000., 2048); r.c.held = false; double e = 0; for (int i = 0; i < 2048; i += n) { r.block(*s, n); for (int k = 0; k < n; ++k) e += double(r.L[size_t(k)] * r.L[size_t(k)]); } return e; };
        check(std::fabs(lets(2048) / lets(64) - 1) < 0.01, "the crank let go is let go at the same moment in any block", lets(2048) / lets(64));
        const auto in = [&](int n) { // struck at sample 1000, after the pin at 5.1
            Rig r(*s); r.clk.pos16 = 5; StruckNotes q; float most = 0; const int block = 2048 / n;
            for (int k = 0; k < block; ++k) { q.settle(); if (1000 >= k * n && 1000 < (k + 1) * n) { q.add(1000 - k * n, 0, false); r.crank(true); } r.c.struck = &q; most = std::max(most, r.block(*s, n)); }
            return most;
        };
        check(in(2048) < 1e-6f && in(64) < 1e-6f, "a pin before the crank is taken is not heard", double(in(2048)));
        Rig r(*s); r.crank(true); r.run(*s, 0.2); r.clk.running = false; r.clk.inc16 = 0; r.c.held = false; r.run(*s, 0.1); r.clk.running = true; r.clk.inc16 = 120 / 15. / 48000; r.run(*s, 8);
        check(r.run(*s, 1) < 1e-6f, "stopped, the crank is let go");
        Rig h(*s); h.crank(true); h.c.lowest = 0; h.run(*s, 0.5); h.c.note = h.c.lowest = 60; h.run(*s, 8); // (the crank is up; a key is down)
        check(h.run(*s, 1) < 1e-6f, "a key held does not hold the crank");
    }
    // 8: nothing is left to shrink for ever
    {
        const auto odd = [](float v) { return v != 0 && std::fabs(v) < 1.2e-38f; };
        Board b; b.make(48000); Skin k; k.make(62, 0.9f, 1, 0.05f, 48000); Tongue t; t.make(262, 1, 0.5f, 48000);
        b.run(1); k.strike(300, 0, 1); t.pluck(0.3f); t.held = true;
        int found = 0;
        for (int i = 0; i < 48000 * 30; ++i) {
            b.run(0); k.run(); t.run(0, 0.99f);
            if (i % 128 == 127) { b.rest(); k.rest(); t.rest(); }
            if (i % 128 == 60) { for (const Mode& m : b.mode) found += odd(m.re) + odd(m.im); for (const Mode& m : k.mode) found += odd(m.re) + odd(m.im); for (const Mode& m : t.mode) found += odd(m.re) + odd(m.im); found += odd(k.tight) + odd(k.slap); }
        }
        check(found == 0, "no number too small to be quick is left ringing", found);
    }
    // 9: numbers that are none
    {
        const auto s = one("[0,0.04,0]");
        Rig r(*s); StruckNotes q; q.add(0, 62, false); r.c.held = true; r.c.note = 62; r.c.velocity = std::nanf(""); r.c.struck = &q; r.clk.running = false; r.block(*s, 128);
        r.c.velocity = 1; const float after = r.block(*s, 512);
        check(after > 0.001f && std::isfinite(after), "a key with no velocity does not end it", double(after));
        const auto w = with(); Rig slow(*w); slow.crank(true); slow.clk.inc16 = 1e-10; slow.clk.pos16 = 32.1; slow.run(*w, 0.1); const float still = slow.run(*w, 0.02);
        Rig all(*w); all.crank(true); all.clk.pos16 = 32.1; all.clk.inc16 = 1e-7; all.run(*w, 0.1);
        check(std::isfinite(still) && still < 0.02f, "a clock that hardly moves plays nothing it has not come to", double(still));
        Rig far(*w); far.crank(true); far.clk.inc16 = 1e-8; far.clk.pos16 = 64; far.run(*w, 0.1); far.clk.inc16 = 1 / 6000.; far.run(*w, 1); far.clk.running = false; far.c.held = false;
        StruckNotes z; z.add(0, 65, false); far.c.struck = &z; far.c.note = 65; far.c.held = true; const float alive = far.block(*w, 512);
        check(alive > 0.001f, "nor does a seek at such a clock", double(alive));
        float tune[128]; for (float& v : tune) v = float(69 + 12 * std::log2(212 / 440.)); // (every tongue on the board's own lowest note)
        const auto dry = read("{\"arbors\":[[16]]," + box(0, "") + ",\"board\":100}"); Rig x(*dry); x.clk.running = false; x.c.tune = tune; StruckNotes y; y.add(0, 60, false); x.c.struck = &y; x.c.note = 60; x.c.held = true; x.c.velocity = 1;
        x.block(*dry, 128); y.settle(); x.c.held = false; x.run(*dry, 5); Report rep; x.u.report(rep); float most = 0; for (float v : rep.ring) most = std::max(most, std::isfinite(v) ? v : 1e9f); std::printf("      fifty tongues on 212 Hz: after 5 s they ring at %.3g\n", double(most)); const float early = x.run(*dry, 1); x.run(*dry, 20); const float late_ = x.run(*dry, 1);
        check(late_ < 0.5f * early, "fifty tongues on the board's own note die away", double(late_ / early));
    }
    // 11: the drum drives the board
    {
        const auto s = [](const char* board) { return beats("[0,0.3]", std::string(",\"board\":") + board); };
        const auto a = play(*s("0"), 0, 16, 128), b = play(*s("100"), 0, 16, 128);
        check(apart(a, 0, b, 0) > -40, "the drum is heard in the board, dB of it", apart(a, 0, b, 0));
        std::printf("      the drum alone: board off %.1f dB, full %.1f dB\n", loud(a), loud(b));
    }
    // 12: a rattle is known for one
    {
        const auto hard = beats("[0,0.36]", "", ",\"spring\":150"), soft = beats("[0,0.12]", "", ",\"spring\":0");
        const auto a = happens(*hard, 15, 31), b = happens(*soft, 15, 31);
        check(count(a, STRIKE) == 1 && count(a, RATTLE) >= 1, "one blow, and its rattle beside it", count(a, RATTLE));
        check(count(b, STRIKE) == 1, "a soft blow is a blow, mm/s", b.empty() ? 0 : double(first(b, STRIKE, DRUM)->how));
    }
    // 14
    {
        int worst = 0;
        for (const char* stiff : { "0.5", "20" }) for (const char* gap : { "0", "0.2" }) {
            const auto s = read(fullest(std::string(",\"comb\":{\"stiff\":") + stiff + ",\"gap\":" + gap + "}"));
            Train t; t.begin(s->works, 0);
            for (int k = 0; k < 64 * 40; ++k) { const int before = t.events; for (int i = 0; i < STEPS / 40; ++i) t.step(s->works, NONE_); worst = std::max(worst, t.events); t.heard(before); }
        }
        std::printf("      the most that happens in two blocks of 5 ms: %d, of %d there is room for\n", worst, Train::QUEUE);
        check(worst < Train::QUEUE, "a full plate drops nothing", worst);
        const auto odd = read(arbors({ 16, 16 }) + ",\"box\":{\"arbor\":1,\"pins\":[[1.25,0.01],7,[-0.25,0.2,3]]}}");
        const Disc& w = odd->works.disc[0];
        check(w.pins == 2 && w.pin[0].turn == 0.25f && w.pin[0].high == 0.04f && w.pin[1].turn == 0.75f && w.pin[1].lane == 3, "a pin is read as the page reads it", w.pins);
        Tongue t; t.make(262, 1, 0, 48000); float x = 0; for (int i = 0; i < 4800; ++i) x = t.run(i < 400 ? 1e-7f * std::sin(TURN * 262 * float(i) / 48000) : 0, 0.99f); t.touch(); for (int i = 0; i < 4800; ++i) x = t.run(0, 0.99f);
        check(t.power() < 1e-14f, "a pin on a tongue that rings with the board stops it", std::sqrt(double(t.power()))); (void)x;
        float tune[128]; for (int i = 0; i < 128; ++i) tune[i] = float(i);
        const auto s = one("[0,0.04,0]"); Rig r(*s); r.clk.running = false; r.c.tune = tune; r.block(*s, 64); tune[64] = 71; StruckNotes q; q.add(0, 64, false); r.c.struck = &q; r.c.note = 64; r.c.held = true; r.block(*s, 128); r.c.struck = nullptr; r.run(*s, 0.4); r.block(*s, 8192);
        check(std::fabs(pitch(r.L.data(), 8192, 48000) - 494) < 6, "one key tuned otherwise is heard so, Hz", pitch(r.L.data(), 8192, 48000));
    }
}

// ---------------------------------------------------------------- the wide bench (docs/FOURTH-HAND-2.md)
static std::string train(const std::string& links, int n) {
    std::string a = "{\"arbors\":[[16]";
    for (int i = 1; i < n; ++i) a += ",[16]";
    return a + "],\"links\":[" + links + "]";
}
static void wide() {
    // ovals: a turn for a turn, quicker and slower inside it
    {
        const auto s = read(train("[\"oval\",0,1,0.3,0]", 2) + "}");
        Train t; t.begin(s->works, 0);
        double lo = 9, hi = 0;
        while (t.at < 64L * STEPS) { t.step(s->works, NONE_); if (t.at > 16L * STEPS) { const double q = t.speed[1] / t.speed[0]; lo = std::min(lo, q); hi = std::max(hi, q); } }
        check(std::fabs(turned(t, 1) - 4) < 0.02, "ovals: four turns for four", turned(t, 1));
        check(hi > 1.6 && lo < 0.62, "and at its quickest it is that much quicker than at its slowest", hi / lo);
    }
    // a clutch: one turn of four, and it stands for three
    {
        const auto s = read(train("[\"clutch\",0,1,4,1,0]", 2) + ",\"cams\":[" + cam(1, "[0.25,0.3]") + "]}");
        Train t; t.begin(s->works, 0); run(t, s->works, 8); const double in = turned(t, 1);
        run(t, s->works, 24); const double a = turned(t, 1); run(t, s->works, 60); const double b = turned(t, 1); run(t, s->works, 80);
        check(std::fabs(in - 0.5) < 0.03 && std::fabs(a - 1) < 0.02 && std::fabs(b - a) < 0.005 && std::fabs(turned(t, 1) - 2) < 0.02, "a clutch holds one turn in four, and stands for three", turned(t, 1));
        const auto v = happens(*s, 0, 128);
        check(count(v, STRIKE) == 2 && std::fabs(first(v, STRIKE, DRUM)->at - 4) < 0.6, "so what it drives strikes once in four bars", count(v, STRIKE));
    }
    // the bellows: up at its place, down after its length, and heavy to lift
    {
        const auto s = read(train("[\"teeth\",0,1,8,8]", 2) + ",\"bellows\":[{\"arbor\":1,\"voices\":3,\"low\":48,\"falls\":[[0.25,0.4,0.5]]}],\"drive\":{\"weight\":3}}");
        const auto v = happens(*s, 16, 32);
        const Event *up = first(v, BREATH, 0), *down = first(v, SHUT, 0);
        check(up && down && std::fabs(up->at - 20) < 0.3 && std::fabs(down->at - 28) < 0.3, "a bellows is up at a quarter and down at three", up && down ? down->at - up->at : 0);
        Train t; t.begin(s->works, 0); float most = 0; while (t.at < 32L * STEPS) { t.step(s->works, NONE_); t.heard(t.events); most = std::max(most, t.load[1]); }
        check(most > 0.05f, "and the train feels it, of its weight", double(most));
        Rig r(*s, 48000); r.crank(true); r.run(*s, 0.45); const float early = r.run(*s, 0.02), late_ = r.run(*s, 0.6), after = (r.run(*s, 1.2), r.run(*s, 0.02));
        check(early < 1e-6f && late_ > 0.02f && after < 1e-3f, "its air is heard while it is up", double(late_));
    }
    // the bodies: each heard, none too loud, and a cymbal rings on where a block does not
    {
        const char* what[] = { "skin", "snare", "bell", "block", "cowbell", "hat", "openhat", "crash", "ride", "tambourine" };
        const int hz[] = { 62, 190, 700, 500, 560, 420, 420, 300, 400, 2600 };
        for (int i = 0; i < 10; ++i) {
            const auto s = beats("[0,0.3]", "", std::string(",\"pad\":10,\"what\":\"") + what[i] + "\",\"hz\":" + std::to_string(hz[i]));
            const auto x = play(*s, 0, 16, 128); float most = 0; double e[2] = {};
            for (size_t k = 0; k < x.size(); ++k) { most = std::max(most, std::fabs(x[k])); if (k < 9600) e[0] += x[k] * x[k]; else if (k > 48000 && k < 57600) e[1] += x[k] * x[k]; }
            std::printf("      %-10s peak %.2f, %.1f dB, a second on %.1f dB\n", what[i], most, 10 * std::log10(e[0] / 9600 + 1e-20), 10 * std::log10(e[1] / 9600 + 1e-20));
            check(most > 0.03f && most < 0.95f, what[i], double(most));
        }
        const std::string cams = cam(1, "[0,0.3]", ",\"what\":\"openhat\",\"hz\":420,\"pad\":0"), shut = "," + cam(1, "[0.25,0.3]", ",\"what\":\"hat\",\"hz\":420");
        const auto open = play(*read(arbors({ 16, 16 }) + ",\"cams\":[" + cams + "]}"), 0, 8, 128), both = play(*read(arbors({ 16, 16 }) + ",\"cams\":[" + cams + shut + "]}"), 0, 8, 128);
        double a = 1e-20, b = 1e-20; for (size_t k = 28000; k < 40000; ++k) { a += open[k] * open[k]; b += both[k] * both[k]; }
        check(10 * std::log10(a / b) > 6, "a hat that shuts ends the open one, dB", 10 * std::log10(a / b));
    }
    // the lock: a pin off the scale is drawn to it, and to the chord of its own moment
    {
        const auto chords = [](const void*, double at, int& root) -> uint16_t { root = at < 16 ? 0 : 5; return at < 16 ? uint16_t(1 | 1 << 4 | 1 << 7) : uint16_t(1 << 5 | 1 << 9 | 1); };
        const auto lane = [&](const char* lock, int turn) {
            const auto s = one("[0,0.3,1],[0.5,0.3,2]", std::string(",\"lock\":\"") + lock + "\"");
            Rig r(*s); r.crank(true); r.c.scale = 0xAB5; r.c.chordAt = chords;
            Report v; std::vector<int> got; double last = -1;
            for (int k = 0; k < 8 * 6000 * 3 / 64; ++k) { r.block(*s, 64); r.u.report(v); for (int i = 0; i < v.events; ++i) if (v.event[i].kind == PLUCK && v.event[i].at > last) { last = v.event[i].at; got.push_back(v.event[i].lane); } }
            return size_t(turn) < got.size() ? got[size_t(turn)] : -1;
        };
        check(lane("", 0) == 1 && lane("SCALE", 0) == 0 && lane("SCALE", 1) == 2, "locked to the scale, C sharp is C and D stays", lane("SCALE", 0));
        check(lane("CHORD", 1) == 0 && lane("CHORD", 2) == 0 , "to the chord, D is C", lane("CHORD", 1));
        const auto up = [&] { const auto s = one("[0,0.3,4]", ",\"lock\":\"CHORD\""); Rig r(*s); r.crank(true); r.c.chordAt = chords; Report v; int a = -1, b = -1; for (int k = 0; k < 3 * 96000 / 64; ++k) { r.block(*s, 64); r.u.report(v); for (int i = 0; i < v.events; ++i) if (v.event[i].kind == PLUCK) (v.event[i].at < 16 - 0.5 ? a : b) = v.event[i].lane; } return a * 100 + b; }();
        check(up == 405, "and the bar that the chord changes on has the new one: E, then F", up);
    }
    // the road: what another track is to play is told before the block, on its sample, whatever the block
    {
        const auto s = read(arbors({ 16, 16 }) + "," + box(1, "[0,0.3,3,0.1],[0.3,0.3,5,0.1]") + ",\"cams\":[" + cam(1, "[0.5,0.3]", ",\"to\":4,\"note\":38,\"drum\":1") + "]}");
        const auto told = [&](int n) {
            Rig r(*s); r.crank(true); std::vector<long> at; Unit::Note note[Unit::NOTES]; StruckNotes keys; keys.add(0, 0, false);
            for (long i = 0; i < 96000; i += n) { r.c.struck = i ? nullptr : &keys; const int k = r.u.ahead(*s, n, r.clk, r.c, note); for (int j = 0; j < k; ++j) { at.push_back(i + note[j].in); at.push_back((note[j].to * 1000 + note[j].note) * (note[j].vel ? 1 : -1)); } r.c.struck = nullptr; r.block(*s, n); }
            return at;
        };
        const auto a = told(128), b = told(500), c = told(64);
        check(a == b && a == c && a.size() == 4 && a[1] == 4038 && a[3] == -4038 && std::labs(a[2] - a[0] - 6000) < 2, "a hammer of another track's: one note, on one sample in any block", a.empty() ? -1 : double(a[0]));
        const auto silent = play(*read(arbors({ 16, 16 }) + ",\"cams\":[" + cam(1, "[0.5,0.3]", ",\"to\":4") + "]}"), 0, 32, 128);
        check(loud(silent) < -120, "and it makes no sound of its own", loud(silent));
    }
    // the rod goes to and fro with its arbor
    {
        const auto s = read(train("[\"teeth\",0,1,8,16]", 2) + ",\"rod\":{\"arbor\":1}}"); Rig r(*s); r.crank(true); r.run(*s, 0.05); const float a = r.u.rod(); r.run(*s, 2); const float b = r.u.rod();
        check(a > 0.9f && b < -0.9f, "a rod is out at the start and in after half a turn", double(b));
    }
}

// ---------------------------------------------------------------- what a reader found (docs/reviews/fourth-hand-wide.md)
static void readers() {
    // 1: eight times quicker, eight times over: no wheel turns so fast that a block of it cannot be worked out
    {
        std::string a = "{\"arbors\":[[16]", l = "],\"links\":[";
        for (int i = 1; i <= 9; ++i) { a += ",[8,64]"; l += std::string(i > 1 ? "," : "") + "[\"teeth\"," + std::to_string(i - 1) + "," + std::to_string(i) + ",32,4]"; }
        const auto s = read(a + l + "]," + box(9, "[0,0.3,1],[0.25,0.3,2],[0.5,0.3,3],[0.75,0.3,4]") + "}");
        double most = 0; for (double v : s->works.rate) most = std::max(most, std::fabs(v));
        check(most <= 16, "no wheel turns more than once a sixteenth", most);
        if (most <= 16) {
            Rig r(*s); r.crank(true); r.clk.pos16 = 15990; const auto t0 = std::chrono::steady_clock::now(); r.block(*s, 128);
            const double took = std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - t0).count();
            check(took < 60, "and a seek in such a train is worked out, ms", took);
        }
    }
    // 6: a bellows that is up goes on, and shuts, whatever is changed meanwhile
    {
        const auto air = [](const char* falls, const char* more) { return read(train("[\"teeth\",0,1,8,8]", 2) + ",\"bellows\":[{\"arbor\":1,\"voices\":3,\"low\":48,\"falls\":[" + falls + "]}],\"drive\":{\"weight\":3}" + more + "}"); };
        const auto s = air("[0.25,0.4,0.25]", ""), board = air("[0.25,0.4,0.25]", ",\"board\":20"), bare = air("", "");
        Rig r(*s); r.crank(true); r.run(*s, 0.8); const float on = r.run(*board, 0.1), then = (r.run(*board, 0.75), r.run(*board, 0.05));
        check(on > 0.01f && then < 0.05f * on, "the board turned under a breath: it goes on, and it ends", double(then));
        Rig q(*s); q.crank(true); q.run(*s, 0.8); q.run(*bare, 1.2); check(q.run(*bare, 0.1) < 1e-3f, "its steps taken away, the air is let out", double(q.run(*bare, 0.1)));
        const auto lone = [](const char* more) { return read("{\"arbors\":[[16],[16]],\"cams\":[" + cam(1, "[0,0.3]") + "]" + more + "}"); };
        const auto a = lone(""), b = lone(",\"board\":20"); Rig x(*a); x.crank(true); x.run(*a, 2); check(x.run(*b, 1) < 1e-6f, "a hammer that nothing turns does not strike when a setting is turned", double(x.run(*b, 0.1)));
    }
    // 10: a wheel under a finger stays under it when something is put on the plate
    {
        const auto s = read("{\"arbors\":[[16],[24],[16]],\"names\":[\"1\",\"2in\",\"3in\"],\"links\":[[\"teeth\",0,1,8,12],[\"teeth\",1,2,12,8]]," + box(2, "[0,0.3,1],[0.5,0.3,4]") + "}");
        const auto more = read("{\"arbors\":[[16],[24],[16],[24]],\"names\":[\"1\",\"9in\",\"2in\",\"3in\"],\"links\":[[\"teeth\",0,2,8,12],[\"teeth\",2,3,12,8]]," + box(3, "[0,0.3,1],[0.5,0.3,4]") + "}");
        Rig r(*s); r.crank(true); r.run(*s, 1); r.u.touch(true, 0, 0, 16); r.run(*s, 1.3); Report a, b; r.u.report(a); r.block(*more, 128); r.u.report(b);
        const auto turn = [](const Report& q, int i) { return double(q.frame[q.frames - 1].turn[i]) / 65536; };
        const auto off = [](double x) { x -= std::floor(x + 0.5); return std::fabs(x) * 360; };
        check(a.owed > 3 && std::fabs(a.owed - b.owed) < 0.2, "held for 1.3 s, then a loose gear put in: it is as far behind as it was", double(b.owed - a.owed));
        check(off(turn(a, 0) - turn(b, 0)) < 3 && off(turn(a, 2) - turn(b, 3)) < 3, "and no wheel of it jumps, degrees", std::max(off(turn(a, 0) - turn(b, 0)), off(turn(a, 2) - turn(b, 3))));
        r.run(*more, 0.3); r.u.report(b); check(b.owed > a.owed, "and the finger has it still", double(b.owed));
    }
    // 7: what another track holds is let go when the wheel has turned that far, not when an even one would have
    {
        const auto s = read("{\"arbors\":[[16],[16]],\"links\":[[\"clutch\",0,1,4,1,0]],\"bellows\":[{\"arbor\":1,\"to\":4,\"voices\":1,\"falls\":[[0.25,0.4,0.25]]}],\"drive\":{\"weight\":4}}");
        Rig r(*s); r.crank(true); Unit::Note note[Unit::NOTES]; StruckNotes keys; keys.add(0, 0, false); double on = -1, off = -1; const double inc = r.clk.inc16;
        for (long i = 0; i < 6000 * 40 && off < 0; i += 128) { r.c.struck = i ? nullptr : &keys; const int k = r.u.ahead(*s, 128, r.clk, r.c, note); for (int j = 0; j < k; ++j) (note[j].vel ? on : off) = double(i + note[j].in) * inc; r.block(*s, 128); }
        check(on > 3.9 && std::fabs(off - on - 4) < 0.3, "behind a clutch, a breath of four steps is held for four, sixteenths", off - on);
    }
    // every blow is its own: a step of one height falls as the wheels stand, and no two in a bar are quite alike; the same place is always the same
    {
        const auto s = read("{\"arbors\":[[16],[24],[16]],\"links\":[[\"teeth\",0,1,8,12],[\"teeth\",1,2,12,8]],\"cams\":[" + cam(2, "[0,0.3],[0.25,0.3],[0.5,0.3],[0.75,0.3]") + "],\"drive\":{\"weight\":4}}");
        const auto v = happens(*s, 16, 64), w = happens(*s, 32, 64); std::vector<double> how; for (const Event& e : v) if (e.kind == STRIKE) how.push_back(double(e.how));
        double lo = 1e9, hi = 0; for (double x : how) { lo = std::min(lo, x); hi = std::max(hi, x); }
        check(how.size() == 12 && hi / lo > 1.08 && hi / lo < 1.7, "twelve blows of one step are not one blow", hi / lo);
        const Event *a = nullptr, *b = nullptr; for (const Event& e : v) if (e.kind == STRIKE && std::fabs(e.meant - 40) < 0.1) a = &e; for (const Event& e : w) if (e.kind == STRIKE && std::fabs(e.meant - 40) < 0.1) b = &e;
        check(a && b && std::fabs(a->how - b->how) < 0.02 * a->how, "and each is the same whenever the song is there", a && b ? double(a->how - b->how) : -1);
    }
}

int main() {
    movement();
    reviewed();
    wide();
    readers();
    // ---- the comb gives
    const auto free = with(), held = with(",\"comb\":{\"held\":1}");
    const auto a = happens(*free, 15.9, 31.9), b = happens(*held, 16, 32);
    check(count(a, MISS) == 2, "a loud pin beside two quiet ones: the comb rises and both miss", count(a, MISS));
    check(first(a, PLUCK, 9) != nullptr, "the same quiet pin alone is heard");
    check(count(b, MISS) == 0 && count(b, PLUCK) == count(a, PLUCK) + 2, "held in a clamp, both come back", count(b, PLUCK));
    check(first(b, PLUCK, 0)->how > 1.2f * first(a, PLUCK, 0)->how, "and the loud one is louder", double(first(b, PLUCK, 0)->how / first(a, PLUCK, 0)->how));

    // ---- the weight pulls through the train: what is heavy to lift comes late, and the more so the lighter the weight
    const auto full = [](const char* weight) { return happens(*one("[0,0.3,0],[0,0.3,4],[0,0.3,7],[0,0.3,12],[0,0.3,16],[0.5,0.12,3]", std::string(",\"comb\":{\"stiff\":20},\"drive\":{\"weight\":") + weight + "}"), 15.9, 31.9); };
    const double strong = late(first(full("4"), PLUCK, 0)), weak = late(first(full("0.45"), PLUCK, 0)), alone = late(first(full("0.45"), PLUCK, 3));
    check(weak - strong > 3, "a chord comes later on a light weight, ms at 120", weak - strong);
    check(weak - alone > 3, "and a quiet pin alone does not: the difference, ms", weak - alone);

    // ---- the hammer's spring
    const auto hit_ = beats("[0.25,0.3]"), slack = beats("[0.25,0.3]", "", ",\"spring\":0");
    const auto c = happens(*hit_, 15.9, 31.9), d = happens(*slack, 15.9, 31.9);
    const Event *hit = first(c, STRIKE, DRUM), *soft = first(d, STRIKE, DRUM);
    check(hit && soft && hit->how > 4 * soft->how, "with no spring the hammer lands far more softly", hit && soft ? double(hit->how / soft->how) : 0);
    check(late(soft) - late(hit) > 20, "and later, ms", late(soft) - late(hit));
    const auto drum = [](const char* spring) { return play(*beats("[0.25,0.3]", "", std::string(",\"spring\":") + spring), 0, 32, 128); };
    const double fell = loud(drum("100")) - loud(drum("0"));
    check(fell > 12, "which is heard, dB", fell);

    // ---- beat error is swing, and a heavy flywheel irons it out
    const auto swing = [](const char* fly) {
        const auto s = one("[0,0.2,3],[0.0625,0.2,5]", std::string(",\"drive\":{\"error\":90,\"weight\":4,\"fly\":") + fly + "}");
        const auto v = happens(*s, 15.9, 31.9);
        return late(first(v, PLUCK, 5)) - late(first(v, PLUCK, 3));
    };
    const double light = swing("0"), heavy = swing("100");
    check(std::fabs(light - 27.04) < 1.5, "90 degrees of beat error is 60.8% swing on a light flywheel, ms late", light);
    check(std::fabs(heavy) < 8, "and is gone on a heavy one", heavy);

    // ---- one answer
    {
        const auto x = happens(*free, 0, 96), y = happens(*free, 0, 96);
        double most = x.size() == y.size() ? 0 : 1e9;
        for (size_t i = 0; i < x.size() && i < y.size(); ++i) most = std::max(most, std::fabs(x[i].at - y[i].at) + std::fabs(double(x[i].how - y[i].how)));
        check(most == 0 && x.size() > 20, "asked twice, the same to the last bit", most);
        const auto z = happens(*free, 40, 96); double off = 0; size_t k = 0;
        for (const Event& e : x) if (e.at >= 40 && k < z.size()) off = std::max(off, std::fabs(e.at - z[k++].at) * 125000);
        check(k == z.size() && off < 100, "asked from the middle, the same within microseconds", off);
    }
    const auto whole = play(*free, 0, 96, 128);
    for (int block : { 37, 64, 512 }) check(apart(whole, 0, play(*free, 0, 96, block), 0) < -100, "any block size, dB apart", apart(whole, 0, play(*free, 0, 96, block), 0));
    const auto from = play(*free, 37, 48, 128);
    check(apart(whole, 37 * 6000, from, 9600) < -12, "from the middle, the same after 0.2 s, dB apart", apart(whole, 37 * 6000, from, 9600));
    {
        const auto x = play(*free, 0, 32, 128, 60), y = play(*free, 0, 32, 128, 180);
        check(loud(x) < 0 && loud(y) < 0 && loud(x) > -60, "at any tempo", loud(y));
    }
    // a pin on the first beat is heard when the song starts there
    {
        const auto v = play(*one("[0,0.3,3]"), 0, 4, 128);
        check(loud(v) > -60, "the first beat is there at the start", loud(v));
    }
    // the fullest machine there is, for a long time: it stays finite and in range
    {
        const auto v = play(*read(fullest(",\"comb\":{\"held\":1,\"gap\":0}")), 0, 256, 128);
        float most = 0;
        for (float x : v) most = std::max(most, std::fabs(x));
        check(most < 3 && most > 0.05f, "full and loud, it stays in range", double(most));
    }
    std::printf("      one takes %zu bytes, its text read %zu\n", Unit::bytes(), sizeof(Spec));
    check(Unit::bytes() < 64 * 1024, "one is a store of a fixed size, bytes", double(Unit::bytes()));
    for (const char* junk : { "", "[]", "7", "{\"arbors\":7}", "{\"arbors\":[[]],\"links\":[[\"teeth\",0,0,1,1]]}", "{\"arbors\":[[16],[16]],\"links\":[[\"teeth\",0,1,0,-1],[\"cross\",5,1]],\"box\":{\"arbor\":9,\"pins\":[null,3]},\"bellows\":[{\"arbor\":0,\"falls\":[[],[1e99]]}]}", "{\"arbors\":[[1e99]],\"cams\":[{\"arbor\":0,\"falls\":[[9e99,1]]}],\"rod\":{\"arbor\":-3}}" })
        play(*read(junk), 0, 8, 128);
    std::printf(failed ? "%d FAILED\n" : "all good\n", failed);
    return failed ? 1 : 0;
}
