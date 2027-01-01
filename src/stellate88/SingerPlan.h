// THE SINGER's plan (docs/SINGER.md, "In the engine"): words and notes to which sound sounds when, and the pitch.
//
// The same rules as tools/sing/plan, a syllable at a time: a vowel begins on its beat, and the consonants before it
// take their time from the note before. A plan grows at its end. What is not known yet (when a held key is let go,
// what comes after a note) is left open, and settled when it is known.
// A note with a Reading (SingerPhrase.h) is phrased as tools/sing/phrasing does it; one without is sung as it is written.
// Times are in seconds from the plan's own start. Nothing here allocates: all of it may run on the audio thread.
#pragma once
#include "SingerPhrase.h"
#include "Words.h"
#include <algorithm>
#include <array>
#include <cstdint>

namespace s88 {
namespace singer {

constexpr double HOP = 0.005;   // s: a frame
constexpr double LEAD = 0.10;   // s: the silence before a line
constexpr double TAIL = 0.20;   // and after it
constexpr double GAP = 0.030;   // s: notes further apart than this have a rest between them
constexpr double NEVER = 1e9;   // an end that is not known yet

// The sounds, in the order the net learned them (tools/sing/learned/phones.py)
enum SoundName : uint8_t {
    PAU, AA, AE, AH, AO, AW, AY, EH, ER, EY, IH, IY, OW, OY, UH, UW,
    P, T, K, B, D, G, CH, JH, F, TH, S, SH, V, DH, Z, ZH, HH, M, N, NG, L, R, W, Y, SOUNDS
};
enum Part : uint8_t { ONSET, NUCLEUS, CODA, NONE };
inline bool isVowel(int s) { return s >= AA && s <= UW; }
inline bool isBursting(int s) { return s >= P && s <= JH; }
inline bool isNasal(int s) { return s >= M && s <= NG; }
inline bool isNear(int s) { return s >= L && s <= Y; }
const char* nameOf(int sound);
int soundOfName(const char* name); // ARPAbet/extended phone name to SoundName, or -1
int soundOf(int ph);               // PhonemeId to SoundName, or -1

struct Said { uint8_t sound = PAU, stress = 0, part = NONE; bool slow = false; }; // slow: a doubled or a long sound

// A syllable (or a whole word on one note): its sounds, and when it is sung. `end` may be NEVER.
// The singers of a group. The first sings the tune; each of the others is so many semitones from it (0: the same note)
constexpr int CHORUS = 8;
using Under = std::array<float, CHORUS>;

struct Syllable {
    static constexpr int MOST = 24, EDGE = 10;  // (a whole word on one note is all in its core, but for its two ends)
    std::array<Said, EDGE> onset;
    std::array<Said, MOST> core;
    std::array<Said, EDGE> coda;
    int nOnset = 0, nCore = 0, nCoda = 0;
    double start = 0, end = 0;
    float midi = 60, level = 1;
    Under under {};                         // a group's other notes
    float part = 0;                         // and how far the first one's is from the key that was played
    int note = 0;                           // whose it is: the sound of the track that sings it
    bool slides = false;                    // the song has it slid into (only a plain singer listens to this)
    bool wordless = false;                  // an ah, for nobody wrote a word here
    double lead = -1;                       // s: how long its first consonants take. Under 0: as long as they do
    Reading read;                           // how she phrases it
    double late = 0;                        // s: so much of `start` is the phrasing's. `end` has none of it
    double beat() const { return start - late; }
};
// What a note's events say, in these sounds. False if there is no vowel in it.
bool syllableOf(const std::vector<SungEvent>& events, Syllable& out);

struct Phone {
    uint8_t sound = PAU, stress = 0, part = NONE;
    bool known = false;                     // its burst has been worked out
    double t0 = 0, t1 = 0;
    double burst = -1;                      // when it bursts; under 0: it does not
    float level = 1;
    float pulls = 0, lifts = 0;             // semitones and dB: what it does to the tune, and to the level
    int note = -1;
};

struct Vibrato { float rate = 5.5f, depth = 0, delay = 0.3f; };  // Hz, cents each way, s

// What the plan reads from the card: the consonants' lengths and the bursts' places
struct Habits {
    struct Length { double full = 0.08, least = 0.04; };
    static constexpr int LAST = 2;
    Length length[SOUNDS][3];               // by Part: ONSET, CODA, and LAST: a coda's last before a rest, drawn out
    struct Burst { float late = 0, often = -1; };  // s before the stop's end; how often; under 0: not known
    // [stop][onset, coda][vowel, rest, near, shut, other][stress: 0, 1, either][after an S]
    static constexpr int PLACES = 5;
    Burst burst[8][2][PLACES][3][2];
    Burst place[8][PLACES], any[8];
    float differs = 0;                      // how much a consonant's length differs from one time to the next, as a share
    // Over 0 the singing is plain. She goes from note to note as slowly as singers were measured to go; he goes in one short
    // move, and then holds. He shakes only if a vibrato is asked for. No note is reached from under, leant into or let
    // fall, no consonant pulls at the tune, and each step inside a vowel has a dip of its own
    float steps = 0;
    float rate = 1, depth = 1, onset = 1, join = 1, swell = 0; // relative to the style, swell in dB
};

// A vibrato as it is at one moment, from who sings (SingerLife.h): cycles turned, cents, and how it begins
// (and for one that is phrased, which has its own rate: how far its time has strayed, in s, and its depth, as a share)
struct Swing { double turns = 0, depth = 0, grows = 1, grown = 1, strays = 0, wider = 0; };
// Numbers that look like chance, about 0 with a spread of 1: the same for the same three
float chanceOf(uint32_t seed, uint32_t what, uint32_t when);

// Points joined by straight lines
template <int N> class Curve {
public:
    void clear() { n = from = 0; }
    void open() { from = n; }               // what is put from here on may be put again
    void again() { n = from; }
    void put(double t, double v) {
        if (n == N) { constexpr int HALF = N / 2; std::copy(p.begin() + HALF, p.end(), p.begin()); n -= HALF; from = from > HALF ? from - HALF : 0; }
        int i = n++;
        for (; i > from && p[size_t(i - 1)].t > t; --i) p[size_t(i)] = p[size_t(i - 1)];
        p[size_t(i)] = { t, v };
    }
    double last() const { return n > 0 ? p[size_t(n - 1)].t : 0; }
    double at(double t) const {
        if (n == 0) return 0;
        int a = 0, b = n;                   // the first point past t
        while (a < b) { const int m = (a + b) / 2; if (p[size_t(m)].t > t) b = m; else a = m + 1; }
        if (a == 0 || a == n) return p[size_t(a == 0 ? 0 : n - 1)].v;
        const Point &x = p[size_t(a - 1)], &y = p[size_t(a)];
        return x.v + (y.v - x.v) * (t - x.t) / (y.t - x.t);
    }
private:
    struct Point { double t, v; };
    std::array<Point, N> p;
    int n = 0, from = 0;
};

class Planner {
public:
    static constexpr int KEPT = 256;        // phones, a power of two

    void reset();
    void lively(uint32_t s) { seed = s; }   // no consonant is twice as long as before. 0: every one is exact
    // `lead` scales the consonants: 1 as she speaks them, 0 the least they can be, 2 as long again
    void set(const Habits* h, double lead, Vibrato v) { habits = h; stretch = lead; vibrato = v; }

    // ---- a song's notes, in order of time
    void push(const Syllable& s);
    // the vowel goes on over another note. `more` holds the word's last consonants, if this is its last note
    void carry(double start, double end, float midi, const Syllable* more);
    void carryTo(double end) { line.end = end; }
    void rest();                            // nothing follows what is being sung: its consonants, and silence
    void finish();                          // the line is over: the silence after it ends
    double opening(const Syllable& s, double pause) const; // s: what its first consonants take after a silence
    double least(const Syllable& s) const;  // s: the least its first consonants can take
    void provide(double until);             // a vowel whose end is not settled is begun, if it starts before `until`

    // ---- by hand
    void cut(double t);                     // nothing planned after t is sung
    void pressed(Syllable s, double t);     // a key: the consonants from t on, then the vowel, open
    void moved(float midi, double t, const Under& chord = {}); // the vowel goes on at another pitch
    void released(double t, bool closes);   // closes: with the word's last consonants

    bool singing() const { return active; } // a syllable whose end is not settled
    bool empty() const { return count == 0; }
    double busyUntil() const { return now; }
    double vowelStart() const { return line.start; }
    const Syllable& current() const { return line; }

    int first() const { return count > KEPT ? count - KEPT : 0; }
    int size() const { return count; }
    const Phone& phone(int i) const { return phones[size_t(i & (KEPT - 1))]; }
    Phone around(int i) const;              // any place: before the start and past the end too
    int placeOf(double t, int from) const;  // the phone t is in, looking from phone `from` on
    // `alive`: the vibrato as it is now, in place of a machine's. who: which singer of a group, and `leans`, how much of the
    // phrasing's own slides that one makes. (MIDI. t may not go back by more than the last few seconds)
    double pitchAt(double t, const Swing* alive = nullptr, int who = 0, double leans = 1, bool precise = false);

    // ---- what phrasing adds, at any moment. Nothing where nothing is phrased
    bool phrased(double t) const { return t >= phrasedFrom; }
    double loudAt(double t, const Swing* alive = nullptr) const;    // dB
    double airyAt(double t) const;                                  // dB: more breath in the voice
    struct Intake { double start = 0, end = 0, loud = 0; };
    const Intake* intakeAt(double t) const;                         // the breath she is taking

    double changed = NEVER;                 // what was planned is no longer so, from here on

private:
    struct Move { double start, end; float by; Under under; };
    struct Wave {
        double start, end; Vibrato v; int line;
        bool hers = false, longOne = false;  // the phrasing's own, and what it is
        double rate = 0, depth = 0, delay = 0, stops = 0, turn = 0, much = 0, skew = 0;
    };
    struct Scoop { double from, at, takes, under; };                // a note reached from under
    struct Drop { double from, to, by; };                           // a phrase's end that falls away
    struct Dip { double at, by; };                                  // dB: a step made inside a vowel, and heard as one
    struct Ending { double begin, stops; float strength; };         // a phrase, for the breath at its end
    struct Run { Said said[2 * Syllable::MOST]; double full[2 * Syllable::MOST], least[2 * Syllable::MOST]; int n = 0; };

    void add(Run& r, Said s, int part, double more = 1) const;
    static void fit(const Run& r, double room, double* out);
    void put(Said s, double end, int note, float level);
    static void aim(Run& r, double lead);
    void between(const Syllable& a, const Syllable* b, Run& coda, Run& onset) const;
    void vowels(double start, double end);
    void settle(const Syllable* after);
    // ---- phrased (SingerPlan.cpp, "phrased")
    struct Closing { Run both; double longs[2 * Syllable::MOST]; int closing = 0; double coreEnd = 0; };
    Closing closings(const Syllable* after) const;
    void join(Syllable* after);
    void openPhrased(Syllable& s);
    void wants(Run& r, double* longs, int from, int to, const Syllable& s, bool first) const;
    void putRun(const Run& r, const double* longs, int from, int to, double scale, const Syllable& s, bool first);
    void enter(Syllable& s, const Run& r, const double* longs, int from, int to, double scale, bool joined);
    void bend(const Syllable& s, bool joined, double first);
    void straight(double start, double hidden, float midi, bool slides);
    bool plain() const { return habits->steps > 0; }
    void reach(const Syllable& s, double first);
    double swings(const Wave& w, double t, const Swing* alive, double& size, double& wide) const;
    int near(double t) const;
    void shake(double start, double end, const Reading& r);
    void shape(double coreEnd, double stops, bool settled, int closing);
    double heldTo() const;
    double leanAt(double t) const;
    double levelAt(double t) const;
    void shares(double whole, double* to) const;
    void open(const Syllable& after);
    void mark(double when, float midi, char how);
    void go(double start, double end, float midi);
    void arrived(const Move& m);
    void wave(double start, double end);
    void trimWaves(double end);
    void work(int i);                       // phone i's burst, once the one after it is known
    int kindOf(const Phone& after, const Phone& stop) const;
    Phone& at(int i) { return phones[size_t(i & (KEPT - 1))]; }
    void begin(const Syllable& s);

    const Habits* habits = nullptr;
    double stretch = 1;
    uint32_t seed = 0;
    Vibrato vibrato;
    std::array<Phone, KEPT> phones;
    int count = 0;
    Syllable line;                          // what is being sung
    bool active = false;
    int begun = 0;                          // of its phones, put down before its end was known
    int lineNo = 0;
    double now = 0;                         // the end of the last phone put down

    // what is phrased: where the syllable before stopped; how far this one was moved on by a crowded one before it
    bool resting = false, calm = false;     // (calm: no chance of our own in a consonant's length)
    double over = 0, coreEnds = 0, stops = 0, slip = 0, phraseFrom = 0, phrasedFrom = NEVER;
    int sung = 0;
    Curve<256> lean;
    Curve<512> loud;
    static constexpr int FEW = 16;
    std::array<Scoop, FEW> scoops;
    std::array<Drop, FEW> drops;
    std::array<Dip, FEW> dips;
    std::array<Ending, FEW> endings;
    std::array<Intake, FEW> intakes;
    int nScoops = 0, nDrops = 0, nDips = 0, nEndings = 0, nIntakes = 0; // (counted on: the last FEW are kept)
    bool ending = false;                    // the last of `endings` is this phrase's, and not settled

    static constexpr int MOVES = 64, WAVES = 64;
    std::array<Move, MOVES> moves;
    std::array<Wave, WAVES> waves;
    int nMoves = 0, nWaves = 0;
    double base = 60, free = 0, latest = 60;
    Under chord {}, baseUnder {}, sungUnder {}; // a group's: what the next note asks for, where they were, where they go
    bool stays(float midi) const { return double(midi) == latest && chord == sungUnder; }
    bool started = false;
};

} // namespace singer
} // namespace s88
