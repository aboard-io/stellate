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

// a chord with one loud pin and two quiet ones, then a quiet one alone; two blows of the hammer
static const char* PINS_ = "\"wheels\":[{\"teeth\":16,\"pins\":["
    "{\"turn\":0,\"tongue\":0,\"high\":0.34},{\"turn\":0,\"tongue\":4,\"high\":0.12},{\"turn\":0,\"tongue\":7,\"high\":0.12},"
    "{\"turn\":0.5,\"tongue\":9,\"high\":0.12},"
    "{\"turn\":0.25,\"drum\":1,\"high\":0.3},{\"turn\":0.8125,\"drum\":1,\"high\":0.3}]},"
    "{\"teeth\":15,\"pins\":[{\"turn\":0.2,\"tongue\":12,\"high\":0.2},{\"turn\":0.7,\"tongue\":14,\"high\":0.3}]}]";
static std::shared_ptr<const Spec> with(const std::string& more = "") { return read("{" + std::string(PINS_) + more + "}"); }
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
static std::string fullest(const std::string& more = "", const char* fly = "100", const std::function<double(int)>& high = [](int) { return 0.4; }) {
    std::string t = "{\"wheels\":[";
    for (int q = 0; q < 2; ++q) {
        t += std::string(q ? "," : "") + "{\"teeth\":5,\"pins\":[";
        for (int i = 0; i < PINS; ++i) t += std::string(i ? "," : "") + "{\"turn\":" + std::to_string(double(i) / PINS) + ",\"tongue\":" + std::to_string(i % 25) + ",\"high\":" + std::to_string(high(q * PINS + i)) + (i % 9 ? "" : ",\"drum\":1") + "}";
        t += "]}";
    }
    return t + "],\"drive\":{\"fly\":" + fly + "}" + more + "}";
}

// what a review found, each as a thing that must hold
static void reviewed() {
    // 1: the sound is made with no memory asked for: turning, sought, looped, a setting turned
    {
        const auto s = read(fullest(",\"comb\":{\"gap\":0}")), t = read(fullest(",\"comb\":{\"gap\":0,\"stiff\":5}"));
        Rig r(*s); r.crank(true);
        made = 0; counting = true;
        r.run(*s, 1); r.clk.pos16 = 800; r.run(*s, 0.3); r.run(*t, 0.3);
        counting = false;
        check(made == 0, "no memory is asked for on the audio thread", double(made));
    }
    // 2: the longest block there can be, at bar 1000 with 96 pins and the heaviest flywheel (the quickest of 25 tries: other work is running)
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
        check(seek < 4 * works, "a seek works out nine pieces in less than four times the time of one", seek / works); // (it was 9 times)
        check(level < plain + 0.35 * (works - plain), "a setting of the sound alone moves nothing in the works", level);
    }
    // 3: the engine's rate changes under it
    {
        const auto s = read("{\"low\":60}");
        const auto hz = [&](Rig& r) { r.clk.running = false; r.c.held = true; r.c.note = 60; StruckNotes n; n.add(0, 60, false); r.c.struck = &n; r.block(*s, 128); r.c.struck = nullptr; r.run(*s, 0.4); r.block(*s, 8192); return pitch(r.L.data(), 8192, r.sr); };
        Rig a(*s, 96000); const double right = hz(a);
        Rig b(*s, 44100); hz(b); b.sr = b.clk.sr = 96000; b.u.prepare(96000); const double now = hz(b);
        check(std::fabs(now / right - 1) < 0.002, "the same note after 44.1 becomes 96 kHz", now / right);
        const auto drum = read("{\"wheels\":[{\"teeth\":16,\"pins\":[{\"turn\":0.25,\"drum\":1,\"high\":0.3}]}]}");
        const auto at = [&](double sr) { return loud(play(*drum, 0, 32, 128, 120, sr)); };
        check(std::fabs(at(96000) - at(48000)) < 0.5, "a drum as loud at 96 kHz as at 48, dB", at(96000) - at(48000));
    }
    // 4: silent, then cranked in the middle of a piece: what is past is not heard now
    {
        const auto s = read("{\"wheels\":[{\"teeth\":16,\"pins\":[{\"turn\":0.0625,\"tongue\":3,\"high\":0.3},{\"turn\":0.125,\"tongue\":9,\"high\":0.3},{\"turn\":0.5,\"tongue\":9,\"high\":0.3}]}]}");
        Rig r(*s); r.run(*s, 3.5 / 8 + 2); // (sixteenth 19.5; its pins at 17 and 18 are past)
        r.crank(true); const float burst = r.run(*s, 0.2);
        check(burst < 1e-6f, "waking does not play what is past", double(burst));
        check(r.run(*s, 0.6) > 0.01f, "and goes on from there");
    }
    // 5: a seek
    {
        const auto s = with(), low = read("{\"wheels\":[{\"teeth\":16,\"pins\":[{\"turn\":0,\"drum\":1,\"high\":0.12}]}],\"hammer\":{\"spring\":150}}");
        Rig r(*s); r.run(*s, 0.1); r.clk.pos16 = 68.3; const float ghost = r.run(*s, 0.02);
        check(ghost < 1e-6f, "a machine that is not cranked is silent after a seek", double(ghost));
        const auto none = read("{\"wheels\":[]}"), one = read("{\"wheels\":[{\"teeth\":16,\"pins\":[{\"turn\":0,\"tongue\":0,\"high\":0.4}]}],\"board\":100}");
        Rig b(*one); b.crank(true); b.run(*one, 0.02); b.clk.pos16 = 400; const float rang = b.block(*none, 64);
        check(rang < 1e-6f, "what the board rang with before a seek is not heard after it", double(rang));
        Rig d(*low); d.crank(true); const float first = d.run(*low, 0.1); Rig e(*low); e.crank(true); e.clk.pos16 = 16; const float later = e.run(*low, 0.1);
        check(first > 0.5f * later && later > 0.01f, "a soft blow on the very first beat is heard as in the next bar", double(first / later));
        Rig f(*s); f.crank(true); f.clk.pos16 = 100; f.run(*s, 0.1); f.clk.pos16 = -0.5; f.crank(true); const float pre = f.run(*s, 0.03);
        Rig g(*s); g.crank(true); g.clk.pos16 = -0.5; g.run(*s, 0.03);
        check(std::fabs(pre - g.run(*s, 0)) < 10 && std::fabs(f.L[5] - g.L[5]) < 1e-6f, "before the song's start it is where it should be", double(f.L[5] - g.L[5]));
    }
    // 6: the crank, whatever the block
    {
        const auto s = read("{\"wheels\":[{\"teeth\":5,\"pins\":[{\"turn\":0.02,\"tongue\":3,\"high\":0.3},{\"turn\":0.24,\"tongue\":6,\"high\":0.3}]}]}");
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
        Board b; b.make(48000); Skin k; k.make(62, 0.9f, 48000); Tongue t; t.make(262, 1, 0.5f, 48000);
        b.run(1); k.strike(300, 1); t.pluck(0.3f); t.held = true;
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
        const auto s = read("{\"low\":60}");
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
        const auto dry = read("{\"low\":60,\"board\":100}"); Rig x(*dry); x.clk.running = false; x.c.tune = tune; StruckNotes y; y.add(0, 60, false); x.c.struck = &y; x.c.note = 60; x.c.held = true; x.c.velocity = 1;
        x.block(*dry, 128); y.settle(); x.c.held = false; x.run(*dry, 5); Report rep; x.u.report(rep); float most = 0; for (float v : rep.ring) most = std::max(most, std::isfinite(v) ? v : 1e9f); std::printf("      fifty tongues on 212 Hz: after 5 s they ring at %.3g\n", double(most)); const float early = x.run(*dry, 1); x.run(*dry, 20); const float late_ = x.run(*dry, 1);
        check(late_ < 0.5f * early, "fifty tongues on the board's own note die away", double(late_ / early));
    }
    // 11: the drum drives the board
    {
        const auto s = [](const char* board) { return read(std::string("{\"wheels\":[{\"teeth\":16,\"pins\":[{\"turn\":0,\"drum\":1,\"high\":0.3}]}],\"board\":") + board + "}"); };
        const auto a = play(*s("0"), 0, 16, 128), b = play(*s("100"), 0, 16, 128);
        check(apart(a, 0, b, 0) > -40, "the drum is heard in the board, dB of it", apart(a, 0, b, 0));
        std::printf("      the drum alone: board off %.1f dB, full %.1f dB\n", loud(a), loud(b));
    }
    // 12: a rattle is known for one
    {
        const auto hard = read("{\"wheels\":[{\"teeth\":16,\"pins\":[{\"turn\":0,\"drum\":1,\"high\":0.36}]}],\"hammer\":{\"spring\":150}}"), soft = read("{\"wheels\":[{\"teeth\":16,\"pins\":[{\"turn\":0,\"drum\":1,\"high\":0.12}]}],\"hammer\":{\"spring\":0}}");
        const auto a = happens(*hard, 15, 31), b = happens(*soft, 15, 31);
        check(count(a, STRIKE) == 1 && count(a, RATTLE) >= 1, "one blow, and its rattle beside it", count(a, RATTLE));
        check(count(b, STRIKE) == 1, "a soft blow is a blow, mm/s", b.empty() ? 0 : double(first(b, STRIKE, DRUM)->how));
    }
    // 14
    {
        int worst = 0;
        for (const char* stiff : { "0.5", "2", "5", "20" }) for (const char* fly : { "0", "50", "100" }) for (const char* gap : { "0", "0.04", "0.2" }) for (int kind = 0; kind < 4; ++kind) {
            const auto s = read(fullest(std::string(",\"comb\":{\"stiff\":") + stiff + ",\"gap\":" + gap + "}", fly, [&](int i) { return kind == 0 ? 0.4 : kind == 1 ? (i % 6 ? 0.08 : 0.4) : 0.04 + 0.36 * double((i * 37 * kind) % 48) / 47; }));
            for (int k = 0; k < 5; ++k) { const auto p = std::make_unique<Piece>(); Train::solve(s->works, 4 + k, *p); worst = std::max(worst, p->events); }
        }
        std::printf("      the most that happens in four releases: %d, of %d there is room for\n", worst, Piece::MOST);
        check(worst < Piece::MOST / 2, "a full machine drops nothing", worst);
        const auto odd = read("{\"wheels\":[{\"teeth\":16,\"pins\":[{\"turn\":1.25,\"high\":0.01},7,{\"turn\":-0.25,\"tongue\":3}]}]}");
        const Wheel& w = odd->works.wheel[0];
        check(w.pins == 2 && w.pin[0].turn == 0.25f && w.pin[0].high == 0.04f && w.pin[0].lane == 12 && w.pin[1].turn == 0.75f, "a pin is read as the page reads it", w.pins);
        Tongue t; t.make(262, 1, 0, 48000); float x = 0; for (int i = 0; i < 4800; ++i) x = t.run(i < 400 ? 1e-7f * std::sin(TURN * 262 * float(i) / 48000) : 0, 0.99f); t.touch(); for (int i = 0; i < 4800; ++i) x = t.run(0, 0.99f);
        check(t.power() < 1e-14f, "a pin on a tongue that rings with the board stops it", std::sqrt(double(t.power()))); (void)x;
        float tune[128]; for (int i = 0; i < 128; ++i) tune[i] = float(i);
        const auto s = read("{\"low\":60}"); Rig r(*s); r.clk.running = false; r.c.tune = tune; r.block(*s, 64); tune[64] = 71; StruckNotes q; q.add(0, 64, false); r.c.struck = &q; r.c.note = 64; r.c.held = true; r.block(*s, 128); r.c.struck = nullptr; r.run(*s, 0.4); r.block(*s, 8192);
        check(std::fabs(pitch(r.L.data(), 8192, 48000) - 494) < 6, "one key tuned otherwise is heard so, Hz", pitch(r.L.data(), 8192, 48000));
    }
}

int main() {
    reviewed();
    // ---- the comb gives
    const auto free = with(), held = with(",\"comb\":{\"held\":1}");
    const auto a = happens(*free, 15.9, 31.9), b = happens(*held, 16, 32);
    check(count(a, MISS) == 2, "a loud pin beside two quiet ones: the comb rises and both miss", count(a, MISS));
    check(first(a, PLUCK, 9) != nullptr, "the same quiet pin alone is heard");
    check(count(b, MISS) == 0 && count(b, PLUCK) == count(a, PLUCK) + 2, "held in a clamp, both come back", count(b, PLUCK));
    check(first(b, PLUCK, 0)->how > 1.2f * first(a, PLUCK, 0)->how, "and the loud one is louder", double(first(b, PLUCK, 0)->how / first(a, PLUCK, 0)->how));

    // ---- the spring in the drive
    const auto direct = with(",\"drive\":{\"direct\":1}");
    const auto c = happens(*direct, 15.9, 31.9);
    const auto full = [](const char* how) { // five pins and a blow
        return happens(*read(std::string("{\"wheels\":[{\"teeth\":16,\"pins\":[{\"turn\":0,\"tongue\":0,\"high\":0.3},{\"turn\":0,\"tongue\":4,\"high\":0.3},{\"turn\":0,\"tongue\":7,\"high\":0.3},"
            "{\"turn\":0,\"tongue\":12,\"high\":0.3},{\"turn\":0,\"tongue\":16,\"high\":0.3},{\"turn\":0,\"drum\":1,\"high\":0.3}]}],\"drive\":{") + how + "}}"), 15.9, 31.9);
    };
    const double springy = late(first(full("\"fly\":50"), PLUCK, 0)), stiff = late(first(full("\"direct\":1"), PLUCK, 0)), alone = late(first(a, PLUCK, 9));
    check(springy - stiff > 3 && springy - stiff < 15, "a chord holds a sprung wheel back, ms at 120", springy - stiff);
    check(springy - alone > 2.5, "a quiet pin alone does not: the difference, ms", springy - alone);
    // teeth 15 against a sixteenth: its pins fall between releases, where a wheel with no flywheel stands still
    check(std::fabs(late(first(c, PLUCK, 14)) - late(first(a, PLUCK, 14))) > 20, "between releases a stiff drive waits for the next tooth, ms", late(first(c, PLUCK, 14)) - late(first(a, PLUCK, 14)));

    // ---- the hammer's spring
    const auto slack = with(",\"hammer\":{\"spring\":0}");
    const auto d = happens(*slack, 15.9, 31.9);
    const Event *hit = first(a, STRIKE, DRUM), *soft = first(d, STRIKE, DRUM);
    check(hit && soft && hit->how > 4 * soft->how, "with no spring the hammer lands far more softly", hit && soft ? double(hit->how / soft->how) : 0);
    check(late(soft) - late(hit) > 20, "and later, ms", late(soft) - late(hit));
    const auto drum = [](const char* spring) {
        return play(*read(std::string("{\"wheels\":[{\"teeth\":16,\"pins\":[{\"turn\":0.25,\"drum\":1,\"high\":0.3}]}],\"hammer\":{\"spring\":") + spring + "}}"), 0, 32, 128);
    };
    const double fell = loud(drum("100")) - loud(drum("0"));
    check(fell > 12, "which is heard, dB", fell);

    // ---- beat error is swing, and a heavy flywheel irons it out
    const auto swing = [](const char* fly) {
        const auto s = read(std::string("{\"wheels\":[{\"teeth\":16,\"pins\":[{\"turn\":0,\"tongue\":3},{\"turn\":0.0625,\"tongue\":5}]}],\"drive\":{\"error\":90,\"fly\":") + fly + "}}");
        const auto v = happens(*s, 15.9, 31.9);
        return late(first(v, PLUCK, 5)) - late(first(v, PLUCK, 3));
    };
    const double light = swing("0"), heavy = swing("100");
    check(std::fabs(light - 27.04) < 1.5, "90 degrees of beat error is 60.8% swing on a light flywheel, ms late", light);
    check(std::fabs(heavy) < 5, "and is gone on a heavy one", heavy);

    // ---- one answer
    {
        const auto same = [&](const Spec& s) {
            std::vector<Event> run, pieces = happens(s, 0, 256);
            const auto p = std::make_unique<Piece>();
            Train::through(s.works, 0, 256, *p, [&](const Event& e) { if (e.at < 256) run.push_back(e); });
            const auto less = [](const Event& x, const Event& y) { return x.at < y.at; };
            std::stable_sort(run.begin(), run.end(), less);
            run.erase(std::remove_if(run.begin(), run.end(), [](const Event& e) { return e.kind < PLUCK; }), run.end());
            pieces.erase(std::remove_if(pieces.begin(), pieces.end(), [](const Event& e) { return e.kind < PLUCK; }), pieces.end());
            if (run.size() != pieces.size()) return 1e9;
            double most = 0;
            for (size_t i = 0; i < run.size(); ++i) most = std::max(most, std::fabs(run[i].at - pieces[i].at) * 125000);
            return most;
        };
        double worst = std::max(same(*free), std::max(same(*held), same(*direct)));
        for (const char* fly : { "0", "50", "100" }) worst = std::max(worst, same(*with(std::string(",\"drive\":{\"error\":90,\"fly\":") + fly + "}")));
        check(worst < 21, "sixteen bars in one go and in pieces agree, microseconds", worst);
    }
    const auto whole = play(*free, 0, 96, 128);
    for (int block : { 37, 64, 512 }) check(apart(whole, 0, play(*free, 0, 96, block), 0) < -100, "any block size, dB apart", apart(whole, 0, play(*free, 0, 96, block), 0));
    const auto from = play(*free, 37, 48, 128);
    check(apart(whole, 37 * 6000, from, 9600) < -25, "from the middle, the same after 0.2 s, dB apart", apart(whole, 37 * 6000, from, 9600));
    {
        const auto x = play(*free, 0, 32, 128, 60), y = play(*free, 0, 32, 128, 180);
        check(loud(x) < 0 && loud(y) < 0 && loud(x) > -60, "at any tempo", loud(y));
    }
    // a pin on the first beat is heard when the song starts there
    {
        const auto v = play(*read("{\"wheels\":[{\"teeth\":16,\"pins\":[{\"turn\":0,\"tongue\":3,\"high\":0.3}]}]}"), 0, 4, 128);
        check(loud(v) > -60, "the first beat is there at the start", loud(v));
    }
    // the fullest machine there is, for a long time: it stays finite and in range
    {
        std::string t = "{\"wheels\":[";
        for (int q = 0; q < 2; ++q) {
            t += std::string(q ? "," : "") + "{\"teeth\":" + (q ? "5" : "32") + ",\"pins\":[";
            for (int i = 0; i < PINS; ++i) t += std::string(i ? "," : "") + "{\"turn\":" + std::to_string(double(i) / PINS) + ",\"tongue\":" + std::to_string(i % 25) + ",\"high\":0.4" + (i % 9 ? "" : ",\"drum\":1") + "}";
            t += "]}";
        }
        const auto v = play(*read(t + "],\"hammer\":{\"spring\":150},\"comb\":{\"held\":1,\"gap\":0}}"), 0, 256, 128);
        float most = 0;
        for (float x : v) most = std::max(most, std::fabs(x));
        check(most < 3 && most > 0.05f, "full and loud, it stays in range", double(most));
    }
    for (const char* junk : { "", "[]", "7", "{\"wheels\":7}", "{\"wheels\":[{\"teeth\":\"x\",\"pins\":[null,3]}]}", "{\"wheels\":[{\"teeth\":-1,\"pins\":[{\"turn\":9e99}]}]}" })
        play(*read(junk), 0, 8, 128);
    std::printf(failed ? "%d FAILED\n" : "all good\n", failed);
    return failed ? 1 : 0;
}
