// Notes played live (MIDI from the host, the screen's keys) through the track's mangles; the ARP on held notes;
// MIDI controllers; recording.
#include "EngineRt.h"
#include <algorithm>
#include <cmath>
#include "Maths.h"

namespace s88 {

void Engine::pushLive(uint64_t at, uint8_t type, int t, int note, int vel, int flags, int lay, uint32_t own, int src) {
    if (numLive >= maxLive) return;
    liveQ[numLive++] = { at, type, int8_t(t), uint8_t(std::clamp(note, 0, 127)), uint8_t(std::clamp(vel, 0, 127)), uint8_t(flags), int8_t(lay), own, uint8_t(src) };
}

void Engine::testFill(int spare) { while (numLive < maxLive - spare) pushLive(sampleClock + uint64_t(3600 * sr), ev::OFF, 0, 0, 0, 0); }

// live notes take the mangles of the pattern the track plays now
const std::vector<MangleDef>& Engine::liveMangles(int t) const {
    const Track& tr = cur->song.tracks[size_t(t)];
    return tr.patterns[size_t(std::clamp(trk[size_t(t)].cur, 0, int(tr.patterns.size()) - 1))].mangles;
}

// A MANGLE operator's layer (docs/STELLATE88.md 1) takes live notes as the track does: through the track's live mangles,
// then its own chain (as a POLY track's), into its own voices; its ARP holds the keys on its own. lay -1: the track's own
const OpLayer* Engine::liveLayer(int t, int lay) const {
    if (lay < 0 || lay >= maxLayers) return nullptr;
    const Track& tr = cur->song.tracks[size_t(playsOn[t])]; // (PLAYS INTO: the instrument's)
    if (tr.mode == MODE_DRUMS) return nullptr;
    const auto& Ls = tr.layersOf(trk[size_t(playsOn[t])].snd);
    return lay < int(Ls.size()) ? &Ls[size_t(lay)] : nullptr;
}

int Engine::liveCount(int t, int lay) const {
    const OpLayer* L = liveLayer(t, lay);
    return int(liveMangles(t).size()) + (L != nullptr ? int(L->mangles.size()) : 0);
}

const MangleDef& Engine::liveStage(int t, int lay, int i, MangleCtx& c) const {
    const auto& A = liveMangles(t);
    if (i < int(A.size())) { c.mode = cur->song.tracks[size_t(t)].mode; c.layer = -1; return A[size_t(i)]; }
    const OpLayer* L = liveLayer(t, lay);
    c.mode = MODE_POLY;
    c.layer = L->op;
    return L->mangles[size_t(i) - A.size()];
}

LiveRt& Engine::liveRt(int t, int lay) {
    TrackRt& rt = trk[size_t(t)];
    return lay < 0 || !rt.layers ? static_cast<LiveRt&>(rt) : rt.layers->at[size_t(lay)].live;
}

void Engine::clearLayersLive(int t) {
    for (auto& R : trk[size_t(t)].lays()) R.live.clear();
}

void Engine::liveCtx(int t, MangleCtx& c) const {
    const Song& S = cur->song;
    const Track& tr = S.tracks[size_t(t)];
    c.song = &S;
    c.track = &tr;
    c.t = t;
    c.mode = tr.mode;
    c.D = DIV_STEPS[tr.div];
    c.steps = std::max(1, int(std::lround(16 / c.D)));
    c.bpm = bpm;
    const double pos = clock16();
    c.bar = songBar(pos);
    long sceneBar = 0;
    const int scene = sceneFor(c.bar, sceneBar);
    chordsForBar(S, scene, sceneBar, c);
    // (a live note is at 0, which is now: the chord under it is the one that sounds now, not the bar's first)
    const Chord now = c.under[std::clamp(int(std::floor(pos - std::floor(pos / 16 + 1e-9) * 16 + 1e-6)), 0, 15)];
    std::fill(std::begin(c.under), std::end(c.under), now);
    c.mangles = &liveMangles(t);
    c.live = true;
}

// key: the key that holds what has no length of its own (-1: none does), src: the keyboard it is on
void Engine::emitLive(int t, int lay, NoteList& list, int fromStage, uint64_t at, int key, int src) {
    const Track& tr = cur->song.tracks[size_t(t)];
    LiveRt& L = liveRt(t, lay);
    MangleCtx c;
    liveCtx(t, c);
    const int n = liveCount(t, lay);
    for (int i = fromStage; i < n; ++i)
        if (!mangleLive(liveStage(t, lay, i, c), i, c, list, *scratch2, rnd(t))) break; // a second ARP lets them by
    const double stepSamples = s16() * c.D;
    const uint64_t now = sampleClock + uint64_t(blockPos);
    const bool drum = tr.mode == MODE_DRUMS;
    for (int i = 0; i < list.n; ++i) {
        const MNote& x = list.e[i];
        const uint64_t on = at + uint64_t(std::max(0.0, double(x.t) * stepSamples));
        if (key >= 0 && !drum && x.n != key && x.n >= 0 && x.n < 128) { const KeyExpr k = keyExprs.get(t, src, key); keyExprs.put(t, src, x.n) = k; } // (the key's expression, on every note made of it)
        const int fl = x.flags & (MNote::G | MNote::A);
        // a key down has room for its key up, or it is not struck: when that comes there may be none
        const bool ends = x.len >= 0, later = on > now;
        if (numLive + (later ? 1 : 0) + (ends && !drum ? 1 : 0) > maxLive) continue;
        LiveRt::Out* out = nullptr;
        if (!drum && !ends && key >= 0) {
            for (int q = 0; q < L.nouts[key]; ++q) if (L.outs[key][q].n == x.n && L.outs[key][q].own == keyStroke(src, key)) out = &L.outs[key][q];
            if (out == nullptr && L.nouts[key] < 12) out = &L.outs[key][L.nouts[key]++];
            if (out == nullptr) continue;
        }
        const uint32_t own = ends ? nextStroke() : key >= 0 ? keyStroke(src, key) : HAND; // (one with an end of its own, or one the key holds)
        if (!later) { striking = { .own = own, .src = uint8_t(src) }; if (lay < 0) noteOn(t, x.n, x.v, fl); else noteOnLayer(t, lay, x.n, x.v, fl); striking = {}; }
        else pushLive(on, ev::ON, t, x.n, x.v, fl, lay, own, src);
        if (drum) continue;
        if (ends) pushLive(on + uint64_t(std::max(1.0, double(x.len) * stepSamples - 2)), ev::OFF, t, x.n, 0, 0, lay, own);
        else if (out != nullptr) *out = { on, own, x.n };
    }
}

void Engine::liveIn(int t, int note, int vel, uint64_t at, int src) {
    if (cur == nullptr || t < 0 || t >= cur->song.nTracks) return;
    liveInTo(t, -1, note, vel, at, src);
    for (int j = 0; j < maxLayers; ++j) if (liveLayer(t, j) != nullptr) liveInTo(t, j, note, vel, at, src);
}

int Engine::handFlags(int t, int vel) const {
    const int hard = hardAccent.load(std::memory_order_relaxed);
    return hard > 0 && vel >= hard && cur->song.tracks[size_t(t)].mode == MODE_DRUMS ? NOTE_ACCENT : 0;
}

void Engine::liveInTo(int t, int lay, int note, int vel, uint64_t at, int src) {
    TrackRt& rt = trk[size_t(t)];
    LiveRt& L = liveRt(t, lay);
    note &= 127;
    const int n = liveCount(t, lay);
    if (n == 0) {
        const int fl = handFlags(t, vel);
        const uint32_t own = keyStroke(src, note);
        int q = 0;
        while (q < L.nouts[note] && L.outs[note][q].own != own) ++q;
        if (q == 12) return; // (no place to keep it by)
        L.outs[note][q] = { at, own, int16_t(note) }; L.nouts[note] = uint8_t(std::max(int(L.nouts[note]), q + 1));
        striking = { .own = own, .src = uint8_t(src) };
        if (lay < 0) noteOn(t, note, vel, fl); else noteOnLayer(t, lay, note, vel, fl);
        striking = {};
        return;
    }
    MangleCtx c;
    liveCtx(t, c);
    NoteList& list = *liveList;
    list.clear();
    MNote x;
    x.t = 0; x.len = -1; x.n = int16_t(note); x.v = uint8_t(std::clamp(vel, 1, 127));
    if (handFlags(t, vel) & NOTE_ACCENT) x.flags |= MNote::A;
    list.add(x);
    ++L.keysDown;
    for (int i = 0; i < n; ++i) {
        const MangleDef& m = liveStage(t, lay, i, c);
        if (mangleLive(m, i, c, list, *scratch2, rnd(t))) continue;
        // an ARP: the notes join the held ones and play on its clock
        if (L.arpStage != i || (L.latched && L.keysDown == 1)) { L.nheld = 0; L.latched = false; }
        const bool start = L.nheld == 0;
        L.arpStage = i;
        L.arpNn[note] = 0;
        L.arpBy[note] |= 1u << src;
        rt.barDirty = true; // playing: the bar's ARP takes them in with the pattern's notes, from the next step
        for (int q = 0; q < list.n; ++q) {
            const int nn = list.e[q].n;
            bool have = false;
            for (int h = 0; h < L.nheld; ++h) have = have || L.held[h] == nn;
            if (!have && L.nheld < 32) { L.held[L.nheld] = nn; L.heldV[L.nheld++] = list.e[q].v; }
            if (L.arpNn[note] < 8) L.arpN[note][L.arpNn[note]++] = nn;
        }
        if (start && !playing) { // stopped: the ARP starts now, its clock from this note
            const double rate16 = DIV_STEPS[std::clamp(int(m.p[1]), 0, 4)];
            free16 = -double(blockPos) / s16();
            int out[64], ov[64], no = 0;
            arpTick(m, L.held, L.heldV, L.nheld, 0, cur->song.seed, out, ov, no, c.track->oct != nullptr ? c.track->oct->per : 12);
            NoteList& l2 = *scratch;
            l2.clear();
            for (int q = 0; q < no; ++q) { MNote y; y.t = 0; y.len = float(rate16 / c.D * m.p[3] / 100); y.n = int16_t(out[q]); y.v = uint8_t(ov[q]); l2.add(y); }
            emitLive(t, lay, l2, i + 1, at, -1, 0);
        }
        return;
    }
    emitLive(t, lay, list, n, at, note, src);
}

void Engine::liveUp(int t, int note, uint64_t at, int rvel, int src) {
    if (cur == nullptr || t < 0 || t >= numTracks) return;
    liveUpTo(t, -1, note, at, rvel, src);
    // Release every allocated layer, including those from a previous sound.
    // Parts sizes the array for this track, which can be smaller than maxLayers.
    if (const auto* layers = trk[size_t(t)].layers.get())
        for (size_t j = 0; j < layers->at.size(); ++j) liveUpTo(t, int(j), note, at, rvel, src);
}

void Engine::liveUpTo(int t, int lay, int note, uint64_t at, int rvel, int src) {
    TrackRt& rt = trk[size_t(t)];
    LiveRt& L = liveRt(t, lay);
    note &= 127;
    if (lay >= 0 && L.keysDown == 0 && L.nouts[note] == 0 && L.arpNn[note] == 0) return; // (a layer that took no keys)
    L.keysDown = std::max(0, L.keysDown - 1);
    L.arpBy[note] &= ~(1u << src);
    if (L.arpNn[note] > 0 && L.arpBy[note] == 0) { // (the last finger off it)
        MangleCtx c;
        const MangleDef* m = L.arpStage >= 0 && L.arpStage < liveCount(t, lay) ? &liveStage(t, lay, L.arpStage, c) : nullptr;
        const bool latch = m != nullptr && m->p[4] >= 0.5f;
        if (latch) { if (L.keysDown == 0) L.latched = true; }
        else
            for (int q = 0; q < L.arpNn[note]; ++q) {
                const int n = L.arpN[note][q];
                int w = 0;
                for (int h = 0; h < L.nheld; ++h) if (L.held[h] != n) { L.held[w] = L.held[h]; L.heldV[w++] = L.heldV[h]; }
                L.nheld = w;
                rt.barDirty = true;
            }
        L.arpNn[note] = 0;
    }
    const uint32_t own = keyStroke(src, note);
    int kept = 0;
    for (int q = 0; q < L.nouts[note]; ++q) {
        const LiveRt::Out o = L.outs[note][q];
        if (o.own != own) { L.outs[note][kept++] = o; continue; } // (another keyboard's finger on the same key)
        if (o.on > at) {
            // still to sound, and its key is up already: it ends by itself, so it has a number of its own. By the key's, its end
            // would let go the same key pressed again meanwhile
            LiveEv* down = std::find_if(liveQ, liveQ + numLive, [&](const LiveEv& e) { return e.own == own && e.type == ev::ON && e.t == t && e.layer == lay && e.note == o.n && e.at == o.on; });
            if (down == liveQ + numLive) continue;
            if (numLive == maxLive) { *down = liveQ[--numLive]; continue; } // (no room for its end: it does not start)
            const uint32_t alone = down->own = nextStroke();
            pushLive(o.on + 1, ev::OFF, t, o.n, rvel, 0, lay, alone);
        } else if (lay < 0) noteOff(t, o.n, rvel, own);
        else noteOffLayer(t, lay, o.n, rvel, own);
    }
    L.nouts[note] = uint8_t(kept);
}

void Engine::arpTicks(int n) {
    if (cur == nullptr) return;
    const Song& S = cur->song;
    const double c0 = clock16(), sps = s16(), c1 = c0 + n / sps;
    for (int t = 0; t < S.nTracks; ++t) {
        arpTicksOf(t, -1, c0, c1);
        { int j = 0; for (auto& R : trk[size_t(t)].lays()) { if (R.live.arpStage >= 0) arpTicksOf(t, j, c0, c1); ++j; } }
    }
}

void Engine::arpTicksOf(int t, int lay, double c0, double c1) {
    const Song& S = cur->song;
    LiveRt& L = liveRt(t, lay);
    if (L.arpStage < 0 || L.nheld == 0) return;
    if (playing) return; // the transport's ARP plays them, merged with the pattern's held notes (Sequencer.cpp)
    const Track& tr = S.tracks[size_t(t)];
    MangleCtx c;
    if (L.arpStage >= liveCount(t, lay) || liveStage(t, lay, L.arpStage, c).type != MG_ARP) { L.arpStage = -1; L.nheld = 0; return; }
    const MangleDef& m = liveStage(t, lay, L.arpStage, c);
    if (!m.on) return;
    const double sps = s16();
    const double rate16 = DIV_STEPS[std::clamp(int(m.p[1]), 0, 4)], D = DIV_STEPS[tr.div];
    for (long k = long(std::ceil(c0 / rate16 - 1e-9)); double(k) * rate16 < c1; ++k) {
        const double p = double(k) * rate16;
        const uint64_t at = sampleClock + uint64_t(std::max(0.0, (p - c0) * sps));
        int out[64], ov[64], no = 0;
        arpTick(m, L.held, L.heldV, L.nheld, k, S.seed, out, ov, no, tr.oct != nullptr ? tr.oct->per : 12);
        NoteList& l = *liveList;
        l.clear();
        for (int q = 0; q < no; ++q) { MNote y; y.t = 0; y.len = float(rate16 / D * m.p[3] / 100); y.n = int16_t(out[q]); y.v = uint8_t(ov[q]); l.add(y); }
        emitLive(t, lay, l, L.arpStage + 1, at, -1, 0);
    }
}

void Engine::clearLive() {
    // Clear the physical owners before discarding the routes and queued ends.
    for (int j = 0; j < numLive; ++j) {
        const LiveEv& e = liveQ[j];
        if (e.type == ev::OFF && e.layer < 0 && e.t >= 0 && e.t < numTracks) trk[size_t(playsOn[e.t])].struck.close(e.note, e.own, false, 0, 64, e.t);
    }
    numLive = 0;
    for (auto& src : keyRoutes) for (auto& r : src) r.n = 0; // (every key let go)
    for (auto& rt : trk) {
        rt.struck.removeIf([](auto a) { return byHand(a.by); });
        for (auto& sustained : rt.sustained) sustained = 0;
        bool held = rt.nheld > 0;
        for (auto& R : rt.lays()) held = held || R.live.nheld > 0;
        if (held) rt.barDirty = true;
        rt.LiveRt::clear();
        for (auto& R : rt.lays()) R.live.clear();
    }
}

// ---------------------------------------------------------------------- the screen's keys and MIDI
// The note to write on step k of a track (counted from its start), off hundredths of a step beside it, for a key to be heard there: the other way of buildBar's follow, by
// the chord that will be under it. The key itself where nothing moves it, or where no note would sound as it (CHORD TONES off the chord)
int Engine::writtenKey(int t, long k, int off, int n) const {
    const Song& S = cur->song;
    const Track& tr = S.tracks[size_t(t)];
    if (tr.mode == MODE_DRUMS || tr.follow == FOLLOW_OFF) return n;
    for (const auto& m : liveMangles(t)) if (m.on && (m.type == MG_FOLLOW || m.type == MG_PROGRESSION || m.type == MG_THEME)) return n;
    const double D = DIV_STEPS[tr.div];
    const int K = std::max(1, int(std::lround(16 / D))); const long in = rtmod(k, K), k0 = k - in;
    const long bar = long(std::floor((trk[size_t(t)].origin + double(k0) * D) / 16 + 1e-9));
    long sceneBar = 0;
    const int scene = sceneFor(bar, sceneBar);
    const Chord home = chordOn(S, &tr, homeChord(S, scene)), ch = chordOn(S, &tr, chordAt(S, scene, double(sceneBar) * 4 + std::clamp(int(std::floor((double(in) + off / 100.0) * D + 1e-6)), 0, 15) / 4.0));
    if (const int w = unfollowTrack(S, &tr, n, ch, home, tr.follow); w >= 0) return w;
    // (no key is moved to just this one: a note outside the scale, or off the chord for CHORD TONES. The key that comes nearest)
    int best = n, far = 128;
    for (int w = std::max(0, n - 24); w <= std::min(127, n + 24); ++w) if (const int off = std::abs(followTrack(S, &tr, w, ch, home, tr.follow) - n); off < far) { best = w; far = off; }
    return best;
}

int Engine::liveNoteOn(int t, int n, int vel, int src) {
    if (cur == nullptr || t < 0 || t >= numTracks) return -1;
    liveIn(t, n, vel, sampleClock + uint64_t(blockPos), src);
    if (!playing || !rec || mode != 0 || n < 0 || n > 127) return 0;
    TrackRt& rt = trk[size_t(t)];
    const Track& tr = cur->song.tracks[size_t(t)];
    const Pattern& p = tr.patterns[size_t(std::clamp(rt.cur, 0, int(tr.patterns.size()) - 1))];
    const double raw = writtenAt(t, pos16) / DIV_STEPS[tr.div], q = quant / 100.0; // (as it would be written, to be heard here)
    const double step = std::round(raw), at = raw + (step - raw) * q;
    const int s = rtmod(long(std::round(at)), p.loopSteps(tr.padOf(n)));
    int off = int(std::lround((at - std::round(at)) * 100));
    // (just on a third it would be read as a triplet's, and played where it is written: a hundredth of a step beside it is not)
    if (!even(tr) && onThird((std::round(at) + off / 100.0) * DIV_STEPS[tr.div])) off += (at - std::round(at)) * 100 > off ? 1 : -1;
    const int nn = tr.mode == MODE_DRUMS ? tr.padOf(n) : writtenKey(t, long(std::round(at)), std::clamp(off, -50, 50), n);
    RecordEvent e;
    e.on = true; e.t = t; e.pat = rt.cur; e.s = s; e.n = nn; e.v = vel; e.o = std::clamp(off, -50, 50); e.l = 1; e.src = src;
    TrackRt::Rec* r = rt.recOf(keyStroke(src, n));
    if (r == nullptr) r = rt.recOf(0);
    if (r == nullptr) return 0; // (more keys down than hands have)
    records.push(e);
    r->own = keyStroke(src, n); r->at = raw; r->heard = pos16; r->s = s; r->pat = rt.cur; r->n = nn;
    return 0;
}

void Engine::liveNoteOff(int t, int n, int rvel, int src) {
    liveUp(t, n, sampleClock + uint64_t(blockPos), rvel, src);
    recordOff(t, n, rvel, src);
}

void Engine::recordOff(int t, int n, int rvel, int src) {
    if (t < 0 || t >= numTracks || n < 0 || n > 127 || cur == nullptr) return;
    TrackRt& rt = trk[size_t(t)];
    TrackRt::Rec* r = rt.recOf(keyStroke(src, n));
    if (r == nullptr) return;
    r->own = 0;
    const Track& tr = cur->song.tracks[size_t(t)];
    const int pat = std::clamp(r->pat, 0, int(tr.patterns.size()) - 1);
    const double now = writtenAt(t, pos16) / DIV_STEPS[tr.div];
    RecordEvent e;
    e.on = false; e.t = t; e.pat = pat; e.s = r->s; e.n = r->n; e.src = src;
    e.l = std::clamp(int(std::lround(now - r->at)), 1, tr.patterns[size_t(pat)].len);
    e.rv = std::clamp(rvel, 0, 127); // (how the key came up: the note's rv, section 57.7)
    records.push(e);
}

// ---------------------------------------------------------------------- KEY ZONES (section 59)
int Engine::channelTracks(int ch, int* out) const {
    const Song& S = cur->song;
    int n = 0;
    if (byChannel.load(std::memory_order_relaxed))
        for (int t = 0; t < S.nTracks; ++t) if (S.tracks[size_t(t)].midiCh == ch) out[n++] = t;
    if (n == 0 && follow.load(std::memory_order_relaxed)) out[n++] = std::clamp(selected.load(std::memory_order_relaxed), 0, S.nTracks - 1);
    return n;
}

// the zones that take a key struck at vel (vel 0: any; src 0, the screen, plays as channel 1); each its track and the
// note it plays there (a DRUMS track: the pad, from the zone's LOW key)
void Engine::zoneRoute(int src, int key, int vel, KeyRoute& r) const {
    r.n = 0;
    const Song& S = cur->song;
    const int ch = src == 0 ? 1 : src;
    for (int i = 0; i < S.nZones; ++i) {
        const KeyZone& z = S.zones[size_t(i)];
        if (z.t >= S.nTracks || key < z.lo || key > z.hi || (z.ch != 0 && z.ch != ch)) continue;
        if (vel > 0 && (vel < z.vlo || vel > z.vhi)) continue;
        const int note = S.tracks[size_t(z.t)].mode == MODE_DRUMS ? S.tracks[size_t(z.t)].padOfKey(key, z.lo) : std::clamp(key + z.tr, 0, 127);
        bool have = false;
        for (int k = 0; k < r.n; ++k) have = have || (r.t[k] == z.t && r.note[k] == note);
        if (!have) { r.t[r.n] = int8_t(z.t); r.note[r.n++] = uint8_t(note); }
    }
}

// where a key went before zones: the screen's, the track it names (fallback); a channel's, its tracks (a drum track's
// pads from C1, 36)
void Engine::plainRoute(int src, int key, int fallback, KeyRoute& r) const {
    int ts[numTracks], nt = 0;
    if (src == 0) { if (fallback >= 0 && fallback < cur->song.nTracks) ts[nt++] = fallback; }
    else nt = channelTracks(src, ts);
    r.n = 0;
    for (int i = 0; i < nt; ++i) { r.t[r.n] = int8_t(ts[i]); r.note[r.n++] = uint8_t(src == 0 ? screenNote(ts[i], key) : cur->song.tracks[size_t(ts[i])].mode == MODE_DRUMS ? cur->song.tracks[size_t(ts[i])].padOfKey(key) : key); }
}

void Engine::keyDown(int src, int key, int vel, int fallback) {
    key &= 127;
    keySeen.store((((keySeen.load(std::memory_order_relaxed) >> 12) + 1) & 0x7FFFF) << 12 | (src & 31) << 7 | key, std::memory_order_relaxed);
    KeyRoute r;
    const int rs_ = mpe.master(src); // (an MPE member's note goes where its zone's master's do)
    zoneRoute(rs_, key, vel, r);
    if (r.n == 0) plainRoute(rs_, key, fallback, r); // no zone takes it: where it went before zones
    KeyRoute& was = keyRoutes[src][key];
    for (int k = 0; k < was.n; ++k) { // struck again before it came up, the zones changed between: what it no longer plays comes up
        bool kept = false;
        for (int q = 0; q < r.n; ++q) kept = kept || (r.t[q] == was.t[k] && r.note[q] == was.note[k]);
        if (!kept) liveNoteOff(was.t[k], was.note[k], 64, src);
    }
    was = r;
    thruDown(src, key, vel); // (60.5: the zones' THRU, the key as played)
    for (int i = 0; i < r.n; ++i) {
        TrackRt& rt = trk[size_t(r.t[i])];
        const int n = r.note[i];
        // Finish the deferred key-up before liveIn reuses its output list.
        // This also retires pedal repeats on instruments with independent strikes.
        if (rt.sustained[n] & (1u << src)) {
            rt.sustained[n] &= ~(1u << src);
            liveUp(r.t[i], n, sampleClock + uint64_t(blockPos), rt.keyRel[n], src);
        }
        KeyExpr& own = keyExprs.put(r.t[i], src, n);
        own.on = rs_ != src;
        std::copy(mpe.ch[src], mpe.ch[src] + XD_COUNT, own.v); // (what its channel said before it: the note starts there)
        liveNoteOn(r.t[i], n, vel, src); // (recording: into each track it plays, section 59)
        if (rs_ != src) for (int d = 0; d < XD_COUNT; ++d) recordExpr(src, r.t[i], n, d, mpe.ch[src][d], true);
    }
}

void Engine::keyUp(int src, int key, int rvel, int fallback) {
    key &= 127;
    KeyRoute r = keyRoutes[src][key];
    keyRoutes[src][key].n = 0;
    thruUp(src, key, rvel);
    if (r.n == 0) plainRoute(mpe.master(src), key, fallback, r); // (a key down before the engine had it: where a key goes now without zones)
    for (int i = 0; i < r.n; ++i) {
        const int t = r.t[i], note = r.note[i];
        TrackRt& rt = trk[size_t(t)];
        TrackRt& in = trk[size_t(playsOn[t])]; // (the pedals are the instrument's: PLAYS INTO)
        rt.polyPressure[note] = in.polyPressure[note] = 0;
        if (src > 0 && (in.sustain || in.sostCaught[note])) { // the key is up: its length is recorded now, the sound waits for the pedal (THE PEDALS: or the sostenuto)
            // Voices can wait. The Table sees the physical key come up now, including every
            // note this key made through the live chain.
            for (int j = 0; j < rt.nouts[note]; ++j) {
                const auto& out = rt.outs[note][j];
                if (out.own == keyStroke(src, note)) in.struck.close(out.n, out.own, false, std::max(0, blockPos), rvel, t);
            }
            for (int j = 0; j < numVoices; ++j) {
                Voice& v = voiceAt(playsOn[t], j);
                if (v.on && v.held && v.note == note && basePatchOf(v).sampler)
                    in.sampler.event(*basePatchOf(v).sampler, v.regionKey, v.age, 1,
                        double(sampleClock + uint64_t(blockPos) - v.regionKey.at) / sr);
            }
            rt.sustained[note] |= 1u << src;
            rt.keyRel[note] = uint8_t(rvel & 127);
            recordOff(t, note, rvel, src);
        } else liveNoteOff(t, note, rvel, src);
    }
}

// A key-up deferred by a pedal belongs to the source track. Several
// keyboards may share the same instrument and therefore the same pedal.
void Engine::releaseWaiting(int t) {
    const auto& in = trk[size_t(t)];
    if (in.sustain) return;
    for (int h = 0; h < numTracks; ++h) {
        if (playsOn[h] != t) continue;
        auto& rt = trk[size_t(h)];
        for (int n = 0; n < 128; ++n) {
            if (in.sostCaught[n]) continue;
            for (int src = 0; rt.sustained[n]; ++src) {
                const auto bit = 1u << src;
                if (!(rt.sustained[n] & bit)) continue;
                rt.sustained[n] &= ~bit;
                liveUp(h, n, sampleClock + uint64_t(std::max(0, blockPos)), rt.keyRel[n], src);
            }
        }
    }
}

void Engine::resetControllers(int t) {
    auto& rt = trk[size_t(t)];
    rt.clearPerformance();
    rt.applyGlide(cur->song.tracks[size_t(t)]);
    // RP-015. A bank's volume, pan, selection and custom mappings survive.
    for (int cc : performanceCC) rt.sampler.cc[cc] = 0;
    releaseWaiting(t);
}

void Engine::stopControllers(int t) {
    // The hosted instrument consumes MIDI directly. Release only the
    // score's keys and restore controls it borrowed on its own channel.
    if (instrumentOf(t)) {
        auto& p = extEv[size_t(t)].performance;
        for (int key = 0; key < 128; ++key)
            if (p.keys[key] & 2) extPushMidi(t, 0, 0x80, uint8_t(key), 64, true);
        for (int cc : performanceCC)
            if (p.cc[cc].written) extPushMidi(t, 0, 0xb0, uint8_t(cc), uint8_t(p.cc[cc].value));
        if (p.bend.written) extPushMidi(t, 0, 0xe0, uint8_t(p.bend.value & 127), uint8_t(p.bend.value >> 7));
    }
    auto& rt = trk[size_t(t)];
    const auto saved = rt.clip;
    rt.clip = {};
    if (saved.bend) rt.bend = *saved.bend;
    if (saved.wheel) rt.modWheel = *saved.wheel;
    if (saved.expression) rt.sampler.cc[11] = *saved.expression;
    if (saved.pedal) {
        rt.pedal = *saved.pedal;
        rt.sustain = rt.pedal >= .5f;
        releaseWaiting(t);
    }
}

void Engine::handleMidi(const MidiEvent& e) {
    if (cur == nullptr) return;
    Song& S = cur->song;
    const int type = e.status & 0xF0, ch = (e.status & 15) + 1;
    if (type == 0x90 && e.d2 > 0) { keyDown(ch, e.d1, e.d2); return; }
    if (type == 0x80 || type == 0x90) { keyUp(ch, e.d1, type == 0x80 ? e.d2 : 64); return; } // (its release velocity: a note-on at 0 has none, 64 as MIDI has it)
    // ---- THE LOOPER's footswitch (section 60): its CC, on any channel, cycles the loop chosen (REC, PLAY, OVERDUB) as it
    // goes down; it reaches no track. LEARN: the next CC is the footswitch's
    if (type == 0xB0 && loopLearn && e.d1 != 120 && e.d1 != 121 && e.d1 != 123) { loopCc = e.d1 & 127; loopLearn = false; loopCcVal = e.d2; return; }
    if (type == 0xB0 && loopCc >= 0 && e.d1 == loopCc) {
        const bool down = e.d2 >= 64, was = loopCcVal >= 64;
        loopCcVal = e.d2;
        if (down && !was) loopAct(loopSel, LA_CYCLE);
        return;
    }
    if (mpeMessage(ch, type, e.d1 & 127, e.d2 & 127)) return; // (a zone, a bend range, one MPE note's expression: Mpe.h)
    // a key's own pressure: where the key went
    if (type == 0xA0) {
        const KeyRoute& r = keyRoutes[ch][e.d1 & 127];
        for (int i = 0; i < r.n; ++i) { const int in = playsOn[r.t[i]]; trk[size_t(in)].polyPressure[r.note[i]] = float(e.d2 & 127) / 127.f; outPolyPressure(in, r.note[i], e.d2 & 127); }
        thruMsg(ch, e.status, e.d1, e.d2);
        return;
    }
    if (type == 0xD0 || type == 0xE0 || type == 0xB0) thruMsg(ch, e.status, e.d1, e.d2); // (60.5: the zones' THRU)
    // the channel's messages: the tracks on the channel (or the selected one), and the tracks of the zones that listen
    // on it (the sustain pedal: those whose zone has PEDAL on). A program change: the tracks on the channel alone
    // (one keyboard and zones that listen to it: the zones say who has its pedal, not what is chosen)
    bool zoned = false;
    for (int i = 0; i < S.nZones; ++i) zoned = zoned || (S.zones[size_t(i)].t < S.nTracks && (S.zones[size_t(i)].ch == 0 || S.zones[size_t(i)].ch == ch));
    int targets[numTracks], nt = zoned && !byChannel.load(std::memory_order_relaxed) ? 0 : channelTracks(ch, targets);
    if (type != 0xC0)
        for (int i = 0; i < S.nZones; ++i) {
            const KeyZone& z = S.zones[size_t(i)];
            if (z.t >= S.nTracks || (z.ch != 0 && z.ch != ch) || (type == 0xB0 && e.d1 == 64 && !z.pedal)) continue;
            bool have = false;
            for (int k = 0; k < nt; ++k) have = have || targets[k] == z.t;
            if (!have) targets[nt++] = z.t;
        }
    const bool offs = type == 0xB0 && (e.d1 == 120 || e.d1 == 123);
    if (!offs) { // PLAYS INTO: a wheel or a pedal is the instrument's, whichever of its tracks the keyboard plays
        int w = 0;
        for (int i = 0; i < nt; ++i) {
            const int in = playsOn[targets[i]];
            bool have = false;
            for (int k = 0; k < w; ++k) have = have || targets[k] == in;
            if (!have) targets[w++] = in;
        }
        nt = w;
    }
    for (int i = 0; i < nt; ++i) {
        const int t = targets[i];
        TrackRt& rt = trk[size_t(t)];
        // the keys let go and waiting for this pedal, on every track that plays the instrument
        auto waiting_ = [&](int n) { bool any = false; for (int h = 0; h < numTracks; ++h) any = any || (playsOn[h] == t && trk[size_t(h)].sustained[n] != 0); return any; };
        Track& tr = S.tracks[size_t(t)];
        if (type == 0xC0) { // a program change: THE GM CARD's program on the track (the message thread writes it, 58)
            RecordEvent pc;
            pc.t = t; pc.prog = e.d1 & 127; pc.n = ch;
            records.push(pc);
        } else if (type == 0xD0) { // channel pressure (section 57.3)
            rt.pressure = float(e.d1 & 127) / 127.f;
        } else if (type == 0xE0) {
            rt.clip.bend.reset();
            rt.sampler.bend = float(((e.d2 << 7) | e.d1) - 8192) / 8192.f;
            rt.bend = float(((e.d2 << 7) | e.d1) - 8192) / 8192.f * mpe.range[ch]; // (2 semitones, unless RPN 0 said otherwise)
        } else if (type == 0xB0) {
            const int before = rt.sampler.cc[64] ? rt.sampler.cc[64]-1 : 0;
            if (e.d1 != 121) rt.sampler.cc[e.d1 & 127] = (e.d2 & 127) + 1;
            switch (e.d1) {
            case 11: rt.clip.expression.reset(); break;
            case 1: rt.clip.wheel.reset(); rt.modWheel = float(e.d2) / 127.f; break;
            case 5: // glide time: 0..127 is 0..1.5 s, on a curve
                rt.ccGlide = 1500.f * s88m::pow(float(e.d2) / 127.f, 2.f);
                rt.applyGlide(tr);
                break;
            case 65: // glide on and off
                rt.ccGlideOn = e.d2 >= 64 ? 1 : 0;
                rt.applyGlide(tr);
                break;
            case 64:
                if (tr.mode == MODE_POLY) {
                    const int sound = tr.soundOk(rt.snd);
                    const auto& map = tr.sound(sound).sampler;
                    if (map && rt.sampler.pedal(*map, before, e.d2)) {
                        rt.sampler.pedalEvent = true;
                        press(t, 60, 127, 0, sound, 0, 1, -1);
                        rt.sampler.pedalEvent = false;
                    }
                }
                rt.clip.pedal.reset();
                rt.sustain = e.d2 >= 64;
                rt.pedal = float(e.d2) / 127.f;
                releaseWaiting(t);
                break;
            // ---- THE PEDALS (docs/PIANO.md 9.12): the sostenuto and the soft pedal
            case 66:
                if (!rt.sostenuto && e.d2 >= 64) { // down: it catches the dampers that are up now
                    rt.sostenuto = true;
                    for (int n = 0; n < 128; ++n) rt.sostCaught[n] = ((rt.struck.down[n >> 5] >> (n & 31)) & 1) || (rt.sustain && waiting_(n));
                } else if (rt.sostenuto && e.d2 < 48) { // up: what it held and no key or sustain pedal holds comes up
                    rt.sostenuto = false;
                    std::fill_n(rt.sostCaught, 128, false);
                    releaseWaiting(t);
                }
                break;
            case 67: rt.soft = float(e.d2) / 127.f; break;
            case 74: rt.slide = clampf((float(e.d2) - SLIDE_REST) / 63, -1, 1); break;
            case 120: case 123: { // all sound off (now), all notes off (released)
                if (shared(t) && (playsOn[t] != t || e.d1 == 123)) letGo(t); // (its own keys: another track may hold others on the same instrument)
                else { releaseTrack(t, e.d1 == 120); std::memset(rt.keys, 0, sizeof rt.keys); }
                trk[size_t(playsOn[t])].struck.removeIf([&](auto a) { return a.track == t; });
                for (auto& s : rt.sustained) s = 0;
                for (bool& c : rt.sostCaught) c = false; // (THE PEDALS)
                for (int n = 0; n < 128; ++n) { rt.nouts[n] = 0; rt.arpNn[n] = 0; rt.arpBy[n] = 0; }
                rt.nheld = 0; rt.latched = false; rt.keysDown = 0; rt.barDirty = true;
                clearLayersLive(t);
                int w = 0;
                for (int q = 0; q < numLive; ++q) if (liveQ[q].t != t) liveQ[w++] = liveQ[q];
                numLive = w;
                break;
            }
            case 121:
                resetControllers(t);
                break;
            default: break;
            }
        }
    }
    if (type == 0xB0 && (e.d1 == 120 || e.d1 == 123)) for (auto& r : keyRoutes[ch]) r.n = 0; // (its keys are let go)
}

} // namespace s88
