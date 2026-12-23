// A rack's AUX OUTs (docs/RACKS.md, Other outputs; src/stellate88/RackOuts.h), each into a GROUP. The method is
// s88pdc's: a rack that says a sound at its main output and the same sound upside down at an AUX OUT, the two sent to
// the master by different roads, is silence there only if they are as loud and in time to the sample.
//   - with nothing late, with a late insert on the track, on the GROUP, on both, on another track; and not with PDC off;
//   - a chord, notes that cut each other short, a glide, any block size, the pan and the JUICE;
//   - each output is in its own GROUP and no other; the voices add up;
//   - with no GROUP (none chosen, or one the song has not) it is the main output's, and nothing is lost;
//   - mute and solo, of the track and of the GROUP; the track's fader leaves it alone;
//   - a number that is not one stays out of the GROUP, and the next note plays; nothing is allocated while it plays;
//   - a KEY taken from the track hears its outputs too;
//   - an output leaves with no click as a note is cut short.
#include "../src/stellate88/Studio.h"
#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <new>
#include <string>
#include <vector>

static std::atomic<bool> counting { false };
static std::atomic<int> made { 0 };
void* operator new(std::size_t n) { if (counting) ++made; if (void* p = std::malloc(n ? n : 1)) return p; throw std::bad_alloc(); }
void* operator new[](std::size_t n) { return operator new(n); }
void operator delete(void* p) noexcept { std::free(p); }
void operator delete[](void* p) noexcept { std::free(p); }
void operator delete(void* p, std::size_t) noexcept { std::free(p); }
void operator delete[](void* p, std::size_t) noexcept { std::free(p); }

using namespace s88;

namespace {
int failures = 0;
void check(bool ok, const std::string& what) { std::printf("%s %s\n", ok ? "ok  " : "FAIL", what.c_str()); if (!ok) ++failures; }
constexpr double SR = 48000;
constexpr int N = 1000; // a late insert's delay
using S = std::string;
S num(double x) { return std::to_string(x); }

// a rack's voice: a sine at MAIN times its main output, and at A, B times (twice the pitch for B) its AUX OUTs 1 and 2
S rack(double main, double a, double b = 0, double juice = 0) {
    S code = "[\"BSIN\",2,0,0],[\"BADD\",4,0,0],[\"BSIN\",4,4,0],[\"BSET\",5,0,0," + num(main) + "],[\"BMUL\",0,2,5]";
    auto out = [&](int port, int reg, double g) { code += ",[\"BSET\",5,0,0," + num(g) + "],[\"BMUL\",5," + std::to_string(reg) + ",5],[\"BSEND\",0,5,0," + std::to_string(port) + "],[\"BSEND\",0,5,0," + std::to_string(port + 1) + "]"; };
    if (a != 0) out(8, 2, a);
    if (b != 0) out(10, 4, b);
    code += ",[\"BMOV\",1,0,0]";
    return "{\"mc\":4,\"name\":\"R\",\"knobs\":[\"\",\"\",\"\",\"\"],\"tool\":\"VOICE\",\"lines\":[],\"init\":[],\"code\":[],\"juice\":" + num(juice) + ",\"gain\":1,\"wave\":{\"mc\":4,\"name\":\"R\",\"lines\":[],\"init\":[0,0,0,0,0,0],\"code\":[" + code + "]}}";
}
S hit(int s, int n, int l) { return "{\"s\":" + std::to_string(s) + ",\"n\":" + std::to_string(n) + ",\"l\":" + std::to_string(l) + ",\"v\":100}"; }
S track(const S& notes, const S& extra = "", int mode = 0, int level = 80, const S& patch = "", int pan = 0) {
    return "{\"name\":\"T\"" + extra + ",\"mode\":" + std::to_string(mode) + ",\"level\":" + std::to_string(level) + ",\"pan\":0,\"patch\":{\"algo\":11,\"filter\":0,\"level\":90,\"slop\":0" + patch +
           ",\"ops\":[{\"type\":\"TABLE\",\"live\":1,\"table\":\"R\",\"level\":100,\"pan\":" + std::to_string(pan) + ",\"env\":{\"a\":1,\"d\":100,\"s\":100,\"r\":20}}]},\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[" + notes + "]}]}";
}
S group(const S& extra = "") { return "{\"name\":\"G\",\"level\":80,\"pan\":0" + extra + ",\"inserts\":[{\"type\":\"FILTER\",\"on\":0}]}"; }
S song(const S& micro, const std::vector<S>& tracks, const std::vector<S>& groups) {
    S t, g, pats;
    for (size_t k = 0; k < tracks.size(); ++k) { t += (k ? "," : "") + tracks[k]; pats += k ? ",0" : "0"; }
    for (size_t k = 0; k < groups.size(); ++k) g += (k ? "," : "") + groups[k];
    return "{\"v\":4,\"name\":\"T\",\"bpm\":120,\"swing\":50,\"key\":0,\"scale\":\"MINOR\",\"master\":80,\"tables\":[{\"name\":\"R\",\"frames\":[\"" + S(342, 'f') + "==\"],\"design\":0}],\"tracks\":[" + t + "],\"groups\":[" + g + "],\"scenes\":[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[" + pats +
           "]}],\"sections\":[{\"scene\":\"s1\",\"bars\":4}],\"fx\":[{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}],\"machine\":{\"dac\":\"CLEAN\"},\"micro\":[" + micro + "]}";
}
struct Late { int t, k, n; };
struct Opts { int block = 256; bool pdc = true; double secs = 1.5; };
std::vector<float> render(const S& js, const std::vector<Late>& late = {}, Opts o = {}) {
    Studio studio;
    studio.prepare(SR, o.block);
    if (!studio.setSong(js)) check(false, "the song loads");
    studio.setTransport(0, 0, 0, 100);
    Engine& e = studio.engine();
    e.pdcOn = o.pdc;
    std::vector<float> L(size_t(o.block)), R(size_t(o.block)), out;
    e.process(L.data(), R.data(), nullptr, o.block);
    for (const Late& q : late) e.testLatency(q.t, q.k, q.n);
    for (int b = 0; b < int(0.3 * SR / o.block); ++b) { // (the glides and the waits settled)
        e.process(L.data(), R.data(), nullptr, o.block); studio.idle(); }
    e.command({ Command::Play });
    made = 0;
    counting = true;
    out.reserve(size_t(o.secs * SR) + size_t(o.block));
    made = 0;
    for (int b = 0; b < int(o.secs * SR / o.block); ++b) { e.process(L.data(), R.data(), nullptr, o.block); out.insert(out.end(), L.begin(), L.end()); }
    counting = false;
    if (made != 0) check(false, "nothing is allocated on the audio thread (" + std::to_string(made) + ")");
    return out;
}
double rms(const std::vector<float>& x) { double s = 0; for (float v : x) s += double(v) * v; return std::sqrt(s / double(std::max<size_t>(1, x.size()))); }
double db(double x) { return 20 * std::log10(x + 1e-12); }
double diffDb(const std::vector<float>& a, const std::vector<float>& b) { std::vector<float> d(std::min(a.size(), b.size())); for (size_t i = 0; i < d.size(); ++i) d[i] = a[i] - b[i]; return db(rms(d)) - db(rms(b)); }
// how much of x is a tone of hz (a Hann window, so that another tone is not in it)
double tone(const std::vector<float>& x, double hz) {
    double c = 0, s = 0;
    for (size_t i = 0; i < x.size(); ++i) { const double w = 1 - std::cos(2 * 3.14159265358979 * double(i) / double(x.size())), p = 2 * 3.14159265358979 * hz * double(i) / SR; c += w * x[i] * std::cos(p); s += w * x[i] * std::sin(p); }
    return 2 * std::hypot(c, s) / double(x.size());
}
const S TO1 = ",\"auxOut\":[1,0,0,0]", ONE = hit(0, 45, 16), CHORD = hit(0, 45, 16) + "," + hit(0, 52, 12) + "," + hit(2, 57, 8);
} // namespace

int main() {
    // ---- in time and as loud
    const S up = rack(1, 0.001), pair = rack(1, -1);
    auto left = [&](const S& notes, const std::vector<Late>& late, Opts o = {}, int mode = 0, const S& patch = "", const S& rk = "", int pan = 0) {
        const S other = track(hit(0, 45, 16), ",\"mute\":1");
        const double all = db(rms(render(song(up, { track(notes, TO1, mode, 80, patch, pan), other }, { group() }), late, o)));
        return db(rms(render(song(rk.empty() ? pair : rk, { track(notes, TO1, mode, 80, patch, pan), other }, { group() }), late, o))) - all;
    };
    auto quiet = [&](double d, const S& what, double than = -90) { check(d < than, what + " (" + num(d) + " dB)"); };
    quiet(left(ONE, {}), "nothing late: an output and the main output, upside down, cancel");
    quiet(left(ONE, { { 0, 0, N } }), "a late insert on the track: the output waits for it");
    quiet(left(ONE, { { -1, 0, N } }), "a late insert on the GROUP: the track waits for it");
    quiet(left(ONE, { { 0, 0, N }, { -1, 0, 377 } }), "both");
    quiet(left(ONE, { { 1, 0, N } }), "another track late");
    check(left(ONE, { { 0, 0, N } }, { 256, false }) > -20, "and with the delay compensation off they do not");
    quiet(left(CHORD, { { 0, 0, N } }), "a chord: every voice");
    quiet(left(CHORD, { { 0, 0, N } }, {}, 1, "", "", 40), "panned");
    quiet(left(hit(0, 45, 3) + "," + hit(2, 45, 3) + "," + hit(4, 50, 3) + "," + hit(5, 45, 3), {}, {}, 1), "one voice, its notes cut short", -60);
    quiet(left(CHORD + "," + hit(4, 50, 8) + "," + hit(6, 62, 8), {}, {}, 0, ",\"voices\":2"), "more notes than voices", -60);
    for (int block : { 64, 100, 480 }) quiet(left(CHORD, { { 0, 0, N } }, { block }), "a block of " + std::to_string(block));
    { // into a GROUP the track goes to as well, and one that goes to another
        const S g2 = song(pair, { track(ONE, ",\"out\":1,\"auxOut\":[1,0,0,0]", 0, 100) }, { group(), group() });
        quiet(db(rms(render(g2, { { 0, 0, N } }))) - db(rms(render(song(up, { track(ONE, ",\"out\":1,\"auxOut\":[1,0,0,0]", 0, 100) }, { group(), group() })))), "track and output in one GROUP");
    }
    { // an operator that goes to a GROUP by itself (Op::out): two alike but for the sign, one there and one in the main output
        auto two = [&](const S& extra, const std::vector<Late>& late, const S& g = "") {
            const S op = ",\"type\":\"TABLE\",\"live\":1,\"level\":100,\"env\":{\"a\":1,\"d\":100,\"s\":100,\"r\":20}}";
            const S tr = "{\"name\":\"T\"" + extra + ",\"mode\":0,\"level\":100,\"pan\":0,\"patch\":{\"algo\":11,\"filter\":0,\"level\":90,\"slop\":0,\"ops\":[{\"table\":\"R\"" + op + ",{\"table\":\"R\",\"out\":1" + op + "]},\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[" + ONE + "]}]}";

            return db(rms(render(song(up, { tr, track(hit(0, 45, 16), ",\"mute\":1") }, { group(g) }), late)));
        };
        const double all = two("", {}), late = two("", { { 0, 0, N } }), gone = two(",\"mute\":1", {}), half = two("", {}, ",\"mute\":1");
        check(all > -40 && half < all - 1, "an operator with a GROUP of its own is heard there (" + num(all) + ", without it " + num(half) + " dB)");
        check(std::fabs(late - all) < 0.1, "a late insert on the track: the two still add up in time (" + num(late - all) + " dB)");
        check(gone < -90, "and the track's mute takes it too (" + num(gone) + " dB)");
    }
    // ---- where it goes: the main output 110 Hz at A2, output 1 the same, output 2 an octave up
    const double A2 = 110;
    auto heard = [&](const S& extra, const std::vector<S>& groups, int level = 80, double main = 0) { const auto x = render(song(rack(main, 0.5, 0.5), { track(ONE, extra, 0, level), track(ONE, ",\"mute\":0,\"solo\":0", 0, 0) }, groups)); return std::pair<double, double>(db(tone(x, A2)), db(tone(x, 2 * A2))); };
    const S BOTH = ",\"auxOut\":[1,2,0,0]", OFF = ",\"mute\":1", SOLO = ",\"solo\":1";
    const auto all = heard(BOTH, { group(), group() }), no1 = heard(BOTH, { group(OFF), group() }), no2 = heard(BOTH, { group(), group(OFF) });
    check(all.first > -40 && all.second > -40, "two outputs are heard (" + num(all.first) + ", " + num(all.second) + " dB)");
    check(no1.first < -90 && std::fabs(no1.second - all.second) < 0.5, "GROUP 1 muted takes output 1 alone (" + num(no1.first) + ", " + num(no1.second) + ")");
    check(no2.second < -90 && std::fabs(no2.first - all.first) < 0.5, "GROUP 2 muted takes output 2 alone");
    const auto fade = heard(BOTH, { group(), group() }, 0);
    check(std::fabs(fade.first - all.first) < 0.1 && std::fabs(fade.second - all.second) < 0.1, "the track's fader is the main output's");
    const auto mute = heard(BOTH + OFF, { group(), group() }), solo = heard(BOTH + SOLO, { group(), group() }), gsolo = heard(BOTH, { group(SOLO), group() });
    check(mute.first < -90 && mute.second < -90, "the track muted: all of it");
    check(std::fabs(solo.first - all.first) < 0.5 && std::fabs(solo.second - all.second) < 0.5, "the track soloed: all of it (" + num(solo.first) + ", " + num(solo.second) + ")");
    check(std::fabs(gsolo.first - all.first) < 0.5 && gsolo.second < -90, "a GROUP soloed: what goes into it (" + num(gsolo.first) + ", " + num(gsolo.second) + ")");
    // ---- no GROUP: the main output's
    const auto plain = render(song(rack(1.5, 0), { track(CHORD) }, { group() }));
    quiet(diffDb(render(song(rack(1, 0.5), { track(CHORD) }, { group() })), plain), "no GROUP chosen: in the main output");
    quiet(diffDb(render(song(rack(1, 0.5), { track(CHORD, ",\"auxOut\":[3,0,0,0]") }, { group() })), plain), "a GROUP the song has not: in the main output");
    quiet(diffDb(render(song(rack(1, 0.5), { track(CHORD, ",\"para\":1,\"auxOut\":[1,0,0,0]") }, { group() })), render(song(rack(1.5, 0), { track(CHORD, ",\"para\":1") }, { group() }))), "a PARAPHONIC track: in the main output");
    // ---- voices add up; the block does not matter
    {
        const auto a = render(song(rack(0, 1), { track(hit(0, 45, 16), TO1) }, { group() })), b = render(song(rack(0, 1), { track(hit(0, 52, 16), TO1) }, { group() })), ab = render(song(rack(0, 1), { track(hit(0, 45, 16) + "," + hit(0, 52, 16), TO1) }, { group() }));
        std::vector<float> sum(a.size());
        for (size_t i = 0; i < a.size(); ++i) sum[i] = a[i] + b[i];
        quiet(diffDb(ab, sum), "two notes are the sum of each", -40); // (the master's own curve)
        const auto x = render(song(rack(0.5, 0.5, 0.5, 60), { track(CHORD, BOTH) }, { group(), group() }), { { 0, 0, N } }, { 64 }), y = render(song(rack(0.5, 0.5, 0.5, 60), { track(CHORD, BOTH) }, { group(), group() }), { { 0, 0, N } }, { 256 });
        check(rms(x) > 0.001 && rms(y) > 0.001 && std::fabs(db(rms(x)) - db(rms(y))) < 0.05, "with JUICE, in blocks of 64 and of 256");
    }
    { // ---- a KEY is the whole track: a gate on another opens by an output that has gone to a (muted) GROUP
        auto gated = [&](double a) { return db(tone(render(song(rack(0, a, 0.000001), { track(ONE, BOTH), track(ONE, ",\"inserts\":[{\"type\":\"NOISE GATE\",\"p\":[40,100,0,0],\"key\":0}],\"auxOut\":[0,0,0,0]") }, { group(OFF), group(OFF) })), A2)); };
        check(gated(1) > -40, "an output in a GROUP is in the track's KEY (" + num(gated(1)) + " dB)");
        const auto shut = render(song(rack(0, 1), { track(ONE, BOTH), track(ONE, ",\"inserts\":[{\"type\":\"NOISE GATE\",\"p\":[40,100,0,0],\"key\":2}]"), track("") }, { group(OFF), group(OFF) }));
        check(db(tone(shut, A2)) < -80, "and a silent track's KEY keeps the gate shut (" + num(db(tone(shut, A2))) + " dB)");
    }
    // ---- a bad number
    {
        S bad = rack(1, 0.5);
        const S from = "[\"BSEND\",0,5,0,8]";
        bad.replace(bad.find(from), from.size(), "[\"BSET\",5,0,0,1e30],[\"BMUL\",5,5,5],[\"BMUL\",5,5,2],[\"BSEND\",0,5,0,8]");
        const auto x = render(song(bad, { track(ONE, TO1) }, { group() }));
        bool ok = true;
        for (float v : x) ok = ok && std::isfinite(v) && std::fabs(v) < 2;
        check(ok && tone(x, A2) > 0.001, "an output that overflows stays out of the GROUP, and the main output plays");
    }
    { // ---- no click: the largest step of an output's sound while its notes cut each other short, against a held note's
        auto step = [](const std::vector<float>& x) { float m = 0; for (size_t i = 1; i < x.size(); ++i) m = std::max(m, std::fabs(x[i] - x[i - 1])); return double(m); };
        const S cut = hit(0, 45, 2) + "," + hit(1, 45, 2) + "," + hit(2, 45, 2) + "," + hit(3, 45, 2) + "," + hit(4, 45, 2) + "," + hit(5, 45, 2);
        const double held = step(render(song(rack(0, 1), { track(ONE, TO1, 1) }, { group() }))), now = step(render(song(rack(0, 1), { track(cut, TO1, 1) }, { group() })));
        const double stolen = step(render(song(rack(0, 1), { track(cut, TO1, 0, 80, ",\"voices\":1") }, { group() })));
        check(stolen < 4 * held, "nor one whose voice is taken (" + num(stolen) + ")");
        check(now < 4 * held, "a note cut short leaves an output with no click (" + num(now) + " against " + num(held) + ")");
    }
    std::printf(failures ? "\n%d FAILED\n" : "\nALL PASSED\n", failures);
    return failures ? 1 : 0;
}
