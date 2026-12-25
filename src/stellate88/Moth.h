#pragma once
#include "S88Fft.h"

namespace s88 {
struct InsertSlot;

struct MothReport {
    static constexpr int ribs = 48, places = 8;
    int slot = -1, bites = 0, starts = 0;
    float light = 2000, lamp = 2000, flight = 2000;
    float wing = 0, awake = 0, wild = 0, chew = 0, fray = 0;
    float wool[ribs] = {};
    struct Cut { float hz = 0, depth = 0; } holes[places];
};

class Moth {
public:
    explicit Moth(double rate);
    void reset();
    void process(const InsertSlot&, float* left, float* right, int n, int hand, float& wet);
    MothReport view;

private:
    // Unity at the centre, with no delay in the dry path.
    struct Band {
        float a = 0, b = 0, k = 0;
        float p[2] = {}, q[2] = {};
        void tune(float g, float width);
        void tuneHz(float hzNorm, float width);
        float take(float x, int c);
    };
    struct Hole {
        float hz = 0, size = 0, depth = 0;
        Band centre, edge;
    };
    struct Flight {
        int head = 0, filled = 0, hop = 0, peak = 0;
        float level = 0, hold = 0, lock = 0, rest = 0;
        float dwell = 0, signal = 0;
        float logPos = 10.965784f, lastLamp = 2000, lampLog = 10.965784f;
        float phase = 0, flutter = 0, appetite = 0;
        float g = 0, turn = 0, w = .24f, width = .24f, pull = 0;
        float quarter[2] = {}, touch = 0;
        Band wing;
        Hole holes[MothReport::places];
    } f;

    double sr;
    FftPlan fft;
    static constexpr int limit = 2048;
    float tape[2][limit], window[limit], power[limit/2 + 1];
    int rib[limit/2 + 1];
    void listen();
    void bite(float hz);
};
}
