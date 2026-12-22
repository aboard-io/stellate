// THE LOOPER (docs/STELLATE88.md section 61). The loop buffer on its own: recorded from the bar line to the bar line
// (its length whole bars, sample for sample), played back on the song's place (frame 0 on the bar, at another tempo
// too), an overdub the sum of the loop and the input, FADE the loop under it scaled each pass, UNDO and REDO of the
// last layer byte for byte, HALF and DOUBLE, REVERSE, the footswitch's cycle, a first recording ended by STOP on its
// last bar line, a free loop setting the tempo. Then through the engine: the input recorded, the tempo written into the
// song, the transport started, the loop heard, the MIDI footswitch, a loop kept as an AUDIO take.
#include "../src/stellate88/Studio.h"
#include "../src/stellate88/Looper.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <string>
#include <vector>

using namespace s88;

namespace {
int failures = 0;
void check(bool ok, const std::string& what) {
    std::printf("%s %s\n", ok ? "ok  " : "FAIL", what.c_str());
    if (!ok) ++failures;
}
constexpr double SR = 8000;
constexpr int N = 100; // a block (a sixteenth at 120 is 1000 samples: the bar lines fall on a block's first sample)
constexpr float Q = 1.f / 32767; // a 16-bit step

double inA(long s) { return 0.4 * std::sin(double(s) * 0.0013) + 0.1 * std::sin(double(s) * 0.00071); }
double inB(long s) { return 0.2 * std::sin(double(s) * 0.0029 + 1); }

uint32_t fnv(const int16_t* p, long n) {
    uint32_t h = 2166136261u;
    for (long i = 0; i < n; ++i) { h ^= uint16_t(p[i]); h *= 16777619u; }
    return h;
}

// a looper on a transport: the place in sixteenths, samples a sixteenth, playing or not; each block's input from in()
struct Rig {
    Looper lp;
    std::vector<uint64_t> mem;
    long cap;
    long s = 0;          // the samples so far (the input's clock)
    double p = 0, sps = 1000;
    bool playing = true;
    double (*in)(long) = nullptr;
    std::vector<float> outL, outR; // every block's output, appended
    double late = 0;     // the input's lateness (sixteenths): PDC and the round trip
    int sel = 0;
    explicit Rig(long capFrames = long(SR * 10)) : mem(Looper::bytes(capFrames) / 8 + 1), cap(capFrames) { lp.setBuffers(0, mem.data(), cap); }
    bool act(int a, int k = 0) { return lp.act(k, a, playing, !playing, SR); }
    void run(long samples) {
        std::vector<float> iL(N), iR(N), oL(N), oR(N);
        float* ol[numLoops] = { oL.data(), oL.data(), oL.data(), oL.data() };
        float* orr[numLoops] = { oR.data(), oR.data(), oR.data(), oR.data() };
        for (long done = 0; done < samples; done += N) {
            for (int i = 0; i < N; ++i) { iL[size_t(i)] = in ? float(in(s + i)) : 0.f; iR[size_t(i)] = -iL[size_t(i)]; }
            std::fill(oL.begin(), oL.end(), 0.f); std::fill(oR.begin(), oR.end(), 0.f);
            Looper::Ctx c;
            c.playing = playing; c.p0 = p; c.sps = sps; c.n = N; c.sr = SR; c.late16 = late; c.sel = sel;
            lp.process(c, iL.data(), iR.data(), ol, orr);
            outL.insert(outL.end(), oL.begin(), oL.end());
            outR.insert(outR.end(), oR.begin(), oR.end());
            s += N;
            if (playing) p += N / sps;
        }
    }
    // run to the transport's place `to` (sixteenths)
    void runTo(double to) { run(long(std::llround((to - p) * sps))); }
    const Looper::Loop& L(int k = 0) const { return lp.loop(k); }
    float frameL(long f) const { return float(L().buf[2 * f]) * Q; }
};

void syncTests() {
    Rig r;
    r.in = inA;
    r.runTo(2);
    r.act(LA_REC);
    check(r.L().state == LP_ARMED, "REC mid-bar arms the loop");
    r.runTo(16);
    check(r.L().state == LP_ARMED, "... and it waits for the bar");
    r.run(N);
    check(r.L().state == LP_REC && r.L().start16 == 16, "on the bar line it records");
    r.runTo(20);
    r.act(LA_PLAY);
    check(r.L().state == LP_REC && r.L().pend == LP_PLAY, "PLAY mid-bar waits for the bar line");
    r.runTo(32);
    r.run(N);
    check(r.L().state == LP_PLAY && r.L().len == 16000 && r.L().steps == 16, "one bar recorded, sample for sample: 16000 frames, 16 sixteenths (" + std::to_string(r.L().len) + ")");
    float worst = 0;
    for (long f = 0; f < r.L().len; ++f) worst = std::max(worst, std::fabs(r.frameL(f) - float(inA(16000 + f))));
    check(worst <= Q, "the loop holds the input from the bar line on");
    // playback: frame 0 on each bar line, the loop where the song is
    r.in = nullptr;
    const long o0 = long(r.outL.size());
    r.runTo(64);
    worst = 0;
    for (long i = 0; i < 32000 - N; ++i) { const long s = 32000 + N + i; worst = std::max(worst, std::fabs(r.outL[size_t(o0 + i)] - float(inA(16000 + (s - 32000) % 16000)))); }
    check(worst <= 2 * Q, "played on the bars: the sample at bar 3, beat 1 is the loop's first, twice round");
    // the footswitch: PLAY -> OVERDUB -> PLAY; an overdub is the sum of the loop and the input
    const uint32_t h0 = fnv(r.L().buf, 2 * r.L().len);
    r.in = inB;
    r.act(LA_CYCLE);
    check(r.L().state == LP_DUB, "the footswitch: PLAY goes to OVERDUB at once");
    r.runTo(80);
    r.act(LA_CYCLE);
    check(r.L().state == LP_PLAY, "... and back to PLAY");
    worst = 0;
    for (long f = 0; f < r.L().len; ++f) worst = std::max(worst, std::fabs(r.frameL(f) - float(inA(16000 + f) + inB(64000 + f))));
    check(worst <= 2 * Q, "the overdub: each frame the loop's plus the input's");
    const uint32_t h1 = fnv(r.L().buf, 2 * r.L().len);
    // UNDO and REDO of the layer, byte for byte
    r.in = nullptr;
    r.act(LA_UNDO);
    r.run(N);
    check(fnv(r.L().buf, 2 * r.L().len) == h0, "UNDO: the loop as it was before the layer, byte for byte");
    check(r.L().nApplied == 0 && r.L().canUndo && r.L().canRedo, "... REDO offered (and UNDO again would take the first recording off)");
    r.act(LA_REDO);
    r.run(N);
    check(fnv(r.L().buf, 2 * r.L().len) == h1, "REDO: the layer back, byte for byte");
    // FADE: the loop under an overdub scaled each pass (silence in: half, then a quarter)
    std::vector<float> before(size_t(r.L().len));
    for (long f = 0; f < r.L().len; ++f) before[size_t(f)] = r.frameL(f);
    r.runTo(96);
    r.lp.setFade(0, 0.5f);
    r.act(LA_DUB);
    r.runTo(112);
    worst = 0;
    for (long f = 0; f < r.L().len; ++f) worst = std::max(worst, std::fabs(r.frameL(f) - before[size_t(f)] * 0.5f));
    check(worst <= 2 * Q, "FADE 50: one pass of an overdub halves the loop under it");
    r.runTo(128);
    worst = 0;
    for (long f = 0; f < r.L().len; ++f) worst = std::max(worst, std::fabs(r.frameL(f) - before[size_t(f)] * 0.25f));
    check(worst <= 3 * Q, "... a second pass a quarter");
    r.act(LA_UNDO);
    r.run(N);
    worst = 0;
    for (long f = 0; f < r.L().len; ++f) worst = std::max(worst, std::fabs(r.frameL(f) - before[size_t(f)]));
    check(worst == 0, "UNDO of the faded layer: the loop whole again (both passes were one layer)");
    r.lp.setFade(0, 1);
    // HALF and DOUBLE
    r.act(LA_HALF);
    check(r.L().len == 8000 && r.L().steps == 8, "HALF: half the frames, half the bar");
    r.act(LA_DOUBLE);
    bool same = r.L().len == 16000 && r.L().steps == 16;
    for (long f = 0; f < 8000 && same; ++f) same = r.L().buf[2 * (8000 + f)] == r.L().buf[2 * f] && r.L().buf[2 * (8000 + f) + 1] == r.L().buf[2 * f + 1];
    check(same, "DOUBLE: twice the length, the second half the first again");
    check(!r.act(LA_DOUBLE) || r.L().len == 32000, "DOUBLE again: 32000 frames");
    r.act(LA_HALF);
    // REVERSE: the loop backwards, on the bars
    r.act(LA_REVERSE);
    r.runTo(144);
    const long o1 = long(r.outL.size());
    r.run(1000);
    worst = 0;
    for (long i = 0; i < 1000; ++i) worst = std::max(worst, std::fabs(r.outL[size_t(o1 + i)] - r.frameL(r.L().len - 1 - i)));
    check(worst <= Q, "REVERSE: from the bar line, the loop's last frame first");
    r.act(LA_REVERSE);
    // another tempo: still frame 0 on the bar line (the loop's speed follows the song's)
    r.runTo(160);
    r.sps = 800; // (150 BPM)
    r.runTo(176);
    const long o2 = long(r.outL.size());
    r.run(N);
    check(std::fabs(r.outL[size_t(o2)] - r.frameL(0)) <= Q && std::fabs(r.outL[size_t(o2 + 50)] - (r.frameL(62) + (r.frameL(63) - r.frameL(62)) * 0.5f)) <= 2 * Q,
          "at 150 BPM the bar line still plays frame 0, the loop read 1.25 frames a sample");
    // CLEAR
    r.act(LA_CLEAR);
    check(r.L().state == LP_EMPTY && r.L().len == 0, "CLEAR: empty");
}

void cycleAndStopTests() {
    Rig r;
    r.in = inA;
    r.runTo(2);
    r.act(LA_CYCLE);
    r.act(LA_CYCLE); // (pressed twice before the bar: one bar of it)
    r.runTo(16);
    r.run(N);
    check(r.L().state == LP_REC && r.L().pend == LP_PLAY, "the footswitch twice before the bar: one bar, then PLAY");
    r.runTo(32);
    r.run(N);
    check(r.L().state == LP_PLAY && r.L().steps == 16, "... a one-bar loop");
    r.act(LA_CLEAR);
    // the transport stops while a loop records: it keeps the bars it has
    r.act(LA_REC);
    r.runTo(48);
    r.run(N);
    r.runTo(90);
    r.lp.transportStopped(r.p, r.sps);
    check(r.L().state == LP_PLAY && r.L().steps == 32 && r.L().len == 32000, "stopped 2.6 bars in: a two-bar loop");
    r.act(LA_CLEAR);
    r.runTo(97);
    r.act(LA_REC);
    r.runTo(112);
    r.run(N);
    r.runTo(120);
    r.lp.transportStopped(r.p, r.sps);
    check(r.L().state == LP_EMPTY, "stopped within its first bar: nothing kept");
    // a loop's UNDO of its first recording empties it; REDO brings it back
    r.act(LA_REC);
    r.runTo(128);
    r.run(N);
    r.act(LA_PLAY);
    r.runTo(144);
    r.run(N);
    r.act(LA_UNDO);
    check(r.L().state == LP_EMPTY && r.L().canRedo, "UNDO of the first recording: the loop empty");
    r.act(LA_REDO);
    check(r.L().state == LP_PLAY && r.L().len == 16000, "REDO: it plays again");
}

void freeTests() {
    Rig r;
    r.playing = false;
    r.in = inA;
    check(!r.act(LA_REC) && r.L().state == LP_REC && r.L().free, "stopped, nothing looped: REC records at once, free");
    r.run(16000); // two seconds
    const bool start = r.act(LA_CYCLE);
    check(start && r.L().state == LP_PLAY && r.L().steps == 16, "the footswitch ends it: a bar, and the transport asked to start");
    check(r.lp.takeTempo() == 120.0, "two seconds is a bar at 120 BPM");
    r.lp.transportStarted(0);
    r.playing = true;
    r.sps = SR * 60 / 120 / 4;
    const long o = long(r.outL.size());
    r.in = nullptr;
    r.run(N);
    check(std::fabs(r.outL[size_t(o)] - float(inA(0))) <= Q, "the transport's first sample plays the loop's first");
    // a short one: under a second is half a bar, its tempo in 80..160
    Rig q;
    q.playing = false;
    q.in = inA;
    q.act(LA_REC);
    q.run(11200); // 1.4 s
    q.act(LA_PLAY);
    const double b = q.lp.takeTempo();
    check(q.L().steps == 8 && std::fabs(b - 60.0 * 2 / 1.4) < 0.01, "1.4 s: half a bar at " + std::to_string(b) + " BPM");
}

// ---------------------------------------------------------------- through the engine
constexpr int BLOCK = 64;
std::string song() { // (track 0 KEYS, track 1 TAPE an AUDIO track)
    return "{\"v\":3,\"name\":\"L\",\"bpm\":120,\"swing\":50,\"key\":0,\"scale\":\"MINOR\",\"master\":80,\"seed\":7,\"machine\":{\"expanded\":1},"
           "\"tracks\":[{\"name\":\"KEYS\",\"mode\":0,\"level\":100,\"pan\":0,\"inserts\":[],\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[]}]},"
           "{\"name\":\"TAPE\",\"mode\":4,\"level\":100,\"pan\":0,\"inserts\":[],\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[]}],\"clips\":[]}],"
           "\"scenes\":[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[0,0]}],\"sections\":[{\"scene\":\"s1\",\"bars\":8}],\"fx\":[{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}]}";
}

// UNDO as a stack (61.5): eight layers off and back on a short loop, byte for byte; the ninth pushes the oldest out;
// a new layer after UNDO drops the ones taken off; a long loop has fewer (the layers share one loop-long buffer)
int gLayer = 0;
double inLayer(long s) { return 0.01 * gLayer + 0.001 * std::sin(double(s) * 0.01); }
void undoStackTests() {
    check(Looper::bytes(1000) == size_t(1000) * 20 + size_t(loopUndoLayers) * (1000 / 64 + 1) * 8, "the buffers: the loop, one undo buffer, the first pass and two copy pages, eight layers' bits");
    Rig r(long(SR * 20));
    r.in = inA;
    r.act(LA_REC);
    r.run(N);
    r.act(LA_PLAY);
    r.runTo(16);
    r.run(N);
    check(r.L().state == LP_PLAY && r.L().len == 16000 && r.L().nSlots == 8, "a bar of 2 s in 20 s of room: eight layers of UNDO");
    std::vector<uint32_t> h { fnv(r.L().buf, 2 * r.L().len) };
    r.in = inLayer;
    for (int k = 1; k <= 9; ++k) {
        gLayer = k;
        r.act(LA_DUB);
        r.runTo(16.0 * (k + 1) + 0.1);
        r.act(LA_PLAY);
        h.push_back(fnv(r.L().buf, 2 * r.L().len));
    }
    r.in = nullptr;
    check(r.L().nApplied == 8 && !r.L().baseOn, "nine layers: eight kept, the oldest gone (and with it the way back to the first recording)");
    bool same = true;
    for (int k = 9; k >= 2; --k) { r.act(LA_UNDO); r.run(N); same = same && fnv(r.L().buf, 2 * r.L().len) == h[size_t(k - 1)]; }
    check(same, "UNDO eight times: each layer off, byte for byte");
    check(!r.L().canUndo && r.L().canRedo && r.L().state == LP_PLAY, "... then no more UNDO (the loop stays), REDO offered");
    same = true;
    for (int k = 2; k <= 5; ++k) { r.act(LA_REDO); r.run(N); same = same && fnv(r.L().buf, 2 * r.L().len) == h[size_t(k)]; }
    check(same && r.L().nRedo == 4, "REDO four: each back, byte for byte; four still to redo");
    r.in = inLayer;
    gLayer = 20;
    r.act(LA_DUB);
    r.run(16000 + N);
    r.act(LA_PLAY);
    r.in = nullptr;
    check(r.L().nRedo == 0 && !r.L().canRedo && r.L().nApplied == 5, "a new layer: the four taken off are gone");
    r.act(LA_UNDO); r.run(N);
    check(fnv(r.L().buf, 2 * r.L().len) == h[5], "... and UNDO takes the new one off");
    // a loop of 6 s in 10 s of room: one layer
    Rig q;
    q.in = inA;
    q.act(LA_REC); q.run(N); q.runTo(40); q.act(LA_PLAY); q.runTo(48); q.run(N);
    check(q.L().len == 48000 && q.L().nSlots == 1, "a 6 s loop in 10 s of room: one layer");
}

// the round trip (61.5): the input recorded earlier by its lateness (or later, trimmed below none); MONITOR
void latencyTests() {
    for (double late : { 0.5, -0.3 }) {
        Rig r;
        r.in = inA;
        r.late = late;
        r.runTo(2);
        r.act(LA_REC);
        r.runTo(16);
        r.run(N);
        r.act(LA_PLAY);
        r.runTo(32);
        r.run(N);
        check(r.L().state == LP_PLAY && std::fabs(r.L().start16 - (16 - late)) < 1e-9, "late " + std::to_string(late) + ": the loop's first frame belongs " + std::to_string(late) + " of a sixteenth before the bar");
        const size_t o0 = r.outL.size();
        r.runTo(48);
        double worst = 0;
        for (size_t i = 200; i + 200 < r.outL.size() - o0; ++i) {
            const long S = long(o0 + i);
            long f = (S - long(std::lround((16 - late) * 1000))) % 16000;
            if (f < 0) f += 16000;
            worst = std::max(worst, double(std::fabs(r.outL[size_t(S)] - float(inA(16000 + f)))));
        }
        check(worst <= 2 * Q, "... played back there: what was heard with the bar is on the bar (" + std::to_string(worst) + ")");
    }
    Rig m;
    m.in = inA;
    m.run(N);
    float pk = 0;
    for (float v : m.outL) pk = std::max(pk, std::fabs(v));
    check(pk == 0, "MONITOR off: the input is not heard");
    m.lp.setMonitor(true);
    check(m.lp.active(), "MONITOR on: the looper runs with no loop");
    const size_t o0 = m.outL.size();
    m.run(N);
    double worst = 0;
    for (int i = 0; i < N; ++i) worst = std::max(worst, double(std::fabs(m.outL[o0 + size_t(i)] - float(inA(N + i)))));
    check(worst < 1e-6, "MONITOR on: the input through the selected loop's route");
}

void engineTests() {
    const double sr = 48000;
    Studio st;
    st.prepare(sr, BLOCK);
    check(st.setSong(song()), "a song");
    Engine& e = st.engine();
    std::vector<float> L(BLOCK), R(BLOCK), iL(BLOCK), iR(BLOCK);
    long clock = 0;
    double outPk = 0;
    auto run = [&](long n, bool input, const MidiEvent* midi = nullptr, int nm = 0) {
        for (long i = 0; i < n; i += BLOCK) {
            for (int k = 0; k < BLOCK; ++k) { iL[size_t(k)] = input ? float(0.3 * std::sin(double(clock + k) * 2 * 3.14159265 * 330 / sr)) : 0.f; iR[size_t(k)] = iL[size_t(k)]; }
            e.setInput(iL.data(), iR.data());
            e.process(L.data(), R.data(), nullptr, BLOCK, midi, i == 0 ? nm : 0);
            for (float v : L) outPk = std::max(outPk, double(std::fabs(v)));
            clock += BLOCK;
            st.idle();
        }
    };
    run(BLOCK * 8, false);
    bool handled = false;
    Json a = Json::array();
    a.push(0); a.push("REC");
    st.call("loop", a, handled);
    run(long(sr * 2.4), true); // (2.4 s: a bar at 100 BPM)
    Json b = Json::array();
    b.push(0); b.push("CYCLE");
    st.call("loop", b, handled);
    run(BLOCK * 4, false);
    Status s = e.status();
    check(s.playing && s.loops[0].state == LP_PLAY && s.loops[0].steps == 16, "free: REC, then the footswitch: the transport plays the one-bar loop");
    check(std::fabs(st.song()["bpm"].num(0) - 100) < 0.01 && std::fabs(s.bpm - 100) < 0.01, "... the song's tempo is the loop's: " + std::to_string(st.song()["bpm"].num(0)));
    outPk = 0;
    run(long(sr), false);
    check(outPk > 0.05, "the loop heard on the master");
    // the loop through track 0 (its strip): muted, silent
    Json c = Json::array();
    c.push(0); c.push("track"); c.push(0);
    st.call("loopSet", c, handled);
    std::string muted = song();
    muted.replace(muted.find("\"level\":100"), 11, "\"level\":100,\"mute\":1");
    check(st.setSong(muted), "track 0 muted");
    run(long(sr * 0.2), false); // (the strip's mute glides)
    outPk = 0;
    run(long(sr * 0.5), false);
    check(outPk < 1e-4, "through track 0, muted: silent (" + std::to_string(outPk) + ")");
    // the MIDI footswitch (CC 80 down): loop 2 chosen, armed while the song plays
    Json sel = Json::array();
    sel.push(1);
    st.call("loopSelect", sel, handled);
    run(BLOCK, false);
    MidiEvent ccOn { 0, 0xB0, 80, 127 };
    run(BLOCK, false, &ccOn, 1);
    s = e.status();
    check(s.loops[1].state == LP_EMPTY, "the footswitch's CC with no buffers yet: loop 2 stays empty until the studio makes them");
    Json r2 = Json::array();
    r2.push(1); r2.push("CYCLE");
    st.call("loop", r2, handled); // (its buffers made, armed)
    run(BLOCK, false);
    MidiEvent ccOff { 0, 0xB0, 80, 0 };
    run(BLOCK, false, &ccOff, 1);
    run(BLOCK, false, &ccOn, 1); // (down again: the second press before the bar, one bar of it)
    s = e.status();
    check((s.loops[1].state == LP_ARMED || s.loops[1].state == LP_REC) && s.loops[1].pend == LP_PLAY, "CC 80 down again: one bar, then PLAY");
    // KEEP: loop 1 as a take on the AUDIO track
    Json k = Json::array();
    k.push(0); k.push(1); k.push(2);
    const Json id = st.call("loopKeep", k, handled);
    const Json& clips = st.song()["tracks"][size_t(1)]["clips"];
    check(id.num(-1) > 0 && clips.size() == 1 && clips[size_t(0)]["at"].num(-1) == 32, "KEEP: the loop a take, a clip on bar 3 of the AUDIO track");
    const Media* m = st.media().find(int(id.num(-1)));
    check(m != nullptr && std::labs(m->frames() - long(st.engine().sampleRate() * 2.4)) <= 2 && std::fabs(clips[size_t(0)]["bpm"].num(0) - 100) < 0.05, "... 2.4 s at the engine's rate, its tempo 100");
    // ---- (61.5) saved with the song: loop 1 a take of its own, in song.loops (the plugin's state, getSong)
    Json clr = Json::array();
    clr.push(1); clr.push("CLEAR");
    st.call("loop", clr, handled);
    run(BLOCK * 4, false);
    const Json loops = st.loopsJson();
    const Media* lm = loops.size() == 1 ? st.media().find(int(loops[size_t(0)]["media"].integer(-1))) : nullptr;
    check(lm != nullptr && lm->name == "LOOP 1" && std::labs(lm->frames() - long(st.engine().sampleRate() * 2.4)) <= 2 && loops[size_t(0)]["steps"].num(0) == 16 && loops[size_t(0)]["track"].integer(-9) == 0,
          "song.loops: loop 1 a take of its own (LOOP 1, 2.4 s), its steps and its track");
    const int mv = st.mediaVersion();
    run(BLOCK * 4, false);
    check(st.mediaVersion() == mv, "... written once: playing on, it is not written again");
    const std::string saved = st.songJson(true);
    check(saved.find("\"loops\"") != std::string::npos && st.loopTakes().count(int(loops[size_t(0)]["media"].integer(-1))) == 1, "the saved song has it; its take is kept with the song's");
    std::vector<float> was;
    double wasSteps = 0;
    e.loopCopy(0, was, wasSteps);
    // another machine opens the song (its takes put back first, as the plugin's state does)
    Studio st2;
    st2.prepare(sr, BLOCK);
    for (const auto& kv : st.media().items) st2.mediaForRestore().put(kv.second);
    check(st2.setSong(saved), "the saved song opened");
    Engine& e2 = st2.engine();
    std::vector<float> L2(BLOCK), R2(BLOCK), in2(BLOCK);
    double pk2 = 0;
    auto run2 = [&](long n, bool input) {
        for (long i = 0; i < n; i += BLOCK) {
            for (int k = 0; k < BLOCK; ++k) in2[size_t(k)] = input ? float(0.3 * std::sin(double(i + k) * 0.05)) : 0.f;
            e2.setInput(in2.data(), in2.data());
            e2.process(L2.data(), R2.data(), nullptr, BLOCK);
            for (float v : L2) pk2 = std::max(pk2, double(std::fabs(v)));
            st2.idle();
        }
    };
    const int mv2 = st2.mediaVersion();
    run2(BLOCK * 4, false);
    const Status s2 = e2.status();
    std::vector<float> now;
    double nowSteps = 0;
    e2.loopCopy(0, now, nowSteps);
    double diff = 0;
    for (size_t i = 0; i < std::min(now.size(), was.size()); ++i) diff = std::max(diff, double(std::fabs(now[i] - was[i])));
    check(s2.loops[0].state == LP_PLAY && nowSteps == 16 && std::labs(long(now.size()) - long(was.size())) <= 4 && diff < 0.01 && s2.loops[0].track == 0,
          "... loop 1 back: playing, a bar, its frames as they were (" + std::to_string(diff) + "), through track 1");
    check(st2.mediaVersion() == mv2 && st2.loopTakes().count(int(loops[size_t(0)]["media"].integer(-1))) == 1, "... its take the song's, not written again");
    // MONITOR: the input through the selected loop's route (loop 2: the master's; loop 1: track 1, muted)
    Json io = Json::object();
    io.set("monitor", 1); io.set("io", 480); io.set("trim", 10);
    Json ioa = Json::array();
    ioa.push(io);
    st2.call("loopIo", ioa, handled);
    Json s1 = Json::array();
    s1.push(1);
    st2.call("loopSelect", s1, handled);
    run2(BLOCK * 4, true);
    pk2 = 0;
    run2(BLOCK * 8, true);
    check(pk2 > 0.1, "MONITOR on, loop 2 (the master's) picked: the input heard (" + std::to_string(pk2) + ")");
    check(st2.statusJson(false).find("\"late\":20") != std::string::npos, "the round trip: 480 samples reported and 10 ms by hand, 20 ms earlier");
    Json s0 = Json::array();
    s0.push(0);
    st2.call("loopSelect", s0, handled);
    run2(long(sr * 0.2), true);
    pk2 = 0;
    run2(BLOCK * 8, true);
    check(pk2 < 1e-4, "... loop 1 picked: through its track, muted, silent (" + std::to_string(pk2) + ")");
    // the song without loops (another song, an undo): the loop it had goes
    Json none = Json::parse(saved);
    none.set("loops", Json::array());
    check(st2.setSong(std::move(none)), "the song without its loops");
    run2(BLOCK * 2, false);
    check(e2.status().loops[0].state == LP_EMPTY, "... loop 1 cleared");
}
} // namespace

int main() {
    syncTests();
    cycleAndStopTests();
    freeTests();
    undoStackTests();
    latencyTests();
    engineTests();
    std::printf(failures ? "\n%d FAILED\n" : "\nall passed\n", failures);
    return failures ? 1 : 0;
}
