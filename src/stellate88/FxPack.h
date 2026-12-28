// DSP-88: the effects pack (docs/STELLATE88.md section 37). Fifteen programs, each one class that an insert runs on
// its track and, where it makes sense, a send slot runs on its bus: the same code either way (Insert.cpp, Fx.cpp).
//   HARMONIZER  a delay-line pitch shifter (two taps crossfaded), a fixed interval, a harmony in the song's key and
//               scale on the chord track, or a detuned pair for thickness            insert and send
//   VOCODER     sixteen bands; the carrier is the track, the modulator its KEY (another track) insert
//   SPRING      a tank of springs: dispersive allpasses in a feedback loop (the drip), kicked (the boing)  both
//   ROTARY      a rotary speaker: horn and drum rotors with their inertia, a preamp, two microphones        both
//   WAH         a wah pedal or an envelope filter (up or down)                                             insert
//   TREMOLO     amplitude, harmonic (two bands in antiphase) or pitch vibrato              insert
//   EXCITER     harmonics made from the highs and added back                                               insert
//   FORMANT     three formants through the singing voice's vowels                                          insert
//   DE-ESSER    a split-band compressor on the esses                                                       insert
//   RING MOD    the track times a carrier: a fixed frequency, the track's note or the song's key           insert
//   SPACE       a chorus that widens: two BBD lines in antiphase, added as a side signal (mono-compatible) both
//   TAPE        a tape machine: saturation, head bump, wow and flutter, hiss, TAPE STOP                    insert
//   RESONATOR   tuned combs: the song's key, a note or the chord playing                                  both
//   LO-FI       a telephone, a radio or a megaphone                                                        insert
//   VINYL       a record on a turntable: 33, 45 or 78; wear (crackle, pops, hiss, rumble), warp, a power-off stop insert
// Parameters are the slot's own numbers (0..100, or an index into a list: the tables in ui/model.js). Memory is
// allocated in prepare(); process() does not allocate. Nothing here draws a random number but from the seed.
#pragma once
#include "Shaper.h"
#include "table/Room.h"
#include "Fx.h"
#include "Model.h"
#include <cmath>
#include <cstdint>
#include <vector>
#include "Maths.h"

namespace s88 {
struct TapGrSink;
namespace tabletop { struct Reel; struct Stand; }

// What a program may know of the song as it plays: its clock, its key and scale, the chord track now, the track's newest
// note, the key (the modulator a VOCODER hears), the dice
// the notes struck on a track in this block, each at its sample, and the newest before it. A note after the last place takes it
struct StruckNotes {
    static constexpr int MOST = 24;
    struct One { int at = 0; int16_t note = -1; float vel = 0.8f; } was, now[MOST];
    int n = 0;
    void add(int at, int note, float vel = 0.8f) { now[n < MOST ? n++ : MOST - 1] = { at, int16_t(note), vel }; }
    // and those that came up, at their samples. after: how many had been struck by then
    struct Up { int at = 0; int16_t note = -1, after = 0; uint8_t speed = 64; } up[MOST];
    int ups = 0;
    void settle() { if (n > 0) was = now[n - 1]; n = ups = 0; }
    // The keys that are down, a bit each: by the notes themselves and not by the track's voices, for a thing with strings of
    // its own holds a chord whatever the track's patch would do with it. A key goes up when the stroke that put it down ends
    uint32_t down[4] = {};
    // Distinguish the keyboards of tracks that play into one instrument. Repeating the same
    // stroke replaces itself. Only the last release reaches the action.
    struct Owner { uint32_t by; uint8_t key, track; };
    Owner owners[512];
    int count = 0;
    void open(int note, uint32_t by, int track) {
        const int k = note & 127;
        for (int i = 0; i < count; ++i) if (owners[i].key == k && owners[i].by == by && owners[i].track == track) return;
        if (count == 512) return;
        owners[count++] = { by, uint8_t(k), uint8_t(track) };
        down[k >> 5] |= 1u << (k & 31);
    }
    void close(int note, uint32_t by, bool any, int at, int speed, int track) {
        const int k = note & 127;
        const uint32_t bit = 1u << (k & 31);
        if (!(down[k >> 5] & bit)) return;
        bool left = false;
        for (int i = count; i-- > 0;) if (owners[i].key == k) {
            if (owners[i].track == track && (any || owners[i].by == by)) owners[i] = owners[--count];
            else left = true;
        }
        if (left) return;
        down[k >> 5] &= ~bit;
        if (ups < MOST) up[ups++] = { at, int16_t(k), int16_t(n), uint8_t(speed & 127) };
    }
    template<class F> void removeIf(F remove) {
        for (int i = count; i-- > 0;) {
            const Owner a = owners[i];
            if (remove(a)) close(a.key, a.by, false, 0, 64, a.track);
        }
    }
    void none() { count = 0; for (auto& bits : down) bits = 0; }
    const One& newest(int at) const { const One* q = &was; for (int k = 0; k < n && now[k].at <= at; ++k) q = &now[k]; return *q; }
};

struct FxCtx {
    const int* labClock=nullptr;
    int labRecall=0;
    double waveTurns[4]{}, waveHz[4]{};
    bool waveOwner=false;
    class TapBank* probes = nullptr;
    int probeTrack = -1;
    const tabletop::Reel* reel = nullptr;   // the song's tape, for a Table that has it standing on it
    const StruckNotes* const* tracks = nullptr;
    int trackCount = 0;
    double pos16 = 0, inc16 = 0, bpm = 120; // the block's first sample (sixteenths) and its step a sample
    bool running = false;
    bool live = false;                      // somebody listens to it as it is made: what takes long is spread over the blocks (Engine::live)
    double late = 0;                        // how many samples behind that place the sound going in is (upstream's latency)
    int keyPc = 0;                          // the song's key, a pitch class
    uint16_t scale = 0xAB5;                 // the scale: bit i, i semitones above the key (MAJOR when unknown)
    int chordRoot = -1;                     // the chord track now: its root (a pitch class), -1 none
    uint16_t chord = 0;                     // its tones: bit i, pitch class i
    bool held = false;                      // any held track voice, excluding stolen voices
    uint32_t down[4] = {};                  // each key that is down, a bit each (the pedal's are not: their own is up)
    float pedal = 0, soft = 0;              // how far the sustain pedal and the soft one are down, 0..1
    bool sostenuto = false;                 // and whether the one between them is
    float velocity = 0;                     // newest note's strike velocity, retained through release
    int note = -1;                          // the track's newest note (-1: none; a send has none)
    float bend = 0;                         // how many semitones it is bent from there (a rack's cords: UnitDrone.cpp)
    int lowest = -1;                        // the lowest note that is held, or -1
    const float* tune = nullptr;            // the tuning (2b.4): each key's pitch as a fractional note, or nullptr (equal)
    const float* side = nullptr;            // the key, mono (a VOCODER's modulator), or nullptr: the track itself
    uint32_t seed = 0;
    const SongGrid* grid = nullptr;         // where the song is (Tempo.h), and
    const camshaft::Rows* cams = nullptr;   // a CAMSHAFT's own steps, or nullptr: as it starts
    const StruckNotes* struck = nullptr;    // the track's notes at their samples, and
    int struckFrom = 0;                     // where among those samples this call begins
    tabletop::Lyrics lyrics;
    const tabletop::Stand* stands = nullptr; // the tracks that play a thing of the Table each (docs/ROOM.md), and how many
    int standing = 0;
    // the chord of any place of the song: its root in OUT, its tones as `chord` has them (0: there is none)
    uint16_t (*chordAt)(const void* song, double pos16, int& root) = nullptr;
    const void* chordOf = nullptr;
};

namespace pack {
// the harmony a HARMONIZER makes in HARMONY: from a note, a chromatic size (semitones, -12..12) read as a diatonic
// interval (a third is three or four semitones) in the key and scale; on a chord track, a target off the chord moved a
// semitone onto it. Returns the shift in semitones.
int harmonyShift(int note, int semis, int keyPc, uint16_t scale, uint16_t chord);
uint16_t scaleMask(const std::vector<int>& steps);
} // namespace pack

// a parameter's glide across a block: from where the last block left it to where this one is going
struct PGlide {
    float last[4] = {}, now[4] = {}, inv = 1;
    bool have = false;
    void begin(const float* p, int n) {
        for (int q = 0; q < 4; ++q) { if (!have) last[q] = p[q]; now[q] = p[q]; }
        have = true;
        inv = 1.f / float(n > 0 ? n : 1);
    }
    float at(int q, int i) const { return last[q] + (now[q] - last[q]) * (float(i + 1) * inv); }
    void end() { for (int q = 0; q < 4; ++q) last[q] = now[q]; }
};

// a state-variable filter (topology preserving), stereo
struct Svf {
    double g = 0, k = 1, a1 = 0, a2 = 0, a3 = 0, ic1[2] = {}, ic2[2] = {};
    void set(double hz, double q, double sr);
    void reset() { ic1[0] = ic1[1] = ic2[0] = ic2[1] = 0; }
    // returns the low-pass; band and high through the pointers
    inline float run(float x, int c, float* bp = nullptr, float* hp = nullptr) {
        const double v3 = x - ic2[c], v1 = a1 * ic1[c] + a2 * v3, v2 = ic2[c] + a2 * ic1[c] + a3 * v3;
        ic1[c] = 2 * v1 - ic1[c];
        ic2[c] = 2 * v2 - ic2[c];
        if (bp) *bp = float(v1);
        if (hp) *hp = float(x - k * v1 - v2);
        return float(v2);
    }
};

class Harmonizer {
public:
    void prepare(double sr);
    void reset();
    // sendMode: the output is the shifted voices alone (a send's return); else the same (the insert mixes it)
    void process(const float* p, const float* inL, const float* inR, float* outL, float* outR, int n, const FxCtx& c);
    float shiftNow() const { return float(semis[0]); } // (the first voice's shift, semitones, for the tests)
    // AUTO-TALENT (section 37.1): the track's note snapped to the station's KEY and SCALE (not the song's), RETUNE fast
    // (1 ms, the robot) to slow (200 ms), AMOUNT of the way; the shifted track on both sides
    void autoTalent(const float* p, const float* inL, const float* inR, float* outL, float* outR, int n, const FxCtx& c);
    static int snap(int note, int keyPc, uint16_t scale); // the semitones to the nearest note of the scale (a tie: down)

private:
    float slide(int v, double want, double gk, double W, double D0); // a voice's glide toward its shift, and its sample
    double sr = 48000;
    DelayLine line;
    double ph[2] = { 0, 0 }, semis[2] = { 0, 0 };
    int lastNote = -1;
    bool primed = false;
    PGlide gl;
};

class Vocoder {
public:
    static constexpr int BANDS = 16;
    void prepare(double sr);
    void reset();
    void process(const float* p, const float* inL, const float* inR, float* outL, float* outR, int n, const FxCtx& c);
    float bandEnv(int k) const { return env[k]; } // (the modulator's envelope in band k, for the tests)
    static double bandHz(int k) { return 120.0 * s88m::pow(7200.0 / 120.0, double(k) / (BANDS - 1)); }

private:
    void tune(float formant);
    double sr = 48000;
    Biquad ana[BANDS][2], syn[BANDS][2]; // two in cascade a band; the synthesis's run the carrier's two sides
    Biquad sib, hiDet, loDet;
    float env[BANDS] = {}, eHi = 0, eLo = 0, unv = 0;
    float tuned = -1;
    uint32_t rs = 0x1234567u;
};

class Spring {
public:
    static constexpr int TANKS = 3, AP = 16;
    void prepare(double sr);
    void reset();
    void process(const float* p, const float* inL, const float* inR, float* outL, float* outR, int n, const FxCtx& c);

private:
    double sr = 48000;
    DelayLine line[TANKS];
    float apZ[TANKS][AP][5] = {}; // (each allpass's state: a ring of five, one index for them all)
    int apI = 0;
    float fb[TANKS] = {}, lpZ[TANKS] = {}, boingZ = 0, boingZ2 = 0;
    Biquad inHp, inLp;
    double modPh = 0;
    PGlide gl;
};

class Rotary {
public:
    void prepare(double sr);
    void reset();
    void process(const float* p, const float* inL, const float* inR, float* outL, float* outR, int n, const FxCtx& c);
    double hornHz() const { return hornSpd; }
    double drumHz() const { return drumSpd; }

private:
    double sr = 48000;
    DelayLine horn, drum;
    Biquad xLo, xHi;
    double hornPh = 0, drumPh = 0.3, hornSpd = 0.8, drumSpd = 0.7;
    float beam[2] = {};
    bool primed = false;
    PGlide gl;
};

class Space {
public:
    void prepare(double sr);
    void reset();
    void process(const float* p, const float* inL, const float* inR, float* outL, float* outR, int n, const FxCtx& c);

private:
    double sr = 48000;
    DelayLine bbd;
    Biquad lp[2];
    float lpHz = -1;
    double ph = 0;
    PGlide gl;
};

class Resonator {
public:
    static constexpr int COMBS = 4;
    void prepare(double sr);
    void reset();
    void process(const float* p, const float* inL, const float* inR, float* outL, float* outR, int n, const FxCtx& c);
    double combHz(int k) const { return hz[k]; }

private:
    double sr = 48000;
    DelayLine line[COMBS][2];
    double len[COMBS] = {}, hz[COMBS] = {};
    float lpZ[COMBS][2] = {}, on[COMBS] = {};
    int nOn = 0;
    PGlide gl;
};

// The insert-only programs: small, kept together (InsertProc has one)
class PackInsert {
public:
    void prepare(double sr, std::vector<int16_t>* ring); // ring: the insert's own (the CHOPPER's), for TAPE
    void reset();
    void process(int type, const float* p, float* L, float* R, int n, const FxCtx& c, float wetTarget, float& wet, TapGrSink* tapSink = nullptr);
    float tapeSpeed() const { return tSpeed; } // (TAPE: the transport's speed, 0..1, for the tests)
    float vinylSpeed() const { return vSpeed; } // (VINYL: the platter's speed, 0..1, for the tests)
    float deessReductionDb() const { return dsGr; }

private:
    void wah(const float* p, float* L, float* R, int n, float wt, float& wet);
    void tremolo(const float* p, float* L, float* R, int n, const FxCtx& c, float wt, float& wet);
    void exciter(const float* p, float* L, float* R, int n, float wt, float& wet);
    void formant(const float* p, float* L, float* R, int n, const FxCtx& c, float wt, float& wet);
    void deesser(const float* p, float* L, float* R, int n, float wt, float& wet, TapGrSink* tapSink = nullptr);
    void ringmod(const float* p, float* L, float* R, int n, const FxCtx& c, float wt, float& wet);
    void tape(const float* p, float* L, float* R, int n, const FxCtx& c, float wt, float& wet);
    void lofi(const float* p, float* L, float* R, int n, float wt, float& wet);
    void vinyl(const float* p, float* L, float* R, int n, const FxCtx& c, float wt, float& wet);
    double sr = 48000;
    float wk = 0;
    PGlide gl;
    // WAH
    Svf wahF;
    float wahEnv = 0;
    // TREMOLO
    double trPh = 0, trPhOff = 0, trLastBeats = -1;
    float trLp[2] = {};
    DelayLine vib[2];
    // EXCITER
    Biquad exHp1, exHp2;
    Shaper exBend;
    float exThru = 0;
    float exHz = -1;
    // FORMANT
    Biquad fmt[3];
    float fmtPos = -1, fmtQ = -1, fmtSz = -1;
    // DE-ESSER
    Biquad dsHp, dsDet;
    float dsHz = -1, dsEnv = 0, dsGr = 0, dsShelfDb = 1;
    bool dsHitArmed = true;
    // RING MOD
    double rmPh = 0, rmHz = -1, rmLfo = 0;
    // TAPE
    std::vector<int16_t>* ring = nullptr;
    size_t tW = 0;
    double tRead = 0, tWow = 0, tFl = 0, tDrift = 0, tDriftT = 0;
    float tSpeed = 1, tLp[2] = {}, tHiss[2] = {};
    Biquad tBump, tHf;
    uint32_t tRs = 0x9E3779B9u;
    bool tStopping = false;
    // LO-FI
    Biquad lfHp[2], lfLp[2], lfPk;
    int lfMode = -1;
    float lfTone = -1;
    uint32_t lfRs = 0x2545F491u;
    float lfCrackle = 0;
    // VINYL (the insert's ring, as TAPE's: one or the other runs on a slot)
    size_t vW = 0;
    double vRead = 0, vRot = 0, vDrift = 0, vDriftTo = 0, vDriftT = 0;
    float vSpeed = 1, vClick[2] = {}, vClickK = 0, vPop[2] = {}, vHiss[2] = {}, vRumble = 0, vScratch = 0;
    int vSpd = -1;
    float vWear = -1;
    Biquad vLp, vLp2, vHp, vMono, vMono2, vHi, vPopLp;
    uint32_t vRs = 0x6A09E667u;
    bool vStopping = false;
};

} // namespace s88
