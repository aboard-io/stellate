// Written by tools/materials.mjs from ui/table/materials.json: what the things of the Table are made of, as it is heard (docs/MATERIALS.md).
#pragma once
#include "../Maths.h"
#include <cmath>
#include <cstring>

namespace s88 {
namespace stuff {

/** density kg/m3; along and across the grain, GPa; loss at 1 kHz, which goes as frequency to the power slope; hard, MPa; stiffens: force
 *  goes as the dent to this power; wet: what is left of its stiffness when soaked; swell, % */
struct Material { const char* name; float density, along, across, loss, slope, hard, stiffens, wet, swell; };
#define S88_LOCAL_NAMES FIRED_CLAY,
#define S88_LOCAL_CONTACT { 0.22f, 20.0f, 4.0f, 0.08f, 0.48f, 0.32f, 0.15f, 0.0f },
enum Name : int { NONE = -1,
  SPRUCE, MAPLE, BEECH, BIRCH, WALNUT, CEDAR, ROSEWOOD, GRENADILLA, EBONY, BIRCH_PLY, MAPLE_PLY, CANE, CAST_IRON,
  SPRING_STEEL, IRON, COPPER, BRASS, BRASS_LACQUERED, BRASS_TARNISHED, NICKEL_SILVER, SILVER, BRONZE, ALUMINIUM,
  CHROME, GLASS, HAMMER_FELT, DAMPER_FELT, RED_FELT, YARN, LEATHER, CORK, GUT, NYLON, POLYESTER, CALFSKIN,
  RUBBER, CELLULOID, IVORY_SUBSTITUTE, BONE, HORSEHAIR, BLACK_LACQUER, SHELLAC, CARD, TISSUE, FIRED_CLAY, MANY };
constexpr Material OF[MANY] = {
    {"spruce", 460.0f, 15.0f, 1.17f, 0.007f, 0.3f, 17.0f, 1.5f, 0.7f, 12.0f},
    {"maple", 705.0f, 12.6f, 1.66f, 0.012f, 0.2f, 64.0f, 1.5f, 0.7f, 14.7f},
    {"beech", 710.0f, 14.3f, 2.2f, 0.013f, 0.2f, 64.0f, 1.5f, 0.65f, 17.9f},
    {"birch", 690.0f, 13.9f, 1.08f, 0.012f, 0.2f, 56.0f, 1.5f, 0.7f, 16.8f},
    {"walnut", 610.0f, 11.6f, 1.23f, 0.012f, 0.2f, 45.0f, 1.5f, 0.7f, 12.8f},
    {"cedar", 470.0f, 9.1f, 0.7f, 0.01f, 0.2f, 26.0f, 1.5f, 0.7f, 10.2f},
    {"rosewood", 835.0f, 13.9f, 1.7f, 0.006f, 0.2f, 124.0f, 1.5f, 0.8f, 8.5f},
    {"grenadilla", 1280.0f, 16.4f, 2.6f, 0.006f, 0.2f, 163.0f, 1.5f, 0.85f, 7.7f},
    {"ebony", 1120.0f, 16.9f, 2.4f, 0.008f, 0.2f, 141.0f, 1.5f, 0.8f, 18.0f},
    {"birchPly", 680.0f, 10.5f, 7.0f, 0.02f, 0.1f, 50.0f, 1.5f, 0.6f, 9.0f},
    {"maplePly", 720.0f, 12.6f, 1.7f, 0.014f, 0.2f, 64.0f, 1.5f, 0.7f, 14.7f},
    {"cane", 700.0f, 5.0f, 0.5f, 0.02f, 0.1f, 25.0f, 1.5f, 0.6f, 10.0f},
    {"castIron", 7300.0f, 110.0f, 110.0f, 0.01f, 0.0f, 1960.0f, 1.5f, 1.0f, 0.0f},
    {"springSteel", 7800.0f, 210.0f, 210.0f, 0.0006f, 0.0f, 5900.0f, 1.5f, 1.0f, 0.0f},
    {"iron", 7800.0f, 200.0f, 200.0f, 0.0006f, 0.0f, 1200.0f, 1.5f, 1.0f, 0.0f},
    {"copper", 8940.0f, 117.0f, 117.0f, 0.002f, 0.0f, 490.0f, 1.5f, 1.0f, 0.0f},
    {"brass", 8500.0f, 104.0f, 104.0f, 0.001f, 0.0f, 1080.0f, 1.5f, 1.0f, 0.0f},
    {"brassLacquered", 8500.0f, 104.0f, 104.0f, 0.001f, 0.0f, 1080.0f, 1.5f, 1.0f, 0.0f},
    {"brassTarnished", 8500.0f, 104.0f, 104.0f, 0.001f, 0.0f, 1080.0f, 1.5f, 1.0f, 0.0f},
    {"nickelSilver", 8700.0f, 128.0f, 128.0f, 0.001f, 0.0f, 1200.0f, 1.5f, 1.0f, 0.0f},
    {"silver", 10490.0f, 83.0f, 83.0f, 0.001f, 0.0f, 250.0f, 1.5f, 1.0f, 0.0f},
    {"bronze", 8800.0f, 116.0f, 116.0f, 0.001f, 0.0f, 1500.0f, 1.5f, 1.0f, 0.0f},
    {"aluminium", 2700.0f, 69.0f, 69.0f, 0.0001f, 0.0f, 590.0f, 1.5f, 1.0f, 0.0f},
    {"chrome", 7800.0f, 210.0f, 210.0f, 0.0006f, 0.0f, 8500.0f, 1.5f, 1.0f, 0.0f},
    {"glass", 2500.0f, 70.0f, 70.0f, 0.0015f, 0.0f, 5500.0f, 1.5f, 1.0f, 0.0f},
    {"hammerFelt", 1000.0f, 0.0006f, 0.0006f, 0.3f, 0.0f, 0.6f, 3.0f, 0.5f, 5.0f},
    {"damperFelt", 200.0f, 0.0001f, 0.0001f, 0.4f, 0.0f, 0.05f, 2.5f, 0.5f, 5.0f},
    {"redFelt", 200.0f, 0.0001f, 0.0001f, 0.4f, 0.0f, 0.05f, 2.5f, 0.5f, 5.0f},
    {"yarn", 350.0f, 0.0003f, 0.0003f, 0.35f, 0.0f, 0.15f, 2.5f, 0.6f, 5.0f},
    {"leather", 900.0f, 0.05f, 0.03f, 0.1f, 0.0f, 8.0f, 2.0f, 0.4f, 8.0f},
    {"cork", 180.0f, 0.02f, 0.013f, 0.15f, 0.0f, 1.0f, 1.7f, 0.9f, 1.0f},
    {"gut", 1320.0f, 6.0f, 2.0f, 0.024f, 0.1f, 60.0f, 1.5f, 0.4f, 20.0f},
    {"nylon", 1070.0f, 5.5f, 2.0f, 0.02f, 0.0f, 100.0f, 1.5f, 0.7f, 3.0f},
    {"polyester", 1390.0f, 4.3f, 4.3f, 0.015f, 0.1f, 120.0f, 1.5f, 1.0f, 0.1f},
    {"calfskin", 1200.0f, 3.0f, 3.0f, 0.04f, 0.1f, 40.0f, 1.5f, 0.3f, 20.0f},
    {"rubber", 1100.0f, 0.005f, 0.005f, 0.1f, 0.1f, 3.0f, 1.6f, 1.0f, 0.0f},
    {"celluloid", 1380.0f, 2.1f, 2.1f, 0.03f, 0.0f, 100.0f, 1.5f, 1.0f, 1.0f},
    {"ivorySubstitute", 1190.0f, 3.1f, 3.1f, 0.05f, 0.0f, 190.0f, 1.5f, 1.0f, 0.4f},
    {"bone", 1900.0f, 18.0f, 11.0f, 0.015f, 0.0f, 400.0f, 1.5f, 0.8f, 2.0f},
    {"horsehair", 1300.0f, 6.0f, 2.0f, 0.05f, 0.0f, 40.0f, 1.5f, 0.5f, 10.0f},
    {"blackLacquer", 1200.0f, 3.5f, 3.5f, 0.04f, 0.0f, 180.0f, 1.5f, 1.0f, 0.3f},
    {"shellac", 1150.0f, 4.0f, 4.0f, 0.05f, 0.0f, 150.0f, 1.5f, 0.6f, 1.0f},
    {"card", 750.0f, 4.0f, 2.0f, 0.03f, 0.0f, 5.0f, 1.5f, 0.1f, 15.0f},
    {"tissue", 500.0f, 2.0f, 1.0f, 0.04f, 0.0f, 2.0f, 1.5f, 0.05f, 15.0f},
    {"firedClay", 2100.0f, 30.0f, 30.0f, 0.006f, 0.0f, 950.0f, 1.5f, 1.0f, 0.0f},
};
/** the material of this name, or NONE */
inline int named(const char* name) { for (int i = 0; i < MANY; ++i) if (!std::strcmp(OF[i].name, name)) return i; return NONE; }
/** what it loses of what swings in it, at so many Hz: the part of its energy in one radian */
inline float loss(int m, float hz) { const Material& q = OF[m]; return q.slope > 0.0f ? q.loss * float(s88m::pow(hz * 0.001f, q.slope)) : q.loss; }
/** how fast sound runs along it, m/s */
inline float speed(int m) { return std::sqrt(OF[m].along * 1.0e9f / OF[m].density); }
/** how hard two of them meet, across their grain, as Rough.h asks it: 0.15 rubber on maple, 0.9 steel on it, and between them as the logarithm of
 *  the stiffness that both have together. The softer of the two decides, so steel and brass on wood are nearly one */
inline float meets(int a, int b) { const float e = 1 / (1 / OF[a].across + 1 / OF[b].across), h = 0.9f + 0.1294f * s88m::log(e / 1.647f); return h < 0 ? 0 : h > 1 ? 1 : h; }

} // namespace stuff
} // namespace s88
