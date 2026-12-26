// SMART MIX by the notes: an engineer's rules, worked from the score, with no audio made. SmartListen.h plays the song and
// meters each part, and hands that in as opts.heard: then the levels are what was heard, and only the function, the EQ
// and the arrangement come from here. Alone, this is what BUILD uses, and what is left when nothing can listen.
//
//   the premise   every factory sound is levelled to one loudness (tools/level_presets.cpp: -20 LUFS, C3 at velocity
//                 100, the track at 100; ctest s88levels holds them there), as a manual's sounds were. So a fader says
//                 how loud a part is, and SMART MIX never asks what a sound is made of.
//   the notes     every section of the song as its scene places the patterns (renderPattern: the notes as played,
//                 mangles, lanes on velocity and follow, pads muted by the scene or a lane; note data). For each part:
//                 its range (lowest, 10th, median, 90th percentile, highest note), how many notes sound at once (its
//                 chords; a kit's hits a beat), its velocities, the time between its notes, the beats it plays in.
//   the function  its role (Mix.h inferRole: DRUMS, BASS, LEAD, VOICE, PAD, KEYS, OTHER) and the role's place against
//                 the drums (ROLE_TARGET_DB, or a genre's profile), the arrangement (fewer parts: the keys and pads up).
//   the level     a part's loudness by rule: its fader, its LEVEL lanes, its velocities, its chords (+3 dB a doubling),
//                 a kit's hits a beat, its register (under C2 the ear and the meter hear less: -2 dB an octave). The
//                 faders go to the places, with the leveller's dead band; the master's trim to the target from the parts'
//                 sum and the share of the song each plays.
//   the EQ, the dynamics: SmartEq.h, from the same notes and roles.
// Deterministic; a millisecond or two.
#pragma once
#include "Json.h"
#include "Model.h"
#include "Mix.h"
#include "SmartEq.h"
#include <vector>

namespace s88 {
namespace smart {

// the leveller's dead band (SMART MIX and tools/level_presets.cpp): a track within 1.5 LU of its place is left; past
// 2 it is brought to 1.0 of it; between, the move ramps up from nothing (so a hair past the edge moves a hair, and a
// second run moves nothing to speak of). off: LU above its place; the move, LU up
inline double deadBandMove(double off) {
    const double a = off < 0 ? -off : off, m = a <= 1.5 ? 0.0 : a < 2.0 ? (a - 1.5) * 2 : a - 1.0;
    return off < 0 ? -m : m;
}

// the rules' numbers (a card's, not fitted to anything)
constexpr double REF_LUFS = -20;         // a levelled sound, C3 at velocity 100, its track at 100 (tools/level_presets.cpp)
constexpr double LOW_REGISTER_DB = 2;    // dB less an octave under C2 (36), where a part's notes sit
constexpr double CHORD_DB = 3;           // dB more a doubling of the notes sounding at once
constexpr double KIT_HITS = 2;           // a kit's hits a beat its level is reckoned at (more: louder, 3 dB a doubling)

// where each role sits against the drums (dB). Voice, bass and drums from mixes engineers made: a lead vocal 2.7 LU under
// the whole mix (give or take 1.6), a drum kit 6.5 to 8.5 under, a bass 8 to 9 under (De Man, Leonard, King and Reiss,
// ISMIR 2014; De Man's thesis, 2017, table 6.1). A tune nobody sings goes between the voice and the drums. Keys, pads
// and the rest have no such figure: they are as far down as they can go and still come through (tools/smart_lab.cpp
// counts the buried)
//                                        auto drums bass lead voice pad  keys  other
constexpr double PLACE_DB[ROLE_COUNT] = { -5, 0, -1, 2, 4.5, -4, -3, -5 };
constexpr double GUITAR_DB = -1;         // a guitar that is not the lead: half of a rock band, not a keyboard
constexpr double LEAD_BACK_DB = 4;       // a lead beside a singer
constexpr double CHOIR_BACK_DB = 6;      // a choir beside a singer

// a part, from its notes
struct Part {
    int role = ROLE_OTHER;
    bool sounds = false;      // it plays in the window and is not muted
    bool drums = false, kick = false; // a kit; one with a kick on a pad
    double activity = 0;      // the share of beats it plays in
    int lo = -1, p10 = -1, med = -1, p90 = -1, hi = -1; // its notes (pitched: the pitch it sounds, octave layers in; -1 none)
    double lowHz = 0;         // the lowest pitch it sounds (Hz; 0: a kit or none)
    double poly = 0;          // notes sounding at once while it plays (pitched); a kit's hits a beat
    double velMean = 0, velLo = 0, velHi = 0; // its velocities: mean, 10th and 90th percentiles
    double ioi = 0;           // the median time between its notes' onsets (s)
    double laneDb = 0;        // its LEVEL lanes against its fader (dB, time-weighted over what it plays; 0 without)
    bool laned = false;
    double ruleDb = -100;     // its loudness by rule while it plays (LUFS-like, at its strip's output, fader in)
    double inDb = -100;       // the same before its inserts, fader, lanes and group: what an insert hears
    std::vector<char> beats;  // the beats it plays in
};
struct Parts {
    std::vector<Part> tracks;
    double beats = 0, seconds = 0;
};
// the parts of a song (maxSecs > 0: its first maxSecs only)
Parts analyze(const Song& s, double maxSecs = 0);
// the share of a's beats b plays in too
double together(const Part& a, const Part& b);

// {ops: [...], report: {...}}: the levels, the EQ, the inserts and song.mix.gain for the screen to apply as one step
// (opts: {target LUFS, profile, places, arrangement 0, eq 0, inserts 0, levels 0, seconds}). doc: the song's JSON (the ops'
// paths), s: as parsed
Json smartMix(const Song& s, const Json& doc, const Json& opts);

// The effects pack's inserts and the sends' programs as inserts (section 37): what one does to a track's level at its
// MIX, dB of power, over a sound held through it (a chord at -18 dBFS). Its wet, as a power against the track's, and
// whether the wet goes with the dry (a gain, a filter: amplitudes add) or not (a shifted voice, a tail: powers add).
// 0 for any other type. (The DSP's own arithmetic: SMART MIX counts an insert's gain as a manual would print it.)
struct PackLevel { double wet = 1; bool correlated = true; bool known = false; };
PackLevel packLevel(int type, const float* p);
double insertLevelDb(const InsertSlot& in);
// a send slot of the pack (SPRING .. RESONATOR): its output's power against its input's, dB (its RETURN apart)
double packSendDb(const FxSlot& x);

} // namespace smart
} // namespace s88
