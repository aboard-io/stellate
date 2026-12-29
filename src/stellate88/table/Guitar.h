// The guitar (ui/table/things/guitar). In C++ and not in SPL because it is the engine's own plucked string and box (Guitar.cpp), given what has
// been done to it as masses, softness, slackness and air (Deeds.h).
//
//   the strings are six, each with a finger to pluck it and one to stop it, so a chord is played as far as six strings go. A note goes to
//               the string where it lies lowest on the neck, of those that are free
//   a stroke    is no two times the same: the finger goes over and then back, a little nearer the bridge or farther, with more nail or
//               less, and pulls the string more across the top or more along it
//   a hand      plucks a string where it is, by itself or drawn over all six, as far as the machine's finger lets it sound
//   a screw     is stuck between two strings, and each has half its weight. The others do not know of it
//   the capo    is a finger that lies over all of them: nothing under it can be played, and what is asked for there is played at it
//   the pegs    let a string down. The fingers do not know, and play where they always did
//   it hears    what sounds near it: each string rings at its partials, where a finger or the capo stops it, and the box answers broadly
//               (Strung.h). A palm, a cloth or a finger that lies on them stops them
//   machines    split the box, snap a string or knock its pegs loose; a wrench turns a peg until the string snaps or hangs (Broken.h)
//   the box     has air in it that rings at one low note. Bricks leave less of it and lie on the wood; a hole lets it out sooner
#pragma once
#include "Broken.h"
#include "Under.h"
#include "Rung.h"
#include "Strung.h"
#include "../Deeds.h"
#include "../Guitar.h"
#include "../Kinds.h"
#include "../Model.h"

namespace s88 {
namespace tabletop {

class Guitar : public Thing {
    using D = dials::guitar;
    enum Takes { SCREW, CLOTH, HOLE, BRICK };
    enum Made { MADE_STRINGS };
    static constexpr int STRINGS = 6, FRETS = 19, OPEN[STRINGS] = { 40, 45, 50, 55, 59, 64 }, GAPS[5] = { 2, 3, 1, 4, 0 }; // (which two strings a screw is between, by its place among them: look.js has it too)
    static constexpr float WEIGHS[STRINGS] = { 6.2f, 3.6f, 2.1f, 1.0f, 0.6f, 0.38f }, LONG = 0.65f; // grams to the metre, metres
    static constexpr Rung::Shape SHAPE[10] = { { 101, 0.14f, 1.2f, 0 }, { 192, 0.12f, 1, 1 }, { 236, 0.10f, 0.8f, 1 }, { 372, 0.08f, 0.8f, 2 }, { 415, 0.07f, 0.6f, 1 },
        { 560, 0.06f, 0.6f, 3 }, { 790, 0.05f, 0.5f, 2 }, { 1130, 0.04f, 0.4f, 4 }, { 1700, 0.03f, 0.3f, 5 }, { 2600, 0.02f, 0.2f, 6 } };
    // where its pegs are, cm: look.js has them there
    static constexpr float PEGS[STRINGS][3] = { { -5.1f, 2.2f, 92.8f }, { -5.1f, 1.5f, 96.3f }, { -5.1f, 0.8f, 99.9f }, { 5.1f, 0.8f, 99.9f }, { 5.1f, 1.5f, 96.3f }, { 5.1f, 2.2f, 92.8f } };
    static constexpr Frame FRAME { 23, 88, 4.2f, 3, PEGS };
    struct Body {
        struct String { int fret = 0, note = -1, asked = -1; float vel = 0; uint32_t plucks = 0; uint32_t born = 0; long left = -99999; bool by = false; } s[STRINGS]; // (left: when its finger was last down; by: a hand plucked it)
        uint32_t played = 0, blows = 0;
        bool collided = false;
        Broken<STRINGS> ruin;
        Box box;
        bool fell = false, leant = false; // its bridge is torn off; something leans on the strings
    } b;
    struct alignas(16) Voice {
        unsigned char st[kind::stateBytes];
        float buf[kind::memLen];
        bool on = false, held = false;
        int note = 60, from = -1; float vel = 0.7f, heard = 0, gain = 1, down = 0, nail = 0, place = 0; uint32_t who = 1; // (nail, place: this stroke's, off what the dials say)
    };
    std::vector<Voice> voice, spare;
    Deeds deeds[STRINGS];
    Op op;
    Rung wood;
    Strung<STRINGS> near;
    bool rests[STRINGS] = {}; // (a hand's finger on it)
    Rough<22> splits;
    double sr = 48000;
    float tone = 0;
    int since = 0, capo = 0;

    float slack(const World& w, int s) const { static constexpr int ID[STRINGS] = { D::PEG1, D::PEG2, D::PEG3, D::PEG4, D::PEG5, D::PEG6 }; return -w.dial(ID[s]) - b.ruin.off[s] + (b.fell ? 13.f : 0.f); }
    kind::Ctl ctl(const World& w, int s, int n) {
        const Voice& v = voice[size_t(s)];
        kind::Ctl c;
        c.op = &op; c.sr = sr; c.n = n; c.note = v.note; c.wave = 0;
        c.hz = c.key = 440 * s88m::exp2(double(float(v.note - 69) - v.down) / 12);
        c.pos = std::clamp(w.dial(D::NAIL) * 0.01f + v.nail, 0.f, 1.f); c.posY = std::clamp(w.dial(D::PLACE) * 0.01f + v.place, 0.f, 1.f);
        c.posZ = float(v.note - OPEN[s]) / FRETS; // (the hand is where this string has that note: no other string has it there)
        c.vel = v.vel; c.held = v.held; c.touch = 1; c.loose = 0.6f; c.player = 0.5f; c.handling = 0.2f;
        if (v.from >= 0) { c.previous = v.from; c.connection = 1; c.handling = 0.32f; } // (the finger came along the string from there: the windings are heard under it)
        c.seed = c.dice = c.who = v.who | 1u; c.clock = double(w.now) * double(w.dt); c.deeds = &deeds[s];
        return c;
    }
    void pluck(World& w, int note, float how) {
        const int asked = note;
        note = std::max(note, OPEN[0] + capo);
        while (note > OPEN[STRINGS - 1] + FRETS) note -= 12;
        int best = -1; float bad = 1e9f;
        for (int s = 0; s < STRINGS; ++s) {
            const int fret = note - OPEN[s]; if (fret < capo || fret > FRETS || b.ruin.gone[s]) continue;
            float cost = float(fret - capo) + (b.s[s].note >= 0 && b.s[s].note != note ? 40.f : 0.f); // (one that is free, lowest on the neck)
            if (b.s[s].note == note) cost = -1;
            if (cost < bad) { bad = cost; best = s; }
        }
        if (best < 0) return;
        Body::String& q = b.s[best];
        const int fret = note - OPEN[best];
        const bool shifts = q.fret > capo && fret > capo && std::abs(fret - q.fret) >= 2 && (q.note >= 0 || float(std::abs(w.now - q.left)) * w.dt < 0.35f);
        const int from = shifts ? OPEN[best] + q.fret : -1;
        q.fret = fret; q.note = note; q.asked = asked; q.by = false;
        sound(w, best, note, how, from);
    }
    // a string pulled aside and let go, as it is held now. place: where a hand did that, in PLACE's 0..1; under 0 the machine's finger does it
    void sound(World& w, int s, int note, float how, int from = -1, float place = -1) {
        Body::String& q = b.s[s];
        q.vel = how; ++q.plucks; q.born = ++b.played;
        if (w.silent) return;
        Voice &v = voice[size_t(s)], &was = spare[0];
        const bool rang = v.on;
        if (rang) std::memcpy(was.buf, v.buf, sizeof v.buf);
        std::memset(v.st, 0, sizeof v.st); std::memset(v.buf, 0, sizeof v.buf);
        v.who = uint32_t(note) * 131u + b.played * 7919u + w.seed;
        const auto some = [&](uint32_t n) { return World::some(v.who * 5u + n) * 2 - 1; };
        const float back = q.plucks & 1 ? 0.05f : -0.05f; // (over, it leaves by its nail; on the way back by more of its flesh)
        v.nail = back + 0.07f * some(1) + 0.12f * (how - 0.7f);
        v.place = place < 0 ? 0.07f * some(2) : place - w.dial(D::PLACE) * 0.01f;
        deeds[s].aslant = 5 * some(3);
        v.note = note; v.from = from; v.vel = std::clamp(how * (1 + 0.06f * some(4)), 0.03f, 1.f); v.held = true; v.on = true; v.heard = 1;
        v.down = slack(w, s); v.gain = s88m::exp2(-v.down / 12); op.damp = w.dial(D::RING);
        kind::GUITAR_NYLON.start({ v.buf, v.st }, ctl(w, s, 0));
        if (rang) guitar::inherit(v.buf, was.buf, nullptr);
        v.from = -1;
        kind::GUITAR_NYLON.block({ v.buf, v.st }, ctl(w, s, STEP));
    }
    void hit(World& w, float grams, float speed, float place, float soft, float when) {
        ++b.blows;
        if (!w.unheard(int(when))) wood.hit(Rung::force(grams, speed, 500), place, soft, when, b.blows * 7919u + w.seed);
    }
    void done(World& w) {
        const Put& p = w.me();
        float hole = 0, bricks = 0;
        const float open = b.box.open;
        for (int i = 0; i < p.laid; ++i) { if (p.lies[i].what == HOLE) hole += p.lies[i].key * p.lies[i].key; else if (p.lies[i].what == BRICK) bricks += p.lies[i].key; }
        for (int s = 0; s < STRINGS; ++s) {
            Deeds& d = deeds[s];
            d.air = (1 - std::min(0.94f, bricks * 0.12f)) * (1 - 0.6f * open); d.weight = 700 * bricks; d.vent = std::sqrt(1 + hole / (85 * 85) + 1.5f * open); // (its own is 85 mm wide)
            d.other = {};
            if (const int m = p.of(MADE_STRINGS); m >= 0) { // (as thick as pulls as hard at the same note, so E I / T goes as E over the weight squared. Of a wound one only the core is of it)
                using namespace stuff;
                const Material &a = OF[NYLON], &o = OF[m];
                const float light = a.density / o.density, stiff = o.along / a.along * light * light, lost = o.loss / a.loss;
                d.other.is = true; d.other.was = 1; d.other.now = s < 3 ? std::sqrt(lost) : lost; d.other.stiff = s < 3 ? std::sqrt(stiff) : stiff;
            }
            d.spots = 0;
            // The stopped string grazes the fret as the hand backs off.
            if (w.reflex().unsteady>.24f && b.s[s].fret>capo)
                d.spot[d.spots++] = { Deeds::Spot::MASS, .06f, 1e6f, .11f, 0 };
            for (int i = 0; i < p.laid && d.spots < Deeds::MOST; ++i) {
                const auto& q = p.lies[i];
                if (q.what == SCREW) { const int gap = GAPS[q.nth % 5]; if (s == gap || s == gap + 1) d.spot[d.spots++] = Deeds::mass(1 - q.at, q.key * 0.5f, WEIGHS[s], LONG, float(World::hertz(float(OPEN[s]) - slack(w, s))), 0.6f); }
                else if (q.what == CLOTH) d.spot[d.spots++] = { Deeds::Spot::MASS, 1 - q.at, 1e6f, 0.3f * q.key, 0 };
            }
        }
        wood.tuned(bricks * 0.6f, 1 / std::sqrt(1 + bricks * 0.2f)); near.body(SHAPE, bricks * 0.6f, 1 / std::sqrt(1 + bricks * 0.2f));
    }

    // what sounds near it, and what of its strings is free to answer
    void listens(const World& w) {
        const float palm = std::max(0.f, 0.5f - w.dial(D::RING) * 0.01f) * 2, open = 0.7f + 0.6f * w.dial(D::RING) * 0.01f;
        for (int s = 0; s < STRINGS; ++s) {
            const int fret = b.s[s].note >= 0 ? b.s[s].fret : capo;
            near.string(s, 440 * s88m::exp2(double(float(OPEN[s] + fret - 69) - slack(w, s)) / 12), s88m::exp2(-float(fret) / 12), (3.6f - 0.4f * float(s)) * open, (rests[s] || b.leant || b.ruin.gone[s] ? near.STILL : 0.f) + 90 * palm, b.ruin.gone[s] ? 0.f : 1.f, deeds[s]);
        }
    }

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double rate) override {
        sr = rate; voice.assign(STRINGS, Voice {}); spare.assign(1, Voice {});
        op.type = OP_GUITAR; op.wave = 0; op.damp = 50; op.snap = 50; op.cons = 50; op.breath = 0;
        wood.provision(rate, SHAPE, 10); near.provision(rate); splits.provision(rate, 0.3f);
    }
    void reset() override { for (Voice& v : voice) { v.on = v.held = false; v.heard = 0; } wood.rest(); near.rest(); splits.reset(); std::fill_n(rests, STRINGS, false); tone = 0; }
    void begin(World&) override { b = {}; }
    static constexpr float BRACED = 0.1f;        // (its front and its back are thin, and have braces under them: so much of what bare boards would take)
    float frail(const World&) const override { return BRACED; }
    void builds(World& w) override { b.box.builds(w, forms::guitar::LIST[0]); }
    // The bridge stands on the front: without that the strings hang loose. And the box holds
    // what they pull at: with half of it gone, or its neck off, there is nothing to play.
    void gives(World& w) {
        const Form& f = forms::guitar::LIST[0];
        if (b.box.off(f, [](Vec at) { return at.y > 0 && std::fabs(at.x) < 7 && at.z > 15 && at.z < 31; }) > .5f) b.fell = true;
        if (b.box.off(f, [](Vec) { return true; }) > .5f) fails(w, {}, BROKEN);
    }
    void fails(World& w, const Blow& q, int) override {
        unsigned left = 0;
        for (int s = 0; s < STRINGS; ++s) if (!b.ruin.gone[s]) { b.ruin.gone[s] = 1; left |= 1u << s; }
        b.fell = true;
        if (left) snapped(w, left, q.n, q.when);
    }
    void seam(World&) override { b.ruin = {}; b.collided = b.fell = b.leant = false; } // (by the next time round somebody has put new ones on. Its box is as the engine has it)
    void key(World& w, int note, float how) override {
        if (note < 0 || note > 127) return;
        w.down[note >> 5] |= 1u << (note & 31);
        capo = std::clamp(int(w.dial(D::CAPO) + 0.5f), 0, 9); done(w);
        const auto& r=w.reflex();
        if (!r.waits(.96f)) pluck(w,note,std::clamp(how*r.returnStroke(),.05f,1.f));
    }
    void step(World& w) override {
        const uint32_t held = b.box.parts;
        if (const float more = b.box.looks(w, forms::guitar::LIST[0]); more > 0 && !w.silent) splits.rattle(0.02f + 0.03f * more, 0.4f, 2, b.blows * 37u + w.seed); // (what is loose of it knocks for a while)
        if (b.box.parts != held) gives(w);
        capo = std::clamp(int(w.dial(D::CAPO) + 0.5f), 0, 9);
        const auto& r=w.reflex();
        if (r.tick && r.shaken() && w.running) {
            const int i=r.side>0 ? r.strokes : STRINGS-1-r.strokes;
            // Brush the strings as they are stopped, without moving a finger.
            hand(w,PLUCK,OPEN[i],.32f,.95f*r.shock);
        }
        // The heel of the picking hand falls across the bridge.
        if (r.shaken() && w.running && r.age>=.18f && r.age-w.dt<.18f) {
            for (auto& v:voice) v.held=false;
            hit(w,340,375*r.strength,.7f,.32f,0);
        }
        if (r.after(w.dt) && w.running) hand(w,PLUCK,OPEN[3],.27f,.32f*r.strength);
        const auto down = [&](int n) { return w.chosen == w.self && (w.down[n >> 5] >> (n & 31) & 1); };
        if ((w.now & 15) == 0) { b.leant = false; lying(w, 50, [&](const Moving& m, const Pose& me) { b.leant = b.leant || covers(*w.bodies, m, me, ALONG[0], ALONG[1]); }); }
        const bool look = ++since >= 4;
        if (look) { since = 0; done(w); if (!w.silent) listens(w); }
        for (int s = 0; s < STRINGS; ++s) {
            Body::String& q = b.s[s];
            bool let = false;
            if (q.note >= 0 && !down(q.asked)) { q.note = -1; q.left = w.now; let = true; }
            Voice& v = voice[size_t(s)];
            if (w.silent || !v.on) continue;
            if (let || b.leant) v.held = false; // (what leans on it stops it)
            if (!look && !let) continue;
            if (kind::GUITAR_NYLON.done({ v.buf, v.st })) { v.on = false; v.heard = 0; continue; }
            op.damp = w.dial(D::RING);
            v.down = slack(w, s); // (a peg turned while it rings takes the note with it)
            kind::GUITAR_NYLON.block({ v.buf, v.st }, ctl(w, s, let ? STEP : 4 * STEP));
        }
        wood.step();
    }
    // ---- struck
    // key: a string by its open note. along: from the saddle, 0, to the middle of the string, 1
    void hand(World& w, Touch what, int key, float at, float how) override {
        if (what == HIT) { hit(w, 250, 30 + 370 * how * how, at, 0.3f, 0); return; }
        int s = 0;
        while (s + 1 < STRINGS && key >= OPEN[s + 1]) ++s;
        Body::String& q = b.s[s];
        if (b.ruin.gone[s]) return;
        if (what == FINGER) { rests[s] = how > 0; if (Voice& v = voice[size_t(s)]; how > 0 && v.on && v.held) { v.held = false; kind::GUITAR_NYLON.block({ v.buf, v.st }, ctl(w, s, STEP)); } return; } // (one that rests on it stops it)
        capo = std::clamp(int(w.dial(D::CAPO) + 0.5f), 0, 9); done(w);
        q.by = true;
        const float cm = std::max(2.f, at * 0.5f * LONG * 100); // (PLACE is 13.28 cm in its middle, and doubles in 1 / 2.4 of its way: Guitar.cpp)
        sound(w, s, q.note >= 0 ? q.note : OPEN[s] + capo, std::clamp(how, 0.05f, 1.f), -1, std::clamp(0.5f + s88m::log2(cm / 13.28f) / 2.4f, 0.f, 1.f));
    }
    static constexpr Vec ALONG[2] = { { -4.2f, 1, 21 }, { 4.2f, 13, 91 } }; // where its strings are, in front of it
    // something heavy goes into the strings: all of them are thrown against the frets, and the bridge is only glued on
    void crashes(World& w, const Blow& q, Vec at) {
        const float how = std::clamp(std::sqrt(q.joules()) * 0.25f, 0.05f, 1.f);
        if (how < 0.12f) return;
        if (std::fabs(at.x) < 8 && at.z > 17 && at.z < 29 && q.joules() > 30 && !b.fell) { b.fell = true; if (!w.unheard(int(q.when))) splits.rattle(0.035f, 0.4f, 2, q.n * 37u + w.seed); }
        done(w);
        for (int s = 0; s < STRINGS; ++s) if (!b.ruin.gone[s]) sound(w, s, b.s[s].note >= 0 ? b.s[s].note : OPEN[s] + capo, std::min(1.f, how * (0.85f + 0.3f * World::some(q.n + uint32_t(s)))), -1, std::clamp(0.5f + s88m::log2(std::max(2.f, at.z - 23) / 13.28f) / 2.4f, 0.f, 1.f));
    }
    void snapped(World& w, unsigned which, uint32_t n, float when) { // (it lets go, and lashes the wood)
        if (which) for (int s = 0; s < STRINGS; ++s) if (!(which >> s & 1) && !b.ruin.gone[s]) b.ruin.off[s] -= 0.1f + 0.25f * World::some(n + uint32_t(s) * 7u); // (the neck has less to hold)
        for (int s = 0; s < STRINGS; ++s) if (which >> s & 1) { b.s[s].note = -1; voice[size_t(s)].on = voice[size_t(s)].held = false; voice[size_t(s)].heard = 0; if (!w.unheard(int(when))) splits.contact(0.06f, 3.2f, 0.9f, 0.2f, n + uint32_t(s) * 97u, int(when)); }
    }
    bool struck(World& w, const Blow& q) override {
        if (q.with == WRENCH) { for (int s = 0; s < STRINGS; ++s) if (q.key == OPEN[s] && b.ruin.turned(s, q.twist, w.dial(D::PEG1 + s))) snapped(w, 1u << s, q.n, q.when); return true; }
        const Vec at = w.me().local(q.met.on ? q.met.at : q.at);
        if (q.body >= 0) b.collided = true;
        hit(w, q.grams, q.speed, (at.z - 7) / 49, Rung::softOf(q.with), q.when);
        if (q.body >= 0 && covers(*w.bodies, w.bodies->of(q.body), w.bodies->stood(w, w.self), ALONG[0], ALONG[1])) crashes(w, q, at);
        snapped(w, b.ruin.hit(FRAME, at, q.joules(), q.sharp, q.n), q.n, q.when);
        b.box.carries(w, q, 56.6f, 5, BRACED);
        return true;
    }
    bool grip(const World& w, int me, Limb part, int note, Vec& at, float& to) const override {
        if (part != PICK && part != STOPS) return false;
        int s = 0; while (s + 1 < STRINGS && note >= OPEN[s + 1]) ++s; // (cm from the bridge, which is 23 cm up: look.js)
        const float up = part == PICK ? 13.28f * s88m::exp2((w.put[me].dial[D::PLACE] * 0.01f - 0.5f) * 2.4f) : 65 * s88m::exp2(-float(std::clamp(note - OPEN[s], 0, FRETS)) / 12);
        to = float(OPEN[s]); at = w.put[me].place({ (float(s) - 2.5f) * 1.1f, 5.8f, 23 + up });
        return true;
    }
    int pins(const World& w, int me, Vec nearby, float far, Pin* to, int most) const override { return b.ruin.pins(w.put[me], FRAME, OPEN, nearby, far, to, most); }
    void knocked(World& w, float how) override { hit(w, 30, 160 * how, 0, 0.7f, 0); }

    void play(World& w, const Sound&, Sound& out, int n) override {
        const float gain = w.dial(D::LOUD) * 2.4f, off = 1 - 9 / float(sr);
        float cracks[2][STEP] = {};
        splits.play(cracks[0], cracks[1], n, 1, 1);
        for (int i = 0; i < n; ++i) {
            float sum = 0;
            for (Voice& v : voice) if (v.on) { const float y = v.gain * kind::GUITAR_NYLON.tick({ v.buf, v.st }, 0); v.heard = std::max(v.heard * off, std::fabs(y)); sum += y; }
            tone += (std::fabs(sum) - tone) * 0.0008f;
            sum *= (1 - 0.72f * b.box.open) * (b.fell ? 0.3f : 1.f); // (what is left of its front moves less air, and with the bridge off it hardly any)
            const auto& r=w.reflex();
            const float contact=r.shaken() && r.age>=.18f && r.age<.35f ? .31f : .09f;
            const float z = (sum + contact * wood.tick(std::min(STEP - 1, w.into + i)) + cracks[0][i]) * gain, a = std::fabs(z);
            out.l[0][i] = out.r[0][i] = a < 0.8f ? z : std::copysign(0.8f + (a - 0.8f) / (1 + 0.6f * (a - 0.8f)), z);
        }
        auto air = w.heard(w.me().place({ 0, 4.6f, 35 }), near.GIVES * w.dial(D::LOUD) / 1.6f);
        if (w.bodies->flying(w.self))
            for (int i = 0; i < n; ++i) air[i] += 0.4f * out.l[0][i]; // the bridge shakes its own open strings
        float reply[STEP] = {};
        // After an impact the quiet tests must see the same boundaries
        // even when the host cuts a Table step in the middle of a ring.
        if (b.collided) for (int i = 0; i < n; ++i) near.run(&air[i], reply + i, 1);
        else near.run(air.data(), reply, n);
        for (int i = 0; i < n; ++i) { const float z = reply[i] * w.dial(D::LOUD) / 1.6f; out.l[0][i] += z; out.r[0][i] += z; }
        if (w.ends(n)) wood.settle();
    }
    bool quiet() const override { for (const Voice& v : voice) if (v.on) return false; return wood.quiet() && near.quiet() && splits.quiet(); }
    int tell(float* to) const override {
        // (each string: the fret and one more while a finger is there, how often it was plucked, eight and then round again, whether a hand did it last, and whether it is gone. The first three each have a crack too)
        for (int s = 0; s < STRINGS; ++s) { to[s] = float((b.s[s].note >= 0 ? b.s[s].fret + 1 : 0) + 32 * int(b.s[s].plucks % 8) + (b.s[s].by ? 256 : 0) + (b.ruin.gone[s] ? 512 : 0) + (s < 3 ? 1024 * b.box.crackAt(s) : 0)); to[STRINGS + s] = voice[size_t(s)].on ? std::min(1.f, voice[size_t(s)].heard * 3) : 0; to[STRINGS + s] = std::min(1.f, to[STRINGS + s] + near.swings(s)); }
        if (b.fell) to[3] += 1024; // (its bridge is off)
        to[12] = b.box.lost(forms::guitar::LIST[0]);
        return 13;
    }
};

} // namespace tabletop
} // namespace s88
