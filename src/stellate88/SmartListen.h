// SMART MIX's ears: the song played through an engine nobody is hearing, each part metered at its strip and the master at
// the output. The notes say what to play: each different scene once, not the whole song, every scene counted for as
// many bars as the song gives it. SmartMix.h turns what is heard into faders. A fader comes after a part's inserts, so
// what a move does is known before it is made: nothing here is fitted, and nothing is tried until it sounds right.
#pragma once
#include "Json.h"
#include "SmartClear.h"
#include <vector>

namespace s88 {
class Studio;
namespace smart {

// loudness (ITU-R BS.1770, gated) from 100 ms steps of K-weighted energy, each step counted w times
struct Heard {
    bool ok = false;
    std::vector<double> tracks; // LUFS at each strip while the part plays, its fader and lanes in; -100 when silent
    double master = -100;       // LUFS at the output, its limiter and trim in
    double dry = -100;          // the same before the master's chain
    double seconds = 0;         // how much was played
    Json json() const;
    static Heard from(const Json& j);
};

// most: seconds to play at most; enough: seconds of each part's own playing to hear before anything else. Takes st over: it holds doc afterwards, stopped. Never the engine being listened to
// sight: the bands of every part, for the unmasking, if wanted
Heard listen(Studio& st, const Json& doc, double most = 72, double enough = 24, Sight* sight = nullptr);

// SMART MIX with ears: listen, set everything, listen once more and put right what the EQ, the compressors and the
// limiter moved. Between the two, parts lost under others are let through (SmartClear.h; opts.clear 0: not). {ops, report} as smartMix's, with report.heard. Two listens, never more
// (opts.near: dB within which a part or the whole is right already, and stays: SmartMix.cpp)
// (opts.set 0: one listen and no ops, only what was heard: {tracks, master, dry} in LUFS)
Json smartMixHeard(Studio& st, const Json& doc, const Json& opts);

// a song's JSON with SMART MIX's ops done to it
void applyOps(Json& doc, const Json& ops);

} // namespace smart
} // namespace s88
