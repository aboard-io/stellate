// written by tools/table-things.mjs from ui/table/things/*/thing.spl. Change those, and run it again
// the solids that things are for one another, and the bodies they are made of: forms::THING::NAME is its number, and LIST[that] the body itself (Bodies.h)
#pragma once
#include "Bodies.h"

namespace s88 {
namespace tabletop {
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
inline const Of baritone_of[] = { Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH };
inline const Solid baritone_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 28.f, 48.f, 13.f },
    { Solid::BOX, 1.8f, 0.f, 12.5f, 37.6f, 56.f, 47.f },
    { Solid::BOX, 20.f, 0.f, 32.f, 3.2f, 10.f, 8.f },
    { Solid::CYLINDER, 0.f, 0.f, 59.f, 14.f, 20.f },
    { Solid::BOX, 13.f, 0.f, 59.f, 9.f, 21.f, 15.f },
};
inline const Of bassoon_of[] = { Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid bassoon_parts[] = {
    Solid{ Solid::BOX, -26.03615f, -0.24095f, 44.76384f, 12.4f, 3.78866f, 6.2f, 0.f, -24.f }.weighed(270.64602f),
    Solid{ Solid::BOX, -10.69292f, -0.24095f, 53.55212f, 3.83727f, 3.83727f, 84.51858f, 0.f, -24.f }.weighed(355.42835f),
    Solid{ Solid::BOX, 4.32126f, -0.24095f, 50.38716f, 5.8f, 5.8f, 127.8f, 0.f, -24.f }.weighed(913.83555f),
    Solid{ Solid::BOX, -3.49862f, -0.24095f, 130.55386f, 28.22948f, 1.5f, 12.39248f, 0.f, -24.f }.weighed(39.96872f),
    Solid{ Solid::BOX, -11.11621f, 1.74055f, 63.53497f, 2.f, 2.91102f, 61.4f, 0.f, -24.f }.weighed(21.39546f),
    Solid{ Solid::BOX, -8.10854f, -0.62591f, 72.1223f, 4.05282f, 5.14031f, 62.f, 0.f, -24.f }.weighed(36.54817f),
    Solid{ Solid::BOX, -10.60163f, 1.22169f, 56.17334f, 13.25017f, 2.95993f, 56.25284f, 0.f, -24.f }.weighed(45.59216f),
    Solid{ Solid::BOX, 15.9325f, 1.6607f, 116.37636f, 2.52572f, 2.44113f, 29.68571f, 0.f, -24.f }.weighed(23.70048f),
    Solid{ Solid::CYLINDER, -2.53791f, -0.24095f, 0.f, 14.f, 1.45f }.weighed(1064.8587f),
    Solid{ Solid::CYLINDER, -2.53791f, -0.24095f, 0.f, 1.f, 87.77544f }.weighed(408.66843f),
    Solid{ Solid::BOX, -4.57f, -0.24095f, 87.42544f, 5.7845f, 5.7845f, 3.f, 0.f, -24.f }.weighed(36.89862f),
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
inline const Of crash_of[] = { Of::BRONZE, Of::MAPLE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid crash_parts[] = {
    Solid{ Solid::BOX, 0.f, -6.2f, 104.f, 40.6f, 40.6f, 2.6f }.weighed(1708.89697f),
    Solid{ Solid::BOX, 0.f, 9.8f, 111.6f, 1.4f, 33.4f, 1.4f }.weighed(29.86644f),
    Solid{ Solid::CYLINDER, 0.f, -6.2f, 0.f, 14.50066f, 1.45f }.weighed(1120.80349f),
    Solid{ Solid::CYLINDER, 0.f, -6.2f, 0.f, 1.f, 104.66f }.weighed(487.28025f),
    Solid{ Solid::CYLINDER, 0.f, -6.2f, 104.66f, 1.8f, 2.1f }.weighed(23.51294f),
};
inline const Of desk_of[] = { Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH };
inline const Solid desk_parts[] = {
    { Solid::BOX, 0.f, 0.f, 64.f, 120.f, 90.f, 24.f },
    { Solid::BOX, 0.f, -37.5f, 88.f, 120.f, 16.f, 18.f },
    { Solid::BOX, -50.f, 0.f, 0.f, 8.f, 67.f, 64.f },
    { Solid::BOX, 50.f, 0.f, 0.f, 8.f, 67.f, 64.f },
};
inline const Of drumgrid_of[] = { Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH };
inline const Solid drumgrid_parts[] = {
    { Solid::BOX, 0.f, -1.2f, 78.f, 74.f, 50.5f, 28.f },
    { Solid::BOX, 0.f, -3.f, 61.f, 54.f, 5.f, 6.f },
    { Solid::BOX, -27.f, 0.f, 0.f, 5.f, 41.f, 80.f },
    { Solid::BOX, 27.f, 0.f, 0.f, 5.f, 41.f, 80.f },
};
inline const Of fan_of[] = { Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL };
inline const Solid fan_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 0.f, 10.8f, 6.f },
    { Solid::CYLINDER, 0.f, 0.f, 6.f, 5.f, 16.f },
    { Solid::CYLINDER, 0.f, 0.f, 11.4f, 16.7f, 31.1f },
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
inline const Of harp_of[] = { Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT, Of::WALNUT };
inline const Solid harp_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 17.6f, 63.4f, 9.f },
    { Solid::BOX, 0.9f, 0.f, 0.f, 20.2f, 24.f, 12.8f },
    { Solid::BOX, 0.f, -21.4f, 0.f, 19.2f, 4.f, 12.8f },
    { Solid::BOX, 0.f, 27.4f, 0.f, 18.f, 5.6f, 14.2f },
    { Solid::CYLINDER, 9.3f, -26.f, 0.f, 1.8f, 8.6f },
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
inline const Of lens_of[] = { Of::WALNUT, Of::GLASS, Of::WALNUT };
inline const Solid lens_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 26.f, 14.f, 4.f },
    { Solid::BOX, 0.f, 0.f, 4.f, 35.f, 7.f, 36.f },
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
inline const Of needleplate_of[] = { Of::BRASS, Of::BRASS };
inline const Solid needleplate_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 6.f, 8.8f, 10.6f },
};
inline const Of oboe_of[] = { Of::GRENADILLA, Of::CANE, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid oboe_parts[] = {
    Solid{ Solid::BOX, 0.28067f, -0.13983f, 90.21465f, 5.f, 5.f, 59.5f, 0.f, 32.f }.weighed(246.89582f),
    Solid{ Solid::BOX, -15.96136f, -0.13983f, 139.52312f, 0.7f, 0.7f, 7.2f, 0.f, 32.f }.weighed(12.8209f),
    Solid{ Solid::BOX, 0.22767f, 1.4283f, 106.52882f, 2.f, 2.73246f, 23.1f, 0.f, 32.f }.weighed(20.38204f),
    Solid{ Solid::BOX, -5.1771f, -0.55162f, 118.31668f, 3.56312f, 4.48582f, 18.2f, 0.f, 32.f }.weighed(27.44388f),
    Solid{ Solid::BOX, 4.06957f, 0.63708f, 101.09983f, 5.40129f, 2.32116f, 19.f, 0.f, 32.f }.weighed(34.61878f),
    Solid{ Solid::BOX, 9.59119f, 0.76731f, 95.00936f, 2.69586f, 2.37f, 6.9f, 0.f, 32.f }.weighed(12.18272f),
    Solid{ Solid::CYLINDER, -0.15096f, -0.13983f, 0.f, 14.16552f, 1.45f }.weighed(1083.1365f),
    Solid{ Solid::CYLINDER, -0.15096f, -0.13983f, 0.f, 1.f, 114.37879f }.weighed(532.52938f),
    Solid{ Solid::BOX, 0.59597f, -0.13983f, 114.02879f, 3.63614f, 3.63614f, 3.f, 0.f, 32.f }.weighed(21.3078f),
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
inline const Of picks_of[] = { Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS };
inline const Solid picks_parts[] = {
    { Solid::BOX, 0.f, -4.4f, 5.4f, 4.f, 5.f, 4.f },
    { Solid::BOX, 1.f, -2.6f, 6.f, 9.f, 4.6f, 42.f },
    { Solid::CYLINDER, 0.f, 0.f, 6.f, 1.8f, 42.f },
    { Solid::BOX, 2.f, 0.f, 44.f, 6.f, 6.f, 7.f },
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
inline const Of robot_of[] = { Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH };
inline const Solid robot_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 37.f, 60.f, 50.f },
    { Solid::BOX, -7.f, -24.f, 50.f, 9.f, 9.f, 52.f },
    { Solid::BOX, -7.f, 24.f, 50.f, 9.f, 9.f, 52.f },
    { Solid::BOX, 0.f, 0.f, 100.f, 13.f, 104.f, 10.f },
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
inline const Of synth_of[] = { Of::BEECH, Of::BEECH };
inline const Solid synth_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 60.f, 38.f, 14.f },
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
inline const Of tuner_of[] = { Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL };
inline const Solid tuner_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 6.f, 1.8f, 120.f },
    { Solid::BOX, 0.f, -11.f, 5.4f, 4.f, 13.6f, 4.f },
    { Solid::BOX, -3.f, -16.4f, 6.f, 8.6f, 2.8f, 124.f },
    { Solid::BOX, -4.2f, 0.f, 36.f, 12.4f, 32.f, 94.f },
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
inline const Of violin_of[] = { Of::MAPLE, Of::MAPLE, Of::EBONY, Of::EBONY, Of::MAPLE, Of::EBONY, Of::GUT, Of::GUT, Of::GUT, Of::SPRING_STEEL, Of::MAPLE, Of::MAPLE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::RUBBER, Of::BEECH };
inline const Solid violin_parts[] = {
    Solid{ Solid::BOX, 11.63113f, 0.f, 133.13987f, 35.5f, 20.5f, 5.8f, 0.f, -6.f }.weighed(237.92318f),
    Solid{ Solid::BOX, -8.47434f, 0.f, 140.41642f, 21.f, 3.f, 2.4f, 0.f, -6.f }.weighed(106.596f),
    Solid{ Solid::BOX, -5.82079f, 0.f, 142.23092f, 26.f, 3.6f, 0.9f, 0.f, -6.f }.weighed(94.3488f),
    Solid{ Solid::BOX, -18.71822f, 0.f, 145.37005f, 0.5f, 3.1f, 0.6f, 0.f, -6.f }.weighed(1.0416f),
    Solid{ Solid::BOX, 13.89687f, 0.f, 140.54919f, 0.5f, 4.5f, 3.3f, 0.f, -6.f }.weighed(5.23462f),
    Solid{ Solid::BOX, 25.00431f, 0.f, 138.62542f, 9.f, 4.2f, 1.4f, 0.f, -6.f }.weighed(59.2704f),
    Solid{ Solid::BOX, 3.26325f, -1.406f, 140.37822f, 44.3f, 0.718f, 2.4f, 0.f, -6.f }.weighed(0.34f),
    Solid{ Solid::BOX, 3.26325f, -0.46867f, 140.37822f, 44.3f, 0.37267f, 2.4f, 0.f, -6.f }.weighed(0.27254f),
    Solid{ Solid::BOX, 3.26325f, 0.46867f, 140.37822f, 44.3f, 0.37267f, 2.4f, 0.f, -6.f }.weighed(0.19421f),
    Solid{ Solid::BOX, 3.26325f, 1.406f, 140.37822f, 44.3f, 0.718f, 2.4f, 0.f, -6.f }.weighed(0.19803f),
    Solid{ Solid::BOX, -24.06377f, 0.f, 144.00385f, 10.75f, 5.6f, 3.4f, 0.f, -6.f }.weighed(75.16768f),
    Solid{ Solid::BOX, 10.58564f, 0.f, 143.66395f, 1.4f, 74.9f, 3.f, 0.f, -6.f }.weighed(51.0634f),
    Solid{ Solid::CYLINDER, 11.3285f, 0.f, 0.f, 17.8191f, 1.45f }.weighed(1541.30436f),
    Solid{ Solid::CYLINDER, 11.3285f, 0.f, 0.f, 1.f, 133.06f }.weighed(619.50611f),
    Solid{ Solid::BOX, 11.3285f, 0.f, 133.06f, 2.6f, 9.495f, 4.36f }.weighed(214.73338f),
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

namespace forms {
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
namespace bassoon {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -10.69292f, -0.24095f, 53.55212f, 3.83727f, 3.83727f, 84.51858f, 0.f, -24.f }.weighed(355.42835f), Of::MAPLE },
        { Solid{ Solid::BOX, 4.32126f, -0.24095f, 50.38716f, 5.8f, 5.8f, 127.8f, 0.f, -24.f }.weighed(913.83555f), Of::MAPLE },
        { Solid{ Solid::BOX, -3.49862f, -0.24095f, 130.55386f, 28.22948f, 1.5f, 12.39248f, 0.f, -24.f }.weighed(39.96872f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, -11.11621f, 1.74055f, 63.53497f, 2.f, 2.91102f, 61.4f, 0.f, -24.f }.weighed(21.39546f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, -8.10854f, -0.62591f, 72.1223f, 4.05282f, 5.14031f, 62.f, 0.f, -24.f }.weighed(36.54817f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, -10.60163f, 1.22169f, 56.17334f, 13.25017f, 2.95993f, 56.25284f, 0.f, -24.f }.weighed(45.59216f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 15.9325f, 1.6607f, 116.37636f, 2.52572f, 2.44113f, 29.68571f, 0.f, -24.f }.weighed(23.70048f), Of::NICKEL_SILVER },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, -2.53791f, -0.24095f, 0.f, 14.f, 1.45f }.weighed(1064.8587f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, -2.53791f, -0.24095f, 0.f, 1.f, 87.77544f }.weighed(408.66843f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -4.57f, -0.24095f, 87.42544f, 5.7845f, 5.7845f, 3.f, 0.f, -24.f }.weighed(36.89862f), Of::RUBBER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 7, 0, nullptr, 0, 0xfeull, false },
        { "holder", holder, 3, 0, nullptr, 0, 0x700ull, false },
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
namespace oboe {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -15.96136f, -0.13983f, 139.52312f, 0.7f, 0.7f, 7.2f, 0.f, 32.f }.weighed(12.8209f), Of::CANE },
        { Solid{ Solid::BOX, 0.22767f, 1.4283f, 106.52882f, 2.f, 2.73246f, 23.1f, 0.f, 32.f }.weighed(20.38204f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, -5.1771f, -0.55162f, 118.31668f, 3.56312f, 4.48582f, 18.2f, 0.f, 32.f }.weighed(27.44388f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 4.06957f, 0.63708f, 101.09983f, 5.40129f, 2.32116f, 19.f, 0.f, 32.f }.weighed(34.61878f), Of::NICKEL_SILVER },
        { Solid{ Solid::BOX, 9.59119f, 0.76731f, 95.00936f, 2.69586f, 2.37f, 6.9f, 0.f, 32.f }.weighed(12.18272f), Of::NICKEL_SILVER },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, -0.15096f, -0.13983f, 0.f, 14.16552f, 1.45f }.weighed(1083.1365f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, -0.15096f, -0.13983f, 0.f, 1.f, 114.37879f }.weighed(532.52938f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 0.59597f, -0.13983f, 114.02879f, 3.63614f, 3.63614f, 3.f, 0.f, 32.f }.weighed(21.3078f), Of::RUBBER },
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
namespace violin {
    enum { WRECKPARTS, HOLDER };
    inline const Part wreckparts[] = {
        { Solid{ Solid::BOX, -8.47434f, 0.f, 140.41642f, 21.f, 3.f, 2.4f, 0.f, -6.f }.weighed(106.596f), Of::MAPLE },
        { Solid{ Solid::BOX, -5.82079f, 0.f, 142.23092f, 26.f, 3.6f, 0.9f, 0.f, -6.f }.weighed(94.3488f), Of::EBONY },
        { Solid{ Solid::BOX, -18.71822f, 0.f, 145.37005f, 0.5f, 3.1f, 0.6f, 0.f, -6.f }.weighed(1.0416f), Of::EBONY },
        { Solid{ Solid::BOX, 13.89687f, 0.f, 140.54919f, 0.5f, 4.5f, 3.3f, 0.f, -6.f }.weighed(5.23462f), Of::MAPLE },
        { Solid{ Solid::BOX, 25.00431f, 0.f, 138.62542f, 9.f, 4.2f, 1.4f, 0.f, -6.f }.weighed(59.2704f), Of::EBONY },
        { Solid{ Solid::BOX, 3.26325f, -1.406f, 140.37822f, 44.3f, 0.718f, 2.4f, 0.f, -6.f }.weighed(0.34f), Of::GUT },
        { Solid{ Solid::BOX, 3.26325f, -0.46867f, 140.37822f, 44.3f, 0.37267f, 2.4f, 0.f, -6.f }.weighed(0.27254f), Of::GUT },
        { Solid{ Solid::BOX, 3.26325f, 0.46867f, 140.37822f, 44.3f, 0.37267f, 2.4f, 0.f, -6.f }.weighed(0.19421f), Of::GUT },
        { Solid{ Solid::BOX, 3.26325f, 1.406f, 140.37822f, 44.3f, 0.718f, 2.4f, 0.f, -6.f }.weighed(0.19803f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, -24.06377f, 0.f, 144.00385f, 10.75f, 5.6f, 3.4f, 0.f, -6.f }.weighed(75.16768f), Of::MAPLE },
        { Solid{ Solid::BOX, 10.58564f, 0.f, 143.66395f, 1.4f, 74.9f, 3.f, 0.f, -6.f }.weighed(51.0634f), Of::MAPLE },
    };
    inline const Part holder[] = {
        { Solid{ Solid::CYLINDER, 11.3285f, 0.f, 0.f, 17.8191f, 1.45f }.weighed(1541.30436f), Of::SPRING_STEEL },
        { Solid{ Solid::CYLINDER, 11.3285f, 0.f, 0.f, 1.f, 133.06f }.weighed(619.50611f), Of::SPRING_STEEL },
        { Solid{ Solid::BOX, 11.3285f, 0.f, 133.06f, 2.6f, 9.495f, 4.36f }.weighed(214.73338f), Of::RUBBER },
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
} // namespace forms
} // namespace tabletop
} // namespace s88
