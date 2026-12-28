// DSP-88 reverbs and echoes (docs/STELLATE88.md section 12), for the send slots (FxSlotProc in Fx.cpp hands them
// their types). The reverbs are feedback delay networks in the manner of the early-80s digital reverbs: a pre-delay,
// a stereo input diffuser (four allpasses a side), eight modulated delay lines through a Hadamard matrix, each with
// an absorption filter so the highs die first (Jot's design: RT60 at DC and at Nyquist), early reflections for ROOM,
// a gate for GATED and an octave-up pitch shifter in the loop for SHIMMER. The echoes run tape in their feedback:
// wow, flutter, saturation and the tape's band. The parameter names and ranges are the old ones (ui/model.js
// FX_PARAMS), tuned so a song's settings sound as they did, smoother. Memory is allocated in prepare().
#pragma once
#include "Fx.h"
#include "Model.h"

namespace s88 {

class Reverb {
public:
    void prepare(double sr);
    void set(int type, const float p[4]); // p: the slot's parameters, 0..1
    void tune(double size, double diffusion, double drift, double low, double high);
    void decay(double rt60, double high); // how long it rings alone, and how much of that the treble does: its lines stay as they are
    void process(const float* inL, const float* inR, float* outL, float* outR, int n, bool endBlock = true);
    void reset();
    void restart(); // its oscillators where a new one's start (at PLAY: a song replays the same); the tail rings on

private:
    static constexpr int N = 8;
    double sr = 48000;
    int type = FX_HALL;
    DelayLine pre[2], dif[2][4], line[N], er[2], lap[N]; // lap: an allpass in each line, so the echoes multiply fast
    double preLen = 1, difLen[2][4] = {}, difG = 0.6;
    double len[N] = {}, lapLen[N] = {}, modDepth = 0;
    float lapG = 0.6f;
    float gDc[N] = {}, pole[N] = {}, lpz[N] = {};
    float lfoC[N] = {}, lfoS[N] = {}, rotC[N] = {}, rotS[N] = {}; // quadrature oscillators, one per line
    float inHp[2] = {}, inHpK = 0;
    double wet = 0.3, width = 1;
    // ROOM: early reflections
    double erTap[8] = {}, erGain[8] = {}, early = 0;
    // GATED
    bool gated = false;
    double gate = 0, gateEnv = 0, gateSlow = 0, gateTimer = 0, gateLen = 0, gateFall = 0, gateRise = 0, gateRest = 0; // (the level now, and as it has lately been)
    // SHIMMER: an octave up of the tail back into the tank. A shifter a side (the right a few cents from the left), each
    // two read heads at twice speed, crossfaded; a low-pass and a soft limit in the loop
    DelayLine shim, shimR;
    Biquad shimHp, shimLp;
    double shimPh = 0, shimPhR = 0, shimAmt = 0;
    float shimFb = 0, shimFbR = 0;
};

// REVERSE: the 1980s gated reverse (the digital reverbs' program of the day): the sound through a diffuser, then a
// burst of echoes that swells towards the gate time and stops, so the reverb rises into the next beat. TIME (the
// gate, 150 ms .. 1 s), DENSITY (the diffusion), DAMPING, WIDTH.
class Reverse {
public:
    void prepare(double sr);
    void set(const float p[4]);
    void process(const float* inL, const float* inR, float* outL, float* outR, int n);
    void reset();
    double holds() const { return double(std::max(tap[0][TAPS - 1], tap[1][TAPS - 1])); } // samples until the last of a sound comes out
    static constexpr int TAPS = 48; // a side

private:
    double sr = 48000;
    DelayLine line[2], dif[2][4], post[2][2];
    double difLen[2][4] = {}, postLen[2][2] = {};
    size_t tap[2][TAPS] = {}; // whole samples: the taps need no interpolation
    float gain[2][TAPS] = {};
    float difG = 0.6f, lpK = 1, lpz[2] = {}, hpz[2] = {}, hpK = 0, width = 1;
};

// ECHO, PING-PONG and TAPE ECHO: tempo-synced times (as before) through a tape path in the feedback
namespace lab { struct TapBank; }
class Echo {
public:
    void prepare(double sr, double secs = 3.1); // secs: the longest time, and what its memory is
    void set(int type, const float p[4], int sync, int div, double bpm);
    void process(const float* inL, const float* inR, float* outL, float* outR, int n);
    void reset();
    void restart(); // the tape's wow, flutter and wander where a new one's start (at PLAY); the echoes ring on
    double holds() const { return std::max({ now, target, timeAt(bpm) }); } // samples a sound is in the line before it is heard (a time still moving: the longest)

private:
    friend struct lab::TapBank;
    float tape(float x, int c); // the feedback's tape: band, head bump, saturation
    double sr = 48000;
    int type = FX_ECHO;
    float p[4] = {};
    double timeAt(double bpm) const; // the echo's time, in samples, at a tempo
    double target = 1, now = -1, old = 0; // (old: the head that is fading out, after a change of tempo)
    double bpm = 120; int sync = 0, div = 0;
    TempoStand stand;
    DelayLine dl[2];
    Biquad lp, hp, bump;
    double wowPh[2] = {}, flPh[2] = {}, wowD = 0, flD = 0, drift = 0, driftT = 0;
    uint32_t rs = 0x9E3779B9u;
    float fb = 0, satDrive = 1, bias = 0, bumpG = 0;
};

} // namespace s88
