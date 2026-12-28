// WHAT THINGS ON THE TABLE ARE MADE OF, as they move, meet and break (docs/PHYSICS.md, "Materials"). What each weighs, how stiff and how hard
// it is and what it loses is in Materials.h, which tools/materials.mjs writes; here is what that has not: what it stands before it breaks, how it
// slides, what it gives back, how rough it is. One line for each, in the order of stuff::Name, and four more that only this table needs.
#pragma once
#include "Materials.h"
#include <algorithm>
#include <cstdint>

namespace s88 {
namespace tabletop {

enum class Of : uint8_t { SPRUCE, MAPLE, BEECH, BIRCH, WALNUT, CEDAR, ROSEWOOD, GRENADILLA, EBONY, BIRCH_PLY, MAPLE_PLY, CANE, CAST_IRON,
    SPRING_STEEL, IRON, COPPER, BRASS, BRASS_LACQUERED, BRASS_TARNISHED, NICKEL_SILVER, SILVER, BRONZE, ALUMINIUM,
    CHROME, GLASS, HAMMER_FELT, DAMPER_FELT, RED_FELT, YARN, LEATHER, CORK, GUT, NYLON, POLYESTER, CALFSKIN,
    RUBBER, CELLULOID, IVORY_SUBSTITUTE, BONE, HORSEHAIR, BLACK_LACQUER, SHELLAC, CARD, TISSUE,
    OAK, BRICK, STONE, CLOTH };
constexpr int MATTERS = int(Of::CLOTH) + 1;
static_assert(int(Of::OAK) == int(stuff::MANY), "Matter.h goes line by line with Materials.h");

struct Matter {
    float poisson;
    float strong, split;             // MPa: pulled or bent along the grain; and the share of it that is left across, where wood splits
    float tough;                     // kJ a square metre: what a crack takes to run through it. Little is brittle
    float slides, springs;           // friction; how much of a slow blow it gives back
    float rough, grain;              // how high its bumps are, thousandths of a millimetre, and how far apart, millimetres
};
// (handbook values, rounded. Woods at 12 % water)
inline constexpr Matter MATTER[MATTERS] = {
    { 0.37f, 70,  0.04f, 6,     0.42f, 0.40f, 15,  1.0f }, // spruce
    { 0.36f, 109, 0.09f, 13,    0.42f, 0.52f, 8,   0.7f }, // maple
    { 0.36f, 105, 0.08f, 12,    0.42f, 0.50f, 10,  0.8f }, // beech
    { 0.36f, 114, 0.08f, 12,    0.42f, 0.50f, 10,  0.8f }, // birch
    { 0.35f, 100, 0.07f, 10,    0.42f, 0.45f, 10,  1.0f }, // walnut
    { 0.36f, 55,  0.05f, 5,     0.42f, 0.38f, 15,  1.0f }, // cedar
    { 0.34f, 125, 0.12f, 12,    0.38f, 0.60f, 5,   0.7f }, // rosewood
    { 0.34f, 190, 0.10f, 14,    0.36f, 0.65f, 2,   0.5f }, // grenadilla
    { 0.34f, 160, 0.09f, 10,    0.36f, 0.62f, 2,   0.5f }, // ebony
    { 0.30f, 60,  0.70f, 10,    0.42f, 0.45f, 10,  0.8f }, // birchPly
    { 0.36f, 90,  0.12f, 12,    0.42f, 0.50f, 8,   0.7f }, // maplePly (parallel-laminated rim/shell)
    { 0.35f, 60,  0.10f, 5,     0.40f, 0.40f, 10,  0.6f }, // cane
    { 0.26f, 200, 1,     1,     0.40f, 0.60f, 25,  1.5f }, // castIron (it does not bend)
    { 0.29f, 1500, 1,    60,    0.35f, 0.85f, 1,   0.3f }, // springSteel
    { 0.29f, 400, 1,     100,   0.38f, 0.75f, 5,   0.5f }, // iron
    { 0.34f, 250, 1,     80,    0.35f, 0.55f, 3,   0.3f }, // copper
    { 0.34f, 350, 1,     50,    0.32f, 0.65f, 2,   0.3f }, // brass
    { 0.34f, 350, 1,     50,    0.30f, 0.65f, 1,   0.4f }, // brassLacquered
    { 0.34f, 350, 1,     50,    0.36f, 0.65f, 4,   0.3f }, // brassTarnished
    { 0.33f, 450, 1,     50,    0.32f, 0.68f, 1,   0.3f }, // nickelSilver
    { 0.33f, 450, 1,     50,    0.32f, 0.68f, 1,   0.3f }, // silver (silver-plated nickel-silver substrate)
    { 0.34f, 400, 1,     30,    0.32f, 0.75f, 3,   0.4f }, // bronze
    { 0.33f, 275, 1,     25,    0.35f, 0.60f, 2,   0.3f }, // aluminium (6061-T6 alloy)
    { 0.29f, 400, 1,     100,   0.20f, 0.75f, 0.2f, 0.3f }, // chrome (chrome-plated steel substrate)
    { 0.22f, 50,  1,     0.01f, 0.25f, 0.92f, 0.2f, 0.2f }, // glass
    { 0.20f, 4,   1,     3,     0.45f, 0.20f, 100, 0.4f }, // hammerFelt
    { 0.20f, 2,   1,     2,     0.45f, 0.12f, 200, 0.6f }, // damperFelt
    { 0.20f, 2,   1,     2,     0.45f, 0.12f, 200, 0.6f }, // redFelt
    { 0.30f, 15,  1,     8,     0.45f, 0.18f, 250, 1.0f }, // yarn
    { 0.45f, 25,  1,     20,    0.60f, 0.30f, 60,  1.0f }, // leather
    { 0.05f, 1,   1,     0.5f,  0.55f, 0.45f, 80,  1.0f }, // cork
    { 0.40f, 350, 1,     15,    0.35f, 0.50f, 5,   0.3f }, // gut
    { 0.39f, 75,  1,     10,    0.25f, 0.65f, 1,   0.3f }, // nylon
    { 0.38f, 170, 1,     15,    0.35f, 0.85f, 1,   0.3f }, // polyester
    { 0.40f, 90,  1,     15,    0.40f, 0.75f, 12,  0.6f }, // calfskin
    { 0.49f, 18,  1,     10,    0.90f, 0.70f, 10,  0.8f }, // rubber
    { 0.38f, 50,  1,     3,     0.35f, 0.88f, 1,   0.3f }, // celluloid
    { 0.37f, 70,  1,     1,     0.30f, 0.72f, 1,   0.4f }, // ivorySubstitute
    { 0.33f, 130, 0.40f, 2,     0.30f, 0.70f, 3,   0.5f }, // bone
    { 0.35f, 150, 1,     5,     0.45f, 0.30f, 10,  0.1f }, // horsehair
    { 0.38f, 60,  1,     0.5f,  0.25f, 0.65f, 0.3f, 0.5f }, // blackLacquer
    { 0.38f, 40,  1,     0.2f,  0.28f, 0.55f, 1,   0.5f }, // shellac
    { 0.30f, 30,  0.50f, 6,     0.40f, 0.30f, 12,  0.3f }, // card
    { 0.30f, 20,  0.50f, 3,     0.40f, 0.10f, 15,  0.2f }, // tissue
    { 0.35f, 95,  0.07f, 10,    0.45f, 0.45f, 18,  1.2f }, // oak
    { 0.20f, 4,   1,     0.05f, 0.60f, 0.08f, 150, 2.0f }, // fired clay, 0.20 Poisson ratio, 0.08 rebound cap including crushing
    { 0.25f, 12,  1,     0.1f,  0.55f, 0.55f, 40,  1.5f }, // stone
    { 0.20f, 20,  1,     10,    0.50f, 0.10f, 200, 0.6f }, // cloth
};
inline constexpr stuff::Material MORE[] = {
    { "oak",   700,  12,     0.96f,  0.012f, 0.2f, 50,   1.5f, 0.65f, 14 },
    { "brick", 1900, 15,     15,     0.015f, 0,    300,  1.5f, 0.9f,  0 },
    { "stone", 2700, 60,     60,     0.005f, 0,    2000, 1.5f, 1,     0 },
    { "cloth", 400,  0.004f, 0.004f, 0.4f,   0,    0.5f, 2.5f, 0.6f,  5 },
};

/** both of those as one, in the units of Bodies.h */
struct Stuff : Matter {
    float dense;                     // grams a cubic centimetre
    float stiff, across;             // Young's modulus, GPa: along the grain, and the share of it that is left across
    float hard;                      // MPa: the pressure that leaves a dent
    float loses;                     // of a swing's strength, the share that goes in every radian (1 / Q), at 1 kHz
};
constexpr Stuff made(Of of) {
    const stuff::Material& m = int(of) < stuff::MANY ? stuff::OF[int(of)] : MORE[int(of) - stuff::MANY];
    return { MATTER[int(of)], m.density * 0.001f, m.along, m.across / m.along, m.hard, m.loss };
}

// ---- of two that touch
// how stiff the place is that both make: 1 / E' = (1 - n^2) / E of the one, and of the other. dyn a square centimetre. Wood is hit across its grain
inline float both(const Stuff& a, const Stuff& b) { return 1e10f / ((1 - a.poisson * a.poisson) / (a.stiff * a.across) + (1 - b.poisson * b.poisson) / (b.stiff * b.across)); }
// how much of the speed comes back: whichever gives more has more of the say, and wood gives across its grain
inline float bounces(float a, const Stuff& of, float b, const Stuff& on) { const float x = 1 / (of.stiff * of.across), y = 1 / (on.stiff * on.across); return (a * x + b * y) / (x + y); }
// how long a blow lasts, seconds (Hertz): grams behind it, the radius of what is round there, cm, and how fast they meet
inline float lasts(float grams, float r, float speed, const Stuff& a, const Stuff& b) {
    const float e = both(a, b);
    return 2.87f * s88m::pow(grams / e * (grams / e) / (std::max(0.02f, r) * std::max(1.f, speed)), 0.2f);
}

} // namespace tabletop
} // namespace s88
