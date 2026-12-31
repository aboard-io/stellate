// The tabla is a player and two drums (docs/HANDS.md): a stroke takes from what still rings on its own skin (HandKind.cpp,
// kind::Laid). Checks: a phrase is the same samples whatever the size of the block; a voice taken away or fading touches
// nothing more and strikes nothing more; two sounds are two pairs of drums, the voices of a MANGLE layer one; a held roll's
// strokes are strokes like the others.
//   build/s88tabla cost    thirty-one strokes ringing and one more every 5 ms: the time a sample, and the longest block
#include "../src/stellate88/Kinds.h"
#include "../src/stellate88/Hand.h"
#include "../src/stellate88/Studio.h"
#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <memory>
#include <string>
#include <vector>

using namespace s88;
namespace {
int failures = 0;
void check(bool ok, const std::string& w) { std::printf("%s %s\n", ok ? "ok  " : "FAIL", w.c_str()); if (!ok) ++failures; }
std::string num(double v) { char b[40]; std::snprintf(b, sizeof b, "%.3g", v); return b; }
constexpr double SR = 48000;
constexpr int GE = 60, KE = 61, NA = 62, TE = 63, TIN = 64, TUN = 65, DHA = 67, TIRAKITA = 68, SLIDING = 70; // STROKE at 0: the keys

std::string op(int wave, int snap = 0, const std::string& more = "") {
    return "{\"type\":\"HAND\",\"wave\":" + std::to_string(wave) + ",\"pos\":64,\"posY\":64,\"posZ\":0,\"damp\":50,\"cons\":0,\"snap\":" + std::to_string(snap) + ",\"level\":80,\"env\":{\"a\":0,\"d\":6000,\"s\":100,\"r\":2500}" + more + "}";
}
std::string patch(const std::string& o, const std::string& more = "") {
    return "{\"name\":\"P\",\"algo\":11,\"filter\":0,\"level\":80,\"slop\":0,\"lfo\":[{\"shape\":0,\"rate\":0},{\"shape\":0,\"rate\":0}]" + more + ",\"ops\":[" + o + ",{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}]}";
}
std::string song(const std::string& track, const std::string& notes = "", const std::string& sections = "[{\"scene\":\"s1\",\"bars\":4}]", const std::string& more = "") {
    return "{\"v\":5,\"name\":\"T\",\"bpm\":120,\"swing\":50,\"key\":0,\"master\":70,\"machine\":{\"dac\":\"CLEAN\"},\"mix\":{\"limiter\":0,\"glue\":0,\"tape\":0,\"monoBass\":0,\"comp\":0}" + more +
           ",\"tracks\":[{\"name\":\"A\",\"level\":70,\"pan\":0,\"human\":0,\"follow\":\"OFF\",\"sends\":[0,0,0]," + track + ",\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[" + notes +
           "]}]}],\"scenes\":[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[0]},{\"id\":\"s2\",\"name\":\"B\",\"pats\":[-1]}],\"sections\":" + sections + ",\"buses\":[]}";
}
std::string poly(const std::string& p) { return "\"mode\":0,\"patch\":" + p; }
struct Pad { int note; int choke; };
std::string kit(const std::vector<Pad>& pads) {
    std::string s = "\"mode\":3,\"kit\":[";
    for (size_t i = 0; i < pads.size(); ++i) s += (i ? "," : "") + patch(op(kind::HAND_TABLA), ",\"note\":" + std::to_string(pads[i].note) + ",\"choke\":" + std::to_string(pads[i].choke));
    return s + "]";
}
struct Key { double at; int note, vel; }; // (seconds; vel 0: let go)
std::vector<float> play(const std::string& s, const std::vector<Key>& keys, double secs, int block = 128, bool runs = false, bool expectSteal = false) {
    Studio st; st.prepare(SR, 512);
    if (!st.setSong(s)) { check(false, "the song loads"); return std::vector<float>(size_t(secs * SR)); }
    std::vector<float> L(512), R(512), out;
    for (int b = 0; b < 15; ++b) { st.engine().process(L.data(), R.data(), nullptr, 512); st.idle(); } // (7680 samples: a whole number of any of the blocks)
    if (runs) { st.setTransport(1, 0, 0, 100); st.command({ Command::Play }); }
    for (long at = 0; at < long(secs * SR); at += block) {
        std::vector<MidiEvent> ev;
        for (const Key& k : keys) { const long i = std::lround(k.at * SR); if (i >= at && i < at + block) ev.push_back({ int(i - at), uint8_t(k.vel ? 0x90 : 0x80), uint8_t(k.note), uint8_t(k.vel) }); }
        st.engine().process(L.data(), R.data(), nullptr, block, ev.data(), int(ev.size())); st.idle();
        out.insert(out.end(), L.begin(), L.begin() + block);
    }
    if (expectSteal) check(st.engine().status().stolen[0] == 1, "one stroke actually faded for the third");
    out.resize(size_t(secs * SR));
    return out;
}
double db(const std::vector<float>& a, double t0, double t1) { double e = 0; long n = 0; for (size_t i = size_t(t0 * SR); i < size_t(t1 * SR) && i < a.size(); ++i, ++n) e += double(a[i]) * a[i]; return 10 * std::log10(e / double(std::max(n, 1L)) + 1e-14); }
double apart(const std::vector<float>& a, const std::vector<float>& b) { double m = 0; for (size_t i = 0; i < a.size(); ++i) m = std::max(m, double(std::fabs(a[i] - b[i]))); return m; }

void blocks() {
    // (moments that fall on no block's edge. A second, and no pad struck twice: every voice draws from its track's dice at each
    // control block, so where one ends or is taken away a draw more or less moves the chance of all that follow, on any
    // instrument. order() has the long phrase, with a die of its own for each stroke)
    std::vector<Key> phrase, roll;
    const int words[] = { GE, KE, TUN, DHA, TE, TIN, NA, TIRAKITA, GE, TUN, KE, TE, DHA, SLIDING, NA, TE };
    double at = .0101;
    for (int k = 0; k < 40; ++k) { phrase.push_back({ at, words[k % 16], 60 + (k * 37) % 60 }); phrase.push_back({ at + .09, words[k % 16], 0 }); at += k % 3 ? .0613 : .1127; }
    for (const Key& k : { Key { .0101, TUN, 100 }, Key { .31, TE, 100 }, Key { .37, TE, 0 }, Key { .4203, GE, 90 }, Key { .9, NA, 80 }, Key { 1.21, NA, 0 }, Key { 1.4, TUN, 0 }, Key { 1.7, GE, 0 } }) roll.push_back(k);
    std::vector<Pad> pads; for (int n : { GE, NA, KE, TE, TIN, TUN, 66, DHA }) pads.push_back({ n, 0 });
    std::vector<Key> hits; for (int k = 0; k < 8; ++k) hits.push_back({ .0101 + k * .0613, 36 + (k * 3 + 5) % 8, 70 + k * 7 });
    const struct { const char* name; std::string s; std::vector<Key> keys; double secs; } C[] = {
        { "a phrase", song(poly(patch(op(kind::HAND_TABLA)))), phrase, 1 },
        { "a kit", song(kit(pads)), hits, 1 },
        { "a held roll with strokes over it", song(poly(patch(op(kind::HAND_TABLA, 70)))), roll, 2 },
        { "a phrase on the pakhawaj (whose strokes know nothing of each other)", song(poly(patch(op(kind::HAND_PAKHAWAJ)))), phrase, 1 } };
    for (const auto& c : C) {
        const auto a = play(c.s, c.keys, c.secs, 32); double top = 0; for (float x : a) top = std::max(top, double(std::fabs(x)));
        std::string said; bool same = top > .01;
        for (int n : { 128, 256, 480 }) { const double d = apart(a, play(c.s, c.keys, c.secs, n)); same = same && d == 0; said += (said.empty() ? "" : ", ") + num(20 * std::log10(d / top + 1e-12)); }
        check(same, std::string(c.name) + " in blocks of 32 and of 128, 256 and 480 is the same samples (apart by " + said + " dB)");
    }
}

void taken() {
    { // the same pad again 8 samples later: the first has begun and is a ghost
        const std::string s = song(kit({ { GE, 0 } }));
        const auto one = play(s, { { .02, 36, 100 } }, 1), two = play(s, { { .02, 36, 100 }, { .02 + 8 / SR, 36, 100 } }, 1);
        const double a = db(one, .05, .1) - db(one, .5, .6), b = db(two, .05, .1) - db(two, .5, .6);
        check(std::fabs(a - b) < 4, "a stroke that replaces another rings as long as one alone (it falls by " + num(b) + " dB and " + num(a) + ")");
    }
    { // te re ke ta stopped before its ke: by the choke of the kit
        const auto with = [&](int first) { return play(song(kit({ { GE, 0 }, { first, 1 }, { TE, 1 } })), { { .02, 36, 100 }, { .1, 37, 100 }, { .22, 38, 100 } }, 1); };
        const double a = db(with(TE), .5, .7), b = db(with(TIRAKITA), .5, .7);
        check(std::fabs(a - b) < 1, "a stroke choked before its last blows takes nothing from the other drum (" + num(b) + " dB left, and " + num(a) + " without them)");
    }
    // fe0ee0b75: quietest first among held notes. Force the first to
    // yield in both cases, with and without an intervening key-up.
    for (bool release : {false, true}) {
        const auto with = [&](int first) {
            std::vector<Key> keys{{.02, first, release ? 100 : 40}, {.03, GE, 100}};
            if (release) keys.push_back({.04, first, 0});
            keys.push_back({.1555, NA, 100});
            return play(song(poly(patch(op(kind::HAND_TABLA))), "", R"([{"scene":"s1","bars":4}])",
                             R"(,"limits":{"voices":2})"), keys, 1, 128, false, true);
        };
        const double a = db(with(TE), .5, .7), b = db(with(TIRAKITA), .5, .7);
        check(a > -100 && std::fabs(a - b) < 1, "nor does one that fades to make room (" + num(b) + " dB left, and " + num(a) + ")");
    }
}

void pairs() {
    { // the last sixteenth of a bar on one sound, the first of the next on another
        const std::string notes = "{\"s\":14,\"n\":65,\"l\":1,\"v\":110}", te = "{\"s\":0,\"n\":63,\"l\":1,\"v\":60}";
        const std::string sounds = ",\"sounds\":[{\"name\":\"B\",\"patch\":" + patch(op(kind::HAND_TABLA)) + "}]";
        const auto with = [&](int sound, bool stroke) {
            std::string s = song(poly(patch(op(kind::HAND_TABLA))) + sounds, notes, "[{\"scene\":\"s1\",\"bars\":1},{\"scene\":\"s2\",\"bars\":1,\"pc\":[" + std::to_string(sound) + "]}]");
            s.replace(s.find("]}]}],\"scenes\""), 2, "]},{\"name\":\"B\",\"len\":16,\"notes\":[" + (stroke ? te : std::string()) + "]}"); s.replace(s.find("[-1]"), 4, "[1]");
            return db(play(s, {}, 2.7, 128, true), 2.3, 2.5);
        };
        const double alone = with(1, false), other = with(1, true), same = with(0, true);
        check(same < alone - 8, "te on the same sound damps the tun before it (" + num(same) + " dB, " + num(alone) + " alone)");
        check(std::fabs(other - alone) < 2, "te on another sound does not (" + num(other) + " dB)");
    }
    { // a MANGLE layer: a chain that does nothing still puts the operator on the layer's voices
        const auto with = [&](bool layer, bool stroke) {
            std::vector<Key> k { { .02, TUN, 110 }, { .1, TUN, 0 } }; if (stroke) { k.push_back({ .2, TE, 60 }); k.push_back({ .25, TE, 0 }); }
            return db(play(song(poly(patch(op(kind::HAND_TABLA, 0, layer ? ",\"mangles\":[{\"type\":\"ROLL\",\"on\":1,\"p\":{\"chance\":0,\"count\":2,\"decay\":20}}]" : "")))), k, 1), .5, .7);
        };
        const double plain = with(false, false) - with(false, true), layer = with(true, false) - with(true, true);
        check(plain > 8 && layer > 8, "te damps tun by " + num(plain) + " dB, and by " + num(layer) + " on a MANGLE layer");
    }
}

struct Note { // a stroke by itself, on a pair of drums it shares
    kind::State st; alignas(16) float buf[kind::memLen]; Op op; kind::Ctl c; double sum = 0;
    void begin(int note, float snap, uint64_t now, kind::Laid* laid, uint32_t seed) {
        applyTypeDefaults(op, OP_HAND); op.wave = kind::HAND_TABLA; op.snap = snap;
        c = {}; c.op = &op; c.wave = op.wave; c.note = note; c.key = c.hz = 440 * std::pow(2, (note - 69) / 12.); c.sr = SR; c.vel = .8f; c.env = 1; c.seed = seed; c.pos = c.posY = .5f; c.now = now; c.laid = laid;
        kind::noteOn(st, buf, c);
    }
    void run(int n, uint64_t now, bool held, double* out = nullptr, int by = 1) { c.n = n; c.now = now; c.held = held; sum = 0; kind::control(st, buf, c); for (int i = 0; i < n; ++i) { const float y = st.tick(kind::Mem { buf, st.st }, 0); sum += double(y) * y; if (out) out[i * by] = double(y); } }
};
void rolls() {
    { // tun rings; ke is not there; another tun rolls on the same skin and each of its strokes takes a little
        const auto left = [](float snap) { auto a = std::make_unique<Note>(), b = std::make_unique<Note>(); auto l = std::make_unique<kind::Laid>(); double e = 0;
            a->begin(TUN, 0, 0, l.get(), 77); b->begin(TUN, snap, 0, l.get(), 99);
            for (int k = 0; k < 2400; ++k) { a->run(16, uint64_t(k * 16), false); b->run(16, uint64_t(k * 16), true); if (k >= 1500) e += a->sum; } return 10 * std::log10(e + 1e-14); };
        const double still = left(0), rolled = left(80);
        check(rolled < still - 12, "each stroke of a held roll takes from what rings on its skin (" + num(rolled) + " dB left, " + num(still) + " under a single stroke)");
    }
    { // and each begins afresh: a te laid on the roll does not weigh on the strokes after it
        const std::string s = song(poly(patch(op(kind::HAND_TABLA, 70))));
        const double a = db(play(s, { { .02, TUN, 100 } }, 2), 1, 2), b = db(play(s, { { .02, TUN, 100 }, { .3, TE, 20 }, { .33, TE, 0 }, { .36, TE, 20 }, { .38, TE, 0 }, { .42, TE, 20 }, { .44, TE, 0 } }, 2), 1, 2);
        check(std::fabs(a - b) < 2, "a roll is as loud after three te's as without them (" + num(b) + " and " + num(a) + " dB)");
    }
}
void order() { // forty strokes over each other, in blocks of any size, the first voice first or the last
    const int words[] = { GE, KE, TUN, DHA, TE, TIN, NA, TIRAKITA, GE, TUN, KE, TE, DHA, SLIDING, NA, TE };
    const auto play = [&](int block, bool back) {
        std::vector<std::unique_ptr<Note>> v; auto laid = std::make_unique<kind::Laid>(); std::vector<double> out; uint64_t next = 485;
        for (uint64_t now = 0; now < 96000;) {
            if (now == next && v.size() < 40) { const int k = int(v.size()); v.push_back(std::make_unique<Note>()); v.back()->begin(words[k % 16], 0, now, laid.get(), uint32_t(k) * 7919u + 3u); next += k % 3 ? 1471 : 2705; }
            const uint64_t edge = (now / uint64_t(block) + 1) * uint64_t(block), end = std::min(edge, next > now ? next : edge);
            const size_t at = out.size(); out.resize(size_t(end) * 40);
            for (size_t q = 0; q < v.size(); ++q) { const size_t k = back ? v.size() - 1 - q : q; v[k]->run(int(end - now), now, end < next, &out[at + k], 40); }
            now = end;
        }
        return out;
    };
    const auto a = play(16, false); double top = 0, most = 0; for (double x : a) top = std::max(top, std::fabs(x));
    for (int block : { 32, 100, 128, 256, 480, 4096 }) for (bool back : { false, true }) { const auto b = play(block, back); for (size_t i = 0; i < a.size(); ++i) most = std::max(most, std::fabs(a[i] - b[i])); }
    check(top > .1 && most == 0, "forty strokes by themselves are the same samples in blocks of 16 to 4096, whichever is worked out first (apart by " + num(most) + " of " + num(top) + ")");
}
int cost() {
    static std::vector<std::unique_ptr<Note>> v; auto laid = std::make_unique<kind::Laid>();
    for (int i = 0; i < 32; ++i) v.push_back(std::make_unique<Note>());
    double best = 1e18, longest = 1e18;
    for (int round = 0; round < 12; ++round) {
        uint64_t now = 0; *laid = {}; for (int i = 0; i < 32; ++i) v[size_t(i)]->begin(TUN, 0, 0, laid.get(), uint32_t(i * 7919 + 1));
        double all = 0, most = 0; int next = 0;
        for (int b = 0; b < 150; ++b) { // 0.4 s: a stroke every other block of 128
            const auto t0 = std::chrono::steady_clock::now();
            if (b % 2) { v[size_t(next)]->begin(b % 4 == 1 ? DHA : TUN, 0, now, laid.get(), uint32_t(b)); next = (next + 1) % 32; }
            for (int k = 0; k < 8; ++k) for (auto& n : v) n->run(16, now + uint64_t(k * 16), true);
            const double took = std::chrono::duration<double, std::nano>(std::chrono::steady_clock::now() - t0).count(); all += took; most = std::max(most, took); now += 128;
        }
        best = std::min(best, all / (150 * 128)); longest = std::min(longest, most);
    }
    std::printf("32 strokes ringing, one more every 5.3 ms: %.0f ns a sample; the longest block of 128 %.0f us of 2667\n", best, longest / 1000);
    return 0;
}
} // namespace

int main(int argc, char** argv) {
    if (argc > 1 && !std::strcmp(argv[1], "cost")) return cost();
    blocks(); order(); taken(); pairs(); rolls();
    std::printf(failures ? "FAIL %d\n" : "ok, all of it\n", failures);
    return failures ? 1 : 0;
}
