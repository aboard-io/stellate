// THE MATH AND LOCK MACHINE OF THE ZOOMABLE INTERFACE (docs/ZUI-MATH.md, docs/ZUI.md).
// Header-only C++17: no heap allocation, no exceptions, no JUCE, no OS headers.
// Mirrors ui/lib/atlas/math.js and ui/lib/atlas/lock.js with the same names and behaviour, in doubles.
// Verified against tests/atlas-vectors.json to 1 part in 1e9. MIT

#pragma once

#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <limits>
#include <string_view>
#include <type_traits>

namespace s88 {
namespace atlas {

// ------------------------------------------------------------------ constants (docs/ZUI-MATH.md)

inline constexpr double RHO = 1.414213562373095048801688724209698079; // sqrt(2), van Wijk & Nuij 2003
inline constexpr double FAR = 160.0;                                  // screen extent (px) where a node opens
inline constexpr double BACK = 0.86;                                  // hysteresis ratio when closing back to far
inline constexpr double OPEN_MS = 260.0;                              // crossfade duration between face and children
inline constexpr double TAU = 325.0;                                  // coast decay time constant (ms)
inline constexpr double DEEP = 1073741824.0;                          // 2^30: zoom threshold for chunk rebasing
inline constexpr std::size_t MAX_CHUNK_NODES = 600;                   // docs/ZUI.md section 1: max nodes per chunk

// ------------------------------------------------------------------ geometry & view types

struct Vec2 {
    double x = 0.0;
    double y = 0.0;
};

struct View {
    double x = 0.0;
    double y = 0.0;
    double z = 1.0;
};

struct Rect {
    double x = 0.0;
    double y = 0.0;
    double w = 0.0;
    double h = 0.0;
};

struct Size {
    double w = 0.0;
    double h = 0.0;
};

struct Insets {
    double top = 0.0;
    double right = 0.0;
    double bottom = 0.0;
    double left = 0.0;
};

struct HoldOptions {
    double share = 0.9;
    Insets insets{};
    double lo = 0.0;
    double hi = std::numeric_limits<double>::infinity();
};

struct CoastResult {
    double d = 0.0;
    bool done = false;
};

struct NamedRect {
    std::string_view id{};
    Rect rect{};
};

// ------------------------------------------------------------------ display list ops (docs/ZUI-MATH.md, 12)

struct Color {
    std::uint8_t r = 0;
    std::uint8_t g = 0;
    std::uint8_t b = 0;
};

enum class OpKind : std::uint8_t { Rect, Text, Image, Clip, Unclip };
enum class TextRole : std::uint8_t { Face, Heading, Line, Note };

struct Op {
    OpKind op = OpKind::Rect;
    double x = 0.0;
    double y = 0.0;
    double w = 0.0;
    double h = 0.0;
    double r = 0.0;    // rect corner radius (< 0: stroke thickness)
    double size = 0.0; // text size in window units
    double most = 0.0; // maximum width available for text
    double a = 1.0;    // alpha 0..1
    int weight = 400;  // text weight (0 = mono/code, 400 = regular, 600 = semibold, 700 = bold)
    Color color{};
    TextRole role = TextRole::Face;
    std::string_view text{}; // text content, or image src for OpKind::Image
    std::string_view id{};
};

// ------------------------------------------------------------------ internal helpers

namespace detail {

// Matches JS Math.min/Math.max NaN propagation (returns NaN if either argument is NaN).
inline double jsMin(double a, double b) noexcept {
    if (std::isnan(a) || std::isnan(b)) return std::numeric_limits<double>::quiet_NaN();
    return a < b ? a : b;
}

inline double jsMax(double a, double b) noexcept {
    if (std::isnan(a) || std::isnan(b)) return std::numeric_limits<double>::quiet_NaN();
    return a > b ? a : b;
}

// Matches JS Math.round (half toward +infinity, unlike std::round which rounds half away from zero).
inline double jsRound(double x) noexcept {
    if (!std::isfinite(x) || std::abs(x) >= 4503599627370496.0) return x;
    return std::floor(x + 0.5);
}

inline double jsSign(double x) noexcept {
    if (std::isnan(x)) return x;
    return x > 0.0 ? 1.0 : (x < 0.0 ? -1.0 : 0.0);
}

inline double farDist(Vec2 p, Vec2 q) noexcept {
    // Fingers nearer than 24 units count as 24 apart so pinch scale stays bounded.
    return jsMax(24.0, std::hypot(q.x - p.x, q.y - p.y));
}

} // namespace detail

// ------------------------------------------------------------------ basic curves

inline double clamp(double v, double a, double b) noexcept {
    return detail::jsMax(a, detail::jsMin(b, v));
}

inline double smooth(double t) noexcept {
    t = clamp(t, 0.0, 1.0);
    return t * t * (3.0 - 2.0 * t);
}

// ------------------------------------------------------------------ 1, 2, 3, 4: the view and the hands

inline Vec2 toScreen(View v, double x, double y) noexcept {
    return { (x - v.x) * v.z, (y - v.y) * v.z };
}

inline Vec2 toScreen(View v, Vec2 p) noexcept {
    return toScreen(v, p.x, p.y);
}

inline Vec2 toWorld(View v, double x, double y) noexcept {
    return { v.x + x / v.z, v.y + y / v.z };
}

inline Vec2 toWorld(View v, Vec2 p) noexcept {
    return toWorld(v, p.x, p.y);
}

inline Rect place(View v, Rect r) noexcept {
    return { (r.x - v.x) * v.z, (r.y - v.y) * v.z, r.w * v.z, r.h * v.z };
}

// Keeps the world point under (px, py) fixed while zooming to z.
inline View zoomTo(View v, double z, double px, double py) noexcept {
    const double invDiff = 1.0 / v.z - 1.0 / z;
    return { v.x + px * invDiff, v.y + py * invDiff, z };
}

// Two fingers reckoned from where the gesture began (`from` is the view at gesture start), so nothing drifts.
inline View pinch(View from, Vec2 a0, Vec2 b0, Vec2 a, Vec2 b, double lo = 0.0,
                  double hi = std::numeric_limits<double>::infinity()) noexcept {
    const double z = clamp(from.z * detail::farDist(a, b) / detail::farDist(a0, b0), lo, hi);
    const Vec2 m = toWorld(from, (a0.x + b0.x) / 2.0, (a0.y + b0.y) / 2.0);
    return { m.x - (a.x + b.x) / 2.0 / z, m.y - (a.y + b.y) / 2.0 / z, z };
}

inline double wheelFactor(double d) noexcept {
    return std::exp(-0.01 * clamp(d, -50.0, 50.0));
}

inline double notch(double n) noexcept {
    return std::pow(1.25, n);
}

// Displacement after t ms for an eye released at v units/s, and whether it has stopped.
inline CoastResult coast(double v, double t) noexcept {
    const double decay = std::exp(-t / TAU);
    return { v * TAU / 1000.0 * (1.0 - decay), std::abs(v) * decay < 10.0 };
}

// ------------------------------------------------------------------ 5: hold a rectangle

inline View hold(Rect r, Size win, HoldOptions o = {}) noexcept {
    const double l = o.insets.left;
    const double t = o.insets.top;
    const double w = detail::jsMax(1.0, win.w - l - o.insets.right);
    const double h = detail::jsMax(1.0, win.h - t - o.insets.bottom);
    const double z = clamp(o.share * detail::jsMin(w / r.w, h / r.h), o.lo, o.hi);
    return { r.x + r.w / 2.0 - (l + w / 2.0) / z, r.y + r.h / 2.0 - (t + h / 2.0) / z, z };
}

// ------------------------------------------------------------------ 6: the way over (van Wijk & Nuij 2003)

struct Flight {
    double S = 0.0;
    double ms = 0.0;

    View a{};
    View b{};
    Size win{};
    double w0 = 0.0;
    double k = 0.0;
    double cx = 0.0;
    double cy = 0.0;
    double dx = 0.0;
    double dy = 0.0;
    double u = 0.0;
    double logRatio = 0.0;
    double r0 = 0.0;
    double r2 = RHO * RHO;
    bool plain = false;
    bool same = true;

    View at(double t) const noexcept {
        if (t >= 1.0 || same) return b;
        if (t <= 0.0) return a;
        const double s = S * smooth(t);
        double q = 0.0;
        double w = 0.0;
        if (plain) {
            q = (S != 0.0) ? (s / S) : 1.0;
            w = w0 * std::exp(detail::jsSign(logRatio) * RHO * s);
        } else {
            q = w0 / r2 * std::sinh(RHO * s) / std::cosh(RHO * s + r0) / u;
            w = w0 * std::cosh(r0) / std::cosh(RHO * s + r0);
        }
        return { cx + dx * q - w / 2.0, cy + dy * q - w * k / 2.0, win.w / w };
    }
};

inline Flight flight(View a, View b, Size win) noexcept {
    Flight f{};
    f.a = a;
    f.b = b;
    f.win = win;
    f.w0 = win.w / a.z;
    const double w1 = win.w / b.z;
    f.k = win.h / win.w;
    f.cx = a.x + f.w0 / 2.0;
    f.cy = a.y + f.w0 * f.k / 2.0;
    f.dx = b.x + w1 / 2.0 - f.cx;
    f.dy = b.y + w1 * f.k / 2.0 - f.cy;
    f.u = std::hypot(f.dx, f.dy);

    if (f.u < 1e-6 * detail::jsMin(f.w0, w1)) {
        f.plain = true;
        f.logRatio = std::log(w1 / f.w0);
        f.S = std::abs(f.logRatio) / RHO;
    } else {
        f.plain = false;
        f.r2 = RHO * RHO;
        const double r4 = f.r2 * f.r2;
        const double b0 = (w1 * w1 - f.w0 * f.w0 + r4 * f.u * f.u) / (2.0 * f.w0 * f.r2 * f.u);
        const double b1 = (w1 * w1 - f.w0 * f.w0 - r4 * f.u * f.u) / (2.0 * w1 * f.r2 * f.u);
        f.r0 = -std::asinh(b0);
        const double r1 = -std::asinh(b1);
        f.S = (r1 - f.r0) / RHO;
    }

    f.same = f.S < 0.002;
    f.ms = f.same ? 0.0 : clamp(420.0 * std::pow(f.S, 0.6), 120.0, 1100.0);
    return f;
}

// ------------------------------------------------------------------ 7: as deep as you like

// Both axes of r are measured in the parent's width.
inline View into(View v, Rect r) noexcept {
    return { (v.x - r.x) / r.w, (v.y - r.y) / r.w, v.z * r.w };
}

inline View outOf(View v, Rect r) noexcept {
    return { v.x * r.w + r.x, v.y * r.w + r.y, v.z / r.w };
}

inline int deep(View v) noexcept {
    if (v.z > DEEP) return 1;
    if (v.z < 1.0 / DEEP) return -1;
    return 0;
}

// ------------------------------------------------------------------ 8 & 10: visibility, cover, LOD, fetch priority

inline bool inSight(Rect s, Size win) noexcept {
    return s.x < win.w && s.y < win.h && s.x + s.w > 0.0 && s.y + s.h > 0.0;
}

// Share of the window covered by the visible part of s (larger of width share and height share).
inline double cover(Rect s, Size win) noexcept {
    if (!inSight(s, win)) return 0.0;
    const double vw = (detail::jsMin(win.w, s.x + s.w) - detail::jsMax(0.0, s.x)) / win.w;
    const double vh = (detail::jsMin(win.h, s.y + s.h) - detail::jsMax(0.0, s.y)) / win.h;
    return detail::jsMax(vw, vh);
}

// The cover that counts for locking by coming near: 0 for a thing thin in the window, such as a row right across it.
inline double faced(Rect s, Size win) noexcept {
    if (!inSight(s, win)) return 0.0;
    const double vw = (detail::jsMin(win.w, s.x + s.w) - detail::jsMax(0.0, s.x)) / win.w;
    const double vh = (detail::jsMin(win.h, s.y + s.h) - detail::jsMax(0.0, s.y)) / win.h;
    return detail::jsMin(vw, vh) < 0.3 ? 0.0 : detail::jsMax(vw, vh);
}

// Hysteresis threshold: crosses up at `line` and back down at `line * BACK`.
inline bool past(double e, double line, bool was) noexcept {
    return e >= (was ? line * BACK : line);
}

// Side length of the square with the same screen area as s.
inline double extent(Rect s) noexcept {
    return std::sqrt(s.w * s.h);
}

inline bool isNear(Rect s, Size win, bool was, double far = FAR) noexcept {
    return past(extent(s), far, was) || (past(cover(s, win), 0.6, was) && past(detail::jsMin(s.w, s.h), far / 8.0, was));
}

inline double opening(double q, bool near, double dt) noexcept {
    return near ? detail::jsMin(1.0, q + dt / OPEN_MS) : detail::jsMax(0.0, q - dt / OPEN_MS);
}

inline double faceOf(double q) noexcept {
    return 1.0 - smooth(2.0 * q);
}

inline double underOf(double q) noexcept {
    return smooth(2.0 * q - 1.0);
}

// Fetch priority cost: smaller values are fetched first.
inline double cost(Rect s, Size win) noexcept {
    const double cx = win.w / 2.0;
    const double cy = win.h / 2.0;
    const double dx = detail::jsMax(detail::jsMax(s.x - cx, 0.0), cx - s.x - s.w);
    const double dy = detail::jsMax(detail::jsMax(s.y - cy, 0.0), cy - s.y - s.h);
    return std::hypot(dx, dy) / std::sqrt(detail::jsMax(1.0, s.w * s.h));
}

// ------------------------------------------------------------------ 9: where things go (ordered strip treemap)

inline double step(double w) noexcept {
    return std::pow(2.0, detail::jsRound(1.4 * std::log2(detail::jsMax(w, 1.0))) / 2.0);
}

inline double classOf(double s) noexcept {
    return detail::jsRound(std::log2(s) / 2.0);
}

// Zero-allocation strip treemap using caller-supplied scratch arrays (both of length >= n).
// Output rectangles are written in the caller's original order.
inline void strips(const double* weights, std::size_t n, Rect box, Rect* out, double* scratchG,
                   std::size_t* scratchOrder) noexcept {
    if (n == 0) return;
    for (std::size_t i = 0; i < n; ++i) {
        scratchG[i] = step(weights[i]);
        scratchOrder[i] = i;
    }

    // Strict total order: higher size class first, original index breaks ties (zero-allocation std::sort).
    std::sort(scratchOrder, scratchOrder + n, [scratchG](std::size_t a, std::size_t b) noexcept {
        const double ca = classOf(scratchG[a]);
        const double cb = classOf(scratchG[b]);
        const bool na = std::isnan(ca);
        const bool nb = std::isnan(cb);
        if (na != nb) return !na;
        if (!na && ca != cb) return ca > cb;
        return a < b;
    });

    double sum = 0.0;
    for (std::size_t q = 0; q < n; ++q) sum += scratchG[scratchOrder[q]];

    std::size_t done = 0;
    Rect left = box;
    double rest = sum;

    while (done < n) {
        const bool down = left.w >= left.h;
        const double len = down ? left.h : left.w;
        const double k = left.w * left.h / rest;

        auto bad = [&](std::size_t j) noexcept -> double {
            double a = 0.0;
            for (std::size_t q = done; q < j; ++q) a += scratchG[scratchOrder[q]] * k;
            const double t = a / len;
            double s = 0.0;
            for (std::size_t q = done; q < j; ++q) {
                const double l = scratchG[scratchOrder[q]] * k / t;
                const double high = down ? l / t : t / l; // (a tall box is as bad as one that is wider by a fifth: names run across)
                s += high > 1.0 ? 1.2 * high : 1.0 / high;
            }
            return s / static_cast<double>(j - done);
        };

        std::size_t j = done + 1;
        double was = bad(j);
        while (j < n) {
            const double next = bad(j + 1);
            if (next > was) break;
            was = next;
            ++j;
        }

        double a = 0.0;
        for (std::size_t q = done; q < j; ++q) a += scratchG[scratchOrder[q]];
        const double t = (j == n) ? (down ? left.w : left.h) : (a * k / len);
        double p = 0.0;
        for (std::size_t q = done; q < j; ++q) {
            const double l = scratchG[scratchOrder[q]] / a * len;
            out[scratchOrder[q]] = down ? Rect{ left.x, left.y + p, t, l } : Rect{ left.x + p, left.y, l, t };
            p += l;
        }
        left = down ? Rect{ left.x + t, left.y, left.w - t, left.h } : Rect{ left.x, left.y + t, left.w, left.h - t };
        rest -= a;
        done = j;
    }
}

// Stack-backed zero-allocation overload for chunks up to MAX_CHUNK_NODES (600).
// Returns false without writing `out` if n > MAX_CHUNK_NODES (use the scratch overload for larger n).
inline bool strips(const double* weights, std::size_t n, Rect box, Rect* out) noexcept {
    if (n > MAX_CHUNK_NODES) return false;
    double g[MAX_CHUNK_NODES];
    std::size_t order[MAX_CHUNK_NODES];
    strips(weights, n, box, out, g, order);
    return true;
}

// How much of the top of a thing is its heading's: the layout keeps it free and the drawing keeps to it.
inline double head(Rect r) noexcept { return detail::jsMin(0.12 * r.h, 0.08 * r.w); }

inline Rect ground(Rect r) noexcept {
    const double g = 0.012 * detail::jsMin(r.w, r.h);
    const double t = head(r);
    return { r.x + g, r.y + t, r.w - 2.0 * g, r.h - t - g };
}

inline Rect inset(Rect r, double g) noexcept {
    const double q = detail::jsMin(detail::jsMin(g, r.w * 0.1), r.h * 0.1);
    return { r.x + q, r.y + q, r.w - 2.0 * q, r.h - 2.0 * q };
}

// Mean center displacement over box's diagonal for matching IDs (zero allocation).
inline double movedBy(const NamedRect* a, std::size_t na, const NamedRect* b, std::size_t nb, Rect box) noexcept {
    double s = 0.0;
    std::size_t n = 0;
    for (std::size_t i = 0; i < na; ++i) {
        for (std::size_t j = 0; j < nb; ++j) {
            if (a[i].id == b[j].id) {
                const Rect& ra = a[i].rect;
                const Rect& rb = b[j].rect;
                s += std::hypot((ra.x + ra.w / 2.0) - (rb.x + rb.w / 2.0), (ra.y + ra.h / 2.0) - (rb.y + rb.h / 2.0));
                ++n;
                break;
            }
        }
    }
    return n > 0 ? s / static_cast<double>(n) / std::hypot(box.w, box.h) : 0.0;
}

// Index-aligned overload when a[i] and b[i] represent the same item.
inline double movedBy(const Rect* a, const Rect* b, std::size_t n, Rect box) noexcept {
    if (n == 0) return 0.0;
    double s = 0.0;
    for (std::size_t i = 0; i < n; ++i) {
        s += std::hypot((a[i].x + a[i].w / 2.0) - (b[i].x + b[i].w / 2.0),
                        (a[i].y + a[i].h / 2.0) - (b[i].y + b[i].h / 2.0));
    }
    return s / static_cast<double>(n) / std::hypot(box.w, box.h);
}

// ------------------------------------------------------------------ 10: lock geometry

// Interpolates R to L for p in [0, 1] with a single fixed point per axis so edges never swim sideways.
inline Rect between(Rect R, Rect L, double p) noexcept {
    auto axis = [p](double x0, double w0, double x1, double w1, double& outX, double& outW) noexcept {
        if (!(w0 > 0.0 && w1 > 0.0)) { // nothing to scale by: a straight line
            outX = x0 + (x1 - x0) * p;
            outW = w0 + (w1 - w0) * p;
            return;
        }
        const double c0 = x0 + w0 / 2.0;
        const double c1 = x1 + w1 / 2.0;
        const double w = w0 * std::pow(w1 / w0, p);
        outW = w;
        if (std::abs(w0 - w1) < 1e-3 * w1) {
            outX = c0 + (c1 - c0) * p - w / 2.0;
            return;
        }
        const double f = (c1 * w0 - c0 * w1) / (w0 - w1);
        outX = f + (c0 - f) * w / w0 - w / 2.0;
    };
    Rect out{};
    axis(R.x, R.w, L.x, L.w, out.x, out.w);
    axis(R.y, R.h, L.y, L.h, out.y, out.h);
    return out;
}

// Scale factor (0.88..1) while pulling out of a locked view.
inline double give(double f, double line) noexcept {
    if (f >= 1.0) return 1.0;
    return 1.0 - 0.12 * detail::jsMin(1.0, (1.0 - f) / (1.0 - line));
}

// ------------------------------------------------------------------ 11: moving without a pointer

// Index of the best neighbour in unit direction (dx, dy), or -1 if none lies ahead.
inline int nextTo(Rect from, const Rect* all, std::size_t n, double dx, double dy) noexcept {
    const double cx = from.x + from.w / 2.0;
    const double cy = from.y + from.h / 2.0;
    const double eps = 1e-9 * detail::jsMax(from.w, from.h);
    int best = -1;
    double least = std::numeric_limits<double>::infinity();
    for (std::size_t i = 0; i < n; ++i) {
        const Rect& r = all[i];
        const double x = r.x + r.w / 2.0 - cx;
        const double y = r.y + r.h / 2.0 - cy;
        const double along = x * dx + y * dy;
        if (along <= eps) continue;
        const double c = along + 2.0 * std::hypot(x - along * dx, y - along * dy);
        if (c < least) {
            least = c;
            best = static_cast<int>(i);
        }
    }
    return best;
}

// ------------------------------------------------------------------ lock machine (ui/lib/atlas/lock.js, docs/ZUI.md 4)

enum class LockState : std::uint8_t { Free, Approach, Locking, Locked, Pulling, Leaving };
enum class LockBy : std::uint8_t { Press, Zoom };
enum class ScrollAxis : std::uint8_t { None, X, Y, Both };
enum class ZoomAxis : std::uint8_t { None, X, Both };

inline constexpr const char* lockStateName(LockState s) noexcept {
    switch (s) {
    case LockState::Free: return "free";
    case LockState::Approach: return "approach";
    case LockState::Locking: return "locking";
    case LockState::Locked: return "locked";
    case LockState::Pulling: return "pulling";
    case LockState::Leaving: return "leaving";
    }
    return "free";
}

struct LockTraits {
    double width = 0.0;
    double height = 0.0;
    double minWidth = 0.0;
    ScrollAxis scroll = ScrollAxis::None;
    ZoomAxis zoom = ZoomAxis::None;
};

struct LockLine {
    double near = 0.45;
    double away = 0.4;
    double rest = 0.8;
    double during = 0.92;
    double out = 0.6;
    double outOwn = 0.45;
};

inline constexpr LockLine LINE{};

enum class LockEventType : std::uint8_t { Press, Key, Close, Arrived, Zoom };
enum class LockKey : std::uint8_t { Enter, Escape };

template <typename Id = std::string_view>
struct LockEvent {
    LockEventType type = LockEventType::Arrived;
    Id id{};                       // Press target
    LockKey key = LockKey::Escape; // Key event
    double factor = 1.0;           // Zoom gesture scale so far (1 at start)
    Id facing{};                   // Node under the centre of the window
    double cover = 0.0;            // Window cover of facing, 0..1
    bool ended = false;            // True on the final event of a gesture
    bool edge = false;             // True if a node with its own zoom began at full zoom-out

    static constexpr LockEvent press(Id who) noexcept {
        LockEvent e{};
        e.type = LockEventType::Press;
        e.id = who;
        return e;
    }
    static constexpr LockEvent keyEvent(LockKey k, Id who = Id{}) noexcept { // Enter: the id that is chosen
        LockEvent e{};
        e.type = LockEventType::Key;
        e.id = who;
        e.key = k;
        return e;
    }
    static constexpr LockEvent close() noexcept {
        LockEvent e{};
        e.type = LockEventType::Close;
        return e;
    }
    static constexpr LockEvent arrived() noexcept {
        LockEvent e{};
        e.type = LockEventType::Arrived;
        return e;
    }
    static constexpr LockEvent zoom(double factor, Id facing, double cover, bool ended = false,
                                    bool edge = false) noexcept {
        LockEvent e{};
        e.type = LockEventType::Zoom;
        e.factor = factor;
        e.facing = facing;
        e.cover = cover;
        e.ended = ended;
        e.edge = edge;
        return e;
    }
};

template <typename Id = std::string_view>
struct LockResult {
    LockState state = LockState::Free;
    Id id{};
    bool changed = false;
    LockBy by = LockBy::Press;
};

namespace detail {

inline constexpr bool hasId(std::string_view id) noexcept {
    return !id.empty();
}

template <typename T, std::enable_if_t<std::is_integral_v<T>, int> = 0>
inline constexpr bool hasId(T id) noexcept {
    return id != T{ 0 };
}

} // namespace detail

// Lock state machine: events in, state out. Zero allocation; `TraitsFn` maps an Id to `const LockTraits*` (or nullptr).
// `Id` defaults to `std::string_view` (caller keeps string storage alive) or any integer handle type (0 = none).
template <typename TraitsFn, typename Id = std::string_view>
class Lock {
public:
    explicit Lock(TraitsFn traits) noexcept : traits_(traits) {}

    LockResult<Id> send(const LockEvent<Id>& e) noexcept {
        const LockState was = state_;
        const Id whom = id_;

        if (e.type == LockEventType::Arrived) {
            if (state_ == LockState::Locking) {
                to(LockState::Locked);
            } else if (state_ == LockState::Leaving) {
                const Id n = next_;
                next_ = Id{};
                if (detail::hasId(n)) {
                    by_ = LockBy::Press;
                    to(LockState::Locking, n);
                } else {
                    to(LockState::Free);
                }
            }
        } else if (e.type == LockEventType::Press || (e.type == LockEventType::Key && e.key == LockKey::Enter)) {
            const Id want = (e.type == LockEventType::Press || detail::hasId(e.id)) ? e.id : id_;
            if (detail::hasId(want) && traits_(want) != nullptr) {
                if (state_ == LockState::Free || state_ == LockState::Approach) {
                    by_ = LockBy::Press;
                    to(LockState::Locking, want);
                } else if (want != id_) {
                    if (state_ == LockState::Leaving) {
                        next_ = want;
                    } else {
                        next_ = want;
                        to(LockState::Leaving);
                    }
                }
            }
        } else if (e.type == LockEventType::Close || e.type == LockEventType::Key) {
            next_ = Id{};
            if (state_ == LockState::Locked || state_ == LockState::Pulling || state_ == LockState::Locking) {
                to(LockState::Leaving);
            }
        } else if (e.type == LockEventType::Zoom) {
            if (!spent_) {
                if (state_ == LockState::Free || state_ == LockState::Approach) {
                    const Id can = (detail::hasId(e.facing) && traits_(e.facing) != nullptr) ? e.facing : Id{};
                    const double c = e.cover;
                    if (detail::hasId(can) && e.factor > 1.0 &&
                        (c >= LINE.during || (e.ended && c >= LINE.rest))) {
                        by_ = LockBy::Zoom;
                        to(LockState::Locking, can);
                        spent_ = true;
                    } else if (detail::hasId(can) &&
                               (c > LINE.near || (state_ == LockState::Approach && id_ == can && c >= LINE.away))) {
                        to(LockState::Approach, can);
                    } else {
                        to(LockState::Free);
                    }
                } else if (state_ == LockState::Locking || state_ == LockState::Leaving) {
                    // A new gesture takes the eye back immediately, and stays spent until it ends.
                    next_ = Id{};
                    to(LockState::Free);
                    spent_ = true;
                } else if (state_ == LockState::Locked || state_ == LockState::Pulling) {
                    const LockTraits* t = detail::hasId(id_) ? traits_(id_) : nullptr;
                    const bool own = (t != nullptr) && (t->zoom != ZoomAxis::None);
                    if (e.factor < 1.0 && (!own || e.edge)) {
                        pull_ = e.factor;
                        if (e.ended) {
                            if (e.factor < line()) to(LockState::Leaving);
                            else to(LockState::Locked);
                        } else {
                            state_ = LockState::Pulling;
                        }
                    } else if (state_ == LockState::Pulling) {
                        to(LockState::Locked);
                    }
                }
            }
            if (e.ended) spent_ = false;
        }

        return { state_, id_, state_ != was || id_ != whom, by_ };
    }

    LockState state() const noexcept { return state_; }
    Id id() const noexcept { return id_; }
    LockBy by() const noexcept { return by_; }
    double pull() const noexcept { return pull_; }
    bool goes() const noexcept { return state_ == LockState::Pulling && pull_ < line(); }

    double line() const noexcept {
        const LockTraits* t = detail::hasId(id_) ? traits_(id_) : nullptr;
        return (t != nullptr && t->zoom != ZoomAxis::None) ? LINE.outOwn : LINE.out;
    }

    // Call when the locked or approached node disappears from the space.
    void lose() noexcept {
        next_ = Id{};
        to(LockState::Free);
    }

private:
    void to(LockState s, Id who) noexcept {
        state_ = s;
        id_ = (s == LockState::Free) ? Id{} : who;
        pull_ = 1.0;
    }

    void to(LockState s) noexcept { to(s, id_); }

    TraitsFn traits_;
    LockState state_ = LockState::Free;
    Id id_{};
    bool spent_ = false;
    LockBy by_ = LockBy::Press;
    double pull_ = 1.0;
    Id next_{};
};

template <typename Id = std::string_view, typename TraitsFn>
inline Lock<TraitsFn, Id> createLock(TraitsFn traits) noexcept {
    return Lock<TraitsFn, Id>(traits);
}

} // namespace atlas
} // namespace s88
