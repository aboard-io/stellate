#pragma once
#include "VoiceDsp.h"
#include "Vintage.h"

namespace s88::kernels {
using namespace eng;
inline float frame(int mode, FrameRef d, double p, double rate, size_t end, int loop) {
    return mode == vin::INTERP_CUBIC ? vin::cubic(d, p, end, loop) : mode == vin::INTERP_SINC ? vin::readSinc(d, p, rate, end, loop) : vin::read(mode, d, p, end, loop);
}
// One sampler for scalar voices and looping SIMD lanes. Preserve reverse,
// fractional loop endpoints, slices and the one-shot release transition.
// open() finds for a control block what is the same for each of its samples.
struct PcmRead {
    FrameRef d {}, right {};
    double end = 0, st0 = 0, span = 1;
    size_t last = 0;
    int loop = -1, mode = 0;
    bool ready = false, loops = false, rev = false;
    void open(const OpState& s, const Op& o, const Sample* sm) {
        ready = sm != nullptr && sm->data && sm->length() >= 2; // (its frames on their way: it waits where it is)
        if (!ready) return;
        d = sm->data->data();
        right = sm->right ? sm->right->data() : FrameRef{};
        end = std::min(s.end, double(sm->length()));
        last = size_t(end);
        loop = sm->loop; loops = loop >= 0 && o.slice == -1 && loop < int(end) - 1;
        span = std::max(1.0, end - loop);
        st0 = s.st0; mode = o.interp; rev = o.rev != 0;
    }
    float tick(OpState& s, int u, double rate, float pm, float* side = nullptr) const {
        float w = 0;
        if (!ready) return 0;
        double p = s.sp[u];
        if (rev) {
            if (p <= st0) { w = 0; if (u == 0 && loop < 0) { s.done = true; s.st = 0; } }
            else { w = frame(mode, d, std::max(0.0, p), rate, last, -1); s.sp[u] = p - rate; }
        } else {
            // the loop is [loop, end): it comes round when the read point reaches its end (it came round a
            // sample early, so every loop played a sample short: a single-cycle loop of 36 samples 17 cents
            // sharp, of 145 samples 5; a 7000-sample organ loop a quarter of a cent).
            if (loops ? p >= end : p >= end - 1) {
                if (!loops) { if (u == 0) { s.done = true; s.st = 0; } return 0; }
                p = loop + std::fmod(p - end, span);
            }
            if (p < 0) p = 0; // FM can push the read point backwards
            w = frame(mode, d, p, rate, last, loops ? loop : -1); // (INTERP, section 62)
            s.sp[u] = p + rate * (1 + pm * 0.04);
        }
        if (side && right && (!rev || p > st0)) {
            const float r = frame(mode, right, std::max(0., p), rate, last, loops && !rev ? loop : -1);
            *side = .5f * (r - w);
            w += *side;
        }
        return w;
    }
};
} // namespace s88::kernels
