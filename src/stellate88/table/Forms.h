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
inline const Of bagpipe_trumpet_of[] = { Of::WALNUT, Of::IRON, Of::RUBBER, Of::IRON, Of::LEATHER, Of::BRASS, Of::BRASS, Of::IRON, Of::IRON, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::WALNUT, Of::BRASS, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS };
inline const Solid bagpipe_trumpet_parts[] = {
    { Solid::BOX, -18.375f, 0.f, 0.f, 63.25f, 19.6f, 1.8f },
    { Solid::BOX, -26.f, 2.6f, 1.8f, 3.4f, 3.4f, 31.31626f },
    { Solid::BOX, -25.7f, 2.6f, 30.71626f, 7.f, 4.8f, 4.8f },
    { Solid::BOX, -40.31f, 2.6f, 1.8f, 3.4f, 3.4f, 25.46626f },
    { Solid::BOX, -38.75f, 2.6f, 26.61626f, 19.5f, 13.f, 13.f },
    { Solid::BOX, -39.53f, 2.6f, 37.34126f, 6.2634f, 1.9734f, 73.6f },
    { Solid::BOX, -19.3685f, 2.6f, 31.75726f, 6.263f, 2.718f, 2.718f },
    { Solid::BOX, -1.5f, -5.5f, 1.8f, 3.4f, 3.4f, 37.95f },
    { Solid::BOX, -1.5f, -2.25f, 39.05f, 8.1f, 8.f, 1.4f },
    { Solid::BOX, -3.9f, 0.f, 19.25f, 2.2f, 2.2f, 20.5f },
    { Solid::BOX, -7.67526f, 0.915f, 22.15f, 9.05052f, 3.33f, 4.7f },
    { Solid::BOX, -1.5f, 0.f, 19.25f, 2.2f, 2.2f, 20.5f },
    { Solid::BOX, -1.5f, 1.80069f, 22.35f, 1.5f, 5.10139f, 4.3f },
    { Solid::BOX, 0.9f, 0.f, 19.25f, 2.2f, 2.2f, 20.5f },
    { Solid::BOX, 7.14501f, 0.915f, 22.15f, 13.99002f, 3.33f, 4.7f },
    { Solid::BOX, -1.5f, -2.5f, 17.85f, 8.f, 8.f, 1.4f },
    { Solid::BOX, 0.3315f, 2.6f, 32.36626f, 33.137f, 1.5f, 1.5f },
    { Solid::BOX, -8.1f, 0.f, 24.5f, 0.5f, 5.2f, 8.61626f },
    { Solid::BOX, 5.1f, 0.f, 24.5f, 0.5f, 5.2f, 8.61626f },
    { Solid::BOX, 19.15f, 1.3f, 22.9f, 6.5f, 4.6f, 11.21626f },
    { Solid::BOX, 8.9f, 0.f, 23.75f, 16.f, 1.5f, 1.5f },
    { Solid::BOX, -12.45f, -1.3f, 23.8675f, 18.365f, 3.865f, 9.88126f },
    { Solid::BOX, 6.96283f, -2.6f, 26.91626f, 46.92567f, 12.4f, 12.4f },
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
inline const Of bass_viol_of[] = { Of::MAPLE, Of::MAPLE, Of::SPRUCE, Of::SPRUCE, Of::MAPLE, Of::ROSEWOOD, Of::MAPLE, Of::MAPLE, Of::ROSEWOOD, Of::GUT, Of::GUT, Of::GUT, Of::GUT, Of::GUT, Of::GUT, Of::MAPLE, Of::BEECH };
inline const Solid bass_viol_parts[] = {
    { Solid::BOX, 23.5f, 0.f, 0.2f, 69.f, 39.5f, 11.8f },
    { Solid::BOX, 23.5f, 0.f, 0.f, 69.f, 39.5f, 0.2f },
    { Solid::BOX, 29.104f, 2.944f, 0.f, 1.012f, 1.012f, 14.41906f },
    { Solid::BOX, 23.5f, 0.f, 11.724f, 69.f, 39.5f, 3.052f },
    { Solid::BOX, -23.86f, 0.f, 6.1f, 33.024f, 7.8f, 8.92558f },
    { Solid::BOX, -14.65f, 0.f, 7.576f, 51.4f, 8.2f, 11.61568f },
    { Solid::BOX, -49.f, 0.f, 6.8f, 18.f, 9.45f, 7.02f },
    { Solid::BOX, 28.f, 0.f, 13.77571f, 1.4f, 10.4f, 9.24f },
    { Solid::BOX, 48.4f, 0.f, 6.1f, 19.2f, 8.3f, 12.01755f },
    { Solid::BOX, -0.462f, -2.7265f, 12.074f, 79.328f, 1.871f, 10.56371f },
    { Solid::BOX, -0.462f, -1.6359f, 12.1f, 79.276f, 1.1714f, 10.72675f },
    { Solid::BOX, -0.462f, -0.5453f, 12.1f, 79.276f, 0.5238f, 10.83427f },
    { Solid::BOX, -0.462f, 0.5453f, 12.1f, 79.276f, 0.5238f, 10.83427f },
    { Solid::BOX, -0.462f, 1.6359f, 12.1f, 79.276f, 1.1714f, 10.72675f },
    { Solid::BOX, -0.462f, 2.7265f, 12.1f, 79.276f, 1.819f, 10.51171f },
    { Solid::BOX, 21.88f, 0.f, 21.47719f, 1.6f, 72.f, 4.f },
};
inline const Of bassoon_of[] = { Of::BEECH, Of::MAPLE, Of::MAPLE, Of::MAPLE, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::BEECH };
inline const Solid bassoon_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 22.f, 22.f, 2.f },
    { Solid::BOX, 0.f, 0.f, 2.f, 12.4f, 3.78866f, 6.2f },
    { Solid::BOX, -3.4f, 0.f, 8.2f, 3.83727f, 3.83727f, 84.51858f },
    { Solid::BOX, 3.4f, 0.f, 8.2f, 5.8f, 5.8f, 127.8f },
    { Solid::BOX, -16.76474f, 0.f, 91.96858f, 28.22948f, 1.5f, 12.39248f },
    { Solid::BOX, -3.4f, 1.9815f, 18.71858f, 2.f, 2.91102f, 61.4f },
    { Solid::BOX, -4.42641f, -0.38496f, 28.11858f, 4.05282f, 5.14031f, 62.f },
    { Solid::BOX, 0.09002f, 1.46264f, 14.71858f, 13.25017f, 2.95993f, 56.25284f },
    { Solid::BOX, 5.66629f, 1.90165f, 80.71429f, 2.52572f, 2.44113f, 29.68571f },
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
inline const Of closed_hat_of[] = { Of::BEECH, Of::BRONZE, Of::MAPLE, Of::BEECH };
inline const Solid closed_hat_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 4.f, 4.f, 65.f },
    { Solid::BOX, 0.f, 0.f, 65.f, 35.6f, 35.6f, 2.6f },
    { Solid::BOX, 0.f, 16.f, 72.6f, 1.4f, 33.4f, 1.4f },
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
inline const Of cornett_of[] = { Of::WALNUT, Of::IRON, Of::RUBBER, Of::WALNUT, Of::WALNUT, Of::IRON, Of::WALNUT, Of::WALNUT };
inline const Solid cornett_parts[] = {
    { Solid::BOX, -6.f, 0.f, 0.f, 64.f, 22.f, 1.8f },
    { Solid::BOX, -35.5f, 0.f, 1.8f, 3.4f, 3.4f, 29.2f },
    { Solid::BOX, -35.2f, 0.f, 28.6f, 7.f, 4.8f, 4.8f },
    { Solid::BOX, -30.35f, 0.f, 30.f, 3.3f, 2.f, 2.f },
    { Solid::BOX, -6.5163f, 0.5f, 20.34038f, 46.7674f, 3.4f, 11.85962f },
    { Solid::BOX, 15.6674f, 0.f, 1.8f, 3.4f, 3.4f, 19.74038f },
    { Solid::BOX, 19.77605f, 0.f, 16.68251f, 9.27781f, 2.6f, 6.04482f },
};
inline const Of crash_of[] = { Of::BEECH, Of::BRONZE, Of::MAPLE, Of::BEECH };
inline const Solid crash_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 4.f, 4.f, 65.f },
    { Solid::BOX, 0.f, 0.f, 65.f, 40.6f, 40.6f, 2.6f },
    { Solid::BOX, 0.f, 16.f, 72.6f, 1.4f, 33.4f, 1.4f },
};
inline const Of desk_of[] = { Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH, Of::BEECH };
inline const Solid desk_parts[] = {
    { Solid::BOX, 0.f, 0.f, 64.f, 120.f, 90.f, 24.f },
    { Solid::BOX, 0.f, -37.5f, 88.f, 120.f, 16.f, 18.f },
    { Solid::BOX, -50.f, 0.f, 0.f, 8.f, 67.f, 64.f },
    { Solid::BOX, 50.f, 0.f, 0.f, 8.f, 67.f, 64.f },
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
inline const Of erhu_of[] = { Of::ROSEWOOD, Of::EBONY, Of::EBONY, Of::CALFSKIN, Of::EBONY, Of::EBONY, Of::EBONY, Of::YARN, Of::MAPLE, Of::BONE, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::CANE, Of::BEECH };
inline const Solid erhu_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 7.3f, 14.2f, 2.2f },
    { Solid::BOX, 0.f, 0.f, 1.672f, 7.62102f, 13.f, 8.8f },
    { Solid::BOX, 0.f, -6.2f, 1.672f, 7.62102f, 0.6f, 8.8f },
    { Solid::BOX, 0.f, 6.5f, 1.672f, 7.62102f, 0.2f, 8.8f },
    { Solid::BOX, 0.f, 0.375f, 0.1f, 2.2f, 6.f, 79.f },
    { Solid::BOX, 0.f, -0.675f, 44.672f, 2.8f, 16.3f, 25.428f },
    { Solid::BOX, 0.f, -0.675f, 44.672f, 2.8f, 16.3f, 16.728f },
    { Solid::BOX, 0.f, 3.6875f, 45.372f, 0.7f, 2.825f, 1.4f },
    { Solid::BOX, 0.f, 7.2f, 5.472f, 1.2f, 2.f, 1.2f },
    { Solid::BOX, 0.f, 6.9f, 0.572f, 0.8f, 0.8f, 0.8f },
    { Solid::BOX, 0.f, 6.35f, 0.872f, 0.2f, 2.7f, 45.3f },
    { Solid::BOX, -0.15f, 6.65f, 0.872f, 0.5f, 3.3f, 45.3f },
    { Solid::BOX, 0.f, 9.048f, 8.872f, 77.4f, 4.f, 1.6f },
};
inline const Of fan_of[] = { Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL };
inline const Solid fan_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 0.f, 10.8f, 6.f },
    { Solid::CYLINDER, 0.f, 0.f, 6.f, 5.f, 16.f },
    { Solid::CYLINDER, 0.f, 0.f, 11.4f, 16.7f, 31.1f },
};
inline const Of fiddle_of[] = { Of::MAPLE, Of::MAPLE, Of::SPRUCE, Of::SPRUCE, Of::MAPLE, Of::EBONY, Of::MAPLE, Of::MAPLE, Of::EBONY, Of::EBONY, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::MAPLE, Of::BEECH };
inline const Solid fiddle_parts[] = {
    { Solid::BOX, 12.1f, 0.f, 1.4f, 35.5f, 20.6f, 3.1f },
    { Solid::BOX, 12.1f, 0.f, 0.f, 35.5f, 20.6f, 1.4f },
    { Solid::BOX, 14.418f, 1.51467f, 0.f, 0.52067f, 0.52067f, 5.96855f },
    { Solid::BOX, 12.1f, 0.f, 4.358f, 35.5f, 20.6f, 1.784f },
    { Solid::BOX, -11.554f, 0.f, 2.33733f, 15.576f, 3.4f, 3.15135f },
    { Solid::BOX, -5.65f, 0.f, 3.94533f, 27.5f, 4.2f, 3.83877f },
    { Solid::BOX, -24.5f, 0.f, 1.4f, 10.7f, 5.95f, 4.42f },
    { Solid::BOX, 13.85f, 0.f, 5.73405f, 0.7f, 4.2f, 3.41f },
    { Solid::BOX, 24.625f, 0.f, 2.95f, 10.45f, 3.9f, 5.54773f },
    { Solid::BOX, 26.475f, 3.51f, 0.7f, 7.15f, 8.98f, 6.53f },
    { Solid::BOX, 0.196f, -1.245f, 4.7f, 38.892f, 0.986f, 4.41385f },
    { Solid::BOX, 0.196f, -0.415f, 4.7f, 38.892f, 0.462f, 4.47447f },
    { Solid::BOX, 0.196f, 0.415f, 4.7f, 38.892f, 0.462f, 4.47447f },
    { Solid::BOX, 0.196f, 1.245f, 4.7f, 38.892f, 0.986f, 4.41385f },
    { Solid::BOX, 10.88f, 0.f, 8.28977f, 1.6f, 75.4f, 4.f },
};
inline const Of fingers_of[] = { Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS };
inline const Solid fingers_parts[] = {
    { Solid::BOX, 0.f, -4.4f, 5.4f, 4.f, 5.f, 4.f },
    { Solid::BOX, 1.f, -2.6f, 6.f, 9.f, 4.6f, 90.f },
    { Solid::CYLINDER, 0.f, 0.f, 6.f, 1.8f, 92.f },
    { Solid::BOX, 2.6f, 0.f, 94.6f, 7.4f, 20.8f, 10.4f },
};
inline const Of floor_tom_of[] = { Of::BEECH, Of::MAPLE_PLY, Of::CALFSKIN, Of::MAPLE, Of::BEECH };
inline const Solid floor_tom_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 28.f, 28.f, 2.f },
    { Solid::BOX, 0.f, 0.f, 2.f, 42.32f, 42.32f, 40.6f },
    { Solid::BOX, 0.f, 0.f, 42.6f, 40.6f, 40.6f, 0.05f },
    { Solid::BOX, 0.f, 16.f, 47.65f, 1.4f, 33.4f, 1.4f },
};
inline const Of flugelhorn_of[] = { Of::WALNUT, Of::IRON, Of::RUBBER, Of::BRASS, Of::IRON, Of::IRON, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::WALNUT, Of::BRASS, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS };
inline const Solid flugelhorn_parts[] = {
    { Solid::BOX, -8.f, 0.f, 0.f, 42.5f, 19.6f, 1.8f },
    { Solid::BOX, -26.f, 4.9f, 1.8f, 3.4f, 3.4f, 34.52497f },
    { Solid::BOX, -25.7f, 4.9f, 33.92497f, 7.f, 4.8f, 4.8f },
    { Solid::BOX, -19.3685f, 4.9f, 34.96597f, 6.263f, 2.718f, 2.718f },
    { Solid::BOX, -1.5f, -5.5f, 1.8f, 3.4f, 3.4f, 37.95f },
    { Solid::BOX, -1.5f, -2.25f, 39.05f, 8.1f, 8.f, 1.4f },
    { Solid::BOX, -3.9f, 0.f, 19.25f, 2.2f, 2.2f, 20.5f },
    { Solid::BOX, -7.67526f, 0.915f, 22.15f, 9.05052f, 3.33f, 4.7f },
    { Solid::BOX, -1.5f, 0.f, 19.25f, 2.2f, 2.2f, 20.5f },
    { Solid::BOX, -1.5f, 1.80069f, 22.35f, 1.5f, 5.10139f, 4.3f },
    { Solid::BOX, 0.9f, 0.f, 19.25f, 2.2f, 2.2f, 20.5f },
    { Solid::BOX, 7.14501f, 0.915f, 22.15f, 13.99002f, 3.33f, 4.7f },
    { Solid::BOX, -1.5f, -2.5f, 17.85f, 8.f, 8.f, 1.4f },
    { Solid::BOX, -1.1185f, 4.9f, 35.57497f, 30.237f, 1.5f, 1.5f },
    { Solid::BOX, -8.1f, 0.f, 24.5f, 0.5f, 9.8f, 11.82497f },
    { Solid::BOX, 5.1f, 0.f, 24.5f, 0.5f, 9.8f, 11.82497f },
    { Solid::BOX, 17.2f, 2.45f, 22.9f, 8.4f, 6.9f, 14.42497f },
    { Solid::BOX, 7.45f, 0.f, 23.75f, 13.1f, 1.5f, 1.5f },
    { Solid::BOX, -13.4f, -2.45f, 23.925f, 20.15f, 6.05f, 12.97497f },
    { Solid::BOX, 3.89381f, -4.9f, 28.72497f, 40.78761f, 15.2f, 15.2f },
};
inline const Of flute_of[] = { Of::BEECH, Of::BEECH, Of::BEECH, Of::SILVER, Of::SILVER, Of::SILVER, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::BEECH };
inline const Solid flute_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 50.f, 8.f, 1.2f },
    { Solid::BOX, -21.f, 0.f, 1.2f, 1.2f, 1.8f, 3.5f },
    { Solid::BOX, 21.f, 0.f, 1.2f, 1.2f, 1.8f, 3.5f },
    { Solid::BOX, 0.f, 0.f, 4.6f, 67.f, 2.18f, 2.18f },
    { Solid::BOX, -33.1f, 0.f, 4.42676f, 0.8f, 2.52648f, 2.52648f },
    { Solid::BOX, -28.5f, 1.09f, 4.34f, 1.2f, 0.1f, 2.7f },
    { Solid::BOX, 1.55f, 1.44f, 4.69f, 23.9f, 2.5f, 2.f },
    { Solid::BOX, 4.3f, 0.87379f, 3.22642f, 38.4f, 2.55758f, 4.69957f },
    { Solid::BOX, 3.8f, 0.72f, 3.22642f, 3.4f, 2.25f, 2.43301f },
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
inline const Of horn_of[] = { Of::WALNUT, Of::IRON, Of::RUBBER, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::IRON, Of::BRASS, Of::BRASS };
inline const Solid horn_parts[] = {
    { Solid::BOX, -3.f, 0.f, 0.f, 58.f, 29.f, 1.8f },
    { Solid::BOX, -29.5f, 0.f, 1.8f, 3.4f, 3.4f, 47.2f },
    { Solid::BOX, -29.2f, 0.f, 46.6f, 7.f, 4.8f, 4.8f },
    { Solid::BOX, -22.8685f, 0.f, 47.641f, 6.263f, 2.718f, 2.718f },
    { Solid::BOX, -11.8685f, 0.f, 48.355f, 17.027f, 1.29f, 1.29f },
    { Solid::BOX, -4.f, 2.5f, 47.8f, 2.2f, 7.8f, 6.8f },
    { Solid::BOX, -4.9282f, 1.2f, 26.12931f, 3.1464f, 3.69f, 23.51569f },
    { Solid::BOX, -1.6f, 2.5f, 47.8f, 2.2f, 7.8f, 6.8f },
    { Solid::BOX, -2.5282f, 1.95f, 39.28431f, 3.1464f, 5.19f, 10.36069f },
    { Solid::BOX, 0.8f, 2.5f, 47.8f, 2.2f, 7.8f, 6.8f },
    { Solid::BOX, 3.5846f, 2.7f, 32.31207f, 6.8592f, 6.69f, 17.33293f },
    { Solid::BOX, 3.2f, 2.5f, 47.8f, 2.2f, 7.8f, 6.8f },
    { Solid::BOX, -5.33153f, -3.28846f, 31.1554f, 18.35305f, 7.86691f, 18.4896f },
    { Solid::BOX, -0.8f, -6.f, 21.18043f, 28.46457f, 13.29f, 28.46457f },
    { Solid::BOX, -0.8f, -12.f, 1.8f, 3.4f, 3.4f, 20.02543f },
    { Solid::BOX, 13.7f, -12.f, 6.32543f, 29.f, 31.f, 31.f },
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
inline const Of jazz_ride_of[] = { Of::BEECH, Of::BRONZE, Of::MAPLE, Of::BEECH };
inline const Solid jazz_ride_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 4.f, 4.f, 65.f },
    { Solid::BOX, 0.f, 0.f, 65.f, 50.8f, 50.8f, 2.6f },
    { Solid::BOX, 0.f, 16.f, 72.6f, 1.4f, 33.4f, 1.4f },
};
inline const Of jazz_snare_of[] = { Of::BEECH, Of::MAPLE_PLY, Of::CALFSKIN, Of::MAPLE, Of::BEECH };
inline const Solid jazz_snare_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 28.f, 28.f, 2.f },
    { Solid::BOX, 0.f, 0.f, 2.f, 37.32f, 37.32f, 14.f },
    { Solid::BOX, 0.f, 0.f, 16.f, 35.6f, 35.6f, 0.05f },
    { Solid::BOX, 0.f, 16.f, 21.05f, 1.4f, 33.4f, 1.4f },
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
inline const Of melodic_tom_of[] = { Of::BEECH, Of::MAPLE_PLY, Of::CALFSKIN, Of::MAPLE, Of::BEECH };
inline const Solid melodic_tom_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 28.f, 28.f, 2.f },
    { Solid::BOX, 0.f, 0.f, 2.f, 32.2f, 32.2f, 22.86f },
    { Solid::BOX, 0.f, 0.f, 24.86f, 30.48f, 30.48f, 0.05f },
    { Solid::BOX, 0.f, 16.f, 29.91f, 1.4f, 33.4f, 1.4f },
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
inline const Of oboe_of[] = { Of::BEECH, Of::GRENADILLA, Of::CANE, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::BEECH };
inline const Solid oboe_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 14.f, 14.f, 2.f },
    { Solid::BOX, 0.f, 0.f, 2.f, 5.f, 5.f, 59.5f },
    { Solid::BOX, 0.f, 0.f, 58.8f, 0.7f, 0.7f, 7.2f },
    { Solid::BOX, 0.f, 1.56813f, 20.3f, 2.f, 2.73246f, 23.1f },
    { Solid::BOX, 0.78156f, -0.41179f, 34.2f, 3.56312f, 4.48582f, 18.2f },
    { Solid::BOX, -0.06251f, 0.77691f, 15.f, 5.40129f, 2.32116f, 19.f },
    { Solid::BOX, -1.70608f, 0.90714f, 8.f, 2.69586f, 2.37f, 6.9f },
};
inline const Of open_hat_of[] = { Of::BEECH, Of::BRONZE, Of::MAPLE, Of::BEECH };
inline const Solid open_hat_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 4.f, 4.f, 65.f },
    { Solid::BOX, 0.f, 0.f, 65.f, 35.6f, 35.6f, 2.6f },
    { Solid::BOX, 0.f, 16.f, 72.6f, 1.4f, 33.4f, 1.4f },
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
inline const Of overdriven_guitar_of[] = { Of::MAPLE, Of::MAPLE, Of::BONE, Of::BRASS, Of::BRASS, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::MAPLE, Of::NICKEL_SILVER, Of::CELLULOID, Of::BEECH };
inline const Solid overdriven_guitar_parts[] = {
    { Solid::BOX, 24.f, 0.f, 0.f, 46.f, 32.f, 4.7f },
    { Solid::BOX, -13.5f, 0.f, 1.7f, 32.f, 5.f, 2.8f },
    { Solid::BOX, -29.f, 0.f, 4.5f, 0.5f, 5.f, 0.8f },
    { Solid::BOX, 36.f, 0.f, 4.63651f, 2.f, 8.3f, 0.96349f },
    { Solid::BOX, 41.f, 0.f, 4.57968f, 2.f, 8.3f, 0.62032f },
    { Solid::BOX, 6.f, -2.4605f, 5.1f, 70.2f, 1.421f, 0.6f },
    { Solid::BOX, 6.f, -1.4763f, 5.1f, 70.2f, 0.9326f, 0.6f },
    { Solid::BOX, 6.f, -0.4921f, 5.1f, 70.2f, 0.4442f, 0.6f },
    { Solid::BOX, 6.f, 0.4921f, 5.1f, 70.2f, 0.4442f, 0.6f },
    { Solid::BOX, 6.f, 1.4763f, 5.1f, 70.2f, 0.9326f, 0.6f },
    { Solid::BOX, 6.f, 2.4605f, 5.1f, 70.2f, 1.421f, 0.6f },
    { Solid::BOX, -38.f, 0.f, 3.1f, 18.f, 10.8f, 3.2f },
    { Solid::BOX, -6.25f, 0.f, 4.7f, 45.5f, 5.f, 0.2f },
    { Solid::BOX, 25.6f, -3.f, 5.54f, 1.8f, 0.1f, 2.7f },
};
inline const Of paired_disc_of[] = { Of::BEECH, Of::SPRING_STEEL, Of::MAPLE, Of::BEECH };
inline const Solid paired_disc_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 4.f, 4.f, 65.f },
    { Solid::BOX, 0.f, 0.f, 65.f, 38.f, 38.f, 2.6f },
    { Solid::BOX, 0.f, 16.f, 72.6f, 1.4f, 33.4f, 1.4f },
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
    { Solid::BOX, 14.1f, 0.f, 1.f, 114.f, 55.f, 140.f },
    { Solid::BOX, 14.1f, 0.f, 1.f, 114.f, 55.f, 140.f },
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
inline const Of plucked_cello_of[] = { Of::MAPLE, Of::MAPLE, Of::ROSEWOOD, Of::BONE, Of::MAPLE, Of::EBONY, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::MAPLE, Of::CELLULOID, Of::BEECH };
inline const Solid plucked_cello_parts[] = {
    { Solid::BOX, 21.375f, 0.f, 0.f, 75.5f, 46.f, 20.2f },
    { Solid::BOX, -28.125f, 0.f, 16.9f, 28.f, 5.f, 6.4f },
    { Solid::BOX, -12.625f, 0.f, 23.3f, 59.f, 5.2f, 1.4f },
    { Solid::BOX, -42.125f, 0.f, 24.55f, 0.5f, 4.8f, 0.7f },
    { Solid::BOX, 26.875f, 0.f, 20.1296f, 2.f, 9.f, 8.5704f },
    { Solid::BOX, 47.375f, 0.f, 18.76812f, 18.f, 8.f, 3.28188f },
    { Solid::BOX, 2.625f, -2.553f, 21.95f, 89.7f, 1.754f, 6.85f },
    { Solid::BOX, 2.625f, -1.5318f, 21.95f, 89.7f, 1.1324f, 6.85f },
    { Solid::BOX, 2.625f, -0.5106f, 21.95f, 89.7f, 0.5108f, 6.85f },
    { Solid::BOX, 2.625f, 0.5106f, 21.95f, 89.7f, 0.5108f, 6.85f },
    { Solid::BOX, 2.625f, 1.5318f, 21.95f, 89.7f, 1.1324f, 6.85f },
    { Solid::BOX, 2.625f, 2.553f, 21.95f, 89.7f, 1.754f, 6.85f },
    { Solid::BOX, -50.625f, 0.f, 21.7f, 17.f, 5.6f, 6.4f },
    { Solid::BOX, 15.835f, -3.f, 24.94f, 1.8f, 0.1f, 2.7f },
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
inline const Of room_snare_of[] = { Of::BEECH, Of::MAPLE_PLY, Of::CALFSKIN, Of::MAPLE, Of::BEECH };
inline const Solid room_snare_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 28.f, 28.f, 2.f },
    { Solid::BOX, 0.f, 0.f, 2.f, 37.32f, 37.32f, 16.5f },
    { Solid::BOX, 0.f, 0.f, 18.5f, 35.6f, 35.6f, 0.05f },
    { Solid::BOX, 0.f, 16.f, 23.55f, 1.4f, 33.4f, 1.4f },
};
inline const Of sarangi_of[] = { Of::CEDAR, Of::CALFSKIN, Of::CEDAR, Of::CEDAR, Of::ROSEWOOD, Of::ROSEWOOD, Of::ROSEWOOD, Of::BONE, Of::ROSEWOOD, Of::ROSEWOOD, Of::ROSEWOOD, Of::ROSEWOOD, Of::ROSEWOOD, Of::ROSEWOOD, Of::GUT, Of::GUT, Of::GUT, Of::ROSEWOOD, Of::BEECH };
inline const Solid sarangi_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 19.5f, 12.7f, 27.6f },
    { Solid::BOX, 0.f, 6.35f, 0.6f, 18.3f, 0.2f, 26.4f },
    { Solid::BOX, 0.f, 2.55f, 26.5f, 12.32f, 9.3f, 25.8f },
    { Solid::BOX, 0.f, 2.55f, 51.2f, 11.5f, 9.8f, 13.4f },
    { Solid::BOX, 0.f, 4.25f, 51.7f, 23.2f, 6.f, 11.3f },
    { Solid::BOX, 0.f, 4.25f, 51.7f, 23.2f, 6.f, 7.6f },
    { Solid::BOX, 0.f, 4.25f, 51.7f, 23.2f, 6.f, 3.9f },
    { Solid::BOX, 0.f, 8.3f, 13.6f, 13.9f, 3.9f, 2.4f },
    { Solid::BOX, 0.f, 6.75f, 0.6f, 8.5f, 1.7f, 2.4f },
    { Solid::BOX, 0.f, 5.1f, 1.f, 15.8f, 6.7f, 50.1f },
    { Solid::BOX, 0.f, 5.1f, 1.f, 15.8f, 6.7f, 44.9f },
    { Solid::BOX, 0.f, 5.1f, 1.f, 15.8f, 6.7f, 39.7f },
    { Solid::BOX, 0.f, 5.1f, 1.f, 15.8f, 6.7f, 34.5f },
    { Solid::BOX, 2.35f, 5.1f, 1.f, 11.1f, 6.7f, 29.3f },
    { Solid::BOX, 2.5f, 8.5f, 1.7f, 0.6f, 2.9f, 50.2f },
    { Solid::BOX, 0.f, 8.7f, 1.7f, 0.2f, 3.3f, 50.2f },
    { Solid::BOX, -2.5f, 8.5f, 1.7f, 0.6f, 2.9f, 50.2f },
    { Solid::BOX, 0.f, 12.371f, 17.33f, 65.4f, 5.8f, 1.6f },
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
inline const Of steel_guitar_of[] = { Of::MAPLE, Of::MAPLE, Of::ROSEWOOD, Of::BONE, Of::EBONY, Of::EBONY, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRUCE, Of::MAPLE, Of::NICKEL_SILVER, Of::CELLULOID, Of::BEECH };
inline const Solid steel_guitar_parts[] = {
    { Solid::BOX, 26.7f, 0.f, 0.f, 48.6f, 39.4f, 10.2f },
    { Solid::BOX, -13.05f, 0.f, 7.f, 30.9f, 5.f, 3.6f },
    { Solid::BOX, -5.8f, 0.f, 10.5f, 45.f, 5.2f, 0.6f },
    { Solid::BOX, -28.3f, 0.f, 10.95f, 0.5f, 4.8f, 0.7f },
    { Solid::BOX, 36.7f, 0.f, 10.1193f, 2.f, 8.f, 1.8807f },
    { Solid::BOX, 38.7f, 0.f, 10.08557f, 2.f, 8.f, 1.51443f },
    { Solid::BOX, 5.2f, -2.368f, 11.5f, 67.2f, 1.384f, 0.6f },
    { Solid::BOX, 5.2f, -1.4208f, 11.5f, 67.2f, 0.9104f, 0.6f },
    { Solid::BOX, 5.2f, -0.4736f, 11.5f, 67.2f, 0.4368f, 0.6f },
    { Solid::BOX, 5.2f, 0.4736f, 11.5f, 67.2f, 0.4368f, 0.6f },
    { Solid::BOX, 5.2f, 1.4208f, 11.5f, 67.2f, 0.9104f, 0.6f },
    { Solid::BOX, 5.2f, 2.368f, 11.5f, 67.2f, 1.384f, 0.6f },
    { Solid::BOX, 22.3f, 0.f, 10.f, 11.7f, 11.7f, 0.4f },
    { Solid::BOX, -39.65f, 0.f, 9.5f, 22.7f, 10.8f, 3.2f },
    { Solid::BOX, -5.55f, 0.f, 11.1f, 45.5f, 5.f, 0.2f },
    { Solid::BOX, 26.3f, -3.f, 11.84f, 1.8f, 0.1f, 2.7f },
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
    { Solid::BOX, -42.f, 31.f, 90.3f, 3.8f, 35.8f, 3.8f },
    { Solid::BOX, -14.f, 31.f, 90.3f, 3.8f, 35.8f, 3.8f },
    { Solid::BOX, 14.f, 31.f, 90.3f, 3.8f, 35.8f, 3.8f },
    { Solid::BOX, 42.f, 31.f, 90.3f, 3.8f, 35.8f, 3.8f },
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
    { Solid::BOX, 0.f, 0.f, 2.f, 1.6f, 1.6f, 32.f },
    { Solid::BOX, 16.f, 0.f, 33.3f, 33.4f, 1.4f, 1.4f },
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
inline const Of trumpet_of[] = { Of::WALNUT, Of::IRON, Of::RUBBER, Of::BRASS, Of::IRON, Of::IRON, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::WALNUT, Of::BRASS, Of::NICKEL_SILVER, Of::NICKEL_SILVER, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS };
inline const Solid trumpet_parts[] = {
    { Solid::BOX, -8.f, 0.f, 0.f, 42.5f, 19.6f, 1.8f },
    { Solid::BOX, -26.f, 2.6f, 1.8f, 3.4f, 3.4f, 31.31626f },
    { Solid::BOX, -25.7f, 2.6f, 30.71626f, 7.f, 4.8f, 4.8f },
    { Solid::BOX, -19.3685f, 2.6f, 31.75726f, 6.263f, 2.718f, 2.718f },
    { Solid::BOX, -1.5f, -5.5f, 1.8f, 3.4f, 3.4f, 37.95f },
    { Solid::BOX, -1.5f, -2.25f, 39.05f, 8.1f, 8.f, 1.4f },
    { Solid::BOX, -3.9f, 0.f, 19.25f, 2.2f, 2.2f, 20.5f },
    { Solid::BOX, -7.67526f, 0.915f, 22.15f, 9.05052f, 3.33f, 4.7f },
    { Solid::BOX, -1.5f, 0.f, 19.25f, 2.2f, 2.2f, 20.5f },
    { Solid::BOX, -1.5f, 1.80069f, 22.35f, 1.5f, 5.10139f, 4.3f },
    { Solid::BOX, 0.9f, 0.f, 19.25f, 2.2f, 2.2f, 20.5f },
    { Solid::BOX, 7.14501f, 0.915f, 22.15f, 13.99002f, 3.33f, 4.7f },
    { Solid::BOX, -1.5f, -2.5f, 17.85f, 8.f, 8.f, 1.4f },
    { Solid::BOX, 0.3315f, 2.6f, 32.36626f, 33.137f, 1.5f, 1.5f },
    { Solid::BOX, -8.1f, 0.f, 24.5f, 0.5f, 5.2f, 8.61626f },
    { Solid::BOX, 5.1f, 0.f, 24.5f, 0.5f, 5.2f, 8.61626f },
    { Solid::BOX, 19.15f, 1.3f, 22.9f, 6.5f, 4.6f, 11.21626f },
    { Solid::BOX, 8.9f, 0.f, 23.75f, 16.f, 1.5f, 1.5f },
    { Solid::BOX, -12.45f, -1.3f, 23.8675f, 18.365f, 3.865f, 9.88126f },
    { Solid::BOX, 6.96283f, -2.6f, 26.91626f, 46.92567f, 12.4f, 12.4f },
};
inline const Of tuba_of[] = { Of::WALNUT, Of::IRON, Of::RUBBER, Of::BRASS, Of::BRASS, Of::IRON, Of::IRON, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::BRASS, Of::IRON, Of::BRASS, Of::BRASS };
inline const Solid tuba_parts[] = {
    { Solid::BOX, 3.65f, -4.5f, 0.f, 81.3f, 46.6f, 1.8f },
    { Solid::BOX, -34.5f, 0.f, 1.8f, 3.4f, 3.4f, 67.2f },
    { Solid::BOX, -34.2f, 0.f, 66.6f, 7.f, 4.8f, 4.8f },
    { Solid::BOX, -26.25f, 0.f, 66.5f, 9.5f, 5.f, 5.f },
    { Solid::BOX, -18.75f, 0.f, 67.97f, 7.56f, 2.06f, 2.06f },
    { Solid::BOX, -10.3f, -9.5f, 1.8f, 3.4f, 3.4f, 84.95f },
    { Solid::BOX, -10.3f, -4.25f, 86.05f, 14.7f, 12.f, 1.4f },
    { Solid::BOX, -16.f, 0.f, 61.25f, 3.3f, 3.3f, 25.5f },
    { Solid::BOX, -17.5288f, 1.84f, 34.34563f, 5.1176f, 5.74f, 34.24197f },
    { Solid::BOX, -12.2f, 0.f, 61.25f, 3.3f, 3.3f, 25.5f },
    { Solid::BOX, -13.7288f, 2.99f, 53.97013f, 5.1176f, 8.04f, 14.61747f },
    { Solid::BOX, -8.4f, 0.f, 61.25f, 3.3f, 3.3f, 25.5f },
    { Solid::BOX, -6.8712f, 4.14f, 20.59063f, 5.1176f, 10.34f, 47.99697f },
    { Solid::BOX, -4.6f, 0.f, 61.25f, 3.3f, 3.3f, 25.5f },
    { Solid::BOX, -0.0136f, 5.29f, 24.79285f, 11.2328f, 12.64f, 43.79475f },
    { Solid::BOX, -1.4f, -2.25f, 7.91381f, 48.14f, 7.84f, 65.95619f },
    { Solid::BOX, -1.4f, -4.5f, 1.8f, 3.4f, 3.4f, 7.78381f },
    { Solid::BOX, 21.f, -4.5f, 31.98381f, 43.f, 43.f, 79.f },
};
inline const Of tuner_of[] = { Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL, Of::SPRING_STEEL };
inline const Solid tuner_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 6.f, 1.8f, 120.f },
    { Solid::BOX, 0.f, -11.f, 5.4f, 4.f, 13.6f, 4.f },
    { Solid::BOX, -3.f, -16.4f, 6.f, 8.6f, 2.8f, 124.f },
    { Solid::BOX, -4.2f, 0.f, 36.f, 12.4f, 32.f, 94.f },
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
inline const Of viola_of[] = { Of::MAPLE, Of::MAPLE, Of::SPRUCE, Of::SPRUCE, Of::MAPLE, Of::EBONY, Of::MAPLE, Of::MAPLE, Of::EBONY, Of::EBONY, Of::GUT, Of::GUT, Of::GUT, Of::SPRING_STEEL, Of::MAPLE, Of::BEECH };
inline const Solid viola_parts[] = {
    { Solid::BOX, 13.75f, 0.f, 1.6f, 41.f, 23.7f, 3.8f },
    { Solid::BOX, 13.75f, 0.f, 0.f, 41.f, 23.7f, 1.6f },
    { Solid::BOX, 16.406f, 1.74933f, 0.f, 0.60133f, 0.60133f, 7.06492f },
    { Solid::BOX, 13.75f, 0.f, 5.236f, 41.f, 23.7f, 2.028f },
    { Solid::BOX, -13.206f, 0.f, 2.63067f, 17.568f, 3.9f, 3.93095f },
    { Solid::BOX, -6.5f, 0.f, 4.63567f, 31.f, 4.5f, 4.74225f },
    { Solid::BOX, -28.f, 0.f, 2.f, 12.5f, 6.3f, 4.68f },
    { Solid::BOX, 15.75f, 0.f, 6.76808f, 0.7f, 4.6f, 4.29f },
    { Solid::BOX, 28.15f, 0.f, 3.5f, 12.2f, 4.2f, 6.06763f },
    { Solid::BOX, 30.5f, 4.265f, 0.7f, 7.9f, 9.97f, 8.12f },
    { Solid::BOX, 0.232f, -1.33188f, 5.5f, 44.164f, 1.12425f, 5.42408f },
    { Solid::BOX, 0.232f, -0.44396f, 5.5f, 44.164f, 0.50808f, 5.56274f },
    { Solid::BOX, 0.232f, 0.44396f, 5.5f, 44.164f, 0.50808f, 5.56274f },
    { Solid::BOX, 0.232f, 1.33188f, 5.5f, 44.164f, 1.12425f, 5.42408f },
    { Solid::BOX, 12.375f, 0.f, 10.0801f, 1.6f, 75.9f, 4.f },
};
inline const Of violin_of[] = { Of::MAPLE, Of::MAPLE, Of::EBONY, Of::EBONY, Of::MAPLE, Of::EBONY, Of::GUT, Of::GUT, Of::GUT, Of::SPRING_STEEL, Of::MAPLE, Of::MAPLE, Of::BEECH };
inline const Solid violin_parts[] = {
    { Solid::BOX, 12.f, 0.f, 0.f, 35.5f, 20.5f, 5.8f },
    { Solid::BOX, -8.5f, 0.f, 4.4f, 21.f, 3.f, 2.4f },
    { Solid::BOX, -6.f, 0.f, 6.75f, 26.f, 3.6f, 0.9f },
    { Solid::BOX, -19.f, 0.f, 7.2f, 0.5f, 3.1f, 0.6f },
    { Solid::BOX, 13.8f, 0.f, 5.8f, 0.5f, 4.5f, 3.3f },
    { Solid::BOX, 25.1f, 0.f, 5.5f, 9.f, 4.2f, 1.4f },
    { Solid::BOX, 3.05f, -1.406f, 6.8f, 44.3f, 0.718f, 2.4f },
    { Solid::BOX, 3.05f, -0.46867f, 6.8f, 44.3f, 0.37267f, 2.4f },
    { Solid::BOX, 3.05f, 0.46867f, 6.8f, 44.3f, 0.37267f, 2.4f },
    { Solid::BOX, 3.05f, 1.406f, 6.8f, 44.3f, 0.718f, 2.4f },
    { Solid::BOX, -24.375f, 0.f, 5.8f, 10.75f, 5.6f, 3.4f },
    { Solid::BOX, 10.192f, 0.f, 8.6f, 1.4f, 74.9f, 3.f },
};
inline const Of wood_hoop_snare_of[] = { Of::BEECH, Of::MAPLE_PLY, Of::CALFSKIN, Of::MAPLE, Of::BEECH };
inline const Solid wood_hoop_snare_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 28.f, 28.f, 2.f },
    { Solid::BOX, 0.f, 0.f, 2.f, 38.8f, 38.8f, 14.f },
    { Solid::BOX, 0.f, 0.f, 16.f, 35.6f, 35.6f, 0.08f },
    { Solid::BOX, 0.f, 16.f, 21.08f, 1.4f, 33.4f, 1.4f },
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
    enum { WRECKHORN };
    inline const Part wreckhorn[] = {
        { { Solid::BOX, -26.f, 2.6f, 1.8f, 3.4f, 3.4f, 31.31626f }, Of::IRON },
        { { Solid::BOX, -25.7f, 2.6f, 30.71626f, 7.f, 4.8f, 4.8f }, Of::RUBBER },
        { { Solid::BOX, -40.31f, 2.6f, 1.8f, 3.4f, 3.4f, 25.46626f }, Of::IRON },
        { { Solid::BOX, -38.75f, 2.6f, 26.61626f, 19.5f, 13.f, 13.f }, Of::LEATHER },
        { { Solid::BOX, -39.53f, 2.6f, 37.34126f, 6.2634f, 1.9734f, 73.6f }, Of::BRASS },
        { { Solid::BOX, -19.3685f, 2.6f, 31.75726f, 6.263f, 2.718f, 2.718f }, Of::BRASS },
        { { Solid::BOX, -1.5f, -5.5f, 1.8f, 3.4f, 3.4f, 37.95f }, Of::IRON },
        { { Solid::BOX, -1.5f, -2.25f, 39.05f, 8.1f, 8.f, 1.4f }, Of::IRON },
        { { Solid::BOX, -3.9f, 0.f, 19.25f, 2.2f, 2.2f, 20.5f }, Of::BRASS },
        { { Solid::BOX, -7.67526f, 0.915f, 22.15f, 9.05052f, 3.33f, 4.7f }, Of::BRASS },
        { { Solid::BOX, -1.5f, 0.f, 19.25f, 2.2f, 2.2f, 20.5f }, Of::BRASS },
        { { Solid::BOX, -1.5f, 1.80069f, 22.35f, 1.5f, 5.10139f, 4.3f }, Of::BRASS },
        { { Solid::BOX, 0.9f, 0.f, 19.25f, 2.2f, 2.2f, 20.5f }, Of::BRASS },
        { { Solid::BOX, 7.14501f, 0.915f, 22.15f, 13.99002f, 3.33f, 4.7f }, Of::BRASS },
        { { Solid::BOX, -1.5f, -2.5f, 17.85f, 8.f, 8.f, 1.4f }, Of::WALNUT },
        { { Solid::BOX, 0.3315f, 2.6f, 32.36626f, 33.137f, 1.5f, 1.5f }, Of::BRASS },
        { { Solid::BOX, -8.1f, 0.f, 24.5f, 0.5f, 5.2f, 8.61626f }, Of::NICKEL_SILVER },
        { { Solid::BOX, 5.1f, 0.f, 24.5f, 0.5f, 5.2f, 8.61626f }, Of::NICKEL_SILVER },
        { { Solid::BOX, 19.15f, 1.3f, 22.9f, 6.5f, 4.6f, 11.21626f }, Of::BRASS },
        { { Solid::BOX, 8.9f, 0.f, 23.75f, 16.f, 1.5f, 1.5f }, Of::BRASS },
        { { Solid::BOX, -12.45f, -1.3f, 23.8675f, 18.365f, 3.865f, 9.88126f }, Of::BRASS },
        { { Solid::BOX, 6.96283f, -2.6f, 26.91626f, 46.92567f, 12.4f, 12.4f }, Of::BRASS },
    };
    inline const Form LIST[] = {
        { "wreckhorn", wreckhorn, 22, 0, nullptr, 0, 0x7ffffeull, false },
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
namespace bass_viol {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, 23.5f, 0.f, 0.f, 69.f, 39.5f, 0.2f }, Of::MAPLE },
        { { Solid::BOX, 29.104f, 2.944f, 0.f, 1.012f, 1.012f, 14.41906f }, Of::SPRUCE },
        { { Solid::BOX, 23.5f, 0.f, 11.724f, 69.f, 39.5f, 3.052f }, Of::SPRUCE },
        { { Solid::BOX, -23.86f, 0.f, 6.1f, 33.024f, 7.8f, 8.92558f }, Of::MAPLE },
        { { Solid::BOX, -14.65f, 0.f, 7.576f, 51.4f, 8.2f, 11.61568f }, Of::ROSEWOOD },
        { { Solid::BOX, -49.f, 0.f, 6.8f, 18.f, 9.45f, 7.02f }, Of::MAPLE },
        { { Solid::BOX, 28.f, 0.f, 13.77571f, 1.4f, 10.4f, 9.24f }, Of::MAPLE },
        { { Solid::BOX, 48.4f, 0.f, 6.1f, 19.2f, 8.3f, 12.01755f }, Of::ROSEWOOD },
        { { Solid::BOX, -0.462f, -2.7265f, 12.074f, 79.328f, 1.871f, 10.56371f }, Of::GUT },
        { { Solid::BOX, -0.462f, -1.6359f, 12.1f, 79.276f, 1.1714f, 10.72675f }, Of::GUT },
        { { Solid::BOX, -0.462f, -0.5453f, 12.1f, 79.276f, 0.5238f, 10.83427f }, Of::GUT },
        { { Solid::BOX, -0.462f, 0.5453f, 12.1f, 79.276f, 0.5238f, 10.83427f }, Of::GUT },
        { { Solid::BOX, -0.462f, 1.6359f, 12.1f, 79.276f, 1.1714f, 10.72675f }, Of::GUT },
        { { Solid::BOX, -0.462f, 2.7265f, 12.1f, 79.276f, 1.819f, 10.51171f }, Of::GUT },
        { { Solid::BOX, 21.88f, 0.f, 21.47719f, 1.6f, 72.f, 4.f }, Of::MAPLE },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 15, 0, nullptr, 0, 0xfffeull, false },
    };
}
namespace bassoon {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, 0.f, 0.f, 2.f, 12.4f, 3.78866f, 6.2f }, Of::MAPLE },
        { { Solid::BOX, -3.4f, 0.f, 8.2f, 3.83727f, 3.83727f, 84.51858f }, Of::MAPLE },
        { { Solid::BOX, 3.4f, 0.f, 8.2f, 5.8f, 5.8f, 127.8f }, Of::MAPLE },
        { { Solid::BOX, -16.76474f, 0.f, 91.96858f, 28.22948f, 1.5f, 12.39248f }, Of::NICKEL_SILVER },
        { { Solid::BOX, -3.4f, 1.9815f, 18.71858f, 2.f, 2.91102f, 61.4f }, Of::NICKEL_SILVER },
        { { Solid::BOX, -4.42641f, -0.38496f, 28.11858f, 4.05282f, 5.14031f, 62.f }, Of::NICKEL_SILVER },
        { { Solid::BOX, 0.09002f, 1.46264f, 14.71858f, 13.25017f, 2.95993f, 56.25284f }, Of::NICKEL_SILVER },
        { { Solid::BOX, 5.66629f, 1.90165f, 80.71429f, 2.52572f, 2.44113f, 29.68571f }, Of::NICKEL_SILVER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 8, 0, nullptr, 0, 0x1feull, false },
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
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, 0.f, 0.f, 65.f, 35.6f, 35.6f, 2.6f }, Of::BRONZE },
        { { Solid::BOX, 0.f, 16.f, 72.6f, 1.4f, 33.4f, 1.4f }, Of::MAPLE },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 2, 0, nullptr, 0, 0x6ull, false },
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
    enum { WRECKHORN };
    inline const Part wreckhorn[] = {
        { { Solid::BOX, -35.5f, 0.f, 1.8f, 3.4f, 3.4f, 29.2f }, Of::IRON },
        { { Solid::BOX, -35.2f, 0.f, 28.6f, 7.f, 4.8f, 4.8f }, Of::RUBBER },
        { { Solid::BOX, -30.35f, 0.f, 30.f, 3.3f, 2.f, 2.f }, Of::WALNUT },
        { { Solid::BOX, -6.5163f, 0.5f, 20.34038f, 46.7674f, 3.4f, 11.85962f }, Of::WALNUT },
        { { Solid::BOX, 15.6674f, 0.f, 1.8f, 3.4f, 3.4f, 19.74038f }, Of::IRON },
        { { Solid::BOX, 19.77605f, 0.f, 16.68251f, 9.27781f, 2.6f, 6.04482f }, Of::WALNUT },
    };
    inline const Form LIST[] = {
        { "wreckhorn", wreckhorn, 6, 0, nullptr, 0, 0x7eull, false },
    };
}
namespace crash {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, 0.f, 0.f, 65.f, 40.6f, 40.6f, 2.6f }, Of::BRONZE },
        { { Solid::BOX, 0.f, 16.f, 72.6f, 1.4f, 33.4f, 1.4f }, Of::MAPLE },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 2, 0, nullptr, 0, 0x6ull, false },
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
namespace erhu {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, 0.f, 0.f, 1.672f, 7.62102f, 13.f, 8.8f }, Of::EBONY },
        { { Solid::BOX, 0.f, -6.2f, 1.672f, 7.62102f, 0.6f, 8.8f }, Of::EBONY },
        { { Solid::BOX, 0.f, 6.5f, 1.672f, 7.62102f, 0.2f, 8.8f }, Of::CALFSKIN },
        { { Solid::BOX, 0.f, 0.375f, 0.1f, 2.2f, 6.f, 79.f }, Of::EBONY },
        { { Solid::BOX, 0.f, -0.675f, 44.672f, 2.8f, 16.3f, 25.428f }, Of::EBONY },
        { { Solid::BOX, 0.f, -0.675f, 44.672f, 2.8f, 16.3f, 16.728f }, Of::EBONY },
        { { Solid::BOX, 0.f, 3.6875f, 45.372f, 0.7f, 2.825f, 1.4f }, Of::YARN },
        { { Solid::BOX, 0.f, 7.2f, 5.472f, 1.2f, 2.f, 1.2f }, Of::MAPLE },
        { { Solid::BOX, 0.f, 6.9f, 0.572f, 0.8f, 0.8f, 0.8f }, Of::BONE },
        { { Solid::BOX, 0.f, 6.35f, 0.872f, 0.2f, 2.7f, 45.3f }, Of::SPRING_STEEL },
        { { Solid::BOX, -0.15f, 6.65f, 0.872f, 0.5f, 3.3f, 45.3f }, Of::SPRING_STEEL },
        { { Solid::BOX, 0.f, 9.048f, 8.872f, 77.4f, 4.f, 1.6f }, Of::CANE },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 12, 0, nullptr, 0, 0x1ffeull, false },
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
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, 12.1f, 0.f, 0.f, 35.5f, 20.6f, 1.4f }, Of::MAPLE },
        { { Solid::BOX, 14.418f, 1.51467f, 0.f, 0.52067f, 0.52067f, 5.96855f }, Of::SPRUCE },
        { { Solid::BOX, 12.1f, 0.f, 4.358f, 35.5f, 20.6f, 1.784f }, Of::SPRUCE },
        { { Solid::BOX, -11.554f, 0.f, 2.33733f, 15.576f, 3.4f, 3.15135f }, Of::MAPLE },
        { { Solid::BOX, -5.65f, 0.f, 3.94533f, 27.5f, 4.2f, 3.83877f }, Of::EBONY },
        { { Solid::BOX, -24.5f, 0.f, 1.4f, 10.7f, 5.95f, 4.42f }, Of::MAPLE },
        { { Solid::BOX, 13.85f, 0.f, 5.73405f, 0.7f, 4.2f, 3.41f }, Of::MAPLE },
        { { Solid::BOX, 24.625f, 0.f, 2.95f, 10.45f, 3.9f, 5.54773f }, Of::EBONY },
        { { Solid::BOX, 26.475f, 3.51f, 0.7f, 7.15f, 8.98f, 6.53f }, Of::EBONY },
        { { Solid::BOX, 0.196f, -1.245f, 4.7f, 38.892f, 0.986f, 4.41385f }, Of::SPRING_STEEL },
        { { Solid::BOX, 0.196f, -0.415f, 4.7f, 38.892f, 0.462f, 4.47447f }, Of::SPRING_STEEL },
        { { Solid::BOX, 0.196f, 0.415f, 4.7f, 38.892f, 0.462f, 4.47447f }, Of::SPRING_STEEL },
        { { Solid::BOX, 0.196f, 1.245f, 4.7f, 38.892f, 0.986f, 4.41385f }, Of::SPRING_STEEL },
        { { Solid::BOX, 10.88f, 0.f, 8.28977f, 1.6f, 75.4f, 4.f }, Of::MAPLE },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 14, 0, nullptr, 0, 0x7ffeull, false },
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
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, 0.f, 0.f, 2.f, 42.32f, 42.32f, 40.6f }, Of::MAPLE_PLY },
        { { Solid::BOX, 0.f, 0.f, 42.6f, 40.6f, 40.6f, 0.05f }, Of::CALFSKIN },
        { { Solid::BOX, 0.f, 16.f, 47.65f, 1.4f, 33.4f, 1.4f }, Of::MAPLE },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 3, 0, nullptr, 0, 0xeull, false },
    };
}
namespace flugelhorn {
    enum { WRECKHORN };
    inline const Part wreckhorn[] = {
        { { Solid::BOX, -26.f, 4.9f, 1.8f, 3.4f, 3.4f, 34.52497f }, Of::IRON },
        { { Solid::BOX, -25.7f, 4.9f, 33.92497f, 7.f, 4.8f, 4.8f }, Of::RUBBER },
        { { Solid::BOX, -19.3685f, 4.9f, 34.96597f, 6.263f, 2.718f, 2.718f }, Of::BRASS },
        { { Solid::BOX, -1.5f, -5.5f, 1.8f, 3.4f, 3.4f, 37.95f }, Of::IRON },
        { { Solid::BOX, -1.5f, -2.25f, 39.05f, 8.1f, 8.f, 1.4f }, Of::IRON },
        { { Solid::BOX, -3.9f, 0.f, 19.25f, 2.2f, 2.2f, 20.5f }, Of::BRASS },
        { { Solid::BOX, -7.67526f, 0.915f, 22.15f, 9.05052f, 3.33f, 4.7f }, Of::BRASS },
        { { Solid::BOX, -1.5f, 0.f, 19.25f, 2.2f, 2.2f, 20.5f }, Of::BRASS },
        { { Solid::BOX, -1.5f, 1.80069f, 22.35f, 1.5f, 5.10139f, 4.3f }, Of::BRASS },
        { { Solid::BOX, 0.9f, 0.f, 19.25f, 2.2f, 2.2f, 20.5f }, Of::BRASS },
        { { Solid::BOX, 7.14501f, 0.915f, 22.15f, 13.99002f, 3.33f, 4.7f }, Of::BRASS },
        { { Solid::BOX, -1.5f, -2.5f, 17.85f, 8.f, 8.f, 1.4f }, Of::WALNUT },
        { { Solid::BOX, -1.1185f, 4.9f, 35.57497f, 30.237f, 1.5f, 1.5f }, Of::BRASS },
        { { Solid::BOX, -8.1f, 0.f, 24.5f, 0.5f, 9.8f, 11.82497f }, Of::NICKEL_SILVER },
        { { Solid::BOX, 5.1f, 0.f, 24.5f, 0.5f, 9.8f, 11.82497f }, Of::NICKEL_SILVER },
        { { Solid::BOX, 17.2f, 2.45f, 22.9f, 8.4f, 6.9f, 14.42497f }, Of::BRASS },
        { { Solid::BOX, 7.45f, 0.f, 23.75f, 13.1f, 1.5f, 1.5f }, Of::BRASS },
        { { Solid::BOX, -13.4f, -2.45f, 23.925f, 20.15f, 6.05f, 12.97497f }, Of::BRASS },
        { { Solid::BOX, 3.89381f, -4.9f, 28.72497f, 40.78761f, 15.2f, 15.2f }, Of::BRASS },
    };
    inline const Form LIST[] = {
        { "wreckhorn", wreckhorn, 19, 0, nullptr, 0, 0xffffeull, false },
    };
}
namespace flute {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, -21.f, 0.f, 1.2f, 1.2f, 1.8f, 3.5f }, Of::BEECH },
        { { Solid::BOX, 21.f, 0.f, 1.2f, 1.2f, 1.8f, 3.5f }, Of::BEECH },
        { { Solid::BOX, 0.f, 0.f, 4.6f, 67.f, 2.18f, 2.18f }, Of::SILVER },
        { { Solid::BOX, -33.1f, 0.f, 4.42676f, 0.8f, 2.52648f, 2.52648f }, Of::SILVER },
        { { Solid::BOX, -28.5f, 1.09f, 4.34f, 1.2f, 0.1f, 2.7f }, Of::SILVER },
        { { Solid::BOX, 1.55f, 1.44f, 4.69f, 23.9f, 2.5f, 2.f }, Of::NICKEL_SILVER },
        { { Solid::BOX, 4.3f, 0.87379f, 3.22642f, 38.4f, 2.55758f, 4.69957f }, Of::NICKEL_SILVER },
        { { Solid::BOX, 3.8f, 0.72f, 3.22642f, 3.4f, 2.25f, 2.43301f }, Of::NICKEL_SILVER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 8, 0, nullptr, 0, 0x1feull, false },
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
    enum { WRECKHORN };
    inline const Part wreckhorn[] = {
        { { Solid::BOX, -29.5f, 0.f, 1.8f, 3.4f, 3.4f, 47.2f }, Of::IRON },
        { { Solid::BOX, -29.2f, 0.f, 46.6f, 7.f, 4.8f, 4.8f }, Of::RUBBER },
        { { Solid::BOX, -22.8685f, 0.f, 47.641f, 6.263f, 2.718f, 2.718f }, Of::BRASS },
        { { Solid::BOX, -11.8685f, 0.f, 48.355f, 17.027f, 1.29f, 1.29f }, Of::BRASS },
        { { Solid::BOX, -4.f, 2.5f, 47.8f, 2.2f, 7.8f, 6.8f }, Of::BRASS },
        { { Solid::BOX, -4.9282f, 1.2f, 26.12931f, 3.1464f, 3.69f, 23.51569f }, Of::BRASS },
        { { Solid::BOX, -1.6f, 2.5f, 47.8f, 2.2f, 7.8f, 6.8f }, Of::BRASS },
        { { Solid::BOX, -2.5282f, 1.95f, 39.28431f, 3.1464f, 5.19f, 10.36069f }, Of::BRASS },
        { { Solid::BOX, 0.8f, 2.5f, 47.8f, 2.2f, 7.8f, 6.8f }, Of::BRASS },
        { { Solid::BOX, 3.5846f, 2.7f, 32.31207f, 6.8592f, 6.69f, 17.33293f }, Of::BRASS },
        { { Solid::BOX, 3.2f, 2.5f, 47.8f, 2.2f, 7.8f, 6.8f }, Of::BRASS },
        { { Solid::BOX, -5.33153f, -3.28846f, 31.1554f, 18.35305f, 7.86691f, 18.4896f }, Of::BRASS },
        { { Solid::BOX, -0.8f, -6.f, 21.18043f, 28.46457f, 13.29f, 28.46457f }, Of::BRASS },
        { { Solid::BOX, -0.8f, -12.f, 1.8f, 3.4f, 3.4f, 20.02543f }, Of::IRON },
        { { Solid::BOX, 13.7f, -12.f, 6.32543f, 29.f, 31.f, 31.f }, Of::BRASS },
    };
    inline const Form LIST[] = {
        { "wreckhorn", wreckhorn, 15, 0, nullptr, 0, 0xfffeull, false },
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
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, 0.f, 0.f, 65.f, 50.8f, 50.8f, 2.6f }, Of::BRONZE },
        { { Solid::BOX, 0.f, 16.f, 72.6f, 1.4f, 33.4f, 1.4f }, Of::MAPLE },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 2, 0, nullptr, 0, 0x6ull, false },
    };
}
namespace jazz_snare {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, 0.f, 0.f, 2.f, 37.32f, 37.32f, 14.f }, Of::MAPLE_PLY },
        { { Solid::BOX, 0.f, 0.f, 16.f, 35.6f, 35.6f, 0.05f }, Of::CALFSKIN },
        { { Solid::BOX, 0.f, 16.f, 21.05f, 1.4f, 33.4f, 1.4f }, Of::MAPLE },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 3, 0, nullptr, 0, 0xeull, false },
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
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, 0.f, 0.f, 2.f, 32.2f, 32.2f, 22.86f }, Of::MAPLE_PLY },
        { { Solid::BOX, 0.f, 0.f, 24.86f, 30.48f, 30.48f, 0.05f }, Of::CALFSKIN },
        { { Solid::BOX, 0.f, 16.f, 29.91f, 1.4f, 33.4f, 1.4f }, Of::MAPLE },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 3, 0, nullptr, 0, 0xeull, false },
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
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, 0.f, 0.f, 2.f, 5.f, 5.f, 59.5f }, Of::GRENADILLA },
        { { Solid::BOX, 0.f, 0.f, 58.8f, 0.7f, 0.7f, 7.2f }, Of::CANE },
        { { Solid::BOX, 0.f, 1.56813f, 20.3f, 2.f, 2.73246f, 23.1f }, Of::NICKEL_SILVER },
        { { Solid::BOX, 0.78156f, -0.41179f, 34.2f, 3.56312f, 4.48582f, 18.2f }, Of::NICKEL_SILVER },
        { { Solid::BOX, -0.06251f, 0.77691f, 15.f, 5.40129f, 2.32116f, 19.f }, Of::NICKEL_SILVER },
        { { Solid::BOX, -1.70608f, 0.90714f, 8.f, 2.69586f, 2.37f, 6.9f }, Of::NICKEL_SILVER },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 6, 0, nullptr, 0, 0x7eull, false },
    };
}
namespace open_hat {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, 0.f, 0.f, 65.f, 35.6f, 35.6f, 2.6f }, Of::BRONZE },
        { { Solid::BOX, 0.f, 16.f, 72.6f, 1.4f, 33.4f, 1.4f }, Of::MAPLE },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 2, 0, nullptr, 0, 0x6ull, false },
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
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, -13.5f, 0.f, 1.7f, 32.f, 5.f, 2.8f }, Of::MAPLE },
        { { Solid::BOX, -29.f, 0.f, 4.5f, 0.5f, 5.f, 0.8f }, Of::BONE },
        { { Solid::BOX, 36.f, 0.f, 4.63651f, 2.f, 8.3f, 0.96349f }, Of::BRASS },
        { { Solid::BOX, 41.f, 0.f, 4.57968f, 2.f, 8.3f, 0.62032f }, Of::BRASS },
        { { Solid::BOX, 6.f, -2.4605f, 5.1f, 70.2f, 1.421f, 0.6f }, Of::SPRING_STEEL },
        { { Solid::BOX, 6.f, -1.4763f, 5.1f, 70.2f, 0.9326f, 0.6f }, Of::SPRING_STEEL },
        { { Solid::BOX, 6.f, -0.4921f, 5.1f, 70.2f, 0.4442f, 0.6f }, Of::SPRING_STEEL },
        { { Solid::BOX, 6.f, 0.4921f, 5.1f, 70.2f, 0.4442f, 0.6f }, Of::SPRING_STEEL },
        { { Solid::BOX, 6.f, 1.4763f, 5.1f, 70.2f, 0.9326f, 0.6f }, Of::SPRING_STEEL },
        { { Solid::BOX, 6.f, 2.4605f, 5.1f, 70.2f, 1.421f, 0.6f }, Of::SPRING_STEEL },
        { { Solid::BOX, -38.f, 0.f, 3.1f, 18.f, 10.8f, 3.2f }, Of::MAPLE },
        { { Solid::BOX, -6.25f, 0.f, 4.7f, 45.5f, 5.f, 0.2f }, Of::NICKEL_SILVER },
        { { Solid::BOX, 25.6f, -3.f, 5.54f, 1.8f, 0.1f, 2.7f }, Of::CELLULOID },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 13, 0, nullptr, 0, 0x3ffeull, false },
    };
}
namespace paired_disc {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, 0.f, 0.f, 65.f, 38.f, 38.f, 2.6f }, Of::SPRING_STEEL },
        { { Solid::BOX, 0.f, 16.f, 72.6f, 1.4f, 33.4f, 1.4f }, Of::MAPLE },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 2, 0, nullptr, 0, 0x6ull, false },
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
        { { Solid::BOX, 14.1f, 0.f, 1.f, 114.f, 55.f, 140.f }, Of::SPRUCE },
        { { Solid::BOX, 14.1f, 0.f, 1.f, 114.f, 55.f, 140.f }, Of::MAPLE },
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
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, -28.125f, 0.f, 16.9f, 28.f, 5.f, 6.4f }, Of::MAPLE },
        { { Solid::BOX, -12.625f, 0.f, 23.3f, 59.f, 5.2f, 1.4f }, Of::ROSEWOOD },
        { { Solid::BOX, -42.125f, 0.f, 24.55f, 0.5f, 4.8f, 0.7f }, Of::BONE },
        { { Solid::BOX, 26.875f, 0.f, 20.1296f, 2.f, 9.f, 8.5704f }, Of::MAPLE },
        { { Solid::BOX, 47.375f, 0.f, 18.76812f, 18.f, 8.f, 3.28188f }, Of::EBONY },
        { { Solid::BOX, 2.625f, -2.553f, 21.95f, 89.7f, 1.754f, 6.85f }, Of::SPRING_STEEL },
        { { Solid::BOX, 2.625f, -1.5318f, 21.95f, 89.7f, 1.1324f, 6.85f }, Of::SPRING_STEEL },
        { { Solid::BOX, 2.625f, -0.5106f, 21.95f, 89.7f, 0.5108f, 6.85f }, Of::SPRING_STEEL },
        { { Solid::BOX, 2.625f, 0.5106f, 21.95f, 89.7f, 0.5108f, 6.85f }, Of::SPRING_STEEL },
        { { Solid::BOX, 2.625f, 1.5318f, 21.95f, 89.7f, 1.1324f, 6.85f }, Of::SPRING_STEEL },
        { { Solid::BOX, 2.625f, 2.553f, 21.95f, 89.7f, 1.754f, 6.85f }, Of::SPRING_STEEL },
        { { Solid::BOX, -50.625f, 0.f, 21.7f, 17.f, 5.6f, 6.4f }, Of::MAPLE },
        { { Solid::BOX, 15.835f, -3.f, 24.94f, 1.8f, 0.1f, 2.7f }, Of::CELLULOID },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 13, 0, nullptr, 0, 0x3ffeull, false },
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
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, 0.f, 0.f, 2.f, 37.32f, 37.32f, 16.5f }, Of::MAPLE_PLY },
        { { Solid::BOX, 0.f, 0.f, 18.5f, 35.6f, 35.6f, 0.05f }, Of::CALFSKIN },
        { { Solid::BOX, 0.f, 16.f, 23.55f, 1.4f, 33.4f, 1.4f }, Of::MAPLE },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 3, 0, nullptr, 0, 0xeull, false },
    };
}
namespace sarangi {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, 0.f, 6.35f, 0.6f, 18.3f, 0.2f, 26.4f }, Of::CALFSKIN },
        { { Solid::BOX, 0.f, 2.55f, 26.5f, 12.32f, 9.3f, 25.8f }, Of::CEDAR },
        { { Solid::BOX, 0.f, 2.55f, 51.2f, 11.5f, 9.8f, 13.4f }, Of::CEDAR },
        { { Solid::BOX, 0.f, 4.25f, 51.7f, 23.2f, 6.f, 11.3f }, Of::ROSEWOOD },
        { { Solid::BOX, 0.f, 4.25f, 51.7f, 23.2f, 6.f, 7.6f }, Of::ROSEWOOD },
        { { Solid::BOX, 0.f, 4.25f, 51.7f, 23.2f, 6.f, 3.9f }, Of::ROSEWOOD },
        { { Solid::BOX, 0.f, 8.3f, 13.6f, 13.9f, 3.9f, 2.4f }, Of::BONE },
        { { Solid::BOX, 0.f, 6.75f, 0.6f, 8.5f, 1.7f, 2.4f }, Of::ROSEWOOD },
        { { Solid::BOX, 0.f, 5.1f, 1.f, 15.8f, 6.7f, 50.1f }, Of::ROSEWOOD },
        { { Solid::BOX, 0.f, 5.1f, 1.f, 15.8f, 6.7f, 44.9f }, Of::ROSEWOOD },
        { { Solid::BOX, 0.f, 5.1f, 1.f, 15.8f, 6.7f, 39.7f }, Of::ROSEWOOD },
        { { Solid::BOX, 0.f, 5.1f, 1.f, 15.8f, 6.7f, 34.5f }, Of::ROSEWOOD },
        { { Solid::BOX, 2.35f, 5.1f, 1.f, 11.1f, 6.7f, 29.3f }, Of::ROSEWOOD },
        { { Solid::BOX, 2.5f, 8.5f, 1.7f, 0.6f, 2.9f, 50.2f }, Of::GUT },
        { { Solid::BOX, 0.f, 8.7f, 1.7f, 0.2f, 3.3f, 50.2f }, Of::GUT },
        { { Solid::BOX, -2.5f, 8.5f, 1.7f, 0.6f, 2.9f, 50.2f }, Of::GUT },
        { { Solid::BOX, 0.f, 12.371f, 17.33f, 65.4f, 5.8f, 1.6f }, Of::ROSEWOOD },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 17, 0, nullptr, 0, 0x3fffeull, false },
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
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, -13.05f, 0.f, 7.f, 30.9f, 5.f, 3.6f }, Of::MAPLE },
        { { Solid::BOX, -5.8f, 0.f, 10.5f, 45.f, 5.2f, 0.6f }, Of::ROSEWOOD },
        { { Solid::BOX, -28.3f, 0.f, 10.95f, 0.5f, 4.8f, 0.7f }, Of::BONE },
        { { Solid::BOX, 36.7f, 0.f, 10.1193f, 2.f, 8.f, 1.8807f }, Of::EBONY },
        { { Solid::BOX, 38.7f, 0.f, 10.08557f, 2.f, 8.f, 1.51443f }, Of::EBONY },
        { { Solid::BOX, 5.2f, -2.368f, 11.5f, 67.2f, 1.384f, 0.6f }, Of::SPRING_STEEL },
        { { Solid::BOX, 5.2f, -1.4208f, 11.5f, 67.2f, 0.9104f, 0.6f }, Of::SPRING_STEEL },
        { { Solid::BOX, 5.2f, -0.4736f, 11.5f, 67.2f, 0.4368f, 0.6f }, Of::SPRING_STEEL },
        { { Solid::BOX, 5.2f, 0.4736f, 11.5f, 67.2f, 0.4368f, 0.6f }, Of::SPRING_STEEL },
        { { Solid::BOX, 5.2f, 1.4208f, 11.5f, 67.2f, 0.9104f, 0.6f }, Of::SPRING_STEEL },
        { { Solid::BOX, 5.2f, 2.368f, 11.5f, 67.2f, 1.384f, 0.6f }, Of::SPRING_STEEL },
        { { Solid::BOX, 22.3f, 0.f, 10.f, 11.7f, 11.7f, 0.4f }, Of::SPRUCE },
        { { Solid::BOX, -39.65f, 0.f, 9.5f, 22.7f, 10.8f, 3.2f }, Of::MAPLE },
        { { Solid::BOX, -5.55f, 0.f, 11.1f, 45.5f, 5.f, 0.2f }, Of::NICKEL_SILVER },
        { { Solid::BOX, 26.3f, -3.f, 11.84f, 1.8f, 0.1f, 2.7f }, Of::CELLULOID },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 15, 0, nullptr, 0, 0xfffeull, false },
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
        { { Solid::BOX, -42.f, 31.f, 90.3f, 3.8f, 35.8f, 3.8f }, Of::MAPLE },
        { { Solid::BOX, -14.f, 31.f, 90.3f, 3.8f, 35.8f, 3.8f }, Of::MAPLE },
        { { Solid::BOX, 14.f, 31.f, 90.3f, 3.8f, 35.8f, 3.8f }, Of::MAPLE },
        { { Solid::BOX, 42.f, 31.f, 90.3f, 3.8f, 35.8f, 3.8f }, Of::MAPLE },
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
        { { Solid::BOX, 0.f, 0.f, 2.f, 1.6f, 1.6f, 32.f }, Of::IRON },
        { { Solid::BOX, 16.f, 0.f, 33.3f, 33.4f, 1.4f, 1.4f }, Of::MAPLE },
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
    enum { WRECKHORN };
    inline const Part wreckhorn[] = {
        { { Solid::BOX, -26.f, 2.6f, 1.8f, 3.4f, 3.4f, 31.31626f }, Of::IRON },
        { { Solid::BOX, -25.7f, 2.6f, 30.71626f, 7.f, 4.8f, 4.8f }, Of::RUBBER },
        { { Solid::BOX, -19.3685f, 2.6f, 31.75726f, 6.263f, 2.718f, 2.718f }, Of::BRASS },
        { { Solid::BOX, -1.5f, -5.5f, 1.8f, 3.4f, 3.4f, 37.95f }, Of::IRON },
        { { Solid::BOX, -1.5f, -2.25f, 39.05f, 8.1f, 8.f, 1.4f }, Of::IRON },
        { { Solid::BOX, -3.9f, 0.f, 19.25f, 2.2f, 2.2f, 20.5f }, Of::BRASS },
        { { Solid::BOX, -7.67526f, 0.915f, 22.15f, 9.05052f, 3.33f, 4.7f }, Of::BRASS },
        { { Solid::BOX, -1.5f, 0.f, 19.25f, 2.2f, 2.2f, 20.5f }, Of::BRASS },
        { { Solid::BOX, -1.5f, 1.80069f, 22.35f, 1.5f, 5.10139f, 4.3f }, Of::BRASS },
        { { Solid::BOX, 0.9f, 0.f, 19.25f, 2.2f, 2.2f, 20.5f }, Of::BRASS },
        { { Solid::BOX, 7.14501f, 0.915f, 22.15f, 13.99002f, 3.33f, 4.7f }, Of::BRASS },
        { { Solid::BOX, -1.5f, -2.5f, 17.85f, 8.f, 8.f, 1.4f }, Of::WALNUT },
        { { Solid::BOX, 0.3315f, 2.6f, 32.36626f, 33.137f, 1.5f, 1.5f }, Of::BRASS },
        { { Solid::BOX, -8.1f, 0.f, 24.5f, 0.5f, 5.2f, 8.61626f }, Of::NICKEL_SILVER },
        { { Solid::BOX, 5.1f, 0.f, 24.5f, 0.5f, 5.2f, 8.61626f }, Of::NICKEL_SILVER },
        { { Solid::BOX, 19.15f, 1.3f, 22.9f, 6.5f, 4.6f, 11.21626f }, Of::BRASS },
        { { Solid::BOX, 8.9f, 0.f, 23.75f, 16.f, 1.5f, 1.5f }, Of::BRASS },
        { { Solid::BOX, -12.45f, -1.3f, 23.8675f, 18.365f, 3.865f, 9.88126f }, Of::BRASS },
        { { Solid::BOX, 6.96283f, -2.6f, 26.91626f, 46.92567f, 12.4f, 12.4f }, Of::BRASS },
    };
    inline const Form LIST[] = {
        { "wreckhorn", wreckhorn, 19, 0, nullptr, 0, 0xffffeull, false },
    };
}
namespace tuba {
    enum { WRECKHORN };
    inline const Part wreckhorn[] = {
        { { Solid::BOX, -34.5f, 0.f, 1.8f, 3.4f, 3.4f, 67.2f }, Of::IRON },
        { { Solid::BOX, -34.2f, 0.f, 66.6f, 7.f, 4.8f, 4.8f }, Of::RUBBER },
        { { Solid::BOX, -26.25f, 0.f, 66.5f, 9.5f, 5.f, 5.f }, Of::BRASS },
        { { Solid::BOX, -18.75f, 0.f, 67.97f, 7.56f, 2.06f, 2.06f }, Of::BRASS },
        { { Solid::BOX, -10.3f, -9.5f, 1.8f, 3.4f, 3.4f, 84.95f }, Of::IRON },
        { { Solid::BOX, -10.3f, -4.25f, 86.05f, 14.7f, 12.f, 1.4f }, Of::IRON },
        { { Solid::BOX, -16.f, 0.f, 61.25f, 3.3f, 3.3f, 25.5f }, Of::BRASS },
        { { Solid::BOX, -17.5288f, 1.84f, 34.34563f, 5.1176f, 5.74f, 34.24197f }, Of::BRASS },
        { { Solid::BOX, -12.2f, 0.f, 61.25f, 3.3f, 3.3f, 25.5f }, Of::BRASS },
        { { Solid::BOX, -13.7288f, 2.99f, 53.97013f, 5.1176f, 8.04f, 14.61747f }, Of::BRASS },
        { { Solid::BOX, -8.4f, 0.f, 61.25f, 3.3f, 3.3f, 25.5f }, Of::BRASS },
        { { Solid::BOX, -6.8712f, 4.14f, 20.59063f, 5.1176f, 10.34f, 47.99697f }, Of::BRASS },
        { { Solid::BOX, -4.6f, 0.f, 61.25f, 3.3f, 3.3f, 25.5f }, Of::BRASS },
        { { Solid::BOX, -0.0136f, 5.29f, 24.79285f, 11.2328f, 12.64f, 43.79475f }, Of::BRASS },
        { { Solid::BOX, -1.4f, -2.25f, 7.91381f, 48.14f, 7.84f, 65.95619f }, Of::BRASS },
        { { Solid::BOX, -1.4f, -4.5f, 1.8f, 3.4f, 3.4f, 7.78381f }, Of::IRON },
        { { Solid::BOX, 21.f, -4.5f, 31.98381f, 43.f, 43.f, 79.f }, Of::BRASS },
    };
    inline const Form LIST[] = {
        { "wreckhorn", wreckhorn, 17, 0, nullptr, 0, 0x3fffeull, false },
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
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, 13.75f, 0.f, 0.f, 41.f, 23.7f, 1.6f }, Of::MAPLE },
        { { Solid::BOX, 16.406f, 1.74933f, 0.f, 0.60133f, 0.60133f, 7.06492f }, Of::SPRUCE },
        { { Solid::BOX, 13.75f, 0.f, 5.236f, 41.f, 23.7f, 2.028f }, Of::SPRUCE },
        { { Solid::BOX, -13.206f, 0.f, 2.63067f, 17.568f, 3.9f, 3.93095f }, Of::MAPLE },
        { { Solid::BOX, -6.5f, 0.f, 4.63567f, 31.f, 4.5f, 4.74225f }, Of::EBONY },
        { { Solid::BOX, -28.f, 0.f, 2.f, 12.5f, 6.3f, 4.68f }, Of::MAPLE },
        { { Solid::BOX, 15.75f, 0.f, 6.76808f, 0.7f, 4.6f, 4.29f }, Of::MAPLE },
        { { Solid::BOX, 28.15f, 0.f, 3.5f, 12.2f, 4.2f, 6.06763f }, Of::EBONY },
        { { Solid::BOX, 30.5f, 4.265f, 0.7f, 7.9f, 9.97f, 8.12f }, Of::EBONY },
        { { Solid::BOX, 0.232f, -1.33188f, 5.5f, 44.164f, 1.12425f, 5.42408f }, Of::GUT },
        { { Solid::BOX, 0.232f, -0.44396f, 5.5f, 44.164f, 0.50808f, 5.56274f }, Of::GUT },
        { { Solid::BOX, 0.232f, 0.44396f, 5.5f, 44.164f, 0.50808f, 5.56274f }, Of::GUT },
        { { Solid::BOX, 0.232f, 1.33188f, 5.5f, 44.164f, 1.12425f, 5.42408f }, Of::SPRING_STEEL },
        { { Solid::BOX, 12.375f, 0.f, 10.0801f, 1.6f, 75.9f, 4.f }, Of::MAPLE },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 14, 0, nullptr, 0, 0x7ffeull, false },
    };
}
namespace violin {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, -8.5f, 0.f, 4.4f, 21.f, 3.f, 2.4f }, Of::MAPLE },
        { { Solid::BOX, -6.f, 0.f, 6.75f, 26.f, 3.6f, 0.9f }, Of::EBONY },
        { { Solid::BOX, -19.f, 0.f, 7.2f, 0.5f, 3.1f, 0.6f }, Of::EBONY },
        { { Solid::BOX, 13.8f, 0.f, 5.8f, 0.5f, 4.5f, 3.3f }, Of::MAPLE },
        { { Solid::BOX, 25.1f, 0.f, 5.5f, 9.f, 4.2f, 1.4f }, Of::EBONY },
        { { Solid::BOX, 3.05f, -1.406f, 6.8f, 44.3f, 0.718f, 2.4f }, Of::GUT },
        { { Solid::BOX, 3.05f, -0.46867f, 6.8f, 44.3f, 0.37267f, 2.4f }, Of::GUT },
        { { Solid::BOX, 3.05f, 0.46867f, 6.8f, 44.3f, 0.37267f, 2.4f }, Of::GUT },
        { { Solid::BOX, 3.05f, 1.406f, 6.8f, 44.3f, 0.718f, 2.4f }, Of::SPRING_STEEL },
        { { Solid::BOX, -24.375f, 0.f, 5.8f, 10.75f, 5.6f, 3.4f }, Of::MAPLE },
        { { Solid::BOX, 10.192f, 0.f, 8.6f, 1.4f, 74.9f, 3.f }, Of::MAPLE },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 11, 0, nullptr, 0, 0xffeull, false },
    };
}
namespace wood_hoop_snare {
    enum { WRECKPARTS };
    inline const Part wreckparts[] = {
        { { Solid::BOX, 0.f, 0.f, 2.f, 38.8f, 38.8f, 14.f }, Of::MAPLE_PLY },
        { { Solid::BOX, 0.f, 0.f, 16.f, 35.6f, 35.6f, 0.08f }, Of::CALFSKIN },
        { { Solid::BOX, 0.f, 16.f, 21.08f, 1.4f, 33.4f, 1.4f }, Of::MAPLE },
    };
    inline const Form LIST[] = {
        { "wreckparts", wreckparts, 3, 0, nullptr, 0, 0xeull, false },
    };
}
} // namespace forms
} // namespace tabletop
} // namespace s88
