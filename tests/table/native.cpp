#include "../../src/stellate88/table/Dials.h"
#include "../../src/stellate88/Tabletop.h"
#include "../../src/stellate88/FxPack.h"
#include "../../src/stellate88/Kinds.h"
#include "../../src/stellate88/Model.h"
#include "../../src/stellate88/Insert.h"
#include <new>
#include <cstdio>
#include <cstdlib>
#include <string>

namespace s88::unit {
#include "build-native/tan.inc"
}
namespace s88::kind {
#include "build-native/breath.inc"
}

// Fail on any C++ heap allocation from Unit::process, including a loop.
static bool processing = false;
void* operator new(size_t n) {
    if (processing) std::abort();
    if (void* p = std::malloc(n ? n : 1)) return p;
    throw std::bad_alloc();
}
void operator delete(void* p) noexcept { std::free(p); }
void operator delete(void* p, size_t) noexcept { std::free(p); }

using namespace s88::tabletop;
using Audio = std::vector<float>;
bool ok = true;

struct Player {
    Unit u;
    float hands[8] = {50, 50, 50, 50, 50, 50, 50, 50};
    int rate = 48000;
    float input = 0;

    Audio play(const Spec& s, int frames, int block, int start = 0,
               int note = 60, bool running = true, int strike = 0, bool pulse = false) {
        Audio a(2 * frames, input);
        if (pulse) a[0] = a[frames] = 1;
        u.provision(s, rate);
        const double inc = 8. / rate;
        for (int i = 0; i < frames; i += block) {
            const int n = std::min(block, frames - i);
            s88::Clock clock { (start + i) * inc, inc, 120, double(rate), running };
            s88::StruckNotes notes;
            if (note >= 0 && i <= strike && strike < i + n)
                notes.add(strike - i, note, false);
            s88::FxCtx ctx;
            ctx.velocity = 0.85f;
            ctx.held = note >= 0;
            ctx.struck = &notes;
            processing = true;
            u.process(s, hands, a.data() + i, a.data() + frames + i, n, clock, ctx);
            processing = false;
        }
        return a;
    }
};

float diff(const Audio& a, const Audio& b) {
    float d = 0;
    for (size_t i = 0; i < a.size(); ++i) d = std::max(d, std::abs(a[i] - b[i]));
    return d;
}
void compare(const char* name, int which, const Audio& a, const Audio& b) {
    const float d = diff(a, b);
    std::printf("%s %d max error %.9g\n", name, which, d);
    ok &= d == 0;
}

Spec harps(int n, int wood = 0) {
    // This seed clusters several strings around the same A. Spacing
    // near half a wavelength reinforces the return through the bridge.
    std::string json = R"({"seed":3919,"key":9,"chosen":0,"bars":16,"things":[)";
    for (int i = 0; i < n; ++i) {
        if (i) json += ",";
        json += R"({"kind":"harp","slot":)" + std::to_string(i)
            + R"(,"x":)" + std::to_string(i * 36)
            + R"(,"set":{"HEARS":100,"RINGS":100,"COUNT":100,"TUNED":0,)"
              R"("RING":0,"KEYS":0,"WEIGHT":0,"LOW":67,"THICK":0,"WOOD":)"
            + std::to_string(wood) + "}}";
    }
    return *read(json + "]}");
}
float peak(const Audio& a, int first, int last) {
    float p = 0;
    for (int i = first; i < last; ++i) {
        for (int ch : {0, int(a.size()/2)}) p = std::max(p, std::abs(a[ch+i]));
    }
    return p;
}
void stress(int n, int wood) {
    Player p;
    const int r = p.rate;
    auto a = p.play(harps(n, wood), 60*r, 512, 0, 60, false);
    float head = peak(a, 0, r), mid = peak(a, 10*r, 11*r);
    float tail = peak(a, 55*r, 60*r), all = peak(a, 0, 60*r);
    std::printf("%d harps wood %d peaks first %.6g 10s %.6g last %.6g all %.6g\n",
                n, wood, head, mid, tail, all);
    ok &= head > 0.01f && all == head && all < 2 && mid < head && tail < 1e-5f;
}

void sympathy() {
    // Deafen the plucked harp so the difference is just the neighbour.
    auto s = harps(2);
    s.raw[0][dials::harp::HEARS] = s.put[0].dial[dials::harp::HEARS] = 0;
    Player p;
    auto both = p.play(s, 48000, 128);
    // Remove the source and wait out the room delays.
    auto alone = harps(2);
    alone.put[0] = {};
    alone.chosen = -1;
    alone.order[0] = 1;
    alone.many = 1;
    auto tail = p.play(alone, 24000, 128, 48000, -1);
    float reply = peak(tail, 4800, 24000);
    std::printf("sympathy 100 ms after removal %.6g peak\n", reply);
    ok &= reply > 1e-4f;
    s.raw[1][dials::harp::HEARS] = s.put[1].dial[dials::harp::HEARS] = 0;
    auto one = Player().play(s, 48000, 128);
    double energy = 0;
    for (size_t i = 0; i < both.size(); ++i) energy += std::pow(both[i] - one[i], 2);
    double db = 10 * std::log10(energy / both.size());
    std::printf("sympathy %.2f dBFS RMS\n", db);
    ok &= db > -55;
}

void rates() {
    auto s = read(R"({"chosen":0,"things":[{"kind":"harp","slot":0},
        {"kind":"airbed","slot":1,"x":80,"set":{"PLUG":100}},
        {"kind":"in","slot":2,"x":1200}]})");
    Player p;
    for (int r : {48000, 192000, 44100, 96000, 48000}) {
        p.u.reset();
        Player fresh;
        p.rate = fresh.rate = r;
        compare("rate", r, p.play(*s, r/3, 128, 0, 60, true, 0, true),
                fresh.play(*s, r/3, 128, 0, 60, true, 0, true));
    }
}

void splits() {
    const auto s = read(R"({"chosen":0,"things":[
        {"slot":0,"kind":"harp","set":{"DRAUGHT":45}},
        {"slot":1,"kind":"harp","x":24}],
        "gestures":[[0,"BOTTLE",[0,0,1,80]],[0,"TOUCH",[0,0,1,20]]]})");
    const auto moved = read(R"({"chosen":0,"things":[
        {"slot":0,"kind":"harp","x":-70},{"slot":1,"kind":"harp","x":24}],
        "mics":[[32,40,30],[90,0,20]]})");
    const auto bed = read(R"({"chosen":0,"things":[{"slot":0,"kind":"airbed",
        "set":{"VOICE":0,"MARBLES":50}}]})");
    const auto render = [&](int block) {
        Player p;
        auto a = p.play(*s, 7133, block, 0, 68, true, 37);
        auto b = p.play(*moved, 13000, block, 7133, 43, true, 19);
        a.insert(a.end(), b.begin(), b.end());
        return a;
    };
    const auto valves = [&](int block) {
        Player p;
        p.play(*bed, 8031, block, 0, 50);
        return p.play(*bed, 12000, block, 8031, 50, true, 12);
    };
    const auto wake = [&](int block) {
        Player p;
        return p.play(harps(2), 18000, block, 0, 66, false, 7361);
    };
    auto ref = render(16), v = valves(16), w = wake(16);
    for (int block : {1, 16, 37, 128, 512}) {
        compare("moving", block, render(block), ref);
        compare("valves", block, valves(block), v);
        compare("wake", block, wake(block), w);
    }
}

float largestStep(const Audio& a, int first, int last) {
    float d = 0;
    for (int ch : {0, int(a.size()/2)})
        for (int i = first; i < last; ++i)
            d = std::max(d, std::abs(a[ch+i] - a[ch+i-1]));
    return d;
}

double rms(const Audio& a, int first, int last) {
    double energy = 0;
    for (int ch : {0, int(a.size()/2)})
        for (int i = first; i < last; ++i)
            energy += double(a[ch+i]) * a[ch+i];
    return std::sqrt(energy / (2 * (last - first)));
}

void continuity(const char* name, const Audio& a, int at) {
    const int ms = 48;
    const float before = largestStep(a, at - 200*ms, at);
    const float across = largestStep(a, at - 20*ms, at + 20*ms + 1);
    std::printf("%s max step preceding 200 ms %.9g within 20 ms %.9g\n", name, before, across);
    ok &= before > 0 && across <= before;
}

void ringing() {
    auto s = harps(2);
    s.bars = 1;
    const int r = 48000, ms = r / 1000;
    // Pluck one harp, let the other answer, then release the key.
    // The boundary is one second into the tail, inside some host blocks.
    const auto tail = [&](int block, int note = 60) {
        Player p;
        p.play(s, r, block, 0, note);
        return p.play(s, r + 100*ms, block, r, -1);
    };
    const auto a = tail(16);
    continuity("two harps", a, r);
    const double early = rms(a, r - 60*ms, r - 40*ms);
    const double late = rms(a, r + 40*ms, r + 60*ms);
    std::printf("two harps RMS -50 ms %.9g +50 ms %.9g\n", early, late);
    ok &= late > 1e-5 && late < early;
    for (int block : {1, 37, 128, 512}) compare("ringing", block, tail(block), a);
    // With no change of tuning the entire tail should be indistinguishable
    // from the same performance without a boundary.
    s.bars = 2;
    compare("uninterrupted", 16, tail(16), a);

    // This time the key pulls a string away from its open tuning.
    s.bars = 1;
    s.raw[0][dials::harp::KEYS] = 100;
    s.put[0].dial[dials::harp::KEYS] = 2;
    const auto pulled = tail(37);
    continuity("pulled string", pulled, r);
    continuity("low pulled string", tail(37, 43), r);
    compare("pulled string", 512, tail(512), pulled);
}

void blades() {
    // A steady signal makes a blade jumping by half a turn easy to hear.
    auto fan = read(R"({"bars":1,"things":[{"slot":0,"kind":"in"},
        {"slot":1,"kind":"fan","set":{"SPEED":41,"NEAR":100,"AIR":0}},
        {"slot":2,"kind":"out"}],"strings":[[0,0,1,0],[1,0,2,0]]})");
    Player p;
    p.input = 0.1f;
    const auto a = p.play(*fan, 100800, 37);
    continuity("fan", a, 96000);
    compare("fan loop", 512, p.play(*fan, 100800, 512), a);

    // At 44.1 kHz a bar ends eight samples into a movement step.
    // A feedback string still takes exactly 16 samples.
    auto feedback = read(R"({"bars":1,"things":[{"slot":0,"kind":"in"},
        {"slot":1,"kind":"fan","set":{"SPEED":0,"NEAR":0,"AIR":0}},
        {"slot":2,"kind":"out"}],"strings":[[0,0,1,0],[1,0,1,0],[1,0,2,0]]})");
    Player q;
    q.rate = 44100;
    const auto echo = q.play(*feedback, 32, 37, 88200 - 5, -1, true, 0, true);
    ok &= echo[16] > 0.7f && echo[8] == 0;
}

void rounds() {
    auto s = read(R"({"bars":1,"chosen":0,"things":[
        {"slot":0,"kind":"airbed","set":{"VOICE":0,"HOLD":0,"PUMP":0}},
        {"slot":1,"kind":"harp","x":60},{"slot":2,"kind":"fan","x":110}]})");
    Player p;
    auto first = p.play(*s, 96000, 37);
    // A strike on the downbeat reopens the valve from closed, even
    // though the preceding note was held right up to the boundary.
    p.play(*s, 1, 1, 96000);
    Report report;
    p.u.report(report);
    auto v = report.told[0] + 6;
    ok &= *std::max_element(v, v + 6) == 0;
    p.play(*s, 95999, 37, 96001, 60, true, -1);
    auto loop = p.play(*s, 96000, 37);
    compare("loop", 0, loop, first);
    // A held key across a continuous boundary must still have a voice.
    p.play(*s, 1, 1, 96000, 60, true, 2);
    p.u.report(report);
    ok &= *std::max_element(v, v + 6) > 0.1f;
    p.play(*s, 512, 128, 96001, 60, false);
    compare("from stopped", 128, p.play(*s, 96000, 128), first);
    p.u.reset();
    compare("new table", 128, p.play(*s, 96000, 128), first);

    const auto restrike = [&](int block) {
        Player player;
        player.play(*s, 48000, block);
        return player.play(*s, 54000, block, 48000, 60, true, 48000);
    };
    const auto again = restrike(37);
    continuity("restrike", again, 48000);
    compare("restrike", 512, restrike(512), again);

    auto wind = read(R"({"bars":1,"chosen":0,"things":[
        {"slot":0,"kind":"harp","x":65},{"slot":1,"kind":"fan"}]})");
    Player q;
    auto start = q.play(*wind, 96000, 512);
    compare("wind loop", 0, q.play(*wind, 96000, 37), start);
}
void pour() {
    auto s = harps(1);
    auto wet = harps(1);
    wet.grams = 20;
    Player p;
    p.play(s, 6400, 128, 0, -1, false);
    auto got = p.play(wet, 10000, 128, 0, 60, false);
    auto dry = Player().play(s, 10000, 128, 0, 60, false);
    auto want = Player().play(wet, 10000, 128, 0, 60, false);
    compare("poured", 20, got, want);
    std::printf("difference from dry %.7g\n", diff(got, dry));
    ok &= diff(got, dry) > 0.01f;
}
int main(int argc, char** argv) {
    std::setbuf(stdout, nullptr);
    const std::string mode = argc > 1 ? argv[1] : "short";
    if (mode == "high") {
        auto s = read(R"({"chosen":0,"things":[{"kind":"harp","slot":0,
            "set":{"PRESS":0,"SLIDE":0,"KEYS":100}}]})");
        Player p;
        p.rate = 44100;
        auto a = p.play(*s, 22050, 37, 0, 100);
        std::printf("MIDI 100 peak %.6g\n", peak(a, 0, 22050));
        ok &= peak(a, 0, 22050) > 0;
    } else {
        sympathy();
        rates();
        splits();
        ringing();
        blades();
        rounds();
        pour();
        stress(2, 0);
        if (mode == "stress") {
            for (int n = 3; n <= 12; ++n) stress(n, 0);
            for (int wood : {65, 100}) stress(12, wood);
        }
    }
    return !ok;
}
