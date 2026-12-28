// THE SINGER's phrasing (docs/SINGER.md, "How singers phrase"): what a singer gives a tune that is not written in it.
//
// tools/sing/phrasing/phrase.py is its other half: a change to one is a change to both, and tests/s88singer.cpp holds
// this to that. There a whole song is phrased at once. Here it is in two. What only the whole song can say (how a phrase
// gives and takes time, how loud each word is, where a breath is) is read when the song is set, a Reading for each
// note, off the audio thread. The rest is done by her plan, as each note comes near (SingerPlan.h).
// Every chance belongs to its note, so a note is sung the same however it was come to.
#pragma once
#include <cstdint>
#include <string>
#include <vector>

namespace s88 {
namespace singer {

struct Syllable;
struct Habits;
class Planner;

// The numbers of tools/sing/plan/life.py that look like chance
struct Chance {
    uint32_t s = 2166136261u;
    explicit Chance(uint32_t from) : s(from) {}
    void words(const std::string& w) { for (const char c : w) s = (s ^ uint8_t(c)) * 16777619u; }
    double even() { s = 1664525u * s + 1013904223u; return double(s >> 8) / 16777216; }   // 0 to 1
    double normal();                                                                       // about 0, spread 1
};
// A note's own chance, for each kind of thing
enum Kind : uint8_t { K_ONSET, K_CODA, K_WAY, K_SCOOP, K_MOVES, K_PULL, K_SHAKE, K_END, K_SHAPE };
Chance chanceFor(uint32_t song, Kind kind, int note);

// How singers of one kind sing, as measured. Five numbers: their tenth, quarter, middle, three quarters, nine tenths
struct Style {
    double shakes[5], begins[5], beginsShort[5], stops[5], rate[5], depth[5], ripple[5]; // vibrato
    int nSlides;
    struct Slide { double from, to; int way; double takes[5]; } slide[8];
    double under[5], rises[5];
    double scoops, scoopUnder[5], scoopLasts[5];
    double semitone, doubling, slope, last, leftOver;     // dB
    struct Shape { double share, at[10]; } shape[4][4];   // of a note's level: short, middle, long, a phrase's last
    double gap[5], breath[5], before[5], breathLoud[5], apart;
    double fall[5], drops, dropPitch;
};
struct Consonant { double first, last, quick, pulls, hums, bites; };
enum { SONG, FOLK, PATTER, POPULAR, STYLES_COUNT };
const Style& styleOf(int style);
const Consonant& consonant(int sound);
double draw(Chance& c, const double* at, double low = 0, double high = 1);
double wayTakes(const Style& h, double size, Chance& c, double strength); // s: from one note to the next
double bySound(double lasts, int sound, bool first, bool leaning, bool leads, double syllable, int style, double strength, Chance& c);

// How a note is to be sung, once the whole song is known. Times are in seconds
struct Reading {
    float strength = 0;                     // 0: as it is written
    uint8_t style = SONG;
    bool rests = false;                     // there is silence after its syllable
    bool ends = false;                      // it ends a phrase: a rest, a breath, or the song's end
    bool goesOn = false;                    // the next note carries its vowel on
    bool little = false, leans = false;     // a small word; the stressed part of one that is not
    bool leads = false, early = false;      // the song's first; its vibrato comes early
    uint32_t song = 0;
    int note = 0;
    const double* shape = nullptr;          // its level, at ten places
    double late = 0, breath = 0;            // how far off its beat; a breath taken after it, though none is written
    double loud = 0;                        // dB
    double holds = 0, held = 0, lasts = 0;  // how long this note is held, about; and all its syllable; with its consonants
    double inhale = 0, waits = 0, inhaleLoud = 0; // the breath before it: how long, how long before it, dB
    int step = 0, round = 0;                // the step of its pattern it stands at, and how many the pattern has
    bool on() const { return strength > 0; }
    bool begins() const { return on() && shape != nullptr; } // the first note of its syllable, as its pattern was read
};
// A song's notes in order of time, one voice
struct Heard {
    double start = 0, end = 0, midi = 60;
    bool carries = false;                   // it goes on with the vowel before it
    bool opens = false;                     // the score has a phrase begin here, and she breathes before it
    const Syllable* said = nullptr;
    std::string word;                       // the whole word it is part of
};
// `chance` is for the song's words; `over`: the song ends with its last note
std::vector<Reading> readSong(const std::vector<Heard>& notes, const Habits& habits, double lead, int style, double strength, uint32_t chance, bool over);

// By hand nobody knows what comes: what can be known of a note as it is struck. `over`: how far it is over the tune so
// far, in semitones; `again`: how many times running this same syllable has been sung
Reading atOnce(int style, double strength, uint32_t chance, int note, double over, bool stress, int again);

} // namespace singer
} // namespace s88
