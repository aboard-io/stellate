// THE SINGER's line (docs/SINGER.md, "In the engine"): one woman, singing one track.
//
// A song's notes are given to her a second and a half before they sound, and she plans, works out her frames and
// sings them. Played by hand she cannot know what comes: she begins 30 ms after a key, consonants first, and holds the
// vowel until the key is let go.
// Her clock is the samples': notes are taken and frames worked out at moments set by the notes, never by where a
// block of sound ends, so a line is the same in blocks of any size. No memory is asked for here and nothing is locked.
#pragma once
#include "SingerLife.h"

namespace s88 {
namespace singer {

constexpr double AHEAD = 1.5;               // s: how long before a song's note she hears of it

struct Manners {                            // what can be asked of her
    float breath = 0;                       // dB, on the breath in her vowels
    float effort = 0;                       // -5 .. 5: soft to strong
    float air = 0;                          // 0..1: the top her recordings do not have (over 7.5 kHz), made up
    double lead = 1;                        // how long her consonants are: 0 the least they can be, 1 as she speaks
    float bend = 0;                         // semitones
    Vibrato vibrato;
};
// The net's frame, with the pitch's say (f.hz) and what is asked of her
void dress(const Card& c, const float* net, const Manners& m, Frame& f);

// When a sound's voice is on: before frame `cut` of it, or from there
struct Turn {
    int cut = 0;
    bool from = true;
    bool at(int frame) const { return from ? frame >= cut : frame < cut; }
};
// The voice, on or off, from how sure the net is of each frame: once in a sound at the most, never a flicker
Turn decide(int sound, const float* sure, int frames);

// The song's tempo from one moment on: where it is, how fast, and the glide it may be in to another tempo
struct Pace {
    double clock = 0, pos = 0;              // a sample, and the place in the song then, in sixteenths
    double bpm = 120, goal = 120, slope = 0; // slope: BPM a sample, toward goal
    double unit = 1;                        // samples in a sixteenth at 1 BPM
    double posAt(double sample) const;
    double clockAt(double place) const;
};

class Line {
public:
    enum Kind { WORD, CARRY, BREATH };
    void reset();
    // a song's note: samples on the engine's clock. Notes come in order
    void sung(double start, double end, float midi, float level, Kind kind, const Syllable& s);
    void press(int key, float midi, float level, Kind kind, const Syllable& s);
    void lift(int key);
    void stop();                            // the transport stopped or jumped: what was to come is not sung
    void paced(double now, const Pace& was, const Pace& is); // the tempo changed: what is to come moves with it
    void forget(double from);               // a song's notes from here on are not to be sung after all
    // is there anything to sing, or still sounding?
    bool busy() const { return awake || nDue > 0 || nDone > 0; }
    bool holds() const { return nKeys > 0; }
    // n samples from `clock` on, added to out
    void add(const Card& c, const Studio& s, const Manners& m, float* out, int n, uint64_t clock);
    int late() const { return missed; }     // frames that were not ready in time
private:
    struct Due { double start = 0, end = 0; float midi = 60, level = 1; Kind kind = WORD; Syllable s; };
    struct Key { int key = 0; float midi = 60; };
    struct Ear : Net::Told {                // what the net is told: the plan and her small movements
        Line* line = nullptr;
        const Card* card = nullptr;
        int near = 0, last = -1;
        void input(int j, float* x) override;
    };
    static constexpr int PIECES = 12;       // a frame's work is done in so many pieces, evenly over its time
    static constexpr int DUE = 64, KEYS = 16;
    void wake(double at);
    void tick(const Card& c, const Studio& s, const Manners& m);
    void take(double now, const Card& card);
    // what she is told to sing: the plan, and the vowel a "-" goes on with
    struct Score { Planner plan; Syllable vowel; bool haveVowel = false; };
    void give(Score& to, const Due& d) const;   // (its times in seconds)
    void again(int keep);
    void byHand(double now);
    void work(const Card& c);
    Frame frameAt(const Card& c, const Manners& m, int j);
    double seconds(double sample) const { return (sample - origin) / rate; }

    // `begun` is the same score with only the notes that have started; `given` holds the ones since. A song that changes
    // its mind (forget) goes back to it
    Score score, begun, was;
    std::array<Due, DUE> given;
    int nGiven = 0, notes = 0;              // (and how many she was given in this line)
    double from = 0;                        // where the last was written
    uint32_t chance = 1;
    Net net;
    Walk walk;
    Sound sound;
    Life life;
    Ear ear;
    std::array<Due, DUE> due;
    int nDue = 0;
    std::array<Key, KEYS> keys;
    int nKeys = 0;
    // what the hands did since the last frame
    struct Done { enum What { PRESS, LIFT, STOP } what = PRESS; int key = 0; float midi = 60, level = 1; Kind kind = WORD; Syllable s; };
    std::array<Done, 16> done;
    int nDone = 0;

    bool awake = false;
    double origin = 0, rate = 48000;        // the sample her frame 0 stands at
    long piece = 0;                         // the next piece of work, counted from frame 0
    int frame = 0;                          // the frame that is sounding
    int near = 0, seam = -1000, missed = 0, lines = 0;
    int turned = -1;                        // the sound whose voicing was worked out last, and that
    int turnedFrom = 0;
    Turn turn;
    Frame last;
    std::array<float, 1024> samples;        // the frame that is sounding (a frame is 960 samples at 192 kHz)
    int played = 0, held = 0;
    float level = 1;
};

} // namespace singer
} // namespace s88
