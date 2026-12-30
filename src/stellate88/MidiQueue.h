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
            // No retriggers remain. Keep the earliest release of each note,
            // including note-on with velocity zero. Check the incoming event too.
            uint64_t released[64][2] {};
            uint64_t pedals = 0, allNotes = 0, allSound = 0;
            for (int j = 0; j <= count; ++j) {
                auto b = bytes(j == count ? next : events[j]);
                if (b.route() >= 64 || b.key >= 128) continue;
                const bool cc = (b.status & 0xf0) == 0xb0;
                auto& word = !cc ? released[b.route()][b.key / 64] :
                             b.pedal() ? pedals : b.key == 120 ? allSound : allNotes;
                const uint64_t bit = uint64_t(1) << (cc ? b.route() : b.key % 64);
                if (word & bit) {
                    if (j == count) return;
                    i = j;
                    break;
                }
                word |= bit;
            }
        }
        if (i < 0) {
            // Only distinct note releases and controllers remain.
            // A pedal-up stays independent of All Notes Off. With four ports
            // and sixteen channels a pair always exists in these queues.
            int seen[128] {};
            for (int j = 0; j < count; ++j) {
                auto b = bytes(events[j]);
                if (b.route() >= 64) continue;
                int& first = seen[2 * b.route() + b.pedal()];
                if (!first) { first = j + 1; continue; }
                i = first - 1;
                auto a = bytes(events[i]);
                if (!b.pedal() && (a.key != b.key || (a.status & 0xf0) == 0xb0 || (b.status & 0xf0) == 0xb0)) {
                    const bool silence = ((a.status & 0xf0) == 0xb0 && a.key == 120) ||
                                         ((b.status & 0xf0) == 0xb0 && b.key == 120);
                    b.status = uint8_t(0xb0 | (b.status & 15));
                    b.key = silence ? 120 : 123;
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
