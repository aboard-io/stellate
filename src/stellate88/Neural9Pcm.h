#pragma once
#include "VoiceDsp.h"
#include "Vintage.h"

namespace s88::n9 {
using namespace eng;
inline float frame(int mode, FrameRef d, double p, double rate, size_t end, int loop) {
    return mode == vin::INTERP_CUBIC ? vin::cubic(d, p, end, loop) : mode == vin::INTERP_SINC ? vin::readSinc(d, p, rate, end, loop) : vin::read(mode, d, p, end, loop);
}
// One sampler for scalar voices and looping SIMD lanes. Preserve reverse,
// fractional loop endpoints, slices and the one-shot release transition.
inline float pcm(OpState& s, const Op& o, const VoiceBlock& b, int k, int u, float pm) {
    float w = 0;
    const Sample* sm = b.smp[k];
    if (sm == nullptr || !sm->data || sm->length() < 2) return 0; // (its frames on their way: it waits where it is)
    const FrameRef d = sm->data->data();
    const double end = std::min(s.end, double(sm->length()));
    double p = s.sp[u];
    const double rate = b.srate[k][u];
    const bool loops = sm->loop >= 0 && o.slice == -1 && sm->loop < int(end) - 1;
    if (o.rev) {
        if (p <= s.st0) { w = 0; if (u == 0 && sm->loop < 0) { s.done = true; s.st = 0; } }
        else { w = frame(o.interp, d, std::max(0.0, p), rate, size_t(end), -1); s.sp[u] = p - rate; }
    } else {
        // the loop is [loop, end): it comes round when the read point reaches its end (it came round a
        // sample early, so every loop played a sample short: a single-cycle loop of 36 samples 17 cents
        // sharp, of 145 samples 5; a 7000-sample organ loop a quarter of a cent).
        if (loops ? p >= end : p >= end - 1) {
            if (!loops) { if (u == 0) { s.done = true; s.st = 0; } return 0; }
            p = sm->loop + std::fmod(p - end, std::max(1.0, end - sm->loop));
        }
        if (p < 0) p = 0; // FM can push the read point backwards
        w = frame(o.interp, d, p, rate, size_t(end), loops ? sm->loop : -1); // (INTERP, section 62)
        s.sp[u] = p + rate * (1 + pm * 0.04);
    }
    return w;
}
} // namespace s88::n9
