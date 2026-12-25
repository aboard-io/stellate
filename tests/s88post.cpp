// THE POST OFFICE (docs/POST-OFFICE.md; src/stellate88/PostOffice.h):
// 1. The ordinary rules: a note comes back on the grid after its weight's holes, on its address's side, again and
//    sooner, stamped and duller.
// 2. Each of the six mistakes: its cause makes it, nothing else does, and it is heard. MISTAKES 0: none.
// 3. The same samples in blocks of any size and twice; bounded under noise; silence in, silence out in the end.
// 4. The hands' acts, and the status the page draws.
// 5. Through the engine: a note left next door is pressed on the track chosen, once, and never sent on again.
#include "../src/stellate88/PostOffice.h"
#include "../src/stellate88/Studio.h"
#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <functional>
#include <string>
#include <vector>

using namespace s88;
using namespace post;
namespace {
constexpr double SR = 48000, PI = 3.14159265358979323846;
constexpr double S16 = 6000; // (a sixteenth at 120)
int failed = 0;
void check(bool ok, const std::string& what) { std::printf("%s %s\n", ok ? "  ok  " : "  FAIL", what.c_str()); if (!ok) ++failed; }
std::string f2(double x) { char b[32]; std::snprintf(b, sizeof b, "%.2f", x); return b; }
double db(double x) { return 20 * std::log10(std::max(1e-9, x)); }

struct Note { double at; double hz = 440, amp = 0.4; double steps = 0.8; int note = -1; };
struct Rig {
    PostOffice office;
    float p[KNOBS] = { 1, 100, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1 }; // ROUND 1 BAR, by weight, once, no stamp, no wear, no mistakes
    std::vector<float> L, R;
    std::vector<PostedNote> next;
    std::vector<Note> song;
    double sr = SR, s16 = S16;
    int block = 128;
    long made = 0;
    explicit Rig(double rate = SR, double bpm = 120) : sr(rate), s16(rate * 15 / bpm) { office.prepare(sr); }
    float in(long i) const {
        double v = 0;
        for (const Note& n : song) {
            const double s = (double(i) - n.at * s16) / sr, len = n.steps * s16 / sr;
            if (s < 0 || s > len + 0.05) continue;
            const double e = std::min(1.0, s / 0.002) * (n.steps > 3 ? 1 : std::exp(-s * 6)) * (s > len ? std::max(0.0, 1 - (s - len) / 0.05) : 1);
            v += n.amp * e * std::sin(2 * PI * n.hz * s);
        }
        return float(v);
    }
    void run(double steps, const std::function<void(const Report&)>& each = nullptr, const std::function<float(long)>& other = nullptr) {
        const long end = made + std::lround(steps * s16);
        std::vector<float> xl(4096), xr(4096), yl(4096), yr(4096);
        while (made < end) {
            const int n = int(std::min<long>(std::min(block, 256), end - made));
            for (int i = 0; i < n; ++i) xl[size_t(i)] = xr[size_t(i)] = other ? other(made + i) : in(made + i);
            FxCtx c; PostedNotes out;
            c.pos16 = double(made) / s16; c.inc16 = 1 / s16; c.running = true; c.next = &out;
            for (const Note& q : song) if (q.at * s16 < double(made + n)) c.note = q.note;
            office.process(p, xl.data(), xr.data(), yl.data(), yr.data(), n, c);
            for (int k = 0; k < out.n; ++k) { out.at[k].in += double(made); next.push_back(out.at[k]); }
            L.insert(L.end(), yl.begin(), yl.begin() + n); R.insert(R.end(), yr.begin(), yr.begin() + n);
            made += n;
            if (each) each(*office.report());
        }
    }
    double rms(double a, double b, int side = 0) const { // sixteenths; side 0 both, 1 left, 2 right
        double q = 0; const long i0 = long(a * s16), i1 = std::min(long(b * s16), long(L.size()));
        for (long i = i0; i < i1; ++i) { const double l = L[size_t(i)], r = R[size_t(i)]; q += side == 1 ? l * l : side == 2 ? r * r : 0.5 * (l * l + r * r); }
        return std::sqrt(q / double(std::max(1L, i1 - i0)));
    }
    // where, in sixteenths, sound begins after a silence
    std::vector<double> starts(double floor = 0.02) const {
        std::vector<double> s; long quiet = 1 << 20;
        for (size_t i = 0; i < L.size(); ++i) { if (std::max(std::fabs(L[i]), std::fabs(R[i])) > floor) { if (quiet > 1500) s.push_back(double(i) / s16); quiet = 0; } else ++quiet; }
        return s;
    }
    double tops(double a, double b) const { // how much of it is above 3 kHz or so
        double lo = 0, hi = 0, z = 0;
        for (long i = long(a * s16); i < long(b * s16) && i < long(L.size()); ++i) { const double v = L[size_t(i)] + R[size_t(i)]; z += (v - z) * 0.33; hi += (v - z) * (v - z); lo += v * v; }
        return hi / std::max(1e-12, lo);
    }
};
std::string list(const std::vector<double>& v) { std::string s; for (double x : v) s += f2(x) + " "; return s; }
bool near(double a, double b, double by = 0.12) { return std::fabs(a - b) < by; }
bool is(const std::vector<double>& v, std::initializer_list<double> w) { if (v.size() != w.size()) return false; size_t i = 0; for (double x : w) if (!near(v[i++], x)) return false; return true; }
int doing(const Report& r) { return r.frith.what != NONE ? r.frith.what : r.len.what; }
std::vector<Note> riff(double steps, uint32_t seed = 9) { // a busy part: chords' worth of notes, some long
    std::vector<Note> s; uint32_t h = seed;
    for (double at = 0; at < steps;) {
        h = h * 1664525u + 1013904223u;
        const int n = 48 + int((h >> 8) % 24);
        const double len = (h >> 16) % 7 == 0 ? 5 : 0.7;
        s.push_back({ at, 440 * std::pow(2, (n - 69) / 12.0), 0.1 + 0.4 * double((h >> 20) % 8) / 8, len, n });
        at += len > 1 ? 6 : 1 + (h >> 25) % 2;
    }
    return s;
}
} // namespace

int main(int argc, char** argv) {
    if (argc > 1 && std::string(argv[1]) == "bench") { // nanoseconds a stereo sample: nothing in, one part, everything
        const float one[7] = { 1, 70, 50, 40, 40, 50, 0 }, all[7] = { 0, 100, 100, 100, 100, 100, 0 };
        for (int k = 0; k < 3; ++k) {
            PostOffice o; o.prepare(SR); float p[KNOBS]; for (int q = 0; q < KNOBS; ++q) p[q] = q < 7 ? (k == 2 ? all : one)[q] : 1;
            Rig in; if (k) in.song = riff(600, 3);
            std::vector<float> x(size_t(600 * S16)); for (size_t i = 0; k && i < x.size(); ++i) x[i] = in.in(long(i)) + (k == 2 ? in.in(long(i) - 3000) : 0);
            std::vector<float> l(256), r(256), a(256), b(256); double best = 1e9;
            for (int go = 0; go < 5; ++go) {
                const auto t0 = std::chrono::steady_clock::now();
                for (size_t i = 0; i + 256 <= x.size(); i += 256) { FxCtx c; c.pos16 = double(i) / S16; c.inc16 = 1 / S16; std::copy_n(&x[i], 256, l.begin()); r = l; o.process(p, l.data(), r.data(), a.data(), b.data(), 256, c); }
                best = std::min(best, std::chrono::duration<double, std::nano>(std::chrono::steady_clock::now() - t0).count() / double(x.size()));
            }
            const auto t0 = std::chrono::steady_clock::now(); o.reset();
            std::printf("%s %.1f ns, reset %.0f us\n", k == 0 ? "silent" : k == 1 ? "one part" : "all of it", best, std::chrono::duration<double, std::micro>(std::chrono::steady_clock::now() - t0).count());
        }
        return 0;
    }
    std::printf("the ordinary rules\n");
    {
        Rig r; r.song = { { 0.3, 440, 0.4 } }; r.run(24);
        check(is(r.starts(), { 8 }), "posted a third of a sixteenth late, delivered on the grid, four holes later (" + list(r.starts()) + ")");
        Rig w; // (two middling, one light, one heavy)
        w.song = { { 0, 440, 0.2 }, { 16, 440, 0.2 }, { 32, 440, 0.03 }, { 48, 440, 0.8 } }; w.run(80);
        check(is(w.starts(0.01), { 8, 24, 36, 60 }), "light: two holes; middling: four; heavy: six (" + list(w.starts(0.01)) + ")");
        Rig e; e.p[1] = 0; e.song = w.song; e.run(80);
        check(is(e.starts(0.01), { 4, 20, 36, 52 }), "SORTING 0: two holes each (" + list(e.starts(0.01)) + ")");
        Rig h; h.p[0] = 0; h.song = { { 0 } }; h.run(16);
        check(is(h.starts(), { 4 }), "ROUND 1/2 BAR: a hole is a sixteenth (" + list(h.starts()) + ")");
        Rig a; a.song = { { 0, 440, 0.3, 0.8, 69 }, { 16, 110, 0.3, 0.8, 45 }, { 32, 1760, 0.3, 0.8, 93 } }; a.run(48);
        check(a.rms(24, 25, 1) > 2 * a.rms(24, 25, 2) && a.rms(40, 41, 2) > 2 * a.rms(40, 41, 1), "low on the left, high on the right");
        Rig g; g.p[2] = 55; g.song = { { 0, 440, 0.5 } }; g.run(64);
        const auto s = g.starts(0.004);
        bool sooner = s.size() >= 4;
        for (size_t k = 2; k < s.size(); ++k) sooner = sooner && s[k] - s[k - 1] <= s[k - 1] - s[k - 2] + 0.1;
        check(sooner && near(s[0], 8) && s[3] - s[2] < 5, "posted again, lighter each time and sooner (" + list(s) + ")");
        check(g.rms(60, 64) < 1e-4, "and comes to an end");
        Rig st; st.p[2] = 55; st.p[3] = 100; st.song = g.song; st.run(32);
        check(near(st.rms(8, 9), g.rms(8, 9), 1e-6) && st.rms(s[1], s[1] + 0.3) > 1.15 * g.rms(s[1], s[1] + 0.3), "the second time out it is stamped, and not the first (" + f2(st.rms(s[1], s[1] + 0.3) / g.rms(s[1], s[1] + 0.3)) + ")");
        Rig b1; b1.p[2] = 80; b1.song = { { 0, 6000, 0.5 } }; b1.run(20);
        Rig b2; b2.p[2] = 80; b2.p[4] = 100; b2.song = b1.song; b2.run(20);
        check(db(b2.rms(14, 16) / b1.rms(14, 16)) < -4, "WEAR: handling takes the top off (" + f2(db(b2.rms(14, 16) / b1.rms(14, 16))) + " dB at 6 kHz)");
    }

    std::printf("what they do\n");
    {
        // SAW
        const std::vector<Note> pad = { { 0, 330, 0.3, 12 } };
        Rig a, b; b.p[5] = 100; a.song = b.song = pad; bool saw = false;
        a.run(32); b.run(32, [&](const Report& q) { saw = saw || q.frith.what == SAW; });
        check(saw && is(b.starts(), { 8, 10, 12, 14 }) && is(a.starts(), { 8 }), "SAW: a long note comes back as four, on eighths (" + list(b.starts()) + ")");
    }
    {
        // RETURN: the second is lighter, so it would land with the first
        const std::vector<Note> two = { { 0, 440, 0.4, 0.8, 60 }, { 4, 440, 0.13, 3.5, 60 } };
        Rig a, b; b.p[5] = 100; a.song = b.song = two; bool did = false, flag = false;
        a.run(24); b.run(24, [&](const Report& q) { did = did || q.frith.what == RETURN; for (int k = 0; k < q.n; ++k) flag = flag || (q.items[k].flags & 1); });
        const auto s = b.starts(0.004);
        check(did && flag && s.size() == 1 && s[0] < 7.7 && s[0] > 5.5 && b.rms(7, 7.95) > 3 * b.rms(6, 6.6) && a.rms(6, 7.9) < 1e-4,
              "RETURN: a note whose hole is taken swells backwards into the one that took it (from " + list(s) + ")");
    }
    {
        // NEXTDOOR: three for one moment, from three weights
        std::vector<Note> three = { { 0, 440, 0.3, 0.7, 60 }, { 4, 660, 0.9, 0.7, 67 }, { 8, 880, 0.3, 0.7, 72 }, { 12, 440, 0.02, 0.7, 60 } };
        Rig b; b.p[5] = 100; b.p[1] = 100; b.song = three; b.song[1].amp = 0.6; int most = 0, id = -1;
        b.run(40, [&](const Report& q) { if (q.len.what == NEXTDOOR) id = NEXTDOOR; for (int k = 0; k < q.n; ++k) { int c = 0; for (int j = 0; j < q.n; ++j) c += std::fabs(q.items[j].due - q.items[k].due) < 0.5; most = std::max(most, c); } });
        check(id != NEXTDOOR || most >= 3, "NEXTDOOR: only when three are due together (most " + std::to_string(most) + ")");
        // by hand: through the wall, on the wrong side; or the note itself, to the track chosen
        Rig c, d, e; c.song = d.song = e.song = { { 0, 1500, 0.4, 0.8, 90 } }; d.p[6] = 3;
        for (Rig* q : { &c, &d }) { q->run(2); q->office.act(DO, NEXTDOOR, 0); q->run(14); }
        e.run(16);
        check(c.rms(8, 9) > 1e-3 && (c.rms(8, 9, 1) > c.rms(8, 9, 2)) != (e.rms(8, 9, 1) > e.rms(8, 9, 2)) && db(c.rms(8, 9) / e.rms(8, 9)) < -6, "left next door: the other side, through the wall");
        check(d.rms(0, 16) < 1e-6 && d.next.size() == 1 && d.next[0].to == 2 && d.next[0].note == 90 && near(d.next[0].in / S16, 8, 0.01) && d.next[0].vel > 20,
              "NEXT DOOR a track: its note goes there, on time, and is not heard here");
        check(e.next.empty(), "OFF: nothing leaves");
    }
    {
        // SNAIL
        std::vector<Note> s; for (int k = 0; k < 40; ++k) s.push_back({ k * 4.0, 5000, 0.3, 0.8, 60 });
        Rig a, b; a.p[4] = b.p[4] = 100; a.song = b.song = s; b.p[5] = 20; int ate = 0; float eaten = 0;
        a.run(170); b.run(170, [&](const Report& q) { ate = std::max(ate, q.ate); for (int k = 0; k < q.n; ++k) eaten = std::max(eaten, q.items[k].eaten); });
        check(ate > 4 && eaten > 0.2f && db(b.rms(16, 160) / a.rms(16, 160)) < -1, "SNAIL: it goes to what waits and eats the top (" + std::to_string(ate) + " letters, " + f2(db(b.rms(16, 160) / a.rms(16, 160))) + " dB at 5 kHz)");
        bool posted = false, back = false; double at = 0;
        Rig c; c.p[4] = 40; c.p[5] = 30; for (int k = 0; k < 900; ++k) c.song.push_back({ k * 2.0, 300 + 40.0 * (k % 5), 0.3, 0.8, 60 + k % 5 });
        c.run(1600, [&](const Report& q) { if (q.frith.what == SNAIL && !posted) { posted = true; at = q.now; } if (posted && q.snailOut && q.ate < 12) back = true; });
        check(posted && back && at > 200, "after 48 it is posted, minutes later, and a small one comes in (" + f2(at / 128) + " min)");
    }
    {
        // CLOSING
        Rig b; b.p[0] = 3; b.p[5] = 100; b.p[2] = 60; for (int k = 0; k < 5; ++k) b.song.push_back({ k * 3.0, 300.0 + 90 * k, 0.4, 0.2, 60 + k * 2 });
        bool did = false, shut = false;
        b.run(120, [&](const Report& q) { did = did || q.len.what == CLOSING; shut = q.shut; });
        std::vector<double> s; for (double x : b.starts()) if (x > 29) s.push_back(x);
        check(did && s.size() >= 3 && near(s[0], 32) && near(s[1], 33) && near(s[2], 34), "CLOSING: after a bar of nothing the wall is cleared, a sixteenth apart (" + list(s) + ")");
        check(shut && b.rms(100, 120) < 1e-6, "then the shutter, and silence");
        Rig w; bool open = false; w.run(40, [&](const Report& q) { open = !q.shut; });
        w.song = { { 41, 440, 0.4 } }; w.run(4); w.office.reset(); w.song.clear(); w.run(20, [&](const Report& q) { shut = q.shut; });
        check(open && shut, "open until there has been a note; and stopped in the middle, it still shuts");
    }
    {
        // LOST
        Rig a, b; for (int k = 0; k < 280; ++k) a.song.push_back({ k * 4.0, k == 5 ? 990.0 : 330.0, k == 5 ? 0.55 : 0.3, 0.8, k == 5 ? 83 : 64 });
        b.song = a.song; b.p[5] = 1; bool lost = false; double found = 0; int bar = 0;
        a.run(1110); b.run(1110, [&](const Report& q) { lost = lost || q.lost; if (q.frith.what == LOST && !(found > 0)) { found = q.now; bar = q.bar; } });
        const double due = std::ceil((found + 1) / 4) * 4;
        check(lost && found > 1000 && std::fmod(due, 16) < 0.01 && bar >= 1 && bar <= 3, "LOST: found 64 bars on, for the bar (at bar " + f2(due / 16 + 1) + ", posted in bar " + std::to_string(bar) + ")");
        check(db(b.rms(due + 0.1, due + 1) / std::max(1e-9, a.rms(due + 0.1, due + 1))) > 0.3, "and heard");
    }
    {
        Rig z; z.song = riff(600); z.p[2] = 60; bool any = false; int ate = 0;
        z.run(600, [&](const Report& q) { any = any || doing(q) != NONE || q.lost; ate += q.ate; });
        check(!any && ate == 0, "MISTAKES 0: none of it");
        Rig m; m.song = riff(1200); const float busy[7] = { 1, 70, 50, 40, 40, 50, 0 }; std::copy(busy, busy + 7, m.p);
        int n[MISTAKES] = {}, was[2] = { NONE, NONE }; double active = 0, all = 0;
        m.run(1200, [&](const Report& q) { const int now[2] = { q.frith.what, q.len.what }; for (int k = 0; k < 2; ++k) { if (now[k] != was[k] && now[k] != NONE) ++n[now[k]]; was[k] = now[k]; } ++all; active += now[0] != NONE; });
        check(n[SAW] > 3 && n[RETURN] > 3 && n[NEXTDOOR] >= 10 && n[NEXTDOOR] <= 24 && n[SNAIL] > 0 && n[LOST] > 0 && active / all < 0.7,
              "a busy part of 75 bars, MISTAKES 50: sawn " + std::to_string(n[SAW]) + ", returned " + std::to_string(n[RETURN]) + ", next door " + std::to_string(n[NEXTDOOR]) + ", snails " + std::to_string(n[SNAIL]) + ", found " + std::to_string(n[LOST]) + ", and she rests " + f2(1 - active / all));
    }

    {
        for (int off = 0; off < MISTAKES; ++off) {
            Rig m; m.song = riff(1200); const float busy[7] = { 1, 70, 50, 40, 40, 100, 0 }; std::copy(busy, busy + 7, m.p); m.p[SWITCHES + off] = 0;
            int n = 0, others = 0; m.run(1200, [&](const Report& q) { for (int id : { q.frith.what, q.len.what }) { n += id == off; others += id != off && id != NONE; } n += off == SNAIL ? q.ate : off == LOST ? q.lost : 0; });
            check(n == 0 && others > 0, std::string("its switch off: never ") + mistakeName(off) + ", and the others still");
        }
    }

    std::printf("safe\n");
    {
        const float q[7] = { 1, 70, 70, 60, 50, 100, 0 };
        std::vector<float> first; bool same = true;
        for (int b : { 128, 64, 256, 37, 128 }) {
            Rig r; r.block = b; std::copy(q, q + 7, r.p); r.song = riff(300); r.run(300);
            if (first.empty()) first = r.L; else for (size_t i = 0; i < first.size(); ++i) if (first[i] != r.L[i]) { std::printf("     block %d parts at %.3f\n", b, double(i) / S16); same = false; break; }
        }
        check(same, "sample for sample the same in blocks of 128, 64, 256 and 37, and twice");
        bool fine = true; float most = 0; uint32_t h = 5;
        for (float p : { 0.f, 100.f }) for (float o : { 0.f, 100.f }) {
            Rig r; const float c[7] = { p > 0 ? 3.f : 0.f, o, 100, p, o, 100, 0 }; std::copy(c, c + 7, r.p);
            r.run(200, nullptr, [&](long i) { h = h * 1664525u + 1013904223u; return i % 9000 < 30 ? 4.f : float(int32_t(h)) / 2147483648.f * (i % 7000 < 3000 ? 0.8f : 0.05f); });
            for (size_t i = 0; i < r.L.size(); ++i) { fine = fine && std::isfinite(r.L[i]) && std::isfinite(r.R[i]); most = std::max(most, std::max(std::fabs(r.L[i]), std::fabs(r.R[i]))); }
        }
        check(fine && most <= 2.6f, "finite and bounded under noise, at every corner (" + f2(double(most)) + ")");
        Rig r; const float c[7] = { 3, 100, 100, 100, 100, 50, 0 }; std::copy(c, c + 7, r.p); r.song = riff(60); r.run(1400);
        check(r.rms(1390, 1400) < 1e-7, "silence in, silence out in the end, at AGAIN 100");
        bool click = false; Rig k; std::copy(q, q + 7, k.p); k.p[3] = 0; k.song = riff(300); for (auto& n : k.song) n.hz = std::min(n.hz, 200.0); k.run(300);
        float worst = 0; for (size_t i = 1; i < k.L.size(); ++i) worst = std::max(worst, std::fabs(k.L[i] - k.L[i - 1]));
        click = worst > 0.12f; check(!click, "no clicks: low notes step by no more than " + f2(double(worst)));
        Rig j; j.song = riff(40); j.p[2] = 60; j.run(20); j.made += long(37.5 * S16); j.run(1); bool grid = true;
        j.run(20, [&](const Report& x) { for (int z = 0; z < x.n; ++z) grid = grid && std::fabs(x.items[z].due - std::round(x.items[z].due)) < 1e-6; });
        check(grid, "a jump in the song: the letters come too, back on the grid");
    }

    std::printf("by hand\n");
    {
        Rig r; r.run(3.2); r.office.act(BELL, 0, 0); r.run(24);
        const auto s = r.starts();
        check(s.size() >= 1 && near(s[0], 3.2) && r.rms(11, 11.4) > 1.5 * r.rms(10.4, 10.9), "the bell rings, and is posted (" + list(s) + ")");
        Rig p; p.song = { { 0, 440, 0.4, 0.8, 69 } }; p.run(1); p.office.act(PUT, 1 * 8 + 6, 0); p.run(16);
        check(is(p.starts(), { 8, 12 }), "a hole pressed: the last note is in it too (" + list(p.starts()) + ")");
        Rig e; e.run(1); e.office.act(PUT, 2 * 8 + 5, 0); e.run(15); const auto es = e.starts();
        check(e.rms(10, 10.4) > 1.5 * e.rms(9.4, 9.9), "with nothing posted yet, the bell goes in it (" + list(es) + ")");
        Rig m; m.song = p.song; m.run(1); m.office.act(MOVE, 0, 0); int8_t row = m.office.report()->items[0].row; const int from = row * 8 + 4;
        m.office.act(MOVE, from, 3 * 8 + 7); m.run(17); check(is(m.starts(), { 14 }) && m.rms(14, 15, 1) > 2 * m.rms(14, 15, 2), "a letter dragged to another hole comes then, from there (" + list(m.starts()) + ")");
        m.office.act(PUT_SNAIL, 1 * 8 + 2, 0); m.run(1); check(m.office.report()->snailRow == 1 && m.office.report()->snailCol == 2, "the snail is where it was put");
        Rig c; c.p[0] = 3; c.song = { { 0, 440, 0.4, 0.2 }, { 4, 440, 0.4, 0.2 }, { 8, 440, 0.4, 0.2 } }; c.run(12); c.office.act(DO, CLOSING, 0); c.run(20);
        check(is(c.starts(), { 16, 17, 18 }), "Len pressed: last collection (" + list(c.starts()) + ")");
        Rig b; b.song = p.song; b.run(1); b.office.act(DO, RETURN, 0); b.run(15); check(b.rms(7.2, 8) > 3 * b.rms(4, 6.5) && b.rms(8.1, 16) < 1e-4, "returned by hand, it ends when it was due");
    }

    std::printf("a second look\n");
    {
        Rig slow(SR, 20); slow.p[0] = 3; slow.p[1] = 0; slow.song = { { 0, 440, 0.4, 0.3 } }; slow.run(70);
        const auto s = slow.starts();
        check(s.size() == 1 && near(s[0], std::round(s[0]), 0.02), "20 bpm, ROUND 4 BARS: the note still comes back, on the grid (" + list(s) + ")");
        Rig w; w.song = { { 8, 440, 0.4 } }; w.run(16); w.made -= long(16 * S16); w.song.clear(); w.run(8);
        check(is(w.starts(), { 16 }), "due on the very sample a loop goes round: heard then, not a sixteenth late (" + list(w.starts()) + ")");
        Rig bad; bad.song = { { 4, 440, 0.4 } };
        bad.run(24, nullptr, [&](long i) { return i == 6000 ? std::nanf("") : i == 6100 ? INFINITY : bad.in(i); });
        bool fine = true; for (size_t i = 0; i < bad.L.size(); ++i) fine = fine && std::isfinite(bad.L[i]) && std::isfinite(bad.R[i]);
        check(fine && is(bad.starts(), { 12 }), "one NaN and one infinity come in: the next note is still posted (" + list(bad.starts()) + ")");
        std::string came; bool all = true;
        for (double rate : { 44100., 48000., 96000., 192000. }) { // (a click 21 microseconds long, whatever the rate)
            Rig c(rate); const int wide = int(std::lround(rate / 48000)); int most = 0;
            c.run(4, [&](const Report& q) { most = std::max(most, q.weighed); }, [&](long i) { return i >= 9000 && i < 9000 + wide ? 0.6f : 0.f; });
            all = all && most == 1; came += std::to_string(most) + " ";
        }
        check(all, "a click is noticed at any sample rate (" + came + ")");
    }

    std::printf("through the engine\n");
    {
        // two tracks with an office each. The second's attack is slow: it is noticed long after the note was pressed
        const auto two = [](double attack, bool second) {
            std::string s = "{\"v\":4,\"bpm\":120,\"tracks\":[";
            for (int k = 0; k < 2; ++k) {
                s += std::string(k ? "," : "") + "{\"name\":\"T\",\"mode\":0,\"level\":80,\"patch\":{\"name\":\"SINE\",\"algo\":11,\"filter\":0,\"ops\":[{\"type\":\"OSC\",\"wave\":0,\"level\":100,\"env\":{\"a\":" + std::to_string(k ? attack : 1) + ",\"d\":100,\"s\":60,\"r\":40}}]},";
                if (k == 0 || second) s += "\"inserts\":[{\"type\":\"POST OFFICE\",\"on\":1,\"mix\":100,\"p\":[1,70,0,40,40,0," + std::to_string(k == 0 ? 2 : 1) + "]}],";
                s += "\"patterns\":[]}";
            }
            return s + "]}";
        };
        struct Desk {
            Studio st; std::vector<NoteLogEntry> log; std::vector<float> l, r; int block; bool h = false; std::vector<float> heard; std::vector<MidiEvent> midi; long at = 0;
            Desk(const std::string& song, int b) : l(size_t(b)), r(size_t(b)), block(b) { st.prepare(SR, b); st.setSong(song); log.reserve(256); st.engine().noteLog = &log; go(8.192); }
            void go(double steps) {
                for (long n = long(steps * S16); n > 0; n -= block, at += block) {
                    std::vector<MidiEvent> now;
                    for (const auto& e : midi) if (e.offset >= at && e.offset < at + block) { now.push_back(e); now.back().offset -= int(at); }
                    std::fill(l.begin(), l.end(), 0.f); std::fill(r.begin(), r.end(), 0.f);
                    st.engine().process(l.data(), r.data(), nullptr, block, now.data(), int(now.size()));
                    heard.insert(heard.end(), l.begin(), l.end());
                }
            }
            void call(const char* c, const char* args) { st.call(c, Json::parse(args), h); }
            double last(double steps) const { double q = 0; const size_t n = size_t(steps * S16); for (size_t i = heard.size() - n; i < heard.size(); ++i) q += heard[i] * heard[i]; return std::sqrt(q / double(n)); }
            int on(int t) const { int n = 0; for (const auto& e : log) n += e.t == t; return n; }
        };
        {
            Desk d(two(4000, true), 256);
            d.call("liveNoteOn", "[0,64,100]"); d.go(1); d.call("postAct", "[0,0,\"DO\",\"NEXTDOOR\"]"); d.go(9); d.call("postAct", "[1,0,\"DO\",\"NEXTDOOR\"]"); d.call("liveNoteOff", "[0,64]"); d.go(60);
            check(d.on(0) == 1 && d.on(1) == 1, "two offices, each next door to the other, and a slow attack: the letter stays where it was left (" + std::to_string(d.on(0)) + ", " + std::to_string(d.on(1)) + ")");
        }
        {
            Desk d(two(1, false), 256);
            d.call("liveNoteOn", "[1,64,100]"); d.go(2); const double before = d.last(1);
            d.call("liveNoteOn", "[0,64,100]"); d.go(1); d.call("postAct", "[0,0,\"DO\",\"NEXTDOOR\"]"); d.call("liveNoteOff", "[0,64]"); d.go(30);
            check(d.on(1) == 2 && d.last(4) > 0.3 * before, "the same key left next door, and let go: the one a person holds sounds on (" + f2(d.last(4)) + " of " + f2(before) + ")");
            d.call("liveNoteOff", "[1,64]"); d.go(8); check(d.last(2) < 1e-4, "until it is let go");
        }
        {
            Desk d(two(1, false), 256);
            d.st.engine().testFill(1);
            d.call("liveNoteOn", "[0,64,100]"); d.go(1); d.call("postAct", "[0,0,\"DO\",\"NEXTDOOR\"]"); d.call("liveNoteOff", "[0,64]"); d.go(40);
            check(d.last(4) < 1e-4, "room for a key down and none for its key up: neither (" + f2(d.last(4)) + ")");
        }
        {
            std::string rows[3], times[3]; int q = 0;
            for (int block : { 64, 512, 4096 }) { // (two notes 80 ms apart, in one long block; a third later)
                Desk d(two(1, true), block); d.at = 0;
                d.midi = { { 8200, 0x90, 40, 100 }, { 12000, 0x80, 40, 64 }, { 12050, 0x90, 88, 100 }, { 15000, 0x80, 88, 64 } };
                d.go(4.1); const auto& r = d.st.engine().status().post[0];
                for (int k = 0; k < r.n; ++k) rows[q] += std::to_string(r.items[k].row) + "@" + f2(r.items[k].due) + " ";
                d.call("postAct", "[0,0,\"DO\",\"NEXTDOOR\"]"); d.go(20);
                size_t from = 0; while (from < d.heard.size() && std::fabs(d.heard[from]) < 1e-3f) ++from;
                times[q++] = std::to_string(d.on(1));
            }
            check(!rows[0].empty() && rows[0] == rows[1] && rows[1] == rows[2], "each attack has its own note, in blocks of 64, 512 and 4096 (" + rows[0] + "/ " + rows[1] + "/ " + rows[2] + ")");
        }
    }
    {
        auto song = [](int t, int back) {
            std::string s = "{\"v\":4,\"bpm\":120,\"tracks\":[";
            for (int k = 0; k < 2; ++k) {
                s += std::string(k ? "," : "") + "{\"name\":\"T" + std::to_string(k) + "\",\"mode\":0,\"level\":80,\"patch\":{\"name\":\"SINE\",\"algo\":11,\"filter\":0,\"ops\":[{\"type\":\"OSC\",\"wave\":0,\"level\":100,\"env\":{\"a\":1,\"d\":100,\"s\":50,\"r\":40}}]},\"inserts\":[{\"type\":\"POST OFFICE\",\"on\":1,\"mix\":100,\"p\":[1,70,0,40,40,0," + std::to_string(k == 0 ? t : back) + "]}],\"patterns\":[]}";
            }
            return s + "]}";
        };
        for (const bool to : { true, false }) {
            Studio st; bool h = false; st.prepare(SR, 512);
            const bool put = st.setSong(song(to ? 2 : 0, 1));
            std::vector<NoteLogEntry> log; log.reserve(256); st.engine().noteLog = &log;
            std::vector<float> l(512), r(512);
            const auto go = [&](double steps) { for (long n = long(steps * S16); n > 0; n -= 512) { std::fill(l.begin(), l.end(), 0.f); std::fill(r.begin(), r.end(), 0.f); st.engine().process(l.data(), r.data(), nullptr, 512); } };
            go(8);
            st.call("liveNoteOn", Json::parse("[0,64,100]"), h); go(1);
            st.call("postAct", Json::parse("[0,0,\"DO\",\"NEXTDOOR\"]"), h); st.call("postAct", Json::parse("[1,0,\"DO\",\"NEXTDOOR\"]"), h);
            st.call("liveNoteOff", Json::parse("[0,64]"), h); go(40);
            int here = 0, there = 0; for (const auto& e : log) { here += e.t == 0; there += e.t == 1; }
            const std::string js = st.statusJson(false);
            if (std::getenv("SHOW")) std::printf("%s\n", js.substr(js.find("\"post\""), 900).c_str());
            check(put && here == 1 && there == (to ? 1 : 0), std::string(to ? "NEXT DOOR: pressed once on the other track, and not sent back" : "OFF: nobody else's instrument is touched") + " (" + std::to_string(here) + ", " + std::to_string(there) + ")");
            check(js.find("\"post\":[{\"now\":") != std::string::npos && js.find("\"snail\":[") != std::string::npos, "the status has what the page draws");
        }
    }
    std::printf(failed ? "%d FAILED\n" : "all passed\n", failed);
    return failed ? 1 : 0;
}
