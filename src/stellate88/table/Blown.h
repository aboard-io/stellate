// One player at a wind instrument of the engine's (Brass.cpp, Reed.cpp, Flue.cpp): the track's notes become breath, tongue and lips.
// He has one mouth, so he plays one note at a time: the last key pressed, and when that comes up the highest that is still down, joined to
// it. What hands have done to the instrument goes with every word to the model (Deeds.h).
//
//   Mouth   what he is doing: which note, how hard, how long, and how much air goes through him now. It is movement: it stands in the
//           thing's body, is kept with it and comes back with a jump, and the water and the fingers go by it, never by the sound
//   Blown   what is heard of it. Three horns, for notes that are begun afresh while the last ones still ring out of the others
//
// How a note begins and ends is his:
//   a key pressed while another is down      a slur: the fingers move, the breath goes on, no tongue
//   a key pressed as the last one comes up   the tongue only touches the reed, on the same breath
//   a key after a rest                       a breath of its own: soft ones let in by the air, strong ones by the tongue
//   no key any more                          a short note is stopped by the tongue, a long one runs out with the breath
#pragma once
#include "Bore.h"
#include "World.h"
#include "../Deeds.h"
#include "../Kinds.h"
#include "../Model.h"

namespace s88 {
namespace tabletop {

struct Mouth {
    enum How { FRESH, TONGUED, SLURRED };
    static constexpr float GAP = 0.07f; // s of rest that he goes over on one breath
    int note = 60, how = FRESH;
    float vel = 0.7f;
    int held = 0;            // he blows
    float age = 0;           // s since this note began
    float since = 9;         // and since he last stopped
    float air = 0;           // what goes through him now, 0..1: BREATH, how hard the key was struck, and how the breath comes and goes
    uint32_t count = 0;      // the notes he has played in this round
    uint32_t who = 1;        // this one's dice
    float blind = 0;         // s that a jump has taken so far, in which nobody could tell him which keys are down; under 0: it is over, and he is told in a moment
    static constexpr float MOST_BLIND = 1; // (he does not blow on a guess for longer: through bars of rest it emptied the tank)

    float toss(uint32_t k) const { return World::some(who * 2654435761u + k * 7919u) * 2 - 1; } // -1..1, for this note
    static bool down(const World& w, int n) { return w.down[n >> 5] >> (n & 31) & 1; }

    // a key goes down, at this very sample
    void key(World& w, int n, float hard) {
        blind = 0; how = !held && since > GAP ? FRESH : held && n != note && down(w, note) ? SLURRED : TONGUED;
        w.down[n >> 5] |= 1u << (n & 31);
        note = n; vel = std::clamp(hard, 0.05f, 1.f); held = 1; age = 0;
        who = (uint32_t(n) * 131u + uint32_t(w.now) * 7919u + w.seed) | 1u; ++count;
    }
    // the breath through one note: it leans into it, holds, and slowly runs low, and is never quite steady
    float shape() const {
        const float t = age, peak = 0.45f + 0.25f * (1 + toss(1)), rise = t < peak ? t / peak : 1;
        const float swell = (0.10f + 0.05f * toss(2)) * rise * rise * (3 - 2 * rise), tired = std::min(0.22f, 0.045f * std::max(0.f, t - peak));
        const float sway = 0.022f * s88m::sin(t * (4.1f + toss(3)) + 3 * toss(4)) + 0.014f * s88m::sin(t * (10.3f + 2 * toss(5)) + 3 * toss(6));
        return 0.95f + swell - tired + sway * std::min(1.f, 3 * t);
    }
    static int highest(const World& w) { for (int n = 127; n >= 0; --n) if (down(w, n)) return n; return -1; }
    // once a step. mine: the track's keys are his. In a jump nobody knows which keys are down, and for a while he goes on as he was. The first
    // step after it still has the keys of the place he came from: he looks at the next one's
    // true: he plays another note now, joined to the last
    bool step(const World& w, bool mine, float breath, bool reservoir = false) {
        bool other = false;
        if (w.silent) { blind = std::max(0.f, blind) + w.dt; if (held && blind > MOST_BLIND) { held = 0; since = 0; } }
        else if (blind > 0) blind = -1;
        else {
            const int next = !mine ? -1 : held && down(w, note) ? note : held || blind < 0 ? highest(w) : -1;
            if (next < 0) { if (held) { held = 0; since = 0; } }
            else if (!held) { note = next; how = FRESH; held = 1; age = 0; ++count; } // (it is held where the song goes on, and he had let go)
            else if (next != note) { note = next; how = SLURRED; age = 0; ++count; other = true; }
            blind = 0;
        }
        age += w.dt;
        if (!held) since = std::min(9.f, since + w.dt);
        const float to = held ? (!reservoir && mine && w.breath >= 0 ? w.breath : breath) * (0.55f + 0.45f * vel) * shape() : 0;
        air += (to - air) * std::min(1.f, w.dt * (held ? 45 : 14));
        World::settle(air);
        return other;
    }
};

struct Blown {
    struct Voice {
        alignas(16) unsigned char st[kind::stateBytes];
        float buf[kind::memLen];
        bool on = false, held = false;
        int note = 60;       // its own: the other horn is on the next one already
        float left = 1;      // 1, or less and less: it was taken over by the next
        float last = 0;      // what it gave last
    } voice[3];
    float ends = 0, endsBy = 0.99f; // what a horn still gave when it was taken away for another note, on its way to nothing in 3 ms
    int now = 0;             // which of them he blows
    const kind::Model* model = nullptr;
    Op op;
    double sr = 48000;
    bool fed = false;        // a reservoir supplies the pressure, including breath control
    bool afresh = false;     // a note that is tongued begins a horn of its own (a long one burbles between two notes: OneBreath.h)
    int since = 0;
    float breath = 0.6f, lip = 0.5f, z = 0.157f;
    float least = 0;         // the softest key is played as hard as this: a player leaves nothing half said
    float tongue = 0.6f;     // how much tongue a strong note has. A soft one has less
    uint32_t played = 0;
    const Deeds* deeds = nullptr;

    // ---- what sounds into it: as it is blown it goes into the model's own open end, and it pulls at the lips. When nobody blows, the tube alone answers (Bore.h)
    static constexpr float GIVES = 0.5f;
    Bore bore;
    float far[Deeds::STEP] = {}, takes = 1, blows = 0; // (takes: how loud its own waves are beside what is heard on the table. At 4 two horns on full cords howl)
    // air: what is heard at its open end. sung: what a string brings to the mouthpiece. shut: water stands before it
    float answers(const Mouth& m, int at, float air, float sung, float shut) {
        blows += (std::min(1.f, 12 * m.air) - blows) * 0.002f;
        far[at] = blows * takes * air;
        return bore.tick((1 - blows) * ((1 - shut) * air + sung));
    }
    void provision(double rate) { sr = rate; endsBy = float(1 - 1 / (0.003 * rate)); rest(); }
    void rest() { for (Voice& v : voice) { v.on = v.held = false; v.left = 1; v.last = 0; } played = 0; now = 0; ends = 0; std::fill_n(far, Deeds::STEP, 0.f); blows = 0; bore.rest(); }
    bool on() const { for (const Voice& v : voice) if (v.on) return true; return false; }
    const void* st() const { return voice[now].on ? voice[now].st : nullptr; }
    kind::Ctl ctl(const World& w, const Mouth& m, const Voice& v, int n, bool struck) const {
        kind::Ctl c;
        const bool mine = &v == &voice[now];
        c.op = &op; c.sr = sr; c.n = n; c.note = v.note; c.wave = op.wave;
        c.key = 440 * s88m::exp2(double(v.note - 69) / 12);
        c.hz = c.key * s88m::exp2(double(cents(m) + 100 * w.bend) / 1200); // (a player bends it with the lips, or the slide)
        const float pressure = fed ? breath : (w.breath >= 0 ? w.breath : breath) * m.shape();
        c.pos = std::clamp(pressure, 0.f, 1.f); c.posY = lip; c.posZ = z;
        if (const auto& r=w.reflex(); r.strength != 0 && mine) {
            // The lip jumps register, closes, then overblows on the return.
            c.hz*=s88m::exp2((r.yelp()+r.aim*1.6f)/12);
            c.posY=std::clamp(c.posY+.42f*r.shock,0.f,1.f);
            c.pos=Nerves::unit(c.pos*r.push()*(1-r.swallow()));
        }
        c.vel = least + (1 - least) * m.vel; c.held = v.held; c.touch = 1;
        c.seed = c.dice = c.who = m.who; c.played = played; c.struck = struck; c.deeds = deeds;
        c.running = w.running; c.beat = w.pos16 / 4; c.clock = double(w.now) * double(w.dt);
        // short and strong is tongued to the end; the rest runs out with the breath
        const float begins = std::clamp(tongue * (0.45f + 0.75f * m.vel) + 0.10f * m.toss(7), 0.12f, 1.f);
        c.tongue = v.held ? begins : !mine || (m.age < 0.24f && m.vel > 0.35f) ? 0.8f : 0.2f;
        return c;
    }
    float wander = 0;        // cents that a held note strays
    float cents(const Mouth& m) const { return wander * std::min(1.f, 2 * m.age) * (s88m::sin(m.age * (2.3f + 0.6f * m.toss(8)) + 3 * m.toss(9)) + 0.5f * s88m::sin(m.age * 6.1f + 3 * m.toss(10))); }

    // the note that he has just begun, at this very sample
    void begin(const World& w, const Mouth& m) {
        ++played;
        Voice* v = &voice[now];
        const bool over = !v->on || m.how == Mouth::FRESH || (afresh && m.how == Mouth::TONGUED);
        if (over) {
            if (v->on) { // (it rings on, stopped, while the other begins)
                v->held = false; model->block({ v->buf, v->st }, ctl(w, m, *v, STEP, false));
                const auto worth = [&](int k) { return k == now ? 2.f : voice[k].on ? voice[k].left : -1.f; };
                int to = 0;
                for (int k = 1; k < 3; ++k) if (worth(k) < worth(to)) to = k;
                now = to; v = &voice[now];
                if (v->on) ends += v->last;
            }
            v->last = 0;
            std::memset(v->st, 0, sizeof v->st); std::memset(v->buf, 0, sizeof v->buf);
            v->on = v->held = true; v->left = 1; v->note = m.note;
            model->start({ v->buf, v->st }, ctl(w, m, *v, 0, true));
        } else { v->held = true; v->note = m.note; model->block({ v->buf, v->st }, ctl(w, m, *v, STEP, m.how != Mouth::SLURRED)); }
        since = 0;
    }
    // once a step, after his own. other: he has gone to another note
    void step(const World& w, const Mouth& m, bool other) {
        Voice& v = voice[now];
        if (m.held && !v.on) { begin(w, m); return; } // (a song that begins in the middle of his note)
        const bool endsNote = v.on && v.held && !m.held;
        if (endsNote || other) since = 3;
        if (++since < 4) return; // (what the model is told changes no faster than that)
        since = 0;
        for (Voice& q : voice) {
            if (!q.on) continue;
            if (&q == &v) { q.held = m.held != 0; q.note = m.note; }
            if (model->done({ q.buf, q.st }) || q.left < 1e-4f) { q.on = false; continue; }
            if (&q == &v) model->block({ q.buf, q.st }, ctl(w, m, q, 4 * STEP, false));
        }
    }
    float tick(float pm = 0) {
        float sum = 0;
        for (Voice& q : voice) if (q.on) {
            const float y = model->tick({ q.buf, q.st }, &q == &voice[now] ? pm : 0.f);
            if (&q != &voice[now]) q.left *= 1 - 22 / float(sr);
            q.last = y * q.left;
            sum += q.last;
        }
        ends = std::fabs(ends) < 1e-7f ? 0.f : ends * endsBy;
        return sum + ends;
    }
    // what is louder than the rest of the table can carry gives way, softly
    static float top(float v) { const float a = std::fabs(v); return a < 0.8f ? v : std::copysign(0.8f + (a - 0.8f) / (1 + 0.6f * (a - 0.8f)), v); }
};

} // namespace tabletop
} // namespace s88
