// SHOUT, CROWD and ANSWER (docs/WILD.md): people who yell. A person is a glottis, a throat of five resonances and a word.
//
// The glottis opens and shuts once a cycle. Effort shuts it faster and holds it shut longer, which is what makes a shout
// bright; it also opens the jaw, so the first resonance climbs. Roughness is what overblown folds do: each cycle's
// length and strength follow from the last by a map with one hump, so as it is pushed the cycles pair off, then go in
// fours, then never repeat, while their average stays on the key. Past that the false folds above join in, one beat to
// two or more of the true ones.
//
// CROWD is up to ten such people, each on their own clock, over a bed for the thousands behind them. ANSWER is eight
// people who each hear only their own pitch in whatever feeds the operator, and shout when they hear it: the
// sympathetic strings of a piano, but people. Nobody here is in unison with anybody.
#include "Wild.h"

namespace s88 {
namespace kind {
namespace {
using namespace wild;

// ---- the words: a throat's first three resonances (hertz, a throat of 17.5 cm), the voice, the breath, the time (ms).
// The formants are the usual published averages for men's vowels (Peterson and Barney 1952) and the glides between
struct Part { float f1, f2, f3, voice, breath, ms; };
struct Word { int n, hold; Part p[5]; }; // (hold: the part a held key stays on; the rest follow when it is let go)
constexpr int nWords = 12;
const Word WORDS[nWords] = {
    { 2, 0, { { 730, 1090, 2440, 1, 0, 140 }, { 640, 1190, 2390, .7f, .1f, 120 } } },                                                                   // AH
    { 3, 1, { { 270, 2200, 2950, .8f, 0, 65 }, { 640, 1760, 2450, 1, 0, 170 }, { 600, 1350, 2400, .75f, .1f, 150 } } },                                  // YEAH
    { 4, 2, { { 520, 1800, 2500, 0, .8f, 70 }, { 560, 1800, 2480, 1, .1f, 90 }, { 470, 1950, 2550, 1, 0, 130 }, { 350, 2150, 2750, .7f, 0, 110 } } },     // HEY
    { 4, 2, { { 260, 1100, 2200, .25f, 0, 28 }, { 420, 1050, 2250, .3f, 1, 16 }, { 520, 900, 2400, 1, 0, 150 }, { 380, 800, 2300, .7f, 0, 120 } } },      // GO
    { 3, 1, { { 500, 950, 2400, 0, .8f, 70 }, { 530, 900, 2400, 1, 0, 150 }, { 390, 800, 2300, .7f, 0, 110 } } },                                        // HO
    { 3, 1, { { 290, 610, 2150, .8f, 0, 80 }, { 320, 880, 2250, 1, 0, 200 }, { 300, 950, 2250, .6f, .1f, 140 } } },                                      // WOO
    { 3, 1, { { 570, 860, 2410, 1, 0, 150 }, { 430, 1900, 2550, 1, 0, 110 }, { 360, 2100, 2700, .7f, 0, 90 } } },                                        // OI
    { 3, 1, { { 270, 2150, 2900, .8f, 0, 60 }, { 520, 920, 2400, 1, 0, 150 }, { 380, 800, 2300, .7f, 0, 110 } } },                                       // YO
    { 3, 1, { { 620, 1200, 2400, 0, .9f, 60 }, { 640, 1190, 2390, 1, .1f, 90 }, { 600, 1200, 2390, 0, .6f, 70 } } },                                     // HUH
    { 3, 1, { { 250, 1450, 2500, .35f, 0, 75 }, { 530, 920, 2400, 1, 0, 170 }, { 380, 800, 2300, .7f, 0, 120 } } },                                      // NO
    { 3, 1, { { 290, 610, 2150, .8f, 0, 90 }, { 560, 900, 2400, 1, 0, 200 }, { 640, 1190, 2390, .6f, .1f, 160 } } },                                     // WHOA
    { 4, 1, { { 600, 1190, 2390, .8f, 0, 25 }, { 660, 1190, 2390, 1, 0, 110 }, { 450, 900, 2200, 0, 0, 55 }, { 500, 1100, 2300, 0, .8f, 25 } } },        // UP
};

struct Person {
    Rng rng;
    double ph;
    float inc, cycT, cycA, x, mean, falseN, falseAt; // (x: the hump map's state; falseN: true cycles to one of the false folds')
    float oq, dOq, jitter, shimmer, map, falseDepth;
    float tiltK, tilt, wet, wetLow, dc, dcX;
    Svf f[5];
    float a1o, a2o, a3o;       // the first resonance while the glottis is open: it leaks into the lungs
    Ramp amp, air, voiced, breath;
    float wait, t;             // seconds until the word begins; seconds into it
    int word, part;
    bool on, let;              // (let: the word has moved past the part it holds)
    float F1, F2, F3, vNow, bNow, scoop, fall;
    float cents, size, late, pace, rough, near, pan, tremPh, tremHz;
    Wander drift, sway;
    float pf;                  // the push heard, followed

    void meet(uint32_t seed, int who, int of) { // a person: who they are, for the note
        rng.s = (seed ^ (uint32_t(who) * 0x9E3779B9u + 0x51ED27u)) | 1;
        for (int i = 0; i < 6; ++i) rng.next();
        x = 0.6f; mean = 0.6f; cycT = cycA = 1; ph = rng.uni(); falseN = 2;
        cents = rng.bi() + 0.35f * rng.bi();
        size = rng.bi(); late = rng.uni(); pace = rng.bi(); rough = rng.uni(); near = rng.uni();
        pan = of > 1 ? clip((float(who) + 0.5f) / float(of) * 2 - 1 + 0.25f * rng.bi(), -1, 1) * ((who * 7 & 1) ? 1.f : -1.f) : 0.f;
        if (who == 0) { cents = 0; size = 0; late = 0; pace = 0; pan = 0; } // (the first is as the knobs say, so one person is in tune)
        tremPh = rng.uni(); tremHz = 4.5f + 2.5f * rng.uni();
        drift.b = rng.bi(); sway.b = rng.bi();
        word = -1; on = false;
    }
    void say(int w, float inSeconds) {
        word = std::clamp(w, 0, nWords - 1); part = 0; t = 0; wait = inSeconds; let = false; on = true; fall = 0;
        scoop = 150 + 200 * rng.uni();
        const Part& p = WORDS[word].p[0];
        if (!(F1 > 0)) { F1 = p.f1; F2 = p.f2; F3 = p.f3; }
    }
};

struct How { // what every person is told at a control block
    float hz, sr, dt, effort, scale, rough, age, speed, jaw;
    int n; bool held;
};

void control(Person& p, const How& h, float cents, float gain) {
    if (p.wait > 0) p.wait -= h.dt;
    float voice = 0, breath = 0;
    const Word& w = WORDS[std::max(0, p.word)];
    if (p.on && p.wait <= 0) {
        const float pace = h.speed * (1 + 0.18f * p.pace);
        p.t += h.dt * 1000 * pace;
        while (p.part < w.n && p.t >= w.p[p.part].ms) {
            if (p.part == w.hold && h.held) { p.t = w.p[p.part].ms; break; }
            p.t -= w.p[p.part].ms;
            if (++p.part > w.hold) p.let = true;
        }
        if (p.part >= w.n) p.on = false;
        else {
            const Part& q = w.p[p.part];
            voice = q.voice; breath = q.breath;
            const float k = 1 - s88m::exp(-h.dt * pace / 0.022f); // (a tongue and a jaw take their time)
            p.F1 += (q.f1 - p.F1) * k; p.F2 += (q.f2 - p.F2) * k; p.F3 += (q.f3 - p.F3) * k;
        }
    }
    { // voice and breath: quick to start, slower to stop
        const float kv = 1 - s88m::exp(-h.dt * h.speed / (voice > p.vNow ? 0.010f : 0.030f)), kb = 1 - s88m::exp(-h.dt * h.speed / 0.008f);
        p.vNow += (voice - p.vNow) * kv; p.bNow += (breath - p.bNow) * kb;
    }
    const float e = clip(h.effort + 0.10f * p.sway.step(p.rng, h.dt * 1.3f), 0, 1);
    // pitch: the key, who they are, a climb into the note, a fall out of it, and never quite still
    p.scoop *= s88m::exp(-h.dt / 0.055f);
    if (p.let) p.fall += (420 - p.fall) * (1 - s88m::exp(-h.dt / 0.22f));
    p.tremPh += h.dt * p.tremHz; p.tremPh -= std::floor(p.tremPh);
    const float wander = (7 + 22 * h.age) * p.drift.step(p.rng, h.dt * 2.6f) + 45 * h.age * h.age * sin1(p.tremPh);
    const float hz = clip(h.hz * s88m::exp2((cents - p.scoop - p.fall + wander) / 1200) * (1 + 0.05f * std::min(p.pf, 2.f)), 12, 0.3f * h.sr);
    p.inc = hz / h.sr;
    // the glottis
    const float oq = 0.74f - 0.40f * e;
    p.dOq = h.n > 0 ? (oq - p.oq) / float(h.n) : 0; if (h.n <= 0) p.oq = oq;
    p.tiltK = poleK(1300 * s88m::exp2(3.6f * e), h.sr);
    p.jitter = 0.0022f + 0.010f * h.age + 0.012f * h.rough;
    p.shimmer = 0.015f + 0.06f * h.age + 0.05f * h.rough;
    const float r = clip(h.rough * (0.8f + 0.4f * p.rough), 0, 1);
    p.map = 2.85f + 1.08f * r;
    p.falseDepth = 0.85f * clip((r - 0.35f) / 0.65f, 0, 1);
    p.falseN = float(std::clamp(int(hz / 85 + 0.5f), 2, 6));
    // the throat. A raised voice opens the jaw, and a jaw never leaves F1 under the note it must carry
    const float s = h.scale * s88m::exp2(0.16f * p.size * h.jaw);
    const float lift = 1 + 0.34f * clip((e - 0.25f) / 0.75f, 0, 1);
    const float f1 = std::max(p.F1 * s * lift, std::min(hz * 1.02f, 1500.f)), f2 = std::max(p.F2 * s, f1 * 1.18f), f3 = std::max(p.F3 * s * (1 - 0.03f * e), f2 * 1.12f);
    p.f[0].set(f1, 70 + 0.05f * f1, h.sr);
    {
        Svf open = p.f[0];
        open.set(f1 * 1.03f, 170 + 0.13f * f1, h.sr);
        p.a1o = open.a1; p.a2o = open.a2; p.a3o = open.a3;
    }
    p.f[1].set(f2, 75 + 0.03f * f2, h.sr);
    // the ring of a voice that carries: as it is raised, the resonances over the second draw together round 3 kHz
    const float ring = 0.30f + 0.70f * e, f4 = std::max((3400 - 480 * ring) * s, f3 * 1.10f), f5 = std::max((4200 - 850 * ring) * s, f4 * 1.10f);
    p.f[2].set(f3, 80 + 0.02f * f3, h.sr);
    p.f[3].set(f4, 130, h.sr);
    p.f[4].set(f5, 190, h.sr);
    const float level = s88m::exp2(-3.2f * (1 - e)); // (19 dB from a murmur to a yell)
    p.amp.to(gain * level * p.vNow, h.n);
    p.air.to(gain * (0.16f * p.bNow * (0.3f + 0.7f * level) + level * p.vNow * (0.034f + 0.09f * (1 - e) * (1 - e) + 0.10f * h.age)), h.n);
}

inline float tick(Person& p, float pm) {
    // the glottis: the flow's slope, x (2 - 3 x) while open, then shut. The step where it shuts is smoothed over two samples
    p.oq += p.dOq;
    const double inc = double(p.inc) * (1 + 0.25 * double(clip(pm, -2, 2))) / double(p.cycT);
    p.ph += inc;
    if (p.ph >= 1) {
        p.ph -= std::floor(p.ph);
        p.x = clip(p.map * p.x * (1 - p.x), 0.02f, 0.98f);
        p.mean += (p.x - p.mean) * 0.04f;
        const float dev = p.x - p.mean;
        p.cycT = clip(1 + 0.45f * dev + p.jitter * p.rng.bi(), 0.6f, 1.5f);
        p.cycA = clip(1 + 0.9f * dev + p.shimmer * p.rng.bi(), 0.1f, 1.8f);
        p.falseAt += 1 / p.falseN;
        if (p.falseAt >= 0.999f) p.falseAt = 0;
    }
    const float ph = float(p.ph), dt = float(inc);
    const bool open = ph < p.oq;
    const float x = ph / p.oq;
    float g = open ? x * (2 - 3 * x) : 0.f;
    { // the band-limited step at the shutting (it climbs by 1)
        const float d = (ph - p.oq) / std::max(dt, 1e-6f);
        if (d >= 0 && d < 1) { const float u = 1 - d; g -= 0.5f * u * u; }
        else if (d < 0 && d > -1) { const float u = 1 + d; g += 0.5f * u * u; }
    }
    const float squeeze = 1 - p.falseDepth * (0.5f + 0.5f * cos1(p.falseAt + ph / p.falseN));
    const float lungs = clip(1 + 0.8f * pm, 0, 3);
    float v = g * p.cycA * squeeze * lungs * p.amp.next();
    p.tilt += p.tiltK * (v - p.tilt);
    const float white = p.rng.bi();
    p.wetLow += 0.12f * (white - p.wetLow);
    const float hiss = (white - p.wetLow) * p.air.next() * lungs * (0.35f + (open ? 1.6f * x * x * (1 - x) * 4 : 0.f)); // (the breath comes in puffs)
    float y = p.tilt + hiss;
    { // the first resonance, open or shut
        Svf& f = p.f[0];
        const float a1 = open ? p.a1o : f.a1, a2 = open ? p.a2o : f.a2, a3 = open ? p.a3o : f.a3;
        const float v3 = y - f.s2, v1 = a1 * f.s1 + a2 * v3, v2 = f.s2 + a2 * f.s1 + a3 * v3;
        f.s1 = snap0(2 * v1 - f.s1); f.s2 = snap0(2 * v2 - f.s2);
        y = v2;
    }
    y = p.f[1].low(y);
    for (int i = 2; i < 5; ++i) y = p.f[i].peak(y, i == 2 ? 0.5f : 0.88f);
    return y;
}

// A throat has resonances without end, and only the first five are worked out: what the rest would lift above 2 kHz (by
// about 28 dB at 4 kHz, for a tube) is put back here, for everybody at once
struct Rest {
    float a[5], g;
    void set(float scale, float sr) { g = sr / (TAU * 2300 * std::max(scale, 0.4f)); }
    float run(float x) { for (float& q : a) { const float d = x - q; q = x; x += g * d; } return x; }
};

int wordOf(float cons) { return std::clamp(int(clip(cons, 0, 100) / 100 * float(nWords - 1) + 0.5f), 0, nWords - 1); }

// ---------------------------------------------------------------- SHOUT: one person to twelve, on the key
constexpr int MOST = 12;
struct Shout {
    Person p[MOST];
    Ramp gain[MOST], fold;
    Pole farL, farR;
    Rest restL, restR;
    NoDc outL, outR;
    float farK, farGain, pf, follow;
    float pan[MOST];
    int run;
    bool said;
};

How howOf(const Ctl& c, float tape) {
    const Op& o = *c.op;
    How h;
    h.sr = float(c.sr); h.n = c.n; h.dt = float(c.n) / h.sr; h.hz = float(c.hz);
    // a harder key is a harder shout; EFFORT says from where to where
    h.effort = clip(clip(c.pos, 0, 1) * (0.62f + 0.38f * c.vel), 0, 1);
    const float up = tape * float(c.note - 60) / 12;
    h.speed = s88m::exp2(clip(up, -3, 3));
    h.scale = s88m::exp2((clip(c.posY, 0, 1) - 0.42f) * 1.15f) * h.speed;
    h.rough = clip(c.posZ, 0, 1);
    h.age = clip(o.breath / 100, 0, 1);
    h.jaw = 1;
    h.held = c.held;
    return h;
}

void blockShout(Mem m, const Ctl& c) {
    Shout& s = big<Shout>(m);
    const Op& o = *c.op;
    const How h = howOf(c, clip(o.sub / 100, 0, 1));
    const float apart = clip(o.detune / 100, 0, 1), want = 1 + clip(o.dens / 100, 0, 1) * float(MOST - 1);
    const int people = std::clamp(int(want + 0.5f), 1, MOST);
    if (!s.said) {
        s.said = true;
        for (int i = 0; i < MOST; ++i) {
            s.p[i].meet(c.seed, i, MOST);
            s.pan[i] = s.p[i].pan;
            s.p[i].say(wordOf(o.cons), s.p[i].late * s.p[i].late * (0.02f + 0.28f * apart) / h.speed);
        }
    }
    s.run = 0;
    const float level = 0.16f / s88m::pow(float(people), 0.42f);
    for (int i = 0; i < MOST; ++i) {
        const bool in = i < people;
        s.gain[i].to(in ? 1.f : 0.f, c.n);
        if (!in && s.gain[i].v < 1e-4f) { s.gain[i].v = s.gain[i].d = 0; continue; }
        s.run = i + 1;
        s.p[i].pf = s.pf;
        How q = h;
        q.held = h.held && !(c.drum && s.p[i].part == WORDS[std::max(0, s.p[i].word)].hold && s.p[i].t > 90);
        control(s.p[i], q, s.p[i].cents * (8 + 230 * apart), level * (i ? 0.6f + 0.4f * s.p[i].near : 1.f));
    }
    const float far = clip(o.damp / 100, 0, 1);
    s.farK = poleK(18000 * s88m::exp2(-3.6f * far), h.sr);
    s.farGain = s88m::exp2(-1.5f * far);
    s.follow = poleK(12, h.sr);
    s.restL.set(h.scale, h.sr); s.restR.set(h.scale, h.sr);
}
void startShout(Mem m, const Ctl& c) { Ctl q = c; q.held = true; blockShout(m, q); }

inline void send(Mem m, float l, float r, float& out) { // a model stereo by itself: the middle, and half the right less the left
    out = 0.5f * (l + r);
    if (m.side != nullptr) *m.side = 0.5f * (r - l);
}

float tickShout(Mem m, float pm) {
    Shout& s = big<Shout>(m);
    const float in = push(pm) * 0.5f;
    s.pf += s.follow * (std::fabs(in) - s.pf);
    float l = 0, r = 0;
    for (int i = 0; i < s.run; ++i) {
        const float y = tick(s.p[i], in) * s.gain[i].next();
        l += y * (1 - 0.7f * s.pan[i]); r += y * (1 + 0.7f * s.pan[i]);
    }
    l = s.farL.low(knee(s.outL.high(s.restL.run(l)) * s.farGain), s.farK);
    r = s.farR.low(knee(s.outR.high(s.restR.run(r)) * s.farGain), s.farK);
    float out;
    send(m, l, r, out);
    return out;
}

// ---------------------------------------------------------------- CROWD: ten who can be told apart, and the thousands
constexpr int FACES = 10;
struct Crowd {
    Person p[FACES];
    float next[FACES], pitch[FACES], gain[FACES];
    int people;
    Rng rng;
    Svf bedL[3], bedR[3];
    float lastL, lastR, farK, farGain, pf, follow, beat, bedF1, bedF2, mood;
    Ramp bed;
    Pole farL, farR;
    Rest restL, restR;
    NoDc outL, outR;
    Wander surge;
    int lastBeat;
    Pole hushL, hushR;
    float held; // (a roar takes a moment to swell, and dies away)
    bool said;
};

void blockCrowd(Mem m, const Ctl& c) {
    Crowd& s = big<Crowd>(m);
    const Op& o = *c.op;
    How h = howOf(c, 0);
    const float many = clip(o.dens / 100, 0, 1), together = clip(o.snap / 100, 0, 1);
    const int pick = std::clamp(int(clip(o.cons, 0, 100) / 100 * float(nWords) + 0.5f), 0, nWords); // (0: each what they like)
    const bool first = !s.said;
    if (first) {
        s.said = true;
        s.rng.s = c.seed | 1;
        for (int i = 0; i < FACES; ++i) {
            s.p[i].meet(c.seed, i + 1, FACES);
            s.next[i] = s.rng.uni() * (1 - together) * 0.9f;
            s.pitch[i] = s.p[i].cents;
            s.gain[i] = 0.45f + 0.55f * s.rng.uni();
        }
        s.lastBeat = -1;
        s.held = together;
        s.surge.b = 0.4f;
    }
    s.beat += h.dt * float(c.bpm) / 60;
    const bool struck = int(s.beat + 1e-4f) != s.lastBeat;
    if (struck) s.lastBeat = int(s.beat + 1e-4f);
    s.people = std::clamp(3 + int(many * 1.6f * FACES), 3, FACES);
    const float lvl = 0.17f / s88m::pow(float(s.people), 0.42f) * (1 - 0.45f * many);
    for (int i = 0; i < s.people; ++i) {
        Person& p = s.p[i];
        const bool chanting = p.late * 0.999f < together; // (each joins in at a point of their own)
        s.next[i] -= h.dt;
        const auto word = [&] { return pick > 0 ? pick - 1 : int(s.rng.next() % uint32_t(nWords)); };
        if (h.held) {
            if (chanting) { if (struck) { p.say(word(), 0.005f + p.near * 0.075f); s.pitch[i] = p.cents; } }
            else if (s.next[i] <= 0) {
                p.say(word(), 0);
                s.pitch[i] = p.cents + 1.2f * s.rng.bi();
                s.next[i] = (0.35f + 1.9f * s.rng.uni()) * (1.5f - 0.9f * h.effort);
            }
        }
        How q = h;
        q.held = p.t < WORDS[std::max(0, p.word)].p[WORDS[std::max(0, p.word)].hold].ms * 0.98f; // (they do not hold a note, they shout)
        p.pf = s.pf;
        control(p, q, s.pitch[i] * (chanting ? 170.f : 520.f), lvl * s.gain[i] * 1.5f);
    }
    // the bed: so many voices that only their throats' average is left, surging as they do
    s.mood += (((pick > 0 ? WORDS[pick - 1].p[WORDS[pick - 1].hold].f1 : 620.f)) - s.mood) * (first ? 1.f : 0.05f);
    s.bedF1 = s.mood * h.scale * (1 + 0.3f * h.effort);
    s.bedF2 = (pick > 0 ? 0.5f * (WORDS[pick - 1].p[WORDS[pick - 1].hold].f2 + 1300) : 1300.f) * h.scale;
    for (int side = 0; side < 2; ++side) {
        Svf* b = side ? s.bedR : s.bedL;
        const float a = side ? 1.03f : 0.98f;
        b[0].set(s.bedF1 * a, 330, h.sr); b[1].set(s.bedF2 / a, 620, h.sr); b[2].set(2700 * h.scale * a, 1300, h.sr);
    }
    const float phase = s.beat - std::floor(s.beat), pulse = s88m::exp(-7 * phase) * (1 - s88m::exp(-60 * phase));
    const float surge = 1 + 0.35f * s.surge.step(s.rng, h.dt * 0.7f);
    s.held += ((h.held ? 1.f : 0.f) - s.held) * (1 - s88m::exp(-h.dt / (h.held ? 0.12f : 0.45f)));
    s.bed.to(s.held * 2.6f * many * std::sqrt(many) * s88m::exp2(-2.4f * (1 - h.effort)) * surge * (1 - together + together * (0.12f + 1.7f * pulse)), c.n);
    const float far = clip(o.damp / 100, 0, 1);
    s.farK = poleK(18000 * s88m::exp2(-3.6f * far), h.sr);
    s.farGain = s88m::exp2(-1.5f * far);
    s.follow = poleK(12, h.sr);
    s.restL.set(h.scale, h.sr); s.restR.set(h.scale, h.sr);
}
void startCrowd(Mem m, const Ctl& c) { Ctl q = c; q.held = true; blockCrowd(m, q); }
float tickCrowd(Mem m, float pm) {
    Crowd& s = big<Crowd>(m);
    const float in = push(pm) * 0.5f;
    s.pf += s.follow * (std::fabs(in) - s.pf);
    float l = 0, r = 0;
    for (int i = 0; i < s.people; ++i) {
        const float y = tick(s.p[i], in);
        l += y * (1 - 0.75f * s.p[i].pan); r += y * (1 + 0.75f * s.p[i].pan);
    }
    l = s.restL.run(l); r = s.restR.run(r);
    const float b = s.bed.next() * clip(1 + 0.8f * in, 0, 3);
    if (b > 1e-5f) { // (pink enough: a crowd's roar falls away over its throats' second resonance)
        const float nl = s.hushL.low(s.rng.bi(), 0.16f), nr = s.hushR.low(s.rng.bi(), 0.16f);
        l += b * (s.bedL[0].band(nl) + 0.6f * s.bedL[1].band(nl) + 0.3f * s.bedL[2].band(nl));
        r += b * (s.bedR[0].band(nr) + 0.6f * s.bedR[1].band(nr) + 0.3f * s.bedR[2].band(nr));
    }
    l = s.farL.low(knee(s.outL.high(l) * s.farGain), s.farK);
    r = s.farR.low(knee(s.outR.high(r) * s.farGain), s.farK);
    float out;
    send(m, l, r, out);
    return out;
}

// ---------------------------------------------------------------- ANSWER: people as sympathetic strings
constexpr int EARS = 8;
struct Answer {
    Person p[EARS];
    Mode ear[EARS][2];
    float heard[EARS], up, down, sens;
    bool said, fed;
    Pole farL, farR;
    Rest restL, restR;
    NoDc outL, outR;
    float farK, farGain;
};
void blockAnswer(Mem m, const Ctl& c) {
    Answer& s = big<Answer>(m);
    const Op& o = *c.op;
    How h = howOf(c, 0);
    static const float AT[EARS] = { 1, 2, 3, 0.5f, 4, 5, 1.5f, 6 };
    const float apart = clip(o.detune / 100, 0, 1), hold = clip(o.damp / 100, 0, 1);
    if (!s.said) {
        s.said = true;
        for (int i = 0; i < EARS; ++i) { s.p[i].meet(c.seed, i, EARS); s.p[i].say(wordOf(o.cons), 0); }
    }
    s.fed = c.fed;
    const float base = h.hz;
    for (int i = 0; i < EARS; ++i) {
        const float hz = base * AT[i];
        h.hz = hz > 1100 ? hz * 0.5f : hz; // (nobody yells over the top of a voice: they take it an octave down)
        for (int k = 0; k < 2; ++k) s.ear[i][k].set(hz * float(k + 1), 0.25f, h.sr, 1);
        // unfed, they shout by themselves, each a little later than the last
        const float want = c.fed ? s.heard[i] : (c.held ? 0.55f : 0.f) * clip(float(c.n > 0 ? 1 : 0), 0, 1);
        How q = h;
        q.held = true;
        q.effort = clip(h.effort * (0.35f + 0.65f * std::min(1.f, want)), 0, 1);
        control(s.p[i], q, s.p[i].cents * (6 + 90 * apart), 0.13f * std::min(1.2f, want) * (i ? 0.75f : 1.f));
    }
    s.sens = 0.012f * s88m::exp2(5 * clip(o.dens / 100, 0, 1));
    s.up = poleK(9, h.sr); s.down = poleK(3 * s88m::exp2(-4 * hold), h.sr);
    s.farK = poleK(14000, h.sr); s.farGain = 1;
    s.restL.set(h.scale, h.sr); s.restR.set(h.scale, h.sr);
}
void startAnswer(Mem m, const Ctl& c) { blockAnswer(m, c); }
float tickAnswer(Mem m, float pm) {
    Answer& s = big<Answer>(m);
    const float in = push(pm);
    float l = 0, r = 0;
    for (int i = 0; i < EARS; ++i) {
        if (s.fed) {
            const float a = s.ear[i][0].tick(in * s.sens), b = s.ear[i][1].tick(in * s.sens);
            const float e = std::min(1.5f, std::fabs(a) + 0.5f * std::fabs(b));
            s.heard[i] += (e > s.heard[i] ? s.up * 6 : s.down) * (e - s.heard[i]);
        }
        if (s.p[i].amp.v < 1e-5f && s.p[i].amp.d <= 0 && s.p[i].air.v < 1e-5f && s.p[i].air.d <= 0) continue; // (silent: nothing to work out)
        const float y = tick(s.p[i], 0);
        l += y * (1 - 0.7f * s.p[i].pan); r += y * (1 + 0.7f * s.p[i].pan);
    }
    l = s.farL.low(knee(s.outL.high(s.restL.run(l))), s.farK);
    r = s.farR.low(knee(s.outR.high(s.restR.run(r))), s.farK);
    float out;
    send(m, l, r, out);
    return out;
}
} // namespace

const Model WILD_SHOUT = { "SHOUT", startShout, blockShout, tickShout };
const Model WILD_CROWD = { "CROWD", startCrowd, blockCrowd, tickCrowd };
const Model WILD_ANSWER = { "ANSWER", startAnswer, blockAnswer, tickAnswer };
} // namespace kind
} // namespace s88
