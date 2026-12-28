// Other makers' plug-ins in the engine (docs/PLUGIN-HOSTING.md 2). A hosted instrument plays its track's notes in place of the
// track's own voices; hosted effects come after the track's inserts, before its EQ. Each is run once a block, never once a
// note: what happens inside the block goes with it, at its frame. The song (Track::plugins) says what is where; the table
// (setExternalSlot) has the plug-ins themselves. On the audio thread nothing here locks, allocates or counts a reference.
#include "EngineImpl.h"
#include <algorithm>
#include <cmath>

namespace s88 {
namespace {
// the controllers an instrument hears, as MIDI out sends them (MidiOut.cpp), and the pedals. The track's level, pan and sends
// are the strip's, so they are not among them
constexpr int LANES[ExternalRt::CC_COUNT][2] = {
    { LD_CUTOFF, 74 }, { LD_RES, 71 }, { LD_DECAY, 75 }, { LD_BREATH, 2 }, { LD_SUSTAIN, 64 }, { LD_SOSTENUTO, 66 }, { LD_SOFT, 67 }, { -1, 1 } // (the last: the wheel)
};
} // namespace

// ====================================================================== the threads that open them
void Engine::setHosting(bool yes) {
    hosting = yes;
    if (yes && maxBlock > 0) extOut.assign(size_t(2 * maxBlock), 0.f); // (else prepare() makes it)
}

void Engine::setExternalSlot(int t, int s, std::shared_ptr<ExternalHostSlot> slot, uint32_t generation) {
    if (!hosting || t < 0 || t >= numTracks || s < 0 || s >= maxPluginSlots) return;
    ExternalTable::Slots gone; // (what was there is let go after the lock)
    const std::lock_guard<std::mutex> lock(extMu);
    auto* const of = extKept.of;
    int k = of[0].generation == generation ? 0 : of[1].generation == generation ? 1 : -1;
    if (k < 0) {
        if (!slot) return;
        k = of[0].generation == extGeneration.load(std::memory_order_acquire) ? 1 : 0; // (over the one that does not play)
        if (int32_t(generation - of[k].generation) < 0) return; // (a song that another took the place of before it ever played)
        std::swap(gone, of[k]);
        of[k].generation = generation;
    }
    std::swap(gone.at[size_t(t)][size_t(s)], of[k].at[size_t(t)][size_t(s)]);
    of[k].at[size_t(t)][size_t(s)] = std::move(slot);
    delete extPending.exchange(new ExternalTable(extKept), std::memory_order_acq_rel);
}

std::shared_ptr<ExternalHostSlot> Engine::externalSlot(int t, int s) const {
    if (t < 0 || t >= numTracks || s < 0 || s >= maxPluginSlots) return {};
    const std::lock_guard<std::mutex> lock(extMu);
    const uint32_t g = extGeneration.load(std::memory_order_acquire);
    for (const auto& of : extKept.of) if (of.generation == g) return of.at[size_t(t)][size_t(s)];
    return {};
}

// ====================================================================== a block begins
void Engine::extSwap() {
    if (extPending.load(std::memory_order_relaxed) == nullptr || extRetired.room() == 0) return; // (no room: the next block)
    ExternalTable* p = extPending.exchange(nullptr, std::memory_order_acq_rel);
    if (p == nullptr) return;
    if (extNow != nullptr) extRetired.push(extNow);
    extNow = p;
}

ExternalHostSlot* Engine::extSlot(int t, const PluginSlotSpec& p) const {
    if (extSlots == nullptr) return nullptr;
    ExternalHostSlot* x = extSlots->at[size_t(t)][size_t(p.slot)].get();
    return x != nullptr && x->spec.pluginId == p.pluginId ? x : nullptr; // (the song may be a step ahead of the host)
}

void Engine::extBegin() {
    extSwap();
    extSlots = nullptr;
    if (extNow != nullptr) for (const auto& of : extNow->of) if (extSlots == nullptr && of.generation == cur->generation) extSlots = &of;
    extPlays = 0;
    ExternalRt* const rt = extRt.get();
    if (rt == nullptr) return;
    const Song& S = cur->song;
    for (int t = 0; t < S.nTracks; ++t) {
        const Track& tr = S.tracks[size_t(t)];
        ExternalRt::Track& at = rt->at[t];
        for (const PluginSlotSpec& p : tr.plugins) {
            ExternalHostSlot* const x = extSlot(t, p);
            ExternalRt::Slot& s = at.slots[p.slot];
            if (x != nullptr) x->look();
            const uint64_t serial = x != nullptr ? x->serial : 0;
            if (s.serial != serial) { // another plug-in: it has heard nothing yet
                s.serial = serial;
                s.nHand = 0;
                s.waiting.clear();
                s.idle = true;
                for (auto& w : s.said) w.on = false;
                if (p.isInstrument) { at.nMidi = at.nWaiting = 0; s.hush = true; } // (nor is it to: they were another's notes)
            }
            if (const uint32_t anew = x != nullptr ? x->states() : 0; anew != s.anew) {
                s.anew = anew;
                for (auto& w : s.said) w.value = -1;
            }
            s.nParams = s.nHand; // (what the lanes said of a block that was not run is out of date)
            if (s.idle) for (auto& w : s.said) w.value = -1;     // (so all of it is said again)
            // (a macro turned by hand is not looked for here: whoever opened the plug-in says so, for it alone knows whether the
            // plug-in's own state says something newer: src/host/SongPlugins.cpp)
            if (!p.isInstrument || tr.mode == MODE_AUDIO) continue;
            extPlays |= 1u << t;
            at.instrument = p.slot;
            if (!s.idle) continue;
            for (auto& k : at.held) k.clear();
            std::fill_n(at.sent, int(ExternalRt::SENT_COUNT), int16_t(0));
        }
    }
}

// ====================================================================== what happens in it
void Engine::extEmit(int t, uint8_t a, uint8_t b, uint8_t c) {
    ExternalRt::Track& at = extRt.get()->at[t];
    const bool off = (a & 0xF0) == 0x80;
    if (at.nMidi >= ExternalRt::maxMidi - (off ? 0 : 128)) { // (the last places are kept for the notes' ends)
        if (off) at.slots[at.instrument].hush = true;        // (none left for this one: they all end)
        return;
    }
    at.midi[at.nMidi++] = { blockPos, a, b, c, 0 };
}

void Engine::extNoteOn(int t, int note, int vel) {
    const Track& tr = cur->song.tracks[size_t(t)];
    const int key = tr.mode == MODE_DRUMS ? 36 + tr.padOf(note) : std::clamp(note, 0, 127); // (as MIDI out has a pad)
    extControls(t);
    KeyOwners& held = extRt.get()->at[t].held[key];
    if (held.any()) extEmit(t, 0x80, uint8_t(key), 64); // (struck again: the last let go first)
    extEmit(t, 0x90, uint8_t(key), uint8_t(std::clamp(vel, 1, 127)));
    keyDown(held, t);
}

void Engine::extNoteOff(int t, int note, int rvel, uint32_t own) {
    const Track& tr = cur->song.tracks[size_t(t)];
    const int key = tr.mode == MODE_DRUMS ? 36 + tr.padOf(note) : std::clamp(note, 0, 127);
    KeyOwners& held = extRt.get()->at[t].held[key];
    if (!held.any()) return;
    if (own == ANYONE) held.clear();
    else if (!held.up(own, handBit(own))) return; // (another still has it down)
    extEmit(t, 0x80, uint8_t(key), uint8_t(std::clamp(rvel, 0, 127)));
}

void Engine::extNotesOff(int t) {
    if (!extHas(t)) return;
    KeyOwners* const held = extRt.get()->at[t].held;
    for (int k = 0; k < 128; ++k) if (held[k].any()) { extEmit(t, 0x80, uint8_t(k), 64); held[k].clear(); }
}

void Engine::extHush() {
    ExternalRt* const rt = extRt.get();
    if (rt == nullptr) return;
    for (ExternalRt::Track& at : rt->at) {
        at.nMidi = at.nWaiting = 0;
        for (auto& k : at.held) k.clear();
        for (ExternalRt::Slot& s : at.slots) {
            s.hush = true;
            if (s.waiting.n == 0) continue;
            s.waiting.clear(); // (of the place the song has left: it is not heard, so neither is this)
            for (auto& w : s.said) w.value = -1; // (and nobody was told: the lanes say it again)
        }
    }
}

// the track's wheel, bend, pressure and lanes, where they moved
void Engine::extControls(int t) {
    ExternalRt::Track& at = extRt.get()->at[t];
    const TrackRt& rt = trk[size_t(t)];
    const auto moved = [&](int k, int v, int rest) { // (one that stands at its rest is not sent until it has left it)
        if (at.sent[k] == v + 1 || (at.sent[k] == 0 && v == rest)) return false;
        at.sent[k] = int16_t(v + 1);
        return true;
    };
    const auto seven = [](float x) { return std::clamp(int(std::lround(x)), 0, 127); };
    for (int k = 0; k < ExternalRt::CC_COUNT; ++k) {
        const bool wheel = LANES[k][0] < 0;
        const float wheelNow = std::max(rt.modWheel, t == selected.load(std::memory_order_relaxed) ? modWheelUi : 0.f) * 127;
        const float v = wheel ? wheelNow : rt.lane[LANES[k][0]];
        if (v < 0) { // no lane here now: a pedal it held down comes up
            if (LANES[k][1] >= 64 && LANES[k][1] <= 67 && at.sent[k] > 1 && moved(k, 0, 0)) extEmit(t, 0xB0, uint8_t(LANES[k][1]), 0);
            continue;
        }
        if (moved(k, seven(v), wheel ? 0 : -1)) extEmit(t, 0xB0, uint8_t(LANES[k][1]), uint8_t(seven(v)));
    }
    const float up = rt.bend + std::max(0.f, rt.lane[LD_BEND]); // (the BEND lane is semitones up, as our own voices have it)
    const int bend = std::clamp(8192 + int(std::lround(up / 2 * 8192)), 0, 16383); // (+-2 semitones, as MIDI in has it: no further)
    if (moved(ExternalRt::SENT_BEND, bend, 8192)) extEmit(t, 0xE0, uint8_t(bend & 127), uint8_t(bend >> 7));
    const int press = seven(rt.pressure * 127);
    if (moved(ExternalRt::SENT_PRESSURE, press, 0)) extEmit(t, 0xD0, uint8_t(press), 0);
}

void Engine::extPolyPressure(int t, int note, int v) {
    const Track& tr = cur->song.tracks[size_t(t)];
    const int key = tr.mode == MODE_DRUMS ? 36 + tr.padOf(note) : std::clamp(note, 0, 127);
    if (extRt.get()->at[t].held[key].any()) extEmit(t, 0xA0, uint8_t(key), uint8_t(std::clamp(v, 0, 127)));
}

void Engine::extParam(int t, int s, uint32_t id, float value) {
    ExternalRt* const rt = extRt.get();
    if (rt == nullptr || t < 0 || t >= numTracks || s < 0 || s >= maxPluginSlots) return;
    ExternalRt::Slot& slot = rt->at[t].slots[s];
    if (std::none_of(std::begin(slot.said), std::end(slot.said), [&](const auto& w) { return w.on && w.id == id; })) // (what a lane that is over still had to say of it is older than this)
        slot.waiting.without(id);
    int k = 0;
    while (k < slot.nHand && slot.params[k].id != id) ++k;
    if (k == ExternalRt::maxParams || (k == slot.nHand && slot.nParams > slot.nHand)) return; // (the block's are complete)
    slot.params[k] = { 0, id, clampf(value, 0, 1) };
    slot.nHand = std::max(slot.nHand, k + 1);
    slot.nParams = std::max(slot.nParams, slot.nHand);
}

// ====================================================================== where the song is
void Engine::extPlace(int n, double p0, double p1, double sps) {
    ExternalRt& x = *extRt.get();
    const Song& S = cur->song;
    const double loopLen = double(S.loop[1] - S.loop[0]) * 16;
    // the time of a place in the song, in frames
    const auto framesTo = [&](double q) {
        if (mode != 1 || (host.valid && syncToHost.load(std::memory_order_relaxed))) return q * sps;
        if (S.curve.on()) return S.curve.at(q) * sr;
        double time = 0, from = 0, was = S.bpm;
        for (const auto& t : S.tempo) {
            const double to = std::min(q, double(t.first) * 16);
            if (to > from) { time += (to - from) * 15 / was; from = to; }
            was = t.second;
        }
        return (S.tempo.empty() ? q * sps : (time + (q - from) * 15 / was) * sr);
    };
    const auto put = [&](ExternalTransport& at, double q) {
        at.bpm = bpm;
        at.ppq = q / 4;
        at.barPpq = std::floor(q / 16 + 1e-9) * 4;
        at.playing = playing;
        at.looping = playing && mode == 1 && loopLen > 0;
        at.loopFrom = 0;
        at.loopTo = loopLen / 4;
    };
    x.cut = 0;
    x.placed = playing;
    if (!playing) {
        const double q = double(startBar) * 16;
        put(x.from[0], q);
        x.from[0].samplePos = std::llround(framesTo(q));
        x.expect = -1;
        return;
    }
    double wrap = 1e300;
    double q = songSteps(0, p0, wrap);
    if (q < 0) { q = p0; wrap = 1e300; x.placed = false; } // (a pattern by itself is nowhere in the song)
    put(x.from[0], q);
    x.from[0].samplePos = x.expect >= 0 && std::fabs(q - x.expect) < 0.02 ? x.sample : std::llround(framesTo(q));
    x.sample = x.from[0].samplePos + n;
    x.expect = q + p1 - p0;
    const double top = p0 + wrap;
    if (top >= p1 - 1e-9) return;
    const int cut = warpOn ? warpFrame(top) : int(std::ceil((top - p0) * sps - 1e-6));
    if (cut <= 0 || cut >= n) return;
    double rest = 0;
    const double q2 = std::max(0.0, songSteps(0, top + 1e-7, rest));
    x.cut = cut;
    put(x.from[1], q2);
    x.from[1].samplePos = std::llround(framesTo(q2));
    x.sample = x.from[1].samplePos + n - cut;
    x.expect = q2 + p1 - top;
}

// The song's lanes over this block, a point every 64 samples or a little sparser where many move at once, or wait for long. A parameter whose lane
// has ended (the song stopped, or the lane is gone or off) goes back to where a hand, or its state, had it
void Engine::extLanes(int n, double sps) {
    constexpr int every = 64;
    ExternalRt& x = *extRt.get();
    const Song& S = cur->song;
    for (int t = 0; t < S.nTracks; ++t) {
        const Track& tr = S.tracks[size_t(t)];
        for (const PluginSlotSpec& p : tr.plugins) {
            ExternalRt::Slot& s = x.at[t].slots[p.slot];
            const auto target = [&](const PluginLane& l, uint32_t& id) {
                if (!x.placed || l.slot != p.slot) return false;
                id = l.macro >= 0 ? p.macroMap[size_t(l.macro)].id : l.id;
                return l.macro < 0 || p.macroMap[size_t(l.macro)].on;
            };
            for (auto& w : s.said) w.now = false;
            int lanes = 0;
            for (const PluginLane& l : tr.pluginLanes) {
                uint32_t id = 0;
                if (!target(l, id)) continue;
                ++lanes;
                ExternalRt::Slot::Said* w = nullptr; // (its own place, or the first free one: there is one for every lane)
                for (auto& q : s.said) if ((q.on || q.now) && q.id == id) { w = &q; break; }
                if (w == nullptr) for (auto& q : s.said) if (!q.on && !q.now) { w = &q; w->id = id; w->value = -1; break; }
                if (w != nullptr) w->now = true;
            }
            const ExternalHostSlot* const slot = extSlot(t, p);
            for (auto& w : s.said) {
                if (w.on && !w.now) {
                    const float rest = extRest(p, slot, w.id);
                    if (s.before > 0 && !s.idle && s.nParams < ExternalRt::maxParams) s.params[s.nParams++] = { 0, w.id, rest }; // (when the last of the lane has been heard)
                    else extParam(t, p.slot, w.id, rest);
                }
                w.on = w.now;
            }
            const int room = ExternalRt::maxParams - s.nParams;
            if (lanes == 0 || lanes > room) continue;
            int step = every;
            while ((n + step - 1) / step * lanes > room) step *= 2;
            while ((s.before + n) / step * lanes > ExternalRt::Slot::Queue::most * 3 / 4) step *= 2; // (they wait, and there is so much room)
            const int64_t skip = step > n ? (s.clock / n) % (step / n) : 0; // (further apart than blocks are: only some have one)
            if (skip != 0) continue;
            for (int i = 0; i < n; i += step) {
                const int second = x.cut > 0 && i >= x.cut;
                const double bar = (x.from[second].ppq + (i - (second ? x.cut : 0)) / sps / 4) / 4;
                for (const PluginLane& l : tr.pluginLanes) {
                    uint32_t id = 0;
                    if (!target(l, id)) continue;
                    const float v = l.macro >= 0 ? p.macroMap[size_t(l.macro)].at(l.at(bar)) : l.at(bar);
                    auto* const w = std::find_if(std::begin(s.said), std::end(s.said), [&](const auto& q) { return q.on && q.id == id; });
                    if (w == std::end(s.said) || std::fabs(w->value - v) < 1e-5f) continue;
                    w->value = v;
                    s.params[s.nParams++] = { i, id, v };
                }
            }
        }
    }
}

// what a hand set since its state; else what it was found at (a macro that was turned is in that too); else, where nobody has
// asked it, what the song says
float Engine::extRest(const PluginSlotSpec& p, const ExternalHostSlot* slot, uint32_t id) const {
    for (const auto& q : p.params) if (q.first == id) return q.second;
    float v = 0.f;
    for (size_t k = 0; k < p.macroMap.size(); ++k) if (p.macroMap[k].on && p.macroMap[k].id == id) v = p.macroMap[k].at(p.macros[k]);
    return slot != nullptr ? slot->restOf(id, v) : v;
}

// ====================================================================== the plug-ins run
namespace {
// one part of a block for a slot: its frames, the events that fall in them, and where the song is then
void part(ExternalBlock& b, const ExternalRt& rt, const ExternalRt::Slot& s, const ExternalParamEvent* params, int nParams, int second, int n) {
    b.base = second ? rt.cut : 0;
    b.frames = (second || rt.cut == 0 ? n : rt.cut) - b.base;
    b.at = rt.from[second];
    const auto* const end = params + nParams;
    const auto* const cut = rt.cut == 0 ? end : std::partition_point(params, end, [&](const ExternalParamEvent& e) { return e.offset < rt.cut; });
    b.params = second ? cut : params;
    b.numParams = int((second ? end : cut) - b.params);
    b.hush = !second && (s.hush || s.idle);
}
// What an effect is told in this block, when the track is `late` before it: what a hand did at once, and of the lanes what has
// waited as long as the sound. told: room for maxParams of them. used: how many had been waiting
int waited(ExternalRt::Slot& s, int late, int n, ExternalParamEvent* told, int& used) {
    for (int i = s.nHand; i < s.nParams; ++i) {
        const int64_t due = s.clock + s.params[i].offset + late; // (never before one that was said before it)
        s.waiting.push({ s.waiting.n > 0 ? std::max(due, s.waiting.at(s.waiting.n - 1).due) : due, s.params[i].id, s.params[i].value });
    }
    s.nParams = s.nHand;
    int k = s.nHand;
    std::copy_n(s.params, k, told);
    for (used = 0; used < s.waiting.n && k < ExternalRt::maxParams && s.waiting.at(used).due < s.clock + n; ++used)
        told[k++] = { int(std::max<int64_t>(0, s.waiting.at(used).due - s.clock)), s.waiting.at(used).id, s.waiting.at(used).value };
    s.clock += n;
    return k;
}
void ran(ExternalRt::Slot& s, const ExternalHostSlot& x, bool last) {
    s.idle = !x.running();
    if (s.idle) return; // (one that is not running gets its parameters when it does)
    if (last) s.nHand = s.nParams = 0;
    s.hush = false;
}
} // namespace

int Engine::extKeyTrack(int t) const {
    if (!extHas(t)) return -1;
    const PluginSlotSpec& p = *cur->song.tracks[size_t(t)].pluginInstrument();
    InsertSlot tap;
    tap.type = INS_USER; tap.key = p.key; tap.keyPad = p.keyPad;
    int kt = -1, kp = -1;
    return !p.bypass && keyTap(tap, kt, kp) ? kt : -1;
}

int Engine::extDepth(int t) const {
    for (int k = 0; k <= numTracks; ++k) if ((t = extKeyTrack(t)) < 0 || !extHas(t)) return k;
    return -1;
}

void Engine::extLates() {
    ExternalRt* const rt = extRt.get();
    if (rt == nullptr || extPlays == 0) return;
    const Song& S = cur->song;
    int deepest = 0;
    for (int t = 0; t < S.nTracks; ++t) if (extHas(t)) deepest = std::max(deepest, extDepth(t));
    for (int d = 0; d <= deepest; ++d) for (int t = 0; t < S.nTracks; ++t) {
        if (!extHas(t) || std::max(0, extDepth(t)) != d) continue;
        const PluginSlotSpec& p = *S.tracks[size_t(t)].pluginInstrument();
        const ExternalHostSlot* const x = extSlot(t, p);
        ExternalRt::Slot& s = rt->at[t].slots[p.slot];
        const int kt = extDepth(t) < 0 ? -1 : extKeyTrack(t);
        s.before = kt >= 0 && pdcOn.load(std::memory_order_relaxed) ? srcLate(kt) : 0; // (with the PDC off nothing waits)
        s.late = std::min(s.before + (x != nullptr ? x->latency(!p.bypass) : 0), PDC_CAP - 1);
    }
}

// what came to pass in this block goes to the end of the queue, and what is due in it comes out
void Engine::extWaitMidi(ExternalRt::Track& at, int n) {
    ExternalRt::Slot& s = at.slots[at.instrument];
    if (s.before > 0 || at.nWaiting > 0) {
        for (int i = 0; i < at.nMidi; ++i) {
            if (at.nWaiting == ExternalRt::Track::maxWaiting) { s.hush = true; at.nWaiting = 0; break; } // (never a note that nobody lets go)
            const int64_t when = at.clock + at.midi[i].offset + s.before;
            at.waiting[at.nWaiting] = { at.nWaiting > 0 ? std::max(when, at.waiting[at.nWaiting - 1].due) : when, at.midi[i] };
            ++at.nWaiting;
        }
        at.nMidi = 0;
        int k = 0;
        for (; k < at.nWaiting && at.nMidi < ExternalRt::maxMidi && at.waiting[k].due < at.clock + n; ++k) {
            at.midi[at.nMidi] = at.waiting[k].m;
            at.midi[at.nMidi++].offset = int(std::max<int64_t>(0, at.waiting[k].due - at.clock));
        }
        std::copy(at.waiting + k, at.waiting + at.nWaiting, at.waiting);
        at.nWaiting -= k;
    }
    at.clock += n;
}

int Engine::srcLate(int t) const {
    if (!extHas(t)) return cur->song.tracks[size_t(t)].netLate;
    const ExternalRt::Track& at = extRt.get()->at[t];
    return at.slots[at.instrument].late;
}

// Every instrument is given its block before the first is waited for: they work side by side. Those that listen to another
// hosted one come after it, as late as that is; where some listen to each other in a ring, none of those has a KEY
void Engine::extInstruments(int n) {
    ExternalRt* const rt = extRt.get();
    if (rt == nullptr) return;
    const Song& S = cur->song;
    extLates();
    int depth[numTracks], deepest = 0;
    for (int t = 0; t < S.nTracks; ++t) {
        depth[t] = extHas(t) ? extDepth(t) : 0;
        deepest = std::max(deepest, depth[t]);
        if (extHas(t)) extWaitMidi(rt->at[t], n);
    }
    ExternalParamEvent told[ExternalRt::maxParams];
    for (int second = 0; !notesOnly && extPlays != 0 && second <= (rt->cut > 0); ++second) {
        for (int d = 0; d <= deepest; ++d) {
            const auto each = [&](auto&& f) {
                for (int t = 0; t < S.nTracks; ++t) {
                    if (!extHas(t) || std::max(0, depth[t]) != d) continue;
                    const PluginSlotSpec& p = *S.tracks[size_t(t)].pluginInstrument();
                    if (ExternalHostSlot* x = extSlot(t, p)) f(t, p, *x, rt->at[t]);
                    else rt->at[t].slots[p.slot].idle = true;
                }
            };
            each([&](int t, const PluginSlotSpec& p, ExternalHostSlot& x, ExternalRt::Track& at) {
                ExternalBlock& b = at.block;
                b = {};
                ExternalRt::Slot& s = at.slots[p.slot];
                const bool wait = s.before > 0 || s.waiting.n > 0;
                int used = 0;
                const int nTold = !wait ? s.nParams : second ? s.nTold : waited(s, s.before, n, told, used);
                if (wait && !second) { // (kept: its lines are read twice where the block is cut)
                    std::copy_n(told, nTold, s.params);
                    s.nTold = nTold;
                    s.waiting.drop(used);
                }
                part(b, *rt, s, s.params, nTold, second, n);
                b.out[0] = extOut.data();
                b.out[1] = b.out[0] + maxBlock;
                const auto first = std::partition_point(at.midi, at.midi + at.nMidi, [&](const ExternalMidiMsg& m) { return m.offset < b.base; });
                const auto last = std::partition_point(first, at.midi + at.nMidi, [&](const ExternalMidiMsg& m) { return m.offset < b.base + b.frames; });
                b.midi = first;
                b.numMidi = int(last - first);
                InsertSlot tap;
                tap.type = INS_USER; tap.key = p.key; tap.keyPad = p.keyPad;
                int kt = -1, kp = -1;
                if (!p.bypass && keyTap(tap, kt, kp) && (!extHas(kt) || depth[t] > 0)) {
                    takeKeys(kt, n);
                    b.in[2] = b.in[3] = keyTapBuf(kt, kp) + b.base;
                }
                x.begin(b, !p.bypass);
            });
            each([&](int t, const PluginSlotSpec& p, ExternalHostSlot& x, ExternalRt::Track& at) {
                const ExternalBlock& b = at.block;
                x.finish(b, !p.bypass);
                ran(at.slots[p.slot], x, second || rt->cut == 0);
                float* L = &trackBuf[size_t(t * 2 * maxBlock)] + b.base;
                float* R = L + maxBlock;
                for (int i = 0; i < b.frames; ++i) { L[i] += b.out[0][i]; R[i] += b.out[1][i]; }
            });
        }
    }
    for (int t = 0; t < numTracks; ++t) rt->at[t].nMidi = 0;
}

// late: how late the track is before the first of them, for the keys they listen to
void Engine::extEffects(int t, float* L, float* R, int n, int late) {
    ExternalRt* const rt = extRt.get();
    if (rt == nullptr) return;
    for (const PluginSlotSpec& p : cur->song.tracks[size_t(t)].plugins) {
        if (p.isInstrument) continue;
        ExternalRt::Slot& s = rt->at[t].slots[p.slot];
        ExternalHostSlot* const x = extSlot(t, p);
        if (x == nullptr) { s.idle = true; continue; } // (it is not here: the track goes by)
        const bool on = !p.bypass && !((st.pluginBypassed[t] >> p.slot) & 1);
        const float* key = nullptr;
        InsertSlot tap;
        tap.type = INS_USER; tap.key = p.key; tap.keyPad = p.keyPad;
        int kt = -1, kp = -1;
        if (!p.bypass && keyTap(tap, kt, kp)) {
            key = keyTapBuf(kt, kp);
            if (PdcLine* line = pdc.on ? pdcPlug[t][p.slot].get() : nullptr) { // (as late as what it is the key to)
                std::copy_n(key, n, pdcKeyBuf.data());
                line->run(pdcKeyBuf.data(), nullptr, n, pdc.comp ? std::max(0, late - srcLate(kt)) : 0);
                key = pdcKeyBuf.data();
            }
        }
        s.before = late;
        ExternalParamEvent told[ExternalRt::maxParams];
        int used = 0;
        const bool wait = late > 0 || s.waiting.n > 0;
        const int nTold = wait ? waited(s, late, n, told, used) : s.nParams;
        for (int second = 0; second <= (rt->cut > 0); ++second) {
            ExternalBlock b;
            part(b, *rt, s, wait ? told : s.params, nTold, second, n);
            b.in[0] = L + b.base;
            b.in[1] = R + b.base;
            if (key != nullptr) b.in[2] = b.in[3] = key + b.base;
            b.out[0] = extOut.data();
            b.out[1] = b.out[0] + maxBlock;
            x->begin(b, on);
            x->finish(b, on);
            ran(s, *x, second || rt->cut == 0);
            std::copy_n(b.out[0], b.frames, L + b.base);
            std::copy_n(b.out[1], b.frames, R + b.base);
        }
        if (!s.idle) s.waiting.drop(used); // (one that did not run is told later)
        late += s.late;
    }
}

} // namespace s88
