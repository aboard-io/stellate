// TRANSITION (docs/STELLATE88.md section 12; Remix.h, the REMIX in the code): pressed, it arms for the end of the
// scene playing, starts its length before it and runs until it, to the sample, then the next scene plays clean.
// Each case renders the song twice, with the press and without, and finds the first and the last sample that differ.
//   SONG: 2 BARS in a 4-bar section start at bar 3 and end at bar 5 (counting from 1); with 1 bar left it runs 1 bar;
//   with less than the length left it starts at once; a section repeated ends at its last repeat; pressed again while
//   one runs, nothing changes. PATTERN: the end of the longest pattern's loop, again each time round. Held: at once.
#include "../src/stellate88/Studio.h"
#include <cmath>
#include <cstdio>
#include <string>
#include <vector>

using namespace s88;

namespace {
int failures = 0;
void check(bool ok, const std::string& what) {
    std::printf("%s %s\n", ok ? "ok  " : "FAIL", what.c_str());
    if (!ok) ++failures;
}
constexpr double SR = 48000;
constexpr int BLOCK = 200;                   // (a bar is 240 blocks: a press can fall on a bar line)
constexpr double BPM = 240, S16 = SR * 60 / BPM / 4, BAR = 16 * S16; // 3000 samples a sixteenth, a second a bar

std::string song(int patLen) {
    std::string notes = "[";
    for (int i = 0; i < patLen; ++i) notes += std::string(i ? "," : "") + "{\"s\":" + std::to_string(i) + ",\"n\":" + std::to_string(48 + (i * 5) % 12) + ",\"l\":1,\"v\":100}";
    notes += "]";
    const std::string saw = "{\"name\":\"P\",\"algo\":11,\"filter\":0,\"level\":90,\"ops\":[{\"type\":\"OSC\",\"wave\":2,\"level\":100,\"env\":{\"a\":1,\"d\":200,\"s\":80,\"r\":40}}]}";
    return "{\"v\":3,\"name\":\"T\",\"bpm\":" + std::to_string(int(BPM)) + ",\"swing\":50,\"key\":0,\"scale\":\"MINOR\",\"master\":80,"
           "\"mix\":{\"glue\":0,\"tape\":0,\"limiter\":0,\"monoBass\":0},\"machine\":{\"dac\":\"CLEAN\"},"
           "\"tracks\":[{\"name\":\"A\",\"mode\":0,\"level\":100,\"pan\":0,\"human\":0,\"patch\":" + saw + ",\"patterns\":[{\"name\":\"A\",\"len\":" + std::to_string(patLen) + ",\"notes\":" + notes + "}]}],"
           "\"scenes\":[{\"id\":\"V\",\"name\":\"VERSE\",\"pats\":[0]},{\"id\":\"C\",\"name\":\"CHORUS\",\"pats\":[0]}],"
           "\"sections\":[{\"scene\":\"V\",\"bars\":4},{\"scene\":\"C\",\"bars\":2,\"repeat\":2},{\"scene\":\"V\",\"bars\":4}],"
           "\"progs\":[],\"fx\":[{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}]}";
}

bool everySection = false;
struct Press { double bar; std::string mode, length; bool hold = false; };
struct Seen { std::vector<float> out; std::vector<int> state; std::vector<double> startIn; };

// the song from bar 0 in SONG (1) or PATTERN (0), the presses at their bars (on a block's start), `bars` long
Seen render(int transport, int patLen, const std::vector<Press>& presses, double bars, const std::string& tx = "") {
    Studio st;
    st.prepare(SR, BLOCK);
    auto data = song(patLen);
    if (!tx.empty() && everySection) { // every section its own transition, one after another
        const size_t from = data.find("\"sections\""), to = data.find("]", from);
        for (size_t at = data.rfind("}", to); at != std::string::npos && at > from; at = data.rfind("}", at - 1)) data.insert(at, ",\"transition\":" + tx);
    } else if (!tx.empty()) data.insert(data.find("}", data.find("\"sections\"")), ",\"transition\":" + tx);
    st.setSong(data);
    st.setTransport(transport, 0, 0, -1);
    std::vector<float> L(BLOCK), R(BLOCK);
    st.engine().process(L.data(), R.data(), nullptr, BLOCK);
    st.command({ Command::Play });
    Seen s;
    const int blocks = int(bars * BAR / BLOCK);
    for (int b = 0; b < blocks; ++b) {
        for (const Press& p : presses)
            if (long(std::llround(p.bar * BAR / BLOCK)) == b) {
                bool handled = false;
                Json args = Json::array();
                args.push(Json(p.mode));
                Json o = Json::object();
                o.set("length", Json(p.length));
                if (p.hold) o.set("hold", Json(1));
                args.push(o);
                st.call("remix", args, handled);
            }
        st.engine().process(L.data(), R.data(), nullptr, BLOCK);
        s.out.insert(s.out.end(), L.begin(), L.end());
        const RemixStatus r = st.engine().status().remix;
        s.state.push_back(r.state);
        s.startIn.push_back(r.startIn);
    }
    return s;
}

// the first and one past the last sample where a and b differ (-1, -1: nowhere)
std::pair<long, long> span(const std::vector<float>& a, const std::vector<float>& b) {
    long first = -1, last = -1;
    for (size_t i = 0; i < std::min(a.size(), b.size()); ++i)
        if (a[i] != b[i]) { if (first < 0) first = long(i); last = long(i) + 1; }
    return { first, last };
}

const long FADE = long(SR * 0.003);
long LAT = 0; // the master's lookahead: the output is this late
// the transition sounded from bar `from` (to the sample) until bar `to` (its fade over the 3 ms before it), nothing after
bool between(const std::pair<long, long>& d, double from, double to, const char* what) {
    const long a = long(std::llround(from * BAR)) + LAT, z = long(std::llround(to * BAR)) + LAT;
    std::printf("     %s: differs from sample %ld (bar %.4f) to %ld (bar %.4f); expected %ld .. %ld\n", what, d.first, d.first / BAR, d.second, d.second / BAR, a, z);
    return d.first >= a && d.first <= a + 2 && d.second <= z && d.second >= z - FADE - 2;
}
} // namespace

int main() {
    { Engine probe; probe.prepare(SR, BLOCK); LAT = probe.latencySamples(); }
    const double LEN = 12;
    const Seen ref = render(1, 16, {}, LEN);
    {
        const Seen placed = render(1, 16, {}, LEN, R"({"mode":"REVERSE","beat":3,"beats":5})");
        check(between(span(ref.out, placed.out), .75, 2, "placed"), "a five-beat transition leaves two dry bars");
        const Seen pinned = render(1, 16, {}, LEN, R"({"mode":"REVERSE","beats":5})");
        check(between(span(ref.out, pinned.out), 2.75, 4, "pinned"), "an odd length snaps to the end");
    }
    { // 2 BARS, pressed half a bar into the first (4-bar) section: bars 2..4 (from 0), i.e. bars 3 and 4
        const Seen s = render(1, 16, { { 0.5, "REVERSE", "2 BARS" } }, LEN);
        check(between(span(ref.out, s.out), 2, 4, "2 BARS from bar 0.5"), "SONG: 2 BARS in a 4-bar section: the last 2 bars, starting at bar 3, the next section at bar 5 clean");
        const size_t b1 = size_t(1 * BAR / BLOCK);
        std::printf("     at bar 1: state %d, %.2f sixteenths to go\n", s.state[b1], s.startIn[b1]);
        check(s.state[b1] == 1 && std::fabs(s.startIn[b1] - (16 - double(BLOCK) / S16)) < 0.01, "armed until then, its status counting down the sixteenths to its start");
        const size_t b5 = size_t(4.5 * BAR / BLOCK);
        check(s.state[b5] == 0, "idle after the scene's end");
    }
    { // pressed on bar 3's line (1 bar left), 2 BARS: the bar left
        const Seen s = render(1, 16, { { 3, "REVERSE", "2 BARS" } }, LEN);
        check(between(span(ref.out, s.out), 3, 4, "2 BARS from bar 3"), "SONG: pressed with 1 bar left, it runs that bar");
    }
    { // pressed with 3/4 of a bar left: at once, to the end
        const Seen s = render(1, 16, { { 3.25, "FILTER DROP", "4 BARS" } }, LEN);
        check(between(span(ref.out, s.out), 3.25, 4, "4 BARS from bar 3.25"), "SONG: less than the length left, it starts at once and ends with the scene");
    }
    { // the second section, 2 bars played twice (bars 4..8): the end of its last repeat
        const Seen s = render(1, 16, { { 4.5, "REVERSE", "1 BAR" } }, LEN);
        check(between(span(ref.out, s.out), 7, 8, "1 BAR from bar 4.5"), "SONG: a section repeated ends where the next section begins, after its last repeat");
    }
    { // every section has a transition: each one plays, the second and third as surely as the first
        everySection = true;
        const Seen all = render(1, 16, {}, LEN, R"({"mode":"REVERSE","beats":4})");
        everySection = false;
        auto differs = [&](double from, double to) { // anywhere inside the bar, clear of its edges
            for (long i = long((from + .1) * BAR) + LAT; i < long((to - .1) * BAR) + LAT; ++i) if (all.out[size_t(i)] != ref.out[size_t(i)]) return true;
            return false; };
        check(differs(3, 4), "one after another: the first section's transition plays");
        check(differs(7, 8), "one after another: the second section's transition plays");
        check(differs(11, 12), "one after another: the third section's transition plays");
        check(!differs(4, 7) && !differs(8, 11), "one after another: the bars between them are dry");
    }
    { // pressed again while it runs: nothing changes
        const Seen a = render(1, 16, { { 0.5, "REVERSE", "2 BARS" } }, LEN);
        const Seen b = render(1, 16, { { 0.5, "REVERSE", "2 BARS" }, { 2.5, "STUTTER", "1 BAR" } }, LEN);
        const auto d = span(a.out, b.out);
        check(d.first < 0, "pressed again while it runs: it runs on to the scene's end as it was");
    }
    { // PATTERN: a 2-bar pattern looping; 1 BAR, pressed in the first loop and again in the third
        const Seen r = render(0, 32, {}, 8);
        const Seen s = render(0, 32, { { 0.5, "REVERSE", "1 BAR" } }, 8);
        check(between(span(r.out, s.out), 1, 2, "PATTERN 1 BAR from bar 0.5"), "PATTERN: the last bar of the 2-bar pattern's loop");
        const Seen t = render(0, 32, { { 4.25, "REVERSE", "1 BAR" } }, 8);
        check(between(span(r.out, t.out), 5, 6, "PATTERN 1 BAR from bar 4.25"), "PATTERN: the loop's end each time round (the third loop's last bar)");
    }
    { // held (a HOLD pad): at once, on the next beat, whatever the scene
        const Seen s = render(1, 16, { { 0.55, "REVERSE", "2 BARS", true } }, 2);
        const auto d = span(ref.out, s.out);
        std::printf("     held from bar 0.55: differs from sample %ld (bar %.4f)\n", d.first, d.first / BAR);
        check(d.first >= long(0.75 * BAR) + LAT && d.first <= long(0.75 * BAR) + LAT + 2, "held: it starts on the next beat, not before the scene's end");
    }
    { // a length played by hand that the song has nowhere: its ring is as long as if the song had it
        const auto fall = [](bool known, bool press = true) {
            auto s = std::make_unique<Studio>();
            s->engine().syncToHost = false; // (as in a page: with a host's tempo to come, there is always room for the slowest)
            s->prepare(SR, BLOCK);
            bool ok = false;
            Json j = Json::parse(song(16));
            Json r = Json::object(); r.set("length", known ? "8 BARS" : "1 BAR"); j.set("remix", std::move(r));
            s->setSong(j);
            s->call("play", Json::array(), ok);
            std::vector<float> out, l(BLOCK), rr(BLOCK);
            for (int i = 0; i < 12 * 240; ++i) {
                if (press && i == 4 * 240 + 10) s->call("remix", Json::parse("[\"SLOWDOWN\",{\"length\":\"8 BARS\",\"curve\":\"LIN\",\"quant\":\"NOW\",\"mix\":100}]"), ok);
                s->engine().process(l.data(), rr.data(), nullptr, BLOCK, nullptr, 0);
                if (i % 8 == 0) s->idle();
                out.insert(out.end(), l.begin(), l.end());
            }
            return out;
        };
        const auto a = fall(true), b = fall(false);
        const auto d = span(a, fall(true, false));
        check(d.first > 0 && d.second > long(11 * BAR), "SLOWDOWN over 8 bars: from bar " + std::to_string(double(d.first) / BAR) + " to " + std::to_string(double(d.second) / BAR));
        size_t first = 0;
        while (first < a.size() && a[first] == b[first]) ++first;
        check(first == a.size(), "SLOWDOWN over 8 bars, by hand in a song of 1 BAR: as in a song of 8 BARS" + (first == a.size() ? std::string() : " until " + std::to_string(double(first) / BAR) + " bars"));
    }
    std::printf("%s\n", failures ? "FAILED" : "all ok");
    return failures ? 1 : 0;
}
