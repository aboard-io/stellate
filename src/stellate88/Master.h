// MXA-88's master section (docs/STELLATE88.md section 12), after the master level and the REMIX:
//   mono bass (the side below song.mix.monoHz high-passed away, as an elliptic EQ does for a vinyl cut)
//   -> the bus compressor (one gain for both sides, from the louder; threshold, ratio, attack, release or AUTO, make-up; off by default)
//   -> glue (three bands: a 4th-order low under 200 Hz, a 4th-order high over 2.5 kHz and the rest; each a slow,
//      gentle compressor; complementary, so at rest the sum is the input exactly)
//   -> tape (a soft bus saturation, its distortion antiderivative-antialiased)
//   -> the true-peak limiter (8 points a sample, 1 ms lookahead, at song.mix.ceiling dBTP)
//   -> the DAC (song.mix.bits < 16: TPDF dither and noise shaping)
//   -> the loudness meter (BS.1770: momentary, short-term, integrated since play) and the true-peak meter.
// All on by default at gentle settings. Latency: latency() samples (the limiter's lookahead), constant.
#pragma once
#include "Fx.h"
#include "Eq.h"
#include "Mix.h"
#include "TruePeak.h"

namespace s88 {

struct TapGrSink;

class Master {
public:
    void prepare(double sr);
    void process(float* L, float* R, int n, const MixSettings& m, bool playing, MixStatus& st, TapGrSink* tapSink = nullptr);
    int latency() const { return lookahead - 1 + TP_HALF; }
    void reset();

private:
    static constexpr int TP_HALF = TruePeak::HALF, MAX_LA = 256; // the true-peak interpolator's half length; the longest lookahead
    double sr = 48000;
    // mono bass
    Biquad sideHp[2], midAp; // (mono bass: the side's two high-passes, and the all-pass that turns the middle by as much)
    float monoW = 1;
    float widthNow = -1;     // (the mix's width, gliding; -1: not set yet)
    float monoHzNow = -1;
    // the bus compressor: its ear's high-pass, the reduction (dB) that moves with the beat and the one under it (AUTO), what is mixed in, its make-up
    Biquad busEar;
    float busHpNow = -1, busWet = 0, busMake = 1;
    double busFast = 0, busSlow = 0;
    int busLoud = 0;
    // glue
    Biquad lo1[2], mhi1[2]; // two stages each (4th order); a Biquad runs both channels
    double glueEnv[3] = {}, glueGr[3] = {};
    double glueAtt[3] = {}, glueRel[3] = {};
    // tape (ADAA on the residual of a cubic soft clip)
    float tapeU1[2] = {}, dcY[2] = {};
    float dcK = 0;
    // limiter
    int lookahead = 48;
    const TruePeak::Taps* tpTaps = nullptr;
    TruePeak::Line hist[2];              // the last inputs, for the interpolator
    int sinceLow = 1 << 20;              // samples since the limiter last wanted to act
    float dly[2][MAX_LA + 2 * TP_HALF] = {};
    int dw = 0;
    float minQ[MAX_LA + 1] = {};         // the lookahead window's targets (a ring), and their minimum
    int qw = 0;
    double boxSum = 0;
    float box[MAX_LA] = {};
    int bw = 0;
    double relG = 1, relK = 0; // keep small release increments until the limiter reaches unity
    double relSlow = 1, slowAtkK = 0, slowRelK = 0; // sustained-overload release floor (auto-release)
    int limHold = 0, limHoldN = 0;
    float limGr = 0;
    float lastCeil = 0;        // previous linear ceiling, including bypass
    bool tapHitArmed = true;
    // the output's true peak
    TruePeak::Line oHist[2];
    float tpHold = 0;
    int tpHoldN = 0;
    // the true peak held 3 s: the loudest of the last thirty 100 ms bins (a sliding window: a peak a little under the
    // held one renews it, where the hold used to run out and fall half a dB under the peaks still coming)
    float tpBins[30] = {};
    int tpBin = 0;
    // DAC
    float err[2][2] = {};
    uint32_t rs = 0x2545F491u;
    // loudness
    Biquad kShelf, kHp;
    double kE = 0;
    int kN = 0, hop = 4800;
    double hops[30] = {};
    int hopW = 0, hopsSeen = 0;
    static constexpr int HIST = 750; // 400 ms blocks by loudness, 0.1 LU bins from -70 LUFS
    uint32_t histCount[HIST] = {};
    bool wasPlaying = false;
    double trimNow = 1;
public:
    void gainAtOnce() { trim = -1; } // (nothing sounds: its trim need not glide)
private:
    float trim = -1;
    StripEq eq;                       // the master EQ (section 35)
    double cLR = 0, cLL = 0, cRR = 0; // the phase meter's averages
};

} // namespace s88
