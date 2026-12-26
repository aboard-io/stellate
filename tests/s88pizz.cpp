// A SCORE'S HANDS AND ITS TIME IN THE ENGINE (docs/SCORE-PLAYER.md): plucked notes, and players who wait for one another.
// The parts of them that go wrong between two threads, two songs, two tracks or two clocks. Run under the address and the
// thread sanitizers as well: the first two tests are theirs.
//     cmake -S . -B build/asan -DCMAKE_BUILD_TYPE=Debug -DCMAKE_CXX_FLAGS="-O1 -fsanitize=address" && cmake --build build/asan --target s88pizz
#include "../src/stellate88/Studio.h"
#include "../src/stellate88/FreeForm.h"
#include "../src/stellate88/Kinds.h"
#include <atomic>
#include <cmath>
#include <cstdio>
#include <string>
#include <thread>
#include <vector>

using namespace s88;

namespace {
constexpr double SR = 48000;
int failures = 0;
void check(bool ok, const std::string& what) {
    std::printf("%s %s\n", ok ? "ok  " : "FAIL", what.c_str());
    if (!ok) ++failures;
}
std::string say(double x) { char b[40]; std::snprintf(b, sizeof b, "%.4g", x); return b; }
Json read(const std::string& text) { bool ok = false; Json j = Json::parse(text, &ok); check(ok, "the test's own text is read"); return j; }

const std::string VIOLIN = "{\"name\":\"V\",\"algo\":11,\"filter\":0,\"level\":90,\"player\":100,\"ops\":[{\"type\":\"PHYS\",\"wave\":9,\"pos\":48,\"posY\":54,\"posZ\":88,"
                           "\"level\":100,\"env\":{\"a\":24,\"d\":300,\"s\":100,\"r\":165}}]}";
const std::string SINE = "{\"name\":\"T\",\"algo\":11,\"filter\":0,\"level\":90,\"ops\":[{\"type\":\"OSC\",\"wave\":0,\"level\":100,\"env\":{\"a\":0,\"d\":10,\"s\":100,\"r\":30}}]}";
const std::string SAMPLE = "{\"name\":\"S\",\"algo\":11,\"filter\":0,\"level\":90,\"ops\":[{\"type\":\"SAMPLE\",\"sample\":\"MINE\",\"level\":100,\"env\":{\"a\":0,\"d\":10,\"s\":100,\"r\":30}}]}";

std::string note(double at, int key, double len, int j = 0, int v = 90) {
    const int s = int(at);
    return "{\"s\":" + std::to_string(s) + ",\"o\":" + say((at - s) * 100) + ",\"n\":" + std::to_string(key) + ",\"l\":" + say(len) + ",\"v\":" + std::to_string(v) + ",\"p\":100,\"j\":" + std::to_string(j) + "}";
}
std::string pattern(const std::string& notes, int len) { return "{\"name\":\"A\",\"len\":" + std::to_string(len) + ",\"notes\":[" + notes + "]}"; }
std::string track(const std::string& patch, const std::string& notes, int len, const std::string& more = "") {
    return "{\"name\":\"T\",\"level\":100,\"follow\":\"OFF\"," + more + "\"patch\":" + patch + ",\"patterns\":[" + pattern(notes, len) + "]}";
}
std::string song(const std::vector<std::string>& tracks, int bars, const std::string& more = "", double bpm = 120) {
    std::string all, pats;
    for (const auto& t : tracks) { all += (all.empty() ? "" : ",") + t; pats += pats.empty() ? "0" : ",0"; }
    return "{\"v\":4,\"name\":\"C\",\"bpm\":" + say(bpm) + ",\"key\":0,\"scale\":\"MINOR\",\"master\":80," + more + "\"tracks\":[" + all + "],"
           "\"scenes\":[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[" + pats + "]}],\"sections\":[{\"scene\":\"s1\",\"bars\":" + std::to_string(bars) + "}],"
           "\"fx\":[{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}],\"mix\":{\"glue\":0,\"tape\":0,\"limiter\":0,\"monoBass\":0,\"comp\":0,\"dither\":0}}";
}
std::string plays(int amount, const std::string& phrases) { return "\"play\":{\"amount\":" + std::to_string(amount) + ",\"phrases\":[" + phrases + "],\"tune\":[[0,0]]},"; }

struct Rig {
    Studio st;
    std::vector<float> L = std::vector<float>(1024), R = std::vector<float>(1024), out;
    std::vector<NoteLogEntry> notes;
    std::vector<StrokeLogEntry> strokes;
    explicit Rig(const std::string& s) {
        st.prepare(SR, 1024);
        check(st.setSong(s), "the song is read");
        st.idle();
        st.setTransport(1, 0, 0, -1);
        notes.reserve(4096); strokes.reserve(4096);
        st.engine().noteLog = &notes; st.engine().strokeLog = &strokes;
    }
    void play(int bar = 0) { Command c { Command::Locate }; c.a = bar; st.command(c); st.command({ Command::Play }); }
    void run(double secs, int block = 128) {
        for (long left = std::lround(secs * SR); left > 0; left -= block) {
            const int n = int(std::min<long>(left, block));
            st.engine().process(L.data(), R.data(), nullptr, n);
            out.insert(out.end(), L.begin(), L.begin() + n);
        }
    }
    double loud(double from, double to) const {
        double sum = 0;
        const size_t a = size_t(from * SR), b = std::min(out.size(), size_t(to * SR));
        for (size_t i = a; i < b; ++i) sum += double(out[i]) * double(out[i]);
        return std::sqrt(sum / double(std::max<size_t>(1, b - a))) + 1e-9;
    }
    // a string let go dies away under a note that a bow would hold
    bool dies(double at) const { return loud(at + .7, at + .9) < .25 * loud(at + .02, at + .15); }
};

// ---- 1: a key is struck as another song takes this one's place, and the old one's tempo map is gone
void swaps() {
    const std::string phrases = "0,10,24,30,48,60,64,64";
    Rig r(song({ track(VIOLIN, note(0, 60, 2), 64) }, 4, plays(50, phrases)));
    r.st.engine().noteLog = nullptr; r.st.engine().strokeLog = nullptr;
    r.play();
    std::atomic<bool> over { false }, finite { true };
    std::atomic<long> asked { 0 }, done { 0 }; // blocks
    std::thread audio([&] {
        std::vector<float> L(128), R(128);
        while (!over.load(std::memory_order_acquire)) {
            if (done.load(std::memory_order_relaxed) == asked.load(std::memory_order_acquire)) { std::this_thread::yield(); continue; }
            r.st.engine().process(L.data(), R.data(), nullptr, 128);
            for (const float x : L) if (!std::isfinite(x)) finite.store(false, std::memory_order_relaxed);
            done.fetch_add(1, std::memory_order_release);
        }
    });
    const Json louder = read("[[[\"tracks\",0,\"patch\",\"level\"],80]]"), softer = read("[[[\"tracks\",0,\"patch\",\"level\"],70]]");
    for (int i = 0; i < 300; ++i) {
        // (between two blocks: the next one takes the song and the key together)
        r.st.setValues(i % 2 ? louder : softer);
        Command key { i % 2 ? Command::LiveNoteOff : Command::LiveNoteOn };
        key.b = 60 + i / 2 % 12; key.c = 90;
        r.st.command(key);
        const long to = asked.fetch_add(3, std::memory_order_release) + 3;
        // (the old song is let go at the first moment it may be, while that block is still being made)
        while (done.load(std::memory_order_acquire) < to) r.st.engine().collectGarbage();
    }
    over.store(true, std::memory_order_release);
    audio.join();
    check(finite.load(), "300 songs put in, a key struck in the same block as every other: nothing but numbers comes out");
}

// ---- 2: a sound that is not there
void indices() {
    const Song s = songFromJson(read(song({ track(VIOLIN, note(0, 60, 2, HAND_PLUCKED), 16) }, 1)));
    const Track& t = s.tracks[0];
    const int plucked = kind::PHYS_PIZZ;
    check(t.sound(Track::PLUCKED).ops[0].wave == plucked && t.sound(0).ops[0].wave == 9, "a violin's plucked sound, and its own");
    bool own = true;
    for (const int p : { 1, 15, Track::PLUCKED + 1, 2 * Track::PLUCKED - 1, 2 * Track::PLUCKED, 2 * Track::PLUCKED + 1, 127, 32767, 2147483647, -1, -16, -32768 }) own = own && t.soundOk(p) == 0 && &t.sound(p) == &t.patch;
    check(own, "a number that is no sound of the track's is its first");
    // (a sound of anything but strings has no plucked one, and is not copied: a copy would play the wrong recording)
    const Song m = songFromJson(read(song({ track(SAMPLE, note(0, 60, 2, HAND_PLUCKED), 16, "\"sounds\":[{\"name\":\"V\",\"patch\":" + VIOLIN + "}],") }, 1)));
    const Track& two = m.tracks[0];
    check(&two.sound(Track::PLUCKED) == &two.patch, "a sampled sound marked pizz. is the sound itself");
    check(two.sound(Track::PLUCKED + 1).ops[0].wave == plucked, "and the strings beside it are plucked");
}

// ---- 3: the first pizz. drawn into a song, sent as the page sends it (ui/bridge.js): the pattern whole
void drawn() {
    Rig r(song({ track(VIOLIN, note(0, 67, 16), 16) }, 1));
    check(r.st.setValues(read("[[[\"tracks\",0,\"patterns\",0]," + pattern(note(0, 67, 16, HAND_PLUCKED), 16) + "]]")), "the edit is taken");
    r.play(); r.run(1);
    check(r.dies(0), "the first note marked pizz. by hand is plucked");
    Rig b(song({ track(VIOLIN, note(0, 67, 16, HAND_PLUCKED), 16) }, 1));
    b.st.setValues(read("[[[\"tracks\",0,\"patterns\",0]," + pattern(note(0, 67, 16), 16) + "]]"));
    b.play(); b.run(1);
    check(!b.dies(0), "and with the mark taken off it is bowed again");
    // (the sound changed under notes that stand: the plucked one is made of the new)
    Rig c(song({ track(VIOLIN, note(0, 67, 16, HAND_PLUCKED), 16) }, 1));
    c.st.setValues(read("[[[\"tracks\",0,\"patch\",\"level\"],0]]"));
    c.play(); c.run(1);
    check(c.loud(0, 1) < 1e-4, "the plucked sound follows the bowed one's knobs");
}

// ---- 6: a part that plays on another track's instrument
void elsewhere() {
    Rig r(song({ track(VIOLIN, "", 16), track(SINE, note(0, 67, 16, HAND_PLUCKED), 16, "\"playsInto\":0,") }, 1));
    r.play(); r.run(1);
    check(r.loud(0, .3) > 1e-4 && r.dies(0), "pizz. on a track that plays into another's violin is plucked there");
}

// ---- 7: one line of overlapping notes
void line() {
    std::string notes;
    for (int k = 0; k < 4; ++k) notes += (k ? "," : "") + note(4 * k, 67 + k, 6, HAND_PLUCKED);
    Rig r(song({ track(VIOLIN, notes, 16, "\"mode\":1,") }, 1));
    r.play(); r.run(2);
    double least = 1e9;
    for (int k = 1; k < 4; ++k) least = std::min(least, r.loud(.5 * k + .02, .5 * k + .12) / r.loud(.5 * k - .08, .5 * k));
    check(least > 1.5, "on a MONO track every overlapping pizz. is plucked afresh (each at least " + say(least) + " times the last one's end)");
}

// ---- 4: seconds and beats where players wait and no tempo is written
void seconds() {
    const Song s = songFromJson(read(song({ track(SINE, note(0, 60, 1), 64) }, 4, plays(50, "0,10,24,30,48,60,64,64"), 132)));
    const double bar2 = FreeFormEngine::beatsToSeconds(s, 4), back = FreeFormEngine::secondsToBeats(s, bar2);
    check(std::fabs(bar2 - 4 * 60 / 132.) < .03, "bar 2 is " + say(bar2) + " s in");
    check(std::fabs(back - 4) < 1e-6, "and that many seconds in is bar 2 (" + say(back) + " beats)");
    check(FreeFormEngine::beatsToSeconds(s, 4, 60) == 4 && FreeFormEngine::secondsToBeats(s, 4, 60) == 4, "another clock's tempo, when one leads");
    // (two starts a hair apart: as long here as the page has it, tests/tempomap.test.mjs)
    const double hair = songFromJson(read(song({ track(SINE, note(0, 60, 1), 32) }, 2, plays(50, "0,10,31.98,31.98,32,32")))).curve.at(32) / 120;
    char text[40]; std::snprintf(text, sizeof text, "%.10f", hair);
    check(std::fabs(hair - 4.0005745886) < 1e-7, std::string("an end a hair after a phrase: ") + text + " s");
    // (a bar counted in before the first: four beats of clicks, then the song)
    for (const double host : { 0., 66. }) {
        Rig r(song({ track(SINE, note(0, 60, 1), 64), "{\"name\":\"VOX\",\"mode\":4,\"patterns\":[" + pattern("", 16) + "]}" }, 4, plays(50, "0,10,24,30,48,60,64,64"), 132));
        if (host > 0) r.st.engine().setHostClock(false, host, 0);
        check(r.st.recordAudio(1, 0, 2, 1), "armed, a bar counted in");
        double at = 0;
        while (at < 20 && !r.st.engine().status().playing) { r.run(.01); at += .01; }
        const double want = 240 / (host > 0 ? host : 132);
        check(std::fabs(at - want) < .05, "the bar counted in lasts " + say(at) + " s of " + say(want));
    }
}

// ---- 8: a locked clip over a wait that falls between the places it used to look at
void locked() {
    constexpr int N = 48000 * 3; // (24 sixteenths, a burst at its head)
    std::vector<float> take(size_t(N) * 2);
    for (size_t i = 0; i < 4800; ++i) take[i * 2] = take[i * 2 + 1] = float(.4 * std::sin(double(i) * .1));
    const auto text = [&](int id, const std::string& more) {
        return song({ track(SINE, "", 16), "{\"name\":\"VOX\",\"mode\":4,\"level\":100,\"patterns\":[" + pattern("", 16) + "],\"clips\":[{\"media\":" + std::to_string(id) + ",\"at\":16,\"lock\":1,\"bpm\":120,\"loops\":22}]}" }, 36, more);
    };
    const auto second = [&](const std::string& more) { // (when it comes round, about place 40)
        Rig r(text(0, more));
        const int id = r.st.addTake(makeTake(take.data(), size_t(N), 2, int(SR)), "T");
        check(r.st.setSong(text(id, more)), "a clip");
        r.play(); r.run(6);
        size_t i = size_t(4 * SR);
        while (i < r.out.size() && std::fabs(r.out[i]) < 2e-2f) ++i;
        return double(i) / SR;
    };
    const double late = second(plays(100, "0,10,38,60,576,576")) - second(""), want = .68 * .8 * .8 * .125;
    check(std::fabs(late - want) < .012, "a locked clip waits with the players: " + say(late * 1000) + " ms late of " + say(want * 1000));
}

// ---- 14: a note by its place in the pass it belongs to
void places() {
    const std::string at = note(0, 60, 1) + "," + note(16, 62, 1) + "," + note(24, 64, 1) + "," + note(47.5, 65, .2);
    const auto text = [&](int bars, const std::string& phrases) { return song({ track(SINE, at, bars * 16) }, bars, plays(100, phrases)); };
    const auto heard = [](const Rig& r, int key) { std::vector<int> v; for (const auto& n : r.notes) if (n.n == key) v.push_back(n.v); return v; };
    const std::string three = "0,4,40,44,48,48", four = "0,4,64,64";
    Rig r(text(3, three));
    r.play(); r.run(6.5);
    Song s = songFromJson(read(text(3, three)));
    const int want = int(std::lround(90 + s.play.lean(0, 47.5)));
    const auto last = heard(r, 65), first = heard(r, 62), mid = heard(r, 64);
    check(last.size() == 1 && last[0] == want && want != int(std::lround(90 + s.play.lean(0, 0))), "the last note of the song is its own phrase's (" + std::to_string(last.empty() ? 0 : last[0]) + " of " + std::to_string(want) + ")");
    // the same song, put in as the second pass of a longer one plays
    Rig b(text(4, four));
    b.play(); b.run(8.4);
    b.notes.clear();
    check(b.st.replaceSong(read(text(3, three))), "another song from the next bar");
    b.run(6);
    const auto again = heard(b, 62), after = heard(b, 64);
    check(!again.empty() && !after.empty() && again[0] == first[0] && after[0] == mid[0], "put in part way through, it is played by its own places (" + std::to_string(again.empty() ? 0 : again[0]) + " of " + std::to_string(first[0]) + ", " + std::to_string(after.empty() ? 0 : after[0]) + " of " + std::to_string(mid[0]) + ")");
}
} // namespace

int main(int argc, char** argv) {
    const std::string only = argc > 1 ? argv[1] : "";
    const auto run = [&](const char* name, void (*f)()) { if (only.empty() || only == name) f(); };
    run("swaps", swaps); run("indices", indices); run("drawn", drawn); run("elsewhere", elsewhere); run("line", line);
    run("seconds", seconds); run("locked", locked); run("places", places);
    std::printf("%d failed\n", failures);
    return failures != 0;
}
