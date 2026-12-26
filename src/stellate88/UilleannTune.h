// Written by tools/model_lab/tune.py: how many cents each key of Uilleann would be off.
// (the lowest D by hand: through the whole engine it settles 13 cents over where tune.py's short note does)
#pragma once
namespace s88 { namespace kind {
constexpr float UILLEANN_TUNE[1][48] = {
    { -2.6f, -17.4f, -18.5f, -19.2f, -20.4f, -21.6f, -22.8f, -24.3f, -25.7f, -28.0f, -30.2f, -31.2f, -33.5f, -35.7f, -39.4f, -44.2f, -51.3f, -53.6f, -53.7f, -53.7f, -52.4f, -45.5f, -41.8f, -39.4f, -39.3f, -45.1f, -28.6f, -58.7f, -56.8f, -20.7f, -67.4f, -5.8f, -83.1f, 23.6f, -64.8f, -2.6f, 7.6f, -50.6f, -89.4f, -80.4f, -45.4f, -58.3f, -64.4f, 23.4f, -29.7f, 28.4f, -58.2f, 42.4f },
};
} }
