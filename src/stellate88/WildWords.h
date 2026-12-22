// What people shout (docs/WILD.md): the words of SHOUT, CROWD and ANSWER (Shout.cpp) and of the units shout and crowd.
#pragma once

namespace s88 {
namespace wild {

// ---- the words: a throat's first three resonances (hertz, a throat of 17.5 cm), the voice, the breath, the time (ms).
// The formants are the usual published averages for men's vowels (Peterson and Barney 1952) and the glides between
struct Part { float f1, f2, f3, voice, breath, ms; };
struct Word { int n, hold; Part p[5]; }; // (hold: the part a held key stays on; the rest follow when it is let go)
constexpr int nWords = 12;
const Word WORDS[nWords] = {
    { 2, 0, { { 730, 1090, 2440, 1, 0, 140 }, { 640, 1190, 2390, .7f, .1f, 120 } } },                                                                   // AH
    { 3, 1, { { 270, 2200, 2950, .8f, 0, 65 }, { 640, 1760, 2450, 1, 0, 170 }, { 600, 1350, 2400, .75f, .1f, 150 } } },                                  // YEAH
    { 4, 2, { { 520, 1800, 2500, 0, .8f, 70 }, { 560, 1800, 2480, 1, .1f, 90 }, { 470, 1950, 2550, 1, 0, 130 }, { 350, 2150, 2750, .7f, 0, 110 } } },     // HEY
    { 4, 2, { { 260, 1100, 2200, .25f, 0, 28 }, { 420, 1050, 2250, .3f, 1, 16 }, { 520, 900, 2400, 1, 0, 150 }, { 380, 800, 2300, .7f, 0, 120 } } },      // GO
    { 3, 1, { { 500, 950, 2400, 0, .8f, 70 }, { 530, 900, 2400, 1, 0, 150 }, { 390, 800, 2300, .7f, 0, 110 } } },                                        // HO
    { 3, 1, { { 290, 610, 2150, .8f, 0, 80 }, { 320, 880, 2250, 1, 0, 200 }, { 300, 950, 2250, .6f, .1f, 140 } } },                                      // WOO
    { 3, 1, { { 570, 860, 2410, 1, 0, 150 }, { 430, 1900, 2550, 1, 0, 110 }, { 360, 2100, 2700, .7f, 0, 90 } } },                                        // OI
    { 3, 1, { { 270, 2150, 2900, .8f, 0, 60 }, { 520, 920, 2400, 1, 0, 150 }, { 380, 800, 2300, .7f, 0, 110 } } },                                       // YO
    { 3, 1, { { 620, 1200, 2400, 0, .9f, 60 }, { 640, 1190, 2390, 1, .1f, 90 }, { 600, 1200, 2390, 0, .6f, 70 } } },                                     // HUH
    { 3, 1, { { 250, 1450, 2500, .35f, 0, 75 }, { 530, 920, 2400, 1, 0, 170 }, { 380, 800, 2300, .7f, 0, 120 } } },                                      // NO
    { 3, 1, { { 290, 610, 2150, .8f, 0, 90 }, { 560, 900, 2400, 1, 0, 200 }, { 640, 1190, 2390, .6f, .1f, 160 } } },                                     // WHOA
    { 4, 1, { { 600, 1190, 2390, .8f, 0, 25 }, { 660, 1190, 2390, 1, 0, 110 }, { 450, 900, 2200, 0, 0, 55 }, { 500, 1100, 2300, 0, .8f, 25 } } },        // UP
};

} // namespace wild
} // namespace s88
