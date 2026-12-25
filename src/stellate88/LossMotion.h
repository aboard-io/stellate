// One modulation clock per recording. Advance in playback time, even when a
// tempo change makes several stored samples pass the head in one audio frame.
#pragma once
#include <algorithm>
#include <cmath>

namespace s88 {
struct MotionSettings {
    int target = 0, amount = 40, period = 4, shape = 0, offset = 0;
    // Positive periods count sixteenths. Negative periods give hundredths of a Hz.
};

class LossMotion {
public:
    void reset() { *this = LossMotion{}; }
    void recall(double p) { reset(); phase = p - std::floor(p); }
    void restart() { phase = 0; }
    double position() const { return phase; }
    double value() const { return signal; }
    // Playback bends the running transport, even with the write head off.
    // At full depth the tape still travels forward at half speed or faster.
    double playbackDelta() const { return target == 6 ? .5 * amount * signal : 0.; }

    void advance(const MotionSettings& m, double step, double sr) {
        if (m.target == 0 && target == 0) return;
        if (amount == 0) target = m.target;
        const double desired = target == m.target ? m.amount * .01 : 0;
        const double slew = 1 / (.005 * sr);
        amount += std::clamp(desired - amount, -slew, slew);
        if (amount == 0 && target != m.target) { target = m.target; speed = 0; }
        double x = phase + m.offset / 360.;
        x -= std::floor(x);
        const double triangle = 1 - 4 * std::abs(x - .5);
        const double wave = m.shape == 1 ? triangle : m.shape == 2 ? 2*x-1 :
            m.shape == 3 ? (x < .5 ? 1. : -1.) : triangle * (1.5 - .5 * triangle * triangle);
        // Round off fast steps, including a phase restart, before the write head.
        signal += (wave - signal) * std::min(1., 1 / (.002 * sr));
        phase += m.period > 0 ? step / m.period : (-.01 * m.period) / sr;
        phase -= std::floor(phase);
    }

    struct Frame {
        double gain = 1, shift = 0, filter = 0, colour = 0;
    };
    Frame at(long frame, long len, double rate) {
        Frame f;
        if (!target || amount == 0) return f;
        // Bring the read head home at the splice, including for a free clock.
        const double edge = std::min(1., double(std::min(frame,len-1-frame)) /
            std::max(1., std::min(rate*.008, double(len)*.1)));
        const double ramp = edge * edge * (3-2*edge);
        const double depth = amount * ramp;
        const double positive = (signal+1)*.5 * depth;
        switch (target) {
        case 1: f.gain = 1 - positive; break;
        case 2: f.shift = signal * depth * std::min(rate*.012, double(len)*.1); break;
        case 3:
            // Integrate speed into a fractional tape position. A weak spring
            // bounds drift even with an extremely slow or asymmetric waveform.
            speed += .17 * signal - speed / std::max(1., rate*.055);
            f.shift = std::clamp(speed, double(-len)*.1, double(len)*.1) * depth;
            break;
        case 4: f.filter = positive; break;
        case 5: f.colour = positive; break;
        }
        return f;
    }
private:
    int target = 0;
    double phase = 0, amount = 0, signal = 0, speed = 0;
};
} // namespace s88
