#include "Insert.h"

namespace s88 {
namespace {
float absf(float x) { return x < 0 ? -x : x; }
float unit(float x) { return clampf(x, 0, 1); }
float safe(float x) { return std::isfinite(x) ? x : 0; }
float above(float a, float b) { return a > b ? a : b; }
float flush(float x) { return absf(x) < 1e-18f ? 0.f : x; }

float add(float dry, float send) {
    if (send == 0) return dry;
    const float a = absf(dry);
    const float cap = a < 0.99999994f ? 0.99999994f : a + 0.001f;
    const float room = send > 0 ? cap - dry : cap + dry;
    if (room <= 0) return dry;
    return dry + room * s88m::tanh(send / room);
}

float softBus(float x) {
    const float a = absf(x);
    if (a <= 1.5f) return x;
    const float y = 1.5f + 0.5f * s88m::tanh((a - 1.5f) * 2.f);
    return x < 0 ? -y : y;
}

float window(int age, int length, int edge) {
    return unit(float(age) / float(edge)) * unit(float(length - age) / float(4 * edge));
}

// The last quarter second of the insert ring holds four unequal pipes.
// A Householder reflection sends each return back down all four pipes.
struct Water {
    int16_t* data[4];
    int len[4];
    float tone;

    template<class Lines>
    void scatter(Lines& lines, int written, float depth, float* send) const {
        float sum = 0;
        for (int k = 0; k < 4; ++k) {
            auto& pipe = lines[k];
            const float y = written < len[k] ? 0 : data[k][pipe.pos] / 32768.f;
            pipe.low = flush(pipe.low + tone * (y - pipe.low));
            sum += pipe.low;
        }
        for (int k = 0; k < 4; ++k) {
            auto& pipe = lines[k];
            const float feedback = (0.45f + 0.42f * depth) * (pipe.low - sum * 0.5f);
            const float x = send[k & 1] * (k < 2 ? 0.38f : -0.38f) + feedback;
            data[k][pipe.pos] = int16_t(clampf(x, -1, 1) * 32767);
            if (++pipe.pos == len[k]) pipe.pos = 0;
        }
        for (int c = 0; c < 2; ++c)
            send[c] += depth * (lines[c].low - lines[c + 2].low);
    }
};
}

AquariumReport Aquarium::report() const {
    AquariumReport a;
    a.meals = meals;
    a.taps = taps;
    a.shut = shut;
    for (const auto& v : school)
        if (v.period && v.peak > 0 && !v.fade && (audible || v.meal))
            a.fish[a.count++] = v.pose;
    return a;
}

void Aquarium::admit(int period, int chord) {
    since = 0;
    if (chord > AquariumReport::limit) chord = AquariumReport::limit;
    // A following attack closes this piece before it can leak into the
    // previous fish. All readers lag the writer by at least one eighth.
    for (auto& v : school)
        if (v.period && !v.span && v.age) v.span = v.age;
    int seat = 0;
    const float share = 1.f / float(chord);
    for (int k = 0; k < chord; ++k) {
        int pick = -1;
        for (int i = 0; i < AquariumReport::limit; ++i)
            if (!school[i].period) { pick = i; break; }
        if (pick < 0) {
            int bestFade = 1 << 30;
            for (int i = 0; i < AquariumReport::limit; ++i)
                if (school[i].fade && school[i].fade < bestFade) {
                    bestFade = school[i].fade;
                    pick = i;
                }
        }
        if (pick < 0) {
            float best = -1;
            for (int pass = 0; pass < 2 && pick < 0; ++pass)
                for (int i = 0; i < AquariumReport::limit; ++i) {
                    const auto& v = school[i];
                    if (pass == 0 && (v.waiting || v.toward >= 0)) continue;
                    const float score = float(v.age) / float(v.period)
                        + (v.out[0] == 0 && v.out[1] == 0 ? 4.f : 0.f);
                    if (score > best) { best = score; pick = i; }
                }
        }
        auto& v = school[pick];
        if (v.period) {
            steal[0] += v.out[0];
            steal[1] += v.out[1];
            if (v.toward >= 0) school[v.toward].waiting = false;
            if (v.waiting)
                for (auto& u : school)
                    if (u.toward == pick) { u.toward = -1; u.caught = 0; }
        }
        v = {};
        v.share = share;
        // A chord shares a recording. Fan it out in pairs from the two ends.
        v.lane = float(seat++ / 2) * .13f;
        v.period = period;
        v.origin = head;
        v.prior = written;
        v.pose.side = float(side);
        side = -side;
    }
}

// Hunger sets how close they must come. Draw the smaller one into the
// mouth over 55 ms. The panner and filter travel with it until contact.
void Aquarium::feed(float hunger, int pull, int bite, int edge) {
    for (int i = 0; i < AquariumReport::limit; ++i) {
        auto& big = school[i];
        if (!big.period || big.fade || big.meal || big.age < big.period) continue;
        if (big.waiting || big.toward >= 0 || big.age + pull + bite >= 4 * big.period) continue;
        const auto& p = big.pose;
        for (auto& small : school) {
            if (!small.period || small.fade || small.age < small.period) continue;
            if (small.waiting || small.toward >= 0 || small.age + 2 * pull >= 4 * small.period)
                continue;
            if (small.span && small.span < 2 * edge) continue;
            if (small.peak <= 0 || big.peak <= small.peak * (3.f - hunger * 1.92f)) continue;
            const auto& q = small.pose;
            if (absf(p.x - q.x) > (0.12f + 0.25f * hunger) * p.size
                || absf(p.depth - q.depth) > 0.04f + 0.27f * hunger) continue;
            small.toward = int8_t(i);
            big.waiting = true;
            break;
        }
    }
}

void Aquarium::process(const InsertSlot& s, const Clock& clock, const FxCtx* ctx,
                       double rate, float* left, float* right, int n, int16_t* l,
                       int16_t* r, int capacity, float& wet, bool tap) {
    if (!(rate >= 8000 && rate <= 768000) || capacity < rate * 2.5) {
        for (int i = 0; i < n; ++i) {
            left[i] = safe(left[i]);
            right[i] = safe(right[i]);
        }
        return;
    }
    const auto knob = [&](int i) { return unit(safe(s.p[i]) * 0.01f); };
    const float down = knob(0), air = knob(1), hunger = knob(2), wash = knob(3);
    const float mix = s.type == INS_OFF ? 0 : unit(safe(s.mix) * 0.01f);
    const double bpm = clock.bpm > 0 && std::isfinite(clock.bpm) ? clock.bpm : 120;
    const double step = clock.inc16 > 0 && clock.inc16 < 100 && std::isfinite(clock.inc16)
        ? clock.inc16 : bpm / (15 * rate);
    const int period = int(rate * clampf(float(30 / bpm), 0.14f, 0.5f) + 0.5);
    const int edge = int(rate * 0.004), bite = int(rate * 0.23);
    const int pull = int(rate * .055);
    const int rise = int(rate * 0.18), pop = int(rate * 0.028);
    const auto pole = [&](double speed) { return float(1 - s88m::exp(-speed / rate)); };
    const float smooth = pole(90), dull = pole(7500);
    const float fastUp = pole(1200), fastDn = pole(180);
    const float slowUp = pole(75), slowDn = pole(180);
    const float settle = pole(700), surf = pole(5200);
    const int holdLen = int(rate * 0.010);
    const int len = capacity - int(rate * 0.25);
    Water tank {{l + len, r + len, l + len + int(rate * 0.08), r + len + int(rate * 0.08)},
                {int(rate * .0311), int(rate * .0427), int(rate * .0533), int(rate * .0719)},
                pole(14500)};
    int16_t* tape[] = {l, r};
    const auto read = [&](int channel, int origin, int prior, int span, double pos) {
        if (pos < -prior || (span && pos >= span - 1)) return 0.f;
        const int base = pos < int(pos) ? int(pos) - 1 : int(pos);
        int at = origin + base;
        if (at >= len) at -= len;
        if (at < 0) at += len;
        const auto* a = tape[channel];
        const float x = a[at], y = a[at + 1 == len ? 0 : at + 1];
        const float fade = span ? unit(float(span - 1 - pos) / float(edge)) : 1.f;
        return fade * (x + float(pos - base) * (y - x)) / 32768;
    };

    // Keep the period each fish entered with. On a discontinuity make all
    // tape unreadable at once and ramp the last wet sample out to silence.
    const bool placed = clock.running && std::isfinite(clock.pos16);
    const double error = placed ? clock.pos16 - expected : 0;
    const bool rateChanged = ready && (rate != lastRate || len != lastLen);
    if (rateChanged || (ready && (running != clock.running || error < -0.0001 || error > step * 2 + 0.0001))) {
        for (auto& v : school) v = {};
        for (auto& p : line) p = {};
        for (int c = 0; c < 2; ++c) {
            tail[c] = rateChanged ? 0 : last[c];
            steal[c] = 0;
        }
        written = waterWritten = head = hunt = knock = fastHold = 0;
        side = 1;
        fastEnv = envelope = shut = dive = glassTail = ringing = 0;
    }
    if (!written) since = int(rate);
    running = clock.running;
    lastRate = rate;
    lastLen = len;
    expected = (placed ? clock.pos16 : 0) + step * n;
    if (!ready) {
        sink = down;
        water = wash;
        bubbles = air;
        appetite = hunger;
        ready = true;
    }
    wet = unit(safe(wet));
    if (tap) {
        if (++taps == 1000000) taps = 1;
        glassTail = ringing;
        shut = 1;
        knock = int(rate * 0.19);
    }
    const auto* notes = ctx ? ctx->struck : nullptr;
    int next = 0;
    for (int i = 0; i < n; ++i) {
        const float a = safe(left[i]), b = safe(right[i]);
        const float volume = unit(above(absf(a), absf(b)));
        l[head] = int16_t(clampf(a, -1, 1) * 32767);
        r[head] = int16_t(clampf(b, -1, 1) * 32767);
        wet += smooth * (mix - wet);
        if (mix == 0 && wet < 1e-6f) wet = 0;
        sink += smooth * (down - sink);
        bubbles += smooth * (air - bubbles);
        appetite += smooth * (hunger - appetite);
        water += smooth * (wash - water);
        shut = above(0, shut - float(1.5 / rate));
        dive += smooth * (shut * shut - dive);
        if (volume >= fastEnv) {
            fastEnv += fastUp * (volume - fastEnv);
            fastHold = holdLen;
        } else if (fastHold > 0) {
            --fastHold;
        } else {
            fastEnv += fastDn * (volume - fastEnv);
        }

        int chord = 0;
        while (notes && next < notes->n && notes->now[next].at <= ctx->struckFrom + i)
            if (notes->now[next++].at == ctx->struckFrom + i) ++chord;
        const bool attack = fastEnv > 0.002f && fastEnv > envelope * 1.65f;
        const bool sustain = since >= period && volume > 0.001f;
        if (chord) admit(period, chord);
        else if ((attack && since > pull) || sustain)
            admit(period, 1);
        if (since < int(rate)) ++since;
        envelope += (fastEnv > envelope ? slowUp : slowDn) * (fastEnv - envelope);

        // Update poses and complete any swallow before rendering audio so big
        // starts its meal and belly on the exact sample small fades out.
        int live[AquariumReport::limit];
        int active = 0;
        for (int idx = 0; idx < AquariumReport::limit; ++idx) {
            auto& v = school[idx];
            if (!v.period) continue;
            live[active++] = idx;
            auto& p = v.pose;
            if ((v.age < int(rate * .045)
                 || (!v.span && v.age < v.period && (v.peak < .001f || fastEnv > v.peak * .45f)))
                && volume > v.peak) {
                v.peak = volume;
                v.channel = absf(a) >= absf(b) ? 0 : 1;
                p.size = 0.25f + 0.75f * unit(3 * volume / (0.6f + 2 * volume));
            }
            const float life = float(v.age) / float(4 * v.period);
            const float arc = life * (1.6f - life * 0.6f);
            p.depth = unit(arc + (1 - arc) * (0.12f * p.size * arc + 0.35f * dive));
            p.x = p.side * (1.45f * arc - 0.83f + v.lane * (1 - arc));
            if (v.toward >= 0 && school[v.toward].period) {
                auto& big = school[v.toward];
                const float u = unit(float(++v.caught) / float(pull));
                p.x += u * (big.pose.x + .06f * big.pose.side - p.x);
                p.depth += u * (big.pose.depth - p.depth);
                if (v.caught == pull) {
                    // Keep the little one's tape address after its voice is free.
                    big.waiting = false;
                    big.swallowed = v.origin;
                    big.ear = v.channel;
                    big.mealPrior = v.prior;
                    big.mealSpan = v.span;
                    const int avail = v.span ? int(double(v.span) / 0.80) : bite;
                    big.mealLen = avail < bite ? (avail < 2 * edge ? 2 * edge : avail) : bite;
                    big.meal = big.mealLen;
                    big.gut = 0;
                    big.mealGain = (v.peak > 0.001f ? clampf(0.45f / v.peak, 1.f, 2.8f) : 1.f)
                        / big.share;
                    v.fade = 2 * edge;
                    if (++meals == 1000000) meals = 1;
                }
            }
        }

        const float echoGain = .75f * sink + .5f * water + .2f * appetite;
        float send[2] = {};
        for (int c = 0; c < 2; ++c) {
            steal[c] = flush(steal[c] * (1 - settle));
            send[c] = steal[c];
        }
        if (active) {
            const float bend = 0.62f * sink * sink * sink;
            for (int m = 0; m < active; ++m) {
                auto& v = school[live[m]];
                auto& p = v.pose;
                const float gain = v.fade ? float(v.fade) / float(2 * edge) : 1.f;
                const int pass = v.age / v.period;
                const int age = v.age % v.period;
                const int span = v.period < bite ? v.period : bite;
                const int lead = v.prior < edge ? v.prior : edge;
                float y = 0;
                p.pulse = 0;
                if (pass && age < span && echoGain > 0.0001f) {
                    if (!age) v.play = v.low = 0;
                    // Keep the shallow end close to concert pitch.
                    const float speed = 1 - bend * p.depth - 0.25f * dive;
                    const double pos = age < lead ? age - lead : v.play;
                    const float x = read(v.channel, v.origin, v.prior, v.span, pos);
                    if (age >= lead) v.play += speed;
                    const float bright = 1 - p.depth;
                    const float tone = 1500 + 49000 * bright * bright;
                    v.low = flush(v.low + float(tone / (tone + rate)) * (x - v.low));
                    p.pulse = window(age, span, edge) * (pass == 1 ? 1.f : pass == 2 ? .62f : .38f);
                    y = v.low * p.pulse * echoGain;
                }
                if (v.meal) {
                    const int time = v.mealLen - v.meal;
                    const int maxLead = int(v.mealPrior / 0.80);
                    const int mLead = maxLead < edge ? maxLead : edge;
                    const float x = read(v.ear, v.swallowed, v.mealPrior,
                                         v.mealSpan, (time - mLead) * .80);
                    v.gut = flush(v.gut + dull * (x - v.gut));
                    const float env = window(time, v.mealLen, edge);
                    p.belly = unit(float(time + 1) / float(edge))
                        * unit(float(v.mealLen - time) / float(4 * edge));
                    y += 1.35f * v.gut * env * v.mealGain;
                    if (!--v.meal) p.belly = 0;
                }
                const int bead = v.age - v.period - int(rate * .085);
                float hiss = 0;
                p.rise = 0;
                if (bead >= 0 && bead < rise + 4 * pop) {
                    if (!bead) { p.airX = p.x; p.airY = p.depth; }
                    const float u = float(bead) / float(rise);
                    if (bubbles > .001f) {
                        p.rise = u;
                        if (bead < rise) {
                            const double pos = bead < lead ? bead - lead : v.air;
                            const float x = read(v.channel, v.origin, v.prior, v.span, pos);
                            if (bead >= lead) v.air += 1.08 + 0.93 * u;
                            v.dull = flush(v.dull + surf * (x - v.dull));
                            hiss = (x - .78f * v.dull) * window(bead, rise, edge);
                        } else if (bead < rise + pop) {
                            const double t = (bead - rise) / rate;
                            hiss = float(s88m::sin(t * (7600 + 90000 * t)) * s88m::exp(-215 * t))
                                * v.peak * .32f;
                        }
                    }
                }
                for (int c = 0; c < 2; ++c) {
                    const float pan = c ? 1.f : -1.f;
                    const float voice = gain * v.share * ((.74f + pan * p.x * .55f) * y
                        + (.65f + pan * p.airX * .5f) * hiss * bubbles);
                    v.out[c] = voice;
                    send[c] += voice;
                }
                if (++v.age >= 4 * v.period || (v.fade && !--v.fade)) v.period = 0;
            }
        }
        if (--hunt <= 0) {
            if (active >= 2 && appetite > 0) feed(appetite, pull, bite, edge);
            hunt = int(rate * .002);
        }
        for (int c = 0; c < 2; ++c) send[c] = softBus(send[c]);
        if (water > 0.0001f) {
            tank.scatter(line, waterWritten, water, send);
            if (waterWritten < len) ++waterWritten;
        } else if (waterWritten) {
            for (auto& p : line) p = {};
            waterWritten = 0;
        }
        float glass = 0;
        if (knock > 0) {
            const double t = (int(rate * .19) - knock--) / rate;
            glass = float((.23 * s88m::sin(5130 * t) + .09 * s88m::sin(13127 * t))
                * s88m::exp(-36 * t));
        }
        glassTail = flush(glassTail * (1 - settle));
        ringing = flush(glassTail + glass);
        for (int c = 0; c < 2; ++c) {
            tail[c] *= 1 - settle;
            if (absf(tail[c]) < 1e-9f) tail[c] = 0;
            last[c] = flush(tail[c] + wet * (send[c] + ringing));
        }
        left[i] = add(a, last[0]);
        right[i] = add(b, last[1]);
        if (++head >= len) head = 0;
        if (written < len) ++written;
    }
    sink = flush(sink);
    bubbles = flush(bubbles);
    appetite = flush(appetite);
    water = flush(water);
    dive = flush(dive);
    fastEnv = flush(fastEnv);
    envelope = flush(envelope);
    audible = sink > 0.001f || bubbles > 0.001f || appetite > 0.001f || water > 0.001f;
}
}
