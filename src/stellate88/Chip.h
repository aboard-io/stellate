// CHIP (docs/STELLATE88.md section 63): the old sound chips' ways, by technique. A patch's `chip` holds
//   * MACROS: five tracker tables (ARP, PITCH, VOL, DUTY, NOISE), one value a tick, each with a loop point and a release
//     point, stepped at a tick rate (50 Hz, 60 Hz, 100 Hz, 200 Hz or ticks a sixteenth) from the note's first sample;
//   * CHIP VOICES: an OSC operator played as a chip channel (PULSE at four fixed duties, a 4-bit stepped TRIANGLE, 32 steps
//     of 4-bit WAVE RAM, the 15-bit NOISE with its short periodic loop, the BUZZER: an envelope repeated at audio rate),
//     its level on a 4-bit log table, its pitch held to a period register at a chosen clock;
//   * the CONSOLE MIX: the chip voices summed through the non-linear mixer of the 8-bit console's two DACs (a sound's
//     own, or the CONSOLE bus: every track on it summed through the one mixer, 63.1);
//   * the NOISE clocked at the periods its period register's chip had (63.2), and the stepped TRIANGLE and WAVE RAM
//     band-limited by minBLEP steps when asked (63.3; off: the alias is the sound).
// Data and the pure functions (the tick's stepping, the period register, the tables) here; the voice's state, and the
// hooks in Synth.cpp, are in ChipVoice.h. Nothing here touches a patch without a chip.
#pragma once
#include <array>
#include <cstdint>

namespace s88 {
class Json;

// MAC_CUBE, MAC_CUBEY, MAC_CUBEZ (docs/CUBE.md): the cube registers, a place on X, Y and Z (0..127) for the sound's cube
// operators, set a tick
enum MacKind { MAC_ARP, MAC_PITCH, MAC_VOL, MAC_DUTY, MAC_NOISE, MAC_CUBE, MAC_CUBEY, MAC_CUBEZ, numMacs };
enum ChipVoiceType { CV_NONE, CV_PULSE, CV_TRI, CV_WAVE, CV_NOISE, CV_BUZZ, numChipVoices };
// the period registers: FREE (exact pitch); 11 bits at 1.79 MHz / 16 (the 8-bit console); 12 bits at 2 MHz / 16 (the
// buzzer chip); 11 bits counting up to 2048 at 131 kHz (the handheld); 10 bits at 3.58 MHz / 32 (the four-voice PSG)
enum ChipClock { CK_FREE, CK_CONSOLE, CK_BUZZER, CK_HANDHELD, CK_PSG, numChipClocks };
// the buzzer's shapes: the four that repeat, then the four that run once and hold
enum BuzzShape { BZ_SAWDOWN, BZ_SAWUP, BZ_TRIDOWN, BZ_TRIUP, BZ_DOWNLOW, BZ_UPLOW, BZ_DOWNHIGH, BZ_UPHIGH, numBuzzShapes };
enum ChipMix { CM_LINEAR, CM_CONSOLE };
enum ChipNoise { CN_OWN, CN_LONG, CN_SHORT }; // the NOISE table's values: the voice's own sound, the long LFSR, the short loop
constexpr int macLen = 64, wramWaves = 8, wramLen = 32;

// a macro: n values (one a tick), loop (-1 none: the last value holds), rel (-1 none: the release point, where a held
// note waits, or loops back to `loop` if loop <= rel), mode (ARP: 0 semitones over the note, 1 a fixed note; PITCH: 0
// cents added every tick, 1 cents set)
struct Macro {
    int n = 0, loop = -1, rel = -1, mode = 0;
    std::array<int16_t, macLen> v {};
};
struct ChipPatch {
    bool on = false;        // a chip at all (a patch without one plays exactly as before)
    int rate = 0, sync = 6; // the tick: 0 50 HZ, 1 60 HZ, 2 2X, 3 4X, 4 SYNC (sync ticks a sixteenth)
    int voice[4] = { CV_NONE, CV_NONE, CV_NONE, CV_NONE }; // each operator's chip voice (an OSC operator's)
    int clock = CK_FREE, mix = CM_LINEAR;
    int buzz = BZ_SAWDOWN;  // the buzzer's shape
    float ratio = 1;        // its period: the note's times this (1/8 .. 8)
    float sq = 0;           // the square that gates it (0 none .. 100 the chip's AND), at the note
    float semi = 0;         //   plus this many semitones
    int nw = 1;             // wave RAM: waves drawn (the DUTY table picks one for a WAVE voice)
    std::array<std::array<uint8_t, wramLen>, wramWaves> wram {};
    std::array<Macro, numMacs> mac;
    bool step = false;      // (docs/CUBE.md) every cube operator's read STEP (its own rule MIX or STEP: Op::rule): on a frame, never between two (the chips had no mixer for it)
    bool blep = false;      // (63.3) the TRIANGLE's and WAVE RAM's steps band-limited (minBLEP); off: as the chips stepped
    double tickHz(double bpm) const;
};

extern const float CHIP_VOL[16];  // the 4-bit level on a log table: 3 dB a step, 0 silent, 15 full
extern const float CHIP_DUTY[4];  // 12.5, 25, 50, 75 %

// one tick of a macro: the value at pos, and pos moved on (through the release point while held, the loop, the end)
int macroStep(const Macro& m, int& pos, bool held);
// a note let go: past the release point
void macroRelease(const Macro& m, int& pos);
// a frequency as a period register at `clock` gives it (voice: TRI and WAVE count twice the steps a cycle where the chip
// does); buzzEnv: the buzzer's envelope register (16 bits, a ramp of 16 steps)
double chipQuantHz(double hz, int clock, int voice, bool buzzEnv = false);
// (63.2) the noise's shift rate (Hz: how often its LFSR steps) at `clock`: the nearest of the rates that chip's noise
// period table gives (FREE: hz as it is)
double chipNoiseHz(double hz, int clock);
// (63.3) the minimum-phase band-limited step: MINBLEP_LEN samples at MINBLEP_OS points a sample, 0 to 1, no ringing
// before the step (made once, from a windowed sinc)
constexpr int MINBLEP_LEN = 32, MINBLEP_OS = 32;
const float* chipMinBlep(); // MINBLEP_LEN * MINBLEP_OS + 1 values
// the level index (0..15) nearest a linear level on the log table
int chipLevelIndex(float lin);
// the buzzer's envelope step (0..15) at phase e (in ramps since the note: a repeating shape wraps)
int buzzStep(int shape, double e);
// the 8-bit console's mixer: the pulse DAC's (two pulse channels' 0..15 summed) and the triangle-noise DAC's
float consoleMix(float pulse, float tri, float noise);
// (63.1) its two DACs apart: the pulse DAC's output for its input (0..30 a channel's 0..15 summed), the triangle-noise
// DAC's for its weighted input (tri / 8227 + noise / 12241)
float consolePulse(float pulse);
float consoleTnd(float tn);

ChipPatch chipFrom(const Json& j);
int chipCost(const ChipPatch& c); // slots a note of it takes beyond its operators
} // namespace s88
