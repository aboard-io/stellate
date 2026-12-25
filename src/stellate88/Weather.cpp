#include "Insert.h"

namespace s88 {
namespace {
float magnitude(float x) { return x < 0 ? -x : x; }
float unit(float x) { return clampf(x, 0.f, 1.f); }

float read(const int16_t* tape, int length, int i) {
    if (i < 0) i += length;
    if (i >= length) i -= length;
    return tape[i] / 32768.f;
}
}

// The umbrella gets a whole bar on one side before Ida will reconsider.
// The old drop lands before she issues the next forecast.
void Weather::boundary(int64_t tick, float rain) {
    eighth = tick;
    playing = falling;
    grain = 0;
    sky.landed = playing.side;
    sky.impact = playing.weight;
    falling = {};
    if (hold > 0) --hold;
    if (peak > 0.001f && rain > 0) {
        if (!hold) {
            automatic = light > 0.45f ? 1 : -1;
            const int next = umbrella ? umbrella : automatic;
            // First bulletin, correction, then two degrees of certainty.
            if (!sky.issue) sky.issue = 1;
            else if (next != sky.forecast) sky.issue = 2;
            else sky.issue = sky.issue == 3 ? 4 : 3;
            sky.forecast = next;
            hold = 8;
        }
        falling = source;
        falling.side = -sky.forecast;
        falling.size = rain * (0.45f + 0.55f * light);
        falling.weight = peak * falling.size;
    }
    sky.target = falling.side;
    sky.drop = falling.weight;
    peak = light = 0;
}

void Weather::process(const InsertSlot& s, const Clock& clock, double rate,
                      float* left, float* right, int n, int16_t* l, int16_t* r,
                      int capacity, float& wet) {
    if (!capacity) return;
    const float mix = s.type == INS_OFF ? 0.f : unit(s.mix / 100);
    const float wind = unit(s.p[0] / 100), rain = unit(s.p[1] / 100);
    const float fog = unit(s.p[2] / 100), thunder = unit(s.p[3] / 100);
    const float glide = float(1 - s88m::exp(-100 / rate));
    const float release = float(s88m::exp(-5 / rate));
    const float split = float(1 - s88m::exp(-8000 / rate));
    const float dark = float(1 - s88m::exp(-1500 / rate));
    const int duration = int(rate * 0.080), roll = int(rate * 0.64);
    const double step = clock.inc16 > 0 ? clock.inc16 : clock.bpm / (15 * rate);
    // Only future grains follow a hand on the umbrella.
    const int side = s.mode == 1 ? -1 : s.mode == 2 ? 1 : 0;
    if (side != umbrella) {
        umbrella = side;
        const int choice = side ? side : automatic;
        sky.forecast = choice ? choice : -1;
        sky.issue = choice ? 2 : 0;
    }
    if (depth < 0) depth = wind;
    float* channels[] = {left, right};
    int16_t* tape[] = {l, r};

    for (int i = 0; i < n; ++i) {
        if (clock.running) freeStep = clock.pos16 + step * i;
        const double pos = freeStep * 0.5 + 1e-8;
        freeStep += step;
        const int64_t tick = pos > 0 ? int64_t(pos) : 0;
        if (tick != eighth) boundary(tick, rain);
        sky.fall = unit(float(pos - double(tick)));
        wet += glide * (mix - wet);

        float volume = 0, treble = 0;
        for (int c = 0; c < 2; ++c) {
            const float input = channels[c][i];
            const float x = input == input ? clampf(input, -1.f, 1.f) : 0.f;
            tape[c][head] = int16_t(x * 32767);
            low[c] += split * (x - low[c]);
            if (magnitude(x) > volume) volume = magnitude(x);
            if (magnitude(x - low[c]) > treble) treble = magnitude(x - low[c]);
        }
        if (volume > peak) {
            peak = volume;
            source.at = head;
            source.channel = magnitude(left[i]) >= magnitude(right[i]) ? 0 : 1;
            source.onset = level < 0.001f;
        }
        level *= release;
        if (volume > level) level = volume;
        brightness += glide * (treble * 2 / (level + 0.0001f) - brightness);
        if (brightness > light) light = unit(brightness);
        sky.cloud = unit(level * 4);
        sky.fog += glide * (fog * sky.cloud * (1 - unit(brightness)) - sky.fog);

        // A slowly changing read distance, in samples, gives true pitch drift.
        if (level > 0.0001f) phase += (1.8 + unit(brightness) * 2.4) / rate;
        if (phase > 6.283185307) phase -= 6.283185307;
        depth += glide * 0.15f * (wind - depth);
        const float gust = depth * sky.cloud * float(s88m::sin(phase));
        sky.wind += glide * 0.15f * (gust - sky.wind);
        const float lag = float(rate * 0.004) * clampf(depth + sky.wind, 0.f, 2.f);
        const int back = int(lag);
        const float frac = lag - float(back);

        // One booking, even if distance changes during the count.
        if (level < 0.14f) armed = true;
        // Attacks during the rest are spent. Never book the tail of one.
        if (since < 0) sky.seconds = 0;
        if (rest) --rest;
        if (lull && !--lull) sky.storm = 0;
        const bool attack = armed && volume >= 0.32f;
        if (attack) armed = false;
        if (attack && since < 0 && !rest && thunder > 0) {
            sky.storm = sky.storm % 4 + 1;
            lull = int(rate * 8);
            since = 0;
            strike = head;
            booked = thunder;
            sky.seconds = s.p[4] >= 0.5f ? 2 : 1;
            delay = int(rate * sky.seconds + 0.5);
        }
        const int age = since - delay;
        sky.elapsed = since < 0 ? 0.f : float(since / rate);
        sky.hat = age < 0 ? 0.f : float(age + 1) / float(roll);
        const float boom = age < 0 ? 0.f :
            1.65f * booked * unit((1 - sky.hat) * 2);
        sky.splash = playing.side && grain < duration ?
            1 - float(grain) / float(duration) : 0.f;
        // An isolated hit starts exactly on the grid. On a sustained sound
        // open over four ms up to the peak to avoid cutting a cycle in two.
        float grainSample = 0;
        if (sky.splash > 0) {
            const int lead = playing.onset ? 0 : duration / 20;
            const float attack = lead ? unit((1 - sky.splash) * 20) : 1.f;
            const int at = playing.at + grain - lead;
            const float x = read(tape[playing.channel], capacity, at);
            grainSample = x * playing.size * attack * unit(sky.splash * 5);
        }

        for (int c = 0; c < 2; ++c) {
            const float dry = channels[c][i];
            const auto sample = [&](int at) { return read(tape[c], capacity, at); };
            float x = dry;
            if (depth > 0.0001f) {
                const float a = sample(head - back);
                x = a + frac * (sample(head - back - 1) - a);
                x *= 1 + (c ? 0.65f : -0.65f) * sky.wind;
            }
            const bool here = playing.side == (c ? 1 : -1);
            x += grainSample * (here ? 1.f : 0.14f);
            if (boom > 0) {
                const int at = strike + age / 2;
                float hit = sample(at);
                if (age & 1) hit = (hit + sample(at + 1)) * 0.5f;
                x += boom * hit;
            }
            coast[c] += dark * (x - coast[c]);
            x += sky.fog * (coast[c] - x);
            channels[c][i] = dry + wet * (x - dry);
        }
        if (++head == capacity) head = 0;
        // A glance lasts a little longer than the water.
        if (grain < 2 * duration) ++grain;
        else sky.landed = 0;
        if (since >= 0 && ++since >= delay + roll) {
            since = -1;
            rest = int(rate * 3.2) + 1;
        }
    }
}
}
