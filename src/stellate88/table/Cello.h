// The cello (ui/table/things/cello). In C++ and not in SPL because it is the engine's own bowed string and body (Bowed.cpp), given what has been
// done to it as masses, slackness and air (Deeds.h).
//
//   the strings are four, and each goes on by itself when the bow has left it
//   the bow     is as long as a bow is. When it has been drawn to its end it turns, whether the note is over or not. Two notes that
//               touch are played on one stroke. Hair sticks and slips; a stick only scrapes; a saw has teeth, and each is heard as it goes by.
//               An arm is never still: how fast, how hard and how near the bridge it draws all wander, and a long note swells. It slows to turn
//   the fingers stop one string at a time, land a little beside the note and mend it, and after a while the hand begins to roll
//   machines    split the box, snap a string or knock its pegs loose; a wrench turns a peg until the string snaps or hangs (Broken.h)
//   a hand      plucks a string by itself (Guitar.cpp's plucked cello)
//   the body    is a cello's own: 343 shapes that its wood rings in, and the open strings that nobody holds (Wood.h)
//   it hears    what sounds near it: each open string that nothing holds rings at its own partials, and the body answers broadly (Strung.h).
//               The bow, a finger and the mute stop them
//   the pegs    let a string down. It gives way more to the same bow, and at last it only growls
#pragma once
#include "Broken.h"
#include "Rung.h"
#include "Strung.h"
#include "../Deeds.h"
#include "../Guitar.h"
#include "../Kinds.h"
#include "../Model.h"
#include "../Wood.h"
#include "Under.h"

namespace s88 {
namespace tabletop {

class Cello : public Thing {
    using D = dials::cello;
    enum Takes { PENCIL, CUT, SAND };
    enum Bows { HAIR, STICK, SAW };
    static constexpr int STRINGS = 4, OPEN[STRINGS] = { 36, 43, 50, 57 };
    static constexpr float WEIGHS[STRINGS] = { 17, 9, 5.5f, 3 }, LONG = 0.69f; // grams to the metre, metres
    static constexpr Rung::Shape SHAPE[10] = { { 98, 0.16f, 1, 0 }, { 172, 0.13f, 0.9f, 1 }, { 214, 0.12f, 0.9f, 2 }, { 305, 0.09f, 0.7f, 1 }, { 418, 0.08f, 0.7f, 3 },
        { 590, 0.06f, 0.6f, 2 }, { 840, 0.05f, 0.5f, 4 }, { 1210, 0.04f, 0.4f, 5 }, { 1800, 0.03f, 0.3f, 6 }, { 2700, 0.02f, 0.2f, 7 } };
    static constexpr float PULLS = 1.5f;
    static constexpr float HAIRS = 24, PITCH = 2, SLOWS = 1.4f; // cm either way from its middle; the saw's teeth to the centimetre (look.js draws as many); from how far off its end it slows down
    // where its pegs are, cm: look.js has them there
    static constexpr float PEGS[STRINGS][3] = { { -7.8f, 3, 112.8f }, { -7.8f, 3, 116.6f }, { 7.8f, 3, 118.4f }, { 7.8f, 3, 114.7f } };
    static constexpr Frame FRAME { 41, 110, 8, 2.6f, PEGS };
    // A detached board brushes the strings about a millisecond apart.
    // Keep each pluck in the saved body, in case a jump lands between them.
    struct Brush { int wait, string; float cm, how; uint32_t played; };
    static constexpr int BRUSHES = 32;
    struct Body {
        Brush brush[BRUSHES] = {};
        int brushes = 0;
        float bow = 0, way = 1;     // where the string crosses the bow, cm from its middle, and which way it is drawn
        float down = 0;             // how firmly it lies there
        float stop = 0, shakes = 0; // the finger, semitones over the nut; and how far into its vibrato
        int string = 0, note = -1;  // which one the bow is on, and what is held (-1 nothing)
        float vel = 0.7f;
        float crossing = 0;         // the weight carried from a louder stroke
        float drawn = 0, held = 0, pace = 0, roll = 0; // seconds since the bow turned and since the finger landed; how fast it goes, against what SPEED says; the hand's roll, in turns
        uint32_t strokes = 0;
        uint32_t played = 0, blows = 0;
        bool collided = false;
        Broken<STRINGS> ruin;
        Box box;
        float lost = 0, bend = 0, scrape = 0; // s until the bow is back that a blow threw off; how far the strings are pushed down, semitones; how hard it bites as it comes back
        bool fell = false, leant = false; // the bridge is knocked over; something leans on the strings
    } b;
    struct alignas(16) Voice {
        unsigned char st[kind::stateBytes];
        float buf[kind::memLen];
        bool on = false, held = false, struck = false;
        int note = 60; float vel = 0.7f, heard = 0, down = 0, last = 0, left = 0; uint32_t who = 1; bool anew = false; // (last, left, anew: a string that is taken hold of goes there from where it was, in 2 ms)
    };
    std::vector<Voice> voice, pizz, spare; // (each string under the bow, and under a hand)
    wood::Voicing box;
    wood::State rings;
    Deeds deeds[STRINGS];
    Op op, finger;
    Rung wood;
    Strung<STRINGS> near;
    bool rests[STRINGS] = {}; // (a hand's finger on it)
    Rough<22> splits;
    // The enclosed air, the two plates and a short skid of the bow.
    static constexpr Rung::Shape BELLY[] = {
        { 98, .38f, 1, 0 }, { 172, .24f, .67f, 1 }, { 214, .20f, .51f, 2 }
    };
    Rung belly;
    int jar = 0;
    // A broad moving edge sweeps the strings. A second corner of
    // the same frame cannot pluck them again before they rebound.
    struct Catch { int wait = 0; float cm = 0, how = 0; } caught[STRINGS];
    void across(World& w, int i, float cm, float how, bool piece = false) {
        if (piece && !w.bodies->movingSlots()) {
            const uint32_t played = ++b.played;
            if (i && b.brushes < BRUSHES) {
                const int wait = w.span + int(i * .001 * sr);
                b.brush[b.brushes++] = { wait, i, cm, how, played };
            } else pull(w, i, cm, how, played);
            return;
        }
        if (w.silent) return;
        if (!w.bodies->movingSlots()) { pull(w, i, cm, how); return; }
        Catch& c = caught[i];
        if (!c.wait || (c.wait > 0 && how > c.how))
            c = { c.wait ? c.wait : 1 + i * int(.003 * sr), cm, how };
    }
    double sr = 48000;
    long tooth = 0;
    float leans = 1, aside = 0; // a machine's: how hard it presses the bow, and how many semitones beside the note its finger lies
    float shake[STEP] = {}, tone = 0, joined = 0, snag = 0, bowWas = 0, sand = 0, cuts = 0, dipK = 0, dipR = 0, dipA = 0, dipB = 0;
    uint32_t grain = 1;
    int clock = 0, since = 0, bow = HAIR;

    // the highest string that has it. One that snapped leaves its notes to the next one down; -1: nothing is left that has it
    int stringOf(int note) const { for (int s = STRINGS - 1; s >= 0; --s) if (note >= OPEN[s] && !b.ruin.gone[s]) return s; return -1; }
    float slack(const World& w, int s) const { return -w.dial(s == 0 ? D::PEGC : s == 1 ? D::PEGG : s == 2 ? D::PEGD : D::PEGA) - b.ruin.off[s] + (b.fell ? 13.f : 0.f); } // (off its bridge a string is a clothes line)
    // what wanders: from one chance to the next, so many a second, -1 to 1
    static float wander(const World& w, float rate, uint32_t who) {
        const float t = float(double(w.now) * double(w.dt) * double(rate)), at = std::floor(t), f = t - at, g = f * f * (3 - 2 * f);
        const uint32_t i = uint32_t(int(at)) * 7919u + who * 104729u + w.seed;
        return (World::some(i) * (1 - g) + World::some(i + 7919u) * g) * 2 - 1;
    }
    // a long note grows, and gives some of it back
    static float swells(float t) { return std::min(1.f, t * 1.6f) - 0.55f * std::clamp((t - 1.1f) * 0.6f, 0.f, 1.f); }
    // The light stroke leaves the string ringing. In the upper third of
    // the force dial the hand must unload the hairs before reversing.
    bool firm(const World& w) const {
        return bow==HAIR && w.dial(D::FORCE)>100.f/3*2;
    }
    kind::Ctl ctl(const World& w, int s, int n) {
        const Voice& v = voice[size_t(s)];
        kind::Ctl c;
        c.op = &op; c.sr = sr; c.n = n; c.note = v.note; c.wave = op.wave;
        const bool now = s == b.string, stopped = v.note > OPEN[s];
        const float wide = w.dial(D::VIBRATO) * 0.01f * 0.45f * std::clamp((b.shakes - 0.14f) * 2.6f, 0.f, 1.f) * (1 + 0.25f * wander(w, 1.7f, 3)) * (stopped ? 1.f : 0.f);
        const float beside = !now ? 0.f : 0.012f * wander(w, 2.3f, 5) + (stopped ? 0.07f * (World::some(v.who * 3u) - 0.5f) * s88m::exp2(-b.held * 12) : 0.f);
        const double at = double(v.note) - double(slack(w, s)) + double(b.bend) + (now ? double((stopped ? aside : 0.f) + wide * s88m::sin(6.2831853f * b.roll) + beside) : 0.0);
        c.hz = c.key = 440 * s88m::exp2((at - 69) / 12);
        c.pos = std::clamp(w.dial(D::FORCE) * 0.01f + 0.45f * (leans - 1), 0.f, 1.f); c.posY = w.dial(D::PLACE) * 0.01f; c.posZ = 0.504f + w.dial(D::SPEED) * 0.0038f;
        if (now && v.held) {
            const float grown = swells(b.held);
            c.pos = std::max(0.f, c.pos + 0.05f * wander(w, 1.3f, 7) + 0.05f * grown + (joined > 0 ? 0.f : 0.10f * s88m::exp2(-b.drawn * 22))); // (it digs in as it turns, and lets off)
            c.posY = std::clamp(c.posY + 0.05f * wander(w, 0.8f, 11) - 0.035f * grown, 0.f, 1.f);
            c.posZ = 0.504f + w.dial(D::SPEED) * 0.0038f * std::max(0.12f, b.pace);
        }
        if (now && v.held && firm(w)) {
            // Bowed scales the Schelleng limit with speed and bridge distance.
            // Leave room below it while the hairs slow down and turn.
            const float speed=(c.posZ-.504f)/.19f;
            const float ceiling=.38f+.20f*std::min(1.f,speed);
            // Past 80 the hand deliberately presses through the player's
            // ceiling. A slow bow then sticks for more than one period.
            const float over = std::max(0.f, w.dial(D::FORCE) - 80) * .05f;
            const float safe = std::min(c.pos, ceiling + .3f * (c.pos - .76f));
            c.pos = safe + over * (c.pos - safe);
            c.grip += 6 * over * over * (1.2f - w.dial(D::SPEED) * .006f);
            c.scored=1;
            c.brisk=.6f;
        }
        c.pos = std::min(1.f, c.pos + 0.5f * b.scrape);
        c.vel = v.vel; c.held = v.held; c.touch = 1; c.bowMotion = b.way; c.connection = joined; c.lifts = 0.8f;
        c.loose = 0.5f; c.player = 0.8f; c.handling = 0.3f; c.muted = w.dial(D::MUTE) > 0.5f || b.leant;
        c.seed = c.dice = c.who = v.who | 1u; c.clock = double(w.now) * double(w.dt);
        if (firm(w)) {
            if (now && v.held && b.crossing > 0) {
                const float catchUp = b.crossing * std::clamp(2 - 16 * b.held, 0.f, 1.f);
                // A firm stop takes more than the old weight to catch. A soft
                // one keeps half of the difference, so it stays soft.
                const float will = std::clamp((v.vel - 0.3f) / 0.2f, 0.f, 1.f);
                c.vel = std::min(1.f, c.vel + (0.5f + 2 * will) * catchUp);
            }
            c.handling=.06f;
            c.loose=0;
            if (!v.held && !now) c.lifts=0;
        }
        c.played = b.played; c.struck = v.struck; c.deeds = &deeds[s];
        return c;
    }
    void hit(World& w, float grams, float speed, float place, float soft, float when) {
        ++b.blows;
        if (!w.unheard(int(when))) wood.hit(Rung::force(grams, speed, 900), place, soft, when, b.blows * 7919u + w.seed);
    }
    void take(World& w, int note, float how, bool legato) {
        if (note < OPEN[0]) note += 12 * ((OPEN[0] - note + 11) / 12); // (it has nothing lower)
        note = std::min(note, 84);
        const int s = stringOf(note);
        if (s < 0) { for (int i = 0; i < STRINGS; ++i) if (Voice& v = voice[size_t(i)]; v.held && !w.silent) { v.held = false; tell_(w, i, STEP); } return; }
        // Crossing onto a softer stop, carry the previous stroke's weight
        // through the catch. With time off the string the arm unloads.
        b.crossing = !legato && firm(w) && s != b.string ? std::max(0.f, b.vel - how) * b.down : 0.f;
        if (!legato) { b.way = -b.way; b.drawn = 0; b.pace = firm(w) ? .78f : .55f; ++b.strokes; }
        b.held = 0;
        joined = legato ? 0.5f : 0.f; b.string = s; b.stop = float(note - OPEN[s]); if (!legato) b.shakes = 0; else b.shakes = std::min(b.shakes, 0.3f);
        b.vel = how; ++b.played;
        if (w.silent) return;
        for (int i = 0; i < STRINGS; ++i) if (i != s && voice[size_t(i)].held) { voice[size_t(i)].held = false; tell_(w, i, STEP); }
        Voice& v = voice[size_t(s)];
        v.note = note; v.vel = how; v.held = true; v.struck = !legato; v.who = uint32_t(note) * 131u + b.played * 7919u + w.seed;
        // A finger landing after a lift stops the old travelling corner.
        // Keep the bridge moving continuously and let the box ring on.
        v.down=1;
        v.anew=v.on && !legato && firm(w);
        if (!v.on || v.anew) starts(w, s); else tell_(w, s, STEP);
        since = 0;
        if (Voice& p = pizz[size_t(s)]; p.on && p.held) { p.held = false; if (p.on) kind::GUITAR_CELLO.block({ p.buf, p.st }, plucks(w, s, STEP)); } // (the hair lies on it)
    }
    void starts(World& w, int s) {
        Voice& v = voice[size_t(s)];
        std::memset(v.st, 0, sizeof v.st); std::memset(v.buf, 0, sizeof v.buf); v.on = true; v.heard = 1;
        op.wave = 11; kind::CELLO.start({ v.buf, v.st }, ctl(w, s, 0));
    }
    void tell_(World& w, int s, int n) { Voice& v = voice[size_t(s)]; if (v.on) kind::CELLO.block({ v.buf, v.st }, ctl(w, s, n)); }
    void done(World& w) {
        const Put& p = w.me();
        const float open = b.box.open;
        float cut = 0; sand = cuts = 0;
        for (int i = 0; i < p.laid; ++i) { if (p.lies[i].what == CUT) cut += p.lies[i].key; else if (p.lies[i].what == SAND) sand += p.lies[i].key; }
        for (int s = 0; s < STRINGS; ++s) {
            Deeds& d = deeds[s];
            d.slack = slack(w, s); d.air = 1 - std::min(0.97f, sand / 26); d.cut = std::min(1.f, cut / 40 + open);
            d.rough = (bow == HAIR ? 0.f : bow == STICK ? 1.f : 2.2f) + (b.leant ? 0.9f : 0.f);
            d.spots = 0;
            const float hz = float(World::hertz(float(OPEN[s]) - d.slack));
            for (int i = 0; i < p.laid && d.spots < Deeds::MOST; ++i) if (p.lies[i].what == PENCIL) d.spot[d.spots++] = Deeds::mass(1 - p.lies[i].at, p.lies[i].key / 4, WEIGHS[s], LONG, hz, 0.02f);
        }
        cuts = std::min(1.f, cut / 40 + open);
        wood.tuned(sand * 0.25f, 1 / std::sqrt(1 + sand * 0.12f)); near.body(SHAPE, sand * 0.25f, 1 / std::sqrt(1 + sand * 0.12f));
    }

    // ---- plucked by a hand
    kind::Ctl plucks(const World& w, int s, int n) {
        const Voice& v = pizz[size_t(s)];
        kind::Ctl c;
        c.op = &finger; c.sr = sr; c.n = n; c.note = v.note; c.wave = 31;
        c.hz = c.key = 440 * s88m::exp2(double(float(v.note - 69) + b.bend - slack(w, s)) / 12);
        c.pos = 0.45f; c.posY = v.heard; c.posZ = float(v.note - OPEN[s]) / float(std::max(1, guitar::profOf(31).frets));
        c.vel = v.vel; c.held = v.held; c.touch = 1; c.loose = 0.6f; c.player = 0.5f; c.handling = 0.1f;
        c.seed = c.dice = c.who = v.who | 1u; c.clock = double(w.now) * double(w.dt); c.deeds = &deeds[s];
        return c;
    }
    void pull(World& w, int s, float cm, float how) {
        if (!w.silent) pull(w, s, cm, how, ++b.played);
    }
    void pull(World& w, int s, float cm, float how, uint32_t played) {
        if (w.silent) return;
        Voice &v = pizz[size_t(s)], &was = spare[0];
        const bool rang = v.on;
        if (rang) std::memcpy(was.buf, v.buf, sizeof v.buf);
        std::memset(v.st, 0, sizeof v.st); std::memset(v.buf, 0, sizeof v.buf);
        v.note = b.note >= 0 && b.string == s ? OPEN[s] + int(b.stop) : OPEN[s];
        v.vel = how; v.held = v.on = true;
        v.who = played * 7919u + uint32_t(s) + w.seed;
        const double usual = std::max(0.01, guitar::profOf(31).pluckM) * 100; // (cm from the bridge at PLACE's middle: Guitar.cpp)
        v.heard = std::clamp(0.5f + float(s88m::log2(double(cm) / usual)) / 2.4f, 0.f, 1.f); // (kept there for ctl: where it was plucked)
        kind::GUITAR_CELLO.start({ v.buf, v.st }, plucks(w, s, 0));
        v.anew = true; if (!rang) v.last = 0;
        if (rang) guitar::inherit(v.buf, was.buf, nullptr); // (it was ringing: the finger takes hold of that)
        kind::GUITAR_CELLO.block({ v.buf, v.st }, plucks(w, s, STEP));
    }

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double rate) override {
        sr = rate; voice.assign(STRINGS, Voice {}); pizz.assign(STRINGS, Voice {}); spare.assign(1, Voice {});
        finger.type = OP_GUITAR; finger.wave = 31; finger.damp = 55; finger.snap = 50; finger.cons = 0;
        wood::make(box, 2, rate);
        dipK = 2 * s88m::cos(6.2831853f * 98 / float(rate)); dipR = s88m::exp2(-float(9.0647 * 49 / rate)); // (98 Hz, as wide as it is high over two)
        op.type = OP_PHYS; op.wave = 11; op.damp = 18; op.snap = 0; op.cons = 100; op.breath = 40;
        for (Deeds& d : deeds) { d.shake = shake; d.clock = &clock; }
        belly.provision(rate, BELLY, 3); wood.provision(rate, SHAPE, 10); near.provision(rate); splits.provision(rate, 0.35f);
    }
    void reset() override { for (int s = 0; s < STRINGS; ++s) for (Voice* v : { &voice[size_t(s)], &pizz[size_t(s)] }) { v->on = v->held = false; v->heard = v->last = v->left = 0; } belly.rest(); jar = 0; for (Catch& c : caught) c = {}; wood.rest(); near.rest(); splits.reset(); std::fill_n(rests, STRINGS, false); rings.rest(); rings.model = 2; std::fill_n(shake, STEP, 0.f); tone = snag = bowWas = dipA = dipB = 0; tooth = 0; grain = 1; clock = since = 0; }
    void begin(World&) override { b = {}; }
    static constexpr float BRACED = 0.4f;        // (its front is arched, with a bar and a post under it: so much of what bare boards would take)
    float frail(const World&) const override { return BRACED; }
    void builds(World& w) override { b.box.builds(w, forms::cello::LIST[0]); }
    // The bridge stands on the front: without that the strings hang loose. And the box holds
    // what they pull at: with half of it gone, or its neck off, there is nothing to play.
    void gives(World& w) {
        // The collision hull sheds boards in groups. Loss of a panel
        // opens the cavity, but only a local blow can unseat the bridge.
        if (w.thrown()) return;
        const Form& f = forms::cello::LIST[0];
        if (b.box.off(f, [](Vec at) { return at.y > 0 && std::fabs(at.x) < 7 && at.z > 30 && at.z < 56; }) > .5f) b.fell = true;
        if (b.box.off(f, [](Vec) { return true; }) > .5f) fails(w, {}, BROKEN);
    }
    void fails(World& w, const Blow& q, int) override {
        if (w.thrown()) return;
        unsigned left = 0;
        for (int s = 0; s < STRINGS; ++s) if (!b.ruin.gone[s]) { b.ruin.gone[s] = 1; left |= 1u << s; }
        b.fell = true;
        if (left) snapped(w, left, q.n, q.when);
    }
    void seam(World&) override { b.ruin = {}; b.collided = b.fell = b.leant = false; b.lost = b.bend = b.scrape = 0; b.brushes = 0; } // (by the next time round somebody has put new ones on. Its box is as the engine has it)
    void key(World& w, int note, float how) override {
        if (note < 0 || note > 127) return;
        w.down[note >> 5] |= 1u << (note & 31);
        const bool legato = b.note >= 0 && b.note != note;
        b.note = note;
        if (Hold h; w.held(BOW, h)) { // (a machine draws it: a new stroke is where that turns)
            const float way = h.how < 0 ? -1.f : 1.f; const bool on = legato && way == b.way;
            b.way = on ? way : -way; take(w, note, std::clamp(how, 0.05f, 1.f), on); return;
        }
        take(w, note, std::clamp(how, 0.05f, 1.f), legato);
    }
    void step(World& w) override {
        int kept = 0;
        for (int i = 0; i < b.brushes; ++i) {
            Brush& q = b.brush[i];
            q.wait -= w.span;
            if (q.wait > 0) b.brush[kept++] = q;
            else if (!b.ruin.gone[q.string]) {
                // Something else has begun to move meanwhile: the
                // two ways of brushing keep out of each other's way.
                Catch& c = caught[q.string];
                if (!w.silent && w.bodies->movingSlots()) {
                    if (c.wait < 0) continue;
                    c.wait = -int(.026 * sr);
                }
                pull(w, q.string, q.cm, q.how, q.played);
            }
        }
        b.brushes = kept;
        for (int i = 0; i < STRINGS; ++i) {
            Catch& c = caught[i];
            if (c.wait < 0) c.wait = std::min(0, c.wait + w.span);
            else if (c.wait && (c.wait -= w.span) <= 0) {
                if (!b.ruin.gone[i]) pull(w, i, c.cm, c.how);
                c.wait = -int(.026 * sr);
            }
        }
        const uint32_t held = b.box.parts;
        if (const float more = b.box.looks(w, forms::cello::LIST[0]); more > 0 && !w.silent) splits.rattle(0.03f + 0.07f * more, 0.4f, 2, b.blows * 37u + w.seed); // (what is loose of it knocks for a while)
        if (b.box.parts != held) gives(w);
        bow = std::clamp(int(w.dial(D::BOW) + 0.5f), 0, 2);
        done(w);
        const auto down = [&](int n) { return w.chosen == w.self && (w.down[n >> 5] >> (n & 31) & 1); };
        if (b.note >= 0 && !down(b.note)) {
            int next = -1;
            for (int n = 127; n >= 0 && next < 0; --n) if (down(n)) next = n;
            b.note = next;
            if (next >= 0) take(w, next, b.vel, true);
            else if (!w.silent) { Voice& v = voice[size_t(b.string)]; v.held = false; tell_(w, b.string, STEP); }
        }
        if (b.lost > 0 && (b.lost -= w.dt) <= 0) { b.lost = 0; if (b.note >= 0) { b.scrape = 1; take(w, b.note, b.vel, false); } } // (he has it on the string again, and it bites)
        b.bend *= 1 - 18 * w.dt; b.scrape *= 1 - 9 * w.dt; World::settle(b.bend); World::settle(b.scrape);
        if ((w.now & 15) == 0) {
            const Vec bridge {0,ALONG[1].y,FRAME.bridge};
            b.leant = w.thrown() && point(w.pose(),bridge).z < .8f;
            lying(w, 60, [&](const Moving& m, const Pose& me) {
                if (w.thrown() && m.slot == w.self) return;
                b.leant = b.leant || covers(*w.bodies,m,me,ALONG[0],ALONG[1]);
            });
        }
        if (b.leant) for (Voice& v : pizz) if (v.on && v.held) v.held = false;
        if (b.note >= 0 && !b.ruin.gone[b.string] && !(b.lost > 0) && !w.silent && !voice[size_t(b.string)].held) { // (a song that begins in the middle of his note)
            Voice& v = voice[size_t(b.string)];
            v.note = OPEN[b.string] + int(b.stop); v.vel = b.vel; v.held = true; v.struck = false; v.who = uint32_t(v.note) * 131u + b.played * 7919u + w.seed; joined = 0.5f;
            if (!v.on) starts(w, b.string); else tell_(w, b.string, STEP);
        }
        // ---- the arm
        const bool draws = b.note>=0 && !b.ruin.gone[b.string]; // (there is a string to draw it over)
        b.down += ((draws ? 1.f : 0.f) - b.down) * std::min(1.f, (draws ? 40 : 14) * w.dt);
        bowWas = b.bow;
        Hold h; const bool finger_ = w.held(STOPS, h); aside = finger_ ? h.to : 0;
        const bool machine = w.held(BOW, h); leans = machine ? h.press : 1;
        if (machine) {
            if (h.how != 0 && (h.how < 0) != (b.way < 0)) { b.way = -b.way; b.drawn = 0; ++b.strokes; joined = 0; since = 4; }
            b.bow = std::clamp(h.to, -HAIRS - 1, HAIRS + 1); b.pace = std::min(1.7f, std::fabs(h.how) / std::max(1.f, w.dial(D::SPEED) * 0.45f * (0.6f + 0.6f * b.vel)));
            if (draws) { b.shakes += w.dt; b.held += w.dt; b.drawn += w.dt; b.roll += 5.3f * w.dt; b.roll -= std::floor(b.roll); }
        }
        else if (draws) {
            const float left = HAIRS - b.bow * b.way, up = std::min(1.f, (firm(w) ? .78f : .55f) + b.drawn * 12), off = std::clamp(0.25f + 0.75f * left / SLOWS, 0.25f, 1.f);
            b.pace = std::min(up, off) * (1 + 0.10f * wander(w, 1.1f, 13) + 0.05f * wander(w, 4.7f, 17)) * (0.94f + 0.16f * swells(b.held));
            b.bow += b.way * b.pace * w.dial(D::SPEED) * 0.45f * (0.6f + 0.6f * b.vel) * w.dt;
            b.shakes += w.dt; b.held += w.dt; b.drawn += w.dt; b.roll += (5.3f + 0.5f * wander(w, 0.9f, 19)) * w.dt; b.roll -= std::floor(b.roll);
            if (b.bow * b.way > HAIRS) { b.way = -b.way; b.drawn = 0; b.pace = 0.55f; ++b.strokes; joined = 0; since = 4; }
        }
        else { b.bow -= b.bow * std::min(1.f, 1.2f * w.dt); World::settle(b.bow); World::settle(b.down); } // (it is carried back over the strings)
        if (++since >= 4 && !w.silent) {
            since = 0;
            for (int s = 0; s < STRINGS; ++s) {
                Voice& v = voice[size_t(s)]; if (!v.on) continue;
                if (!v.held && v.heard < 1e-5f) { v.on = false; v.heard = 0; continue; }
                tell_(w, s, 4 * STEP); v.struck = false;
            }
            const bool muted = w.dial(D::MUTE) > 0.5f;
            for (int s = 0; s < STRINGS; ++s) { // (what sounds near it: its open strings, but for the one that is bowed and what a finger lies on)
                const bool gone = b.ruin.gone[s], isHeld = gone || b.leant || rests[s] || (b.note >= 0 && s == b.string);
                const float stop = !isHeld ? 0.f :
                    near.driven && b.leant && !gone && !rests[s] && b.note < 0 ? 1.9f : near.STILL;
                near.string(s, 440 * s88m::exp2(double(float(OPEN[s] - 69) - slack(w, s)) / 12), 1, 3.2f - 0.5f * float(s), stop + (muted ? (near.driven ? .7f : 14.f) : 0.f), gone ? 0.f : muted ? (near.driven ? .66f : 0.3f) : 1.f, deeds[s]);
            }
            for (int s = 0; s < STRINGS; ++s) if (Voice& v = pizz[size_t(s)]; v.on) { if (kind::GUITAR_CELLO.done({ v.buf, v.st })) v.on = false; else kind::GUITAR_CELLO.block({ v.buf, v.st }, plucks(w, s, 4 * STEP)); }
        }
        belly.step(); wood.step();
    }
    // ---- struck
    // key: a string by its open note. along: from the bridge, 0, to 28 hundredths of its length, 1
    void hand(World& w, Touch what, int key, float at, float how) override {
        if (what == HIT) { hit(w, 250, 30 + 370 * how * how, at, 0.35f, 0); return; }
        int s = 0;
        while (s + 1 < STRINGS && key >= OPEN[s + 1]) ++s;
        if (b.ruin.gone[s]) return;
        if (what == PLUCK) pull(w, s, std::max(2.5f, at * 0.28f * LONG * 100), std::clamp(how, 0.05f, 1.f));
        else if ((rests[s] = how > 0)) for (auto* l : { &voice, &pizz }) if (Voice& v = (*l)[size_t(s)]; v.on && v.held && (l == &pizz || s != b.string || b.note < 0)) v.held = false; // (one that rests on it stops it)
    }
    static constexpr Vec ALONG[2] = { { -4.6f, 3, 39 }, { 4.6f, 18.5f, 110 } }; // where its strings are, in front of it
    // something heavy goes into the strings: they are thrown against the board and each other, the bow is off them, and the bridge may not stand it
    void crashes(World& w, const Blow& q, Vec at) {
        const float how = std::clamp(std::sqrt(q.joules()) * 0.25f, 0.05f, 1.f);
        if (how < 0.12f) return;
        if (std::fabs(at.x) < 7 && at.z > 34 && at.z < 49 && q.joules() > 30 && !b.fell) { b.fell = true; if (!w.unheard(int(q.when))) splits.rattle(0.07f, 0.5f, 3, q.n * 37u + w.seed); }
        const bool piece = w.bodies->of(q.body).piece;
        for (int s = 0; s < STRINGS; ++s) if (!b.ruin.gone[s]) {
            const float cm = std::clamp(at.z - 41 + 2 * float(s), 3.f, 55.f);
            const float strength = how * (0.8f + 0.3f * World::some(q.n + uint32_t(s)));
            across(w, s, cm, std::min(1.f, strength), piece);
        }
        b.bend = std::max(b.bend, 3.5f * how); b.lost = std::max(b.lost, 0.08f + how * (0.15f + 0.45f * World::some(q.n * 13u + 5u))); b.scrape = 0;
        if (Voice& v = voice[size_t(b.string)]; v.on && v.held && !w.silent) { v.held = false; tell_(w, b.string, STEP); }
    }
    void snapped(World& w, unsigned which, uint32_t n, float when) { // (it lets go, and lashes the wood. What was bowed there goes on where it can)
        if (which) for (int s = 0; s < STRINGS; ++s) if (!(which >> s & 1) && !b.ruin.gone[s]) b.ruin.off[s] -= 0.15f + 0.35f * World::some(n + uint32_t(s) * 7u); // (the box has less to hold: those that are left are drawn tighter)
        for (int s = 0; s < STRINGS; ++s) if (which >> s & 1) {
            for (auto* l : { &voice, &pizz }) { Voice& v = (*l)[size_t(s)]; v.on = v.held = false; v.heard = v.last = v.left = 0; }
            if (!w.unheard(int(when))) splits.contact(0.14f, 2.8f, 0.9f, 0.25f, n + uint32_t(s) * 97u, int(when));
            if (b.note >= 0 && b.string == s) take(w, b.note, b.vel, true);
        }
    }
    void transmitted(World& w, const Blow& q, float dv) override {
        const Vec p = w.me().local(q.at);
        const float place = std::clamp(.5f + p.x / (2*FRAME.wide),0.f,1.f);
        near.jar(q, dv * (b.fell ? .16f : 1.f), place, 1 - b.box.open);
    }
    bool struck(World& w, const Blow& q) override {
        if (q.with == WRENCH) { for (int s = 0; s < STRINGS; ++s) if (q.key == OPEN[s] && b.ruin.turned(s, q.twist, -slack(w, s) - b.ruin.off[s])) snapped(w, 1u << s, q.n, q.when); return true; }
        const Vec at = w.me().local(q.met.on ? q.met.at : q.at);
        const bool strings = q.body >= 0 && covers(*w.bodies, w.bodies->of(q.body),
            w.bodies->stood(w, w.self), ALONG[0], ALONG[1]);
        if (w.me().moving && !w.unheard(int(q.when))) {
            const float air = std::max(0.f, 1 - b.box.open);
            const float kick = std::min(1.f, q.pushes() / 700000) * air;
            belly.hit(kick, (at.z - 12) / 75, 0.65f, q.when, q.n);
            if (!jar && kick > 0.12f) {
                jar = int(0.36 * sr);
                if (!strings) for (int i = 0; i < STRINGS; ++i) if (!b.ruin.gone[i])
                    across(w, i, 5 + 3 * World::some(q.n + i), (0.25f + 0.53f * kick));
                splits.contact(0.13f * kick, 2.1f, 0.35f, 0.4f, q.n, int(q.when));
            }
        }
        if (q.body >= 0) b.collided = true;
        hit(w, q.grams, q.speed, (at.z - 12) / 75, Rung::softOf(q.with), q.when);
        if (strings) crashes(w, q, at);
        snapped(w, b.ruin.hit(FRAME, at, q.joules(), q.sharp, q.n), q.n, q.when);
        b.box.carries(w, q, 87.6f, 7.7f, BRACED);
        return true;
    }
    bool grip(const World& w, int me, Limb part, int note, Vec& at, float& to) const override {
        if (part != BOW && part != STOPS) return false;
        while (note >= 0 && note < OPEN[0]) note += 12;
        const int s = note < 0 ? 1 : stringOf(note); // (the bow's frog, left of the strings as one looks at it: a player's right; the neck, where that note is: look.js)
        to = float(OPEN[s]);
        at = w.put[me].place(part == BOW ? Vec { -35, 15, 45 + 0.152f * w.put[me].dial[D::PLACE] } : Vec { (float(s) - 1.5f) * 0.9f, 4, 41 + 69 * s88m::exp2(-float(std::max(0, note - OPEN[s])) / 12) });
        return true;
    }
    int pins(const World& w, int me, Vec nearby, float far, Pin* to, int most) const override { return b.ruin.pins(w.put[me], FRAME, OPEN, nearby, far, to, most); }
    void knocked(World& w, float how) override { hit(w, 30, 160 * how, 0, 0.7f, 0); }

    void play(World& w, const Sound& in, Sound& out, int n) override {
        const float gain = w.dial(D::LOUD) * 0.5f, off = 1 - 9 / float(sr), snap = 1 - 9000 / float(sr), soon = 1 - 500 / float(sr);
        float dry[STEP] = {}, l[STEP] = {}, r[STEP] = {}, cracks[2][STEP] = {};
        jar = std::max(0, jar - n);
        splits.play(cracks[0], cracks[1], n, 1, 1);
        for (int i = 0; i < n; ++i) {
            const int at = std::min(STEP - 1, w.into + i);
            const float knock = wood.tick(at);
            if (!belly.quiet()) {
                const float boom = belly.tick(at);
                cracks[0][i] += boom;
                cracks[1][i] += boom;
            }
            float bite = 0.8f * wood.jolt;
            if (bow == SAW && b.note >= 0) { // (the teeth go by as the blade does)
                const float on = (bowWas + (b.bow - bowWas) * float(at + 1) / STEP) * PITCH, past = std::floor(on);
                if (long(past) != tooth) { tooth = long(past); snag = 16 + 12 * World::some(++grain); }
                bite += (b.way > 0 ? on - past : 1 - (on - past)) < 0.35f ? 1.4f : -0.75f;
            }
            snag = std::fabs(snag) < 1e-6f ? 0.f : snag * snap; // (each tooth catches the string and lets it go)
            shake[at] = bite; clock = at;
            const float sung = 0.5f * (in.l[0][i] + in.r[0][i]);
            float sum = 0;
            for (int s = 0; s < STRINGS; ++s) {
                Voice& v = voice[size_t(s)]; if (!v.on) continue;
                float y = kind::CELLO.tick({ v.buf, v.st }, s == b.string ? sung + snag * b.down : 0.f);
                // The edge of a finger damps the abandoned stop on a crossing.
                if (v.held) v.down=1;
                else if (firm(w)) {
                    v.down *= 1 - (b.string == s ? 18.f : 500.f) / float(sr);
                    y*=v.down;
                }
                if (v.anew) { v.left=v.last-y; v.anew=false; }
                y+=v.left;
                v.left=std::fabs(v.left)<1e-6f ? 0.f : v.left*soon;
                v.last=y;
                v.heard = std::max(v.heard * off, std::fabs(y)); sum += y;
            }
            for (Voice& v : pizz) if (v.on) { float y = PULLS * kind::GUITAR_CELLO.tick({ v.buf, v.st }, 0); if (v.anew) { v.left = v.last - y; v.anew = false; } y += v.left; v.left = std::fabs(v.left) < 1e-6f ? 0.f : v.left * soon; v.last = y; v.down = std::max(v.down * off, std::fabs(y) * 3); sum += y; }
            tone += (std::fabs(sum) - tone) * 0.0008f;
            // (Bowed.cpp has the air in the box as a wide hill, and the wood has it once more: half of the first is taken off again)
            const float was = dipR * (dipK * dipA - dipR * dipB) + (1 - dipR * dipR) * 0.5f * sum, air = was - dipB; dipB = dipA; dipA = std::fabs(was) < 1e-15f ? 0.f : was;
            dry[i] = (sum - 0.55f * air) * (b.fell ? 0.22f : 1.f) + 0.45f * knock; // (with no bridge the strings have no box)
        }
        // the wood: what it adds goes when the box is full of sand. A string that is held, or let down, does not ring along
        unsigned busy = b.note >= 0 ? 1u << b.string : 0u;
        for (int s = 0; s < STRINGS; ++s) if (slack(w, s) > 0.2f || slack(w, s) < -0.2f || deeds[s].spots > 0 || b.ruin.gone[s]) busy |= 1u << s;
        const float body = (1 - 0.8f * std::min(1.f, sand / 26)) * (1 - 0.8f * cuts);
        if (b.collided) for (int i = 0; i < n; ++i) rings.run(box, dry + i, l + i, r + i, 1, body, 0.5f, busy, sr);
        else rings.run(box, dry, l, r, n, body, 0.5f, busy, sr);
        for (int i = 0; i < n; ++i) for (const auto& [x, o] : { std::pair { l[i] + cracks[0][i], &out.l[0][i] }, std::pair { r[i] + cracks[1][i], &out.r[0][i] } }) {
            const float z = x * gain, a = std::fabs(z);
            *o = a < 0.8f ? z : std::copysign(0.8f + (a - 0.8f) / (1 + 0.6f * (a - 0.8f)), z);
        }
        float reply[STEP] = {};
        const bool driven = near.driven;
        near.listen(w,w.me().place({ 0, 14.5f, 41 }),w.dial(D::LOUD),out.l[0],reply,n);
        if (driven) for (int i = 0; i < n; ++i)
            w.conduct(i, reply[i] * (1.45f - .32f*b.box.open));
        for (int i = 0; i < n; ++i) { const float z = reply[i] * w.dial(D::LOUD) / 1.6f; out.l[0][i] += z; out.r[0][i] += z; }
        if (w.ends(n)) { wood.settle(); belly.settle(); }
    }
    bool quiet() const override {
        if (b.brushes) return false;
        for (int s = 0; s < STRINGS; ++s)
            if (voice[size_t(s)].on || pizz[size_t(s)].on) return false;
        return wood.quiet() && belly.quiet() && near.quiet() && splits.quiet() && !rings.ringing();
    }
    int tell(float* to) const override {
        to[0] = float(b.string); to[1] = b.stop; to[2] = b.bow; to[3] = b.down;
        for (int s = 0; s < STRINGS; ++s) { const Voice &v = voice[size_t(s)], &p = pizz[size_t(s)]; to[4 + s] = std::min(1.f, (v.on ? v.heard * 3 : 0) + (p.on ? p.down : 0) + near.swings(s)); }
        to[8] = std::clamp(wood.jolt * 2, -3.f, 3.f); to[9] = std::min(1.f, tone * 3);
        to[10] = to[11] = 0; // (which strings are gone, a bit each; and three cracks)
        for (int s = 0; s < STRINGS; ++s) to[10] += b.ruin.gone[s] ? float(1 << s) : 0.f;
        if (b.fell) to[10] += 16; // (and the bridge)
        to[11] = float(b.box.crackAt(0) + 256 * b.box.crackAt(1) + 65536 * b.box.crackAt(2));
        to[12] = b.box.lost(forms::cello::LIST[0]);
        return 13;
    }
};

} // namespace tabletop
} // namespace s88
