// Weather shares the insert's three-second stereo ring. All other state lives here.
#pragma once
#include <cstdint>

namespace s88 {
struct Clock;
struct InsertSlot;

struct WeatherReport {
    int issue = 0;
    int slot = -1, forecast = -1, landed = 0, seconds = 0;
    int target = 0, storm = 0;
    float impact = 0;
    float cloud = 0, wind = 0, fog = 0, drop = 0, fall = 0, splash = 0;
    float elapsed = 0, hat = 0;
};

class Weather {
public:
    WeatherReport sky;
    void process(const InsertSlot&, const Clock&, double rate, float* left, float* right,
                 int n, int16_t* l, int16_t* r, int capacity, float& wet);

private:
    struct Drop {
        int at = 0, side = 0, channel = 0, age = 0, dur = 0;
        bool onset = false;
        float size = 0, weight = 0;
    } source, falling, playing, fading;

    int head = 0, grain = 0, fadeGrain = 0, fadeLeft = 0, fadeLen = 1, hold = 0;
    int umbrella = 0, automatic = 0, lastDiv = -1;
    int rest = 0, lull = 0;
    int strike = 0, since = -1, delay = 0, boomFade = 0;
    bool strikeOnset = false, started = false, wasRunning = false;
    float depth = -1, booked = 0, prevVol = 0;
    float peak = 0, light = 0, level = 0, brightness = 0;
    float low[2] = {}, coast[2] = {};
    double phase = 0, freeStep = 0, lastBpm = 0;
    int64_t eighth = -1;
    bool armed = true;

    void boundary(int64_t tick, float rain, int barTicks, int dur, int cap);
    void stopGrain();
};
}
