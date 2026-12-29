// The caller may have denormals enabled when it starts the pool.
#include "../src/stellate88/AudioGraph.h"
#include <cassert>
#include <chrono>
#include <limits>

int main() {
    s88::AudioGraph graph;
    graph.start(1);
    std::atomic<int> result{0};
    s88::DagTask tasks[8];
    for (auto& task : tasks) task = { [](void* ctx, int, int worker) {
        if (!worker) { std::this_thread::sleep_for(std::chrono::milliseconds(1)); return; }
        volatile float x = std::numeric_limits<float>::min();
        volatile float y = x * .5f;
        static_cast<std::atomic<int>*>(ctx)->store(y == 0 ? 1 : -1);
    }, &result };
    // The first dispatch can precede the worker entering its loop.
    for (int i = 0; i < 16 && !result; ++i) graph.dispatch(tasks, 8);
    assert(result != 0);
    assert(result == 1);
}
