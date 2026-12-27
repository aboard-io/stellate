// WHAT THINGS ON THE TABLE ARE MADE OF (docs/PHYSICS.md, "Materials"). One line a stuff: what it weighs, how it gives, what it stands
// before it breaks, how it slides and what it is like to run a finger over. Everything that moves, breaks or is heard by a blow goes by
// these numbers, and by no others. thing.spl says `of oak`; the word is the name here.
#pragma once
#include "../Maths.h"
#include <algorithm>
#include <cmath>
#include <cstdint>

namespace s88 {
namespace tabletop {

enum class Of : uint8_t { OAK, BEECH, SPRUCE, WALNUT, ROSEWOOD, STEEL, IRON, BRASS, BRONZE, GLASS, STONE, BRICK, IVORY, PLASTIC, CELLULOID, SKIN, LEATHER, RUBBER, FELT, CLOTH };

struct Material {
    const char* name;
    float dense;                     // grams a cubic centimetre
    float stiff, across;             // Young's modulus, GPa: along the grain, and the share of it that is left across
    float poisson;
    float hard;                      // MPa: the pressure that leaves a dent
    float strong, split;             // MPa: pulled or bent along the grain; and the share that is left across it, where wood splits
    float tough;                     // kJ a square metre: what a crack takes to run through it. Little is brittle
    float slides, springs;           // friction; how much of a slow blow it gives back
    float rough, grain;              // how high its bumps are, thousandths of a millimetre, and how far apart, millimetres
    float loses;                     // of a swing's strength, the share that goes in every radian (1 / Q)
};

// (handbook values, rounded. Woods at 12 % water)
inline constexpr Material MATERIAL[] = {
    { "oak",       0.70f,  12.f,  0.08f, 0.35f,   35, 95,  0.07f,  10.f, 0.45f, 0.45f,  18, 1.2f, 0.0100f },
    { "beech",     0.71f,  14.f,  0.09f, 0.36f,   38, 105, 0.08f,  12.f, 0.42f, 0.50f,  10, 0.8f, 0.0095f },
    { "spruce",    0.43f,  11.f,  0.05f, 0.37f,   14, 70,  0.04f,   6.f, 0.42f, 0.40f,  15, 1.0f, 0.0080f },
    { "walnut",    0.62f,  11.5f, 0.07f, 0.35f,   30, 95,  0.07f,  10.f, 0.42f, 0.45f,  10, 1.0f, 0.0090f },
    { "rosewood",  0.88f,  14.f,  0.12f, 0.34f,   75, 125, 0.12f,  12.f, 0.38f, 0.60f,   5, 0.7f, 0.0055f },
    { "steel",     7.85f,  205.f, 1.f,   0.29f, 1800, 700, 1.f,   100.f, 0.35f, 0.80f,   2, 0.3f, 0.0004f },
    { "iron",      7.20f,  110.f, 1.f,   0.26f, 2000, 200, 1.f,     1.f, 0.40f, 0.60f,  25, 1.5f, 0.0020f }, // (cast: it does not bend)
    { "brass",     8.50f,  100.f, 1.f,   0.34f, 1100, 350, 1.f,    50.f, 0.32f, 0.65f,   2, 0.3f, 0.0008f },
    { "bronze",    8.70f,  110.f, 1.f,   0.34f, 1500, 400, 1.f,    30.f, 0.32f, 0.75f,   3, 0.4f, 0.0004f },
    { "glass",     2.50f,  70.f,  1.f,   0.22f, 5500, 50,  1.f,    0.01f, 0.25f, 0.92f, 0.2f, 0.2f, 0.0010f },
    { "stone",     2.70f,  60.f,  1.f,   0.25f, 2000, 12,  1.f,    0.1f, 0.55f, 0.55f,  40, 1.5f, 0.0040f },
    { "brick",     1.90f,  15.f,  1.f,   0.20f,  300, 4,   1.f,   0.05f, 0.60f, 0.35f, 150, 2.0f, 0.0120f },
    { "ivory",     1.85f,  12.f,  1.f,   0.30f,  350, 60,  1.f,     1.f, 0.30f, 0.75f,   1, 0.4f, 0.0100f },
    { "plastic",   1.10f,   2.8f, 1.f,   0.38f,  100, 50,  1.f,     3.f, 0.35f, 0.65f,   2, 0.4f, 0.0200f },
    { "celluloid", 1.40f,   2.2f, 1.f,   0.38f,   90, 50,  1.f,     3.f, 0.35f, 0.88f,   1, 0.3f, 0.0150f },
    { "skin",      1.39f,   4.5f, 1.f,   0.38f,  150, 170, 1.f,    15.f, 0.40f, 0.85f,   3, 0.4f, 0.0100f },
    { "leather",   0.95f,  0.12f, 1.f,   0.45f,   20, 25,  1.f,    20.f, 0.60f, 0.30f,  60, 1.0f, 0.1200f },
    { "rubber",    1.15f, 0.006f, 1.f,   0.49f,    5, 18,  1.f,    10.f, 0.90f, 0.70f,  10, 0.8f, 0.0900f },
    { "felt",      0.30f, 0.002f, 1.f,   0.20f,  0.5f, 3,  1.f,     2.f, 0.45f, 0.15f, 200, 0.6f, 0.4000f },
    { "cloth",     0.40f, 0.004f, 1.f,   0.20f,  0.5f, 20, 1.f,    10.f, 0.50f, 0.10f, 200, 0.6f, 0.5000f },
};
constexpr int MATERIALS = int(sizeof MATERIAL / sizeof *MATERIAL);
inline const Material& made(Of of) { return MATERIAL[int(of)]; }

// ---- of two that touch
// how stiff the place is that both make: 1 / E' = (1 - n^2) / E of the one, and of the other. dyn a square centimetre. Wood is hit across its grain
inline float both(const Material& a, const Material& b) { return 1e10f / ((1 - a.poisson * a.poisson) / (a.stiff * a.across) + (1 - b.poisson * b.poisson) / (b.stiff * b.across)); }
// how much of the speed comes back: whichever gives more has more of the say
inline float bounces(float a, const Material& of, float b, const Material& on) { return (a / of.stiff + b / on.stiff) / (1 / of.stiff + 1 / on.stiff); }
// how long a blow lasts, seconds (Hertz): grams behind it, the radius of what is round there, cm, and how fast they meet
inline float lasts(float grams, float r, float speed, const Material& a, const Material& b) {
    const float e = both(a, b);
    return 2.87f * s88m::pow(grams / e * (grams / e) / (std::max(0.02f, r) * std::max(1.f, speed)), 0.2f);
}

} // namespace tabletop
} // namespace s88
