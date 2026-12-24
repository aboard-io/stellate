// C++17 verification harness for src/atlas/atlas.hpp against tests/atlas-vectors.json (to 1 part in 1e9),
// plus randomized math invariants, the 100,000-event lock stress test, and a zero-allocation proof.
// Pass `--audit` to print measured edge-case breakdowns in docs/ZUI-MATH.md. GPL-3.0-or-later

#if __has_include("atlas.hpp")
#include "atlas.hpp"
#else
#include "../../src/atlas/atlas.hpp"
#endif

#if defined(__clang__)
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wshadow"
#pragma clang diagnostic ignored "-Wconversion"
#pragma clang diagnostic ignored "-Wsign-conversion"
#pragma clang diagnostic ignored "-Wunused-parameter"
#elif defined(__GNUC__)
#pragma GCC diagnostic push
#pragma GCC diagnostic ignored "-Wshadow"
#pragma GCC diagnostic ignored "-Wconversion"
#pragma GCC diagnostic ignored "-Wsign-conversion"
#pragma GCC diagnostic ignored "-Wunused-parameter"
#endif

#if __has_include("yyjson.h")
#include "yyjson.h"
#else
#include "../../third_party/yyjson/yyjson.h"
#endif

#if defined(__clang__)
#pragma clang diagnostic pop
#elif defined(__GNUC__)
#pragma GCC diagnostic pop
#endif

#include <atomic>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <new>
#include <string>
#include <string_view>
#include <vector>

// Allocation counter for verifying zero heap allocations in per-frame functions.
// Disabled under ASan so ASan's own allocator interceptors remain active.
#if defined(__SANITIZE_ADDRESS__)
#define S88_HAS_ASAN 1
#elif defined(__has_feature)
#if __has_feature(address_sanitizer)
#define S88_HAS_ASAN 1
#else
#define S88_HAS_ASAN 0
#endif
#else
#define S88_HAS_ASAN 0
#endif

namespace {

std::atomic<std::size_t> gAllocCount{ 0 };

} // namespace

#if !S88_HAS_ASAN
void* operator new(std::size_t n) {
    gAllocCount.fetch_add(1, std::memory_order_relaxed);
    void* p = std::malloc(n == 0 ? 1 : n);
    if (!p) std::abort();
    return p;
}
void operator delete(void* p) noexcept {
    std::free(p);
}
void operator delete(void* p, std::size_t) noexcept {
    std::free(p);
}
#endif

namespace {

using namespace s88::atlas;

constexpr double kTol = 1e-9;

struct Counter {
    std::size_t total = 0;
    std::size_t failed = 0;
    double maxRelErr = 0.0;

    void ok(bool cond, const char* what) {
        ++total;
        if (!cond) {
            ++failed;
            if (failed <= 20) std::fprintf(stderr, "FAIL %s\n", what);
        }
    }

    void nearRel(double got, double exp, const char* what) {
        ++total;
        const double denom = std::max(1.0, std::abs(exp));
        const double err = std::abs(got - exp);
        const double rel = err / denom;
        if (std::isfinite(rel) && rel > maxRelErr) maxRelErr = rel;
        if (!std::isfinite(got) || err > kTol * denom) {
            ++failed;
            if (failed <= 20) {
                std::fprintf(stderr, "FAIL %s: got %.17g expected %.17g (rel %.3e)\n", what, got, exp, rel);
            }
        }
    }

    void nearAbs(double got, double exp, double eps, const char* what) {
        ++total;
        if (!std::isfinite(got) || std::abs(got - exp) > eps) {
            ++failed;
            if (failed <= 20) {
                std::fprintf(stderr, "FAIL %s: got %.17g expected %.17g (eps %.3e)\n", what, got, exp, eps);
            }
        }
    }
};

// Same LCG as tests/atlas-math.test.mjs so randomized checks explore the same distribution.
struct Rng {
    std::uint64_t seed = 7;
    double next(double a = 0.0, double b = 1.0) {
        seed = (seed * 1103515245ULL + 12345ULL) % 2147483648ULL;
        return a + static_cast<double>(seed) / 2147483648.0 * (b - a);
    }
    View view() {
        return { next(-1.0, 1.0), next(-1.0, 1.0), std::exp(next(std::log(300.0), std::log(1e8))) };
    }
    Rect rect(double s = 1.0) {
        const double w = std::exp(next(-12.0, 0.0)) * s;
        return { next(-1.0, 1.0), next(-1.0, 1.0), w, w * next(0.3, 3.0) };
    }
};

// ------------------------------------------------------------------ JSON helpers (yyjson)

double jNum(yyjson_val* v) {
    return yyjson_get_num(v);
}

double jObjNum(yyjson_val* obj, const char* key, double fallback = 0.0) {
    yyjson_val* v = yyjson_obj_get(obj, key);
    return v ? yyjson_get_num(v) : fallback;
}

bool jObjBool(yyjson_val* obj, const char* key, bool fallback = false) {
    yyjson_val* v = yyjson_obj_get(obj, key);
    return v ? yyjson_get_bool(v) : fallback;
}

std::string_view jStrView(yyjson_val* v) {
    if (!v || !yyjson_is_str(v)) return {};
    return { yyjson_get_str(v), yyjson_get_len(v) };
}

View jView(yyjson_val* o) {
    return { jObjNum(o, "x"), jObjNum(o, "y"), jObjNum(o, "z") };
}

Rect jRect(yyjson_val* o) {
    return { jObjNum(o, "x"), jObjNum(o, "y"), jObjNum(o, "w"), jObjNum(o, "h") };
}

Size jSize(yyjson_val* o) {
    return { jObjNum(o, "w"), jObjNum(o, "h") };
}

Vec2 jVec2(yyjson_val* arr) {
    return { jNum(yyjson_arr_get(arr, 0)), jNum(yyjson_arr_get(arr, 1)) };
}

ScrollAxis parseScroll(std::string_view s) {
    if (s == "x") return ScrollAxis::X;
    if (s == "y") return ScrollAxis::Y;
    if (s == "both") return ScrollAxis::Both;
    return ScrollAxis::None;
}

ZoomAxis parseZoom(std::string_view s) {
    if (s == "x") return ZoomAxis::X;
    if (s == "both") return ZoomAxis::Both;
    return ZoomAxis::None;
}

void checkView(Counter& c, View got, View exp, const char* what) {
    c.nearRel(got.x, exp.x, what);
    c.nearRel(got.y, exp.y, what);
    c.nearRel(got.z, exp.z, what);
}

void checkRect(Counter& c, Rect got, Rect exp, const char* what) {
    c.nearRel(got.x, exp.x, what);
    c.nearRel(got.y, exp.y, what);
    c.nearRel(got.w, exp.w, what);
    c.nearRel(got.h, exp.h, what);
}

bool readFile(const char* path, std::string& out) {
    std::FILE* fp = std::fopen(path, "rb");
    if (!fp) return false;
    if (std::fseek(fp, 0, SEEK_END) != 0) {
        std::fclose(fp);
        return false;
    }
    const long sz = std::ftell(fp);
    if (sz < 0) {
        std::fclose(fp);
        return false;
    }
    std::rewind(fp);
    out.resize(static_cast<std::size_t>(sz));
    const std::size_t got = std::fread(out.data(), 1, out.size(), fp);
    std::fclose(fp);
    return got == out.size();
}

// ------------------------------------------------------------------ 1. JSON test vectors

std::size_t runVectors(Counter& c, const char* path) {
    std::string raw;
    if (!readFile(path, raw)) {
        std::fprintf(stderr, "FAIL could not open vectors file: %s\n", path);
        ++c.failed;
        return 0;
    }

    yyjson_read_err err{};
    yyjson_doc* doc = yyjson_read_opts(raw.data(), raw.size(), 0, nullptr, &err);
    if (!doc) {
        std::fprintf(stderr, "FAIL yyjson parse error: %s at byte %zu\n", err.msg ? err.msg : "unknown", err.pos);
        ++c.failed;
        return 0;
    }

    yyjson_val* root = yyjson_doc_get_root(doc);
    yyjson_val* cases = yyjson_obj_get(root, "cases");
    c.ok(cases && yyjson_is_arr(cases), "vectors root.cases is array");

    std::size_t caseCount = 0;
    std::size_t idx = 0, max = 0;
    yyjson_val* item = nullptr;
    yyjson_arr_foreach(cases, idx, max, item) {
        ++caseCount;
        const std::string_view fn = jStrView(yyjson_obj_get(item, "fn"));
        yyjson_val* args = yyjson_obj_get(item, "args");
        yyjson_val* out = yyjson_obj_get(item, "out");

        if (fn == "zoomTo") {
            const View v = jView(yyjson_arr_get(args, 0));
            const double z = jNum(yyjson_arr_get(args, 1));
            const double px = jNum(yyjson_arr_get(args, 2));
            const double py = jNum(yyjson_arr_get(args, 3));
            checkView(c, zoomTo(v, z, px, py), jView(out), "vector zoomTo");
        } else if (fn == "hold") {
            const Rect r = jRect(yyjson_arr_get(args, 0));
            const Size win = jSize(yyjson_arr_get(args, 1));
            HoldOptions opt{};
            if (yyjson_val* o = yyjson_arr_get(args, 2)) {
                if (yyjson_val* sh = yyjson_obj_get(o, "share")) opt.share = jNum(sh);
                if (yyjson_val* lo = yyjson_obj_get(o, "lo")) opt.lo = jNum(lo);
                if (yyjson_val* hi = yyjson_obj_get(o, "hi")) opt.hi = jNum(hi);
                if (yyjson_val* ins = yyjson_obj_get(o, "insets")) {
                    opt.insets.top = jObjNum(ins, "top");
                    opt.insets.right = jObjNum(ins, "right");
                    opt.insets.bottom = jObjNum(ins, "bottom");
                    opt.insets.left = jObjNum(ins, "left");
                }
            }
            checkView(c, hold(r, win, opt), jView(out), "vector hold");
        } else if (fn == "pinch") {
            const View from = jView(yyjson_arr_get(args, 0));
            const Vec2 a0 = jVec2(yyjson_arr_get(args, 1));
            const Vec2 b0 = jVec2(yyjson_arr_get(args, 2));
            const Vec2 a = jVec2(yyjson_arr_get(args, 3));
            const Vec2 b = jVec2(yyjson_arr_get(args, 4));
            checkView(c, pinch(from, a0, b0, a, b), jView(out), "vector pinch");
        } else if (fn == "flight") {
            const View a = jView(yyjson_arr_get(args, 0));
            const View b = jView(yyjson_arr_get(args, 1));
            const Size win = jSize(yyjson_arr_get(args, 2));
            const Flight F = flight(a, b, win);
            c.nearRel(F.S, jObjNum(out, "S"), "vector flight.S");
            c.nearRel(F.ms, jObjNum(out, "ms"), "vector flight.ms");
            yyjson_val* samples = yyjson_obj_get(out, "at");
            std::size_t si = 0, smax = 0;
            yyjson_val* pair = nullptr;
            yyjson_arr_foreach(samples, si, smax, pair) {
                const double t = jNum(yyjson_arr_get(pair, 0));
                const View expV = jView(yyjson_arr_get(pair, 1));
                checkView(c, F.at(t), expV, "vector flight.at");
            }
        } else if (fn == "into") {
            checkView(c, into(jView(yyjson_arr_get(args, 0)), jRect(yyjson_arr_get(args, 1))), jView(out),
                      "vector into");
        } else if (fn == "outOf") {
            checkView(c, outOf(jView(yyjson_arr_get(args, 0)), jRect(yyjson_arr_get(args, 1))), jView(out),
                      "vector outOf");
        } else if (fn == "cost") {
            c.nearRel(cost(jRect(yyjson_arr_get(args, 0)), jSize(yyjson_arr_get(args, 1))), jNum(out), "vector cost");
        } else if (fn == "cover") {
            c.nearRel(cover(jRect(yyjson_arr_get(args, 0)), jSize(yyjson_arr_get(args, 1))), jNum(out), "vector cover");
        } else if (fn == "faced") {
            c.nearRel(faced(jRect(yyjson_arr_get(args, 0)), jSize(yyjson_arr_get(args, 1))), jNum(out), "vector faced");
        } else if (fn == "head") {
            c.nearRel(head(jRect(yyjson_arr_get(args, 0))), jNum(out), "vector head");
        } else if (fn == "isNear") {
            const bool got = isNear(jRect(yyjson_arr_get(args, 0)), jSize(yyjson_arr_get(args, 1)),
                                    yyjson_get_bool(yyjson_arr_get(args, 2)));
            c.ok(got == yyjson_get_bool(out), "vector isNear");
        } else if (fn == "between") {
            const Rect got = between(jRect(yyjson_arr_get(args, 0)), jRect(yyjson_arr_get(args, 1)),
                                     jNum(yyjson_arr_get(args, 2)));
            checkRect(c, got, jRect(out), "vector between");
        } else if (fn == "strips") {
            yyjson_val* wArr = yyjson_arr_get(args, 0);
            const Rect box = jRect(yyjson_arr_get(args, 1));
            const std::size_t n = yyjson_arr_size(wArr);
            std::vector<double> ws(n);
            for (std::size_t k = 0; k < n; ++k) ws[k] = jNum(yyjson_arr_get(wArr, k));
            std::vector<Rect> got(n);
            const bool okStrips = strips(ws.data(), n, box, got.data());
            c.ok(okStrips && yyjson_arr_size(out) == n, "vector strips size");
            for (std::size_t k = 0; k < n; ++k) {
                checkRect(c, got[k], jRect(yyjson_arr_get(out, k)), "vector strips rect");
            }
        } else if (fn == "coast") {
            const CoastResult got = coast(jNum(yyjson_arr_get(args, 0)), jNum(yyjson_arr_get(args, 1)));
            c.nearRel(got.d, jObjNum(out, "d"), "vector coast.d");
            c.ok(got.done == jObjBool(out, "done"), "vector coast.done");
        } else if (fn == "give") {
            c.nearRel(give(jNum(yyjson_arr_get(args, 0)), jNum(yyjson_arr_get(args, 1))), jNum(out), "vector give");
        } else if (fn == "lock") {
            yyjson_val* traitsObj = yyjson_arr_get(args, 0);
            yyjson_val* runArr = yyjson_arr_get(args, 1);

            struct Entry {
                std::string_view id;
                LockTraits traits;
            };
            std::vector<Entry> table;
            std::size_t ti = 0, tmax = 0;
            yyjson_val* kVal = nullptr;
            yyjson_val* vVal = nullptr;
            yyjson_obj_foreach(traitsObj, ti, tmax, kVal, vVal) {
                LockTraits lt{};
                lt.width = jObjNum(vVal, "width");
                lt.height = jObjNum(vVal, "height");
                lt.minWidth = jObjNum(vVal, "minWidth");
                lt.scroll = parseScroll(jStrView(yyjson_obj_get(vVal, "scroll")));
                lt.zoom = parseZoom(jStrView(yyjson_obj_get(vVal, "zoom")));
                table.push_back({ jStrView(kVal), lt });
            }

            auto lookup = [&table](std::string_view id) noexcept -> const LockTraits* {
                for (const auto& e : table) {
                    if (e.id == id) return &e.traits;
                }
                return nullptr;
            };

            auto lock = createLock(lookup);
            const std::size_t steps = yyjson_arr_size(runArr);
            c.ok(steps == yyjson_arr_size(out), "vector lock step count");
            for (std::size_t s = 0; s < steps; ++s) {
                yyjson_val* ev = yyjson_arr_get(runArr, s);
                const std::string_view type = jStrView(yyjson_obj_get(ev, "type"));
                LockEvent<> le{};
                if (type == "arrived") {
                    le = LockEvent<>::arrived();
                } else if (type == "close") {
                    le = LockEvent<>::close();
                } else if (type == "press") {
                    le = LockEvent<>::press(jStrView(yyjson_obj_get(ev, "id")));
                } else if (type == "key") {
                    const std::string_view key = jStrView(yyjson_obj_get(ev, "key"));
                    le = LockEvent<>::keyEvent(key == "Enter" ? LockKey::Enter : LockKey::Escape, jStrView(yyjson_obj_get(ev, "id")));
                } else if (type == "zoom") {
                    le = LockEvent<>::zoom(jObjNum(ev, "factor", 1.0), jStrView(yyjson_obj_get(ev, "facing")),
                                           jObjNum(ev, "cover", 0.0), jObjBool(ev, "ended", false),
                                           jObjBool(ev, "edge", false));
                } else {
                    c.ok(false, "vector lock unknown event type");
                }

                const auto res = lock.send(le);
                yyjson_val* expPair = yyjson_arr_get(out, s);
                const std::string_view expState = jStrView(yyjson_arr_get(expPair, 0));
                yyjson_val* expIdVal = yyjson_arr_get(expPair, 1);
                const std::string_view expId = yyjson_is_null(expIdVal) ? std::string_view{} : jStrView(expIdVal);
                c.ok(std::string_view(lockStateName(res.state)) == expState, "vector lock state");
                c.ok(res.id == expId, "vector lock id");
            }
        } else {
            std::fprintf(stderr, "FAIL unknown vector fn: %.*s\n", static_cast<int>(fn.size()), fn.data());
            ++c.failed;
        }
    }

    yyjson_doc_free(doc);
    return caseCount;
}

// ------------------------------------------------------------------ 2. Lock table + 100,000-event random test

void runLockTests(Counter& c) {
    const LockTraits notes{ 900.0, 600.0, 0.0, ScrollAxis::Both, ZoomAxis::Both };
    const LockTraits desk{ 900.0, 600.0, 0.0, ScrollAxis::X, ZoomAxis::None };
    auto traits = [&](std::string_view id) noexcept -> const LockTraits* {
        if (id == "notes") return &notes;
        if (id == "desk") return &desk;
        return nullptr;
    };
    auto mk = [&]() { return createLock(traits); };
    auto z = [](double factor, double cov, bool ended = false, std::string_view facing = "desk", bool edge = false) {
        return LockEvent<>::zoom(factor, facing, cov, ended, edge);
    };

    // Every line of the transition table (mirrors tests/atlas-math.test.mjs).
    {
        auto l = mk();
        l.send(z(1.1, 0.5));
        c.ok(l.state() == LockState::Approach, "lock: approach light");
        l.send(z(1.05, 0.42));
        c.ok(l.state() == LockState::Approach, "lock: approach hysteresis");
        l.send(z(1.0, 0.39));
        c.ok(l.state() == LockState::Free, "lock: approach away");
        l.send(z(1.4, 0.71));
        c.ok(l.state() == LockState::Approach, "lock: not locked during gesture at 0.71");
        l.send(z(1.4, 0.81, true));
        c.ok(l.state() == LockState::Locking && l.by() == LockBy::Zoom, "lock: locked at rest");
        l.send(LockEvent<>::arrived());
        c.ok(l.state() == LockState::Locked, "lock: arrived -> locked");
        l.send(z(0.7, 1.0));
        c.ok(l.state() == LockState::Pulling && !l.goes(), "lock: pulling before line");
        l.send(z(0.7, 1.0, true));
        c.ok(l.state() == LockState::Locked, "lock: spring back before line");
        l.send(z(0.45, 1.0));
        c.ok(l.goes(), "lock: goes past line");
        l.send(z(0.45, 1.0, true));
        c.ok(l.state() == LockState::Leaving, "lock: release past line leaves");
        l.send(LockEvent<>::arrived());
        c.ok(l.state() == LockState::Free && l.id().empty(), "lock: arrived -> free");
    }
    {
        auto l = mk();
        l.send(z(1.5, 0.93));
        c.ok(l.state() == LockState::Locking, "lock: locked during at 0.93");
        l.send(z(0.9, 0.8));
        c.ok(l.state() == LockState::Locking, "lock: same gesture stays spent");
        l.send(z(0.9, 0.8, true));
        l.send(LockEvent<>::arrived());
        l.send(LockEvent<>::keyEvent(LockKey::Escape));
        c.ok(l.state() == LockState::Leaving, "lock: Escape leaves");
    }
    {
        auto l = mk();
        l.send(LockEvent<>::press("notes"));
        l.send(LockEvent<>::arrived());
        l.send(z(0.3, 1.0, true, "notes", false));
        c.ok(l.state() == LockState::Locked, "lock: own zoom not at edge");
        l.send(z(0.5, 1.0, true, "notes", true));
        c.ok(l.state() == LockState::Locked, "lock: own zoom 0.5 above 0.45");
        l.send(z(0.3, 1.0, true, "notes", true));
        c.ok(l.state() == LockState::Leaving, "lock: own zoom 0.3 at edge leaves");
        l.send(LockEvent<>::press("desk"));
        l.send(LockEvent<>::arrived());
        c.ok(l.state() == LockState::Locking && l.id() == "desk", "lock: one to the next");
        l.send(LockEvent<>::press("nothing"));
        c.ok(l.id() == "desk", "lock: un-lockable ignored");
        l.lose();
        c.ok(l.state() == LockState::Free && l.id().empty(), "lock: lose clears state");
    }

    // 100,000 random events: invariant checks + no flapping (at most 1 change per gesture).
    {
        Rng rng{};
        rng.seed = 97;
        auto l = mk();
        auto isLocked = [](LockState s) noexcept {
            return s == LockState::Locking || s == LockState::Locked || s == LockState::Pulling;
        };
        int changes = 0;
        int inGesture = 0;
        int most = 0;
        for (int i = 0; i < 100000; ++i) {
            const bool a = isLocked(l.state());
            const bool end = rng.next() < 0.15;
            const double k = rng.next();
            if (k < 0.8) {
                const double factor = std::exp(rng.next(-1.2, 1.2));
                const double cov = rng.next();
                const std::string_view facing = rng.next() < 0.5 ? "desk" : "notes";
                const bool edge = rng.next() < 0.5;
                l.send(z(factor, cov, end, facing, edge));
                if (isLocked(l.state()) != a) {
                    ++changes;
                    ++inGesture;
                    if (inGesture > most) most = inGesture;
                }
                if (end) inGesture = 0;
            } else if (k < 0.95) {
                l.send(LockEvent<>::arrived());
            } else if (k < 0.97) {
                l.send(LockEvent<>::press("notes"));
            } else {
                l.send(LockEvent<>::keyEvent(k < 0.98 ? LockKey::Enter : LockKey::Escape));
            }
            c.ok((l.state() == LockState::Free) == l.id().empty(), "lock random: free iff id empty");
        }
        c.ok(changes > 100, "lock random: transitions exercised");
        c.ok(most <= 1, "lock random: no flapping within a gesture");
    }
}

// ------------------------------------------------------------------ 3. Math property checks (every function in math.js)

void runMathProperties(Counter& c) {
    Rng rng{};
    const Size win{ 1440.0, 900.0 };

    for (int i = 0; i < 2000; ++i) {
        // Anchor stability across 20 chained zooms.
        View v = rng.view();
        const Vec2 p{ rng.next(0.0, 1440.0), rng.next(0.0, 900.0) };
        const Vec2 w = toWorld(v, p);
        for (int k = 0; k < 20; ++k) v = zoomTo(v, v.z * rng.next(0.8, 1.25), p.x, p.y);
        const Vec2 s = toScreen(v, w);
        c.ok(std::hypot(s.x - p.x, s.y - p.y) < 0.01, "anchor drifts");

        // Two-finger pinch keeps both fingers fixed when direction is preserved.
        const View f = rng.view();
        const Vec2 a0{ rng.next(0.0, 700.0), rng.next(0.0, 900.0) };
        const Vec2 b0{ a0.x + rng.next(60.0, 700.0), a0.y + rng.next(-300.0, 300.0) };
        const double sc = rng.next(0.5, 2.0);
        const Vec2 tr{ rng.next(-200.0, 200.0), rng.next(-200.0, 200.0) };
        const Vec2 a{ a0.x + tr.x, a0.y + tr.y };
        const Vec2 b{ a.x + (b0.x - a0.x) * sc, a.y + (b0.y - a0.y) * sc };
        const View g = pinch(f, a0, b0, a, b);
        const Vec2 wa = toWorld(f, a0), sa = toScreen(g, wa);
        const Vec2 wb = toWorld(f, b0), sb = toScreen(g, wb);
        c.ok(std::hypot(sa.x - a.x, sa.y - a.y) < 0.01 && std::hypot(sb.x - b.x, sb.y - b.y) < 0.01, "finger slips");

        // Hold places rectangle inside room and centred.
        const Rect r = rng.rect();
        HoldOptions ho{};
        ho.insets.top = 60.0;
        ho.insets.left = 200.0;
        const View h = hold(r, win, ho);
        const Rect q = place(h, r);
        c.ok(q.x >= 199.9 && q.y >= 59.9 && q.x + q.w <= 1440.1 && q.y + q.h <= 900.1, "held outside room");
        c.nearAbs(q.x + q.w / 2.0, 820.0, 0.01, "held off middle");

        // Flight symmetry, smoothness, endpoint accuracy.
        const View o = rng.view();
        const View e = rng.view();
        const Flight F = flight(o, e, win);
        const Flight B = flight(e, o, win);
        c.nearAbs(F.S, B.S, 1e-6 * F.S + 1e-9, "flight symmetry");
        View last = F.at(0.0);
        double jump = 0.0;
        for (int m = 1; m <= 120; ++m) {
            const View cur = F.at(static_cast<double>(m) / 120.0);
            c.ok(std::isfinite(cur.x + cur.y + cur.z) && cur.z > 0.0, "flight finite");
            jump = std::max(jump, flight(last, cur, win).S / F.S);
            last = cur;
        }
        c.ok(jump < 0.02, "flight jump");
        const View l1 = F.at(1.0 - 1e-7);
        c.ok(flight(l1, e, win).S < 0.001, "flight end");

        // Rebase round-trip and screen invariance.
        const View d = outOf(into(f, r), r);
        c.ok(std::abs(d.x - f.x) * f.z < 0.01 && std::abs(d.z / f.z - 1.0) < 1e-12, "into/outOf roundtrip");
        const Vec2 sx = toScreen(f, r.x + r.w / 2.0, r.y);
        const Vec2 sy = toScreen(into(f, r), 0.5, 0.0);
        c.ok(std::hypot(sx.x - sy.x, sx.y - sy.y) < 0.02, "into screen match");

        // Between: no sideways swim and exact endpoint.
        const Rect Rr{ rng.next(0.0, 900.0), rng.next(0.0, 500.0), rng.next(100.0, 500.0), rng.next(100.0, 380.0) };
        const Rect L{ 0.0, 48.0, 1440.0, 852.0 };
        Rect was = Rr;
        for (int m = 0; m <= 20; ++m) {
            const Rect cur = between(Rr, L, static_cast<double>(m) / 20.0);
            if (Rr.y >= 48.0) {
                c.ok(cur.x <= was.x + 1e-6 && cur.x + cur.w >= was.x + was.w - 1e-6 && cur.y <= was.y + 1e-6,
                     "between swims");
            }
            was = cur;
        }
        c.ok(std::abs(was.x) + std::abs(was.y - 48.0) + std::abs(was.w - 1440.0) < 1e-6, "between endpoint");
    }

    // Strips: area fill, bounds, non-overlap, edit stability.
    for (int i = 0; i < 60; ++i) {
        const Rect box{ 0.0, 0.0, 1.0, rng.next(0.3, 2.0) };
        const std::size_t n = 2 + static_cast<std::size_t>(rng.next(0.0, 80.0));
        std::vector<double> ws(n);
        for (std::size_t k = 0; k < n; ++k) ws[k] = std::exp(rng.next(0.0, 8.0));
        std::vector<Rect> l(n);
        c.ok(strips(ws.data(), n, box, l.data()), "strips ok");
        double area = 0.0;
        for (const auto& r : l) {
            area += r.w * r.h;
            c.ok(r.x > -1e-9 && r.y > -1e-9 && r.x + r.w < 1.0 + 1e-9 && r.y + r.h < box.h + 1e-9, "strips bounds");
        }
        c.nearAbs(area, box.w * box.h, 1e-9, "strips fills box");
        for (std::size_t a = 0; a < n; ++a) {
            for (std::size_t b = a + 1; b < n; ++b) {
                const bool ovX = std::min(l[a].x + l[a].w, l[b].x + l[b].w) - std::max(l[a].x, l[b].x) > 1e-9;
                const bool ovY = std::min(l[a].y + l[a].h, l[b].y + l[b].h) - std::max(l[a].y, l[b].y) > 1e-9;
                c.ok(!(ovX && ovY), "strips overlap");
            }
        }
    }

    // Edit stability via movedBy.
    {
        const Rect box{ 0.0, 0.0, 1.0, 0.7 };
        double ws[60];
        for (int i = 0; i < 60; ++i) ws[i] = std::exp(rng.next(2.0, 7.0));
        Rect base[60], edited[60];
        strips(ws, 60, box, base);
        double sumMoved = 0.0;
        for (int i = 0; i < 60; ++i) {
            double ws2[60];
            std::memcpy(ws2, ws, sizeof(ws));
            ws2[i] *= 1.03;
            strips(ws2, 60, box, edited);
            sumMoved += movedBy(base, edited, 60, box);
        }
        c.ok(sumMoved / 60.0 < 0.01, "edit stability movedBy < 0.01");
    }

    // Remaining math.js functions: faceOf, underOf, past, opening, wheelFactor, notch, deep, ground, inset, nextTo.
    for (int k = 0; k <= 100; ++k) {
        const double q = static_cast<double>(k) / 100.0;
        c.ok(faceOf(q) * underOf(q) < 1e-9, "faceOf * underOf == 0");
    }
    c.ok(past(150.0, 160.0, true) && !past(150.0, 160.0, false), "past hysteresis");
    c.nearRel(opening(0.0, true, 130.0), 0.5, "opening in");
    c.nearRel(opening(0.5, false, 260.0), 0.0, "opening out");
    c.nearRel(wheelFactor(100.0), std::exp(-0.5), "wheelFactor clamped +50");
    c.nearRel(wheelFactor(-100.0), std::exp(0.5), "wheelFactor clamped -50");
    c.nearRel(notch(2.0), 1.5625, "notch(2)");
    c.ok(deep({ 0.0, 0.0, DEEP * 2.0 }) == 1 && deep({ 0.0, 0.0, 0.5 / DEEP }) == -1 && deep({ 0.0, 0.0, 1.0 }) == 0,
         "deep thresholds");
    const Rect gr = ground({ 10.0, 20.0, 100.0, 50.0 });
    c.ok(gr.x > 10.0 && gr.y > 20.0 && gr.w > 0.0 && gr.h > 0.0 && gr.x + gr.w < 110.0 && gr.y + gr.h < 70.0, "ground");
    const Rect ins = inset({ 0.0, 0.0, 10.0, 20.0 }, 5.0);
    c.nearRel(ins.x, 1.0, "inset capped at 10%");
    c.nearRel(ins.w, 8.0, "inset width");

    Rect grid[9];
    for (int y = 0; y < 3; ++y)
        for (int x = 0; x < 3; ++x) grid[y * 3 + x] = { static_cast<double>(x), static_cast<double>(y), 0.9, 0.9 };
    c.ok(nextTo(grid[4], grid, 9, 1.0, 0.0) == 5 && nextTo(grid[4], grid, 9, 0.0, -1.0) == 1 &&
             nextTo(grid[5], grid, 9, 1.0, 0.0) == -1,
         "nextTo grid");
}

// ------------------------------------------------------------------ 4. Zero-allocation check for per-frame functions

std::size_t runZeroAllocCheck(Counter& c) {
    const Size win{ 1440.0, 900.0 };
    const View v0{ 0.1, 0.2, 4000.0 };
    const View v1{ 0.4, 0.5, 80000.0 };
    const Rect r{ 0.2, 0.3, 0.1, 0.08 };
    const Rect L{ 0.0, 48.0, 1440.0, 852.0 };
    const double ws[9] = { 673, 573, 14, 854, 397, 818, 706, 519, 259 };
    Rect layout[9]{};
    NamedRect na[2] = { { "a", r }, { "b", L } };
    NamedRect nb[2] = { { "a", r }, { "b", L } };
    const LockTraits desk{ 900.0, 600.0, 0.0, ScrollAxis::X, ZoomAxis::None };
    auto lock = createLock([&](std::string_view id) noexcept -> const LockTraits* {
        return id == "desk" ? &desk : nullptr;
    });

    const std::size_t before = gAllocCount.load(std::memory_order_relaxed);
    volatile double sink = 0.0;
    for (int i = 0; i < 1000; ++i) {
        const Vec2 s = toScreen(v0, 0.25, 0.35);
        const Vec2 w = toWorld(v0, s);
        const Rect sr = place(v0, r);
        const View vz = zoomTo(v0, v0.z * wheelFactor(-12.0) * notch(1.0), 300.0, 200.0);
        const View vp = pinch(v0, { 100, 100 }, { 400, 300 }, { 90, 110 }, { 450, 340 });
        const CoastResult co = coast(900.0, 120.0);
        const View vh = hold(r, win);
        const Flight fl = flight(v0, v1, win);
        const View mid = fl.at(0.4);
        const View vi = outOf(into(vz, r), r);
        const int dp = deep(vi);
        const bool nr = isNear(sr, win, false);
        const double op = opening(0.3, nr, 16.67);
        const double fc = faceOf(op) + underOf(op);
        const double cs = cost(sr, win) + cover(sr, win);
        strips(ws, 9, { 0.0, 0.0, 1.0, 0.6 }, layout);
        const Rect gr = inset(ground(layout[0]), 0.005);
        const double mv = movedBy(na, 2, nb, 2, L);
        const Rect bt = between(sr, L, 0.5);
        const double gv = give(0.6, 0.5);
        const int nx = nextTo(layout[0], layout, 9, 1.0, 0.0);
        const auto lr = lock.send(LockEvent<>::zoom(1.2, "desk", 0.55, false));
        sink = sink + w.x + vp.z + co.d + vh.x + mid.z + dp + fc + cs + gr.w + mv + bt.x + gv + nx +
               static_cast<int>(lr.state);
    }
    const std::size_t allocs = gAllocCount.load(std::memory_order_relaxed) - before;
    (void)sink;
    c.ok(allocs == 0, "per-frame functions perform zero heap allocations");
    return allocs;
}

// ------------------------------------------------------------------ 5. Optional --audit printout of ZUI-MATH edge cases

void runAudit() {
    const Size win{ 1440.0, 900.0 };
    std::printf("--- docs/ZUI-MATH.md measured edge-case breakdowns ---\n");

    // 1. Flight catastrophic cancellation in u(s) = w0/rho^2 * (cosh(r0)*tanh(rho*s+r0) - sinh(r0))
    {
        const View a{ 0.0, 0.0, 1440.0 };
        const View b{ 0.5 - 0.5e-9 + 1e-10, 0.3125 - 0.3125e-9, 1.44e12 };
        const Flight F = flight(a, b, win);
        const View v99 = F.at(1.0 - 1e-7);
        const double pxJump = (b.x - v99.x) * b.z;
        const double S1 = flight(v99, b, win).S;
        std::printf("1. flight zoom-in cancellation (w0=1, w1=1e-9, u=1e-10): at(1-1e-7) px_jump=%.2f px, S1=%.6f\n",
                    pxJump, S1);
    }
    // 2. Flight overflow/underflow in w1^2 - w0^2 +- rho^4 u^2
    {
        const Flight Fov = flight({ 0.0, 0.0, 1e-158 }, { 1e160, 0.0, 1e-158 }, win);
        const Flight Fun = flight({ 0.0, 0.0, 1e168 }, { 1e-164, 0.0, 1e168 }, win);
        std::printf("2. flight overflow S=%g; underflow S=%g\n", Fov.S, Fun.S);
    }
    // 3. between with w0=0 or w0=w1=0
    {
        const Rect b1 = between({ 100, 100, 0, 100 }, { 0, 0, 1440, 900 }, 0.5);
        const Rect b2 = between({ 100, 100, 0, 100 }, { 0, 0, 0, 900 }, 0.5);
        std::printf("3. between w0=0 -> (x=%g, w=%g); w0=w1=0 -> (x=%g, w=%g)\n", b1.x, b1.w, b2.x, b2.w);
    }
    // 4. zoomTo / pinch with z=0
    {
        const View z0 = zoomTo({ 0, 0, 0 }, 10, 0, 0);
        const View p0 = pinch({ 0, 0, 0 }, { 0, 0 }, { 100, 0 }, { 0, 0 }, { 200, 0 });
        std::printf("4. zoomTo(z=0) -> x=%g; pinch(from.z=0) -> x=%g\n", z0.x, p0.x);
    }
    // 5. hold with zero rect or zero share
    {
        const View h0 = hold({ 0.5, 0.5, 0.0, 0.0 }, win);
        HoldOptions hs{};
        hs.share = 0.0;
        const View hz = hold({ 0.0, 0.0, 1.0, 1.0 }, win, hs);
        std::printf("5. hold(w=h=0) -> z=%g; hold(share=0) -> (x=%g, z=%g)\n", h0.z, hz.x, hz.z);
    }
    // 6. cover with win.w=0
    {
        const double cov = cover({ -10, 100, 50, 450 }, { 0, 900 });
        std::printf("6. cover(win.w=0) -> %g\n", cov);
    }
    // 7. isNear flicker around min(w,h) = far/8 = 20 (no hysteresis)
    {
        const bool nIn = isNear({ 0, 0, 900, 20.001 }, win, false);
        const bool nOut = isNear({ 0, 0, 900, 19.999 }, win, true);
        std::printf("7. isNear(w=900, h=20.001, false)=%d; isNear(w=900, h=19.999, true)=%d\n", nIn ? 1 : 0,
                    nOut ? 1 : 0);
    }
    // 8. strips with huge weight ratio (rest rounds to 0) and zero-height box
    {
        const double ws[3] = { 1e24, 1.0, 1.0 };
        Rect out[3]{};
        strips(ws, 3, { 0, 0, 1, 1 }, out);
        std::printf("8. strips([1e24,1,1]) -> item1.w=%g, item2.w=%g\n", out[1].w, out[2].w);
    }
    // 9. opening with negative dt
    {
        std::printf("9. opening(0.5, true, -500)=%g; opening(0.5, false, -500)=%g\n", opening(0.5, true, -500.0),
                    opening(0.5, false, -500.0));
    }
    // 10. movedBy with zero box
    {
        const Rect r{ 0, 0, 1, 1 };
        std::printf("10. movedBy(box=0x0) -> %g\n", movedBy(&r, &r, 1, { 0, 0, 0, 0 }));
    }
    // 11. nextTo with non-unit direction (1, 1)
    {
        const Rect items[2] = { { 1, 0, 1, 1 }, { 1, 1, 1, 1 } };
        const int raw = nextTo({ 0, 0, 1, 1 }, items, 2, 1.0, 1.0);
        const int unit = nextTo({ 0, 0, 1, 1 }, items, 2, 0.7071067811865475, 0.7071067811865475);
        std::printf("11. nextTo dir=(1,1) picks %d; unit dir picks %d\n", raw, unit);
    }
}

} // namespace

int main(int argc, char** argv) {
    const char* vecPath = "tests/atlas-vectors.json";
    bool doAudit = false;
    for (int i = 1; i < argc; ++i) {
        if (std::strcmp(argv[i], "--audit") == 0) doAudit = true;
        else vecPath = argv[i];
    }

    // Fallback when invoked from build/ directory.
    std::string probe;
    if (!readFile(vecPath, probe)) {
        if (readFile("../tests/atlas-vectors.json", probe)) vecPath = "../tests/atlas-vectors.json";
    }

    Counter c{};
    const std::size_t vecCases = runVectors(c, vecPath);
    runLockTests(c);
    runMathProperties(c);
    const std::size_t allocs = runZeroAllocCheck(c);

    if (doAudit) runAudit();

    if (c.failed > 0) {
        std::fprintf(stderr, "atlas C++: %zu of %zu checks FAILED (cases=%zu, max_rel_err=%.3e, allocs=%zu)\n",
                     c.failed, c.total, vecCases, c.maxRelErr, allocs);
        return 1;
    }
    std::printf("atlas C++: %zu checks passed (%zu vector cases, max_rel_err=%.3e, per_frame_allocs=%zu%s)\n", c.total,
                vecCases, c.maxRelErr, allocs, S88_HAS_ASAN ? " [ASan]" : "");
    return 0;
}
