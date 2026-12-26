// PLAYS INTO (src/stellate88/Hands.cpp): two tracks on one instrument, as two hands on one piano. Checks: two linked hands
// sound exactly as one track with all their notes; a note from one rings the other's open strings; a key both hold comes
// up with the last of them; the other track has no voices; the pedal, MUTE and SOLO; a keyboard's pedal; what cannot be a
// link is none, and the song plays as it did without it; a link taken away while it plays leaves nothing hanging.
#include "../src/stellate88/SmartMix.h"
#include "../src/stellate88/Studio.h"
#include <algorithm>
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
constexpr int STEP = 6000; // a sixteenth at 120

struct Rig {
    Studio studio;
    std::vector<float> L = std::vector<float>(BLOCK), R = std::vector<float>(BLOCK);
    std::vector<std::vector<float>> outs = std::vector<std::vector<float>>(2 * numTracks, std::vector<float>(BLOCK));
    float* op[2 * numTracks] {};
    std::vector<float> mix, tr[2];
    explicit Rig(const std::string& song) {
        studio.prepare(SR, BLOCK);
        for (int i = 0; i < 2 * numTracks; ++i) op[i] = outs[size_t(i)].data();
        if (!studio.setSong(song)) check(false, "the song is read");
    }
    Engine& e() { return studio.engine(); }
    Rig& run(double steps, const std::vector<MidiEvent>& midi = {}) {
        const int blocks = int(std::lround(steps * STEP / BLOCK));
        for (int b = 0; b < blocks; ++b) {
            e().process(L.data(), R.data(), op, BLOCK, b == 0 && !midi.empty() ? midi.data() : nullptr, b == 0 ? int(midi.size()) : 0);
            mix.insert(mix.end(), L.begin(), L.end());
            for (int t = 0; t < 2; ++t) tr[t].insert(tr[t].end(), outs[size_t(2 * t)].begin(), outs[size_t(2 * t)].end());
        }
        return *this;
    }
    Rig& play(double steps) { studio.command({ Command::Play }); return run(steps); }
    int held(int t) { int n = 0; const Status s = e().status(); for (int i = 0; i < 2 * numVoices; ++i) n += s.heldNotes[t][i] != 0; return n; }
    int slots(int t) { return e().status().pool[t]; }
};
double energy(const std::vector<float>& x, double from, double to) {
    double s = 0;
    for (size_t i = size_t(from * STEP); i < size_t(to * STEP) && i < x.size(); ++i) s += double(x[i]) * x[i];
    return s;
}
double apart(const std::vector<float>& a, const std::vector<float>& b, double from, double to) {
    double s = 0;
    for (size_t i = size_t(from * STEP); i < size_t(to * STEP) && i < a.size() && i < b.size(); ++i) s += (double(a[i]) - b[i]) * (double(a[i]) - b[i]);
    return s;
}
MidiEvent midi(int status, int a, int b) { MidiEvent m; m.status = uint8_t(status); m.d1 = uint8_t(a); m.d2 = uint8_t(b); return m; }

std::string piano(int sympathy) {
    return "{\"name\":\"P\",\"algo\":11,\"filter\":0,\"level\":90,\"sympathy\":" + std::to_string(sympathy) + ",\"ops\":[{\"type\":\"PIANO\",\"wave\":0,\"level\":100,\"env\":{\"a\":0,\"d\":3000,\"s\":100,\"r\":60}}]}";
}
const std::string TONE = "{\"name\":\"T\",\"algo\":11,\"filter\":0,\"level\":90,\"ops\":[{\"type\":\"OSC\",\"wave\":0,\"level\":100,\"env\":{\"a\":0,\"d\":10,\"s\":100,\"r\":30}}]}";
std::string note(int s, int n, double l, int v = 90) {
    char b[80];
    std::snprintf(b, sizeof b, "{\"s\":%d,\"n\":%d,\"l\":%g,\"v\":%d}", s, n, l, v);
    return b;
}
std::string track(const char* name, const std::string& patch, const std::string& notes, const std::string& more = "", const std::string& lanes = "", int mode = 0, int ch = 1) {
    return std::string("{\"name\":\"") + name + "\",\"mode\":" + std::to_string(mode) + ",\"midiCh\":" + std::to_string(ch) + ",\"level\":80,\"pan\":0,\"follow\":\"OFF\",\"patch\":" + patch + more +
           ",\"patterns\":[{\"name\":\"A\",\"len\":32,\"notes\":[" + notes + "],\"lanes\":[" + lanes + "]}]}";
}
std::string song(const std::string& tracks) {
    return "{\"v\":4,\"name\":\"H\",\"bpm\":120,\"swing\":50,\"key\":0,\"scale\":\"MINOR\",\"master\":80,\"tracks\":[" + tracks +
           "],\"scenes\":[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[0,0]}],\"sections\":[{\"scene\":\"s1\",\"bars\":2}]," +
           "\"fx\":[{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}],\"mix\":{\"glue\":0,\"tape\":0,\"limiter\":0,\"monoBass\":0}}";
}
const std::string INTO = ",\"playsInto\":0";
const std::string PEDAL = "{\"dst\":\"SUSTAIN PEDAL\",\"vals\":[127]}";
} // namespace

int main() {
    const std::string lh = note(0, 41, 6) + "," + note(9, 48, 2), rh = note(2, 60, 3) + "," + note(6, 67, 2) + "," + note(12, 72, 3);
    const std::string all = note(0, 41, 6) + "," + note(2, 60, 3) + "," + note(6, 67, 2) + "," + note(9, 48, 2) + "," + note(12, 72, 3);
    {
        Rig one(song(track("R", piano(60), all) + "," + track("L", TONE, "")));
        Rig two(song(track("R", piano(60), rh) + "," + track("L", TONE, lh, INTO)));
        Rig split(song(track("R", piano(60), rh) + "," + track("L", piano(60), lh)));
        one.play(20); two.play(20); split.play(20);
        const double e = energy(one.mix, 0, 20);
        check(e > 1 && apart(one.mix, two.mix, 0, 20) == 0, "two hands on one piano are the one track with all their notes, sample for sample");
        check(apart(one.mix, split.mix, 0, 20) > e * 1e-6, "two pianos are not");
        check(energy(two.tr[1], 0, 20) == 0, "the left hand's own strip is silent");
    }
    { // the source's own patch rings nothing (a TONE): what rings is the other track's piano
        auto tail = [&](int sympathy, bool pedal) {
            Rig r(song(track("R", piano(sympathy), "", "", pedal ? PEDAL : "") + "," + track("L", TONE, note(1, 48, 1, 110), INTO)));
            r.play(16);
            return r.tr[0];
        };
        const auto rings = tail(100, true), dry = tail(0, true);
        const double d = apart(rings, dry, 6, 14), e = energy(dry, 6, 14);
        std::printf("     the open strings, 6 to 14 steps: %.4g beside the note's own %.4g\n", d, e);
        check(d > e * 1e-4 && d > 1e-6, "a left-hand note rings the right hand's open strings");
        const auto closed = tail(100, false);
        check(energy(closed, 8, 14) < energy(rings, 8, 14) * 0.05, "and with the pedal up it is damped");
    }
    { // C4 held by the right hand from 0 to 12, by the left from 4 to 6
        Rig r(song(track("R", TONE, note(0, 60, 12)) + "," + track("L", TONE, note(4, 60, 2), INTO)));
        r.play(5);
        check(r.held(0) == 1 && r.held(1) == 1, "a key both hands hold is one note");
        r.run(3);
        check(r.held(0) == 1 && r.held(1) == 0, "the left hand lets go: the right hand's key stays down");
        check(energy(r.mix, 7, 8) > 1, "and it sounds");
        r.run(6);
        check(r.held(0) == 0 && energy(r.mix, 13.5, 14) < 1e-3, "the right hand lets go: it stops");
        Rig b(song(track("R", TONE, note(0, 60, 2)) + "," + track("L", TONE, note(0, 60, 8, 50), INTO)));
        b.play(1);
        check(b.held(0) == 1 && b.slots(0) == 1 && b.slots(1) == 0, "struck by both at once: one note, on the instrument's voices");
        b.run(4);
        check(b.held(0) == 1, "held until the longer of the two ends");
        b.run(6);
        check(b.held(0) == 0, "and no longer");
        Rig m(song(track("R", TONE, note(0, 60, 12), "", "", 1) + "," + track("L", TONE, note(4, 64, 2), INTO)));
        m.play(5); const int h5 = m.held(0); m.run(3);
        check(h5 == 1 && m.held(0) == 1, "a MONO instrument goes to the new key and back to the one held");
        m.run(6);
        check(m.held(0) == 0, "and stops with it");
        // the left hand is muted while both hold one key of it: its own finger comes off, and not the other's
        const auto mono = [](const std::string& more) { return song(track("R", TONE, note(0, 60, 6), "", "", 1) + "," + track("L", TONE, note(2, 60, 20), INTO + more)); };
        Rig q(mono(""));
        q.play(4);
        check(q.held(1) == 1, "the left hand is on it too");
        q.studio.setSong(mono(",\"mute\":1"));
        q.run(1);
        check(q.held(0) == 1, "MUTE on one hand of a MONO instrument leaves the other's key down");
        q.run(3);
        check(q.held(0) == 0, "and when that comes up nothing is left of the muted one's");
    }
    { // a key struck again just as it ends, by a player who is loose with the time: every stroke is heard for as long as it was written
        const std::string LOOSE = ",\"human\":60";
        std::string strokes, quick;
        for (int k = 0; k < 32; k += 4) strokes += (k ? "," : "") + note(k, 60, 4);
        for (int k = 0; k < 32; ++k) quick += (k ? "," : "") + note(k, 60, 1);
        auto holds = [&](const std::string& tracks, int voices, double from = 2, double every = 4) { // held at the middle of each stroke, two passes of the song
            Rig r(song(tracks));
            r.play(from);
            int lost = 0;
            for (double k = from; k < 64; k += every) { lost += r.held(0) != voices; r.run(every); }
            r.studio.command({ Command::Stop });
            r.run(1);
            return lost + (r.held(0) != 0 ? 100 : 0);
        };
        const std::string idle = track("L", TONE, "", INTO);
        check(holds(track("R", TONE, strokes, LOOSE) + "," + idle, 1) == 0, "a stroke is not stopped by the end of the one before it");
        check(holds(track("R", TONE, quick, ",\"human\":25") + "," + idle, 1, 0.6, 3) == 0, "nor sixteenths, many a start and end in one block");
        const std::string WAVE = "{\"type\":\"OSC\",\"wave\":0,\"level\":100,\"env\":{\"a\":0,\"d\":10,\"s\":100,\"r\":30}";
        const std::string LAYERS = "{\"name\":\"T\",\"algo\":11,\"filter\":0,\"level\":90,\"ops\":[" + WAVE + ",\"mangles\":[{\"type\":\"STRUM\",\"on\":1,\"p\":{\"time\":0,\"dir\":0}}]}," + WAVE + "}]}"; // (its first wave on voices of its own)
        check(holds(track("R", LAYERS, strokes, LOOSE) + "," + idle, 2) == 0, "nor a layer's, each by its own");
        check(holds(track("R", TONE, strokes, LOOSE) + "," + track("L", TONE, strokes, INTO + LOOSE), 1) == 0, "nor when two hands play it");
        check(holds(track("R", TONE, note(0, 60, 32)) + "," + track("L", TONE, strokes, INTO + LOOSE), 1) == 0, "one hand's strokes leave the key the other holds down");
        check(holds(track("R", TONE, strokes, LOOSE, "", 1) + "," + idle, 1) == 0, "a MONO instrument as before");
        Rig two(song(track("R", TONE, note(0, 60, 8) + "," + note(0, 60, 8), LOOSE) + "," + idle));
        two.play(4);
        check(two.held(0) == 2, "two written at one place are both held");
        // under the pedal the strings of the stroke before ring on, and the new one is heard
        Rig wet(song(track("R", piano(0), strokes, LOOSE, PEDAL) + "," + idle));
        wet.play(32);
        double least = 1e9;
        for (int k = 4; k < 32; k += 4) least = std::min(least, energy(wet.mix, k + 0.2, k + 1.2) / energy(wet.mix, k - 1.2, k - 0.2));
        std::printf("     a stroke beside the ringing before it: %.3g at least\n", least);
        check(least > 1.1, "with the pedal down every stroke sounds");
        // a key held on the keyboard over the pattern's strokes of it: let go, nothing hangs
        Rig live(song(track("R", TONE, strokes, LOOSE) + "," + idle));
        live.play(1); live.run(9, { midi(0x90, 60, 100) }); live.run(1, { midi(0x80, 60, 64) });
        live.run(18.5); // (a stroke lasts to the next: 28 to 32 are down, and then the pattern begins again)
        check(live.held(0) == 1, "a live key over the pattern's own leaves only the pattern's");
        // (and in a rest: STOP would let go whatever hung)
        Rig rest(song(track("R", TONE, note(0, 60, 4) + "," + note(4, 60, 4) + "," + note(8, 60, 4), LOOSE) + "," + idle));
        rest.play(1); rest.run(9, { midi(0x90, 60, 100) }); rest.run(1, { midi(0x80, 60, 64) });
        check(rest.held(0) == 1, "let go over the pattern's last stroke, that stroke is still held");
        rest.run(3);
        check(rest.held(0) == 0, "and in the rest after it nothing hangs");
    }
    { // whose key it is: an end lets go its own stroke and no other
        const std::string idle = track("L", TONE, "", INTO, "", 0, 2);
        const auto keys = [](Rig& r) { std::string s; const Status st = r.e().status(); std::vector<int> all; for (int i = 0; i < 2 * numVoices; ++i) if (st.heldNotes[0][i]) all.push_back(st.heldNotes[0][i] - 1); std::sort(all.begin(), all.end()); for (int k : all) s += (s.empty() ? "" : " ") + std::to_string(k); return s; };
        const auto at = [&](Rig& r, double steps, const std::string& want, const std::string& what, const std::vector<MidiEvent>& m = {}) { r.run(steps, m); const std::string got = keys(r); check(got == want, what + " (held: " + got + ")"); };
        for (const std::string& other : { idle, track("X", TONE, "", "", "", 0, 2) }) {
            Rig r(song(track("R", TONE, note(0, 60, 4.5) + "," + note(4, 60, 4) + "," + note(16, 60, 2)) + "," + other));
            const std::string how = other == idle ? ", an instrument two play" : "";
            r.play(2);
            at(r, 1, "60 60", "a hand's key beside the pattern's" + how, { midi(0x90, 60, 100) });
            at(r, 2.8, "60 60", "the pattern strikes it again: the hand's stays" + how);
            at(r, 4, "60", "the pattern lets go: the hand's stays" + how);
            at(r, 7, "60 60", "and beside the next" + how);
            at(r, 0.5, "60", "the hand lets go: the pattern's stays" + how, { midi(0x80, 60, 64) });
            at(r, 1.5, "", "and ends when it was written to" + how);
        }
        // two horns, one of them tonguing: the other holds its note
        const std::string HORN = "{\"name\":\"H\",\"algo\":11,\"filter\":0,\"level\":90,\"ops\":[{\"type\":\"BRASS\",\"wave\":0,\"level\":100,\"env\":{\"a\":0,\"d\":10,\"s\":100,\"r\":30}}]}";
        Rig horns(song(track("R", HORN, note(0, 60, 4.5) + "," + note(0, 64, 12) + "," + note(4, 60, 4)) + "," + idle));
        horns.play(2);
        at(horns, 0, "60 64", "two horns");
        at(horns, 4, "60 64", "one struck again: the other still holds");
        at(horns, 4, "64", "and holds on after it");
        // a track that plays early: its first note is written before the song starts
        Rig early(song(track("R", TONE, note(0, 60, 5) + "," + note(4, 60, 4), ",\"groove\":-20") + "," + idle));
        early.play(6);
        at(early, 0, "60", "a stroke before the start does not end the one after it");
        at(early, 32, "60", "nor in the next pass");
        // a song that takes over at the bar: a note it never let sound has an end still to come
        Rig joined(song(track("R", TONE, note(15, 60, 2) + "," + note(16, 60, 4)) + "," + idle));
        joined.studio.setTransport(1, 0, 0, -1);
        joined.play(15.5);
        bool read = false;
        joined.studio.replaceSong(Json::parse(song(track("R", TONE, note(16, 60, 10)) + "," + idle), &read));
        joined.studio.idle();
        joined.run(6);
        at(joined, 0, "60", "the last song's ends are not the new one's");
        at(joined, 6, "", "whose own come when they should");
    }
    { // a chord folded by the driver out of two hands' keys: each hand's tone is its own
        const std::string FOLD = "{\"name\":\"T\",\"algo\":11,\"filter\":0,\"level\":90,\"drv\":{\"rate\":0,\"chord\":2},\"ops\":[{\"type\":\"OSC\",\"wave\":0,\"level\":100,\"env\":{\"a\":0,\"d\":10,\"s\":100,\"r\":30}}]}";
        const auto two = [&](const std::string& more) { return song(track("R", FOLD, note(0, 60, 8)) + "," + track("L", TONE, note(0, 64, 24), INTO + more)); };
        Rig r(two(""));
        r.play(4);
        r.studio.setSong(two(",\"mute\":1"));
        r.run(2);
        check(r.held(0) == 1, "MUTE on the hand that gave a folded chord its E: the C goes on");
        r.run(4);
        check(r.held(0) == 0, "and when the C comes up the muted hand's E is not left");
    }
    { // a piano string struck again under the pedal (KEEP) is a new key down: the pedal coming up does not let it go
        const std::string KEEP = "{\"name\":\"P\",\"algo\":11,\"filter\":0,\"level\":90,\"keep\":1,\"voices\":4," + piano(0).substr(1 + piano(0).find(",\"sympathy\""));
        const std::string UP = "{\"dst\":\"SUSTAIN PEDAL\",\"vals\":[127,127,127,127,127,127,0,0,0,0,0,0,0,0,0,0]}";
        Rig r(song(track("R", KEEP, note(0, 60, 2) + "," + note(4, 60, 10), "", UP) + "," + track("L", TONE, "")));
        r.play(5);
        const int before = r.held(0);
        r.run(4);
        check(before >= 1 && r.held(0) == 1, "the pedal up under a key struck again: the key is still down (" + std::to_string(before) + ", " + std::to_string(r.held(0)) + ")");
        r.run(6);
        check(r.held(0) == 0, "until it is let go");
    }
    { // a chord's notes throw their dice in the order they are written, whatever another track plays at the same moment
        const std::string PLUCK = "{\"name\":\"G\",\"algo\":11,\"filter\":0,\"level\":90,\"slop\":60,\"ops\":[{\"type\":\"GUITAR\",\"wave\":0,\"level\":100,\"env\":{\"a\":0,\"d\":3000,\"s\":100,\"r\":60}}]}";
        const std::string chord = note(4, 48, 4) + "," + note(4, 55, 4) + "," + note(4, 60, 4) + "," + note(4, 64, 4);
        Rig alone(song(track("R", PLUCK, chord) + "," + track("L", TONE, "")));
        alone.play(10);
        double most = 0;
        std::string other;
        for (int k = 0; k < 6; ++k) {
            other += (k ? "," : "") + note(4, 40 + k, 1 + k % 3);
            Rig beside(song(track("R", PLUCK, chord) + "," + track("L", TONE, other)));
            beside.play(10);
            most = std::max(most, apart(alone.tr[0], beside.tr[0], 0, 10) / energy(alone.tr[0], 4, 10));
        }
        check(energy(alone.tr[0], 4, 10) > 1e-3 && most < 1e-6, "a chord is the same chord beside another track's (" + std::to_string(most) + " apart)");
    }
    { // a key loose with the time, let go before it sounds and pressed again at once: the second press is held
        const std::string LOOSE = "\"mangles\":[{\"type\":\"HUMANIZE\",\"on\":1,\"p\":{\"time\":40,\"vel\":0}}],\"lanes\"";
        std::string text = song(track("R", TONE, "") + "," + track("L", TONE, "", "", "", 0, 2));
        text.replace(text.find("\"lanes\""), 7, LOOSE);
        Rig r(text);
        r.run(1);
        int lost = 0, left = 0;
        const auto go = [&](double secs, const std::vector<MidiEvent>& m) { r.run(secs / 0.125, m); };
        for (int k = 0; k < 40; ++k) {
            go(0.006, { midi(0x90, 60, 100) }); go(0.006, { midi(0x80, 60, 64) });
            go(0.15, { midi(0x90, 60, 100) });
            lost += r.held(0) != 1;
            go(0.15, { midi(0x80, 60, 64) });
            left += r.held(0) != 0;
        }
        check(lost == 0 && left == 0, "a key pressed again before its first press has sounded is held (" + std::to_string(lost) + " of 40 lost, " + std::to_string(left) + " left)");
    }
    { // the left hand's pedal holds the right hand's note
        Rig r(song(track("R", piano(0), note(0, 60, 2)) + "," + track("L", TONE, "", INTO, PEDAL)));
        Rig u(song(track("R", piano(0), note(0, 60, 2)) + "," + track("L", TONE, "", INTO)));
        Rig q(song(track("R", piano(0), note(0, 60, 2)) + "," + track("L", TONE, "", INTO + ",\"mute\":1", PEDAL)));
        r.play(8); u.play(8); q.play(8);
        check(energy(r.mix, 5, 8) > 20 * energy(u.mix, 5, 8), "one pedal: a SUSTAIN lane on either hand holds both");
        check(energy(q.mix, 5, 8) < 0.05 * energy(r.mix, 5, 8), "not a muted hand's");
    }
    { // MUTE and SOLO
        const std::string r0 = note(0, 60, 16), l0 = note(0, 48, 16);
        auto heldWith = [&](const std::string& a, const std::string& b) {
            Rig r(song(track("R", TONE, r0, a) + "," + track("L", TONE, l0, INTO + b)));
            r.play(4);
            return std::pair<int, double>(r.held(0), energy(r.mix, 2, 4));
        };
        const auto both = heldWith("", ""), mutedL = heldWith("", ",\"mute\":1"), mutedR = heldWith(",\"mute\":1", ""), soloL = heldWith("", ",\"solo\":1"), none = heldWith(",\"mute\":1", ",\"mute\":1");
        check(both.first == 2 && mutedL.first == 1 && mutedL.second > 1, "MUTE on the left hand leaves the right");
        check(mutedR.first == 1 && mutedR.second > 1, "MUTE on the right hand leaves the left, on the right hand's instrument");
        check(soloL.first == 1 && soloL.second > 1, "SOLO on the left hand: the left hand alone");
        check(none.first == 0 && none.second == 0, "both muted: nothing");
        Rig r(song(track("R", TONE, r0) + "," + track("L", TONE, l0, INTO)));
        r.play(4);
        r.studio.setSong(song(track("R", TONE, r0) + "," + track("L", TONE, l0, INTO + ",\"mute\":1")));
        r.run(2);
        check(r.held(0) == 1, "muted while it holds a key: the key comes up");
    }
    { // a keyboard: the left hand's channel 2, the right hand's 1. The pedal is the instrument's
        Rig r(song(track("R", TONE, "") + "," + track("L", TONE, "", INTO, "", 0, 2)));
        r.run(1, { midi(0xB0, 64, 127), midi(0x91, 48, 100), midi(0x90, 60, 100) });
        r.run(1, { midi(0x81, 48, 64), midi(0x80, 60, 64) });
        check(r.held(0) == 2 && r.slots(1) == 0, "a pedal on one channel holds what both played");
        r.run(1, { midi(0xB1, 64, 0) });
        check(r.held(0) == 0, "and lets it go");
        r.run(1, { midi(0x91, 48, 100), midi(0x90, 60, 100) });
        r.studio.setSong(song(track("R", TONE, "") + "," + track("L", TONE, "", "", "", 0, 2)));
        r.run(1);
        r.run(1, { midi(0x81, 48, 64), midi(0x80, 60, 64) });
        r.run(1);
        check(r.held(0) == 0 && r.held(1) == 0, "the link taken away under held keys: nothing hangs");
    }
    { // SMART MIX reckons the instrument by all its hands, and has nothing to place on a track that plays into it
        auto parts = [&](const std::string& s) { return smart::analyze(songFromJson(Json::parse(s))); };
        const auto linked = parts(song(track("R", TONE, rh) + "," + track("L", TONE, lh, INTO))), one = parts(song(track("R", TONE, lh + "," + rh)));
        check(!linked.tracks[1].sounds && linked.tracks[0].lo == 41 && std::fabs(linked.tracks[0].ruleDb - one.tracks[0].ruleDb) < 1e-9, "SMART MIX: one instrument, both hands");
    }
    { // what is no link
        auto two = [&](const std::string& a, const std::string& b) { Rig r(song(track("R", piano(60), rh, a) + "," + track("L", TONE, lh, b))); r.play(16); return r.mix; };
        const auto plain = two("", "");
        check(apart(plain, two(",\"playsInto\":1", INTO), 0, 16) == 0, "a loop of two is no link");
        check(apart(plain, two(INTO, ",\"playsInto\":9"), 0, 16) == 0, "nor itself, nor a track that is not there");
        Rig d(song(track("R", TONE, rh, "", "", 3) + "," + track("L", TONE, lh, INTO)));
        d.play(4);
        check(d.slots(1) > 0, "nor keys into a drum kit");
    }
    { // a kit of sixteen: a drum track with no kit of its own plays the pads past the eighth
        std::string pads; for (int p = 0; p < 16; ++p) pads += (p ? "," : "") + TONE;
        auto hit = [&](const std::string& kit) { Rig r(song(track("K", TONE, "", ",\"kit\":[" + pads + "]" + kit, "", 3) + "," + track("H", TONE, note(1, 12, 2), INTO, "", 3))); r.play(8); return energy(r.tr[0], 0, 8); };
        check(hit("") > 0, "drums into a kit of sixteen: its thirteenth pad sounds");
        check(hit(",\"padMute\":4096") == 0 && hit(",\"padMute\":2048") > 0, "and the kit's mute of that pad, and of no other, silences it");
    }
    std::printf(failures ? "%d FAILED\n" : "all passed\n", failures);
    return failures != 0;
}
