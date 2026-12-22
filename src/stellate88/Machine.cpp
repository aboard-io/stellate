// GEARS, PRESS, STEAM and BRAKE (docs/WILD.md): machinery as instruments. Each keeps the song's time (its shaft turns so
// many times a beat) and is tuned to the key, by building the machine to suit: the gear has the number of teeth that puts
// its mesh on the note, the press an anvil of that pitch, the whistle a bell of that length, the brake a disc.
//
// What a machine's sound is made of is an old engineering subject (Randall, Vibration-based Condition Monitoring, 2011):
// teeth meeting, a tone and its harmonics; everything that happens once a turn, sidebands a turn apart round each; and
// rollers passing a flaw, taps at a rate no whole number of the turn, each ringing the casing.
#include "Wild.h"

namespace s88 {
namespace kind {
namespace {
using namespace wild;

// a clock that keeps to the beat: turns since the note began, at so many a beat, slowed while it runs up or down
struct Shaft {
    double at; float per, d;
    void to(float turnsASample, int n) { if (n <= 0) { per = turnsASample; d = 0; } else d = (turnsASample - per) / float(n); }
    bool step(float gain) { per += d; const double was = at; at += double(per) * double(gain); return std::floor(at) != std::floor(was); }
    float turn() const { return float(at - std::floor(at)); }
};

// ---------------------------------------------------------------- GEARS
constexpr int CASE = 6;
struct Gears {
    Rng rng;
    Shaft shaft;
    double mesh, bear;
    float teeth, teeth2, load, wear, speed, run, runK;
    float toothA[64], toothB[64]; // (each tooth's own error, the same every turn: the wear is in the machine, not in the moment)
    int tooth;
    float err, errTo, errK;
    Mode box[CASE], race[2];
    float nextTap, tapK, belt, beltAt, beltK, grit, inc, dInc, pf;
    Pole rub, soft;
    NoDc out;
    bool said;
};
void setGears(Mem m, const Ctl& c) {
    Gears& s = big<Gears>(m);
    const Op& o = *c.op;
    const float sr = float(c.sr), dt = float(c.n) / sr;
    const float turns = perBeat(clip(o.dens / 100, 0, 1)) * float(c.bpm) / 60; // turns a second
    const float hz = clip(float(c.hz), 12, 0.2f * sr);
    if (!s.said) {
        s.said = true;
        s.rng.s = 0x6A09E667u; // (the same machine every time it is started)
        for (int i = 0; i < 64; ++i) { s.toothA[i] = s.rng.bi(); s.toothB[i] = s.rng.bi(); }
        s.rng.s = c.seed | 1;
        s.run = o.sub > 0 ? 0.02f : 1.f;
        s.nextTap = 0.3f;
        s.errK = poleK(900, sr);
    }
    // the gear is cut to the note: the whole number of teeth nearest it at this speed (then the shaft gives the last few cents)
    s.teeth = std::max(3.f, std::floor(hz / turns + 0.5f));
    s.teeth2 = std::max(5.f, std::floor(s.teeth * 0.6180f) + 1);
    // SPIN UP: a heavy machine takes its time, and runs down when it is let go
    const float slow = 0.02f + 3.2f * clip(o.sub / 100, 0, 1) * clip(o.sub / 100, 0, 1);
    if (o.sub > 0) s.run += ((c.held ? 1.f : 0.05f) - s.run) * (1 - s88m::exp(-dt / slow)); else s.run = 1;
    const float inc = hz * s.run / sr;
    if (c.n <= 0) { s.inc = inc; s.dInc = 0; } else s.dInc = (inc - s.inc) / float(c.n);
    s.load = clip(c.pos, 0, 1) * (0.45f + 0.55f * c.vel);
    s.wear = clip(c.posZ, 0, 1);
    const float size = clip(c.posY, 0, 1), ring = clip(o.damp / 100, 0, 1);
    // the casing: a cast box's first modes, by its size (Weyl's law keeps them this crowded)
    static const float AT[CASE] = { 1, 1.63f, 2.21f, 3.13f, 4.37f, 6.05f };
    const float first = 950 * s88m::exp2(-3.3f * size);
    for (int i = 0; i < CASE; ++i) s.box[i].set(first * AT[i], (0.03f + 0.55f * ring * ring) * s88m::exp2(-0.35f * float(i)), sr, 0.040f / (1 + 0.35f * float(i)));
    s.race[0].set(3150, 0.012f + 0.03f * ring, sr, 0.5f); s.race[1].set(5230, 0.008f + 0.02f * ring, sr, 0.4f);
    s.tapK = clip(o.snap / 100, 0, 1);
    s.belt = clip(o.cons / 100, 0, 1);
    s.speed = turns;
}
void startGears(Mem m, const Ctl& c) { setGears(m, c); }
float tickGears(Mem m, float pm) {
    Gears& s = big<Gears>(m);
    const float in = push(pm) * 0.4f, load = std::max(0.f, s.load * (1 + in));
    s.inc += s.dInc;
    // the teeth: each error sits on its tooth, so it comes round once a turn and makes the sidebands
    s.mesh += double(s.inc) * (1 + 0.02 * double(s.wear * s.err));
    const double T = double(s.teeth), M = s.mesh;
    const float ph = float(M - std::floor(M));
    const long tooth = long(M);
    const int a = int(tooth % long(s.teeth)) & 63, b = int(tooth % long(s.teeth2)) & 63;
    s.errTo = s.toothA[a] + 0.7f * s.toothB[b];
    s.err += s.errK * (s.errTo - s.err);
    const float turn = float(M / T - std::floor(M / T)), turn2 = float(M / double(s.teeth2) - std::floor(M / double(s.teeth2)));
    const float lean = 1 + (0.10f + 0.55f * s.wear) * (0.7f * sin1(turn) + 0.4f * sin1(turn2 + 0.2f)) + 0.45f * s.wear * s.err;
    // two teeth share the load, then one: the stiffness steps twice a mesh, and harder with load
    const float r = clip(0.16f + 0.52f * load + 0.12f * s.wear, 0, 0.8f);
    const float mesh = pulses(ph, std::min(r, s88m::exp(-13.8f * s.inc))) * (0.25f + 0.75f * load) * lean;
    // the bearing: a flaw passed by each ball, 3.58 times a turn, with the balls' slip; loudest where the load leans
    float tap = 0;
    s.bear += double(s.inc) / T * 3.58;
    if (s.bear >= double(s.nextTap)) {
        s.nextTap = float(1 + 0.03f * s.rng.bi());
        s.bear = 0;
        tap = s.tapK * (0.25f + 0.75f * s.wear) * (0.55f + 0.45f * cos1(turn)) * (0.7f + 0.3f * s.rng.uni()) * 1.6f;
    }
    // the rub of it all, louder as the teeth lean, and a belt that slaps at its join
    const float rub = s.rub.low(s.rng.bi(), 0.22f) * (0.02f + 0.22f * s.wear) * std::max(0.f, lean) * (0.3f + load) * std::min(1.f, s.inc * 200);
    s.beltAt += s.inc / s.teeth * 0.43f;
    float slap = 0;
    if (s.beltAt >= 1) { s.beltAt -= 1; slap = s.belt * 2.2f; }
    const float hum = s.belt * 0.30f * (sin1(turn) * 0.25f + sin1(float(M * 0.25 - std::floor(M * 0.25)))) * (1 + 0.3f * sin1(s.beltAt));
    const float force = mesh + 0.6f * rub + tap + slap + hum;
    float y = 0.30f * mesh + 0.35f * hum + rub;
    for (int i = 0; i < CASE; ++i) y += s.box[i].tick(force);
    y += s.race[0].tick(tap) + s.race[1].tick(tap);
    return knee(s.out.high(0.20f * y));
}

// ---------------------------------------------------------------- PRESS
constexpr int PLATE = 14;
struct Press {
    Rng rng;
    Shaft shaft;
    Mode mode[PLATE], frame[2];
    float hit, hitK, force, wear, air, airTo, airK, steam, bounce[4], bounceT[4];
    float rate, valve, load, hiss; // (rate: samples a second)
    Svf jet, sigh;
    NoDc out;
    float pf;
    bool said, going;
};
// the ratios of a struck body, from a harmonic one (a tuned rail) by a free bar to a plate
void metal(float x, float* r, int n) {
    static const float BAR[14] = { 1, 2.756f, 5.404f, 8.933f, 13.34f, 18.64f, 24.81f, 31.87f, 39.8f, 48.6f, 58.3f, 68.9f, 80.3f, 92.7f };
    static const float FLAT[14] = { 1, 1.47f, 2.09f, 2.56f, 3.24f, 3.76f, 4.18f, 4.81f, 5.44f, 6.09f, 6.71f, 7.62f, 8.35f, 9.4f };
    for (int i = 0; i < n; ++i) {
        const float h = float(i + 1);
        r[i] = x < 0.5f ? h * s88m::pow(BAR[i] / h, x * 2) : BAR[i] * s88m::pow(FLAT[i] / BAR[i], (x - 0.5f) * 2);
    }
}
void setPress(Mem m, const Ctl& c) {
    Press& s = big<Press>(m);
    const Op& o = *c.op;
    const float sr = float(c.sr);
    if (!s.said) { s.said = true; s.rng.s = c.seed | 1; s.shaft.at = -1e-9; for (auto& b : s.bounceT) b = -1; s.going = true; }
    s.shaft.to(perBeat(clip(o.dens / 100, 0, 1)) * float(c.bpm) / 60 / sr, c.n);
    s.going = c.held;
    s.rate = sr;
    s.load = clip(c.pos, 0, 1) * (0.4f + 0.6f * c.vel);
    s.wear = clip(c.posZ, 0, 1);
    float r[PLATE];
    metal(clip(c.posY, 0, 1), r, PLATE);
    const float ring = 0.06f * s88m::exp2(6.2f * clip(o.damp / 100, 0, 1)), hz = float(c.hz);
    for (int i = 0; i < PLATE; ++i) s.mode[i].set(hz * r[i], ring / (1 + 0.28f * float(i)), sr, 0.42f / (1 + 0.32f * float(i)) * ((i * 5 % 3) == 1 ? -1.f : 1.f));
    s.frame[0].set(std::max(28.f, std::min(hz * 0.25f, 74.f)), 0.32f, sr, 1); s.frame[1].set(131, 0.12f, sr, 0.5f);
    s.hitK = poleK(260 * s88m::exp2(5.2f * s.load), sr); // (a harder blow is a shorter one)
    s.hiss = clip(o.breath / 100, 0, 1);
    s.airK = poleK(9, sr);
    s.jet.set(3400, 3800, sr); s.sigh.set(900 + 900 * s.load, 1100, sr);
}
void startPress(Mem m, const Ctl& c) { Ctl q = c; q.held = true; setPress(m, q); }
float tickPress(Mem m, float pm) {
    Press& s = big<Press>(m);
    const float in = push(pm);
    if (s.shaft.step(1) && s.going) {
        s.hit += 1.0f * (0.35f + 1.3f * s.load) * (1 + 0.05f * s.rng.bi());
        for (int i = 0; i < 4; ++i) s.bounceT[i] = s.wear > 0.02f ? (0.012f + 0.085f * s.rng.uni()) * s.rate : -1;
        s.valve = 1;
    }
    const float t = s.shaft.turn();
    float blow = 0;
    { const float go = s.hit * s.hitK; s.hit -= go; blow = go * 1.2f; }
    for (int i = 0; i < 4; ++i) if (s.bounceT[i] >= 0) { s.bounceT[i] -= 1; if (s.bounceT[i] < 0) blow += s.wear * (0.9f - 0.18f * float(i)) * (0.5f + 0.5f * s.rng.uni()) * (0.3f + s.load) * 0.35f; }
    // the air: the clutch lets go as the ram falls, then a long sigh out of the valve
    const float white = s.rng.bi();
    s.valve += s.airK * 0.55f * (0 - s.valve);
    const float fall = t > 0.80f && s.going ? (t - 0.80f) * 5 : 0.f;
    const float air = s.hiss * (0.75f * s.jet.band(white) * s.valve * (1 - s88m::exp2(-40 * t)) + 0.40f * s.sigh.band(white) * fall * fall);
    const float force = blow + 0.05f * in + 0.05f * air;
    float y = 0;
    for (auto& q : s.mode) y += q.tick(force);
    const float thump = s.frame[0].tick(blow * 0.25f * s.load) + s.frame[1].tick(blow * 0.2f);
    return knee(s.out.high(0.55f * y + 0.55f * thump + 0.45f * air + 0.03f * blow * white));
}

// ---------------------------------------------------------------- STEAM
struct Steam {
    Rng rng;
    Shaft wheel;
    Svf stack[3], bell[3];
    double ph[3];
    float puff, puffTo, load, hiss, whistle, chime[3], inc[3], breathAt, start, bend, size;
    Wander wob;
    float w, leak, attack;
    int beatN;
    Pole tone;
    NoDc out;
    bool said, going;
};
void setSteam(Mem m, const Ctl& c) {
    Steam& s = big<Steam>(m);
    const Op& o = *c.op;
    const float sr = float(c.sr), dt = float(c.n) / sr;
    if (!s.said) { s.said = true; s.rng.s = c.seed | 1; s.wheel.at = -1e-9; }
    s.going = c.held;
    s.wheel.to(perBeat(clip(o.dens / 100, 0, 1)) * float(c.bpm) / 60 / sr, c.n); // (one turn here is one chuff)
    s.load = clip(c.pos, 0, 1) * (0.4f + 0.6f * c.vel);
    s.size = clip(c.posY, 0, 1);
    s.whistle = clip(c.posZ, 0, 1);
    s.hiss = clip(o.breath / 100, 0, 1);
    // the chimney: a short open pipe, its first three resonances
    const float f = 330 * s88m::exp2(-2.4f * s.size);
    for (int i = 0; i < 3; ++i) s.stack[i].set(f * (1 + 1.05f * float(i)), 90 + 0.35f * f * float(i + 1), sr);
    // the whistle: three bells on one valve, a chord, blown sharper as the pressure climbs and flat as it opens
    static const float CHORD[3] = { 1, 1.25f, 1.5f };
    s.start += dt;
    const float rise = 1 - s88m::exp(-s.start / 0.09f), w = s.wob.step(s.rng, dt * 5);
    for (int i = 0; i < 3; ++i) {
        const float hz = clip(float(c.hz) * CHORD[i] * s88m::exp2((-220 * (1 - rise) + 5 * w) / 1200), 20, 0.3f * sr);
        s.inc[i] = hz / sr;
        s.bell[i].set(hz, std::max(12.f, 0.03f * hz), sr);
        s.chime[i] = i == 0 ? 1.f : clip(o.cons / 100, 0, 1) * 0.85f;
    }
    s.attack = rise;
    s.leak = 0.9985f;
}
void startSteam(Mem m, const Ctl& c) { Ctl q = c; q.held = true; setSteam(m, q); }
float tickSteam(Mem m, float pm) {
    Steam& s = big<Steam>(m);
    const float in = push(pm) * 0.4f, white = s.rng.bi();
    if (s.wheel.step(1) && s.going) { // (the four beats of an engine are never quite alike)
        static const float FOUR[4] = { 1, 0.78f, 0.90f, 0.72f };
        s.puffTo = (0.25f + 1.25f * s.load) * FOUR[s.beatN & 3] * (1 + 0.08f * s.rng.bi()); s.beatN = (s.beatN + 1) & 3;
    }
    // the cylinder empties: a burst with a sharp front when it works hard, a soft one when it coasts
    s.puff += (s.puffTo - s.puff) * (0.0025f + 0.03f * s.load * s.load);
    s.puffTo *= 1 - 0.00016f * (1 + 2.2f * (1 - s.load));
    const float rough = s.tone.low(white, 0.35f);
    const float burst = rough * s.puff * s.puff * 2.4f + 0.10f * s.puff;
    float y = 0;
    for (int i = 0; i < 3; ++i) y += s.stack[i].band(burst) * (i == 0 ? 1.5f : 0.9f);
    y += 0.10f * white * s.puff * s.load + s.hiss * 0.10f * white * (0.6f + 0.4f * s.puff);
    if (s.whistle > 0) {
        const float blow = s.whistle * s.attack * clip(1 + in, 0, 2);
        for (int i = 0; i < 3; ++i) {
            s.ph[i] += double(s.inc[i]) * (1 + 0.02 * double(clip(in, -2, 2)));
            s.ph[i] -= std::floor(s.ph[i]);
            const float p = float(s.ph[i]);
            y += blow * s.chime[i] * (0.24f * sin1(p) + 0.055f * sin1(2 * p) + 0.045f * sin1(3 * p) + 0.30f * s.bell[i].band(white));
        }
    }
    return knee(s.out.high(0.85f * y));
}

// ---------------------------------------------------------------- BRAKE
constexpr int DISC = 5;
struct Brake {
    Rng rng;
    Shaft wheel;
    double ph[DISC];
    float inc[DISC], a[DISC], gainOf[DISC], lossOf[DISC];
    float press, speed, grit, groan, drag, dragAt, stick;
    Mode shoe[2];
    Pole rub;
    Svf scrape;
    Wander press2;
    NoDc out;
    float grow, wob;
    bool said;
};
void setBrake(Mem m, const Ctl& c) {
    Brake& s = big<Brake>(m);
    const Op& o = *c.op;
    const float sr = float(c.sr), dt = float(c.n) / sr;
    if (!s.said) {
        s.said = true;
        s.rng.s = c.seed | 1;
        for (int i = 0; i < DISC; ++i) { s.ph[i] = s.rng.uni(); s.a[i] = 0.002f + 0.004f * s.rng.uni(); }
        s.dragAt = 1;
    }
    // the disc slows while the key is held, as brakes do (STOP: how soon), and the friction climbs as it slows
    const float stop = clip(o.sub / 100, 0, 1);
    if (stop > 0 && c.held) s.dragAt *= s88m::exp(-dt * 2.6f * stop * stop);
    s.speed = clip(o.dens / 100, 0, 1) * s.dragAt;
    s.wheel.to(perBeat(clip(o.dens / 100, 0, 1)) * float(c.bpm) / 60 * s.dragAt / sr, c.n);
    s.press = clip(c.pos, 0, 1) * (0.5f + 0.5f * c.vel) + 0.06f * s.press2.step(s.rng, dt * 5);
    s.grit = clip(o.snap / 100, 0, 1); s.groan = clip(o.cons / 100, 0, 1);
    // a disc's bending modes with 2, 3, 4 ... nodal lines climb roughly so; which one sings is the press's choice
    static const float AT[DISC] = { 1, 1.93f, 2.87f, 3.94f, 5.13f };
    const float mode = clip(c.posY, 0, 1) * float(DISC - 1);
    // a surface that grips more the slower it slides feeds a mode; the shoe's own loss takes it back
    const float slope = 0.35f + 1.1f * (1 - s.speed);
    for (int i = 0; i < DISC; ++i) {
        const float hz = float(c.hz) * AT[i];
        s.inc[i] = hz < 0.42f * sr ? hz / sr : 0.f;
        const float d = float(i) - mode;
        s.gainOf[i] = s.inc[i] > 0 ? 1.6f * s.press * slope * s88m::exp(-0.9f * d * d) - 0.10f - 0.05f * float(i) : -1.f;
        s.lossOf[i] = 1;
    }
    s.grow = 0.0032f * 48000 / sr;
    s.wob = clip(c.posZ, 0, 1);
    s.shoe[0].set(210, 0.05f, sr, 0.5f); s.shoe[1].set(540, 0.04f, sr, 0.35f);
    s.scrape.set(2600 + 2500 * s.speed, 3600, sr);
}
void startBrake(Mem m, const Ctl& c) { setBrake(m, c); }
float tickBrake(Mem m, float pm) {
    Brake& s = big<Brake>(m);
    const float in = push(pm) * 0.35f;
    s.wheel.step(1);
    const float turn = s.wheel.turn();
    // a disc is never true: it runs in and out of the shoe once a turn (and a hard spot comes round)
    const float hold = clip(1 + s.wob * (0.75f * sin1(turn) + 0.35f * sin1(2 * turn + 0.3f)) + in, 0, 2.5f);
    float sum = 0;
    for (int i = 0; i < DISC; ++i) sum += s.a[i] * s.a[i];
    const float white = s.rng.bi();
    float y = 0;
    for (int i = 0; i < DISC; ++i) {
        // every mode wants the same friction, so the strongest starves the rest: a squeal jumps, it does not slide
        const float a = s.a[i], mu = (s.gainOf[i] + 0.1f + 0.05f * float(i)) * hold - 0.1f - 0.05f * float(i);
        const float da = s.grow * (mu - 1.0f * a * a - 1.9f * (sum - a * a)) * a;
        s.a[i] = clip(a + da + 2e-6f * std::fabs(white), 0, 1.5f);
        if (s.inc[i] <= 0) continue;
        s.ph[i] += double(s.inc[i]) * double(1 + 0.004f * (a * a) + 0.0016f * s.wob * sin1(turn) + 0.0012f * s.grit * white);
        s.ph[i] -= std::floor(s.ph[i]);
        const float q = float(s.ph[i]);
        y += s.a[i] * (sin1(q) + (s.inc[i] < 0.2f ? 0.28f * s.a[i] * sin1(2 * q + 0.1f) : 0.f) + (s.inc[i] < 0.13f ? 0.16f * s.a[i] * sin1(3 * q + 0.2f) : 0.f));
    }
    // GROAN: near a stop the shoe sticks, is dragged, and lets go, over and over, slower the harder it is pressed
    const float rate = (0.0004f + 0.0035f * s.speed) / (0.35f + s.press) * hold;
    s.stick += rate;
    float jerk = 0;
    if (s.stick >= 1) { s.stick -= 1; jerk = s.groan * (0.4f + 0.9f * s.press) * (0.7f + 0.3f * s.rng.uni()) * 2.6f; }
    const float moan = s.shoe[0].tick(jerk) + s.shoe[1].tick(jerk);
    const float rub = s.scrape.band(white) * s.grit * (0.1f + 0.9f * s.speed) * std::min(1.f, s.press * 2) * hold * 0.42f;
    return knee(s.out.high(0.24f * y + 0.32f * moan + 0.6f * rub));
}
} // namespace

const Model WILD_GEARS = { "GEARS", startGears, setGears, tickGears };
const Model WILD_PRESS = { "PRESS", startPress, setPress, tickPress };
const Model WILD_STEAM = { "STEAM", startSteam, setSteam, tickSteam };
const Model WILD_BRAKE = { "BRAKE", startBrake, setBrake, tickBrake };
} // namespace kind
} // namespace s88
