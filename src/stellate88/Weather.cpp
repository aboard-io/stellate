#include "Insert.h"

namespace s88 {
namespace {
float magnitude(float x) { return x < 0 ? -x : x; }
float finite(float x) { return std::isfinite(x) ? x : 0.f; }
float unit(float x) { return std::isfinite(x) ? clampf(x, 0.f, 1.f) : 0.f; }

float read(const int16_t* tape, int length, int i) {
    i %= length;
    if (i < 0) i += length;
    return tape[i] / 32768.f;
}

float softClip(float x) {
    constexpr float knee = 0.85f, headroom = 0.135f;
    const float a = magnitude(x);
    if (a <= knee) return x;
    const float y = knee + headroom * s88m::tanh((a - knee) / headroom);
    return x < 0 ? -y : y;
}

// Smooth headroom-aware saturation; returns base bit-exact when extra is zero.
float addSoft(float base, float extra) {
    if (extra == 0.f) return base;
    const float a = magnitude(base);
    const float cap = a < 0.985f ? 0.985f
        : a < 0.9999f ? 0.5f * (a + 1.f) : a + 0.001f;
    const float room = extra > 0.f ? cap - base : cap + base;
    return base + room * s88m::tanh(extra / room);
}
}

void Weather::stopGrain() {
    if (playing.side && grain < playing.dur) {
        fading = playing;
        fadeGrain = grain;
        fadeLeft = fadeLen;
    }
    playing = {};
    grain = 0;
    sky.splash = 0;
    sky.landed = 0;
}

// The umbrella gets a whole bar on one side before Ida will reconsider.
// The old drop lands before she issues the next forecast.
void Weather::boundary(int64_t tick, float rain, int barTicks, int dur, int cap) {
    eighth = tick;
    if (playing.side && grain < playing.dur) stopGrain();
    if (falling.side && falling.age < cap - dur) {
        playing = falling;
        playing.dur = dur;
    } else {
        playing = {};
    }
    grain = 0;
    sky.landed = playing.side;
    sky.impact = playing.weight;
    falling = {};
    if (hold > 0) --hold;
    if (peak > 0.001f && rain > 0 && source.age < cap - dur) {
        if (!hold) {
            automatic = light > 0.45f ? 1 : -1;
            const int next = umbrella ? umbrella : automatic;
            // First bulletin, correction, then two degrees of certainty.
            if (!sky.issue) sky.issue = 1;
            else if (next != sky.forecast) sky.issue = 2;
            else sky.issue = sky.issue == 3 ? 4 : 3;
            sky.forecast = next;
            hold = barTicks;
        }
        falling = source;
        falling.side = -sky.forecast;
        falling.size = rain * (0.45f + 0.55f * light);
        falling.weight = peak * falling.size;
    }
    sky.target = falling.side;
    sky.drop = falling.weight;
    peak = light = 0;
    source = {};
}

void Weather::process(const InsertSlot& s, const Clock& clock, double rate,
                      float* left, float* right, int n, int16_t* l, int16_t* r,
                      int capacity, float& wet) {
    if (!capacity || !std::isfinite(rate) || rate <= 0) return;
    if (!std::isfinite(wet)) wet = 0.f;
    const float mix = s.type == INS_OFF ? 0.f : unit(s.mix / 100);
    const float wind = unit(s.p[0] / 100), rain = unit(s.p[1] / 100);
    const float fog = unit(s.p[2] / 100), thunder = unit(s.p[3] / 100);
    const int div = !std::isfinite(s.p[5]) ? 1
        : s.p[5] < 0.5f ? 0 : s.p[5] < 1.5f ? 1 : s.p[5] < 2.5f ? 2 : 1;
    const double gridScale = div == 0 ? 0.25 : div == 2 ? 1.0 : 0.5;
    const int barTicks = div == 0 ? 4 : div == 2 ? 16 : 8;
    const float glide = float(1 - s88m::exp(-100 / rate));
    const float release = float(s88m::exp(-5 / rate));
    const float split = float(1 - s88m::exp(-8000 / rate));
    const float dark = float(1 - s88m::exp(-1500 / rate));
    const int duration = int(rate * 0.080), roll = int(rate * 0.64);
    fadeLen = int(rate * 0.004) > 1 ? int(rate * 0.004) : 1;
    const double bpm = std::isfinite(clock.bpm) && clock.bpm > 0 ? clock.bpm : 120.0;
    const double step = clock.inc16 > 0 && std::isfinite(clock.inc16)
        ? clock.inc16 : bpm / (15.0 * rate);
    // Only future grains follow a hand on the umbrella.
    const int side = s.mode == 1 ? -1 : s.mode == 2 ? 1 : 0;
    if (side != umbrella) {
        const int prev = sky.forecast;
        umbrella = side;
        const int choice = side ? side : automatic;
        sky.forecast = choice ? choice : -1;
        if (!side) hold = 0;
        if (sky.issue && sky.forecast != prev) {
            sky.issue = 2;
            if (side) hold = barTicks;
        }
    }
    if (depth < 0) depth = wind;
    float* channels[] = {left, right};
    int16_t* tape[] = {l, r};

    const auto grainAt = [&](const Drop& d, int g) -> float {
        if (!d.side || g >= d.dur || d.dur <= 0) return 0.f;
        const float sp = 1.f - float(g) / float(d.dur);
        const int lead = d.onset ? 0 : d.dur / 20;
        const float attack = lead ? unit((1.f - sp) * 20.f) : 1.f;
        const int at = d.at + g - lead;
        const float x = read(tape[d.channel], capacity, at);
        return x * d.size * attack * unit(sp * 5.f);
    };

    for (int i = 0; i < n; ++i) {
        const bool hasPos = clock.running && std::isfinite(clock.pos16);
        const double expected = freeStep;
        const double now = hasPos ? clock.pos16 + step * i : freeStep;
        const bool transportJump = started && (
            clock.running != wasRunning
            || (hasPos && (now < expected - 1e-4 || now > expected + step * 2 + 1e-4))
            || (lastBpm > 0 && magnitude(float(bpm - lastBpm)) > float(lastBpm) * 0.05f));
        if (!started) {
            started = true;
            wasRunning = clock.running;
            lastBpm = bpm;
            lastDiv = div;
            freeStep = hasPos ? clock.pos16 : 0.0;
            const double p0 = freeStep * gridScale + 1e-8;
            eighth = p0 > 0 ? int64_t(p0) : 0;
        } else if (transportJump) {
            wasRunning = clock.running;
            lastBpm = bpm;
            lastDiv = div;
            if (hasPos) freeStep = now;
            const double p0 = freeStep * gridScale + 1e-8;
            eighth = p0 > 0 ? int64_t(p0) : 0;
            stopGrain();
            falling = {};
            source = {};
            peak = light = 0;
            sky.target = 0;
            sky.drop = 0;
            rest = 0;
            if (since >= 0) {
                if (since < delay) {
                    since = -1;
                    sky.seconds = 0;
                    sky.elapsed = 0;
                    sky.hat = 0;
                } else if (!boomFade) {
                    boomFade = fadeLen;
                }
            }
        } else {
            wasRunning = clock.running;
            lastBpm = bpm;
            if (hasPos) freeStep = now;
            if (div != lastDiv) {
                lastDiv = div;
                const double p0 = freeStep * gridScale + 1e-8;
                eighth = p0 > 0 ? int64_t(p0) : 0;
                stopGrain();
                falling = {};
                source = {};
                peak = light = 0;
                sky.target = 0;
                sky.drop = 0;
            }
        }
        const double pos = freeStep * gridScale + 1e-8;
        freeStep += step;
        const int64_t tick = pos > 0 ? int64_t(pos) : 0;
        if (tick != eighth) boundary(tick, rain, barTicks, duration, capacity);
        sky.fall = unit(float(pos - double(tick)));
        wet += glide * (mix - wet);

        float dry[2] = { finite(channels[0][i]), finite(channels[1][i]) };
        float volume = 0, treble = 0;
        for (int c = 0; c < 2; ++c) {
            const float x = clampf(dry[c], -1.f, 1.f);
            tape[c][head] = int16_t(x * 32767);
            low[c] += split * (x - low[c]);
            if (magnitude(x) > volume) volume = magnitude(x);
            if (magnitude(x - low[c]) > treble) treble = magnitude(x - low[c]);
        }
        if (peak > 0) ++source.age;
        if (falling.side) ++falling.age;
        if (volume > peak) {
            peak = volume;
            source.at = head;
            source.age = 0;
            source.channel = magnitude(dry[0]) >= magnitude(dry[1]) ? 0 : 1;
            source.onset = level < 0.001f;
        }
        level *= release;
        if (volume > level) level = volume;
        brightness += glide * (treble * 2 / (level + 0.0001f) - brightness);
        if (brightness > light) light = unit(brightness);
        sky.cloud = unit(level * 4);
        sky.fog += glide * (fog * sky.cloud * (1 - unit(brightness)) - sky.fog);

        // Wind bends pitch and pans in place (scaled by wet) so partial mixes stay sharp.
        if (level > 0.0001f) phase += (1.8 + unit(brightness) * 2.4) / rate;
        if (phase > 6.283185307) phase -= 6.283185307;
        depth += glide * 0.15f * (wind - depth);
        const float gust = depth * sky.cloud * float(s88m::sin(phase));
        sky.wind += glide * 0.15f * (gust - sky.wind);
        const float windMix = depth * wet;
        const float lag = float(rate * 0.004) * clampf(windMix + sky.wind * wet, 0.f, 2.f);
        const int back = int(lag);
        const float frac = lag - float(back);
        const float pan = clampf(sky.wind * wet * 0.65f, -0.65f, 0.65f);
        const float angle = (1.f + pan) * 0.785398163f;
        const float panGain[2] = {
            s88m::cos(angle) * 1.41421356f,
            s88m::sin(angle) * 1.41421356f,
        };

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
            strikeOnset = prevVol < 0.02f;
            boomFade = 0;
            booked = thunder;
            sky.seconds = std::isfinite(s.p[4]) && s.p[4] >= 0.5f ? 2 : 1;
            delay = int(rate * sky.seconds + 0.5);
        }
        prevVol = volume;
        const int age = since - delay;
        sky.elapsed = since < 0 ? 0.f : float(since / rate);
        sky.hat = since < 0 || age < 0 ? 0.f : float(age + 1) / float(roll);
        float boom = 0.f;
        if (since >= 0 && age >= 0) {
            const float attackEnv = strikeOnset ? 1.f : unit(float(age) / float(fadeLen));
            const float tailEnv = unit((1.f - sky.hat) * 2.f);
            const float abortEnv = boomFade > 0 ? float(boomFade) / float(fadeLen) : 1.f;
            boom = 1.25f * booked * attackEnv * tailEnv * abortEnv;
        }
        sky.splash = playing.side && grain < playing.dur
            ? 1.f - float(grain) / float(playing.dur) : 0.f;
        const float grainSample = grainAt(playing, grain);
        const float fadeSample = fadeLeft > 0
            ? grainAt(fading, fadeGrain) * (float(fadeLeft) / float(fadeLen)) : 0.f;

        for (int c = 0; c < 2; ++c) {
            const auto sample = [&](int at) { return read(tape[c], capacity, at); };
            float base = dry[c];
            if (windMix > 0.0001f) {
                const float a = sample(head - back);
                base = (a + frac * (sample(head - back - 1) - a)) * panGain[c];
                const float clipBlend = unit(windMix * 20.f);
                base += clipBlend * (softClip(base) - base);
            }
            coast[c] += dark * (base - coast[c]);
            const float out = base + (sky.fog * wet) * (coast[c] - base);
            float extra = 0.f;
            if (grainSample != 0.f) {
                const bool here = playing.side == (c ? 1 : -1);
                extra += grainSample * (here ? 1.f : 0.14f);
            }
            if (fadeSample != 0.f) {
                const bool here = fading.side == (c ? 1 : -1);
                extra += fadeSample * (here ? 1.f : 0.14f);
            }
            if (boom > 0.f) {
                const int at = strike + age / 2;
                float hit = sample(at);
                if (age & 1) hit = (hit + sample(at + 1)) * 0.5f;
                extra += boom * hit;
            }
            channels[c][i] = addSoft(out, wet * extra);
        }
        if (++head == capacity) head = 0;
        if (fadeLeft > 0) {
            ++fadeGrain;
            if (--fadeLeft == 0) fading = {};
        }
        // A glance lasts a little longer than the water.
        if (playing.dur > 0 && grain < 2 * playing.dur) ++grain;
        else sky.landed = 0;
        if (boomFade > 0 && --boomFade == 0) {
            since = -1;
            sky.seconds = 0;
            sky.elapsed = 0;
            sky.hat = 0;
        }
        if (since >= 0 && ++since >= delay + roll) {
            since = -1;
            boomFade = 0;
            rest = int(rate * 3.2) + 1;
        }
    }
}
}
