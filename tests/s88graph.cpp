// NEURAL 9'S GRAPH (src/stellate88/Graph.h, Unit.h, Joint.h): units, cables, joints, and what docs/MODELLER.md 7 asks.
//   the declarations: every unit made, played and finite; its numbers round trip
//   joints: the energy books, to rounding, for hold, spring, turn and two laws on one line, with every setting moving
//   a reed on the fitted cello, two-way, in tune over two octaves (item 3)
//   a stand-in crowd on a piano's open strings, one set for all voices, heard by all (item 4)
//   a drum's shell grown to twice its size in a note: no jump, no energy gained (item 5)
//   a slur: the player's state unbroken (item 6, for the graph's own bow)
//   a patch changed under a note; a cube of eight patches with a place for each note; a patch in a slot
//   build/s88graph [name]   only the checks whose name holds `name`;  --time  the costs
#include "../src/stellate88/Graph.h"
#include "../src/stellate88/Maths.h"
#include <atomic>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <limits>
#include <new>
#include <set>
#include <string>
#include <vector>

static std::atomic<bool> guarded { false };
static std::atomic<long> allocations { 0 };
void* operator new(std::size_t n) { if (guarded.load(std::memory_order_relaxed)) allocations.fetch_add(1); if (void* p = std::malloc(n ? n : 1)) return p; throw std::bad_alloc(); }
void* operator new[](std::size_t n) { return operator new(n); }
void operator delete(void* p) noexcept { std::free(p); }
void operator delete[](void* p) noexcept { std::free(p); }
void operator delete(void* p, std::size_t) noexcept { std::free(p); }
void operator delete[](void* p, std::size_t) noexcept { std::free(p); }

using namespace s88;
using namespace s88::graph;
namespace {
int failures = 0;
constexpr double SR = 48000;
constexpr int CTL = 16;
void check(bool ok, const std::string& w) { std::printf("%s %s\n", ok ? "ok  " : "FAIL", w.c_str()); if (!ok) ++failures; }
std::string num(double v) { char b[32]; std::snprintf(b, sizeof b, "%.4g", v); return b; }

struct Player { // one or more voices of a patch, played by hand
    Program P; Numbers N; std::vector<std::unique_ptr<Runtime>> v; std::unique_ptr<Shared> shared;
    std::vector<Context> c; std::vector<Expr> x; uint64_t now = 0; std::string why; bool ok = false;
    std::vector<uint8_t> on;
    explicit Player(const std::string& json, int voices = 1) {
        bool good = false; const Json j = Json::parse(json, &good); Cube cube;
        if (!good) { why = "not JSON"; return; }
        if (!Cube::read(j, cube, &why) || !compile(cube, P, N, &why)) return;
        if (P.anyShared) { shared = std::make_unique<Shared>(); if (!shared->build(P, SR, &why)) return; }
        x.resize(size_t(voices)); c.resize(size_t(voices)); on.assign(size_t(voices), 0);
        for (int i = 0; i < voices; ++i) { v.push_back(std::make_unique<Runtime>()); if (!v.back()->build(P, SR, false, &why)) return; if (shared) v.back()->attach(shared.get()); v.back()->reset(); c[size_t(i)].num = &N; c[size_t(i)].expr = &x[size_t(i)]; }
        ok = true;
    }
    void note(int i, double hz, float vel, bool slur = false) {
        Context& q = c[size_t(i)]; q.hz = hz; q.vel = vel; q.held = true; q.now = now; q.n = CTL; q.key = int(std::lround(69 + 12 * std::log2(hz / 440)));
        if (!slur) { v[size_t(i)]->reset(); x[size_t(i)].start({}); }
        unit::NoteOn n; n.hz = hz; n.key = q.key; n.vel = vel; n.seed = uint32_t(i * 7 + 3); n.slur = slur; v[size_t(i)]->start(n, q); on[size_t(i)] = 1;
    }
    void off(int i) { c[size_t(i)].held = false; }
    template <class F> std::vector<float> run(double seconds, F&& each) {
        std::vector<float> out; const long n = long(seconds * SR / CTL); out.reserve(size_t(n * CTL));
        guarded = true;
        for (long b = 0; b < n; ++b) {
            guarded = false; each(double(b) * CTL / SR); guarded = true;
            float L[CTL] = {}, R[CTL] = {};
            for (size_t i = 0; i < v.size(); ++i) { if (!on[i]) continue; c[i].now = now; c[i].n = CTL; v[i]->control(c[i]); for (int k = 0; k < CTL; ++k) { float l, r; v[i]->tick(0, l, r); L[k] += l; R[k] += r; } if (v[i]->done()) on[i] = 0; }
            if (shared) { Context q = c[0]; q.now = now; shared->render(q, L, R, CTL); }
            guarded = false;
            for (int k = 0; k < CTL; ++k) out.push_back(.5f * (L[k] + R[k]));
            now += CTL;
        }
        guarded = false;
        return out;
    }
    std::vector<float> run(double s) { return run(s, [](double) {}); }
};
double rms(const std::vector<float>& a, double from, double to) { double s = 0; long n = 0; for (long i = long(from * SR); i < long(to * SR) && i < long(a.size()); ++i) { s += double(a[size_t(i)]) * a[size_t(i)]; ++n; } return n ? std::sqrt(s / double(n)) : 0; }
double peakOf(const std::vector<float>& a) { double m = 0; for (float x : a) m = std::max(m, double(std::fabs(x))); return m; }
bool finite(const std::vector<float>& a) { for (float x : a) if (!std::isfinite(x)) return false; return true; }
double cents(double a, double b) { return 1200 * std::log2(a / b); }
// the period: the autocorrelation's best near the note (within half a semitone to a tone), by parabola
double pitch(const std::vector<float>& a, double from, double to, double near, double tone = 2) {
    const long i0 = long(from * SR), n = std::min(long(a.size()) - i0, long((to - from) * SR));
    // several periods on: the error falls as they add up
    int per = std::max(1, int(near * .04));
    auto r = [&](long lag) { double x = 0, y = 0, z = 0; for (long i = 0; i + lag < n; ++i) { const double p = a[size_t(i0 + i)], q = a[size_t(i0 + i + lag)]; x += p * q; y += p * p; z += q * q; } return x / std::sqrt(y * z + 1e-30); };
    double hz = near;
    for (int k = 1; ; k = std::min(per, k * 3)) {
        const double w = k == 1 ? tone : .6 / k;
        long lo = long(k * SR / (hz * std::exp2(w / 12))), hi = long(k * SR / (hz * std::exp2(-w / 12))) + 1, best = lo; double m = -2;
        for (long l = lo; l <= hi; ++l) { const double v = r(l); if (v > m) { m = v; best = l; } }
        const double p = r(best - 1), q = r(best + 1), d = (p - q) / (2 * (p - 2 * m + q) + 1e-30);
        hz = k * SR / (double(best) + (std::fabs(d) < 1 ? d : 0));
        if (k >= per) break;
    }
    return hz;
}

// ---------------------------------------------------------------- the declarations
void units() {
    std::printf("-- units\n");
    int bad = 0, silent = 0; std::string names, quiet; const auto& list = unit::all();
    for (const auto* d : list) {
        const std::string n = d->name;
        std::string cfg = n == "nest" ? R"(,"config":{"slots":[{"unit":"osc"}]})" : "";
        // a law is played on something of its own domain
        std::string more, joints;
        if (!d->port.empty()) {
            const auto& p = d->port[0]; const bool law = p.role == unit::Role::Law;
            if (law) { more = p.domain == unit::Domain::Mech ? R"(,{"name":"on","unit":"string"})" : R"(,{"name":"on","unit":"tube"})"; joints = std::string("[\"a.") + p.name + "\"," + (p.domain == unit::Domain::Mech ? "\"on.contact\"" : "\"on.mouth\"") + "]"; }
            else { more = p.domain == unit::Domain::Mech ? R"(,{"name":"on","unit":"hammer"})" : R"(,{"name":"on","unit":"reed"})"; joints = std::string("[\"") + (p.domain == unit::Domain::Mech ? "on.head" : "on.mouth") + "\",\"a." + p.name + "\"]"; }
        }
        std::string push; if (d->port.empty() && d->findIn("in") >= 0) { more = R"(,{"name":"src","unit":"osc","level":0})"; push = R"(["src","a.in"])"; }
        if (d->findIn("left") >= 0) { more = R"(,{"name":"src","unit":"osc","level":0})"; push = R"(["src","a.left"])"; } // (an effect: UnitFx.cpp)
        if (n == "fx:program") cfg = R"(,"config":{"program":{"mc":1,"name":"HALF","code":[["BMULI",0,0,0,0.5],["BMULI",1,1,0,0.5]]}})";
        Player p(std::string("{\"v\":2,\"slots\":[{\"name\":\"a\",\"unit\":\"") + n + "\",\"level\":1" + cfg + "}" + more + "],\"cables\":[" + push + "],\"joints\":[" + joints + "]}");
        if (!p.ok) { ++bad; names += " " + n + " (" + p.why + ")"; continue; }
        p.note(0, 220, .8f); allocations = 0;
        auto a = p.run(.35); p.off(0); const auto b = p.run(.25);
        if (!finite(a) || !finite(b) || peakOf(a) > 200 || p.v[0]->broken() || allocations) { ++bad; names += " " + n + " (peak " + num(peakOf(a)) + ", broken " + std::to_string(p.v[0]->broken()) + ", " + std::to_string(allocations) + " allocations)"; }
        // (whole instruments play what their config says: with none there are no waves, no voices on, no tracks of the engine's)
        else if (n == "wavecube" || n == "dronelab" || n == "eightyfive" || n == "track") continue;
        else if (peakOf(a) < 1e-5 && n != "part:bolt" && n != "part:string.bridged" && n != "play:rattle") { // (these three sound only through something else they are joined to)
             ++silent; quiet += " " + n; }
    }
    check(bad == 0, std::to_string(list.size()) + " units, each made, played and let go: finite, whole, nothing allocated" + names);
    check(silent == 0, "and each one sounds" + quiet);
    int off = 0; for (const auto* d : list) for (const auto& i : d->in) for (float t : { 0.f, .3f, 1.f }) if (std::fabs(unit::toNorm(i, unit::fromNorm(i, t)) - t) > 1e-3f) ++off;
    check(off == 0, "every input's value goes to 0..1 and back");
    std::string twice; for (const auto* d : list) { std::set<std::string> seen; for (const auto& i : d->in) if (!seen.insert(i.name).second) twice += std::string(" ") + d->name + "." + i.name; }
    check(twice.empty(), "and no unit has two inputs of one name" + twice);
    double worst = 0; for (int i = 0; i < 470; ++i) worst = std::max(worst, std::fabs(unit::tanPi(i * .001) / std::max(1e-9, std::tan(3.14159265358979 * i * .001)) - 1) * (i > 0));
    check(worst < 1e-9, "tanPi is the tangent (" + num(worst) + ")");
}

// ---------------------------------------------------------------- the books
// (in the engine's floats they close to about 3e-4 of what went in; built with S88_BANK_DOUBLE, to 1e-12)
struct Random { uint32_t s = 1; double u() { s = s * 1664525u + 1013904223u; return double(s >> 8) / 16777216.0; } };
void books() {
    std::printf("-- books\n");
    struct Case { const char* what; const char* json; };
    const Case cases[] = {
        { "a hammer on a string on a body, held", R"({"slots":[{"unit":"hammer"},{"unit":"string"},{"unit":"body"}],"joints":[["hammer.head","string.contact"],["string.bridge","body.mount"]]})" },
        { "the same by a spring", R"({"slots":[{"unit":"hammer"},{"unit":"string"},{"unit":"body"}],"joints":[["hammer.head","string.contact"],["string.bridge","body.mount","spring",{"stiff":0.5,"loss":0.2}]]})" },
        { "a tube turned onto a string", R"({"slots":[{"unit":"reed"},{"unit":"tube"},{"unit":"string"}],"joints":[["reed.mouth","tube.mouth"],["tube.mouth","string.contact","turn",{"ratio":0.4}]]})" },
        { "a reed and a bow on one string", R"({"slots":[{"unit":"bow"},{"unit":"reed"},{"unit":"string"}],"joints":[["bow.hair","string.contact"],["reed.mouth","string.contact","turn"]]})" },
        { "a jet across a tube on a body", R"({"slots":[{"unit":"jet"},{"unit":"tube"},{"unit":"body"}],"joints":[["jet.mouth","tube.edge"],["tube.edge","body.strike"]]})" },
        { "two folds in a tube on a body", R"({"slots":[{"name":"l","unit":"fold"},{"name":"r","unit":"fold","set":{"tune":3.5}},{"unit":"tube"},{"unit":"body"}],"joints":[["l.mouth","tube.mouth"],["r.mouth","tube.mouth"],["tube.mouth","body.strike"]]})" },
        { "a bow on the door stop", R"({"slots":[{"unit":"bow"},{"unit":"doorstop"}],"joints":[["bow.hair","doorstop.end"]]})" },
    };
    for (const Case& k : cases) for (int moving = 0; moving < 2; ++moving) {
        Player p(std::string(k.json)); if (!p.ok) { check(false, std::string(k.what) + ": " + p.why); continue; }
        p.v[0]->keepBooks(true); p.note(0, 196, .9f); p.v[0]->keepBooks(true);
        Random r; double most = 0, worst = 0, scale = 0; const Numbers base = p.N;
        auto a = p.run(1.0, [&](double) {
            const double in = p.v[0]->work(), e = p.v[0]->energy(), out = p.v[0]->lost();
            scale = std::max(scale, std::fabs(in) + 1e-12); most = std::max(most, e); worst = std::max(worst, std::fabs(in - e - out));
            if (moving) for (size_t i = 0; i < p.N.row[0].size(); ++i) if (r.u() < .02) p.N.row[0][i] = float(base.row[0][i] + (r.u() - .5) * .8 * (r.u() < .5 ? 1 : .2));
        });
        check(finite(a) && worst < 2e-3 * std::max(scale, most) && most > 0, std::string(k.what) + (moving ? ", everything moving" : "") + ": in less stored less lost, " + num(worst) + " J of " + num(std::max(scale, most)));
    }
}

// the bowed string loses what it loses and never gives it back: held, bent, bowed, let go, with a body, a tube or a spring
// at its bridge, or a reed on it, each joint's settings thrown about
void passive() {
    std::printf("-- a bowed string makes no energy\n");
    struct Case { const char* what; const char* json; };
    const Case cases[] = {
        { "the cello alone", R"({"slots":[{"unit":"cello"}]})" },
        { "the cello's bridge on a body", R"({"slots":[{"unit":"cello"},{"unit":"body"}],"joints":[["cello.bridge","body.mount"]]})" },
        { "by a spring", R"({"slots":[{"unit":"cello"},{"unit":"body"}],"joints":[["cello.bridge","body.mount","spring",{"stiff":0.6,"loss":0.1}]]})" },
        { "turned onto a tube", R"({"slots":[{"unit":"cello"},{"unit":"tube"}],"joints":[["cello.bridge","tube.mouth","turn"]]})" },
        { "a reed on the string", R"({"slots":[{"unit":"cello"},{"unit":"reed"}],"joints":[["reed.mouth","cello.contact","turn"]]})" },
    };
    for (const Case& k : cases) for (int moving = 0; moving < 2; ++moving) {
        Player p(std::string(k.json)); if (!p.ok) { check(false, std::string(k.what) + ": " + p.why); continue; }
        p.v[0]->keepBooks(true); p.note(0, 98, .8f); p.v[0]->keepBooks(true);
        Random r; double top = 0, fell = 0, put = 0, stored = 0; const Numbers base = p.N;
        auto a = p.run(3, [&](double t) {
            if (t > 2 && p.c[0].held) p.off(0);
            const double lost = p.v[0]->lost(); top = std::max(top, lost); fell = std::max(fell, top - lost);
            put = std::max(put, p.v[0]->work()); stored = std::max(stored, p.v[0]->energy());
            if (moving) { for (const auto& j : p.P.joints) if (r.u() < .02) p.N.row[0][size_t(j.num) + size_t(r.u() * 4)] = float(r.u()); p.c[0].hz = 98 * std::exp2(.5 / 12 * std::sin(t * 30)); }
        });
        // (a little seems to come and go: the string's last sample is counted at one end or the other)
        check(finite(a) && put > 0 && top > 0 && fell < .05 * stored, std::string(k.what) + (moving ? ", everything moving" : "") + ": put in " + num(put) + " J, lost " + num(top) + ", never fell by more than " + num(fell) + " (" + num(stored) + " on it at most)");
    }
}
// a player that belongs to the instrument: one hammer or bow for every note's string, joined and let go with the notes
void sharedPlayer() {
    std::printf("-- one player for all the notes\n");
    for (const char* u : { "bow", "reed" }) {
        const bool bow = std::string(u) == "bow";
        Player p(std::string(R"({"slots":[{"unit":")") + u + R"(","life":"instrument"},{"unit":"string"}],"joints":[[")" + u + (bow ? ".hair" : ".mouth") + R"(","string.contact")" + (bow ? "" : R"(,"turn")") + "]]}", 3);
        if (!p.ok) { check(false, std::string(u) + ": " + p.why); continue; }
        p.note(0, 196, .8f); auto one = p.run(1, [](double) {});
        p.note(1, 294, .8f); p.note(2, 440, .8f); auto three = p.run(1, [](double) {});
        for (int i = 0; i < 3; ++i) p.off(i);
        auto end = p.run(3, [](double) {});
        check(finite(one) && finite(three) && finite(end) && rms(one, .5, 1) > 1e-4 && rms(three, .5, 1) > 1e-4 && peakOf(three) < 32, std::string(u) + " plays one string at " + num(rms(one, .5, 1)) + " and three at " + num(rms(three, .5, 1)));
    }
}
// the plainest pairs, as anyone would first join them: loud enough, soon enough, and at the note
void players() {
    std::printf("-- a player and one thing to play\n");
    struct Pair { const char *what, *json; double by, cents; };
    for (const Pair& q : { Pair{ "a jet across a tube", R"({"slots":[{"unit":"jet"},{"unit":"tube"}],"joints":[["jet.mouth","tube.edge"]]})", .5, 20 },
                           Pair{ "a reed on a tube", R"({"slots":[{"unit":"reed"},{"unit":"tube"}],"joints":[["reed.mouth","tube.mouth"]]})", .5, 40 },
                           Pair{ "a bow on a bell", R"({"slots":[{"unit":"bow"},{"unit":"body","set":{"shape":5,"material":1,"decay":6}}],"joints":[["bow.hair","body.strike"]]})", 1, 20 },
                           Pair{ "a bow on a string", R"({"slots":[{"unit":"bow"},{"unit":"string"}],"joints":[["bow.hair","string.contact"]]})", .3, 20 } })
        for (double hz : { 110., 220., 440. }) {
            Player p(q.json); if (!p.ok) { check(false, std::string(q.what) + ": " + p.why); break; }
            p.note(0, hz, .8f); const auto a = p.run(1.6);
            const double r = rms(a, q.by, q.by + .1), c = cents(pitch(a, 1.1, 1.6, hz), hz);
            check(finite(a) && r > .04 && std::fabs(c) < q.cents, std::string(q.what) + " at " + num(hz) + ": " + num(r) + " after " + num(q.by) + " s, " + num(c) + " cents");
        }
}
// the song's own time, as a cable and in a slot
void songTime() {
    std::printf("-- the song's time\n");
    Player p(R"({"slots":[{"unit":"osc","level":0}],"cables":[["song.beat","osc.level",1]]})"); if (!p.ok) { check(false, p.why); return; }
    p.c[0].song = { 0, 1 / SR, 60, true }; p.note(0, 440, 1);
    auto a = p.run(2, [&](double t) { p.c[0].song.beat = t; });
    check(rms(a, .1, .2) < .4 * rms(a, .8, .9) && rms(a, 1.1, 1.2) < .4 * rms(a, 1.8, 1.9), "a beat a second swells twice in two");
}
void reedOnCello() {
    std::printf("-- cello\n");
    Player p(R"({"slots":[{"unit":"reed","set":{"noise":0}},{"unit":"cello"}],"joints":[["reed.mouth","cello.contact","turn"]]})");
    if (!p.ok) { check(false, p.why); return; }
    double worst = 0; std::string all;
    for (int key = 36; key <= 60; key += 2) {
        const double hz = 440 * std::exp2((key - 69) / 12.0);
        p.note(0, hz, .8f); auto a = p.run(1.6);
        const double got = pitch(a, .8, 1.5, hz), c = cents(got, hz), l = rms(a, .8, 1.5);
        worst = std::max(worst, std::fabs(c)); if (l < .005) worst = 999;
        all += " " + std::to_string(key) + ":" + num(c) + "c/" + num(l);
    }
    check(worst < 12, "a reed on the fitted cello, keys 36 to 60, cents and level:" + all);
    // two-way: what the reed does depends on the string (its flow is not the same on another string's pitch)
    check(std::fabs(p.v[0]->jointsOf().workOf(0)) > 0, "and the string takes the reed's work, " + num(p.v[0]->jointsOf().workOf(0)) + " J");
}

// the fitted bowed strings, their bow on them and their bridge open to what is joined there
void bridges() {
    std::printf("-- bridge\n");
    const auto patch = [](const std::string& model, const std::string& more, const std::string& joint) {
        return "{\"slots\":[{\"name\":\"s\",\"unit\":\"PHYS:" + model + "\"}" + more + "],\"joints\":[" + joint + "]}";
    };
    const std::string body = R"(,{"unit":"body","level":0,"set":{"shape":5}})", open = R"(,{"unit":"open_strings","level":1})";
    const struct { const char* name; int lo, hi; } four[] = { { "VIOLIN", 55, 88 }, { "VIOLA", 48, 76 }, { "CELLO", 36, 72 }, { "ARCO BASS", 30, 55 } };
    for (const auto& f : four) {
        double worst = 0, least = 9, most = 0; std::string bad;
        for (int key = f.lo; key <= f.hi; key += 3) {
            const double hz = 440 * std::exp2((key - 69) / 12.0);
            Player a(patch(f.name, "", "")), b(patch(f.name, body, R"(["s.bridge","body.mount"])"));
            if (!a.ok || !b.ok) { check(false, a.why + b.why); return; }
            a.note(0, hz, .7f); b.note(0, hz, .7f); const auto x = a.run(1.4), y = b.run(1.4);
            const double c = cents(pitch(y, .7, 1.4, hz), pitch(x, .7, 1.4, hz)), l = rms(y, .7, 1.4) / rms(x, .7, 1.4);
            if (std::fabs(c) > 10 || l < .5 || l > 2) bad += " " + std::to_string(key) + ":" + num(c) + "c x" + num(l);
            worst = std::max(worst, std::fabs(c)); least = std::min(least, l); most = std::max(most, l);
        }
        check(bad.empty(), std::string(f.name) + " with a body on its bridge: moved " + num(worst) + " cents at most, level " + num(least) + " to " + num(most) + " of a rigid bridge's" + bad);
    }
    // the bow leaves, and what hangs from the bridge rings; nothing grows
    Player a(patch("CELLO", "", "")), b(patch("CELLO", open, R"(["s.bridge","open_strings.bridge"])"));
    if (!b.ok) { check(false, b.why); return; }
    double tail[2]; int i = 0; bool falls = true;
    for (Player* p : { &a, &b }) { p->note(0, 146.83, .8f); p->run(1); p->off(0); const auto y = p->run(3); tail[i++] = rms(y, 1, 1.5); falls = falls && finite(y) && rms(y, 2.5, 3) <= rms(y, 1, 1.5) + 1e-9; }
    check(tail[1] > 10 * tail[0] + 1e-6 && falls, "a cello note let go, the open strings on its bridge ring: " + num(tail[0]) + " alone, " + num(tail[1]) + " with them, and it dies away");
    // how far a heavy bridge joint takes it: a wolf is a level that beats
    std::string all; for (float r : { 1.f, 4.f, 10.f, 20.f }) { double wild = 0; int at = 0;
        for (int key = 40; key <= 60; ++key) { Player w(patch("CELLO", R"(,{"unit":"body","level":0,"set":{"shape":5,"decay":1.5}})", "[\"s.bridge\",\"body.mount\",\"hold\",{\"ratio\":" + num(r) + "}]")); if (!w.ok) { check(false, w.why); return; }
            w.note(0, 440 * std::exp2((key - 69) / 12.0), .7f); const auto y = w.run(1.6); double lo = 9, hi = 0; for (double t = .6; t < 1.5; t += .03) { const double e = rms(y, t, t + .05); lo = std::min(lo, e); hi = std::max(hi, e); }
            if (!finite(y)) { check(false, "finite"); return; } const double beat = 20 * std::log10(hi / (lo + 1e-9)); if (beat > wild) { wild = beat; at = key; } }
        all += " " + num(r) + ": " + num(wild) + " dB at " + std::to_string(at) + ";"; }
    std::printf("     the level's widest beat by the joint's ratio:%s\n", all.c_str());
}

void openStrings() {
    std::printf("-- strings\n");
    const std::string j = R"({"slots":[{"unit":"crowd","level":0},{"unit":"open_strings"}],"joints":[["crowd.air","open_strings.bridge"]]})";
    Player p(j, 8); if (!p.ok) { check(false, p.why); return; }
    p.note(0, 220, 1); auto a = p.run(.6); p.off(0); auto b = p.run(1.0);
    check(rms(a, .2, .6) > 1e-4 && rms(b, .5, 1) > .1 * rms(a, .2, .6), "a stand-in crowd rings the open strings (" + num(rms(a, .2, .6)) + "), and they ring on after it (" + num(rms(b, .5, 1)) + ")");
    // one set for all voices: a second voice hears what the first left in them
    Player q(R"({"slots":[{"unit":"crowd","level":0},{"unit":"open_strings","level":0},{"unit":"string","level":1,"set":{"weight":3}}],"joints":[["crowd.air","open_strings.bridge"],["string.bridge","open_strings.bridge"]]})", 2);
    if (!q.ok) { check(false, q.why); return; }
    q.note(0, 220, 1); q.c[0].held = true; q.run(.5);
    q.note(1, 220, 0); auto h = q.run(.4); // (velocity 0: this voice does nothing itself)
    Player s(R"({"slots":[{"unit":"crowd","level":0},{"unit":"open_strings","level":0},{"unit":"string","level":1,"set":{"weight":3}}],"joints":[["crowd.air","open_strings.bridge"],["string.bridge","open_strings.bridge"]]})", 2);
    s.note(1, 220, 0); auto alone = s.run(.4);
    check(peakOf(alone) < 1e-6 && q.v[1]->energy() > 1e-12, "a silent voice's string is moved by the other's shout through them (" + num(q.v[1]->energy()) + " J)");
    double in = 0, e = q.shared->run.energy(); for (auto& w : q.v) { in += w->work(); e += w->energy(); }
    check(e <= in, "and holds no more than was put in (" + num(e) + " of " + num(in) + " J)");
}

void growingDrum() {
    std::printf("-- drum\n");
    Player p(R"({"slots":[{"unit":"hammer"},{"unit":"body","set":{"shape":3,"decay":3,"material":0.4}}],"joints":[["hammer.head","body.strike"]]})");
    if (!p.ok) { check(false, p.why); return; }
    int sizeAt = p.P.slots[1].num + p.P.slots[1].d->findIn("size"); const auto& I = p.P.slots[1].d->in[size_t(p.P.slots[1].d->findIn("size"))];
    p.note(0, 110, 1); p.run(.1);
    double last = 1e9, rise = 0; const double before = p.v[0]->energy();
    auto a = p.run(.5, [&](double t) { p.N.row[0][size_t(sizeAt)] = unit::toNorm(I, float(1 + std::min(1.0, t / .3))); const double e = p.v[0]->energy(); if (last < 1e8) rise = std::max(rise, e - last); last = e; });
    double jump = 0, top = peakOf(a); for (size_t i = 2; i < a.size(); ++i) jump = std::max(jump, double(std::fabs(a[i] - 2 * a[i - 1] + a[i - 2])));
    a = p.run(1.0); double lo = 0, m = 0; // (its lowest mode, by the spectrum: a skin has no period)
    for (double f = 45; f < 75; f += .25) { double re = 0, im = 0; for (size_t i = 0; i < a.size(); ++i) { const double w = 2 * 3.14159265358979 * f * double(i) / SR, h = .5 - .5 * std::cos(2 * 3.14159265358979 * double(i) / double(a.size())); re += h * a[i] * std::cos(w); im += h * a[i] * std::sin(w); } const double g = re * re + im * im; if (g > m) { m = g; lo = f; } }
    check(rise <= 1e-6 * before && std::fabs(cents(lo, 55)) < 12, "a drum grown to twice its size: its energy never rises (" + num(rise) + " of " + num(before) + " J), its pitch an octave down (" + num(lo) + " Hz)");
    check(jump < .35 * top, "and no jump (the sharpest corner " + num(jump) + " of a peak of " + num(top) + ")");
}

void slurs() {
    std::printf("-- slur\n");
    Player p(R"({"slots":[{"unit":"bow","set":{"grain":0}},{"unit":"string","life":"player","set":{"decay":6}}],"joints":[["bow.hair","string.contact"]]})");
    if (!p.ok) { check(false, p.why); return; }
    const double hz[4] = { 220, 246.94, 261.63, 293.66 }; std::vector<float> all; double low = 1e9, held = 0; bool tuned = true;
    for (int i = 0; i < 4; ++i) { p.note(0, hz[i], .8f, i > 0); auto a = p.run(.4); if (i) low = std::min(low, rms(a, .0, .03)); held = std::max(held, rms(a, .2, .4)); tuned = tuned && std::fabs(cents(pitch(a, .2, .4, hz[i]), hz[i])) < 25; all.insert(all.end(), a.begin(), a.end()); }
    const int sp = p.P.slots[0].num; p.N.row[0][size_t(sp)] = 1 - p.N.row[0][size_t(sp)]; // the bow changes direction
    auto a = p.run(.4); 
    check(tuned && low > .25 * held, "four slurred notes on one bow: in tune, and the sound never lets go (" + num(low / held) + " of the held level as each begins)");
    check(rms(a, .2, .4) > .5 * held, "and a bow change (" + num(rms(a, .2, .4) / held) + " of it after)");
}

double corner(const std::vector<float>& a, double from, double to) { double m = 0; for (long i = long(from * SR) + 2; i < long(to * SR); ++i) m = std::max(m, double(std::fabs(a[size_t(i)] - 2 * a[size_t(i - 1)] + a[size_t(i - 2)]))); return m; }
void changing() {
    std::printf("-- change\n");
    Player p(R"({"slots":[{"unit":"bow"},{"unit":"string"},{"name":"lead","unit":"osc","set":{"shape":0},"level":0.3}],"joints":[["bow.hair","string.contact"]]})"),
           q(R"({"slots":[{"unit":"bow"},{"unit":"string"},{"unit":"body","set":{"shape":5}}],"cables":[["string","body.push",0.05]],"joints":[["bow.hair","string.contact"],["string.bridge","body.mount"]]})");
    if (!p.ok || !q.ok) { check(false, p.why + q.why); return; }
    p.note(0, 196, .8f); auto a = p.run(.5);
    const double calm = corner(a, .3, .5); unit::Unit* str = p.v[0]->unitAt(1);
    p.v[0]->leave(q.P); std::vector<float> b;
    while (!p.v[0]->ready()) { auto w = p.run(CTL / SR); b.insert(b.end(), w.begin(), w.end()); }
    q.now = p.now; q.c[0] = p.c[0]; q.c[0].num = &q.N; q.c[0].expr = &q.x[0]; q.v[0]->reset();
    allocations = 0; guarded = true; q.c[0].now = q.now; q.v[0]->take(*p.v[0], q.c[0]); guarded = false; q.on[0] = 1;
    check(allocations == 0 && q.v[0]->unitAt(1) == str, "another patch under a sounding note: the string is handed over still ringing, nothing allocated");
    auto w = q.run(.4); b.insert(b.end(), w.begin(), w.end());
    check(finite(b) && corner(b, .001, .1) < 3 * calm, "with no click (the sharpest corner " + num(corner(b, .001, .1)) + ", " + num(calm) + " before)");
    check(rms(w, .2, .4) > .2 * rms(a, .3, .5), "and it sounds on (" + num(rms(w, .2, .4) / rms(a, .3, .5)) + ")");
}

std::string cubeJson() {
    auto one = [](int k) {
        const bool x = k & 1, y = k & 2, z = k & 4;
        return std::string(R"({"slots":[)") + (x ? R"({"unit":"reed"})" : R"({"unit":"bow"})") + R"(,{"unit":"string","set":{"stiffness":)" + (y ? "0.008" : "0.00005") + R"(}},{"unit":"body","level":)" + (z ? "0.6" : "0.05") + R"(,"set":{"shape":)" + (z ? "5" : "0") + R"(}}],"joints":[)"
            + (x ? R"(["reed.mouth","string.contact","turn"])" : R"(["bow.hair","string.contact"])") + R"(,["string.bridge","body.mount"]]})";
    };
    std::string j = "{\"v\":2,\"cube\":["; for (int k = 0; k < 8; ++k) j += (k ? "," : "") + one(k);
    return j + R"(],"place":[0.5,0,0],"paths":[["note.slide","x",0.5],["note.press","y",1]]})";
}
void cube() {
    std::printf("-- cube\n");
    Player p(cubeJson(), 2); if (!p.ok) { check(false, p.why); return; }
    check(p.P.slots.size() == 4 && p.N.corners == 8, "eight patches are one program: " + std::to_string(p.P.slots.size()) + " slots, " + std::to_string(p.P.nums) + " numbers a corner");
    ExprValues lo, hi; lo.slide = 0; hi.slide = 1;
    const int reedAt = p.P.joints.size() > 2 ? p.P.joints[2].num : p.P.joints[1].num, bowAt = p.P.joints[0].num;
    p.x[0].start(lo); p.x[1].start(hi); p.note(0, 196, .8f); p.note(1, 294, .8f); p.x[0].feed(lo, .001); p.x[1].feed(hi, .001);
    p.run(.3);
    auto reedOf = [&](int v) { for (const auto& j : p.P.joints) if (p.P.slots[size_t(j.a)].name == "reed" || p.P.slots[size_t(j.b)].name == "reed") return p.v[size_t(v)]->numberNow(j.num); return -1.f; };
    (void)reedAt; (void)bowAt;
    check(reedOf(0) < .01f && reedOf(1) > .99f, "each note at its own place: one finger's note is bowed, the other's blown");
    double before = 0; auto a = p.run(.6, [&](double t) { ExprValues e; e.slide = float(std::min(1.0, t / .4)); p.x[0].feed(e, CTL / SR); before = reedOf(1); });
    check(finite(a) && reedOf(0) > .95f && before > .99, "a finger moves its own note from the bow to the reed, and only its own");
    check(corner(a, .01, .6) < .5 * peakOf(a), "with no click (" + num(corner(a, .01, .6)) + " of " + num(peakOf(a)) + ")");
}

void nested() {
    std::printf("-- nest\n");
    std::string in = R"({"slots":[{"unit":"osc","set":{"shape":0}}]})";
    for (int i = 0; i < maxDepth; ++i) in = R"({"slots":[{"unit":"nest","config":)" + in + "}]}";
    Player p(in); check(p.ok, "patches in slots, " + std::to_string(maxDepth) + " deep " + p.why);
    if (p.ok) { p.note(0, 440, 1); auto a = p.run(.3); check(std::fabs(cents(pitch(a, .1, .3, 440), 440)) < 1 && rms(a, .1, .3) > .3, "and the innermost is heard"); }
    Player q(R"({"slots":[{"unit":"nest","config":)" + in + "}]}"); check(!q.ok, "one deeper is refused: " + q.why);
}

double nsOf(Player& p, int voices) {
    for (int i = 0; i < voices; ++i) p.note(i, 110 * std::exp2(i / 5.0), .8f);
    p.run(.05); const auto t0 = std::chrono::steady_clock::now(); p.run(.4);
    return std::chrono::duration<double, std::nano>(std::chrono::steady_clock::now() - t0).count() / (.4 * SR);
}
void times() {
    Player w(R"({"slots":[{"unit":"osc"}]})"); const double unitNs = nsOf(w, 1);
    std::printf("-- costs, one voice, against one osc in a patch (%.0f ns a sample here)\n", unitNs);
    for (const auto* d : unit::all()) { const std::string n = d->name; if (n == "nest" || n.find(':') != std::string::npos) continue; Player p("{\"slots\":[{\"unit\":\"" + n + "\"}]}"); if (p.ok) std::printf("   %-14s %.2f\n", d->name, nsOf(p, 1) / unitNs); }
    const char* js[] = { "", R"(,"joints":[["a.contact","b.strike"]])", R"(,"joints":[["a.contact","b.strike","spring"]])", R"(,"joints":[["a.contact","b.strike","turn"]])" };
    double none = 0; for (int i = 0; i < 4; ++i) { Player p(std::string(R"({"slots":[{"name":"a","unit":"string"},{"name":"b","unit":"body"}])") + js[i] + "}"); const double t = nsOf(p, 1); if (!i) none = t; std::printf("   %-14s %.2f\n", i == 0 ? "string + body" : i == 1 ? "a hold" : i == 2 ? "a spring" : "a turn", (i ? t - none : t) / unitNs); }
    Player c(cubeJson()); std::printf("   %-14s %.2f\n", "the cube", nsOf(c, 1) / unitNs);
    const std::string sh = R"({"slots":[{"unit":"crowd","level":0},{"unit":"open_strings"}],"joints":[["crowd.air","open_strings.bridge"]]})";
    Player s1(sh, 8), s8(sh, 8); const double a = nsOf(s1, 1), b = nsOf(s8, 8); std::printf("   crowds on open strings: 1 voice %.2f, 8 voices %.2f\n", a / unitNs, b / unitNs);
}
} // namespace

// ---------------------------------------------------------------- the effects (UnitFx.cpp)
const char* const HALF = R"({"program":{"mc":1,"name":"HALF","code":[["BMULI",0,0,0,0.5],["BMULI",1,1,0,0.5]]}})";
void effects() {
    std::printf("-- effects\n");
    std::string deaf, held, loud; double worst = 0; std::string slow; int n = 0;
    for (const Decl* d : unit::all()) if (d->spread && d->findIn("left") >= 0) { // (not a whole instrument, which has no sound put in)
        ++n; bool good = false;
        const Json cfg = std::string(d->name) == "fx:program" ? Json::parse(HALF, &good) : Json();
        const auto play = [&](unit::Unit& u, double from, double secs, float spoil) { // its level, a tone put in
            float in[unit::maxIn] = {}; for (size_t i = 0; i < d->in.size(); ++i) in[i] = d->in[i].def;
            u.plugged[0] = 1; double e = 0; const long m = long(secs * SR), at = long(from * SR);
            for (long i = 0; i < m; ++i) {
                if (i % 16 == 0) { unit::Block b; b.hz = 220; b.held = true; b.n = 16; b.song.beat = double(at + i) / 24000; b.song.step = 1 / 24000.; b.song.time = double(at + i) / SR; b.in = in; u.control(b); }
                in[0] = spoil == 0 ? .3f * float(std::sin(6.283185307179586 * 220 * double(i) / SR)) : spoil;
                float o[unit::maxOut] = {}; u.end(in, o);
                if (!std::isfinite(o[0]) || !std::isfinite(o[1])) held = std::string(" ") + d->name;
                e += double(o[0]) * o[0] + double(o[1]) * o[1];
            }
            return std::sqrt(e / double(m));
        };
        std::string why; auto u = d->make(*d, cfg, SR, &why);
        if (!u) { deaf += std::string(" ") + d->name + " (" + why + ")"; continue; }
        play(*u, 0, 6, 0); // (a gate opens for a note, a tape runs down: how it is once it has)
        const double was = play(*u, 6, 6, 0);
        for (float x : { std::numeric_limits<float>::quiet_NaN(), std::numeric_limits<float>::infinity(), 16.f, 3e38f }) {
            play(*u, 12, .01, x);
            play(*u, 12.01, 4.99, 0);
            const double is = play(*u, 17, 6, 0);
            if (x > 100) { if (!(is > was * .2)) loud += std::string(" ") + d->name; } // (more than a cord can carry)
            else if (!(is >= was * .2)) deaf += std::string(" ") + d->name + " (" + num(is) + " of " + num(was) + " after " + num(x) + ")";
        }
        const auto t0 = std::chrono::steady_clock::now(); u->reset();
        const double us = std::chrono::duration<double, std::micro>(std::chrono::steady_clock::now() - t0).count();
        if (us > worst) { worst = us; slow = d->name; }
    }
    check(deaf.empty() && n > 50, std::to_string(n) + " effects, each heard again after what is not a number" + deaf);
    check(held.empty(), "and none of them ever gives one" + held);
    std::printf("   (after 3e38, still deaf:%s)\n", loud.c_str());
    std::printf("   (made as new in at most %.0f us, %s)\n", worst, slow.c_str());
    // how late: rack to effect to rack, one after another, one beside the dry sound, and a LIMITER's look-ahead
    const auto late = [](const std::string& slots, const std::string& cables, const std::string& through) {
        bool good = false; Cube c; std::string why;
        const Json j = Json::parse("{\"v\":2,\"slots\":[{\"name\":\"rack\",\"unit\":\"rack\"}," + slots + "],\"cables\":[" + cables + "],\"through\":{" + through + "}}", &good);
        return good && Cube::read(j, c, &why) ? lateness(c, SR) : -1;
    };
    const std::string a = R"({"name":"a","unit":"fx:ROOM","level":0})", b = R"({"name":"b","unit":"fx:ROOM","level":0})", l = R"({"name":"a","unit":"fx:LIMITER","level":0,"set":{"p4":0}})";
    const std::string one = R"(["rack.out.1","a.left"],["a.sound","rack.in.1"])", two = R"(["rack.out.1","a.left"],["a.sound","b.left"],["b.sound","rack.in.1"])";
    const int alone = late(a, one, R"("1":[0],"out":[1])"), chained = late(a + "," + b, two, R"("1":[0],"out":[1])"), beside = late(a, one, R"("1":[0],"out":[0,1])"), look = late(l, one, R"("1":[0],"out":[1])");
    check(alone == 32 && chained == 48 && beside == 0 && look > 32, "late by " + std::to_string(alone) + ", two in a row by " + std::to_string(chained) + ", beside the dry sound by " + std::to_string(beside) + ", a LIMITER by " + std::to_string(look));
}

int main(int argc, char** argv) {
    const std::string only = argc > 1 ? argv[1] : "";
    const struct { const char* name; void (*fn)(); } list[] = { { "units", units }, { "books", books }, { "passive", passive }, { "shared", sharedPlayer }, { "players", players }, { "song", songTime }, { "cello", reedOnCello }, { "bridge", bridges }, { "strings", openStrings }, { "drum", growingDrum }, { "slur", slurs }, { "change", changing }, { "cube", cube }, { "nest", nested }, { "effects", effects } };
    if (only == "--play" && argc > 2) { // a patch's level and pitch at a few keys, tenth by tenth: a bench for making one
        for (double hz : { 110.0, 220.0, 440.0 }) { Player p(argv[2]); if (!p.ok) { std::printf("%s\n", p.why.c_str()); return 1; } p.note(0, hz, .8f); auto a = p.run(1); std::printf("%g Hz:", hz); for (int i = 0; i < 10; ++i) std::printf(" %.3g", rms(a, i * .1, i * .1 + .1)); std::printf("  pitch %.1f\n", pitch(a, .5, 1, hz)); }
        return 0;
    }
    if (only == "--time") { times(); return 0; }
    for (const auto& t : list) if (only.empty() || std::string(t.name).find(only) != std::string::npos) t.fn();
    std::printf(failures ? "%d FAILED\n" : "GRAPH TEST PASSED\n", failures);
    return failures != 0;
}
