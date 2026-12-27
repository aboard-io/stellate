// A blow that takes a while: wood or felt lies on the metal for a thousandth of a second or a few, pressing harder and then less, and only
// what swings slower than that is set going. So how soft a mallet is needs no filter, and no stroke begins at once.
#pragma once
#include "World.h"
#include "../ModeBank.h"

namespace s88 {
namespace tabletop {

template <int MODES> struct Press {
    // several may lie on the metal at once: each goes on in its own time, and is as soft as it was
    static constexpr int MOST = 4;
    struct One { float kick[MODES] = {}; int from = 0, to = 0, left = 0; float c = 0, s = 0, dc = 1, ds = 0, part = 0; } one[MOST];
    int left = 0, from = 0;                       // samples until none lies there any more; where the last one began
    void rest() { for (One& q : one) q.left = 0; left = 0; }
    // what each of the modes [a, b) is to get, all told, and how long it takes. Where all are busy, the one that is nearest its end gives what
    // it still has: the rest of a raised cosine, which is little by then
    float* start(unit::ModeBank& bank, int a, int b, double seconds, double sr) {
        One* q = one;
        for (One& o : one) if (o.left < q->left) q = &o;
        if (q->left > 0) { const float rest = 0.5f * q->part * std::max(0.f, float(q->left) + q->s / q->ds); for (int i = q->from; i < q->to; ++i) bank.q[i] += q->kick[i - q->from] * rest; }
        const int n = std::max(2, int(seconds * sr));
        q->from = a; q->to = b; q->left = n; q->part = 2 / float(n); q->c = 1; q->s = 0;
        q->dc = float(std::cos(6.283185307179586 / n)); q->ds = float(std::sin(6.283185307179586 / n));
        left = std::max(left, n); from = a;
        return q->kick;
    }
    void tick(unit::ModeBank& bank) {
        if (left <= 0) return;
        --left;
        for (One& q : one) if (q.left > 0) {
            const float x = q.c * q.dc - q.s * q.ds, now = 0.5f * (1 - x) * q.part;
            q.s = q.c * q.ds + q.s * q.dc; q.c = x; --q.left;
            for (int i = q.from; i < q.to; ++i) bank.q[i] += q.kick[i - q.from] * now;
        }
    }
};

} // namespace tabletop
} // namespace s88
