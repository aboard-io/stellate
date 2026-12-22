// Random patches of units, joints and settings (docs/MODELLER.md 7, item 8): each compiled, played by two voices with
// slurs, fingers and settings moving, then changed under the sounding notes for another patch and let go. No sample may
// be anything but a number, none may run away, and nothing may be allocated wrongly (the sanitizers say).
//   ninja -C build-fuzz fuzz_net && build-fuzz/fuzz_net -max_total_time=3600 -max_len=600 build-fuzz/fuzz_new_net
//   FUZZ_SAY=1 build-fuzz/fuzz_net FILE     prints the patches of one input
#include "../../src/stellate88/Graph.h"
#include "../../src/stellate88/Json.h"
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <memory>
#include <string>
#include <vector>

using namespace s88;
using namespace s88::graph;
namespace {
struct Bytes { // the input's own bytes, then a dice from them: libFuzzer moves the first, a run replays
    const uint8_t* d; size_t n, i = 0; uint64_t s = 1469598103934665603ull;
    Bytes(const uint8_t* p, size_t size) : d(p), n(size) { for (size_t k = 0; k < n; ++k) { s ^= d[k]; s *= 1099511628211ull; } s |= 1; }
    uint32_t next() { if (i < n) return d[i++]; s ^= s << 13; s ^= s >> 7; s ^= s << 17; return uint32_t(s >> 11); }
    int upTo(int m) { return m > 0 ? int((next() | next() << 8) % uint32_t(m)) : 0; }
    float unit() { return float(next() & 255) / 255.f; }
};
std::string num(double v) { char b[40]; std::snprintf(b, sizeof b, "%.6g", v); return b; }

std::string patch(Bytes& b, int depth = 0) {
    const auto& all = unit::all(); std::vector<const unit::Decl*> d; const int n = 1 + b.upTo(depth ? 2 : 6);
    std::string s = "{\"v\":2,\"slots\":[";
    for (int i = 0; i < n; ++i) {
        const auto* u = all[size_t(b.upTo(int(all.size())))]; if (std::string(u->name) == "nest" && depth > 1) u = unit::find("osc");
        d.push_back(u); s += std::string(i ? "," : "") + "{\"name\":\"s" + std::to_string(i) + "\",\"unit\":\"" + u->name + "\",\"level\":" + num(b.unit());
        if (std::string(u->name) == "nest") s += ",\"config\":" + patch(b, depth + 1);
        else if (std::string(u->name) == "wood" && b.upTo(2)) { s += ",\"config\":{\"modes\":["; const int m = 1 + b.upTo(20); for (int k = 0; k < m; ++k) s += std::string(k ? "," : "") + "[" + num(20 + 12000 * b.unit() * b.unit()) + "," + num(.5 + 400 * b.unit()) + "," + num(2 * b.unit() - 1) + "," + num(b.unit() - .5) + "]"; s += "]}"; }
        s += ",\"set\":{"; bool first = true;
        for (const auto& in : u->in) if (b.upTo(3) == 0) { s += std::string(first ? "" : ",") + "\"" + in.name + "\":" + num(unit::fromNorm(in, b.unit())); first = false; }
        s += "}}";
    }
    s += "],\"cables\":["; bool first = true;
    static const char* const src[] = { "note.vel", "note.key", "note.slide", "note.press", "note.bend", "knob.x", "knob.y", "song.beat", "song.bar", "song.tempo" };
    for (int k = b.upTo(7); k > 0; --k) {
        const int to = b.upTo(n), from = b.upTo(n + 2); const auto* t = d[size_t(to)]; if (t->in.empty()) continue;
        std::string f; if (from >= n) f = src[b.upTo(10)]; else { const auto* q = d[size_t(from)]; if (q->out.empty()) continue; f = "s" + std::to_string(from) + "." + q->out[size_t(b.upTo(int(q->out.size())))].name; }
        s += std::string(first ? "" : ",") + "[\"" + f + "\",\"s" + std::to_string(to) + "." + t->in[size_t(b.upTo(int(t->in.size())))].name + "\"," + num(2 * b.unit() - 1) + "]"; first = false;
    }
    s += "],\"joints\":["; first = true;
    for (int k = b.upTo(6); k > 0; --k) {
        const int x = b.upTo(n), y = b.upTo(n); const auto *p = d[size_t(x)], *q = d[size_t(y)]; if (p->port.empty() || q->port.empty()) continue;
        const char* kind[] = { "hold", "spring", "turn" };
        s += std::string(first ? "" : ",") + "[\"s" + std::to_string(x) + "." + p->port[size_t(b.upTo(int(p->port.size())))].name + "\",\"s" + std::to_string(y) + "." + q->port[size_t(b.upTo(int(q->port.size())))].name + "\",\"" + kind[b.upTo(3)] + "\",{\"stiff\":" + num(b.unit()) + ",\"loss\":" + num(b.unit()) + ",\"ratio\":" + num(4 * b.unit() - 2) + "}]"; first = false;
    }
    return s + "]}";
}

constexpr double SR = 48000; constexpr int CTL = 16, V = 2;
struct Rig {
    Program P; Numbers N; std::unique_ptr<Runtime> v[V]; std::unique_ptr<Shared> shared; Context c[V]; Expr x[V]; bool ok = false; std::string why;
    explicit Rig(const std::string& text) {
        bool good = false; const Json j = Json::parse(text, &good); Cube cube;
        if (!good) { std::fprintf(stderr, "the fuzzer wrote bad JSON:\n%s\n", text.c_str()); std::abort(); }
        if (!Cube::read(j, cube, &why) || !compile(cube, P, N, &why)) return;
        if (P.anyShared) { shared = std::make_unique<Shared>(); if (!shared->build(P, SR, &why)) return; }
        for (int i = 0; i < V; ++i) { v[i] = std::make_unique<Runtime>(); if (!v[i]->build(P, SR, false, &why)) return; if (shared) v[i]->attach(shared.get()); v[i]->reset(); c[i].num = &N; c[i].expr = &x[i]; }
        ok = true;
    }
};
void bad(const char* what, float s, const std::string& a, const std::string& b) { std::fprintf(stderr, "%s: %g\npatch %s\nthen  %s\n", what, double(s), a.c_str(), b.c_str()); std::abort(); }
} // namespace

extern "C" int LLVMFuzzerTestOneInput(const uint8_t* data, size_t size) {
    Bytes b(data, size); const std::string one = patch(b), two = patch(b);
    static const bool say = std::getenv("FUZZ_SAY") != nullptr; if (say) std::fprintf(stderr, "patch %s\nthen  %s\n", one.c_str(), two.c_str());
    Rig p(one), q(two); if (say) std::fprintf(stderr, "%s%s\n", p.why.c_str(), q.why.c_str());
    if (!p.ok) return -1;
    uint64_t now = 0; bool on[V] = {}; const std::string none;
    const auto play = [&](Rig& r, int blocks) {
        for (int k = 0; k < blocks; ++k) {
            const int act = b.upTo(24);
            if (act < 3) {
                const int i = b.upTo(V); Context& z = r.c[i]; const bool slur = on[i] && b.upTo(2);
                z.key = 12 + b.upTo(104); z.hz = 440 * std::exp2((z.key - 69) / 12.0); z.vel = b.unit(); z.held = true; z.now = now; z.n = CTL;
                if (!slur) { r.v[i]->reset(); r.x[i].start({}); }
                unit::NoteOn n; n.hz = z.hz; n.key = z.key; n.vel = z.vel; n.seed = b.next(); n.slur = slur; r.v[i]->start(n, z); on[i] = true;
            } else if (act == 3) r.c[b.upTo(V)].held = false;
            else if (act < 6 && r.P.nums > 0) r.N.row[0][size_t(b.upTo(r.P.nums))] = b.unit();
            else if (act == 6) { ExprValues e; e.slide = b.unit(); e.press = b.unit(); r.x[b.upTo(V)].feed(e, CTL / SR); }
            else if (act == 7) for (auto& z : r.c) z.knob[b.upTo(3)] = b.unit();
            float L[CTL] = {}, R[CTL] = {};
            for (int i = 0; i < V; ++i) {
                if (!on[i]) continue;
                r.c[i].now = now; r.c[i].n = CTL; r.c[i].song.beat = double(now) / 24000; r.v[i]->control(r.c[i]);
                for (int s = 0; s < CTL; ++s) { float l, h; r.v[i]->tick(0, l, h); L[s] += l; R[s] += h; }
                if (r.v[i]->done()) on[i] = false;
            }
            if (r.shared) { Context z = r.c[0]; z.now = now; r.shared->render(z, L, R, CTL); }
            now += CTL;
            for (int s = 0; s < CTL; ++s) for (float y : { L[s], R[s] }) { if (!std::isfinite(y)) bad("not a number", y, one, two); if (std::fabs(y) > 100) bad("a runaway", y, one, two); }
        }
    };
    play(p, 250);
    if (!q.ok) return 0;
    for (auto& r : p.v) r->leave(q.P);
    if (p.shared) p.shared->run.leave(q.P);
    const auto ready = [&] { for (int i = 0; i < V; ++i) if (on[i] && !p.v[i]->ready()) return false; return !p.shared || p.shared->run.ready(); };
    for (int k = 0; k < 400 && !ready(); ++k) { const bool was[V] = { on[0], on[1] }; play(p, 1); for (int i = 0; i < V; ++i) if (on[i] && !was[i]) p.v[i]->leave(q.P); }
    if (!ready()) return 0;
    for (int i = 0; i < V; ++i) { const auto *n = &q.N; const auto* e = &q.x[i]; q.c[i] = p.c[i]; q.c[i].num = n; q.c[i].expr = e; q.c[i].now = now; }
    if (q.shared && p.shared) q.shared->take(*p.shared, q.c[0]);
    for (int i = 0; i < V; ++i) if (on[i]) q.v[i]->take(*p.v[i], q.c[i]);
    play(q, 250);
    return 0;
}
