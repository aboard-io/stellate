// CLAPS, TELEPHONE, FRET, BREATH and SWELL (docs/WILD.md): small physical things a person does near you, and a cymbal
// played backwards. None is a recording, and none is the same twice: the note's own dice decide the rest.
//
// CLAPS: two hands trap air, and the pocket between them rings (Repp 1987; Peltola and others 2007): each person has a
//   pocket, a pace and a place, and the crowd behind them is claps too. TOGETHER makes them listen to each other, as a hall does by itself (Neda 2000).
// TELEPHONE: a clapper between two bells, thrown from one to the other by a coil at the exchange's 20 cycles a second.
//   It is a mass that flies and bounces, so no two strokes are quite alike.
// FRET: a finger along a wound string crosses its windings one by one. The squeak's pitch is speed times windings a
//   metre, so it climbs and falls with the hand (Pakarinen, Penttinen and Bank 2007).
// BREATH: air through a mouth. In is brighter than out. The key down breathes in; the key up lets it go.
// SWELL: every mode of a struck crash (Struck.h) run backwards in time, to arrive on the beat; or, with no beats to
//   wait, struck.
#include "Wild.h"
#include "Struck.h"

namespace s88 {
namespace kind {
namespace {
using namespace wild;

float knob(float v) { return clip(v / 100, 0, 1); }
void sides(Mem m, float l, float r) { if (m.side != nullptr) *m.side = 0.5f * (r - l); }

// ---------------------------------------------------------------- CLAPS
// Everybody stands somewhere. The nearest twenty are people: each has a pocket, a pace, a place, and a time to join in
// and to stop. The rest are claps with nobody behind them, thrown at the pace of so many people, each as loud and as dull
// as its distance. All of them are claps, so a house of a thousand is still made of hands and never of hiss.
constexpr int NEAR = 20, FLYING = 64, ROOMS = 4, ROOMLEN = 3000;

// A shelf of claps, worked out once as the program loads: the same two hands as the near ones, of thirty-two people.
struct Shelf {
    static constexpr int PAIRS = 32, LONG = 640; // (13 ms at 48 kHz)
    float clap[PAIRS][LONG];
    Shelf() {
        Rng r { 0x5EA7u };
        for (auto& out : clap) {
            Svf palm {}; Pole skin {};
            const float hz = 560 * s88m::exp2(2.0f * r.uni()), wide = 0.4f + 0.6f * r.uni(), last = 0.0028f + 0.0035f * r.uni();
            palm.set(hz, hz * wide, 48000);
            float power = 0;
            for (int i = 0; i < LONG; ++i) {
                const float t = float(i) / 48000, x = r.bi() * std::min(1.f, t * 2500) * s88m::exp(-t / last);
                out[i] = (1.9f * palm.band(x) + 0.24f * skin.low(x, 0.6f)) * std::min(1.f, float(LONG - i) / 120);
                power += out[i] * out[i];
            }
            for (float& v : out) v *= 3.5f / std::sqrt(power);
        }
    }
};
const Shelf SHELF {};

struct Person { float ph, pace, hz, wide, pan, shy, on, hit; Svf palm; };
struct Flying { float at, step, left, right, late; int pair; bool far; }; // (a clap on its way: late is what one ear waits, in samples)
struct Claps {
    Rng rng;
    Person who[NEAR];
    Flying air[FLYING]; int next;
    float rate, along, people, ahead, level; // (claps a sample from the rest; how loud a clap is by its place)
    float t, gone, burstK, per, pitch;
    float room[ROOMLEN]; int at[ROOMS]; float damp[ROOMS], wet, dampK, decay;
    Pole dull[2], open[2]; float dullK, openK;
    float whistle, whAt, whT, whLen, whHz, whPan; double whPh; int whKind;
    float whoop, voAt, voT, voLen, voHz, voPan, voTop; double voPh; Svf mouth[3];
    int n; bool said, letGo;
    NoDc out[2];
};
constexpr int LINE[ROOMS] = { 601, 709, 797, 887 };
// how loud the clap of the i-th nearest is: people fill a floor, so the i-th is the root of i away
float fromPlace(const Claps& s, float i) { return 1 / std::sqrt(s.ahead + 0.5f * i); }

// a clap from the shelf, into the air: how loud, and how long until it is heard
void throwClap(Claps& s, float loud, float wait, bool far) {
    Flying& f = s.air[s.next]; s.next = (s.next + 1) % FLYING;
    const float pan = s.rng.bi();
    if (s.rng.uni() < 0.5f) loud = -loud;
    f.step = (0.86f + 0.3f * s.rng.uni()) * s.pitch * 48000 * s.per; f.at = -wait * 48000;
    f.pair = int(float(Shelf::PAIRS) * 0.9999f * s.rng.uni()); f.far = far;
    f.left = loud * (1 - 0.55f * pan); f.right = loud * (1 + 0.55f * pan); f.late = 28 * pan; // (across the head: up to 0.6 ms)
}
// one of the rest claps: somebody, somewhere behind the first twenty
void anyoneClaps(Claps& s) {
    const float place = float(NEAR) + (s.people - float(NEAR)) * s.rng.uni();
    throwClap(s, fromPlace(s, place) * (0.6f + 0.6f * s.rng.uni()) * s.level, 0, place > 110);
}

void setClaps(Mem m, const Ctl& c) {
    Claps& s = big<Claps>(m);
    const Op& o = *c.op;
    const float sr = float(c.sr), dt = float(c.n) / sr;
    const float octaves = s88m::log(float(c.hz) / 261.63f) / 0.693147f;
    // the key is the house: low, a great hall; high, a club; at the very top one person, clapping slowly
    const float many = clip(knob(o.dens) - 0.17f * octaves, 0, 1);
    const float people = s.people = s88m::exp2(10.23f * many); // (one to twelve hundred)
    const float keen = clip(c.pos, 0, 1) * (0.6f + 0.4f * c.vel);
    const float soft = clip(c.posY, 0, 1);
    s.n = std::min(NEAR, int(people + 0.5f));
    const float size = clip(s88m::log(people) / 7.09f, 0, 1), hall = knob(o.damp); // (the room goes with the house)
    const float pitch = s.pitch = s88m::exp2(clip(octaves, -3, 3) * 0.08f) * (1 - 0.35f * soft);
    if (!s.said) {
        s.said = true; s.per = 1 / sr;
        s.rng.s = c.seed | 1;
        for (int i = 0; i < 4; ++i) s.rng.next();
        for (int i = 0; i < NEAR; ++i) {
            Person& p = s.who[i];
            p.pace = 0.74f + 0.52f * s.rng.uni();
            // cupped hands ring at 500 hertz or so, flat ones at 2500: people clap one way or another
            p.hz = 560 * s88m::exp2(2.0f * s.rng.uni()); p.wide = 0.35f + 0.55f * s.rng.uni();
            p.pan = i == 0 ? 0.25f * s.rng.bi() : s.rng.bi();
            // somebody begins, and it spreads
            p.shy = i == 0 ? 0 : 0.08f + std::sqrt(-s88m::log(1 - 0.97f * s.rng.uni())) * (0.62f - 0.36f * keen);
            p.on = 1; p.ph = i == 0 ? 0.999f : s.rng.uni();
        }
        s.whAt = 0.8f + 3 * s.rng.uni(); s.voAt = 0.6f + 3 * s.rng.uni();
        for (auto& f : s.air) f.at = 1e9f;
    }
    s.t += dt;
    if (!c.held && !s.letGo) { // and one by one they stop. A few always go on a little too long
        s.letGo = true; s.t = 0;
        for (auto& p : s.who) { const float u = s.rng.uni(); p.shy = p.shy > 0 ? 0 : 0.10f + 2.3f * u * u * (0.5f + 0.5f * u); } // (whoever had not begun does not)
    }
    // (the last of them slow down)
    const float rate = (2.5f + 2.3f * keen) / (s.letGo ? 1 + 0.16f * s.t : 1.f), together = knob(o.snap), step = float(c.bpm) / 60;
    const float twice = step < 1.6f ? 2.f : 1.f; // (all together: a clap a beat, two when it is slow)
    const double at = c.beat * double(twice);
    const float call = float(at - std::floor(at));

    // where you stand: at the front of a small room, further back in a large one. The whole of it stays about as loud
    s.ahead = 1.8f + people / 400;
    const float all = 2 * s88m::log((s.ahead + 0.5f * people) / s.ahead) + 0.25f; // (everybody's power, summed by place)
    s.level = 2.6f * (0.45f + 0.55f * c.vel) * s88m::pow(all, -0.42f);

    for (int i = 0; i < s.n; ++i) {
        Person& p = s.who[i];
        p.shy -= dt;
        const bool claps = s.letGo ? p.shy > 0 : p.shy <= 0;
        // (a hand is never quite regular, and drifts)
        p.on += 0.25f * s.rng.bi() * std::sqrt(dt) - (p.on - 1) * dt * 0.8f;
        float hz = rate * p.pace * clip(p.on, 0.75f, 1.3f) * (1 + 0.10f * s.rng.bi());
        if (s.n == 1) hz = std::min(hz, 1.9f);
        if (together > 0 && c.running) { // each listens, and hurries or waits for the rest
            float d = call - p.ph + 0.02f * s.rng.bi(); d -= std::floor(d + 0.5f);
            hz += (step * twice - hz) * std::min(1.f, 1.6f * together) + 9 * together * d;
        } else if (together > 0) hz += (rate - hz) * together;
        p.ph += std::max(0.f, hz) * dt;
        if (p.ph >= 1) {
            p.ph -= std::floor(p.ph);
            if (claps) {
                const float loud = fromPlace(s, float(i)) * (0.6f + 0.6f * s.rng.uni()) * s.level;
                p.hit += loud;
                for (int k = 1; k <= 3 && hall > 0; ++k) // (and the walls clap back: three echoes, then the hall)
                    throwClap(s, loud * hall * (0.75f - 0.15f * float(k)), (0.004f + 0.011f * float(k) + 0.010f * s.rng.uni()) * (0.7f + size), true);
                const float f = p.hz * pitch * (0.90f + 0.20f * s.rng.uni());
                p.palm.set(f, f * p.wide, sr);
            }
        }
    }
    // how many of the rest are clapping by now, or still are
    const float rest = std::max(0.f, people - float(NEAR)), spread = 0.62f - 0.36f * keen, u = s.letGo ? s.t / 0.62f : s.t / spread;
    if (s.letGo) s.along = s.gone * s88m::exp(-u * std::sqrt(u)); else s.gone = s.along = 1 - s88m::exp(-u * u);
    s.rate = rest * rate * s.along / sr * (together > 0 && c.running ? 1 + together * (5 * s88m::exp(-14 * std::min(call, 1 - call)) - 1) : 1.f);
    s.burstK = s88m::exp(-1 / (0.0045f * sr));

    // the room: a club answers quickly, a hall for a long time; and the air between takes the top of what is far
    s.wet = hall * (0.20f + 0.40f * size); s.decay = 0.45f + 0.25f * hall + 0.20f * size; s.dampK = poleK(5200 - 1700 * size, sr);
    s.dullK = poleK(6800 - 2600 * size, sr); s.openK = poleK(11000 - 3000 * size, sr);

    // somebody whistles through their fingers
    s.whistle = knob(o.sub);
    if (s.whistle > 0) {
        s.whAt -= dt;
        if (s.whAt <= 0 && s.whLen <= 0 && !s.letGo) { s.whLen = 0.35f + 0.5f * s.rng.uni(); s.whT = 0; s.whHz = 1750 + 900 * s.rng.uni(); s.whPan = s.rng.bi(); s.whKind = int(3 * s.rng.uni()); }
        if (s.whLen > 0) { s.whT += dt; if (s.whT > s.whLen) { s.whLen = 0; s.whAt = (1.5f + 7 * s.rng.uni()) * (1.5f - s.whistle); } }
    }
    // and somebody whoops: a voice that leaps up with the lips round
    s.whoop = knob(o.cons);
    if (s.whoop > 0) {
        s.voAt -= dt;
        if (s.voAt <= 0 && s.voLen <= 0 && !s.letGo) { s.voLen = 0.4f + 0.5f * s.rng.uni(); s.voT = 0; s.voHz = 210 * s88m::exp2(1.1f * s.rng.uni()); s.voTop = 1.5f + 0.7f * s.rng.uni(); s.voPan = s.rng.bi(); }
        if (s.voLen > 0) {
            s.voT += dt;
            const float v = std::min(1.f, s.voT / s.voLen), small = 0.9f + 0.0006f * s.voHz;
            s.mouth[0].set((360 + 220 * v) * small, 110, sr); s.mouth[1].set((820 + 260 * v) * small, 140, sr); s.mouth[2].set(2600 * small, 260, sr);
            if (s.voT > s.voLen) { s.voLen = 0; s.voAt = (1 + 6 * s.rng.uni()) * (1.4f - s.whoop); }
        }
    }
}
void startClaps(Mem m, const Ctl& c) { setClaps(m, c); }
float shelved(const Flying& f, float at) {
    if (at < 0 || at >= float(Shelf::LONG - 1)) return 0;
    const int i = int(at); const float* p = SHELF.clap[f.pair] + i;
    return p[0] + (at - float(i)) * (p[1] - p[0]);
}
float tickClaps(Mem m, float pm) {
    Claps& s = big<Claps>(m);
    const float in = std::fabs(push(pm));
    float ear[2] = { 0, 0 }, far[2] = { 0, 0 };
    for (int i = 0; i < NEAR; ++i) {
        Person& p = s.who[i];
        if (p.hit < 1e-5f && std::fabs(p.palm.s1) + std::fabs(p.palm.s2) < 1e-6f) { p.hit = 0; continue; }
        const float x = p.hit * s.rng.bi();
        p.hit *= s.burstK;
        const float y = 2.1f * p.palm.band(x) + 0.20f * x; // (the pocket, and the skin itself)
        ear[0] += y * (1 - 0.6f * p.pan); ear[1] += y * (1 + 0.6f * p.pan);
    }
    if (s.rate > 0 && s.rng.uni() < s.rate * (1 + 2 * in)) anyoneClaps(s);
    for (auto& f : s.air) {
        if (f.at >= float(Shelf::LONG + 28)) continue;
        if (f.at < -28) { f.at += f.step; continue; }
        float* to = f.far ? far : ear;
        to[0] += f.left * shelved(f, f.at - std::max(0.f, f.late)); to[1] += f.right * shelved(f, f.at + std::min(0.f, f.late));
        f.at += f.step;
    }
    for (int e = 0; e < 2; ++e) ear[e] = s.open[e].low(ear[e], s.openK) + s.dull[e].low(far[e], s.dullK);
    float call[2] = { 0, 0 }; // (whoever calls out is some way off, and mostly heard in the room)
    if (s.whLen > 0) {
        const float u = s.whT / s.whLen, env = std::min(1.f, u * 9) * std::min(1.f, (1 - u) * 7);
        const float hz = s.whHz * (s.whKind == 0 ? 0.72f + 0.55f * u : s.whKind == 1 ? 1 + 0.45f * sin1(0.5f * u) : u < 0.4f ? 0.8f + 0.7f * u : 1.08f - 0.65f * (u - 0.4f));
        s.whPh += double(hz * s.per); s.whPh -= std::floor(s.whPh);
        const float y = 0.05f * s.whistle * std::max(0.f, env) * (sin1(float(s.whPh)) + 0.12f * sin1(2 * float(s.whPh)) + 0.12f * s.rng.bi());
        call[0] += y * (1 - 0.8f * s.whPan); call[1] += y * (1 + 0.8f * s.whPan);
    }
    if (s.voLen > 0) {
        const float u = s.voT / s.voLen, env = std::min(1.f, u * 7) * std::min(1.f, (1 - u) * 4);
        const float leap = u < 0.45f ? u / 0.45f : 1 - 0.55f * (u - 0.45f), hz = s.voHz * (1 + (s.voTop - 1) * leap);
        s.voPh += double(hz * s.per); s.voPh -= std::floor(s.voPh);
        const float x = pulses(float(s.voPh), 0.72f) + 0.10f * s.rng.bi();
        const float y = 0.05f * (0.3f + 0.7f * s.whoop) * std::max(0.f, env) * (s.mouth[0].band(x) + 0.7f * s.mouth[1].band(x) + 0.12f * s.mouth[2].band(x));
        call[0] += y * (1 - 0.8f * s.voPan); call[1] += y * (1 + 0.8f * s.voPan);
    }
    for (int e = 0; e < 2; ++e) ear[e] += call[e];
    if (s.wet > 0) { // the hall: four lines that pass everything to each other
        float d[ROOMS]; int base = 0;
        for (int k = 0; k < ROOMS; ++k) { s.damp[k] = snap0(s.damp[k] + s.dampK * (s.room[base + s.at[k]] - s.damp[k])); d[k] = s.damp[k]; base += LINE[k]; }
        const float half = 0.5f * (d[0] + d[1] + d[2] + d[3]);
        base = 0;
        for (int k = 0; k < ROOMS; ++k) {
            s.room[base + s.at[k]] = 0.5f * ear[k & 1] + s.decay * (half - d[k]);
            if (++s.at[k] >= LINE[k]) s.at[k] = 0;
            base += LINE[k];
        }
        ear[0] += s.wet * (d[0] + d[2]); ear[1] += s.wet * (d[1] + d[3]);
    }
    const float l = knee(s.out[0].high(1.5f * ear[0])), r = knee(s.out[1].high(1.5f * ear[1]));
    sides(m, l, r);
    return 0.5f * (l + r);
}

// ---------------------------------------------------------------- TELEPHONE
constexpr int CUP = 5;
struct Phone {
    Rng rng;
    Mode bell[2][CUP], twin[2];            // (twin: a bell is never round, so its lowest note is two, a little apart)
    Mode box[3];
    double coil; float inc, x, v, hard, contact[2], contactK, rattle, per, t, level;
    bool ringing, said;
    NoDc out;
};
// the exchanges' patterns, in seconds: on, off, on, off. US, UK, France, Japan; then the song's own beats
bool rings(float t, float bpm, bool running, double beat, int cadence) {
    static const float P[4][4] = { { 2, 4, 0, 0 }, { 0.4f, 0.2f, 0.4f, 2 }, { 1.5f, 3.5f, 0, 0 }, { 1, 2, 0, 0 } };
    if (cadence <= 0) return true;
    if (cadence >= 5) { // (on the beat: half a beat of ringing, or one beat of every two)
        const double b = running ? beat : double(t * bpm / 60), u = cadence == 5 ? b : 0.5 * b;
        return u - std::floor(u) < 0.5;
    }
    const float* p = P[cadence - 1]; const float all = p[0] + p[1] + p[2] + p[3];
    float u = t - all * std::floor(t / all);
    for (int i = 0; i < 4; ++i) { if (u < p[i]) return (i & 1) == 0; u -= p[i]; }
    return false;
}
void setPhone(Mem m, const Ctl& c) {
    Phone& s = big<Phone>(m);
    const Op& o = *c.op;
    const float sr = float(c.sr), dt = float(c.n) / sr;
    if (!s.said) {
        s.said = true; s.per = 1 / sr;
        s.rng.s = c.seed | 1;
        for (int i = 0; i < 4; ++i) s.rng.next();
        s.x = -0.6f; s.coil = 0.20; s.contactK = poleK(3600, sr);
    }
    s.t += dt;
    const int cadence = std::clamp(int(knob(o.cons) * 6.99f), 0, 6);
    s.ringing = c.held && rings(s.t, float(c.bpm), c.running, c.beat, cadence);
    s.hard = (0.35f + 0.65f * clip(c.pos, 0, 1)) * (0.4f + 0.6f * c.vel);
    s.inc = (14 + 18 * knob(o.dens)) / sr; // (the coil: 14 to 32 a second, 20 in America, 25 in Europe)
    // the bells: the key two octaves up, folded back when a bell would be smaller than a thimble
    float hz = float(c.hz) * 4;
    while (hz > 2700) hz *= 0.5f;
    static const float APART[8] = { 0.35f, 1, 2, 3, 4, 5, 7, 12 };
    const float up = APART[std::clamp(int(clip(c.posY, 0, 1) * 7.99f), 0, 7)];
    // a cup bends as a bowl does: its notes go as the square of 2, 3, 4 ... (Rossing, Science of Percussion Instruments)
    static const float R[CUP] = { 1, 2.62f, 4.85f, 7.7f, 11.1f }, G[CUP] = { 1, 0.85f, 0.55f, 0.32f, 0.18f };
    const float ring = 0.12f + 2.6f * knob(o.damp) * knob(o.damp);
    for (int b = 0; b < 2; ++b) {
        const float f = hz * (b ? s88m::exp2(up / 12) : 1.f);
        for (int i = 0; i < CUP; ++i) s.bell[b][i].set(f * R[i], ring / (1 + 0.55f * float(i)), sr, G[i]);
        s.twin[b].set(f * 1.0021f, ring * 0.8f, sr, 0.35f);
    }
    const float wood = knob(o.snap);
    s.box[0].set(210, 0.05f, sr, wood); s.box[1].set(540, 0.035f, sr, wood); s.box[2].set(1180, 0.02f, sr, 0.7f * wood);
    s.rattle = clip(c.posZ, 0, 1);
    s.level = 0.30f;
}
void startPhone(Mem m, const Ctl& c) { setPhone(m, c); }
float tickPhone(Mem m, float pm) {
    Phone& s = big<Phone>(m);
    const float in = push(pm);
    // the clapper, in half-gaps and seconds: thrown by the coil, slowed by its pivot, turned back by whichever bell it meets
    s.coil += double(s.inc); s.coil -= std::floor(s.coil);
    const float pull = (s.ringing ? 52000.f * s.hard * (sin1(float(s.coil)) > 0 ? 1.f : -1.f) : 0.f) - 2600 * s.x - 26 * s.v;
    s.v += (pull + 9000 * in) * s.per; s.x += s.v * s.per;
    float hit[2] = { 0, 0 };
    if (std::fabs(s.x) > 1) {
        const int b = s.x > 0 ? 1 : 0;
        const float speed = std::fabs(s.v);
        s.x = s.x > 0 ? 1.f : -1.f;
        s.v *= -(0.42f + 0.10f * s.rng.uni());
        if (speed > 6) hit[b] = std::min(speed / 210, 2.f) * (0.94f + 0.12f * s.rng.uni());
    }
    float y = 0, knock = 0;
    for (int b = 0; b < 2; ++b) {
        s.contact[b] += hit[b] / std::max(s.contactK, 1e-4f) * 0.16f; // (a blow lasts a fraction of a millisecond)
        const float f = s.contact[b] * s.contactK; s.contact[b] -= f; knock += f;
        for (auto& q : s.bell[b]) y += q.tick(f);
        y += s.twin[b].tick(f);
    }
    const float loose = s.rattle * s.rng.bi() * (std::fabs(y) * 0.16f + 0.5f * knock);
    for (auto& q : s.box) y += 0.8f * q.tick(knock * 1.3f + 0.3f * loose);
    return knee(s.out.high((y + 0.5f * loose + 0.25f * knock * s.rng.bi()) * s.level));
}

// ---------------------------------------------------------------- FRET
constexpr int PARTIALS = 9;
struct Fret {
    Rng rng;
    float t, len, wait; int slides; float grit, top;
    double wind; float inc, dInc, amp, dAmp, tone;
    Mode body[4], wire[2], str[PARTIALS];
    float land, landK, wobble;
    Svf nail; Pole follow;
    bool landed, said, lifted;
    Wander shake;
    NoDc out;
};
void slide(Fret& s, const Ctl& c) { // one move of the hand: how far, how long, how fast
    const Op& o = *c.op;
    const float speed = clip(c.pos, 0, 1), far = clip(c.posY, 0, 1);
    s.len = (0.38f - 0.29f * speed) * (0.45f + 0.75f * far) * (0.8f + 0.4f * s.rng.uni());
    // the windings pass at the key's own octaves, up where a squeak lives: 1.1 to 3.3 kHz at the hand's fastest
    float hz = float(c.hz); while (hz < 1100) hz *= 2; while (hz > 3300) hz *= 0.5f;
    s.top = hz * (0.94f + 0.12f * s.rng.uni());
    s.t = 0; s.landed = false;
    s.grit = knob(o.breath);
}
void setFret(Mem m, const Ctl& c) {
    Fret& s = big<Fret>(m);
    const Op& o = *c.op;
    const float sr = float(c.sr), dt = float(c.n) / sr;
    if (!s.said) {
        s.said = true;
        s.rng.s = c.seed | 1;
        for (int i = 0; i < 4; ++i) s.rng.next();
        slide(s, c);
        s.slides = s.rng.uni() < 0.22f ? 1 : 0; // (now and then the hand goes on, and back)
    }
    for (int i = 0; i < PARTIALS; ++i) {
        const float n = float(i + 1);
        s.str[i].set(float(c.hz) * n * std::sqrt(1 + 0.00012f * n * n), (c.held ? 0.25f + 3.2f * knob(o.damp) : 0.12f) / (1 + 0.22f * n), sr, 1);
    }
    s.t += dt;
    if (s.t >= s.len) {
        if (!s.landed) { // the finger comes down behind the fret, and the string says so
            s.landed = true;
            s.land = knob(o.snap) * (0.4f + 0.6f * c.vel) * (0.8f + 0.4f * s.rng.uni());
            const float ring = 0.42f * knob(o.cons) * (0.35f + 0.65f * c.vel);
            for (int i = 0; i < PARTIALS; ++i) if (s.str[i].c != 0) s.str[i].x += ring / (1 + 0.55f * float(i)) * sin1(0.11f * float(i + 1) + 0.03f);
            s.wait = 0.05f + 0.13f * s.rng.uni();
        }
        // AGAIN: the hand keeps moving while the key is held
        s.wait -= dt;
        const float again = knob(o.dens);
        if (s.slides > 0 && s.wait <= 0) { --s.slides; slide(s, c); }
        else if (again > 0.02f && c.held && s.wait <= -(1.6f - 1.5f * again)) slide(s, c);
        if (!c.held && !s.lifted && s.slides == 0) { s.lifted = true; s.land += 0.25f * knob(o.snap); }
    }
    const float u = s.t < s.len ? s.t / s.len : 1.f;
    // a reach of the arm: slow, fast, slow, the smoothest there is (Flash and Hogan 1985)
    const float v = 16 * u * u * (1 - u) * (1 - u), shake = 1 + 0.05f * s.shake.step(s.rng, dt * 30);
    const float inc = s.top * (0.12f + 0.88f * v) * shake / sr, amp = v > 0 ? v * std::sqrt(std::sqrt(v)) * (0.35f + 0.65f * c.vel) : 0.f;
    if (c.n <= 0) { s.inc = inc; s.amp = amp; s.dInc = s.dAmp = 0; } else { s.dInc = (inc - s.inc) / float(c.n); s.dAmp = (amp - s.amp) / float(c.n); }
    s.tone = tame(0.30f + 0.45f * clip(c.posZ, 0, 1), s.top * 1.1f, sr);
    static const float B[4] = { 98, 205, 395, 720 }, Q[4] = { 0.09f, 0.07f, 0.05f, 0.03f }, G[4] = { 0.9f, 0.7f, 0.5f, 0.4f };
    for (int i = 0; i < 4; ++i) s.body[i].set(B[i], Q[i], sr, G[i]);
    s.wire[0].set(1240, 0.05f, sr, 0.10f); s.wire[1].set(2480, 0.03f, sr, 0.07f); // (the string rung end to end)
    s.nail.set(3800, 4200, sr);
    s.landK = poleK(900, sr);
}
void startFret(Mem m, const Ctl& c) { setFret(m, c); }
float tickFret(Mem m, float pm) {
    Fret& s = big<Fret>(m);
    const float in = push(pm), w = s.rng.bi();
    s.inc += s.dInc; s.amp += s.dAmp;
    s.wobble = s.follow.low(w, 0.06f);
    s.wind += double(s.inc) * (1 + 0.55 * double(s.wobble)); s.wind -= std::floor(s.wind);
    const float skin = s.nail.band(w);
    const float squeak = pulses(float(s.wind), s.tone) * (1 + 1.3f * s.wobble);
    const float rub = std::max(0.f, s.amp) * (0.62f * squeak + (0.25f + 1.1f * s.grit) * skin * (0.6f + 0.4f * squeak));
    const float go = s.land * s.landK; s.land -= go;
    float y = 0.55f * rub;
    for (auto& q : s.body) y += q.tick(0.5f * go + 0.02f * rub);
    for (auto& q : s.wire) y += q.tick(rub + go * 0.5f);
    for (auto& q : s.str) y += 0.5f * q.tick(0.004f * in);
    y += 0.5f * go * w;
    return knee(s.out.high(0.8f * y));
}

// ---------------------------------------------------------------- BREATH
struct Breath {
    Rng rng;
    Svf form[4], pipe[3];
    Ramp flow, sing;
    float t, len, form0[4], lipsTo; Pole lips;
    Wander shake, flutter;
    double shiver;
    Mode kiss[2];
    NoDc out;
    bool said, gone;
};
void setBreath(Mem m, const Ctl& c) {
    Breath& s = big<Breath>(m);
    const Op& o = *c.op;
    const float sr = float(c.sr), dt = float(c.n) / sr;
    const float effort = clip(c.pos, 0, 1) * (0.4f + 0.6f * c.vel), size = 0.35f + 1.9f * knob(o.damp);
    if (!s.said) {
        s.said = true;
        s.rng.s = c.seed | 1;
        for (int i = 0; i < 4; ++i) s.rng.next();
        s.len = size * (0.8f + 0.4f * s.rng.uni());
        for (float& f : s.form0) f = 1 + 0.07f * s.rng.bi();
        // (lips that part make a small click)
        s.kiss[0].set(1450, 0.006f, sr, 1); s.kiss[1].set(3300, 0.004f, sr, 1);
        s.kiss[0].x = 0.16f * knob(o.snap); s.kiss[1].x = 0.12f * knob(o.snap);
    }
    s.t += dt;
    if (!c.held && !s.gone) { s.gone = true; s.t = 0; s.len = size * (0.9f + 0.4f * s.rng.uni()); }
    const float cycle = knob(o.dens); // AGAIN: breathing on while the key is held, a breath in so many beats
    float flow = 0; bool in = true;
    if (s.gone) { const float u = s.t / s.len; flow = std::min(1.f, s.t * 22) * s88m::exp(-2.6f * u) * (0.15f + 0.95f * knob(o.sub)); in = false; }
    else if (cycle > 0.02f) {
        const float per = 60 / float(c.bpm) * (cycle < 0.3f ? 8.f : cycle < 0.55f ? 4.f : cycle < 0.8f ? 2.f : 1.f), u = s.t / per - std::floor(s.t / per);
        in = u < 0.42f;
        flow = in ? s88m::pow(std::max(0.f, sin1(0.5f * u / 0.42f)), 0.8f) : 0.85f * clip((u - 0.46f) * 14, 0, 1) * s88m::exp(-3.4f * std::max(0.f, u - 0.5f));
    } else { // in: it rises, and stops when the chest is full; held longer than that, a little goes on moving
        const float u = s.t / s.len;
        flow = std::min(1.f, 0.35f + s.t * 7) * (u < 1 ? 1 - 0.25f * u : 0.75f * s88m::exp(-(u - 1) * 7)) + 0.16f;
    }
    s.shiver += double(dt) * (7.5 + 2 * double(s.flutter.step(s.rng, dt * 3)));
    s.shiver -= std::floor(s.shiver);
    flow *= 1 - 0.75f * knob(o.cons) * std::max(0.f, sin1(float(s.shiver))) + 0.13f * s.shake.step(s.rng, dt * 9);
    // turbulence grows faster than the flow that makes it
    s.flow.to(s88m::pow(std::max(0.f, flow) * (0.35f + 0.85f * effort) + 1e-6f, 1.7f), c.n);
    // the mouth: ee, eh, ah, oh, oo. Breathing in, the narrow place is at the lips and teeth; out, it is the throat
    float f[5], a[5], b[5];
    vowelAt(clip(c.posY, 0, 1), 0.55f, f, a, b);
    for (int i = 0; i < 4; ++i) s.form[i].set(std::min(0.4f * sr, f[i] * (in ? 1.12f : 1.f) * s.form0[i]), (110 + 0.09f * f[i]) * (in ? 1.5f : 1.1f), sr);
    // KEY: lips drawn round until the air sings the note, as in a whistle that never quite starts
    const float key = float(c.hz);
    for (int i = 0; i < 3; ++i) s.pipe[i].set(std::min(0.42f * sr, key * float(i + 1)), 7 + 0.012f * key * float(i + 1), sr);
    s.sing.to(clip(c.posZ, 0, 1), c.n);
    s.lipsTo = poleK(in ? 9000.f : 5200.f, sr);
}
void startBreath(Mem m, const Ctl& c) { setBreath(m, c); }
float tickBreath(Mem m, float pm) {
    Breath& s = big<Breath>(m);
    const float g = std::max(0.f, s.flow.next() * (1 + 0.5f * push(pm)));
    const float x = s.lips.low(s.rng.bi(), s.lipsTo) * g;
    static const float A[4] = { 0.9f, 1.15f, 1.0f, 0.9f };
    float y = 0.10f * x;
    for (int i = 0; i < 4; ++i) y += A[i] * s.form[i].band(x);
    const float sing = s.sing.next();
    const float p = 5.2f * s.pipe[0].band(x) + 1.9f * s.pipe[1].band(x) + 0.9f * s.pipe[2].band(x);
    y += sing * (p - 0.55f * y);
    for (auto& q : s.kiss) y += q.tick(0);
    return knee(s.out.high(1.25f * y));
}

// ---------------------------------------------------------------- SWELL
constexpr int BRONZE = 19; // (the crash in StruckTables.h)
struct Swell {
    Rng rng;
    float zr[struck::NMODE], zi[struck::NMODE], pr[struck::NMODE], pi[struck::NMODE], loss[struck::NMODE];
    Svf band[2][struck::NBAND]; float amp[struck::NBAND], fast[struck::NBAND], slow[struck::NBAND], share[struck::NBAND];
    float now[struck::NBAND], step[struck::NBAND];
    float left, after, wash; int nM; bool said, hit;
    NoDc out[2];
};
void aim(Swell& s, float sr) { // each mode's turn a sample: growing before the blow, dying after it
    for (int j = 0; j < s.nM; ++j) {
        const float a = std::sqrt(s.pr[j] * s.pr[j] + s.pi[j] * s.pi[j]);
        const float to = s88m::exp((s.hit ? -s.loss[j] / std::max(0.15f, s.after) : s.loss[j]) / sr);
        if (a > 0) { s.pr[j] *= to / a; s.pi[j] *= to / a; }
    }
}
void setSwell(Mem m, const Ctl& c) {
    Swell& s = big<Swell>(m);
    const Op& o = *c.op;
    const float sr = float(c.sr), dt = float(c.n) / sr;
    if (!s.said) {
        s.said = true;
        s.rng.s = c.seed | 1;
        for (int i = 0; i < 4; ++i) s.rng.next();
        const struck::Skin& k = struck::skinOf(BRONZE);
        // LANDS: how many beats from the key to the blow (none: the cymbal is only struck)
        static const float BEATS[9] = { 0, 0.5f, 1, 1.5f, 2, 3, 4, 6, 8 };
        const float len = s.left = BEATS[std::clamp(int(knob(o.dens) * 8.99f), 0, 8)] * 60 / float(c.bpm);
        const float least = len > 0 ? 1 / len : 0; // (one that swells must start from nearly nothing)
        const float tune = float(c.hz) / 261.63f, size = std::sqrt(tune), bright = clip(c.posY, 0, 1); // (a smaller cymbal is higher, and dies sooner)
        const float hold = 0.75f + 1.6f * (1 - clip(c.pos, 0, 1));      // (STEEP: how late it all comes)
        const float force = s88m::pow(10.f, -14 * (1 - c.vel) / 20);
        s.nM = std::min(k.nMode, struck::NMODE);
        for (int j = 0; j < s.nM; ++j) {
            const float hz = float(k.hz[j]) * tune, w = hz / sr;
            if (w > 0.43f) continue;
            s.loss[j] = clip(float(k.loss[j]) * size / hold, std::max(0.2f, 2.3f * least), 60);
            const float g = float(0.35 * k.g[0][j] + 0.65 * k.g[1][j]) * force * 2.2f * s88m::pow(std::max(0.05f, hz / 1500), 0.5f * (bright - 0.5f));
            const float ph = s.rng.uni(), at = g * s88m::exp(-s.loss[j] * len);
            s.zr[j] = at * cos1(ph); s.zi[j] = at * sin1(ph);
            s.pr[j] = cos1(w); s.pi[j] = sin1(w);
        }
        for (int b = 0; b < struck::NBAND; ++b) {
            const float hz = 125 * s88m::exp2(0.5f * float(b)) * std::sqrt(tune);
            const double d = std::max(k.band[0][b], k.band[1][b]);
            if (d <= -150 || hz > 0.42f * sr) continue;
            // (white noise through the band, brought to its level)
            s.amp[b] = float(s88m::pow(10., d / 20)) * force * s88m::exp2((bright - 0.5f) * 0.5f * float(b - 7)) * std::sqrt(0.5f * sr / (1.5708f * hz / 2.87f));
            s.fast[b] = std::max(float(k.fast[b]) * size / hold, 2 * least); s.slow[b] = std::max(float(k.slow[b]) * size / hold, 1.6f * least);
            const float q = float(s88m::pow(10., k.slowDb[b] / 20)); s.share[b] = q / (1 + q);
            for (int e = 0; e < 2; ++e) s.band[e][b].set(hz, hz / 2.87f, sr);
        }
        aim(s, sr);
    }
    s.after = 1.6f * knob(o.damp);
    s.wash = 0.25f + 1.5f * knob(o.breath);
    s.left -= dt;
    if (!s.hit && s.left <= 0) { s.hit = true; aim(s, sr); }
    for (int b = 0; b < struck::NBAND; ++b) if (s.amp[b] > 0) {
        const float t = std::fabs(s.left);
        float e = s.amp[b] * (s.share[b] * s88m::exp(-s.slow[b] * t) + (1 - s.share[b]) * s88m::exp(-s.fast[b] * t));
        if (s.hit) e = s.after > 0 ? s.amp[b] * (s.share[b] * s88m::exp(-s.slow[b] * t / std::max(0.15f, s.after)) + (1 - s.share[b]) * s88m::exp(-s.fast[b] * t)) : 0.f;
        if (c.n <= 0) { s.now[b] = e; s.step[b] = 0; } else s.step[b] = (e - s.now[b]) / float(c.n);
    }
    if (s.hit && s.after <= 0) { const float gone = s88m::exp(-dt / 0.006f); for (int j = 0; j < s.nM; ++j) { s.zr[j] *= gone; s.zi[j] *= gone; } } // (snatched away)
}
void startSwell(Mem m, const Ctl& c) { setSwell(m, c); }
float tickSwell(Mem m, float pm) {
    Swell& s = big<Swell>(m);
    float a = 0, b = 0;
    const float in = s.hit ? 0.002f * push(pm) : 0.f; // (a mode that grows is not to be pushed)
    for (int j = 0; j < s.nM; ++j) {
        const float r = s.zr[j] * s.pr[j] - s.zi[j] * s.pi[j], i = s.zr[j] * s.pi[j] + s.zi[j] * s.pr[j];
        s.zr[j] = snap0(r + (j < 4 ? in : 0)); s.zi[j] = snap0(i);
        if (j & 1) a += r; else b += r;
    }
    float ear[2] = { a + 0.6f * b, b + 0.6f * a };
    const float w[2] = { s.rng.bi(), s.rng.bi() };
    for (int k = 0; k < struck::NBAND; ++k) if (s.amp[k] > 0) {
        s.now[k] += s.step[k];
        const float g = s.now[k] * s.wash;
        ear[0] += g * s.band[0][k].band(w[0]); ear[1] += g * s.band[1][k].band(w[1]);
    }
    const float l = knee(s.out[0].high(0.62f * ear[0])), r = knee(s.out[1].high(0.62f * ear[1]));
    sides(m, l, r);
    return 0.5f * (l + r);
}
} // namespace

const Model WILD_CLAPS = { "CLAPS", startClaps, setClaps, tickClaps };
const Model WILD_TELEPHONE = { "TELEPHONE", startPhone, setPhone, tickPhone };
const Model WILD_FRET = { "FRET", startFret, setFret, tickFret };
const Model WILD_BREATH = { "BREATH", startBreath, setBreath, tickBreath };
const Model WILD_SWELL = { "SWELL", startSwell, setSwell, tickSwell };
} // namespace kind
} // namespace s88
