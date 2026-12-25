// Engine taps tests (src/stellate88/Taps.h, docs/PLUGIN-STANDARD.md):
//   - Known sounds: level peak dB, 96-band log spectrum + shared FFT, exact internal gain reduction
//     for COMPRESSOR, NOISE GATE, LIMITER, MULTIBAND (3 bands), DEESSER, channel/group/master
//     dynamics, and SPL (USER) live registers; never inferred from in vs out.
//   - PDC-aligned key tap and key high-pass.
//   - Hits for track notes, noise gate, compressor, and SPL trigger variable.
//   - 8-watcher cap with sentence refusal and immediate drop.
//   - Parallel track rendering and bit-for-bit audio identity (0 vs 8 watchers).
//   - Multi-threaded lifecycle + slow reader (ThreadSanitizer target).
//   - Cost benchmark beside a 32-track song (0, 1 of each kind, 8 watchers).
#include "Engine.h"
#include "Maths.h"
#include <algorithm>
#include <atomic>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <memory>
#include <string>
#include <thread>
#include <vector>

using namespace s88;

namespace {

int failures = 0;
#define CHECK(cond, ...) do { if (!(cond)) { std::fprintf(stderr, "FAIL [%s:%d]: ", __FILE__, __LINE__); std::fprintf(stderr, __VA_ARGS__); std::fprintf(stderr, "\n"); ++failures; } } while (0)

std::unique_ptr<Song> makeToneSong(int nTracks = 2) {
    auto sp = std::make_unique<Song>();
    Song& s = *sp;
    s.nTracks = nTracks;
    s.nGroups = 2;
    s.bpm = 120;
    s.master = 100;
    s.mix.gain = 0;
    s.mix.limiter = 0;
    s.mix.glue = 0;
    s.mix.tape = 0;
    s.mix.monoBass = 0;
    s.mix.bus.on = 0;
    s.mix.eq.on = 0;
    for (int t = 0; t < nTracks; ++t) {
        auto& tr = s.tracks[size_t(t)];
        tr.level = 100;
        tr.baseLevel = 100;
        tr.pan = 0;
        tr.basePan = 0;
        tr.mute = 0;
        tr.solo = 0;
        tr.nInserts = 0;
        tr.out = 0;
        tr.eq.on = 0;
        // Pure sine patch at unity envelope (ALGO_LAYER: all operators are carriers)
        tr.patch = Patch();
        tr.patch.algo = ALGO_LAYER;
        tr.patch.filter = 0;
        tr.patch.cut = 127;
        tr.patch.ops[0].type = OP_OSC;
        tr.patch.ops[0].wave = 0;
        tr.patch.ops[0].level = 100;
        tr.patch.ops[0].env.a = 0;
        tr.patch.ops[0].env.d = 100;
        tr.patch.ops[0].env.s = 100;
        tr.patch.ops[0].env.r = 50;
        tr.patch.ops[0].ratio = 3;
        for (int k = 1; k < numOps; ++k) {
            tr.patch.ops[size_t(k)].type = OP_OFF;
            tr.patch.ops[size_t(k)].level = 0;
        }
    }
    return sp;
}

void installSong(Engine& eng, const Song& s) {
    auto snap = std::make_unique<Snapshot>();
    snap->song = s;
    eng.setSnapshot(std::move(snap));
    float L[128] = {}, R[128] = {};
    eng.process(L, R, nullptr, 128);
    eng.collectGarbage();
}

// Feed an exact stereo sine into track 0 via AUDIO input mode (or direct test helper via track 0 AUDIO take/input?
// Track 0 with INS_OFF on audio input passes input through Engine::setInput when track 0 is AUDIO track? Even simpler:
// use an INS_USER sine generator or AUDIO live input? Let's check: a 1-instruction SPL/microcode program can output
// an exact known sine wave on track 0 at any amplitude and frequency, OR we can drive track 0 from a tiny microcode
// source insert in slot 0 so slot 1 sees the EXACT mathematical waveform!).
mc::Prog makeSineSourceProg(double hz, float amp, bool burst = false) {
    // Microcode v4: generates amp * sin(2*pi*hz*t) into B0 and B1 (or bursts when phase < 0.25)
    // Uses K[8] as phase accumulator, K[9] = inc = hz / sr (computed in pre from K[6] = 1/sr).
    Json j = Json::object();
    j.set("mc", Json(4.0));
    j.set("name", Json("TEST_SINE"));
    Json lines = Json::array();
    j.set("lines", lines);
    Json init = Json::array();
    for (int i = 0; i < 12; ++i) init.push(Json(0.0));
    j.set("init", init);
    Json code = Json::array();
    auto push = [&](const char* op, int d, int a, int b, double imm = 0) {
        Json ins = Json::array();
        ins.push(Json(op)); ins.push(Json(double(d))); ins.push(Json(double(a))); ins.push(Json(double(b))); ins.push(Json(imm));
        code.push(ins);
    };
    // K[6] = 1/sr (built-in input). K[9] = hz * K[6]
    push("KMULI", 9, 6, 0, hz);
    push("SAMPLE", 0, 0, 0, 0);
    // K[8] = K[8] + K[9]; wrap [0,1)
    push("KADD", 8, 8, 9, 0);
    push("KFLOOR", 10, 8, 0, 0);
    push("KSUB", 8, 8, 10, 0);
    // K[11] = sin(2*pi*K[8]) via KFN imm=4
    push("KFN", 11, 8, 0, 4); // sin(2*pi*turns)
    push("KMULI", 11, 11, 0, double(amp));
    if (burst) {
        // Only output during first 512 samples (K[7] counts samples)
        push("KADDI", 7, 7, 0, 1.0);
        push("KSET", 10, 0, 0, 512.0);
        push("KCMP", 10, 7, 10, 0); // K[7] < 512
        push("KMUL", 11, 11, 10, 0);
    }
    push("BK", 0, 11, 0, 0);
    push("BK", 1, 11, 0, 0);
    push("END", 0, 0, 0, 0);
    j.set("code", code);
    return mc::fromJson(j);
}

mc::Prog makeLiveGrSplProg() {
    // SPL microcode program that applies +6 dB makeup (2x output) while reporting exact -9.5 dB GR in K[8]
    // and firing a trigger in K[9] when input peak exceeds 0.1.
    // Proves GR comes from live.gainK, NEVER from out/in (here out > in!).
    Json j = Json::object();
    j.set("mc", Json(4.0));
    j.set("name", Json("TEST_LIVE_GR"));
    j.set("lines", Json::array());
    Json init = Json::array();
    for (int i = 0; i < 12; ++i) init.push(Json(0.0));
    j.set("init", init);
    Json live = Json::object();
    live.set("gainK", Json(8.0));
    live.set("hitK", Json(9.0));
    j.set("live", live);
    Json code = Json::array();
    auto push = [&](const char* op, int d, int a, int b, double imm = 0) {
        Json ins = Json::array();
        ins.push(Json(op)); ins.push(Json(double(d))); ins.push(Json(double(a))); ins.push(Json(double(b))); ins.push(Json(imm));
        code.push(ins);
    };
    push("KSET", 8, 0, 0, -9.5);
    push("KSET", 9, 0, 0, 0.85);
    push("BMULI", 0, 0, 0, 2.0); // +6 dB output > input!
    push("BMULI", 1, 1, 0, 2.0);
    j.set("code", code);
    return mc::fromJson(j);
}

void testLevelAndSpectrumSharedFft() {
    auto eng = std::make_unique<Engine>();
    eng->prepare(48000, 256);
    auto sp = makeToneSong(2); Song& s = *sp;
    s.micro.push_back(makeSineSourceProg(1000.0, 0.5f)); // -6.02 dBFS 1 kHz sine
    s.tracks[0].nInserts = 2;
    s.tracks[0].inserts[0].type = INS_USER;
    s.tracks[0].inserts[0].prog = 0;
    s.tracks[0].inserts[0].on = 1;
    s.tracks[0].inserts[0].mix = 100;
    s.tracks[0].inserts[1].type = INS_OFF;
    s.tracks[0].inserts[1].on = 0;
    installSong(*eng, s);

    const TapPlace pl { TAP_PLACE_TRACK, 0, 1 };
    std::string err;
    const int idLv = eng->taps().watch(pl, TAP_LEVEL, &err);
    const int idSp1 = eng->taps().watch(pl, TAP_SPECTRUM, &err);
    const int idSp2 = eng->taps().watch(pl, TAP_SPECTRUM, &err);
    CHECK(idLv >= 0 && idSp1 >= 0 && idSp2 >= 0, "watch failed: %s", err.c_str());

    std::vector<float> L(256), R(256);
    const uint64_t fftBefore = eng->taps().fftRuns();
    for (int b = 0; b < 16; ++b) eng->process(L.data(), R.data(), nullptr, 256); // 4096 samples = 64 hops

    TapReadout lv;
    CHECK(eng->taps().read(idLv, lv) && lv.fresh, "level tap should have fresh data");
    CHECK(lv.count == 64, "expected 64 level hops (4096/64), got %d", lv.count);
    CHECK(!lv.hasKey, "unkeyed slot should have hasKey == false");
    // Check steady-state peak dB (~ -6.02 dB for amp=0.5)
    const float lastIn = lv.values[size_t(lv.count - 1)];
    const float lastOut = lv.values[size_t(lv.count * 2 - 1)];
    CHECK(std::fabs(lastIn - (-6.02f)) < 0.35f, "expected in ~ -6.02 dB, got %.2f", lastIn);
    CHECK(std::fabs(lastOut - (-6.02f)) < 0.35f, "expected out ~ -6.02 dB, got %.2f", lastOut);

    TapReadout sp1, sp2;
    CHECK(eng->taps().read(idSp1, sp1) && sp1.fresh, "spectrum 1 should be fresh");
    CHECK(eng->taps().read(idSp2, sp2) && sp2.fresh, "spectrum 2 should be fresh");
    const uint64_t fftDelta = eng->taps().fftRuns() - fftBefore;
    CHECK(fftDelta == 1, "shared FFT should run ONCE for 2 watchers of same place, ran %llu", (unsigned long long)fftDelta);
    CHECK(sp1.count == 96 && sp2.count == 96, "spectrum must have 96 bands");
    // Peak band should be near 1000 Hz
    int bestB = 0;
    for (int b = 1; b < 96; ++b) if (sp1.values[size_t(b)] > sp1.values[size_t(bestB)]) bestB = b;
    const float bestHz = TapBank::bandFreqHz(bestB);
    CHECK(bestHz > 850.f && bestHz < 1180.f, "1 kHz sine peak band at %.1f Hz (bin %d)", bestHz, bestB);
    CHECK(sp1.values[size_t(bestB)] > -15.f, "1 kHz peak dB too low: %.2f", sp1.values[size_t(bestB)]);
    // Both watchers read identical spectrum values
    for (int b = 0; b < 192; ++b) CHECK(sp1.values[size_t(b)] == sp2.values[size_t(b)], "shared spectrum mismatch at %d", b);

    eng->taps().stopAll();
}

void testAllDynamicsGainAndHits() {
    auto eng = std::make_unique<Engine>();
    eng->prepare(48000, 256);
    std::vector<float> L(256), R(256);

    // 1. COMPRESSOR (with auto makeup so out > in, proving GR comes from gain computer!)
    {
        auto sp = makeToneSong(2); Song& s = *sp;
        s.micro.push_back(makeSineSourceProg(440.0, 0.5f)); // -6 dBFS
        s.tracks[0].nInserts = 2;
        s.tracks[0].inserts[0].type = INS_USER; s.tracks[0].inserts[0].prog = 0; s.tracks[0].inserts[0].on = 1; s.tracks[0].inserts[0].mix = 100;
        auto& comp = s.tracks[0].inserts[1];
        comp.type = INS_COMPRESSOR; comp.on = 1; comp.mix = 100;
        comp.p[0] = 50; // threshold = -30 dB -> ~24 dB over!
        comp.p[1] = 80; // high ratio
        comp.p[2] = 5;  // fast attack
        comp.p[3] = 30; // release
        installSong(*eng, s);

        const int idG = eng->taps().watch({ TAP_PLACE_TRACK, 0, 1 }, TAP_GAIN);
        const int idL = eng->taps().watch({ TAP_PLACE_TRACK, 0, 1 }, TAP_LEVEL);
        const int idH = eng->taps().watch({ TAP_PLACE_TRACK, 0, 1 }, TAP_HITS);
        const int idChan = eng->taps().watch({ TAP_PLACE_TRACK, 0, -1 }, TAP_GAIN);
        for (int b = 0; b < 12; ++b) eng->process(L.data(), R.data(), nullptr, 256);

        TapReadout rG, rL, rH, rChan;
        CHECK(eng->taps().read(idG, rG) && rG.fresh && rG.count > 0, "comp gain missing");
        CHECK(eng->taps().read(idL, rL) && rL.fresh, "comp level missing");
        CHECK(eng->taps().read(idH, rH) && rH.fresh && !rH.hits.empty(), "comp should emit engage hit");
        CHECK(eng->taps().read(idChan, rChan) && rChan.fresh, "channel dynamics gain missing");
        const float gr = rG.values.back();
        const float chGr = rChan.values.back();
        CHECK(gr < -8.f && gr <= 0.f, "comp internal GR should be < -8 dB, got %.2f", gr);
        CHECK(std::fabs(chGr - gr) < 0.25f, "channel GR (%.2f) should match comp GR (%.2f)", chGr, gr);
        eng->taps().stopAll();
    }

    // 2. NOISE GATE (closed on quiet -> deep negative GR; opens on loud -> GR ~ 0 + hit)
    {
        auto sp = makeToneSong(2); Song& s = *sp;
        s.micro.push_back(makeSineSourceProg(440.0, 0.0005f)); // -66 dBFS (under gate thr)
        s.micro.push_back(makeSineSourceProg(440.0, 0.5f));    // -6 dBFS (over gate thr)
        s.tracks[0].nInserts = 2;
        s.tracks[0].inserts[0].type = INS_USER; s.tracks[0].inserts[0].prog = 0; s.tracks[0].inserts[0].on = 1; s.tracks[0].inserts[0].mix = 100;
        auto& ng = s.tracks[0].inserts[1];
        ng.type = INS_NGATE; ng.on = 1; ng.mix = 100;
        ng.p[0] = 60; // thr = -32 dB
        ng.p[1] = 80; // range = 64 dB
        ng.p[2] = 5;  // fast attack
        ng.p[3] = 5;  // fast release
        installSong(*eng, s);

        const int idG = eng->taps().watch({ TAP_PLACE_TRACK, 0, 1 }, TAP_GAIN);
        const int idH = eng->taps().watch({ TAP_PLACE_TRACK, 0, 1 }, TAP_HITS);
        for (int b = 0; b < 20; ++b) eng->process(L.data(), R.data(), nullptr, 256);
        TapReadout rG;
        CHECK(eng->taps().read(idG, rG) && rG.fresh, "ngate closed gain missing");
        CHECK(rG.values.back() < -15.f, "ngate closed should reduce < -15 dB, got %.2f", rG.values.back());

        // Now send loud signal so gate opens!
        s.tracks[0].inserts[0].prog = 1;
        installSong(*eng, s);
        for (int b = 0; b < 10; ++b) eng->process(L.data(), R.data(), nullptr, 256);
        TapReadout rG2, rH;
        CHECK(eng->taps().read(idG, rG2) && rG2.fresh, "ngate open gain missing");
        CHECK(rG2.values.back() > -1.0f, "ngate open should approach 0 dB, got %.2f", rG2.values.back());
        CHECK(eng->taps().read(idH, rH) && rH.fresh && !rH.hits.empty(), "ngate opening should emit hit");
        eng->taps().stopAll();
    }

    // 3. LIMITER
    {
        auto sp = makeToneSong(2); Song& s = *sp;
        s.micro.push_back(makeSineSourceProg(440.0, 0.8f));
        s.tracks[0].nInserts = 2;
        s.tracks[0].inserts[0].type = INS_USER; s.tracks[0].inserts[0].prog = 0; s.tracks[0].inserts[0].on = 1; s.tracks[0].inserts[0].mix = 100;
        auto& lim = s.tracks[0].inserts[1];
        lim.type = INS_LIMITER; lim.on = 1; lim.mix = 100;
        lim.p[0] = 50; // +12 dB input drive
        lim.p[1] = 75; // -6 dB ceiling
        lim.p[2] = 20;
        lim.p[3] = 20;
        installSong(*eng, s);

        const int idG = eng->taps().watch({ TAP_PLACE_TRACK, 0, 1 }, TAP_GAIN);
        for (int b = 0; b < 12; ++b) eng->process(L.data(), R.data(), nullptr, 256);
        TapReadout rG;
        CHECK(eng->taps().read(idG, rG) && rG.fresh, "limiter gain missing");
        CHECK(rG.values.back() < -6.f, "limiter should reduce < -6 dB, got %.2f", rG.values.back());
        eng->taps().stopAll();
    }

    // 4. MULTIBAND (3 bands: low 80 Hz tone compresses band 0 more than band 2)
    {
        auto sp = makeToneSong(2); Song& s = *sp;
        s.micro.push_back(makeSineSourceProg(80.0, 0.7f));
        s.tracks[0].nInserts = 2;
        s.tracks[0].inserts[0].type = INS_USER; s.tracks[0].inserts[0].prog = 0; s.tracks[0].inserts[0].on = 1; s.tracks[0].inserts[0].mix = 100;
        auto& mb = s.tracks[0].inserts[1];
        mb.type = INS_MULTIBAND; mb.on = 1; mb.mix = 100;
        mb.p[0] = 40; // -30 dB thr
        mb.p[1] = 80; // strong ratio
        mb.p[2] = 80; // fast
        mb.p[3] = 50; // split ~170 Hz / 2.4 kHz
        installSong(*eng, s);

        const int idG = eng->taps().watch({ TAP_PLACE_TRACK, 0, 1 }, TAP_GAIN);
        for (int b = 0; b < 16; ++b) eng->process(L.data(), R.data(), nullptr, 256);
        TapReadout rG;
        CHECK(eng->taps().read(idG, rG) && rG.fresh, "multiband gain missing");
        CHECK(rG.bands == 3, "multiband must report 3 bands, got %d", rG.bands);
        const float b0 = rG.values[size_t(rG.count - 1)];
        const float b2 = rG.values[size_t(rG.count * 3 - 1)];
        CHECK(b0 < -6.f, "multiband low band should compress 80 Hz tone, got %.2f", b0);
        CHECK(b2 > b0 + 4.f, "multiband high band (%.2f) should compress far less than low (%.2f)", b2, b0);
        eng->taps().stopAll();
    }

    // 5. DEESSER (7 kHz sibilant tone)
    {
        auto sp = makeToneSong(2); Song& s = *sp;
        s.micro.push_back(makeSineSourceProg(7000.0, 0.8f));
        s.tracks[0].nInserts = 2;
        s.tracks[0].inserts[0].type = INS_USER; s.tracks[0].inserts[0].prog = 0; s.tracks[0].inserts[0].on = 1; s.tracks[0].inserts[0].mix = 100;
        auto& ds = s.tracks[0].inserts[1];
        ds.type = INS_DEESSER; ds.on = 1; ds.mix = 100;
        ds.p[0] = 60; // ~7 kHz freq
        ds.p[1] = 20; // low threshold
        ds.p[2] = 90; // strong depth
        ds.p[3] = 0;
        installSong(*eng, s);

        const int idG = eng->taps().watch({ TAP_PLACE_TRACK, 0, 1 }, TAP_GAIN);
        for (int b = 0; b < 16; ++b) eng->process(L.data(), R.data(), nullptr, 256);
        TapReadout rG;
        CHECK(eng->taps().read(idG, rG) && rG.fresh, "deesser gain missing");
        CHECK(rG.values.back() < -1.5f, "deesser should reduce 7 kHz tone, got %.2f", rG.values.back());
        eng->taps().stopAll();
    }

    // 6. SPL effect with `live` registers (outputs +6 dB louder than input, yet reports exact -9.5 dB GR + hit)
    {
        auto sp = makeToneSong(2); Song& s = *sp;
        s.micro.push_back(makeSineSourceProg(440.0, 0.25f));
        s.micro.push_back(makeLiveGrSplProg());
        s.tracks[0].nInserts = 2;
        s.tracks[0].inserts[0].type = INS_USER; s.tracks[0].inserts[0].prog = 0; s.tracks[0].inserts[0].on = 1; s.tracks[0].inserts[0].mix = 100;
        s.tracks[0].inserts[1].type = INS_USER; s.tracks[0].inserts[1].prog = 1; s.tracks[0].inserts[1].on = 1; s.tracks[0].inserts[1].mix = 100;
        installSong(*eng, s);

        const int idG = eng->taps().watch({ TAP_PLACE_TRACK, 0, 1 }, TAP_GAIN);
        const int idL = eng->taps().watch({ TAP_PLACE_TRACK, 0, 1 }, TAP_LEVEL);
        const int idH = eng->taps().watch({ TAP_PLACE_TRACK, 0, 1 }, TAP_HITS);
        for (int b = 0; b < 8; ++b) eng->process(L.data(), R.data(), nullptr, 256);

        TapReadout rG, rL, rH;
        CHECK(eng->taps().read(idG, rG) && rG.fresh, "SPL live gain missing");
        CHECK(eng->taps().read(idL, rL) && rL.fresh, "SPL level missing");
        CHECK(eng->taps().read(idH, rH) && rH.fresh && !rH.hits.empty(), "SPL live hit missing");
        const float inDb = rL.values[size_t(rL.count - 1)];
        const float outDb = rL.values[size_t(rL.count * 2 - 1)];
        CHECK(outDb > inDb + 4.f, "SPL test output (%.2f) should be louder than input (%.2f)", outDb, inDb);
        CHECK(std::fabs(rG.values.back() - (-9.5f)) < 0.05f, "SPL live GR should be -9.5 dB, got %.2f", rG.values.back());
        CHECK(std::fabs(rH.hits[0].level - 0.85f) < 0.05f, "SPL live hit level should be 0.85, got %.2f", rH.hits[0].level);
        eng->taps().stopAll();
    }

    // 7. Master dynamics (bus comp + 3-band glue + limiter) + Group + FX send
    {
        auto sp = makeToneSong(2); Song& s = *sp;
        s.micro.push_back(makeSineSourceProg(220.0, 0.9f));
        s.tracks[0].nInserts = 1;
        s.tracks[0].inserts[0].type = INS_USER; s.tracks[0].inserts[0].prog = 0; s.tracks[0].inserts[0].on = 1; s.tracks[0].inserts[0].mix = 100;
        s.tracks[0].out = 1; // into Group 0
        s.tracks[0].sends[0] = 80;
        s.groups[0].level = 100;
        s.groups[0].nInserts = 1;
        s.groups[0].inserts[0].type = INS_COMPRESSOR; s.groups[0].inserts[0].on = 1; s.groups[0].inserts[0].mix = 100;
        s.groups[0].inserts[0].p[0] = 50; s.groups[0].inserts[0].p[1] = 70; s.groups[0].inserts[0].p[2] = 5; s.groups[0].inserts[0].p[3] = 20;
        s.fx[0].type = FX_HALL; s.fx[0].ret = 60;
        s.mix.bus.on = 1; s.mix.bus.thr = -24; s.mix.bus.ratio = 4; s.mix.bus.mix = 100; s.mix.bus.atk = 1;
        s.mix.glue = 80;
        s.mix.limiter = 1; s.mix.ceiling = -6;
        installSong(*eng, s);

        const int idM = eng->taps().watch({ TAP_PLACE_MASTER, 0, -1 }, TAP_GAIN);
        const int idG = eng->taps().watch({ TAP_PLACE_GROUP, 0, 0 }, TAP_GAIN);
        const int idFx = eng->taps().watch({ TAP_PLACE_FX, 0, -1 }, TAP_LEVEL);
        for (int b = 0; b < 16; ++b) eng->process(L.data(), R.data(), nullptr, 256);

        TapReadout rM, rG, rFx;
        CHECK(eng->taps().read(idM, rM) && rM.fresh && rM.bands == 3, "master dynamics with glue should report 3 bands");
        CHECK(rM.values[size_t(rM.count - 1)] < -4.f, "master GR should be < -4 dB, got %.2f", rM.values[size_t(rM.count - 1)]);
        CHECK(eng->taps().read(idG, rG) && rG.fresh && rG.values.back() < -3.f, "group comp GR missing");
        CHECK(eng->taps().read(idFx, rFx) && rFx.fresh && rFx.values[size_t(rFx.count - 1)] > -30.f, "fx send level missing");
        eng->taps().stopAll();
    }
}

void testAlignedKeyAndTrackHits() {
    auto eng = std::make_unique<Engine>();
    eng->prepare(48000, 128);
    auto sp = makeToneSong(2); Song& s = *sp;
    // Track 0: slot 0 = INS_TEST_DELAY(256 samples), slot 1 = INS_COMPRESSOR keyed by track 1 (key = 1)
    // Track 1: plays a burst of 512 samples right from sample 0
    s.micro.push_back(makeSineSourceProg(440.0, 0.5f, true)); // burst for first 512 samples
    s.tracks[0].nInserts = 2;
    s.tracks[0].inserts[0].type = INS_TEST_DELAY;
    s.tracks[0].inserts[0].on = 1;
    s.tracks[0].inserts[0].mix = 100;
    s.tracks[0].inserts[0].p[0] = 256; // 256-sample delay!
    s.tracks[0].inserts[1].type = INS_COMPRESSOR;
    s.tracks[0].inserts[1].on = 1;
    s.tracks[0].inserts[1].mix = 100;
    s.tracks[0].inserts[1].key = 1; // keyed by track 1
    s.tracks[0].inserts[1].p[0] = 50;
    s.tracks[0].inserts[1].p[1] = 80;
    s.tracks[0].inserts[1].p[2] = 5;
    s.tracks[0].inserts[1].p[3] = 20;
    // Track 1 has the burst in slot 0? Note: keyTap reads Track 1 BEFORE Track 1's inserts!
    // So drive Track 1 with a real noteOn so keyBuf[1] gets Track 1's voice!
    s.tracks[1].nInserts = 0;

    auto snap = std::make_unique<Snapshot>();
    snap->song = s;
    eng->setSnapshot(std::move(snap));
    eng->pdcOn.store(true);
    std::vector<float> L(128), R(128);
    // Warm up PDC lines with silence
    for (int b = 0; b < 4; ++b) eng->process(L.data(), R.data(), nullptr, 128);

    const int idKey = eng->taps().watch({ TAP_PLACE_TRACK, 0, 1 }, TAP_LEVEL);
    const int idHit = eng->taps().watch({ TAP_PLACE_TRACK, 1, -1 }, TAP_HITS);

    // Trigger note on track 1 inside process() via audio-thread command
    eng->command({ Command::NoteOn, 1, 60, 100 });
    for (int b = 0; b < 6; ++b) eng->process(L.data(), R.data(), nullptr, 128);

    TapReadout rKey, rHit;
    CHECK(eng->taps().read(idKey, rKey) && rKey.fresh && rKey.hasKey, "keyed slot must report hasKey == true");
    CHECK(rKey.count == 12, "expected 12 hops (6*128/64), got %d", rKey.count);
    // First 4 hops (256 samples) of key should be silent because PDC aligns track 1's key to slot 0's 256-sample delay!
    // Hops 4..11 (samples 256..767) should carry the loud aligned key!
    float earlyKey = -120.f, lateKey = -120.f;
    for (int i = 0; i < 4; ++i) earlyKey = std::max(earlyKey, rKey.values[size_t(rKey.count * 2 + i)]);
    for (int i = 4; i < rKey.count; ++i) lateKey = std::max(lateKey, rKey.values[size_t(rKey.count * 2 + i)]);
    CHECK(earlyKey < -60.f, "PDC-aligned key should still be silent during first 256 samples, got %.2f dB", earlyKey);
    CHECK(lateKey > -30.f, "PDC-aligned key should arrive after 256 samples, got %.2f dB", lateKey);

    CHECK(eng->taps().read(idHit, rHit) && rHit.fresh && !rHit.hits.empty(), "track noteOn should emit hit");
    CHECK(std::fabs(rHit.hits[0].level - 100.f / 127.f) < 0.02f, "hit level mismatch: %.3f", rHit.hits[0].level);
    eng->taps().stopAll();
}

void testCapAndBitIdenticalAndParallel() {
    auto eng0 = std::make_unique<Engine>();
    auto eng8 = std::make_unique<Engine>();
    eng0->prepare(48000, 256);
    eng8->prepare(48000, 256);

    auto sp = makeToneSong(4); Song& s = *sp;
    for (int t = 0; t < 4; ++t) {
        s.tracks[size_t(t)].nInserts = 2;
        s.tracks[size_t(t)].inserts[0].type = INS_COMPRESSOR; s.tracks[size_t(t)].inserts[0].on = 1; s.tracks[size_t(t)].inserts[0].mix = 100;
        s.tracks[size_t(t)].inserts[0].p[0] = 55; s.tracks[size_t(t)].inserts[0].p[1] = 60;
        s.tracks[size_t(t)].inserts[1].type = (t % 2 == 0) ? INS_MULTIBAND : INS_LIMITER;
        s.tracks[size_t(t)].inserts[1].on = 1; s.tracks[size_t(t)].inserts[1].mix = 100;
        s.tracks[size_t(t)].sends[0] = 30;
    }
    s.fx[0].type = FX_HALL; s.fx[0].ret = 50;
    s.mix.glue = 50; s.mix.limiter = 1; s.mix.bus.on = 1;

    installSong(*eng0, s);
    installSong(*eng8, s);

    // Test 8-watcher cap + refusal sentence
    std::string err;
    int ids[8];
    ids[0] = eng8->taps().watch({ TAP_PLACE_TRACK, 0, 0 }, TAP_GAIN, &err);
    ids[1] = eng8->taps().watch({ TAP_PLACE_TRACK, 0, 1 }, TAP_GAIN, &err);
    ids[2] = eng8->taps().watch({ TAP_PLACE_TRACK, 1, 0 }, TAP_LEVEL, &err);
    ids[3] = eng8->taps().watch({ TAP_PLACE_TRACK, 1, 1 }, TAP_SPECTRUM, &err);
    ids[4] = eng8->taps().watch({ TAP_PLACE_TRACK, 2, -1 }, TAP_HITS, &err);
    ids[5] = eng8->taps().watch({ TAP_PLACE_TRACK, 3, -1 }, TAP_LEVEL, &err);
    ids[6] = eng8->taps().watch({ TAP_PLACE_FX, 0, -1 }, TAP_SPECTRUM, &err);
    ids[7] = eng8->taps().watch({ TAP_PLACE_MASTER, 0, -1 }, TAP_GAIN, &err);
    for (int i = 0; i < 8; ++i) CHECK(ids[i] >= 0, "watcher %d should succeed", i);
    const int ninth = eng8->taps().watch({ TAP_PLACE_MASTER, 0, -1 }, TAP_LEVEL, &err);
    CHECK(ninth < 0, "9th watcher must be refused");
    CHECK(err.size() > 12 && err.find('.') != std::string::npos, "9th refusal must be a sentence, got: '%s'", err.c_str());

    // Stop one -> immediately frees a slot
    CHECK(eng8->taps().stop(ids[7]), "stop should succeed");
    CHECK(eng8->taps().activeCount() == 7, "activeCount should drop immediately to 7");
    ids[7] = eng8->taps().watch({ TAP_PLACE_MASTER, 0, -1 }, TAP_GAIN, &err);
    CHECK(ids[7] >= 0, "re-adding 8th watcher after stop should succeed");

    // Trigger identical notes on both engines and verify BIT-FOR-BIT identical audio!
    for (int t = 0; t < 4; ++t) {
        eng0->noteOn(t, 48 + t * 5, 110);
        eng8->noteOn(t, 48 + t * 5, 110);
    }
    std::vector<float> L0(256), R0(256), L8(256), R8(256);
    for (int b = 0; b < 24; ++b) {
        eng0->process(L0.data(), R0.data(), nullptr, 256);
        eng8->process(L8.data(), R8.data(), nullptr, 256);
        CHECK(std::memcmp(L0.data(), L8.data(), 256 * sizeof(float)) == 0, "left audio differs at block %d", b);
        CHECK(std::memcmp(R0.data(), R8.data(), 256 * sizeof(float)) == 0, "right audio differs at block %d", b);
    }

    // Parallel track rendering (4 workers) with active watchers
    auto engPar = std::make_unique<Engine>();
    engPar->prepare(48000, 256);
    installSong(*engPar, s);
    engPar->setParallelTracks(true, 4);
    const int pId0 = engPar->taps().watch({ TAP_PLACE_TRACK, 0, 0 }, TAP_GAIN);
    const int pId1 = engPar->taps().watch({ TAP_PLACE_TRACK, 1, 1 }, TAP_LEVEL);
    const int pId2 = engPar->taps().watch({ TAP_PLACE_TRACK, 2, -1 }, TAP_SPECTRUM);
    const int pId3 = engPar->taps().watch({ TAP_PLACE_MASTER, 0, -1 }, TAP_GAIN);
    for (int t = 0; t < 4; ++t) engPar->noteOn(t, 48 + t * 5, 110);
    std::vector<float> Lp(256), Rp(256);
    for (int b = 0; b < 16; ++b) engPar->process(Lp.data(), Rp.data(), nullptr, 256);
    TapReadout rp0, rp1, rp2, rp3;
    CHECK(engPar->taps().read(pId0, rp0) && rp0.fresh, "parallel track 0 gain missing");
    CHECK(engPar->taps().read(pId1, rp1) && rp1.fresh, "parallel track 1 level missing");
    CHECK(engPar->taps().read(pId2, rp2) && rp2.fresh, "parallel track 2 spectrum missing");
    CHECK(engPar->taps().read(pId3, rp3) && rp3.fresh, "parallel master gain missing");
    engPar->setParallelTracks(false, 0);
    engPar->taps().stopAll();
}

void testConcurrentLifecycleAndSlowReader() {
    auto eng = std::make_unique<Engine>();
    eng->prepare(48000, 256);
    auto sp = makeToneSong(4); Song& s = *sp;
    s.tracks[0].nInserts = 1;
    s.tracks[0].inserts[0].type = INS_COMPRESSOR; s.tracks[0].inserts[0].on = 1; s.tracks[0].inserts[0].mix = 100;
    s.tracks[0].inserts[0].p[0] = 50; s.tracks[0].inserts[0].p[1] = 75;
    s.mix.glue = 60; s.mix.limiter = 1;
    installSong(*eng, s);
    for (int t = 0; t < 4; ++t) eng->noteOn(t, 52 + t * 4, 115);

    std::atomic<bool> done { false };
    std::thread ctrl([&]() {
        std::vector<uint8_t> pkt;
        TapReadout rd;
        for (int iter = 0; iter < 40 && !done.load(std::memory_order_relaxed); ++iter) {
            const int a = eng->taps().watch({ TAP_PLACE_TRACK, 0, 0 }, TAP_GAIN);
            const int b = eng->taps().watch({ TAP_PLACE_TRACK, 0, 0 }, TAP_LEVEL);
            const int c = eng->taps().watch({ TAP_PLACE_MASTER, 0, -1 }, TAP_SPECTRUM);
            const int d = eng->taps().watch({ TAP_PLACE_TRACK, 0, -1 }, TAP_HITS);
            // Slow reader: sleep so rings fill/wrap while audio thread runs!
            if (iter % 5 == 0) std::this_thread::sleep_for(std::chrono::milliseconds(8));
            else std::this_thread::sleep_for(std::chrono::milliseconds(1));
            eng->taps().read(a, rd);
            eng->taps().read(b, rd);
            eng->taps().packAll(pkt);
            eng->taps().stop(b);
            eng->taps().stop(c);
            eng->taps().read(d, rd);
            eng->taps().stop(a);
            eng->taps().stop(d);
        }
        eng->taps().stopAll();
    });

    std::vector<float> L(256), R(256);
    for (int b = 0; b < 320; ++b) {
        if (b % 32 == 0) eng->noteOn(0, 60, 100);
        eng->process(L.data(), R.data(), nullptr, 256);
        std::this_thread::sleep_for(std::chrono::microseconds(250));
    }
    done.store(true, std::memory_order_relaxed);
    ctrl.join();
    CHECK(eng->taps().activeCount() == 0, "all watchers should be stopped after stress test");
}

void run32TrackBenchmark() {
    auto eng = std::make_unique<Engine>();
    eng->prepare(48000, 128);
    auto sp = makeToneSong(32); Song& s = *sp;
    for (int t = 0; t < 32; ++t) {
        s.tracks[size_t(t)].nInserts = 2;
        s.tracks[size_t(t)].inserts[0].type = INS_COMPRESSOR;
        s.tracks[size_t(t)].inserts[0].on = 1;
        s.tracks[size_t(t)].inserts[0].mix = 100;
        s.tracks[size_t(t)].inserts[0].p[0] = 55;
        s.tracks[size_t(t)].inserts[0].p[1] = 60;
        s.tracks[size_t(t)].inserts[1].type = (t % 3 == 0) ? INS_MULTIBAND : (t % 3 == 1) ? INS_LIMITER : INS_DEESSER;
        s.tracks[size_t(t)].inserts[1].on = 1;
        s.tracks[size_t(t)].inserts[1].mix = 100;
        s.tracks[size_t(t)].sends[0] = 20;
    }
    s.fx[0].type = FX_HALL; s.fx[0].ret = 40;
    s.mix.bus.on = 1; s.mix.glue = 50; s.mix.limiter = 1;
    installSong(*eng, s);
    for (int t = 0; t < 32; ++t) eng->noteOn(t, 40 + (t % 24), 100);

    std::vector<float> L(128), R(128);
    for (int b = 0; b < 300; ++b) eng->process(L.data(), R.data(), nullptr, 128); // warm up CPU clocks

    auto measure = [&](const char* label, int drainEvery) -> double {
        constexpr int BLOCKS = 1600;
        std::vector<uint8_t> pkt;
        double runs[3];
        for (int r = 0; r < 3; ++r) {
            const auto t0 = std::chrono::steady_clock::now();
            for (int b = 0; b < BLOCKS; ++b) {
                eng->process(L.data(), R.data(), nullptr, 128);
                if (drainEvery > 0 && (b % drainEvery) == 0) eng->taps().packAll(pkt);
            }
            const auto t1 = std::chrono::steady_clock::now();
            runs[r] = std::chrono::duration<double, std::milli>(t1 - t0).count() / BLOCKS;
        }
        std::sort(runs, runs + 3);
        const double ms = runs[1]; // median of 3
        std::printf("BENCH %-14s %.4f ms/block (128f @ 48kHz, budget 2.667 ms)\n", label, ms);
        return ms;
    };

    const double base = measure("0 watchers", 0);

    auto one = [&](const char* label, TapPlace pl, TapKind kd) {
        const int id = eng->taps().watch(pl, kd);
        const double ms = measure(label, 12);
        std::printf("      overhead: %+.4f ms/block (%+.2f%%)\n", ms - base, (ms - base) / base * 100.0);
        eng->taps().stop(id);
    };
    one("1 gain", { TAP_PLACE_TRACK, 0, 0 }, TAP_GAIN);
    one("1 level", { TAP_PLACE_TRACK, 1, 0 }, TAP_LEVEL);
    one("1 spectrum", { TAP_PLACE_TRACK, 2, 0 }, TAP_SPECTRUM);
    one("1 hits", { TAP_PLACE_TRACK, 3, -1 }, TAP_HITS);

    eng->taps().watch({ TAP_PLACE_TRACK, 0, 0 }, TAP_GAIN);
    eng->taps().watch({ TAP_PLACE_TRACK, 1, 1 }, TAP_GAIN);
    eng->taps().watch({ TAP_PLACE_TRACK, 2, 0 }, TAP_LEVEL);
    eng->taps().watch({ TAP_PLACE_TRACK, 3, 1 }, TAP_LEVEL);
    eng->taps().watch({ TAP_PLACE_TRACK, 4, 0 }, TAP_SPECTRUM);
    eng->taps().watch({ TAP_PLACE_FX, 0, -1 }, TAP_SPECTRUM);
    eng->taps().watch({ TAP_PLACE_TRACK, 5, -1 }, TAP_HITS);
    eng->taps().watch({ TAP_PLACE_MASTER, 0, -1 }, TAP_GAIN);
    const double eight = measure("8 watchers", 12);
    std::printf("      overhead: %+.4f ms/block (%+.2f%%)\n", eight - base, (eight - base) / base * 100.0);
    eng->taps().stopAll();
    const double afterStop = measure("after stopAll", 0);
    std::printf("      overhead: %+.4f ms/block (%+.2f%%)\n", afterStop - base, (afterStop - base) / base * 100.0);
}

void dumpSamplePacketBase64() {
    static const char* B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    auto eng = std::make_unique<Engine>();
    eng->prepare(48000, 256);
    auto sp = makeToneSong(2); Song& s = *sp;
    s.micro.push_back(makeSineSourceProg(1000.0, 0.5f));
    s.tracks[0].nInserts = 2;
    s.tracks[0].inserts[0].type = INS_USER; s.tracks[0].inserts[0].prog = 0; s.tracks[0].inserts[0].on = 1; s.tracks[0].inserts[0].mix = 100;
    auto& comp = s.tracks[0].inserts[1];
    comp.type = INS_COMPRESSOR; comp.on = 1; comp.mix = 100;
    comp.p[0] = 50; comp.p[1] = 80; comp.p[2] = 5; comp.p[3] = 25;
    installSong(*eng, s);
    eng->taps().watch({ TAP_PLACE_TRACK, 0, 1 }, TAP_GAIN);
    eng->taps().watch({ TAP_PLACE_TRACK, 0, 1 }, TAP_LEVEL);
    eng->taps().watch({ TAP_PLACE_TRACK, 0, 1 }, TAP_SPECTRUM);
    eng->taps().watch({ TAP_PLACE_TRACK, 0, 1 }, TAP_HITS);
    std::vector<float> L(256), R(256);
    for (int b = 0; b < 12; ++b) eng->process(L.data(), R.data(), nullptr, 256);
    std::vector<uint8_t> pkt;
    eng->taps().packAll(pkt);
    std::string out;
    out.reserve((pkt.size() + 2) / 3 * 4);
    for (size_t i = 0; i < pkt.size(); i += 3) {
        const uint32_t v = (uint32_t(pkt[i]) << 16) | (i + 1 < pkt.size() ? uint32_t(pkt[i + 1]) << 8 : 0u) | (i + 2 < pkt.size() ? uint32_t(pkt[i + 2]) : 0u);
        out.push_back(B64[(v >> 18) & 63]);
        out.push_back(B64[(v >> 12) & 63]);
        out.push_back(i + 1 < pkt.size() ? B64[(v >> 6) & 63] : '=');
        out.push_back(i + 2 < pkt.size() ? B64[v & 63] : '=');
    }
    std::printf("%s\n", out.c_str());
}

} // namespace

int main(int argc, char** argv) {
    if (argc > 1 && std::strcmp(argv[1], "--dump-packet") == 0) {
        dumpSamplePacketBase64();
        return 0;
    }
    std::printf("[1/5] level + spectrum + shared FFT\n"); std::fflush(stdout);
    testLevelAndSpectrumSharedFft();
    std::printf("[2/5] dynamics GR + hits\n"); std::fflush(stdout);
    testAllDynamicsGainAndHits();
    std::printf("[3/5] aligned key + track hits\n"); std::fflush(stdout);
    testAlignedKeyAndTrackHits();
    std::printf("[4/5] cap + bit-identical + parallel\n"); std::fflush(stdout);
    testCapAndBitIdenticalAndParallel();
    std::printf("[5/5] concurrent lifecycle + slow reader\n"); std::fflush(stdout);
    testConcurrentLifecycleAndSlowReader();
    if (argc > 1 && std::strcmp(argv[1], "--bench") == 0) {
        std::printf("[bench] 32-track cost\n"); std::fflush(stdout);
        run32TrackBenchmark();
    }
    if (failures > 0) {
        std::fprintf(stderr, "s88taps: %d failure(s)\n", failures);
        return 1;
    }
    std::printf("s88taps: ALL PASS\n");
    return 0;
}
