// Exercise the AU ingress without requiring a registered component.
#include "detail/auv2/incoming.h"
#include "detail/auv2/scheduled.h"
#include <array>
#include <iostream>
#include <thread>
#include <memory>
#include "detail/shared/fixedqueue.h"

int main() {
    struct Adapter {
        Clap::AUv2::Change events[3];
        int n = 0;
        void addParameterEvent(unsigned id, double v, unsigned offset) {
            events[n++] = {id, float(v), offset};
        }
    } adapter;
    AudioUnitParameterEvent e{};
    e.parameter = 123;
    e.eventType = kParameterEvent_Immediate;
    e.eventValues.immediate = {3, .25f};
    Clap::AUv2::Change c;
    if (Clap::AUv2::decode(e, c)) return 2;
    Clap::AUv2::apply(c, adapter, 64);
    e.eventType = kParameterEvent_Ramped;
    e.eventValues.ramp = {-16, 64, 0, 1};
    if (Clap::AUv2::decode(e, c)) return 2;
    Clap::AUv2::apply(c, adapter, 64);
    auto *v = adapter.events;
    if (adapter.n != 3 || v[0].id != 123 || v[0].offset != 3 || v[0].value != .25f ||
        v[1].offset || v[1].value != .25f || v[2].offset != 48 || v[2].value != 1) return 2;
    e.eventValues.ramp.endValue = NAN;
    if (!Clap::AUv2::decode(e, c)) return 2;

    struct Event { unsigned producer, number; };
    Clap::AUv2::Incoming<Event, 64> queue;
    for (unsigned i = 0; i < 64; ++i)
        if (!queue.push({0, i})) return 1;
    if (queue.push({0, 64})) return 1;
    bool good = true;
    unsigned next = 0;
    queue.drain([&](Event e) { if (e.number != next++) good = false; });
    if (!good || next != 64) return 1;

    ClapWrapper::detail::shared::fixedqueue<unsigned, 4> output;
    for (unsigned i = 0; i < 3; ++i) if (!output.tryPush(i)) return 1;
    if (!output.full() || output.tryPush(3)) return 1;
    for (unsigned i = 0, v; i < 3; ++i) if (!output.pop(v) || v != i) return 1;

    // Stall one writer exactly between reservation and publication.
    struct Pause {
        std::atomic<bool> *waiting = nullptr, *resume = nullptr;
        void operator=(const Pause &p) {
            if (p.waiting) {
                *p.waiting = true;
                while (!*p.resume) std::this_thread::yield();
            }
        }
    };
    Clap::AUv2::Incoming<Pause, 2> race;
    std::atomic<bool> waiting{false}, resume{false};
    std::thread slow([&] { race.push({&waiting, &resume}); });
    while (!waiting) std::this_thread::yield();
    unsigned delivered = 0;
    race.push({});
    race.drain([&](const Pause &) { ++delivered; });
    resume = true;
    slow.join();
    if (delivered != 1) return 1;
    race.drain([&](const Pause &) { ++delivered; });
    if (delivered != 2) return 1;

    // Even if the reader never runs, this queue cannot fill.
    auto shared = std::make_unique<Clap::AUv2::Incoming<Event, 32768>>();
    std::atomic<bool> failed{false};
    constexpr unsigned total = 10000;
    for (int round = 0; round < 10; ++round) {
    std::array<std::thread, 3> producers;
    std::array<unsigned, 3> seen{};
    std::atomic<unsigned> finished{0};
    for (unsigned id = 0; id < producers.size(); ++id)
        producers[id] = std::thread([&, id] {
            for (unsigned i = 0; i < total; ++i)
                if (!shared->push({id, i})) failed = true;
            ++finished;
        });
    auto read = [&](Event e) {
        if (e.producer >= seen.size() || seen[e.producer]++ != e.number) good = false;
    };
    while (finished.load() != producers.size()) shared->drain(read);
    for (auto &p : producers) p.join();
    shared->drain(read);
    for (auto n : seen) if (n != total) return 1;
    if (!good) return 1;
    }
    if (failed) return 1;
    std::cout << "300000 events delivered in producer order\n";
}
