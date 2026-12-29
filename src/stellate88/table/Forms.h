// written by tools/table-things.mjs from ui/table/things/*/thing.spl. Change those, and run it again
// the solids that things are for one another, and the bodies they are made of: forms::THING::NAME is its number, and LIST[that] the body itself (Bodies.h)
#pragma once
#include "Bodies.h"

namespace s88 {
namespace tabletop {
inline const Of accordion_of[] = { Of::BIRCH_PLY, Of::BLACK_LACQUER, Of::BLACK_LACQUER, Of::BLACK_LACQUER, Of::CARD, Of::BIRCH_PLY, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid accordion_parts[] = {
    Solid{ Solid::BOX, -14.6f, -0.175f, 55.7f, 48.5f, 19.7f, 17.8f, 0.f, -90.f }.weighed(4529.15646f),
    Solid{ Solid::BOX, -14.6f, -0.625f, 102.5f, 2.4f, 17.6f, 17.8f, 0.f, -90.f }.weighed(477.64645f),
    Solid{ Solid::BOX, -14.6f, -0.625f, 55.f, 2.4f, 17.6f, 17.8f, 0.f, -90.f }.weighed(477.64645f),
    Solid{ Solid::BOX, -8.3f, 7.9f, 55.7f, 48.5f, 3.55f, 5.6f, 0.f, -90.f }.weighed(1160.69841f),
    Solid{ Solid::BOX, 2.1f, -0.175f, 58.95f, 42.f, 17.9f, 15.8f, 0.f, -90.f }.weighed(250.68406f),
    Solid{ Solid::BOX, 14.8f, 0.175f, 58.8f, 42.3f, 19.7f, 17.4f, 0.f, -90.f }.weighed(4001.25989f),
    Solid{ Solid::BOX, -14.80455f, 5.275f, 96.91f, 5.56f, 6.f, 16.40911f, 0.f, -90.f }.weighed(136.97033f),
    Solid{ Solid::BOX, -14.92966f, 5.275f, 91.27f, 6.068f, 6.f, 16.15889f, 0.f, -90.f }.weighed(135.01444f),
    Solid{ Solid::BOX, -15.03871f, 5.275f, 85.63f, 6.068f, 6.f, 15.94079f, 0.f, -90.f }.weighed(132.73048f),
    Solid{ Solid::BOX, -15.13377f, 5.275f, 79.99f, 6.068f, 6.f, 15.75067f, 0.f, -90.f }.weighed(131.35973f),
    Solid{ Solid::BOX, -15.21664f, 5.275f, 74.35f, 6.14834f, 6.f, 15.58494f, 0.f, -90.f }.weighed(129.26548f),
    Solid{ Solid::BOX, -15.28887f, 5.275f, 69.53167f, 5.48333f, 6.f, 15.44048f, 0.f, -90.f }.weighed(111.78381f),
    Solid{ Solid::BOX, -15.35183f, 5.275f, 64.04834f, 6.46166f, 6.f, 15.31456f, 0.f, -90.f }.weighed(126.63264f),
    Solid{ Solid::BOX, -15.40671f, 5.275f, 58.565f, 6.305f, 6.f, 15.20479f, 0.f, -90.f }.weighed(125.40363f),
    Solid{ Solid::BOX, -15.45455f, 4.485f, 57.43f, 1.8f, 4.42f, 15.10911f, 0.f, -90.f }.weighed(31.4269f),
    Solid{ Solid::CYLINDER, -1.5f, -0.175f, 0.f, 20.f, 1.45f }.weighed(1864.68305f),
    Solid{ Solid::CYLINDER, -1.5f, -0.175f, 0.f, 1.f, 53.f }.weighed(246.75954f),
    Solid{ Solid::BOX, -1.5f, -0.175f, 53.f, 49.f, 20.f, 2.f }.weighed(1501.36f),
};
inline const Of agogo_of[] = { Of::CHROME, Of::SPRING_STEEL, Of::IRON, Of::IRON, Of::BEECH, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid agogo_parts[] = {
    Solid{ Solid::BOX, 0.75f, -18.35f, 70.f, 4.f, 4.f, 19.1f }.weighed(274.72049f),
    Solid{ Solid::BOX, 0.444f, -19.8f, 85.9f, 15.388f, 13.9f, 4.2f }.weighed(187.45883f),
    Solid{ Solid::BOX, -6.05f, -5.3f, 82.3f, 9.6f, 18.5f, 9.6f }.weighed(315.6301f),
    Solid{ Solid::BOX, 6.95f, -6.15f, 85.f, 7.8f, 14.8f, 7.8f }.weighed(198.0491f),
    Solid{ Solid::BOX, 1.75f, 13.45f, 95.7f, 1.8f, 26.6f, 1.8f }.weighed(28.41696f),
    Solid{ Solid::CYLINDER, 0.75f, -18.35f, 0.f, 16.19857f, 1.45f }.weighed(1325.16903f),
    Solid{ Solid::CYLINDER, 0.75f, -18.35f, 0.f, 1.f, 68.f }.weighed(316.59714f),
    Solid{ Solid::BOX, 0.75f, -18.35f, 68.f, 13.f, 13.f, 2.f }.weighed(258.908f),
};
inline const Of airbed_of[] = { Of::NYLON, Of::NYLON, Of::NYLON, Of::NYLON, Of::NYLON, Of::NYLON, Of::NYLON, Of::NYLON, Of::NYLON, Of::NYLON, Of::NYLON };
inline const Solid airbed_parts[] = {
    { Solid::BOX, -9.f, 0.f, 0.f, 45.6f, 96.f, 15.2f },
    { Solid::BOX, -9.f, 48.9f, 4.f, 3.6f, 2.4f, 4.f },
    { Solid::BOX, -7.4f, -13.f, 0.f, 37.9f, 40.8f, 26.8f },
    { Solid::BOX, 23.4f, -7.5f, 2.6f, 28.8f, 13.6f, 18.4f },
    { Solid::BOX, 21.7f, 7.f, 3.4f, 24.6f, 11.6f, 15.8f },
    { Solid::BOX, 20.4f, 19.f, 3.9f, 21.f, 10.f, 13.6f },
    { Solid::CYLINDER, -9.f, 20.f, 0.f, 1.9f, 16.5f },
    { Solid::BOX, 15.1f, 35.9f, 2.8f, 10.2f, 21.4f, 7.9f },
    { Solid::BOX, 23.f, -39.f, 0.f, 15.f, 13.4f, 8.7f },
    { Solid::BOX, 18.3f, -26.2f, 0.f, 17.f, 14.6f, 4.4f },
};
inline const Of alto_sax_of[] = { Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::RUBBER, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::BEECH };
inline const Solid alto_sax_parts[] = {
    Solid{ Solid::BOX, 4.20162f, 0.f, 82.51128f, 16.25f, 5.85f, 11.05f }.weighed(174.29276f),
    Solid{ Solid::BOX, 4.20162f, 0.f, 96.97628f, 11.4f, 1.f, 1.f }.weighed(44.43469f),
    Solid{ Solid::BOX, -0.99838f, 0.f, 90.63628f, 5.24233f, 5.24233f, 45.36372f }.weighed(321.74874f),
    Solid{ Solid::BOX, 9.40162f, 0.f, 89.58488f, 6.868f, 6.868f, 11.99281f }.weighed(227.37526f),
    Solid{ Solid::BOX, 10.95f, 0.f, 98.82589f, 15.09675f, 12.f, 14.59016f }.weighed(241.51822f),
    Solid{ Solid::BOX, -6.24838f, 0.f, 134.47242f, 13.55516f, 3.05516f, 13.05516f }.weighed(57.10191f),
    Solid{ Solid::BOX, -14.99838f, 0.f, 144.72f, 7.f, 3.26f, 2.56f }.weighed(34.109f),
    Solid{ Solid::BOX, 9.40162f, 2.696f, 90.33628f, 6.384f, 5.992f, 10.49f }.weighed(92.65614f),
    Solid{ Solid::BOX, -0.99838f, -1.53558f, 92.73628f, 3.3f, 5.07116f, 23.80368f }.weighed(82.6493f),
    Solid{ Solid::BOX, 8.80662f, 3.51144f, 90.63628f, 5.89f, 2.19365f, 10.05f }.weighed(158.8475f),
    Solid{ Solid::BOX, -1.74838f, 2.07168f, 114.6f, 4.3f, 2.20834f, 10.4f }.weighed(120.79508f),
    Solid{ Solid::BOX, -2.40585f, 2.21571f, 100.6f, 4.63771f, 2.48713f, 10.8f }.weighed(137.7159f),
    Solid{ Solid::BOX, 1.10855f, 2.1542f, 91.65f, 3.30711f, 4.86823f, 10.65f }.weighed(168.0634f),
    Solid{ Solid::BOX, 0.67585f, 1.2288f, 120.4f, 2.24426f, 3.77492f, 13.5f }.weighed(126.71406f),
    Solid{ Solid::BOX, -3.32359f, -0.57926f, 105.2f, 2.61268f, 4.11187f, 15.8f }.weighed(150.03319f),
    Solid{ Solid::BOX, -0.22338f, -1.8044f, 124.5f, 3.05f, 2.20012f, 10.1f }.weighed(75.34996f),
    Solid{ Solid::CYLINDER, -0.99838f, -7.5f, 0.f, 17.97618f, 1.45f }.weighed(1563.34912f),
    Solid{ Solid::CYLINDER, -0.99838f, -7.5f, 0.f, 1.f, 121.02997f }.weighed(563.49621f),
    Solid{ Solid::BOX, -0.99838f, -4.58648f, 120.47997f, 1.1f, 5.82704f, 1.1f }.weighed(28.14393f),
};
inline const Of anvil_of[] = { Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL };
inline const Solid anvil_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 6.f, 2.4f, 171.f },
    { Solid::BOX, 0.f, -4.4f, 5.4f, 4.f, 5.f, 4.f },
    { Solid::BOX, -8.f, -0.8f, 6.f, 15.f, 7.4f, 19.f },
    { Solid::BOX, -2.6f, 0.f, 88.f, 6.f, 2.f, 88.f },
};
inline const Of applause_hands_of[] = { Of::WALNUT, Of::IRON, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid applause_hands_parts[] = {
    Solid{ Solid::BOX, -3.2f, 0.f, 78.f, 58.f, 24.f, 12.8f }.weighed(1865.30225f),
    Solid{ Solid::BOX, 0.f, 0.f, 78.5f, 65.6f, 24.f, 12.2f }.weighed(1219.12191f),
    Solid{ Solid::BOX, -22.6f, -5.532f, 85.1f, 7.4f, 8.696f, 20.2f }.weighed(211.60422f),
    Solid{ Solid::BOX, -12.9f, -5.532f, 85.1f, 7.4f, 8.696f, 20.2f }.weighed(211.60422f),
    Solid{ Solid::BOX, -3.2f, -5.532f, 85.1f, 7.4f, 8.696f, 20.2f }.weighed(211.60422f),
    Solid{ Solid::BOX, 6.5f, -5.532f, 85.1f, 7.4f, 8.696f, 20.2f }.weighed(211.60422f),
    Solid{ Solid::BOX, 16.2f, -5.532f, 85.1f, 7.4f, 8.696f, 20.2f }.weighed(211.60422f),
    Solid{ Solid::BOX, -22.6f, 5.668f, 85.1f, 7.4f, 8.696f, 20.2f }.weighed(211.60422f),
    Solid{ Solid::BOX, -12.9f, 5.668f, 85.1f, 7.4f, 8.696f, 20.2f }.weighed(211.60422f),
    Solid{ Solid::BOX, -3.2f, 5.668f, 85.1f, 7.4f, 8.696f, 20.2f }.weighed(211.60422f),
    Solid{ Solid::BOX, 6.5f, 5.668f, 85.1f, 7.4f, 8.696f, 20.2f }.weighed(211.60422f),
    Solid{ Solid::BOX, 16.2f, 5.668f, 85.1f, 7.4f, 8.696f, 20.2f }.weighed(211.60422f),
    Solid{ Solid::CYLINDER, -3.2f, 0.f, 0.f, 14.f, 1.45f }.weighed(1064.8587f),
    Solid{ Solid::CYLINDER, -3.2f, 0.f, 0.f, 1.f, 76.f }.weighed(353.84386f),
    Solid{ Solid::BOX, -3.2f, 0.f, 76.f, 58.f, 24.f, 2.f }.weighed(2132.544f),
};
inline const Of automaton_of[] = { Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH };
inline const Solid automaton_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 0.f, 17.f, 6.f },
    { Solid::CYLINDER, 0.f, 0.f, 6.f, 3.f, 15.f },
    { Solid::BOX, 0.f, 0.f, 20.f, 26.f, 22.f, 58.f },
    { Solid::BOX, 0.f, 0.f, 78.f, 38.f, 32.f, 57.f },
    { Solid::BOX, 0.f, 0.f, 135.f, 56.f, 26.f, 63.f },
};
inline const Of axe_of[] = { Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL };
inline const Solid axe_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 6.f, 2.f, 120.f },
    { Solid::BOX, -4.4f, 0.f, 5.4f, 5.f, 4.f, 4.f },
    { Solid::BOX, -4.f, -1.8f, 6.f, 3.f, 7.6f, 117.f },
    { Solid::BOX, -2.f, -1.f, 43.f, 35.f, 6.4f, 89.f },
};
inline const Of baffle_of[] = { Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH };
inline const Solid baffle_parts[] = {
    { Solid::BOX, 0.f, 0.f, 6.f, 8.f, 110.f, 154.f },
    { Solid::BOX, 0.f, -45.f, 0.f, 42.f, 6.f, 6.f },
    { Solid::BOX, 0.f, 45.f, 0.f, 42.f, 6.f, 6.f },
};
inline const Of bagpipe_of[] = { Of::LEATHER, Of::GRENADILLA, Of::IVORY_SUBSTITUTE, Of::EBONY, Of::EBONY, Of::RUBBER, Of::RUBBER, Of::RUBBER, Of::RUBBER, Of::RUBBER, Of::RUBBER, Of::RUBBER, Of::RUBBER, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid bagpipe_parts[] = {
    Solid{ Solid::BOX, -0.9f, 0.f, 112.2f, 58.4f, 20.6f, 20.6f }.weighed(680.30309f),
    Solid{ Solid::BOX, -3.392f, 0.f, 129.195f, 21.03067f, 4.212f, 94.f }.weighed(997.91057f),
    Solid{ Solid::BOX, -3.336f, 0.f, 152.69501f, 20.03066f, 3.1f, 40.56667f }.weighed(234.8849f),
    Solid{ Solid::BOX, 17.204f, 0.f, 127.444f, 1.9f, 1.9f, 25.7f }.weighed(64.44223f),
    Solid{ Solid::BOX, 28.3f, 0.f, 77.1f, 3.6f, 3.6f, 47.1f }.weighed(235.642f),
    Solid{ Solid::BOX, 28.3f, 1.5655f, 108.22f, 0.76f, 1.76f, 1.64f }.weighed(0.9571f),
    Solid{ Solid::BOX, 28.3f, 1.62234f, 104.85333f, 0.79333f, 1.79333f, 1.69f }.weighed(0.98069f),
    Solid{ Solid::BOX, 28.3f, 1.67919f, 101.48667f, 0.82667f, 1.82667f, 1.74f }.weighed(1.00517f),
    Solid{ Solid::BOX, 28.3f, 1.73603f, 98.12f, 0.86f, 1.86f, 1.79f }.weighed(1.03053f),
    Solid{ Solid::BOX, 28.3f, 1.79287f, 94.75333f, 0.89333f, 1.89333f, 1.84f }.weighed(1.05679f),
    Solid{ Solid::BOX, 28.3f, 1.84972f, 91.38667f, 0.92667f, 1.92667f, 1.89f }.weighed(1.08394f),
    Solid{ Solid::BOX, 28.3f, 1.90656f, 88.02f, 0.96f, 1.96f, 1.94f }.weighed(1.11198f),
    Solid{ Solid::BOX, 28.3f, -1.52477f, 110.62f, 0.76f, 1.76f, 1.64f }.weighed(0.9571f),
    Solid{ Solid::CYLINDER, -7.908f, 0.f, 0.f, 18.36123f, 1.45f }.weighed(1618.20705f),
    Solid{ Solid::CYLINDER, -7.908f, 0.f, 0.f, 1.f, 110.f }.weighed(512.14243f),
    Solid{ Solid::BOX, -7.908f, 0.f, 110.f, 7.4f, 8.6f, 2.f }.weighed(97.49648f),
};
inline const Of bagpipe_trumpet_of[] = { Of::RUBBER, Of::LEATHER, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BRASS };
inline const Solid bagpipe_trumpet_parts[] = {
    Solid{ Solid::BOX, -16.66283f, 2.45f, 143.6f, 7.f, 4.8f, 4.8f }.weighed(26.21188f),
    Solid{ Solid::BOX, -29.71283f, 2.45f, 139.5f, 19.5f, 13.f, 13.f }.weighed(107.51315f),
    Solid{ Solid::BOX, -30.49283f, 2.45f, 150.225f, 6.2634f, 1.9734f, 73.6f }.weighed(179.09529f),
    Solid{ Solid::BOX, -10.33133f, 2.45f, 144.641f, 6.263f, 2.718f, 2.718f }.weighed(104.36489f),
    Solid{ Solid::BOX, 5.13717f, -0.15f, 132.13374f, 2.2f, 2.2f, 16.4f }.weighed(134.90863f),
    Solid{ Solid::BOX, 1.36191f, 0.765f, 135.03374f, 9.05052f, 3.33f, 4.7f }.weighed(29.40148f),
    Solid{ Solid::BOX, 7.53717f, -0.15f, 132.13374f, 2.2f, 2.2f, 16.4f }.weighed(135.23308f),
    Solid{ Solid::BOX, 7.53717f, 1.65069f, 135.23374f, 1.5f, 5.10139f, 4.3f }.weighed(14.27733f),
    Solid{ Solid::BOX, 9.93717f, -0.15f, 132.13374f, 2.2f, 2.2f, 16.4f }.weighed(135.23308f),
    Solid{ Solid::BOX, 16.18218f, 0.765f, 135.03374f, 13.99002f, 3.33f, 4.7f }.weighed(45.42758f),
    Solid{ Solid::BOX, 9.36867f, 2.45f, 145.25f, 33.137f, 1.5f, 1.5f }.weighed(89.70585f),
    Solid{ Solid::BOX, 0.93717f, -0.15f, 137.38374f, 0.5f, 5.2f, 8.61626f }.weighed(28.04293f),
    Solid{ Solid::BOX, 14.13717f, -0.15f, 137.38374f, 0.5f, 5.2f, 8.61626f }.weighed(28.04293f),
    Solid{ Solid::BOX, 28.18717f, 1.15f, 135.78374f, 6.5f, 4.6f, 11.21626f }.weighed(40.77852f),
    Solid{ Solid::BOX, 17.93717f, -0.15f, 136.63374f, 16.f, 1.5f, 1.5f }.weighed(17.03352f),
    Solid{ Solid::BOX, -3.41283f, -1.45f, 136.75124f, 18.365f, 3.865f, 9.88126f }.weighed(43.3741f),
    Solid{ Solid::BOX, 16.f, -2.75f, 139.8f, 46.92567f, 12.4f, 12.4f }.weighed(187.27763f),
    Solid{ Solid::CYLINDER, 5.13717f, -0.15f, 0.f, 17.16762f, 1.45f }.weighed(1451.93854f),
    Solid{ Solid::CYLINDER, 5.13717f, -0.15f, 0.f, 1.f, 130.13374f }.weighed(605.88191f),
    Solid{ Solid::BOX, 5.13717f, -0.15f, 130.13374f, 2.6f, 4.74f, 4.36f }.weighed(108.55994f),
};
inline const Of ball_of[] = { Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH };
inline const Solid ball_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 0.f, 9.5f, 12.4f },
    { Solid::BOX, -13.f, 0.f, 0.f, 7.2f, 13.2f, 1.6f },
    { Solid::CYLINDER, -13.f, 0.f, 0.f, 0.9f, 58.5f },
    { Solid::CYLINDER, 0.f, 0.f, 12.f, 7.9f, 45.f },
    { Solid::BOX, -9.6f, 1.4f, 12.f, 9.f, 5.8f, 46.f },
};
inline const Of bandoneon_of[] = { Of::WALNUT, Of::BRASS, Of::WALNUT, Of::BRASS, Of::CARD, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid bandoneon_parts[] = {
    Solid{ Solid::BOX, -26.15f, 0.f, 55.f, 24.f, 24.f, 14.9f, 0.f, -90.f }.weighed(2195.95318f),
    Solid{ Solid::BOX, -24.85725f, -0.9f, 56.75f, 20.5f, 18.8f, 6.0855f, 0.f, -90.f }.weighed(180.90976f),
    Solid{ Solid::BOX, 20.9f, 0.f, 55.f, 24.f, 24.f, 25.4f, 0.f, -90.f }.weighed(2195.95318f),
    Solid{ Solid::BOX, 19.60875f, -0.96294f, 56.75f, 20.5f, 18.67412f, 16.5825f, 0.f, -90.f }.weighed(166.47848f),
    Solid{ Solid::BOX, 0.f, 0.f, 55.25f, 23.5f, 23.5f, 37.6f, 0.f, -90.f }.weighed(256.86279f),
    Solid{ Solid::CYLINDER, -2.55421f, -0.06468f, 0.f, 14.f, 1.45f }.weighed(1064.8587f),
    Solid{ Solid::CYLINDER, -2.55421f, -0.06468f, 0.f, 1.f, 24.f }.weighed(111.74017f),
    Solid{ Solid::BOX, -12.62711f, -0.03234f, 23.f, 22.14579f, 2.06468f, 2.f }.weighed(93.79606f),
    Solid{ Solid::CYLINDER, -22.7f, 0.f, 24.f, 1.f, 29.f }.weighed(135.01937f),
    Solid{ Solid::BOX, -22.7f, 0.f, 53.f, 8.5f, 19.f, 2.f }.weighed(247.418f),
};
inline const Of banjo_of[] = { Of::MAPLE, Of::CALFSKIN, Of::MAPLE, Of::EBONY, Of::BONE, Of::MAPLE, Of::MAPLE, Of::CHROME, Of::BRONZE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::NICKEL_SILVER, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid banjo_parts[] = {
    Solid{ Solid::BOX, 31.45f, -2.95f, 61.3f, 29.94f, 7.4f, 29.94f }.weighed(1951.55839f),
    Solid{ Solid::BOX, 31.45f, 0.55f, 62.3f, 27.94f, 0.25f, 27.94f }.weighed(87.02926f),
    Solid{ Solid::BOX, -5.985f, -2.35f, 73.9125f, 47.43f, 5.6f, 4.715f }.weighed(359.67853f),
    Solid{ Solid::BOX, -5.45f, 0.825f, 73.9125f, 48.48f, 0.75f, 4.715f }.weighed(136.81263f),
    Solid{ Solid::BOX, -21.3f, 0.55f, 71.81f, 17.7f, 3.f, 6.01f }.weighed(10.82611f),
    Solid{ Solid::BOX, -38.625f, 0.8f, 70.93096f, 18.05f, 3.5f, 10.67808f }.weighed(175.09207f),
    Solid{ Solid::BOX, 37.05f, 1.35f, 73.37f, 0.8f, 1.8f, 5.8f }.weighed(3.98602f),
    Solid{ Solid::BOX, 41.6455f, -0.25f, 74.17f, 12.009f, 4.2f, 17.07f }.weighed(105.4872f),
    Solid{ Solid::BOX, 8.15f, 1.975f, 76.898f, 75.8f, 0.806f, 0.709f }.weighed(1.63912f),
    Solid{ Solid::BOX, 8.15f, 1.975f, 76.151f, 75.8f, 0.788f, 0.641f }.weighed(0.66892f),
    Solid{ Solid::BOX, 8.15f, 1.975f, 75.024f, 75.8f, 0.78f, 0.958f }.weighed(0.41698f),
    Solid{ Solid::BOX, 8.15f, 1.975f, 73.8955f, 75.8f, 0.775f, 1.278f }.weighed(0.28967f),
    Solid{ Solid::BOX, 16.5f, 1.95f, 77.6083f, 59.1f, 0.825f, 1.0362f }.weighed(0.22573f),
    Solid{ Solid::BOX, 29.046f, 3.85f, 73.99f, 3.2f, 5.6f, 9.16f }.weighed(6.65214f),
    Solid{ Solid::CYLINDER, 20.76637f, -2.21259f, 0.f, 14.f, 1.45f }.weighed(1064.8587f),
    Solid{ Solid::CYLINDER, 20.76637f, -2.21259f, 0.f, 1.f, 24.f }.weighed(111.74017f),
    Solid{ Solid::BOX, 26.10818f, -2.58129f, 23.f, 12.68363f, 2.73741f, 2.f }.weighed(49.85962f),
    Solid{ Solid::CYLINDER, 31.45f, -2.95f, 24.f, 1.f, 36.f }.weighed(167.61025f),
    Solid{ Solid::BOX, 31.45f, -2.95f, 60.f, 2.6f, 9.84f, 4.36f }.weighed(222.43682f),
};
inline const Of baritone_of[] = { Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH };
inline const Solid baritone_parts[] = {
    { Solid::BOX, 4.f, 0.f, 0.f, 31.f, 36.f, 15.f },
    { Solid::BOX, 0.f, -10.f, 14.f, 21.f, 19.f, 66.f },
    { Solid::BOX, 0.f, 10.f, 14.f, 21.f, 19.f, 66.f },
    { Solid::BOX, 0.f, 0.f, 59.f, 28.f, 43.f, 39.f },
    { Solid::BOX, 1.f, 0.f, 94.f, 35.f, 45.f, 45.f },
    { Solid::BOX, 4.f, -25.f, 94.f, 28.f, 22.f, 55.f },
    { Solid::BOX, 4.f, 25.f, 94.f, 28.f, 22.f, 55.f },
    { Solid::BOX, 27.f, -24.f, 100.f, 28.f, 30.f, 46.f },
    { Solid::BOX, 25.f, 11.f, 101.f, 28.f, 38.f, 27.f },
    { Solid::BOX, 0.f, 0.f, 134.f, 36.f, 28.f, 49.f },
};
inline const Of baritone_sax_of[] = { Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::RUBBER, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid baritone_sax_parts[] = {
    Solid{ Solid::BOX, 12.26127f, 0.f, 40.93554f, 26.336f, 9.336f, 17.836f }.weighed(421.98784f),
    Solid{ Solid::BOX, 12.26127f, 0.f, 63.29354f, 18.f, 1.f, 1.f }.weighed(72.63362f),
    Solid{ Solid::BOX, 3.76127f, 0.f, 54.10354f, 8.52738f, 8.52738f, 85.79646f }.weighed(1176.27031f),
    Solid{ Solid::BOX, 20.76127f, 0.f, 52.52934f, 10.784f, 10.784f, 22.2384f }.weighed(620.00552f),
    Solid{ Solid::BOX, 23.75f, 0.f, 70.55959f, 24.97745f, 19.f, 26.866f }.weighed(704.54824f),
    Solid{ Solid::BOX, -11.68873f, 0.f, 124.34067f, 36.09477f, 5.19477f, 24.97053f }.weighed(276.36397f),
    Solid{ Solid::BOX, -31.68873f, 0.f, 144.4f, 9.1f, 3.9f, 3.2f }.weighed(62.13858f),
    Solid{ Solid::BOX, 20.76127f, 3.676f, 53.80354f, 10.304f, 7.952f, 19.69f }.weighed(155.81535f),
    Solid{ Solid::BOX, 3.76127f, -2.35684f, 56.20354f, 3.3f, 6.71369f, 46.44602f }.weighed(134.62188f),
    Solid{ Solid::BOX, 20.15627f, 5.36614f, 55.72654f, 7.564f, 2.34605f, 16.154f }.weighed(269.76892f),
    Solid{ Solid::BOX, 3.15627f, 3.22663f, 107.073f, 4.864f, 2.30804f, 15.254f }.weighed(176.84971f),
    Solid{ Solid::BOX, 1.96114f, 3.51735f, 78.023f, 5.46207f, 2.8964f, 18.604f }.weighed(223.49649f),
    Solid{ Solid::BOX, 7.15282f, 3.13847f, 56.423f, 3.98484f, 5.73684f, 20.254f }.weighed(269.48062f),
    Solid{ Solid::BOX, 6.46952f, 1.43301f, 119.973f, 2.40174f, 4.03078f, 17.054f }.weighed(167.82601f),
    Solid{ Solid::BOX, 0.16823f, -0.3048f, 83.023f, 2.98919f, 4.46472f, 34.304f }.weighed(270.10548f),
    Solid{ Solid::BOX, 4.46127f, -2.91755f, 123.973f, 3.254f, 2.22759f, 11.054f }.weighed(91.11973f),
    Solid{ Solid::CYLINDER, 12.26127f, 0.f, 0.f, 18.f, 1.45f }.weighed(1566.70927f),
    Solid{ Solid::CYLINDER, 12.26127f, 0.f, 0.f, 1.f, 39.2182f }.weighed(182.59368f),
    Solid{ Solid::CYLINDER, 12.26127f, 0.f, 39.2182f, 1.6f, 2.f }.weighed(17.69345f),
};
inline const Of bass_clarinet_of[] = { Of::NICKEL_SILVER, Of::SILVER, Of::GRENADILLA, Of::GRENADILLA, Of::GRENADILLA, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::RUBBER, Of::SILVER, Of::SILVER, Of::SILVER, Of::SILVER, Of::SILVER, Of::SILVER, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid bass_clarinet_parts[] = {
    Solid{ Solid::BOX, 5.0336f, 0.f, 38.37964f, 12.f, 2.4f, 7.2f }.weighed(48.42817f),
    Solid{ Solid::BOX, 5.0336f, 0.f, 55.08964f, 10.6f, 1.f, 1.f }.weighed(50.61935f),
    Solid{ Solid::BOX, 0.2336f, 0.f, 44.37964f, 4.6f, 4.6f, 19.42036f }.weighed(277.50771f),
    Solid{ Solid::BOX, 0.2336f, 0.f, 63.8f, 4.6f, 4.6f, 28.6f }.weighed(399.3224f),
    Solid{ Solid::BOX, 0.2336f, 0.f, 92.4f, 4.6f, 4.6f, 45.1f }.weighed(618.27884f),
    Solid{ Solid::BOX, 9.8336f, 0.f, 43.67807f, 3.006f, 3.006f, 9.13114f }.weighed(65.6525f),
    Solid{ Solid::BOX, 11.6f, 0.f, 49.78795f, 14.9328f, 11.4f, 12.99523f }.weighed(105.67967f),
    Solid{ Solid::BOX, -5.4164f, 0.f, 135.05f, 16.2f, 4.9f, 14.46312f }.weighed(114.09288f),
    Solid{ Solid::BOX, -15.0664f, 0.f, 144.56f, 8.f, 3.58f, 2.88f }.weighed(46.38145f),
    Solid{ Solid::BOX, -0.5914f, 2.55f, 104.122f, 4.306f, 2.156f, 14.256f }.weighed(169.4356f),
    Solid{ Solid::BOX, -1.03019f, 2.34755f, 81.922f, 4.5918f, 2.21494f, 14.756f }.weighed(177.91924f),
    Solid{ Solid::BOX, 1.3336f, -2.55f, 127.99f, 3.62f, 2.02f, 2.82f }.weighed(48.3112f),
    Solid{ Solid::BOX, 0.71729f, 2.60781f, 47.588f, 4.35676f, 3.46231f, 21.524f }.weighed(274.66077f),
    Solid{ Solid::BOX, 2.44281f, 1.84783f, 95.756f, 2.16216f, 4.19422f, 32.488f }.weighed(287.39319f),
    Solid{ Solid::BOX, -2.41266f, -0.18287f, 69.239f, 2.7333f, 4.30413f, 34.022f }.weighed(332.4484f),
    Solid{ Solid::CYLINDER, 5.0336f, 0.f, 0.f, 18.f, 1.45f }.weighed(1566.70927f),
    Solid{ Solid::CYLINDER, 5.0336f, 0.f, 0.f, 1.f, 36.37964f }.weighed(169.37779f),
    Solid{ Solid::CYLINDER, 5.0336f, 0.f, 36.37964f, 1.6f, 2.f }.weighed(17.69345f),
};
inline const Of bass_viol_of[] = { Of::MAPLE, Of::MAPLE, Of::SPRUCE, Of::SPRUCE, Of::MAPLE, Of::ROSEWOOD, Of::MAPLE, Of::MAPLE, Of::ROSEWOOD, Of::GUT, Of::GUT, Of::GUT, Of::GUT, Of::GUT, Of::GUT, Of::MAPLE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::BEECH };
inline const Solid bass_viol_parts[] = {
    Solid{ Solid::BOX, -7.48859f, 0.f, 35.f, 69.f, 39.5f, 11.8f, 0.f, -90.f }.weighed(231.97365f),
    Solid{ Solid::BOX, -13.48859f, 0.f, 35.f, 69.f, 39.5f, 0.2f, 0.f, -90.f }.weighed(484.21233f),
    Solid{ Solid::BOX, -6.37906f, -2.944f, 63.39f, 1.012f, 1.012f, 14.41906f, 0.f, -90.f }.weighed(5.3011f),
    Solid{ Solid::BOX, -0.33859f, 0.f, 35.f, 69.f, 39.5f, 3.052f, 0.f, -90.f }.weighed(326.83393f),
    Solid{ Solid::BOX, -3.02581f, 0.f, 100.348f, 33.024f, 7.8f, 8.92558f, 0.f, -90.f }.weighed(361.49564f),
    Solid{ Solid::BOX, -0.20476f, 0.f, 81.95f, 51.4f, 8.2f, 11.61568f, 0.f, -90.f }.weighed(239.1477f),
    Solid{ Solid::BOX, -3.2786f, 0.f, 133.f, 18.f, 9.45f, 7.02f, 0.f, -90.f }.weighed(204.2495f),
    Solid{ Solid::BOX, 4.80712f, 0.f, 64.3f, 1.4f, 10.4f, 9.24f, 0.f, -90.f }.weighed(31.98499f),
    Solid{ Solid::BOX, -1.47982f, 0.f, 35.f, 19.2f, 8.3f, 12.01755f, 0.f, -90.f }.weighed(85.21811f),
    Solid{ Solid::BOX, 3.76727f, 2.7265f, 53.798f, 79.328f, 1.871f, 10.56371f, 0.f, -90.f }.weighed(5.32737f),
    Solid{ Solid::BOX, 3.87479f, 1.6359f, 53.824f, 79.276f, 1.1714f, 10.72675f, 0.f, -90.f }.weighed(2.93701f),
    Solid{ Solid::BOX, 3.92855f, 0.5453f, 53.824f, 79.276f, 0.5238f, 10.83427f, 0.f, -90.f }.weighed(1.64718f),
    Solid{ Solid::BOX, 3.92855f, -0.5453f, 53.824f, 79.276f, 0.5238f, 10.83427f, 0.f, -90.f }.weighed(1.01688f),
    Solid{ Solid::BOX, 3.87479f, -1.6359f, 53.824f, 79.276f, 1.1714f, 10.72675f, 0.f, -90.f }.weighed(0.5786f),
    Solid{ Solid::BOX, 3.76727f, -2.7265f, 53.824f, 79.276f, 1.819f, 10.51171f, 0.f, -90.f }.weighed(0.33296f),
    Solid{ Solid::BOX, 10.6886f, 0.f, 70.32f, 1.6f, 72.f, 5.8f, 0.f, -90.f }.weighed(71.78839f),
    Solid{ Solid::CYLINDER, -7.48859f, 0.f, 0.f, 14.f, 1.45f }.weighed(1064.8587f),
    Solid{ Solid::CYLINDER, -7.48859f, 0.f, 0.f, 1.f, 30.f }.weighed(139.67521f),
    Solid{ Solid::BOX, -7.48859f, 0.f, 30.f, 1.6f, 42.22f, 25.97368f }.weighed(813.36027f),
};
inline const Of bassoon_of[] = { Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid bassoon_parts[] = {
    Solid{ Solid::BOX, -25.9548f, 0.f, 43.09001f, 13.2f, 4.59433f, 6.6f, 0.f, -24.f }.weighed(351.3239f),
    Solid{ Solid::BOX, -10.44888f, 0.f, 52.24255f, 4.64294f, 4.64294f, 84.91858f, 0.f, -24.f }.weighed(621.59035f),
    Solid{ Solid::BOX, 4.40261f, 0.f, 49.07873f, 6.6f, 6.6f, 127.4f, 0.f, -24.f }.weighed(1492.28362f),
    Solid{ Solid::BOX, -3.17323f, 0.f, 129.77356f, 28.22948f, 1.5f, 12.39248f, 0.f, -24.f }.weighed(30.31775f),
    Solid{ Solid::BOX, -10.79082f, 2.4815f, 62.75466f, 2.f, 2.71102f, 61.4f, 0.f, -24.f }.weighed(21.39546f),
    Solid{ Solid::BOX, -7.94139f, -0.48496f, 71.34199f, 4.39923f, 5.74031f, 62.f, 0.f, -24.f }.weighed(36.54817f),
    Solid{ Solid::BOX, -10.56267f, 1.7412f, 54.79465f, 13.903f, 2.91704f, 55.97143f, 0.f, -24.f }.weighed(45.59216f),
    Solid{ Solid::BOX, 16.28241f, 2.22304f, 114.74057f, 2.37251f, 2.31257f, 29.68571f, 0.f, -24.f }.weighed(23.70048f),
    Solid{ Solid::BOX, 5.07191f, 0.f, 122.55849f, 5.51024f, 5.51024f, 6.91024f, 0.f, -24.f }.weighed(15.64632f),
    Solid{ Solid::BOX, -10.58746f, 0.f, 56.10957f, 6.53071f, 6.53071f, 74.93071f, 0.f, -24.f }.weighed(278.57532f),
    Solid{ Solid::BOX, 0.49794f, 0.f, 51.76597f, 8.20315f, 8.20315f, 101.60315f, 0.f, -24.f }.weighed(380.40251f),
    Solid{ Solid::CYLINDER, -3.77183f, 0.05078f, 0.f, 14.f, 1.45f }.weighed(1064.8587f),
    Solid{ Solid::CYLINDER, -3.77183f, 0.05078f, 0.f, 1.f, 19.7232f }.weighed(91.82809f),
    Solid{ Solid::BOX, -12.51973f, 0.02539f, 18.7232f, 19.4958f, 2.05078f, 2.f }.weighed(81.45799f),
    Solid{ Solid::CYLINDER, -21.26763f, 0.f, 19.7232f, 1.f, 21.36681f }.weighed(99.48043f),
    Solid{ Solid::BOX, -21.26763f, 0.f, 41.09001f, 2.4f, 4.59433f, 2.f }.weighed(16.89243f),
};
inline const Of bird_of[] = { Of::WALNUT, Of::BRASS, Of::CARD, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid bird_parts[] = {
    Solid{ Solid::BOX, -0.75f, -0.25f, 86.f, 15.6f, 12.f, 6.75f }.weighed(591.4847f),
    Solid{ Solid::BOX, -3.85f, -2.55f, 92.05f, 6.f, 4.8f, 4.8f }.weighed(213.66835f),
    Solid{ Solid::BOX, -4.15f, 2.85f, 91.75f, 5.8f, 5.8f, 4.4f }.weighed(24.01556f),
    Solid{ Solid::BOX, -0.2f, 1.25f, 91.75f, 8.5f, 10.f, 2.5f }.weighed(18.15841f),
    Solid{ Solid::BOX, 3.75f, -3.45f, 91.75f, 1.8f, 1.8f, 10.f }.weighed(19.32221f),
    Solid{ Solid::BOX, 2.05f, 0.95f, 92.05f, 3.4f, 9.4f, 12.4f }.weighed(120.8842f),
    Solid{ Solid::BOX, 1.45f, 0.95f, 103.35f, 14.2f, 4.8f, 6.6f }.weighed(129.53f),
    Solid{ Solid::CYLINDER, -0.75f, -0.25f, 0.f, 14.f, 1.45f }.weighed(1064.8587f),
    Solid{ Solid::CYLINDER, -0.75f, -0.25f, 0.f, 1.f, 84.f }.weighed(391.09059f),
    Solid{ Solid::BOX, -0.75f, -0.25f, 84.f, 17.f, 13.f, 2.f }.weighed(338.572f),
};
inline const Of blast_barrel_of[] = { Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid blast_barrel_parts[] = {
    Solid{ Solid::BOX, 0.f, 0.f, 72.f, 52.f, 22.f, 3.2f }.weighed(287.432f),
    Solid{ Solid::BOX, -2.75f, 0.f, 73.f, 37.3f, 23.f, 8.6f }.weighed(1298.73484f),
    Solid{ Solid::BOX, -2.75f, 0.f, 78.8f, 41.22f, 17.f, 15.2f }.weighed(2122.53642f),
    Solid{ Solid::BOX, 0.f, 0.f, 89.16f, 51.4f, 16.4f, 15.f }.weighed(9414.73753f),
    Solid{ Solid::CYLINDER, 0.f, 0.f, 0.f, 20.f, 1.45f }.weighed(1864.68305f),
    Solid{ Solid::CYLINDER, 0.f, 0.f, 0.f, 1.f, 70.f }.weighed(325.90882f),
    Solid{ Solid::BOX, 0.f, 0.f, 70.f, 52.f, 26.f, 2.f }.weighed(2071.264f),
};
inline const Of blown_bottle_of[] = { Of::MAPLE, Of::GLASS, Of::GLASS, Of::GLASS, Of::GLASS, Of::GLASS, Of::GLASS, Of::GLASS, Of::GLASS, Of::GLASS, Of::GLASS, Of::GLASS, Of::GLASS, Of::NICKEL_SILVER, Of::BRASS, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid blown_bottle_parts[] = {
    Solid{ Solid::BOX, 0.f, 0.f, 93.f, 88.8f, 12.8f, 2.f }.weighed(1602.6624f),
    Solid{ Solid::BOX, -40.7f, 0.f, 95.f, 6.04f, 6.04f, 22.29f }.weighed(241.37256f),
    Solid{ Solid::BOX, -33.3f, 0.f, 95.f, 6.04f, 6.04f, 22.29f }.weighed(277.36556f),
    Solid{ Solid::BOX, -25.9f, 0.f, 95.f, 6.04f, 6.04f, 22.29f }.weighed(309.43156f),
    Solid{ Solid::BOX, -18.5f, 0.f, 95.f, 6.04f, 6.04f, 22.29f }.weighed(337.99856f),
    Solid{ Solid::BOX, -11.1f, 0.f, 95.f, 6.04f, 6.04f, 22.29f }.weighed(363.44956f),
    Solid{ Solid::BOX, -3.7f, 0.f, 95.f, 6.04f, 6.04f, 22.29f }.weighed(386.12356f),
    Solid{ Solid::BOX, 3.7f, 0.f, 95.f, 6.04f, 6.04f, 22.29f }.weighed(406.32356f),
    Solid{ Solid::BOX, 11.1f, 0.f, 95.f, 6.04f, 6.04f, 22.29f }.weighed(424.31956f),
    Solid{ Solid::BOX, 18.5f, 0.f, 95.f, 6.04f, 6.04f, 22.29f }.weighed(440.35256f),
    Solid{ Solid::BOX, 25.9f, 0.f, 95.f, 6.04f, 6.04f, 22.29f }.weighed(454.63656f),
    Solid{ Solid::BOX, 33.3f, 0.f, 95.f, 6.04f, 6.04f, 22.29f }.weighed(467.36156f),
    Solid{ Solid::BOX, 40.7f, 0.f, 95.f, 6.04f, 6.04f, 22.29f }.weighed(478.69856f),
    Solid{ Solid::BOX, 0.f, -4.8f, 95.f, 87.6f, 1.f, 23.39f }.weighed(518.64647f),
    Solid{ Solid::BOX, 0.f, -3.f, 116.99f, 83.8f, 6.f, 1.8f }.weighed(19.36715f),
    Solid{ Solid::CYLINDER, 0.f, 0.f, 0.f, 15.10456f, 1.45f }.weighed(1190.9008f),
    Solid{ Solid::CYLINDER, 0.f, 0.f, 0.f, 1.f, 91.f }.weighed(423.68147f),
    Solid{ Solid::BOX, 0.f, 0.f, 91.f, 88.8f, 12.8f, 2.f }.weighed(1741.33248f),
};
inline const Of bongo_of[] = { Of::CHROME, Of::MAPLE, Of::MAPLE, Of::CHROME, Of::CALFSKIN, Of::MAPLE, Of::CHROME, Of::CALFSKIN, Of::RUBBER, Of::RUBBER, Of::BEECH };
inline const Solid bongo_parts[] = {
    Solid{ Solid::BOX, 0.f, -5.5f, 0.f, 40.70512f, 35.6f, 78.5f }.weighed(2639.342692139483f),
    Solid{ Solid::BOX, 0.f, 0.f, 78.29f, 5.f, 5.6f, 7.f }.weighed(156.3260392906568f),
    Solid{ Solid::BOX, -11.9f, 0.f, 72.f, 21.6f, 21.6f, 17.8f }.weighed(807.633601852895f),
    Solid{ Solid::BOX, -11.9f, 0.f, 72.89f, 24.f, 24.f, 16.732f }.weighed(648.3821237045508f),
    Solid{ Solid::BOX, -11.9f, 0.f, 89.f, 22.4f, 22.4f, 1.6f }.weighed(60.25826036997478f),
    Solid{ Solid::BOX, 10.f, 0.f, 72.f, 17.8f, 17.8f, 17.8f }.weighed(653.121022389365f),
    Solid{ Solid::BOX, 10.f, 0.f, 72.89f, 20.2f, 20.2f, 16.732f }.weighed(585.6508015976697f),
    Solid{ Solid::BOX, 10.f, 0.f, 89.f, 18.6f, 18.6f, 1.6f }.weighed(43.28235030703763f),
    Solid{ Solid::BOX, -11.9f, 10.2f, 93.3f, 5.6f, 24.f, 5.6f }.weighed(125.46452916935414f),
    Solid{ Solid::BOX, 10.f, 10.35f, 93.6f, 5.f, 23.7f, 5.f }.weighed(113.37630895687107f),
};
inline const Of boot_of[] = { Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL };
inline const Solid boot_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 6.f, 1.8f, 50.f },
    { Solid::BOX, 0.f, -4.4f, 5.4f, 4.f, 5.f, 4.f },
    { Solid::BOX, 1.f, -2.6f, 6.f, 9.f, 4.6f, 58.f },
    { Solid::BOX, 4.4f, 7.f, 0.f, 28.4f, 11.8f, 32.f },
    { Solid::BOX, 1.f, 2.2f, 41.f, 18.f, 13.2f, 22.f },
};
inline const Of bow_of[] = { Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL };
inline const Solid bow_parts[] = {
    { Solid::BOX, 0.f, -4.4f, 5.4f, 4.f, 5.f, 4.f },
    { Solid::BOX, 1.f, -2.6f, 6.f, 9.f, 4.6f, 26.f },
    { Solid::CYLINDER, 0.f, 0.f, 6.f, 1.8f, 34.f },
    { Solid::BOX, 0.f, -1.6f, 31.6f, 3.f, 5.f, 3.f },
    { Solid::BOX, 0.f, -7.f, 0.f, 6.f, 14.f, 2.4f },
    { Solid::BOX, 0.f, -12.7f, 0.f, 5.f, 4.f, 13.8f },
};
inline const Of bowed_cello_of[] = { Of::MAPLE, Of::SPRING_STEEL, Of::MAPLE, Of::SPRUCE, Of::SPRUCE, Of::MAPLE, Of::EBONY, Of::MAPLE, Of::MAPLE, Of::EBONY, Of::GUT, Of::GUT, Of::GUT, Of::SPRING_STEEL, Of::MAPLE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid bowed_cello_parts[] = {
    Solid{ Solid::BOX, 0.f, -3.00495f, 18.5512f, 43.2f, 22.3212f, 75.94018f }.weighed(272.47562f),
    Solid{ Solid::BOX, 0.f, 3.31351f, 3.53124f, 3.f, 5.16974f, 16.06375f }.weighed(117.31681f),
    Solid{ Solid::BOX, 0.f, -8.94655f, 18.5012f, 43.2f, 10.53798f, 74.37011f }.weighed(671.5548f),
    Solid{ Solid::BOX, 3.2f, -2.39307f, 50.5928f, 1.1f, 17.63651f, 3.54643f }.weighed(7.67432f),
    Solid{ Solid::BOX, 0.f, 4.37255f, 20.17952f, 43.2f, 13.90392f, 74.75721f }.weighed(452.95644f),
    Solid{ Solid::BOX, 0.f, -5.80627f, 89.99235f, 6.5f, 13.01092f, 33.93184f }.weighed(252.38769f),
    Solid{ Solid::BOX, 0.f, 0.67147f, 64.89714f, 6.3f, 19.54548f, 60.01874f }.weighed(253.53706f),
    Solid{ Solid::BOX, 0.f, -11.34249f, 122.12361f, 11.2f, 11.07816f, 21.35939f }.weighed(308.79414f),
    Solid{ Solid::BOX, 0.f, 10.48523f, 53.92101f, 9.f, 10.23584f, 2.93344f }.weighed(37.48422f),
    Solid{ Solid::BOX, 0.f, 6.87724f, 19.38624f, 6.8f, 15.45f, 23.52694f }.weighed(116.57056f),
    Solid{ Solid::BOX, -1.747f, 3.62232f, 42.38429f, 1.432f, 22.98408f, 80.79501f }.weighed(3.87426f),
    Solid{ Solid::BOX, -0.58233f, 3.78428f, 42.40429f, 0.60733f, 23.26801f, 80.75501f }.weighed(2.54454f),
    Solid{ Solid::BOX, 0.58233f, 3.78428f, 42.42929f, 0.60733f, 23.21801f, 80.70501f }.weighed(1.26787f),
    Solid{ Solid::BOX, 1.747f, 3.62232f, 42.45529f, 1.422f, 22.84208f, 80.65301f }.weighed(2.40042f),
    Solid{ Solid::BOX, 0.f, 14.7897f, 61.23859f, 72.9f, 4.18375f, 2.14112f }.weighed(86.72211f),
    Solid{ Solid::BOX, -14.f, -4.58701f, 0.f, 2.5f, 36.f, 2.5f }.weighed(330.34735f),
    Solid{ Solid::BOX, 14.f, -4.58701f, 0.f, 2.5f, 36.f, 2.5f }.weighed(330.34735f),
    Solid{ Solid::BOX, 0.f, 4.41299f, 0.f, 25.5f, 3.f, 2.5f }.weighed(262.76815f),
    Solid{ Solid::BOX, 0.f, -14.7193f, 0.f, 25.5f, 3.f, 2.5f }.weighed(262.76815f),
    Solid{ Solid::BOX, 0.f, 4.41299f, 2.5f, 5.f, 3.f, 1.1f }.weighed(18.15f),
    Solid{ Solid::BOX, 0.f, -14.7193f, 2.5f, 2.6f, 2.6f, 52.79656f }.weighed(500.64869f),
    Solid{ Solid::BOX, -6.f, -14.7193f, 1.72f, 13.56f, 1.56f, 38.87352f }.weighed(165.96866f),
    Solid{ Solid::BOX, 6.f, -14.7193f, 1.72f, 13.56f, 1.56f, 38.87352f }.weighed(165.96866f),
    Solid{ Solid::BOX, 0.f, -14.7193f, 55.29656f, 15.f, 2.6f, 2.f }.weighed(130.20434f),
    Solid{ Solid::BOX, 0.f, -12.7143f, 55.29656f, 15.f, 1.41f, 2.f }.weighed(46.53f),
};
inline const Of breath_mouth_of[] = { Of::WALNUT, Of::LEATHER, Of::LEATHER, Of::BRASS, Of::BEECH, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid breath_mouth_parts[] = {
    Solid{ Solid::BOX, 0.f, 0.f, 84.f, 30.f, 20.f, 5.4f }.weighed(1085.22998f),
    Solid{ Solid::BOX, -6.8f, 0.f, 88.6f, 13.42f, 13.42f, 20.1f }.weighed(167.55144f),
    Solid{ Solid::BOX, 6.8f, 0.f, 88.6f, 13.42f, 13.42f, 20.1f }.weighed(167.55144f),
    Solid{ Solid::BOX, 0.f, -1.5f, 87.4f, 17.2f, 7.8f, 34.52f }.weighed(622.33132f),
    Solid{ Solid::BOX, 0.f, 1.2f, 120.6f, 6.6f, 10.2f, 7.84f }.weighed(119.99479f),
    Solid{ Solid::CYLINDER, 0.f, 0.f, 0.f, 14.f, 1.45f }.weighed(1064.8587f),
    Solid{ Solid::CYLINDER, 0.f, 0.f, 0.f, 1.f, 82.f }.weighed(381.77891f),
    Solid{ Solid::BOX, 0.f, 0.f, 82.f, 32.f, 20.f, 2.f }.weighed(980.48f),
};
inline const Of cam_of[] = { Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL };
inline const Solid cam_parts[] = {
    { Solid::BOX, 4.6f, 0.f, 0.f, 3.f, 5.f, 11.f },
    { Solid::BOX, 6.4f, 0.f, 6.6f, 18.2f, 2.4f, 2.4f },
};
inline const Of camera_of[] = { Of::BEECH, Of::BEECH };
inline const Solid camera_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 6.f, 2.2f, 40.f },
};
inline const Of celesta_of[] = { Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::BEECH };
inline const Solid celesta_parts[] = {
    Solid{ Solid::BOX, 0.f, -24.6f, 0.f, 98.4f, 2.8f, 74.f }.weighed(12436.9728f),
    Solid{ Solid::BOX, 0.f, 0.f, 0.f, 98.4f, 46.4f, 8.f }.weighed(22280.9088f),
    Solid{ Solid::BOX, 0.f, 2.6f, 14.06f, 98.4f, 2.8f, 53.28f }.weighed(8954.620415999998f),
    Solid{ Solid::BOX, 0.f, -10.f, 94.6f, 98.4f, 32.f, 2.8f }.weighed(5378.150399999999f),
    Solid{ Solid::BOX, -50.6f, 0.f, 0.f, 2.8f, 52.f, 74.f }.weighed(6572.383999999998f),
    Solid{ Solid::BOX, -50.6f, -10.4f, 74.f, 2.8f, 31.2f, 20.f }.weighed(1065.7920000000013f),
    Solid{ Solid::BOX, 50.6f, 0.f, 0.f, 2.8f, 52.f, 74.f }.weighed(6572.383999999998f),
    Solid{ Solid::BOX, 50.6f, -10.4f, 74.f, 2.8f, 31.2f, 20.f }.weighed(1065.7920000000013f),
    Solid{ Solid::BOX, 0.f, 15.f, 72.3f, 104.f, 19.f, 3.f }.weighed(3616.0800000000017f),
    Solid{ Solid::BOX, 0.f, -23.f, 84.6f, 104.f, 2.8f, 2.8f }.weighed(497.36960000000545f),
    Solid{ Solid::BOX, 0.f, -1.f, 84.9f, 104.f, 1.6f, 2.2f }.weighed(223.30879999999888f),
    Solid{ Solid::BOX, 0.f, -16.f, 89.f, 104.f, 1.f, 2.6f }.weighed(164.94400000000314f),
    Solid{ Solid::BOX, -36.825f, 0.5f, 74.2f, 19.55f, 43.f, 18.f }.weighed(566.3574720719625f),
    Solid{ Solid::BOX, -28.50833f, 1.03041f, 74.2f, 17.01667f, 41.93919f, 18.f }.weighed(527.7900781985372f),
    Solid{ Solid::BOX, -20.19167f, 1.4983f, 74.2f, 14.48333f, 41.00341f, 18.f }.weighed(493.5085639319441f),
    Solid{ Solid::BOX, -11.875f, 1.91104f, 75.41945f, 11.95f, 40.17793f, 16.78055f }.weighed(457.88403607477085f),
    Solid{ Solid::BOX, -3.55833f, 2.27513f, 75.8f, 9.41667f, 39.44975f, 16.4f }.weighed(424.8578485064936f),
    Solid{ Solid::BOX, 5.10417f, 2.5963f, 75.8f, 10.15833f, 38.8074f, 16.4f }.weighed(396.916733185717f),
    Solid{ Solid::BOX, 13.42083f, 2.87962f, 75.8f, 12.69167f, 38.24076f, 16.4f }.weighed(339.496483107665f),
    Solid{ Solid::BOX, 21.15f, 3.12955f, 75.8f, 16.4f, 37.74091f, 16.4f }.weighed(353.15290073254437f),
    Solid{ Solid::BOX, 29.46667f, 3.35001f, 75.8f, 18.93333f, 37.29997f, 16.4f }.weighed(335.98848097103473f),
    Solid{ Solid::BOX, 36.825f, 3.5445f, 75.8f, 19.55f, 36.91101f, 16.4f }.weighed(278.5192370535369f),
};
inline const Of cello_of[] = { Of::BEECH, Of::SPRING_STEEL, Of::SPRUCE, Of::SPRUCE, Of::SPRUCE, Of::SPRUCE, Of::MAPLE, Of::MAPLE, Of::SPRUCE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRUCE };
inline const Solid cello_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 0.f, 15.4f, 2.f },
    { Solid::CYLINDER, 0.f, 0.f, 2.f, 1.8f, 10.f },
    { Solid::BOX, 0.f, -1.f, 11.6f, 46.f, 17.4f, 33.4f },
    { Solid::BOX, 0.f, -1.f, 45.f, 30.6f, 17.4f, 11.f },
    { Solid::BOX, 0.f, -1.f, 56.f, 36.4f, 17.4f, 31.6f },
    { Solid::BOX, 0.f, 11.2f, 14.5f, 10.4f, 9.9f, 69.f },
    { Solid::BOX, 0.f, 4.f, 83.f, 7.f, 14.f, 30.f },
    { Solid::BOX, 0.f, 1.f, 109.f, 5.f, 8.f, 16.6f },
    { Solid::BOX, 0.f, 3.f, 111.4f, 19.f, 2.6f, 8.4f },
    { Solid::CYLINDER, 0.f, -13.f, 0.f, 1.1f, 107.5f },
    { Solid::BOX, 0.f, -5.f, 86.6f, 6.f, 19.f, 3.f },
    { Solid::CYLINDER, -52.f, -6.f, 0.f, 5.7f, 2.f },
    { Solid::CYLINDER, -52.f, -6.f, 0.f, 1.5f, 96.8f },
    { Solid::BOX, -52.f, -3.5f, 94.2f, 2.4f, 6.6f, 2.6f },
};
inline const Of chimes_of[] = { Of::BEECH, Of::BEECH, Of::BEECH, Of::BRASS, Of::BRASS, Of::BEECH };
inline const Solid chimes_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 0.f, 13.3f, 1.7f },
    { Solid::BOX, -12.2f, 0.f, 0.f, 1.8f, 1.8f, 94.f },
    { Solid::BOX, -4.8f, 0.f, 89.f, 16.4f, 1.8f, 5.2f },
    { Solid::CYLINDER, 0.f, 0.f, 1.7f, 12.5f, 9.f },
    { Solid::CYLINDER, 0.f, 0.f, 10.7f, 10.f, 80.f },
};
inline const Of choristers_of[] = { Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH };
inline const Solid choristers_parts[] = {
    { Solid::BOX, 4.f, -59.f, 0.f, 31.f, 36.f, 15.f },
    { Solid::BOX, 0.f, -59.f, 14.f, 34.f, 53.f, 49.f },
    { Solid::BOX, 0.f, -59.f, 63.f, 31.f, 46.f, 35.f },
    { Solid::BOX, 1.f, -59.f, 94.f, 35.f, 45.f, 45.f },
    { Solid::BOX, 4.f, -82.f, 94.f, 28.f, 22.f, 55.f },
    { Solid::BOX, 4.f, -36.f, 94.f, 28.f, 22.f, 55.f },
    { Solid::BOX, 27.f, -83.f, 100.f, 28.f, 30.f, 46.f },
    { Solid::BOX, 25.f, -48.f, 101.f, 28.f, 38.f, 27.f },
    { Solid::BOX, 0.f, -59.f, 134.f, 36.f, 28.f, 38.f },
    { Solid::BOX, -2.f, 0.f, 0.f, 31.f, 36.f, 15.f },
    { Solid::BOX, -6.f, -10.f, 14.f, 21.f, 19.f, 66.f },
    { Solid::BOX, -6.f, 10.f, 14.f, 21.f, 19.f, 66.f },
    { Solid::BOX, -6.f, 0.f, 59.f, 28.f, 43.f, 39.f },
    { Solid::BOX, -5.f, 0.f, 94.f, 35.f, 45.f, 45.f },
    { Solid::BOX, -2.f, -23.f, 94.f, 28.f, 22.f, 55.f },
    { Solid::BOX, -2.f, 23.f, 94.f, 28.f, 22.f, 55.f },
    { Solid::BOX, 21.f, -24.f, 100.f, 28.f, 30.f, 46.f },
    { Solid::BOX, 19.f, 11.f, 101.f, 28.f, 38.f, 27.f },
    { Solid::BOX, -6.f, 0.f, 134.f, 36.f, 28.f, 49.f },
    { Solid::BOX, 4.f, 59.f, 0.f, 31.f, 36.f, 15.f },
    { Solid::BOX, 0.f, 59.f, 14.f, 34.f, 53.f, 49.f },
    { Solid::BOX, 0.f, 59.f, 63.f, 31.f, 46.f, 35.f },
    { Solid::BOX, 1.f, 59.f, 94.f, 35.f, 45.f, 45.f },
    { Solid::BOX, 4.f, 36.f, 94.f, 28.f, 22.f, 55.f },
    { Solid::BOX, 4.f, 82.f, 94.f, 28.f, 22.f, 55.f },
    { Solid::BOX, 27.f, 35.f, 100.f, 28.f, 30.f, 46.f },
    { Solid::BOX, 25.f, 70.f, 101.f, 28.f, 38.f, 27.f },
    { Solid::BOX, 0.f, 59.f, 134.f, 36.f, 28.f, 38.f },
};
inline const Of clarinet_of[] = { Of::BEECH, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::GRENADILLA, Of::GRENADILLA, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL };
inline const Solid clarinet_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 0.f, 11.4f, 1.8f },
    { Solid::CYLINDER, 9.6f, 0.f, 1.8f, 1.5f, 61.f },
    { Solid::CYLINDER, 9.13f, 2.97f, 1.8f, 1.5f, 61.f },
    { Solid::CYLINDER, 7.77f, 5.64f, 1.8f, 1.5f, 61.f },
    { Solid::CYLINDER, 5.64f, 7.77f, 1.8f, 1.5f, 61.f },
    { Solid::CYLINDER, 2.97f, 9.13f, 1.8f, 1.5f, 61.f },
    { Solid::CYLINDER, 0.f, 9.6f, 1.8f, 1.5f, 61.f },
    { Solid::CYLINDER, -2.97f, 9.13f, 1.8f, 1.5f, 61.f },
    { Solid::CYLINDER, -5.64f, 7.77f, 1.8f, 1.5f, 61.f },
    { Solid::CYLINDER, -7.77f, 5.64f, 1.8f, 1.5f, 61.f },
    { Solid::CYLINDER, -9.13f, 2.97f, 1.8f, 1.5f, 61.f },
    { Solid::CYLINDER, -9.6f, 0.f, 1.8f, 1.5f, 61.f },
    { Solid::CYLINDER, -9.13f, -2.97f, 1.8f, 1.5f, 61.f },
    { Solid::CYLINDER, -7.77f, -5.64f, 1.8f, 1.5f, 61.f },
    { Solid::CYLINDER, -5.64f, -7.77f, 1.8f, 1.5f, 61.f },
    { Solid::CYLINDER, -2.97f, -9.13f, 1.8f, 1.5f, 61.f },
    { Solid::CYLINDER, 0.f, -9.6f, 1.8f, 1.5f, 61.f },
    { Solid::CYLINDER, 2.97f, -9.13f, 1.8f, 1.5f, 61.f },
    { Solid::CYLINDER, 5.64f, -7.77f, 1.8f, 1.5f, 61.f },
    { Solid::CYLINDER, 7.77f, -5.64f, 1.8f, 1.5f, 61.f },
    { Solid::CYLINDER, 9.13f, -2.97f, 1.8f, 1.5f, 61.f },
    { Solid::CYLINDER, 0.f, 0.f, 1.8f, 4.f, 12.f },
    { Solid::CYLINDER, 0.f, 0.f, 13.8f, 3.1f, 55.f },
    { Solid::CYLINDER, 6.4f, 4.6f, 1.8f, 1.f, 65.f },
    { Solid::CYLINDER, -6.4f, 4.6f, 1.8f, 1.f, 65.f },
    { Solid::CYLINDER, 4.6f, -4.8f, 1.8f, 1.f, 65.f },
    { Solid::BOX, 3.4f, 2.f, 34.f, 8.f, 8.f, 14.f },
    { Solid::BOX, -3.4f, 2.f, 21.f, 10.f, 8.f, 16.6f },
    { Solid::BOX, 0.f, -4.f, 44.f, 8.f, 5.f, 5.f },
    { Solid::BOX, 0.f, -3.4f, 63.f, 15.f, 18.f, 5.f },
    { Solid::CYLINDER, -12.2f, 0.f, 0.f, 1.1f, 70.f },
    { Solid::CYLINDER, -12.2f, 0.f, 68.f, 2.8f, 2.4f },
    { Solid::BOX, -10.2f, 0.f, 64.f, 6.f, 1.8f, 4.f },
    { Solid::CYLINDER, 0.f, -11.6f, 0.f, 1.1f, 88.6f },
    { Solid::BOX, 0.f, -7.4f, 85.f, 1.8f, 10.f, 2.4f },
    { Solid::BOX, 0.f, 0.f, 68.f, 8.6f, 8.6f, 17.f },
};
inline const Of clav_of[] = { Of::BIRCH_PLY, Of::IRON, Of::IRON, Of::IRON, Of::IRON, Of::BIRCH_PLY, Of::BIRCH_PLY, Of::BIRCH_PLY, Of::BIRCH_PLY, Of::BIRCH_PLY, Of::ALUMINIUM, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::BEECH };
inline const Solid clav_parts[] = {
    Solid{ Solid::BOX, 0.f, 0.f, 64.f, 121.f, 43.f, 1.4f }.weighed(4953.256f),
    Solid{ Solid::BOX, -54.5f, -16.4f, 0.f, 4.f, 4.f, 64.f }.weighed(544.6446482654937f),
    Solid{ Solid::BOX, -54.5f, 16.4f, 0.f, 4.f, 4.f, 64.f }.weighed(544.6446482654937f),
    Solid{ Solid::BOX, 54.5f, -16.4f, 0.f, 4.f, 4.f, 64.f }.weighed(544.6446482654937f),
    Solid{ Solid::BOX, 54.5f, 16.4f, 0.f, 4.f, 4.f, 64.f }.weighed(544.6446482654937f),
    Solid{ Solid::BOX, 0.f, -8.95f, 64.f, 121.f, 25.1f, 13.05f }.weighed(5319.945532797111f),
    Solid{ Solid::BOX, -59.8f, 0.f, 64.f, 1.6f, 43.4f, 13.f }.weighed(531.2996000000003f),
    Solid{ Solid::BOX, 59.8f, 0.f, 64.f, 1.6f, 43.4f, 13.f }.weighed(531.2996000000003f),
    Solid{ Solid::BOX, 0.f, 20.375f, 65.2f, 119.f, 2.45f, 5.05f }.weighed(1534.17647765139f),
    Solid{ Solid::BOX, 0.05f, 11.2f, 65.4f, 117.9f, 16.f, 9.8f }.weighed(3159.01857874342f),
    Solid{ Solid::BOX, 5.3f, -1.2f, 66.15f, 103.f, 33.f, 2.15f }.weighed(11428.830000000005f),
    Solid{ Solid::BOX, 8.5605f, 1.29049f, 67.1f, 90.371f, 34.83699f, 6.7f }.weighed(363.8362742118443f),
    Solid{ Solid::BOX, 11.91176f, 2.51205f, 67.1f, 82.92353f, 32.39387f, 6.7f }.weighed(387.1346504320645f),
    Solid{ Solid::BOX, 16.63409f, 3.73361f, 67.1f, 73.61819f, 29.95075f, 6.7f }.weighed(349.274200243879f),
    Solid{ Solid::BOX, 19.98535f, 4.95517f, 67.1f, 66.17071f, 27.50763f, 6.7f }.weighed(374.7851791867506f),
    Solid{ Solid::BOX, 24.70768f, 6.17673f, 67.1f, 56.86537f, 25.06452f, 6.7f }.weighed(338.9586617407331f),
    Solid{ Solid::BOX, 28.05895f, 7.39829f, 67.1f, 49.4179f, 22.6214f, 6.7f }.weighed(366.3249034452965f),
    Solid{ Solid::BOX, 32.78128f, 8.61985f, 67.1f, 40.11256f, 20.17828f, 6.7f }.weighed(332.1749787804947f),
    Solid{ Solid::BOX, 36.13254f, 9.84141f, 67.1f, 32.66508f, 17.73516f, 6.7f }.weighed(361.0391432857796f),
    Solid{ Solid::BOX, 40.85487f, 10.60449f, 67.1f, 23.35975f, 16.20899f, 6.7f }.weighed(328.2084714412231f),
    Solid{ Solid::BOX, 44.20614f, 10.60449f, 67.1f, 15.91227f, 16.20899f, 6.7f }.weighed(358.2132187863317f),
};
inline const Of clavinet_of[] = { Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT };
inline const Solid clavinet_parts[] = {
    { Solid::BOX, 0.f, 0.f, 60.f, 39.f, 120.f, 6.4f },
    { Solid::BOX, -11.8f, 0.f, 66.4f, 13.6f, 84.f, 7.4f },
    { Solid::BOX, 0.f, 0.f, 66.4f, 9.6f, 84.f, 5.6f },
    { Solid::BOX, 7.f, 0.f, 66.4f, 23.f, 118.f, 4.4f },
    { Solid::BOX, -7.5f, -50.6f, 66.4f, 24.f, 18.4f, 10.4f },
    { Solid::BOX, -7.5f, 50.6f, 66.4f, 24.f, 18.4f, 10.4f },
    { Solid::BOX, 18.9f, 0.f, 66.4f, 1.4f, 120.f, 8.4f },
    { Solid::BOX, -9.f, 45.2f, 74.6f, 5.f, 1.8f, 4.f },
    { Solid::CYLINDER, -15.2f, -56.f, 0.f, 3.6f, 60.f },
    { Solid::CYLINDER, -15.2f, 56.f, 0.f, 3.6f, 60.f },
    { Solid::CYLINDER, 15.2f, -56.f, 0.f, 3.6f, 60.f },
    { Solid::CYLINDER, 15.2f, 56.f, 0.f, 3.6f, 60.f },
};
inline const Of closed_hat_of[] = { Of::BRONZE, Of::CHROME, Of::CHROME, Of::BRONZE, Of::MAPLE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RED_FELT, Of::BEECH };
inline const Solid closed_hat_parts[] = {
    Solid{ Solid::BOX, 0.f, -7.45f, 101.4f, 35.6f, 35.6f, 2.6f }.weighed(1156.23598f),
    Solid{ Solid::BOX, 0.f, -7.45f, 101.4f, 2.6f, 2.6f, 10.7f }.weighed(32.6501f),
    Solid{ Solid::BOX, 0.f, -7.45f, 105.9f, 4.f, 2.4f, 3.4f }.weighed(44.92415f),
    Solid{ Solid::BOX, 0.f, -7.45f, 104.f, 35.6f, 35.6f, 2.6f }.weighed(946.01126f),
    Solid{ Solid::BOX, 11.57f, 8.55f, 109.65f, 1.4f, 33.4f, 1.4f }.weighed(29.86644f),
    Solid{ Solid::CYLINDER, 0.f, -7.45f, 0.f, 14.18805f, 1.45f }.weighed(1085.6418f),
    Solid{ Solid::CYLINDER, 0.f, -7.45f, 0.f, 1.f, 99.4f }.weighed(462.79053f),
    Solid{ Solid::CYLINDER, 0.f, -7.45f, 99.4f, 1.6f, 2.f }.weighed(3.21699f),
};
inline const Of cloth_of[] = { Of::BEECH, Of::BEECH };
inline const Solid cloth_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 150.f, 24.f, 151.f },
};
inline const Of cog_of[] = { Of::BEECH };
inline const Solid cog_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 0.01f, 0.01f, 0.01f },
};
inline const Of comb_of[] = { Of::BRASS, Of::BRASS, Of::BRASS };
inline const Solid comb_parts[] = {
    { Solid::BOX, 4.8f, 0.f, 0.f, 8.6f, 17.f, 8.6f },
    { Solid::BOX, 1.6f, 0.f, 7.f, 5.4f, 13.f, 6.5f },
};
inline const Of concert_vibraphone_of[] = { Of::IRON, Of::IRON, Of::IRON, Of::BLACK_LACQUER, Of::SPRING_STEEL, Of::BEECH, Of::ALUMINIUM, Of::ALUMINIUM, Of::ALUMINIUM, Of::ALUMINIUM, Of::ALUMINIUM, Of::ALUMINIUM, Of::ALUMINIUM, Of::ALUMINIUM, Of::ALUMINIUM, Of::ALUMINIUM, Of::BIRCH, Of::BIRCH, Of::BIRCH, Of::BIRCH, Of::BEECH };
inline const Solid concert_vibraphone_parts[] = {
    Solid{ Solid::BOX, 0.f, 0.f, 0.f, 148.f, 84.f, 5.2f }.weighed(8913.229478042802f),
    Solid{ Solid::BOX, -73.9f, 0.f, 5.2f, 14.f, 86.f, 85.4f }.weighed(10528.535040000006f),
    Solid{ Solid::BOX, 71.4f, 0.f, 5.2f, 5.f, 47.36f, 85.4f }.weighed(5121.945984000002f),
    Solid{ Solid::BOX, 0.f, 0.f, 79.5f, 141.f, 84.f, 11.f }.weighed(6028.513214763549f),
    Solid{ Solid::BOX, 0.f, 15.5f, 1.f, 10.f, 30.f, 86.6f }.weighed(2991.5315524913385f),
    Solid{ Solid::BOX, 0.f, 0.36079f, 83.75f, 143.8f, 63.30243f, 4.35f }.weighed(1102.4600292877149f),
    Solid{ Solid::BOX, -61.32738f, 0.46493f, 36.89171f, 15.14524f, 75.47014f, 52.35829f }.weighed(3628.6308116740765f),
    Solid{ Solid::BOX, -47.18452f, 0.41993f, 47.02273f, 18.06587f, 68.39703f, 42.21061f }.weighed(3038.884430946804f),
    Solid{ Solid::BOX, -33.04167f, -0.37928f, 55.06372f, 14.70079f, 62.00859f, 34.15295f }.weighed(2544.9529870652477f),
    Solid{ Solid::BOX, -17.32738f, 0.34256f, 61.44586f, 14.47857f, 56.23854f, 27.75414f }.weighed(2130.938466217449f),
    Solid{ Solid::BOX, -3.18452f, 0.3094f, 66.51136f, 17.39921f, 51.02703f, 22.67197f }.weighed(1783.7044344779133f),
    Solid{ Solid::BOX, 10.95833f, -0.27945f, 70.53186f, 14.03413f, 46.31998f, 18.63481f }.weighed(1492.3702187791714f),
    Solid{ Solid::BOX, 26.69762f, 0.2524f, 73.72293f, 13.8619f, 42.06858f, 15.42707f }.weighed(1247.9020647931393f),
    Solid{ Solid::BOX, 40.85714f, 0.22797f, 76.25568f, 16.97143f, 38.2287f, 12.87765f }.weighed(1042.7820685378247f),
    Solid{ Solid::BOX, 55.f, -0.2059f, 78.26593f, 13.82857f, 34.76052f, 10.85074f }.weighed(870.7395573891627f),
    Solid{ Solid::BOX, 66.f, 8.6f, 79.86146f, 4.4f, 14.8f, 9.23854f }.weighed(194.16760800380143f),
    Solid{ Solid::BOX, -46.f, 31.f, 94.2f, 4.f, 38.f, 4.f }.weighed(27.531137780228164f),
    Solid{ Solid::BOX, -15.33333f, 31.f, 94.2f, 4.f, 38.f, 4.f }.weighed(27.531137780228164f),
    Solid{ Solid::BOX, 15.33333f, 31.f, 94.2f, 4.f, 38.f, 4.f }.weighed(27.531137780228164f),
    Solid{ Solid::BOX, 46.f, 31.f, 94.2f, 4.f, 38.f, 4.f }.weighed(27.531137780228164f),
};
inline const Of conch_of[] = { Of::WALNUT, Of::BONE, Of::BRASS, Of::BRASS, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid conch_parts[] = {
    Solid{ Solid::BOX, 0.f, -3.85f, 88.f, 22.f, 22.f, 5.8f }.weighed(1486.38063f),
    Solid{ Solid::BOX, 0.f, -3.85f, 97.34419f, 23.09401f, 23.09401f, 17.63791f }.weighed(1037.75015f),
    Solid{ Solid::BOX, 0.f, -3.85f, 93.3f, 18.2f, 18.2f, 6.77523f }.weighed(508.18229f),
    Solid{ Solid::BOX, 3.9f, 9.8735f, 91.f, 10.2f, 11.047f, 16.10074f }.weighed(133.80075f),
    Solid{ Solid::CYLINDER, 0.f, -3.85f, 0.f, 14.f, 1.45f }.weighed(1064.8587f),
    Solid{ Solid::CYLINDER, 0.f, -3.85f, 0.f, 1.f, 86.f }.weighed(400.40227f),
    Solid{ Solid::BOX, 0.f, -3.85f, 86.f, 24.f, 28.f, 2.f }.weighed(1029.504f),
};
inline const Of conga_of[] = { Of::CHROME, Of::MAPLE, Of::CHROME, Of::CHROME, Of::CALFSKIN, Of::RUBBER, Of::RUBBER, Of::BEECH };
inline const Solid conga_parts[] = {
    Solid{ Solid::BOX, 0.f, 0.f, 0.f, 38.6f, 38.6f, 21.2f }.weighed(1479.7961378974753f),
    Solid{ Solid::BOX, 0.f, 0.f, 3.4f, 38.4f, 38.4f, 77.2f }.weighed(7884.13003212505f),
    Solid{ Solid::BOX, 0.f, 0.f, 19.96f, 39.2f, 39.2f, 41.04f }.weighed(761.891815554276f),
    Solid{ Solid::BOX, 0.f, 0.f, 61.75f, 39.2f, 39.2f, 19.5f }.weighed(2639.9325200814037f),
    Solid{ Solid::BOX, 0.f, 0.f, 79.f, 30.8f, 30.8f, 2.f }.weighed(207.27348682442425f),
    Solid{ Solid::BOX, -4.2f, 11.5f, 83.68f, 6.4f, 26.4f, 6.4f }.weighed(148.70446082428498f),
    Solid{ Solid::BOX, 4.2f, 11.5f, 83.68f, 6.4f, 26.4f, 6.4f }.weighed(148.70446082428498f),
};
inline const Of contrabassoon_of[] = { Of::NICKEL_SILVER, Of::CANE, Of::MAPLE, Of::NICKEL_SILVER, Of::MAPLE, Of::NICKEL_SILVER, Of::MAPLE, Of::NICKEL_SILVER, Of::MAPLE, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::BRASS, Of::SILVER, Of::SILVER, Of::SILVER, Of::SILVER, Of::SILVER, Of::SILVER, Of::SILVER, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid contrabassoon_parts[] = {
    Solid{ Solid::BOX, -14.85565f, -0.41899f, 149.14823f, 22.512f, 1.2f, 14.50341f }.weighed(28.06917f),
    Solid{ Solid::BOX, -27.981f, -0.41899f, 145.05001f, 6.83871f, 1.9f, 5.64822f }.weighed(46.45429f),
    Solid{ Solid::BOX, -4.19965f, -0.41899f, 45.39728f, 5.05845f, 5.05845f, 110.68695f }.weighed(1018.65866f),
    Solid{ Solid::BOX, -0.39965f, -0.41899f, 40.5424f, 9.70977f, 2.10977f, 5.90977f }.weighed(45.31752f),
    Solid{ Solid::BOX, 3.40035f, -0.41899f, 45.39728f, 6.20186f, 6.20186f, 110.68695f }.weighed(1431.71795f),
    Solid{ Solid::BOX, 7.20035f, -0.41899f, 154.45764f, 10.85318f, 3.25318f, 7.05318f }.weighed(71.4333f),
    Solid{ Solid::BOX, 11.00035f, -0.41899f, 45.39728f, 7.34527f, 7.34527f, 110.68695f }.weighed(1844.77724f),
    Solid{ Solid::BOX, 14.80035f, -0.41899f, 39.39899f, 11.99659f, 4.39659f, 8.19659f }.weighed(97.54908f),
    Solid{ Solid::BOX, 18.60035f, -0.41899f, 45.39728f, 8.48868f, 8.48868f, 110.68695f }.weighed(2257.83653f),
    Solid{ Solid::BOX, 22.40035f, -0.41899f, 153.31423f, 13.14f, 5.54f, 9.34f }.weighed(123.66486f),
    Solid{ Solid::BOX, 7.20035f, -0.41899f, 57.89728f, 23.8f, 1.f, 1.f }.weighed(99.70661f),
    Solid{ Solid::BOX, 7.20035f, -0.41899f, 141.58423f, 23.8f, 1.f, 1.f }.weighed(99.70661f),
    Solid{ Solid::BOX, 26.20035f, -0.41899f, 131.48423f, 10.4f, 10.4f, 24.7f }.weighed(238.53467f),
    Solid{ Solid::BOX, -5.07465f, 1.97601f, 108.18423f, 4.05f, 2.06993f, 17.8f }.weighed(99.52321f),
    Solid{ Solid::BOX, -6.07281f, 1.7574f, 75.68423f, 4.26957f, 2.30476f, 22.8f }.weighed(118.96468f),
    Solid{ Solid::BOX, -3.12465f, -2.74639f, 130.18423f, 3.65f, 2.f, 2.8f }.weighed(20.55936f),
    Solid{ Solid::BOX, -1.98319f, 1.38444f, 56.28423f, 2.44046f, 4.29032f, 83.6f }.weighed(261.53003f),
    Solid{ Solid::BOX, 3.93219f, 2.69028f, 59.37228f, 4.04536f, 3.37108f, 75.85f }.weighed(287.90757f),
    Solid{ Solid::BOX, 10.06874f, 3.05944f, 52.63423f, 4.67346f, 2.28357f, 87.25f }.weighed(336.12319f),
    Solid{ Solid::BOX, 19.82616f, 3.73285f, 60.72228f, 4.93014f, 3.77229f, 78.9f }.weighed(375.35825f),
    Solid{ Solid::CYLINDER, 14.80035f, -0.41899f, 0.f, 18.f, 1.45f }.weighed(1566.70927f),
    Solid{ Solid::CYLINDER, 14.80035f, -0.41899f, 0.f, 1.f, 37.42681f }.weighed(174.25325f),
    Solid{ Solid::CYLINDER, 14.80035f, -0.41899f, 37.42681f, 1.6f, 2.f }.weighed(17.69345f),
};
inline const Of cornett_of[] = { Of::RUBBER, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::WALNUT };
inline const Solid cornett_parts[] = {
    Solid{ Solid::BOX, -26.33487f, 0.f, 143.59007f, 7.f, 4.8f, 4.8f, 0.f, -12.f }.weighed(25.00237f),
    Solid{ Solid::BOX, -21.59085f, 0.f, 144.33575f, 3.3f, 2.f, 2.f, 0.f, -12.f }.weighed(3.23751f),
    Solid{ Solid::BOX, 0.73864f, 0.5f, 125.41322f, 46.7674f, 3.4f, 11.85962f, 0.f, -12.f }.weighed(82.76138f),
    Solid{ Solid::BOX, 25.09144f, 0.f, 120.26605f, 9.27781f, 2.6f, 6.04482f, 0.f, -12.f }.weighed(42.51997f),
    Solid{ Solid::CYLINDER, 2.60345f, 0.26954f, 0.f, 16.92114f, 1.45f }.weighed(1418.99656f),
    Solid{ Solid::CYLINDER, 2.60345f, 0.26954f, 0.f, 1.f, 24.f }.weighed(111.74017f),
    Solid{ Solid::BOX, -3.92451f, 0.13477f, 23.f, 15.05592f, 2.26954f, 2.f }.weighed(60.79923f),
    Solid{ Solid::CYLINDER, -10.45247f, 0.f, 24.f, 1.f, 115.34826f }.weighed(537.04308f),
    Solid{ Solid::BOX, -10.45247f, 0.f, 139.34826f, 2.6f, 4.39f, 4.36f }.weighed(100.74486f),
};
inline const Of cowbell_of[] = { Of::CAST_IRON, Of::CHROME, Of::IRON, Of::MAPLE, Of::BEECH };
inline const Solid cowbell_parts[] = {
    Solid{ Solid::BOX, 0.f, -11.135f, 0.f, 13.8f, 13.8f, 26.f }.weighed(1045.4532342355697f),
    Solid{ Solid::BOX, 0.f, -10.735f, 21.8f, 4.2f, 3.8f, 6.8f }.weighed(242.5276076697662f),
    Solid{ Solid::BOX, 0.f, 1.015f, 20.8f, 14.f, 21.1f, 6.4f }.weighed(782.29462597001f),
    Solid{ Solid::BOX, 0.f, 19.331f, 31.364f, 3.2f, 30.7f, 3.f }.weighed(89.77851848277032f),
};
inline const Of crash_of[] = { Of::BRONZE, Of::MAPLE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RED_FELT, Of::BEECH };
inline const Solid crash_parts[] = {
    Solid{ Solid::BOX, 0.f, -6.2f, 104.f, 40.6f, 40.6f, 2.6f }.weighed(1139.26465f),
    Solid{ Solid::BOX, 0.f, 9.8f, 111.6f, 1.4f, 33.4f, 1.4f }.weighed(29.86644f),
    Solid{ Solid::CYLINDER, 0.f, -6.2f, 0.f, 14.08565f, 1.45f }.weighed(1074.2899f),
    Solid{ Solid::CYLINDER, 0.f, -6.2f, 0.f, 1.f, 104.5f }.weighed(486.53531f),
    Solid{ Solid::CYLINDER, 0.f, -6.2f, 104.5f, 1.6f, 2.f }.weighed(3.21699f),
};
inline const Of crotales_of[] = { Of::IRON, Of::CHROME, Of::CHROME, Of::ALUMINIUM, Of::BRONZE, Of::BRONZE, Of::BRONZE, Of::BRONZE, Of::BRONZE, Of::BRONZE, Of::BRONZE, Of::BRONZE, Of::BRONZE, Of::BRONZE, Of::BRONZE, Of::BRONZE, Of::BRONZE, Of::BIRCH, Of::BIRCH, Of::BEECH };
inline const Solid crotales_parts[] = {
    Solid{ Solid::BOX, 0.f, 0.f, 0.f, 147.26667f, 42.f, 3.6f }.weighed(1805.0257520712935f),
    Solid{ Solid::BOX, -68.63333f, 0.f, 3.6f, 4.f, 4.f, 79.4f }.weighed(428.0432556886708f),
    Solid{ Solid::BOX, 68.63333f, 0.f, 3.6f, 4.f, 4.f, 79.4f }.weighed(428.0432556886708f),
    Solid{ Solid::BOX, 0.f, 0.f, 82.6f, 165.26667f, 16.f, 7.2f }.weighed(2812.233600000001f),
    Solid{ Solid::BOX, -72.1f, 0.05833f, 84.7f, 19.86667f, 26.68333f, 7.9f }.weighed(1433.2443767301074f),
    Solid{ Solid::BOX, -58.65f, 0.05833f, 84.7f, 19.16667f, 26.21667f, 7.9f }.weighed(1308.6414428990638f),
    Solid{ Solid::BOX, -42.45f, 6.8f, 84.7f, 24.9f, 12.26667f, 3.5f }.weighed(1191.1979377024854f),
    Solid{ Solid::BOX, -26.775f, -0.05833f, 84.7f, 17.88333f, 25.28333f, 7.9f }.weighed(1080.7152747743858f),
    Solid{ Solid::BOX, -14.725f, -0.05833f, 84.7f, 17.18333f, 24.81667f, 7.9f }.weighed(976.9948677487719f),
    Solid{ Solid::BOX, -3.14167f, -0.05833f, 84.7f, 16.48333f, 24.35f, 7.9f }.weighed(879.838130259659f),
    Solid{ Solid::BOX, 13.53333f, 0.05833f, 84.7f, 15.66667f, 23.88333f, 7.9f }.weighed(789.0464759410552f),
    Solid{ Solid::BOX, 24.18333f, 0.05833f, 84.7f, 14.96667f, 23.41667f, 7.9f }.weighed(704.4213184269738f),
    Solid{ Solid::BOX, 36.88333f, 6.8f, 84.7f, 19.3f, 9.46667f, 3.5f }.weighed(625.7640713514265f),
    Solid{ Solid::BOX, 49.05833f, -0.05833f, 84.7f, 13.68333f, 22.48333f, 7.9f }.weighed(552.8761483484213f),
    Solid{ Solid::BOX, 58.30833f, -0.05833f, 84.7f, 12.98333f, 22.01667f, 7.9f }.weighed(485.55896305197166f),
    Solid{ Solid::BOX, 67.09167f, -0.05833f, 84.7f, 12.28333f, 21.55f, 7.9f }.weighed(423.6139290960891f),
    Solid{ Solid::BOX, 77.63333f, 6.8f, 84.7f, 7.6f, 7.6f, 3.5f }.weighed(190.20207314906474f),
    Solid{ Solid::BOX, -22.f, 28.5f, 98.f, 2.f, 31.f, 2.f }.weighed(42.26388785664676f),
    Solid{ Solid::BOX, 22.f, 28.5f, 98.f, 2.f, 31.f, 2.f }.weighed(42.26388785664676f),
};
inline const Of desk_of[] = { Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH };
inline const Solid desk_parts[] = {
    { Solid::BOX, 0.f, 0.f, 64.f, 120.f, 90.f, 24.f },
    { Solid::BOX, 0.f, -37.5f, 88.f, 120.f, 16.f, 18.f },
    { Solid::BOX, -50.f, 0.f, 0.f, 8.f, 67.f, 64.f },
    { Solid::BOX, 50.f, 0.f, 0.f, 8.f, 67.f, 64.f },
};
inline const Of dhol_of[] = { Of::BEECH, Of::WALNUT, Of::NYLON, Of::CALFSKIN, Of::POLYESTER, Of::MAPLE, Of::CANE, Of::BEECH };
inline const Solid dhol_parts[] = {
    Solid{ Solid::BOX, 0.f, 0.f, 0.f, 41.44f, 36.752f, 20.72156f }.weighed(1603.851530445943f),
    Solid{ Solid::BOX, 0.f, 0.f, 15.2f, 64.f, 45.6f, 45.6f }.weighed(7669.444430869826f),
    Solid{ Solid::BOX, 0.f, 0.f, 13.4f, 61.44f, 49.2f, 49.2f }.weighed(854.1602382325382f),
    Solid{ Solid::BOX, -32.f, 0.f, 17.f, 3.6f, 42.f, 42.f }.weighed(444.4979755303775f),
    Solid{ Solid::BOX, 32.f, 0.f, 17.1f, 3.4f, 41.8f, 41.8f }.weighed(1270.4241371457374f),
    Solid{ Solid::BOX, -37.97f, 0.f, 2.8f, 5.5f, 6.4f, 38.4f }.weighed(61.70314259906809f),
    Solid{ Solid::BOX, 38.435f, 0.f, 1.8f, 3.f, 3.2f, 37.2f }.weighed(10.467786721761513f),
};
inline const Of double_bass_of[] = { Of::MAPLE, Of::SPRING_STEEL, Of::MAPLE, Of::SPRUCE, Of::SPRUCE, Of::MAPLE, Of::EBONY, Of::MAPLE, Of::MAPLE, Of::EBONY, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::MAPLE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid double_bass_parts[] = {
    Solid{ Solid::BOX, 0.f, -5.87746f, 16.36136f, 67.2f, 35.94676f, 112.80064f }.weighed(1228.726f),
    Solid{ Solid::BOX, 0.f, 2.83477f, 3.44773f, 4.2f, 6.13538f, 14.64633f }.weighed(210.26171f),
    Solid{ Solid::BOX, 0.f, -16.12674f, 16.31136f, 67.2f, 15.54821f, 110.01976f }.weighed(2503.15834f),
    Solid{ Solid::BOX, 4.736f, -4.16255f, 64.43353f, 1.628f, 27.69661f, 5.47282f }.weighed(26.42042f),
    Solid{ Solid::BOX, 0.f, 6.59991f, 19.18046f, 67.2f, 20.78378f, 110.66962f }.weighed(1755.97458f),
    Solid{ Solid::BOX, 0.f, -8.92992f, 121.89087f, 9.6f, 22.45342f, 54.59153f }.weighed(1012.30241f),
    Solid{ Solid::BOX, 0.f, 0.84749f, 90.4025f, 9.8f, 29.816f, 87.28302f }.weighed(865.78407f),
    Solid{ Solid::BOX, 0.f, -17.19359f, 173.63682f, 16.1f, 16.04663f, 31.57061f }.weighed(1924.01529f),
    Solid{ Solid::BOX, 0.f, 16.57028f, 69.23506f, 15.f, 17.29324f, 5.28429f }.weighed(226.77777f),
    Solid{ Solid::BOX, 0.f, 9.93225f, 17.80181f, 9.5f, 25.35664f, 35.59703f }.weighed(361.7481f),
    Solid{ Solid::BOX, -2.72825f, 6.09398f, 52.66282f, 2.6535f, 36.36478f, 122.43939f }.weighed(49.54277f),
    Solid{ Solid::BOX, -0.90942f, 6.36685f, 52.68282f, 1.01117f, 36.87052f, 122.39939f }.weighed(35.04654f),
    Solid{ Solid::BOX, 0.90942f, 6.36685f, 52.70282f, 1.00117f, 36.83052f, 122.35939f }.weighed(22.96701f),
    Solid{ Solid::BOX, 2.72825f, 6.09398f, 52.72282f, 2.6035f, 36.24478f, 122.31939f }.weighed(13.39636f),
    Solid{ Solid::BOX, 0.f, 22.9329f, 81.3346f, 73.9f, 4.18375f, 2.14112f }.weighed(157.47754f),
    Solid{ Solid::BOX, -14.f, -5.1771f, 0.f, 2.5f, 36.f, 2.5f }.weighed(330.34735f),
    Solid{ Solid::BOX, 14.f, -5.1771f, 0.f, 2.5f, 36.f, 2.5f }.weighed(330.34735f),
    Solid{ Solid::BOX, 0.f, 3.8229f, 0.f, 25.5f, 3.f, 2.5f }.weighed(262.76815f),
    Solid{ Solid::BOX, 0.f, -21.70144f, 0.f, 25.5f, 3.f, 2.5f }.weighed(262.76815f),
    Solid{ Solid::BOX, 0.f, 3.8229f, 2.5f, 5.f, 3.f, 1.1f }.weighed(18.15f),
    Solid{ Solid::BOX, 0.f, -21.70144f, 2.5f, 2.6f, 2.6f, 68.45939f }.weighed(646.07994f),
    Solid{ Solid::BOX, -6.f, -21.70144f, 1.72f, 13.56f, 1.56f, 50.15076f }.weighed(211.93245f),
    Solid{ Solid::BOX, 6.f, -21.70144f, 1.72f, 13.56f, 1.56f, 50.15076f }.weighed(211.93245f),
    Solid{ Solid::BOX, 0.f, -21.70144f, 70.95939f, 15.f, 2.6f, 2.f }.weighed(130.20434f),
    Solid{ Solid::BOX, 0.f, -19.69644f, 70.95939f, 15.f, 1.41f, 2.f }.weighed(46.53f),
};
inline const Of drumgrid_of[] = { Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH };
inline const Solid drumgrid_parts[] = {
    { Solid::BOX, 0.f, -1.2f, 78.f, 74.f, 50.5f, 28.f },
    { Solid::BOX, 0.f, -3.f, 61.f, 54.f, 5.f, 6.f },
    { Solid::BOX, -27.f, 0.f, 0.f, 5.f, 41.f, 80.f },
    { Solid::BOX, 27.f, 0.f, 0.f, 5.f, 41.f, 80.f },
};
inline const Of dulcimer_of[] = { Of::WALNUT, Of::ROSEWOOD, Of::MAPLE, Of::MAPLE, Of::BRONZE, Of::BRONZE, Of::BRONZE, Of::BRONZE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::MAPLE, Of::MAPLE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid dulcimer_parts[] = {
    Solid{ Solid::BOX, 0.f, -14.875f, 68.f, 103.5f, 44.5f, 12.3f }.weighed(5606.53131f),
    Solid{ Solid::BOX, -3.5f, -10.375f, 80.1f, 35.8f, 7.8f, 0.5f }.weighed(0.001f),
    Solid{ Solid::BOX, -5.5f, -15.375f, 80.2f, 1.6f, 34.f, 2.8f }.weighed(142.03989f),
    Solid{ Solid::BOX, 22.5f, -6.975f, 80.2f, 1.6f, 19.8f, 2.8f }.weighed(82.71735f),
    Solid{ Solid::BOX, 0.f, 1.895f, 81.362f, 89.629f, 0.836f, 1.776f }.weighed(10.71831f),
    Solid{ Solid::BOX, 0.f, -1.15409f, 81.3645f, 85.651f, 0.831f, 1.771f }.weighed(8.93918f),
    Solid{ Solid::BOX, 0.f, -4.20318f, 81.367f, 81.673f, 0.826f, 1.766f }.weighed(7.36577f),
    Solid{ Solid::BOX, 0.f, -7.25227f, 81.3695f, 77.695f, 0.821f, 1.761f }.weighed(5.98573f),
    Solid{ Solid::BOX, 0.f, -10.30136f, 81.3745f, 73.717f, 0.811f, 1.751f }.weighed(3.51725f),
    Solid{ Solid::BOX, 0.f, -13.35045f, 81.376f, 69.739f, 0.808f, 1.748f }.weighed(2.94734f),
    Solid{ Solid::BOX, 0.f, -16.39955f, 81.3775f, 65.761f, 0.805f, 1.745f }.weighed(2.44255f),
    Solid{ Solid::BOX, 0.f, -19.44864f, 81.3785f, 61.783f, 0.803f, 1.743f }.weighed(2.09525f),
    Solid{ Solid::BOX, 0.f, -22.49773f, 81.3795f, 57.805f, 0.801f, 1.741f }.weighed(1.78215f),
    Solid{ Solid::BOX, 0.f, -25.54682f, 81.381f, 53.827f, 0.798f, 1.738f }.weighed(1.42549f),
    Solid{ Solid::BOX, 0.f, -28.59591f, 81.382f, 49.849f, 0.796f, 1.736f }.weighed(1.18482f),
    Solid{ Solid::BOX, 0.f, -31.645f, 81.3835f, 45.871f, 0.793f, 1.733f }.weighed(0.91615f),
    Solid{ Solid::BOX, -16.f, 24.125f, 88.7f, 2.8f, 26.f, 3.2f }.weighed(10.30166f),
    Solid{ Solid::BOX, 16.f, 24.125f, 88.7f, 2.8f, 26.f, 3.2f }.weighed(10.30166f),
    Solid{ Solid::CYLINDER, 0.f, -14.875f, 0.f, 14.f, 1.45f }.weighed(1064.8587f),
    Solid{ Solid::CYLINDER, 0.f, -14.875f, 0.f, 1.f, 66.f }.weighed(307.28546f),
    Solid{ Solid::BOX, 0.f, -14.875f, 66.f, 103.5f, 44.5f, 2.f }.weighed(7056.009f),
};
inline const Of electric_grand_of[] = { Of::BIRCH_PLY, Of::CHROME, Of::CHROME, Of::CHROME, Of::CHROME, Of::BIRCH_PLY, Of::CAST_IRON, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::BEECH };
inline const Solid electric_grand_parts[] = {
    Solid{ Solid::BOX, 0.f, 25.25f, 62.f, 129.6f, 54.f, 15.2f }.weighed(33164.4012f),
    Solid{ Solid::BOX, -57.25f, -44.25f, 0.f, 8.3f, 7.6f, 81.4f }.weighed(1818.3255929373045f),
    Solid{ Solid::BOX, -59.f, 44.25f, 0.f, 4.8f, 4.8f, 62.f }.weighed(1382.4415109303882f),
    Solid{ Solid::BOX, 57.25f, -44.25f, 0.f, 8.3f, 7.6f, 81.4f }.weighed(1818.3255929373045f),
    Solid{ Solid::BOX, 59.f, 44.25f, 0.f, 4.8f, 4.8f, 62.f }.weighed(1382.4415109303882f),
    Solid{ Solid::BOX, 0.f, -9.1f, 77.2f, 129.6f, 86.3f, 17.4f }.weighed(7726.322160000003f),
    Solid{ Solid::BOX, 0.f, -9.2f, 78.2f, 126.f, 82.2f, 16.4f }.weighed(72530.58800000005f),
    Solid{ Solid::BOX, -65.3f, 24.f, 70.95f, 1.f, 4.1f, 9.6f }.weighed(133.50150000001304f),
    Solid{ Solid::BOX, 65.3f, 24.f, 70.95f, 1.f, 4.1f, 9.6f }.weighed(133.50150000001304f),
    Solid{ Solid::BOX, 0.f, -12.3f, 84.3f, 101.76f, 66.6f, 1.4f }.weighed(228.9259225987771f),
    Solid{ Solid::BOX, -45.46979f, 2.60449f, 70.5f, 10.06042f, 96.00899f, 20.1f }.weighed(665.6073227661254f),
    Solid{ Solid::BOX, -35.25f, 9.92482f, 70.5f, 11.7f, 81.36833f, 20.1f }.weighed(660.9722768182692f),
    Solid{ Solid::BOX, -25.525f, 15.72925f, 70.5f, 11.05f, 69.75948f, 20.1f }.weighed(652.5084279989678f),
    Solid{ Solid::BOX, -15.995f, 20.33168f, 70.5f, 10.79f, 60.55461f, 20.1f }.weighed(624.6910641512659f),
    Solid{ Solid::BOX, -6.465f, 23.98104f, 70.5f, 10.53f, 53.2559f, 20.1f }.weighed(597.9971782112989f),
    Solid{ Solid::BOX, 3.065f, 26.87468f, 70.5f, 10.27f, 47.46861f, 20.1f }.weighed(579.5268359925394f),
    Solid{ Solid::BOX, 12.56979f, 29.16911f, 70.5f, 10.06041f, 42.87976f, 20.1f }.weighed(566.8595707522472f),
    Solid{ Solid::BOX, 22.06771f, 30.9884f, 70.5f, 9.86458f, 39.24118f, 20.1f }.weighed(558.3584158223675f),
    Solid{ Solid::BOX, 31.87713f, 32.43095f, 70.5f, 10.29174f, 36.35608f, 20.1f }.weighed(552.7479567569098f),
    Solid{ Solid::BOX, 41.37504f, 33.57477f, 70.5f, 10.09592f, 34.06844f, 20.1f }.weighed(549.1523656734644f),
    Solid{ Solid::BOX, 48.175f, 34.48173f, 70.5f, 4.65f, 32.25452f, 20.1f }.weighed(244.05223674041918f),
};
inline const Of electric_guitar_of[] = { Of::WALNUT, Of::IVORY_SUBSTITUTE, Of::IRON, Of::MAPLE, Of::ROSEWOOD, Of::BONE, Of::MAPLE, Of::CHROME, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::CELLULOID, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid electric_guitar_parts[] = {
    Solid{ Solid::BOX, 22.77478f, -2.85f, 57.50757f, 50.13117f, 4.4f, 34.44186f }.weighed(2467.84811f),
    Solid{ Solid::BOX, 27.46273f, -0.585f, 68.46783f, 31.58028f, 3.21f, 17.96107f }.weighed(174.346f),
    Solid{ Solid::BOX, 25.02452f, 0.03598f, 71.07952f, 13.97567f, 1.22713f, 9.5083f }.weighed(45.36f),
    Solid{ Solid::BOX, -10.81174f, -2.55f, 76.92152f, 37.12073f, 3.2f, 12.50399f }.weighed(342.97173f),
    Solid{ Solid::BOX, -5.57865f, -0.55f, 74.69895f, 47.56735f, 0.8f, 14.72449f }.weighed(140.49144f),
    Solid{ Solid::BOX, -28.87141f, 0.05f, 85.14958f, 0.45f, 0.7f, 4.28f, 0.f, -12.f }.weighed(2.56158f),
    Solid{ Solid::BOX, -37.95419f, -0.725f, 81.73433f, 19.77236f, 2.45f, 12.05257f }.weighed(320.46408f),
    Solid{ Solid::BOX, 34.90381f, -0.03725f, 69.65919f, 4.94496f, 1.6745f, 8.14914f }.weighed(157.57821f),
    Solid{ Solid::BOX, 4.40784f, 0.5f, 74.83749f, 67.3f, 0.617f, 1.341f, 0.f, -12.f }.weighed(5.62975f),
    Solid{ Solid::BOX, 4.22288f, 0.5f, 74.18037f, 67.3f, 0.591f, 0.9054f, 0.f, -12.f }.weighed(3.40524f),
    Solid{ Solid::BOX, 4.03792f, 0.5f, 73.52277f, 67.3f, 0.566f, 0.4708f, 0.f, -12.f }.weighed(1.79113f),
    Solid{ Solid::BOX, 3.85296f, 0.5f, 72.66385f, 67.3f, 0.543f, 0.4478f, 0.f, -12.f }.weighed(0.76028f),
    Solid{ Solid::BOX, 3.66801f, 0.5f, 71.59826f, 67.3f, 0.533f, 0.8474f, 0.f, -12.f }.weighed(0.44781f),
    Solid{ Solid::BOX, 3.48305f, 0.5f, 70.53169f, 67.3f, 0.525f, 1.249f, 0.f, -12.f }.weighed(0.25704f),
    Solid{ Solid::BOX, 26.13779f, 2.25f, 72.95683f, 4.4f, 5.6f, 9.48f, 0.f, -12.f }.weighed(4.55158f),
    Solid{ Solid::CYLINDER, 13.92136f, -2.26451f, 0.f, 14.f, 1.45f }.weighed(1064.8587f),
    Solid{ Solid::CYLINDER, 13.92136f, -2.26451f, 0.f, 1.f, 24.f }.weighed(111.74017f),
    Solid{ Solid::BOX, 17.3976f, -2.55726f, 23.f, 8.95248f, 2.58549f, 2.f }.weighed(32.48421f),
    Solid{ Solid::CYLINDER, 20.87384f, -2.85f, 24.f, 1.f, 34.15401f }.weighed(159.01562f),
    Solid{ Solid::BOX, 20.87384f, -2.85f, 58.15401f, 2.6f, 6.84f, 4.36f }.weighed(155.45042f),
};
inline const Of english_horn_of[] = { Of::GRENADILLA, Of::GRENADILLA, Of::GRENADILLA, Of::NICKEL_SILVER, Of::CANE, Of::SILVER, Of::SILVER, Of::SILVER, Of::SILVER, Of::SILVER, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::BEECH };
inline const Solid english_horn_parts[] = {
    Solid{ Solid::BOX, 22.66241f, 0.f, 71.80409f, 5.68f, 5.68f, 10.9f, 0.f, 32.f }.weighed(110.9482f),
    Solid{ Solid::BOX, 10.8982f, 0.f, 81.57773f, 3.68f, 3.68f, 33.5f, 0.f, 32.f }.weighed(213.21343f),
    Solid{ Solid::BOX, -7.38401f, 0.f, 110.19317f, 2.90319f, 2.90319f, 35.5f, 0.f, 32.f }.weighed(149.92348f),
    Solid{ Solid::BOX, -19.43162f, 0.f, 137.08384f, 4.73787f, 1.8f, 9.86805f, 0.f, 32.f }.weighed(19.05035f),
    Solid{ Solid::BOX, -25.07695f, 0.f, 142.74721f, 4.29448f, 0.9f, 4.00443f, 0.f, 32.f }.weighed(7.95764f),
    Solid{ Solid::BOX, -5.25915f, 1.55435f, 115.90252f, 3.1f, 2.09507f, 11.f, 0.f, 32.f }.weighed(65.48761f),
    Solid{ Solid::BOX, 3.23779f, 1.5626f, 101.16632f, 3.4736f, 1.99594f, 11.6f, 0.f, 32.f }.weighed(70.268f),
    Solid{ Solid::BOX, -11.12513f, -1.40188f, 128.73967f, 2.7f, 2.07072f, 8.9f, 0.f, 32.f }.weighed(21.11332f),
    Solid{ Solid::BOX, -4.18337f, 1.04958f, 111.77893f, 2.15307f, 3.36875f, 26.1f, 0.f, 32.f }.weighed(146.044f),
    Solid{ Solid::BOX, 7.1686f, -0.09718f, 85.78334f, 2.76954f, 3.48081f, 29.5f, 0.f, 32.f }.weighed(180.21802f),
    Solid{ Solid::CYLINDER, 5.22701f, -6.5f, 0.f, 16.02681f, 1.45f }.weighed(1303.46773f),
    Solid{ Solid::CYLINDER, 5.22701f, -6.5f, 0.f, 1.f, 105.8334f }.weighed(492.74341f),
    Solid{ Solid::BOX, 5.22701f, -3.95336f, 105.2834f, 1.1f, 5.09328f, 1.1f }.weighed(24.33928f),
};
inline const Of erhu_of[] = { Of::ROSEWOOD, Of::EBONY, Of::EBONY, Of::CALFSKIN, Of::EBONY, Of::EBONY, Of::EBONY, Of::YARN, Of::MAPLE, Of::BONE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::CANE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid erhu_parts[] = {
    Solid{ Solid::BOX, 0.f, -0.89253f, 57.f, 7.3f, 14.2f, 2.2f }.weighed(190.42342f),
    Solid{ Solid::BOX, 0.f, -0.89253f, 58.672f, 7.62102f, 13.f, 8.8f }.weighed(192.192f),
    Solid{ Solid::BOX, 0.f, -7.09253f, 58.672f, 7.62102f, 0.6f, 8.8f }.weighed(14.47396f),
    Solid{ Solid::BOX, 0.f, 5.60747f, 58.672f, 7.62102f, 0.2f, 8.8f }.weighed(2.41434f),
    Solid{ Solid::BOX, 0.f, -0.51753f, 57.1f, 2.2f, 6.f, 79.f }.weighed(239.74653f),
    Solid{ Solid::BOX, 0.f, -1.56753f, 101.672f, 2.8f, 16.3f, 25.428f }.weighed(39.88242f),
    Solid{ Solid::BOX, 0.f, -1.56753f, 101.672f, 2.8f, 16.3f, 16.728f }.weighed(39.79714f),
    Solid{ Solid::BOX, 0.f, 2.79497f, 102.372f, 0.7f, 2.825f, 1.4f }.weighed(1.39781f),
    Solid{ Solid::BOX, 0.f, 6.05747f, 62.472f, 1.2f, 1.5f, 1.2f }.weighed(0.72115f),
    Solid{ Solid::BOX, 0.f, 6.00747f, 57.572f, 0.8f, 0.8f, 0.8f }.weighed(0.76404f),
    Solid{ Solid::BOX, 0.15f, 5.36872f, 57.872f, 0.5f, 2.5225f, 45.3f }.weighed(0.51185f),
    Solid{ Solid::BOX, -0.15f, 5.36497f, 57.872f, 0.5f, 2.515f, 45.3f }.weighed(0.21702f),
    Solid{ Solid::BOX, 0.f, 7.71753f, 65.872f, 77.4f, 4.f, 1.6f }.weighed(76.49635f),
    Solid{ Solid::CYLINDER, 0.f, -0.89253f, 0.f, 14.f, 1.45f }.weighed(1064.8587f),
    Solid{ Solid::CYLINDER, 0.f, -0.89253f, 0.f, 1.f, 55.f }.weighed(256.07122f),
    Solid{ Solid::BOX, 0.f, -0.89253f, 55.f, 8.f, 13.f, 2.f }.weighed(159.328f),
};
inline const Of fan_of[] = { Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL };
inline const Solid fan_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 0.f, 10.8f, 6.f },
    { Solid::CYLINDER, 0.f, 0.f, 6.f, 5.f, 16.f },
    { Solid::CYLINDER, 0.f, 0.f, 11.4f, 16.7f, 31.1f },
};
inline const Of fiddle_of[] = { Of::MAPLE, Of::MAPLE, Of::SPRUCE, Of::SPRUCE, Of::MAPLE, Of::EBONY, Of::MAPLE, Of::MAPLE, Of::EBONY, Of::EBONY, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::MAPLE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::BEECH };
inline const Solid fiddle_parts[] = {
    Solid{ Solid::BOX, 11.79158f, 0.f, 138.05701f, 35.5f, 20.6f, 3.1f, 0.f, -6.f }.weighed(21.56144f),
    Solid{ Solid::BOX, 11.55639f, 0.f, 136.66468f, 35.5f, 20.6f, 1.4f, 0.f, -6.f }.weighed(115.4869f),
    Solid{ Solid::BOX, 14.10047f, -1.51467f, 138.25056f, 0.52067f, 0.52067f, 5.96855f, 0.f, -6.f }.weighed(0.57993f),
    Solid{ Solid::BOX, 12.032f, 0.f, 140.99881f, 35.5f, 20.6f, 1.784f, 0.f, -6.f }.weighed(68.20441f),
    Solid{ Solid::BOX, -11.63218f, 0.f, 142.50304f, 15.576f, 3.4f, 3.15135f, 0.f, -6.f }.weighed(32.17377f),
    Solid{ Solid::BOX, -5.55651f, 0.f, 142.8619f, 27.5f, 4.2f, 3.83877f, 0.f, -6.f }.weighed(54.23042f),
    Solid{ Solid::BOX, -24.53893f, 0.f, 143.17891f, 10.7f, 5.95f, 4.42f, 0.f, -6.f }.weighed(45.98081f),
    Solid{ Solid::BOX, 14.00123f, 0.f, 144.0032f, 0.7f, 4.2f, 3.41f, 0.f, -6.f }.weighed(3.02217f),
    Solid{ Solid::BOX, 24.53792f, 0.f, 139.59853f, 10.45f, 3.9f, 5.54773f, 0.f, -6.f }.weighed(19.75231f),
    Solid{ Solid::BOX, 26.19393f, 3.51f, 137.33995f, 7.15f, 8.98f, 6.53f, 0.f, -6.f }.weighed(42.62881f),
    Solid{ Solid::BOX, 0.3664f, 1.245f, 142.40595f, 38.892f, 0.986f, 4.41385f, 0.f, -6.f }.weighed(1.64754f),
    Solid{ Solid::BOX, 0.36957f, 0.415f, 142.40597f, 38.892f, 0.462f, 4.47447f, 0.f, -6.f }.weighed(1.10589f),
    Solid{ Solid::BOX, 0.36957f, -0.415f, 142.40597f, 38.892f, 0.462f, 4.47447f, 0.f, -6.f }.weighed(0.62206f),
    Solid{ Solid::BOX, 0.3664f, -1.245f, 142.40595f, 38.892f, 0.986f, 4.41385f, 0.f, -6.f }.weighed(0.16167f),
    Solid{ Solid::BOX, 11.34548f, 0.f, 146.80832f, 1.6f, 75.4f, 4.f, 0.f, -6.f }.weighed(62.40854f),
    Solid{ Solid::CYLINDER, 6.31802f, 0.32115f, 0.f, 16.68992f, 1.45f }.weighed(1388.52707f),
    Solid{ Solid::CYLINDER, 6.31802f, 0.32115f, 0.f, 1.f, 24.f }.weighed(111.74017f),
    Solid{ Solid::BOX, 13.35483f, 0.16057f, 23.f, 16.07363f, 2.32115f, 2.f }.weighed(65.54163f),
    Solid{ Solid::CYLINDER, 20.39165f, 0.f, 24.f, 1.f, 109.f }.weighed(507.48659f),
    Solid{ Solid::BOX, 20.39165f, 0.f, 133.f, 1.6f, 23.22f, 8.55f }.weighed(362.76166f),
};
inline const Of finger_bass_of[] = { Of::WALNUT, Of::CELLULOID, Of::IRON, Of::MAPLE, Of::ROSEWOOD, Of::BONE, Of::MAPLE, Of::CHROME, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::LEATHER, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid finger_bass_parts[] = {
    Solid{ Solid::BOX, 30.64887f, -2.95f, 56.35291f, 55.58423f, 4.4f, 36.42299f }.weighed(2814.87882f),
    Solid{ Solid::BOX, 35.68531f, -0.685f, 68.88365f, 32.27726f, 3.21f, 16.35919f }.weighed(214.0656f),
    Solid{ Solid::BOX, 33.49778f, -0.00086f, 72.23481f, 6.9722f, 1.5f, 7.03139f }.weighed(27.86918f),
    Solid{ Solid::BOX, -11.54222f, -2.75f, 77.11974f, 49.99164f, 3.4f, 15.49662f }.weighed(512.29843f),
    Solid{ Solid::BOX, -6.40694f, -0.65f, 74.93874f, 60.24263f, 0.8f, 17.67554f }.weighed(180.27591f),
    Solid{ Solid::BOX, -36.04851f, 0.05f, 88.46118f, 0.5f, 0.8f, 4.13f, 0.f, -12.f }.weighed(3.1388f),
    Solid{ Solid::BOX, -46.84305f, -0.68325f, 84.98815f, 23.19587f, 2.5335f, 12.66071f }.weighed(470.81868f),
    Solid{ Solid::BOX, 48.90361f, -0.07418f, 68.14957f, 5.55632f, 1.94836f, 8.65267f }.weighed(187.97785f),
    Solid{ Solid::BOX, 8.00311f, 0.525f, 73.33441f, 89.3f, 0.917f, 1.8163f, 0.f, -12.f }.weighed(43.42744f),
    Solid{ Solid::BOX, 7.68635f, 0.525f, 72.30901f, 89.3f, 0.866f, 0.86577f, 0.f, -12.f }.weighed(28.41752f),
    Solid{ Solid::BOX, 7.36958f, 0.525f, 70.84369f, 89.3f, 0.815f, 0.81477f, 0.f, -12.f }.weighed(16.58237f),
    Solid{ Solid::BOX, 7.05281f, 0.525f, 68.93842f, 89.3f, 0.764f, 1.6633f, 0.f, -12.f }.weighed(7.91683f),
    Solid{ Solid::BOX, 33.77107f, 2.35f, 73.03952f, 4.f, 5.6f, 9.8f, 0.f, -12.f }.weighed(6.9587f),
    Solid{ Solid::CYLINDER, 16.78576f, -2.26931f, 0.f, 14.f, 1.45f }.weighed(1064.8587f),
    Solid{ Solid::CYLINDER, 16.78576f, -2.26931f, 0.f, 1.f, 24.f }.weighed(111.74017f),
    Solid{ Solid::BOX, 22.76165f, -2.60966f, 23.f, 13.95177f, 2.68069f, 2.f }.weighed(55.73571f),
    Solid{ Solid::CYLINDER, 28.73753f, -2.95f, 24.f, 1.f, 33.12695f }.weighed(154.23379f),
    Solid{ Solid::BOX, 28.73753f, -2.95f, 57.12695f, 2.6f, 6.84f, 4.36f }.weighed(155.45042f),
};
inline const Of fingers_of[] = { Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS };
inline const Solid fingers_parts[] = {
    { Solid::BOX, 0.f, -4.4f, 5.4f, 4.f, 5.f, 4.f },
    { Solid::BOX, 1.f, -2.6f, 6.f, 9.f, 4.6f, 90.f },
    { Solid::CYLINDER, 0.f, 0.f, 6.f, 1.8f, 92.f },
    { Solid::BOX, 2.6f, 0.f, 94.6f, 7.4f, 20.8f, 10.4f },
};
inline const Of floor_tom_of[] = { Of::MAPLE_PLY, Of::CALFSKIN, Of::MAPLE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::BEECH };
inline const Solid floor_tom_parts[] = {
    Solid{ Solid::BOX, 0.f, -5.77f, 29.4f, 42.32f, 42.32f, 40.6f }.weighed(4021.20698f),
    Solid{ Solid::BOX, 0.f, -5.77f, 70.f, 40.6f, 40.6f, 0.05f }.weighed(77.67713f),
    Solid{ Solid::BOX, 0.f, 10.23f, 75.05f, 1.4f, 33.4f, 1.4f }.weighed(29.86644f),
    Solid{ Solid::CYLINDER, 0.f, 15.79f, 0.f, 1.95f, 30.4f }.weighed(116.70966f),
    Solid{ Solid::CYLINDER, -18.67151f, -16.55f, 0.f, 1.95f, 30.4f }.weighed(116.70966f),
    Solid{ Solid::CYLINDER, 18.67151f, -16.55f, 0.f, 1.95f, 30.4f }.weighed(116.70966f),
};
inline const Of flugelhorn_of[] = { Of::RUBBER, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BRASS };
inline const Solid flugelhorn_parts[] = {
    Solid{ Solid::BOX, -23.24381f, 7.5f, 143.6f, 7.f, 4.8f, 4.8f }.weighed(26.21188f),
    Solid{ Solid::BOX, -16.91231f, 7.5f, 144.641f, 6.263f, 2.718f, 2.718f }.weighed(116.47164f),
    Solid{ Solid::BOX, -1.44381f, 2.6f, 128.92503f, 2.2f, 2.2f, 16.4f }.weighed(134.90863f),
    Solid{ Solid::BOX, -5.21907f, 3.515f, 131.82503f, 9.05052f, 3.33f, 4.7f }.weighed(26.61862f),
    Solid{ Solid::BOX, 0.95619f, 2.6f, 128.92503f, 2.2f, 2.2f, 16.4f }.weighed(135.20237f),
    Solid{ Solid::BOX, 0.95619f, 4.40069f, 132.02503f, 1.5f, 5.10139f, 4.3f }.weighed(12.92598f),
    Solid{ Solid::BOX, 3.35619f, 2.6f, 128.92503f, 2.2f, 2.2f, 16.4f }.weighed(135.20237f),
    Solid{ Solid::BOX, 9.6012f, 3.515f, 131.82503f, 13.99002f, 3.33f, 4.7f }.weighed(41.12785f),
    Solid{ Solid::BOX, 1.33769f, 7.5f, 145.25f, 30.237f, 1.5f, 1.5f }.weighed(110.02961f),
    Solid{ Solid::BOX, -5.64381f, 2.6f, 134.17504f, 0.5f, 9.8f, 11.82497f }.weighed(45.31105f),
    Solid{ Solid::BOX, 7.55619f, 2.6f, 134.17504f, 0.5f, 9.8f, 11.82497f }.weighed(45.31105f),
    Solid{ Solid::BOX, 19.65619f, 5.05f, 132.57504f, 8.4f, 6.9f, 14.42497f }.weighed(47.15419f),
    Solid{ Solid::BOX, 9.90619f, 2.6f, 133.42503f, 13.1f, 1.5f, 1.5f }.weighed(10.42773f),
    Solid{ Solid::BOX, -10.94381f, 0.15f, 133.60004f, 20.15f, 6.05f, 12.97497f }.weighed(48.03541f),
    Solid{ Solid::BOX, 6.35f, -2.3f, 138.4f, 40.78761f, 15.2f, 15.2f }.weighed(225.74701f),
    Solid{ Solid::CYLINDER, 0.95619f, 2.6f, 0.f, 16.65788f, 1.45f }.weighed(1384.33681f),
    Solid{ Solid::CYLINDER, 0.95619f, 2.6f, 0.f, 1.f, 126.92503f }.weighed(590.94267f),
    Solid{ Solid::BOX, 0.95619f, 2.6f, 126.92503f, 2.6f, 4.74f, 4.36f }.weighed(108.55994f),
};
inline const Of flute_of[] = { Of::SILVER, Of::SILVER, Of::SILVER, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::SILVER, Of::SILVER, Of::SILVER, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid flute_parts[] = {
    Solid{ Solid::BOX, 0.f, -0.3f, 144.91f, 67.f, 2.18f, 2.18f }.weighed(178.16326f),
    Solid{ Solid::BOX, -33.1f, -0.3f, 144.73676f, 0.8f, 2.52648f, 2.52648f }.weighed(45.28761f),
    Solid{ Solid::BOX, -28.5f, 0.79f, 144.65f, 1.2f, 0.1f, 2.7f }.weighed(3.46083f),
    Solid{ Solid::BOX, 1.55f, 1.24f, 145.f, 23.9f, 2.3f, 2.f }.weighed(51.2119f),
    Solid{ Solid::BOX, 4.3f, 0.62379f, 143.53642f, 38.4f, 2.45758f, 4.69957f }.weighed(43.18662f),
    Solid{ Solid::BOX, 3.8f, 0.47f, 143.53642f, 3.4f, 2.15f, 2.25981f }.weighed(7.19777f),
    Solid{ Solid::BOX, 1.55f, -0.3f, 143.91f, 26.08f, 4.18f, 4.18f }.weighed(31.97316f),
    Solid{ Solid::BOX, 18.3f, -0.3f, 143.91f, 12.58f, 4.18f, 4.18f }.weighed(29.17764f),
    Solid{ Solid::BOX, -4.7f, -0.3f, 143.91f, 22.58f, 4.18f, 4.18f }.weighed(24.27639f),
    Solid{ Solid::CYLINDER, -2.01918f, 0.00941f, 0.f, 17.76989f, 1.45f }.weighed(1534.43824f),
    Solid{ Solid::CYLINDER, -2.01918f, 0.00941f, 0.f, 1.f, 24.f }.weighed(111.74017f),
    Solid{ Solid::BOX, -10.38959f, -0.1453f, 23.f, 18.74082f, 2.30941f, 2.f }.weighed(77.9559f),
    Solid{ Solid::CYLINDER, -18.76f, -0.3f, 24.f, 1.f, 119.01f }.weighed(554.09156f),
    Solid{ Solid::BOX, -18.76f, -0.3f, 143.01f, 2.6f, 4.42f, 4.36f }.weighed(101.41472f),
};
inline const Of flywheel_of[] = { Of::CAST_IRON, Of::CAST_IRON, Of::CAST_IRON, Of::CAST_IRON, Of::CAST_IRON };
inline const Solid flywheel_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 0.f, 5.f, 20.f },
    { Solid::BOX, -10.4f, 1.8f, 0.f, 4.f, 4.8f, 17.f },
    { Solid::BOX, -15.f, 1.5f, 12.f, 12.8f, 2.f, 5.f },
    { Solid::BOX, 9.7f, 0.f, 5.8f, 2.4f, 3.f, 3.6f },
};
inline const Of foot_of[] = { Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::BEECH, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL };
inline const Solid foot_parts[] = {
    { Solid::BOX, 0.f, -4.4f, 5.4f, 4.f, 5.f, 4.f },
    { Solid::BOX, 1.f, -2.6f, 6.f, 9.f, 4.6f, 36.f },
    { Solid::CYLINDER, 0.f, 0.f, 6.f, 1.8f, 40.f },
    { Solid::BOX, 3.f, -1.6f, 40.f, 9.f, 5.6f, 8.6f },
    { Solid::BOX, 21.f, 0.f, 0.f, 24.f, 8.f, 1.6f },
    { Solid::BOX, 29.f, 0.f, 1.6f, 5.f, 3.f, 10.f },
    { Solid::BOX, 27.6f, 5.7f, 0.f, 8.6f, 1.2f, 13.f },
    { Solid::BOX, 27.6f, -5.7f, 0.f, 8.6f, 1.2f, 13.f },
};
inline const Of fret_hand_of[] = { Of::WALNUT, Of::MAPLE, Of::COPPER, Of::COPPER, Of::COPPER, Of::BRASS, Of::BRASS, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid fret_hand_parts[] = {
    Solid{ Solid::BOX, 0.25f, 0.f, 84.f, 46.f, 14.f, 4.1f }.weighed(517.04886f),
    Solid{ Solid::BOX, -0.75f, 1.2f, 86.3f, 45.f, 6.2f, 7.f }.weighed(516.31216f),
    Solid{ Solid::BOX, -0.05f, 2.962f, 90.8675f, 41.8f, 0.524f, 0.8325f }.weighed(5.33038f),
    Solid{ Solid::BOX, -0.05f, 1.2f, 90.8535f, 41.8f, 0.2f, 0.8465f }.weighed(3.34786f),
    Solid{ Solid::BOX, -0.05f, -0.562f, 90.8405f, 41.8f, 0.524f, 0.8595f }.weighed(1.91904f),
    Solid{ Solid::BOX, 0.25f, -4.6f, 86.6f, 43.2f, 2.f, 9.8f }.weighed(588.29984f),
    Solid{ Solid::BOX, 3.5f, -0.8f, 91.f, 25.f, 10.f, 5.4f }.weighed(231.87242f),
    Solid{ Solid::CYLINDER, 0.25f, 0.f, 0.f, 14.f, 1.45f }.weighed(1064.8587f),
    Solid{ Solid::CYLINDER, 0.25f, 0.f, 0.f, 1.f, 82.f }.weighed(381.77891f),
    Solid{ Solid::BOX, 0.25f, 0.f, 82.f, 46.f, 14.f, 2.f }.weighed(986.608f),
};
inline const Of fretless_bass_of[] = { Of::WALNUT, Of::CELLULOID, Of::IRON, Of::MAPLE, Of::ROSEWOOD, Of::BONE, Of::MAPLE, Of::CHROME, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::LEATHER, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid fretless_bass_parts[] = {
    Solid{ Solid::BOX, 30.64887f, -2.77f, 56.35291f, 55.58423f, 4.4f, 36.42299f }.weighed(2814.87882f),
    Solid{ Solid::BOX, 35.68531f, -0.505f, 68.88365f, 32.27726f, 3.21f, 16.35919f }.weighed(214.0656f),
    Solid{ Solid::BOX, 33.49778f, 0.17914f, 72.23481f, 6.9722f, 1.5f, 7.03139f }.weighed(27.86918f),
    Solid{ Solid::BOX, -11.54222f, -2.57f, 77.11974f, 49.99164f, 3.4f, 15.49662f }.weighed(512.29843f),
    Solid{ Solid::BOX, -6.40694f, -0.47f, 74.93874f, 60.24263f, 0.8f, 17.67554f }.weighed(159.89816f),
    Solid{ Solid::BOX, -36.04851f, 0.23f, 88.46118f, 0.5f, 0.8f, 4.13f, 0.f, -12.f }.weighed(3.1388f),
    Solid{ Solid::BOX, -46.84305f, -0.50325f, 84.98815f, 23.19587f, 2.5335f, 12.66071f }.weighed(470.81868f),
    Solid{ Solid::BOX, 48.90361f, 0.10582f, 68.14957f, 5.55632f, 1.94836f, 8.65267f }.weighed(187.97785f),
    Solid{ Solid::BOX, 8.00311f, 0.705f, 73.33441f, 89.3f, 0.917f, 1.8163f, 0.f, -12.f }.weighed(43.42744f),
    Solid{ Solid::BOX, 7.68635f, 0.705f, 72.30901f, 89.3f, 0.866f, 0.86577f, 0.f, -12.f }.weighed(28.41752f),
    Solid{ Solid::BOX, 7.36958f, 0.705f, 70.84369f, 89.3f, 0.815f, 0.81477f, 0.f, -12.f }.weighed(16.58237f),
    Solid{ Solid::BOX, 7.05281f, 0.705f, 68.93842f, 89.3f, 0.764f, 1.6633f, 0.f, -12.f }.weighed(7.91683f),
    Solid{ Solid::BOX, 33.60474f, 2.03f, 72.00542f, 2.28f, 5.88f, 10.68f, 0.f, -12.f }.weighed(34.92622f),
    Solid{ Solid::CYLINDER, 16.99403f, -2.0719f, 0.f, 14.f, 1.45f }.weighed(1064.8587f),
    Solid{ Solid::CYLINDER, 16.99403f, -2.0719f, 0.f, 1.f, 24.f }.weighed(111.74017f),
    Solid{ Solid::BOX, 22.86578f, -2.42095f, 23.f, 13.7435f, 2.6981f, 2.f }.weighed(54.77238f),
    Solid{ Solid::CYLINDER, 28.73753f, -2.77f, 24.f, 1.f, 33.12695f }.weighed(154.23379f),
    Solid{ Solid::BOX, 28.73753f, -2.77f, 57.12695f, 2.6f, 6.84f, 4.36f }.weighed(155.45042f),
};
inline const Of geneva_of[] = { Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS };
inline const Solid geneva_parts[] = {
    { Solid::BOX, 15.f, 0.f, 0.f, 24.f, 50.f, 30.f },
    { Solid::BOX, 1.5f, 0.f, 12.f, 26.f, 4.f, 18.f },
    { Solid::BOX, -0.8f, 14.5f, 8.f, 15.f, 4.4f, 8.f, 50.f },
};
inline const Of giant_of[] = { Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH };
inline const Solid giant_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 0.f, 24.f, 21.f },
    { Solid::CYLINDER, 0.f, 0.f, 21.f, 27.5f, 46.f },
    { Solid::BOX, -8.f, -23.5f, 46.f, 14.f, 10.f, 43.f },
    { Solid::BOX, -8.f, 23.5f, 46.f, 14.f, 10.f, 43.f },
    { Solid::CYLINDER, 0.f, 0.f, 67.f, 21.f, 41.f },
    { Solid::BOX, 18.f, 0.f, 72.f, 14.f, 30.f, 30.f },
    { Solid::CYLINDER, 0.f, 0.f, 108.f, 10.f, 6.f },
};
inline const Of glasswheel_of[] = { Of::BRASS, Of::BRASS, Of::BRASS };
inline const Solid glasswheel_parts[] = {
    { Solid::CYLINDER, 0.f, -4.f, 16.f, 2.f, 113.f },
    { Solid::BOX, 0.f, -2.f, 105.f, 46.f, 11.f, 46.f },
};
inline const Of glitch_of[] = { Of::BEECH, Of::BEECH };
inline const Solid glitch_parts[] = {
    { Solid::BOX, 0.f, 1.4f, 0.f, 66.f, 55.f, 155.f },
};
inline const Of glockenspiel_of[] = { Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::BIRCH, Of::BIRCH, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid glockenspiel_parts[] = {
    Solid{ Solid::BOX, 0.f, -7.5f, 81.f, 76.f, 52.f, 2.4f }.weighed(2295.18813f),
    Solid{ Solid::BOX, -37.4f, -7.5f, 83.4f, 2.2f, 52.f, 5.8f }.weighed(328.4424f),
    Solid{ Solid::BOX, 37.4f, -7.5f, 83.4f, 2.2f, 28.08f, 5.8f }.weighed(226.88765f),
    Solid{ Solid::BOX, 0.f, -7.5f, 83.4f, 73.6f, 52.f, 7.8f }.weighed(718.57248f),
    Solid{ Solid::BOX, 0.f, -7.22744f, 85.2f, 77.8f, 40.24048f, 6.4f }.weighed(502.64287f),
    Solid{ Solid::BOX, -31.52941f, -7.14876f, 89.4f, 6.94118f, 46.09752f, 3.f }.weighed(1241.40199f),
    Solid{ Solid::BOX, -24.63235f, -7.81976f, 89.4f, 8.91176f, 42.07413f, 3.f }.weighed(1130.15656f),
    Solid{ Solid::BOX, -17.73529f, -7.79111f, 89.4f, 6.94118f, 38.41129f, 3.f }.weighed(1028.88013f),
    Solid{ Solid::BOX, -10.83824f, -6.97812f, 89.4f, 8.91176f, 34.56297f, 3.f }.weighed(936.67936f),
    Solid{ Solid::BOX, -3.94118f, -7.25873f, 89.4f, 6.94118f, 32.0409f, 3.f }.weighed(852.74095f),
    Solid{ Solid::BOX, 2.95588f, -7.71965f, 89.4f, 8.91176f, 29.27716f, 3.f }.weighed(776.3245f),
    Solid{ Solid::BOX, 9.85294f, -7.69997f, 89.4f, 6.94118f, 26.76109f, 3.f }.weighed(706.75593f),
    Solid{ Solid::BOX, 16.75f, -7.14151f, 89.4f, 8.91176f, 24.11761f, 3.f }.weighed(643.42159f),
    Solid{ Solid::BOX, 23.64706f, -7.33427f, 89.4f, 6.94118f, 22.38516f, 3.f }.weighed(585.76282f),
    Solid{ Solid::BOX, 30.54412f, -7.65088f, 89.4f, 8.91176f, 20.4867f, 3.f }.weighed(533.27101f),
    Solid{ Solid::BOX, -16.f, 17.45f, 100.3f, 2.2f, 32.1f, 2.2f }.weighed(54.27102f),
    Solid{ Solid::BOX, 16.f, 17.45f, 100.3f, 2.2f, 32.1f, 2.2f }.weighed(54.27102f),
    Solid{ Solid::CYLINDER, 0.f, -7.5f, 0.f, 20.f, 1.45f }.weighed(1864.68305f),
    Solid{ Solid::CYLINDER, 0.f, -7.5f, 0.f, 1.f, 79.f }.weighed(367.81138f),
    Solid{ Solid::BOX, 0.f, -7.5f, 79.f, 76.f, 52.f, 2.f }.weighed(6054.464f),
};
inline const Of gong_of[] = { Of::BEECH, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::BRONZE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL };
inline const Solid gong_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 29.6f, 62.6f, 38.f },
    { Solid::BOX, 0.f, -33.f, 0.f, 26.f, 2.4f, 1.8f },
    { Solid::BOX, 0.f, 33.f, 0.f, 26.f, 2.4f, 1.8f },
    { Solid::BOX, 0.f, -33.f, 0.f, 3.6f, 2.2f, 102.f },
    { Solid::BOX, 0.f, 33.f, 0.f, 3.6f, 2.2f, 102.f },
    { Solid::BOX, 3.6f, 0.f, 38.f, 19.6f, 60.f, 62.f },
    { Solid::BOX, 0.f, -36.6f, 92.f, 13.f, 5.f, 12.f },
    { Solid::CYLINDER, 0.f, 33.f, 102.f, 2.6f, 3.2f },
};
inline const Of gong_ageng_of[] = { Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::BRONZE, Of::MAPLE, Of::BEECH };
inline const Solid gong_ageng_parts[] = {
    Solid{ Solid::BOX, 0.f, 0.f, 0.f, 122.f, 56.f, 11.8f }.weighed(11214.713856000002f),
    Solid{ Solid::BOX, -49.f, 0.f, 11.4f, 13.f, 7.6f, 120.6f }.weighed(3584.46926f),
    Solid{ Solid::BOX, 49.f, 0.f, 11.4f, 13.f, 7.6f, 120.6f }.weighed(3584.46926f),
    Solid{ Solid::BOX, 0.f, 0.f, 131.f, 138.f, 8.f, 16.f }.weighed(6874.262679999996f),
    Solid{ Solid::BOX, 0.f, -5.f, 33.5f, 85.f, 25.6f, 101.f }.weighed(28433.932318313557f),
    Solid{ Solid::BOX, 0.f, 20.65f, 42.50395f, 12.4f, 27.1f, 40.8f }.weighed(457.8448224796448f),
};
inline const Of guitar_of[] = { Of::BEECH, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRUCE, Of::SPRUCE, Of::SPRUCE, Of::SPRUCE, Of::SPRUCE, Of::MAPLE, Of::SPRUCE };
inline const Solid guitar_parts[] = {
    { Solid::BOX, 0.f, -2.f, 0.f, 30.f, 20.f, 8.4f },
    { Solid::CYLINDER, 0.f, -10.f, 0.f, 1.6f, 94.2f },
    { Solid::BOX, 0.f, -6.f, 88.f, 2.4f, 9.6f, 3.4f },
    { Solid::BOX, 0.f, 0.f, 6.6f, 38.f, 10.f, 24.4f },
    { Solid::BOX, 0.f, 0.f, 31.f, 28.f, 10.f, 8.f },
    { Solid::BOX, 0.f, 0.f, 39.f, 29.f, 10.f, 17.6f },
    { Solid::BOX, 0.f, 7.f, 21.f, 17.6f, 4.6f, 36.f },
    { Solid::BOX, 0.f, 3.2f, 52.6f, 14.6f, 12.2f, 38.f },
    { Solid::BOX, 0.f, 1.8f, 90.4f, 15.f, 8.f, 17.f },
};
inline const Of harmonica_of[] = { Of::SPRING_STEEL, Of::MAPLE, Of::BRASS, Of::NICKEL_SILVER, Of::BRASS, Of::NICKEL_SILVER, Of::RUBBER, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid harmonica_parts[] = {
    Solid{ Solid::BOX, 0.f, -1.5f, 133.f, 17.8f, 22.17f, 10.27f }.weighed(63.93022f),
    Solid{ Solid::BOX, 0.f, 9.385f, 143.92f, 10.1f, 2.6f, 0.7f }.weighed(6.1194f),
    Solid{ Solid::BOX, 0.f, 9.385f, 144.62f, 10.1f, 2.6f, 0.19196f }.weighed(21.0256f),
    Solid{ Solid::BOX, 0.f, 9.19375f, 144.67f, 10.1f, 2.0175f, 0.65f }.weighed(8.92301f),
    Solid{ Solid::BOX, 0.f, 9.385f, 143.73196f, 10.1f, 2.6f, 0.18804f }.weighed(21.00604f),
    Solid{ Solid::BOX, 0.f, 9.19375f, 143.22f, 10.1f, 2.0175f, 0.65f }.weighed(8.92301f),
    Solid{ Solid::BOX, 0.f, 11.635f, 143.77f, 8.2f, 1.9f, 1.f }.weighed(3.05331f),
    Solid{ Solid::CYLINDER, 0.f, 9.385f, 0.f, 16.94993f, 1.45f }.weighed(1422.81988f),
    Solid{ Solid::CYLINDER, 0.f, 9.385f, 0.f, 1.f, 140.f }.weighed(651.81764f),
    Solid{ Solid::BOX, 0.f, 9.385f, 140.f, 8.3f, 1.8f, 2.f }.weighed(22.88808f),
};
inline const Of harmonium_of[] = { Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::MAPLE, Of::WALNUT, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid harmonium_parts[] = {
    Solid{ Solid::BOX, 0.f, 1.75f, 53.9f, 55.f, 24.5f, 1.1f }.weighed(904.1725f),
    Solid{ Solid::BOX, 0.f, -13.75f, 56.2f, 50.3f, 6.7f, 20.2f }.weighed(854.49109f),
    Solid{ Solid::BOX, -27.f, 1.85f, 53.9f, 6.4f, 24.7f, 26.8f }.weighed(809.98217f),
    Solid{ Solid::BOX, 27.f, 1.85f, 53.9f, 6.4f, 24.7f, 26.8f }.weighed(809.98217f),
    Solid{ Solid::BOX, 0.f, -9.95f, 54.75f, 53.f, 1.1f, 25.3f }.weighed(899.7439f),
    Solid{ Solid::BOX, 0.f, 14.425f, 55.05f, 55.f, 5.35f, 18.25f }.weighed(1320.2592f),
    Solid{ Solid::BOX, 0.f, 1.75f, 67.75f, 52.8f, 21.7f, 5.95f }.weighed(2036.75862f),
    Solid{ Solid::BOX, 0.f, -4.95f, 76.35f, 55.f, 11.2f, 5.55f }.weighed(658.43011f),
    Solid{ Solid::BOX, -20.63937f, 3.30701f, 71.5f, 6.26125f, 19.21402f, 5.7f }.weighed(188.80309f),
    Solid{ Solid::BOX, -14.49f, 3.43439f, 71.5f, 6.14f, 18.95927f, 5.7f }.weighed(184.82417f),
    Solid{ Solid::BOX, -8.5575f, 3.54423f, 71.5f, 6.695f, 18.73959f, 5.7f }.weighed(182.72714f),
    Solid{ Solid::BOX, -2.3475f, 3.63894f, 71.5f, 6.695f, 18.55016f, 5.7f }.weighed(179.68004f),
    Solid{ Solid::BOX, 3.8625f, 3.72061f, 71.5f, 6.695f, 18.38683f, 5.7f }.weighed(178.38651f),
    Solid{ Solid::BOX, 10.03062f, 3.79103f, 71.5f, 6.77875f, 18.24598f, 5.7f }.weighed(175.34151f),
    Solid{ Solid::BOX, 15.6975f, 3.85176f, 71.5f, 6.0375f, 18.12453f, 5.7f }.weighed(150.54097f),
    Solid{ Solid::BOX, 20.7f, 3.90412f, 71.5f, 6.14f, 18.01981f, 5.7f }.weighed(151.29726f),
    Solid{ Solid::CYLINDER, 0.f, 1.75f, 0.f, 20.f, 1.45f }.weighed(1864.68305f),
    Solid{ Solid::CYLINDER, 0.f, 1.75f, 0.f, 1.f, 51.9f }.weighed(241.63811f),
    Solid{ Solid::BOX, 0.f, 1.75f, 51.9f, 55.f, 24.5f, 2.f }.weighed(2064.37f),
};
inline const Of harp_of[] = { Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT };
inline const Solid harp_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 17.6f, 63.4f, 9.f },
    { Solid::BOX, 0.9f, 0.f, 0.f, 20.2f, 24.f, 12.8f },
    { Solid::BOX, 0.f, -21.4f, 0.f, 19.2f, 4.f, 12.8f },
    { Solid::BOX, 0.f, 27.4f, 0.f, 18.f, 5.6f, 14.2f },
    { Solid::CYLINDER, 9.3f, -26.f, 0.f, 1.8f, 8.6f },
};
inline const Of harpsichord_of[] = { Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::WALNUT, Of::WALNUT, Of::SPRUCE, Of::WALNUT, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::BEECH };
inline const Solid harpsichord_parts[] = {
    Solid{ Solid::BOX, -32.9f, 3.3f, 56.4f, 5.5f, 154.f, 4.8f }.weighed(2886.576f),
    Solid{ Solid::BOX, -5.9f, 49.8f, 56.4f, 4.4f, 60.2f, 4.8f }.weighed(902.7110399999997f),
    Solid{ Solid::BOX, -19.7f, 22.f, 56.4f, 31.f, 4.5f, 4.8f }.weighed(475.4159999999997f),
    Solid{ Solid::BOX, 0.f, 77.3f, 56.4f, 69.4f, 5.4f, 4.8f }.weighed(1277.1820799999996f),
    Solid{ Solid::BOX, -33.7f, 77.3f, 0.f, 6.f, 6.f, 61.2f }.weighed(652.3298804489777f),
    Solid{ Solid::BOX, 33.7f, 77.3f, 0.f, 6.f, 6.f, 61.2f }.weighed(652.3298804489777f),
    Solid{ Solid::BOX, -32.2f, -70.7f, 0.f, 6.f, 6.f, 61.2f }.weighed(652.3298804489777f),
    Solid{ Solid::BOX, -5.9f, 22.f, 0.f, 6.f, 6.f, 61.2f }.weighed(652.3298804489777f),
    Solid{ Solid::BOX, -39.35f, 0.f, 61.2f, 1.3f, 197.f, 22.f }.weighed(3436.861999999999f),
    Solid{ Solid::BOX, 0.f, -0.175f, 61.2f, 80.7f, 197.35f, 23.f }.weighed(8303.856990061167f),
    Solid{ Solid::BOX, -0.2f, -15.7f, 61.2f, 77.025f, 159.6f, 17.6f }.weighed(3459.1355707447474f),
    Solid{ Solid::BOX, 0.f, 79.f, 61.2f, 77.f, 39.f, 20.9f }.weighed(13201.146199999992f),
    Solid{ Solid::BOX, -33.16875f, 5.59164f, 66.8f, 11.2875f, 179.03829f, 14.02f }.weighed(549.7525649911113f),
    Solid{ Solid::BOX, -25.45175f, 25.85254f, 66.8f, 10.2215f, 138.51649f, 14.02f }.weighed(482.696073220417f),
    Solid{ Solid::BOX, -17.21875f, 40.56844f, 66.8f, 10.1875f, 109.08469f, 14.02f }.weighed(440.8878172231489f),
    Solid{ Solid::BOX, -9.50175f, 51.25434f, 66.8f, 9.1215f, 87.71289f, 14.02f }.weighed(377.08010378463223f),
    Solid{ Solid::BOX, -1.26875f, 59.01524f, 66.8f, 9.0875f, 72.19109f, 14.02f }.weighed(358.55906626548676f),
    Solid{ Solid::BOX, 6.5f, 64.65114f, 66.8f, 8.125f, 60.91929f, 14.02f }.weighed(325.6084405086658f),
    Solid{ Solid::BOX, 14.36875f, 68.74204f, 66.8f, 8.8875f, 52.73749f, 14.02f }.weighed(416.09432916674996f),
    Solid{ Solid::BOX, 22.51458f, 71.71294f, 66.8f, 9.09583f, 46.79569f, 14.02f }.weighed(420.75335623010324f),
    Solid{ Solid::BOX, 30.31875f, 73.87384f, 66.8f, 9.9875f, 42.47389f, 14.02f }.weighed(515.3712964862498f),
    Solid{ Solid::BOX, 35.71458f, 75.44474f, 66.8f, 4.69584f, 39.33209f, 14.02f }.weighed(167.88113591264118f),
};
inline const Of helicopter_of[] = { Of::ALUMINIUM, Of::BRASS, Of::BRASS, Of::ALUMINIUM, Of::ALUMINIUM, Of::SPRUCE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid helicopter_parts[] = {
    Solid{ Solid::BOX, 0.f, 0.f, 86.f, 100.65758f, 100.65758f, 1.2f }.weighed(1029.59425f),
    Solid{ Solid::BOX, 0.f, 0.f, 86.f, 3.6f, 3.6f, 8.12f }.weighed(238.f),
    Solid{ Solid::BOX, 0.f, 0.f, 92.32f, 58.f, 58.f, 5.2f }.weighed(324.40376f),
    Solid{ Solid::BOX, 0.f, 0.f, 87.1f, 74.f, 74.f, 16.4f }.weighed(1042.62233f),
    Solid{ Solid::BOX, 0.f, 0.f, 88.5f, 94.63868f, 94.63868f, 22.f }.weighed(82.67352f),
    Solid{ Solid::BOX, 0.f, 0.f, 97.f, 100.65758f, 100.65758f, 16.f }.weighed(100.82168f),
    Solid{ Solid::CYLINDER, 0.f, 0.f, 0.f, 18.f, 1.45f }.weighed(1566.70927f),
    Solid{ Solid::CYLINDER, 0.f, 0.f, 0.f, 1.f, 84.f }.weighed(391.09059f),
    Solid{ Solid::CYLINDER, 0.f, 0.f, 84.f, 1.6f, 2.f }.weighed(17.69345f),
};
inline const Of horn_of[] = { Of::RUBBER, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BRASS };
inline const Solid horn_parts[] = {
    Solid{ Solid::BOX, -26.95f, 10.55f, 143.6f, 7.f, 4.8f, 4.8f }.weighed(25.8663f),
    Solid{ Solid::BOX, -20.6185f, 10.55f, 144.641f, 6.263f, 2.718f, 2.718f }.weighed(123.14775f),
    Solid{ Solid::BOX, -9.6185f, 10.55f, 145.355f, 17.027f, 1.29f, 1.29f }.weighed(26.05448f),
    Solid{ Solid::BOX, -1.75f, 13.05f, 144.8f, 2.2f, 7.8f, 6.8f }.weighed(77.54707f),
    Solid{ Solid::BOX, -2.6782f, 12.45f, 122.02931f, 3.1464f, 2.29f, 23.91569f }.weighed(150.75777f),
    Solid{ Solid::BOX, -2.6782f, 8.935f, 146.055f, 3.1464f, 1.72f, 18.82181f }.weighed(111.47877f),
    Solid{ Solid::BOX, 0.65f, 13.05f, 144.8f, 2.2f, 7.8f, 6.8f }.weighed(77.8782f),
    Solid{ Solid::BOX, -0.2782f, 13.2f, 135.18431f, 3.1464f, 3.79f, 10.76069f }.weighed(59.16034f),
    Solid{ Solid::BOX, -0.2782f, 8.1625f, 146.055f, 3.1464f, 3.265f, 8.53556f }.weighed(41.08841f),
    Solid{ Solid::BOX, 3.05f, 13.05f, 144.8f, 2.2f, 7.8f, 6.8f }.weighed(77.8782f),
    Solid{ Solid::BOX, 5.8346f, 13.95f, 128.21206f, 6.8592f, 5.29f, 17.73293f }.weighed(217.56105f),
    Solid{ Solid::BOX, 3.9782f, 8.935f, 146.055f, 3.1464f, 1.72f, 28.08281f }.weighed(179.45915f),
    Solid{ Solid::BOX, 5.45f, 13.05f, 144.8f, 2.2f, 7.8f, 6.8f }.weighed(77.8782f),
    Solid{ Solid::BOX, -3.08153f, 7.26154f, 128.1554f, 18.35305f, 7.86691f, 18.4896f }.weighed(41.5633f),
    Solid{ Solid::BOX, 1.45f, 4.55f, 118.18044f, 28.46457f, 13.29f, 28.46457f }.weighed(516.22211f),
    Solid{ Solid::BOX, 15.95f, -1.45f, 103.32543f, 29.f, 31.f, 31.f }.weighed(452.42689f),
    Solid{ Solid::CYLINDER, 1.45f, 5.92143f, 0.f, 16.14413f, 1.45f }.weighed(1318.26541f),
    Solid{ Solid::CYLINDER, 1.45f, 5.92143f, 0.f, 1.f, 116.18043f }.weighed(540.91753f),
    Solid{ Solid::BOX, 1.45f, 5.92143f, 116.18043f, 2.6f, 4.74f, 4.36f }.weighed(108.55994f),
};
inline const Of in_of[] = { Of::WALNUT, Of::WALNUT };
inline const Solid in_parts[] = {
    { Solid::BOX, 0.05f, 0.f, 0.f, 13.1f, 12.1f, 20.1f },
};
inline const Of jazz_kick_of[] = { Of::ALUMINIUM, Of::ALUMINIUM, Of::SPRING_STEEL, Of::IRON, Of::IRON, Of::MAPLE_PLY, Of::CALFSKIN, Of::CALFSKIN, Of::BEECH };
inline const Solid jazz_kick_parts[] = {
    Solid{ Solid::BOX, -31.3f, 0.f, 0.f, 29.f, 9.f, 1.1f }.weighed(775.17f),
    Solid{ Solid::BOX, -31.3f, 0.f, 0.f, 29.f, 9.4f, 7.66f }.weighed(880.8887051824719f),
    Solid{ Solid::BOX, -25.64688f, 0.f, 2.936f, 17.44175f, 6.248f, 25.248f }.weighed(70.41471525976567f),
    Solid{ Solid::BOX, 8.f, -23.87865f, 0.f, 7.2f, 8.8427f, 17.66f }.weighed(474.68084733545857f),
    Solid{ Solid::BOX, 8.f, 23.87865f, 0.f, 7.2f, 8.8427f, 17.66f }.weighed(474.68084733545857f),
    Solid{ Solid::BOX, 0.f, 0.f, 0.1f, 36.4f, 49.92f, 49.92f }.weighed(6927.310384342966f),
    Solid{ Solid::BOX, 17.825f, 0.f, 2.16f, 0.05f, 45.8f, 45.8f }.weighed(98.84895620814132f),
    Solid{ Solid::BOX, -17.925f, 0.f, 2.16f, 0.05f, 45.8f, 45.8f }.weighed(98.84895620814132f),
};
inline const Of jazz_ride_of[] = { Of::BRONZE, Of::MAPLE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RED_FELT, Of::BEECH };
inline const Solid jazz_ride_parts[] = {
    Solid{ Solid::BOX, 0.f, -3.65f, 104.f, 50.8f, 50.8f, 2.6f }.weighed(1961.97136f),
    Solid{ Solid::BOX, 0.f, 12.35f, 111.6f, 1.4f, 33.4f, 1.4f }.weighed(29.86644f),
    Solid{ Solid::CYLINDER, 0.f, -3.65f, 0.f, 14.64675f, 1.45f }.weighed(1137.49902f),
    Solid{ Solid::CYLINDER, 0.f, -3.65f, 0.f, 1.f, 104.5f }.weighed(486.53531f),
    Solid{ Solid::CYLINDER, 0.f, -3.65f, 104.5f, 1.6f, 2.f }.weighed(3.21699f),
};
inline const Of jazz_snare_of[] = { Of::MAPLE_PLY, Of::CALFSKIN, Of::MAPLE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::BEECH };
inline const Solid jazz_snare_parts[] = {
    Solid{ Solid::BOX, 0.f, -7.02f, 56.f, 37.32f, 37.32f, 14.f }.weighed(2127.66428f),
    Solid{ Solid::BOX, 0.f, -7.02f, 70.f, 35.6f, 35.6f, 0.05f }.weighed(59.72293f),
    Solid{ Solid::BOX, 0.f, 8.98f, 75.05f, 1.4f, 33.4f, 1.4f }.weighed(29.86644f),
    Solid{ Solid::CYLINDER, 0.f, 12.04f, 0.f, 1.95f, 57.f }.weighed(222.30412f),
    Solid{ Solid::CYLINDER, -16.50644f, -16.55f, 0.f, 1.95f, 57.f }.weighed(222.30412f),
    Solid{ Solid::CYLINDER, 16.50644f, -16.55f, 0.f, 1.95f, 57.f }.weighed(222.30412f),
};
inline const Of kaleidoscope_of[] = { Of::BRASS, Of::BRASS };
inline const Solid kaleidoscope_parts[] = {
    { Solid::BOX, 0.f, 0.f, 13.f, 21.f, 36.f, 25.f },
};
inline const Of kalimba_of[] = { Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::CHROME, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::BONE, Of::BONE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid kalimba_parts[] = {
    Solid{ Solid::BOX, 0.f, 0.f, 81.f, 13.6f, 18.4f, 0.7f }.weighed(58.75517f),
    Solid{ Solid::BOX, 0.f, 0.f, 81.7f, 13.6f, 18.4f, 2.6f }.weighed(149.98485f),
    Solid{ Solid::BOX, 0.f, 0.f, 84.15f, 13.6f, 18.4f, 0.7f }.weighed(56.33544f),
    Solid{ Solid::BOX, 0.f, -5.2f, 84.6f, 10.36f, 4.2f, 2.f }.weighed(46.8539f),
    Solid{ Solid::BOX, 0.f, -2.45f, 85.55f, 0.52f, 8.9f, 0.5f }.weighed(2.9353f),
    Solid{ Solid::BOX, -0.6f, -2.60154f, 85.55f, 0.52f, 8.59692f, 0.5f }.weighed(2.83601f),
    Solid{ Solid::BOX, 0.6f, -2.74457f, 85.55f, 0.52f, 8.31085f, 0.5f }.weighed(2.74229f),
    Solid{ Solid::BOX, -1.2f, -2.81305f, 85.55f, 0.52f, 8.1739f, 0.5f }.weighed(2.69742f),
    Solid{ Solid::BOX, 1.2f, -2.94421f, 85.55f, 0.52f, 7.91157f, 0.5f }.weighed(2.61149f),
    Solid{ Solid::BOX, -1.8f, -3.06802f, 85.55f, 0.52f, 7.66397f, 0.5f }.weighed(2.53037f),
    Solid{ Solid::BOX, 1.8f, -3.18487f, 85.55f, 0.52f, 7.43026f, 0.5f }.weighed(2.45381f),
    Solid{ Solid::BOX, -2.4f, -3.24081f, 85.55f, 0.52f, 7.31838f, 0.5f }.weighed(2.41716f),
    Solid{ Solid::BOX, 2.4f, -3.34797f, 85.55f, 0.52f, 7.10407f, 0.5f }.weighed(2.34695f),
    Solid{ Solid::BOX, -3.f, -3.44911f, 85.55f, 0.52f, 6.90179f, 0.5f }.weighed(2.28068f),
    Solid{ Solid::BOX, 3.f, -3.49753f, 85.55f, 0.52f, 6.80494f, 0.5f }.weighed(2.24896f),
    Solid{ Solid::BOX, -3.6f, -3.59027f, 85.55f, 0.52f, 6.61945f, 0.5f }.weighed(2.18819f),
    Solid{ Solid::BOX, 3.6f, -3.67781f, 85.55f, 0.52f, 6.44437f, 0.5f }.weighed(2.13083f),
    Solid{ Solid::BOX, -4.2f, -3.76044f, 85.55f, 0.52f, 6.27912f, 0.5f }.weighed(2.07669f),
    Solid{ Solid::BOX, 4.2f, -3.8f, 85.55f, 0.52f, 6.2f, 0.5f }.weighed(2.05078f),
    Solid{ Solid::BOX, -4.8f, -3.87577f, 85.55f, 0.52f, 6.04846f, 0.5f }.weighed(2.00113f),
    Solid{ Solid::BOX, 4.8f, -3.94729f, 85.55f, 0.52f, 5.90543f, 0.5f }.weighed(1.95427f),
    Solid{ Solid::BOX, -8.f, 5.5f, 86.f, 6.2f, 2.2f, 2.2f }.weighed(7.03399f),
    Solid{ Solid::BOX, 8.f, 5.5f, 86.f, 6.2f, 2.2f, 2.2f }.weighed(7.03399f),
    Solid{ Solid::CYLINDER, 0.f, 0.f, 0.f, 14.f, 1.45f }.weighed(1064.8587f),
    Solid{ Solid::CYLINDER, 0.f, 0.f, 0.f, 1.f, 79.f }.weighed(367.81138f),
    Solid{ Solid::BOX, 0.f, 0.f, 79.f, 13.6f, 18.4f, 2.f }.weighed(383.36768f),
};
inline const Of kendang_of[] = { Of::BEECH, Of::WALNUT, Of::LEATHER, Of::CALFSKIN, Of::CALFSKIN, Of::RUBBER, Of::RUBBER, Of::BEECH };
inline const Solid kendang_parts[] = {
    Solid{ Solid::BOX, 0.f, 0.f, 0.f, 33.88f, 35.2f, 10.f }.weighed(936.5068021320044f),
    Solid{ Solid::BOX, 0.f, 0.f, 10.2f, 66.f, 35.6f, 35.6f }.weighed(4994.906940514031f),
    Solid{ Solid::BOX, 0.f, 0.f, 8.6f, 63.36f, 38.8f, 38.8f }.weighed(634.483194845865f),
    Solid{ Solid::BOX, -33.f, 0.f, 9.9f, 3.f, 36.2f, 36.2f }.weighed(319.60176047205823f),
    Solid{ Solid::BOX, 33.f, 0.f, 16.1f, 2.8f, 23.8f, 23.8f }.weighed(139.058828899967f),
    Solid{ Solid::BOX, -40.3f, 0.f, 4.8f, 3.f, 6.4f, 26.4f }.weighed(77.85117923007783f),
    Solid{ Solid::BOX, 39.47f, 0.f, 4.8f, 3.f, 5.2f, 25.8f }.weighed(51.3939425386061f),
};
inline const Of kettle_of[] = { Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH };
inline const Solid kettle_parts[] = {
    { Solid::BOX, -3.f, 0.f, 0.f, 23.f, 20.f, 8.f },
    { Solid::CYLINDER, -3.f, 0.f, 6.f, 13.f, 20.f },
    { Solid::BOX, 12.f, 0.f, 11.f, 15.f, 12.f, 18.f },
    { Solid::BOX, -3.f, 0.f, 26.f, 5.f, 22.f, 13.f },
};
inline const Of kick_of[] = { Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY };
inline const Solid kick_parts[] = {
    { Solid::BOX, 0.f, 0.f, 21.6f, 57.4f, 47.4f, 13.6f, 0.f, 0.f },
    { Solid::BOX, 0.f, 0.f, 11.13f, 57.4f, 47.4f, 13.6f, 0.f, 22.5f },
    { Solid::BOX, 0.f, 0.f, 3.3f, 57.4f, 47.4f, 13.6f, 0.f, 45.f },
    { Solid::BOX, 0.f, 0.f, 0.f, 57.4f, 47.4f, 13.6f, 0.f, 67.5f },
    { Solid::BOX, 0.f, 0.f, 0.f, 57.4f, 47.4f, 13.6f, 0.f, 90.f },
    { Solid::BOX, 0.f, 0.f, 0.f, 57.4f, 47.4f, 13.6f, 0.f, 112.5f },
    { Solid::BOX, 0.f, 0.f, 3.3f, 57.4f, 47.4f, 13.6f, 0.f, 135.f },
    { Solid::BOX, 0.f, 0.f, 11.13f, 57.4f, 47.4f, 13.6f, 0.f, 157.5f },
    { Solid::BOX, -28.f, -12.f, 0.f, 7.f, 11.f, 30.f },
    { Solid::BOX, 28.f, -12.f, 0.f, 7.f, 11.f, 30.f },
    { Solid::BOX, 3.f, 24.f, 0.f, 12.6f, 9.f, 8.f },
    { Solid::BOX, 2.f, -28.f, 0.f, 27.f, 15.f, 13.f },
    { Solid::BOX, 3.f, 26.f, 0.f, 5.6f, 13.f, 33.f },
};
inline const Of koto_of[] = { Of::CEDAR, Of::ROSEWOOD, Of::ROSEWOOD, Of::IVORY_SUBSTITUTE, Of::IVORY_SUBSTITUTE, Of::IVORY_SUBSTITUTE, Of::IVORY_SUBSTITUTE, Of::IVORY_SUBSTITUTE, Of::IVORY_SUBSTITUTE, Of::IVORY_SUBSTITUTE, Of::IVORY_SUBSTITUTE, Of::IVORY_SUBSTITUTE, Of::IVORY_SUBSTITUTE, Of::IVORY_SUBSTITUTE, Of::IVORY_SUBSTITUTE, Of::IVORY_SUBSTITUTE, Of::NYLON, Of::NYLON, Of::NYLON, Of::NYLON, Of::NYLON, Of::NYLON, Of::NYLON, Of::IVORY_SUBSTITUTE, Of::BEECH };
inline const Solid koto_parts[] = {
    Solid{ Solid::BOX, 0.f, 0.f, 0.f, 182.f, 27.2f, 13.2f }.weighed(6675.450999999999f),
    Solid{ Solid::BOX, 76.f, 0.f, 10.61691f, 2.4f, 23.2f, 3.f }.weighed(119.5338240000001f),
    Solid{ Solid::BOX, -78.f, 0.f, 10.52306f, 2.4f, 22.8f, 2.6f }.weighed(97.63361280000026f),
    Solid{ Solid::BOX, -49.f, -9.6f, 10.88538f, 1.6f, 4.6f, 5.2f }.weighed(21.173444472319716f),
    Solid{ Solid::BOX, -40.75f, -8.f, 11.41375f, 1.6f, 4.6f, 5.2f }.weighed(21.173444472319716f),
    Solid{ Solid::BOX, -32.5f, -6.4f, 11.92559f, 1.6f, 4.6f, 5.2f }.weighed(21.173444472319716f),
    Solid{ Solid::BOX, -24.25f, -4.8f, 12.37234f, 1.6f, 4.6f, 5.2f }.weighed(21.173444472319716f),
    Solid{ Solid::BOX, -16.f, -3.2f, 12.7159f, 1.6f, 4.6f, 5.2f }.weighed(21.173444472319716f),
    Solid{ Solid::BOX, -7.75f, -1.6f, 12.92952f, 1.6f, 4.6f, 5.2f }.weighed(21.173444472319716f),
    Solid{ Solid::BOX, 0.5f, 0.f, 12.9999f, 1.6f, 4.6f, 5.2f }.weighed(21.173444472319716f),
    Solid{ Solid::BOX, 8.75f, 1.6f, 12.92277f, 1.6f, 4.6f, 5.2f }.weighed(21.173444472319716f),
    Solid{ Solid::BOX, 17.f, 3.2f, 12.70465f, 1.6f, 4.6f, 5.2f }.weighed(21.173444472319716f),
    Solid{ Solid::BOX, 25.25f, 4.8f, 12.36395f, 1.6f, 4.6f, 5.2f }.weighed(21.173444472319716f),
    Solid{ Solid::BOX, 33.5f, 6.4f, 11.9301f, 1.6f, 4.6f, 5.2f }.weighed(21.173444472319716f),
    Solid{ Solid::BOX, 41.75f, 8.f, 11.43043f, 1.6f, 4.6f, 5.2f }.weighed(21.173444472319716f),
    Solid{ Solid::BOX, 50.f, 9.6f, 10.91603f, 1.6f, 4.6f, 5.2f }.weighed(21.173444472319716f),
    Solid{ Solid::BOX, -1.f, -8.80063f, 12.86056f, 154.2f, 1.92375f, 4.01445f }.weighed(3.9693912899401766f),
    Solid{ Solid::BOX, -1.f, -5.60063f, 12.86306f, 154.2f, 1.91875f, 4.96803f }.weighed(3.656534645735519f),
    Solid{ Solid::BOX, -1.f, -2.40062f, 12.86556f, 154.2f, 1.91375f, 5.52021f }.weighed(3.3561291747664654f),
    Solid{ Solid::BOX, -1.f, 0.79938f, 12.86806f, 154.2f, 1.90875f, 5.58684f }.weighed(3.067736137999418f),
    Solid{ Solid::BOX, -1.f, 3.99938f, 12.87056f, 154.2f, 1.90375f, 5.28659f }.weighed(2.791503872260364f),
    Solid{ Solid::BOX, -1.f, 7.19937f, 12.87306f, 154.2f, 1.89875f, 4.50704f }.weighed(2.527944155363002f),
    Solid{ Solid::BOX, -1.f, 9.6f, 12.87556f, 154.2f, 0.295f, 3.48797f }.weighed(1.1692628696246175f),
    Solid{ Solid::BOX, 72.225f, -5.8f, 12.91691f, 3.2f, 20.36f, 5.6f }.weighed(10.540460000000166f),
};
inline const Of lens_of[] = { Of::WALNUT, Of::GLASS, Of::WALNUT };
inline const Solid lens_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 26.f, 14.f, 4.f },
    { Solid::BOX, 0.f, 0.f, 4.f, 35.f, 7.f, 36.f },
};
inline const Of looper_of[] = { Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH };
inline const Solid looper_parts[] = {
    { Solid::BOX, 0.f, -1.2f, 78.f, 74.f, 50.5f, 28.f },
    { Solid::BOX, 0.f, -3.f, 61.f, 54.f, 5.f, 6.f },
    { Solid::BOX, -27.f, 0.f, 0.f, 5.f, 41.f, 80.f },
    { Solid::BOX, 27.f, 0.f, 0.f, 5.f, 41.f, 80.f },
    { Solid::BOX, 0.f, 25.6f, 83.f, 17.f, 4.f, 3.6f },
    { Solid::BOX, 0.f, 42.f, 0.f, 17.f, 22.f, 3.6f },
    { Solid::BOX, 0.f, 14.f, 0.f, 1.f, 34.f, 1.f },
};
inline const Of machine_of[] = { Of::BEECH, Of::BEECH };
inline const Solid machine_parts[] = {
    { Solid::BOX, 0.f, 1.4f, 0.f, 66.f, 55.f, 155.f },
};
inline const Of mainspring_of[] = { Of::BRASS, Of::BRASS };
inline const Solid mainspring_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 6.f, 5.1f, 21.f },
};
inline const Of mallets_of[] = { Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL };
inline const Solid mallets_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 6.f, 2.f, 126.f },
    { Solid::BOX, 4.2f, 0.f, 6.f, 12.6f, 19.f, 35.f },
    { Solid::BOX, 2.2f, 0.f, 41.f, 7.f, 24.6f, 93.f },
};
inline const Of mandolin_of[] = { Of::MAPLE, Of::CELLULOID, Of::MAPLE, Of::EBONY, Of::BONE, Of::MAPLE, Of::EBONY, Of::BRASS, Of::BRONZE, Of::BRONZE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::CELLULOID, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid mandolin_parts[] = {
    Solid{ Solid::BOX, 15.62724f, -3.15f, 62.39056f, 33.80264f, 6.6f, 25.73067f }.weighed(360.09611f),
    Solid{ Solid::BOX, 13.22489f, -0.0532f, 65.16054f, 15.85731f, 2.5936f, 8.69412f }.weighed(28.59546f),
    Solid{ Solid::BOX, -7.88297f, -2.05f, 77.19114f, 17.65484f, 4.4f, 7.04484f }.weighed(129.12521f),
    Solid{ Solid::BOX, -3.97038f, 0.625f, 75.52992f, 25.46046f, 0.75f, 8.70398f }.weighed(70.11185f),
    Solid{ Solid::BOX, -16.35819f, 1.05f, 81.36327f, 0.4f, 0.6f, 2.85f, 0.f, -12.f }.weighed(1.2996f),
    Solid{ Solid::BOX, -24.52544f, 0.55f, 78.85069f, 17.54921f, 3.4f, 11.84788f }.weighed(214.86052f),
    Solid{ Solid::BOX, 18.0726f, 1.08008f, 70.68848f, 1.4f, 1.93984f, 9.5f, 0.f, -12.f }.weighed(19.6714f),
    Solid{ Solid::BOX, 31.2776f, -1.69461f, 70.18883f, 3.2f, 3.71078f, 4.4f, 0.f, -12.f }.weighed(136.884f),
    Solid{ Solid::BOX, 7.88737f, 1.55f, 73.40529f, 49.1f, 1.302f, 1.549f, 0.f, -12.f }.weighed(7.04176f),
    Solid{ Solid::BOX, 7.66747f, 1.55f, 72.71668f, 49.1f, 1.266f, 0.84167f, 0.f, -12.f }.weighed(2.94717f),
    Solid{ Solid::BOX, 7.44757f, 1.55f, 71.69582f, 49.1f, 1.238f, 0.81367f, 0.f, -12.f }.weighed(0.86596f),
    Solid{ Solid::BOX, 7.22767f, 1.55f, 70.33782f, 49.1f, 1.228f, 1.475f, 0.f, -12.f }.weighed(0.47034f),
    Solid{ Solid::BOX, 12.31168f, 3.65f, 74.26893f, 4.f, 5.6f, 8.52f, 0.f, -12.f }.weighed(4.15558f),
    Solid{ Solid::CYLINDER, 4.29707f, -1.44978f, 0.f, 14.f, 1.45f }.weighed(1064.8587f),
    Solid{ Solid::CYLINDER, 4.29707f, -1.44978f, 0.f, 1.f, 24.f }.weighed(111.74017f),
    Solid{ Solid::BOX, 10.82988f, -2.34989f, 23.f, 15.06561f, 3.80022f, 2.f }.weighed(61.4061f),
    Solid{ Solid::CYLINDER, 17.36268f, -3.25f, 24.f, 1.f, 36.4274f }.weighed(169.60016f),
    Solid{ Solid::BOX, 17.36268f, -3.25f, 60.4274f, 2.6f, 9.04f, 4.36f }.weighed(204.57378f),
};
inline const Of marbles_of[] = { Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH };
inline const Solid marbles_parts[] = {
    { Solid::BOX, 15.6f, 0.f, 0.f, 26.6f, 13.f, 4.2f },
    { Solid::BOX, 7.f, 0.f, 4.f, 9.f, 12.f, 14.f },
    { Solid::BOX, 15.5f, 0.f, 4.f, 10.f, 12.4f, 8.f },
    { Solid::BOX, 3.2f, 0.f, 0.f, 4.6f, 8.6f, 28.f },
    { Solid::BOX, 9.5f, 0.f, 16.f, 8.5f, 8.6f, 7.5f },
    { Solid::BOX, 18.8f, 0.f, 11.f, 10.6f, 8.6f, 9.f },
};
inline const Of marimba_of[] = { Of::ROSEWOOD, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH };
inline const Solid marimba_parts[] = {
    { Solid::BOX, 0.f, -1.f, 81.8f, 120.f, 72.f, 6.8f },
    { Solid::BOX, 0.f, -1.f, 19.f, 120.f, 40.4f, 66.2f },
    { Solid::BOX, -62.5f, 0.f, 0.f, 4.8f, 40.6f, 84.6f },
    { Solid::BOX, 62.5f, 0.f, 0.f, 4.8f, 40.6f, 84.6f },
    { Solid::BOX, 0.f, -1.f, 76.f, 128.f, 59.f, 9.4f },
    { Solid::BOX, 0.f, 0.f, 11.f, 122.f, 2.6f, 6.f },
    { Solid::BOX, 0.f, 37.f, 92.5f, 141.f, 2.6f, 3.f },
    { Solid::BOX, -69.f, 25.5f, 78.4f, 3.f, 25.f, 16.6f },
    { Solid::BOX, 69.f, 25.5f, 78.4f, 3.f, 25.f, 16.6f },
    { Solid::BOX, -65.8f, 14.f, 78.4f, 8.6f, 3.4f, 3.4f },
    { Solid::BOX, 65.8f, 14.f, 78.4f, 8.6f, 3.4f, 3.4f },
    { Solid::BOX, 64.f, 37.f, 93.f, 4.f, 4.f, 4.f },
    { Solid::BOX, -65.6f, 20.4f, 43.f, 3.8f, 2.8f, 45.f },
    { Solid::BOX, -65.6f, -1.f, 75.f, 3.8f, 46.f, 12.4f },
};
inline const Of melodic_tom_of[] = { Of::MAPLE_PLY, Of::CALFSKIN, Of::MAPLE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::BEECH };
inline const Solid melodic_tom_parts[] = {
    Solid{ Solid::BOX, 0.f, -8.3f, 47.14f, 32.2f, 32.2f, 22.86f }.weighed(2170.95503f),
    Solid{ Solid::BOX, 0.f, -8.3f, 70.f, 30.48f, 30.48f, 0.05f }.weighed(43.77953f),
    Solid{ Solid::BOX, 0.f, 7.7f, 75.05f, 1.4f, 33.4f, 1.4f }.weighed(29.86644f),
    Solid{ Solid::CYLINDER, 0.f, 8.2f, 0.f, 1.95f, 48.14f }.weighed(187.13243f),
    Solid{ Solid::CYLINDER, -14.28942f, -16.55f, 0.f, 1.95f, 48.14f }.weighed(187.13243f),
    Solid{ Solid::CYLINDER, 14.28942f, -16.55f, 0.f, 1.95f, 48.14f }.weighed(187.13243f),
};
inline const Of mirror_of[] = { Of::WALNUT, Of::GLASS, Of::WALNUT };
inline const Solid mirror_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 46.f, 12.f, 3.f },
    { Solid::BOX, 0.f, 0.f, 3.f, 46.f, 12.f, 36.f },
};
inline const Of monitor_of[] = { Of::BEECH, Of::BEECH };
inline const Solid monitor_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 52.f, 38.f, 43.f },
};
inline const Of mridangam_of[] = { Of::WALNUT, Of::ROSEWOOD, Of::LEATHER, Of::CALFSKIN, Of::CALFSKIN, Of::RUBBER, Of::RUBBER, Of::BEECH };
inline const Solid mridangam_parts[] = {
    Solid{ Solid::BOX, 0.f, 0.f, 0.f, 36.f, 25.22f, 8.44087f }.weighed(2352.181191795013f),
    Solid{ Solid::BOX, 0.f, 0.f, 6.5f, 58.f, 31.f, 31.f }.weighed(5400.120618779494f),
    Solid{ Solid::BOX, 0.f, 0.f, 5.3f, 56.26f, 33.4f, 33.4f }.weighed(543.910829770397f),
    Solid{ Solid::BOX, -29.f, 0.f, 9.2f, 2.8f, 25.6f, 25.6f }.weighed(237.32912337501512f),
    Solid{ Solid::BOX, 29.f, 0.f, 11.4f, 2.8f, 21.2f, 21.2f }.weighed(152.56677836251583f),
    Solid{ Solid::BOX, -36.f, 0.f, 1.8f, 3.f, 6.f, 23.2f }.weighed(68.4238879951863f),
    Solid{ Solid::BOX, 35.49f, 0.f, 1.8f, 3.f, 5.2f, 22.8f }.weighed(51.39394253860701f),
};
inline const Of music_box_of[] = { Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::CAST_IRON, Of::BRASS, Of::BRASS, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid music_box_parts[] = {
    Solid{ Solid::BOX, -1.4f, 0.175f, 78.f, 19.5f, 12.8f, 1.5f }.weighed(168.43376f),
    Solid{ Solid::BOX, -1.4f, 0.175f, 79.5f, 19.5f, 12.8f, 4.7f }.weighed(170.4543f),
    Solid{ Solid::BOX, -1.4f, -5.625f, 84.2f, 19.5f, 1.9f, 11.776f }.weighed(160.33997f),
    Solid{ Solid::BOX, -1.4f, 0.175f, 79.6f, 16.9f, 10.2f, 3.f }.weighed(304.8682f),
    Solid{ Solid::BOX, -1.3f, -2.925f, 81.f, 14.4f, 3.4f, 3.4f }.weighed(151.68123f),
    Solid{ Solid::BOX, 7.525f, -1.925f, 80.25f, 7.25f, 5.2f, 6.1f }.weighed(195.5f),
    Solid{ Solid::BOX, -2.f, 4.775f, 82.05f, 10.4f, 1.4f, 1.f }.weighed(47.736f),
    Solid{ Solid::BOX, -6.19172f, 1.475f, 82.4f, 1.09655f, 5.6f, 0.7f }.weighed(5.31647f),
    Solid{ Solid::BOX, -5.26069f, 1.475f, 82.4f, 1.08414f, 5.6f, 0.7f }.weighed(5.46116f),
    Solid{ Solid::BOX, -4.32966f, 1.475f, 82.4f, 1.07172f, 5.6f, 0.7f }.weighed(5.57517f),
    Solid{ Solid::BOX, -3.39862f, 1.475f, 82.4f, 1.05931f, 5.6f, 0.7f }.weighed(4.75784f),
    Solid{ Solid::BOX, -2.46759f, 1.475f, 82.4f, 1.0469f, 5.6f, 0.7f }.weighed(4.39667f),
    Solid{ Solid::BOX, -1.53655f, 1.475f, 82.4f, 1.03448f, 5.6f, 0.7f }.weighed(4.46771f),
    Solid{ Solid::BOX, -0.60552f, 1.475f, 82.4f, 1.02207f, 5.6f, 0.7f }.weighed(4.51501f),
    Solid{ Solid::BOX, 0.32552f, 1.475f, 82.4f, 1.00966f, 5.6f, 0.7f }.weighed(4.54017f),
    Solid{ Solid::BOX, 1.25655f, 1.475f, 82.4f, 0.99724f, 5.6f, 0.7f }.weighed(4.54474f),
    Solid{ Solid::BOX, 2.18759f, 1.475f, 82.4f, 0.98483f, 5.6f, 0.7f }.weighed(4.53021f),
    Solid{ Solid::CYLINDER, -1.4f, 0.175f, 0.f, 14.f, 1.45f }.weighed(1064.8587f),
    Solid{ Solid::CYLINDER, -1.4f, 0.175f, 0.f, 1.f, 76.f }.weighed(353.84386f),
    Solid{ Solid::BOX, -1.4f, 0.175f, 76.f, 19.5f, 12.8f, 2.f }.weighed(382.3872f),
};
inline const Of muted_trumpet_of[] = { Of::RUBBER, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::ALUMINIUM, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid muted_trumpet_parts[] = {
    Solid{ Solid::BOX, -35.11284f, 4.5f, 143.6f, 7.f, 4.8f, 4.8f }.weighed(26.21188f),
    Solid{ Solid::BOX, -28.78134f, 4.5f, 144.641f, 6.263f, 2.718f, 2.718f }.weighed(104.36489f),
    Solid{ Solid::BOX, -13.31284f, 1.9f, 132.13374f, 2.2f, 2.2f, 16.4f }.weighed(134.90863f),
    Solid{ Solid::BOX, -17.0881f, 2.815f, 135.03374f, 9.05052f, 3.33f, 4.7f }.weighed(29.40148f),
    Solid{ Solid::BOX, -10.91284f, 1.9f, 132.13374f, 2.2f, 2.2f, 16.4f }.weighed(135.23308f),
    Solid{ Solid::BOX, -10.91284f, 3.70069f, 135.23374f, 1.5f, 5.10139f, 4.3f }.weighed(14.27733f),
    Solid{ Solid::BOX, -8.51284f, 1.9f, 132.13374f, 2.2f, 2.2f, 16.4f }.weighed(135.23308f),
    Solid{ Solid::BOX, -2.26783f, 2.815f, 135.03374f, 13.99002f, 3.33f, 4.7f }.weighed(45.42758f),
    Solid{ Solid::BOX, -9.08134f, 4.5f, 145.25f, 33.137f, 1.5f, 1.5f }.weighed(89.70585f),
    Solid{ Solid::BOX, -17.51284f, 1.9f, 137.38374f, 0.5f, 5.2f, 8.61626f }.weighed(28.04293f),
    Solid{ Solid::BOX, -4.31284f, 1.9f, 137.38374f, 0.5f, 5.2f, 8.61626f }.weighed(28.04293f),
    Solid{ Solid::BOX, 9.73716f, 3.2f, 135.78374f, 6.5f, 4.6f, 11.21626f }.weighed(40.77852f),
    Solid{ Solid::BOX, -0.51284f, 1.9f, 136.63374f, 16.f, 1.5f, 1.5f }.weighed(17.03352f),
    Solid{ Solid::BOX, -21.86284f, 0.6f, 136.75124f, 18.365f, 3.865f, 9.88126f }.weighed(43.3741f),
    Solid{ Solid::BOX, -2.45001f, -0.7f, 139.8f, 46.92567f, 12.4f, 12.4f }.weighed(187.27763f),
    Solid{ Solid::BOX, 29.53784f, -0.7f, 139.8f, 17.35f, 0.3f, 1.85f }.weighed(11.35568f),
    Solid{ Solid::BOX, 25.56283f, -0.7f, 141.75f, 26.1f, 8.5f, 8.5f }.weighed(65.52661f),
    Solid{ Solid::CYLINDER, -8.51284f, 1.9f, 0.f, 17.00745f, 1.45f }.weighed(1430.47814f),
    Solid{ Solid::CYLINDER, -8.51284f, 1.9f, 0.f, 1.f, 130.13374f }.weighed(605.88191f),
    Solid{ Solid::BOX, -8.51284f, 1.9f, 130.13374f, 2.6f, 4.74f, 4.36f }.weighed(108.55994f),
};
inline const Of needleplate_of[] = { Of::BRASS, Of::BRASS };
inline const Solid needleplate_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 6.f, 8.8f, 10.6f },
};
inline const Of nylon_guitar_of[] = { Of::ROSEWOOD, Of::CEDAR, Of::CEDAR, Of::EBONY, Of::BONE, Of::CEDAR, Of::ROSEWOOD, Of::COPPER, Of::COPPER, Of::COPPER, Of::NYLON, Of::NYLON, Of::NYLON, Of::LEATHER, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid nylon_guitar_parts[] = {
    Solid{ Solid::BOX, 24.83659f, -2.925f, 55.26411f, 47.9362f, 10.15f, 37.65844f }.weighed(884.99017f),
    Solid{ Solid::BOX, 16.81577f, 2.15f, 71.99256f, 11.42464f, 0.4f, 11.42464f }.weighed(0.001f),
    Solid{ Solid::BOX, -14.68271f, -1.5f, 78.01326f, 33.07271f, 6.8f, 12.35336f }.weighed(299.57259f),
    Solid{ Solid::BOX, -9.05836f, 2.3f, 75.62436f, 44.30184f, 0.8f, 14.74019f }.weighed(192.24022f),
    Solid{ Solid::BOX, -30.62438f, 2.8f, 85.19343f, 0.5f, 0.8f, 5.2f, 0.f, -12.f }.weighed(3.952f),
    Solid{ Solid::BOX, -39.36067f, 0.525f, 83.88193f, 18.88803f, 3.75f, 11.22663f }.weighed(179.32196f),
    Solid{ Solid::BOX, 32.95521f, 3.00729f, 64.88648f, 2.8f, 1.78541f, 18.6f, 0.f, -12.f }.weighed(62.82591f),
    Solid{ Solid::BOX, 2.33637f, 3.35f, 75.81435f, 66.5f, 0.812f, 1.404f, 0.f, -12.f }.weighed(5.84907f),
    Solid{ Solid::BOX, 2.12231f, 3.35f, 75.03114f, 66.5f, 0.791f, 0.9462f, 0.f, -12.f }.weighed(3.86076f),
    Solid{ Solid::BOX, 1.90824f, 3.35f, 74.24501f, 66.5f, 0.776f, 0.4944f, 0.f, -12.f }.weighed(2.6927f),
    Solid{ Solid::BOX, 1.69418f, 3.35f, 73.22519f, 66.5f, 0.802f, 0.5204f, 0.f, -12.f }.weighed(0.58051f),
    Solid{ Solid::BOX, 1.48011f, 3.35f, 72.01474f, 66.5f, 0.781f, 0.9362f, 0.f, -12.f }.weighed(0.36611f),
    Solid{ Solid::BOX, 1.26604f, 3.35f, 70.7989f, 66.5f, 0.771f, 1.363f, 0.f, -12.f }.weighed(0.28133f),
    Solid{ Solid::BOX, 22.02027f, 5.2f, 74.05603f, 3.2f, 5.6f, 9.64f, 0.f, -12.f }.weighed(5.11566f),
    Solid{ Solid::CYLINDER, 6.62317f, -1.35802f, 0.f, 14.f, 1.45f }.weighed(1064.8587f),
    Solid{ Solid::CYLINDER, 6.62317f, -1.35802f, 0.f, 1.f, 24.f }.weighed(111.74017f),
    Solid{ Solid::BOX, 19.41303f, -2.10401f, 23.f, 27.57971f, 3.49198f, 2.f }.weighed(119.29745f),
    Solid{ Solid::CYLINDER, 32.20288f, -2.85f, 24.f, 1.f, 29.30094f }.weighed(136.4205f),
    Solid{ Solid::BOX, 32.20288f, -2.85f, 53.30094f, 2.6f, 12.59f, 4.36f }.weighed(283.84102f),
};
inline const Of oboe_of[] = { Of::GRENADILLA, Of::CANE, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::BEECH };
inline const Solid oboe_parts[] = {
    Solid{ Solid::BOX, 0.19586f, -0.10402f, 90.29414f, 5.4f, 5.4f, 59.5f, 0.f, 32.f }.weighed(370.94978f),
    Solid{ Solid::BOX, -16.04616f, -0.10402f, 139.70859f, 0.7f, 0.7f, 7.2f, 0.f, 32.f }.weighed(12.8209f),
    Solid{ Solid::BOX, 0.14287f, 1.76411f, 106.71429f, 2.f, 2.53246f, 23.1f, 0.f, 32.f }.weighed(20.38204f),
    Solid{ Solid::BOX, -5.18703f, -0.56886f, 118.50215f, 3.73971f, 4.77972f, 18.2f, 0.f, 32.f }.weighed(27.44388f),
    Solid{ Solid::BOX, 3.98477f, 0.81373f, 101.19172f, 5.75447f, 2.22726f, 19.f, 0.f, 32.f }.weighed(34.61878f),
    Solid{ Solid::BOX, 9.28175f, 0.94396f, 95.10125f, 2.51928f, 2.2761f, 6.9f, 0.f, 32.f }.weighed(12.18272f),
    Solid{ Solid::BOX, -8.52131f, -0.10402f, 125.08408f, 4.5094f, 4.5094f, 10.9094f, 0.f, 32.f }.weighed(20.80224f),
    Solid{ Solid::BOX, -2.95716f, -0.10402f, 110.39085f, 4.9106f, 4.9106f, 24.3106f, 0.f, 32.f }.weighed(67.48173f),
    Solid{ Solid::BOX, 7.24379f, -0.10402f, 93.62889f, 5.85263f, 5.85263f, 24.75263f, 0.f, 32.f }.weighed(69.65873f),
    Solid{ Solid::CYLINDER, 2.08767f, -6.60402f, 0.f, 15.88317f, 1.45f }.weighed(1285.49705f),
    Solid{ Solid::CYLINDER, 2.08767f, -6.60402f, 0.f, 1.f, 113.92682f }.weighed(530.42508f),
    Solid{ Solid::BOX, 2.08767f, -4.04811f, 113.37682f, 1.1f, 5.11182f, 1.1f }.weighed(24.43541f),
};
inline const Of ocarina_of[] = { Of::FIRED_CLAY, Of::FIRED_CLAY, Of::RUBBER, Of::RUBBER, Of::RUBBER, Of::RUBBER, Of::RUBBER, Of::RUBBER, Of::RUBBER, Of::RUBBER, Of::RUBBER, Of::RUBBER, Of::RUBBER, Of::RUBBER, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid ocarina_parts[] = {
    Solid{ Solid::BOX, 0.f, -2.9966f, 140.99321f, 17.6f, 5.21358f, 5.21358f }.weighed(234.72744f),
    Solid{ Solid::BOX, -0.6f, 2.4534f, 143.2f, 2.f, 6.3f, 0.83f }.weighed(17.50594f),
    Solid{ Solid::BOX, -6.04f, -1.55488f, 145.02582f, 1.64f, 1.20735f, 1.42323f }.weighed(0.89095f),
    Solid{ Solid::BOX, -4.35667f, -1.41058f, 145.20642f, 1.74f, 1.27402f, 1.4899f }.weighed(0.93902f),
    Solid{ Solid::BOX, -2.67333f, -1.33466f, 145.28564f, 1.84f, 1.34069f, 1.55656f }.weighed(0.99065f),
    Solid{ Solid::BOX, -0.99f, -1.31499f, 145.28148f, 1.94f, 1.40735f, 1.62323f }.weighed(1.04583f),
    Solid{ Solid::BOX, 0.685f, -1.3461f, 145.18535f, 2.09f, 1.50735f, 1.72323f }.weighed(1.13528f),
    Solid{ Solid::BOX, 2.41f, -1.42584f, 145.11714f, 1.94f, 1.40735f, 1.62323f }.weighed(1.04583f),
    Solid{ Solid::BOX, 4.135f, -1.55566f, 144.97465f, 1.79f, 1.30735f, 1.52323f }.weighed(0.96439f),
    Solid{ Solid::BOX, 5.86f, -1.74557f, 144.74311f, 1.64f, 1.20735f, 1.42323f }.weighed(0.89095f),
    Solid{ Solid::BOX, -4.24f, -4.59478f, 140.319f, 2.24f, 1.60735f, 1.82323f }.weighed(1.23273f),
    Solid{ Solid::BOX, 2.16f, -4.57927f, 140.34197f, 2.24f, 1.60735f, 1.82323f }.weighed(1.23273f),
    Solid{ Solid::BOX, -3.99f, -3.9776f, 145.63939f, 1.34f, 0.83362f, 1.31175f }.weighed(0.76809f),
    Solid{ Solid::BOX, 1.435f, -3.99227f, 145.7297f, 1.19f, 0.73362f, 1.21175f }.weighed(0.71867f),
    Solid{ Solid::CYLINDER, 0.f, -2.9966f, 0.f, 17.08862f, 1.45f }.weighed(1441.329f),
    Solid{ Solid::CYLINDER, 0.f, -2.9966f, 0.f, 1.f, 139.f }.weighed(647.1618f),
    Solid{ Solid::BOX, 0.f, -2.9966f, 139.f, 4.3f, 1.6f, 2.f }.weighed(10.54016f),
};
inline const Of open_hat_of[] = { Of::BRONZE, Of::CHROME, Of::CHROME, Of::BRONZE, Of::MAPLE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RED_FELT, Of::BEECH };
inline const Solid open_hat_parts[] = {
    Solid{ Solid::BOX, 0.f, -7.45f, 99.9f, 35.6f, 35.6f, 2.6f }.weighed(1156.23598f),
    Solid{ Solid::BOX, 0.f, -7.45f, 99.9f, 2.6f, 2.6f, 12.2f }.weighed(37.15279f),
    Solid{ Solid::BOX, 0.f, -7.45f, 105.9f, 4.f, 2.4f, 3.4f }.weighed(44.92415f),
    Solid{ Solid::BOX, 0.f, -7.45f, 104.f, 35.6f, 35.6f, 2.6f }.weighed(946.01126f),
    Solid{ Solid::BOX, 11.57f, 8.55f, 109.65f, 1.4f, 33.4f, 1.4f }.weighed(29.86644f),
    Solid{ Solid::CYLINDER, 0.f, -7.45f, 0.f, 14.01813f, 1.45f }.weighed(1066.84992f),
    Solid{ Solid::CYLINDER, 0.f, -7.45f, 0.f, 1.f, 97.9f }.weighed(455.80677f),
    Solid{ Solid::CYLINDER, 0.f, -7.45f, 97.9f, 1.6f, 2.f }.weighed(3.21699f),
};
inline const Of open_piano_of[] = { Of::MAPLE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::BEECH };
inline const Solid open_piano_parts[] = {
    Solid{ Solid::BOX, 0.f, 0.f, 0.f, 118.f, 120.f, 4.f }.weighed(39931.2f),
    Solid{ Solid::BOX, -53.f, 0.f, 4.f, 12.f, 12.f, 697.6f }.weighed(125149.43999999999f),
    Solid{ Solid::BOX, 53.f, 0.f, 4.f, 12.f, 12.f, 697.6f }.weighed(125149.43999999997f),
    Solid{ Solid::BOX, 0.f, 0.f, 52.f, 94.f, 12.f, 20.f }.weighed(22729.20000000001f),
    Solid{ Solid::BOX, 0.f, 0.f, 681.6f, 94.f, 12.f, 20.f }.weighed(22729.20000000001f),
    Solid{ Solid::BOX, 0.f, 33.f, 67.f, 94.f, 54.f, 4.f }.weighed(14314.320000000007f),
    Solid{ Solid::BOX, 0.f, 3.6f, 75.4f, 94.f, 1.2f, 1.2f }.weighed(95.42879999999423f),
    Solid{ Solid::BOX, -42.3f, 10.475f, 71.8f, 7.7f, 21.05f, 609.8f }.weighed(391.753719978733f),
    Solid{ Solid::BOX, -34.69286f, 10.475f, 71.8f, 7.48571f, 21.05f, 609.8f }.weighed(391.06907712155953f),
    Solid{ Solid::BOX, -27.64286f, 10.475f, 71.8f, 8.72857f, 21.05f, 609.8f }.weighed(392.21014855016256f),
    Solid{ Solid::BOX, -19.92857f, 10.475f, 71.8f, 8.72857f, 21.05f, 609.8f }.weighed(391.5255056929891f),
    Solid{ Solid::BOX, -12.21429f, 10.475f, 71.8f, 8.72857f, 21.05f, 609.8f }.weighed(392.6665771215921f),
    Solid{ Solid::BOX, -4.5f, 10.475f, 71.8f, 8.72857f, 21.05f, 609.8f }.weighed(391.98193426441867f),
    Solid{ Solid::BOX, 2.7f, 10.475f, 71.8f, 7.7f, 21.05f, 609.8f }.weighed(357.4367631787318f),
    Solid{ Solid::BOX, 9.66429f, 10.475f, 71.8f, 8.77143f, 21.05f, 609.8f }.weighed(391.98193426441867f),
    Solid{ Solid::BOX, 17.35714f, 10.475f, 71.8f, 8.72857f, 21.05f, 609.8f }.weighed(391.2972914073034f),
    Solid{ Solid::BOX, 25.07143f, 10.475f, 71.8f, 8.72857f, 21.05f, 609.8f }.weighed(392.43836283584824f),
    Solid{ Solid::BOX, 32.78571f, 10.475f, 71.8f, 8.72857f, 21.05f, 609.8f }.weighed(391.753719978733f),
    Solid{ Solid::BOX, 40.09286f, 10.475f, 71.8f, 7.91429f, 21.05f, 609.8f }.weighed(392.8947914072778f),
    Solid{ Solid::BOX, 45.f, 10.475f, 71.8f, 2.3f, 21.05f, 609.8f }.weighed(91.62109814432915f),
};
inline const Of orchestra_box_of[] = { Of::WALNUT, Of::IRON, Of::COPPER, Of::CALFSKIN, Of::IRON, Of::BRONZE, Of::BRASS, Of::BRASS, Of::BRASS, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid orchestra_box_parts[] = {
    Solid{ Solid::BOX, 0.f, 0.f, 81.f, 91.f, 40.f, 2.4f }.weighed(5328.96f),
    Solid{ Solid::BOX, 0.f, -16.f, 83.4f, 90.2f, 1.6f, 25.6f }.weighed(837.97586f),
    Solid{ Solid::BOX, -30.9f, 0.f, 83.4f, 23.2f, 23.2f, 19.1f }.weighed(1252.53069f),
    Solid{ Solid::BOX, -30.9f, 0.f, 102.13f, 23.9f, 23.9f, 0.57f }.weighed(46.98893f),
    Solid{ Solid::BOX, -6.f, 0.f, 83.4f, 2.6f, 2.6f, 19.6f }.weighed(117.96429f),
    Solid{ Solid::BOX, -6.f, 0.f, 101.55f, 19.4f, 19.4f, 2.7f }.weighed(234.10922f),
    Solid{ Solid::BOX, 9.1f, 6.775f, 83.4f, 6.2f, 25.35f, 19.1f }.weighed(255.8474f),
    Solid{ Solid::BOX, 16.2f, 8.275f, 83.4f, 6.2f, 22.35f, 19.1f }.weighed(252.4427f),
    Solid{ Solid::BOX, 23.3f, 9.775f, 83.4f, 6.2f, 19.35f, 19.1f }.weighed(249.038f),
    Solid{ Solid::BOX, 30.7f, 2.15f, 83.4f, 1.9f, 31.6f, 19.7f }.weighed(70.59153f),
    Solid{ Solid::BOX, 35.1f, 4.625f, 83.4f, 1.9f, 26.65f, 19.7f }.weighed(70.39745f),
    Solid{ Solid::BOX, 39.5f, 7.1f, 83.4f, 1.9f, 21.7f, 19.7f }.weighed(70.20338f),
    Solid{ Solid::BOX, 0.f, 1.08869f, 100.34238f, 85.2f, 37.02262f, 9.55761f }.weighed(620.57649f),
    Solid{ Solid::CYLINDER, 0.f, 0.f, 0.f, 20.f, 1.45f }.weighed(1864.68305f),
    Solid{ Solid::CYLINDER, 0.f, 0.f, 0.f, 1.f, 79.f }.weighed(367.81138f),
    Solid{ Solid::BOX, 0.f, 0.f, 79.f, 91.f, 40.f, 2.f }.weighed(5576.48f),
};
inline const Of oud_of[] = { Of::WALNUT, Of::ROSEWOOD, Of::WALNUT, Of::EBONY, Of::BONE, Of::WALNUT, Of::ROSEWOOD, Of::COPPER, Of::COPPER, Of::COPPER, Of::NYLON, Of::NYLON, Of::NYLON, Of::BONE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid oud_parts[] = {
    Solid{ Solid::BOX, 13.33402f, -2.75f, 56.38501f, 49.02008f, 18.5f, 37.24185f }.weighed(360.28515f),
    Solid{ Solid::BOX, 9.27471f, 6.6f, 65.33775f, 24.3f, 0.4f, 18.4f, 0.f, -12.f }.weighed(10.354f),
    Solid{ Solid::BOX, -19.83412f, 3.65f, 78.13734f, 21.15821f, 5.5f, 9.027f }.weighed(211.95994f),
    Solid{ Solid::BOX, -19.93193f, 6.7f, 78.181f, 20.94302f, 0.6f, 8.98126f }.weighed(45.84608f),
    Solid{ Solid::BOX, -29.94901f, 6.9f, 83.25112f, 0.4f, 0.6f, 3.9f, 0.f, -12.f }.weighed(1.7784f),
    Solid{ Solid::BOX, -33.34115f, -1.95783f, 77.58575f, 9.00582f, 16.60555f, 16.63002f }.weighed(100.47941f),
    Solid{ Solid::BOX, 27.27262f, 6.9f, 65.73778f, 2.f, 1.2f, 14.5f, 0.f, -12.f }.weighed(24.91072f),
    Solid{ Solid::BOX, -0.3423f, 7.4f, 74.17589f, 59.55f, 0.71f, 2.849f, 0.f, -12.f }.weighed(5.05865f),
    Solid{ Solid::BOX, -0.57437f, 7.4f, 73.46341f, 59.55f, 0.69f, 2.0734f, 0.f, -12.f }.weighed(6.76398f),
    Solid{ Solid::BOX, -0.80644f, 7.4f, 72.87613f, 59.55f, 0.674f, 1.0418f, 0.f, -12.f }.weighed(4.56977f),
    Solid{ Solid::BOX, -1.03852f, 7.4f, 71.77552f, 59.55f, 0.692f, 1.0598f, 0.f, -12.f }.weighed(0.84538f),
    Solid{ Solid::BOX, -1.27059f, 7.4f, 70.19483f, 59.55f, 0.676f, 2.0594f, 0.f, -12.f }.weighed(0.57729f),
    Solid{ Solid::BOX, -1.50266f, 7.4f, 68.61219f, 59.55f, 0.664f, 3.063f, 0.f, -12.f }.weighed(0.40991f),
    Solid{ Solid::BOX, 19.82296f, 9.2f, 72.06721f, 2.f, 5.6f, 10.44f, 0.f, -12.f }.weighed(4.96366f),
    Solid{ Solid::CYLINDER, -3.66572f, 0.41903f, 0.f, 14.f, 1.45f }.weighed(1064.8587f),
    Solid{ Solid::CYLINDER, -3.66572f, 0.41903f, 0.f, 1.f, 24.f }.weighed(111.74017f),
    Solid{ Solid::BOX, 7.43448f, 3.40952f, 23.f, 24.2004f, 7.98097f, 2.f }.weighed(107.04685f),
    Solid{ Solid::CYLINDER, 18.53468f, 6.4f, 24.f, 1.f, 30.43f }.weighed(141.67722f),
    Solid{ Solid::BOX, 18.53468f, 6.4f, 54.43f, 2.6f, 20.94f, 4.36f }.weighed(470.2865f),
};
inline const Of out_of[] = { Of::BRASS, Of::BRASS };
inline const Solid out_parts[] = {
    { Solid::BOX, -0.3f, 0.f, 0.f, 9.8f, 6.5f, 5.8f },
};
inline const Of overdriven_guitar_of[] = { Of::MAPLE, Of::MAPLE, Of::BONE, Of::BRASS, Of::BRASS, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::MAPLE, Of::NICKEL_SILVER, Of::CELLULOID, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid overdriven_guitar_parts[] = {
    Solid{ Solid::BOX, 22.94541f, -1.035f, 59.0321f, 48.90917f, 6.17f, 33.2642f }.weighed(2919.35379f),
    Solid{ Solid::BOX, -13.9f, -1.02f, 73.5f, 32.f, 2.8f, 5.f }.weighed(315.84f),
    Solid{ Solid::BOX, -29.4f, 0.78f, 73.5f, 0.5f, 0.8f, 5.f }.weighed(3.8f),
    Solid{ Solid::BOX, 35.6f, 0.89826f, 71.85f, 2.f, 1.16349f, 8.3f }.weighed(164.16835f),
    Solid{ Solid::BOX, 40.6f, 0.66984f, 71.85f, 2.f, 0.82032f, 8.3f }.weighed(115.74712f),
    Solid{ Solid::BOX, 5.6f, 1.28f, 77.75f, 70.2f, 0.6f, 1.421f }.weighed(6.1776f),
    Solid{ Solid::BOX, 5.6f, 1.28f, 77.01f, 70.2f, 0.6f, 0.9326f }.weighed(4.46285f),
    Solid{ Solid::BOX, 5.6f, 1.28f, 76.27f, 70.2f, 0.6f, 0.4442f }.weighed(3.02655f),
    Solid{ Solid::BOX, 5.6f, 1.28f, 75.2858f, 70.2f, 0.6f, 0.4442f }.weighed(1.86843f),
    Solid{ Solid::BOX, 5.6f, 1.28f, 74.0574f, 70.2f, 0.6f, 0.9326f }.weighed(0.98831f),
    Solid{ Solid::BOX, 5.6f, 1.28f, 72.829f, 70.2f, 0.6f, 1.421f }.weighed(0.3861f),
    Solid{ Solid::BOX, -38.17f, 0.01f, 69.87f, 18.46f, 2.46f, 9.43f }.weighed(347.88121f),
    Solid{ Solid::BOX, -5.31278f, 0.68f, 73.5f, 41.02811f, 0.2f, 5.f }.weighed(26.1f),
    Solid{ Solid::BOX, 25.2f, 2.77f, 78.95f, 1.8f, 2.7f, 0.1f }.weighed(0.67068f),
    Solid{ Solid::CYLINDER, 15.27231f, -0.78533f, 0.f, 14.f, 1.45f }.weighed(1064.8587f),
    Solid{ Solid::CYLINDER, 15.27231f, -0.78533f, 0.f, 1.f, 24.f }.weighed(111.74017f),
    Solid{ Solid::BOX, 19.43615f, -1.37766f, 23.f, 10.32769f, 3.18467f, 2.f }.weighed(39.16275f),
    Solid{ Solid::CYLINDER, 23.6f, -1.97f, 24.f, 1.f, 34.f }.weighed(158.29857f),
    Solid{ Solid::BOX, 23.6f, -1.97f, 58.f, 2.6f, 6.94f, 4.36f }.weighed(157.6833f),
};
inline const Of paired_disc_of[] = { Of::SPRING_STEEL, Of::MAPLE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RED_FELT, Of::BEECH };
inline const Solid paired_disc_parts[] = {
    Solid{ Solid::BOX, 0.f, -6.85f, 104.f, 38.f, 38.f, 2.6f }.weighed(1326.91449f),
    Solid{ Solid::BOX, 0.f, 9.15f, 111.6f, 1.4f, 33.4f, 1.4f }.weighed(29.86644f),
    Solid{ Solid::CYLINDER, 0.f, -6.85f, 0.f, 14.22768f, 1.45f }.weighed(1090.05616f),
    Solid{ Solid::CYLINDER, 0.f, -6.85f, 0.f, 1.f, 104.5f }.weighed(486.53531f),
    Solid{ Solid::CYLINDER, 0.f, -6.85f, 104.5f, 1.6f, 2.f }.weighed(3.21699f),
};
inline const Of pan_pipes_of[] = { Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::CANE, Of::CANE, Of::CANE, Of::CANE, Of::CANE, Of::CANE, Of::CANE, Of::CANE, Of::CANE, Of::CANE, Of::CANE, Of::CANE, Of::CANE, Of::CANE, Of::CANE, Of::NICKEL_SILVER, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid pan_pipes_parts[] = {
    Solid{ Solid::BOX, 0.f, -0.7375f, 143.f, 31.2f, 0.3f, 0.8f }.weighed(4.56768f),
    Solid{ Solid::BOX, 0.f, 1.3625f, 143.f, 31.2f, 0.3f, 0.8f }.weighed(4.56768f),
    Solid{ Solid::BOX, 0.f, -0.7375f, 136.7f, 31.2f, 0.3f, 0.8f }.weighed(4.56768f),
    Solid{ Solid::BOX, 0.f, 1.3625f, 136.7f, 31.2f, 0.3f, 0.8f }.weighed(4.56768f),
    Solid{ Solid::BOX, -14.56f, 0.3125f, 121.f, 2.08f, 2.08f, 25.f }.weighed(19.28694f),
    Solid{ Solid::BOX, -12.48f, 0.3125f, 122.403f, 2.08f, 2.08f, 23.597f }.weighed(18.23792f),
    Solid{ Solid::BOX, -10.4f, 0.3125f, 123.728f, 2.08f, 2.08f, 22.272f }.weighed(17.24722f),
    Solid{ Solid::BOX, -8.32f, 0.3125f, 124.978f, 2.08f, 2.08f, 21.022f }.weighed(16.3126f),
    Solid{ Solid::BOX, -6.24f, 0.3125f, 126.157f, 2.08f, 2.08f, 19.843f }.weighed(15.43106f),
    Solid{ Solid::BOX, -4.16f, 0.3125f, 127.271f, 2.08f, 2.08f, 18.729f }.weighed(14.59812f),
    Solid{ Solid::BOX, -2.08f, 0.3125f, 128.322f, 2.08f, 2.08f, 17.678f }.weighed(13.81229f),
    Solid{ Solid::BOX, 0.f, 0.3125f, 129.315f, 2.08f, 2.08f, 16.685f }.weighed(13.06983f),
    Solid{ Solid::BOX, 2.08f, 0.3125f, 130.251f, 2.08f, 2.08f, 15.749f }.weighed(12.36998f),
    Solid{ Solid::BOX, 4.16f, 0.3125f, 131.135f, 2.08f, 2.08f, 14.865f }.weighed(11.70901f),
    Solid{ Solid::BOX, 6.24f, 0.3125f, 131.969f, 2.08f, 2.08f, 14.031f }.weighed(11.08543f),
    Solid{ Solid::BOX, 8.32f, 0.3125f, 132.757f, 2.08f, 2.08f, 13.243f }.weighed(10.49625f),
    Solid{ Solid::BOX, 10.4f, 0.3125f, 133.5f, 2.08f, 2.08f, 12.5f }.weighed(9.94071f),
    Solid{ Solid::BOX, 12.48f, 0.3125f, 134.202f, 2.08f, 2.08f, 11.798f }.weighed(9.41582f),
    Solid{ Solid::BOX, 14.56f, 0.3125f, 134.864f, 2.08f, 2.08f, 11.136f }.weighed(8.92084f),
    Solid{ Solid::BOX, 0.f, -0.1625f, 146.3f, 31.2f, 2.7f, 2.6f }.weighed(55.88861f),
    Solid{ Solid::CYLINDER, 0.f, -1.9375f, 0.f, 16.61376f, 1.45f }.weighed(1378.58178f),
    Solid{ Solid::CYLINDER, 0.f, -1.9375f, 0.f, 1.f, 134.7f }.weighed(627.14169f),
    Solid{ Solid::BOX, 0.f, -1.9375f, 134.7f, 17.16f, 2.4f, 2.f }.weighed(63.09389f),
};
inline const Of pane_of[] = { Of::WALNUT, Of::GLASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::WALNUT };
inline const Solid pane_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 46.f, 12.f, 3.f },
    { Solid::BOX, 0.f, 0.f, 3.f, 44.f, 1.06f, 36.f },
    { Solid::BOX, -16.f, -1.25f, 3.f, 5.f, 0.48f, 4.6f },
    { Solid::BOX, -16.f, 1.25f, 3.f, 5.f, 0.48f, 4.6f },
    { Solid::BOX, 16.f, -1.25f, 3.f, 5.f, 0.48f, 4.6f },
    { Solid::BOX, 16.f, 1.25f, 3.f, 5.f, 0.48f, 4.6f },
};
inline const Of paper_of[] = { Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL };
inline const Solid paper_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 0.f, 9.f, 2.f },
    { Solid::CYLINDER, 1.6f, -14.6f, 2.f, 1.f, 104.f },
    { Solid::CYLINDER, 1.6f, 14.6f, 2.f, 1.f, 104.f },
    { Solid::BOX, 0.f, 0.f, 74.f, 2.4f, 32.f, 28.f },
    { Solid::CYLINDER, 0.f, 0.f, 102.f, 1.3f, 4.6f },
    { Solid::BOX, -1.f, 15.f, 93.4f, 8.f, 1.8f, 2.4f },
};
inline const Of pedal_harp_of[] = { Of::MAPLE, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::MAPLE, Of::SPRUCE, Of::MAPLE, Of::MAPLE, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BEECH };
inline const Solid pedal_harp_parts[] = {
    Solid{ Solid::BOX, -29.7f, 0.f, 0.f, 57.f, 46.f, 16.f }.weighed(8540.45472f),
    Solid{ Solid::BOX, 5.52f, -4.5f, 6.9f, 18.8f, 3.2f, 2.2f }.weighed(328.08960000000116f),
    Solid{ Solid::BOX, 5.52f, -10.8f, 6.9f, 18.8f, 3.2f, 2.2f }.weighed(328.08960000000116f),
    Solid{ Solid::BOX, 5.52f, -17.1f, 6.9f, 18.8f, 3.2f, 2.2f }.weighed(328.08960000000116f),
    Solid{ Solid::BOX, 5.52f, 23.4f, 6.9f, 18.8f, 3.2f, 2.2f }.weighed(328.08960000000116f),
    Solid{ Solid::BOX, 5.52f, 4.5f, 6.9f, 18.8f, 3.2f, 2.2f }.weighed(328.08960000000116f),
    Solid{ Solid::BOX, 5.52f, 10.8f, 6.9f, 18.8f, 3.2f, 2.2f }.weighed(328.08960000000116f),
    Solid{ Solid::BOX, 5.52f, 17.1f, 6.9f, 18.8f, 3.2f, 2.2f }.weighed(328.08960000000116f),
    Solid{ Solid::BOX, -47.2f, -6.5f, 16.f, 17.67f, 17.67f, 152.1f }.weighed(6160.553379318379f),
    Solid{ Solid::BOX, 7.5f, 0.f, 15.4f, 92.4f, 56.2f, 121.488f }.weighed(3707.858519999998f),
    Solid{ Solid::BOX, 10.852f, 0.f, 15.4f, 96.704f, 56.2f, 121.2f }.weighed(4157.688150000002f),
    Solid{ Solid::BOX, 2.95f, -6.5f, 138.4f, 113.3f, 13.f, 42.7f }.weighed(8515.794623673806f),
    Solid{ Solid::BOX, 2.5f, -1.8f, 75.12957f, 100.f, 2.6f, 67.58277f }.weighed(193.86768265302817f),
    Solid{ Solid::BOX, -32.77565f, -5.64784f, 19.48f, 7.7287f, 13.10432f, 155.84326f }.weighed(541.8001214163887f),
    Solid{ Solid::BOX, -25.13739f, -5.6383f, 29.66435f, 7.7287f, 13.12341f, 138.29539f }.weighed(480.04363346898026f),
    Solid{ Solid::BOX, -17.49913f, -5.62875f, 39.8487f, 7.7287f, 13.1425f, 122.33137f }.weighed(438.76717690179794f),
    Solid{ Solid::BOX, -9.86087f, -5.64459f, 50.03304f, 7.7287f, 13.11082f, 108.85619f }.weighed(407.0870555847141f),
    Solid{ Solid::BOX, -2.22261f, -5.63905f, 60.21739f, 7.7287f, 13.12191f, 99.11859f }.weighed(402.79383998189587f),
    Solid{ Solid::BOX, 5.41565f, -5.6335f, 70.40174f, 7.7287f, 13.133f, 91.41201f }.weighed(399.6128570185174f),
    Solid{ Solid::BOX, 13.05391f, -5.62795f, 80.58609f, 7.7287f, 13.14409f, 83.67123f }.weighed(397.2174575327663f),
    Solid{ Solid::BOX, 20.69217f, -5.62241f, 90.77043f, 7.7287f, 13.15518f, 74.51779f }.weighed(395.4202003286191f),
    Solid{ Solid::BOX, 28.33043f, -5.61775f, 100.95478f, 7.7287f, 13.1645f, 64.24166f }.weighed(394.11849432961753f),
    Solid{ Solid::BOX, 35.9687f, -5.61539f, 111.13913f, 7.7287f, 13.16923f, 52.01003f }.weighed(393.42586361134454f),
    Solid{ Solid::BOX, 43.60696f, -5.61302f, 121.32348f, 7.7287f, 13.17395f, 37.09861f }.weighed(393.10712495537155f),
    Solid{ Solid::BOX, 50.29043f, -5.61125f, 131.50783f, 5.81913f, 13.1775f, 20.12008f }.weighed(294.6898051752869f),
};
inline const Of pegwheel_of[] = { Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH };
inline const Solid pegwheel_parts[] = {
    { Solid::CYLINDER, 8.2f, 0.f, 0.f, 7.4f, 14.f },
    { Solid::BOX, 17.4f, 0.f, 0.f, 2.4f, 4.f, 13.f },
    { Solid::BOX, 4.4f, 0.f, 7.5f, 26.4f, 1.f, 5.5f },
};
inline const Of pendulum_of[] = { Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT };
inline const Solid pendulum_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 38.f, 12.f, 2.f },
    { Solid::BOX, 0.f, -4.6f, 1.6f, 5.f, 2.f, 41.f },
    { Solid::BOX, -14.f, 0.f, 1.6f, 10.f, 10.f, 14.f },
    { Solid::BOX, 14.f, 0.f, 1.6f, 10.f, 10.f, 14.f },
    { Solid::BOX, 0.f, -2.f, 29.8f, 2.2f, 6.f, 2.4f },
    { Solid::BOX, 0.f, 0.f, 30.f, 7.6f, 2.8f, 11.6f },
    { Solid::BOX, 0.f, 1.f, 6.f, 22.f, 3.4f, 7.f },
};
inline const Of piano_of[] = { Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::BRASS, Of::MAPLE, Of::BRASS, Of::MAPLE, Of::BRASS, Of::MAPLE, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY };
inline const Solid piano_parts[] = {
    { Solid::BOX, -127.5f, 0.f, 61.8f, 19.f, 156.f, 13.6f },
    { Solid::BOX, -126.f, -70.3f, 61.8f, 22.5f, 16.f, 19.4f },
    { Solid::BOX, -126.f, 70.3f, 61.8f, 22.5f, 16.f, 19.4f },
    { Solid::BOX, -110.f, 0.f, 61.8f, 16.f, 156.f, 29.7f },
    { Solid::BOX, -106.6f, 0.f, 91.f, 12.f, 146.f, 6.f },
    { Solid::BOX, -81.5f, -3.1f, 61.8f, 43.4f, 143.9f, 30.3f },
    { Solid::BOX, -52.f, -8.5f, 61.8f, 16.4f, 132.9f, 30.3f },
    { Solid::BOX, -37.f, -14.2f, 61.8f, 14.4f, 121.7f, 30.3f },
    { Solid::BOX, -22.f, -20.f, 61.8f, 16.4f, 110.1f, 30.3f },
    { Solid::BOX, -4.f, -24.6f, 61.8f, 20.4f, 100.9f, 30.3f },
    { Solid::BOX, 18.f, -27.9f, 61.8f, 24.4f, 94.2f, 30.3f },
    { Solid::BOX, 43.f, -30.6f, 61.8f, 26.4f, 88.9f, 30.3f },
    { Solid::BOX, 70.f, -33.3f, 61.8f, 28.4f, 83.1f, 30.3f },
    { Solid::BOX, 94.f, -33.9f, 61.8f, 20.4f, 74.3f, 30.3f },
    { Solid::BOX, 108.5f, -33.6f, 61.8f, 9.4f, 67.2f, 30.3f },
    { Solid::BOX, 116.5f, -32.8f, 61.8f, 7.4f, 58.8f, 30.3f },
    { Solid::BOX, 123.f, -32.2f, 61.8f, 6.4f, 48.2f, 30.3f },
    { Solid::BOX, 128.5f, -33.2f, 61.8f, 5.4f, 31.4f, 30.3f },
    { Solid::BOX, -21.f, -73.f, 61.8f, 191.6f, 10.6f, 38.8f },
    { Solid::BOX, 78.9f, -72.9f, 61.8f, 11.6f, 10.6f, 38.8f, 1.1f },
    { Solid::BOX, 87.5f, -72.4f, 61.8f, 9.6f, 10.6f, 38.8f, 5.7f },
    { Solid::BOX, 95.f, -71.3f, 61.8f, 9.8f, 10.6f, 38.8f, 11.3f },
    { Solid::BOX, 101.9f, -69.5f, 61.8f, 9.f, 10.6f, 38.8f, 18.9f },
    { Solid::BOX, 108.4f, -66.8f, 61.8f, 9.3f, 10.6f, 38.8f, 25.2f },
    { Solid::BOX, 114.5f, -63.1f, 61.8f, 10.4f, 10.6f, 38.8f, 37.1f },
    { Solid::BOX, 120.4f, -57.8f, 61.8f, 10.2f, 10.6f, 38.8f, 45.5f },
    { Solid::BOX, 125.3f, -51.7f, 61.8f, 11.f, 10.6f, 38.8f, 58.f },
    { Solid::BOX, 129.1f, -43.7f, 61.8f, 12.f, 10.6f, 38.8f, 69.8f },
    { Solid::BOX, 131.1f, -34.8f, 61.8f, 12.1f, 10.6f, 38.8f, 84.6f },
    { Solid::BOX, 131.3f, -26.4f, 61.8f, 9.6f, 10.6f, 38.8f, 94.3f },
    { Solid::BOX, 130.f, -19.8f, 61.8f, 9.4f, 10.6f, 38.8f, 108.f },
    { Solid::BOX, 126.3f, -13.3f, 61.8f, 12.5f, 10.6f, 38.8f, 127.2f },
    { Solid::BOX, 120.4f, -7.1f, 61.8f, 10.5f, 10.6f, 38.8f, 141.7f },
    { Solid::BOX, 113.3f, -2.7f, 61.8f, 11.6f, 10.6f, 38.8f, 154.2f },
    { Solid::BOX, 104.f, 0.9f, 61.8f, 13.1f, 10.6f, 38.8f, 162.4f },
    { Solid::BOX, 91.8f, 4.3f, 61.8f, 16.f, 10.6f, 38.8f, 166.5f },
    { Solid::BOX, 77.f, 7.6f, 61.8f, 18.f, 10.6f, 38.8f, 168.f },
    { Solid::BOX, 60.1f, 11.f, 61.8f, 19.9f, 10.6f, 38.8f, 169.1f },
    { Solid::BOX, 43.f, 14.3f, 61.8f, 17.9f, 10.6f, 38.8f, 168.7f },
    { Solid::BOX, 26.8f, 17.9f, 61.8f, 18.1f, 10.6f, 38.8f, 166.5f },
    { Solid::BOX, 11.6f, 22.f, 61.8f, 16.2f, 10.6f, 38.8f, 163.4f },
    { Solid::BOX, -2.4f, 26.9f, 61.8f, 15.7f, 10.6f, 38.8f, 157.7f },
    { Solid::BOX, -15.f, 33.1f, 61.8f, 14.3f, 10.6f, 38.8f, 149.7f },
    { Solid::BOX, -26.f, 40.3f, 61.8f, 14.f, 10.6f, 38.8f, 143.5f },
    { Solid::BOX, -36.1f, 48.2f, 61.8f, 14.5f, 10.6f, 38.8f, 141.f },
    { Solid::BOX, -46.1f, 56.1f, 61.8f, 14.3f, 10.6f, 38.8f, 142.1f },
    { Solid::BOX, -55.8f, 63.1f, 61.8f, 13.6f, 10.6f, 38.8f, 146.1f },
    { Solid::BOX, -65.1f, 68.5f, 61.8f, 12.7f, 10.6f, 38.8f, 154.6f },
    { Solid::BOX, -74.6f, 71.7f, 61.8f, 12.9f, 10.6f, 38.8f, 167.6f },
    { Solid::BOX, -97.5f, 72.9f, 61.8f, 38.6f, 10.6f, 38.8f, 179.7f },
    { Solid::CYLINDER, -114.f, -67.4f, 0.f, 6.8f, 11.f },
    { Solid::BOX, -114.f, -67.4f, 8.f, 13.6f, 13.6f, 54.f },
    { Solid::CYLINDER, -114.f, 67.4f, 0.f, 6.8f, 11.f },
    { Solid::BOX, -114.f, 67.4f, 8.f, 13.6f, 13.6f, 54.f },
    { Solid::CYLINDER, 99.f, -26.f, 0.f, 6.8f, 11.f },
    { Solid::BOX, 99.f, -26.f, 8.f, 13.6f, 13.6f, 54.f },
    { Solid::BOX, -98.f, 0.f, 3.2f, 16.f, 39.f, 59.f },
    { Solid::BOX, -70.f, 0.f, 9.f, 46.f, 30.f, 53.f },
    { Solid::BOX, -110.f, 0.f, 3.f, 14.5f, 18.f, 7.f },
};
inline const Of piccolo_of[] = { Of::GRENADILLA, Of::GRENADILLA, Of::SILVER, Of::SILVER, Of::SILVER, Of::SILVER, Of::SILVER, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid piccolo_parts[] = {
    Solid{ Solid::BOX, 5.7f, -0.7775f, 144.92f, 20.5f, 2.16f, 2.16f }.weighed(44.67305f),
    Solid{ Solid::BOX, -10.25f, -0.7775f, 144.92f, 11.4f, 2.16f, 2.16f }.weighed(37.70484f),
    Solid{ Solid::BOX, -15.7f, -0.7775f, 144.81332f, 0.5f, 2.37336f, 2.37336f }.weighed(3.47253f),
    Solid{ Solid::BOX, -10.05f, 0.2275f, 145.25f, 0.8f, 0.075f, 1.5f }.weighed(0.96479f),
    Solid{ Solid::BOX, 3.f, 0.4812f, 144.f, 13.5f, 2.04437f, 2.9f }.weighed(46.18616f),
    Solid{ Solid::BOX, 12.05f, 0.38803f, 145.79124f, 2.8f, 3.15228f, 2.1057f }.weighed(12.62168f),
    Solid{ Solid::BOX, 0.95f, -0.65295f, 143.24829f, 11.4f, 2.45925f, 2.67821f }.weighed(28.15815f),
    Solid{ Solid::CYLINDER, -7.35f, -0.7775f, 0.f, 17.39173f, 1.45f }.weighed(1482.30537f),
    Solid{ Solid::CYLINDER, -7.35f, -0.7775f, 0.f, 1.f, 143.07f }.weighed(666.11107f),
    Solid{ Solid::BOX, -7.35f, -0.7775f, 143.07f, 2.6f, 4.3f, 4.36f }.weighed(98.73526f),
};
inline const Of picks_of[] = { Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS };
inline const Solid picks_parts[] = {
    { Solid::BOX, 0.f, -4.4f, 5.4f, 4.f, 5.f, 4.f },
    { Solid::BOX, 1.f, -2.6f, 6.f, 9.f, 4.6f, 42.f },
    { Solid::CYLINDER, 0.f, 0.f, 6.f, 1.8f, 42.f },
    { Solid::BOX, 2.f, 0.f, 44.f, 6.f, 6.f, 7.f },
};
inline const Of pipe_organ_of[] = { Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid pipe_organ_parts[] = {
    Solid{ Solid::BOX, 0.f, 3.7f, 56.9f, 44.f, 26.7f, 2.1f }.weighed(1739.2914f),
    Solid{ Solid::BOX, 0.f, -13.3f, 58.95f, 38.2f, 7.5f, 18.4f }.weighed(666.42009f),
    Solid{ Solid::BOX, -20.95f, 3.f, 56.9f, 2.9f, 25.5f, 96.f }.weighed(2308.40842f),
    Solid{ Solid::BOX, 20.95f, 3.f, 56.9f, 2.9f, 25.5f, 60.2f }.weighed(1598.18296f),
    Solid{ Solid::BOX, 0.f, -8.55f, 56.9f, 40.f, 2.2f, 22.5f }.weighed(1395.9f),
    Solid{ Solid::BOX, 0.f, 3.625f, 58.95f, 44.f, 26.05f, 20.45f }.weighed(6031.37835f),
    Solid{ Solid::BOX, 0.f, -2.15f, 82.85f, 44.f, 14.f, 2.3f }.weighed(298.80921f),
    Solid{ Solid::BOX, 0.f, -2.15f, 97.75f, 44.f, 14.f, 2.3f }.weighed(298.80921f),
    Solid{ Solid::BOX, -15.51067f, 4.91867f, 68.35f, 9.20467f, 22.2925f, 84.55f }.weighed(1436.29857f),
    Solid{ Solid::BOX, -9.66066f, 4.9895f, 68.35f, 8.22133f, 22.15084f, 71.45f }.weighed(1120.99073f),
    Solid{ Solid::BOX, -3.92812f, 5.06034f, 68.35f, 7.00309f, 22.00917f, 61.052f }.weighed(844.63207f),
    Solid{ Solid::BOX, 2.27188f, 5.13117f, 68.35f, 6.71975f, 21.8675f, 52.8f }.weighed(654.73486f),
    Solid{ Solid::BOX, 7.52004f, 5.202f, 68.35f, 8.34008f, 21.72584f, 46.25f }.weighed(535.47814f),
    Solid{ Solid::BOX, 13.54921f, 5.27284f, 68.35f, 8.39842f, 21.58417f, 41.051f }.weighed(406.48116f),
    Solid{ Solid::BOX, 16.8065f, 6.23246f, 68.35f, 4.913f, 19.66492f, 36.925f }.weighed(99.75534f),
    Solid{ Solid::CYLINDER, 0.f, 3.7f, 0.f, 23.f, 1.45f }.weighed(2370.45434f),
    Solid{ Solid::CYLINDER, 0.f, 3.7f, 0.f, 1.f, 54.9f }.weighed(255.60563f),
    Solid{ Solid::BOX, 0.f, 3.7f, 54.9f, 44.f, 26.7f, 2.f }.weighed(1799.7936f),
};
inline const Of pipes_of[] = { Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS };
inline const Solid pipes_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 0.f, 13.2f, 1.8f },
    { Solid::BOX, -11.4f, 0.f, 0.f, 1.6f, 2.2f, 45.f },
    { Solid::CYLINDER, 0.f, 0.f, 1.8f, 9.4f, 146.f },
    { Solid::CYLINDER, 10.3f, 0.f, 1.7f, 1.7f, 1.8f },
};
inline const Of plate_of[] = { Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH };
inline const Solid plate_parts[] = {
    { Solid::BOX, 0.f, 0.f, 14.f, 0.1f, 150.f, 90.f },
    { Solid::BOX, 0.f, -76.f, 14.3f, 1.4f, 4.f, 1.4f },
    { Solid::BOX, 0.f, 76.f, 14.3f, 1.4f, 4.f, 1.4f },
    { Solid::BOX, 0.f, -76.f, 102.3f, 1.4f, 4.f, 1.4f },
    { Solid::BOX, 0.f, 76.f, 102.3f, 1.4f, 4.f, 1.4f },
    { Solid::BOX, -1.8f, 0.f, 25.5f, 3.5f, 138.f, 67.f },
    { Solid::BOX, -3.3f, 0.f, 28.f, 2.5f, 160.f, 2.f },
    { Solid::BOX, -3.3f, 0.f, 88.f, 2.5f, 160.f, 2.f },
    { Solid::BOX, 2.9f, 0.f, 75.4f, 3.8f, 154.f, 5.f },
    { Solid::BOX, 2.9f, 0.f, 55.6f, 3.8f, 154.f, 5.f },
    { Solid::BOX, 2.9f, 0.f, 36.7f, 3.8f, 154.f, 5.f },
    { Solid::BOX, 3.4f, 0.f, 16.4f, 1.5f, 154.f, 1.2f },
    { Solid::BOX, 0.f, -80.f, 0.f, 6.f, 6.f, 114.f },
    { Solid::BOX, 0.f, 80.f, 0.f, 6.f, 6.f, 114.f },
    { Solid::BOX, 0.f, 0.f, 108.f, 6.f, 154.f, 6.f },
    { Solid::BOX, 0.f, -80.f, 0.f, 38.f, 6.f, 4.f },
    { Solid::BOX, 0.f, 80.f, 0.f, 38.f, 6.f, 4.f },
};
inline const Of plucked_cello_of[] = { Of::MAPLE, Of::MAPLE, Of::ROSEWOOD, Of::BONE, Of::MAPLE, Of::EBONY, Of::GUT, Of::GUT, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::MAPLE, Of::CELLULOID, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid plucked_cello_parts[] = {
    Solid{ Solid::BOX, 21.0559f, -4.3f, 48.73364f, 74.49142f, 20.2f, 50.63444f }.weighed(2214.08783f),
    Solid{ Solid::BOX, -27.36241f, 5.7f, 80.9355f, 28.f, 6.4f, 5.f, 0.f, -12.f }.weighed(631.68f),
    Solid{ Solid::BOX, -12.20112f, 9.6f, 74.39242f, 59.f, 1.4f, 5.2f, 0.f, -12.f }.weighed(358.6492f),
    Solid{ Solid::BOX, -41.05648f, 10.5f, 86.80286f, 0.5f, 0.7f, 4.8f, 0.f, -12.f }.weighed(3.192f),
    Solid{ Solid::BOX, 26.43571f, 10.0148f, 70.24691f, 2.f, 8.5704f, 9.f, 0.f, -12.f }.weighed(108.75837f),
    Solid{ Solid::BOX, 46.48773f, 8.8f, 64.8105f, 18.f, 2.5f, 8.f, 0.f, -12.f }.weighed(403.2f),
    Solid{ Solid::BOX, 56.76076f, 1.575f, 67.96156f, 3.07f, 14.77f, 1.52f, 0.f, -12.f }.weighed(1.56587f),
    Solid{ Solid::BOX, 56.51127f, 1.575f, 66.78778f, 3.07f, 14.77f, 1.52f, 0.f, -12.f }.weighed(1.56587f),
    Solid{ Solid::BOX, 3.24643f, 12.175f, 72.21289f, 89.7f, 4.45f, 1.754f, 0.f, -12.f }.weighed(7.94321f),
    Solid{ Solid::BOX, 3.03411f, 12.175f, 71.518f, 89.7f, 4.45f, 1.1324f, 0.f, -12.f }.weighed(5.51531f),
    Solid{ Solid::BOX, 2.82179f, 12.175f, 70.82313f, 89.7f, 4.45f, 0.5108f, 0.f, -12.f }.weighed(3.52954f),
    Solid{ Solid::BOX, 2.60947f, 12.175f, 69.82424f, 89.7f, 4.45f, 0.5108f, 0.f, -12.f }.weighed(1.98536f),
    Solid{ Solid::BOX, 2.39715f, 12.175f, 68.52135f, 89.7f, 4.45f, 1.1324f, 0.f, -12.f }.weighed(0.88245f),
    Solid{ Solid::BOX, 2.18483f, 12.175f, 67.21846f, 89.7f, 4.45f, 1.754f, 0.f, -12.f }.weighed(0.49645f),
    Solid{ Solid::BOX, -49.61361f, 10.5f, 85.7415f, 17.61325f, 6.4f, 12.66014f }.weighed(234.52529f),
    Solid{ Solid::BOX, 16.26069f, 11.89f, 79.85024f, 1.8f, 2.7f, 0.1f, 0.f, -12.f }.weighed(0.67068f),
    Solid{ Solid::CYLINDER, 8.81312f, 1.236f, 0.f, 14.f, 1.45f }.weighed(1064.8587f),
    Solid{ Solid::CYLINDER, 8.81312f, 1.236f, 0.f, 1.f, 22.32415f }.weighed(103.93766f),
    Solid{ Solid::BOX, 23.23236f, -1.582f, 21.32415f, 30.83848f, 7.636f, 2.f }.weighed(136.80745f),
    Solid{ Solid::CYLINDER, 37.6516f, -4.4f, 22.32415f, 1.f, 24.18449f }.weighed(112.59914f),
    Solid{ Solid::BOX, 37.6516f, -4.4f, 46.50864f, 2.6f, 22.64f, 4.36f }.weighed(508.24546f),
};
inline const Of prism_of[] = { Of::WALNUT, Of::GLASS, Of::WALNUT };
inline const Solid prism_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 40.f, 16.f, 3.f },
    { Solid::BOX, 0.f, 0.f, 3.f, 36.f, 14.f, 33.f },
};
inline const Of projector_of[] = { Of::BEECH, Of::BEECH };
inline const Solid projector_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 34.f, 46.f, 105.f },
};
inline const Of quills_of[] = { Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT };
inline const Solid quills_parts[] = {
    { Solid::CYLINDER, -14.f, 0.f, 0.f, 13.2f, 8.6f },
    { Solid::BOX, 8.f, 0.f, 0.f, 44.f, 9.f, 9.f },
    { Solid::BOX, 28.6f, 0.f, 0.f, 2.6f, 10.f, 25.f },
    { Solid::BOX, -3.f, 0.f, 8.f, 62.f, 3.f, 14.f },
    { Solid::BOX, -8.f, 0.f, 8.f, 21.f, 10.8f, 14.f },
    { Solid::CYLINDER, 28.6f, 0.f, 25.f, 2.6f, 3.4f },
    { Solid::CYLINDER, -31.5f, 0.f, 0.f, 4.4f, 20.f },
};
inline const Of rack_of[] = { Of::BEECH, Of::BEECH };
inline const Solid rack_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 48.f, 56.f, 90.f },
};
inline const Of recorder_of[] = { Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::RUBBER, Of::RUBBER, Of::RUBBER, Of::RUBBER, Of::RUBBER, Of::RUBBER, Of::RUBBER, Of::RUBBER, Of::RUBBER, Of::RUBBER, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::BEECH };
inline const Solid recorder_parts[] = {
    Solid{ Solid::BOX, 6.74126f, -0.0116f, 117.97906f, 3.33412f, 3.33412f, 6.1f, 0.f, 32.f }.weighed(17.80722f),
    Solid{ Solid::BOX, 1.12412f, -0.0116f, 123.31883f, 2.70505f, 2.70505f, 15.1f, 0.f, 32.f }.weighed(32.12652f),
    Solid{ Solid::BOX, -5.02295f, -0.0116f, 136.01609f, 3.11366f, 3.11366f, 8.1f, 0.f, 32.f }.weighed(23.09433f),
    Solid{ Solid::BOX, -7.3281f, -0.0116f, 141.17157f, 2.7f, 3.f, 4.9f, 0.f, 32.f }.weighed(3.19388f),
    Solid{ Solid::BOX, -1.77719f, 1.6323f, 134.23867f, 0.7f, 1.7f, 1.55f, 0.f, 32.f }.weighed(0.91688f),
    Solid{ Solid::BOX, -0.56235f, 1.6226f, 132.26749f, 0.73f, 1.73f, 1.595f, 0.f, 32.f }.weighed(0.93663f),
    Solid{ Solid::BOX, 0.60612f, 1.61332f, 130.41556f, 0.71f, 1.71f, 1.565f, 0.f, 32.f }.weighed(0.92338f),
    Solid{ Solid::BOX, 1.99054f, 1.60234f, 128.24509f, 0.66f, 1.66f, 1.49f, 0.f, 32.f }.weighed(0.89166f),
    Solid{ Solid::BOX, 2.99076f, 1.59432f, 126.59935f, 0.71f, 1.71f, 1.565f, 0.f, 32.f }.weighed(0.92338f),
    Solid{ Solid::BOX, 3.84889f, 1.53761f, 124.5682f, 0.80192f, 1.5303f, 1.34f, 0.f, 32.f }.weighed(0.83423f),
    Solid{ Solid::BOX, 4.52654f, 1.53761f, 125.0947f, 0.63192f, 1.3603f, 1.085f, 0.f, 32.f }.weighed(0.75498f),
    Solid{ Solid::BOX, 6.18131f, 1.49486f, 122.47035f, 0.86902f, 1.51106f, 1.34f, 0.f, 32.f }.weighed(0.83423f),
    Solid{ Solid::BOX, 6.75369f, 1.08874f, 122.81628f, 1.11934f, 1.09466f, 1.1f, 0.f, 32.f }.weighed(0.759f),
    Solid{ Solid::BOX, -2.03685f, -1.65759f, 134.69025f, 0.66f, 1.66f, 1.49f, 0.f, 32.f }.weighed(0.89166f),
    Solid{ Solid::CYLINDER, 0.38753f, -6.51159f, 0.f, 15.63127f, 1.45f }.weighed(1254.37247f),
    Solid{ Solid::CYLINDER, 0.38753f, -6.51159f, 0.f, 1.f, 131.6171f }.weighed(612.7882f),
    Solid{ Solid::BOX, 0.38753f, -3.84332f, 131.0671f, 1.1f, 5.33655f, 1.1f }.weighed(25.60067f),
};
inline const Of reed_piano_of[] = { Of::BIRCH_PLY, Of::IRON, Of::IRON, Of::IRON, Of::IRON, Of::IRON, Of::BIRCH_PLY, Of::BIRCH_PLY, Of::BIRCH_PLY, Of::ALUMINIUM, Of::BLACK_LACQUER, Of::BLACK_LACQUER, Of::EBONY, Of::EBONY, Of::ALUMINIUM, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::BEECH };
inline const Solid reed_piano_parts[] = {
    Solid{ Solid::BOX, 0.f, 0.f, 65.7f, 101.6f, 47.15f, 1.2f }.weighed(3908.9990399999997f),
    Solid{ Solid::BOX, -45.2f, -19.6f, 0.f, 4.f, 4.f, 65.7f }.weighed(487.1347285471029f),
    Solid{ Solid::BOX, -45.2f, 19.6f, 0.f, 4.f, 4.f, 65.7f }.weighed(487.1347285471029f),
    Solid{ Solid::BOX, 45.2f, -19.6f, 0.f, 4.f, 4.f, 65.7f }.weighed(487.1347285471029f),
    Solid{ Solid::BOX, 45.2f, 19.6f, 0.f, 4.f, 4.f, 65.7f }.weighed(487.1347285471029f),
    Solid{ Solid::BOX, 0.f, 13.f, 0.f, 8.4f, 23.f, 65.7f }.weighed(2388.2147844420333f),
    Solid{ Solid::BOX, -47.4f, 0.05f, 65.85f, 6.8f, 47.1f, 11.5f }.weighed(1472.7811710802052f),
    Solid{ Solid::BOX, 47.4f, 0.05f, 65.85f, 6.8f, 47.1f, 11.5f }.weighed(1472.7811710802052f),
    Solid{ Solid::BOX, 0.f, -0.125f, 65.9f, 101.6f, 46.9f, 14.f }.weighed(3402.025975378694f),
    Solid{ Solid::BOX, 0.f, -9.275f, 66.9f, 92.f, 24.85f, 7.8f }.weighed(4711.2948f),
    Solid{ Solid::BOX, 0.f, -5.4f, 74.7f, 101.6f, 25.f, 6.5f }.weighed(2692.3867573432763f),
    Solid{ Solid::BOX, 0.f, -9.4f, 80.8f, 101.6f, 28.4f, 3.f }.weighed(962.2649597746677f),
    Solid{ Solid::BOX, -26.25f, -9.4f, 83.02872f, 25.1f, 14.8f, 1.12128f }.weighed(46.24413474383982f),
    Solid{ Solid::BOX, 26.25f, -9.4f, 83.02872f, 25.1f, 14.8f, 1.12128f }.weighed(46.24413474383982f),
    Solid{ Solid::BOX, 0.f, -10.125f, 66.9f, 92.f, 14.35f, 12.65f }.weighed(1824.139439999999f),
    Solid{ Solid::BOX, -39.44792f, 2.35494f, 69.9f, 10.35416f, 37.10989f, 9.3f }.weighed(415.8424637590615f),
    Solid{ Solid::BOX, -29.95f, 3.10259f, 69.9f, 10.55f, 35.61459f, 9.3f }.weighed(413.3868071977886f),
    Solid{ Solid::BOX, -19.975f, 3.72463f, 69.9f, 11.7f, 34.37052f, 9.3f }.weighed(443.47510337927815f),
    Solid{ Solid::BOX, -9.90208f, 4.24215f, 69.9f, 10.35417f, 33.33547f, 9.3f }.weighed(409.64390757907313f),
    Solid{ Solid::BOX, -0.40417f, 4.67273f, 69.9f, 10.15833f, 32.47432f, 9.3f }.weighed(406.5475504990245f),
    Solid{ Solid::BOX, 9.0885f, 5.03096f, 69.9f, 9.973f, 31.75785f, 9.3f }.weighed(405.05285155086676f),
    Solid{ Solid::BOX, 18.4885f, 5.32901f, 69.9f, 9.973f, 31.16175f, 9.3f }.weighed(403.1028160413807f),
    Solid{ Solid::BOX, 27.901f, 5.57698f, 69.9f, 9.998f, 30.66581f, 9.3f }.weighed(402.76958087565436f),
    Solid{ Solid::BOX, 37.69792f, 5.78329f, 69.9f, 9.59583f, 30.25319f, 9.3f }.weighed(401.34495875031644f),
    Solid{ Solid::BOX, 43.475f, 5.95494f, 69.9f, 2.3f, 29.90989f, 9.3f }.weighed(70.51363408934048f),
};
inline const Of robot_of[] = { Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH };
inline const Solid robot_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 37.f, 60.f, 50.f },
    { Solid::BOX, -7.f, -24.f, 50.f, 9.f, 9.f, 52.f },
    { Solid::BOX, -7.f, 24.f, 50.f, 9.f, 9.f, 52.f },
    { Solid::BOX, 0.f, 0.f, 100.f, 13.f, 104.f, 10.f },
    { Solid::BOX, 23.f, -20.f, 74.f, 30.f, 19.f, 24.f },
    { Solid::BOX, 23.f, 20.f, 74.f, 30.f, 19.f, 24.f },
};
inline const Of room_kick_of[] = { Of::ALUMINIUM, Of::ALUMINIUM, Of::SPRING_STEEL, Of::IRON, Of::IRON, Of::MAPLE_PLY, Of::CALFSKIN, Of::CALFSKIN, Of::BEECH };
inline const Solid room_kick_parts[] = {
    Solid{ Solid::BOX, -33.8f, 0.f, 0.f, 29.f, 9.f, 1.1f }.weighed(775.17f),
    Solid{ Solid::BOX, -33.8f, 0.f, 0.f, 29.f, 9.4f, 12.66f }.weighed(1000.9603764026739f),
    Solid{ Solid::BOX, -28.14688f, 0.f, 7.936f, 17.44175f, 6.248f, 25.248f }.weighed(70.41471525976567f),
    Solid{ Solid::BOX, 10.5f, -29.05426f, 0.f, 7.2f, 8.49148f, 22.66f }.weighed(546.2135147111699f),
    Solid{ Solid::BOX, 10.5f, 29.05426f, 0.f, 7.2f, 8.49148f, 22.66f }.weighed(546.2135147111699f),
    Solid{ Solid::BOX, 0.f, 0.f, 0.1f, 41.4f, 59.92f, 59.92f }.weighed(8967.253622628297f),
    Solid{ Solid::BOX, 20.325f, 0.f, 2.16f, 0.05f, 55.8f, 55.8f }.weighed(146.72682824884942f),
    Solid{ Solid::BOX, -20.425f, 0.f, 2.16f, 0.05f, 55.8f, 55.8f }.weighed(146.72682824884942f),
};
inline const Of room_snare_of[] = { Of::MAPLE_PLY, Of::CALFSKIN, Of::MAPLE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::BEECH };
inline const Solid room_snare_parts[] = {
    Solid{ Solid::BOX, 0.f, -7.02f, 53.5f, 37.32f, 37.32f, 16.5f }.weighed(2282.89509f),
    Solid{ Solid::BOX, 0.f, -7.02f, 70.f, 35.6f, 35.6f, 0.05f }.weighed(59.72293f),
    Solid{ Solid::BOX, 0.f, 8.98f, 75.05f, 1.4f, 33.4f, 1.4f }.weighed(29.86644f),
    Solid{ Solid::CYLINDER, 0.f, 12.04f, 0.f, 1.95f, 54.5f }.weighed(212.37983f),
    Solid{ Solid::CYLINDER, -16.50644f, -16.55f, 0.f, 1.95f, 54.5f }.weighed(212.37983f),
    Solid{ Solid::CYLINDER, 16.50644f, -16.55f, 0.f, 1.95f, 54.5f }.weighed(212.37983f),
};
inline const Of sarangi_of[] = { Of::CEDAR, Of::CALFSKIN, Of::CEDAR, Of::CEDAR, Of::ROSEWOOD, Of::ROSEWOOD, Of::ROSEWOOD, Of::BONE, Of::ROSEWOOD, Of::ROSEWOOD, Of::ROSEWOOD, Of::ROSEWOOD, Of::ROSEWOOD, Of::ROSEWOOD, Of::GUT, Of::GUT, Of::GUT, Of::ROSEWOOD, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid sarangi_parts[] = {
    Solid{ Solid::BOX, 0.f, -4.4605f, 54.f, 19.5f, 12.7f, 27.6f }.weighed(471.77477f),
    Solid{ Solid::BOX, 0.f, 1.8895f, 54.6f, 18.3f, 0.2f, 26.4f }.weighed(29.2046f),
    Solid{ Solid::BOX, 0.f, -1.9105f, 80.5f, 12.32f, 9.3f, 25.8f }.weighed(808.38573f),
    Solid{ Solid::BOX, 0.f, -1.9105f, 105.2f, 11.5f, 9.8f, 13.4f }.weighed(430.5248f),
    Solid{ Solid::BOX, 0.f, -0.2105f, 105.7f, 23.2f, 6.f, 11.3f }.weighed(25.2866f),
    Solid{ Solid::BOX, 0.f, -0.2105f, 105.7f, 23.2f, 6.f, 7.6f }.weighed(25.2435f),
    Solid{ Solid::BOX, 0.f, -0.2105f, 105.7f, 23.2f, 6.f, 3.9f }.weighed(25.21839f),
    Solid{ Solid::BOX, 0.f, 3.8395f, 67.6f, 13.9f, 3.9f, 2.4f }.weighed(26.64043f),
    Solid{ Solid::BOX, 0.f, 2.2895f, 54.6f, 8.5f, 1.7f, 2.4f }.weighed(28.9578f),
    Solid{ Solid::BOX, 0.f, 0.6395f, 55.f, 15.8f, 6.7f, 50.1f }.weighed(24.90843f),
    Solid{ Solid::BOX, 0.f, 0.6395f, 55.f, 15.8f, 6.7f, 44.9f }.weighed(24.68029f),
    Solid{ Solid::BOX, 0.f, 0.6395f, 55.f, 15.8f, 6.7f, 39.7f }.weighed(24.49535f),
    Solid{ Solid::BOX, 0.f, 0.6395f, 55.f, 15.8f, 6.7f, 34.5f }.weighed(24.34819f),
    Solid{ Solid::BOX, 2.35f, 0.6395f, 55.f, 11.1f, 6.7f, 29.3f }.weighed(6.07183f),
    Solid{ Solid::BOX, 2.5f, 4.0395f, 55.7f, 0.6f, 2.9f, 50.2f }.weighed(1.03682f),
    Solid{ Solid::BOX, 0.f, 4.2395f, 55.7f, 0.2f, 3.3f, 50.2f }.weighed(0.56523f),
    Solid{ Solid::BOX, -2.5f, 4.0395f, 55.7f, 0.6f, 2.9f, 50.2f }.weighed(0.31729f),
    Solid{ Solid::BOX, 0.f, 7.9105f, 71.33f, 65.4f, 5.8f, 1.6f }.weighed(89.6835f),
    Solid{ Solid::CYLINDER, 0.f, -4.4605f, 0.f, 14.f, 1.45f }.weighed(1064.8587f),
    Solid{ Solid::CYLINDER, 0.f, -4.4605f, 0.f, 1.f, 52.f }.weighed(242.1037f),
    Solid{ Solid::BOX, 0.f, -4.4605f, 52.f, 14.f, 12.f, 2.f }.weighed(257.376f),
};
inline const Of saron_of[] = { Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::BRONZE, Of::BRONZE, Of::BRONZE, Of::BRONZE, Of::BRONZE, Of::BRONZE, Of::BRONZE, Of::BEECH, Of::BEECH };
inline const Solid saron_parts[] = {
    Solid{ Solid::BOX, 0.f, 0.f, 0.f, 64.f, 22.f, 2.8f }.weighed(2153.0359999999996f),
    Solid{ Solid::BOX, -31.f, 0.f, 0.9f, 7.f, 20.f, 24.9f }.weighed(992.9001600000006f),
    Solid{ Solid::BOX, 31.f, 0.f, 0.9f, 7.f, 20.f, 24.9f }.weighed(992.9001600000001f),
    Solid{ Solid::BOX, 0.f, 0.f, 1.7f, 54.f, 20.f, 18.8f }.weighed(2559.2068799999997f),
    Solid{ Solid::BOX, -23.f, 0.f, 19.8f, 5.8f, 26.4f, 3.f }.weighed(993.9626977279995f),
    Solid{ Solid::BOX, -15.33333f, 0.f, 19.8f, 5.66667f, 25.23333f, 3.f }.weighed(944.9296794927404f),
    Solid{ Solid::BOX, -7.66667f, 0.f, 19.8f, 5.53333f, 24.06667f, 3.f }.weighed(895.4683213748158f),
    Solid{ Solid::BOX, 0.f, 0.f, 19.8f, 5.4f, 22.9f, 3.f }.weighed(845.7035558400003f),
    Solid{ Solid::BOX, 7.66667f, 0.f, 19.8f, 5.26667f, 21.73333f, 3.f }.weighed(795.7603153540731f),
    Solid{ Solid::BOX, 15.33333f, 0.f, 19.8f, 5.13333f, 20.56667f, 3.f }.weighed(745.7635323828144f),
    Solid{ Solid::BOX, 23.f, 0.f, 19.8f, 5.f, 19.4f, 3.f }.weighed(695.838139391999f),
    Solid{ Solid::BOX, 0.f, 25.f, 28.8f, 9.6f, 26.f, 4.f }.weighed(112.19569843765203f),
};
inline const Of saxophone_of[] = { Of::BEECH, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS };
inline const Solid saxophone_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 50.f, 28.f, 1.8f },
    { Solid::CYLINDER, 5.2f, -5.f, 1.8f, 1.4f, 33.f },
    { Solid::CYLINDER, -8.4f, 5.6f, 1.8f, 1.4f, 88.f },
    { Solid::CYLINDER, -23.5f, -6.f, 1.8f, 1.f, 108.f },
    { Solid::CYLINDER, 22.f, -7.f, 1.8f, 1.f, 82.f },
    { Solid::BOX, 5.2f, 0.f, 34.f, 15.f, 8.4f, 8.f },
    { Solid::BOX, 2.6f, -4.f, 32.f, 7.f, 6.f, 50.f },
    { Solid::CYLINDER, 0.f, 0.f, 42.f, 3.6f, 50.f },
    { Solid::CYLINDER, 10.6f, 0.f, 39.f, 4.8f, 18.f },
    { Solid::CYLINDER, 13.4f, 0.f, 55.f, 6.4f, 13.f },
    { Solid::BOX, -8.6f, 0.f, 90.f, 21.f, 3.8f, 10.f },
    { Solid::BOX, -4.2f, 3.f, 41.f, 2.8f, 2.4f, 47.f },
    { Solid::BOX, 18.f, -2.6f, 76.f, 8.f, 6.4f, 6.f },
    { Solid::BOX, 22.f, -7.f, 81.5f, 4.6f, 4.6f, 2.4f },
    { Solid::BOX, -23.4f, 0.f, 90.f, 6.4f, 6.4f, 21.f },
};
inline const Of scope_of[] = { Of::BEECH, Of::BEECH };
inline const Solid scope_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 62.f, 42.f, 42.f },
};
inline const Of screen_of[] = { Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH };
inline const Solid screen_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 0.f, 9.f, 1.6f },
    { Solid::CYLINDER, 0.f, 0.f, 1.6f, 1.6f, 18.f },
    { Solid::BOX, 0.f, 0.5f, 19.6f, 48.f, 19.5f, 29.f },
};
inline const Of shakuhachi_of[] = { Of::CANE, Of::CANE, Of::EBONY, Of::RUBBER, Of::RUBBER, Of::RUBBER, Of::RUBBER, Of::RUBBER, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::BEECH };
inline const Solid shakuhachi_parts[] = {
    Solid{ Solid::BOX, 7.16552f, -0.04963f, 97.75697f, 5.4f, 5.4f, 27.048f, 0.f, 32.f }.weighed(185.65658f),
    Solid{ Solid::BOX, -7.46026f, -0.04963f, 121.06192f, 4.01504f, 4.01504f, 28.152f, 0.f, 32.f }.weighed(154.38644f),
    Solid{ Solid::BOX, -14.70743f, 1.77058f, 144.75664f, 1.62f, 0.42f, 1.12f, 0.f, 32.f }.weighed(0.14507f),
    Solid{ Solid::BOX, -1.85159f, 2.31093f, 123.82996f, 1.16f, 2.26f, 2.24f, 0.f, 32.f }.weighed(1.33195f),
    Solid{ Solid::BOX, 1.11596f, 2.30746f, 119.08089f, 1.16f, 2.26f, 2.24f, 0.f, 32.f }.weighed(1.33195f),
    Solid{ Solid::BOX, 4.34184f, 2.32158f, 113.87335f, 1.21f, 2.31f, 2.315f, 0.f, 32.f }.weighed(1.38368f),
    Solid{ Solid::BOX, 7.19678f, 2.37029f, 109.25944f, 1.26f, 2.36f, 2.39f, 0.f, 32.f }.weighed(1.4374f),
    Solid{ Solid::BOX, -4.81914f, -2.42029f, 128.57903f, 1.16f, 2.26f, 2.24f, 0.f, 32.f }.weighed(1.33195f),
    Solid{ Solid::CYLINDER, -0.00111f, -6.54963f, 0.f, 15.55116f, 1.45f }.weighed(1244.57843f),
    Solid{ Solid::CYLINDER, -0.00111f, -6.54963f, 0.f, 1.f, 122.12575f }.weighed(568.59799f),
    Solid{ Solid::BOX, -0.00111f, -4.22089f, 121.57575f, 1.1f, 4.65748f, 1.1f }.weighed(22.0796f),
};
inline const Of shamisen_of[] = { Of::WALNUT, Of::CALFSKIN, Of::CALFSKIN, Of::MAPLE, Of::ROSEWOOD, Of::BONE, Of::EBONY, Of::EBONY, Of::EBONY, Of::GUT, Of::GUT, Of::GUT, Of::ALUMINIUM, Of::MAPLE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid shamisen_parts[] = {
    Solid{ Solid::BOX, 39.025f, -11.825f, 66.f, 20.f, 8.91f, 18.5f }.weighed(648.62483f),
    Solid{ Solid::BOX, 39.025f, -7.3475f, 66.f, 20.f, 0.045f, 18.5f }.weighed(19.98f),
    Solid{ Solid::BOX, 39.025f, -16.3025f, 66.f, 20.f, 0.045f, 18.5f }.weighed(19.98f),
    Solid{ Solid::BOX, 44.425f, -6.725f, 72.5f, 0.6f, 1.2f, 5.5f }.weighed(2.7918f),
    Solid{ Solid::BOX, -2.775f, -8.925f, 73.8f, 63.6f, 2.8f, 2.9f }.weighed(431.22072f),
    Solid{ Solid::BOX, -34.575f, -7.175f, 73.85f, 0.4f, 0.7f, 2.8f }.weighed(1.4896f),
    Solid{ Solid::BOX, 49.325f, -7.525f, 73.65f, 0.6f, 1.f, 3.2f }.weighed(2.1504f),
    Solid{ Solid::BOX, -41.975f, -10.125f, 72.95f, 15.3f, 5.2f, 4.6f }.weighed(112.06216f),
    Solid{ Solid::BOX, -41.975f, -10.125f, 66.15f, 9.6f, 3.4f, 18.2f }.weighed(71.72633f),
    Solid{ Solid::BOX, 7.375f, -6.575f, 76.186f, 84.1f, 1.1f, 1.199f }.weighed(0.96084f),
    Solid{ Solid::BOX, 7.375f, -6.575f, 75.15f, 84.1f, 1.1f, 0.2f }.weighed(0.47679f),
    Solid{ Solid::BOX, 7.375f, -6.575f, 73.115f, 84.1f, 1.1f, 1.199f }.weighed(0.23566f),
    Solid{ Solid::BOX, 36.92f, 1.275f, 73.925f, 2.65f, 20.8f, 11.375f }.weighed(62.9648f),
    Solid{ Solid::BOX, 36.92f, 5.1f, 69.75f, 2.25f, 22.45f, 11.f }.weighed(57.70746f),
    Solid{ Solid::CYLINDER, 15.78293f, -9.44872f, 0.f, 14.f, 1.45f }.weighed(1064.8587f),
    Solid{ Solid::CYLINDER, 15.78293f, -9.44872f, 0.f, 1.f, 24.f }.weighed(111.74017f),
    Solid{ Solid::BOX, 23.05396f, -10.63686f, 23.f, 16.54207f, 4.37628f, 2.f }.weighed(68.60354f),
    Solid{ Solid::CYLINDER, 30.325f, -11.825f, 24.f, 1.f, 40.f }.weighed(186.23361f),
    Solid{ Solid::BOX, 30.325f, -11.825f, 64.f, 2.6f, 11.44f, 4.36f }.weighed(258.1629f),
};
inline const Of shehnai_of[] = { Of::GRENADILLA, Of::BRASS, Of::CANE, Of::RUBBER, Of::RUBBER, Of::RUBBER, Of::RUBBER, Of::RUBBER, Of::RUBBER, Of::RUBBER, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::BEECH };
inline const Solid shehnai_parts[] = {
    Solid{ Solid::BOX, -1.80892f, 0.f, 115.94068f, 3.66572f, 3.66572f, 28.f, 0.f, 32.f }.weighed(220.74156f),
    Solid{ Solid::BOX, 7.63771f, 0.f, 108.38843f, 7.62f, 7.62f, 7.68692f, 0.f, 32.f }.weighed(63.17176f),
    Solid{ Solid::BOX, -10.89703f, 0.f, 140.44533f, 0.8f, 0.8f, 6.3f, 0.f, 32.f }.weighed(14.01055f),
    Solid{ Solid::BOX, -5.73827f, 1.65f, 134.26623f, 0.66f, 1.46f, 1.49f, 0.f, 32.f }.weighed(0.82552f),
    Solid{ Solid::BOX, -4.24125f, 1.71071f, 131.84046f, 0.69333f, 1.49333f, 1.54f, 0.f, 32.f }.weighed(0.84644f),
    Solid{ Solid::BOX, -2.74422f, 1.77143f, 129.41469f, 0.72667f, 1.52667f, 1.59f, 0.f, 32.f }.weighed(0.86825f),
    Solid{ Solid::BOX, -1.2472f, 1.83214f, 126.98892f, 0.76f, 1.56f, 1.64f, 0.f, 32.f }.weighed(0.89095f),
    Solid{ Solid::BOX, 0.24982f, 1.89286f, 124.56316f, 0.79333f, 1.59333f, 1.69f, 0.f, 32.f }.weighed(0.91454f),
    Solid{ Solid::BOX, 1.74684f, 1.95357f, 122.13738f, 0.82667f, 1.62667f, 1.74f, 0.f, 32.f }.weighed(0.93902f),
    Solid{ Solid::BOX, 3.24386f, 2.01429f, 119.71162f, 0.86f, 1.66f, 1.79f, 0.f, 32.f }.weighed(0.96439f),
    Solid{ Solid::CYLINDER, -1.06703f, -6.5f, 0.f, 15.61128f, 1.45f }.weighed(1251.92355f),
    Solid{ Solid::CYLINDER, -1.06703f, -6.5f, 0.f, 1.f, 127.59736f }.weighed(594.07293f),
    Solid{ Solid::BOX, -1.06703f, -3.9825f, 127.04736f, 1.1f, 5.035f, 1.1f }.weighed(24.03709f),
};
inline const Of singer_of[] = { Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH };
inline const Solid singer_parts[] = {
    { Solid::BOX, 4.f, 0.f, 0.f, 31.f, 36.f, 15.f },
    { Solid::BOX, 0.f, 0.f, 14.f, 34.f, 53.f, 49.f },
    { Solid::BOX, 0.f, 0.f, 63.f, 31.f, 46.f, 35.f },
    { Solid::BOX, 1.f, 0.f, 94.f, 35.f, 45.f, 41.f },
    { Solid::BOX, 4.f, -23.f, 94.f, 28.f, 22.f, 48.f },
    { Solid::BOX, 4.f, 23.f, 94.f, 28.f, 22.f, 48.f },
    { Solid::BOX, 27.f, -24.f, 100.f, 28.f, 30.f, 43.f },
    { Solid::BOX, 25.f, 11.f, 101.f, 28.f, 38.f, 27.f },
    { Solid::BOX, 0.f, 0.f, 134.f, 36.f, 28.f, 44.f },
};
inline const Of singwheel_of[] = { Of::WALNUT, Of::WALNUT, Of::WALNUT };
inline const Solid singwheel_parts[] = {
    { Solid::BOX, 4.2f, 0.f, 0.f, 8.4f, 17.f, 15.f },
    { Solid::CYLINDER, 0.f, 0.f, 0.f, 1.8f, 15.f },
};
inline const Of sitar_of[] = { Of::CEDAR, Of::CEDAR, Of::CEDAR, Of::BRASS, Of::ROSEWOOD, Of::BONE, Of::BONE, Of::BRONZE, Of::BRONZE, Of::BRONZE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid sitar_parts[] = {
    Solid{ Solid::BOX, 38.5f, 0.f, 50.f, 42.f, 35.f, 18.1f }.weighed(1069.90434f),
    Solid{ Solid::BOX, -30.f, 0.f, 50.2f, 12.8f, 12.8f, 12.8f }.weighed(96.76709f),
    Solid{ Solid::BOX, -17.25f, 0.f, 63.7f, 86.5f, 9.1f, 4.6f }.weighed(653.94f),
    Solid{ Solid::BOX, -6.8896f, 0.f, 68.1f, 55.94268f, 8.71617f, 2.f }.weighed(249.6838f),
    Solid{ Solid::BOX, -23.25f, 0.f, 64.7f, 70.7f, 29.f, 6.8f }.weighed(87.44478f),
    Solid{ Solid::BOX, 47.f, 0.f, 67.5f, 5.8f, 7.6f, 5.f }.weighed(146.63472f),
    Solid{ Solid::BOX, 59.8f, 0.f, 68.2f, 1.4f, 6.f, 1.2f }.weighed(19.152f),
    Solid{ Solid::BOX, 10.15f, 2.448f, 69.264f, 99.5f, 0.848f, 3.172f }.weighed(3.57177f),
    Solid{ Solid::BOX, 10.15f, 1.224f, 69.271f, 99.5f, 0.546f, 3.158f }.weighed(2.31754f),
    Solid{ Solid::BOX, 10.15f, 0.f, 69.277f, 99.5f, 0.246f, 3.146f }.weighed(1.45771f),
    Solid{ Solid::BOX, 10.15f, -1.224f, 69.2835f, 99.5f, 0.521f, 3.133f }.weighed(0.66498f),
    Solid{ Solid::BOX, 10.15f, -2.448f, 69.286f, 99.5f, 0.804f, 3.128f }.weighed(0.47879f),
    Solid{ Solid::BOX, 14.65f, 1.f, 68.2f, 90.7f, 6.f, 1.3f }.weighed(2.71705f),
    Solid{ Solid::BOX, 36.18f, -2.4f, 71.1f, 2.8f, 9.48f, 5.6f }.weighed(6.38302f),
    Solid{ Solid::CYLINDER, 13.51857f, -0.00128f, 0.f, 14.f, 1.45f }.weighed(1064.8587f),
    Solid{ Solid::CYLINDER, 13.51857f, -0.00128f, 0.f, 1.f, 23.04f }.weighed(107.27056f),
    Solid{ Solid::BOX, 27.75928f, -0.00064f, 22.04f, 30.48143f, 2.00128f, 2.f }.weighed(132.60499f),
    Solid{ Solid::CYLINDER, 42.f, 0.f, 23.04f, 1.f, 24.96f }.weighed(116.20977f),
    Solid{ Solid::BOX, 42.f, 0.f, 48.f, 8.f, 9.f, 2.f }.weighed(110.304f),
};
inline const Of slide_of[] = { Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL };
inline const Solid slide_parts[] = {
    { Solid::BOX, 0.f, -4.4f, 5.4f, 4.f, 5.f, 4.f },
    { Solid::BOX, 1.f, -2.6f, 6.f, 9.f, 4.6f, 104.f },
    { Solid::CYLINDER, 0.f, 0.f, 6.f, 1.8f, 176.f },
    { Solid::BOX, 0.f, 0.f, 116.f, 5.f, 5.f, 3.f },
    { Solid::BOX, 2.f, 0.f, 177.f, 5.f, 5.f, 7.f },
};
inline const Of snare_of[] = { Of::SPRING_STEEL, Of::MAPLE_PLY, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL };
inline const Solid snare_parts[] = {
    { Solid::CYLINDER, 0.f, -1.f, 0.f, 21.3f, 60.f },
    { Solid::CYLINDER, 0.f, 0.f, 57.4f, 19.6f, 17.8f },
    { Solid::BOX, -14.f, 14.f, 59.f, 4.4f, 4.4f, 9.f },
    { Solid::CYLINDER, -34.f, 21.f, 0.f, 7.f, 2.6f },
    { Solid::CYLINDER, -34.f, 21.f, 0.f, 1.5f, 86.f },
    { Solid::CYLINDER, 34.f, 21.f, 0.f, 7.f, 2.6f },
    { Solid::CYLINDER, 34.f, 21.f, 0.f, 1.5f, 86.f },
};
inline const Of soprano_sax_of[] = { Of::BRASS, Of::BRASS, Of::BRASS, Of::RUBBER, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::BEECH };
inline const Solid soprano_sax_parts[] = {
    Solid{ Solid::BOX, 0.f, 0.f, 84.8f, 4.828f, 4.828f, 49.2f }.weighed(273.92072f),
    Solid{ Solid::BOX, 0.f, 0.f, 74.9f, 9.2f, 9.2f, 10.f }.weighed(136.53159f),
    Solid{ Solid::BOX, 0.f, 0.f, 132.94286f, 2.11427f, 2.11427f, 8.01427f }.weighed(19.90087f),
    Solid{ Solid::BOX, 0.f, 0.f, 139.9f, 2.08f, 2.78f, 6.1f }.weighed(21.9329f),
    Solid{ Solid::BOX, 0.f, -1.432f, 86.9f, 3.3f, 4.864f, 25.952f }.weighed(85.83564f),
    Solid{ Solid::BOX, -0.85f, 1.64603f, 116.1f, 4.1f, 2.16585f, 8.6f }.weighed(86.0085f),
    Solid{ Solid::BOX, -1.35272f, 1.78005f, 104.2f, 4.4475f, 2.31246f, 8.4f }.weighed(96.82365f),
    Solid{ Solid::BOX, 1.75052f, 1.94338f, 93.6f, 2.92253f, 4.39704f, 10.f }.weighed(116.71433f),
    Solid{ Solid::BOX, -0.8f, 2.52675f, 85.6f, 5.4f, 2.1201f, 7.8f }.weighed(106.44515f),
    Solid{ Solid::BOX, 1.27044f, 1.17819f, 121.6f, 2.11329f, 3.63073f, 10.8f }.weighed(88.51947f),
    Solid{ Solid::BOX, -1.88778f, -0.66805f, 107.1f, 2.59648f, 4.01225f, 15.f }.weighed(115.47172f),
    Solid{ Solid::BOX, 0.7875f, -1.44014f, 123.7f, 3.025f, 2.14297f, 7.8f }.weighed(51.70764f),
    Solid{ Solid::CYLINDER, 0.f, -6.1f, 0.f, 15.63415f, 1.45f }.weighed(1254.7259f),
    Solid{ Solid::CYLINDER, 0.f, -6.1f, 0.f, 1.f, 117.764f }.weighed(548.29038f),
    Solid{ Solid::BOX, 0.f, -3.7282f, 117.214f, 1.1f, 4.7436f, 1.1f }.weighed(22.52614f),
};
inline const Of speaker_of[] = { Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH };
inline const Solid speaker_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 0.f, 15.f, 3.f },
    { Solid::CYLINDER, 0.f, 0.f, 3.f, 2.f, 67.f },
    { Solid::BOX, 0.6f, 0.f, 68.5f, 27.4f, 34.f, 49.5f },
};
inline const Of springdrum_of[] = { Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL };
inline const Solid springdrum_parts[] = {
    { Solid::BOX, -11.9f, 0.f, 0.f, 12.6f, 18.6f, 19.6f },
    { Solid::BOX, 5.6f, 0.f, 7.f, 23.f, 5.f, 6.f },
    { Solid::BOX, 20.5f, 0.f, 0.f, 7.6f, 8.4f, 14.f },
    { Solid::CYLINDER, 5.f, 7.5f, 0.f, 2.2f, 13.f },
};
inline const Of steel_guitar_of[] = { Of::MAPLE, Of::MAPLE, Of::ROSEWOOD, Of::BONE, Of::EBONY, Of::EBONY, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRUCE, Of::MAPLE, Of::NICKEL_SILVER, Of::CELLULOID, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid steel_guitar_parts[] = {
    Solid{ Solid::BOX, 26.36851f, -2.17f, 54.11232f, 48.15181f, 10.2f, 39.82892f }.weighed(696.35942f),
    Solid{ Solid::BOX, -12.51286f, 1.53f, 78.60689f, 30.9f, 3.6f, 5.f, 0.f, -12.f }.weighed(392.121f),
    Solid{ Solid::BOX, -5.42129f, 3.53f, 75.53593f, 45.f, 0.6f, 5.2f, 0.f, -12.f }.weighed(117.234f),
    Solid{ Solid::BOX, -27.42961f, 4.03f, 85.03561f, 0.5f, 0.7f, 4.8f, 0.f, -12.f }.weighed(3.192f),
    Solid{ Solid::BOX, 36.14999f, 3.78965f, 69.80038f, 2.f, 1.8807f, 8.f, 0.f, -12.f }.weighed(33.70217f),
    Solid{ Solid::BOX, 38.10628f, 3.57279f, 69.38456f, 2.f, 1.51443f, 8.f, 0.f, -12.f }.weighed(27.13855f),
    Solid{ Solid::BOX, 5.83067f, 4.53f, 75.12364f, 67.2f, 0.6f, 1.384f, 0.f, -12.f }.weighed(5.915f),
    Solid{ Solid::BOX, 5.63374f, 4.53f, 74.42876f, 67.2f, 0.6f, 0.9104f, 0.f, -12.f }.weighed(4.10721f),
    Solid{ Solid::BOX, 5.4368f, 4.53f, 73.73389f, 67.2f, 0.6f, 0.4368f, 0.f, -12.f }.weighed(2.62848f),
    Solid{ Solid::BOX, 5.23987f, 4.53f, 72.80739f, 67.2f, 0.6f, 0.4368f, 0.f, -12.f }.weighed(1.47852f),
    Solid{ Solid::BOX, 5.04294f, 4.53f, 71.64926f, 67.2f, 0.6f, 0.9104f, 0.f, -12.f }.weighed(0.65715f),
    Solid{ Solid::BOX, 4.846f, 4.53f, 70.49114f, 67.2f, 0.6f, 1.384f, 0.f, -12.f }.weighed(0.36969f),
    Solid{ Solid::BOX, 22.06466f, 2.93f, 69.97636f, 11.7f, 0.4f, 11.7f, 0.f, -12.f }.weighed(0.001f),
    Solid{ Solid::BOX, -38.53158f, 3.83f, 83.15632f, 23.82566f, 3.2f, 13.27724f }.weighed(389.23369f),
    Solid{ Solid::BOX, -3.86875f, 3.93f, 75.71665f, 41.17111f, 0.2f, 13.42096f }.weighed(26.1f),
    Solid{ Solid::BOX, 26.60099f, 5.92f, 78.78158f, 1.8f, 2.7f, 0.1f, 0.f, -12.f }.weighed(0.67068f),
    Solid{ Solid::CYLINDER, -0.00669f, 0.82673f, 0.f, 14.f, 1.45f }.weighed(1064.8587f),
    Solid{ Solid::CYLINDER, -0.00669f, 0.82673f, 0.f, 1.f, 24.f }.weighed(111.74017f),
    Solid{ Solid::BOX, 16.76248f, -0.44664f, 23.f, 35.53834f, 4.54673f, 2.f }.weighed(156.59869f),
    Solid{ Solid::CYLINDER, 33.53165f, -1.72f, 24.f, 1.f, 28.13732f }.weighed(131.00287f),
    Solid{ Solid::BOX, 33.53165f, -1.72f, 52.13732f, 2.6f, 12.64f, 4.36f }.weighed(284.95746f),
};
inline const Of steel_marimba_of[] = { Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::BEECH };
inline const Solid steel_marimba_parts[] = {
    Solid{ Solid::BOX, 0.f, -37.1f, 10.2f, 128.4f, 2.8f, 11.6f }.weighed(2961.0067200000008f),
    Solid{ Solid::BOX, 0.f, -37.1f, 68.f, 128.4f, 2.8f, 12.f }.weighed(3063.1104f),
    Solid{ Solid::BOX, 0.f, 37.1f, 10.2f, 128.4f, 2.8f, 11.6f }.weighed(2961.006720000001f),
    Solid{ Solid::BOX, 0.f, 37.1f, 68.f, 128.4f, 2.8f, 12.f }.weighed(3063.1103999999996f),
    Solid{ Solid::BOX, -65.6f, 0.f, 0.f, 2.8f, 77.f, 80.f }.weighed(1319.2368000000006f),
    Solid{ Solid::BOX, 65.6f, 0.f, 0.f, 2.8f, 77.f, 80.f }.weighed(1319.2368000000006f),
    Solid{ Solid::BOX, 0.f, 0.20757f, 79.f, 132.6f, 59.65685f, 7.6f }.weighed(1013.5167152806516f),
    Solid{ Solid::BOX, -55.22381f, 0.26749f, 5.3f, 16.75238f, 71.46502f, 83.1f }.weighed(12196.600548962788f),
    Solid{ Solid::BOX, -37.79524f, 0.2482f, 21.10275f, 16.58571f, 66.31045f, 67.29725f }.weighed(10861.875706619488f),
    Solid{ Solid::BOX, -21.81905f, -0.2303f, 38.73411f, 19.32381f, 61.52766f, 49.66589f }.weighed(9687.450781876541f),
    Solid{ Solid::BOX, -4.39048f, -0.21369f, 49.41162f, 19.15714f, 57.08984f, 38.98838f }.weighed(8662.732994200931f),
    Solid{ Solid::BOX, 13.0381f, -0.19827f, 57.4107f, 18.99048f, 52.97211f, 30.9893f }.weighed(7761.170831992669f),
    Solid{ Solid::BOX, 30.46667f, -0.18397f, 63.40325f, 18.82381f, 49.15138f, 24.99675f }.weighed(6962.174563795692f),
    Solid{ Solid::BOX, 46.47619f, -0.1707f, 67.89259f, 15.81905f, 45.60623f, 20.50741f }.weighed(6249.654565223405f),
    Solid{ Solid::BOX, 58.09524f, 10.65839f, 70.65853f, 10.00952f, 21.31678f, 14.34147f }.weighed(2317.24850576515f),
    Solid{ Solid::BOX, -42.f, 30.05f, 90.3f, 3.8f, 33.9f, 3.8f }.weighed(32.80231137393275f),
    Solid{ Solid::BOX, -14.f, 30.05f, 90.3f, 3.8f, 33.9f, 3.8f }.weighed(32.80231137393275f),
    Solid{ Solid::BOX, 14.f, 30.05f, 90.3f, 3.8f, 33.9f, 3.8f }.weighed(32.80231137393275f),
    Solid{ Solid::BOX, 42.f, 30.05f, 90.3f, 3.8f, 33.9f, 3.8f }.weighed(32.80231137393275f),
};
inline const Of steel_pan_of[] = { Of::IRON, Of::CHROME, Of::SPRING_STEEL, Of::ALUMINIUM, Of::ALUMINIUM, Of::BEECH };
inline const Solid steel_pan_parts[] = {
    Solid{ Solid::BOX, 0.f, 0.f, 0.f, 64.f, 64.f, 27.f }.weighed(834.6365235301244f),
    Solid{ Solid::BOX, 0.f, 0.f, 24.f, 65.4f, 6.f, 67.5f }.weighed(1367.2487688576296f),
    Solid{ Solid::BOX, 0.f, -2.26467f, 62.95229f, 59.2f, 61.97096f, 33.19172f }.weighed(6700.752618058693f),
    Solid{ Solid::BOX, -10.24212f, 8.17994f, 77.8563f, 22.28425f, 59.51321f, 25.07829f }.weighed(37.76320033321099f),
    Solid{ Solid::BOX, 10.24212f, 9.50537f, 77.48198f, 22.28425f, 56.86235f, 25.45261f }.weighed(37.76320033321099f),
};
inline const Of stepgears_of[] = { Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS };
inline const Solid stepgears_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 0.f, 9.2f, 1.6f },
    { Solid::CYLINDER, 0.f, 0.f, 0.f, 7.6f, 17.f },
    { Solid::CYLINDER, 9.f, 0.f, 0.f, 3.3f, 17.f },
    { Solid::CYLINDER, 4.5f, 7.794f, 0.f, 3.3f, 17.f },
    { Solid::CYLINDER, -4.5f, 7.794f, 0.f, 3.3f, 17.f },
    { Solid::CYLINDER, -9.f, 0.f, 0.f, 3.3f, 17.f },
    { Solid::CYLINDER, -4.5f, -7.794f, 0.f, 3.3f, 17.f },
    { Solid::CYLINDER, 4.5f, -7.794f, 0.f, 3.3f, 17.f },
    { Solid::CYLINDER, 0.f, 0.f, 17.f, 11.8f, 12.f },
    { Solid::CYLINDER, 9.f, 0.f, 17.f, 3.4f, 12.f },
    { Solid::CYLINDER, 4.5f, 7.794f, 17.f, 4.8f, 12.f },
    { Solid::CYLINDER, -4.5f, 7.794f, 17.f, 5.7f, 12.f },
    { Solid::CYLINDER, -9.f, 0.f, 17.f, 6.3f, 12.f },
    { Solid::CYLINDER, -4.5f, -7.794f, 17.f, 6.8f, 12.f },
    { Solid::CYLINDER, 4.5f, -7.794f, 17.f, 7.6f, 12.f },
};
inline const Of stepseq_of[] = { Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH };
inline const Solid stepseq_parts[] = {
    { Solid::BOX, 0.f, -1.2f, 78.f, 74.f, 50.5f, 28.f },
    { Solid::BOX, 0.f, -3.f, 61.f, 54.f, 5.f, 6.f },
    { Solid::BOX, -27.f, 0.f, 0.f, 5.f, 41.f, 80.f },
    { Solid::BOX, 27.f, 0.f, 0.f, 5.f, 41.f, 80.f },
};
inline const Of sticks_of[] = { Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL };
inline const Solid sticks_parts[] = {
    { Solid::BOX, 0.f, -4.4f, 5.4f, 4.f, 5.f, 4.f },
    { Solid::BOX, 1.f, -2.6f, 6.f, 9.f, 4.6f, 80.f },
    { Solid::CYLINDER, 0.f, 0.f, 6.f, 1.8f, 86.f },
    { Solid::BOX, 2.6f, 0.f, 84.f, 8.f, 24.f, 11.f },
};
inline const Of surdo_of[] = { Of::CHROME, Of::ALUMINIUM, Of::CHROME, Of::CHROME, Of::CALFSKIN, Of::MAPLE, Of::RUBBER, Of::BEECH };
inline const Solid surdo_parts[] = {
    Solid{ Solid::BOX, 0.f, -7.725f, 0.f, 56.52037f, 49.35f, 38.5f }.weighed(1219.7654314908766f),
    Solid{ Solid::BOX, 0.f, 0.f, 24.f, 51.6f, 51.6f, 55.f }.weighed(2367.2403299623584f),
    Solid{ Solid::BOX, 0.f, 0.f, 23.38f, 51.92f, 51.92f, 3.f }.weighed(524.077181516378f),
    Solid{ Solid::BOX, 0.f, 0.f, 23.2f, 54.32f, 54.32f, 56.6f }.weighed(1999.0198345036488f),
    Solid{ Solid::BOX, 0.f, 0.f, 78.9f, 50.8f, 50.8f, 1.f }.weighed(170.25371297675883f),
    Solid{ Solid::BOX, 3.5f, 18.f, 86.57f, 6.4f, 40.4f, 6.4f }.weighed(227.40005827174446f),
    Solid{ Solid::BOX, -8.5f, 13.7f, 82.47f, 7.6f, 29.f, 7.6f }.weighed(185.62917007825217f),
};
inline const Of synth_of[] = { Of::BEECH, Of::BEECH };
inline const Solid synth_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 60.f, 38.f, 14.f },
};
inline const Of tabla_of[] = { Of::WALNUT, Of::COPPER, Of::LEATHER, Of::CALFSKIN, Of::ROSEWOOD, Of::LEATHER, Of::CALFSKIN, Of::RUBBER, Of::RUBBER, Of::BEECH };
inline const Solid tabla_parts[] = {
    Solid{ Solid::BOX, 0.f, 0.f, 0.f, 52.f, 30.f, 4.8f }.weighed(848.2139659540819f),
    Solid{ Solid::BOX, -15.5f, 0.f, 4.8f, 28.4f, 28.4f, 27.5f }.weighed(2432.9862183596942f),
    Solid{ Solid::BOX, -15.5f, 0.f, 5.9f, 30.f, 30.f, 25.3f }.weighed(204.5030399143975f),
    Solid{ Solid::BOX, -15.5f, 0.f, 31.4f, 26.4f, 26.4f, 2.2f }.weighed(149.01188119747258f),
    Solid{ Solid::BOX, 14.5f, 0.f, 4.8f, 19.6f, 19.6f, 26.5f }.weighed(2323.7455218054934f),
    Solid{ Solid::BOX, 14.5f, 0.f, 5.595f, 24.f, 24.f, 24.91f }.weighed(290.488440387986f),
    Solid{ Solid::BOX, 14.5f, 0.f, 30.5f, 16.6f, 16.6f, 2.f }.weighed(66.01728164945052f),
    Solid{ Solid::BOX, -15.5f, 8.f, 36.07f, 6.4f, 24.4f, 6.4f }.weighed(143.71089930140351f),
    Solid{ Solid::BOX, 14.5f, 9.35f, 35.28f, 5.f, 23.7f, 5.f }.weighed(113.37630895687107f),
};
inline const Of taiko_of[] = { Of::BLACK_LACQUER, Of::WALNUT, Of::IRON, Of::IRON, Of::CALFSKIN, Of::CALFSKIN, Of::MAPLE, Of::MAPLE, Of::BEECH };
inline const Solid taiko_parts[] = {
    Solid{ Solid::BOX, 0.f, 0.f, 0.f, 49.4f, 49.4f, 23.6f }.weighed(3859.174400000001f),
    Solid{ Solid::BOX, 0.f, 0.f, 22.f, 56.f, 56.f, 60.f }.weighed(15090.174875275457f),
    Solid{ Solid::BOX, -29.4f, 0.f, 44.44f, 3.6f, 7.92f, 7.92f }.weighed(355.02516228079185f),
    Solid{ Solid::BOX, 29.4f, 0.f, 44.44f, 3.6f, 7.92f, 7.92f }.weighed(355.02516228079185f),
    Solid{ Solid::BOX, 0.f, 0.f, 21.7f, 50.4f, 50.4f, 4.2f }.weighed(875.5543327331252f),
    Solid{ Solid::BOX, 0.f, 0.f, 77.9f, 50.4f, 50.4f, 5.2f }.weighed(1018.5998427105187f),
    Solid{ Solid::BOX, -4.5f, 21.65f, 89.12f, 3.8f, 43.1f, 3.8f }.weighed(188.71735565673225f),
    Solid{ Solid::BOX, 4.5f, 21.65f, 89.12f, 3.8f, 43.1f, 3.8f }.weighed(188.71735565673225f),
};
inline const Of tambourine_of[] = { Of::BEECH, Of::MAPLE, Of::CALFSKIN, Of::BRASS, Of::BRASS, Of::RUBBER, Of::BEECH };
inline const Solid tambourine_parts[] = {
    Solid{ Solid::BOX, 0.f, 7.05f, 0.f, 18.f, 23.5f, 20.76f }.weighed(616.2399437802744f),
    Solid{ Solid::BOX, 0.f, 0.f, 16.f, 26.2f, 26.2f, 5.6f }.weighed(256.10778533259213f),
    Solid{ Solid::BOX, 0.f, 0.f, 20.9f, 26.f, 26.f, 1.4f }.weighed(47.63848268050492f),
    Solid{ Solid::BOX, -6.0933f, -1.66843f, 15.368f, 16.5866f, 26.06315f, 6.752f }.weighed(124.32488501833791f),
    Solid{ Solid::BOX, 9.61405f, -0.58242f, 15.368f, 9.5451f, 23.89113f, 6.752f }.weighed(99.45990801467269f),
    Solid{ Solid::BOX, 0.f, 8.2f, 25.55f, 5.6f, 24.f, 5.6f }.weighed(125.46452916935436f),
};
inline const Of tape_of[] = { Of::BRASS, Of::BRASS };
inline const Solid tape_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 10.9f, 14.1f, 7.9f },
};
inline const Of tapper_of[] = { Of::BEECH, Of::IRON, Of::MAPLE, Of::BEECH };
inline const Solid tapper_parts[] = {
    Solid{ Solid::BOX, 0.f, 0.f, 0.f, 12.f, 12.f, 2.f }.weighed(204.47999999999996f),
    Solid{ Solid::BOX, 0.f, 0.f, 2.f, 1.6f, 1.6f, 76.7f }.weighed(1531.5456f),
    Solid{ Solid::BOX, 16.f, 0.f, 78.f, 33.4f, 1.4f, 1.4f }.weighed(29.866442773665085f),
};
inline const Of telephone_of[] = { Of::BLACK_LACQUER, Of::BRASS, Of::CHROME, Of::BLACK_LACQUER, Of::RUBBER, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid telephone_parts[] = {
    Solid{ Solid::BOX, 0.f, 2.95f, 78.f, 18.f, 15.f, 11.6f }.weighed(1376.65681f),
    Solid{ Solid::BOX, 0.f, -6.45f, 78.6f, 15.2f, 8.f, 9.8f }.weighed(517.7645f),
    Solid{ Solid::BOX, 0.f, 2.95f, 88.3f, 10.8f, 3.6f, 3.2f }.weighed(132.50005f),
    Solid{ Solid::BOX, 0.f, 2.95f, 88.4744f, 25.3f, 5.8f, 19.2f }.weighed(186.94935f),
    Solid{ Solid::BOX, -9.675f, 2.95f, 80.5f, 1.6f, 1.f, 22.7744f }.weighed(3.66435f),
    Solid{ Solid::CYLINDER, 0.f, 2.95f, 0.f, 14.f, 1.45f }.weighed(1064.8587f),
    Solid{ Solid::CYLINDER, 0.f, 2.95f, 0.f, 1.f, 76.f }.weighed(353.84386f),
    Solid{ Solid::BOX, 0.f, 2.95f, 76.f, 20.f, 16.f, 2.f }.weighed(490.24f),
};
inline const Of tenor_sax_of[] = { Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::RUBBER, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::BEECH };
inline const Solid tenor_sax_parts[] = {
    Solid{ Solid::BOX, 7.71067f, 0.f, 64.94319f, 20.526f, 7.726f, 14.126f }.weighed(241.42531f),
    Solid{ Solid::BOX, 7.71067f, 0.f, 83.25619f, 13.8f, 1.f, 1.f }.weighed(54.68884f),
    Solid{ Solid::BOX, 1.31067f, 0.f, 75.20619f, 6.98492f, 6.98492f, 64.69381f }.weighed(603.30694f),
    Solid{ Solid::BOX, 14.11067f, 0.f, 73.87098f, 8.992f, 8.992f, 16.65442f }.weighed(396.93621f),
    Solid{ Solid::BOX, 16.3f, 0.f, 87.03636f, 19.77866f, 15.4f, 20.12893f }.weighed(428.93464f),
    Solid{ Solid::BOX, -8.38933f, 0.f, 137.94852f, 23.30295f, 3.90295f, 13.68437f }.weighed(108.61052f),
    Solid{ Solid::BOX, -22.13933f, 0.f, 144.64f, 8.1f, 3.42f, 2.72f }.weighed(42.4228f),
    Solid{ Solid::BOX, 14.11067f, 3.228f, 74.90619f, 8.512f, 7.056f, 14.584f }.weighed(123.93746f),
    Solid{ Solid::BOX, 1.31067f, -1.97123f, 77.3062f, 3.3f, 5.94246f, 34.62853f }.weighed(107.9099f),
    Solid{ Solid::BOX, 13.51567f, 4.50848f, 75.80619f, 6.59f, 2.2413f, 12.5f }.weighed(197.28116f),
    Solid{ Solid::BOX, 0.66067f, 2.58208f, 113.5f, 4.5f, 2.23524f, 12.f }.weighed(140.35317f),
    Solid{ Solid::BOX, -0.24212f, 2.82178f, 94.3f, 5.10373f, 2.67693f, 13.1f }.weighed(170.66035f),
    Solid{ Solid::BOX, 4.02381f, 2.64104f, 78.5f, 3.6877f, 5.26755f, 16.7f }.weighed(216.54529f),
    Solid{ Solid::BOX, 3.40223f, 1.29979f, 123.3f, 2.29511f, 3.87104f, 14.4f }.weighed(135.77637f),
    Solid{ Solid::BOX, -1.61298f, -0.42136f, 98.25f, 2.7481f, 4.31111f, 21.35f }.weighed(185.41652f),
    Solid{ Solid::BOX, 2.06067f, -2.25274f, 127.3f, 3.1f, 2.18297f, 9.8f }.weighed(75.12442f),
    Solid{ Solid::CYLINDER, 6.0735f, 0.74993f, 0.f, 16.68833f, 1.45f }.weighed(1388.31806f),
    Solid{ Solid::CYLINDER, 6.0735f, 0.74993f, 0.f, 1.f, 24.f }.weighed(111.74017f),
    Solid{ Solid::BOX, 3.69209f, -4.22504f, 23.f, 6.76283f, 11.94993f, 2.f }.weighed(51.35914f),
    Solid{ Solid::CYLINDER, 1.31067f, -9.2f, 24.f, 1.f, 94.55104f }.weighed(440.21454f),
    Solid{ Solid::BOX, 1.31067f, -5.72225f, 118.00104f, 1.1f, 6.9555f, 1.1f }.weighed(33.99514f),
};
inline const Of tenor_trombone_of[] = { Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid tenor_trombone_parts[] = {
    Solid{ Solid::BOX, -20.1f, 0.f, 144.1f, 11.5f, 3.8f, 3.8f }.weighed(196.80128f),
    Solid{ Solid::BOX, 15.65f, 0.f, 145.f, 71.f, 2.f, 11.2f }.weighed(331.43027f),
    Solid{ Solid::BOX, 21.1f, 0.f, 144.6f, 70.1f, 2.8f, 12.f }.weighed(358.02328f),
    Solid{ Solid::BOX, -36.7f, 0.f, 153.6f, 38.9f, 3.2f, 20.6f }.weighed(389.06905f),
    Solid{ Solid::BOX, -15.2325f, 0.f, 161.8f, 61.435f, 21.6f, 21.6f }.weighed(296.89985f),
    Solid{ Solid::CYLINDER, -16.65f, 0.f, 0.f, 19.27947f, 1.45f }.weighed(1753.71904f),
    Solid{ Solid::CYLINDER, -16.65f, 0.f, 0.f, 1.f, 142.95f }.weighed(665.55237f),
    Solid{ Solid::BOX, -16.65f, 0.f, 142.95f, 2.6f, 4.44f, 4.36f }.weighed(101.8613f),
};
inline const Of the_drop_of[] = { Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY, Of::MAPLE_PLY };
inline const Solid the_drop_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 38.2f, 36.2f, 3.f },
    { Solid::BOX, -46.7f, -0.9f, 3.f, 53.4f, 149.f, 840.f },
    { Solid::BOX, -14.f, -1.2f, 3.f, 12.f, 148.4f, 840.f },
    { Solid::BOX, -2.f, -3.1f, 3.f, 12.f, 144.6f, 840.f },
    { Solid::BOX, 10.f, -10.7f, 3.f, 12.f, 129.4f, 840.f },
    { Solid::BOX, 22.f, -19.7f, 3.f, 12.f, 111.4f, 840.f },
    { Solid::BOX, 36.f, -26.1f, 3.f, 16.f, 98.6f, 840.f },
    { Solid::BOX, 52.f, -30.9f, 3.f, 16.f, 84.2f, 840.f },
    { Solid::BOX, 67.25f, -35.75f, 3.f, 14.5f, 69.5f, 840.f },
};
inline const Of timbales_of[] = { Of::CHROME, Of::BRASS, Of::CHROME, Of::POLYESTER, Of::BRASS, Of::CHROME, Of::POLYESTER, Of::IRON, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::BEECH };
inline const Solid timbales_parts[] = {
    Solid{ Solid::BOX, 0.f, 0.f, 0.f, 57.f, 57.f, 85.f }.weighed(5774.531773154437f),
    Solid{ Solid::BOX, -20.6f, 0.f, 76.f, 36.4f, 36.4f, 16.5f }.weighed(1879.145028045531f),
    Solid{ Solid::BOX, -20.6f, 0.f, 79.465f, 38.f, 38.f, 13.53f }.weighed(734.0446845722236f),
    Solid{ Solid::BOX, -20.6f, 0.f, 92.4f, 35.6f, 35.6f, 1.f }.weighed(34.58953201862823f),
    Solid{ Solid::BOX, 19.3f, 0.f, 76.f, 33.8f, 33.8f, 16.5f }.weighed(1741.675216709731f),
    Solid{ Solid::BOX, 19.3f, 0.f, 79.465f, 35.4f, 35.4f, 13.53f }.weighed(711.1085449268976f),
    Solid{ Solid::BOX, 19.3f, 0.f, 92.4f, 33.f, 33.f, 1.f }.weighed(29.721626347909478f),
    Solid{ Solid::BOX, 0.f, -3.25f, 94.f, 11.f, 19.5f, 11.f }.weighed(913.5368363397301f),
    Solid{ Solid::BOX, -20.6f, 21.5f, 97.925f, 3.2f, 41.4f, 2.4f }.weighed(67.32360800011884f),
    Solid{ Solid::BOX, 19.3f, 21.5f, 97.925f, 3.2f, 41.4f, 2.4f }.weighed(67.32360800011884f),
    Solid{ Solid::BOX, 0.f, 11.5f, 107.8f, 3.2f, 28.4f, 2.4f }.weighed(54.929428079101854f),
};
inline const Of tine_piano_of[] = { Of::BIRCH_PLY, Of::IRON, Of::IRON, Of::IRON, Of::IRON, Of::IRON, Of::BIRCH_PLY, Of::BIRCH_PLY, Of::BIRCH_PLY, Of::BIRCH_PLY, Of::BLACK_LACQUER, Of::ALUMINIUM, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::BEECH };
inline const Solid tine_piano_parts[] = {
    Solid{ Solid::BOX, 0.f, 0.f, 64.9f, 115.f, 59.f, 1.9f }.weighed(8766.22f),
    Solid{ Solid::BOX, -51.2f, -23.4f, 0.f, 4.f, 4.f, 64.9f }.weighed(690.7890252363668f),
    Solid{ Solid::BOX, -51.2f, 23.4f, 0.f, 4.f, 4.f, 64.9f }.weighed(690.7890252363668f),
    Solid{ Solid::BOX, 51.2f, -23.4f, 0.f, 4.f, 4.f, 64.9f }.weighed(690.7890252363668f),
    Solid{ Solid::BOX, 51.2f, 23.4f, 0.f, 4.f, 4.f, 64.9f }.weighed(690.7890252363668f),
    Solid{ Solid::BOX, 0.f, 13.f, 0.f, 8.4f, 23.f, 64.9f }.weighed(2381.1575107050103f),
    Solid{ Solid::BOX, -29.575f, 0.f, 20.6f, 55.95f, 59.f, 61.1f }.weighed(2633.7623580409345f),
    Solid{ Solid::BOX, 29.575f, 0.f, 20.6f, 55.95f, 59.f, 61.1f }.weighed(2633.7623580409345f),
    Solid{ Solid::BOX, 0.f, -7.85f, 65.2f, 115.f, 43.3f, 16.4f }.weighed(10445.642852676068f),
    Solid{ Solid::BOX, 0.f, 19.8f, 66.3f, 115.f, 20.f, 5.2f }.weighed(2779.9902067045696f),
    Solid{ Solid::BOX, 0.f, -9.f, 81.6f, 115.f, 41.f, 7.3f }.weighed(2644.4022965854274f),
    Solid{ Solid::BOX, 0.f, -11.f, 66.8f, 105.5f, 32.4f, 14.25f }.weighed(8394.88863999999f),
    Solid{ Solid::BOX, 0.f, 2.6f, 77.85f, 104.f, 2.3f, 2.1f }.weighed(354.13560000000143f),
    Solid{ Solid::BOX, -45.46979f, 2.70449f, 70.9f, 10.06042f, 48.40899f, 9.4f }.weighed(1064.52748576866f),
    Solid{ Solid::BOX, -35.25f, 4.05423f, 70.9f, 11.7f, 45.70952f, 9.4f }.weighed(1019.3241504762846f),
    Solid{ Solid::BOX, -25.42187f, 5.17335f, 70.9f, 10.84374f, 43.47127f, 9.4f }.weighed(921.1520703906936f),
    Solid{ Solid::BOX, -15.92396f, 6.10128f, 70.9f, 10.64791f, 41.61542f, 9.4f }.weighed(869.1939539627638f),
    Solid{ Solid::BOX, -6.42604f, 6.87066f, 70.9f, 10.45209f, 40.07665f, 9.4f }.weighed(821.2971109225327f),
    Solid{ Solid::BOX, 3.07188f, 7.5086f, 70.9f, 10.25624f, 38.80078f, 9.4f }.weighed(786.1796651326804f),
    Solid{ Solid::BOX, 12.56979f, 8.03754f, 70.9f, 10.06041f, 37.7429f, 9.4f }.weighed(752.2462247114381f),
    Solid{ Solid::BOX, 22.06771f, 8.47611f, 70.9f, 9.86458f, 36.86576f, 9.4f }.weighed(729.7974600117959f),
    Solid{ Solid::BOX, 31.87713f, 8.83975f, 70.9f, 10.29174f, 36.13848f, 9.4f }.weighed(709.1711461038285f),
    Solid{ Solid::BOX, 41.37504f, 9.14126f, 70.9f, 10.09592f, 35.53546f, 9.4f }.weighed(687.5352762014518f),
    Solid{ Solid::BOX, 48.175f, 9.39125f, 70.9f, 4.65f, 35.03547f, 9.4f }.weighed(297.3970151954127f),
};
inline const Of tonewheel_organ_of[] = { Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::MAPLE, Of::WALNUT, Of::IRON, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::BEECH };
inline const Solid tonewheel_organ_parts[] = {
    Solid{ Solid::BOX, 0.f, 0.f, 65.f, 123.8f, 73.7f, 4.6f }.weighed(25602.11236f),
    Solid{ Solid::BOX, -55.3f, 0.f, 0.f, 8.6f, 69.7f, 65.f }.weighed(5352.283671538804f),
    Solid{ Solid::BOX, -55.3f, 0.775f, 68.4f, 9.4f, 72.65f, 27.45f }.weighed(8541.274800138373f),
    Solid{ Solid::BOX, 55.3f, 0.f, 0.f, 8.6f, 69.7f, 65.f }.weighed(5352.283671538797f),
    Solid{ Solid::BOX, 55.3f, 0.775f, 68.4f, 9.4f, 72.65f, 27.45f }.weighed(8541.274800138373f),
    Solid{ Solid::BOX, 0.f, -0.8f, 68.95f, 123.8f, 72.9f, 28.55f }.weighed(17086.516942604714f),
    Solid{ Solid::BOX, 0.f, 29.35f, 0.f, 104.f, 70.3f, 20.25f }.weighed(27741.544080000007f),
    Solid{ Solid::BOX, 0.f, 16.7f, 70.3f, 108.2f, 34.6f, 23.7f }.weighed(12156.718687800938f),
    Solid{ Solid::BOX, 0.f, -20.4f, 69.6f, 108.8f, 28.f, 12.6f }.weighed(40299.81419830724f),
    Solid{ Solid::BOX, -36.3625f, 5.40449f, 72.80162f, 23.275f, 57.20899f, 10.19838f }.weighed(1024.6583962551667f),
    Solid{ Solid::BOX, -27.78021f, 5.40449f, 72.80162f, 21.23958f, 57.20899f, 10.19838f }.weighed(957.804241055157f),
    Solid{ Solid::BOX, -18.5375f, 5.40449f, 72.80162f, 20.525f, 57.20899f, 10.19838f }.weighed(1024.6583962551667f),
    Solid{ Solid::BOX, -9.95521f, 5.40449f, 72.80162f, 18.48958f, 57.20899f, 10.19838f }.weighed(957.804241055157f),
    Solid{ Solid::BOX, -0.7125f, 5.40449f, 72.80162f, 17.775f, 57.20899f, 10.19838f }.weighed(1024.6583962551667f),
    Solid{ Solid::BOX, 7.86979f, 5.40449f, 72.80162f, 15.73958f, 57.20899f, 10.19838f }.weighed(957.804241055157f),
    Solid{ Solid::BOX, 17.1125f, 5.40449f, 72.80162f, 15.025f, 57.20899f, 10.19838f }.weighed(1024.6583962551667f),
    Solid{ Solid::BOX, 25.69479f, 5.40449f, 72.80162f, 12.98958f, 57.20899f, 10.19838f }.weighed(957.804241055157f),
    Solid{ Solid::BOX, 34.9375f, 5.40449f, 72.80162f, 12.275f, 57.20899f, 10.19838f }.weighed(1024.6583962551667f),
    Solid{ Solid::BOX, 43.51979f, 5.40449f, 72.80162f, 10.23958f, 57.20899f, 10.19838f }.weighed(957.804241055157f),
    Solid{ Solid::BOX, 49.2375f, 5.40449f, 72.80162f, 2.475f, 57.20899f, 8.59838f }.weighed(193.06111777585465f),
};
inline const Of tongues_of[] = { Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH };
inline const Solid tongues_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 0.f, 9.f, 2.f },
    { Solid::CYLINDER, 0.f, 0.f, 2.f, 14.f, 6.4f },
    { Solid::CYLINDER, 0.f, 0.f, 8.f, 10.2f, 2.8f },
    { Solid::CYLINDER, 0.f, 0.f, 9.f, 1.8f, 5.f },
};
inline const Of trombone_of[] = { Of::BEECH, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS };
inline const Solid trombone_parts[] = {
    { Solid::BOX, 7.5f, 0.f, 0.f, 67.f, 35.6f, 1.8f },
    { Solid::BOX, 7.5f, 17.f, 1.8f, 66.f, 0.9f, 140.4f },
    { Solid::BOX, 7.5f, -17.6f, 1.8f, 66.f, 2.f, 178.f },
    { Solid::BOX, -25.f, 0.f, 1.8f, 0.9f, 34.f, 140.4f },
    { Solid::BOX, 40.f, 0.f, 1.8f, 0.9f, 34.f, 140.4f },
    { Solid::BOX, -1.8f, 0.f, 140.6f, 3.4f, 36.f, 3.4f },
    { Solid::BOX, -1.8f, 12.7f, 137.6f, 4.f, 4.6f, 6.f },
    { Solid::CYLINDER, 7.f, 0.f, 113.6f, 11.6f, 3.6f },
    { Solid::CYLINDER, 7.f, 0.f, 117.2f, 6.6f, 3.4f },
    { Solid::CYLINDER, 7.f, 0.f, 120.6f, 4.4f, 6.f },
    { Solid::CYLINDER, 7.f, 0.f, 126.6f, 2.6f, 43.f },
    { Solid::CYLINDER, -16.f, 0.f, 64.f, 1.3f, 78.f },
    { Solid::CYLINDER, -7.f, 0.f, 64.f, 1.3f, 106.f },
    { Solid::BOX, -11.5f, 0.f, 58.6f, 11.6f, 3.4f, 9.f },
    { Solid::BOX, -11.5f, 0.f, 121.6f, 12.f, 7.f, 5.f },
    { Solid::BOX, -11.5f, 0.f, 132.6f, 11.6f, 3.4f, 7.f },
    { Solid::BOX, 0.f, 0.f, 154.f, 16.f, 2.8f, 24.f },
    { Solid::BOX, -4.6f, -2.2f, 157.f, 5.2f, 5.4f, 6.f },
    { Solid::BOX, -16.f, 0.f, 140.6f, 9.4f, 9.4f, 21.4f },
    { Solid::BOX, -14.5f, -6.6f, 160.f, 6.f, 16.f, 10.8f },
    { Solid::CYLINDER, -11.5f, -13.2f, 1.6f, 1.4f, 175.f },
    { Solid::BOX, -9.f, -6.6f, 148.8f, 6.4f, 14.6f, 2.4f },
    { Solid::BOX, -9.f, -6.6f, 162.8f, 6.4f, 14.6f, 2.4f },
    { Solid::BOX, -11.5f, -6.6f, 122.f, 4.f, 14.6f, 4.f },
    { Solid::BOX, 18.f, -14.f, 153.f, 21.f, 6.f, 21.f },
    { Solid::BOX, 38.8f, 13.f, 149.f, 8.8f, 6.f, 5.6f },
    { Solid::CYLINDER, 41.6f, 13.f, 0.f, 1.1f, 147.f },
    { Solid::BOX, 36.f, -1.f, 150.f, 1.2f, 29.f, 2.f },
};
inline const Of trumpet_of[] = { Of::RUBBER, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BRASS };
inline const Solid trumpet_parts[] = {
    Solid{ Solid::BOX, -26.31283f, 4.5f, 143.6f, 7.f, 4.8f, 4.8f }.weighed(26.21188f),
    Solid{ Solid::BOX, -19.98133f, 4.5f, 144.641f, 6.263f, 2.718f, 2.718f }.weighed(104.36489f),
    Solid{ Solid::BOX, -4.51283f, 1.9f, 132.13374f, 2.2f, 2.2f, 16.4f }.weighed(134.90863f),
    Solid{ Solid::BOX, -8.28809f, 2.815f, 135.03374f, 9.05052f, 3.33f, 4.7f }.weighed(29.40148f),
    Solid{ Solid::BOX, -2.11283f, 1.9f, 132.13374f, 2.2f, 2.2f, 16.4f }.weighed(135.23308f),
    Solid{ Solid::BOX, -2.11283f, 3.70069f, 135.23374f, 1.5f, 5.10139f, 4.3f }.weighed(14.27733f),
    Solid{ Solid::BOX, 0.28717f, 1.9f, 132.13374f, 2.2f, 2.2f, 16.4f }.weighed(135.23308f),
    Solid{ Solid::BOX, 6.53218f, 2.815f, 135.03374f, 13.99002f, 3.33f, 4.7f }.weighed(45.42758f),
    Solid{ Solid::BOX, -0.28133f, 4.5f, 145.25f, 33.137f, 1.5f, 1.5f }.weighed(89.70585f),
    Solid{ Solid::BOX, -8.71283f, 1.9f, 137.38374f, 0.5f, 5.2f, 8.61626f }.weighed(28.04293f),
    Solid{ Solid::BOX, 4.48717f, 1.9f, 137.38374f, 0.5f, 5.2f, 8.61626f }.weighed(28.04293f),
    Solid{ Solid::BOX, 18.53717f, 3.2f, 135.78374f, 6.5f, 4.6f, 11.21626f }.weighed(40.77852f),
    Solid{ Solid::BOX, 8.28717f, 1.9f, 136.63374f, 16.f, 1.5f, 1.5f }.weighed(17.03352f),
    Solid{ Solid::BOX, -13.06283f, 0.6f, 136.75124f, 18.365f, 3.865f, 9.88126f }.weighed(43.3741f),
    Solid{ Solid::BOX, 6.35f, -0.7f, 139.8f, 46.92567f, 12.4f, 12.4f }.weighed(187.27763f),
    Solid{ Solid::CYLINDER, -2.11283f, 1.9f, 0.f, 16.94507f, 1.45f }.weighed(1422.17398f),
    Solid{ Solid::CYLINDER, -2.11283f, 1.9f, 0.f, 1.f, 130.13374f }.weighed(605.88191f),
    Solid{ Solid::BOX, -2.11283f, 1.9f, 130.13374f, 2.6f, 4.74f, 4.36f }.weighed(108.55994f),
};
inline const Of tuba_of[] = { Of::RUBBER, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BRASS };
inline const Solid tuba_parts[] = {
    Solid{ Solid::BOX, -36.6f, 4.5f, 143.6f, 7.f, 4.8f, 4.8f }.weighed(34.42966f),
    Solid{ Solid::BOX, -28.65f, 4.5f, 143.5f, 9.5f, 5.f, 5.f }.weighed(517.70597f),
    Solid{ Solid::BOX, -21.15f, 4.5f, 144.97f, 7.56f, 2.06f, 2.06f }.weighed(14.76038f),
    Solid{ Solid::BOX, -18.4f, 4.5f, 138.25f, 3.3f, 3.3f, 21.4f }.weighed(370.12949f),
    Solid{ Solid::BOX, -19.9288f, 6.34f, 111.34564f, 5.1176f, 5.74f, 34.24197f }.weighed(354.67051f),
    Solid{ Solid::BOX, -14.6f, 4.5f, 138.25f, 3.3f, 3.3f, 21.4f }.weighed(371.47134f),
    Solid{ Solid::BOX, -16.1288f, 7.49f, 130.97013f, 5.1176f, 8.04f, 14.61747f }.weighed(138.00568f),
    Solid{ Solid::BOX, -10.8f, 4.5f, 138.25f, 3.3f, 3.3f, 21.4f }.weighed(371.47134f),
    Solid{ Solid::BOX, -9.2712f, 8.64f, 97.59063f, 5.1176f, 10.34f, 47.99697f }.weighed(539.87582f),
    Solid{ Solid::BOX, -7.f, 4.5f, 138.25f, 3.3f, 3.3f, 21.4f }.weighed(371.47134f),
    Solid{ Solid::BOX, -2.4136f, 9.79f, 101.79286f, 11.2328f, 12.64f, 43.79475f }.weighed(962.46771f),
    Solid{ Solid::BOX, -3.8f, 2.25f, 84.91381f, 48.14f, 7.84f, 65.95619f }.weighed(2202.32886f),
    Solid{ Solid::BOX, 18.6f, 0.f, 108.98381f, 43.f, 43.f, 79.f }.weighed(2001.54054f),
    Solid{ Solid::CYLINDER, -3.8f, 0.f, 0.f, 14.64806f, 1.45f }.weighed(1137.64965f),
    Solid{ Solid::CYLINDER, -3.8f, 0.f, 0.f, 1.f, 82.91381f }.weighed(386.03346f),
    Solid{ Solid::BOX, -3.8f, 0.f, 82.91381f, 2.6f, 5.84f, 4.36f }.weighed(133.12162f),
};
inline const Of tubular_bells_of[] = { Of::IRON, Of::IRON, Of::IRON, Of::IRON, Of::IRON, Of::SPRING_STEEL, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::MAPLE, Of::BEECH };
inline const Solid tubular_bells_parts[] = {
    Solid{ Solid::BOX, 0.f, 0.f, 0.f, 96.6f, 58.f, 8.5f }.weighed(13028.985449914519f),
    Solid{ Solid::BOX, -43.f, 0.f, 8.5f, 8.2f, 6.2f, 172.5f }.weighed(6513.124800000005f),
    Solid{ Solid::BOX, 43.f, 0.f, 8.5f, 8.2f, 6.2f, 172.5f }.weighed(6513.124800000005f),
    Solid{ Solid::BOX, 0.f, -10.f, 81.56f, 85.6f, 2.8f, 3.4f }.weighed(2152.6003200000014f),
    Solid{ Solid::BOX, 0.f, -2.2f, 153.6f, 94.f, 20.4f, 27.4f }.weighed(9462.022399999994f),
    Solid{ Solid::BOX, 34.f, 12.f, 8.5f, 16.f, 30.f, 160.5f }.weighed(3509.0637709256844f),
    Solid{ Solid::BOX, -36.f, 4.4f, 15.f, 4.2f, 4.2f, 161.2f }.weighed(2891.6833562264364f),
    Solid{ Solid::BOX, -32.4f, -4.4f, 20.18831f, 4.2f, 4.2f, 156.01169f }.weighed(2801.406686292612f),
    Solid{ Solid::BOX, -28.8f, 4.4f, 25.20182f, 4.2f, 4.2f, 150.99818f }.weighed(2714.171464855368f),
    Solid{ Solid::BOX, -25.2f, -4.4f, 30.04642f, 4.2f, 4.2f, 146.15358f }.weighed(2629.8752245888245f),
    Solid{ Solid::BOX, -21.6f, 4.4f, 34.72781f, 4.2f, 4.2f, 141.47219f }.weighed(2548.418950322499f),
    Solid{ Solid::BOX, -14.4f, 4.4f, 39.25148f, 4.2f, 4.2f, 136.94852f }.weighed(2469.7069627371748f),
    Solid{ Solid::BOX, -10.8f, -4.4f, 43.62275f, 4.2f, 4.2f, 132.57725f }.weighed(2393.646805979013f),
    Solid{ Solid::BOX, -7.2f, 4.4f, 47.84675f, 4.2f, 4.2f, 128.35325f }.weighed(2320.149139060042f),
    Solid{ Solid::BOX, -3.6f, -4.4f, 51.92844f, 4.2f, 4.2f, 124.27156f }.weighed(2249.1276309173845f),
    Solid{ Solid::BOX, 0.f, 4.4f, 55.87261f, 4.2f, 4.2f, 120.32739f }.weighed(2180.498859007952f),
    Solid{ Solid::BOX, 3.6f, -4.4f, 59.68391f, 4.2f, 4.2f, 116.51609f }.weighed(2114.1822113195085f),
    Solid{ Solid::BOX, 7.2f, 4.4f, 63.3668f, 4.2f, 4.2f, 112.8332f }.weighed(2050.099791683111f),
    Solid{ Solid::BOX, 14.4f, 4.4f, 66.92562f, 4.2f, 4.2f, 109.27438f }.weighed(1988.176328275411f),
    Solid{ Solid::BOX, 18.f, -4.4f, 70.36453f, 4.2f, 4.2f, 105.83547f }.weighed(1928.3390852037264f),
    Solid{ Solid::BOX, 21.6f, 4.4f, 73.68759f, 4.2f, 4.2f, 102.51241f }.weighed(1870.5177770697628f),
    Solid{ Solid::BOX, 25.2f, -4.4f, 76.8987f, 4.2f, 4.2f, 99.3013f }.weighed(1814.6444864116638f),
    Solid{ Solid::BOX, 28.8f, 4.4f, 80.00162f, 4.2f, 4.2f, 96.19838f }.weighed(1760.6535839275457f),
    Solid{ Solid::BOX, 36.f, 4.4f, 83.f, 4.2f, 4.2f, 93.2f }.weighed(1708.4816513867263f),
    Solid{ Solid::BOX, 0.f, 0.f, 135.6f, 4.4f, 59.99707f, 35.f }.weighed(257.44346486518043f),
};
inline const Of tuner_of[] = { Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL };
inline const Solid tuner_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 6.f, 1.8f, 120.f },
    { Solid::BOX, 0.f, -11.f, 5.4f, 4.f, 13.6f, 4.f },
    { Solid::BOX, -3.f, -16.4f, 6.f, 8.6f, 2.8f, 124.f },
    { Solid::BOX, -4.2f, 0.f, 36.f, 12.4f, 32.f, 94.f },
};
inline const Of twelve_string_of[] = { Of::ROSEWOOD, Of::SPRUCE, Of::CELLULOID, Of::MAPLE, Of::ROSEWOOD, Of::BONE, Of::MAPLE, Of::ROSEWOOD, Of::BRONZE, Of::BRONZE, Of::BRONZE, Of::BRONZE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::CELLULOID, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid twelve_string_parts[] = {
    Solid{ Solid::BOX, 30.54591f, -2.8f, 52.09397f, 50.70079f, 13.f, 43.32992f }.weighed(1310.13719f),
    Solid{ Solid::BOX, 20.27536f, 3.7f, 71.62191f, 13.12232f, 0.4f, 13.12232f }.weighed(0.001f),
    Solid{ Solid::BOX, 25.80263f, 3.85801f, 61.61842f, 19.2f, 0.5f, 9.2f, 0.f, -12.f }.weighed(29.38848f),
    Solid{ Solid::BOX, -11.94738f, -0.8f, 78.40705f, 36.23822f, 8.2f, 12.74603f }.weighed(499.41867f),
    Solid{ Solid::BOX, -7.54571f, 3.7f, 76.53792f, 45.02199f, 0.8f, 14.61307f }.weighed(144.06728f),
    Solid{ Solid::BOX, -29.51236f, 4.2f, 86.36105f, 0.55f, 0.8f, 4.8f, 0.f, -12.f }.weighed(4.0128f),
    Solid{ Solid::BOX, -42.31853f, 3.55f, 84.35283f, 27.15555f, 3.7f, 14.95673f }.weighed(488.56188f),
    Solid{ Solid::BOX, 33.57816f, 4.44639f, 66.76479f, 7.01425f, 1.50721f, 17.18136f }.weighed(58.59067f),
    Solid{ Solid::BOX, 3.60599f, 4.65f, 76.46213f, 66.8f, 0.819f, 2.0545f, 0.f, -12.f }.weighed(8.53562f),
    Solid{ Solid::BOX, 3.38868f, 4.65f, 75.73947f, 66.8f, 0.799f, 1.4417f, 0.f, -12.f }.weighed(5.49141f),
    Solid{ Solid::BOX, 3.17069f, 4.65f, 75.01192f, 66.8f, 0.776f, 0.8324f, 0.f, -12.f }.weighed(3.25826f),
    Solid{ Solid::BOX, 2.95302f, 4.65f, 73.99495f, 66.8f, 0.758f, 0.8179f, 0.f, -12.f }.weighed(1.83784f),
    Solid{ Solid::BOX, 2.73399f, 4.65f, 72.67728f, 66.8f, 0.736f, 1.4052f, 0.f, -12.f }.weighed(1.05868f),
    Solid{ Solid::BOX, 2.51669f, 4.65f, 71.37038f, 66.8f, 0.725f, 1.987f, 0.f, -12.f }.weighed(0.51072f),
    Solid{ Solid::BOX, 24.02425f, 6.5f, 74.63748f, 4.4f, 5.6f, 10.12f, 0.f, -12.f }.weighed(4.89654f),
    Solid{ Solid::CYLINDER, 5.89291f, -0.5007f, 0.f, 14.f, 1.45f }.weighed(1064.8587f),
    Solid{ Solid::CYLINDER, 5.89291f, -0.5007f, 0.f, 1.f, 24.f }.weighed(111.74017f),
    Solid{ Solid::BOX, 21.90462f, -1.45035f, 23.f, 34.02343f, 3.8993f, 2.f }.weighed(149.35798f),
    Solid{ Solid::CYLINDER, 37.91634f, -2.4f, 24.f, 1.f, 26.13081f }.weighed(121.66088f),
    Solid{ Solid::BOX, 37.91634f, -2.4f, 50.13081f, 2.6f, 15.44f, 4.36f }.weighed(347.4781f),
};
inline const Of ukulele_of[] = { Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::ROSEWOOD, Of::BONE, Of::WALNUT, Of::ROSEWOOD, Of::NYLON, Of::NYLON, Of::NYLON, Of::NYLON, Of::LEATHER, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid ukulele_parts[] = {
    Solid{ Solid::BOX, 18.02022f, -2.75f, 63.01018f, 30.28914f, 7.75f, 23.6137f }.weighed(259.57711f),
    Solid{ Solid::BOX, 12.54259f, 1.125f, 73.25952f, 7.80959f, 0.4f, 7.80959f }.weighed(0.001f),
    Solid{ Solid::BOX, -8.51416f, -1.525f, 76.98388f, 24.25828f, 5.f, 8.89208f }.weighed(165.28944f),
    Solid{ Solid::BOX, -5.84871f, 1.3f, 75.85284f, 29.56962f, 0.65f, 10.02104f }.weighed(59.82162f),
    Solid{ Solid::BOX, -20.22535f, 1.675f, 82.37601f, 0.4f, 0.6f, 3.5f, 0.f, -12.f }.weighed(1.596f),
    Solid{ Solid::BOX, -26.44067f, 1.225f, 80.51684f, 13.44825f, 3.3f, 10.22999f }.weighed(103.79669f),
    Solid{ Solid::BOX, 21.835f, 1.81903f, 69.82516f, 2.2f, 1.41194f, 10.5f, 0.f, -12.f }.weighed(21.68768f),
    Solid{ Solid::BOX, 1.41688f, 2.05f, 75.26317f, 44.2f, 0.641f, 0.564f, 0.f, -12.f }.weighed(0.30666f),
    Solid{ Solid::BOX, 1.17092f, 2.05f, 74.11092f, 44.2f, 0.631f, 0.554f, 0.f, -12.f }.weighed(0.24296f),
    Solid{ Solid::BOX, 1.66284f, 2.05f, 76.16258f, 44.2f, 0.622f, 1.091f, 0.f, -12.f }.weighed(0.19214f),
    Solid{ Solid::BOX, 0.92496f, 2.05f, 72.69408f, 44.2f, 0.616f, 1.085f, 0.f, -12.f }.weighed(0.16145f),
    Solid{ Solid::BOX, 13.00794f, 3.825f, 74.78146f, 2.8f, 5.6f, 8.36f, 0.f, -12.f }.weighed(3.91454f),
    Solid{ Solid::CYLINDER, 1.08562f, -1.13858f, 0.f, 14.f, 1.45f }.weighed(1064.8587f),
    Solid{ Solid::CYLINDER, 1.08562f, -1.13858f, 0.f, 1.f, 24.f }.weighed(111.74017f),
    Solid{ Solid::BOX, 11.89034f, -1.88179f, 23.f, 23.60944f, 3.48642f, 2.f }.weighed(100.84784f),
    Solid{ Solid::CYLINDER, 22.69506f, -2.625f, 24.f, 1.f, 37.06942f }.weighed(172.5893f),
    Solid{ Solid::BOX, 22.69506f, -2.625f, 61.06942f, 2.6f, 10.19f, 4.36f }.weighed(230.2519f),
};
inline const Of upright_bass_of[] = { Of::MAPLE, Of::SPRING_STEEL, Of::MAPLE, Of::SPRUCE, Of::SPRUCE, Of::MAPLE, Of::EBONY, Of::MAPLE, Of::MAPLE, Of::EBONY, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::LEATHER, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid upright_bass_parts[] = {
    Solid{ Solid::BOX, 0.f, -5.87746f, 16.36136f, 67.2f, 35.94676f, 112.80064f }.weighed(1228.726f),
    Solid{ Solid::BOX, 0.f, 2.83477f, 3.44773f, 4.2f, 6.13538f, 14.64633f }.weighed(210.26171f),
    Solid{ Solid::BOX, 0.f, -16.12674f, 16.31136f, 67.2f, 15.54821f, 110.01976f }.weighed(2503.15834f),
    Solid{ Solid::BOX, 4.736f, -4.16255f, 64.43353f, 1.628f, 27.69661f, 5.47282f }.weighed(26.42042f),
    Solid{ Solid::BOX, 0.f, 6.59991f, 19.18046f, 67.2f, 20.78378f, 110.66962f }.weighed(1755.97458f),
    Solid{ Solid::BOX, 0.f, -8.92992f, 121.89087f, 9.6f, 22.45342f, 54.59153f }.weighed(1012.30241f),
    Solid{ Solid::BOX, 0.f, 0.84749f, 90.4025f, 9.8f, 29.816f, 87.28302f }.weighed(865.78407f),
    Solid{ Solid::BOX, 0.f, -17.19359f, 173.63682f, 16.1f, 16.04663f, 31.57061f }.weighed(1924.01529f),
    Solid{ Solid::BOX, 0.f, 16.57028f, 69.23506f, 15.f, 17.29324f, 5.28429f }.weighed(226.77777f),
    Solid{ Solid::BOX, 0.f, 9.93225f, 17.80181f, 9.5f, 25.35664f, 35.59703f }.weighed(361.7481f),
    Solid{ Solid::BOX, -2.72825f, 6.09398f, 52.66282f, 2.6535f, 36.36478f, 122.43939f }.weighed(49.54277f),
    Solid{ Solid::BOX, -0.90942f, 6.36685f, 52.68282f, 1.01117f, 36.87052f, 122.39939f }.weighed(35.04654f),
    Solid{ Solid::BOX, 0.90942f, 6.36685f, 52.70282f, 1.00117f, 36.83052f, 122.35939f }.weighed(22.96701f),
    Solid{ Solid::BOX, 2.72825f, 6.09398f, 52.72282f, 2.6035f, 36.24478f, 122.31939f }.weighed(13.39636f),
    Solid{ Solid::BOX, 0.f, 16.97204f, 96.64966f, 15.f, 4.20998f, 3.01845f }.weighed(5.30313f),
    Solid{ Solid::BOX, -14.f, -5.1771f, 0.f, 2.5f, 36.f, 2.5f }.weighed(330.34735f),
    Solid{ Solid::BOX, 14.f, -5.1771f, 0.f, 2.5f, 36.f, 2.5f }.weighed(330.34735f),
    Solid{ Solid::BOX, 0.f, 3.8229f, 0.f, 25.5f, 3.f, 2.5f }.weighed(262.76815f),
    Solid{ Solid::BOX, 0.f, -21.70144f, 0.f, 25.5f, 3.f, 2.5f }.weighed(262.76815f),
    Solid{ Solid::BOX, 0.f, 3.8229f, 2.5f, 5.f, 3.f, 1.1f }.weighed(18.15f),
    Solid{ Solid::BOX, 0.f, -21.70144f, 2.5f, 2.6f, 2.6f, 68.45939f }.weighed(646.07994f),
    Solid{ Solid::BOX, -6.f, -21.70144f, 1.72f, 13.56f, 1.56f, 50.15076f }.weighed(211.93245f),
    Solid{ Solid::BOX, 6.f, -21.70144f, 1.72f, 13.56f, 1.56f, 50.15076f }.weighed(211.93245f),
    Solid{ Solid::BOX, 0.f, -21.70144f, 70.95939f, 15.f, 2.6f, 2.f }.weighed(130.20434f),
    Solid{ Solid::BOX, 0.f, -19.69644f, 70.95939f, 15.f, 1.41f, 2.f }.weighed(46.53f),
};
inline const Of upright_piano_of[] = { Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::SPRUCE, Of::CAST_IRON, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::BEECH };
inline const Solid upright_piano_parts[] = {
    Solid{ Solid::BOX, 0.f, -25.7f, 4.2f, 149.f, 9.6f, 115.3f }.weighed(40706.687999999995f),
    Solid{ Solid::BOX, -73.3f, -0.5f, 0.f, 7.2f, 60.f, 118.5f }.weighed(13628.955858426736f),
    Solid{ Solid::BOX, 73.3f, -0.5f, 0.f, 7.2f, 60.f, 118.5f }.weighed(13628.95585842675f),
    Solid{ Solid::BOX, 0.f, -20.4f, 7.5f, 142.f, 1.f, 106.f }.weighed(6923.919999999998f),
    Solid{ Solid::BOX, 0.f, -9.975f, 8.5f, 138.f, 19.95f, 108.5f }.weighed(109490.35199999998f),
    Solid{ Solid::BOX, 0.f, -10.15f, 118.4f, 153.f, 40.7f, 2.6f }.weighed(9876.180599999992f),
    Solid{ Solid::BOX, 0.f, 14.9f, 5.4f, 144.f, 19.8f, 61.1f }.weighed(15127.647015296214f),
    Solid{ Solid::BOX, 0.f, 16.2f, 66.9f, 145.f, 29.f, 23.8f }.weighed(14540.275657443504f),
    Solid{ Solid::BOX, -57.8625f, 10.70449f, 10.55f, 12.275f, 32.60899f, 95.75f }.weighed(593.6551551500452f),
    Solid{ Solid::BOX, -49.56782f, 10.70449f, 16.63276f, 11.4023f, 32.60899f, 89.66724f }.weighed(544.353091877274f),
    Solid{ Solid::BOX, -40.90647f, 10.70449f, 22.71552f, 11.26293f, 32.60899f, 83.58448f }.weighed(591.0092650516308f),
    Solid{ Solid::BOX, -32.61179f, 10.70449f, 28.79828f, 10.39023f, 32.60899f, 77.50172f }.weighed(537.0614457259362f),
    Solid{ Solid::BOX, -23.95043f, 10.70449f, 34.88103f, 10.25086f, 32.60899f, 71.41897f }.weighed(536.0317423105589f),
    Solid{ Solid::BOX, -15.65575f, 10.70449f, 40.96379f, 9.37816f, 32.60899f, 65.33621f }.weighed(506.82977761977236f),
    Solid{ Solid::BOX, -7.05f, 10.70449f, 47.04655f, 9.35f, 32.60899f, 59.25345f }.weighed(510.5535601855954f),
    Solid{ Solid::BOX, 1.42255f, 10.70449f, 53.12931f, 8.7411f, 32.60899f, 53.17069f }.weighed(465.8739582627022f),
    Solid{ Solid::BOX, 9.62457f, 10.70449f, 59.21207f, 9.79914f, 32.60899f, 47.08793f }.weighed(504.2266233661794f),
    Solid{ Solid::BOX, 18.37859f, 10.70449f, 65.29483f, 9.75317f, 32.60899f, 41.00517f }.weighed(472.3462740104005f),
    Solid{ Solid::BOX, 26.58061f, 10.70449f, 71.3f, 10.81121f, 32.60899f, 35.f }.weighed(519.5545297028439f),
    Solid{ Solid::BOX, 35.33462f, 10.70449f, 71.3f, 10.76524f, 32.60899f, 35.f }.weighed(489.62614344008034f),
    Solid{ Solid::BOX, 43.53664f, 10.70449f, 71.3f, 11.82328f, 32.60899f, 35.f }.weighed(538.6906554195739f),
    Solid{ Solid::BOX, 52.29066f, 10.70449f, 71.3f, 11.77731f, 32.60899f, 35.f }.weighed(510.52281863844837f),
    Solid{ Solid::BOX, 59.0375f, 10.70449f, 71.3f, 9.925f, 32.60899f, 35.f }.weighed(385.8366265002114f),
};
inline const Of vibraphone_of[] = { Of::ALUMINIUM, Of::ALUMINIUM, Of::ALUMINIUM, Of::ALUMINIUM, Of::ALUMINIUM, Of::ALUMINIUM, Of::ALUMINIUM };
inline const Solid vibraphone_parts[] = {
    { Solid::BOX, 0.f, 0.f, 66.f, 37.5f, 38.f, 14.2f },
    { Solid::BOX, 0.f, 0.f, 5.f, 6.4f, 34.f, 61.f },
    { Solid::BOX, 0.f, 19.6f, 66.f, 6.f, 4.f, 7.f },
    { Solid::BOX, -17.2f, 0.f, 0.f, 2.f, 30.f, 66.f },
    { Solid::BOX, 17.2f, 0.f, 0.f, 2.f, 30.f, 66.f },
    { Solid::CYLINDER, 21.6f, 0.f, 60.f, 2.8f, 14.f },
};
inline const Of videosynth_of[] = { Of::BEECH, Of::BEECH };
inline const Solid videosynth_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 56.f, 34.f, 11.f },
};
inline const Of viola_of[] = { Of::MAPLE, Of::MAPLE, Of::SPRUCE, Of::SPRUCE, Of::MAPLE, Of::EBONY, Of::MAPLE, Of::MAPLE, Of::EBONY, Of::EBONY, Of::GUT, Of::GUT, Of::GUT, Of::SPRING_STEEL, Of::MAPLE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::BEECH };
inline const Solid viola_parts[] = {
    Solid{ Solid::BOX, 13.37557f, 0.f, 138.0214f, 41.f, 23.7f, 3.8f, 0.f, -6.f }.weighed(33.29761f),
    Solid{ Solid::BOX, 13.09335f, 0.f, 136.43017f, 41.f, 23.7f, 1.6f, 0.f, -6.f }.weighed(158.2462f),
    Solid{ Solid::BOX, 16.02042f, -1.74933f, 138.26395f, 0.60133f, 0.60133f, 7.06492f, 0.f, -6.f }.weighed(0.91582f),
    Solid{ Solid::BOX, 13.66303f, 0.f, 141.63749f, 41.f, 23.7f, 2.028f, 0.f, -6.f }.weighed(94.63999f),
    Solid{ Solid::BOX, -13.31818f, 0.f, 143.08875f, 17.568f, 3.9f, 3.93095f, 0.f, -6.f }.weighed(49.13329f),
    Solid{ Solid::BOX, -6.39693f, 0.f, 143.67978f, 31.f, 4.5f, 4.74225f, 0.f, -6.f }.weighed(72.60973f),
    Solid{ Solid::BOX, -28.05791f, 0.f, 144.27281f, 12.5f, 6.3f, 4.68f, 0.f, -6.f }.weighed(57.61647f),
    Solid{ Solid::BOX, 15.93044f, 0.f, 145.05837f, 0.7f, 4.6f, 4.29f, 0.f, -6.f }.weighed(3.59126f),
    Solid{ Solid::BOX, 28.01381f, 0.f, 139.911f, 12.2f, 4.2f, 6.06763f, 0.f, -6.f }.weighed(25.02533f),
    Solid{ Solid::BOX, 30.16552f, 4.265f, 137.10543f, 7.9f, 9.97f, 8.12f, 0.f, -6.f }.weighed(60.33333f),
    Solid{ Solid::BOX, 0.42417f, 1.33188f, 143.1477f, 44.164f, 1.12425f, 5.42408f, 0.f, -6.f }.weighed(0.78032f),
    Solid{ Solid::BOX, 0.43142f, 0.44396f, 143.1477f, 44.164f, 0.50808f, 5.56274f, 0.f, -6.f }.weighed(0.46208f),
    Solid{ Solid::BOX, 0.43142f, -0.44396f, 143.1477f, 44.164f, 0.50808f, 5.56274f, 0.f, -6.f }.weighed(0.29573f),
    Solid{ Solid::BOX, 0.42417f, -1.33188f, 143.1477f, 44.164f, 1.12425f, 5.42408f, 0.f, -6.f }.weighed(0.50448f),
    Solid{ Solid::BOX, 12.90497f, 0.f, 148.65799f, 1.6f, 75.9f, 4.f, 0.f, -6.f }.weighed(72.17846f),
    Solid{ Solid::CYLINDER, 7.30624f, 0.40684f, 0.f, 16.87394f, 1.45f }.weighed(1412.7421f),
    Solid{ Solid::CYLINDER, 7.30624f, 0.40684f, 0.f, 1.f, 24.f }.weighed(111.74017f),
    Solid{ Solid::BOX, 15.8299f, 0.20342f, 23.f, 19.04732f, 2.40684f, 2.f }.weighed(79.3922f),
    Solid{ Solid::CYLINDER, 24.35356f, 0.f, 24.f, 1.f, 109.f }.weighed(507.48659f),
    Solid{ Solid::BOX, 24.35356f, 0.f, 133.f, 1.6f, 26.34f, 8.9f }.weighed(405.98753f),
};
inline const Of violin_of[] = { Of::MAPLE, Of::EBONY, Of::MAPLE, Of::EBONY, Of::EBONY, Of::MAPLE, Of::EBONY, Of::SPRUCE, Of::GUT, Of::GUT, Of::GUT, Of::SPRING_STEEL, Of::MAPLE, Of::MAPLE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::BEECH };
inline const Solid violin_parts[] = {
    Solid{ Solid::BOX, 11.63113f, 0.f, 133.14462f, 35.5f, 20.5f, 5.8f, 0.f, -6.f }.weighed(237.92318f),
    Solid{ Solid::BOX, 25.15603f, 4.8f, 139.69771f, 5.5f, 5.9f, 0.6f, 0.f, -6.f }.weighed(21.8064f),
    Solid{ Solid::BOX, -8.47434f, 0.f, 140.62009f, 21.f, 3.f, 2.f, 0.f, -6.f }.weighed(51.07725f),
    Solid{ Solid::BOX, -5.82079f, 0.f, 142.33512f, 26.f, 3.6f, 0.7f, 0.f, -6.f }.weighed(42.19488f),
    Solid{ Solid::BOX, -18.71822f, 0.f, 145.37481f, 0.5f, 3.1f, 0.6f, 0.f, -6.f }.weighed(1.0416f),
    Solid{ Solid::BOX, 13.89687f, 0.f, 140.55395f, 0.5f, 4.5f, 3.3f, 0.f, -6.f }.weighed(5.23462f),
    Solid{ Solid::BOX, 25.00431f, 0.f, 138.8788f, 9.f, 4.2f, 0.9f, 0.f, -6.f }.weighed(16.04534f),
    Solid{ Solid::BOX, 14.01712f, 1.2f, 134.71777f, 0.6f, 0.6f, 5.78354f, 0.f, -6.f }.weighed(0.7132f),
    Solid{ Solid::BOX, 3.25019f, 1.406f, 140.13434f, 44.3f, 0.718f, 2.65f, 0.f, -6.f }.weighed(0.34039f),
    Solid{ Solid::BOX, 3.25019f, 0.46867f, 140.13434f, 44.3f, 0.37267f, 2.65f, 0.f, -6.f }.weighed(0.27285f),
    Solid{ Solid::BOX, 3.25019f, -0.46867f, 140.13434f, 44.3f, 0.37267f, 2.65f, 0.f, -6.f }.weighed(0.19443f),
    Solid{ Solid::BOX, 3.25019f, -1.406f, 140.13434f, 44.3f, 0.718f, 2.65f, 0.f, -6.f }.weighed(0.19826f),
    Solid{ Solid::BOX, -24.06377f, 0.f, 144.00861f, 10.75f, 5.6f, 3.4f, 0.f, -6.f }.weighed(75.16768f),
    Solid{ Solid::BOX, 10.58564f, 0.f, 143.66871f, 1.4f, 74.9f, 3.f, 0.f, -6.f }.weighed(57.98196f),
    Solid{ Solid::CYLINDER, 3.74388f, 0.2073f, 0.f, 16.31488f, 1.45f }.weighed(1339.99601f),
    Solid{ Solid::CYLINDER, 3.74388f, 0.2073f, 0.f, 1.f, 24.f }.weighed(111.74017f),
    Solid{ Solid::BOX, 12.80013f, 0.10365f, 23.f, 20.1125f, 2.2073f, 2.f }.weighed(84.33443f),
    Solid{ Solid::CYLINDER, 21.85638f, 0.f, 24.f, 1.f, 105.30967f }.weighed(490.30501f),
    Solid{ Solid::BOX, 21.85638f, 0.f, 129.30967f, 1.6f, 23.16f, 8.55f }.weighed(362.01286f),
};
inline const Of whistle_of[] = { Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::RUBBER, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid whistle_parts[] = {
    Solid{ Solid::BOX, 0.f, 2.25f, 142.f, 8.2f, 1.2f, 7.7f }.weighed(53.41644f),
    Solid{ Solid::BOX, 0.f, -3.1f, 141.75f, 8.4f, 9.7f, 8.2f }.weighed(80.89884f),
    Solid{ Solid::BOX, 0.f, 4.8f, 143.95f, 7.2f, 3.9f, 3.8f }.weighed(11.54094f),
    Solid{ Solid::BOX, 0.f, 7.35f, 144.38f, 2.9f, 1.2f, 2.94f }.weighed(7.21561f),
    Solid{ Solid::CYLINDER, 0.f, 2.25f, 0.f, 16.99511f, 1.45f }.weighed(1428.83337f),
    Solid{ Solid::CYLINDER, 0.f, 2.25f, 0.f, 1.f, 140.f }.weighed(651.81764f),
    Solid{ Solid::BOX, 0.f, 2.25f, 140.f, 8.2f, 1.2f, 2.f }.weighed(15.07488f),
};
inline const Of wood_hoop_snare_of[] = { Of::MAPLE_PLY, Of::CALFSKIN, Of::MAPLE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::BEECH };
inline const Solid wood_hoop_snare_parts[] = {
    Solid{ Solid::BOX, 0.f, -6.65f, 56.f, 38.8f, 38.8f, 14.f }.weighed(2135.17072f),
    Solid{ Solid::BOX, 0.f, -6.65f, 70.f, 35.6f, 35.6f, 0.08f }.weighed(95.55669f),
    Solid{ Solid::BOX, 0.f, 9.35f, 75.08f, 1.4f, 33.4f, 1.4f }.weighed(29.86644f),
    Solid{ Solid::CYLINDER, 0.f, 13.15f, 0.f, 1.95f, 57.f }.weighed(222.30412f),
    Solid{ Solid::CYLINDER, -17.1473f, -16.55f, 0.f, 1.95f, 57.f }.weighed(222.30412f),
    Solid{ Solid::CYLINDER, 17.1473f, -16.55f, 0.f, 1.95f, 57.f }.weighed(222.30412f),
};
inline const Of woodblock_of[] = { Of::RUBBER, Of::ROSEWOOD, Of::ROSEWOOD, Of::BIRCH, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid woodblock_parts[] = {
    Solid{ Solid::BOX, 0.f, -14.65f, 80.f, 21.f, 7.4f, 0.8f }.weighed(19.17133f),
    Solid{ Solid::BOX, 0.f, -14.65f, 80.8f, 21.f, 7.4f, 3.72f }.weighed(368.24483f),
    Solid{ Solid::BOX, 0.f, -14.65f, 84.42f, 21.f, 7.4f, 2.88f }.weighed(365.65048f),
    Solid{ Solid::BOX, 0.f, 2.1f, 92.6f, 3.f, 32.5f, 3.f }.weighed(23.65838f),
    Solid{ Solid::CYLINDER, 0.f, -14.65f, 0.f, 14.f, 1.45f }.weighed(1064.8587f),
    Solid{ Solid::CYLINDER, 0.f, -14.65f, 0.f, 1.f, 78.f }.weighed(363.15554f),
    Solid{ Solid::BOX, 0.f, -14.65f, 78.f, 21.f, 9.f, 2.f }.weighed(289.548f),
};
inline const Of xylophone_of[] = { Of::IRON, Of::IRON, Of::IRON, Of::WALNUT, Of::WALNUT, Of::ROSEWOOD, Of::ROSEWOOD, Of::ROSEWOOD, Of::ROSEWOOD, Of::ROSEWOOD, Of::ROSEWOOD, Of::ROSEWOOD, Of::ROSEWOOD, Of::ROSEWOOD, Of::ROSEWOOD, Of::ROSEWOOD, Of::BIRCH, Of::BIRCH, Of::BEECH };
inline const Solid xylophone_parts[] = {
    Solid{ Solid::BOX, 0.f, 0.f, 0.f, 140.f, 80.f, 4.8f }.weighed(5649.241467795227f),
    Solid{ Solid::BOX, -67.6f, 0.f, 4.8f, 4.2f, 81.f, 86.4f }.weighed(5195.057400000003f),
    Solid{ Solid::BOX, 67.6f, 0.f, 4.8f, 4.2f, 41.f, 86.4f }.weighed(3943.417400000004f),
    Solid{ Solid::BOX, 0.f, 0.f, 80.3f, 133.f, 80.f, 6.4f }.weighed(1894.5331199999946f),
    Solid{ Solid::BOX, 0.f, 0.31674f, 83.5f, 136.6f, 61.41451f, 7.63837f }.weighed(904.7002058971229f),
    Solid{ Solid::BOX, -59.22f, 0.40817f, 61.84586f, 11.36f, 73.38365f, 31.24833f }.weighed(2041.4957938026964f),
    Solid{ Solid::BOX, -47.88f, 0.37286f, 66.91136f, 13.88f, 67.13933f, 26.15957f }.weighed(1719.422380555523f),
    Solid{ Solid::BOX, -36.54f, -0.34061f, 71.80002f, 11.36f, 61.43518f, 21.25347f }.weighed(1454.5766320180483f),
    Solid{ Solid::BOX, -23.94f, 0.31114f, 74.12293f, 11.36f, 56.22448f, 18.90149f }.weighed(1236.0356214518106f),
    Solid{ Solid::BOX, -12.6f, 0.28423f, 76.65568f, 13.88f, 51.46453f, 16.34548f }.weighed(1055.0488888829204f),
    Solid{ Solid::BOX, -1.26f, -0.25964f, 79.10001f, 11.36f, 47.11635f, 13.88371f }.weighed(904.5974046414522f),
    Solid{ Solid::BOX, 11.34f, 0.23718f, 80.26146f, 11.36f, 43.14431f, 12.69319f }.weighed(779.0429100633046f),
    Solid{ Solid::BOX, 22.68f, 0.21666f, 81.52784f, 13.88f, 39.51587f, 11.40355f }.weighed(673.8490405359662f),
    Solid{ Solid::BOX, 34.02f, -0.19792f, 82.75f, 11.36f, 36.20132f, 10.16395f }.weighed(585.3594682457078f),
    Solid{ Solid::BOX, 46.62f, 0.1808f, 83.33073f, 11.36f, 33.17349f, 9.55415f }.weighed(510.6213438747982f),
    Solid{ Solid::BOX, 57.96f, 0.16516f, 83.96392f, 13.88f, 30.40759f, 8.89771f }.weighed(447.24473111987754f),
    Solid{ Solid::BOX, -26.f, 30.75f, 94.7f, 3.f, 36.5f, 3.f }.weighed(31.648404392261f),
    Solid{ Solid::BOX, 26.f, 30.75f, 94.7f, 3.f, 36.5f, 3.f }.weighed(31.648404392261f),
};

namespace forms {
namespace accordion {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -14.6f, -0.625f, 102.5f, 2.4f, 17.6f, 17.8f, 0.f, -90.f }.weighed(477.64645f), Of::BLACK_LACQUER },
        { Solid{ Solid::BOX, -14.6f, -0.625f, 55.f, 2.4f, 17.6f, 17.8f, 0.f, -90.f }.weighed(477.64645f), Of::BLACK_LACQUER },
        { Solid{ Solid::BOX, -8.3f, 7.9f, 55.7f, 48.5f, 3.55f, 5.6f, 0.f, -90.f }.weighed(1160.69841f), Of::BLACK_LACQUER },
        { Solid{ Solid::BOX, 2.1f, -0.175f, 58.95f, 42.f, 17.9f, 15.8f, 0.f, -90.f }.weighed(250.68406f), Of::CARD },
        { Solid{ Solid::BOX, 14.8f, 0.175f, 58.8f, 42.3f, 19.7f, 17.4f, 0.f, -90.f }.weighed(4001.25989f), Of::BIRCH_PLY },
        { Solid{ Solid::BOX, -14.80455f, 5.275f, 96.91f, 5.56f, 6.f, 16.40911f, 0.f, -90.f }.weighed(136.97033f), Of::MAPLE },
        { Solid{ Solid::BOX, -14.92966f, 5.275f, 91.27f, 6.068f, 6.f, 16.15889f, 0.f, -90.f }.weighed(135.01444f), Of::MAPLE },
        { Solid{ Solid::BOX, -15.03871f, 5.275f, 85.63f, 6.068f, 6.f, 15.94079f, 0.f, -90.f }.weighed(132.73048f), Of::MAPLE },
        { Solid{ Solid::BOX, -15.13377f, 5.275f, 79.99f, 6.068f, 6.f, 15.75067f, 0.f, -90.f }.weighed(131.35973f), Of::MAPLE },
        { Solid{ Solid::BOX, -15.21664f, 5.275f, 74.35f, 6.14834f, 6.f, 15.58494f, 0.f, -90.f }.weighed(129.26548f), Of::MAPLE },
        { Solid{ Solid::BOX, -15.28887f, 5.275f, 69.53167f, 5.48333f, 6.f, 15.44048f, 0.f, -90.f }.weighed(111.78381f), Of::MAPLE },
        { Solid{ Solid::BOX, -15.35183f, 5.275f, 64.04834f, 6.46166f, 6.f, 15.31456f, 0.f, -90.f }.weighed(126.63264f), Of::MAPLE },
        { Solid{ Solid::BOX, -15.40671f, 5.275f, 58.565f, 6.305f, 6.f, 15.20479f, 0.f, -90.f }.weighed(125.40363f), Of::MAPLE },
        { Solid{ Solid::BOX, -15.45455f, 4.485f, 57.43f, 1.8f, 4.42f, 15.10911f, 0.f, -90.f }.weighed(31.4269f), Of::MAPLE },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, -1.5f, -0.175f, 0.f, 20.f, 1.45f }.weighed(1864.68305f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, -1.5f, -0.175f, 0.f, 1.f, 53.f }.weighed(246.75954f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -1.5f, -0.175f, 53.f, 49.f, 20.f, 2.f }.weighed(1501.36f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 14, 0, nullptr, 0, 0x7ffeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x38000ull, false },
    };
}
namespace agogo {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 0.444f, -19.8f, 85.9f, 15.388f, 13.9f, 4.2f }.weighed(187.45883f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -6.05f, -5.3f, 82.3f, 9.6f, 18.5f, 9.6f }.weighed(315.6301f), Of::IRON },
        { Solid{ Solid::BOX, 6.95f, -6.15f, 85.f, 7.8f, 14.8f, 7.8f }.weighed(198.0491f), Of::IRON },
        { Solid{ Solid::BOX, 1.75f, 13.45f, 95.7f, 1.8f, 26.6f, 1.8f }.weighed(28.41696f), Of::BEECH },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 0.75f, -18.35f, 0.f, 16.19857f, 1.45f }.weighed(1325.16903f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.75f, -18.35f, 0.f, 1.f, 68.f }.weighed(316.59714f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.75f, -18.35f, 68.f, 13.f, 13.f, 2.f }.weighed(258.908f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 4, 0, nullptr, 0, 0x1eull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0xe0ull, false },
    };
}
namespace airbed {
    enum { HEAD, FOOT, SUITCASE, WRECK0 };
    inline const Part head[] = {
        { { Solid::BOX, -9.f, -30.5f, -14.f, 44.f, 61.f, 14.f }, Of::RUBBER },
    };
    inline const Part foot[] = {
        { { Solid::BOX, -9.f, 17.5f, -14.f, 44.f, 35.f, 14.f }, Of::RUBBER },
    };
    inline const Part suitcase[] = {
        { { Solid::BOX, 0.f, 0.f, 0.f, 37.9f, 40.8f, 11.8f }, Of::LEATHER },
        { { Solid::BOX, 0.f, 0.f, -2.f, 34.f, 36.f, 2.f }, Of::RUBBER },
    };
    inline const Part wreck0[] = {
        { { Solid::BOX, -9.f, 48.9f, 4.f, 3.6f, 2.4f, 4.f }, Of::NYLON },
        { { Solid::BOX, 23.f, -39.f, 0.f, 15.f, 13.4f, 8.7f }, Of::NYLON },
        { { Solid::BOX, 15.1f, 35.9f, 2.8f, 10.2f, 21.4f, 7.9f }, Of::NYLON },
        { { Solid::CYLINDER, -9.f, 20.f, 0.f, 1.9f, 16.5f }, Of::NYLON },
        { { Solid::BOX, 20.4f, 19.f, 3.9f, 21.f, 10.f, 13.6f }, Of::NYLON },
        { { Solid::BOX, 21.7f, 7.f, 3.4f, 24.6f, 11.6f, 15.8f }, Of::NYLON },
        { { Solid::BOX, 23.4f, -7.5f, 2.6f, 28.8f, 13.6f, 18.4f }, Of::NYLON },
    };
    inline const Form LIST[] = {
        { "head", head, 1 },
        { "foot", foot, 1 },
        { "suitcase", suitcase, 2 },
        { "wreck0", wreck0, 7, 0, nullptr, 0, 0x1faull, false },
    };
}
namespace alto_sax {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 4.20162f, 0.f, 96.97628f, 11.4f, 1.f, 1.f }.weighed(44.43469f), Of::BRASS },
        { Solid{ Solid::BOX, -0.99838f, 0.f, 90.63628f, 5.24233f, 5.24233f, 45.36372f }.weighed(321.74874f), Of::BRASS },
        { Solid{ Solid::BOX, 9.40162f, 0.f, 89.58488f, 6.868f, 6.868f, 11.99281f }.weighed(227.37526f), Of::BRASS },
        { Solid{ Solid::BOX, 10.95f, 0.f, 98.82589f, 15.09675f, 12.f, 14.59016f }.weighed(241.51822f), Of::BRASS },
        { Solid{ Solid::BOX, -6.24838f, 0.f, 134.47242f, 13.55516f, 3.05516f, 13.05516f }.weighed(57.10191f), Of::BRASS },
        { Solid{ Solid::BOX, -14.99838f, 0.f, 144.72f, 7.f, 3.26f, 2.56f }.weighed(34.109f), Of::RUBBER },
        { Solid{ Solid::BOX, 9.40162f, 2.696f, 90.33628f, 6.384f, 5.992f, 10.49f }.weighed(92.65614f), Of::BRASS },
        { Solid{ Solid::BOX, -0.99838f, -1.53558f, 92.73628f, 3.3f, 5.07116f, 23.80368f }.weighed(82.6493f), Of::BRASS },
        { Solid{ Solid::BOX, 8.80662f, 3.51144f, 90.63628f, 5.89f, 2.19365f, 10.05f }.weighed(158.8475f), Of::BRASS },
        { Solid{ Solid::BOX, -1.74838f, 2.07168f, 114.6f, 4.3f, 2.20834f, 10.4f }.weighed(120.79508f), Of::BRASS },
        { Solid{ Solid::BOX, -2.40585f, 2.21571f, 100.6f, 4.63771f, 2.48713f, 10.8f }.weighed(137.7159f), Of::BRASS },
        { Solid{ Solid::BOX, 1.10855f, 2.1542f, 91.65f, 3.30711f, 4.86823f, 10.65f }.weighed(168.0634f), Of::BRASS },
        { Solid{ Solid::BOX, 0.67585f, 1.2288f, 120.4f, 2.24426f, 3.77492f, 13.5f }.weighed(126.71406f), Of::BRASS },
        { Solid{ Solid::BOX, -3.32359f, -0.57926f, 105.2f, 2.61268f, 4.11187f, 15.8f }.weighed(150.03319f), Of::BRASS },
        { Solid{ Solid::BOX, -0.22338f, -1.8044f, 124.5f, 3.05f, 2.20012f, 10.1f }.weighed(75.34996f), Of::BRASS },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, -0.99838f, -7.5f, 0.f, 17.97618f, 1.45f }.weighed(1563.34912f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, -0.99838f, -7.5f, 0.f, 1.f, 121.02997f }.weighed(563.49621f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -0.99838f, -4.58648f, 120.47997f, 1.1f, 5.82704f, 1.1f }.weighed(28.14393f), Of::SPRING_STEEL },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 15, 0, nullptr, 0, 0xfffeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x70000ull, false },
    };
}
namespace anvil {
    enum { ANVIL, WRECK0 };
    inline const Part anvil[] = {
        { { Solid::BOX, 0.f, 0.f, -0.5f, 0.95f, 1.5f, 0.24f }, Of::CAST_IRON },
        { { Solid::BOX, 0.f, 0.f, -0.28f, 0.5f, 0.75f, 0.42f }, Of::CAST_IRON },
        { { Solid::BOX, 0.f, 0.f, 0.14f, 0.66f, 1.7f, 0.36f }, Of::CAST_IRON },
    };
    inline const Part wreck0[] = {
        { { Solid::BOX, -8.f, -0.8f, 6.f, 15.f, 7.4f, 19.f }, Of::SPRING_STEEL },
        { { Solid::BOX, -2.6f, 0.f, 88.f, 6.f, 2.f, 88.f }, Of::SPRING_STEEL },
        { { Solid::CYLINDER, 0.f, 0.f, 6.f, 2.4f, 171.f }, Of::SPRING_STEEL },
    };
    inline const Form LIST[] = {
        { "anvil", anvil, 3 },
        { "wreck0", wreck0, 3, 0, nullptr, 0, 0xdull, false },
    };
}
namespace applause_hands {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 0.f, 0.f, 78.5f, 65.6f, 24.f, 12.2f }.weighed(1219.12191f), Of::IRON },
        { Solid{ Solid::BOX, -22.6f, -5.532f, 85.1f, 7.4f, 8.696f, 20.2f }.weighed(211.60422f), Of::BEECH },
        { Solid{ Solid::BOX, -12.9f, -5.532f, 85.1f, 7.4f, 8.696f, 20.2f }.weighed(211.60422f), Of::BEECH },
        { Solid{ Solid::BOX, -3.2f, -5.532f, 85.1f, 7.4f, 8.696f, 20.2f }.weighed(211.60422f), Of::BEECH },
        { Solid{ Solid::BOX, 6.5f, -5.532f, 85.1f, 7.4f, 8.696f, 20.2f }.weighed(211.60422f), Of::BEECH },
        { Solid{ Solid::BOX, 16.2f, -5.532f, 85.1f, 7.4f, 8.696f, 20.2f }.weighed(211.60422f), Of::BEECH },
        { Solid{ Solid::BOX, -22.6f, 5.668f, 85.1f, 7.4f, 8.696f, 20.2f }.weighed(211.60422f), Of::BEECH },
        { Solid{ Solid::BOX, -12.9f, 5.668f, 85.1f, 7.4f, 8.696f, 20.2f }.weighed(211.60422f), Of::BEECH },
        { Solid{ Solid::BOX, -3.2f, 5.668f, 85.1f, 7.4f, 8.696f, 20.2f }.weighed(211.60422f), Of::BEECH },
        { Solid{ Solid::BOX, 6.5f, 5.668f, 85.1f, 7.4f, 8.696f, 20.2f }.weighed(211.60422f), Of::BEECH },
        { Solid{ Solid::BOX, 16.2f, 5.668f, 85.1f, 7.4f, 8.696f, 20.2f }.weighed(211.60422f), Of::BEECH },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, -3.2f, 0.f, 0.f, 14.f, 1.45f }.weighed(1064.8587f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, -3.2f, 0.f, 0.f, 1.f, 76.f }.weighed(353.84386f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -3.2f, 0.f, 76.f, 58.f, 24.f, 2.f }.weighed(2132.544f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 11, 0, nullptr, 0, 0xffeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x7000ull, false },
    };
}
namespace automaton {
    enum { WRECK0 };
    inline const Part wreck0[] = {
        { { Solid::CYLINDER, 0.f, 0.f, 6.f, 3.f, 15.f }, Of::BEECH },
        { { Solid::BOX, 0.f, 0.f, 20.f, 26.f, 22.f, 58.f }, Of::BEECH },
        { { Solid::BOX, 0.f, 0.f, 78.f, 38.f, 32.f, 57.f }, Of::BEECH },
        { { Solid::BOX, 0.f, 0.f, 135.f, 56.f, 26.f, 63.f }, Of::BEECH },
    };
    inline const Form LIST[] = {
        { "wreck0", wreck0, 4, 0, nullptr, 0, 0x1eull, false },
    };
}
namespace axe {
    enum { AXE, WRECK0 };
    inline const Part axe[] = {
        { { Solid::BOX, 0.f, 0.f, -3.2f, 11.f, 0.8f, 6.4f }, Of::SPRING_STEEL },
    };
    inline const Part wreck0[] = {
        { { Solid::BOX, -4.f, -1.8f, 6.f, 3.f, 7.6f, 117.f }, Of::SPRING_STEEL },
        { { Solid::CYLINDER, 0.f, 0.f, 6.f, 2.f, 120.f }, Of::SPRING_STEEL },
        { { Solid::BOX, -2.f, -1.f, 43.f, 35.f, 6.4f, 89.f }, Of::SPRING_STEEL },
    };
    inline const Form LIST[] = {
        { "axe", axe, 1 },
        { "wreck0", wreck0, 3, 0, nullptr, 0, 0xdull, false },
    };
}
namespace baffle {
    enum { WRECK0 };
    inline const Part wreck0[] = {
        { { Solid::BOX, 0.f, 45.f, 0.f, 42.f, 6.f, 6.f }, Of::BEECH },
        { { Solid::BOX, 0.f, 0.f, 6.f, 8.f, 110.f, 154.f }, Of::BEECH },
    };
    inline const Form LIST[] = {
        { "wreck0", wreck0, 2, 0, nullptr, 0, 0x5ull, false },
    };
}
namespace bagpipe {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -3.392f, 0.f, 129.195f, 21.03067f, 4.212f, 94.f }.weighed(997.91057f), Of::GRENADILLA },
        { Solid{ Solid::BOX, -3.336f, 0.f, 152.69501f, 20.03066f, 3.1f, 40.56667f }.weighed(234.8849f), Of::IVORY_SUBSTITUTE },
        { Solid{ Solid::BOX, 17.204f, 0.f, 127.444f, 1.9f, 1.9f, 25.7f }.weighed(64.44223f), Of::EBONY },
        { Solid{ Solid::BOX, 28.3f, 0.f, 77.1f, 3.6f, 3.6f, 47.1f }.weighed(235.642f), Of::EBONY },
        { Solid{ Solid::BOX, 28.3f, 1.5655f, 108.22f, 0.76f, 1.76f, 1.64f }.weighed(0.9571f), Of::RUBBER },
        { Solid{ Solid::BOX, 28.3f, 1.62234f, 104.85333f, 0.79333f, 1.79333f, 1.69f }.weighed(0.98069f), Of::RUBBER },
        { Solid{ Solid::BOX, 28.3f, 1.67919f, 101.48667f, 0.82667f, 1.82667f, 1.74f }.weighed(1.00517f), Of::RUBBER },
        { Solid{ Solid::BOX, 28.3f, 1.73603f, 98.12f, 0.86f, 1.86f, 1.79f }.weighed(1.03053f), Of::RUBBER },
        { Solid{ Solid::BOX, 28.3f, 1.79287f, 94.75333f, 0.89333f, 1.89333f, 1.84f }.weighed(1.05679f), Of::RUBBER },
        { Solid{ Solid::BOX, 28.3f, 1.84972f, 91.38667f, 0.92667f, 1.92667f, 1.89f }.weighed(1.08394f), Of::RUBBER },
        { Solid{ Solid::BOX, 28.3f, 1.90656f, 88.02f, 0.96f, 1.96f, 1.94f }.weighed(1.11198f), Of::RUBBER },
        { Solid{ Solid::BOX, 28.3f, -1.52477f, 110.62f, 0.76f, 1.76f, 1.64f }.weighed(0.9571f), Of::RUBBER },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, -7.908f, 0.f, 0.f, 18.36123f, 1.45f }.weighed(1618.20705f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, -7.908f, 0.f, 0.f, 1.f, 110.f }.weighed(512.14243f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -7.908f, 0.f, 110.f, 7.4f, 8.6f, 2.f }.weighed(97.49648f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 12, 0, nullptr, 0, 0x1ffeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0xe000ull, false },
    };
}
namespace bagpipe_trumpet {
    enum { WRECKHORN, HOLDER };
    inline const Part wreckhorn[] = {
        { Solid{ Solid::BOX, -29.71283f, 2.45f, 139.5f, 19.5f, 13.f, 13.f }.weighed(107.51315f), Of::LEATHER },
        { Solid{ Solid::BOX, -30.49283f, 2.45f, 150.225f, 6.2634f, 1.9734f, 73.6f }.weighed(179.09529f), Of::BRASS },
        { Solid{ Solid::BOX, -10.33133f, 2.45f, 144.641f, 6.263f, 2.718f, 2.718f }.weighed(104.36489f), Of::BRASS },
        { Solid{ Solid::BOX, 5.13717f, -0.15f, 132.13374f, 2.2f, 2.2f, 16.4f }.weighed(134.90863f), Of::BRASS },
        { Solid{ Solid::BOX, 1.36191f, 0.765f, 135.03374f, 9.05052f, 3.33f, 4.7f }.weighed(29.40148f), Of::BRASS },
        { Solid{ Solid::BOX, 7.53717f, -0.15f, 132.13374f, 2.2f, 2.2f, 16.4f }.weighed(135.23308f), Of::BRASS },
        { Solid{ Solid::BOX, 7.53717f, 1.65069f, 135.23374f, 1.5f, 5.10139f, 4.3f }.weighed(14.27733f), Of::BRASS },
        { Solid{ Solid::BOX, 9.93717f, -0.15f, 132.13374f, 2.2f, 2.2f, 16.4f }.weighed(135.23308f), Of::BRASS },
        { Solid{ Solid::BOX, 16.18218f, 0.765f, 135.03374f, 13.99002f, 3.33f, 4.7f }.weighed(45.42758f), Of::BRASS },
        { Solid{ Solid::BOX, 9.36867f, 2.45f, 145.25f, 33.137f, 1.5f, 1.5f }.weighed(89.70585f), Of::BRASS },
        { Solid{ Solid::BOX, 0.93717f, -0.15f, 137.38374f, 0.5f, 5.2f, 8.61626f }.weighed(28.04293f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 14.13717f, -0.15f, 137.38374f, 0.5f, 5.2f, 8.61626f }.weighed(28.04293f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 28.18717f, 1.15f, 135.78374f, 6.5f, 4.6f, 11.21626f }.weighed(40.77852f), Of::BRASS },
        { Solid{ Solid::BOX, 17.93717f, -0.15f, 136.63374f, 16.f, 1.5f, 1.5f }.weighed(17.03352f), Of::BRASS },
        { Solid{ Solid::BOX, -3.41283f, -1.45f, 136.75124f, 18.365f, 3.865f, 9.88126f }.weighed(43.3741f), Of::BRASS },
        { Solid{ Solid::BOX, 16.f, -2.75f, 139.8f, 46.92567f, 12.4f, 12.4f }.weighed(187.27763f), Of::BRASS },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 5.13717f, -0.15f, 0.f, 17.16762f, 1.45f }.weighed(1451.93854f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 5.13717f, -0.15f, 0.f, 1.f, 130.13374f }.weighed(605.88191f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 5.13717f, -0.15f, 130.13374f, 2.6f, 4.74f, 4.36f }.weighed(108.55994f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckhorn", wreckhorn, 16, 0, nullptr, 0, 0x1fffeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0xe0000ull, false },
    };
}
namespace ball {
    enum { DRUM, BAT, WRECK0 };
    inline const Part drum[] = {
        { { Solid::CYLINDER, 0.f, 0.f, 0.f, 9.5f, 12.f }, Of::BEECH },
    };
    inline const Part bat[] = {
        { { Solid::CYLINDER, 0.f, 0.f, 0.f, 7.8f, 1.f }, Of::BEECH },
    };
    inline const Part wreck0[] = {
        { { Solid::BOX, 8.74f, 0.f, 0.f, 1.f, 6.935f, 12.4f, 0.f }, Of::BEECH },
        { { Solid::BOX, 6.180113267570426f, 6.180113267570425f, 0.f, 1.f, 6.935f, 12.4f, 45.f }, Of::BEECH },
        { { Solid::BOX, 5.351706512273934e-16f, 8.74f, 0.f, 1.f, 6.935f, 12.4f, 90.f }, Of::BEECH },
        { { Solid::BOX, -6.180113267570425f, 6.180113267570426f, 0.f, 1.f, 6.935f, 12.4f, 135.f }, Of::BEECH },
        { { Solid::BOX, -8.74f, 1.0703413024547867e-15f, 0.f, 1.f, 6.935f, 12.4f, 180.f }, Of::BEECH },
        { { Solid::BOX, -6.180113267570427f, -6.180113267570425f, 0.f, 1.f, 6.935f, 12.4f, 225.f }, Of::BEECH },
        { { Solid::BOX, -1.60551195368218e-15f, -8.74f, 0.f, 1.f, 6.935f, 12.4f, 270.f }, Of::BEECH },
        { { Solid::BOX, 6.180113267570424f, -6.180113267570427f, 0.f, 1.f, 6.935f, 12.4f, 315.f }, Of::BEECH },
        { { Solid::CYLINDER, 0.f, 0.f, 12.f, 7.9f, 45.f }, Of::BEECH },
        { { Solid::BOX, -9.6f, 1.4f, 12.f, 9.f, 5.8f, 46.f }, Of::BEECH },
        { { Solid::CYLINDER, -13.f, 0.f, 0.f, 0.9f, 58.5f }, Of::BEECH },
    };
    inline const Form LIST[] = {
        { "drum", drum, 1 },
        { "bat", bat, 1 },
        { "wreck0", wreck0, 11, 0, nullptr, 0, 0x1dull, false },
    };
}
namespace bandoneon {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -24.85725f, -0.9f, 56.75f, 20.5f, 18.8f, 6.0855f, 0.f, -90.f }.weighed(180.90976f), Of::BRASS },
        { Solid{ Solid::BOX, 20.9f, 0.f, 55.f, 24.f, 24.f, 25.4f, 0.f, -90.f }.weighed(2195.95318f), Of::WALNUT },
        { Solid{ Solid::BOX, 19.60875f, -0.96294f, 56.75f, 20.5f, 18.67412f, 16.5825f, 0.f, -90.f }.weighed(166.47848f), Of::BRASS },
        { Solid{ Solid::BOX, 0.f, 0.f, 55.25f, 23.5f, 23.5f, 37.6f, 0.f, -90.f }.weighed(256.86279f), Of::CARD },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, -2.55421f, -0.06468f, 0.f, 14.f, 1.45f }.weighed(1064.8587f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, -2.55421f, -0.06468f, 0.f, 1.f, 24.f }.weighed(111.74017f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -12.62711f, -0.03234f, 23.f, 22.14579f, 2.06468f, 2.f }.weighed(93.79606f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, -22.7f, 0.f, 24.f, 1.f, 29.f }.weighed(135.01937f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -22.7f, 0.f, 53.f, 8.5f, 19.f, 2.f }.weighed(247.418f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 4, 0, nullptr, 0, 0x1eull, false },
        { "holder", holder, 5, 0, nullptr, 0, 0x3e0ull, false },
    };
}
namespace banjo {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 31.45f, 0.55f, 62.3f, 27.94f, 0.25f, 27.94f }.weighed(87.02926f), Of::CALFSKIN },
        { Solid{ Solid::BOX, -5.985f, -2.35f, 73.9125f, 47.43f, 5.6f, 4.715f }.weighed(359.67853f), Of::MAPLE },
        { Solid{ Solid::BOX, -5.45f, 0.825f, 73.9125f, 48.48f, 0.75f, 4.715f }.weighed(136.81263f), Of::EBONY },
        { Solid{ Solid::BOX, -21.3f, 0.55f, 71.81f, 17.7f, 3.f, 6.01f }.weighed(10.82611f), Of::BONE },
        { Solid{ Solid::BOX, -38.625f, 0.8f, 70.93096f, 18.05f, 3.5f, 10.67808f }.weighed(175.09207f), Of::MAPLE },
        { Solid{ Solid::BOX, 37.05f, 1.35f, 73.37f, 0.8f, 1.8f, 5.8f }.weighed(3.98602f), Of::MAPLE },
        { Solid{ Solid::BOX, 41.6455f, -0.25f, 74.17f, 12.009f, 4.2f, 17.07f }.weighed(105.4872f), Of::CHROME },
        { Solid{ Solid::BOX, 8.15f, 1.975f, 76.898f, 75.8f, 0.806f, 0.709f }.weighed(1.63912f), Of::BRONZE },
        { Solid{ Solid::BOX, 8.15f, 1.975f, 76.151f, 75.8f, 0.788f, 0.641f }.weighed(0.66892f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 8.15f, 1.975f, 75.024f, 75.8f, 0.78f, 0.958f }.weighed(0.41698f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 8.15f, 1.975f, 73.8955f, 75.8f, 0.775f, 1.278f }.weighed(0.28967f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 16.5f, 1.95f, 77.6083f, 59.1f, 0.825f, 1.0362f }.weighed(0.22573f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 29.046f, 3.85f, 73.99f, 3.2f, 5.6f, 9.16f }.weighed(6.65214f), Of::NICKEL_SILVER },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 20.76637f, -2.21259f, 0.f, 14.f, 1.45f }.weighed(1064.8587f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 20.76637f, -2.21259f, 0.f, 1.f, 24.f }.weighed(111.74017f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 26.10818f, -2.58129f, 23.f, 12.68363f, 2.73741f, 2.f }.weighed(49.85962f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 31.45f, -2.95f, 24.f, 1.f, 36.f }.weighed(167.61025f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 31.45f, -2.95f, 60.f, 2.6f, 9.84f, 4.36f }.weighed(222.43682f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 13, 0, nullptr, 0, 0x3ffeull, false },
        { "holder", holder, 5, 0, nullptr, 0, 0x7c000ull, false },
    };
}
namespace baritone {
    enum { WRECK0 };
    inline const Part wreck0[] = {
        { { Solid::BOX, 0.f, -10.f, 14.f, 21.f, 19.f, 66.f }, Of::BEECH },
        { { Solid::BOX, 0.f, 10.f, 14.f, 21.f, 19.f, 66.f }, Of::BEECH },
        { { Solid::BOX, 0.f, 0.f, 59.f, 28.f, 43.f, 39.f }, Of::BEECH },
        { { Solid::BOX, 25.f, 11.f, 101.f, 28.f, 38.f, 27.f }, Of::BEECH },
        { { Solid::BOX, 1.f, 0.f, 94.f, 35.f, 45.f, 45.f }, Of::BEECH },
        { { Solid::BOX, 27.f, -24.f, 100.f, 28.f, 30.f, 46.f }, Of::BEECH },
        { { Solid::BOX, 4.f, -25.f, 94.f, 28.f, 22.f, 55.f }, Of::BEECH },
        { { Solid::BOX, 4.f, 25.f, 94.f, 28.f, 22.f, 55.f }, Of::BEECH },
        { { Solid::BOX, 0.f, 0.f, 134.f, 36.f, 28.f, 49.f }, Of::BEECH },
    };
    inline const Form LIST[] = {
        { "wreck0", wreck0, 9, 0, nullptr, 0, 0x3feull, false },
    };
}
namespace baritone_sax {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 12.26127f, 0.f, 63.29354f, 18.f, 1.f, 1.f }.weighed(72.63362f), Of::BRASS },
        { Solid{ Solid::BOX, 3.76127f, 0.f, 54.10354f, 8.52738f, 8.52738f, 85.79646f }.weighed(1176.27031f), Of::BRASS },
        { Solid{ Solid::BOX, 20.76127f, 0.f, 52.52934f, 10.784f, 10.784f, 22.2384f }.weighed(620.00552f), Of::BRASS },
        { Solid{ Solid::BOX, 23.75f, 0.f, 70.55959f, 24.97745f, 19.f, 26.866f }.weighed(704.54824f), Of::BRASS },
        { Solid{ Solid::BOX, -11.68873f, 0.f, 124.34067f, 36.09477f, 5.19477f, 24.97053f }.weighed(276.36397f), Of::BRASS },
        { Solid{ Solid::BOX, -31.68873f, 0.f, 144.4f, 9.1f, 3.9f, 3.2f }.weighed(62.13858f), Of::RUBBER },
        { Solid{ Solid::BOX, 20.76127f, 3.676f, 53.80354f, 10.304f, 7.952f, 19.69f }.weighed(155.81535f), Of::BRASS },
        { Solid{ Solid::BOX, 3.76127f, -2.35684f, 56.20354f, 3.3f, 6.71369f, 46.44602f }.weighed(134.62188f), Of::BRASS },
        { Solid{ Solid::BOX, 20.15627f, 5.36614f, 55.72654f, 7.564f, 2.34605f, 16.154f }.weighed(269.76892f), Of::BRASS },
        { Solid{ Solid::BOX, 3.15627f, 3.22663f, 107.073f, 4.864f, 2.30804f, 15.254f }.weighed(176.84971f), Of::BRASS },
        { Solid{ Solid::BOX, 1.96114f, 3.51735f, 78.023f, 5.46207f, 2.8964f, 18.604f }.weighed(223.49649f), Of::BRASS },
        { Solid{ Solid::BOX, 7.15282f, 3.13847f, 56.423f, 3.98484f, 5.73684f, 20.254f }.weighed(269.48062f), Of::BRASS },
        { Solid{ Solid::BOX, 6.46952f, 1.43301f, 119.973f, 2.40174f, 4.03078f, 17.054f }.weighed(167.82601f), Of::BRASS },
        { Solid{ Solid::BOX, 0.16823f, -0.3048f, 83.023f, 2.98919f, 4.46472f, 34.304f }.weighed(270.10548f), Of::BRASS },
        { Solid{ Solid::BOX, 4.46127f, -2.91755f, 123.973f, 3.254f, 2.22759f, 11.054f }.weighed(91.11973f), Of::BRASS },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 12.26127f, 0.f, 0.f, 18.f, 1.45f }.weighed(1566.70927f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 12.26127f, 0.f, 0.f, 1.f, 39.2182f }.weighed(182.59368f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 12.26127f, 0.f, 39.2182f, 1.6f, 2.f }.weighed(17.69345f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 15, 0, nullptr, 0, 0xfffeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x70000ull, false },
    };
}
namespace bass_clarinet {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 5.0336f, 0.f, 55.08964f, 10.6f, 1.f, 1.f }.weighed(50.61935f), Of::SILVER },
        { Solid{ Solid::BOX, 0.2336f, 0.f, 44.37964f, 4.6f, 4.6f, 19.42036f }.weighed(277.50771f), Of::GRENADILLA },
        { Solid{ Solid::BOX, 0.2336f, 0.f, 63.8f, 4.6f, 4.6f, 28.6f }.weighed(399.3224f), Of::GRENADILLA },
        { Solid{ Solid::BOX, 0.2336f, 0.f, 92.4f, 4.6f, 4.6f, 45.1f }.weighed(618.27884f), Of::GRENADILLA },
        { Solid{ Solid::BOX, 9.8336f, 0.f, 43.67807f, 3.006f, 3.006f, 9.13114f }.weighed(65.6525f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 11.6f, 0.f, 49.78795f, 14.9328f, 11.4f, 12.99523f }.weighed(105.67967f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, -5.4164f, 0.f, 135.05f, 16.2f, 4.9f, 14.46312f }.weighed(114.09288f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, -15.0664f, 0.f, 144.56f, 8.f, 3.58f, 2.88f }.weighed(46.38145f), Of::RUBBER },
        { Solid{ Solid::BOX, -0.5914f, 2.55f, 104.122f, 4.306f, 2.156f, 14.256f }.weighed(169.4356f), Of::SILVER },
        { Solid{ Solid::BOX, -1.03019f, 2.34755f, 81.922f, 4.5918f, 2.21494f, 14.756f }.weighed(177.91924f), Of::SILVER },
        { Solid{ Solid::BOX, 1.3336f, -2.55f, 127.99f, 3.62f, 2.02f, 2.82f }.weighed(48.3112f), Of::SILVER },
        { Solid{ Solid::BOX, 0.71729f, 2.60781f, 47.588f, 4.35676f, 3.46231f, 21.524f }.weighed(274.66077f), Of::SILVER },
        { Solid{ Solid::BOX, 2.44281f, 1.84783f, 95.756f, 2.16216f, 4.19422f, 32.488f }.weighed(287.39319f), Of::SILVER },
        { Solid{ Solid::BOX, -2.41266f, -0.18287f, 69.239f, 2.7333f, 4.30413f, 34.022f }.weighed(332.4484f), Of::SILVER },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 5.0336f, 0.f, 0.f, 18.f, 1.45f }.weighed(1566.70927f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 5.0336f, 0.f, 0.f, 1.f, 36.37964f }.weighed(169.37779f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 5.0336f, 0.f, 36.37964f, 1.6f, 2.f }.weighed(17.69345f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 14, 0, nullptr, 0, 0x7ffeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x38000ull, false },
    };
}
namespace bass_viol {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -13.48859f, 0.f, 35.f, 69.f, 39.5f, 0.2f, 0.f, -90.f }.weighed(484.21233f), Of::MAPLE },
        { Solid{ Solid::BOX, -6.37906f, -2.944f, 63.39f, 1.012f, 1.012f, 14.41906f, 0.f, -90.f }.weighed(5.3011f), Of::SPRUCE },
        { Solid{ Solid::BOX, -0.33859f, 0.f, 35.f, 69.f, 39.5f, 3.052f, 0.f, -90.f }.weighed(326.83393f), Of::SPRUCE },
        { Solid{ Solid::BOX, -3.02581f, 0.f, 100.348f, 33.024f, 7.8f, 8.92558f, 0.f, -90.f }.weighed(361.49564f), Of::MAPLE },
        { Solid{ Solid::BOX, -0.20476f, 0.f, 81.95f, 51.4f, 8.2f, 11.61568f, 0.f, -90.f }.weighed(239.1477f), Of::ROSEWOOD },
        { Solid{ Solid::BOX, -3.2786f, 0.f, 133.f, 18.f, 9.45f, 7.02f, 0.f, -90.f }.weighed(204.2495f), Of::MAPLE },
        { Solid{ Solid::BOX, 4.80712f, 0.f, 64.3f, 1.4f, 10.4f, 9.24f, 0.f, -90.f }.weighed(31.98499f), Of::MAPLE },
        { Solid{ Solid::BOX, -1.47982f, 0.f, 35.f, 19.2f, 8.3f, 12.01755f, 0.f, -90.f }.weighed(85.21811f), Of::ROSEWOOD },
        { Solid{ Solid::BOX, 3.76727f, 2.7265f, 53.798f, 79.328f, 1.871f, 10.56371f, 0.f, -90.f }.weighed(5.32737f), Of::GUT },
        { Solid{ Solid::BOX, 3.87479f, 1.6359f, 53.824f, 79.276f, 1.1714f, 10.72675f, 0.f, -90.f }.weighed(2.93701f), Of::GUT },
        { Solid{ Solid::BOX, 3.92855f, 0.5453f, 53.824f, 79.276f, 0.5238f, 10.83427f, 0.f, -90.f }.weighed(1.64718f), Of::GUT },
        { Solid{ Solid::BOX, 3.92855f, -0.5453f, 53.824f, 79.276f, 0.5238f, 10.83427f, 0.f, -90.f }.weighed(1.01688f), Of::GUT },
        { Solid{ Solid::BOX, 3.87479f, -1.6359f, 53.824f, 79.276f, 1.1714f, 10.72675f, 0.f, -90.f }.weighed(0.5786f), Of::GUT },
        { Solid{ Solid::BOX, 3.76727f, -2.7265f, 53.824f, 79.276f, 1.819f, 10.51171f, 0.f, -90.f }.weighed(0.33296f), Of::GUT },
        { Solid{ Solid::BOX, 10.6886f, 0.f, 70.32f, 1.6f, 72.f, 5.8f, 0.f, -90.f }.weighed(71.78839f), Of::MAPLE },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, -7.48859f, 0.f, 0.f, 14.f, 1.45f }.weighed(1064.8587f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, -7.48859f, 0.f, 0.f, 1.f, 30.f }.weighed(139.67521f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -7.48859f, 0.f, 30.f, 1.6f, 42.22f, 25.97368f }.weighed(813.36027f), Of::SPRING_STEEL },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 15, 0, nullptr, 0, 0xfffeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x70000ull, false },
    };
}
namespace bassoon {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -10.44888f, 0.f, 52.24255f, 4.64294f, 4.64294f, 84.91858f, 0.f, -24.f }.weighed(621.59035f), Of::MAPLE },
        { Solid{ Solid::BOX, 4.40261f, 0.f, 49.07873f, 6.6f, 6.6f, 127.4f, 0.f, -24.f }.weighed(1492.28362f), Of::MAPLE },
        { Solid{ Solid::BOX, -3.17323f, 0.f, 129.77356f, 28.22948f, 1.5f, 12.39248f, 0.f, -24.f }.weighed(30.31775f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, -10.79082f, 2.4815f, 62.75466f, 2.f, 2.71102f, 61.4f, 0.f, -24.f }.weighed(21.39546f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, -7.94139f, -0.48496f, 71.34199f, 4.39923f, 5.74031f, 62.f, 0.f, -24.f }.weighed(36.54817f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, -10.56267f, 1.7412f, 54.79465f, 13.903f, 2.91704f, 55.97143f, 0.f, -24.f }.weighed(45.59216f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 16.28241f, 2.22304f, 114.74057f, 2.37251f, 2.31257f, 29.68571f, 0.f, -24.f }.weighed(23.70048f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 5.07191f, 0.f, 122.55849f, 5.51024f, 5.51024f, 6.91024f, 0.f, -24.f }.weighed(15.64632f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, -10.58746f, 0.f, 56.10957f, 6.53071f, 6.53071f, 74.93071f, 0.f, -24.f }.weighed(278.57532f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 0.49794f, 0.f, 51.76597f, 8.20315f, 8.20315f, 101.60315f, 0.f, -24.f }.weighed(380.40251f), Of::NICKEL_SILVER },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, -3.77183f, 0.05078f, 0.f, 14.f, 1.45f }.weighed(1064.8587f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, -3.77183f, 0.05078f, 0.f, 1.f, 19.7232f }.weighed(91.82809f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -12.51973f, 0.02539f, 18.7232f, 19.4958f, 2.05078f, 2.f }.weighed(81.45799f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, -21.26763f, 0.f, 19.7232f, 1.f, 21.36681f }.weighed(99.48043f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -21.26763f, 0.f, 41.09001f, 2.4f, 4.59433f, 2.f }.weighed(16.89243f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 10, 0, nullptr, 0, 0x7feull, false },
        { "holder", holder, 5, 0, nullptr, 0, 0xf800ull, false },
    };
}
namespace bird {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -3.85f, -2.55f, 92.05f, 6.f, 4.8f, 4.8f }.weighed(213.66835f), Of::BRASS },
        { Solid{ Solid::BOX, -4.15f, 2.85f, 91.75f, 5.8f, 5.8f, 4.4f }.weighed(24.01556f), Of::CARD },
        { Solid{ Solid::BOX, -0.2f, 1.25f, 91.75f, 8.5f, 10.f, 2.5f }.weighed(18.15841f), Of::BRASS },
        { Solid{ Solid::BOX, 3.75f, -3.45f, 91.75f, 1.8f, 1.8f, 10.f }.weighed(19.32221f), Of::BRASS },
        { Solid{ Solid::BOX, 2.05f, 0.95f, 92.05f, 3.4f, 9.4f, 12.4f }.weighed(120.8842f), Of::BRASS },
        { Solid{ Solid::BOX, 1.45f, 0.95f, 103.35f, 14.2f, 4.8f, 6.6f }.weighed(129.53f), Of::BRASS },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, -0.75f, -0.25f, 0.f, 14.f, 1.45f }.weighed(1064.8587f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, -0.75f, -0.25f, 0.f, 1.f, 84.f }.weighed(391.09059f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -0.75f, -0.25f, 84.f, 17.f, 13.f, 2.f }.weighed(338.572f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 6, 0, nullptr, 0, 0x7eull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x380ull, false },
    };
}
namespace blast_barrel {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -2.75f, 0.f, 73.f, 37.3f, 23.f, 8.6f }.weighed(1298.73484f), Of::WALNUT },
        { Solid{ Solid::BOX, -2.75f, 0.f, 78.8f, 41.22f, 17.f, 15.2f }.weighed(2122.53642f), Of::WALNUT },
        { Solid{ Solid::BOX, 0.f, 0.f, 89.16f, 51.4f, 16.4f, 15.f }.weighed(9414.73753f), Of::SPRING_STEEL },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 0.f, 0.f, 0.f, 20.f, 1.45f }.weighed(1864.68305f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.f, 0.f, 0.f, 1.f, 70.f }.weighed(325.90882f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, 0.f, 70.f, 52.f, 26.f, 2.f }.weighed(2071.264f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 3, 0, nullptr, 0, 0xeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x70ull, false },
    };
}
namespace blown_bottle {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -40.7f, 0.f, 95.f, 6.04f, 6.04f, 22.29f }.weighed(241.37256f), Of::GLASS },
        { Solid{ Solid::BOX, -33.3f, 0.f, 95.f, 6.04f, 6.04f, 22.29f }.weighed(277.36556f), Of::GLASS },
        { Solid{ Solid::BOX, -25.9f, 0.f, 95.f, 6.04f, 6.04f, 22.29f }.weighed(309.43156f), Of::GLASS },
        { Solid{ Solid::BOX, -18.5f, 0.f, 95.f, 6.04f, 6.04f, 22.29f }.weighed(337.99856f), Of::GLASS },
        { Solid{ Solid::BOX, -11.1f, 0.f, 95.f, 6.04f, 6.04f, 22.29f }.weighed(363.44956f), Of::GLASS },
        { Solid{ Solid::BOX, -3.7f, 0.f, 95.f, 6.04f, 6.04f, 22.29f }.weighed(386.12356f), Of::GLASS },
        { Solid{ Solid::BOX, 3.7f, 0.f, 95.f, 6.04f, 6.04f, 22.29f }.weighed(406.32356f), Of::GLASS },
        { Solid{ Solid::BOX, 11.1f, 0.f, 95.f, 6.04f, 6.04f, 22.29f }.weighed(424.31956f), Of::GLASS },
        { Solid{ Solid::BOX, 18.5f, 0.f, 95.f, 6.04f, 6.04f, 22.29f }.weighed(440.35256f), Of::GLASS },
        { Solid{ Solid::BOX, 25.9f, 0.f, 95.f, 6.04f, 6.04f, 22.29f }.weighed(454.63656f), Of::GLASS },
        { Solid{ Solid::BOX, 33.3f, 0.f, 95.f, 6.04f, 6.04f, 22.29f }.weighed(467.36156f), Of::GLASS },
        { Solid{ Solid::BOX, 40.7f, 0.f, 95.f, 6.04f, 6.04f, 22.29f }.weighed(478.69856f), Of::GLASS },
        { Solid{ Solid::BOX, 0.f, -4.8f, 95.f, 87.6f, 1.f, 23.39f }.weighed(518.64647f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 0.f, -3.f, 116.99f, 83.8f, 6.f, 1.8f }.weighed(19.36715f), Of::BRASS },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 0.f, 0.f, 0.f, 15.10456f, 1.45f }.weighed(1190.9008f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.f, 0.f, 0.f, 1.f, 91.f }.weighed(423.68147f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, 0.f, 91.f, 88.8f, 12.8f, 2.f }.weighed(1741.33248f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 14, 0, nullptr, 0, 0x7ffeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x38000ull, false },
    };
}
namespace bongo {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 0.f, 0.f, 78.29f, 5.f, 5.6f, 7.f }.weighed(156.3260392906568f), Of::MAPLE },
        { Solid{ Solid::BOX, -11.9f, 0.f, 72.f, 21.6f, 21.6f, 17.8f }.weighed(807.633601852895f), Of::MAPLE },
        { Solid{ Solid::BOX, -11.9f, 0.f, 72.89f, 24.f, 24.f, 16.732f }.weighed(648.3821237045508f), Of::CHROME },
        { Solid{ Solid::BOX, -11.9f, 0.f, 89.f, 22.4f, 22.4f, 1.6f }.weighed(60.25826036997478f), Of::CALFSKIN },
        { Solid{ Solid::BOX, 10.f, 0.f, 72.f, 17.8f, 17.8f, 17.8f }.weighed(653.121022389365f), Of::MAPLE },
        { Solid{ Solid::BOX, 10.f, 0.f, 72.89f, 20.2f, 20.2f, 16.732f }.weighed(585.6508015976697f), Of::CHROME },
        { Solid{ Solid::BOX, 10.f, 0.f, 89.f, 18.6f, 18.6f, 1.6f }.weighed(43.28235030703763f), Of::CALFSKIN },
        { Solid{ Solid::BOX, -11.9f, 10.2f, 93.3f, 5.6f, 24.f, 5.6f }.weighed(125.46452916935414f), Of::RUBBER },
        { Solid{ Solid::BOX, 10.f, 10.35f, 93.6f, 5.f, 23.7f, 5.f }.weighed(113.37630895687107f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 9, 0, nullptr, 0, 0x3feull, false },
    };
}
namespace boot {
    enum { BOOT, WRECK0 };
    inline const Part boot[] = {
        { { Solid::BOX, 0.f, 0.f, -4.f, 24.f, 9.f, 8.f }, Of::LEATHER },
    };
    inline const Part wreck0[] = {
        { { Solid::BOX, 4.4f, 7.f, 0.f, 28.4f, 11.8f, 32.f }, Of::SPRING_STEEL },
        { { Solid::CYLINDER, 0.f, 0.f, 6.f, 1.8f, 50.f }, Of::SPRING_STEEL },
        { { Solid::BOX, 1.f, 2.2f, 41.f, 18.f, 13.2f, 22.f }, Of::SPRING_STEEL },
        { { Solid::BOX, 1.f, -2.6f, 6.f, 9.f, 4.6f, 58.f }, Of::SPRING_STEEL },
    };
    inline const Form LIST[] = {
        { "boot", boot, 1 },
        { "wreck0", wreck0, 4, 0, nullptr, 0, 0x1dull, false },
    };
}
namespace bow {
    enum { WRECK0 };
    inline const Part wreck0[] = {
        { { Solid::BOX, 0.f, -4.4f, 5.4f, 4.f, 5.f, 4.f }, Of::SPRING_STEEL },
        { { Solid::BOX, 0.f, -12.7f, 0.f, 5.f, 4.f, 13.8f }, Of::SPRING_STEEL },
        { { Solid::BOX, 1.f, -2.6f, 6.f, 9.f, 4.6f, 26.f }, Of::SPRING_STEEL },
        { { Solid::BOX, 0.f, -1.6f, 31.6f, 3.f, 5.f, 3.f }, Of::SPRING_STEEL },
        { { Solid::CYLINDER, 0.f, 0.f, 6.f, 1.8f, 34.f }, Of::SPRING_STEEL },
    };
    inline const Form LIST[] = {
        { "wreck0", wreck0, 5, 0, nullptr, 0, 0x2full, false },
    };
}
namespace bowed_cello {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 0.f, 3.31351f, 3.53124f, 3.f, 5.16974f, 16.06375f }.weighed(117.31681f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, -8.94655f, 18.5012f, 43.2f, 10.53798f, 74.37011f }.weighed(671.5548f), Of::MAPLE },
        { Solid{ Solid::BOX, 3.2f, -2.39307f, 50.5928f, 1.1f, 17.63651f, 3.54643f }.weighed(7.67432f), Of::SPRUCE },
        { Solid{ Solid::BOX, 0.f, 4.37255f, 20.17952f, 43.2f, 13.90392f, 74.75721f }.weighed(452.95644f), Of::SPRUCE },
        { Solid{ Solid::BOX, 0.f, -5.80627f, 89.99235f, 6.5f, 13.01092f, 33.93184f }.weighed(252.38769f), Of::MAPLE },
        { Solid{ Solid::BOX, 0.f, 0.67147f, 64.89714f, 6.3f, 19.54548f, 60.01874f }.weighed(253.53706f), Of::EBONY },
        { Solid{ Solid::BOX, 0.f, -11.34249f, 122.12361f, 11.2f, 11.07816f, 21.35939f }.weighed(308.79414f), Of::MAPLE },
        { Solid{ Solid::BOX, 0.f, 10.48523f, 53.92101f, 9.f, 10.23584f, 2.93344f }.weighed(37.48422f), Of::MAPLE },
        { Solid{ Solid::BOX, 0.f, 6.87724f, 19.38624f, 6.8f, 15.45f, 23.52694f }.weighed(116.57056f), Of::EBONY },
        { Solid{ Solid::BOX, -1.747f, 3.62232f, 42.38429f, 1.432f, 22.98408f, 80.79501f }.weighed(3.87426f), Of::GUT },
        { Solid{ Solid::BOX, -0.58233f, 3.78428f, 42.40429f, 0.60733f, 23.26801f, 80.75501f }.weighed(2.54454f), Of::GUT },
        { Solid{ Solid::BOX, 0.58233f, 3.78428f, 42.42929f, 0.60733f, 23.21801f, 80.70501f }.weighed(1.26787f), Of::GUT },
        { Solid{ Solid::BOX, 1.747f, 3.62232f, 42.45529f, 1.422f, 22.84208f, 80.65301f }.weighed(2.40042f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, 14.7897f, 61.23859f, 72.9f, 4.18375f, 2.14112f }.weighed(86.72211f), Of::MAPLE },
    };
    inline const Part holder[] = {
        { Solid{ Solid::BOX, -14.f, -4.58701f, 0.f, 2.5f, 36.f, 2.5f }.weighed(330.34735f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 14.f, -4.58701f, 0.f, 2.5f, 36.f, 2.5f }.weighed(330.34735f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, 4.41299f, 0.f, 25.5f, 3.f, 2.5f }.weighed(262.76815f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, -14.7193f, 0.f, 25.5f, 3.f, 2.5f }.weighed(262.76815f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, 4.41299f, 2.5f, 5.f, 3.f, 1.1f }.weighed(18.15f), Of::RUBBER },
        { Solid{ Solid::BOX, 0.f, -14.7193f, 2.5f, 2.6f, 2.6f, 52.79656f }.weighed(500.64869f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -6.f, -14.7193f, 1.72f, 13.56f, 1.56f, 38.87352f }.weighed(165.96866f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 6.f, -14.7193f, 1.72f, 13.56f, 1.56f, 38.87352f }.weighed(165.96866f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, -14.7193f, 55.29656f, 15.f, 2.6f, 2.f }.weighed(130.20434f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, -12.7143f, 55.29656f, 15.f, 1.41f, 2.f }.weighed(46.53f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 14, 0, nullptr, 0, 0x7ffeull, false },
        { "holder", holder, 10, 0, nullptr, 0, 0x1ff8000ull, false },
    };
}
namespace breath_mouth {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -6.8f, 0.f, 88.6f, 13.42f, 13.42f, 20.1f }.weighed(167.55144f), Of::LEATHER },
        { Solid{ Solid::BOX, 6.8f, 0.f, 88.6f, 13.42f, 13.42f, 20.1f }.weighed(167.55144f), Of::LEATHER },
        { Solid{ Solid::BOX, 0.f, -1.5f, 87.4f, 17.2f, 7.8f, 34.52f }.weighed(622.33132f), Of::BRASS },
        { Solid{ Solid::BOX, 0.f, 1.2f, 120.6f, 6.6f, 10.2f, 7.84f }.weighed(119.99479f), Of::BEECH },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 0.f, 0.f, 0.f, 14.f, 1.45f }.weighed(1064.8587f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.f, 0.f, 0.f, 1.f, 82.f }.weighed(381.77891f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, 0.f, 82.f, 32.f, 20.f, 2.f }.weighed(980.48f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 4, 0, nullptr, 0, 0x1eull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0xe0ull, false },
    };
}
namespace cam {
    enum { WRECK0 };
    inline const Part wreck0[] = {
        { { Solid::BOX, 4.6f, 0.f, 0.f, 3.f, 5.f, 11.f }, Of::SPRING_STEEL },
    };
    inline const Form LIST[] = {
        { "wreck0", wreck0, 1, 0, nullptr, 0, 0x1ull, false },
    };
}
namespace camera {
    enum { FOOTING, WRECK0 };
    inline const Part footing[] = {
        { { Solid::CYLINDER, 0.f, 0.f, 6.f, 2.2f, 13.333333333333334f }, Of::BEECH },
    };
    inline const Part wreck0[] = {
        { { Solid::CYLINDER, 0.f, 0.f, 19.333333333333336f, 2.2f, 13.333333333333334f }, Of::BEECH },
        { { Solid::CYLINDER, 0.f, 0.f, 32.66666666666667f, 2.2f, 13.333333333333334f }, Of::BEECH },
    };
    inline const Form LIST[] = {
        { "footing", footing, 1 },
        { "wreck0", wreck0, 2, 0, nullptr, 0, 0x1ull, false },
    };
}
namespace celesta {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 0.f, 0.f, 0.f, 98.4f, 46.4f, 8.f }.weighed(22280.9088f), Of::WALNUT },
        { Solid{ Solid::BOX, 0.f, 2.6f, 14.06f, 98.4f, 2.8f, 53.28f }.weighed(8954.620415999998f), Of::WALNUT },
        { Solid{ Solid::BOX, 0.f, -10.f, 94.6f, 98.4f, 32.f, 2.8f }.weighed(5378.150399999999f), Of::WALNUT },
        { Solid{ Solid::BOX, -50.6f, 0.f, 0.f, 2.8f, 52.f, 74.f }.weighed(6572.383999999998f), Of::WALNUT },
        { Solid{ Solid::BOX, -50.6f, -10.4f, 74.f, 2.8f, 31.2f, 20.f }.weighed(1065.7920000000013f), Of::WALNUT },
        { Solid{ Solid::BOX, 50.6f, 0.f, 0.f, 2.8f, 52.f, 74.f }.weighed(6572.383999999998f), Of::WALNUT },
        { Solid{ Solid::BOX, 50.6f, -10.4f, 74.f, 2.8f, 31.2f, 20.f }.weighed(1065.7920000000013f), Of::WALNUT },
        { Solid{ Solid::BOX, 0.f, 15.f, 72.3f, 104.f, 19.f, 3.f }.weighed(3616.0800000000017f), Of::WALNUT },
        { Solid{ Solid::BOX, 0.f, -23.f, 84.6f, 104.f, 2.8f, 2.8f }.weighed(497.36960000000545f), Of::WALNUT },
        { Solid{ Solid::BOX, 0.f, -1.f, 84.9f, 104.f, 1.6f, 2.2f }.weighed(223.30879999999888f), Of::WALNUT },
        { Solid{ Solid::BOX, 0.f, -16.f, 89.f, 104.f, 1.f, 2.6f }.weighed(164.94400000000314f), Of::WALNUT },
        { Solid{ Solid::BOX, -36.825f, 0.5f, 74.2f, 19.55f, 43.f, 18.f }.weighed(566.3574720719625f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -28.50833f, 1.03041f, 74.2f, 17.01667f, 41.93919f, 18.f }.weighed(527.7900781985372f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -20.19167f, 1.4983f, 74.2f, 14.48333f, 41.00341f, 18.f }.weighed(493.5085639319441f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -11.875f, 1.91104f, 75.41945f, 11.95f, 40.17793f, 16.78055f }.weighed(457.88403607477085f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -3.55833f, 2.27513f, 75.8f, 9.41667f, 39.44975f, 16.4f }.weighed(424.8578485064936f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 5.10417f, 2.5963f, 75.8f, 10.15833f, 38.8074f, 16.4f }.weighed(396.916733185717f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 13.42083f, 2.87962f, 75.8f, 12.69167f, 38.24076f, 16.4f }.weighed(339.496483107665f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 21.15f, 3.12955f, 75.8f, 16.4f, 37.74091f, 16.4f }.weighed(353.15290073254437f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 29.46667f, 3.35001f, 75.8f, 18.93333f, 37.29997f, 16.4f }.weighed(335.98848097103473f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 36.825f, 3.5445f, 75.8f, 19.55f, 36.91101f, 16.4f }.weighed(278.5192370535369f), Of::SPRING_STEEL },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 21, 0, nullptr, 0, 0x3ffffeull, false },
    };
}
namespace cello {
    enum { BOX, WRECK0 };
    inline const Part box[] = {
        { { Solid::BOX, -15.333f, 7.45f, 11.6f, 15.333f, 0.5f, 33.4f }, Of::SPRUCE },
        { { Solid::BOX, 0.f, 7.45f, 11.6f, 15.333f, 0.5f, 33.4f }, Of::SPRUCE },
        { { Solid::BOX, 15.333f, 7.45f, 11.6f, 15.333f, 0.5f, 33.4f }, Of::SPRUCE },
        { { Solid::BOX, -10.2f, 7.45f, 45.f, 10.2f, 0.5f, 11.f }, Of::SPRUCE },
        { { Solid::BOX, 0.f, 7.45f, 45.f, 10.2f, 0.5f, 11.f }, Of::SPRUCE },
        { { Solid::BOX, 10.2f, 7.45f, 45.f, 10.2f, 0.5f, 11.f }, Of::SPRUCE },
        { { Solid::BOX, -12.133f, 7.45f, 56.f, 12.133f, 0.5f, 31.6f }, Of::SPRUCE },
        { { Solid::BOX, 0.f, 7.45f, 56.f, 12.133f, 0.5f, 31.6f }, Of::SPRUCE },
        { { Solid::BOX, 12.133f, 7.45f, 56.f, 12.133f, 0.5f, 31.6f }, Of::SPRUCE },
        { { Solid::BOX, 0.f, -9.475f, 11.6f, 46.f, 0.45f, 33.4f }, Of::MAPLE },
        { { Solid::BOX, 0.f, -9.475f, 45.f, 30.6f, 0.45f, 11.f }, Of::MAPLE },
        { { Solid::BOX, 0.f, -9.475f, 56.f, 36.4f, 0.45f, 31.6f }, Of::MAPLE },
        { { Solid::BOX, -22.775f, -1.025f, 11.6f, 0.45f, 16.45f, 33.4f }, Of::MAPLE },
        { { Solid::BOX, 22.775f, -1.025f, 11.6f, 0.45f, 16.45f, 33.4f }, Of::MAPLE },
        { { Solid::BOX, -15.075f, -1.025f, 45.f, 0.45f, 16.45f, 11.f }, Of::MAPLE },
        { { Solid::BOX, 15.075f, -1.025f, 45.f, 0.45f, 16.45f, 11.f }, Of::MAPLE },
        { { Solid::BOX, -17.975f, -1.025f, 56.f, 0.45f, 16.45f, 31.6f }, Of::MAPLE },
        { { Solid::BOX, 17.975f, -1.025f, 56.f, 0.45f, 16.45f, 31.6f }, Of::MAPLE },
        { { Solid::BOX, 0.f, -1.025f, 11.6f, 45.1f, 16.45f, 0.675f }, Of::MAPLE },
        { { Solid::BOX, 0.f, -1.025f, 86.925f, 35.5f, 16.45f, 0.675f }, Of::MAPLE },
    };
    inline const Part wreck0[] = {
        { { Solid::CYLINDER, -52.f, -6.f, 0.f, 5.7f, 2.f }, Of::SPRING_STEEL },
        { { Solid::CYLINDER, 0.f, 0.f, 2.f, 1.8f, 10.f }, Of::SPRING_STEEL },
        { { Solid::BOX, 0.f, 11.2f, 14.5f, 10.4f, 9.9f, 69.f }, Of::SPRUCE },
        { { Solid::BOX, 0.f, -5.f, 86.6f, 6.f, 19.f, 3.f }, Of::SPRING_STEEL },
        { { Solid::CYLINDER, -52.f, -6.f, 0.f, 1.5f, 96.8f }, Of::SPRING_STEEL },
        { { Solid::BOX, -52.f, -3.5f, 94.2f, 2.4f, 6.6f, 2.6f }, Of::SPRING_STEEL },
        { { Solid::CYLINDER, 0.f, -13.f, 0.f, 1.1f, 107.5f }, Of::SPRING_STEEL },
        { { Solid::BOX, 0.f, 4.f, 83.f, 7.f, 14.f, 30.f }, Of::MAPLE },
        { { Solid::BOX, 0.f, 3.f, 111.4f, 19.f, 2.6f, 8.4f }, Of::SPRUCE },
        { { Solid::BOX, 0.f, 1.f, 109.f, 5.f, 8.f, 16.6f }, Of::MAPLE },
    };
    inline const Bolt box_holds[] = { { { 0.f, -1.f, 87.4f }, 240000000.f, 800000000.f }, { { 0.f, -1.f, 11.8f }, 240000000.f, 800000000.f }, { { 0.f, -9.6f, 50.f }, 120000000.f, 500000000.f } };
    inline const Form LIST[] = {
        { "box", box, 20, 2, box_holds, 3, 0x0ull, false },
        { "wreck0", wreck0, 10, 0, nullptr, 0, 0x3fe2ull, false },
    };
}
namespace chimes {
    enum { WRECK0 };
    inline const Part wreck0[] = {
        { { Solid::BOX, 11.5f, 0.f, 1.7f, 1.f, 9.125f, 9.f, 0.f }, Of::BRASS },
        { { Solid::BOX, 8.131727983645296f, 8.131727983645296f, 1.7f, 1.f, 9.125f, 9.f, 45.f }, Of::BRASS },
        { { Solid::BOX, 7.041719095097281e-16f, 11.5f, 1.7f, 1.f, 9.125f, 9.f, 90.f }, Of::BRASS },
        { { Solid::BOX, -8.131727983645296f, 8.131727983645296f, 1.7f, 1.f, 9.125f, 9.f, 135.f }, Of::BRASS },
        { { Solid::BOX, -11.5f, 1.4083438190194562e-15f, 1.7f, 1.f, 9.125f, 9.f, 180.f }, Of::BRASS },
        { { Solid::BOX, -8.131727983645298f, -8.131727983645296f, 1.7f, 1.f, 9.125f, 9.f, 225.f }, Of::BRASS },
        { { Solid::BOX, -2.112515728529184e-15f, -11.5f, 1.7f, 1.f, 9.125f, 9.f, 270.f }, Of::BRASS },
        { { Solid::BOX, 8.131727983645295f, -8.131727983645298f, 1.7f, 1.f, 9.125f, 9.f, 315.f }, Of::BRASS },
        { { Solid::BOX, 9.200000000000001f, 0.f, 10.7f, 1.f, 7.3f, 80.f, 0.f }, Of::BRASS },
        { { Solid::BOX, 6.505382386916239f, 6.505382386916238f, 10.7f, 1.f, 7.3f, 80.f, 45.f }, Of::BRASS },
        { { Solid::BOX, 5.633375276077825e-16f, 9.200000000000001f, 10.7f, 1.f, 7.3f, 80.f, 90.f }, Of::BRASS },
        { { Solid::BOX, -6.505382386916238f, 6.505382386916239f, 10.7f, 1.f, 7.3f, 80.f, 135.f }, Of::BRASS },
        { { Solid::BOX, -9.200000000000001f, 1.126675055215565e-15f, 10.7f, 1.f, 7.3f, 80.f, 180.f }, Of::BRASS },
        { { Solid::BOX, -6.5053823869162395f, -6.505382386916238f, 10.7f, 1.f, 7.3f, 80.f, 225.f }, Of::BRASS },
        { { Solid::BOX, -1.6900125828233475e-15f, -9.200000000000001f, 10.7f, 1.f, 7.3f, 80.f, 270.f }, Of::BRASS },
        { { Solid::BOX, 6.505382386916236f, -6.5053823869162395f, 10.7f, 1.f, 7.3f, 80.f, 315.f }, Of::BRASS },
        { { Solid::BOX, -12.2f, 0.f, 0.f, 1.8f, 1.8f, 94.f }, Of::BEECH },
        { { Solid::BOX, -4.8f, 0.f, 89.f, 16.4f, 1.8f, 5.2f }, Of::BEECH },
    };
    inline const Form LIST[] = {
        { "wreck0", wreck0, 18, 0, nullptr, 0, 0x1eull, false },
    };
}
namespace choristers {
    enum { WRECK0, WRECK24 };
    inline const Part wreck0[] = {
        { { Solid::BOX, -2.f, 0.f, 0.f, 31.f, 36.f, 15.f }, Of::BEECH },
        { { Solid::BOX, 4.f, 59.f, 0.f, 31.f, 36.f, 15.f }, Of::BEECH },
        { { Solid::BOX, 0.f, -59.f, 14.f, 34.f, 53.f, 49.f }, Of::BEECH },
        { { Solid::BOX, 0.f, 59.f, 14.f, 34.f, 53.f, 49.f }, Of::BEECH },
        { { Solid::BOX, -6.f, -10.f, 14.f, 21.f, 19.f, 66.f }, Of::BEECH },
        { { Solid::BOX, -6.f, 10.f, 14.f, 21.f, 19.f, 66.f }, Of::BEECH },
        { { Solid::BOX, 0.f, -59.f, 63.f, 31.f, 46.f, 35.f }, Of::BEECH },
        { { Solid::BOX, -6.f, 0.f, 59.f, 28.f, 43.f, 39.f }, Of::BEECH },
        { { Solid::BOX, 0.f, 59.f, 63.f, 31.f, 46.f, 35.f }, Of::BEECH },
        { { Solid::BOX, 25.f, -48.f, 101.f, 28.f, 38.f, 27.f }, Of::BEECH },
        { { Solid::BOX, 19.f, 11.f, 101.f, 28.f, 38.f, 27.f }, Of::BEECH },
        { { Solid::BOX, 25.f, 70.f, 101.f, 28.f, 38.f, 27.f }, Of::BEECH },
        { { Solid::BOX, 1.f, -59.f, 94.f, 35.f, 45.f, 45.f }, Of::BEECH },
        { { Solid::BOX, -5.f, 0.f, 94.f, 35.f, 45.f, 45.f }, Of::BEECH },
        { { Solid::BOX, 1.f, 59.f, 94.f, 35.f, 45.f, 45.f }, Of::BEECH },
        { { Solid::BOX, 27.f, -83.f, 100.f, 28.f, 30.f, 46.f }, Of::BEECH },
        { { Solid::BOX, 21.f, -24.f, 100.f, 28.f, 30.f, 46.f }, Of::BEECH },
        { { Solid::BOX, 27.f, 35.f, 100.f, 28.f, 30.f, 46.f }, Of::BEECH },
        { { Solid::BOX, 4.f, -82.f, 94.f, 28.f, 22.f, 55.f }, Of::BEECH },
        { { Solid::BOX, 4.f, -36.f, 94.f, 28.f, 22.f, 55.f }, Of::BEECH },
        { { Solid::BOX, -2.f, -23.f, 94.f, 28.f, 22.f, 55.f }, Of::BEECH },
        { { Solid::BOX, -2.f, 23.f, 94.f, 28.f, 22.f, 55.f }, Of::BEECH },
        { { Solid::BOX, 4.f, 36.f, 94.f, 28.f, 22.f, 55.f }, Of::BEECH },
        { { Solid::BOX, 4.f, 82.f, 94.f, 28.f, 22.f, 55.f }, Of::BEECH },
    };
    inline const Part wreck24[] = {
        { { Solid::BOX, 0.f, -59.f, 134.f, 36.f, 28.f, 38.f }, Of::BEECH },
        { { Solid::BOX, 0.f, 59.f, 134.f, 36.f, 28.f, 38.f }, Of::BEECH },
        { { Solid::BOX, -6.f, 0.f, 134.f, 36.f, 28.f, 49.f }, Of::BEECH },
    };
    inline const Form LIST[] = {
        { "wreck0", wreck0, 24, 0, nullptr, 0, 0x7fbfefeull, false },
        { "wreck24", wreck24, 3, 0, nullptr, 0, 0x8040100ull, false },
    };
}
namespace clarinet {
    enum { WRECK0, WRECK24 };
    inline const Part wreck0[] = {
        { { Solid::CYLINDER, 0.f, 0.f, 1.8f, 4.f, 12.f }, Of::GRENADILLA },
        { { Solid::BOX, -3.4f, 2.f, 21.f, 10.f, 8.f, 16.6f }, Of::SPRING_STEEL },
        { { Solid::BOX, 3.4f, 2.f, 34.f, 8.f, 8.f, 14.f }, Of::SPRING_STEEL },
        { { Solid::BOX, 0.f, -4.f, 44.f, 8.f, 5.f, 5.f }, Of::SPRING_STEEL },
        { { Solid::CYLINDER, 9.6f, 0.f, 1.8f, 1.5f, 61.f }, Of::SPRING_STEEL },
        { { Solid::CYLINDER, 9.13f, 2.97f, 1.8f, 1.5f, 61.f }, Of::SPRING_STEEL },
        { { Solid::CYLINDER, 7.77f, 5.64f, 1.8f, 1.5f, 61.f }, Of::SPRING_STEEL },
        { { Solid::CYLINDER, 5.64f, 7.77f, 1.8f, 1.5f, 61.f }, Of::SPRING_STEEL },
        { { Solid::CYLINDER, 2.97f, 9.13f, 1.8f, 1.5f, 61.f }, Of::SPRING_STEEL },
        { { Solid::CYLINDER, 0.f, 9.6f, 1.8f, 1.5f, 61.f }, Of::SPRING_STEEL },
        { { Solid::CYLINDER, -2.97f, 9.13f, 1.8f, 1.5f, 61.f }, Of::SPRING_STEEL },
        { { Solid::CYLINDER, -5.64f, 7.77f, 1.8f, 1.5f, 61.f }, Of::SPRING_STEEL },
        { { Solid::CYLINDER, -7.77f, 5.64f, 1.8f, 1.5f, 61.f }, Of::SPRING_STEEL },
        { { Solid::CYLINDER, -9.13f, 2.97f, 1.8f, 1.5f, 61.f }, Of::SPRING_STEEL },
        { { Solid::CYLINDER, -9.6f, 0.f, 1.8f, 1.5f, 61.f }, Of::SPRING_STEEL },
        { { Solid::CYLINDER, -9.13f, -2.97f, 1.8f, 1.5f, 61.f }, Of::SPRING_STEEL },
        { { Solid::CYLINDER, -7.77f, -5.64f, 1.8f, 1.5f, 61.f }, Of::SPRING_STEEL },
        { { Solid::CYLINDER, -5.64f, -7.77f, 1.8f, 1.5f, 61.f }, Of::SPRING_STEEL },
        { { Solid::CYLINDER, -2.97f, -9.13f, 1.8f, 1.5f, 61.f }, Of::SPRING_STEEL },
        { { Solid::CYLINDER, 0.f, -9.6f, 1.8f, 1.5f, 61.f }, Of::SPRING_STEEL },
        { { Solid::CYLINDER, 2.97f, -9.13f, 1.8f, 1.5f, 61.f }, Of::SPRING_STEEL },
        { { Solid::CYLINDER, 5.64f, -7.77f, 1.8f, 1.5f, 61.f }, Of::SPRING_STEEL },
        { { Solid::CYLINDER, 7.77f, -5.64f, 1.8f, 1.5f, 61.f }, Of::SPRING_STEEL },
        { { Solid::CYLINDER, 9.13f, -2.97f, 1.8f, 1.5f, 61.f }, Of::SPRING_STEEL },
    };
    inline const Part wreck24[] = {
        { { Solid::CYLINDER, 6.4f, 4.6f, 1.8f, 1.f, 65.f }, Of::SPRING_STEEL },
        { { Solid::CYLINDER, -6.4f, 4.6f, 1.8f, 1.f, 65.f }, Of::SPRING_STEEL },
        { { Solid::CYLINDER, 4.6f, -4.8f, 1.8f, 1.f, 65.f }, Of::SPRING_STEEL },
        { { Solid::BOX, 0.f, -3.4f, 63.f, 15.f, 18.f, 5.f }, Of::SPRING_STEEL },
        { { Solid::BOX, -10.2f, 0.f, 64.f, 6.f, 1.8f, 4.f }, Of::SPRING_STEEL },
        { { Solid::CYLINDER, 0.f, 0.f, 13.8f, 3.1f, 55.f }, Of::GRENADILLA },
        { { Solid::CYLINDER, -12.2f, 0.f, 0.f, 1.1f, 70.f }, Of::SPRING_STEEL },
        { { Solid::CYLINDER, -12.2f, 0.f, 68.f, 2.8f, 2.4f }, Of::SPRING_STEEL },
        { { Solid::BOX, 0.f, 0.f, 68.f, 8.6f, 8.6f, 17.f }, Of::SPRING_STEEL },
        { { Solid::BOX, 0.f, -7.4f, 85.f, 1.8f, 10.f, 2.4f }, Of::SPRING_STEEL },
        { { Solid::CYLINDER, 0.f, -11.6f, 0.f, 1.1f, 88.6f }, Of::SPRING_STEEL },
    };
    inline const Form LIST[] = {
        { "wreck0", wreck0, 24, 0, nullptr, 0, 0x1c3ffffeull, false },
        { "wreck24", wreck24, 11, 0, nullptr, 0, 0xfe3c00000ull, false },
    };
}
namespace clav {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -54.5f, -16.4f, 0.f, 4.f, 4.f, 64.f }.weighed(544.6446482654937f), Of::IRON },
        { Solid{ Solid::BOX, -54.5f, 16.4f, 0.f, 4.f, 4.f, 64.f }.weighed(544.6446482654937f), Of::IRON },
        { Solid{ Solid::BOX, 54.5f, -16.4f, 0.f, 4.f, 4.f, 64.f }.weighed(544.6446482654937f), Of::IRON },
        { Solid{ Solid::BOX, 54.5f, 16.4f, 0.f, 4.f, 4.f, 64.f }.weighed(544.6446482654937f), Of::IRON },
        { Solid{ Solid::BOX, 0.f, -8.95f, 64.f, 121.f, 25.1f, 13.05f }.weighed(5319.945532797111f), Of::BIRCH_PLY },
        { Solid{ Solid::BOX, -59.8f, 0.f, 64.f, 1.6f, 43.4f, 13.f }.weighed(531.2996000000003f), Of::BIRCH_PLY },
        { Solid{ Solid::BOX, 59.8f, 0.f, 64.f, 1.6f, 43.4f, 13.f }.weighed(531.2996000000003f), Of::BIRCH_PLY },
        { Solid{ Solid::BOX, 0.f, 20.375f, 65.2f, 119.f, 2.45f, 5.05f }.weighed(1534.17647765139f), Of::BIRCH_PLY },
        { Solid{ Solid::BOX, 0.05f, 11.2f, 65.4f, 117.9f, 16.f, 9.8f }.weighed(3159.01857874342f), Of::BIRCH_PLY },
        { Solid{ Solid::BOX, 5.3f, -1.2f, 66.15f, 103.f, 33.f, 2.15f }.weighed(11428.830000000005f), Of::ALUMINIUM },
        { Solid{ Solid::BOX, 8.5605f, 1.29049f, 67.1f, 90.371f, 34.83699f, 6.7f }.weighed(363.8362742118443f), Of::MAPLE },
        { Solid{ Solid::BOX, 11.91176f, 2.51205f, 67.1f, 82.92353f, 32.39387f, 6.7f }.weighed(387.1346504320645f), Of::MAPLE },
        { Solid{ Solid::BOX, 16.63409f, 3.73361f, 67.1f, 73.61819f, 29.95075f, 6.7f }.weighed(349.274200243879f), Of::MAPLE },
        { Solid{ Solid::BOX, 19.98535f, 4.95517f, 67.1f, 66.17071f, 27.50763f, 6.7f }.weighed(374.7851791867506f), Of::MAPLE },
        { Solid{ Solid::BOX, 24.70768f, 6.17673f, 67.1f, 56.86537f, 25.06452f, 6.7f }.weighed(338.9586617407331f), Of::MAPLE },
        { Solid{ Solid::BOX, 28.05895f, 7.39829f, 67.1f, 49.4179f, 22.6214f, 6.7f }.weighed(366.3249034452965f), Of::MAPLE },
        { Solid{ Solid::BOX, 32.78128f, 8.61985f, 67.1f, 40.11256f, 20.17828f, 6.7f }.weighed(332.1749787804947f), Of::MAPLE },
        { Solid{ Solid::BOX, 36.13254f, 9.84141f, 67.1f, 32.66508f, 17.73516f, 6.7f }.weighed(361.0391432857796f), Of::MAPLE },
        { Solid{ Solid::BOX, 40.85487f, 10.60449f, 67.1f, 23.35975f, 16.20899f, 6.7f }.weighed(328.2084714412231f), Of::MAPLE },
        { Solid{ Solid::BOX, 44.20614f, 10.60449f, 67.1f, 15.91227f, 16.20899f, 6.7f }.weighed(358.2132187863317f), Of::MAPLE },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 20, 0, nullptr, 0, 0x1ffffeull, false },
    };
}
namespace clavinet {
    enum { WRECK0 };
    inline const Part wreck0[] = {
        { { Solid::CYLINDER, -15.2f, 56.f, 0.f, 3.6f, 60.f }, Of::WALNUT },
        { { Solid::CYLINDER, 15.2f, -56.f, 0.f, 3.6f, 60.f }, Of::WALNUT },
        { { Solid::CYLINDER, 15.2f, 56.f, 0.f, 3.6f, 60.f }, Of::WALNUT },
        { { Solid::BOX, 0.f, 0.f, 60.f, 39.f, 120.f, 6.4f }, Of::WALNUT },
        { { Solid::BOX, 7.f, 0.f, 66.4f, 23.f, 118.f, 4.4f }, Of::WALNUT },
        { { Solid::BOX, 0.f, 0.f, 66.4f, 9.6f, 84.f, 5.6f }, Of::WALNUT },
        { { Solid::BOX, -11.8f, 0.f, 66.4f, 13.6f, 84.f, 7.4f }, Of::WALNUT },
        { { Solid::BOX, 18.9f, 0.f, 66.4f, 1.4f, 120.f, 8.4f }, Of::WALNUT },
        { { Solid::BOX, -7.5f, -50.6f, 66.4f, 24.f, 18.4f, 10.4f }, Of::WALNUT },
        { { Solid::BOX, -7.5f, 50.6f, 66.4f, 24.f, 18.4f, 10.4f }, Of::WALNUT },
        { { Solid::BOX, -9.f, 45.2f, 74.6f, 5.f, 1.8f, 4.f }, Of::WALNUT },
    };
    inline const Form LIST[] = {
        { "wreck0", wreck0, 11, 0, nullptr, 0, 0xeffull, false },
    };
}
namespace closed_hat {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 0.f, -7.45f, 101.4f, 2.6f, 2.6f, 10.7f }.weighed(32.6501f), Of::CHROME },
        { Solid{ Solid::BOX, 0.f, -7.45f, 105.9f, 4.f, 2.4f, 3.4f }.weighed(44.92415f), Of::CHROME },
        { Solid{ Solid::BOX, 0.f, -7.45f, 104.f, 35.6f, 35.6f, 2.6f }.weighed(946.01126f), Of::BRONZE },
        { Solid{ Solid::BOX, 11.57f, 8.55f, 109.65f, 1.4f, 33.4f, 1.4f }.weighed(29.86644f), Of::MAPLE },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 0.f, -7.45f, 0.f, 14.18805f, 1.45f }.weighed(1085.6418f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.f, -7.45f, 0.f, 1.f, 99.4f }.weighed(462.79053f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.f, -7.45f, 99.4f, 1.6f, 2.f }.weighed(3.21699f), Of::RED_FELT },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 4, 0, nullptr, 0, 0x1eull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0xe0ull, false },
    };
}
namespace cloth {
    enum { FOOTING, WRECK0 };
    inline const Part footing[] = {
        { { Solid::BOX, 0.f, 0.f, 0.f, 150.f, 24.f, 50.333333333333336f }, Of::BEECH },
    };
    inline const Part wreck0[] = {
        { { Solid::BOX, 0.f, 0.f, 50.333333333333336f, 150.f, 24.f, 50.333333333333336f }, Of::BEECH },
        { { Solid::BOX, 0.f, 0.f, 100.66666666666667f, 150.f, 24.f, 50.333333333333336f }, Of::BEECH },
    };
    inline const Form LIST[] = {
        { "footing", footing, 1 },
        { "wreck0", wreck0, 2, 0, nullptr, 0, 0x1ull, false },
    };
}
namespace comb {
    enum { WRECK0 };
    inline const Part wreck0[] = {
        { { Solid::BOX, 1.6f, 0.f, 7.f, 5.4f, 13.f, 6.5f }, Of::BRASS },
    };
    inline const Form LIST[] = {
        { "wreck0", wreck0, 1, 0, nullptr, 0, 0x2ull, false },
    };
}
namespace concert_vibraphone {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -73.9f, 0.f, 5.2f, 14.f, 86.f, 85.4f }.weighed(10528.535040000006f), Of::IRON },
        { Solid{ Solid::BOX, 71.4f, 0.f, 5.2f, 5.f, 47.36f, 85.4f }.weighed(5121.945984000002f), Of::IRON },
        { Solid{ Solid::BOX, 0.f, 0.f, 79.5f, 141.f, 84.f, 11.f }.weighed(6028.513214763549f), Of::BLACK_LACQUER },
        { Solid{ Solid::BOX, 0.f, 15.5f, 1.f, 10.f, 30.f, 86.6f }.weighed(2991.5315524913385f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, 0.36079f, 83.75f, 143.8f, 63.30243f, 4.35f }.weighed(1102.4600292877149f), Of::BEECH },
        { Solid{ Solid::BOX, -61.32738f, 0.46493f, 36.89171f, 15.14524f, 75.47014f, 52.35829f }.weighed(3628.6308116740765f), Of::ALUMINIUM },
        { Solid{ Solid::BOX, -47.18452f, 0.41993f, 47.02273f, 18.06587f, 68.39703f, 42.21061f }.weighed(3038.884430946804f), Of::ALUMINIUM },
        { Solid{ Solid::BOX, -33.04167f, -0.37928f, 55.06372f, 14.70079f, 62.00859f, 34.15295f }.weighed(2544.9529870652477f), Of::ALUMINIUM },
        { Solid{ Solid::BOX, -17.32738f, 0.34256f, 61.44586f, 14.47857f, 56.23854f, 27.75414f }.weighed(2130.938466217449f), Of::ALUMINIUM },
        { Solid{ Solid::BOX, -3.18452f, 0.3094f, 66.51136f, 17.39921f, 51.02703f, 22.67197f }.weighed(1783.7044344779133f), Of::ALUMINIUM },
        { Solid{ Solid::BOX, 10.95833f, -0.27945f, 70.53186f, 14.03413f, 46.31998f, 18.63481f }.weighed(1492.3702187791714f), Of::ALUMINIUM },
        { Solid{ Solid::BOX, 26.69762f, 0.2524f, 73.72293f, 13.8619f, 42.06858f, 15.42707f }.weighed(1247.9020647931393f), Of::ALUMINIUM },
        { Solid{ Solid::BOX, 40.85714f, 0.22797f, 76.25568f, 16.97143f, 38.2287f, 12.87765f }.weighed(1042.7820685378247f), Of::ALUMINIUM },
        { Solid{ Solid::BOX, 55.f, -0.2059f, 78.26593f, 13.82857f, 34.76052f, 10.85074f }.weighed(870.7395573891627f), Of::ALUMINIUM },
        { Solid{ Solid::BOX, 66.f, 8.6f, 79.86146f, 4.4f, 14.8f, 9.23854f }.weighed(194.16760800380143f), Of::ALUMINIUM },
        { Solid{ Solid::BOX, -46.f, 31.f, 94.2f, 4.f, 38.f, 4.f }.weighed(27.531137780228164f), Of::BIRCH },
        { Solid{ Solid::BOX, -15.33333f, 31.f, 94.2f, 4.f, 38.f, 4.f }.weighed(27.531137780228164f), Of::BIRCH },
        { Solid{ Solid::BOX, 15.33333f, 31.f, 94.2f, 4.f, 38.f, 4.f }.weighed(27.531137780228164f), Of::BIRCH },
        { Solid{ Solid::BOX, 46.f, 31.f, 94.2f, 4.f, 38.f, 4.f }.weighed(27.531137780228164f), Of::BIRCH },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 19, 0, nullptr, 0, 0xffffeull, false },
    };
}
namespace conch {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 0.f, -3.85f, 97.34419f, 23.09401f, 23.09401f, 17.63791f }.weighed(1037.75015f), Of::BONE },
        { Solid{ Solid::BOX, 0.f, -3.85f, 93.3f, 18.2f, 18.2f, 6.77523f }.weighed(508.18229f), Of::BRASS },
        { Solid{ Solid::BOX, 3.9f, 9.8735f, 91.f, 10.2f, 11.047f, 16.10074f }.weighed(133.80075f), Of::BRASS },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 0.f, -3.85f, 0.f, 14.f, 1.45f }.weighed(1064.8587f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.f, -3.85f, 0.f, 1.f, 86.f }.weighed(400.40227f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, -3.85f, 86.f, 24.f, 28.f, 2.f }.weighed(1029.504f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 3, 0, nullptr, 0, 0xeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x70ull, false },
    };
}
namespace conga {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 0.f, 0.f, 3.4f, 38.4f, 38.4f, 77.2f }.weighed(7884.13003212505f), Of::MAPLE },
        { Solid{ Solid::BOX, 0.f, 0.f, 19.96f, 39.2f, 39.2f, 41.04f }.weighed(761.891815554276f), Of::CHROME },
        { Solid{ Solid::BOX, 0.f, 0.f, 61.75f, 39.2f, 39.2f, 19.5f }.weighed(2639.9325200814037f), Of::CHROME },
        { Solid{ Solid::BOX, 0.f, 0.f, 79.f, 30.8f, 30.8f, 2.f }.weighed(207.27348682442425f), Of::CALFSKIN },
        { Solid{ Solid::BOX, -4.2f, 11.5f, 83.68f, 6.4f, 26.4f, 6.4f }.weighed(148.70446082428498f), Of::RUBBER },
        { Solid{ Solid::BOX, 4.2f, 11.5f, 83.68f, 6.4f, 26.4f, 6.4f }.weighed(148.70446082428498f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 6, 0, nullptr, 0, 0x7eull, false },
    };
}
namespace contrabassoon {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -27.981f, -0.41899f, 145.05001f, 6.83871f, 1.9f, 5.64822f }.weighed(46.45429f), Of::CANE },
        { Solid{ Solid::BOX, -4.19965f, -0.41899f, 45.39728f, 5.05845f, 5.05845f, 110.68695f }.weighed(1018.65866f), Of::MAPLE },
        { Solid{ Solid::BOX, -0.39965f, -0.41899f, 40.5424f, 9.70977f, 2.10977f, 5.90977f }.weighed(45.31752f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 3.40035f, -0.41899f, 45.39728f, 6.20186f, 6.20186f, 110.68695f }.weighed(1431.71795f), Of::MAPLE },
        { Solid{ Solid::BOX, 7.20035f, -0.41899f, 154.45764f, 10.85318f, 3.25318f, 7.05318f }.weighed(71.4333f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 11.00035f, -0.41899f, 45.39728f, 7.34527f, 7.34527f, 110.68695f }.weighed(1844.77724f), Of::MAPLE },
        { Solid{ Solid::BOX, 14.80035f, -0.41899f, 39.39899f, 11.99659f, 4.39659f, 8.19659f }.weighed(97.54908f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 18.60035f, -0.41899f, 45.39728f, 8.48868f, 8.48868f, 110.68695f }.weighed(2257.83653f), Of::MAPLE },
        { Solid{ Solid::BOX, 22.40035f, -0.41899f, 153.31423f, 13.14f, 5.54f, 9.34f }.weighed(123.66486f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 7.20035f, -0.41899f, 57.89728f, 23.8f, 1.f, 1.f }.weighed(99.70661f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 7.20035f, -0.41899f, 141.58423f, 23.8f, 1.f, 1.f }.weighed(99.70661f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 26.20035f, -0.41899f, 131.48423f, 10.4f, 10.4f, 24.7f }.weighed(238.53467f), Of::BRASS },
        { Solid{ Solid::BOX, -5.07465f, 1.97601f, 108.18423f, 4.05f, 2.06993f, 17.8f }.weighed(99.52321f), Of::SILVER },
        { Solid{ Solid::BOX, -6.07281f, 1.7574f, 75.68423f, 4.26957f, 2.30476f, 22.8f }.weighed(118.96468f), Of::SILVER },
        { Solid{ Solid::BOX, -3.12465f, -2.74639f, 130.18423f, 3.65f, 2.f, 2.8f }.weighed(20.55936f), Of::SILVER },
        { Solid{ Solid::BOX, -1.98319f, 1.38444f, 56.28423f, 2.44046f, 4.29032f, 83.6f }.weighed(261.53003f), Of::SILVER },
        { Solid{ Solid::BOX, 3.93219f, 2.69028f, 59.37228f, 4.04536f, 3.37108f, 75.85f }.weighed(287.90757f), Of::SILVER },
        { Solid{ Solid::BOX, 10.06874f, 3.05944f, 52.63423f, 4.67346f, 2.28357f, 87.25f }.weighed(336.12319f), Of::SILVER },
        { Solid{ Solid::BOX, 19.82616f, 3.73285f, 60.72228f, 4.93014f, 3.77229f, 78.9f }.weighed(375.35825f), Of::SILVER },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 14.80035f, -0.41899f, 0.f, 18.f, 1.45f }.weighed(1566.70927f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 14.80035f, -0.41899f, 0.f, 1.f, 37.42681f }.weighed(174.25325f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 14.80035f, -0.41899f, 37.42681f, 1.6f, 2.f }.weighed(17.69345f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 19, 0, nullptr, 0, 0xffffeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x700000ull, false },
    };
}
namespace cornett {
    enum { WRECKHORN, HOLDER };
    inline const Part wreckhorn[] = {
        { Solid{ Solid::BOX, -21.59085f, 0.f, 144.33575f, 3.3f, 2.f, 2.f, 0.f, -12.f }.weighed(3.23751f), Of::WALNUT },
        { Solid{ Solid::BOX, 0.73864f, 0.5f, 125.41322f, 46.7674f, 3.4f, 11.85962f, 0.f, -12.f }.weighed(82.76138f), Of::WALNUT },
        { Solid{ Solid::BOX, 25.09144f, 0.f, 120.26605f, 9.27781f, 2.6f, 6.04482f, 0.f, -12.f }.weighed(42.51997f), Of::WALNUT },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 2.60345f, 0.26954f, 0.f, 16.92114f, 1.45f }.weighed(1418.99656f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 2.60345f, 0.26954f, 0.f, 1.f, 24.f }.weighed(111.74017f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -3.92451f, 0.13477f, 23.f, 15.05592f, 2.26954f, 2.f }.weighed(60.79923f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, -10.45247f, 0.f, 24.f, 1.f, 115.34826f }.weighed(537.04308f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -10.45247f, 0.f, 139.34826f, 2.6f, 4.39f, 4.36f }.weighed(100.74486f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckhorn", wreckhorn, 3, 0, nullptr, 0, 0xeull, false },
        { "holder", holder, 5, 0, nullptr, 0, 0x1f0ull, false },
    };
}
namespace cowbell {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 0.f, -10.735f, 21.8f, 4.2f, 3.8f, 6.8f }.weighed(242.5276076697662f), Of::CHROME },
        { Solid{ Solid::BOX, 0.f, 1.015f, 20.8f, 14.f, 21.1f, 6.4f }.weighed(782.29462597001f), Of::IRON },
        { Solid{ Solid::BOX, 0.f, 19.331f, 31.364f, 3.2f, 30.7f, 3.f }.weighed(89.77851848277032f), Of::MAPLE },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 3, 0, nullptr, 0, 0xeull, false },
    };
}
namespace crash {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 0.f, 9.8f, 111.6f, 1.4f, 33.4f, 1.4f }.weighed(29.86644f), Of::MAPLE },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 0.f, -6.2f, 0.f, 14.08565f, 1.45f }.weighed(1074.2899f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.f, -6.2f, 0.f, 1.f, 104.5f }.weighed(486.53531f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.f, -6.2f, 104.5f, 1.6f, 2.f }.weighed(3.21699f), Of::RED_FELT },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 1, 0, nullptr, 0, 0x2ull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x1cull, false },
    };
}
namespace crotales {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -68.63333f, 0.f, 3.6f, 4.f, 4.f, 79.4f }.weighed(428.0432556886708f), Of::CHROME },
        { Solid{ Solid::BOX, 68.63333f, 0.f, 3.6f, 4.f, 4.f, 79.4f }.weighed(428.0432556886708f), Of::CHROME },
        { Solid{ Solid::BOX, 0.f, 0.f, 82.6f, 165.26667f, 16.f, 7.2f }.weighed(2812.233600000001f), Of::ALUMINIUM },
        { Solid{ Solid::BOX, -72.1f, 0.05833f, 84.7f, 19.86667f, 26.68333f, 7.9f }.weighed(1433.2443767301074f), Of::BRONZE },
        { Solid{ Solid::BOX, -58.65f, 0.05833f, 84.7f, 19.16667f, 26.21667f, 7.9f }.weighed(1308.6414428990638f), Of::BRONZE },
        { Solid{ Solid::BOX, -42.45f, 6.8f, 84.7f, 24.9f, 12.26667f, 3.5f }.weighed(1191.1979377024854f), Of::BRONZE },
        { Solid{ Solid::BOX, -26.775f, -0.05833f, 84.7f, 17.88333f, 25.28333f, 7.9f }.weighed(1080.7152747743858f), Of::BRONZE },
        { Solid{ Solid::BOX, -14.725f, -0.05833f, 84.7f, 17.18333f, 24.81667f, 7.9f }.weighed(976.9948677487719f), Of::BRONZE },
        { Solid{ Solid::BOX, -3.14167f, -0.05833f, 84.7f, 16.48333f, 24.35f, 7.9f }.weighed(879.838130259659f), Of::BRONZE },
        { Solid{ Solid::BOX, 13.53333f, 0.05833f, 84.7f, 15.66667f, 23.88333f, 7.9f }.weighed(789.0464759410552f), Of::BRONZE },
        { Solid{ Solid::BOX, 24.18333f, 0.05833f, 84.7f, 14.96667f, 23.41667f, 7.9f }.weighed(704.4213184269738f), Of::BRONZE },
        { Solid{ Solid::BOX, 36.88333f, 6.8f, 84.7f, 19.3f, 9.46667f, 3.5f }.weighed(625.7640713514265f), Of::BRONZE },
        { Solid{ Solid::BOX, 49.05833f, -0.05833f, 84.7f, 13.68333f, 22.48333f, 7.9f }.weighed(552.8761483484213f), Of::BRONZE },
        { Solid{ Solid::BOX, 58.30833f, -0.05833f, 84.7f, 12.98333f, 22.01667f, 7.9f }.weighed(485.55896305197166f), Of::BRONZE },
        { Solid{ Solid::BOX, 67.09167f, -0.05833f, 84.7f, 12.28333f, 21.55f, 7.9f }.weighed(423.6139290960891f), Of::BRONZE },
        { Solid{ Solid::BOX, 77.63333f, 6.8f, 84.7f, 7.6f, 7.6f, 3.5f }.weighed(190.20207314906474f), Of::BRONZE },
        { Solid{ Solid::BOX, -22.f, 28.5f, 98.f, 2.f, 31.f, 2.f }.weighed(42.26388785664676f), Of::BIRCH },
        { Solid{ Solid::BOX, 22.f, 28.5f, 98.f, 2.f, 31.f, 2.f }.weighed(42.26388785664676f), Of::BIRCH },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 18, 0, nullptr, 0, 0x7fffeull, false },
    };
}
namespace desk {
    enum { WRECK0 };
    inline const Part wreck0[] = {
        { { Solid::BOX, 50.f, 0.f, 0.f, 8.f, 67.f, 64.f }, Of::BEECH },
        { { Solid::BOX, 0.f, 0.f, 64.f, 120.f, 90.f, 24.f }, Of::BEECH },
        { { Solid::BOX, 0.f, -37.5f, 88.f, 120.f, 16.f, 18.f }, Of::BEECH },
    };
    inline const Form LIST[] = {
        { "wreck0", wreck0, 3, 0, nullptr, 0, 0xbull, false },
    };
}
namespace dhol {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 0.f, 0.f, 15.2f, 64.f, 45.6f, 45.6f }.weighed(7669.444430869826f), Of::WALNUT },
        { Solid{ Solid::BOX, 0.f, 0.f, 13.4f, 61.44f, 49.2f, 49.2f }.weighed(854.1602382325382f), Of::NYLON },
        { Solid{ Solid::BOX, -32.f, 0.f, 17.f, 3.6f, 42.f, 42.f }.weighed(444.4979755303775f), Of::CALFSKIN },
        { Solid{ Solid::BOX, 32.f, 0.f, 17.1f, 3.4f, 41.8f, 41.8f }.weighed(1270.4241371457374f), Of::POLYESTER },
        { Solid{ Solid::BOX, -37.97f, 0.f, 2.8f, 5.5f, 6.4f, 38.4f }.weighed(61.70314259906809f), Of::MAPLE },
        { Solid{ Solid::BOX, 38.435f, 0.f, 1.8f, 3.f, 3.2f, 37.2f }.weighed(10.467786721761513f), Of::CANE },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 6, 0, nullptr, 0, 0x7eull, false },
    };
}
namespace double_bass {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 0.f, 2.83477f, 3.44773f, 4.2f, 6.13538f, 14.64633f }.weighed(210.26171f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, -16.12674f, 16.31136f, 67.2f, 15.54821f, 110.01976f }.weighed(2503.15834f), Of::MAPLE },
        { Solid{ Solid::BOX, 4.736f, -4.16255f, 64.43353f, 1.628f, 27.69661f, 5.47282f }.weighed(26.42042f), Of::SPRUCE },
        { Solid{ Solid::BOX, 0.f, 6.59991f, 19.18046f, 67.2f, 20.78378f, 110.66962f }.weighed(1755.97458f), Of::SPRUCE },
        { Solid{ Solid::BOX, 0.f, -8.92992f, 121.89087f, 9.6f, 22.45342f, 54.59153f }.weighed(1012.30241f), Of::MAPLE },
        { Solid{ Solid::BOX, 0.f, 0.84749f, 90.4025f, 9.8f, 29.816f, 87.28302f }.weighed(865.78407f), Of::EBONY },
        { Solid{ Solid::BOX, 0.f, -17.19359f, 173.63682f, 16.1f, 16.04663f, 31.57061f }.weighed(1924.01529f), Of::MAPLE },
        { Solid{ Solid::BOX, 0.f, 16.57028f, 69.23506f, 15.f, 17.29324f, 5.28429f }.weighed(226.77777f), Of::MAPLE },
        { Solid{ Solid::BOX, 0.f, 9.93225f, 17.80181f, 9.5f, 25.35664f, 35.59703f }.weighed(361.7481f), Of::EBONY },
        { Solid{ Solid::BOX, -2.72825f, 6.09398f, 52.66282f, 2.6535f, 36.36478f, 122.43939f }.weighed(49.54277f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -0.90942f, 6.36685f, 52.68282f, 1.01117f, 36.87052f, 122.39939f }.weighed(35.04654f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.90942f, 6.36685f, 52.70282f, 1.00117f, 36.83052f, 122.35939f }.weighed(22.96701f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 2.72825f, 6.09398f, 52.72282f, 2.6035f, 36.24478f, 122.31939f }.weighed(13.39636f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, 22.9329f, 81.3346f, 73.9f, 4.18375f, 2.14112f }.weighed(157.47754f), Of::MAPLE },
    };
    inline const Part holder[] = {
        { Solid{ Solid::BOX, -14.f, -5.1771f, 0.f, 2.5f, 36.f, 2.5f }.weighed(330.34735f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 14.f, -5.1771f, 0.f, 2.5f, 36.f, 2.5f }.weighed(330.34735f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, 3.8229f, 0.f, 25.5f, 3.f, 2.5f }.weighed(262.76815f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, -21.70144f, 0.f, 25.5f, 3.f, 2.5f }.weighed(262.76815f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, 3.8229f, 2.5f, 5.f, 3.f, 1.1f }.weighed(18.15f), Of::RUBBER },
        { Solid{ Solid::BOX, 0.f, -21.70144f, 2.5f, 2.6f, 2.6f, 68.45939f }.weighed(646.07994f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -6.f, -21.70144f, 1.72f, 13.56f, 1.56f, 50.15076f }.weighed(211.93245f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 6.f, -21.70144f, 1.72f, 13.56f, 1.56f, 50.15076f }.weighed(211.93245f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, -21.70144f, 70.95939f, 15.f, 2.6f, 2.f }.weighed(130.20434f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, -19.69644f, 70.95939f, 15.f, 1.41f, 2.f }.weighed(46.53f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 14, 0, nullptr, 0, 0x7ffeull, false },
        { "holder", holder, 10, 0, nullptr, 0, 0x1ff8000ull, false },
    };
}
namespace drumgrid {
    enum { WRECK0 };
    inline const Part wreck0[] = {
        { { Solid::BOX, -27.f, 0.f, 0.f, 5.f, 41.f, 80.f }, Of::BEECH },
        { { Solid::BOX, 27.f, 0.f, 0.f, 5.f, 41.f, 80.f }, Of::BEECH },
        { { Solid::BOX, 0.f, -1.2f, 78.f, 74.f, 50.5f, 28.f }, Of::BEECH },
    };
    inline const Form LIST[] = {
        { "wreck0", wreck0, 3, 0, nullptr, 0, 0xdull, false },
    };
}
namespace dulcimer {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -3.5f, -10.375f, 80.1f, 35.8f, 7.8f, 0.5f }.weighed(0.001f), Of::ROSEWOOD },
        { Solid{ Solid::BOX, -5.5f, -15.375f, 80.2f, 1.6f, 34.f, 2.8f }.weighed(142.03989f), Of::MAPLE },
        { Solid{ Solid::BOX, 22.5f, -6.975f, 80.2f, 1.6f, 19.8f, 2.8f }.weighed(82.71735f), Of::MAPLE },
        { Solid{ Solid::BOX, 0.f, 1.895f, 81.362f, 89.629f, 0.836f, 1.776f }.weighed(10.71831f), Of::BRONZE },
        { Solid{ Solid::BOX, 0.f, -1.15409f, 81.3645f, 85.651f, 0.831f, 1.771f }.weighed(8.93918f), Of::BRONZE },
        { Solid{ Solid::BOX, 0.f, -4.20318f, 81.367f, 81.673f, 0.826f, 1.766f }.weighed(7.36577f), Of::BRONZE },
        { Solid{ Solid::BOX, 0.f, -7.25227f, 81.3695f, 77.695f, 0.821f, 1.761f }.weighed(5.98573f), Of::BRONZE },
        { Solid{ Solid::BOX, 0.f, -10.30136f, 81.3745f, 73.717f, 0.811f, 1.751f }.weighed(3.51725f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, -13.35045f, 81.376f, 69.739f, 0.808f, 1.748f }.weighed(2.94734f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, -16.39955f, 81.3775f, 65.761f, 0.805f, 1.745f }.weighed(2.44255f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, -19.44864f, 81.3785f, 61.783f, 0.803f, 1.743f }.weighed(2.09525f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, -22.49773f, 81.3795f, 57.805f, 0.801f, 1.741f }.weighed(1.78215f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, -25.54682f, 81.381f, 53.827f, 0.798f, 1.738f }.weighed(1.42549f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, -28.59591f, 81.382f, 49.849f, 0.796f, 1.736f }.weighed(1.18482f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, -31.645f, 81.3835f, 45.871f, 0.793f, 1.733f }.weighed(0.91615f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -16.f, 24.125f, 88.7f, 2.8f, 26.f, 3.2f }.weighed(10.30166f), Of::MAPLE },
        { Solid{ Solid::BOX, 16.f, 24.125f, 88.7f, 2.8f, 26.f, 3.2f }.weighed(10.30166f), Of::MAPLE },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 0.f, -14.875f, 0.f, 14.f, 1.45f }.weighed(1064.8587f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.f, -14.875f, 0.f, 1.f, 66.f }.weighed(307.28546f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, -14.875f, 66.f, 103.5f, 44.5f, 2.f }.weighed(7056.009f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 17, 0, nullptr, 0, 0x3fffeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x1c0000ull, false },
    };
}
namespace electric_grand {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -57.25f, -44.25f, 0.f, 8.3f, 7.6f, 81.4f }.weighed(1818.3255929373045f), Of::CHROME },
        { Solid{ Solid::BOX, -59.f, 44.25f, 0.f, 4.8f, 4.8f, 62.f }.weighed(1382.4415109303882f), Of::CHROME },
        { Solid{ Solid::BOX, 57.25f, -44.25f, 0.f, 8.3f, 7.6f, 81.4f }.weighed(1818.3255929373045f), Of::CHROME },
        { Solid{ Solid::BOX, 59.f, 44.25f, 0.f, 4.8f, 4.8f, 62.f }.weighed(1382.4415109303882f), Of::CHROME },
        { Solid{ Solid::BOX, 0.f, -9.1f, 77.2f, 129.6f, 86.3f, 17.4f }.weighed(7726.322160000003f), Of::BIRCH_PLY },
        { Solid{ Solid::BOX, 0.f, -9.2f, 78.2f, 126.f, 82.2f, 16.4f }.weighed(72530.58800000005f), Of::CAST_IRON },
        { Solid{ Solid::BOX, -65.3f, 24.f, 70.95f, 1.f, 4.1f, 9.6f }.weighed(133.50150000001304f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 65.3f, 24.f, 70.95f, 1.f, 4.1f, 9.6f }.weighed(133.50150000001304f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 0.f, -12.3f, 84.3f, 101.76f, 66.6f, 1.4f }.weighed(228.9259225987771f), Of::MAPLE },
        { Solid{ Solid::BOX, -45.46979f, 2.60449f, 70.5f, 10.06042f, 96.00899f, 20.1f }.weighed(665.6073227661254f), Of::MAPLE },
        { Solid{ Solid::BOX, -35.25f, 9.92482f, 70.5f, 11.7f, 81.36833f, 20.1f }.weighed(660.9722768182692f), Of::MAPLE },
        { Solid{ Solid::BOX, -25.525f, 15.72925f, 70.5f, 11.05f, 69.75948f, 20.1f }.weighed(652.5084279989678f), Of::MAPLE },
        { Solid{ Solid::BOX, -15.995f, 20.33168f, 70.5f, 10.79f, 60.55461f, 20.1f }.weighed(624.6910641512659f), Of::MAPLE },
        { Solid{ Solid::BOX, -6.465f, 23.98104f, 70.5f, 10.53f, 53.2559f, 20.1f }.weighed(597.9971782112989f), Of::MAPLE },
        { Solid{ Solid::BOX, 3.065f, 26.87468f, 70.5f, 10.27f, 47.46861f, 20.1f }.weighed(579.5268359925394f), Of::MAPLE },
        { Solid{ Solid::BOX, 12.56979f, 29.16911f, 70.5f, 10.06041f, 42.87976f, 20.1f }.weighed(566.8595707522472f), Of::MAPLE },
        { Solid{ Solid::BOX, 22.06771f, 30.9884f, 70.5f, 9.86458f, 39.24118f, 20.1f }.weighed(558.3584158223675f), Of::MAPLE },
        { Solid{ Solid::BOX, 31.87713f, 32.43095f, 70.5f, 10.29174f, 36.35608f, 20.1f }.weighed(552.7479567569098f), Of::MAPLE },
        { Solid{ Solid::BOX, 41.37504f, 33.57477f, 70.5f, 10.09592f, 34.06844f, 20.1f }.weighed(549.1523656734644f), Of::MAPLE },
        { Solid{ Solid::BOX, 48.175f, 34.48173f, 70.5f, 4.65f, 32.25452f, 20.1f }.weighed(244.05223674041918f), Of::MAPLE },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 20, 0, nullptr, 0, 0x1ffffeull, false },
    };
}
namespace electric_guitar {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 27.46273f, -0.585f, 68.46783f, 31.58028f, 3.21f, 17.96107f }.weighed(174.346f), Of::IVORY_SUBSTITUTE },
        { Solid{ Solid::BOX, 25.02452f, 0.03598f, 71.07952f, 13.97567f, 1.22713f, 9.5083f }.weighed(45.36f), Of::IRON },
        { Solid{ Solid::BOX, -10.81174f, -2.55f, 76.92152f, 37.12073f, 3.2f, 12.50399f }.weighed(342.97173f), Of::MAPLE },
        { Solid{ Solid::BOX, -5.57865f, -0.55f, 74.69895f, 47.56735f, 0.8f, 14.72449f }.weighed(140.49144f), Of::ROSEWOOD },
        { Solid{ Solid::BOX, -28.87141f, 0.05f, 85.14958f, 0.45f, 0.7f, 4.28f, 0.f, -12.f }.weighed(2.56158f), Of::BONE },
        { Solid{ Solid::BOX, -37.95419f, -0.725f, 81.73433f, 19.77236f, 2.45f, 12.05257f }.weighed(320.46408f), Of::MAPLE },
        { Solid{ Solid::BOX, 34.90381f, -0.03725f, 69.65919f, 4.94496f, 1.6745f, 8.14914f }.weighed(157.57821f), Of::CHROME },
        { Solid{ Solid::BOX, 4.40784f, 0.5f, 74.83749f, 67.3f, 0.617f, 1.341f, 0.f, -12.f }.weighed(5.62975f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 4.22288f, 0.5f, 74.18037f, 67.3f, 0.591f, 0.9054f, 0.f, -12.f }.weighed(3.40524f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 4.03792f, 0.5f, 73.52277f, 67.3f, 0.566f, 0.4708f, 0.f, -12.f }.weighed(1.79113f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 3.85296f, 0.5f, 72.66385f, 67.3f, 0.543f, 0.4478f, 0.f, -12.f }.weighed(0.76028f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 3.66801f, 0.5f, 71.59826f, 67.3f, 0.533f, 0.8474f, 0.f, -12.f }.weighed(0.44781f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 3.48305f, 0.5f, 70.53169f, 67.3f, 0.525f, 1.249f, 0.f, -12.f }.weighed(0.25704f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 26.13779f, 2.25f, 72.95683f, 4.4f, 5.6f, 9.48f, 0.f, -12.f }.weighed(4.55158f), Of::CELLULOID },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 13.92136f, -2.26451f, 0.f, 14.f, 1.45f }.weighed(1064.8587f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 13.92136f, -2.26451f, 0.f, 1.f, 24.f }.weighed(111.74017f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 17.3976f, -2.55726f, 23.f, 8.95248f, 2.58549f, 2.f }.weighed(32.48421f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 20.87384f, -2.85f, 24.f, 1.f, 34.15401f }.weighed(159.01562f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 20.87384f, -2.85f, 58.15401f, 2.6f, 6.84f, 4.36f }.weighed(155.45042f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 14, 0, nullptr, 0, 0x7ffeull, false },
        { "holder", holder, 5, 0, nullptr, 0, 0xf8000ull, false },
    };
}
namespace english_horn {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 10.8982f, 0.f, 81.57773f, 3.68f, 3.68f, 33.5f, 0.f, 32.f }.weighed(213.21343f), Of::GRENADILLA },
        { Solid{ Solid::BOX, -7.38401f, 0.f, 110.19317f, 2.90319f, 2.90319f, 35.5f, 0.f, 32.f }.weighed(149.92348f), Of::GRENADILLA },
        { Solid{ Solid::BOX, -19.43162f, 0.f, 137.08384f, 4.73787f, 1.8f, 9.86805f, 0.f, 32.f }.weighed(19.05035f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, -25.07695f, 0.f, 142.74721f, 4.29448f, 0.9f, 4.00443f, 0.f, 32.f }.weighed(7.95764f), Of::CANE },
        { Solid{ Solid::BOX, -5.25915f, 1.55435f, 115.90252f, 3.1f, 2.09507f, 11.f, 0.f, 32.f }.weighed(65.48761f), Of::SILVER },
        { Solid{ Solid::BOX, 3.23779f, 1.5626f, 101.16632f, 3.4736f, 1.99594f, 11.6f, 0.f, 32.f }.weighed(70.268f), Of::SILVER },
        { Solid{ Solid::BOX, -11.12513f, -1.40188f, 128.73967f, 2.7f, 2.07072f, 8.9f, 0.f, 32.f }.weighed(21.11332f), Of::SILVER },
        { Solid{ Solid::BOX, -4.18337f, 1.04958f, 111.77893f, 2.15307f, 3.36875f, 26.1f, 0.f, 32.f }.weighed(146.044f), Of::SILVER },
        { Solid{ Solid::BOX, 7.1686f, -0.09718f, 85.78334f, 2.76954f, 3.48081f, 29.5f, 0.f, 32.f }.weighed(180.21802f), Of::SILVER },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 5.22701f, -6.5f, 0.f, 16.02681f, 1.45f }.weighed(1303.46773f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 5.22701f, -6.5f, 0.f, 1.f, 105.8334f }.weighed(492.74341f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 5.22701f, -3.95336f, 105.2834f, 1.1f, 5.09328f, 1.1f }.weighed(24.33928f), Of::SPRING_STEEL },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 9, 0, nullptr, 0, 0x3feull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x1c00ull, false },
    };
}
namespace erhu {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 0.f, -0.89253f, 58.672f, 7.62102f, 13.f, 8.8f }.weighed(192.192f), Of::EBONY },
        { Solid{ Solid::BOX, 0.f, -7.09253f, 58.672f, 7.62102f, 0.6f, 8.8f }.weighed(14.47396f), Of::EBONY },
        { Solid{ Solid::BOX, 0.f, 5.60747f, 58.672f, 7.62102f, 0.2f, 8.8f }.weighed(2.41434f), Of::CALFSKIN },
        { Solid{ Solid::BOX, 0.f, -0.51753f, 57.1f, 2.2f, 6.f, 79.f }.weighed(239.74653f), Of::EBONY },
        { Solid{ Solid::BOX, 0.f, -1.56753f, 101.672f, 2.8f, 16.3f, 25.428f }.weighed(39.88242f), Of::EBONY },
        { Solid{ Solid::BOX, 0.f, -1.56753f, 101.672f, 2.8f, 16.3f, 16.728f }.weighed(39.79714f), Of::EBONY },
        { Solid{ Solid::BOX, 0.f, 2.79497f, 102.372f, 0.7f, 2.825f, 1.4f }.weighed(1.39781f), Of::YARN },
        { Solid{ Solid::BOX, 0.f, 6.05747f, 62.472f, 1.2f, 1.5f, 1.2f }.weighed(0.72115f), Of::MAPLE },
        { Solid{ Solid::BOX, 0.f, 6.00747f, 57.572f, 0.8f, 0.8f, 0.8f }.weighed(0.76404f), Of::BONE },
        { Solid{ Solid::BOX, 0.15f, 5.36872f, 57.872f, 0.5f, 2.5225f, 45.3f }.weighed(0.51185f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -0.15f, 5.36497f, 57.872f, 0.5f, 2.515f, 45.3f }.weighed(0.21702f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, 7.71753f, 65.872f, 77.4f, 4.f, 1.6f }.weighed(76.49635f), Of::CANE },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 0.f, -0.89253f, 0.f, 14.f, 1.45f }.weighed(1064.8587f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.f, -0.89253f, 0.f, 1.f, 55.f }.weighed(256.07122f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, -0.89253f, 55.f, 8.f, 13.f, 2.f }.weighed(159.328f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 12, 0, nullptr, 0, 0x1ffeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0xe000ull, false },
    };
}
namespace fan {
    enum { WRECK0 };
    inline const Part wreck0[] = {
        { { Solid::CYLINDER, 0.f, 0.f, 6.f, 5.f, 16.f }, Of::SPRING_STEEL },
        { { Solid::BOX, 15.364f, 0.f, 11.4f, 0.8f, 12.190999999999999f, 31.1f, 0.f }, Of::SPRING_STEEL },
        { { Solid::BOX, 10.863988586150118f, 10.863988586150116f, 11.4f, 0.8f, 12.190999999999999f, 31.1f, 45.f }, Of::SPRING_STEEL },
        { { Solid::BOX, 9.407736711049967e-16f, 15.364f, 11.4f, 0.8f, 12.190999999999999f, 31.1f, 90.f }, Of::SPRING_STEEL },
        { { Solid::BOX, -10.863988586150116f, 10.863988586150118f, 11.4f, 0.8f, 12.190999999999999f, 31.1f, 135.f }, Of::SPRING_STEEL },
        { { Solid::BOX, -15.364f, 1.8815473422099935e-15f, 11.4f, 0.8f, 12.190999999999999f, 31.1f, 180.f }, Of::SPRING_STEEL },
        { { Solid::BOX, -10.86398858615012f, -10.863988586150116f, 11.4f, 0.8f, 12.190999999999999f, 31.1f, 225.f }, Of::SPRING_STEEL },
        { { Solid::BOX, -2.8223210133149902e-15f, -15.364f, 11.4f, 0.8f, 12.190999999999999f, 31.1f, 270.f }, Of::SPRING_STEEL },
        { { Solid::BOX, 10.863988586150114f, -10.86398858615012f, 11.4f, 0.8f, 12.190999999999999f, 31.1f, 315.f }, Of::SPRING_STEEL },
    };
    inline const Form LIST[] = {
        { "wreck0", wreck0, 9, 0, nullptr, 0, 0x6ull, false },
    };
}
namespace fiddle {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 11.55639f, 0.f, 136.66468f, 35.5f, 20.6f, 1.4f, 0.f, -6.f }.weighed(115.4869f), Of::MAPLE },
        { Solid{ Solid::BOX, 14.10047f, -1.51467f, 138.25056f, 0.52067f, 0.52067f, 5.96855f, 0.f, -6.f }.weighed(0.57993f), Of::SPRUCE },
        { Solid{ Solid::BOX, 12.032f, 0.f, 140.99881f, 35.5f, 20.6f, 1.784f, 0.f, -6.f }.weighed(68.20441f), Of::SPRUCE },
        { Solid{ Solid::BOX, -11.63218f, 0.f, 142.50304f, 15.576f, 3.4f, 3.15135f, 0.f, -6.f }.weighed(32.17377f), Of::MAPLE },
        { Solid{ Solid::BOX, -5.55651f, 0.f, 142.8619f, 27.5f, 4.2f, 3.83877f, 0.f, -6.f }.weighed(54.23042f), Of::EBONY },
        { Solid{ Solid::BOX, -24.53893f, 0.f, 143.17891f, 10.7f, 5.95f, 4.42f, 0.f, -6.f }.weighed(45.98081f), Of::MAPLE },
        { Solid{ Solid::BOX, 14.00123f, 0.f, 144.0032f, 0.7f, 4.2f, 3.41f, 0.f, -6.f }.weighed(3.02217f), Of::MAPLE },
        { Solid{ Solid::BOX, 24.53792f, 0.f, 139.59853f, 10.45f, 3.9f, 5.54773f, 0.f, -6.f }.weighed(19.75231f), Of::EBONY },
        { Solid{ Solid::BOX, 26.19393f, 3.51f, 137.33995f, 7.15f, 8.98f, 6.53f, 0.f, -6.f }.weighed(42.62881f), Of::EBONY },
        { Solid{ Solid::BOX, 0.3664f, 1.245f, 142.40595f, 38.892f, 0.986f, 4.41385f, 0.f, -6.f }.weighed(1.64754f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.36957f, 0.415f, 142.40597f, 38.892f, 0.462f, 4.47447f, 0.f, -6.f }.weighed(1.10589f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.36957f, -0.415f, 142.40597f, 38.892f, 0.462f, 4.47447f, 0.f, -6.f }.weighed(0.62206f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.3664f, -1.245f, 142.40595f, 38.892f, 0.986f, 4.41385f, 0.f, -6.f }.weighed(0.16167f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 11.34548f, 0.f, 146.80832f, 1.6f, 75.4f, 4.f, 0.f, -6.f }.weighed(62.40854f), Of::MAPLE },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 6.31802f, 0.32115f, 0.f, 16.68992f, 1.45f }.weighed(1388.52707f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 6.31802f, 0.32115f, 0.f, 1.f, 24.f }.weighed(111.74017f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 13.35483f, 0.16057f, 23.f, 16.07363f, 2.32115f, 2.f }.weighed(65.54163f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 20.39165f, 0.f, 24.f, 1.f, 109.f }.weighed(507.48659f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 20.39165f, 0.f, 133.f, 1.6f, 23.22f, 8.55f }.weighed(362.76166f), Of::SPRING_STEEL },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 14, 0, nullptr, 0, 0x7ffeull, false },
        { "holder", holder, 5, 0, nullptr, 0, 0xf8000ull, false },
    };
}
namespace finger_bass {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 35.68531f, -0.685f, 68.88365f, 32.27726f, 3.21f, 16.35919f }.weighed(214.0656f), Of::CELLULOID },
        { Solid{ Solid::BOX, 33.49778f, -0.00086f, 72.23481f, 6.9722f, 1.5f, 7.03139f }.weighed(27.86918f), Of::IRON },
        { Solid{ Solid::BOX, -11.54222f, -2.75f, 77.11974f, 49.99164f, 3.4f, 15.49662f }.weighed(512.29843f), Of::MAPLE },
        { Solid{ Solid::BOX, -6.40694f, -0.65f, 74.93874f, 60.24263f, 0.8f, 17.67554f }.weighed(180.27591f), Of::ROSEWOOD },
        { Solid{ Solid::BOX, -36.04851f, 0.05f, 88.46118f, 0.5f, 0.8f, 4.13f, 0.f, -12.f }.weighed(3.1388f), Of::BONE },
        { Solid{ Solid::BOX, -46.84305f, -0.68325f, 84.98815f, 23.19587f, 2.5335f, 12.66071f }.weighed(470.81868f), Of::MAPLE },
        { Solid{ Solid::BOX, 48.90361f, -0.07418f, 68.14957f, 5.55632f, 1.94836f, 8.65267f }.weighed(187.97785f), Of::CHROME },
        { Solid{ Solid::BOX, 8.00311f, 0.525f, 73.33441f, 89.3f, 0.917f, 1.8163f, 0.f, -12.f }.weighed(43.42744f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 7.68635f, 0.525f, 72.30901f, 89.3f, 0.866f, 0.86577f, 0.f, -12.f }.weighed(28.41752f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 7.36958f, 0.525f, 70.84369f, 89.3f, 0.815f, 0.81477f, 0.f, -12.f }.weighed(16.58237f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 7.05281f, 0.525f, 68.93842f, 89.3f, 0.764f, 1.6633f, 0.f, -12.f }.weighed(7.91683f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 33.77107f, 2.35f, 73.03952f, 4.f, 5.6f, 9.8f, 0.f, -12.f }.weighed(6.9587f), Of::LEATHER },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 16.78576f, -2.26931f, 0.f, 14.f, 1.45f }.weighed(1064.8587f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 16.78576f, -2.26931f, 0.f, 1.f, 24.f }.weighed(111.74017f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 22.76165f, -2.60966f, 23.f, 13.95177f, 2.68069f, 2.f }.weighed(55.73571f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 28.73753f, -2.95f, 24.f, 1.f, 33.12695f }.weighed(154.23379f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 28.73753f, -2.95f, 57.12695f, 2.6f, 6.84f, 4.36f }.weighed(155.45042f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 12, 0, nullptr, 0, 0x1ffeull, false },
        { "holder", holder, 5, 0, nullptr, 0, 0x3e000ull, false },
    };
}
namespace fingers {
    enum { WRECK0 };
    inline const Part wreck0[] = {
        { { Solid::BOX, 1.f, -2.6f, 6.f, 9.f, 4.6f, 90.f }, Of::BRASS },
        { { Solid::CYLINDER, 0.f, 0.f, 6.f, 1.8f, 92.f }, Of::BRASS },
        { { Solid::BOX, 2.6f, 0.f, 94.6f, 7.4f, 20.8f, 10.4f }, Of::BRASS },
    };
    inline const Form LIST[] = {
        { "wreck0", wreck0, 3, 0, nullptr, 0, 0xeull, false },
    };
}
namespace floor_tom {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 0.f, -5.77f, 70.f, 40.6f, 40.6f, 0.05f }.weighed(77.67713f), Of::CALFSKIN },
        { Solid{ Solid::BOX, 0.f, 10.23f, 75.05f, 1.4f, 33.4f, 1.4f }.weighed(29.86644f), Of::MAPLE },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 0.f, 15.79f, 0.f, 1.95f, 30.4f }.weighed(116.70966f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, -18.67151f, -16.55f, 0.f, 1.95f, 30.4f }.weighed(116.70966f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 18.67151f, -16.55f, 0.f, 1.95f, 30.4f }.weighed(116.70966f), Of::SPRING_STEEL },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 2, 0, nullptr, 0, 0x6ull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x38ull, false },
    };
}
namespace flugelhorn {
    enum { WRECKHORN, HOLDER };
    inline const Part wreckhorn[] = {
        { Solid{ Solid::BOX, -16.91231f, 7.5f, 144.641f, 6.263f, 2.718f, 2.718f }.weighed(116.47164f), Of::BRASS },
        { Solid{ Solid::BOX, -1.44381f, 2.6f, 128.92503f, 2.2f, 2.2f, 16.4f }.weighed(134.90863f), Of::BRASS },
        { Solid{ Solid::BOX, -5.21907f, 3.515f, 131.82503f, 9.05052f, 3.33f, 4.7f }.weighed(26.61862f), Of::BRASS },
        { Solid{ Solid::BOX, 0.95619f, 2.6f, 128.92503f, 2.2f, 2.2f, 16.4f }.weighed(135.20237f), Of::BRASS },
        { Solid{ Solid::BOX, 0.95619f, 4.40069f, 132.02503f, 1.5f, 5.10139f, 4.3f }.weighed(12.92598f), Of::BRASS },
        { Solid{ Solid::BOX, 3.35619f, 2.6f, 128.92503f, 2.2f, 2.2f, 16.4f }.weighed(135.20237f), Of::BRASS },
        { Solid{ Solid::BOX, 9.6012f, 3.515f, 131.82503f, 13.99002f, 3.33f, 4.7f }.weighed(41.12785f), Of::BRASS },
        { Solid{ Solid::BOX, 1.33769f, 7.5f, 145.25f, 30.237f, 1.5f, 1.5f }.weighed(110.02961f), Of::BRASS },
        { Solid{ Solid::BOX, -5.64381f, 2.6f, 134.17504f, 0.5f, 9.8f, 11.82497f }.weighed(45.31105f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 7.55619f, 2.6f, 134.17504f, 0.5f, 9.8f, 11.82497f }.weighed(45.31105f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 19.65619f, 5.05f, 132.57504f, 8.4f, 6.9f, 14.42497f }.weighed(47.15419f), Of::BRASS },
        { Solid{ Solid::BOX, 9.90619f, 2.6f, 133.42503f, 13.1f, 1.5f, 1.5f }.weighed(10.42773f), Of::BRASS },
        { Solid{ Solid::BOX, -10.94381f, 0.15f, 133.60004f, 20.15f, 6.05f, 12.97497f }.weighed(48.03541f), Of::BRASS },
        { Solid{ Solid::BOX, 6.35f, -2.3f, 138.4f, 40.78761f, 15.2f, 15.2f }.weighed(225.74701f), Of::BRASS },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 0.95619f, 2.6f, 0.f, 16.65788f, 1.45f }.weighed(1384.33681f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.95619f, 2.6f, 0.f, 1.f, 126.92503f }.weighed(590.94267f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.95619f, 2.6f, 126.92503f, 2.6f, 4.74f, 4.36f }.weighed(108.55994f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckhorn", wreckhorn, 14, 0, nullptr, 0, 0x7ffeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x38000ull, false },
    };
}
namespace flute {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -33.1f, -0.3f, 144.73676f, 0.8f, 2.52648f, 2.52648f }.weighed(45.28761f), Of::SILVER },
        { Solid{ Solid::BOX, -28.5f, 0.79f, 144.65f, 1.2f, 0.1f, 2.7f }.weighed(3.46083f), Of::SILVER },
        { Solid{ Solid::BOX, 1.55f, 1.24f, 145.f, 23.9f, 2.3f, 2.f }.weighed(51.2119f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 4.3f, 0.62379f, 143.53642f, 38.4f, 2.45758f, 4.69957f }.weighed(43.18662f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 3.8f, 0.47f, 143.53642f, 3.4f, 2.15f, 2.25981f }.weighed(7.19777f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 1.55f, -0.3f, 143.91f, 26.08f, 4.18f, 4.18f }.weighed(31.97316f), Of::SILVER },
        { Solid{ Solid::BOX, 18.3f, -0.3f, 143.91f, 12.58f, 4.18f, 4.18f }.weighed(29.17764f), Of::SILVER },
        { Solid{ Solid::BOX, -4.7f, -0.3f, 143.91f, 22.58f, 4.18f, 4.18f }.weighed(24.27639f), Of::SILVER },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, -2.01918f, 0.00941f, 0.f, 17.76989f, 1.45f }.weighed(1534.43824f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, -2.01918f, 0.00941f, 0.f, 1.f, 24.f }.weighed(111.74017f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -10.38959f, -0.1453f, 23.f, 18.74082f, 2.30941f, 2.f }.weighed(77.9559f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, -18.76f, -0.3f, 24.f, 1.f, 119.01f }.weighed(554.09156f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -18.76f, -0.3f, 143.01f, 2.6f, 4.42f, 4.36f }.weighed(101.41472f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 8, 0, nullptr, 0, 0x1feull, false },
        { "holder", holder, 5, 0, nullptr, 0, 0x3e00ull, false },
    };
}
namespace flywheel {
    enum { WRECK0 };
    inline const Part wreck0[] = {
        { { Solid::BOX, -10.4f, 1.8f, 0.f, 4.f, 4.8f, 17.f }, Of::CAST_IRON },
        { { Solid::BOX, -15.f, 1.5f, 12.f, 12.8f, 2.f, 5.f }, Of::CAST_IRON },
        { { Solid::CYLINDER, 0.f, 0.f, 0.f, 5.f, 20.f }, Of::CAST_IRON },
    };
    inline const Form LIST[] = {
        { "wreck0", wreck0, 3, 0, nullptr, 0, 0x7ull, false },
    };
}
namespace foot {
    enum { FELT, WOOD, WRECK0 };
    inline const Part felt[] = {
        { { Solid::SPHERE, 0.f, 0.f, -2.4f, 2.4f }, Of::HAMMER_FELT },
    };
    inline const Part wood[] = {
        { { Solid::SPHERE, 0.f, 0.f, -2.4f, 2.4f }, Of::BEECH },
    };
    inline const Part wreck0[] = {
        { { Solid::BOX, 0.f, -4.4f, 5.4f, 4.f, 5.f, 4.f }, Of::SPRING_STEEL },
        { { Solid::BOX, 29.f, 0.f, 1.6f, 5.f, 3.f, 10.f }, Of::SPRING_STEEL },
        { { Solid::BOX, 27.6f, 5.7f, 0.f, 8.6f, 1.2f, 13.f }, Of::SPRING_STEEL },
        { { Solid::BOX, 27.6f, -5.7f, 0.f, 8.6f, 1.2f, 13.f }, Of::SPRING_STEEL },
        { { Solid::BOX, 1.f, -2.6f, 6.f, 9.f, 4.6f, 36.f }, Of::SPRING_STEEL },
        { { Solid::CYLINDER, 0.f, 0.f, 6.f, 1.8f, 40.f }, Of::SPRING_STEEL },
        { { Solid::BOX, 3.f, -1.6f, 40.f, 9.f, 5.6f, 8.6f }, Of::SPRING_STEEL },
    };
    inline const Form LIST[] = {
        { "felt", felt, 1 },
        { "wood", wood, 1 },
        { "wreck0", wreck0, 7, 0, nullptr, 0, 0xefull, false },
    };
}
namespace fret_hand {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -0.75f, 1.2f, 86.3f, 45.f, 6.2f, 7.f }.weighed(516.31216f), Of::MAPLE },
        { Solid{ Solid::BOX, -0.05f, 2.962f, 90.8675f, 41.8f, 0.524f, 0.8325f }.weighed(5.33038f), Of::COPPER },
        { Solid{ Solid::BOX, -0.05f, 1.2f, 90.8535f, 41.8f, 0.2f, 0.8465f }.weighed(3.34786f), Of::COPPER },
        { Solid{ Solid::BOX, -0.05f, -0.562f, 90.8405f, 41.8f, 0.524f, 0.8595f }.weighed(1.91904f), Of::COPPER },
        { Solid{ Solid::BOX, 0.25f, -4.6f, 86.6f, 43.2f, 2.f, 9.8f }.weighed(588.29984f), Of::BRASS },
        { Solid{ Solid::BOX, 3.5f, -0.8f, 91.f, 25.f, 10.f, 5.4f }.weighed(231.87242f), Of::BRASS },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 0.25f, 0.f, 0.f, 14.f, 1.45f }.weighed(1064.8587f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.25f, 0.f, 0.f, 1.f, 82.f }.weighed(381.77891f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.25f, 0.f, 82.f, 46.f, 14.f, 2.f }.weighed(986.608f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 6, 0, nullptr, 0, 0x7eull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x380ull, false },
    };
}
namespace fretless_bass {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 35.68531f, -0.505f, 68.88365f, 32.27726f, 3.21f, 16.35919f }.weighed(214.0656f), Of::CELLULOID },
        { Solid{ Solid::BOX, 33.49778f, 0.17914f, 72.23481f, 6.9722f, 1.5f, 7.03139f }.weighed(27.86918f), Of::IRON },
        { Solid{ Solid::BOX, -11.54222f, -2.57f, 77.11974f, 49.99164f, 3.4f, 15.49662f }.weighed(512.29843f), Of::MAPLE },
        { Solid{ Solid::BOX, -6.40694f, -0.47f, 74.93874f, 60.24263f, 0.8f, 17.67554f }.weighed(159.89816f), Of::ROSEWOOD },
        { Solid{ Solid::BOX, -36.04851f, 0.23f, 88.46118f, 0.5f, 0.8f, 4.13f, 0.f, -12.f }.weighed(3.1388f), Of::BONE },
        { Solid{ Solid::BOX, -46.84305f, -0.50325f, 84.98815f, 23.19587f, 2.5335f, 12.66071f }.weighed(470.81868f), Of::MAPLE },
        { Solid{ Solid::BOX, 48.90361f, 0.10582f, 68.14957f, 5.55632f, 1.94836f, 8.65267f }.weighed(187.97785f), Of::CHROME },
        { Solid{ Solid::BOX, 8.00311f, 0.705f, 73.33441f, 89.3f, 0.917f, 1.8163f, 0.f, -12.f }.weighed(43.42744f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 7.68635f, 0.705f, 72.30901f, 89.3f, 0.866f, 0.86577f, 0.f, -12.f }.weighed(28.41752f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 7.36958f, 0.705f, 70.84369f, 89.3f, 0.815f, 0.81477f, 0.f, -12.f }.weighed(16.58237f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 7.05281f, 0.705f, 68.93842f, 89.3f, 0.764f, 1.6633f, 0.f, -12.f }.weighed(7.91683f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 33.60474f, 2.03f, 72.00542f, 2.28f, 5.88f, 10.68f, 0.f, -12.f }.weighed(34.92622f), Of::LEATHER },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 16.99403f, -2.0719f, 0.f, 14.f, 1.45f }.weighed(1064.8587f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 16.99403f, -2.0719f, 0.f, 1.f, 24.f }.weighed(111.74017f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 22.86578f, -2.42095f, 23.f, 13.7435f, 2.6981f, 2.f }.weighed(54.77238f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 28.73753f, -2.77f, 24.f, 1.f, 33.12695f }.weighed(154.23379f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 28.73753f, -2.77f, 57.12695f, 2.6f, 6.84f, 4.36f }.weighed(155.45042f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 12, 0, nullptr, 0, 0x1ffeull, false },
        { "holder", holder, 5, 0, nullptr, 0, 0x3e000ull, false },
    };
}
namespace geneva {
    enum { WRECK0 };
    inline const Part wreck0[] = {
        { { Solid::BOX, 15.f, 0.f, 0.f, 24.f, 50.f, 30.f }, Of::BRASS },
        { { Solid::BOX, 1.5f, 0.f, 12.f, 26.f, 4.f, 18.f }, Of::BRASS },
    };
    inline const Form LIST[] = {
        { "wreck0", wreck0, 2, 0, nullptr, 0, 0x3ull, false },
    };
}
namespace giant {
    enum { WRECK0 };
    inline const Part wreck0[] = {
        { { Solid::BOX, 25.3f, 0.f, 21.f, 1.f, 20.075f, 46.f, 0.f }, Of::BEECH },
        { { Solid::BOX, 17.889801564019653f, 17.889801564019653f, 21.f, 1.f, 20.075f, 46.f, 45.f }, Of::BEECH },
        { { Solid::BOX, 1.5491782009214018e-15f, 25.3f, 21.f, 1.f, 20.075f, 46.f, 90.f }, Of::BEECH },
        { { Solid::BOX, -17.889801564019653f, 17.889801564019653f, 21.f, 1.f, 20.075f, 46.f, 135.f }, Of::BEECH },
        { { Solid::BOX, -25.3f, 3.0983564018428035e-15f, 21.f, 1.f, 20.075f, 46.f, 180.f }, Of::BEECH },
        { { Solid::BOX, -17.889801564019656f, -17.889801564019653f, 21.f, 1.f, 20.075f, 46.f, 225.f }, Of::BEECH },
        { { Solid::BOX, -4.647534602764205e-15f, -25.3f, 21.f, 1.f, 20.075f, 46.f, 270.f }, Of::BEECH },
        { { Solid::BOX, 17.88980156401965f, -17.889801564019656f, 21.f, 1.f, 20.075f, 46.f, 315.f }, Of::BEECH },
        { { Solid::BOX, -8.f, -23.5f, 46.f, 14.f, 10.f, 43.f }, Of::BEECH },
        { { Solid::BOX, -8.f, 23.5f, 46.f, 14.f, 10.f, 43.f }, Of::BEECH },
        { { Solid::BOX, 18.f, 0.f, 72.f, 14.f, 30.f, 30.f }, Of::BEECH },
        { { Solid::BOX, 19.32f, 0.f, 67.f, 1.f, 15.33f, 41.f, 0.f }, Of::BEECH },
        { { Solid::BOX, 13.6613030125241f, 13.661303012524098f, 67.f, 1.f, 15.33f, 41.f, 45.f }, Of::BEECH },
        { { Solid::BOX, 1.1830088079763433e-15f, 19.32f, 67.f, 1.f, 15.33f, 41.f, 90.f }, Of::BEECH },
        { { Solid::BOX, -13.661303012524098f, 13.6613030125241f, 67.f, 1.f, 15.33f, 41.f, 135.f }, Of::BEECH },
        { { Solid::BOX, -19.32f, 2.3660176159526866e-15f, 67.f, 1.f, 15.33f, 41.f, 180.f }, Of::BEECH },
        { { Solid::BOX, -13.661303012524101f, -13.661303012524098f, 67.f, 1.f, 15.33f, 41.f, 225.f }, Of::BEECH },
        { { Solid::BOX, -3.5490264239290293e-15f, -19.32f, 67.f, 1.f, 15.33f, 41.f, 270.f }, Of::BEECH },
        { { Solid::BOX, 13.661303012524096f, -13.661303012524101f, 67.f, 1.f, 15.33f, 41.f, 315.f }, Of::BEECH },
        { { Solid::CYLINDER, 0.f, 0.f, 108.f, 10.f, 6.f }, Of::BEECH },
    };
    inline const Form LIST[] = {
        { "wreck0", wreck0, 20, 0, nullptr, 0, 0x7eull, false },
    };
}
namespace glasswheel {
    enum { WRECK0 };
    inline const Part wreck0[] = {
        { { Solid::BOX, 0.f, -2.f, 105.f, 46.f, 11.f, 46.f }, Of::BRASS },
    };
    inline const Form LIST[] = {
        { "wreck0", wreck0, 1, 0, nullptr, 0, 0x2ull, false },
    };
}
namespace glitch {
    enum { FOOTING, WRECK0 };
    inline const Part footing[] = {
        { { Solid::BOX, 0.f, 1.4f, 0.f, 66.f, 55.f, 51.666666666666664f }, Of::BEECH },
    };
    inline const Part wreck0[] = {
        { { Solid::BOX, 0.f, 1.4f, 51.666666666666664f, 66.f, 55.f, 51.666666666666664f }, Of::BEECH },
        { { Solid::BOX, 0.f, 1.4f, 103.33333333333333f, 66.f, 55.f, 51.666666666666664f }, Of::BEECH },
    };
    inline const Form LIST[] = {
        { "footing", footing, 1 },
        { "wreck0", wreck0, 2, 0, nullptr, 0, 0x1ull, false },
    };
}
namespace glockenspiel {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -37.4f, -7.5f, 83.4f, 2.2f, 52.f, 5.8f }.weighed(328.4424f), Of::WALNUT },
        { Solid{ Solid::BOX, 37.4f, -7.5f, 83.4f, 2.2f, 28.08f, 5.8f }.weighed(226.88765f), Of::WALNUT },
        { Solid{ Solid::BOX, 0.f, -7.5f, 83.4f, 73.6f, 52.f, 7.8f }.weighed(718.57248f), Of::WALNUT },
        { Solid{ Solid::BOX, 0.f, -7.22744f, 85.2f, 77.8f, 40.24048f, 6.4f }.weighed(502.64287f), Of::WALNUT },
        { Solid{ Solid::BOX, -31.52941f, -7.14876f, 89.4f, 6.94118f, 46.09752f, 3.f }.weighed(1241.40199f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -24.63235f, -7.81976f, 89.4f, 8.91176f, 42.07413f, 3.f }.weighed(1130.15656f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -17.73529f, -7.79111f, 89.4f, 6.94118f, 38.41129f, 3.f }.weighed(1028.88013f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -10.83824f, -6.97812f, 89.4f, 8.91176f, 34.56297f, 3.f }.weighed(936.67936f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -3.94118f, -7.25873f, 89.4f, 6.94118f, 32.0409f, 3.f }.weighed(852.74095f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 2.95588f, -7.71965f, 89.4f, 8.91176f, 29.27716f, 3.f }.weighed(776.3245f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 9.85294f, -7.69997f, 89.4f, 6.94118f, 26.76109f, 3.f }.weighed(706.75593f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 16.75f, -7.14151f, 89.4f, 8.91176f, 24.11761f, 3.f }.weighed(643.42159f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 23.64706f, -7.33427f, 89.4f, 6.94118f, 22.38516f, 3.f }.weighed(585.76282f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 30.54412f, -7.65088f, 89.4f, 8.91176f, 20.4867f, 3.f }.weighed(533.27101f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -16.f, 17.45f, 100.3f, 2.2f, 32.1f, 2.2f }.weighed(54.27102f), Of::BIRCH },
        { Solid{ Solid::BOX, 16.f, 17.45f, 100.3f, 2.2f, 32.1f, 2.2f }.weighed(54.27102f), Of::BIRCH },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 0.f, -7.5f, 0.f, 20.f, 1.45f }.weighed(1864.68305f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.f, -7.5f, 0.f, 1.f, 79.f }.weighed(367.81138f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, -7.5f, 79.f, 76.f, 52.f, 2.f }.weighed(6054.464f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 16, 0, nullptr, 0, 0x1fffeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0xe0000ull, false },
    };
}
namespace gong {
    enum { WRECK0 };
    inline const Part wreck0[] = {
        { { Solid::BOX, 0.f, 33.f, 0.f, 26.f, 2.4f, 1.8f }, Of::SPRING_STEEL },
        { { Solid::BOX, 0.f, 0.f, 0.f, 29.6f, 62.6f, 38.f }, Of::BEECH },
        { { Solid::BOX, 3.6f, 0.f, 38.f, 19.6f, 60.f, 62.f }, Of::BRONZE },
        { { Solid::BOX, 0.f, -33.f, 0.f, 3.6f, 2.2f, 102.f }, Of::SPRING_STEEL },
        { { Solid::BOX, 0.f, 33.f, 0.f, 3.6f, 2.2f, 102.f }, Of::SPRING_STEEL },
        { { Solid::BOX, 0.f, -36.6f, 92.f, 13.f, 5.f, 12.f }, Of::SPRING_STEEL },
        { { Solid::CYLINDER, 0.f, 33.f, 102.f, 2.6f, 3.2f }, Of::SPRING_STEEL },
    };
    inline const Form LIST[] = {
        { "wreck0", wreck0, 7, 0, nullptr, 0, 0xfdull, false },
    };
}
namespace gong_ageng {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -49.f, 0.f, 11.4f, 13.f, 7.6f, 120.6f }.weighed(3584.46926f), Of::WALNUT },
        { Solid{ Solid::BOX, 49.f, 0.f, 11.4f, 13.f, 7.6f, 120.6f }.weighed(3584.46926f), Of::WALNUT },
        { Solid{ Solid::BOX, 0.f, 0.f, 131.f, 138.f, 8.f, 16.f }.weighed(6874.262679999996f), Of::WALNUT },
        { Solid{ Solid::BOX, 0.f, -5.f, 33.5f, 85.f, 25.6f, 101.f }.weighed(28433.932318313557f), Of::BRONZE },
        { Solid{ Solid::BOX, 0.f, 20.65f, 42.50395f, 12.4f, 27.1f, 40.8f }.weighed(457.8448224796448f), Of::MAPLE },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 5, 0, nullptr, 0, 0x3eull, false },
    };
}
namespace guitar {
    enum { BOX, WRECK0 };
    inline const Part box[] = {
        { { Solid::BOX, -12.333f, 4.825f, 6.6f, 12.333f, 0.35f, 28.4f }, Of::SPRUCE },
        { { Solid::BOX, 0.f, 4.825f, 6.6f, 12.333f, 0.35f, 28.4f }, Of::SPRUCE },
        { { Solid::BOX, 12.333f, 4.825f, 6.6f, 12.333f, 0.35f, 28.4f }, Of::SPRUCE },
        { { Solid::BOX, -9.667f, 4.825f, 35.f, 9.667f, 0.35f, 21.6f }, Of::SPRUCE },
        { { Solid::BOX, 0.f, 4.825f, 35.f, 9.667f, 0.35f, 21.6f }, Of::SPRUCE },
        { { Solid::BOX, 9.667f, 4.825f, 35.f, 9.667f, 0.35f, 21.6f }, Of::SPRUCE },
        { { Solid::BOX, 0.f, -4.85f, 6.6f, 37.f, 0.3f, 28.4f }, Of::ROSEWOOD },
        { { Solid::BOX, 0.f, -4.85f, 35.f, 29.f, 0.3f, 21.6f }, Of::ROSEWOOD },
        { { Solid::BOX, -18.35f, -0.025f, 6.6f, 0.3f, 9.35f, 28.4f }, Of::ROSEWOOD },
        { { Solid::BOX, 18.35f, -0.025f, 6.6f, 0.3f, 9.35f, 28.4f }, Of::ROSEWOOD },
        { { Solid::BOX, -14.35f, -0.025f, 35.f, 0.3f, 9.35f, 21.6f }, Of::ROSEWOOD },
        { { Solid::BOX, 14.35f, -0.025f, 35.f, 0.3f, 9.35f, 21.6f }, Of::ROSEWOOD },
        { { Solid::BOX, 0.f, -0.025f, 6.6f, 36.4f, 9.35f, 0.45f }, Of::ROSEWOOD },
        { { Solid::BOX, 0.f, -0.025f, 56.15f, 28.4f, 9.35f, 0.45f }, Of::ROSEWOOD },
    };
    inline const Part wreck0[] = {
        { { Solid::BOX, 0.f, 7.f, 21.f, 17.6f, 4.6f, 36.f }, Of::SPRUCE },
        { { Solid::BOX, 0.f, 3.2f, 52.6f, 14.6f, 12.2f, 38.f }, Of::SPRUCE },
        { { Solid::BOX, 0.f, -6.f, 88.f, 2.4f, 9.6f, 3.4f }, Of::SPRING_STEEL },
        { { Solid::CYLINDER, 0.f, -10.f, 0.f, 1.6f, 94.2f }, Of::SPRING_STEEL },
        { { Solid::BOX, 0.f, 1.8f, 90.4f, 15.f, 8.f, 17.f }, Of::MAPLE },
    };
    inline const Bolt box_holds[] = { { { 0.f, 0.f, 56.4f }, 120000000.f, 400000000.f }, { { 0.f, 0.f, 6.8f }, 120000000.f, 400000000.f }, { { 0.f, -4.9f, 30.f }, 70000000.f, 200000000.f } };
    inline const Form LIST[] = {
        { "box", box, 14, 2, box_holds, 3, 0x0ull, false },
        { "wreck0", wreck0, 5, 0, nullptr, 0, 0x1c6ull, false },
    };
}
namespace harmonica {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 0.f, 9.385f, 143.92f, 10.1f, 2.6f, 0.7f }.weighed(6.1194f), Of::MAPLE },
        { Solid{ Solid::BOX, 0.f, 9.385f, 144.62f, 10.1f, 2.6f, 0.19196f }.weighed(21.0256f), Of::BRASS },
        { Solid{ Solid::BOX, 0.f, 9.19375f, 144.67f, 10.1f, 2.0175f, 0.65f }.weighed(8.92301f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 0.f, 9.385f, 143.73196f, 10.1f, 2.6f, 0.18804f }.weighed(21.00604f), Of::BRASS },
        { Solid{ Solid::BOX, 0.f, 9.19375f, 143.22f, 10.1f, 2.0175f, 0.65f }.weighed(8.92301f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 0.f, 11.635f, 143.77f, 8.2f, 1.9f, 1.f }.weighed(3.05331f), Of::RUBBER },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 0.f, 9.385f, 0.f, 16.94993f, 1.45f }.weighed(1422.81988f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.f, 9.385f, 0.f, 1.f, 140.f }.weighed(651.81764f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, 9.385f, 140.f, 8.3f, 1.8f, 2.f }.weighed(22.88808f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 6, 0, nullptr, 0, 0x7eull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x380ull, false },
    };
}
namespace harmonium {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 0.f, -13.75f, 56.2f, 50.3f, 6.7f, 20.2f }.weighed(854.49109f), Of::WALNUT },
        { Solid{ Solid::BOX, -27.f, 1.85f, 53.9f, 6.4f, 24.7f, 26.8f }.weighed(809.98217f), Of::WALNUT },
        { Solid{ Solid::BOX, 27.f, 1.85f, 53.9f, 6.4f, 24.7f, 26.8f }.weighed(809.98217f), Of::WALNUT },
        { Solid{ Solid::BOX, 0.f, -9.95f, 54.75f, 53.f, 1.1f, 25.3f }.weighed(899.7439f), Of::WALNUT },
        { Solid{ Solid::BOX, 0.f, 14.425f, 55.05f, 55.f, 5.35f, 18.25f }.weighed(1320.2592f), Of::WALNUT },
        { Solid{ Solid::BOX, 0.f, 1.75f, 67.75f, 52.8f, 21.7f, 5.95f }.weighed(2036.75862f), Of::MAPLE },
        { Solid{ Solid::BOX, 0.f, -4.95f, 76.35f, 55.f, 11.2f, 5.55f }.weighed(658.43011f), Of::WALNUT },
        { Solid{ Solid::BOX, -20.63937f, 3.30701f, 71.5f, 6.26125f, 19.21402f, 5.7f }.weighed(188.80309f), Of::MAPLE },
        { Solid{ Solid::BOX, -14.49f, 3.43439f, 71.5f, 6.14f, 18.95927f, 5.7f }.weighed(184.82417f), Of::MAPLE },
        { Solid{ Solid::BOX, -8.5575f, 3.54423f, 71.5f, 6.695f, 18.73959f, 5.7f }.weighed(182.72714f), Of::MAPLE },
        { Solid{ Solid::BOX, -2.3475f, 3.63894f, 71.5f, 6.695f, 18.55016f, 5.7f }.weighed(179.68004f), Of::MAPLE },
        { Solid{ Solid::BOX, 3.8625f, 3.72061f, 71.5f, 6.695f, 18.38683f, 5.7f }.weighed(178.38651f), Of::MAPLE },
        { Solid{ Solid::BOX, 10.03062f, 3.79103f, 71.5f, 6.77875f, 18.24598f, 5.7f }.weighed(175.34151f), Of::MAPLE },
        { Solid{ Solid::BOX, 15.6975f, 3.85176f, 71.5f, 6.0375f, 18.12453f, 5.7f }.weighed(150.54097f), Of::MAPLE },
        { Solid{ Solid::BOX, 20.7f, 3.90412f, 71.5f, 6.14f, 18.01981f, 5.7f }.weighed(151.29726f), Of::MAPLE },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 0.f, 1.75f, 0.f, 20.f, 1.45f }.weighed(1864.68305f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.f, 1.75f, 0.f, 1.f, 51.9f }.weighed(241.63811f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, 1.75f, 51.9f, 55.f, 24.5f, 2.f }.weighed(2064.37f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 15, 0, nullptr, 0, 0xfffeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x70000ull, false },
    };
}
namespace harp {
    enum { WRECK0 };
    inline const Part wreck0[] = {
        { { Solid::BOX, 0.f, 0.f, 0.f, 17.6f, 63.4f, 9.f }, Of::WALNUT },
        { { Solid::BOX, 0.9f, 0.f, 0.f, 20.2f, 24.f, 12.8f }, Of::WALNUT },
        { { Solid::BOX, 0.f, -21.4f, 0.f, 19.2f, 4.f, 12.8f }, Of::WALNUT },
        { { Solid::BOX, 0.f, 27.4f, 0.f, 18.f, 5.6f, 14.2f }, Of::WALNUT },
    };
    inline const Form LIST[] = {
        { "wreck0", wreck0, 4, 0, nullptr, 0, 0xfull, false },
    };
}
namespace harpsichord {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -5.9f, 49.8f, 56.4f, 4.4f, 60.2f, 4.8f }.weighed(902.7110399999997f), Of::BEECH },
        { Solid{ Solid::BOX, -19.7f, 22.f, 56.4f, 31.f, 4.5f, 4.8f }.weighed(475.4159999999997f), Of::BEECH },
        { Solid{ Solid::BOX, 0.f, 77.3f, 56.4f, 69.4f, 5.4f, 4.8f }.weighed(1277.1820799999996f), Of::BEECH },
        { Solid{ Solid::BOX, -33.7f, 77.3f, 0.f, 6.f, 6.f, 61.2f }.weighed(652.3298804489777f), Of::BEECH },
        { Solid{ Solid::BOX, 33.7f, 77.3f, 0.f, 6.f, 6.f, 61.2f }.weighed(652.3298804489777f), Of::BEECH },
        { Solid{ Solid::BOX, -32.2f, -70.7f, 0.f, 6.f, 6.f, 61.2f }.weighed(652.3298804489777f), Of::BEECH },
        { Solid{ Solid::BOX, -5.9f, 22.f, 0.f, 6.f, 6.f, 61.2f }.weighed(652.3298804489777f), Of::BEECH },
        { Solid{ Solid::BOX, -39.35f, 0.f, 61.2f, 1.3f, 197.f, 22.f }.weighed(3436.861999999999f), Of::WALNUT },
        { Solid{ Solid::BOX, 0.f, -0.175f, 61.2f, 80.7f, 197.35f, 23.f }.weighed(8303.856990061167f), Of::WALNUT },
        { Solid{ Solid::BOX, -0.2f, -15.7f, 61.2f, 77.025f, 159.6f, 17.6f }.weighed(3459.1355707447474f), Of::SPRUCE },
        { Solid{ Solid::BOX, 0.f, 79.f, 61.2f, 77.f, 39.f, 20.9f }.weighed(13201.146199999992f), Of::WALNUT },
        { Solid{ Solid::BOX, -33.16875f, 5.59164f, 66.8f, 11.2875f, 179.03829f, 14.02f }.weighed(549.7525649911113f), Of::MAPLE },
        { Solid{ Solid::BOX, -25.45175f, 25.85254f, 66.8f, 10.2215f, 138.51649f, 14.02f }.weighed(482.696073220417f), Of::MAPLE },
        { Solid{ Solid::BOX, -17.21875f, 40.56844f, 66.8f, 10.1875f, 109.08469f, 14.02f }.weighed(440.8878172231489f), Of::MAPLE },
        { Solid{ Solid::BOX, -9.50175f, 51.25434f, 66.8f, 9.1215f, 87.71289f, 14.02f }.weighed(377.08010378463223f), Of::MAPLE },
        { Solid{ Solid::BOX, -1.26875f, 59.01524f, 66.8f, 9.0875f, 72.19109f, 14.02f }.weighed(358.55906626548676f), Of::MAPLE },
        { Solid{ Solid::BOX, 6.5f, 64.65114f, 66.8f, 8.125f, 60.91929f, 14.02f }.weighed(325.6084405086658f), Of::MAPLE },
        { Solid{ Solid::BOX, 14.36875f, 68.74204f, 66.8f, 8.8875f, 52.73749f, 14.02f }.weighed(416.09432916674996f), Of::MAPLE },
        { Solid{ Solid::BOX, 22.51458f, 71.71294f, 66.8f, 9.09583f, 46.79569f, 14.02f }.weighed(420.75335623010324f), Of::MAPLE },
        { Solid{ Solid::BOX, 30.31875f, 73.87384f, 66.8f, 9.9875f, 42.47389f, 14.02f }.weighed(515.3712964862498f), Of::MAPLE },
        { Solid{ Solid::BOX, 35.71458f, 75.44474f, 66.8f, 4.69584f, 39.33209f, 14.02f }.weighed(167.88113591264118f), Of::MAPLE },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 21, 0, nullptr, 0, 0x3ffffeull, false },
    };
}
namespace helicopter {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 0.f, 0.f, 86.f, 3.6f, 3.6f, 8.12f }.weighed(238.f), Of::BRASS },
        { Solid{ Solid::BOX, 0.f, 0.f, 92.32f, 58.f, 58.f, 5.2f }.weighed(324.40376f), Of::BRASS },
        { Solid{ Solid::BOX, 0.f, 0.f, 87.1f, 74.f, 74.f, 16.4f }.weighed(1042.62233f), Of::ALUMINIUM },
        { Solid{ Solid::BOX, 0.f, 0.f, 88.5f, 94.63868f, 94.63868f, 22.f }.weighed(82.67352f), Of::ALUMINIUM },
        { Solid{ Solid::BOX, 0.f, 0.f, 97.f, 100.65758f, 100.65758f, 16.f }.weighed(100.82168f), Of::SPRUCE },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 0.f, 0.f, 0.f, 18.f, 1.45f }.weighed(1566.70927f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.f, 0.f, 0.f, 1.f, 84.f }.weighed(391.09059f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.f, 0.f, 84.f, 1.6f, 2.f }.weighed(17.69345f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 5, 0, nullptr, 0, 0x3eull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x1c0ull, false },
    };
}
namespace horn {
    enum { WRECKHORN, HOLDER };
    inline const Part wreckhorn[] = {
        { Solid{ Solid::BOX, -20.6185f, 10.55f, 144.641f, 6.263f, 2.718f, 2.718f }.weighed(123.14775f), Of::BRASS },
        { Solid{ Solid::BOX, -9.6185f, 10.55f, 145.355f, 17.027f, 1.29f, 1.29f }.weighed(26.05448f), Of::BRASS },
        { Solid{ Solid::BOX, -1.75f, 13.05f, 144.8f, 2.2f, 7.8f, 6.8f }.weighed(77.54707f), Of::BRASS },
        { Solid{ Solid::BOX, -2.6782f, 12.45f, 122.02931f, 3.1464f, 2.29f, 23.91569f }.weighed(150.75777f), Of::BRASS },
        { Solid{ Solid::BOX, -2.6782f, 8.935f, 146.055f, 3.1464f, 1.72f, 18.82181f }.weighed(111.47877f), Of::BRASS },
        { Solid{ Solid::BOX, 0.65f, 13.05f, 144.8f, 2.2f, 7.8f, 6.8f }.weighed(77.8782f), Of::BRASS },
        { Solid{ Solid::BOX, -0.2782f, 13.2f, 135.18431f, 3.1464f, 3.79f, 10.76069f }.weighed(59.16034f), Of::BRASS },
        { Solid{ Solid::BOX, -0.2782f, 8.1625f, 146.055f, 3.1464f, 3.265f, 8.53556f }.weighed(41.08841f), Of::BRASS },
        { Solid{ Solid::BOX, 3.05f, 13.05f, 144.8f, 2.2f, 7.8f, 6.8f }.weighed(77.8782f), Of::BRASS },
        { Solid{ Solid::BOX, 5.8346f, 13.95f, 128.21206f, 6.8592f, 5.29f, 17.73293f }.weighed(217.56105f), Of::BRASS },
        { Solid{ Solid::BOX, 3.9782f, 8.935f, 146.055f, 3.1464f, 1.72f, 28.08281f }.weighed(179.45915f), Of::BRASS },
        { Solid{ Solid::BOX, 5.45f, 13.05f, 144.8f, 2.2f, 7.8f, 6.8f }.weighed(77.8782f), Of::BRASS },
        { Solid{ Solid::BOX, -3.08153f, 7.26154f, 128.1554f, 18.35305f, 7.86691f, 18.4896f }.weighed(41.5633f), Of::BRASS },
        { Solid{ Solid::BOX, 1.45f, 4.55f, 118.18044f, 28.46457f, 13.29f, 28.46457f }.weighed(516.22211f), Of::BRASS },
        { Solid{ Solid::BOX, 15.95f, -1.45f, 103.32543f, 29.f, 31.f, 31.f }.weighed(452.42689f), Of::BRASS },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 1.45f, 5.92143f, 0.f, 16.14413f, 1.45f }.weighed(1318.26541f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 1.45f, 5.92143f, 0.f, 1.f, 116.18043f }.weighed(540.91753f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 1.45f, 5.92143f, 116.18043f, 2.6f, 4.74f, 4.36f }.weighed(108.55994f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckhorn", wreckhorn, 15, 0, nullptr, 0, 0xfffeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x70000ull, false },
    };
}
namespace in {
    enum { FOOTING, WRECK0 };
    inline const Part footing[] = {
        { { Solid::BOX, 0.05f, 0.f, 0.f, 13.1f, 12.1f, 6.7f }, Of::WALNUT },
    };
    inline const Part wreck0[] = {
        { { Solid::BOX, 0.05f, 0.f, 6.7f, 13.1f, 12.1f, 6.7f }, Of::WALNUT },
        { { Solid::BOX, 0.05f, 0.f, 13.4f, 13.1f, 12.1f, 6.7f }, Of::WALNUT },
    };
    inline const Form LIST[] = {
        { "footing", footing, 1 },
        { "wreck0", wreck0, 2, 0, nullptr, 0, 0x1ull, false },
    };
}
namespace jazz_kick {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -31.3f, 0.f, 0.f, 29.f, 9.4f, 7.66f }.weighed(880.8887051824719f), Of::ALUMINIUM },
        { Solid{ Solid::BOX, -25.64688f, 0.f, 2.936f, 17.44175f, 6.248f, 25.248f }.weighed(70.41471525976567f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 8.f, -23.87865f, 0.f, 7.2f, 8.8427f, 17.66f }.weighed(474.68084733545857f), Of::IRON },
        { Solid{ Solid::BOX, 8.f, 23.87865f, 0.f, 7.2f, 8.8427f, 17.66f }.weighed(474.68084733545857f), Of::IRON },
        { Solid{ Solid::BOX, 0.f, 0.f, 0.1f, 36.4f, 49.92f, 49.92f }.weighed(6927.310384342966f), Of::MAPLE_PLY },
        { Solid{ Solid::BOX, 17.825f, 0.f, 2.16f, 0.05f, 45.8f, 45.8f }.weighed(98.84895620814132f), Of::CALFSKIN },
        { Solid{ Solid::BOX, -17.925f, 0.f, 2.16f, 0.05f, 45.8f, 45.8f }.weighed(98.84895620814132f), Of::CALFSKIN },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 7, 0, nullptr, 0, 0xfeull, false },
    };
}
namespace jazz_ride {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 0.f, 12.35f, 111.6f, 1.4f, 33.4f, 1.4f }.weighed(29.86644f), Of::MAPLE },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 0.f, -3.65f, 0.f, 14.64675f, 1.45f }.weighed(1137.49902f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.f, -3.65f, 0.f, 1.f, 104.5f }.weighed(486.53531f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.f, -3.65f, 104.5f, 1.6f, 2.f }.weighed(3.21699f), Of::RED_FELT },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 1, 0, nullptr, 0, 0x2ull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x1cull, false },
    };
}
namespace jazz_snare {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 0.f, -7.02f, 70.f, 35.6f, 35.6f, 0.05f }.weighed(59.72293f), Of::CALFSKIN },
        { Solid{ Solid::BOX, 0.f, 8.98f, 75.05f, 1.4f, 33.4f, 1.4f }.weighed(29.86644f), Of::MAPLE },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 0.f, 12.04f, 0.f, 1.95f, 57.f }.weighed(222.30412f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, -16.50644f, -16.55f, 0.f, 1.95f, 57.f }.weighed(222.30412f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 16.50644f, -16.55f, 0.f, 1.95f, 57.f }.weighed(222.30412f), Of::SPRING_STEEL },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 2, 0, nullptr, 0, 0x6ull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x38ull, false },
    };
}
namespace kaleidoscope {
    enum { CELL, CHIP, FOOTING, WRECK0 };
    inline const Part cell[] = {
        { { Solid::BOX, 7.6f, 0.f, -2.2f, 1.2f, 1.8f, 4.4f, 0.f, 0.f }, Of::BRASS },
        { { Solid::BOX, 6.582f, 0.f, 1.595f, 1.2f, 1.8f, 4.4f, 0.f, 30.f }, Of::BRASS },
        { { Solid::BOX, 3.8f, 0.f, 4.962f, 1.2f, 1.8f, 4.4f, 0.f, 60.f }, Of::BRASS },
        { { Solid::BOX, 0.f, 0.f, 7.f, 1.2f, 1.8f, 4.4f, 0.f, 90.f }, Of::BRASS },
        { { Solid::BOX, -3.8f, 0.f, 4.962f, 1.2f, 1.8f, 4.4f, 0.f, 120.f }, Of::BRASS },
        { { Solid::BOX, -6.582f, 0.f, 1.595f, 1.2f, 1.8f, 4.4f, 0.f, 150.f }, Of::BRASS },
        { { Solid::BOX, -7.6f, 0.f, -2.2f, 1.2f, 1.8f, 4.4f, 0.f, 180.f }, Of::BRASS },
        { { Solid::BOX, -6.582f, 0.f, -6.005f, 1.2f, 1.8f, 4.4f, 0.f, 210.f }, Of::BRASS },
        { { Solid::BOX, -3.8f, 0.f, -8.201f, 1.2f, 1.8f, 4.4f, 0.f, 240.f }, Of::BRASS },
        { { Solid::BOX, 0.f, 0.f, -8.2f, 1.2f, 1.8f, 4.4f, 0.f, 270.f }, Of::BRASS },
        { { Solid::BOX, 3.8f, 0.f, -8.201f, 1.2f, 1.8f, 4.4f, 0.f, 300.f }, Of::BRASS },
        { { Solid::BOX, 6.582f, 0.f, -6.005f, 1.2f, 1.8f, 4.4f, 0.f, 330.f }, Of::BRASS },
        { { Solid::BOX, 0.f, -1.1f, -8.2f, 16.4f, 1.2f, 16.4f }, Of::GLASS },
        { { Solid::BOX, 0.f, 1.1f, -8.2f, 16.4f, 1.2f, 16.4f }, Of::GLASS },
    };
    inline const Part chip[] = {
        { { Solid::SHARD, 0.f, 0.f, -1.106f, 2.402f, 0.8f, 1.816f, 1.302f, 0.71f, -1.1f, 0.71f, -0.094f, -1.106f }, Of::GLASS },
    };
    inline const Part footing[] = {
        { { Solid::BOX, 0.f, 0.f, 13.f, 21.f, 36.f, 8.333333333333334f }, Of::BRASS },
    };
    inline const Part wreck0[] = {
        { { Solid::BOX, 0.f, 0.f, 21.333333333333336f, 21.f, 36.f, 8.333333333333334f }, Of::BRASS },
        { { Solid::BOX, 0.f, 0.f, 29.666666666666668f, 21.f, 36.f, 8.333333333333334f }, Of::BRASS },
    };
    inline const Form LIST[] = {
        { "cell", cell, 14 },
        { "chip", chip, 1 },
        { "footing", footing, 1 },
        { "wreck0", wreck0, 2, 0, nullptr, 0, 0x1ull, false },
    };
}
namespace kalimba {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 0.f, 0.f, 81.7f, 13.6f, 18.4f, 2.6f }.weighed(149.98485f), Of::WALNUT },
        { Solid{ Solid::BOX, 0.f, 0.f, 84.15f, 13.6f, 18.4f, 0.7f }.weighed(56.33544f), Of::WALNUT },
        { Solid{ Solid::BOX, 0.f, -5.2f, 84.6f, 10.36f, 4.2f, 2.f }.weighed(46.8539f), Of::CHROME },
        { Solid{ Solid::BOX, 0.f, -2.45f, 85.55f, 0.52f, 8.9f, 0.5f }.weighed(2.9353f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -0.6f, -2.60154f, 85.55f, 0.52f, 8.59692f, 0.5f }.weighed(2.83601f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.6f, -2.74457f, 85.55f, 0.52f, 8.31085f, 0.5f }.weighed(2.74229f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -1.2f, -2.81305f, 85.55f, 0.52f, 8.1739f, 0.5f }.weighed(2.69742f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 1.2f, -2.94421f, 85.55f, 0.52f, 7.91157f, 0.5f }.weighed(2.61149f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -1.8f, -3.06802f, 85.55f, 0.52f, 7.66397f, 0.5f }.weighed(2.53037f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 1.8f, -3.18487f, 85.55f, 0.52f, 7.43026f, 0.5f }.weighed(2.45381f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -2.4f, -3.24081f, 85.55f, 0.52f, 7.31838f, 0.5f }.weighed(2.41716f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 2.4f, -3.34797f, 85.55f, 0.52f, 7.10407f, 0.5f }.weighed(2.34695f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -3.f, -3.44911f, 85.55f, 0.52f, 6.90179f, 0.5f }.weighed(2.28068f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 3.f, -3.49753f, 85.55f, 0.52f, 6.80494f, 0.5f }.weighed(2.24896f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -3.6f, -3.59027f, 85.55f, 0.52f, 6.61945f, 0.5f }.weighed(2.18819f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 3.6f, -3.67781f, 85.55f, 0.52f, 6.44437f, 0.5f }.weighed(2.13083f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -4.2f, -3.76044f, 85.55f, 0.52f, 6.27912f, 0.5f }.weighed(2.07669f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 4.2f, -3.8f, 85.55f, 0.52f, 6.2f, 0.5f }.weighed(2.05078f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -4.8f, -3.87577f, 85.55f, 0.52f, 6.04846f, 0.5f }.weighed(2.00113f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 4.8f, -3.94729f, 85.55f, 0.52f, 5.90543f, 0.5f }.weighed(1.95427f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -8.f, 5.5f, 86.f, 6.2f, 2.2f, 2.2f }.weighed(7.03399f), Of::BONE },
        { Solid{ Solid::BOX, 8.f, 5.5f, 86.f, 6.2f, 2.2f, 2.2f }.weighed(7.03399f), Of::BONE },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 0.f, 0.f, 0.f, 14.f, 1.45f }.weighed(1064.8587f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.f, 0.f, 0.f, 1.f, 79.f }.weighed(367.81138f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, 0.f, 79.f, 13.6f, 18.4f, 2.f }.weighed(383.36768f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 22, 0, nullptr, 0, 0x7ffffeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x3800000ull, false },
    };
}
namespace kendang {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 0.f, 0.f, 10.2f, 66.f, 35.6f, 35.6f }.weighed(4994.906940514031f), Of::WALNUT },
        { Solid{ Solid::BOX, 0.f, 0.f, 8.6f, 63.36f, 38.8f, 38.8f }.weighed(634.483194845865f), Of::LEATHER },
        { Solid{ Solid::BOX, -33.f, 0.f, 9.9f, 3.f, 36.2f, 36.2f }.weighed(319.60176047205823f), Of::CALFSKIN },
        { Solid{ Solid::BOX, 33.f, 0.f, 16.1f, 2.8f, 23.8f, 23.8f }.weighed(139.058828899967f), Of::CALFSKIN },
        { Solid{ Solid::BOX, -40.3f, 0.f, 4.8f, 3.f, 6.4f, 26.4f }.weighed(77.85117923007783f), Of::RUBBER },
        { Solid{ Solid::BOX, 39.47f, 0.f, 4.8f, 3.f, 5.2f, 25.8f }.weighed(51.3939425386061f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 6, 0, nullptr, 0, 0x7eull, false },
    };
}
namespace kettle {
    enum { WRECK0 };
    inline const Part wreck0[] = {
        { { Solid::BOX, 8.96f, 0.f, 6.f, 1.f, 9.49f, 20.f, 0.f }, Of::BEECH },
        { { Solid::BOX, 5.45699710299111f, 8.456997102991108f, 6.f, 1.f, 9.49f, 20.f, 45.f }, Of::BEECH },
        { { Solid::BOX, -2.999999999999999f, 11.96f, 6.f, 1.f, 9.49f, 20.f, 90.f }, Of::BEECH },
        { { Solid::BOX, -11.456997102991108f, 8.45699710299111f, 6.f, 1.f, 9.49f, 20.f, 135.f }, Of::BEECH },
        { { Solid::BOX, -14.96f, 1.4646775717802344e-15f, 6.f, 1.f, 9.49f, 20.f, 180.f }, Of::BEECH },
        { { Solid::BOX, -11.45699710299111f, -8.456997102991108f, 6.f, 1.f, 9.49f, 20.f, 225.f }, Of::BEECH },
        { { Solid::BOX, -3.000000000000002f, -11.96f, 6.f, 1.f, 9.49f, 20.f, 270.f }, Of::BEECH },
        { { Solid::BOX, 5.456997102991107f, -8.45699710299111f, 6.f, 1.f, 9.49f, 20.f, 315.f }, Of::BEECH },
        { { Solid::BOX, 12.f, 0.f, 11.f, 15.f, 12.f, 18.f }, Of::BEECH },
        { { Solid::BOX, -3.f, 0.f, 26.f, 5.f, 22.f, 13.f }, Of::BEECH },
    };
    inline const Form LIST[] = {
        { "wreck0", wreck0, 10, 0, nullptr, 0, 0xeull, false },
    };
}
namespace kick {
    enum { WRECK0 };
    inline const Part wreck0[] = {
        { { Solid::BOX, 2.f, -28.f, 0.f, 27.f, 15.f, 13.f }, Of::MAPLE_PLY },
        { { Solid::BOX, 0.f, 0.f, 0.f, 57.4f, 47.4f, 13.6f, 0.f, 67.5f }, Of::MAPLE_PLY },
        { { Solid::BOX, 0.f, 0.f, 0.f, 57.4f, 47.4f, 13.6f, 0.f, 90.f }, Of::MAPLE_PLY },
        { { Solid::BOX, 0.f, 0.f, 0.f, 57.4f, 47.4f, 13.6f, 0.f, 112.5f }, Of::MAPLE_PLY },
        { { Solid::BOX, 0.f, 0.f, 3.3f, 57.4f, 47.4f, 13.6f, 0.f, 45.f }, Of::MAPLE_PLY },
        { { Solid::BOX, 0.f, 0.f, 3.3f, 57.4f, 47.4f, 13.6f, 0.f, 135.f }, Of::MAPLE_PLY },
        { { Solid::BOX, 0.f, 0.f, 11.13f, 57.4f, 47.4f, 13.6f, 0.f, 22.5f }, Of::MAPLE_PLY },
        { { Solid::BOX, 0.f, 0.f, 11.13f, 57.4f, 47.4f, 13.6f, 0.f, 157.5f }, Of::MAPLE_PLY },
        { { Solid::BOX, -28.f, -12.f, 0.f, 7.f, 11.f, 30.f }, Of::MAPLE_PLY },
        { { Solid::BOX, 28.f, -12.f, 0.f, 7.f, 11.f, 30.f }, Of::MAPLE_PLY },
        { { Solid::BOX, 3.f, 26.f, 0.f, 5.6f, 13.f, 33.f }, Of::MAPLE_PLY },
        { { Solid::BOX, 0.f, 0.f, 21.6f, 57.4f, 47.4f, 13.6f, 0.f, 0.f }, Of::MAPLE_PLY },
    };
    inline const Form LIST[] = {
        { "wreck0", wreck0, 12, 0, nullptr, 0, 0x1bffull, false },
    };
}
namespace koto {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 76.f, 0.f, 10.61691f, 2.4f, 23.2f, 3.f }.weighed(119.5338240000001f), Of::ROSEWOOD },
        { Solid{ Solid::BOX, -78.f, 0.f, 10.52306f, 2.4f, 22.8f, 2.6f }.weighed(97.63361280000026f), Of::ROSEWOOD },
        { Solid{ Solid::BOX, -49.f, -9.6f, 10.88538f, 1.6f, 4.6f, 5.2f }.weighed(21.173444472319716f), Of::IVORY_SUBSTITUTE },
        { Solid{ Solid::BOX, -40.75f, -8.f, 11.41375f, 1.6f, 4.6f, 5.2f }.weighed(21.173444472319716f), Of::IVORY_SUBSTITUTE },
        { Solid{ Solid::BOX, -32.5f, -6.4f, 11.92559f, 1.6f, 4.6f, 5.2f }.weighed(21.173444472319716f), Of::IVORY_SUBSTITUTE },
        { Solid{ Solid::BOX, -24.25f, -4.8f, 12.37234f, 1.6f, 4.6f, 5.2f }.weighed(21.173444472319716f), Of::IVORY_SUBSTITUTE },
        { Solid{ Solid::BOX, -16.f, -3.2f, 12.7159f, 1.6f, 4.6f, 5.2f }.weighed(21.173444472319716f), Of::IVORY_SUBSTITUTE },
        { Solid{ Solid::BOX, -7.75f, -1.6f, 12.92952f, 1.6f, 4.6f, 5.2f }.weighed(21.173444472319716f), Of::IVORY_SUBSTITUTE },
        { Solid{ Solid::BOX, 0.5f, 0.f, 12.9999f, 1.6f, 4.6f, 5.2f }.weighed(21.173444472319716f), Of::IVORY_SUBSTITUTE },
        { Solid{ Solid::BOX, 8.75f, 1.6f, 12.92277f, 1.6f, 4.6f, 5.2f }.weighed(21.173444472319716f), Of::IVORY_SUBSTITUTE },
        { Solid{ Solid::BOX, 17.f, 3.2f, 12.70465f, 1.6f, 4.6f, 5.2f }.weighed(21.173444472319716f), Of::IVORY_SUBSTITUTE },
        { Solid{ Solid::BOX, 25.25f, 4.8f, 12.36395f, 1.6f, 4.6f, 5.2f }.weighed(21.173444472319716f), Of::IVORY_SUBSTITUTE },
        { Solid{ Solid::BOX, 33.5f, 6.4f, 11.9301f, 1.6f, 4.6f, 5.2f }.weighed(21.173444472319716f), Of::IVORY_SUBSTITUTE },
        { Solid{ Solid::BOX, 41.75f, 8.f, 11.43043f, 1.6f, 4.6f, 5.2f }.weighed(21.173444472319716f), Of::IVORY_SUBSTITUTE },
        { Solid{ Solid::BOX, 50.f, 9.6f, 10.91603f, 1.6f, 4.6f, 5.2f }.weighed(21.173444472319716f), Of::IVORY_SUBSTITUTE },
        { Solid{ Solid::BOX, -1.f, -8.80063f, 12.86056f, 154.2f, 1.92375f, 4.01445f }.weighed(3.9693912899401766f), Of::NYLON },
        { Solid{ Solid::BOX, -1.f, -5.60063f, 12.86306f, 154.2f, 1.91875f, 4.96803f }.weighed(3.656534645735519f), Of::NYLON },
        { Solid{ Solid::BOX, -1.f, -2.40062f, 12.86556f, 154.2f, 1.91375f, 5.52021f }.weighed(3.3561291747664654f), Of::NYLON },
        { Solid{ Solid::BOX, -1.f, 0.79938f, 12.86806f, 154.2f, 1.90875f, 5.58684f }.weighed(3.067736137999418f), Of::NYLON },
        { Solid{ Solid::BOX, -1.f, 3.99938f, 12.87056f, 154.2f, 1.90375f, 5.28659f }.weighed(2.791503872260364f), Of::NYLON },
        { Solid{ Solid::BOX, -1.f, 7.19937f, 12.87306f, 154.2f, 1.89875f, 4.50704f }.weighed(2.527944155363002f), Of::NYLON },
        { Solid{ Solid::BOX, -1.f, 9.6f, 12.87556f, 154.2f, 0.295f, 3.48797f }.weighed(1.1692628696246175f), Of::NYLON },
        { Solid{ Solid::BOX, 72.225f, -5.8f, 12.91691f, 3.2f, 20.36f, 5.6f }.weighed(10.540460000000166f), Of::IVORY_SUBSTITUTE },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 23, 0, nullptr, 0, 0xfffffeull, false },
    };
}
namespace lens {
    enum { WRECK0 };
    inline const Part wreck0[] = {
        { { Solid::BOX, 0.f, 0.f, 4.f, 35.f, 7.f, 36.f }, Of::GLASS },
    };
    inline const Form LIST[] = {
        { "wreck0", wreck0, 1, 0, nullptr, 0, 0x2ull, false },
    };
}
namespace looper {
    enum { WRECK0 };
    inline const Part wreck0[] = {
        { { Solid::BOX, 0.f, 42.f, 0.f, 17.f, 22.f, 3.6f }, Of::BEECH },
        { { Solid::BOX, 0.f, -3.f, 61.f, 54.f, 5.f, 6.f }, Of::BEECH },
        { { Solid::BOX, -27.f, 0.f, 0.f, 5.f, 41.f, 80.f }, Of::BEECH },
        { { Solid::BOX, 27.f, 0.f, 0.f, 5.f, 41.f, 80.f }, Of::BEECH },
        { { Solid::BOX, 0.f, 25.6f, 83.f, 17.f, 4.f, 3.6f }, Of::BEECH },
        { { Solid::BOX, 0.f, -1.2f, 78.f, 74.f, 50.5f, 28.f }, Of::BEECH },
    };
    inline const Form LIST[] = {
        { "wreck0", wreck0, 6, 0, nullptr, 0, 0x3full, false },
    };
}
namespace machine {
    enum { FOOTING, WRECK0 };
    inline const Part footing[] = {
        { { Solid::BOX, 0.f, 1.4f, 0.f, 66.f, 55.f, 51.666666666666664f }, Of::BEECH },
    };
    inline const Part wreck0[] = {
        { { Solid::BOX, 0.f, 1.4f, 51.666666666666664f, 66.f, 55.f, 51.666666666666664f }, Of::BEECH },
        { { Solid::BOX, 0.f, 1.4f, 103.33333333333333f, 66.f, 55.f, 51.666666666666664f }, Of::BEECH },
    };
    inline const Form LIST[] = {
        { "footing", footing, 1 },
        { "wreck0", wreck0, 2, 0, nullptr, 0, 0x1ull, false },
    };
}
namespace mainspring {
    enum { FOOTING, WRECK0 };
    inline const Part footing[] = {
        { { Solid::CYLINDER, 0.f, 0.f, 6.f, 5.1f, 7.f }, Of::BRASS },
    };
    inline const Part wreck0[] = {
        { { Solid::CYLINDER, 0.f, 0.f, 13.f, 5.1f, 7.f }, Of::BRASS },
        { { Solid::CYLINDER, 0.f, 0.f, 20.f, 5.1f, 7.f }, Of::BRASS },
    };
    inline const Form LIST[] = {
        { "footing", footing, 1 },
        { "wreck0", wreck0, 2, 0, nullptr, 0, 0x1ull, false },
    };
}
namespace mallets {
    enum { FELT, RUBBER, WOOD, BRASS, STEEL, WRECK0 };
    inline const Part felt[] = {
        { { Solid::SPHERE, 0.f, 0.f, -1.2f, 1.2f }, Of::HAMMER_FELT },
    };
    inline const Part rubber[] = {
        { { Solid::SPHERE, 0.f, 0.f, -0.9f, 0.9f }, Of::RUBBER },
    };
    inline const Part wood[] = {
        { { Solid::SPHERE, 0.f, 0.f, -0.8f, 0.8f }, Of::BEECH },
    };
    inline const Part brass[] = {
        { { Solid::SPHERE, 0.f, 0.f, -0.7f, 0.7f }, Of::BRASS },
    };
    inline const Part steel[] = {
        { { Solid::SPHERE, 0.f, 0.f, -0.6f, 0.6f }, Of::SPRING_STEEL },
    };
    inline const Part wreck0[] = {
        { { Solid::CYLINDER, 0.f, 0.f, 6.f, 2.f, 126.f }, Of::SPRING_STEEL },
        { { Solid::BOX, 2.2f, 0.f, 41.f, 7.f, 24.6f, 93.f }, Of::SPRING_STEEL },
    };
    inline const Form LIST[] = {
        { "felt", felt, 1 },
        { "rubber", rubber, 1 },
        { "wood", wood, 1 },
        { "brass", brass, 1 },
        { "steel", steel, 1 },
        { "wreck0", wreck0, 2, 0, nullptr, 0, 0x5ull, false },
    };
}
namespace mandolin {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 13.22489f, -0.0532f, 65.16054f, 15.85731f, 2.5936f, 8.69412f }.weighed(28.59546f), Of::CELLULOID },
        { Solid{ Solid::BOX, -7.88297f, -2.05f, 77.19114f, 17.65484f, 4.4f, 7.04484f }.weighed(129.12521f), Of::MAPLE },
        { Solid{ Solid::BOX, -3.97038f, 0.625f, 75.52992f, 25.46046f, 0.75f, 8.70398f }.weighed(70.11185f), Of::EBONY },
        { Solid{ Solid::BOX, -16.35819f, 1.05f, 81.36327f, 0.4f, 0.6f, 2.85f, 0.f, -12.f }.weighed(1.2996f), Of::BONE },
        { Solid{ Solid::BOX, -24.52544f, 0.55f, 78.85069f, 17.54921f, 3.4f, 11.84788f }.weighed(214.86052f), Of::MAPLE },
        { Solid{ Solid::BOX, 18.0726f, 1.08008f, 70.68848f, 1.4f, 1.93984f, 9.5f, 0.f, -12.f }.weighed(19.6714f), Of::EBONY },
        { Solid{ Solid::BOX, 31.2776f, -1.69461f, 70.18883f, 3.2f, 3.71078f, 4.4f, 0.f, -12.f }.weighed(136.884f), Of::BRASS },
        { Solid{ Solid::BOX, 7.88737f, 1.55f, 73.40529f, 49.1f, 1.302f, 1.549f, 0.f, -12.f }.weighed(7.04176f), Of::BRONZE },
        { Solid{ Solid::BOX, 7.66747f, 1.55f, 72.71668f, 49.1f, 1.266f, 0.84167f, 0.f, -12.f }.weighed(2.94717f), Of::BRONZE },
        { Solid{ Solid::BOX, 7.44757f, 1.55f, 71.69582f, 49.1f, 1.238f, 0.81367f, 0.f, -12.f }.weighed(0.86596f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 7.22767f, 1.55f, 70.33782f, 49.1f, 1.228f, 1.475f, 0.f, -12.f }.weighed(0.47034f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 12.31168f, 3.65f, 74.26893f, 4.f, 5.6f, 8.52f, 0.f, -12.f }.weighed(4.15558f), Of::CELLULOID },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 4.29707f, -1.44978f, 0.f, 14.f, 1.45f }.weighed(1064.8587f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 4.29707f, -1.44978f, 0.f, 1.f, 24.f }.weighed(111.74017f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 10.82988f, -2.34989f, 23.f, 15.06561f, 3.80022f, 2.f }.weighed(61.4061f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 17.36268f, -3.25f, 24.f, 1.f, 36.4274f }.weighed(169.60016f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 17.36268f, -3.25f, 60.4274f, 2.6f, 9.04f, 4.36f }.weighed(204.57378f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 12, 0, nullptr, 0, 0x1ffeull, false },
        { "holder", holder, 5, 0, nullptr, 0, 0x3e000ull, false },
    };
}
namespace marbles {
    enum { STAIR, WRECK0 };
    inline const Part stair[] = {
        { { Solid::BOX, 4.6f, -3.f, 15.4f, 1.2f, 5.4f, 0.8f }, Of::ROSEWOOD },
        { { Solid::BOX, 8.1f, -3.f, 13.f, 1.2f, 5.4f, 0.8f }, Of::ROSEWOOD },
        { { Solid::BOX, 11.6f, -3.f, 10.6f, 1.2f, 5.4f, 0.8f }, Of::ROSEWOOD },
        { { Solid::BOX, 15.1f, -3.f, 8.2f, 1.2f, 5.4f, 0.8f }, Of::ROSEWOOD },
        { { Solid::BOX, 18.6f, -3.f, 5.8f, 1.2f, 5.4f, 0.8f }, Of::ROSEWOOD },
        { { Solid::BOX, 22.1f, -3.f, 3.4f, 1.2f, 5.4f, 0.8f }, Of::ROSEWOOD },
        { { Solid::BOX, 4.6f, 3.f, 15.4f, 1.2f, 5.4f, 0.8f }, Of::ROSEWOOD },
        { { Solid::BOX, 8.1f, 3.f, 13.f, 1.2f, 5.4f, 0.8f }, Of::ROSEWOOD },
        { { Solid::BOX, 11.6f, 3.f, 10.6f, 1.2f, 5.4f, 0.8f }, Of::ROSEWOOD },
        { { Solid::BOX, 15.1f, 3.f, 8.2f, 1.2f, 5.4f, 0.8f }, Of::ROSEWOOD },
        { { Solid::BOX, 18.6f, 3.f, 5.8f, 1.2f, 5.4f, 0.8f }, Of::ROSEWOOD },
        { { Solid::BOX, 22.1f, 3.f, 3.4f, 1.2f, 5.4f, 0.8f }, Of::ROSEWOOD },
        { { Solid::BOX, 26.6f, 0.f, 0.f, 3.4f, 12.f, 0.4f }, Of::DAMPER_FELT },
    };
    inline const Part wreck0[] = {
        { { Solid::BOX, 15.5f, 0.f, 4.f, 10.f, 12.4f, 8.f }, Of::BEECH },
        { { Solid::BOX, 7.f, 0.f, 4.f, 9.f, 12.f, 14.f }, Of::BEECH },
        { { Solid::BOX, 18.8f, 0.f, 11.f, 10.6f, 8.6f, 9.f }, Of::BEECH },
        { { Solid::BOX, 9.5f, 0.f, 16.f, 8.5f, 8.6f, 7.5f }, Of::BEECH },
        { { Solid::BOX, 3.2f, 0.f, 0.f, 4.6f, 8.6f, 28.f }, Of::BEECH },
    };
    inline const Form LIST[] = {
        { "stair", stair, 13 },
        { "wreck0", wreck0, 5, 0, nullptr, 0, 0x3eull, false },
    };
}
namespace marimba {
    enum { BARS0, BARS1, PIPES0, PIPES1, WRECK0 };
    inline const Part bars0[] = {
        { { Solid::BOX, -57.006f, 16.8f, 83.1f, 5.2f, 36.f, 1.8f }, Of::ROSEWOOD },
        { { Solid::BOX, -51.056f, 16.383f, 83.1f, 5.133f, 35.167f, 1.8f }, Of::ROSEWOOD },
        { { Solid::BOX, -45.156f, 15.967f, 83.1f, 5.067f, 34.333f, 1.8f }, Of::ROSEWOOD },
        { { Solid::BOX, -39.306f, 15.758f, 83.1f, 5.033f, 33.917f, 1.8f }, Of::ROSEWOOD },
        { { Solid::BOX, -33.506f, 15.342f, 83.1f, 4.967f, 33.083f, 1.8f }, Of::ROSEWOOD },
        { { Solid::BOX, -27.756f, 14.925f, 83.1f, 4.9f, 32.25f, 1.8f }, Of::ROSEWOOD },
        { { Solid::BOX, -22.056f, 14.508f, 83.1f, 4.833f, 31.417f, 1.8f }, Of::ROSEWOOD },
        { { Solid::BOX, -16.406f, 14.3f, 83.1f, 4.8f, 31.f, 1.8f }, Of::ROSEWOOD },
        { { Solid::BOX, -10.806f, 13.883f, 83.1f, 4.733f, 30.167f, 1.8f }, Of::ROSEWOOD },
        { { Solid::BOX, -5.256f, 13.467f, 83.1f, 4.667f, 29.333f, 1.8f }, Of::ROSEWOOD },
        { { Solid::BOX, 0.244f, 13.258f, 83.1f, 4.633f, 28.917f, 1.8f }, Of::ROSEWOOD },
        { { Solid::BOX, 5.694f, 12.842f, 83.1f, 4.567f, 28.083f, 1.8f }, Of::ROSEWOOD },
        { { Solid::BOX, 11.094f, 12.425f, 83.1f, 4.5f, 27.25f, 1.8f }, Of::ROSEWOOD },
        { { Solid::BOX, 16.444f, 12.008f, 83.1f, 4.433f, 26.417f, 1.8f }, Of::ROSEWOOD },
        { { Solid::BOX, 21.744f, 11.8f, 83.1f, 4.4f, 26.f, 1.8f }, Of::ROSEWOOD },
        { { Solid::BOX, 26.994f, 11.383f, 83.1f, 4.333f, 25.167f, 1.8f }, Of::ROSEWOOD },
        { { Solid::BOX, 32.194f, 10.967f, 83.1f, 4.267f, 24.333f, 1.8f }, Of::ROSEWOOD },
        { { Solid::BOX, 37.344f, 10.758f, 83.1f, 4.233f, 23.917f, 1.8f }, Of::ROSEWOOD },
        { { Solid::BOX, 42.444f, 10.342f, 83.1f, 4.167f, 23.083f, 1.8f }, Of::ROSEWOOD },
        { { Solid::BOX, 47.494f, 9.925f, 83.1f, 4.1f, 22.25f, 1.8f }, Of::ROSEWOOD },
        { { Solid::BOX, 52.494f, 9.508f, 83.1f, 4.033f, 21.417f, 1.8f }, Of::ROSEWOOD },
        { { Solid::BOX, 57.444f, 9.3f, 83.1f, 4.f, 21.f, 1.8f }, Of::ROSEWOOD },
    };
    inline const Part bars1[] = {
        { { Solid::BOX, -54.025f, -18.992f, 86.5f, 4.753f, 35.583f, 1.8f }, Of::ROSEWOOD },
        { { Solid::BOX, -48.1f, -18.575f, 86.5f, 4.692f, 34.75f, 1.8f }, Of::ROSEWOOD },
        { { Solid::BOX, -36.4f, -17.95f, 86.5f, 4.6f, 33.5f, 1.8f }, Of::ROSEWOOD },
        { { Solid::BOX, -30.625f, -17.533f, 86.5f, 4.539f, 32.667f, 1.8f }, Of::ROSEWOOD },
        { { Solid::BOX, -24.9f, -17.117f, 86.5f, 4.477f, 31.833f, 1.8f }, Of::ROSEWOOD },
        { { Solid::BOX, -13.6f, -16.492f, 86.5f, 4.385f, 30.583f, 1.8f }, Of::ROSEWOOD },
        { { Solid::BOX, -8.025f, -16.075f, 86.5f, 4.324f, 29.75f, 1.8f }, Of::ROSEWOOD },
        { { Solid::BOX, 2.975f, -15.45f, 86.5f, 4.232f, 28.5f, 1.8f }, Of::ROSEWOOD },
        { { Solid::BOX, 8.4f, -15.033f, 86.5f, 4.171f, 27.667f, 1.8f }, Of::ROSEWOOD },
        { { Solid::BOX, 13.775f, -14.617f, 86.5f, 4.109f, 26.833f, 1.8f }, Of::ROSEWOOD },
        { { Solid::BOX, 24.375f, -13.992f, 86.5f, 4.017f, 25.583f, 1.8f }, Of::ROSEWOOD },
        { { Solid::BOX, 29.6f, -13.575f, 86.5f, 3.956f, 24.75f, 1.8f }, Of::ROSEWOOD },
        { { Solid::BOX, 39.9f, -12.95f, 86.5f, 3.864f, 23.5f, 1.8f }, Of::ROSEWOOD },
        { { Solid::BOX, 44.975f, -12.533f, 86.5f, 3.803f, 22.667f, 1.8f }, Of::ROSEWOOD },
        { { Solid::BOX, 50.f, -12.117f, 86.5f, 3.741f, 21.833f, 1.8f }, Of::ROSEWOOD },
    };
    inline const Part pipes0[] = {
        { { Solid::CYLINDER, -57.006f, 16.8f, 19.6f, 2.f, 62.f }, Of::ALUMINIUM },
        { { Solid::CYLINDER, -51.056f, 16.383f, 23.199f, 2.f, 58.401f }, Of::ALUMINIUM },
        { { Solid::CYLINDER, -45.156f, 15.967f, 29.57f, 2.f, 52.03f }, Of::ALUMINIUM },
        { { Solid::CYLINDER, -39.306f, 15.758f, 32.491f, 2.f, 49.109f }, Of::ALUMINIUM },
        { { Solid::CYLINDER, -33.506f, 15.342f, 37.849f, 2.f, 43.751f }, Of::ALUMINIUM },
        { { Solid::CYLINDER, -27.756f, 14.925f, 42.622f, 2.f, 38.978f }, Of::ALUMINIUM },
        { { Solid::CYLINDER, -22.056f, 14.508f, 46.874f, 2.f, 34.726f }, Of::ALUMINIUM },
        { { Solid::CYLINDER, -16.406f, 14.3f, 48.823f, 2.f, 32.777f }, Of::ALUMINIUM },
        { { Solid::CYLINDER, -10.806f, 13.883f, 52.399f, 2.f, 29.201f }, Of::ALUMINIUM },
        { { Solid::CYLINDER, -5.256f, 13.467f, 55.585f, 2.f, 26.015f }, Of::ALUMINIUM },
        { { Solid::CYLINDER, 0.244f, 13.258f, 57.045f, 2.f, 24.555f }, Of::ALUMINIUM },
        { { Solid::CYLINDER, 5.694f, 12.842f, 59.724f, 2.f, 21.876f }, Of::ALUMINIUM },
        { { Solid::CYLINDER, 11.094f, 12.425f, 62.111f, 2.f, 19.489f }, Of::ALUMINIUM },
        { { Solid::CYLINDER, 16.444f, 12.008f, 64.237f, 2.f, 17.363f }, Of::ALUMINIUM },
        { { Solid::CYLINDER, 21.744f, 11.8f, 65.212f, 2.f, 16.388f }, Of::ALUMINIUM },
        { { Solid::CYLINDER, 26.994f, 11.383f, 67.f, 2.f, 14.6f }, Of::ALUMINIUM },
        { { Solid::CYLINDER, 32.194f, 10.967f, 68.593f, 2.f, 13.007f }, Of::ALUMINIUM },
        { { Solid::CYLINDER, 37.344f, 10.758f, 69.323f, 2.f, 12.277f }, Of::ALUMINIUM },
        { { Solid::CYLINDER, 42.444f, 10.342f, 70.662f, 2.f, 10.938f }, Of::ALUMINIUM },
        { { Solid::CYLINDER, 47.494f, 9.925f, 71.855f, 2.f, 9.745f }, Of::ALUMINIUM },
        { { Solid::CYLINDER, 52.494f, 9.508f, 72.919f, 2.f, 8.681f }, Of::ALUMINIUM },
        { { Solid::CYLINDER, 57.444f, 9.3f, 73.406f, 2.f, 8.194f }, Of::ALUMINIUM },
    };
    inline const Part pipes1[] = {
        { { Solid::CYLINDER, -54.025f, -18.992f, 23.126f, 2.f, 61.874f }, Of::ALUMINIUM },
        { { Solid::CYLINDER, -48.1f, -18.575f, 29.877f, 2.f, 55.123f }, Of::ALUMINIUM },
        { { Solid::CYLINDER, -36.4f, -17.95f, 38.647f, 2.f, 46.353f }, Of::ALUMINIUM },
        { { Solid::CYLINDER, -30.625f, -17.533f, 43.704f, 2.f, 41.296f }, Of::ALUMINIUM },
        { { Solid::CYLINDER, -24.9f, -17.117f, 48.21f, 2.f, 36.79f }, Of::ALUMINIUM },
        { { Solid::CYLINDER, -13.6f, -16.492f, 54.063f, 2.f, 30.937f }, Of::ALUMINIUM },
        { { Solid::CYLINDER, -8.025f, -16.075f, 57.438f, 2.f, 27.562f }, Of::ALUMINIUM },
        { { Solid::CYLINDER, 2.975f, -15.45f, 61.823f, 2.f, 23.177f }, Of::ALUMINIUM },
        { { Solid::CYLINDER, 8.4f, -15.033f, 64.352f, 2.f, 20.648f }, Of::ALUMINIUM },
        { { Solid::CYLINDER, 13.775f, -14.617f, 66.605f, 2.f, 18.395f }, Of::ALUMINIUM },
        { { Solid::CYLINDER, 24.375f, -13.992f, 69.532f, 2.f, 15.468f }, Of::ALUMINIUM },
        { { Solid::CYLINDER, 29.6f, -13.575f, 71.219f, 2.f, 13.781f }, Of::ALUMINIUM },
        { { Solid::CYLINDER, 39.9f, -12.95f, 73.412f, 2.f, 11.588f }, Of::ALUMINIUM },
        { { Solid::CYLINDER, 44.975f, -12.533f, 74.676f, 2.f, 10.324f }, Of::ALUMINIUM },
        { { Solid::CYLINDER, 50.f, -12.117f, 75.802f, 2.f, 9.198f }, Of::ALUMINIUM },
    };
    inline const Part wreck0[] = {
        { { Solid::BOX, -65.8f, 14.f, 78.4f, 8.6f, 3.4f, 3.4f }, Of::BEECH },
        { { Solid::BOX, 65.8f, 14.f, 78.4f, 8.6f, 3.4f, 3.4f }, Of::BEECH },
        { { Solid::BOX, -62.5f, 0.f, 0.f, 4.8f, 40.6f, 84.6f }, Of::BEECH },
        { { Solid::BOX, 62.5f, 0.f, 0.f, 4.8f, 40.6f, 84.6f }, Of::BEECH },
        { { Solid::BOX, -65.6f, -1.f, 75.f, 3.8f, 46.f, 12.4f }, Of::BEECH },
        { { Solid::BOX, -65.6f, 20.4f, 43.f, 3.8f, 2.8f, 45.f }, Of::BEECH },
        { { Solid::BOX, -69.f, 25.5f, 78.4f, 3.f, 25.f, 16.6f }, Of::BEECH },
        { { Solid::BOX, 69.f, 25.5f, 78.4f, 3.f, 25.f, 16.6f }, Of::BEECH },
        { { Solid::BOX, 0.f, 37.f, 92.5f, 141.f, 2.6f, 3.f }, Of::BEECH },
        { { Solid::BOX, 64.f, 37.f, 93.f, 4.f, 4.f, 4.f }, Of::BEECH },
    };
    inline const Form LIST[] = {
        { "bars0", bars0, 22, 1, nullptr, 0, 0x1ull, false },
        { "bars1", bars1, 15, 1, nullptr, 0, 0x10ull, false },
        { "pipes0", pipes0, 22, 2, nullptr, 0, 0x2ull, false },
        { "pipes1", pipes1, 15, 2, nullptr, 0, 0x0ull, false },
        { "wreck0", wreck0, 10, 0, nullptr, 0, 0x3fccull, false },
    };
}
namespace melodic_tom {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 0.f, -8.3f, 70.f, 30.48f, 30.48f, 0.05f }.weighed(43.77953f), Of::CALFSKIN },
        { Solid{ Solid::BOX, 0.f, 7.7f, 75.05f, 1.4f, 33.4f, 1.4f }.weighed(29.86644f), Of::MAPLE },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 0.f, 8.2f, 0.f, 1.95f, 48.14f }.weighed(187.13243f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, -14.28942f, -16.55f, 0.f, 1.95f, 48.14f }.weighed(187.13243f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 14.28942f, -16.55f, 0.f, 1.95f, 48.14f }.weighed(187.13243f), Of::SPRING_STEEL },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 2, 0, nullptr, 0, 0x6ull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x38ull, false },
    };
}
namespace mirror {
    enum { WRECK0 };
    inline const Part wreck0[] = {
        { { Solid::BOX, 0.f, 0.f, 3.f, 46.f, 12.f, 36.f }, Of::GLASS },
    };
    inline const Form LIST[] = {
        { "wreck0", wreck0, 1, 0, nullptr, 0, 0x2ull, false },
    };
}
namespace monitor {
    enum { FOOTING, WRECK0 };
    inline const Part footing[] = {
        { { Solid::BOX, 0.f, 0.f, 0.f, 52.f, 38.f, 14.333333333333334f }, Of::BEECH },
    };
    inline const Part wreck0[] = {
        { { Solid::BOX, 0.f, 0.f, 14.333333333333334f, 52.f, 38.f, 14.333333333333334f }, Of::BEECH },
        { { Solid::BOX, 0.f, 0.f, 28.666666666666668f, 52.f, 38.f, 14.333333333333334f }, Of::BEECH },
    };
    inline const Form LIST[] = {
        { "footing", footing, 1 },
        { "wreck0", wreck0, 2, 0, nullptr, 0, 0x1ull, false },
    };
}
namespace mridangam {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 0.f, 0.f, 6.5f, 58.f, 31.f, 31.f }.weighed(5400.120618779494f), Of::ROSEWOOD },
        { Solid{ Solid::BOX, 0.f, 0.f, 5.3f, 56.26f, 33.4f, 33.4f }.weighed(543.910829770397f), Of::LEATHER },
        { Solid{ Solid::BOX, -29.f, 0.f, 9.2f, 2.8f, 25.6f, 25.6f }.weighed(237.32912337501512f), Of::CALFSKIN },
        { Solid{ Solid::BOX, 29.f, 0.f, 11.4f, 2.8f, 21.2f, 21.2f }.weighed(152.56677836251583f), Of::CALFSKIN },
        { Solid{ Solid::BOX, -36.f, 0.f, 1.8f, 3.f, 6.f, 23.2f }.weighed(68.4238879951863f), Of::RUBBER },
        { Solid{ Solid::BOX, 35.49f, 0.f, 1.8f, 3.f, 5.2f, 22.8f }.weighed(51.39394253860701f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 6, 0, nullptr, 0, 0x7eull, false },
    };
}
namespace music_box {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -1.4f, 0.175f, 79.5f, 19.5f, 12.8f, 4.7f }.weighed(170.4543f), Of::WALNUT },
        { Solid{ Solid::BOX, -1.4f, -5.625f, 84.2f, 19.5f, 1.9f, 11.776f }.weighed(160.33997f), Of::WALNUT },
        { Solid{ Solid::BOX, -1.4f, 0.175f, 79.6f, 16.9f, 10.2f, 3.f }.weighed(304.8682f), Of::CAST_IRON },
        { Solid{ Solid::BOX, -1.3f, -2.925f, 81.f, 14.4f, 3.4f, 3.4f }.weighed(151.68123f), Of::BRASS },
        { Solid{ Solid::BOX, 7.525f, -1.925f, 80.25f, 7.25f, 5.2f, 6.1f }.weighed(195.5f), Of::BRASS },
        { Solid{ Solid::BOX, -2.f, 4.775f, 82.05f, 10.4f, 1.4f, 1.f }.weighed(47.736f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -6.19172f, 1.475f, 82.4f, 1.09655f, 5.6f, 0.7f }.weighed(5.31647f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -5.26069f, 1.475f, 82.4f, 1.08414f, 5.6f, 0.7f }.weighed(5.46116f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -4.32966f, 1.475f, 82.4f, 1.07172f, 5.6f, 0.7f }.weighed(5.57517f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -3.39862f, 1.475f, 82.4f, 1.05931f, 5.6f, 0.7f }.weighed(4.75784f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -2.46759f, 1.475f, 82.4f, 1.0469f, 5.6f, 0.7f }.weighed(4.39667f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -1.53655f, 1.475f, 82.4f, 1.03448f, 5.6f, 0.7f }.weighed(4.46771f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -0.60552f, 1.475f, 82.4f, 1.02207f, 5.6f, 0.7f }.weighed(4.51501f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.32552f, 1.475f, 82.4f, 1.00966f, 5.6f, 0.7f }.weighed(4.54017f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 1.25655f, 1.475f, 82.4f, 0.99724f, 5.6f, 0.7f }.weighed(4.54474f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 2.18759f, 1.475f, 82.4f, 0.98483f, 5.6f, 0.7f }.weighed(4.53021f), Of::SPRING_STEEL },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, -1.4f, 0.175f, 0.f, 14.f, 1.45f }.weighed(1064.8587f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, -1.4f, 0.175f, 0.f, 1.f, 76.f }.weighed(353.84386f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -1.4f, 0.175f, 76.f, 19.5f, 12.8f, 2.f }.weighed(382.3872f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 16, 0, nullptr, 0, 0x1fffeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0xe0000ull, false },
    };
}
namespace muted_trumpet {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -28.78134f, 4.5f, 144.641f, 6.263f, 2.718f, 2.718f }.weighed(104.36489f), Of::BRASS },
        { Solid{ Solid::BOX, -13.31284f, 1.9f, 132.13374f, 2.2f, 2.2f, 16.4f }.weighed(134.90863f), Of::BRASS },
        { Solid{ Solid::BOX, -17.0881f, 2.815f, 135.03374f, 9.05052f, 3.33f, 4.7f }.weighed(29.40148f), Of::BRASS },
        { Solid{ Solid::BOX, -10.91284f, 1.9f, 132.13374f, 2.2f, 2.2f, 16.4f }.weighed(135.23308f), Of::BRASS },
        { Solid{ Solid::BOX, -10.91284f, 3.70069f, 135.23374f, 1.5f, 5.10139f, 4.3f }.weighed(14.27733f), Of::BRASS },
        { Solid{ Solid::BOX, -8.51284f, 1.9f, 132.13374f, 2.2f, 2.2f, 16.4f }.weighed(135.23308f), Of::BRASS },
        { Solid{ Solid::BOX, -2.26783f, 2.815f, 135.03374f, 13.99002f, 3.33f, 4.7f }.weighed(45.42758f), Of::BRASS },
        { Solid{ Solid::BOX, -9.08134f, 4.5f, 145.25f, 33.137f, 1.5f, 1.5f }.weighed(89.70585f), Of::BRASS },
        { Solid{ Solid::BOX, -17.51284f, 1.9f, 137.38374f, 0.5f, 5.2f, 8.61626f }.weighed(28.04293f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, -4.31284f, 1.9f, 137.38374f, 0.5f, 5.2f, 8.61626f }.weighed(28.04293f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 9.73716f, 3.2f, 135.78374f, 6.5f, 4.6f, 11.21626f }.weighed(40.77852f), Of::BRASS },
        { Solid{ Solid::BOX, -0.51284f, 1.9f, 136.63374f, 16.f, 1.5f, 1.5f }.weighed(17.03352f), Of::BRASS },
        { Solid{ Solid::BOX, -21.86284f, 0.6f, 136.75124f, 18.365f, 3.865f, 9.88126f }.weighed(43.3741f), Of::BRASS },
        { Solid{ Solid::BOX, -2.45001f, -0.7f, 139.8f, 46.92567f, 12.4f, 12.4f }.weighed(187.27763f), Of::BRASS },
        { Solid{ Solid::BOX, 29.53784f, -0.7f, 139.8f, 17.35f, 0.3f, 1.85f }.weighed(11.35568f), Of::BRASS },
        { Solid{ Solid::BOX, 25.56283f, -0.7f, 141.75f, 26.1f, 8.5f, 8.5f }.weighed(65.52661f), Of::ALUMINIUM },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, -8.51284f, 1.9f, 0.f, 17.00745f, 1.45f }.weighed(1430.47814f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, -8.51284f, 1.9f, 0.f, 1.f, 130.13374f }.weighed(605.88191f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -8.51284f, 1.9f, 130.13374f, 2.6f, 4.74f, 4.36f }.weighed(108.55994f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 16, 0, nullptr, 0, 0x1fffeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0xe0000ull, false },
    };
}
namespace needleplate {
    enum { FOOTING, WRECK0 };
    inline const Part footing[] = {
        { { Solid::CYLINDER, 0.f, 0.f, 6.f, 8.8f, 3.533333333333333f }, Of::BRASS },
    };
    inline const Part wreck0[] = {
        { { Solid::CYLINDER, 0.f, 0.f, 9.533333333333333f, 8.8f, 3.533333333333333f }, Of::BRASS },
        { { Solid::CYLINDER, 0.f, 0.f, 13.066666666666666f, 8.8f, 3.533333333333333f }, Of::BRASS },
    };
    inline const Form LIST[] = {
        { "footing", footing, 1 },
        { "wreck0", wreck0, 2, 0, nullptr, 0, 0x1ull, false },
    };
}
namespace nylon_guitar {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 16.81577f, 2.15f, 71.99256f, 11.42464f, 0.4f, 11.42464f }.weighed(0.001f), Of::CEDAR },
        { Solid{ Solid::BOX, -14.68271f, -1.5f, 78.01326f, 33.07271f, 6.8f, 12.35336f }.weighed(299.57259f), Of::CEDAR },
        { Solid{ Solid::BOX, -9.05836f, 2.3f, 75.62436f, 44.30184f, 0.8f, 14.74019f }.weighed(192.24022f), Of::EBONY },
        { Solid{ Solid::BOX, -30.62438f, 2.8f, 85.19343f, 0.5f, 0.8f, 5.2f, 0.f, -12.f }.weighed(3.952f), Of::BONE },
        { Solid{ Solid::BOX, -39.36067f, 0.525f, 83.88193f, 18.88803f, 3.75f, 11.22663f }.weighed(179.32196f), Of::CEDAR },
        { Solid{ Solid::BOX, 32.95521f, 3.00729f, 64.88648f, 2.8f, 1.78541f, 18.6f, 0.f, -12.f }.weighed(62.82591f), Of::ROSEWOOD },
        { Solid{ Solid::BOX, 2.33637f, 3.35f, 75.81435f, 66.5f, 0.812f, 1.404f, 0.f, -12.f }.weighed(5.84907f), Of::COPPER },
        { Solid{ Solid::BOX, 2.12231f, 3.35f, 75.03114f, 66.5f, 0.791f, 0.9462f, 0.f, -12.f }.weighed(3.86076f), Of::COPPER },
        { Solid{ Solid::BOX, 1.90824f, 3.35f, 74.24501f, 66.5f, 0.776f, 0.4944f, 0.f, -12.f }.weighed(2.6927f), Of::COPPER },
        { Solid{ Solid::BOX, 1.69418f, 3.35f, 73.22519f, 66.5f, 0.802f, 0.5204f, 0.f, -12.f }.weighed(0.58051f), Of::NYLON },
        { Solid{ Solid::BOX, 1.48011f, 3.35f, 72.01474f, 66.5f, 0.781f, 0.9362f, 0.f, -12.f }.weighed(0.36611f), Of::NYLON },
        { Solid{ Solid::BOX, 1.26604f, 3.35f, 70.7989f, 66.5f, 0.771f, 1.363f, 0.f, -12.f }.weighed(0.28133f), Of::NYLON },
        { Solid{ Solid::BOX, 22.02027f, 5.2f, 74.05603f, 3.2f, 5.6f, 9.64f, 0.f, -12.f }.weighed(5.11566f), Of::LEATHER },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 6.62317f, -1.35802f, 0.f, 14.f, 1.45f }.weighed(1064.8587f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 6.62317f, -1.35802f, 0.f, 1.f, 24.f }.weighed(111.74017f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 19.41303f, -2.10401f, 23.f, 27.57971f, 3.49198f, 2.f }.weighed(119.29745f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 32.20288f, -2.85f, 24.f, 1.f, 29.30094f }.weighed(136.4205f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 32.20288f, -2.85f, 53.30094f, 2.6f, 12.59f, 4.36f }.weighed(283.84102f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 13, 0, nullptr, 0, 0x3ffeull, false },
        { "holder", holder, 5, 0, nullptr, 0, 0x7c000ull, false },
    };
}
namespace oboe {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -16.04616f, -0.10402f, 139.70859f, 0.7f, 0.7f, 7.2f, 0.f, 32.f }.weighed(12.8209f), Of::CANE },
        { Solid{ Solid::BOX, 0.14287f, 1.76411f, 106.71429f, 2.f, 2.53246f, 23.1f, 0.f, 32.f }.weighed(20.38204f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, -5.18703f, -0.56886f, 118.50215f, 3.73971f, 4.77972f, 18.2f, 0.f, 32.f }.weighed(27.44388f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 3.98477f, 0.81373f, 101.19172f, 5.75447f, 2.22726f, 19.f, 0.f, 32.f }.weighed(34.61878f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 9.28175f, 0.94396f, 95.10125f, 2.51928f, 2.2761f, 6.9f, 0.f, 32.f }.weighed(12.18272f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, -8.52131f, -0.10402f, 125.08408f, 4.5094f, 4.5094f, 10.9094f, 0.f, 32.f }.weighed(20.80224f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, -2.95716f, -0.10402f, 110.39085f, 4.9106f, 4.9106f, 24.3106f, 0.f, 32.f }.weighed(67.48173f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 7.24379f, -0.10402f, 93.62889f, 5.85263f, 5.85263f, 24.75263f, 0.f, 32.f }.weighed(69.65873f), Of::NICKEL_SILVER },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 2.08767f, -6.60402f, 0.f, 15.88317f, 1.45f }.weighed(1285.49705f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 2.08767f, -6.60402f, 0.f, 1.f, 113.92682f }.weighed(530.42508f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 2.08767f, -4.04811f, 113.37682f, 1.1f, 5.11182f, 1.1f }.weighed(24.43541f), Of::SPRING_STEEL },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 8, 0, nullptr, 0, 0x1feull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0xe00ull, false },
    };
}
namespace ocarina {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -0.6f, 2.4534f, 143.2f, 2.f, 6.3f, 0.83f }.weighed(17.50594f), Of::FIRED_CLAY },
        { Solid{ Solid::BOX, -6.04f, -1.55488f, 145.02582f, 1.64f, 1.20735f, 1.42323f }.weighed(0.89095f), Of::RUBBER },
        { Solid{ Solid::BOX, -4.35667f, -1.41058f, 145.20642f, 1.74f, 1.27402f, 1.4899f }.weighed(0.93902f), Of::RUBBER },
        { Solid{ Solid::BOX, -2.67333f, -1.33466f, 145.28564f, 1.84f, 1.34069f, 1.55656f }.weighed(0.99065f), Of::RUBBER },
        { Solid{ Solid::BOX, -0.99f, -1.31499f, 145.28148f, 1.94f, 1.40735f, 1.62323f }.weighed(1.04583f), Of::RUBBER },
        { Solid{ Solid::BOX, 0.685f, -1.3461f, 145.18535f, 2.09f, 1.50735f, 1.72323f }.weighed(1.13528f), Of::RUBBER },
        { Solid{ Solid::BOX, 2.41f, -1.42584f, 145.11714f, 1.94f, 1.40735f, 1.62323f }.weighed(1.04583f), Of::RUBBER },
        { Solid{ Solid::BOX, 4.135f, -1.55566f, 144.97465f, 1.79f, 1.30735f, 1.52323f }.weighed(0.96439f), Of::RUBBER },
        { Solid{ Solid::BOX, 5.86f, -1.74557f, 144.74311f, 1.64f, 1.20735f, 1.42323f }.weighed(0.89095f), Of::RUBBER },
        { Solid{ Solid::BOX, -4.24f, -4.59478f, 140.319f, 2.24f, 1.60735f, 1.82323f }.weighed(1.23273f), Of::RUBBER },
        { Solid{ Solid::BOX, 2.16f, -4.57927f, 140.34197f, 2.24f, 1.60735f, 1.82323f }.weighed(1.23273f), Of::RUBBER },
        { Solid{ Solid::BOX, -3.99f, -3.9776f, 145.63939f, 1.34f, 0.83362f, 1.31175f }.weighed(0.76809f), Of::RUBBER },
        { Solid{ Solid::BOX, 1.435f, -3.99227f, 145.7297f, 1.19f, 0.73362f, 1.21175f }.weighed(0.71867f), Of::RUBBER },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 0.f, -2.9966f, 0.f, 17.08862f, 1.45f }.weighed(1441.329f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.f, -2.9966f, 0.f, 1.f, 139.f }.weighed(647.1618f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, -2.9966f, 139.f, 4.3f, 1.6f, 2.f }.weighed(10.54016f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 13, 0, nullptr, 0, 0x3ffeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x1c000ull, false },
    };
}
namespace open_hat {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 0.f, -7.45f, 99.9f, 2.6f, 2.6f, 12.2f }.weighed(37.15279f), Of::CHROME },
        { Solid{ Solid::BOX, 0.f, -7.45f, 105.9f, 4.f, 2.4f, 3.4f }.weighed(44.92415f), Of::CHROME },
        { Solid{ Solid::BOX, 0.f, -7.45f, 104.f, 35.6f, 35.6f, 2.6f }.weighed(946.01126f), Of::BRONZE },
        { Solid{ Solid::BOX, 11.57f, 8.55f, 109.65f, 1.4f, 33.4f, 1.4f }.weighed(29.86644f), Of::MAPLE },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 0.f, -7.45f, 0.f, 14.01813f, 1.45f }.weighed(1066.84992f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.f, -7.45f, 0.f, 1.f, 97.9f }.weighed(455.80677f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.f, -7.45f, 97.9f, 1.6f, 2.f }.weighed(3.21699f), Of::RED_FELT },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 4, 0, nullptr, 0, 0x1eull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0xe0ull, false },
    };
}
namespace open_piano {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -53.f, 0.f, 4.f, 12.f, 12.f, 697.6f }.weighed(125149.43999999999f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 53.f, 0.f, 4.f, 12.f, 12.f, 697.6f }.weighed(125149.43999999997f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, 0.f, 52.f, 94.f, 12.f, 20.f }.weighed(22729.20000000001f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, 0.f, 681.6f, 94.f, 12.f, 20.f }.weighed(22729.20000000001f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, 33.f, 67.f, 94.f, 54.f, 4.f }.weighed(14314.320000000007f), Of::MAPLE },
        { Solid{ Solid::BOX, 0.f, 3.6f, 75.4f, 94.f, 1.2f, 1.2f }.weighed(95.42879999999423f), Of::MAPLE },
        { Solid{ Solid::BOX, -42.3f, 10.475f, 71.8f, 7.7f, 21.05f, 609.8f }.weighed(391.753719978733f), Of::MAPLE },
        { Solid{ Solid::BOX, -34.69286f, 10.475f, 71.8f, 7.48571f, 21.05f, 609.8f }.weighed(391.06907712155953f), Of::MAPLE },
        { Solid{ Solid::BOX, -27.64286f, 10.475f, 71.8f, 8.72857f, 21.05f, 609.8f }.weighed(392.21014855016256f), Of::MAPLE },
        { Solid{ Solid::BOX, -19.92857f, 10.475f, 71.8f, 8.72857f, 21.05f, 609.8f }.weighed(391.5255056929891f), Of::MAPLE },
        { Solid{ Solid::BOX, -12.21429f, 10.475f, 71.8f, 8.72857f, 21.05f, 609.8f }.weighed(392.6665771215921f), Of::MAPLE },
        { Solid{ Solid::BOX, -4.5f, 10.475f, 71.8f, 8.72857f, 21.05f, 609.8f }.weighed(391.98193426441867f), Of::MAPLE },
        { Solid{ Solid::BOX, 2.7f, 10.475f, 71.8f, 7.7f, 21.05f, 609.8f }.weighed(357.4367631787318f), Of::MAPLE },
        { Solid{ Solid::BOX, 9.66429f, 10.475f, 71.8f, 8.77143f, 21.05f, 609.8f }.weighed(391.98193426441867f), Of::MAPLE },
        { Solid{ Solid::BOX, 17.35714f, 10.475f, 71.8f, 8.72857f, 21.05f, 609.8f }.weighed(391.2972914073034f), Of::MAPLE },
        { Solid{ Solid::BOX, 25.07143f, 10.475f, 71.8f, 8.72857f, 21.05f, 609.8f }.weighed(392.43836283584824f), Of::MAPLE },
        { Solid{ Solid::BOX, 32.78571f, 10.475f, 71.8f, 8.72857f, 21.05f, 609.8f }.weighed(391.753719978733f), Of::MAPLE },
        { Solid{ Solid::BOX, 40.09286f, 10.475f, 71.8f, 7.91429f, 21.05f, 609.8f }.weighed(392.8947914072778f), Of::MAPLE },
        { Solid{ Solid::BOX, 45.f, 10.475f, 71.8f, 2.3f, 21.05f, 609.8f }.weighed(91.62109814432915f), Of::MAPLE },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 19, 0, nullptr, 0, 0xffffeull, false },
    };
}
namespace orchestra_box {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 0.f, -16.f, 83.4f, 90.2f, 1.6f, 25.6f }.weighed(837.97586f), Of::IRON },
        { Solid{ Solid::BOX, -30.9f, 0.f, 83.4f, 23.2f, 23.2f, 19.1f }.weighed(1252.53069f), Of::COPPER },
        { Solid{ Solid::BOX, -30.9f, 0.f, 102.13f, 23.9f, 23.9f, 0.57f }.weighed(46.98893f), Of::CALFSKIN },
        { Solid{ Solid::BOX, -6.f, 0.f, 83.4f, 2.6f, 2.6f, 19.6f }.weighed(117.96429f), Of::IRON },
        { Solid{ Solid::BOX, -6.f, 0.f, 101.55f, 19.4f, 19.4f, 2.7f }.weighed(234.10922f), Of::BRONZE },
        { Solid{ Solid::BOX, 9.1f, 6.775f, 83.4f, 6.2f, 25.35f, 19.1f }.weighed(255.8474f), Of::BRASS },
        { Solid{ Solid::BOX, 16.2f, 8.275f, 83.4f, 6.2f, 22.35f, 19.1f }.weighed(252.4427f), Of::BRASS },
        { Solid{ Solid::BOX, 23.3f, 9.775f, 83.4f, 6.2f, 19.35f, 19.1f }.weighed(249.038f), Of::BRASS },
        { Solid{ Solid::BOX, 30.7f, 2.15f, 83.4f, 1.9f, 31.6f, 19.7f }.weighed(70.59153f), Of::MAPLE },
        { Solid{ Solid::BOX, 35.1f, 4.625f, 83.4f, 1.9f, 26.65f, 19.7f }.weighed(70.39745f), Of::MAPLE },
        { Solid{ Solid::BOX, 39.5f, 7.1f, 83.4f, 1.9f, 21.7f, 19.7f }.weighed(70.20338f), Of::MAPLE },
        { Solid{ Solid::BOX, 0.f, 1.08869f, 100.34238f, 85.2f, 37.02262f, 9.55761f }.weighed(620.57649f), Of::MAPLE },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 0.f, 0.f, 0.f, 20.f, 1.45f }.weighed(1864.68305f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.f, 0.f, 0.f, 1.f, 79.f }.weighed(367.81138f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, 0.f, 79.f, 91.f, 40.f, 2.f }.weighed(5576.48f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 12, 0, nullptr, 0, 0x1ffeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0xe000ull, false },
    };
}
namespace oud {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 9.27471f, 6.6f, 65.33775f, 24.3f, 0.4f, 18.4f, 0.f, -12.f }.weighed(10.354f), Of::ROSEWOOD },
        { Solid{ Solid::BOX, -19.83412f, 3.65f, 78.13734f, 21.15821f, 5.5f, 9.027f }.weighed(211.95994f), Of::WALNUT },
        { Solid{ Solid::BOX, -19.93193f, 6.7f, 78.181f, 20.94302f, 0.6f, 8.98126f }.weighed(45.84608f), Of::EBONY },
        { Solid{ Solid::BOX, -29.94901f, 6.9f, 83.25112f, 0.4f, 0.6f, 3.9f, 0.f, -12.f }.weighed(1.7784f), Of::BONE },
        { Solid{ Solid::BOX, -33.34115f, -1.95783f, 77.58575f, 9.00582f, 16.60555f, 16.63002f }.weighed(100.47941f), Of::WALNUT },
        { Solid{ Solid::BOX, 27.27262f, 6.9f, 65.73778f, 2.f, 1.2f, 14.5f, 0.f, -12.f }.weighed(24.91072f), Of::ROSEWOOD },
        { Solid{ Solid::BOX, -0.3423f, 7.4f, 74.17589f, 59.55f, 0.71f, 2.849f, 0.f, -12.f }.weighed(5.05865f), Of::COPPER },
        { Solid{ Solid::BOX, -0.57437f, 7.4f, 73.46341f, 59.55f, 0.69f, 2.0734f, 0.f, -12.f }.weighed(6.76398f), Of::COPPER },
        { Solid{ Solid::BOX, -0.80644f, 7.4f, 72.87613f, 59.55f, 0.674f, 1.0418f, 0.f, -12.f }.weighed(4.56977f), Of::COPPER },
        { Solid{ Solid::BOX, -1.03852f, 7.4f, 71.77552f, 59.55f, 0.692f, 1.0598f, 0.f, -12.f }.weighed(0.84538f), Of::NYLON },
        { Solid{ Solid::BOX, -1.27059f, 7.4f, 70.19483f, 59.55f, 0.676f, 2.0594f, 0.f, -12.f }.weighed(0.57729f), Of::NYLON },
        { Solid{ Solid::BOX, -1.50266f, 7.4f, 68.61219f, 59.55f, 0.664f, 3.063f, 0.f, -12.f }.weighed(0.40991f), Of::NYLON },
        { Solid{ Solid::BOX, 19.82296f, 9.2f, 72.06721f, 2.f, 5.6f, 10.44f, 0.f, -12.f }.weighed(4.96366f), Of::BONE },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, -3.66572f, 0.41903f, 0.f, 14.f, 1.45f }.weighed(1064.8587f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, -3.66572f, 0.41903f, 0.f, 1.f, 24.f }.weighed(111.74017f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 7.43448f, 3.40952f, 23.f, 24.2004f, 7.98097f, 2.f }.weighed(107.04685f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 18.53468f, 6.4f, 24.f, 1.f, 30.43f }.weighed(141.67722f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 18.53468f, 6.4f, 54.43f, 2.6f, 20.94f, 4.36f }.weighed(470.2865f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 13, 0, nullptr, 0, 0x3ffeull, false },
        { "holder", holder, 5, 0, nullptr, 0, 0x7c000ull, false },
    };
}
namespace out {
    enum { FOOTING, WRECK0 };
    inline const Part footing[] = {
        { { Solid::BOX, -0.3f, 0.f, 0.f, 9.8f, 6.5f, 1.9333333333333333f }, Of::BRASS },
    };
    inline const Part wreck0[] = {
        { { Solid::BOX, -0.3f, 0.f, 1.9333333333333333f, 9.8f, 6.5f, 1.9333333333333333f }, Of::BRASS },
        { { Solid::BOX, -0.3f, 0.f, 3.8666666666666667f, 9.8f, 6.5f, 1.9333333333333333f }, Of::BRASS },
    };
    inline const Form LIST[] = {
        { "footing", footing, 1 },
        { "wreck0", wreck0, 2, 0, nullptr, 0, 0x1ull, false },
    };
}
namespace overdriven_guitar {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -13.9f, -1.02f, 73.5f, 32.f, 2.8f, 5.f }.weighed(315.84f), Of::MAPLE },
        { Solid{ Solid::BOX, -29.4f, 0.78f, 73.5f, 0.5f, 0.8f, 5.f }.weighed(3.8f), Of::BONE },
        { Solid{ Solid::BOX, 35.6f, 0.89826f, 71.85f, 2.f, 1.16349f, 8.3f }.weighed(164.16835f), Of::BRASS },
        { Solid{ Solid::BOX, 40.6f, 0.66984f, 71.85f, 2.f, 0.82032f, 8.3f }.weighed(115.74712f), Of::BRASS },
        { Solid{ Solid::BOX, 5.6f, 1.28f, 77.75f, 70.2f, 0.6f, 1.421f }.weighed(6.1776f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 5.6f, 1.28f, 77.01f, 70.2f, 0.6f, 0.9326f }.weighed(4.46285f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 5.6f, 1.28f, 76.27f, 70.2f, 0.6f, 0.4442f }.weighed(3.02655f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 5.6f, 1.28f, 75.2858f, 70.2f, 0.6f, 0.4442f }.weighed(1.86843f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 5.6f, 1.28f, 74.0574f, 70.2f, 0.6f, 0.9326f }.weighed(0.98831f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 5.6f, 1.28f, 72.829f, 70.2f, 0.6f, 1.421f }.weighed(0.3861f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -38.17f, 0.01f, 69.87f, 18.46f, 2.46f, 9.43f }.weighed(347.88121f), Of::MAPLE },
        { Solid{ Solid::BOX, -5.31278f, 0.68f, 73.5f, 41.02811f, 0.2f, 5.f }.weighed(26.1f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 25.2f, 2.77f, 78.95f, 1.8f, 2.7f, 0.1f }.weighed(0.67068f), Of::CELLULOID },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 15.27231f, -0.78533f, 0.f, 14.f, 1.45f }.weighed(1064.8587f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 15.27231f, -0.78533f, 0.f, 1.f, 24.f }.weighed(111.74017f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 19.43615f, -1.37766f, 23.f, 10.32769f, 3.18467f, 2.f }.weighed(39.16275f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 23.6f, -1.97f, 24.f, 1.f, 34.f }.weighed(158.29857f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 23.6f, -1.97f, 58.f, 2.6f, 6.94f, 4.36f }.weighed(157.6833f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 13, 0, nullptr, 0, 0x3ffeull, false },
        { "holder", holder, 5, 0, nullptr, 0, 0x7c000ull, false },
    };
}
namespace paired_disc {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 0.f, 9.15f, 111.6f, 1.4f, 33.4f, 1.4f }.weighed(29.86644f), Of::MAPLE },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 0.f, -6.85f, 0.f, 14.22768f, 1.45f }.weighed(1090.05616f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.f, -6.85f, 0.f, 1.f, 104.5f }.weighed(486.53531f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.f, -6.85f, 104.5f, 1.6f, 2.f }.weighed(3.21699f), Of::RED_FELT },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 1, 0, nullptr, 0, 0x2ull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x1cull, false },
    };
}
namespace pan_pipes {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 0.f, 1.3625f, 143.f, 31.2f, 0.3f, 0.8f }.weighed(4.56768f), Of::WALNUT },
        { Solid{ Solid::BOX, 0.f, -0.7375f, 136.7f, 31.2f, 0.3f, 0.8f }.weighed(4.56768f), Of::WALNUT },
        { Solid{ Solid::BOX, 0.f, 1.3625f, 136.7f, 31.2f, 0.3f, 0.8f }.weighed(4.56768f), Of::WALNUT },
        { Solid{ Solid::BOX, -14.56f, 0.3125f, 121.f, 2.08f, 2.08f, 25.f }.weighed(19.28694f), Of::CANE },
        { Solid{ Solid::BOX, -12.48f, 0.3125f, 122.403f, 2.08f, 2.08f, 23.597f }.weighed(18.23792f), Of::CANE },
        { Solid{ Solid::BOX, -10.4f, 0.3125f, 123.728f, 2.08f, 2.08f, 22.272f }.weighed(17.24722f), Of::CANE },
        { Solid{ Solid::BOX, -8.32f, 0.3125f, 124.978f, 2.08f, 2.08f, 21.022f }.weighed(16.3126f), Of::CANE },
        { Solid{ Solid::BOX, -6.24f, 0.3125f, 126.157f, 2.08f, 2.08f, 19.843f }.weighed(15.43106f), Of::CANE },
        { Solid{ Solid::BOX, -4.16f, 0.3125f, 127.271f, 2.08f, 2.08f, 18.729f }.weighed(14.59812f), Of::CANE },
        { Solid{ Solid::BOX, -2.08f, 0.3125f, 128.322f, 2.08f, 2.08f, 17.678f }.weighed(13.81229f), Of::CANE },
        { Solid{ Solid::BOX, 0.f, 0.3125f, 129.315f, 2.08f, 2.08f, 16.685f }.weighed(13.06983f), Of::CANE },
        { Solid{ Solid::BOX, 2.08f, 0.3125f, 130.251f, 2.08f, 2.08f, 15.749f }.weighed(12.36998f), Of::CANE },
        { Solid{ Solid::BOX, 4.16f, 0.3125f, 131.135f, 2.08f, 2.08f, 14.865f }.weighed(11.70901f), Of::CANE },
        { Solid{ Solid::BOX, 6.24f, 0.3125f, 131.969f, 2.08f, 2.08f, 14.031f }.weighed(11.08543f), Of::CANE },
        { Solid{ Solid::BOX, 8.32f, 0.3125f, 132.757f, 2.08f, 2.08f, 13.243f }.weighed(10.49625f), Of::CANE },
        { Solid{ Solid::BOX, 10.4f, 0.3125f, 133.5f, 2.08f, 2.08f, 12.5f }.weighed(9.94071f), Of::CANE },
        { Solid{ Solid::BOX, 12.48f, 0.3125f, 134.202f, 2.08f, 2.08f, 11.798f }.weighed(9.41582f), Of::CANE },
        { Solid{ Solid::BOX, 14.56f, 0.3125f, 134.864f, 2.08f, 2.08f, 11.136f }.weighed(8.92084f), Of::CANE },
        { Solid{ Solid::BOX, 0.f, -0.1625f, 146.3f, 31.2f, 2.7f, 2.6f }.weighed(55.88861f), Of::NICKEL_SILVER },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 0.f, -1.9375f, 0.f, 16.61376f, 1.45f }.weighed(1378.58178f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.f, -1.9375f, 0.f, 1.f, 134.7f }.weighed(627.14169f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, -1.9375f, 134.7f, 17.16f, 2.4f, 2.f }.weighed(63.09389f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 19, 0, nullptr, 0, 0xffffeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x700000ull, false },
    };
}
namespace pane {
    enum { PANE, WRECK0 };
    inline const Part pane[] = {
        { { Solid::SHARD, -17.134f, 0.f, 3.f, 9.731f, 1.06f, 9.046f, -22.f, 3.f, -12.269f, 3.f, -13.253f, 12.046f }, Of::GLASS },
        { { Solid::SHARD, -17.626f, 0.f, 3.f, 8.747f, 1.06f, 9.046f, -22.f, 3.f, -13.253f, 12.046f, -22.f, 11.762f }, Of::GLASS },
        { { Solid::SHARD, -5.762f, 0.f, 3.f, 13.013f, 1.06f, 10.543f, -12.269f, 3.f, 0.023f, 3.f, 0.744f, 13.543f }, Of::GLASS },
        { { Solid::SHARD, -6.254f, 0.f, 3.f, 13.997f, 1.06f, 10.543f, -12.269f, 3.f, 0.744f, 13.543f, -13.253f, 12.046f }, Of::GLASS },
        { { Solid::SHARD, 6.317f, 0.f, 3.f, 12.587f, 1.06f, 14.418f, 0.023f, 3.f, 7.941f, 3.f, 12.61f, 17.418f }, Of::GLASS },
        { { Solid::SHARD, 6.317f, 0.f, 3.f, 12.587f, 1.06f, 14.418f, 0.023f, 3.f, 12.61f, 17.418f, 0.744f, 13.543f }, Of::GLASS },
        { { Solid::SHARD, 14.971f, 0.f, 3.f, 14.059f, 1.06f, 14.418f, 7.941f, 3.f, 22.f, 3.f, 12.61f, 17.418f }, Of::GLASS },
        { { Solid::SHARD, 17.305f, 0.f, 3.f, 9.39f, 1.06f, 15.427f, 22.f, 3.f, 22.f, 18.427f, 12.61f, 17.418f }, Of::GLASS },
        { { Solid::SHARD, -17.501f, 0.f, 11.762f, 8.998f, 1.06f, 13.963f, -22.f, 11.762f, -13.253f, 12.046f, -13.002f, 25.725f }, Of::GLASS },
        { { Solid::SHARD, -17.501f, 0.f, 11.762f, 8.998f, 1.06f, 17.216f, -22.f, 11.762f, -13.002f, 25.725f, -22.f, 28.978f }, Of::GLASS },
        { { Solid::SHARD, -5.508f, 0.f, 12.046f, 15.489f, 1.06f, 18.131f, -13.253f, 12.046f, 0.744f, 13.543f, 2.236f, 30.177f }, Of::GLASS },
        { { Solid::SHARD, -5.508f, 0.f, 12.046f, 15.489f, 1.06f, 18.131f, -13.253f, 12.046f, 2.236f, 30.177f, -13.002f, 25.725f }, Of::GLASS },
        { { Solid::SHARD, 6.677f, 0.f, 13.543f, 11.866f, 1.06f, 14.223f, 0.744f, 13.543f, 12.61f, 17.418f, 12.175f, 27.766f }, Of::GLASS },
        { { Solid::SHARD, 6.46f, 0.f, 13.543f, 11.431f, 1.06f, 16.634f, 0.744f, 13.543f, 12.175f, 27.766f, 2.236f, 30.177f }, Of::GLASS },
        { { Solid::SHARD, 17.305f, 0.f, 17.418f, 9.39f, 1.06f, 13.252f, 12.61f, 17.418f, 22.f, 18.427f, 22.f, 30.67f }, Of::GLASS },
        { { Solid::SHARD, 17.088f, 0.f, 17.418f, 9.825f, 1.06f, 13.252f, 12.61f, 17.418f, 22.f, 30.67f, 12.175f, 27.766f }, Of::GLASS },
        { { Solid::SHARD, -16.106f, 0.f, 25.725f, 11.787f, 1.06f, 13.275f, -22.f, 28.978f, -13.002f, 25.725f, -10.213f, 39.f }, Of::GLASS },
        { { Solid::SHARD, -16.106f, 0.f, 28.978f, 11.787f, 1.06f, 10.022f, -22.f, 28.978f, -10.213f, 39.f, -22.f, 39.f }, Of::GLASS },
        { { Solid::SHARD, -5.383f, 0.f, 25.725f, 15.238f, 1.06f, 13.275f, -13.002f, 25.725f, 2.236f, 30.177f, -10.213f, 39.f }, Of::GLASS },
        { { Solid::SHARD, -3.988f, 0.f, 30.177f, 12.449f, 1.06f, 8.823f, 2.236f, 30.177f, -0.121f, 39.f, -10.213f, 39.f }, Of::GLASS },
        { { Solid::SHARD, 6.027f, 0.f, 27.766f, 12.296f, 1.06f, 11.234f, 2.236f, 30.177f, 12.175f, 27.766f, -0.121f, 39.f }, Of::GLASS },
        { { Solid::SHARD, 6.027f, 0.f, 27.766f, 12.296f, 1.06f, 11.234f, 12.175f, 27.766f, 7.913f, 39.f, -0.121f, 39.f }, Of::GLASS },
        { { Solid::SHARD, 14.957f, 0.f, 27.766f, 14.087f, 1.06f, 11.234f, 12.175f, 27.766f, 22.f, 30.67f, 7.913f, 39.f }, Of::GLASS },
        { { Solid::SHARD, 14.957f, 0.f, 30.67f, 14.087f, 1.06f, 8.33f, 22.f, 30.67f, 22.f, 39.f, 7.913f, 39.f }, Of::GLASS },
    };
    inline const Part wreck0[] = {
        { { Solid::BOX, -16.f, -1.25f, 3.f, 5.f, 0.48f, 4.6f }, Of::BRASS },
        { { Solid::BOX, -16.f, 1.25f, 3.f, 5.f, 0.48f, 4.6f }, Of::BRASS },
        { { Solid::BOX, 16.f, -1.25f, 3.f, 5.f, 0.48f, 4.6f }, Of::BRASS },
        { { Solid::BOX, 16.f, 1.25f, 3.f, 5.f, 0.48f, 4.6f }, Of::BRASS },
    };
    inline const Bolt pane_holds[] = { { { -16.f, 0.f, 4.f }, 200000000.f, 600000000.f }, { { 16.f, 0.f, 4.f }, 200000000.f, 600000000.f } };
    inline const Form LIST[] = {
        { "pane", pane, 24, 0, pane_holds, 2, 0x0ull, false },
        { "wreck0", wreck0, 4, 0, nullptr, 0, 0x3cull, false },
    };
}
namespace paper {
    enum { WRECK0 };
    inline const Part wreck0[] = {
        { { Solid::BOX, -1.f, 15.f, 93.4f, 8.f, 1.8f, 2.4f }, Of::SPRING_STEEL },
        { { Solid::BOX, 0.f, 0.f, 74.f, 2.4f, 32.f, 28.f }, Of::SPRING_STEEL },
        { { Solid::CYLINDER, 1.6f, -14.6f, 2.f, 1.f, 104.f }, Of::SPRING_STEEL },
        { { Solid::CYLINDER, 1.6f, 14.6f, 2.f, 1.f, 104.f }, Of::SPRING_STEEL },
        { { Solid::CYLINDER, 0.f, 0.f, 102.f, 1.3f, 4.6f }, Of::SPRING_STEEL },
    };
    inline const Form LIST[] = {
        { "wreck0", wreck0, 5, 0, nullptr, 0, 0x3eull, false },
    };
}
namespace pedal_harp {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 5.52f, -4.5f, 6.9f, 18.8f, 3.2f, 2.2f }.weighed(328.08960000000116f), Of::BRASS },
        { Solid{ Solid::BOX, 5.52f, -10.8f, 6.9f, 18.8f, 3.2f, 2.2f }.weighed(328.08960000000116f), Of::BRASS },
        { Solid{ Solid::BOX, 5.52f, -17.1f, 6.9f, 18.8f, 3.2f, 2.2f }.weighed(328.08960000000116f), Of::BRASS },
        { Solid{ Solid::BOX, 5.52f, 23.4f, 6.9f, 18.8f, 3.2f, 2.2f }.weighed(328.08960000000116f), Of::BRASS },
        { Solid{ Solid::BOX, 5.52f, 4.5f, 6.9f, 18.8f, 3.2f, 2.2f }.weighed(328.08960000000116f), Of::BRASS },
        { Solid{ Solid::BOX, 5.52f, 10.8f, 6.9f, 18.8f, 3.2f, 2.2f }.weighed(328.08960000000116f), Of::BRASS },
        { Solid{ Solid::BOX, 5.52f, 17.1f, 6.9f, 18.8f, 3.2f, 2.2f }.weighed(328.08960000000116f), Of::BRASS },
        { Solid{ Solid::BOX, -47.2f, -6.5f, 16.f, 17.67f, 17.67f, 152.1f }.weighed(6160.553379318379f), Of::MAPLE },
        { Solid{ Solid::BOX, 7.5f, 0.f, 15.4f, 92.4f, 56.2f, 121.488f }.weighed(3707.858519999998f), Of::SPRUCE },
        { Solid{ Solid::BOX, 10.852f, 0.f, 15.4f, 96.704f, 56.2f, 121.2f }.weighed(4157.688150000002f), Of::MAPLE },
        { Solid{ Solid::BOX, 2.95f, -6.5f, 138.4f, 113.3f, 13.f, 42.7f }.weighed(8515.794623673806f), Of::MAPLE },
        { Solid{ Solid::BOX, 2.5f, -1.8f, 75.12957f, 100.f, 2.6f, 67.58277f }.weighed(193.86768265302817f), Of::BRASS },
        { Solid{ Solid::BOX, -32.77565f, -5.64784f, 19.48f, 7.7287f, 13.10432f, 155.84326f }.weighed(541.8001214163887f), Of::BRASS },
        { Solid{ Solid::BOX, -25.13739f, -5.6383f, 29.66435f, 7.7287f, 13.12341f, 138.29539f }.weighed(480.04363346898026f), Of::BRASS },
        { Solid{ Solid::BOX, -17.49913f, -5.62875f, 39.8487f, 7.7287f, 13.1425f, 122.33137f }.weighed(438.76717690179794f), Of::BRASS },
        { Solid{ Solid::BOX, -9.86087f, -5.64459f, 50.03304f, 7.7287f, 13.11082f, 108.85619f }.weighed(407.0870555847141f), Of::BRASS },
        { Solid{ Solid::BOX, -2.22261f, -5.63905f, 60.21739f, 7.7287f, 13.12191f, 99.11859f }.weighed(402.79383998189587f), Of::BRASS },
        { Solid{ Solid::BOX, 5.41565f, -5.6335f, 70.40174f, 7.7287f, 13.133f, 91.41201f }.weighed(399.6128570185174f), Of::BRASS },
        { Solid{ Solid::BOX, 13.05391f, -5.62795f, 80.58609f, 7.7287f, 13.14409f, 83.67123f }.weighed(397.2174575327663f), Of::BRASS },
        { Solid{ Solid::BOX, 20.69217f, -5.62241f, 90.77043f, 7.7287f, 13.15518f, 74.51779f }.weighed(395.4202003286191f), Of::BRASS },
        { Solid{ Solid::BOX, 28.33043f, -5.61775f, 100.95478f, 7.7287f, 13.1645f, 64.24166f }.weighed(394.11849432961753f), Of::BRASS },
        { Solid{ Solid::BOX, 35.9687f, -5.61539f, 111.13913f, 7.7287f, 13.16923f, 52.01003f }.weighed(393.42586361134454f), Of::BRASS },
        { Solid{ Solid::BOX, 43.60696f, -5.61302f, 121.32348f, 7.7287f, 13.17395f, 37.09861f }.weighed(393.10712495537155f), Of::BRASS },
        { Solid{ Solid::BOX, 50.29043f, -5.61125f, 131.50783f, 5.81913f, 13.1775f, 20.12008f }.weighed(294.6898051752869f), Of::BRASS },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 24, 0, nullptr, 0, 0x1fffffeull, false },
    };
}
namespace pegwheel {
    enum { WRECK0 };
    inline const Part wreck0[] = {
        { { Solid::BOX, 4.4f, 0.f, 7.5f, 26.4f, 1.f, 5.5f }, Of::BEECH },
        { { Solid::CYLINDER, 8.2f, 0.f, 0.f, 7.4f, 14.f }, Of::BEECH },
    };
    inline const Form LIST[] = {
        { "wreck0", wreck0, 2, 0, nullptr, 0, 0x5ull, false },
    };
}
namespace pendulum {
    enum { WRECK0 };
    inline const Part wreck0[] = {
        { { Solid::BOX, 0.f, 1.f, 6.f, 22.f, 3.4f, 7.f }, Of::WALNUT },
        { { Solid::BOX, -14.f, 0.f, 1.6f, 10.f, 10.f, 14.f }, Of::WALNUT },
        { { Solid::BOX, 14.f, 0.f, 1.6f, 10.f, 10.f, 14.f }, Of::WALNUT },
        { { Solid::BOX, 0.f, -2.f, 29.8f, 2.2f, 6.f, 2.4f }, Of::WALNUT },
        { { Solid::BOX, 0.f, 0.f, 30.f, 7.6f, 2.8f, 11.6f }, Of::WALNUT },
        { { Solid::BOX, 0.f, -4.6f, 1.6f, 5.f, 2.f, 41.f }, Of::WALNUT },
    };
    inline const Form LIST[] = {
        { "wreck0", wreck0, 6, 0, nullptr, 0, 0x7eull, false },
    };
}
namespace piano {
    enum { LID, LEAF, LEG0, LEG1, LEG2, KEY, BLACK, HAMMER, RIM, TAIL, LYRE };
    inline const Part lid[] = {
        { { Solid::BOX, -70.f, 25.767f, 0.f, 32.f, 51.533f, 2.f }, Of::MAPLE_PLY },
        { { Solid::BOX, -70.f, 77.3f, 0.f, 32.f, 51.533f, 2.f }, Of::MAPLE_PLY },
        { { Solid::BOX, -70.f, 128.833f, 0.f, 32.f, 51.533f, 2.f }, Of::MAPLE_PLY },
        { { Solid::BOX, -38.f, 22.4f, 0.f, 32.f, 44.8f, 2.f }, Of::MAPLE_PLY },
        { { Solid::BOX, -38.f, 67.2f, 0.f, 32.f, 44.8f, 2.f }, Of::MAPLE_PLY },
        { { Solid::BOX, -38.f, 112.f, 0.f, 32.f, 44.8f, 2.f }, Of::MAPLE_PLY },
        { { Solid::BOX, 0.f, 18.333f, 0.f, 44.f, 36.667f, 2.f }, Of::MAPLE_PLY },
        { { Solid::BOX, 0.f, 55.f, 0.f, 44.f, 36.667f, 2.f }, Of::MAPLE_PLY },
        { { Solid::BOX, 0.f, 91.667f, 0.f, 44.f, 36.667f, 2.f }, Of::MAPLE_PLY },
        { { Solid::BOX, 41.f, 16.367f, 0.f, 38.f, 32.733f, 2.f }, Of::MAPLE_PLY },
        { { Solid::BOX, 41.f, 49.1f, 0.f, 38.f, 32.733f, 2.f }, Of::MAPLE_PLY },
        { { Solid::BOX, 41.f, 81.833f, 0.f, 38.f, 32.733f, 2.f }, Of::MAPLE_PLY },
        { { Solid::BOX, 80.f, 15.133f, 0.f, 40.f, 30.167f, 2.f }, Of::MAPLE_PLY },
        { { Solid::BOX, 80.f, 45.3f, 0.f, 40.f, 30.167f, 2.f }, Of::MAPLE_PLY },
        { { Solid::BOX, 80.f, 75.467f, 0.f, 40.f, 30.167f, 2.f }, Of::MAPLE_PLY },
        { { Solid::BOX, 118.5f, 13.167f, 0.f, 37.f, 26.333f, 2.f }, Of::MAPLE_PLY },
        { { Solid::BOX, 118.5f, 39.5f, 0.f, 37.f, 26.333f, 2.f }, Of::MAPLE_PLY },
        { { Solid::BOX, 118.5f, 65.833f, 0.f, 37.f, 26.333f, 2.f }, Of::MAPLE_PLY },
    };
    inline const Part leaf[] = {
        { { Solid::BOX, -101.f, 15.8f, 0.f, 30.f, 31.2f, 2.f }, Of::MAPLE_PLY },
        { { Solid::BOX, -101.f, 47.f, 0.f, 30.f, 31.2f, 2.f }, Of::MAPLE_PLY },
        { { Solid::BOX, -101.f, 78.2f, 0.f, 30.f, 31.2f, 2.f }, Of::MAPLE_PLY },
        { { Solid::BOX, -101.f, 109.4f, 0.f, 30.f, 31.2f, 2.f }, Of::MAPLE_PLY },
        { { Solid::BOX, -101.f, 140.6f, 0.f, 30.f, 31.2f, 2.f }, Of::MAPLE_PLY },
    };
    inline const Part leg0[] = {
        { { Solid::SPHERE, -114.f, -67.4f, 0.f, 4.9f }, Of::BRASS },
        { { Solid::BOX, -114.f, -67.4f, 8.f, 13.6f, 13.6f, 51.f }, Of::MAPLE },
        { { Solid::BOX, -114.f, -67.4f, 59.f, 5.f, 5.f, 3.f }, Of::IRON },
    };
    inline const Part leg1[] = {
        { { Solid::SPHERE, -114.f, 67.4f, 0.f, 4.9f }, Of::BRASS },
        { { Solid::BOX, -114.f, 67.4f, 8.f, 13.6f, 13.6f, 51.f }, Of::MAPLE },
        { { Solid::BOX, -114.f, 67.4f, 59.f, 5.f, 5.f, 3.f }, Of::IRON },
    };
    inline const Part leg2[] = {
        { { Solid::SPHERE, 99.f, -26.f, 0.f, 4.9f }, Of::BRASS },
        { { Solid::BOX, 99.f, -26.f, 8.f, 13.6f, 13.6f, 51.f }, Of::MAPLE },
        { { Solid::BOX, 99.f, -26.f, 59.f, 5.f, 5.f, 3.f }, Of::IRON },
    };
    inline const Part key[] = {
        { { Solid::BOX, -114.f, 0.f, 72.f, 45.f, 2.2f, 2.f }, Of::SPRUCE },
    };
    inline const Part black[] = {
        { { Solid::BOX, -110.f, 0.f, 72.6f, 38.f, 1.1f, 2.4f }, Of::SPRUCE },
    };
    inline const Part hammer[] = {
        { { Solid::BOX, -87.f, 0.f, 84.f, 12.7f, 0.6f, 0.6f }, Of::MAPLE },
        { { Solid::BOX, -80.6f, 0.f, 84.f, 1.2f, 0.9f, 3.6f }, Of::HAMMER_FELT },
    };
    inline const Part rim[] = {
        { { Solid::BOX, -84.867f, -73.f, 61.8f, 63.867f, 10.6f, 38.8f }, Of::MAPLE_PLY },
        { { Solid::BOX, -21.f, -73.f, 61.8f, 63.867f, 10.6f, 38.8f }, Of::MAPLE_PLY },
        { { Solid::BOX, 42.867f, -73.f, 61.8f, 63.867f, 10.6f, 38.8f }, Of::MAPLE_PLY },
    };
    inline const Part tail[] = {
        { { Solid::BOX, 68.f, -32.f, 65.f, 90.f, 73.f, 19.f }, Of::MAPLE_PLY },
        { { Solid::BOX, 117.f, -32.f, 65.f, 8.f, 48.f, 19.f }, Of::MAPLE_PLY },
        { { Solid::BOX, 72.f, -32.f, 85.f, 98.f, 74.f, 2.f }, Of::CAST_IRON },
    };
    inline const Part lyre[] = {
        { { Solid::BOX, -98.f, 0.f, 4.f, 9.f, 31.f, 48.f }, Of::MAPLE_PLY },
        { { Solid::BOX, -79.f, 0.f, 12.f, 28.f, 3.f, 40.f }, Of::MAPLE_PLY },
    };
    inline const Bolt lid_holds[] = { { { -65.f, 0.f, 0.f }, 150000000.f, 0.f }, { { -26.f, 0.f, 0.f }, 150000000.f, 0.f }, { { 12.f, 0.f, 0.f }, 150000000.f, 0.f }, { { 50.f, 0.f, 0.f }, 150000000.f, 0.f }, { { 89.f, 0.f, 0.f }, 150000000.f, 0.f }, { { -34.f, 101.f, 0.f }, 590000000.f, 0.f } };
    inline const Bolt leaf_holds[] = { { { -86.f, 20.f, 1.f }, 150000000.f, 0.f }, { { -86.f, 78.f, 1.f }, 150000000.f, 0.f }, { { -86.f, 136.f, 1.f }, 150000000.f, 0.f } };
    inline const Bolt leg0_holds[] = { { { -114.f, -67.4f, 62.f }, 500000000.f, 6000000000.f } };
    inline const Bolt leg1_holds[] = { { { -114.f, 67.4f, 62.f }, 500000000.f, 6000000000.f } };
    inline const Bolt leg2_holds[] = { { { 99.f, -26.f, 62.f }, 500000000.f, 6000000000.f } };
    inline const Bolt rim_holds[] = { { { -90.f, -68.f, 70.f }, 900000000.f, 8000000000.f }, { { 46.f, -68.f, 70.f }, 900000000.f, 8000000000.f } };
    inline const Form LIST[] = {
        { "lid", lid, 18, 0, lid_holds, 6, 0x0ull, false },
        { "leaf", leaf, 5, 0, leaf_holds, 3, 0x0ull, false },
        { "leg0", leg0, 3, 2, leg0_holds, 1, 0xc000000000000ull, true },
        { "leg1", leg1, 3, 2, leg1_holds, 1, 0x30000000000000ull, true },
        { "leg2", leg2, 3, 2, leg2_holds, 1, 0xc0000000000000ull, true },
        { "key", key, 1, 0, nullptr, 0, 0x0ull, false },
        { "black", black, 1, 0, nullptr, 0, 0x0ull, false },
        { "hammer", hammer, 2, 0, nullptr, 0, 0x0ull, false },
        { "rim", rim, 3, 0, rim_holds, 2, 0x40000ull, false },
        { "tail", tail, 3, 0, nullptr, 0, 0xffffbf800ull, false },
        { "lyre", lyre, 2, 2, nullptr, 0, 0x700000000000000ull, false },
    };
}
namespace piccolo {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -10.25f, -0.7775f, 144.92f, 11.4f, 2.16f, 2.16f }.weighed(37.70484f), Of::GRENADILLA },
        { Solid{ Solid::BOX, -15.7f, -0.7775f, 144.81332f, 0.5f, 2.37336f, 2.37336f }.weighed(3.47253f), Of::SILVER },
        { Solid{ Solid::BOX, -10.05f, 0.2275f, 145.25f, 0.8f, 0.075f, 1.5f }.weighed(0.96479f), Of::SILVER },
        { Solid{ Solid::BOX, 3.f, 0.4812f, 144.f, 13.5f, 2.04437f, 2.9f }.weighed(46.18616f), Of::SILVER },
        { Solid{ Solid::BOX, 12.05f, 0.38803f, 145.79124f, 2.8f, 3.15228f, 2.1057f }.weighed(12.62168f), Of::SILVER },
        { Solid{ Solid::BOX, 0.95f, -0.65295f, 143.24829f, 11.4f, 2.45925f, 2.67821f }.weighed(28.15815f), Of::SILVER },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, -7.35f, -0.7775f, 0.f, 17.39173f, 1.45f }.weighed(1482.30537f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, -7.35f, -0.7775f, 0.f, 1.f, 143.07f }.weighed(666.11107f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -7.35f, -0.7775f, 143.07f, 2.6f, 4.3f, 4.36f }.weighed(98.73526f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 6, 0, nullptr, 0, 0x7eull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x380ull, false },
    };
}
namespace picks {
    enum { WRECK0 };
    inline const Part wreck0[] = {
        { { Solid::BOX, 1.f, -2.6f, 6.f, 9.f, 4.6f, 42.f }, Of::BRASS },
        { { Solid::CYLINDER, 0.f, 0.f, 6.f, 1.8f, 42.f }, Of::BRASS },
        { { Solid::BOX, 2.f, 0.f, 44.f, 6.f, 6.f, 7.f }, Of::BRASS },
    };
    inline const Form LIST[] = {
        { "wreck0", wreck0, 3, 0, nullptr, 0, 0xeull, false },
    };
}
namespace pipe_organ {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 0.f, -13.3f, 58.95f, 38.2f, 7.5f, 18.4f }.weighed(666.42009f), Of::MAPLE },
        { Solid{ Solid::BOX, -20.95f, 3.f, 56.9f, 2.9f, 25.5f, 96.f }.weighed(2308.40842f), Of::MAPLE },
        { Solid{ Solid::BOX, 20.95f, 3.f, 56.9f, 2.9f, 25.5f, 60.2f }.weighed(1598.18296f), Of::MAPLE },
        { Solid{ Solid::BOX, 0.f, -8.55f, 56.9f, 40.f, 2.2f, 22.5f }.weighed(1395.9f), Of::MAPLE },
        { Solid{ Solid::BOX, 0.f, 3.625f, 58.95f, 44.f, 26.05f, 20.45f }.weighed(6031.37835f), Of::MAPLE },
        { Solid{ Solid::BOX, 0.f, -2.15f, 82.85f, 44.f, 14.f, 2.3f }.weighed(298.80921f), Of::MAPLE },
        { Solid{ Solid::BOX, 0.f, -2.15f, 97.75f, 44.f, 14.f, 2.3f }.weighed(298.80921f), Of::MAPLE },
        { Solid{ Solid::BOX, -15.51067f, 4.91867f, 68.35f, 9.20467f, 22.2925f, 84.55f }.weighed(1436.29857f), Of::MAPLE },
        { Solid{ Solid::BOX, -9.66066f, 4.9895f, 68.35f, 8.22133f, 22.15084f, 71.45f }.weighed(1120.99073f), Of::MAPLE },
        { Solid{ Solid::BOX, -3.92812f, 5.06034f, 68.35f, 7.00309f, 22.00917f, 61.052f }.weighed(844.63207f), Of::MAPLE },
        { Solid{ Solid::BOX, 2.27188f, 5.13117f, 68.35f, 6.71975f, 21.8675f, 52.8f }.weighed(654.73486f), Of::MAPLE },
        { Solid{ Solid::BOX, 7.52004f, 5.202f, 68.35f, 8.34008f, 21.72584f, 46.25f }.weighed(535.47814f), Of::MAPLE },
        { Solid{ Solid::BOX, 13.54921f, 5.27284f, 68.35f, 8.39842f, 21.58417f, 41.051f }.weighed(406.48116f), Of::MAPLE },
        { Solid{ Solid::BOX, 16.8065f, 6.23246f, 68.35f, 4.913f, 19.66492f, 36.925f }.weighed(99.75534f), Of::MAPLE },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 0.f, 3.7f, 0.f, 23.f, 1.45f }.weighed(2370.45434f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.f, 3.7f, 0.f, 1.f, 54.9f }.weighed(255.60563f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, 3.7f, 54.9f, 44.f, 26.7f, 2.f }.weighed(1799.7936f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 14, 0, nullptr, 0, 0x7ffeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x38000ull, false },
    };
}
namespace pipes {
    enum { WRECK0 };
    inline const Part wreck0[] = {
        { { Solid::CYLINDER, 10.3f, 0.f, 1.7f, 1.7f, 1.8f }, Of::BRASS },
        { { Solid::BOX, -11.4f, 0.f, 0.f, 1.6f, 2.2f, 45.f }, Of::BRASS },
        { { Solid::BOX, 8.648000000000001f, 0.f, 1.8f, 1.f, 6.862f, 146.f, 0.f }, Of::BRASS },
        { { Solid::BOX, 6.115059443701265f, 6.115059443701264f, 1.8f, 1.f, 6.862f, 146.f, 45.f }, Of::BRASS },
        { { Solid::BOX, 5.295372759513156e-16f, 8.648000000000001f, 1.8f, 1.f, 6.862f, 146.f, 90.f }, Of::BRASS },
        { { Solid::BOX, -6.115059443701264f, 6.115059443701265f, 1.8f, 1.f, 6.862f, 146.f, 135.f }, Of::BRASS },
        { { Solid::BOX, -8.648000000000001f, 1.0590745519026312e-15f, 1.8f, 1.f, 6.862f, 146.f, 180.f }, Of::BRASS },
        { { Solid::BOX, -6.1150594437012655f, -6.115059443701264f, 1.8f, 1.f, 6.862f, 146.f, 225.f }, Of::BRASS },
        { { Solid::BOX, -1.5886118278539468e-15f, -8.648000000000001f, 1.8f, 1.f, 6.862f, 146.f, 270.f }, Of::BRASS },
        { { Solid::BOX, 6.115059443701263f, -6.1150594437012655f, 1.8f, 1.f, 6.862f, 146.f, 315.f }, Of::BRASS },
    };
    inline const Form LIST[] = {
        { "wreck0", wreck0, 10, 0, nullptr, 0, 0xeull, false },
    };
}
namespace plate {
    enum { WRECK0 };
    inline const Part wreck0[] = {
        { { Solid::BOX, 0.f, 80.f, 0.f, 38.f, 6.f, 4.f }, Of::BEECH },
        { { Solid::BOX, 0.f, -76.f, 14.3f, 1.4f, 4.f, 1.4f }, Of::BEECH },
        { { Solid::BOX, 0.f, 76.f, 14.3f, 1.4f, 4.f, 1.4f }, Of::BEECH },
        { { Solid::BOX, 3.4f, 0.f, 16.4f, 1.5f, 154.f, 1.2f }, Of::BEECH },
        { { Solid::BOX, -3.3f, 0.f, 28.f, 2.5f, 160.f, 2.f }, Of::BEECH },
        { { Solid::BOX, 2.9f, 0.f, 36.7f, 3.8f, 154.f, 5.f }, Of::BEECH },
        { { Solid::BOX, 2.9f, 0.f, 55.6f, 3.8f, 154.f, 5.f }, Of::BEECH },
        { { Solid::BOX, 2.9f, 0.f, 75.4f, 3.8f, 154.f, 5.f }, Of::BEECH },
        { { Solid::BOX, -3.3f, 0.f, 88.f, 2.5f, 160.f, 2.f }, Of::BEECH },
        { { Solid::BOX, -1.8f, 0.f, 25.5f, 3.5f, 138.f, 67.f }, Of::BEECH },
        { { Solid::BOX, 0.f, -76.f, 102.3f, 1.4f, 4.f, 1.4f }, Of::BEECH },
        { { Solid::BOX, 0.f, 76.f, 102.3f, 1.4f, 4.f, 1.4f }, Of::BEECH },
        { { Solid::BOX, 0.f, 0.f, 14.f, 0.1f, 150.f, 90.f }, Of::BEECH },
        { { Solid::BOX, 0.f, -80.f, 0.f, 6.f, 6.f, 114.f }, Of::BEECH },
        { { Solid::BOX, 0.f, 80.f, 0.f, 6.f, 6.f, 114.f }, Of::BEECH },
        { { Solid::BOX, 0.f, 0.f, 108.f, 6.f, 154.f, 6.f }, Of::BEECH },
    };
    inline const Form LIST[] = {
        { "wreck0", wreck0, 16, 0, nullptr, 0, 0x17fffull, false },
    };
}
namespace plucked_cello {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -27.36241f, 5.7f, 80.9355f, 28.f, 6.4f, 5.f, 0.f, -12.f }.weighed(631.68f), Of::MAPLE },
        { Solid{ Solid::BOX, -12.20112f, 9.6f, 74.39242f, 59.f, 1.4f, 5.2f, 0.f, -12.f }.weighed(358.6492f), Of::ROSEWOOD },
        { Solid{ Solid::BOX, -41.05648f, 10.5f, 86.80286f, 0.5f, 0.7f, 4.8f, 0.f, -12.f }.weighed(3.192f), Of::BONE },
        { Solid{ Solid::BOX, 26.43571f, 10.0148f, 70.24691f, 2.f, 8.5704f, 9.f, 0.f, -12.f }.weighed(108.75837f), Of::MAPLE },
        { Solid{ Solid::BOX, 46.48773f, 8.8f, 64.8105f, 18.f, 2.5f, 8.f, 0.f, -12.f }.weighed(403.2f), Of::EBONY },
        { Solid{ Solid::BOX, 56.76076f, 1.575f, 67.96156f, 3.07f, 14.77f, 1.52f, 0.f, -12.f }.weighed(1.56587f), Of::GUT },
        { Solid{ Solid::BOX, 56.51127f, 1.575f, 66.78778f, 3.07f, 14.77f, 1.52f, 0.f, -12.f }.weighed(1.56587f), Of::GUT },
        { Solid{ Solid::BOX, 3.24643f, 12.175f, 72.21289f, 89.7f, 4.45f, 1.754f, 0.f, -12.f }.weighed(7.94321f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 3.03411f, 12.175f, 71.518f, 89.7f, 4.45f, 1.1324f, 0.f, -12.f }.weighed(5.51531f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 2.82179f, 12.175f, 70.82313f, 89.7f, 4.45f, 0.5108f, 0.f, -12.f }.weighed(3.52954f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 2.60947f, 12.175f, 69.82424f, 89.7f, 4.45f, 0.5108f, 0.f, -12.f }.weighed(1.98536f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 2.39715f, 12.175f, 68.52135f, 89.7f, 4.45f, 1.1324f, 0.f, -12.f }.weighed(0.88245f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 2.18483f, 12.175f, 67.21846f, 89.7f, 4.45f, 1.754f, 0.f, -12.f }.weighed(0.49645f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -49.61361f, 10.5f, 85.7415f, 17.61325f, 6.4f, 12.66014f }.weighed(234.52529f), Of::MAPLE },
        { Solid{ Solid::BOX, 16.26069f, 11.89f, 79.85024f, 1.8f, 2.7f, 0.1f, 0.f, -12.f }.weighed(0.67068f), Of::CELLULOID },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 8.81312f, 1.236f, 0.f, 14.f, 1.45f }.weighed(1064.8587f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 8.81312f, 1.236f, 0.f, 1.f, 22.32415f }.weighed(103.93766f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 23.23236f, -1.582f, 21.32415f, 30.83848f, 7.636f, 2.f }.weighed(136.80745f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 37.6516f, -4.4f, 22.32415f, 1.f, 24.18449f }.weighed(112.59914f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 37.6516f, -4.4f, 46.50864f, 2.6f, 22.64f, 4.36f }.weighed(508.24546f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 15, 0, nullptr, 0, 0xfffeull, false },
        { "holder", holder, 5, 0, nullptr, 0, 0x1f0000ull, false },
    };
}
namespace prism {
    enum { WRECK0 };
    inline const Part wreck0[] = {
        { { Solid::BOX, 0.f, 0.f, 3.f, 36.f, 14.f, 33.f }, Of::GLASS },
    };
    inline const Form LIST[] = {
        { "wreck0", wreck0, 1, 0, nullptr, 0, 0x2ull, false },
    };
}
namespace projector {
    enum { FOOTING, WRECK0 };
    inline const Part footing[] = {
        { { Solid::BOX, 0.f, 0.f, 0.f, 34.f, 46.f, 35.f }, Of::BEECH },
    };
    inline const Part wreck0[] = {
        { { Solid::BOX, 0.f, 0.f, 35.f, 34.f, 46.f, 35.f }, Of::BEECH },
        { { Solid::BOX, 0.f, 0.f, 70.f, 34.f, 46.f, 35.f }, Of::BEECH },
    };
    inline const Form LIST[] = {
        { "footing", footing, 1 },
        { "wreck0", wreck0, 2, 0, nullptr, 0, 0x1ull, false },
    };
}
namespace quills {
    enum { WRECK0 };
    inline const Part wreck0[] = {
        { { Solid::BOX, 8.f, 0.f, 0.f, 44.f, 9.f, 9.f }, Of::WALNUT },
        { { Solid::CYLINDER, -31.5f, 0.f, 0.f, 4.4f, 20.f }, Of::WALNUT },
        { { Solid::BOX, -3.f, 0.f, 8.f, 62.f, 3.f, 14.f }, Of::WALNUT },
        { { Solid::BOX, -8.f, 0.f, 8.f, 21.f, 10.8f, 14.f }, Of::WALNUT },
        { { Solid::BOX, 28.6f, 0.f, 0.f, 2.6f, 10.f, 25.f }, Of::WALNUT },
        { { Solid::CYLINDER, 28.6f, 0.f, 25.f, 2.6f, 3.4f }, Of::WALNUT },
    };
    inline const Form LIST[] = {
        { "wreck0", wreck0, 6, 0, nullptr, 0, 0x7eull, false },
    };
}
namespace rack {
    enum { FOOTING, WRECK0 };
    inline const Part footing[] = {
        { { Solid::BOX, 0.f, 0.f, 0.f, 48.f, 56.f, 30.f }, Of::BEECH },
    };
    inline const Part wreck0[] = {
        { { Solid::BOX, 0.f, 0.f, 30.f, 48.f, 56.f, 30.f }, Of::BEECH },
        { { Solid::BOX, 0.f, 0.f, 60.f, 48.f, 56.f, 30.f }, Of::BEECH },
    };
    inline const Form LIST[] = {
        { "footing", footing, 1 },
        { "wreck0", wreck0, 2, 0, nullptr, 0, 0x1ull, false },
    };
}
namespace recorder {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 1.12412f, -0.0116f, 123.31883f, 2.70505f, 2.70505f, 15.1f, 0.f, 32.f }.weighed(32.12652f), Of::MAPLE },
        { Solid{ Solid::BOX, -5.02295f, -0.0116f, 136.01609f, 3.11366f, 3.11366f, 8.1f, 0.f, 32.f }.weighed(23.09433f), Of::MAPLE },
        { Solid{ Solid::BOX, -7.3281f, -0.0116f, 141.17157f, 2.7f, 3.f, 4.9f, 0.f, 32.f }.weighed(3.19388f), Of::MAPLE },
        { Solid{ Solid::BOX, -1.77719f, 1.6323f, 134.23867f, 0.7f, 1.7f, 1.55f, 0.f, 32.f }.weighed(0.91688f), Of::RUBBER },
        { Solid{ Solid::BOX, -0.56235f, 1.6226f, 132.26749f, 0.73f, 1.73f, 1.595f, 0.f, 32.f }.weighed(0.93663f), Of::RUBBER },
        { Solid{ Solid::BOX, 0.60612f, 1.61332f, 130.41556f, 0.71f, 1.71f, 1.565f, 0.f, 32.f }.weighed(0.92338f), Of::RUBBER },
        { Solid{ Solid::BOX, 1.99054f, 1.60234f, 128.24509f, 0.66f, 1.66f, 1.49f, 0.f, 32.f }.weighed(0.89166f), Of::RUBBER },
        { Solid{ Solid::BOX, 2.99076f, 1.59432f, 126.59935f, 0.71f, 1.71f, 1.565f, 0.f, 32.f }.weighed(0.92338f), Of::RUBBER },
        { Solid{ Solid::BOX, 3.84889f, 1.53761f, 124.5682f, 0.80192f, 1.5303f, 1.34f, 0.f, 32.f }.weighed(0.83423f), Of::RUBBER },
        { Solid{ Solid::BOX, 4.52654f, 1.53761f, 125.0947f, 0.63192f, 1.3603f, 1.085f, 0.f, 32.f }.weighed(0.75498f), Of::RUBBER },
        { Solid{ Solid::BOX, 6.18131f, 1.49486f, 122.47035f, 0.86902f, 1.51106f, 1.34f, 0.f, 32.f }.weighed(0.83423f), Of::RUBBER },
        { Solid{ Solid::BOX, 6.75369f, 1.08874f, 122.81628f, 1.11934f, 1.09466f, 1.1f, 0.f, 32.f }.weighed(0.759f), Of::RUBBER },
        { Solid{ Solid::BOX, -2.03685f, -1.65759f, 134.69025f, 0.66f, 1.66f, 1.49f, 0.f, 32.f }.weighed(0.89166f), Of::RUBBER },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 0.38753f, -6.51159f, 0.f, 15.63127f, 1.45f }.weighed(1254.37247f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.38753f, -6.51159f, 0.f, 1.f, 131.6171f }.weighed(612.7882f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.38753f, -3.84332f, 131.0671f, 1.1f, 5.33655f, 1.1f }.weighed(25.60067f), Of::SPRING_STEEL },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 13, 0, nullptr, 0, 0x3ffeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x1c000ull, false },
    };
}
namespace reed_piano {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -45.2f, -19.6f, 0.f, 4.f, 4.f, 65.7f }.weighed(487.1347285471029f), Of::IRON },
        { Solid{ Solid::BOX, -45.2f, 19.6f, 0.f, 4.f, 4.f, 65.7f }.weighed(487.1347285471029f), Of::IRON },
        { Solid{ Solid::BOX, 45.2f, -19.6f, 0.f, 4.f, 4.f, 65.7f }.weighed(487.1347285471029f), Of::IRON },
        { Solid{ Solid::BOX, 45.2f, 19.6f, 0.f, 4.f, 4.f, 65.7f }.weighed(487.1347285471029f), Of::IRON },
        { Solid{ Solid::BOX, 0.f, 13.f, 0.f, 8.4f, 23.f, 65.7f }.weighed(2388.2147844420333f), Of::IRON },
        { Solid{ Solid::BOX, -47.4f, 0.05f, 65.85f, 6.8f, 47.1f, 11.5f }.weighed(1472.7811710802052f), Of::BIRCH_PLY },
        { Solid{ Solid::BOX, 47.4f, 0.05f, 65.85f, 6.8f, 47.1f, 11.5f }.weighed(1472.7811710802052f), Of::BIRCH_PLY },
        { Solid{ Solid::BOX, 0.f, -0.125f, 65.9f, 101.6f, 46.9f, 14.f }.weighed(3402.025975378694f), Of::BIRCH_PLY },
        { Solid{ Solid::BOX, 0.f, -9.275f, 66.9f, 92.f, 24.85f, 7.8f }.weighed(4711.2948f), Of::ALUMINIUM },
        { Solid{ Solid::BOX, 0.f, -5.4f, 74.7f, 101.6f, 25.f, 6.5f }.weighed(2692.3867573432763f), Of::BLACK_LACQUER },
        { Solid{ Solid::BOX, 0.f, -9.4f, 80.8f, 101.6f, 28.4f, 3.f }.weighed(962.2649597746677f), Of::BLACK_LACQUER },
        { Solid{ Solid::BOX, -26.25f, -9.4f, 83.02872f, 25.1f, 14.8f, 1.12128f }.weighed(46.24413474383982f), Of::EBONY },
        { Solid{ Solid::BOX, 26.25f, -9.4f, 83.02872f, 25.1f, 14.8f, 1.12128f }.weighed(46.24413474383982f), Of::EBONY },
        { Solid{ Solid::BOX, 0.f, -10.125f, 66.9f, 92.f, 14.35f, 12.65f }.weighed(1824.139439999999f), Of::ALUMINIUM },
        { Solid{ Solid::BOX, -39.44792f, 2.35494f, 69.9f, 10.35416f, 37.10989f, 9.3f }.weighed(415.8424637590615f), Of::MAPLE },
        { Solid{ Solid::BOX, -29.95f, 3.10259f, 69.9f, 10.55f, 35.61459f, 9.3f }.weighed(413.3868071977886f), Of::MAPLE },
        { Solid{ Solid::BOX, -19.975f, 3.72463f, 69.9f, 11.7f, 34.37052f, 9.3f }.weighed(443.47510337927815f), Of::MAPLE },
        { Solid{ Solid::BOX, -9.90208f, 4.24215f, 69.9f, 10.35417f, 33.33547f, 9.3f }.weighed(409.64390757907313f), Of::MAPLE },
        { Solid{ Solid::BOX, -0.40417f, 4.67273f, 69.9f, 10.15833f, 32.47432f, 9.3f }.weighed(406.5475504990245f), Of::MAPLE },
        { Solid{ Solid::BOX, 9.0885f, 5.03096f, 69.9f, 9.973f, 31.75785f, 9.3f }.weighed(405.05285155086676f), Of::MAPLE },
        { Solid{ Solid::BOX, 18.4885f, 5.32901f, 69.9f, 9.973f, 31.16175f, 9.3f }.weighed(403.1028160413807f), Of::MAPLE },
        { Solid{ Solid::BOX, 27.901f, 5.57698f, 69.9f, 9.998f, 30.66581f, 9.3f }.weighed(402.76958087565436f), Of::MAPLE },
        { Solid{ Solid::BOX, 37.69792f, 5.78329f, 69.9f, 9.59583f, 30.25319f, 9.3f }.weighed(401.34495875031644f), Of::MAPLE },
        { Solid{ Solid::BOX, 43.475f, 5.95494f, 69.9f, 2.3f, 29.90989f, 9.3f }.weighed(70.51363408934048f), Of::MAPLE },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 24, 0, nullptr, 0, 0x1fffffeull, false },
    };
}
namespace robot {
    enum { WRECK0 };
    inline const Part wreck0[] = {
        { { Solid::BOX, 23.f, -20.f, 74.f, 30.f, 19.f, 24.f }, Of::BEECH },
        { { Solid::BOX, 23.f, 20.f, 74.f, 30.f, 19.f, 24.f }, Of::BEECH },
        { { Solid::BOX, -7.f, -24.f, 50.f, 9.f, 9.f, 52.f }, Of::BEECH },
        { { Solid::BOX, -7.f, 24.f, 50.f, 9.f, 9.f, 52.f }, Of::BEECH },
        { { Solid::BOX, 0.f, 0.f, 100.f, 13.f, 104.f, 10.f }, Of::BEECH },
    };
    inline const Form LIST[] = {
        { "wreck0", wreck0, 5, 0, nullptr, 0, 0x3eull, false },
    };
}
namespace room_kick {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -33.8f, 0.f, 0.f, 29.f, 9.4f, 12.66f }.weighed(1000.9603764026739f), Of::ALUMINIUM },
        { Solid{ Solid::BOX, -28.14688f, 0.f, 7.936f, 17.44175f, 6.248f, 25.248f }.weighed(70.41471525976567f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 10.5f, -29.05426f, 0.f, 7.2f, 8.49148f, 22.66f }.weighed(546.2135147111699f), Of::IRON },
        { Solid{ Solid::BOX, 10.5f, 29.05426f, 0.f, 7.2f, 8.49148f, 22.66f }.weighed(546.2135147111699f), Of::IRON },
        { Solid{ Solid::BOX, 0.f, 0.f, 0.1f, 41.4f, 59.92f, 59.92f }.weighed(8967.253622628297f), Of::MAPLE_PLY },
        { Solid{ Solid::BOX, 20.325f, 0.f, 2.16f, 0.05f, 55.8f, 55.8f }.weighed(146.72682824884942f), Of::CALFSKIN },
        { Solid{ Solid::BOX, -20.425f, 0.f, 2.16f, 0.05f, 55.8f, 55.8f }.weighed(146.72682824884942f), Of::CALFSKIN },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 7, 0, nullptr, 0, 0xfeull, false },
    };
}
namespace room_snare {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 0.f, -7.02f, 70.f, 35.6f, 35.6f, 0.05f }.weighed(59.72293f), Of::CALFSKIN },
        { Solid{ Solid::BOX, 0.f, 8.98f, 75.05f, 1.4f, 33.4f, 1.4f }.weighed(29.86644f), Of::MAPLE },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 0.f, 12.04f, 0.f, 1.95f, 54.5f }.weighed(212.37983f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, -16.50644f, -16.55f, 0.f, 1.95f, 54.5f }.weighed(212.37983f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 16.50644f, -16.55f, 0.f, 1.95f, 54.5f }.weighed(212.37983f), Of::SPRING_STEEL },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 2, 0, nullptr, 0, 0x6ull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x38ull, false },
    };
}
namespace sarangi {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 0.f, 1.8895f, 54.6f, 18.3f, 0.2f, 26.4f }.weighed(29.2046f), Of::CALFSKIN },
        { Solid{ Solid::BOX, 0.f, -1.9105f, 80.5f, 12.32f, 9.3f, 25.8f }.weighed(808.38573f), Of::CEDAR },
        { Solid{ Solid::BOX, 0.f, -1.9105f, 105.2f, 11.5f, 9.8f, 13.4f }.weighed(430.5248f), Of::CEDAR },
        { Solid{ Solid::BOX, 0.f, -0.2105f, 105.7f, 23.2f, 6.f, 11.3f }.weighed(25.2866f), Of::ROSEWOOD },
        { Solid{ Solid::BOX, 0.f, -0.2105f, 105.7f, 23.2f, 6.f, 7.6f }.weighed(25.2435f), Of::ROSEWOOD },
        { Solid{ Solid::BOX, 0.f, -0.2105f, 105.7f, 23.2f, 6.f, 3.9f }.weighed(25.21839f), Of::ROSEWOOD },
        { Solid{ Solid::BOX, 0.f, 3.8395f, 67.6f, 13.9f, 3.9f, 2.4f }.weighed(26.64043f), Of::BONE },
        { Solid{ Solid::BOX, 0.f, 2.2895f, 54.6f, 8.5f, 1.7f, 2.4f }.weighed(28.9578f), Of::ROSEWOOD },
        { Solid{ Solid::BOX, 0.f, 0.6395f, 55.f, 15.8f, 6.7f, 50.1f }.weighed(24.90843f), Of::ROSEWOOD },
        { Solid{ Solid::BOX, 0.f, 0.6395f, 55.f, 15.8f, 6.7f, 44.9f }.weighed(24.68029f), Of::ROSEWOOD },
        { Solid{ Solid::BOX, 0.f, 0.6395f, 55.f, 15.8f, 6.7f, 39.7f }.weighed(24.49535f), Of::ROSEWOOD },
        { Solid{ Solid::BOX, 0.f, 0.6395f, 55.f, 15.8f, 6.7f, 34.5f }.weighed(24.34819f), Of::ROSEWOOD },
        { Solid{ Solid::BOX, 2.35f, 0.6395f, 55.f, 11.1f, 6.7f, 29.3f }.weighed(6.07183f), Of::ROSEWOOD },
        { Solid{ Solid::BOX, 2.5f, 4.0395f, 55.7f, 0.6f, 2.9f, 50.2f }.weighed(1.03682f), Of::GUT },
        { Solid{ Solid::BOX, 0.f, 4.2395f, 55.7f, 0.2f, 3.3f, 50.2f }.weighed(0.56523f), Of::GUT },
        { Solid{ Solid::BOX, -2.5f, 4.0395f, 55.7f, 0.6f, 2.9f, 50.2f }.weighed(0.31729f), Of::GUT },
        { Solid{ Solid::BOX, 0.f, 7.9105f, 71.33f, 65.4f, 5.8f, 1.6f }.weighed(89.6835f), Of::ROSEWOOD },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 0.f, -4.4605f, 0.f, 14.f, 1.45f }.weighed(1064.8587f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.f, -4.4605f, 0.f, 1.f, 52.f }.weighed(242.1037f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, -4.4605f, 52.f, 14.f, 12.f, 2.f }.weighed(257.376f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 17, 0, nullptr, 0, 0x3fffeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x1c0000ull, false },
    };
}
namespace saron {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -31.f, 0.f, 0.9f, 7.f, 20.f, 24.9f }.weighed(992.9001600000006f), Of::WALNUT },
        { Solid{ Solid::BOX, 31.f, 0.f, 0.9f, 7.f, 20.f, 24.9f }.weighed(992.9001600000001f), Of::WALNUT },
        { Solid{ Solid::BOX, 0.f, 0.f, 1.7f, 54.f, 20.f, 18.8f }.weighed(2559.2068799999997f), Of::WALNUT },
        { Solid{ Solid::BOX, -23.f, 0.f, 19.8f, 5.8f, 26.4f, 3.f }.weighed(993.9626977279995f), Of::BRONZE },
        { Solid{ Solid::BOX, -15.33333f, 0.f, 19.8f, 5.66667f, 25.23333f, 3.f }.weighed(944.9296794927404f), Of::BRONZE },
        { Solid{ Solid::BOX, -7.66667f, 0.f, 19.8f, 5.53333f, 24.06667f, 3.f }.weighed(895.4683213748158f), Of::BRONZE },
        { Solid{ Solid::BOX, 0.f, 0.f, 19.8f, 5.4f, 22.9f, 3.f }.weighed(845.7035558400003f), Of::BRONZE },
        { Solid{ Solid::BOX, 7.66667f, 0.f, 19.8f, 5.26667f, 21.73333f, 3.f }.weighed(795.7603153540731f), Of::BRONZE },
        { Solid{ Solid::BOX, 15.33333f, 0.f, 19.8f, 5.13333f, 20.56667f, 3.f }.weighed(745.7635323828144f), Of::BRONZE },
        { Solid{ Solid::BOX, 23.f, 0.f, 19.8f, 5.f, 19.4f, 3.f }.weighed(695.838139391999f), Of::BRONZE },
        { Solid{ Solid::BOX, 0.f, 25.f, 28.8f, 9.6f, 26.f, 4.f }.weighed(112.19569843765203f), Of::BEECH },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 11, 0, nullptr, 0, 0xffeull, false },
    };
}
namespace saxophone {
    enum { WRECK0 };
    inline const Part wreck0[] = {
        { { Solid::CYLINDER, 5.2f, -5.f, 1.8f, 1.4f, 33.f }, Of::BRASS },
        { { Solid::BOX, 5.2f, 0.f, 34.f, 15.f, 8.4f, 8.f }, Of::BRASS },
        { { Solid::CYLINDER, 10.6f, 0.f, 39.f, 4.8f, 18.f }, Of::BRASS },
        { { Solid::CYLINDER, 13.4f, 0.f, 55.f, 6.4f, 13.f }, Of::BRASS },
        { { Solid::BOX, 2.6f, -4.f, 32.f, 7.f, 6.f, 50.f }, Of::BRASS },
        { { Solid::BOX, 18.f, -2.6f, 76.f, 8.f, 6.4f, 6.f }, Of::BRASS },
        { { Solid::CYLINDER, 22.f, -7.f, 1.8f, 1.f, 82.f }, Of::BRASS },
        { { Solid::BOX, 22.f, -7.f, 81.5f, 4.6f, 4.6f, 2.4f }, Of::BRASS },
        { { Solid::BOX, -4.2f, 3.f, 41.f, 2.8f, 2.4f, 47.f }, Of::BRASS },
        { { Solid::CYLINDER, -8.4f, 5.6f, 1.8f, 1.4f, 88.f }, Of::BRASS },
        { { Solid::CYLINDER, 0.f, 0.f, 42.f, 3.6f, 50.f }, Of::BRASS },
        { { Solid::BOX, -8.6f, 0.f, 90.f, 21.f, 3.8f, 10.f }, Of::BRASS },
        { { Solid::CYLINDER, -23.5f, -6.f, 1.8f, 1.f, 108.f }, Of::BRASS },
        { { Solid::BOX, -23.4f, 0.f, 90.f, 6.4f, 6.4f, 21.f }, Of::BRASS },
    };
    inline const Form LIST[] = {
        { "wreck0", wreck0, 14, 0, nullptr, 0, 0x7ffeull, false },
    };
}
namespace scope {
    enum { FOOTING, WRECK0 };
    inline const Part footing[] = {
        { { Solid::BOX, 0.f, 0.f, 0.f, 62.f, 42.f, 14.f }, Of::BEECH },
    };
    inline const Part wreck0[] = {
        { { Solid::BOX, 0.f, 0.f, 14.f, 62.f, 42.f, 14.f }, Of::BEECH },
        { { Solid::BOX, 0.f, 0.f, 28.f, 62.f, 42.f, 14.f }, Of::BEECH },
    };
    inline const Form LIST[] = {
        { "footing", footing, 1 },
        { "wreck0", wreck0, 2, 0, nullptr, 0, 0x1ull, false },
    };
}
namespace screen {
    enum { WRECK0 };
    inline const Part wreck0[] = {
        { { Solid::CYLINDER, 0.f, 0.f, 1.6f, 1.6f, 18.f }, Of::BEECH },
        { { Solid::BOX, 0.f, 0.5f, 19.6f, 48.f, 19.5f, 29.f }, Of::BEECH },
    };
    inline const Form LIST[] = {
        { "wreck0", wreck0, 2, 0, nullptr, 0, 0x6ull, false },
    };
}
namespace shakuhachi {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -7.46026f, -0.04963f, 121.06192f, 4.01504f, 4.01504f, 28.152f, 0.f, 32.f }.weighed(154.38644f), Of::CANE },
        { Solid{ Solid::BOX, -14.70743f, 1.77058f, 144.75664f, 1.62f, 0.42f, 1.12f, 0.f, 32.f }.weighed(0.14507f), Of::EBONY },
        { Solid{ Solid::BOX, -1.85159f, 2.31093f, 123.82996f, 1.16f, 2.26f, 2.24f, 0.f, 32.f }.weighed(1.33195f), Of::RUBBER },
        { Solid{ Solid::BOX, 1.11596f, 2.30746f, 119.08089f, 1.16f, 2.26f, 2.24f, 0.f, 32.f }.weighed(1.33195f), Of::RUBBER },
        { Solid{ Solid::BOX, 4.34184f, 2.32158f, 113.87335f, 1.21f, 2.31f, 2.315f, 0.f, 32.f }.weighed(1.38368f), Of::RUBBER },
        { Solid{ Solid::BOX, 7.19678f, 2.37029f, 109.25944f, 1.26f, 2.36f, 2.39f, 0.f, 32.f }.weighed(1.4374f), Of::RUBBER },
        { Solid{ Solid::BOX, -4.81914f, -2.42029f, 128.57903f, 1.16f, 2.26f, 2.24f, 0.f, 32.f }.weighed(1.33195f), Of::RUBBER },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, -0.00111f, -6.54963f, 0.f, 15.55116f, 1.45f }.weighed(1244.57843f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, -0.00111f, -6.54963f, 0.f, 1.f, 122.12575f }.weighed(568.59799f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -0.00111f, -4.22089f, 121.57575f, 1.1f, 4.65748f, 1.1f }.weighed(22.0796f), Of::SPRING_STEEL },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 7, 0, nullptr, 0, 0xfeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x700ull, false },
    };
}
namespace shamisen {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 39.025f, -7.3475f, 66.f, 20.f, 0.045f, 18.5f }.weighed(19.98f), Of::CALFSKIN },
        { Solid{ Solid::BOX, 39.025f, -16.3025f, 66.f, 20.f, 0.045f, 18.5f }.weighed(19.98f), Of::CALFSKIN },
        { Solid{ Solid::BOX, 44.425f, -6.725f, 72.5f, 0.6f, 1.2f, 5.5f }.weighed(2.7918f), Of::MAPLE },
        { Solid{ Solid::BOX, -2.775f, -8.925f, 73.8f, 63.6f, 2.8f, 2.9f }.weighed(431.22072f), Of::ROSEWOOD },
        { Solid{ Solid::BOX, -34.575f, -7.175f, 73.85f, 0.4f, 0.7f, 2.8f }.weighed(1.4896f), Of::BONE },
        { Solid{ Solid::BOX, 49.325f, -7.525f, 73.65f, 0.6f, 1.f, 3.2f }.weighed(2.1504f), Of::EBONY },
        { Solid{ Solid::BOX, -41.975f, -10.125f, 72.95f, 15.3f, 5.2f, 4.6f }.weighed(112.06216f), Of::EBONY },
        { Solid{ Solid::BOX, -41.975f, -10.125f, 66.15f, 9.6f, 3.4f, 18.2f }.weighed(71.72633f), Of::EBONY },
        { Solid{ Solid::BOX, 7.375f, -6.575f, 76.186f, 84.1f, 1.1f, 1.199f }.weighed(0.96084f), Of::GUT },
        { Solid{ Solid::BOX, 7.375f, -6.575f, 75.15f, 84.1f, 1.1f, 0.2f }.weighed(0.47679f), Of::GUT },
        { Solid{ Solid::BOX, 7.375f, -6.575f, 73.115f, 84.1f, 1.1f, 1.199f }.weighed(0.23566f), Of::GUT },
        { Solid{ Solid::BOX, 36.92f, 1.275f, 73.925f, 2.65f, 20.8f, 11.375f }.weighed(62.9648f), Of::ALUMINIUM },
        { Solid{ Solid::BOX, 36.92f, 5.1f, 69.75f, 2.25f, 22.45f, 11.f }.weighed(57.70746f), Of::MAPLE },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 15.78293f, -9.44872f, 0.f, 14.f, 1.45f }.weighed(1064.8587f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 15.78293f, -9.44872f, 0.f, 1.f, 24.f }.weighed(111.74017f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 23.05396f, -10.63686f, 23.f, 16.54207f, 4.37628f, 2.f }.weighed(68.60354f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 30.325f, -11.825f, 24.f, 1.f, 40.f }.weighed(186.23361f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 30.325f, -11.825f, 64.f, 2.6f, 11.44f, 4.36f }.weighed(258.1629f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 13, 0, nullptr, 0, 0x3ffeull, false },
        { "holder", holder, 5, 0, nullptr, 0, 0x7c000ull, false },
    };
}
namespace shehnai {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 7.63771f, 0.f, 108.38843f, 7.62f, 7.62f, 7.68692f, 0.f, 32.f }.weighed(63.17176f), Of::BRASS },
        { Solid{ Solid::BOX, -10.89703f, 0.f, 140.44533f, 0.8f, 0.8f, 6.3f, 0.f, 32.f }.weighed(14.01055f), Of::CANE },
        { Solid{ Solid::BOX, -5.73827f, 1.65f, 134.26623f, 0.66f, 1.46f, 1.49f, 0.f, 32.f }.weighed(0.82552f), Of::RUBBER },
        { Solid{ Solid::BOX, -4.24125f, 1.71071f, 131.84046f, 0.69333f, 1.49333f, 1.54f, 0.f, 32.f }.weighed(0.84644f), Of::RUBBER },
        { Solid{ Solid::BOX, -2.74422f, 1.77143f, 129.41469f, 0.72667f, 1.52667f, 1.59f, 0.f, 32.f }.weighed(0.86825f), Of::RUBBER },
        { Solid{ Solid::BOX, -1.2472f, 1.83214f, 126.98892f, 0.76f, 1.56f, 1.64f, 0.f, 32.f }.weighed(0.89095f), Of::RUBBER },
        { Solid{ Solid::BOX, 0.24982f, 1.89286f, 124.56316f, 0.79333f, 1.59333f, 1.69f, 0.f, 32.f }.weighed(0.91454f), Of::RUBBER },
        { Solid{ Solid::BOX, 1.74684f, 1.95357f, 122.13738f, 0.82667f, 1.62667f, 1.74f, 0.f, 32.f }.weighed(0.93902f), Of::RUBBER },
        { Solid{ Solid::BOX, 3.24386f, 2.01429f, 119.71162f, 0.86f, 1.66f, 1.79f, 0.f, 32.f }.weighed(0.96439f), Of::RUBBER },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, -1.06703f, -6.5f, 0.f, 15.61128f, 1.45f }.weighed(1251.92355f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, -1.06703f, -6.5f, 0.f, 1.f, 127.59736f }.weighed(594.07293f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -1.06703f, -3.9825f, 127.04736f, 1.1f, 5.035f, 1.1f }.weighed(24.03709f), Of::SPRING_STEEL },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 9, 0, nullptr, 0, 0x3feull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x1c00ull, false },
    };
}
namespace singer {
    enum { WRECK0 };
    inline const Part wreck0[] = {
        { { Solid::BOX, 0.f, 0.f, 14.f, 34.f, 53.f, 49.f }, Of::BEECH },
        { { Solid::BOX, 0.f, 0.f, 63.f, 31.f, 46.f, 35.f }, Of::BEECH },
        { { Solid::BOX, 25.f, 11.f, 101.f, 28.f, 38.f, 27.f }, Of::BEECH },
        { { Solid::BOX, 1.f, 0.f, 94.f, 35.f, 45.f, 41.f }, Of::BEECH },
        { { Solid::BOX, 4.f, -23.f, 94.f, 28.f, 22.f, 48.f }, Of::BEECH },
        { { Solid::BOX, 4.f, 23.f, 94.f, 28.f, 22.f, 48.f }, Of::BEECH },
        { { Solid::BOX, 27.f, -24.f, 100.f, 28.f, 30.f, 43.f }, Of::BEECH },
        { { Solid::BOX, 0.f, 0.f, 134.f, 36.f, 28.f, 44.f }, Of::BEECH },
    };
    inline const Form LIST[] = {
        { "wreck0", wreck0, 8, 0, nullptr, 0, 0x1feull, false },
    };
}
namespace singwheel {
    enum { WRECK0 };
    inline const Part wreck0[] = {
        { { Solid::CYLINDER, 0.f, 0.f, 0.f, 1.8f, 15.f }, Of::WALNUT },
    };
    inline const Form LIST[] = {
        { "wreck0", wreck0, 1, 0, nullptr, 0, 0x2ull, false },
    };
}
namespace sitar {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -30.f, 0.f, 50.2f, 12.8f, 12.8f, 12.8f }.weighed(96.76709f), Of::CEDAR },
        { Solid{ Solid::BOX, -17.25f, 0.f, 63.7f, 86.5f, 9.1f, 4.6f }.weighed(653.94f), Of::CEDAR },
        { Solid{ Solid::BOX, -6.8896f, 0.f, 68.1f, 55.94268f, 8.71617f, 2.f }.weighed(249.6838f), Of::BRASS },
        { Solid{ Solid::BOX, -23.25f, 0.f, 64.7f, 70.7f, 29.f, 6.8f }.weighed(87.44478f), Of::ROSEWOOD },
        { Solid{ Solid::BOX, 47.f, 0.f, 67.5f, 5.8f, 7.6f, 5.f }.weighed(146.63472f), Of::BONE },
        { Solid{ Solid::BOX, 59.8f, 0.f, 68.2f, 1.4f, 6.f, 1.2f }.weighed(19.152f), Of::BONE },
        { Solid{ Solid::BOX, 10.15f, 2.448f, 69.264f, 99.5f, 0.848f, 3.172f }.weighed(3.57177f), Of::BRONZE },
        { Solid{ Solid::BOX, 10.15f, 1.224f, 69.271f, 99.5f, 0.546f, 3.158f }.weighed(2.31754f), Of::BRONZE },
        { Solid{ Solid::BOX, 10.15f, 0.f, 69.277f, 99.5f, 0.246f, 3.146f }.weighed(1.45771f), Of::BRONZE },
        { Solid{ Solid::BOX, 10.15f, -1.224f, 69.2835f, 99.5f, 0.521f, 3.133f }.weighed(0.66498f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 10.15f, -2.448f, 69.286f, 99.5f, 0.804f, 3.128f }.weighed(0.47879f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 14.65f, 1.f, 68.2f, 90.7f, 6.f, 1.3f }.weighed(2.71705f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 36.18f, -2.4f, 71.1f, 2.8f, 9.48f, 5.6f }.weighed(6.38302f), Of::SPRING_STEEL },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 13.51857f, -0.00128f, 0.f, 14.f, 1.45f }.weighed(1064.8587f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 13.51857f, -0.00128f, 0.f, 1.f, 23.04f }.weighed(107.27056f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 27.75928f, -0.00064f, 22.04f, 30.48143f, 2.00128f, 2.f }.weighed(132.60499f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 42.f, 0.f, 23.04f, 1.f, 24.96f }.weighed(116.20977f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 42.f, 0.f, 48.f, 8.f, 9.f, 2.f }.weighed(110.304f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 13, 0, nullptr, 0, 0x3ffeull, false },
        { "holder", holder, 5, 0, nullptr, 0, 0x7c000ull, false },
    };
}
namespace slide {
    enum { WRECK0 };
    inline const Part wreck0[] = {
        { { Solid::BOX, 1.f, -2.6f, 6.f, 9.f, 4.6f, 104.f }, Of::SPRING_STEEL },
        { { Solid::BOX, 0.f, 0.f, 116.f, 5.f, 5.f, 3.f }, Of::SPRING_STEEL },
        { { Solid::CYLINDER, 0.f, 0.f, 6.f, 1.8f, 176.f }, Of::SPRING_STEEL },
        { { Solid::BOX, 2.f, 0.f, 177.f, 5.f, 5.f, 7.f }, Of::SPRING_STEEL },
    };
    inline const Form LIST[] = {
        { "wreck0", wreck0, 4, 0, nullptr, 0, 0x1eull, false },
    };
}
namespace snare {
    enum { STICK, HEAD, WRECK0 };
    inline const Part stick[] = {
        { { Solid::SPHERE, 0.f, 0.f, -0.55f, 0.55f }, Of::BEECH },
    };
    inline const Part head[] = {
        { { Solid::CYLINDER, 0.f, 0.f, 70.f, 18.9f, 2.f }, Of::POLYESTER },
    };
    inline const Part wreck0[] = {
        { { Solid::CYLINDER, 34.f, 21.f, 0.f, 7.f, 2.6f }, Of::SPRING_STEEL },
        { { Solid::BOX, 19.596f, -1.f, 0.f, 0.8f, 15.549f, 60.f, 0.f }, Of::SPRING_STEEL },
        { { Solid::BOX, 13.856464484131587f, 12.856464484131584f, 0.f, 0.8f, 15.549f, 60.f, 45.f }, Of::SPRING_STEEL },
        { { Solid::BOX, 1.1999089338045768e-15f, 18.596f, 0.f, 0.8f, 15.549f, 60.f, 90.f }, Of::SPRING_STEEL },
        { { Solid::BOX, -13.856464484131584f, 12.856464484131587f, 0.f, 0.8f, 15.549f, 60.f, 135.f }, Of::SPRING_STEEL },
        { { Solid::BOX, -19.596f, -0.9999999999999976f, 0.f, 0.8f, 15.549f, 60.f, 180.f }, Of::SPRING_STEEL },
        { { Solid::BOX, -13.856464484131589f, -14.856464484131584f, 0.f, 0.8f, 15.549f, 60.f, 225.f }, Of::SPRING_STEEL },
        { { Solid::BOX, -3.59972680141373e-15f, -20.596f, 0.f, 0.8f, 15.549f, 60.f, 270.f }, Of::SPRING_STEEL },
        { { Solid::BOX, 13.856464484131582f, -14.856464484131589f, 0.f, 0.8f, 15.549f, 60.f, 315.f }, Of::SPRING_STEEL },
        { { Solid::BOX, -14.f, 14.f, 59.f, 4.4f, 4.4f, 9.f }, Of::SPRING_STEEL },
        { { Solid::BOX, 18.032000000000004f, 0.f, 57.4f, 1.f, 14.308f, 17.8f, 0.f }, Of::MAPLE_PLY },
        { { Solid::BOX, 12.750549478355829f, 12.750549478355826f, 57.4f, 1.f, 14.308f, 17.8f, 45.f }, Of::MAPLE_PLY },
        { { Solid::BOX, 1.1041415541112539e-15f, 18.032000000000004f, 57.4f, 1.f, 14.308f, 17.8f, 90.f }, Of::MAPLE_PLY },
        { { Solid::BOX, -12.750549478355826f, 12.750549478355829f, 57.4f, 1.f, 14.308f, 17.8f, 135.f }, Of::MAPLE_PLY },
        { { Solid::BOX, -18.032000000000004f, 2.2082831082225077e-15f, 57.4f, 1.f, 14.308f, 17.8f, 180.f }, Of::MAPLE_PLY },
        { { Solid::BOX, -12.75054947835583f, -12.750549478355826f, 57.4f, 1.f, 14.308f, 17.8f, 225.f }, Of::MAPLE_PLY },
        { { Solid::BOX, -3.3124246623337612e-15f, -18.032000000000004f, 57.4f, 1.f, 14.308f, 17.8f, 270.f }, Of::MAPLE_PLY },
        { { Solid::BOX, 12.750549478355824f, -12.75054947835583f, 57.4f, 1.f, 14.308f, 17.8f, 315.f }, Of::MAPLE_PLY },
        { { Solid::CYLINDER, -34.f, 21.f, 0.f, 1.5f, 86.f }, Of::SPRING_STEEL },
        { { Solid::CYLINDER, 34.f, 21.f, 0.f, 1.5f, 86.f }, Of::SPRING_STEEL },
    };
    inline const Form LIST[] = {
        { "stick", stick, 1 },
        { "head", head, 1 },
        { "wreck0", wreck0, 20, 0, nullptr, 0, 0x77ull, false },
    };
}
namespace soprano_sax {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 0.f, 0.f, 74.9f, 9.2f, 9.2f, 10.f }.weighed(136.53159f), Of::BRASS },
        { Solid{ Solid::BOX, 0.f, 0.f, 132.94286f, 2.11427f, 2.11427f, 8.01427f }.weighed(19.90087f), Of::BRASS },
        { Solid{ Solid::BOX, 0.f, 0.f, 139.9f, 2.08f, 2.78f, 6.1f }.weighed(21.9329f), Of::RUBBER },
        { Solid{ Solid::BOX, 0.f, -1.432f, 86.9f, 3.3f, 4.864f, 25.952f }.weighed(85.83564f), Of::BRASS },
        { Solid{ Solid::BOX, -0.85f, 1.64603f, 116.1f, 4.1f, 2.16585f, 8.6f }.weighed(86.0085f), Of::BRASS },
        { Solid{ Solid::BOX, -1.35272f, 1.78005f, 104.2f, 4.4475f, 2.31246f, 8.4f }.weighed(96.82365f), Of::BRASS },
        { Solid{ Solid::BOX, 1.75052f, 1.94338f, 93.6f, 2.92253f, 4.39704f, 10.f }.weighed(116.71433f), Of::BRASS },
        { Solid{ Solid::BOX, -0.8f, 2.52675f, 85.6f, 5.4f, 2.1201f, 7.8f }.weighed(106.44515f), Of::BRASS },
        { Solid{ Solid::BOX, 1.27044f, 1.17819f, 121.6f, 2.11329f, 3.63073f, 10.8f }.weighed(88.51947f), Of::BRASS },
        { Solid{ Solid::BOX, -1.88778f, -0.66805f, 107.1f, 2.59648f, 4.01225f, 15.f }.weighed(115.47172f), Of::BRASS },
        { Solid{ Solid::BOX, 0.7875f, -1.44014f, 123.7f, 3.025f, 2.14297f, 7.8f }.weighed(51.70764f), Of::BRASS },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 0.f, -6.1f, 0.f, 15.63415f, 1.45f }.weighed(1254.7259f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.f, -6.1f, 0.f, 1.f, 117.764f }.weighed(548.29038f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, -3.7282f, 117.214f, 1.1f, 4.7436f, 1.1f }.weighed(22.52614f), Of::SPRING_STEEL },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 11, 0, nullptr, 0, 0xffeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x7000ull, false },
    };
}
namespace speaker {
    enum { WRECK0 };
    inline const Part wreck0[] = {
        { { Solid::CYLINDER, 0.f, 0.f, 3.f, 2.f, 67.f }, Of::BEECH },
        { { Solid::BOX, 0.6f, 0.f, 68.5f, 27.4f, 34.f, 49.5f }, Of::BEECH },
    };
    inline const Form LIST[] = {
        { "wreck0", wreck0, 2, 0, nullptr, 0, 0x6ull, false },
    };
}
namespace springdrum {
    enum { WRECK0 };
    inline const Part wreck0[] = {
        { { Solid::CYLINDER, 5.f, 7.5f, 0.f, 2.2f, 13.f }, Of::SPRING_STEEL },
        { { Solid::BOX, 20.5f, 0.f, 0.f, 7.6f, 8.4f, 14.f }, Of::SPRING_STEEL },
        { { Solid::BOX, -11.9f, 0.f, 0.f, 12.6f, 18.6f, 19.6f }, Of::SPRING_STEEL },
    };
    inline const Form LIST[] = {
        { "wreck0", wreck0, 3, 0, nullptr, 0, 0xdull, false },
    };
}
namespace steel_guitar {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -12.51286f, 1.53f, 78.60689f, 30.9f, 3.6f, 5.f, 0.f, -12.f }.weighed(392.121f), Of::MAPLE },
        { Solid{ Solid::BOX, -5.42129f, 3.53f, 75.53593f, 45.f, 0.6f, 5.2f, 0.f, -12.f }.weighed(117.234f), Of::ROSEWOOD },
        { Solid{ Solid::BOX, -27.42961f, 4.03f, 85.03561f, 0.5f, 0.7f, 4.8f, 0.f, -12.f }.weighed(3.192f), Of::BONE },
        { Solid{ Solid::BOX, 36.14999f, 3.78965f, 69.80038f, 2.f, 1.8807f, 8.f, 0.f, -12.f }.weighed(33.70217f), Of::EBONY },
        { Solid{ Solid::BOX, 38.10628f, 3.57279f, 69.38456f, 2.f, 1.51443f, 8.f, 0.f, -12.f }.weighed(27.13855f), Of::EBONY },
        { Solid{ Solid::BOX, 5.83067f, 4.53f, 75.12364f, 67.2f, 0.6f, 1.384f, 0.f, -12.f }.weighed(5.915f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 5.63374f, 4.53f, 74.42876f, 67.2f, 0.6f, 0.9104f, 0.f, -12.f }.weighed(4.10721f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 5.4368f, 4.53f, 73.73389f, 67.2f, 0.6f, 0.4368f, 0.f, -12.f }.weighed(2.62848f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 5.23987f, 4.53f, 72.80739f, 67.2f, 0.6f, 0.4368f, 0.f, -12.f }.weighed(1.47852f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 5.04294f, 4.53f, 71.64926f, 67.2f, 0.6f, 0.9104f, 0.f, -12.f }.weighed(0.65715f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 4.846f, 4.53f, 70.49114f, 67.2f, 0.6f, 1.384f, 0.f, -12.f }.weighed(0.36969f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 22.06466f, 2.93f, 69.97636f, 11.7f, 0.4f, 11.7f, 0.f, -12.f }.weighed(0.001f), Of::SPRUCE },
        { Solid{ Solid::BOX, -38.53158f, 3.83f, 83.15632f, 23.82566f, 3.2f, 13.27724f }.weighed(389.23369f), Of::MAPLE },
        { Solid{ Solid::BOX, -3.86875f, 3.93f, 75.71665f, 41.17111f, 0.2f, 13.42096f }.weighed(26.1f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 26.60099f, 5.92f, 78.78158f, 1.8f, 2.7f, 0.1f, 0.f, -12.f }.weighed(0.67068f), Of::CELLULOID },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, -0.00669f, 0.82673f, 0.f, 14.f, 1.45f }.weighed(1064.8587f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, -0.00669f, 0.82673f, 0.f, 1.f, 24.f }.weighed(111.74017f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 16.76248f, -0.44664f, 23.f, 35.53834f, 4.54673f, 2.f }.weighed(156.59869f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 33.53165f, -1.72f, 24.f, 1.f, 28.13732f }.weighed(131.00287f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 33.53165f, -1.72f, 52.13732f, 2.6f, 12.64f, 4.36f }.weighed(284.95746f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 15, 0, nullptr, 0, 0xfffeull, false },
        { "holder", holder, 5, 0, nullptr, 0, 0x1f0000ull, false },
    };
}
namespace steel_marimba {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 0.f, -37.1f, 68.f, 128.4f, 2.8f, 12.f }.weighed(3063.1104f), Of::BEECH },
        { Solid{ Solid::BOX, 0.f, 37.1f, 10.2f, 128.4f, 2.8f, 11.6f }.weighed(2961.006720000001f), Of::BEECH },
        { Solid{ Solid::BOX, 0.f, 37.1f, 68.f, 128.4f, 2.8f, 12.f }.weighed(3063.1103999999996f), Of::BEECH },
        { Solid{ Solid::BOX, -65.6f, 0.f, 0.f, 2.8f, 77.f, 80.f }.weighed(1319.2368000000006f), Of::BEECH },
        { Solid{ Solid::BOX, 65.6f, 0.f, 0.f, 2.8f, 77.f, 80.f }.weighed(1319.2368000000006f), Of::BEECH },
        { Solid{ Solid::BOX, 0.f, 0.20757f, 79.f, 132.6f, 59.65685f, 7.6f }.weighed(1013.5167152806516f), Of::BEECH },
        { Solid{ Solid::BOX, -55.22381f, 0.26749f, 5.3f, 16.75238f, 71.46502f, 83.1f }.weighed(12196.600548962788f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -37.79524f, 0.2482f, 21.10275f, 16.58571f, 66.31045f, 67.29725f }.weighed(10861.875706619488f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -21.81905f, -0.2303f, 38.73411f, 19.32381f, 61.52766f, 49.66589f }.weighed(9687.450781876541f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -4.39048f, -0.21369f, 49.41162f, 19.15714f, 57.08984f, 38.98838f }.weighed(8662.732994200931f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 13.0381f, -0.19827f, 57.4107f, 18.99048f, 52.97211f, 30.9893f }.weighed(7761.170831992669f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 30.46667f, -0.18397f, 63.40325f, 18.82381f, 49.15138f, 24.99675f }.weighed(6962.174563795692f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 46.47619f, -0.1707f, 67.89259f, 15.81905f, 45.60623f, 20.50741f }.weighed(6249.654565223405f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 58.09524f, 10.65839f, 70.65853f, 10.00952f, 21.31678f, 14.34147f }.weighed(2317.24850576515f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -42.f, 30.05f, 90.3f, 3.8f, 33.9f, 3.8f }.weighed(32.80231137393275f), Of::MAPLE },
        { Solid{ Solid::BOX, -14.f, 30.05f, 90.3f, 3.8f, 33.9f, 3.8f }.weighed(32.80231137393275f), Of::MAPLE },
        { Solid{ Solid::BOX, 14.f, 30.05f, 90.3f, 3.8f, 33.9f, 3.8f }.weighed(32.80231137393275f), Of::MAPLE },
        { Solid{ Solid::BOX, 42.f, 30.05f, 90.3f, 3.8f, 33.9f, 3.8f }.weighed(32.80231137393275f), Of::MAPLE },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 18, 0, nullptr, 0, 0x7fffeull, false },
    };
}
namespace steel_pan {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 0.f, 0.f, 24.f, 65.4f, 6.f, 67.5f }.weighed(1367.2487688576296f), Of::CHROME },
        { Solid{ Solid::BOX, 0.f, -2.26467f, 62.95229f, 59.2f, 61.97096f, 33.19172f }.weighed(6700.752618058693f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -10.24212f, 8.17994f, 77.8563f, 22.28425f, 59.51321f, 25.07829f }.weighed(37.76320033321099f), Of::ALUMINIUM },
        { Solid{ Solid::BOX, 10.24212f, 9.50537f, 77.48198f, 22.28425f, 56.86235f, 25.45261f }.weighed(37.76320033321099f), Of::ALUMINIUM },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 4, 0, nullptr, 0, 0x1eull, false },
    };
}
namespace stepgears {
    enum { WRECK0 };
    inline const Part wreck0[] = {
        { { Solid::CYLINDER, 0.f, 0.f, 0.f, 7.6f, 17.f }, Of::BRASS },
        { { Solid::CYLINDER, 9.f, 0.f, 0.f, 3.3f, 17.f }, Of::BRASS },
        { { Solid::CYLINDER, 4.5f, 7.794f, 0.f, 3.3f, 17.f }, Of::BRASS },
        { { Solid::CYLINDER, -4.5f, 7.794f, 0.f, 3.3f, 17.f }, Of::BRASS },
        { { Solid::CYLINDER, -9.f, 0.f, 0.f, 3.3f, 17.f }, Of::BRASS },
        { { Solid::CYLINDER, -4.5f, -7.794f, 0.f, 3.3f, 17.f }, Of::BRASS },
        { { Solid::CYLINDER, 4.5f, -7.794f, 0.f, 3.3f, 17.f }, Of::BRASS },
        { { Solid::BOX, 10.856000000000002f, 0.f, 17.f, 1.f, 8.614f, 12.f, 0.f }, Of::BRASS },
        { { Solid::BOX, 7.676351216561161f, 7.6763512165611605f, 17.f, 1.f, 8.614f, 12.f, 45.f }, Of::BRASS },
        { { Solid::BOX, 6.647382825771834e-16f, 10.856000000000002f, 17.f, 1.f, 8.614f, 12.f, 90.f }, Of::BRASS },
        { { Solid::BOX, -7.6763512165611605f, 7.676351216561161f, 17.f, 1.f, 8.614f, 12.f, 135.f }, Of::BRASS },
        { { Solid::BOX, -10.856000000000002f, 1.3294765651543668e-15f, 17.f, 1.f, 8.614f, 12.f, 180.f }, Of::BRASS },
        { { Solid::BOX, -7.676351216561163f, -7.6763512165611605f, 17.f, 1.f, 8.614f, 12.f, 225.f }, Of::BRASS },
        { { Solid::BOX, -1.99421484773155e-15f, -10.856000000000002f, 17.f, 1.f, 8.614f, 12.f, 270.f }, Of::BRASS },
        { { Solid::BOX, 7.67635121656116f, -7.676351216561163f, 17.f, 1.f, 8.614f, 12.f, 315.f }, Of::BRASS },
        { { Solid::CYLINDER, 9.f, 0.f, 17.f, 3.4f, 12.f }, Of::BRASS },
        { { Solid::CYLINDER, 4.5f, 7.794f, 17.f, 4.8f, 12.f }, Of::BRASS },
        { { Solid::CYLINDER, -4.5f, 7.794f, 17.f, 5.7f, 12.f }, Of::BRASS },
        { { Solid::CYLINDER, -9.f, 0.f, 17.f, 6.3f, 12.f }, Of::BRASS },
        { { Solid::CYLINDER, -4.5f, -7.794f, 17.f, 6.8f, 12.f }, Of::BRASS },
        { { Solid::CYLINDER, 4.5f, -7.794f, 17.f, 7.6f, 12.f }, Of::BRASS },
    };
    inline const Form LIST[] = {
        { "wreck0", wreck0, 21, 0, nullptr, 0, 0x7ffeull, false },
    };
}
namespace stepseq {
    enum { WRECK0 };
    inline const Part wreck0[] = {
        { { Solid::BOX, -27.f, 0.f, 0.f, 5.f, 41.f, 80.f }, Of::BEECH },
        { { Solid::BOX, 27.f, 0.f, 0.f, 5.f, 41.f, 80.f }, Of::BEECH },
        { { Solid::BOX, 0.f, -1.2f, 78.f, 74.f, 50.5f, 28.f }, Of::BEECH },
    };
    inline const Form LIST[] = {
        { "wreck0", wreck0, 3, 0, nullptr, 0, 0xdull, false },
    };
}
namespace sticks {
    enum { BEAD, WRECK0 };
    inline const Part bead[] = {
        { { Solid::SPHERE, 0.f, 0.f, -0.55f, 0.55f }, Of::BEECH },
    };
    inline const Part wreck0[] = {
        { { Solid::BOX, 1.f, -2.6f, 6.f, 9.f, 4.6f, 80.f }, Of::SPRING_STEEL },
        { { Solid::CYLINDER, 0.f, 0.f, 6.f, 1.8f, 86.f }, Of::SPRING_STEEL },
        { { Solid::BOX, 2.6f, 0.f, 84.f, 8.f, 24.f, 11.f }, Of::SPRING_STEEL },
    };
    inline const Form LIST[] = {
        { "bead", bead, 1 },
        { "wreck0", wreck0, 3, 0, nullptr, 0, 0xeull, false },
    };
}
namespace surdo {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 0.f, 0.f, 24.f, 51.6f, 51.6f, 55.f }.weighed(2367.2403299623584f), Of::ALUMINIUM },
        { Solid{ Solid::BOX, 0.f, 0.f, 23.38f, 51.92f, 51.92f, 3.f }.weighed(524.077181516378f), Of::CHROME },
        { Solid{ Solid::BOX, 0.f, 0.f, 23.2f, 54.32f, 54.32f, 56.6f }.weighed(1999.0198345036488f), Of::CHROME },
        { Solid{ Solid::BOX, 0.f, 0.f, 78.9f, 50.8f, 50.8f, 1.f }.weighed(170.25371297675883f), Of::CALFSKIN },
        { Solid{ Solid::BOX, 3.5f, 18.f, 86.57f, 6.4f, 40.4f, 6.4f }.weighed(227.40005827174446f), Of::MAPLE },
        { Solid{ Solid::BOX, -8.5f, 13.7f, 82.47f, 7.6f, 29.f, 7.6f }.weighed(185.62917007825217f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 6, 0, nullptr, 0, 0x7eull, false },
    };
}
namespace synth {
    enum { FOOTING, WRECK0 };
    inline const Part footing[] = {
        { { Solid::BOX, 0.f, 0.f, 0.f, 60.f, 38.f, 4.666666666666667f }, Of::BEECH },
    };
    inline const Part wreck0[] = {
        { { Solid::BOX, 0.f, 0.f, 4.666666666666667f, 60.f, 38.f, 4.666666666666667f }, Of::BEECH },
        { { Solid::BOX, 0.f, 0.f, 9.333333333333334f, 60.f, 38.f, 4.666666666666667f }, Of::BEECH },
    };
    inline const Form LIST[] = {
        { "footing", footing, 1 },
        { "wreck0", wreck0, 2, 0, nullptr, 0, 0x1ull, false },
    };
}
namespace tabla {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -15.5f, 0.f, 4.8f, 28.4f, 28.4f, 27.5f }.weighed(2432.9862183596942f), Of::COPPER },
        { Solid{ Solid::BOX, -15.5f, 0.f, 5.9f, 30.f, 30.f, 25.3f }.weighed(204.5030399143975f), Of::LEATHER },
        { Solid{ Solid::BOX, -15.5f, 0.f, 31.4f, 26.4f, 26.4f, 2.2f }.weighed(149.01188119747258f), Of::CALFSKIN },
        { Solid{ Solid::BOX, 14.5f, 0.f, 4.8f, 19.6f, 19.6f, 26.5f }.weighed(2323.7455218054934f), Of::ROSEWOOD },
        { Solid{ Solid::BOX, 14.5f, 0.f, 5.595f, 24.f, 24.f, 24.91f }.weighed(290.488440387986f), Of::LEATHER },
        { Solid{ Solid::BOX, 14.5f, 0.f, 30.5f, 16.6f, 16.6f, 2.f }.weighed(66.01728164945052f), Of::CALFSKIN },
        { Solid{ Solid::BOX, -15.5f, 8.f, 36.07f, 6.4f, 24.4f, 6.4f }.weighed(143.71089930140351f), Of::RUBBER },
        { Solid{ Solid::BOX, 14.5f, 9.35f, 35.28f, 5.f, 23.7f, 5.f }.weighed(113.37630895687107f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 8, 0, nullptr, 0, 0x1feull, false },
    };
}
namespace taiko {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 0.f, 0.f, 22.f, 56.f, 56.f, 60.f }.weighed(15090.174875275457f), Of::WALNUT },
        { Solid{ Solid::BOX, -29.4f, 0.f, 44.44f, 3.6f, 7.92f, 7.92f }.weighed(355.02516228079185f), Of::IRON },
        { Solid{ Solid::BOX, 29.4f, 0.f, 44.44f, 3.6f, 7.92f, 7.92f }.weighed(355.02516228079185f), Of::IRON },
        { Solid{ Solid::BOX, 0.f, 0.f, 21.7f, 50.4f, 50.4f, 4.2f }.weighed(875.5543327331252f), Of::CALFSKIN },
        { Solid{ Solid::BOX, 0.f, 0.f, 77.9f, 50.4f, 50.4f, 5.2f }.weighed(1018.5998427105187f), Of::CALFSKIN },
        { Solid{ Solid::BOX, -4.5f, 21.65f, 89.12f, 3.8f, 43.1f, 3.8f }.weighed(188.71735565673225f), Of::MAPLE },
        { Solid{ Solid::BOX, 4.5f, 21.65f, 89.12f, 3.8f, 43.1f, 3.8f }.weighed(188.71735565673225f), Of::MAPLE },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 7, 0, nullptr, 0, 0xfeull, false },
    };
}
namespace tambourine {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 0.f, 0.f, 16.f, 26.2f, 26.2f, 5.6f }.weighed(256.10778533259213f), Of::MAPLE },
        { Solid{ Solid::BOX, 0.f, 0.f, 20.9f, 26.f, 26.f, 1.4f }.weighed(47.63848268050492f), Of::CALFSKIN },
        { Solid{ Solid::BOX, -6.0933f, -1.66843f, 15.368f, 16.5866f, 26.06315f, 6.752f }.weighed(124.32488501833791f), Of::BRASS },
        { Solid{ Solid::BOX, 9.61405f, -0.58242f, 15.368f, 9.5451f, 23.89113f, 6.752f }.weighed(99.45990801467269f), Of::BRASS },
        { Solid{ Solid::BOX, 0.f, 8.2f, 25.55f, 5.6f, 24.f, 5.6f }.weighed(125.46452916935436f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 5, 0, nullptr, 0, 0x3eull, false },
    };
}
namespace tape {
    enum { FOOTING, WRECK0 };
    inline const Part footing[] = {
        { { Solid::BOX, 0.f, 0.f, 0.f, 10.9f, 14.1f, 2.6333333333333333f }, Of::BRASS },
    };
    inline const Part wreck0[] = {
        { { Solid::BOX, 0.f, 0.f, 2.6333333333333333f, 10.9f, 14.1f, 2.6333333333333333f }, Of::BRASS },
        { { Solid::BOX, 0.f, 0.f, 5.266666666666667f, 10.9f, 14.1f, 2.6333333333333333f }, Of::BRASS },
    };
    inline const Form LIST[] = {
        { "footing", footing, 1 },
        { "wreck0", wreck0, 2, 0, nullptr, 0, 0x1ull, false },
    };
}
namespace tapper {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 0.f, 0.f, 2.f, 1.6f, 1.6f, 76.7f }.weighed(1531.5456f), Of::IRON },
        { Solid{ Solid::BOX, 16.f, 0.f, 78.f, 33.4f, 1.4f, 1.4f }.weighed(29.866442773665085f), Of::MAPLE },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 2, 0, nullptr, 0, 0x6ull, false },
    };
}
namespace telephone {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 0.f, -6.45f, 78.6f, 15.2f, 8.f, 9.8f }.weighed(517.7645f), Of::BRASS },
        { Solid{ Solid::BOX, 0.f, 2.95f, 88.3f, 10.8f, 3.6f, 3.2f }.weighed(132.50005f), Of::CHROME },
        { Solid{ Solid::BOX, 0.f, 2.95f, 88.4744f, 25.3f, 5.8f, 19.2f }.weighed(186.94935f), Of::BLACK_LACQUER },
        { Solid{ Solid::BOX, -9.675f, 2.95f, 80.5f, 1.6f, 1.f, 22.7744f }.weighed(3.66435f), Of::RUBBER },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 0.f, 2.95f, 0.f, 14.f, 1.45f }.weighed(1064.8587f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.f, 2.95f, 0.f, 1.f, 76.f }.weighed(353.84386f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, 2.95f, 76.f, 20.f, 16.f, 2.f }.weighed(490.24f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 4, 0, nullptr, 0, 0x1eull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0xe0ull, false },
    };
}
namespace tenor_sax {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 7.71067f, 0.f, 83.25619f, 13.8f, 1.f, 1.f }.weighed(54.68884f), Of::BRASS },
        { Solid{ Solid::BOX, 1.31067f, 0.f, 75.20619f, 6.98492f, 6.98492f, 64.69381f }.weighed(603.30694f), Of::BRASS },
        { Solid{ Solid::BOX, 14.11067f, 0.f, 73.87098f, 8.992f, 8.992f, 16.65442f }.weighed(396.93621f), Of::BRASS },
        { Solid{ Solid::BOX, 16.3f, 0.f, 87.03636f, 19.77866f, 15.4f, 20.12893f }.weighed(428.93464f), Of::BRASS },
        { Solid{ Solid::BOX, -8.38933f, 0.f, 137.94852f, 23.30295f, 3.90295f, 13.68437f }.weighed(108.61052f), Of::BRASS },
        { Solid{ Solid::BOX, -22.13933f, 0.f, 144.64f, 8.1f, 3.42f, 2.72f }.weighed(42.4228f), Of::RUBBER },
        { Solid{ Solid::BOX, 14.11067f, 3.228f, 74.90619f, 8.512f, 7.056f, 14.584f }.weighed(123.93746f), Of::BRASS },
        { Solid{ Solid::BOX, 1.31067f, -1.97123f, 77.3062f, 3.3f, 5.94246f, 34.62853f }.weighed(107.9099f), Of::BRASS },
        { Solid{ Solid::BOX, 13.51567f, 4.50848f, 75.80619f, 6.59f, 2.2413f, 12.5f }.weighed(197.28116f), Of::BRASS },
        { Solid{ Solid::BOX, 0.66067f, 2.58208f, 113.5f, 4.5f, 2.23524f, 12.f }.weighed(140.35317f), Of::BRASS },
        { Solid{ Solid::BOX, -0.24212f, 2.82178f, 94.3f, 5.10373f, 2.67693f, 13.1f }.weighed(170.66035f), Of::BRASS },
        { Solid{ Solid::BOX, 4.02381f, 2.64104f, 78.5f, 3.6877f, 5.26755f, 16.7f }.weighed(216.54529f), Of::BRASS },
        { Solid{ Solid::BOX, 3.40223f, 1.29979f, 123.3f, 2.29511f, 3.87104f, 14.4f }.weighed(135.77637f), Of::BRASS },
        { Solid{ Solid::BOX, -1.61298f, -0.42136f, 98.25f, 2.7481f, 4.31111f, 21.35f }.weighed(185.41652f), Of::BRASS },
        { Solid{ Solid::BOX, 2.06067f, -2.25274f, 127.3f, 3.1f, 2.18297f, 9.8f }.weighed(75.12442f), Of::BRASS },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 6.0735f, 0.74993f, 0.f, 16.68833f, 1.45f }.weighed(1388.31806f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 6.0735f, 0.74993f, 0.f, 1.f, 24.f }.weighed(111.74017f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 3.69209f, -4.22504f, 23.f, 6.76283f, 11.94993f, 2.f }.weighed(51.35914f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 1.31067f, -9.2f, 24.f, 1.f, 94.55104f }.weighed(440.21454f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 1.31067f, -5.72225f, 118.00104f, 1.1f, 6.9555f, 1.1f }.weighed(33.99514f), Of::SPRING_STEEL },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 15, 0, nullptr, 0, 0xfffeull, false },
        { "holder", holder, 5, 0, nullptr, 0, 0x1f0000ull, false },
    };
}
namespace tenor_trombone {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 15.65f, 0.f, 145.f, 71.f, 2.f, 11.2f }.weighed(331.43027f), Of::BRASS },
        { Solid{ Solid::BOX, 21.1f, 0.f, 144.6f, 70.1f, 2.8f, 12.f }.weighed(358.02328f), Of::BRASS },
        { Solid{ Solid::BOX, -36.7f, 0.f, 153.6f, 38.9f, 3.2f, 20.6f }.weighed(389.06905f), Of::BRASS },
        { Solid{ Solid::BOX, -15.2325f, 0.f, 161.8f, 61.435f, 21.6f, 21.6f }.weighed(296.89985f), Of::BRASS },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, -16.65f, 0.f, 0.f, 19.27947f, 1.45f }.weighed(1753.71904f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, -16.65f, 0.f, 0.f, 1.f, 142.95f }.weighed(665.55237f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -16.65f, 0.f, 142.95f, 2.6f, 4.44f, 4.36f }.weighed(101.8613f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 4, 0, nullptr, 0, 0x1eull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0xe0ull, false },
    };
}
namespace the_drop {
    enum { PIANO };
    inline const Part piano[] = {
        { { Solid::BOX, -46.7f, -0.9f, 0.f, 53.4f, 149.f, 23.f }, Of::MAPLE_PLY },
        { { Solid::BOX, -8.f, -2.f, 0.f, 24.f, 146.f, 23.f }, Of::MAPLE_PLY },
        { { Solid::BOX, 16.f, -15.f, 0.f, 24.f, 120.f, 23.f }, Of::MAPLE_PLY },
        { { Solid::BOX, 44.f, -28.5f, 0.f, 32.f, 92.f, 23.f }, Of::MAPLE_PLY },
        { { Solid::BOX, 67.2f, -35.7f, 0.f, 14.5f, 69.5f, 23.f }, Of::MAPLE_PLY },
    };
    inline const Form LIST[] = {
        { "piano", piano, 5 },
    };
}
namespace timbales {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -20.6f, 0.f, 76.f, 36.4f, 36.4f, 16.5f }.weighed(1879.145028045531f), Of::BRASS },
        { Solid{ Solid::BOX, -20.6f, 0.f, 79.465f, 38.f, 38.f, 13.53f }.weighed(734.0446845722236f), Of::CHROME },
        { Solid{ Solid::BOX, -20.6f, 0.f, 92.4f, 35.6f, 35.6f, 1.f }.weighed(34.58953201862823f), Of::POLYESTER },
        { Solid{ Solid::BOX, 19.3f, 0.f, 76.f, 33.8f, 33.8f, 16.5f }.weighed(1741.675216709731f), Of::BRASS },
        { Solid{ Solid::BOX, 19.3f, 0.f, 79.465f, 35.4f, 35.4f, 13.53f }.weighed(711.1085449268976f), Of::CHROME },
        { Solid{ Solid::BOX, 19.3f, 0.f, 92.4f, 33.f, 33.f, 1.f }.weighed(29.721626347909478f), Of::POLYESTER },
        { Solid{ Solid::BOX, 0.f, -3.25f, 94.f, 11.f, 19.5f, 11.f }.weighed(913.5368363397301f), Of::IRON },
        { Solid{ Solid::BOX, -20.6f, 21.5f, 97.925f, 3.2f, 41.4f, 2.4f }.weighed(67.32360800011884f), Of::MAPLE },
        { Solid{ Solid::BOX, 19.3f, 21.5f, 97.925f, 3.2f, 41.4f, 2.4f }.weighed(67.32360800011884f), Of::MAPLE },
        { Solid{ Solid::BOX, 0.f, 11.5f, 107.8f, 3.2f, 28.4f, 2.4f }.weighed(54.929428079101854f), Of::MAPLE },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 10, 0, nullptr, 0, 0x7feull, false },
    };
}
namespace tine_piano {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -51.2f, -23.4f, 0.f, 4.f, 4.f, 64.9f }.weighed(690.7890252363668f), Of::IRON },
        { Solid{ Solid::BOX, -51.2f, 23.4f, 0.f, 4.f, 4.f, 64.9f }.weighed(690.7890252363668f), Of::IRON },
        { Solid{ Solid::BOX, 51.2f, -23.4f, 0.f, 4.f, 4.f, 64.9f }.weighed(690.7890252363668f), Of::IRON },
        { Solid{ Solid::BOX, 51.2f, 23.4f, 0.f, 4.f, 4.f, 64.9f }.weighed(690.7890252363668f), Of::IRON },
        { Solid{ Solid::BOX, 0.f, 13.f, 0.f, 8.4f, 23.f, 64.9f }.weighed(2381.1575107050103f), Of::IRON },
        { Solid{ Solid::BOX, -29.575f, 0.f, 20.6f, 55.95f, 59.f, 61.1f }.weighed(2633.7623580409345f), Of::BIRCH_PLY },
        { Solid{ Solid::BOX, 29.575f, 0.f, 20.6f, 55.95f, 59.f, 61.1f }.weighed(2633.7623580409345f), Of::BIRCH_PLY },
        { Solid{ Solid::BOX, 0.f, -7.85f, 65.2f, 115.f, 43.3f, 16.4f }.weighed(10445.642852676068f), Of::BIRCH_PLY },
        { Solid{ Solid::BOX, 0.f, 19.8f, 66.3f, 115.f, 20.f, 5.2f }.weighed(2779.9902067045696f), Of::BIRCH_PLY },
        { Solid{ Solid::BOX, 0.f, -9.f, 81.6f, 115.f, 41.f, 7.3f }.weighed(2644.4022965854274f), Of::BLACK_LACQUER },
        { Solid{ Solid::BOX, 0.f, -11.f, 66.8f, 105.5f, 32.4f, 14.25f }.weighed(8394.88863999999f), Of::ALUMINIUM },
        { Solid{ Solid::BOX, 0.f, 2.6f, 77.85f, 104.f, 2.3f, 2.1f }.weighed(354.13560000000143f), Of::MAPLE },
        { Solid{ Solid::BOX, -45.46979f, 2.70449f, 70.9f, 10.06042f, 48.40899f, 9.4f }.weighed(1064.52748576866f), Of::MAPLE },
        { Solid{ Solid::BOX, -35.25f, 4.05423f, 70.9f, 11.7f, 45.70952f, 9.4f }.weighed(1019.3241504762846f), Of::MAPLE },
        { Solid{ Solid::BOX, -25.42187f, 5.17335f, 70.9f, 10.84374f, 43.47127f, 9.4f }.weighed(921.1520703906936f), Of::MAPLE },
        { Solid{ Solid::BOX, -15.92396f, 6.10128f, 70.9f, 10.64791f, 41.61542f, 9.4f }.weighed(869.1939539627638f), Of::MAPLE },
        { Solid{ Solid::BOX, -6.42604f, 6.87066f, 70.9f, 10.45209f, 40.07665f, 9.4f }.weighed(821.2971109225327f), Of::MAPLE },
        { Solid{ Solid::BOX, 3.07188f, 7.5086f, 70.9f, 10.25624f, 38.80078f, 9.4f }.weighed(786.1796651326804f), Of::MAPLE },
        { Solid{ Solid::BOX, 12.56979f, 8.03754f, 70.9f, 10.06041f, 37.7429f, 9.4f }.weighed(752.2462247114381f), Of::MAPLE },
        { Solid{ Solid::BOX, 22.06771f, 8.47611f, 70.9f, 9.86458f, 36.86576f, 9.4f }.weighed(729.7974600117959f), Of::MAPLE },
        { Solid{ Solid::BOX, 31.87713f, 8.83975f, 70.9f, 10.29174f, 36.13848f, 9.4f }.weighed(709.1711461038285f), Of::MAPLE },
        { Solid{ Solid::BOX, 41.37504f, 9.14126f, 70.9f, 10.09592f, 35.53546f, 9.4f }.weighed(687.5352762014518f), Of::MAPLE },
        { Solid{ Solid::BOX, 48.175f, 9.39125f, 70.9f, 4.65f, 35.03547f, 9.4f }.weighed(297.3970151954127f), Of::MAPLE },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 23, 0, nullptr, 0, 0xfffffeull, false },
    };
}
namespace tonewheel_organ {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -55.3f, 0.f, 0.f, 8.6f, 69.7f, 65.f }.weighed(5352.283671538804f), Of::WALNUT },
        { Solid{ Solid::BOX, -55.3f, 0.775f, 68.4f, 9.4f, 72.65f, 27.45f }.weighed(8541.274800138373f), Of::WALNUT },
        { Solid{ Solid::BOX, 55.3f, 0.f, 0.f, 8.6f, 69.7f, 65.f }.weighed(5352.283671538797f), Of::WALNUT },
        { Solid{ Solid::BOX, 55.3f, 0.775f, 68.4f, 9.4f, 72.65f, 27.45f }.weighed(8541.274800138373f), Of::WALNUT },
        { Solid{ Solid::BOX, 0.f, -0.8f, 68.95f, 123.8f, 72.9f, 28.55f }.weighed(17086.516942604714f), Of::WALNUT },
        { Solid{ Solid::BOX, 0.f, 29.35f, 0.f, 104.f, 70.3f, 20.25f }.weighed(27741.544080000007f), Of::MAPLE },
        { Solid{ Solid::BOX, 0.f, 16.7f, 70.3f, 108.2f, 34.6f, 23.7f }.weighed(12156.718687800938f), Of::WALNUT },
        { Solid{ Solid::BOX, 0.f, -20.4f, 69.6f, 108.8f, 28.f, 12.6f }.weighed(40299.81419830724f), Of::IRON },
        { Solid{ Solid::BOX, -36.3625f, 5.40449f, 72.80162f, 23.275f, 57.20899f, 10.19838f }.weighed(1024.6583962551667f), Of::MAPLE },
        { Solid{ Solid::BOX, -27.78021f, 5.40449f, 72.80162f, 21.23958f, 57.20899f, 10.19838f }.weighed(957.804241055157f), Of::MAPLE },
        { Solid{ Solid::BOX, -18.5375f, 5.40449f, 72.80162f, 20.525f, 57.20899f, 10.19838f }.weighed(1024.6583962551667f), Of::MAPLE },
        { Solid{ Solid::BOX, -9.95521f, 5.40449f, 72.80162f, 18.48958f, 57.20899f, 10.19838f }.weighed(957.804241055157f), Of::MAPLE },
        { Solid{ Solid::BOX, -0.7125f, 5.40449f, 72.80162f, 17.775f, 57.20899f, 10.19838f }.weighed(1024.6583962551667f), Of::MAPLE },
        { Solid{ Solid::BOX, 7.86979f, 5.40449f, 72.80162f, 15.73958f, 57.20899f, 10.19838f }.weighed(957.804241055157f), Of::MAPLE },
        { Solid{ Solid::BOX, 17.1125f, 5.40449f, 72.80162f, 15.025f, 57.20899f, 10.19838f }.weighed(1024.6583962551667f), Of::MAPLE },
        { Solid{ Solid::BOX, 25.69479f, 5.40449f, 72.80162f, 12.98958f, 57.20899f, 10.19838f }.weighed(957.804241055157f), Of::MAPLE },
        { Solid{ Solid::BOX, 34.9375f, 5.40449f, 72.80162f, 12.275f, 57.20899f, 10.19838f }.weighed(1024.6583962551667f), Of::MAPLE },
        { Solid{ Solid::BOX, 43.51979f, 5.40449f, 72.80162f, 10.23958f, 57.20899f, 10.19838f }.weighed(957.804241055157f), Of::MAPLE },
        { Solid{ Solid::BOX, 49.2375f, 5.40449f, 72.80162f, 2.475f, 57.20899f, 8.59838f }.weighed(193.06111777585465f), Of::MAPLE },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 19, 0, nullptr, 0, 0xffffeull, false },
    };
}
namespace tongues {
    enum { WRECK0 };
    inline const Part wreck0[] = {
        { { Solid::BOX, 12.88f, 0.f, 2.f, 1.f, 10.219999999999999f, 6.4f, 0.f }, Of::BEECH },
        { { Solid::BOX, 9.107535341682734f, 9.107535341682732f, 2.f, 1.f, 10.219999999999999f, 6.4f, 45.f }, Of::BEECH },
        { { Solid::BOX, 7.886725386508955e-16f, 12.88f, 2.f, 1.f, 10.219999999999999f, 6.4f, 90.f }, Of::BEECH },
        { { Solid::BOX, -9.107535341682732f, 9.107535341682734f, 2.f, 1.f, 10.219999999999999f, 6.4f, 135.f }, Of::BEECH },
        { { Solid::BOX, -12.88f, 1.577345077301791e-15f, 2.f, 1.f, 10.219999999999999f, 6.4f, 180.f }, Of::BEECH },
        { { Solid::BOX, -9.107535341682734f, -9.107535341682732f, 2.f, 1.f, 10.219999999999999f, 6.4f, 225.f }, Of::BEECH },
        { { Solid::BOX, -2.366017615952686e-15f, -12.88f, 2.f, 1.f, 10.219999999999999f, 6.4f, 270.f }, Of::BEECH },
        { { Solid::BOX, 9.10753534168273f, -9.107535341682734f, 2.f, 1.f, 10.219999999999999f, 6.4f, 315.f }, Of::BEECH },
        { { Solid::CYLINDER, 0.f, 0.f, 8.f, 10.2f, 2.8f }, Of::BEECH },
        { { Solid::CYLINDER, 0.f, 0.f, 9.f, 1.8f, 5.f }, Of::BEECH },
    };
    inline const Form LIST[] = {
        { "wreck0", wreck0, 10, 0, nullptr, 0, 0xeull, false },
    };
}
namespace trombone {
    enum { WRECKBRASS, WRECK0 };
    inline const Part wreckbrass[] = {
        { { Solid::CYLINDER, 7.f, 0.f, 113.6f, 11.6f, 3.6f }, Of::BRASS },
        { { Solid::CYLINDER, 7.f, 0.f, 117.2f, 6.6f, 3.4f }, Of::BRASS },
        { { Solid::CYLINDER, 7.f, 0.f, 120.6f, 4.4f, 6.f }, Of::BRASS },
        { { Solid::CYLINDER, 7.f, 0.f, 126.6f, 2.6f, 43.f }, Of::BRASS },
        { { Solid::CYLINDER, -16.f, 0.f, 64.f, 1.3f, 78.f }, Of::BRASS },
        { { Solid::CYLINDER, -7.f, 0.f, 64.f, 1.3f, 106.f }, Of::BRASS },
        { { Solid::BOX, -11.5f, 0.f, 121.6f, 12.f, 7.f, 5.f }, Of::BRASS },
        { { Solid::BOX, -11.5f, 0.f, 132.6f, 11.6f, 3.4f, 7.f }, Of::BRASS },
        { { Solid::BOX, 0.f, 0.f, 154.f, 16.f, 2.8f, 24.f }, Of::BRASS },
        { { Solid::BOX, -4.6f, -2.2f, 157.f, 5.2f, 5.4f, 6.f }, Of::BRASS },
    };
    inline const Part wreck0[] = {
        { { Solid::BOX, -11.5f, 0.f, 58.6f, 11.6f, 3.4f, 9.f }, Of::BRASS },
        { { Solid::BOX, -11.5f, -6.6f, 122.f, 4.f, 14.6f, 4.f }, Of::BRASS },
        { { Solid::BOX, 7.5f, 17.f, 1.8f, 66.f, 0.9f, 140.4f }, Of::BRASS },
        { { Solid::BOX, -25.f, 0.f, 1.8f, 0.9f, 34.f, 140.4f }, Of::BRASS },
        { { Solid::BOX, 40.f, 0.f, 1.8f, 0.9f, 34.f, 140.4f }, Of::BRASS },
        { { Solid::BOX, -1.8f, 12.7f, 137.6f, 4.f, 4.6f, 6.f }, Of::BRASS },
        { { Solid::BOX, -1.8f, 0.f, 140.6f, 3.4f, 36.f, 3.4f }, Of::BRASS },
        { { Solid::CYLINDER, 41.6f, 13.f, 0.f, 1.1f, 147.f }, Of::BRASS },
        { { Solid::BOX, -9.f, -6.6f, 148.8f, 6.4f, 14.6f, 2.4f }, Of::BRASS },
        { { Solid::BOX, 36.f, -1.f, 150.f, 1.2f, 29.f, 2.f }, Of::BRASS },
        { { Solid::BOX, 38.8f, 13.f, 149.f, 8.8f, 6.f, 5.6f }, Of::BRASS },
        { { Solid::BOX, -16.f, 0.f, 140.6f, 9.4f, 9.4f, 21.4f }, Of::BRASS },
        { { Solid::BOX, -9.f, -6.6f, 162.8f, 6.4f, 14.6f, 2.4f }, Of::BRASS },
        { { Solid::BOX, -14.5f, -6.6f, 160.f, 6.f, 16.f, 10.8f }, Of::BRASS },
        { { Solid::BOX, 18.f, -14.f, 153.f, 21.f, 6.f, 21.f }, Of::BRASS },
        { { Solid::CYLINDER, -11.5f, -13.2f, 1.6f, 1.4f, 175.f }, Of::BRASS },
        { { Solid::BOX, 7.5f, -17.6f, 1.8f, 66.f, 2.f, 178.f }, Of::BRASS },
    };
    inline const Form LIST[] = {
        { "wreckbrass", wreckbrass, 10, 2, nullptr, 0, 0x3df80ull, false },
        { "wreck0", wreck0, 17, 0, nullptr, 0, 0xffc207eull, false },
    };
}
namespace trumpet {
    enum { WRECKHORN, HOLDER };
    inline const Part wreckhorn[] = {
        { Solid{ Solid::BOX, -19.98133f, 4.5f, 144.641f, 6.263f, 2.718f, 2.718f }.weighed(104.36489f), Of::BRASS },
        { Solid{ Solid::BOX, -4.51283f, 1.9f, 132.13374f, 2.2f, 2.2f, 16.4f }.weighed(134.90863f), Of::BRASS },
        { Solid{ Solid::BOX, -8.28809f, 2.815f, 135.03374f, 9.05052f, 3.33f, 4.7f }.weighed(29.40148f), Of::BRASS },
        { Solid{ Solid::BOX, -2.11283f, 1.9f, 132.13374f, 2.2f, 2.2f, 16.4f }.weighed(135.23308f), Of::BRASS },
        { Solid{ Solid::BOX, -2.11283f, 3.70069f, 135.23374f, 1.5f, 5.10139f, 4.3f }.weighed(14.27733f), Of::BRASS },
        { Solid{ Solid::BOX, 0.28717f, 1.9f, 132.13374f, 2.2f, 2.2f, 16.4f }.weighed(135.23308f), Of::BRASS },
        { Solid{ Solid::BOX, 6.53218f, 2.815f, 135.03374f, 13.99002f, 3.33f, 4.7f }.weighed(45.42758f), Of::BRASS },
        { Solid{ Solid::BOX, -0.28133f, 4.5f, 145.25f, 33.137f, 1.5f, 1.5f }.weighed(89.70585f), Of::BRASS },
        { Solid{ Solid::BOX, -8.71283f, 1.9f, 137.38374f, 0.5f, 5.2f, 8.61626f }.weighed(28.04293f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 4.48717f, 1.9f, 137.38374f, 0.5f, 5.2f, 8.61626f }.weighed(28.04293f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 18.53717f, 3.2f, 135.78374f, 6.5f, 4.6f, 11.21626f }.weighed(40.77852f), Of::BRASS },
        { Solid{ Solid::BOX, 8.28717f, 1.9f, 136.63374f, 16.f, 1.5f, 1.5f }.weighed(17.03352f), Of::BRASS },
        { Solid{ Solid::BOX, -13.06283f, 0.6f, 136.75124f, 18.365f, 3.865f, 9.88126f }.weighed(43.3741f), Of::BRASS },
        { Solid{ Solid::BOX, 6.35f, -0.7f, 139.8f, 46.92567f, 12.4f, 12.4f }.weighed(187.27763f), Of::BRASS },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, -2.11283f, 1.9f, 0.f, 16.94507f, 1.45f }.weighed(1422.17398f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, -2.11283f, 1.9f, 0.f, 1.f, 130.13374f }.weighed(605.88191f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -2.11283f, 1.9f, 130.13374f, 2.6f, 4.74f, 4.36f }.weighed(108.55994f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckhorn", wreckhorn, 14, 0, nullptr, 0, 0x7ffeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x38000ull, false },
    };
}
namespace tuba {
    enum { WRECKHORN, HOLDER };
    inline const Part wreckhorn[] = {
        { Solid{ Solid::BOX, -28.65f, 4.5f, 143.5f, 9.5f, 5.f, 5.f }.weighed(517.70597f), Of::BRASS },
        { Solid{ Solid::BOX, -21.15f, 4.5f, 144.97f, 7.56f, 2.06f, 2.06f }.weighed(14.76038f), Of::BRASS },
        { Solid{ Solid::BOX, -18.4f, 4.5f, 138.25f, 3.3f, 3.3f, 21.4f }.weighed(370.12949f), Of::BRASS },
        { Solid{ Solid::BOX, -19.9288f, 6.34f, 111.34564f, 5.1176f, 5.74f, 34.24197f }.weighed(354.67051f), Of::BRASS },
        { Solid{ Solid::BOX, -14.6f, 4.5f, 138.25f, 3.3f, 3.3f, 21.4f }.weighed(371.47134f), Of::BRASS },
        { Solid{ Solid::BOX, -16.1288f, 7.49f, 130.97013f, 5.1176f, 8.04f, 14.61747f }.weighed(138.00568f), Of::BRASS },
        { Solid{ Solid::BOX, -10.8f, 4.5f, 138.25f, 3.3f, 3.3f, 21.4f }.weighed(371.47134f), Of::BRASS },
        { Solid{ Solid::BOX, -9.2712f, 8.64f, 97.59063f, 5.1176f, 10.34f, 47.99697f }.weighed(539.87582f), Of::BRASS },
        { Solid{ Solid::BOX, -7.f, 4.5f, 138.25f, 3.3f, 3.3f, 21.4f }.weighed(371.47134f), Of::BRASS },
        { Solid{ Solid::BOX, -2.4136f, 9.79f, 101.79286f, 11.2328f, 12.64f, 43.79475f }.weighed(962.46771f), Of::BRASS },
        { Solid{ Solid::BOX, -3.8f, 2.25f, 84.91381f, 48.14f, 7.84f, 65.95619f }.weighed(2202.32886f), Of::BRASS },
        { Solid{ Solid::BOX, 18.6f, 0.f, 108.98381f, 43.f, 43.f, 79.f }.weighed(2001.54054f), Of::BRASS },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, -3.8f, 0.f, 0.f, 14.64806f, 1.45f }.weighed(1137.64965f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, -3.8f, 0.f, 0.f, 1.f, 82.91381f }.weighed(386.03346f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -3.8f, 0.f, 82.91381f, 2.6f, 5.84f, 4.36f }.weighed(133.12162f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckhorn", wreckhorn, 12, 0, nullptr, 0, 0x1ffeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0xe000ull, false },
    };
}
namespace tubular_bells {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -43.f, 0.f, 8.5f, 8.2f, 6.2f, 172.5f }.weighed(6513.124800000005f), Of::IRON },
        { Solid{ Solid::BOX, 43.f, 0.f, 8.5f, 8.2f, 6.2f, 172.5f }.weighed(6513.124800000005f), Of::IRON },
        { Solid{ Solid::BOX, 0.f, -10.f, 81.56f, 85.6f, 2.8f, 3.4f }.weighed(2152.6003200000014f), Of::IRON },
        { Solid{ Solid::BOX, 0.f, -2.2f, 153.6f, 94.f, 20.4f, 27.4f }.weighed(9462.022399999994f), Of::IRON },
        { Solid{ Solid::BOX, 34.f, 12.f, 8.5f, 16.f, 30.f, 160.5f }.weighed(3509.0637709256844f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -36.f, 4.4f, 15.f, 4.2f, 4.2f, 161.2f }.weighed(2891.6833562264364f), Of::BRASS },
        { Solid{ Solid::BOX, -32.4f, -4.4f, 20.18831f, 4.2f, 4.2f, 156.01169f }.weighed(2801.406686292612f), Of::BRASS },
        { Solid{ Solid::BOX, -28.8f, 4.4f, 25.20182f, 4.2f, 4.2f, 150.99818f }.weighed(2714.171464855368f), Of::BRASS },
        { Solid{ Solid::BOX, -25.2f, -4.4f, 30.04642f, 4.2f, 4.2f, 146.15358f }.weighed(2629.8752245888245f), Of::BRASS },
        { Solid{ Solid::BOX, -21.6f, 4.4f, 34.72781f, 4.2f, 4.2f, 141.47219f }.weighed(2548.418950322499f), Of::BRASS },
        { Solid{ Solid::BOX, -14.4f, 4.4f, 39.25148f, 4.2f, 4.2f, 136.94852f }.weighed(2469.7069627371748f), Of::BRASS },
        { Solid{ Solid::BOX, -10.8f, -4.4f, 43.62275f, 4.2f, 4.2f, 132.57725f }.weighed(2393.646805979013f), Of::BRASS },
        { Solid{ Solid::BOX, -7.2f, 4.4f, 47.84675f, 4.2f, 4.2f, 128.35325f }.weighed(2320.149139060042f), Of::BRASS },
        { Solid{ Solid::BOX, -3.6f, -4.4f, 51.92844f, 4.2f, 4.2f, 124.27156f }.weighed(2249.1276309173845f), Of::BRASS },
        { Solid{ Solid::BOX, 0.f, 4.4f, 55.87261f, 4.2f, 4.2f, 120.32739f }.weighed(2180.498859007952f), Of::BRASS },
        { Solid{ Solid::BOX, 3.6f, -4.4f, 59.68391f, 4.2f, 4.2f, 116.51609f }.weighed(2114.1822113195085f), Of::BRASS },
        { Solid{ Solid::BOX, 7.2f, 4.4f, 63.3668f, 4.2f, 4.2f, 112.8332f }.weighed(2050.099791683111f), Of::BRASS },
        { Solid{ Solid::BOX, 14.4f, 4.4f, 66.92562f, 4.2f, 4.2f, 109.27438f }.weighed(1988.176328275411f), Of::BRASS },
        { Solid{ Solid::BOX, 18.f, -4.4f, 70.36453f, 4.2f, 4.2f, 105.83547f }.weighed(1928.3390852037264f), Of::BRASS },
        { Solid{ Solid::BOX, 21.6f, 4.4f, 73.68759f, 4.2f, 4.2f, 102.51241f }.weighed(1870.5177770697628f), Of::BRASS },
        { Solid{ Solid::BOX, 25.2f, -4.4f, 76.8987f, 4.2f, 4.2f, 99.3013f }.weighed(1814.6444864116638f), Of::BRASS },
        { Solid{ Solid::BOX, 28.8f, 4.4f, 80.00162f, 4.2f, 4.2f, 96.19838f }.weighed(1760.6535839275457f), Of::BRASS },
        { Solid{ Solid::BOX, 36.f, 4.4f, 83.f, 4.2f, 4.2f, 93.2f }.weighed(1708.4816513867263f), Of::BRASS },
        { Solid{ Solid::BOX, 0.f, 0.f, 135.6f, 4.4f, 59.99707f, 35.f }.weighed(257.44346486518043f), Of::MAPLE },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 24, 0, nullptr, 0, 0x1fffffeull, false },
    };
}
namespace tuner {
    enum { WRECK0 };
    inline const Part wreck0[] = {
        { { Solid::CYLINDER, 0.f, 0.f, 6.f, 1.8f, 120.f }, Of::SPRING_STEEL },
        { { Solid::BOX, -3.f, -16.4f, 6.f, 8.6f, 2.8f, 124.f }, Of::SPRING_STEEL },
        { { Solid::BOX, -4.2f, 0.f, 36.f, 12.4f, 32.f, 94.f }, Of::SPRING_STEEL },
    };
    inline const Form LIST[] = {
        { "wreck0", wreck0, 3, 0, nullptr, 0, 0xdull, false },
    };
}
namespace twelve_string {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 20.27536f, 3.7f, 71.62191f, 13.12232f, 0.4f, 13.12232f }.weighed(0.001f), Of::SPRUCE },
        { Solid{ Solid::BOX, 25.80263f, 3.85801f, 61.61842f, 19.2f, 0.5f, 9.2f, 0.f, -12.f }.weighed(29.38848f), Of::CELLULOID },
        { Solid{ Solid::BOX, -11.94738f, -0.8f, 78.40705f, 36.23822f, 8.2f, 12.74603f }.weighed(499.41867f), Of::MAPLE },
        { Solid{ Solid::BOX, -7.54571f, 3.7f, 76.53792f, 45.02199f, 0.8f, 14.61307f }.weighed(144.06728f), Of::ROSEWOOD },
        { Solid{ Solid::BOX, -29.51236f, 4.2f, 86.36105f, 0.55f, 0.8f, 4.8f, 0.f, -12.f }.weighed(4.0128f), Of::BONE },
        { Solid{ Solid::BOX, -42.31853f, 3.55f, 84.35283f, 27.15555f, 3.7f, 14.95673f }.weighed(488.56188f), Of::MAPLE },
        { Solid{ Solid::BOX, 33.57816f, 4.44639f, 66.76479f, 7.01425f, 1.50721f, 17.18136f }.weighed(58.59067f), Of::ROSEWOOD },
        { Solid{ Solid::BOX, 3.60599f, 4.65f, 76.46213f, 66.8f, 0.819f, 2.0545f, 0.f, -12.f }.weighed(8.53562f), Of::BRONZE },
        { Solid{ Solid::BOX, 3.38868f, 4.65f, 75.73947f, 66.8f, 0.799f, 1.4417f, 0.f, -12.f }.weighed(5.49141f), Of::BRONZE },
        { Solid{ Solid::BOX, 3.17069f, 4.65f, 75.01192f, 66.8f, 0.776f, 0.8324f, 0.f, -12.f }.weighed(3.25826f), Of::BRONZE },
        { Solid{ Solid::BOX, 2.95302f, 4.65f, 73.99495f, 66.8f, 0.758f, 0.8179f, 0.f, -12.f }.weighed(1.83784f), Of::BRONZE },
        { Solid{ Solid::BOX, 2.73399f, 4.65f, 72.67728f, 66.8f, 0.736f, 1.4052f, 0.f, -12.f }.weighed(1.05868f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 2.51669f, 4.65f, 71.37038f, 66.8f, 0.725f, 1.987f, 0.f, -12.f }.weighed(0.51072f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 24.02425f, 6.5f, 74.63748f, 4.4f, 5.6f, 10.12f, 0.f, -12.f }.weighed(4.89654f), Of::CELLULOID },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 5.89291f, -0.5007f, 0.f, 14.f, 1.45f }.weighed(1064.8587f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 5.89291f, -0.5007f, 0.f, 1.f, 24.f }.weighed(111.74017f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 21.90462f, -1.45035f, 23.f, 34.02343f, 3.8993f, 2.f }.weighed(149.35798f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 37.91634f, -2.4f, 24.f, 1.f, 26.13081f }.weighed(121.66088f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 37.91634f, -2.4f, 50.13081f, 2.6f, 15.44f, 4.36f }.weighed(347.4781f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 14, 0, nullptr, 0, 0x7ffeull, false },
        { "holder", holder, 5, 0, nullptr, 0, 0xf8000ull, false },
    };
}
namespace ukulele {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 12.54259f, 1.125f, 73.25952f, 7.80959f, 0.4f, 7.80959f }.weighed(0.001f), Of::WALNUT },
        { Solid{ Solid::BOX, -8.51416f, -1.525f, 76.98388f, 24.25828f, 5.f, 8.89208f }.weighed(165.28944f), Of::WALNUT },
        { Solid{ Solid::BOX, -5.84871f, 1.3f, 75.85284f, 29.56962f, 0.65f, 10.02104f }.weighed(59.82162f), Of::ROSEWOOD },
        { Solid{ Solid::BOX, -20.22535f, 1.675f, 82.37601f, 0.4f, 0.6f, 3.5f, 0.f, -12.f }.weighed(1.596f), Of::BONE },
        { Solid{ Solid::BOX, -26.44067f, 1.225f, 80.51684f, 13.44825f, 3.3f, 10.22999f }.weighed(103.79669f), Of::WALNUT },
        { Solid{ Solid::BOX, 21.835f, 1.81903f, 69.82516f, 2.2f, 1.41194f, 10.5f, 0.f, -12.f }.weighed(21.68768f), Of::ROSEWOOD },
        { Solid{ Solid::BOX, 1.41688f, 2.05f, 75.26317f, 44.2f, 0.641f, 0.564f, 0.f, -12.f }.weighed(0.30666f), Of::NYLON },
        { Solid{ Solid::BOX, 1.17092f, 2.05f, 74.11092f, 44.2f, 0.631f, 0.554f, 0.f, -12.f }.weighed(0.24296f), Of::NYLON },
        { Solid{ Solid::BOX, 1.66284f, 2.05f, 76.16258f, 44.2f, 0.622f, 1.091f, 0.f, -12.f }.weighed(0.19214f), Of::NYLON },
        { Solid{ Solid::BOX, 0.92496f, 2.05f, 72.69408f, 44.2f, 0.616f, 1.085f, 0.f, -12.f }.weighed(0.16145f), Of::NYLON },
        { Solid{ Solid::BOX, 13.00794f, 3.825f, 74.78146f, 2.8f, 5.6f, 8.36f, 0.f, -12.f }.weighed(3.91454f), Of::LEATHER },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 1.08562f, -1.13858f, 0.f, 14.f, 1.45f }.weighed(1064.8587f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 1.08562f, -1.13858f, 0.f, 1.f, 24.f }.weighed(111.74017f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 11.89034f, -1.88179f, 23.f, 23.60944f, 3.48642f, 2.f }.weighed(100.84784f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 22.69506f, -2.625f, 24.f, 1.f, 37.06942f }.weighed(172.5893f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 22.69506f, -2.625f, 61.06942f, 2.6f, 10.19f, 4.36f }.weighed(230.2519f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 11, 0, nullptr, 0, 0xffeull, false },
        { "holder", holder, 5, 0, nullptr, 0, 0x1f000ull, false },
    };
}
namespace upright_bass {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 0.f, 2.83477f, 3.44773f, 4.2f, 6.13538f, 14.64633f }.weighed(210.26171f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, -16.12674f, 16.31136f, 67.2f, 15.54821f, 110.01976f }.weighed(2503.15834f), Of::MAPLE },
        { Solid{ Solid::BOX, 4.736f, -4.16255f, 64.43353f, 1.628f, 27.69661f, 5.47282f }.weighed(26.42042f), Of::SPRUCE },
        { Solid{ Solid::BOX, 0.f, 6.59991f, 19.18046f, 67.2f, 20.78378f, 110.66962f }.weighed(1755.97458f), Of::SPRUCE },
        { Solid{ Solid::BOX, 0.f, -8.92992f, 121.89087f, 9.6f, 22.45342f, 54.59153f }.weighed(1012.30241f), Of::MAPLE },
        { Solid{ Solid::BOX, 0.f, 0.84749f, 90.4025f, 9.8f, 29.816f, 87.28302f }.weighed(865.78407f), Of::EBONY },
        { Solid{ Solid::BOX, 0.f, -17.19359f, 173.63682f, 16.1f, 16.04663f, 31.57061f }.weighed(1924.01529f), Of::MAPLE },
        { Solid{ Solid::BOX, 0.f, 16.57028f, 69.23506f, 15.f, 17.29324f, 5.28429f }.weighed(226.77777f), Of::MAPLE },
        { Solid{ Solid::BOX, 0.f, 9.93225f, 17.80181f, 9.5f, 25.35664f, 35.59703f }.weighed(361.7481f), Of::EBONY },
        { Solid{ Solid::BOX, -2.72825f, 6.09398f, 52.66282f, 2.6535f, 36.36478f, 122.43939f }.weighed(49.54277f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -0.90942f, 6.36685f, 52.68282f, 1.01117f, 36.87052f, 122.39939f }.weighed(35.04654f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.90942f, 6.36685f, 52.70282f, 1.00117f, 36.83052f, 122.35939f }.weighed(22.96701f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 2.72825f, 6.09398f, 52.72282f, 2.6035f, 36.24478f, 122.31939f }.weighed(13.39636f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, 16.97204f, 96.64966f, 15.f, 4.20998f, 3.01845f }.weighed(5.30313f), Of::LEATHER },
    };
    inline const Part holder[] = {
        { Solid{ Solid::BOX, -14.f, -5.1771f, 0.f, 2.5f, 36.f, 2.5f }.weighed(330.34735f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 14.f, -5.1771f, 0.f, 2.5f, 36.f, 2.5f }.weighed(330.34735f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, 3.8229f, 0.f, 25.5f, 3.f, 2.5f }.weighed(262.76815f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, -21.70144f, 0.f, 25.5f, 3.f, 2.5f }.weighed(262.76815f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, 3.8229f, 2.5f, 5.f, 3.f, 1.1f }.weighed(18.15f), Of::RUBBER },
        { Solid{ Solid::BOX, 0.f, -21.70144f, 2.5f, 2.6f, 2.6f, 68.45939f }.weighed(646.07994f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -6.f, -21.70144f, 1.72f, 13.56f, 1.56f, 50.15076f }.weighed(211.93245f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 6.f, -21.70144f, 1.72f, 13.56f, 1.56f, 50.15076f }.weighed(211.93245f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, -21.70144f, 70.95939f, 15.f, 2.6f, 2.f }.weighed(130.20434f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, -19.69644f, 70.95939f, 15.f, 1.41f, 2.f }.weighed(46.53f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 14, 0, nullptr, 0, 0x7ffeull, false },
        { "holder", holder, 10, 0, nullptr, 0, 0x1ff8000ull, false },
    };
}
namespace upright_piano {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -73.3f, -0.5f, 0.f, 7.2f, 60.f, 118.5f }.weighed(13628.955858426736f), Of::WALNUT },
        { Solid{ Solid::BOX, 73.3f, -0.5f, 0.f, 7.2f, 60.f, 118.5f }.weighed(13628.95585842675f), Of::WALNUT },
        { Solid{ Solid::BOX, 0.f, -20.4f, 7.5f, 142.f, 1.f, 106.f }.weighed(6923.919999999998f), Of::SPRUCE },
        { Solid{ Solid::BOX, 0.f, -9.975f, 8.5f, 138.f, 19.95f, 108.5f }.weighed(109490.35199999998f), Of::CAST_IRON },
        { Solid{ Solid::BOX, 0.f, -10.15f, 118.4f, 153.f, 40.7f, 2.6f }.weighed(9876.180599999992f), Of::WALNUT },
        { Solid{ Solid::BOX, 0.f, 14.9f, 5.4f, 144.f, 19.8f, 61.1f }.weighed(15127.647015296214f), Of::WALNUT },
        { Solid{ Solid::BOX, 0.f, 16.2f, 66.9f, 145.f, 29.f, 23.8f }.weighed(14540.275657443504f), Of::WALNUT },
        { Solid{ Solid::BOX, -57.8625f, 10.70449f, 10.55f, 12.275f, 32.60899f, 95.75f }.weighed(593.6551551500452f), Of::MAPLE },
        { Solid{ Solid::BOX, -49.56782f, 10.70449f, 16.63276f, 11.4023f, 32.60899f, 89.66724f }.weighed(544.353091877274f), Of::MAPLE },
        { Solid{ Solid::BOX, -40.90647f, 10.70449f, 22.71552f, 11.26293f, 32.60899f, 83.58448f }.weighed(591.0092650516308f), Of::MAPLE },
        { Solid{ Solid::BOX, -32.61179f, 10.70449f, 28.79828f, 10.39023f, 32.60899f, 77.50172f }.weighed(537.0614457259362f), Of::MAPLE },
        { Solid{ Solid::BOX, -23.95043f, 10.70449f, 34.88103f, 10.25086f, 32.60899f, 71.41897f }.weighed(536.0317423105589f), Of::MAPLE },
        { Solid{ Solid::BOX, -15.65575f, 10.70449f, 40.96379f, 9.37816f, 32.60899f, 65.33621f }.weighed(506.82977761977236f), Of::MAPLE },
        { Solid{ Solid::BOX, -7.05f, 10.70449f, 47.04655f, 9.35f, 32.60899f, 59.25345f }.weighed(510.5535601855954f), Of::MAPLE },
        { Solid{ Solid::BOX, 1.42255f, 10.70449f, 53.12931f, 8.7411f, 32.60899f, 53.17069f }.weighed(465.8739582627022f), Of::MAPLE },
        { Solid{ Solid::BOX, 9.62457f, 10.70449f, 59.21207f, 9.79914f, 32.60899f, 47.08793f }.weighed(504.2266233661794f), Of::MAPLE },
        { Solid{ Solid::BOX, 18.37859f, 10.70449f, 65.29483f, 9.75317f, 32.60899f, 41.00517f }.weighed(472.3462740104005f), Of::MAPLE },
        { Solid{ Solid::BOX, 26.58061f, 10.70449f, 71.3f, 10.81121f, 32.60899f, 35.f }.weighed(519.5545297028439f), Of::MAPLE },
        { Solid{ Solid::BOX, 35.33462f, 10.70449f, 71.3f, 10.76524f, 32.60899f, 35.f }.weighed(489.62614344008034f), Of::MAPLE },
        { Solid{ Solid::BOX, 43.53664f, 10.70449f, 71.3f, 11.82328f, 32.60899f, 35.f }.weighed(538.6906554195739f), Of::MAPLE },
        { Solid{ Solid::BOX, 52.29066f, 10.70449f, 71.3f, 11.77731f, 32.60899f, 35.f }.weighed(510.52281863844837f), Of::MAPLE },
        { Solid{ Solid::BOX, 59.0375f, 10.70449f, 71.3f, 9.925f, 32.60899f, 35.f }.weighed(385.8366265002114f), Of::MAPLE },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 22, 0, nullptr, 0, 0x7ffffeull, false },
    };
}
namespace vibraphone {
    enum { WRECK0 };
    inline const Part wreck0[] = {
        { { Solid::BOX, -17.2f, 0.f, 0.f, 2.f, 30.f, 66.f }, Of::ALUMINIUM },
        { { Solid::BOX, 17.2f, 0.f, 0.f, 2.f, 30.f, 66.f }, Of::ALUMINIUM },
        { { Solid::BOX, 0.f, 19.6f, 66.f, 6.f, 4.f, 7.f }, Of::ALUMINIUM },
        { { Solid::CYLINDER, 21.6f, 0.f, 60.f, 2.8f, 14.f }, Of::ALUMINIUM },
        { { Solid::BOX, 0.f, 0.f, 66.f, 37.5f, 38.f, 14.2f }, Of::ALUMINIUM },
    };
    inline const Form LIST[] = {
        { "wreck0", wreck0, 5, 0, nullptr, 0, 0x3dull, false },
    };
}
namespace videosynth {
    enum { FOOTING, WRECK0 };
    inline const Part footing[] = {
        { { Solid::BOX, 0.f, 0.f, 0.f, 56.f, 34.f, 3.6666666666666665f }, Of::BEECH },
    };
    inline const Part wreck0[] = {
        { { Solid::BOX, 0.f, 0.f, 3.6666666666666665f, 56.f, 34.f, 3.6666666666666665f }, Of::BEECH },
        { { Solid::BOX, 0.f, 0.f, 7.333333333333333f, 56.f, 34.f, 3.6666666666666665f }, Of::BEECH },
    };
    inline const Form LIST[] = {
        { "footing", footing, 1 },
        { "wreck0", wreck0, 2, 0, nullptr, 0, 0x1ull, false },
    };
}
namespace viola {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 13.09335f, 0.f, 136.43017f, 41.f, 23.7f, 1.6f, 0.f, -6.f }.weighed(158.2462f), Of::MAPLE },
        { Solid{ Solid::BOX, 16.02042f, -1.74933f, 138.26395f, 0.60133f, 0.60133f, 7.06492f, 0.f, -6.f }.weighed(0.91582f), Of::SPRUCE },
        { Solid{ Solid::BOX, 13.66303f, 0.f, 141.63749f, 41.f, 23.7f, 2.028f, 0.f, -6.f }.weighed(94.63999f), Of::SPRUCE },
        { Solid{ Solid::BOX, -13.31818f, 0.f, 143.08875f, 17.568f, 3.9f, 3.93095f, 0.f, -6.f }.weighed(49.13329f), Of::MAPLE },
        { Solid{ Solid::BOX, -6.39693f, 0.f, 143.67978f, 31.f, 4.5f, 4.74225f, 0.f, -6.f }.weighed(72.60973f), Of::EBONY },
        { Solid{ Solid::BOX, -28.05791f, 0.f, 144.27281f, 12.5f, 6.3f, 4.68f, 0.f, -6.f }.weighed(57.61647f), Of::MAPLE },
        { Solid{ Solid::BOX, 15.93044f, 0.f, 145.05837f, 0.7f, 4.6f, 4.29f, 0.f, -6.f }.weighed(3.59126f), Of::MAPLE },
        { Solid{ Solid::BOX, 28.01381f, 0.f, 139.911f, 12.2f, 4.2f, 6.06763f, 0.f, -6.f }.weighed(25.02533f), Of::EBONY },
        { Solid{ Solid::BOX, 30.16552f, 4.265f, 137.10543f, 7.9f, 9.97f, 8.12f, 0.f, -6.f }.weighed(60.33333f), Of::EBONY },
        { Solid{ Solid::BOX, 0.42417f, 1.33188f, 143.1477f, 44.164f, 1.12425f, 5.42408f, 0.f, -6.f }.weighed(0.78032f), Of::GUT },
        { Solid{ Solid::BOX, 0.43142f, 0.44396f, 143.1477f, 44.164f, 0.50808f, 5.56274f, 0.f, -6.f }.weighed(0.46208f), Of::GUT },
        { Solid{ Solid::BOX, 0.43142f, -0.44396f, 143.1477f, 44.164f, 0.50808f, 5.56274f, 0.f, -6.f }.weighed(0.29573f), Of::GUT },
        { Solid{ Solid::BOX, 0.42417f, -1.33188f, 143.1477f, 44.164f, 1.12425f, 5.42408f, 0.f, -6.f }.weighed(0.50448f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 12.90497f, 0.f, 148.65799f, 1.6f, 75.9f, 4.f, 0.f, -6.f }.weighed(72.17846f), Of::MAPLE },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 7.30624f, 0.40684f, 0.f, 16.87394f, 1.45f }.weighed(1412.7421f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 7.30624f, 0.40684f, 0.f, 1.f, 24.f }.weighed(111.74017f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 15.8299f, 0.20342f, 23.f, 19.04732f, 2.40684f, 2.f }.weighed(79.3922f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 24.35356f, 0.f, 24.f, 1.f, 109.f }.weighed(507.48659f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 24.35356f, 0.f, 133.f, 1.6f, 26.34f, 8.9f }.weighed(405.98753f), Of::SPRING_STEEL },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 14, 0, nullptr, 0, 0x7ffeull, false },
        { "holder", holder, 5, 0, nullptr, 0, 0xf8000ull, false },
    };
}
namespace violin {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 25.15603f, 4.8f, 139.69771f, 5.5f, 5.9f, 0.6f, 0.f, -6.f }.weighed(21.8064f), Of::EBONY },
        { Solid{ Solid::BOX, -8.47434f, 0.f, 140.62009f, 21.f, 3.f, 2.f, 0.f, -6.f }.weighed(51.07725f), Of::MAPLE },
        { Solid{ Solid::BOX, -5.82079f, 0.f, 142.33512f, 26.f, 3.6f, 0.7f, 0.f, -6.f }.weighed(42.19488f), Of::EBONY },
        { Solid{ Solid::BOX, -18.71822f, 0.f, 145.37481f, 0.5f, 3.1f, 0.6f, 0.f, -6.f }.weighed(1.0416f), Of::EBONY },
        { Solid{ Solid::BOX, 13.89687f, 0.f, 140.55395f, 0.5f, 4.5f, 3.3f, 0.f, -6.f }.weighed(5.23462f), Of::MAPLE },
        { Solid{ Solid::BOX, 25.00431f, 0.f, 138.8788f, 9.f, 4.2f, 0.9f, 0.f, -6.f }.weighed(16.04534f), Of::EBONY },
        { Solid{ Solid::BOX, 14.01712f, 1.2f, 134.71777f, 0.6f, 0.6f, 5.78354f, 0.f, -6.f }.weighed(0.7132f), Of::SPRUCE },
        { Solid{ Solid::BOX, 3.25019f, 1.406f, 140.13434f, 44.3f, 0.718f, 2.65f, 0.f, -6.f }.weighed(0.34039f), Of::GUT },
        { Solid{ Solid::BOX, 3.25019f, 0.46867f, 140.13434f, 44.3f, 0.37267f, 2.65f, 0.f, -6.f }.weighed(0.27285f), Of::GUT },
        { Solid{ Solid::BOX, 3.25019f, -0.46867f, 140.13434f, 44.3f, 0.37267f, 2.65f, 0.f, -6.f }.weighed(0.19443f), Of::GUT },
        { Solid{ Solid::BOX, 3.25019f, -1.406f, 140.13434f, 44.3f, 0.718f, 2.65f, 0.f, -6.f }.weighed(0.19826f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -24.06377f, 0.f, 144.00861f, 10.75f, 5.6f, 3.4f, 0.f, -6.f }.weighed(75.16768f), Of::MAPLE },
        { Solid{ Solid::BOX, 10.58564f, 0.f, 143.66871f, 1.4f, 74.9f, 3.f, 0.f, -6.f }.weighed(57.98196f), Of::MAPLE },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 3.74388f, 0.2073f, 0.f, 16.31488f, 1.45f }.weighed(1339.99601f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 3.74388f, 0.2073f, 0.f, 1.f, 24.f }.weighed(111.74017f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 12.80013f, 0.10365f, 23.f, 20.1125f, 2.2073f, 2.f }.weighed(84.33443f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 21.85638f, 0.f, 24.f, 1.f, 105.30967f }.weighed(490.30501f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 21.85638f, 0.f, 129.30967f, 1.6f, 23.16f, 8.55f }.weighed(362.01286f), Of::SPRING_STEEL },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 13, 0, nullptr, 0, 0x3ffeull, false },
        { "holder", holder, 5, 0, nullptr, 0, 0x7c000ull, false },
    };
}
namespace whistle {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 0.f, -3.1f, 141.75f, 8.4f, 9.7f, 8.2f }.weighed(80.89884f), Of::MAPLE },
        { Solid{ Solid::BOX, 0.f, 4.8f, 143.95f, 7.2f, 3.9f, 3.8f }.weighed(11.54094f), Of::MAPLE },
        { Solid{ Solid::BOX, 0.f, 7.35f, 144.38f, 2.9f, 1.2f, 2.94f }.weighed(7.21561f), Of::RUBBER },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 0.f, 2.25f, 0.f, 16.99511f, 1.45f }.weighed(1428.83337f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.f, 2.25f, 0.f, 1.f, 140.f }.weighed(651.81764f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, 2.25f, 140.f, 8.2f, 1.2f, 2.f }.weighed(15.07488f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 3, 0, nullptr, 0, 0xeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x70ull, false },
    };
}
namespace wood_hoop_snare {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 0.f, -6.65f, 70.f, 35.6f, 35.6f, 0.08f }.weighed(95.55669f), Of::CALFSKIN },
        { Solid{ Solid::BOX, 0.f, 9.35f, 75.08f, 1.4f, 33.4f, 1.4f }.weighed(29.86644f), Of::MAPLE },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 0.f, 13.15f, 0.f, 1.95f, 57.f }.weighed(222.30412f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, -17.1473f, -16.55f, 0.f, 1.95f, 57.f }.weighed(222.30412f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 17.1473f, -16.55f, 0.f, 1.95f, 57.f }.weighed(222.30412f), Of::SPRING_STEEL },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 2, 0, nullptr, 0, 0x6ull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x38ull, false },
    };
}
namespace woodblock {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 0.f, -14.65f, 80.8f, 21.f, 7.4f, 3.72f }.weighed(368.24483f), Of::ROSEWOOD },
        { Solid{ Solid::BOX, 0.f, -14.65f, 84.42f, 21.f, 7.4f, 2.88f }.weighed(365.65048f), Of::ROSEWOOD },
        { Solid{ Solid::BOX, 0.f, 2.1f, 92.6f, 3.f, 32.5f, 3.f }.weighed(23.65838f), Of::BIRCH },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 0.f, -14.65f, 0.f, 14.f, 1.45f }.weighed(1064.8587f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.f, -14.65f, 0.f, 1.f, 78.f }.weighed(363.15554f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, -14.65f, 78.f, 21.f, 9.f, 2.f }.weighed(289.548f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 3, 0, nullptr, 0, 0xeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x70ull, false },
    };
}
namespace xylophone {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -67.6f, 0.f, 4.8f, 4.2f, 81.f, 86.4f }.weighed(5195.057400000003f), Of::IRON },
        { Solid{ Solid::BOX, 67.6f, 0.f, 4.8f, 4.2f, 41.f, 86.4f }.weighed(3943.417400000004f), Of::IRON },
        { Solid{ Solid::BOX, 0.f, 0.f, 80.3f, 133.f, 80.f, 6.4f }.weighed(1894.5331199999946f), Of::WALNUT },
        { Solid{ Solid::BOX, 0.f, 0.31674f, 83.5f, 136.6f, 61.41451f, 7.63837f }.weighed(904.7002058971229f), Of::WALNUT },
        { Solid{ Solid::BOX, -59.22f, 0.40817f, 61.84586f, 11.36f, 73.38365f, 31.24833f }.weighed(2041.4957938026964f), Of::ROSEWOOD },
        { Solid{ Solid::BOX, -47.88f, 0.37286f, 66.91136f, 13.88f, 67.13933f, 26.15957f }.weighed(1719.422380555523f), Of::ROSEWOOD },
        { Solid{ Solid::BOX, -36.54f, -0.34061f, 71.80002f, 11.36f, 61.43518f, 21.25347f }.weighed(1454.5766320180483f), Of::ROSEWOOD },
        { Solid{ Solid::BOX, -23.94f, 0.31114f, 74.12293f, 11.36f, 56.22448f, 18.90149f }.weighed(1236.0356214518106f), Of::ROSEWOOD },
        { Solid{ Solid::BOX, -12.6f, 0.28423f, 76.65568f, 13.88f, 51.46453f, 16.34548f }.weighed(1055.0488888829204f), Of::ROSEWOOD },
        { Solid{ Solid::BOX, -1.26f, -0.25964f, 79.10001f, 11.36f, 47.11635f, 13.88371f }.weighed(904.5974046414522f), Of::ROSEWOOD },
        { Solid{ Solid::BOX, 11.34f, 0.23718f, 80.26146f, 11.36f, 43.14431f, 12.69319f }.weighed(779.0429100633046f), Of::ROSEWOOD },
        { Solid{ Solid::BOX, 22.68f, 0.21666f, 81.52784f, 13.88f, 39.51587f, 11.40355f }.weighed(673.8490405359662f), Of::ROSEWOOD },
        { Solid{ Solid::BOX, 34.02f, -0.19792f, 82.75f, 11.36f, 36.20132f, 10.16395f }.weighed(585.3594682457078f), Of::ROSEWOOD },
        { Solid{ Solid::BOX, 46.62f, 0.1808f, 83.33073f, 11.36f, 33.17349f, 9.55415f }.weighed(510.6213438747982f), Of::ROSEWOOD },
        { Solid{ Solid::BOX, 57.96f, 0.16516f, 83.96392f, 13.88f, 30.40759f, 8.89771f }.weighed(447.24473111987754f), Of::ROSEWOOD },
        { Solid{ Solid::BOX, -26.f, 30.75f, 94.7f, 3.f, 36.5f, 3.f }.weighed(31.648404392261f), Of::BIRCH },
        { Solid{ Solid::BOX, 26.f, 30.75f, 94.7f, 3.f, 36.5f, 3.f }.weighed(31.648404392261f), Of::BIRCH },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 17, 0, nullptr, 0, 0x3fffeull, false },
    };
}
} // namespace forms
} // namespace tabletop
} // namespace s88
