// Lock-free real-time multithreaded DAG worker pool for parallel track processing
// (clean single-threaded fallback on __EMSCRIPTEN__), plus full-graph PDC alignment
// and Low Latency Mode bypass helpers (pure C++17, JUCE-free).
#pragma once
#include "Pdc.h"
#include <array>
#include <atomic>
#include <cstdint>
#include <thread>
#include <vector>

namespace s88 {

constexpr int kMaxDagNodes = 64;
constexpr int kMaxDagWorkers = 8;

using DagTaskFn = void (*)(void* ctx, int nodeIndex, int workerIndex);

struct DagTask {
    DagTaskFn fn = nullptr;
    void* ctx = nullptr;
    int nodeIndex = 0;
};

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

    int workerCount() const { return activeWorkers; }

    // Runs `count` independent tasks across worker pool + calling thread (workerIndex 0).
    // Blocks the calling thread only until all `count` tasks finish.
    // Zero allocations, zero mutexes, deterministic task execution.
    void dispatch(const DagTask* tasks, int count);

    // Executes a topologically levelled DAG plan: nodes within each level run in parallel,
    // levels execute strictly in order.
    void dispatchPlan(const DagLevelPlan& plan, DagTaskFn fn, void* ctx);

private:
    void workerLoop(int workerIndex);

    int activeWorkers = 0;
    std::atomic<bool> quit { false };
    std::atomic<uint64_t> epoch { 0 };
    std::atomic<uint64_t> ticket { 0 }; // turn << 32 | how many tasks << 16 | the next one: taken together, so a worker late from the last turn takes a task of this one or none
    int take();
    std::atomic<int> doneCount { 0 };
    std::array<DagTask, kMaxDagNodes> taskBuf {};
    std::vector<std::thread> workers;
};

} // namespace s88
