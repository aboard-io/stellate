#include "AudioGraph.h"
#include "Antialias.h"
#include <algorithm>
#include <chrono>

#if defined(__x86_64__) || defined(_M_X64) || defined(__i386__)
#include <immintrin.h>
static inline void s88CpuRelax() { _mm_pause(); }
#elif defined(__aarch64__) || defined(__arm__)
static inline void s88CpuRelax() { asm volatile("yield" ::: "memory"); }
#else
static inline void s88CpuRelax() { std::this_thread::yield(); }
#endif

#if defined(__APPLE__) && !defined(__EMSCRIPTEN__)
#include <mach/mach.h>
#include <mach/mach_time.h>
#include <mach/thread_policy.h>
#include <pthread.h>
#include <pthread/qos.h>
#if __has_include(<os/workgroup.h>) && __has_builtin(__builtin_available)
#include <os/workgroup.h>
#define S88_HAS_OS_WORKGROUP 1
#endif
#endif

namespace s88 {

namespace {

bool applyAppleWorkerRealtimePolicy(bool withTimeConstraint) {
#if defined(__APPLE__) && !defined(__EMSCRIPTEN__)
    const int qosRc = pthread_set_qos_class_self_np(QOS_CLASS_USER_INTERACTIVE, 0);
    if (withTimeConstraint) {
        mach_timebase_info_data_t tb {};
        if (mach_timebase_info(&tb) == KERN_SUCCESS && tb.numer > 0 && tb.denom > 0) {
            const double nsToAbs = double(tb.denom) / double(tb.numer);
            thread_time_constraint_policy_data_t policy {};
            policy.period = uint32_t(2666667.0 * nsToAbs);      // ~128 frames @ 48 kHz
            policy.computation = uint32_t(1000000.0 * nsToAbs); // 1.0 ms nominal compute budget
            policy.constraint = uint32_t(2000000.0 * nsToAbs);  // 2.0 ms deadline
            policy.preemptible = 1;
            const thread_t self = pthread_mach_thread_np(pthread_self());
            (void)thread_policy_set(self, THREAD_TIME_CONSTRAINT_POLICY,
                                    reinterpret_cast<thread_policy_t>(&policy),
                                    THREAD_TIME_CONSTRAINT_POLICY_COUNT);
        }
    }
    return qosRc == 0;
#else
    (void)withTimeConstraint;
    return false;
#endif
}

void* retainWorkgroupHandle(void* handle) {
#if defined(S88_HAS_OS_WORKGROUP)
    if (handle != nullptr) {
        if (__builtin_available(macOS 11.0, iOS 14.0, *)) {
            return os_retain(reinterpret_cast<os_workgroup_t>(handle));
        }
    }
#endif
    return handle;
}

void releaseWorkgroupHandle(void* handle) {
#if defined(S88_HAS_OS_WORKGROUP)
    if (handle != nullptr) {
        if (__builtin_available(macOS 11.0, iOS 14.0, *)) {
            os_release(reinterpret_cast<os_workgroup_t>(handle));
        }
    }
#else
    (void)handle;
#endif
}

} // namespace

DagLevelPlan DagLevelPlan::build(int numNodes, const std::vector<DagEdge>& edges) {
    DagLevelPlan plan;
    if (numNodes <= 0) return plan;
    const size_t nNodes = static_cast<size_t>(numNodes);
    std::vector<int> indeg(nNodes, 0);
    std::vector<std::vector<int>> adj(nNodes);
    for (const auto& e : edges) {
        if (e.from < 0 || e.from >= numNodes || e.to < 0 || e.to >= numNodes || e.from == e.to) continue;
        adj[size_t(e.from)].push_back(e.to);
        ++indeg[size_t(e.to)];
    }
    int visited = 0;
    std::vector<int> cur;
    for (int i = 0; i < numNodes; ++i) if (indeg[size_t(i)] == 0) cur.push_back(i);
    while (!cur.empty()) {
        std::vector<int> nxt;
        for (int u : cur) {
            ++visited;
            for (int v : adj[size_t(u)]) {
                if (--indeg[size_t(v)] == 0) nxt.push_back(v);
            }
        }
        plan.levels.push_back(std::move(cur));
        cur = std::move(nxt);
    }
    if (visited < numNodes) {
        plan.hasCycle = true;
        // Fallback: append remaining cyclic nodes in deterministic order so nothing hangs.
        std::vector<int> rem;
        for (int i = 0; i < numNodes; ++i) if (indeg[size_t(i)] > 0) rem.push_back(i);
        if (!rem.empty()) plan.levels.push_back(std::move(rem));
    }
    return plan;
}

AudioGraph::AudioGraph() = default;

AudioGraph::~AudioGraph() {
    stop();
}

void AudioGraph::start(int numExtraWorkers) {
    const std::lock_guard<std::mutex> lock(workgroupMutex);
    stopWorkers();
#ifdef __EMSCRIPTEN__
    (void)numExtraWorkers;
    activeWorkers = 0;
#else
    const int n = std::clamp(numExtraWorkers, 0, kMaxDagWorkers);
    if (n <= 0) { activeWorkers = 0; return; }
    for (auto& ws : workerStates) {
        ws.tasksCompleted.store(0, std::memory_order_relaxed);
        ws.workgroupJoined.store(false, std::memory_order_relaxed);
        ws.realtimeConfigured.store(false, std::memory_order_relaxed);
        ws.localEpoch = 0;
        ws.localWorkgroupGen = 0;
    }
    quit.store(false, std::memory_order_release);
    activeWorkers.store(n, std::memory_order_release);
    publishWorkgroup();
    workers.reserve(size_t(n));
    for (int w = 1; w <= n; ++w) {
        workers.emplace_back([this, w]() { workerLoop(w); });
    }
#endif
}

void AudioGraph::stop() {
    const std::lock_guard<std::mutex> lock(workgroupMutex);
    stopWorkers();
    currentWorkgroup.handle.reset();
}

void AudioGraph::stopWorkers() {
    activeWorkers.store(0, std::memory_order_release);
#ifndef __EMSCRIPTEN__
    if (!workers.empty()) {
        quit.store(true, std::memory_order_release);
        epoch.fetch_add(1, std::memory_order_release);
        for (auto& th : workers) if (th.joinable()) th.join();
        workers.clear();
    }
#endif
    for (auto& group : groups) group.clear();
}

void AudioGraph::setAudioWorkgroup(void* osWorkgroup) {
    const std::lock_guard<std::mutex> lock(workgroupMutex);
    if (currentWorkgroup.handle.get() == osWorkgroup) return;
    if (!osWorkgroup) currentWorkgroup.handle.reset();
    else currentWorkgroup.handle.reset(retainWorkgroupHandle(osWorkgroup), releaseWorkgroupHandle);
    publishWorkgroup();
}

void* AudioGraph::audioWorkgroup() const {
    const std::lock_guard<std::mutex> lock(workgroupMutex);
    return currentWorkgroup.handle.get();
}

void AudioGraph::setAudioWorkgroupSync(WorkgroupSyncFn fn, void* ctx) {
    const std::lock_guard<std::mutex> lock(workgroupMutex);
    const bool replacing = currentWorkgroup.sync != nullptr;
    currentWorkgroup.sync = fn;
    currentWorkgroup.ctx = ctx;
    const auto generation = publishWorkgroup();
    // Only the control thread waits. The old callback may be in progress,
    // even if it ultimately reports an unsuccessful join.
    if (replacing) for (int w = 1; w <= workerCount(); ++w)
        while (workerStates[size_t(w)].localWorkgroupGen.load(std::memory_order_acquire) < generation)
            std::this_thread::yield();
}

uint64_t AudioGraph::publishWorkgroup() {
    for (int w = 1; w <= workerCount(); ++w) groups[size_t(w)].publish(currentWorkgroup);
    const auto generation = workgroupGen.fetch_add(1, std::memory_order_release) + 1;
    epoch.fetch_add(1, std::memory_order_release);
    return generation;
}

void AudioGraph::notifyAudioWorkgroupChanged() {
    workgroupGen.fetch_add(1, std::memory_order_release);
    epoch.fetch_add(1, std::memory_order_release);
}

void AudioGraph::setRealtimeTimeConstraint(bool enable) {
    useTimeConstraint.store(enable, std::memory_order_relaxed);
}

uint64_t AudioGraph::workerTasksCompleted(int workerIndex) const {
    if (workerIndex < 0 || workerIndex > kMaxDagWorkers) return 0;
    return workerStates[size_t(workerIndex)].tasksCompleted.load(std::memory_order_acquire);
}

bool AudioGraph::workerJoinedWorkgroup(int workerIndex) const {
    if (workerIndex < 0 || workerIndex > kMaxDagWorkers) return false;
    return workerStates[size_t(workerIndex)].workgroupJoined.load(std::memory_order_acquire);
}

bool AudioGraph::workerRealtimeConfigured(int workerIndex) const {
    if (workerIndex < 0 || workerIndex > kMaxDagWorkers) return false;
    return workerStates[size_t(workerIndex)].realtimeConfigured.load(std::memory_order_acquire);
}

const void* AudioGraph::workerStateAddress(int workerIndex) const {
    if (workerIndex < 0 || workerIndex > kMaxDagWorkers) return nullptr;
    return &workerStates[size_t(workerIndex)];
}

// the next task of this turn, or -1
int AudioGraph::take() {
    uint64_t v = ticket.load(std::memory_order_acquire);
    while ((v & 0xFFFF) < ((v >> 16) & 0xFFFF))
        if (ticket.compare_exchange_weak(v, v + 1, std::memory_order_acq_rel, std::memory_order_acquire)) return int(v & 0xFFFF);
    return -1;
}

void AudioGraph::workerLoop(int workerIndex) {
#ifdef __EMSCRIPTEN__
    (void)workerIndex;
#else
    const isd::FlushDenormals ftz;
    WorkerState& state = workerStates[size_t(workerIndex)];
    state.realtimeConfigured.store(applyAppleWorkerRealtimePolicy(useTimeConstraint.load(std::memory_order_relaxed)),
                                   std::memory_order_release);

    WorkgroupSyncFn activeSyncFn = nullptr;
    void* activeSyncCtx = nullptr;
#if defined(S88_HAS_OS_WORKGROUP)
    void* joinedWg = nullptr;
    os_workgroup_join_token_s wgToken {};
    bool hasOsToken = false;
#endif

    auto leaveCurrentWorkgroup = [&]() {
#if defined(S88_HAS_OS_WORKGROUP)
        if (hasOsToken && joinedWg != nullptr) {
            if (__builtin_available(macOS 11.0, iOS 14.0, *)) {
                (void)os_workgroup_leave(reinterpret_cast<os_workgroup_t>(joinedWg), &wgToken);
            }
            hasOsToken = false;
        }
        joinedWg = nullptr;
#endif
        if (activeSyncFn != nullptr) {
            (void)activeSyncFn(activeSyncCtx, workerIndex, true);
            activeSyncFn = nullptr;
        }
        state.workgroupJoined.store(false, std::memory_order_release);
    };

    auto syncWorkgroup = [&](uint64_t gen) {
        // Leave before returning the previous handle to the control thread.
        leaveCurrentWorkgroup();
        const auto& next = groups[size_t(workerIndex)].read();
        bool joined = false;
#if defined(S88_HAS_OS_WORKGROUP)
        if (auto* nextWg = next.handle.get()) {
            if (__builtin_available(macOS 11.0, iOS 14.0, *)) {
                if (os_workgroup_join(reinterpret_cast<os_workgroup_t>(nextWg), &wgToken) == 0) {
                    joinedWg = nextWg;
                    hasOsToken = true;
                    joined = true;
                }
            }
        }
#endif
        if (!joined && next.sync && next.sync(next.ctx, workerIndex, false)) {
            activeSyncFn = next.sync;
            activeSyncCtx = next.ctx;
            joined = true;
        }
        state.workgroupJoined.store(joined, std::memory_order_release);
        state.localWorkgroupGen.store(gen, std::memory_order_release);
    };

    uint64_t seen = epoch.load(std::memory_order_acquire);
    if (quit.load(std::memory_order_acquire)) return;
    syncWorkgroup(workgroupGen.load(std::memory_order_acquire));
    state.localEpoch = seen;
    while (!quit.load(std::memory_order_acquire)) {
        int spins = 0;
        while (epoch.load(std::memory_order_acquire) == seen) {
            if (quit.load(std::memory_order_acquire)) {
                leaveCurrentWorkgroup();
                return;
            }
            if (++spins < 512) {
                s88CpuRelax();
            } else if (spins < 1024) {
                std::this_thread::yield();
            } else {
                std::this_thread::sleep_for(std::chrono::microseconds(50));
            }
        }
        seen = epoch.load(std::memory_order_acquire);
        state.localEpoch = seen;
        if (quit.load(std::memory_order_acquire)) break;

        const uint64_t wgGen = workgroupGen.load(std::memory_order_acquire);
        if (wgGen != state.localWorkgroupGen.load(std::memory_order_relaxed)) {
            syncWorkgroup(wgGen);
        }

        for (;;) {
            const int idx = take();
            if (idx < 0) break;
            const DagTask& t = taskBuf[size_t(idx)];
            if (t.fn) t.fn(t.ctx, t.nodeIndex, workerIndex);
            state.tasksCompleted.fetch_add(1, std::memory_order_relaxed);
            doneCount.fetch_add(1, std::memory_order_release);
        }
    }
    leaveCurrentWorkgroup();
#endif
}

void AudioGraph::dispatch(const DagTask* tasks, int count) {
    if (!tasks || count <= 0) return;
#ifdef __EMSCRIPTEN__
    for (int i = 0; i < count; ++i) {
        if (tasks[i].fn) tasks[i].fn(tasks[i].ctx, tasks[i].nodeIndex, 0);
        workerStates[0].tasksCompleted.fetch_add(1, std::memory_order_relaxed);
    }
#else
    if (workerCount() <= 0 || count == 1) {
        for (int i = 0; i < count; ++i) {
            if (tasks[i].fn) tasks[i].fn(tasks[i].ctx, tasks[i].nodeIndex, 0);
            workerStates[0].tasksCompleted.fetch_add(1, std::memory_order_relaxed);
        }
        return;
    }
    int offset = 0;
    while (offset < count) {
        const int chunk = std::min(count - offset, kMaxDagNodes);
        for (int i = 0; i < chunk; ++i) taskBuf[size_t(i)] = tasks[offset + i];
        doneCount.store(0, std::memory_order_relaxed); // (every task of the last turn is done, so nothing adds to it now)
        const uint64_t turn = (ticket.load(std::memory_order_relaxed) >> 32) + 1;
        ticket.store(turn << 32 | uint64_t(chunk) << 16, std::memory_order_release);
        epoch.fetch_add(1, std::memory_order_release);

        // Calling thread participates as worker 0 so single-core or busy systems stay responsive.
        for (;;) {
            const int idx = take();
            if (idx < 0) break;
            const DagTask& t = taskBuf[size_t(idx)];
            if (t.fn) t.fn(t.ctx, t.nodeIndex, 0);
            workerStates[0].tasksCompleted.fetch_add(1, std::memory_order_relaxed);
            doneCount.fetch_add(1, std::memory_order_release);
        }
        while (doneCount.load(std::memory_order_acquire) < chunk) {
            s88CpuRelax();
        }
        offset += chunk;
    }
#endif
}

void AudioGraph::dispatchPlan(const DagLevelPlan& plan, DagTaskFn fn, void* ctx) {
    if (!fn) return;
    std::array<DagTask, kMaxDagNodes> batch {};
    for (const auto& level : plan.levels) {
        int pos = 0;
        const int total = int(level.size());
        while (pos < total) {
            const int n = std::min(total - pos, kMaxDagNodes);
            for (int i = 0; i < n; ++i) {
                batch[size_t(i)] = { fn, ctx, level[size_t(pos + i)] };
            }
            dispatch(batch.data(), n);
            pos += n;
        }
    }
}

} // namespace s88
