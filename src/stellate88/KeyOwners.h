// Whose one key is, on an instrument that has a single key for each note: other gear (MidiOut.cpp) or another maker's plug-in
// (ExternalSlots.cpp). It is let go when nobody has it any more. It is kept here and not read off the voices: with LOCAL OFF, and
// for a hosted instrument, there are none, one may be stolen, and one may ring on under the pedal with its key up.
#pragma once
#include <algorithm>
#include <cstdint>

namespace s88 {

struct KeyOwners {
    struct Stroke { uint32_t own = 0; int8_t by = -1; double from = -1; }; // a numbered one (by, from: a written one's track and place)
    static constexpr int most = 6; // (more at once than there is room for: the oldest is forgotten)
    uint32_t hands = 0;            // a bit for each hand on it, by its channel
    uint8_t n = 0;
    Stroke strokes[most];          // the newest last

    bool any() const { return hands != 0 || n != 0; }
    void clear() { hands = 0; n = 0; }
    Stroke* find(uint32_t own) {
        for (int i = 0; i < n; ++i) if (strokes[i].own == own) return strokes + i;
        return nullptr;
    }
    void forget(Stroke* s) { std::copy(s + 1, strokes + n, s); --n; }
    void down(const Stroke& s) { // (a track's written stroke lets go its earlier ones on that key, as Engine::retire has it for the voices)
        if (s.from >= 0) for (int i = n; i-- > 0;) if (strokes[i].from >= 0 && strokes[i].by == s.by && strokes[i].from < s.from - 1e-6) forget(strokes + i);
        if (n == most) forget(strokes);
        strokes[n++] = s;
    }
    // hand: its bit, or 0 for a numbered one. True: nobody has the key any more. (One that had let go of it already changes nothing)
    bool up(uint32_t own, uint32_t hand) {
        if (hand != 0) hands &= ~hand;
        else if (Stroke* const s = find(own)) forget(s);
        else return false;
        return !any();
    }
};

} // namespace s88
