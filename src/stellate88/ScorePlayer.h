// THE SCORE PLAYER (docs/SCORE-PLAYER.md): what players do with a printed part that the print leaves to them. The one with the
// tune comes out and the rest go under; a phrase rises to its highest place and falls; its end is given a little time, and all
// give it together. The importer works out where the phrases begin and who has the tune; how much of it is played is AMOUNT.
//
// Everything here is a function of the place in the song, in sixteenths from its first bar on every pass of it, so a song is played
// alike in any block, from any bar and the second time round.
// At AMOUNT 0 nothing is moved. A printed hairpin over a held note is the print's, not the player's, and is always played.
#pragma once
#include "Tempo.h"
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <vector>

namespace s88 {
// How a bow joins a note to the one before, where the score says (a note's j). Unsaid, notes that touch are one stroke.
enum Join : uint8_t {
    JOIN_ANY = 0,
    JOIN_SLUR = 1,    // under one slur, though they do not touch or are the same note
    JOIN_STROKE = 2,  // a stroke of its own, though they touch
    JOIN_LIFTED = 3,  // a stroke of its own that leaves the string ringing: a dot
    // and, added to those, what the hands do (docs/SCORE-PLAYER.md)
    JOIN_HOW = 3,     // the part of it that is one of the four above
    HAND_PLUCKED = 4, // pizz.: the finger, not the bow
    HAND_MUTED = 8    // con sord.: the mute on the bridge
};
struct ScorePlay {
    struct Phrase { float at = 0, peak = 0; }; // where it begins, and its highest place
    struct Tune { float at = 0; int track = -1; };
    struct Loud { float at = 0, v = 0; };
    bool on = false;
    float amount = 0; // 0 none, 1 natural, 2 the most
    std::vector<Phrase> phrases; // (the last is where the music ends)
    std::vector<Tune> tunes;
    std::vector<std::vector<Loud>> loud;
    std::vector<float> reach; // of each track, how much of what is asked: its instrument's

    static constexpr float DB = .17f;     // decibels a step of velocity

    static float ease(float x) { x = std::clamp(x, 0.f, 1.f); return x * x * (3 - 2 * x); }
    // the last of a list that begins at or before x; -1 none does
    template <class List> static int last(const List& l, float x) {
        const auto after = std::upper_bound(l.begin(), l.end(), x + .02f, [](float a, const auto& b) { return a < b.at; });
        return int(after - l.begin()) - 1;
    }
    // how many steps of velocity a player adds to what is written
    float lean(int t, double pos) const {
        if (!on || amount <= 0) return 0;
        const float x = float(pos), much = amount * (t >= 0 && t < int(reach.size()) ? reach[size_t(t)] : .5f);
        float out = 0;
        if (const int k = last(tunes, x); k >= 0) { // (it changes hands over a beat)
            const auto part = [&](int who) { return who < 0 ? 0.f : who == t ? 10.f : -12.f; };
            const float in = ease((x - tunes[size_t(k)].at) / 4);
            out += part(tunes[size_t(k)].track) * in + (k ? part(tunes[size_t(k - 1)].track) : 0.f) * (1 - in);
        }
        const int k = last(phrases, x);
        if (k < 0 || k + 1 >= int(phrases.size())) return out * much;
        const Phrase& p = phrases[size_t(k)];
        const float end = phrases[size_t(k + 1)].at, edge = std::min(1.f, (end - p.at) / 4), high = std::clamp(p.peak, p.at + edge, end - edge);
        const float arch = x < high ? ease((x - p.at) / (high - p.at)) : 1 - ease((x - high) / (end - high));
        out += 21 * arch - 10; // (a bowed string gives a sixth of a decibel a step, so three and a half in all)
        out += 2.5f * float(k & 1) - 1.2f; // (the answer a little more than the question)
        return out * much;
    }
    // how much a part sings at a place, 0 to 1: the hand rocks wider and sooner on the tune's high places
    float sings(int t, double pos) const { return std::clamp(lean(t, pos) / 20, 0.f, 1.f); }
    // the velocity the print's hairpins are at in a part, 0 where they say nothing
    float printed(int t, double pos) const {
        if (t < 0 || t >= int(loud.size())) return 0;
        const auto& l = loud[size_t(t)];
        const int k = last(l, float(pos));
        if (k < 0) return l.empty() ? 0.f : l[0].v;
        const Loud& a = l[size_t(k)];
        if (k + 1 >= int(l.size())) return a.v;
        const Loud& b = l[size_t(k + 1)];
        return a.v + (b.v - a.v) * std::clamp((float(pos) - a.at) / std::max(.01f, b.at - a.at), 0.f, 1.f);
    }
    // decibels a held note leans on or gives way by as it goes
    float push(int t, double pos) const { return on ? DB * (lean(t, pos) + printed(t, pos)) : 0.f; }
    // the breaths the players take together at the phrases' ends, for the song's tempo map (Tempo.h): every part, the drums,
    // the recordings, the clock and the picture keep one time. The last is long, and every fourth longer than the rest
    std::vector<Breath> breaths() const {
        std::vector<Breath> out;
        if (on && amount > 0)
            for (size_t i = 1; i < phrases.size(); ++i)
                out.push_back({ double(phrases[i].at), double(amount * (i + 1 == phrases.size() ? 1.5f : i % 4 == 0 ? .55f : .34f)) });
        return out;
    }
    // the phrases as they can be played: in order, none beginning where another does
    void settle() {
        std::stable_sort(phrases.begin(), phrases.end(), [](const Phrase& a, const Phrase& b) { return a.at < b.at; });
        phrases.erase(std::unique(phrases.begin(), phrases.end(), [](const Phrase& a, const Phrase& b) { return b.at - a.at < .02f; }), phrases.end());
    }
};
}
