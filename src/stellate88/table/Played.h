// The engine's measured instruments (Kinds.h: a marimba's bars, a vibraphone's, a mandolin's strings), for whatever on the Table
// strikes or plucks them. A clockwork's mallet is then the mallet that was measured, and the bar it falls on the bar.
//
//   what       is struck has a number of its own: a bar, a course of strings. A second blow comes on what still rings. A string goes
//              on under the new pluck (guitar::inherit). A bar is held still by the mallet's head, and what it had dies in a moment
//   no two     blows are alike: how hard, where, and what each of its partials gets come from the stroke's own number, and from no
//              other chance. So a take is the same each time
#pragma once
#include "World.h"
#include "../Deeds.h"
#include "../Kinds.h"
#include "../Model.h"
#include "../Guitar.h"

namespace s88 {
namespace tabletop {

// What is still heard of a note whose place another has taken: its last few milliseconds, rendered as it goes and let down softly
struct Tails {
    static constexpr int LONG = 256, MANY = 4;
    struct Tail { float y[LONG]; int at = LONG, what = -1; } tail[MANY];
    void rest() { for (Tail& t : tail) t.at = LONG; }
    // next(n): the n-th sample from here on of what is going
    template <class F> void take(int what, F&& next) {
        Tail* to = &tail[0];
        for (Tail& t : tail) if (t.at > to->at) to = &t;
        const int left = LONG - to->at; // (all of them taken: the two go on as one)
        for (int n = 0; n < LONG; ++n) {
            const float down = 0.5f + 0.5f * s88m::cos(3.14159265f * (float(n) + 0.5f) / LONG);
            to->y[n] = next(n) * down + (n < left ? to->y[to->at + n] : 0.f);
        }
        to->at = 0; to->what = what;
    }
    template <class F> void tick(F&& each) { for (Tail& t : tail) if (t.at < LONG) each(t.what, t.y[t.at++]); }
    bool still() const { for (const Tail& t : tail) if (t.at < LONG) return false; return true; }
};

struct Played {
    struct Blow {
        float hard = 0.5f, place = 0.5f, body = 0.5f; // 0..1, a half as it was measured
        float ring = 50, set = 0, more = 0;           // DECAY; what the model calls BODY, SNAP or KNOCK; and CONSTANT
        float gain = 1, loose = 1.4f, twin = 0.06f;   // how much each partial is its own, dB; how much of it is a second one beside it
        float mouth = 1;                              // how far the tube under it is open
        bool bare = false;                            // no tube is under it, whatever becomes of the tubes
        bool string = false;
        float when = 0;                               // samples into the step
        const Deeds* deeds = nullptr;                 // what was done to it, kept by whoever strikes it
    };
    struct alignas(16) Slot {
        unsigned char st[kind::stateBytes];
        float buf[kind::memLen];
        const kind::Model* model = nullptr;
        int what = -1, note = 60;
        double hz = 440;
        float gain = 1, fade = 1, mouth = 1;
        bool goes = false;                            // it was struck again, and dies away
        uint32_t born = 0;
        float peak = 1; int since = 0;                // the most it gave lately, and for how many steps that is
        int wait = 0, last = 0;                       // samples until it begins, and until it begins to go
        Blow how;
    };
    static constexpr float FAINT = 2.5e-4f;
    std::vector<Slot> slots;
    Tails tails;
    Op op;
    double sr = 48000;
    uint32_t born = 0;
    float dies = 1;

    // off the audio thread
    void prepare(double rate, int many) { sr = rate; slots.assign(size_t(many), Slot {}); dies = float(std::exp(-1 / (0.045 * rate))); born = 0; tails.rest(); }
    void rest() { tails.rest(); for (Slot& s : slots) { s.model = nullptr; s.what = -1; } born = 0; }

    kind::Ctl ctl(const Slot& s, int n) {
        op.damp = s.how.ring; op.snap = s.how.set; op.cons = s.how.more;
        kind::Ctl c;
        c.op = &op; c.hz = s.hz; c.key = s.hz; c.sr = sr; c.n = n; c.note = s.note;
        c.pos = s.how.hard; c.posY = s.how.place; c.posZ = s.how.body;
        c.mouth = s.mouth; c.deeds = s.how.deeds;
        return c;
    }
    void leaves(Slot& s) {
        const kind::Ctl c = ctl(s, STEP);
        const int wait = s.wait; // (it may not have begun yet)
        tails.take(s.what, [&](int k) { if (k < wait) return 0.f; if ((k - wait) % STEP == 0) s.model->block({ s.buf, s.st }, c); return s.model->tick({ s.buf, s.st }, 0) * s.gain * s.fade; });
    }
    // force 0..1; hz may lie between two keys; n: the stroke's own number
    void strike(const kind::Model& model, int what, float note, float force, const Blow& how, uint32_t n) {
        const auto some = [&](uint32_t k) { return World::some(n * 31u + k * 977u) * 2 - 1; };
        Slot *was = nullptr, *to = nullptr;
        for (Slot& s : slots) if (s.model && !s.goes && s.what == what) was = &s;
        for (Slot& s : slots) if (!s.model) { to = &s; break; }
        if (!to) for (Slot& s : slots) if (&s != was && (!to || (s.goes && !to->goes) || (s.goes == to->goes && s.fade < to->fade) || (s.goes == to->goes && s.fade == to->fade && s.born < to->born))) to = &s;
        if (!to) return;
        const int wait = std::clamp(int(how.when), 0, STEP - 1);
        if (to->model && to->fade > 1e-3f) leaves(*to);
        std::memset(to->st, 0, sizeof to->st);
        std::memset(to->buf, 0, sizeof to->buf);
        to->how = how;
        to->how.hard = std::clamp(how.hard + 0.10f * some(1), 0.f, 1.f);
        to->how.place = std::clamp(how.place + 0.12f * some(2), 0.f, 1.f);
        to->model = &model; to->what = what; to->hz = World::hertz(note); to->note = int(std::floor(note + 0.5f));
        to->gain = how.gain; to->fade = 1; to->mouth = how.mouth; to->goes = false; to->born = ++born; to->wait = wait; to->last = 0; to->peak = 1; to->since = 0;
        kind::Ctl c = ctl(*to, STEP);
        c.vel = std::clamp(force, 0.02f, 1.f);
        c.seed = c.dice = n | 1u;
        c.loose = how.loose; c.pairs = how.twin; c.wet = was ? 0.5f : 0.f;
        model.start({ to->buf, to->st }, c);
        if (was) {
            if (how.string && was->model == &model) { guitar::inherit(to->buf, was->buf, nullptr); was->model = nullptr; to->wait = 0; } // (at once: a string is never without its sound for part of a step)
            else if (was->wait > wait) { to->goes = true; to->last = was->wait; } // (within one step the later blow may come first)
            else { was->goes = true; was->last = wait; }
        }
        model.block({ to->buf, to->st }, c);
    }
    // before each step's first sample
    void block() {
        int many = 0; for (const Slot& s : slots) many += s.model != nullptr;
        for (Slot& s : slots) if (s.model) {
            // (72 dB under the loudest for forty milliseconds: nobody hears the rest, and it costs as much as the beginning)
            // Under many others it is lost sooner, and is let down as one that is taken is
            if (++s.since >= 120) {
                if (s.peak < (many > 5 ? 5 * FAINT : FAINT)) { if (s.peak > FAINT) leaves(s); s.model = nullptr; --many; continue; }
                s.peak = 0; s.since = 0;
            }
            if (s.fade < 1e-4f || s.model->done({ s.buf, s.st })) { s.model = nullptr; continue; }
            s.model->block({ s.buf, s.st }, ctl(s, STEP));
        }
    }
    // one that is sounding, to open and shut the tube under it
    void open(int what, float mouth) { for (Slot& s : slots) if (s.model && s.what == what && !s.how.bare) s.mouth = mouth; }
    void open(float mouth) { for (Slot& s : slots) if (s.model && !s.how.bare) s.mouth = mouth; }
    template <class F> void tick(F&& each) { // (each: a sample of one of them, and which it is)
        for (Slot& s : slots) if (s.model) {
            if (s.goes) { if (s.last > 0) --s.last; else s.fade *= dies; }
            if (s.wait > 0) { --s.wait; continue; }
            const float y = s.model->tick({ s.buf, s.st }, 0) * s.gain * s.fade;
            s.peak = std::max(s.peak, std::fabs(y));
            each(s.what, y);
        }
        tails.tick(each);
    }
    bool free() const { for (const Slot& s : slots) if (!s.model) return true; return false; }
    bool still() const { for (const Slot& s : slots) if (s.model) return false; return tails.still(); }
};

} // namespace tabletop
} // namespace s88
