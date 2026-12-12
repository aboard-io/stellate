// IO-88: the keyboard, the pointers (a mouse, a finger, a pencil), MIDI in and out (spec 13.1; out: MidiOut88.h). The host (SDL3, CoreMIDI, a headless script) posts events
// with their machine time; the IO-88 hands each to CPU A when the machine reaches that time, in order. MIDI also goes
// straight to the sound chips through a lock-free ring (the audio thread reads it; nothing waits for the screen).
#pragma once
#include "MidiOut88.h"
#include "Scheduler.h"
#include <array>
#include <atomic>
#include <deque>
#include <functional>
#include <mutex>
#include <string>

namespace s88m {

enum Mods { M_SHIFT = 1, M_ALT = 2, M_CTRL = 4, M_META = 8 };

struct InputEvent {
    enum Kind { PointerDown, PointerUp, PointerMove, PointerLeave, Wheel, KeyDown, KeyUp, Text, Midi } kind = PointerMove;
    Time t = 0;
    float x = 0, y = 0, dx = 0, dy = 0; // logical pixels
    int button = 0, buttons = 0, mods = 0;
    // which pointer, as the DOM's PointerEvent has it: a mouse, a finger on glass, a pen (Apple Pencil, a tablet)
    enum PointerType { Mouse, Touch, Pen } pointerType = Mouse;
    int pointerId = 1;
    bool primary = true;     // the first finger down (DMAOS follows one pointer: the primary)
    float pressure = 0.5f;   // 0..1 (a mouse: 0.5 with a button down, 0 without)
    float tiltX = 0, tiltY = 0; // degrees (a pen)
    bool repeat = false;
    std::string key, code; // DOM KeyboardEvent key and code (Text: the text typed, UTF-8, in key)
    uint8_t midi[3] = { 0, 0, 0 };
};

// a single-producer single-consumer ring of MIDI messages (CoreMIDI's thread in, the audio thread out)
struct MidiRing {
    std::array<uint32_t, 1024> buf {};
    std::atomic<uint32_t> w { 0 }, r { 0 };
    bool push(uint8_t s, uint8_t a, uint8_t b) {
        const uint32_t i = w.load(std::memory_order_relaxed);
        if (i - r.load(std::memory_order_acquire) >= buf.size()) return false;
        buf[i % buf.size()] = uint32_t(s) | uint32_t(a) << 8 | uint32_t(b) << 16;
        w.store(i + 1, std::memory_order_release);
        return true;
    }
    bool pop(uint32_t& m) {
        const uint32_t i = r.load(std::memory_order_relaxed);
        if (i == w.load(std::memory_order_acquire)) return false;
        m = buf[i % buf.size()];
        r.store(i + 1, std::memory_order_release);
        return true;
    }
};

class Io88 : public Device {
public:
    Io88() : Device("IO-88") {}
    void post(const InputEvent& e); // any thread
    void midiIn(uint8_t s, uint8_t a, uint8_t b); // any thread: to the sound chips now, and to CPU A in time
    std::function<void(const InputEvent&)> toCpu;
    MidiRing midi;
    MidiOut88 out; // the engine's MIDI out, from the sound chips to the computer's MIDI destinations
    void runUntil(Time t) override;
    Time hostNow = 0; // the machine time the host stamps events with

private:
    std::mutex lock;
    std::deque<InputEvent> queue;
};

} // namespace s88m
