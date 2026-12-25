// SEA, HELICOPTER and SHOT (docs/WILD.md): three things heard out of doors, each by what makes it and what lies between it and you.
// None is a recording, and none is the same twice: what differs each time is drawn from the note's own dice.
//
// SEA: a breaking wave is air beaten into water. The plunge is low and broad; the foam is a crowd of bubbles, each
//   ringing at 3.26 / radius hertz (Minnaert 1933); the wash runs up the beach, thins to a hiss, and drags the stones back.
// HELICOPTER: a blade pushes air aside once a pass (thickness and loading: a low beat with harmonics), and slaps when it
//   cuts the whirl the last blade left (Schmitz and Yu 1986). Then a tail rotor, a gearbox, an engine, and the ground,
//   which sends a second copy a little late: that comb, sliding, is the whoosh of one going over.
// SHOT: a muzzle blast is a jump in pressure that falls through nothing and back (Friedlander 1946). A bullet over the
//   speed of sound lays its own crack ahead of it. What we call a gunshot is mostly the place it is fired in.
#include "Wild.h"

namespace s88 {
namespace kind {
namespace {
using namespace wild;

float knob(float v) { return clip(v / 100, 0, 1); }
void sides(Mem m, float l, float r) { if (m.side != nullptr) *m.side = 0.5f * (r - l); }

// ---------------------------------------------------------------- SEA
constexpr int WAVES = 3, BUBBLES = 8;
struct Breaker { float t, size, pan, run, big; bool on; }; // (t: seconds from the moment it breaks)
struct Sea {
    Rng rng;
    Breaker wave[WAVES];
    Ramp low[2], mid[2], high[2];         // the three voices of the water, each ear
    Pole boom[2], boom2[2], body[2], body2[2], dark[2], air[2];
    Svf wind;
    Wander gust, choppy[2];
    Mode bub[BUBBLES]; float bubPan[BUBBLES];
    float next, scale, froth, frothK, drops, gale, stone, airK, per; // (per: seconds a sample)
    float lowK, midK, highK;
    float gull, gullAt, cry, cryLen, gullPan, gullHz; double gullPh; int cries;
    int at;
    NoDc out[2];
    bool said;
};
void newWave(Sea& s, float t) {
    for (auto& w : s.wave) if (!w.on) {
        w = { t, 0.55f + 0.45f * s.rng.uni(), 0.7f * s.rng.bi(), s.rng.bi(), s.rng.uni(), true };
        return;
    }
}
void setSea(Mem m, const Ctl& c) {
    Sea& s = big<Sea>(m);
    const Op& o = *c.op;
    const float sr = float(c.sr), dt = float(c.n) / sr;
    // the key is the size of the sea: an octave up is a wave half as high, which breaks 1.4 times as fast (Froude)
    s.scale = s88m::exp2((float(c.hz) > 0 ? s88m::log(float(c.hz) / 261.63f) / 0.693147f : 0) * 0.5f);
    const float swell = clip(c.pos, 0, 1), beach = clip(c.posY, 0, 1), far = clip(c.posZ, 0, 1);
    if (!s.said) {
        s.said = true;
        s.rng.s = c.seed | 1;
        for (int i = 0; i < 4; ++i) s.rng.next();
        newWave(s, -0.25f - 0.25f * s.rng.uni()); // (one is about to break as the key goes down)
        newWave(s, 1.4f + s.rng.uni());           // (and one is already running back)
        s.next = 2.6f + 2.2f * s.rng.uni();
        s.gullAt = 1.2f + 6 * s.rng.uni();
        s.frothK = poleK(140, sr);
    }
    const float per = (11.f - 8.5f * knob(o.dens)) / s.scale;
    s.next -= dt;
    if (s.next <= 0) { newWave(s, -1.6f); s.next = per * (0.65f + 0.7f * s.rng.uni()); }
    const float loud = 0.30f + 0.70f * c.vel, drag = knob(o.damp);
    float lo[2] = { 0.05f, 0.05f }, mi[2] = { 0.05f, 0.05f }, hi[2] = { 0.025f, 0.025f };
    s.drops = 0; s.stone = 0;
    for (auto& w : s.wave) if (w.on) {
        w.t += dt * s.scale;
        const float t = w.t, z = w.size * (0.35f + 0.9f * swell);
        // it stands up, falls over, runs up the sand, and goes back
        const float rise = t < 0 ? s88m::exp(t * 2.4f) : 1.f;
        const float plunge = t < 0 ? 0.30f * rise * rise : s88m::exp(-t * (2.1f - 0.9f * w.big)) * std::min(1.f, 0.3f + 9 * t);
        const float wash = t < 0 ? 0.06f * rise : std::min(1.f, 0.10f + 1.7f * t) * s88m::exp(-std::max(0.f, t - 0.5f) * (0.95f - 0.35f * w.big));
        const float back = t < 1.6f ? 0.f : (t - 1.6f) * 1.2f * s88m::exp(-(t - 1.6f) * 0.85f);
        // the break runs along the shore
        const float pan = clip(w.pan + 0.45f * w.run * clip(t, -1, 3), -1, 1);
        for (int e = 0; e < 2; ++e) {
            const float g = z * (1 + (e ? 0.62f : -0.62f) * pan);
            lo[e] += g * (1.5f * plunge + 0.5f * rise * (t < 0 ? 1.f : s88m::exp(-t * 1.5f)));
            mi[e] += g * (1.15f * plunge + 0.55f * wash);
            hi[e] += g * (0.35f * plunge + 0.75f * wash + 0.55f * drag * back);
        }
        s.drops += z * (0.4f * plunge + wash + back);
        s.stone += z * drag * back;
        if (t > 9) w.on = false;
    }
    const float near = 1 - 0.75f * far;
    for (int e = 0; e < 2; ++e) {
        const float lap = 1 + 0.35f * s.choppy[e].step(s.rng, dt * 2.7f);
        s.low[e].to(lo[e] * loud * (1 + 0.5f * far), c.n);
        s.mid[e].to(mi[e] * lap * loud, c.n);
        s.high[e].to(hi[e] * lap * loud * near, c.n);
    }
    s.lowK = poleK(95 * s.scale, sr); s.midK = poleK(620 * s.scale, sr); s.highK = poleK(2600 * std::sqrt(s.scale), sr);
    s.airK = poleK(16000 * s88m::exp2(-4.2f * far), sr);
    // bubbles over sand; stones knocking on a steep beach
    const float rate = s.drops * (30 + 60 * beach) * near * loud;
    if (s.rng.uni() < rate * dt) {
        const int i = s.at = (s.at + 1) % BUBBLES;
        const bool rock = beach > 0.35f && s.rng.uni() < beach * (0.25f + s.stone);
        const float r = s.rng.uni(), hz = rock ? 1500 + 4200 * r : 600 * s88m::exp2(3.2f * r) * s.scale;
        s.bub[i].x = s.bub[i].y = 0;
        s.bub[i].set(hz, rock ? 0.010f + 0.012f * r : 2.4f / std::sqrt(hz), sr, 1);
        s.bub[i].x = (rock ? 0.13f : 0.055f) * (0.3f + 0.7f * s.rng.uni()) * loud * near;
        s.bubPan[i] = s.rng.bi();
    }
    s.gale = 0.20f * knob(o.breath) * (1 + 0.7f * s.gust.step(s.rng, dt * 0.45f)) * loud;
    s.wind.set(330 + 230 * s.gust.a + 260 * s.gust.b * s.gust.t, 240, sr);
    // a gull: long calls that fall, quicker and quicker, from somewhere over the water
    const float gulls = knob(o.sub);
    if (gulls > 0) {
        s.gullAt -= dt;
        if (s.gullAt <= 0 && s.cries == 0) { s.cries = 2 + int(s.rng.uni() * 5); s.gullPan = s.rng.bi(); s.gullHz = 930 + 420 * s.rng.uni(); s.cryLen = 0.42f; s.cry = 0; s.gull = 0.02f + 0.05f * s.rng.uni(); }
        if (s.cries > 0) {
            s.cry += dt;
            if (s.cry >= s.cryLen) { s.cry = 0; s.cryLen = std::max(0.17f, s.cryLen * 0.86f); if (--s.cries == 0) s.gullAt = (3 + 14 * s.rng.uni()) * (1.5f - gulls); }
        }
    }
    s.per = 1 / sr;
}
void startSea(Mem m, const Ctl& c) { setSea(m, c); }
float tickSea(Mem m, float pm) {
    Sea& s = big<Sea>(m);
    const float in = push(pm);
    float ear[2];
    s.froth += s.frothK * (std::fabs(s.rng.bi()) * 2 - s.froth); // (foam is many small breaks, not an even hiss)
    const float rough = 0.35f + 0.65f * s.froth;
    const float gust = s.gale > 0 ? s.wind.band(s.rng.bi()) * s.gale * 3 : 0.f;
    for (int e = 0; e < 2; ++e) {
        const float w = s.rng.bi(), push1 = 1 + 0.3f * in;
        const float b = s.boom2[e].low(s.boom[e].low(w, s.lowK), s.lowK);
        const float q = s.body[e].low(w, s.midK);
        const float mid = s.body2[e].low(w - s.dark[e].low(w, s.midK * 0.35f), s.midK * 1.6f);
        const float hiss = w - s.air[e].low(w, s.highK);
        ear[e] = 14 * b * s.low[e].next() + (1.6f * q + 1.5f * mid) * s.mid[e].next() * rough + 0.42f * hiss * s.high[e].next() * rough;
        ear[e] = ear[e] * push1 + gust;
    }
    for (int i = 0; i < BUBBLES; ++i) {
        const float y = s.bub[i].tick(0), p = s.bubPan[i];
        ear[0] += y * (1 - p); ear[1] += y * (1 + p);
    }
    if (s.cries > 0) {
        const float u = s.cry / s.cryLen, env = std::max(0.f, sin1(0.5f * std::min(1.f, u * 1.25f)));
        const float hz = s.gullHz * (1 + 0.30f * sin1(0.25f + 0.33f * u) - 0.16f * u);
        s.gullPh += double(hz * s.per);
        s.gullPh -= std::floor(s.gullPh);
        const float y = s.gull * env * pulses(float(s.gullPh), 0.45f);
        ear[0] += y * (1 - 0.8f * s.gullPan); ear[1] += y * (1 + 0.8f * s.gullPan);
    }
    for (int e = 0; e < 2; ++e) ear[e] = knee(s.out[e].high(0.9f * ear[e]));
    sides(m, ear[0], ear[1]);
    return 0.5f * (ear[0] + ear[1]);
}

// ---------------------------------------------------------------- HELICOPTER
constexpr int GROUND = 1024;
struct Heli {
    Rng rng;
    double pass, tail, gear, turbine;       // phases, in cycles
    float inc, dInc, run, slap, level, thump, eng, whine, tailG, down, tailR, spool;
    float blade[6]; int blades, now;
    float hit, hitK, hitWas, slapK;
    float ground[GROUND]; int w; Ramp late, bounce, pan, gain, airK;
    float place, swishK, orbit;
    Pole wash, wash2, roar, roar2, air, slapLow;
    Svf hull, slapBand;
    Wander hover, gust, shaft;
    NoDc out;
    float sr;
    bool said;
};
void setHeli(Mem m, const Ctl& c) {
    Heli& s = big<Heli>(m);
    const Op& o = *c.op;
    const float sr = float(c.sr), dt = float(c.n) / sr;
    s.blades = 2 + std::clamp(int(knob(o.snap) * 3.99f), 0, 3);
    if (!s.said) {
        s.said = true; s.sr = sr;
        s.rng.s = c.seed | 1;
        for (int i = 0; i < 4; ++i) s.rng.next();
        for (float& b : s.blade) b = 1 + 0.16f * s.rng.bi(); // (no two blades track alike: the beat inside the beat)
        s.run = o.sub > 0 ? 0.12f : 1.f; s.spool = s.run;
        s.orbit = 0.55f * s.rng.bi();
        s.pass = 0.93; s.hitK = poleK(420, sr);
        s.now = int(s.rng.uni() * float(s.blades));
    }
    // SPIN UP: the turbine first, then the blades after it
    const float slow = 0.05f + 5 * knob(o.sub) * knob(o.sub);
    if (o.sub > 0) {
        const float k = 1 - s88m::exp(-dt / slow);
        s.spool += ((c.held ? 1.f : 0.f) - s.spool) * std::min(1.f, 1.7f * k);
        s.run += (std::max(0.12f, s.spool) - s.run) * k;
    } else s.run = s.spool = 1;
    // FLY: it goes round you. The nearer side of the circle is loud, and coming towards you sharp (Doppler)
    const float fly = clip(c.posZ, 0, 1), far = clip(c.posY, 0, 1);
    s.orbit += dt * (0.05f + 0.13f * fly) * (fly > 0 ? 1.f : 0.f);
    s.orbit -= std::floor(s.orbit);
    const float drift = s.hover.step(s.rng, dt * 0.35f);
    const float over = 14 + 230 * far * far + 3 * drift, wide = 150 * fly;   // metres: height, and half the way across
    const float x = wide * sin1(s.orbit) + 4 * drift, y = 0.35f * wide * (1 + cos1(s.orbit)), r = std::sqrt(over * over + x * x + y * y);
    const float v = s.said && s.place > 0 && dt > 0 ? clip((r - s.place) / dt, -70, 70) : 0.f;
    s.place = r;
    const float dop = 1 / (1 + v / 343);
    // the key: 24 beats of the note to one pass of a blade. Middle C is 10.9 a second, as a two-bladed one flies
    const float inc = clip(float(c.hz), 8, 6000) / 24 * dop * s.run / sr * (1 + 0.004f * s.gust.step(s.rng, dt * 0.8f));
    if (c.n <= 0) { s.inc = inc; s.dInc = 0; } else s.dInc = (inc - s.inc) / float(c.n);
    const float near = 24 / (10 + r), work = s.run * s.run * (0.35f + 0.65f * c.vel);
    s.gain.to(work * std::min(1.6f, std::sqrt(near)) , c.n);
    s.pan.to(clip(x / (r + 1), -1, 1) * 0.75f, c.n);
    // the ground's copy comes 2 h1 h2 / (c r) later, h2 your ears at 1.6 m
    s.late.to(clip(2 * over * 1.6f / (343 * r) * sr, 2, float(GROUND - 4)), c.n);
    s.bounce.to(0.62f * (1 - 0.3f * far), c.n);
    s.airK.to(poleK(14000 * s88m::exp2(-r / 62), sr), c.n);
    const float slap = clip(c.pos, 0, 1);
    s.slap = slap * slap * 2.4f; s.thump = 0.55f + 0.35f * slap;
    s.hitK = poleK(300 + 700 * slap, sr);
    s.slapBand.set(std::min(6000.f, 190 + 260 * slap + 0.6f * float(c.hz)), 420, sr);
    const float jet = knob(o.dens); // ENGINE: pistons, then a turbine
    s.eng = (0.50f + 0.25f * jet) * s.spool; s.whine = jet * 0.045f * s.spool;
    s.tailG = 0.16f * knob(o.cons); s.down = 0.75f * knob(o.breath);
    s.tailR = tame(0.62f, float(c.hz) * 0.25f, sr);
    s.hull.set(170, 130, sr);
    s.level = 0.72f;
}
void startHeli(Mem m, const Ctl& c) { setHeli(m, c); }
float tickHeli(Mem m, float pm) {
    Heli& s = big<Heli>(m);
    const float in = push(pm) * 0.4f;
    s.inc += s.dInc;
    s.pass += double(s.inc) * (1 + 0.3 * double(in));
    if (s.pass >= 1) {
        s.pass -= std::floor(s.pass); s.now = (s.now + 1) % s.blades;
        // the blade meets the last one's whirl squarely, or passes over it
        s.hit += s.blade[s.now] * (0.72f + 0.5f * s.rng.uni());
    }
    const float ph = float(s.pass), white = s.rng.bi();
    // the push of the air: up as the blade comes, down as it leaves, sharper than a sine
    const float beat = sin1(ph) * s88m::exp(-5.5f * ph) * 2.6f * s.blade[s.now] - 0.18f * sin1(ph);
    const float go = s.hit * s.hitK; s.hit -= go;
    const float edge = go - s.hitWas; s.hitWas = go;
    const float slap = s.slapBand.band(go * 9 + edge * 14 + 0.5f * white * s.hit * s.hit);
    // the wash: noise that swells as each blade goes by
    const float swish = 0.30f + 0.95f * s88m::exp(-3.2f * ph);
    const float wash = (s.wash.low(white, 0.11f) - s.wash2.low(white, 0.012f)) * swish * s.down;
    const float roar = s.roar2.low(s.roar.low(s.rng.bi(), 0.020f), 0.020f) * 7 * s.eng * (0.75f + 0.25f * swish);
    s.tail += double(s.inc) * 6;  s.tail -= std::floor(s.tail);   // (two octaves under the key)
    s.gear += double(s.inc) * 96; s.gear -= std::floor(s.gear);   // (two octaves over it)
    float y = s.thump * beat + s.slap * slap + 0.9f * wash + roar;
    y += s.tailG * pulses(float(s.tail), s.tailR);
    if (s.inc * 96 < 0.4f) y += s.whine * (sin1(float(s.gear)) + 0.4f * (s.inc * 144 < 0.4f ? sin1(1.5f * float(s.gear)) : 0.f)) * (0.8f + 0.2f * beat);
    y += 0.5f * s.hull.band(y);
    y = s.air.low(y, s.airK.next()) * s.gain.next();
    s.ground[s.w] = y;
    const float d = s.late.next(); const int i = int(d); const float f = d - float(i);
    const float a = s.ground[(s.w - i + GROUND) % GROUND], b = s.ground[(s.w - i - 1 + GROUND) % GROUND];
    s.w = (s.w + 1) % GROUND;
    y = knee(s.out.high((y + s.bounce.next() * (a + (b - a) * f)) * s.level));
    const float p = s.pan.next();
    sides(m, y * (1 - p), y * (1 + p));
    return y;
}

// ---------------------------------------------------------------- SHOT
constexpr int ECHOES = 7, SHELL = 5;
struct Bang { float t, T, gain, air; };                   // a blast's age and its first half's length, in samples
struct Shot {
    Rng rng;
    Bang bang[2];                                          // the muzzle, and the bullet's own wave
    struct Back { float in, gain, T, k, pan, y, t; } back[ECHOES]; // the place's answers
    float gas, gasK, gasTone, gasFall, tone;
    float tail, tailUp, tailK, tailTo, tailTone, tailFall;
    Pole gasLow, tailLow[2], tailLow2[2], air;
    Mode chest, chest2, shell[SHELL], lock[2];
    float shellIn, shellHit; int bounces;
    float ric, ricHz, ricAt, ricFall, ricSpin, ricGain; double ricPh, spin; float ricPan;
    float airK, per, wait, thunder, roll; // (per: seconds a sample)
    Wander mutter;
    NoDc out[2];
    bool said;
};
void fire(Shot& s, const Ctl& c) {
    const Op& o = *c.op;
    const float sr = float(c.sr), power = clip(c.pos, 0, 1) * (0.45f + 0.55f * c.vel), far = clip(c.posZ, 0, 1), place = clip(c.posY, 0, 1);
    // the key is the gun: an octave down is a barrel twice as wide, whose blast lasts twice as long
    const float size = clip(261.63f / float(c.hz), 0.08f, 8), one = 1 + 0.06f * s.rng.bi();
    const float T = clip(0.00085f * size * (0.7f + 0.6f * power) * one * (1 + 2 * far) * sr, 3, 0.05f * sr);
    const float g = (0.55f + 0.75f * power) * (1 - 0.45f * far);
    s.bang[0] = { 0, T, 1.5f * g, 0 };
    const float crack = knob(o.snap);
    s.bang[1] = { 0, 0.00022f * std::sqrt(size) * sr, 0, 0 };
    if (crack > 0) { // (the bullet gets here first: the further, the sooner)
        const float lead = (0.004f + 0.11f * far) * sr;
        s.bang[0].t = -lead; s.bang[1].gain = 1.1f * crack * g;
    }
    s.gas = 1.05f * g; s.gasK = s88m::exp(-1 / ((0.010f + 0.034f * power) * std::sqrt(size) * (1 + far) * sr));
    s.gasTone = 1; s.gasFall = s88m::exp(-1 / (0.020f * std::sqrt(size) * sr));
    const float hz = clip(float(c.hz) * 0.25f, 24, 900); // (the ground under it: two octaves below the key)
    s.chest.set(hz, 0.16f + 0.10f * power, sr, 1); s.chest2.set(hz * 2.7f, 0.07f, sr, 1);
    s.chest.x = 0.85f * g * (0.4f + 0.6f * power); s.chest2.x = 0.35f * g;
    // the place: a range that swallows it, a room, a street that claps back, a valley that answers late and rolls
    const float room = clip(1 - std::fabs(place - 0.33f) * 3, 0, 1), street = clip(1 - std::fabs(place - 0.62f) * 3.2f, 0, 1), valley = clip((place - 0.72f) * 3.6f, 0, 1);
    const float len = 0.35f + 1.3f * knob(o.damp);
    for (int i = 0; i < ECHOES; ++i) {
        const float u = s.rng.uni(), k = float(i + 1);
        const float near = 0.004f * k * (1 + u), slap = 0.055f * k * (0.85f + 0.3f * u), hill = 0.24f + 0.34f * k * (0.7f + 0.6f * u);
        const float w = room * near + street * slap + valley * hill, on = room + street + valley;
        const float at = on > 0 ? w / on : 0.002f * k;
        auto& b = s.back[i];
        b.in = at * sr;
        b.gain = g * len * (0.50f * room * s88m::exp(-0.25f * k) + 0.55f * street * s88m::exp(-0.42f * k) + 0.42f * valley * s88m::exp(-0.38f * k)) * (0.7f + 0.6f * s.rng.uni());
        b.T = T * (1.4f + 0.5f * k) * (1 + 3 * valley); b.t = -1;
        b.k = poleK(5200 / (1 + 0.35f * k) / (1 + 2.5f * valley), sr);
        b.pan = s.rng.bi();
    }
    s.tail = 0; s.tailTo = g * len * (0.05f + 0.34f * room + 0.24f * street + 0.30f * valley);
    s.tailUp = 1 / ((0.004f + 0.03f * street + 0.35f * valley) * sr);
    s.tailK = s88m::exp(-1 / ((0.05f + 0.16f * room + 0.38f * street + 1.15f * valley) * len * sr));
    s.tailTone = 1; s.tailFall = s88m::exp(-1 / ((0.12f + 0.5f * street + 0.7f * valley) * sr));
    s.roll = valley;
    // a round that strikes a stone goes off tumbling, end over end: it whines, and falls
    if (s.rng.uni() < knob(o.cons) && knob(o.cons) > 0) {
        s.ricAt = (0.05f + 0.11f * s.rng.uni()) * sr; s.ricHz = 2300 + 1900 * s.rng.uni();
        s.ricFall = (0.35f + 0.6f * s.rng.uni()) * sr; s.ricSpin = 34 + 40 * s.rng.uni(); s.ricGain = 0.20f * g; s.ric = 0; s.ricPan = s.rng.bi();
    }
    // the empty case lands
    if (o.sub > 0) {
        s.shellIn = (0.33f + 0.16f * s.rng.uni()) * sr; s.bounces = 4 + int(3 * s.rng.uni()); s.shellHit = 0.16f * knob(o.sub);
        const float f = 3100 * (0.93f + 0.14f * s.rng.uni()) / std::sqrt(clip(size, 0.4f, 4));
        static const float R[SHELL] = { 1, 1.62f, 2.31f, 2.9f, 4.1f };
        for (int i = 0; i < SHELL; ++i) s.shell[i].set(f * R[i], 0.16f / (1 + 0.3f * float(i)), sr, 1 / (1 + 0.4f * float(i)));
    }
    s.lock[0].set(2350, 0.012f, sr, 1); s.lock[1].set(4100, 0.008f, sr, 1); s.lock[0].x += 0.10f * (1 - far); s.lock[1].x += 0.08f * (1 - far);
}
void setShot(Mem m, const Ctl& c) {
    Shot& s = big<Shot>(m);
    const Op& o = *c.op;
    const float sr = float(c.sr), dt = float(c.n) / sr;
    if (!s.said) {
        s.said = true; s.per = 1 / sr;
        s.rng.s = c.seed | 1;
        for (int i = 0; i < 4; ++i) s.rng.next();
        fire(s, c);
        s.wait = 0;
    }
    // AGAIN: more shots while the key is held, so many a beat
    if (o.dens > 4 && c.held) {
        const float every = 60 / float(c.bpm) / perBeat(0.17f + 0.75f * knob(o.dens));
        s.wait += dt;
        if (s.wait >= every) { s.wait -= every; fire(s, c); }
    }
    s.airK = poleK(17000 * s88m::exp2(-3.6f * clip(c.posZ, 0, 1)), sr);
    s.thunder = 1 + s.roll * 0.75f * s.mutter.step(s.rng, dt * 7);
}
void startShot(Mem m, const Ctl& c) { setShot(m, c); }
// Friedlander: straight up, down through nothing at T, and slowly back
inline float blast(Bang& b, float slow) {
    const float t = b.t; b.t += 1;
    if (t < 0 || b.gain == 0) return 0;
    const float u = t / b.T;
    if (u > 12) { b.gain = 0; return 0; }
    return b.gain * (1 - u) * s88m::exp(-slow * u);
}
float tickShot(Mem m, float pm) {
    Shot& s = big<Shot>(m);
    const float w = s.rng.bi(), in = push(pm);
    const bool there = s.bang[0].t >= 0 || s.bang[0].gain == 0;
    float y = blast(s.bang[0], 1.0f) + 0.05f * in;
    // the bullet's wave: up, straight through, and up again, an N
    { Bang& b = s.bang[1]; if (b.gain != 0) { const float u = b.t / b.T; b.t += 1; if (u < 2) y += b.gain * (1 - u); else b.gain = 0; } }
    float place[2] = { 0, 0 };
    if (there) {
        s.gas *= s.gasK; s.gasTone *= s.gasFall;
        y += s.gasLow.low(w, 0.05f + 0.75f * s.gasTone) * s.gas * 1.5f;
        y += s.chest.tick(0) + s.chest2.tick(0);
        y += s.lock[0].tick(0) + s.lock[1].tick(0);
        for (auto& b : s.back) {
            if (b.gain == 0) continue;
            if (b.in > 0) { b.in -= 1; continue; }
            b.t += 1;
            const float u = b.t / b.T, e = s88m::exp(-0.55f * u);
            if (u > 24) { b.gain = 0; continue; }
            // (each comes off something rough: part of it is the blast, part is spread into a rush)
            b.y += b.k * (b.gain * ((1 - u) * s88m::exp(-u) + 0.8f * w * e) - b.y);
            place[0] += b.y * (1 - 0.7f * b.pan); place[1] += b.y * (1 + 0.7f * b.pan);
        }
        if (s.tailTo > 1e-6f) {
            s.tail += (1 - s.tail) * s.tailUp; s.tailTo *= s.tailK; s.tailTone *= s.tailFall;
            const float k = 0.012f + 0.22f * s.tailTone, g = s.tail * s.tailTo * s.thunder * (1.3f + 2.2f * s.roll);
            for (int e = 0; e < 2; ++e) place[e] += s.tailLow2[e].low(s.tailLow[e].low(s.rng.bi(), k), k * 1.6f) * g * 2.4f;
        }
    }
    if (s.ricGain > 0) {
        if (s.ricAt > 0) s.ricAt -= 1;
        else {
            s.ric += 1;
            const float u = s.ric / s.ricFall;
            const float hz = s.ricHz * s88m::exp2(-1.35f * u), spin = s.ricSpin * s88m::exp2(-0.9f * u);
            s.ricPh += double(hz * s.per); s.spin += double(spin * s.per);
            s.ricPh -= std::floor(s.ricPh); s.spin -= std::floor(s.spin);
            const float flap = 0.35f + 0.65f * std::fabs(sin1(float(s.spin)));
            const float z = s.ricGain * std::min(1.f, u * 40) * s88m::exp(-2.6f * u) * flap * (sin1(float(s.ricPh)) + 0.35f * sin1(2 * float(s.ricPh)) + 0.5f * w * s88m::exp(-9 * u));
            const float p = clip(s.ricPan * (0.2f + u), -1, 1);
            place[0] += z * (1 - p); place[1] += z * (1 + p);
            if (u > 2.4f) s.ricGain = 0;
        }
    }
    if (s.bounces > 0) {
        s.shellIn -= 1;
        if (s.shellIn <= 0) {
            for (auto& q : s.shell) q.x += s.shellHit * (0.4f + 0.6f * s.rng.uni()) * q.g;
            s.shellHit *= 0.62f; --s.bounces; s.shellIn = (0.035f + 0.03f * float(s.bounces)) * (0.7f + 0.6f * s.rng.uni()) / s.per;
        }
    }
    for (auto& q : s.shell) place[1] += 0.9f * q.tick(0), place[0] += 0.45f * q.y;
    y = s.air.low(y, s.airK);
    const float l = knee(s.out[0].high(0.62f * (y + place[0]))), r = knee(s.out[1].high(0.62f * (y + place[1])));
    sides(m, l, r);
    return 0.5f * (l + r);
}
} // namespace

const Model WILD_SEA = { "SEA", startSea, setSea, tickSea };
const Model WILD_HELICOPTER = { "HELICOPTER", startHeli, setHeli, tickHeli };
const Model WILD_SHOT = { "SHOT", startShot, setShot, tickShot };
} // namespace kind
} // namespace s88
