// Exercise the AU ingress without requiring a registered component.
#include "detail/auv2/incoming.h"
#include <array>
#include <iostream>
#include <thread>

int main() {
    struct Event { unsigned producer, number; };
    Clap::AUv2::Incoming<Event, 64> queue;
    for (unsigned i = 0; i < 64; ++i)
        if (!queue.push({0, i})) return 1;
    if (queue.push({0, 64})) return 1;
    bool good = true;
    unsigned next = 0;
    queue.drain([&](Event e) { if (e.number != next++) good = false; });
    if (!good || next != 64) return 1;

    // A full queue must report failure without losing an accepted value.
    constexpr unsigned total = 100000;
    std::array<std::thread, 3> producers;
    std::array<unsigned, 3> seen{};
    std::atomic<unsigned> finished{0};
    for (unsigned id = 0; id < producers.size(); ++id)
        producers[id] = std::thread([&, id] {
            for (unsigned i = 0; i < total; ++i)
                while (!queue.push({id, i})) std::this_thread::yield();
            ++finished;
        });
    auto read = [&](Event e) {
        if (e.producer >= seen.size() || seen[e.producer]++ != e.number) good = false;
    };
    while (finished.load() != producers.size()) queue.drain(read);
    for (auto &p : producers) p.join();
    queue.drain(read);
    for (auto n : seen) if (n != total) return 1;
    if (!good) return 1;
    std::cout << "300000 events delivered in producer order\n";
}
