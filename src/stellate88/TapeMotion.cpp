// The Tape Table's motion: TapeMotion.h says what it is.
#include "Maths.h"
#include "TapeMotion.h"
#include <cstring>

namespace s88 {

namespace {
constexpr double TAU = 6.283185307179586;
double round1(double d) { return d - std::floor(d + 0.5); }
uint32_t mix(uint32_t x) { x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu; return x ^ (x >> 16); }
float some(uint32_t seed, uint32_t n);
float breeze(uint32_t seed, float t) { const float n = std::floor(t), f = t - n, u = f * f * (3 - 2 * f), a = some(seed, uint32_t(n)), b = some(seed, uint32_t(n) + 1); return (a + (b - a) * u) * 2 - 1; } // -1..1, going smoothly from one to the next
float some(uint32_t seed, uint32_t n) { return float(mix(seed * 2654435761u ^ mix(n + 0x9E3779B9u)) >> 8) * (1.f / 16777216.f); }
float ease(float x) { x = std::clamp(x, 0.f, 1.f); return x * x * (3 - 2 * x); }
double turned(double a) { a = std::fmod(a, TAU); return a < 0 ? a + TAU : a; }
// how much of its speed a thing gives back to a marble
float spring(int kind) {
    switch (kind) { case TT_POST: case TT_STONE: case TT_IRON: case TT_CAM: return 0.82f; case TT_GLASS: return 0.88f; case TT_FELT: return 0.25f; case TT_HONEY: return 0.08f; case TT_SAND: return 0.5f; case TT_ICE: return 0.7f; default: return 0.62f; }
}
}

// As ui/os/core/tape-path.js lays it (solve, heights, rubs): the same way gives the same path
void TapePath::make(const TapeThing* t, const TapeHead* heads, const int* way, int ways, double start) {
    constexpr double THICK = 0.05;
    lines = discs = mores = rubs = hungs = 0; length = 0; pull = 1;
    for (int k = 0; k < tapeThings; ++k) if (t[k].kind == TT_WEIGHT) pull = std::max(pull, 1 + t[k].press * 110 / 30); cx = cy = 0;
    std::fill(over, over + tapeThings, false);
    struct Bend { int k, s, l; bool own; double dir, arc, from, len, begins, z0, z1; } v[tapeLines];
    int n = 0, all = 0;
    for (int k = 0; k < tapeThings; ++k) if (tapeWraps(t[k].kind)) { ++all; cx += t[k].x; cy += t[k].y; if (!tapeHangs(t[k].kind)) disc[discs++] = { t[k].x, t[k].y, t[k].r, k }; }
    if (all) { cx /= float(all); cy /= float(all); }
    if (way) { for (int i = 0; i < ways && n < tapeLines; ++i) { const int k = way[i] & 63; if (k < tapeThings && tapeWraps(t[k].kind)) v[n++] = { k, way[i] & 64 ? -1 : 1, way[i] >> 8, (way[i] & 128) != 0, 0, 0, 0, 0, 0, 0, 0 }; } }
    else {
        for (int k = 0; k < tapeThings; ++k) if (tapeWraps(t[k].kind) && !t[k].off) v[n++] = { k, t[k].side < 0 ? -1 : 1, 0, true, 0, 0, 0, 0, 0, 0, 0 };
        std::stable_sort(v, v + n, [&](const Bend& a, const Bend& b) { return t[a.k].at < t[b.k].at; });
    }
    if (n < 2) return;
    const auto wide = [&](const Bend& b) { return tapeHangs(t[b.k].kind) ? 0. : t[b.k].r + b.l * THICK; };
    const auto foot = [&](const Bend& b, double a, double& x, double& y) { const double r = wide(b) * b.s; x = t[b.k].x + s88m::sin(a) * r; y = t[b.k].y - s88m::cos(a) * r; };
    for (int i = 0; i < n; ++i) {
        const Bend &a = v[i], &b = v[(i + 1) % n];
        const double dx = double(t[b.k].x) - t[a.k].x, dy = double(t[b.k].y) - t[a.k].y, d = std::max(1e-6, s88m::hypot(dx, dy));
        v[i].dir = s88m::atan2(dy, dx) - s88m::asin(std::clamp((b.s * wide(b) - a.s * wide(a)) / d, -0.9999, 0.9999));
    }
    for (int i = 0; i < n; ++i) {
        const double in = v[(i + n - 1) % n].dir, a = turned(v[i].s * (v[i].dir - in));
        v[i].arc = tapeHangs(t[v[i].k].kind) || a > TAU - 0.02 ? 0 : a;
        v[i].begins = v[i].s > 0 ? in - TAU / 4 : in + TAU / 4 - v[i].arc;
    }
    double x[tapeLines][4], run[tapeLines]; // the straights
    for (int i = 0; i < n; ++i) { foot(v[i], v[i].dir, x[i][0], x[i][1]); foot(v[(i + 1) % n], v[i].dir, x[i][2], x[i][3]); run[i] = s88m::hypot(x[i][2] - x[i][0], x[i][3] - x[i][1]); }
    // the heights: as each holds it, and evenly between
    int first = -1; for (int i = 0; i < n && first < 0; ++i) if (v[i].own) first = i;
    if (first < 0) for (int i = 0; i < n; ++i) v[i].z0 = v[i].z1 = 5.3;
    else for (int a = first, done = 0; done < n;) {
        int b = (a + 1) % n; double way_ = run[a]; while (!v[b].own) { way_ += v[b].arc * wide(v[b]) + run[b]; b = (b + 1) % n; }
        const double za = t[v[a].k].z, zb = t[v[b].k].z; double d = run[a]; v[a].z0 = v[a].z1 = za; ++done;
        for (int i = (a + 1) % n; i != b; i = (i + 1) % n, ++done) { const double l = v[i].arc * wide(v[i]); v[i].z0 = za + (zb - za) * d / std::max(1e-9, way_); v[i].z1 = za + (zb - za) * (d + l) / std::max(1e-9, way_); d += l + run[i]; }
        a = b;
    }
    for (int i = 0; i < n; ++i) v[i].len = s88m::hypot(v[i].arc * wide(v[i]), v[i].z1 - v[i].z0);
    struct Low { double at; float len, nx, ny; } lows[tapeLines]; int nLow = 0;
    double from = v[0].len / 2; v[0].from = -from;
    for (int i = 0; i < n; ++i) {
        const int j = (i + 1) % n; const double len = s88m::hypot(run[i], v[j].z0 - v[i].z1);
        line[lines++] = { float(x[i][0]), float(x[i][1]), float(x[i][2]), float(x[i][3]), float(run[i]), from, from + len, float(v[i].z1), float(v[j].z0) };
        const float nx = float((x[i][3] - x[i][1]) / std::max(1e-6, run[i])), ny = float(-(x[i][2] - x[i][0]) / std::max(1e-6, run[i]));
        const bool air = tapeHangs(t[v[i].k].kind) || tapeHangs(t[v[j].k].kind);
        if (!air && len > 14) lows[nLow++] = { from + len / 2, float(len), nx, ny };
        if (air && len > 4 && hungs < tapeHung) hung[hungs++] = { from + len / 2, float(len), std::clamp(0.0044f * float(len * len) / (8 * 30 * pull), 0.f, 0.7f * std::max(0.f, float(v[i].z1 + v[j].z0) / 2 - 5.3f)), nx, ny, false };
        from += len; if (j) { v[j].from = from; from += v[j].len; } else from += v[0].len / 2;
    }
    length = float(from);
    for (int i = 0; i < nLow && hungs < tapeHung; ++i) hung[hungs++] = { lows[i].at, lows[i].len, 0, lows[i].nx, lows[i].ny, true };
    const auto place = [&](double d) { d = (d - start) / from; return d - std::floor(d); };
    for (int i = 0; i < hungs; ++i) hung[i].at = place(hung[i].at);
    int cut = -1; const int lines0 = lines; // (the line the loop begins on is two)
    for (int i = 0; i < lines0; ++i) {
        line[i].at0 = place(line[i].at0); line[i].at1 = place(line[i].at1); if (line[i].at1 < line[i].at0) { if (line[i].at1 < 1e-9) line[i].at1 = 1; else cut = i; }
    }
    if (cut >= 0) {
        Line &a = line[cut], b = a; const double f = (1 - a.at0) / (1 - a.at0 + a.at1);
        b.x0 = a.x1 = float(a.x0 + (a.x1 - a.x0) * f); b.y0 = a.y1 = float(a.y0 + (a.y1 - a.y0) * f); b.z0 = a.z1 = float(a.z0 + (a.z1 - a.z0) * f); b.len = a.len * float(1 - f); a.len *= float(f); a.at1 = 1; b.at0 = 0;
        line[lines++] = b;
    }
    bool seen[tapeThings] = {};
    for (int own = 1; own >= 0; --own) for (int i = 0; i < n; ++i) if (v[i].own == (own != 0)) {
        const int k = v[i].k; if (!seen[k]) { seen[k] = true; over[k] = v[i].l > 0; } else if (v[i].l == 0 && mores < tapeMore) more[mores++] = { k, place(v[i].from + v[i].len / 2) };
    }
    for (int i = 0; i < n && rubs < tapeRubs; ++i) if (v[i].l > 0 && v[i].arc > 1e-4) {
        const Bend& a = v[i]; int on = -1; const double mid = a.begins + a.arc / 2;
        for (int j = 0; j < n; ++j) if (j != i && v[j].k == a.k && v[j].l == a.l - 1 && turned(mid - v[j].begins) <= v[j].arc + 1e-6) on = j;
        if (on < 0) continue;
        const Bend& b = v[on]; const double f = turned(mid - b.begins) / std::max(1e-9, b.arc), g = b.s > 0 ? f : 1 - f;
        rub[rubs++] = { a.k, place(a.from + a.len / 2), place(b.from + b.len * g), float(a.len), float(std::min(1., a.arc / 1.6)), a.s == b.s ? 1 : -1, (a.s < 0 ? 1 : 0) + (b.s > 0 ? 1 : 0) };
    }
    const auto body = [&](double at, double out, float r, int k) { // (a head, a hammer: beside the tape)
        for (int i = 0; i < lines; ++i) if (at >= line[i].at0 && at <= line[i].at1) {
            if (std::min(line[i].z0, line[i].z1) > 14) return;
            const Line& l = line[i]; const double f = (at - l.at0) / std::max(1e-12, l.at1 - l.at0), ux = (l.x1 - l.x0) / std::max(1e-6f, l.len), uy = (l.y1 - l.y0) / std::max(1e-6f, l.len);
            disc[discs++] = { float(l.x0 + (l.x1 - l.x0) * f + uy * out), float(l.y0 + (l.y1 - l.y0) * f - ux * out), r, k }; return;
        }
    };
    for (int h = 0; h < tapeHeads; ++h) body(heads[h].at, heads[h].kind == TH_OFF ? 8.4 : 2.9, 3, -1);
    for (int k = 0; k < tapeThings && discs < tapeThings + tapeHeads; ++k) if (t[k].kind == TT_HAMMER || t[k].kind == TT_PINCH) body(t[k].at, 2.9, 3, k);
}

void TapeMotion::start(const TapeThing* t) {
    for (int k = 0; k < tapeThings; ++k) {
        of[k] = Of {}; rt[k] = Rt {}; if (k < tapeRubs) chafe[k] = Chafe {}; if (k < tapeHung) sway[k] = Sway {};
        if (t[k].kind == TT_MARBLE) { of[k].x = rt[k].homeX = t[k].x; of[k].y = rt[k].homeY = t[k].y; of[k].vx = t[k].vx; of[k].vy = t[k].vy; }
        if (t[k].kind == TT_ARM) of[k].a = 2.5f;
    }
    for (auto& q : knock) q = Knock {};
    flicked = 0; time = 0; thump = tick = ty = tv = cy = cv = hit = chip = 0; crumple.k = -1; still = fresh = false;
    for (float& m : melt) m = 0;
}

// a place for the tape to swing about: the quietest is given up
int TapeMotion::take(double at, float hz) {
    int best = 0; float least = 1e9f;
    for (int i = 0; i < tapeKnocks; ++i) {
        const float e = !knock[i].on ? -1.f : std::fabs(knock[i].d) + std::fabs(knock[i].v) * 0.02f + std::fabs(knock[i].a);
        if (e < least) { least = e; best = i; }
    }
    if (least > 0.004f) return -1; // (all still swing: this one is not felt)
    knock[best] = Knock {}; knock[best].at = at; knock[best].hz = hz; knock[best].on = true;
    return best;
}

// a marble put down somewhere else than it was
void TapeMotion::placed(int k, const TapeThing* t, const TapePath& p) {
    Of& m = of[k]; Rt& q = rt[k];
    const TapeThing& g = t[k];
    if (q.homeX == g.x && q.homeY == g.y) return;
    const bool known = q.homeX < 1e8f || (m.x == 0 && m.y == 0);
    q.homeX = g.x; q.homeY = g.y;
    if (known) { m.x = g.x; m.y = g.y; m.vx = g.vx; m.vy = g.vy; }
    q.clear = 0; q.knock = -1; q.side[0] = q.side[1] = 0;
    for (int i = 0; i < p.lines; ++i) { const auto& l = p.line[i]; if ((m.y - l.y0) * (l.x1 - l.x0) - (m.x - l.x0) * (l.y1 - l.y0) > 0) q.side[i >> 6] |= 1ull << (i & 63); }
}

void TapeMotion::roll(int k, const Step& s, const TapeThing* t, const TapePath& p, const TapeFloor& f) {
    Of& m = of[k]; Rt& q = rt[k];
    const TapeThing& g = t[k];
    const float dt = float(s.dt), R = g.r, heavy = 0.4f + 5 * g.press;
    placed(k, t, p);
    // the floor under it
    float ax = 0, ay = 0;
    if (f.tilt > 0) { const double a = TAU * leans; const float w = float(981 * 5 / 7. * s88m::sin(f.tilt * TAU / 360)); ax += w * float(s88m::cos(a)); ay += w * float(s88m::sin(a)); }
    if (f.dish > 0) { const float w = 9.f * f.dish; float dx = p.cx - m.x, dy = p.cy - m.y; const float d = s88m::hypot(dx, dy), most = d > 60 ? 60 / d : 1.f; ax += w * dx * most; ay += w * dy * most; }
    const float v0 = s88m::hypot(m.vx, m.vy), drag = 1.6f + 0.02f * v0;
    m.vx += ax * dt; m.vy += ay * dt;
    const float v1 = s88m::hypot(m.vx, m.vy);
    if (v1 > 0) { const float keep = std::max(0.f, v1 - drag * dt) / v1 * (v1 > 160 ? 160 / v1 : 1.f); m.vx *= keep; m.vy *= keep; }
    m.x += m.vx * dt; m.y += m.vy * dt;
    if (!(std::fabs(m.x) < 1e5f && std::fabs(m.y) < 1e5f)) { m = Of {}; m.x = g.x; m.y = g.y; }
    m.phase += v1 * dt / R;
    for (int o = 0; o < k; ++o) if (t[o].kind == TT_MARBLE) { // (two marbles)
        Of& e = of[o]; const float dx = m.x - e.x, dy = m.y - e.y, d = s88m::hypot(dx, dy), least = R + t[o].r;
        if (d >= least || d < 1e-6f) continue;
        const float nx = dx / d, ny = dy / d, in = (m.vx - e.vx) * nx + (m.vy - e.vy) * ny, wa = heavy, wb = 0.4f + 5 * t[o].press, half = (least - d) / 2;
        m.x += nx * half; m.y += ny * half; e.x -= nx * half; e.y -= ny * half; rt[o].clear = q.clear = 0;
        if (in < 0) { const float j = -1.92f * in / (1 / wa + 1 / wb); m.vx += j / wa * nx; m.vy += j / wa * ny; e.vx -= j / wb * nx; e.vy -= j / wb * ny; chip = std::max(chip, std::min(1.f, -in / 60)); }
    }
    if (q.clear > 0) { q.clear -= v1 * dt; if (q.clear > 0) return; }
    float room = 40;
    for (int i = 0; i < p.discs; ++i) {
        const auto& c = p.disc[i]; const float dx = m.x - c.x, dy = m.y - c.y, d = s88m::hypot(dx, dy), gap = d - R - c.r;
        room = std::min(room, gap);
        if (gap >= 0 || d < 1e-6f) continue;
        const float nx = dx / d, ny = dy / d, in = m.vx * nx + m.vy * ny; const int kind = c.thing >= 0 ? t[c.thing].kind : TT_IRON;
        m.x -= nx * gap; m.y -= ny * gap;
        if (in < 0) {
            const float e = -in > 3 ? spring(kind) : 0.f;
            m.vx -= (1 + e) * in * nx; m.vy -= (1 + e) * in * ny;
            if (c.thing >= 0 && t[c.thing].spin != 0) { const float w = t[c.thing].spin / 60 * float(TAU) * c.r, slip = (w - (m.vx * -ny + m.vy * nx)) * 0.25f; m.vx += slip * -ny; m.vy += slip * nx; } // (a log that turns sends it on)
            if (-in > 2) {
                chip = std::max(chip, std::min(1.f, -in / 70 * (0.3f + g.press)) * (kind == TT_FELT || kind == TT_HONEY ? 0.1f : 1.f));
                if (c.thing >= 0 && tapeWraps(kind)) { const int j = take(t[c.thing].at, 11); if (j >= 0) knock[j].v += in * 0.03f * heavy * (some(s.seed, uint32_t(m.count) + 7) < 0.5f ? 1.f : -1.f); }
                m.count += 1;
            }
        }
    }
    int touch = -1; float deepest = 0, where = 0, side = 1;
    for (int i = 0; i < p.lines; ++i) {
        const auto& l = p.line[i]; if (l.len < 1e-3f) continue;
        const float ux = (l.x1 - l.x0) / l.len, uy = (l.y1 - l.y0) / l.len, along = (m.x - l.x0) * ux + (m.y - l.y0) * uy, off = (m.y - l.y0) * ux - (m.x - l.x0) * uy;
        const uint64_t bit = 1ull << (i & 63); uint64_t& of_ = q.side[i >> 6];
        if (l.z0 + (l.z1 - l.z0) * std::clamp(along / l.len, 0.f, 1.f) > 2.7f + 2 * R) continue; // (over its head)
        const float past = std::max({ 0.f, -along, along - l.len }); // (beyond its ends there is a post, not the tape)
        room = std::min(room, s88m::hypot(past, std::max(0.f, std::fabs(off) - R)));
        if (past > 0 || std::fabs(off) >= R) { if (off > 0) of_ |= bit; else of_ &= ~bit; continue; }
        const float sd = of_ & bit ? 1.f : -1.f, deep = R - sd * off;
        if (deep > deepest) { deepest = deep; touch = i; where = along; side = sd; }
    }
    if (touch >= 0) {
        // the tape is a string held at both ends: pushed aside it pushes back, takes up a little more of itself, and is rubbed along
        const auto& l = p.line[touch]; const float ux = (l.x1 - l.x0) / l.len, uy = (l.y1 - l.y0) / l.len, nx = -uy * side, ny = ux * side;
        const float a = std::clamp(where, 3.f, 60.f), b = std::clamp(l.len - where, 3.f, 60.f), taut = 1 / a + 1 / b;
        const float in = m.vx * nx + m.vy * ny, push = std::max(0.f, 42000 / heavy * taut * deepest - 5 * in);
        m.vx += push * nx * dt; m.vy += push * ny * dt;
        const double at = l.at0 + (l.at1 - l.at0) * std::clamp(where / l.len, 0.f, 1.f);
        if (q.knock < 0) { q.knock = take(at, 8); q.held = 0; hit = std::max(hit, std::min(1.f, -in / 45 * (0.25f + 0.9f * g.press))); m.count += 1; }
        q.held += dt;
        if (q.knock >= 0) {
            Knock& c = knock[q.knock];
            c.at = at; c.a += (std::min(4.f, deepest * deepest / 2 * taut * (1 + 3 * g.press)) - c.a) * std::min(1.f, dt * 300);
            const float slide = way * (m.vx * ux + m.vy * uy), dv = slide - float(s.cm) - c.v, grip = std::min(push * heavy * 0.35f, 5000.f), give = std::clamp(dv * 60, -grip, grip);
            c.v += give * dt;
            const float back = way * std::clamp(-dv * 3, -push * 0.2f, push * 0.2f); m.vx += back * ux * dt; m.vy += back * uy * dt;
        }
        room = 0;
        if (deepest > 1.8f * R) { m.x += nx * (deepest - 1.8f * R); m.y += ny * (deepest - 1.8f * R); }
    } else if (q.knock >= 0) q.knock = -1;
    q.clear = room > 0.3f ? room * 0.9f : 0;
}

void TapeMotion::step(const Step& s, const TapeThing* t, const TapePath& p, const TapeFloor& f) {
    const float dt = float(s.dt), cm = float(s.cm);
    if (fresh) start(t);
    crumple.k = -1; hit = chip = 0;
    bool any = false;
    if (!s.rests) {
        time += s.dt;
        const double round = f.rocks > 0 ? (s.playing ? s.song / f.rocks : time / std::max(0.05, f.rocks * s.sixteenth)) : f.rock > 0 ? time / f.rock : 0.;
        leans = f.lean + round - std::floor(round);
        for (int i = int(std::min(flicked, double(s.flicks))); i < s.flicks && s.flick[i].lap <= s.laps; ++i) {
            const TapeFlick& q = s.flick[i];
            if (q.k >= 0 && q.k < tapeThings && t[q.k].kind == TT_MARBLE) { placed(q.k, t, p); of[q.k].vx = q.vx; of[q.k].vy = q.vy; }
            flicked = i + 1;
        }
        flicked = std::min(flicked, double(s.flicks));
    }
    float felt = 0; // (felt under the tape quiets it)
    for (int k = 0; k < tapeThings; ++k) if (t[k].kind == TT_FELT) felt = std::max(felt, t[k].press);
    float all = 0; // how fast the others carry the tape, for the arm
    for (const auto& q : knock) if (q.on) all += q.v;
    for (int k = 0; k < tapeThings; ++k) if (tapeMoves(t[k].kind) && !tapeTakes(t[k].kind)) all += of[k].v - of[k].b / 2;
    for (int k = 0; k < tapeThings; ++k) {
        const TapeThing& g = t[k];
        if (!tapeMoves(g.kind)) { if (of[k].d != 0 || of[k].a != 0 || of[k].v != 0) of[k] = Of {}; rt[k].homeX = 1e9f; continue; }
        any = true;
        Of& q = of[k];
        if (g.kind == TT_MARBLE) { if (!s.rests) roll(k, s, t, p, f); continue; }
        float hz = 7, ring = 5, force = 0, want = 0;
        const auto tap = [&] { // how long since its last stroke, in seconds; a new one counts
            if (s.rests) return 1e3f;
            if (g.every > 0 && s.playing) { const double n = std::fmod(std::floor(s.song / g.every + 1e-6), 4096); if (n != double(q.mode)) { q.mode = float(n); q.t = 0; q.count += 1; } }
            else { const double secs = std::max(0.08, g.every > 0 ? g.every * s.sixteenth : double(g.period)); q.phase += float(s.dt / secs); if (q.phase >= 1) { q.phase -= 1; q.t = 0; q.count += 1; } }
            q.t += dt;
            return q.count > 0 ? q.t : 1e3f;
        };
        switch (g.kind) {
        case TT_STONE: { // no stone is round: it takes up tape and gives it back as it turns
            // (the tape drags it round, slipping, so it wobbles with no motor on it)
            q.phase = float(q.phase + (s.rests ? 0 : (g.spin / 60 + 0.3 * way * cm / (TAU * std::max(1.f, g.r))) * s.dt)); q.phase -= std::floor(q.phase);
            const double a = TAU * (g.turn + q.phase);
            want = s.rests ? 0.f : 0.8f * g.rough * float(s88m::sin(a) + 0.35 * s88m::sin(2 * a + 1)); break; }
        case TT_CAM: { // a round wheel with a lump on it: up quickly, and down slowly
            const float turns = g.every > 0 ? 1 / std::max(0.05f, float(g.every * s.sixteenth)) : std::fabs(g.spin) / 60; // (a second)
            if (!s.rests) q.phase += turns * dt;
            if (g.every > 0 && s.playing && !s.rests) { // (in time: it strikes as the song gets there, and never drifts)
                const double n = std::floor(s.song / g.every + 1e-6); const float at = float(std::fmod(n, 4096)); q.phase = q.mode != at ? 1.f : std::clamp(float(s.song / g.every - n), 0.f, 0.9999f); q.mode = at;
            }
            if (q.phase >= 1) { q.phase -= 1; q.count += 1; hit = std::max(hit, 0.25f + 0.75f * g.press); }
            const float rise = std::min(0.4f, 0.07f * turns), x = q.phase;
            want = q.count < 1 || s.rests ? 0.f : 2.6f * g.press * (x < rise ? ease(x / rise) : 1 - ease((x - rise) / 0.5f)); break; }
        case TT_HAMMER: { // a tap holds the tape for a moment
            const float x = tap(); hz = 9;
            if (x <= dt * 1.5f) hit = std::max(hit, 0.3f + 0.7f * g.press);
            if (x < 0.035f) force = (-(0.35f + 0.6f * g.press) * cm - q.v) * 220; break; }
        case TT_PINCH: { // jaws that shut: the tape piles up before them, and is creased as they let it go
            const float x = tap(), shut = 0.12f + 0.45f * g.press; hz = 2.2f; ring = 4;
            if (x < shut) force = (-0.985f * cm - q.v) * 120;
            else if (x - dt < shut && q.d < -0.3f) { crumple.k = k; crumple.cm = -q.d; crumple.press = g.press; crumple.seed = mix(s.seed + uint32_t(k) * 977 + uint32_t(q.count)); hit = std::max(hit, 0.4f); }
            break; }
        case TT_ROLLER: case TT_HONEY: { // it takes hold, is pulled further and further from where it would be, and lets go
            const bool thick = g.kind == TT_HONEY;
            hz = thick ? 1.7f : 6; ring = thick ? 3 : 6; if (s.rests) break;
            q.t += dt;
            const float far = (thick ? 1.2f + 6 * g.press : 0.25f + 1.6f * g.press) / std::sqrt(p.pull) * // (a tight tape is soon pulled off it)
                 (0.6f + 0.8f * some(s.seed + uint32_t(k), uint32_t(q.count)));
            if (q.mode < 0.5f) { if (q.t > (thick ? 0.7f : 0.22f) + 0.3f * some(s.seed + uint32_t(k) + 50, uint32_t(q.count)) && q.d > -0.12f && std::fabs(q.v) < 0.35f * cm) { q.mode = 1; q.t = 0; } }
            else {
                force = ((thick ? -(0.25f + 0.55f * g.press) : -0.9f) * cm - q.v) * (thick ? 9.f : 70.f);
                if (-q.d > far) { q.mode = 0; q.t = 0; q.count += 1; hit = std::max(hit, thick ? 0.08f : 0.2f + 0.3f * g.press); }
            }
            break; }
        case TT_WEIGHT: case TT_ARM: { // a roller on a spring, or a weight in the tape: what the others do to the tape it takes up, and goes on nodding
            const float w = float(TAU) * (g.kind == TT_WEIGHT ? 1.5f - 0.9f * g.press : 0.7f + 2.6f * (1 - g.press)), x = float(p.length) > 0 ? float(s.laps - std::floor(s.laps)) : 0;
            if (s.rests) { want = 0; break; }
            if (x < q.t) q.b += 0.5f * w; // (the splice goes over it, once a lap)
            q.t = x;
            q.b += (-w * w * q.a - 0.09f * w * q.b - 1.1f * w * all) * dt; q.b = std::clamp(q.b, -40.f, 40.f); q.a += q.b * dt;
            if (std::fabs(q.a) > 6) { q.a = std::clamp(q.a, -6.f, 6.f); q.b *= -0.4f; }
            continue; }
        default: break;
        }
        if (g.kind == TT_STONE || g.kind == TT_CAM || tapeTakes(g.kind)) { const float was = q.a; q.a += (want - q.a) * std::min(1.f, dt * 90); q.b = (q.a - was) / dt; continue; }
        const float w = float(TAU) * hz, slack = q.d < -0.35f ? 0.6f : 1.f; // (slack does not push: only the tape ahead still pulls)
        if (force == 0) force = -w * w * slack * q.d - (ring + 14 * felt) * q.v;
        q.v = std::clamp(q.v + force * dt, -1.02f * cm, 1.4f * cm); q.d = std::clamp(q.d + q.v * dt, -20.f, 20.f);
    }
    for (auto& q : knock) if (q.on) {
        any = true;
        bool held = false; for (const auto& r : rt) held |= !s.rests && r.knock >= 0 && &knock[r.knock] == &q;
        const float w = float(TAU) * q.hz;
        if (!held) q.a -= q.a * std::min(1.f, dt * 45);
        q.v += (-w * w * q.d - (6 + 16 * felt) * q.v) * dt; q.v = std::clamp(q.v, -0.95f * cm, 1.2f * cm); q.d += q.v * dt;
        if (!held && std::fabs(q.d) < 2e-5f && std::fabs(q.v) < 2e-3f && std::fabs(q.a) < 2e-5f) q.on = false;
    }
    // tape against tape: each stretch is dragged back by the other. Pressed hard they stick, are drawn on, and let go
    for (int i = 0; i < tapeRubs; ++i) {
        Chafe& q = chafe[i];
        if (i >= p.rubs || dt > 0.0005f) { q = Chafe {}; continue; }
        const TapePath::Rub& r = p.rub[i];
        any = true; q.t += dt;
        const float hard = s.rests || r.dir > 0 ? 0.f : std::clamp((r.press * std::sqrt(p.pull) - 0.12f) * 1.4f, 0.f, 1.f), w = float(TAU) * 13;
        const float far = (0.02f + 0.15f * hard) * (0.6f + 0.8f * some(s.seed + 901 + uint32_t(i), uint32_t(q.count)));
        float force = -w * w * (q.d + 0.02f * r.press * float(!s.rests)) - 26 * q.v;
        if (!q.held) { if (hard > 0 && q.t > 0.018f + 0.05f * (1 - hard) && std::fabs(q.v) < 0.3f * cm) { q.held = true; q.t = 0; } }
        else { force = (-0.8f * hard * cm - q.v) * 110; if (-q.d > far || hard <= 0) { q.held = false; q.t = 0; q.count += 1; chip = std::max(chip, 0.10f * hard); } }
        q.v = std::clamp(q.v + force * dt, -0.95f * cm, 1.2f * cm); q.d = std::clamp(q.d + q.v * dt, -3.f, 3.f);
    }
    // a free length sways in the air of the room, and when the tape is knocked: a string so long and so tight
    for (int i = 0; i < tapeHung; ++i) {
        Sway& q = sway[i];
        if (i >= p.hungs || dt > 0.0005f) { q = Sway {}; continue; }
        // the wind on its broad side, as tall as it is drawn: half the air's weight, by its speed twice, over how tight it is
        const float across = s.rests ? 0.f : s.wind[0] * p.hung[i].nx + s.wind[1] * p.hung[i].ny, pushed = std::clamp(1.4e-8f / p.pull * across * std::fabs(across) * p.hung[i].len * p.hung[i].len, -4.f, 4.f);
        if (p.hung[i].low && pushed == 0 && s.knock <= 0 && std::fabs(q.d) < 1e-4f && std::fabs(q.v) < 1e-3f) { q = Sway {}; continue; }
        any = true;
        const float l = p.hung[i].len, hz = std::min(9.f, 2590 * std::sqrt(p.pull) / (2 * std::max(20.f, l))), w = float(TAU) * hz; // sqrt(T / density): 2590 cm a second at thirty grams
        const float air = pushed + (s.rests || p.hung[i].low ? 0.f : 1.1f * std::sqrt(std::min(4.f, l / 200) / p.pull) * breeze(s.seed + 401 + uint32_t(i), float(time * 0.9 - std::floor(time * 0.9 / 4096) * 4096)));
        q.v += (-w * w * (q.d - air) - 0.10f * w * q.v) * dt + (s.knock * 60 + (p.hung[i].low ? 0.f : hit * 9 + chip * 3)) / p.pull * (i & 1 ? -1 : 1); q.v = std::clamp(q.v, -120.f, 120.f); q.d = std::clamp(q.d + q.v * dt, -5.f, 5.f);
    }
    // what is heard of a blow itself: the tape and the table, struck
    if (dt > 0.0005f) { ty = tv = cy = cv = thump = tick = 0; still = !any; return; } // (laps gone by unheard)
    tv += hit * 2600; cv += chip * 5200;
    { const float w = float(TAU) * 74; tv += (-w * w * ty - 42 * tv) * dt; ty += tv * dt; thump = ty * 0.03f; }
    { const float w = float(TAU) * 330; cv += (-w * w * cy - 260 * cv) * dt; cy += cv * dt; tick = cy * 0.03f; }
    still = !any && std::fabs(ty) < 1e-5f && std::fabs(tv) < 1e-3f && std::fabs(cy) < 1e-5f;
}

double TapeMotion::shift(double at, const TapeThing* t, const TapePath& p, float* slack) const {
    if (slack) *slack = 0;
    if (still || !(p.length > 1)) return 0;
    const double reach = std::min(reachMost, 0.45 * double(p.length));
    double sum = 0;
    const auto add = [&](double from, float d, float a) {
        const double off = way * round1(at - from) * p.length, w = 1 - std::fabs(off) / reach;
        if (w <= 0) return;
        const double x = w * (double(d) + (off < 0 ? 0.5 : -0.5) * a * std::min(1., std::fabs(off) / 2)); // (no step where a head stands right on it)
        sum += x;
        if (slack && off < 0 && d < 0) *slack += float(-d * w);
    };
    for (int k = 0; k < tapeThings; ++k) if (tapeMoves(t[k].kind) && t[k].kind != TT_MARBLE) add(t[k].at, of[k].d, of[k].a);
    for (const auto& q : knock) if (q.on) add(q.at, q.d, q.a);
    for (int i = 0; i < p.rubs; ++i) { add(p.rub[i].at, chafe[i].d, 0); add(p.rub[i].on, chafe[i].d, 0); }
    for (int i = 0; i < p.hungs; ++i) { const float d = sway[i].d; add(p.hung[i].at, way * (2.47f * d * d + 5.33f * p.hung[i].sag * d) / p.hung[i].len, 0); } // (what the bow of it takes of the tape)
    return way * std::clamp(sum, -24., 24.);
}

} // namespace s88
