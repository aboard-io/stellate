// THE BODIES OF THE TABLE (docs/PHYSICS.md): all that moves, falls, rolls, hangs and meets, in one physics engine behind this header.
// A thing says in thing.spl what bodies it is made of (a Form: its solids, and what they are made of), puts them there when a round begins,
// and is told of every blow (Thing::met). It never reckons a fall, a bounce or a blow itself.
//
//   steps     500 a second on the engine's clock, whatever the sample rate, and each is taken two or three milliseconds before it is heard.
//             So a blow is known to its own sample (Strike::when), and a machine can aim for a beat (reaches, sends)
//   the same  to the last bit, in the browser, in the plug-ins and in a render. All of it lies in one stretch of memory, taken before
//             anything sounds. A picture of that stretch is a place in the song to come back to (keep, back)
//   rest      what lies still costs nothing, and wakes when something touches it
// Centimetres, grams, seconds, z up. A push (an impulse) is in gram centimetres a second: 100000 are a newton second.
#pragma once
#include "Matter.h"
#include "Solid.h"
#include <atomic>
#include <cstring>
#include <memory>
#include <vector>

namespace s88 {
namespace tabletop {

class World;
struct Put;

struct Turn { float x = 0, y = 0, z = 0, w = 1; };           // which way a body lies: a quaternion
inline Vec cross(Vec a, Vec b) { return { a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x }; }
inline Vec along(Turn q, Vec v) { const Vec u { q.x, q.y, q.z }, t = cross(u, v) * 2; return v + t * q.w + cross(u, t); }
inline Turn after(Turn a, Turn b) { return { a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y, a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x, a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w, a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z }; } // (b first, then a)
inline Turn about(Vec axis, float angle) { const float s = s88m::sin(angle * 0.5f); return { axis.x * s, axis.y * s, axis.z * s, s88m::cos(angle * 0.5f) }; } // (axis: of length 1)
struct Pose { Vec at; Turn turn; };
inline Turn inverse(Turn t) { return { -t.x, -t.y, -t.z, t.w }; }
inline Vec point(Pose p, Vec x) { return p.at + along(p.turn, x); }
inline Pose carried(Pose p, Pose q) { return { point(p, q.at), after(p.turn, q.turn) }; }

struct Part { Solid solid; Of of; };
struct Bolt { Vec at; float force, moment; };                 // what a form hangs from: screws, a plate, a hinge (no moment). What it stands, dyn and dyn cm
// one body, as thing.spl's `body` says. Its own middle is 0 0 0. What `breaks` has a grain (0 x, 1 y, 2 z; -1: it does not break) and holds (Bonds.h).
// solids: it is a piece of the thing itself, those of its solids, until it comes off. stands: and the thing stands on it
struct Form { const char* name; const Part* part; int parts; int grain = -1; const Bolt* hold = nullptr; int holds = 0; uint64_t solids = 0; bool stands = false;
    bool members() const { return std::strncmp(name, "wreck", 5) == 0; }
    bool holder() const { return !std::strcmp(name, "holder"); }
    bool bundled() const { return solids && !holds && !members() && !holder() && parts > 1; }
};
inline bool hasHolder(const Kind& k) { return k.forms && k.form[k.forms - 1].holder(); }
enum class Held : uint8_t { STILL, LED, FREE };                // it stays where it is put; it goes where it is led, whatever is in its way; it goes as it is pushed

constexpr int MOST_BODIES = 128;    // on one table, over the solids of the things that stand there
constexpr int MOST_JOINTS = 96;
constexpr int MOST_SHAPES = 2048;  // that all of it is made of, and what stands there: what does not fit is not put there (docs/PHYSICS.md, "What it may use")
inline bool fine(Vec v) { return std::isfinite(v.x + v.y + v.z); }
inline bool fine(Turn q) { return std::isfinite(q.x + q.y + q.z + q.w); }

// what a machine hits with: the instrument is told of the blow in these words (Thing::struck), and the engine says how hard, how fast, where and when
struct Head { bool on = false; float sharp = 0, wide = 1, lies = 0; int with = 0; uint32_t n = 0; double last[3] = { -1, -1, -1 }; int on_[3] = { -1, -1, -1 }; }; // (Blow has what each of them means)

// what a body is doing now
struct Moving {
    bool on = false, awake = false, alone = false, faces = false; // alone: one ball, which is reckoned finer than the rest. faces: Bodies::faces
    Held held = Held::FREE;
    int slot = -1, form = -1, kind = 0;                       // whose; which of its forms, for the picture
    Pose is;
    Vec v, spin;
    float arm = 0;                                            // how long the arm is that it sits on
    float grams = 0, r = 0, drag = 0, rolled = 0, lost = 0;   // r: a ball's, else 0. drag: how much the wind has of it
    const Form* like = nullptr;
    float big = 1;                                            // so much larger than its form says
    bool supported = false;
    float rim = 0, travel = 0; // rolling radius and distance to the next rim strike
    unsigned scheduled = 0; // order in the song, 0 for live throws and saved objects
    bool flung = false;                                       // somebody threw it (Thrown.h): `form` says which of those it is
    bool tile = false; int part = 0;                          // Bodies::tile, and in whose surface
    uint32_t parts = ~0u;                                     // which of its form's parts are there
    bool piece = false;                                       // it broke off, and goes about
    const Solid* frame = nullptr;
    uint64_t intact = 0;
    bool launched = false, joined = false, collapsed = false;
    bool whole = false;                                       // it is the thing itself, that has lost what it stood on
    float frail = 1;                                          // so much sooner than its stuff says does it break
    Head head;
};

// one body of a thing that is broken, for the song: everything in the thing's own place. free: it lies about, and `at` says where
constexpr int MOST_PIECES = 96;    // that lie or fly about on one table, those the song puts there among them: past that nothing more comes off
constexpr int FEW = 12;            // of those are kept for what is large: keys and hammers may not take a leg's place
constexpr int MOST_WOUNDS = MOST_PIECES + 24; // broken forms that are remembered: a piece may break again, and so may what still stands
constexpr int MOST_SHARDS = MOST_WOUNDS + MOST_PIECES + 24; // that a song has of all its things together
struct Shard { int slot = -1, form = -1; uint32_t parts = 0; uint64_t bonds = 0; bool free = false; Pose at; float grams = 0, peak = 0, ground = 0; }; // (form -1: the thing itself, that has lost those solids, `bonds`, and hangs so)

// Two that met. As whoever is told sees it: `body` is its own (or, where one of its solids was hit, `other` is)
struct Strike {
    int body = -1, other = -1;        // the bodies. other: -1 where it is the solids of what stands in `slot`, or the table itself (slot -1)
    int slot = -1, part = 0, on = 0;  // whose the other is; which part of the body, and which of the other
    Of of = Of::OAK, stuff = Of::OAK; // what those are made of: the body's, the other's
    Vec at, normal;                   // where, and which way the other's surface looks there
    Vec from, v;                      // where the body's middle was at that moment, and how fast it came
    float speed = 0, push = 0;        // how fast they closed, cm a second; how hard it was, gram cm a second
    float back = 0;                   // the share of that speed with which they part again
    float grams = 0, secs = 0, r = 0; // how much was behind it; how long it lasted; how round it is where it touched
    float wide = 0;                   // how far apart the places are at which it touches, cm
    float when = 0;                   // samples into the step
    float ago = 0;                    // seconds: how far the engine is ahead of it by now
    bool rub = false;                 // one bump of what slides or rolls: only to be heard
};

class Bodies {
public:
    static constexpr double DT = 0.002;
    static constexpr float G = 981;
    static constexpr float BOARD = 15000;                     // grams: how much of the table a knock moves at first, a piece of oak 3 cm thick and 85 cm across

    Bodies(); ~Bodies();
    Bodies(const Bodies&) = delete;
    // Its memory, some megabytes, is taken where something on the table goes about, and not before. Off the audio thread; adopt() on it, at the start of a block:
    // true once, when there is something to go about in from now on. Until then nothing can be put there, and put() says -1
    void make();
    bool exists() const { return owned.load(std::memory_order_acquire) != nullptr; } // is it there already
    static size_t needs(bool block);                          // how much that is, or the largest block of it (Reckon.cpp)
    bool adopt();
    bool ready() const { return engine != nullptr; }

    // ---- a thing's own bodies. All of it for whoever's turn it is (World::self); places are on the table
    // its number, or -1 where there is no room. late: so many samples into this step
    int put(const World& w, const Form& f, Pose at, Held how = Held::FREE, Vec v = {}, Vec spin = {}, float late = 0, float big = 1);
    int ball(const World& w, float r, float grams, Of of, Vec at, Vec v = {}, Vec spin = {}, float late = 0);
    void take(int body);
    void gather(int slot);                                    // all that are its own
    const Moving& of(int body) const { static const Moving nobody; return body >= 0 && body < MOST_BODIES ? now->body[body] : nobody; }
    bool there(int body) const { return body >= 0 && body < MOST_BODIES && now->body[body].on; }
    void lead(int body, Pose to) { if (!there(body) || of(body).joined || !fine(to.at) || !fine(to.turn)) return; Lead& q = now->lead[body]; q.to = to; q.on = true; } // LED: where it is at this step. Told in every step in which it moves
    void sends(int body, Vec v, Vec spin);                    // from now on
    void sends(const Strike& s, Vec v);                       // from that blow on, whatever the blow itself had made of it
    void push(int body, Vec impulse, Vec at, Vec turns = {}); // turns: and a twist, of its own
    struct Foot { int on = -1; Vec at; float load = 0, slope = 0; };
    Pose mount(int body) const { return now->lead[body].was; }
    const Foot& foot(int slot) const { return now->foot[slot]; }
    void damage(const World& w, int slot, float* row) const;
    float panelLoad(int slot) const {
        const auto& d = now->stress[slot];
        return d.peak + 6 * d.ground;
    }
    int level(int slot) const { return now->stress[slot].level; }
    bool settled(int slot) const { return flying(slot) && !of(now->hung[slot]).awake; }
    // Upward reaction on the solids belonging to a mounting, in dynes.
    float bearing(int slot, int form) const;
    bool thrownFrame(int slot) const { return slot >= 0 && (now->thrownFrames >> slot & 1); }
    bool heavy() const { return now->heavy; }
    Some movingSlots() const { return now->airborne; }
    void wings(Some slots, float width, float depth);
    void launch(World& w, int slot, Pose from, Vec speed, Vec spin, float late);
    bool waiting(int slot) const { return slot >= 0 && (now->hidden >> slot & 1); }
    bool flying(int slot) const { return slot >= 0 && of(now->hung[slot]).launched; }
    void scheduled(int body, int order, bool clearing = false);
    void thrown(int body, int what, float most = 0);          // Thrown.h. most: it does not bounce better than so, whatever it lands on
    int under(int body, int deep = 0) const;                  // the slot of what it lies on, -1 where that is the table
    void leaves(int body);                                    // it is out of the thing it came from, whose solids now stop it like anyone's
    void faces(int body);                                     // STILL or LED: everyone meets it, in the place of a solid that thing.spl says `moves` of
    void drags(int body, float how, float bounce = -1, int kind = 0); // what the wind has of it, how it bounces, what it is called in the picture
    // ---- what breaks (Bonds.h). A blow of that push (gram cm a second) over so many seconds, with so much in it (erg), on a body or on one of the thing's own
    // pieces (Form::solids). how: 1 as its stuff says, 2 twice as easily, 0 never. What it says: how many pieces came off. Where there is no room for them all, none does.
    // While a blow is being told of, all that is asked for here comes out of what that one blow had in it
    int cracks(World& w, int body, Vec at, Vec way, float push, float secs, float energy, float how = 1);
    int cracks(World& w, int slot, int form, Vec at, Vec way, float push, float secs, float energy, float how = 1, bool release = false);
    bool off(int slot, int form) const { const Form* f = formOf(slot, form); return f && f->solids && (now->off[slot] & f->solids); }
    int  drops(World& w, int form, Pose at, bool still = true, Vec v = {}, Vec spin = {}); // whoever's turn it is: that piece of it is off, and lies there (in its own place), or goes so. Its number
    Pose stood(const World& w, int slot) const;               // where the thing is and how it hangs: as it was put, or as it has come down
    bool hangs(int slot) const { return now->hung[slot] >= 0; }
    void hang(World& w, Pose at);                             // whoever's turn it is: it has lost what it stood on, and is there by now (in its own place)
    // A rack whose common fastenings failed. Replace its coarse solids
    // with the actual parts, in groups still held by the same strap.
    bool spill(World& w, int first, int rows, int group, float massFraction);
    void tires(World& w, int form, float share);              // whoever's turn it is: what holds that piece has so much of it behind it, 0..1
    float tired(int slot, int form) const;
    uint32_t parts(int slot, int form) const;                 // which of that one's parts are still where they belong
    uint64_t gave(int slot, int form) const;                  // and which of its bonds have given, in the order in which bonds::all has them
    int broken(const World& w, const Put* placed, Shard* to, int most) const;   // all that is broken, for the song
    uint32_t frameState(int slot) const { return now->restore[slot].state >> 2; }
    void restore(World& w);
    void restoreMass(int slot, float grams) { now->restore[slot].grams = grams; }
    void breaks(World& w, const Shard* all, int many, int slot); // and that again: those of that slot. Before the thing builds. All of it, or, where there is no room, none
    // ---- machines (Swing.h has an arm and a rope made of these)
    void grips(int body, float friction);                     // whatever its stuff would hold with
    void weighs(int body, float grams, float arm = 0);        // whatever its stuff would make of its size. arm: at the end of one so long, that is stiff and has a weight of its own
    void balanced(int body, float gravity);                   // how much of the earth it feels: an arm with a weight at its other end, nothing
    void upright(int body);                                   // it does not turn: a rope with a swivel, a rail
    void hits(int body, const Head& h);                       // it is what a machine hits with. It does not meet the machine's other ones
    void swing(int body, float angle); // release a prop when its case falls
    void hinge(int body, Vec at, Vec axis, int parent = -1);                   // to the table, as it is now: from here on that is no angle
    void springs(int body, float hertz, float damping, float to, float least = -9); // of its hinge: so stiff, towards that angle. No hertz: it swings freely. least: a stop that it does not turn back over
    void rope(int body, Vec from, float length);              // it hangs on one from there, no farther than that
    void sleeps(int body);                                    // it lies or hangs still already
    bool again(int body, int what, double time, float secs, int remember = 3);  // it hit that so short a time ago that this is the same blow, still going on: another edge of it. what: any number for it, a slot or a part of one
    void loose(int body);                                     // neither of those
    void flies(const World& w, int body, Pose at, Vec v, Vec spin); // at the engine's own next step it is there, and goes so
    double ahead(const World& w) const;                       // seconds from the beginning of this step of the table's to that one of the engine's
    bool touches(int body, Pose at) const;                    // if it stood there, would it be in something that does not give way
    // A thing that knows its own surface better than its solids do (Thing::face) gets a tile in it where a machine aims: that is what the head meets there,
    // and the solids of that slot let it by. slot: whose. The number of the tile, which is the machine's to take away
    void past(int head, int slot);                            // and by those alone. -1: by nobody's
    int tile(const World& w, int head, int slot, Vec at, Vec normal);
    void wake(Vec at, float far, float hop = 0);              // a knock there: what lies near wakes, and hops so fast
    // so much later, falling, it is there: how fast it has to leave
    static Vec reaches(Vec from, Vec to, float secs) { const Vec d = (to - from) * (1 / secs); return { d.x, d.y, d.z + 0.5f * G * secs }; }

    // ---- the table's own, below here
    bool any() const { return now->many > 0; }
    bool free() const { return now->free > 0; }               // does anything go its own way
    bool still() const { return !now->moving && !now->waits; }
    int many() const { return now->many; }
    void rate(double sr_) { sr = sr_; }
    bool built(int slot) const { for (const Moving& m : now->body) if (m.on && m.slot == slot && m.held != Held::FREE) return true; return false; }
    // all as it stands, with nothing of anybody's there: before the first step of a round, or at whatever step it is by now
    void bare(const World& w);
    void seam(double round) { now->next -= round; for (int i = 0; i < now->waits; ++i) now->wait[i].time -= round; } // (a round was so many seconds long, and time counts from nothing again)
    // nothing is there, and nothing is broken: then the time is all there is to keep of it
    bool empty() const { return !now->many && !now->waits && !now->hurt && !now->hidden && !now->walls; }
    double clock() const { return now->next; }
    void clock(double next) { now->next = next; }
    bool full() const;                                        // it had to go into the last of its memory: everything on it has to be put there anew (Tabletop.cpp, mends)
    void step(World& w);                                      // moves, and tells of what falls into this step
    size_t size() const;                                      // of a picture of it, now
    void keep(unsigned char* to) const;
    void back(const unsigned char* from);
    unsigned char* album() const;                             // room for some of those, `pages` bytes
    size_t pages() const;
    size_t room() const;                                      // how much of its memory was ever used, for the tests
    float joules(int body) const;                            // motion and height above the floor
    double energy(int body) const;                            // how much there is in how it goes and turns, erg, for the tests
    int ticks = 0;                                            // steps taken since it was made, for the tests

private:
    struct Engine;
    struct Lead { Pose to, was; bool on = false; int goes = 0; }; // where it is; where it was at the last step of the engine's; whether it was told since, and in how many more steps it must be led to where it stands
    struct Waits { double time = 0; Strike s; };
    static constexpr int MOST_WAITS = 192;
    static constexpr double AWAY = 0.0005;                    // the engine's sub-steps of a thousandth fall half a step too far: so much of G is given back
    struct Stands { const void* kind = nullptr; float x = 0, y = 0, turn = 0, arm = 0, rim = 0, own[6] = {}; }; // (own: a case of its own size, and where its loudspeaker is)
    // all that moves, over what the engine itself has: plain, and copied with it
    struct Now {
        Moving body[MOST_BODIES];
        // Shape ids include a generation. A later board may reuse the slot.
        struct Pair { uint64_t a, b; } overlap[256];
        int overlaps = 0;
        uint64_t id[MOST_BODIES] = {}, joint[MOST_BODIES] = {}, stand[MOST_THINGS + 1] = {};
        Lead lead[MOST_BODIES];
        Stands stands[MOST_THINGS];
        Waits wait[MOST_WAITS];
        int waits = 0, many = 0, free = 0, high = 0;            // (high: past the last one that is there)
        long led = 0;                                         // the step of the table's in which that was
        double next = 0;                                      // when the next step of the engine's begins, seconds since the round did
        bool moving = false, used = false, hurt = false;      // used: something was put there since it was bare. hurt: and something is broken, or was
        // A free frame is mounted after builds(), so its remaining boards
        // enter the same collision body as they did at launch.
        struct Restore { Pose at; uint32_t state = 0; float grams = 0; } restore[MOST_THINGS];
        uint64_t off[MOST_THINGS] = {};                                // the solids that each thing has lost
        Some hidden = 0, airborne = 0, thrownFrames = 0;
        float bearing[MOST_THINGS][64] = {};
        double interval = DT;
        bool heavy = false, walls = false, packed = false;
        struct Stress {
            int level = 0;
            float peak = 0, ground = 0;
            double landing = -1;
            struct Load { int other = -1; double time = -1; float joules = 0, push = 0; } load[4];
        } stress[MOST_THINGS];
        Foot foot[MOST_THINGS];
        float creep[MOST_THINGS] = {};
        struct Contact { int other = -1; float push = 0; double time = -1; };
        Contact recent[MOST_THINGS][6];
        int hung[MOST_THINGS]; Now() { std::fill_n(hung, MOST_THINGS, -1); }                                         // the body that is the thing itself, -1 while it stands
        uint8_t mounted[MOST_THINGS][64] = {}; // index plus one, zero if intact
        struct Wound { int slot = -1, form = -1, body = -1; uint32_t parts = 0; uint64_t bonds = 0; uint8_t tired[64] = {}; } wound[MOST_WOUNDS]; // (body -1: one that is where it belongs, whatever its number is)
    };
    std::unique_ptr<Now> now;
    float when = 0;                                           // samples into the step: of the blow that is being told of
    int tried = -1, triedSlot = -1, triedForm = -1;
    float budget = -1;                                        // erg: what is left in it. -1: none is
    Engine* engine = nullptr;                                 // the audio thread's, once it has adopted it
    std::atomic<Engine*> owned { nullptr };                    // whoever made it owns it
    bool fits(int shapes) const;                              // is there room for one more body of so many, whatever the engine then asks for on its way
    double sr = 48000;
    Stands plainly[MOST_THINGS];

    bool stands(const World& w, int slot, bool always);
    int add(const World& w, Moving m, uint64_t id, float late, bool ejected = false);
    void tick(World& w);
    void release(int n);
    void meets(const World& w, const Moving* was);
    void waits(double time, const Strike& s);
    void disassemble(World& w, int level);
    void shock(World& w, const Strike& s, const Moving& m, const Moving& o);
    void tell(World& w, const Strike& s);
    const Form* formOf(int slot, int form) const;
    const Now::Wound* mounted(int slot, int form) const;
    Now::Wound* wound(int slot, int form, int body, bool make);
    bool room(int bodies, int shapes, int wounds) const;      // for so many pieces more
    int fork(const World& w, int slot, int form, uint32_t parts, uint64_t bonds, Pose at, Vec v, Vec spin, float frail, bool ejected = false); // (room() has said yes)
    void sheds(int slot, uint64_t solids, float grams);       // what stands or hangs there has lost those of its solids
    int splits(World& w, Now::Wound& q, const Form& f, int body, Pose at, Vec hit, Vec way, float push, float secs, float& energy, float how);
    void hang(const World& w, int slot, Pose at, const Vec* speed = nullptr, Vec spin = {}, float late = 0, bool collapse = false);
    float stays(const World& w, int slot);
};

} // namespace tabletop
} // namespace s88
