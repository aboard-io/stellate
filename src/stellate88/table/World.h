// THE TABLE itself, as the things on it see it (docs/TABLE.md): time, wind with shelter, knocks through the wood, and the
// loose bodies. A step is 16 samples; every step is taken in the same order, so a take is the same in blocks of any size.
#pragma once
#include "Dials.h"
#include "Nerves.h"
#include "Room.h"
#include "Materials.h"
#include "Solid.h"
#include "Forms.h"
#include "../TapeWind.h"
#include <array>
#include <cstring>
#include <vector>

namespace s88 {
namespace tabletop {

// a roll of paper, for a thing that plays one (PianoRoll.h): its holes in the order they come, and how long the longest is
struct Hole { float at = 0, len = 1, how = 0.7f; uint8_t key = 60; };
struct Roll {
    const Hole* holes = nullptr;     // (the Spec's, which outlives every Put that points there)
    int many = 0;
    uint32_t cut = 0;                // another number when it may be another roll (the Spec's own)
    float length = 0, from = 0, most = 0, parts = -1; // where in the song it begins; where it is torn across, -1 nowhere
    bool again = false;
};

// a thing as the song has it: where it stands, which way it looks, its dials as they are meant (not 0..100)
struct Put {
    const Kind* kind = nullptr;
    float x = 0, y = 0, turn = 0;
    float dial[MOST_DIALS] = {};
    int pins = 0;                    // its pegs, in the order they stand round it: at which step, and how high (0..1)
    float pin[MOST_PINS][2] = {};
    int laid = 0;                    // what lies on it (thing.spl's `lays`): which kind, over which key, how far along 0..1, and its place among its like
    struct Laid { int what = 0; float key = 0, at = 0; int nth = 0; } lies[MOST_LAID];
    // what of it is not made of the usual (thing.spl's `made`): which part, which of those (-1 all of them), and of what (Materials.h)
    static constexpr int MOST_MADE = 40;
    struct Made { int part = 0, which = -1, of = stuff::NONE; } made[MOST_MADE];
    int mades = 0;
    int of(int part, int which = -1) const {
        int all = stuff::NONE;
        for (int i = 0; i < mades; ++i) if (made[i].part == part) { if (made[i].which == which) return made[i].of; if (made[i].which < 0) all = made[i].of; }
        return all;
    }
    Roll roll;                       // what it plays by itself
    struct Worn { int what = 0, which = 0; float how = 0; };
    const Worn* worn = nullptr;      // how worn it is when a round begins (thing.spl's `wears`). wearing: another number when that has changed, or it was mended
    int wears = 0; uint32_t wearing = 0;
    // what was thrown and came to rest on it: where, about its middle; half as long and half as wide as it lies, and at what angle
    struct Rest { float x = 0, y = 0, z = 0, a = 1, b = 1, turn = 0, grams = 0; int one = -1; };
    Rest rests[MOST_THROWN];
    int rested = 0;
    int root = -1;                   // the gear that turns it, -1 for none; how far its rim goes for one step of that one's
    float ratio = 0, way = 1;
    // one of its own size and not its kind's (Synth.h): its case, w d h, and the loudspeaker beside it, which is where it sounds from
    bool sized = false;
    float w = 0, d = 0, h = 0;
    Bell bell;
    static constexpr float HORN[3] = { 34, 26, 48 }, TRAY = 70; // (TRAY: how high the loudspeaker is on its stand)
    float horn[3] = {};              // the middle of the loudspeaker's foot, about its own middle, and the way it looks
    float wide() const { return w > 0 ? w : kind->w; }
    float deep() const { return sized ? d : kind->d; }
    // how high the stand under a case is: its middle at 95 cm, a keyboard at the hands and a tall cabinet lower (tabletop.js, lift)
    float lift() const { return std::clamp(95 - h / 2, 40.f, 76.f); }
    float high() const { return sized ? std::max(lift() + h, TRAY + HORN[2]) : kind->h; }
    int solids() const { return sized ? 8 : kind->parts; } // (how many `each` says, without a wheel)
    float yaw = 0; // radians about the neck, independent of the feet
    const Bell& mouth() const { return sized ? bell : kind->bell; }
    int push = -1, pushes = 0;       // the thing its lever leans on, -1 for none, and which of that one's dials it moves
    static constexpr int KNOB = -2;  // (pushes: a knob of the rack that stands there, which the engine turns: World::knob)

    float steps() const { const Gear& g = kind->gear; return g.dial < 0 ? g.steps : dial[g.dial]; }
    float arm() const { return std::max(kind->gear.reach, rim()); } // how far out what stands at its rim is: a small wheel has a long arm
    float rim() const { return steps() * kind->gear.step * 0.15915494f; }

    // During a blow the instrument still asks for places in its own frame.
    bool original = false; // films made with the original frames and contact law
    Vec release;
    bool brassOnly() const { return !original && kind && !std::strcmp(kind->id, "trombone"); }
    const Pose* moving = nullptr;
    Vec direction(Vec dir) const { return moving ? along(inverse(moving->turn), dir) : dir; }
    // All rays through a turning screen share the same basis.
    mutable float angle = 0, c = 1, s = 0;
    void orient() const {
        if (angle == turn) return;
        angle = turn; c = s88m::cos(turn); s = s88m::sin(turn);
    }
    Vec local(Vec p) const {
        if (moving) return along(inverse(moving->turn), p - moving->at);
        orient();
        return { (p.x - x) * c + (p.y - y) * s, (p.y - y) * c - (p.x - x) * s, p.z };
    }
    Vec place(Vec p) const { // (and back: from its own centimetres to the table's)
        orient();
        if (moving) return point(*moving, p);
        return { x + p.x * c - p.y * s, y + p.x * s + p.y * c, p.z };
    }
    Contact touch(const Loose& q) const {
        Contact hit;
        const Vec p = local(q.at);
        each([&](const Solid& part, float out) { part.touch(p - Vec { out, 0, 0 }, q.r, hit); });
        if (hit.depth > 0) {
            orient();
            const Vec n = hit.normal;
            hit.normal = { n.x * c - n.y * s, n.x * s + n.y * c, n.z };
        }
        return hit;
    }
    // each of its solids, and how far out along its own x it stands
    template <class F> void each(F&& f) const {
        if (sized) {
            // the case on its two frames, and the loudspeaker on its foot and its pole
            const float up = lift(), leg = std::max(2.f, w / 2 - std::min(12.f, w * .15f)), foot = std::max(44.f, d * .9f);
            f(Solid(Solid::BOX, 0, 0, up, w, d, h), 0.f);
            for (float side : { -leg, leg }) {
                f(Solid(Solid::BOX, side, 0, 0, 4, foot, 4), 0.f);
                f(Solid(Solid::BOX, side, 0, 4, 4, 6, up - 4), 0.f);
            }
            f(Solid(Solid::CYLINDER, horn[0], horn[1], 0, 15, 3), 0.f);
            f(Solid(Solid::CYLINDER, horn[0], horn[1], 3, 2, TRAY - 3), 0.f);
            f(Solid(Solid::BOX, horn[0], horn[1], TRAY, HORN[0], HORN[1], HORN[2], horn[2]), 0.f);
            return;
        }
        if (w > kind->w) { // extra banks on a mixing desk
            const float side = (w - kind->w) * .5f;
            for (int i = 0; i < kind->parts; ++i) {
                Solid q = kind->solids[i];
                if (q.centre.x == 0) q.half.x += side;
                else q.centre.x += std::copysign(side, q.centre.x);
                f(q, 0.f);
            }
            return;
        }
        const Gear& g = kind->gear;
        const float r = g.step > 0 ? rim() : 0;
        for (int i = 0; i < kind->parts; ++i) f(kind->solids[i], i < 32 && (g.rim >> i & 1) ? arm() : 0.f);
        if (g.step > 0) f(Solid(Solid::CYLINDER, 0, 0, 0, std::max(0.5f, r - 0.15f), g.high), 0.f);
    }
};

// the song's loop of tape for this block, for the one thing that is its box (Tape.h): what the heads play, and what is led to it
struct Reel {
    const float *l = nullptr, *r = nullptr;
    float *inL = nullptr, *inR = nullptr;
    TapeWind* wind = nullptr;
    uint64_t first = 0;              // the block's first sample, counted from when the engine began
    float peak = 0;
};

struct Knock { int due = 0, to = -1; float how = 0; int deep = 0; };

// A radiator has one pattern. Each receiver has its own filter history. The
// ray is measured at the instrument, including the first leg of a reflection.
struct Radiation {
    static float clarity(const Put& p, Vec ray, float cm) {
        const Bell& m = p.mouth();
        if (m.wide <= 0 || cm <= m.r) return 1;
        Vec way = m.way;
        if (p.yaw != 0) {
            const float c = s88m::cos(p.yaw), s = s88m::sin(p.yaw);
            way = {way.x*c-way.y*s, way.x*s+way.y*c, way.z};
        }
        const Vec axis = p.place(way) - p.place({});
        const float c = std::clamp(dot(ray, axis) / cm, -0.9999f, 1.f);
        const float off = 2 * s88m::atan(std::sqrt((1 - c) / (1 + c))) * 57.29578f / m.wide;
        return 1 - (1 - s88m::exp2(-off * off)) * (1 - m.r * m.r / (cm * cm));
    }
    static float corner(const Bell& b, double sr) {
        return b.wide > 0 ? std::min(1.f, 34300 / (b.r * float(sr))) : 1.f;
    }
    float low = 0, clear = 1, target = 1, pole = 1;
    const Kind* kind = nullptr;
    Vec last {};
    float turn = 0;
    void aim(const Put& p, Vec ray, float cm, double sr) {
        // Geometry is usually static for many thousands of audio steps.
        if (kind == p.kind && turn == p.turn + p.yaw && last.x == ray.x && last.y == ray.y && last.z == ray.z) return;
        kind = p.kind; turn = p.turn + p.yaw; last = ray;
        target = clarity(p, ray, cm);
        pole = corner(p.mouth(), sr);
    }
    void reset() { clear = target; low = 0; }
    float filter(float v) {
        if (pole == 1) return v;
        clear += (target - clear) * 0.002f;
        low += pole * (v - low);
        if (std::fabs(low) < 1e-20f) low = 0;
        return low + clear * (v - low);
    }
};

// One delay line per source, shared by the room microphones, which hear the untied ones, and every listening thing.
struct Air {
    std::vector<float> line;
    float far[4] = {}, gain[4] = {};
    Radiation direct[4];
    uint64_t paths = 0;
    float targetFar[4] = {}, targetGain[4] = {};
    uint32_t quietAtStep = 0;
    uint32_t valid = 0, still = 0;   // how much of it is written, and for how long nothing was
    bool open = false, mic = false;  // no string leads from it to Way out, so the microphones hear it; and they have begun to

    float delay(float cm, double sr) const {
        return std::min(cm * float(sr / 34300), float(line.size() - STEP * 2));
    }
    // 30 cm off it is as loud as by a string. A microphone comes no nearer; an ear does, down to the size of what sounds
    static float level(float cm, float size = 30) { return 30 / std::max(size, cm); }
    // A path at rest has one interpolation fraction for the whole step.
    // Leave the first few samples and gliding paths to sample().
    bool fixed(uint32_t next, float delay_, float gain_, float corner, float clear,
               float& low, float* out, int n, bool settle) const {
        const uint32_t back = uint32_t(delay_);
        if (!back || back >= valid) return false;
        const uint32_t mask = uint32_t(line.size()-1);
        uint32_t pos = next-back;
        const float f = delay_-float(back);
        float old = line[(pos-1)&mask], y = low;
        for (int x=0; x<n; ++x) {
            const float now = line[pos++&mask];
            const float v = now*(1-f)+old*f;
            old = now;
            y += corner*(v-y);
            if (settle && std::fabs(y)<1e-20f) y=0;
            out[x] += gain_*(y+clear*(v-y));
        }
        low=y;
        return true;
    }
    // (x: so many samples after `next`, up to where it is written. The delay is not made shorter by them: it would be another number in the last digit wherever a run of samples begins)
    float sample(uint32_t next, float delay_, uint32_t x = 0) const {
        const uint32_t back = uint32_t(delay_), mask = uint32_t(line.size() - 1), has = std::min(mask, valid + x);
        if (back <= x || back > has) return 0;
        const float f = delay_ - float(back);
        return line[(next + x - back) & mask] * (1 - f)
            + (back < has ? line[(next + x - back - 1) & mask] * f : 0);
    }
};

// What one ear has of one source: how late, how loud, how much of its highs. They glide, so a thing that is carried past does not click
struct Ear {
    bool on = false;
    float far = 0, gain = 0, clear = 1, low = 0;
    float delay = 0, level = 0, clarity = 1;
};
struct ListeningPoint { Vec at; uint64_t paths = 0; };
constexpr int MOST_EARS = 4;      // places at which one thing may listen

class Rings;
class World {
public:
    Lyrics lyrics[MOST_THINGS];
    // ---- time
    double sr = 48000;
    float dt = float(STEP / 48000.);     // seconds a step takes
    long now = 0;                        // steps since the round began (or, with the song stopped, since it was)
    double pos16 = 0, inc16 = 0;         // the song's place at this step, and how far it goes in a sample. With the song
                                         // stopped it goes on by itself: what keeps to bars reads this
    bool running = false;                // the song is
    bool silent = false;                 // catching up: movement only, nobody is listening

    int span = STEP;                     // the samples this step is to last: fewer at the end of a round
    int past = 0;                        // the song came down in the middle of this step: so many of its samples are gone by
    bool unheard(int at) const { return silent || at < past; } // a blow at that sample is over, and nobody heard it
    int note = -1;                       // the last note struck on the track
    uint32_t keys[4] = {}, *down = keys; // the track's keys that are down, a bit each, and its three pedals
    float pedal = 0, soft = 0;
    bool sostenuto = false;
    int chosen = -1;                     // whose they are: the thing the notes go to
    float bend = 0, breath = -1;         // how many semitones the player bends the note, and how hard he blows, 0..1 (-1: as the thing has it)
    // a band (Band.h): each thing has a player of its own, and all of the above is his while it is that thing's turn
    struct Player {
        uint32_t keys[4] = {};
        float pedal = 0, soft = 0, bend = 0, breath = -1;
        bool sostenuto = false, on = false, was = false;
        int note = -1;
        bool mute = false;
        const float *l = nullptr, *r = nullptr; // what its track sounds like in this block, before anything is done to it (Synth.h / SingingBody.h)
        VoiceCues cues;                         // phones sounding in this block, with block-relative times
        bool held() const { return (keys[0] | keys[1] | keys[2] | keys[3]) != 0; }
    } player[MOST_THINGS + 1];           // (the last: nobody)
    bool band = false;
    float knob[MOST_THINGS] = {};        // how far rods have turned the knob of a rack that stands there, in hundredths of its way (Synth.h)
    int block = 0;                       // how far into the block this is
    // What is crushed plays no more: no key reaches it, and those that were down are let go.
    bool crushed(int i) const { return i >= 0 && bodies && bodies->level(i) >= CRUSHED; }
    void plays(int i, int note_, float how) { if (thing[i] && !crushed(i)) thing[i]->key(*this, note_, how); }
    uint32_t none[4] = {};
    void turn(int i) {
        self = i;
        if (!band) {
            if (limbed) { limbless(); chosen = whose; }
            if (!crushed(i)) { if (down == none) down = keys; held_(i); }
            else { std::fill_n(none, 4, 0u); down = none; }
            return;
        }
        Player& p = player[i < 0 ? MOST_THINGS : i];
        limbless(); down = p.keys; pedal = p.pedal; soft = p.soft; sostenuto = p.sostenuto; bend = p.bend; breath = p.breath; blown = false; note = p.note;
        chosen = p.on ? i : -1;
        if (crushed(i)) { std::fill_n(none, 4, 0u); down = none; } else held_(i);
    }
    void alone() { limbless(); blown = false; band = false; down = keys; bend = 0; breath = -1; } // one track again, and the thing it chose

    // ---- limbs: machines that push, pull or hold parts of a thing (Thing.h, Hold; Player.h). Their keys are the thing's as a track's are
    struct Limbs {
        uint32_t keys[4] = {}, stops[4] = {}; // what sounds, and where fingers lie
        uint32_t playing[4] = {}; // this machine's own fingers, on a single instrument
        int target = -1;
        Hold hold[LIMBS];
        long at[LIMBS] = { -9, -9, -9, -9, -9, -9, -9, -9, -9 }; // when it was last said
        bool any() const { return (keys[0] | keys[1] | keys[2] | keys[3]) != 0; }
    } limbs[MOST_THINGS];
    static constexpr int PRESSES = 2 * MOST_THINGS * 10; // ten fingers per player, up and down
    struct Press { int by = 0, slot = -1, note = 0; float how = 0; int when = 0; } presses[PRESSES]; // (in the order they were said. how 0: let go)
    int nPresses = 0, whose = -1;        // whose: the song's chosen thing
    // a finger of a machine's goes down on a thing's note, or comes up, so many samples into this step
    void press(int slot, int note_, float how, int when) { if (slot >= 0 && slot < things && note_ >= 0 && note_ < 128 && self >= 0 && self < things && nPresses < PRESSES) presses[nPresses++] = { self, slot, note_, std::clamp(how, 0.03f, 1.f), when }; }
    void lift(int slot, int note_, int when) { if (slot >= 0 && slot < things && note_ >= 0 && note_ < 128 && self >= 0 && self < things && nPresses < PRESSES) presses[nPresses++] = { self, slot, note_, 0, when }; }
    void hold(int slot, Limb part, float to, float how = 0, float press_ = 1) {
        if (slot < 0 || slot >= things) return;
        auto& l=limbs[slot];
        auto& h=l.hold[part];
        if (l.at[part]==now && part==PEDALS)
            h={std::max(h.to,to),std::max(h.how,how),std::max(h.press,press_)};
        else if (l.at[part]==now && part==SWEEP) h.to=float(int(h.to)|int(to));
        else h={to,how,press_};
        l.at[part]=now;
    }
    bool track(int slot) const { return band ? player[slot].on : whose==slot; }
    bool pressing=false; // distinguishes a limb from a direct keystroke
    bool holds(int slot, Limb part) const { return slot >= 0 && now - limbs[slot].at[part] <= 1 && now >= limbs[slot].at[part]; }
    bool held(Limb part, Hold& to) const { if (!holds(self, part)) return false; to = limbs[self].hold[part]; return true; }
    // those that are due are told to their things, `into` samples into the step. How many samples there are to the next one
    int limbsPress(int into_, int most) {
        int left = 0;
        for (int i = 0; i < nPresses; ++i) {
            const Press q = presses[i];
            if (q.when > into_) { most = std::min(most, q.when - into_); presses[left++] = q; continue; }
            Limbs& l = limbs[q.slot];
            const uint32_t bit = 1u << (q.note & 31);
            uint32_t& key_ = l.keys[q.note >> 5];
            Limbs& player_ = limbs[q.by];
            if (q.how <= 0) {
                if (player_.target != q.slot) continue;
                player_.playing[q.note >> 5] &= ~bit;
                key_ &= ~bit;
                for (const Limbs& other : limbs) if (other.target == q.slot) key_ |= other.playing[q.note >> 5] & bit;
                continue;
            }
            // Owners share a depressed piano key. Only its first owner
            // can send the hammer away. Each still owes its own release.
            const bool sharedKey=(key_ & bit) || (track(q.slot) &&
                ((band?player[q.slot].keys:keys)[q.note>>5] & bit));
            player_.target = q.slot;
            player_.playing[q.note >> 5] |= bit;
            key_ |= bit;
            const int was = self;
            turn(q.slot);
            pressing=true;
            if (thing[q.slot] && (!sharedKey || !put[q.slot].kind || std::strcmp(put[q.slot].kind->id,"piano")))
                plays(q.slot, q.note, q.how);
            pressing=false;
            turn(was);
        }
        nPresses = left;
        return most;
    }
    // the thing nearest to `near` that has such a part, no farther than `far`; where one takes hold of it, and how far that is
    int offers(Limb part, int note_, Vec near, float far, Vec& at, float& to) const {
        int best = -1;
        for (int i = 0; i < things; ++i) {
            Vec p; float q = 0;
            if (i == self || !thing[i] || !put[i].kind || !thing[i]->grip(*this, i, part, note_, p, q)) continue;
            const float d = std::hypot(p.x - near.x, p.y - near.y);
            if (d < far) { far = d; best = i; at = p; to = q; }
        }
        return best;
    }
    int key = 0; uint32_t scale = 0xAB5; // the song's key and scale, for easy resting places
    uint32_t seed = 1;
    float cloth = 0;                     // 1: a cloth is on the table, and no knock goes through it

    // ---- who is there
    int things = 0;
    Put put[MOST_THINGS];
    int screens[MOST_THINGS] {}, screenCount = 0;
    // Geometry revision shared by direct, stand, body and image paths.
    uint64_t paths = 1;
    // Clip the segment to the padded slab, including rays parallel to its face.
    // Fade over the last 5 cm at each edge to avoid a click as a ray clears it.
    float pass(Vec from, Vec to) const {
        float g = 1;
        for (int i=0; i<screenCount; ++i) {
            const Put& p = put[screens[i]];
            const Vec a = p.local(from), b = p.local(to);
            const Vec d = b-a;
            float lo=0, hi=1;
            const auto clip = [&](float start, float delta, float radius) {
                if (delta == 0) return std::fabs(start) <= radius;
                const float t=(-radius-start)/delta, u=(radius-start)/delta;
                lo=std::max(lo,std::min(t,u)); hi=std::min(hi,std::max(t,u));
                return lo<hi;
            };
            if (!clip(a.x,d.x,4) || !clip(a.y,d.y,55) || !clip(a.z-83,d.z,77)) continue;
            const Vec at = a+d*((lo+hi)*.5f);
            const float edge = std::min({55-std::fabs(at.y), at.z-6, 160-at.z, 5*(4-std::fabs(at.x))});
            g *= 1 - .0095f*p.dial[dials::baffle::LOSS]*std::clamp(edge*.2f,0.f,1.f);
        }
        return g;
    }
    Loose loose[MOST_LOOSE];

    // whose turn it is, and in play() how far into the step's 16 samples the sound has got
    int self = 0, into = 0;
    // how far each gear's rim goes by in this step, in steps: from where to where
    struct Rim { double from = 0, to = 0; } rim[MOST_THINGS];
    const Put& me() const { return put[self]; }
    float dial(int k) const { return put[self].dial[k]; }

    // the note so many degrees up the song's scale from its key, 0 the key itself, in this octave
    float degree(int d, int octave) const {
        int many = 0, list[12];
        for (int i = 0; i < 12; ++i) if (scale >> i & 1) list[many++] = i;
        if (!many) list[many++] = 0;
        const int up = d >= 0 ? d / many : -((many - 1 - d) / many);
        return float(12 * (octave + 1 + up) + key + list[d - up * many]);
    }
    // the k-th of a set of notes that a maker tuned: 0 the whole scale, 1 five notes of it, 2 a chord. From this degree (1 the key)
    float tuned(int k, int how, int from, int octave) const {
        static constexpr int FIVE[] = { 0, 1, 2, 4, 5 }, CHORD[] = { 0, 2, 4 };
        int many = 0;
        for (int i = 0; i < 12; ++i) many += scale >> i & 1;
        const int d = many < 7 || how == 0 ? k : how == 1 ? FIVE[k % 5] + many * (k / 5) : CHORD[k % 3] + many * (k / 3);
        return degree(from - 1 + d, octave);
    }
    static double hertz(float note) { return 440 * std::pow(2.0, (double(note) - 69) / 12); }

    // the same number for the same place in the same song, whoever asks and whenever. 0..1
    float dice(uint32_t n) const { return some(seed * 7919u + uint32_t(self) * 104729u + n); }
    static float some(uint32_t x) {
        x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu; x ^= x >> 16;
        return float(x >> 8) * (1.f / 16777216.f);
    }
    // what dies away comes to an end: not to numbers so small that they never do, and cost ten times as much on the way
    bool ends(int n) const { return into + n >= span; }      // in play(): does this run of samples end where the step does. What is let go or rounded off, is so there and nowhere else: a run ends where a block does, too
    static void settle(float& x) { if (std::fabs(x) < 1e-7f) x = 0; }
    // -1..1, going smoothly from one of its places to the next
    float drift(uint32_t what, double t) const {
        const double f = std::floor(t);
        const float a = dice(what + uint32_t(int64_t(f) & 0xffff)), b = dice(what + uint32_t((int64_t(f) + 1) & 0xffff));
        const float u = float(t - f), w = u * u * (3 - 2 * u);
        return (a + (b - a) * w) * 2 - 1;
    }

    // ---- air: the wind at a place, from everything that blows, less what stands between. for_: whose own body does not
    //      shelter it. Slow eddies come off whatever stands in it, seen by whoever asks through drift()
    Vec wind(Vec p, int for_ = -1) {
        const int was = self;
        Vec sum;
        for (int i = 0; i < things; ++i) {
            if (!thing[i] || i == for_) continue;
            self = i;
            Vec w = thing[i]->blows(*this, { p.x - put[i].x, p.y - put[i].y, p.z });
            if (dot(w, w) < 1) continue;
            float open = 1;
            for (int j = 0; j < things; ++j) if (j != i && j != for_ && put[j].kind) open *= 1 - 0.8f * covers(i, p, j);
            sum = sum + w * open;
        }
        self = was;
        return sum;
    }

    // ---- air: the sound at a place on the table, from all that sounds but whoever asks. In play() only, and in every play() or in none.
    // What is tied is heard too; not what a string leads to whoever asks, which it has already, nor what its own string plays.
    // gives: the most of what it hears that it gives back, 1 all of it. What listens and is heard by others that listen is let through so far that
    // a trip round any ring of them, however they stand and are set, comes back at three quarters at the most: it dies.
    // A step at least for the sound to arrive, so it is the same whoever plays first, however the host splits the step.
    std::array<float, STEP> heard(Vec p, float gives = 0.25f, bool placed = false) {
        std::array<float, STEP> out {};
        if (silent || self < 0 || (bodies && bodies->waiting(self)) || asked[self] >= MOST_EARS) return out;
        if (!placed && flying()) p = carriedPoint(me().local(p));
        auto& point = listener[self][asked[self]];
        const bool moved = point.paths != paths || point.at.x != p.x || point.at.y != p.y || point.at.z != p.z;
        point = {p,paths};
        Ear* ear = ears[self][asked[self]++];
        hears |= tabletop::some(self);
        float round = 0;
        const bool moving = bodies && bodies->movingSlots();
        for (int i = 0; i < things; ++i) {
            const Air& a = air[i];
            Ear& e = ear[i];
            if (i == self || (led[i] >> self & 1) || !a.valid || (moving ? a.quietAtStep : a.still) > sr*.27+512) {
                e.on = false; e.level = 0; continue;
            }
            if (moved || !e.on) {
                const Vec from = source(i), way = p-from;
                const float cm = length(way);
                e.delay = std::max(float(STEP), a.delay(cm, sr));
                e.level = Air::level(cm,size(i))*pass(from,p);
                if (bodies && (bodies->foot(self).on == i || bodies->foot(i).on == self))
                    e.level = std::max(e.level, .6f);
                e.clarity = Radiation::clarity(put[i], ray(i, way), cm);
            }
            if (hearing >> i & 1) round += e.level;
        }
        const float most = 0.75f / std::max(0.01f, gives), less = round > most ? most / round : 1.f;
        for (int i = 0; i < things; ++i) {
            Ear& e = ear[i];
            if (!(e.level > 0)) continue;
            const Air& a = air[i];
            const float far = e.delay, gain = e.level * ((hearing >> i & 1) ? less : 1), clear = e.clarity;
            const uint32_t still = moving ? a.quietAtStep : a.still;
            if (!e.on || still > uint32_t(std::max(e.far, far)) + 512) {
                e.on = true; e.far = far; e.gain = gain; e.clear = clear; e.low = 0;
            }
            if (still > uint32_t(far) + 512) continue;
            const float corner = Radiation::corner(put[i].mouth(), sr); // (what is longer than round the mouth goes round it)
            if (e.far==far && e.gain==gain && e.clear==clear &&
                a.fixed(next, far, gain, corner, clear, e.low, out.data(), samples, false)) {
                if (std::fabs(e.low)<1e-20f) e.low=0;
                continue;
            }
            for (int x = 0; x < samples; ++x) {
                e.far += std::clamp((far - e.far) * 0.002f, -0.05f, 0.05f);
                e.gain += (gain - e.gain) * 0.002f;
                e.clear += (clear - e.clear) * 0.002f;
                const float v = a.sample(next, e.far, uint32_t(x));
                e.low += corner * (v - e.low);
                out[x] += e.gain * (e.low + e.clear * (v - e.low));
            }
            if (std::fabs(e.low) < 1e-20f) e.low = 0; // (no sooner: a run of samples is cut where a block ends)
        }
        return out;
    }

    // ---- wood: a blow on the table where the thing stands. The rest feel it, later and less the farther off they are,
    //      and each time it is passed on it is halved. Three times is the end of it
    void knock(float how, int passed = 0) { knockAt(me().x, me().y, how, self, passed); }
    void knockAt(float x, float y, float how, int from, int passed = 0, bool heard = true, float push = -1) { // push: how hard, g cm a second. Without it, as `how` goes.
        //  heard: the table sounds of it here (what a body does to the table, Rings.h has)
        how = std::min(how, 1.f) * (1 - cloth) * (passed ? 0.5f : 1.f);
        if (passed >= 3 || how < 0.004f) return;
        if (heard) thump += how;
        if (const float v = std::min(100.f, (push >= 0 ? push * (1 - cloth) : how * 60000) / Bodies::BOARD); v > jolt) { jolt = v; joltAt = { x, y, 0 }; }
        for (int i = 0; i < things; ++i) {
            if (i == from || !thing[i] || (bodies && (bodies->waiting(i) || bodies->flying(i)))) continue;
            const float d = std::sqrt((put[i].x - x) * (put[i].x - x) + (put[i].y - y) * (put[i].y - y));
            const float felt = how * s88m::exp(-d / 70);
            if (felt < 0.004f || nKnocks >= MOST_KNOCKS) continue;
            knocks[nKnocks++] = { 1 + int(d / 60000 / dt), i, felt, passed + 1 }; // (600 m a second)
        }
    }
    int deep = 0;                        // how often the knock now being told of was passed on: knock(how, w.deep)

    // ---- water: so many grams of it, come down at a place on the table. Whatever stands there gets it, and not what pours.
    //      false if it only wets the table
    bool pour(float x, float y, float grams) {
        if (!(grams > 0) || !std::isfinite(grams)) return false;
        float top = -1;
        int at = -1;
        for (int i = 0; i < things; ++i) {
            const Kind* k = put[i].kind;
            if (i == self || !k) continue;
            const Vec p = put[i].local({ x, y, 0 });
            put[i].each([&](const Solid& part, float out) {
                const float h = part.roof(p - Vec { out, 0, 0 });
                if (h > top) { top = h; at = i; }
            });
        }
        if (at < 0) return false;
        const int was = self;
        self = at;
        if (thing[at]) thing[at]->wetted(*this, grams);
        self = was;
        return true;
    }

    // ---- a blow (Blow): whose highest roof is under it, or, when it goes along the table, whose side it meets
    int under(Vec p, bool along = false) const {
        int at = -1;
        float top = -1;
        Loose q; q.at = p; q.r = 1.5f;
        for (int i = 0; i < things; ++i) {
            if (i == self || !put[i].kind) continue;
            if (along) { const float d = put[i].touch(q).depth; if (d > 0 && d > top) { top = d; at = i; } continue; }
            const Vec l = put[i].local({ p.x, p.y, 0 });
            put[i].each([&](const Solid& part, float out) {
                const float h = part.roof(l - Vec { out, 0, 0 });
                if (h > top) { top = h; at = i; }
            });
        }
        return !along && top < p.z ? -1 : at; // (it does not reach down so far)
    }
    // ---- what a line meets first: from there, that way (of length 1), so far at the most. Things are asked as they stand by now (Thing::face),
    //      and those that do not say, by their solids. only: that one and no other. Nothing met: Met::on is false
    Met meet(Vec from, Vec way, float far, int only = -1) const {
        Met best;
        float near = 1e9f;
        for (int i = 0; i < things; ++i) {
            if (!put[i].kind || (bodies && bodies->waiting(i)) || (only >= 0 ? i != only : i == self)) continue;
            Met m;
            if (bodies && bodies->flying(i)) {
                const Pose at = bodies->stood(*this, i);
                const Turn back = inverse(at.turn);
                const Vec origin = put[i].place(along(back, from - at.at));
                const Turn to = after(about({ 0, 0, 1 }, put[i].turn), back);
                const Vec ray = along(to, way);
                if (!thing[i]->face(*this, i, origin, ray, far, m)) m = solid(i, origin, ray, far);
                if (m.on) {
                    m.at = point(at, put[i].local(m.at));
                    m.normal = along(inverse(to), m.normal);
                }
            } else if (!thing[i] || !thing[i]->face(*this, i, from, way, far, m)) m = solid(i, from, way, far);
            if (!m.on) continue;
            const float d = dot(m.at - from, way);
            if (d < near) { near = d; best = m; best.slot = i; }
        }
        return best;
    }
    // the same of a blow: from above, whatever is under where it comes from; along the table, whatever is in its way
    Met meet(const Blow& b, int only = -1) const {
        if (std::fabs(b.way.z) < 0.7f) return meet(b.at, b.way, b.reach, only);
        const float top = std::min(b.high, 400.f);
        return meet({ b.at.x, b.at.y, top }, { 0, 0, -1 }, top - b.at.z, only);
    }
    Met solid(int i, Vec from, Vec way, float far) const {
        Met m;
        const Put& p = put[i];
        if (way.z < -0.7f) { // (down: the highest roof that is not over where it begins)
            const Vec l = p.local({ from.x, from.y, 0 });
            int k = 0; float top = from.z - far - 1e-3f;
            p.each([&](const Solid& part, float out) {
                const float h = part.roof(l - Vec { out, 0, 0 });
                if (h >= 0 && h > top && h <= from.z) { top = h; m.on = true; m.solid = k; m.at = { from.x, from.y, h }; }
                ++k;
            });
            if (!m.on) return m;
            Loose q; q.at = { m.at.x, m.at.y, m.at.z + 0.05f }; q.r = 0.1f;
            if (const Contact c = p.touch(q); c.depth > 0 && c.normal.z > 0) m.normal = c.normal;
            return m;
        }
        Loose q; q.r = 1.5f;
        for (float d = 0; d <= far + 1e-3f; d += 1.25f) {
            q.at = from + way * d;
            float depth = 0; int k = 0;
            const Vec l = p.local(q.at);
            p.each([&](const Solid& part, float out) { Contact c; part.touch(l - Vec { out, 0, 0 }, q.r, c); if (c.depth > depth) { depth = c.depth; m.solid = k; } ++k; });
            const Contact c = p.touch(q);
            if (!(c.depth > 0)) continue;
            m.on = true; m.normal = c.normal; m.at = q.at - c.normal * (q.r - c.depth);
            return m;
        }
        return m;
    }

    // the tuning pins near a place, of whatever has any there: how many
    int pins(Vec near, float far, Pin* to, int most) const {
        for (int i = 0; i < things; ++i) if (i != self && put[i].kind && thing[i]) if (const int n = thing[i]->pins(*this, i, near, far, to, most)) return n;
        return 0;
    }
    // how high what stands there is, 0 for the table
    float roof(Vec p) const {
        const int i = under({ p.x, p.y, 0 });
        float top = 0;
        if (i >= 0) { const Vec l = put[i].local({ p.x, p.y, 0 }); put[i].each([&](const Solid& part, float out) { top = std::max(top, part.roof(l - Vec { out, 0, 0 })); }); }
        return top;
    }
    float nerves=0;
    Some awake=0;
    Nerves players[MOST_THINGS+1]{};
    const Nerves& reflex() const { return players[self<0 ? MOST_THINGS : self]; }

    // Only a swaying player borrows the pitch of a neighbour.
    float driftTo(int note_) const {
        const auto& r=reflex();
        if (r.wine == 0 || r.unsteady == 0) return 0;
        float best=180*180, interval=-1.5f;
        for (int i=0;i<things;++i) {
            if (i==self || !player[i].held() || player[i].mute) continue;
            const float x=put[i].x-put[self].x, y=put[i].y-put[self].y;
            if (x*x+y*y<best) {
                best=x*x+y*y;
                interval=std::remainder(float(player[i].note-note_),12.f);
            }
        }
        return interval*r.wine*r.unsteady;
    }
    void alarm(int at, const Blow& b) {
        const float e=b.joules();
        if (!(e>.006f) || !std::isfinite(e) || b.with==WRENCH) return;
        // A stick playing its drum must not startle the band.
        if (self>=0 && self<things && thing[self] &&
            (thing[self]->playing()==at || thing[at]->playing()==self)) return;
        const Vec point=b.met.on ? b.met.at : b.at;
        if (!std::isfinite(point.x+point.y+point.z)) return;
        const float bar=inc16>0 ? std::clamp(float(16/(sr*inc16)),.6f,5.f) : 2.f;
        const int held=thing[at]->playing();
        for (int i=0;i<things;++i) if (thing[i] && !(bodies && (bodies->waiting(i) || bodies->flying(i)))) {
            const Vec p=put[i].local(point);
            const bool direct=i==at || thing[i]->playing()==at || held==i;
            const float near=direct ? 1.f : .44f*Nerves::unit(1-std::sqrt(p.x*p.x+p.y*p.y)/185);
            if (near == 0) continue;
            const float force=nerves*near*Nerves::startle(e,1.2f);
            const float u=dice(b.n+uint32_t(now)*73u+7919u*i);
            const float side=std::fabs(p.y)>1 ? std::copysign(1.f,p.y) : (u>.5f?1.f:-1.f);
            if (players[i].hit(force,side,u,Nerves::unit(3*nerves-2),bar))
                awake|=tabletop::some(i);
        }
    }
    void recover() {
        for (int i=0;i<things;++i) if (awake & tabletop::some(i)) {
            auto& n=players[i];
            if (!n.step(dt)) awake &= ~tabletop::some(i);
            else n.slip(rim[i].from,rim[i].to,dt);
        }
    }

    // The slot hit, or -1 for the table or the air. Both sides get the contact.
    int blow(Blow b, int slot = -2, Met* found = nullptr) { // slot: what it met, where that is known
        b.from = self;
        const bool along = std::fabs(b.way.z) < 0.7f;
        if (!b.met.on && slot != -1) {
            if (slot == -2) b.met = meet(b);
            else { b.met = meet(b.at - b.way * 6, b.way, 12, slot); if (!b.met.on) { b.met.on = true; b.met.slot = slot; b.met.at = b.at; b.met.normal = b.way * -1.f; } }
        }
        const int at = slot > -2 ? slot : b.met.slot;
        if (slot == -2 && along && at >= 0) b.at = b.met.at; // (what goes along the table goes on until it meets something)
        if (found) *found = b.met;
        const int was = self, deep_ = deep;
        if (at < 0 && !along && b.with != WRENCH && b.at.z < 1.5f && !unheard(int(b.when))) floor = { b.at, b.pushes() / 1.3f * 1e-5f, stuff::meets(b.with == FELT ? stuff::HAMMER_FELT : b.with == RUBBER ? stuff::RUBBER : b.with == WOOD ? stuff::BEECH : b.with == BRASS ? stuff::BRASS : stuff::SPRING_STEEL, stuff::MAPLE), b.n + uint32_t(now), int(b.when) };
        if (at < 0 || !thing[at]) { if (!along && b.at.z < 1.5f) knockAt(b.at.x, b.at.y, std::min(1.f, b.pushes() / 78000), self); return at; }
        if (bodies && bodies->waiting(at)) return -1;
        if (b.with != WRENCH && !unheard(int(b.when)) && b.grams >= 1000.f && b.pushes() * 1e-5f >= 2.f) heavy = true;
        if (nerves != 0) alarm(at,b);
        self = at;
        Pose pose;
        if (bodies && bodies->flying(at)) {
            pose = bodies->stood(*this, at);
            put[at].moving = &pose;
        }
        if (!thing[at]->struck(*this, b)) {
            if (b.with != WRENCH) {
                Loose q; // (as if so much had fallen there. Not so small that it could fall in)
                q.on = 1; q.from = was; q.at = b.at; q.r = std::max(1.4f, b.wide * 0.5f); q.grams = std::min(b.grams, 60.f); q.v = b.way * b.speed;
                if (!along) q.at.z = std::max(b.at.z, b.met.on ? b.met.at.z : 0.f) + q.r * 0.5f;
                thing[at]->meets(*this, q);
                thing[at]->knocked(*this, std::min(1.f, b.pushes() / 195000));
            }
        }
        put[at].moving = nullptr;
        self = was; deep = deep_;
        return at;
    }
    // where what stands at `near` is hit for a note: the place for it that is nearest. false: nothing there, or it has no notes
    bool spot(int note_, Vec near, Vec& at) const {
        const int i = under({ near.x, near.y, 0 });
        at = near;
        return i >= 0 && thing[i] && thing[i]->spot(*this, i, note_, at);
    }

    // ---- the bodies of whoever's turn it is, and everyone else's (Bodies.h). A thing puts its own there in begin()
    Bodies* bodies = nullptr;
    const int* laid = nullptr;
    int restingBody(const Put::Rest& r) const {
        return laid && unsigned(r.one) < MOST_THROWN ? laid[r.one] : -1;
    }
    // a ball, a bead or a marble that is given away: from then on it is the table's. late: samples into the step. False where sixteen are already loose
    bool letGo(const Loose& b, float late = 0) {
        if (!bodies) return false;
        for (Loose& q : loose) if (!q.on) {
            const int n = bodies->ball(*this, b.r, b.grams, b.of, b.at, b.v, b.spin, late);
            if (n < 0) return false;
            bodies->leaves(n); bodies->drags(n, b.drag, b.bounce, b.kind);
            q = b; q.on = 1; q.from = self; q.still = 0; q.body = n;
            return true;
        }
        return false;
    }
    // and takes back the one it let go
    bool takeBack(Loose& b) {
        for (Loose& q : loose) if (q.on && q.from == self) { b = q; q.on = 0; bodies->take(q.body); return true; }
        return false;
    }

    // ---- a hit that can be printed as a note
    // when: samples into this step
    void hit(int note_, float how, float when = 0) {
        if (silent || nHits >= MOST_HITS) return;
        hits[nHits++] = { self, note_, std::clamp(how, 0.f, 1.f), pos16 + double(when) * inc16 };
    }

    // ---- the table's own, below here
    bool strikes(const Strike& s, const Moving& m);                                 // what was struck is told of it: true if it says itself how that sounds
    void sounds(const Strike& s, const Moving& m, bool mine, bool its) const;       // and what nobody has spoken for is heard by what it is (Rings.h)
    Rings* rings = nullptr;
    float jolt = 0; Vec joltAt;      // how fast the board goes where it had the hardest knock of this step, cm a second: what lies loose near it hops
    bool heavy = false;              // a heavy structural collision occurred in this step (independent of floor volume)
    Air air[MOST_THINGS];
    ListeningPoint listener[MOST_THINGS][MOST_EARS];
    Ear ears[MOST_THINGS][MOST_EARS][MOST_THINGS];
    uint8_t asked[MOST_THINGS] = {}; // how many places each has listened at by now, in these samples
    Some hears = 0, hearing = 0; // who has listened in these samples, and who did in the last
    int inputs[MOST_THINGS] = {}; // number of electrical leads into a body
    Some led[MOST_THINGS] = {};  // who has each by a string already, or leads to it: a bit each
    uint32_t next = 0;
    int samples = 0;
    // how large what sounds is: nearer than that it grows no louder
    float size(int i) const {
        const Put& p = put[i];
        return std::clamp(p.mouth().on ? p.mouth().r : 0.5f * std::min(p.wide(), p.deep()), 3.f, 30.f);
    }
    // Looking up a launched pose does not need a physics arena on
    // tables that have no flings or loose bodies of their own.
    bool flying() const { return bodies && bodies->flying(self); }
    Vec carriedPoint(Vec p) const { return point(bodies->stood(*this, self), p); }
    // Radiation measures a ray against the direction on the stand.
    Vec ray(int i, Vec way) const {
        if (!bodies || !bodies->hangs(i)) return way;
        const Vec local = along(inverse(bodies->stood(*this, i).turn), way);
        return put[i].place(local) - put[i].place({});
    }
    Vec patch(int i, Vec at) const {
        const Put& p = put[i];
        if (bodies && bodies->hangs(i)) return point(bodies->stood(*this, i), at);
        if (bodies && bodies->waiting(i)) return p.release + (p.place(at) - p.place({}));
        return p.place(at);
    }
    Vec source(int i) const {
        const Put& p = put[i];
        if (p.mouth().on) return patch(i, p.mouth().at);
        if (bodies && (bodies->hangs(i) || bodies->waiting(i)))
            return patch(i, {0, 0, p.high() * .6f});
        const float out = p.kind->gear.rim ? p.arm() + (p.kind->gear.pins ? 8.f : 3.5f) : 0.f; // (what a wheel's hammer strikes stands beyond its rim)
        return p.place({out, 0, p.kind->h * 0.6f});
    }
    const Reel* reel = nullptr;      // null where the song has no tape, or nobody is listening
    int reelAt = 0;                  // how far into the block this is
    void toTape(Vec wind_, float shake) { if (reel && !silent) reel->wind->put(reel->first + uint64_t(reelAt), wind_.x, wind_.y, shake); }
    static constexpr int MOST_KNOCKS = 64, MOST_HITS = 32;
    struct Hit { int thing, note; float how; double pos16; } hits[MOST_HITS];
    Knock knocks[MOST_KNOCKS];
    int nKnocks = 0, nHits = 0;
    float thump = 0;
    struct Floor { Vec at {}; float ns = 0, hard = 0; uint32_t n = 0; int when = 0; } floor; // what has just come down on the boards, newton seconds: for the ear
    Thing* thing[MOST_THINGS] = {};

private:
    // the keys of the thing whose turn it is: a player's and a machine's
    uint32_t both[4] = {}, were[4] = {};
    bool limbed = false, shared = false;
    void held_(int i) {
        if (holds(i, MOUTH)) { if (!blown) mouth = breath; blown = true; breath = limbs[i].hold[MOUTH].to; } // (a machine's bellows)
        else if (blown) { breath = mouth; blown = false; }
        if (i < 0 || !limbs[i].any()) return;
        shared = chosen == i; limbed = true;
        for (int k = 0; k < 4; ++k) were[k] = both[k] = (shared ? down[k] : 0) | limbs[i].keys[k];
        own = down; mine = i; down = both; chosen = i;
    }
    void limbless() { // (a key that the thing itself has marked as down is the player's)
        if (limbed && shared) for (int k = 0; k < 4; ++k) own[k] |= both[k] & ~were[k];
        if (limbed) down = own;
        limbed = false;
    }
    uint32_t* own = keys; int mine = 0;
    float mouth = -1; bool blown = false;
    // how much of the way from thing i to p goes through thing j: 0 none, 1 through its middle
    float covers(int i, Vec p, int j) const {
        const Put &a = put[i], &b = put[j];
        if (p.z > b.high() + 6) return 0;
        const float r = 0.5f * std::min(b.wide(), b.deep()), dx = p.x - a.x, dy = p.y - a.y, l2 = dx * dx + dy * dy;
        if (l2 < 1) return 0;
        const float f = ((b.x - a.x) * dx + (b.y - a.y) * dy) / l2;
        if (f <= 0.02f || f >= 0.98f) return 0;
        const float ox = a.x + f * dx - b.x, oy = a.y + f * dy - b.y;
        return std::clamp(1.5f - std::sqrt(ox * ox + oy * oy) / std::max(1.f, r), 0.f, 1.f);
    }
};

} // namespace tabletop
} // namespace s88
