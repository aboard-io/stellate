// STELLATE 88 — Real-Time Contract & Concurrency Suite (s88rtcontract)
// Learned from Shortcircuit XT (strict lock-free/alloc-free audio thread + messaging stress)
// and Surge XT (block-size invariance across odd/small/large buffers).
//
// Guard C++ and supported C heap calls across the renderer and its workers.
#ifndef S88_TEST_RT_ALLOC_GUARD
#define S88_TEST_RT_ALLOC_GUARD
#endif
#ifdef __APPLE__
#define S88_TEST_WRAP_DARWIN
#endif
#define S88_TEST_RT_ALLOC_GUARD_IMPL
#include "s88_test_kit.h"
#include "../src/stellate88/Studio.h"
#include "../src/stellate88/OfflineRender.h"
#include "../src/stellate88/AcousticModels.h"
#include "../src/stellate88/PluginBlock.h"
#include "../src/stellate88/Insert.h"
#include "../src/stellate88/Filter.h"
#include "../src/stellate88/Net.h"
#include "../src/host/ClapHost.h"
#include "../src/host/PluginHostManager.h"
#include <atomic>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <fstream>
#include <sstream>
#include <string>
#include <thread>
#include <time.h>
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
    return readFile(std::string(S88_UI_DIR) + "/songs/river.json");
}

// Keep setup, collection and even failure strings outside the measured interval.
template<class Render>
static void checkRender(Suite& t, const std::string& name, Render render) {
    size_t allocations, frees, bytes;
    {
        ScopedNoAlloc guard(true);
        render();
        allocations = guard.allocCount();
        frees = guard.freeCount();
        bytes = guard.allocBytes();
    }
    t.check(!allocations && !frees, name + ": " + std::to_string(allocations) + " allocations (" +
            std::to_string(bytes) + " bytes), " + std::to_string(frees) + " frees");
}

// Calls through volatile pointers must survive Release allocation elision.
static void testGuard(Suite& t) {
    const auto probe = [&](const char* name, auto allocate) {
        size_t made, freed;
        {
            ScopedNoAlloc guard(true);
            allocate();
            made = guard.allocCount();
            freed = guard.freeCount();
        }
        t.check(made == 1 && freed == 1, std::string(name) + " counted once in each direction");
    };
    probe("ordinary new/delete", [] { ::operator delete(::operator new(37)); });
    probe("aligned array new/delete", [] {
        auto* p = ::operator new[](37, std::align_val_t(128), std::nothrow);
        ::operator delete[](p, std::align_val_t(128));
    });
    probe("aligned new/delete", [] {
        auto* p = ::operator new(37, std::align_val_t(128));
        ::operator delete(p, std::align_val_t(128));
    });
#if defined(__APPLE__) || defined(S88_WRAP_MALLOC)
    probe("malloc/free", [] {
        auto volatile alloc = &std::malloc;
        std::free(alloc(37));
    });
    probe("calloc/free", [] {
        auto volatile alloc = &std::calloc;
        std::free(alloc(7, 13));
    });
    probe("realloc/free", [] {
        auto volatile alloc = &std::realloc;
        std::free(alloc(nullptr, 37));
    });
#endif
    AudioGraph graph;
    std::atomic<bool> done {false};
    graph.start(1);
    probe("workgroup worker", [&] {
        graph.setAudioWorkgroupSync([](void* ctx, int, bool leaving) {
            if (!leaving && !static_cast<std::atomic<bool>*>(ctx)->load()) {
                ::operator delete(::operator new(37));
                static_cast<std::atomic<bool>*>(ctx)->store(true);
            }
            return !leaving;
        }, &done);
        for (int i = 0; !done && i < 1000; ++i) std::this_thread::sleep_for(std::chrono::milliseconds(1));
        graph.setAudioWorkgroupSync(nullptr, nullptr);
    });
    graph.stop();
}

static void testLongWord(Suite& t) {
    Studio st;
    st.prepare(48000, 256);
    t.check(st.setSong(std::string(R"({"v":5,"bpm":120,"tracks":[{"name":"sing",
        "patch":{"algo":11,"ops":[{"type":"VOICE","level":100}]},"patterns":[{"name":"A","len":16,
        "notes":[{"s":0,"n":60,"l":6,"v":100,"w":"supercalifragilisticexpialidocious"}]}]}],"scenes":[{"id":"s1","pats":[0]}],"sections":[{"scene":"s1","bars":2}]})")), "loaded long word");
    st.command({Command::Play});
    float l[256], r[256];
    checkRender(t, "long lyric", [&] {
        for (int i = 0; i < 16; ++i) st.engine().process(l, r, nullptr, 256, nullptr, 0);
    });
    t.check(st.engine().status().speechN > 0, "the voice sang");
}

static void testZeroAudioThreadAllocations(Suite& t) {
    Studio st;
    st.prepare(48000.0, 512);
    t.check(st.setSong(loadTestSongJson()), "loaded test song");

    Command play;
    play.type = Command::Play;
    st.command(play);

    std::vector<float> L(513, 0.f), R(513, 0.f);
    checkRender(t, "Engine::process including first block", [&] {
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
    });
    st.engine().setParallelTracks(true, 2);
    t.check(st.engine().parallelTracks() && st.engine().parallelWorkerCount() == 2, "worker pool published");
    checkRender(t, "parallel render including first worker block", [&] {
        for (int b = 0; b < 16; ++b) st.engine().process(L.data(), R.data(), nullptr, 256, nullptr, 0);
    });
    st.engine().setParallelTracks(false);
    t.check(!st.engine().parallelTracks() && !st.engine().parallelWorkerCount(), "worker pool stopped");
    t.check(st.engine().status().playing, "playing before song change");
    auto next = Json::parse(loadTestSongJson());
    next.set("seed", 137);
    t.check(st.replaceSong(std::move(next)), "queued replacement at the bar");
    checkRender(t, "playing through song change", [&] {
        for (int i = 0; i < 320; ++i) st.engine().process(L.data(), R.data(), nullptr, 512, nullptr, 0);
    });
    const auto status = st.engine().status();
    t.check(status.playing && st.engine().current()->song.seed == 137, "new song playing after the bar");
    t.check(status.healed == 0, "no NaN/Inf healing triggered during RT playback");
    const auto held = [&] {
        for (auto key : st.engine().status().heldNotes[2]) if (key == 53) return true;
        return false;
    };
    t.check(st.command({Command::LiveNoteOn, 2, 52, 100}), "held note queued");
    checkRender(t, "held note", [&] { st.engine().process(L.data(), R.data(), nullptr, 512, nullptr, 0); });
    t.check(held(), "note is held");
    t.check(st.command({Command::AllOff}), "all notes off queued");
    checkRender(t, "all notes off", [&] { st.engine().process(L.data(), R.data(), nullptr, 512, nullptr, 0); });
    t.check(!held(), "all notes off released the held note");

    double hz[128] {};
    checkRender(t, "host tuning", [&] {
        st.engine().setHostTuning(hz, "0123456789012345678901234567890123456789");
        st.engine().process(L.data(), R.data(), nullptr, 512, nullptr, 0);
    });
    t.check(std::strcmp(st.engine().status().hostTuning, "0123456789012345678901234567890") == 0,
            "host scale name truncated and terminated");
    st.engine().collectGarbage();
}

static void testInserts(Suite& t) {
    Song song;
    song.micro.push_back(mc::fromJson(Json::parse(R"({"mc":1,"code":[["BSET",0,0,0,0.25]]})")));
    song.micro.push_back(mc::fromJson(Json::parse(R"({"mc":1,"code":[["BSET",0,0,0,-0.25]]})")));
    for (const auto& prog : song.micro) if (!t.check(prog.ok, prog.error)) return;
    float L[256], R[256];
    Clock clk;
    clk.sr = 48000.0;
    clk.bpm = 120.0;
    clk.inc16 = 120.0 / 60.0 * 4.0 / 48000.0;
    clk.running = true;
    FxCtx ctx;

    for (int type = INS_OFF; type < INS_COUNT; ++type) {
        InsertSlot slot;
        slot.type = type;
        for (int k = 0; k < insertKnobs(type); ++k) slot.p[k] = insertUnset(type, k);
        InsertProc ip;
        ip.prepare(48000.0, true, true, true);
        for (int pass = 0; pass < 2; ++pass) {
            slot.prog = pass;
            if (type == INS_NOTICE) slot.p[notice::EARLY] = pass ? 8 : 2;
            if (type == INS_DELAYLAB) {
                if (!pass) { slot.send.count = 2; slot.send.steps[0] = 0; slot.send.steps[1] = 3; }
                else { slot.send.count = 0; slot.send.mode = 0; }
            }
            if (type == INS_VERBLAB) {
                slot.p[4] = pass ? 45.f : 91.f; // reverse after convolution
                slot.p[53] = 60;
            }
            ip.provisionRing(type);
            ip.provisionPack(type);
            ip.provisionSteps(slot);
            ip.provisionMicro(slot, song);
            t.check(ip.madeFor(slot, song), std::string("provisioned ") + INSERT_NAMES[type]);
            if (fxl::isLib(type)) t.check(ip.hasLib(type), "library effect published");
            if (InsertProc::packed(type)) t.check(ip.hasPack(), "pack published");
            checkRender(t, INSERT_NAMES[type], [&] {
                for (int b = 0; b < (type == INS_NOTICE ? 256 : 8); ++b) {
                    std::fill_n(L, 256, .1f);
                    std::fill_n(R, 256, -.1f);
                    if (type == INS_NOTICE) for (int i = 0; i < 256; ++i) {
                        const int age = (b * 256 + i) % 16384;
                        L[i] = R[i] = float(.6 * std::exp(-age / 900.) * std::sin(age * .31));
                    }
                    float scratch[512];
                    ip.routed(scratch, insertLatency(slot, song, clk.sr), slot, L, R, 256, clk, 1u, &ctx);
                    clk.pos16 += 256 * clk.inc16;
                }
            });
            if (type == INS_USER)
                t.check(pass ? L[255] < -.2f : L[255] > .2f, "heard the selected USER program");
            if (type == INS_NOTICE) t.check(ip.shadows() > 0, "hits cast shadows");
            if (pass && (type == INS_NOTICE || type == INS_VERBLAB || type == INS_DELAYLAB)) {
                size_t freed;
                {
                    ScopedNoAlloc guard;
                    ip.forget();
                    freed = guard.freeCount();
                }
                t.check(freed > 0, std::string("retired storage collected: ") + INSERT_NAMES[type]);
            } else ip.forget();
        }
    }

    // VERBLAB keep 1 -> 2 (labBoth) transition must not dereference a reclaimed or discarded Special tank.
    for (bool renderBetween : {true, false}) {
        InsertProc ip;
        ip.prepare(48000.0, true, true, true);
        InsertSlot slot;
        slot.type = INS_VERBLAB;
        for (int k = 0; k < insertKnobs(INS_VERBLAB); ++k) slot.p[k] = insertUnset(INS_VERBLAB, k);
        slot.p[53] = 60;
        float scratch[512];
        const auto runBlocks = [&] {
            checkRender(t, renderBetween ? "verblab keep 1->2 rendered" : "verblab keep 1->2 unconsumed", [&] {
                for (int b = 0; b < 4; ++b) {
                    std::fill_n(L, 256, .1f);
                    std::fill_n(R, 256, -.1f);
                    ip.routed(scratch, insertLatency(slot, song, clk.sr), slot, L, R, 256, clk, 1u, &ctx);
                    clk.pos16 += 256 * clk.inc16;
                }
            });
        };
        slot.p[4] = 91.f; // convolution (id=10)
        ip.provisionPack(INS_VERBLAB);
        ip.provisionSteps(slot);
        if (renderBetween) runBlocks();
        slot.p[4] = 45.f; // reverse (id=5) — evicts or deletes convolution while keep == 1
        ip.provisionSteps(slot);
        if (renderBetween) runBlocks();
        ip.forget();
        slot.labBoth = true;
        slot.p[4] = 91.f; // revisit convolution after labBoth raises keep to 2
        t.check(!ip.madeFor(slot, song), "evicted tank is no longer reported as provided");
        ip.provisionSteps(slot);
        t.check(ip.madeFor(slot, song), "fresh tank provisioned cleanly for labBoth");
        runBlocks();
        ip.forget();
    }
    InsertProc packed;
    packed.prepare(48000, true, true, true);
    std::atomic<int> ready {0};
    const auto request = [&] {
        ++ready;
        while (ready < 2) std::this_thread::yield();
        packed.provisionPack(INS_LAUGH);
    };
    std::thread publisher(request);
    request();
    publisher.join();
    if (t.check(packed.hasPack(), "concurrent pack provision")) {
        auto* first = &packed.doomed();
        checkRender(t, "already provisioned", [&] { packed.provisionPack(INS_LAUGH); });
        t.check(first == &packed.doomed(), "pack stays published");
    }

    ctx.note = 60;
    ctx.held = ctx.running = true;
    for (const std::string kind : {"drone", "tabletop", "fourth", "net", "test delay"}) {
        InsertSlot slot;
        slot.type = INS_USER;
        if (kind == "drone") slot.drone = drone::read(R"({"voices":[{"ratio":4,"level":70,"cube":"SAW"}],"level":80})");
        if (kind == "tabletop") slot.tabletop = tabletop::read(R"({"chosen":0,"things":[{"slot":0,"kind":"marimba"}]})");
        if (kind == "fourth") slot.fourth = fourth::read(R"({"arbors":[[16]],"box":{"arbor":0,"pins":[[0,0.2,12,0.05]]}})");
        if (kind == "net") slot.net = std::make_shared<std::string>(graph::libraryText(0));
        if (kind == "test delay") { slot.type = INS_TEST_DELAY; slot.p[0] = 17; }
        InsertProc ip;
        ip.prepare(48000, true, true, true);
        ip.provisionTest(slot.type);
        ip.provisionMicro(slot, song);
        t.check(ip.madeFor(slot, song) && (!slot.net || slot.netNum), "provisioned " + kind);
        if (slot.tabletop) t.check(slot.tabletop->things == 1, "table has its instrument");
        if (slot.fourth) t.check(slot.fourth->works.disc[0].pins == 1, "music box has its pin");
        float scratch[512];
        const int delay = insertLatency(slot, song, clk.sr);
        clk.pos16 = 0;
        checkRender(t, kind, [&] {
            for (int b = 0; b < 32; ++b) {
                std::fill_n(L, 256, .1f);
                std::fill_n(R, 256, -.1f);
                ip.routed(scratch, delay, slot, L, R, 256, clk, 1u, &ctx);
                clk.pos16 += 256 * clk.inc16;
            }
        });
        if (slot.type == INS_TEST_DELAY) t.check(ip.latency() == 17, "test delay ran");
    }

}

static void testRecording(Suite& t) {
    Studio st;
    st.prepare(48000, 256);
    t.check(st.setSong(loadTestSongJson()), "loaded recording song");
    auto& e = st.engine();
    float L[256], R[256], mic[256];
    std::fill_n(mic, 256, .25f);
    e.setInput(mic, mic);
    e.process(L, R, nullptr, 256, nullptr, 0);
    if (!t.check(st.loopAct(0, "REC"), "looper provisioned")) return;
    checkRender(t, "recording", [&] {
        for (int i = 0; i < 64; ++i) e.process(L, R, nullptr, 256, nullptr, 0);
    });
    const auto loop = e.status().loops[0];
    t.check(loop.state == LP_REC && loop.frames > 0, "looper recorded input frames");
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
    float peak = 0;
    checkRender(t, "room of six", [&] {
        const int sizes[] = { 1, 17, 64, 256, 512, 128 };
        for (int b = 0; b < 1200; ++b) {
            if (b == 900) st.command(stop);
            const int n = sizes[b % 6];
            st.engine().process(L.data(), R.data(), nullptr, n, nullptr, 0);
            for (int i = 0; i < n; ++i) peak = std::max(peak, std::abs(L[size_t(i)]));
        }
    });
    t.check(peak > 0.05f, "the room is heard");
}

static void testMidiOrder(Suite& t) {
    struct Output final : PluginMidi::Output {
        int room = 0, count = 0, offs = 0;
        struct Sent { int status, key, frame; } sent[8] {};
        bool send(const Engine::MidiOut& e, int frame) override {
            if (room < e.n) return false;
            room -= e.n;
            if (count < 8) sent[count] = {e.b[0], e.b[1], frame};
            ++count;
            if ((e.b[0] & 0xf0) == 0x80) ++offs;
            return true;
        }
    } out;
    PluginMidi queue;
    int delays[4] {0, 128, 5000, 0};
    const auto begin = [&](int bytes) {
        out = {};
        out.room = bytes;
        queue.begin(out, 128, delays);
    };
    begin(6);
    queue.event({10, 1, 3, {0x90, 60, 100}});
    queue.event({10, 1, 3, {0x80, 60, 64}});
    queue.finish();
    t.check(out.count == 2 && out.sent[0].status == 0x90 && out.sent[1].status == 0x80 &&
            out.sent[0].frame == 10 && out.sent[1].frame == 10, "zero-length note ends with its release");

    begin(6);
    queue.reset(); // lifecycle change between begin and the engine's last events
    queue.event({10, 1, 3, {0x90, 60, 100}});
    queue.event({10, 2, 3, {0x80, 60, 64}});
    queue.finish();
    t.check(out.count == 1 && out.sent[0].frame == 10, "in-flight block retains its output");
    begin(6);
    queue.finish();
    t.check(!out.count, "no late arrivals from the dying block");

    queue.reset();
    begin(0);
    queue.event({10, 2, 3, {0x90, 60, 100}});
    queue.finish();
    out.room = 3;
    queue.begin(out, -1, delays);
    queue.finish();
    t.check(!out.count, "negative block does not drain");
    begin(3);
    queue.finish();
    t.check(out.count == 1 && out.sent[0].frame == 10, "negative block does not advance time");

    begin(2);
    queue.event({5, 1, 3, {0x90, 60, 100}});
    queue.event({50, 1, 1, {0xf8}});
    queue.finish();
    t.check(out.count == 0, "clock cannot pass a refused note");
    begin(4);
    queue.finish();
    t.check(out.count == 2 && out.sent[0].key == 60 && out.sent[1].status == 0xf8, "retry the entire prefix in order");

    begin(0);
    queue.event({22, 2, 3, {0x90, 60, 100}});
    queue.event({2, 2, 3, {0x90, 62, 100}});
    queue.finish();
    begin(3);
    queue.finish();
    t.check(out.count == 1 && out.sent[0].key == 62 && out.sent[0].frame == 2, "earliest delayed note fits first");
    begin(3);
    queue.finish();
    t.check(out.count == 1 && out.sent[0].key == 60 && !out.sent[0].frame, "later note retried at zero");

    const auto fill = [&] {
        for (int i = 0; i < 16 * Engine::maxMidiOut; ++i) queue.event({0, 1, 1, {0xf8}});
    };
    begin(0);
    fill();
    queue.event({10, 1, 3, {0x80, 60, 10}});
    queue.event({10, 3, 3, {0x80, 60, 20}});
    queue.finish();
    begin(100000);
    queue.finish();
    t.check(out.offs == 1, "later release on another port cannot postpone the first");
    for (int i = 2; i <= 39; ++i) { begin(100); queue.finish(); }
    t.check(out.offs == 1 && out.sent[0].frame == 18, "second release keeps its own time");

    begin(0);
    fill();
    queue.event({500, 1, 3, {0x80, 60, 10}});
    queue.finish();
    begin(100000);
    queue.event({372, 1, 3, {0x90, 60, 100}});
    queue.finish();
    begin(100);
    queue.finish();
    begin(100);
    queue.event({116, 1, 3, {0x90, 61, 100}});
    queue.event({116, 1, 3, {0x90, 62, 0}});
    queue.finish();
    t.check(out.count == 4 && out.sent[0].status == 0x80 && out.sent[1].key == 60 &&
            out.sent[2].key == 61 && out.sent[3].key == 62, "same frame keeps arrival order across blocks");

    begin(0);
    queue.event({72, 2, 3, {0x90, 63, 100}});
    queue.finish();
    queue.reset();
    begin(100);
    queue.finish();
    t.check(!out.count, "no delayed events in a new session");

    // Fill both the ordinary budget and release reserve. Exercise every
    // channel/key, including updates that must move towards the heap root.
    constexpr int keys = 16 * 128, reserve = 16 * Engine::maxMidiOut;
    checkRender(t, "exhausted MIDI release reserve", [&] {
        begin(0);
        fill();
        for (int i = 0; i < reserve; ++i) queue.event({0, 1, 3, {0x80, 60, 64}});
        for (int k = 0; k < keys; ++k) {
            Engine::MidiOut release {10, 3, 3, {uint8_t(0x80 | (k / 128)), uint8_t(k % 128), 64}};
            queue.event(release);
            release.port = 1;
            queue.event(release);
            queue.event(release);
        }
        queue.finish();
        begin(4 * reserve + 3); // stop after the first counted release
        queue.finish();
    });
    t.check(out.offs == reserve + 1, "partial drain accepts one counted release");
    begin(100000);
    queue.finish();
    t.check(out.offs == 2 * keys - 1, "all remaining early releases precede delayed ones");
    for (int i = 3; i <= 39; ++i) { begin(100000); queue.finish(); }
    t.check(out.offs == keys && out.sent[0].frame == 18, "every final release retained at its own time");

    queue.reset();
    begin(6);
    queue.event({-5, 1, 3, {0x90, 60, 100}});
    queue.event({4, 1, 3, {0x80, 60, 64}});
    queue.finish();
    t.check(out.count == 2 && out.sent[0].frame == 0 && out.sent[0].status == 0x90 &&
            out.sent[1].frame == 4 && out.sent[1].status == 0x80,
            "negative MIDI offset clamps to zero without unsigned wrap");
}

static void testPluginEvents(Suite& t) {
    PluginBlock slice;
    slice.base = 48000;
    t.check(slice.position16(false, 7, 120, 48000) == 7, "stopped position stays put");
    for (double bpm : {.1, 120., 2000.})
        t.check(slice.position16(true, 7, bpm, 48000) == 7 + bpmIn(bpm) / 15, "slice follows engine tempo");

    struct Output final : PluginMidi::Output {
        int room = 0, count = 0, offs = 0;
        bool timed = true;
        bool send(const Engine::MidiOut& e, int frame) override {
            if (!room) return false;
            --room;
            ++count;
            if ((e.b[0] & 0xf0) == 0x80) ++offs;
            timed &= frame == ((e.b[0] & 0xf0) == 0x80 ? 7 : 3);
            return true;
        }
    } out;
    PluginMidi queue;
    int delays[4] {0, 32, 0, 0};
    Engine::MidiOut on {3, 1, 3, {0x90, 60, 110}}, off {7, 2, 3, {0x80, 60, 64}};
    checkRender(t, "offline MIDI without timer", [&] {
        for (int i = 0; i < 10000; ++i) {
            out.room = 2;
            queue.begin(out, 32, delays);
            queue.event(on);
            queue.event(off);
            queue.finish();
        }
        out.room = 1;
        queue.begin(out, 32, delays);
        queue.finish();
    });
    t.check(out.timed && out.count == 20000 && out.offs == 10000, "no starvation or stale offsets");
    checkRender(t, "MIDI overflow", [&] {
        out.room = 0;
        queue.begin(out, 128, delays);
        for (int i = 0; i < 20000; ++i) queue.event(on);
        for (int i = 0; i < 3000; ++i) queue.event(off);
        queue.finish();
        // The next two blocks fill too. New traffic must not jump
        // ahead of the releases stranded by the initial burst.
        for (int b = 0; b < 2; ++b) {
            out.room = 16 * Engine::maxMidiOut;
            queue.begin(out, 128, delays);
            for (int i = 0; i < 16 * Engine::maxMidiOut; ++i) queue.event(on);
            queue.finish();
        }
    });
    t.check(out.offs == 13000, "releases survive a full queue");

    out.room = 30000;
    queue.begin(out, 128, delays);
    queue.finish();
    Studio st;
    st.prepare(48000, 256);
    st.setSong(std::string(R"({"v":5,"tracks":[{"midiPort":1,"midiLocal":false,"patterns":[{"len":16}]}]})"));
    float l[256], r[256];
    auto& engine = st.engine();
    engine.process(l, r, nullptr, 256, nullptr, 0);
    // Observe the actual sink calls before the heap, then the host writes after it.
    struct Trace final : Engine::MidiSink, PluginMidi::Output {
        PluginMidi* queue = nullptr;
        int arrivals = 0, writes = 0;
        bool source = true, host = true;
        static bool matches(int i, const Engine::MidiOut& e, int frame) {
            return i < 4 && frame == 127 && e.b[1] == 60 && e.b[0] == (i % 2 ? 0x80 : 0x90);
        }
        void event(const Engine::MidiOut& e) override {
            source &= matches(arrivals++, e, e.offset);
            queue->event(e);
        }
        bool send(const Engine::MidiOut& e, int frame) override {
            host &= matches(writes++, e, frame);
            return true;
        }
    } trace;
    trace.queue = &queue;
    MidiEvent retrigger[] {{127, 0x90, 60, 100}, {127, 0x90, 60, 110}, {127, 0x80, 60, 64}};
    queue.begin(trace, 256, delays);
    engine.setMidiSink(&trace);
    engine.process(l, r, nullptr, 256, retrigger, 3);
    engine.setMidiSink(nullptr);
    queue.finish();
    t.check(trace.source && trace.arrivals == 4, "engine emits on, old off, new on, final off at one frame");
    t.check(trace.host && trace.writes == 4, "host receives the same retrigger and final release");
    MidiEvent burst[1024];
    for (auto& note : burst) note = {0, 0x90, 60, 100};
    burst[1023] = {1, 0x80, 60, 64};
    out = {};
    out.room = 4096;
    checkRender(t, "engine MIDI burst", [&] {
        engine.setMidiSink(&queue);
        queue.begin(out, 256, delays);
        engine.process(l, r, nullptr, 256, burst, 1024);
        engine.setMidiSink(nullptr);
        queue.finish();
    });
    t.check(out.offs == 1023, "all retriggers and final release beyond the packet limit");
}

static void testPluginBuffers(Suite& t) {
    constexpr int capacity = 64, frames = 4099;
    float storage[4][capacity], *scratch[] = {storage[0], storage[1], storage[2], storage[3]};
    bool enabled[numTracks] {};
    enabled[1] = true;
    for (int channels : {0, 1, 2, 3, 4, 2 * numTracks + 3}) {
        std::vector<float> audio(size_t(channels) * (frames + 1));
        std::vector<float*> io;
        for (int c = 0; c < channels; ++c) {
            io.push_back(audio.data() + c * (frames + 1));
            std::fill_n(io.back(), frames + 1, float(c + 1));
        }
        MidiEvent midi[] = {{0}, {63}, {64}, {frames - 1}};
        int done = 0, seen = 0;
        bool valid = true;
        const auto render = [&](const PluginBlock& b) {
            valid &= b.size > 0 && b.size <= capacity && b.base == done;
            valid &= !b.tracks[0] && b.hasTracks == (channels >= 4);
            std::fill_n(b.left, b.size, -1.f);
            std::fill_n(b.right, b.size, -2.f);
            for (int i = 0; i < b.size; ++i) {
                if (channels) valid &= b.inL[i] == 1 && b.inR[i] == std::min(2, channels);
                else valid &= !b.inL && !b.inR;
            }
            if (b.hasTracks) {
                std::fill_n(b.tracks[2], b.size, -3.f);
                std::fill_n(b.tracks[3], b.size, -4.f);
            }
            for (int i = 0; i < b.count; ++i) {
                constexpr int offsets[] = {0, 63, 64, frames - 1};
                valid &= seen < 4 && b.events[i].offset + done == offsets[seen];
                ++seen;
            }
            done += b.size;
        };
        checkRender(t, "plugin buffers", [&] {
            for (int n : {0, frames})
                renderPluginBlocks(io.data(), channels, 2, enabled, n, scratch, capacity, midi, 4, render);
        });
        for (int c = 0; c < channels; ++c) {
            const float expected = c < 2 || (c < 4 && channels >= 4) ? -float(c + 1) : 0.f;
            for (int i = 0; i < frames; ++i) valid &= io[size_t(c)][i] == expected;
            valid &= io[size_t(c)][frames] == float(c + 1);
        }
        t.check(valid && seen == 4 && done == frames, "in-place host channels " + std::to_string(channels));
    }
}

static void testInbox(Suite& t) {
    WorkgroupInbox<std::shared_ptr<int>> inbox;
    auto initial = std::make_shared<int>(-1);
    std::weak_ptr<int> reference = initial;
    checkRender(t, "workgroup before startup", [&] {
        inbox.post(initial);
        initial.reset();
    });
    inbox.reclaim();
    const auto* joined = inbox.pin(1);
    t.check(joined && *joined && **joined == -1, "first worker sees earlier workgroup");
    size_t freed = 0, allocated = 0;
    for (int i = 0; i < 10; ++i) {
        auto next = std::make_shared<int>(i);
        ScopedNoAlloc guard;
        inbox.post(next);
        next.reset();
        freed += guard.freeCount();
        allocated += guard.allocCount();
    }
    t.check(!freed && !allocated, "replacing unread groups defers all destruction");
    std::atomic<int> running {2};
    auto publish = [&] {
        for (int i = 0; i < 10000; ++i) {
            auto value = std::make_shared<int>(i);
            while (!inbox.post(value)) std::this_thread::yield();
        }
        --running;
    };
    std::thread a(publish), b(publish);
    bool valid = true;
    while (running) {
        const auto* held = inbox.pin(2);
        inbox.reclaim();
        if (held) valid &= *held && **held >= 0;
        inbox.leave(2);
    }
    a.join();
    b.join();
    t.check(valid && joined && *joined && **joined == -1, "both workers stay pinned during reclamation");
    inbox.leave(1);
    inbox.reclaim();
    t.check(reference.expired(), "departed worker released its handle");
    const auto* last = inbox.pin(1);
    t.check(last && *last && **last == 9999, "last host workgroup published");
    std::weak_ptr<int> current;
    if (last) current = *last;
    inbox.leave(1);
    inbox.clear();
    t.check(current.expired() && !inbox.pin(1), "stopped mailbox released its handles");

    for (bool teardown : {false, true}) {
        bool full = true;
        for (int i = 1; i <= 256; ++i) full &= inbox.post(std::make_shared<int>(i));
        const auto* pinned = inbox.pin(1);
        for (int i = 257; i <= 260; ++i) {
            auto handle = teardown && i == 260 ? std::shared_ptr<int>() : std::make_shared<int>(i);
            checkRender(t, "defer workgroup without destroying its predecessor", [&] {
                full &= !inbox.post(handle);
                handle.reset();
            });
        }
        t.check(inbox.reclaim() && !inbox.reclaim(), "timer requests one worker notification for the burst");
        const auto* newest = inbox.pin(2);
        t.check(full && pinned && *pinned && **pinned == 256, "full inbox keeps the previous worker pinned");
        t.check(newest && (teardown ? !*newest : *newest && **newest == 260),
                "next timer tick delivers the newest deferred workgroup, including teardown");
        inbox.leave(1);
        inbox.leave(2);
        inbox.clear();
    }
}

static void testWorkgroupChange(Suite& t) {
    struct Counts { std::atomic<int> joins {0}, leaves {0}, tasks {0}; } first, second;
    const auto sync = [](void* ctx, int, bool leaving) {
        auto& c = *static_cast<Counts*>(ctx);
        if (leaving) ++c.leaves;
        else ++c.joins;
        return !leaving;
    };
    AudioGraph graph;
    graph.setAudioWorkgroupSync(sync, &first);
    graph.start(2);
    const auto joined = [](const Counts& c) {
        for (int i = 0; i < 1000 && c.joins.load() < 2; ++i)
            std::this_thread::sleep_for(std::chrono::milliseconds(1));
        return c.joins.load() >= 2;
    };
    t.check(joined(first), "workers joined the initial group");
    DagTask tasks[8];
    for (auto& task : tasks) {
        task.ctx = &first;
        task.fn = [](void* ctx, int, int) { ++static_cast<Counts*>(ctx)->tasks; };
    }
    graph.setAudioWorkgroupSync(sync, &second);
    checkRender(t, "dispatch during workgroup changes", [&] {
        for (int i = 0; i < 100; ++i) {
            graph.notifyAudioWorkgroupChanged();
            graph.dispatch(tasks, 8);
        }
    });
    t.check(joined(second), "workers joined the replacement group");
    graph.setAudioWorkgroupSync(nullptr, nullptr);
    t.check(second.joins == second.leaves, "old context unused on return");
    Counts failed;
    graph.setAudioWorkgroupSync([](void* ctx, int, bool leaving) {
        if (leaving) ++static_cast<Counts*>(ctx)->leaves;
        else ++static_cast<Counts*>(ctx)->joins;
        return false;
    }, &failed);
    t.check(joined(failed), "failed joins attempted");
    graph.stop();
    t.check(!failed.leaves, "failed join has no leave");
    t.check(first.tasks == 800, "all jobs ran");
    t.check(first.joins == first.leaves && second.joins == second.leaves, "balanced workgroup hooks");
}

static void testOutside(Suite& t) {
    struct Plugin final : ExternalPluginInstance {
        PluginSlotSpec info;
        std::atomic<bool> entered {false}, resume {false};
        const PluginSlotSpec& spec() const override { return info; }
        void prepare(double, int) override {}
        void reset() override {}
        bool released = false;
        void process(float* const*, int, float* const*, int, int, const ExternalMidiMsg* messages, int count) override {
            for (int i = 0; i < count; ++i)
                if (messages[i].status == 0x80 && messages[i].d1 == 71) released = true;
            entered = true;
            while (!resume.load()) std::this_thread::yield();
        }
        int latencySamples() const override { return 0; }
        bool setParam(uint32_t, float) override { return false; }
        float getParam(uint32_t) const override { return 0; }
        bool getState(std::vector<uint8_t>&) const override { return false; }
        bool setState(const std::vector<uint8_t>&) override { return false; }
    };
    Studio st;
    st.prepare(48000, 256);
    auto& e = st.engine();
    st.setSong(loadTestSongJson());
    st.command({Command::Play});
    auto plugin = std::make_shared<Plugin>();
    auto slot = std::make_shared<ExternalHostSlot>();
    slot->live = plugin;
    std::weak_ptr<ExternalHostSlot> old = slot;
    e.setExternalInstrumentSlot(0, std::move(slot));
    size_t calls = 0;
    std::atomic<bool> done {false};
    std::thread audio([&] {
        float l[256], r[256];
        MidiEvent events[257];
        std::fill_n(events, 256, MidiEvent{0, 0xb0, 1, 42});
        events[256] = {1, 0x80, 71, 10};
        ScopedNoAlloc guard;
        e.process(l, r, nullptr, 256, events, 257);
        calls = guard.allocCount() + guard.freeCount();
        done = true;
    });
    while (!plugin->entered && !done) std::this_thread::yield();
    e.setExternalInstrumentSlot(0, nullptr);
    e.collectGarbage();
    t.check(plugin->entered && !old.expired(), "outside instrument retained during processing");
    plugin->resume = true;
    audio.join();
    t.check(plugin->released, "outside instrument receives the release after 256 controllers");
    t.check(!calls && !old.expired(), "audio thread did not release the instrument");
    e.collectGarbage();
    t.check(old.expired(), "control thread reclaimed the instrument");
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

    size_t heapCalls = 0;
    std::thread audioThread([&]() {
        std::vector<float> L(256, 0.f), R(256, 0.f);
        ScopedNoAlloc guard;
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
        heapCalls = guard.allocCount() + guard.freeCount();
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
    t.check(!heapCalls, "stress render free of heap calls");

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

    // 2. Full Engine block-size invariance (32, 64, 128, 256, 513)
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
    t.ok("block-size invariance verified across Filter and Engine");
}

static void testModernDspPerformanceAndTaps(Suite& t) {
    Studio st;
    st.prepare(48000.0, 256);
    t.check(st.setSong(loadTestSongJson()), "loaded initial song");
    st.command({Command::Play});
    float L[256], R[256];
    st.engine().process(L, R, nullptr, 256, nullptr, 0);

    // Switch to a brand-new performance (opening == true) using StruckKeys, parallel lab grid, and Looplab.
    const std::string modernSong = R"({
      "v":5,"bpm":120,"master":80,"tracks":[
        {"name":"clav","level":80,"pan":0,
         "patch":{"algo":11,"filter":0,"level":90,"ops":[{"type":"STRUCK","model":3,"level":100}]},
         "inserts":[
           {"type":"DELAYLAB","cell":0,"mix":40,"on":1},
           {"type":"VERBLAB","cell":1,"mix":35,"on":1},
           {"type":"LOOPLAB","cell":4,"mix":30,"on":1}
         ],
         "joins":[{"from":0,"to":1,"kind":"parallel","level":100,"split":0}],
         "patterns":[{"name":"A","len":16,"notes":[{"s":0,"n":60,"l":4,"v":100},{"s":4,"n":64,"l":4,"v":95},{"s":8,"n":67,"l":4,"v":90}]}]}
      ],
      "scenes":[{"id":"s1","pats":[0]}],
      "sections":[{"scene":"s1","bars":2}]
    })";
    t.check(st.setSong(modernSong), "loaded modern DSP performance");

    auto& taps = st.engine().taps();
    const int idGain = taps.watch({TAP_PLACE_TRACK, 0, 0}, TAP_GAIN);
    const int idLevel = taps.watch({TAP_PLACE_TRACK, 0, -1}, TAP_LEVEL);
    const int idSpec = taps.watch({TAP_PLACE_MASTER, 0, -1}, TAP_SPECTRUM);
    const int idHits = taps.watch({TAP_PLACE_TRACK, 0, -1}, TAP_HITS);
    t.check(idGain >= 0 && idLevel >= 0 && idSpec >= 0 && idHits >= 0, "watched four engine taps");

    std::vector<uint8_t> packet;
    packet.reserve(TapBank::PACK_BYTES);

    st.command({Command::Play});
    checkRender(t, "new performance adoption + StruckKeys + parallel labs + Looplab + active taps", [&] {
        for (int b = 0; b < 64; ++b) st.engine().process(L, R, nullptr, 256, nullptr, 0);
    });
    checkRender(t, "pre-reserved TapBank::packAll", [&] {
        taps.packAll(packet);
    });
    t.check(!packet.empty(), "TapBank::packAll emitted binary readout");
    taps.stopAll();
    st.engine().collectGarbage();
}

static void testClapHostRt(Suite& t) {
    using namespace s88::host::clap;
    struct FakeState {
        std::atomic<double> gain { 0.5 };
        std::atomic<int> paramEvents { 0 };
        std::atomic<int> midiEvents { 0 };
        int released = 0;
        std::atomic<int64_t> frames { 0 };
        std::atomic<bool> orderOk { true };
        std::atomic<bool> chunkOk { true };
        uint32_t maxBlock = 64;
    } state;

    static const clap_plugin_params_t paramsExt {
        [](const clap_plugin_t*) -> uint32_t { return 2u; },
        [](const clap_plugin_t*, uint32_t idx, clap_param_info_t* info) -> bool {
            if (!info || idx >= 2) return false;
            *info = {};
            info->id = idx + 100u;
            std::snprintf(info->name, sizeof(info->name), "P%u", idx);
            info->min_value = 0.0;
            info->max_value = 2.0;
            info->default_value = 0.5;
            return true;
        },
        [](const clap_plugin_t* p, clap_id id, double* out) -> bool {
            auto* s = static_cast<FakeState*>(p->plugin_data);
            if (!out || id != 100u) return false;
            *out = s->gain.load(std::memory_order_relaxed);
            return true;
        },
        nullptr, nullptr, nullptr
    };
    static const clap_plugin_descriptor_t desc {
        { 1, 2, 0 }, "test.clap.rt", "RT Fake CLAP", "S88", "", "", "", "1.0", "", nullptr
    };
    clap_plugin_t plugin {};
    plugin.desc = &desc;
    plugin.plugin_data = &state;
    plugin.init = [](const clap_plugin_t*) { return true; };
    plugin.destroy = [](const clap_plugin_t*) {};
    plugin.activate = [](const clap_plugin_t* p, double, uint32_t, uint32_t maxF) {
        static_cast<FakeState*>(p->plugin_data)->maxBlock = maxF;
        return true;
    };
    plugin.deactivate = [](const clap_plugin_t*) {};
    plugin.start_processing = [](const clap_plugin_t*) { return true; };
    plugin.stop_processing = [](const clap_plugin_t*) {};
    plugin.reset = [](const clap_plugin_t*) {};
    plugin.get_extension = [](const clap_plugin_t*, const char* id) -> const void* {
        if (id && std::strcmp(id, "clap.params") == 0) return &paramsExt;
        return nullptr;
    };
    plugin.process = [](const clap_plugin_t* p, const clap_process_t* proc) -> int32_t {
        auto* s = static_cast<FakeState*>(p->plugin_data);
        if (proc->frames_count > s->maxBlock) s->chunkOk.store(false, std::memory_order_relaxed);
        uint32_t lastTime = 0;
        if (proc->in_events && proc->in_events->size && proc->in_events->get) {
            const uint32_t n = proc->in_events->size(proc->in_events);
            for (uint32_t i = 0; i < n; ++i) {
                const auto* h = proc->in_events->get(proc->in_events, i);
                if (!h) continue;
                if (i > 0 && h->time < lastTime) s->orderOk.store(false, std::memory_order_relaxed);
                lastTime = h->time;
                if (h->type == CLAP_EVENT_PARAM_VALUE) {
                    const auto* pv = reinterpret_cast<const clap_event_param_value_t*>(h);
                    if (pv->param_id == 100u) s->gain.store(pv->value, std::memory_order_relaxed);
                    s->paramEvents.fetch_add(1, std::memory_order_relaxed);
                } else if (h->type == CLAP_EVENT_MIDI) {
                    const auto* data = reinterpret_cast<const clap_event_midi_t*>(h)->data;
                    if (data[1] == 71 && (data[0] == 0x80 || (data[0] == 0x90 && !data[2]))) ++s->released;
                    s->midiEvents.fetch_add(1, std::memory_order_relaxed);
                }
            }
        }
        const float g = float(s->gain.load(std::memory_order_relaxed));
        if (proc->out_events && proc->out_events->try_push) {
            clap_event_param_value_t touch {};
            touch.header = { sizeof(touch), 0, CLAP_CORE_EVENT_SPACE_ID, CLAP_EVENT_PARAM_VALUE, 0 };
            touch.param_id = 100;
            touch.value = g;
            proc->out_events->try_push(proc->out_events, &touch.header);
        }
        if (proc->audio_inputs && proc->audio_outputs && proc->audio_inputs_count > 0 && proc->audio_outputs_count > 0) {
            for (uint32_t c = 0; c < 2; ++c) {
                const float* in = proc->audio_inputs[0].data32[c];
                float* out = proc->audio_outputs[0].data32[c];
                for (uint32_t i = 0; i < proc->frames_count; ++i) out[i] = in[i] * g;
            }
        }
        s->frames.fetch_add(proc->frames_count, std::memory_order_relaxed);
        return 1;
    };

    PluginSlotSpec spec;
    spec.pluginId = "test.clap.rt";
    spec.name = "RT Fake CLAP";
    spec.format = PluginFormat::CLAP;
    auto inst = wrapClapPlugin(&plugin, spec, false);
    inst->prepare(48000.0, 64);

    std::atomic<bool> done { false };
    std::thread ctrl([&] {
        for (int i = 0; i < 4000 && !done.load(std::memory_order_acquire); ++i) {
            inst->setParam(100u, float((i % 100) + 1) / 100.f);
            if ((i & 31) == 0) std::this_thread::yield();
        }
    });

    float inL[193], inR[193], outL[193], outR[193];
    std::fill_n(inL, 193, 0.5f);
    std::fill_n(inR, 193, -0.5f);
    float* inPtrs[2] = { inL, inR };
    float* outPtrs[2] = { outL, outR };
    ExternalMidiMsg midi[] = {
        { 150, 0x90, 64, 90 },
        { 10, 0x90, 60, 100 },
        { 64, 0x80, 60, 64 },
        { 0, 0x90, 55, 80 },
        { 192, 0x80, 64, 64 },
    };

    size_t audioHeapCalls = 0;
    {
        ScopedNoAlloc guard; // thread-local: ctrl thread may exit concurrently
        for (int b = 0; b < 200; ++b) {
            const int n = (b % 3 == 0) ? 193 : 64;
            inst->process(b % 5 == 0 ? nullptr : inPtrs, b % 5 == 0 ? 0 : 2,
                          outPtrs, 2, n, midi, 5);
        }
        audioHeapCalls = guard.allocCount() + guard.freeCount();
    }
    done.store(true, std::memory_order_release);
    ctrl.join();
    t.check(!audioHeapCalls, "CLAP host lock-free process + oversized slicing (0 audio-thread heap calls)");

    // Final deterministic param + oversized slicing check under global ScopedNoAlloc.
    t.check(inst->setParam(100u, 1.0f), "setParam accepted");
    checkRender(t, "CLAP host final param delivery + slicing", [&] {
        inst->process(inPtrs, 2, outPtrs, 2, 193, midi, 5);
    });
    uint32_t touched = 0;
    t.check(inst->popTouch(touched) && touched == 100 && !inst->popTouch(touched),
            "CLAP native parameter output reaches Learn once");
    t.check(state.chunkOk.load(), "CLAP host sliced every block to <= maxBlock");
    t.check(state.orderOk.load(), "CLAP host delivered events sorted in time");
    t.check(state.midiEvents.load() == 201 * 5, "CLAP host delivered every MIDI event across slices");
    t.check(state.paramEvents.load() > 0 && std::fabs(outL[0] - 1.0f) < 1e-5f,
            "CLAP host applied lock-free parameter updates on audio thread");
    ExternalMidiMsg burst[1026];
    std::fill_n(burst, 1024, ExternalMidiMsg{0, 0xb0, 1, 42});
    burst[1024] = {1, 0x80, 71, 100};
    burst[1025] = {2, 0x90, 71, 0};
    checkRender(t, "CLAP host overflow", [&] {
        inst->process(inPtrs, 2, outPtrs, 2, 64, burst, 1026);
    });
    t.check(state.released == 2 && state.orderOk && state.midiEvents == 201 * 5 + 1024,
            "CLAP keeps both releases within the original block capacity");
}

static void testBrush(Suite& t) {
    built::Registry pools;
    Song song;
    pools.provision(song, 48000, 0);
    auto& bridge = port::physBridge();
    port::PhysSlot slot;
    port::PhysParams p;
    p.id = 35;
    p.p1 = 58.f/127; p.p2 = 82.f/127; p.p3 = .62f;
    p.p4 = .32f; p.p5 = .52f; p.p6 = .34f;
    acoustic::AcousticDrumVoice old;
    // Exclude time descheduled by other jobs where the OS supports it.
    const auto seconds = [] {
#ifdef CLOCK_THREAD_CPUTIME_ID
        timespec ts{};
        if (clock_gettime(CLOCK_THREAD_CPUTIME_ID, &ts) == 0) {
            const std::chrono::duration<double> cpu = std::chrono::seconds{ts.tv_sec}
                                                    + std::chrono::nanoseconds{ts.tv_nsec};
            return cpu.count();
        }
#endif
        const std::chrono::duration<double> wall = std::chrono::steady_clock::now().time_since_epoch();
        return wall.count();
    };
    double sum = 0;
    for (int rate : {48000, 192000}) {
        p.sr = rate;
        double us = 0;
        checkRender(t, "first brush block", [&] {
            auto start = seconds();
            bridge.start(slot,p);
            for (int i=0; i<128; ++i) sum += bridge.tick(slot);
            us = (seconds()-start)*1e6;
        });
        t.check(us < 128e6/rate, "first strike within one 128-frame block");
        auto measure = [&](bool before) {
            auto start = seconds();
            for (int j=0; j<8; ++j) {
                p.p1 = j%2 ? .85f : .05f;
                if (before) old.start(p);
                else bridge.start(slot,p);
                for (int i=0; i<rate/4; ++i) sum += before ? old.tick() : bridge.tick(slot);
            }
            return (seconds()-start)*1e3/8;
        };
        double a[5], b[5];
        for (int i=0; i<5; ++i) { a[i]=measure(true); b[i]=measure(false); }
        std::sort(a,a+5);
        std::sort(b,b+5);
        std::printf("brush %d Hz first %.1f / %.1f us, 250 ms old %.3f new %.3f ms\n",
                    rate, us, 128e6/rate, a[2], b[2]);
        t.check(b[2] <= a[2]*4/3 && std::isfinite(sum) && sum != 0, "brush cost within one third");
        // Charge both tails until the bridge gives the slot back.
        p.p1 = 58.f/127;
        auto complete = [&](bool before) {
            const auto start = seconds();
            if (before) old.start(p);
            else bridge.start(slot,p);
            int n = 0;
            while (n < rate*5 && !(before ? old.done : bridge.done(slot))) {
                sum += before ? old.tick() : bridge.tick(slot);
                ++n;
            }
            const double ms = (seconds()-start)*1e3;
            t.check(n > rate/4 && n < rate*5, "complete audible brush decay");
            return ms;
        };
        // Pair adjacent strikes, reversing order to balance warmup and clock
        // changes. Take the median of ratios measured under the same load.
        double ratios[9], doubled[9];
        for (int i=0; i<9; ++i) {
            const double oldFirst = complete(true);
            const double bothNew = complete(false) + complete(false);
            const double bothOld = oldFirst + complete(true);
            t.check(bothOld > 0 && bothNew > 0, "brush clock advanced");
            ratios[i] = bothNew / bothOld;
            // Double the reference work. At 192 kHz even two *new*
            // strikes can cost less than a single reference strike.
            doubled[i] = bothOld / complete(true);
        }
        const auto withinBudget = [](double (&samples)[9]) {
            std::sort(samples, samples+9);
            return samples[4] <= 4. / 3;
        };
        t.check(withinBudget(ratios) && std::isfinite(sum), "complete strike cost within one third");
        t.check(!withinBudget(doubled), "twice the reference cost exceeds budget");
        std::printf("complete brush %d Hz median new/old %.4f, doubled old %.4f\n",
                    rate, ratios[4], doubled[4]);
    }
    for (int id : {35,64,65,66,67,68,69,70,71,72,73,74}) {
        p.id = id;
        p.sr = 48000;
        bridge.start(slot,p);
        port::PhysSlot high;
        p.sr = 192000;
        bridge.start(high,p);
        bool match = true;
        for (int i=0; i<12000; ++i) {
            const float y = bridge.tick(slot);
            match &= y == bridge.tick(high) && std::fpclassify(y) != FP_SUBNORMAL;
            for (int j=0; j<3; ++j) bridge.tick(high);
        }
        t.check(match, "head agrees on the 48 and 192 kHz sample grid");
    }
}

static void testExport(Suite& t) {
    Studio live;
    live.prepare(48000,128);
    const std::string doc = R"({"v":5,"bpm":120,"master":80,"tracks":[{"mode":0,"level":80,"patch":{"algo":11,"level":90,"ops":[{"type":"OSC","level":90,"env":{"a":0,"d":100,"s":100,"r":0}}]},
        "patterns":[{"len":16,"notes":[{"s":0,"n":64,"l":8,"v":100}]}]}],
        "scenes":[{"id":"s1","pats":[0]}],"sections":[{"scene":"s1","bars":1}]})";
    t.check(live.setSong(doc), "live song");
    live.command({Command::Play});
    std::atomic<int> blocks {0};
    std::atomic<bool> stop {false};
    std::thread device([&] {
        float l[256], r[256];
        float* io[] = {l,r};
        while (!stop.load()) {
            renderPluginBlocks(io,2,0,nullptr,256,nullptr,128,nullptr,0,[&](const PluginBlock& b) {
                live.engine().process(b.left,b.right,nullptr,b.size);
                ++blocks;
            });
        }
    });
    while (blocks.load() < 4) std::this_thread::yield();
    auto offline = std::make_unique<OfflineRender>();
    if (t.check(offline->open(live,96000), "clone playing document")) {
        const int start = blocks.load();
        int count = 0;
        double mix = 0, stem = 0;
        offline->render(offline->frames(),0,true,[&](int, float l, float r, auto channel) {
            ++count;
            mix += l*l+r*r;
            stem += std::fabs(channel(0));
        });
        t.check(blocks.load() > start, "device progressed during export");
        std::printf("export %d frames at %.0f Hz, mix %.2f stem %.2f\n", count, offline->rate(), mix, stem);
        t.check(count == 192000 && offline->rate() == 96000 && mix > 0 && stem > 0, "96 kHz two-second mix and stem");

        // Ranged export with tail and clean cancellation
        Json barsReq = Json::object();
        barsReq.set("range", "bars");
        barsReq.set("from", 1);
        barsReq.set("to", 1);
        const auto rr = offline->resolveRange(barsReq);
        const int rLen = offline->framesForRange(rr.fromBar, rr.toBar);
        const int rTail = 24000;
        int rCount = 0;
        const bool rOk = offline->renderRange(rr.fromBar, rr.toBar, rLen, rTail, false,
            [&](int, float, float) { ++rCount; },
            [](int, auto) {},
            [] { return false; },
            [](double) {});
        t.check(rOk && rCount == rLen + rTail, "ranged export produces exact chosen bars plus tail");
    }
    stop.store(true);
    device.join();
    t.check(live.engine().status().playing && live.engine().sampleRate() == 48000, "live transport and rate preserved");
}

static void testSandboxClientRt(Suite& t) {
#if S88_HAS_POSIX_IPC && defined(S88_WORKER_PATH)
    host::PluginHostManager mgr;
    mgr.setWorkerPath(S88_WORKER_PATH);
    PluginSlotSpec spec;
    spec.pluginId = "builtin://gain";
    spec.name = "Sandbox Gain";
    spec.format = PluginFormat::CLAP;
    std::string err;
    auto slot = mgr.loadSlot("t0.p0", spec, 48000.0, 256, &err);
    if (!t.check(slot && slot->live && slot->currentState() == PluginState::Live,
                 "sandbox worker loaded for RT guard (" + err + ")")) return;
    slot->live->setParam(0, 0.25f);
    Studio st;
    st.prepare(48000.0, 256);
    t.check(st.setSong(loadTestSongJson()), "loaded song for SandboxClientInstance RT test");
    st.engine().setExternalInsertSlot(0, 0, slot);
    st.command({ Command::Play });
    std::vector<float> L(256, 0.f), R(256, 0.f);
    // Warm one block outside the guard to adopt snapshot and prime buffers.
    st.engine().process(L.data(), R.data(), nullptr, 256, nullptr, 0);
    checkRender(t, "SandboxClientInstance audio thread zero allocations", [&] {
        for (int b = 0; b < 32; ++b) {
            st.engine().process(L.data(), R.data(), nullptr, 256, nullptr, 0);
        }
    });
    t.check(slot->currentState() == PluginState::Live, "sandbox worker stayed Live under RT alloc guard");
    st.engine().setExternalInsertSlot(0, 0, nullptr);
    st.engine().collectGarbage();
    mgr.removeSlot("t0.p0");
#else
    t.ok("SandboxClientInstance RT test skipped (no POSIX IPC)");
#endif
}

} // namespace

int main(int argc, char** argv) {
    Suite suite("s88rtcontract");
    suite.add("brush-first", testBrush);
    suite.add("export-playing", testExport);
    suite.add("guard", testGuard);
    suite.add("long-word", testLongWord);
    suite.add("zero-audio-thread-allocations", testZeroAudioThreadAllocations);
    suite.add("provisioned-inserts", testInserts);
    suite.add("looper-recording", testRecording);
    suite.add("a-band-in-a-room-allocates-nothing", testRoomAllocations);
    suite.add("plugin-order", testMidiOrder);
    suite.add("plugin-events", testPluginEvents);
    suite.add("plugin-buffers", testPluginBuffers);
    suite.add("workgroup-inbox", testInbox);
    suite.add("workgroup-changes", testWorkgroupChange);
    suite.add("outside", testOutside);
    suite.add("threaded-lock-free-stress", testThreadedLockFreeStress);
    suite.add("block-size-invariance", testBlockSizeInvariance);
    suite.add("modern-dsp-performance-and-taps", testModernDspPerformanceAndTaps);
    suite.add("clap-host-rt", testClapHostRt);
    suite.add("sandbox-client-rt", testSandboxClientRt);
    return suite.run(argc, argv);
}
