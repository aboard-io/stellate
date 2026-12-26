// What a clockwork's hammers beat (table/Pegwheel.h): thirteen things that stand under one, each a struck body of Struck.h.
// Eleven are the measured drums, wood and bronze of StruckTables.h, as heavy as a machine wants them. Two are made here from
// what they are: a TIN, a thin steel can whose wall bends in rings of three and more waves (its lowest rings are not in tune
// with one another, and it is soft, so they die in a tenth of a second); and a pair of WOODEN HANDS, flat boards that shut
// the air between them, three meetings of the boards within a few milliseconds.
// What falls is never the same twice. Who lets it fall may say how and where (Fall): a peg always drops it on the same place.
// Beside that it is a little off each time, by the stroke's own number; what still rings is struck as it moves; and the hammer
// comes up off it and falls once more by itself, which is a second, small blow on what it has just set going.
#pragma once
#include "Struck.h"

namespace s88 {
namespace beaten {

enum What { BIG, SNARE, HANDS, HAT, PLATES, SMALL, BLOCK, TIN, BELL, BAR, SHAKER, JINGLES, WOOD, WHATS };
struct Object {
    int skin;            // Struck.h's, or -1 for the tin and -2 for the hands
    float gain, semis;
    float hard, place;   // how hard the hammer's face is, and where it falls
    float damp;          // 0.5 as recorded, less rings longer
    float noise;         // its dense part: wires, wash
    int note;            // General MIDI's number for it
    float floor;         // how much of the blow goes into the table
    bool skinned;        // water slackens it
    int also = -9;       // a second skin struck with it: the hammer's own knock, the loose lid (-9: none)
    float alsoGain = 0, alsoSemis = 0;
    float loose = 0.2f;  // how much its dense part differs from blow to blow: wires lie on a snare as they please
    float back = 0;      // with how much of its speed the hammer comes up again
    float lips = 0;      // sawn down its middle it has two lips, and this one is so many semitones from the other (0: it is whole)
};
inline const Object& objectOf(int k) {
    static const Object LIST[WHATS] = {
        { 9, 1.95f, 0, 0.72f, 0, 0.47f, 0.42f, 36, 0.05f, true, 28, 0.55f, -5, 0.2f, 0.17f },
        { 11, 0.50f, -2, 0.52f, 0.06f, 0.44f, 0.46f, 38, 0.02f, true, 15, 0.05f, -5, 0.5f, 0.22f },
        { -2, 0.28f, 0, 0.5f, 0, 0.5f, 0.4f, 39, 0, false },
        { 16, 1.9f, 0, 0.42f, 0, 0.55f, 0.42f, 42, 0, false },
        { 17, 0.78f, -1, 0.40f, 0, 0.47f, 0.3f, 46, 0, false, 15, 0.05f, -3, 0.35f },
        { 29, 0.72f, 0, 0.5f, 0, 0.58f, 0.42f, 45, 0.02f, true, 15, 0.07f, -7, 0.2f, 0.24f },
        { 24, 0.8f, -5, 0.36f, 0, 0.5f, 0.35f, 76, 0, false, -9, 0, 0, 0.2f, 0.26f, -4 }, // (a thin lip and a thick one: which of them it falls on, or on both, is where it falls)
        { -1, 0.17f, 0, 0.5f, 0, 0.5f, 0.45f, 56, 0, false, 49, 0.5f, -3, 0.2f, 0.24f },
        { 25, 0.9f, -4, 0.45f, 0, 0.42f, 0.4f, 67, 0, false, 15, 0.10f, -5, 0.2f, 0.18f },
        { 50, 1.2f, 0, 0.45f, 0, 0.52f, 0.4f, 12, 0, false, 15, 0.13f, -9, 0.2f, 0.18f },
        { 6, 1.25f, 0, 0.5f, 0, 0.5f, 0.5f, 82, 0, false },
        { 7, 1.2f, -2, 0.45f, 0, 0.55f, 0.45f, 54, 0, false },
        { 22, 0.8f, -4, 0.5f, 0.2f, 0.5f, 0.5f, 77, 0.3f, false, 15, 0.12f, -8, 0.2f, 0.24f }, // (and the table's own wood sounds with it, Tabletop.cpp)
    };
    return LIST[k < 0 || k >= WHATS ? 0 : k];
}
inline struck::Skin tin() {
    struck::Skin s;
    // (a wall that bends in n waves, and in the next ring along the can: they start low, crowd together towards 2 kHz, and each
    // comes as two close ones, for no can is quite round. The seam and the loose lid take from the high ones first)
    static constexpr double HZ[] = { 388, 401, 566, 733, 751, 934, 1012, 1187, 1214, 1376, 1523, 1702, 1737, 1968, 2215, 2461, 2502, 2874, 3260, 3712, 4155, 4830, 5710, 6900 };
    static constexpr double LOSS[] = { 40, 47, 38, 33, 41, 30, 36, 29, 34, 33, 38, 36, 44, 42, 47, 52, 58, 62, 70, 80, 92, 110, 135, 170 };
    static constexpr double SIZE[] = { 0.16, -0.11, 0.17, 0.26, -0.17, 0.24, -0.30, 0.33, 0.22, -0.31, 0.27, -0.33, 0.24, 0.30, -0.26, 0.27, -0.20, 0.23, -0.21, 0.19, -0.17, 0.14, -0.11, 0.08 };
    s.name = "TIN"; s.nMode = 24; s.nStroke = 1;
    for (int i = 0; i < 24; ++i) { s.hz[i] = HZ[i]; s.loss[i] = LOSS[i]; s.g[0][i] = SIZE[i]; }
    static constexpr double BAND[] = { -200, -200, -200, -52, -44, -38, -33, -29, -27, -28, -31, -36, -44, -60, -200, -200 };
    for (int i = 0; i < 16; ++i) { s.band[0][i] = BAND[i]; s.rise[i] = 0.4; s.fast[i] = 60; s.slow[i] = 24; s.slowDb[i] = -10; }
    s.fc[0] = 1300; s.fc[1] = 2900; s.fc[2] = 5600;
    s.lev[0] = -16; s.lev[2] = 6;
    s.glide = 22; s.glideMs = 18; s.contact = 0.12; s.vary = 2.0; s.varyCents = 9; s.varyLoss = 0.8; s.wander = 0.1;
    return s;
}
inline struck::Skin hands() {
    struck::Skin s;
    static constexpr double HZ[] = { 338, 585, 905, 1140, 1410, 1760, 2230, 2900, 3700, 4900 };
    static constexpr double LOSS[] = { 62, 74, 96, 110, 130, 165, 210, 290, 380, 520 };
    static constexpr double SIZE[] = { 0.20, -0.26, 0.40, -0.44, 0.52, -0.42, 0.34, -0.24, 0.15, -0.08 };
    s.name = "WOODEN HANDS"; s.nMode = 10; s.nStroke = 1;
    for (int i = 0; i < 10; ++i) { s.hz[i] = HZ[i]; s.loss[i] = LOSS[i]; s.g[0][i] = SIZE[i]; }
    for (double& b : s.band[0]) b = -200;
    // (the boards' faces, once they have met: a dense, short, dark tail and not a hiss)
    static constexpr double BAND[] = { -60, -50, -40, -34, -30, -26, -22, -19, -20, -23, -28, -34, -42, -60, -200, -200 };
    for (int i = 0; i < 16; ++i) { s.band[0][i] = BAND[i]; s.rise[i] = 0.6; s.fast[i] = 70; s.slow[i] = 17; s.slowDb[i] = -9; }
    s.fc[0] = 1400; s.fc[1] = 2600; s.fc[2] = 5200;
    s.lev[0] = -16; s.lev[2] = 6;
    s.vary = 1.2; s.varyCents = 14; s.varyLoss = 0.7;
    return s;
}
inline const struck::Skin& skinOf(const Object& o) {
    // (the measured skins, each beaten by a hammer that swings on a loose pin and so lands all over the middle of it)
    struct All { struck::Skin of[WHATS]; All() { for (int k = 0; k < WHATS; ++k) {
        const int n = objectOf(k).skin;
        of[k] = n == -1 ? tin() : n == -2 ? hands() : struck::skinOf(n);
        if (n < 0) continue;
        of[k].vary = std::max(of[k].vary, k == BIG ? 1.6 : 2.8);
        of[k].varyLoss = std::max(of[k].varyLoss, k == BIG ? 0.8 : 1.5);
        of[k].varyCents = std::max(of[k].varyCents, 12.);
    } } };
    static const All SKINS;
    return SKINS.of[&o - &objectOf(0)];
}

// how it falls this time, beside how hard: where (0 its middle, 1 its edge), how hard a face it has, how much it comes up again. -1..1 each
struct Fall { float where = 0, face = 0, back = 0; };

// one object and what still rings of it. A new blow comes on a skin that is moving, so what the last one left goes on under it, a
// little stilled by the hammer's head, and adds to the new or takes from it as they meet; what the one before that left is stilled
struct Body {
    static constexpr int VOICES = 3;
    static constexpr int ALL = VOICES * 2; // (and as many for what strikes with it)
    alignas(64) float mem[ALL][struck::MOST_FLOATS] = {};
    const struck::Skin* skin[ALL] = {};
    struck::Play play[ALL];
    float gain[ALL] = {};
    int next = 0;
    struct More { int after = -1; float force = 0; int voice = 0; } more[6]; // (the boards' second and third meeting; the hammer's own second fall)
    double sr = 48000;

    // off the audio thread: all the skins are worked out at the first call
    void ready(double rate) { sr = rate; (void)skinOf(objectOf(0)); (void)struck::skinOf(15); }
    void reset() { for (auto& s : skin) s = nullptr; for (More& m : more) m = {}; }
    // force 0..1; semis, ring (0..1, a half as it is) and hard (0..1) from the dials; n: the stroke's own number
    void strike(const Object& o, float force, float semis, float ring, float hard, uint32_t n, const Fall& fall = {}) {
        if (o.gain <= 0) return;
        const auto some = [&](uint32_t k) { uint32_t x = n * 2654435761u + k * 40503u + 7; x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu; x ^= x >> 16; return float(x >> 8) * (2.f / 16777216.f) - 1; };
        for (int k = 1; k < VOICES; ++k) for (const int was : { (next + VOICES - k) % VOICES, VOICES + (next + VOICES - k) % VOICES }) if (skin[was]) struck::choke(mem[was], k > 1 ? 34 : o.skinned ? 7 : 2.5);
        for (More& m : more) if (m.voice == next) m.after = -1;
        const struck::Skin& s = skinOf(o);
        const float out = o.lips != 0 ? std::fabs(fall.where) - 0.5f : fall.where; // (how far out it falls: on a lip, how near its edge)
        struck::Play p;
        p.sr = sr;
        p.tune = s88m::pow(2.f, (o.semis + semis + 0.12f * some(1)) / 12);
        p.vel = std::clamp(force * (1 + 0.12f * some(2)), 0.05f, 1.f);
        p.hard = std::clamp(o.hard + (hard - 0.5f) * 0.9f + 0.4f * (force - 0.7f) + 0.13f * some(3) + 0.24f * fall.face, 0.f, 1.f); // (felt pressed hard is hard: a soft blow is a dull one)
        p.place = std::clamp(o.place + 0.30f + 0.28f * out + 0.10f * some(4), 0.f, 1.f);
        p.spot = std::clamp(0.24f + 0.22f * out + 0.05f * some(12), 0.f, 0.6f);
        p.damp = std::clamp(o.damp + (0.5f - ring) * 0.9f + 0.12f * some(9) + 0.10f * out, 0.f, 1.f);
        p.noise = std::clamp(o.noise * (1 + o.loose * some(10)), 0.f, 1.f);
        p.seed = n * 2u + 1;
        skin[next] = &s; play[next] = p; gain[next] = o.gain;
        struck::start(mem[next], s, p, o.skin == -2 ? 0.62f : 1.f);
        if (o.lips != 0) { // (the lip it falls on sounds, and the other with it as they are one block)
            const int k = VOICES + next;
            const float m = std::clamp(0.5f + 1.6f * fall.where + 0.12f * some(13), 0.f, 1.f), far = m * m * (3 - 2 * m);
            struck::Play q = p;
            q.tune = p.tune * s88m::pow(2.f, o.lips / 12);
            q.damp = std::clamp(p.damp - 0.12f, 0.f, 1.f);
            q.seed = p.seed + 77777;
            skin[k] = &s; play[k] = q;
            gain[next] = o.gain * std::sqrt(1 - 0.97f * far); gain[k] = 1.15f * o.gain * std::sqrt(0.03f + 0.97f * far);
            struck::start(mem[k], s, q, 1.f);
        }
        if (o.also >= 0) { // (what strikes sounds too)
            const int k = VOICES + next;
            const struck::Skin& t = struck::skinOf(o.also);
            struck::Play q = p;
            q.tune = s88m::pow(2.f, (o.alsoSemis + 0.6f * some(7)) / 12);
            q.damp = std::clamp(0.5f + 0.1f * some(8), 0.f, 1.f);
            q.seed = p.seed + 77777;
            skin[k] = &t; play[k] = q; gain[k] = o.alsoGain;
            struck::start(mem[k], t, q, 1.f);
        }
        if (o.skin == -2) for (int k = 0; k < 2; ++k) for (More& m : more) if (m.after < 0) {
            m = { int((k ? 9.5f + 1.6f * some(5) : 4.4f + 1.1f * some(6)) * 0.001f * float(sr)), k ? 0.95f : 0.7f, next };
            break;
        }
        if (o.back > 0) for (More& m : more) if (m.after < 0) { // (up with a part of its speed, and down again: the harder it fell, the later)
            const float up = o.back * (1 + 0.45f * fall.back + 0.12f * some(11));
            m = { int(2 * up * 0.085f * std::sqrt(force) * float(sr)), up, next };
            break;
        }
        next = (next + 1) % VOICES;
    }
    float tick() {
        for (More& m : more) if (m.after >= 0 && m.after-- == 0 && skin[m.voice]) struck::again(mem[m.voice], *skin[m.voice], play[m.voice], m.force);
        float v = 0;
        for (int i = 0; i < ALL; ++i) if (skin[i]) {
            v += struck::tick(mem[i]) * gain[i];
            if (struck::done(mem[i])) skin[i] = nullptr;
        }
        return v;
    }
    bool still() const { for (const More& m : more) if (m.after >= 0) return false; for (auto* s : skin) if (s) return false; return true; }
};

} // namespace beaten
} // namespace s88
