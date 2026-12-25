// HAND's CUICA (docs/HANDS.md): a thin stick tied to the middle of a drumhead from inside, rubbed with a wet cloth. The cloth
// takes the stick with it until the skin pulls it away, then catches it again: a bow's stick and slip (Bowed.cpp), with a
// drumhead where the string would be. Only shapes that move at the middle answer, 1 : 2.3 : 3.6 : 4.9. The thumb of the
// other hand presses the skin from outside, which is how it sings: the key says how hard.
#include "Hand.h"
#include "Model.h"
#include <algorithm>
#include <cmath>

namespace s88::kind {
namespace {
constexpr double PI = 3.14159265358979323846;
constexpr int SHAPES = 4;
constexpr double RATIO[SHAPES] = { 1, 2.295, 3.598, 4.903 }, WEIGHT[SHAPES] = { 1, .55, .3, .18 }, WIDE[SHAPES] = { 22, 15, 12, 10 }; // (its Q)
constexpr int TUBE = 4;                    // the shell: a short open tube of brass or tin
constexpr float TUBE_HZ[TUBE] = { 390, 860, 1650, 3100 }, TUBE_Q[TUBE] = { 3.5f, 4, 5, 4 }, TUBE_GAIN[TUBE] = { .7f, 1.f, .75f, .4f };
struct Skin {
    double x[SHAPES], v[SHAPES], c[SHAPES], s[SHAPES], w[SHAPES], fall[SHAPES]; // (where it is and how fast; a turn a sample)
    double yield, hz, sr;                  // yield: how far one sample's push moves the stick
    float b0[TUBE], a1[TUBE], a2[TUBE], s1[TUBE], s2[TUBE];
    double was, over;                     // over: how far the skin is set over the key, so that what is heard is the key
    float force, speed, way, wet, forth, life, breath, lp;
    int since, slips;                      // samples since the cloth last lost it; how often it has
    bool slip;
    uint32_t dice;
    bool held;
};
float chance(uint32_t& d) { d ^= d << 13; d ^= d >> 17; d ^= d << 5; return float(int32_t(d)) * (1.f / 2147483648.f); }

void set(Skin& k, const Ctl& c) {
    // (the thumb arrives with the arm: each rub starts under its note, and falls away from it)
    const double lean = -2.6 * s88m::exp(-k.life / .028) - 3 * std::min(1.f, k.breath * 12);
    k.hz = std::clamp(c.hz * s88m::pow(2., lean / 12), 60., 2400.) * k.over;
    k.yield = 0;
    for (int i = 0; i < SHAPES; ++i) {
        const double w = std::min(2 * PI * k.hz * RATIO[i], 2.6 * c.sr); // (the least a shape is asked for: under Nyquist)
        k.w[i] = w; k.c[i] = s88m::cos(w / c.sr); k.s[i] = s88m::sin(w / c.sr);
        k.fall[i] = s88m::exp(-w / (2 * WIDE[i]) / c.sr);
        k.yield += WEIGHT[i] / c.sr;
    }
    k.force = c.pos; k.wet = c.posY; k.held = c.held && !(c.drum && k.life > .24f); // (a pad has no key to let go of: one rub)
    k.forth = c.op->snap / 100;
}
void begin(Mem m, const Ctl& c) {
    Skin& k = state<Skin>(m); k = {};
    k.sr = c.sr; k.dice = c.seed * 2654435761u | 1u; k.way = 1; k.over = 1.05;
    for (int i = 0; i < 4; ++i) (void)chance(k.dice);
    for (int i = 0; i < TUBE; ++i) {
        const double w = 2 * PI * TUBE_HZ[i] / c.sr, al = s88m::sin(w) / (2 * TUBE_Q[i]), a0 = 1 + al;
        k.b0[i] = float(al / a0) * TUBE_GAIN[i]; k.a1[i] = float(2 * s88m::cos(w) / a0); k.a2[i] = float(-(1 - al) / a0);
    }
    set(k, c);
}
void block(Mem m, const Ctl& c) {
    Skin& k = state<Skin>(m); set(k, c);
    const float dt = float(c.n / c.sr);
    k.life += dt;
    // the arm: off quickly, then a rub that slows a little; back and forth when it is asked to go on
    float reach = 1;
    if (k.forth > .02f) {
        const float turns = k.life * (1.5f + 9 * k.forth), x = turns - float(int(turns));
        reach = s88m::sin(float(PI) * x); reach = std::sqrt(std::max(reach, 0.f)); k.way = int(turns) % 2 ? -1.f : 1.f;
    } else reach = .82f + .18f * s88m::exp(-k.life * 3);
    const float want = k.held ? (.35f + .65f * c.vel) * reach : 0.f;
    k.speed += (want - k.speed) * (1 - s88m::exp(-dt / (k.held ? .007f : .022f)));
    if (!k.held) k.breath += dt;
}
float step(Mem m, float pm) {
    Skin& k = state<Skin>(m);
    double free = 0;
    for (int i = 0; i < SHAPES; ++i) {
        const double x = (k.x[i] * k.c[i] + k.v[i] / k.w[i] * k.s[i]) * k.fall[i], v = (k.v[i] * k.c[i] - k.x[i] * k.w[i] * k.s[i]) * k.fall[i];
        k.x[i] = x; k.v[i] = v; free += v;
    }
    const double cloth = k.way * k.speed * (1 + .05f * chance(k.dice)) + .1 * clip(pm, -2, 2);
    // the push that would hold the stick to the cloth; past what the cloth can hold it slips, and drags less
    const double press = (.25 + 1.9 * k.force) * std::min(1.f, 3 * k.speed) * (.25 + .75 * k.speed) * k.hz * 5.4;
    const double most = press, drag = press * (.18 + .22 * k.wet), knee = .035 + .14 * k.wet;
    double push = (cloth - free) / k.yield;
    ++k.since;
    const bool lost = std::fabs(push) > most;
    if (lost) {
        const double side = push > 0 ? 1 : -1, gap = std::fabs(cloth - free); // gap - yield*f = d; f = drag + (most-drag)*knee/(knee+d)
        const double b = knee + gap + k.yield * drag, q = drag * (knee + gap) + (most - drag) * knee; // yield f^2 - b f + q = 0
        const double root = b * b - 4 * k.yield * q;
        push = side * (root > 0 ? 2 * q / (b + std::sqrt(root)) : most);
    }
    if (lost && !k.slip && k.since > .5 * k.sr / k.hz) { // (a cloth that drags holds the skin back: its thumb leans until the note is right)
        const double heard = k.sr / k.since, want = k.hz / k.over;
        if (++k.slips > 3) k.over = std::clamp(k.over * (1 + .06 * std::clamp(want / heard - 1, -.2, .2)), .9, 1.3);
        k.since = 0;
    }
    k.slip = lost;
    double out = 0;
    for (int i = 0; i < SHAPES; ++i) { k.v[i] += push * WEIGHT[i] / k.sr; out += k.v[i] * (i & 1 ? -.8 : 1); }
    if (!std::isfinite(out)) { for (int i = 0; i < SHAPES; ++i) k.x[i] = k.v[i] = 0; out = 0; }
    float y = float(.45 * out + .8 * (out - k.was) * k.sr / k.w[0]) + (k.slip ? k.speed * .05f * chance(k.dice) : 0.f);
    k.was = out;
    float shell = 0;
    for (int i = 0; i < TUBE; ++i) {
        const float o = k.b0[i] * y + k.s1[i];
        k.s1[i] = k.a1[i] * o + k.s2[i]; k.s2[i] = -k.b0[i] * y + k.a2[i] * o; shell += o;
    }
    const float all = .22f * y + .95f * shell;
    k.lp += .55f * (all - k.lp);
    return clip(.62f * k.lp, -2, 2);
}
bool ended(Mem m) { return state<Skin>(m).breath > .5f; }
} // namespace
const Model HANDS_CUICA = { "CUICA", begin, block, step, false, ended };
} // namespace s88::kind
