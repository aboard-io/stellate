// A UNIT (docs/MODELLER.md 2, docs/MODELLER-GUIDE.md): one model, with everything about it said in one declaration. The
// engine, Neural 9's graph (Graph.h), the editor, SPL, the fitter and the tests read the declaration; none of them knows a
// model by name. A new model is one file with S88_UNIT(name) in it.
//
// A sample of a unit with ports is two steps. begin() runs the unit freely and leaves each port's line,
//     flow = f0 + Y effort        (Port.h's convention: effort * flow * dt is the energy that crosses, exactly)
// the joints are then solved all at once (Joint.h), and end() finds the efforts that came of it in effort[]. A LAW port (a reed, a
// bow, a hammer: something that is not a straight line) solves itself against the line it is shown. A unit without ports
// does everything in end().
//
// Real-time rules: make() and prepare() may allocate and run off the audio thread; everything else may not, loops a bounded
// number of times and uses Maths.h's s88m:: functions, so the plugin and the browser compute alike.
#pragma once
#include "Expr.h"
#include "Tempo.h"
#include "Json.h"
#include <cstdint>
#include <memory>
#include <string>
#include <vector>

namespace s88 {
struct StruckNotes;
struct RackLook;
namespace unit {

constexpr int maxIn = 192, maxOut = 32, maxPort = 4;

enum class Rate : uint8_t { Control, Audio };
enum class Curve : uint8_t { Lin, Log };        // Log: even steps are even ratios (lo must be above 0)
enum class Domain : uint8_t { Mech, Acoustic }; // force and velocity; pressure and volume flow
enum class Role : uint8_t { Line, Law };
enum class Life : uint8_t { Note, Player, Instrument }; // docs/MODELLER.md 3

struct In {
    const char* name; const char* unit;
    float lo, hi, def;
    Rate rate = Rate::Control;
    Curve curve = Curve::Lin;
    const char* tip = "";
};
struct Out { const char* name; const char* tip = ""; };
struct Port { const char* name; Domain domain; Role role; const char* tip = ""; };
struct Need {
    int slots = 2;       // its price in the pool (section 22: a slot is about 10 ns a sample)
    int over = 1;        // the oversampling it wants at HIGH quality (Graph.h: Quality)
    bool unison = true;  // copies of it may be stacked
    bool heard = true;   // its first output is a sound (false: a control or a player, whose level starts at nothing)
};

struct Unit;
struct Decl {
    const char* name; const char* tip;
    std::vector<In> in; std::vector<Out> out; std::vector<Port> port;
    Need need;
    Life life;
    // config: the slot's own data (a model's name, a rack, a nested patch). null and a sentence when it cannot be made
    std::unique_ptr<Unit> (*make)(const Decl&, const Json& config, double sr, std::string* why);
    const Json* preset = nullptr; // what config must hold for this declaration (a kind's model), if anything
    // (a unit whose config has numbers that may turn while it sounds) the part of the config that makes it another unit, as
    // text, and the config read, once, off the audio thread: every control block has it in Block::data
    std::string (*shape)(const Json& config) = nullptr;
    std::shared_ptr<const void> (*read)(const Json& config) = nullptr;
    // (a unit of the instrument's that is an effect, UnitFx.cpp) what it gives is shared out among the notes that hear it, so
    // that four of them together have it once, not four times; what turns its settings is their average; and the last note
    // stays until it is quiet
    bool spread = false;
    // its envelopes hear the gate by themselves (a rack's program): a new gate in its GATE jack goes on with the voice as it is,
    // where another unit is started again
    bool regates = false;
    // it plays by itself while its track has a part, with no key down (UnitFourth.cpp): then the instrument runs with no voice
    bool self = false;
    int findIn(const std::string& n) const { for (size_t i = 0; i < in.size(); ++i) if (n == in[i].name) return int(i); return -1; }
    int findOut(const std::string& n) const { for (size_t i = 0; i < out.size(); ++i) if (n == out[i].name) return int(i); return -1; }
    int findPort(const std::string& n) const { for (size_t i = 0; i < port.size(); ++i) if (n == port[i].name) return int(i); return -1; }
};

struct Line { double f0 = 0, Y = 0; };

// what a unit may ask of the engine about the other tracks of its rack (UnitTrack.cpp): a track's sound in this block, of a pad
// alone or (-1) of all of it, a side at a time; and to strike a pad of it, or let it go, AT samples into the block
struct Neighbours {
    virtual ~Neighbours() = default;
    virtual const float* sound(int track, int pad, int side) const = 0;
    virtual void strike(int track, int pad, int at, bool down) = 0; // (pad: of a track that has no pads, a note)
    virtual void held(int track, uint64_t* keys) const = 0;       // the notes its voices hold now, a bit each, in two words
};
// where the song is at a block's first sample. The beat runs on while the song is stopped (the engine's own clock)
struct SongClock {
    double beat = 0, step = 120.0 / 60 / 48000; // quarter notes since the start, and in a sample
    double bpm = 120;
    bool running = false;
    double time = 0; // seconds the engine has run, playing or not: what a track's voices agree on
    const float* tune = nullptr; // fractional key pitches for a rack effect
    Neighbours* near = nullptr; int at = 0; // the other tracks, and how far into the engine's block this one begins
    int track = -1;                         // and which of them it is on
    bool part = false;                      // it runs, and the track has a pattern to play here: what plays by itself does (Decl::self)
    int keyPc = 0; uint16_t scale = 0xAB5;  // the song's key and scale, and the chord of any place (FxPack.h, FxCtx)
    uint16_t (*chordAt)(const void* song, double pos16, int& root) = nullptr; const void* chordOf = nullptr;
    SongGrid grid{};
    const StruckNotes* struck = nullptr;    // the track's notes, at their samples in the engine's block (FxPack.h); null to a unit that a cord plays
};
// Optional initial motor state for a tonewheel note after a speed change.
struct RotorStart {
    float hornPhase = 0, drumPhase = 0, hornStep = 0, drumStep = 0, turn = -1;
    uint64_t origin = 0; // new pass for a rack unit's local clock
};
struct NoteOn {
    double hz = 440;
    int key = 69;
    float vel = 1;
    uint32_t seed = 1;
    bool slur = false; // the player goes on: what it was doing is not reset
    bool accent = false, slide = false; // the song's marks on it (slide: it slid here from the note before)
    int voice = 0;     // which of its track's voices plays it: a circuit that is always the same one
    uint32_t circuit = 0; // how a rack's parts are off true in this note, as an operator's LIVE rack has it; 0 when nobody says
    RotorStart rotor;
};
struct Block {
    const float* in = nullptr; // each input's value now, in its own unit
    const Expr* expr = nullptr;
    double hz = 440;           // the note's pitch now (key, bend, glide, tuning)
    float oct = 0;             // of that, what the cords in its PITCH add, in octaves
    float vel = 1;
    bool held = true;
    double over = 0;           // semitones to the furthest key held with it on a MONO track: up where the lowest sounds, else down
    int n = 16;                // the samples until the next one
    SongClock song;
    const void* data = nullptr; // (Decl::read) its config as it is now
};

struct Unit {
    const Decl* decl = nullptr;
    double sr = 48000;
    Line line[maxPort];                         // begin() leaves each Line port's here
    double effort[maxPort] = {};                // and the joints leave what they found here, for end()
    double cross[maxPort][maxPort] = {};        // flow at p for a unit effort at q (p != q)
    bool lineMoved = true;                      // a Y or a cross changed since the joints were last solved for
    virtual ~Unit() = default;
    virtual void reset() = 0;                   // at rest, as made
    virtual void start(const NoteOn&) = 0;
    virtual void control(const Block&) = 0;     // once a control block, and once straight after start()
    virtual void begin(const float* in) { (void)in; } // in: every input, the audio ones as they are this sample
    virtual double law(int port, Line seen) { (void)port; (void)seen; return 0; } // a Law port's effort against the line
    virtual void end(const float* in, float* out) = 0;
    virtual double nominalY(int port) const { (void)port; return 1; } // the port's own admittance: what joints are matched by
    virtual double energy() const { return 0; } // stored, J
    virtual double work() const { return 0; }   // put in by a player or an audio input since reset(), J
    virtual double lost() const { return 0; }   // given up as heat or sound since reset(), J (when books is on)
    virtual bool done() const { return true; }  // nothing more to hear once the key is up
    virtual void setLook(RackLook*) {}         // a rack's: what its lamps ask of it (RackLook.h), or null
    // one of the instrument's whose face moves with more than its outputs say (Taps.h, TAP_UNITS): whether that is looked at,
    // and then, thirty times a second, all of it as numbers, at most so many. Returns how many it is
    virtual void watched(bool) {}
    virtual int says(float* out, int most) { (void)out; (void)most; return 0; }
    // a hand on its face: N numbers, which mean what the unit and its page agree on. The audio thread's
    virtual void hear(const float* in, int n) { (void)in; (void)n; }
    bool books = false;
    uint64_t plugged[maxIn / 64] = {}, heard = 0; // the inputs a cord is in and the outputs one is taken from, a bit each (set by the graph): what a jack normally gets, it gets until then
    bool plug(int i) const { return plugged[i >> 6] >> (i & 63) & 1; }
    unsigned joinedPorts = 0; // the ports a joint holds now, a bit each (set by the graph)
};

// ---- the list. A model's file is called Unit*.cpp, defines `const Decl& NAME()` in this namespace, and says so in a line
// of its own, S88_UNIT(NAME). That line, read as the engine is built (tools/units.cmake), puts it in the editor, SPL,
// Neural 9, the fitter and the tests: nothing else is to be changed.
#define S88_UNIT(name) const Decl& name();

// every unit: those, then one for each model of each kind of Kinds.h ("PIANO:GRAND", "WIND:TENOR SAX")
const std::vector<const Decl*>& all();
const Decl* find(const std::string& name);
// the declarations as JSON: what the editor, SPL and the fitter read
Json describe();
// a value between an input's ends, 0..1, and back
float toNorm(const In&, float value);
float fromNorm(const In&, float norm);

// maths the units share: exact on both builds (only + - * / and s88m::)
double tanPi(double cycles); // tan(pi x), 0 <= x < .5

} // namespace unit
} // namespace s88
