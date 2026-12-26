// SMART MIX's unmasking: which parts are lost under the others, and the least that lets them through. What each part has in
// each third of an octave, at each ear, was heard while the song was played (SmartListen.cpp). A fader and an EQ do to that
// what arithmetic says they do, so moves are weighed here, without playing anything again.
//   how clear   the share of a part that stands out: in each band and moment, from 0 when it is 15 dB under what else is
//               there to 1 when it is 15 dB over (the Speech Intelligibility Index's measure, ANSI S3.5), at the better ear
//   the moves   one bell a part, where the part has none set: 4 dB at most, 3 on drums and bass; then, for one still
//               lost, up to 3 dB over its place. Nothing for a part that is clear enough. A singer's and a lead's own EQ
//               are left alone: the others make room
#pragma once
#include "Json.h"
#include "Model.h"
#include <vector>

namespace s88 {
namespace smart {

struct Sight { // the bands of each part, a moment at a time
    static constexpr int NB = 24; // thirds of an octave from 63 Hz
    static constexpr double lo = 63;
    static double hz(int b);
    int nt = 0, frames = 0;
    std::vector<float> e; // [frame][part][ear][band], power
    float* at(int f, int t, int ear) { return &e[size_t(((f * nt + t) * 2 + ear) * NB)]; }
    const float* at(int f, int t, int ear) const { return &e[size_t(((f * nt + t) * 2 + ear) * NB)]; }
};

struct Clear {
    struct Bell { double db = 0, hz = 0; int by = -1; bool own = false; }; // (by: the part it makes room for, or is lost under)
    std::vector<Bell> bells;
    std::vector<double> raise, before, after;
};
// loud: each part's loudness as it was heard; want: the loudness it is going to. was, now: each part's EQ then, and by the rules
struct ClearIn {
    const Song& was;
    const Song& now;
    const Sight& sight;
    std::vector<double> loud, want;
    std::vector<int> role;       // Mix.h's, -1 for a part that does not sound
    std::vector<char> back;      // (a choir, a second voice or a lead beside a singer: it may be raised)
};
Clear clearPlan(const ClearIn& in);

// THE SINGER is placed by her words and not by her loudness: they are followed when enough of what tells them apart, most
// of it from 1 to 4 kHz, stands clear of what is played under it. (The same measure: 15 dB either way, a band's share the
// Speech Intelligibility Index's.) WORDS_CLEAR is where she was put by ear in five songs (docs/SINGER.md, "In the mix")
constexpr double WORDS_CLEAR = 0.55;
constexpr double WORDS_DOWN = 3; // dB she may come down from her place when they are clear already: she still leads
struct Words {
    int her = -1;               // the track of the one who sings the words, by herself; -1: nobody does
    std::vector<char> under;    // the parts she has to come through. (Not those who sing: the same words, or an answer)
    static Words of(const Song& s);
    // how clear they are while she sings, with each part `moved` by so many dB since it was heard, and she by `more`
    double clear(const Sight& s, const std::vector<double>& moved, double more = 0) const;
    // dB she is to be brought up (less than 0: down) for them to be followed
    double move(const Sight& s, const std::vector<double>& moved) const;
};

} // namespace smart
} // namespace s88
