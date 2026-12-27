// Apple Silicon P-Core Audio Workgroups, 128-byte cache-line alignment,
// Apple Accelerate (vDSP) vs portable C++17 fallback, and MIDI 2.0 UMP + Mpe::feedUmp tests.
#include "../src/stellate88/AudioGraph.h"
#include "../src/stellate88/HwAccel.h"
#include "../src/stellate88/Midi2Ump.h"
#include "../src/stellate88/Mpe.h"
#include "../src/stellate88/Studio.h"

#include <algorithm>
#include <array>
#include <atomic>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <string>
#include <thread>
#include <vector>

#if defined(__APPLE__) && !defined(__EMSCRIPTEN__) && __has_include(<os/workgroup.h>)
#include <os/workgroup.h>
#include <os/workgroup_parallel.h>
#define S88_TEST_OS_WORKGROUP 1
#endif

using namespace s88;

namespace {

int gFailures = 0;

void check(bool ok, const std::string& label) {
    std::printf("%s %s\n", ok ? "ok  " : "FAIL", label.c_str());
    if (!ok) ++gFailures;
}

bool aligned128(const void* p) {
    return p != nullptr && (reinterpret_cast<uintptr_t>(p) % 128u) == 0u;
}

ptrdiff_t byteDist(const void* a, const void* b) {
    const auto pa = reinterpret_cast<uintptr_t>(a);
    const auto pb = reinterpret_cast<uintptr_t>(b);
    return ptrdiff_t(pa > pb ? pa - pb : pb - pa);
}

struct SyncState {
    std::atomic<int> joins { 0 };
    std::atomic<int> leaves { 0 };
    std::atomic<bool> allowJoin { true };
};

bool testWorkgroupSync(void* ctx, int /*workerIndex*/, bool leaving) {
    auto* st = static_cast<SyncState*>(ctx);
    if (!st) return false;
    if (leaving) {
        st->leaves.fetch_add(1, std::memory_order_relaxed);
        return false;
    }
    if (!st->allowJoin.load(std::memory_order_relaxed)) return false;
    st->joins.fetch_add(1, std::memory_order_relaxed);
    return true;
}

struct ParallelSumCtx {
    const std::vector<double>* inputs = nullptr;
    std::vector<double>* outputs = nullptr;
};

void parallelTaskFn(void* ctx, int nodeIndex, int /*workerIndex*/) {
    auto* c = static_cast<ParallelSumCtx*>(ctx);
    double x = (*c->inputs)[size_t(nodeIndex)];
    double acc = 0.0;
    for (int i = 0; i < 64; ++i) {
        x = std::sin(x * 1.0001 + double(nodeIndex) * 0.013);
        acc += x * 0.25 + double(i) * 1e-4;
    }
    (*c->outputs)[size_t(nodeIndex)] = acc;
}

void testAudioGraphAlignmentAndWorkgroups() {
    std::printf("== AudioGraph alignment & workgroups ==\n");
    AudioGraph graph;

    check(alignof(WorkerState) == 128, "WorkerState alignof == 128");
    check((sizeof(WorkerState) % 128) == 0, "WorkerState sizeof is multiple of 128");
    check(aligned128(graph.epochAddress()), "epoch atomic is 128-byte aligned");
    check(aligned128(graph.ticketAddress()), "ticket atomic is 128-byte aligned");
    check(aligned128(graph.doneCountAddress()), "doneCount atomic is 128-byte aligned");
    check(byteDist(graph.epochAddress(), graph.ticketAddress()) >= 128, "epoch and ticket on separate 128-byte lines");
    check(byteDist(graph.ticketAddress(), graph.doneCountAddress()) >= 128, "ticket and doneCount on separate 128-byte lines");
    check(byteDist(graph.epochAddress(), graph.doneCountAddress()) >= 128, "epoch and doneCount on separate 128-byte lines");

    bool allWorkersAligned = true;
    bool allWorkersSeparated = true;
    for (int w = 0; w <= kMaxDagWorkers; ++w) {
        const void* addr = graph.workerStateAddress(w);
        if (!aligned128(addr)) allWorkersAligned = false;
        if (w > 0 && byteDist(addr, graph.workerStateAddress(w - 1)) < 128) allWorkersSeparated = false;
    }
    check(allWorkersAligned, "all WorkerState slots are 128-byte aligned");
    check(allWorkersSeparated, "adjacent WorkerState slots are >= 128 bytes apart");

    // Workgroup sync hook lifecycle + raw handle clear.
    SyncState sync;
    graph.setAudioWorkgroupSync(&testWorkgroupSync, &sync);
    graph.start(3);
    check(graph.workerCount() == 3, "AudioGraph started 3 worker threads");

    constexpr int kNodes = 32;
    std::vector<double> inputs(kNodes), outSerial(kNodes, 0.0), outParallel(kNodes, 0.0);
    for (int i = 0; i < kNodes; ++i) inputs[size_t(i)] = 0.1 * double(i + 1);
    std::vector<DagTask> tasks(kNodes);

    ParallelSumCtx pCtx { &inputs, &outParallel };
    for (int i = 0; i < kNodes; ++i) tasks[size_t(i)] = { &parallelTaskFn, &pCtx, i };

    // Reference single-threaded run on separate graph.
    AudioGraph serialGraph;
    ParallelSumCtx sCtx { &inputs, &outSerial };
    std::vector<DagTask> sTasks(kNodes);
    for (int i = 0; i < kNodes; ++i) sTasks[size_t(i)] = { &parallelTaskFn, &sCtx, i };
    serialGraph.dispatch(sTasks.data(), kNodes);

    // Parallel dispatches across multiple turns.
    for (int r = 0; r < 16; ++r) {
        graph.dispatch(tasks.data(), kNodes);
    }

    bool bitIdentical = true;
    for (int i = 0; i < kNodes; ++i) {
        if (std::memcmp(&outSerial[size_t(i)], &outParallel[size_t(i)], sizeof(double)) != 0) {
            bitIdentical = false;
            break;
        }
    }
    check(bitIdentical, "parallel DAG dispatch is bit-identical to single-threaded execution");

    uint64_t totalCompleted = 0;
    for (int w = 0; w <= 3; ++w) totalCompleted += graph.workerTasksCompleted(w);
    check(totalCompleted == uint64_t(16 * kNodes), "workerStates task counters sum exactly to dispatched tasks");

#if defined(__APPLE__) && !defined(__EMSCRIPTEN__)
    bool anyRtConfigured = false;
    for (int w = 1; w <= 3; ++w) anyRtConfigured = anyRtConfigured || graph.workerRealtimeConfigured(w);
    check(anyRtConfigured, "Apple worker threads applied QOS_CLASS_USER_INTERACTIVE");
#endif

    // (work this small may all be done here before a worker is up: they are waited for)
    for (int i = 0; i < 2000 && sync.joins.load() < 1; ++i) std::this_thread::sleep_for(std::chrono::milliseconds(1));
    check(sync.joins.load() >= 1, "workgroup sync hook joined on workers");

    // Change notification triggers leave + rejoin.
    const int leavesBefore = sync.leaves.load();
    sync.allowJoin.store(false);
    graph.notifyAudioWorkgroupChanged();
    graph.dispatch(tasks.data(), kNodes);

    graph.stop();
    graph.setAudioWorkgroupSync(nullptr, nullptr);
    check(sync.leaves.load() > leavesBefore, "workgroup sync hook left on change/stop");

    // Raw os_workgroup_t lifecycle (macOS 11+ parallel workgroup when available).
    graph.setAudioWorkgroup(nullptr);
    check(graph.audioWorkgroup() == nullptr, "setAudioWorkgroup(nullptr) clears handle");
#if defined(S88_TEST_OS_WORKGROUP)
    if (__builtin_available(macOS 11.0, iOS 14.0, *)) {
        os_workgroup_t wg = os_workgroup_parallel_create("com.stellate88.test", nullptr);
        check(wg != nullptr, "created native Apple parallel os_workgroup_t");
        if (wg != nullptr) {
            graph.setAudioWorkgroup(wg);
            graph.start(2);
            graph.dispatch(tasks.data(), 16);
            graph.setAudioWorkgroup(nullptr);
            graph.dispatch(tasks.data(), 16);
            graph.stop();
            os_release(wg);
            check(graph.audioWorkgroup() == nullptr, "cleared native os_workgroup_t cleanly after join/leave");
        }
    }
#endif
}

void testHwAccel() {
    std::printf("== HwAccel (%s) ==\n", hw::backendName());

    constexpr size_t N = 2048;
    std::vector<float> a(N), b(N);
    for (size_t i = 0; i < N; ++i) {
        a[i] = float(0.6 * std::sin(2.0 * 3.141592653589793 * 13.0 * double(i) / double(N))
                   + 0.25 * std::cos(2.0 * 3.141592653589793 * 57.0 * double(i) / double(N)));
        b[i] = float(0.4 * std::sin(2.0 * 3.141592653589793 * 29.0 * double(i) / double(N) + 0.3)
                   - 0.15 * std::cos(2.0 * 3.141592653589793 * 13.0 * double(i) / double(N)));
    }

    const auto statsFast = hw::rmsPeak(a.data(), N);
    const auto statsRef = hw::rmsPeakPortable(a.data(), N);
    const float rmsDiff = std::fabs(statsFast.rms - statsRef.rms);
    const float peakDiff = std::fabs(statsFast.peak - statsRef.peak);
    check(rmsDiff < 1e-5f && peakDiff < 1e-5f,
          "rmsPeak matches portable fallback (rmsDiff=" + std::to_string(rmsDiff)
          + ", peakDiff=" + std::to_string(peakDiff) + ")");

    const auto emptyStats = hw::rmsPeak(nullptr, 0);
    check(emptyStats.rms == 0.0f && emptyStats.peak == 0.0f, "rmsPeak handles empty input");

    const float dotFast = hw::dotProduct(a.data(), b.data(), N);
    const float dotRef = hw::dotProductPortable(a.data(), b.data(), N);
    const float dotDiff = std::fabs(dotFast - dotRef);
    check(dotDiff < 1e-5f, "dotProduct matches portable fallback (diff=" + std::to_string(dotDiff) + ")");

    // Convolution: signal > ir, signal < ir, and impulse identity.
    std::vector<float> sig(257), ir(43);
    for (size_t i = 0; i < sig.size(); ++i) sig[i] = float(std::sin(double(i) * 0.17));
    for (size_t i = 0; i < ir.size(); ++i) ir[i] = float(std::exp(-double(i) * 0.08) * std::cos(double(i) * 0.31));

    const size_t fullLen = sig.size() + ir.size() - 1;
    std::vector<float> convFast(fullLen, -9.0f), convRef(fullLen, -9.0f);
    hw::convolve(sig.data(), sig.size(), ir.data(), ir.size(), convFast.data(), fullLen);
    hw::convolvePortable(sig.data(), sig.size(), ir.data(), ir.size(), convRef.data(), fullLen);
    float maxConvDiff = 0.0f;
    for (size_t i = 0; i < fullLen; ++i) maxConvDiff = std::max(maxConvDiff, std::fabs(convFast[i] - convRef[i]));
    check(maxConvDiff < 1e-5f, "convolve (sig > ir) matches portable fallback (maxDiff=" + std::to_string(maxConvDiff) + ")");

    std::vector<float> convSwapFast(fullLen, 0.0f), convSwapRef(fullLen, 0.0f);
    hw::convolve(ir.data(), ir.size(), sig.data(), sig.size(), convSwapFast.data(), fullLen);
    hw::convolvePortable(ir.data(), ir.size(), sig.data(), sig.size(), convSwapRef.data(), fullLen);
    float maxSwapDiff = 0.0f;
    for (size_t i = 0; i < fullLen; ++i) maxSwapDiff = std::max(maxSwapDiff, std::fabs(convSwapFast[i] - convSwapRef[i]));
    check(maxSwapDiff < 1e-5f, "convolve (sig < ir) matches portable fallback (maxDiff=" + std::to_string(maxSwapDiff) + ")");

    const std::vector<float> impulse = { 0.0f, 0.0f, 1.0f };
    std::vector<float> impOut(sig.size() + 4, 99.0f);
    hw::convolve(sig.data(), sig.size(), impulse.data(), impulse.size(), impOut.data(), impOut.size());
    bool impOk = (impOut[0] == 0.0f && impOut[1] == 0.0f && impOut.back() == 0.0f);
    for (size_t i = 0; i < sig.size(); ++i) impOk = impOk && std::fabs(impOut[i + 2] - sig[i]) < 1e-6f;
    check(impOk, "convolve delayed impulse identity and zero padding");

    // FFT magnitude in dBFS: unit bin-centered sine at bin 16 should read 0.0 dB.
    constexpr size_t fftSize = 1024;
    constexpr size_t numBins = fftSize / 2 + 1;
    std::vector<float> sine(fftSize);
    for (size_t i = 0; i < fftSize; ++i) {
        sine[i] = float(std::sin(2.0 * 3.141592653589793 * 16.0 * double(i) / double(fftSize)));
    }
    std::vector<float> dbFast(numBins), dbRef(numBins);
    hw::fftMagDb(sine.data(), fftSize, fftSize, dbFast.data(), -120.0f);
    hw::fftMagDbPortable(sine.data(), fftSize, fftSize, dbRef.data(), -120.0f);
    check(std::fabs(dbFast[16]) < 1e-4f && std::fabs(dbRef[16]) < 1e-4f,
          "fftMagDb unit bin-centered sine peaks at 0.0 dB (fast=" + std::to_string(dbFast[16]) + ")");

    float maxFftActiveDiff = 0.0f;
    for (size_t k = 0; k < numBins; ++k) {
        // Compare bins above noise floor where float32 FFT cancellation isn't at -120 dB epsilon.
        if (dbRef[k] > -60.0f || dbFast[k] > -60.0f) {
            maxFftActiveDiff = std::max(maxFftActiveDiff, std::fabs(dbFast[k] - dbRef[k]));
        }
    }
    check(maxFftActiveDiff < 1e-5f,
          "fftMagDb active bins match portable fallback within 1e-5 dB (maxDiff=" + std::to_string(maxFftActiveDiff) + ")");

    // Broadband signal comparison: linear magnitude within 1e-5 across all bins, and dB within 1e-5 at peaks.
    hw::fftMagDb(a.data(), fftSize, fftSize, dbFast.data(), -120.0f);
    hw::fftMagDbPortable(a.data(), fftSize, fftSize, dbRef.data(), -120.0f);
    float maxBroadbandLinDiff = 0.0f;
    float maxBroadbandPeakDbDiff = 0.0f;
    for (size_t k = 0; k < numBins; ++k) {
        const float linFast = std::pow(10.0f, dbFast[k] / 20.0f);
        const float linRef = std::pow(10.0f, dbRef[k] / 20.0f);
        maxBroadbandLinDiff = std::max(maxBroadbandLinDiff, std::fabs(linFast - linRef));
        if (dbRef[k] > -20.0f || dbFast[k] > -20.0f) {
            maxBroadbandPeakDbDiff = std::max(maxBroadbandPeakDbDiff, std::fabs(dbFast[k] - dbRef[k]));
        }
    }
    check(maxBroadbandLinDiff < 1e-5f && maxBroadbandPeakDbDiff < 1e-5f,
          "fftMagDb multi-tone matches portable fallback (linDiff=" + std::to_string(maxBroadbandLinDiff)
          + ", peakDbDiff=" + std::to_string(maxBroadbandPeakDbDiff) + ")");
}

void testMidi2UmpAndMpe() {
    std::printf("== Midi2Ump & Mpe::feedUmp ==\n");

    // scaleUp exact endpoints and centers.
    check(ump::scaleUp(0, 7, 16) == 0x0000u && ump::scaleUp(64, 7, 16) == 0x8000u && ump::scaleUp(127, 7, 16) == 0xFFFFu,
          "scaleUp 7->16 endpoints & center exact");
    check(ump::scaleUp(0, 7, 32) == 0x00000000u && ump::scaleUp(64, 7, 32) == 0x80000000u && ump::scaleUp(127, 7, 32) == 0xFFFFFFFFu,
          "scaleUp 7->32 endpoints & center exact");
    check(ump::scaleUp(0, 14, 32) == 0x00000000u && ump::scaleUp(8192, 14, 32) == 0x80000000u && ump::scaleUp(16383, 14, 32) == 0xFFFFFFFFu,
          "scaleUp 14->32 endpoints & center exact");
    check(ump::scaleUp(1, 1, 32) == 0x80000000u, "scaleUp handles 1-bit source without loop");

    // Encode/decode round-trips for MT 0x4 64-bit packets.
    uint32_t pkt[2] = {};
    ump::UmpMessage msg;

    ump::encodeNoteOn(2, 5, 60, 0xABCDu, 0x03, 0x1234u, pkt);
    check(ump::decode(pkt, 2, msg) && msg.opcode == ump::Opcode::NoteOn && msg.group == 2 && msg.channel == 5
          && msg.note == 60 && msg.velocity16 == 0xABCDu && msg.attributeType == 0x03 && msg.attributeData == 0x1234u
          && msg.wordsConsumed == 2,
          "MT 0x4 Note On 16-bit velocity + attribute round-trip");

    ump::encodeNoteOff(2, 5, 60, 0x4321u, 0x01, 0xBEEFu, pkt);
    check(ump::decode(pkt, 2, msg) && msg.opcode == ump::Opcode::NoteOff && msg.velocity16 == 0x4321u
          && msg.attributeType == 0x01 && msg.attributeData == 0xBEEFu,
          "MT 0x4 Note Off 16-bit velocity + attribute round-trip");

    ump::encodePerNotePitchBend(0, 1, 64, 0x92345678u, pkt);
    check(ump::decode(pkt, 2, msg) && msg.opcode == ump::Opcode::PerNotePitchBend && msg.note == 64 && msg.data32 == 0x92345678u,
          "MT 0x4 Per-Note Pitch Bend 32-bit round-trip");

    ump::encodePerNotePolyPressure(0, 1, 64, 0x76543211u, pkt);
    check(ump::decode(pkt, 2, msg) && msg.opcode == ump::Opcode::PolyPressure && msg.data32 == 0x76543211u,
          "MT 0x4 Per-Note Poly Pressure 32-bit round-trip");

    ump::encodePerNoteRegController(0, 1, 64, 74, 0x80000000u, pkt);
    check(ump::decode(pkt, 2, msg) && msg.opcode == ump::Opcode::RegisteredPerNoteCtrl && msg.index == 74 && msg.data32 == 0x80000000u,
          "MT 0x4 Registered Per-Note Controller 32-bit round-trip");

    ump::encodePerNoteAssignController(0, 1, 64, 12, 0xDEADBEEFu, pkt);
    check(ump::decode(pkt, 2, msg) && msg.opcode == ump::Opcode::AssignablePerNoteCtrl && msg.index == 12 && msg.data32 == 0xDEADBEEFu,
          "MT 0x4 Assignable Per-Note Controller 32-bit round-trip");

    ump::encodeControlChange(1, 3, 74, 0x12345678u, pkt);
    check(ump::decode(pkt, 2, msg) && msg.opcode == ump::Opcode::ControlChange && msg.index == 74 && msg.data32 == 0x12345678u,
          "MT 0x4 Control Change 32-bit round-trip");

    ump::encodeChannelPitchBend(1, 3, 0x70000000u, pkt);
    check(ump::decode(pkt, 2, msg) && msg.opcode == ump::Opcode::PitchBend && msg.data32 == 0x70000000u,
          "MT 0x4 Channel Pitch Bend 32-bit round-trip");

    // Truncated packet returns false safely.
    check(!ump::decode(pkt, 1, msg) && msg.wordsConsumed == 0, "truncated 64-bit UMP returns false safely");

    // MT 0x2 MIDI 1.0 translation.
    const uint32_t m1NoteOn = ump::encodeMidi1(1, 0x92, 60, 100);
    check(ump::decode(&m1NoteOn, 1, msg) && msg.translatedFromMidi1 && msg.opcode == ump::Opcode::NoteOn
          && msg.channel == 2 && msg.note == 60 && msg.velocity16 == uint16_t(ump::scaleUp(100, 7, 16)),
          "MT 0x2 MIDI 1.0 Note On translated cleanly");

    const uint32_t m1NoteOffZero = ump::encodeMidi1(1, 0x92, 60, 0);
    check(ump::decode(&m1NoteOffZero, 1, msg) && msg.opcode == ump::Opcode::NoteOff,
          "MT 0x2 MIDI 1.0 Note On vel=0 translated as Note Off");

    const uint32_t m1BendCenter = ump::encodeMidi1(0, 0xE0, 0x00, 0x40);
    check(ump::decode(&m1BendCenter, 1, msg) && msg.opcode == ump::Opcode::PitchBend && msg.data32 == ump::kCenter32,
          "MT 0x2 MIDI 1.0 Pitch Bend center translates to exact 0x80000000");

    // Mpe::feedUmp sub-cent pitch & 32-bit pressure / timbre precision (no 7-bit stepping!).
    Mpe mpe;
    mpe.zone(1, 15, 48.0f, 2.0f);

    std::vector<uint32_t> stream;
    uint32_t tmp[2];

    ump::encodeNoteOn(0, 1, 60, 40000, 0, 0, tmp); // ch 2 (1-based), note 60
    stream.insert(stream.end(), tmp, tmp + 2);

    const uint32_t bendA = ump::semitonesToPitchBend32(0.0025, 48.0f); // 0.25 cents
    const uint32_t bendB = ump::semitonesToPitchBend32(0.0050, 48.0f); // 0.50 cents (sub-14-bit step!)
    ump::encodePerNotePitchBend(0, 1, 60, bendA, tmp);
    stream.insert(stream.end(), tmp, tmp + 2);
    check(mpe.feedUmp(stream.data(), stream.size()) == stream.size(), "Mpe::feedUmp consumed all UMP words");
    const float gotBendA = mpe.noteBend(2, 60);
    check(mpe.isNoteActive(2, 60) && std::fabs(mpe.noteVelocity(2, 60) - 40000.0f / 65535.0f) < 1e-5f,
          "Mpe::feedUmp tracks 16-bit note velocity and active flag");

    ump::encodePerNotePitchBend(0, 1, 60, bendB, tmp);
    mpe.feedUmp(tmp, 2);
    const float gotBendB = mpe.noteBend(2, 60);
    check(std::fabs(gotBendA - 0.0025f) < 1e-5f && std::fabs(gotBendB - 0.0050f) < 1e-5f && (gotBendB - gotBendA) > 0.0024f,
          "Mpe::feedUmp preserves sub-cent per-note pitch precision");

    // Two pressure values inside a single 7-bit step (64.25 vs 64.75 on 0..127 scale).
    const uint32_t pressA = ump::normalizedToUnipolar32(64.25 / 127.0);
    const uint32_t pressB = ump::normalizedToUnipolar32(64.75 / 127.0);
    ump::encodePerNotePolyPressure(0, 1, 60, pressA, tmp);
    mpe.feedUmp(tmp, 2);
    const float pA = mpe.notePressure(2, 60);
    ump::encodePerNotePolyPressure(0, 1, 60, pressB, tmp);
    mpe.feedUmp(tmp, 2);
    const float pB = mpe.notePressure(2, 60);
    check(std::fabs(pA - 64.25f) < 1e-4f && std::fabs(pB - 64.75f) < 1e-4f && (pB - pA) > 0.49f,
          "Mpe::feedUmp preserves 32-bit poly pressure precision without 7-bit stepping");

    // Timbre center exact rest + sub-7-bit step.
    ump::encodePerNoteRegController(0, 1, 60, 74, ump::kCenter32, tmp);
    mpe.feedUmp(tmp, 2);
    check(mpe.noteTimbre(2, 60) == SLIDE_REST, "Mpe::feedUmp center timbre maps exactly to SLIDE_REST (64.0f)");

    const uint32_t timA = ump::normalizedToUnipolar32(0.5 + 0.001);
    const uint32_t timB = ump::normalizedToUnipolar32(0.5 + 0.003);
    ump::encodePerNoteAssignController(0, 1, 60, 74, timA, tmp);
    mpe.feedUmp(tmp, 2);
    const float tA = mpe.noteTimbre(2, 60);
    ump::encodePerNoteAssignController(0, 1, 60, 74, timB, tmp);
    mpe.feedUmp(tmp, 2);
    const float tB = mpe.noteTimbre(2, 60);
    check(tB > tA && (tB - tA) > 0.2f && (tB - tA) < 0.3f,
          "Mpe::feedUmp preserves 32-bit per-note timbre resolution");

    // Per-note independence across two simultaneously held notes.
    ump::encodeNoteOn(0, 2, 67, 50000, 0, 0, tmp);
    mpe.feedUmp(tmp, 2);
    ump::encodePerNotePitchBend(0, 2, 67, ump::semitonesToPitchBend32(-7.125, 48.0f), tmp);
    mpe.feedUmp(tmp, 2);
    check(std::fabs(mpe.noteBend(2, 60) - 0.0050f) < 1e-5f && std::fabs(mpe.noteBend(3, 67) + 7.125f) < 1e-4f,
          "Mpe::feedUmp keeps per-note pitch independent across member channels");

    // Engine::feedUmp integration smoke test.
    Studio st;
    st.prepare(48000.0, 128);
    st.setSong(std::string("{\"v\":4,\"bpm\":120,\"master\":60,\"tracks\":[{\"mode\":0,\"level\":80,\"midiCh\":1,"
               "\"patch\":{\"algo\":11,\"filter\":0,\"slop\":0,\"ops\":[{\"type\":\"OSC\",\"wave\":0,\"level\":60,"
               "\"env\":{\"a\":1,\"d\":100,\"s\":100,\"r\":200}}],\"mod\":[]},\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[]}]}],"
               "\"mix\":{\"limiter\":0,\"glue\":0,\"tape\":0,\"monoBass\":0,\"comp\":0},\"limits\":{}}"));
    std::vector<float> L(128, 0.f), R(128, 0.f);
    st.engine().process(L.data(), R.data(), nullptr, 128, nullptr, 0);
    ump::encodeNoteOn(0, 0, 60, 52000, 0, 0, tmp);
    check(st.engine().feedUmp(tmp, 2) == 2, "Engine::feedUmp accepts MIDI 2.0 Note On");
    ump::encodePerNotePitchBend(0, 0, 60, ump::semitonesToPitchBend32(0.05, 2.0f), tmp);
    check(st.engine().feedUmp(tmp, 2) == 2, "Engine::feedUmp accepts MIDI 2.0 Per-Note Pitch Bend");
    st.engine().process(L.data(), R.data(), nullptr, 128, nullptr, 0);
    float peak = 0.0f;
    for (float s : L) peak = std::max(peak, std::fabs(s));
    check(peak > 0.001f && std::isfinite(peak), "Engine::feedUmp produces finite audio output");
}

} // namespace

int main() {
    testAudioGraphAlignmentAndWorkgroups();
    testHwAccel();
    testMidi2UmpAndMpe();
    std::printf("\n%s (%d failures)\n", gFailures == 0 ? "PASS" : "FAIL", gFailures);
    return gFailures == 0 ? 0 : 1;
}
