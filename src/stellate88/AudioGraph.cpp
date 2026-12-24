#include "AudioGraph.h"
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

namespace s88 {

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
    stop();
#ifdef __EMSCRIPTEN__
    (void)numExtraWorkers;
    activeWorkers = 0;
#else
    const int n = std::clamp(numExtraWorkers, 0, kMaxDagWorkers);
    if (n <= 0) { activeWorkers = 0; return; }
    quit.store(false, std::memory_order_release);
    activeWorkers = n;
    workers.reserve(size_t(n));
    for (int w = 1; w <= n; ++w) {
        workers.emplace_back([this, w]() { workerLoop(w); });
    }
#endif
}

void AudioGraph::stop() {
#ifndef __EMSCRIPTEN__
    if (!workers.empty()) {
        quit.store(true, std::memory_order_release);
        epoch.fetch_add(1, std::memory_order_release);
        for (auto& th : workers) if (th.joinable()) th.join();
        workers.clear();
    }
#endif
    activeWorkers = 0;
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
    uint64_t seen = epoch.load(std::memory_order_acquire);
    while (!quit.load(std::memory_order_acquire)) {
        int spins = 0;
        while (epoch.load(std::memory_order_acquire) == seen) {
            if (quit.load(std::memory_order_acquire)) return;
            if (++spins < 512) {
                s88CpuRelax();
            } else if (spins < 1024) {
                std::this_thread::yield();
            } else {
                std::this_thread::sleep_for(std::chrono::microseconds(50));
            }
        }
        seen = epoch.load(std::memory_order_acquire);
        if (quit.load(std::memory_order_acquire)) return;
        for (;;) {
            const int idx = take();
            if (idx < 0) break;
            const DagTask& t = taskBuf[size_t(idx)];
            if (t.fn) t.fn(t.ctx, t.nodeIndex, workerIndex);
            doneCount.fetch_add(1, std::memory_order_release);
        }
    }
#endif
}

void AudioGraph::dispatch(const DagTask* tasks, int count) {
    if (!tasks || count <= 0) return;
#ifdef __EMSCRIPTEN__
    for (int i = 0; i < count; ++i) {
        if (tasks[i].fn) tasks[i].fn(tasks[i].ctx, tasks[i].nodeIndex, 0);
    }
#else
    if (activeWorkers <= 0 || count == 1) {
        for (int i = 0; i < count; ++i) {
            if (tasks[i].fn) tasks[i].fn(tasks[i].ctx, tasks[i].nodeIndex, 0);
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
