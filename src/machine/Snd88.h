// The sound chips (ISD-88 x16, DSP-88, MXA-88): the engine, as high-level emulation (spec 13.1). Software sees them
// only through the command port. Two ways to run: live, on an SDL3 audio stream (48 kHz, small blocks, the audio
// thread pulls); or in machine time (headless), rendering exactly the samples the scheduler's time covers, so a
// headless run is the same every time. The input (the AUDIO track's recorder): an SDL3 recording stream into a
// Capture88, pulled before each block; opened when DMAOS first asks (audioInput, as the browser's microphone).
#pragma once
#include "Capture88.h"
#include "Engine.h"
#include "Scheduler.h"
#include <atomic>
#include <cmath>
#include <cstdio>
#include <string>
#include <vector>

struct SDL_AudioStream;
namespace s88 { class Studio; }

namespace s88m {

// the steady clock, ns: the time MIDI out is stamped with (MidiOut88, host::midiSend)
int64_t steadyNs();
struct MidiRing;
class MidiOut88;

class Snd88 : public Device {
public:
    static constexpr int kRate = 48000, kBlock = 256;
    Snd88(s88::Studio& s, MidiRing& m, MidiOut88& o);
    ~Snd88() override;
    bool openLive();   // the SDL3 audio stream; false if there is no audio device
    void closeLive();
    bool live() const { return stream != nullptr; }
    // the input device, on or off (the command port's audioInput): true when frames will come. Headless: none
    bool input(bool on);
    Capture88 in; // what the input device has handed over (a test may push into it)
    void runUntil(Time t) override; // headless: render up to t
    void reset() override;

    // what came out (headless): for the tests
    double sumSquares = 0, peak = 0;
    int64_t frames = 0;   // measured since resetStats
    int64_t rendered = 0; // where the chips are, in samples
    void resetStats() { sumSquares = 0; peak = 0; frames = 0; }
    double rms() const { return frames ? std::sqrt(sumSquares / double(2 * frames)) : 0; }
    bool recordWav(const std::string& path); // headless: everything rendered from now goes into a WAV
    void finishWav();

private:
    void render(float* interleaved, int n, int64_t heardNs);
    static void pull(void* self, SDL_AudioStream* s, int additional, int total);
    static void push(void* self, SDL_AudioStream* s, int additional, int total);
    s88::Studio& studio;
    MidiRing& midi;
    MidiOut88& out;
    SDL_AudioStream* stream = nullptr;
    SDL_AudioStream* inStream = nullptr;
    std::vector<float> L, R, inter, inL, inR, inInter;
    std::vector<s88::MidiEvent> events;
    std::FILE* wav = nullptr;
    int64_t wavFrames = 0;
};

} // namespace s88m
