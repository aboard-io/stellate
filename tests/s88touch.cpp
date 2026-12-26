// THE TOUCH (Touch.h, docs/PLAYER.md): strokes that differ, held notes that move, and all of it the song's: the same in any block,
// from any bar, after a stop and after a jump.
#include "../src/stellate88/Hand.h"
#include "../src/stellate88/Performer.h"
#include "../src/stellate88/Studio.h"
#include "../src/stellate88/Touch.h"
#include <cmath>
#include <cstdio>
#include <string>
#include <utility>
#include <vector>

using namespace s88;
using Sound = std::vector<float>;
namespace {
constexpr double SR = 48000;
int failures = 0;
void check(bool ok, const std::string& what, double got) { std::printf("%s %s (%.4g)\n", ok ? "ok  " : "FAIL", what.c_str(), got); if (!ok) ++failures; }
struct Player { const char* type; int wave, player, mode = 0; };
std::string note(int s, int n, double l, int v = 90) { return "{\"s\":" + std::to_string(s) + ",\"n\":" + std::to_string(n) + ",\"l\":" + std::to_string(l) + ",\"v\":" + std::to_string(v) + "}"; }
std::string song(const Player& p, const std::string& notes, int bars) {
    const auto n = [](int v) { return std::to_string(v); };
    return "{\"v\":4,\"name\":\"T\",\"bpm\":120,\"swing\":50,\"key\":0,\"scale\":\"MINOR\",\"master\":80,\"seed\":7,\"tracks\":[{\"name\":\"A\",\"mode\":" + n(p.mode) +
        ",\"level\":80,\"pan\":0,\"follow\":\"OFF\",\"patch\":{\"name\":\"T\",\"algo\":11,\"filter\":0,\"level\":90,\"player\":" + n(p.player) +
        ",\"ops\":[{\"type\":\"" + p.type + "\",\"wave\":" + n(p.wave) + ",\"pos\":80,\"posY\":64,\"level\":100,\"cons\":45,\"env\":{\"a\":5,\"d\":400,\"s\":100,\"r\":60}}]},"
        "\"patterns\":[{\"name\":\"A\",\"len\":" + n(bars * 16) + ",\"notes\":[" + notes + "],\"lanes\":[]}]}],"
        "\"scenes\":[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[0]}],\"sections\":[{\"scene\":\"s1\",\"bars\":" + n(bars) + "}],"
        "\"fx\":[{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}],\"mix\":{\"glue\":0,\"tape\":0,\"limiter\":0,\"monoBass\":0}}";
}
struct Rig {
    Studio st; int block; double at = -1; Sound out;
    Rig(const Player& p, const std::string& notes, int bars, int b = 64) : block(b) {
        st.prepare(SR, b); if (!st.setSong(song(p, notes, bars))) check(false, "the song is read", 0);
        run(.3); out.clear();
    }
    void play() { (void)st.command({ Command::Play }); }
    void stop() { (void)st.command({ Command::Stop }); }
    void run(double secs) { // (at: a host's place, in sixteenths; under 0 the engine's own clock)
        Sound l(size_t(block), 0.f), r(size_t(block), 0.f);
        for (size_t end = out.size() + size_t(secs * SR); out.size() < end;) {
            if (at >= 0) { st.engine().setHostClock(true, 120, at); at += block / SR * 8; }
            st.engine().process(l.data(), r.data(), nullptr, block); out.insert(out.end(), l.begin(), l.end());
        }
    }
};
double loud(const Sound& x, double from, double secs) {
    double s = 1e-14; const size_t a = size_t(from * SR), n = size_t(secs * SR);
    for (size_t i = a; i < a + n && i < x.size(); ++i) s += double(x[i]) * x[i];
    return 10 * std::log10(s / double(n));
}
// the furthest apart two takes are in any 25 ms, from here on for so long
double apart(const Sound& a, double fromA, const Sound& b, double fromB, double secs) {
    double d = 0;
    for (double t = 0; t < secs; t += .025) { const double x = loud(a, fromA + t, .025), y = loud(b, fromB + t, .025); if (std::max(x, y) > -60) d = std::max(d, std::fabs(x - y)); }
    return d;
}
}
int main() {
    const Player all[] = { { "PIANO", 0, 50 }, { "STRUCK", 7, 50 }, { "GUITAR", 1, 50 }, { "PHYS", 13, 50 }, { "BRASS", 0, 50, 1 }, { "WIND", 10, 50, 1 }, { "HAND", kind::HAND_SURDO, 50 } };
    std::string notes, chords;
    for (int i = 0; i < 24; ++i) notes += (i ? "," : "") + note(i * 2, 60, 1.6);
    for (int i = 0; i < 12; ++i) for (int k : { 67, 60, 64 }) chords += (chords.empty() ? "" : ",") + note(i * 4, k, 4); // (each let go as the next lands)
    for (Player p : all) {
        const std::string who = std::string(p.type) + " " + std::to_string(p.wave) + ": ";
        const auto spread = [&](int player) { // ten strokes alike on the page: how far their loudness goes
            Player q = p; q.player = player; Rig r(q, notes, 3); r.play(); r.run(3); double lo = 99, hi = -99;
            for (int i = 1; i < 11; ++i) { const double v = loud(r.out, i * .25, .2); lo = std::min(lo, v); hi = std::max(hi, v); }
            return hi - lo;
        };
        const double none = spread(0), some = spread(50);
        check(some > .7 && some > none, who + "ten strokes alike on the page are not alike, dB from the softest to the loudest", some);
        // what the touch adds to how far two takes are apart (the models have some chance of their own, PLAYER or none)
        const std::string& page = p.mode ? notes : chords;
        double far_[2][4];
        for (int on = 0; on < 2; ++on) {
            Player q = p; q.player = on ? p.player : 0;
            Rig a(q, page, 3), b(q, page, 3, 441), later(q, page, 3), twice(q, page, 3), jump(q, page, 3), once(q, page, 3);
            a.at = 0; a.run(5.9);
            b.at = 0; b.run(5.9);
            far_[on][0] = apart(a.out, 0, b.out, 0, 5.8);
            later.at = 16; later.run(3);  // (from its second beat: the first stroke has nothing before it)
            far_[on][1] = apart(a.out, 2.75, later.out, .75, 2);
            once.play(); once.run(3);
            twice.play(); twice.run(1.1); twice.stop(); twice.run(.02); twice.out.clear(); twice.play(); twice.run(3);
            far_[on][2] = apart(once.out, 1, twice.out, 1, 1.9);
            jump.at = 0; jump.run(1.1); jump.at = 32; jump.run(.5); jump.at = 0; jump.out.clear(); jump.run(3);
            far_[on][3] = apart(a.out, 1, jump.out, 1, 1.9);
        }
        const char* const what[4] = { "blocks of 64 and 441", "from the second bar and from the top", "stopped and played again", "a host that jumps about" };
        for (int k = 0; k < 4; ++k) check(far_[1][k] < 1 + 1.5 * far_[0][k], who + what[k] + ", dB apart in any 25 ms at most; without a player " + std::to_string(far_[0][k]).substr(0, 4), far_[1][k]);
    }
    { // a hundredth of a player is all but none: nothing jumps as he comes in (a bar once gave twice as much under the mallet, and lost 10 dB)
        std::string one; for (int i = 0; i < 6; ++i) one += (i ? "," : "") + note(i * 5, 57 + 4 * (i % 4), 4);
        const std::pair<const char*, std::vector<int>> kinds[] = { { "PIANO", { 0, 1 } }, { "STRUCK", { 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15 } }, { "GUITAR", { 0, 1, 3, 9, 14 } },
            { "PHYS", { 13, 15, 29, 43, 44, 45 } }, { "HAND", { kind::HAND_SURDO, kind::HAND_KENDANG, kind::HAND_SARON, kind::HAND_KENONG } }, { "BRASS", { 0, 2, 5 } }, { "WIND", { 0, 2, 8, 10 } } };
        for (const auto& [type, waves] : kinds) for (int w : waves) {
            const bool blown = std::string(type) == "BRASS" || std::string(type) == "WIND";
            Rig none({ type, w, 0, blown }, one, 2), hint({ type, w, 1, blown }, one, 2); double most = 0;
            for (Rig* r : { &none, &hint }) { r->play(); r->run(3.8); }
            for (int i = 0; i < 6; ++i) most = std::max(most, std::fabs(loud(none.out, i * .625, .5) - loud(hint.out, i * .625, .5)));
            check(most < 1, std::string(type) + " " + std::to_string(w) + ": a hundredth of a player is all but none, dB a note at most", most);
        }
    }
    { // the touch itself, to the last bit: a chord's notes in either order, a later start, another take, whatever was played before
        const auto hits = [](int from, bool upside, bool before) {
            Performer p; std::vector<float> got; const Throw d { 12345, 6789, .4f, 8, 0 };
            if (before) { for (int i = 0; i < 9; ++i) { Throw e = d; e.at = i * 3; (void)p.press(uint64_t(i * 700), SR, 1, i % 4, 50 + i, .7f, false, false, e); } p = {}; }
            for (int i = from; i < 40; ++i) for (int k = 0; k < 3; ++k) {
                const int j = upside ? 2 - k : k; Throw e = d; e.at = i * 1.5;
                const auto h = p.press(uint64_t(9000 + i * 9000), SR, 1, j, 60 + 4 * j, .7f, false, false, e).hit;
                if (i >= 20) { got.resize(size_t((i - 19) * 12)); float* g = &got[size_t((i - 20) * 12 + j * 4)]; g[0] = h.force; g[1] = h.hard; g[2] = h.place; g[3] = h.weak + float(h.dice % 9973); }
            }
            return got;
        };
        const auto top = hits(0, false, false);
        check(top == hits(0, true, false), "a chord is the same stroke in whatever order its notes come", 0);
        check(top == hits(18, false, false), "and a later start gives the strokes a start from the top does", 0);
        check(top == hits(0, false, true), "and nothing of another take is left in them", 0);
    }
    { // a bellows turns by the song, never by a leap
        double most = 0, was = 0; int turns = 0; bool in = false;
        for (int i = 0; i < 60000; ++i) { const auto h = touch::bellows(77, i * .0002, 2.5f); if (i) { most = std::max(most, std::fabs(double(h.push) - was)); turns += h.in != in; } was = h.push; in = h.in; }
        check(turns >= 11 && turns <= 13 && most < 1.2, "twelve lengths of a bellows, and no leap in half a millisecond, dB", most);
    }
    std::printf(failures ? "%d failed\n" : "touch: all passed\n", failures);
    return failures != 0;
}
