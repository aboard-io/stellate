// THE DRONE LAB'S INSTRUMENT (docs/DRONE.md; its page is ui/drone-lab.js, its settings ui/drone-voices.js): four voices, each a
// wave cube; twelve LFOs that move any control; a circle of eight feedback modules with lines between them and the voices; two
// trays of eight inserts, a voice's own and everybody's, with a bank of bands between them, and lines from the voices, the feedback, the bank and the inserts to
// one another and to OUT; a delay, a hall and a level.
// It lives in an insert, as a rack does (NetInsert.h): the track's newest note is its root and its gate. The slot's `drone` is
// the page's own state, as text. Read once off the audio thread (Spec), its wave sets found by resolveTables.
//
// Every control has a place in one list (0..count): its value 0..1, glided, plus what the LFOs sent there add.
//
// A voice may go round the listener's head: an ellipse with the head at one focus, swept as Kepler has it (fast when near, slow
// when far), heard through PLACE's head or speakers (Spatial.h). What it sends to the feedback circle is as it was before that.
// It is put in its place after its own inserts and before all that is shared: a drive or a phaser over sounds that already have a
// place would smear what tells the ears where they are.
//
// Its pulse is a clock's: a tick moves four wheels on by a tooth each, of 1 to 16. A peg at that tooth opens its voice, which falls shut
// again. It is heard by the feedback circle too, so what rings there is struck by it.
//
// It changes slowly (its weight), or moves from one state to another over seconds or hours. A number, a pitch, a line's amount goes
// there smoothly. What has no middle (a wave set, a kind, an insert, an LFO's shape) is heard as two of the instrument, one faded
// into the other, up to the delay, which they share; all their numbers but those things' own are the same and move together.
//
// Why it cannot run away: a feedback line is heard a sample later, what reaches a module is bent under full scale
// (x / sqrt(1 + x^2)) and every module gives back no more than it is given; a line that closes a loop of inserts is a delay of
// LAG samples and is bent the same way. The output is limited, and a number that is not one empties the whole instrument.
#pragma once
#include "Tables.h"
#include "InsertCapacity.h"
#include <functional>
#include <array>
#include <atomic>
#include <memory>
#include <string>
#include <vector>

namespace s88 {
struct FxCtx;
struct Clock;
class InsertProc;

struct Need;
namespace drone {
constexpr int VOICES = 4, MODULES = 8, NODES = VOICES + MODULES, LFOS = 12, INSERTS = 16, BANDS = 13, FILTERS = 18, KNOBS = 7;
// the inserts' lines. PARTS: the inserts, the bank, and the four places (where each voice's sound is put in the room). From the
// voices, the feedback's own output and the parts, into the parts and OUT. In order: a voice, its own inserts (the first tray),
// its place, the bank, the second tray, the delay, the hall, the drive, OUT
constexpr int TRAY = 8, BANK = INSERTS, PLACE = BANK + 1, PARTS = PLACE + VOICES, OUT = PARTS, SOURCES = VOICES + 1 + PARTS, SINKS = PARTS + 1;
constexpr int HOLES = 16;
constexpr int BLOCK = 64, LAG = 64, MOST_RATIOS = 256;
extern const float FILTER_HZ[FILTERS]; // (half an octave apart. The first six are one band, LOW, under 125 Hz: so a flat bank is flat to 15 Hz, and no offset passes)
inline int bandOf(int filter) { return filter < 6 ? 0 : filter - 5; }
enum Kind { STRING, HOWL, ECHO, FOLD, SHIFT, RING, BREATH, KINDS };
extern const char* const KIND_NAMES[KINDS];

// the controls' places
enum { V_RATIO, V_FINE, V_LEVEL, V_PAN, V_NOISE, V_COLOR, V_X, V_Y, V_Z, V_SIZE, V_STRETCH, V_TURN, V_TILT, V_PERIOD, V_START, V_SHUT, V_FALL, V_COUNT }; // (SIZE to START: its orbit; then its pulse: how far it shuts between two pegs, and how long it takes)
enum { F_TUNE, F_TONE, F_LEVEL, F_COUNT };
enum { L_RATE, L_DEPTH, L_PHASE, L_X, L_Y, L_Z, L_COUNT };
enum { O_DRIVE = BANDS, O_SPACE, O_LEVEL, O_FEED, O_TIME, O_BACK, O_TONE, O_ECHO, O_SPEED, O_DOPPLER, O_COUNT }; // (from O_TIME: the delay's time, feedback, tone and mix; then the orbits')
constexpr int I_COUNT = KNOBS + 1; // (its knobs, then its mix)
constexpr int AT_V = 0, AT_F = AT_V + VOICES * V_COUNT, AT_L = AT_F + MODULES * F_COUNT, AT_O = AT_L + LFOS * L_COUNT, AT_I = AT_O + O_COUNT,
              AT_TIE = AT_I + INSERTS * I_COUNT, AT_WIRE = AT_TIE + NODES * NODES, AT_HEARD = AT_WIRE + SOURCES * SINKS, AT_SPREAD = AT_HEARD + VOICES, AT_PEG = AT_SPREAD + 1, AT_U = AT_PEG + VOICES * HOLES, AT_FOLLOWER = AT_U + 3, AT_BAR = AT_U + 4, COUNT = AT_U + 5; // (AT_HEARD: 1 a voice that is not muted; AT_SPREAD: turns, voice to voice; AT_PEG: each voice's pegs; AT_U: the pulse's rate, softness, swing, damper weight and shared damper bar)
inline int tieAt(int from, int to) { return AT_TIE + from * NODES + to; }
inline int wireAt(int from, int to) { return AT_WIRE + from * SINKS + to; }
void range(int at, float& lo, float& hi); // a control's own units, at 0 and at 1 (a ratio's is its place in the tuning)
// a control's name in the song: v1.ratio, f3.tune, lfo2.rate, bank.4, drive, delay.time, i5.p2, i5.mix, v1>f3 (a feedback line), v1:i2, fb:bank, bank:i9, i9:out (an insert's). -1: none
int place(const std::string& name);

struct Route { int lfo = 0, to = 0; float amt = 0; };
// Zero releases the wheel. Keep whole cycles for random shapes, even on a seek.
struct Gear {
    int wheel = 0, over = 1, under = 1;
    bool operator==(const Gear& o) const {
        return wheel == o.wheel && (!wheel || over * o.under == under * o.over);
    }
};
struct Lfo { Gear gear; int shape = 0, div = 0; std::string table; const WaveSet* set = nullptr; };
struct Insert { int type = 0, mode = 0; bool on = true, used = false; int steps = 0, gear = 0; std::array<float, insertCapacity> rest {}; }; // (steps: a bit for each knob that is a list; gear: in the first tray, the voice it belongs to, whose place it goes on to. rest: a lab's settings past the first seven, which nothing moves, as it takes them)
struct Spec {
    std::array<float, COUNT> value {};      // each control, 0..1
    std::array<bool, VOICES> orbit {}, back {}, still {}; // each voice: in orbit, not panned; the other way round; held where it is on its way
    int render = 1;                         // the orbits: PLACE_PHONES or PLACE_SPEAKERS
    std::array<int, VOICES> holes {};       // each voice's pulse: how many ticks round its wheel, each with a peg or not
    bool movement = false; // a wheel tie or moving dampers need the transport position
    int pulseDiv = 0;                       // a tick in the song's time: 0 free
    int echoDiv = 0;                        // the delay's time in the song's: 0 free
    std::array<std::string, VOICES> cube;
    std::array<const WaveSet*, VOICES> set {};
    std::array<int, MODULES> kind {};
    std::array<Lfo, LFOS> lfo;
    std::array<Insert, INSERTS> insert;
    std::array<int, PARTS> order {}, rank {}; // the inserts and the bank, each after those that feed it where that can be
    std::vector<double> tuning; // the voices' pitches to choose from, octaves over the root, rising
    std::vector<Route> routes;
    float glide = 20; // seconds from one note to the next while a key is held; a key pressed after a rest starts on its own note
    const TableRom* rom = nullptr;
    // how it changes (Drone.cpp, Unit::State): weight, the seconds a change takes, 0 at once. A move: from another state to this one
    uint32_t serial = 0;                    // (each one read is another)
    float weight = 0, secs = 60, at = 0;    // (at: how much of the move is done as a note begins)
    float root = 48;                        // the note it was made on
    int move = 0; bool hold = false;        // (move: which one it is; another number is another move, from wherever the sound is)
    std::shared_ptr<const Spec> from;
};
std::shared_ptr<const Spec> read(const std::string& text); // (never null: what is missing is as a new one)
std::shared_ptr<const Spec> resolve(const Spec& s, const TableRom* rom);
// the same, with FIND to look a name up (never null: what it gives must be kept for good)
std::shared_ptr<const Spec> resolve(const Spec& s, const std::function<const WaveSet*(const std::string&)>& find);

// what the page draws: each LFO's place in its cycle and its value for the four voices; the cubes; the levels
struct Report {
    bool on = false;
    float lfo[LFOS][1 + VOICES] = {}, cube[VOICES][3] = {}, hz[VOICES] = {}, node[NODES] = {}, place[VOICES][3] = {}, insert[INSERTS] = {}, out = 0, moved = -1, blend = 1, tick = 0, open[VOICES] = {}, turns[VOICES] = {}; // (moved: how much of its move is done, -1 none; blend: under 1, two are sounding; tick: the pulse's, whole and part; open: each voice's, 0..1; turns: how far round each has gone)
};

class Unit {
public:
    Unit(); ~Unit();
    void provision(const Spec& s, double sr); // off the audio thread: the memory the inserts it names need
    void forget(); // off the audio thread: reclaim retired storage from inner inserts
    // what provision would make now for its inserts, of a lab that is there (unit) or is to come (nullptr)
    static Need insertsNeed(const Spec& s, const Unit* unit, double sr);
    bool holds(const Spec& s) const; // all of that is made already
    std::shared_ptr<const Spec> had; // (the message thread's: the last that all was made for)
    // (adds itself to L and R. knobs: the slot's first eight, 50 the middle, which the song's lanes move: cube X, Y, Z,
    // feedback, drive, space, level, pitch. Each is added to what the page has)
    void process(const Spec& s, const float* knobs, float* L, float* R, int n, const Clock& clk, const FxCtx& c);
    void report(Report& r) const;
    // for a lamp that is watched (Taps.h, TAP_DRONE). look: measure the bands from now on, or do not. watched: where each LFO is in
    // its cycle for each voice, and the peak through each band since the last time, which begins again. False while it is silent
    static constexpr int WATCHED = LFOS * VOICES + BANDS;
    void look(bool on) const;
    bool asleep() const; // (nothing held, and all of it silent)
    bool watched(float* out) const;
    void reset();
private:
    bool holds(const Spec& s, const Spec* other) const;
    struct State;
    std::atomic<State*> state { nullptr };
};
} // namespace drone
} // namespace s88
