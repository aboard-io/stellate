// FitTables.h: written by node tools/fit/fit.mjs --apply from tools/fit/fitted/*.json (docs/FIT.md). Not edited by hand.
// Each value is a line over a model's keys: lo at its lowest note, hi at its highest. Read through Fit.h's FITP.
#pragma once

namespace s88 {
namespace fitted {
struct Line { float lo, hi; };

// BRASS (Brass.cpp): trumpet, flugelhorn, trombone, horn, tuba
constexpr Line BRASS_PM[5] = { { 0.9055f, 0.6763f }, { 1.f, 1.f }, { 1.f, 1.f }, { 1.176f, 1.27f }, { 1.f, 1.f } };
constexpr Line BRASS_STEEP[5] = { { 0.8359f, 0.8695f }, { 1.f, 1.f }, { 1.f, 1.f }, { 1.333f, 0.8575f }, { 1.f, 1.f } };
constexpr Line BRASS_POP[5] = { { 1.074f, 1.074f }, { 1.f, 1.f }, { 1.f, 1.f }, { 0.8601f, 0.8601f }, { 1.f, 1.f } };
constexpr Line BRASS_LIPQ[5] = { { 1.404f, 1.404f }, { 1.f, 1.f }, { 1.f, 1.f }, { 1.932f, 1.932f }, { 1.f, 1.f } };
constexpr Line BRASS_WIDTH[5] = { { 1.424f, 1.424f }, { 1.f, 1.f }, { 1.f, 1.f }, { 1.887f, 1.887f }, { 1.f, 1.f } };
constexpr Line BRASS_BEAM[5] = { { 3.98f, 3.98f }, { 4.f, 4.f }, { 4.f, 4.f }, { 1.594f, 1.594f }, { 2.f, 2.f } };
constexpr Line BRASS_HP[5] = { { 1.182f, 1.182f }, { 1.f, 1.f }, { 1.f, 1.f }, { 1.618f, 0.5f }, { 1.f, 1.f } };
constexpr Line BRASS_AIR[5] = { { 0.9227f, 0.9227f }, { 1.f, 1.f }, { 1.f, 1.f }, { 1.839f, 1.839f }, { 1.f, 1.f } };
constexpr Line BRASS_HOLD[5] = { { 1.f, 1.f }, { 1.f, 1.f }, { 1.f, 1.f }, { 1.843f, 1.843f }, { 1.f, 1.f } };
constexpr Line BRASS_ACCENT[5] = { { 1.f, 1.f }, { 1.f, 1.f }, { 1.f, 1.f }, { 3.f, 3.f }, { 1.f, 1.f } };
constexpr Line BRASS_LENV[5] = { { 0.5525f, 0.5525f }, { 0.f, 0.f }, { 0.f, 0.f }, { 0.5151f, 0.5151f }, { 0.f, 0.f } };
constexpr Line BRASS_AREAP[5] = { { 1.224f, 1.224f }, { 1.f, 1.f }, { 1.f, 1.f }, { 1.f, 1.f }, { 1.f, 1.f } };
constexpr Line BRASS_CLOSE[5] = { { 0.f, 0.f }, { 0.f, 0.f }, { 0.f, 0.f }, { 0.7418f, 0.08429f }, { 0.f, 0.f } };
constexpr Line BRASS_LEAK[5] = { { 0.f, 0.f }, { 0.f, 0.f }, { 0.f, 0.f }, { 0.0085f, 0.0085f }, { 0.f, 0.f } };
constexpr Line BRASS_LIPHOLD[5] = { { 0.f, 0.f }, { 0.f, 0.f }, { 0.f, 0.f }, { 0.3821f, 0.3821f }, { 0.f, 0.f } };
constexpr Line BRASS_RADS[5] = { { 0.f, 0.f }, { 0.f, 0.f }, { 0.f, 0.f }, { -0.07128f, -0.07128f }, { 0.f, 0.f } };
constexpr float BRASS_TUNE[5][48] = {
    { -0.1f, 0.2f, 0.4f, 0.7f, 1.9f, 1.4f, 1.7f, 1.7f, 1.9f, 0.6f, 0.5f, -0.6f, -0.6f, -0.3f, -0.7f, -0.8f, -0.8f, -0.6f, -1.4f, -1.1f, -1.3f, -0.5f, -2.6f, -2.2f, -2.6f, -3.1f, -2.8f, -4.f, -4.9f, -5.1f, -7.1f, -1.f, 11.6f, 7.5f, 11.1f, 8.1f, 7.5f, 7.7f, -0.2f, -1.8f, -1.8f, -1.8f, -1.8f, -1.8f, -1.8f, -1.8f, -1.8f, -1.8f },
    { 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f },
    { 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f },
    { 15.7f, 15.3f, 15.f, 14.8f, 14.8f, 15.f, 15.f, 9.7f, 10.1f, 10.3f, 10.1f, 10.f, 10.2f, 10.2f, 8.3f, 7.9f, 8.2f, 7.8f, 8.2f, 8.7f, 8.6f, 8.6f, 8.1f, 8.4f, 7.f, 7.1f, 7.7f, 7.6f, 6.6f, 7.f, 7.4f, 6.f, 6.5f, 6.5f, 7.4f, 7.6f, 8.5f, 8.3f, 8.3f, 9.7f, 6.4f, 6.8f, 5.5f, 2.f, -0.9f, -0.9f, -3.6f, -2.6f },
    { 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f },
};

// WIND (Reed.cpp): soprano, alto, tenor, baritone
constexpr Line WIND_NOISE[4] = { { 1.f, 1.f }, { 1.f, 1.f }, { 1.f, 1.f }, { 1.f, 1.f } };
constexpr Line WIND_FC[4] = { { 1.f, 1.f }, { 1.f, 1.f }, { 1.f, 1.f }, { 1.f, 1.f } };
constexpr Line WIND_HIREF[4] = { { 0.6f, 0.6f }, { 0.6f, 0.6f }, { 0.6f, 0.6f }, { 0.6f, 0.6f } };
constexpr Line WIND_RAD[4] = { { 3.f, 3.f }, { 3.f, 3.f }, { 3.f, 3.f }, { 3.f, 3.f } };
constexpr Line WIND_ZETA[4] = { { 1.f, 1.f }, { 1.f, 1.f }, { 1.f, 1.f }, { 1.f, 1.f } };
constexpr Line WIND_DAMP[4] = { { 1.f, 1.f }, { 1.f, 1.f }, { 1.f, 1.f }, { 1.f, 1.f } };
constexpr Line WIND_BELLW[4] = { { 1.f, 1.f }, { 1.f, 1.f }, { 1.f, 1.f }, { 1.f, 1.f } };
constexpr Line WIND_REEDF[4] = { { 1.f, 1.f }, { 1.f, 1.f }, { 1.f, 1.f }, { 1.f, 1.f } };
constexpr Line WIND_LEAK[4] = { { 0.f, 0.f }, { 0.f, 0.f }, { 0.f, 0.f }, { 0.f, 0.f } };
constexpr Line WIND_LIPHOLD[4] = { { 0.f, 0.f }, { 0.f, 0.f }, { 0.f, 0.f }, { 0.f, 0.f } };
constexpr float WIND_TUNE[4][35] = {
    { 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f },
    { 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f },
    { 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f },
    { 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f },
};

} // namespace fitted
} // namespace s88
