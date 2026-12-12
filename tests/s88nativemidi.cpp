// The native machine's MIDI out (docs/STELLATE88.md 60.6; src/machine/MidiOut88.h), as the sound chips drive it
// (Snd88::render: the engine's block, then its MIDI out to the IO-88), without SDL or a MIDI library:
//   - a track's notes reach the destination its port is routed to, each stamped with the time its frame is heard;
//   - a port routed nowhere sends nothing; a port's offset moves its own (later, or earlier when negative);
//   - the clock goes to the ports it is set to;
//   - a drainer on another thread while the chips play: every message, in order; past the ring's room, counted and let go.
#include "../src/machine/MidiOut88.h"
#include "../src/stellate88/Studio.h"
#include <atomic>
#include <cmath>
#include <cstdio>
#include <string>
#include <thread>
#include <vector>

using namespace s88;
using s88m::MidiOut88;

namespace {
int failures = 0;
void check(bool ok, const std::string& what) {
    std::printf("%s %s\n", ok ? "ok  " : "FAIL", what.c_str());
    if (!ok) ++failures;
}
constexpr double SR = 48000;
constexpr int BLOCK = 256;
constexpr int64_t HEARD0 = 5000000000LL; // (the steady clock when the first frame is heard, ns)
constexpr long STEP = long(SR * 60 / 120 / 4);

struct Sent { std::string dest; int n; uint8_t b[3]; int64_t ns; };

const std::string tone = "{\"name\":\"T\",\"algo\":11,\"filter\":0,\"level\":90,\"ops\":[{\"type\":\"OSC\",\"wave\":0,\"level\":100,\"env\":{\"a\":0,\"d\":10,\"s\":100,\"r\":30}}]}";
// LEAD on port 2 (C4 at step 0, E4 at step 4), BASS on port 3 (A2 at step 0)
std::string song() {
    auto track = [](const char* name, const char* out, const char* notes) {
        return std::string("{\"name\":\"") + name + "\",\"mode\":0,\"level\":100,\"pan\":0,\"follow\":\"OFF\"," + out + "\"patch\":" + tone + ",\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[" + notes + "]}]}";
    };
    return "{\"v\":3,\"name\":\"O\",\"bpm\":120,\"swing\":50,\"key\":0,\"scale\":\"MINOR\",\"master\":80,\"tracks\":[" +
           track("LEAD", "\"midiPort\":2,\"midiOutCh\":1,", "{\"s\":0,\"n\":60,\"l\":2,\"v\":100,\"p\":100},{\"s\":4,\"n\":64,\"l\":1,\"v\":90,\"p\":100}") + "," +
           track("BASS", "\"midiPort\":3,\"midiOutCh\":2,", "{\"s\":0,\"n\":45,\"l\":2,\"v\":100,\"p\":100}") +
           "],\"scenes\":[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[0,0]}],\"sections\":[{\"scene\":\"s1\",\"bars\":4}],"
           "\"fx\":[{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}]}";
}

// the sound chips: `blocks` of the song from PLAY, each block's MIDI out to the IO-88 as Snd88::render hands it over
void chips(Studio& studio, MidiOut88& out, int blocks, long& frame) {
    Engine& e = studio.engine();
    std::vector<float> L(BLOCK), R(BLOCK);
    for (int b = 0; b < blocks; ++b) {
        e.process(L.data(), R.data(), nullptr, BLOCK);
        const Engine::MidiOut* ev = nullptr;
        const int k = e.midiOut(ev);
        int off[4];
        for (int p = 0; p < 4; ++p) off[p] = e.outOffsetMs[p].load();
        if (k > 0) out.block(ev, k, HEARD0 + int64_t(double(frame) * 1e9 / SR), SR, off);
        frame += BLOCK;
    }
}
std::vector<Sent> drain(MidiOut88& out) {
    std::vector<Sent> got;
    out.drain([&](const std::string& d, const uint8_t* b, int n, int64_t ns) { got.push_back({ d, n, { b[0], b[1], b[2] }, ns }); });
    return got;
}
const Sent* find(const std::vector<Sent>& v, uint8_t status, uint8_t key) {
    for (const auto& s : v) if (s.b[0] == status && (key == 0 || s.b[1] == key)) return &s;
    return nullptr;
}
int64_t nsAt(long frame) { return HEARD0 + int64_t(double(frame) * 1e9 / SR + 0.5); }
} // namespace

int main() {
    // ---------------------------------------------------------------- routed, stamped, the unrouted let go
    {
        Studio studio;
        studio.prepare(SR, BLOCK);
        studio.setSong(song());
        studio.setTransport(0, 0, 0, 100);
        MidiOut88 out;
        out.route(1, "SYNTH B"); // (port B: LEAD; port C, BASS's, goes nowhere)
        check(out.routeOf(1) == "SYNTH B" && out.routeOf(2).empty(), "port B routed to a destination by name, port C to none");
        long frame = 0;
        studio.engine().command({ Command::Play });
        chips(studio, out, int(5 * STEP / BLOCK) + 2, frame);
        const std::vector<Sent> got = drain(out);
        const Sent* c4 = find(got, 0x90, 60);
        const Sent* e4 = find(got, 0x90, 64);
        check(c4 && c4->dest == "SYNTH B" && c4->n == 3 && c4->b[2] == 100, "LEAD's C4 to SYNTH B, its velocity");
        check(c4 && c4->ns == nsAt(0), "stamped with the time its frame is heard (" + std::to_string(c4 ? c4->ns - HEARD0 : -1) + " ns after the first)");
        check(e4 && std::llabs(e4->ns - nsAt(4 * STEP)) <= int64_t(1e9 / SR) + 1, "E4, four steps on, 0.5 s later (to the frame) (" + std::to_string(e4 ? double(e4->ns - HEARD0) / 1e9 : -1) + " s)");
        check(find(got, 0x80, 60) != nullptr, "and C4's note off");
        check(find(got, 0x91, 45) == nullptr, "BASS on port C, routed nowhere: nothing sent");
        bool order = true;
        for (size_t i = 1; i < got.size(); ++i) order = order && got[i].ns >= got[i - 1].ns;
        check(order, "in the order of their times");
        check(drain(out).empty(), "drained: nothing waits");
    }
    // ---------------------------------------------------------------- the offsets; the clock to its ports
    {
        Studio studio;
        studio.prepare(SR, BLOCK);
        studio.setSong(song());
        studio.setTransport(0, 0, 0, 100);
        Engine& e = studio.engine();
        e.outOffsetMs[1] = 10; e.outOffsetMs[2] = -5;
        e.clockOutMask = 1; // (the clock to port A)
        MidiOut88 out;
        out.route(0, "CLOCK"); out.route(1, "SYNTH B"); out.route(2, "SYNTH C");
        long frame = 0;
        e.command({ Command::Play });
        chips(studio, out, int(STEP / BLOCK) + 2, frame);
        const std::vector<Sent> got = drain(out);
        const Sent* c4 = find(got, 0x90, 60);
        const Sent* a2 = find(got, 0x91, 45);
        check(c4 && c4->ns == nsAt(0) + 10000000, "port B 10 ms later: its note 10 ms after it is heard");
        check(a2 && a2->dest == "SYNTH C" && a2->ns == nsAt(0) - 5000000, "port C -5 ms: 5 ms early");
        const Sent* start = find(got, 0xFA, 0);
        int ticks = 0;
        for (const auto& s : got) if (s.b[0] == 0xF8) { ++ticks; if (s.dest != "CLOCK") ticks = -1000; }
        check(start && start->dest == "CLOCK" && start->n == 1, "the clock's start to port A's destination");
        check(ticks >= 6, "and its ticks there alone (" + std::to_string(ticks) + " in a step and more: 6 a step)");
    }
    // ---------------------------------------------------------------- a drainer on its own thread; the ring's room
    {
        MidiOut88 out;
        out.route(0, "D");
        std::atomic<bool> run { true };
        std::vector<int> seen;
        std::thread t([&] {
            while (run.load()) { out.drain([&](const std::string&, const uint8_t* b, int, int64_t) { seen.push_back(b[1] | b[2] << 7); }); std::this_thread::yield(); }
            out.drain([&](const std::string&, const uint8_t* b, int, int64_t) { seen.push_back(b[1] | b[2] << 7); });
        });
        const int offs[4] = {};
        int made = 0;
        for (int blk = 0; blk < 400; ++blk) {
            Engine::MidiOut ev[32];
            for (int i = 0; i < 32; ++i) { ev[i].offset = i; ev[i].port = 1; ev[i].n = 3; ev[i].b[0] = 0x90; ev[i].b[1] = uint8_t(made & 127); ev[i].b[2] = uint8_t((made >> 7) & 127); ++made; }
            out.block(ev, 32, int64_t(blk) * 1000000, SR, offs);
            while (out.dropped() == 0 && seen.size() + MidiOut88::kSize / 2 < size_t(made)) std::this_thread::yield(); // (a slow drainer, not a stopped one)
        }
        run = false;
        t.join();
        bool order = seen.size() == size_t(made);
        for (size_t i = 0; i < seen.size() && order; ++i) order = seen[i] == int(i & 16383);
        check(order && out.dropped() == 0, "12800 messages through the ring to a drainer on its own thread, every one in order");
        MidiOut88 full;
        Engine::MidiOut ev[64];
        for (auto& x : ev) { x.port = 1; x.n = 1; x.b[0] = 0xF8; }
        for (uint32_t k = 0; k < MidiOut88::kSize / 64 + 2; ++k) full.block(ev, 64, 0, SR, offs);
        check(full.dropped() == 128, "past the ring's room, with no one draining: the rest counted and let go (" + std::to_string(full.dropped()) + ")");
    }
    std::printf(failures ? "\n%d FAILED\n" : "\nALL PASSED\n", failures);
    return failures ? 1 : 0;
}
