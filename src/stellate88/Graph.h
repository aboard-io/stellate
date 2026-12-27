// NEURAL 9'S GRAPH (docs/MODELLER.md 5): units in slots, cables between them, joints between their ports.
//
// The patch is data. What is in it splits in two:
//   the Program: which units, which cable goes where, which ports are joined. Voices are built for it off the audio thread.
//   the Numbers: every input's setting, every level, every cable's and joint's amount, as one flat row of floats.
// A CUBE of eight patches is one Program, everything any corner has, and eight rows of Numbers: what a corner does not
// have, its row gives as nothing. A place in the cube is then a weighted sum of the rows, so moving one costs a few hundred
// multiply-adds a control block, and each note may have a place of its own. A plain patch is a cube with one corner.
//
// A patch edited under a sounding note comes in two ways. The same Program with other Numbers: the row glides. Another
// Program: what the new one lacks fades out, the units both have are handed over still sounding, what is new fades in.
//
// A slot whose life is Instrument is not in the voice at all. Its unit stands once for the track (Shared), reached over a
// short line of `lag` samples each way that carries both the wave that goes and the wave that comes back (a real joint,
// lossless, a third of a millisecond long), so every voice drives the one body and hears it.
#pragma once
#include "Joint.h"
#include <array>
#include <atomic>
#include <chrono>

namespace s88 {
namespace graph {

using unit::Decl; using unit::Life; using unit::Unit;

constexpr int maxSlots = 16, maxCables = 96, maxCorners = 8, maxDepth = 3;
constexpr int slotIn = unit::maxIn + 2;   // a slot's inputs, then its level and its pan
constexpr int lag = 16, ring = 64;        // samples to a shared unit and back; what remembers them

// ---- the patch as written (JSON "v": 2)
// OWN, one whose life is Instrument: it is not what the voices share but a voice of the patch's own, that no key begins or ends. It
// always runs, at the pitch and as hard as the last key (middle C before there is one), and cords in its PITCH and GATE play it
struct Slot { std::string name, unit; Json config; Life life = Life::Note; bool lifeSet = false, own = false; std::vector<std::pair<std::string, float>> set; float level = 1, pan = 0; };
struct Cable { std::string from, to; float amount = 1; };
struct Bond { std::string a, b; unit::JointKind kind = unit::JointKind::Hold; unit::JointSetting s; };
struct Patch {
    std::string name;
    std::vector<Slot> slots; std::vector<Cable> cables; std::vector<Bond> joints;
    // (a rack's: os/core/rack-net.js) what each of its outputs is made of, "out" or the number of a SEND: the RECEIVEs it is all
    // from, or 0 among them when some of it is the rack's own. It is for how late the patch is, and changes no sound
    std::vector<std::pair<std::string, std::vector<int>>> through;
    // false and a sentence when it cannot be played
    static bool read(const Json& j, Patch& out, std::string* why);
    Json write() const;
};
struct Path { int source = 0, axis = 0; float amount = 0; }; // a note's value that moves its place in the cube
struct Cube {
    std::vector<Patch> corner;             // 1, 2, 4 or 8: along x, then y, then z
    float place[3] = { 0, 0, 0 };
    std::vector<Path> paths;
    static bool read(const Json& j, Cube& out, std::string* why); // a patch, or { v: 2, cube: [...], place, paths }
    Json write() const;
};

// what a cable may start from besides a slot's output. vel, press, lift, gate and age (4 s) go 0..1; key is octaves from
// middle C over 5; bend is semitones over 48, so an amount of 1 into a tune follows it; slide is -1..1, nothing in the middle
enum Source { S_VEL, S_KEY, S_BEND, S_PRESS, S_SLIDE, S_LIFT, S_DBEND, S_DPRESS, S_DSLIDE, S_GATE, S_AGE, S_RANDOM, S_IN, S_TRACK, S_X, S_Y, S_Z, S_1, S_BEAT = S_1 + 12, S_BAR, S_TEMPO, S_COUNT };
extern const char* const sourceNames[S_COUNT]; // "note.vel" ... "in.audio", "in.track" (another track's sound), "knob.x" .. z, "knob.1" .. 12, "song.beat"

// ---- what is built
struct Program {
    struct S { const Decl* d = nullptr; Json config; std::string name, key; Life life = Life::Note; bool shared = false, own = false; int num = 0; };
    struct C { int from = -1, out = 0, to = 0, in = 0; bool audio = false; int num = 0; }; // from -1: a Source
    struct J { int a = 0, ap = 0, b = 0, bp = 0; unit::JointKind kind = unit::JointKind::Hold; int num = 0; };
    // a cable that plays a slot, in the place of the note: "x.pitch", octaves over the key (1 is an octave), and "x.gate", over a
    // half it is held. Any unit of a voice's, or of the patch's own voice, has the two, whatever inputs it has of its own
    struct K { int from = -1, out = 0, to = 0; bool gate = false; int num = 0; };
    std::vector<S> slots; std::vector<C> cables; std::vector<J> joints; std::vector<K> plays;
    std::vector<int> order;    // the slots, each after what feeds it wherever that can be
    int nums = 0, cost = 0;    // cost: slots of the pool a voice takes
    bool anyShared = false, anyOwn = false, anySelf = false; // anySelf: one of them plays by itself (Decl::self)
    int heavy = 0;             // how many heavy effects it has (UnitFx.h)
    size_t voiceBytes = 0, sharedBytes = 0; // what a voice's units take, and the instrument's (Reckon.h; 0: nobody has counted)
    std::string key;           // two patches with one key have one Program
    unit::In input(int slot, int in) const;
};
struct Numbers {
    int corners = 1;
    std::vector<float> row[maxCorners];
    float place[3] = {};
    std::vector<Path> paths;
    std::vector<std::shared_ptr<const void>> data; // each slot's config as read (Decl::read), or null
    uint64_t serial = 0;
};
bool compile(const Cube&, Program&, Numbers&, std::string* why);
// how late the soonest of its sound is, in samples: each effect's block, the line to it and back, and what it looks ahead
int lateness(const Cube&, double sr);

struct Context { // what a control block is told
    const Numbers* num = nullptr;
    const Expr* expr = nullptr;
    double hz = 440;
    int key = 69; float vel = 1; bool held = true; double over = 0; // (over: Block::over)
    float knob[15] = {};       // x, y, z, then the instrument's twelve, 0..1
    const float* track = nullptr; // another track's sound, n samples, or null
    uint64_t now = 0; // the sample clock at its first sample
    int n = 16;
    unit::SongClock song;
};

struct Shared;
// a voice's (or the shared rack's) units, running
class Runtime {
public:
    // whose: false, a voice's own slots; true, the slots of the instrument. Off the audio thread; false: a unit refused
    bool build(const Program&, double sr, bool whose, std::string* why);
    void attach(Shared* s); // (a voice may be another track's next note: each time it is claimed)
    void reset();
    void start(const unit::NoteOn&, const Context&);   // a note (its slur: the player goes on)
    void control(const Context&);
    void tick(float in, float& L, float& R);
    bool done() const;
    // under a sounding note, another program: what it lacks begins to fade; ready() when that is over, and take() then
    // moves the units both have into the new runtime (audio thread: pointers only)
    void leave(const Program& next);
    void stay() { leaving = false; } // (the change undone before it was over)
    bool ready() const { return leaving && fade <= 0; }
    void take(Runtime& was, const Context&);
    double energy() const, work() const, lost() const;
    // a rack's lamps (RackLook.h): each control block, this voice's or null
    void setLook(RackLook* l);
    void watched(bool on); int says(float* out, int most) const; // (Unit::says, each after its mark and its length)
    void hear(uint32_t mark, const float* in, int n); // (Unit::hear, for the one with that mark)
    void keepBooks(bool on) { for (auto& s : st) if (s.u) s.u->books = on; }
    Unit* unitAt(int slot) { return st[size_t(slot)].u.get(); }
    unit::Joints& jointsOf() { return joints; }
    const Program* program() const { return P; }
    float numberNow(int i) const { return cur[size_t(i)]; }
    int broken() const { return faults; }
    bool always = false; // an effect: it plays on when no key is down

private:
    friend struct Shared;
    struct St {
        std::unique_ptr<Unit> u;
        float val[slotIn] = {}, base[slotIn] = {}, step[slotIn] = {}, norm[slotIn] = {}, to_[slotIn] = {}; // each input now; its setting, that setting's ramp a sample, and where it came from
        float out[unit::maxOut] = {};
        float gone[unit::maxOut][ring] = {};       // (shared) its outputs, for the voices to hear `lag` samples on
        bool mine = false, awake = false, dead = false, ported = false, after = false, snap = false; // after: fed by a unit with ports
        std::vector<int> audio;                    // the inputs to work out each sample
        std::vector<int> cables;                   // the cables that end here
        // (Program::K) what plays it besides the note: a cord in its PITCH, a cord in its GATE, and what they are at. It is begun and
        // told of the note by ready(), once what plays it has run. TOLD: this block's word, not yet given it (DUE)
        std::vector<int> played;
        bool tuned = false, gated = false, high = false, down = false, begun = false, due = false, pending = false; float oct = 0;
        unit::Block told; unit::NoteOn on;
    };
    void rows(const Context&, bool now);
    void inputs(const Context&, bool now);
    void gather(int s);
    void run(int s);
    void ready(int s);            // the PITCH and GATE jacks, at a sample, before the unit runs
    const Program* P = nullptr;
    double sr = 48000;
    bool side = false; // the instrument's half
    std::vector<St> st;
    std::vector<float> cur, to, ampl, amplStep;
    std::vector<int> jointOf;     // a Program joint's place in `joints`, or -1
    std::vector<int> begun;       // the ported slots, in order
    struct LinkEnd; struct BundleEnd;
    std::vector<std::unique_ptr<Unit>> ends; // this half's ends of the lines to the other half
    unit::Joints joints;
    Shared* shared = nullptr;
    float part = 1, partStep = 0; // (a voice) its share of what the instrument's effects give (Decl::spread)
    bool waits() const;           // it is the last note, and one of them still sounds
    RackLook* look = nullptr;
    void lookNow();
    Expr still;
    unit::NoteOn note;
    float src[S_COUNT] = {};
    const float* other = nullptr; int otherLeft = 0; // (in.track, this control block's)
    uint64_t clock = 0;
    double age = 0;
    bool leaving = false; std::vector<uint8_t> mask; int fade = 0; int fresh = 1;
    int faults = 0;
    float peak = 0, tail = 1;
    int gone = 0; // samples since the last control block
};

// the instrument's half of a program, once a track: its units, and the lines' far ends
struct Shared {
    Runtime run;
    struct Bus { float sum[ring] = {}, back[ring] = {}; uint8_t n[ring] = {}; }; // a port's waves in from every voice, and the port's own flow back
    std::vector<Bus> bus;                       // one a (slot, port) that a joint from the voices' side reaches
    std::vector<std::array<float, ring>> feed;  // one a cable from the voices' side, then one a Program::K
    std::vector<int> busOf;                     // slot * maxPort + port: its bus, or -1
    const Program* P = nullptr;
    uint64_t clock = 0; int quiet = 0;
    bool rings = false; // an effect of it has more to give: it is run until it has given it
    float level = 0;
    // the voices that were there in the last block and those counted in this one, and what the newest of them plays
    struct Notes { int count = 0, held = 0; } were, here;
    const Runtime* newest = nullptr; double hz = 0; float vel = 1;
    float moved[3] = {}; // how far routes and lanes move X, Y and Z of the newest note: the instrument's knobs go with it
    bool build(const Program&, double sr, std::string* why);
    // after every voice has run its samples up to now + n: the instrument's own, added to L and R
    void render(const Context&, float* L, float* R, int n);
    // another program's instrument under sounding voices (its run.ready()): the units both have, and what is on the lines
    void take(Shared& was, const Context&);
    bool sounding() const { return quiet < 48000 || rings || P->anyOwn; }
};

} // namespace graph
} // namespace s88
