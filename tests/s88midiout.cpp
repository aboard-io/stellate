// MIDI out (docs/STELLATE88.md section 60): what a track plays goes to its port and channel, a note's length its
// note-off, a drum track's pads from C1; LOCAL OFF sends the notes and sounds nothing; a track with no port sends
// nothing; MIDI in's bend reaches the port; the clock: a start and 24 ticks a beat at their frames, a stop, the song
// position and a continue where the host's clock jumps, the same ticks from a block too long for one piece.
#include "../src/stellate88/Studio.h"
#include "../src/stellate88/MidiQueue.h"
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
constexpr int BLOCK = 256;

struct Ev { long at; int port, n; uint8_t b[3]; };

struct Rig {
    Studio studio;
    std::vector<float> L = std::vector<float>(4096), R = std::vector<float>(4096);
    std::vector<std::vector<float>> outs = std::vector<std::vector<float>>(2 * numTracks, std::vector<float>(4096));
    float* op[2 * numTracks] {};
    double energy[numTracks] {};
    long frame = 0;
    std::vector<Ev> got;
    Rig() { studio.prepare(SR, BLOCK); for (int i = 0; i < 2 * numTracks; ++i) op[i] = outs[size_t(i)].data(); }
    Engine& e() { return studio.engine(); }
    void run(int blocks, int n = BLOCK, const std::vector<MidiEvent>& midi = {}) {
        for (int b = 0; b < blocks; ++b) {
            e().process(L.data(), R.data(), op, n, b == 0 && !midi.empty() ? midi.data() : nullptr, b == 0 ? int(midi.size()) : 0);
            const Engine::MidiOut* ev = nullptr;
            const int k = e().midiOut(ev);
            for (int i = 0; i < k; ++i) got.push_back({ frame + ev[i].offset, ev[i].port, ev[i].n, { ev[i].b[0], ev[i].b[1], ev[i].b[2] } });
            for (int t = 0; t < numTracks; ++t) for (int i = 0; i < n; ++i) energy[t] += double(outs[size_t(2 * t)][size_t(i)]) * outs[size_t(2 * t)][size_t(i)];
            frame += n;
        }
    }
    std::vector<Ev> of(uint8_t status) const { std::vector<Ev> r; for (const auto& x : got) if (x.b[0] == status) r.push_back(x); return r; }
};

const std::string tone = "{\"name\":\"T\",\"algo\":11,\"filter\":0,\"level\":90,\"ops\":[{\"type\":\"OSC\",\"wave\":0,\"level\":100,\"env\":{\"a\":0,\"d\":10,\"s\":100,\"r\":30}}]}";
const std::string pad = "{\"name\":\"P\",\"algo\":11,\"filter\":0,\"level\":90,\"note\":60,\"ops\":[{\"type\":\"OSC\",\"wave\":0,\"level\":100,\"env\":{\"a\":0,\"d\":60,\"s\":0,\"r\":30}}]}";
std::string kit() { std::string k = "["; for (int i = 0; i < 8; ++i) k += (i ? "," : "") + pad; return k + "]"; }
// LEAD: C4 for two steps at step 0, E4 at step 4; DRUMS: pad 2 at step 0. outs: LEAD's and DRUMS' MIDI out fields
std::string song(const std::string& leadOut, const std::string& drumOut) {
    return "{\"v\":5,\"name\":\"O\",\"bpm\":120,\"swing\":50,\"key\":0,\"scale\":\"MINOR\",\"master\":80,\"tracks\":["
           "{\"name\":\"LEAD\",\"mode\":0,\"midiCh\":1,\"level\":100,\"pan\":0,\"follow\":\"OFF\"," + leadOut + "\"patch\":" + tone +
           ",\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[{\"s\":0,\"n\":60,\"l\":2,\"v\":100,\"p\":100},{\"s\":4,\"n\":64,\"l\":1,\"v\":90,\"p\":100}]}]},"
           "{\"name\":\"DRUMS\",\"mode\":3,\"midiCh\":10,\"level\":100,\"pan\":0,\"follow\":\"OFF\"," + drumOut + "\"kit\":" + kit() +
           ",\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[{\"s\":0,\"n\":2,\"l\":1,\"v\":120,\"p\":100}]}]}],"
           "\"scenes\":[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[0,0]}],\"sections\":[{\"scene\":\"s1\",\"bars\":4}],"
           "\"buses\":[],\"mix\":{\"glue\":0,\"tape\":0,\"limiter\":0,\"monoBass\":0}}";
}
constexpr long STEP = long(SR * 60 / 120 / 4); // a sixteenth at 120: 6000 frames
} // namespace

template<size_t N>
static void overflow() {
    ExternalMidiMsg events[N] {};
    int n = 0;
    for (int i = 0; i < int(N); ++i) queueExternal(events, n, ExternalMidiMsg{i, 0x93, 60, 100});
    queueExternal(events, n, ExternalMidiMsg{1100, 0x83, 60, 20});
    queueExternal(events, n, ExternalMidiMsg{1100, 0x93, 61, 0});
    queueExternal(events, n, ExternalMidiMsg{1101, 0xb3, 64, 0});
    queueExternal(events, n, ExternalMidiMsg{1102, 0x93, 60, 100});
    check(n == int(N) && events[N-4].offset == int(N)-4 && events[N-3].status == 0x83 &&
          events[N-2].d1 == 61 && events[N-2].d2 == 0 && events[N-1].d1 == 64,
          "releases survive a full queue in order at " + std::to_string(N));
    for (int i = 0; i < int(N); ++i) queueExternal(events, n, ExternalMidiMsg{1200, 0x81, 51, 0});
    queueExternal(events, n, ExternalMidiMsg{1201, 0x89, 59, 0});
    check(n == int(N) && events[N-1].status == 0x89, "a flood of offs cannot starve another channel");
}

int main() {
    overflow<256>();
    overflow<1024>();
    // ---- the notes: LEAD on port A channel 5, DRUMS on port B channel 10, both sounding
    {
        Rig r;
        check(r.studio.setSong(song("\"midiPort\":1,\"midiOutCh\":5,", "\"midiPort\":2,\"midiOutCh\":10,")), "the song");
        r.studio.idle();
        r.studio.command({ Command::Play });
        r.run(int(8 * STEP / BLOCK));
        const auto ons = r.of(0x94), offs = r.of(0x84);
        check(ons.size() == 2 && ons[0].b[1] == 60 && ons[0].b[2] == 100 && ons[1].b[1] == 64 && ons[1].b[2] == 90 && ons[0].port == 1, "LEAD's notes: on port A, channel 5, their keys and velocities");
        check(!ons.empty() && ons[0].at < 4 && ons.size() == 2 && std::labs(ons[1].at - 4 * STEP) < 4, "each at its frame: step 0 and step 4");
        check(offs.size() >= 1 && offs[0].b[1] == 60 && std::labs(offs[0].at - 2 * STEP) < 300, "C4's note-off two steps on: its length");
        const auto dr = r.of(0x99);
        check(dr.size() == 1 && dr[0].b[1] == 38 && dr[0].port == 2, "DRUMS' pad 3 as D1 (38), port B channel 10");
        check(r.energy[0] > 0.05, "LOCAL on: LEAD sounds as well");
        r.studio.command({ Command::Stop });
        r.run(1);
        bool hung = false;
        for (int k = 0; k < 128; ++k) {
            int bal = 0;
            for (const auto& x : r.got) if ((x.b[0] & 0xE0) == 0x80 && x.b[1] == k) bal += (x.b[0] & 0xF0) == 0x90 ? 1 : -1;
            hung = hung || bal > 0;
        }
        check(!hung, "STOP: every note sent is let go");
    }
    {
        Rig r;
        r.studio.setSong(song("\"midiPort\":1,\"midiOutCh\":5,", ""), true);
        r.studio.command({ Command::Play });
        r.run(1, BLOCK, {{0,144,72,100}});
        r.studio.command({ Command::Stop });
        r.run(1);
        auto offs = r.of(0x84);
        check(offs.size() == 1 && offs[0].b[1] == 60, "Stop leaves the player's MIDI output key down");
        r.run(1, BLOCK, {{0,128,72,64}});
        offs = r.of(0x84);
        check(offs.size() == 2 && offs[1].b[1] == 72, "the release after Stop reaches its port");
    }
    // ---- the same gear, whatever the song does: every key that goes down comes up
    {
        const auto down = [](const Rig& r, uint8_t ch) { std::vector<int> k(128, 0); for (const auto& x : r.got) if ((x.b[0] & 0xE0) == 0x80 && (x.b[0] & 15) == ch) k[x.b[1]] += (x.b[0] & 0xF0) == 0x90 ? 1 : -1; int n = 0; for (int v : k) n += v > 0; return n; };
        const auto two = [&](const std::string& a, const std::string& b, int mode = 0) {
            return "{\"v\":5,\"bpm\":120,\"swing\":50,\"tracks\":[{\"name\":\"A\",\"mode\":" + std::to_string(mode) + ",\"level\":100,\"midiPort\":1,\"midiOutCh\":1," + a + "\"patch\":" + tone + ",\"kit\":" + kit() +
                   ",\"patterns\":[{\"name\":\"A\",\"len\":64,\"notes\":[{\"s\":0,\"n\":60,\"l\":40,\"v\":100}]}]},{\"name\":\"B\",\"mode\":0,\"level\":100," + b + "\"patch\":" + tone + ",\"patterns\":[{\"name\":\"A\",\"len\":64,\"notes\":[]}]}],"
                   "\"scenes\":[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[0,0]}],\"sections\":[{\"scene\":\"s1\",\"bars\":4}],\"buses\":[],\"mix\":{\"glue\":0,\"tape\":0,\"limiter\":0,\"monoBass\":0}}";
        };
        for (int how = 0; how < 3; ++how) {
            Rig r;
            r.studio.setSong(two("", "\"midiPort\":2,\"midiOutCh\":2,"));
            r.studio.idle();
            r.studio.setTransport(1, 0, 0, -1);
            r.studio.command({ Command::Play });
            r.run(int(8 * STEP / BLOCK));
            check(down(r, 0) == 1, "a long note, down");
            bool read = false;
            const Json next = Json::parse(two(how == 1 ? "\"playsInto\":1," : "", "\"midiPort\":2,\"midiOutCh\":2,", how == 2 ? 3 : 0), &read);
            r.studio.replaceSong(next);
            r.studio.idle();
            r.run(int(44 * STEP / BLOCK));
            check(read && down(r, 0) == 0, how == 0 ? "a song in its place: it comes up" : how == 1 ? "its track now plays into another: it comes up where it went down" : "its track is now drums: it comes up");
            if (how == 2) check(r.e().status().heldNotes[0][0] == 0, "and its voice does not hang");
        }
    }
    // ---- a hat: the closed one chokes the open one here and on the gear, and a pad's key comes up by itself
    {
        for (const std::string& local : { std::string(), std::string("\"midiLocal\":0,") }) {
            std::string s = song("", "\"midiPort\":2,\"midiOutCh\":10," + local);
            for (int i = 0, at = 0; i < 2; ++i) { at = int(s.find("\"note\":60", size_t(at))); s.insert(size_t(at), "\"choke\":1,"); at += 20; }
            const std::string hit = "{\"s\":0,\"n\":2,\"l\":1,\"v\":120,\"p\":100}";
            s.replace(s.find(hit), hit.size(), "{\"s\":0,\"n\":0,\"l\":6,\"v\":120},{\"s\":2,\"n\":1,\"l\":1,\"v\":120},{\"s\":8,\"n\":3,\"l\":1,\"v\":120}");
            Rig r;
            r.studio.setSong(s);
            r.studio.idle();
            r.studio.command({ Command::Play });
            r.run(int(12 * STEP / BLOCK));
            const auto on = r.of(0x99), off = r.of(0x89);
            check(on.size() == 3 && !off.empty() && off[0].b[1] == on[0].b[1] && std::labs(off[0].at - on[1].at) < 3, "the open hat's key comes up as the closed one goes down" + std::string(local.empty() ? "" : ", LOCAL off"));
            check(off.size() == 3 && off[2].b[1] == on[2].b[1] && std::labs(off[2].at - 9 * STEP) < 300, "and every pad's when its note ends");
        }
    }
    // ---- a key's strokes one over another: it comes up on the gear when the last of them has ended, whatever our own voices do
    {
        const auto keys = [](const Rig& r) { std::string s; for (const auto& x : r.got) if ((x.b[0] & 0xE0) == 0x80 && x.b[1] == 60) s += ((x.b[0] & 0xF0) == 0x90 ? " down" : " up") + std::to_string(std::lround(double(x.at) / STEP)); return s; };
        const auto one = [&](const std::string& more, const std::string& patch, const std::string& pattern) {
            return "{\"v\":5,\"bpm\":120,\"swing\":50,\"tracks\":[{\"name\":\"A\",\"mode\":0,\"level\":100,\"follow\":\"OFF\",\"midiPort\":1,\"midiOutCh\":1," + more + "\"patch\":" + patch + ",\"patterns\":[{\"name\":\"A\",\"len\":32," + pattern + "}]}],"
                   "\"scenes\":[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[0]}],\"sections\":[{\"scene\":\"s1\",\"bars\":2}],\"buses\":[],\"mix\":{\"glue\":0,\"tape\":0,\"limiter\":0,\"monoBass\":0}}";
        };
        const auto played = [&](const std::string& text, double steps) { Rig r; check(r.studio.setSong(text), "the song"); r.studio.idle(); r.studio.command({ Command::Play }); r.run(int(steps * STEP / BLOCK)); return keys(r); };
        // a piano under the pedal: the first C's string still rings when the second is let go
        std::string pedal;
        for (int k = 0; k < 32; ++k) pedal += (k ? "," : "") + std::string(k < 10 ? "127" : "0");
        const std::string PIANO = "{\"name\":\"P\",\"algo\":11,\"filter\":0,\"level\":90,\"ops\":[{\"type\":\"PIANO\",\"wave\":0,\"level\":100,\"env\":{\"a\":0,\"d\":3000,\"s\":100,\"r\":60}}]}";
        const std::string wet = played(one("", PIANO, "\"notes\":[{\"s\":0,\"n\":60,\"l\":2,\"v\":100},{\"s\":4,\"n\":60,\"l\":2,\"v\":100}],\"lanes\":[{\"dst\":\"SUSTAIN PEDAL\",\"vals\":[" + pedal + "]}]"), 14);
        check(wet == " down0 up2 down4 up6", "under the pedal a key struck twice comes up twice:" + wet);
        // two free notes of one key, the second inside the first: our voices, or none (LOCAL OFF)
        const std::string FREE = "\"free\":1,\"freeKind\":\"MIDI\",\"timeBase\":\"SECONDS\",\"freeClips\":[{\"id\":\"f\",\"name\":\"F\",\"start\":0,\"dur\":3,\"rate\":1,\"notes\":[{\"t\":0.25,\"dur\":1,\"pitch\":60,\"vel\":100},{\"t\":0.5,\"dur\":0.25,\"pitch\":60,\"vel\":100}]}],";
        for (const std::string& local : { std::string(), std::string("\"midiLocal\":0,") }) {
            const std::string nest = played(one(FREE + local, tone, "\"notes\":[]"), 14);
            check(nest == " down2 up4 down4 up10", "a free note inside another of its key leaves it down" + std::string(local.empty() ? ":" : ", LOCAL OFF:") + nest);
            // and a written one inside another is the end of it, here and there alike
            const std::string cut = played(one(local, tone, "\"notes\":[{\"s\":0,\"n\":60,\"l\":8,\"v\":100},{\"s\":2,\"n\":60,\"l\":2,\"v\":100}]"), 14);
            check(cut == " down0 up2 down2 up4", "a written stroke ends the one before it" + std::string(local.empty() ? ":" : ", LOCAL OFF:") + cut);
        }
    }
    // ---- more notes at once than there is room for: some are not played, and none is left down
    for (int pads = 0; pads < 3; ++pads) { // (so that the last place of the queue falls on each part of a note)
        std::string notes;
        for (int n = 0; n < 12; ++n) for (int c = 0; c < 4; ++c) notes += (notes.empty() ? "" : ",") + std::string("{\"s\":0,\"n\":") + std::to_string(20 + n * 4 + c) + ",\"l\":0.9,\"r\":4,\"v\":100}";
        std::string hits;
        for (int i = 0; i < pads; ++i) hits += (i ? "," : "") + std::string("{\"s\":0,\"n\":") + std::to_string(i) + ",\"l\":1,\"v\":100}";
        std::string all = "{\"name\":\"D\",\"mode\":3,\"level\":10,\"kit\":" + kit() + ",\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[" + hits + "]}]}";
        for (int t = 1; t < numTracks; ++t) all += std::string(",{\"name\":\"T\",\"mode\":0,\"level\":10,\"midiPort\":1,\"midiOutCh\":") + std::to_string(t % 16 + 1)+ ",\"midiLocal\":0,\"patch\":" + tone + ",\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[" + notes + "]}]}";
        Rig r;
        r.studio.setSong("{\"v\":5,\"bpm\":120,\"swing\":50,\"tracks\":[" + all + "],\"scenes\":[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[" + [] { std::string p; for (int t = 0; t < numTracks; ++t) p += t ? ",0" : "0"; return p; }() + "]}],\"sections\":[{\"scene\":\"s1\",\"bars\":4}],\"buses\":[],\"limits\":{},\"mix\":{\"limiter\":0}}");
        r.studio.idle();
        r.studio.command({ Command::Play });
        r.run(int(12 * STEP / 32), 32);
        size_t ons = 0; int left = 0;
        std::vector<int> k(16 * 128, 0);
        for (const auto& x : r.got) if ((x.b[0] & 0xE0) == 0x80) { const bool d = (x.b[0] & 0xF0) == 0x90; ons += d; k[size_t((x.b[0] & 15) * 128 + x.b[1])] += d ? 1 : -1; }
        for (int v : k) left += v > 0;
        const size_t asked = size_t(numTracks - 1) * 48 * 4;
        std::printf("     %zu of %zu notes played, %d left down\n", ons, asked, left);
        check(ons > 500 && ons < asked && left == 0, "too many notes at once: every key that goes down comes up");
    }
    // ---- LOCAL OFF: the notes go out, the track is silent; a track with no port sends nothing
    {
        Rig r;
        r.studio.setSong(song("\"midiPort\":1,\"midiOutCh\":1,\"midiLocal\":0,", ""));
        r.studio.idle();
        r.studio.command({ Command::Play });
        r.run(int(6 * STEP / BLOCK));
        check(r.of(0x90).size() == 2, "LOCAL OFF: the notes go out");
        check(r.energy[0] < 1e-9, "LOCAL OFF: LEAD's own voice is silent");
        check(r.energy[1] > 0.01, "DRUMS (no port) sound as before");
        bool drums = false;
        for (const auto& x : r.got) drums = drums || (x.b[0] & 15) == 9;
        check(!drums, "a track with no port sends nothing");
    }
    // ---- MIDI in's bend reaches the track's port
    {
        Rig r;
        r.studio.setSong(song("\"midiPort\":3,\"midiOutCh\":2,", ""));
        r.studio.idle();
        r.run(1);
        MidiEvent b; b.status = 0xE0; b.d1 = 0; b.d2 = 96; // (channel 1: LEAD's)
        r.run(2, BLOCK, { b });
        const auto bs = r.of(0xE1);
        check(bs.size() == 1 && bs[0].port == 3 && bs[0].b[2] == 96 && bs[0].b[1] == 0, "MIDI in's bend goes out on port C, channel 2");
    }
    // ---- the clock: start, 24 a beat at their frames, stop
    {
        Rig r;
        r.studio.setSong(song("", ""));
        r.studio.idle();
        r.e().clockOutMask = 0b0101; // A and C
        r.run(2);
        check(r.got.empty(), "stopped: no clock");
        r.studio.command({ Command::Play });
        r.run(int(4 * STEP / BLOCK) + 1); // a beat and a little
        const auto st = r.of(0xFA), tk = r.of(0xF8);
        check(st.size() == 2 && st[0].at == 2 * BLOCK, "PLAY from the top: a start on A and C");
        std::vector<long> a;
        for (const auto& x : tk) if (x.port == 1) a.push_back(x.at);
        bool even = a.size() >= 24;
        for (size_t i = 1; i < a.size(); ++i) even = even && std::labs((a[i] - a[i - 1]) - 1000) <= 1;
        check(even && a[0] == 2 * BLOCK, "the ticks: from the start, one every 1000 frames (24 a beat at 120)");
        check(r.got.size() > 0 && r.got[0].b[0] == 0xFA, "the start before the first tick");
        r.studio.command({ Command::Stop });
        r.got.clear();
        r.run(2);
        check(r.of(0xFC).size() == 2 && r.of(0xF8).empty(), "STOP: a stop, no ticks");
    }
    // ---- the host's clock jumps: stop, song position, continue
    {
        Rig r;
        r.studio.setSong(song("", ""));
        r.studio.idle();
        r.e().clockOutMask = 1;
        double pos = 0;
        auto host = [&](int blocks) { for (int b = 0; b < blocks; ++b) { r.e().setHostClock(true, 120, pos); r.run(1); pos += BLOCK / double(STEP); } };
        host(4);
        r.got.clear();
        pos = 32; // (the host's loop, or a locate: bar 3)
        host(2);
        const auto sp = r.of(0xF2);
        check(r.of(0xFC).size() == 1 && sp.size() == 1 && sp[0].b[1] == 32 && sp[0].b[2] == 0 && r.of(0xFB).size() == 1, "a jump: stop, song position 32, continue");
        check(r.got.size() > 3 && r.got[0].b[0] == 0xFC && r.got[1].b[0] == 0xF2 && r.got[2].b[0] == 0xFB, "in that order");
    }
    // ---- a block longer than the engine's: its pieces' events at their frames in the whole
    {
        Rig r;
        r.studio.setSong(song("\"midiPort\":1,\"midiOutCh\":1,", ""));
        r.studio.idle();
        r.e().clockOutMask = 1;
        r.studio.command({ Command::Play });
        r.run(6, 1024);
        std::vector<long> a;
        for (const auto& x : r.of(0xF8)) a.push_back(x.at);
        bool even = a.size() == 7;
        for (size_t i = 1; i < a.size(); ++i) even = even && std::labs((a[i] - a[i - 1]) - 1000) <= 1;
        check(even, "1024-frame blocks in 256-frame pieces: the ticks still 1000 apart");
        bool sorted = true;
        for (size_t i = 1; i < r.got.size(); ++i) sorted = sorted && r.got[i].at >= r.got[i - 1].at;
        check(sorted, "the events in order");
    }
    // ---- pressure out: the channel's (from MIDI in's aftertouch on the track) and a key's, to the note it plays
    {
        Rig r;
        r.studio.setSong(song("\"midiPort\":3,\"midiOutCh\":2,", ""));
        r.studio.idle();
        r.run(1);
        MidiEvent on; on.status = 0x90; on.d1 = 60; on.d2 = 100;
        r.run(1, BLOCK, { on });
        MidiEvent cp; cp.status = 0xD0; cp.d1 = 80;
        MidiEvent pp; pp.status = 0xA0; pp.d1 = 60; pp.d2 = 70;
        r.run(2, BLOCK, { cp, pp });
        const auto cps = r.of(0xD1), pps = r.of(0xA1);
        check(cps.size() == 1 && cps[0].port == 3 && cps[0].b[1] == 80 && cps[0].n == 2, "channel pressure out: port C, channel 2, 80 (two bytes)");
        check(pps.size() == 1 && pps[0].b[1] == 60 && pps[0].b[2] == 70, "a key's pressure out, to the note it plays");
        r.run(2);
        check(r.of(0xD1).size() == 1, "... sent once, where it moved");
    }
    // ---- a zone's THRU: its keys as played (its transpose), on its port and its track's OUT channel; the pedal, pressure
    {
        Rig r;
        std::string sg = song("\"midiOutCh\":5,", "");
        sg.replace(sg.find("\"buses\""), 7, "\"zones\":[{\"t\":0,\"lo\":0,\"hi\":127,\"tr\":12,\"thru\":2},{\"t\":1,\"lo\":0,\"hi\":127}],\"buses\"");
        check(r.studio.setSong(sg), "a song with a THRU zone");
        r.studio.idle();
        r.run(1);
        MidiEvent on; on.status = 0x90; on.d1 = 60; on.d2 = 99;
        r.run(1, BLOCK, { on });
        const auto ons = r.of(0x94);
        check(ons.size() == 1 && ons[0].port == 2 && ons[0].b[1] == 72 && ons[0].b[2] == 99, "THRU: key 60 as played, up an octave by its zone, on port B channel 5");
        check(r.of(0x99).empty(), "... the zone without THRU sends nothing");
        MidiEvent ped; ped.status = 0xB0; ped.d1 = 64; ped.d2 = 127;
        MidiEvent cp; cp.status = 0xD0; cp.d1 = 50;
        MidiEvent pp; pp.status = 0xA0; pp.d1 = 60; pp.d2 = 40;
        r.run(1, BLOCK, { ped, cp, pp });
        const auto cc = r.of(0xB4), ch = r.of(0xD4), ap = r.of(0xA4);
        check(cc.size() == 1 && cc[0].b[1] == 64 && ch.size() == 1 && ch[0].b[1] == 50 && ap.size() == 1 && ap[0].b[1] == 72 && ap[0].b[2] == 40, "the pedal, the channel's pressure, the key's (to the key it sent)");
        MidiEvent off; off.status = 0x80; off.d1 = 60; off.d2 = 30;
        r.run(1, BLOCK, { off });
        const auto offs = r.of(0x84);
        check(offs.size() == 1 && offs[0].b[1] == 72 && offs[0].b[2] == 30 && offs[0].port == 2, "the key up where the key down went");
        r.run(1, BLOCK, { on });
        r.studio.command({ Command::AllOff });
        r.run(1);
        check(r.of(0x84).size() == 2, "ALL OFF lets a THRU key go");
    }
    // ---- a negative offset (the plugin): every other port, and the audio, later by it instead
    {
        const int ms[4] = { -5, 0, 10, 0 };
        int d[4];
        const int lead = Engine::midiPortDelays(ms, SR, d);
        check(lead == 240 && d[0] == 0 && d[1] == 240 && d[2] == 720 && d[3] == 240, "offsets -5, 0, 10, 0 ms: port A at once, the rest 5 ms later, the audio 240 samples later");
        const int ms2[4] = { 0, 3, 0, 0 };
        check(Engine::midiPortDelays(ms2, SR, d) == 0 && d[1] == 144 && d[0] == 0, "none negative: no lead, each its own");
    }
    // ---- MIDI clock in, read by the engine (the native machine's): a clock with jitter at 120 leads it
    {
        ClockIn c;
        const double per = 0.5 / 24;
        c.message(0xFA, 0, 0, 0);
        bool jump = false;
        double last = 0;
        for (int i = 0; i < 24 * 8; ++i) {
            const double t = 0.01 + i * per + ((i * 7) % 5 - 2) * 0.0004;
            c.message(0xF8, 0, 0, t);
            const ClockIn::Clock k = c.advance(t + per / 2);
            if (i > 2 && (k.pos < last - 1e-9 || k.pos - last > 0.5)) jump = true;
            last = k.pos;
        }
        check(std::fabs(c.bpm() - 120) < 0.5 && c.locked(0.01 + 24 * 8 * per), "ClockIn: 120 read through the jitter, locked: " + std::to_string(c.bpm()));
        check(!jump && std::fabs(last - 32) < 0.3, "... the place climbs without a jump, 8 beats: " + std::to_string(last));
        c.message(0xFC, 0, 0, 4.1);
        const ClockIn::Clock k = c.advance(4.2);
        check(!k.playing && k.valid, "stop: held");
    }
    {
        Rig r;
        r.studio.setSong(song("", ""));
        r.studio.idle();
        r.run(1);
        Json o = Json::object();
        o.set("clockIn", 1);
        Json a = Json::array();
        a.push(o);
        bool handled = false;
        r.studio.call("midiOut", a, handled);
        check(r.e().clockInOn.load(), "midiOut {clockIn}: the engine reads the clock (the native machine's MIDI clock source)");
        // 100 BPM: a tick every 1200 frames; a start first
        long next = 0;
        bool started = false;
        for (int b = 0; b < int(SR * 3 / BLOCK); ++b) {
            std::vector<MidiEvent> ev;
            if (!started) { MidiEvent st; st.status = 0xFA; ev.push_back(st); started = true; }
            while (next < r.frame + BLOCK) { MidiEvent t; t.offset = int(next - r.frame); t.status = 0xF8; ev.push_back(t); next += 1200; }
            r.run(1, BLOCK, ev);
        }
        r.studio.idle();
        const Status s = r.e().status();
        check(s.playing && s.hostClock && std::fabs(s.bpm - 100) < 1.5 && s.clockIn && s.clockInLock, "the engine follows: playing, at 100 BPM, locked (" + std::to_string(s.bpm) + ")");
        check(r.studio.statusJson(false).find("\"clockIn\":{\"lock\":true") != std::string::npos, "the status says so");
        r.e().clockInOn = false;
        r.run(2);
        check(!r.e().status().hostClock, "the clock source back to the machine's: the clock let go");
    }
    std::printf("%s\n", failures ? "FAILED" : "all passed");
    return failures ? 1 : 0;
}
