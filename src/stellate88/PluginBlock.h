// The host owns the channels and may give us fewer than the bus layout
// describes. Each slice borrows them only for the duration of render().
#pragma once
#include "Engine.h"
#include <algorithm>

namespace s88 {

// JUCE calls post on audio threads, possibly overlapping. Workers pin the
// current cell until they leave. Only the control thread destroys handles.
template<class T>
class WorkgroupInbox {
public:
    bool post(const T& value) {
        for (auto& cell : cells) {
            State expected = Free;
            if (!cell.state.compare_exchange_strong(expected, Busy)) continue;
            cell.value = value;
            retire(latest.exchange(&cell));
            return true;
        }
        // No free cell between control ticks. Keep the last publication
        // rather than wait or release a handle on the audio thread.
        return false;
    }

    // A starting worker uses the same path as a notified one, even if
    // the host changed groups while the worker pool was stopped.
    const T* pin(size_t worker) {
        auto* cell = latest.load();
        pins[worker].store(cell);
        // Sequential consistency pairs this second look with reclaim's
        // scan after retirement. A replacement carries its own notification.
        if (latest.load() != cell) {
            leave(worker);
            return nullptr;
        }
        return cell ? &cell->value : nullptr;
    }
    void leave(size_t worker) { pins[worker].store(nullptr); }

    // The timer and shutdown serialize collection under studioLock.
    void reclaim() {
        for (auto& cell : cells) {
            if (cell.state.load() != Retired) continue;
            if (std::any_of(pins.begin(), pins.end(), [&](auto& p) { return p.load() == &cell; })) continue;
            cell.value = {};
            cell.state.store(Free);
        }
    }
    void clear() {
        retire(latest.exchange(nullptr));
        reclaim();
    }

private:
    enum State { Free, Busy, Retired };
    struct Cell { std::atomic<State> state {Free}; T value {}; };
    std::array<Cell, 256> cells {};
    std::atomic<Cell*> latest {nullptr};
    std::array<std::atomic<Cell*>, kMaxDagWorkers + 1> pins {};
    static void retire(Cell* cell) {
        if (cell) cell->state.store(Retired);
    }
};

// One min-heap for all ports and slices. Collect a whole host block before
// sending its events: a later call can still contribute an earlier frame.
class PluginMidi final : public Engine::MidiSink {
public:
    struct Output {
        virtual bool send(const Engine::MidiOut&, int frame) = 0;
    };

    void reset() {
        size = 0;
        base = 0;
        end = now = serial = 0;
        output = nullptr;
        for (auto& key : overflow) key.count = 0;
    }

    void begin(Output& host, int frames, const int* delay) {
        output = &host;
        std::copy_n(delay, 4, portDelay);
        base = 0;
        now = end;
        end += uint64_t(frames);
        drain(now); // Only overdue events are known to precede every new event.
    }
    void finish() {
        drain(end);
        output = nullptr;
    }

    int base = 0;
    void event(const Engine::MidiOut& e) override {
        const auto port = std::clamp(int(e.port) - 1, 0, 3);
        Pending p {now + uint64_t(base) + uint64_t(e.offset) + uint64_t(portDelay[port]), serial++, e};
        // Once full, discard incoming non-releases. Reserve as much space
        // again for individual note-offs, including zero-velocity note-ons.
        if (size >= ordinary && !p.off()) return;
        if (size < 2 * ordinary) {
            push(size++, p);
            return;
        }

        // Even after the release reserve fills, every channel/key has
        // one guaranteed heap entry. Keep both ends of a run: intermediate
        // offs repeat at the first time, the final off keeps its own time
        // so a queued strike in between cannot be left sounding.
        p.counted = true;
        auto& key = overflow[p.key()];
        if (!key.count++) {
            push(size++, p);
            return;
        }
        const auto& first = heap[key.index];
        if (key.count == 2) key.last = first;
        if (key.last.before(p)) key.last = p;
        if (p.before(first)) push(key.index, p);
    }

private:
    struct Pending {
        uint64_t at, order;
        Engine::MidiOut e;
        bool counted = false;
        bool off() const {
            const int status = e.b[0] & 0xf0;
            return status == 0x80 || (status == 0x90 && !e.b[2]);
        }
        size_t key() const { return size_t(e.b[0] & 15) * 128 + (e.b[1] & 127); }
        bool before(const Pending& other) const {
            if (at != other.at) return at < other.at;
            if (off() != other.off()) return off();
            return order < other.order;
        }
    };
    static constexpr size_t ordinary = 16 * Engine::maxMidiOut, keys = 16 * 128;
    struct Run { size_t index; uint64_t count; Pending last; };
    std::array<Run, keys> overflow {};
    std::array<Pending, 2 * ordinary + keys> heap {};
    size_t size = 0;
    uint64_t now = 0, end = 0, serial = 0;
    Output* output = nullptr;
    int portDelay[4] {};

    // Keep the index for decreasing the time of a counted release in O(log n).
    void put(size_t i, const Pending& p) {
        heap[i] = p;
        if (p.counted) overflow[p.key()].index = i;
    }
    void push(size_t i, const Pending& p) {
        while (i && p.before(heap[(i - 1) / 2])) {
            put(i, heap[(i - 1) / 2]);
            i = (i - 1) / 2;
        }
        put(i, p);
    }
    void replaceFront(const Pending& p) {
        size_t i = 0;
        while (2 * i + 1 < size) {
            size_t child = 2 * i + 1;
            if (child + 1 < size && heap[child + 1].before(heap[child])) ++child;
            if (!heap[child].before(p)) break;
            put(i, heap[child]);
            i = child;
        }
        put(i, p);
    }
    void drain(uint64_t until) {
        while (output && size && heap[0].at < until) {
            const auto& p = heap[0];
            if (!output->send(p.e, int(std::max(p.at, now) - now))) {
                output = nullptr; // No shorter event can pass this one.
                return;
            }
            if (p.counted) {
                auto& key = overflow[p.key()];
                if (--key.count) {
                    if (key.count == 1) replaceFront(key.last);
                    continue;
                }
            }
            if (--size) replaceFront(heap[size]);
        }
    }
};

struct PluginBlock {
    int base = 0, size = 0;
    double position16(bool playing, double position, double bpm, double rate) const {
        return playing ? position + base * bpmIn(bpm) / (15 * rate) : position;
    }
    const float* inL = nullptr;
    const float* inR = nullptr;
    float* left = nullptr;
    float* right = nullptr;
    float* tracks[2 * numTracks] {};
    bool hasTracks = false;
    const MidiEvent* events = nullptr;
    int count = 0;
};

// scratch has four channels of capacity frames. Events are the plugin's
// private, time-ordered copy. Their offsets become relative to the slice.
template<class Render>
void renderPluginBlocks(float* const* io, int channels, int inputs, const bool* enabled, int frames,
                        float* const* scratch, int capacity, MidiEvent* events, int count, Render render) {
    if (capacity <= 0) return;
    inputs = std::min(inputs, channels);
    int next = 0;
    for (int base = 0; base < frames;) {
        PluginBlock b;
        b.base = base;
        b.size = std::min(frames - base, capacity);
        // In-place input must survive writes to both main outputs.
        if (inputs > 0) {
            std::copy_n(io[0] + base, b.size, scratch[0]);
            std::copy_n(io[inputs > 1 ? 1 : 0] + base, b.size, scratch[1]);
            b.inL = scratch[0];
            b.inR = scratch[1];
        }
        b.left = channels > 0 ? io[0] + base : scratch[2];
        b.right = channels > 1 ? io[1] + base : scratch[3];
        int ch = 2;
        for (int t = 0; t < numTracks && ch + 1 < channels; ++t) {
            if (!enabled[t]) continue;
            b.tracks[t * 2] = io[ch++] + base;
            b.tracks[t * 2 + 1] = io[ch++] + base;
            b.hasTracks = true;
        }
        for (; ch < channels; ++ch) std::fill_n(io[ch] + base, b.size, 0.f);

        const int first = next;
        while (next < count && events[next].offset < base + b.size)
            events[next++].offset -= base;
        b.events = events ? events + first : nullptr;
        b.count = next - first;
        render(b);
        base += b.size;
    }
}

} // namespace s88
