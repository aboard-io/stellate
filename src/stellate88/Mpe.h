// Per-note expression: MPE in (MIDI Polyphonic Expression, the MMA's RP-053) and the curves a note carries in the song.
// Each note has three dimensions of its own: BEND (semitones), PRESSURE (0..127) and SLIDE (CC 74, 0..127, 64 its rest).
//   live: a zone's member channels each carry one note; what arrives on the channel moves that note's voices
//   (Engine::mpeMessage, Mpe.cpp). A zone is set by the MPE Configuration Message (RPN 6 on channel 1 or 16) or by the
//   `mpe` command; its master channel is an ordinary channel (the tracks on it, or the selected one, take the zone's notes)
//   recorded: a pattern note's "x": { b: [t, v, ...], p: [...], y: [...] }, t in the track's steps from the note's start,
//   read in straight lines between points, the last held
#pragma once
#include "Expr.h"
#include "Midi2Ump.h"
#include <cstddef>
#include <cstdint>
#include <utility>
#include <vector>

namespace s88 {

class Json;

enum ExprDim { XD_BEND, XD_PRESS, XD_SLIDE, XD_COUNT };
constexpr float SLIDE_REST = 64;

struct NoteExpr {
    static constexpr int maxPts = 128;    // a curve's points
    static constexpr float maxT = 1023;   // steps
    struct Pt { uint16_t t = 0; int16_t v = 0; }; // t: 64ths of a step; v: hundredths
    uint8_t n[XD_COUNT] = {};
    Pt p[XD_COUNT][maxPts];
    float at(int dim, float t, int& seg) const; // seg: the caller's place, only ever going on
};
constexpr int maxNoteExprs = 4096; // the notes of a track that can carry curves

bool noteExprFrom(const Json& x, NoteExpr& out); // false: nothing in it
// a recorded gesture (t, v) thinned to the fewest points that keep it within tol, at most NoteExpr::maxPts
std::vector<std::pair<float, float>> thinCurve(const std::vector<std::pair<float, float>>& in, float tol);
// a note's "x" from three recorded gestures; null when none of them leaves its rest
Json noteExprJson(const std::vector<std::pair<float, float>>* dims);

// what a voice's note is doing: from a member channel (LIVE), or from its curves (CURVE)
struct VoiceExpr {
    enum Mode : uint8_t { NONE, LIVE, CURVE };
    uint8_t mode = NONE, src = 0; // (LIVE: the channel it follows)
    bool fresh = false;
    float t = 0;               // CURVE: steps since the note started
    int seg[XD_COUNT] = {};
    float now[XD_COUNT] = { 0, 0, SLIDE_REST }; // glided over 4 ms; kept as they are once the note is let go
};
struct KeyExpr { bool on = false; float v[XD_COUNT] = { 0, 0, SLIDE_REST }; };
// every key's own values that a hand has said something about lately, by its track, its channel and its note: one table
// for the instrument, as few keys are ever down together. A key not in it is at rest. (A key takes the place of the one
// in its row longest untouched.)
class KeyExprs {
public:
    const KeyExpr& get(int t, int src, int n) const { const Place* p = find(id(t, src, n)); return p != nullptr ? p->k : rest; }
    KeyExpr& put(int t, int src, int n) {
        const int32_t who = id(t, src, n);
        Place* p = const_cast<Place*>(find(who));
        if (p == nullptr) {
            Place* row = at + rowOf(who);
            p = row;
            for (int i = 1; i < WAYS; ++i) if (row[i].when < p->when) p = &row[i];
            p->who = who;
            p->k = KeyExpr();
        }
        p->when = ++clock;
        return p->k;
    }
private:
    static constexpr int ROWS = 64, WAYS = 6;
    struct Place { int32_t who = -1; uint32_t when = 0; KeyExpr k; };
    static int32_t id(int t, int src, int n) { return (t * 17 + src) * 128 + (n & 127); }
    static size_t rowOf(int32_t who) { return size_t((uint32_t(who) * 2654435769u) >> 26) * size_t(WAYS); }
    const Place* find(int32_t who) const { const Place* row = at + rowOf(who); for (int i = 0; i < WAYS; ++i) if (row[i].who == who) return &row[i]; return nullptr; }
    Place at[ROWS * WAYS];
    uint32_t clock = 0;
    KeyExpr rest;
};

// the zones, and what each channel last said (the audio thread's)
struct MpeState {
    int lower = 0, upper = 0;      // member channels in each zone; 0: no zone, every channel an ordinary one
    float range[17];               // each channel's bend range, semitones
    float ch[17][XD_COUNT];        // a member channel's values, for the note that starts next on it
    uint16_t bend14[17];
    uint8_t rpn[17][2];            // the parameter chosen (MSB, LSB); 127 127 none
    float noteExprVal[17][128][XD_COUNT]; // full-resolution MIDI 2.0 per-note bend (semis), pressure (0..127), timbre (0..127)
    float noteVel[17][128];        // 16-bit normalized velocity (0..1) from MIDI 2.0 UMP
    uint8_t noteActive[17][128];   // 1 while held via UMP Note On
    MpeState();
    void clearExpression();
    int master(int c) const { return lower > 0 && c >= 2 && c <= 1 + lower ? 1 : upper > 0 && c <= 15 && c >= 16 - upper ? 16 : c; }
    bool member(int c) const { return master(c) != c; }
    void zone(int masterCh, int members, float bend = 48, float masterBend = 2); // the newer zone takes channels from the older

    // Feeds one or more MIDI 2.0 UMP packets (MT 0x4 64-bit / MT 0x2 32-bit translated) directly
    // at full floating-point per-note pitch, pressure, and timbre resolution (no 7-bit stepping).
    // Returns the number of 32-bit words consumed.
    size_t feedUmp(const uint32_t* words, size_t wordCount);

    float noteBend(int ch, int note) const;         // semitones
    float notePressure(int ch, int note) const;     // 0..127 float
    float notePressureNorm(int ch, int note) const; // 0..1 float
    float noteTimbre(int ch, int note) const;       // 0..127 float (64 = rest)
    float noteTimbreNorm(int ch, int note) const;   // 0..1 float (~0.5 = rest)
    float noteVelocity(int ch, int note) const;     // 0..1 float (16-bit resolution)
    bool isNoteActive(int ch, int note) const;
};

using Mpe = MpeState;

} // namespace s88
