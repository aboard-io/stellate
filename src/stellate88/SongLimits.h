// LIMITS (docs/ENGINE-MODERN.md): song.limits, what a song may use of the engine, each a number or free (0, or left out).
//
//   { "tracks": 1..16, "voices": 1..1024, "operators": 1..65535, "slots": 1..4, "effects": 1..65535, "rate": 1000..192000, "bits": 1..24,
//     "memory": 64..1048576 (KB), "converter": "CLEAN" | "LADDER" | "8-BIT" }
//
//   tracks     tracks past the number play nothing; they stay in the song
//   voices     notes sounding at once, over every track. One more takes the least audible (as operators do)
//   operators  operator slots sounding at once (Model.h OP_COST)
//   slots      a patch's operators past this number are silent; they stay in the song. Its top is Model.h numOps
//   effects    cycles a sample for the sends and inserts together; an insert that does not fit is passed over
//   rate       the mix at this sample rate: low-passed at 0.45 of it; with a converter other than CLEAN the samples
//              are also held, as such a converter holds them, so the images above the rate are heard
//   bits       the mix in a word this long, dithered with MIX's DITHER on
//   memory     samples, drawn tables, takes and cubes together
//   converter  every track's converter, unless the track has its own
//
// A song with no "limits" (every song before them) keeps the rules it was made under: 256 operator slots (512 or 2048 by
// machine.expanded), 1536 cycles of effects and as many again a group, 2 MB of memory (8 and a 40 MB disk). A new song
// has "limits": {}: everything free.
#pragma once
#include "Json.h"
#include <string>

namespace s88 {

struct Song;

struct Limits {
    bool on = false; // the song has limits (an empty object too); false: the rules before them
    int tracks = 0, voices = 0, operators = 0, slots = 0, effects = 0, rate = 0, bits = 0, memory = 0; // 0: free
    int converter = -1; // DAC_*, -1: the song's own (machine.dac)
};

// what "free" is in numbers, for a counter and a bar that want one: past what the engine's voices can take
constexpr int operatorsFree = 65535, effectsFree = 65535;
#ifdef __EMSCRIPTEN__
constexpr long memoryFree = 512L << 20; // (the module's memory ends at 2 GB, and a take is copied as it is edited)
#else
constexpr long memoryFree = 1024L << 20;
#endif
constexpr long sampleSecsFree = 600; // the longest sample made or imported with memory free

struct LimitField { const char* key; int Limits::*at; int lo, hi; const char* unit; };
constexpr int numLimitFields = 8;
extern const LimitField LIMIT_FIELDS[numLimitFields];

Limits limitsFromJson(const Json& j);           // song.limits (not an object: off)
Json limitsClean(const Json& j);                // the same with only what is known, in range; what is free left out
int operatorPool(const Song& s);                // the operator slots the song's voices share
int effectsPool(const Song& s);                 // the cycles its sends and inserts share
inline bool trackOpen(const Limits& l, int t) { return l.tracks == 0 || t < l.tracks; }

// the memory a document's own samples, tables, takes and cubes share: one store, or two (ram, disk) as machine.expanded had
struct MemoryRules { bool disk = false; long ram = 0, diskBytes = 0, sampleSecs = 0; };
MemoryRules memoryRules(const Json& doc);

// named starting points, by what they do. A preset is the whole object: what it leaves out is free
struct LimitPreset { const char* name; const char* about; const char* json; };
extern const LimitPreset LIMIT_PRESETS[];
extern const int numLimitPresets;
const LimitPreset* limitPreset(const std::string& name);
// the rules a song without limits plays under, as limits (what a first limit set on it starts from)
Json limitsBefore(const Json& doc);

// the output at a limited rate and word length: the last stage (Process.cpp, mix)
struct OutputLimit {
    void prepare(double sampleRate) { sr = sampleRate; rate = bits = 0; reset(); }
    void reset();
    // clean: no hold, the converter's reconstruction taken as ideal
    void process(float* L, float* R, int n, int rateHz, int wordBits, bool dither, bool clean);

private:
    static constexpr int poles = 16;
    struct Biquad { float b0 = 1, b1 = 0, b2 = 0, a1 = 0, a2 = 0; };
    double sr = 48000, phase = 0;
    int rate = 0, bits = 0;
    bool wasClean = true;
    Biquad bq[poles / 2];
    float z[2][poles / 2][2] = {}, last[2] = {}, held[2] = {}, pend[2] = {};
    uint32_t seed = 1;
};

} // namespace s88
