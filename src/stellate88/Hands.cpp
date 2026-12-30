// PLAYS INTO: several tracks on one track's instrument, as two hands on one piano. A track that plays into another keeps
// its patterns, mangles, swing, mute and solo; its notes start on the other track's voices, so they share its strings, its
// board, its pedals and its strip. What is decided here:
//   a key         A key is one key, whoever holds it. On a POLY instrument it comes up when the last track holding it lets
//                 go. Struck again by another track while it is down, the note before is let go and a new one starts; struck by
//                 two tracks at once (within 30 ms) it is one note, the harder. A MONO instrument keeps its own stack of keys
//   the pedals    One set for the instrument: the lanes of every track that plays it, the furthest down wins; a keyboard's
//                 pedals and wheels go to the instrument whichever of its tracks the keyboard is on
//   lanes         What a note carries goes with it (velocity, its own curves, its words). A lane that turns the sound or
//                 the strip is the instrument's track's; one on a track that plays into it does nothing
//   mute, solo    Each track's own notes, the instrument's track included: muting one hand lets go of its keys and starts
//                 no more. The strip is shut when no hand is left
//   voices        The instrument's (its bank, its place in the budget). The other track has none
//   the link      One step, never a chain, so never a loop (linkTracks in Model.cpp, which leaves out what cannot be)
#include "EngineImpl.h"
#include <algorithm>
#include <bitset>

namespace s88 {

namespace {
constexpr int PEDAL[3] = { LD_SUSTAIN, LD_SOSTENUTO, LD_SOFT };
// a track's marks on a key (TrackRt::keys): its sequence's, its hand's, or both
constexpr uint64_t bitOf(int s, uint32_t own) { return (Engine::byHand(own) ? 0ull : 1ull << s) | (Engine::byHand(own) || own == Engine::ANYONE ? 1ull << (s + 32) : 0ull); }
}

int Engine::noteOn(int t, int note, int vel, int flags, int snd, int u, int ut, int lead) {
    if (cur == nullptr || t < 0 || t >= numTracks) return -1;
    const int vi = shared(t) ? handOn(t, -1, note, vel, flags, snd, u, ut, lead) : press(t, note, vel, flags, snd, u, ut, lead);
    if (const int in = playsOn[t]; vi >= 0) {
        const auto& v = voices[size_t(in * numVoices + vi)];
        trk[size_t(in)].struck.add(std::max(0, blockPos), v.note, v.vel, v.pad);
        st.attackNote[in][st.attackCount[in]++ % Status::recent] = uint8_t(v.note);
        trk[size_t(in)].struck.open(note, striking.own, t);
        if (tapBank.trackWatched(in)) {
            const double at = playing ? pos16 : free16 + blockPos / s16();
            tapBank.recordTrackHit(in, at, clampf(float(vel) / 127.f, 0.f, 1.f));
        }
    }
    return vi;
}

const Engine::Voice* Engine::heldByHand(int t, int note) const {
    for (int i = 0; i < numVoices; ++i) { const Voice& v = voices[size_t(t * numVoices + i)]; if (v.on && v.held && byHand(v.own) && !v.posted && v.note == note) return &v; }
    return nullptr;
}

bool Engine::othersKey(int s, int lay, int note, uint32_t own) const {
    for (int i = 0; i < numVoices; ++i) {
        const Voice& v = voices[size_t((lay < 0 ? 0 : numTracks * numVoices) + playsOn[s] * numVoices + i)];
        if (!v.on || !v.held || v.layer != lay) continue;
        if (v.note == note && v.by == s && v.own != own && byHand(v.own)) return true;
        for (int j = 0; j < v.nstack; ++j) if (v.nstack > 1 && v.stack[j] == note && v.stackBy[j] == s && v.stackOwn[j] != own && byHand(v.stackOwn[j])) return true;
    }
    return false;
}

// a thing on another track. On a POLY instrument its key is its own voice, so its key up leaves alone the same key held by a
// hand. An instrument with too few voices for both takes the hand's: then it is the hand's to let go
void Engine::postOn(int t, int note, int vel) {
    const int in = playsOn[t];
    const Voice* held = heldByHand(in, note);
    const uint32_t whose = held != nullptr ? held->own : HAND;
    // Posts have their own finger, even beside a direct noteOn (HAND).
    striking.own = POST;
    const int vi = noteOn(t, note, vel);
    striking = {};
    if (vi < 0) return;
    if (!sharesKeys(in, -1)) return;
    Voice& v = voices[size_t(in * numVoices + vi)];
    v.posted = true;
    if (held != nullptr && heldByHand(in, note) == nullptr) { v.posted = false; v.own = whose; }
}

void Engine::postOff(int t, int note) {
    const int in = playsOn[t];
    if (sharesKeys(in, -1) && heldByHand(in, note)) {
        trk[size_t(in)].struck.close(note, POST, false, std::max(0, blockPos), 64, t);
        lift(in, note, 64, POST, false, true);
    } else noteOff(t, note, 64, POST);
}

void Engine::noteOff(int t, int note, int rvel, uint32_t own) {
    if (cur == nullptr || t < 0 || t >= numTracks) return;
    trk[size_t(playsOn[t])].struck.close(note, own, own == ANYONE, std::max(0, blockPos), rvel, t);
    if (shared(t)) handOff(t, -1, note, rvel, own); else lift(t, note, rvel, own);
}

int Engine::noteOnLayer(int t, int j, int note, int vel, int flags, int snd, int u, int ut, int lead) {
    if (cur == nullptr || t < 0 || t >= numTracks || j < 0 || j >= maxLayers) return -1;
    return shared(t) ? handOn(t, j, note, vel, flags, snd, u, ut, lead) : pressLayer(t, j, note, vel, flags, snd, u, ut, lead);
}

void Engine::noteOffLayer(int t, int j, int note, int rvel, uint32_t own) {
    if (cur == nullptr || t < 0 || t >= numTracks || j < 0 || j >= maxLayers) return;
    if (shared(t)) handOff(t, j, note, rvel, own); else liftLayer(t, j, note, rvel, own);
}

bool Engine::handMuted(int t) const {
    const Song& S = cur->song;
    const Track& tr = S.tracks[size_t(t)];
    const int hold = trk[size_t(t)].muteHold;
    return (hold >= 0 ? hold != 0 : tr.mute != 0) || (anySolo && !tr.solo && !trackLeads[playsOn[t]]);
}

// one string a key: a MONO instrument, or one blown, has its own stack of the keys held (press and lift)
bool Engine::sharesKeys(int t, int lay) const {
    const Track& tr = cur->song.tracks[size_t(t)];
    return lay >= 0 || (tr.mode == MODE_POLY && !soloBlown(tr.sound(trk[size_t(t)].snd)));
}

// one blown instrument with a chord on it is a player a note (press): a key is one of them, and not a place in one's stack
bool Engine::playersOn(int t) const {
    const Track& tr = cur->song.tracks[size_t(t)];
    int held = 0;
    for (int i = 0; i < numVoices; ++i) { const Voice& v = voices[size_t(t * numVoices + i)]; held += v.on && v.held && v.pad < 0; }
    return held > 1 && tr.mode == MODE_POLY && soloBlown(tr.sound(trk[size_t(t)].snd));
}
// how many times a key is down on a track's voices
int Engine::timesDown(int t, int note) const {
    int n = 0;
    for (int i = 0; i < numVoices; ++i) { const Voice& v = voices[size_t(t * numVoices + i)]; if (v.on && v.held) n += int(std::count(v.stack, v.stack + v.nstack, note)); }
    return n;
}

int Engine::handOn(int s, int lay, int note, int vel, int flags, int snd, int u, int ut, int lead) {
    const Song& S = cur->song;
    if (!trackOpen(S.limits, s) || handMuted(s)) return -1;
    const int t = playsOn[s], key = note & 127;
    const Track& tr = S.tracks[size_t(t)];
    TrackRt& rt = trk[size_t(t)];
    if (s != t) {
        const TrackRt& me = trk[size_t(s)];
        // (the sound the instrument's track is on here, though it may be resting)
        snd = playing ? soundAt(t, long(std::floor((pos16 - rt.origin) / DIV_STEPS[tr.div] + 1e-6))) : -1;
        rt.nextX = me.nextX; rt.nextLen = me.nextLen; rt.nextPos = me.nextPos; rt.nextPlace = me.nextPlace;
        { const KeyExpr k = keyExprs.get(s, striking.src, key); keyExprs.put(t, striking.src, key) = k; }
        if (u >= 0 && ut < 0) ut = s;
    }
    if (tr.mode != MODE_DRUMS) {
        uint64_t& held = rt.keys[lay + 1][key];
        uint64_t& at = rt.struckAt[lay + 1][key];
        uint8_t& hard = rt.struckVel[lay + 1][key];
        const uint64_t mine = bitOf(s, striking.own);
        if (!byHand(striking.own)) trk[size_t(s)].stroke[lay + 1][key] = striking.own;
        const uint64_t now = sampleClock + uint64_t(std::max(0, blockPos));
        if ((held & ~bitOf(s, ANYONE)) != 0 && (sharesKeys(t, lay) || playersOn(t))) {
            if (now - at > uint64_t(0.03 * sr)) { if (lay < 0) lift(t, note, 64); else liftLayer(t, lay, note, 64); }
            else if (vel <= int(hard)) { held |= mine; if (lay < 0) rt.struck.open(note, striking.own, s); if (s != t) { rt.nextX = -1; rt.nextLen = 0; rt.nextPos = -1; rt.nextPlace = -1; } return -1; }
            else { // the two at once, this one harder: it is the note, and the other never sounded
                if (lay < 0) outNoteOff(t, note, 64, ANYONE);
                for (int i = 0; i < numVoices; ++i) { Voice& v = voiceAt(t, lay < 0 ? i : numVoices + i); if (v.on && v.held && v.note == note && v.layer == lay) release(v, true); }
            }
        }
        held |= mine; at = now; hard = uint8_t(std::clamp(vel, 0, 127));
    }
    rt.nextBy = s;
    const int vi = lay < 0 ? press(t, note, vel, flags, snd, u, ut, lead) : pressLayer(t, lay, note, vel, flags, snd, u, ut, lead);
    rt.nextBy = -1;
    if (s != t) { rt.nextX = -1; rt.nextLen = 0; rt.nextPos = -1; rt.nextPlace = -1; }
    return vi;
}

void Engine::handOff(int s, int lay, int note, int rvel, uint32_t own) {
    const int t = playsOn[s], key = note & 127;
    // (every key the track has, and nobody's number: its MUTE. Then no other track's is touched)
    const auto up = [&](bool left) { if (lay < 0) lift(t, note, rvel, own, left, false, own == ANYONE ? s : -1); else liftLayer(t, lay, note, rvel, own, left); };
    // the end of a stroke this track has struck over since: its own voice, if one still sounds, and the key is as it was
    if (!byHand(own) && own != ANYONE && trk[size_t(s)].stroke[lay + 1][key] != own) { up(false); return; }
    uint64_t& held = trk[size_t(t)].keys[lay + 1][key];
    const uint64_t mine = bitOf(s, own);
    const bool had = (held & mine) != 0, others = (held & ~bitOf(s, ANYONE)) != 0;
    if (!byHand(own) || !othersKey(s, lay, note, own)) held &= ~mine; // (another channel's finger is on it too)
    // another track holds the key: it stays down until the last lets go (a MONO instrument takes this one off its stack, if
    // it was on it; and of two players on a wind, struck as one, there is one to stop)
    if (others && (!had || sharesKeys(t, lay) || timesDown(t, note) <= int(std::bitset<64>(held).count()))) {
        for (int i = 0; i < numVoices; ++i) {
            Voice& v = voiceAt(t, lay < 0 ? i : numVoices + i);
            if (v.on && v.held && v.layer == lay && v.note == note && (own == ANYONE ? v.by == s : v.own == own)) v.left = true;
        }
        return;
    }
    if (held == 0 && had && lay < 0) outNoteOff(t, note, rvel, ANYONE);
    TrackRt& in = trk[size_t(t)];
    if (s != t) in.nextPos = trk[size_t(s)].nextPos;
    up(held == 0);
    if (s != t) in.nextPos = -1;
}

void Engine::letGo(int t) {
    const TrackRt& in = trk[size_t(playsOn[t])];
    for (int j = 0; j <= maxLayers; ++j)
        for (int n = 0; n < 128; ++n) if (in.keys[j][n] & bitOf(t, ANYONE)) handOff(t, j - 1, n, 64);
}

// the tracks muted or left out by a solo since the last look: their keys come up, and their pedals
void Engine::quietHands() {
    for (int t = 0; t < cur->song.nTracks; ++t) {
        if (!shared(t)) continue;
        TrackRt& rt = trk[size_t(t)];
        const bool q = handMuted(t);
        if (q == rt.quiet) continue;
        rt.quiet = q;
        if (q) letGo(t);
        ownPedals(t);
        sharePedals(t);
        lanePedals(playsOn[t]);
    }
}

// The instrument's pedal lanes hold every hand's together, so all that reads them sees one set of pedals. A track's own
// are put back while its lanes are worked out (a -1 step holds its own last value, not another hand's), then shared again
void Engine::ownPedals(int t) {
    TrackRt& rt = trk[size_t(t)];
    if (shared(t)) for (int d = 0; d < 3; ++d) rt.lane[PEDAL[d]] = rt.hand[d];
}

void Engine::sharePedals(int t) {
    if (!shared(t)) return;
    TrackRt& rt = trk[size_t(t)];
    const int in = playsOn[t];
    for (int d = 0; d < 3; ++d) {
        rt.hand[d] = rt.lane[PEDAL[d]];
        if (in != t) rt.lane[PEDAL[d]] = -1;
        float most = -1;
        for (int h = 0; h < numTracks; ++h) if (((hands[in] >> h) & 1) && !trk[size_t(h)].quiet) most = std::max(most, trk[size_t(h)].hand[d]);
        trk[size_t(in)].lane[PEDAL[d]] = most;
    }
}

// a song taken in: who plays what. A track whose link changed lets go of what it held first
void Engine::link(const Song& S) {
    int8_t next[numTracks];
    bool same = true;
    for (int t = 0; t < numTracks; ++t) {
        const int to = t < S.nTracks ? S.tracks[size_t(t)].into : -1;
        next[t] = int8_t(to >= 0 && to < S.nTracks ? to : t);
        same = same && next[t] == playsOn[t];
    }
    if (same) return;
    for (int t = 0; t < numTracks; ++t) ownPedals(t);
    for (int t = 0; t < numTracks; ++t) {
        if (next[t] == playsOn[t]) continue;
        if (shared(t)) letGo(t);
        if (playsOn[t] == t) outLetGo(t); // (its ends will come to another instrument)
        if (playsOn[t] == t) for (int i = 0; i < 2 * numVoices; ++i) { Voice& v = voiceAt(t, i); if (v.on && v.held) release(v, false); }
    }
    uint32_t was[numTracks];
    std::copy(hands, hands + numTracks, was);
    std::copy(next, next + numTracks, playsOn);
    std::fill(hands, hands + numTracks, 0u);
    for (int t = 0; t < numTracks; ++t) if (playsOn[t] != t) hands[playsOn[t]] |= 1u << t | 1u << playsOn[t];
    for (int t = 0; t < numTracks; ++t) {
        TrackRt& rt = trk[size_t(t)];
        if (hands[t] == 0) std::memset(rt.keys, 0, sizeof rt.keys);
        else if (was[t] == 0) // (what the instrument's own track holds now)
            for (int i = 0; i < 2 * numVoices; ++i) { const Voice& v = voiceAt(t, i); if (v.on && v.held && v.note >= 0 && v.note < 128) { rt.keys[v.layer + 1][v.note] |= bitOf(t, v.own); if (v.own != HAND) rt.stroke[v.layer + 1][v.note] = v.own; } }
        rt.quiet = false;
        for (int d = 0; d < 3; ++d) rt.hand[d] = rt.lane[PEDAL[d]];
    }
    for (int t = 0; t < numTracks; ++t) { ownPedals(t); sharePedals(t); }
}

} // namespace s88
