#include "MidiQueue.h"
// MIDI out (docs/STELLATE88.md 60): a track's notes as it plays them (after its mangles, its chords and its follow:
// what reaches noteOn), to a port and a channel, with or without its own voice (LOCAL); its bend, its mod wheel and
// its lanes as controllers; and the MIDI clock (24 a beat) with start, stop, continue and the song position, following
// the transport. The events of a block are collected here; the plugin hands them to the host, the browser to its
// Web MIDI ports (ui/midi.js), each at its frame.
#include "EngineImpl.h"
#include <algorithm>
#include <cmath>

namespace s88 {
namespace {
// the lanes that are a controller on other gear (LaneDst -> CC). The sends as the GM controllers name them: SEND C (the
// reverb) CC 91, SEND B CC 93 (the chorus's), SEND A (the echo) CC 94 (the "effects 4" depth)
constexpr int numLaneCc = 8;
constexpr int LANE_CC[numLaneCc][2] = { { LD_LEVEL, 7 }, { LD_PAN, 10 }, { LD_CUTOFF, 74 }, { LD_RES, 71 }, { LD_DECAY, 75 }, { LD_SENDC, 91 }, { LD_SENDB, 93 }, { LD_SENDA, 94 } };
// a hand's place among those on a key: its channel's, or (struck directly) the last
constexpr uint32_t handBit(uint32_t own) { return 1u << (own == Engine::HAND ? 31 : Engine::channelOf(own)); }
constexpr int CC_MOD = numLaneCc, CC_BEND = numLaneCc + 1, CC_PRESS = numLaneCc + 2;
} // namespace

void Engine::outEmit(int port, int off, uint8_t a, uint8_t b, uint8_t c, int n) {
    if (port < 1 || port > 4) return;
    MidiOut e;
    e.offset = outBase + std::max(0, off) + outLate; // (section 69: as late as what is heard)
    e.port = uint8_t(port);
    e.n = uint8_t(n);
    e.b[0] = a; e.b[1] = b; e.b[2] = c;
    if (midiSink) midiSink->event(e);
    else queueMidi(mout, nMout, e, [](MidiOut& m) { return MidiBytes{m.b[0], m.b[1], m.b[2], unsigned(m.port - 1)}; });
}

bool Engine::outNoteOn(int t, int note, int vel) {
    const Track& tr = cur->song.tracks[size_t(t)];
    const int port = tr.midiPort;
    if (port < 1) return true;
    const int key = tr.mode == MODE_DRUMS ? 36 + tr.padOf(note) : std::clamp(note, 0, 127); // (a pad: from C1, as MIDI in plays them)
    const int ch = std::clamp(tr.midiOutCh, 1, 16) - 1;
    outControls(t);
    if (outHeld[t][key]) outEmit(outHeld[t][key], blockPos, uint8_t(0x80 | outHeldCh[t][key]), uint8_t(key), 64, 3); // (struck again: the last let go first)
    outEmit(port, blockPos, uint8_t(0x90 | ch), uint8_t(key), uint8_t(std::clamp(vel, 1, 127)), 3);
    outHeld[t][key] = uint8_t(port);
    outHeldCh[t][key] = uint8_t(ch);
    if (byHand(striking.own)) { outHand[t][key] |= handBit(striking.own); return tr.midiLocal; }
    const int by = trk[size_t(t)].nextBy >= 0 ? trk[size_t(t)].nextBy : t;
    OutStroke* o = outStroke[t][key];
    uint8_t& held = outStrokes[t][key];
    // (a track's written stroke lets go its earlier ones on that key, as Engine::retire has it for the voices)
    if (striking.written) for (int i = held; i-- > 0;) if (o[i].from >= 0 && o[i].by == by && o[i].from < striking.from - 1e-6) outForget(t, key, o + i);
    if (held == maxOutStrokes) outForget(t, key, o);
    o[held++] = { striking.own, int8_t(by), striking.written ? std::max(0.0, striking.from) : -1 };
    return tr.midiLocal;
}

void Engine::outNoteOff(int t, int note, int rvel, uint32_t own) {
    const Track& tr = cur->song.tracks[size_t(t)];
    const int key = tr.mode == MODE_DRUMS ? 36 + tr.padOf(note) : std::clamp(note, 0, 127);
    if (!outHeld[t][key]) return;
    if (own == ANYONE) { outHand[t][key] = 0; outStrokes[t][key] = 0; }
    else if (byHand(own)) outHand[t][key] &= ~handBit(own);
    else {
        OutStroke* o = outFind(t, key, own);
        if (o == nullptr) return; // (it had been let go already)
        outForget(t, key, o);
    }
    if (outHand[t][key] || outStrokes[t][key] != 0) return; // (the other still has it down)
    outEmit(outHeld[t][key], blockPos, uint8_t(0x80 | outHeldCh[t][key]), uint8_t(key), uint8_t(std::clamp(rvel, 0, 127)), 3);
    outHeld[t][key] = 0;
}

Engine::OutStroke* Engine::outFind(int t, int key, uint32_t own) {
    for (int i = 0; i < outStrokes[t][key]; ++i) if (outStroke[t][key][i].own == own) return &outStroke[t][key][i];
    return nullptr;
}

void Engine::outForget(int t, int key, OutStroke* s) {
    std::copy(s + 1, outStroke[t][key] + outStrokes[t][key], s);
    --outStrokes[t][key];
}

void Engine::outLetGo(int t, bool keepHands) {
    for (int k = 0; k < 128; ++k) {
        if (keepHands && outHand[t][k]) { outStrokes[t][k] = 0; continue; }
        if (outHeld[t][k]) outEmit(outHeld[t][k], blockPos, uint8_t(0x80 | outHeldCh[t][k]), uint8_t(k), 64, 3);
        outHeld[t][k] = 0; outHand[t][k] = 0; outStrokes[t][k] = 0;
    }
}

void Engine::outNotesOff(bool keepHands) {
    if (!keepHands) for (auto& src : thruKeys) // (the zones' THRU keys too)
        for (ThruKey& tk : src) { for (int i = 0; i < tk.n; ++i) outEmit(tk.port[i], blockPos, uint8_t(0x80 | tk.ch[i]), tk.note[i], 64, 3); tk.n = 0; }
    for (int t = 0; t < numTracks; ++t) outLetGo(t, keepHands);
}

void Engine::outControls(int t) {
    if (cur == nullptr || t < 0 || t >= cur->song.nTracks) return;
    const Track& tr = cur->song.tracks[size_t(t)];
    const int port = tr.midiPort;
    if (port != outPortWas[t]) { outPortWas[t] = uint8_t(port); for (auto& v : outCcSent[t]) v = 0; } // (a new port: it has heard nothing yet)
    if (port < 1) return;
    const TrackRt& rt = trk[size_t(t)];
    const uint8_t cc = uint8_t(0xB0 | (std::clamp(tr.midiOutCh, 1, 16) - 1));
    for (int i = 0; i < numLaneCc; ++i) {
        const float l = rt.lane[LANE_CC[i][0]];
        if (l < 0) continue;
        const int v = std::clamp(int(std::lround(l)), 0, 127);
        if (outCcSent[t][i] == v + 1) continue;
        outCcSent[t][i] = int16_t(v + 1);
        outEmit(port, blockPos, cc, uint8_t(LANE_CC[i][1]), uint8_t(v), 3);
    }
    const float mw = std::max(rt.modWheel, t == selected.load(std::memory_order_relaxed) ? modWheelUi : 0.f);
    const int mv = std::clamp(int(std::lround(mw * 127)), 0, 127);
    if (outCcSent[t][CC_MOD] != mv + 1 && (outCcSent[t][CC_MOD] != 0 || mv != 0)) { outCcSent[t][CC_MOD] = int16_t(mv + 1); outEmit(port, blockPos, cc, 1, uint8_t(mv), 3); }
    const int bv = std::clamp(8192 + int(std::lround(rt.bend / 2 * 8192)), 0, 16383); // (bend: +-2 semitones, as MIDI in has it)
    if (outCcSent[t][CC_BEND] != (bv >> 1) + 1 && (outCcSent[t][CC_BEND] != 0 || bv != 8192)) {
        outCcSent[t][CC_BEND] = int16_t((bv >> 1) + 1);
        outEmit(port, blockPos, uint8_t(0xE0 | (cc & 15)), uint8_t(bv & 127), uint8_t(bv >> 7), 3);
    }
    // the channel's pressure (MIDI in's aftertouch on the track, through its zones too: section 57.3), where it moved
    const int pv = std::clamp(int(std::lround(rt.pressure * 127)), 0, 127);
    if (outCcSent[t][CC_PRESS] != pv + 1 && (outCcSent[t][CC_PRESS] != 0 || pv != 0)) { outCcSent[t][CC_PRESS] = int16_t(pv + 1); outEmit(port, blockPos, uint8_t(0xD0 | (cc & 15)), uint8_t(pv), 0, 2); }
}

// a key's own pressure (poly aftertouch, through its zones), to the note it plays on the track's port, while it sounds there
void Engine::outPolyPressure(int t, int note, int v) {
    if (cur == nullptr || t < 0 || t >= cur->song.nTracks) return;
    const Track& tr = cur->song.tracks[size_t(t)];
    const int key = tr.mode == MODE_DRUMS ? 36 + tr.padOf(note) : std::clamp(note, 0, 127);
    if (!outHeld[t][key]) return;
    outEmit(outHeld[t][key], blockPos, uint8_t(0xA0 | outHeldCh[t][key]), uint8_t(key), uint8_t(std::clamp(v, 0, 127)), 3);
}

// ---- a zone's THRU (60.5): the keys a zone takes, as played (its transpose applied, before the track's mangles, chords,
// ARP and follow), out on its port on its track's OUT channel; the key up goes where the key down went
void Engine::thruDown(int src, int key, int vel) {
    ThruKey& tk = thruKeys[src][key];
    for (int i = 0; i < tk.n; ++i) outEmit(tk.port[i], blockPos, uint8_t(0x80 | tk.ch[i]), tk.note[i], 64, 3); // (struck again)
    tk.n = 0;
    if (cur == nullptr) return;
    const Song& S = cur->song;
    const int ch = src == 0 ? 1 : src;
    for (int i = 0; i < S.nZones; ++i) {
        const KeyZone& z = S.zones[size_t(i)];
        if (z.thru < 1 || z.t >= S.nTracks || key < z.lo || key > z.hi || (z.ch != 0 && z.ch != ch) || vel < z.vlo || vel > z.vhi) continue;
        const uint8_t oc = uint8_t(std::clamp(S.tracks[size_t(z.t)].midiOutCh, 1, 16) - 1);
        const uint8_t note = uint8_t(std::clamp(key + (S.tracks[size_t(z.t)].mode == MODE_DRUMS ? 0 : z.tr), 0, 127));
        bool have = false;
        for (int k = 0; k < tk.n; ++k) have = have || (tk.port[k] == z.thru && tk.ch[k] == oc && tk.note[k] == note);
        if (have) continue;
        tk.port[tk.n] = uint8_t(z.thru); tk.ch[tk.n] = oc; tk.note[tk.n] = note; ++tk.n;
        outEmit(z.thru, blockPos, uint8_t(0x90 | oc), note, uint8_t(std::clamp(vel, 1, 127)), 3);
    }
}

void Engine::thruUp(int src, int key, int rvel) {
    ThruKey& tk = thruKeys[src][key];
    for (int i = 0; i < tk.n; ++i) outEmit(tk.port[i], blockPos, uint8_t(0x80 | tk.ch[i]), tk.note[i], uint8_t(std::clamp(rvel, 0, 127)), 3);
    tk.n = 0;
}

// a channel's message (pressure, a key's pressure, the bend, a controller) to the THRU zones listening on its channel
// (the pedal only to those it reaches); a key's pressure only where that key went
void Engine::thruMsg(int ch, uint8_t status, uint8_t d1, uint8_t d2) {
    if (cur == nullptr) return;
    const Song& S = cur->song;
    const int type = status & 0xF0;
    if (type == 0xA0) {
        const ThruKey& tk = thruKeys[ch][d1 & 127];
        for (int i = 0; i < tk.n; ++i) outEmit(tk.port[i], blockPos, uint8_t(0xA0 | tk.ch[i]), tk.note[i], d2, 3);
        return;
    }
    uint64_t sent = 0; // (a port and channel once: bit port * 16 + channel)
    for (int i = 0; i < S.nZones; ++i) {
        const KeyZone& z = S.zones[size_t(i)];
        if (z.thru < 1 || z.t >= S.nTracks || (z.ch != 0 && z.ch != ch) || (type == 0xB0 && d1 == 64 && !z.pedal)) continue;
        const int oc = std::clamp(S.tracks[size_t(z.t)].midiOutCh, 1, 16) - 1, bitn = (z.thru - 1) * 16 + oc;
        if ((sent >> bitn) & 1u) continue;
        sent |= uint64_t(1) << bitn;
        outEmit(z.thru, blockPos, uint8_t(type | oc), d1, d2, type == 0xD0 ? 2 : 3);
    }
}

// The clock, from p0 to p1 (sixteenths) over the block's n frames: a start (from the top) or the song position and a
// continue as the transport starts, a stop as it stops, stop-position-continue where it jumps (a locate, a loop of the
// host's), and a tick each 1/6 of a sixteenth, at its frame
void Engine::outClock(double p0, double p1, double sps, int n) {
    const int mask = clockOutMask.load(std::memory_order_relaxed);
    const bool was = clkWas, jumped = playing && was && std::fabs(p0 - clkExpect) > 1e-6;
    clkWas = playing;
    clkExpect = p1;
    if (mask == 0) return;
    auto all = [&](int off, uint8_t a, uint8_t b, uint8_t c, int len) { for (int p = 1; p <= 4; ++p) if ((mask >> (p - 1)) & 1) outEmit(p, off, a, b, c, len); };
    auto spp = [&](double at) { const int beats = std::clamp(int(std::floor(at + 1e-9)), 0, 16383); all(0, 0xF2, uint8_t(beats & 127), uint8_t(beats >> 7), 3); };
    if (!playing) { if (was) all(0, 0xFC, 0, 0, 1); return; }
    if (jumped) all(0, 0xFC, 0, 0, 1);
    if (!was || jumped) {
        if (p0 < 1e-9) all(0, 0xFA, 0, 0, 1);
        else { spp(p0); all(0, 0xFB, 0, 0, 1); }
    }
    if (warpOn) { // (on a curve as the notes are: the first sample at or after its time, in the block that has that sample)
        for (long k = long(std::floor(p0 * 6)); double(k) < p1 * 6 + 1e-6; ++k) { const int at = warpFrame(double(k) / 6); if (at >= 0 && at < n) all(at, 0xF8, 0, 0, 1); }
        return;
    }
    for (long k = long(std::ceil(p0 * 6 - 1e-9)); double(k) < p1 * 6 - 1e-9; ++k)
        all(std::clamp(int(std::floor((double(k) / 6 - p0) * sps + 1e-9)), 0, n - 1), 0xF8, 0, 0, 1);
}

void Engine::outFinish() {
    for (int i = 1; i < nMout; ++i) { // (in order of frame, the order made kept: the block's events come nearly sorted)
        const MidiOut e = mout[i];
        int j = i;
        while (j > 0 && mout[j - 1].offset > e.offset) { mout[j] = mout[j - 1]; --j; }
        mout[j] = e;
    }
}

} // namespace s88
