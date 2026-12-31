// Mangles (docs/STELLATE88.md section 4): MIDI generators and rewriters, a list per track, run in the engine in
// real time on the pattern's notes (a bar at a time) and on notes played live (a note at a time).
//
// A bar is built from the pattern's notes (chance, conditions and ratchets resolved, deterministically), then each
// mangle in the list, in order, changes the bar's list of notes. Randomness comes from a hash of the song's seed,
// the track, the bar and the note, so a bar always comes out the same: a BAKE is what playback plays.
//
// Live notes take the same list a note at a time: the rewriters that work on one note apply; an ARP collects
// them and plays them on the step clock; the other generators and DEVELOP let them pass.
#pragma once
#include "Model.h"
#include <cmath>
#include <cstdint>
#include <string>

namespace s88 {

enum MangleType {
    MG_EUCLID, MG_GROOVE, MG_ARP, MG_PROGRESSION, MG_ACID, MG_THEME,
    MG_FOLLOW, MG_SCALE, MG_CHORD, MG_HARMONY, MG_STRUM, MG_OCTAVE, MG_SLIDE, MG_VELOCITY, MG_HUMANIZE, MG_THIN,
    MG_ROLL, MG_ECHO, MG_DEVELOP, MG_JOIN, MG_SPLIT, MG_USER, MG_COUNT
};
// The note microcode (49, MANGLER DESIGN). Ops: integer arithmetic (32-bit, wrapping; a division by 0 is 0,
// MOD floored), and the music's: HASH a die 0..99, SNAP into the scale, DEG scale degrees up or down, TONE a chord tone;
// EMIT a: more than one note of one (R[a] copies: while COPY + 1 < R[a], the note so far is sent and the program runs
// again for the next copy); DIGIT a table of digits (digit b of a); FADE 1000 softened a% b times over (55), SEMIS key a moved by b half steps.
enum NoteOp : uint8_t { NO_CONST, NO_IN, NO_ADD, NO_SUB, NO_MUL, NO_DIV, NO_MOD, NO_AND, NO_OR, NO_XOR, NO_SHL, NO_SHR, NO_MIN, NO_MAX, NO_ABS,
    NO_LT, NO_EQ, NO_SEL, NO_HASH, NO_SNAP, NO_DEG, NO_TONE, NO_EMIT, NO_DIGIT, NO_FADE, NO_SEMIS, NOTE_OPS };
// IN's inputs: the note (a drum track's pad; a generator's -1), its velocity, where it starts and how long it is (in
// twelfths of a step), its place among the bar's notes and how many there are (a generator: the step, the steps), the
// bar, the steps a bar, the chord's root (0..11, at the note; a key modulo the octave's keys, where those are not twelve), its accent (0 or 1), the mangle's four settings (0..127),
// which copy of the note this run is (0 the first: EMIT), the number of keys in an octave
enum NoteIn : uint8_t { NI_NOTE, NI_VEL, NI_START, NI_LEN, NI_INDEX, NI_COUNT, NI_BAR, NI_STEPS, NI_ROOT, NI_ACCENT, NI_K0, NI_COPY = NI_K0 + 4, NI_OCTAVE, NOTE_INS };
// An empty string if a program is good, else why not; a song's design read (bad: ok false, so the mangle passes its notes)
const char* noteVerify(const NoteProg& p);
NoteProg noteProgFromJson(const Json& m);
// One run (a copy: in[NI_COPY]): the inputs, the dice's salt, the scale and the chord at the note. out: note, velocity,
// shift, length (R0..R3). True where an EMIT ended it: another copy follows
bool noteRun(const NoteProg& p, const int32_t* in, uint32_t salt, int key, const std::vector<int>& scale, const Chord& ch, int32_t* out, const KeyOctave* oct);
enum DevelopWord { DW_AGAIN, DW_UP, DW_SLOW, DW_HEAD, DW_FLIPPED, DW_BACKWARDS, DW_OCTAVES, DW_BUSIER, DW_SPARSER, DW_HALF, DW_PEDAL, DW_WALKS, DW_EIGHTHS,
    DW_GROWS, DW_LANDS, DW_CARRIES, DW_ANSWER, DW_SHORTER, DW_LATER, DW_LONGER, DW_DOUBLED, DW_PICKUP, DW_NOPICK, // (section 28: the band's other words)
    DW_PADS, DW_RINGS, DW_CHUGS, DW_PICKS, DW_HATS, DW_RIDE, DW_FILL, DW_STOPS, DW_OUT, DW_COUNT };

struct MangleParam { const char* id; const char* label; float min, max, def; const char* list; const char* help; }; // list: '|'-separated labels, the value an index
struct MangleInfo {
    const char* name;
    const char* kind;  // "gen" or "rew"
    int modes;         // bit (1 << track mode): 1 POLY, 2 MONO, 8 DRUMS
    const char* text;  // the text field's id ("text"), or nullptr
    const char* textDef, *textDrums, *textHelp;
    int np;
    MangleParam p[mangleParams];
    const char* help;
};
extern const MangleInfo MANGLES[MG_COUNT];
int mangleTypeIndex(const std::string& name);
std::string manglesTableJson(); // MANGLES as JSON, the same shape as model.js's M.MANGLES

// A note going through the mangles. t and len are in the track's steps from the start of the bar (live: from now);
// len < 0 is a live note held until its key is let go. On a drum track n is the pad.
struct MNote {
    float t = 0, len = 1;
    int16_t n = 60;
    uint8_t v = 100, flags = 0; // flags: G slide, A accent, FILL only on a fill, NOFILL only off one
    int16_t u = -1, lead = -1;  // the syllable it sings (Track::words; -1: the vowel before, carried on), its consonants' lead (ms)
    int16_t x = -1;             // its curves (Track::exprs)
    uint8_t rv = 64;            // its release velocity (section 57.3)
    uint8_t j = 0;              // how a bow joins it (ScorePlayer.h Join)
    enum : uint8_t { G = 1, A = 2, FILL = 4, NOFILL = 8, SWAY = 16, MORE = 32 }; // (SWAY: one of a roll, which is played with the swing wherever in its step it falls; MORE: not a roll's first)
};
// a place on a third of a beat of four, or of one sixteenth: a triplet's, written so, which has its long and short already
inline bool onThird(double at) { const double f = at - std::floor(at); return std::fabs(f - 1 / 3.0) < 0.006 || std::fabs(f - 2 / 3.0) < 0.006; }

struct NoteList {
    static constexpr int cap = 384;
    MNote e[cap];
    int n = 0;
    void clear() { n = 0; }
    bool add(const MNote& x) { if (n >= cap) return false; e[n++] = x; return true; }
    void sort(); // by time, then pitch (no allocation)
};

// What a mangle needs to know about where it is
struct MangleCtx {
    const Song* song = nullptr;
    const Track* track = nullptr;
    int t = 0, mode = 0;
    long bar = 0;       // the bar counted from the start (the chord track, cycles, the dice)
    int steps = 16;     // track steps in a bar
    double D = 1;       // sixteenths per track step
    double bpm = 120;
    Chord chord, next;  // the chord track at the bar's first beat, and at the next bar's
    Chord under[16];    // the chord track at each sixteenth of the bar (half a 3/4 bar, or a bar of 7/8, ends inside a beat)
    Chord home;         // the scene's home chord: its sequence's first (what the patterns are written against)
    const std::vector<MangleDef>* mangles = nullptr; // the list that runs: the pattern's (or, live, the one playing)
    int scene = -1;     // the scene whose chords these are, and the bar into it
    long sceneBar = 0;
    const Pattern* pattern = nullptr; // the pattern the bar starts in, for its mangle lanes
    int local0 = 0, pass0 = 0;        // ... its step and pass there
    bool live = false;
    const NoteList* carry = nullptr; // the bar before's notes still sounding into this one (t from this bar's start)
    // notes held live (MIDI, the screen's keys) into the ARP at mangle index liveStage: while the transport plays, that
    // ARP plays them and the pattern's held notes as one set (none in a bake, so a bake is still what playback plays)
    const int* liveHeld = nullptr;
    const int* liveVel = nullptr;
    int nLive = 0, liveStage = -1;
    int layer = -1;     // a MANGLE operator's chain (its lifted operator, 0..3): its own dice; -1 the pattern's
};

// The chord track for a bar of a scene: c.chord, c.next and c.under from the scene's sequence (sceneBar bars into it)
void chordsForBar(const Song& s, int scene, long sceneBar, MangleCtx& c); // (sets c.scene and c.sceneBar too)
// the chord at a note's time in the bar (track steps)
const Chord& chordAtStep(const MangleCtx& c, float t);

// One bar of a track: the source notes from the pattern(s), then the mangles. getStep(k, pat, local, pass) says which
// pattern plays track step k (false: nothing). scratch is working space.
struct BarSource {
    virtual ~BarSource() = default;
    virtual bool step(long k, int& pat, int& local, int& pass) const = 0;
    virtual long before(long) const { return 0; } // the passes of that pattern in the song's earlier sections
};
// preFollow (optional): the bar's notes after the mangles and before the track follows the chords (a MANGLE operator's
// chain that follows them itself takes those)
void buildBar(const MangleCtx& c, const BarSource& src, long kStart, NoteList& out, NoteList& carryOut, NoteList& scratch, NoteList* preFollow = nullptr);
// A MANGLE operator's layer for a bar (docs/STELLATE88.md 1): the track's bar (in: as it plays, or before the follow when
// the layer's chain follows the chords itself) through the layer's chain, as a POLY track's, with its own dice. carry: the
// layer's notes of the bar before still sounding (its ARP holds them); carryNext gets this bar's. plays: a pattern plays
// (a rest: the layer rests too, but for an ARP's live notes, c.nLive). c's live fields are the layer's (or none)
void layerBar(const MangleCtx& c, const OpLayer& L, const NoteList& in, bool plays, const NoteList& carry, NoteList& out, NoteList& carryNext, NoteList& scratch);
// The mangles only (on a list already gathered)
void runMangles(const MangleCtx& c, NoteList& io, NoteList& scratch);

// Live: one stage on a list of notes that just arrived (t from now). Returns false for an ARP (it collects).
bool mangleLive(const MangleDef& m, int index, const MangleCtx& c, NoteList& io, NoteList& scratch, uint32_t dice);

// ARP: the held notes in the order the mode plays them, for tick number tick (abs). out gets the notes of this tick.
void arpTick(const MangleDef& m, const int* held, const int* heldVel, int nheld, long tick, uint32_t seed, int* out, int* outVel, int& nout, int per);

// Render: what pattern p of track t plays from its launch, mangles, lanes and humanize included, the same code and the
// same dice as playback (the screen's ghost notes): bars bars (0: the pattern's length, or the mangles' cycle up to 64
// steps), over scene `scene`'s chords (-1: the first scene that plays p on t). Notes: {s, n, l, v, p, c, r, o, g, a}.
// layer: a MANGLE operator's layer's notes (Track::layers, the track's own patch's) instead of the track's (-1)
Json renderPattern(const Song& s, int t, int p, int bars, int scene, int& len, int layer = -1);
// where scheduleStep puts a note's humanize (both use it, so a render is what plays)
void humanizeNote(const Song& s, int t, long k0, int i, double D, float human, double& at, int& vel);

inline uint32_t hash32(uint32_t a, uint32_t b = 0, uint32_t c = 0, uint32_t d = 0) {
    uint32_t h = a * 0x9E3779B1u ^ (b + 0x7F4A7C15u) * 0x85EBCA77u;
    h ^= h >> 15; h *= 0xC2B2AE3Du; h ^= c * 0x27D4EB2Fu + (h >> 13);
    h *= 0x165667B1u; h ^= d * 0x9E3779B1u + (h >> 16); h *= 0x85EBCA77u; h ^= h >> 13;
    return h;
}
inline float hash01(uint32_t h) { return float(h >> 8) / float(1 << 24); }

} // namespace s88
