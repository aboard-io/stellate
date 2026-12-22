// SWARM, SCRAPE, ICE, WHISTLER and BODY (docs/WILD.md): many small voices with behaviour, a point dragged or rolled over
// a rough surface, two media that make a chirp out of a click, and a body that is not one thing for the length of a note.
#include "Wild.h"

namespace s88 {
namespace kind {
namespace {
using namespace wild;

// ---------------------------------------------------------------- SWARM
// Each insect is a wing: an oscillator that dwells and snaps, near the key. Each also flies: pulled to the middle of the
// swarm, pushed off its neighbours, stirred by chance (Okubo's midges, 1986: a swarm is held by a spring, not by
// following). Its distance is its loudness, its speed toward the listener its Doppler shift. And each listens: TOGETHER
// pulls their beats into step (Kuramoto's coupled clocks), as crickets and fireflies fall in.
constexpr int BUGS = 16;
struct Bug { float x, y, z, vx, vy, vz, own, ph, inc, dInc, gain, dGain, pan, r, chirp, chirpInc, wing; };
struct Swarm {
    Rng rng;
    Bug b[BUGS];
    float chirp, chirpDuty, farK, follow, pf, level, tone;
    int n;
    Pole l, r;
    NoDc outL, outR;
    bool said;
};
void setSwarm(Mem m, const Ctl& c) {
    Swarm& s = big<Swarm>(m);
    const Op& o = *c.op;
    const float sr = float(c.sr), dt = c.n > 0 ? float(c.n) / sr : 0.f;
    if (!s.said) {
        s.said = true;
        s.rng.s = c.seed | 1;
        for (int i = 0; i < BUGS; ++i) {
            Bug& b = s.b[i];
            b.x = s.rng.bi(); b.y = s.rng.bi(); b.z = s.rng.bi();
            b.own = i ? s.rng.bi() + 0.3f * s.rng.bi() : 0.f; b.ph = s.rng.uni(); b.chirp = s.rng.uni(); b.wing = s.rng.uni();
        }
    }
    s.n = std::clamp(1 + int(clip(o.dens / 100, 0, 1) * float(BUGS - 1) + 0.5f), 1, BUGS);
    const float stir = clip(c.pos, 0, 1), wide = 0.4f + 6 * clip(c.posY, 0, 1), spread = clip(o.detune / 100, 0, 1), sync = clip(o.snap / 100, 0, 1);
    s.chirp = clip(o.cons / 100, 0, 1);
    const float hz = clip(float(c.hz), 10, 0.3f * sr), chirps = perBeat(0.25f + 0.55f * s.chirp) * float(c.bpm) / 60;
    // the wings' and the chirps' average phase, for those who listen
    float wx = 0, wy = 0, cx = 0, cy = 0;
    for (int i = 0; i < s.n; ++i) { wx += cos1(s.b[i].ph); wy += sin1(s.b[i].ph); cx += cos1(s.b[i].chirp); cy += sin1(s.b[i].chirp); }
    const float in = 1.f / float(s.n);
    wx *= in; wy *= in; cx *= in; cy *= in;
    s.tone = tame(0.12f + 0.80f * clip(c.posZ, 0, 1), hz, sr);
    const float speed = 1.2f + 9 * stir;
    for (int i = 0; i < BUGS; ++i) {
        Bug& b = s.b[i];
        // the flight: a spring to the middle, a push off the nearest of two neighbours, and chance
        const Bug& q = s.b[(i + 5) % BUGS];
        const float dx = b.x - q.x, dy = b.y - q.y, dz = b.z - q.z, near = 0.6f / (0.15f + dx * dx + dy * dy + dz * dz);
        const float pull = speed * speed * 0.55f, kick = speed * 3.4f * std::sqrt(std::max(dt, 0.f) * 60);
        const float drag = s88m::exp(-dt * (0.8f + 1.6f * stir));
        b.vx = (b.vx + dt * (near * dx - pull * b.x) + kick * 0.13f * s.rng.bi()) * drag;
        b.vy = (b.vy + dt * (near * dy - pull * b.y) + kick * 0.13f * s.rng.bi()) * drag;
        b.vz = (b.vz + dt * (near * dz - pull * b.z) + kick * 0.09f * s.rng.bi()) * drag;
        b.x = clip(b.x + dt * b.vx, -4, 4); b.y = clip(b.y + dt * b.vy, -4, 4); b.z = clip(b.z + dt * b.vz, -4, 4);
        // the listener sits at the swarm's edge, WIDE metres of it across
        const float X = b.x * wide * 0.5f, Y = (b.y + 1.25f) * wide * 0.5f, Z = b.z * wide * 0.35f, d = std::sqrt(X * X + Y * Y + Z * Z) + 0.25f;
        const float toward = -(X * b.vx + Y * b.vy + Z * 0.7f * b.vz) * wide * 0.5f / d;
        const float effort = 1 + 0.018f * std::sqrt(b.vx * b.vx + b.vy * b.vy + b.vz * b.vz) * stir;
        const float pull2 = sync * 0.02f * (wy * cos1(b.ph) - wx * sin1(b.ph)); // (the wings' coupling, as a share of their pitch)
        const float inc = hz / sr * s88m::exp2(b.own * spread * 0.55f * (1 - 0.92f * sync)) * effort * clip(1 + toward / 345, 0.8f, 1.25f) * (1 + pull2);
        const float gain = 0.9f / (0.35f + d), pan = clip(X / d * 1.2f, -1, 1);
        if (c.n <= 0) { b.inc = inc; b.dInc = 0; b.gain = gain; b.dGain = 0; }
        else { b.dInc = (inc - b.inc) / float(c.n); b.dGain = (gain - b.gain) / float(c.n); }
        b.pan = pan;
        // a cricket's file: so many teeth a chirp, chirps in time, each on its own until it hears the rest
        b.chirp += dt * chirps * (1 + 0.16f * b.own * (1 - sync)) + sync * 0.16f * std::min(1.f, dt * 60) * (cy * cos1(b.chirp) - cx * sin1(b.chirp));
        b.chirp -= std::floor(b.chirp);
    }
    s.chirpDuty = 0.62f - 0.25f * s.chirp;
    s.farK = poleK(15000, sr);
    s.follow = poleK(400, sr);
    s.level = 0.95f / std::sqrt(float(s.n));
}
float tickSwarm(Mem m, float pm) {
    Swarm& s = big<Swarm>(m);
    s.pf += s.follow * (push(pm) - s.pf);
    const float bend = 1 + 0.12f * clip(s.pf, -4, 4), loud = clip(1 + 0.5f * s.pf, 0, 2.5f);
    float l = 0, r = 0;
    for (int i = 0; i < s.n; ++i) {
        Bug& b = s.b[i];
        b.inc += b.dInc; b.gain += b.dGain;
        b.ph += b.inc * bend; b.ph -= std::floor(b.ph);
        float gate = 1;
        if (s.chirp > 0.01f) { // three pulses to a chirp, as a field cricket's
            const float u = b.chirp / s.chirpDuty;
const float three = u < 1 ? std::fabs(sin1(1.5f * u)) : 0.f;
            gate = 1 - std::min(1.f, s.chirp * 4) * (1 - std::min(1.f, three));
            b.r += 0.012f * (gate - b.r); gate = b.r; // (a wing takes a moment to start)
        }
        const float w = pulses(b.ph, s.tone) * b.gain * gate;
        l += w * (1 - b.pan); r += w * (1 + b.pan);
    }
    const float g = 0.62f * s.level * loud;
    l = knee(s.outL.high(s.l.low(l * g, s.farK))); r = knee(s.outR.high(s.r.low(r * g, s.farK)));
    if (m.side != nullptr) *m.side = 0.5f * (r - l);
    return 0.5f * (l + r);
}

// ---------------------------------------------------------------- SCRAPE
// A point carried over a surface, always the same patch of it, at the speed of the hand. Its ridges are so far apart, so
// the key is the rate they pass at; ROUGH makes them uneven, until it is a stone on concrete. Pressed hard the point
// follows every ridge; pressed lightly it flies between them (its contact is a spring that only pushes, Hertz's law).
// ROLL turns the slide into a ball: fewer, heavier touches, and the ball's own turn heard over them.
constexpr int TONES = 10;
struct Scrape {
    Rng rng;
    Mode mode[TONES];
    double at;
    float inc, dInc, rough, roll, press, x, v, ridge, ridgeTo, ridge2, mass, stiff, turn, speed, level, own;
    NoDc out;
    Pole dust;
    float dustK, vPrev;
    bool said;
};
inline float bump(int64_t i) { uint32_t x = uint32_t(i) * 0x9E3779B9u; x ^= x >> 15; x *= 0x85EBCA6Bu; x ^= x >> 13; x *= 0xC2B2AE35u; x ^= x >> 16; return float(x >> 8) * (2.f / 16777216.f) - 1; }
void setScrape(Mem m, const Ctl& c) {
    Scrape& s = state<Scrape>(m);
    const Op& o = *c.op;
    const float sr = float(c.sr);
    if (!s.said) { s.said = true; s.rng.s = c.seed | 1; s.at = double(s.rng.uni()) * 4096; }
    const float hz = clip(float(c.hz), 10, 0.3f * sr);
    s.roll = clip(o.snap / 100, 0, 1);
    s.speed = clip(o.dens / 100, 0, 1);
    // the hand's speed: at the middle the ridges pass at the key; below it the body still rings at the key, but the ridges come slower
    const float inc = hz * s88m::exp2(6 * (std::min(s.speed, 0.5f) - 0.5f) + 3 * (std::max(s.speed, 0.5f) - 0.5f)) * s88m::exp2(-3.5f * s.roll) / sr;
    if (c.n <= 0) { s.inc = inc; s.dInc = 0; } else s.dInc = (inc - s.inc) / float(c.n);
    s.press = clip(c.pos, 0, 1) * (0.45f + 0.55f * c.vel);
    s.rough = clip(c.posZ, 0, 1);
    const float x = clip(c.posY, 0, 1), ring = 0.02f * s88m::exp2(7.5f * clip(o.damp / 100, 0, 1));
    static const float WOOD[TONES] = { 1, 2.57f, 3.94f, 5.31f, 6.86f, 8.2f, 9.9f, 11.7f, 13.2f, 15.1f }, STEEL[TONES] = { 1, 1.51f, 2.32f, 2.98f, 3.77f, 4.61f, 5.7f, 6.63f, 7.9f, 9.3f };
    for (int i = 0; i < TONES; ++i)
        s.mode[i].set(hz * (WOOD[i] + (STEEL[i] - WOOD[i]) * x), ring * (0.35f + 1.3f * x) / (1 + (0.55f - 0.42f * x) * float(i)), sr, 0.20f / (1 + 0.18f * float(i)));
    s.level = 0.75f / std::sqrt(0.25f + 5 * ring) * s88m::pow(clip(262 / hz, 0.06f, 8), 1.2f); // (faster ridges push harder: the keys even)
    s.dustK = poleK(1500 + 7000 * s.press, sr);
}
float tickScrape(Mem m, float pm) {
    Scrape& s = state<Scrape>(m);
    s.inc += s.dInc;
    const float in = push(pm);
    s.at += double(std::min(s.inc * (1 + 0.3f * clip(in, -2, 2)), 0.9f));
    if (s.at > 1e9) s.at -= 1e9;
    const int64_t i = int64_t(s.at);
    const float u = float(s.at - double(i));
    // the surface: a ridge a unit, each its own height and a little out of place as ROUGH grows
    const float h = 1 - s.rough * (0.5f + 0.5f * bump(i)), w = u + 0.35f * s.rough * bump(i + 77777);
    const float y = h * (1 - 2 * std::fabs(clip(w, 0, 1) - 0.5f)) + 0.25f * s.rough * (bump(i * 3 + int64_t(u * 3)));
    // the point: a mass on the hand's spring, over a contact that only pushes
    const float gap = y - s.x, hit = gap > 0 ? gap * std::sqrt(gap) * (0.55f - 0.35f * s.roll) : 0.f;
    s.v += hit - (0.0006f + 0.02f * s.press) * (1 + 0.5f * in) - 0.05f * s.v;
    s.v = clip(s.v, -2, 2);
    s.x = clip(s.x + s.v, -2, 3);
    const float jolt = hit * (1 + 1.5f * s.roll);
    s.turn += s.inc * 0.13f; s.turn -= std::floor(s.turn);
    const float ball = 1 - 0.45f * s.roll * (0.5f + 0.5f * sin1(s.turn));
    const float dust = (s.rng.bi()) * std::min(1.f, hit * 5) * (0.25f + 0.75f * s.rough) * (1 - 0.7f * s.roll);
    const float force = (jolt * 0.9f + 0.30f * s.dust.low(dust, s.dustK)) * ball * (0.35f + 0.9f * s.press);
    float o = 0;
    for (auto& q : s.mode) o += q.tick(force - s.own);
    s.own += 0.01f * (force - s.own); // (the steady push rings nothing)
    return knee(s.out.high(1.9f * s.level * o + 0.10f * dust * s.press));
}

// ---------------------------------------------------------------- ICE and WHISTLER
// Give a click to something that carries high notes faster than low ones and it comes out as a falling chirp. Two very
// different things do it by the same law, a delay as one over the root of the frequency: a crack heard through a sheet of
// lake ice (bending waves), and a lightning stroke heard from the other end of the Earth's magnetic field (Eckersley
// 1935). So f falls as one over time squared. Ice stops falling at the pitch where the bending wave keeps pace with
// sound in air, and rings there: that is the key. A whistler bounces between the hemispheres, each hop three, five,
// seven times as long.
constexpr int HOPS = 6;
struct Falls {
    Rng rng;
    struct Hop { double ph; float t, d, gain, amp; } hop[HOPS];
    float hz, sr, dt, crackA, crackK, hiss, hissK, edge, ringK, step, blockT, level, stretch;
    Svf snap[2], wind;
    Mode sheet[4];
    int n;
    bool whistler, said;
    NoDc out;
    float again, spread;
};
void strike(Falls& s, float gain) {
    s.crackA = gain;
    for (int i = 0; i < s.n; ++i) { Falls::Hop& h = s.hop[i]; h.t = 0; h.ph = 0; }
}
void setFalls(Mem m, const Ctl& c, bool whistler) {
    Falls& s = big<Falls>(m);
    const Op& o = *c.op;
    const float sr = float(c.sr);
    const bool first = !s.said;
    if (first) { s.said = true; s.rng.s = c.seed | 1; s.whistler = whistler; }
    s.sr = sr; s.dt = 1 / sr;
    s.hz = clip(float(c.hz), 15, 0.25f * sr);
    const float far = clip(c.posY, 0, 1), many = clip(c.posZ, 0, 1), damp = clip(o.damp / 100, 0, 1);
    s.n = std::clamp(1 + int(many * float(HOPS - 1) + 0.5f), 1, HOPS);
    // how far the wave has come: the time at which its lowest note arrives
    s.stretch = whistler ? 0.10f * s88m::exp2(4.6f * far) : 0.010f * s88m::exp2(4.8f * far);
    for (int i = 0; i < HOPS; ++i) {
        Falls::Hop& h = s.hop[i];
        if (whistler) { h.d = s.stretch * (1 + 2 * float(i)) * 0.6f; h.gain = s88m::exp(-(0.18f + 0.9f * (1 - damp)) * float(i)); }
        else { // (ice: one crack by several paths, off the shores)
            h.d = s.stretch * (1 + 0.75f * float(i) + 0.22f * bump(int64_t(c.seed) + i)); h.gain = s88m::exp(-0.45f * float(i)); }
    }
    s.ringK = whistler ? 0.f : 0.45f * s88m::exp2(4 * damp);
    s.hiss = clip(o.breath / 100, 0, 1);
    for (int i = 0; i < 2; ++i) s.snap[i].set((i ? 5200.f : 1700.f) * (1 - 0.6f * far), i ? 5200.f : 1900.f, sr);
    s.wind.set(s.hz * 4, s.hz * 5, sr);
    s.crackK = s88m::exp(-1 / (sr * (0.0015f + 0.006f * far)));
    if (first) strike(s, (0.15f + 0.85f * clip(c.pos, 0, 1)) * (0.4f + 0.6f * c.vel));
    s.level = 0.5f + 0.5f * clip(c.pos, 0, 1);
}
void startIce(Mem m, const Ctl& c) { setFalls(m, c, false); }
void blockIce(Mem m, const Ctl& c) { setFalls(m, c, false); }
void startWhistler(Mem m, const Ctl& c) { setFalls(m, c, true); }
void blockWhistler(Mem m, const Ctl& c) { setFalls(m, c, true); }
float tickFalls(Mem m, float pm) {
    Falls& s = big<Falls>(m);
    const float in = push(pm);
    // what feeds it can crack it: a jump up strikes the sheet again
    s.edge += 0.0004f * (std::fabs(in) - s.edge);
    if (s.again > 0) s.again -= s.dt;
    if (in > 0.35f + 2.5f * s.edge && s.again <= 0) { s.again = 0.07f; strike(s, std::min(1.f, 0.4f + 0.3f * in)); }
    const float white = s.rng.bi();
    float y = 0;
    for (int i = 0; i < s.n; ++i) {
        Falls::Hop& h = s.hop[i];
        h.t += s.dt;
        // the note that has just arrived, t seconds after the click: (d / t)^2 times the key, and the key at the end
        const float u = h.d / std::max(h.t, s.dt), q = s.whistler ? 0.86f * u * u : u * u, f = s.hz * (1 + q);
        if (f > 0.42f * s.sr) continue; // (not yet low enough to hear)
        h.ph += double(f * s.dt) * (1 + 0.05 * double(clip(in, -3, 3)));
        h.ph -= std::floor(h.ph);
        // energy is spread over the time a note takes to pass, so it swells as it slows, and the ice rings on at the end
        const float a = s.whistler ? std::min(1.f, s88m::exp(-0.55f * std::max(0.f, h.t / h.d - 1.2f))) * std::min(1.f, 1.6f / (0.6f + 0.14f * std::sqrt(q)) * 0.4f)
                                   : (0.25f + 0.75f / (1 + 0.12f * q)) * s88m::exp(-6.9f * std::max(0.f, h.t - h.d) / s.ringK);
        if (a < 1e-5f) continue;
        h.amp += 0.02f * (a - h.amp);
        const float p = float(h.ph);
        y += h.gain * h.amp * (sin1(p) + (s.whistler ? 0.f : 0.12f * sin1(2.76f * p)));
    }
    s.crackA *= s.crackK;
    const float crack = s.whistler ? 0.f : (s.snap[0].band(white) + 0.8f * s.snap[1].band(white)) * s.crackA * 1.7f;
    const float air = s.hiss * 0.22f * (s.whistler ? s.wind.band(white) : white * s.crackA * 2);
    return knee(s.out.high((0.42f * y + crack) * s.level + air));
}

// ---------------------------------------------------------------- BODY
// Twenty modes whose ratios and losses are a place on a road from a string by a bar and a drumhead to a plate and a bell,
// and whose size and stuff can be moved while they ring. A mode that is retuned keeps its action (its energy over its
// pitch), as a real string does when it is slowly tightened. Fed, it is only what is fed to it: a bird, a press, a crowd.
constexpr int PARTS = 20;
struct Bod {
    Rng rng;
    Mode mode[PARTS];
    float was[PARTS], hit, hitK, near[PARTS], level, drive, t, meltAt;
    bool said, fed;
    NoDc out;
    Pole felt;
    float feltK;
};
const float SHAPES[5][PARTS] = {
    { 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20 },                                                                                    // a string
    { 1, 2.756f, 5.404f, 8.933f, 13.34f, 18.64f, 24.81f, 31.87f, 39.8f, 48.6f, 2.02f, 4.1f, 6.9f, 10.4f, 15.1f, 21.f, 27.7f, 35.f, 43.f, 52.f },                    // a bar, and its twist
    { 1, 1.594f, 2.136f, 2.296f, 2.653f, 2.918f, 3.156f, 3.501f, 3.600f, 3.652f, 4.060f, 4.154f, 4.230f, 4.602f, 4.832f, 4.903f, 5.084f, 5.131f, 5.412f, 5.540f },  // a drumhead (the zeros of Bessel's functions)
    { 1, 1.730f, 2.328f, 3.910f, 4.110f, 6.300f, 6.710f, 7.340f, 9.150f, 10.07f, 11.4f, 12.9f, 14.1f, 15.6f, 17.2f, 18.9f, 20.1f, 22.3f, 24.6f, 26.9f },            // a free round plate
    { 1, 2, 2.4f, 3, 4, 5.33f, 6.8f, 8.1f, 9.6f, 11, 1.003f, 2.006f, 2.41f, 3.01f, 4.02f, 5.36f, 6.84f, 8.15f, 9.7f, 12.6f } };                                       // a bell, its hum to its upper partials, each doubled
void setBody(Mem m, const Ctl& c) {
    Bod& s = big<Bod>(m);
    const Op& o = *c.op;
    const float sr = float(c.sr), dt = float(c.n) / sr;
    const bool first = !s.said;
    if (first) { s.said = true; s.rng.s = c.seed | 1; for (auto& n : s.near) n = 0.6f + 0.4f * s.rng.uni(); }
    s.fed = c.fed;
    s.t += dt;
    // MELT: the shape walks the length of the road during the note, sooner the higher it is set
    const float melt = clip(o.snap / 100, 0, 1), walk = melt > 0 ? 1 - s88m::exp(-s.t * 3.2f * melt * melt * melt) : 0.f;
    const float x = clip(c.posY + walk * (1 - c.posY), 0, 1) * 4;
    const int i0 = std::min(3, int(x));
    const float u = x - float(i0);
    // SIZE: the middle is the key; it falls as the body grows
    const float hz = float(c.hz) * s88m::exp2(3 * (0.5f - clip(c.posZ, 0, 1)) * std::fabs(2 * clip(c.posZ, 0, 1) - 1));
    const float stuff = clip(o.cons / 100, 0, 1), t60 = 0.35f * s88m::exp2(5.f * clip(o.damp / 100, 0, 1));
    for (int i = 0; i < PARTS; ++i) {
        const float r = SHAPES[i0][i] * s88m::pow(SHAPES[i0 + 1][i] / SHAPES[i0][i], u), f = hz * r;
        // rubber and wood lose their highs at once, metal keeps them, glass nearly all
        const float loss = t60 / (1 + (1.4f - 1.36f * stuff) * (r - 1) + (0.10f * (1 - stuff)) * (r - 1) * (r - 1));
        s.mode[i].set(f, loss, sr, s.near[i] * (i & 1 ? -1.f : 1.f) / (1 + 0.16f * float(i)));
        if (s.was[i] > 0 && f > 0) { const float k = clip(std::sqrt(f / s.was[i]), 0.8f, 1.25f); s.mode[i].x *= 1 / k; s.mode[i].y *= 1 / k; }
        s.was[i] = f;
    }
    const float strength = clip(c.pos, 0, 1);
    s.hitK = poleK(180 * s88m::exp2(6 * strength), sr);
    s.feltK = poleK(300 * s88m::exp2(5.5f * strength), sr);
    if (first) s.hit = 0.35f + 0.65f * c.vel;
    if (c.fed && s.t < 0.02f) s.hit = 0; // (what feeds it is known from the first control block, before the first sample)
    s.drive = 0.030f / std::sqrt(0.05f + t60);
}
void startBody(Mem m, const Ctl& c) { setBody(m, c); }
float tickBody(Mem m, float pm) {
    Bod& s = big<Bod>(m);
    const float go = s.hit * s.hitK;
    s.hit -= go;
    const float force = go * 0.50f + s.felt.low(push(pm), s.feltK) * s.drive + push(m.reaction) * 0.001f;
    float y = 0;
    for (auto& q : s.mode) y += q.tick(force);
    return knee(s.out.high(0.62f * y));
}
} // namespace

const Model WILD_SWARM = { "SWARM", setSwarm, setSwarm, tickSwarm };
const Model WILD_SCRAPE = { "SCRAPE", setScrape, setScrape, tickScrape };
const Model WILD_ICE = { "ICE", startIce, blockIce, tickFalls };
const Model WILD_WHISTLER = { "WHISTLER", startWhistler, blockWhistler, tickFalls };
const Model WILD_BODY = { "BODY", startBody, setBody, tickBody };
} // namespace kind
} // namespace s88
