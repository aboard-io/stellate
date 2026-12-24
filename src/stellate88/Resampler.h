// Offline multi-channel mastering-grade sample-rate conversion built on r8brain-free-src
// (third_party/r8brain, MIT). Sample rate converter designed by Aleksey Vaneev of Voxengo.
// For zero-allocation real-time per-voice playback, continue using Sinc.h.
#pragma once
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <vector>

#ifndef R8B_PFFFT
#define R8B_PFFFT 0
#endif

#if defined(__clang__)
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wshadow"
#pragma clang diagnostic ignored "-Wconversion"
#pragma clang diagnostic ignored "-Wsign-conversion"
#pragma clang diagnostic ignored "-Wunused-parameter"
#pragma clang diagnostic ignored "-Wold-style-cast"
#pragma clang diagnostic ignored "-Wdouble-promotion"
#pragma clang diagnostic ignored "-Wimplicit-fallthrough"
#elif defined(__GNUC__)
#pragma GCC diagnostic push
#pragma GCC diagnostic ignored "-Wshadow"
#pragma GCC diagnostic ignored "-Wconversion"
#pragma GCC diagnostic ignored "-Wsign-conversion"
#pragma GCC diagnostic ignored "-Wunused-parameter"
#pragma GCC diagnostic ignored "-Wimplicit-fallthrough"
#endif

#include "../../third_party/r8brain/CDSPResampler.h"

#if defined(__clang__)
#pragma clang diagnostic pop
#elif defined(__GNUC__)
#pragma GCC diagnostic pop
#endif

namespace s88 {

// Resamples interleaved float audio (channels >= 1) from srcRate to dstRate using r8b::CDSPResampler24
// (linear-phase, 24-bit+ SNR). Output is latency-aligned and sized to round(inFrames * dstRate / srcRate).
// Returns false on invalid arguments.
inline bool resampleOffline(const float* in,
                            size_t inFrames,
                            int channels,
                            double srcRate,
                            double dstRate,
                            std::vector<float>& out) {
    if (in == nullptr || inFrames == 0 || channels <= 0 || !(srcRate > 0.0) || !(dstRate > 0.0)) {
        return false;
    }
    if (!std::isfinite(srcRate) || !std::isfinite(dstRate)) return false;

    if (std::fabs(srcRate - dstRate) <= 1e-6 * dstRate) {
        out.assign(in, in + inFrames * size_t(channels));
        return true;
    }

    const size_t outFrames = std::max<size_t>(1, size_t(std::llround(double(inFrames) * dstRate / srcRate)));
    out.assign(outFrames * size_t(channels), 0.f);

    const int maxIn = int(std::min<size_t>(inFrames, 4096));
    std::vector<double> chIn(size_t(maxIn), 0.0);
    std::vector<double> chOut(outFrames, 0.0);

    for (int c = 0; c < channels; ++c) {
        r8b::CDSPResampler24 res(srcRate, dstRate, maxIn);
        size_t inPos = 0;
        size_t outPos = 0;
        while (outPos < outFrames) {
            int nIn = maxIn;
            if (inPos < inFrames) {
                nIn = int(std::min<size_t>(size_t(maxIn), inFrames - inPos));
                for (int i = 0; i < nIn; ++i) {
                    const float v = in[(inPos + size_t(i)) * size_t(channels) + size_t(c)];
                    chIn[size_t(i)] = std::isfinite(v) ? double(v) : 0.0;
                }
                inPos += size_t(nIn);
            } else {
                std::fill(chIn.begin(), chIn.end(), 0.0);
            }
            double* op = nullptr;
            const int got = res.process(chIn.data(), nIn, op);
            if (got > 0 && op != nullptr) {
                const size_t copyN = std::min<size_t>(size_t(got), outFrames - outPos);
                for (size_t i = 0; i < copyN; ++i) chOut[outPos + i] = op[i];
                outPos += copyN;
            }
        }
        for (size_t i = 0; i < outFrames; ++i) {
            const float v = float(chOut[i]);
            out[i * size_t(channels) + size_t(c)] = std::isfinite(v) ? v : 0.f;
        }
    }
    return true;
}

} // namespace s88
