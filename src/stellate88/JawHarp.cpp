// HAND's JAW HARP (docs/HANDS.md): a steel tongue in a frame held against the teeth. The tongue swings at one pitch and no
// other. Twice a swing it passes the narrow gap of the frame and chops the air there, so every overtone of that one pitch
// is in the puffs; the mouth behind it is a resonator, and the tune is which overtone it is shaped to. Breath through the gap
// makes the puffs louder and keeps the tongue moving. As the key is struck the tongue's own next shapes clang, 6.3 and
// 17.5 times over it for a plain bar held at one end.
#include "Hand.h"
#include "Model.h"
#include <algorithm>
#include <cmath>

namespace s88::kind {
namespace {
constexpr double PI = 3.14159265358979323846;
struct Peak { float b0, a1, a2, s1, s2; };
struct Harp {
    double ph, step;
    float swing, fall, blow, puff, was, air, jaw, mouth, wantMouth, clang[2], clangPh[2], clangStep[2], frame, lp, dc, life;
    Peak peak[4];                          // the mouth's first two, the throat, and the frame against the teeth
    float gain[4];
    uint32_t dice;
    double sr;
    bool fresh;
};
float chance(uint32_t& d) { d ^= d << 13; d ^= d >> 17; d ^= d << 5; return float(int32_t(d)) * (1.f / 2147483648.f); }
void shape(Peak& p, double hz, double q, double sr) {
    const double w = 2 * PI * std::min(hz, .42 * sr) / sr, al = s88m::sin(w) / (2 * q), a0 = 1 + al;
    p.b0 = float(al / a0); p.a1 = float(2 * s88m::cos(w) / a0); p.a2 = float(-(1 - al) / a0);
}
float run(Peak& p, float x) {
    const float o = p.b0 * x + p.s1;
    p.s1 = snap0(p.a1 * o + p.s2); p.s2 = snap0(-p.b0 * x + p.a2 * o);
    return snap0(o);
}
// the tongue's pitch, and which of its overtones the mouth asks for. TONGUE at 0: it stands on the song's key, near 73 Hz (a
// harp is bought in one key), and the key played is the overtone nearest to it; at 100 every key is a harp of its own
void set(Harp& h, const Ctl& c, bool first) {
    const bool own = c.op->cons >= 50;
    const double tongue = own ? c.hz : 440 * s88m::pow(2., (38 + ((c.root - 2) % 12 + 12 + 5) % 12 - 5 - 69) / 12.) * (c.hz / (440 * s88m::pow(2., (c.note - 69) / 12.)));
    h.step = tongue / c.sr;
    double over = own ? 3 + c.posY * 11 : c.hz / tongue;
    while (over < 3.5 && !own) over *= 2;
    if (!own) over = std::max(3., std::floor(over + .5)) * s88m::pow(2., (c.posY - .5) * .5);
    h.wantMouth = float(std::clamp(over * tongue, 220., 3400.));
    if (first) h.mouth = h.wantMouth;
    h.blow = c.posZ;
    h.fall = float(s88m::exp(-(c.held ? 1.9 * s88m::pow(6., c.op->damp / 50 - 1.) * (1 - .6 * c.posZ) : 26.) / c.sr));
}
void open(Harp& h) {
    const double m = h.mouth;
    shape(h.peak[0], std::clamp(m * .36, 240., 720.), 5, h.sr);
    shape(h.peak[1], m, 17, h.sr);
    shape(h.peak[2], 2700 + .15 * m, 7, h.sr);
    shape(h.peak[3], 4300, 3, h.sr);
}
void begin(Mem m, const Ctl& c) {
    Harp& h = state<Harp>(m); h = {};
    h.sr = c.sr; h.fresh = true; h.dice = c.seed * 2654435761u | 1u;
    for (int i = 0; i < 4; ++i) (void)chance(h.dice);
    set(h, c, true); open(h);
    h.swing = .35f + .65f * c.vel; h.ph = .25;
    const float hard = (.2f + .8f * c.pos) * c.vel;
    for (int i = 0; i < 2; ++i) { h.clang[i] = (i ? .05f : .11f) * hard; h.clangStep[i] = float(2 * PI * std::min((i ? 17.55 : 6.27) * h.step, .4)); }
    h.frame = hard;
    h.gain[0] = .8f; h.gain[1] = 2.5f; h.gain[2] = .55f; h.gain[3] = .9f;
}
void block(Mem m, const Ctl& c) {
    Harp& h = state<Harp>(m); set(h, c, false);
    h.life += float(c.n / c.sr);
    h.mouth += (h.wantMouth - h.mouth) * float(1 - s88m::exp(-c.n / (.022 * c.sr))); // (a tongue moves in a mouth in a fiftieth of a second)
    open(h);
}
float step(Mem m, float pm) {
    Harp& h = state<Harp>(m);
    h.ph += h.step; if (h.ph >= 1) h.ph -= 1;
    h.swing *= h.fall;
    // where the tongue is, and how open the gap: shut only as it passes, a little to one side, so odd and even both speak
    const float where = h.swing * (s88m::sin(float(2 * PI * h.ph)) + .2f) + .05f * clip(pm, -2, 2);
    const float gap = .055f, shut = gap * gap / (gap * gap + where * where);
    const float air = (.45f + 1.1f * h.blow) * (1 - shut) * (.55f + .45f * h.swing) + .4f * where * h.swing;
    const float hiss = (.012f + .06f * h.blow) * h.blow * (1 - .7f * shut) * chance(h.dice) * std::min(1.f, h.life * 30);
    if (h.fresh) { h.was = air; h.fresh = false; }
    float x = 26.f * (air - h.was) * std::sqrt(h.swing) + hiss; h.was = air;  // (what leaves the lips is how the flow changes)
    float ring = 0;
    for (int i = 0; i < 2; ++i) {
        h.clangPh[i] += h.clangStep[i]; if (h.clangPh[i] > float(2 * PI)) h.clangPh[i] -= float(2 * PI);
        ring += h.clang[i] * s88m::sin(h.clangPh[i]); h.clang[i] = snap0(h.clang[i] * (1 - (i ? 60.f : 26.f) / float(h.sr)));
    }
    x += .5f * ring + .25f * h.frame * chance(h.dice); h.frame = snap0(h.frame * (1 - 420.f / float(h.sr)));
    float y = .10f * x + .10f * ring;
    for (int i = 0; i < 4; ++i) y += h.gain[i] * run(h.peak[i], x);
    if (!std::isfinite(y)) { for (auto& p : h.peak) p.s1 = p.s2 = 0; y = 0; }
    return clip(1.5f * y, -2, 2);
}
bool ended(Mem m) { return state<Harp>(m).swing < 2e-3f; }
} // namespace
const Model HANDS_JAW = { "JAW HARP", begin, block, step, false, ended };
} // namespace s88::kind
