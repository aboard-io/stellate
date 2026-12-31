// HAND's strokes, scrapes and shakes (Hand.h; docs/HANDS.md; claps, snaps and shoes are in HandBlows.cpp). A note chooses a stroke (by its key, or STROKE holds one), a
// stroke is some blows, and each blow is a struck thing of its own (Struck.h), side by side in the operator's memory. What a
// stroke is made of is in HandStrokes.inc.
#include "Hand.h"
#include "Struck.h"
#include "Model.h"
#include <algorithm>

namespace s88::kind {
namespace {
struct Blow { int skin; float place; float db = 0, ms = 0, damp = 0, semis = 0; };
struct Stroke { const char* name; Blow blow[4]; float bend = 0, bendMs = 0; };
#include "HandStrokes.inc"

constexpr int MOST = 4;                    // blows at once
constexpr int KEYS = 12;
enum Way { STRIKES, SCRAPES, SHAKES };
struct Hands {
    struct One { const struck::Skin* skin; struck::Play play; double tune; float gain, bend, bendMs; int wait; bool on, off; uint64_t at, seen; double bare, choke; float rollAt; int phase; } one[MOST]; // (at: the sample it falls on; seen: how far what is laid on its drum is counted; rollAt: at 1 a roll's next stroke is on its way)
    int count, wave, stroke;
    double bent, sr;                       // the bend so far 0..1
    Way way;
    float speed, length, place, gone, next, lean; // a scrape: ridges a second, s it lasts (0: while held), s gone, s to the next ridge
    uint32_t dice;
    bool held;
    Laid* pair; int key; uint32_t who;     // the drums it is played on (Kinds.h), whose they were, and its number there
    Strokes<12> own;                       // (heard alone: its own blows still touch what rings)
    uint64_t start, now;
};
static_assert(sizeof(Hands) <= stateBytes, "HAND fits an operator's state");

float roll(uint32_t& d) { d ^= d << 13; d ^= d >> 17; d ^= d << 5; return float(int32_t(d)) * (1.f / 2147483648.f); }
float* memOf(Mem m, int i) { return m.buf + size_t(i) * size_t(struck::floats()); }
const Kit& kitOf(int wave) { return KITS[wave]; }
int strokeOf(const Kit& k, const Ctl& c) { // STROKE at 0: the twelve keys of any octave; else one of them, whatever the key
    if (k.pitched) return 0;
    const int one = int(c.op->cons + .5f);
    return (one > 0 ? one - 1 : ((c.note % KEYS) + KEYS) % KEYS) % k.count;
}
// where the instrument stands: its own note, or (SONG KEY) the song's key at the octave nearest to it
double standing(const Kit& k, const Ctl& c) {
    double at = k.home;
    if (k.sa && c.op->sub >= 50) { int d = ((c.root - k.home) % 12 + 12) % 12; at += d > 6 ? d - 12 : d; }
    return 440 * s88m::pow(2., (at - 69) / 12);
}
double tuneOf(const Hands::One& o, const Kit& k, const Ctl& c) {
    const double written = 440 * s88m::pow(2., (c.note - 69) / 12.);
    // (RATIO, FINE and a bend move a drum too; and once STROKE has taken the strokes off the keys, a key tunes it, from middle C)
    const double keyed = c.op->cons >= .5f ? s88m::pow(2., (c.note - 60) / 12.) : 1.;
    const double hz = k.pitched ? c.hz : standing(k, c) * keyed * (c.hz / written);
    // a skin's modes are written at its own key; two drums of one player keep the distance they were made at
    const double base = 440 * s88m::pow(2., (k.pitched ? o.skin->key : k.home) / 12. - 69 / 12.);
    return hz / base * o.tune;
}
float clamp1(float v) { return clip(v, 0, 1); }
// PRESS leans on the skin; DAMP and a stroke's own damping add; a larger gong rings longer
struct Touch { float hard, place, press, damp; };
Touch touchOf(const Hands& h, const Hands::One& o, const Kit& k, const Ctl& c, const Blow& b) {
    Touch t { c.pos, b.place, 0, clamp1(c.op->damp / 100 + b.damp) };
    if ((h.wave >= HAND_SURDO && h.wave <= HAND_KENDANG) || h.wave == HAND_JANGGU) { t.place = clamp1(b.place + (c.posY - .5f) * .8f); t.press = c.posZ; }
    if (k.pitched) {
        const double low = -s88m::log(std::max(o.play.tune, 1e-3)) / .693147 * .7; // (octaves under, as a loss)
        t.damp = clamp1(t.damp + float(low > 0 ? -low / 2.64 : -low / 7.6));
        if (h.wave == HAND_GONG) t.place = clamp1(b.place - std::fabs(c.posY - .5f) * 1.6f);
        if (k.mutes && !c.held && !c.drum) t.damp = clamp1(t.damp + .42f);
    }
    return t;
}
int blows(const Stroke& s) { int n = 0; while (n < 4 && s.blow[n].skin > 0) ++n; return n; }
const Blow& blowOf(const Hands& h, int i) { return kitOf(h.wave).strokes[h.stroke].blow[i]; }

// The tabla is two skins that go on moving: a stroke is laid over what still rings, and its fingers take away what they touch. How
// much, 1/s on every mode of that drum (a tap with the flat hand dies at 25 to 40 itself; a ring finger rests through na and tin)
struct Finger { int drum; float loss; };
Finger fingerOf(int skin) {
    switch (skin) {
        case TABLA_NA: case TABLA_TIN: return { 0, 12 };
        case TABLA_TUN: return { 0, 6 };
        case TABLA_TE: case TABLA_RE: case TABLA_TA: return { 0, 26 };
        case TABLA_GE: return { 1, 10 };
        case TABLA_KE: return { 1, 34 };
        default: return { -1, 0 };
    }
}
int drumOf(const Hands& h, int i) { return fingerOf(blowOf(h, i).skin).drum; }
bool shares(const Hands& h) { return h.pair && h.pair->key == h.key; } // (more pairs than a track keeps: its drums are another's now)
void lay(Hands& h, int i, uint64_t at) {
    const Finger f = fingerOf(blowOf(h, i).skin); if (f.drum < 0) return;
    if (shares(h)) h.pair->lay(at, h.who, f.drum, f.loss); else h.own.lay(at, h.who, f.drum, f.loss);
}
double laid(const Hands& h, int i, uint64_t after) { return shares(h) ? h.pair->between(after, h.now, drumOf(h, i)) : h.own.between(after, h.now, drumOf(h, i)); }
bool rolling(const Hands& h, int i) { return !h.one[i].off && h.one[i].play.held && h.one[i].play.roll > 0; }

void setOne(Hands& h, int i, const Ctl& c) {
    auto& o = h.one[i]; const Kit& k = kitOf(h.wave);
    o.play.sr = c.sr; o.play.vel = c.vel; o.play.held = c.held; o.play.loose = c.loose; o.play.hit = c.dice + uint32_t(i) * 7919u;
    o.play.noise = h.wave == HAND_GUIRO ? .4f : h.wave == HAND_WASHBOARD ? .2f : h.wave == HAND_SLEIGH ? .17f : .5f; // (ridge on ridge and bell on bell, a blow's hiss heaps up: they ring instead)
    o.bare = tuneOf(o, k, c); o.play.tune = o.bare * (o.bend != 0 ? s88m::pow(2., o.bend * h.bent / 12) : 1.);
    const Touch t = touchOf(h, o, k, c, blowOf(h, i));
    o.play.hard = t.hard; o.play.place = t.place; o.play.press = t.press; o.play.damp = t.damp;
    o.play.roll = h.wave >= HAND_SURDO ? c.op->snap / 100 : 0;
}

void startStrikes(Hands& h, const Ctl& c, const Stroke& s) {
    h.count = blows(s);
    for (int i = 0; i < h.count; ++i) {
        auto& o = h.one[i]; const Blow& b = s.blow[i];
        o = {};
        o.skin = &struck::skinOf(b.skin); o.play.seed = c.gesture() + uint32_t(i) * 7919u;
        o.tune = s88m::pow(2., b.semis / 12); o.gain = s88m::pow(10.f, b.db / 20);
        o.bend = s.bend; o.bendMs = s.bendMs; o.wait = int(b.ms * .001 * c.sr) + 1;
        if (h.wave == HAND_TABLA) { // (two hands are never quite together, nor one tap as loud as the last: 1 dB, 3 ms)
            o.gain *= s88m::pow(10.f, (roll(h.dice) + roll(h.dice) + roll(h.dice)) / 20);
            if (i > 0) o.wait += int(.003 * c.sr * double(std::fabs(roll(h.dice))));
        }
    }
}
// ridges under a stick, or bells on a strap: one struck thing, met again and again
void startScrape(Hands& h, const Ctl& c, const Stroke& s) {
    const Blow& b = s.blow[0]; auto& o = h.one[0];
    o = {}; h.count = 1;
    o.skin = &struck::skinOf(b.skin); o.play.seed = c.gesture(); o.tune = s88m::pow(2., b.semis / 12); o.gain = s88m::pow(10.f, b.db / 20); o.wait = 1;
    h.way = h.wave == HAND_SLEIGH ? SHAKES : SCRAPES;
    h.place = b.place; h.length = b.ms * .001f; h.lean = b.place > .5f ? .8f : 1;
}
void begin(Mem m, const Ctl& c) {
    Hands& h = state<Hands>(m); h = {};
    h.wave = c.wave == HAND_JANGGU ? c.wave : std::clamp(c.wave, 0, int(HAND_GONG)); h.sr = c.sr; h.held = c.held;
    // (what the hands do, and the grain of each blow, are the player's own throw, alike whatever block size the host asks for: a
    // tabla's roll lays one blow on another, and by the grain alone its end came out 7 dB louder or softer)
    h.dice = c.gesture() * 2654435761u | 1u;
    for (int i = 0; i < 3; ++i) (void)roll(h.dice);
    const Kit& k = kitOf(h.wave);
    h.stroke = strokeOf(k, c);
    if (h.wave >= HAND_GUIRO && h.wave <= HAND_SLEIGH) startScrape(h, c, k.strokes[h.stroke]); else startStrikes(h, c, k.strokes[h.stroke]);
    h.speed = c.posY;
    for (int i = 0; i < h.count; ++i) setOne(h, i, c);
    h.start = h.now = c.now;
    if (h.wave != HAND_TABLA) return;
    if (c.laid) { h.pair = c.laid; h.key = c.laid->key; h.who = ++c.laid->notes; }
    for (int i = 0; i < h.count; ++i) { h.one[i].at = h.one[i].seen = c.now + uint64_t(h.one[i].wait - 1); lay(h, i, h.one[i].at); }
}
// A tabla's blow, once a chunk of its own: what the hands have laid on its drum since the last, its bend, and the next stroke of a
// roll. All of it is by the sample clock, and none of it by the blocks. A roll's stroke is made up one chunk ahead and written down
// like any other; the ring under it is the new stroke's now, so what was laid on the old one no longer weighs on it
void chunk(Hands& h, Mem m, int i) {
    auto& o = h.one[i]; float* mem = memOf(m, i);
    if (o.bend != 0) { h.bent = 1 - s88m::exp(-double(h.now - h.start) * 1000 / (double(o.bendMs) * h.sr)); o.play.tune = o.bare * s88m::pow(2., o.bend * h.bent / 12); }
    const bool rolls = rolling(h, i), due = o.rollAt >= 1 && !o.off && h.now >= o.at;
    if (struck::done(mem) && !due && !rolls) { o.seen = h.now; return; }
    struck::Play p = o.play; p.roll = 0; // (the hands roll, and not each skin for itself)
    struck::control(mem, *o.skin, p);
    if (due) {
        o.rollAt -= 1 + .12f * roll(h.dice); o.choke = 0; struck::choke(mem, 0);
        struck::again(mem, *o.skin, p, .62f + .16f * roll(h.dice));
    } else if (const double more = laid(h, i, o.seen); more > 0) struck::choke(mem, o.choke += more);
    o.seen = h.now;
    if (!rolls) { if (o.rollAt >= 1) o.rollAt = 0; return; }
    o.rollAt += float(struck::CHUNK / h.sr) * (4 + 18 * o.play.roll);
    if (o.rollAt >= 1) { o.at = h.now + struck::CHUNK; lay(h, i, o.at); }
}
void block(Mem m, const Ctl& c) {
    Hands& h = state<Hands>(m);
    const float dt = float(c.n / c.sr);
    h.held = (c.held || c.drum) && !(c.drum && h.way == SHAKES && h.gone > .4f); h.speed = c.posY;
    const Stroke& s = kitOf(h.wave).strokes[h.stroke];
    if (h.wave == HAND_TABLA) { // (its blows take these up at their own chunks)
        if (h.pair) h.now = c.now;
        for (int i = 0; i < h.count; ++i) setOne(h, i, c);
        return;
    }
    if (s.bend != 0) h.bent += (1 - h.bent) * std::min(1.f, dt * 1000 / s.bendMs);
    for (int i = 0; i < h.count; ++i) {
        setOne(h, i, c);
        if (h.one[i].on) struck::control(memOf(m, i), *h.one[i].skin, h.one[i].play);
    }
}

// (measured on twelve scrapes of a gourd: some sixty ridges, 5.5 ms apart at the quickest and 9 as the stick sets off; the loudest
// in the middle, 10 dB over the first and 13 over the last; one ridge and the next 5 dB apart by chance)
constexpr float RIDGES = 62;
constexpr float TAP = .001f;               // (a scrape this long is the stick coming down on them)
void ridge(Hands& h, Mem m) {
    auto& o = h.one[0];
    const float all = h.length > 0 ? h.length : .95f - .85f * h.speed, x = std::min(1.f, h.gone / all);
    if (h.length == TAP || x >= 1 || (h.length == 0 && !h.held && h.gone > .05f)) { h.next = 1e9f; return; }
    const float hump = s88m::sin(3.1415927f * (.06f + .86f * x));
    h.next = all / (h.length > 0 ? h.length * 185 : RIDGES) / (.55f + .7f * hump) * (1 + .4f * roll(h.dice));
    const float force = .8f * h.lean * (.12f + .88f * hump) * s88m::pow(10.f, 8 * roll(h.dice) / 20);
    struck::Play p = o.play; p.hard = clamp1(p.hard - .2f + .2f * hump); // (a quicker stick is brighter)
    struck::again(memOf(m, 0), *o.skin, p, force);
}
void jingle(Hands& h, Mem m) {             // the strap turns at each end of its way, and there the balls land
    auto& o = h.one[0];
    const float rate = 2.4f + 9 * h.speed, turn = h.gone * rate * 2, near = turn - float(int(turn));
    const bool shaken = h.place > .5f;
    if (!h.held && shaken) { h.next = 1e9f; return; } // (put down: what rings, rings out)
    const float thick = shaken ? 36 + 260 * s88m::exp(-near * 5.5f) : 210 * s88m::exp(-h.gone * 26); // bells a second
    if (!shaken && h.gone > .25f) { h.next = 1e9f; return; }
    h.next = 1 / std::max(thick, 1.f) * (.4f + 1.2f * std::fabs(roll(h.dice)));
    const int groups = std::max(1, o.skin->nMode / 5), from = int(std::fabs(roll(h.dice)) * .999f * float(groups)) * 5;
    const float force = (shaken ? .16f + .3f * s88m::exp(-near * 4) : .34f) * (.5f + .6f * std::fabs(roll(h.dice)));
    struck::again(memOf(m, 0), *o.skin, o.play, force, from, 5);
}
float step(Mem m, float pm) {
    Hands& h = state<Hands>(m);
    const float dt = float(1 / h.sr);
    float y = 0;
    for (int i = 0; i < h.count; ++i) {
        auto& o = h.one[i];
        if (!o.on) {
            if (o.off || --o.wait > 0) continue;
            struck::start(memOf(m, i), *o.skin, o.play, h.way == STRIKES || h.length == TAP ? 1.f : h.place > .5f ? .15f : .4f); o.on = true;
        }
        if (h.wave == HAND_TABLA && o.phase++ % struck::CHUNK == 0) chunk(h, m, i);
        y += o.gain * struck::tick(memOf(m, i), .002f * pm);
    }
    ++h.now;
    if (h.way != STRIKES) {
        h.gone += dt; h.next -= dt;
        if (h.next <= 0) { if (h.way == SCRAPES) ridge(h, m); else jingle(h, m); }
    }
    return clip(y, -4, 4);
}
bool ended(Mem m) {
    const Hands& h = state<Hands>(m);
    if (h.way != STRIKES && h.next < 1e8f) return false;
    for (int i = 0; i < h.count; ++i) if (h.one[i].on ? !struck::done(memOf(m, i)) || (h.wave == HAND_TABLA && rolling(h, i)) : !h.one[i].off) return false;
    return true;
}
bool isTabla(const Play& s, int opType) { return opType == OP_HAND && s.opType == OP_HAND && s.model == HAND_TABLA; }
} // namespace

void Laid::clear() { for (One& o : of) o.drum = -1; last = used = 0; key = -1; } // (notes goes on: a number is one note's for good)
void handsOff(Play& s, float* buf, int opType, uint64_t now) {
    if (!isTabla(s, opType)) return;
    Hands& h = state<Hands>(Mem { buf, s.st });
    for (int i = 0; i < h.count; ++i) h.one[i].off = true;
    if (shares(h)) h.pair->takeBack(h.who, now);
}
bool handsRoll(const Play& s, int opType) {
    if (!isTabla(s, opType)) return false;
    const Hands& h = *reinterpret_cast<const Hands*>(s.st);
    for (int i = 0; i < h.count; ++i) if (h.one[i].play.roll > 0 && !h.one[i].off) return true;
    return false;
}

const char* handStroke(int model, int stroke) {
    if (model >= 0 && model <= HAND_TAPS) return blowStroke(model, stroke);
    if (model < 0 || model >= HAND_COUNT || stroke < 0 || stroke >= KITS[model].count) return nullptr;
    return KITS[model].strokes[stroke].name;
}
#define HAND(id, name) const Model id = { name, begin, block, step, false, ended }
HAND(HANDS_GUIRO, "GUIRO"); HAND(HANDS_WASHBOARD, "WASHBOARD"); HAND(HANDS_SLEIGH, "SLEIGH BELLS");
HAND(HANDS_SURDO, "SURDO"); HAND(HANDS_TIMBALES, "TIMBALES"); HAND(HANDS_DHOL, "DHOL"); HAND(HANDS_TABLA, "TABLA");
HAND(HANDS_PAKHAWAJ, "PAKHAWAJ"); HAND(HANDS_MRIDANGAM, "MRIDANGAM"); HAND(HANDS_KENDANG, "KENDANG");
HAND(HANDS_SARON, "SARON"); HAND(HANDS_KENONG, "KENONG"); HAND(HANDS_GONG, "GONG"); HAND(HANDS_JANGGU, "JANGGU");
#undef HAND
} // namespace s88::kind
