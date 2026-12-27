// ADVANCE NOTICE, live (src/stellate88/AdvanceNotice.cpp): the page's shadow, on time, and nothing of the hit in it.
#define S88_TEST_RT_ALLOC_GUARD
#define S88_TEST_RT_ALLOC_GUARD_IMPL
#include "s88_test_kit.h"
#include "../src/stellate88/Studio.h"
#include <chrono>
#include <cstdio>

using namespace s88;
namespace {
int failures = 0;
void check(bool ok, const char* what) {
    printf("%s %s\n", ok ? "ok" : "FAIL", what);
    if (!ok) ++failures;
}
struct Sound { std::vector<float> l, r; };

struct Test {
    int sr;
    double bpm;
    InsertProc fx;
    InsertSlot slot;
    Song song;
    explicit Test(int rate, float early, double tempo = 120) : sr(rate), bpm(tempo) {
        fx.prepare(sr, true, true, true);
        slot.type = INS_NOTICE;
        for (int q = 0; q < 6; ++q) slot.p[q] = insertUnset(INS_NOTICE, q);
        slot.p[notice::EARLY] = early;
        song.bpm = bpm;
        fx.provisionMicro(slot, song);
    }
    int late() const { return insertLatency(slot, song, sr); }
    // the sound through it, and the silence it takes to hear the end. What comes back begins where the sound did
    Sound play(Sound x, int block = 128) {
        const size_t n = x.l.size(), all = n + size_t(late());
        x.l.resize(all);
        x.r.resize(all);
        for (size_t i = 0; i < all; i += size_t(block)) {
            Clock clk { double(i) * bpm / (15 * sr), bpm / (15 * sr), bpm, double(sr), true };
            fx.process(slot, x.l.data() + i, x.r.data() + i, int(std::min(size_t(block), all - i)), clk, 42);
        }
        for (auto* v : { &x.l, &x.r }) v->erase(v->begin(), v->begin() + late());
        return x;
    }
};
Sound hits(int sr, int n, const std::vector<int>& at) {
    Sound x { std::vector<float>(size_t(n)), std::vector<float>(size_t(n)) };
    for (const int from : at) for (int i = 0; from + i < n; ++i) {
        const double t = i * 48000.0 / sr;
        const float v = float(.6 * std::exp(-t / 900) * (std::sin(t * .31) + .6 * std::sin(t * 1.13)));
        x.l[size_t(from + i)] += v;
        x.r[size_t(from + i)] += v / 2;
    }
    return x;
}
double energy(const std::vector<float>& x, int from, int to) {
    double e = 0;
    for (int i = from; i < to; ++i) e += double(x[size_t(i)]) * double(x[size_t(i)]);
    return e;
}

// the same hit through ui/advance-notice-dsp.js: how long the shadow, all of it squared, and eight samples of it
struct Row { float early, water; int half; double all; float at[8]; };
const Row TABLE[] = {
    { 2, 0, 3000, 117.948283, { -.024603f, -.120002f, .074225f, .063636f, -.078894f, .088881f, -.470529f, -.309409f } },
    { 8, 35, 12000, 66.296447, { -.002603f, -.057702f, .038576f, .014883f, .055547f, .092045f, -.036231f, .025532f } },
};
void table() {
    constexpr int AT = 24000;
    const float eighths[8] = { 1, 2, 3, 4, 5, 6, 7, 7.5f };
    for (const Row& row : TABLE) {
        Test x(48000, row.early);
        x.slot.p[notice::WATER] = row.water;
        x.slot.p[notice::TONE] = 70;
        const Sound dry = hits(48000, 48000, { AT }), y = x.play(dry);
        double off = 0;
        for (int k = 0; k < 8; ++k)
            off = std::max(off, double(std::fabs(y.l[size_t(AT - row.half + int(std::lround(float(row.half) * eighths[k] / 8)))] - row.at[k])));
        const double all = energy(y.l, 0, AT);
        printf("     off by %.6f, energy %.4f of %.4f\n", off, all, row.all);
        check(off < .002 && std::fabs(all / row.all - 1) < .003, "the same shadow as the page's");
        check(energy(y.l, 0, AT - row.half) == 0, "it begins as early as it was told and no earlier");
        bool same = true;
        for (size_t i = AT; i < dry.l.size(); ++i) same = same && y.l[i] == dry.l[i] && y.r[i] == dry.r[i];
        check(same, "from the hit on, the sound as it was, exactly as late as the mixer was told");
    }
}
void quiet() {
    const Sound dry = hits(48000, 96000, { 24000, 48000, 60000 });
    for (const int q : { int(notice::DAMAGE), int(notice::LEVEL) }) {
        Test x(48000, 8);
        x.slot.p[q] = 0;
        check(x.play(dry).l == dry.l, "with no damage, or no level, only the delay");
    }
    Test mix(48000, 8);
    mix.slot.mix = 0;
    check(mix.play(dry).l == dry.l, "at no mix, only the delay");
    Test none(48000, 8);
    const Sound y = none.play({ std::vector<float>(48000), std::vector<float>(48000) });
    check(energy(y.l, 0, 48000) == 0 && none.fx.shadows() == 0, "silence in, silence out");
    Test drone(48000, 8);
    Sound held { std::vector<float>(96000), std::vector<float>(96000) };
    for (int i = 0; i < 96000; ++i) held.l[size_t(i)] = held.r[size_t(i)] = float(.2 * std::min(1., i / 24000.) * (std::sin(i * .0288) + .6 * std::sin(i * .0291)));
    drone.play(held);
    printf("     %d in the drone\n", drone.fx.shadows());
    check(drone.fx.shadows() <= 1, "a held sound that swells and beats throws none after its beginning");
}
void crowd() {
    // Four to the beat at 160, and a shadow that wants four beats
    std::vector<int> at;
    for (int k = 0; k < 40; ++k) at.push_back(2000 + k * 4500);
    const Sound dry = hits(48000, 200000, at);
    Test x(48000, 64, 160);
    check(x.late() < PDC_CAP - 1, "the mixer can wait for the longest there is");
    const Sound y = x.play(dry), z = Test(48000, 64, 160).play(dry, 37), w = Test(48000, 64, 160).play(dry, 1024);
    printf("     %d shadows of 40 hits\n", x.fx.shadows());
    check(x.fx.shadows() == 40, "every hit has one, none longer than the way to the hit before");
    check(y.l == z.l && y.r == w.r && y.l == w.l, "the same in blocks of 37, 128 and 1024");
}
void rates() {
    for (const int sr : { 44100, 88200, 96000 }) for (const double bpm : { 57.3, 133.7 }) {
        Test x(sr, 16, bpm);
        const int at = 2 * sr;
        const Sound dry = hits(sr, 3 * sr, { at }), y = x.play(dry);
        const int half = notice::lead(16, bpm, sr);
        const double beats = half * bpm / 60 / sr;
        const bool whole = std::fabs(beats - 1) < .01 || std::fabs(beats - .5) < .005 || std::fabs(beats - .25) < .0025;
        check(whole && x.late() < PDC_CAP && x.fx.shadows() == 1 && energy(y.l, at - half, at) > 1 && energy(y.l, 0, at - half) == 0,
              "a beat early, or a half or a quarter where the mixer cannot wait so long");
    }
}
void moved() {
    // EARLY and the tempo are changed as it plays: the sound goes on, and nothing is allocated or freed by the audio thread
    Test x(48000, 8);
    std::vector<int> at;
    for (int k = 0; k < 20; ++k) at.push_back(3000 + k * 12000);
    Sound dry = hits(48000, 240000, at);
    bool clean = true;
    double most = 0, quietest = 1e9;
    for (int i = 0; i + 128 <= 240000; i += 128) {
        if (i % 38400 == 0 && i) {
            x.slot.p[notice::EARLY] = float(2 + (i / 38400 * 5) % 14);
            x.song.bpm = 90 + i / 4000;
            x.fx.provisionMicro(x.slot, x.song);
        }
        Clock clk { i * .000167, .000167, x.song.bpm, 48000, true };
        s88test::ScopedNoAlloc guard;
        x.fx.process(x.slot, dry.l.data() + i, dry.r.data() + i, 128, clk, 42);
        clean = clean && guard.allocCount() == 0 && guard.freeCount() == 0;
        for (int j = 0; j < 128; ++j) most = std::max(most, double(std::fabs(dry.l[size_t(i + j)])));
        if (i > 60000 && i % 24000 < 128) quietest = std::min(quietest, energy(dry.l, i - 24000, i));
    }
    check(clean, "no memory is asked for or given back while it plays");
    check(most < 4 && quietest > .5 && x.fx.shadows() > 15, "it goes on through a change of tempo and of EARLY");
}
void cost() {
    std::vector<int> at;
    for (int k = 0; k < 16; ++k) at.push_back(2000 + k * 12000);
    for (const float early : { 4.f, 8.f, 24.f }) {
        Test x(48000, early);
        Sound dry = hits(48000, 192000, at);
        double most = 0, all = 0;
        for (int i = 0; i + 128 <= 192000; i += 128) {
            Clock clk { i * .000167, .000167, 120, 48000, true };
            const auto from = std::chrono::steady_clock::now();
            x.fx.process(x.slot, dry.l.data() + i, dry.r.data() + i, 128, clk, 42);
            const double ms = std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - from).count();
            most = std::max(most, ms);
            all += ms;
        }
        // (told and not judged: a shared machine has its own ideas)
        printf("     early %.0f/16: %.2f %% of the time, the worst block %.2f ms of 2.67, %d samples late\n", double(early), all / 40, most, x.late());
    }
}
void song() {
    // In a whole engine: two tracks play the same, one turned over. They cancel if the one is held back exactly as long
    // as the shadow of the other makes it wait. With damage what is left is the shadow.
    const auto track = [](const char* more) {
        return std::string(R"({"name":"T","mode":0,"level":80,"pan":0)") + more + R"(,"patch":{"algo":11,"filter":0,"level":90,"slop":0,"ops":[{"type":"OSC","wave":0,)"
            R"("level":100,"env":{"a":0,"d":20,"s":0,"r":0}}]},"patterns":[{"name":"A","len":16,"notes":[{"s":4,"n":45,"l":4,"v":100},{"s":12,"n":57,"l":4,"v":100}]}]})";
    };
    const auto left = [&](int damage, bool told) {
        const std::string slot = R"(,"phase":1,"inserts":[{"type":"ADVANCE NOTICE","on":1,"mix":100,"p":[8,)" + std::to_string(damage) + ",0,50,40,50]}]";
        Studio studio;
        studio.prepare(48000, 256);
        const bool ok = studio.setSong(R"({"v":3,"name":"T","bpm":120,"swing":50,"key":0,"scale":"MINOR","master":80,"tracks":[)" + track(slot.c_str()) + "," + track("")
            + R"(],"scenes":[{"id":"s1","name":"A","pats":[0,0]}],"sections":[{"scene":"s1","bars":4}],"fx":[{"type":"OFF"},{"type":"OFF"},{"type":"OFF"}],"machine":{"dac":"CLEAN"}})");
        if (!ok) printf("bad song\n");
        studio.setTransport(0, 0, 0, 100);
        Engine& e = studio.engine();
        e.pdcOn = told;
        std::vector<float> l(256), r(256);
        for (int k = 0; k < 4; ++k) { e.process(l.data(), r.data(), nullptr, 256); studio.idle(); }
        e.command({ Command::Play });
        double all = 0;
        for (int k = 0; k < 700; ++k) {
            e.process(l.data(), r.data(), nullptr, 256);
            if (k > 200) all += energy(l, 0, 256);
        }
        return 10 * std::log10(all / 128000 + 1e-20);
    };
    const double none = left(0, true), shade = left(70, true), untold = left(0, false);
    printf("     left at the master: %.0f dB with no damage, %.0f with, %.0f if the mixer is not told\n", none, shade, untold);
    check(none < -100 && untold > -60, "the song waits exactly as long");
    check(shade > none + 40 && shade < untold, "and what is added is the shadow");
    Song s;
    s.nTracks = 2;
    s.tracks.size(2);
    s.tracks[0].inserts.size(1);
    s.tracks[0].inserts[0] = Test(48000, 8).slot;
    check(insertCanLate(s.tracks[0].inserts[0], s, 48000) && insertLatency(s.tracks[0].inserts[0], s, 48000) == Test(48000, 8).late(),
          "the mixer is told");
}
} // namespace
int main() {
    table();
    quiet();
    crowd();
    rates();
    moved();
    cost();
    song();
    printf("%d failed\n", failures);
    return failures ? 1 : 0;
}
