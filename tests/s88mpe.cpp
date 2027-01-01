// Per-note expression (src/stellate88/Mpe.h): MPE in through its zones, played, routed and recorded; a note's curves
// played back; the links between operators as destinations. The MIDI here is made up: no controller has been played.
#include "../src/stellate88/Dests.h"
#include "../src/stellate88/Studio.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <fstream>
#include <sstream>
#include <string>
#include <vector>

using namespace s88;

namespace {
int failures = 0;
void check(bool ok, const std::string& what) { std::printf("%s %s\n", ok ? "ok  " : "FAIL", what.c_str()); if (!ok) ++failures; }
std::string f2(double x) { char b[32]; std::snprintf(b, sizeof b, "%.2f", x); return b; }

std::string file(const std::string& p) { std::ifstream f(p, std::ios::binary); std::stringstream s; s << f.rdbuf(); return s.str(); }

using Midi = std::vector<MidiEvent>;
const std::string SINE = "{\"type\":\"OSC\",\"wave\":0,\"level\":60,\"env\":{\"a\":1,\"d\":100,\"s\":100,\"r\":600}}";
std::string patch(const std::string& ops, const std::string& mod = "", const std::string& extra = "") {
    return "{\"algo\":11,\"filter\":0,\"slop\":0,\"ops\":[" + ops + "],\"mod\":[" + mod + "]" + extra + "}";
}
std::string song(const std::string& p, const std::string& notes = "", const std::string& track = "", int tracks = 1) {
    std::string s = "{\"v\":5,\"bpm\":120,\"master\":60,\"tracks\":[";
    for (int t = 0; t < tracks; ++t)
        s += std::string(t ? "," : "") + "{\"mode\":0,\"level\":80,\"midiCh\":" + std::to_string(t + 1) + ",\"patch\":" + p + track
           + ",\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[" + (t ? "" : notes) + "]}]}";
    return s + "],\"mix\":{\"limiter\":0,\"glue\":0,\"tape\":0,\"monoBass\":0,\"comp\":0},\"limits\":{}}";
}
constexpr int BL = 128;
struct Rig {
    Studio st;
    std::vector<float> L, R, out;
    explicit Rig(const std::string& s, bool cubes = false) : L(BL), R(BL) {
        st.prepare(48000, BL);
        if (cubes) for (const char* d : { "ui", "../ui", "../../ui" }) if (const std::string tj = file(std::string(d) + "/tables.json"); !tj.empty()) {
            const std::string tw = file(std::string(d) + "/tables.wav");
            st.loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
            break;
        }
        st.setSong(s); run(2); out.clear(); }
    void block(const Midi& m) { st.engine().process(L.data(), R.data(), nullptr, BL, m.data(), int(m.size())); out.insert(out.end(), L.begin(), L.end()); st.idle(); }
    void run(int n) { for (int i = 0; i < n; ++i) block({}); }
    void send(std::initializer_list<MidiEvent> m) { block(Midi(m)); }
    Json call(const char* cmd, const char* args = "[]") { bool handled = false; return st.call(cmd, Json::parse(args), handled); }
    void zone(int master, int members) { const auto s = uint8_t(0xB0 | (master - 1)); send({ { 0, s, 101, 0 }, { 0, s, 100, 6 }, { 0, s, 6, uint8_t(members) } }); }
};
MidiEvent on(int ch, int n, int v = 100) { return { 0, uint8_t(0x90 | (ch - 1)), uint8_t(n), uint8_t(v) }; }
MidiEvent off(int ch, int n, int v = 64) { return { 0, uint8_t(0x80 | (ch - 1)), uint8_t(n), uint8_t(v) }; }
MidiEvent press(int ch, int v) { return { 0, uint8_t(0xD0 | (ch - 1)), uint8_t(v), 0 }; }
MidiEvent cc(int ch, int c, int v) { return { 0, uint8_t(0xB0 | (ch - 1)), uint8_t(c), uint8_t(v) }; }
MidiEvent bend(int ch, double semis, double range = 48) {
    const int b = std::clamp(8192 + int(std::lround(semis / range * 8192)), 0, 16383);
    return { 0, uint8_t(0xE0 | (ch - 1)), uint8_t(b & 127), uint8_t(b >> 7) };
}
double hz(double n) { return 440 * std::pow(2, (n - 69) / 12); }
// the last n samples' level at a frequency (Hann), against a full sine
double at(const std::vector<float>& x, double f, int n = 9600) {
    double c = 0, s = 0;
    const size_t a = x.size() - size_t(n);
    for (int i = 0; i < n; ++i) { const double w = 0.5 - 0.5 * std::cos(2 * PI * i / n), p = 2 * PI * f * i / 48000; c += w * x[a + size_t(i)] * std::cos(p); s += w * x[a + size_t(i)] * std::sin(p); }
    return 4 * std::sqrt(c * c + s * s) / n;
}
bool has(const std::vector<float>& x, double n) { return at(x, hz(n)) > 0.02; }
double rms(const std::vector<float>& x, int n = 9600) { double e = 0; for (size_t i = x.size() - size_t(n); i < x.size(); ++i) e += double(x[i]) * x[i]; return std::sqrt(e / n); }
} // namespace

int main() {
    const std::string sine = patch(SINE);

    // ---------------------------------------------------------------- the zones
    {
        Rig r(song(sine));
        check(r.call("mpe")["lower"].integer(-1) == 0, "no zone until one is set: every channel is an ordinary one");
        r.zone(1, 7);
        Json z = r.call("mpe");
        check(z["lower"].integer(0) == 7 && z["upper"].integer(-1) == 0 && z["bend"].integer(0) == 48 && z["masterBend"].integer(0) == 2, "the MPE Configuration Message: a lower zone of 7, bends 48 and 2");
        r.zone(16, 10);
        z = r.call("mpe");
        check(z["upper"].integer(0) == 10 && z["lower"].integer(-1) == 4, "an upper zone of 10 takes channels from it (4 left)");
        r.zone(16, 0); r.zone(1, 0);
        z = r.call("mpe");
        check(z["lower"].integer(-1) == 0 && z["upper"].integer(-1) == 0, "0 members: the zone goes");
        z = r.call("mpe", "[{\"lower\":15,\"bend\":24}]");
        r.run(1);
        z = r.call("mpe");
        check(z["lower"].integer(0) == 15 && z["bend"].integer(0) == 24, "and by command, with its bend range");
    }
    // ---------------------------------------------------------------- bend
    {
        Rig r(song(sine));
        r.zone(1, 15);
        r.send({ on(2, 60), on(3, 67) });
        r.send({ bend(2, 5) });
        r.run(100);
        check(has(r.out, 65) && has(r.out, 67) && !has(r.out, 60), "two notes held: one bends 5 semitones, the other stays");
        r.send({ bend(1, 2, 2) });
        r.run(100);
        check(has(r.out, 67 + 0) && has(r.out, 69) && !has(r.out, 65), "the master channel's bend moves both, on its own range of 2");
        r.send({ bend(1, 0, 2), off(2, 60) });
        r.send({ bend(2, 0) });
        r.run(80);
        check(has(r.out, 65) && !has(r.out, 60), "let go, the tail keeps its bend though the channel moves on");
        r.send({ off(3, 67) }); r.run(400);
        r.send({ bend(4, -12), on(4, 72) });
        r.run(1); const size_t s = r.out.size(); r.run(79);
        r.out.erase(r.out.begin(), r.out.begin() + long(s) - BL);
        check(has(r.out, 60) && !has(r.out, 72), "a bend sent before a note is there as it starts");
    }
    { // one key under two fingers, each on its own channel
        Rig r(song(sine));
        r.zone(1, 15);
        r.send({ on(2, 60), on(3, 60) });
        r.send({ bend(2, 5) });
        r.run(100);
        check(has(r.out, 65) && has(r.out, 60), "one key on two channels: only the one that bends moves");
        r.send({ off(2, 60) });
        r.run(400);
        check(has(r.out, 60) && !has(r.out, 65), "and the one let go stops, the other sounds on");
        r.send({ off(3, 60) });
        r.run(400);
        check(!has(r.out, 60) && r.st.engine().status().heldNotes[0][0] == 0, "until it is let go too");
        // recorded: each its own start and length
        Rig t(song(sine, "", ""));
        t.zone(1, 15);
        t.st.setTransport(0, 1, 0, 100);
        t.st.command({ Command::Play });
        std::vector<std::pair<int, int>> ends;
        const auto play = [&](int blocks, const Midi& m) { // (the screen is not asked, which would take the notes itself)
            for (int i = 0; i < blocks; ++i) t.st.engine().process(t.L.data(), t.R.data(), nullptr, BL, m.data(), i == 0 ? int(m.size()) : 0);
            RecordEvent e;
            while (t.st.engine().popRecord(e)) if (e.dim < 0 && e.prog < 0 && !e.on) ends.push_back({ e.s, e.l });
        };
        const int two = 12000 / BL;
        play(two, {}); play(two, { on(2, 60) }); play(two, { on(3, 60) }); play(2 * two, { off(2, 60) }); play(2, { off(3, 60) });
        check(ends.size() == 2 && ends[0] == std::pair<int, int>(2, 4) && ends[1] == std::pair<int, int>(4, 6), "and they are recorded as two notes" + [&] { std::string l; for (const auto& x : ends) l += " " + std::to_string(x.first) + "+" + std::to_string(x.second); return l; }());
    }
    { // the same key by two fingers on one step: two notes in the song, each with its own length and its own bend
        Rig r(song(sine));
        r.zone(1, 15);
        r.st.setTransport(0, 1, 0, 100);
        r.st.command({ Command::Play });
        const int two = 12000 / BL;
        r.run(two);
        r.send({ on(2, 60, 90), on(3, 60, 110) }); r.run(two / 2);
        r.send({ bend(2, 5) }); r.run(two / 2);
        r.send({ off(2, 60) }); r.run(two);
        r.send({ off(3, 60) }); r.run(4);
        const Json notes = Json::parse(r.st.songJson(false))["tracks"][0]["patterns"][0]["notes"];
        std::string got;
        for (const Json& n : notes.items()) got += " " + std::to_string(n["s"].integer(-1)) + ":" + std::to_string(n["n"].integer(-1)) + " v" + std::to_string(n["v"].integer(-1)) + " l" + std::to_string(n["l"].integer(-1)) + (n["x"].isObject() && n["x"].dump().find("5") != std::string::npos ? " bent" : "");
        check(got == " 2:60 v90 l2 bent 2:60 v110 l4", "one key, one step, two fingers: two notes are written," + got);
    }
    { // the pedal under both: each finger's note is let go once
        Rig r(song(sine));
        r.zone(1, 15);
        r.send({ cc(1, 64, 127), on(2, 60), on(3, 60) }); r.run(4);
        r.send({ off(2, 60), off(3, 60) }); r.run(4);
        const auto down = [&] { int n = 0; const Status s = r.st.engine().status(); for (int i = 0; i < numVoices; ++i) n += s.heldNotes[0][i] != 0; return n; };
        check(down() == 2, "the pedal holds both (" + std::to_string(down()) + ")");
        r.send({ cc(1, 64, 0) }); r.run(4);
        check(down() == 0, "and lets go of both (" + std::to_string(down()) + ")");
    }
    {
        Rig r(song(sine));
        r.zone(1, 15);
        r.send({ cc(3, 101, 0), cc(3, 100, 0), cc(3, 6, 12), cc(3, 38, 0), on(2, 60) });
        r.send({ bend(2, 12, 12) });
        r.run(100);
        check(has(r.out, 72) && r.call("mpe")["bend"].integer(0) == 12, "RPN 0 on one member sets every member's range");
    }
    {
        Rig r(song(sine));
        r.send({ on(1, 60) }); r.send({ bend(1, 2, 2) }); r.run(100);
        check(has(r.out, 62), "without a zone a channel bends by 2, as before");
        r.send({ cc(1, 101, 0), cc(1, 100, 0), cc(1, 6, 7) }); r.send({ bend(1, 7, 7) }); r.run(100);
        check(has(r.out, 67), "and by what RPN 0 asks");
    }
    {
        Rig r(song(sine, "", "", 3)); // tracks on channels 1, 2, 3
        r.st.engine().selected = 2;
        r.zone(1, 15);
        r.send({ on(3, 60) }); r.run(10);
        const Status s = r.st.engine().status();
        check(s.heldNotes[0][0] == 61 && s.heldNotes[1][0] == 0 && s.heldNotes[2][0] == 0, "a zone's notes go to its master channel's track, whatever channel carries them");
        r.zone(1, 0); r.run(4);
        check(r.st.engine().status().heldNotes[0][0] == 0, "a key held as the zones change is let go");
    }
    { // ---------------------------------------------------------------- the set a player and a model read (Expr.h)
        Rig r(song(sine));
        ExprValues x = r.st.engine().newestNote(0);
        check(x.bend == 0 && x.press == 0 && x.slide == .5f && x.lift == 0, "no finger: the values at rest");
        r.zone(1, 15);
        r.send({ on(2, 60) });
        r.send({ bend(2, 24), press(2, 127), cc(2, 74, 127) }); r.run(80);
        x = r.st.engine().newestNote(0);
        check(std::fabs(x.bend - 24) < .05 && std::fabs(x.press - 1) < .01 && std::fabs(x.slide - 1) < .01 && x.lift == 0, "a finger's: bend " + f2(x.bend) + " semitones, press " + f2(x.press) + ", slide " + f2(x.slide));
        r.send({ bend(1, 2, 2) }); r.run(80);
        check(std::fabs(r.st.engine().newestNote(0).bend - 26) < .05, "the channel's bend added to the note's");
        r.send({ off(2, 60, 127) }); r.run(2);
        x = r.st.engine().newestNote(0);
        check(x.lift == 1 && x.press > .9f, "let go: lift is how fast, the rest stays as it was");
    }
    // ---------------------------------------------------------------- pressure and slide as sources
    {
        Rig r(song(patch(SINE, "{\"src\":15,\"dst\":\"VOICE VOLUME\",\"amt\":-100}")));
        r.zone(1, 15);
        r.send({ on(2, 60), on(3, 67) });
        r.send({ press(2, 127) }); r.run(100);
        check(!has(r.out, 60) && has(r.out, 67), "PRESSURE: one finger's moves its own note");
        r.send({ press(1, 127) }); r.run(100);
        check(rms(r.out) < 1e-3, "the master's moves them all");
    }
    {
        Rig r(song(patch(SINE, "{\"src\":28,\"dst\":\"VOICE VOLUME\",\"amt\":100}")));
        r.zone(1, 15);
        r.send({ on(2, 60), on(3, 67) }); r.run(80);
        const double rest = at(r.out, hz(60));
        r.send({ cc(2, 74, 0), cc(3, 74, 127) }); r.run(100);
        check(rest > 0.02 && at(r.out, hz(60)) < 0.02 * rest && at(r.out, hz(67)) > 1.8 * rest, "SLIDE: -1..1 about 64, a note each");
        Rig q(song(patch(SINE, "{\"src\":28,\"dst\":\"VOICE VOLUME\",\"amt\":100}")));
        q.send({ on(1, 60) }); q.run(80);
        const double a = at(q.out, hz(60));
        q.send({ cc(1, 74, 0) }); q.run(100);
        check(std::fabs(a / rest - 1) < 0.02 && at(q.out, hz(60)) < 0.02 * a, "without a zone SLIDE is the channel's CC 74, at rest until one comes");
    }
    // ---------------------------------------------------------------- CUBE X, Y, Z and the links between operators
    {
        const auto moved = [&](const std::string& p, std::initializer_list<MidiEvent> m) {
            Rig a(song(p), true), b(song(p), true);
            a.zone(1, 15); b.zone(1, 15);
            a.send({ on(2, 48) }); b.send({ on(2, 48) });
            a.block({}); b.block(Midi(m));
            a.run(100); b.run(100);
            double d = 0, e = 0;
            for (size_t i = a.out.size() - 9600; i < a.out.size(); ++i) { d += std::pow(a.out[i] - b.out[i], 2); e += std::pow(a.out[i], 2); }
            return e > 0 ? std::sqrt(d / e) : -1.0;
        };
        const std::string cube = "{\"type\":\"TABLE\",\"table\":\"ANALOG CUBE\",\"wave\":0,\"level\":80,\"pos\":64,\"posY\":64,\"posZ\":64,\"env\":{\"a\":1,\"d\":100,\"s\":100,\"r\":100}}";
        const std::string xyz = "{\"src\":29,\"dst\":\"OP A TABLE X\",\"amt\":50},{\"src\":28,\"dst\":\"OP A TABLE Y\",\"amt\":50},{\"src\":15,\"dst\":\"OP A TABLE Z\",\"amt\":50}";
        const std::string p = patch(cube, xyz);
        check(moved(p, {}) == 0, "CUBE: two alike are alike");
        const double y = moved(p, { cc(2, 74, 127) }), z = moved(p, { press(2, 127) });
        const double x = moved(p, { bend(2, 6) });
        check(x > 0.05 && y > 0.05 && z > 0.05, "bend moves its X, slide its Y, pressure its Z (" + f2(x) + ", " + f2(y) + ", " + f2(z) + ")");
        const std::string two = "{\"type\":\"OSC\",\"wave\":0,\"level\":80,\"env\":{\"a\":1,\"d\":100,\"s\":100,\"r\":100}},{\"type\":\"OSC\",\"wave\":0,\"level\":80,\"ratio\":2,\"env\":{\"a\":1,\"d\":100,\"s\":100,\"r\":100}}";
        const std::string route = "{\"src\":15,\"dst\":\"OP A FROM B\",\"amt\":100}";
        const double open = moved(patch(two, route, ",\"opLinks\":[[1,0,1,0]]"), { press(2, 127) });
        const double none = moved(patch(two, route), { press(2, 127) });
        check(open > 0.05 && none == 0, "the matrix: pressure opens B into A, from nothing (" + f2(open) + "); without the connection it does nothing");
        // The current Touch bank. Touch matrix and Touch coupled are legacy
        // song patches only (docs/machine/voices.md). Matrix routing is tested above.
        std::string presets;
        for (const char* d : { "ui", "../ui", "../../ui" }) if (presets = file(std::string(d) + "/presets/patches.json"); !presets.empty()) break;
        const Json bank = Json::parse(presets);
        bool foundCube = false, foundChoir = false;
        for (const auto& e : bank.items()) {
            const std::string name = e["name"].str("");
            if (name.rfind("Touch ", 0) != 0) continue;
            if (name == "Touch cube") foundCube = true;
            if (name == "Touch choir") foundChoir = true;
            const std::string q = e["patch"].dump();
            const double same = moved(q, {}), pr = moved(q, { press(2, 127) }), sl = moved(q, { cc(2, 74, 127) });
            check(same == 0 && pr > 0.1 && sl > 0.1, name + ": pressure moves it " + f2(pr) + ", slide " + f2(sl));
        }
        check(foundCube && foundChoir, "Touch cube and Touch choir are both in the factory bank");
        const auto& D = dests();
        int from = 0;
        for (const auto& d : D) from += d.field == F_OP_FROM;
        const int last = destIndex("OP D FROM C"); // (what came later, a rack's and the rest, is after them: numbers in old songs hold)
        check(from == 12 && last >= 12 && D[size_t(last - 11)].field == F_OP_FROM && destIndex("RACK 1") == last + 1, "twelve matrix destinations in a row, and later ones after them");
    }
    // ---------------------------------------------------------------- the mangles: a chord made of one key
    {
        Studio probe;
        std::string s = song(sine);
        const std::string at0 = "\"len\":16,";
        s.insert(s.find(at0) + at0.size(), "\"mangles\":[{\"type\":\"CHORD\",\"on\":1}],");
        Rig r(s);
        r.zone(1, 15);
        r.send({ on(2, 60) }); r.run(4);
        std::vector<int> notes;
        const Status st = r.st.engine().status();
        for (int i = 0; i < numVoices; ++i) if (st.heldNotes[0][i]) notes.push_back(st.heldNotes[0][i] - 1);
        r.send({ bend(2, 1) }); r.run(100);
        bool all = notes.size() >= 3;
        for (int n : notes) all = all && has(r.out, n + 1) && !has(r.out, n);
        check(all, "a CHORD made of one key bends whole (" + std::to_string(notes.size()) + " notes)");
    }
    // ---------------------------------------------------------------- a note's curves in the song
    {
        const std::string note = "{\"s\":0,\"n\":60,\"l\":16,\"v\":100,\"x\":{\"b\":[0,0,4,0,4.5,7],\"p\":[0,0,8,0,8.5,127]}}";
        Rig r(song(patch(SINE, "{\"src\":15,\"dst\":\"VOICE VOLUME\",\"amt\":-100}"), note));
        r.st.command({ Command::Play });
        const auto until = [&](double steps) { while (double(r.out.size()) < steps * 6000) r.block({}); }; // (a 1/16 at 120 is 6000 samples)
        until(3.6);
        const bool a = has(r.out, 60);
        until(7.6);
        const bool b = has(r.out, 67) && !has(r.out, 60);
        until(12);
        check(a && b && rms(r.out) < 1e-3, "a pattern note's curves: it bends 7 at its fourth step, its pressure shuts it at its eighth");
        r.run(10);
        const Json back = Json::parse(r.st.songJson(false));
        check(back["tracks"][0]["patterns"][0]["notes"][0]["x"]["b"].size() == 6, "and the song keeps them");
        std::string junk = song(sine, "{\"s\":0,\"n\":60,\"x\":{\"b\":[5,1,3,2,\"a\",null,1e99,1e99,-4,2],\"p\":7,\"y\":[]}},{\"s\":1,\"n\":60,\"x\":[1,2]},{\"s\":2,\"n\":60,\"x\":{}}");
        Rig j(junk); j.st.command({ Command::Play }); j.run(200);
        bool finite = true;
        for (float v : j.out) finite = finite && std::isfinite(v);
        check(finite, "curves that make no sense do no harm");
    }
    // ---------------------------------------------------------------- recorded, thinned, and played back the same
    {
        Rig r(song(sine));
        r.zone(1, 15);
        r.st.setTransport(0, 1, 0, 100);
        r.st.command({ Command::Play });
        const auto step = [&] { return double(r.out.size()) / 6000; };
        while (step() < 2) r.block({});
        r.send({ on(2, 60), on(3, 67) });
        int sent = 0;
        while (step() < 8) { const double q = std::min(1.0, (step() - 2) / 4); r.send({ bend(2, 3 * q), cc(3, 74, 64 + int(40 * q)) }); ++sent; }
        r.send({ off(2, 60), off(3, 67) });
        r.run(4);
        const Json notes = Json::parse(r.st.songJson(false))["tracks"][0]["patterns"][0]["notes"];
        const Json *a = nullptr, *b = nullptr;
        for (const auto& n : notes.items()) { if (n["n"].integer(0) == 60) a = &n; if (n["n"].integer(0) == 67) b = &n; }
        const bool got = a && b && (*a)["x"]["b"].size() >= 4 && (*b)["x"]["y"].size() >= 4;
        check(got && !(*a)["x"].has("y") && !(*b)["x"].has("b"), "recorded: the bend on one note, the slide on the other, nothing that did not move");
        check(got && (*a)["x"]["b"].size() / 2 <= 8, "a straight gesture of " + std::to_string(sent) + " messages kept as " + std::to_string(got ? (*a)["x"]["b"].size() / 2 : 0) + " points");
        const Json& pb = got ? (*a)["x"]["b"] : notes;
        check(got && std::fabs(pb[pb.size() - 1].num(0) - 3) < 0.05, "it ends where the finger did");
        r.st.command({ Command::Stop });
        r.st.setTransport(0, 0, 0, 100);
        r.run(400);
        r.out.clear();
        r.st.command({ Command::Play });
        while (step() < 7.8) r.block({});
        check(has(r.out, 63) && has(r.out, 67), "and played back it bends as it was played");
    }
    {
        std::vector<std::pair<float, float>> v;
        for (int i = 0; i < 4000; ++i) v.push_back({ float(i) / 100, 2 * std::sin(float(i) * 0.05f) });
        check(thinCurve(v, 0.02f).size() <= size_t(NoteExpr::maxPts), "a long vibrato still fits a curve's points");
    }
    std::printf(failures ? "%d FAILED\n" : "MPE TESTS PASSED\n", failures);
    return failures ? 1 : 0;
}
