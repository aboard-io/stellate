// Lock-free real-time multithreaded DAG worker pool for parallel track processing
// (clean single-threaded fallback on __EMSCRIPTEN__), plus full-graph PDC alignment
// and Low Latency Mode bypass helpers (pure C++17, JUCE-free).
#pragma once
#include "Pdc.h"
#include <array>
#include <atomic>
#include <cstddef>
#include <cstdint>
#include <mutex>
#include <memory>
#include <thread>
#include <vector>

namespace s88 {

constexpr int kMaxDagNodes = 64;
constexpr int kMaxDagWorkers = 8;
constexpr size_t kCacheLineBytes = 128; // Apple Silicon L1/SLC coherency granule (also covers x86 64-byte pairs)

using DagTaskFn = void (*)(void* ctx, int nodeIndex, int workerIndex);
using WorkgroupSyncFn = bool (*)(void* ctx, int workerIndex, bool leaving);

// One publisher and one worker. Each owns a slot, exchanging it with
// the middle slot only. The reader keeps its reference until the next
// read, even if the publisher replaces a pending update many times.
template<class T>
class WorkgroupMailbox {
public:
    void publish(const T& value) {
        slots[writer] = value;
        writer = middle.exchange(writer | dirty, std::memory_order_acq_rel) & ~dirty;
    }
    // Publisher only, after the reader has stopped.
    void clear() { for (auto& slot : slots) slot = {}; }
    const T& read() {
        if (middle.load(std::memory_order_acquire) & dirty)
            reader = middle.exchange(reader, std::memory_order_acq_rel) & ~dirty;
        return slots[reader];
    }
private:
    static constexpr unsigned dirty = 4;
    T slots[3] {};
    unsigned writer = 0, reader = 1;
    std::atomic<unsigned> middle { 2 };
};

struct DagTask {
    DagTaskFn fn = nullptr;
    void* ctx = nullptr;
    int nodeIndex = 0;
};

struct alignas(kCacheLineBytes) WorkerState {
    std::atomic<uint64_t> tasksCompleted { 0 };
    std::atomic<bool> workgroupJoined { false };
    std::atomic<bool> realtimeConfigured { false };
    uint64_t localEpoch = 0;
    std::atomic<uint64_t> localWorkgroupGen { 0 };
};
static_assert(alignof(WorkerState) == kCacheLineBytes, "WorkerState must be 128-byte aligned");
static_assert(sizeof(WorkerState) % kCacheLineBytes == 0, "WorkerState must occupy whole 128-byte cache lines");

struct DagEdge {
    int from = 0;
    int to = 0;
};

struct DagLevelPlan {
    std::vector<std::vector<int>> levels;
    bool hasCycle = false;

    static DagLevelPlan build(int numNodes, const std::vector<DagEdge>& edges);
};

// Low Latency Mode: bypass high-latency inserts/plugins on armed tracks during live tracking.
inline bool shouldBypassForLowLatency(bool trackArmed, bool lowLatencyOn,
                                      int latencySamples, int limitSamples) {
    return lowLatencyOn && trackArmed && latencySamples > limitSamples;
}

// Lock-free worker pool: the audio thread never locks a mutex, never allocates,
// and never notifies a condition variable. Workers wait on an atomic epoch with
// brief spin-pause followed by short yield/sleep when completely idle.
class AudioGraph {
public:
    AudioGraph();
    ~AudioGraph();
    AudioGraph(const AudioGraph&) = delete;
    AudioGraph& operator=(const AudioGraph&) = delete;

    // Configures worker thread count (called off the audio thread).
    // 0 = pure single-threaded execution on calling thread.
    // On __EMSCRIPTEN__, always stays 0.
    void start(int numExtraWorkers);
    void stop();

    // Attaches or clears an Apple CoreAudio os_workgroup_t handle (void* to avoid leaking Apple headers).
    // Off the audio thread only. Safe no-op on non-Apple / __EMSCRIPTEN__.
    void setAudioWorkgroup(void* osWorkgroup);
    void* audioWorkgroup() const;

    // Optional platform bridge (e.g. JUCE AudioWorkgroup join/leave via public WorkgroupToken API).
    // Called only on worker threads when starting, stopping, or after notifyAudioWorkgroupChanged().
    // Control thread. On return no worker can still use the previous context.
    void setAudioWorkgroupSync(WorkgroupSyncFn fn, void* ctx);
    void notifyAudioWorkgroupChanged();

    // Controls optional Mach THREAD_TIME_CONSTRAINT_POLICY hint on Apple worker threads (default: true).
    void setRealtimeTimeConstraint(bool enable);
    bool realtimeTimeConstraint() const { return useTimeConstraint.load(std::memory_order_relaxed); }

    int workerCount() const { return activeWorkers; }
    uint64_t workerTasksCompleted(int workerIndex) const;
    bool workerJoinedWorkgroup(int workerIndex) const;
    bool workerRealtimeConfigured(int workerIndex) const;

    // Alignment inspection helpers (for diagnostics and hardware-alignment tests).
    const void* workerStateAddress(int workerIndex) const;
    const void* epochAddress() const { return &epoch; }
    const void* ticketAddress() const { return &ticket; }
    const void* doneCountAddress() const { return &doneCount; }

    // Runs `count` independent tasks across worker pool + calling thread (workerIndex 0).
    // Blocks the calling thread only until all `count` tasks finish.
    // Zero allocations, zero mutexes, deterministic task execution.
    void dispatch(const DagTask* tasks, int count);

    // Executes a topologically levelled DAG plan: nodes within each level run in parallel,
    // levels execute strictly in order.
    void dispatchPlan(const DagLevelPlan& plan, DagTaskFn fn, void* ctx);

private:
    void workerLoop(int workerIndex);
    int take();

    std::atomic<int> activeWorkers { 0 };
    std::atomic<bool> useTimeConstraint { true };
    alignas(kCacheLineBytes) std::atomic<bool> quit { false };
    alignas(kCacheLineBytes) std::atomic<uint64_t> epoch { 0 };
    alignas(kCacheLineBytes) std::atomic<uint64_t> ticket { 0 }; // turn << 32 | how many tasks << 16 | the next one: taken together, so a worker late from the last turn takes a task of this one or none
    alignas(kCacheLineBytes) std::atomic<int> doneCount { 0 };
    alignas(kCacheLineBytes) std::atomic<uint64_t> workgroupGen { 0 };
    alignas(kCacheLineBytes) std::array<WorkerState, kMaxDagWorkers + 1> workerStates {};
    alignas(kCacheLineBytes) std::array<DagTask, kMaxDagNodes> taskBuf {};

    // Control-plane state (never touched by dispatch() on the audio thread).
    mutable std::mutex workgroupMutex;
    struct Workgroup {
        std::shared_ptr<void> handle; // only copied or destroyed by the publisher
        WorkgroupSyncFn sync = nullptr;
        void* ctx = nullptr;
    } currentWorkgroup;
    std::array<WorkgroupMailbox<Workgroup>, kMaxDagWorkers + 1> groups;
    void stopWorkers();
    uint64_t publishWorkgroup();
    std::vector<std::thread> workers;
};

} // namespace s88
