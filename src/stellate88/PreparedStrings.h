// OPEN STRINGS: the grand's own strings (Piano.h) kept in motion one by one, so that things can be put on them, a hand can
// touch them and a hammer can meet them while they still sound. All eighty-eight keys. ui/table/things/piano is the
// first to use it; anything else that wants a string one can reach into may.
//
// A string is its partials, each a turning number that dies away; the strings of a key push each other through the bridge at
// every partial, as in Piano.cpp, but a sample at a time instead of worked out once when the hammer has gone. So a second blow
// finds the string where it is, and what lies on it takes part.
//
// What lies on a string is a body of so many grams with springs under it, and no effect anywhere: each sample the force
// between the two is solved so that what one gives the other gets (the string as it would answer now, the body as it would, the
// spring at the middle of the step). The force of a held step does exactly as much work as the string moves under it, so no
// object can put in more than it took. A wedged one holds both ways; one that only lies there pushes and never pulls, falls
// back by its own weight, and rattles.
//   where it lies   the partials' own shapes there: over a node it does not touch that partial at all
//   two on a string solved one after the other: no wave gets from one to the next within a sample
// A partial above the last one kept (12 kHz) still gives way under a force: as one spring more.
#pragma once
#include "Piano.h"
#include <cstdint>
#include <vector>

namespace s88 {
namespace prepared {

constexpr int LOW = 21, KEYS = 88;             // A0 to C8
constexpr int MOST_PARTIALS = 96, STRINGS = 3;
constexpr int MOST_OBJECTS = 12;               // that lie on it at once
enum What { BOLT, SCREW, ERASER, FELT, COIN, PAPER, CHAIN, BALL, WHATS, FINGER = WHATS };

// an object on the strings: which, over which key (59.7 is a little left of 60's middle), and how far along from the keys, 0..1
struct Laid {
    int what = -1;
    float key = 60, at = 0.5f;
    bool operator==(const Laid& o) const { return what == o.what && key == o.key && at == o.at; }
};

class Strings {
public:
    void provision(double sr);                 // off the audio thread: all it will need
    void reset();                              // no sound left
    // what lies on it. What stays where it was goes on moving
    void lay(const Laid* list, int n);

    void strike(int key, float speed, float stays = 0); // 0..1, how hard a key is played. stays: something hit it, and it is down for so many seconds
    // which keys are held (a bit each, by note), how far the pedal is down, and whether the middle one is: it keeps up the dampers that were up as it went down
    void keys(const uint32_t* down, float pedal, bool keeps = false);
    // a hammer that is not the piano's: a ball of so many grams falling at so many metres a second
    // hard: 0 a tennis ball, 0.4 a marble or wood, 1 steel. wide: how much of the string it covers, m
    void drop(int key, float at, float grams, float speed, float hard = 0.4f, float wide = 2e-3f);
    // the hand
    void pluck(int key, float at, float how);
    void finger(int which, int key, float at, float press); // press 0 takes it away. It may move along
    void action(float hard, float over) { felt = hard; shift = over; } // the hammers' felt, 0..1, 0.5 as built; and how far the soft pedal has moved them over, to the right: off the left string of each three

    void shake(float how);                     // a blow on the case: what lies loose jumps
    // a blow on what the strings stand on, in newton seconds: the board sounds, and every string that has no felt on it hears it.
    // iron: on the plate, which gives the board little
    void thump(float push, bool iron = false);

    void step() { sub = 0; }                   // the table's step begins: what is done every 16 samples goes with it, so that 16 can be turned at once
    void play(float* L, float* R, int n, const float* in = nullptr); // adds to them. in: a sound that shakes the bridge
    bool quiet() const { return awake == 0 && ring <= 0; }

    // ---- for its picture
    float level(int key) const;                // about how far the strings of a key swing, 0..1
    bool down(int key) const { return key >= LOW && key < LOW + KEYS && k[key - LOW].held; }
    bool blow(int key) const { return key >= LOW && key < LOW + KEYS && k[key - LOW].blow; } // changes with every blow of its hammer
    float lifted(int key) const;               // its damper: 0 on the strings, 1 clear of them
    float height(int object) const;            // cm an object stands over where it rests
    size_t bytes() const { return mem.size() * sizeof(float) + sizeof *this; }
    int sounding() const { return awake; }

private:
    static constexpr int GROUPS = STRINGS + 2; // the strings, and the two ways they swing sideways
    static constexpr int MOST_PORTS = 6, PARTS = 64, HAMMERS = 24, PLUCKS = 48, FINGERS = 4, FAR = 24, LEAP = 2 * (STRINGS * STRINGS + 2 + 2 + GROUPS);
    static constexpr int CASE = piano::OPEN_CASE, BODY = piano::OPEN_BODY, BOARD = piano::OPEN_BOARD;

    enum Way { FREE, LAIN, MET };              // what meets a key's strings: nothing, what lies on them, a hammer or a finger's pull

    struct String {                            // a key
        piano::OpenKey o;
        int S = 0, P = 0, act = 0;             // strings, partials (a multiple of 8), and how many of them move now
        float *zr[GROUPS], *zi[GROUPS], *pr[GROUPS], *pi[GROUPS], *br[GROUPS], *bi[GROUPS]; // the partials, how each turns a sample, and how it would with no damper
        float *er, *ei, *w, *gr, *gi, *sr1, *sr2, *si2, *off, *offSide, *keep, *hit; // the bridge, the force on it, a newton's push, the sideways shares, the damper, what leans on it sideways, the hammer's shape
        float far[FAR] = {};                   // what the bridge gives it of the others
        int hears = 8;                         // how many of its partials take that: a low string's go as high as a middle one's
        float chiHit = 0, restHit = 0;         // under the hammer: the partials not kept, as a spring, and their share of the bridge
        float hpB = 0, hpA1 = 0, hpA2 = 0, hx1 = 0, hx2 = 0, hy1 = 0, hy2 = 0, hB1 = 0; // the radiation
        float phB = 0, phA1 = 0, phA2 = 0, px1 = 0, px2 = 0, py1 = 0, py2 = 0, phantom = 0; // the tension's own partials
        float bloom = 0, bloomFall = 0, bloomNow = 0;
        float f = 0, panL = 0, panR = 0, see = 0;
        float damp = 1, dampStep = 0;          // how firmly the felt sits
        int ports = 0;                         // how many things touch it
        Way way = MET; float ahead[16] = {}; float* leap = nullptr; bool leaps = false; int steady = 0; // and the force on the bridge of what was turned ahead
        bool on = false, held = false, caught = false, open = false, blow = false; // open: it has no damper
        int stays = 0;                         // samples that a blow holds the key down
        int after = 0;                         // samples until the felt lands
        float ref = 0;                         // how much moves after a middling blow
        double mf = 1;
    };
    struct Port { int key = 0, s = 0; float chi = 0, rest = 0, arm = 0, y = 0, was = 0, F = 0; float* phi = nullptr; };
    struct Part {
        int object = -1, what = 0, n = 0, first = 0; // whose, how many ports
        bool both = false, moves = false;      // wedged: holds up and down
        double kg = 1e-3, turn = 1e-6, k = 1e4, r = 0, back = 0.8, spring = 0, drag = 0, ground = 0; // springs in N/m, drags in N s/m
        double y = 0, v = 0, a = 0, va = 0;    // where it is, up and rolled over
        double g[MOST_PORTS][MOST_PORTS];      // (wedged: from what the strings would do to the forces, solved beforehand)
        double nut = 0, nutV = 0;              // the loose nut on a screw
        float x = 0;                           // where along the string
    };
    struct Hammer { int key = -1; const float* phi = nullptr; float at = 0; bool own = false; double hit[STRINGS] = {}, kg = 0, y = 0, v = 0, K = 0, p = 2, mu = 0, c = 0, chi = 0, rest = 0, F = 0; int age = 0, last = -1; };
    struct Pluck { int key = -1, s = 0, wait = 0, t = 0, rise = 0, fall = 0; float force = 0, chi = 0, rest = 0; };
    struct Finger { int key = -1; float at = 0, to = 0, press = 0, want = 0, wind = 0, v = 0; int part = -1; };

    void build(String& q, int key);
    void rotate(String& q, int t);
    template <int S> float turnAll(String& q, bool sides);
    struct Low;
    template <int S> void lowOn(Low& l, float x, int t);
    void gather(Low* low);
    void scatter(const Low* low);
    template <int S> void turnOn(String& q, int from, int m, float* out);
    void sidesOn(String& q, int to, int m, float* out);
    template <int S> void leapFor(String& q);
    template <int S> void leapOn(String& q, float* out);
    void ahead(int m);                         // what nothing meets, so many samples at once
    void wake(String& q);
    void turns(String& q);                     // how each partial turns, with the felt as it sits
    void press(String& q, int s, const float* phi, float F);
    float place(const String& q, int s, const float* phi) const;
    void port(Part& p, int key, int s, float at, float wide, float arm);
    void firm(Part& p);                        // the same for where its places are now, and it goes on moving
    void ready(Part& p);                       // its answer to the strings, worked out beforehand
    void leans(int key);                       // what lies on a key stills its sideways swing too
    void solve(Part& p);
    void meet(Hammer& h);
    void control();                            // every 16 samples
    void put(const Laid& o, int object);
    void settle(Part& p);
    Part* spare();
    void shape(const String& q, float at, float wide, float* phi, float& chi, float& rest) const;

    double sr = 48000, h = 1 / 48000.;
    std::vector<float> mem;
    String k[KEYS];
    Part part[PARTS];
    Port ports[PARTS * MOST_PORTS];
    Laid laid[MOST_OBJECTS];
    int order[MOST_OBJECTS] = {}, many = 0;    // the list as it was given: which place each has here
    float *hamPhi = nullptr, *plPhi = nullptr;
    Hammer ham[HAMMERS];
    Hammer& freeHammer();                         // one that is free, or the one that presses least
    int next = 0, pull = 0;                    // (whose turn it is, where all are as busy)
    Pluck pl[PLUCKS];
    Finger fin[FINGERS];
    float pedal = 0, felt = 0.5f, shift = 0, all = 0, heard = 0;
    float pushed = 0, pushFall = 0;            // a blow on the board, as the bridges carry it to the strings
    uint32_t held[4] = {};
    bool keeping = false;
    int awake = 0, tick = 0, sub = 0, lows = 0;
    double ring = 0;                           // seconds the board still rings
    // the board, the case, and the air over them: one for all the keys
    float cA1[CASE], cA2[CASE], cG[CASE], cIn[CASE], cX1[CASE], cX2[CASE], cY1[CASE], cY2[CASE], cZ1[CASE], cZ2[CASE];
    float bA1[BODY], bA2[BODY], bG[BODY], bY1[BODY], bY2[BODY], bX1 = 0, bX2 = 0;
    float gA1[BOARD], gA2[BOARD], gB[BOARD], gY1[BOARD], gY2[BOARD], gX = 0;
    float* spread[2][piano::OPEN_SPREAD]; int spreadN[2][piano::OPEN_SPREAD], spreadAt[2][piano::OPEN_SPREAD];
};

} // namespace prepared
} // namespace s88
