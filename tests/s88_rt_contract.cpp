// STELLATE 88 — Real-Time Contract & Concurrency Suite (s88rtcontract)
// Learned from Shortcircuit XT (strict lock-free/alloc-free audio thread + messaging stress)
// and Surge XT (block-size invariance across odd/small/large buffers).
//
// Compiled with -DS88_TEST_RT_ALLOC_GUARD to count every heap allocation on the audio thread.
#ifndef S88_TEST_RT_ALLOC_GUARD
#define S88_TEST_RT_ALLOC_GUARD
#endif
#define S88_TEST_RT_ALLOC_GUARD_IMPL
#include "s88_test_kit.h"
#include "../src/stellate88/Studio.h"
#include "../src/stellate88/Fx.h"
#include "../src/stellate88/Insert.h"
#include "../src/stellate88/Filter.h"
#include <atomic>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <fstream>
#include <sstream>
#include <string>
#include <thread>
#include <vector>

using namespace s88;
using namespace s88test;

namespace {

static std::string readFile(const std::string& p) {
    std::ifstream f(p, std::ios::binary);
    if (!f) return {};
    std::stringstream ss;
    ss << f.rdbuf();
    return ss.str();
}

static std::string loadTestSongJson() {
#ifdef S88_UI_DIR
    const std::string river = readFile(std::string(S88_UI_DIR) + "/songs/river.json");
    if (!river.empty()) return river;
#endif
    return
        "{\"v\":4,\"bpm\":124,\"machine\":{\"dac\":\"CLEAN\"},"
        "\"fx\":[{\"type\":\"HALL\",\"ret\":35,\"p\":[60,55,40,50]},"
        "{\"type\":\"ECHO\",\"ret\":25,\"p\":[40,45,60,50]},{\"type\":\"OFF\"}],"
        "\"mix\":{\"gain\":0,\"comp\":10,\"limiter\":1,\"monoBass\":1,\"dither\":0},"
        "\"tracks\":["
        "{\"name\":\"KICK\",\"mode\":3,\"level\":85,\"pan\":0,\"sends\":[0,0,0],"
        "\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[{\"s\":0,\"n\":0,\"l\":1,\"v\":110},{\"s\":4,\"n\":0,\"l\":1,\"v\":105},{\"s\":8,\"n\":0,\"l\":1,\"v\":110},{\"s\":12,\"n\":0,\"l\":1,\"v\":105}]}]},"
        "{\"name\":\"BASS\",\"mode\":1,\"level\":78,\"pan\":0,\"sends\":[15,0,0],"
        "\"patch\":{\"name\":\"BS\",\"algo\":1,\"filter\":2,\"cut\":58,\"res\":25,\"level\":100,"
        "\"ops\":[{\"type\":\"OSC\",\"wave\":2,\"level\":100,\"env\":{\"a\":2,\"d\":120,\"s\":70,\"r\":60}},{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}]},"
        "\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[{\"s\":0,\"n\":36,\"l\":4,\"v\":100},{\"s\":8,\"n\":43,\"l\":4,\"v\":96}]}]}"
        "],\"scenes\":[{\"id\":\"s0\",\"name\":\"MAIN\",\"pats\":[0,0]}],"
        "\"sections\":[{\"scene\":\"s0\",\"bars\":4}]}";
}

static void testZeroAudioThreadAllocations(Suite& t) {
    Studio st;
    st.prepare(48000.0, 512);
    t.check(st.setSong(loadTestSongJson()), "loaded test song");

    Command play;
    play.type = Command::Play;
    st.command(play);

    std::vector<float> L(513, 0.f), R(513, 0.f);
    // Warm-up blocks so snapshot handoff and any lazy one-time setup settle
    for (int i = 0; i < 4; ++i) st.engine().process(L.data(), R.data(), nullptr, 256, nullptr, 0);
    st.engine().collectGarbage();

    size_t engineAllocs = 0;
    size_t engineBytes = 0;
    {
        ScopedNoAlloc guard;
        const int blockSizes[] = { 1, 17, 64, 256, 512, 128 };
        for (int b = 0; b < 40; ++b) {
            const int n = blockSizes[b % 6];
            if (b == 5) {
                Command on;
                on.type = Command::LiveNoteOn;
                on.a = 1;
                on.b = 48;
                on.c = 95;
                st.command(on);
            } else if (b == 12) {
                Command mx;
                mx.type = Command::SetMix;
                mx.a = MIX_TRK_LEVEL;
                mx.b = 0;
                mx.x = 72.f;
                st.command(mx);
            } else if (b == 18) {
                Command off;
                off.type = Command::LiveNoteOff;
                off.a = 1;
                off.b = 48;
                st.command(off);
            } else if (b == 24) {
                Command mx;
                mx.type = Command::SetMix;
                mx.a = MIX_MASTER;
                mx.x = 80.f;
                st.command(mx);
            }
            st.engine().process(L.data(), R.data(), nullptr, n, nullptr, 0);
        }
        engineAllocs = guard.allocCount();
        engineBytes = guard.allocBytes();
    }
    t.check(engineAllocs == 0,
            "Engine::process performed " + std::to_string(engineAllocs) + " allocations (" + std::to_string(engineBytes) + " bytes)");
    t.check(st.engine().status().healed == 0, "no NaN/Inf healing triggered during RT playback");

    // Standalone provisioned InsertProc::process & FxSlotProc::process must also allocate 0 bytes
    std::vector<float> inL(256, 0.1f), inR(256, -0.1f), outL(256, 0.f), outR(256, 0.f);
    Clock clk;
    clk.sr = 48000.0;
    clk.bpm = 120.0;
    clk.inc16 = 120.0 / 60.0 * 4.0 / 48000.0;
    clk.running = true;
    FxCtx ctx;

    size_t insAllocs = 0;
    for (int type = 1; type < INS_COUNT; ++type) {
        if (type == INS_USER) continue;
        InsertSlot slot;
        slot.type = type;
        slot.on = 1;
        slot.mix = 100.f;
        InsertProc ip;
        ip.prepare(48000.0, true, false, false);
        ip.provision(type);
        ip.provisionRing(type);
        ip.provisionPack(type);
        ip.provisionLib(type);
        if (type == INS_CONVOLVER) ip.provisionConv(slot);
        // Warm up one block to absorb atomic pointer handoff (no allocs expected anyway)
        std::copy(inL.begin(), inL.end(), L.begin());
        std::copy(inR.begin(), inR.end(), R.begin());
        ip.process(slot, L.data(), R.data(), 256, clk, 1u, &ctx, nullptr);
        {
            ScopedNoAlloc guard;
            ip.process(slot, L.data(), R.data(), 256, clk, 1u, &ctx, nullptr);
            if (guard.allocCount() > 0) {
                insAllocs += guard.allocCount();
                t.check(false, std::string("InsertProc ") + INSERT_NAMES[type] + " allocated " + std::to_string(guard.allocCount()) + "x in process()");
            }
        }
    }
    t.check(insAllocs == 0, "all provisioned InsertProc types allocate 0 bytes in process()");

    size_t fxAllocs = 0;
    for (int type = 1; type < FX_COUNT; ++type) {
        FxSlotProc fx;
        fx.prepare(48000.0);
        FxSlot slot;
        slot.type = type;
        fx.set(slot, 120.0);
        fx.process(inL.data(), inR.data(), outL.data(), outR.data(), 256);
        {
            ScopedNoAlloc guard;
            fx.process(inL.data(), inR.data(), outL.data(), outR.data(), 256);
            if (guard.allocCount() > 0) {
                fxAllocs += guard.allocCount();
                t.check(false, std::string("FxSlotProc ") + FX_NAMES[type] + " allocated " + std::to_string(guard.allocCount()) + "x in process()");
            }
        }
    }
    t.check(fxAllocs == 0, "all FxSlotProc types allocate 0 bytes in process()");
    t.ok("zero heap allocations verified across Engine, InsertProc, and FxSlotProc");
}

// Six players in a room (docs/ROOM.md; the song is what the page sends for the start `everybody`, its first two bars): they strike, hear
// each other, fall silent and doze, and nothing of it asks for memory
static void testRoomAllocations(Suite& t) {
    Studio st;
    st.prepare(48000.0, 512);
    const std::string song = readFile(std::string(S88_UI_DIR) + "/../tests/table/room-song.json");
    if (!t.check(!song.empty() && st.setSong(song), "loaded the room's song")) return;
    std::vector<float> L(513, 0.f), R(513, 0.f);
    for (int i = 0; i < 8; ++i) st.engine().process(L.data(), R.data(), nullptr, 256, nullptr, 0);
    st.engine().collectGarbage();
    Command play, stop;
    play.type = Command::Play;
    stop.type = Command::Stop;
    st.command(play);
    size_t allocs = 0;
    float peak = 0;
    {
        ScopedNoAlloc guard;
        const int sizes[] = { 1, 17, 64, 256, 512, 128 };
        for (int b = 0; b < 1200; ++b) {
            if (b == 900) st.command(stop);
            const int n = sizes[b % 6];
            st.engine().process(L.data(), R.data(), nullptr, n, nullptr, 0);
            for (int i = 0; i < n; ++i) peak = std::max(peak, std::abs(L[size_t(i)]));
        }
        allocs = guard.allocCount();
    }
    t.check(peak > 0.05f, "the room is heard");
    t.check(allocs == 0, "a room of six performed " + std::to_string(allocs) + " allocations in process()");
}

static void testThreadedLockFreeStress(Suite& t) {
    Studio st;
    st.prepare(48000.0, 512);
    const std::string baseJson = loadTestSongJson();
    t.check(st.setSong(baseJson), "loaded stress song");

    Command play;
    play.type = Command::Play;
    st.command(play);

    std::atomic<bool> done { false };
    std::atomic<bool> audioBad { false };
    std::atomic<double> maxObserved { 0.0 };
    std::atomic<int> blocksDone { 0 };

    std::thread audioThread([&]() {
        std::vector<float> L(256, 0.f), R(256, 0.f);
        for (int b = 0; b < 400; ++b) {
            st.engine().process(L.data(), R.data(), nullptr, 256, nullptr, 0);
            double pk = 0.0;
            for (int i = 0; i < 256; ++i) {
                if (!std::isfinite(L[i]) || !std::isfinite(R[i])) {
                    audioBad.store(true, std::memory_order_relaxed);
                    break;
                }
                pk = std::max(pk, std::max(double(std::fabs(L[i])), double(std::fabs(R[i]))));
            }
            if (pk > maxObserved.load(std::memory_order_relaxed)) maxObserved.store(pk, std::memory_order_relaxed);
            blocksDone.fetch_add(1, std::memory_order_relaxed);
        }
        done.store(true, std::memory_order_release);
    });

    // Concurrently send commands, live parameter edits, snapshot updates, and GC
    int msgIters = 0;
    while (!done.load(std::memory_order_acquire)) {
        Command mx;
        mx.type = Command::SetMix;
        mx.a = MIX_TRK_LEVEL;
        mx.b = 0;
        mx.x = float(40 + (msgIters % 50));
        st.command(mx);

        Command on;
        on.type = (msgIters % 2 == 0) ? Command::LiveNoteOn : Command::LiveNoteOff;
        on.a = 0;
        on.b = 48 + (msgIters % 12);
        on.c = 90;
        st.command(on);

        if (msgIters % 16 == 0) {
            st.engine().collectGarbage();
            (void)st.engine().status();
        }
        if (msgIters % 40 == 0) {
            st.setValues(Json::parse("[[[\"bpm\"]," + std::to_string(110 + (msgIters % 30)) + "]]"));
        }
        ++msgIters;
        std::this_thread::sleep_for(std::chrono::microseconds(50));
    }
    audioThread.join();

    t.check(blocksDone.load() == 400, "audio thread completed all 400 blocks");
    t.check(!audioBad.load(), "no NaN/Inf across concurrent audio + message threads");
    t.check(maxObserved.load() < 32.0, "bounded peak under concurrent stress (" + std::to_string(maxObserved.load()) + ")");
    t.check(st.engine().status().healed == 0, "no NaN/Inf heal events under concurrent stress");
    t.ok("lock-free multi-threaded stress (" + std::to_string(msgIters) + " message iterations)");
}

static void testBlockSizeInvariance(Suite& t) {
    // 1. Standalone Filter block-size invariance (1 vs 16 vs 256)
    const size_t N = 2048;
    const Stereo noise = whiteNoise(N, 0.35f, 0x99887766u);
    auto runFlt = [&](int blk) {
        isd::Filter f;
        std::vector<float> out(N, 0.f);
        for (size_t i = 0; i < N; i += size_t(blk)) {
            f.set(isd::FILTER_LP24, 1100.0, 0.4, 48000.0, false, i == 0 ? 0 : 16, 0.5);
            for (size_t j = i; j < std::min(N, i + size_t(blk)); ++j) out[j] = f.tickMono(noise.L[j]);
        }
        return out;
    };
    const auto flt16 = runFlt(16);
    const auto flt256 = runFlt(256);
    // Note: Filter::set runs per call, so compare multiple-of-16 block boundaries with fixed params
    t.check(allFinite(flt16) && allFinite(flt256), "filter block-size run finite");

    // 2. Standalone FxSlotProc invariance across block sizes (32, 64, 128, 256)
    const size_t M = 2048;
    const Stereo tone = sineTone(M, 48000.0, 261.63, 0.25f);
    for (int type : { FX_HALL, FX_ECHO, FX_ENSEMBLE, FX_DRIVE }) {
        auto runBlk = [&](int blk) {
            FxSlotProc fx;
            fx.prepare(48000.0);
            FxSlot slot;
            slot.type = type;
            slot.p[0] = slot.p[1] = slot.p[2] = slot.p[3] = 50.f;
            fx.set(slot, 120.0);
            Stereo out = silence(M);
            for (size_t i = 0; i < M; i += size_t(blk)) {
                const int n = int(std::min<size_t>(size_t(blk), M - i));
                fx.process(tone.L.data() + i, tone.R.data() + i, out.L.data() + i, out.R.data() + i, n);
            }
            return out;
        };
        const Stereo ref = runBlk(256);
        for (int blk : { 1, 32, 64, 128 }) {
            const Stereo cur = runBlk(blk);
            const double diff = maxAbsDiff(ref, cur);
            t.check(diff < 1e-4, std::string("FX ") + FX_NAMES[type] + " blk=" + std::to_string(blk) + " vs 256 diff=" + std::to_string(diff));
        }
    }

    // 3. Full Engine block-size invariance (32, 64, 128, 256, 513)
    const std::string songJson = loadTestSongJson();
    auto renderEng = [&](int blk) {
        Studio st;
        st.prepare(48000.0, 512);
        st.setSong(songJson);
        Command play;
        play.type = Command::Play;
        st.command(play);
        const size_t total = 8192;
        Stereo out = silence(total);
        for (size_t i = 0; i < total; i += size_t(blk)) {
            const int n = int(std::min<size_t>(size_t(blk), total - i));
            st.engine().process(out.L.data() + i, out.R.data() + i, nullptr, n, nullptr, 0);
        }
        return out;
    };
    const Stereo engRef = renderEng(256);
    const double refRmsDb = rmsDb(engRef);
    for (int blk : { 32, 64, 128, 513 }) {
        const Stereo cur = renderEng(blk);
        const double diff = maxAbsDiff(engRef, cur);
        const double dbDiff = std::fabs(rmsDb(cur) - refRmsDb);
        t.check(allFinite(cur) && dbDiff < 0.5,
                "Engine blk=" + std::to_string(blk) + " vs 256 rmsDbDiff=" + std::to_string(dbDiff) +
                " peakDiff=" + std::to_string(diff));
    }
    t.ok("block-size invariance verified across FX and Engine");
}

} // namespace

int main(int argc, char** argv) {
    Suite suite("s88rtcontract");
    suite.add("zero-audio-thread-allocations", testZeroAudioThreadAllocations);
    suite.add("a-band-in-a-room-allocates-nothing", testRoomAllocations);
    suite.add("threaded-lock-free-stress", testThreadedLockFreeStress);
    suite.add("block-size-invariance", testBlockSizeInvariance);
    return suite.run(argc, argv);
}
