// THE SINGER's line (docs/SINGER.md, "In the engine"): one woman, singing one track.
//
// A song's notes are given to her a second and a half before they sound, and she plans, works out her frames and
// sings them. Played by hand she cannot know what comes: she begins 30 ms or more after a key, consonants first, and holds the
// vowel until the key is let go.
// A song's notes are kept by their place in the song, and her plan is made from them. Whatever moves them (a tempo, a
// pattern that takes over, a mute, a key played by hand) throws away what is planned and has not begun, and it is
// planned again; a jump throws away everything.
// Her clock is the samples': notes are taken and frames worked out at moments set by the notes, never by where a
// block of sound ends, so a line is the same in blocks of any size. No memory is asked for here and nothing is locked.
#pragma once
#include "SingerLife.h"
#include <bitset>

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
    float phrasing = 0;                     // 0..1: how much of a singer's own phrasing (SingerPhrase.h), and whose
    int style = 0;
};
// The net's frame, with the pitch's say (f.hz) and what is asked of her
void prepareLine();                         // what is worked out once, before any sound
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
    double clockAt(double place) const;
};

// Where a place in the song (in sixteenths) is on the engine's clock: a sample
struct Clock {
    virtual ~Clock() = default;
    virtual double at(double place) const = 0;
};

class Line {
public:
    enum Kind { WORD, CARRY, BREATH };
    struct Note {                           // a song's
        double place = 0, length = 4;       // sixteenths
        double step = 0;                    // the place it is written at, before any swing
        float midi = 60, level = 1;
        Kind kind = WORD;
        int track = 0;                      // whose pattern it is in
        Syllable s;                         // (s.note: the sound she sings it with)
    };
    void reset();
    void sung(const Note& n, const Clock& c); // notes come in order
    void press(int key, float midi, float level, Kind kind, const Syllable& s);
    void lift(int key);
    void letGo();                           // every key comes up
    void stop();                            // the transport stopped or jumped: she fades at once, and what was to come goes
    void resumes() { lines = 1; }           // (after a stop) the song goes on from inside: she has sung before, and breathes
    void hush();                            // silence at once. A song's next notes are still sung
    // each block, before its notes: where the song is now, and which tracks are muted (a bit for each)
    void heed(const Clock& c, double now, uint32_t muted);
    void forget(double step, int track);    // a track's notes from here on are not to be sung after all (-1: any track's)
    // the place the last note of a track's that has begun is written at (far back: none has)
    double begunAt(int track) const { return haveLatest && latest.note.track == track ? latest.note.step : -1e300; }
    // is there anything to sing, or still sounding?
    bool busy() const { return awake || nNotes > 0 || nDone > 0 || fades(); }
    bool holds() const { return down.any(); } // a key is down
    int singsWith() const;                  // the sound (Syllable::note) of what she sings now, or is about to
    // n samples from `clock` on, added to out. singers: how many the song has, who may all be behind at one moment.
    // begun: a line that should have begun before `clock` is sung as if it had (all of that work is done now: for a file)
    void add(const Card& c, const Studio& s, const Manners& m, float* out, int n, uint64_t clock, int singers = 1, bool begun = false);
    int late() const { return missed; }     // frames that were not ready in time
    int ready() const { return net.done() - frame; } // frames worked out ahead of the one that sounds
private:
    struct Kept {
        Note note;
        double start = 0, end = 0;          // samples, by the clock as it last was
        double off = 0;                     // s: how far off the beat she takes it, once she has heard of it
        double soonest = NOT_YET;           // s: she heard of it too late to sing it before this
        bool heard = false;
    };
    static constexpr double NOT_YET = -1e9;
    double when(const Kept& k) const { return std::max(seconds(k.start) + k.off, k.soonest); } // s
    struct Key { int key = 0; float midi = 60; };
    struct Ear : Net::Told {                // what the net is told: the plan and her small movements
        Line* line = nullptr;
        const Card* card = nullptr;
        int near = 0, last = -1;
        void input(int j, float* x) override;
    };
    static constexpr int PIECES = 12;       // a frame's work is done in so many pieces, evenly over its time
    static constexpr int NOTES = 128, KEYS = 16, DONE = 32;
    void wake(double at, const Kept* first);
    void tick(const Card& c, const Studio& s, const Manners& m, double now);
    void fade(const Card& c, const Studio& s);
    bool fades() const { return ending || tailAt < tailEnd; }
    void take(double now, const Card& card);
    // what she is told to sing: the plan, and the vowel a "-" goes on with
    struct Score { Planner plan; Syllable vowel; bool haveVowel = false; };
    void give(Score& to, const Kept& k) const;
    void goOn(double now, bool full = false);
    void again();
    void drop(int from, int to);
    bool mute(const Kept& k) const { return (muted >> (k.note.track & 31)) & 1; }
    void byHand(double now, const Manners& m);
    void work(const Card& c);
    Frame frameAt(const Card& c, const Manners& m, int j);
    double seconds(double sample) const { return (sample - origin) / rate; }

    // `begun` is the same score with only the notes that have started. The song's notes that have not are kept in order:
    // the first nGiven of them are in `score` as well, which can so be made again from `begun` at any time
    Score score, begun, before, was;
    std::array<Kept, NOTES> kept;
    int nNotes = 0, nGiven = 0;
    Kept latest;                            // the last that began (`before` is without it): its end may yet move
    bool haveLatest = false;
    uint32_t muted = 0;
    int notes = 0;                          // how many she has heard of in this line
    double from = 0;                        // s: where the last was written
    uint32_t chance = 1;
    Net net;
    Walk walk;
    Sound sound;
    Life life;
    Ear ear;
    std::array<Key, KEYS> keys;
    int nKeys = 0;
    float tune = 0;                         // about where the keys have been, for how loud a high one is
    int struck = 0, repeats = 0;             // keys so far; how many times running she has sung the last one's syllable
    Syllable lastSaid;
    std::bitset<128> down;                  // the keys as they are now, whatever she has yet heard of
    bool loose = false;                     // some came up that nothing in `done` says
    // what the hands did since the last frame
    struct Done { enum What { PRESS, LIFT } what = PRESS; int key = 0; float midi = 60, level = 1; Kind kind = WORD; Syllable s; };
    std::array<Done, DONE> done;
    int nDone = 0;

    bool awake = false;
    uint64_t heardTo = 0;                   // the sample after the last she was asked for
    int with = 0;
    double origin = 0, rate = 48000;        // the sample her frame 0 stands at
    long piece = 0;                         // the next piece of work, counted from frame 0
    int frame = 0;                          // the frame that is sounding
    int near = 0, seam = -1000, missed = 0;
    int lines = 0;                          // begun since the last stop
    bool rested = false;                    // this one had the time before it for a breath
    int waits = 6, most = 8;                // the frames from a key to what it does, and the work she may do at once (shareOf)
    int turned = -1;                        // the sound whose voicing was worked out last, and that
    int turnedFrom = 0;
    Turn turn;
    Frame last;
    std::array<float, 1024> samples;        // the frame that is sounding (a frame is 960 samples at 192 kHz)
    int played = 0, held = 0;
    int rises = 0;                          // so many samples more until she is as loud as she is: she was let in late
    bool ending = false;                    // stopped: what sounded fades, in `tail`
    std::array<float, 2048> tail;
    int tailAt = 0, tailEnd = 0;
    float level = 1;
};

} // namespace singer
} // namespace s88
