// KEY ZONES (docs/STELLATE88.md section 59): the keys of MIDI in and of the screen's keyboard sent to tracks by range,
// channel and velocity. Checks: a song without zones routes as before (the track on the channel, a drum track's pads
// from C1, the selected track for a channel no track has); a split (each half its track, one moved an octave); a layer
// (two tracks on one range, one of them from a velocity up); a zone on one channel only; a drum zone's LOW key is pad 1;
// a key no zone takes goes where it went before; a key held while the zones change comes up on the track it went to
// (it does not hang); the sustain pedal reaches only the zones with PEDAL on; the screen's keys play as channel 1, and
// without a zone on the track they name; a take records into every track a key plays; a note lands at its sample.
#include "../src/stellate88/Studio.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <string>
#include <tuple>
#include <vector>

using namespace s88;

namespace {
int failures = 0;
void check(bool ok, const std::string& what) {
    std::printf("%s %s\n", ok ? "ok  " : "FAIL", what.c_str());
    if (!ok) ++failures;
}
constexpr double SR = 48000;
constexpr int BLOCK = 256;

struct Rig {
    Studio studio;
    std::vector<float> L = std::vector<float>(BLOCK), R = std::vector<float>(BLOCK);
    std::vector<std::vector<float>> outs = std::vector<std::vector<float>>(2 * numTracks, std::vector<float>(BLOCK));
    float* op[2 * numTracks] {};
    double energy[numTracks] {};
    Rig() { studio.prepare(SR, BLOCK); for (int i = 0; i < 2 * numTracks; ++i) op[i] = outs[size_t(i)].data(); }
    Engine& e() { return studio.engine(); }
    // n blocks, MIDI at the first; each track's energy over them
    void run(int blocks, const std::vector<MidiEvent>& midi = {}) {
        for (auto& x : energy) x = 0;
        for (int b = 0; b < blocks; ++b) {
            e().process(L.data(), R.data(), op, BLOCK, b == 0 && !midi.empty() ? midi.data() : nullptr, b == 0 ? int(midi.size()) : 0);
            for (int t = 0; t < numTracks; ++t) for (int i = 0; i < BLOCK; ++i) energy[t] += double(outs[size_t(2 * t)][size_t(i)]) * outs[size_t(2 * t)][size_t(i)];
        }
    }
    bool sounds(int t) const { return energy[t] > 0.05; } // (a held tone: about 27 over the 4 blocks)
    void settle() { run(24); run(4); } // (the releases over: the last 4 blocks measured)
};

MidiEvent on(int ch, int key, int vel, int at = 0) { MidiEvent m; m.offset = at; m.status = uint8_t(0x90 | (ch - 1)); m.d1 = uint8_t(key); m.d2 = uint8_t(vel); return m; }
MidiEvent off(int ch, int key, int at = 0) { MidiEvent m; m.offset = at; m.status = uint8_t(0x80 | (ch - 1)); m.d1 = uint8_t(key); m.d2 = 64; return m; }
MidiEvent cc(int ch, int c, int v) { MidiEvent m; m.status = uint8_t(0xB0 | (ch - 1)); m.d1 = uint8_t(c); m.d2 = uint8_t(v); return m; }

// a held tone (it sounds until let go, then dies in 30 ms)
const std::string tone = "{\"name\":\"T\",\"algo\":11,\"filter\":0,\"level\":90,\"ops\":[{\"type\":\"OSC\",\"wave\":0,\"level\":100,\"env\":{\"a\":0,\"d\":10,\"s\":100,\"r\":30}}]}";
const std::string pad = "{\"name\":\"P\",\"algo\":11,\"filter\":0,\"level\":90,\"note\":60,\"ops\":[{\"type\":\"OSC\",\"wave\":0,\"level\":100,\"env\":{\"a\":0,\"d\":60,\"s\":0,\"r\":30}}]}";
std::string kit() { std::string k = "["; for (int i = 0; i < 8; ++i) k += (i ? "," : "") + pad; return k + "]"; }
// DRUMS on channel 1, BASS on 2, LEAD on 3, PAD on 4; zones as given (JSON, or none)
std::string song(const std::string& zones) {
    auto trk = [](const char* name, int mode, int ch) {
        return std::string("{\"name\":\"") + name + "\",\"mode\":" + std::to_string(mode) + ",\"midiCh\":" + std::to_string(ch) + ",\"level\":100,\"pan\":0,\"follow\":\"OFF\"," +
               (mode == 3 ? "\"kit\":" + kit() : "\"patch\":" + tone) + ",\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[]}]}";
    };
    return "{\"v\":4,\"name\":\"Z\",\"bpm\":120,\"swing\":50,\"key\":0,\"scale\":\"MINOR\",\"master\":80,\"tracks\":[" + trk("DRUMS", 3, 1) + "," + trk("BASS", 0, 2) + "," +
           trk("LEAD", 0, 3) + "," + trk("PAD", 0, 4) + "],\"scenes\":[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[0,0,0,0]}],\"sections\":[{\"scene\":\"s1\",\"bars\":4}]," +
           "\"fx\":[{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}],\"mix\":{\"glue\":0,\"tape\":0,\"limiter\":0,\"monoBass\":0}" + (zones.empty() ? "" : ",\"zones\":" + zones) + "}";
}
// the split: BASS below C4 on channel 1 (an octave down, no pedal), LEAD from C4 on any channel, PAD layered over it
// from velocity 100, DRUMS on channel 10 from C1 (36 the kick, pad 1)
const std::string SPLIT = "[{\"t\":1,\"lo\":0,\"hi\":59,\"ch\":1,\"tr\":-12,\"pedal\":0},{\"t\":2,\"lo\":60,\"hi\":127},{\"t\":3,\"lo\":60,\"hi\":127,\"vlo\":100},{\"t\":0,\"lo\":36,\"hi\":43,\"ch\":10}]";

using Hit = std::tuple<int, int>; // (track, note)
std::vector<Hit> hits(Rig& rig, const std::vector<MidiEvent>& midi) {
    std::vector<NoteLogEntry> log;
    log.reserve(64);
    rig.e().noteLog = &log;
    rig.run(2, midi);
    rig.e().noteLog = nullptr;
    std::vector<Hit> out;
    for (const auto& x : log) out.emplace_back(x.t, x.n);
    std::sort(out.begin(), out.end());
    return out;
}
void reset(Rig& rig, const std::string& s) {
    rig.studio.setSong(s);
    rig.studio.command({ Command::AllOff });
    rig.run(40);
    rig.studio.idle();
}
} // namespace

int main() {
    Rig rig;
    // ---------------------------------------------------------------- no zones: as before
    reset(rig, song(""));
    check(hits(rig, { on(2, 60, 100) }) == std::vector<Hit>({ { 1, 60 } }), "no zones: channel 2 plays the track on it");
    check(hits(rig, { on(1, 38, 100) }) == std::vector<Hit>({ { 0, 2 } }), "no zones: channel 1 a drum track's pads, from C1 (38: pad 3)");
    check(hits(rig, { on(9, 64, 100) }) == std::vector<Hit>({ { 0, 4 } }), "no zones: a channel no track has plays the selected track");
    rig.run(1, { off(2, 60), off(1, 38), off(9, 64) });

    // ---------------------------------------------------------------- a split, a layer, a channel
    reset(rig, song(SPLIT));
    check(hits(rig, { on(1, 48, 90) }) == std::vector<Hit>({ { 1, 36 } }), "split: C3 on the left plays BASS, an octave down");
    check(hits(rig, { on(1, 72, 90) }) == std::vector<Hit>({ { 2, 72 } }), "split: C5 on the right plays LEAD (softer than PAD's velocity)");
    check(hits(rig, { on(1, 74, 110) }) == std::vector<Hit>({ { 2, 74 }, { 3, 74 } }), "layer: struck harder, LEAD and PAD together");
    check(hits(rig, { on(10, 38, 100) }) == std::vector<Hit>({ { 0, 2 } }), "channel 10: the drum zone, its LOW key pad 1 (38: pad 3)");
    check(hits(rig, { on(5, 40, 100) }) == std::vector<Hit>({ { 0, 4 } }), "a key no zone takes (channel 5, below LEAD; BASS is channel 1's): where it went before (the selected track, DRUMS: 40 is pad 5)");
    rig.run(4, { off(1, 48), off(1, 72), off(1, 74), off(10, 38), off(5, 40) });
    rig.settle();
    check(!rig.sounds(1) && !rig.sounds(2) && !rig.sounds(3), "every key up: every track silent");

    // ---------------------------------------------------------------- held while the zones change
    reset(rig, song(SPLIT));
    rig.run(4, { on(1, 72, 90) });
    check(rig.sounds(2), "LEAD holds C5");
    rig.studio.setSong(song("")); // the zones gone: channel 1 is DRUMS' now
    rig.run(4);
    check(rig.sounds(2), "the zones gone, C5 still held on LEAD");
    rig.run(4, { off(1, 72) });
    rig.settle();
    check(!rig.sounds(2), "let go: it comes up on LEAD, where it went down (it does not hang)");
    reset(rig, song(""));
    rig.run(2, { on(1, 72, 90) });
    rig.studio.setSong(song(SPLIT));
    rig.run(2, { off(1, 72) });
    rig.settle();
    check(!rig.sounds(0) && !rig.sounds(2), "and the other way: down before the zones came, up on the track it played");

    // ---------------------------------------------------------------- the pedal, by zone
    reset(rig, song(SPLIT));
    rig.run(2, { on(1, 48, 90), on(1, 72, 90) });
    rig.run(2, { cc(1, 64, 127) });
    rig.run(2, { off(1, 48), off(1, 72) });
    rig.settle();
    check(!rig.sounds(1) && rig.sounds(2), "the pedal down: LEAD (PEDAL on) held, BASS (PEDAL off) let go");
    rig.run(2, { cc(1, 64, 0) });
    rig.settle();
    check(!rig.sounds(2), "the pedal up: LEAD let go");

    // ---------------------------------------------------------------- the screen's keys
    reset(rig, song(SPLIT));
    auto key = [&](int n, int vel, int fallback) { Command c; c.type = Command::KeyIn; c.a = fallback; c.b = n; c.c = vel; c.d = 64; rig.studio.command(c); };
    {
        std::vector<NoteLogEntry> log;
        log.reserve(16);
        rig.e().noteLog = &log;
        key(48, 100, 3); rig.run(1);
        key(80, 110, 3); rig.run(1);
        rig.e().noteLog = nullptr;
        std::vector<Hit> got;
        for (const auto& x : log) got.emplace_back(x.t, x.n);
        check(got == std::vector<Hit>({ { 1, 36 }, { 2, 80 }, { 3, 80 } }), "the screen's keys play as channel 1: BASS on the left, LEAD and PAD on the right");
        key(48, 0, 3); key(80, 0, 3); rig.settle();
        check(!rig.sounds(1) && !rig.sounds(2) && !rig.sounds(3), "and come up where they went");
    }
    reset(rig, song(""));
    {
        std::vector<NoteLogEntry> log;
        log.reserve(16);
        rig.e().noteLog = &log;
        key(50, 100, 2); rig.run(1);
        key(38, 100, 0); rig.run(1);
        rig.e().noteLog = nullptr;
        check(log.size() == 2 && log[0].t == 2 && log[0].n == 50 && log[1].t == 0 && log[1].n == 2, "no zones: the screen's keys play the track they name (a drum track's pads from C1)");
        key(50, 0, 2); key(38, 0, 0); rig.settle();
        check(!rig.sounds(2), "and come up there");
    }

    // ---------------------------------------------------------------- a take: into each track a key plays
    reset(rig, song(SPLIT));
    {
        rig.studio.setTransport(0, 1, 0, 100);
        rig.studio.command({ Command::Play });
        rig.run(2);
        RecordEvent e;
        while (rig.e().popRecord(e)) {}
        rig.run(2, { on(1, 50, 90), on(1, 76, 110) });
        rig.run(16, { off(1, 50), off(1, 76) });
        std::vector<Hit> ons, offs;
        while (rig.e().popRecord(e)) if (e.prog < 0) (e.on ? ons : offs).emplace_back(e.t, e.n);
        std::sort(ons.begin(), ons.end());
        std::sort(offs.begin(), offs.end());
        check(ons == std::vector<Hit>({ { 1, 38 }, { 2, 76 }, { 3, 76 } }), "recording: BASS takes the left hand's note, LEAD and PAD the layered one");
        check(offs == ons, "and each its length");
        rig.studio.command({ Command::Stop });
        rig.studio.setTransport(0, 0, 0, 100);
        rig.run(4);
    }

    // ---------------------------------------------------------------- at its sample
    reset(rig, song(SPLIT));
    {
        rig.run(1, { on(1, 72, 90, 200) });
        int first = -1;
        for (int i = 0; i < BLOCK && first < 0; ++i) if (std::fabs(rig.outs[4][size_t(i)]) > 1e-4f) first = i;
        check(first >= 200 && first < 210, "a zone's note starts at its MIDI event's sample (" + std::to_string(first) + ")");
    }

    std::printf(failures ? "%d FAILED\n" : "all passed\n", failures);
    return failures ? 1 : 0;
}
