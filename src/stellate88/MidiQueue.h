#pragma once
#include <cstddef>
#include <cstdint>

namespace s88 {
struct MidiBytes {
    uint8_t &status, &key, &value;
    unsigned port = 0;
    unsigned route() const { return port * 16 + (status & 15); }
    bool pedal() const { return (status & 0xf0) == 0xb0 && key == 64 && value < 64; }
    bool release() const {
        const unsigned type = status & 0xf0;
        return type == 0x80 || (type == 0x90 && !value) || pedal() ||
               (type == 0xb0 && (key == 120 || key == 123));
    }
};

// Keep arrival order (including retriggers at one sample). On overflow
// discard the newest non-release. Work and storage are bounded by the block.
template<class Event, std::size_t N, class Bytes>
void queueMidi(Event (&events)[N], int& count, Event next, Bytes bytes) {
    if (count == int(N)) {
        if (!bytes(next).release()) return;
        int i = count - 1;
        while (i >= 0 && bytes(events[i]).release()) --i;
        if (i < 0) {
            // Only releases remain. Combine two on one port and channel.
            // A pedal-up stays independent of All Notes Off. With four ports
            // and sixteen channels a pair always exists in these queues.
            int seen[128] {};
            for (int j = 0; j < count; ++j) {
                auto b = bytes(events[j]);
                int& first = seen[2 * b.route() + b.pedal()];
                if (!first) { first = j + 1; continue; }
                i = first - 1;
                auto a = bytes(events[i]);
                if (!b.pedal() && (a.key != b.key || (a.status & 0xf0) == 0xb0 || (b.status & 0xf0) == 0xb0)) {
                    b.status = uint8_t(0xb0 | (b.status & 15));
                    b.key = 123;
                    b.value = 0;
                }
                break;
            }
            if (i < 0) return;
        }
        for (; i + 1 < count; ++i) events[i] = events[i+1];
        --count;
    }
    events[count++] = next;
}
template<class Event, std::size_t N>
void queueExternal(Event (&events)[N], int& count, Event next) {
    queueMidi(events, count, next, [](Event& e) { return MidiBytes{e.status, e.d1, e.d2}; });
}
}
