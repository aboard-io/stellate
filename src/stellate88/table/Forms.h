// written by tools/table-things.mjs from ui/table/things/*/thing.spl. Change those, and run it again
// the solids that things are for one another, and the bodies they are made of: forms::THING::NAME is its number, and LIST[that] the body itself (Bodies.h)
#pragma once
#include "Bodies.h"

namespace s88 {
namespace tabletop {
inline const Of accordion_of[] = { Of::BIRCH_PLY, Of::BLACK_LACQUER, Of::BLACK_LACQUER, Of::BLACK_LACQUER, Of::CARD, Of::BIRCH_PLY, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid accordion_parts[] = {
    Solid{ Solid::BOX, -14.6f, -0.175f, 55.f, 48.5f, 19.7f, 17.8f, 0.f, -90.f }.weighed(4529.15646f),
    Solid{ Solid::BOX, -14.6f, -0.625f, 101.8f, 2.4f, 17.6f, 17.8f, 0.f, -90.f }.weighed(477.64645f),
    Solid{ Solid::BOX, -14.6f, -0.625f, 54.3f, 2.4f, 17.6f, 17.8f, 0.f, -90.f }.weighed(477.64645f),
    Solid{ Solid::BOX, -8.3f, 7.9f, 55.f, 48.5f, 3.55f, 5.6f, 0.f, -90.f }.weighed(1160.69841f),
    Solid{ Solid::BOX, 2.1f, -0.175f, 58.25f, 42.f, 17.9f, 15.8f, 0.f, -90.f }.weighed(250.68406f),
    Solid{ Solid::BOX, 14.8f, 0.175f, 58.1f, 42.3f, 19.7f, 17.4f, 0.f, -90.f }.weighed(4001.25989f),
    Solid{ Solid::BOX, -14.80455f, 5.275f, 96.21f, 5.56f, 6.f, 16.40911f, 0.f, -90.f }.weighed(137.35923f),
    Solid{ Solid::BOX, -14.8858f, 5.275f, 90.57f, 6.068f, 6.f, 16.24661f, 0.f, -90.f }.weighed(136.16935f),
    Solid{ Solid::BOX, -14.96705f, 5.275f, 84.93f, 6.068f, 6.f, 16.08411f, 0.f, -90.f }.weighed(134.33877f),
    Solid{ Solid::BOX, -15.0483f, 5.275f, 79.29f, 6.068f, 6.f, 15.92161f, 0.f, -90.f }.weighed(133.14889f),
    Solid{ Solid::BOX, -15.12955f, 5.275f, 73.65f, 6.14834f, 6.f, 15.75911f, 0.f, -90.f }.weighed(130.99795f),
    Solid{ Solid::BOX, -15.2108f, 5.275f, 68.83167f, 5.48333f, 6.f, 15.59661f, 0.f, -90.f }.weighed(113.25254f),
    Solid{ Solid::BOX, -15.29205f, 5.275f, 63.34834f, 6.46166f, 6.f, 15.43411f, 0.f, -90.f }.weighed(127.65713f),
    Solid{ Solid::BOX, -15.3733f, 5.275f, 57.865f, 6.305f, 6.f, 15.27161f, 0.f, -90.f }.weighed(125.82655f),
    Solid{ Solid::BOX, -15.45455f, 4.485f, 56.73f, 1.8f, 4.42f, 15.10911f, 0.f, -90.f }.weighed(31.4269f),
    Solid{ Solid::CYLINDER, -6.5f, -0.175f, 0.f, 14.f, 1.45f }.weighed(1064.8587f),
    Solid{ Solid::CYLINDER, -6.5f, -0.175f, 0.f, 1.f, 53.06f }.weighed(247.03889f),
    Solid{ Solid::BOX, -6.5f, -0.175f, 53.06f, 30.f, 19.1f, 2.f }.weighed(877.836f),
};
inline const Of agogo_of[] = { Of::WALNUT, Of::SPRING_STEEL, Of::IRON, Of::IRON, Of::BEECH, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid agogo_parts[] = {
    Solid{ Solid::BOX, 0.75f, -11.85f, 70.f, 16.f, 16.6f, 21.5f }.weighed(562.52647f),
    Solid{ Solid::BOX, 0.444f, -19.8f, 88.3f, 15.388f, 13.9f, 4.2f }.weighed(187.45883f),
    Solid{ Solid::BOX, -6.05f, -5.3f, 84.7f, 9.6f, 18.5f, 9.6f }.weighed(315.6301f),
    Solid{ Solid::BOX, 6.95f, -6.15f, 87.4f, 7.8f, 14.8f, 7.8f }.weighed(198.0491f),
    Solid{ Solid::BOX, 1.75f, 13.45f, 98.1f, 1.8f, 26.6f, 1.8f }.weighed(28.41696f),
    Solid{ Solid::CYLINDER, 0.75f, -11.85f, 0.f, 14.f, 1.45f }.weighed(1064.8587f),
    Solid{ Solid::CYLINDER, 0.75f, -11.85f, 0.f, 1.f, 68.06f }.weighed(316.87649f),
    Solid{ Solid::BOX, 0.75f, -11.85f, 68.06f, 13.f, 14.1f, 2.f }.weighed(280.8156f),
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
inline const Of alto_sax_of[] = { Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::RUBBER, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid alto_sax_parts[] = {
    Solid{ Solid::BOX, 4.20162f, 0.f, 82.51128f, 16.25f, 5.85f, 11.05f }.weighed(174.29276f),
    Solid{ Solid::BOX, 4.20162f, 0.f, 96.97628f, 11.4f, 1.f, 1.f }.weighed(44.43469f),
    Solid{ Solid::BOX, -0.99838f, 0.f, 90.63628f, 5.21833f, 5.21833f, 45.36372f }.weighed(268.06999f),
    Solid{ Solid::BOX, 9.40162f, 0.f, 89.58488f, 6.828f, 6.828f, 11.99281f }.weighed(194.1143f),
    Solid{ Solid::BOX, 10.95f, 0.f, 98.82589f, 15.09675f, 12.f, 14.59016f }.weighed(191.16626f),
    Solid{ Solid::BOX, -6.24838f, 0.f, 134.48442f, 13.53116f, 3.03116f, 13.03116f }.weighed(56.90964f),
    Solid{ Solid::BOX, -14.99838f, 0.f, 144.72f, 7.f, 3.26f, 2.56f }.weighed(34.109f),
    Solid{ Solid::BOX, 9.40162f, 2.696f, 90.33628f, 6.384f, 5.992f, 10.49f }.weighed(92.65614f),
    Solid{ Solid::BOX, -0.99838f, -1.52958f, 92.73628f, 3.3f, 5.05916f, 23.80368f }.weighed(202.85707f),
    Solid{ Solid::BOX, 8.82662f, 3.59144f, 90.63628f, 5.85f, 2.39365f, 10.05f }.weighed(113.92732f),
    Solid{ Solid::BOX, -1.74838f, 2.15968f, 114.6f, 4.3f, 2.40834f, 10.4f }.weighed(97.32378f),
    Solid{ Solid::BOX, -2.40214f, 2.44207f, 100.6f, 4.63771f, 2.96266f, 10.8f }.weighed(106.65182f),
    Solid{ Solid::BOX, 1.29863f, 2.05114f, 91.65f, 3.70643f, 4.67656f, 10.65f }.weighed(121.1947f),
    Solid{ Solid::BOX, 0.85176f, 1.2255f, 120.4f, 2.61916f, 3.77492f, 13.5f }.weighed(107.04438f),
    Solid{ Solid::BOX, -3.33313f, -0.55906f, 105.2f, 2.65566f, 4.15436f, 15.8f }.weighed(124.25096f),
    Solid{ Solid::BOX, -0.22338f, -1.7924f, 124.5f, 3.05f, 2.20012f, 10.1f }.weighed(70.65431f),
    Solid{ Solid::CYLINDER, -0.99838f, -7.5f, 0.f, 17.68745f, 1.45f }.weighed(1522.97681f),
    Solid{ Solid::CYLINDER, -0.99838f, -7.5f, 0.f, 1.f, 116.4936f }.weighed(542.3756f),
    Solid{ Solid::BOX, -0.99838f, -4.87516f, 115.7436f, 1.5f, 5.24968f, 1.5f }.weighed(72.36021f),
    Solid{ Solid::BOX, -0.99838f, 0.f, 114.9936f, 4.90064f, 4.90064f, 3.f }.weighed(30.48438f),
};
inline const Of anvil_of[] = { Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL };
inline const Solid anvil_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 6.f, 2.4f, 171.f },
    { Solid::BOX, 0.f, -4.4f, 5.4f, 4.f, 5.f, 4.f },
    { Solid::BOX, -8.f, -0.8f, 6.f, 15.f, 7.4f, 19.f },
    { Solid::BOX, -2.6f, 0.f, 88.f, 6.f, 2.f, 88.f },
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
inline const Of bagpipe_trumpet_of[] = { Of::RUBBER, Of::LEATHER, Of::BRASS, Of::BRASS, Of::IRON, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BRASS };
inline const Solid bagpipe_trumpet_parts[] = {
    Solid{ Solid::BOX, -16.66283f, 2.45f, 143.6f, 7.f, 4.8f, 4.8f }.weighed(26.21188f),
    Solid{ Solid::BOX, -29.71283f, 2.45f, 139.5f, 19.5f, 13.f, 13.f }.weighed(107.51315f),
    Solid{ Solid::BOX, -30.49283f, 2.45f, 150.225f, 6.2634f, 1.9734f, 73.6f }.weighed(179.09529f),
    Solid{ Solid::BOX, -10.33133f, 2.45f, 144.641f, 6.263f, 2.718f, 2.718f }.weighed(104.36489f),
    Solid{ Solid::BOX, 7.53717f, -2.4f, 151.93374f, 8.1f, 8.f, 1.4f }.weighed(707.616f),
    Solid{ Solid::BOX, 5.13717f, -0.15f, 132.13374f, 2.2f, 2.2f, 20.5f }.weighed(134.90863f),
    Solid{ Solid::BOX, 1.36191f, 0.765f, 135.03374f, 9.05052f, 3.33f, 4.7f }.weighed(29.40148f),
    Solid{ Solid::BOX, 7.53717f, -0.15f, 132.13374f, 2.2f, 2.2f, 20.5f }.weighed(135.23308f),
    Solid{ Solid::BOX, 7.53717f, 1.65069f, 135.23374f, 1.5f, 5.10139f, 4.3f }.weighed(14.27733f),
    Solid{ Solid::BOX, 9.93717f, -0.15f, 132.13374f, 2.2f, 2.2f, 20.5f }.weighed(135.23308f),
    Solid{ Solid::BOX, 16.18218f, 0.765f, 135.03374f, 13.99002f, 3.33f, 4.7f }.weighed(45.42758f),
    Solid{ Solid::BOX, 9.36867f, 2.45f, 145.25f, 33.137f, 1.5f, 1.5f }.weighed(89.70585f),
    Solid{ Solid::BOX, 0.93717f, -0.15f, 137.38374f, 0.5f, 5.2f, 8.61626f }.weighed(28.04293f),
    Solid{ Solid::BOX, 14.13717f, -0.15f, 137.38374f, 0.5f, 5.2f, 8.61626f }.weighed(28.04293f),
    Solid{ Solid::BOX, 28.18717f, 1.15f, 135.78374f, 6.5f, 4.6f, 11.21626f }.weighed(40.77852f),
    Solid{ Solid::BOX, 17.93717f, -0.15f, 136.63374f, 16.f, 1.5f, 1.5f }.weighed(17.03352f),
    Solid{ Solid::BOX, -3.41283f, -1.45f, 136.75124f, 18.365f, 3.865f, 9.88126f }.weighed(43.3741f),
    Solid{ Solid::BOX, 16.f, -2.75f, 139.8f, 46.92567f, 12.4f, 12.4f }.weighed(187.27763f),
    Solid{ Solid::CYLINDER, 5.13717f, -0.15f, 0.f, 17.63151f, 1.45f }.weighed(1515.23082f),
    Solid{ Solid::CYLINDER, 5.13717f, -0.15f, 0.f, 1.f, 130.19374f }.weighed(606.16126f),
    Solid{ Solid::BOX, 5.13717f, -0.15f, 130.19374f, 2.6f, 4.32f, 4.36f }.weighed(99.18184f),
};
inline const Of ball_of[] = { Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH };
inline const Solid ball_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 0.f, 9.5f, 12.4f },
    { Solid::BOX, -13.f, 0.f, 0.f, 7.2f, 13.2f, 1.6f },
    { Solid::CYLINDER, -13.f, 0.f, 0.f, 0.9f, 58.5f },
    { Solid::CYLINDER, 0.f, 0.f, 12.f, 7.9f, 45.f },
    { Solid::BOX, -9.6f, 1.4f, 12.f, 9.f, 5.8f, 46.f },
};
inline const Of banjo_of[] = { Of::MAPLE, Of::CALFSKIN, Of::MAPLE, Of::EBONY, Of::BONE, Of::MAPLE, Of::MAPLE, Of::CHROME, Of::BRONZE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::NICKEL_SILVER, Of::BEECH };
inline const Solid banjo_parts[] = {
    { Solid::BOX, 31.05f, 0.f, 0.f, 29.94f, 29.94f, 7.4f },
    { Solid::BOX, 31.05f, 0.f, 7.075f, 27.94f, 27.94f, 0.25f },
    { Solid::BOX, -6.385f, 0.f, 1.5f, 47.43f, 4.715f, 5.6f },
    { Solid::BOX, -5.85f, 0.f, 7.1f, 48.48f, 4.715f, 0.75f },
    { Solid::BOX, -21.7f, -1.455f, 5.7f, 17.7f, 6.01f, 3.f },
    { Solid::BOX, -38.65f, 0.f, 5.7f, 18.2f, 10.8f, 3.5f },
    { Solid::BOX, 36.65f, 0.f, 7.1f, 0.8f, 5.8f, 1.8f },
    { Solid::BOX, 41.2455f, 6.435f, 4.3f, 12.009f, 17.07f, 4.2f },
    { Solid::BOX, 7.75f, -0.9825f, 8.222f, 75.8f, 0.709f, 0.806f },
    { Solid::BOX, 7.75f, -0.2015f, 8.231f, 75.8f, 0.641f, 0.788f },
    { Solid::BOX, 7.75f, 0.767f, 8.235f, 75.8f, 0.958f, 0.78f },
    { Solid::BOX, 7.75f, 1.7355f, 8.2375f, 75.8f, 1.278f, 0.775f },
    { Solid::BOX, 16.1f, -1.8564f, 8.1875f, 59.1f, 1.0362f, 0.825f },
    { Solid::BOX, 28.646f, -2.3f, 7.7f, 3.2f, 9.16f, 5.6f },
};
inline const Of baritone_of[] = { Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH };
inline const Solid baritone_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 28.f, 48.f, 13.f },
    { Solid::BOX, 1.8f, 0.f, 12.5f, 37.6f, 56.f, 47.f },
    { Solid::BOX, 20.f, 0.f, 32.f, 3.2f, 10.f, 8.f },
    { Solid::CYLINDER, 0.f, 0.f, 59.f, 14.f, 20.f },
    { Solid::BOX, 13.f, 0.f, 59.f, 9.f, 21.f, 15.f },
};
inline const Of baritone_sax_of[] = { Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::RUBBER, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid baritone_sax_parts[] = {
    Solid{ Solid::BOX, 12.26127f, 0.f, 40.93554f, 26.336f, 9.336f, 17.836f }.weighed(421.98784f),
    Solid{ Solid::BOX, 12.26127f, 0.f, 63.29354f, 18.f, 1.f, 1.f }.weighed(72.63362f),
    Solid{ Solid::BOX, 3.76127f, 0.f, 54.10354f, 8.48738f, 8.48738f, 85.79646f }.weighed(883.27833f),
    Solid{ Solid::BOX, 20.76127f, 0.f, 52.52934f, 10.724f, 10.724f, 22.2384f }.weighed(467.60012f),
    Solid{ Solid::BOX, 23.75f, 0.f, 70.55959f, 24.97745f, 19.f, 26.866f }.weighed(474.95604f),
    Solid{ Solid::BOX, -11.68873f, 0.f, 124.36066f, 36.05477f, 5.15477f, 24.93053f }.weighed(276.04353f),
    Solid{ Solid::BOX, -31.68873f, 0.f, 144.4f, 9.1f, 3.9f, 3.2f }.weighed(62.13858f),
    Solid{ Solid::BOX, 20.76127f, 3.676f, 53.80354f, 10.304f, 7.952f, 19.69f }.weighed(155.81535f),
    Solid{ Solid::BOX, 3.76127f, -2.34684f, 56.20354f, 3.3f, 6.69369f, 46.44602f }.weighed(374.20572f),
    Solid{ Solid::BOX, 20.58627f, 5.43614f, 55.72654f, 6.704f, 2.54605f, 16.154f }.weighed(185.31764f),
    Solid{ Solid::BOX, 3.21127f, 3.30663f, 107.073f, 4.754f, 2.50804f, 15.254f }.weighed(140.7332f),
    Solid{ Solid::BOX, 2.13851f, 3.73609f, 78.023f, 5.11969f, 3.37193f, 18.604f }.weighed(170.95481f),
    Solid{ Solid::BOX, 7.3365f, 2.82295f, 56.423f, 4.38416f, 5.12988f, 20.254f }.weighed(196.60651f),
    Solid{ Solid::BOX, 6.69062f, 1.4227f, 119.973f, 2.88237f, 4.02117f, 17.054f }.weighed(140.92056f),
    Solid{ Solid::BOX, 0.14737f, -0.28476f, 83.023f, 3.07077f, 4.5083f, 34.304f }.weighed(232.25213f),
    Solid{ Solid::BOX, 4.46127f, -2.89755f, 123.973f, 3.254f, 2.22759f, 11.054f }.weighed(84.43139f),
    Solid{ Solid::CYLINDER, 12.26127f, 0.f, 0.f, 6.f, 1.45f }.weighed(437.54547f),
    Solid{ Solid::CYLINDER, 12.26127f, 0.f, 0.f, 1.f, 38.99554f }.weighed(181.55701f),
    Solid{ Solid::CYLINDER, 12.26127f, 0.f, 38.99554f, 1.8f, 2.1f }.weighed(23.51294f),
};
inline const Of bass_clarinet_of[] = { Of::NICKEL_SILVER, Of::SILVER, Of::GRENADILLA, Of::GRENADILLA, Of::GRENADILLA, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::RUBBER, Of::SILVER, Of::SILVER, Of::SILVER, Of::SILVER, Of::SILVER, Of::SILVER, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid bass_clarinet_parts[] = {
    Solid{ Solid::BOX, 5.0336f, 0.f, 38.37964f, 12.f, 2.4f, 7.2f }.weighed(48.42817f),
    Solid{ Solid::BOX, 5.0336f, 0.f, 55.08964f, 10.6f, 1.f, 1.f }.weighed(41.98173f),
    Solid{ Solid::BOX, 0.2336f, 0.f, 44.37964f, 4.12f, 4.12f, 19.42036f }.weighed(196.26364f),
    Solid{ Solid::BOX, 0.2336f, 0.f, 63.8f, 4.12f, 4.12f, 28.6f }.weighed(282.10977f),
    Solid{ Solid::BOX, 0.2336f, 0.f, 92.4f, 4.12f, 4.12f, 45.1f }.weighed(436.41435f),
    Solid{ Solid::BOX, 9.8336f, 0.f, 43.67807f, 3.006f, 3.006f, 9.13114f }.weighed(60.31356f),
    Solid{ Solid::BOX, 11.6f, 0.f, 49.78795f, 14.9328f, 11.4f, 12.99523f }.weighed(105.67967f),
    Solid{ Solid::BOX, -5.4164f, 0.f, 135.29f, 15.72f, 4.42f, 13.98312f }.weighed(102.64979f),
    Solid{ Solid::BOX, -15.0664f, 0.f, 144.56f, 8.f, 3.58f, 2.88f }.weighed(46.38145f),
    Solid{ Solid::BOX, -0.5914f, 2.40375f, 104.122f, 4.306f, 2.3435f, 14.256f }.weighed(140.93932f),
    Solid{ Solid::BOX, -0.98029f, 2.35734f, 81.922f, 4.5918f, 2.70402f, 14.756f }.weighed(148.25266f),
    Solid{ Solid::BOX, 1.3336f, -2.31f, 127.99f, 3.62f, 2.02f, 2.82f }.weighed(40.23981f),
    Solid{ Solid::BOX, 0.72104f, 2.38529f, 47.588f, 4.54406f, 3.46231f, 21.524f }.weighed(228.96074f),
    Solid{ Solid::BOX, 2.38643f, 1.75406f, 95.756f, 2.49124f, 4.19422f, 32.488f }.weighed(237.63514f),
    Solid{ Solid::BOX, -2.17707f, -0.18097f, 69.239f, 2.7333f, 4.39953f, 34.022f }.weighed(276.31336f),
    Solid{ Solid::CYLINDER, 5.0336f, 0.f, 0.f, 6.58041f, 1.45f }.weighed(466.17359f),
    Solid{ Solid::CYLINDER, 5.0336f, 0.f, 0.f, 1.f, 36.43964f }.weighed(169.65714f),
    Solid{ Solid::CYLINDER, 5.0336f, 0.f, 36.43964f, 1.8f, 2.1f }.weighed(23.51294f),
};
inline const Of bass_viol_of[] = { Of::MAPLE, Of::MAPLE, Of::SPRUCE, Of::SPRUCE, Of::MAPLE, Of::ROSEWOOD, Of::MAPLE, Of::MAPLE, Of::ROSEWOOD, Of::GUT, Of::GUT, Of::GUT, Of::GUT, Of::GUT, Of::GUT, Of::MAPLE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid bass_viol_parts[] = {
    Solid{ Solid::BOX, -6.63859f, 0.f, 32.f, 69.f, 39.5f, 11.8f, 0.f, -90.f }.weighed(1020.66757f),
    Solid{ Solid::BOX, -12.63859f, 0.f, 32.f, 69.f, 39.5f, 0.2f, 0.f, -90.f }.weighed(0.001f),
    Solid{ Solid::BOX, -5.52906f, 2.944f, 60.39f, 1.012f, 1.012f, 14.41906f, 0.f, -90.f }.weighed(5.3011f),
    Solid{ Solid::BOX, 0.51141f, 0.f, 32.f, 69.f, 39.5f, 3.052f, 0.f, -90.f }.weighed(22.35234f),
    Solid{ Solid::BOX, -2.17581f, 0.f, 97.348f, 33.024f, 7.8f, 8.92558f, 0.f, -90.f }.weighed(361.49564f),
    Solid{ Solid::BOX, 0.64524f, 0.f, 78.95f, 51.4f, 8.2f, 11.61568f, 0.f, -90.f }.weighed(239.1477f),
    Solid{ Solid::BOX, -2.4286f, 0.f, 130.f, 18.f, 9.45f, 7.02f, 0.f, -90.f }.weighed(204.2495f),
    Solid{ Solid::BOX, 5.65712f, 0.f, 61.3f, 1.4f, 10.4f, 9.24f, 0.f, -90.f }.weighed(31.98499f),
    Solid{ Solid::BOX, -0.62982f, 0.f, 32.f, 19.2f, 8.3f, 12.01755f, 0.f, -90.f }.weighed(98.76567f),
    Solid{ Solid::BOX, 4.61726f, -2.7265f, 50.798f, 79.328f, 1.871f, 10.56371f, 0.f, -90.f }.weighed(5.32737f),
    Solid{ Solid::BOX, 4.72479f, -1.6359f, 50.824f, 79.276f, 1.1714f, 10.72675f, 0.f, -90.f }.weighed(2.93701f),
    Solid{ Solid::BOX, 4.77855f, -0.5453f, 50.824f, 79.276f, 0.5238f, 10.83427f, 0.f, -90.f }.weighed(1.64718f),
    Solid{ Solid::BOX, 4.77855f, 0.5453f, 50.824f, 79.276f, 0.5238f, 10.83427f, 0.f, -90.f }.weighed(1.01688f),
    Solid{ Solid::BOX, 4.72479f, 1.6359f, 50.824f, 79.276f, 1.1714f, 10.72675f, 0.f, -90.f }.weighed(0.5786f),
    Solid{ Solid::BOX, 4.61726f, 2.7265f, 50.824f, 79.276f, 1.819f, 10.51171f, 0.f, -90.f }.weighed(0.33296f),
    Solid{ Solid::BOX, 10.7386f, 0.f, 67.32f, 1.6f, 72.f, 4.f, 0.f, -90.f }.weighed(86.629f),
    Solid{ Solid::CYLINDER, -6.63859f, 0.f, 0.f, 14.f, 1.45f }.weighed(1064.8587f),
    Solid{ Solid::CYLINDER, -6.63859f, 0.f, 0.f, 1.f, 30.06f }.weighed(139.95456f),
    Solid{ Solid::BOX, -6.63859f, 0.f, 30.06f, 11.8f, 15.1f, 2.f }.weighed(272.97176f),
};
inline const Of bassoon_of[] = { Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid bassoon_parts[] = {
    Solid{ Solid::BOX, -26.03615f, -0.24095f, 43.98354f, 12.4f, 3.78866f, 6.2f, 0.f, -24.f }.weighed(270.64602f),
    Solid{ Solid::BOX, -10.69292f, -0.24095f, 52.77182f, 3.83727f, 3.83727f, 84.51858f, 0.f, -24.f }.weighed(355.42835f),
    Solid{ Solid::BOX, 4.32126f, -0.24095f, 49.60685f, 5.8f, 5.8f, 127.8f, 0.f, -24.f }.weighed(913.83555f),
    Solid{ Solid::BOX, -3.49862f, -0.24095f, 129.77356f, 28.22948f, 1.5f, 12.39248f, 0.f, -24.f }.weighed(39.96872f),
    Solid{ Solid::BOX, -11.11621f, 1.74055f, 62.75466f, 2.f, 2.91102f, 61.4f, 0.f, -24.f }.weighed(21.39546f),
    Solid{ Solid::BOX, -8.10854f, -0.62591f, 71.34199f, 4.05282f, 5.14031f, 62.f, 0.f, -24.f }.weighed(36.54817f),
    Solid{ Solid::BOX, -10.60163f, 1.22169f, 55.39304f, 13.25017f, 2.95993f, 56.25284f, 0.f, -24.f }.weighed(45.59216f),
    Solid{ Solid::BOX, 15.9325f, 1.6607f, 115.59605f, 2.52572f, 2.44113f, 29.68571f, 0.f, -24.f }.weighed(23.70048f),
    Solid{ Solid::CYLINDER, -2.53791f, -0.24095f, 0.f, 14.f, 1.45f }.weighed(1064.8587f),
    Solid{ Solid::CYLINDER, -2.53791f, -0.24095f, 0.f, 1.f, 86.99513f }.weighed(405.03543f),
    Solid{ Solid::BOX, -4.57f, -0.24095f, 86.64514f, 5.7845f, 5.7845f, 3.f, 0.f, -24.f }.weighed(36.89862f),
};
inline const Of bongo_of[] = { Of::CHROME, Of::MAPLE, Of::MAPLE, Of::CHROME, Of::CALFSKIN, Of::MAPLE, Of::CHROME, Of::CALFSKIN, Of::RUBBER, Of::RUBBER, Of::BEECH };
inline const Solid bongo_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 46.6f, 46.6f, 78.5f },
    { Solid::BOX, 0.f, 0.f, 78.29f, 5.f, 5.6f, 7.f },
    { Solid::BOX, -11.9f, 0.f, 72.f, 21.6f, 21.6f, 17.8f },
    { Solid::BOX, -11.9f, 0.f, 72.89f, 24.4f, 24.4f, 16.732f },
    { Solid::BOX, -11.9f, 0.f, 89.f, 22.4f, 22.4f, 1.6f },
    { Solid::BOX, 10.f, 0.f, 72.f, 17.8f, 17.8f, 17.8f },
    { Solid::BOX, 10.f, 0.f, 72.89f, 20.6f, 20.6f, 16.732f },
    { Solid::BOX, 10.f, 0.f, 89.f, 18.6f, 18.6f, 1.6f },
    { Solid::BOX, -11.9f, 11.f, 93.3f, 5.6f, 25.6f, 5.6f },
    { Solid::BOX, 10.f, 11.f, 93.6f, 5.f, 25.f, 5.f },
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
inline const Of bowed_cello_of[] = { Of::SPRING_STEEL, Of::MAPLE, Of::MAPLE, Of::SPRUCE, Of::SPRUCE, Of::MAPLE, Of::EBONY, Of::MAPLE, Of::MAPLE, Of::EBONY, Of::GUT, Of::GUT, Of::GUT, Of::SPRING_STEEL, Of::MAPLE, Of::BEECH };
inline const Solid bowed_cello_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 3.f, 3.f, 15.8f },
    { Solid::BOX, 0.f, 0.f, 15.8f, 43.2f, 12.f, 75.f },
    { Solid::BOX, 0.f, -7.4f, 15.8f, 43.2f, 2.8f, 75.f },
    { Solid::BOX, -3.2f, 0.02762f, 48.55f, 1.1f, 17.65524f, 1.1f },
    { Solid::BOX, 0.f, 7.45f, 15.8f, 43.2f, 3.5f, 75.f },
    { Solid::BOX, 0.f, 4.24541f, 87.1f, 6.5f, 8.49082f, 33.072f },
    { Solid::BOX, 0.f, 8.98283f, 61.3f, 6.3f, 11.44566f, 59.f },
    { Solid::BOX, 0.f, 2.36f, 119.8f, 11.2f, 8.32f, 20.4f },
    { Solid::BOX, 0.f, 13.20113f, 49.53f, 9.f, 10.12f, 1.54f },
    { Solid::BOX, 0.f, 6.25497f, 15.8f, 6.8f, 12.50994f, 22.f },
    { Solid::BOX, 1.747f, 11.15457f, 37.395f, 1.432f, 13.31913f, 82.51f },
    { Solid::BOX, 0.58233f, 11.31812f, 37.4f, 0.60733f, 13.63624f, 82.5f },
    { Solid::BOX, -0.58233f, 11.31812f, 37.4f, 0.60733f, 13.63624f, 82.5f },
    { Solid::BOX, -1.747f, 11.15457f, 37.4f, 1.422f, 13.30913f, 82.5f },
    { Solid::BOX, 0.f, 18.42698f, 55.755f, 72.9f, 4.f, 1.6f },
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
inline const Of celesta_of[] = { Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::BEECH };
inline const Solid celesta_parts[] = {
    { Solid::BOX, -39.6f, 0.f, 0.f, 2.8f, 52.f, 74.f },
    { Solid::BOX, -39.6f, -10.4f, 74.f, 2.8f, 31.2f, 20.f },
    { Solid::BOX, 39.6f, 0.f, 0.f, 2.8f, 52.f, 74.f },
    { Solid::BOX, 39.6f, -10.4f, 74.f, 2.8f, 31.2f, 20.f },
    { Solid::BOX, 0.f, 15.f, 73.3f, 82.f, 19.f, 3.f },
    { Solid::BOX, 0.f, -23.f, 84.6f, 82.f, 2.8f, 2.8f },
    { Solid::BOX, 0.f, -1.f, 84.9f, 82.f, 1.6f, 2.2f },
    { Solid::BOX, 0.f, -16.f, 89.f, 82.f, 1.f, 2.6f },
    { Solid::BOX, -32.35833f, 0.5f, 74.2f, 7.58333f, 43.f, 18.f },
    { Solid::BOX, -24.9625f, 0.82813f, 74.2f, 7.375f, 42.34375f, 18.f },
    { Solid::BOX, -18.125f, 1.15625f, 74.2f, 8.55f, 41.6875f, 18.f },
    { Solid::BOX, -10.625f, 1.48438f, 75.41945f, 8.55f, 41.03125f, 16.78055f },
    { Solid::BOX, -3.125f, 1.8125f, 75.8f, 8.55f, 40.375f, 16.4f },
    { Solid::BOX, 4.375f, 2.14063f, 75.8f, 8.55f, 39.71875f, 16.4f },
    { Solid::BOX, 11.39167f, 2.46875f, 75.8f, 7.58333f, 39.0625f, 16.4f },
    { Solid::BOX, 18.1625f, 2.79688f, 75.8f, 8.625f, 38.40625f, 16.4f },
    { Solid::BOX, 25.625f, 3.125f, 75.8f, 8.55f, 37.75f, 16.4f },
    { Solid::BOX, 32.5f, 3.45313f, 75.8f, 7.3f, 37.09375f, 16.4f },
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
inline const Of choristers_of[] = { Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH };
inline const Solid choristers_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 23.f, 96.f, 20.f },
    { Solid::BOX, 0.f, 0.f, 20.f, 14.f, 94.f, 43.f },
    { Solid::BOX, 0.f, -23.f, 63.f, 14.f, 46.f, 14.f },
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
    { Solid::BOX, 0.f, 0.f, 64.f, 121.f, 43.f, 1.4f },
    { Solid::BOX, -54.5f, -16.4f, 0.f, 4.f, 4.f, 64.f },
    { Solid::BOX, -54.5f, 16.4f, 0.f, 4.f, 4.f, 64.f },
    { Solid::BOX, 54.5f, -16.4f, 0.f, 4.f, 4.f, 64.f },
    { Solid::BOX, 54.5f, 16.4f, 0.f, 4.f, 4.f, 64.f },
    { Solid::BOX, 0.f, -8.95f, 64.f, 121.f, 25.1f, 13.05f },
    { Solid::BOX, -59.8f, 0.f, 64.f, 1.6f, 43.4f, 13.f },
    { Solid::BOX, 59.8f, 0.f, 64.f, 1.6f, 43.4f, 13.f },
    { Solid::BOX, 0.f, 20.375f, 65.2f, 119.f, 2.45f, 5.05f },
    { Solid::BOX, 0.05f, 11.2f, 65.4f, 117.9f, 16.f, 9.8f },
    { Solid::BOX, 5.3f, -1.2f, 66.15f, 103.f, 33.f, 2.15f },
    { Solid::BOX, 8.5605f, 1.29049f, 67.1f, 90.371f, 34.83699f, 6.7f },
    { Solid::BOX, 11.91176f, 2.51205f, 67.1f, 82.92353f, 32.39387f, 6.7f },
    { Solid::BOX, 16.63409f, 3.73361f, 67.1f, 73.61819f, 29.95075f, 6.7f },
    { Solid::BOX, 19.98535f, 4.95517f, 67.1f, 66.17071f, 27.50763f, 6.7f },
    { Solid::BOX, 24.70768f, 6.17673f, 67.1f, 56.86537f, 25.06452f, 6.7f },
    { Solid::BOX, 28.05895f, 7.39829f, 67.1f, 49.4179f, 22.6214f, 6.7f },
    { Solid::BOX, 32.78128f, 8.61985f, 67.1f, 40.11256f, 20.17828f, 6.7f },
    { Solid::BOX, 36.13254f, 9.84141f, 67.1f, 32.66508f, 17.73516f, 6.7f },
    { Solid::BOX, 40.85487f, 10.60449f, 67.1f, 23.35975f, 16.20899f, 6.7f },
    { Solid::BOX, 44.20614f, 10.60449f, 67.1f, 15.91227f, 16.20899f, 6.7f },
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
inline const Of closed_hat_of[] = { Of::BRONZE, Of::MAPLE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid closed_hat_parts[] = {
    Solid{ Solid::BOX, 0.f, -7.45f, 104.f, 35.6f, 35.6f, 2.6f }.weighed(1313.90453f),
    Solid{ Solid::BOX, 0.f, 8.55f, 111.6f, 1.4f, 33.4f, 1.4f }.weighed(29.86644f),
    Solid{ Solid::CYLINDER, 0.f, -7.45f, 0.f, 14.22966f, 1.45f }.weighed(1090.27744f),
    Solid{ Solid::CYLINDER, 0.f, -7.45f, 0.f, 1.f, 104.66f }.weighed(487.28025f),
    Solid{ Solid::CYLINDER, 0.f, -7.45f, 104.66f, 1.8f, 2.1f }.weighed(23.51294f),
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
inline const Of concert_vibraphone_of[] = { Of::IRON, Of::IRON, Of::IRON, Of::BLACK_LACQUER, Of::SPRING_STEEL, Of::ALUMINIUM, Of::ALUMINIUM, Of::ALUMINIUM, Of::ALUMINIUM, Of::ALUMINIUM, Of::ALUMINIUM, Of::ALUMINIUM, Of::ALUMINIUM, Of::ALUMINIUM, Of::ALUMINIUM, Of::BIRCH, Of::BIRCH, Of::BIRCH, Of::BIRCH, Of::BEECH };
inline const Solid concert_vibraphone_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 148.f, 75.f, 5.2f },
    { Solid::BOX, -73.9f, 0.f, 5.2f, 14.f, 77.f, 85.4f },
    { Solid::BOX, 71.4f, 0.f, 5.2f, 5.f, 42.5f, 85.4f },
    { Solid::BOX, 0.f, 0.f, 79.5f, 141.f, 75.f, 11.f },
    { Solid::BOX, 0.f, 15.5f, 1.f, 10.f, 30.f, 86.6f },
    { Solid::BOX, -61.32738f, 0.30833f, 36.89171f, 15.14524f, 75.78333f, 52.35829f },
    { Solid::BOX, -47.18452f, 0.30833f, 47.02273f, 18.06587f, 70.85f, 42.21061f },
    { Solid::BOX, -33.04167f, -0.30833f, 55.06372f, 14.70079f, 65.91667f, 34.15295f },
    { Solid::BOX, -17.32738f, 0.30833f, 61.44586f, 14.47857f, 60.98333f, 27.75414f },
    { Solid::BOX, -3.18452f, 0.30833f, 66.51136f, 17.39921f, 56.05f, 22.67197f },
    { Solid::BOX, 10.95833f, -0.30833f, 70.53186f, 14.03413f, 51.11667f, 18.63481f },
    { Solid::BOX, 26.69762f, 0.30833f, 73.72293f, 13.8619f, 46.18333f, 15.42707f },
    { Solid::BOX, 40.85714f, 0.30833f, 76.25568f, 16.97143f, 41.25f, 12.87765f },
    { Solid::BOX, 55.f, -0.30833f, 78.26593f, 13.82857f, 36.31667f, 10.85074f },
    { Solid::BOX, 66.f, 8.6f, 79.86146f, 4.4f, 14.8f, 9.23854f },
    { Solid::BOX, -46.f, 31.f, 94.2f, 4.f, 38.f, 4.f },
    { Solid::BOX, -15.33333f, 31.f, 94.2f, 4.f, 38.f, 4.f },
    { Solid::BOX, 15.33333f, 31.f, 94.2f, 4.f, 38.f, 4.f },
    { Solid::BOX, 46.f, 31.f, 94.2f, 4.f, 38.f, 4.f },
};
inline const Of conga_of[] = { Of::CHROME, Of::MAPLE, Of::CHROME, Of::CHROME, Of::CALFSKIN, Of::RUBBER, Of::RUBBER, Of::BEECH };
inline const Solid conga_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 37.2f, 37.2f, 21.2f },
    { Solid::BOX, 0.f, 0.f, 3.4f, 38.4f, 38.4f, 77.2f },
    { Solid::BOX, 0.f, 0.f, 19.96f, 39.2f, 39.2f, 41.04f },
    { Solid::BOX, 0.f, 0.f, 61.75f, 41.6f, 41.6f, 19.5f },
    { Solid::BOX, 0.f, 0.f, 79.f, 30.8f, 30.8f, 2.f },
    { Solid::BOX, -4.2f, 12.5f, 83.68f, 6.4f, 28.4f, 6.4f },
    { Solid::BOX, 4.2f, 12.5f, 83.68f, 6.4f, 28.4f, 6.4f },
};
inline const Of contrabassoon_of[] = { Of::NICKEL_SILVER, Of::CANE, Of::MAPLE, Of::NICKEL_SILVER, Of::MAPLE, Of::NICKEL_SILVER, Of::MAPLE, Of::NICKEL_SILVER, Of::MAPLE, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::BRASS, Of::SILVER, Of::SILVER, Of::SILVER, Of::SILVER, Of::SILVER, Of::SILVER, Of::SILVER, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid contrabassoon_parts[] = {
    Solid{ Solid::BOX, -14.85565f, -0.02705f, 149.14823f, 22.512f, 1.2f, 14.50341f }.weighed(28.06917f),
    Solid{ Solid::BOX, -27.981f, -0.02705f, 145.05001f, 6.83871f, 1.9f, 5.64822f }.weighed(46.45429f),
    Solid{ Solid::BOX, -4.19965f, -0.02705f, 45.39728f, 3.65845f, 3.65845f, 110.68695f }.weighed(402.66561f),
    Solid{ Solid::BOX, -0.39965f, -0.02705f, 40.5424f, 9.70977f, 2.10977f, 5.90977f }.weighed(45.31752f),
    Solid{ Solid::BOX, 3.40035f, -0.02705f, 45.39728f, 4.80186f, 4.80186f, 110.68695f }.weighed(619.50827f),
    Solid{ Solid::BOX, 7.20035f, -0.02705f, 154.45764f, 10.85318f, 3.25318f, 7.05318f }.weighed(71.4333f),
    Solid{ Solid::BOX, 11.00035f, -0.02705f, 45.39728f, 5.94527f, 5.94527f, 110.68695f }.weighed(836.35092f),
    Solid{ Solid::BOX, 14.80035f, -0.02705f, 39.39899f, 11.99659f, 4.39659f, 8.19659f }.weighed(97.54908f),
    Solid{ Solid::BOX, 18.60035f, -0.02705f, 45.39728f, 7.08868f, 7.08868f, 110.68695f }.weighed(1053.19358f),
    Solid{ Solid::BOX, 22.40035f, -0.02705f, 153.31423f, 13.14f, 5.54f, 9.34f }.weighed(123.66486f),
    Solid{ Solid::BOX, 7.20035f, -0.02705f, 57.89728f, 23.8f, 1.f, 1.f }.weighed(99.70661f),
    Solid{ Solid::BOX, 7.20035f, -0.02705f, 141.58423f, 23.8f, 1.f, 1.f }.weighed(99.70661f),
    Solid{ Solid::BOX, 26.20035f, -0.02705f, 131.48423f, 10.4f, 10.4f, 24.7f }.weighed(238.53467f),
    Solid{ Solid::BOX, -5.07465f, 1.7292f, 108.18423f, 4.05f, 2.19243f, 17.8f }.weighed(82.79045f),
    Solid{ Solid::BOX, -5.76595f, 1.73926f, 75.68423f, 4.26957f, 2.74293f, 22.8f }.weighed(99.01427f),
    Solid{ Solid::BOX, -3.12465f, -1.65445f, 130.18423f, 3.65f, 2.f, 2.8f }.weighed(17.30179f),
    Solid{ Solid::BOX, -2.40317f, 1.50287f, 56.28423f, 2.8892f, 4.29032f, 83.6f }.weighed(216.35021f),
    Solid{ Solid::BOX, 3.77828f, 2.42443f, 59.37228f, 4.21637f, 3.37108f, 75.85f }.weighed(238.92593f),
    Solid{ Solid::BOX, 10.12975f, 3.00309f, 52.63423f, 4.67346f, 2.78167f, 87.25f }.weighed(279.14496f),
    Solid{ Solid::BOX, 19.82448f, 3.40834f, 60.72228f, 4.78366f, 3.63743f, 78.9f }.weighed(310.95112f),
    Solid{ Solid::CYLINDER, 14.80035f, -0.02705f, 0.f, 7.2078f, 1.45f }.weighed(500.0901f),
    Solid{ Solid::CYLINDER, 14.80035f, -0.02705f, 0.f, 1.f, 36.82899f }.weighed(171.4699f),
    Solid{ Solid::CYLINDER, 14.80035f, -0.02705f, 36.82899f, 1.8f, 2.1f }.weighed(23.51294f),
};
inline const Of cornett_of[] = { Of::RUBBER, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::WALNUT };
inline const Solid cornett_parts[] = {
    Solid{ Solid::BOX, -28.05748f, 0.f, 143.6f, 7.f, 4.8f, 4.8f }.weighed(25.00237f),
    Solid{ Solid::BOX, -23.20748f, 0.f, 145.f, 3.3f, 2.f, 2.f }.weighed(3.23751f),
    Solid{ Solid::BOX, 0.62622f, 0.5f, 135.34038f, 46.7674f, 3.4f, 11.85962f }.weighed(82.76138f),
    Solid{ Solid::BOX, 26.91857f, 0.f, 131.68251f, 9.27781f, 2.6f, 6.04482f }.weighed(42.51997f),
    Solid{ Solid::CYLINDER, 3.60151f, 0.f, 0.f, 16.98579f, 1.45f }.weighed(1427.59148f),
    Solid{ Solid::CYLINDER, 3.60151f, 0.f, 0.f, 1.f, 139.97046f }.weighed(651.68011f),
    Solid{ Solid::BOX, 3.60151f, 0.f, 139.97046f, 2.6f, 4.32f, 4.36f }.weighed(99.18184f),
};
inline const Of cowbell_of[] = { Of::CAST_IRON, Of::CHROME, Of::IRON, Of::MAPLE, Of::BEECH };
inline const Solid cowbell_parts[] = {
    { Solid::BOX, 0.f, -11.135f, 0.f, 13.8f, 13.8f, 26.f },
    { Solid::BOX, 0.f, -10.735f, 21.8f, 4.2f, 3.8f, 6.8f },
    { Solid::BOX, 0.f, 1.015f, 20.8f, 14.f, 21.1f, 6.4f },
    { Solid::BOX, 0.f, 19.481f, 31.364f, 3.f, 31.f, 3.f },
};
inline const Of crash_of[] = { Of::BRONZE, Of::MAPLE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid crash_parts[] = {
    Solid{ Solid::BOX, 0.f, -6.2f, 104.f, 40.6f, 40.6f, 2.6f }.weighed(1708.89697f),
    Solid{ Solid::BOX, 0.f, 9.8f, 111.6f, 1.4f, 33.4f, 1.4f }.weighed(29.86644f),
    Solid{ Solid::CYLINDER, 0.f, -6.2f, 0.f, 14.50066f, 1.45f }.weighed(1120.80349f),
    Solid{ Solid::CYLINDER, 0.f, -6.2f, 0.f, 1.f, 104.66f }.weighed(487.28025f),
    Solid{ Solid::CYLINDER, 0.f, -6.2f, 104.66f, 1.8f, 2.1f }.weighed(23.51294f),
};
inline const Of crotales_of[] = { Of::IRON, Of::CHROME, Of::CHROME, Of::ALUMINIUM, Of::BRONZE, Of::BRONZE, Of::BRONZE, Of::BRONZE, Of::BRONZE, Of::BRONZE, Of::BRONZE, Of::BRONZE, Of::BRONZE, Of::BRONZE, Of::BRONZE, Of::BRONZE, Of::BRONZE, Of::BIRCH, Of::BIRCH, Of::BEECH };
inline const Solid crotales_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 147.26667f, 42.f, 3.6f },
    { Solid::BOX, -68.63333f, 0.f, 3.6f, 4.f, 4.f, 79.4f },
    { Solid::BOX, 68.63333f, 0.f, 3.6f, 4.f, 4.f, 79.4f },
    { Solid::BOX, 0.f, 0.f, 82.6f, 165.26667f, 16.f, 7.2f },
    { Solid::BOX, -72.1f, 0.05833f, 84.7f, 19.86667f, 26.68333f, 7.9f },
    { Solid::BOX, -58.65f, 0.05833f, 84.7f, 19.16667f, 26.21667f, 7.9f },
    { Solid::BOX, -42.45f, 6.8f, 84.7f, 24.9f, 12.26667f, 3.5f },
    { Solid::BOX, -26.775f, -0.05833f, 84.7f, 17.88333f, 25.28333f, 7.9f },
    { Solid::BOX, -14.725f, -0.05833f, 84.7f, 17.18333f, 24.81667f, 7.9f },
    { Solid::BOX, -3.14167f, -0.05833f, 84.7f, 16.48333f, 24.35f, 7.9f },
    { Solid::BOX, 13.53333f, 0.05833f, 84.7f, 15.66667f, 23.88333f, 7.9f },
    { Solid::BOX, 24.18333f, 0.05833f, 84.7f, 14.96667f, 23.41667f, 7.9f },
    { Solid::BOX, 36.88333f, 6.8f, 84.7f, 19.3f, 9.46667f, 3.5f },
    { Solid::BOX, 49.05833f, -0.05833f, 84.7f, 13.68333f, 22.48333f, 7.9f },
    { Solid::BOX, 58.30833f, -0.05833f, 84.7f, 12.98333f, 22.01667f, 7.9f },
    { Solid::BOX, 67.09167f, -0.05833f, 84.7f, 12.28333f, 21.55f, 7.9f },
    { Solid::BOX, 77.63333f, 6.8f, 84.7f, 7.6f, 7.6f, 3.5f },
    { Solid::BOX, -22.f, 28.5f, 98.f, 2.f, 31.f, 2.f },
    { Solid::BOX, 22.f, 28.5f, 98.f, 2.f, 31.f, 2.f },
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
    { Solid::BOX, 0.f, 0.f, 0.f, 41.44f, 36.752f, 23.17739f },
    { Solid::BOX, 0.f, 0.f, 15.2f, 64.f, 45.6f, 45.6f },
    { Solid::BOX, 0.f, 0.f, 13.4f, 61.44f, 49.2f, 49.2f },
    { Solid::BOX, -32.f, 0.f, 17.f, 3.6f, 42.f, 42.f },
    { Solid::BOX, 32.f, 0.f, 17.1f, 3.4f, 41.8f, 41.8f },
    { Solid::BOX, -39.52f, 0.f, 0.8f, 6.4f, 6.4f, 40.4f },
    { Solid::BOX, 38.435f, 0.f, 2.f, 2.f, 2.f, 37.f },
};
inline const Of double_bass_of[] = { Of::SPRING_STEEL, Of::MAPLE, Of::MAPLE, Of::SPRUCE, Of::SPRUCE, Of::MAPLE, Of::EBONY, Of::MAPLE, Of::MAPLE, Of::EBONY, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::MAPLE, Of::BEECH };
inline const Solid double_bass_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 4.2f, 4.2f, 14.2f },
    { Solid::BOX, 0.f, 0.f, 14.2f, 67.2f, 20.7f, 111.f },
    { Solid::BOX, 0.f, -11.65f, 14.2f, 67.2f, 2.6f, 111.f },
    { Solid::BOX, -4.736f, 0.92f, 63.11f, 1.628f, 27.74f, 1.628f },
    { Solid::BOX, 0.f, 12.6f, 14.2f, 67.2f, 5.388f, 111.f },
    { Solid::BOX, 0.f, 7.61355f, 119.312f, 9.6f, 15.2271f, 52.988f },
    { Solid::BOX, 0.f, 15.18836f, 86.65f, 9.8f, 18.07872f, 85.6f },
    { Solid::BOX, 0.f, 5.03f, 171.7f, 16.1f, 11.96f, 30.2f },
    { Solid::BOX, 0.f, 22.10619f, 64.23f, 15.f, 17.05f, 2.94f },
    { Solid::BOX, 0.f, 10.48399f, 14.2f, 9.5f, 20.96799f, 33.f },
    { Solid::BOX, 2.72825f, 18.9756f, 46.631f, 2.6535f, 21.70119f, 125.194f },
    { Solid::BOX, 0.90942f, 19.25115f, 46.651f, 1.01117f, 22.2123f, 125.154f },
    { Solid::BOX, -0.90942f, 19.25115f, 46.656f, 1.00117f, 22.2023f, 125.144f },
    { Solid::BOX, -2.72825f, 18.9756f, 46.656f, 2.6035f, 21.65119f, 125.144f },
    { Solid::BOX, 0.f, 29.8721f, 74.44f, 73.9f, 4.f, 1.6f },
};
inline const Of drumgrid_of[] = { Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH };
inline const Solid drumgrid_parts[] = {
    { Solid::BOX, 0.f, -1.2f, 78.f, 74.f, 50.5f, 28.f },
    { Solid::BOX, 0.f, -3.f, 61.f, 54.f, 5.f, 6.f },
    { Solid::BOX, -27.f, 0.f, 0.f, 5.f, 41.f, 80.f },
    { Solid::BOX, 27.f, 0.f, 0.f, 5.f, 41.f, 80.f },
};
inline const Of dulcimer_of[] = { Of::WALNUT, Of::ROSEWOOD, Of::MAPLE, Of::MAPLE, Of::BRONZE, Of::BRONZE, Of::BRONZE, Of::BRONZE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::MAPLE, Of::MAPLE, Of::BEECH };
inline const Solid dulcimer_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 102.f, 43.f, 12.3f },
    { Solid::BOX, -3.5f, 4.5f, 12.1f, 35.8f, 7.8f, 0.5f },
    { Solid::BOX, -5.5f, -0.5f, 12.2f, 1.6f, 34.f, 2.8f },
    { Solid::BOX, 22.5f, 7.9f, 12.2f, 1.6f, 19.8f, 2.8f },
    { Solid::BOX, 0.f, 16.77f, 13.362f, 89.629f, 0.836f, 1.776f },
    { Solid::BOX, 0.f, 13.72091f, 13.3645f, 85.651f, 0.831f, 1.771f },
    { Solid::BOX, 0.f, 10.67182f, 13.367f, 81.673f, 0.826f, 1.766f },
    { Solid::BOX, 0.f, 7.62273f, 13.3695f, 77.695f, 0.821f, 1.761f },
    { Solid::BOX, 0.f, 4.57364f, 13.3745f, 73.717f, 0.811f, 1.751f },
    { Solid::BOX, 0.f, 1.52455f, 13.376f, 69.739f, 0.808f, 1.748f },
    { Solid::BOX, 0.f, -1.52455f, 13.3775f, 65.761f, 0.805f, 1.745f },
    { Solid::BOX, 0.f, -4.57364f, 13.3785f, 61.783f, 0.803f, 1.743f },
    { Solid::BOX, 0.f, -7.62273f, 13.3795f, 57.805f, 0.801f, 1.741f },
    { Solid::BOX, 0.f, -10.67182f, 13.381f, 53.827f, 0.798f, 1.738f },
    { Solid::BOX, 0.f, -13.72091f, 13.382f, 49.849f, 0.796f, 1.736f },
    { Solid::BOX, 0.f, -16.77f, 13.3835f, 45.871f, 0.793f, 1.733f },
    { Solid::BOX, -16.f, 39.f, 20.7f, 2.8f, 26.f, 3.2f },
    { Solid::BOX, 16.f, 39.f, 20.7f, 2.8f, 26.f, 3.2f },
};
inline const Of electric_guitar_of[] = { Of::WALNUT, Of::IVORY_SUBSTITUTE, Of::IRON, Of::MAPLE, Of::ROSEWOOD, Of::BONE, Of::MAPLE, Of::CHROME, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::CELLULOID, Of::BEECH };
inline const Solid electric_guitar_parts[] = {
    { Solid::BOX, 24.95f, 0.f, 0.f, 45.8f, 32.4f, 4.4f },
    { Solid::BOX, 24.95f, 2.f, 4.15f, 28.4f, 21.4f, 2.2f },
    { Solid::BOX, 25.75f, 0.f, 4.47242f, 12.8f, 7.f, 1.22713f },
    { Solid::BOX, -10.95f, 0.f, 0.9f, 36.9f, 5.534f, 3.2f },
    { Solid::BOX, -5.6f, 0.f, 4.1f, 47.58f, 5.534f, 0.8f },
    { Solid::BOX, -29.35f, 0.f, 4.75f, 0.45f, 4.28f, 0.7f },
    { Solid::BOX, -38.6f, -1.32f, 2.85f, 20.f, 13.3f, 3.6f },
    { Solid::BOX, 35.81f, 0.f, 4.1755f, 3.6f, 7.6f, 1.6745f },
    { Solid::BOX, 4.2f, -2.224f, 5.2415f, 67.3f, 1.341f, 0.617f },
    { Solid::BOX, 4.2f, -1.3344f, 5.2545f, 67.3f, 0.9054f, 0.591f },
    { Solid::BOX, 4.2f, -0.4448f, 5.267f, 67.3f, 0.4708f, 0.566f },
    { Solid::BOX, 4.2f, 0.4448f, 5.2785f, 67.3f, 0.4478f, 0.543f },
    { Solid::BOX, 4.2f, 1.3344f, 5.2835f, 67.3f, 0.8474f, 0.533f },
    { Solid::BOX, 4.2f, 2.224f, 5.2875f, 67.3f, 1.249f, 0.525f },
    { Solid::BOX, 26.378f, -2.4f, 4.5f, 4.4f, 9.48f, 5.6f },
};
inline const Of english_horn_of[] = { Of::GRENADILLA, Of::GRENADILLA, Of::GRENADILLA, Of::NICKEL_SILVER, Of::CANE, Of::SILVER, Of::SILVER, Of::SILVER, Of::SILVER, Of::SILVER, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid english_horn_parts[] = {
    Solid{ Solid::BOX, 22.70905f, -0.01959f, 71.86238f, 5.46f, 5.46f, 10.9f, 0.f, 32.f }.weighed(89.43456f),
    Solid{ Solid::BOX, 10.94485f, -0.01959f, 81.63602f, 3.46f, 3.46f, 33.5f, 0.f, 32.f }.weighed(168.18547f),
    Solid{ Solid::BOX, -7.33737f, -0.01959f, 110.25146f, 2.68319f, 2.68319f, 35.5f, 0.f, 32.f }.weighed(115.30175f),
    Solid{ Solid::BOX, -19.38498f, -0.01959f, 137.08384f, 4.73787f, 1.8f, 9.86805f, 0.f, 32.f }.weighed(15.50844f),
    Solid{ Solid::BOX, -25.03031f, -0.01959f, 142.74721f, 4.29448f, 0.9f, 4.00443f, 0.f, 32.f }.weighed(7.95764f),
    Solid{ Solid::BOX, -5.21251f, 1.42476f, 115.90252f, 3.1f, 2.09507f, 11.f, 0.f, 32.f }.weighed(53.97502f),
    Solid{ Solid::BOX, 3.30701f, 1.59395f, 101.18042f, 3.4736f, 2.31128f, 11.6f, 0.f, 32.f }.weighed(57.87898f),
    Solid{ Solid::BOX, -11.07848f, -1.31147f, 128.73967f, 2.7f, 2.07072f, 8.9f, 0.f, 32.f }.weighed(17.34782f),
    Solid{ Solid::BOX, -4.12043f, 0.99967f, 111.72289f, 2.403f, 3.36875f, 26.1f, 0.f, 32.f }.weighed(120.09484f),
    Solid{ Solid::BOX, 7.30649f, -0.09234f, 85.84036f, 2.76954f, 3.57541f, 29.5f, 0.f, 32.f }.weighed(148.52108f),
    Solid{ Solid::CYLINDER, 4.4049f, -0.01959f, 0.f, 14.f, 1.45f }.weighed(1064.8587f),
    Solid{ Solid::CYLINDER, 4.4049f, -0.01959f, 0.f, 1.f, 103.87177f }.weighed(483.61037f),
    Solid{ Solid::BOX, 5.27365f, -0.01959f, 103.52177f, 3.92344f, 3.92344f, 3.f, 0.f, 32.f }.weighed(23.39276f),
};
inline const Of erhu_of[] = { Of::ROSEWOOD, Of::EBONY, Of::EBONY, Of::CALFSKIN, Of::EBONY, Of::EBONY, Of::EBONY, Of::YARN, Of::MAPLE, Of::BONE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::CANE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid erhu_parts[] = {
    Solid{ Solid::BOX, 0.f, -1.1115f, 57.f, 7.3f, 14.2f, 2.2f }.weighed(190.42342f),
    Solid{ Solid::BOX, 0.f, -1.1115f, 58.672f, 7.62102f, 13.f, 8.8f }.weighed(192.192f),
    Solid{ Solid::BOX, 0.f, -7.3115f, 58.672f, 7.62102f, 0.6f, 8.8f }.weighed(14.47396f),
    Solid{ Solid::BOX, 0.f, 5.3885f, 58.672f, 7.62102f, 0.2f, 8.8f }.weighed(2.41434f),
    Solid{ Solid::BOX, 0.f, -0.7365f, 57.1f, 2.2f, 6.f, 79.f }.weighed(239.74653f),
    Solid{ Solid::BOX, 0.f, -1.7865f, 101.672f, 2.8f, 16.3f, 25.428f }.weighed(39.88242f),
    Solid{ Solid::BOX, 0.f, -1.7865f, 101.672f, 2.8f, 16.3f, 16.728f }.weighed(39.79714f),
    Solid{ Solid::BOX, 0.f, 2.576f, 102.372f, 0.7f, 2.825f, 1.4f }.weighed(1.39781f),
    Solid{ Solid::BOX, 0.f, 6.0885f, 62.472f, 1.2f, 2.f, 1.2f }.weighed(1.17607f),
    Solid{ Solid::BOX, 0.f, 5.7885f, 57.572f, 0.8f, 0.8f, 0.8f }.weighed(0.76404f),
    Solid{ Solid::BOX, 0.f, 5.2385f, 57.872f, 0.2f, 2.7f, 45.3f }.weighed(0.51202f),
    Solid{ Solid::BOX, -0.15f, 5.5385f, 57.872f, 0.5f, 3.3f, 45.3f }.weighed(0.21775f),
    Solid{ Solid::BOX, 0.f, 7.9365f, 65.872f, 77.4f, 4.f, 1.6f }.weighed(71.28707f),
    Solid{ Solid::CYLINDER, 0.f, -1.1115f, 0.f, 14.f, 1.45f }.weighed(1064.8587f),
    Solid{ Solid::CYLINDER, 0.f, -1.1115f, 0.f, 1.f, 55.06f }.weighed(256.35057f),
    Solid{ Solid::BOX, 0.f, -1.1115f, 55.06f, 8.f, 14.1f, 2.f }.weighed(172.8096f),
};
inline const Of fan_of[] = { Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL };
inline const Solid fan_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 0.f, 10.8f, 6.f },
    { Solid::CYLINDER, 0.f, 0.f, 6.f, 5.f, 16.f },
    { Solid::CYLINDER, 0.f, 0.f, 11.4f, 16.7f, 31.1f },
};
inline const Of fiddle_of[] = { Of::MAPLE, Of::MAPLE, Of::SPRUCE, Of::SPRUCE, Of::MAPLE, Of::EBONY, Of::MAPLE, Of::MAPLE, Of::EBONY, Of::EBONY, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::MAPLE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid fiddle_parts[] = {
    Solid{ Solid::BOX, 11.79158f, 0.f, 134.53695f, 35.5f, 20.6f, 3.1f, 0.f, -6.f }.weighed(202.01635f),
    Solid{ Solid::BOX, 11.55639f, 0.f, 133.14462f, 35.5f, 20.6f, 1.4f, 0.f, -6.f }.weighed(0.001f),
    Solid{ Solid::BOX, 14.10047f, 1.51467f, 134.73049f, 0.52067f, 0.52067f, 5.96855f, 0.f, -6.f }.weighed(0.57993f),
    Solid{ Solid::BOX, 12.032f, 0.f, 137.47875f, 35.5f, 20.6f, 1.784f, 0.f, -6.f }.weighed(3.23641f),
    Solid{ Solid::BOX, -11.63218f, 0.f, 138.98298f, 15.576f, 3.4f, 3.15135f, 0.f, -6.f }.weighed(32.17377f),
    Solid{ Solid::BOX, -5.55651f, 0.f, 139.34183f, 27.5f, 4.2f, 3.83877f, 0.f, -6.f }.weighed(54.23042f),
    Solid{ Solid::BOX, -24.53893f, 0.f, 139.65885f, 10.7f, 5.95f, 4.42f, 0.f, -6.f }.weighed(45.98081f),
    Solid{ Solid::BOX, 14.00123f, 0.f, 140.48313f, 0.7f, 4.2f, 3.41f, 0.f, -6.f }.weighed(3.02217f),
    Solid{ Solid::BOX, 24.53792f, 0.f, 136.07847f, 10.45f, 3.9f, 5.54773f, 0.f, -6.f }.weighed(19.75231f),
    Solid{ Solid::BOX, 26.19393f, 3.51f, 133.81988f, 7.15f, 8.98f, 6.53f, 0.f, -6.f }.weighed(42.62881f),
    Solid{ Solid::BOX, 0.3664f, -1.245f, 138.88589f, 38.892f, 0.986f, 4.41385f, 0.f, -6.f }.weighed(1.64754f),
    Solid{ Solid::BOX, 0.36957f, -0.415f, 138.8859f, 38.892f, 0.462f, 4.47447f, 0.f, -6.f }.weighed(1.10589f),
    Solid{ Solid::BOX, 0.36957f, 0.415f, 138.8859f, 38.892f, 0.462f, 4.47447f, 0.f, -6.f }.weighed(0.62206f),
    Solid{ Solid::BOX, 0.3664f, 1.245f, 138.88589f, 38.892f, 0.986f, 4.41385f, 0.f, -6.f }.weighed(0.16167f),
    Solid{ Solid::BOX, 11.34548f, 0.f, 143.28826f, 1.6f, 75.4f, 4.f, 0.f, -6.f }.weighed(70.58223f),
    Solid{ Solid::CYLINDER, 11.48322f, 0.f, 0.f, 16.70002f, 1.45f }.weighed(1389.84864f),
    Solid{ Solid::CYLINDER, 11.48322f, 0.f, 0.f, 1.f, 133.06f }.weighed(619.50611f),
    Solid{ Solid::BOX, 11.48322f, 0.f, 133.06f, 2.6f, 9.53f, 4.36f }.weighed(215.51489f),
};
inline const Of finger_bass_of[] = { Of::WALNUT, Of::CELLULOID, Of::IRON, Of::MAPLE, Of::ROSEWOOD, Of::BONE, Of::MAPLE, Of::CHROME, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::LEATHER, Of::BEECH };
inline const Solid finger_bass_parts[] = {
    { Solid::BOX, 33.5f, 0.f, 0.f, 49.8f, 34.5f, 4.4f },
    { Solid::BOX, 33.5f, 2.25f, 4.15f, 32.4f, 21.9f, 2.4f },
    { Solid::BOX, 34.7f, 0.f, 4.39914f, 5.6f, 7.18848f, 1.5f },
    { Solid::BOX, -11.45f, 0.f, 0.7f, 50.f, 6.1915f, 3.4f },
    { Solid::BOX, -6.2f, 0.f, 4.1f, 60.48f, 6.1915f, 0.8f },
    { Solid::BOX, -36.4f, 0.f, 4.8f, 0.5f, 4.13f, 0.8f },
    { Solid::BOX, -47.4f, -1.47f, 2.9f, 23.5f, 14.3f, 3.6f },
    { Solid::BOX, 50.42f, 0.f, 4.10164f, 4.2f, 8.f, 1.94836f },
    { Solid::BOX, 8.15f, -2.28535f, 5.2165f, 89.3f, 1.8163f, 0.917f },
    { Solid::BOX, 8.15f, -0.76178f, 5.242f, 89.3f, 0.86577f, 0.866f },
    { Solid::BOX, 8.15f, 0.76178f, 5.2675f, 89.3f, 0.81477f, 0.815f },
    { Solid::BOX, 8.15f, 2.28535f, 5.293f, 89.3f, 1.6633f, 0.764f },
    { Solid::BOX, 34.448f, -2.5f, 4.7f, 4.f, 9.8f, 5.6f },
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
    Solid{ Solid::CYLINDER, 0.f, 14.08f, 0.f, 0.86f, 29.4f }.weighed(116.70966f),
    Solid{ Solid::CYLINDER, -17.1906f, -15.695f, 0.f, 0.86f, 29.4f }.weighed(116.70966f),
    Solid{ Solid::CYLINDER, 17.1906f, -15.695f, 0.f, 0.86f, 29.4f }.weighed(116.70966f),
};
inline const Of flugelhorn_of[] = { Of::RUBBER, Of::BRASS, Of::IRON, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BRASS };
inline const Solid flugelhorn_parts[] = {
    Solid{ Solid::BOX, -23.24381f, 7.5f, 143.6f, 7.f, 4.8f, 4.8f }.weighed(26.21188f),
    Solid{ Solid::BOX, -16.91231f, 7.5f, 144.641f, 6.263f, 2.718f, 2.718f }.weighed(116.47164f),
    Solid{ Solid::BOX, 0.95619f, 0.35f, 148.72503f, 8.1f, 8.f, 1.4f }.weighed(707.616f),
    Solid{ Solid::BOX, -1.44381f, 2.6f, 128.92503f, 2.2f, 2.2f, 20.5f }.weighed(134.90863f),
    Solid{ Solid::BOX, -5.21907f, 3.515f, 131.82503f, 9.05052f, 3.33f, 4.7f }.weighed(26.61862f),
    Solid{ Solid::BOX, 0.95619f, 2.6f, 128.92503f, 2.2f, 2.2f, 20.5f }.weighed(135.20237f),
    Solid{ Solid::BOX, 0.95619f, 4.40069f, 132.02503f, 1.5f, 5.10139f, 4.3f }.weighed(12.92598f),
    Solid{ Solid::BOX, 3.35619f, 2.6f, 128.92503f, 2.2f, 2.2f, 20.5f }.weighed(135.20237f),
    Solid{ Solid::BOX, 9.6012f, 3.515f, 131.82503f, 13.99002f, 3.33f, 4.7f }.weighed(41.12785f),
    Solid{ Solid::BOX, 1.33769f, 7.5f, 145.25f, 30.237f, 1.5f, 1.5f }.weighed(110.02961f),
    Solid{ Solid::BOX, -5.64381f, 2.6f, 134.17504f, 0.5f, 9.8f, 11.82497f }.weighed(45.31105f),
    Solid{ Solid::BOX, 7.55619f, 2.6f, 134.17504f, 0.5f, 9.8f, 11.82497f }.weighed(45.31105f),
    Solid{ Solid::BOX, 19.65619f, 5.05f, 132.57504f, 8.4f, 6.9f, 14.42497f }.weighed(47.15419f),
    Solid{ Solid::BOX, 9.90619f, 2.6f, 133.42503f, 13.1f, 1.5f, 1.5f }.weighed(10.42773f),
    Solid{ Solid::BOX, -10.94381f, 0.15f, 133.60004f, 20.15f, 6.05f, 12.97497f }.weighed(48.03541f),
    Solid{ Solid::BOX, 6.35f, -2.3f, 138.4f, 40.78761f, 15.2f, 15.2f }.weighed(225.74701f),
    Solid{ Solid::CYLINDER, 0.95619f, 2.6f, 0.f, 17.15004f, 1.45f }.weighed(1449.57336f),
    Solid{ Solid::CYLINDER, 0.95619f, 2.6f, 0.f, 1.f, 126.98503f }.weighed(591.22202f),
    Solid{ Solid::BOX, 0.95619f, 2.6f, 126.98503f, 2.6f, 4.32f, 4.36f }.weighed(99.18184f),
};
inline const Of flute_of[] = { Of::SILVER, Of::SILVER, Of::SILVER, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid flute_parts[] = {
    Solid{ Solid::BOX, 0.f, -0.71338f, 144.91f, 67.f, 2.18f, 2.18f }.weighed(148.92582f),
    Solid{ Solid::BOX, -33.1f, -0.71338f, 144.73676f, 0.8f, 2.52648f, 2.52648f }.weighed(37.55979f),
    Solid{ Solid::BOX, -28.5f, 0.37662f, 144.65f, 1.2f, 0.1f, 2.7f }.weighed(2.88087f),
    Solid{ Solid::BOX, 1.55f, 0.72662f, 145.f, 23.9f, 2.5f, 2.f }.weighed(43.49395f),
    Solid{ Solid::BOX, 4.3f, 0.16041f, 143.53642f, 38.4f, 2.55758f, 4.69957f }.weighed(36.54817f),
    Solid{ Solid::BOX, 3.8f, 0.00662f, 143.53641f, 3.4f, 2.25f, 2.43301f }.weighed(6.09136f),
    Solid{ Solid::CYLINDER, 0.67f, -0.71338f, 0.f, 17.56845f, 1.45f }.weighed(1506.52778f),
    Solid{ Solid::CYLINDER, 0.67f, -0.71338f, 0.f, 1.f, 143.07f }.weighed(666.11107f),
    Solid{ Solid::BOX, 0.67f, -0.71338f, 143.07f, 2.6f, 4.3f, 4.36f }.weighed(98.73526f),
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
inline const Of glockenspiel_of[] = { Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::BIRCH, Of::BIRCH, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid glockenspiel_parts[] = {
    Solid{ Solid::BOX, 0.f, -9.03448f, 81.f, 76.f, 44.f, 2.4f }.weighed(1947.08407f),
    Solid{ Solid::BOX, -37.4f, -9.03448f, 83.4f, 2.2f, 44.f, 5.8f }.weighed(294.4776f),
    Solid{ Solid::BOX, 37.4f, -9.03448f, 83.4f, 2.2f, 23.76f, 5.8f }.weighed(208.54666f),
    Solid{ Solid::BOX, 0.f, -9.03448f, 83.4f, 73.6f, 44.f, 7.8f }.weighed(1321.23296f),
    Solid{ Solid::BOX, -31.52941f, -8.8f, 89.4f, 6.94118f, 46.33103f, 3.f }.weighed(1254.1109f),
    Solid{ Solid::BOX, -24.63235f, -9.26896f, 89.4f, 8.91176f, 43.51724f, 3.f }.weighed(1175.09959f),
    Solid{ Solid::BOX, -17.73529f, -9.26896f, 89.4f, 6.94118f, 40.70345f, 3.f }.weighed(1096.08828f),
    Solid{ Solid::BOX, -10.83824f, -8.56551f, 89.4f, 8.91176f, 37.42069f, 3.f }.weighed(1017.07697f),
    Solid{ Solid::BOX, -3.94118f, -8.8f, 89.4f, 6.94118f, 35.07586f, 3.f }.weighed(938.06566f),
    Solid{ Solid::BOX, 2.95588f, -9.26896f, 89.4f, 8.91176f, 32.26207f, 3.f }.weighed(859.05434f),
    Solid{ Solid::BOX, 9.85294f, -9.26896f, 89.4f, 6.94118f, 29.44828f, 3.f }.weighed(780.04303f),
    Solid{ Solid::BOX, 16.75f, -8.56551f, 89.4f, 8.91176f, 26.16552f, 3.f }.weighed(701.03172f),
    Solid{ Solid::BOX, 23.64706f, -8.8f, 89.4f, 6.94118f, 23.82069f, 3.f }.weighed(622.02041f),
    Solid{ Solid::BOX, 30.54412f, -9.26896f, 89.4f, 8.91176f, 21.0069f, 3.f }.weighed(543.0091f),
    Solid{ Solid::BOX, -16.f, 15.91552f, 100.3f, 2.2f, 32.1f, 2.2f }.weighed(54.27102f),
    Solid{ Solid::BOX, 16.f, 15.91552f, 100.3f, 2.2f, 32.1f, 2.2f }.weighed(54.27102f),
    Solid{ Solid::CYLINDER, 0.f, -9.03448f, 0.f, 15.41264f, 1.45f }.weighed(1227.76236f),
    Solid{ Solid::CYLINDER, 0.f, -9.03448f, 0.f, 1.f, 79.06f }.weighed(368.09074f),
    Solid{ Solid::BOX, 0.f, -9.03448f, 79.06f, 57.f, 33.1f, 2.f }.weighed(2890.4244f),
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
    { Solid::BOX, 0.f, 0.f, 0.f, 122.f, 56.f, 11.8f },
    { Solid::BOX, -49.f, 0.f, 11.4f, 13.f, 7.6f, 120.6f },
    { Solid::BOX, 49.f, 0.f, 11.4f, 13.f, 7.6f, 120.6f },
    { Solid::BOX, 0.f, 0.f, 131.f, 138.f, 8.f, 16.f },
    { Solid::BOX, 0.f, -5.f, 33.5f, 85.f, 25.6f, 101.f },
    { Solid::BOX, 0.f, 20.65f, 42.50395f, 12.4f, 27.1f, 40.8f },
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
    Solid{ Solid::BOX, -20.63937f, 3.30701f, 71.5f, 6.26125f, 19.21402f, 5.7f }.weighed(183.20897f),
    Solid{ Solid::BOX, -14.49f, 3.38925f, 71.5f, 6.14f, 19.04955f, 5.7f }.weighed(180.94692f),
    Solid{ Solid::BOX, -8.5575f, 3.47148f, 71.5f, 6.695f, 18.88508f, 5.7f }.weighed(180.06639f),
    Solid{ Solid::BOX, -2.3475f, 3.55372f, 71.5f, 6.695f, 18.7206f, 5.7f }.weighed(177.80435f),
    Solid{ Solid::BOX, 3.8625f, 3.63596f, 71.5f, 6.695f, 18.55613f, 5.7f }.weighed(176.92382f),
    Solid{ Solid::BOX, 10.03062f, 3.7182f, 71.5f, 6.77875f, 18.39165f, 5.7f }.weighed(173.97102f),
    Solid{ Solid::BOX, 15.6975f, 3.80043f, 71.5f, 6.0375f, 18.22718f, 5.7f }.weighed(148.98604f),
    Solid{ Solid::BOX, 20.7f, 3.88267f, 71.5f, 6.14f, 18.06271f, 5.7f }.weighed(149.75908f),
    Solid{ Solid::CYLINDER, 0.f, 1.75f, 0.f, 14.f, 1.45f }.weighed(1064.8587f),
    Solid{ Solid::CYLINDER, 0.f, 1.75f, 0.f, 1.f, 51.96f }.weighed(241.91746f),
    Solid{ Solid::BOX, 0.f, 1.75f, 51.96f, 42.f, 22.1f, 2.f }.weighed(1422.0024f),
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
    { Solid::BOX, -32.9f, 3.3f, 56.4f, 5.5f, 154.f, 4.8f },
    { Solid::BOX, -5.9f, 49.8f, 56.4f, 4.4f, 60.2f, 4.8f },
    { Solid::BOX, -19.7f, 22.f, 56.4f, 31.f, 4.5f, 4.8f },
    { Solid::BOX, 0.f, 77.3f, 56.4f, 69.4f, 5.4f, 4.8f },
    { Solid::BOX, -33.7f, 77.3f, 0.f, 6.f, 6.f, 61.2f },
    { Solid::BOX, 33.7f, 77.3f, 0.f, 6.f, 6.f, 61.2f },
    { Solid::BOX, -32.2f, -70.7f, 0.f, 6.f, 6.f, 61.2f },
    { Solid::BOX, -5.9f, 22.f, 0.f, 6.f, 6.f, 61.2f },
    { Solid::BOX, -39.35f, 0.f, 61.2f, 1.3f, 197.f, 22.f },
    { Solid::BOX, 0.f, -0.175f, 61.2f, 80.7f, 197.35f, 23.f },
    { Solid::BOX, -0.2f, -15.7f, 61.2f, 77.025f, 159.6f, 17.6f },
    { Solid::BOX, 0.f, 79.f, 61.2f, 77.f, 39.f, 20.9f },
    { Solid::BOX, -33.16875f, 5.59164f, 66.8f, 11.2875f, 179.03829f, 14.02f },
    { Solid::BOX, -25.45175f, 25.85254f, 66.8f, 10.2215f, 138.51649f, 14.02f },
    { Solid::BOX, -17.21875f, 40.56844f, 66.8f, 10.1875f, 109.08469f, 14.02f },
    { Solid::BOX, -9.50175f, 51.25434f, 66.8f, 9.1215f, 87.71289f, 14.02f },
    { Solid::BOX, -1.26875f, 59.01524f, 66.8f, 9.0875f, 72.19109f, 14.02f },
    { Solid::BOX, 6.5f, 64.65114f, 66.8f, 8.125f, 60.91929f, 14.02f },
    { Solid::BOX, 14.36875f, 68.74204f, 66.8f, 8.8875f, 52.73749f, 14.02f },
    { Solid::BOX, 22.51458f, 71.71294f, 66.8f, 9.09583f, 46.79569f, 14.02f },
    { Solid::BOX, 30.31875f, 73.87384f, 66.8f, 9.9875f, 42.47389f, 14.02f },
    { Solid::BOX, 35.71458f, 75.44474f, 66.8f, 4.69584f, 39.33209f, 14.02f },
};
inline const Of horn_of[] = { Of::RUBBER, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BRASS };
inline const Solid horn_parts[] = {
    Solid{ Solid::BOX, -26.95f, 10.55f, 143.6f, 7.f, 4.8f, 4.8f }.weighed(25.8663f),
    Solid{ Solid::BOX, -20.6185f, 10.55f, 144.641f, 6.263f, 2.718f, 2.718f }.weighed(123.14775f),
    Solid{ Solid::BOX, -9.6185f, 10.55f, 145.355f, 17.027f, 1.29f, 1.29f }.weighed(26.05448f),
    Solid{ Solid::BOX, -1.75f, 13.05f, 144.8f, 2.2f, 7.8f, 6.8f }.weighed(77.54707f),
    Solid{ Solid::BOX, -2.6782f, 11.75f, 123.12931f, 3.1464f, 3.69f, 23.51569f }.weighed(75.01777f),
    Solid{ Solid::BOX, 0.65f, 13.05f, 144.8f, 2.2f, 7.8f, 6.8f }.weighed(77.8782f),
    Solid{ Solid::BOX, -0.2782f, 12.5f, 136.28432f, 3.1464f, 5.19f, 10.36069f }.weighed(36.42528f),
    Solid{ Solid::BOX, 3.05f, 13.05f, 144.8f, 2.2f, 7.8f, 6.8f }.weighed(77.8782f),
    Solid{ Solid::BOX, 5.8346f, 13.25f, 129.31207f, 6.8592f, 6.69f, 17.33293f }.weighed(115.90494f),
    Solid{ Solid::BOX, 5.45f, 13.05f, 144.8f, 2.2f, 7.8f, 6.8f }.weighed(77.8782f),
    Solid{ Solid::BOX, -3.08153f, 7.26154f, 128.1554f, 18.35305f, 7.86691f, 18.4896f }.weighed(41.5633f),
    Solid{ Solid::BOX, 1.45f, 4.55f, 118.18044f, 28.46457f, 13.29f, 28.46457f }.weighed(516.22211f),
    Solid{ Solid::BOX, 15.95f, -1.45f, 103.32543f, 29.f, 31.f, 31.f }.weighed(452.42689f),
    Solid{ Solid::CYLINDER, 3.57552f, 5.86f, 0.f, 15.84888f, 1.45f }.weighed(1281.23128f),
    Solid{ Solid::CYLINDER, 3.57552f, 5.86f, 0.f, 1.f, 116.46771f }.weighed(542.25506f),
    Solid{ Solid::BOX, 3.57552f, 5.86f, 116.46771f, 2.6f, 4.32f, 4.36f }.weighed(99.18184f),
};
inline const Of in_of[] = { Of::WALNUT, Of::WALNUT };
inline const Solid in_parts[] = {
    { Solid::BOX, 0.05f, 0.f, 0.f, 13.1f, 12.1f, 20.1f },
};
inline const Of jazz_kick_of[] = { Of::BEECH, Of::MAPLE_PLY, Of::CALFSKIN, Of::MAPLE, Of::BEECH };
inline const Solid jazz_kick_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 28.f, 28.f, 2.f },
    { Solid::BOX, 0.f, 0.f, 2.f, 47.52f, 47.52f, 35.6f },
    { Solid::BOX, 0.f, 0.f, 37.6f, 45.8f, 45.8f, 0.05f },
    { Solid::BOX, 0.f, 16.f, 42.65f, 1.4f, 33.4f, 1.4f },
};
inline const Of jazz_ride_of[] = { Of::BRONZE, Of::MAPLE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid jazz_ride_parts[] = {
    Solid{ Solid::BOX, 0.f, -3.65f, 104.f, 50.8f, 50.8f, 2.6f }.weighed(2675.41549f),
    Solid{ Solid::BOX, 0.f, 12.35f, 111.6f, 1.4f, 33.4f, 1.4f }.weighed(29.86644f),
    Solid{ Solid::CYLINDER, 0.f, -3.65f, 0.f, 15.05512f, 1.45f }.weighed(1185.05394f),
    Solid{ Solid::CYLINDER, 0.f, -3.65f, 0.f, 1.f, 104.66f }.weighed(487.28025f),
    Solid{ Solid::CYLINDER, 0.f, -3.65f, 104.66f, 1.8f, 2.1f }.weighed(23.51294f),
};
inline const Of jazz_snare_of[] = { Of::MAPLE_PLY, Of::CALFSKIN, Of::MAPLE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::BEECH };
inline const Solid jazz_snare_parts[] = {
    Solid{ Solid::BOX, 0.f, -7.02f, 56.f, 37.32f, 37.32f, 14.f }.weighed(2127.66428f),
    Solid{ Solid::BOX, 0.f, -7.02f, 70.f, 35.6f, 35.6f, 0.05f }.weighed(59.72293f),
    Solid{ Solid::BOX, 0.f, 8.98f, 75.05f, 1.4f, 33.4f, 1.4f }.weighed(29.86644f),
    Solid{ Solid::CYLINDER, 0.f, 10.33f, 0.f, 0.86f, 56.f }.weighed(222.30412f),
    Solid{ Solid::CYLINDER, -15.02554f, -15.695f, 0.f, 0.86f, 56.f }.weighed(222.30412f),
    Solid{ Solid::CYLINDER, 15.02554f, -15.695f, 0.f, 0.86f, 56.f }.weighed(222.30412f),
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
    Solid{ Solid::BOX, 0.f, -1.9f, 85.55f, 0.52f, 10.f, 0.5f }.weighed(3.29566f),
    Solid{ Solid::BOX, 0.6f, -2.08125f, 85.55f, 0.52f, 9.6375f, 0.5f }.weighed(3.1769f),
    Solid{ Solid::BOX, -0.6f, -2.2625f, 85.55f, 0.52f, 9.275f, 0.5f }.weighed(3.05815f),
    Solid{ Solid::BOX, 1.2f, -2.44375f, 85.55f, 0.52f, 8.9125f, 0.5f }.weighed(2.93939f),
    Solid{ Solid::BOX, -1.2f, -2.625f, 85.55f, 0.52f, 8.55f, 0.5f }.weighed(2.82064f),
    Solid{ Solid::BOX, 1.8f, -2.80625f, 85.55f, 0.52f, 8.1875f, 0.5f }.weighed(2.70188f),
    Solid{ Solid::BOX, -1.8f, -2.9875f, 85.55f, 0.52f, 7.825f, 0.5f }.weighed(2.58313f),
    Solid{ Solid::BOX, 2.4f, -3.16875f, 85.55f, 0.52f, 7.4625f, 0.5f }.weighed(2.46437f),
    Solid{ Solid::BOX, -2.4f, -3.35f, 85.55f, 0.52f, 7.1f, 0.5f }.weighed(2.34562f),
    Solid{ Solid::BOX, 3.f, -3.53125f, 85.55f, 0.52f, 6.7375f, 0.5f }.weighed(2.22686f),
    Solid{ Solid::BOX, -3.f, -3.7125f, 85.55f, 0.52f, 6.375f, 0.5f }.weighed(2.10811f),
    Solid{ Solid::BOX, 3.6f, -3.89375f, 85.55f, 0.52f, 6.0125f, 0.5f }.weighed(1.98935f),
    Solid{ Solid::BOX, -3.6f, -4.075f, 85.55f, 0.52f, 5.65f, 0.5f }.weighed(1.8706f),
    Solid{ Solid::BOX, 4.2f, -4.25625f, 85.55f, 0.52f, 5.2875f, 0.5f }.weighed(1.75184f),
    Solid{ Solid::BOX, -4.2f, -4.4375f, 85.55f, 0.52f, 4.925f, 0.5f }.weighed(1.63309f),
    Solid{ Solid::BOX, 4.8f, -4.61875f, 85.55f, 0.52f, 4.5625f, 0.5f }.weighed(1.55938f),
    Solid{ Solid::BOX, -4.8f, -4.8f, 85.55f, 0.52f, 4.2f, 0.5f }.weighed(1.55938f),
    Solid{ Solid::BOX, -8.f, 5.5f, 86.f, 6.2f, 2.2f, 2.2f }.weighed(7.03399f),
    Solid{ Solid::BOX, 8.f, 5.5f, 86.f, 6.2f, 2.2f, 2.2f }.weighed(7.03399f),
    Solid{ Solid::CYLINDER, 0.f, 0.f, 0.f, 14.f, 1.45f }.weighed(1064.8587f),
    Solid{ Solid::CYLINDER, 0.f, 0.f, 0.f, 1.f, 79.06f }.weighed(368.09074f),
    Solid{ Solid::BOX, 0.f, 0.f, 79.06f, 11.f, 15.1f, 2.f }.weighed(254.4652f),
};
inline const Of kendang_of[] = { Of::BEECH, Of::WALNUT, Of::LEATHER, Of::CALFSKIN, Of::CALFSKIN, Of::RUBBER, Of::RUBBER, Of::BEECH };
inline const Solid kendang_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 33.88f, 35.2f, 25.f },
    { Solid::BOX, 0.f, 0.f, 10.2f, 66.f, 35.6f, 35.6f },
    { Solid::BOX, 0.f, 0.f, 8.6f, 63.36f, 38.8f, 38.8f },
    { Solid::BOX, -33.f, 0.f, 9.9f, 3.f, 36.2f, 36.2f },
    { Solid::BOX, 33.f, 0.f, 16.1f, 2.8f, 23.8f, 23.8f },
    { Solid::BOX, -40.3f, 0.f, 2.8f, 6.4f, 6.4f, 28.4f },
    { Solid::BOX, 39.47f, 0.f, 3.4f, 5.2f, 5.2f, 27.2f },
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
    { Solid::BOX, 0.f, 0.f, 0.f, 182.f, 25.f, 13.2f },
    { Solid::BOX, 76.f, 0.f, 10.61691f, 2.4f, 23.2f, 3.f },
    { Solid::BOX, -78.f, 0.f, 10.52306f, 2.4f, 22.8f, 2.6f },
    { Solid::BOX, -49.f, -9.6f, 10.88538f, 1.6f, 4.6f, 5.2f },
    { Solid::BOX, -40.75f, -8.f, 11.41375f, 1.6f, 4.6f, 5.2f },
    { Solid::BOX, -32.5f, -6.4f, 11.92559f, 1.6f, 4.6f, 5.2f },
    { Solid::BOX, -24.25f, -4.8f, 12.37234f, 1.6f, 4.6f, 5.2f },
    { Solid::BOX, -16.f, -3.2f, 12.7159f, 1.6f, 4.6f, 5.2f },
    { Solid::BOX, -7.75f, -1.6f, 12.92952f, 1.6f, 4.6f, 5.2f },
    { Solid::BOX, 0.5f, 0.f, 12.9999f, 1.6f, 4.6f, 5.2f },
    { Solid::BOX, 8.75f, 1.6f, 12.92277f, 1.6f, 4.6f, 5.2f },
    { Solid::BOX, 17.f, 3.2f, 12.70465f, 1.6f, 4.6f, 5.2f },
    { Solid::BOX, 25.25f, 4.8f, 12.36395f, 1.6f, 4.6f, 5.2f },
    { Solid::BOX, 33.5f, 6.4f, 11.9301f, 1.6f, 4.6f, 5.2f },
    { Solid::BOX, 41.75f, 8.f, 11.43043f, 1.6f, 4.6f, 5.2f },
    { Solid::BOX, 50.f, 9.6f, 10.91603f, 1.6f, 4.6f, 5.2f },
    { Solid::BOX, -1.f, -8.80063f, 12.86056f, 154.2f, 1.92375f, 4.01445f },
    { Solid::BOX, -1.f, -5.60063f, 12.86306f, 154.2f, 1.91875f, 4.96803f },
    { Solid::BOX, -1.f, -2.40062f, 12.86556f, 154.2f, 1.91375f, 5.52021f },
    { Solid::BOX, -1.f, 0.79938f, 12.86806f, 154.2f, 1.90875f, 5.58684f },
    { Solid::BOX, -1.f, 3.99938f, 12.87056f, 154.2f, 1.90375f, 5.28659f },
    { Solid::BOX, -1.f, 7.19937f, 12.87306f, 154.2f, 1.89875f, 4.50704f },
    { Solid::BOX, -1.f, 9.6f, 12.87556f, 154.2f, 0.295f, 3.48797f },
    { Solid::BOX, 72.225f, -5.8f, 12.91691f, 3.2f, 20.36f, 5.6f },
};
inline const Of lens_of[] = { Of::WALNUT, Of::GLASS, Of::WALNUT };
inline const Solid lens_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 26.f, 14.f, 4.f },
    { Solid::BOX, 0.f, 0.f, 4.f, 35.f, 7.f, 36.f },
};
inline const Of machine_of[] = { Of::BEECH, Of::BEECH };
inline const Solid machine_parts[] = {
    { Solid::BOX, 0.f, 1.5f, 0.f, 66.f, 55.f, 155.f },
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
inline const Of mandolin_of[] = { Of::MAPLE, Of::CELLULOID, Of::MAPLE, Of::EBONY, Of::BONE, Of::MAPLE, Of::EBONY, Of::BRASS, Of::BRONZE, Of::BRONZE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::CELLULOID, Of::BEECH };
inline const Solid mandolin_parts[] = {
    { Solid::BOX, 15.85f, 0.f, 0.f, 34.f, 25.4f, 6.6f },
    { Solid::BOX, 14.85f, 6.9f, 5.1f, 15.6f, 6.2f, 2.5936f },
    { Solid::BOX, -8.25f, 0.f, 2.2f, 17.3f, 4.1325f, 4.4f },
    { Solid::BOX, -4.25f, 0.f, 6.7f, 25.28f, 4.1325f, 0.75f },
    { Solid::BOX, -16.85f, 0.f, 7.2f, 0.4f, 2.85f, 0.6f },
    { Solid::BOX, -24.85f, 0.f, 5.3f, 17.f, 10.4f, 3.4f },
    { Solid::BOX, 18.35f, 0.f, 6.56016f, 1.4f, 9.5f, 1.93984f },
    { Solid::BOX, 31.85f, 0.f, 2.9f, 3.2f, 4.4f, 3.71078f },
    { Solid::BOX, 7.6f, -1.5865f, 7.349f, 49.1f, 1.549f, 1.302f },
    { Solid::BOX, 7.6f, -0.52883f, 7.367f, 49.1f, 0.84167f, 1.266f },
    { Solid::BOX, 7.6f, 0.52883f, 7.381f, 49.1f, 0.81367f, 1.238f },
    { Solid::BOX, 7.6f, 1.5865f, 7.386f, 49.1f, 1.475f, 1.228f },
    { Solid::BOX, 12.014f, -2.1f, 7.3f, 4.f, 8.52f, 5.6f },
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
    Solid{ Solid::CYLINDER, 0.f, 6.49f, 0.f, 0.86f, 47.14f }.weighed(187.13243f),
    Solid{ Solid::CYLINDER, -12.80852f, -15.695f, 0.f, 0.86f, 47.14f }.weighed(187.13243f),
    Solid{ Solid::CYLINDER, 12.80852f, -15.695f, 0.f, 0.86f, 47.14f }.weighed(187.13243f),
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
    { Solid::BOX, 0.f, 0.f, 0.f, 36.f, 25.22f, 11.83867f },
    { Solid::BOX, 0.f, 0.f, 6.5f, 58.f, 31.f, 31.f },
    { Solid::BOX, 0.f, 0.f, 5.3f, 56.26f, 33.4f, 33.4f },
    { Solid::BOX, -29.f, 0.f, 9.2f, 2.8f, 25.6f, 25.6f },
    { Solid::BOX, 29.f, 0.f, 11.4f, 2.8f, 21.2f, 21.2f },
    { Solid::BOX, -36.f, 0.f, 0.f, 6.f, 6.f, 25.f },
    { Solid::BOX, 35.49f, 0.f, 0.4f, 5.2f, 5.2f, 24.2f },
};
inline const Of music_box_of[] = { Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::CAST_IRON, Of::BRASS, Of::BRASS, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid music_box_parts[] = {
    Solid{ Solid::BOX, -1.4f, 0.075f, 78.f, 19.5f, 12.8f, 1.5f }.weighed(168.43376f),
    Solid{ Solid::BOX, -1.4f, 0.075f, 79.5f, 19.5f, 12.8f, 4.7f }.weighed(170.4543f),
    Solid{ Solid::BOX, -1.4f, -5.725f, 84.2f, 19.5f, 1.9f, 11.776f }.weighed(160.33997f),
    Solid{ Solid::BOX, -1.4f, 0.075f, 79.6f, 16.9f, 10.2f, 3.f }.weighed(304.8682f),
    Solid{ Solid::BOX, -1.3f, -1.725f, 81.f, 14.4f, 3.4f, 3.4f }.weighed(151.68123f),
    Solid{ Solid::BOX, 7.525f, -0.725f, 80.25f, 7.25f, 5.2f, 6.1f }.weighed(195.5f),
    Solid{ Solid::BOX, -2.f, 5.975f, 82.05f, 10.4f, 1.4f, 1.f }.weighed(47.736f),
    Solid{ Solid::BOX, -6.19172f, 2.675f, 82.4f, 1.09655f, 5.6f, 0.7f }.weighed(5.26916f),
    Solid{ Solid::BOX, -5.26069f, 2.675f, 82.4f, 1.08414f, 5.6f, 0.7f }.weighed(5.2938f),
    Solid{ Solid::BOX, -4.32966f, 2.675f, 82.4f, 1.07172f, 5.6f, 0.7f }.weighed(5.32511f),
    Solid{ Solid::BOX, -3.39862f, 2.675f, 82.4f, 1.05931f, 5.6f, 0.7f }.weighed(4.4594f),
    Solid{ Solid::BOX, -2.46759f, 2.675f, 82.4f, 1.0469f, 5.6f, 0.7f }.weighed(4.08111f),
    Solid{ Solid::BOX, -1.53655f, 2.675f, 82.4f, 1.03448f, 5.6f, 0.7f }.weighed(4.16334f),
    Solid{ Solid::BOX, -0.60552f, 2.675f, 82.4f, 1.02207f, 5.6f, 0.7f }.weighed(4.24716f),
    Solid{ Solid::BOX, 0.32552f, 2.675f, 82.4f, 1.00966f, 5.6f, 0.7f }.weighed(4.33132f),
    Solid{ Solid::BOX, 1.25655f, 2.675f, 82.4f, 0.99724f, 5.6f, 0.7f }.weighed(4.41454f),
    Solid{ Solid::BOX, 2.18759f, 2.675f, 82.4f, 0.98483f, 5.6f, 0.7f }.weighed(4.49556f),
    Solid{ Solid::CYLINDER, -1.4f, 0.075f, 0.f, 14.f, 1.45f }.weighed(1064.8587f),
    Solid{ Solid::CYLINDER, -1.4f, 0.075f, 0.f, 1.f, 76.06f }.weighed(354.12321f),
    Solid{ Solid::BOX, -1.4f, 0.075f, 76.06f, 17.f, 12.1f, 2.f }.weighed(315.1324f),
};
inline const Of needleplate_of[] = { Of::BRASS, Of::BRASS };
inline const Solid needleplate_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 6.f, 8.8f, 10.6f },
};
inline const Of nylon_guitar_of[] = { Of::ROSEWOOD, Of::CEDAR, Of::CEDAR, Of::EBONY, Of::BONE, Of::CEDAR, Of::ROSEWOOD, Of::COPPER, Of::COPPER, Of::COPPER, Of::NYLON, Of::NYLON, Of::NYLON, Of::LEATHER, Of::BEECH };
inline const Solid nylon_guitar_parts[] = {
    { Solid::BOX, 25.15f, 0.f, 0.f, 48.4f, 37.f, 10.15f },
    { Solid::BOX, 16.95f, 0.f, 9.95f, 11.7f, 11.7f, 0.4f },
    { Solid::BOX, -15.3f, 0.f, 3.1f, 32.6f, 6.15f, 6.8f },
    { Solid::BOX, -9.55f, 0.f, 9.9f, 44.08f, 6.15f, 0.8f },
    { Solid::BOX, -31.55f, 0.f, 10.4f, 0.5f, 5.2f, 0.8f },
    { Solid::BOX, -40.45f, 0.f, 6.65f, 17.8f, 10.2f, 3.75f },
    { Solid::BOX, 33.45f, 0.f, 10.11459f, 2.8f, 18.6f, 1.78541f },
    { Solid::BOX, 1.6f, -2.574f, 10.944f, 66.5f, 1.404f, 0.812f },
    { Solid::BOX, 1.6f, -1.5444f, 10.9545f, 66.5f, 0.9462f, 0.791f },
    { Solid::BOX, 1.6f, -0.5148f, 10.962f, 66.5f, 0.4944f, 0.776f },
    { Solid::BOX, 1.6f, 0.5148f, 10.949f, 66.5f, 0.5204f, 0.802f },
    { Solid::BOX, 1.6f, 1.5444f, 10.9595f, 66.5f, 0.9362f, 0.781f },
    { Solid::BOX, 1.6f, 2.574f, 10.9645f, 66.5f, 1.363f, 0.771f },
    { Solid::BOX, 21.75f, -2.45f, 10.4f, 3.2f, 9.64f, 5.6f },
};
inline const Of oboe_of[] = { Of::GRENADILLA, Of::CANE, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid oboe_parts[] = {
    Solid{ Solid::BOX, 0.28067f, -0.13983f, 90.40012f, 5.f, 5.f, 59.5f, 0.f, 32.f }.weighed(246.89582f),
    Solid{ Solid::BOX, -15.96136f, -0.13983f, 139.70859f, 0.7f, 0.7f, 7.2f, 0.f, 32.f }.weighed(12.8209f),
    Solid{ Solid::BOX, 0.22767f, 1.4283f, 106.71429f, 2.f, 2.73246f, 23.1f, 0.f, 32.f }.weighed(20.38204f),
    Solid{ Solid::BOX, -5.1771f, -0.55162f, 118.50215f, 3.56312f, 4.48582f, 18.2f, 0.f, 32.f }.weighed(27.44388f),
    Solid{ Solid::BOX, 4.06957f, 0.63708f, 101.2853f, 5.40129f, 2.32116f, 19.f, 0.f, 32.f }.weighed(34.61878f),
    Solid{ Solid::BOX, 9.59119f, 0.76731f, 95.19483f, 2.69586f, 2.37f, 6.9f, 0.f, 32.f }.weighed(12.18272f),
    Solid{ Solid::CYLINDER, -0.15096f, -0.13983f, 0.f, 14.18685f, 1.45f }.weighed(1085.50746f),
    Solid{ Solid::CYLINDER, -0.15096f, -0.13983f, 0.f, 1.f, 114.56426f }.weighed(533.3929f),
    Solid{ Solid::BOX, 0.59597f, -0.13983f, 114.21426f, 3.63614f, 3.63614f, 3.f, 0.f, 32.f }.weighed(21.3078f),
};
inline const Of open_hat_of[] = { Of::BRONZE, Of::MAPLE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid open_hat_parts[] = {
    Solid{ Solid::BOX, 0.f, -7.45f, 104.f, 35.6f, 35.6f, 2.6f }.weighed(1313.90453f),
    Solid{ Solid::BOX, 0.f, 8.55f, 111.6f, 1.4f, 33.4f, 1.4f }.weighed(29.86644f),
    Solid{ Solid::CYLINDER, 0.f, -7.45f, 0.f, 14.22966f, 1.45f }.weighed(1090.27744f),
    Solid{ Solid::CYLINDER, 0.f, -7.45f, 0.f, 1.f, 104.66f }.weighed(487.28025f),
    Solid{ Solid::CYLINDER, 0.f, -7.45f, 104.66f, 1.8f, 2.1f }.weighed(23.51294f),
};
inline const Of open_piano_of[] = { Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::BEECH };
inline const Solid open_piano_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 96.f, 50.f, 4.f },
    { Solid::BOX, -46.f, 0.f, 0.f, 4.f, 4.f, 681.6f },
    { Solid::BOX, 46.f, 0.f, 0.f, 4.f, 4.f, 681.6f },
    { Solid::BOX, 0.f, 0.f, 68.f, 96.f, 50.f, 4.f },
    { Solid::BOX, 0.f, 0.f, 681.6f, 96.f, 4.f, 4.f },
    { Solid::BOX, -39.5f, 10.475f, 71.8f, 7.3f, 21.05f, 609.8f },
    { Solid::BOX, -32.4f, 10.475f, 71.8f, 7.1f, 21.05f, 609.8f },
    { Solid::BOX, -25.8f, 10.475f, 71.8f, 8.3f, 21.05f, 609.8f },
    { Solid::BOX, -18.6f, 10.475f, 71.8f, 8.3f, 21.05f, 609.8f },
    { Solid::BOX, -11.4f, 10.475f, 71.8f, 8.3f, 21.05f, 609.8f },
    { Solid::BOX, -4.2f, 10.475f, 71.8f, 8.3f, 21.05f, 609.8f },
    { Solid::BOX, 2.5f, 10.475f, 71.8f, 7.3f, 21.05f, 609.8f },
    { Solid::BOX, 9.f, 10.475f, 71.8f, 8.3f, 21.05f, 609.8f },
    { Solid::BOX, 16.2f, 10.475f, 71.8f, 8.3f, 21.05f, 609.8f },
    { Solid::BOX, 23.4f, 10.475f, 71.8f, 8.3f, 21.05f, 609.8f },
    { Solid::BOX, 30.6f, 10.475f, 71.8f, 8.3f, 21.05f, 609.8f },
    { Solid::BOX, 37.4f, 10.475f, 71.8f, 7.5f, 21.05f, 609.8f },
    { Solid::BOX, 42.f, 10.475f, 71.8f, 2.3f, 21.05f, 609.8f },
};
inline const Of oud_of[] = { Of::WALNUT, Of::ROSEWOOD, Of::WALNUT, Of::EBONY, Of::BONE, Of::WALNUT, Of::ROSEWOOD, Of::COPPER, Of::COPPER, Of::COPPER, Of::NYLON, Of::NYLON, Of::NYLON, Of::BONE, Of::BEECH };
inline const Solid oud_parts[] = {
    { Solid::BOX, 14.5f, 0.f, 0.f, 49.5f, 36.5f, 18.5f },
    { Solid::BOX, 10.35f, 0.f, 18.4f, 24.3f, 18.4f, 0.4f },
    { Solid::BOX, -19.5f, 0.f, 12.9f, 20.6f, 5.705f, 5.5f },
    { Solid::BOX, -19.6f, 0.f, 18.4f, 20.38f, 5.705f, 0.6f },
    { Solid::BOX, -29.75f, 0.f, 18.6f, 0.4f, 3.9f, 0.6f },
    { Solid::BOX, -33.12002f, 0.f, 2.59445f, 8.4167f, 16.4f, 15.7505f },
    { Solid::BOX, 28.75f, 0.f, 18.3f, 2.f, 14.5f, 1.2f },
    { Solid::BOX, -0.075f, -2.7905f, 19.045f, 59.55f, 2.849f, 0.71f },
    { Solid::BOX, -0.075f, -1.6743f, 19.055f, 59.55f, 2.0734f, 0.69f },
    { Solid::BOX, -0.075f, -0.5581f, 19.063f, 59.55f, 1.0418f, 0.674f },
    { Solid::BOX, -0.075f, 0.5581f, 19.054f, 59.55f, 1.0598f, 0.692f },
    { Solid::BOX, -0.075f, 1.6743f, 19.062f, 59.55f, 2.0594f, 0.676f },
    { Solid::BOX, -0.075f, 2.7905f, 19.068f, 59.55f, 3.063f, 0.664f },
    { Solid::BOX, 20.56f, -2.7f, 18.4f, 2.f, 10.44f, 5.6f },
};
inline const Of out_of[] = { Of::BRASS, Of::BRASS };
inline const Solid out_parts[] = {
    { Solid::BOX, -0.3f, 0.f, 0.f, 9.8f, 6.5f, 5.8f },
};
inline const Of overdriven_guitar_of[] = { Of::MAPLE, Of::MAPLE, Of::BONE, Of::BRASS, Of::BRASS, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::MAPLE, Of::NICKEL_SILVER, Of::CELLULOID, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid overdriven_guitar_parts[] = {
    Solid{ Solid::BOX, 22.37361f, -1.77f, 55.56767f, 46.f, 4.7f, 32.f, 0.f, -12.f }.weighed(4669.92f),
    Solid{ Solid::BOX, -14.30692f, -1.02f, 78.02473f, 32.f, 2.8f, 5.f, 0.f, -12.f }.weighed(315.84f),
    Solid{ Solid::BOX, -29.46821f, 0.78f, 84.52197f, 0.5f, 0.8f, 5.f, 0.f, -12.f }.weighed(3.8f),
    Solid{ Solid::BOX, 34.11138f, 0.99826f, 69.23784f, 2.f, 0.96349f, 8.3f, 0.f, -12.f }.weighed(135.94835f),
    Solid{ Solid::BOX, 39.00212f, 0.76984f, 68.19828f, 2.f, 0.62032f, 8.3f, 0.f, -12.f }.weighed(87.52712f),
    Solid{ Solid::BOX, 5.27852f, 1.28f, 74.15647f, 70.2f, 0.6f, 1.421f, 0.f, -12.f }.weighed(6.1776f),
    Solid{ Solid::BOX, 5.07389f, 1.28f, 73.43264f, 70.2f, 0.6f, 0.9326f, 0.f, -12.f }.weighed(4.46285f),
    Solid{ Solid::BOX, 4.86927f, 1.28f, 72.70881f, 70.2f, 0.6f, 0.4442f, 0.f, -12.f }.weighed(3.02655f),
    Solid{ Solid::BOX, 4.66464f, 1.28f, 71.74611f, 70.2f, 0.6f, 0.4442f, 0.f, -12.f }.weighed(1.86843f),
    Solid{ Solid::BOX, 4.46001f, 1.28f, 70.54456f, 70.2f, 0.6f, 0.9326f, 0.f, -12.f }.weighed(0.98831f),
    Solid{ Solid::BOX, 4.25539f, 1.28f, 69.34301f, 70.2f, 0.6f, 1.421f, 0.f, -12.f }.weighed(0.3861f),
    Solid{ Solid::BOX, -38.27154f, 0.58f, 81.73732f, 18.f, 3.2f, 10.8f, 0.f, -12.f }.weighed(347.88121f),
    Solid{ Solid::BOX, -7.21535f, 0.68f, 75.11397f, 45.5f, 0.2f, 5.f, 0.f, -12.f }.weighed(26.1f),
    Solid{ Solid::BOX, 24.56238f, 2.77f, 78.36575f, 1.8f, 2.7f, 0.1f, 0.f, -12.f }.weighed(0.67068f),
    Solid{ Solid::CYLINDER, 19.04702f, -1.77f, 0.f, 14.f, 1.45f }.weighed(1064.8587f),
    Solid{ Solid::CYLINDER, 19.04702f, -1.77f, 0.f, 1.f, 58.40964f }.weighed(271.94596f),
    Solid{ Solid::BOX, 19.04702f, -1.77f, 58.40964f, 2.6f, 7.02f, 4.36f }.weighed(159.4696f),
};
inline const Of paired_disc_of[] = { Of::SPRING_STEEL, Of::MAPLE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid paired_disc_parts[] = {
    Solid{ Solid::BOX, 0.f, -6.85f, 104.f, 38.f, 38.f, 2.6f }.weighed(1326.91449f),
    Solid{ Solid::BOX, 0.f, 9.15f, 111.6f, 1.4f, 33.4f, 1.4f }.weighed(29.86644f),
    Solid{ Solid::CYLINDER, 0.f, -6.85f, 0.f, 14.23918f, 1.45f }.weighed(1091.33967f),
    Solid{ Solid::CYLINDER, 0.f, -6.85f, 0.f, 1.f, 104.66f }.weighed(487.28025f),
    Solid{ Solid::CYLINDER, 0.f, -6.85f, 104.66f, 1.8f, 2.1f }.weighed(23.51294f),
};
inline const Of pan_pipes_of[] = { Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::CANE, Of::CANE, Of::CANE, Of::CANE, Of::CANE, Of::CANE, Of::CANE, Of::CANE, Of::CANE, Of::CANE, Of::CANE, Of::CANE, Of::CANE, Of::CANE, Of::CANE, Of::NICKEL_SILVER, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid pan_pipes_parts[] = {
    Solid{ Solid::BOX, 0.f, -0.7375f, 143.f, 28.5f, 0.3f, 0.8f }.weighed(4.1724f),
    Solid{ Solid::BOX, 0.f, 1.3625f, 143.f, 28.5f, 0.3f, 0.8f }.weighed(4.1724f),
    Solid{ Solid::BOX, 0.f, -0.7375f, 136.7f, 28.5f, 0.3f, 0.8f }.weighed(4.1724f),
    Solid{ Solid::BOX, 0.f, 1.3625f, 136.7f, 28.5f, 0.3f, 0.8f }.weighed(4.1724f),
    Solid{ Solid::BOX, -13.3f, 0.3125f, 121.f, 2.08f, 2.08f, 25.f }.weighed(19.28694f),
    Solid{ Solid::BOX, -11.4f, 0.3125f, 122.403f, 2.08f, 2.08f, 23.597f }.weighed(18.23792f),
    Solid{ Solid::BOX, -9.5f, 0.3125f, 123.728f, 2.08f, 2.08f, 22.272f }.weighed(17.24722f),
    Solid{ Solid::BOX, -7.6f, 0.3125f, 124.978f, 2.08f, 2.08f, 21.022f }.weighed(16.3126f),
    Solid{ Solid::BOX, -5.7f, 0.3125f, 126.157f, 2.08f, 2.08f, 19.843f }.weighed(15.43106f),
    Solid{ Solid::BOX, -3.8f, 0.3125f, 127.271f, 2.08f, 2.08f, 18.729f }.weighed(14.59812f),
    Solid{ Solid::BOX, -1.9f, 0.3125f, 128.322f, 2.08f, 2.08f, 17.678f }.weighed(13.81229f),
    Solid{ Solid::BOX, 0.f, 0.3125f, 129.315f, 2.08f, 2.08f, 16.685f }.weighed(13.06983f),
    Solid{ Solid::BOX, 1.9f, 0.3125f, 130.251f, 2.08f, 2.08f, 15.749f }.weighed(12.36998f),
    Solid{ Solid::BOX, 3.8f, 0.3125f, 131.135f, 2.08f, 2.08f, 14.865f }.weighed(11.70901f),
    Solid{ Solid::BOX, 5.7f, 0.3125f, 131.969f, 2.08f, 2.08f, 14.031f }.weighed(11.08543f),
    Solid{ Solid::BOX, 7.6f, 0.3125f, 132.757f, 2.08f, 2.08f, 13.243f }.weighed(10.49625f),
    Solid{ Solid::BOX, 9.5f, 0.3125f, 133.5f, 2.08f, 2.08f, 12.5f }.weighed(9.94071f),
    Solid{ Solid::BOX, 11.4f, 0.3125f, 134.202f, 2.08f, 2.08f, 11.798f }.weighed(9.41582f),
    Solid{ Solid::BOX, 13.3f, 0.3125f, 134.864f, 2.08f, 2.08f, 11.136f }.weighed(8.92084f),
    Solid{ Solid::BOX, 0.f, -0.1625f, 146.3f, 28.5f, 2.7f, 2.6f }.weighed(50.35916f),
    Solid{ Solid::CYLINDER, 0.f, -0.7375f, 0.f, 16.60218f, 1.45f }.weighed(1377.07403f),
    Solid{ Solid::CYLINDER, 0.f, -0.7375f, 0.f, 1.f, 134.76f }.weighed(627.42104f),
    Solid{ Solid::BOX, 0.f, -0.7375f, 134.76f, 15.675f, 2.6f, 2.f }.weighed(62.43666f),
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
    { Solid::BOX, -29.7f, 0.f, 0.f, 57.f, 46.f, 16.f },
    { Solid::BOX, 5.52f, -4.5f, 6.9f, 18.8f, 3.2f, 2.2f },
    { Solid::BOX, 5.52f, -10.8f, 6.9f, 18.8f, 3.2f, 2.2f },
    { Solid::BOX, 5.52f, -17.1f, 6.9f, 18.8f, 3.2f, 2.2f },
    { Solid::BOX, 5.52f, 23.4f, 6.9f, 18.8f, 3.2f, 2.2f },
    { Solid::BOX, 5.52f, 4.5f, 6.9f, 18.8f, 3.2f, 2.2f },
    { Solid::BOX, 5.52f, 10.8f, 6.9f, 18.8f, 3.2f, 2.2f },
    { Solid::BOX, 5.52f, 17.1f, 6.9f, 18.8f, 3.2f, 2.2f },
    { Solid::BOX, -47.2f, -6.5f, 16.f, 17.67f, 17.67f, 173.f },
    { Solid::BOX, 7.5f, 0.f, 15.4f, 92.4f, 56.2f, 121.488f },
    { Solid::BOX, 10.852f, 0.f, 2.5f, 96.704f, 56.2f, 134.1f },
    { Solid::BOX, 2.95f, -6.5f, 138.4f, 113.3f, 13.f, 43.3f },
    { Solid::BOX, 2.5f, -1.8f, 75.12957f, 100.f, 2.6f, 67.58277f },
    { Solid::BOX, -32.77565f, -5.64784f, 19.48f, 7.7287f, 13.10432f, 155.84326f },
    { Solid::BOX, -25.13739f, -5.6383f, 29.66435f, 7.7287f, 13.12341f, 138.29539f },
    { Solid::BOX, -17.49913f, -5.62875f, 39.8487f, 7.7287f, 13.1425f, 122.33137f },
    { Solid::BOX, -9.86087f, -5.64459f, 50.03304f, 7.7287f, 13.11082f, 108.85619f },
    { Solid::BOX, -2.22261f, -5.63905f, 60.21739f, 7.7287f, 13.12191f, 99.11859f },
    { Solid::BOX, 5.41565f, -5.6335f, 70.40174f, 7.7287f, 13.133f, 91.41201f },
    { Solid::BOX, 13.05391f, -5.62795f, 80.58609f, 7.7287f, 13.14409f, 83.67123f },
    { Solid::BOX, 20.69217f, -5.62241f, 90.77043f, 7.7287f, 13.15518f, 74.51779f },
    { Solid::BOX, 28.33043f, -5.61775f, 100.95478f, 7.7287f, 13.1645f, 64.24166f },
    { Solid::BOX, 35.9687f, -5.61539f, 111.13913f, 7.7287f, 13.16923f, 52.01003f },
    { Solid::BOX, 43.60696f, -5.61302f, 121.32348f, 7.7287f, 13.17395f, 37.09861f },
    { Solid::BOX, 50.29043f, -5.61125f, 131.50783f, 5.81913f, 13.1775f, 20.12008f },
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
    Solid{ Solid::BOX, 5.7f, -0.7775f, 144.92f, 20.5f, 2.16f, 2.16f }.weighed(44.07921f),
    Solid{ Solid::BOX, -10.25f, -0.7775f, 144.92f, 11.4f, 2.16f, 2.16f }.weighed(35.67027f),
    Solid{ Solid::BOX, -15.7f, -0.7775f, 144.81332f, 0.5f, 2.37336f, 2.37336f }.weighed(23.60233f),
    Solid{ Solid::BOX, -10.05f, 0.2275f, 145.25f, 0.8f, 0.075f, 1.5f }.weighed(0.80369f),
    Solid{ Solid::BOX, 3.f, 0.4812f, 144.f, 13.5f, 2.04437f, 2.9f }.weighed(37.3287f),
    Solid{ Solid::BOX, 12.05f, 0.38803f, 145.79124f, 2.8f, 3.15228f, 2.3362f }.weighed(10.27006f),
    Solid{ Solid::BOX, 0.95f, -0.61861f, 143.24829f, 11.4f, 2.52793f, 2.67821f }.weighed(22.86173f),
    Solid{ Solid::CYLINDER, 0.f, -0.7775f, 0.f, 17.39343f, 1.45f }.weighed(1482.53724f),
    Solid{ Solid::CYLINDER, 0.f, -0.7775f, 0.f, 1.f, 143.13f }.weighed(666.39042f),
    Solid{ Solid::BOX, 0.f, -0.7775f, 143.13f, 2.6f, 4.18f, 4.36f }.weighed(96.05581f),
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
    Solid{ Solid::CYLINDER, 0.f, 3.7f, 0.f, 14.03808f, 1.45f }.weighed(1069.04531f),
    Solid{ Solid::CYLINDER, 0.f, 3.7f, 0.f, 1.f, 54.96f }.weighed(255.88498f),
    Solid{ Solid::BOX, 0.f, 3.7f, 54.96f, 36.f, 24.1f, 2.f }.weighed(1329.1632f),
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
inline const Of plucked_cello_of[] = { Of::MAPLE, Of::MAPLE, Of::ROSEWOOD, Of::BONE, Of::MAPLE, Of::EBONY, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::MAPLE, Of::CELLULOID, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid plucked_cello_parts[] = {
    Solid{ Solid::BOX, 21.1738f, -4.3f, 48.73364f, 74.49142f, 20.2f, 50.63444f }.weighed(2214.08783f),
    Solid{ Solid::BOX, -27.2445f, 5.7f, 80.9355f, 28.f, 6.4f, 5.f, 0.f, -12.f }.weighed(631.68f),
    Solid{ Solid::BOX, -12.08321f, 9.6f, 74.39242f, 59.f, 1.4f, 5.2f, 0.f, -12.f }.weighed(358.6492f),
    Solid{ Solid::BOX, -40.93857f, 10.5f, 86.80286f, 0.5f, 0.7f, 4.8f, 0.f, -12.f }.weighed(3.192f),
    Solid{ Solid::BOX, 26.55362f, 10.0148f, 70.24691f, 2.f, 8.5704f, 9.f, 0.f, -12.f }.weighed(108.75837f),
    Solid{ Solid::BOX, 46.60564f, 6.00906f, 64.8105f, 18.f, 3.28188f, 8.f, 0.f, -12.f }.weighed(529.30092f),
    Solid{ Solid::BOX, 3.36434f, 10.975f, 72.21289f, 89.7f, 6.85f, 1.754f, 0.f, -12.f }.weighed(7.99752f),
    Solid{ Solid::BOX, 3.15202f, 10.975f, 71.518f, 89.7f, 6.85f, 1.1324f, 0.f, -12.f }.weighed(5.55302f),
    Solid{ Solid::BOX, 2.9397f, 10.975f, 70.82313f, 89.7f, 6.85f, 0.5108f, 0.f, -12.f }.weighed(3.55368f),
    Solid{ Solid::BOX, 2.72738f, 10.975f, 69.82424f, 89.7f, 6.85f, 0.5108f, 0.f, -12.f }.weighed(1.99894f),
    Solid{ Solid::BOX, 2.51506f, 10.975f, 68.52135f, 89.7f, 6.85f, 1.1324f, 0.f, -12.f }.weighed(0.88848f),
    Solid{ Solid::BOX, 2.30274f, 10.975f, 67.21846f, 89.7f, 6.85f, 1.754f, 0.f, -12.f }.weighed(0.49985f),
    Solid{ Solid::BOX, -49.25282f, 10.5f, 85.19199f, 17.f, 6.4f, 8.2f, 0.f, -12.f }.weighed(234.52529f),
    Solid{ Solid::BOX, 16.3786f, 11.89f, 79.85024f, 1.8f, 2.7f, 0.1f, 0.f, -12.f }.weighed(0.67068f),
    Solid{ Solid::CYLINDER, 7.8702f, -4.3f, 0.f, 14.8319f, 1.45f }.weighed(1158.89734f),
    Solid{ Solid::CYLINDER, 7.8702f, -4.3f, 0.f, 1.f, 59.25239f }.weighed(275.86967f),
    Solid{ Solid::BOX, 7.8702f, -4.3f, 59.25239f, 2.6f, 22.52f, 4.36f }.weighed(505.566f),
};
inline const Of prism_of[] = { Of::WALNUT, Of::GLASS, Of::WALNUT };
inline const Solid prism_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 40.f, 16.f, 3.f },
    { Solid::BOX, 0.f, 0.f, 3.f, 36.f, 14.f, 33.f },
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
inline const Of recorder_of[] = { Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::RUBBER, Of::RUBBER, Of::RUBBER, Of::RUBBER, Of::RUBBER, Of::RUBBER, Of::RUBBER, Of::RUBBER, Of::RUBBER, Of::RUBBER, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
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
    Solid{ Solid::CYLINDER, -0.36821f, -0.0116f, 0.f, 15.41381f, 1.45f }.weighed(1227.90292f),
    Solid{ Solid::CYLINDER, -0.36821f, -0.0116f, 0.f, 1.f, 129.7261f }.weighed(603.98401f),
    Solid{ Solid::BOX, 0.38753f, -0.0116f, 129.3761f, 3.6569f, 3.6569f, 3.f, 0.f, 32.f }.weighed(21.45846f),
};
inline const Of reed_piano_of[] = { Of::BIRCH_PLY, Of::IRON, Of::IRON, Of::IRON, Of::IRON, Of::IRON, Of::BIRCH_PLY, Of::BIRCH_PLY, Of::BIRCH_PLY, Of::ALUMINIUM, Of::BLACK_LACQUER, Of::BLACK_LACQUER, Of::EBONY, Of::EBONY, Of::ALUMINIUM, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::BEECH };
inline const Solid reed_piano_parts[] = {
    { Solid::BOX, 0.f, 0.f, 65.7f, 101.6f, 47.15f, 1.2f },
    { Solid::BOX, -45.2f, -19.6f, 0.f, 4.f, 4.f, 65.7f },
    { Solid::BOX, -45.2f, 19.6f, 0.f, 4.f, 4.f, 65.7f },
    { Solid::BOX, 45.2f, -19.6f, 0.f, 4.f, 4.f, 65.7f },
    { Solid::BOX, 45.2f, 19.6f, 0.f, 4.f, 4.f, 65.7f },
    { Solid::BOX, 0.f, 13.f, 0.f, 8.4f, 23.f, 65.7f },
    { Solid::BOX, -47.4f, 0.05f, 65.85f, 6.8f, 47.1f, 11.5f },
    { Solid::BOX, 47.4f, 0.05f, 65.85f, 6.8f, 47.1f, 11.5f },
    { Solid::BOX, 0.f, -0.125f, 65.9f, 101.6f, 46.9f, 14.f },
    { Solid::BOX, 0.f, -9.275f, 66.9f, 92.f, 24.85f, 7.8f },
    { Solid::BOX, 0.f, -5.4f, 74.7f, 101.6f, 25.f, 6.5f },
    { Solid::BOX, 0.f, -9.4f, 80.8f, 101.6f, 28.4f, 3.f },
    { Solid::BOX, -26.25f, -9.4f, 83.02872f, 25.1f, 14.8f, 1.12128f },
    { Solid::BOX, 26.25f, -9.4f, 83.02872f, 25.1f, 14.8f, 1.12128f },
    { Solid::BOX, 0.f, -10.125f, 66.9f, 92.f, 14.35f, 12.65f },
    { Solid::BOX, -39.44792f, 2.35494f, 69.9f, 10.35416f, 37.10989f, 9.3f },
    { Solid::BOX, -29.95f, 2.75494f, 69.9f, 10.55f, 36.30989f, 9.3f },
    { Solid::BOX, -19.975f, 3.15494f, 69.9f, 11.7f, 35.50989f, 9.3f },
    { Solid::BOX, -9.90208f, 3.55494f, 69.9f, 10.35417f, 34.70989f, 9.3f },
    { Solid::BOX, -0.40417f, 3.95494f, 69.9f, 10.15833f, 33.90989f, 9.3f },
    { Solid::BOX, 9.0885f, 4.35494f, 69.9f, 9.973f, 33.10989f, 9.3f },
    { Solid::BOX, 18.4885f, 4.75494f, 69.9f, 9.973f, 32.30989f, 9.3f },
    { Solid::BOX, 27.901f, 5.15494f, 69.9f, 9.998f, 31.50989f, 9.3f },
    { Solid::BOX, 37.69792f, 5.55494f, 69.9f, 9.59583f, 30.70989f, 9.3f },
    { Solid::BOX, 43.475f, 5.95494f, 69.9f, 2.3f, 29.90989f, 9.3f },
};
inline const Of robot_of[] = { Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH };
inline const Solid robot_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 35.f, 58.f, 48.f },
    { Solid::BOX, 0.f, 0.f, 48.f, 23.f, 30.f, 58.f },
    { Solid::BOX, 3.f, 0.f, 100.f, 14.f, 104.f, 10.f },
    { Solid::BOX, 6.f, 0.f, 110.f, 22.f, 19.f, 28.f },
    { Solid::BOX, 23.f, -20.f, 74.f, 30.f, 19.f, 24.f },
    { Solid::BOX, 23.f, 20.f, 74.f, 30.f, 19.f, 24.f },
};
inline const Of room_kick_of[] = { Of::BEECH, Of::MAPLE_PLY, Of::CALFSKIN, Of::MAPLE, Of::BEECH };
inline const Solid room_kick_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 28.f, 28.f, 2.f },
    { Solid::BOX, 0.f, 0.f, 2.f, 57.52f, 57.52f, 40.6f },
    { Solid::BOX, 0.f, 0.f, 42.6f, 55.8f, 55.8f, 0.05f },
    { Solid::BOX, 0.f, 16.f, 47.65f, 1.4f, 33.4f, 1.4f },
};
inline const Of room_snare_of[] = { Of::MAPLE_PLY, Of::CALFSKIN, Of::MAPLE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::BEECH };
inline const Solid room_snare_parts[] = {
    Solid{ Solid::BOX, 0.f, -7.02f, 53.5f, 37.32f, 37.32f, 16.5f }.weighed(2282.89509f),
    Solid{ Solid::BOX, 0.f, -7.02f, 70.f, 35.6f, 35.6f, 0.05f }.weighed(59.72293f),
    Solid{ Solid::BOX, 0.f, 8.98f, 75.05f, 1.4f, 33.4f, 1.4f }.weighed(29.86644f),
    Solid{ Solid::CYLINDER, 0.f, 10.33f, 0.f, 0.86f, 53.5f }.weighed(212.37983f),
    Solid{ Solid::CYLINDER, -15.02554f, -15.695f, 0.f, 0.86f, 53.5f }.weighed(212.37983f),
    Solid{ Solid::CYLINDER, 15.02554f, -15.695f, 0.f, 0.86f, 53.5f }.weighed(212.37983f),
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
    Solid{ Solid::BOX, 0.f, 7.9105f, 71.33f, 65.4f, 5.8f, 1.6f }.weighed(83.38027f),
    Solid{ Solid::CYLINDER, 0.f, -4.4605f, 0.f, 14.f, 1.45f }.weighed(1064.8587f),
    Solid{ Solid::CYLINDER, 0.f, -4.4605f, 0.f, 1.f, 52.06f }.weighed(242.38305f),
    Solid{ Solid::BOX, 0.f, -4.4605f, 52.06f, 14.f, 13.1f, 2.f }.weighed(280.9688f),
};
inline const Of saron_of[] = { Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::BRONZE, Of::BRONZE, Of::BRONZE, Of::BRONZE, Of::BRONZE, Of::BRONZE, Of::BRONZE, Of::BEECH, Of::BEECH };
inline const Solid saron_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 64.f, 22.f, 2.8f },
    { Solid::BOX, -31.f, 0.f, 0.9f, 7.f, 20.f, 24.9f },
    { Solid::BOX, 31.f, 0.f, 0.9f, 7.f, 20.f, 24.9f },
    { Solid::BOX, 0.f, 0.f, 1.7f, 54.f, 20.f, 18.8f },
    { Solid::BOX, -23.f, 0.f, 20.3f, 5.8f, 26.4f, 3.f },
    { Solid::BOX, -15.33333f, 0.f, 20.3f, 5.66667f, 25.23333f, 3.f },
    { Solid::BOX, -7.66667f, 0.f, 20.3f, 5.53333f, 24.06667f, 3.f },
    { Solid::BOX, 0.f, 0.f, 20.3f, 5.4f, 22.9f, 3.f },
    { Solid::BOX, 7.66667f, 0.f, 20.3f, 5.26667f, 21.73333f, 3.f },
    { Solid::BOX, 15.33333f, 0.f, 20.3f, 5.13333f, 20.56667f, 3.f },
    { Solid::BOX, 23.f, 0.f, 20.3f, 5.f, 19.4f, 3.f },
    { Solid::BOX, 0.f, 25.f, 29.3f, 9.6f, 26.f, 4.f },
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
inline const Of shakuhachi_of[] = { Of::CANE, Of::CANE, Of::EBONY, Of::RUBBER, Of::RUBBER, Of::RUBBER, Of::RUBBER, Of::RUBBER, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid shakuhachi_parts[] = {
    Solid{ Solid::BOX, 7.0533f, -0.06967f, 97.75697f, 5.4f, 5.4f, 27.048f, 0.f, 32.f }.weighed(142.77617f),
    Solid{ Solid::BOX, -7.57247f, -0.06967f, 121.20216f, 3.48575f, 3.48575f, 28.152f, 0.f, 32.f }.weighed(97.37873f),
    Solid{ Solid::BOX, -14.81965f, 1.48063f, 144.75664f, 1.62f, 0.42f, 1.12f, 0.f, 32.f }.weighed(0.14507f),
    Solid{ Solid::BOX, -1.96381f, 2.02439f, 123.82996f, 1.16f, 2.26f, 2.24f, 0.f, 32.f }.weighed(1.33195f),
    Solid{ Solid::BOX, 1.00374f, 2.02528f, 119.08089f, 1.16f, 2.26f, 2.24f, 0.f, 32.f }.weighed(1.33195f),
    Solid{ Solid::BOX, 4.22962f, 2.05058f, 113.87335f, 1.21f, 2.31f, 2.315f, 0.f, 32.f }.weighed(1.38368f),
    Solid{ Solid::BOX, 7.08456f, 2.12188f, 109.25944f, 1.26f, 2.36f, 2.39f, 0.f, 32.f }.weighed(1.4374f),
    Solid{ Solid::BOX, -4.93135f, -2.17189f, 128.57903f, 1.16f, 2.26f, 2.24f, 0.f, 32.f }.weighed(1.33195f),
    Solid{ Solid::CYLINDER, -1.22051f, -0.06967f, 0.f, 14.64683f, 1.45f }.weighed(1137.50745f),
    Solid{ Solid::CYLINDER, -1.22051f, -0.06967f, 0.f, 1.f, 120.01514f }.weighed(558.77133f),
    Solid{ Solid::BOX, -0.11333f, -0.06967f, 119.66514f, 4.48574f, 4.48574f, 3.f, 0.f, 32.f }.weighed(27.47341f),
};
inline const Of singer_of[] = { Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH };
inline const Solid singer_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 0.f, 14.f, 6.f },
    { Solid::CYLINDER, 0.f, 0.f, 6.f, 7.f, 36.f },
    { Solid::BOX, -5.f, 0.f, 42.f, 16.f, 5.f, 31.f },
    { Solid::BOX, 1.f, 0.f, 53.f, 24.f, 32.f, 31.f },
};
inline const Of singwheel_of[] = { Of::WALNUT, Of::WALNUT, Of::WALNUT };
inline const Solid singwheel_parts[] = {
    { Solid::BOX, 4.2f, 0.f, 0.f, 8.4f, 17.f, 15.f },
    { Solid::CYLINDER, 0.f, 0.f, 0.f, 1.8f, 15.f },
};
inline const Of sitar_of[] = { Of::CEDAR, Of::CEDAR, Of::CEDAR, Of::BRASS, Of::ROSEWOOD, Of::BONE, Of::BONE, Of::BRONZE, Of::BRONZE, Of::BRONZE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::BEECH };
inline const Solid sitar_parts[] = {
    { Solid::BOX, 41.f, 0.f, 0.f, 40.f, 35.f, 18.1f },
    { Solid::BOX, -29.5f, 0.f, 0.2f, 18.4f, 18.4f, 18.4f },
    { Solid::BOX, -16.75f, 0.f, 13.7f, 86.7f, 9.1f, 4.6f },
    { Solid::BOX, -6.3896f, 0.f, 18.1f, 55.94268f, 8.71617f, 2.f },
    { Solid::BOX, -22.75f, 0.f, 14.7f, 70.7f, 29.f, 6.8f },
    { Solid::BOX, 47.5f, 0.f, 17.5f, 5.8f, 7.6f, 5.f },
    { Solid::BOX, 60.3f, 0.f, 18.2f, 1.4f, 6.f, 1.2f },
    { Solid::BOX, 10.65f, -2.448f, 19.264f, 99.5f, 0.848f, 3.172f },
    { Solid::BOX, 10.65f, -1.224f, 19.271f, 99.5f, 0.546f, 3.158f },
    { Solid::BOX, 10.65f, 0.f, 19.277f, 99.5f, 0.246f, 3.146f },
    { Solid::BOX, 10.65f, 1.224f, 19.2835f, 99.5f, 0.521f, 3.133f },
    { Solid::BOX, 10.65f, 2.448f, 19.286f, 99.5f, 0.804f, 3.128f },
    { Solid::BOX, 15.15f, 1.f, 18.2f, 90.7f, 6.f, 1.3f },
    { Solid::BOX, 36.68f, -2.4f, 21.1f, 2.8f, 9.48f, 5.6f },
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
inline const Of soprano_sax_of[] = { Of::BRASS, Of::BRASS, Of::BRASS, Of::RUBBER, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid soprano_sax_parts[] = {
    Solid{ Solid::BOX, 0.f, 0.f, 84.8f, 4.8f, 4.8f, 49.2f }.weighed(216.66897f),
    Solid{ Solid::BOX, 0.f, 0.f, 74.9f, 9.2f, 9.2f, 10.f }.weighed(91.00876f),
    Solid{ Solid::BOX, 0.f, 0.f, 132.95686f, 2.08627f, 2.08627f, 7.98627f }.weighed(16.80647f),
    Solid{ Solid::BOX, 0.f, 0.f, 139.9f, 2.08f, 2.78f, 6.1f }.weighed(21.9329f),
    Solid{ Solid::BOX, 0.f, -1.425f, 86.9f, 3.3f, 4.85f, 25.952f }.weighed(217.36392f),
    Solid{ Solid::BOX, -0.85f, 1.70953f, 116.1f, 4.1f, 2.32085f, 8.6f }.weighed(68.33951f),
    Solid{ Solid::BOX, -1.34839f, 2.0045f, 104.2f, 4.4475f, 2.78799f, 8.4f }.weighed(73.39294f),
    Solid{ Solid::BOX, 1.939f, 1.93495f, 93.6f, 3.32185f, 4.39704f, 10.f }.weighed(85.66158f),
    Solid{ Solid::BOX, -0.8f, 2.61275f, 85.6f, 5.4f, 2.3201f, 7.8f }.weighed(77.03295f),
    Solid{ Solid::BOX, 1.39757f, 1.17433f, 121.6f, 2.39446f, 3.63073f, 10.8f }.weighed(73.42627f),
    Solid{ Solid::BOX, -1.87383f, -0.65086f, 107.1f, 2.59648f, 4.04907f, 15.f }.weighed(93.83175f),
    Solid{ Solid::BOX, 0.7875f, -1.42614f, 123.7f, 3.025f, 2.14297f, 7.8f }.weighed(47.3767f),
    Solid{ Solid::CYLINDER, 0.f, -6.1f, 0.f, 15.35801f, 1.45f }.weighed(1221.17072f),
    Solid{ Solid::CYLINDER, 0.f, -6.1f, 0.f, 1.f, 112.844f }.weighed(525.38364f),
    Solid{ Solid::BOX, 0.f, -4.02404f, 112.094f, 1.5f, 4.15191f, 1.5f }.weighed(57.22884f),
    Solid{ Solid::BOX, 0.f, 0.f, 111.344f, 4.29618f, 4.29618f, 3.f }.weighed(26.09776f),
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
inline const Of steel_guitar_of[] = { Of::MAPLE, Of::MAPLE, Of::ROSEWOOD, Of::BONE, Of::EBONY, Of::EBONY, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRUCE, Of::MAPLE, Of::NICKEL_SILVER, Of::CELLULOID, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid steel_guitar_parts[] = {
    Solid{ Solid::BOX, 26.52444f, -2.17f, 54.11232f, 48.15181f, 10.2f, 39.82892f }.weighed(696.35942f),
    Solid{ Solid::BOX, -12.35692f, 1.53f, 78.60689f, 30.9f, 3.6f, 5.f, 0.f, -12.f }.weighed(392.121f),
    Solid{ Solid::BOX, -5.26535f, 3.53f, 75.53593f, 45.f, 0.6f, 5.2f, 0.f, -12.f }.weighed(117.234f),
    Solid{ Solid::BOX, -27.27367f, 4.03f, 85.03561f, 0.5f, 0.7f, 4.8f, 0.f, -12.f }.weighed(3.192f),
    Solid{ Solid::BOX, 36.30592f, 3.78965f, 69.80038f, 2.f, 1.8807f, 8.f, 0.f, -12.f }.weighed(33.70217f),
    Solid{ Solid::BOX, 38.26222f, 3.57279f, 69.38456f, 2.f, 1.51443f, 8.f, 0.f, -12.f }.weighed(27.13855f),
    Solid{ Solid::BOX, 5.98661f, 4.53f, 75.12364f, 67.2f, 0.6f, 1.384f, 0.f, -12.f }.weighed(5.915f),
    Solid{ Solid::BOX, 5.78967f, 4.53f, 74.42876f, 67.2f, 0.6f, 0.9104f, 0.f, -12.f }.weighed(4.10721f),
    Solid{ Solid::BOX, 5.59274f, 4.53f, 73.73389f, 67.2f, 0.6f, 0.4368f, 0.f, -12.f }.weighed(2.62848f),
    Solid{ Solid::BOX, 5.3958f, 4.53f, 72.80739f, 67.2f, 0.6f, 0.4368f, 0.f, -12.f }.weighed(1.47852f),
    Solid{ Solid::BOX, 5.19887f, 4.53f, 71.64926f, 67.2f, 0.6f, 0.9104f, 0.f, -12.f }.weighed(0.65715f),
    Solid{ Solid::BOX, 5.00194f, 4.53f, 70.49114f, 67.2f, 0.6f, 1.384f, 0.f, -12.f }.weighed(0.36969f),
    Solid{ Solid::BOX, 22.22059f, 2.93f, 69.97636f, 11.7f, 0.4f, 11.7f, 0.f, -12.f }.weighed(0.001f),
    Solid{ Solid::BOX, -38.37565f, 3.83f, 82.15315f, 22.7f, 3.2f, 10.8f, 0.f, -12.f }.weighed(389.23369f),
    Solid{ Solid::BOX, -5.02082f, 3.93f, 75.52979f, 45.5f, 0.2f, 5.f, 0.f, -12.f }.weighed(26.1f),
    Solid{ Solid::BOX, 26.75692f, 5.92f, 78.78158f, 1.8f, 2.7f, 0.1f, 0.f, -12.f }.weighed(0.67068f),
    Solid{ Solid::CYLINDER, 7.23051f, -2.17f, 0.f, 16.70775f, 1.45f }.weighed(1390.86135f),
    Solid{ Solid::CYLINDER, 7.23051f, -2.17f, 0.f, 1.f, 63.25737f }.weighed(294.51621f),
    Solid{ Solid::BOX, 7.23051f, -2.17f, 63.25737f, 2.6f, 12.52f, 4.36f }.weighed(282.278f),
};
inline const Of steel_marimba_of[] = { Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::BEECH };
inline const Solid steel_marimba_parts[] = {
    { Solid::BOX, -65.6f, 0.f, 0.f, 2.8f, 77.f, 80.f },
    { Solid::BOX, 65.6f, 0.f, 0.f, 2.8f, 77.f, 80.f },
    { Solid::BOX, 0.f, -5.6f, 76.8f, 134.f, 2.8f, 9.8f },
    { Solid::BOX, 0.f, -16.f, 77.2f, 134.f, 15.f, 2.8f },
    { Solid::BOX, 0.f, 5.6f, 76.8f, 134.f, 2.8f, 6.4f },
    { Solid::BOX, 0.f, 16.f, 77.2f, 134.f, 15.f, 2.8f },
    { Solid::BOX, -55.22381f, 0.20833f, 5.3f, 16.75238f, 71.58333f, 83.1f },
    { Solid::BOX, -37.79524f, 0.20833f, 21.10275f, 16.58571f, 67.41667f, 67.29725f },
    { Solid::BOX, -21.81905f, -0.20833f, 38.73411f, 19.32381f, 63.25f, 49.66589f },
    { Solid::BOX, -4.39048f, -0.20833f, 49.41162f, 19.15714f, 59.08333f, 38.98838f },
    { Solid::BOX, 13.0381f, -0.20833f, 57.4107f, 18.99048f, 54.91667f, 30.9893f },
    { Solid::BOX, 30.46667f, -0.20833f, 63.40325f, 18.82381f, 50.75f, 24.99675f },
    { Solid::BOX, 46.47619f, -0.20833f, 67.89259f, 15.81905f, 46.58333f, 20.50741f },
    { Solid::BOX, 58.09524f, 10.70833f, 70.65853f, 10.00952f, 21.41667f, 14.34147f },
    { Solid::BOX, -42.f, 30.05f, 90.3f, 3.8f, 33.9f, 3.8f },
    { Solid::BOX, -14.f, 30.05f, 90.3f, 3.8f, 33.9f, 3.8f },
    { Solid::BOX, 14.f, 30.05f, 90.3f, 3.8f, 33.9f, 3.8f },
    { Solid::BOX, 42.f, 30.05f, 90.3f, 3.8f, 33.9f, 3.8f },
};
inline const Of steel_pan_of[] = { Of::IRON, Of::CHROME, Of::SPRING_STEEL, Of::ALUMINIUM, Of::ALUMINIUM, Of::BEECH };
inline const Solid steel_pan_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 64.f, 64.f, 27.f },
    { Solid::BOX, 0.f, 0.f, 24.f, 65.4f, 6.f, 67.5f },
    { Solid::BOX, 0.f, -2.26467f, 62.95229f, 59.2f, 61.97096f, 33.19172f },
    { Solid::BOX, -16.f, 28.31278f, 85.98888f, 1.8f, 21.90943f, 7.48445f },
    { Solid::BOX, 16.f, 28.31278f, 85.98888f, 1.8f, 21.90943f, 7.48445f },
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
    { Solid::BOX, 0.f, 0.f, 0.f, 64.8f, 64.8f, 38.5f },
    { Solid::BOX, 0.f, 0.f, 24.f, 51.6f, 51.6f, 55.f },
    { Solid::BOX, 0.f, 0.f, 23.38f, 51.92f, 51.92f, 3.f },
    { Solid::BOX, 0.f, 0.f, 23.2f, 54.32f, 54.32f, 56.6f },
    { Solid::BOX, 0.f, 0.f, 78.9f, 50.8f, 50.8f, 1.f },
    { Solid::BOX, 3.5f, 19.f, 86.57f, 6.4f, 42.4f, 6.4f },
    { Solid::BOX, -8.5f, 15.f, 82.47f, 7.6f, 31.6f, 7.6f },
};
inline const Of synth_of[] = { Of::BEECH, Of::BEECH };
inline const Solid synth_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 60.f, 38.f, 14.f },
};
inline const Of tabla_of[] = { Of::WALNUT, Of::COPPER, Of::LEATHER, Of::CALFSKIN, Of::ROSEWOOD, Of::LEATHER, Of::CALFSKIN, Of::RUBBER, Of::RUBBER, Of::BEECH };
inline const Solid tabla_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 52.f, 30.f, 4.8f },
    { Solid::BOX, -15.5f, 0.f, 2.4f, 28.4f, 28.4f, 27.5f },
    { Solid::BOX, -15.5f, 0.f, 3.5f, 30.f, 30.f, 25.3f },
    { Solid::BOX, -15.5f, 0.f, 29.f, 26.4f, 26.4f, 2.2f },
    { Solid::BOX, 14.5f, 0.f, 2.2f, 19.6f, 19.6f, 26.5f },
    { Solid::BOX, 14.5f, 0.f, 2.995f, 24.f, 24.f, 24.91f },
    { Solid::BOX, 14.5f, 0.f, 27.9f, 16.6f, 16.6f, 2.f },
    { Solid::BOX, -15.5f, 9.f, 33.67f, 6.4f, 26.4f, 6.4f },
    { Solid::BOX, 14.5f, 10.f, 32.68f, 5.f, 25.f, 5.f },
};
inline const Of taiko_of[] = { Of::BLACK_LACQUER, Of::WALNUT, Of::IRON, Of::IRON, Of::CALFSKIN, Of::CALFSKIN, Of::MAPLE, Of::MAPLE, Of::BEECH };
inline const Solid taiko_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 48.16f, 48.16f, 23.6f },
    { Solid::BOX, 0.f, 0.f, 22.f, 56.f, 56.f, 60.f },
    { Solid::BOX, -29.4f, 0.f, 46.24f, 3.6f, 7.92f, 7.92f },
    { Solid::BOX, 29.4f, 0.f, 46.24f, 3.6f, 7.92f, 7.92f },
    { Solid::BOX, 0.f, 0.f, 21.7f, 50.4f, 50.4f, 4.2f },
    { Solid::BOX, 0.f, 0.f, 77.9f, 50.4f, 50.4f, 5.2f },
    { Solid::BOX, -4.5f, 22.f, 89.12f, 3.8f, 43.8f, 3.8f },
    { Solid::BOX, 4.5f, 22.f, 89.12f, 3.8f, 43.8f, 3.8f },
};
inline const Of tambourine_of[] = { Of::BEECH, Of::MAPLE, Of::CALFSKIN, Of::BRASS, Of::BRASS, Of::RUBBER, Of::BEECH };
inline const Solid tambourine_parts[] = {
    { Solid::BOX, 0.f, 11.3f, 0.f, 18.f, 14.f, 20.76f },
    { Solid::BOX, 0.f, 0.f, 16.f, 26.2f, 26.2f, 5.6f },
    { Solid::BOX, 0.f, 0.f, 20.9f, 26.f, 26.f, 1.4f },
    { Solid::BOX, -6.0933f, -1.66843f, 15.368f, 16.5866f, 26.06315f, 6.752f },
    { Solid::BOX, 9.61405f, -0.58242f, 15.368f, 9.5451f, 23.89113f, 6.752f },
    { Solid::BOX, 0.f, 9.f, 25.55f, 5.6f, 25.6f, 5.6f },
};
inline const Of tape_of[] = { Of::BRASS, Of::BRASS };
inline const Solid tape_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 10.9f, 14.1f, 7.9f },
};
inline const Of tapper_of[] = { Of::BEECH, Of::IRON, Of::MAPLE, Of::BEECH };
inline const Solid tapper_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 12.f, 12.f, 2.f },
    { Solid::BOX, 0.f, 0.f, 2.f, 1.6f, 1.6f, 76.7f },
    { Solid::BOX, 16.f, 0.f, 78.f, 33.4f, 1.4f, 1.4f },
};
inline const Of tenor_sax_of[] = { Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::RUBBER, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid tenor_sax_parts[] = {
    Solid{ Solid::BOX, 7.71067f, 0.f, 64.94319f, 20.526f, 7.726f, 14.126f }.weighed(241.42531f),
    Solid{ Solid::BOX, 7.71067f, 0.f, 83.25619f, 13.8f, 1.f, 1.f }.weighed(54.68884f),
    Solid{ Solid::BOX, 1.31067f, 0.f, 75.20619f, 6.95892f, 6.95892f, 64.69381f }.weighed(491.35046f),
    Solid{ Solid::BOX, 14.11067f, 0.f, 73.87098f, 8.924f, 8.924f, 16.65442f }.weighed(291.82819f),
    Solid{ Solid::BOX, 16.3f, 0.f, 87.03636f, 19.77866f, 15.4f, 20.12893f }.weighed(271.70991f),
    Solid{ Solid::BOX, -8.38933f, 0.f, 137.96152f, 23.27695f, 3.87695f, 13.65837f }.weighed(108.40223f),
    Solid{ Solid::BOX, -22.13933f, 0.f, 144.64f, 8.1f, 3.42f, 2.72f }.weighed(42.4228f),
    Solid{ Solid::BOX, 14.11067f, 3.228f, 74.90619f, 8.512f, 7.056f, 14.584f }.weighed(123.93746f),
    Solid{ Solid::BOX, 1.31067f, -1.96473f, 77.3062f, 3.3f, 5.92946f, 34.62853f }.weighed(285.20257f),
    Solid{ Solid::BOX, 13.71067f, 4.57448f, 75.80619f, 6.2f, 2.4413f, 12.5f }.weighed(137.06586f),
    Solid{ Solid::BOX, 0.66067f, 2.66908f, 113.5f, 4.5f, 2.43524f, 12.f }.weighed(110.22192f),
    Solid{ Solid::BOX, -0.14775f, 3.04718f, 94.3f, 4.92303f, 3.15246f, 13.1f }.weighed(127.58374f),
    Solid{ Solid::BOX, 4.21309f, 2.43755f, 78.5f, 4.08701f, 4.87622f, 16.7f }.weighed(156.69744f),
    Solid{ Solid::BOX, 3.60842f, 1.29621f, 123.3f, 2.73248f, 3.87104f, 14.4f }.weighed(113.11743f),
    Solid{ Solid::BOX, -1.63646f, -0.4007f, 98.25f, 2.82096f, 4.35468f, 21.35f }.weighed(152.61226f),
    Solid{ Solid::BOX, 2.06067f, -2.23974f, 127.3f, 3.1f, 2.18297f, 9.8f }.weighed(69.66854f),
    Solid{ Solid::CYLINDER, 1.31067f, -9.2f, 0.f, 19.50148f, 1.45f }.weighed(1787.4757f),
    Solid{ Solid::CYLINDER, 1.31067f, -9.2f, 0.f, 1.f, 112.08166f }.weighed(521.83431f),
    Solid{ Solid::BOX, 1.31067f, -6.0328f, 111.33166f, 1.5f, 6.3344f, 1.5f }.weighed(87.31171f),
    Solid{ Solid::BOX, 1.31067f, 0.f, 110.58166f, 6.1312f, 6.1312f, 3.f }.weighed(39.41465f),
};
inline const Of tenor_trombone_of[] = { Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid tenor_trombone_parts[] = {
    Solid{ Solid::BOX, -20.1f, 0.f, 144.1f, 11.5f, 3.8f, 3.8f }.weighed(196.80128f),
    Solid{ Solid::BOX, 15.65f, 0.f, 145.f, 71.f, 2.f, 11.2f }.weighed(225.4074f),
    Solid{ Solid::BOX, 21.1f, 0.f, 144.6f, 70.1f, 2.8f, 12.f }.weighed(236.12837f),
    Solid{ Solid::BOX, -36.7f, 0.f, 153.6f, 38.9f, 3.2f, 20.6f }.weighed(389.06905f),
    Solid{ Solid::BOX, -15.2325f, 0.f, 161.8f, 61.435f, 21.6f, 21.6f }.weighed(296.89985f),
    Solid{ Solid::CYLINDER, -15.55f, 0.f, 0.f, 18.67802f, 1.45f }.weighed(1664.21135f),
    Solid{ Solid::CYLINDER, -15.55f, 0.f, 0.f, 1.f, 143.338f }.weighed(667.35884f),
    Solid{ Solid::BOX, -15.55f, 0.f, 143.338f, 2.6f, 4.32f, 4.36f }.weighed(99.18184f),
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
    { Solid::BOX, 0.f, 0.f, 0.f, 57.f, 57.f, 85.f },
    { Solid::BOX, -20.6f, 0.f, 76.f, 36.4f, 36.4f, 16.5f },
    { Solid::BOX, -20.6f, 0.f, 79.465f, 38.4f, 38.4f, 13.53f },
    { Solid::BOX, -20.6f, 0.f, 92.4f, 35.6f, 35.6f, 1.f },
    { Solid::BOX, 19.3f, 0.f, 76.f, 33.8f, 33.8f, 16.5f },
    { Solid::BOX, 19.3f, 0.f, 79.465f, 35.8f, 35.8f, 13.53f },
    { Solid::BOX, 19.3f, 0.f, 92.4f, 33.f, 33.f, 1.f },
    { Solid::BOX, 0.f, -3.25f, 94.f, 11.f, 19.5f, 11.f },
    { Solid::BOX, -20.6f, 21.5f, 97.925f, 2.4f, 41.4f, 2.4f },
    { Solid::BOX, 19.3f, 21.5f, 97.925f, 2.4f, 41.4f, 2.4f },
    { Solid::BOX, 0.f, 11.5f, 107.8f, 2.4f, 28.4f, 2.4f },
};
inline const Of tine_piano_of[] = { Of::BIRCH_PLY, Of::IRON, Of::IRON, Of::IRON, Of::IRON, Of::IRON, Of::BIRCH_PLY, Of::BIRCH_PLY, Of::BIRCH_PLY, Of::BIRCH_PLY, Of::BLACK_LACQUER, Of::ALUMINIUM, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::BEECH };
inline const Solid tine_piano_parts[] = {
    { Solid::BOX, 0.f, 0.f, 64.9f, 115.f, 59.f, 1.9f },
    { Solid::BOX, -51.2f, -23.4f, 0.f, 4.f, 4.f, 64.9f },
    { Solid::BOX, -51.2f, 23.4f, 0.f, 4.f, 4.f, 64.9f },
    { Solid::BOX, 51.2f, -23.4f, 0.f, 4.f, 4.f, 64.9f },
    { Solid::BOX, 51.2f, 23.4f, 0.f, 4.f, 4.f, 64.9f },
    { Solid::BOX, 0.f, 13.f, 0.f, 8.4f, 23.f, 64.9f },
    { Solid::BOX, -29.575f, 0.f, 20.6f, 55.95f, 59.f, 61.1f },
    { Solid::BOX, 29.575f, 0.f, 20.6f, 55.95f, 59.f, 61.1f },
    { Solid::BOX, 0.f, -7.85f, 65.2f, 115.f, 43.3f, 16.4f },
    { Solid::BOX, 0.f, 19.8f, 66.3f, 115.f, 20.f, 5.2f },
    { Solid::BOX, 0.f, -9.f, 81.6f, 115.f, 41.f, 7.3f },
    { Solid::BOX, 0.f, -11.f, 66.8f, 105.5f, 32.4f, 13.85f },
    { Solid::BOX, 0.f, 2.6f, 76.05f, 104.f, 2.3f, 3.9f },
    { Solid::BOX, -45.46979f, 2.70449f, 70.9f, 10.06042f, 48.40899f, 9.4f },
    { Solid::BOX, -35.25f, 3.36074f, 70.9f, 11.7f, 47.09649f, 9.4f },
    { Solid::BOX, -25.42187f, 4.01699f, 70.9f, 10.84374f, 45.78399f, 9.4f },
    { Solid::BOX, -15.92396f, 4.67324f, 70.9f, 10.64791f, 44.47149f, 9.4f },
    { Solid::BOX, -6.42604f, 5.32949f, 70.9f, 10.45209f, 43.15899f, 9.4f },
    { Solid::BOX, 3.07188f, 5.98574f, 70.9f, 10.25624f, 41.84649f, 9.4f },
    { Solid::BOX, 12.56979f, 6.64199f, 70.9f, 10.06041f, 40.53399f, 9.4f },
    { Solid::BOX, 22.06771f, 7.29824f, 70.9f, 9.86458f, 39.22149f, 9.4f },
    { Solid::BOX, 31.87713f, 7.95449f, 70.9f, 10.29174f, 37.90899f, 9.4f },
    { Solid::BOX, 41.37504f, 8.61074f, 70.9f, 10.09592f, 36.59649f, 9.4f },
    { Solid::BOX, 48.175f, 9.26699f, 70.9f, 4.65f, 35.28399f, 9.4f },
};
inline const Of tonewheel_organ_of[] = { Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::MAPLE, Of::WALNUT, Of::IRON, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::BEECH };
inline const Solid tonewheel_organ_parts[] = {
    { Solid::BOX, 0.f, 0.f, 65.f, 123.8f, 73.7f, 4.6f },
    { Solid::BOX, -55.3f, 0.f, 0.f, 8.6f, 69.7f, 65.f },
    { Solid::BOX, -55.3f, 0.775f, 68.4f, 9.4f, 72.65f, 27.45f },
    { Solid::BOX, 55.3f, 0.f, 0.f, 8.6f, 69.7f, 65.f },
    { Solid::BOX, 55.3f, 0.775f, 68.4f, 9.4f, 72.65f, 27.45f },
    { Solid::BOX, 0.f, -0.8f, 68.95f, 123.8f, 72.9f, 28.55f },
    { Solid::BOX, 0.f, 29.35f, 0.f, 104.f, 70.3f, 20.25f },
    { Solid::BOX, 0.f, 16.7f, 70.3f, 108.2f, 34.6f, 23.7f },
    { Solid::BOX, 0.f, -20.4f, 69.6f, 108.8f, 28.f, 12.6f },
    { Solid::BOX, -36.3625f, 5.40449f, 72.80162f, 23.275f, 57.20899f, 10.19838f },
    { Solid::BOX, -27.78021f, 5.40449f, 72.80162f, 21.23958f, 57.20899f, 10.19838f },
    { Solid::BOX, -18.5375f, 5.40449f, 72.80162f, 20.525f, 57.20899f, 10.19838f },
    { Solid::BOX, -9.95521f, 5.40449f, 72.80162f, 18.48958f, 57.20899f, 10.19838f },
    { Solid::BOX, -0.7125f, 5.40449f, 72.80162f, 17.775f, 57.20899f, 10.19838f },
    { Solid::BOX, 7.86979f, 5.40449f, 72.80162f, 15.73958f, 57.20899f, 10.19838f },
    { Solid::BOX, 17.1125f, 5.40449f, 72.80162f, 15.025f, 57.20899f, 10.19838f },
    { Solid::BOX, 25.69479f, 5.40449f, 72.80162f, 12.98958f, 57.20899f, 10.19838f },
    { Solid::BOX, 34.9375f, 5.40449f, 72.80162f, 12.275f, 57.20899f, 10.19838f },
    { Solid::BOX, 43.51979f, 5.40449f, 72.80162f, 10.23958f, 57.20899f, 10.19838f },
    { Solid::BOX, 49.2375f, 5.40449f, 72.80162f, 2.475f, 57.20899f, 8.59838f },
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
inline const Of trumpet_of[] = { Of::RUBBER, Of::BRASS, Of::IRON, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BRASS };
inline const Solid trumpet_parts[] = {
    Solid{ Solid::BOX, -26.31283f, 4.5f, 143.6f, 7.f, 4.8f, 4.8f }.weighed(26.21188f),
    Solid{ Solid::BOX, -19.98133f, 4.5f, 144.641f, 6.263f, 2.718f, 2.718f }.weighed(104.36489f),
    Solid{ Solid::BOX, -2.11283f, -0.35f, 151.93374f, 8.1f, 8.f, 1.4f }.weighed(707.616f),
    Solid{ Solid::BOX, -4.51283f, 1.9f, 132.13374f, 2.2f, 2.2f, 20.5f }.weighed(134.90863f),
    Solid{ Solid::BOX, -8.28809f, 2.815f, 135.03374f, 9.05052f, 3.33f, 4.7f }.weighed(29.40148f),
    Solid{ Solid::BOX, -2.11283f, 1.9f, 132.13374f, 2.2f, 2.2f, 20.5f }.weighed(135.23308f),
    Solid{ Solid::BOX, -2.11283f, 3.70069f, 135.23374f, 1.5f, 5.10139f, 4.3f }.weighed(14.27733f),
    Solid{ Solid::BOX, 0.28717f, 1.9f, 132.13374f, 2.2f, 2.2f, 20.5f }.weighed(135.23308f),
    Solid{ Solid::BOX, 6.53218f, 2.815f, 135.03374f, 13.99002f, 3.33f, 4.7f }.weighed(45.42758f),
    Solid{ Solid::BOX, -0.28133f, 4.5f, 145.25f, 33.137f, 1.5f, 1.5f }.weighed(89.70585f),
    Solid{ Solid::BOX, -8.71283f, 1.9f, 137.38374f, 0.5f, 5.2f, 8.61626f }.weighed(28.04293f),
    Solid{ Solid::BOX, 4.48717f, 1.9f, 137.38374f, 0.5f, 5.2f, 8.61626f }.weighed(28.04293f),
    Solid{ Solid::BOX, 18.53717f, 3.2f, 135.78374f, 6.5f, 4.6f, 11.21626f }.weighed(40.77852f),
    Solid{ Solid::BOX, 8.28717f, 1.9f, 136.63374f, 16.f, 1.5f, 1.5f }.weighed(17.03352f),
    Solid{ Solid::BOX, -13.06283f, 0.6f, 136.75124f, 18.365f, 3.865f, 9.88126f }.weighed(43.3741f),
    Solid{ Solid::BOX, 6.35f, -0.7f, 139.8f, 46.92567f, 12.4f, 12.4f }.weighed(187.27763f),
    Solid{ Solid::CYLINDER, -2.11283f, 1.9f, 0.f, 17.45512f, 1.45f }.weighed(1490.96601f),
    Solid{ Solid::CYLINDER, -2.11283f, 1.9f, 0.f, 1.f, 130.19374f }.weighed(606.16126f),
    Solid{ Solid::BOX, -2.11283f, 1.9f, 130.19374f, 2.6f, 4.32f, 4.36f }.weighed(99.18184f),
};
inline const Of tuba_of[] = { Of::RUBBER, Of::BRASS, Of::BRASS, Of::IRON, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BRASS };
inline const Solid tuba_parts[] = {
    Solid{ Solid::BOX, -36.6f, 4.5f, 143.6f, 7.f, 4.8f, 4.8f }.weighed(34.42966f),
    Solid{ Solid::BOX, -28.65f, 4.5f, 143.5f, 9.5f, 5.f, 5.f }.weighed(517.70597f),
    Solid{ Solid::BOX, -21.15f, 4.5f, 144.97f, 7.56f, 2.06f, 2.06f }.weighed(14.76038f),
    Solid{ Solid::BOX, -12.7f, 0.25f, 163.05f, 14.7f, 12.f, 1.4f }.weighed(1926.288f),
    Solid{ Solid::BOX, -18.4f, 4.5f, 138.25f, 3.3f, 3.3f, 25.5f }.weighed(370.12949f),
    Solid{ Solid::BOX, -19.9288f, 6.34f, 111.34564f, 5.1176f, 5.74f, 34.24197f }.weighed(180.7583f),
    Solid{ Solid::BOX, -14.6f, 4.5f, 138.25f, 3.3f, 3.3f, 25.5f }.weighed(371.47134f),
    Solid{ Solid::BOX, -16.1288f, 7.49f, 130.97013f, 5.1176f, 8.04f, 14.61747f }.weighed(87.77059f),
    Solid{ Solid::BOX, -10.8f, 4.5f, 138.25f, 3.3f, 3.3f, 25.5f }.weighed(371.47134f),
    Solid{ Solid::BOX, -9.2712f, 8.64f, 97.59063f, 5.1176f, 10.34f, 47.99697f }.weighed(279.27713f),
    Solid{ Solid::BOX, -7.f, 4.5f, 138.25f, 3.3f, 3.3f, 25.5f }.weighed(371.47134f),
    Solid{ Solid::BOX, -2.4136f, 9.79f, 101.79286f, 11.2328f, 12.64f, 43.79475f }.weighed(494.23658f),
    Solid{ Solid::BOX, -3.8f, 2.25f, 84.91381f, 48.14f, 7.84f, 65.95619f }.weighed(2202.32886f),
    Solid{ Solid::BOX, 18.6f, 0.f, 108.98381f, 43.f, 43.f, 79.f }.weighed(2001.54054f),
    Solid{ Solid::CYLINDER, -3.8f, 0.f, 0.f, 14.93496f, 1.45f }.weighed(1170.92617f),
    Solid{ Solid::CYLINDER, -3.8f, 0.f, 0.f, 1.f, 83.03381f }.weighed(386.59216f),
    Solid{ Solid::BOX, -3.8f, 0.f, 83.03381f, 2.6f, 4.32f, 4.36f }.weighed(99.18184f),
};
inline const Of tubular_bells_of[] = { Of::IRON, Of::IRON, Of::IRON, Of::IRON, Of::IRON, Of::SPRING_STEEL, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::MAPLE, Of::BEECH };
inline const Solid tubular_bells_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 96.6f, 58.f, 8.5f },
    { Solid::BOX, -43.f, 0.f, 8.5f, 8.2f, 6.2f, 172.5f },
    { Solid::BOX, 43.f, 0.f, 8.5f, 8.2f, 6.2f, 172.5f },
    { Solid::BOX, 0.f, -10.f, 81.56f, 85.6f, 2.8f, 3.4f },
    { Solid::BOX, 0.f, -2.2f, 153.6f, 94.f, 20.4f, 27.4f },
    { Solid::BOX, 34.f, 12.f, 8.5f, 16.f, 30.f, 160.5f },
    { Solid::BOX, -38.f, 4.4f, 15.f, 4.2f, 4.2f, 161.2f },
    { Solid::BOX, -34.2f, -4.4f, 19.f, 4.2f, 4.2f, 157.2f },
    { Solid::BOX, -30.4f, 4.4f, 23.f, 4.2f, 4.2f, 153.2f },
    { Solid::BOX, -26.6f, -4.4f, 27.f, 4.2f, 4.2f, 149.2f },
    { Solid::BOX, -22.8f, 4.4f, 31.f, 4.2f, 4.2f, 145.2f },
    { Solid::BOX, -15.2f, 4.4f, 35.f, 4.2f, 4.2f, 141.2f },
    { Solid::BOX, -11.4f, -4.4f, 39.f, 4.2f, 4.2f, 137.2f },
    { Solid::BOX, -7.6f, 4.4f, 43.f, 4.2f, 4.2f, 133.2f },
    { Solid::BOX, -3.8f, -4.4f, 47.f, 4.2f, 4.2f, 129.2f },
    { Solid::BOX, 0.f, 4.4f, 51.f, 4.2f, 4.2f, 125.2f },
    { Solid::BOX, 3.8f, -4.4f, 55.f, 4.2f, 4.2f, 121.2f },
    { Solid::BOX, 7.6f, 4.4f, 59.f, 4.2f, 4.2f, 117.2f },
    { Solid::BOX, 15.2f, 4.4f, 63.f, 4.2f, 4.2f, 113.2f },
    { Solid::BOX, 19.f, -4.4f, 67.f, 4.2f, 4.2f, 109.2f },
    { Solid::BOX, 22.8f, 4.4f, 71.f, 4.2f, 4.2f, 105.2f },
    { Solid::BOX, 26.6f, -4.4f, 75.f, 4.2f, 4.2f, 101.2f },
    { Solid::BOX, 30.4f, 4.4f, 79.f, 4.2f, 4.2f, 97.2f },
    { Solid::BOX, 38.f, 4.4f, 83.f, 4.2f, 4.2f, 93.2f },
    { Solid::BOX, 0.f, 21.49927f, 136.6f, 4.4f, 16.99853f, 33.f },
};
inline const Of tuner_of[] = { Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL };
inline const Solid tuner_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 6.f, 1.8f, 120.f },
    { Solid::BOX, 0.f, -11.f, 5.4f, 4.f, 13.6f, 4.f },
    { Solid::BOX, -3.f, -16.4f, 6.f, 8.6f, 2.8f, 124.f },
    { Solid::BOX, -4.2f, 0.f, 36.f, 12.4f, 32.f, 94.f },
};
inline const Of twelve_string_of[] = { Of::ROSEWOOD, Of::SPRUCE, Of::CELLULOID, Of::MAPLE, Of::ROSEWOOD, Of::BONE, Of::MAPLE, Of::ROSEWOOD, Of::BRONZE, Of::BRONZE, Of::BRONZE, Of::BRONZE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::CELLULOID, Of::BEECH };
inline const Solid twelve_string_parts[] = {
    { Solid::BOX, 30.65f, 0.f, 0.f, 51.2f, 43.2f, 13.f },
    { Solid::BOX, 20.15f, 0.f, 12.8f, 13.4f, 13.4f, 0.4f },
    { Solid::BOX, 27.65f, 8.7f, 12.90801f, 19.2f, 9.2f, 0.5f },
    { Solid::BOX, -12.85f, 0.f, 4.4f, 35.9f, 5.94f, 8.2f },
    { Solid::BOX, -8.35f, 0.f, 12.6f, 44.88f, 5.94f, 0.8f },
    { Solid::BOX, -30.75f, 0.f, 13.1f, 0.55f, 4.8f, 0.8f },
    { Solid::BOX, -43.5f, 0.f, 11.f, 26.5f, 12.4f, 3.7f },
    { Solid::BOX, 33.75f, 0.f, 12.99279f, 3.6f, 16.8f, 1.50721f },
    { Solid::BOX, 2.55f, -2.62625f, 13.5405f, 66.8f, 2.0545f, 0.819f },
    { Solid::BOX, 2.55f, -1.58105f, 13.5505f, 66.8f, 1.4417f, 0.799f },
    { Solid::BOX, 2.55f, -0.5326f, 13.562f, 66.8f, 0.8324f, 0.776f },
    { Solid::BOX, 2.55f, 0.51435f, 13.571f, 66.8f, 0.8179f, 0.758f },
    { Solid::BOX, 2.55f, 1.5678f, 13.582f, 66.8f, 1.4052f, 0.736f },
    { Solid::BOX, 2.55f, 2.613f, 13.5875f, 66.8f, 1.987f, 0.725f },
    { Solid::BOX, 23.43f, -2.6f, 13.f, 4.4f, 10.12f, 5.6f },
};
inline const Of ukulele_of[] = { Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::ROSEWOOD, Of::BONE, Of::WALNUT, Of::ROSEWOOD, Of::NYLON, Of::NYLON, Of::NYLON, Of::NYLON, Of::LEATHER, Of::BEECH };
inline const Solid ukulele_parts[] = {
    { Solid::BOX, 17.925f, 0.f, 0.f, 30.5f, 23.f, 7.75f },
    { Solid::BOX, 12.325f, 0.f, 7.55f, 9.2f, 9.2f, 0.4f },
    { Solid::BOX, -9.25f, 0.f, 2.6f, 23.95f, 4.45f, 5.f },
    { Solid::BOX, -6.525f, 0.f, 7.6f, 29.38f, 4.45f, 0.65f },
    { Solid::BOX, -21.175f, 0.f, 8.f, 0.4f, 3.5f, 0.6f },
    { Solid::BOX, -27.175f, 0.f, 6.2f, 13.f, 9.2f, 3.3f },
    { Solid::BOX, 21.825f, 0.f, 7.73806f, 2.2f, 10.5f, 1.41194f },
    { Solid::BOX, 0.825f, -0.5915f, 8.3545f, 44.2f, 0.564f, 0.641f },
    { Solid::BOX, 0.825f, 0.5915f, 8.3595f, 44.2f, 0.554f, 0.631f },
    { Solid::BOX, 0.825f, -1.7745f, 8.364f, 44.2f, 1.091f, 0.622f },
    { Solid::BOX, 0.825f, 1.7745f, 8.367f, 44.2f, 1.085f, 0.616f },
    { Solid::BOX, 12.365f, -2.05f, 7.65f, 2.8f, 8.36f, 5.6f },
};
inline const Of upright_bass_of[] = { Of::SPRING_STEEL, Of::MAPLE, Of::MAPLE, Of::SPRUCE, Of::SPRUCE, Of::MAPLE, Of::EBONY, Of::MAPLE, Of::MAPLE, Of::EBONY, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::LEATHER, Of::BEECH };
inline const Solid upright_bass_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 4.2f, 4.2f, 14.2f },
    { Solid::BOX, 0.f, 0.f, 14.2f, 67.2f, 20.7f, 111.f },
    { Solid::BOX, 0.f, -11.65f, 14.2f, 67.2f, 2.6f, 111.f },
    { Solid::BOX, -4.736f, 0.92f, 63.11f, 1.628f, 27.74f, 1.628f },
    { Solid::BOX, 0.f, 12.6f, 14.2f, 67.2f, 5.388f, 111.f },
    { Solid::BOX, 0.f, 7.61355f, 119.312f, 9.6f, 15.2271f, 52.988f },
    { Solid::BOX, 0.f, 15.18836f, 86.65f, 9.8f, 18.07872f, 85.6f },
    { Solid::BOX, 0.f, 5.03f, 171.7f, 16.1f, 11.96f, 30.2f },
    { Solid::BOX, 0.f, 22.10619f, 64.23f, 15.f, 17.05f, 2.94f },
    { Solid::BOX, 0.f, 10.48399f, 14.2f, 9.5f, 20.96799f, 33.f },
    { Solid::BOX, 2.72825f, 18.9756f, 46.631f, 2.6535f, 21.70119f, 125.194f },
    { Solid::BOX, 0.90942f, 19.25115f, 46.651f, 1.01117f, 22.2123f, 125.154f },
    { Solid::BOX, -0.90942f, 19.25115f, 46.656f, 1.00117f, 22.2023f, 125.144f },
    { Solid::BOX, -2.72825f, 18.9756f, 46.656f, 2.6035f, 21.65119f, 125.144f },
    { Solid::BOX, 0.f, 26.16174f, 90.42f, 15.f, 3.9f, 2.5f },
};
inline const Of upright_piano_of[] = { Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::SPRUCE, Of::CAST_IRON, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::BEECH };
inline const Solid upright_piano_parts[] = {
    { Solid::BOX, 0.f, -25.7f, 4.2f, 149.f, 9.6f, 115.3f },
    { Solid::BOX, -73.3f, -0.5f, 0.f, 7.2f, 60.f, 118.5f },
    { Solid::BOX, 73.3f, -0.5f, 0.f, 7.2f, 60.f, 118.5f },
    { Solid::BOX, 0.f, -20.4f, 7.5f, 142.f, 1.f, 106.f },
    { Solid::BOX, 0.f, -9.975f, 8.5f, 138.f, 19.95f, 108.5f },
    { Solid::BOX, 0.f, -10.15f, 118.4f, 153.f, 40.7f, 2.6f },
    { Solid::BOX, 0.f, 14.9f, 5.4f, 144.f, 19.8f, 61.1f },
    { Solid::BOX, 0.f, 16.2f, 66.9f, 145.f, 29.f, 23.8f },
    { Solid::BOX, -57.8775f, 3.55449f, 10.55f, 12.305f, 46.90899f, 95.75f },
    { Solid::BOX, -49.58282f, 3.55449f, 16.63276f, 11.4323f, 46.90899f, 89.66724f },
    { Solid::BOX, -40.92146f, 3.55449f, 22.71552f, 11.29293f, 46.90899f, 83.58448f },
    { Solid::BOX, -32.62679f, 3.55449f, 28.79828f, 10.42023f, 46.90899f, 77.50172f },
    { Solid::BOX, -23.96543f, 3.55449f, 34.88103f, 10.28086f, 46.90899f, 71.41897f },
    { Solid::BOX, -15.67075f, 3.55449f, 40.96379f, 9.40816f, 46.90899f, 65.33621f },
    { Solid::BOX, -7.05f, 3.55449f, 47.04655f, 9.35f, 46.90899f, 59.25345f },
    { Solid::BOX, 1.43755f, 3.55449f, 53.12931f, 8.7711f, 46.90899f, 53.17069f },
    { Solid::BOX, 9.63957f, 3.55449f, 59.21207f, 9.82914f, 46.90899f, 47.08793f },
    { Solid::BOX, 18.39359f, 3.55449f, 65.29483f, 9.78317f, 46.90899f, 41.00517f },
    { Solid::BOX, 26.5956f, 3.55449f, 71.3f, 10.84121f, 46.90899f, 35.f },
    { Solid::BOX, 35.34962f, 3.55449f, 71.3f, 10.79524f, 46.90899f, 35.f },
    { Solid::BOX, 43.55164f, 3.55449f, 71.3f, 11.85328f, 46.90899f, 35.f },
    { Solid::BOX, 52.30565f, 3.55449f, 71.3f, 11.80731f, 46.90899f, 35.f },
    { Solid::BOX, 59.0525f, 3.55449f, 71.3f, 9.955f, 46.90899f, 35.f },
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
inline const Of viola_of[] = { Of::MAPLE, Of::MAPLE, Of::SPRUCE, Of::SPRUCE, Of::MAPLE, Of::EBONY, Of::MAPLE, Of::MAPLE, Of::EBONY, Of::EBONY, Of::GUT, Of::GUT, Of::GUT, Of::SPRING_STEEL, Of::MAPLE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid viola_parts[] = {
    Solid{ Solid::BOX, 13.37557f, 0.f, 134.4484f, 41.f, 23.7f, 3.8f, 0.f, -6.f }.weighed(281.24064f),
    Solid{ Solid::BOX, 13.09335f, 0.f, 132.85717f, 41.f, 23.7f, 1.6f, 0.f, -6.f }.weighed(0.001f),
    Solid{ Solid::BOX, 16.02042f, 1.74933f, 134.69094f, 0.60133f, 0.60133f, 7.06492f, 0.f, -6.f }.weighed(0.91582f),
    Solid{ Solid::BOX, 13.66303f, 0.f, 138.06448f, 41.f, 23.7f, 2.028f, 0.f, -6.f }.weighed(4.94316f),
    Solid{ Solid::BOX, -13.31818f, 0.f, 139.51574f, 17.568f, 3.9f, 3.93095f, 0.f, -6.f }.weighed(49.13329f),
    Solid{ Solid::BOX, -6.39693f, 0.f, 140.10678f, 31.f, 4.5f, 4.74225f, 0.f, -6.f }.weighed(72.60973f),
    Solid{ Solid::BOX, -28.05791f, 0.f, 140.69981f, 12.5f, 6.3f, 4.68f, 0.f, -6.f }.weighed(57.61647f),
    Solid{ Solid::BOX, 15.93044f, 0.f, 141.48537f, 0.7f, 4.6f, 4.29f, 0.f, -6.f }.weighed(3.59126f),
    Solid{ Solid::BOX, 28.01381f, 0.f, 136.338f, 12.2f, 4.2f, 6.06763f, 0.f, -6.f }.weighed(25.02533f),
    Solid{ Solid::BOX, 30.16552f, 4.265f, 133.53242f, 7.9f, 9.97f, 8.12f, 0.f, -6.f }.weighed(60.33333f),
    Solid{ Solid::BOX, 0.42417f, -1.33188f, 139.57469f, 44.164f, 1.12425f, 5.42408f, 0.f, -6.f }.weighed(0.78032f),
    Solid{ Solid::BOX, 0.43142f, -0.44396f, 139.57469f, 44.164f, 0.50808f, 5.56274f, 0.f, -6.f }.weighed(0.46208f),
    Solid{ Solid::BOX, 0.43142f, 0.44396f, 139.57469f, 44.164f, 0.50808f, 5.56274f, 0.f, -6.f }.weighed(0.29573f),
    Solid{ Solid::BOX, 0.42417f, 1.33188f, 139.57469f, 44.164f, 1.12425f, 5.42408f, 0.f, -6.f }.weighed(0.50448f),
    Solid{ Solid::BOX, 12.90497f, 0.f, 145.08498f, 1.6f, 75.9f, 4.f, 0.f, -6.f }.weighed(80.8284f),
    Solid{ Solid::CYLINDER, 13.00972f, 0.f, 0.f, 16.88317f, 1.45f }.weighed(1413.96428f),
    Solid{ Solid::CYLINDER, 13.00972f, 0.f, 0.f, 1.f, 133.06f }.weighed(619.50611f),
    Solid{ Solid::BOX, 13.00972f, 0.f, 133.06f, 2.6f, 10.615f, 4.36f }.weighed(239.74164f),
};
inline const Of violin_of[] = { Of::MAPLE, Of::MAPLE, Of::EBONY, Of::EBONY, Of::MAPLE, Of::EBONY, Of::GUT, Of::GUT, Of::GUT, Of::SPRING_STEEL, Of::MAPLE, Of::MAPLE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid violin_parts[] = {
    Solid{ Solid::BOX, 11.63113f, 0.f, 133.14462f, 35.5f, 20.5f, 5.8f, 0.f, -6.f }.weighed(237.92318f),
    Solid{ Solid::BOX, -8.47434f, 0.f, 140.42118f, 21.f, 3.f, 2.4f, 0.f, -6.f }.weighed(106.596f),
    Solid{ Solid::BOX, -5.82079f, 0.f, 142.23567f, 26.f, 3.6f, 0.9f, 0.f, -6.f }.weighed(94.3488f),
    Solid{ Solid::BOX, -18.71822f, 0.f, 145.37481f, 0.5f, 3.1f, 0.6f, 0.f, -6.f }.weighed(1.0416f),
    Solid{ Solid::BOX, 13.89687f, 0.f, 140.55395f, 0.5f, 4.5f, 3.3f, 0.f, -6.f }.weighed(5.23462f),
    Solid{ Solid::BOX, 25.00431f, 0.f, 138.63017f, 9.f, 4.2f, 1.4f, 0.f, -6.f }.weighed(59.2704f),
    Solid{ Solid::BOX, 3.26325f, -1.406f, 140.38297f, 44.3f, 0.718f, 2.4f, 0.f, -6.f }.weighed(0.34f),
    Solid{ Solid::BOX, 3.26325f, -0.46867f, 140.38297f, 44.3f, 0.37267f, 2.4f, 0.f, -6.f }.weighed(0.27254f),
    Solid{ Solid::BOX, 3.26325f, 0.46867f, 140.38297f, 44.3f, 0.37267f, 2.4f, 0.f, -6.f }.weighed(0.19421f),
    Solid{ Solid::BOX, 3.26325f, 1.406f, 140.38297f, 44.3f, 0.718f, 2.4f, 0.f, -6.f }.weighed(0.19803f),
    Solid{ Solid::BOX, -24.06377f, 0.f, 144.00861f, 10.75f, 5.6f, 3.4f, 0.f, -6.f }.weighed(75.16768f),
    Solid{ Solid::BOX, 10.58564f, 0.f, 143.66871f, 1.4f, 74.9f, 3.f, 0.f, -6.f }.weighed(51.0634f),
    Solid{ Solid::CYLINDER, 11.328f, 0.f, 0.f, 17.8186f, 1.45f }.weighed(1541.2345f),
    Solid{ Solid::CYLINDER, 11.328f, 0.f, 0.f, 1.f, 133.06f }.weighed(619.50611f),
    Solid{ Solid::BOX, 11.328f, 0.f, 133.06f, 2.6f, 9.495f, 4.36f }.weighed(214.73338f),
};
inline const Of wood_hoop_snare_of[] = { Of::MAPLE_PLY, Of::CALFSKIN, Of::MAPLE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::BEECH };
inline const Solid wood_hoop_snare_parts[] = {
    Solid{ Solid::BOX, 0.f, -6.65f, 56.f, 38.8f, 38.8f, 14.f }.weighed(2135.17072f),
    Solid{ Solid::BOX, 0.f, -6.65f, 70.f, 35.6f, 35.6f, 0.08f }.weighed(95.55669f),
    Solid{ Solid::BOX, 0.f, 9.35f, 75.08f, 1.4f, 33.4f, 1.4f }.weighed(29.86644f),
    Solid{ Solid::CYLINDER, 0.f, 10.7f, 0.f, 0.86f, 56.f }.weighed(222.30412f),
    Solid{ Solid::CYLINDER, -15.02554f, -15.325f, 0.f, 0.86f, 56.f }.weighed(222.30412f),
    Solid{ Solid::CYLINDER, 15.02554f, -15.325f, 0.f, 0.86f, 56.f }.weighed(222.30412f),
};
inline const Of woodblock_of[] = { Of::WALNUT, Of::ROSEWOOD, Of::ROSEWOOD, Of::BIRCH, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid woodblock_parts[] = {
    Solid{ Solid::BOX, 0.f, -13.75f, 80.f, 24.f, 11.f, 3.f }.weighed(312.58202f),
    Solid{ Solid::BOX, 0.f, -13.75f, 83.f, 21.f, 7.4f, 3.72f }.weighed(368.24483f),
    Solid{ Solid::BOX, 0.f, -13.75f, 86.62f, 21.f, 7.4f, 2.88f }.weighed(365.65048f),
    Solid{ Solid::BOX, 0.f, 3.f, 94.8f, 3.f, 32.5f, 3.f }.weighed(23.65838f),
    Solid{ Solid::CYLINDER, 0.f, -13.75f, 0.f, 14.f, 1.45f }.weighed(1064.8587f),
    Solid{ Solid::CYLINDER, 0.f, -13.75f, 0.f, 1.f, 78.06f }.weighed(363.43489f),
    Solid{ Solid::BOX, 0.f, -13.75f, 78.06f, 18.f, 10.1f, 2.f }.weighed(278.5176f),
};
inline const Of xylophone_of[] = { Of::IRON, Of::IRON, Of::IRON, Of::WALNUT, Of::ROSEWOOD, Of::ROSEWOOD, Of::ROSEWOOD, Of::ROSEWOOD, Of::ROSEWOOD, Of::ROSEWOOD, Of::ROSEWOOD, Of::ROSEWOOD, Of::ROSEWOOD, Of::ROSEWOOD, Of::ROSEWOOD, Of::BIRCH, Of::BIRCH, Of::BEECH };
inline const Solid xylophone_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 140.f, 68.f, 4.8f },
    { Solid::BOX, -67.6f, 0.f, 4.8f, 4.2f, 69.f, 86.4f },
    { Solid::BOX, 67.6f, 0.f, 4.8f, 4.2f, 35.f, 86.4f },
    { Solid::BOX, 0.f, 0.f, 81.f, 133.f, 68.f, 10.f },
    { Solid::BOX, -59.22f, 0.26395f, 61.84586f, 11.36f, 73.67209f, 31.24833f },
    { Solid::BOX, -47.88f, 0.26395f, 66.91136f, 13.88f, 69.44884f, 26.15957f },
    { Solid::BOX, -36.54f, -0.26395f, 71.80002f, 11.36f, 65.22558f, 21.25347f },
    { Solid::BOX, -23.94f, 0.26395f, 74.12293f, 11.36f, 61.00233f, 18.90149f },
    { Solid::BOX, -12.6f, 0.26395f, 76.65568f, 13.88f, 56.77907f, 16.34548f },
    { Solid::BOX, -1.26f, -0.26395f, 79.10001f, 11.36f, 52.55581f, 13.88371f },
    { Solid::BOX, 11.34f, 0.26395f, 80.26146f, 11.36f, 48.33256f, 12.69319f },
    { Solid::BOX, 22.68f, 0.26395f, 81.52784f, 13.88f, 44.1093f, 11.40355f },
    { Solid::BOX, 34.02f, -0.26395f, 82.75f, 11.36f, 39.88605f, 10.16395f },
    { Solid::BOX, 46.62f, 0.26395f, 83.33073f, 11.36f, 35.66279f, 9.55415f },
    { Solid::BOX, 57.96f, 0.26395f, 83.96392f, 13.88f, 31.43953f, 8.89771f },
    { Solid::BOX, -26.f, 30.75f, 94.7f, 3.f, 36.5f, 3.f },
    { Solid::BOX, 26.f, 30.75f, 94.7f, 3.f, 36.5f, 3.f },
};

namespace forms {
namespace accordion {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -14.6f, -0.625f, 101.8f, 2.4f, 17.6f, 17.8f, 0.f, -90.f }.weighed(477.64645f), Of::BLACK_LACQUER },
        { Solid{ Solid::BOX, -14.6f, -0.625f, 54.3f, 2.4f, 17.6f, 17.8f, 0.f, -90.f }.weighed(477.64645f), Of::BLACK_LACQUER },
        { Solid{ Solid::BOX, -8.3f, 7.9f, 55.f, 48.5f, 3.55f, 5.6f, 0.f, -90.f }.weighed(1160.69841f), Of::BLACK_LACQUER },
        { Solid{ Solid::BOX, 2.1f, -0.175f, 58.25f, 42.f, 17.9f, 15.8f, 0.f, -90.f }.weighed(250.68406f), Of::CARD },
        { Solid{ Solid::BOX, 14.8f, 0.175f, 58.1f, 42.3f, 19.7f, 17.4f, 0.f, -90.f }.weighed(4001.25989f), Of::BIRCH_PLY },
        { Solid{ Solid::BOX, -14.80455f, 5.275f, 96.21f, 5.56f, 6.f, 16.40911f, 0.f, -90.f }.weighed(137.35923f), Of::MAPLE },
        { Solid{ Solid::BOX, -14.8858f, 5.275f, 90.57f, 6.068f, 6.f, 16.24661f, 0.f, -90.f }.weighed(136.16935f), Of::MAPLE },
        { Solid{ Solid::BOX, -14.96705f, 5.275f, 84.93f, 6.068f, 6.f, 16.08411f, 0.f, -90.f }.weighed(134.33877f), Of::MAPLE },
        { Solid{ Solid::BOX, -15.0483f, 5.275f, 79.29f, 6.068f, 6.f, 15.92161f, 0.f, -90.f }.weighed(133.14889f), Of::MAPLE },
        { Solid{ Solid::BOX, -15.12955f, 5.275f, 73.65f, 6.14834f, 6.f, 15.75911f, 0.f, -90.f }.weighed(130.99795f), Of::MAPLE },
        { Solid{ Solid::BOX, -15.2108f, 5.275f, 68.83167f, 5.48333f, 6.f, 15.59661f, 0.f, -90.f }.weighed(113.25254f), Of::MAPLE },
        { Solid{ Solid::BOX, -15.29205f, 5.275f, 63.34834f, 6.46166f, 6.f, 15.43411f, 0.f, -90.f }.weighed(127.65713f), Of::MAPLE },
        { Solid{ Solid::BOX, -15.3733f, 5.275f, 57.865f, 6.305f, 6.f, 15.27161f, 0.f, -90.f }.weighed(125.82655f), Of::MAPLE },
        { Solid{ Solid::BOX, -15.45455f, 4.485f, 56.73f, 1.8f, 4.42f, 15.10911f, 0.f, -90.f }.weighed(31.4269f), Of::MAPLE },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, -6.5f, -0.175f, 0.f, 14.f, 1.45f }.weighed(1064.8587f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, -6.5f, -0.175f, 0.f, 1.f, 53.06f }.weighed(247.03889f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -6.5f, -0.175f, 53.06f, 30.f, 19.1f, 2.f }.weighed(877.836f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 14, 0, nullptr, 0, 0x7ffeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x38000ull, false },
    };
}
namespace agogo {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 0.444f, -19.8f, 88.3f, 15.388f, 13.9f, 4.2f }.weighed(187.45883f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -6.05f, -5.3f, 84.7f, 9.6f, 18.5f, 9.6f }.weighed(315.6301f), Of::IRON },
        { Solid{ Solid::BOX, 6.95f, -6.15f, 87.4f, 7.8f, 14.8f, 7.8f }.weighed(198.0491f), Of::IRON },
        { Solid{ Solid::BOX, 1.75f, 13.45f, 98.1f, 1.8f, 26.6f, 1.8f }.weighed(28.41696f), Of::BEECH },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 0.75f, -11.85f, 0.f, 14.f, 1.45f }.weighed(1064.8587f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.75f, -11.85f, 0.f, 1.f, 68.06f }.weighed(316.87649f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.75f, -11.85f, 68.06f, 13.f, 14.1f, 2.f }.weighed(280.8156f), Of::RUBBER },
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
        { Solid{ Solid::BOX, -0.99838f, 0.f, 90.63628f, 5.21833f, 5.21833f, 45.36372f }.weighed(268.06999f), Of::BRASS },
        { Solid{ Solid::BOX, 9.40162f, 0.f, 89.58488f, 6.828f, 6.828f, 11.99281f }.weighed(194.1143f), Of::BRASS },
        { Solid{ Solid::BOX, 10.95f, 0.f, 98.82589f, 15.09675f, 12.f, 14.59016f }.weighed(191.16626f), Of::BRASS },
        { Solid{ Solid::BOX, -6.24838f, 0.f, 134.48442f, 13.53116f, 3.03116f, 13.03116f }.weighed(56.90964f), Of::BRASS },
        { Solid{ Solid::BOX, -14.99838f, 0.f, 144.72f, 7.f, 3.26f, 2.56f }.weighed(34.109f), Of::RUBBER },
        { Solid{ Solid::BOX, 9.40162f, 2.696f, 90.33628f, 6.384f, 5.992f, 10.49f }.weighed(92.65614f), Of::BRASS },
        { Solid{ Solid::BOX, -0.99838f, -1.52958f, 92.73628f, 3.3f, 5.05916f, 23.80368f }.weighed(202.85707f), Of::BRASS },
        { Solid{ Solid::BOX, 8.82662f, 3.59144f, 90.63628f, 5.85f, 2.39365f, 10.05f }.weighed(113.92732f), Of::BRASS },
        { Solid{ Solid::BOX, -1.74838f, 2.15968f, 114.6f, 4.3f, 2.40834f, 10.4f }.weighed(97.32378f), Of::BRASS },
        { Solid{ Solid::BOX, -2.40214f, 2.44207f, 100.6f, 4.63771f, 2.96266f, 10.8f }.weighed(106.65182f), Of::BRASS },
        { Solid{ Solid::BOX, 1.29863f, 2.05114f, 91.65f, 3.70643f, 4.67656f, 10.65f }.weighed(121.1947f), Of::BRASS },
        { Solid{ Solid::BOX, 0.85176f, 1.2255f, 120.4f, 2.61916f, 3.77492f, 13.5f }.weighed(107.04438f), Of::BRASS },
        { Solid{ Solid::BOX, -3.33313f, -0.55906f, 105.2f, 2.65566f, 4.15436f, 15.8f }.weighed(124.25096f), Of::BRASS },
        { Solid{ Solid::BOX, -0.22338f, -1.7924f, 124.5f, 3.05f, 2.20012f, 10.1f }.weighed(70.65431f), Of::BRASS },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, -0.99838f, -7.5f, 0.f, 17.68745f, 1.45f }.weighed(1522.97681f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, -0.99838f, -7.5f, 0.f, 1.f, 116.4936f }.weighed(542.3756f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -0.99838f, -4.87516f, 115.7436f, 1.5f, 5.24968f, 1.5f }.weighed(72.36021f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -0.99838f, 0.f, 114.9936f, 4.90064f, 4.90064f, 3.f }.weighed(30.48438f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 15, 0, nullptr, 0, 0xfffeull, false },
        { "holder", holder, 4, 0, nullptr, 0, 0xf0000ull, false },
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
namespace bagpipe_trumpet {
    enum { WRECKHORN, HOLDER };
    inline const Part wreckhorn[] = {
        { Solid{ Solid::BOX, -29.71283f, 2.45f, 139.5f, 19.5f, 13.f, 13.f }.weighed(107.51315f), Of::LEATHER },
        { Solid{ Solid::BOX, -30.49283f, 2.45f, 150.225f, 6.2634f, 1.9734f, 73.6f }.weighed(179.09529f), Of::BRASS },
        { Solid{ Solid::BOX, -10.33133f, 2.45f, 144.641f, 6.263f, 2.718f, 2.718f }.weighed(104.36489f), Of::BRASS },
        { Solid{ Solid::BOX, 7.53717f, -2.4f, 151.93374f, 8.1f, 8.f, 1.4f }.weighed(707.616f), Of::IRON },
        { Solid{ Solid::BOX, 5.13717f, -0.15f, 132.13374f, 2.2f, 2.2f, 20.5f }.weighed(134.90863f), Of::BRASS },
        { Solid{ Solid::BOX, 1.36191f, 0.765f, 135.03374f, 9.05052f, 3.33f, 4.7f }.weighed(29.40148f), Of::BRASS },
        { Solid{ Solid::BOX, 7.53717f, -0.15f, 132.13374f, 2.2f, 2.2f, 20.5f }.weighed(135.23308f), Of::BRASS },
        { Solid{ Solid::BOX, 7.53717f, 1.65069f, 135.23374f, 1.5f, 5.10139f, 4.3f }.weighed(14.27733f), Of::BRASS },
        { Solid{ Solid::BOX, 9.93717f, -0.15f, 132.13374f, 2.2f, 2.2f, 20.5f }.weighed(135.23308f), Of::BRASS },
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
        { Solid{ Solid::CYLINDER, 5.13717f, -0.15f, 0.f, 17.63151f, 1.45f }.weighed(1515.23082f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 5.13717f, -0.15f, 0.f, 1.f, 130.19374f }.weighed(606.16126f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 5.13717f, -0.15f, 130.19374f, 2.6f, 4.32f, 4.36f }.weighed(99.18184f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckhorn", wreckhorn, 17, 0, nullptr, 0, 0x3fffeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x1c0000ull, false },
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
namespace banjo {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, 31.05f, 0.f, 7.075f, 27.94f, 27.94f, 0.25f }, Of::CALFSKIN },
        { { Solid::BOX, -6.385f, 0.f, 1.5f, 47.43f, 4.715f, 5.6f }, Of::MAPLE },
        { { Solid::BOX, -5.85f, 0.f, 7.1f, 48.48f, 4.715f, 0.75f }, Of::EBONY },
        { { Solid::BOX, -21.7f, -1.455f, 5.7f, 17.7f, 6.01f, 3.f }, Of::BONE },
        { { Solid::BOX, -38.65f, 0.f, 5.7f, 18.2f, 10.8f, 3.5f }, Of::MAPLE },
        { { Solid::BOX, 36.65f, 0.f, 7.1f, 0.8f, 5.8f, 1.8f }, Of::MAPLE },
        { { Solid::BOX, 41.2455f, 6.435f, 4.3f, 12.009f, 17.07f, 4.2f }, Of::CHROME },
        { { Solid::BOX, 7.75f, -0.9825f, 8.222f, 75.8f, 0.709f, 0.806f }, Of::BRONZE },
        { { Solid::BOX, 7.75f, -0.2015f, 8.231f, 75.8f, 0.641f, 0.788f }, Of::SPRING_STEEL },
        { { Solid::BOX, 7.75f, 0.767f, 8.235f, 75.8f, 0.958f, 0.78f }, Of::SPRING_STEEL },
        { { Solid::BOX, 7.75f, 1.7355f, 8.2375f, 75.8f, 1.278f, 0.775f }, Of::SPRING_STEEL },
        { { Solid::BOX, 16.1f, -1.8564f, 8.1875f, 59.1f, 1.0362f, 0.825f }, Of::SPRING_STEEL },
        { { Solid::BOX, 28.646f, -2.3f, 7.7f, 3.2f, 9.16f, 5.6f }, Of::NICKEL_SILVER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 13, 0, nullptr, 0, 0x3ffeull, false },
    };
}
namespace baritone {
    enum { WRECK0 };
    inline const Part wreck0[] = {
        { { Solid::BOX, 20.f, 0.f, 32.f, 3.2f, 10.f, 8.f }, Of::BEECH },
        { { Solid::BOX, 1.8f, 0.f, 12.5f, 37.6f, 56.f, 47.f }, Of::BEECH },
        { { Solid::BOX, 13.f, 0.f, 59.f, 9.f, 21.f, 15.f }, Of::BEECH },
        { { Solid::BOX, 12.88f, 0.f, 59.f, 1.f, 10.219999999999999f, 20.f, 0.f }, Of::BEECH },
        { { Solid::BOX, 9.107535341682734f, 9.107535341682732f, 59.f, 1.f, 10.219999999999999f, 20.f, 45.f }, Of::BEECH },
        { { Solid::BOX, 7.886725386508955e-16f, 12.88f, 59.f, 1.f, 10.219999999999999f, 20.f, 90.f }, Of::BEECH },
        { { Solid::BOX, -9.107535341682732f, 9.107535341682734f, 59.f, 1.f, 10.219999999999999f, 20.f, 135.f }, Of::BEECH },
        { { Solid::BOX, -12.88f, 1.577345077301791e-15f, 59.f, 1.f, 10.219999999999999f, 20.f, 180.f }, Of::BEECH },
        { { Solid::BOX, -9.107535341682734f, -9.107535341682732f, 59.f, 1.f, 10.219999999999999f, 20.f, 225.f }, Of::BEECH },
        { { Solid::BOX, -2.366017615952686e-15f, -12.88f, 59.f, 1.f, 10.219999999999999f, 20.f, 270.f }, Of::BEECH },
        { { Solid::BOX, 9.10753534168273f, -9.107535341682734f, 59.f, 1.f, 10.219999999999999f, 20.f, 315.f }, Of::BEECH },
    };
    inline const Form LIST[] = {
        { "wreck0", wreck0, 11, 0, nullptr, 0, 0x1eull, false },
    };
}
namespace baritone_sax {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 12.26127f, 0.f, 63.29354f, 18.f, 1.f, 1.f }.weighed(72.63362f), Of::BRASS },
        { Solid{ Solid::BOX, 3.76127f, 0.f, 54.10354f, 8.48738f, 8.48738f, 85.79646f }.weighed(883.27833f), Of::BRASS },
        { Solid{ Solid::BOX, 20.76127f, 0.f, 52.52934f, 10.724f, 10.724f, 22.2384f }.weighed(467.60012f), Of::BRASS },
        { Solid{ Solid::BOX, 23.75f, 0.f, 70.55959f, 24.97745f, 19.f, 26.866f }.weighed(474.95604f), Of::BRASS },
        { Solid{ Solid::BOX, -11.68873f, 0.f, 124.36066f, 36.05477f, 5.15477f, 24.93053f }.weighed(276.04353f), Of::BRASS },
        { Solid{ Solid::BOX, -31.68873f, 0.f, 144.4f, 9.1f, 3.9f, 3.2f }.weighed(62.13858f), Of::RUBBER },
        { Solid{ Solid::BOX, 20.76127f, 3.676f, 53.80354f, 10.304f, 7.952f, 19.69f }.weighed(155.81535f), Of::BRASS },
        { Solid{ Solid::BOX, 3.76127f, -2.34684f, 56.20354f, 3.3f, 6.69369f, 46.44602f }.weighed(374.20572f), Of::BRASS },
        { Solid{ Solid::BOX, 20.58627f, 5.43614f, 55.72654f, 6.704f, 2.54605f, 16.154f }.weighed(185.31764f), Of::BRASS },
        { Solid{ Solid::BOX, 3.21127f, 3.30663f, 107.073f, 4.754f, 2.50804f, 15.254f }.weighed(140.7332f), Of::BRASS },
        { Solid{ Solid::BOX, 2.13851f, 3.73609f, 78.023f, 5.11969f, 3.37193f, 18.604f }.weighed(170.95481f), Of::BRASS },
        { Solid{ Solid::BOX, 7.3365f, 2.82295f, 56.423f, 4.38416f, 5.12988f, 20.254f }.weighed(196.60651f), Of::BRASS },
        { Solid{ Solid::BOX, 6.69062f, 1.4227f, 119.973f, 2.88237f, 4.02117f, 17.054f }.weighed(140.92056f), Of::BRASS },
        { Solid{ Solid::BOX, 0.14737f, -0.28476f, 83.023f, 3.07077f, 4.5083f, 34.304f }.weighed(232.25213f), Of::BRASS },
        { Solid{ Solid::BOX, 4.46127f, -2.89755f, 123.973f, 3.254f, 2.22759f, 11.054f }.weighed(84.43139f), Of::BRASS },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 12.26127f, 0.f, 0.f, 6.f, 1.45f }.weighed(437.54547f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 12.26127f, 0.f, 0.f, 1.f, 38.99554f }.weighed(181.55701f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 12.26127f, 0.f, 38.99554f, 1.8f, 2.1f }.weighed(23.51294f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 15, 0, nullptr, 0, 0xfffeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x70000ull, false },
    };
}
namespace bass_clarinet {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 5.0336f, 0.f, 55.08964f, 10.6f, 1.f, 1.f }.weighed(41.98173f), Of::SILVER },
        { Solid{ Solid::BOX, 0.2336f, 0.f, 44.37964f, 4.12f, 4.12f, 19.42036f }.weighed(196.26364f), Of::GRENADILLA },
        { Solid{ Solid::BOX, 0.2336f, 0.f, 63.8f, 4.12f, 4.12f, 28.6f }.weighed(282.10977f), Of::GRENADILLA },
        { Solid{ Solid::BOX, 0.2336f, 0.f, 92.4f, 4.12f, 4.12f, 45.1f }.weighed(436.41435f), Of::GRENADILLA },
        { Solid{ Solid::BOX, 9.8336f, 0.f, 43.67807f, 3.006f, 3.006f, 9.13114f }.weighed(60.31356f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 11.6f, 0.f, 49.78795f, 14.9328f, 11.4f, 12.99523f }.weighed(105.67967f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, -5.4164f, 0.f, 135.29f, 15.72f, 4.42f, 13.98312f }.weighed(102.64979f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, -15.0664f, 0.f, 144.56f, 8.f, 3.58f, 2.88f }.weighed(46.38145f), Of::RUBBER },
        { Solid{ Solid::BOX, -0.5914f, 2.40375f, 104.122f, 4.306f, 2.3435f, 14.256f }.weighed(140.93932f), Of::SILVER },
        { Solid{ Solid::BOX, -0.98029f, 2.35734f, 81.922f, 4.5918f, 2.70402f, 14.756f }.weighed(148.25266f), Of::SILVER },
        { Solid{ Solid::BOX, 1.3336f, -2.31f, 127.99f, 3.62f, 2.02f, 2.82f }.weighed(40.23981f), Of::SILVER },
        { Solid{ Solid::BOX, 0.72104f, 2.38529f, 47.588f, 4.54406f, 3.46231f, 21.524f }.weighed(228.96074f), Of::SILVER },
        { Solid{ Solid::BOX, 2.38643f, 1.75406f, 95.756f, 2.49124f, 4.19422f, 32.488f }.weighed(237.63514f), Of::SILVER },
        { Solid{ Solid::BOX, -2.17707f, -0.18097f, 69.239f, 2.7333f, 4.39953f, 34.022f }.weighed(276.31336f), Of::SILVER },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 5.0336f, 0.f, 0.f, 6.58041f, 1.45f }.weighed(466.17359f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 5.0336f, 0.f, 0.f, 1.f, 36.43964f }.weighed(169.65714f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 5.0336f, 0.f, 36.43964f, 1.8f, 2.1f }.weighed(23.51294f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 14, 0, nullptr, 0, 0x7ffeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x38000ull, false },
    };
}
namespace bass_viol {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -12.63859f, 0.f, 32.f, 69.f, 39.5f, 0.2f, 0.f, -90.f }.weighed(0.001f), Of::MAPLE },
        { Solid{ Solid::BOX, -5.52906f, 2.944f, 60.39f, 1.012f, 1.012f, 14.41906f, 0.f, -90.f }.weighed(5.3011f), Of::SPRUCE },
        { Solid{ Solid::BOX, 0.51141f, 0.f, 32.f, 69.f, 39.5f, 3.052f, 0.f, -90.f }.weighed(22.35234f), Of::SPRUCE },
        { Solid{ Solid::BOX, -2.17581f, 0.f, 97.348f, 33.024f, 7.8f, 8.92558f, 0.f, -90.f }.weighed(361.49564f), Of::MAPLE },
        { Solid{ Solid::BOX, 0.64524f, 0.f, 78.95f, 51.4f, 8.2f, 11.61568f, 0.f, -90.f }.weighed(239.1477f), Of::ROSEWOOD },
        { Solid{ Solid::BOX, -2.4286f, 0.f, 130.f, 18.f, 9.45f, 7.02f, 0.f, -90.f }.weighed(204.2495f), Of::MAPLE },
        { Solid{ Solid::BOX, 5.65712f, 0.f, 61.3f, 1.4f, 10.4f, 9.24f, 0.f, -90.f }.weighed(31.98499f), Of::MAPLE },
        { Solid{ Solid::BOX, -0.62982f, 0.f, 32.f, 19.2f, 8.3f, 12.01755f, 0.f, -90.f }.weighed(98.76567f), Of::ROSEWOOD },
        { Solid{ Solid::BOX, 4.61726f, -2.7265f, 50.798f, 79.328f, 1.871f, 10.56371f, 0.f, -90.f }.weighed(5.32737f), Of::GUT },
        { Solid{ Solid::BOX, 4.72479f, -1.6359f, 50.824f, 79.276f, 1.1714f, 10.72675f, 0.f, -90.f }.weighed(2.93701f), Of::GUT },
        { Solid{ Solid::BOX, 4.77855f, -0.5453f, 50.824f, 79.276f, 0.5238f, 10.83427f, 0.f, -90.f }.weighed(1.64718f), Of::GUT },
        { Solid{ Solid::BOX, 4.77855f, 0.5453f, 50.824f, 79.276f, 0.5238f, 10.83427f, 0.f, -90.f }.weighed(1.01688f), Of::GUT },
        { Solid{ Solid::BOX, 4.72479f, 1.6359f, 50.824f, 79.276f, 1.1714f, 10.72675f, 0.f, -90.f }.weighed(0.5786f), Of::GUT },
        { Solid{ Solid::BOX, 4.61726f, 2.7265f, 50.824f, 79.276f, 1.819f, 10.51171f, 0.f, -90.f }.weighed(0.33296f), Of::GUT },
        { Solid{ Solid::BOX, 10.7386f, 0.f, 67.32f, 1.6f, 72.f, 4.f, 0.f, -90.f }.weighed(86.629f), Of::MAPLE },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, -6.63859f, 0.f, 0.f, 14.f, 1.45f }.weighed(1064.8587f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, -6.63859f, 0.f, 0.f, 1.f, 30.06f }.weighed(139.95456f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -6.63859f, 0.f, 30.06f, 11.8f, 15.1f, 2.f }.weighed(272.97176f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 15, 0, nullptr, 0, 0xfffeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x70000ull, false },
    };
}
namespace bassoon {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -10.69292f, -0.24095f, 52.77182f, 3.83727f, 3.83727f, 84.51858f, 0.f, -24.f }.weighed(355.42835f), Of::MAPLE },
        { Solid{ Solid::BOX, 4.32126f, -0.24095f, 49.60685f, 5.8f, 5.8f, 127.8f, 0.f, -24.f }.weighed(913.83555f), Of::MAPLE },
        { Solid{ Solid::BOX, -3.49862f, -0.24095f, 129.77356f, 28.22948f, 1.5f, 12.39248f, 0.f, -24.f }.weighed(39.96872f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, -11.11621f, 1.74055f, 62.75466f, 2.f, 2.91102f, 61.4f, 0.f, -24.f }.weighed(21.39546f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, -8.10854f, -0.62591f, 71.34199f, 4.05282f, 5.14031f, 62.f, 0.f, -24.f }.weighed(36.54817f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, -10.60163f, 1.22169f, 55.39304f, 13.25017f, 2.95993f, 56.25284f, 0.f, -24.f }.weighed(45.59216f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 15.9325f, 1.6607f, 115.59605f, 2.52572f, 2.44113f, 29.68571f, 0.f, -24.f }.weighed(23.70048f), Of::NICKEL_SILVER },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, -2.53791f, -0.24095f, 0.f, 14.f, 1.45f }.weighed(1064.8587f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, -2.53791f, -0.24095f, 0.f, 1.f, 86.99513f }.weighed(405.03543f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -4.57f, -0.24095f, 86.64514f, 5.7845f, 5.7845f, 3.f, 0.f, -24.f }.weighed(36.89862f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 7, 0, nullptr, 0, 0xfeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x700ull, false },
    };
}
namespace bongo {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, 0.f, 0.f, 78.29f, 5.f, 5.6f, 7.f }, Of::MAPLE },
        { { Solid::BOX, -11.9f, 0.f, 72.f, 21.6f, 21.6f, 17.8f }, Of::MAPLE },
        { { Solid::BOX, -11.9f, 0.f, 72.89f, 24.4f, 24.4f, 16.732f }, Of::CHROME },
        { { Solid::BOX, -11.9f, 0.f, 89.f, 22.4f, 22.4f, 1.6f }, Of::CALFSKIN },
        { { Solid::BOX, 10.f, 0.f, 72.f, 17.8f, 17.8f, 17.8f }, Of::MAPLE },
        { { Solid::BOX, 10.f, 0.f, 72.89f, 20.6f, 20.6f, 16.732f }, Of::CHROME },
        { { Solid::BOX, 10.f, 0.f, 89.f, 18.6f, 18.6f, 1.6f }, Of::CALFSKIN },
        { { Solid::BOX, -11.9f, 11.f, 93.3f, 5.6f, 25.6f, 5.6f }, Of::RUBBER },
        { { Solid::BOX, 10.f, 11.f, 93.6f, 5.f, 25.f, 5.f }, Of::RUBBER },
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
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, 0.f, 0.f, 15.8f, 43.2f, 12.f, 75.f }, Of::MAPLE },
        { { Solid::BOX, 0.f, -7.4f, 15.8f, 43.2f, 2.8f, 75.f }, Of::MAPLE },
        { { Solid::BOX, -3.2f, 0.02762f, 48.55f, 1.1f, 17.65524f, 1.1f }, Of::SPRUCE },
        { { Solid::BOX, 0.f, 7.45f, 15.8f, 43.2f, 3.5f, 75.f }, Of::SPRUCE },
        { { Solid::BOX, 0.f, 4.24541f, 87.1f, 6.5f, 8.49082f, 33.072f }, Of::MAPLE },
        { { Solid::BOX, 0.f, 8.98283f, 61.3f, 6.3f, 11.44566f, 59.f }, Of::EBONY },
        { { Solid::BOX, 0.f, 2.36f, 119.8f, 11.2f, 8.32f, 20.4f }, Of::MAPLE },
        { { Solid::BOX, 0.f, 13.20113f, 49.53f, 9.f, 10.12f, 1.54f }, Of::MAPLE },
        { { Solid::BOX, 0.f, 6.25497f, 15.8f, 6.8f, 12.50994f, 22.f }, Of::EBONY },
        { { Solid::BOX, 1.747f, 11.15457f, 37.395f, 1.432f, 13.31913f, 82.51f }, Of::GUT },
        { { Solid::BOX, 0.58233f, 11.31812f, 37.4f, 0.60733f, 13.63624f, 82.5f }, Of::GUT },
        { { Solid::BOX, -0.58233f, 11.31812f, 37.4f, 0.60733f, 13.63624f, 82.5f }, Of::GUT },
        { { Solid::BOX, -1.747f, 11.15457f, 37.4f, 1.422f, 13.30913f, 82.5f }, Of::SPRING_STEEL },
        { { Solid::BOX, 0.f, 18.42698f, 55.755f, 72.9f, 4.f, 1.6f }, Of::MAPLE },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 14, 0, nullptr, 0, 0x7ffeull, false },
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
        { { Solid::BOX, -39.6f, -10.4f, 74.f, 2.8f, 31.2f, 20.f }, Of::WALNUT },
        { { Solid::BOX, 39.6f, 0.f, 0.f, 2.8f, 52.f, 74.f }, Of::WALNUT },
        { { Solid::BOX, 39.6f, -10.4f, 74.f, 2.8f, 31.2f, 20.f }, Of::WALNUT },
        { { Solid::BOX, 0.f, 15.f, 73.3f, 82.f, 19.f, 3.f }, Of::WALNUT },
        { { Solid::BOX, 0.f, -23.f, 84.6f, 82.f, 2.8f, 2.8f }, Of::WALNUT },
        { { Solid::BOX, 0.f, -1.f, 84.9f, 82.f, 1.6f, 2.2f }, Of::WALNUT },
        { { Solid::BOX, 0.f, -16.f, 89.f, 82.f, 1.f, 2.6f }, Of::WALNUT },
        { { Solid::BOX, -32.35833f, 0.5f, 74.2f, 7.58333f, 43.f, 18.f }, Of::SPRING_STEEL },
        { { Solid::BOX, -24.9625f, 0.82813f, 74.2f, 7.375f, 42.34375f, 18.f }, Of::SPRING_STEEL },
        { { Solid::BOX, -18.125f, 1.15625f, 74.2f, 8.55f, 41.6875f, 18.f }, Of::SPRING_STEEL },
        { { Solid::BOX, -10.625f, 1.48438f, 75.41945f, 8.55f, 41.03125f, 16.78055f }, Of::SPRING_STEEL },
        { { Solid::BOX, -3.125f, 1.8125f, 75.8f, 8.55f, 40.375f, 16.4f }, Of::SPRING_STEEL },
        { { Solid::BOX, 4.375f, 2.14063f, 75.8f, 8.55f, 39.71875f, 16.4f }, Of::SPRING_STEEL },
        { { Solid::BOX, 11.39167f, 2.46875f, 75.8f, 7.58333f, 39.0625f, 16.4f }, Of::SPRING_STEEL },
        { { Solid::BOX, 18.1625f, 2.79688f, 75.8f, 8.625f, 38.40625f, 16.4f }, Of::SPRING_STEEL },
        { { Solid::BOX, 25.625f, 3.125f, 75.8f, 8.55f, 37.75f, 16.4f }, Of::SPRING_STEEL },
        { { Solid::BOX, 32.5f, 3.45313f, 75.8f, 7.3f, 37.09375f, 16.4f }, Of::SPRING_STEEL },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 17, 0, nullptr, 0, 0x3fffeull, false },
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
    enum { WRECK0 };
    inline const Part wreck0[] = {
        { { Solid::BOX, 0.f, 0.f, 20.f, 14.f, 94.f, 43.f }, Of::BEECH },
        { { Solid::BOX, 0.f, -23.f, 63.f, 14.f, 46.f, 14.f }, Of::BEECH },
    };
    inline const Form LIST[] = {
        { "wreck0", wreck0, 2, 0, nullptr, 0, 0x6ull, false },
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
        { { Solid::BOX, -54.5f, -16.4f, 0.f, 4.f, 4.f, 64.f }, Of::IRON },
        { { Solid::BOX, -54.5f, 16.4f, 0.f, 4.f, 4.f, 64.f }, Of::IRON },
        { { Solid::BOX, 54.5f, -16.4f, 0.f, 4.f, 4.f, 64.f }, Of::IRON },
        { { Solid::BOX, 54.5f, 16.4f, 0.f, 4.f, 4.f, 64.f }, Of::IRON },
        { { Solid::BOX, 0.f, -8.95f, 64.f, 121.f, 25.1f, 13.05f }, Of::BIRCH_PLY },
        { { Solid::BOX, -59.8f, 0.f, 64.f, 1.6f, 43.4f, 13.f }, Of::BIRCH_PLY },
        { { Solid::BOX, 59.8f, 0.f, 64.f, 1.6f, 43.4f, 13.f }, Of::BIRCH_PLY },
        { { Solid::BOX, 0.f, 20.375f, 65.2f, 119.f, 2.45f, 5.05f }, Of::BIRCH_PLY },
        { { Solid::BOX, 0.05f, 11.2f, 65.4f, 117.9f, 16.f, 9.8f }, Of::BIRCH_PLY },
        { { Solid::BOX, 5.3f, -1.2f, 66.15f, 103.f, 33.f, 2.15f }, Of::ALUMINIUM },
        { { Solid::BOX, 8.5605f, 1.29049f, 67.1f, 90.371f, 34.83699f, 6.7f }, Of::MAPLE },
        { { Solid::BOX, 11.91176f, 2.51205f, 67.1f, 82.92353f, 32.39387f, 6.7f }, Of::MAPLE },
        { { Solid::BOX, 16.63409f, 3.73361f, 67.1f, 73.61819f, 29.95075f, 6.7f }, Of::MAPLE },
        { { Solid::BOX, 19.98535f, 4.95517f, 67.1f, 66.17071f, 27.50763f, 6.7f }, Of::MAPLE },
        { { Solid::BOX, 24.70768f, 6.17673f, 67.1f, 56.86537f, 25.06452f, 6.7f }, Of::MAPLE },
        { { Solid::BOX, 28.05895f, 7.39829f, 67.1f, 49.4179f, 22.6214f, 6.7f }, Of::MAPLE },
        { { Solid::BOX, 32.78128f, 8.61985f, 67.1f, 40.11256f, 20.17828f, 6.7f }, Of::MAPLE },
        { { Solid::BOX, 36.13254f, 9.84141f, 67.1f, 32.66508f, 17.73516f, 6.7f }, Of::MAPLE },
        { { Solid::BOX, 40.85487f, 10.60449f, 67.1f, 23.35975f, 16.20899f, 6.7f }, Of::MAPLE },
        { { Solid::BOX, 44.20614f, 10.60449f, 67.1f, 15.91227f, 16.20899f, 6.7f }, Of::MAPLE },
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
        { Solid{ Solid::BOX, 0.f, 8.55f, 111.6f, 1.4f, 33.4f, 1.4f }.weighed(29.86644f), Of::MAPLE },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 0.f, -7.45f, 0.f, 14.22966f, 1.45f }.weighed(1090.27744f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.f, -7.45f, 0.f, 1.f, 104.66f }.weighed(487.28025f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.f, -7.45f, 104.66f, 1.8f, 2.1f }.weighed(23.51294f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 1, 0, nullptr, 0, 0x2ull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x1cull, false },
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
        { { Solid::BOX, -73.9f, 0.f, 5.2f, 14.f, 77.f, 85.4f }, Of::IRON },
        { { Solid::BOX, 71.4f, 0.f, 5.2f, 5.f, 42.5f, 85.4f }, Of::IRON },
        { { Solid::BOX, 0.f, 0.f, 79.5f, 141.f, 75.f, 11.f }, Of::BLACK_LACQUER },
        { { Solid::BOX, 0.f, 15.5f, 1.f, 10.f, 30.f, 86.6f }, Of::SPRING_STEEL },
        { { Solid::BOX, -61.32738f, 0.30833f, 36.89171f, 15.14524f, 75.78333f, 52.35829f }, Of::ALUMINIUM },
        { { Solid::BOX, -47.18452f, 0.30833f, 47.02273f, 18.06587f, 70.85f, 42.21061f }, Of::ALUMINIUM },
        { { Solid::BOX, -33.04167f, -0.30833f, 55.06372f, 14.70079f, 65.91667f, 34.15295f }, Of::ALUMINIUM },
        { { Solid::BOX, -17.32738f, 0.30833f, 61.44586f, 14.47857f, 60.98333f, 27.75414f }, Of::ALUMINIUM },
        { { Solid::BOX, -3.18452f, 0.30833f, 66.51136f, 17.39921f, 56.05f, 22.67197f }, Of::ALUMINIUM },
        { { Solid::BOX, 10.95833f, -0.30833f, 70.53186f, 14.03413f, 51.11667f, 18.63481f }, Of::ALUMINIUM },
        { { Solid::BOX, 26.69762f, 0.30833f, 73.72293f, 13.8619f, 46.18333f, 15.42707f }, Of::ALUMINIUM },
        { { Solid::BOX, 40.85714f, 0.30833f, 76.25568f, 16.97143f, 41.25f, 12.87765f }, Of::ALUMINIUM },
        { { Solid::BOX, 55.f, -0.30833f, 78.26593f, 13.82857f, 36.31667f, 10.85074f }, Of::ALUMINIUM },
        { { Solid::BOX, 66.f, 8.6f, 79.86146f, 4.4f, 14.8f, 9.23854f }, Of::ALUMINIUM },
        { { Solid::BOX, -46.f, 31.f, 94.2f, 4.f, 38.f, 4.f }, Of::BIRCH },
        { { Solid::BOX, -15.33333f, 31.f, 94.2f, 4.f, 38.f, 4.f }, Of::BIRCH },
        { { Solid::BOX, 15.33333f, 31.f, 94.2f, 4.f, 38.f, 4.f }, Of::BIRCH },
        { { Solid::BOX, 46.f, 31.f, 94.2f, 4.f, 38.f, 4.f }, Of::BIRCH },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 18, 0, nullptr, 0, 0x7fffeull, false },
    };
}
namespace conga {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, 0.f, 0.f, 3.4f, 38.4f, 38.4f, 77.2f }, Of::MAPLE },
        { { Solid::BOX, 0.f, 0.f, 19.96f, 39.2f, 39.2f, 41.04f }, Of::CHROME },
        { { Solid::BOX, 0.f, 0.f, 61.75f, 41.6f, 41.6f, 19.5f }, Of::CHROME },
        { { Solid::BOX, 0.f, 0.f, 79.f, 30.8f, 30.8f, 2.f }, Of::CALFSKIN },
        { { Solid::BOX, -4.2f, 12.5f, 83.68f, 6.4f, 28.4f, 6.4f }, Of::RUBBER },
        { { Solid::BOX, 4.2f, 12.5f, 83.68f, 6.4f, 28.4f, 6.4f }, Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 6, 0, nullptr, 0, 0x7eull, false },
    };
}
namespace contrabassoon {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -27.981f, -0.02705f, 145.05001f, 6.83871f, 1.9f, 5.64822f }.weighed(46.45429f), Of::CANE },
        { Solid{ Solid::BOX, -4.19965f, -0.02705f, 45.39728f, 3.65845f, 3.65845f, 110.68695f }.weighed(402.66561f), Of::MAPLE },
        { Solid{ Solid::BOX, -0.39965f, -0.02705f, 40.5424f, 9.70977f, 2.10977f, 5.90977f }.weighed(45.31752f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 3.40035f, -0.02705f, 45.39728f, 4.80186f, 4.80186f, 110.68695f }.weighed(619.50827f), Of::MAPLE },
        { Solid{ Solid::BOX, 7.20035f, -0.02705f, 154.45764f, 10.85318f, 3.25318f, 7.05318f }.weighed(71.4333f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 11.00035f, -0.02705f, 45.39728f, 5.94527f, 5.94527f, 110.68695f }.weighed(836.35092f), Of::MAPLE },
        { Solid{ Solid::BOX, 14.80035f, -0.02705f, 39.39899f, 11.99659f, 4.39659f, 8.19659f }.weighed(97.54908f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 18.60035f, -0.02705f, 45.39728f, 7.08868f, 7.08868f, 110.68695f }.weighed(1053.19358f), Of::MAPLE },
        { Solid{ Solid::BOX, 22.40035f, -0.02705f, 153.31423f, 13.14f, 5.54f, 9.34f }.weighed(123.66486f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 7.20035f, -0.02705f, 57.89728f, 23.8f, 1.f, 1.f }.weighed(99.70661f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 7.20035f, -0.02705f, 141.58423f, 23.8f, 1.f, 1.f }.weighed(99.70661f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 26.20035f, -0.02705f, 131.48423f, 10.4f, 10.4f, 24.7f }.weighed(238.53467f), Of::BRASS },
        { Solid{ Solid::BOX, -5.07465f, 1.7292f, 108.18423f, 4.05f, 2.19243f, 17.8f }.weighed(82.79045f), Of::SILVER },
        { Solid{ Solid::BOX, -5.76595f, 1.73926f, 75.68423f, 4.26957f, 2.74293f, 22.8f }.weighed(99.01427f), Of::SILVER },
        { Solid{ Solid::BOX, -3.12465f, -1.65445f, 130.18423f, 3.65f, 2.f, 2.8f }.weighed(17.30179f), Of::SILVER },
        { Solid{ Solid::BOX, -2.40317f, 1.50287f, 56.28423f, 2.8892f, 4.29032f, 83.6f }.weighed(216.35021f), Of::SILVER },
        { Solid{ Solid::BOX, 3.77828f, 2.42443f, 59.37228f, 4.21637f, 3.37108f, 75.85f }.weighed(238.92593f), Of::SILVER },
        { Solid{ Solid::BOX, 10.12975f, 3.00309f, 52.63423f, 4.67346f, 2.78167f, 87.25f }.weighed(279.14496f), Of::SILVER },
        { Solid{ Solid::BOX, 19.82448f, 3.40834f, 60.72228f, 4.78366f, 3.63743f, 78.9f }.weighed(310.95112f), Of::SILVER },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 14.80035f, -0.02705f, 0.f, 7.2078f, 1.45f }.weighed(500.0901f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 14.80035f, -0.02705f, 0.f, 1.f, 36.82899f }.weighed(171.4699f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 14.80035f, -0.02705f, 36.82899f, 1.8f, 2.1f }.weighed(23.51294f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 19, 0, nullptr, 0, 0xffffeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x700000ull, false },
    };
}
namespace cornett {
    enum { WRECKHORN, HOLDER };
    inline const Part wreckhorn[] = {
        { Solid{ Solid::BOX, -23.20748f, 0.f, 145.f, 3.3f, 2.f, 2.f }.weighed(3.23751f), Of::WALNUT },
        { Solid{ Solid::BOX, 0.62622f, 0.5f, 135.34038f, 46.7674f, 3.4f, 11.85962f }.weighed(82.76138f), Of::WALNUT },
        { Solid{ Solid::BOX, 26.91857f, 0.f, 131.68251f, 9.27781f, 2.6f, 6.04482f }.weighed(42.51997f), Of::WALNUT },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 3.60151f, 0.f, 0.f, 16.98579f, 1.45f }.weighed(1427.59148f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 3.60151f, 0.f, 0.f, 1.f, 139.97046f }.weighed(651.68011f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 3.60151f, 0.f, 139.97046f, 2.6f, 4.32f, 4.36f }.weighed(99.18184f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckhorn", wreckhorn, 3, 0, nullptr, 0, 0xeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x70ull, false },
    };
}
namespace cowbell {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, 0.f, -10.735f, 21.8f, 4.2f, 3.8f, 6.8f }, Of::CHROME },
        { { Solid::BOX, 0.f, 1.015f, 20.8f, 14.f, 21.1f, 6.4f }, Of::IRON },
        { { Solid::BOX, 0.f, 19.481f, 31.364f, 3.f, 31.f, 3.f }, Of::MAPLE },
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
        { Solid{ Solid::CYLINDER, 0.f, -6.2f, 0.f, 14.50066f, 1.45f }.weighed(1120.80349f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.f, -6.2f, 0.f, 1.f, 104.66f }.weighed(487.28025f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.f, -6.2f, 104.66f, 1.8f, 2.1f }.weighed(23.51294f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 1, 0, nullptr, 0, 0x2ull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x1cull, false },
    };
}
namespace crotales {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, -68.63333f, 0.f, 3.6f, 4.f, 4.f, 79.4f }, Of::CHROME },
        { { Solid::BOX, 68.63333f, 0.f, 3.6f, 4.f, 4.f, 79.4f }, Of::CHROME },
        { { Solid::BOX, 0.f, 0.f, 82.6f, 165.26667f, 16.f, 7.2f }, Of::ALUMINIUM },
        { { Solid::BOX, -72.1f, 0.05833f, 84.7f, 19.86667f, 26.68333f, 7.9f }, Of::BRONZE },
        { { Solid::BOX, -58.65f, 0.05833f, 84.7f, 19.16667f, 26.21667f, 7.9f }, Of::BRONZE },
        { { Solid::BOX, -42.45f, 6.8f, 84.7f, 24.9f, 12.26667f, 3.5f }, Of::BRONZE },
        { { Solid::BOX, -26.775f, -0.05833f, 84.7f, 17.88333f, 25.28333f, 7.9f }, Of::BRONZE },
        { { Solid::BOX, -14.725f, -0.05833f, 84.7f, 17.18333f, 24.81667f, 7.9f }, Of::BRONZE },
        { { Solid::BOX, -3.14167f, -0.05833f, 84.7f, 16.48333f, 24.35f, 7.9f }, Of::BRONZE },
        { { Solid::BOX, 13.53333f, 0.05833f, 84.7f, 15.66667f, 23.88333f, 7.9f }, Of::BRONZE },
        { { Solid::BOX, 24.18333f, 0.05833f, 84.7f, 14.96667f, 23.41667f, 7.9f }, Of::BRONZE },
        { { Solid::BOX, 36.88333f, 6.8f, 84.7f, 19.3f, 9.46667f, 3.5f }, Of::BRONZE },
        { { Solid::BOX, 49.05833f, -0.05833f, 84.7f, 13.68333f, 22.48333f, 7.9f }, Of::BRONZE },
        { { Solid::BOX, 58.30833f, -0.05833f, 84.7f, 12.98333f, 22.01667f, 7.9f }, Of::BRONZE },
        { { Solid::BOX, 67.09167f, -0.05833f, 84.7f, 12.28333f, 21.55f, 7.9f }, Of::BRONZE },
        { { Solid::BOX, 77.63333f, 6.8f, 84.7f, 7.6f, 7.6f, 3.5f }, Of::BRONZE },
        { { Solid::BOX, -22.f, 28.5f, 98.f, 2.f, 31.f, 2.f }, Of::BIRCH },
        { { Solid::BOX, 22.f, 28.5f, 98.f, 2.f, 31.f, 2.f }, Of::BIRCH },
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
        { { Solid::BOX, 0.f, 0.f, 15.2f, 64.f, 45.6f, 45.6f }, Of::WALNUT },
        { { Solid::BOX, 0.f, 0.f, 13.4f, 61.44f, 49.2f, 49.2f }, Of::NYLON },
        { { Solid::BOX, -32.f, 0.f, 17.f, 3.6f, 42.f, 42.f }, Of::CALFSKIN },
        { { Solid::BOX, 32.f, 0.f, 17.1f, 3.4f, 41.8f, 41.8f }, Of::POLYESTER },
        { { Solid::BOX, -39.52f, 0.f, 0.8f, 6.4f, 6.4f, 40.4f }, Of::MAPLE },
        { { Solid::BOX, 38.435f, 0.f, 2.f, 2.f, 2.f, 37.f }, Of::CANE },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 6, 0, nullptr, 0, 0x7eull, false },
    };
}
namespace double_bass {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, 0.f, 0.f, 14.2f, 67.2f, 20.7f, 111.f }, Of::MAPLE },
        { { Solid::BOX, 0.f, -11.65f, 14.2f, 67.2f, 2.6f, 111.f }, Of::MAPLE },
        { { Solid::BOX, -4.736f, 0.92f, 63.11f, 1.628f, 27.74f, 1.628f }, Of::SPRUCE },
        { { Solid::BOX, 0.f, 12.6f, 14.2f, 67.2f, 5.388f, 111.f }, Of::SPRUCE },
        { { Solid::BOX, 0.f, 7.61355f, 119.312f, 9.6f, 15.2271f, 52.988f }, Of::MAPLE },
        { { Solid::BOX, 0.f, 15.18836f, 86.65f, 9.8f, 18.07872f, 85.6f }, Of::EBONY },
        { { Solid::BOX, 0.f, 5.03f, 171.7f, 16.1f, 11.96f, 30.2f }, Of::MAPLE },
        { { Solid::BOX, 0.f, 22.10619f, 64.23f, 15.f, 17.05f, 2.94f }, Of::MAPLE },
        { { Solid::BOX, 0.f, 10.48399f, 14.2f, 9.5f, 20.96799f, 33.f }, Of::EBONY },
        { { Solid::BOX, 2.72825f, 18.9756f, 46.631f, 2.6535f, 21.70119f, 125.194f }, Of::SPRING_STEEL },
        { { Solid::BOX, 0.90942f, 19.25115f, 46.651f, 1.01117f, 22.2123f, 125.154f }, Of::SPRING_STEEL },
        { { Solid::BOX, -0.90942f, 19.25115f, 46.656f, 1.00117f, 22.2023f, 125.144f }, Of::SPRING_STEEL },
        { { Solid::BOX, -2.72825f, 18.9756f, 46.656f, 2.6035f, 21.65119f, 125.144f }, Of::SPRING_STEEL },
        { { Solid::BOX, 0.f, 29.8721f, 74.44f, 73.9f, 4.f, 1.6f }, Of::MAPLE },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 14, 0, nullptr, 0, 0x7ffeull, false },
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
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, -3.5f, 4.5f, 12.1f, 35.8f, 7.8f, 0.5f }, Of::ROSEWOOD },
        { { Solid::BOX, -5.5f, -0.5f, 12.2f, 1.6f, 34.f, 2.8f }, Of::MAPLE },
        { { Solid::BOX, 22.5f, 7.9f, 12.2f, 1.6f, 19.8f, 2.8f }, Of::MAPLE },
        { { Solid::BOX, 0.f, 16.77f, 13.362f, 89.629f, 0.836f, 1.776f }, Of::BRONZE },
        { { Solid::BOX, 0.f, 13.72091f, 13.3645f, 85.651f, 0.831f, 1.771f }, Of::BRONZE },
        { { Solid::BOX, 0.f, 10.67182f, 13.367f, 81.673f, 0.826f, 1.766f }, Of::BRONZE },
        { { Solid::BOX, 0.f, 7.62273f, 13.3695f, 77.695f, 0.821f, 1.761f }, Of::BRONZE },
        { { Solid::BOX, 0.f, 4.57364f, 13.3745f, 73.717f, 0.811f, 1.751f }, Of::SPRING_STEEL },
        { { Solid::BOX, 0.f, 1.52455f, 13.376f, 69.739f, 0.808f, 1.748f }, Of::SPRING_STEEL },
        { { Solid::BOX, 0.f, -1.52455f, 13.3775f, 65.761f, 0.805f, 1.745f }, Of::SPRING_STEEL },
        { { Solid::BOX, 0.f, -4.57364f, 13.3785f, 61.783f, 0.803f, 1.743f }, Of::SPRING_STEEL },
        { { Solid::BOX, 0.f, -7.62273f, 13.3795f, 57.805f, 0.801f, 1.741f }, Of::SPRING_STEEL },
        { { Solid::BOX, 0.f, -10.67182f, 13.381f, 53.827f, 0.798f, 1.738f }, Of::SPRING_STEEL },
        { { Solid::BOX, 0.f, -13.72091f, 13.382f, 49.849f, 0.796f, 1.736f }, Of::SPRING_STEEL },
        { { Solid::BOX, 0.f, -16.77f, 13.3835f, 45.871f, 0.793f, 1.733f }, Of::SPRING_STEEL },
        { { Solid::BOX, -16.f, 39.f, 20.7f, 2.8f, 26.f, 3.2f }, Of::MAPLE },
        { { Solid::BOX, 16.f, 39.f, 20.7f, 2.8f, 26.f, 3.2f }, Of::MAPLE },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 17, 0, nullptr, 0, 0x3fffeull, false },
    };
}
namespace electric_guitar {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, 24.95f, 2.f, 4.15f, 28.4f, 21.4f, 2.2f }, Of::IVORY_SUBSTITUTE },
        { { Solid::BOX, 25.75f, 0.f, 4.47242f, 12.8f, 7.f, 1.22713f }, Of::IRON },
        { { Solid::BOX, -10.95f, 0.f, 0.9f, 36.9f, 5.534f, 3.2f }, Of::MAPLE },
        { { Solid::BOX, -5.6f, 0.f, 4.1f, 47.58f, 5.534f, 0.8f }, Of::ROSEWOOD },
        { { Solid::BOX, -29.35f, 0.f, 4.75f, 0.45f, 4.28f, 0.7f }, Of::BONE },
        { { Solid::BOX, -38.6f, -1.32f, 2.85f, 20.f, 13.3f, 3.6f }, Of::MAPLE },
        { { Solid::BOX, 35.81f, 0.f, 4.1755f, 3.6f, 7.6f, 1.6745f }, Of::CHROME },
        { { Solid::BOX, 4.2f, -2.224f, 5.2415f, 67.3f, 1.341f, 0.617f }, Of::SPRING_STEEL },
        { { Solid::BOX, 4.2f, -1.3344f, 5.2545f, 67.3f, 0.9054f, 0.591f }, Of::SPRING_STEEL },
        { { Solid::BOX, 4.2f, -0.4448f, 5.267f, 67.3f, 0.4708f, 0.566f }, Of::SPRING_STEEL },
        { { Solid::BOX, 4.2f, 0.4448f, 5.2785f, 67.3f, 0.4478f, 0.543f }, Of::SPRING_STEEL },
        { { Solid::BOX, 4.2f, 1.3344f, 5.2835f, 67.3f, 0.8474f, 0.533f }, Of::SPRING_STEEL },
        { { Solid::BOX, 4.2f, 2.224f, 5.2875f, 67.3f, 1.249f, 0.525f }, Of::SPRING_STEEL },
        { { Solid::BOX, 26.378f, -2.4f, 4.5f, 4.4f, 9.48f, 5.6f }, Of::CELLULOID },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 14, 0, nullptr, 0, 0x7ffeull, false },
    };
}
namespace english_horn {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 10.94485f, -0.01959f, 81.63602f, 3.46f, 3.46f, 33.5f, 0.f, 32.f }.weighed(168.18547f), Of::GRENADILLA },
        { Solid{ Solid::BOX, -7.33737f, -0.01959f, 110.25146f, 2.68319f, 2.68319f, 35.5f, 0.f, 32.f }.weighed(115.30175f), Of::GRENADILLA },
        { Solid{ Solid::BOX, -19.38498f, -0.01959f, 137.08384f, 4.73787f, 1.8f, 9.86805f, 0.f, 32.f }.weighed(15.50844f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, -25.03031f, -0.01959f, 142.74721f, 4.29448f, 0.9f, 4.00443f, 0.f, 32.f }.weighed(7.95764f), Of::CANE },
        { Solid{ Solid::BOX, -5.21251f, 1.42476f, 115.90252f, 3.1f, 2.09507f, 11.f, 0.f, 32.f }.weighed(53.97502f), Of::SILVER },
        { Solid{ Solid::BOX, 3.30701f, 1.59395f, 101.18042f, 3.4736f, 2.31128f, 11.6f, 0.f, 32.f }.weighed(57.87898f), Of::SILVER },
        { Solid{ Solid::BOX, -11.07848f, -1.31147f, 128.73967f, 2.7f, 2.07072f, 8.9f, 0.f, 32.f }.weighed(17.34782f), Of::SILVER },
        { Solid{ Solid::BOX, -4.12043f, 0.99967f, 111.72289f, 2.403f, 3.36875f, 26.1f, 0.f, 32.f }.weighed(120.09484f), Of::SILVER },
        { Solid{ Solid::BOX, 7.30649f, -0.09234f, 85.84036f, 2.76954f, 3.57541f, 29.5f, 0.f, 32.f }.weighed(148.52108f), Of::SILVER },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 4.4049f, -0.01959f, 0.f, 14.f, 1.45f }.weighed(1064.8587f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 4.4049f, -0.01959f, 0.f, 1.f, 103.87177f }.weighed(483.61037f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 5.27365f, -0.01959f, 103.52177f, 3.92344f, 3.92344f, 3.f, 0.f, 32.f }.weighed(23.39276f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 9, 0, nullptr, 0, 0x3feull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x1c00ull, false },
    };
}
namespace erhu {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 0.f, -1.1115f, 58.672f, 7.62102f, 13.f, 8.8f }.weighed(192.192f), Of::EBONY },
        { Solid{ Solid::BOX, 0.f, -7.3115f, 58.672f, 7.62102f, 0.6f, 8.8f }.weighed(14.47396f), Of::EBONY },
        { Solid{ Solid::BOX, 0.f, 5.3885f, 58.672f, 7.62102f, 0.2f, 8.8f }.weighed(2.41434f), Of::CALFSKIN },
        { Solid{ Solid::BOX, 0.f, -0.7365f, 57.1f, 2.2f, 6.f, 79.f }.weighed(239.74653f), Of::EBONY },
        { Solid{ Solid::BOX, 0.f, -1.7865f, 101.672f, 2.8f, 16.3f, 25.428f }.weighed(39.88242f), Of::EBONY },
        { Solid{ Solid::BOX, 0.f, -1.7865f, 101.672f, 2.8f, 16.3f, 16.728f }.weighed(39.79714f), Of::EBONY },
        { Solid{ Solid::BOX, 0.f, 2.576f, 102.372f, 0.7f, 2.825f, 1.4f }.weighed(1.39781f), Of::YARN },
        { Solid{ Solid::BOX, 0.f, 6.0885f, 62.472f, 1.2f, 2.f, 1.2f }.weighed(1.17607f), Of::MAPLE },
        { Solid{ Solid::BOX, 0.f, 5.7885f, 57.572f, 0.8f, 0.8f, 0.8f }.weighed(0.76404f), Of::BONE },
        { Solid{ Solid::BOX, 0.f, 5.2385f, 57.872f, 0.2f, 2.7f, 45.3f }.weighed(0.51202f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -0.15f, 5.5385f, 57.872f, 0.5f, 3.3f, 45.3f }.weighed(0.21775f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, 7.9365f, 65.872f, 77.4f, 4.f, 1.6f }.weighed(71.28707f), Of::CANE },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 0.f, -1.1115f, 0.f, 14.f, 1.45f }.weighed(1064.8587f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.f, -1.1115f, 0.f, 1.f, 55.06f }.weighed(256.35057f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, -1.1115f, 55.06f, 8.f, 14.1f, 2.f }.weighed(172.8096f), Of::RUBBER },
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
        { Solid{ Solid::BOX, 11.55639f, 0.f, 133.14462f, 35.5f, 20.6f, 1.4f, 0.f, -6.f }.weighed(0.001f), Of::MAPLE },
        { Solid{ Solid::BOX, 14.10047f, 1.51467f, 134.73049f, 0.52067f, 0.52067f, 5.96855f, 0.f, -6.f }.weighed(0.57993f), Of::SPRUCE },
        { Solid{ Solid::BOX, 12.032f, 0.f, 137.47875f, 35.5f, 20.6f, 1.784f, 0.f, -6.f }.weighed(3.23641f), Of::SPRUCE },
        { Solid{ Solid::BOX, -11.63218f, 0.f, 138.98298f, 15.576f, 3.4f, 3.15135f, 0.f, -6.f }.weighed(32.17377f), Of::MAPLE },
        { Solid{ Solid::BOX, -5.55651f, 0.f, 139.34183f, 27.5f, 4.2f, 3.83877f, 0.f, -6.f }.weighed(54.23042f), Of::EBONY },
        { Solid{ Solid::BOX, -24.53893f, 0.f, 139.65885f, 10.7f, 5.95f, 4.42f, 0.f, -6.f }.weighed(45.98081f), Of::MAPLE },
        { Solid{ Solid::BOX, 14.00123f, 0.f, 140.48313f, 0.7f, 4.2f, 3.41f, 0.f, -6.f }.weighed(3.02217f), Of::MAPLE },
        { Solid{ Solid::BOX, 24.53792f, 0.f, 136.07847f, 10.45f, 3.9f, 5.54773f, 0.f, -6.f }.weighed(19.75231f), Of::EBONY },
        { Solid{ Solid::BOX, 26.19393f, 3.51f, 133.81988f, 7.15f, 8.98f, 6.53f, 0.f, -6.f }.weighed(42.62881f), Of::EBONY },
        { Solid{ Solid::BOX, 0.3664f, -1.245f, 138.88589f, 38.892f, 0.986f, 4.41385f, 0.f, -6.f }.weighed(1.64754f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.36957f, -0.415f, 138.8859f, 38.892f, 0.462f, 4.47447f, 0.f, -6.f }.weighed(1.10589f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.36957f, 0.415f, 138.8859f, 38.892f, 0.462f, 4.47447f, 0.f, -6.f }.weighed(0.62206f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.3664f, 1.245f, 138.88589f, 38.892f, 0.986f, 4.41385f, 0.f, -6.f }.weighed(0.16167f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 11.34548f, 0.f, 143.28826f, 1.6f, 75.4f, 4.f, 0.f, -6.f }.weighed(70.58223f), Of::MAPLE },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 11.48322f, 0.f, 0.f, 16.70002f, 1.45f }.weighed(1389.84864f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 11.48322f, 0.f, 0.f, 1.f, 133.06f }.weighed(619.50611f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 11.48322f, 0.f, 133.06f, 2.6f, 9.53f, 4.36f }.weighed(215.51489f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 14, 0, nullptr, 0, 0x7ffeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x38000ull, false },
    };
}
namespace finger_bass {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, 33.5f, 2.25f, 4.15f, 32.4f, 21.9f, 2.4f }, Of::CELLULOID },
        { { Solid::BOX, 34.7f, 0.f, 4.39914f, 5.6f, 7.18848f, 1.5f }, Of::IRON },
        { { Solid::BOX, -11.45f, 0.f, 0.7f, 50.f, 6.1915f, 3.4f }, Of::MAPLE },
        { { Solid::BOX, -6.2f, 0.f, 4.1f, 60.48f, 6.1915f, 0.8f }, Of::ROSEWOOD },
        { { Solid::BOX, -36.4f, 0.f, 4.8f, 0.5f, 4.13f, 0.8f }, Of::BONE },
        { { Solid::BOX, -47.4f, -1.47f, 2.9f, 23.5f, 14.3f, 3.6f }, Of::MAPLE },
        { { Solid::BOX, 50.42f, 0.f, 4.10164f, 4.2f, 8.f, 1.94836f }, Of::CHROME },
        { { Solid::BOX, 8.15f, -2.28535f, 5.2165f, 89.3f, 1.8163f, 0.917f }, Of::NICKEL_SILVER },
        { { Solid::BOX, 8.15f, -0.76178f, 5.242f, 89.3f, 0.86577f, 0.866f }, Of::NICKEL_SILVER },
        { { Solid::BOX, 8.15f, 0.76178f, 5.2675f, 89.3f, 0.81477f, 0.815f }, Of::NICKEL_SILVER },
        { { Solid::BOX, 8.15f, 2.28535f, 5.293f, 89.3f, 1.6633f, 0.764f }, Of::NICKEL_SILVER },
        { { Solid::BOX, 34.448f, -2.5f, 4.7f, 4.f, 9.8f, 5.6f }, Of::LEATHER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 12, 0, nullptr, 0, 0x1ffeull, false },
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
        { Solid{ Solid::CYLINDER, 0.f, 14.08f, 0.f, 0.86f, 29.4f }.weighed(116.70966f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, -17.1906f, -15.695f, 0.f, 0.86f, 29.4f }.weighed(116.70966f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 17.1906f, -15.695f, 0.f, 0.86f, 29.4f }.weighed(116.70966f), Of::SPRING_STEEL },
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
        { Solid{ Solid::BOX, 0.95619f, 0.35f, 148.72503f, 8.1f, 8.f, 1.4f }.weighed(707.616f), Of::IRON },
        { Solid{ Solid::BOX, -1.44381f, 2.6f, 128.92503f, 2.2f, 2.2f, 20.5f }.weighed(134.90863f), Of::BRASS },
        { Solid{ Solid::BOX, -5.21907f, 3.515f, 131.82503f, 9.05052f, 3.33f, 4.7f }.weighed(26.61862f), Of::BRASS },
        { Solid{ Solid::BOX, 0.95619f, 2.6f, 128.92503f, 2.2f, 2.2f, 20.5f }.weighed(135.20237f), Of::BRASS },
        { Solid{ Solid::BOX, 0.95619f, 4.40069f, 132.02503f, 1.5f, 5.10139f, 4.3f }.weighed(12.92598f), Of::BRASS },
        { Solid{ Solid::BOX, 3.35619f, 2.6f, 128.92503f, 2.2f, 2.2f, 20.5f }.weighed(135.20237f), Of::BRASS },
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
        { Solid{ Solid::CYLINDER, 0.95619f, 2.6f, 0.f, 17.15004f, 1.45f }.weighed(1449.57336f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.95619f, 2.6f, 0.f, 1.f, 126.98503f }.weighed(591.22202f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.95619f, 2.6f, 126.98503f, 2.6f, 4.32f, 4.36f }.weighed(99.18184f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckhorn", wreckhorn, 15, 0, nullptr, 0, 0xfffeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x70000ull, false },
    };
}
namespace flute {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -33.1f, -0.71338f, 144.73676f, 0.8f, 2.52648f, 2.52648f }.weighed(37.55979f), Of::SILVER },
        { Solid{ Solid::BOX, -28.5f, 0.37662f, 144.65f, 1.2f, 0.1f, 2.7f }.weighed(2.88087f), Of::SILVER },
        { Solid{ Solid::BOX, 1.55f, 0.72662f, 145.f, 23.9f, 2.5f, 2.f }.weighed(43.49395f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 4.3f, 0.16041f, 143.53642f, 38.4f, 2.55758f, 4.69957f }.weighed(36.54817f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 3.8f, 0.00662f, 143.53641f, 3.4f, 2.25f, 2.43301f }.weighed(6.09136f), Of::NICKEL_SILVER },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 0.67f, -0.71338f, 0.f, 17.56845f, 1.45f }.weighed(1506.52778f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.67f, -0.71338f, 0.f, 1.f, 143.07f }.weighed(666.11107f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.67f, -0.71338f, 143.07f, 2.6f, 4.3f, 4.36f }.weighed(98.73526f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 5, 0, nullptr, 0, 0x3eull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x1c0ull, false },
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
namespace glockenspiel {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -37.4f, -9.03448f, 83.4f, 2.2f, 44.f, 5.8f }.weighed(294.4776f), Of::WALNUT },
        { Solid{ Solid::BOX, 37.4f, -9.03448f, 83.4f, 2.2f, 23.76f, 5.8f }.weighed(208.54666f), Of::WALNUT },
        { Solid{ Solid::BOX, 0.f, -9.03448f, 83.4f, 73.6f, 44.f, 7.8f }.weighed(1321.23296f), Of::WALNUT },
        { Solid{ Solid::BOX, -31.52941f, -8.8f, 89.4f, 6.94118f, 46.33103f, 3.f }.weighed(1254.1109f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -24.63235f, -9.26896f, 89.4f, 8.91176f, 43.51724f, 3.f }.weighed(1175.09959f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -17.73529f, -9.26896f, 89.4f, 6.94118f, 40.70345f, 3.f }.weighed(1096.08828f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -10.83824f, -8.56551f, 89.4f, 8.91176f, 37.42069f, 3.f }.weighed(1017.07697f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -3.94118f, -8.8f, 89.4f, 6.94118f, 35.07586f, 3.f }.weighed(938.06566f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 2.95588f, -9.26896f, 89.4f, 8.91176f, 32.26207f, 3.f }.weighed(859.05434f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 9.85294f, -9.26896f, 89.4f, 6.94118f, 29.44828f, 3.f }.weighed(780.04303f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 16.75f, -8.56551f, 89.4f, 8.91176f, 26.16552f, 3.f }.weighed(701.03172f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 23.64706f, -8.8f, 89.4f, 6.94118f, 23.82069f, 3.f }.weighed(622.02041f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 30.54412f, -9.26896f, 89.4f, 8.91176f, 21.0069f, 3.f }.weighed(543.0091f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -16.f, 15.91552f, 100.3f, 2.2f, 32.1f, 2.2f }.weighed(54.27102f), Of::BIRCH },
        { Solid{ Solid::BOX, 16.f, 15.91552f, 100.3f, 2.2f, 32.1f, 2.2f }.weighed(54.27102f), Of::BIRCH },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 0.f, -9.03448f, 0.f, 15.41264f, 1.45f }.weighed(1227.76236f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.f, -9.03448f, 0.f, 1.f, 79.06f }.weighed(368.09074f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, -9.03448f, 79.06f, 57.f, 33.1f, 2.f }.weighed(2890.4244f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 15, 0, nullptr, 0, 0xfffeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x70000ull, false },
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
        { { Solid::BOX, -49.f, 0.f, 11.4f, 13.f, 7.6f, 120.6f }, Of::WALNUT },
        { { Solid::BOX, 49.f, 0.f, 11.4f, 13.f, 7.6f, 120.6f }, Of::WALNUT },
        { { Solid::BOX, 0.f, 0.f, 131.f, 138.f, 8.f, 16.f }, Of::WALNUT },
        { { Solid::BOX, 0.f, -5.f, 33.5f, 85.f, 25.6f, 101.f }, Of::BRONZE },
        { { Solid::BOX, 0.f, 20.65f, 42.50395f, 12.4f, 27.1f, 40.8f }, Of::MAPLE },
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
        { Solid{ Solid::BOX, -20.63937f, 3.30701f, 71.5f, 6.26125f, 19.21402f, 5.7f }.weighed(183.20897f), Of::MAPLE },
        { Solid{ Solid::BOX, -14.49f, 3.38925f, 71.5f, 6.14f, 19.04955f, 5.7f }.weighed(180.94692f), Of::MAPLE },
        { Solid{ Solid::BOX, -8.5575f, 3.47148f, 71.5f, 6.695f, 18.88508f, 5.7f }.weighed(180.06639f), Of::MAPLE },
        { Solid{ Solid::BOX, -2.3475f, 3.55372f, 71.5f, 6.695f, 18.7206f, 5.7f }.weighed(177.80435f), Of::MAPLE },
        { Solid{ Solid::BOX, 3.8625f, 3.63596f, 71.5f, 6.695f, 18.55613f, 5.7f }.weighed(176.92382f), Of::MAPLE },
        { Solid{ Solid::BOX, 10.03062f, 3.7182f, 71.5f, 6.77875f, 18.39165f, 5.7f }.weighed(173.97102f), Of::MAPLE },
        { Solid{ Solid::BOX, 15.6975f, 3.80043f, 71.5f, 6.0375f, 18.22718f, 5.7f }.weighed(148.98604f), Of::MAPLE },
        { Solid{ Solid::BOX, 20.7f, 3.88267f, 71.5f, 6.14f, 18.06271f, 5.7f }.weighed(149.75908f), Of::MAPLE },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 0.f, 1.75f, 0.f, 14.f, 1.45f }.weighed(1064.8587f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.f, 1.75f, 0.f, 1.f, 51.96f }.weighed(241.91746f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, 1.75f, 51.96f, 42.f, 22.1f, 2.f }.weighed(1422.0024f), Of::RUBBER },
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
        { { Solid::BOX, -5.9f, 49.8f, 56.4f, 4.4f, 60.2f, 4.8f }, Of::BEECH },
        { { Solid::BOX, -19.7f, 22.f, 56.4f, 31.f, 4.5f, 4.8f }, Of::BEECH },
        { { Solid::BOX, 0.f, 77.3f, 56.4f, 69.4f, 5.4f, 4.8f }, Of::BEECH },
        { { Solid::BOX, -33.7f, 77.3f, 0.f, 6.f, 6.f, 61.2f }, Of::BEECH },
        { { Solid::BOX, 33.7f, 77.3f, 0.f, 6.f, 6.f, 61.2f }, Of::BEECH },
        { { Solid::BOX, -32.2f, -70.7f, 0.f, 6.f, 6.f, 61.2f }, Of::BEECH },
        { { Solid::BOX, -5.9f, 22.f, 0.f, 6.f, 6.f, 61.2f }, Of::BEECH },
        { { Solid::BOX, -39.35f, 0.f, 61.2f, 1.3f, 197.f, 22.f }, Of::WALNUT },
        { { Solid::BOX, 0.f, -0.175f, 61.2f, 80.7f, 197.35f, 23.f }, Of::WALNUT },
        { { Solid::BOX, -0.2f, -15.7f, 61.2f, 77.025f, 159.6f, 17.6f }, Of::SPRUCE },
        { { Solid::BOX, 0.f, 79.f, 61.2f, 77.f, 39.f, 20.9f }, Of::WALNUT },
        { { Solid::BOX, -33.16875f, 5.59164f, 66.8f, 11.2875f, 179.03829f, 14.02f }, Of::MAPLE },
        { { Solid::BOX, -25.45175f, 25.85254f, 66.8f, 10.2215f, 138.51649f, 14.02f }, Of::MAPLE },
        { { Solid::BOX, -17.21875f, 40.56844f, 66.8f, 10.1875f, 109.08469f, 14.02f }, Of::MAPLE },
        { { Solid::BOX, -9.50175f, 51.25434f, 66.8f, 9.1215f, 87.71289f, 14.02f }, Of::MAPLE },
        { { Solid::BOX, -1.26875f, 59.01524f, 66.8f, 9.0875f, 72.19109f, 14.02f }, Of::MAPLE },
        { { Solid::BOX, 6.5f, 64.65114f, 66.8f, 8.125f, 60.91929f, 14.02f }, Of::MAPLE },
        { { Solid::BOX, 14.36875f, 68.74204f, 66.8f, 8.8875f, 52.73749f, 14.02f }, Of::MAPLE },
        { { Solid::BOX, 22.51458f, 71.71294f, 66.8f, 9.09583f, 46.79569f, 14.02f }, Of::MAPLE },
        { { Solid::BOX, 30.31875f, 73.87384f, 66.8f, 9.9875f, 42.47389f, 14.02f }, Of::MAPLE },
        { { Solid::BOX, 35.71458f, 75.44474f, 66.8f, 4.69584f, 39.33209f, 14.02f }, Of::MAPLE },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 21, 0, nullptr, 0, 0x3ffffeull, false },
    };
}
namespace horn {
    enum { WRECKHORN, HOLDER };
    inline const Part wreckhorn[] = {
        { Solid{ Solid::BOX, -20.6185f, 10.55f, 144.641f, 6.263f, 2.718f, 2.718f }.weighed(123.14775f), Of::BRASS },
        { Solid{ Solid::BOX, -9.6185f, 10.55f, 145.355f, 17.027f, 1.29f, 1.29f }.weighed(26.05448f), Of::BRASS },
        { Solid{ Solid::BOX, -1.75f, 13.05f, 144.8f, 2.2f, 7.8f, 6.8f }.weighed(77.54707f), Of::BRASS },
        { Solid{ Solid::BOX, -2.6782f, 11.75f, 123.12931f, 3.1464f, 3.69f, 23.51569f }.weighed(75.01777f), Of::BRASS },
        { Solid{ Solid::BOX, 0.65f, 13.05f, 144.8f, 2.2f, 7.8f, 6.8f }.weighed(77.8782f), Of::BRASS },
        { Solid{ Solid::BOX, -0.2782f, 12.5f, 136.28432f, 3.1464f, 5.19f, 10.36069f }.weighed(36.42528f), Of::BRASS },
        { Solid{ Solid::BOX, 3.05f, 13.05f, 144.8f, 2.2f, 7.8f, 6.8f }.weighed(77.8782f), Of::BRASS },
        { Solid{ Solid::BOX, 5.8346f, 13.25f, 129.31207f, 6.8592f, 6.69f, 17.33293f }.weighed(115.90494f), Of::BRASS },
        { Solid{ Solid::BOX, 5.45f, 13.05f, 144.8f, 2.2f, 7.8f, 6.8f }.weighed(77.8782f), Of::BRASS },
        { Solid{ Solid::BOX, -3.08153f, 7.26154f, 128.1554f, 18.35305f, 7.86691f, 18.4896f }.weighed(41.5633f), Of::BRASS },
        { Solid{ Solid::BOX, 1.45f, 4.55f, 118.18044f, 28.46457f, 13.29f, 28.46457f }.weighed(516.22211f), Of::BRASS },
        { Solid{ Solid::BOX, 15.95f, -1.45f, 103.32543f, 29.f, 31.f, 31.f }.weighed(452.42689f), Of::BRASS },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 3.57552f, 5.86f, 0.f, 15.84888f, 1.45f }.weighed(1281.23128f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 3.57552f, 5.86f, 0.f, 1.f, 116.46771f }.weighed(542.25506f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 3.57552f, 5.86f, 116.46771f, 2.6f, 4.32f, 4.36f }.weighed(99.18184f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckhorn", wreckhorn, 12, 0, nullptr, 0, 0x1ffeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0xe000ull, false },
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
        { { Solid::BOX, 0.f, 0.f, 2.f, 47.52f, 47.52f, 35.6f }, Of::MAPLE_PLY },
        { { Solid::BOX, 0.f, 0.f, 37.6f, 45.8f, 45.8f, 0.05f }, Of::CALFSKIN },
        { { Solid::BOX, 0.f, 16.f, 42.65f, 1.4f, 33.4f, 1.4f }, Of::MAPLE },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 3, 0, nullptr, 0, 0xeull, false },
    };
}
namespace jazz_ride {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 0.f, 12.35f, 111.6f, 1.4f, 33.4f, 1.4f }.weighed(29.86644f), Of::MAPLE },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 0.f, -3.65f, 0.f, 15.05512f, 1.45f }.weighed(1185.05394f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.f, -3.65f, 0.f, 1.f, 104.66f }.weighed(487.28025f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.f, -3.65f, 104.66f, 1.8f, 2.1f }.weighed(23.51294f), Of::RUBBER },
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
        { Solid{ Solid::CYLINDER, 0.f, 10.33f, 0.f, 0.86f, 56.f }.weighed(222.30412f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, -15.02554f, -15.695f, 0.f, 0.86f, 56.f }.weighed(222.30412f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 15.02554f, -15.695f, 0.f, 0.86f, 56.f }.weighed(222.30412f), Of::SPRING_STEEL },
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
        { Solid{ Solid::BOX, 0.f, -1.9f, 85.55f, 0.52f, 10.f, 0.5f }.weighed(3.29566f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.6f, -2.08125f, 85.55f, 0.52f, 9.6375f, 0.5f }.weighed(3.1769f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -0.6f, -2.2625f, 85.55f, 0.52f, 9.275f, 0.5f }.weighed(3.05815f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 1.2f, -2.44375f, 85.55f, 0.52f, 8.9125f, 0.5f }.weighed(2.93939f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -1.2f, -2.625f, 85.55f, 0.52f, 8.55f, 0.5f }.weighed(2.82064f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 1.8f, -2.80625f, 85.55f, 0.52f, 8.1875f, 0.5f }.weighed(2.70188f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -1.8f, -2.9875f, 85.55f, 0.52f, 7.825f, 0.5f }.weighed(2.58313f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 2.4f, -3.16875f, 85.55f, 0.52f, 7.4625f, 0.5f }.weighed(2.46437f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -2.4f, -3.35f, 85.55f, 0.52f, 7.1f, 0.5f }.weighed(2.34562f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 3.f, -3.53125f, 85.55f, 0.52f, 6.7375f, 0.5f }.weighed(2.22686f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -3.f, -3.7125f, 85.55f, 0.52f, 6.375f, 0.5f }.weighed(2.10811f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 3.6f, -3.89375f, 85.55f, 0.52f, 6.0125f, 0.5f }.weighed(1.98935f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -3.6f, -4.075f, 85.55f, 0.52f, 5.65f, 0.5f }.weighed(1.8706f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 4.2f, -4.25625f, 85.55f, 0.52f, 5.2875f, 0.5f }.weighed(1.75184f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -4.2f, -4.4375f, 85.55f, 0.52f, 4.925f, 0.5f }.weighed(1.63309f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 4.8f, -4.61875f, 85.55f, 0.52f, 4.5625f, 0.5f }.weighed(1.55938f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -4.8f, -4.8f, 85.55f, 0.52f, 4.2f, 0.5f }.weighed(1.55938f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -8.f, 5.5f, 86.f, 6.2f, 2.2f, 2.2f }.weighed(7.03399f), Of::BONE },
        { Solid{ Solid::BOX, 8.f, 5.5f, 86.f, 6.2f, 2.2f, 2.2f }.weighed(7.03399f), Of::BONE },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 0.f, 0.f, 0.f, 14.f, 1.45f }.weighed(1064.8587f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.f, 0.f, 0.f, 1.f, 79.06f }.weighed(368.09074f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, 0.f, 79.06f, 11.f, 15.1f, 2.f }.weighed(254.4652f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 22, 0, nullptr, 0, 0x7ffffeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x3800000ull, false },
    };
}
namespace kendang {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, 0.f, 0.f, 10.2f, 66.f, 35.6f, 35.6f }, Of::WALNUT },
        { { Solid::BOX, 0.f, 0.f, 8.6f, 63.36f, 38.8f, 38.8f }, Of::LEATHER },
        { { Solid::BOX, -33.f, 0.f, 9.9f, 3.f, 36.2f, 36.2f }, Of::CALFSKIN },
        { { Solid::BOX, 33.f, 0.f, 16.1f, 2.8f, 23.8f, 23.8f }, Of::CALFSKIN },
        { { Solid::BOX, -40.3f, 0.f, 2.8f, 6.4f, 6.4f, 28.4f }, Of::RUBBER },
        { { Solid::BOX, 39.47f, 0.f, 3.4f, 5.2f, 5.2f, 27.2f }, Of::RUBBER },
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
        { { Solid::BOX, 76.f, 0.f, 10.61691f, 2.4f, 23.2f, 3.f }, Of::ROSEWOOD },
        { { Solid::BOX, -78.f, 0.f, 10.52306f, 2.4f, 22.8f, 2.6f }, Of::ROSEWOOD },
        { { Solid::BOX, -49.f, -9.6f, 10.88538f, 1.6f, 4.6f, 5.2f }, Of::IVORY_SUBSTITUTE },
        { { Solid::BOX, -40.75f, -8.f, 11.41375f, 1.6f, 4.6f, 5.2f }, Of::IVORY_SUBSTITUTE },
        { { Solid::BOX, -32.5f, -6.4f, 11.92559f, 1.6f, 4.6f, 5.2f }, Of::IVORY_SUBSTITUTE },
        { { Solid::BOX, -24.25f, -4.8f, 12.37234f, 1.6f, 4.6f, 5.2f }, Of::IVORY_SUBSTITUTE },
        { { Solid::BOX, -16.f, -3.2f, 12.7159f, 1.6f, 4.6f, 5.2f }, Of::IVORY_SUBSTITUTE },
        { { Solid::BOX, -7.75f, -1.6f, 12.92952f, 1.6f, 4.6f, 5.2f }, Of::IVORY_SUBSTITUTE },
        { { Solid::BOX, 0.5f, 0.f, 12.9999f, 1.6f, 4.6f, 5.2f }, Of::IVORY_SUBSTITUTE },
        { { Solid::BOX, 8.75f, 1.6f, 12.92277f, 1.6f, 4.6f, 5.2f }, Of::IVORY_SUBSTITUTE },
        { { Solid::BOX, 17.f, 3.2f, 12.70465f, 1.6f, 4.6f, 5.2f }, Of::IVORY_SUBSTITUTE },
        { { Solid::BOX, 25.25f, 4.8f, 12.36395f, 1.6f, 4.6f, 5.2f }, Of::IVORY_SUBSTITUTE },
        { { Solid::BOX, 33.5f, 6.4f, 11.9301f, 1.6f, 4.6f, 5.2f }, Of::IVORY_SUBSTITUTE },
        { { Solid::BOX, 41.75f, 8.f, 11.43043f, 1.6f, 4.6f, 5.2f }, Of::IVORY_SUBSTITUTE },
        { { Solid::BOX, 50.f, 9.6f, 10.91603f, 1.6f, 4.6f, 5.2f }, Of::IVORY_SUBSTITUTE },
        { { Solid::BOX, -1.f, -8.80063f, 12.86056f, 154.2f, 1.92375f, 4.01445f }, Of::NYLON },
        { { Solid::BOX, -1.f, -5.60063f, 12.86306f, 154.2f, 1.91875f, 4.96803f }, Of::NYLON },
        { { Solid::BOX, -1.f, -2.40062f, 12.86556f, 154.2f, 1.91375f, 5.52021f }, Of::NYLON },
        { { Solid::BOX, -1.f, 0.79938f, 12.86806f, 154.2f, 1.90875f, 5.58684f }, Of::NYLON },
        { { Solid::BOX, -1.f, 3.99938f, 12.87056f, 154.2f, 1.90375f, 5.28659f }, Of::NYLON },
        { { Solid::BOX, -1.f, 7.19937f, 12.87306f, 154.2f, 1.89875f, 4.50704f }, Of::NYLON },
        { { Solid::BOX, -1.f, 9.6f, 12.87556f, 154.2f, 0.295f, 3.48797f }, Of::NYLON },
        { { Solid::BOX, 72.225f, -5.8f, 12.91691f, 3.2f, 20.36f, 5.6f }, Of::IVORY_SUBSTITUTE },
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
namespace machine {
    enum { FOOTING, WRECK0 };
    inline const Part footing[] = {
        { { Solid::BOX, 0.f, 1.5f, 0.f, 66.f, 55.f, 51.666666666666664f }, Of::BEECH },
    };
    inline const Part wreck0[] = {
        { { Solid::BOX, 0.f, 1.5f, 51.666666666666664f, 66.f, 55.f, 51.666666666666664f }, Of::BEECH },
        { { Solid::BOX, 0.f, 1.5f, 103.33333333333333f, 66.f, 55.f, 51.666666666666664f }, Of::BEECH },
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
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, 14.85f, 6.9f, 5.1f, 15.6f, 6.2f, 2.5936f }, Of::CELLULOID },
        { { Solid::BOX, -8.25f, 0.f, 2.2f, 17.3f, 4.1325f, 4.4f }, Of::MAPLE },
        { { Solid::BOX, -4.25f, 0.f, 6.7f, 25.28f, 4.1325f, 0.75f }, Of::EBONY },
        { { Solid::BOX, -16.85f, 0.f, 7.2f, 0.4f, 2.85f, 0.6f }, Of::BONE },
        { { Solid::BOX, -24.85f, 0.f, 5.3f, 17.f, 10.4f, 3.4f }, Of::MAPLE },
        { { Solid::BOX, 18.35f, 0.f, 6.56016f, 1.4f, 9.5f, 1.93984f }, Of::EBONY },
        { { Solid::BOX, 31.85f, 0.f, 2.9f, 3.2f, 4.4f, 3.71078f }, Of::BRASS },
        { { Solid::BOX, 7.6f, -1.5865f, 7.349f, 49.1f, 1.549f, 1.302f }, Of::BRONZE },
        { { Solid::BOX, 7.6f, -0.52883f, 7.367f, 49.1f, 0.84167f, 1.266f }, Of::BRONZE },
        { { Solid::BOX, 7.6f, 0.52883f, 7.381f, 49.1f, 0.81367f, 1.238f }, Of::SPRING_STEEL },
        { { Solid::BOX, 7.6f, 1.5865f, 7.386f, 49.1f, 1.475f, 1.228f }, Of::SPRING_STEEL },
        { { Solid::BOX, 12.014f, -2.1f, 7.3f, 4.f, 8.52f, 5.6f }, Of::CELLULOID },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 12, 0, nullptr, 0, 0x1ffeull, false },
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
        { { Solid::CYLINDER, -57.006f, 16.8f, 19.6f, 2.f, 62.f }, Of::BRASS },
        { { Solid::CYLINDER, -51.056f, 16.383f, 23.199f, 2.f, 58.401f }, Of::BRASS },
        { { Solid::CYLINDER, -45.156f, 15.967f, 29.57f, 2.f, 52.03f }, Of::BRASS },
        { { Solid::CYLINDER, -39.306f, 15.758f, 32.491f, 2.f, 49.109f }, Of::BRASS },
        { { Solid::CYLINDER, -33.506f, 15.342f, 37.849f, 2.f, 43.751f }, Of::BRASS },
        { { Solid::CYLINDER, -27.756f, 14.925f, 42.622f, 2.f, 38.978f }, Of::BRASS },
        { { Solid::CYLINDER, -22.056f, 14.508f, 46.874f, 2.f, 34.726f }, Of::BRASS },
        { { Solid::CYLINDER, -16.406f, 14.3f, 48.823f, 2.f, 32.777f }, Of::BRASS },
        { { Solid::CYLINDER, -10.806f, 13.883f, 52.399f, 2.f, 29.201f }, Of::BRASS },
        { { Solid::CYLINDER, -5.256f, 13.467f, 55.585f, 2.f, 26.015f }, Of::BRASS },
        { { Solid::CYLINDER, 0.244f, 13.258f, 57.045f, 2.f, 24.555f }, Of::BRASS },
        { { Solid::CYLINDER, 5.694f, 12.842f, 59.724f, 2.f, 21.876f }, Of::BRASS },
        { { Solid::CYLINDER, 11.094f, 12.425f, 62.111f, 2.f, 19.489f }, Of::BRASS },
        { { Solid::CYLINDER, 16.444f, 12.008f, 64.237f, 2.f, 17.363f }, Of::BRASS },
        { { Solid::CYLINDER, 21.744f, 11.8f, 65.212f, 2.f, 16.388f }, Of::BRASS },
        { { Solid::CYLINDER, 26.994f, 11.383f, 67.f, 2.f, 14.6f }, Of::BRASS },
        { { Solid::CYLINDER, 32.194f, 10.967f, 68.593f, 2.f, 13.007f }, Of::BRASS },
        { { Solid::CYLINDER, 37.344f, 10.758f, 69.323f, 2.f, 12.277f }, Of::BRASS },
        { { Solid::CYLINDER, 42.444f, 10.342f, 70.662f, 2.f, 10.938f }, Of::BRASS },
        { { Solid::CYLINDER, 47.494f, 9.925f, 71.855f, 2.f, 9.745f }, Of::BRASS },
        { { Solid::CYLINDER, 52.494f, 9.508f, 72.919f, 2.f, 8.681f }, Of::BRASS },
        { { Solid::CYLINDER, 57.444f, 9.3f, 73.406f, 2.f, 8.194f }, Of::BRASS },
    };
    inline const Part pipes1[] = {
        { { Solid::CYLINDER, -54.025f, -18.992f, 23.126f, 2.f, 61.874f }, Of::BRASS },
        { { Solid::CYLINDER, -48.1f, -18.575f, 29.877f, 2.f, 55.123f }, Of::BRASS },
        { { Solid::CYLINDER, -36.4f, -17.95f, 38.647f, 2.f, 46.353f }, Of::BRASS },
        { { Solid::CYLINDER, -30.625f, -17.533f, 43.704f, 2.f, 41.296f }, Of::BRASS },
        { { Solid::CYLINDER, -24.9f, -17.117f, 48.21f, 2.f, 36.79f }, Of::BRASS },
        { { Solid::CYLINDER, -13.6f, -16.492f, 54.063f, 2.f, 30.937f }, Of::BRASS },
        { { Solid::CYLINDER, -8.025f, -16.075f, 57.438f, 2.f, 27.562f }, Of::BRASS },
        { { Solid::CYLINDER, 2.975f, -15.45f, 61.823f, 2.f, 23.177f }, Of::BRASS },
        { { Solid::CYLINDER, 8.4f, -15.033f, 64.352f, 2.f, 20.648f }, Of::BRASS },
        { { Solid::CYLINDER, 13.775f, -14.617f, 66.605f, 2.f, 18.395f }, Of::BRASS },
        { { Solid::CYLINDER, 24.375f, -13.992f, 69.532f, 2.f, 15.468f }, Of::BRASS },
        { { Solid::CYLINDER, 29.6f, -13.575f, 71.219f, 2.f, 13.781f }, Of::BRASS },
        { { Solid::CYLINDER, 39.9f, -12.95f, 73.412f, 2.f, 11.588f }, Of::BRASS },
        { { Solid::CYLINDER, 44.975f, -12.533f, 74.676f, 2.f, 10.324f }, Of::BRASS },
        { { Solid::CYLINDER, 50.f, -12.117f, 75.802f, 2.f, 9.198f }, Of::BRASS },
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
        { Solid{ Solid::CYLINDER, 0.f, 6.49f, 0.f, 0.86f, 47.14f }.weighed(187.13243f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, -12.80852f, -15.695f, 0.f, 0.86f, 47.14f }.weighed(187.13243f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 12.80852f, -15.695f, 0.f, 0.86f, 47.14f }.weighed(187.13243f), Of::SPRING_STEEL },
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
        { { Solid::BOX, 0.f, 0.f, 6.5f, 58.f, 31.f, 31.f }, Of::ROSEWOOD },
        { { Solid::BOX, 0.f, 0.f, 5.3f, 56.26f, 33.4f, 33.4f }, Of::LEATHER },
        { { Solid::BOX, -29.f, 0.f, 9.2f, 2.8f, 25.6f, 25.6f }, Of::CALFSKIN },
        { { Solid::BOX, 29.f, 0.f, 11.4f, 2.8f, 21.2f, 21.2f }, Of::CALFSKIN },
        { { Solid::BOX, -36.f, 0.f, 0.f, 6.f, 6.f, 25.f }, Of::RUBBER },
        { { Solid::BOX, 35.49f, 0.f, 0.4f, 5.2f, 5.2f, 24.2f }, Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 6, 0, nullptr, 0, 0x7eull, false },
    };
}
namespace music_box {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -1.4f, 0.075f, 79.5f, 19.5f, 12.8f, 4.7f }.weighed(170.4543f), Of::WALNUT },
        { Solid{ Solid::BOX, -1.4f, -5.725f, 84.2f, 19.5f, 1.9f, 11.776f }.weighed(160.33997f), Of::WALNUT },
        { Solid{ Solid::BOX, -1.4f, 0.075f, 79.6f, 16.9f, 10.2f, 3.f }.weighed(304.8682f), Of::CAST_IRON },
        { Solid{ Solid::BOX, -1.3f, -1.725f, 81.f, 14.4f, 3.4f, 3.4f }.weighed(151.68123f), Of::BRASS },
        { Solid{ Solid::BOX, 7.525f, -0.725f, 80.25f, 7.25f, 5.2f, 6.1f }.weighed(195.5f), Of::BRASS },
        { Solid{ Solid::BOX, -2.f, 5.975f, 82.05f, 10.4f, 1.4f, 1.f }.weighed(47.736f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -6.19172f, 2.675f, 82.4f, 1.09655f, 5.6f, 0.7f }.weighed(5.26916f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -5.26069f, 2.675f, 82.4f, 1.08414f, 5.6f, 0.7f }.weighed(5.2938f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -4.32966f, 2.675f, 82.4f, 1.07172f, 5.6f, 0.7f }.weighed(5.32511f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -3.39862f, 2.675f, 82.4f, 1.05931f, 5.6f, 0.7f }.weighed(4.4594f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -2.46759f, 2.675f, 82.4f, 1.0469f, 5.6f, 0.7f }.weighed(4.08111f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -1.53655f, 2.675f, 82.4f, 1.03448f, 5.6f, 0.7f }.weighed(4.16334f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -0.60552f, 2.675f, 82.4f, 1.02207f, 5.6f, 0.7f }.weighed(4.24716f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.32552f, 2.675f, 82.4f, 1.00966f, 5.6f, 0.7f }.weighed(4.33132f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 1.25655f, 2.675f, 82.4f, 0.99724f, 5.6f, 0.7f }.weighed(4.41454f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 2.18759f, 2.675f, 82.4f, 0.98483f, 5.6f, 0.7f }.weighed(4.49556f), Of::SPRING_STEEL },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, -1.4f, 0.075f, 0.f, 14.f, 1.45f }.weighed(1064.8587f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, -1.4f, 0.075f, 0.f, 1.f, 76.06f }.weighed(354.12321f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -1.4f, 0.075f, 76.06f, 17.f, 12.1f, 2.f }.weighed(315.1324f), Of::RUBBER },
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
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, 16.95f, 0.f, 9.95f, 11.7f, 11.7f, 0.4f }, Of::CEDAR },
        { { Solid::BOX, -15.3f, 0.f, 3.1f, 32.6f, 6.15f, 6.8f }, Of::CEDAR },
        { { Solid::BOX, -9.55f, 0.f, 9.9f, 44.08f, 6.15f, 0.8f }, Of::EBONY },
        { { Solid::BOX, -31.55f, 0.f, 10.4f, 0.5f, 5.2f, 0.8f }, Of::BONE },
        { { Solid::BOX, -40.45f, 0.f, 6.65f, 17.8f, 10.2f, 3.75f }, Of::CEDAR },
        { { Solid::BOX, 33.45f, 0.f, 10.11459f, 2.8f, 18.6f, 1.78541f }, Of::ROSEWOOD },
        { { Solid::BOX, 1.6f, -2.574f, 10.944f, 66.5f, 1.404f, 0.812f }, Of::COPPER },
        { { Solid::BOX, 1.6f, -1.5444f, 10.9545f, 66.5f, 0.9462f, 0.791f }, Of::COPPER },
        { { Solid::BOX, 1.6f, -0.5148f, 10.962f, 66.5f, 0.4944f, 0.776f }, Of::COPPER },
        { { Solid::BOX, 1.6f, 0.5148f, 10.949f, 66.5f, 0.5204f, 0.802f }, Of::NYLON },
        { { Solid::BOX, 1.6f, 1.5444f, 10.9595f, 66.5f, 0.9362f, 0.781f }, Of::NYLON },
        { { Solid::BOX, 1.6f, 2.574f, 10.9645f, 66.5f, 1.363f, 0.771f }, Of::NYLON },
        { { Solid::BOX, 21.75f, -2.45f, 10.4f, 3.2f, 9.64f, 5.6f }, Of::LEATHER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 13, 0, nullptr, 0, 0x3ffeull, false },
    };
}
namespace oboe {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -15.96136f, -0.13983f, 139.70859f, 0.7f, 0.7f, 7.2f, 0.f, 32.f }.weighed(12.8209f), Of::CANE },
        { Solid{ Solid::BOX, 0.22767f, 1.4283f, 106.71429f, 2.f, 2.73246f, 23.1f, 0.f, 32.f }.weighed(20.38204f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, -5.1771f, -0.55162f, 118.50215f, 3.56312f, 4.48582f, 18.2f, 0.f, 32.f }.weighed(27.44388f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 4.06957f, 0.63708f, 101.2853f, 5.40129f, 2.32116f, 19.f, 0.f, 32.f }.weighed(34.61878f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 9.59119f, 0.76731f, 95.19483f, 2.69586f, 2.37f, 6.9f, 0.f, 32.f }.weighed(12.18272f), Of::NICKEL_SILVER },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, -0.15096f, -0.13983f, 0.f, 14.18685f, 1.45f }.weighed(1085.50746f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, -0.15096f, -0.13983f, 0.f, 1.f, 114.56426f }.weighed(533.3929f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.59597f, -0.13983f, 114.21426f, 3.63614f, 3.63614f, 3.f, 0.f, 32.f }.weighed(21.3078f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 5, 0, nullptr, 0, 0x3eull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x1c0ull, false },
    };
}
namespace open_hat {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 0.f, 8.55f, 111.6f, 1.4f, 33.4f, 1.4f }.weighed(29.86644f), Of::MAPLE },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 0.f, -7.45f, 0.f, 14.22966f, 1.45f }.weighed(1090.27744f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.f, -7.45f, 0.f, 1.f, 104.66f }.weighed(487.28025f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.f, -7.45f, 104.66f, 1.8f, 2.1f }.weighed(23.51294f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 1, 0, nullptr, 0, 0x2ull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x1cull, false },
    };
}
namespace open_piano {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, -46.f, 0.f, 0.f, 4.f, 4.f, 681.6f }, Of::MAPLE },
        { { Solid::BOX, 46.f, 0.f, 0.f, 4.f, 4.f, 681.6f }, Of::MAPLE },
        { { Solid::BOX, 0.f, 0.f, 68.f, 96.f, 50.f, 4.f }, Of::MAPLE },
        { { Solid::BOX, 0.f, 0.f, 681.6f, 96.f, 4.f, 4.f }, Of::MAPLE },
        { { Solid::BOX, -39.5f, 10.475f, 71.8f, 7.3f, 21.05f, 609.8f }, Of::MAPLE },
        { { Solid::BOX, -32.4f, 10.475f, 71.8f, 7.1f, 21.05f, 609.8f }, Of::MAPLE },
        { { Solid::BOX, -25.8f, 10.475f, 71.8f, 8.3f, 21.05f, 609.8f }, Of::MAPLE },
        { { Solid::BOX, -18.6f, 10.475f, 71.8f, 8.3f, 21.05f, 609.8f }, Of::MAPLE },
        { { Solid::BOX, -11.4f, 10.475f, 71.8f, 8.3f, 21.05f, 609.8f }, Of::MAPLE },
        { { Solid::BOX, -4.2f, 10.475f, 71.8f, 8.3f, 21.05f, 609.8f }, Of::MAPLE },
        { { Solid::BOX, 2.5f, 10.475f, 71.8f, 7.3f, 21.05f, 609.8f }, Of::MAPLE },
        { { Solid::BOX, 9.f, 10.475f, 71.8f, 8.3f, 21.05f, 609.8f }, Of::MAPLE },
        { { Solid::BOX, 16.2f, 10.475f, 71.8f, 8.3f, 21.05f, 609.8f }, Of::MAPLE },
        { { Solid::BOX, 23.4f, 10.475f, 71.8f, 8.3f, 21.05f, 609.8f }, Of::MAPLE },
        { { Solid::BOX, 30.6f, 10.475f, 71.8f, 8.3f, 21.05f, 609.8f }, Of::MAPLE },
        { { Solid::BOX, 37.4f, 10.475f, 71.8f, 7.5f, 21.05f, 609.8f }, Of::MAPLE },
        { { Solid::BOX, 42.f, 10.475f, 71.8f, 2.3f, 21.05f, 609.8f }, Of::MAPLE },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 17, 0, nullptr, 0, 0x3fffeull, false },
    };
}
namespace oud {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, 10.35f, 0.f, 18.4f, 24.3f, 18.4f, 0.4f }, Of::ROSEWOOD },
        { { Solid::BOX, -19.5f, 0.f, 12.9f, 20.6f, 5.705f, 5.5f }, Of::WALNUT },
        { { Solid::BOX, -19.6f, 0.f, 18.4f, 20.38f, 5.705f, 0.6f }, Of::EBONY },
        { { Solid::BOX, -29.75f, 0.f, 18.6f, 0.4f, 3.9f, 0.6f }, Of::BONE },
        { { Solid::BOX, -33.12002f, 0.f, 2.59445f, 8.4167f, 16.4f, 15.7505f }, Of::WALNUT },
        { { Solid::BOX, 28.75f, 0.f, 18.3f, 2.f, 14.5f, 1.2f }, Of::ROSEWOOD },
        { { Solid::BOX, -0.075f, -2.7905f, 19.045f, 59.55f, 2.849f, 0.71f }, Of::COPPER },
        { { Solid::BOX, -0.075f, -1.6743f, 19.055f, 59.55f, 2.0734f, 0.69f }, Of::COPPER },
        { { Solid::BOX, -0.075f, -0.5581f, 19.063f, 59.55f, 1.0418f, 0.674f }, Of::COPPER },
        { { Solid::BOX, -0.075f, 0.5581f, 19.054f, 59.55f, 1.0598f, 0.692f }, Of::NYLON },
        { { Solid::BOX, -0.075f, 1.6743f, 19.062f, 59.55f, 2.0594f, 0.676f }, Of::NYLON },
        { { Solid::BOX, -0.075f, 2.7905f, 19.068f, 59.55f, 3.063f, 0.664f }, Of::NYLON },
        { { Solid::BOX, 20.56f, -2.7f, 18.4f, 2.f, 10.44f, 5.6f }, Of::BONE },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 13, 0, nullptr, 0, 0x3ffeull, false },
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
        { Solid{ Solid::BOX, -14.30692f, -1.02f, 78.02473f, 32.f, 2.8f, 5.f, 0.f, -12.f }.weighed(315.84f), Of::MAPLE },
        { Solid{ Solid::BOX, -29.46821f, 0.78f, 84.52197f, 0.5f, 0.8f, 5.f, 0.f, -12.f }.weighed(3.8f), Of::BONE },
        { Solid{ Solid::BOX, 34.11138f, 0.99826f, 69.23784f, 2.f, 0.96349f, 8.3f, 0.f, -12.f }.weighed(135.94835f), Of::BRASS },
        { Solid{ Solid::BOX, 39.00212f, 0.76984f, 68.19828f, 2.f, 0.62032f, 8.3f, 0.f, -12.f }.weighed(87.52712f), Of::BRASS },
        { Solid{ Solid::BOX, 5.27852f, 1.28f, 74.15647f, 70.2f, 0.6f, 1.421f, 0.f, -12.f }.weighed(6.1776f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 5.07389f, 1.28f, 73.43264f, 70.2f, 0.6f, 0.9326f, 0.f, -12.f }.weighed(4.46285f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 4.86927f, 1.28f, 72.70881f, 70.2f, 0.6f, 0.4442f, 0.f, -12.f }.weighed(3.02655f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 4.66464f, 1.28f, 71.74611f, 70.2f, 0.6f, 0.4442f, 0.f, -12.f }.weighed(1.86843f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 4.46001f, 1.28f, 70.54456f, 70.2f, 0.6f, 0.9326f, 0.f, -12.f }.weighed(0.98831f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 4.25539f, 1.28f, 69.34301f, 70.2f, 0.6f, 1.421f, 0.f, -12.f }.weighed(0.3861f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -38.27154f, 0.58f, 81.73732f, 18.f, 3.2f, 10.8f, 0.f, -12.f }.weighed(347.88121f), Of::MAPLE },
        { Solid{ Solid::BOX, -7.21535f, 0.68f, 75.11397f, 45.5f, 0.2f, 5.f, 0.f, -12.f }.weighed(26.1f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 24.56238f, 2.77f, 78.36575f, 1.8f, 2.7f, 0.1f, 0.f, -12.f }.weighed(0.67068f), Of::CELLULOID },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 19.04702f, -1.77f, 0.f, 14.f, 1.45f }.weighed(1064.8587f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 19.04702f, -1.77f, 0.f, 1.f, 58.40964f }.weighed(271.94596f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 19.04702f, -1.77f, 58.40964f, 2.6f, 7.02f, 4.36f }.weighed(159.4696f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 13, 0, nullptr, 0, 0x3ffeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x1c000ull, false },
    };
}
namespace paired_disc {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 0.f, 9.15f, 111.6f, 1.4f, 33.4f, 1.4f }.weighed(29.86644f), Of::MAPLE },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 0.f, -6.85f, 0.f, 14.23918f, 1.45f }.weighed(1091.33967f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.f, -6.85f, 0.f, 1.f, 104.66f }.weighed(487.28025f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.f, -6.85f, 104.66f, 1.8f, 2.1f }.weighed(23.51294f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 1, 0, nullptr, 0, 0x2ull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x1cull, false },
    };
}
namespace pan_pipes {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 0.f, 1.3625f, 143.f, 28.5f, 0.3f, 0.8f }.weighed(4.1724f), Of::WALNUT },
        { Solid{ Solid::BOX, 0.f, -0.7375f, 136.7f, 28.5f, 0.3f, 0.8f }.weighed(4.1724f), Of::WALNUT },
        { Solid{ Solid::BOX, 0.f, 1.3625f, 136.7f, 28.5f, 0.3f, 0.8f }.weighed(4.1724f), Of::WALNUT },
        { Solid{ Solid::BOX, -13.3f, 0.3125f, 121.f, 2.08f, 2.08f, 25.f }.weighed(19.28694f), Of::CANE },
        { Solid{ Solid::BOX, -11.4f, 0.3125f, 122.403f, 2.08f, 2.08f, 23.597f }.weighed(18.23792f), Of::CANE },
        { Solid{ Solid::BOX, -9.5f, 0.3125f, 123.728f, 2.08f, 2.08f, 22.272f }.weighed(17.24722f), Of::CANE },
        { Solid{ Solid::BOX, -7.6f, 0.3125f, 124.978f, 2.08f, 2.08f, 21.022f }.weighed(16.3126f), Of::CANE },
        { Solid{ Solid::BOX, -5.7f, 0.3125f, 126.157f, 2.08f, 2.08f, 19.843f }.weighed(15.43106f), Of::CANE },
        { Solid{ Solid::BOX, -3.8f, 0.3125f, 127.271f, 2.08f, 2.08f, 18.729f }.weighed(14.59812f), Of::CANE },
        { Solid{ Solid::BOX, -1.9f, 0.3125f, 128.322f, 2.08f, 2.08f, 17.678f }.weighed(13.81229f), Of::CANE },
        { Solid{ Solid::BOX, 0.f, 0.3125f, 129.315f, 2.08f, 2.08f, 16.685f }.weighed(13.06983f), Of::CANE },
        { Solid{ Solid::BOX, 1.9f, 0.3125f, 130.251f, 2.08f, 2.08f, 15.749f }.weighed(12.36998f), Of::CANE },
        { Solid{ Solid::BOX, 3.8f, 0.3125f, 131.135f, 2.08f, 2.08f, 14.865f }.weighed(11.70901f), Of::CANE },
        { Solid{ Solid::BOX, 5.7f, 0.3125f, 131.969f, 2.08f, 2.08f, 14.031f }.weighed(11.08543f), Of::CANE },
        { Solid{ Solid::BOX, 7.6f, 0.3125f, 132.757f, 2.08f, 2.08f, 13.243f }.weighed(10.49625f), Of::CANE },
        { Solid{ Solid::BOX, 9.5f, 0.3125f, 133.5f, 2.08f, 2.08f, 12.5f }.weighed(9.94071f), Of::CANE },
        { Solid{ Solid::BOX, 11.4f, 0.3125f, 134.202f, 2.08f, 2.08f, 11.798f }.weighed(9.41582f), Of::CANE },
        { Solid{ Solid::BOX, 13.3f, 0.3125f, 134.864f, 2.08f, 2.08f, 11.136f }.weighed(8.92084f), Of::CANE },
        { Solid{ Solid::BOX, 0.f, -0.1625f, 146.3f, 28.5f, 2.7f, 2.6f }.weighed(50.35916f), Of::NICKEL_SILVER },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 0.f, -0.7375f, 0.f, 16.60218f, 1.45f }.weighed(1377.07403f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.f, -0.7375f, 0.f, 1.f, 134.76f }.weighed(627.42104f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, -0.7375f, 134.76f, 15.675f, 2.6f, 2.f }.weighed(62.43666f), Of::RUBBER },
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
        { { Solid::BOX, 5.52f, -4.5f, 6.9f, 18.8f, 3.2f, 2.2f }, Of::BRASS },
        { { Solid::BOX, 5.52f, -10.8f, 6.9f, 18.8f, 3.2f, 2.2f }, Of::BRASS },
        { { Solid::BOX, 5.52f, -17.1f, 6.9f, 18.8f, 3.2f, 2.2f }, Of::BRASS },
        { { Solid::BOX, 5.52f, 23.4f, 6.9f, 18.8f, 3.2f, 2.2f }, Of::BRASS },
        { { Solid::BOX, 5.52f, 4.5f, 6.9f, 18.8f, 3.2f, 2.2f }, Of::BRASS },
        { { Solid::BOX, 5.52f, 10.8f, 6.9f, 18.8f, 3.2f, 2.2f }, Of::BRASS },
        { { Solid::BOX, 5.52f, 17.1f, 6.9f, 18.8f, 3.2f, 2.2f }, Of::BRASS },
        { { Solid::BOX, -47.2f, -6.5f, 16.f, 17.67f, 17.67f, 173.f }, Of::MAPLE },
        { { Solid::BOX, 7.5f, 0.f, 15.4f, 92.4f, 56.2f, 121.488f }, Of::SPRUCE },
        { { Solid::BOX, 10.852f, 0.f, 2.5f, 96.704f, 56.2f, 134.1f }, Of::MAPLE },
        { { Solid::BOX, 2.95f, -6.5f, 138.4f, 113.3f, 13.f, 43.3f }, Of::MAPLE },
        { { Solid::BOX, 2.5f, -1.8f, 75.12957f, 100.f, 2.6f, 67.58277f }, Of::BRASS },
        { { Solid::BOX, -32.77565f, -5.64784f, 19.48f, 7.7287f, 13.10432f, 155.84326f }, Of::BRASS },
        { { Solid::BOX, -25.13739f, -5.6383f, 29.66435f, 7.7287f, 13.12341f, 138.29539f }, Of::BRASS },
        { { Solid::BOX, -17.49913f, -5.62875f, 39.8487f, 7.7287f, 13.1425f, 122.33137f }, Of::BRASS },
        { { Solid::BOX, -9.86087f, -5.64459f, 50.03304f, 7.7287f, 13.11082f, 108.85619f }, Of::BRASS },
        { { Solid::BOX, -2.22261f, -5.63905f, 60.21739f, 7.7287f, 13.12191f, 99.11859f }, Of::BRASS },
        { { Solid::BOX, 5.41565f, -5.6335f, 70.40174f, 7.7287f, 13.133f, 91.41201f }, Of::BRASS },
        { { Solid::BOX, 13.05391f, -5.62795f, 80.58609f, 7.7287f, 13.14409f, 83.67123f }, Of::BRASS },
        { { Solid::BOX, 20.69217f, -5.62241f, 90.77043f, 7.7287f, 13.15518f, 74.51779f }, Of::BRASS },
        { { Solid::BOX, 28.33043f, -5.61775f, 100.95478f, 7.7287f, 13.1645f, 64.24166f }, Of::BRASS },
        { { Solid::BOX, 35.9687f, -5.61539f, 111.13913f, 7.7287f, 13.16923f, 52.01003f }, Of::BRASS },
        { { Solid::BOX, 43.60696f, -5.61302f, 121.32348f, 7.7287f, 13.17395f, 37.09861f }, Of::BRASS },
        { { Solid::BOX, 50.29043f, -5.61125f, 131.50783f, 5.81913f, 13.1775f, 20.12008f }, Of::BRASS },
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
        { Solid{ Solid::BOX, -10.25f, -0.7775f, 144.92f, 11.4f, 2.16f, 2.16f }.weighed(35.67027f), Of::GRENADILLA },
        { Solid{ Solid::BOX, -15.7f, -0.7775f, 144.81332f, 0.5f, 2.37336f, 2.37336f }.weighed(23.60233f), Of::SILVER },
        { Solid{ Solid::BOX, -10.05f, 0.2275f, 145.25f, 0.8f, 0.075f, 1.5f }.weighed(0.80369f), Of::SILVER },
        { Solid{ Solid::BOX, 3.f, 0.4812f, 144.f, 13.5f, 2.04437f, 2.9f }.weighed(37.3287f), Of::SILVER },
        { Solid{ Solid::BOX, 12.05f, 0.38803f, 145.79124f, 2.8f, 3.15228f, 2.3362f }.weighed(10.27006f), Of::SILVER },
        { Solid{ Solid::BOX, 0.95f, -0.61861f, 143.24829f, 11.4f, 2.52793f, 2.67821f }.weighed(22.86173f), Of::SILVER },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 0.f, -0.7775f, 0.f, 17.39343f, 1.45f }.weighed(1482.53724f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.f, -0.7775f, 0.f, 1.f, 143.13f }.weighed(666.39042f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, -0.7775f, 143.13f, 2.6f, 4.18f, 4.36f }.weighed(96.05581f), Of::RUBBER },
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
        { Solid{ Solid::CYLINDER, 0.f, 3.7f, 0.f, 14.03808f, 1.45f }.weighed(1069.04531f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.f, 3.7f, 0.f, 1.f, 54.96f }.weighed(255.88498f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, 3.7f, 54.96f, 36.f, 24.1f, 2.f }.weighed(1329.1632f), Of::RUBBER },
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
        { Solid{ Solid::BOX, -27.2445f, 5.7f, 80.9355f, 28.f, 6.4f, 5.f, 0.f, -12.f }.weighed(631.68f), Of::MAPLE },
        { Solid{ Solid::BOX, -12.08321f, 9.6f, 74.39242f, 59.f, 1.4f, 5.2f, 0.f, -12.f }.weighed(358.6492f), Of::ROSEWOOD },
        { Solid{ Solid::BOX, -40.93857f, 10.5f, 86.80286f, 0.5f, 0.7f, 4.8f, 0.f, -12.f }.weighed(3.192f), Of::BONE },
        { Solid{ Solid::BOX, 26.55362f, 10.0148f, 70.24691f, 2.f, 8.5704f, 9.f, 0.f, -12.f }.weighed(108.75837f), Of::MAPLE },
        { Solid{ Solid::BOX, 46.60564f, 6.00906f, 64.8105f, 18.f, 3.28188f, 8.f, 0.f, -12.f }.weighed(529.30092f), Of::EBONY },
        { Solid{ Solid::BOX, 3.36434f, 10.975f, 72.21289f, 89.7f, 6.85f, 1.754f, 0.f, -12.f }.weighed(7.99752f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 3.15202f, 10.975f, 71.518f, 89.7f, 6.85f, 1.1324f, 0.f, -12.f }.weighed(5.55302f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 2.9397f, 10.975f, 70.82313f, 89.7f, 6.85f, 0.5108f, 0.f, -12.f }.weighed(3.55368f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 2.72738f, 10.975f, 69.82424f, 89.7f, 6.85f, 0.5108f, 0.f, -12.f }.weighed(1.99894f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 2.51506f, 10.975f, 68.52135f, 89.7f, 6.85f, 1.1324f, 0.f, -12.f }.weighed(0.88848f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 2.30274f, 10.975f, 67.21846f, 89.7f, 6.85f, 1.754f, 0.f, -12.f }.weighed(0.49985f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -49.25282f, 10.5f, 85.19199f, 17.f, 6.4f, 8.2f, 0.f, -12.f }.weighed(234.52529f), Of::MAPLE },
        { Solid{ Solid::BOX, 16.3786f, 11.89f, 79.85024f, 1.8f, 2.7f, 0.1f, 0.f, -12.f }.weighed(0.67068f), Of::CELLULOID },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 7.8702f, -4.3f, 0.f, 14.8319f, 1.45f }.weighed(1158.89734f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 7.8702f, -4.3f, 0.f, 1.f, 59.25239f }.weighed(275.86967f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 7.8702f, -4.3f, 59.25239f, 2.6f, 22.52f, 4.36f }.weighed(505.566f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 13, 0, nullptr, 0, 0x3ffeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x1c000ull, false },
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
        { Solid{ Solid::CYLINDER, -0.36821f, -0.0116f, 0.f, 15.41381f, 1.45f }.weighed(1227.90292f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, -0.36821f, -0.0116f, 0.f, 1.f, 129.7261f }.weighed(603.98401f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.38753f, -0.0116f, 129.3761f, 3.6569f, 3.6569f, 3.f, 0.f, 32.f }.weighed(21.45846f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 13, 0, nullptr, 0, 0x3ffeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x1c000ull, false },
    };
}
namespace reed_piano {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, -45.2f, -19.6f, 0.f, 4.f, 4.f, 65.7f }, Of::IRON },
        { { Solid::BOX, -45.2f, 19.6f, 0.f, 4.f, 4.f, 65.7f }, Of::IRON },
        { { Solid::BOX, 45.2f, -19.6f, 0.f, 4.f, 4.f, 65.7f }, Of::IRON },
        { { Solid::BOX, 45.2f, 19.6f, 0.f, 4.f, 4.f, 65.7f }, Of::IRON },
        { { Solid::BOX, 0.f, 13.f, 0.f, 8.4f, 23.f, 65.7f }, Of::IRON },
        { { Solid::BOX, -47.4f, 0.05f, 65.85f, 6.8f, 47.1f, 11.5f }, Of::BIRCH_PLY },
        { { Solid::BOX, 47.4f, 0.05f, 65.85f, 6.8f, 47.1f, 11.5f }, Of::BIRCH_PLY },
        { { Solid::BOX, 0.f, -0.125f, 65.9f, 101.6f, 46.9f, 14.f }, Of::BIRCH_PLY },
        { { Solid::BOX, 0.f, -9.275f, 66.9f, 92.f, 24.85f, 7.8f }, Of::ALUMINIUM },
        { { Solid::BOX, 0.f, -5.4f, 74.7f, 101.6f, 25.f, 6.5f }, Of::BLACK_LACQUER },
        { { Solid::BOX, 0.f, -9.4f, 80.8f, 101.6f, 28.4f, 3.f }, Of::BLACK_LACQUER },
        { { Solid::BOX, -26.25f, -9.4f, 83.02872f, 25.1f, 14.8f, 1.12128f }, Of::EBONY },
        { { Solid::BOX, 26.25f, -9.4f, 83.02872f, 25.1f, 14.8f, 1.12128f }, Of::EBONY },
        { { Solid::BOX, 0.f, -10.125f, 66.9f, 92.f, 14.35f, 12.65f }, Of::ALUMINIUM },
        { { Solid::BOX, -39.44792f, 2.35494f, 69.9f, 10.35416f, 37.10989f, 9.3f }, Of::MAPLE },
        { { Solid::BOX, -29.95f, 2.75494f, 69.9f, 10.55f, 36.30989f, 9.3f }, Of::MAPLE },
        { { Solid::BOX, -19.975f, 3.15494f, 69.9f, 11.7f, 35.50989f, 9.3f }, Of::MAPLE },
        { { Solid::BOX, -9.90208f, 3.55494f, 69.9f, 10.35417f, 34.70989f, 9.3f }, Of::MAPLE },
        { { Solid::BOX, -0.40417f, 3.95494f, 69.9f, 10.15833f, 33.90989f, 9.3f }, Of::MAPLE },
        { { Solid::BOX, 9.0885f, 4.35494f, 69.9f, 9.973f, 33.10989f, 9.3f }, Of::MAPLE },
        { { Solid::BOX, 18.4885f, 4.75494f, 69.9f, 9.973f, 32.30989f, 9.3f }, Of::MAPLE },
        { { Solid::BOX, 27.901f, 5.15494f, 69.9f, 9.998f, 31.50989f, 9.3f }, Of::MAPLE },
        { { Solid::BOX, 37.69792f, 5.55494f, 69.9f, 9.59583f, 30.70989f, 9.3f }, Of::MAPLE },
        { { Solid::BOX, 43.475f, 5.95494f, 69.9f, 2.3f, 29.90989f, 9.3f }, Of::MAPLE },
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
        { { Solid::BOX, 0.f, 0.f, 48.f, 23.f, 30.f, 58.f }, Of::BEECH },
        { { Solid::BOX, 3.f, 0.f, 100.f, 14.f, 104.f, 10.f }, Of::BEECH },
        { { Solid::BOX, 6.f, 0.f, 110.f, 22.f, 19.f, 28.f }, Of::BEECH },
    };
    inline const Form LIST[] = {
        { "wreck0", wreck0, 5, 0, nullptr, 0, 0x3eull, false },
    };
}
namespace room_kick {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, 0.f, 0.f, 2.f, 57.52f, 57.52f, 40.6f }, Of::MAPLE_PLY },
        { { Solid::BOX, 0.f, 0.f, 42.6f, 55.8f, 55.8f, 0.05f }, Of::CALFSKIN },
        { { Solid::BOX, 0.f, 16.f, 47.65f, 1.4f, 33.4f, 1.4f }, Of::MAPLE },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 3, 0, nullptr, 0, 0xeull, false },
    };
}
namespace room_snare {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 0.f, -7.02f, 70.f, 35.6f, 35.6f, 0.05f }.weighed(59.72293f), Of::CALFSKIN },
        { Solid{ Solid::BOX, 0.f, 8.98f, 75.05f, 1.4f, 33.4f, 1.4f }.weighed(29.86644f), Of::MAPLE },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 0.f, 10.33f, 0.f, 0.86f, 53.5f }.weighed(212.37983f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, -15.02554f, -15.695f, 0.f, 0.86f, 53.5f }.weighed(212.37983f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 15.02554f, -15.695f, 0.f, 0.86f, 53.5f }.weighed(212.37983f), Of::SPRING_STEEL },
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
        { Solid{ Solid::BOX, 0.f, 7.9105f, 71.33f, 65.4f, 5.8f, 1.6f }.weighed(83.38027f), Of::ROSEWOOD },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 0.f, -4.4605f, 0.f, 14.f, 1.45f }.weighed(1064.8587f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.f, -4.4605f, 0.f, 1.f, 52.06f }.weighed(242.38305f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, -4.4605f, 52.06f, 14.f, 13.1f, 2.f }.weighed(280.9688f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 17, 0, nullptr, 0, 0x3fffeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x1c0000ull, false },
    };
}
namespace saron {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, -31.f, 0.f, 0.9f, 7.f, 20.f, 24.9f }, Of::WALNUT },
        { { Solid::BOX, 31.f, 0.f, 0.9f, 7.f, 20.f, 24.9f }, Of::WALNUT },
        { { Solid::BOX, 0.f, 0.f, 1.7f, 54.f, 20.f, 18.8f }, Of::WALNUT },
        { { Solid::BOX, -23.f, 0.f, 20.3f, 5.8f, 26.4f, 3.f }, Of::BRONZE },
        { { Solid::BOX, -15.33333f, 0.f, 20.3f, 5.66667f, 25.23333f, 3.f }, Of::BRONZE },
        { { Solid::BOX, -7.66667f, 0.f, 20.3f, 5.53333f, 24.06667f, 3.f }, Of::BRONZE },
        { { Solid::BOX, 0.f, 0.f, 20.3f, 5.4f, 22.9f, 3.f }, Of::BRONZE },
        { { Solid::BOX, 7.66667f, 0.f, 20.3f, 5.26667f, 21.73333f, 3.f }, Of::BRONZE },
        { { Solid::BOX, 15.33333f, 0.f, 20.3f, 5.13333f, 20.56667f, 3.f }, Of::BRONZE },
        { { Solid::BOX, 23.f, 0.f, 20.3f, 5.f, 19.4f, 3.f }, Of::BRONZE },
        { { Solid::BOX, 0.f, 25.f, 29.3f, 9.6f, 26.f, 4.f }, Of::BEECH },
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
        { Solid{ Solid::BOX, -7.57247f, -0.06967f, 121.20216f, 3.48575f, 3.48575f, 28.152f, 0.f, 32.f }.weighed(97.37873f), Of::CANE },
        { Solid{ Solid::BOX, -14.81965f, 1.48063f, 144.75664f, 1.62f, 0.42f, 1.12f, 0.f, 32.f }.weighed(0.14507f), Of::EBONY },
        { Solid{ Solid::BOX, -1.96381f, 2.02439f, 123.82996f, 1.16f, 2.26f, 2.24f, 0.f, 32.f }.weighed(1.33195f), Of::RUBBER },
        { Solid{ Solid::BOX, 1.00374f, 2.02528f, 119.08089f, 1.16f, 2.26f, 2.24f, 0.f, 32.f }.weighed(1.33195f), Of::RUBBER },
        { Solid{ Solid::BOX, 4.22962f, 2.05058f, 113.87335f, 1.21f, 2.31f, 2.315f, 0.f, 32.f }.weighed(1.38368f), Of::RUBBER },
        { Solid{ Solid::BOX, 7.08456f, 2.12188f, 109.25944f, 1.26f, 2.36f, 2.39f, 0.f, 32.f }.weighed(1.4374f), Of::RUBBER },
        { Solid{ Solid::BOX, -4.93135f, -2.17189f, 128.57903f, 1.16f, 2.26f, 2.24f, 0.f, 32.f }.weighed(1.33195f), Of::RUBBER },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, -1.22051f, -0.06967f, 0.f, 14.64683f, 1.45f }.weighed(1137.50745f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, -1.22051f, -0.06967f, 0.f, 1.f, 120.01514f }.weighed(558.77133f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -0.11333f, -0.06967f, 119.66514f, 4.48574f, 4.48574f, 3.f, 0.f, 32.f }.weighed(27.47341f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 7, 0, nullptr, 0, 0xfeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x700ull, false },
    };
}
namespace singer {
    enum { WRECK0 };
    inline const Part wreck0[] = {
        { { Solid::CYLINDER, 0.f, 0.f, 6.f, 7.f, 36.f }, Of::BEECH },
        { { Solid::BOX, -5.f, 0.f, 42.f, 16.f, 5.f, 31.f }, Of::BEECH },
        { { Solid::BOX, 1.f, 0.f, 53.f, 24.f, 32.f, 31.f }, Of::BEECH },
    };
    inline const Form LIST[] = {
        { "wreck0", wreck0, 3, 0, nullptr, 0, 0xeull, false },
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
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, -29.5f, 0.f, 0.2f, 18.4f, 18.4f, 18.4f }, Of::CEDAR },
        { { Solid::BOX, -16.75f, 0.f, 13.7f, 86.7f, 9.1f, 4.6f }, Of::CEDAR },
        { { Solid::BOX, -6.3896f, 0.f, 18.1f, 55.94268f, 8.71617f, 2.f }, Of::BRASS },
        { { Solid::BOX, -22.75f, 0.f, 14.7f, 70.7f, 29.f, 6.8f }, Of::ROSEWOOD },
        { { Solid::BOX, 47.5f, 0.f, 17.5f, 5.8f, 7.6f, 5.f }, Of::BONE },
        { { Solid::BOX, 60.3f, 0.f, 18.2f, 1.4f, 6.f, 1.2f }, Of::BONE },
        { { Solid::BOX, 10.65f, -2.448f, 19.264f, 99.5f, 0.848f, 3.172f }, Of::BRONZE },
        { { Solid::BOX, 10.65f, -1.224f, 19.271f, 99.5f, 0.546f, 3.158f }, Of::BRONZE },
        { { Solid::BOX, 10.65f, 0.f, 19.277f, 99.5f, 0.246f, 3.146f }, Of::BRONZE },
        { { Solid::BOX, 10.65f, 1.224f, 19.2835f, 99.5f, 0.521f, 3.133f }, Of::SPRING_STEEL },
        { { Solid::BOX, 10.65f, 2.448f, 19.286f, 99.5f, 0.804f, 3.128f }, Of::SPRING_STEEL },
        { { Solid::BOX, 15.15f, 1.f, 18.2f, 90.7f, 6.f, 1.3f }, Of::SPRING_STEEL },
        { { Solid::BOX, 36.68f, -2.4f, 21.1f, 2.8f, 9.48f, 5.6f }, Of::SPRING_STEEL },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 13, 0, nullptr, 0, 0x3ffeull, false },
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
        { Solid{ Solid::BOX, 0.f, 0.f, 74.9f, 9.2f, 9.2f, 10.f }.weighed(91.00876f), Of::BRASS },
        { Solid{ Solid::BOX, 0.f, 0.f, 132.95686f, 2.08627f, 2.08627f, 7.98627f }.weighed(16.80647f), Of::BRASS },
        { Solid{ Solid::BOX, 0.f, 0.f, 139.9f, 2.08f, 2.78f, 6.1f }.weighed(21.9329f), Of::RUBBER },
        { Solid{ Solid::BOX, 0.f, -1.425f, 86.9f, 3.3f, 4.85f, 25.952f }.weighed(217.36392f), Of::BRASS },
        { Solid{ Solid::BOX, -0.85f, 1.70953f, 116.1f, 4.1f, 2.32085f, 8.6f }.weighed(68.33951f), Of::BRASS },
        { Solid{ Solid::BOX, -1.34839f, 2.0045f, 104.2f, 4.4475f, 2.78799f, 8.4f }.weighed(73.39294f), Of::BRASS },
        { Solid{ Solid::BOX, 1.939f, 1.93495f, 93.6f, 3.32185f, 4.39704f, 10.f }.weighed(85.66158f), Of::BRASS },
        { Solid{ Solid::BOX, -0.8f, 2.61275f, 85.6f, 5.4f, 2.3201f, 7.8f }.weighed(77.03295f), Of::BRASS },
        { Solid{ Solid::BOX, 1.39757f, 1.17433f, 121.6f, 2.39446f, 3.63073f, 10.8f }.weighed(73.42627f), Of::BRASS },
        { Solid{ Solid::BOX, -1.87383f, -0.65086f, 107.1f, 2.59648f, 4.04907f, 15.f }.weighed(93.83175f), Of::BRASS },
        { Solid{ Solid::BOX, 0.7875f, -1.42614f, 123.7f, 3.025f, 2.14297f, 7.8f }.weighed(47.3767f), Of::BRASS },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 0.f, -6.1f, 0.f, 15.35801f, 1.45f }.weighed(1221.17072f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.f, -6.1f, 0.f, 1.f, 112.844f }.weighed(525.38364f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, -4.02404f, 112.094f, 1.5f, 4.15191f, 1.5f }.weighed(57.22884f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, 0.f, 111.344f, 4.29618f, 4.29618f, 3.f }.weighed(26.09776f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 11, 0, nullptr, 0, 0xffeull, false },
        { "holder", holder, 4, 0, nullptr, 0, 0xf000ull, false },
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
        { Solid{ Solid::BOX, -12.35692f, 1.53f, 78.60689f, 30.9f, 3.6f, 5.f, 0.f, -12.f }.weighed(392.121f), Of::MAPLE },
        { Solid{ Solid::BOX, -5.26535f, 3.53f, 75.53593f, 45.f, 0.6f, 5.2f, 0.f, -12.f }.weighed(117.234f), Of::ROSEWOOD },
        { Solid{ Solid::BOX, -27.27367f, 4.03f, 85.03561f, 0.5f, 0.7f, 4.8f, 0.f, -12.f }.weighed(3.192f), Of::BONE },
        { Solid{ Solid::BOX, 36.30592f, 3.78965f, 69.80038f, 2.f, 1.8807f, 8.f, 0.f, -12.f }.weighed(33.70217f), Of::EBONY },
        { Solid{ Solid::BOX, 38.26222f, 3.57279f, 69.38456f, 2.f, 1.51443f, 8.f, 0.f, -12.f }.weighed(27.13855f), Of::EBONY },
        { Solid{ Solid::BOX, 5.98661f, 4.53f, 75.12364f, 67.2f, 0.6f, 1.384f, 0.f, -12.f }.weighed(5.915f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 5.78967f, 4.53f, 74.42876f, 67.2f, 0.6f, 0.9104f, 0.f, -12.f }.weighed(4.10721f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 5.59274f, 4.53f, 73.73389f, 67.2f, 0.6f, 0.4368f, 0.f, -12.f }.weighed(2.62848f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 5.3958f, 4.53f, 72.80739f, 67.2f, 0.6f, 0.4368f, 0.f, -12.f }.weighed(1.47852f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 5.19887f, 4.53f, 71.64926f, 67.2f, 0.6f, 0.9104f, 0.f, -12.f }.weighed(0.65715f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 5.00194f, 4.53f, 70.49114f, 67.2f, 0.6f, 1.384f, 0.f, -12.f }.weighed(0.36969f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 22.22059f, 2.93f, 69.97636f, 11.7f, 0.4f, 11.7f, 0.f, -12.f }.weighed(0.001f), Of::SPRUCE },
        { Solid{ Solid::BOX, -38.37565f, 3.83f, 82.15315f, 22.7f, 3.2f, 10.8f, 0.f, -12.f }.weighed(389.23369f), Of::MAPLE },
        { Solid{ Solid::BOX, -5.02082f, 3.93f, 75.52979f, 45.5f, 0.2f, 5.f, 0.f, -12.f }.weighed(26.1f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 26.75692f, 5.92f, 78.78158f, 1.8f, 2.7f, 0.1f, 0.f, -12.f }.weighed(0.67068f), Of::CELLULOID },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 7.23051f, -2.17f, 0.f, 16.70775f, 1.45f }.weighed(1390.86135f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 7.23051f, -2.17f, 0.f, 1.f, 63.25737f }.weighed(294.51621f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 7.23051f, -2.17f, 63.25737f, 2.6f, 12.52f, 4.36f }.weighed(282.278f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 15, 0, nullptr, 0, 0xfffeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x70000ull, false },
    };
}
namespace steel_marimba {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, 65.6f, 0.f, 0.f, 2.8f, 77.f, 80.f }, Of::BEECH },
        { { Solid::BOX, 0.f, -5.6f, 76.8f, 134.f, 2.8f, 9.8f }, Of::BEECH },
        { { Solid::BOX, 0.f, -16.f, 77.2f, 134.f, 15.f, 2.8f }, Of::BEECH },
        { { Solid::BOX, 0.f, 5.6f, 76.8f, 134.f, 2.8f, 6.4f }, Of::BEECH },
        { { Solid::BOX, 0.f, 16.f, 77.2f, 134.f, 15.f, 2.8f }, Of::BEECH },
        { { Solid::BOX, -55.22381f, 0.20833f, 5.3f, 16.75238f, 71.58333f, 83.1f }, Of::SPRING_STEEL },
        { { Solid::BOX, -37.79524f, 0.20833f, 21.10275f, 16.58571f, 67.41667f, 67.29725f }, Of::SPRING_STEEL },
        { { Solid::BOX, -21.81905f, -0.20833f, 38.73411f, 19.32381f, 63.25f, 49.66589f }, Of::SPRING_STEEL },
        { { Solid::BOX, -4.39048f, -0.20833f, 49.41162f, 19.15714f, 59.08333f, 38.98838f }, Of::SPRING_STEEL },
        { { Solid::BOX, 13.0381f, -0.20833f, 57.4107f, 18.99048f, 54.91667f, 30.9893f }, Of::SPRING_STEEL },
        { { Solid::BOX, 30.46667f, -0.20833f, 63.40325f, 18.82381f, 50.75f, 24.99675f }, Of::SPRING_STEEL },
        { { Solid::BOX, 46.47619f, -0.20833f, 67.89259f, 15.81905f, 46.58333f, 20.50741f }, Of::SPRING_STEEL },
        { { Solid::BOX, 58.09524f, 10.70833f, 70.65853f, 10.00952f, 21.41667f, 14.34147f }, Of::SPRING_STEEL },
        { { Solid::BOX, -42.f, 30.05f, 90.3f, 3.8f, 33.9f, 3.8f }, Of::MAPLE },
        { { Solid::BOX, -14.f, 30.05f, 90.3f, 3.8f, 33.9f, 3.8f }, Of::MAPLE },
        { { Solid::BOX, 14.f, 30.05f, 90.3f, 3.8f, 33.9f, 3.8f }, Of::MAPLE },
        { { Solid::BOX, 42.f, 30.05f, 90.3f, 3.8f, 33.9f, 3.8f }, Of::MAPLE },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 17, 0, nullptr, 0, 0x3fffeull, false },
    };
}
namespace steel_pan {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, 0.f, 0.f, 24.f, 65.4f, 6.f, 67.5f }, Of::CHROME },
        { { Solid::BOX, 0.f, -2.26467f, 62.95229f, 59.2f, 61.97096f, 33.19172f }, Of::SPRING_STEEL },
        { { Solid::BOX, -16.f, 28.31278f, 85.98888f, 1.8f, 21.90943f, 7.48445f }, Of::ALUMINIUM },
        { { Solid::BOX, 16.f, 28.31278f, 85.98888f, 1.8f, 21.90943f, 7.48445f }, Of::ALUMINIUM },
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
        { { Solid::BOX, 0.f, 0.f, 24.f, 51.6f, 51.6f, 55.f }, Of::ALUMINIUM },
        { { Solid::BOX, 0.f, 0.f, 23.38f, 51.92f, 51.92f, 3.f }, Of::CHROME },
        { { Solid::BOX, 0.f, 0.f, 23.2f, 54.32f, 54.32f, 56.6f }, Of::CHROME },
        { { Solid::BOX, 0.f, 0.f, 78.9f, 50.8f, 50.8f, 1.f }, Of::CALFSKIN },
        { { Solid::BOX, 3.5f, 19.f, 86.57f, 6.4f, 42.4f, 6.4f }, Of::MAPLE },
        { { Solid::BOX, -8.5f, 15.f, 82.47f, 7.6f, 31.6f, 7.6f }, Of::RUBBER },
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
        { { Solid::BOX, -15.5f, 0.f, 2.4f, 28.4f, 28.4f, 27.5f }, Of::COPPER },
        { { Solid::BOX, -15.5f, 0.f, 3.5f, 30.f, 30.f, 25.3f }, Of::LEATHER },
        { { Solid::BOX, -15.5f, 0.f, 29.f, 26.4f, 26.4f, 2.2f }, Of::CALFSKIN },
        { { Solid::BOX, 14.5f, 0.f, 2.2f, 19.6f, 19.6f, 26.5f }, Of::ROSEWOOD },
        { { Solid::BOX, 14.5f, 0.f, 2.995f, 24.f, 24.f, 24.91f }, Of::LEATHER },
        { { Solid::BOX, 14.5f, 0.f, 27.9f, 16.6f, 16.6f, 2.f }, Of::CALFSKIN },
        { { Solid::BOX, -15.5f, 9.f, 33.67f, 6.4f, 26.4f, 6.4f }, Of::RUBBER },
        { { Solid::BOX, 14.5f, 10.f, 32.68f, 5.f, 25.f, 5.f }, Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 8, 0, nullptr, 0, 0x1feull, false },
    };
}
namespace taiko {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, 0.f, 0.f, 22.f, 56.f, 56.f, 60.f }, Of::WALNUT },
        { { Solid::BOX, -29.4f, 0.f, 46.24f, 3.6f, 7.92f, 7.92f }, Of::IRON },
        { { Solid::BOX, 29.4f, 0.f, 46.24f, 3.6f, 7.92f, 7.92f }, Of::IRON },
        { { Solid::BOX, 0.f, 0.f, 21.7f, 50.4f, 50.4f, 4.2f }, Of::CALFSKIN },
        { { Solid::BOX, 0.f, 0.f, 77.9f, 50.4f, 50.4f, 5.2f }, Of::CALFSKIN },
        { { Solid::BOX, -4.5f, 22.f, 89.12f, 3.8f, 43.8f, 3.8f }, Of::MAPLE },
        { { Solid::BOX, 4.5f, 22.f, 89.12f, 3.8f, 43.8f, 3.8f }, Of::MAPLE },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 7, 0, nullptr, 0, 0xfeull, false },
    };
}
namespace tambourine {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, 0.f, 0.f, 16.f, 26.2f, 26.2f, 5.6f }, Of::MAPLE },
        { { Solid::BOX, 0.f, 0.f, 20.9f, 26.f, 26.f, 1.4f }, Of::CALFSKIN },
        { { Solid::BOX, -6.0933f, -1.66843f, 15.368f, 16.5866f, 26.06315f, 6.752f }, Of::BRASS },
        { { Solid::BOX, 9.61405f, -0.58242f, 15.368f, 9.5451f, 23.89113f, 6.752f }, Of::BRASS },
        { { Solid::BOX, 0.f, 9.f, 25.55f, 5.6f, 25.6f, 5.6f }, Of::RUBBER },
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
        { { Solid::BOX, 0.f, 0.f, 2.f, 1.6f, 1.6f, 76.7f }, Of::IRON },
        { { Solid::BOX, 16.f, 0.f, 78.f, 33.4f, 1.4f, 1.4f }, Of::MAPLE },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 2, 0, nullptr, 0, 0x6ull, false },
    };
}
namespace tenor_sax {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 7.71067f, 0.f, 83.25619f, 13.8f, 1.f, 1.f }.weighed(54.68884f), Of::BRASS },
        { Solid{ Solid::BOX, 1.31067f, 0.f, 75.20619f, 6.95892f, 6.95892f, 64.69381f }.weighed(491.35046f), Of::BRASS },
        { Solid{ Solid::BOX, 14.11067f, 0.f, 73.87098f, 8.924f, 8.924f, 16.65442f }.weighed(291.82819f), Of::BRASS },
        { Solid{ Solid::BOX, 16.3f, 0.f, 87.03636f, 19.77866f, 15.4f, 20.12893f }.weighed(271.70991f), Of::BRASS },
        { Solid{ Solid::BOX, -8.38933f, 0.f, 137.96152f, 23.27695f, 3.87695f, 13.65837f }.weighed(108.40223f), Of::BRASS },
        { Solid{ Solid::BOX, -22.13933f, 0.f, 144.64f, 8.1f, 3.42f, 2.72f }.weighed(42.4228f), Of::RUBBER },
        { Solid{ Solid::BOX, 14.11067f, 3.228f, 74.90619f, 8.512f, 7.056f, 14.584f }.weighed(123.93746f), Of::BRASS },
        { Solid{ Solid::BOX, 1.31067f, -1.96473f, 77.3062f, 3.3f, 5.92946f, 34.62853f }.weighed(285.20257f), Of::BRASS },
        { Solid{ Solid::BOX, 13.71067f, 4.57448f, 75.80619f, 6.2f, 2.4413f, 12.5f }.weighed(137.06586f), Of::BRASS },
        { Solid{ Solid::BOX, 0.66067f, 2.66908f, 113.5f, 4.5f, 2.43524f, 12.f }.weighed(110.22192f), Of::BRASS },
        { Solid{ Solid::BOX, -0.14775f, 3.04718f, 94.3f, 4.92303f, 3.15246f, 13.1f }.weighed(127.58374f), Of::BRASS },
        { Solid{ Solid::BOX, 4.21309f, 2.43755f, 78.5f, 4.08701f, 4.87622f, 16.7f }.weighed(156.69744f), Of::BRASS },
        { Solid{ Solid::BOX, 3.60842f, 1.29621f, 123.3f, 2.73248f, 3.87104f, 14.4f }.weighed(113.11743f), Of::BRASS },
        { Solid{ Solid::BOX, -1.63646f, -0.4007f, 98.25f, 2.82096f, 4.35468f, 21.35f }.weighed(152.61226f), Of::BRASS },
        { Solid{ Solid::BOX, 2.06067f, -2.23974f, 127.3f, 3.1f, 2.18297f, 9.8f }.weighed(69.66854f), Of::BRASS },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 1.31067f, -9.2f, 0.f, 19.50148f, 1.45f }.weighed(1787.4757f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 1.31067f, -9.2f, 0.f, 1.f, 112.08166f }.weighed(521.83431f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 1.31067f, -6.0328f, 111.33166f, 1.5f, 6.3344f, 1.5f }.weighed(87.31171f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 1.31067f, 0.f, 110.58166f, 6.1312f, 6.1312f, 3.f }.weighed(39.41465f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 15, 0, nullptr, 0, 0xfffeull, false },
        { "holder", holder, 4, 0, nullptr, 0, 0xf0000ull, false },
    };
}
namespace tenor_trombone {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 15.65f, 0.f, 145.f, 71.f, 2.f, 11.2f }.weighed(225.4074f), Of::BRASS },
        { Solid{ Solid::BOX, 21.1f, 0.f, 144.6f, 70.1f, 2.8f, 12.f }.weighed(236.12837f), Of::BRASS },
        { Solid{ Solid::BOX, -36.7f, 0.f, 153.6f, 38.9f, 3.2f, 20.6f }.weighed(389.06905f), Of::BRASS },
        { Solid{ Solid::BOX, -15.2325f, 0.f, 161.8f, 61.435f, 21.6f, 21.6f }.weighed(296.89985f), Of::BRASS },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, -15.55f, 0.f, 0.f, 18.67802f, 1.45f }.weighed(1664.21135f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, -15.55f, 0.f, 0.f, 1.f, 143.338f }.weighed(667.35884f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -15.55f, 0.f, 143.338f, 2.6f, 4.32f, 4.36f }.weighed(99.18184f), Of::RUBBER },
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
        { { Solid::BOX, -20.6f, 0.f, 76.f, 36.4f, 36.4f, 16.5f }, Of::BRASS },
        { { Solid::BOX, -20.6f, 0.f, 79.465f, 38.4f, 38.4f, 13.53f }, Of::CHROME },
        { { Solid::BOX, -20.6f, 0.f, 92.4f, 35.6f, 35.6f, 1.f }, Of::POLYESTER },
        { { Solid::BOX, 19.3f, 0.f, 76.f, 33.8f, 33.8f, 16.5f }, Of::BRASS },
        { { Solid::BOX, 19.3f, 0.f, 79.465f, 35.8f, 35.8f, 13.53f }, Of::CHROME },
        { { Solid::BOX, 19.3f, 0.f, 92.4f, 33.f, 33.f, 1.f }, Of::POLYESTER },
        { { Solid::BOX, 0.f, -3.25f, 94.f, 11.f, 19.5f, 11.f }, Of::IRON },
        { { Solid::BOX, -20.6f, 21.5f, 97.925f, 2.4f, 41.4f, 2.4f }, Of::MAPLE },
        { { Solid::BOX, 19.3f, 21.5f, 97.925f, 2.4f, 41.4f, 2.4f }, Of::MAPLE },
        { { Solid::BOX, 0.f, 11.5f, 107.8f, 2.4f, 28.4f, 2.4f }, Of::MAPLE },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 10, 0, nullptr, 0, 0x7feull, false },
    };
}
namespace tine_piano {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, -51.2f, -23.4f, 0.f, 4.f, 4.f, 64.9f }, Of::IRON },
        { { Solid::BOX, -51.2f, 23.4f, 0.f, 4.f, 4.f, 64.9f }, Of::IRON },
        { { Solid::BOX, 51.2f, -23.4f, 0.f, 4.f, 4.f, 64.9f }, Of::IRON },
        { { Solid::BOX, 51.2f, 23.4f, 0.f, 4.f, 4.f, 64.9f }, Of::IRON },
        { { Solid::BOX, 0.f, 13.f, 0.f, 8.4f, 23.f, 64.9f }, Of::IRON },
        { { Solid::BOX, -29.575f, 0.f, 20.6f, 55.95f, 59.f, 61.1f }, Of::BIRCH_PLY },
        { { Solid::BOX, 29.575f, 0.f, 20.6f, 55.95f, 59.f, 61.1f }, Of::BIRCH_PLY },
        { { Solid::BOX, 0.f, -7.85f, 65.2f, 115.f, 43.3f, 16.4f }, Of::BIRCH_PLY },
        { { Solid::BOX, 0.f, 19.8f, 66.3f, 115.f, 20.f, 5.2f }, Of::BIRCH_PLY },
        { { Solid::BOX, 0.f, -9.f, 81.6f, 115.f, 41.f, 7.3f }, Of::BLACK_LACQUER },
        { { Solid::BOX, 0.f, -11.f, 66.8f, 105.5f, 32.4f, 13.85f }, Of::ALUMINIUM },
        { { Solid::BOX, 0.f, 2.6f, 76.05f, 104.f, 2.3f, 3.9f }, Of::MAPLE },
        { { Solid::BOX, -45.46979f, 2.70449f, 70.9f, 10.06042f, 48.40899f, 9.4f }, Of::MAPLE },
        { { Solid::BOX, -35.25f, 3.36074f, 70.9f, 11.7f, 47.09649f, 9.4f }, Of::MAPLE },
        { { Solid::BOX, -25.42187f, 4.01699f, 70.9f, 10.84374f, 45.78399f, 9.4f }, Of::MAPLE },
        { { Solid::BOX, -15.92396f, 4.67324f, 70.9f, 10.64791f, 44.47149f, 9.4f }, Of::MAPLE },
        { { Solid::BOX, -6.42604f, 5.32949f, 70.9f, 10.45209f, 43.15899f, 9.4f }, Of::MAPLE },
        { { Solid::BOX, 3.07188f, 5.98574f, 70.9f, 10.25624f, 41.84649f, 9.4f }, Of::MAPLE },
        { { Solid::BOX, 12.56979f, 6.64199f, 70.9f, 10.06041f, 40.53399f, 9.4f }, Of::MAPLE },
        { { Solid::BOX, 22.06771f, 7.29824f, 70.9f, 9.86458f, 39.22149f, 9.4f }, Of::MAPLE },
        { { Solid::BOX, 31.87713f, 7.95449f, 70.9f, 10.29174f, 37.90899f, 9.4f }, Of::MAPLE },
        { { Solid::BOX, 41.37504f, 8.61074f, 70.9f, 10.09592f, 36.59649f, 9.4f }, Of::MAPLE },
        { { Solid::BOX, 48.175f, 9.26699f, 70.9f, 4.65f, 35.28399f, 9.4f }, Of::MAPLE },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 23, 0, nullptr, 0, 0xfffffeull, false },
    };
}
namespace tonewheel_organ {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, -55.3f, 0.f, 0.f, 8.6f, 69.7f, 65.f }, Of::WALNUT },
        { { Solid::BOX, -55.3f, 0.775f, 68.4f, 9.4f, 72.65f, 27.45f }, Of::WALNUT },
        { { Solid::BOX, 55.3f, 0.f, 0.f, 8.6f, 69.7f, 65.f }, Of::WALNUT },
        { { Solid::BOX, 55.3f, 0.775f, 68.4f, 9.4f, 72.65f, 27.45f }, Of::WALNUT },
        { { Solid::BOX, 0.f, -0.8f, 68.95f, 123.8f, 72.9f, 28.55f }, Of::WALNUT },
        { { Solid::BOX, 0.f, 29.35f, 0.f, 104.f, 70.3f, 20.25f }, Of::MAPLE },
        { { Solid::BOX, 0.f, 16.7f, 70.3f, 108.2f, 34.6f, 23.7f }, Of::WALNUT },
        { { Solid::BOX, 0.f, -20.4f, 69.6f, 108.8f, 28.f, 12.6f }, Of::IRON },
        { { Solid::BOX, -36.3625f, 5.40449f, 72.80162f, 23.275f, 57.20899f, 10.19838f }, Of::MAPLE },
        { { Solid::BOX, -27.78021f, 5.40449f, 72.80162f, 21.23958f, 57.20899f, 10.19838f }, Of::MAPLE },
        { { Solid::BOX, -18.5375f, 5.40449f, 72.80162f, 20.525f, 57.20899f, 10.19838f }, Of::MAPLE },
        { { Solid::BOX, -9.95521f, 5.40449f, 72.80162f, 18.48958f, 57.20899f, 10.19838f }, Of::MAPLE },
        { { Solid::BOX, -0.7125f, 5.40449f, 72.80162f, 17.775f, 57.20899f, 10.19838f }, Of::MAPLE },
        { { Solid::BOX, 7.86979f, 5.40449f, 72.80162f, 15.73958f, 57.20899f, 10.19838f }, Of::MAPLE },
        { { Solid::BOX, 17.1125f, 5.40449f, 72.80162f, 15.025f, 57.20899f, 10.19838f }, Of::MAPLE },
        { { Solid::BOX, 25.69479f, 5.40449f, 72.80162f, 12.98958f, 57.20899f, 10.19838f }, Of::MAPLE },
        { { Solid::BOX, 34.9375f, 5.40449f, 72.80162f, 12.275f, 57.20899f, 10.19838f }, Of::MAPLE },
        { { Solid::BOX, 43.51979f, 5.40449f, 72.80162f, 10.23958f, 57.20899f, 10.19838f }, Of::MAPLE },
        { { Solid::BOX, 49.2375f, 5.40449f, 72.80162f, 2.475f, 57.20899f, 8.59838f }, Of::MAPLE },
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
        { Solid{ Solid::BOX, -2.11283f, -0.35f, 151.93374f, 8.1f, 8.f, 1.4f }.weighed(707.616f), Of::IRON },
        { Solid{ Solid::BOX, -4.51283f, 1.9f, 132.13374f, 2.2f, 2.2f, 20.5f }.weighed(134.90863f), Of::BRASS },
        { Solid{ Solid::BOX, -8.28809f, 2.815f, 135.03374f, 9.05052f, 3.33f, 4.7f }.weighed(29.40148f), Of::BRASS },
        { Solid{ Solid::BOX, -2.11283f, 1.9f, 132.13374f, 2.2f, 2.2f, 20.5f }.weighed(135.23308f), Of::BRASS },
        { Solid{ Solid::BOX, -2.11283f, 3.70069f, 135.23374f, 1.5f, 5.10139f, 4.3f }.weighed(14.27733f), Of::BRASS },
        { Solid{ Solid::BOX, 0.28717f, 1.9f, 132.13374f, 2.2f, 2.2f, 20.5f }.weighed(135.23308f), Of::BRASS },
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
        { Solid{ Solid::CYLINDER, -2.11283f, 1.9f, 0.f, 17.45512f, 1.45f }.weighed(1490.96601f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, -2.11283f, 1.9f, 0.f, 1.f, 130.19374f }.weighed(606.16126f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -2.11283f, 1.9f, 130.19374f, 2.6f, 4.32f, 4.36f }.weighed(99.18184f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckhorn", wreckhorn, 15, 0, nullptr, 0, 0xfffeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x70000ull, false },
    };
}
namespace tuba {
    enum { WRECKHORN, HOLDER };
    inline const Part wreckhorn[] = {
        { Solid{ Solid::BOX, -28.65f, 4.5f, 143.5f, 9.5f, 5.f, 5.f }.weighed(517.70597f), Of::BRASS },
        { Solid{ Solid::BOX, -21.15f, 4.5f, 144.97f, 7.56f, 2.06f, 2.06f }.weighed(14.76038f), Of::BRASS },
        { Solid{ Solid::BOX, -12.7f, 0.25f, 163.05f, 14.7f, 12.f, 1.4f }.weighed(1926.288f), Of::IRON },
        { Solid{ Solid::BOX, -18.4f, 4.5f, 138.25f, 3.3f, 3.3f, 25.5f }.weighed(370.12949f), Of::BRASS },
        { Solid{ Solid::BOX, -19.9288f, 6.34f, 111.34564f, 5.1176f, 5.74f, 34.24197f }.weighed(180.7583f), Of::BRASS },
        { Solid{ Solid::BOX, -14.6f, 4.5f, 138.25f, 3.3f, 3.3f, 25.5f }.weighed(371.47134f), Of::BRASS },
        { Solid{ Solid::BOX, -16.1288f, 7.49f, 130.97013f, 5.1176f, 8.04f, 14.61747f }.weighed(87.77059f), Of::BRASS },
        { Solid{ Solid::BOX, -10.8f, 4.5f, 138.25f, 3.3f, 3.3f, 25.5f }.weighed(371.47134f), Of::BRASS },
        { Solid{ Solid::BOX, -9.2712f, 8.64f, 97.59063f, 5.1176f, 10.34f, 47.99697f }.weighed(279.27713f), Of::BRASS },
        { Solid{ Solid::BOX, -7.f, 4.5f, 138.25f, 3.3f, 3.3f, 25.5f }.weighed(371.47134f), Of::BRASS },
        { Solid{ Solid::BOX, -2.4136f, 9.79f, 101.79286f, 11.2328f, 12.64f, 43.79475f }.weighed(494.23658f), Of::BRASS },
        { Solid{ Solid::BOX, -3.8f, 2.25f, 84.91381f, 48.14f, 7.84f, 65.95619f }.weighed(2202.32886f), Of::BRASS },
        { Solid{ Solid::BOX, 18.6f, 0.f, 108.98381f, 43.f, 43.f, 79.f }.weighed(2001.54054f), Of::BRASS },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, -3.8f, 0.f, 0.f, 14.93496f, 1.45f }.weighed(1170.92617f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, -3.8f, 0.f, 0.f, 1.f, 83.03381f }.weighed(386.59216f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -3.8f, 0.f, 83.03381f, 2.6f, 4.32f, 4.36f }.weighed(99.18184f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckhorn", wreckhorn, 13, 0, nullptr, 0, 0x3ffeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x1c000ull, false },
    };
}
namespace tubular_bells {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, -43.f, 0.f, 8.5f, 8.2f, 6.2f, 172.5f }, Of::IRON },
        { { Solid::BOX, 43.f, 0.f, 8.5f, 8.2f, 6.2f, 172.5f }, Of::IRON },
        { { Solid::BOX, 0.f, -10.f, 81.56f, 85.6f, 2.8f, 3.4f }, Of::IRON },
        { { Solid::BOX, 0.f, -2.2f, 153.6f, 94.f, 20.4f, 27.4f }, Of::IRON },
        { { Solid::BOX, 34.f, 12.f, 8.5f, 16.f, 30.f, 160.5f }, Of::SPRING_STEEL },
        { { Solid::BOX, -38.f, 4.4f, 15.f, 4.2f, 4.2f, 161.2f }, Of::BRASS },
        { { Solid::BOX, -34.2f, -4.4f, 19.f, 4.2f, 4.2f, 157.2f }, Of::BRASS },
        { { Solid::BOX, -30.4f, 4.4f, 23.f, 4.2f, 4.2f, 153.2f }, Of::BRASS },
        { { Solid::BOX, -26.6f, -4.4f, 27.f, 4.2f, 4.2f, 149.2f }, Of::BRASS },
        { { Solid::BOX, -22.8f, 4.4f, 31.f, 4.2f, 4.2f, 145.2f }, Of::BRASS },
        { { Solid::BOX, -15.2f, 4.4f, 35.f, 4.2f, 4.2f, 141.2f }, Of::BRASS },
        { { Solid::BOX, -11.4f, -4.4f, 39.f, 4.2f, 4.2f, 137.2f }, Of::BRASS },
        { { Solid::BOX, -7.6f, 4.4f, 43.f, 4.2f, 4.2f, 133.2f }, Of::BRASS },
        { { Solid::BOX, -3.8f, -4.4f, 47.f, 4.2f, 4.2f, 129.2f }, Of::BRASS },
        { { Solid::BOX, 0.f, 4.4f, 51.f, 4.2f, 4.2f, 125.2f }, Of::BRASS },
        { { Solid::BOX, 3.8f, -4.4f, 55.f, 4.2f, 4.2f, 121.2f }, Of::BRASS },
        { { Solid::BOX, 7.6f, 4.4f, 59.f, 4.2f, 4.2f, 117.2f }, Of::BRASS },
        { { Solid::BOX, 15.2f, 4.4f, 63.f, 4.2f, 4.2f, 113.2f }, Of::BRASS },
        { { Solid::BOX, 19.f, -4.4f, 67.f, 4.2f, 4.2f, 109.2f }, Of::BRASS },
        { { Solid::BOX, 22.8f, 4.4f, 71.f, 4.2f, 4.2f, 105.2f }, Of::BRASS },
        { { Solid::BOX, 26.6f, -4.4f, 75.f, 4.2f, 4.2f, 101.2f }, Of::BRASS },
        { { Solid::BOX, 30.4f, 4.4f, 79.f, 4.2f, 4.2f, 97.2f }, Of::BRASS },
        { { Solid::BOX, 38.f, 4.4f, 83.f, 4.2f, 4.2f, 93.2f }, Of::BRASS },
        { { Solid::BOX, 0.f, 21.49927f, 136.6f, 4.4f, 16.99853f, 33.f }, Of::MAPLE },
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
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, 20.15f, 0.f, 12.8f, 13.4f, 13.4f, 0.4f }, Of::SPRUCE },
        { { Solid::BOX, 27.65f, 8.7f, 12.90801f, 19.2f, 9.2f, 0.5f }, Of::CELLULOID },
        { { Solid::BOX, -12.85f, 0.f, 4.4f, 35.9f, 5.94f, 8.2f }, Of::MAPLE },
        { { Solid::BOX, -8.35f, 0.f, 12.6f, 44.88f, 5.94f, 0.8f }, Of::ROSEWOOD },
        { { Solid::BOX, -30.75f, 0.f, 13.1f, 0.55f, 4.8f, 0.8f }, Of::BONE },
        { { Solid::BOX, -43.5f, 0.f, 11.f, 26.5f, 12.4f, 3.7f }, Of::MAPLE },
        { { Solid::BOX, 33.75f, 0.f, 12.99279f, 3.6f, 16.8f, 1.50721f }, Of::ROSEWOOD },
        { { Solid::BOX, 2.55f, -2.62625f, 13.5405f, 66.8f, 2.0545f, 0.819f }, Of::BRONZE },
        { { Solid::BOX, 2.55f, -1.58105f, 13.5505f, 66.8f, 1.4417f, 0.799f }, Of::BRONZE },
        { { Solid::BOX, 2.55f, -0.5326f, 13.562f, 66.8f, 0.8324f, 0.776f }, Of::BRONZE },
        { { Solid::BOX, 2.55f, 0.51435f, 13.571f, 66.8f, 0.8179f, 0.758f }, Of::BRONZE },
        { { Solid::BOX, 2.55f, 1.5678f, 13.582f, 66.8f, 1.4052f, 0.736f }, Of::SPRING_STEEL },
        { { Solid::BOX, 2.55f, 2.613f, 13.5875f, 66.8f, 1.987f, 0.725f }, Of::SPRING_STEEL },
        { { Solid::BOX, 23.43f, -2.6f, 13.f, 4.4f, 10.12f, 5.6f }, Of::CELLULOID },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 14, 0, nullptr, 0, 0x7ffeull, false },
    };
}
namespace ukulele {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, 12.325f, 0.f, 7.55f, 9.2f, 9.2f, 0.4f }, Of::WALNUT },
        { { Solid::BOX, -9.25f, 0.f, 2.6f, 23.95f, 4.45f, 5.f }, Of::WALNUT },
        { { Solid::BOX, -6.525f, 0.f, 7.6f, 29.38f, 4.45f, 0.65f }, Of::ROSEWOOD },
        { { Solid::BOX, -21.175f, 0.f, 8.f, 0.4f, 3.5f, 0.6f }, Of::BONE },
        { { Solid::BOX, -27.175f, 0.f, 6.2f, 13.f, 9.2f, 3.3f }, Of::WALNUT },
        { { Solid::BOX, 21.825f, 0.f, 7.73806f, 2.2f, 10.5f, 1.41194f }, Of::ROSEWOOD },
        { { Solid::BOX, 0.825f, -0.5915f, 8.3545f, 44.2f, 0.564f, 0.641f }, Of::NYLON },
        { { Solid::BOX, 0.825f, 0.5915f, 8.3595f, 44.2f, 0.554f, 0.631f }, Of::NYLON },
        { { Solid::BOX, 0.825f, -1.7745f, 8.364f, 44.2f, 1.091f, 0.622f }, Of::NYLON },
        { { Solid::BOX, 0.825f, 1.7745f, 8.367f, 44.2f, 1.085f, 0.616f }, Of::NYLON },
        { { Solid::BOX, 12.365f, -2.05f, 7.65f, 2.8f, 8.36f, 5.6f }, Of::LEATHER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 11, 0, nullptr, 0, 0xffeull, false },
    };
}
namespace upright_bass {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, 0.f, 0.f, 14.2f, 67.2f, 20.7f, 111.f }, Of::MAPLE },
        { { Solid::BOX, 0.f, -11.65f, 14.2f, 67.2f, 2.6f, 111.f }, Of::MAPLE },
        { { Solid::BOX, -4.736f, 0.92f, 63.11f, 1.628f, 27.74f, 1.628f }, Of::SPRUCE },
        { { Solid::BOX, 0.f, 12.6f, 14.2f, 67.2f, 5.388f, 111.f }, Of::SPRUCE },
        { { Solid::BOX, 0.f, 7.61355f, 119.312f, 9.6f, 15.2271f, 52.988f }, Of::MAPLE },
        { { Solid::BOX, 0.f, 15.18836f, 86.65f, 9.8f, 18.07872f, 85.6f }, Of::EBONY },
        { { Solid::BOX, 0.f, 5.03f, 171.7f, 16.1f, 11.96f, 30.2f }, Of::MAPLE },
        { { Solid::BOX, 0.f, 22.10619f, 64.23f, 15.f, 17.05f, 2.94f }, Of::MAPLE },
        { { Solid::BOX, 0.f, 10.48399f, 14.2f, 9.5f, 20.96799f, 33.f }, Of::EBONY },
        { { Solid::BOX, 2.72825f, 18.9756f, 46.631f, 2.6535f, 21.70119f, 125.194f }, Of::SPRING_STEEL },
        { { Solid::BOX, 0.90942f, 19.25115f, 46.651f, 1.01117f, 22.2123f, 125.154f }, Of::SPRING_STEEL },
        { { Solid::BOX, -0.90942f, 19.25115f, 46.656f, 1.00117f, 22.2023f, 125.144f }, Of::SPRING_STEEL },
        { { Solid::BOX, -2.72825f, 18.9756f, 46.656f, 2.6035f, 21.65119f, 125.144f }, Of::SPRING_STEEL },
        { { Solid::BOX, 0.f, 26.16174f, 90.42f, 15.f, 3.9f, 2.5f }, Of::LEATHER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 14, 0, nullptr, 0, 0x7ffeull, false },
    };
}
namespace upright_piano {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, -73.3f, -0.5f, 0.f, 7.2f, 60.f, 118.5f }, Of::WALNUT },
        { { Solid::BOX, 73.3f, -0.5f, 0.f, 7.2f, 60.f, 118.5f }, Of::WALNUT },
        { { Solid::BOX, 0.f, -20.4f, 7.5f, 142.f, 1.f, 106.f }, Of::SPRUCE },
        { { Solid::BOX, 0.f, -9.975f, 8.5f, 138.f, 19.95f, 108.5f }, Of::CAST_IRON },
        { { Solid::BOX, 0.f, -10.15f, 118.4f, 153.f, 40.7f, 2.6f }, Of::WALNUT },
        { { Solid::BOX, 0.f, 14.9f, 5.4f, 144.f, 19.8f, 61.1f }, Of::WALNUT },
        { { Solid::BOX, 0.f, 16.2f, 66.9f, 145.f, 29.f, 23.8f }, Of::WALNUT },
        { { Solid::BOX, -57.8775f, 3.55449f, 10.55f, 12.305f, 46.90899f, 95.75f }, Of::MAPLE },
        { { Solid::BOX, -49.58282f, 3.55449f, 16.63276f, 11.4323f, 46.90899f, 89.66724f }, Of::MAPLE },
        { { Solid::BOX, -40.92146f, 3.55449f, 22.71552f, 11.29293f, 46.90899f, 83.58448f }, Of::MAPLE },
        { { Solid::BOX, -32.62679f, 3.55449f, 28.79828f, 10.42023f, 46.90899f, 77.50172f }, Of::MAPLE },
        { { Solid::BOX, -23.96543f, 3.55449f, 34.88103f, 10.28086f, 46.90899f, 71.41897f }, Of::MAPLE },
        { { Solid::BOX, -15.67075f, 3.55449f, 40.96379f, 9.40816f, 46.90899f, 65.33621f }, Of::MAPLE },
        { { Solid::BOX, -7.05f, 3.55449f, 47.04655f, 9.35f, 46.90899f, 59.25345f }, Of::MAPLE },
        { { Solid::BOX, 1.43755f, 3.55449f, 53.12931f, 8.7711f, 46.90899f, 53.17069f }, Of::MAPLE },
        { { Solid::BOX, 9.63957f, 3.55449f, 59.21207f, 9.82914f, 46.90899f, 47.08793f }, Of::MAPLE },
        { { Solid::BOX, 18.39359f, 3.55449f, 65.29483f, 9.78317f, 46.90899f, 41.00517f }, Of::MAPLE },
        { { Solid::BOX, 26.5956f, 3.55449f, 71.3f, 10.84121f, 46.90899f, 35.f }, Of::MAPLE },
        { { Solid::BOX, 35.34962f, 3.55449f, 71.3f, 10.79524f, 46.90899f, 35.f }, Of::MAPLE },
        { { Solid::BOX, 43.55164f, 3.55449f, 71.3f, 11.85328f, 46.90899f, 35.f }, Of::MAPLE },
        { { Solid::BOX, 52.30565f, 3.55449f, 71.3f, 11.80731f, 46.90899f, 35.f }, Of::MAPLE },
        { { Solid::BOX, 59.0525f, 3.55449f, 71.3f, 9.955f, 46.90899f, 35.f }, Of::MAPLE },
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
        { Solid{ Solid::BOX, 13.09335f, 0.f, 132.85717f, 41.f, 23.7f, 1.6f, 0.f, -6.f }.weighed(0.001f), Of::MAPLE },
        { Solid{ Solid::BOX, 16.02042f, 1.74933f, 134.69094f, 0.60133f, 0.60133f, 7.06492f, 0.f, -6.f }.weighed(0.91582f), Of::SPRUCE },
        { Solid{ Solid::BOX, 13.66303f, 0.f, 138.06448f, 41.f, 23.7f, 2.028f, 0.f, -6.f }.weighed(4.94316f), Of::SPRUCE },
        { Solid{ Solid::BOX, -13.31818f, 0.f, 139.51574f, 17.568f, 3.9f, 3.93095f, 0.f, -6.f }.weighed(49.13329f), Of::MAPLE },
        { Solid{ Solid::BOX, -6.39693f, 0.f, 140.10678f, 31.f, 4.5f, 4.74225f, 0.f, -6.f }.weighed(72.60973f), Of::EBONY },
        { Solid{ Solid::BOX, -28.05791f, 0.f, 140.69981f, 12.5f, 6.3f, 4.68f, 0.f, -6.f }.weighed(57.61647f), Of::MAPLE },
        { Solid{ Solid::BOX, 15.93044f, 0.f, 141.48537f, 0.7f, 4.6f, 4.29f, 0.f, -6.f }.weighed(3.59126f), Of::MAPLE },
        { Solid{ Solid::BOX, 28.01381f, 0.f, 136.338f, 12.2f, 4.2f, 6.06763f, 0.f, -6.f }.weighed(25.02533f), Of::EBONY },
        { Solid{ Solid::BOX, 30.16552f, 4.265f, 133.53242f, 7.9f, 9.97f, 8.12f, 0.f, -6.f }.weighed(60.33333f), Of::EBONY },
        { Solid{ Solid::BOX, 0.42417f, -1.33188f, 139.57469f, 44.164f, 1.12425f, 5.42408f, 0.f, -6.f }.weighed(0.78032f), Of::GUT },
        { Solid{ Solid::BOX, 0.43142f, -0.44396f, 139.57469f, 44.164f, 0.50808f, 5.56274f, 0.f, -6.f }.weighed(0.46208f), Of::GUT },
        { Solid{ Solid::BOX, 0.43142f, 0.44396f, 139.57469f, 44.164f, 0.50808f, 5.56274f, 0.f, -6.f }.weighed(0.29573f), Of::GUT },
        { Solid{ Solid::BOX, 0.42417f, 1.33188f, 139.57469f, 44.164f, 1.12425f, 5.42408f, 0.f, -6.f }.weighed(0.50448f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 12.90497f, 0.f, 145.08498f, 1.6f, 75.9f, 4.f, 0.f, -6.f }.weighed(80.8284f), Of::MAPLE },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 13.00972f, 0.f, 0.f, 16.88317f, 1.45f }.weighed(1413.96428f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 13.00972f, 0.f, 0.f, 1.f, 133.06f }.weighed(619.50611f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 13.00972f, 0.f, 133.06f, 2.6f, 10.615f, 4.36f }.weighed(239.74164f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 14, 0, nullptr, 0, 0x7ffeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x38000ull, false },
    };
}
namespace violin {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -8.47434f, 0.f, 140.42118f, 21.f, 3.f, 2.4f, 0.f, -6.f }.weighed(106.596f), Of::MAPLE },
        { Solid{ Solid::BOX, -5.82079f, 0.f, 142.23567f, 26.f, 3.6f, 0.9f, 0.f, -6.f }.weighed(94.3488f), Of::EBONY },
        { Solid{ Solid::BOX, -18.71822f, 0.f, 145.37481f, 0.5f, 3.1f, 0.6f, 0.f, -6.f }.weighed(1.0416f), Of::EBONY },
        { Solid{ Solid::BOX, 13.89687f, 0.f, 140.55395f, 0.5f, 4.5f, 3.3f, 0.f, -6.f }.weighed(5.23462f), Of::MAPLE },
        { Solid{ Solid::BOX, 25.00431f, 0.f, 138.63017f, 9.f, 4.2f, 1.4f, 0.f, -6.f }.weighed(59.2704f), Of::EBONY },
        { Solid{ Solid::BOX, 3.26325f, -1.406f, 140.38297f, 44.3f, 0.718f, 2.4f, 0.f, -6.f }.weighed(0.34f), Of::GUT },
        { Solid{ Solid::BOX, 3.26325f, -0.46867f, 140.38297f, 44.3f, 0.37267f, 2.4f, 0.f, -6.f }.weighed(0.27254f), Of::GUT },
        { Solid{ Solid::BOX, 3.26325f, 0.46867f, 140.38297f, 44.3f, 0.37267f, 2.4f, 0.f, -6.f }.weighed(0.19421f), Of::GUT },
        { Solid{ Solid::BOX, 3.26325f, 1.406f, 140.38297f, 44.3f, 0.718f, 2.4f, 0.f, -6.f }.weighed(0.19803f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -24.06377f, 0.f, 144.00861f, 10.75f, 5.6f, 3.4f, 0.f, -6.f }.weighed(75.16768f), Of::MAPLE },
        { Solid{ Solid::BOX, 10.58564f, 0.f, 143.66871f, 1.4f, 74.9f, 3.f, 0.f, -6.f }.weighed(51.0634f), Of::MAPLE },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 11.328f, 0.f, 0.f, 17.8186f, 1.45f }.weighed(1541.2345f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 11.328f, 0.f, 0.f, 1.f, 133.06f }.weighed(619.50611f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 11.328f, 0.f, 133.06f, 2.6f, 9.495f, 4.36f }.weighed(214.73338f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 11, 0, nullptr, 0, 0xffeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x7000ull, false },
    };
}
namespace wood_hoop_snare {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 0.f, -6.65f, 70.f, 35.6f, 35.6f, 0.08f }.weighed(95.55669f), Of::CALFSKIN },
        { Solid{ Solid::BOX, 0.f, 9.35f, 75.08f, 1.4f, 33.4f, 1.4f }.weighed(29.86644f), Of::MAPLE },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 0.f, 10.7f, 0.f, 0.86f, 56.f }.weighed(222.30412f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, -15.02554f, -15.325f, 0.f, 0.86f, 56.f }.weighed(222.30412f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 15.02554f, -15.325f, 0.f, 0.86f, 56.f }.weighed(222.30412f), Of::SPRING_STEEL },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 2, 0, nullptr, 0, 0x6ull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x38ull, false },
    };
}
namespace woodblock {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, 0.f, -13.75f, 83.f, 21.f, 7.4f, 3.72f }.weighed(368.24483f), Of::ROSEWOOD },
        { Solid{ Solid::BOX, 0.f, -13.75f, 86.62f, 21.f, 7.4f, 2.88f }.weighed(365.65048f), Of::ROSEWOOD },
        { Solid{ Solid::BOX, 0.f, 3.f, 94.8f, 3.f, 32.5f, 3.f }.weighed(23.65838f), Of::BIRCH },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 0.f, -13.75f, 0.f, 14.f, 1.45f }.weighed(1064.8587f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 0.f, -13.75f, 0.f, 1.f, 78.06f }.weighed(363.43489f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.f, -13.75f, 78.06f, 18.f, 10.1f, 2.f }.weighed(278.5176f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 3, 0, nullptr, 0, 0xeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x70ull, false },
    };
}
namespace xylophone {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, -67.6f, 0.f, 4.8f, 4.2f, 69.f, 86.4f }, Of::IRON },
        { { Solid::BOX, 67.6f, 0.f, 4.8f, 4.2f, 35.f, 86.4f }, Of::IRON },
        { { Solid::BOX, 0.f, 0.f, 81.f, 133.f, 68.f, 10.f }, Of::WALNUT },
        { { Solid::BOX, -59.22f, 0.26395f, 61.84586f, 11.36f, 73.67209f, 31.24833f }, Of::ROSEWOOD },
        { { Solid::BOX, -47.88f, 0.26395f, 66.91136f, 13.88f, 69.44884f, 26.15957f }, Of::ROSEWOOD },
        { { Solid::BOX, -36.54f, -0.26395f, 71.80002f, 11.36f, 65.22558f, 21.25347f }, Of::ROSEWOOD },
        { { Solid::BOX, -23.94f, 0.26395f, 74.12293f, 11.36f, 61.00233f, 18.90149f }, Of::ROSEWOOD },
        { { Solid::BOX, -12.6f, 0.26395f, 76.65568f, 13.88f, 56.77907f, 16.34548f }, Of::ROSEWOOD },
        { { Solid::BOX, -1.26f, -0.26395f, 79.10001f, 11.36f, 52.55581f, 13.88371f }, Of::ROSEWOOD },
        { { Solid::BOX, 11.34f, 0.26395f, 80.26146f, 11.36f, 48.33256f, 12.69319f }, Of::ROSEWOOD },
        { { Solid::BOX, 22.68f, 0.26395f, 81.52784f, 13.88f, 44.1093f, 11.40355f }, Of::ROSEWOOD },
        { { Solid::BOX, 34.02f, -0.26395f, 82.75f, 11.36f, 39.88605f, 10.16395f }, Of::ROSEWOOD },
        { { Solid::BOX, 46.62f, 0.26395f, 83.33073f, 11.36f, 35.66279f, 9.55415f }, Of::ROSEWOOD },
        { { Solid::BOX, 57.96f, 0.26395f, 83.96392f, 13.88f, 31.43953f, 8.89771f }, Of::ROSEWOOD },
        { { Solid::BOX, -26.f, 30.75f, 94.7f, 3.f, 36.5f, 3.f }, Of::BIRCH },
        { { Solid::BOX, 26.f, 30.75f, 94.7f, 3.f, 36.5f, 3.f }, Of::BIRCH },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 16, 0, nullptr, 0, 0x1fffeull, false },
    };
}
} // namespace forms
} // namespace tabletop
} // namespace s88
