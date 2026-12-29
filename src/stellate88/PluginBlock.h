// The host owns the channels and may give us fewer than the bus layout
// describes. Each slice borrows them only for the duration of render().
#pragma once
#include "Engine.h"
#include <algorithm>

namespace s88 {

struct PluginBlock {
    int base = 0, size = 0;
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
