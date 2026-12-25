// PDC, the delay compensation (docs/STELLATE88.md section 69), and ramped knobs (1r):
//   - two tracks playing the same note, one through a pure delay (INS_TEST_DELAY, a known latency) and its polarity
//     turned: they cancel at the master, at a GROUP, and at a send's return (a GROUP's latency, its tracks' sends);
//     with PDC off they do not;
//   - a KEY: a NOISE GATE after the delay, keyed by another track, opens as that track is heard;
//   - the host is told the delay (latencySamples: the PDC's and the limiter's lookahead);
//   - the delay changed while it plays: the compensation crossfades (no step larger than the sine's own);
//   - a USER program's declared delay (late: LOOK COMP's look-ahead, on its knob) is latency, met like a LIMITER's;
//   - a USER program's knob stepped: its output ramps across the block, it does not jump;
//   - the rest of the machine waits with the sound (69.5): the metronome's click, MIDI out, an AUDIO take's place, a
//     grouped track's meter, each the PDC's delay later (or earlier, the take) than with PDC off.
#include "../src/stellate88/Studio.h"
#include "../src/stellate88/Insert.h"
#include "../src/stellate88/Micro.h"
#include "../src/stellate88/FxLib.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <fstream>
#include <functional>
#include <sstream>
#include <string>
#include <vector>

using namespace s88;

namespace {
int failures = 0;
std::string slurp(const std::string& path) { std::ifstream f(path); std::stringstream b; b << f.rdbuf(); return b.str(); }
void check(bool ok, const std::string& what) {
    std::printf("%s %s\n", ok ? "ok  " : "FAIL", what.c_str());
    if (!ok) ++failures;
}
constexpr double SR = 48000;
constexpr int BLOCK = 256;
constexpr int N = 1000; // the test insert's delay

std::string hit(int s, int n, int l) { return "{\"s\":" + std::to_string(s) + ",\"n\":" + std::to_string(n) + ",\"l\":" + std::to_string(l) + ",\"v\":100}"; }
// a sine, a note a bar (or two short notes: a key that comes and goes)
std::string sineTrack(const char* name, int note, const std::string& extra = "", bool bursts = false) {
    const std::string notes = bursts ? hit(0, note, 2) + "," + hit(8, note, 2) : hit(0, note, 16);
    return std::string("{\"name\":\"") + name + "\"" + extra + ",\"mode\":0,\"level\":80,\"pan\":0,\"patch\":{\"algo\":11,\"filter\":0,\"level\":90,\"slop\":0,\"ops\":[{\"type\":\"OSC\",\"wave\":0" +
           ",\"level\":100,\"env\":{\"a\":0,\"d\":100,\"s\":100,\"r\":0}}]}" + ",\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[" + notes + "]}]}";
}
std::string song(const std::vector<std::string>& tracks, const std::string& extra = "", const std::string& fx = "[{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}]") {
    std::string t, pats;
    for (size_t k = 0; k < tracks.size(); ++k) { t += (k ? "," : "") + tracks[k]; pats += (k ? ",0" : "0"); }
    return "{\"v\":3,\"name\":\"T\",\"bpm\":120,\"swing\":50,\"key\":0,\"scale\":\"MINOR\",\"master\":80,\"tracks\":[" + t + "],\"scenes\":[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[" + pats +
           "]}],\"sections\":[{\"scene\":\"s1\",\"bars\":4}],\"fx\":" + fx + ",\"machine\":{\"dac\":\"CLEAN\"}" + extra + "}";
}
// a group with no insert, or one (its first slot made the test delay by `late`)
const char* GROUPS = ",\"groups\":[{\"name\":\"G1\",\"level\":100,\"pan\":0,\"inserts\":[{\"type\":\"FILTER\",\"on\":0}]}]";

struct Out { std::vector<float> L, R; std::vector<std::vector<float>> t; int latency = 0, total = 0; Status st; };

// renders `secs` of the song with the slots named (track t's insert k, or GROUP g's: t = -1 - g) made the test delay
struct Late { int t, k, n; };
Out render(const std::string& js, double secs, const std::vector<Late>& late, bool pdc = true, int changeAt = -1, int changeTo = 0) {
    Studio studio;
    studio.prepare(SR, BLOCK);
    if (!studio.setSong(js)) std::printf("bad song\n");
    studio.setTransport(0, 0, 0, 100);
    Engine& e = studio.engine();
    e.pdcOn = pdc;
    std::vector<float> L(BLOCK), R(BLOCK);
    std::vector<std::vector<float>> tb(2 * numTracks, std::vector<float>(BLOCK));
    float* to[2 * numTracks];
    for (int c = 0; c < 2 * numTracks; ++c) to[c] = tb[size_t(c)].data();
    e.process(L.data(), R.data(), to, BLOCK);
    for (const Late& q : late) e.testLatency(q.t, q.k, q.n); // (the slots made the delay, in the song playing)
    for (int b = 0; b < 3; ++b) { e.process(L.data(), R.data(), to, BLOCK); studio.idle(); }
    e.command({ Command::Play });
    Out o;
    o.t.assign(numTracks, {});
    const int blocks = int(secs * SR / BLOCK);
    for (int b = 0; b < blocks; ++b) {
        if (b == changeAt) for (const Late& q : late) e.testLatency(q.t, q.k, changeTo);
        e.process(L.data(), R.data(), to, BLOCK);
        if (b == 4) { o.latency = e.latencySamples(); o.total = e.pdcDelay(); }
        o.L.insert(o.L.end(), L.begin(), L.end());
        o.R.insert(o.R.end(), R.begin(), R.end());
        for (int t = 0; t < numTracks; ++t) for (int i = 0; i < BLOCK; ++i) o.t[size_t(t)].push_back(tb[size_t(2 * t)][size_t(i)] + tb[size_t(2 * t + 1)][size_t(i)]);
    }
    o.st = e.status();
    return o;
}
double rms(const std::vector<float>& x, size_t a = 0, size_t b = ~size_t(0)) {
    b = std::min(b, x.size());
    double s = 0;
    for (size_t i = a; i < b; ++i) s += double(x[i]) * x[i];
    return b > a ? std::sqrt(s / double(b - a)) : 0;
}
double db(double x) { return 20 * std::log10(x + 1e-12); }
// the level that is left of the sum (from 0.5 s, the delays filled), against one track's own (dB)
double cancelDb(const Out& o, int ref) { return db(rms(o.L, size_t(0.5 * SR))) - db(rms(o.t[size_t(ref)], size_t(0.5 * SR)) / 2); }
size_t onset(const std::vector<float>& x, size_t from, float thr = 0.02f) {
    for (size_t i = from; i < x.size(); ++i) if (std::fabs(x[i]) > thr) return i;
    return x.size();
}

// the rest of the machine (69.5): `blocks` of the song from PLAY, with the slots made late; pre(e) before PLAY, each(e, b)
// after block b (the master's left kept in L)
struct Run { std::vector<float> L; };
Run play(const std::string& js, int blocks, const std::vector<Late>& late, bool pdc, const std::function<void(Engine&)>& pre,
         const std::function<void(Engine&, int)>& each, const std::function<void(Engine&, int)>& before = nullptr) {
    Studio studio;
    studio.prepare(SR, BLOCK);
    if (!studio.setSong(js)) std::printf("bad song\n");
    studio.setTransport(0, 0, 0, 100);
    Engine& e = studio.engine();
    e.pdcOn = pdc;
    std::vector<float> L(BLOCK), R(BLOCK);
    e.process(L.data(), R.data(), nullptr, BLOCK);
    for (const Late& q : late) e.testLatency(q.t, q.k, q.n);
    for (int b = 0; b < 3; ++b) { e.process(L.data(), R.data(), nullptr, BLOCK); studio.idle(); }
    if (pre) pre(e);
    Run r;
    for (int b = 0; b < blocks; ++b) {
        if (before) before(e, b);
        e.process(L.data(), R.data(), nullptr, BLOCK);
        r.L.insert(r.L.end(), L.begin(), L.end());
        if (each) each(e, b);
    }
    return r;
}
std::string level0(std::string s) { const size_t k = s.find(",\"level\":80"); if (k != std::string::npos) s.replace(k, 11, ",\"level\":0"); return s; }
} // namespace

int main() {
    const std::string A = sineTrack("A", 45, ",\"phase\":1"), B = sineTrack("B", 45);
    // Active bypass holds the delay and delivers exactly the delayed dry signal.
    {
        const auto track = sineTrack("A", 45, R"(,"phase":1,"inserts":[{"type":"PITCH FIX","on":1,"mix":100,"p":[0,0,0,20,85,30,50,0]}])");
        int delay = 0;
        const auto result = play(song({track, B}), 160, {}, true, [](Engine& e) { e.command({ Command::Play }); },
            [&](Engine& e, int block) {
                if (block == 20) delay = e.pdcDelay();
                if (block == 40) e.command({Command::SetMix, MIX_TRK_INS_ON, 0, 0});
                if (block == 140) check(delay > 0 && delay == e.pdcDelay(), "bypass keeps its reported latency");
            });
        check(db(rms(result.L, 100 * BLOCK)) < -100, "delayed dry cancels after bypass");
    }
    // ---------------------------------------------------------------- nothing late: the plain pair cancels as it is
    {
        const Out o = render(song({ A, B }), 1.5, {});
        const double c = cancelDb(o, 1);
        check(c < -100, "two tracks, one inverted, no latency: they cancel at the master (" + std::to_string(c) + " dB)");
        check(o.total == 0 && o.st.pdcTrack[0] == 0, "no latency: the PDC adds none");
    }
    // ---------------------------------------------------------------- the master
    {
        const Out on = render(song({ A, B }), 1.5, { { 0, 0, N } });
        const Out off = render(song({ A, B }), 1.5, { { 0, 0, N } }, false);
        const double c = cancelDb(on, 1), d = cancelDb(off, 1);
        check(c < -100, "track A " + std::to_string(N) + " samples late: B delayed to meet it, they cancel at the master (" + std::to_string(c) + " dB)");
        check(d > -20, "with PDC off they do not (" + std::to_string(d) + " dB)");
        check(on.st.pdcTrack[0] == N && on.st.pdcTrack[1] == 0 && on.total == N, "the status: A's latency " + std::to_string(on.st.pdcTrack[0]) + ", the PDC's " + std::to_string(on.total));
        Studio ref;
        ref.prepare(SR, BLOCK);
        check(on.latency == N + ref.engine().latencySamples() && off.latency == ref.engine().latencySamples(),
              "the host is told the PDC's delay and the limiter's lookahead (" + std::to_string(on.latency) + "; off: " + std::to_string(off.latency) + ")");
        size_t o0 = onset(on.t[0], 0), o1 = onset(on.t[1], 0);
        check(o0 == o1 && o0 > size_t(N), "each track's own output in time with the other (onsets " + std::to_string(o0) + ", " + std::to_string(o1) + ")");
    }
    // ---------------------------------------------------------------- a GROUP: the tracks into it
    {
        const Out on = render(song({ sineTrack("A", 45, ",\"phase\":1,\"out\":1"), sineTrack("B", 45, ",\"out\":1") }, GROUPS), 1.5, { { 0, 0, N } });
        const double c = cancelDb(on, 1);
        check(c < -100, "both into a GROUP, A late: they meet at the GROUP and cancel (" + std::to_string(c) + " dB)");
    }
    // ---------------------------------------------------------------- a GROUP late, a track beside it
    {
        const Out on = render(song({ sineTrack("A", 45, ",\"phase\":1,\"out\":1"), B }, GROUPS), 1.5, { { -1, 0, N } });
        const double c = cancelDb(on, 1);
        check(c < -100 && on.st.pdcGroup[0] == N, "a GROUP " + std::to_string(N) + " samples late, a track straight to the master: they cancel there (" + std::to_string(c) + " dB)");
    }
    // ---------------------------------------------------------------- the sends: a late track's, a late GROUP's tracks'
    {
        const char* ECHO = "[{\"type\":\"ECHO\",\"ret\":100,\"p\":[40,30,50,100]},{\"type\":\"OFF\"},{\"type\":\"OFF\"}]";
        // (the strips at 0: what is heard is the sends alone, taken before the faders)
        const std::string a = sineTrack("A", 45, ",\"phase\":1,\"level\":0,\"sends\":[80,0,0],\"sendPre\":[1,0,0]"), b = sineTrack("B", 45, ",\"level\":0,\"sends\":[80,0,0],\"sendPre\":[1,0,0]");
        auto fix = [](std::string s) { const size_t k = s.find(",\"level\":80"); return k == std::string::npos ? s : s.erase(k, 11); };
        const Out on = render(song({ fix(a), fix(b) }, "", ECHO), 2, { { 0, 0, N } });
        const Out off = render(song({ fix(a), fix(b) }, "", ECHO), 2, { { 0, 0, N } }, false);
        const double c = db(rms(on.L, size_t(0.5 * SR))), d = db(rms(off.L, size_t(0.5 * SR)));
        check(c < -100 && d > -40, "two sends into an ECHO, one late: they cancel at its return (" + std::to_string(c) + " dB; off: " + std::to_string(d) + " dB)");
        const std::string ga = fix(sineTrack("A", 45, ",\"phase\":1,\"out\":1,\"level\":0,\"sends\":[80,0,0],\"sendPre\":[1,0,0]"));
        const Out g = render(song({ ga, fix(b) }, GROUPS, ECHO), 2, { { -1, 0, N } });
        const double e = db(rms(g.L, size_t(0.5 * SR)));
        check(e < -100, "a GROUP late, its track's send held to meet the other track's at the return (" + std::to_string(e) + " dB)");
    }
    // ---------------------------------------------------------------- a KEY: the gate opens as the key is heard
    {
        const std::string K = sineTrack("KEY", 57, "", true);
        const std::string G = sineTrack("GATED", 45, ",\"inserts\":[{\"type\":\"FILTER\",\"on\":0},{\"type\":\"NOISE GATE\",\"p\":[40,100,0,0],\"key\":0}]");
        const Out on = render(song({ K, G }), 2, { { 1, 0, N } });
        const Out off = render(song({ K, G }), 2, { { 1, 0, N } }, false);
        const size_t from = size_t(0.6 * SR); // (the second burst, half a bar in)
        const long kOn = long(onset(on.t[0], from)), gOn = long(onset(on.t[1], from));
        const long kOff = long(onset(off.t[0], from)), gOff = long(onset(off.t[1], from));
        check(std::labs(gOn - kOn) < 48, "a NOISE GATE after the delay, keyed by another track: it opens as the key is heard (" + std::to_string(gOn - kOn) + " samples apart)");
        check(std::labs(gOff - kOff) < 48, "with PDC off nothing waits: the key and the gate as they come (" + std::to_string(gOff - kOff) + " samples apart)");
        // (the gate's own track, held N late by the delay before it, against where its key would have it)
        const size_t gate0 = onset(off.t[1], from);
        check(on.t[1].size() > gate0 && long(onset(on.t[1], from)) - long(gate0) >= N - 48, "the gate's opening moved with its input, " + std::to_string(N) + " samples");
    }
    // ---------------------------------------------------------------- the delay changed while it plays: no click
    {
        const Out o = render(song({ sineTrack("A", 45), sineTrack("B", 45) }), 1.5, { { 0, 0, N } }, true, int(0.7 * SR / BLOCK), 300);
        float worst = 0, still = 0;
        const size_t at = size_t(int(0.7 * SR / BLOCK) * BLOCK);
        for (size_t i = size_t(0.4 * SR); i < at - 2000; ++i) still = std::max(still, std::fabs(o.t[1][i] - o.t[1][i - 1]));
        for (size_t i = at - 10; i < at + 4 * PDC_FADE; ++i) worst = std::max(worst, std::fabs(o.t[1][i] - o.t[1][i - 1]));
        check(worst < still * 2 + 0.004f, "A's delay from " + std::to_string(N) + " to 300 while B plays: B's compensation crossfades (largest step " + std::to_string(worst) + ", the sine's own " + std::to_string(still) + ")");
        check(o.st.pdcTotal == 300, "and the PDC follows it (" + std::to_string(o.st.pdcTotal) + ")");
    }
    // The comparison dry path includes Pump's lookahead even at zero Mix.
    for (const float mix : {0.f, 35.f, 100.f}) {
        Song song;
        song.micro.push_back(mc::fromJson(Json::parse(slurp(std::string(S88_UI_DIR) + "/micro/pump.json"))));
        InsertSlot s;
        s.type = INS_USER; s.prog = 0; s.mix = mix; s.on = 1;
        s.p[0] = 70; s.p[1] = 74; s.p[2] = 40; s.p[5] = 50; s.p[7] = 10;
        const int delay = insertLatency(s, song, SR);
        InsertProc normal, monitor;
        for (auto* ip : {&normal, &monitor}) { ip->prepare(SR); ip->provisionMicro(s, song); }
        monitor.listen(true);
        float dry[2*BLOCK], a[BLOCK], b[BLOCK], c[BLOCK], d[BLOCK], error = 0;
        auto tone = [](int i) { return .3f * std::sin(.04f * float(i)); };
        Clock clk;
        clk.bpm = 120; clk.inc16 = 8 / SR; clk.running = true;
        for (int k = 0; k < 120; ++k) {
            clk.pos16 = k * BLOCK * clk.inc16;
            for (int i = 0; i < BLOCK; ++i) { a[i] = c[i] = tone(k*BLOCK+i); b[i] = d[i] = -a[i]; }
            normal.routed(dry, delay, s, a, b, BLOCK, clk, 1);
            monitor.routed(dry, delay, s, c, d, BLOCK, clk, 1);
            if (k < 30) continue;
            for (int i = 0; i < BLOCK; ++i) {
                float x = tone(k*BLOCK+i-delay);
                error = std::max({error, std::abs(a[i]+c[i]-x), std::abs(b[i]+d[i]+x)});
                if (mix == 0) error = std::max(error, std::abs(c[i]));
            }
        }
        check(delay > 0 && error < 1e-6f, "Pump Listen + mixed = delayed input at Mix " + std::to_string(mix));
    }
    // ---------------------------------------------------------------- a USER knob stepped: a ramp, not a step
    {
        Song song;
        song.micro.push_back(mc::fromJson(Json::parse("{\"mc\":1,\"code\":[[\"BK\",0,0,0],[\"BK\",1,0,0]]}"))); // (out: K1 as it is)
        InsertSlot s;
        s.type = INS_USER; s.prog = 0; s.mix = 100; s.p[0] = 20;
        InsertProc ip;
        ip.prepare(SR);
        ip.provisionMicro(s, song);
        Clock clk;
        std::vector<float> L(BLOCK), R(BLOCK);
        for (int b = 0; b < 200; ++b) { std::fill(L.begin(), L.end(), 0.f); std::fill(R.begin(), R.end(), 0.f); ip.process(s, L.data(), R.data(), BLOCK, clk, 1); }
        const float before = L[BLOCK - 1];
        s.p[0] = 80;
        std::fill(L.begin(), L.end(), 0.f); std::fill(R.begin(), R.end(), 0.f);
        ip.process(s, L.data(), R.data(), BLOCK, clk, 1);
        float step = std::fabs(L[0] - before);
        for (int i = 1; i < BLOCK; ++i) step = std::max(step, std::fabs(L[size_t(i)] - L[size_t(i - 1)]));
        check(std::fabs(before - 0.2f) < 1e-3f && std::fabs(L[BLOCK - 1] - 0.8f) < 1e-3f && step < 0.6f / float(BLOCK / mc::CHUNK) + 1e-3f,
              "a USER knob from 20 to 80 in one block: it glides there a chunk at a time (largest step " + std::to_string(step) + ", not 0.6)");
        // and held still after it, a block is what one held there all along plays, sample for sample
        InsertSlot h = s;
        InsertProc hp;
        hp.prepare(SR);
        hp.provisionMicro(h, song);
        std::vector<float> HL(BLOCK), HR(BLOCK);
        for (int b = 0; b < 202; ++b) { std::fill(HL.begin(), HL.end(), 0.f); std::fill(HR.begin(), HR.end(), 0.f); hp.process(h, HL.data(), HR.data(), BLOCK, clk, 1); }
        std::fill(L.begin(), L.end(), 0.f); std::fill(R.begin(), R.end(), 0.f);
        ip.process(s, L.data(), R.data(), BLOCK, clk, 1);
        check(L == HL, "a knob held still after its glide: the same samples as one held there all along");
    }
    // ---------------------------------------------------------------- a USER program with an FFT frame: its own latency
    {   // (FFT then IFFT at 1024: the track back a frame late; verify reports it, Prog::latency, and the PDC meets it)
        const std::string prog = ",\"micro\":[{\"mc\":3,\"frames\":[1024,1024],\"code\":[[\"FFT\",0,0],[\"IFFT\",2,0],[\"FFT\",1,1],[\"IFFT\",3,1],[\"BMOV\",0,2],[\"BMOV\",1,3]]}]";
        const std::string a = sineTrack("A", 45, ",\"phase\":1,\"inserts\":[{\"type\":\"USER\",\"prog\":0,\"mix\":100}]");
        const Out on = render(song({ a, B }, prog), 1.5, {});
        const Out off = render(song({ a, B }, prog), 1.5, {}, false);
        const double c = cancelDb(on, 1), d = cancelDb(off, 1);
        check(on.st.pdcTrack[0] == 1024 && on.total == 1024, "a USER program with an FFT frame reports its latency: " + std::to_string(on.st.pdcTrack[0]) + " (1024)");
        check(c < -60 && d > -20, "it lines up with a dry track at the master (" + std::to_string(c) + " dB; PDC off: " + std::to_string(d) + " dB)");
    }
    // ---------------------------------------------------------------- a LIMITER: its look-ahead is latency (section 71)
    {   // (INPUT 0, CEILING 100: the sine never touched, only delayed by LOOK; the PDC meets it)
        const std::string a = sineTrack("A", 45, ",\"phase\":1,\"inserts\":[{\"type\":\"LIMITER\",\"p\":[0,100,40,50],\"mix\":100}]");
        const Out on = render(song({ a, B }), 1.5, {});
        const int look = fxl::limiterLook(50, SR);
        const double c = cancelDb(on, 1);
        check(on.st.pdcTrack[0] == look && on.total == look && look > 0, "a LIMITER reports its look-ahead: " + std::to_string(on.st.pdcTrack[0]) + " (" + std::to_string(look) + ")");
        check(c < -60, "and lines up with a dry track at the master (" + std::to_string(c) + " dB)");
    }
    // ---------------------------------------------------------------- LOOK COMP: the delay it declares is latency (late)
    {   // (the factory's, ui/micro/look-comp.json: THRESHOLD 0 dB and RATIO 1, the sine never touched, only delayed by LOOK,
        // P4; its program declares it, late: P4 1.5 to 10 ms; the PDC meets it, at two LOOKs)
        const std::string prog = ",\"micro\":[" + slurp(std::string(S88_UI_DIR) + "/micro/look-comp.json") + "]";
        const mc::Prog lc = mc::fromJson(Json::parse(slurp(std::string(S88_UI_DIR) + "/micro/look-comp.json")));
        check(lc.ok && lc.late.k == 3, "LOOK COMP verifies and declares its LOOK (P4) as latency" + (lc.ok ? std::string() : ": " + lc.error));
        for (const int look : { 30, 77 }) {
            const std::string a = sineTrack("A", 45, ",\"phase\":1,\"inserts\":[{\"type\":\"USER\",\"prog\":0,\"p\":[100,0,30," + std::to_string(look) + "],\"mix\":100}]");
            const Out on = render(song({ a, B }, prog), 1.5, {});
            const Out off = render(song({ a, B }, prog), 1.5, {}, false);
            const int want = int(std::floor((double(float(look) / 100) * 8.5 + 1.5) * 0.001 * SR + 0.5));
            const float kn[16] = { 100, 0, 30, float(look) };
            const double c = cancelDb(on, 1), d = cancelDb(off, 1);
            check(on.st.pdcTrack[0] == want && on.total == want && mc::lateSamples(lc, kn, SR) == want, "LOOK at " + std::to_string(look) + ": LOOK COMP reports " + std::to_string(on.st.pdcTrack[0]) + " samples (" + std::to_string(want) + ")");
            check(c < -60 && d > -20, "and lines up with a dry track at the master, as a LIMITER does (" + std::to_string(c) + " dB; PDC off: " + std::to_string(d) + " dB)");
        }
        // what verify refuses: a knob it has not, a delay past 50 ms, a latency that is not ms or { k, lo, hi }
        auto refused = [](const char* late) { return !mc::fromJson(Json::parse(std::string("{\"mc\":1,\"late\":") + late + ",\"code\":[[\"BMOV\",0,0],[\"BMOV\",1,1]]}")).ok; };
        auto taken = [](const char* late) { return mc::fromJson(Json::parse(std::string("{\"mc\":1,\"late\":") + late + ",\"code\":[[\"BMOV\",0,0],[\"BMOV\",1,1]]}")).ok; };
        check(refused("{\"k\":4,\"lo\":0,\"hi\":5}") && refused("{\"k\":1,\"lo\":0,\"hi\":51}") && refused("\"5\"") && refused("{\"k\":1.5,\"lo\":0,\"hi\":5}") && refused("-1")
              && taken("5") && taken("{\"k\":3,\"lo\":10,\"hi\":0}"), "a declared latency: a knob of the program's version, 0 to 50 ms, else refused");
    }
    // ---------------------------------------------------------------- the native inserts with lines in them report none
    {   // (BBD, FIR ECHO: the dry passed in place, the line the sound; CONVOLVER, no PRE-DELAY: its first partition direct,
        // the rest hidden)
        Song none;
        auto first = [&](int type, int mode, bool deltaIr) {
            InsertSlot s;
            s.type = type; s.mode = mode; s.mix = 100;
            std::shared_ptr<std::vector<float>> ir;
            if (deltaIr) { ir = std::make_shared<std::vector<float>>(4800, 0.f); (*ir)[0] = 1; s.mode = CONV_SAMPLE; s.ir = "DELTA"; s.p[0] = 0; s.p[1] = 100; s.p[2] = 0; s.p[3] = 100; s.irData = ir; s.irRate = int(SR); }
            InsertProc ip;
            ip.prepare(SR);
            ip.provisionConv(s);
            Clock clk;
            std::vector<float> L(BLOCK, 0.f), R(BLOCK, 0.f);
            for (int b = 0; b < 40; ++b) ip.process(s, L.data(), R.data(), BLOCK, clk, 1); // (faded in from dry)
            std::fill(L.begin(), L.end(), 0.f); std::fill(R.begin(), R.end(), 0.f);
            L[0] = R[0] = 1;
            ip.process(s, L.data(), R.data(), BLOCK, clk, 1);
            return std::make_pair(L[0], insertLatency(s, none, SR) + ip.latency());
        };
        const auto bbd = first(INS_BBD, 0, false), fir = first(INS_FIRECHO, 0, false), cv = first(INS_CONVOLVER, 0, true);
        check(bbd.second == 0 && fir.second == 0 && cv.second == 0, "BBD, FIR ECHO and the CONVOLVER report no latency");
        check(bbd.first > 0.5f && fir.first > 0.5f && cv.first > 0.5f, "and an impulse comes out of each on its own sample (BBD " + std::to_string(bbd.first) + ", FIR ECHO " + std::to_string(fir.first) + ", the CONVOLVER through a unit impulse " + std::to_string(cv.first) + ")");
    }
    // ---------------------------------------------------------------- the rest of the machine (69.5)
    {   // the metronome: its first click the PDC's delay after the beat, with the tracks (both silent here)
        const std::string js = song({ level0(sineTrack("A", 45)), level0(sineTrack("B", 45)) });
        auto metro = [](Engine& e) { e.command({ Command::SetMetro, 1 }); e.command({ Command::Play }); };
        const Run on = play(js, 120, { { 0, 0, N } }, true, metro, nullptr), off = play(js, 120, { { 0, 0, N } }, false, metro, nullptr);
        const long a = long(onset(on.L, 0)), b = long(onset(off.L, 0));
        check(b < long(on.L.size()) && a - b == N, "the metronome's click the PDC's delay later (" + std::to_string(a - b) + " samples; " + std::to_string(N) + ")");
        // (the second beat too, a beat on: the tail of one past a block's end goes on in the next)
        const long a2 = long(onset(on.L, size_t(a + 2000))), b2 = long(onset(off.L, size_t(b + 2000)));
        check(a2 - b2 == N && std::labs(a2 - a - long(SR / 2)) <= 1, "and every beat after it (" + std::to_string(a2 - a) + " samples apart)");
    }
    {   // MIDI out: a track's note on goes out as late as the audio is
        const std::string js = song({ sineTrack("A", 45), sineTrack("B", 57, ",\"midiPort\":1,\"midiOutCh\":1") });
        auto first = [&](bool pdc) {
            long at = -1;
            play(js, 40, { { 0, 0, N } }, pdc, [](Engine& e) { e.command({ Command::Play }); }, [&](Engine& e, int b) {
                const Engine::MidiOut* ev = nullptr;
                const int k = e.midiOut(ev);
                for (int i = 0; i < k && at < 0; ++i) if ((ev[i].b[0] & 0xF0) == 0x90) at = long(b) * BLOCK + ev[i].offset;
            });
            return at;
        };
        const long a = first(true), b = first(false);
        check(b >= 0 && a - b == N, "MIDI out's note on the PDC's delay later, against the delayed audio (" + std::to_string(a - b) + " samples)");
    }
    {   // an AUDIO take: what comes in, played to what is heard, is placed the PDC's delay earlier on the song
        const std::string vox = "{\"name\":\"VOX\",\"mode\":4,\"level\":100,\"pan\":0,\"inserts\":[],\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[]}],\"clips\":[]}";
        const std::string js = song({ sineTrack("A", 45), vox });
        constexpr long SPIKE = 10000; // (the input's spike, samples from PLAY)
        auto where = [&](bool pdc) {
            TakeSink sink(int(SR), long(SR) * 4);
            std::vector<float> inL(BLOCK), inR(BLOCK);
            long at = -2;
            play(js, 80, { { 0, 0, N } }, pdc, [&](Engine& e) {
                Command c { Command::AudioRec };
                c.a = 1; c.b = 1; c.c = -1; c.d = 0; c.sink = &sink; c.cap = size_t(SR) * 4;
                e.command(c);
            }, [&](Engine& e, int b) {
                sink.supply();
                if (b == 78) e.command({ Command::AudioRecStop });
                size_t frames = 0; int t = -1, in = -1;
                if (e.audioRecDone(frames, t, in)) { const auto take = sink.take(); for (long i = 0; i < long(frames) && at < 0; ++i) if (take->at(i, 0) > 0.5f) at = i; }
            }, [&](Engine& e, int b) {
                for (int i = 0; i < BLOCK; ++i) inL[size_t(i)] = inR[size_t(i)] = long(b) * BLOCK + i == SPIKE ? 0.9f : 0.f;
                e.setInput(inL.data(), inR.data());
            });
            return at;
        };
        const long a = where(true), b = where(false);
        check(b == SPIKE && b - a == N, "an AUDIO take's frames the PDC's delay earlier on the song (spike at " + std::to_string(a) + "; off: " + std::to_string(b) + ")");
    }
    {   // the meters: a track into a GROUP (early of the output by the late track straight to the master) moves when heard
        const std::string js = song({ sineTrack("A", 45), sineTrack("B", 57, ",\"out\":1") }, GROUPS);
        auto rise = [&](bool pdc) {
            long meter = -1;
            play(js, 60, { { 0, 0, N } }, pdc, [](Engine& e) { e.command({ Command::Play }); }, [&](Engine& e, int b) {
                if (meter < 0 && e.status().meters[1] > 0.01f) meter = b;
            });
            return meter;
        };
        const long a = rise(true), b = rise(false);
        check(b >= 0 && a - b >= N / BLOCK && a - b <= N / BLOCK + 1, "a grouped track's meter rises the PDC's delay later, as it is heard (" + std::to_string(a - b) + " blocks of " + std::to_string(BLOCK) + ")");
    }
    std::printf(failures ? "\n%d FAILED\n" : "\nALL PASSED\n", failures);
    return failures ? 1 : 0;
}
