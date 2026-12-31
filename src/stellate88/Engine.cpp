#include "MidiQueue.h"
#include "EngineRt.h"
#include "Vintage.h"
#include "Glottis.h"
#include "Dests.h"
#include "VoiceDsp.h"
#include "OscLib.h"
#include "Piano.h" // (PIANO: the stretch the track's board tunes the other strings to)
#include "Guitar.h" // (GUITAR: which string a note is on)
#include "Hand.h"
#include "StruckKeys.h"
#include <algorithm>
#include <bitset>
#include <cmath>
#include <cstring>

namespace s88 {

using namespace eng;

float OrganConsole::pressure(uint64_t now) const {
    if (pallets < 0 || now < changed) return 0;
    const float dt = float(double(now - changed) / sr);
    if (!pallets && dt > .8f) return 0;
    return Performer::chestDrop(unsigned(pallets), loss, dt);
}

void OrganConsole::load(int keys, uint64_t now) {
    if (keys == pallets) return;
    loss = pressure(now);
    changed = now;
    pallets = keys;
}

void OrganConsole::prepare(double rate) {
    sr = rate;
    clear();
}

void OrganConsole::clear() {
    pallets = -1;
    changed = 0;
    loss = 0;
    if (room) room->clear();
    fed = false;
    echo = 0;
    for (int i = 0; i < 4; ++i) { wall[i] = 0; tap[i] = 0; }
}

// Four unequal paths, mixed by a lossless reflection before wall losses.
// Only pipes enter this return. Their direct sound keeps the normal strip.
void OrganConsole::church(float in, float& l, float& r) {
    if (!room || room->air.empty()) return;
    constexpr double distance[] = {.0317, .0431, .0533, .0619};
    int pos[4], base = 0;
    float sum = 0;
    for (int i = 0; i < 4; ++i) {
        const int length = int(distance[i] * sr);
        pos[i] = base + tap[i];
        if (++tap[i] >= length) tap[i] = 0;
        base += length;
        wall[i] += .48f * (room->air[size_t(pos[i])] - wall[i]);
        sum += wall[i];
    }
    for (int i = 0; i < 4; ++i)
        room->air[size_t(pos[i])] = in + .72f * (wall[i] - .5f * sum);
    l += .105f * (wall[0] + wall[2]);
    r += .105f * (wall[1] + wall[3]);
}

bool OrganConsole::mix(float* left, float* right, int from, int to) {
    if (!room || room->input.empty()) { fed = false; echo = 0; return false; }
    bool ringing = echo;
    for (int i = from; i < to; ++i) {
        auto& f = room->input[size_t(i)];
        if (f != 0) echo = int(1.65 * sr);
        if (echo) {
            church(f, left[i], right[i]);
            if (--echo == 0) {
                for (float& v : wall) v = 0;
                std::fill(room->air.begin(), room->air.end(), 0.f);
            }
        }
        f = {};
    }
    fed = false;
    return ringing || echo;
}

/** a drum machine's supply: what the pads struck just before this one are still drawing. By the clock, so no block's length is in it */
template <class V> static void weigh(V& vs, int n, int vi) {
    for (auto& own : vs[vi].ops) {
        float sum = 0;
        for (int i = 0; i < n; ++i) if (i != vi && vs[i].on && vs[i].pad >= 0) {
            const double ago = own.dr.at - vs[i].ops[0].dr.at;
            if (!vs[i].ops[0].dr.done && ago >= 0 && ago < .3) sum += float(s88m::exp(-ago / .06)) * .5f;
        }
        own.dr.load = sum;
    }
}

Engine::Engine() : lent(std::make_unique<Lenders>()), ghosts(size_t(numTracks * numGhosts)), trk(numTracks),
    scratch(std::make_unique<NoteList>()), scratch2(std::make_unique<NoteList>()), liveList(std::make_unique<NoteList>()) {
#ifndef S88_PORTABLE_SILVERFISH
    // The fixed controller bank has its own oscillator and no sample playback.
    sincTab(); // (its table made here, never on the audio thread)
    installAudioBridges(); // (global audio bridge pointers initialized once, off the audio thread)
#endif
    for (int t = 0; t < numTracks; ++t)
        for (int g = 0; g < numGhosts; ++g) { Voice& v = ghosts[size_t(t * numGhosts + g)]; v.t = t; v.ghost = true; }
    for (int t = 0; t < numTracks; ++t) { ladders[t] = isd::Ladder::make(t); ladders8[t] = isd::Ladder::make8(t); }
#ifndef S88_PORTABLE_SILVERFISH
    (void)oscLib();
#endif
    for (int i = 0; i < numPerformTargets; ++i) { paramOut[i] = 0; paramDirty[i] = false; }
    seedStreams(1);
    for (int t = 0; t < numTracks; ++t) playsOn[t] = int8_t(t);
    for (auto& w : woods) w = std::make_unique<wood::Voicing>();
    for (auto& rt : trk) for (float& l : rt.lane) l = -1;
    tablesFor(ONE_THREAD ? 1 : numTracks);
    (void)destAt(int(dests().size())); // (its tables are made here, and not as a song plays)
    (void)insertDest(0, 0);
    (void)scaleSteps("MAJOR");
}

// Destinations, bowed bodies and sampler storage. With one thread, for the tracks a song has.
void Engine::tablesFor(int tracks) {
    for (int t = 0; t < numTracks; ++t) {
        TrackRt& rt = trk[size_t(t)];
        if (t >= tracks) {
            // Clearing a vector keeps its capacity. Return the tables when the track goes.
            for (auto* v : { &rt.glane, &rt.tx, &rt.txM, &rt.txN }) std::vector<float>().swap(*v);
            std::vector<wood::State>().swap(rt.wood);
            if (std::none_of(std::begin(rt.nouts), std::end(rt.nouts), [](uint8_t n) { return n != 0; }))
                rt.outs.reset();
            auto& p = rt.sampler;
            if (!p.remaining && std::none_of(p.heads.begin(), p.heads.end(), [](const auto& h) { return h.owner != 0; })) {
                decltype(p.heads)().swap(p.heads);
                decltype(p.turns)().swap(p.turns);
            }
            continue;
        }
        if (!rt.glane.empty()) continue;
        // Keep these stable for held keys and sampler heads through a song change.
        if (!rt.outs) rt.outs = std::make_unique<LiveRt::Notes[]>(128);
        rt.sampler.prepare();
        rt.wood.resize(size_t(numOps));
        for (auto& b : rt.wood) { b.rest(); b.model = -1; }
        rt.glane.assign(dests().size(), -1.f);
        rt.tx.assign(dests().size(), 0.f);
        rt.txM.assign(dests().size(), 0.f);
        rt.txN.assign(dests().size(), 0.f);
    }
}

Engine::~Engine() {
    graph.stop();
    delete pending.exchange(nullptr);
    delete waiting;
    delete cur;
    // Only drain ownership queues. Idle maintenance would touch the oscillator
    // and singer caches, which may already be gone at native module shutdown.
    Snapshot* old = nullptr;
    while (retired.pop(old)) delete old;
    Spent part;
    while (spent.pop(part)) part.end(part.part);
}

void Engine::setParallelTracks(bool on, int extraWorkers) {
#ifdef __EMSCRIPTEN__
    (void)extraWorkers;
    parallelOn.store(false, std::memory_order_release);
    graph.stop();
#else
    if (!on) {
        parallelOn.store(false, std::memory_order_release);
        graph.stop();
        return;
    }
    const int hw = int(std::thread::hardware_concurrency());
    const int w = extraWorkers > 0 ? extraWorkers : std::clamp(hw > 1 ? hw - 1 : 0, 0, 4);
    parallelOn.store(false, std::memory_order_release);
    if (maxBlock > 0 && workerVblocks[0].empty()) workerBlocks();
    graph.start(w);
    parallelOn.store(graph.workerCount() > 0, std::memory_order_release);
#endif
}

// each worker's own control blocks, made only for an engine that has workers
void Engine::workerBlocks() {
    for (auto& wv : workerVblocks) {
        wv.clear();
        for (int k = 0; k < 4 * (maxBlock / CTL + 2) + 1; ++k) wv.push_back(std::make_unique<VoiceBlock>());
    }
}

// The publication, borrow and epoch markers share one sequential order.
// A reader of the old pointer must have entered before publication. Only
// the block still in flight at that point can need the old owner.
void Engine::publishExternal(ExternalSlot& place, std::shared_ptr<ExternalHostSlot> slot) {
    place.published.store(slot.get());
    const auto epoch = renderEpoch.load();
    if (place.owner && (epoch & 1)) retiredSlots.push_back({epoch, std::move(place.owner)});
    place.owner = std::move(slot);
}

void Engine::setExternalInsertSlot(int t, int k, std::shared_ptr<ExternalHostSlot> slot) {
    if (t < 0 || t >= numTracks || k < 0) return;
    outsideWaits.erase(std::remove_if(outsideWaits.begin(), outsideWaits.end(), [&](const Outside& o) { return o.t == t && o.k == k; }), outsideWaits.end());
    if (k < insertCount(t)) publishExternal(rows.track[t][size_t(k)]->outside, std::move(slot));
    else if (slot) outsideWaits.push_back({ t, k, std::move(slot) }); // (its slot is not here yet)
    extAny.store(true, std::memory_order_release);
}

void Engine::setExternalInstrumentSlot(int t, std::shared_ptr<ExternalHostSlot> slot) {
    if (t < 0 || t >= numTracks) return;
    publishExternal(extInstSlots[size_t(t)], std::move(slot));
    extAny.store(true, std::memory_order_release);
}

std::shared_ptr<ExternalHostSlot> Engine::externalInsertSlot(int t, int k) const {
    if (t < 0 || t >= numTracks || k < 0) return {};
    if (k < insertCount(t)) return rows.track[t][size_t(k)]->outside.owner;
    for (const Outside& o : outsideWaits) if (o.t == t && o.k == k) return o.slot;
    return {};
}

ExternalHostSlot* Engine::outsideOf(const InsertSlot& s) const {
    if (!extAny.load(std::memory_order_acquire) || !s.at) return {};
    auto* custom = s.at->outside.published.load();
    return custom ? custom : s.hosted.get();
}

std::shared_ptr<ExternalHostSlot> Engine::externalInstrumentSlot(int t) const {
    if (t < 0 || t >= numTracks) return {};
    return extInstSlots[size_t(t)].owner;
}

ExternalHostSlot* Engine::instrumentOf(int t) const {
    if (!extAny.load(std::memory_order_acquire)) return nullptr;
    if (auto* custom = blockInstruments[size_t(t)]) return custom;
    return cur && t < cur->song.nTracks ? cur->song.tracks[size_t(t)].hosted.get() : nullptr;
}

void Engine::extPushMidi(int t, int offset, uint8_t status, uint8_t d1, uint8_t d2, bool score) {
    if (t < 0 || t >= numTracks || !extAny.load(std::memory_order_acquire) || !instrumentOf(t)) return;
    ExtBlockQueue& q = extEv[size_t(t)];
    q.used |= 1u << (status & 15);
    auto& p = q.performance;
    if (status == 0x90 || status == 0x80) {
        auto& owners = p.keys[d1 & 127];
        const unsigned mine = score ? 2u : 1u;
        if (status == 0x90 && d2) {
            const bool sharedKey = owners && !(owners & mine);
            owners = uint8_t(owners | mine);
            if (sharedKey) return;
        } else {
            owners = uint8_t(owners & ~mine);
            if (owners) return;
        }
    } else if (status == 0xb0 || status == 0xe0) {
        if (status == 0xb0 && (d1 == 120 || d1 == 123)) std::fill_n(p.keys, 128, 0);
        if (status == 0xb0 && d1 == 121) {
            p.bend = {8192};
            for (int cc : performanceCC) p.cc[cc] = {cc == 11 ? 127 : 0};
        } else {
            auto& control = status == 0xe0 ? p.bend : p.cc[d1 & 127];
            if (!score) control.value = status == 0xe0 ? (d2 << 7) | d1 : d2;
            control.written = score;
        }
    }
    queueExternal(q.midi, q.nMidi, ExternalMidiMsg{ std::max(0, offset), status, d1, d2, 0 });
}

void Engine::extPushParam(int t, int slot, bool isInst, int offset, uint32_t paramId, float value) {
    if (t < 0 || t >= numTracks || !extAny.load(std::memory_order_acquire)) return;
    ExtBlockQueue& q = extEv[size_t(t)];
    if (q.nParams >= kMaxExtParams) return;
    int i = q.nParams++;
    while (i && q.params[i-1].offset > offset) { q.params[i] = q.params[i-1]; --i; }
    q.params[i] = { std::max(0, offset), slot, paramId, clampf(value, 0.f, 1.f), uint8_t(isInst ? 1 : 0) };
}

ExternalTransport Engine::extTransport(int64_t samplePos, int n) const {
    ExternalTransport tr {};
    tr.playing = playing ? 1u : 0u;
    tr.bpm = bpm;
    tr.samplePos = samplePos;
    const double p0 = extBlockP0;
    tr.ppqPosition = p0 / 4.0;
    const double bar16 = (cur != nullptr && cur->song.bar > 0) ? cur->song.bar : 16.0;
    const double barPpq = bar16 / 4.0;
    tr.barStartPpq = std::floor(tr.ppqPosition / barPpq) * barPpq;
    tr.timeSigNum = std::max(1, int(std::lround(barPpq)));
    tr.timeSigDen = 4;
    if (cur != nullptr && mode == 1 && cur->song.loop[1] > cur->song.loop[0]) {
        tr.looping = 1u;
        tr.loopStartPpq = double(cur->song.loop[0]) * barPpq;
        tr.loopEndPpq = double(cur->song.loop[1]) * barPpq;
    }
    (void)n;
    return tr;
}

void Engine::extCollectAutomation(const Song& S, int n, double p0, double p1) {
    if (!playing || n <= 0 || !extAny.load(std::memory_order_acquire)) return;
    const double bar16 = S.bar > 0 ? S.bar : 16.0;
    const double bar0 = p0 / bar16;
    const double bar1 = p1 / bar16;
    for (int t = 0; t < S.nTracks; ++t) {
        const Track& tr = S.tracks[size_t(t)];
        if (tr.extAutos.empty()) continue;
        ExternalHostSlot* instSlot = instrumentOf(t);
        for (const auto& lane : tr.extAutos) {
            ExternalHostSlot* target = nullptr;
            bool isInst = false;
            if (instSlot && !lane.insertOnly && (lane.slot == -1 || lane.slot == instSlot->spec.slot)) {
                target = instSlot;
                isInst = true;
            } else if (tr.inserts.has(lane.slot)) {
                target = outsideOf(tr.inserts[size_t(lane.slot)]);
            }
            if (!target) continue;
            uint32_t paramId = lane.paramId;
            float lo = lane.lo, hi = lane.hi;
            if (lane.isMacro) {
                if (lane.paramId >= kMaxPluginMacros) continue;
                const auto& bind = target->spec.macroMap[lane.paramId];
                if (!bind.bound) continue;
                paramId = bind.paramId;
                lo = bind.lo;
                hi = bind.hi;
            }
            const auto evalAt = [&](double b) {
                const float norm = (lane.hi - lane.lo) != 0.f ? (lane.eval(b) - lane.lo) / (lane.hi - lane.lo) : 0.f;
                return clampf(lo + (hi - lo) * norm, 0.f, 1.f);
            };
            const float v0 = evalAt(bar0);
            const float v1 = evalAt(bar1);
            extPushParam(t, lane.slot, isInst, 0, paramId, v0);
            if (std::fabs(v1 - v0) > 1e-4f && n > 32) {
                const int steps = std::min(8, n / 32);
                for (int s = 1; s < steps; ++s) {
                    const int off = (s * n) / steps;
                    const double b = bar0 + (bar1 - bar0) * (double(off) / double(n));
                    extPushParam(t, lane.slot, isInst, off, paramId, evalAt(b));
                }
            }
        }
    }
}

void Engine::extRunInstruments(int start, int end) {
    const int n = end - start;
    if (!extAny.load(std::memory_order_acquire) || n <= 0) return;
    auto tr = extTransport(extPlayFrame + start, n);
    tr.ppqPosition += start * tr.bpm / (60 * sr);
    for (int t = 0; t < cur->song.nTracks; ++t) {
        ExternalHostSlot* extInst = instrumentOf(t);
        if (!extInst) continue;
        auto& q = extEv[size_t(t)];
        if (extInst->lowLatencyBypass.load(std::memory_order_relaxed) || extInst->spec.bypass) {
            extInst->needsMidiSilence = true;
            float* tL = &trackBuf[size_t(t * 2 * maxBlock + start)];
            float* tR = tL + maxBlock;
            std::fill_n(tL, n, 0.f);
            std::fill_n(tR, n, 0.f);
            q.nMidi = 0;
            continue;
        }
        for (int i = 0; i < 2 * numVoices; ++i) {
            Voice& v = voiceAt(t, i);
            if (v.on) v.stop();
        }
        for (int g = 0; g < numGhosts; ++g) ghosts[size_t(t * numGhosts + g)].stop();
        float* tL = &trackBuf[size_t(t * 2 * maxBlock + start)];
        float* tR = tL + maxBlock;
        std::fill_n(tL, n, 0.f);
        std::fill_n(tR, n, 0.f);
        ExternalParamChange instParams[kMaxExtParams] {};
        int np = 0;
        for (int i = 0; i < q.nParams && np < kMaxExtParams; ++i) {
            if (q.params[i].isInst && q.params[i].offset >= start && q.params[i].offset < end) instParams[np++] = { q.params[i].offset - start, q.params[i].paramId, q.params[i].value };
        }
        ExternalMidiMsg midiOut[kMaxExtMidi] {};
        int nm = 0;
        if (extInst->needsMidiSilence) {
            extInst->needsMidiSilence = false;
            const uint16_t mask = extInst->activeMidiChannels ? extInst->activeMidiChannels : uint16_t(1u);
            extInst->activeMidiChannels = 0;
            for (int ch = 0; ch < 16 && nm + 3 <= kMaxExtMidi; ++ch) {
                if (!((mask >> ch) & 1u)) continue;
                const uint8_t cc = uint8_t(0xB0 | ch);
                midiOut[nm++] = { 0, cc, 64, 0, 0 };  // Sustain off
                midiOut[nm++] = { 0, cc, 123, 0, 0 }; // All Notes Off
                midiOut[nm++] = { 0, cc, 120, 0, 0 }; // All Sound Off
            }
        }
        for (int i = 0; i < q.nMidi && nm < kMaxExtMidi; ++i) {
            ExternalMidiMsg m = q.midi[i];
            m.offset = std::max(0, m.offset - start);
            if ((m.status & 0xF0) == 0x90 && m.d2 > 0) {
                extInst->activeMidiChannels |= uint16_t(1u << (m.status & 0x0F));
            }
            midiOut[nm++] = m;
        }
        ExternalProcessContext ctx {};
        ctx.midi = midiOut;
        ctx.numMidi = nm;
        ctx.params = instParams;
        ctx.numParams = np;
        ctx.transport = tr;
        extInst->processBlock(tL, tR, n, playing ? extPlayFrame + start : -n, ctx);
        q.nMidi = 0;
    }
}

void Engine::resetLoops() {
    looper.reset();
    loopSel = loopCcVal = 0;
    loopWantPlay = loopLearn = false;
    bpmHold = 0;
    loopTempoOut.store(0);
    lossReturn.reset();
    if (auto* line = pdcLoop.get()) line->reset();
    if (auto* line = lossPlayback.get()) line->reset();
    for (auto& tap : lossTap) if (auto* line = tap.get()) line->reset();
    for (auto& row : sendGain) for (float& gain : row) gain = -1;
    for (int k = 0; k < numLoops; ++k) {
        lossChain[k].reset(looper.memory(k));
        if (cur) resetRow(cur->song.loss[k].inserts);
    }
}

void Engine::prepare(double rate, int block) {
    sr = rate;
    maxBlock = std::max(16, block);
    for (auto& slot : extInstSlots) {
        if (slot.owner) slot.owner->frozen.outputRate = sr;
    }
    for (auto& row : rows.track) {
        for (auto& cell : row) {
            if (cell && cell->outside.owner) cell->outside.owner->frozen.outputRate = sr;
        }
    }
    for (auto& o : outsideWaits) {
        if (o.slot) o.slot->frozen.outputRate = sr;
    }
    if (cur) {
        for (int t = 0; t < cur->song.nTracks; ++t) {
            auto& tr = cur->song.tracks[size_t(t)];
            if (tr.hosted) tr.hosted->frozen.outputRate = sr;
            for (auto& ins : tr.inserts) if (ins.hosted) ins.hosted->frozen.outputRate = sr;
        }
    }
    for (auto& rt : trk) {
        // Even a retired snapshot can still own the cached room.
        if (auto space = rt.organRoom.lock()) space->prepare(sr, maxBlock);
        rt.organ.prepare(sr);
    }
    bridgeBuf.assign(size_t(numTracks * maxBlock), 0.f);
    woodBuf.assign(size_t(numTracks * numOps * maxBlock), 0.f);
    for (int m = 0; m < kind::BOWED_ALL; ++m) wood::make(*woods[size_t(m)], m, sr);
    // Haegeum: small wooden face. Short resonances add to the bridge
    // radiation. Its two silk strings share the tuning in Bowed.cpp.
    static constexpr wood::Mode face[] = {
        {337, 5, .42f, .06f}, {512, 6, .45f, -.08f}, {685, 5, .8f, .04f},
        {864, 7, .32f, -.1f}, {1220, 6, .36f, .08f}, {1480, 6, .95f, -.08f},
        {1740, 7, .84f, .07f}, {2660, 5, .42f, -.04f}
    };
    wood::Mode silk[2 * wood::partials]{};
    for (int i = 0; i < 2; ++i) for (int h = 1; h <= wood::partials; ++h)
        silk[i * wood::partials + h - 1] = {(i ? 391.995f : 261.626f) * float(h), 70.f + 10.f * float(h), .14f / float(h), i ? .08f : -.08f};
    auto& box = *woods[haegeumBody];
    wood::make(box, face, 8, silk, 2 * wood::partials, sr, 1.);
    box.bowed = true;
    for (auto& rt : trk) for (auto& s : rt.wood) { s.rest(); s.model = -1; }
    trackBuf.assign(size_t(numTracks * 2 * maxBlock), 0.f);
    vblocks.clear(); // four voices' control blocks for a whole block, and the reference's one
    const int vbCount = 4 * (maxBlock / CTL + 2) + 1;
    for (int k = 0; k < vbCount; ++k) vblocks.push_back(std::make_unique<VoiceBlock>());
    if (graph.workerCount() > 0) workerBlocks();
    singersReset();
    prepareSingers();
    recMono.assign(size_t(maxBlock), 0.f);
    for (auto& e : eqs) e.prepare(sr);
    outLimit.prepare(sr);
    led.prepare(sr);                       // (the LED low-pass, section 68)
    for (int t = 0; t < numTracks; ++t) { convs[t].prepare(sr, &ladders[t], t); convMode[t] = -1; }
#ifndef S88_PORTABLE_SILVERFISH
    remixer.prepare(sr);
#endif
    // ---- the MXA-88 desk (section 35)
    consoleControl.resize(size_t(maxBlock));
    consoleRamp = {};
    nowhere.assign(size_t(2 * maxBlock), 0.f);
    tapFrames = 0;
    subTapBuf.assign(size_t((numBuses + numTracks) * maxBlock), 0.f);
    busChBuf.assign(size_t(numTracks * 2048), 0.f);
    for (int t = 0; t < numTracks; ++t) { busChWp[t] = 0; busChPh[t][0] = 0.0; busChPh[t][1] = 0.3333; busChPh[t][2] = 0.6667; }
    padBuf.assign(size_t(numTracks * 8 * 2 * maxBlock), 0.f);
    keyBuf.assign(size_t(numTracks * maxBlock), 0.f);
    keyPadBuf.assign(size_t(numTracks * 8 * maxBlock), 0.f);
    keyScratch.assign(size_t(numTracks * 2 * maxBlock), 0.f);
    ownKey.assign(size_t(maxBlock), 0.f);
    silence.assign(size_t(maxBlock), 0.f);
    voiceFeed.assign(size_t(maxBlock), 0.f);
    busP.assign(size_t(numTracks * maxBlock), 0.f); // ---- CHIP (63.1): the CONSOLE bus
    busT.assign(size_t(numTracks * maxBlock), 0.f);
    for (auto& d : busDc) d[0] = d[1] = 0;
    insertDry.assign(size_t(2 * maxBlock), 0.f);
    pdcKeyBuf.assign(size_t(2 * maxBlock), 0.f); // ---- PDC (section 69)
    nClickQ = 0;
    lossBuf.assign(size_t(2 * (numLoops + 1) * maxBlock), 0.f);
    loopBuf.assign(size_t(4 * maxBlock), 0.f); // ---- THE LOOPER (section 60): its loops' buffers are the studio's
    resetLoops();
    table.prepare(sr, maxBlock);
    tableIn.assign(size_t(2 * maxBlock), 0.f);
    reelIn.assign(size_t(2 * maxBlock), 0.f);
    tableOut.assign(size_t(2 * maxBlock), 0.f);
    for (int t = 0; t < numTracks; ++t)
        for (int p = 0; p < 8; ++p) { padEqs[t][p].prepare(sr); padConvs[t][p].prepare(sr, &ladders[t], t); }
    readyParts(); // (the inserts', the sends' and the delays' that the song there has: Parts.cpp)
    trim.prepare(sr); // ---- MXA-88
    master.prepare(sr);
    tapBank.prepare(sr, maxBlock);
#ifndef S88_PORTABLE_SILVERFISH
    constexpr double TAPE_SECS = 30;
    tape.assign(size_t(sr * TAPE_SECS), int16_t(0));
#endif
    tapePos = 0;
    tapeWrite = 0;
    tapeLen = 0;
}

void Engine::readyOuts(RackOuts& a, int t) {
    a.voices.assign(size_t(2 * numVoices), {});
    a.buf.assign(size_t(auxOuts * 2 * maxBlock), 0.f);
    for (auto& c : a.conv) c.prepare(sr, &ladders[t], t);
    a.model = -1; a.gain = -1;
    a.silence();
}

RackOuts::Voice* Engine::auxVoice(const Voice& v) {
    RackOuts* a = rackOuts[v.t].get();
    return a == nullptr || v.ghost ? nullptr : &a->voices[size_t(v.slot)]; // (a ghost has none)
}

void Engine::readyPads(PadMore& m, int t) {
    for (auto& l : m.at) { l.eq.prepare(sr); l.conv.prepare(sr, &ladders[t], t); }
    m.conv = -1; // (its converters' model: set when the audio thread first runs them)
    m.buf.assign(size_t((maxPads - minPads) * 2 * maxBlock), 0.f);
    m.key.assign(size_t((maxPads - minPads) * maxBlock), 0.f);
}

void Engine::setSnapshot(std::unique_ptr<Snapshot> s) {
    if (s) for (const auto& tr : s->song.tracks) {
        if (tr.hosted) extAny.store(true, std::memory_order_release);
        for (const auto& ins : tr.inserts) if (ins.hosted) extAny.store(true, std::memory_order_release);
    }
    if (s) graph::look(s->song, sr); // (Net.h)
    if (s && ONE_THREAD) tablesFor(std::max(s->song.nTracks, cur != nullptr ? cur->song.nTracks : 0)); // (what plays now may play on until its bar)
    if (s) {
        s->serial = newest.load(std::memory_order_relaxed) + 1;
        newest.store(s->serial, std::memory_order_release); // (first: the audio thread takes up no part until this song is the one it plays)
        if (seatedPerformance != s->performance) remixAsked = 0;
        // A follow-up edit must not dismantle the sounding parts before the bar.
        if (ONE_THREAD && playing) {
            const auto* prior = pending.load();
            if (!prior) prior = waiting;
            if (prior && prior->atBar && prior->performance == s->performance) s->atBar = true;
        }
        const bool atOnce = ONE_THREAD && !s->atBar && (!cur || cur->performance != s->performance || !playing);
        seat(s->song, atOnce, seatedPerformance != s->performance);
        seatedPerformance = s->performance;
        dropParts(s->song, atOnce);
        left_.clear();
        coming_ = s->coming.fits() ? s->coming : Need(); // (if not even they fit, the notes have what there is)
        leftSum_ = s->coming.bytes - coming_.bytes;
        leftBrief_ = 0;
    }
    // ---- BUILT (Built.h): each modelled instrument the song plays, its pool of voices made here
    const auto now = publishedClock.load(std::memory_order_relaxed);
    if (s) builtPools.provision(s->song, sr, now);
    if (s) netPools.provision(s->song, sr, now); // (Net.h)
    if (s) provisionSingers(s->song);       // (SingerTrack.cpp)
    if (s) {
        Song& S = s->song;
        const auto named = [&](int t) { return t >= 0 && t < S.nTracks ? S.tracks[size_t(t)].name : std::string(); };
        for (const auto* silent : { &builtPools.silent, &netPools.silent }) for (int t : *silent) leave({ "instrument", "", named(t) }, Need(heap::MB, heap::MB / 4));
        for (int t = 0; t < std::min(numTracks, S.nTracks); ++t) {
            const Track& tr = S.tracks[size_t(t)];
            const auto hasPipes = [](const Patch& p) { return std::any_of(p.ops.begin(), p.ops.end(), pipes); };
            const auto sound = [&](const auto& g) {
                return hasPipes(g.patch) || std::any_of(g.kit.begin(), g.kit.end(), hasPipes)
                    || std::any_of(g.layers.begin(), g.layers.end(), [&](const OpLayer& l) { return hasPipes(l.patch); });
            };
            if (!sound(tr) && !std::any_of(tr.sounds.begin(), tr.sounds.end(), sound)
                && !std::any_of(tr.plucks.made.begin(), tr.plucks.made.end(), hasPipes)) continue;
            auto& space = s->organRooms[t];
            auto& cache = trk[size_t(t)].organRoom;
            space = cache.lock();
            if (!space) {
                space = std::make_shared<OrganConsole::Room>();
                space->prepare(sr, maxBlock);
                cache = space;
            }
        }
        roomNow = roomFor(S); // (what its voices will borrow: Room.cpp)
        const size_t asks = roomNeed(roomNow).bytes;
        if (fitRoom(roomNow) || builtPools.fewer || netPools.fewer) leave({ "notes", "", "" }, Need(heap::MB, heap::MB / 4));
        if (!left_.empty()) leftSum_ = s->coming.bytes - coming_.bytes + asks - std::min(asks, roomNeed(roomNow).bytes) + builtPools.lacked + netPools.lacked + heap::MB; // (not a megabyte each: what they are)
        provide(roomNow);
        needWaves(S);
        leaveOut(S); // (the notes come first, and the effects have what is left)
        makeParts(S);
        // Keep the wet line in step with pdcLoop before Loss is switched
        // on. Only strips feeding latent buses need extra tap compensation.
        if (!S.noDelays && pdcSong(S)) {
            lossPlayback.make(2);
            bool lateBus = false;
            for (int g = 0; g < S.nBuses; ++g)
                for (const auto& slot : S.buses[size_t(g)].inserts)
                    if (insertCanLate(slot, S, sr)) lateBus = true;
            for (int t = 0; lateBus && t < S.nTracks; ++t) {
                const auto& tr = S.tracks[size_t(t)];
                if (!S.outOf(tr) && !S.sendsOf(tr)) continue;
                for (float send : tr.lossSends)
                    if (send > 0) { lossTap[t].make(2); break; }
            }
        }
        publishedDeck = s->performance;
    }
    // (one the engine has not taken up yet goes, and what a hand was moving in it is moving still)
    std::unique_ptr<Snapshot> passed(pending.exchange(nullptr));
    if (passed && s && passed->performance == s->performance && passed->atBar) s->atBar = true;
    if (passed && s) for (const TurnKey& k : passed->turned) if (std::find(s->turned.begin(), s->turned.end(), k) == s->turned.end()) s->turned.push_back(k);
    delete pending.exchange(s.release());
}

void Engine::testLatency(int t, int k, int samples) {
    if (cur == nullptr || k < 0) return;
    Song& S = cur->song;
    if (t >= numTracks || -1 - t >= numBuses) return;
    InsertRow& row = t >= 0 ? S.tracks[size_t(t)].inserts : S.buses[size_t(-1 - t)].inserts;
    if (!row.has(k)) row.size(k + 1);
    InsertSlot& s = row[size_t(k)];
    s.type = INS_TEST_DELAY; s.on = 1; s.mix = 100; s.p[0] = float(samples);
    seat(S, false);
    dropParts(S, false);
    makeParts(S);
    partsDone = 0;
    takeParts();
}

bool Engine::pdcSong(const Song& S) const {
    for (int t = 0; t < std::min(numTracks, S.nTracks); ++t) {
        const Track& tr = S.tracks[size_t(t)];
        if (tr.netLate > 0 || tr.printDelay > 0) return true; // (a rack whose effects are late)
        // Count only slots that actually have a live worker (never allocate PDC lines on Web/hosting-off).
        if (tr.hosted && tr.hosted->live && !tr.hosted->spec.bypass) return true;
        if (auto* es = extInstSlots[size_t(t)].published.load(); es && es->live && !es->spec.bypass) return true;
        for (const InsertSlot& s : tr.inserts) {
            if (insertCanLate(s, S, sr)) return true;
            if (auto es = outsideOf(s); es && es->live && !es->spec.bypass) return true;
        }
        auto kitLate = [&](const std::vector<Patch>& kit) { for (const Patch& p : kit) for (const InsertSlot& s : p.strip.inserts) if (insertCanLate(s, S, sr)) return true; return false; };
        if (kitLate(tr.kit)) return true;
        for (const auto& pr : tr.sounds) if (kitLate(pr.kit)) return true;
    }
    for (int g = 0; g < std::min(numBuses, S.nBuses); ++g)
        for (const InsertSlot& s : S.buses[size_t(g)].inserts) if (insertCanLate(s, S, sr)) return true;
    for (const InsertSlot& s : S.mix.inserts) if (insertCanLate(s, S, sr)) return true;
    return false;
}

void Engine::setStems(float* buf, int stride, bool raw) {
    rawStems = raw && buf;
    stemBuf = nullptr;
    // An offline caller can open the stems before the first block. Until
    // adoption, a fresh engine has no delay plan. Don't borrow the old one.
    const auto* next = ONE_THREAD ? pending.load() : nullptr;
    const bool opening = next && !next->atBar && cur && next->performance != cur->performance;
    const Song* S = buf != nullptr && stride > 0 && cur && !opening && pdcSong(cur->song) ? &cur->song : nullptr;
    const int delayRoom = S != nullptr ? PdcLine::room(pdcMost(*S)) : 0;
    for (int k = 0; k < numTracks + numBuses; ++k) {
        const bool here = S != nullptr && (k < numTracks ? k < S->nTracks : k - numTracks < S->nBuses);
        if (!here || !stemLate[k] || stemLate[k]->size() != delayRoom) stemLate[k] = here ? std::make_unique<PdcLine>(2, delayRoom) : nullptr;
    }
    stemStride = stride;
    stemBuf = stride > 0 ? buf : nullptr;
}

bool Engine::alone() {
    const auto now = publishedClock.load(std::memory_order_relaxed);
    return pending.load() == nullptr && waiting == nullptr && retired.available() == 0 && spent.available() == 0
        && (cur == nullptr || partsDone == cur->serial) && !builtPools.others(now) && !netPools.others(now);
}

void Engine::collectGarbage() {
    if (!retiredSlots.empty()) {
        const auto epoch = renderEpoch.load();
        retiredSlots.erase(std::remove_if(retiredSlots.begin(), retiredSlots.end(),
            [epoch](const RetiredSlot& old) { return old.epoch != epoch; }), retiredSlots.end());
    }
    Snapshot* s = nullptr;
    while (retired.pop(s)) {
        if (!songGone) forget(); // (before it goes: a note that began on a patch of it must not be the one to free it)
        delete s;
        songGone = true;
    }
    Spent old;
    while (spent.pop(old)) old.end(old.part); // (Part.h)
    reclaim(roomNow);
    oscLib().needAsked();
    singersLetGo(); // (SingerTrack.cpp)
    if (songGone && ++rounds % 8 == 0) songGone = !forget();
}

void Engine::swapIn() {
    Snapshot* p = pending.exchange(nullptr);
    if (p == nullptr) return;
    // Edits to the pending document inherit its bar. An immediate open
    // of a different document cancels both the wait and the old deck.
    if (waiting != nullptr) {
        if (waiting->performance == p->performance) p->atBar = true;
        if (!retired.push(waiting)) { Snapshot* back = nullptr; if (!pending.compare_exchange_strong(back, p)) retired.push(p); return; }
        waiting = nullptr;
    }
    if (p->atBar && playing && cur != nullptr) { waiting = p; return; } // (Process.cpp takes it at the bar)
    if (adopt(p, false)) return;
    Snapshot* back = nullptr; // no room to retire the old one: try again next block
    if (!pending.compare_exchange_strong(back, p)) retired.push(p); // a newer one arrived; this one is garbage
}

void Engine::openPerformance() {
    // No key-up or pedal release in this song belongs to the last one.
    clearLive();
    allOff();
    for (auto& q : extEv) if (q.used) {
        q.silence |= q.used;
        q.used = 0;
        q.performance = {};
    }
    modWheelUi = singer = 0;
    keyExprs = {};
    mpe.clearExpression();
    healAll(true);
    tapFrames = 0;
    hushFor = 1e12;
    pdc = {};
    for (auto& r : busRuns) if (r) r->strip = {};
    for (auto& m : motions) m.on = false;
    numPending = nClickQ = click = 0;
    performanceOrigin = cardOrigin = sampleClock;
    ageCount = 0;
    masterPrev = -1;
    // reset() keeps the width glide, bass mix and dither sequence.
    master.prepare(sr);
    warpTail = warpOn = false;
    bpmHold = 0;
    bpm = bpmSong = bpmGoal = bpmBase = 120;
    bpmRate = playedFrom = songFrom = 0;
    startBar = startStep = 0;
    loopSceneIdx = scenePending = -1;
    for (auto& r : ramps) r.on = false;
#ifndef S88_PORTABLE_SILVERFISH
    remixer.prepare(sr);
#endif
    glfo = 0; glfoPh = free16 = 0;
    consoleRamp = {};
    for (int t = 0; t < numTracks; ++t) {
        auto& rt = trk[size_t(t)];
        rt.smInit = false;
        rt.altPan = 1;
        rt.para = {};
        rt.before = {};
        rt.laneNow = -1; rt.nShp = 0; rt.firstShp = -1;
        rt.muteHold = -1; rt.lanePadMask = rt.padSeen = 0;
        rt.silent = false;
        if (rt.more) {
            std::fill(rt.more->glane.begin(), rt.more->glane.end(), -1.f);
            for (auto* v : { &rt.more->tx, &rt.more->txM, &rt.more->txN }) std::fill(v->begin(), v->end(), 0.f);
        }
        rt.songCur = rt.songWord = rt.queued = rt.pathVoice = -1;
        rt.snd = 0;
        rt.manualOrigin = sampleClock + 1;
        rt.manualFrame = rt.manualSeed = 0;
        rt.manualPass = 0;
        rt.clearPerformance();
        std::fill_n(rt.sampler.cc, 128, 0);
        rt.newestAge = 0;
        for (auto& l : rt.fmLfo) l = {};
        for (auto& l : rt.lfoTurns) l = {};
        for (auto& v : rt.lane) v = -1;
        std::fill(rt.glane.begin(), rt.glane.end(), -1.f);
        for (auto* v : { &rt.tx, &rt.txM, &rt.txN }) std::fill(v->begin(), v->end(), 0.f);
        busDc[t][0] = busDc[t][1] = 0;
        busChWp[t] = 0;
        busChPh[t][0] = 0; busChPh[t][1] = .3333; busChPh[t][2] = .6667;
        // A strip's ordinary reset preserves width and a converter's
        // preserves clock phase. Neither belongs to the next song.
        strips[t] = {};
        convMode[t] = -1;
        convs[t].prepare(sr, &ladders[t], t);
        // A split drum pad has its own high-pass history, even when
        // intervening songs never route a signal through that pad.
        for (int k = 0; k < padsMade(t); ++k) std::fill_n(padDcOf(t, k), 4, 0.f);
        for (int k = 0; k < minPads; ++k) {
            padStrips[t][k] = {};
            padConvs[t][k].prepare(sr, &ladders[t], t);
        }
        if (auto* more = padMore[t].get()) {
            more->conv = -1;
            for (auto& pad : more->at) {
                pad.strip = {};
                pad.conv.prepare(sr, &ladders[t], t);
            }
        }
        if (auto* rack = rackOuts[t].get()) {
            rack->silence();
            rack->model = -1;
            rack->gain = -1;
            for (auto& conv : rack->conv) conv.prepare(sr, &ladders[t], t);
        }
    }
}

bool Engine::adopt(Snapshot* p, bool rebase) {
    // the arrangement's bar playing now, in the song going out: from the latest loop start any track has reached (at a
    // loop's end, the tracks that wrapped already say bar 0)
    // (called at a bar's edge, or within a sample before it)
    long bar = -1;
    const double edge = std::round(pos16 / 16) * 16;
    if (rebase && cur != nullptr) {
        double o = -1e300;
        for (int t = 0; t < cur->song.nTracks && t < numTracks; ++t) if (trk[size_t(t)].origin <= edge + 1e-6) o = std::max(o, trk[size_t(t)].origin);
        if (o > -1e299) bar = long(std::lround((edge - o) / 16));
    }
    // a track that has become another kind of thing lets go of what it holds: its keys' ends will find drums there, or clips
    const bool held = cur != nullptr;
    const int previousTracks = held ? cur->song.nTracks : 0;
    uint32_t disconnected = 0;
    bool clockChanged[numTracks] = {};
    if (held) for (int t = 0; t < cur->song.nTracks; ++t) {
        const auto& a = cur->song.tracks[size_t(t)].seq;
        // A deleted source has no future note-offs. A replacement at the
        // same index can even have the very same destination mask.
        if (t >= p->song.nTracks) {
            disconnected |= a.outputs;
            continue;
        }
        const auto& b = p->song.tracks[size_t(t)].seq;
        if (!a.patched && !b.patched) continue;
        if (a.outputs != b.outputs || a.stopped != b.stopped) trk[size_t(t)].stepHits = 0;
        clockChanged[t] = a.period != b.period || a.stopped != b.stopped || a.swing != b.swing;
        disconnected |= (a.patched ? a.outputs : 1u << t) & ~(b.patched ? b.outputs : 1u << t);
        if (a.slot != b.slot || (b.stopped && !a.stopped)) disconnected |= a.outputs;
    }
    bool keysNow[numTracks] = {};
    if (held) for (int t = 0; t < numTracks; ++t) { const int m = cur->song.tracks[size_t(t)].mode; keysNow[t] = m != MODE_DRUMS && m != MODE_AUDIO; }
    // (an edit is the same song still, and a note played while it is made goes on. Another song is another take)
    const bool another = st.loopSong != p->performance;
    // A new seed at rest changes the next strike, never a running
    // stream that a sounding voice is still using.
    bool reseed = held && !playing && cur->song.seed != p->song.seed;
    if (reseed) for (const auto& v : voices) if (v.on) { reseed = false; break; }
    uint64_t sang[numTracks] = {}; // (what each of a singer's tracks had to sing)
    if (held) for (int t = 0; t < numTracks; ++t) sang[t] = cur->song.tracks[size_t(t)].herNotes;
    // (a sound's settings under a hand: where they are now, in the song going out)
    float stood[16];
    const int turns = cur != nullptr && !another ? int(std::min(p->turned.size(), std::size(stood))) : 0;
    for (int i = 0; i < turns; ++i) { const float* at = turnPlace(cur->song, p->turned[size_t(i)]); stood[i] = at != nullptr ? *at : std::numeric_limits<float>::quiet_NaN(); }
    // retired only now: the message thread may delete it at once, so nothing above may read it after this
    if (cur != nullptr && !retired.push(cur)) return false;
    cur = p;
    for (int t = 0; t < numTracks; ++t) {
        auto& organ = trk[size_t(t)].organ;
        auto* space = p->organRooms[t].get();
        if (organ.room != space) {
            organ.room = space;
            organ.clear();
        }
    }
    takeParts(); // (Parts.cpp)
    // The first snapshot has no previous performance to compare with.
    if (!held || another || reseed) seedStreams(cur->song.seed);
    // Stop and open can precede even the first snapshot. An initial
    // edit (performance zero) still allows a free-running insert.
    if (!held && p->performance != 0 && !playing) hushInserts();
    if (another) {
        if (held) openPerformance();
        resetLoops();
        st.loopSong = p->performance;
        bpm = bpmGoal = p->song.bpm;
        bpmRate = 0;
    }
    warpAgain(); // (before a note let go below asks where it is: the old song's map may be gone)
    Song& S = cur->song;
    anyLent = anyStruck = false;
    for (int t = 0; t < S.nTracks; ++t) { const Track& tr = S.tracks[size_t(t)]; anyLent = anyLent || tr.lent || tr.joins >= 0; anyStruck = anyStruck || tr.struck; }
    if (held) for (int t = 0; t < numTracks; ++t) {
        const int m = S.tracks[size_t(t)].mode;
        if (keysNow[t] == (m != MODE_DRUMS && m != MODE_AUDIO)) continue;
        outLetGo(t);
        if (keysNow[t]) for (int i = 0; i < 2 * numVoices; ++i) { Voice& v = voiceAt(t, i); if (v.on && v.held) release(v, false); }
    }
    // A removed layer cannot receive its key-ups. Retire it before its
    // old voice could be interpreted using the track's main patch.
    if (held && !another) for (int t = 0; t < S.nTracks; ++t) {
        const Track& tr = S.tracks[size_t(t)];
        const auto gone = [&](Voice& v) {
            if (v.on && v.layer >= 0 && v.layer >= int(tr.layersOf(v.snd).size())) v.stop();
        };
        for (int i = numVoices; i < 2 * numVoices; ++i) gone(voiceAt(t, i));
        for (int g = 0; g < numGhosts; ++g) gone(ghosts[size_t(t * numGhosts + g)]);
    }
    link(S);
    // A track that no longer renders voices will never advance a release
    // or a ghost fade. Return both banks and the ghosts at adoption.
    for (int t = 0; t < previousTracks; ++t) {
        const Track& tr = S.tracks[size_t(t)];
        if (t >= S.nTracks || tr.mode == MODE_AUDIO || (tr.free && tr.freeKind == FREE_AUDIO))
            disconnected |= 1u << t;
    }
    if (disconnected) for (int t = 0; t < numTracks; ++t)
        if ((disconnected >> t) & 1u) releaseTrack(t, true);
    for (int t = 0; t < S.nTracks; ++t) {
        if (!clockChanged[t] || !playing) continue;
        auto& rt = trk[size_t(t)];
        unschedule(t, pos16);
        rt.k = std::max(0L, long(std::ceil((pos16 - rt.origin) / S.tracks[size_t(t)].stepSize() - 1e-6)));
        rt.playStep = -1;
    }
    if (another && !playing) endTake();
    if (another) voices.leave();
    for (int i = 0; i < numParams; ++i) if (paramSet[i]) paramToSong(S, i, params[i]);
    for (int i = 0; i < numPerformTargets; ++i) if (ramps[i].on) paramToSong(S, i, paramOut[i].load(std::memory_order_relaxed));
    lanes.adopt(S, p->hands, another);
    if (another) turning.clear();
    turning.follow(S, p->turned.data(), turns); // (Turning.h)
    for (int i = 0; i < turns; ++i) if (stood[i] == stood[i]) turning.from(S, p->turned[size_t(i)], stood[i], sampleClock, sr);
    for (int t = 0; t < numTracks; ++t) {
        TrackRt& rt = trk[size_t(t)];
        rt.barDirty = true; // the bar is built again from the new song, from where it is
        rt.glideSound = -1; // pristine patches from the new snapshot
        if (t >= S.nTracks) { rt.cur = rt.songCur = 0; rt.word = rt.songWord = 0; rt.queued = -1; rt.padSeen = 0; continue; } // (as for a song just opened)
        Track& tr = S.tracks[size_t(t)];
        rt.applyGlide(tr);
        // the song's pattern choice and lyric position apply when they change; between changes the engine owns them
        if (tr.cur != rt.songCur) { rt.cur = tr.cur; rt.songCur = tr.cur; }
        if (tr.word != rt.songWord) { rt.word = tr.word; rt.songWord = tr.word; }
        rt.cur = std::clamp(rt.cur, 0, int(tr.patterns.size()) - 1);
        if (rt.queued >= int(tr.patterns.size())) rt.queued = -1;
        // a pad muted live (or left out by a solo) is cut now, as a choke cuts it: heard at once, as the track's mute
        const int pm = livePadMask(tr);
        if (pm & ~rt.padSeen)
            for (int i = 0; i < numVoices; ++i) {
                Voice& v = voices[size_t(t * numVoices + i)];
                if (((pm & ~rt.padSeen) >> i) & 1 && v.on && v.pad == i) release(v, true);
            }
        rt.padSeen = pm;
    }
    if (bar >= 0) { rebaseAt(edge, bar); warpAgain(); }
    else if (p->atBar && playing) // (looping a pattern: what a singer's track was scheduled ahead of the others is done again)
        for (int t = 0; t < S.nTracks; ++t) {
            TrackRt& rt = trk[size_t(t)];
            const long k = std::max(0L, long(std::ceil((edge - rt.origin) / S.tracks[size_t(t)].stepSize() - 1e-6)));
            if (rt.ahead <= 0 || rt.k <= k) continue;
            unschedule(t, edge);
            rt.k = k;
            rt.barK0 = -1;
        }
    else if (held && playing) // (an edit: the band plays it now, and so does she)
        for (int t = 0; t < S.nTracks; ++t) {
            const int words = S.tracks[size_t(t)].wordsFrom;
            const auto edited = [&](int u) { return u >= 0 && u < S.nTracks && sang[u] != 0 && S.tracks[size_t(u)].herNotes != sang[u]; };
            if (edited(t) || edited(words) || edited(playsOn[t])) singAgain(t, pos16 + before16(pos16, 0.06));
        }
    return true;
}

// A song replaced at a bar (replaceSong): the new one plays on from the same bar of the arrangement, its own notes from
// the edge. Past its end (it is shorter), from its top, as the loop would. What the old song had already scheduled
// from the edge on goes (its notes and their ends); what sounds rings out.
void Engine::rebaseAt(double edge, long bar) {
    const Song& S = cur->song;
    warpSeat = true;
    unschedule(-1, edge);
    const long len = std::max(1, S.loop[1] - S.loop[0]);
    if (bar < 0 || bar >= len) bar = 0;
    for (int t = 0; t < numTracks; ++t) {
        TrackRt& rt = trk[size_t(t)];
        const Track& tr = S.tracks[size_t(t)];
        const double D = tr.stepSize();
        rt.origin = edge - double(bar) * 16;
        rt.k = long(std::ceil(double(bar) * 16 / D - 1e-6));
        rt.pass = 0;
        rt.barK0 = -1;
        rt.barDirty = true;
        rt.carry.clear();
        if (!tr.sounds.empty()) {
            long into = 0;
            const int sec = S.sectionAt(S.loop[0] + bar, into);
            rt.snd = sec >= 0 && sec < int(S.secSound.size()) ? S.secSound[size_t(sec)][size_t(t)] : 0;
        }
    }
}

float Engine::laneOut(int t, int dst) const {
    return t >= 0 && t < numTracks && dst > LD_NONE && dst < LD_COUNT ? trk[size_t(t)].lane[dst] : -1.f;
}

double Engine::pitchNow(int t, int note) const {
    const Voice* best = nullptr;
    for (int i = 0; i < numVoices; ++i) {
        const Voice& v = voices[size_t(t * numVoices + i)];
        if (v.on && v.fadeStep <= 0 && v.note == note && (best == nullptr || v.age > best->age)) best = &v;
    }
    return best != nullptr ? best->pitch : -1;
}

void Engine::setLane(int t, int dst, float v) {
    if (t >= 0 && t < numTracks && dst > LD_NONE && dst < LD_COUNT) trk[size_t(t)].lane[dst] = v;
}

void Engine::setParam(int i, float v) {
    if (i < 0 || i >= numParams) return;
    ramps[i].on = false;
    params[i] = v;
    paramSet[i] = true;
    if (cur != nullptr) { lanes.hand(cur->song, lanePlaceOfParam(i), v); paramToSong(cur->song, i, v); }
}

Engine::StatusLook Engine::status() const {
    if (ONE_THREAD) {
        if (!shown) const_cast<Engine*>(this)->show();
        return st;
    }
    const std::lock_guard<std::mutex> lock(statusMutex);
    if (sLatest.load(std::memory_order_acquire) & 4) sFront = sLatest.exchange(sFront, std::memory_order_acq_rel) & 3;
    return sbuf[sFront];
}

void Engine::show() {
    shown = true;
    for (int t = 0; t < numTracks; ++t) voiceShow(t);
    looper.status(st.loops);
    table.status(st.table);
}

// each track's random stream from the song's seed (song.seed): set on construction, song open and every PLAY, so
// a song replays the same each time, whatever played before it (its singers' drift, RANDOM, a DRUM's noise). Seed 1:
// the first track's stream where the engine's one stream started, 0x1234567, the others hashed from it
void Engine::seedStreams(uint32_t songSeed) {
    const uint32_t base = songSeed == 1 ? 0x1234567u : hash32(0x1234567u, songSeed, 0xB10Cu) | 1u;
    for (int t = 0; t < numTracks; ++t) seeds[size_t(t)] = t == 0 ? base : hash32(base, uint32_t(t), 0x5EEDu) | 1u;
}

uint32_t Engine::throwOf(Voice& v) { return v.over ? v.ownDice = v.ownDice * 1664525u + 1013904223u : rnd(v.t); }
uint32_t Engine::rnd(int t) {
    uint32_t& seed = seeds[size_t(t)];
    seed ^= seed << 13;
    seed ^= seed >> 17;
    seed ^= seed << 5;
    return seed;
}

// ====================================================================== voices
const Patch& Engine::patchOf(const Voice& v) const {
    // Status can still show a silent voice after the lender swept its patch.
    if (v.gen && v.genStarted && v.mp) return *v.mp;
    return basePatchOf(v);
}

Engine::Voice& Engine::voiceAt(int t, int vi) {
    return vi < numVoices ? voices[size_t(t * numVoices + vi)] : voices[size_t(numTracks * numVoices + t * numVoices + vi - numVoices)];
}

const Patch& Engine::basePatchOf(const Voice& v) const {
    const Track& tr = cur->song.tracks[size_t(v.t)];
    if (v.layer >= 0) { const auto& Ls = tr.layersOf(v.snd); if (v.layer < int(Ls.size())) return Ls[size_t(v.layer)].patch; }
    if (tr.mode == MODE_DRUMS && v.pad >= 0) { const auto& kit = tr.kitOf(v.snd); if (v.pad < int(kit.size())) return kit[size_t(v.pad)]; }
    return tr.sound(v.snd);
}

uint32_t Engine::glides(int t) const { return t >= 0 && t < int(trk.size()) ? trk[size_t(t)].glides : 0; }

// A key still moving takes the next blow on the same circuit. Do not
// merge two hands playing simultaneously or a different sound or layer.
int Engine::ringing(int t, int layer, int pg, int note, const Patch& p) {
    // Only a single instrument can take over the whole voice chain.
    const auto it = std::find_if(p.ops.begin(), p.ops.end(), [](const Op& o) { return o.type != OP_OFF; });
    if (it == p.ops.end() || !struckkeys::carries(*it) || it->env.over || it->env.m.n ||
        std::any_of(it + 1, p.ops.end(), [](const Op& o) { return o.type != OP_OFF; })) return -1;
    const auto k = it - p.ops.begin();
    for (int i = 0; i < numVoices; ++i) {
        const Voice& v = voiceAt(t, i + (layer < 0 ? 0 : numVoices));
        if (!v.on || v.fadeStep > 0 || v.pad >= 0 || v.note != note || v.layer != layer || v.snd != pg) continue;
        if (v.held && !v.pedalWaiting && v.own != striking.own) continue;
        const auto& op = v.ops[k];
        if (!op.done && !op.fast && op.env == 1 && op.gain == 1 && op.kind.opType == OP_STRUCK && op.kind.model == it->wave) return i;
    }
    return -1;
}

void Engine::carryStrike(Voice& v, Voice* old) {
    if (!old || !old->on) return;
    for (int k = 0; k < numOps; ++k) {
        auto& a = v.ops[k];
        auto& b = old->ops[k];
        if (a.done || b.done || !a.mem || !b.mem || a.kind.opType != OP_STRUCK || b.kind.opType != OP_STRUCK) continue;
        if (!struckkeys::inherit(a.pl.buf, b.pl.buf)) return; // leave the old pitch fading
        a.lv = b.lv;
        a.kind.low = b.kind.low;
        a.kind.more = b.kind.more;
        a.kind.loud = b.kind.loud;
        // The old signal passes through the same chain on the next sample.
        // Return the loans with their histories, including the comb delays.
        v.panOff = old->panOff;
        v.stereo = old->stereo;
        v.flt = old->flt;
        v.flt2 = old->flt2;
        for (int i = 0; i < 2; ++i) {
            v.sat[i] = old->sat[i];
            lent->mems.move(old->combs[i], v.combs[i], v.on);
        }
        old->flt.xf.lend(nullptr);
        old->flt2.xf.lend(nullptr);
        lent->mics.move(b.mic, a.mic, v.on);
        old->stop();
        return;
    }
}

int Engine::press(int t, int note, int vel, int flags, int snd, int u, int ut, int lead) {
    if (cur == nullptr || t < 0 || t >= numTracks) return -1;
    if (!trackOpen(cur->song.limits, t)) return -1;
    Track& tr = cur->song.tracks[size_t(t)];
    if (tr.mode == MODE_AUDIO || (tr.free && tr.freeKind == FREE_AUDIO)) return -1; // (an AUDIO track plays its clips, no notes: section 44)
    if (t >= cur->song.nTracks) return -1;
    TrackRt& rtp = trk[size_t(t)];
    if (snd >= 0) rtp.snd = tr.soundOk(snd); // (a scheduled note's sound: what live notes play from now on)
    if (rtp.glideSound != rtp.snd && (rtp.ccGlideOn >= 0 || rtp.ccGlide >= 0)) rtp.applyGlide(tr);
    // (pizz.: that sound plucked, by the instrument it is played on, which may be another track's)
    const int pg = tr.soundOk(rtp.snd + (flags & NOTE_PLUCKED ? Track::PLUCKED : 0));
    // a pad muted live never triggers: it neither sounds nor chokes its group (a drum machine's mute; the sequence, the mangles
    // and the SUBs go on as ever, Sequencer.cpp drops the scene's and the lanes' muted pads before they get here)
    if (tr.mode == MODE_DRUMS && (livePadMask(tr) >> tr.padOf(note)) & 1) return -1;
    // every operator lifted into a MANGLE's layer: the track's own sound has nothing left to play (its layers play)
    if (tr.mode != MODE_DRUMS && tr.sound(pg).cost == 0 && !tr.layersOf(pg).empty()) return -1;
    if (noteLog != nullptr && noteLog->size() < noteLog->capacity()) noteLog->push_back({ playing ? pos16 : -1.0, rtp.nextBy >= 0 ? rtp.nextBy : t, note, vel, flags });
    if (tr.mode == MODE_DRUMS && tr.midiPort > 0) { // (a pad choked here is choked there, and its key comes up)
        const auto& kit = tr.kitOf(pg);
        const int choke = kit[size_t(tr.padOf(note))].choke;
        if (choke) for (int i = 0; i < int(kit.size()); ++i) if (i != tr.padOf(note) && kit[size_t(i)].choke == choke) outNoteOff(t, i, 64, ANYONE);
    }
    if (!rtp.sampler.pedalEvent && !outNoteOn(t, note, tr.midiPort > 0 ? struckAs(t, note, vel, tr.sound(pg), pg, flags) : vel)) return -1; // (MIDI out, section 60: LOCAL OFF, other gear plays it)
    if (u == -2 && singerOn(t) != nullptr) u = singerPress(t, note, vel); // (THE SINGER: the key is hers, and its syllable is taken)
    const auto vs = voices.run(t);
    {   // what it sings (start and retarget read it); a breath: the singer rests, the line is let go
        TrackRt& rt = trk[size_t(t)];
        rt.nextU = int16_t(u); rt.nextUt = int8_t(ut >= 0 && ut < numTracks ? ut : t); rt.nextLead = int16_t(lead);
        const Track& wt = cur->song.tracks[size_t(rt.nextUt)];
        if (tr.mode != MODE_DRUMS && u >= 0 && u < int(wt.words.size()) && wt.words[size_t(u)].kind == 2) {
            bool sings = false;
            for (const auto& o : tr.sound(pg).ops) sings = sings || o.type == OP_VOICE;
            if (sings) {
                for (int i = 0; i < numVoices; ++i) if (vs[i].on && vs[i].held) release(vs[i], false);
                return -1;
            }
        }
    }
    if (tr.mode == MODE_DRUMS) {
        const int vi = tr.padOf(note);
        const auto& kit = tr.kitOf(pg);
        const Patch& P = kit[size_t(vi)];
        if (P.choke)
            for (int i = 0; i < numVoices; ++i)
                if (i != vi && vs[i].on && vs[i].pad >= 0 && basePatchOf(vs[i]).choke == P.choke) release(vs[i], true);
        if (!seat(t * numVoices + vi)) return -1;
        makeRoom(t, P.cost, t * numVoices + vi);
        steal(vs[vi]);
        vs[vi].pad = vi;
        vs[vi].snd = pg;
        start(t, vi, P.note, vel, P, true, false, flags);
        weigh(vs, numVoices, vi);
        return vi;
    }
    const Patch& P = tr.sound(pg);
    const bool slide = (flags & NOTE_SLIDE) != 0;
    // ---- the music driver (section 24): a note struck with the last (within 30 ms) folds into its voice, which cycles
    // through the chord a tone every `chord` ticks
    // (first, a key struck again is let go. One blown instrument is its player's own affair, but a section of them stays one)
    int section = 0;
    if (tr.mode == MODE_POLY && soloBlown(P)) for (int i = 0; i < numVoices; ++i) section += vs[i].on && vs[i].held && vs[i].layer < 0;
    if (!rtp.sampler.pedalEvent && tr.mode == MODE_POLY && (!soloBlown(P) || section > 1)) retire(t, -1, note);
    if (P.drv.on && P.drv.chord > 0) {
        const TrackRt& rt0 = trk[size_t(t)];
        const uint64_t now = sampleClock + uint64_t(std::max(0, blockPos));
        Voice* f = rt0.lastVoice >= 0 ? &vs[rt0.lastVoice] : nullptr;
        if (f != nullptr && f->on && f->held && f->drv.on && now - rt0.lastStartAt <= uint64_t(0.03 * sr) && f->drv.nchord < 8) {
            DrvState& d = f->drv;
            int at = d.nchord;
            while (at > 0 && d.chord[at - 1] > note) { d.chord[at] = d.chord[at - 1]; d.chordOwn[at] = d.chordOwn[at - 1]; d.chordBy[at] = d.chordBy[at - 1]; --at; }
            d.chord[at] = note; d.chordOwn[at] = striking.own; d.chordBy[at] = int8_t(rtp.nextBy >= 0 ? rtp.nextBy : t);
            ++d.nchord;
            return rt0.lastVoice;
        }
    }
    // One blown instrument on a POLY track is one player until a chord comes. Notes struck together (within 30 ms) are
    // that many players, and while two or more are held a new note is another player still; a note over ONE held is a slur.
    int solo = 0; // (the voice that player has)
    bool players = false;
    if (tr.mode == MODE_POLY && soloBlown(P)) {
        const TrackRt& rt0 = trk[size_t(t)];
        const uint64_t now = sampleClock + uint64_t(std::max(0, blockPos));
        int held = 0;
        for (int i = 0; i < numVoices; ++i) if (vs[i].on && vs[i].held && vs[i].pad < 0 && vs[i].layer < 0) { ++held; solo = i; }
        const bool together = held == 1 && vs[solo].note != note && now - rt0.lastStartAt <= uint64_t(0.03 * sr);
        players = held > 1 || section > 1 || together;
        if (held == 0 && rt0.lastVoice >= 0) solo = rt0.lastVoice; // (the next breath is the same player's)
    }
    if (tr.mode != MODE_POLY || (soloBlown(P) && !players)) {
        if (!seat(t * numVoices + solo)) return -1;
        // one voice (a MONO track, or one blown instrument): a note while one is held (legato) or a slide carries on
        // without starting the envelopes again; ALWAYS glides from any sounding note, LEGATO only between held ones, SLIDE
        // only into notes marked g
        Voice& v = vs[solo];
        const bool overlap = v.on && v.held, sounding = v.on && !v.over;
        bool legato = false, glide = false;
        switch (P.glideMode) {
        case GM_LEGATO: legato = overlap; glide = overlap; break;
        case GM_SLIDE: legato = (slide && sounding) || overlap; glide = slide && sounding; break;
        default: legato = overlap; glide = sounding; break;
        }
        if (overlap && v.snd == pg && P.priority != KP_LAST && v.nstack > 0) { // a key that is not the one waits under the one that is
            const int k = keyOf(v, P);
            if (P.priority == KP_LOW ? note > k : note < k) { if (v.nstack < 16) { v.stackOwn[v.nstack] = striking.own; v.stackBy[v.nstack] = int8_t(rtp.nextBy >= 0 ? rtp.nextBy : t); v.stack[v.nstack++] = note; } return solo; }
        }
        // (the same key again, on an instrument that is tongued, is another note: slurred to itself it was one long one)
        const bool tongued = overlap && v.snd == pg && breathGoesOn(v, P, 0), again = tongued && note == v.note;
        // (and a string plucked is plucked for every note)
        const bool strike = !legato || again || pg >= Track::PLUCKED || (P.again && !(slide && P.glideMode == GM_SLIDE));
        if (!strike && v.snd == pg) {
            retarget(v, note, vel, P, flags, glide);
            return solo;
        }
        if (keeps(v, P, pg, flags)) { strikeAgain(v, note, vel, P, flags, glide); return solo; }
        makeRoom(t, P.cost, t * numVoices + solo);
        steal(v);
        v.pad = -1;
        v.snd = pg;
        // (a breath of its own, for an accent, takes no finger off the keys: those down before it are still down)
        struct Down { int key; uint32_t own; int8_t by; } down[16];
        int nDown = 0;
        if (tongued) for (int i = std::max(0, v.nstack - 15); i < v.nstack; ++i) down[nDown++] = { v.stack[i], v.stackOwn[i], v.stackBy[i] };
        start(t, solo, note, vel, P, false, false, flags, glide && sounding ? v.pitch : -1);
        if (nDown > 0) down[nDown] = { note, v.own, int8_t(v.by) }, v.nstack = nDown + 1;
        for (int i = 0; nDown > 0 && i < v.nstack; ++i) { v.stack[i] = down[i].key; v.stackOwn[i] = down[i].own; v.stackBy[i] = down[i].by; }
        return solo;
    }
    // GUITAR (one guitar on a POLY track): a string is one voice. A note on a string still sounding stops that string's
    // note (the new pluck's finger damps it: the old note's own note off, the finger landing over a few ms) unless it
    // slurs on it: the old note still held, the new one not struck with it (30 ms) and within five frets (a hammer-on
    // or a pull-off: the string re-stopped, no new pluck), or a slide (the pattern's slide, or a glide: the hand moves
    // along the string). Notes on other strings ring on over each other.
    // A glide is for one line. With other strings held it is a chord, or a line over one: a note there is plucked, and does
    // not drag a string of the chord along to it (unless the pattern says slide)
    // A note that set off from the line's last, and another struck with it: a chord after all. It is simply there, before it has
    // gone anywhere, and so is this one
    bool chordAfterAll = false;
    if (TrackRt& r = trk[size_t(t)]; tr.mode == MODE_POLY && P.glideMode == GM_LEGATO && !slide && r.slid >= 0 && sampleClock + uint64_t(std::max(0, blockPos)) - r.slidAt <= uint64_t(0.03 * sr)) {
        Voice& w = vs[r.slid];
        if (w.on && w.note != note) { chordAfterAll = true; w.pitch = w.pitchTarget; w.move = {}; }
    }
    int carryFrom = -1, carryOp = -1, fingers = 0; // (fingers: the strings held as the note comes, before it takes one of them)
    float neck = -1;
    if (tr.mode == MODE_POLY && !paraOn(tr)) {
        const int gk = soloPlucked(P);
        carryOp = gk;
        if (gk >= 0) {
            const Op& go = P.ops[size_t(gk)];
            const auto& profile=guitar::profOf(go.wave);
            auto pl=guitar::placeOf(profile,note,double(go.posZ)/127);
            const TrackRt& rt0 = trk[size_t(t)];
            const uint64_t now0 = sampleClock + uint64_t(std::max(0, blockPos));
            const bool apart0 = now0 - rt0.lastStartAt > uint64_t(0.03 * sr);
            for (int i = 0; i < numVoices; ++i) fingers += vs[i].on && vs[i].held && !vs[i].over && vs[i].pad < 0;
            // For a chord, find a reachable free course before damping a
            // finger already down. Keep normal hammer-ons and slides intact.
            if (P.player>0 && !apart0 && !slide && profile.frets>0) {
                Grip grip;
                for (int i=0;i<numVoices;++i) {
                    const Voice& w=vs[i];
                    if (!w.on || !w.held || w.snd!=pg || w.pad>=0 || w.note==note || w.ops[gk].done || w.ops[gk].kind.opType!=OP_GUITAR) continue;
                    int string=-1,fret=0;
                    guitar::lastPlace(w.ops[gk].pl.buf,string,fret);
                    if (string>=0 && string<profile.strings) grip.fret[string]=fret;
                }
                // Prefer the dialled hand position. If the grip is impossible
                // keep the normal voice policy and preserve the written pitch.
                if (grip.fret[pl.string]>=0 || !grip.reaches(pl.string,pl.fret)) {
                    const double hand=float(profile.frets)*go.posZ/127.;
                    double best=1e6;
                    for (int s=0;s<profile.strings;++s) {
                        const int fret=note-int(profile.open[s]);
                        const double distance=std::abs(hand-fret);
                        if (grip.fret[s]>=0 || fret<0 || fret>profile.frets || distance>=best || !grip.reaches(s,fret)) continue;
                        best=distance;
                        neck=float(fret)/float(profile.frets);
                        pl={s,fret};
                    }
                }
            }
            for (int i = 0; i < numVoices; ++i) {
                Voice& w = vs[i];
                if (!w.on || w.over || w.fadeStep > 0 || w.snd != pg || w.pad >= 0 || w.ops[gk].done || w.ops[gk].kind.opType != OP_GUITAR) continue; // (another sound's memory has no string to read)
                int ws = -1, wf = 0;
                guitar::lastPlace(w.ops[gk].pl.buf, ws, wf);
                if (ws != pl.string) continue;
                const bool reachable = std::abs(pl.fret - wf) <= 5 && pl.fret >= 0 && wf >= 0;
                const bool slur = reachable && (slide || (w.held && apart0 && (P.glide <= 0 || (fingers <= 1 && !rt0.inChord && !chordAfterAll))));
                if (slur && w.note != note) { retarget(w, note, vel, P, flags, slide || P.glide > 0); return i; }
                static_assert(sizeof guitarWas == sizeof(float) * kind::memLen, "the whole of an operator's memory");
                if (carryFrom < 0) { carryFrom = i; std::memcpy(guitarWas, w.ops[gk].pl.buf, sizeof guitarWas); } // (the string as it stood)
                release(w, false);
            }
        }
    }
    // THE BOWED STRINGS on a POLY track: a string is one voice. A note on a string let go but still sounding takes that voice
    // up again, its waves with it: a finger moved under one stroke when the keys join, a new stroke on a ringing string when
    // they do not. Another string is another voice, and the arm goes over to it (BowPlayer.h). Two keys held on one string
    // sound both, as before: there is no other string to put the second on.
    if (tr.mode == MODE_POLY && !paraOn(tr) && bowedOnly(P)) {
        for (int i = 0; i < numVoices; ++i) {
            Voice& w = vs[i];
            if (!w.on || w.over || !w.released || w.fadeStep > 0 || w.snd != pg || w.pad >= 0 || w.gesture.slot < 0) continue;
            bool same = true;
            for (int k = 0; k < numOps && same; ++k) {
                const Op& o = P.ops[size_t(k)];
                if (o.type != OP_OFF) same = !w.ops[k].done && !w.ops[k].fast && strings::Body::notch(o.wave - 8, note) == strings::Body::notch(o.wave - 8, w.note);
            }
            if (!same) continue;
            retarget(w, note, vel, P, flags, slide);
            TrackRt& rt0 = trk[size_t(t)];
            struckNow(w); rt0.lastVoice = i; rt0.lastStartAt = sampleClock + uint64_t(std::max(0, blockPos));
            return i;
        }
    }
    // a free voice, or else the least audible: released voices before held ones, the quietest first
    // (a held voice still in its attack counts at the level it is heading for), the oldest on a tie
    int vi = 0;
    if (P.voices > 0 && tr.mode == MODE_POLY) { // so many circuits: the key's own again if it still rings, else the one longest at rest, else the oldest held
        int same = -1; bool rest = false; uint64_t old = ~uint64_t(0);
        for (int i = 0; i < P.voices; ++i) {
            const Voice& v = vs[i];
            const bool free = !v.on || !v.held;
            if (!rtp.sampler.pedalEvent && v.on && v.note == note && v.snd == pg && v.pad < 0 && !(players && v.held)) same = i; // (a player still blowing keeps his)
            if (free && !rest) { rest = true; old = ~uint64_t(0); }
            if (free == rest && uint64_t(v.age) < old) { old = uint64_t(v.age); vi = i; }
        }
        if (same >= 0) vi = same;
        if (!seat(t * numVoices + vi)) return -1;
    } else if (tr.mode == MODE_POLY) {
        double best = 1e300;
        bool full = false;
        for (int i = 0; i < numVoices; ++i) {
            const Voice& v = vs[i];
            if (!v.on) {
                const int place = t * numVoices + i;
                // A whole four may have been returned while a later one
                // still has a free seat. Only skip further pool searches.
                if (full) {
                    if (!voices.seated(place / VoicePool<Voice>::four)) continue;
                } else if (!seat(place, false)) { full = true; continue; }
                vi = i; full = false; best = 0; break;
            } // (no more voices to be had: one of the track's own)
            const double s = (v.held ? 4 : 0) + (v.fadeStep > 0 ? -8 : 0) + double(audibility(v)) + double(v.age) * 1e-12;
            if (s < best) { best = s; vi = i; }
        }
        if (full) ++rtp.stolen;
        if (best > 1e299) return -1; // (it has none, and there is none for it)
    }
    // a circuit kept running (KEEP) is struck again as it stands. One of several players is another matter: only one who has just let
    // go goes on, on his own breath, and the nearest of them; whoever is still blowing keeps his note
    if (P.keep && tr.mode == MODE_POLY && !paraOn(tr) && keeps(vs[vi], P, pg, flags)) { vs[vi].nstack = 0; strikeAgain(vs[vi], note, vel, P, flags, P.glide > 0); return vi; }
    int ready = -1;
    if (players && !P.keep)
        for (int i = 0; i < numVoices; ++i)
            if (!vs[i].held && keeps(vs[i], P, pg, flags) && (ready < 0 || std::abs(vs[i].note - note) < std::abs(vs[ready].note - note))) ready = i;
    // (where the line has got to: its last key; or, if that note was still on its way there, no further than it had come)
    double reached = -1;
    if (const TrackRt& r = trk[size_t(t)]; r.lastPitch >= 0) {
        reached = keyPitch(t, r.lastPitch);
        const Voice* w = r.lastVoice >= 0 ? &vs[r.lastVoice] : nullptr;
        if (w != nullptr && w->on && w->fadeStep <= 0 && w->pad < 0 && w->note == int(r.lastPitch) && std::fabs(w->pitch - reached) > .5) reached = w->pitch;
    }
    Voice* ringingGhost = nullptr;
    const int same = tr.mode == MODE_POLY && !rtp.sampler.pedalEvent ? ringing(t, -1, pg, note, P) : -1;
    if (same >= 0) vi = same;
    if (ready >= 0) vi = ready;
    else { makeRoom(t, P.cost, t * numVoices + vi); ringingGhost = steal(vs[vi]); vs[vi].pad = -1; vs[vi].snd = pg; }
    // poly glide: a new voice slides from the track's last note (ALWAYS), only into a slide (SLIDE), or (LEGATO) only
    // while that last note is still held and nothing else is: one line, played legato. Never from a note that started
    // with this one (within 30 ms: a chord, a strum), and never under LEGATO because other notes are held (chords, a
    // pad under the line): those slid every chord tone from its neighbour (Paul: "the viola in taqsim is just endless
    // pitch wobble").
    const TrackRt& rt = trk[size_t(t)];
    const uint64_t now = sampleClock + uint64_t(std::max(0, blockPos));
    const bool apart = now - rt.lastStartAt > uint64_t(0.03 * sr);
    const Voice* lv = rt.lastVoice >= 0 && rt.lastVoice != vi ? &vs[rt.lastVoice] : nullptr;
    int othersHeld = 0;
    for (int i = 0; i < numVoices; ++i) othersHeld += i != vi && i != rt.lastVoice && vs[i].on && vs[i].held;
    const bool lineHeld = lv != nullptr && lv->on && lv->held && lv->note == int(rt.lastPitch) && othersHeld == 0 && fingers <= 1 && !rt.inChord && !chordAfterAll; // one line, played legato
    const bool glides = P.glide > 0 || P.drv.porta > 0; // (a driver's portamento glides as a glide time does)
    const bool glide = rt.lastPitch >= 0 && apart && (P.glideMode == GM_ALWAYS ? glides : P.glideMode == GM_SLIDE ? slide : lineHeld && glides);
    if (ready >= 0) { if (glide) vs[vi].pitch = reached; vs[vi].nstack = 0; strikeAgain(vs[vi], note, vel, P, flags, glide); return vi; }
    start(t, vi, note, vel, P, false, false, flags, glide ? reached : -1, neck);
    if (same >= 0) carryStrike(vs[vi], ringingGhost);
    // a string plucked while it sounds: the pluck laid on what it, the other strings and the box were doing
    if (carryFrom >= 0 && carryOp >= 0 && vs[vi].ops[carryOp].mem != nullptr)
        guitar::inherit(vs[vi].ops[carryOp].pl.buf, guitarWas, carryFrom != vi ? vs[carryFrom].ops[carryOp].pl.buf : nullptr);
    return vi;
}

// how loud a voice is now, 0..1: its loudest heard operator's envelope times its level (in its attack, where it is
// going: the sustain, or full for a drum)
float Engine::audibility(const Voice& v) const {
    if (v.player) return v.heard;
    const Patch& P = patchOf(v);
    const Algo A = algoOf(P);
    float a = 0;
    for (int k = 0; k < numOps; ++k) {
        const Op& o = P.ops[size_t(k)];
        const OpState& s = v.ops[k];
        if (!A.out[k] || o.type == OP_OFF || s.done) continue;
        // (a model that shapes its own loudness has its envelope at full until it is silent: how loud it has been, then)
        const float e = o.type >= OP_PHYS && kind::ownsEnvelope(o.type) ? std::min(s.env, v.heard / 0.3f) : s.st == 1 ? std::max(s.env, o.type == OP_DRUM ? 1.f : o.env.s / 100) : s.env;
        a = std::max(a, e * o.level / 100);
    }
    return a * (v.fadeStep > 0 ? v.fade : 1.f);
}

// a sounding voice about to start a new note: a copy of it (a ghost) fades out over 4 ms while the voice starts
// afresh, so a steal is a crossfade and not a click; the voice's filter starts clean (the ghost keeps the ring)
Engine::Voice* Engine::steal(Voice& v) {
    if (!v.on) return nullptr;
    handsOff(v);
    if (v.gesture.slot>=0)
        trk[size_t(v.t)].performer.lift(sampleClock+uint64_t(std::max(0,blockPos)),sr,v.snd,v.gesture.slot);
    if (audibility(v) < 1e-4f) { v.stop(); return nullptr; }
    // (a rack that sends outputs on: a ghost plays the print, which has them all in it, so its last values die away instead,
    // each in its own output)
    if (RackOuts::Voice* a = auxVoice(v); a != nullptr && a->on) {
        RackOuts& q = *rackOuts[v.t].get();
        for (int c = 0; c < 2 * auxOuts + 2; ++c) q.tail[c] += a->last[c];
        a->on = false;
        v.stop();
        v.flt.reset(); v.flt2.reset();
        for (auto& s : v.sat) s.reset();
        return nullptr;
    }
    Voice* gs = &ghosts[size_t(v.t * numGhosts)];
    int g = 0;
    for (int i = 0; i < numGhosts; ++i) { // a free ghost, or the one furthest through its fade
        if (!gs[i].on) { g = i; break; }
        if (gs[i].fade < gs[g].fade) g = i;
    }
    cutShort(gs[g]);
    v.on = false; // ownership moves with mem (including kind.st) until the fade ends
    gs[g] = v; // trivially copyable (no allocation)
    v.player = nullptr; // the ghost now owns the old sampler heads
    // (its strings, models, microphones and comb lines go with it, not copied: the voice borrows others)
    for (int k = 0; k < numOps; ++k) {
        lent->mems.move(v.ops[k].mem, gs[g].ops[k].mem, gs[g].on);
        lent->mics.move(v.ops[k].mic, gs[g].ops[k].mic, gs[g].on);
        v.ops[k].hold();
    }
    for (int k = 0; k < 2; ++k) lent->mems.move(v.combs[k], gs[g].combs[k], gs[g].on);
    lent->curves.move(v.xc, gs[g].xc, gs[g].on);
    v.flt.xf.lend(nullptr); v.flt2.xf.lend(nullptr);
    gs[g].mp = nullptr; gs[g].rack = nullptr;
    gs[g].on = true;
    gs[g].ghost = true;
    gs[g].gen = false; // (its 4 ms on the song's patch: the moved copy is the voice's, and the voice plays on)
    gs[g].fade = v.fadeStep > 0 ? v.fade : 1.f;
    gs[g].fadeStep = float(1 / (0.004 * sr));
    gs[g].held = false;
    for (auto& s : gs[g].ops) s.live = nullptr; // (52, LIVE: the machine stays the voice's; its ghost fades on the print)
    for (auto& c : gs[g].choirs) c = nullptr;   // (the singers stay the voice's, and their words)
    for (auto& c : gs[g].vox) c = nullptr;
    for (auto& c : gs[g].throats) c = nullptr;
    gs[g].word = nullptr; gs[g].lyric = nullptr; gs[g].segs = nullptr;
    v.flt.reset(); v.flt2.reset();
    for (auto& s : v.sat) s.reset();
    return &gs[g];
}

// a voice on its way out strikes no more (Hand.h)
void Engine::handsOff(Voice& v) {
    const Patch& P = patchOf(v);
    for (int k = 0; k < numOps; ++k) kind::handsOff(v.ops[k].kind, v.ops[k].pl.buf, P.ops[size_t(k)].type, sampleClock + uint64_t(std::max(0, blockPos)));
}

// (keep: a voice by its index in voices, the track's and then the layers'; every voice counts, the layers' too)
int Engine::slotsInUse(int t, int keep) const {
    (void)t;
    int used = 0;
    for (int i = 0; i < int(voices.size()); ++i) {
        const Voice& v = voices[size_t(i)];
        if (v.on && v.fadeStep <= 0 && i != keep) used += patchOf(v).cost;
    }
    return used;
}

// the voices share a pool of operator slots (and, by song.limits, a number of notes). A note that would go past either takes the
// place of the least audible voice anywhere (as a POLY track picks its voice: released before held, the quietest first,
// the oldest on a tie), which fades out where it is over 4 ms; its track is flashed. A note bigger than the whole pool
// still plays, alone.
void Engine::makeRoom(int t, int need, int keep) {
    const int pool = poolSize(), most = voiceLimit();
    int used = slotsInUse(t, keep), notes = 0;
    if (most > 0) for (int i = 0; i < int(voices.size()); ++i) notes += voices[size_t(i)].on && voices[size_t(i)].fadeStep <= 0 && i != keep;
    for (int guard = 0; guard < int(voices.size()) && (used + need > pool || (most > 0 && notes + 1 > most)); ++guard) {
        int q = -1;
        double best = 1e300;
        for (int i = 0; i < int(voices.size()); ++i) {
            const Voice& v = voices[size_t(i)];
            if (!v.on || v.fadeStep > 0 || i == keep) continue;
            const double s = (v.held ? 4 : 0) + double(audibility(v)) + double(v.age) * 1e-12;
            if (s < best) { best = s; q = i; }
        }
        if (q < 0) return;
        Voice& v = voices[size_t(q)];
        used -= patchOf(v).cost;
        --notes;
        giveWay(v, 4); // (its slots leave the pool's count now)
    }
}

void Engine::giveWay(Voice& v, double ms) {
    v.fade = 1;
    v.fadeStep = float(1 / (ms * 0.001 * sr));
    handsOff(v);
    if (v.gesture.slot>=0)
        trk[size_t(v.t)].performer.lift(sampleClock+uint64_t(std::max(0,blockPos)),sr,v.snd,v.gesture.slot);
    v.held = false;
    ++trk[size_t(v.t)].stolen;
}

void Engine::owned(Voice& v, const Stroke& s) { v.own = s.own; v.from = s.from; v.upVel = s.upVel; v.written = s.written; v.left = v.pedalWaiting = v.laneCaught = false; }

bool Engine::struckOver(const Due& e) {
    if (e.own == HAND || shared(e.t) || e.t < 0) return false; // (two tracks on one instrument: Hands.cpp keeps the count)
    if (cur->song.tracks[size_t(e.t)].mode == MODE_DRUMS || outFind(e.t, e.note, e.own) != nullptr) return false; // (MIDI out's key)
    for (int i = 0; i < numVoices; ++i) {
        const Voice& v = voices[size_t((e.layer < 0 ? 0 : numTracks * numVoices) + e.t * numVoices + i)];
        if (!v.on || !v.held) continue;
        if (v.own == e.own || std::find(v.stackOwn, v.stackOwn + v.nstack, e.own) != v.stackOwn + v.nstack) return false;
        if (v.drv.nchord > 1 && std::find(v.drv.chordOwn, v.drv.chordOwn + v.drv.nchord, e.own) != v.drv.chordOwn + v.drv.nchord) return false;
    }
    return true;
}

// A player's looseness (or a consonant sung early) can bring a stroke in before the end of the one before it on that key. One
// key is one string, so that one is let go now, and its own end, when it comes, finds nothing. Only the same track's written
// notes, and only one written earlier: two written at one place are one stroke of two, and each ends when it is told
void Engine::retire(int t, int lay, int note) {
    const int by = trk[size_t(t)].nextBy >= 0 ? trk[size_t(t)].nextBy : t;
    for (int i = 0; i < numVoices; ++i) {
        Voice& v = voiceAt(t, lay < 0 ? i : numVoices + i);
        if (!v.on || !v.held || v.note != note || v.layer != lay) continue;
        // A lifted key held only by the damper belongs to the next
        // stroke, whether it comes from a hand or from the score.
        if (v.pedalWaiting) { release(v, false); continue; }
        if (!striking.written) continue;
        // (left: another track's, held down until now by this one alone)
        if (!v.left && (!v.written || v.by != by || v.from >= striking.from - 1e-6)) continue;
        if (lay < 0) lift(t, note, v.upVel, v.own); else liftLayer(t, lay, note, v.upVel, v.own);
        if (v.pedalWaiting) release(v, false);
    }
}

static bool hasPedal(const Patch& p) {
    using namespace struckkeys;
    return std::any_of(p.ops.begin(), p.ops.end(), [](const Op& o) {
        if (o.type != OP_STRUCK) return o.type == OP_PIANO;
        switch (o.wave) {
            case UPRIGHT: case STAGE_GRAND: case GRAND: case TINES:
            case REEDS: case VIBRAPHONE: case CELESTA:
            case CHIMES: return true; // retain the tubular bells' damper pedal
            default: return false;
        }
    });
}

void Engine::lift(int t, int note, int rvel, uint32_t own, bool left, bool wasPosted, int by) {
    if (cur == nullptr || t < 0 || t >= numTracks) return;
    if (by < 0 || left) outNoteOff(t, note, rvel, own);
    if (own == HAND || own >= KEY) singerLift(t, note);     // (THE SINGER: a key's end. A written note's she has with its start)
    const auto its = [&](uint32_t o, int whose) { return (own == ANYONE || o == own) && (by < 0 || whose == by); };
    const auto follows = [](Voice& v) { if (byHand(v.own)) v.x.src = uint8_t(channelOf(v.own)); }; // (a key held under it has the voice now, and its channel says how it bends)
    const Track& tr = cur->song.tracks[size_t(t)];
    if (tr.mode == MODE_DRUMS) return;
    for (int i = 0; i < numVoices; ++i) {
        Voice& v = voices[size_t(t * numVoices + i)];
        if (!v.on || !v.held || v.pedalWaiting || (wasPosted && !v.posted)) continue;
        if ((tr.mode != MODE_POLY || soloBlown(patchOf(v))) && v.nstack > 1) { // back to the note still held, as a mono synth does
            int w = 0;
            bool gone = false; // one key at a time: the same note struck twice in a row is two entries
            for (int j = 0; j < v.nstack; ++j) { if ((!gone || by >= 0) && v.stack[j] == note && its(v.stackOwn[j], v.stackBy[j])) { gone = true; continue; } v.stackOwn[w] = v.stackOwn[j]; v.stackBy[w] = v.stackBy[j]; v.stack[w++] = v.stack[j]; }
            if (w > 0) {
                v.nstack = w;
                const int k = keyAt(v, patchOf(v));
                if (gone && note == v.note) { v.own = v.stackOwn[k]; v.by = v.stackBy[k]; follows(v); }
                if (gone && note == v.note && v.stack[k] != note) {
                    v.note = v.stack[k];
                    if (v.gesture.slot >= 0) {
                        auto hand = throwFor(t);
                        hand.reed = sharedReedPatch(patchOf(v));
                        const auto now = sampleClock + uint64_t(std::max(0, blockPos));
                        v.gesture = trk[size_t(t)].performer.press(now, sr, v.snd, i,
                            reg(v.t, v.note), v.vel, true, v.gesture.hand >= 0, hand);
                    }
                    v.pitchTarget = keyPitch(v.t, v.note);
                    if (patchOf(v).glideMode == GM_SLIDE || (v.move.on && v.glideMs <= 0)) v.pitch = v.pitchTarget;
                    if (v.layer < 0) moveHand(v, patchOf(v), v.pitch, false);
                }
                continue;
            }
            v.nstack = 1;
        }
        if (v.drv.nchord > 1) { // a folded chord's tones: out of the cycle one by one, and the voice ends with the last (section 24)
            int w = 0;
            for (int j = 0; j < v.drv.nchord; ++j) if (v.drv.chord[j] != note || !its(v.drv.chordOwn[j], v.drv.chordBy[j])) { v.drv.chordOwn[w] = v.drv.chordOwn[j]; v.drv.chordBy[w] = v.drv.chordBy[j]; v.drv.chord[w++] = v.drv.chord[j]; }
            if (w > 0) {
                v.drv.nchord = w;
                if (v.note == note && its(v.own, v.by)) { // the one that started it: the voice is the lowest's that is left, at the pitch it is playing
                    v.own = v.drv.chordOwn[0]; v.by = v.drv.chordBy[0]; follows(v);
                    v.note = v.drv.chord[0];
                    if (v.nstack == 1) { v.stack[0] = v.note; v.stackOwn[0] = v.own; v.stackBy[0] = int8_t(v.by); } // (it is the key that is down now: the one let go is nothing to come back to)
                    const double to = keyPitch(v.t, v.note);
                    v.pitch += to - v.pitchTarget; v.pitchTarget = to;
                    if (!v.drv.arpAbs) v.drv.arp += float(note - v.note);
                }
                continue;
            }
        }
        // engine.js releases a MONO voice on any note-off; that cuts a held note when an earlier one ends
        if (v.note != note || !(its(v.own, v.by) || (left && v.left))) continue;
        v.relVel = float(std::clamp(rvel, 0, 127)) / 127.f; // (RELEASE VEL, section 57.3)
        if ((trk[size_t(t)].laneSustain || v.laneCaught) && tr.mode == MODE_POLY &&
            hasPedal(patchOf(v))) {
            v.pedalWaiting = true;
            continue;
        }
        // a sung word on a MONO track waits up to 60 ms for the next note: one that comes is sung legato
        if (tr.mode != MODE_POLY && v.spOn && !v.spDone && !v.released) {
            // The continuous singer already lets go at key-up. Start her filter
            // release there too, or the whole audible tail can fall inside grace.
            // strikeAgain returns it to sustain if the next note joins.
            if (v.byHer && (v.filtOn || patchOf(v).filter2)) v.mst = 3;
            v.graceAt = sampleClock + uint64_t(blockPos) + uint64_t(0.06 * sr);
            v.nstack = 0;
            continue;
        }
        release(v, false);
    }
}

// a MANGLE operator's layer (docs/STELLATE88.md 1): the lifted operator alone, as a carrier, on the layer's own voices
// (a bank of eight per track, shared by its layers), polyphonic whatever the track's mode, so an echo or an arpeggio
// rings over itself; the pool counts its slots and its notes steal and are stolen as any note
int Engine::pressLayer(int t, int j, int note, int vel, int flags, int snd, int u, int ut, int lead) {
    if (cur == nullptr || t < 0 || t >= numTracks || j < 0) return -1;
    if (!trackOpen(cur->song.limits, t)) return -1;
    const Track& tr = cur->song.tracks[size_t(t)];
    if (t >= cur->song.nTracks || tr.mode == MODE_DRUMS || tr.mode == MODE_AUDIO || (tr.free && tr.freeKind == FREE_AUDIO)) return -1;
    TrackRt& rt = trk[size_t(t)];
    const int pg = tr.soundOk(snd >= 0 ? snd : rt.snd);
    const auto& Ls = tr.layersOf(pg);
    if (j >= int(Ls.size())) return -1;
    const Patch& P = Ls[size_t(j)].patch;
    if (noteLog != nullptr && noteLog->size() < noteLog->capacity()) noteLog->push_back({ playing ? pos16 : -1.0, rt.nextBy >= 0 ? rt.nextBy : t, note, vel, flags, j });
    rt.nextU = int16_t(u); rt.nextUt = int8_t(ut >= 0 && ut < numTracks ? ut : t); rt.nextLead = int16_t(lead);
    const Track& wt = cur->song.tracks[size_t(rt.nextUt)];
    if (Ls[size_t(j)].type == OP_VOICE && u >= 0 && u < int(wt.words.size()) && wt.words[size_t(u)].kind == 2) { // a breath: the layer's singer rests
        for (int i = 0; i < numVoices; ++i) { Voice& v = voiceAt(t, numVoices + i); if (v.on && v.held && v.layer == j) release(v, false); }
        return -1;
    }
    retire(t, j, note);
    int vi = 0;
    double best = 1e300;
    for (int i = 0; i < numVoices; ++i) {
        const Voice& v = voiceAt(t, numVoices + i);
        if (!v.on) { if (!seat((numTracks + t) * numVoices + i)) continue; vi = i; best = 0; break; }
        const double s = (v.held ? 4 : 0) + (v.fadeStep > 0 ? -8 : 0) + double(audibility(v)) + double(v.age) * 1e-12;
        if (s < best) { best = s; vi = i; }
    }
    if (best > 1e299) return -1;
    const int same = ringing(t, j, pg, note, P);
    if (same >= 0) vi = same;
    makeRoom(t, P.cost, numTracks * numVoices + t * numVoices + vi);
    Voice& v = voiceAt(t, numVoices + vi);
    Voice* ringingGhost = steal(v);
    v.pad = -1;
    v.snd = pg;
    v.layer = j;
    start(t, numVoices + vi, note, vel, P, false, false, flags, -1);
    if (same >= 0) carryStrike(v, ringingGhost);
    return numVoices + vi;
}

void Engine::liftLayer(int t, int j, int note, int rvel, uint32_t own, bool left) {
    if (cur == nullptr || t < 0 || t >= numTracks) return;
    for (int i = 0; i < numVoices; ++i) {
        Voice& v = voiceAt(t, numVoices + i);
        if (!v.on || !v.held || v.pedalWaiting || v.layer != j || v.note != note) continue;
        if (own != ANYONE && v.own != own && !(left && v.left)) continue;
        v.relVel = float(std::clamp(rvel, 0, 127)) / 127.f;
        if ((trk[size_t(t)].laneSustain || v.laneCaught) && hasPedal(patchOf(v))) v.pedalWaiting = true;
        else release(v, false);
    }
}

// ---- the music driver (section 24): a tick or two before a sequenced note, the track's held notes are let go fast, so
// the note starts from silence and always attacks (the STELLATE 84's hard restart); it never runs into a held note legato
// (a layer's note restarts its own layer's voices: section 30)
void Engine::hardRestart(int t, int lay) {
    if (cur == nullptr || t < 0 || t >= numTracks || cur->song.tracks[size_t(t)].mode == MODE_DRUMS) return;
    const int in = playsOn[t]; // (only its own notes: another hand's play on)
    for (int i = 0; i < numVoices; ++i) {
        Voice& v = lay < 0 ? voices[size_t(in * numVoices + i)] : voiceAt(in, numVoices + i);
        if (v.on && v.held && v.by == t && (lay < 0 || v.layer == lay)) release(v, true);
    }
}

void Engine::stutter(bool on, int len, float mix) {
    if (!on) { remixer.release(); return; }
    static const int SLICE[numStutterLen] = { 1, 2, 3, 4, 0 };
    RemixOpts o;
    o.mode = RM_STUTTER;
    o.slice = SLICE[std::clamp(len, 0, numStutterLen - 1)];
    o.quant = 1;
    o.hold = 1;
    o.mix = mix;
    o.target = cur != nullptr ? cur->song.remix.target : -1;
    remixer.trigger(o);
}

void Engine::allOff() {
    singersStop();
    for (auto& rt : trk) {
        rt.sampler.reset();
        // Voice::stop returns sampler heads and lets the final frame decay.
        rt.lastVoice = -1;
        std::memset(rt.keys, 0, sizeof rt.keys), rt.struck.none();
        if (rt.board) rt.board->silence();
        rt.organ.clear();
        if (rt.piano) rt.piano->reset();
        for (auto& h : rt.bowHand) h = {};
        for (auto& body : rt.wood) if (body.ringing()) body.rest();
        const int t = int(&rt - &trk[0]);
        if (cur && t < cur->song.nTracks) {
            const Track& track = cur->song.tracks[size_t(t)];
            if (rt.hasReeds(track)) rt.sampler.cc[11] = 0;
            if (track.mode != MODE_DRUMS && stringPatch(track.sound(track.soundOk(rt.snd))))
                trim.resetGain(t);
        }
        rt.stringBody = {};
        rt.performer = {};
        for (auto& l : rt.laid) l.clear();
        if (!rt.sampler.remaining && std::none_of(std::begin(rt.sampler.heads), std::end(rt.sampler.heads),
                [](const auto& h) { return h.owner != 0; }))
            rt.dcX[0] = rt.dcX[1] = rt.dcY[0] = rt.dcY[1] = 0;
        rt.cut[0] = rt.cut[1] = 0;
        rt.laneSustain = rt.laneSost = false;
        rt.lane[LD_SUSTAIN] = rt.lane[LD_SOSTENUTO] = -1;
        std::fill_n(rt.sostCaught, 128, false);
        std::fill_n(rt.sustained, 128, 0u);
        std::fill_n(rt.keyRel, 128, uint8_t(0));
    }
    outNotesOff();
    for (auto& v : voices) v.stop();
    for (auto& v : ghosts) v.stop();
    // Wiping the lookahead during a sampler fade would insert a silent gap
    // before the last frame decays. Keep the normal reset for other songs.
    for (const auto& rt : trk) if (rt.sampler.remaining) return;
    master.reset();
}
void Engine::hushInserts(bool mute) {
    for (bool& h : insHush) h = mute;
    busHush = mute;
    for (auto& r : busRuns) if (r) r->fresh = true;
    if (cur == nullptr) return;
    eachInsert(cur->song, [](InsertRow& r, int) { resetRow(r); });
    for (int t = 0; t < cur->song.nTracks; ++t) resetPads(t);
}
// every line in the mix that keeps a past, cleared (Process.cpp: a NaN that got past the stages' own checks). The delays
// the PDC holds stay as they are, and so do the takes and loops
void Engine::healAll(bool opening) {
    // Reopening while stopped must not restart a self-sounding USER
    // insert. Play or a live key releases the hush as usual.
    hushInserts(!opening || !playing);
    trim.reset();
    for (int t = 0; t < numTracks; ++t) {
        trk[size_t(t)].organ.clear();
        eqs[t].reset(); strips[t].reset(); if (places[t]) places[t]->reset(); convs[t].reset();
        if (stagePads[t]) for (auto& q : stagePads[t]->at) q.reset();
        for (int p = 0; p < padsMade(t); ++p) { padEq(t, p).reset(); padStrip(t, p).reset(); }
    }
    for (auto& r : busRuns) if (r) r->reset();
    for (auto& q : stagers) if (q) q->reset();
    for (auto& q : stageVoices) if (q) q->reset();
    if (stageRoom) stageRoom->reset();
    for (auto& o : opOuts) if (o) for (auto& s : o->strip) s.reset();
    std::fill(subTapBuf.begin(), subTapBuf.end(), 0.f);
    std::fill(busChBuf.begin(), busChBuf.end(), 0.f);
    // Recovery keeps the existing latency. A new performance must begin
    // with the same delay crossfade as a fresh engine, even at frame zero.
    const auto clear = [opening](PdcLine& l) { if (opening) l.reset(); else l.wipe(); };
    auto wipe = [&](Part<PdcLine>& q) { if (PdcLine* l = q.get()) clear(*l); };
    for (auto& r : pdcAux) for (auto& q : r) wipe(q);
    for (auto& r : pdcOp) for (auto& q : r) wipe(q);
    for (auto& l : stemLate) if (l) clear(*l);
    for (auto& q : pdcTrack) wipe(q);
    for (auto& q : pdcVoiceSend) wipe(q);
    if (busLates) for (auto& q : busLates->all) clear(q->line);
    if (cur != nullptr) eachInsert(cur->song, [&](InsertRow& r, int) { for (InsertSlot& s : r) if (s.at) wipe(s.at->key); });
    for (auto& r : pdcPad) for (auto& q : r) wipe(q);
    wipe(pdcLoop);
    if (auto* line = lossPlayback.get()) clear(*line);
    for (auto& tap : lossTap) if (auto* line = tap.get()) clear(*line);
    lossReturn.resetDC();
    master.reset();
    led.reset();
    outLimit.reset();
}
void Engine::allOffSoft(bool keepHands) {
    singersStop();
    for (auto& rt : trk) {
        // The low 32 owners are the score, the high 32 are the player's keys.
        if (keepHands) {
            for (auto& row : rt.keys) for (auto& owners : row) owners &= 0xffffffff00000000ULL;
        } else std::memset(rt.keys, 0, sizeof rt.keys);
        if (keepHands) rt.struck.removeIf([](auto a) { return !byHand(a.by) || a.by == POST; });
        else rt.struck.none();
    }
    outNotesOff(keepHands);
    for (auto& v : voices) {
        if (!v.on) continue;
        if (keepHands && v.held && !v.posted && !v.pedalWaiting && !v.graceAt) {
            // A written note can be above or below a live key on a mono stack.
            for (int i = v.nstack - 1; i >= 0 && v.nstack > 1; --i)
                if (!byHand(v.stackOwn[i])) lift(v.t, v.stack[i], 64, v.stackOwn[i]);
            v.laneCaught = false;
            if (byHand(v.own) && !v.left) continue;
            // Two tracks can strike one pallet together. The voice may
            // belong to the score even though a finger still holds it.
            if (shared(v.t) && trk[size_t(v.t)].keys[v.layer + 1][v.note & 127] &&
                sharesKeys(v.t, v.layer)) {
                v.left = true; // handOff releases it on the last key-up
                continue;
            }
        }
        release(v, false);
    }
}

void Engine::say(int t) {
    if (cur == nullptr || t < 0 || t >= numTracks) return;
    t = playsOn[t];
    const Track& tr = cur->song.tracks[size_t(t)];
    if (t >= cur->song.nTracks || tr.mode == MODE_DRUMS || tr.mode == MODE_AUDIO || (tr.free && tr.freeKind == FREE_AUDIO)) return;
    if (!seat(t * numVoices)) return;
    Voice& v = voices[size_t(t * numVoices)];
    steal(v);
    v.pad = -1;
    v.snd = tr.soundOk(trk[size_t(t)].snd);
    start(t, 0, 57, 100, tr.sound(v.snd), false, true);
    release(v, false);
}

// ====================================================================== for the mix and the status
// ---- the MXA-88 desk (section 35): a pad's voice into its own strip (split), or through a scratch into its track and its
// key (a pad a COMPRESSOR or NOISE GATE listens to, its strip as it came: the track hears exactly what it did)
float Engine::renderPadVoice(Voice& v, int t, int i0, int i1) {
    const int p = v.pad;
    if ((padSplit[t] >> p) & 1) {
        float* const prevOut = tlsVoiceOut;
        tlsVoiceOut = padOut(t, p);
        const float pk = renderVoice(v, i0, i1);
        tlsVoiceOut = prevOut;
        return pk;
    }
    float* sL = &keyScratch[size_t(t * 2 * maxBlock)];
    float* sR = sL + maxBlock;
    std::fill(sL + i0, sL + i1, 0.f);
    std::fill(sR + i0, sR + i1, 0.f);
    float* const prevOut = tlsVoiceOut;
    tlsVoiceOut = sL;
    const float pk = renderVoice(v, i0, i1);
    tlsVoiceOut = prevOut;
    float* bL = &trackBuf[size_t(t * 2 * maxBlock)];
    float* bR = bL + maxBlock;
    float* k = padKey(t, p);
    for (int i = i0; i < i1; ++i) { bL[i] += sL[i]; bR[i] += sR[i]; k[i] += (sL[i] + sR[i]) * 0.5f; }
    return pk;
}

bool Engine::keyTap(const InsertSlot& s, int& tr, int& pad) const {
    const Song& S = cur->song;
    const bool voc = s.type == INS_USER; // (section 37: its modulator, the whole track; a USER program's second input, 49.4)
    if (!(insertKeyed(s.type) || voc) || s.key < 0 || s.key >= S.nTracks) return false;
    tr = s.key;
    // (a program hears one drum, as a compressor does. Its page offers the drums once an engine with this is built: A.programHearsPads)
    pad = s.keyPad >= 0 && S.tracks[size_t(s.key)].mode == MODE_DRUMS ? std::min({ s.keyPad, S.tracks[size_t(s.key)].pads() - 1, padsMade(s.key) - 1 }) : -1;
    return true;
}

void Engine::deskMasks() {
    const Song& S = cur->song;
    trackKeyMask = 0;
    for (int t = 0; t < numTracks; ++t) { padSplit[t] = 0; padKeyMask[t] = 0; auxRoute[t] = t < S.nTracks && rackOuts[t].get() != nullptr ? S.auxOn(S.tracks[size_t(t)]) : 0; opRoute[t] = t < S.nTracks && opOuts[t].get() != nullptr ? S.opOuts(S.tracks[size_t(t)]) : 0; }
    auto key = [&](const InsertSlot& s) {
        int kt, kp;
        if (!s.on || !keyTap(s, kt, kp)) return;
        if (kp >= 0) padKeyMask[kt] |= 1 << kp;
        else trackKeyMask |= 1u << kt;
    };
    for (int t = 0; t < S.nTracks; ++t) {
        const Track& tr = S.tracks[size_t(t)];
        for (const InsertSlot& s : tr.inserts) key(s);
        if (tr.mode != MODE_DRUMS) continue;
        const TrackRt& rt = trk[size_t(t)];
        const std::vector<Patch>& kit = tr.kitOf(rt.snd);
        for (int p = 0; p < padsMade(t) && p < int(kit.size()); ++p) {
            const PadStrip& ps = kit[size_t(p)].strip;
            bool departing = std::any_of(ps.inserts.leaving.begin(), ps.inserts.leaving.end(),
                [](const auto& old) { return old.second->proc.get() != nullptr; });
            for (const InsertSlot& s : ps.inserts) {
                key(s);
                if (s.type == INS_OFF && procOf(s)) departing = true;
            }
            bool moved = false; // a lane or a route on the pad's strip splits it too
            if (tr.genT) for (int q = 0; q < 5; ++q) { const size_t d = size_t(padStripDest(p) + q); moved = moved || rt.glane[d] >= 0 || rt.tx[d] != 0 || rt.txN[d] != 0; }
            if (!ps.pass() || departing || moved || stagePads[t].get() != nullptr || ((tr.lentPads >> p) & 1)) padSplit[t] |= 1 << p;
        }
    }
    for (int g = 0; g < S.nBuses; ++g) for (const InsertSlot& s : S.buses[size_t(g)].inserts) key(s);
    for (const InsertSlot& s : S.mix.inserts) key(s);
}

// The bowed strings' wood (Wood.h). A patch that is one bowed string plays its whole voice into it, so the voice's filter and
// drive come before the body. Where it is one sound among others (a quartet, a layer) each bowed operator has a body of its
// own, fed at the operator's output (Neural9.cpp, woodBuf).
int Engine::woodOps(const Patch& P) {
    int n = 0, all = 0; bool section = false;
    for (const Op& o : P.ops) {
        all += o.type != OP_OFF;
        if (o.type != OP_PHYS || kind::woodOf(o.wave) < 0 || o.level <= 0) continue;
        ++n; section = kind::sectionOf(o.wave);
    }
    return n == 0 ? 0 : n == 1 && (bowedOnly(P) || (section && all == 1)) ? 1 : 2;
}
bool Engine::renderWood(int t, int i0, int i1) {
    const Track& tr = cur->song.tracks[size_t(t)];
    TrackRt& rt = trk[size_t(t)];
    const Patch& P = tr.sound(tr.soundOk(rt.snd));
    const int how = tr.mode == MODE_DRUMS ? 0 : woodOps(P);
    float *left = &trackBuf[size_t(t * 2 * maxBlock)], *right = left + maxBlock;
    bool any = false;
    for (int k = 0; k < numOps; ++k) {
        const Op& o = P.ops[size_t(k)];
        wood::State& s = rt.wood[size_t(k)];
        const bool silk = o.type == OP_PHYS && o.construction == Op::Construction::Haegeum;
        const int which = silk ? haegeumBody : o.type == OP_PHYS ? kind::woodOf(o.wave) : -1;
        const bool on = how > 0 && which >= 0 && o.level > 0;
        if (on && s.model != which) { s.rest(); s.model = which; }
        if (!on && !s.ringing()) continue;
        unsigned busy = 0;
        int held = 0;
        uint64_t touchUntil = 0;
        if (on && (which < 4 || silk)) for (int i = 0; i < numVoices; ++i) { // (the others' open strings are too many to be stopped)
            const Voice& v = voices[size_t(t * numVoices + i)];
            if (!v.on || !v.held) continue;
            ++held;
            const auto& g = v.gesture;
            const int step = std::abs(v.note - g.previous);
            if (g.previous >= 0 && g.travel == 0 && g.join != JOIN_SLUR && step > 0 && step <= 5)
                touchUntil = g.start + uint64_t(.09 * sr);
            busy |= 1u << (silk ? int(v.note >= 67) : int((strings::Body::notch(which + 1, reg(t, v.note)) + 1) * 1.5f + .5f));
        }
        const float pan = std::clamp(o.pan / 64.f, -1.f, 1.f), body = o.dens / (s.model == haegeumBody ? 315.f : 50.f), open = o.breath * o.breath / 2500; // (OPEN at 50: the level in WoodTables.h)
        for (int a = i0; a < i1; a += CTL) {
            const int n = std::min(CTL, i1 - a);
            float x[CTL] = {}, l[CTL] = {}, r[CTL] = {};
            if (on && how == 1) for (int i = 0; i < n; ++i) { // (a section's players keep their sides, past the wood)
                x[i] = .5f * (left[a + i] + right[a + i]);
                const float side = kind::sectionOf(o.wave) && pan == 0 ? x[i] - left[a + i] : 0.f;
                left[a + i] = -side; right[a + i] = side;
            }
            else if (on) for (int i = 0; i < n; ++i) x[i] = woodBuf[size_t((t * numOps + k) * maxBlock + a + i)];
            const auto& voice = *woods[size_t(s.model)];
            // Muting the drive alone leaves a sympathetic open string
            // ringing at the previous pitch. On a solo step, the hand
            // brushes those strings briefly. The plates keep ringing.
            const uint64_t now = sampleClock + uint64_t(a);
            if (held == 1 && open > 0 && P.player > 0 && now < touchUntil && microtonal(t)) {
                const double samples = double(std::min(uint64_t(n), touchUntil - now));
                const float keep = float(s88m::exp(-32. * std::min(1., P.player / 50.) * samples / sr));
                for (int j = voice.woodN; j < voice.n; ++j) {
                    s.re[j] *= keep;
                    s.im[j] *= keep;
                }
            }
            s.run(voice, x, l, r, n, body, open, busy, sr);
            for (int i = 0; i < n; ++i) { left[a + i] += l[i] * (1 - pan); right[a + i] += r[i] * (1 + pan); }
        }
        any |= s.ringing();
    }
    return any;
}

void Engine::renderTrackVoices(int t, int i0, int i1, bool tail) {
    bool any = false;
    const int padRoute = cur->song.tracks[size_t(t)].mode == MODE_DRUMS ? padSplit[t] | padKeyMask[t] : 0; // (section 35)
    int padAny = 0;
    // a POLY track's voices share a patch: four at a time in SIMD lanes when its operators allow
    // (VoiceSimd.cpp), in the voices' order, so the sum comes out as the reference's
    const Track& tr = cur->song.tracks[size_t(t)];
    // One pallet per key, however many ranks or registrations it holds.
    // Look at the voices themselves, including the separate layer pool.
    auto& organ = trk[size_t(t)].organ;
    if (organ.pallets >= 0) {
        std::bitset<128> keys;
        for (int i = 0; i < 2 * numVoices; ++i) {
            const auto& v = voiceAt(t, i);
            if (!v.on || !v.held || v.pad >= 0) continue;
            if (v.layer >= 0 && v.layer >= int(tr.layersOf(v.snd).size())) continue;
            const auto& ops = patchOf(v).ops;
            if (std::any_of(ops.begin(), ops.end(), pipes)) keys[size_t(v.note & 127)] = true;
        }
        organ.load(int(keys.count()), sampleClock + uint64_t(i0));
    }
    const bool para = paraOn(tr); // PARAPHONIC (section 65): the voices one at a time, then the shared filter and VCA
    if (para) {
        auto& pa = trk[size_t(t)].para;
        pa.held = 0;
        for (int vi = 0; vi < numVoices; ++vi) { const Voice& v = voices[size_t(t * numVoices + vi)]; pa.held += v.on && v.held; }
        if (pa.held == 0) { pa.amp.release(); pa.men.release(); }
    }
    auto& plate=trk[size_t(t)].stringBody;
    int family=0;
    if(tr.mode!=MODE_DRUMS) {
        const auto& patch=tr.sound(tr.soundOk(trk[size_t(t)].snd));
        for(const auto& op:patch.ops)if(op.level>0 && (family=strings::Body::profile(patch,op)))break;
    }
    plate.prepare(family,sr);
    StageVoices* vpStage = stageVoices[t].get();
    if (vpStage && !vpStage->active) vpStage = nullptr;
    const auto playVoice = [&](Voice& v, int begin, int end) {
        return renderVoice(v, begin, end, vpStage ? vpStage->slot(v.placeIndex) : nullptr);
    };
    const auto renderSpan=[&](int begin,int end) {
        // Group rendering advances envelopes by whole control blocks.
        const bool vectorize = simdOn && !tr.seq.patched && vpStage == nullptr;
        const bool useSimd = vectorize && tr.mode == MODE_POLY && !para;
        Voice* group[4];
        int ng = 0, gsnd = -1; // (a group's voices play one sound's patch)
        for (int vi = 0; vi < numVoices; ++vi) {
            Voice& v = voices[size_t(t * numVoices + vi)];
            if (!v.on) continue;
            any = true;
            if (padRoute && v.pad >= 0 && v.pad < maxPads && ((padRoute >> v.pad) & 1)) { padAny |= 1 << v.pad; peaks[t] = std::max(peaks[t], renderPadVoice(v, t, begin, end)); continue; }
            if (useSimd && groupable(tr.sound(v.snd)) && laneable(v)) {
                if (ng > 0 && v.snd != gsnd) { peaks[t] = std::max(peaks[t], Neural9{*this}.renderGroup(group, ng, begin, end)); ng = 0; }
                gsnd = v.snd;
                group[ng++] = &v;
                if (ng == 4) { peaks[t] = std::max(peaks[t], Neural9{*this}.renderGroup(group, ng, begin, end)); ng = 0; }
                continue;
            }
            if (ng > 0) { peaks[t] = std::max(peaks[t], Neural9{*this}.renderGroup(group, ng, begin, end)); ng = 0; } // (the voices' order)
            const float pk = playVoice(v, begin, end);
            if (pk > peaks[t]) peaks[t] = pk;
        }
        if (ng > 0) peaks[t] = std::max(peaks[t], Neural9{*this}.renderGroup(group, ng, begin, end));
        if (para) { // the keys' ghosts (a steal's 4 ms) go through it too; then the one filter and the one VCA
            for (int g = 0; g < numGhosts; ++g) { Voice& v = ghosts[size_t(t * numGhosts + g)]; if (v.on && v.layer < 0) { any = true; playVoice(v, begin, end); } }
            if (!vpStage) paraShared(t, begin, end);
        }
        // the MANGLE operators' layers: their voices, four at a time when they can (a group: one layer of one sound)
        ng = 0;
        int glayer = -1;
        for (int vi = numVoices; vi < 2 * numVoices; ++vi) {
            Voice& v = voiceAt(t, vi);
            if (!v.on) continue;
            any = true;
            if (padRoute && v.pad >= 0 && v.pad < maxPads && ((padRoute >> v.pad) & 1)) { padAny |= 1 << v.pad; peaks[t] = std::max(peaks[t], renderPadVoice(v, t, begin, end)); continue; } // (a layer's pad: its strip too)
            if (vectorize && groupable(patchOf(v)) && laneable(v)) {
                if (ng > 0 && (v.snd != gsnd || v.layer != glayer)) { peaks[t] = std::max(peaks[t], Neural9{*this}.renderGroup(group, ng, begin, end)); ng = 0; }
                gsnd = v.snd;
                glayer = v.layer;
                group[ng++] = &v;
                if (ng == 4) { peaks[t] = std::max(peaks[t], Neural9{*this}.renderGroup(group, ng, begin, end)); ng = 0; }
                continue;
            }
            if (ng > 0) { peaks[t] = std::max(peaks[t], Neural9{*this}.renderGroup(group, ng, begin, end)); ng = 0; }
            peaks[t] = std::max(peaks[t], playVoice(v, begin, end));
        }
        if (ng > 0) peaks[t] = std::max(peaks[t], Neural9{*this}.renderGroup(group, ng, begin, end));
        for (int g = 0; g < numGhosts; ++g) {
            Voice& v = ghosts[size_t(t * numGhosts + g)];
            if (!v.on || (para && v.layer < 0)) continue;
            any = true;
            if (padRoute && v.pad >= 0 && v.pad < maxPads && ((padRoute >> v.pad) & 1)) { padAny |= 1 << v.pad; renderPadVoice(v, t, begin, end); }
            else playVoice(v, begin, end);
        }
    };
    // a NET operator's shared units (Net.h): sixteen samples of the voices, then the instrument they all play
    bool rolls = false; // (a tabla's held roll: its next stroke is known a chunk before, and the other voices hear of it in time)
    for (int vi = 0; vi < 2 * numVoices && !rolls; ++vi) { const Voice& v = voiceAt(t, vi); if (v.on) for (int k = 0; k < numOps; ++k) rolls = rolls || kind::handsRoll(v.ops[k].kind, patchOf(v).ops[size_t(k)].type); }
    if(!tr.nets.empty() || trk[size_t(t)].nets.at[0].pool) {
        auto& nets=trk[size_t(t)].nets; const bool self=graph::TrackNets::self(tr.nets);
        for(int begin=i0;begin<i1;begin+=graph::lag) {
            const int end=std::min(i1,begin+graph::lag);
            const uint64_t now=sampleClock+uint64_t(begin);
            unit::SongClock song { beatAt(now), 1 / (4 * s16()), bpmSong, playing };
            song.grid=gridOf(&tr);
            song.tune=tr.retuned ? tr.tune.data() : hostTuned ? hostTune.data() : nullptr;
            song.near=&near; song.at=begin; song.track=t; song.struck=&trk[size_t(t)].struck;
            song.keyPc=((cur->song.key%12)+12)%12; song.scale=pack::scaleMask(cur->song.steps); song.chordAt=fourthChord; song.chordOf=this;
            { int pat=0,local=0; song.part=self&&playing&&patternFor(t,long(std::floor(song.beat*4/tr.stepSize()+1e-9)),pat,local); }
            nets.before(tr.nets,t,now,end-begin,song);
            plate.start=begin;
            renderSpan(begin,end);
            if(family)plate.finish(end-begin);
            float* left=&trackBuf[size_t(t*2*maxBlock+begin)];
            any|=nets.after(tr.nets,t,now,end-begin,song,tr.sound(tr.soundOk(trk[size_t(t)].snd)).level/100*.3f,left,left+maxBlock);
        }
    }
    else if(!family)for(int begin=i0,step=rolls ? CTL : std::max(1,i1-i0);begin<i1;begin+=step)renderSpan(begin,std::min(i1,begin+step));
    else for(int begin=i0;begin<i1;begin+=strings::Body::span) {
        const int end=std::min(i1,begin+strings::Body::span);
        plate.start=begin;
        renderSpan(begin,end);
        plate.finish(end-begin);
    }
    if (organ.echo || organ.fed) {
        float* l = trackBuf.data() + t * 2 * maxBlock;
        any |= organ.mix(l, l + maxBlock, i0, i1);
    }
    any |= renderWood(t, i0, i1);
    // During a handover keep the original sound beside the placed sum.
    // The singer supplies her own plain mix (including the choir's width).
    if (vpStage && (vpStage->weight[size_t(i0)] < 1 || vpStage->blend < 1)) {
        for (size_t k = 0; k < vpStage->at.size(); ++k) {
            const float* x = vpStage->slot(int(k));
            for (int c : { 0, maxBlock }) for (int i = i0; i < i1; ++i)
                vpStage->plain[size_t(c + i)] += x[c + i];
        }
    }
    any |= renderSinger(t, i0, i1);
    if (vpStage) {
        float* l = trackBuf.data() + t * 2 * maxBlock;
        any |= vpStage->render(stageRoom->space, stageBeatsNow, stageSecNow, l, l + maxBlock, voiceFeed.data(), i0, i1);
        if (para) paraShared(t, i0, i1);
    }
    // a split pad's own DC blocker and converter (its individual output), as the track's below
    for (int p = 0; padSplit[t] >> p; ++p) {
        if (!((padSplit[t] >> p) & 1)) continue;
        float* pL = padOut(t, p);
        float* st4 = padDcOf(t, p);
        const bool live = ((padAny >> p) & 1) || st4[0] != 0 || st4[1] != 0 || st4[2] != 0 || st4[3] != 0;
        if (live) {
            const float Rk = 1 - float(2 * PI * 5 / sr);
            for (int c = 0; c < 2; ++c) {
                float* b = pL + c * maxBlock;
                float x1 = st4[c], y1 = st4[2 + c];
                for (int i = i0; i < i1; ++i) { const float x = b[i]; y1 = x - x1 + Rk * y1; x1 = x; b[i] = y1; }
                st4[c] = std::fabs(x1) < 1e-15f ? 0 : x1;
                st4[2 + c] = std::fabs(y1) < 1e-15f ? 0 : y1;
            }
        }
        if (convMode[t] != DAC_CLEAN) padConv(t, p).process(pL, pL + maxBlock, i0, i1, live);
    }
    // Voices share one instrument on this track. The top octave and a
    // half have no dampers. Sustain lifts every other damper.
    TrackRt& rt = trk[size_t(t)];
    const Patch& instrument = tr.sound(tr.soundOk(rt.snd));
    const auto pianoOp = std::find_if(instrument.ops.begin(), instrument.ops.end(), [](const Op& o) { return o.type == OP_PIANO; });
    if (tr.mode != MODE_DRUMS && pianoOp != instrument.ops.end() && rt.piano) {
        // (PIANO, docs/PIANO.md 9.9: the grand's other strings, its pedal and its near field, PianoField.h)
        bool held[88] = {}, voiced[88] = {};
        for (int j = 0; j < numVoices; ++j) {
            const Voice& v = voices[size_t(t * numVoices + j)];
            if (!v.on || v.note < 21 || v.note > 108) continue;
            voiced[v.note - 21] = true;
            if (v.held) held[v.note - 21] = true;
        }
        for (int k = 0; k < 88; ++k) held[k] = held[k] || rt.sostCaught[k + 21]; // (THE PEDALS: the sostenuto holds its dampers up)
        float* left = &trackBuf[size_t(t * 2 * maxBlock + i0)];
        // The upright field follows continuous CC64 through the MIDI
        // hold threshold. Keep the grand's switched response.
        const float lift = pianoOp->wave == piano::UprightWave ? rt.pedal :
            rt.sustain ? std::max(rt.pedal, 0.75f) : std::min(rt.pedal, 0.49f);
        const float pedal = std::max(rt.lane[LD_SUSTAIN]/127.f, lift);
        rt.piano->setProfile(piano::profileOfModel(pianoOp->wave)); // (PROFILES, docs/PIANO.md 9.14: the track's grand)
        any |= rt.piano->process(left, left + maxBlock, i1 - i0, any, pedal, held, voiced, [&](int k) { return keyPitch(t, k); },
            instrument.sympathy / 100, std::clamp(pianoOp->sub / 100, 0.f, 1.f),
            instrument.micPair ? &instrument : nullptr, bridgeBuf.data()+t*maxBlock+i0);
        if (rt.board) rt.board->silence();
    } else if (tr.mode != MODE_DRUMS && (instrument.board > 0 || instrument.sympathy > 0) && rt.board) {
        bool open[88] = {};
        if (instrument.sympathy > 0) {
            std::fill(open + (rt.sustain || rt.laneSustain ? 0 : 69), open + 88, true);
            for (int j = 0; j < numVoices; ++j) {
                const Voice& v = voices[size_t(t * numVoices + j)];
                if (v.on && v.held && v.note >= 21 && v.note <= 108) open[v.note - 21] = true;
            }
        }
        float* left = &trackBuf[size_t(t * 2 * maxBlock + i0)];
        // (PIANO, docs/PIANO.md: the other strings tuned as the model tunes its own, stretched, and ringing at three partials)
        const bool piano = std::any_of(instrument.ops.begin(), instrument.ops.end(), [](const Op& o) { return o.type == OP_PIANO; });
        rt.board->partials = piano;
        any |= rt.board->process(left, left + maxBlock, i1 - i0, any, open,
            [&](int k) { return keyPitch(t, k) + (piano ? piano::stretchOf(k) / 100 : 0.0); }, instrument.board, instrument.sympathy);
        if (rt.piano) rt.piano->silence();
    } else { if (rt.board) rt.board->silence(); if (rt.piano) rt.piano->silence(); }
    if (tail) trackTail(t, i0, i1, any);
    else trackAny[t] = trackAny[t] || any;
}

bool Engine::auxTail(int t, int i0, int i1) {
    RackOuts* a = rackOuts[t].get();
    if (a == nullptr) return false;
    // (a note cut short: what each output last had, gone in a few milliseconds)
    const float k = 1 - float(1 / (0.001 * sr)), R = 1 - float(2 * PI * 5 / sr);
    auto die = [&](float& v, float* b) { if (v == 0) return; for (int i = i0; i < i1; ++i) { v *= k; b[i] += v; } if (std::fabs(v) < 1e-7f) v = 0; };
    const bool main = a->tail[2 * auxOuts] != 0 || a->tail[2 * auxOuts + 1] != 0;
    for (int c = 0; c < 2; ++c) die(a->tail[2 * auxOuts + c], &trackBuf[size_t((t * 2 + c) * maxBlock)]);
    for (int p = 0; p < auxOuts; ++p) {
        if (!((auxRoute[t] >> p) & 1)) { a->tail[2 * p] = a->tail[2 * p + 1] = 0; continue; }
        for (int c = 0; c < 2; ++c) { // (then as the track's own: trackTail)
            float* b = a->side(p, c, maxBlock);
            die(a->tail[2 * p + c], b);
            float x1 = a->dc[p][c], y1 = a->dc[p][2 + c];
            for (int i = i0; i < i1; ++i) { const float x = b[i]; y1 = x - x1 + R * y1; x1 = x; b[i] = y1; }
            a->dc[p][c] = std::fabs(x1) < 1e-15f ? 0 : x1;
            a->dc[p][2 + c] = std::fabs(y1) < 1e-15f ? 0 : y1;
        }
        if (convMode[t] != DAC_CLEAN) a->conv[p].process(a->side(p, 0, maxBlock), a->side(p, 1, maxBlock), i0, i1, a->dc[p][0] != 0 || a->dc[p][1] != 0 || a->dc[p][2] != 0 || a->dc[p][3] != 0);
    }
    return main;
}

void Engine::trackTail(int t, int i0, int i1, bool any) {
    any = auxTail(t, i0, i1) || any;
    auto& player=trk[size_t(t)].sampler;
    if (player.remaining) {
        any=true;
        if (player.remaining<0) player.remaining=std::max(1,int(.004*sr));
        for (int i=i0;i<i1 && player.remaining; ++i,--player.remaining)
            for (int c=0;c<2;++c) {
                auto& x=player.residual[c];
                trackBuf[size_t((t*2+c)*maxBlock+i)]+=x;
                x-=x/float(player.remaining);
            }
    }
    for (int c = 0; c < 2; ++c) { // (cutShort)
        float& v = trk[size_t(t)].cut[c];
        if (v == 0) continue;
        any = true;
        float* b = &trackBuf[size_t((t * 2 + c) * maxBlock)];
        const float k = 1 - float(1 / (0.002 * sr));
        for (int i = i0; i < i1; ++i) { v *= k; b[i] += v; }
        if (std::fabs(v) < 1e-7f) v = 0;
    }
    // the voices' DC blocker (a one-pole high-pass at 5 Hz: PD, ring, FM feedback and the AND-ed waves
    // carry DC), run while anything sounds and until its own tail is gone
    TrackRt& rt = trk[size_t(t)];
    float* bL = &trackBuf[size_t(t * 2 * maxBlock)];
    // the track's converter (Converter.h: LADDER, 8-BIT): after the DC blocker, while anything comes in or it still rings
    isd::Converter& cv = convs[t];
    const bool conv = convMode[t] != DAC_CLEAN; // (LADDER or 8-BIT)
    if (!any && rt.dcX[0] == 0 && rt.dcX[1] == 0 && rt.dcY[0] == 0 && rt.dcY[1] == 0) {
        if (conv) cv.process(bL, bL + maxBlock, i0, i1, false);
        return;
    }
    const Track& track = cur->song.tracks[size_t(t)];
    const auto& sound = track.sound(track.soundOk(rt.snd));
    const bool continuous = track.mode != MODE_DRUMS &&
        (sharedReedPatch(sound) || stringPatch(sound) || organPatch(track, track.soundOk(rt.snd)));
    const float R = 1 - float(2 * PI * 5 / sr);
    for (int c = 0; c < 2; ++c) {
        float* b = &trackBuf[size_t((t * 2 + c) * maxBlock)];
        float x1 = rt.dcX[c], y1 = rt.dcY[c];
        for (int i = i0; i < i1; ++i) {
            const float x = b[i];
            y1 = x - x1 + R * y1;
            x1 = x;
            b[i] = y1;
            // A ringing note can cross the silence threshold
            // mid-buffer. Snap its DC history on that sample.
            if (continuous) {
                if (std::abs(y1) < 1e-15f) y1 = 0;
                if (std::abs(x1) < 1e-15f) x1 = 0;
            }
        }
        if (std::fabs(y1) < 1e-15f) y1 = 0;
        if (std::fabs(x1) < 1e-15f) x1 = 0;
        rt.dcX[c] = x1;
        rt.dcY[c] = y1;
    }
    if (conv) cv.process(bL, bL + maxBlock, i0, i1, true);
}

// PARAPHONIC (section 65): the track's keys, summed, through its one filter (the newest key's targets) and one VCA (the
// patch's first heard operator's envelope), each stepped a control block at a time as a voice's are
void Engine::paraShared(int t, int i0, int i1) {
    auto& pa = trk[size_t(t)].para;
    const Track& tr = cur->song.tracks[size_t(t)];
    const Patch& P = tr.sound(trk[size_t(t)].snd);
    const Algo A = algoOf(P);
    static const Env none;
    const Env* ae = &none;
    for (int k = 0; k < numOps; ++k) if (A.out[k] && P.ops[size_t(k)].type != OP_OFF) { ae = &P.ops[size_t(k)].env; break; }
    float* L = &trackBuf[size_t(t * 2 * maxBlock)];
    float* R = L + maxBlock;
    if (!pa.amp.on() && pa.gain == 0) { pa.fresh = true; return; }
    for (int i = i0; i < i1; i += eng::CTL) {
        const int n = std::min(eng::CTL, i1 - i);
        const double ms = n * 1000.0 / sr;
        const float g0 = pa.gain, g1 = pa.amp.step(*ae, ms);
        pa.men.step(P.menv, ms);
        if (pa.filt) pa.flt.set(pa.filt, pa.fc, pa.rr, sr, false, pa.fresh ? 0 : n, pa.shape);
        if (pa.filt2) pa.flt2.set(pa.filt2, pa.fc2, pa.rr2, sr, false, pa.fresh ? 0 : n, pa.shape2);
        if (pa.filt || pa.filt2) pa.fresh = false;
        const float dg = (g1 - g0) / float(n);
        for (int j = 0; j < n; ++j) {
            float l = L[i + j], r = R[i + j];
            if (pa.filt) pa.flt.tick(l, r);
            if (pa.filt2) pa.flt2.tick(l, r);
            const float g = g0 + dg * float(j + 1);
            L[i + j] = l * g;
            R[i + j] = r * g;
        }
        pa.gain = g1;
    }
    pa.flt.flush(); pa.flt2.flush();
}

// a track's voices at a block's end: what adds up from one block to the next, and the slots they take
void Engine::voicePulse(int t, float decay) {
    constexpr int four = VoicePool<Voice>::four;
    int used = 0;
    for (int q = 0; q < numVoices; q += four) {
        float* act = &st.activity[t][q];
        const Voice* const f = voices.seated((t * numVoices + q) / four);
        if (f == nullptr) { for (int i = 0; i < four; ++i) act[i] *= decay; continue; }
        for (int i = 0; i < four; ++i) {
            const Voice& v = f[i];
            if (!v.on) { act[i] *= decay; continue; }
            if (v.fadeStep <= 0) { used += patchOf(v).cost; ++st.voices; } // (a voice fading out has given its slots back)
            float a = 0.15f;
            for (const auto& s : v.ops) a = std::max(a, s.env);
            act[i] = a;
        }
    }
    for (int q = 0; q < numVoices; q += four) if (const Voice* const f = voices.seated((numTracks * numVoices + t * numVoices + q) / four)) // (the layers' voices take slots too)
        for (int i = 0; i < four; ++i) if (f[i].on && f[i].fadeStep <= 0) { used += patchOf(f[i]).cost; ++st.voices; }
    st.pool[t] = used;
}

// ... and where they are, for the screen: true until the next block. On one thread worked out when the status is read (29 times a second,
// of 375 blocks); where the screen has a thread of its own, at every block
void Engine::voiceShow(int t) {
    for (int vi = 0; vi < 2 * numVoices; ++vi) {
        const Voice& v = voiceAt(t, vi);
        st.heldNotes[t][vi] = v.on && v.held && v.fadeStep <= 0 ? uint8_t(v.note + 1) : 0;
    }
    if (playsOn[t] != t) { // (the keys it holds on another track's instrument)
        const TrackRt& in = trk[size_t(playsOn[t])];
        for (int n = 0, k = 0; n < 128 && k < 2 * numVoices; ++n) if ((in.keys[0][n] >> t) & 0x100000001ull) st.heldNotes[t][k++] = uint8_t(n + 1);
    }
    // ---- the music driver (section 24): the rows its newest sounding voice plays (the screen's cursor), and its pad
    st.drvOn[t] = false;
    {
        uint64_t latestAge = 0;
        for (int i = 0; i < numVoices; ++i) {
            const Voice& v = voices[size_t(t * numVoices + i)];
            if (!v.on || !v.drv.on || v.age <= latestAge) continue;
            latestAge = v.age;
            st.drvOn[t] = true;
            st.drvPad[t] = v.pad;
            for (int k = 0; k < numDrvTables; ++k) st.drvRow[t][k] = v.drv.ts[k].done ? -2 : v.drv.ts[k].cur;
            st.drvTick[t] = v.drv.tick;
            st.drvWave[t] = v.drv.wave;
            st.drvPw[t] = v.drv.pw < 0 ? -1 : int(std::lround(v.drv.pw));
        }
    }
    // ---- CHIP (section 63): the ticks its newest sounding chip voice has run (the screen's cursor), and its pad
    st.chipTick[t] = -1;
    {
        uint64_t latestAge = 0;
        for (int i = 0; i < numVoices; ++i) {
            const Voice& v = voices[size_t(t * numVoices + i)];
            if (!v.on || !v.chip.on || v.age <= latestAge) continue;
            latestAge = v.age;
            st.chipTick[t] = v.chip.tick;
            st.chipPad[t] = v.pad;
        }
    }
    // the TABLE operator's place: on the most recent voice, else where the patch puts it
    auto& display=st.performance[t];
    display.count=0;
    st.tableOn[t] = false;
    if (cur == nullptr || t >= cur->song.nTracks) return;
    int vi = -1;
    uint64_t best = 0;
    for (int i = 0; i < numVoices; ++i) { const Voice& v = voices[size_t(t * numVoices + i)]; if (v.age > best) { best = v.age; vi = i; } }
    const Patch& P = vi >= 0 ? patchOf(voices[size_t(t * numVoices + vi)]) : cur->song.tracks[size_t(t)].sound(trk[size_t(t)].snd);
    if(P.player>0){
        const Performer& player=trk[size_t(t)].performer;
        const float dt=player.seconds(sampleClock,sr);
        display.air=1-player.air(dt);
        display.pressure=1-player.chest(dt);
        const int guitarOp=soloPlucked(P);
        uint64_t latestAge=0;
        for(int i=0;i<numVoices;++i){
            const Voice& v=voices[size_t(t*numVoices+i)];
            const auto& g=v.gesture;
            if(!v.on || !v.held || v.fadeStep>0 || g.slot<0 || v.snd!=player.sound) continue;
            int course=-1,fret=-1;
            if(guitarOp>=0 && !v.ops[guitarOp].done && v.ops[guitarOp].kind.opType==OP_GUITAR)
                guitar::lastPlace(v.ops[guitarOp].pl.buf,course,fret);
            display.contacts[display.count++]={int8_t(g.hand),int8_t(player.down[i].finger),int8_t(course),int8_t(fret),uint8_t(v.note)};
            if(v.age>=latestAge){
                latestAge=v.age;
                display.bow=g.bowPosition(sampleClock>g.start?float((double(sampleClock-g.start))/sr):0.f);
                display.phrase=g.phrase;
            }
        }
    }
    // the play positions: the four most recent sounding voices
    {
        int order[numVoices], n = 0;
        for (int i = 0; i < numVoices; ++i) if (voices[size_t(t * numVoices + i)].on) order[n++] = i;
        std::sort(order, order + n, [&](int a, int b) { return voices[size_t(t * numVoices + a)].age > voices[size_t(t * numVoices + b)].age; });
        int m = 0;
        const Bank& bank = cur->bank;
        for (int q = 0; q < std::min(n, 4) && m < Status::maxPlayPos; ++q) {
            const Voice& v = voices[size_t(t * numVoices + order[q])];
            const Patch& VP = patchOf(v);
            for (int k = 0; k < numOps && m < Status::maxPlayPos; ++k) {
                const Op& o = VP.ops[size_t(k)];
                const OpState& s = v.ops[k];
                if (s.done && s.env <= 0) continue;
                Status::PlayPos& pp = st.playPos[t][m];
                if (o.type == OP_SAMPLE) {
                    const Sample* sm = s.smp >= 0 && size_t(s.smp) < bank.samples.size() ? &bank.samples[size_t(s.smp)] : nullptr;
                    if (sm == nullptr || sm->length() < 2) continue;
                    const double a = s.st0, b = std::max(s.st0 + 1, std::min(s.end, double(sm->length())));
                    const double span = b - a;
                    pp.kind = 1; pp.smp = s.smp; pp.rev = o.rev != 0;
                    pp.pos = float(std::clamp((s.sp[0] - a) / span, 0.0, 1.0));
                    const bool loops = sm->loop >= 0 && o.slice == -1 && !o.rev && sm->loop < int(b) - 1;
                    pp.loopA = loops ? float((sm->loop - a) / span) : -1.f;
                    pp.loopB = loops ? 1.f : -1.f;
                } else if (o.type == OP_TABLE) {
                    const WaveSet* ws = o.tab;
                    pp.kind = 2; pp.smp = -1; pp.rev = false; pp.loopA = pp.loopB = -1;
                    pp.pos = clampf(s.tpos[0] / 127, 0, 1);
                    pp.frame = ws != nullptr && ws->dims[0] > 1 ? s.tpos[0] / 127 * float(ws->dims[0] - 1) : 0.f;
                } else continue;
                pp.op = int8_t(k);
                pp.voice = int8_t(q);
                ++m;
            }
        }
        st.nPlayPos[t] = m;
    }
    for (int q = 0; q < numPaths; ++q) { // (every path's place on the newest voice: the moving point on the path)
        st.pathOn[t][q] = vi >= 0 && q < P.npaths && P.paths[size_t(q)].n > 0;
        if (!st.pathOn[t][q]) continue;
        const PathRt& r = voices[size_t(t * numVoices + vi)].path[q];
        float* o = st.pathPos[t][q];
        o[0] = r.at[0]; o[1] = r.at[1]; o[2] = r.at[2]; o[3] = float(r.from); o[4] = float(r.seg); o[5] = r.hold ? 0.f : r.f;
    }
    st.filtOn[t] = vi >= 0 && voices[size_t(t * numVoices + vi)].filtOn; // (the filter's place, for SOUND's filter cube)
    if (st.filtOn[t]) for (int a = 0; a < 3; ++a) st.filtPos[t][a] = voices[size_t(t * numVoices + vi)].filtAt[a];
    st.lfoRun[t] = vi >= 0;
    if (vi >= 0) for (int k = 0; k < 4; ++k) {
        const auto& v = voices[size_t(t * numVoices + vi)];
        const double at = v.lfoPh[k] + double(P.lfo[size_t(k)].phase) / 360;
        st.lfoNow[t][k][0] = float(at - std::floor(at));
        st.lfoNow[t][k][1] = v.lfoNow[k];
    }
    for (int k = 0; k < 4; ++k) { // (every LFO's place in its cube, for MOD's cubes: where its SHAPE routes have it now)
        const Lfo& L = P.lfo[size_t(k)];
        const int place = lfoPlace(L.shape);
        st.lfoOn[t][k] = vi >= 0 && (L.shape == LFO_CUBE || place >= 0);
        if (!st.lfoOn[t][k]) continue;
        const Voice& v = voices[size_t(t * numVoices + vi)];
        const Lfo& Z = patchOf(v).lfo[size_t(k)]; // (its own copy: with what the routes make of Y and Z)
        const float add = v.lfoPosAdd[k];
        st.lfoPos[t][k][0] = clampf((L.shape == LFO_CUBE ? L.pos : float(place) * 127.f / 8.f) + add, 0, 127);
        st.lfoPos[t][k][1] = L.shape == LFO_CUBE ? Z.posY : 0.f;
        st.lfoPos[t][k][2] = L.shape == LFO_CUBE ? Z.posZ : 0.f;
    }
    for (int k = 0; k < numOps && k < 4; ++k) { // (every cube operator's place, for SOUND's cards)
        st.cubeOn[t][k] = vi >= 0 && P.ops[size_t(k)].type == OP_TABLE;
        if (st.cubeOn[t][k]) for (int a = 0; a < 3; ++a) st.cubePos[t][k][a] = voices[size_t(t * numVoices + vi)].ops[k].tpos[a];
    }
    for (int k = 0; k < numOps; ++k) {
        const Op& o = P.ops[size_t(k)];
        if (o.type != OP_TABLE) continue;
        st.tableOn[t] = true;
        if (vi >= 0) for (int a = 0; a < 3; ++a) st.tablePos[t][a] = voices[size_t(t * numVoices + vi)].ops[k].tpos[a];
        else { st.tablePos[t][0] = clampf(o.pos, 0, 127); st.tablePos[t][1] = clampf(o.posY, 0, 127); st.tablePos[t][2] = clampf(o.posZ, 0, 127); }
        break;
    }
}

void Engine::releaseTrack(int t, bool hard) {
    singerRelease(t, hard);
    if (hard) { // (the player's hands are empty; but his next stroke is his next one, not his first again, every time a track is hushed)
        trk[size_t(t)].organ.clear();
        auto& p = trk[size_t(t)].performer; const auto arm = p.arm; p = {}; p.arm.live = arm.live; p.arm.sound = arm.sound;
        for (auto& l : trk[size_t(t)].laid) l.clear();
    }
    for (int vi = 0; vi < 2 * numVoices; ++vi) { // (and its layers')
        Voice& v = voiceAt(t, vi);
        if (!v.on) continue;
        if (hard) v.stop(); else release(v, false);
    }
    if (hard) for (int g = 0; g < numGhosts; ++g) ghosts[size_t(t * numGhosts + g)].stop();
}

} // namespace s88
