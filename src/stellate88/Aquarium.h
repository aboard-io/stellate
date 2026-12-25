#pragma once
#include <cstdint>

namespace s88 {
struct Clock;
struct FxCtx;
struct InsertSlot;

struct AquariumReport {
    static constexpr int limit = 12;
    struct Fish {
        float x = 0, depth = 0, side = 0, size = 0, belly = 0;
        float rise = 0, airX = 0, airY = 0, pulse = 0;
    } fish[limit];
    int slot = -1, count = 0, taps = 0, meals = 0;
    float shut = 0;
};

class Aquarium {
public:
    AquariumReport report() const;
    void process(const InsertSlot&, const Clock&, const FxCtx*, double rate,
                 float* left, float* right, int n, int16_t* l, int16_t* r,
                 int capacity, float& wet, bool tap);

private:
    struct Voice {
        AquariumReport::Fish pose;
        int origin = 0, age = 0, period = 0, fade = 0;
        int prior = 0, mealPrior = 0, span = 0, mealSpan = 0;
        int meal = 0, mealLen = 0, swallowed = 0, caught = 0;
        int8_t channel = 0, ear = 0, toward = -1;
        bool waiting = false;
        float lane = 0;
        double play = 0, air = 0;
        float low = 0, dull = 0, gut = 0, peak = 0, share = 1, mealGain = 1;
        float out[2] = {};
    } school[AquariumReport::limit];
    struct Line {
        int pos = 0;
        float low = 0;
    } line[4];
    int head = 0, written = 0, waterWritten = 0, since = 0, hunt = 0, side = 1;
    int meals = 0, taps = 0, knock = 0, lastLen = 0, fastHold = 0;
    float glassTail = 0, ringing = 0;
    float shut = 0, dive = 0, fastEnv = 0, envelope = 0;
    float sink = 0, bubbles = 0, water = 0, appetite = 0;
    float last[2] = {}, tail[2] = {}, steal[2] = {};
    double expected = 0, lastRate = 0;
    bool running = false, ready = false, audible = false;

    void admit(int period, int chord);
    void feed(float hunger, int pull, int bite, int edge);
};
}
