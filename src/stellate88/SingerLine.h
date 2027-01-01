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
#include <atomic>
#include <bitset>

namespace s88 {
namespace singer {

constexpr double AHEAD = 1.5;               // s: how long before a song's note she hears of it

// A frame can straddle several callbacks and even a change of places.
// Hand out only the samples consumed now, before the line's filters.
struct VoiceSpatial {
    float* mono[CHORUS] = {};
    int count = 0;
    std::array<uint8_t, CHORUS> place {}; // where each of the line's singers stands
};

struct Manners {                            // what can be asked of her
    float vowel = 0;                        // 0 follows the words, otherwise the chosen vowel
    float breath = 0;                       // dB, on the breath in her vowels
    float effort = 0;                       // -5 .. 5: soft to strong
    float air = 0;                          // 0..1: the top her recordings do not have (over 7.5 kHz), made up
    float throat = 1.f;                     // multiplier on vocal tract length (1 = card's own; <1 shorter/brighter, >1 longer/darker)
    float open = 0.f;                       // -1..1: jaw opening (shifts F1 region smoothly)
    float tongue = 0.f;                     // -1..1: tongue front/back (shifts F2 region smoothly)
    float nasal = 0.f;                      // 0..1: velum nasal coupling
    double lead = 1;                        // how long her consonants are: 0 the least they can be, 1 as she speaks
    float bend = 0;                         // semitones
    Vibrato vibrato;
    float phrasing = 0;                     // 0..1: how much of a singer's own phrasing (SingerPhrase.h), and whose
    int style = 0;
    float opens = 0;                        // 0..1: how far a close vowel opens when it is held
    float one = 0;                          // 0..1: how far each held vowel comes to the card's own shape of it
    float spread = 0;                       // 0..1: how far his upper harmonics are out of step (Frame)
    bool precise = false; // microtonal intervals: steady automatic pitch gestures, preserve written expression
    bool clean = false;                     // a word's end is not left to hiss into the rest after it
    // a group (up to CHORUS): how far apart they are in time (0..1) and in tune (cents), how unlike their voices (0..2),
    // and how wide they stand (0..1)
    int singers = 1;
    int line = 0, lines = 1;                // of a choir with several kinds of voice: which this is, from the highest
    float scatter = 0, detune = 0, unlike = 1, wide = 0;
    const VoiceSpatial* spatial = nullptr;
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

// How one of a group differs from the first, who is the card's own voice: a throat longer or shorter (its resonances
// lower or higher), more breath, more effort, out of tune by habit, louder, and where that one stands
struct Person { float size, breath, effort, tune, level, place; };
const Person& person(int who);
// A group's chord, from the top, shared among its singers: a note to each as far as there are singers, the top ones first
Under shared(const float* notes, int count, int singers);
// Is a chord's note, by its place from the top, sung by this one of so many lines? With more lines than notes some double
bool sungBy(int note, int notes, int line, int lines);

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
    // room for one frame at this rate, and a place for each of `singers`. Off the audio thread; what there is stays
    explicit Line(double sampleRate = 192000, int singers = CHORUS) { room(sampleRate); if (singers > 1) company(); }
    void room(double sampleRate);           // (not while she sings: only a new rate changes anything)
    void company();                         // a group is wanted: the others are let in when they next may
    void reset();
    void sung(const Note& n, const Clock& c); // notes come in order
    void press(int key, float midi, float level, Kind kind, const Syllable& s);
    void lift(int key);
    void letGo();                           // every key comes up
    void release(const Studio& s, float* left, float* right, int n, float l, float r);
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
    // n samples from `clock` on, added to left and right. singers: how many lines the song has, which may all be behind at one moment.
    // begun: a line that should have begun before `clock` is sung as if it had (all of that work is done now: for a file)
    void add(const Card& c, const Studio& s, const Manners& m, float* left, float* right, int n, uint64_t clock, int singers = 1, bool begun = false);
    int late() const { return missed; }     // frames that were not ready in time
    int ready() const { return net.done() - frame; } // frames worked out ahead of the one that sounds
    // Phones sounding over [fromSample, fromSample + n), with block-relative times (s). Zero allocation.
    struct Cue { uint8_t sound = PAU, flags = 0; float t0 = 0, t1 = 0; };
    int cues(uint64_t fromSample, int n, const Card* c, Cue* out, int most) const;
    // Live vocal tract snapshot for the Pink Trombone sagittal view (44 areas in cm2, velum, voicing, formants).
    bool sightNow(const Manners& m, uint8_t& sound, float& voiced, float& f1, float& f2, float* area, float& velum) const;
private:
    float vowel = 0;
    struct Kept {
        Note note;
        double start = 0, end = 0;          // samples, by the clock as it last was
        double off = 0;                     // s: how far off the beat she takes it, once she has heard of it
        double soonest = NOT_YET;           // s: she heard of it too late to sing it before this
        bool heard = false;
    };
    static constexpr double NOT_YET = -1e9;
    double when(const Kept& k) const { return std::max(seconds(k.start) + k.off, k.soonest); } // s
    struct Key { int key = 0; float midi = 60; Under under; float part = 0; }; // (under, part: what a group sings to this key alone)
    // One who sings the line: the only one, or one of a group. All of them sing the net's frames, each in their own time
    struct Throat {
        Sound sound;
        Life life;
        Frame last;
        int near = 0;
        int turned = -1;                    // the sound whose voicing was worked out last, and that
        int turnedFrom = 0;
        Turn turn;
        float level = 0;
        int behind = 0;                     // of a group: frames after the first singer (before, under 0)
        float off = 0;                      // and cents off the note now
        std::array<float, BINS> from {};    // where in the envelope each level is taken from: another size of throat
    };
    struct Ear : Net::Told {                // what the net is told: the plan and her small movements
        Line* line = nullptr;
        const Card* card = nullptr;
        int near = 0, last = -1;
        float opens = 0;
        void input(int j, float* x) override;
    };
    static constexpr int PIECES = 12;       // a frame's work is done in so many pieces, evenly over its time
    static constexpr int NOTES = 64, KEYS = 16, DONE = 24;
    void wake(double at, const Kept* first);
    void tick(const Card& c, const Studio& s, const Manners& m, double now);
    void fade(const Pulse& c, const Studio& s);
    bool fades() const { return ending || tailAt < tailEnd; }
    void take(double now, const Card& card);
    // what she is told to sing: the plan, and the vowel a "-" goes on with
    struct Score { Planner plan; Syllable vowel; bool haveVowel = false; };
    void give(Score& to, const Kept& k) const;
    void goOn(double now, bool full = false);
    void again();
    void seat(int who, uint32_t seed);
    void drop(int from, int to);
    bool mute(const Kept& k) const { return (muted >> (k.note.track & 31)) & 1; }
    void byHand(double now, const Manners& m);
    void work(const Card& c);
    Frame frameAt(const Card& c, const Manners& m, int j, int who);
    int timeOf(const Manners& m, int j, int who);
    void sings(const Pulse& c, const Studio& s, float stand, float* const* to, int n, double into);
    float chordOf(Under& under) const;
    void chordNow(double when);
    double seconds(double sample) const { return (sample - origin) / rate; }

    // `begun` is the same score with only the notes that have started, but for the last of them, which is `latest`: its end
    // may yet move. The song's notes that have not started are kept in order, and the first nGiven of them are in `score` as
    // well, which can so be made again from `begun` at any time
    Score score, begun;
    std::array<Kept, NOTES> kept;
    int nNotes = 0, nGiven = 0;
    Kept latest;
    bool haveLatest = false;
    uint32_t muted = 0;
    int notes = 0;                          // how many she has heard of in this line
    double from = 0;                        // s: where the last was written
    uint32_t chance = 1;
    Net net;
    Walk walk;
    Throat leader;
    using Others = std::array<Throat, CHORUS - 1>;
    std::unique_ptr<Others> made;           // the rest of a group, once one is wanted,
    std::atomic<Others*> waiting { nullptr }; // handed to the audio thread
    Others* others = nullptr;               // and let in
    Throat& throat(int who) { return who == 0 ? leader : (*others)[size_t(who - 1)]; }
    int lineNow = 0, linesNow = 1;          // (which of a choir's lines this is)
    bool crowd() const { return group > 1 || linesNow > 1; }
    int group = 1;                          // how many of them sing,
    float wide = 0;                         // and how wide they stand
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
    int seam = -1000, missed = 0;
    int lines = 0;                          // begun since the last stop
    bool rested = false;                    // this one had the time before it for a breath
    int waits = 6, most = 8;                // the frames from a key to what it does, and the work she may do at once (shareOf)
    std::vector<float> separate[CHORUS], endingParts[CHORUS];
    int heldGroup = 0, tailGroup = 0;
    std::vector<float> samples[2], single;  // the frame that is sounding, left and right; and one of a group's
    int played = 0, held = 0;
    int rises = 0;                          // so many samples more until she is as loud as she is: she was let in late
    bool ending = false;                    // stopped: what sounded fades, in `tail`
    std::vector<float> tail[2];
    Pulse pulse {};
    int tailAt = 0, tailEnd = 0;
};

} // namespace singer
} // namespace s88
