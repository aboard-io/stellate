// The host owns the channels and may give us fewer than the bus layout
// describes. Each slice borrows them only for the duration of render().
#pragma once
#include "Engine.h"
#include <algorithm>

namespace s88 {

// Host callbacks may overlap. Each writes its own cell and exchanges only
// the index. processBlock is the sole publisher to the worker mailboxes.
template<class T>
class WorkgroupInbox {
public:
    void post(const T& value) {
        for (auto& cell : cells) {
            if (cell.busy.exchange(true, std::memory_order_acquire)) continue;
            cell.value = value;
            release(latest.exchange(&cell, std::memory_order_acq_rel));
            return;
        }
        // More simultaneous callbacks than cells: an overlapping writer
        // already owns the next update. Never wait on a render thread.
    }

    template<class Publish>
    void consume(Publish publish) {
        if (auto* cell = latest.exchange(nullptr, std::memory_order_acq_rel)) {
            publish(cell->value);
            release(cell);
        }
    }

private:
    struct Cell { std::atomic<bool> busy {false}; T value {}; };
    Cell cells[kMaxDagWorkers + 2];
    std::atomic<Cell*> latest {nullptr};
    static void release(Cell* cell) {
        if (!cell) return;
        cell->value = {};
        cell->busy.store(false, std::memory_order_release);
    }
};

// The host buffer is reusable. Only events in a later block need queue
// space. Keep a release count per MIDI key even if the queue or host fills.
class PluginMidi final : public Engine::MidiSink {
public:
    struct Output {
        virtual bool send(const Engine::MidiOut&, int frame) = 0;
    };

    void begin(Output& host, int frames, const int* delay) {
        output = &host;
        std::copy_n(delay, 4, portDelay);
        base = 0;
        now = end;
        end += uint64_t(frames);
        size_t keep = 0;
        for (size_t i = 0; i < size; ++i) {
            auto& p = pending[i];
            if (p.at >= end || !send(p)) pending[keep++] = p;
        }
        size = keep;
        if (owed) for (auto& key : releases) {
            if (key.last.at >= end) continue;
            while (key.count) {
                // Reserve newly freed queue entries before new traffic
                // can take them, even if the host stays full for many blocks.
                if (!send(key.last)) {
                    if (size == pending.size()) return;
                    pending[size++] = key.last;
                }
                --key.count;
                --owed;
            }
        }
    }

    int base = 0;
    void event(const Engine::MidiOut& e) override {
        const auto port = std::clamp(int(e.port) - 1, 0, 3);
        const Pending p {now + uint64_t(base) + uint64_t(e.offset) + uint64_t(portDelay[port]), e};
        if (p.at < end && send(p)) return;
        if (size < pending.size()) {
            pending[size++] = p;
            return;
        }
        const int status = e.b[0] & 0xf0;
        if (status == 0x80 || (status == 0x90 && !e.b[2])) {
            // All ports feed the same host MIDI bus. After saturation
            // release repeated strikes together at the last release time.
            auto& key = releases[(e.b[0] & 15) * 128 + (e.b[1] & 127)];
            if (!key.count || p.at >= key.last.at) key.last = p;
            ++key.count;
            ++owed;
        }
    }

private:
    struct Pending { uint64_t at = 0; Engine::MidiOut e; };
    struct Release { Pending last; uint64_t count = 0; };
    std::array<Pending, 16 * Engine::maxMidiOut> pending {};
    std::array<Release, 16 * 128> releases {};
    size_t size = 0;
    uint64_t now = 0, end = 0, owed = 0;
    Output* output = nullptr;
    int portDelay[4] {};
    bool send(const Pending& p) { return output->send(p.e, int(std::max(p.at, now) - now)); }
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
