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
//
// THE ACTION. Every way to a string meets its damper as it is by then: a hammer, a hand, a mallet and a loose end alike.
//   a key       goes down at once under a blow, and in a quarter of a second under a finger that wants no sound; its damper leaves the
//               string half way down
//   a damper    is up by its key, by the pedal, by the middle one's rod, by what lies on the strings under it, or because it is gone.
//               It comes down over as long as the grand's own does (docs/PIANO.md, 9.12): a quarter of a second in the bass. A
//               string there that begins to swing wide throws it, and it settles again
//   the pedal   goes a little way before the dampers move, and has them clear before it is all the way down. Between, the felt brushes
#pragma once
#include "Piano.h"
#include "PreparedRuin.h"
#include <cstdint>
#include <cmath>
#include <vector>

namespace s88 {
namespace prepared {

constexpr int LOW = 21, KEYS = 88;             // A0 to C8
constexpr int MOST_PARTIALS = 96, STRINGS = 3;
constexpr int MOST_OBJECTS = 12;               // that lie on it at once
enum What { BOLT, SCREW, ERASER, FELT, COIN, PAPER, CHAIN, BALL, WHATS, FINGER = WHATS, WIRE, LOAD }; // (WIRE: the loose end of a string that snapped. LOAD: whatever else came to lie there)

// an object on the strings: which, over which key (59.7 is a little left of 60's middle), and how far along from the keys, 0..1
struct Laid {
    int what = -1;
    float key = 60, at = 0.5f;
    bool operator==(const Laid& o) const { return what == o.what && key == o.key && at == o.at; }
};

class Strings {
public:
    void provision(double sr);                 // off the audio thread: all it will need
    void reset(const uint32_t* keep = nullptr);                              // no sound left
    // what lies on it. What stays where it was goes on moving
    void lay(const Laid* list, int n);

    void keyUp(int key, int speed);            // speed of the returning key, 0..127
    void resume(int key, float speed, double age); // a roll hole already sounding on arrival
    // and what somebody threw there: `key` and `at` of each, and how many grams of it those strings carry. Said again at every step, and what is the same stays
    static constexpr int LOADS = 24;
    void loads(const Laid* list, const float* grams, int n);

    static constexpr float SILENT = 0.04f;     // under this (a velocity of 5) the hammer falls back short of the string: the key only goes down
    void strike(int key, float speed, float stays = 0); // 0..1, how hard a key is played. stays: something hit it, and it is down for so many seconds
    void press(int key, float seconds);        // a key put down without a sound, and held so long
    void dampers(int key, float from, float to); // which part of its string a damper covers, as shares of its length
    void slack(float how) { if (how >= 0 && std::isfinite(how)) loose = how < 1 ? how : 1; }     // it hangs out of square: so much of every damper's weight is off its string
    // which keys are held (a bit each, by note), how far the pedal is down, and whether the middle one is: it keeps up the dampers that were up as it went down
    void keys(const uint32_t* down, float pedal, bool keeps = false);
    // a hammer that is not the piano's: a ball of so many grams falling at so many metres a second
    // hard: 0 a tennis ball, 0.4 a marble or wood, 1 steel. wide: how much of the string it covers, m
    void drop(int key, float at, float grams, float speed, float hard = 0.4f, float wide = 2e-3f);
    // the hand
    void pluck(int key, float at, float how);
    void finger(int which, int key, float at, float press); // press 0 takes it away. It may move along
    // what the hammers are covered with, where it is not felt: how many times as hard, force goes as the dent to which power, and how much of a blow it keeps
    struct Cover { double hard = 1, power = 0, keeps = 1; } cover;
    void action(float hard, float over) { if (hard >= 0 && hard <= 1) felt = hard; if (over >= 0 && over <= 1) shift = over; } // the hammers' felt, 0..1, 0.5 as built; and how far the soft pedal has moved them over, to the right: off the left string of each three

    void shake(float how);                     // a blow on the case: what lies loose jumps
    // a blow on what the strings stand on, in newton seconds: the board sounds, and every string that has no felt on it hears it.
    // iron: on the plate, which gives the board little
    int listen = 37; // courses out of 37 that can answer through the bridge
    bool crowded = false; // much lies or comes down on it: contacts keep to their lower modes
    bool compact() const { return crowded; }
    void thump(float push, bool iron = false);

    static constexpr float LEADS = 9;                // newtons on the bridge from a sound of 1 that is led to it
    void play(float* L, float* R, int n, const float* in = nullptr); // adds to them. in: a sound that shakes the bridge
    bool quiet() const { return awake == 0 && ring <= 0; }

    // ---- for its picture
    float level(int key) const;                // about how far the strings of a key swing, 0..1
    bool down(int key) const { return key >= LOW && key < LOW + KEYS && k[key - LOW].held; }
    bool blow(int key) const { return key >= LOW && key < LOW + KEYS && k[key - LOW].blow; } // changes with every blow of its hammer
    float lifted(int key) const;               // its damper: 0 on the strings, 1 as high as it goes
    float depth(int key) const { return key >= LOW && key < LOW + KEYS ? k[key - LOW].depth : 0.f; } // its key: 0 up, 1 down
    float height(int object) const;            // cm an object stands over where it rests
    Ruin ruin;                                 // what is wrong with it: PreparedRuin.h
    size_t bytes() const { return mem.size() * sizeof(float) + sizeof *this; }
    int sounding() const { return awake; }

private:
    friend class Ruin;
    static constexpr int LAIN = 12;
    static constexpr int GROUPS = STRINGS + 2; // the strings, and the two ways they swing sideways
    static constexpr int MOST_PORTS = 6, PARTS = 64 + Ruin::WIRES + LOADS, HAMMERS = 24, PLUCKS = KEYS * STRINGS, FINGERS = 4, FAR = 24;
    static constexpr int CASE = piano::OPEN_CASE, BODY = piano::OPEN_BODY, BOARD = piano::OPEN_BOARD;

    struct String {                            // a key
        piano::OpenKey o;
        int S = 0, P = 0, act = 0;             // strings, partials (a multiple of 8), and how many of them move now
        float *zr[GROUPS], *zi[GROUPS], *pr[GROUPS], *pi[GROUPS], *br[GROUPS], *bi[GROUPS]; // the partials, how each turns a sample, and how it would with no damper
        float *er, *ei, *w, *gr, *gi, *sr1, *sr2, *si2, *off, *offSide, *dull, *keep, *hit; // the bridge, the force on it, a newton's push, the sideways shares, the damper, and what more a felt that lies takes, what leans on it sideways, the hammer's shape
        float far[FAR] = {};                   // what the bridge gives it of the others
        int hears = 8;                         // how many of its partials take that: a low string's go as high as a middle one's
        float chiHit = 0, restHit = 0;         // under the hammer: the partials not kept, as a spring, and their share of the bridge
        float hpB = 0, hpA1 = 0, hpA2 = 0, hx1 = 0, hx2 = 0, hy1 = 0, hy2 = 0, hB1 = 0; // the radiation
        float phB = 0, phA1 = 0, phA2 = 0, px1 = 0, px2 = 0, py1 = 0, py2 = 0, phantom = 0; // the tension's own partials
        float bloom = 0, bloomFall = 0, bloomNow = 0;
        float f = 0, panL = 0, panR = 0, see = 0;
        int release = 64, fade = 0;
        // Bridge-only motion uses one vertical phasor per partial.
        bool shared = false, sideways = false;
        float retry = 0;
        float answer = 1;                     // bridge drive as a quiet string wakes
        float damp = 1, fall = 0;              // how firmly the felt sits, and how much firmer in 16 samples while it settles
        int lies = LAIN;                       // for how many twelfths of BEDS_S it has lain there
        float depth = 0, lift = 0, under = 1, weight = 1; // how far down its key is, how high its damper stands, and how much of the felt the pedal leaves on it
        float from = 0.1f, to = 0.14f, prop = 0; // where its damper lies, and how much of that is held off the string by what lies there
        float buzz = 0, bEnv = 0, b1x = 0, b1y = 0, b2x = 0, b2y = 0; // the string against the felt while it settles
        int ports = 0;                         // how many things touch it
        bool on = false, held = false, caught = false, open = false, blow = false; // open: it has no damper
        int stays = 0;                         // samples that a blow holds the key down
        float ref = 0, mid = 0;                // how much moves after its last blow, and after a middling one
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
        float x = 0, at = 0;                   // where along the string
        double load = 0;                       // newtons: a damper that has come down on it
    };
    struct Hammer { int key = -1; const float* phi = nullptr; float at = 0; bool own = false; double hit[STRINGS] = {}, kg = 0, y = 0, v = 0, K = 0, p = 2, mu = 0, c = 0, chi = 0, rest = 0, F = 0; int age = 0, last = -1;
        int modes = 0; double give = 0;
    };
    struct Pluck { int key = -1, s = 0, wait = 0, t = 0, rise = 0, fall = 0; float force = 0, chi = 0, rest = 0; };
    struct Finger { int key = -1; float at = 0, to = 0, press = 0, want = 0, wind = 0, v = 0; int part = -1; };

    void build(String& q, int key);
    void rotate(String& q);
    template <int S> float turnAll(String& q, float drive = 0, int hears = 0);
    void wake(String& q, int limit = 0);
    bool prepared(int i) const;
    void listenTo(int key);
    bool admitted(int i) const;
    void turns(String& q);                     // how each partial turns, with the felt as it sits
    void press(String& q, int s, const float* phi, float F);
    float place(const String& q, int s, const float* phi) const;
    void port(Part& p, int key, int s, float at, float wide, float arm);
    void firm(Part& p);                        // the same for where its places are now, and it goes on moving
    void ready(Part& p);                       // its answer to the strings, worked out beforehand
    void leans(int key);                       // what lies on a key stills its sideways swing too
    template<int N> void solve(Part& p);
    void meet(Hammer& h);
    void control();                            // every 16 samples
    float feet();                              // what the pedal's own works say, a sample
    float swings(const String& q) const;       // how much moves now
    void weigh();                              // once: what a middling blow leaves on each key
    void props(int key);
    void bed(String& q);                       // what a felt that has bedded in takes of each partial, by where it lies
    void hush();                               // the board, the case and the air have nothing left
    void put(const Laid& o, int object);
    void settle(Part& p);
    Part* spare();
    void shape(const String& q, float at, float wide, float* phi, float& chi, float& rest) const;

    double sr = 48000, h = 1 / 48000.;
    std::vector<float> mem;
    String k[KEYS];
    int near[KEYS] = {}; // matching partial, in periods of 256 samples
    float outside = 0, masking = 0;
    // One contiguous bank for the common motion. A returning hammer
    // or contact copies it to the individual wires before their first step.
    struct alignas(16) Response {
        float r[8], i[8], c[8], d[8], w[8], drive[8];
        float freeR[8], freeI[8];
    } reply[KEYS] {};
    float* contactShapes = nullptr;
    Part part[PARTS];
    Port ports[PARTS * MOST_PORTS];
    Laid laid[MOST_OBJECTS];
    int order[MOST_OBJECTS] = {}, many = 0;    // the list as it was given: which place each has here
    float *hamPhi = nullptr, *plPhi = nullptr;
    Hammer ham[HAMMERS];
    Hammer& freeHammer();                         // one that is free, or the one that presses least
    int nextPull = 0;                        // one group of STRINGS per gesture, sharing one shape
    int next = 0, pulls = 0;                   // whose turn it is, where all are as busy; and how many of the plucks may be going: none is beyond
    Pluck pl[PLUCKS];
    Finger fin[FINGERS];
    float pedal = 0, pedalWas = -1, loose = 0, felt = 0.5f, shift = 0, all = 0, heard = 0;
    float rush = 0, land = 0, rushFall = 0, landFall = 0, nA1 = 0, nA2 = 0, n1 = 0, n2 = 0, n3 = 0, nR = 0, tA1 = 0, tA2 = 0, tG = 0, tY1 = 0, tY2 = 0, buzzHp = 0, buzzFall = 0, brush = 0;
    uint32_t seed = 1;
    float pushed = 0, pushFall = 0;            // a blow on the board, as the bridges carry it to the strings
    float shock = 0, shockFall = 0;            // sharp cast-iron frame shockwave on heavy structural crashes (> 12 N s)
    uint32_t held[4] = {};
    bool keeping = false;
    int awake = 0, tick = 0, sub = 0, wakeAt = 0, wakeWait = 0;
    double ring = 0;                           // seconds the board still rings
    // the board, the case, and the air over them: one for all the keys
    float cA1[CASE], cA2[CASE], cG[CASE], cIn[CASE], cX1[CASE], cX2[CASE], cY1[CASE], cY2[CASE], cZ1[CASE], cZ2[CASE];
    float bA1[BODY], bA2[BODY], bG[BODY], bY1[BODY], bY2[BODY], bX1 = 0, bX2 = 0;
    float gA1[BOARD], gA2[BOARD], gB[BOARD], gY1[BOARD], gY2[BOARD], gX = 0;
    float* spread[2][piano::OPEN_SPREAD]; int spreadN[2][piano::OPEN_SPREAD], spreadAt[2][piano::OPEN_SPREAD];
};

} // namespace prepared
} // namespace s88
