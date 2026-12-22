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
constexpr Line BRASS_PMV[5] = { { 0.f, 0.f }, { 0.f, 0.f }, { 0.f, 0.f }, { 0.f, 0.f }, { 0.f, 0.f } };
constexpr Line BRASS_LVLV[5] = { { 0.f, 0.f }, { 0.f, 0.f }, { 0.f, 0.f }, { 0.f, 0.f }, { 0.f, 0.f } };
constexpr float BRASS_TUNE[5][48] = {
    { -0.1f, 0.2f, 0.4f, 0.7f, 1.9f, 1.4f, 1.7f, 1.7f, 1.9f, 0.6f, 0.5f, -0.6f, -0.6f, -0.3f, -0.7f, -0.8f, -0.8f, -0.6f, -1.4f, -1.1f, -1.3f, -0.5f, -2.6f, -2.2f, -2.6f, -3.1f, -2.8f, -4.f, -4.9f, -5.1f, -7.1f, -1.f, 11.6f, 7.5f, 11.1f, 8.1f, 7.5f, 7.7f, -0.2f, -1.8f, -1.8f, -1.8f, -1.8f, -1.8f, -1.8f, -1.8f, -1.8f, -1.8f },
    { 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f },
    { 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f },
    { 15.7f, 15.3f, 15.f, 14.8f, 14.8f, 15.f, 15.f, 9.7f, 10.1f, 10.3f, 10.1f, 10.f, 10.2f, 10.2f, 8.3f, 7.9f, 8.2f, 7.8f, 8.2f, 8.7f, 8.6f, 8.6f, 8.1f, 8.4f, 7.f, 7.1f, 7.7f, 7.6f, 6.6f, 7.f, 7.4f, 6.f, 6.5f, 6.5f, 7.4f, 7.6f, 8.5f, 8.3f, 8.3f, 9.7f, 6.4f, 6.8f, 5.5f, 2.f, -0.9f, -0.9f, -3.6f, -2.6f },
    { 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f },
};

// WIND (Reed.cpp): soprano, alto, tenor, baritone, oboe, englishhorn, bassoon, contrabassoon, clarinet, bassclarinet
constexpr Line WIND_NOISE[10] = { { 0.2477f, 0.2477f }, { 0.2644f, 0.2644f }, { 1.f, 1.f }, { 1.f, 1.f }, { 0.6297f, 0.6297f }, { 1.f, 1.f }, { 1.f, 1.f }, { 1.f, 1.f }, { 0.4102f, 0.4102f }, { 1.f, 1.f } };
constexpr Line WIND_FC[10] = { { 1.348f, 1.5f }, { 0.5376f, 0.525f }, { 1.f, 1.f }, { 1.f, 1.f }, { 1.222f, 1.575f }, { 1.f, 1.f }, { 1.f, 1.f }, { 1.f, 1.f }, { 0.9121f, 0.7863f }, { 1.f, 1.f } };
constexpr Line WIND_HIREF[10] = { { 0.85f, 0.85f }, { 0.7553f, 0.7553f }, { 0.6f, 0.6f }, { 0.6f, 0.6f }, { 0.2659f, 0.2659f }, { 0.6f, 0.6f }, { 0.6f, 0.6f }, { 0.6f, 0.6f }, { 0.6134f, 0.6134f }, { 0.6f, 0.6f } };
constexpr Line WIND_RAD[10] = { { 3.f, 3.f }, { 3.f, 3.f }, { 3.f, 3.f }, { 3.f, 3.f }, { 3.f, 3.f }, { 3.f, 3.f }, { 3.f, 3.f }, { 3.f, 3.f }, { 3.f, 3.f }, { 3.f, 3.f } };
constexpr Line WIND_ZETA[10] = { { 0.8014f, 0.7141f }, { 1.212f, 1.055f }, { 1.f, 1.f }, { 1.f, 1.f }, { 0.5938f, 1.8f }, { 1.f, 1.f }, { 1.f, 1.f }, { 1.f, 1.f }, { 1.022f, 1.411f }, { 1.f, 1.f } };
constexpr Line WIND_DAMP[10] = { { 1.214f, 1.214f }, { 1.131f, 1.131f }, { 1.f, 1.f }, { 1.f, 1.f }, { 2.025f, 2.025f }, { 1.f, 1.f }, { 1.f, 1.f }, { 1.f, 1.f }, { 1.024f, 1.024f }, { 1.f, 1.f } };
constexpr Line WIND_BELLW[10] = { { 1.f, 1.f }, { 1.f, 1.f }, { 1.f, 1.f }, { 1.f, 1.f }, { 1.f, 1.f }, { 1.f, 1.f }, { 1.f, 1.f }, { 1.f, 1.f }, { 1.f, 1.f }, { 1.f, 1.f } };
constexpr Line WIND_REEDF[10] = { { 1.449f, 1.449f }, { 1.055f, 1.055f }, { 1.f, 1.f }, { 1.f, 1.f }, { 1.232f, 1.232f }, { 1.f, 1.f }, { 1.f, 1.f }, { 1.f, 1.f }, { 1.482f, 1.482f }, { 1.f, 1.f } };
constexpr Line WIND_LEAK[10] = { { 0.05928f, 0.05928f }, { 0.05072f, 0.05072f }, { 0.f, 0.f }, { 0.f, 0.f }, { 0.09052f, 0.09052f }, { 0.f, 0.f }, { 0.f, 0.f }, { 0.f, 0.f }, { 0.1704f, 0.1704f }, { 0.f, 0.f } };
constexpr Line WIND_LIPHOLD[10] = { { 0.f, 0.f }, { 0.f, 0.f }, { 0.f, 0.f }, { 0.f, 0.f }, { 0.f, 0.f }, { 0.f, 0.f }, { 0.f, 0.f }, { 0.f, 0.f }, { 0.f, 0.f }, { 0.f, 0.f } };
constexpr Line WIND_GAMS[10] = { { 0.9588f, 0.9588f }, { 1.482f, 1.482f }, { 1.f, 1.f }, { 1.f, 1.f }, { 0.8421f, 1.418f }, { 1.f, 1.f }, { 1.f, 1.f }, { 1.f, 1.f }, { 1.333f, 1.333f }, { 1.f, 1.f } };
constexpr Line WIND_GAMV[10] = { { 0.6742f, 0.6742f }, { 1.109f, 1.109f }, { 0.f, 0.f }, { 0.f, 0.f }, { 0.3283f, 0.3283f }, { 0.f, 0.f }, { 0.f, 0.f }, { 0.f, 0.f }, { 0.8483f, 0.8483f }, { 0.f, 0.f } };
constexpr Line WIND_DYNV[10] = { { 0.6011f, 0.6011f }, { 0.8203f, 0.8203f }, { 1.f, 1.f }, { 1.f, 1.f }, { 0.6f, 0.6f }, { 1.f, 1.f }, { 1.f, 1.f }, { 1.f, 1.f }, { 0.6f, 0.6f }, { 1.f, 1.f } };
constexpr Line WIND_ZDYN[10] = { { 1.506f, 1.506f }, { 1.975f, 1.975f }, { 1.5f, 1.5f }, { 1.5f, 1.5f }, { 0.5f, 0.5f }, { 1.5f, 1.5f }, { 1.5f, 1.5f }, { 1.5f, 1.5f }, { 1.368f, 1.368f }, { 1.5f, 1.5f } };
constexpr Line WIND_APEX[10] = { { 1.f, 1.f }, { 1.f, 1.f }, { 1.f, 1.f }, { 1.f, 1.f }, { 1.316f, 0.3937f }, { 1.f, 1.f }, { 1.f, 1.f }, { 1.f, 1.f }, { 1.f, 1.f }, { 1.f, 1.f } };
constexpr float WIND_TUNE[10][48] = {
    { 5.6f, 6.1f, 8.8f, 10.2f, 10.9f, 10.9f, 11.5f, 12.2f, 13.4f, 13.7f, 14.9f, 15.5f, 16.8f, 18.f, 20.6f, 22.f, 22.5f, 24.f, 24.8f, 25.1f, 27.9f, 30.9f, 34.8f, 37.3f, 44.1f, 42.7f, 43.7f, 42.6f, 44.3f, 42.5f, 38.5f, 46.4f, 51.7f, 68.6f, 57.9f, 57.9f, 57.9f, 57.9f, 57.9f, 57.9f, 57.9f, 57.9f, 57.9f, 57.9f, 57.9f, 57.9f, 57.9f, 57.9f },
    { 2.1f, 2.8f, 5.9f, 6.1f, 8.3f, 10.2f, 13.7f, 14.5f, 15.f, 15.7f, 15.7f, 16.3f, 17.1f, 18.7f, 19.8f, 20.8f, 12.3f, 13.3f, 13.6f, 14.6f, 14.5f, 14.9f, 15.4f, 17.4f, 18.7f, 22.2f, 31.6f, 41.f, 44.8f, 44.4f, 39.9f, 30.f, 40.4f, 76.5f, 68.f, 68.f, 68.f, 68.f, 68.f, 68.f, 68.f, 68.f, 68.f, 68.f, 68.f, 68.f, 68.f, 68.f },
    { 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f },
    { 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f },
    { 1.3f, 1.7f, 4.4f, 7.1f, 7.3f, -9.2f, -10.3f, -11.1f, -11.1f, -12.4f, -12.9f, -14.f, -14.8f, -16.6f, -16.9f, -18.9f, 3.1f, 6.f, 5.8f, 6.3f, 9.5f, 8.6f, 11.3f, 12.f, 18.1f, 23.f, 24.7f, 22.6f, 20.6f, 1.5f, -9.3f, -7.9f, -17.8f, -22.2f, -44.5f, -63.8f, -80.7f, -105.6f, -118.5f, -118.5f, -118.5f, -118.5f, -118.5f, -118.5f, -118.5f, -118.5f, -118.5f, -118.5f },
    { 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f },
    { 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f },
    { 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f },
    { -10.5f, -11.9f, -13.f, -14.2f, -15.f, -15.8f, -16.6f, -17.7f, -18.4f, -19.5f, -20.6f, -21.4f, -22.5f, -23.3f, -24.5f, -25.3f, -26.4f, -27.f, -28.1f, -14.8f, -16.f, -16.4f, -15.4f, -14.8f, -16.f, -17.1f, -18.6f, -19.9f, -21.6f, -23.f, -28.1f, -29.2f, -30.2f, -30.6f, -35.8f, -36.2f, -40.8f, -41.2f, -45.2f, -44.8f, -49.4f, -48.f, -54.f, -59.9f, -58.2f, -67.8f, -74.5f, -75.9f },
    { 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f },
};

// FLUE (Flue.cpp): flute, piccolo, recorder, panpipes, shakuhachi, ocarina
constexpr Line FLUE_JG[6] = { { 5.616f, 2.196f }, { 5.616f, 2.196f }, { 2.f, 2.f }, { 2.6f, 1.9f }, { 4.f, 2.4f }, { 2.f, 2.f } };
constexpr Line FLUE_TJ[6] = { { 0.03217f, 0.1187f }, { 0.03217f, 0.1187f }, { 0.12f, 0.12f }, { 0.09f, 0.12f }, { 0.06f, 0.115f }, { 0.12f, 0.12f } };
constexpr Line FLUE_XI[6] = { { 0.0316f, 0.0316f }, { 0.0316f, 0.0316f }, { 0.15f, 0.15f }, { 0.05f, 0.05f }, { 0.12f, 0.12f }, { 0.15f, 0.15f } };
constexpr Line FLUE_OFF[6] = { { 0.8996f, 0.2864f }, { 0.8996f, 0.2864f }, { 0.25f, 0.25f }, { 0.35f, 0.25f }, { 0.7f, 0.4f }, { 0.25f, 0.25f } };
constexpr Line FLUE_KD[6] = { { 0.3798f, 0.3798f }, { 0.3798f, 0.3798f }, { 0.6f, 0.6f }, { 0.5f, 0.5f }, { 0.45f, 0.45f }, { 0.6f, 0.6f } };
constexpr Line FLUE_KV[6] = { { 0.6568f, 0.6568f }, { 0.6568f, 0.6568f }, { 0.3f, 0.3f }, { 0.6f, 0.6f }, { 0.5f, 0.5f }, { 0.3f, 0.3f } };
constexpr Line FLUE_FJ[6] = { { 1.412f, 2.145f }, { 1.412f, 2.145f }, { 2.f, 2.f }, { 1.5f, 1.7f }, { 1.6f, 2.f }, { 2.f, 2.f } };
constexpr Line FLUE_FC[6] = { { 0.4f, 0.9158f }, { 0.4f, 0.9158f }, { 1.f, 1.f }, { 1.f, 1.f }, { 0.7f, 0.9f }, { 1.f, 1.f } };
constexpr Line FLUE_MIXE[6] = { { 0.1618f, 0.1618f }, { 0.1618f, 0.1618f }, { 0.4f, 0.4f }, { 0.f, 0.f }, { 0.25f, 0.25f }, { 0.4f, 0.4f } };
constexpr Line FLUE_NJ[6] = { { 0.0697f, 0.08676f }, { 0.0697f, 0.08676f }, { 0.02f, 0.02f }, { 0.04f, 0.05f }, { 0.11f, 0.13f }, { 0.02f, 0.02f } };
constexpr Line FLUE_ND[6] = { { 0.f, 0.02826f }, { 0.f, 0.02826f }, { 0.03f, 0.03f }, { 0.03f, 0.035f }, { 0.035f, 0.05f }, { 0.03f, 0.03f } };
constexpr Line FLUE_UV[6] = { { 1.5f, 1.5f }, { 1.5f, 1.5f }, { 0.5f, 0.5f }, { 1.f, 1.f }, { 1.1f, 1.1f }, { 0.5f, 0.5f } };
constexpr Line FLUE_LVLV[6] = { { 0.2043f, 0.2043f }, { 0.2043f, 0.2043f }, { 0.5f, 0.5f }, { 0.5f, 0.5f }, { 0.4f, 0.4f }, { 0.5f, 0.5f } };
constexpr Line FLUE_CHIFF[6] = { { 1.f, 1.f }, { 1.f, 1.f }, { 1.f, 1.f }, { 2.f, 2.f }, { 1.4f, 1.4f }, { 1.f, 1.f } };
constexpr float FLUE_TUNE[6][48] = {
    { 8.4f, 8.9f, 8.6f, 9.1f, 8.9f, 9.2f, 8.8f, 9.3f, 9.f, 9.3f, 8.9f, 9.2f, 8.9f, 9.2f, 8.7f, 9.f, 8.6f, 8.8f, 8.5f, 8.7f, 8.4f, 8.7f, 8.8f, 9.3f, 9.7f, 9.7f, 10.1f, 10.1f, 10.3f, 10.4f, 10.8f, 10.6f, 11.f, 11.f, 11.1f, 11.f, 11.2f, 11.2f, 11.1f, 10.8f, 12.f, 11.9f, 4.5f, -3.8f, -12.1f, -21.3f, -21.3f, -21.3f },
    { 10.9f, 10.7f, 11.6f, 11.5f, 12.4f, 12.3f, 13.1f, 13.1f, 13.9f, 14.6f, 14.6f, 15.6f, 15.6f, 16.6f, 16.7f, 17.5f, 17.6f, 18.5f, 18.8f, 17.4f, 14.9f, 12.6f, 9.3f, 6.1f, 2.2f, -2.f, -7.1f, -12.4f, -18.9f, -25.6f, -33.3f, -42.1f, -51.7f, -62.3f, -73.3f, -86.1f, -99.f, -115.9f, -132.9f, -132.9f, -132.9f, -132.9f, -132.9f, -132.9f, -132.9f, -132.9f, -132.9f, -132.9f },
    { 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f },
    { -61.4f, -61.9f, -62.1f, -62.6f, -62.8f, -63.f, -63.2f, -63.6f, -64.1f, -64.1f, -64.4f, -64.6f, -64.8f, -65.1f, -65.4f, -65.4f, -66.f, -65.9f, -66.3f, -66.4f, -66.6f, -66.6f, -66.7f, -66.7f, -66.8f, -66.7f, -66.9f, -66.8f, -66.7f, -66.4f, -66.3f, -66.f, -65.8f, -65.6f, -65.f, -64.8f, -64.4f, -63.f, -61.3f, -59.7f, -57.9f, -56.1f, -54.3f, -54.3f, -54.3f, -54.3f, -54.3f, -54.3f },
    { 4.1f, 3.5f, 3.2f, 2.3f, 2.1f, 1.3f, 1.1f, 0.3f, -0.1f, -0.8f, -1.4f, -2.2f, -2.6f, -3.5f, -3.8f, -4.7f, -5.f, -5.5f, -5.4f, -5.9f, -6.1f, -6.1f, -6.5f, -6.3f, -6.8f, -6.6f, -7.f, -7.1f, -6.5f, -5.3f, -4.7f, -3.5f, -2.7f, -1.5f, -1.5f, -1.5f, -1.5f, -1.5f, -1.5f, -1.5f, -1.5f, -1.5f, -1.5f, -1.5f, -1.5f, -1.5f, -1.5f, -1.5f },
    { 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f },
};

// FREE (FreeReed.cpp): accordion, harmonica, reedorgan, melodica
constexpr Line FREE_UV[4] = { { 1.f, 1.f }, { 1.f, 1.f }, { 1.f, 1.f }, { 1.f, 1.f } };
constexpr Line FREE_LVLV[4] = { { 0.5f, 0.5f }, { 0.5f, 0.5f }, { 0.5f, 0.5f }, { 0.5f, 0.5f } };
constexpr Line FREE_REST[4] = { { 0.3f, 0.3f }, { 0.3f, 0.3f }, { 0.3f, 0.3f }, { 0.3f, 0.3f } };
constexpr Line FREE_THICK[4] = { { 0.6f, 0.6f }, { 0.6f, 0.6f }, { 0.6f, 0.6f }, { 0.6f, 0.6f } };
constexpr Line FREE_LEAK[4] = { { 0.03f, 0.03f }, { 0.03f, 0.03f }, { 0.03f, 0.03f }, { 0.03f, 0.03f } };
constexpr Line FREE_SIZE[4] = { { 1.f, 1.f }, { 1.f, 1.f }, { 1.f, 1.f }, { 1.f, 1.f } };
constexpr Line FREE_GROW[4] = { { 0.12f, 0.12f }, { 0.12f, 0.12f }, { 0.12f, 0.12f }, { 0.12f, 0.12f } };
constexpr Line FREE_MASS[4] = { { 16.f, 16.f }, { 16.f, 16.f }, { 16.f, 16.f }, { 16.f, 16.f } };
constexpr Line FREE_CUT[4] = { { 3.f, 3.f }, { 3.f, 3.f }, { 3.f, 3.f }, { 3.f, 3.f } };
constexpr Line FREE_HISS[4] = { { 0.05f, 0.05f }, { 0.05f, 0.05f }, { 0.05f, 0.05f }, { 0.05f, 0.05f } };
constexpr Line FREE_KICK[4] = { { 0.1f, 0.1f }, { 0.1f, 0.1f }, { 0.1f, 0.1f }, { 0.1f, 0.1f } };

// ORGAN (Organ.cpp): flute, principal
constexpr Line ORGAN_JG[2] = { { 2.f, 2.f }, { 3.f, 3.f } };
constexpr Line ORGAN_TJ[2] = { { 0.1f, 0.1f }, { 0.1f, 0.1f } };
constexpr Line ORGAN_OFF[2] = { { 0.1f, 0.1f }, { 0.5f, 0.5f } };
constexpr Line ORGAN_KD[2] = { { 0.6f, 0.6f }, { 0.6f, 0.6f } };
constexpr Line ORGAN_KV[2] = { { 0.3f, 0.3f }, { 0.3f, 0.3f } };
constexpr Line ORGAN_FJ[2] = { { 2.f, 2.f }, { 2.f, 2.f } };
constexpr Line ORGAN_FC[2] = { { 1.f, 1.f }, { 1.f, 1.f } };
constexpr Line ORGAN_MIXE[2] = { { 0.f, 0.f }, { 0.4f, 0.4f } };
constexpr Line ORGAN_NJ[2] = { { 0.02f, 0.02f }, { 0.02f, 0.02f } };
constexpr Line ORGAN_CHIFF[2] = { { 0.5f, 0.5f }, { 0.5f, 0.5f } };
constexpr float ORGAN_TUNE[2][48] = {
    { 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f },
    { 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f },
};

} // namespace fitted
} // namespace s88
