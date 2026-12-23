// BBD (docs/STELLATE88.md section 66): a bucket-brigade delay, modelled, as an insert. A bucket-brigade chip passes a
// charge down N stages, two clock ticks a stage, so its delay is N / (2 fc): a longer delay on the same chip is a slower
// clock, and a slower clock a narrower band (the filters either side of it must cut below half the clock). What is
// modelled:
//   - the stages and the clock: the delay asked for sets the clock (fc = N / 2d), which sets the anti-alias filters
//     (4 poles in, 4 out, at bandwidthOf(fc)); a modulated delay sweeps the clock, and the band with it
//   - the clock's whine: a little of the clock leaks through, folded down to where the converter would hear it
//   - the compander (2:1, as the chips' were wrapped): the level into the line is compressed, the level out expanded by
//     a follower of what comes out, so the line's hiss and whine are pushed down under quiet playing and rise with loud
//     (the breathing), and the followers' lag pumps a sharp attack
//   - the line's soft saturation (its headroom: a tanh)
// The line itself is a fractional delay at the audio rate (the filters keep the band where the sampled line would).
// Modes: CHORUS I and II (a slow sweep; two chips, one a side, swept against each other and both added, so it is wide in
// stereo and still a chorus in mono), I+II (a faster, shallower one),
// ECHO (a long line on a 4096-stage chip, with regeneration), FLANGE (a short one, swept, with regeneration).
// Parameters (0..100): TIME (the mode's range), DEPTH (the sweep), RATE (50: the mode's own), REGEN (the feedback).
#pragma once
#include <cstdint>
#include <vector>

namespace s88 {

struct Bbd {
    enum Mode { CHORUS_I, CHORUS_II, CHORUS_I_II, ECHO, FLANGE, MODES };
    static constexpr float REF = 0.25f; // the compander's reference level (a mean of |x|)
    // the chip's stages for a mode, and the clock and band for a delay on it
    static int stagesOf(int mode);
    static double delayOf(int stages, double clockHz) { return stages / (2 * clockHz); }
    static double clockFor(int stages, double delaySec) { return stages / (2 * delaySec); }
    static double bandwidthOf(double clockHz, double sr);
    // the mode's delay for TIME (0..100), seconds; the sweep's rate for RATE (Hz) and its depth for DEPTH (seconds)
    static double timeOf(int mode, float time);
    static double rateOf(int mode, float rate);
    static double depthOf(int mode, float depth, double base);

    void prepare(double rate, double maxSec = 1.0);
    void reset();
    // the insert: p TIME, DEPTH, RATE, REGEN; L and R in place, mixed against the dry by `wet` gliding to target
    void process(int mode, const float* p, float* L, float* R, int n, float target, float& wet, float wk);

    // the line alone (the tests, and process()): stages and delay (s) set the clock and the band; tick() one sample
    void set(int stages, double delaySec, int ramp);
    float tick(float x);
    // the second chip, for the chorus: what tick() last wrote, read as far the other side of `mid` (s); after tick()
    float other(double mid);
    // for the tests: the clock now (Hz), the band (Hz), the last sample into the line (after the compressor)
    double clock() const { return fc; }
    double band() const { return bw; }
    float inner = 0;
    float noiseAmp = 2.5e-4f, whineAmp = 2e-4f; // (the hiss and the clock's leak inside the line, before the expander)

private:
    struct Biq { float b0 = 1, b1 = 0, b2 = 0, a1 = 0, a2 = 0, z1 = 0, z2 = 0; float run(float x) { const float y = b0 * x + z1; z1 = b1 * x - a1 * y + z2; z2 = b2 * x - a2 * y; return y; } };
    void filters(double hz);
    double sr = 48000, fc = 50000, bw = 18000, d = 0.005, dTarget = 0.005, dStep = 0;
    int left = 0, stages = 512;
    std::vector<float> line;
    int w = 0;
    Biq in[2], out[2], out2[2];
    float envC = 0, envE = 0, envE2 = 0, kA = 0, kR = 0;
    double lfo = 0, whPh = 0;
    uint32_t rs = 0x1234567u;
    float last = 0;
    int ctlCount = 0;
    int mode = -1;
};

} // namespace s88
