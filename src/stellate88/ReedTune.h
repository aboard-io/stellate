// (WIND) Reed.cpp's tuning table (cents), fitted by measuring each note at its size's preset: see tuneAt there.
// Rows soprano, alto, tenor, baritone; columns the semitones over the size's lowest note (32..34: the altissimo, with
// the throat tuned, THROAT 115). Included inside Reed.cpp's namespace
#pragma once
constexpr int TUNE_N = 35;
const float TUNE[4][TUNE_N] = {
    { -11.8f, -12.7f, -16.7f, -20.6f, -22.1f, -22.2f, -23.2f, -24.7f, -27.0f, -28.1f, -30.2f, -31.8f, -34.1f, -36.1f, -39.9f, -42.5f, -41.5f, -44.6f, -47.5f, -49.3f, -53.5f, -57.4f, -61.5f, -65.2f, -71.0f, -78.3f, -82.1f, -81.6f, -80.6f, -73.4f, -65.9f, -68.3f, -75.4f, -86.8f, -77.5f },
    { -7.7f, -10.0f, -10.8f, -11.2f, -13.4f, -15.8f, -19.9f, -21.0f, -22.0f, -23.3f, -24.0f, -25.3f, -26.5f, -28.4f, -30.1f, -32.7f, -18.7f, -21.2f, -22.8f, -25.0f, -26.6f, -28.9f, -31.5f, -33.4f, -36.1f, -42.8f, -55.2f, -68.1f, -75.4f, -77.9f, -75.6f, -69.6f, -79.1f, -103.1f, -93.8f },
    { -5.9f, -7.0f, -8.9f, -10.1f, -10.3f, -11.4f, -13.5f, -15.1f, -17.4f, -20.1f, -21.7f, -23.2f, -24.2f, -25.6f, -27.6f, -28.8f, -16.7f, -17.7f, -18.9f, -20.5f, -22.3f, -23.8f, -25.2f, -27.2f, -28.7f, -32.7f, -37.3f, -46.5f, -58.9f, -69.8f, -74.6f, -74.3f, -91.5f, -120.9f, -105.6f },
    { -5.1f, -5.6f, -6.5f, -7.9f, -8.9f, -9.8f, -10.8f, -11.8f, -13.2f, -13.7f, -14.8f, -17.4f, -19.1f, -21.5f, -23.1f, -24.3f, -14.5f, -15.6f, -16.5f, -17.4f, -18.2f, -19.9f, -20.3f, -21.2f, -22.2f, -26.0f, -29.6f, -36.3f, -42.4f, -52.7f, -61.3f, -67.8f, -92.7f, -131.7f, -127.3f },
};
