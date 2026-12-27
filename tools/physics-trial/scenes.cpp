// The same scenes for every engine on trial (docs/PHYSICS.md), one line of JSON for each. Run one engine's build: scenes [how many steps a second]
#include "trial.h"
#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <new>
#include <vector>

// ---- what the engine asks for
static size_t live = 0, peak = 0; static long asked = 0;
extern "C" void* trial_alloc(size_t n, size_t a) { a = std::max<size_t>(a, 16); char* p = (char*)malloc(n + a + 16); char* q = (char*)(((uintptr_t)p + 16 + a - 1) & ~uintptr_t(a - 1)); ((void**)q)[-1] = p; ((size_t*)q)[-2] = n; live += n; peak = std::max(peak, live); ++asked; return q; }
extern "C" void trial_free(void* q) { if (!q) return; live -= ((size_t*)q)[-2]; free(((void**)q)[-1]); }
void* operator new(size_t n) { return trial_alloc(n, 16); }
void* operator new(size_t n, std::align_val_t a) { return trial_alloc(n, size_t(a)); }
void operator delete(void* p) noexcept { trial_free(p); }
void operator delete(void* p, size_t) noexcept { trial_free(p); }
void operator delete(void* p, std::align_val_t) noexcept { trial_free(p); }
void operator delete(void* p, size_t, std::align_val_t) noexcept { trial_free(p); }

static float HZ = 500;
static const float I[4] = { 0, 0, 0, 1 }, O[3] = { 0, 0, 0 };
static const Stuff WOOD { 0.6f, 0.4f, 0.4f, 0 }, STEEL { 7.8f, 0.3f, 0.5f, 0 }, GLASS { 2.5f, 0.2f, 0.75f, 0 }, HICKORY { 0.8f, 0.4f, 0.55f, 0 }, FLOOR { 1, 0.5f, 0.4f, 0 };
struct Three { float v[3]; operator const float*() const { return v; } };
static Three p3(float x, float y, float z) { return { { x, y, z } }; }
struct Four { float v[4]; operator const float*() const { return v; } };
static Four turn(int axis, float a) { Four q { { 0, 0, 0, std::cos(a / 2) } }; q.v[axis] = std::sin(a / 2); return q; }
static int slab() { int f = ph_body(STILL, p3(0, 0, -5), I); ph_box(f, p3(400, 400, 5), O, I, FLOOR); ph_ready(f); return f; }

struct Run {
    std::vector<int> free; Touch t[1024]; int n = 0, steps = 0, inStep = 0, maxTouch = 0; double us = 0, worst = 0; uint64_t hash = 1469598103934665603ull; float deep = 0;
    long before = 0; size_t at0 = 0;
    void hashes(const void* p, size_t k) { for (size_t i = 0; i < k; ++i) hash = (hash ^ ((const uint8_t*)p)[i]) * 1099511628211ull; }
    void open() { live = peak = 0; ph_open(); }
    void step() {
        const long a = asked; const auto x = std::chrono::steady_clock::now(); ph_step(1 / HZ); const double d = std::chrono::duration<double, std::micro>(std::chrono::steady_clock::now() - x).count();
        us += d; worst = std::max(worst, d); if (asked != a && steps > 50) ++inStep; ++steps; n = ph_touches(t, 1024); maxTouch = std::max(maxTouch, n);
        for (int b : free) { float s[7]; ph_at(b, s); hashes(s, sizeof s); }
    }
    void say(const char* scene, const char* more) { printf("{\"engine\":\"%s\",\"scene\":\"%s\",\"us\":%.2f,\"worst\":%.0f,\"asks\":%d,\"kb\":%zu,\"touches\":%d,\"hash\":\"%016llx\",%s}\n", ph_name(), scene, us / steps, worst, inStep, peak / 1024, maxTouch, (unsigned long long)hash, more); fflush(stdout); ph_close(); }
};

// a grand's lid, 37 kg on two hinges, falls on its prop from 60 degrees; the prop holds it at about 38
static void lid() {
    Run r; r.open(); const int frame = ph_body(STILL, O, I); ph_box(frame, p3(2, 100, 2), p3(-4, 0, 96), I, WOOD);
    const float a = 38 * 0.0174533f; ph_ready(frame);
    const int prop = ph_body(STILL, O, I); ph_pill(prop, p3(75 * std::cos(a) + 1.5f, 0, 60), p3(75 * std::cos(a) + 1.5f, 0, 100 + 75 * std::sin(a) - 3), 1.2f, WOOD); ph_ready(prop);
    const float at = -60 * 0.0174533f; const int l = ph_body(FREE, p3(0, 0, 100), turn(1, at)); ph_box(l, p3(70, 100, 1.1f), p3(70, 0, 0), I, WOOD); ph_ready(l);
    const int h1 = ph_hinge(frame, l, p3(0, -60, 100), p3(0, 1, 0), 1, -1, 0, 0), h2 = ph_hinge(frame, l, p3(0, 60, 100), p3(0, 1, 0), 1, -1, 0, 0); r.free = { l };
    float hit = 0, sum = 0, first = 0, f = 0, t = 0, w[6]; int blows = 0, gap = 99;
    for (int i = 0; i < int(2 * HZ); ++i) { ph_speed(l, w); const float was = w[4]; r.step(); float now = 0; for (int k = 0; k < r.n; ++k) now += r.t[k].impulse; if (now > 0 && !hit) { hit = was; first = i / HZ; } if (r.n) { if (gap > 3 && std::fabs(was) > 0.02f) ++blows; gap = 0; if (first && i / HZ < first + 0.05f) sum += now; } else ++gap; }
    ph_speed(l, w); float at7[7]; ph_at(l, at7); int says = ph_load(h1, &f, &t); float g = 0; ph_load(h2, &g, &t); for (int k = 0; k < r.n; ++k) sum += 0; float rest = 0; for (int k = 0; k < r.n; ++k) rest += r.t[k].impulse * HZ * 1e-5f;
    // (what a rod of this length must do: w^2 = 3 g / L (sin a0 - sin a))
    const float want = std::sqrt(3 * 981 / 140.f * (std::sin(1.0471976f) - std::sin(a)));
    char m[300]; snprintf(m, 300, "\"hits_at\":%.4f,\"rad_s\":%.3f,\"want\":%.3f,\"blows\":%d,\"rests_deg\":%.2f,\"still\":%.4f,\"hinges_N\":%.0f,\"prop_N\":%.0f,\"load\":%d,\"drift_cm\":%.4f", first, hit, want, blows, 2 * std::asin(at7[4]) * -57.29578f, std::fabs(w[4]), (f + g) * 1e-5f, rest, says, std::hypot(at7[0], at7[2] - 100)); r.say("lid", m);
}

// a roller chain (1.27 cm pitch, 52 links of 3 g) over two toothed wheels; the first is turned twice a second, the second has a crank that works a beater
static int sprocket(int kind, float x, float z, int teeth, float R) {
    const int b = ph_body(kind, p3(x, 0, z), I); const float a = 6.2831853f / teeth; Stuff s = STEEL; s.bounce = 0;
    const int sides = 16; std::vector<float> c; for (int i = 0; i < sides; ++i) for (int y = -1; y <= 1; y += 2) { c.push_back((R - 0.42f) * std::cos(6.2831853f * i / sides)); c.push_back(y * 0.3f); c.push_back((R - 0.42f) * std::sin(6.2831853f * i / sides)); }
    ph_hull(b, c.data(), sides * 2, s);
    for (int i = 0; i < teeth; ++i) { const float m = (i + 0.5f) * a; std::vector<float> p; const float in = R - 0.7f, out = R + 0.42f; for (int y = -1; y <= 1; y += 2) for (int k = 0; k < 4; ++k) { const float rr = k < 2 ? in : out, w = (k < 2 ? 0.34f : 0.08f) * (k & 1 ? 1 : -1); p.push_back(rr * std::cos(m) - w * std::sin(m)); p.push_back(y * 0.3f); p.push_back(rr * std::sin(m) + w * std::cos(m)); } ph_hull(b, p.data(), 8, s); }
    ph_ready(b); return b;
}
static void chain() {
    Run r; r.open(); const int T = 16; const float P = 1.27f, R = P / (2 * std::sin(3.14159265f / T)), apart = 18 * P; const int N = T + 36;
    const int frame = ph_body(STILL, O, I); ph_box(frame, p3(3, 12, 3), p3(-12, 0, -30), I, WOOD); ph_ready(frame);
    const int one = sprocket(FREE, 0, 0, T, R), two = sprocket(FREE, apart, 0, T, R);
    ph_hinge(frame, one, O, p3(0, 1, 0), 1, -1, 12.566f, 3e7f); ph_hinge(frame, two, p3(apart, 0, 0), p3(0, 1, 0), 1, -1, 0, 0);
    // the rollers' places: round the left wheel, along, round the right one, back
    std::vector<Three> at; const float a = 6.2831853f / T; const float seat = 0; for (int i = 0; i <= T / 2; ++i) at.push_back(p3(R * std::cos(1.5707963f + seat + i * a), 0, R * std::sin(1.5707963f + seat + i * a)));
    for (int i = 1; i < 18; ++i) at.push_back(p3(i * P, 0, -R)); for (int i = 0; i <= T / 2; ++i) at.push_back(p3(apart + R * std::cos(-1.5707963f + i * a), 0, R * std::sin(-1.5707963f + i * a))); for (int i = 17; i > 0; --i) at.push_back(p3(i * P, 0, R));
    std::vector<int> link; const int M = int(at.size()); Stuff s = STEEL; s.bounce = 0; s.friction = 0.1f; s.density = 3 / (3.14159f * 0.38f * 0.38f * (0.9f + 4 * 0.38f / 3)); (void)N;
    for (int i = 0; i < M; ++i) { const int b = ph_body(FREE, at[i], I); ph_pill(b, p3(0, -0.45f, 0), p3(0, 0.45f, 0), 0.38f, s); ph_ready(b); link.push_back(b); }
    std::vector<int> pins; for (int i = 0; i < M; ++i) pins.push_back(ph_hinge(link[i], link[(i + 1) % M], at[(i + 1) % M], p3(0, 1, 0), 1, -1, 0, 0));
    // the crank and the beater: a rod from the wheel to a rocker, whose head strikes a pad once a turn
    const float cx = apart, cz = 2.5f; const int rod = ph_body(FREE, p3(cx + 10, -2, cz), I); ph_pill(rod, p3(-10, 0, 0), p3(10, 0, 0), 0.3f, STEEL); ph_ready(rod); ph_hinge(two, rod, p3(cx, -2, cz), p3(0, 1, 0), 1, -1, 0, 0);
    const int rock = ph_body(FREE, p3(cx + 20, -3, 10), I); ph_pill(rock, p3(0, 0, -7.5f), p3(0, 0, 12), 0.5f, STEEL); ph_ball(rock, 2.2f, p3(0, 0, 13), WOOD); ph_ready(rock); ph_hinge(frame, rock, p3(cx + 20, -3, 10), p3(0, 1, 0), 1, -1, 0, 0); ph_hinge(rod, rock, p3(cx + 20, -2, cz), p3(0, 1, 0), 1, -1, 0, 0);
    const int pad = ph_body(STILL, p3(cx + 20 + 6.48f + 2, -3, 23), I); Stuff soft = WOOD; soft.bounce = 0.2f; ph_box(pad, p3(2, 8, 8), O, I, soft); ph_ready(pad);
    r.free = link; r.free.push_back(two); r.free.push_back(rock); r.free.push_back(rod);
    float turned[2] = {}; int beats = 0, gap = 999; float off = 0, tight = 0, f, t; float far = 0; const int all = int(6 * HZ);
    for (int i = 0; i < all; ++i) { r.step(); float w[6]; ph_speed(one, w); turned[0] += w[4] / HZ; ph_speed(two, w); turned[1] += w[4] / HZ; bool hit = false; for (int k = 0; k < r.n; ++k) if ((r.t[k].a == pad || r.t[k].b == pad)) hit = true; if (hit) { if (gap > int(HZ * 0.1f)) ++beats; gap = 0; } else ++gap;
        for (int b : link) { float s7[7]; ph_at(b, s7); const float x = s7[0] < 0 ? 0 : s7[0] > apart ? apart : s7[0]; const float d = std::hypot(s7[0] - x, s7[2]); off = std::max(off, std::fabs(s7[1])); far = std::max(far, d - R); } for (int j : pins) if (ph_load(j, &f, &t)) tight = std::max(tight, f); }
    char m[300]; snprintf(m, 300, "\"links\":%d,\"turns_one\":%.3f,\"turns_two\":%.3f,\"beats\":%d,\"sideways_cm\":%.3f,\"bulge_cm\":%.2f,\"tightest_N\":%.1f", M, turned[0] / 6.2831853f, turned[1] / 6.2831853f, beats, off, far, tight * 1e-5f); r.say("chain", m);
}

// sixty marbles of 5 g on a snare drum of 14 inches with a rim
static void marbles() {
    Run r; r.open(); slab(); const int d = ph_body(STILL, p3(0, 0, 20), I); Stuff skin = FLOOR; skin.bounce = 0.6f; ph_box(d, p3(18, 18, 7), p3(0, 0, -7), I, skin);
    for (int i = 0; i < 16; ++i) { const float a = 6.2831853f * i / 16; ph_box(d, p3(0.3f, 3.7f, 1.2f), p3(18 * std::cos(a), 18 * std::sin(a), 0), turn(2, a), STEEL); } ph_ready(d);
    for (int i = 0; i < 60; ++i) { const int b = ph_body(FREE, p3(((i * 7) % 11 - 5) * 2.1f, ((i * 5) % 9 - 4) * 2.3f, 35 + 0.9f * i), I); ph_ball(b, 0.8f, O, GLASS); ph_ready(b); r.free.push_back(b); }
    long news = 0; int in = 0, quiet = -1; for (int i = 0; i < int(5 * HZ); ++i) { r.step(); for (int k = 0; k < r.n; ++k) news += r.t[k].speed > 5; if (quiet < 0 && i > HZ && !ph_awake()) quiet = i; } for (int b : r.free) { float s[7]; ph_at(b, s); in += s[2] > 20 && s[2] < 40; }
    char m[200]; snprintf(m, 200, "\"blows\":%ld,\"stay\":%d,\"asleep_s\":%.2f,\"awake\":%d", news, in, quiet / HZ, ph_awake()); r.say("marbles", m);
}

// a drum stick (40 cm, 50 g) let fall on the floor, one end first, until it lies
static void stick() {
    Run r; r.open(); slab(); const int b = ph_body(FREE, p3(0, 0, 30), turn(1, 0.35f)); ph_pill(b, p3(-19.3f, 0, 0), p3(19.3f, 0, 0), 0.7f, HICKORY); ph_ready(b); r.free = { b };
    std::vector<float> when; int gap = 99, side = 0; float last = 0, first = 0, sum = 0; for (int i = 0; i < int(3 * HZ); ++i) { float w[6]; ph_speed(b, w); r.step(); float most = 0, x = 0; for (int k = 0; k < r.n; ++k) if (r.t[k].speed > 3 || r.t[k].impulse > 50) { most = std::max(most, std::max(r.t[k].impulse, 0.01f)); x = r.t[k].at[0]; } const int now = x < 0 ? -1 : 1; if (most > 0) { if (gap > 1 || now != side) { when.push_back(i / HZ); if (when.size() == 1) { first = std::fabs(w[2]); } last = i / HZ; } side = now; gap = 0; if (when.size() == 1) sum += most; } else ++gap; }
    float s[7], w[6]; ph_at(b, s); ph_speed(b, w); char m[300]; int k = snprintf(m, 300, "\"hits\":%zu,\"last_s\":%.3f,\"falls_at\":%.1f,\"first_impulse\":%.0f,\"rests_z\":%.3f,\"awake\":%d,\"times\":[", when.size(), last, first, sum, s[2], ph_awake()); for (size_t i = 0; i < when.size() && i < 12; ++i) k += snprintf(m + k, 300 - k, "%s%.3f", i ? "," : "", when[i]); snprintf(m + k, 300 - k, "]"); r.say("stick", m);
}

// a hammer of 700 g at 12 m/s into forty boards that hold together with so much and no more
static void boards() {
    Run r; r.open(); slab(); std::vector<int> b; std::vector<int> j; const float strong = 60e5f, stiff = 100e5f; // 60 N, 1 N m
    for (int k = 0; k < 40; ++k) { const int row = k / 4, i = k % 4; const int x = ph_body(FREE, p3(0, (i - 1.5f) * 15.05f, 2.5f + row * 5.02f), I); ph_box(x, p3(0.9f, 7.5f, 2.5f), O, I, WOOD); ph_ready(x); b.push_back(x); }
    for (int k = 0; k < 40; ++k) { const int row = k / 4, i = k % 4; if (i < 3) j.push_back(ph_weld(b[k], b[k + 1], p3(0, (i - 1) * 15.05f, 2.5f + row * 5.02f))); if (row < 9) j.push_back(ph_weld(b[k], b[k + 4], p3(0, (i - 1.5f) * 15.05f, 5.01f + row * 5.02f))); }
    Stuff fast = STEEL; fast.fast = 1; const int h = ph_body(FREE, p3(-60, 5, 30), I); ph_box(h, p3(5, 1.5f, 1.5f), O, I, fast); Stuff hw = HICKORY; ph_pill(h, p3(0, 0, -30), p3(0, 0, 0), 1.2f, hw); ph_ready(h); ph_push(h, p3(1200, 0, 60), p3(0, 14, 0)); r.free = b; r.free.push_back(h);
    int gone = 0; float most = 0; std::vector<bool> off(j.size()); float over = 0; int first = -1, settled = 0;
    for (int i = 0; i < int(4 * HZ); ++i) { r.step(); for (size_t k = 0; k < j.size(); ++k) if (!off[k]) { float f = 0, t = 0; ph_load(j[k], &f, &t); if (i > 10 && i < HZ / 25) settled = std::max(settled, int(f * 1e-5f)); most = std::max(most, f); if (i > 10 && (f > strong || t > stiff)) { ph_unjoin(j[k]); off[k] = true; ++gone; if (first < 0) first = i; } } for (int k = 0; k < r.n; ++k) over = std::max(over, r.t[k].impulse); }
    int down = 0; float far = 0; for (int x : b) { float s[7]; ph_at(x, s); down += s[2] < 8; far = std::max(far, std::hypot(s[0], s[1])); } char m[250]; snprintf(m, 250, "\"bonds\":%zu,\"broke\":%d,\"before_N\":%d,\"most_N\":%.0f,\"first_s\":%.3f,\"down\":%d,\"far_cm\":%.0f,\"awake\":%d", j.size(), gone, settled, most * 1e-5f, first / HZ, down, far, ph_awake()); r.say("boards", m);
}

// what is small and what is fast: a plectrum of 2 g let fall flat, a 9 kg axe at 12 m/s on a board of 2 mm, a marble at 20 m/s on the same
static void small() {
    Run r; r.open(); slab(); const int p = ph_body(FREE, p3(0, 0, 20), turn(0, 0.3f)); Stuff nylon { 2.0f, 0.3f, 0.5f, 0 }; ph_box(p, p3(1.6f, 1.6f, 0.1f), O, I, nylon); ph_ready(p);
    const int plate = ph_body(STILL, p3(100, 0, 50), I); ph_box(plate, p3(40, 40, 0.1f), O, I, STEEL); ph_ready(plate); Stuff f = STEEL; f.fast = 1; f.bounce = 0.1f;
    const int axe = ph_body(FREE, p3(100, 0, 80), I); ph_box(axe, p3(10, 1, 6.7f), O, I, f); ph_pill(axe, p3(0, 0, 0), p3(70, 0, 0), 1.6f, HICKORY); ph_ready(axe); ph_push(axe, p3(0, 0, -1200), O);
    f = GLASS; f.fast = 1; const int m1 = ph_body(FREE, p3(75, 20, 70), I); ph_ball(m1, 0.8f, O, f); ph_ready(m1); ph_push(m1, p3(0, 0, -2000), O); r.free = { p, axe, m1 };
    float low = 99, lowm = 99, hard = 0, mark = 0; for (int i = 0; i < int(1.5f * HZ); ++i) { r.step(); float s[7]; ph_at(axe, s); if (i < HZ * 0.15f) low = std::min(low, s[2]); ph_at(m1, s); if (i < HZ * 0.05f) lowm = std::min(lowm, s[2]); if (i < HZ * 0.1f) for (int k = 0; k < r.n; ++k) { if (r.t[k].a == axe || r.t[k].b == axe) hard += r.t[k].impulse; if (r.t[k].a == m1 || r.t[k].b == m1) mark += r.t[k].impulse; } }
    float s[7], w[6]; ph_at(p, s); ph_speed(p, w); char m[250]; snprintf(m, 250, "\"plectrum_z\":%.4f,\"plectrum_still\":%.4f,\"axe_low\":%.1f,\"axe_Ns\":%.1f,\"marble_low\":%.1f,\"marble_Ns\":%.3f,\"awake\":%d", s[2], std::hypot(std::hypot(w[0], w[1]), w[2]), low, hard * 1e-5f, lowm, mark * 1e-5f, ph_awake()); r.say("small", m);
}

int main(int n, char** a) { if (n > 1) HZ = float(atof(a[1])); const char* only = n > 2 ? a[2] : ""; struct { const char* id; void (*f)(); } all[] = { { "lid", lid }, { "chain", chain }, { "marbles", marbles }, { "stick", stick }, { "boards", boards }, { "small", small } }; for (auto& s : all) if (!*only || !strcmp(only, s.id)) s.f(); return 0; }
