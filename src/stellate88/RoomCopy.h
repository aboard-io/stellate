// Loss Studio: a rectangular room represented by its axial round trips.
// The impulse response is circular so reflections crossing the splice wrap
// into the start of the next recording. No per-block history or allocation.
#pragma once
#include "CopyWord.h"
#include <algorithm>
#include <cmath>
#include <cstdint>

namespace s88 {
struct RoomSettings {
    int depth = 600, width = 400, height = 300; // centimetres
    int reflections = 40, damping = 40, axis = 0; // all, depth, width, height
};

class RoomCopy {
public:
    void prepare(const RoomSettings& room, long len, double rate) {
        const int dimensions[] = {room.depth, room.width, room.height};
        const double amount = std::clamp(room.reflections, 0, 100) * .01;
        const double absorption = std::clamp(room.damping, 0, 100) * .01;
        direct = 1 - amount;
        count = 0;
        double total = 0;
        for (int axis = 0; axis < 3; ++axis) {
            if (room.axis && room.axis != axis + 1) continue;
            const double distance = dimensions[axis] * .02;
            double strength = 1;
            for (int order = 1; order <= 3; ++order) {
                auto& tap = taps[count++];
                const double delay = order * distance * rate / 343.;
                tap.delay = long(delay) % len;
                tap.fraction = delay - std::floor(delay);
                tap.blur = absorption * (.15 + .03 * order);
                tap.weight = strength;
                total += strength;
                strength *= .3 + .52 * amount;
            }
        }
        if (!count) { direct = 1; return; }
        // Every tap is a convex blend. The entire response has unity DC gain
        // and cannot increase the peak, even with coincident walls.
        for (int i = 0; i < count; ++i) taps[i].weight *= amount / total;
    }

    template<class T = int16_t, class Source>
    T sample(const Source& data, long len, long frame, int ch, double colour = 0) const {
        const double input = data[int(2*frame+ch)];
        if (direct == 1) return T(input);
        double out = direct * input;
        for (int i = 0; i < count; ++i) {
            const auto& tap = taps[i];
            long j = frame - tap.delay;
            if (j < 0) j += len;
            const long prev = j ? j-1 : len-1;
            const double b = data[int(2*j+ch)], a = data[int(2*prev+ch)];
            const double before = data[int(2*(prev ? prev-1 : len-1)+ch)];
            const double after = data[int(2*(j+1 == len ? 0 : j+1)+ch)];
            const double x = b + tap.blur * (a + after - 2*b);
            const double y = a + tap.blur * (before + b - 2*a);
            out += tap.weight * (x + tap.fraction * (y-x));
        }
        out += colour * (input - out);
        return copyWord<T>(out);
    }
private:
    struct Tap { long delay; double fraction, blur, weight; };
    Tap taps[9] {};
    int count = 0;
    double direct = 1;
};
} // namespace s88
