// A kit of more than 8 pads (Model.h: Track::pads, padOf, padOfKey). A pattern's note is the pad's number and wraps at the
// kit's length; a key counts from C1 (36: pad 1). Checks: a kit of 16 plays pads 1, 9 and 16 by their notes and by their
// keys, one of 11 wraps at 11, one of 8 as ever; a pad past the eighth is muted, soloed, levelled, panned and sent on its
// own; the lanes PAD k MUTE, LEVEL, TUNE, TONE, SNAP and DECAY move that pad alone, and are heard on a pad that rings.
#include "../src/stellate88/Studio.h"
#include "../src/stellate88/Dests.h"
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

struct Rig {
    Studio studio;
    std::vector<float> L = std::vector<float>(BLOCK), R = std::vector<float>(BLOCK);
    Rig() { studio.prepare(SR, BLOCK); }
    Engine& e() { return studio.engine(); }
    void run(int blocks) { for (int b = 0; b < blocks; ++b) { e().process(L.data(), R.data(), nullptr, BLOCK); studio.idle(); } }
};

std::string kitOf(int n, int stripPad = -1, const std::string& strip = "") {
    std::string out = "[";
    for (int k = 0; k < n; ++k)
        out += std::string(k ? "," : "") + "{\"name\":\"P" + std::to_string(k + 1) + "\",\"algo\":11,\"filter\":0,\"level\":90,\"note\":60,\"ops\":[{\"type\":\"DRUM\",\"wave\":" +
               std::to_string(DR_TOM) + ",\"pos\":60,\"snap\":40,\"level\":90,\"coarse\":" + std::to_string(k - 8) + ",\"env\":{\"a\":0,\"d\":500,\"s\":0,\"r\":500}}]" +
               (k == stripPad ? ",\"strip\":" + strip : "") + "}";
    return out + "]";
}
std::string hit(int s, int n) { return "{\"s\":" + std::to_string(s) + ",\"n\":" + std::to_string(n) + ",\"l\":1,\"v\":100}"; }
std::string song(const std::string& kit, const std::string& notes, const std::string& track = "", const std::string& lanes = "") {
    return "{\"v\":3,\"name\":\"T\",\"bpm\":120,\"swing\":50,\"tracks\":[{\"name\":\"DR\",\"mode\":3,\"level\":80,\"pan\":0,\"human\":0,\"kit\":" + kit + track +
           ",\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[" + notes + "]" + lanes + "}]}],\"scenes\":[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[0]}],"
           "\"sections\":[{\"scene\":\"s1\",\"bars\":1}],\"fx\":[{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}]}";
}
std::string lane(const std::string& dst, int a, int b) { // (a on the first step, b from the second)
    return ",\"lanes\":[{\"dst\":\"" + dst + "\",\"vals\":[" + std::to_string(a) + "," + std::to_string(b) + ",-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1],\"play\":\"LOOP\",\"on\":1}]";
}
struct Heard { std::vector<float> L, R; std::vector<int> pads; };
Heard play(const std::string& s, double seconds = 1.0) {
    Rig rig;
    rig.studio.setSong(s);
    rig.studio.setTransport(0, 0, 0, 100);
    rig.run(16);
    std::vector<NoteLogEntry> log;
    log.reserve(256);
    rig.e().noteLog = &log;
    rig.studio.command({ Command::Play });
    Heard t;
    for (int b = 0; b < int(seconds * SR / BLOCK); ++b) { rig.run(1); t.L.insert(t.L.end(), rig.L.begin(), rig.L.end()); t.R.insert(t.R.end(), rig.R.begin(), rig.R.end()); }
    rig.e().noteLog = nullptr;
    for (const auto& x : log) t.pads.push_back(x.n);
    return t;
}
std::vector<int> keys(const std::string& s, const std::vector<int>& which) {
    Rig rig;
    rig.studio.setSong(s);
    rig.run(8);
    std::vector<NoteLogEntry> log;
    log.reserve(64);
    rig.e().noteLog = &log;
    for (int k : which) { Command c; c.type = Command::LiveNoteOn; c.a = 0; c.b = k; c.c = 100; rig.studio.command(c); rig.run(2); }
    rig.e().noteLog = nullptr;
    std::vector<int> out;
    for (const auto& x : log) out.push_back(x.n);
    return out;
}
double rms(const std::vector<float>& a, double from = 0, double to = 1e9) {
    double e = 0; size_t n = 0;
    for (size_t i = size_t(from * SR); i < a.size() && double(i) < to * SR; ++i, ++n) e += double(a[i]) * a[i];
    return n ? std::sqrt(e / double(n)) : 0;
}
std::string str(const std::vector<int>& v) { std::string s; for (int x : v) s += (s.empty() ? "" : " ") + std::to_string(x + 1); return s; }
} // namespace

int main() {
    const std::string k16 = kitOf(16), k8 = kitOf(8), k11 = kitOf(11);
    using V = std::vector<int>;
    // ------------------------------------------------------------ the rule
    const std::string three = hit(0, 0) + "," + hit(2, 8) + "," + hit(4, 15);
    const Heard a = play(song(k16, three));
    std::printf("     a kit of 16, the notes 0, 8, 15: pads %s\n", str(a.pads).c_str());
    check(a.pads == V({ 0, 8, 15 }), "a kit of 16: the notes 0, 8 and 15 play pads 1, 9 and 16");
    // (the log has the note as written, so a note past the kit is told by its sound)
    const auto same = [&](const std::string& kit, int n, int p) { return play(song(kit, hit(0, n)), 0.3).L == play(song(kit, hit(0, p)), 0.3).L && play(song(kit, hit(0, n)), 0.3).L != play(song(kit, hit(0, (p + 1) % 8)), 0.3).L; };
    check(same(k16, 16, 0) && same(k16, 36, 4), "and wrap at 16: 16 is pad 1, 36 pad 5");
    check(same(k11, 11, 0) && same(k11, 21, 10), "a kit of 11 wraps at 11");
    check(same(k8, 8, 0) && same(k8, 15, 7) && same(k8, 36, 4), "a kit of 8 wraps at 8, as ever");
    check(keys(song(k16, ""), { 36, 44, 51, 52 }) == V({ 0, 8, 15, 0 }), "the keys 36, 44, 51, 52 in a kit of 16: pads 1, 9, 16, 1");
    check(keys(song(k11, ""), { 36, 46, 47 }) == V({ 0, 10, 0 }), "36, 46, 47 in a kit of 11: pads 1, 11, 1");
    check(keys(song(k8, ""), { 36, 43, 44 }) == V({ 0, 7, 0 }), "36, 43, 44 in a kit of 8: pads 1, 8, 1");
    // ------------------------------------------------------------ mutes and solos
    for (int p : { 0, 8, 15 }) {
        V rest; for (int x : { 0, 8, 15 }) if (x != p) rest.push_back(x);
        const std::string bit = std::to_string(1 << p), name = "pad " + std::to_string(p + 1);
        check(play(song(k16, three, ",\"padMute\":" + bit)).pads == rest, name + " muted: the others play");
        check(play(song(k16, three, ",\"padSolo\":" + bit)).pads == V({ p }), name + " soloed: it alone plays");
        check(play(song(k16, three, "", lane("PAD " + std::to_string(p + 1) + " MUTE", 127, -1))).pads == rest, name + " muted by a lane: the others play");
    }
    // ------------------------------------------------------------ the strip
    for (int p : { 0, 8, 15 }) {
        const std::string name = "pad " + std::to_string(p + 1);
        const std::string own = hit(0, p), other = hit(0, p == 8 ? 15 : 8), quiet = "{\"level\":10}";
        const double whole = rms(play(song(k16, own)).L);
        const Heard low = play(song(kitOf(16, p, quiet), own));
        check(whole > 1e-3 && rms(low.L) < 0.25 * whole, name + "'s strip at level 10: quieter");
        check(std::fabs(rms(play(song(kitOf(16, p, quiet), other)).L) - rms(play(song(k16, other)).L)) < 1e-4, name + "'s strip leaves another pad's level");
        const Heard left = play(song(kitOf(16, p, "{\"pan\":-100}"), own));
        std::printf("     left %.4f right %.4f\n", rms(left.L), rms(left.R));
        check(rms(left.R) < 0.3 * rms(left.L), name + "'s strip panned left");
        const std::string L = "PAD " + std::to_string(p + 1) + " LEVEL";
        const double gone = rms(play(song(k16, own, "", lane(L, 0, 0))).L, 0.05);
        std::printf("     %s at 0: %.5f of %.5f\n", L.c_str(), gone, whole);
        check(gone < 0.05 * whole, L + " at 0: silent");
        check(std::fabs(rms(play(song(k16, other, "", lane(L, 0, 0))).L) - rms(play(song(k16, other)).L)) < 1e-4, L + " at 0: another pad as loud as before");
    }
    // ------------------------------------------------------------ the drum's own, on a pad that rings
    for (int p : { 0, 15 }) for (const char* what : { "TUNE", "TONE", "SNAP", "DECAY" }) {
        const std::string dst = "PAD " + std::to_string(p + 1) + " " + what;
        check(destIndex(dst) > 0, dst + " is a destination");
        const auto plain = play(song(k16, hit(0, p))), moved = play(song(k16, hit(0, p), "", lane(dst, 127, 127))), other = play(song(k16, hit(0, 5), "", lane(dst, 127, 127)));
        check(plain.L != moved.L, dst + " at the top moves its pad");
        check(other.L == play(song(k16, hit(0, 5))).L, dst + " leaves another pad sample for sample");
    }
    {   // step 2 is at 125 ms: the pad struck on step 1 rings, and the lane reaches it there
        const auto still = play(song(k16, hit(0, 15), "", lane("PAD 16 TUNE", 0, 0)), 0.5), turned = play(song(k16, hit(0, 15), "", lane("PAD 16 TUNE", 0, 127)), 0.5);
        const size_t at = size_t(0.125 * SR);
        size_t first = 0;
        while (first < still.L.size() && still.L[first] == turned.L[first]) ++first;
        std::printf("     PAD 16 TUNE turned at 125 ms: the sound changes at %.1f ms\n", 1000.0 * double(first) / SR);
        check(first + 2 * BLOCK >= at && first <= at + 4 * BLOCK, "a pad that rings hears its TUNE lane within a block or two");
        const double d0 = rms(play(song(k16, hit(0, 15), "", lane("PAD 16 DECAY", 0, 0))).L, 0.3, 0.8), d1 = rms(play(song(k16, hit(0, 15), "", lane("PAD 16 DECAY", 127, 127))).L, 0.3, 0.8);
        check(d1 > 4 * d0, "PAD 16 DECAY: longer at the top than at the bottom");
    }
    std::printf("\n%s (%d failures)\n", failures ? "FAILED" : "all passed", failures);
    return failures ? 1 : 0;
}
