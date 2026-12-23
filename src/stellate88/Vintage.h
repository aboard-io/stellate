// The vintage sample path (docs/STELLATE88.md section 62): how a SAMPLE operator reads between a sample's frames
// (INTERP), the codec its sample was stored in (CODEC: an encode and decode at load, so the artefacts are real), a
// crossfade over its loop (XFADE), and the loop finder's matching. Plain functions and tables; the sound chip's
// echo is FirEcho.h.
#pragma once
#include <algorithm>
#include <array>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <memory>
#include <vector>
#include "Sinc.h"

namespace s88 {

struct Sample;
struct Song;
struct Bank;

// a SAMPLE operator's copies of the samples it plays, made at load with its CODEC and XFADE (resolveVintage)
struct SampleAlts {
    std::vector<int> idx;     // the bank's sample indices, ascending
    std::vector<Sample> smp;  // their copies (the same length, loop and root; the data coded and crossfaded)
    const Sample* find(int i) const;
};

namespace vin {

// op.interp: the order the screen lists them. CUBIC (a 4-point Hermite) is the default. SINC is the clean one: it keeps the
// sample's top, and adds and folds back nothing to hear
enum Interp { INTERP_NONE, INTERP_LINEAR, INTERP_CUBIC, INTERP_GAUSS, INTERP_SINC, INTERP_COUNT };
// op.codec: how the sample was stored. BLOCK: 9-byte blocks of 16 four-bit codes, a shift and one of four predictors;
// ADPCM: four-bit codes on an adaptive step (89 steps); MU-LAW 8 and LINEAR 8: a byte a frame
enum Codec { CODEC_NONE, CODEC_BLOCK, CODEC_ADPCM, CODEC_MULAW, CODEC_LINEAR8, CODEC_COUNT };
constexpr float maxXfadeMs = 1000;

// the frame k of a sample that ends at end, the loop's start read after its end (-1: silence past it), the start before 0
inline float tap(const float* d, long k, size_t end, int loop) {
    if (k < 0) return d[0];
    if (size_t(k) >= end) {
        if (loop >= 0 && size_t(loop) < end) k = loop + long((size_t(k) - end) % (end - size_t(loop)));
        else return 0.f;
    }
    return d[size_t(k)];
}

// GAUSSIAN: the early-90s console chip's 4-point table, 256 fractions of four weights out of 2048 (a bell of the
// distance, sigma 0.63 of a frame: its neighbours at 0.285 of the centre, so it rolls the top octave off)
const std::array<std::array<int16_t, 4>, 256>& gaussTable();

// SINC: a frame read at p by a sound read `step` frames a sample: 32 taps, cut lower the faster it is read
inline float readSinc(const float* d, double p, double step, size_t end, int loop) {
    const SincTab& T = sincTab();
    const long i = long(p), k0 = i - SincTab::half + 1;
    const float x = float(p - double(i)) * float(SincTab::phases);
    const int ph = std::min(int(x), SincTab::phases - 1);
    const float g = x - float(ph);
    const auto& bank = T.w[SincTab::bankOf(step)];
    const float *a = bank[ph], *b = bank[ph + 1];
    float edge[SincTab::taps];
    const float* q = d + k0;
    if (k0 < 0 || size_t(k0 + SincTab::taps) > end) { // (near an end, or a loop's)
        for (int k = 0; k < SincTab::taps; ++k) edge[k] = k0 + k < 0 ? 0.f : tap(d, k0 + k, end, loop);
        q = edge;
    }
    float s[4] = {};
    for (int k = 0; k < SincTab::taps; k += 4) for (int c = 0; c < 4; ++c) s[c] += q[k + c] * (a[k + c] + (b[k + c] - a[k + c]) * g);
    return (s[0] + s[1]) + (s[2] + s[3]);
}

// a frame read at p by INTERP mode (NONE, LINEAR, GAUSS; CUBIC is VoiceDsp.h's hermite, unchanged)
inline float read(int mode, const float* d, double p, size_t end, int loop) {
    const long i = long(p);
    if (mode == INTERP_NONE) return tap(d, i, end, loop); // drop-sample: the frame under the read point, held
    const float f = float(p - double(i));
    if (mode == INTERP_LINEAR) { const float a = tap(d, i, end, loop); return a + (tap(d, i + 1, end, loop) - a) * f; }
    const auto& w = gaussTable()[size_t(std::min(255, std::max(0, int(f * 256))))];
    return (float(w[0]) * tap(d, i - 1, end, loop) + float(w[1]) * tap(d, i, end, loop) + float(w[2]) * tap(d, i + 1, end, loop) +
            float(w[3]) * tap(d, i + 2, end, loop)) * (1.f / 2048);
}

// ---- the codecs: 16-bit frames in and out
// BLOCK: 9 bytes a block of 16 frames (a header: shift << 4 | filter << 2, then the codes, two a byte, the high nibble
// first). Decoding is the chip's: a code's value (code << shift) >> 1 (a shift past 12 gives -2048 or 0), plus the
// predictor of the last two (filter 1: 15/16 p1; 2: 61/32 p1 - 15/16 p2; 3: 115/64 p1 - 13/16 p2), clamped to 16
// bits and kept to 15 (it wraps). The frames are the 15-bit values doubled
std::vector<uint8_t> blockEncode(const std::vector<int16_t>& in);
std::vector<int16_t> blockDecode(const std::vector<uint8_t>& in, size_t frames);
int blockPredict(int filter, int p1, int p2); // the predictor's part of a decoded frame (15-bit units)
// ADPCM: two codes a byte, the low nibble first, from 0 at step 0
std::vector<uint8_t> adpcmEncode(const std::vector<int16_t>& in);
std::vector<int16_t> adpcmDecode(const std::vector<uint8_t>& in, size_t frames);
extern const int16_t ADPCM_STEPS[89];
// a byte a frame: mu-law (mu 255; a sign and seven bits) or linear (-128..127)
uint8_t mulawEncode(float x);
float mulawDecode(uint8_t b);
// a sample's data through a codec and back
std::vector<float> roundTrip(const std::vector<float>& d, int codec);

// XFADE: the last n frames before the loop's end faded (equal power: cos and sin) into the n before its start, so the
// frame before the end is the frame before the start and the turn round is seamless. n is held to the frames there are
void loopCrossfade(std::vector<float>& d, int loop, int end, int n);

// the operators' copies, made on the song's load and kept while a song uses them (resolveSamples calls this)
void resolveVintage(Song& s, const Bank& b);

} // namespace vin
} // namespace s88
