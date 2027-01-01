// WHAT A RACK'S LAMPS ASK OF THE SOUND (docs/RACK-LAMPS.md). A page that shows a rack sends a list of places in its
// program, each a value the program works out as it plays; the engine looks at them every eighth sample of one voice, the
// newest of the track, and gives the least, the most and the last of each, thirty times a second (Taps.h, TAP_RACK).
//
// The list is put in place without a lock. Nothing is allocated on the audio thread, a list holds MOST places at the most,
// and where no rack is watched a voice pays for one pointer that is null. To look changes no sound, to the bit.
#pragma once
#include <atomic>
#include <cmath>
#include <cstdint>
#include <mutex>

namespace s88 {

struct RackLook {
    static constexpr int MOST = 128, EVERY = 8, HEAD = 2, EACH = 3;
    // REG after instruction AFTER of the rack's program has run; or, where UNIT is not 0, output OUT of that unit of a
    // patch of units (tagOf its slot's name, and of the output's)
    struct Ask { int16_t after = -1; uint8_t op = 0, reg = 0; bool block = false; uint32_t unit = 0, out = 0; };
    struct List { int serial = 0, track = -1, op = 0, size = 0, count = 0; Ask ask[MOST]; };

    static uint32_t tagOf(const char* s) {
        uint32_t h = 2166136261u;
        for (; *s; ++s) h = (h ^ uint8_t(*s)) * 16777619u;
        return h ? h : 1;
    }

    // ---- any thread but the audio's
    void ask(const List& l) {
        const std::lock_guard<std::mutex> hold(writing);
        box[back] = l;
        back = ready.exchange(back | NEW, std::memory_order_acq_rel) & 3;
    }

    // ---- the audio thread
    const List& list() const { return box[front]; }
    void take() {
        if (!(ready.load(std::memory_order_relaxed) & NEW)) return;
        front = ready.exchange(front, std::memory_order_acq_rel) & 3;
        ++turn;
        clear();
    }
    void clear() { for (Said& s : said) s = {}; }
    void saw(int i, double v) {
        const float x = std::isfinite(v) ? float(v) : 0.f;
        Said& s = said[i];
        if (s.lo > s.hi) s.lo = s.hi = x;
        else if (x < s.lo) s.lo = x;
        else if (x > s.hi) s.hi = x;
        s.last = x;
    }
    // the frame: which list it answers, whether a voice sounds, then the least, the most and the last of each place. A
    // place with its least above its most was not to be found. Returns how many numbers it is
    int frame(float* out) {
        const List& l = list();
        out[0] = float(l.serial);
        out[1] = voice >= 0 ? 1.f : 0.f;
        for (int i = 0; i < l.count; ++i) {
            const Said& s = said[i];
            out[HEAD + EACH * i] = s.lo;
            out[HEAD + EACH * i + 1] = s.hi;
            out[HEAD + EACH * i + 2] = s.last;
        }
        clear();
        return HEAD + EACH * l.count;
    }

    int voice = -1;       // the voice looked at (its place among all of them), or none
    uint32_t turn = 1;    // goes up when the list changes
    // where each place is in the machine that has it: stops, in the order they are met, then the rest
    struct At { const double* from = nullptr; int16_t place = 0, stop = 0; };
    At at[MOST];
    int stops = 0, rest = 0;
    const void* machine = nullptr; uint32_t madeOf = 0, madeAt = 0; unsigned pace = 0;
    // and in the patch round it
    struct Of { int16_t slot = -1, out = 0; };
    Of of[MOST];
    const void* patch = nullptr; uint32_t patchAt = 0; unsigned unitPace = 0;

private:
    static constexpr int NEW = 4;
    struct Said { float lo = 1, hi = -1, last = 0; };
    Said said[MOST];
    List box[3];
    std::mutex writing;
    int back = 0, front = 2;
    std::atomic<int> ready { 1 };
};

} // namespace s88
