// THE TABLE's contract with a thing (docs/TABLE-THINGS.md). A thing stands on the table and has two halves:
//
//   movement   step(): once every 16 samples, in the same order everywhere. All it moves is in one plain struct, its
//              body, so the table can keep it and put it back when the song jumps. It never looks at the sound.
//   sound      play(): 1 to 16 samples at a time. It may look at the movement, and keeps what it likes.
//
// Centimetres, seconds, grams where nothing else is said; x and y lie on the table, z is up. Angles in radians.
#pragma once
#include "Matter.h"
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>

namespace s88 {
namespace tabletop {

constexpr int STEP = 16;          // samples between two steps of movement
constexpr int MOST_THINGS = 64;   // that stand on one table
using Some = uint64_t;           // some of them, a bit each
constexpr Some some(int slot) { return Some(1) << slot; }
constexpr int MOST_LOOSE = 16;    // that roll about on it
constexpr int MOST_STRINGS = 48;
constexpr int MOST_DIALS = 24;    // that one thing has
constexpr int MOST_ENDS = 4;      // that go in, and as many that come out
constexpr int MOST_TOLD = 15;     // numbers a thing tells its picture
constexpr int MOST_LAID = 12;     // things that lie on one thing
constexpr int MOST_HOLES = 4096;  // in one roll
constexpr int MOST_WORN = 800;    // things to say of how worn one is (a piano with every key of it ruined: PianoWear.h; ui/os/core/tabletop.js has it too)
constexpr int MOST_THROWN = 12;   // things thrown that lie about
constexpr size_t MOST_FLINGS = 512; // that the song itself throws in a round
constexpr size_t MOST_WALK = 64;  // places a microphone is carried to in a round
constexpr size_t MOST_POINTS = 1 << 15; // of all the dials that were moved by hand, together
constexpr int MOST_PINS = 48;     // pegs in one wheel (tools/table-things.mjs has it too)

struct Vec {
    float x = 0, y = 0, z = 0;
    Vec operator+(Vec b) const { return { x + b.x, y + b.y, z + b.z }; }
    Vec operator-(Vec b) const { return { x - b.x, y - b.y, z - b.z }; }
    Vec operator*(float k) const { return { x * k, y * k, z * k }; }
};
inline float dot(Vec a, Vec b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
inline float length(Vec a) { return std::sqrt(dot(a, a)); }

// how a dial goes from 0..100, as the song has it, to what it means (thing.spl says which)
enum Curve { LINEAR, EXP, CHOICE, SWITCH };
struct Dial { const char* id; Curve curve; float lo, hi, rest; };
inline float meant(const Dial& d, float at) {
    const float f = std::clamp(at, 0.f, 100.f) * 0.01f;
    if (d.curve == SWITCH) return at > 0 ? 1.f : 0.f;
    if (d.curve == CHOICE) return std::floor(d.lo + (d.hi - d.lo) * f + 0.5f);
    if (d.curve == EXP) return d.lo * s88m::pow(d.hi / d.lo, f);
    return d.lo + (d.hi - d.lo) * f;
}

// the sound at a thing's ends, 16 samples or fewer
struct Sound { float l[MOST_ENDS][STEP], r[MOST_ENDS][STEP]; };

// a loose body: a ball, a bead, a grain. The table moves it; a thing gives it away once, with its mass, spin and speed
struct Loose {
    int on = 0, from = -1, kind = 0;  // from: the thing that let it go
    Vec at, v, spin;
    float r = 1, grams = 3, bounce = 0.8f;
    float drag = 0;                   // how much the wind has of it: 0 none, 1 a table tennis ball
    Of of = Of::GLASS;
    int still = 0;                    // steps it has not moved
    int body = -1;                    // the table's own: which of its bodies it is (Bodies.h)
};

// A blow (docs/TABLE-THINGS.md, "A blow"): what a machine is to an instrument, and all that either knows of the other. World::blow brings it
enum With { FELT, RUBBER, WOOD, BRASS, STEEL, WRENCH }; // (a wrench does not hit: it turns the pin that is there)
// What a blow met, as World::meet finds it: the first surface on its way, on the thing as it stands by now (leaning, open, with what is gone gone)
struct Met {
    bool on = false;                  // anything at all
    int slot = -1;                    // whose
    Vec at;                           // where on it, on the table, in centimetres and at its true height
    Vec normal { 0, 0, 1 };           // which way the surface looks there: out of the thing, of length 1
    int solid = -1;                   // which of its solids, in thing.spl's order, where nobody knows better
    int part = -1, which = -1;        // which part, in the thing's own words, and which string, key, bar or leg of that: -1 not known
    float along = 0;                  // and how far along it, 0..1
};
struct Pin { Vec at; int key = -1, string = 0; }; // what a string is tuned by: its top, on the table; which note's, and which of that note's strings
enum Damage { MARKED = 1, HURT, BROKEN, CRUSHED };
struct Blow {
    Vec at;                           // where it lands, on the table. As low as it reaches: what stands lower is missed
    Vec way { 0, 0, -1 };             // which way it goes, of length 1
    float grams = 20, speed = 150;    // what is behind it, and how fast it lands
    float sharp = 0;                  // 0 as round as a ball, 1 a blade
    float wide = 1, lies = 0;         // how much of it touches, cm, and at what angle on the table a blade lies
    int with = FELT;
    float twist = 0;                  // WRENCH: so many quarter turns, tighter or looser
    int from = -1;                    // whose
    int body = -1;                    // and which body (Under.h says what that covers). -1: a hand, or a machine
    uint32_t n = 0;                   // the stroke's own number, for chance
    float when = 0;                   // samples into the step
    float secs = 0.001f;              // how long it lasts
    float high = 1e4f;                // from how high it comes down: what hangs over that is not met
    float reach = 12.5f;              // and how far one that goes along the table goes on from `at`
    float press = 0;                  // WRENCH, over 0: it turns nothing yet, and a finger puts that key down for so many seconds, without a sound
    int key = -1, string = -1;        // WRENCH: whose pin it is on, where whoever turns it knows (Thing::pins)
    Met met;                          // World::blow fills it in, if whoever hits has not
    float push = 0;                   // g cm a second, as the engine had it. 0: nobody has asked it (a hand on the page), and then it is what such a blow gives that springs back a third
    float pushes() const { return push > 0 ? push : grams * speed * 1.3f; }
    float joules() const { return 0.5e-7f * grams * speed * speed; }
};

// A hold (docs/TABLE-THINGS.md, "A hold"): what a limb is to an instrument, as a blow is what a hammer is. A machine says which part of it, and again at every
// step for as long as it has hold of it; what it leaves alone the instrument does by itself, as under a key
enum Limb { DRUMHEAD, MOUTH, SLIDE, BOW, STOPS, PICK, WIRES, PEDALS, SWEEP, LIMBS };
struct Hold { float to = 0, how = 0, press = 1; }; // where it has that part, how fast that goes, and how hard it leans on it, 1 as it should

class World;
struct Strike;

enum Touch { PLUCK, FINGER, HIT };  // (a finger with no weight is one lifted off. HIT: a hammer in the hand, on the part that its look calls so)
constexpr int MOST_MORE = 688;

class Thing {
public:
    virtual ~Thing() = default;

    // ---- before anything sounds, off the audio thread: the memory it needs
    virtual void provision(double) {}
    // no tail left
    virtual void reset() {}
    virtual void jump(const uint32_t*) { reset(); } // track keys still held at the destination

    // ---- movement. body(): all of it, copied as bytes
    virtual void* body() { return nullptr; }
    virtual size_t bodySize() const { return 0; }
    virtual void begin(World&) {}                    // as it stands before the first step
    virtual void seam(World& w) { begin(w); }        // a round ends and the next begins while the song plays. What goes round by itself goes on over it
    virtual bool carries() const { return false; }   // and so do its bodies. If not, they are gone, and builds() puts them there again
    virtual float fraction(int, uint32_t = ~0u) const { return 1.f; } // filled fraction of a fracture solid
    virtual uint32_t frameState() const { return 0; } // what is still mounted on a fallen frame
    virtual void builds(World&) {}                   // puts the bodies there that it always has (Bodies.h). After begin(), and at a seam if they are gone
    virtual void step(World&) {}
    virtual Vec incline() const { return {}; } // height and two slopes
    virtual Vec travel() const { return {}; }  // local dx, dy and turn on castors

    // ---- the five questions (thing.spl says them in words)
    virtual int playing() const { return -1; } // instrument held by this player
    virtual void fails(World&, const Blow&, int) {}
    virtual void pressed(World&, const Blow&) {}
    virtual void borne(World& w, float how) { knocked(w, how); } // through something lying on it
    // Velocity change at a mounting, normalized to a hard landing.
    virtual void detached(int, uint32_t, float) {} // impact on a separated part
    virtual void transmitted(World&, const Blow&, float) {}
    virtual void knocked(World&, float) {}           // through the wood: 1 is a fist on the table beside it
    virtual Vec blows(World&, Vec) const { return {}; } // the wind it makes at a place, cm a second. A pure look
    virtual void wetted(World&, float) {}            // grams of water
    virtual void turned(World&, float) {}            // through a belt: the turns a second of what is at the other end
    virtual float turns() const { return 0; }        // and its own
    // a gear that turns all that touch it: how far its rim went by in this step, in steps, from and to. World::rim has it after
    virtual void drive(World&, double&, double&) {}
    // how far its lever pushes what it leans on (Put::push), in a dial's 0..100, up or down. A pure look
    virtual float leans(const World&) const { return 0; }
    virtual bool meets(World&, Loose&) { return false; } // a loose body reached it: true if it has dealt with that

    // one of its own bodies met something, or something met it (Bodies.h). True if it says itself how that sounds
    virtual bool met(World&, const Strike&) { return false; }

    // ---- hit by a machine
    virtual float frail(const World&) const { return 1; }     // so much sooner than its stuff says does it break by a blow (Bonds.h). 0: not, or it sees to that itself (Bodies::cracks)
    virtual bool struck(World&, const Blow&) { return false; } // true if it has dealt with that. If not, it comes as a loose body and as a knock
    // (its slot, from where, which way, how far) what of it a line meets. true: it has answered, and Met::on says whether anything is there. false: ask its solids
    virtual bool face(const World&, int, Vec, Vec, float, Met&) const { return false; }
    virtual int pins(const World&, int, Vec, float, Pin*, int) const { return 0; } // (its slot, near what, how near, to where, how many at the most) its tuning pins there; how many
    virtual bool spot(const World&, int, int, Vec&) const { return false; } // (its slot, a note) where on the table one hits it for that. The place comes in as about where, and goes out as exactly. false: it has none

    // ---- pushed, pulled or held by a machine (World::hold). (its slot, which part, for which note, -1 for none) where on the table one takes hold of it for that,
    // and how far the part is then: semitones of slide, the lowest note of the string it is on. false: it has no such part
    virtual bool grip(const World&, int, Limb, int, Vec&, float&) const { return false; }

    // ---- played
    virtual void keyUp(int, int) {}                 // final release and MIDI release velocity
    virtual bool timedLifts() const { return false; } // hear releases at their sample even on the Table’s own track
    virtual void resumeKey(int, float, float) {}     // a machine arrived with this key held, at this speed, for this many seconds
    virtual void key(World&, int, float) {}          // a note struck on the track, and how hard, 0..1
    virtual void held(World&, bool) {}               // whether any key is still down. Which: World::down
    virtual void hand(World&, Touch, int, float, float) {} // a hand on its strings: which, how far along 0..1, how hard 0..1

    // ---- sound
    virtual bool voices() const { return false; }    // receives its standing track's dry voice and phone cues
    virtual float preamp() const { return 1; }      // what its own near microphone is turned up by
    virtual void play(World&, const Sound&, Sound&, int) {}
    virtual bool quiet() const { return true; }      // nothing of it would be heard if nothing came in
    virtual int tell(float*) const { return 0; }     // up to MOST_TOLD numbers for its picture
    virtual int worn(float*, int) const { return 0; }   // how worn it is now, as the song would say it: threes (Put::worn)
    virtual int more(uint8_t*, int) const { return 0; } // and up to MOST_MORE small ones, for a thing with many parts
};

// a toothed wheel that lies flat about a thing's middle (thing.spl's `gear`). Its rim is so many steps long, a sixteenth of the
// song to a step, so wheels that touch pass the same step and wheels on one belt turn as often
struct Gear {
    float step = 0, high = 0;                        // cm of rim to a step (0: it has no gear), and how high it stands
    float steps = 0; int dial = -1;                  // how many steps, or the dial that says
    unsigned rim = 0;                                // which of its solids stand at the rim, wherever that is
    bool drives = false, pins = false;               // it turns by itself; it has pegs
    float reach = 9.2f;                              // what stands at its rim is this far out at the least
};

// where its sound leaves it and which way that points (page.json's `sounds`): cm about its middle. All round where the page says nothing
struct Bell {
    bool on = false;
    Vec at, way { 1, 0, 0 };                         // way: of length 1
    float r = 0, wide = 0, span = 0;                           // how large the opening is, cm; and how many degrees off `way` its highs are half as loud. 0: all round
};

// what the table's list says of a kind (written by tools/table-things.mjs from every thing.spl)
struct Solid;
struct Form;
struct Kind {
    const char* id;
    const Dial* dials;
    int many;
    float w, d, h, grams;
    int in, out;                                     // how many sound ends
    const Solid* solids;
    int parts;
    Thing* (*make)();                                // null: the table itself is it
    Gear gear = {};
    Bell bell = {};
    const Of* of = nullptr;                          // what each of its solids is made of, and one more for its wheel
    const Form* form = nullptr;                      // the bodies it is made of, as many as `forms` (thing.spl's `body`)
    int forms = 0;
    bool goes = false, wears = false;                // it puts bodies there (Bodies::make); it can be ruined (Thing::worn)
    uint64_t moves = 0;                              // which of its solids are not fixed: the thing leads bodies there itself (Bodies::faces)
    int graphKB = 0;                                // extra provisioned operator voices
    Of madeOf(int part) const { return of ? of[part < parts ? part : parts] : Of::BEECH; }
};

} // namespace tabletop
} // namespace s88
