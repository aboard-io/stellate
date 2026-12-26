// THE SINGER's plan (docs/SINGER.md, "In the engine"): words and notes to which sound sounds when, and the pitch.
//
// The same rules as tools/sing/plan, a syllable at a time: a vowel begins on its beat, and the consonants before it
// take their time from the note before. A plan grows at its end. What is not known yet (when a held key is let go,
// what comes after a note) is left open, and settled when it is known.
// Times are in seconds from the plan's own start. Nothing here allocates: all of it may run on the audio thread.
#pragma once
#include "Words.h"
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

struct Said { uint8_t sound = PAU, stress = 0, part = NONE; bool slow = false; }; // slow: a doubled or a long sound

// A syllable (or a whole word on one note): its sounds, and when it is sung. `end` may be NEVER.
struct Syllable {
    static constexpr int MOST = 24;
    std::array<Said, MOST> onset, core, coda;
    int nOnset = 0, nCore = 0, nCoda = 0;
    double start = 0, end = 0;
    float midi = 60, level = 1;
    int note = 0;                           // whose it is: the sound of the track that sings it
    double lead = -1;                       // s: how long its first consonants take. Under 0: as long as they do
};
// What a note's events say, in these sounds. False if there is no vowel in it.
bool syllableOf(const std::vector<SungEvent>& events, Syllable& out);

struct Phone {
    uint8_t sound = PAU, stress = 0, part = NONE;
    bool known = false;                     // its burst has been worked out
    double t0 = 0, t1 = 0;
    double burst = -1;                      // when it bursts; under 0: it does not
    float level = 1;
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
};

// A vibrato as it is at one moment, from who sings (SingerLife.h): cycles turned, cents, and how it begins
struct Swing { double turns = 0, depth = 0, grows = 1, grown = 1; };
// Numbers that look like chance, about 0 with a spread of 1: the same for the same three
float chanceOf(uint32_t seed, uint32_t what, uint32_t when);

class Planner {
public:
    static constexpr int KEPT = 512;        // phones, a power of two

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
    double least(const Syllable& s) const;  // s: the least its first consonants can take
    void provide(double until);             // a vowel whose end is not settled is begun, if it starts before `until`

    // ---- by hand
    void cut(double t);                     // nothing planned after t is sung
    void pressed(Syllable s, double t);     // a key: the consonants from t on, then the vowel, open
    void moved(float midi, double t);       // the vowel goes on at another pitch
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
    // `alive`: the vibrato as it is now, in place of a machine's
    double pitchAt(double t, const Swing* alive = nullptr);
    //             // (MIDI. t may not go back by more than the last few seconds)

    double changed = NEVER;                 // what was planned is no longer so, from here on

private:
    struct Move { double start, end; float by; };
    struct Wave { double start, end; Vibrato v; int line; };
    struct Run { Said said[2 * Syllable::MOST]; double full[2 * Syllable::MOST], least[2 * Syllable::MOST]; int n = 0; };

    void add(Run& r, Said s, int part, double more = 1) const;
    static void fit(const Run& r, double room, double* out);
    void put(Said s, double end, int note, float level);
    static void aim(Run& r, double lead);
    void between(const Syllable& a, const Syllable* b, Run& coda, Run& onset) const;
    void vowels(double start, double end);
    void settle(const Syllable* after);
    void open(const Syllable& after);
    void mark(double when, float midi, char how);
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

    static constexpr int MOVES = 96, WAVES = 96;
    std::array<Move, MOVES> moves;
    std::array<Wave, WAVES> waves;
    int nMoves = 0, nWaves = 0;
    double base = 60, free = 0, latest = 60;
    bool started = false;
};

} // namespace singer
} // namespace s88
