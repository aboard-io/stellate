// MXA-88, the track trim (docs/STELLATE88.md section 12). Per track, after its inserts: the preset's loudness trim
// and the drive/resonance gain compensation (so a patch's loudness holds as they turn), and the analysis of its
// energy in five bands that the MIX page shows. (Round 12 cut ROOM, the arbiter that dipped one track's band under
// another's: a mix makes its room with EQ and COMPRESSOR, which SMART MIX sets.)
// The master's mono bass, glue, tape, limiter, meter and DAC are Master.h. All memory is fixed; process() does not
// allocate or lock.
#pragma once
#include "Fx.h"
#include "Model.h"
#include <algorithm>

namespace s88 {

// a track's role in the mix: AUTO infers it from the mode, the operators, the name and the notes (inferRole)
enum MixRole { ROLE_AUTO, ROLE_DRUMS, ROLE_BASS, ROLE_LEAD, ROLE_VOICE, ROLE_PAD, ROLE_KEYS, ROLE_OTHER, ROLE_COUNT };
extern const char* const ROLE_NAMES[ROLE_COUNT];
// each role's place in the mix, in dB against the drums (the MXA-88 leveller's rule, section 12; SMART MIX's targets
// before a profile moves them; the calibration tool's): one table for all of them
constexpr double ROLE_TARGET_DB[ROLE_COUNT] = { -7, 0, -2, -2.5, -1, -5.5, -4.5, -7 };
int roleIndex(const std::string& name); // ROLE_AUTO when unknown
int inferRole(const Track& t);          // never ROLE_AUTO

// the analyser's bands: SUB < 120 Hz, LOW 120-500, MID 500-2k, PRESENCE 2k-6k, AIR > 6k
constexpr int numBands = 5;
enum { BAND_SUB, BAND_LOW, BAND_MID, BAND_PRES, BAND_AIR };

// Loudness compensation for the voice's drive and filter resonance, in dB (add it to the level): measured on the
// first voice (a saw and a sine through each filter, drive and resonance 0..100, tools/mix_measure.cpp) so a
// patch holds its loudness within about 1 dB. The trim applies it per track; a voice that compensates by itself
// calls this per voice instead and sets Song::mix.comp to 0 (or the table is zeroed when the voice no longer needs it).
float loudnessCompDb(int filter, float drive, float res, int filter2 = 0, float res2 = 0);

// What the MIX page shows, per track and for the master. Band levels and reductions are dB (0 = full scale).
struct MixStatus {
    bool organ = false; // preserve the stereo cabinet through the mono bass transition
    float bands[numTracks][numBands] = {}; // each track's band energies, dB (-100 silent), after its trim
    float comp[numTracks] = {};            // its gain from the preset's trim and the drive/resonance compensation, dB
    int role[numTracks] = {};              // the role it plays (resolved: never AUTO)
    // the master (Master.cpp)
    float lufsM = -100, lufsS = -100, lufsI = -100; // momentary (400 ms), short-term (3 s), integrated since play
    float truePeak = -100;                          // dBTP, the last 3 s
    float busGr = 0;                                // the bus compressor's, dB
    float limiterGr = 0, glueGr[3] = {}, tapeDb = 0; // dB of reduction (limiter, glue per band), tape's saturation
    // ---- the MXA-88 desk (section 35): the output's phase correlation (-1..+1, 300 ms) and its mid and side (dB, 300 ms);
    // each strip's dynamics (its inserts' deepest reduction now, dB >= 0: a keyed compressor pumping shows here); the
    // buses' meters (peak, 0..1+) and theirs; each pad strip's meter (a DRUMS track's, while split out); the master EQ on
    float corr = 1, midDb = -100, sideDb = -100;
    // Stereo peaks immediately before and after a running USER insert, before strip gain.
    struct InsertLevel { int prog = -1; float input = 0, output = 0; };
    float dynGr[numTracks] = {};
    float busPeak[numBuses] = {}, busDyn[numBuses] = {};
    float padPeak[numTracks][maxPads] = {};
    int pads[numTracks] = {}; // how many pads each track's kit has (padPeak's, in the status)
    bool masterEq = false;
};

// The octave registration uses two accordion operators.
inline bool sharedReed(const Op& o) {
    return o.type == OP_PHYS && o.wave >= 13 && o.wave <= 15;
}

inline bool sharedReedPatch(const Patch& p) {
    return std::any_of(p.ops.begin(), p.ops.end(), sharedReed);
}

bool stringPatch(const Patch& p);

class TrackTrim {
public:
    void prepare(double sr);
    // L[t], R[t]: each track's signal after its insert, before its strip (the trim changes it in place).
    // gain[t]: the track's fader (level x mute, 0..2), so the analysis hears what the mix hears; drive/res: the
    // voice's, after lanes and perform (for the compensation).
    // snd: the sound each track plays now (its trim is that sound's; section 22), or nullptr for each its own
    void process(const Song& S, float* const* L, float* const* R, const float* gain, const float* drive, const float* res, int n, MixStatus& st,
                 const int* snd = nullptr);
    void reset();
    float currentGain(int track) const { return ts[track].comp; }
    void resetGain(int track) { ts[track].comp = 1; }

private:
    struct Svf { // TPT state variable filter, one channel
        float g = 0, k = 1, a1 = 0, a2 = 0, a3 = 0, ic1 = 0, ic2 = 0;
        void set(double hz, double q, double sr);
        inline void run(float x, float& lp, float& bp) {
            const float v3 = x - ic2, v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3;
            ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2;
            lp = v2; bp = v1;
        }
    };
    struct TrackState {
        // the analyser (on the mono sum, at half rate): five state-variable filters side by side, eight lanes so they
        // run as SIMD; each band's output is m0 x + m1 bp + m2 lp
        struct Bank { float a1[8] = {}, a2[8] = {}, a3[8] = {}, m0[8] = {}, m1[8] = {}, m2[8] = {}, ic1[8] = {}, ic2[8] = {}; } an;
        float slow[numBands] = {};   // band energy, slow (mean square, for the display)
        float half = 0;              // the half-rate decimator's held sample
        float comp = 1, compTarget = 1;
        bool quiet = true;
    };
    double sr = 48000;
    TrackState ts[numTracks];
    float slowK = 0, compK = 0;
};

} // namespace s88
