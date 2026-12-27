// HAND's claps, snaps and tap shoes (Hand.h; docs/HANDS.md). Three things each, and hiss is none of them:
//   a BLOW     two things that meet, never all at once: a few contacts, a tenth of a millisecond each, within a millisecond or two.
//              They set ringing what is there to ring: the pocket of air shut between two palms (its pitch falls as it opens again) and
//              the flesh round it; or an aluminium plate, which then knocks against its own screws;
//   a FLOOR    under a shoe, the measured panel of a wooden box (Struck.h's CAJON), one for the dancer: each blow is another on it;
//   a ROOM     two hundred echoes at unrelated times, none of them fed back (ROOM): a small ring of delays has too few pitches of its
//              own, and every blow rang with them. A clap is over in five milliseconds. The rest of what one hears
//              of it is the room: without one it is a tick.
#include "Hand.h"
#include "Struck.h"
#include "Model.h"
#include <algorithm>
#include <cmath>

namespace s88::kind {
namespace {
constexpr float PI = 3.14159265f;
constexpr int NRING = 8, NTOUCH = 7, MOST = 6; // what rings in a thing; its contacts in a blow; blows, or people, at once
constexpr float GIVES = .28f;                  // (a clap at arm's length is over 100 dB, for a millisecond: the air and the ear give way a little)
constexpr float LIVELY = .62f;                 // how loud the room is, ROOM all the way up
constexpr int CAJON = 22;                      // (its place in StruckTables.h)

struct Ring { float hz, loss, size; };
struct Thing {                                 // what is struck
    Ring ring[NRING];
    float open;                                // how far over its pitch it starts, semitones: a pocket still closing
    float spread, width;                       // ms: the contacts' spread, and how long each lasts at mf
    float hiss;                                // air pressed out, through the same resonances
    float rattle;                              // knocks after the blow: a plate loose on its screws
    float click;                               // the contacts themselves
};
enum Things { FLAT, CUPPED, FINGERS, SNAP, SNAP_SOFT, TOE, HEEL };
// (a pair of hands as Repp heard them, 1987: palms flat across each other, 1 to 3 kHz; cupped, a peak under 1 kHz; fingers on a palm,
// over 2 kHz. Four dry claps by one person give the shape of the first, and how soon it goes: 20 dB in 3 ms.)
const Thing THINGS[] = {
    { { { 235, 130, .10f }, { 460, 260, .20f }, { 1120, 620, 1.35f }, { 1640, 820, 1.35f }, { 2230, 950, 1.2f }, { 3150, 1200, .75f }, { 4700, 1500, .80f }, { 7600, 2000, .85f } }, 3.f, 1.3f, .11f, .5f, 0, .25f },
    { { { 175, 100, .17f }, { 360, 190, .28f }, { 690, 330, 1.6f }, { 980, 480, 1.05f }, { 1500, 700, .36f }, { 2300, 950, .22f }, { 3900, 1300, .14f }, { 6200, 1700, .09f } }, 5.f, 2.2f, .22f, .35f, 0, .25f },
    { { { 310, 200, .06f }, { 640, 360, .13f }, { 1900, 900, .72f }, { 2650, 1050, 1.f }, { 3500, 1200, 1.2f }, { 4900, 1500, 1.f }, { 6800, 1900, .8f }, { 9300, 2400, .6f } }, 1.5f, 1.7f, .08f, .45f, 0, .25f },
    // a finger let go from the thumb, on the pad below it: the hollow of the hand, which is a small jar with its mouth open
    { { { 290, 180, .12f }, { 760, 320, .22f }, { 1480, 400, 1.1f }, { 1790, 540, .80f }, { 2700, 720, .75f }, { 3600, 950, .55f }, { 5400, 1300, .42f }, { 8100, 1800, .34f } }, 2.f, .5f, .08f, .25f, 0, .25f },
    { { { 260, 180, .13f }, { 640, 320, .26f }, { 1220, 420, 1.1f }, { 1500, 560, .60f }, { 2300, 800, .42f }, { 3200, 1000, .24f }, { 5000, 1400, .14f }, { 7600, 1800, .09f } }, 2.f, .8f, .13f, .3f, 0, .25f },
    // plates of cast aluminium, held at three screws: none of their few notes is in tune with another. The last of
    // each is the board just under it
    { { { 2130, 620, .80f }, { 2780, 680, 1.2f }, { 3460, 780, 1.5f }, { 4320, 920, 1.4f }, { 5390, 1100, 1.25f }, { 6480, 1400, 1.1f }, { 7950, 1800, 1.f }, { 560, 80, .42f } }, 0, .30f, .05f, .02f, .40f, 1.5f },
    { { { 1420, 540, .95f }, { 1930, 600, 1.35f }, { 2560, 690, 1.5f }, { 3280, 800, 1.35f }, { 4150, 960, 1.1f }, { 5330, 1200, .9f }, { 6900, 1550, .75f }, { 345, 62, .55f } }, 0, .45f, .07f, .02f, .36f, 1.3f },
};

// a blow: what, how loud (dB), when (ms), semitones; how hard it is on the floor, and where there (0 a low boom .. 1 a high knock);
// and for a foot that brushes, how long the plate drags (ms) before it leaves or lands
struct Blow { int thing = -1; float db = 0, ms = 0, semis = 0, floor = 0, place = 0, drag = 0; };
struct Stroke { const char* name; Blow blow[4]; };
const Stroke CLAPS[] = {
    { "bright", { { FLAT } } },
    { "dull", { { CUPPED, 1 } } },
    { "fingers", { { FINGERS, -1 } } },
    { "double", { { FLAT }, { FLAT, -1, 118 } } },
};
const Stroke SNAPS[] = {
    { "snap", { { SNAP } } },
    { "soft", { { SNAP_SOFT, -4 } } },
};
const Stroke TAPS[] = {
    { "toe", { { TOE, 0, 0, 0, 1.25f, .8f } } },
    { "heel", { { HEEL, 0, 0, 0, 1.5f, .4f } } },
    { "stamp", { { HEEL, 2, 0, -1, 2.f, .1f }, { TOE, -3, 5, 0, .8f, .7f } } },
    { "brush", { { TOE, -7, 0, 1, .16f, 1, 60 } } },
    { "shuffle", { { TOE, -5, 0, 1, .3f, 1, 26 }, { TOE, -2, 92, 0, .45f, .9f, 16 } } },
    { "flap", { { TOE, -6, 0, 1, .28f, 1, 26 }, { TOE, 0, 70, 0, .8f, .8f } } },
    { "ball change", { { TOE, -4, 0, 0, .55f, .9f }, { TOE, 0, 105, -1, .9f, .7f } } },
    { "cramp roll", { { TOE, -3, 0, 0, .6f, .9f }, { TOE, -3, 58, 1, .6f, .8f }, { HEEL, -2, 116, 0, 1.f, .4f }, { HEEL, 0, 174, 1, 1.3f, .25f } } },
    { "scuff", { { HEEL, -4, 0, 1, .5f, .6f, 34 } } },
    { "shuffle ball change", { { TOE, -5, 0, 1, .3f, 1, 26 }, { TOE, -3, 85, 0, .45f, .9f, 16 }, { TOE, -3, 170, 0, .6f, .85f }, { TOE, 0, 255, -1, .9f, .7f } } },
};
struct List { const Stroke* strokes; int count; };
#define S88_LIST(l) { l, int(sizeof l / sizeof l[0]) }
const List LISTS[] = { S88_LIST(CLAPS), S88_LIST(SNAPS), S88_LIST(TAPS) };
#undef S88_LIST

float roll(uint32_t& d) { d ^= d << 13; d ^= d >> 17; d ^= d << 5; return float(int32_t(d)) * (1.f / 2147483648.f); }
float dB(float v) { return s88m::pow(10.f, v / 20); }

struct Touch { int at, len; float size; };
struct Hit {                                   // one blow, and what it set ringing
    float zr[NRING], zi[NRING], pr[NRING], pi[NRING], cr[NRING], ci[NRING], size[NRING], now[NRING], off[NRING]; // (now: what this contact gives each; off: this blow's own tuning; cr, ci: a sample's turn, at rest; pr, pi: now)
    Touch touch[NTOUCH];
    float gain, pan, open, hiss, own, was, air;
    int thing, wait, again, t, last, drag, dragLen, blow;
};
struct Echoes {                                // one a millisecond or so, each at a chance place in its own, half for each ear
    static constexpr int GROUPS = 25, EACH = 8, LONG = 6000;
    int at[GROUPS][EACH] = {}, sign[GROUPS][EACH] = {}; // (the first four of a group lean to one ear, the rest to the other)
    constexpr Echoes() {
        uint32_t d = 0x2F6E2B1u;
        for (int g = 0; g < GROUPS; ++g) for (int i = 0; i < EACH; ++i) {
            for (int k = 0; k < 3; ++k) { d ^= d << 13; d ^= d >> 17; d ^= d << 5; }
            at[g][(i % 2) * 4 + i / 2] = 84 + (g * EACH + i) * 29 + int((d >> 8) % 29); sign[g][(i % 2) * 4 + i / 2] = d & 64 ? 1 : -1;
        }
    }
};
constexpr Echoes ECHOES;
struct Room {                                  // at 24 kHz or thereabouts: what comes back from a wall has no top octave
    static constexpr int FLOATS = Echoes::LONG / 2;
    float gain[Echoes::GROUPS], dull[3], low[3][4], in, mid, side, midTo, sideTo;
    int w, phase, every;
};
struct Hands {
    Room room;
    struck::Play foot;                         // the floor's
    const Stroke* stroke;
    int wave, count, quiet;
    float level, sr, hard, vel, openFall, airFall, noise;
    uint32_t dice;
    bool floorOn, over;
};
constexpr int HITS = int((sizeof(Hit) * MOST + 3) / 4), FOUR = int((sizeof(Hit) * 4 + 63) / 64 * 16); // (a shoe has four blows at most: its floor comes after them)
static_assert(sizeof(Hands) <= stateBytes && HITS + Room::FLOATS <= memLen && FOUR + struck::MOST_FLOATS + Room::FLOATS <= memLen, "claps and their room fit an operator's memory");
Hit* hitsOf(Mem m) { return reinterpret_cast<Hit*>(m.buf); }
float* floorOf(Mem m) { return m.buf + FOUR; }
int16_t* roomOf(Mem m) { return reinterpret_cast<int16_t*>(m.buf + memLen - Room::FLOATS); }

double tuneOf(const Ctl& c) {                  // (RATIO, FINE and a bend move it; once STROKE has taken the strokes off the keys, a key does too)
    const double written = 440 * s88m::pow(2., (c.note - 69) / 12.), keyed = c.op->cons >= .5f ? s88m::pow(2., (c.note - 60) / 12.) : 1.;
    return std::clamp(keyed * (c.hz / written), .1, 10.);
}
void bend(Hit& q) {                            // a pocket that is still closing is a smaller one
    const float up = q.open > 1e-3f ? s88m::pow(2.f, q.open / 12) - 1 : 0;
    for (int i = 0; i < NRING; ++i) {
        if (up == 0) { q.pr[i] = q.cr[i]; q.pi[i] = q.ci[i]; continue; }
        const float x = std::min(up * s88m::atan2(q.ci[i], q.cr[i]), .5f), n = 1 / (1 + .25f * x * x), co = (1 - .25f * x * x) * n, si = x * n;
        q.pr[i] = q.cr[i] * co - q.ci[i] * si; q.pi[i] = q.cr[i] * si + q.ci[i] * co;
    }
}
void ringsOf(const Hands& h, Hit& q, float tune, float loss) { // every loss and pitch, as they are now
    const Thing& a = THINGS[q.thing];
    for (int i = 0; i < NRING; ++i) {
        const float hz = a.ring[i].hz * q.own * q.off[i] * tune, w = 2 * PI * hz / h.sr, r = hz < .45f * h.sr ? s88m::exp(-a.ring[i].loss * loss / h.sr) : 0;
        q.cr[i] = r * s88m::cos(w); q.ci[i] = r * s88m::sin(w);
    }
    bend(q);
}
// two things land: never twice the same
void land(Hands& h, Hit& q, const Blow& b) {
    const Thing& a = THINGS[q.thing];
    const float k = h.sr * .001f, narrow = s88m::pow(4.f, .5f - h.hard) * s88m::pow(7.f, .8f - h.vel); // (harder: shorter, and so brighter)
    const float width = a.width * narrow, spread = a.spread * (1.35f - .6f * h.vel);
    const int first = a.rattle > 0 ? 3 : NTOUCH;
    float all = 0;
    q.t = 0; q.last = 0;
    for (int i = 0; i < NTOUCH; ++i) {
        Touch& t = q.touch[i];
        float at = i ? spread * (.5f + .5f * roll(h.dice)) : 0, size = i ? .42f + .3f * roll(h.dice) : 1;
        if (i >= first) {
            at = 1.6f + 3.1f * float(i - first) + 1.4f * roll(h.dice);
            size = a.rattle * s88m::exp(-.38f * float(i - first)) * (.7f + .5f * roll(h.dice));
        } else all += size;
        t.len = std::max(2, int(width * (1 + .3f * roll(h.dice)) * k)); t.at = std::max(0, int(at * k)); t.size = size;
        q.last = std::max(q.last, t.at + t.len);
    }
    for (Touch& t : q.touch) t.size *= 2.f / (all * float(t.len)); // (however the push is shared out, its area is 1)
    q.open = a.open * (1 + .3f * roll(h.dice)); q.hiss = a.hiss * (.4f + .8f * h.vel);
    q.drag = q.dragLen = int(b.drag * (1 + .15f * roll(h.dice)) * k);
    for (float& v : q.off) v = 1 + (a.rattle > 0 ? .06f : .022f) * roll(h.dice); // (held a little otherwise, or trodden on elsewhere)
    for (int i = 0; i < NRING; ++i) q.size[i] = a.ring[i].size * (1 + (a.rattle > 0 ? .55f : .3f) * roll(h.dice)) * q.gain * s88m::pow(a.ring[i].hz / 1200, .9f * (h.vel - .8f)); // (a soft blow is a dull one)
}
void enter(Hands& h, Hit& q, const Blow& b, float db, float ms, float semis) {
    q = {};
    q.thing = b.thing; q.gain = dB(b.db + db); q.wait = std::max(1, int((b.ms + ms) * .001f * h.sr) + 1); q.own = s88m::pow(2.f, (b.semis + semis) / 12);
}
void settle(Mem m, Hands& h, const Ctl& c) {
    const float d = 2 * clip(c.op->damp / 100, 0, 1) - 1, loss = s88m::pow(d < 0 ? 2.5f : 8.f, d), tune = float(tuneOf(c));
    for (int i = 0; i < h.count; ++i) ringsOf(h, hitsOf(m)[i], tune, loss);
    h.foot.tune = 1.35f * tune; h.foot.hard = c.pos; h.foot.damp = clip(c.op->damp / 100 + .12f, 0, 1); // (boards over joists: a stiffer panel than the box it was measured on, and sooner still)
    Room& r = h.room;
    const float size = clip(c.posY, 0, 1), rate = h.sr / float(r.every), t60 = .15f + .8f * size * size;
    for (int g = 0; g < Echoes::GROUPS; ++g) {
        const float t = (84 + (float(g) + .5f) * 232) / rate, end = std::min(1.f, float(Echoes::GROUPS - g) / 6);
        r.gain[g] = LIVELY * size * s88m::pow(10.f, -3 * t / t60) * end;
    }
    constexpr float CUT[3] = { 7000, 4600, 3200 }; // (the later, the more walls and air it has met)
    for (int i = 0; i < 3; ++i) r.dull[i] = 1 - s88m::exp(-2 * PI * CUT[i] / rate);
}
void begin(Mem m, const Ctl& c) {
    Hands& h = state<Hands>(m); h = {};
    h.wave = std::clamp(c.wave, 0, int(HAND_TAPS)); h.sr = float(c.sr); h.dice = c.gesture() * 2654435761u | 1u; // (the player's own throw: Kinds.h)
    for (int i = 0; i < 3; ++i) (void)roll(h.dice);
    const List& l = LISTS[h.wave];
    const int one = int(c.op->cons + .5f);
    h.stroke = &l.strokes[(one > 0 ? one - 1 : ((c.note % 12) + 12) % 12) % l.count];
    h.hard = clip(c.pos, 0, 1); h.vel = clip(c.vel, .02f, 1); h.level = .55f * dB(26 * (s88m::pow(h.vel, .6f) - 1));
    h.openFall = s88m::exp(-16 / (.0018f * h.sr)); h.airFall = s88m::exp(-1 / (.0045f * h.sr)); h.noise = .05f * std::sqrt(48000 / h.sr);
    const Blow* b = h.stroke->blow;
    int blows = 0; while (blows < 4 && b[blows].thing >= 0) ++blows;
    if (h.wave == HAND_TAPS) {
        h.count = blows;
        for (int i = 0; i < blows; ++i) {
            Hit& q = hitsOf(m)[i];
            const float db = 1.3f * roll(h.dice), ms = i ? 5 * roll(h.dice) : 0, semis = .5f * roll(h.dice); // (one at a time: a call's arguments are worked out in the compiler's own order)
            enter(h, q, b[i], db, ms, semis); q.blow = i; q.pan = .16f * roll(h.dice);
        }
    } else {                                   // each has other hands, stands elsewhere, and lands when they land
        h.count = std::clamp(int(1.5f + c.op->dens * .01f * (MOST - 1)), 1, MOST);
        const float less = -2.1f * s88m::log(float(h.count)) / .693147f;
        for (int i = 0; i < h.count; ++i) {
            Hit& q = hitsOf(m)[i];
            const float db = less + (i ? -1.5f + 2.5f * roll(h.dice) : 0), ms = i ? clip(c.posZ, 0, 1) * 130 * std::fabs(roll(h.dice)) : 0, semis = (i ? 4.2f : .9f) * roll(h.dice);
            enter(h, q, b[0], db, ms, semis);
            q.pan = (h.count > 1 ? .75f : .08f) * roll(h.dice);
            if (blows > 1) q.again = int((b[1].ms + 9 * roll(h.dice)) * .001f * h.sr);
        }
    }
    for (int i = 0; i < h.count; ++i) land(h, hitsOf(m)[i], b[hitsOf(m)[i].blow]);
    h.room.every = std::max(1, int(h.sr / 24000 + .5f));
    h.foot = {}; h.foot.sr = c.sr; h.foot.vel = h.vel; h.foot.seed = c.gesture() ^ 0x51ED27u; h.foot.noise = .2f;
    settle(m, h, c);
}
void block(Mem m, const Ctl& c) {
    Hands& h = state<Hands>(m);
    settle(m, h, c);
    if (h.floorOn) struck::control(floorOf(m), struck::skinOf(CAJON), h.foot);
}
void stepOn(Mem m, Hands& h, const Blow& b) {  // the foot's weight, on a floor that may still be sounding
    h.foot.place = clip(b.place + .12f * roll(h.dice), 0, 1);
    const float force = .42f * b.floor * (1 + .15f * roll(h.dice));
    if (h.floorOn) struck::again(floorOf(m), struck::skinOf(CAJON), h.foot, force);
    else struck::start(floorOf(m), struck::skinOf(CAJON), h.foot, force);
    h.floorOn = true;
}
void shift(Hands& h, Hit& q) {                 // a loose plate sits otherwise after each knock (heard from the next block on)
    for (float& v : q.off) v = clip(v * (1 + .04f * roll(h.dice)), .85f, 1.15f);
}
float strike(Hands& h, Hit& q, float push) {
    float x = push;
    if (q.t <= q.last) {
        for (const Touch& t : q.touch) if (q.t == t.at) { // each meets another spot of the palm or the plate, and wakes the high ones otherwise
            const Thing& a = THINGS[q.thing]; const bool first = &t == q.touch;
            for (int i = 0; i < NRING; ++i) {
                const float big = first ? 1 : 1 + .6f * roll(h.dice);
                q.now[i] = q.size[i] * (big * (!first && a.ring[i].hz > 1000 && roll(h.dice) < 0 ? -1 : 1));
            }
            if (a.rattle > 0 && !first) shift(h, q);
        }
        for (const Touch& t : q.touch) if (q.t >= t.at && q.t < t.at + t.len) x += t.size * (.5f - .5f * s88m::cos(2 * PI * (float(q.t - t.at) + .5f) / float(t.len)));
        q.air = std::max(q.air * h.airFall, x * float(q.touch[0].len));
    } else q.air = snap0(q.air * h.airFall);
    if (q.drag > 0) {                          // the edge of a plate over the grain of a board: a run of small contacts
        const float u = float(q.drag--) / float(q.dragLen);
        if (roll(h.dice) > 1 - 5200 / h.sr) {
            x += .15f * s88m::sin(PI * u) * std::fabs(roll(h.dice)); shift(h, q);
            for (int i = 0; i < NRING; ++i) q.now[i] = q.size[i] * roll(h.dice) * 1.6f;
        }
    }
    if (q.air > 0) x += h.noise * q.hiss * q.air * roll(h.dice);
    if (q.open > 0 && (q.t & 15) == 0) { q.open = q.open > 1e-3f ? q.open * h.openFall : 0; bend(q); }
    ++q.t;
    float y = 0;
    for (int i = 0; i < NRING; ++i) {
        const float r = q.zr[i] * q.pr[i] - q.zi[i] * q.pi[i], im = q.zr[i] * q.pi[i] + q.zi[i] * q.pr[i];
        q.zr[i] = snap0(r); q.zi[i] = snap0(im + (i & 1 ? -x : x) * q.now[i]); y += r;
    }
    const float click = x - q.was; q.was = x;
    return y + THINGS[q.thing].click * click * q.gain;
}
void around(Room& r, int16_t* mem) {
    constexpr int LONG = Echoes::LONG;
    mem[r.w] = int16_t(clip(r.in, -2, 2) * 16000);
    float a[3] = {}, b[3] = {};
    for (int g = 0; g < Echoes::GROUPS; ++g) {
        int l = 0, q = 0;
        for (int i = 0; i < Echoes::EACH; ++i) {
            int k = r.w - ECHOES.at[g][i]; k += k < 0 ? LONG : 0;
            (i < 4 ? l : q) += ECHOES.sign[g][i] * mem[k];
        }
        const int far = g < 3 ? 0 : g < 9 ? 1 : 2; const float v = r.gain[g] * (1 / 16000.f);
        a[far] += v * float(l); b[far] += v * float(q);
    }
    r.w = (r.w + 1) % LONG;
    float left = 0, right = 0;
    for (int i = 0; i < 3; ++i) {
        float* z = r.low[i];
        z[0] = snap0(z[0] + r.dull[i] * (a[i] - z[0])); z[1] = snap0(z[1] + r.dull[i] * (z[0] - z[1])); left += z[1];
        z[2] = snap0(z[2] + r.dull[i] * (b[i] - z[2])); z[3] = snap0(z[3] + r.dull[i] * (z[2] - z[3])); right += z[3];
    }
    r.midTo = left + right; r.sideTo = .6f * (right - left);
}
float step(Mem m, float pm) {
    Hands& h = state<Hands>(m);
    const float push = pm != 0 ? .001f * clip(pm, -1, 1) : 0;
    float mid = 0, side = 0; bool waits = false;
    for (int i = 0; i < h.count; ++i) {
        Hit& q = hitsOf(m)[i]; const Blow& b = h.stroke->blow[q.blow];
        if (q.wait > 0) { waits = true; if (--q.wait > 0) continue; if (b.floor > 0) stepOn(m, h, b); }
        if (q.again > 0) { waits = true; if (--q.again == 0) { q.gain *= .9f; land(h, q, h.stroke->blow[1]); } }
        const float y = h.level * strike(h, q, push);
        mid += y; side += y * q.pan;
    }
    const float most = h.wave == HAND_SNAPS ? .5f * GIVES : GIVES; // (a snap is a smaller sound, and a sharper one)
    mid = most * s88m::tanh(mid / most);
    if (h.floorOn) mid += .9f * struck::tick(floorOf(m), push);
    Room& r = h.room;
    r.in += mid / float(r.every);
    if (++r.phase >= r.every) { r.phase = 0; r.mid = r.midTo; r.side = r.sideTo; around(r, roomOf(m)); r.in = 0; }
    const float u = float(r.phase) / float(r.every);
    mid += r.mid + (r.midTo - r.mid) * u; side += r.side + (r.sideTo - r.side) * u;
    if (waits || std::fabs(mid) + std::fabs(side) > 1e-5f) h.quiet = 0; else if (++h.quiet > int(.05f * h.sr)) h.over = true;
    if (m.side) *m.side = clip(side, -2, 2);
    return clip(mid, -2, 2);
}
bool ended(Mem m) { return state<Hands>(m).over; }
} // namespace

const char* blowStroke(int model, int stroke) { return stroke >= 0 && stroke < LISTS[model].count ? LISTS[model].strokes[stroke].name : nullptr; }
const Model HANDS_CLAPS = { "CLAPS", begin, block, step, false, ended }, HANDS_SNAPS = { "SNAPS", begin, block, step, false, ended }, HANDS_TAPS = { "TAP SHOES", begin, block, step, false, ended };
} // namespace s88::kind
