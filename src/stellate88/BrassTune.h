// (BRASS) Brass.cpp's tables, fitted by playing each note at BREATH 90 (the presets' breath), velocity 100, on the model
// alone at 48 kHz (tools/brass_play.cpp, docs/WIND.md 9.5): for each note, the bore tuned on the note and the lips'
// ratio stepped 0.64..1.12 from a fresh start; the longest run of ratios on which the note sounds on its slot (within
// 80 cents of the bore's resonance) found, LIPR the middle of that run, TUNE the cents the note then plays above its
// bore (the bore is tuned that much flat), then corrected twice by the cents each note still played off. Rows
// trumpet, flugelhorn, trombone, horn, tuba; columns the semitones over the model's lowest note (HORNS lo), up to seven
// over its top. Included inside Brass.cpp's namespace (docs/WIND.md 9)
#pragma once
constexpr int TAB_N = 48;
const float TUNE[5][TAB_N] = {
    { 12.2f, 14.5f, 14.0f, 13.5f, 34.5f, 33.4f, 32.4f, 25.3f, 24.1f, 23.3f, 22.7f, 22.5f, 22.3f, 22.1f, 18.3f, 18.6f, 18.7f, 19.3f, 19.7f, 12.8f, 13.6f, 13.1f, 15.6f, 13.3f, 13.7f, 15.9f, 12.2f, 13.3f, 15.5f, 17.6f, 24.3f, 21.5f, 27.0f, 31.1f, 28.6f, 21.5f, 23.0f, 19.2f, 16.0f, 10.0f, 10.0f, 10.0f, 10.0f, 10.0f, 10.0f, 10.0f, 10.0f, 10.0f },
    { 32.8f, 34.7f, 30.5f, 32.8f, 31.4f, 30.7f, 29.9f, 20.8f, 20.9f, 21.2f, 20.8f, 20.8f, 21.6f, 23.5f, 18.1f, 18.4f, 19.7f, 20.8f, 20.5f, 19.7f, 21.5f, 22.1f, 19.7f, 19.0f, 19.3f, 25.0f, 20.7f, 23.6f, 27.7f, 27.6f, 24.5f, 23.4f, 17.3f, 15.1f, 7.4f, 4.0f, 13.5f, 5.0f, 5.0f, 5.0f, 5.0f, 5.0f, 5.0f, 5.0f, 5.0f, 5.0f, 5.0f, 5.0f },
    { 12.8f, 15.6f, 14.9f, 14.4f, 13.9f, 26.5f, 32.6f, 26.6f, 26.1f, 25.8f, 27.6f, 26.8f, 26.9f, 26.1f, 21.5f, 21.1f, 21.0f, 20.9f, 20.9f, 17.2f, 17.8f, 17.9f, 18.6f, 15.0f, 15.7f, 17.5f, 11.0f, 11.5f, 12.3f, 13.2f, 15.3f, 13.3f, 16.1f, 19.7f, 22.4f, 27.3f, 28.2f, 24.1f, 22.7f, 19.2f, 13.4f, 14.0f, 11.6f, -5.0f, -1.5f, -1.5f, -1.5f, -1.5f },
    { 12.4f, 11.6f, 11.1f, 25.6f, 31.5f, 30.1f, 32.4f, 23.9f, 25.6f, 24.9f, 24.4f, 23.9f, 23.4f, 23.0f, 16.9f, 16.8f, 16.5f, 16.3f, 15.9f, 17.1f, 16.7f, 16.2f, 16.0f, 15.6f, 12.4f, 12.3f, 12.2f, 12.4f, 10.7f, 11.1f, 11.8f, 8.2f, 8.7f, 8.3f, 8.7f, 9.7f, 9.4f, 8.1f, 8.8f, 9.7f, 8.6f, 10.1f, 14.1f, 13.7f, 17.1f, 15.4f, 14.4f, 13.6f },
    { 35.9f, 10.9f, 10.7f, 28.5f, 19.8f, 26.4f, 25.5f, 28.4f, 23.6f, 28.2f, 28.2f, 26.6f, 24.0f, 26.0f, 25.3f, 24.7f, 19.4f, 18.9f, 18.1f, 16.1f, 16.4f, 12.8f, 13.0f, 13.2f, 13.1f, 11.4f, 11.8f, 11.8f, 8.0f, 8.1f, 8.7f, 9.3f, 9.4f, 7.5f, 8.7f, 9.2f, 10.2f, 9.7f, 15.1f, 18.6f, 22.1f, 22.8f, 22.0f, 19.7f, 14.1f, 12.4f, 9.1f, 9.1f },
};
const float LIPR[5][TAB_N] = {
    { 0.8f, 0.81f, 0.81f, 0.81f, 0.88f, 0.88f, 0.88f, 0.9f, 0.9f, 0.9f, 0.9f, 0.9f, 0.9f, 0.9f, 0.91f, 0.91f, 0.91f, 0.91f, 0.91f, 0.9f, 0.9f, 0.9f, 0.9f, 0.89f, 0.89f, 0.89f, 0.88f, 0.88f, 0.88f, 0.88f, 0.9f, 0.91f, 0.95f, 0.97f, 0.99f, 1.0f, 1.02f, 1.03f, 1.03f, 1.03f, 1.03f, 1.03f, 1.03f, 1.03f, 1.03f, 1.03f, 1.03f, 1.03f },
    { 0.88f, 0.89f, 0.88f, 0.89f, 0.89f, 0.89f, 0.89f, 0.9f, 0.9f, 0.9f, 0.9f, 0.9f, 0.9f, 0.91f, 0.91f, 0.91f, 0.91f, 0.91f, 0.91f, 0.92f, 0.92f, 0.92f, 0.91f, 0.91f, 0.91f, 0.92f, 0.92f, 0.93f, 0.96f, 0.98f, 0.99f, 1.01f, 1.02f, 1.02f, 1.02f, 1.02f, 1.02f, 1.01f, 1.01f, 1.01f, 1.01f, 1.01f, 1.01f, 1.01f, 1.01f, 1.01f, 1.01f, 1.01f },
    { 0.8f, 0.81f, 0.81f, 0.81f, 0.81f, 0.85f, 0.87f, 0.89f, 0.89f, 0.89f, 0.9f, 0.9f, 0.9f, 0.9f, 0.91f, 0.91f, 0.91f, 0.91f, 0.91f, 0.91f, 0.91f, 0.91f, 0.91f, 0.9f, 0.9f, 0.9f, 0.88f, 0.88f, 0.88f, 0.88f, 0.88f, 0.87f, 0.88f, 0.89f, 0.9f, 0.93f, 0.96f, 0.98f, 1.0f, 1.01f, 1.02f, 1.03f, 1.03f, 1.03f, 1.03f, 1.03f, 1.03f, 1.03f },
    { 0.82f, 0.82f, 0.82f, 0.87f, 0.89f, 0.89f, 0.9f, 0.91f, 0.92f, 0.92f, 0.92f, 0.92f, 0.92f, 0.92f, 0.92f, 0.92f, 0.92f, 0.92f, 0.92f, 0.92f, 0.92f, 0.92f, 0.92f, 0.92f, 0.92f, 0.92f, 0.92f, 0.92f, 0.92f, 0.92f, 0.92f, 0.91f, 0.91f, 0.9f, 0.9f, 0.9f, 0.9f, 0.89f, 0.89f, 0.89f, 0.88f, 0.89f, 0.91f, 0.92f, 0.95f, 0.97f, 0.99f, 1.01f },
    { 0.86f, 0.8f, 0.8f, 0.85f, 0.83f, 0.85f, 0.85f, 0.86f, 0.85f, 0.9f, 0.9f, 0.9f, 0.89f, 0.9f, 0.9f, 0.9f, 0.91f, 0.91f, 0.91f, 0.9f, 0.9f, 0.9f, 0.9f, 0.9f, 0.9f, 0.9f, 0.9f, 0.9f, 0.88f, 0.88f, 0.88f, 0.88f, 0.88f, 0.87f, 0.87f, 0.87f, 0.87f, 0.87f, 0.89f, 0.91f, 0.94f, 0.95f, 0.98f, 1.0f, 1.01f, 1.03f, 1.03f, 1.03f },
};
