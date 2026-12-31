// The block: commands, the clock (ours or the host's), the sequencer, live notes, the voices between events,
// then each track's insert and strip, the DSP-88 sends, the master (stutter, limiter), capture and the status.
#include "MixConst.h"
#include "EngineRt.h"
#include "Audio.h"
#include "Dests.h"
#include "SynthParts.h"
#include <algorithm>
#include <cmath>
#include <cstring>
#include <limits>
#include <mutex>
#include "Maths.h"

namespace s88 {
void applyMixField(Song& S, int field, int b, int c, int d, float x) {
    auto applyEq = [&](EqSettings& q) {
        switch (c) {
        case 0: q.on = x != 0.f ? 1 : 0; break;
        case 1: q.low = clampf(x, 0.f, 127.f); break;
        case 2: q.lowF = clampf(x, 0.f, 127.f); break;
        case 3: q.mid = clampf(x, 0.f, 127.f); break;
        case 4: q.midF = clampf(x, 0.f, 127.f); break;
        case 5: q.midQ = clampf(x, 0.f, 127.f); break;
        case 6: q.high = clampf(x, 0.f, 127.f); break;
        case 7: q.highF = clampf(x, 0.f, 127.f); break;
        case 8: q.cut = clampf(x, 0.f, 127.f); break;
        case 9: q.mid2 = clampf(x, 0.f, 127.f); break;
        case 10: q.mid2F = clampf(x, 0.f, 127.f); break;
        case 11: q.mid2Q = clampf(x, 0.f, 127.f); break;
        case 12: q.top = clampf(x, 0.f, 127.f); break;
        default: break;
        }
    };
    switch (field) {
    case MIX_CONSOLE_DRIVE: S.mix.consoleDrive = clampf(x, 0.f, 100.f); break;
    case MIX_CONSOLE_ON: S.mix.consoleOn = x != 0.f; break;
    case MIX_MASTER_EQ: applyEq(S.mix.eq); break;
    case MIX_GAIN: S.mix.gain = clampf(x, -24.f, 24.f); break;
    case MIX_MONO_BASS: S.mix.monoBass = x != 0.f ? 1 : 0; break;
    case MIX_MONO_HZ: S.mix.monoHz = clampf(x, 40.f, 300.f); break;
    case MIX_WIDTH: S.mix.width = clampf(x, 0.f, 200.f); break;
    case MIX_COMP: S.mix.comp = x != 0.f ? 1 : 0; break;
    case MIX_BUS: S.mix.bus.set(c, x); break;
    case MIX_GLUE: S.mix.glue = clampf(x, 0.f, 100.f); break;
    case MIX_TAPE: S.mix.tape = clampf(x, 0.f, 100.f); break;
    case MIX_LIMITER: S.mix.limiter = x != 0.f ? 1 : 0; break;
    case MIX_CEILING: S.mix.ceiling = clampf(x, -12.f, 0.f); break;
    case MIX_BITS: S.mix.bits = std::clamp(int(std::lround(x)), 4, 16); break;
    case MIX_DITHER: S.mix.dither = x != 0.f ? 1 : 0; break;
    case MIX_MASTER: S.master = clampf(x, 0.f, 127.f); break;
    case MIX_BPM: S.bpm = bpmIn(double(x)); break;
    case MIX_SWING: S.swing = clampf(x, 50.f, 75.f); break;
    case MIX_TRK_LEVEL:
        if (b >= 0 && b < numTracks) { S.tracks[size_t(b)].level = clampf(x, 0.f, 200.f); S.tracks[size_t(b)].baseLevel = S.tracks[size_t(b)].level; }
        break;
    case MIX_TRK_PAN:
        if (b >= 0 && b < numTracks) { S.tracks[size_t(b)].pan = clampf(x, -100.f, 100.f); S.tracks[size_t(b)].basePan = S.tracks[size_t(b)].pan; }
        break;
    case MIX_TRK_DEPTH:
        if (b >= 0 && b < numTracks) S.tracks[size_t(b)].depth = clampf(x, 0.f, 100.f);
        break;
    case MIX_BUS_DEPTH:
        if (b >= 0 && b < numBuses) S.buses[size_t(b)].depth = clampf(x, 0.f, 100.f);
        break;
    case MIX_TRK_HEIGHT:
        if (b >= 0 && b < numTracks) S.tracks[size_t(b)].height = clampf(x, -100.f, 100.f);
        break;
    case MIX_BUS_HEIGHT:
        if (b >= 0 && b < numBuses) S.buses[size_t(b)].height = clampf(x, -100.f, 100.f);
        break;
    case MIX_STAGE:
        (c == 0 ? S.stage.size : c == 1 ? S.stage.walls : c == 2 ? S.stage.ear : c == 3 ? S.stage.mix : c == 4 ? S.stage.level : S.stage.aspect) = clampf(x, 0.f, 100.f);
        break;
    case MIX_TRK_WIDTH:
        if (b >= 0 && b < numTracks) S.tracks[size_t(b)].width = clampf(x, 0.f, 200.f);
        break;
    case MIX_TRK_MUTE:
        if (b >= 0 && b < numTracks) S.tracks[size_t(b)].mute = x != 0.f ? 1 : 0;
        break;
    case MIX_TRK_SOLO:
        if (b >= 0 && b < numTracks) S.tracks[size_t(b)].solo = x != 0.f ? 1 : 0;
        break;
    case MIX_TRK_PHASE:
        if (b >= 0 && b < numTracks) S.tracks[size_t(b)].phase = x != 0.f ? 1 : 0;
        break;
    case MIX_TRK_SEND:
        if (b >= 0 && b < numTracks && c >= 0 && c < numBuses) S.tracks[size_t(b)].sends[c] = clampf(x, 0.f, 100.f);
        break;
    case MIX_MATERIAL:
        if (b >= 0 && b < numTracks && c >= 0 && c < material::Count)
            S.tracks[size_t(b)].patch.body.values[size_t(c)] = clampf(x,0.f,100.f);
        else if (b>=0 && b<numTracks && c>=material::Count && c<material::Count+material::MixCount)
            S.tracks[size_t(b)].patch.body.mix[size_t(c-material::Count)]=clampf(x,0.f,1.f);
        break;
    case MIX_TRK_VEC_ON:
        if (b >= 0 && b < numTracks) S.tracks[size_t(b)].vecOn = x != 0.f ? 1 : 0;
        break;
    case MIX_TRK_VEC_X:
        if (b >= 0 && b < numTracks) S.tracks[size_t(b)].vecX = clampf(x, 0.f, 100.f);
        break;
    case MIX_TRK_VEC_Y:
        if (b >= 0 && b < numTracks) S.tracks[size_t(b)].vecY = clampf(x, 0.f, 100.f);
        break;
    case MIX_TRK_VEC_ORBIT:
        if (b >= 0 && b < numTracks) S.tracks[size_t(b)].vecOrbit = std::clamp(int(std::lround(x)), 0, 3);
        break;
    case MIX_TRK_EQ:
        if (b >= 0 && b < numTracks) { applyEq(S.tracks[size_t(b)].eq); applyEq(S.tracks[size_t(b)].baseEq); }
        break;
    case MIX_TRK_INS_MIX:
        if (b >= 0 && b < numTracks && S.tracks[size_t(b)].inserts.has(c)) S.tracks[size_t(b)].inserts[size_t(c)].mix = clampf(x, 0.f, 100.f);
        break;
    case MIX_TRK_INS_ON:
        if (b >= 0 && b < numTracks && S.tracks[size_t(b)].inserts.has(c)) S.tracks[size_t(b)].inserts[size_t(c)].on = x != 0.f ? 1 : 0;
        break;
    case MIX_TRK_INS_P:
        if (b >= 0 && b < numTracks && S.tracks[size_t(b)].inserts.has(c) && d >= 0 && d < insertCapacity) {
            auto& slot = S.tracks[size_t(b)].inserts[size_t(c)];
            const bool loop = slot.type == INS_LOOPLAB;
            slot.p[d] = clampf(x, loop && d >= 48 ? -100.f : 0.f, loop && d < 48 && d%12 == 5 ? 150.f : 100.f);
        }
        break;
    case MIX_BUS_LEVEL:
        if (b >= 0 && b < numBuses) S.buses[size_t(b)].level = clampf(x, 0.f, 200.f);
        break;
    case MIX_BUS_PAN:
        if (b >= 0 && b < numBuses) S.buses[size_t(b)].pan = clampf(x, -100.f, 100.f);
        break;
    case MIX_BUS_VCA:
        if (b >= 0 && b < numBuses) S.buses[size_t(b)].vca = clampf(x, 0.f, 200.f);
        break;
    case MIX_BUS_FBLOOP:
        if (b >= 0 && b < numBuses) S.buses[size_t(b)].fbLoop = std::clamp(int(std::lround(x)), 0, 100);
        break;
    case MIX_BUS_EQ:
        if (b >= 0 && b < numBuses) applyEq(S.buses[size_t(b)].eq);
        break;
    case MIX_BUS_MUTE:
        if (b >= 0 && b < numBuses) S.buses[size_t(b)].mute = x != 0.f ? 1 : 0;
        break;
    case MIX_BUS_SOLO:
        if (b >= 0 && b < numBuses) S.buses[size_t(b)].solo = x != 0.f ? 1 : 0;
        break;
    case MIX_BUS_SEND:
        if (b >= 0 && b < numBuses && c >= 0 && c < numBuses) S.buses[size_t(b)].sends[c] = clampf(x, 0.f, 100.f);
        break;
    case MIX_BUS_INS_MIX:
        if (b >= 0 && b < numBuses && S.buses[size_t(b)].inserts.has(c)) S.buses[size_t(b)].inserts[size_t(c)].mix = clampf(x, 0.f, 100.f);
        break;
    case MIX_BUS_INS_ON:
        if (b >= 0 && b < numBuses && S.buses[size_t(b)].inserts.has(c)) S.buses[size_t(b)].inserts[size_t(c)].on = x != 0.f ? 1 : 0;
        break;
    case MIX_BUS_INS_P:
        if (b >= 0 && b < numBuses && S.buses[size_t(b)].inserts.has(c) && d >= 0 && d < insertCapacity) S.buses[size_t(b)].inserts[size_t(c)].p[d] = clampf(x, 0.f, 100.f);
        break;
    case MIX_MST_INS_MIX: if (S.mix.inserts.has(c)) S.mix.inserts[size_t(c)].mix = clampf(x, 0.f, 100.f); break;
    case MIX_MST_INS_ON: if (S.mix.inserts.has(c)) S.mix.inserts[size_t(c)].on = x != 0.f ? 1 : 0; break;
    case MIX_MST_INS_P: if (S.mix.inserts.has(c) && d >= 0 && d < insertCapacity) S.mix.inserts[size_t(c)].p[d] = clampf(x, 0.f, 100.f); break;
    default: break;
    }
}

// Thread-local audio-block context for Neural9 PcmBridge & BusTapBridge (zero alloc, sample-accurate)
namespace {
thread_local const Bank* g_pcmBank = nullptr;
thread_local const float* g_subTap = nullptr;
thread_local int g_subTapStride = 0;
thread_local int g_blockSample = 0;
port::PcmView pcmBridgeGet(int idx) {
    port::PcmView v;
    if (!g_pcmBank || idx < 0 || size_t(idx) >= g_pcmBank->samples.size()) return v;
    const Sample& sp = g_pcmBank->samples[size_t(idx)];
    if (!sp.data || sp.data->empty()) return v;
    v.data = sp.data->data();
    v.len = int(sp.data->size());
    v.rate = sp.rate > 1000 ? double(sp.rate) : 32000.0;
    v.root = sp.root;
    v.loop = sp.loop;
    v.loopEnd = sp.loopEnd;
    return v;
}
const float* busTapPtr(int busIdx) {
    // 0..3 the first four buses, then the tracks (BUS IN 5 is the first)
    constexpr int first = 4;
    if (!g_subTap || busIdx < 0 || busIdx >= first + numTracks || g_subTapStride <= 0) return nullptr;
    return g_subTap + size_t((busIdx < first ? busIdx : busIdx - first + numBuses) * g_subTapStride);
}
int busTapPos() { return g_blockSample; }
int cubeBridgeCount() {
    if (!g_pcmBank || !g_pcmBank->tables) return 0;
    return int(g_pcmBank->tables->sets.size());
}
float cubeBridgeSample(int cubeIdx, double phase, double x01, double y01, double z01, double inc) {
    if (!g_pcmBank || !g_pcmBank->tables || g_pcmBank->tables->sets.empty()) return 0.f;
    const auto& sets = g_pcmBank->tables->sets;
    const int idx = std::clamp(cubeIdx, 0, int(sets.size()) - 1);
    const WaveSet& ws = sets[size_t(idx)];
    if (!ws.ready() || ws.frames <= 0) return 0.f; // (its waves are made with the song, Studio::lookUp: never here)
    const int lvl = ws.levelFor(inc);
    const float p[3] = {
        float(std::clamp(x01, 0.0, 1.0)) * float(std::max(0, ws.dims[0] - 1)),
        float(std::clamp(y01, 0.0, 1.0)) * float(std::max(0, ws.dims[1] - 1)),
        float(std::clamp(z01, 0.0, 1.0)) * float(std::max(0, ws.dims[2] - 1)),
    };
    Corners c;
    cornersOf(ws, p, c, 0);
    if (c.n <= 0) return ws.at(0, lvl, phase);
    float acc = 0.f;
    for (int i = 0; i < c.n; ++i) {
        acc += ws.at(c.frame[i], lvl, phase) * c.w[i];
    }
    return acc;
}
} // namespace

void installAudioBridges() {
    static std::once_flag once;
    std::call_once(once, [] {
        auto& pb = port::pcmBridge();
        if (!pb.get) pb.get = pcmBridgeGet;
        auto& bb = port::busTapBridge();
        if (!bb.busPtr) { bb.busPtr = busTapPtr; bb.samplePos = busTapPos; }
        auto& cb = port::cubeBridge();
        if (!cb.sample) { cb.sample = cubeBridgeSample; cb.count = cubeBridgeCount; }
    });
}
#ifdef S88_PORTABLE_SILVERFISH
void s88SetBlockSampleIdx(int) {}
#else
void s88SetBlockSampleIdx(int idx) { g_blockSample = idx; }
#endif

int Engine::screenNote(int t, int n) const {
    if (cur == nullptr || t < 0 || t >= cur->song.nTracks) return n;
    return cur->song.tracks[size_t(t)].mode == MODE_DRUMS ? cur->song.tracks[size_t(t)].padOfKey(n) : n;
}

void Engine::runCommand(const Command& c) {
    switch (c.type) {
    case Command::Play: if (!playing) { play(); playUntil = c.a > 0 ? pos16 + c.a : 0; sungIn = false; if (c.b != 0 && playing) singOn(); } break;
    case Command::Stop: stop(); break;
    case Command::NoteOn:
        if (c.a>=0 && c.a<numTracks) {
            auto& player=trk[size_t(c.a)].sampler;
            player.preview=c.d-1;
            extPushMidi(c.a, 0, 0x90, uint8_t(c.b), uint8_t(c.c));
            noteOn(c.a,c.b,c.c);
            player.preview=-1;
        }
        break;
    case Command::NoteOff: extPushMidi(c.a, 0, 0x80, uint8_t(c.b), uint8_t(c.c)); noteOff(c.a, c.b, c.c); break;
    // a note played on the screen (its pads, its keys) as a keyboard's MIDI note: on a drum track the pads start at C1
    // (36), as handleMidi maps them, so a pad's note is 36 + pad (and records pad)
    case Command::LiveNoteOn: extPushMidi(c.a, 0, 0x90, uint8_t(screenNote(c.a, c.b)), uint8_t(c.c)); liveNoteOn(c.a, screenNote(c.a, c.b), c.c); break;
    case Command::LiveNoteOff: extPushMidi(c.a, 0, 0x80, uint8_t(screenNote(c.a, c.b)), uint8_t(c.c)); liveNoteOff(c.a, screenNote(c.a, c.b), c.c); break;
    // a key of the screen's keyboard (section 59): through the KEY ZONES, else on track a as before
    case Command::KeyIn: if (cur != nullptr) { if (c.c > 0) keyDown(0, c.b, std::clamp(c.c, 1, 127), c.a); else keyUp(0, c.b, c.d, c.a); } break;
    case Command::Queue: queuePattern(c.a, c.b); break;
    case Command::SetCur:
        if (c.a >= 0 && c.a < numTracks) { trk[size_t(c.a)].cur = c.b; trk[size_t(c.a)].queued = -1; trk[size_t(c.a)].barDirty = true; }
        break;
    case Command::Say: say(c.a); break;
    case Command::AllOff: allOff(); clearLive(); hushInserts(); break;
    case Command::AllOffSoft: allOffSoft(); clearLive(); break;
    case Command::SetMode:
        if (c.a != mode) { mode = c.a; sceneModeAt = -1; songAt = -1; if (playing) relocate(pos16); }
        break;
    case Command::SetRec: rec = c.a != 0; break;
    case Command::SetMetro: metro = c.a != 0; break;
    case Command::SetQuant: quant = std::clamp(c.a, 0, 100); break;
    case Command::SetFill: fill = c.a != 0; break;
    case Command::Mpe: mpeSetup(c.a, c.b, float(c.c), float(c.d)); break;
    case Command::SetModWheel: modWheelUi = clampf(c.x, 0, 1); break;
    case Command::SetBend:
        if (cur == nullptr || c.a < 0 || c.a >= cur->song.nTracks) break;
        if (!c.b) {
            auto& rt=trk[size_t(playsOn[c.a])];
            rt.clip.bend.reset();
            rt.bend = clampf(c.x, -96.f, 96.f);
            rt.sampler.bend = clampf(c.x*.5f,-1.f,1.f);
        }
        else for (auto& v : voices) if (v.on && v.held && v.own == HAND && v.by == c.a && v.note == c.b - 1) {
            // Only that key follows the slide. exprStep keeps its value on release.
            // (what an earlier slide left on the key is not where this one starts)
            if (v.x.mode != VoiceExpr::LIVE) v.x.now[XD_BEND] = 0;
            keyExprs.put(v.t, 0, v.note).v[XD_BEND] = c.x;
            v.x.mode = VoiceExpr::LIVE;
        }
        break;
    case Command::StartResample:
        if (rs.state == 0 && c.buf != nullptr) {
            rs = { 1, c.a, c.buf, c.cap, 0 };
            rsDone = false;
            if (!playing) play();
        }
        break;
    case Command::FinishResample:
        if (rs.state != 0) { rsLen = rs.len; rsTrack = rs.track; rs.state = 0; rsDone.store(true, std::memory_order_release); }
        break;
    case Command::AudioRec: // section 44: counted in, punched in and out on the song's bars
        if (ar.state == 0 && c.sink != nullptr && cur != nullptr && c.a >= 0 && c.a < cur->song.nTracks) {
            const int count = std::clamp(c.d, 0, 4);
            ar = AudioRecSt();
            ar.state = 1; ar.track = c.a; ar.inBar = std::max(0, c.b); ar.outBar = c.c > ar.inBar ? c.c : -1;
            ar.cap = c.cap; ar.sink = c.sink;
            arDone = false;
            if (playing) stop();
            mode = 1; sceneModeAt = -1;
            startBar = std::max(0, ar.inBar - count);
            startStep = 0;
            ar.countLeft = double(std::max(0, count - ar.inBar)) * 4; // (bars the song cannot pre-roll: beats of clicks alone)
            ar.countPos = 0;
            if (ar.countLeft <= 0) play();
        }
        break;
    case Command::AudioRecStop:
        if (ar.state != 0) { arLen = ar.len; arTrack = ar.track; arIn = ar.inBar; arBent = ar.bent; ar.state = 0; arDone.store(true, std::memory_order_release); }
        break;
    case Command::LaunchScene: launchScene(c.a, c.pats, c.c, c.b); break;
    case Command::Ramp: ramp(c.a, c.x, c.b); break;
    case Command::Stutter: stutter(c.a != 0, c.b, c.x); break;
    case Command::Remix: {
        RemixOpts o;
        o.mode = c.a; o.length = c.b; o.quant = c.c; o.mix = c.x;
        o.target = (c.d & 0xFF) - 1; o.hold = (c.d >> 8) & 1; o.slice = (c.d >> 12) & 15; o.curve = (c.d >> 16) & 15;
        o.amount = float((c.d >> 20) & 127) / 100; o.edit = (c.d >> 27) & 15;
        o.seed = c.u;
        if (o.quant == RQ_END && !o.hold) o.endAt16 = sceneEnd16(); // a TRANSITION: up to the scene's end
        remixer.trigger(o);
        break;
    }
    case Command::RemixStop: remixStop(c.a != 0); break;
    case Command::ClearLive: clearLive(); break;
    case Command::Locate: queuedPreview = c.preview; locate(c.a, c.b, c.c - 1); break;
    case Command::LoopScene: if (c.a >= 0) launchScene(c.a); else loopScene(c.b != 0); break;
    case Command::MotionBegin:
        if (c.a >= 0 && c.a < numPerformTargets) { Motion& m = motions[c.a]; m.on = false; m.ready = false; m.n = std::clamp(c.c, 0, 64); m.play = std::clamp(c.b, 0, 2); }
        break;
    case Command::MotionPoint:
        if (c.a >= 0 && c.a < numPerformTargets && c.b >= 0 && c.b < 64) { Motion& m = motions[c.a]; m.t[c.b] = float(c.c) / 1000; m.v[c.b] = c.x; }
        break;
    case Command::MotionGo:
        if (c.a >= 0 && c.a < numPerformTargets && motions[c.a].n > 0) { Motion& m = motions[c.a]; lanes.hand(lanePlaceOfParam(c.a)); m.on = true; m.t0 = clock16(); ramps[c.a].on = false; }
        break;
    case Command::MotionStop:
        for (int i = 0; i < numPerformTargets; ++i) if (c.a < 0 || c.a == i) motions[i].on = false;
        break;
    case Command::SetMonitor: monitorMono = (c.a & 1) != 0; break;
    case Command::SetMix:
        lanes.hand(lanePlaceOfMix(c.a, c.b, c.c, c.d));
        if (cur != nullptr && !turning.turn(cur->song, { c.a, c.b, c.c, c.d }, c.x, sampleClock, sr)) applyMixField(cur->song, c.a, c.b, c.c, c.d, c.x); // (Turning.h)
        if (cur != nullptr && c.a == MIX_SWING && playing) singAgain();
        break;
    case Command::InsertListen:
        if (cur != nullptr) { // (d: how; reel: for a pad's, which of its inserts)
            Song& S = cur->song;
            InsertRow* row = nullptr;
            int k = c.b;
            if (c.c == 3) row = &S.mix.inserts;
            else if (c.c == 1) row = &S.buses[size_t(c.a)].inserts;
            else if (c.c == 0) row = c.a < S.nTracks ? &S.tracks[size_t(c.a)].inserts : nullptr;
            else if (c.a < S.nTracks && S.tracks[size_t(c.a)].mode == MODE_DRUMS)
                if (auto& kit = S.tracks[size_t(c.a)].kitOf(trk[size_t(c.a)].snd); c.b < int(kit.size())) { row = &kit[size_t(c.b)].strip.inserts; k = int(c.u); }
            if (row != nullptr && row->has(k)) if (InsertProc* p = procOf((*row)[size_t(k)])) p->listen(c.d);
        }
        break;
    case Command::FourthTouch:
        if (c.b < 0) { if (cur != nullptr && c.a >= 0 && c.a < cur->song.nTracks) { const float in[3] = { float(c.c), float(c.x), float(c.d) / 100 }; trk[size_t(c.a)].nets.hear(cur->song.tracks[size_t(c.a)].nets, c.a, c.u, in, 3); } break; }
        if (InsertProc* p = insertOf(c.a, c.b)) if (fourth::Unit* f = p->fourthHand()) f->touch(c.c >= 0, c.c, c.x, float(c.d) / 100); break;
    case Command::TableHand: // (d: the key, and how far along in thousandths. x: how hard)
        if (InsertProc* p = insertOf(c.a, c.b & 255)) if (tabletop::Unit* u = p->tabletopHand()) u->hand(c.b >> 8, c.c, c.d >> 10, float(c.d & 1023) / 1000, c.x);
        break;
    case Command::Table: table.act(c.a, c.reel, c.x); if (c.u) tableSeen.store(c.u, std::memory_order_release); break;
    case Command::Loop: // ---- THE LOOPER (section 60)
        switch (c.b) {
        case LOOP_CAPTURE: {
            // Validate the complete selection against the current audio block.
            // A stale display must never punch into a take or an external input.
            if (!cur) break;
            const auto& song = cur->song;
            int ready = 0;
            bool bar = false;
            for (int k = 0; k < numLoops; ++k) {
                const auto& l = looper.loop(k);
                if (!(c.a & (1 << k)) || !song.loss[k].on || l.state != LP_EMPTY || !l.buf) continue;
                bar |= song.loss[k].grid != 4;
                for (int t = 0; t < song.nTracks; ++t)
                    if (song.tracks[size_t(t)].lossSends[k] > 0) ready |= 1 << k;
            }
            if (ready != c.a) break;
            for (int k = 0; k < numLoops; ++k)
                if (ready & (1 << k)) loopAct(k, bar ? LA_ARM_BAR : LA_REC);
            break;
        }
        case LA_STOP_LOSS:
            // Stop the routed slots together, even if the display is a block behind.
            for (int k = 0; k < numLoops; ++k) loopAct(k, LA_STOP_LOSS);
            break;
        case LOOP_BUFFERS: looper.setBuffers(c.a, c.pcm, long(c.cap), false); break;
        case LOOP_PAGES: looper.setPages(c.a, c.pcm, long(c.cap)); break;
        case LOOP_LEVEL: looper.setLevel(c.a, c.x); break;
        case LOOP_FADE: looper.setFade(c.a, c.x); break;
        case LOOP_TRACK: looper.setTrack(c.a, c.c); break;
        case LOOP_SELECT: loopSel = std::clamp(c.a, 0, numLoops - 1); break;
        case LOOP_CC: loopCc = std::clamp(c.c, -1, 127); loopLearn = false; break;
        case LOOP_LEARN: loopLearn = c.c != 0; break;
        case LOOP_MONITOR: looper.setMonitor(c.c != 0); break;
        case LOOP_LOAD:
            looper.load(c.a, c.pcm, long(c.cap), double(c.x), c.buf != nullptr ? double(c.buf[0]) : 0, (c.d & 1) != 0, c.u, c.recall);
            loopLoads.fetch_add(1, std::memory_order_release); // (its frames copied: the studio may free them)
            break;
        default: if (c.b >= 0 && c.b < LA_COUNT) loopAct(c.a, c.b); break;
        }
        break;
    }
}

// THE LOOPER (section 60): loop k told what to do; the transport started when it asks (REC while stopped, a free loop
// done: at its tempo, held until the song has it)
void Engine::loopAct(int k, int a) {
    const bool hostLeads = host.valid && syncToHost.load(std::memory_order_relaxed);
    const auto* route = cur && k >= 0 && k < numLoops ? &cur->song.loss[k] : nullptr;
    const bool start = looper.act(k, a, playing, !playing && !hostLeads, sr,
                                  route && route->on, route ? route->inputSteps : 0);
    const double t = looper.takeTempo();
    if (t > 0) { bpmHold = t; bpm = bpmGoal = t; bpmRate = 0; loopTempoOut.store(t); }
    if ((start || t > 0) && !playing && !hostLeads) play();
}

// THE TAPE TABLE: its heads into the sends and (after them) the mix; then what this block sounded like, onto the tape. The
// tape runs with what is heard now, which the song's clock is ahead of by the mix's own delay
static TapeTable::Ctx tapeCtx(bool playing, double p0, double sps, int n, double sr, int late, uint64_t at = 0, const TapeWind* wind = nullptr) { return { playing, p0 - late / std::max(1e-9, sps), sps, n, sr, at, wind }; }
void Engine::playTable(int n) {
    const Song& S = cur->song;
    const TapeRoute& r = S.table;
    tableOn = nullptr;
    for (int t = 0; t < S.nTracks && !tableOn; ++t) for (const InsertSlot& q : S.tracks[size_t(t)].inserts) {
        if (q.on && q.tabletop && q.tabletop->tape >= 0) { tableOn = q.tabletop.get(); break; }
    }
    float* l = tableOut.data();
    float* rr = l + maxBlock;
    std::fill_n(l, n, 0.f); std::fill_n(rr, n, 0.f);
    if (!table.active()) return;
    table.play(tapeCtx(playing, lossStart, lossSps, n, sr, pdcTotal.load(std::memory_order_relaxed) - pdc.master, sampleClock, tableOn ? &tapeWind : nullptr), r.set, l, rr);
}
void Engine::sendTable(int n, float* const* sl, float* const* sr2) {
    const TapeRoute& r = cur->song.table;
    const float *l = tableOut.data(), *rr = l + maxBlock;
    for (int k = 0; k < numBuses; ++k) if (r.sends[k] > 0 && sl[k] != nullptr) for (int i = 0; i < n; ++i) { sl[k][i] += l[i] * r.sends[k]; sr2[k][i] += rr[i] * r.sends[k]; }
}
void Engine::recordTable(int n, const float* mainL, const float* mainR) {
    const TapeRoute& r = cur->song.table;
    if (!r.set.on && !table.active()) return;
    float* l = tableIn.data();
    float* rr = l + maxBlock;
    if (tableOn && tableOn->taped) { std::copy_n(reelIn.data(), n, l); std::copy_n(reelIn.data() + maxBlock, n, rr); } // (what a string leads to it, on the Table)
    else if (r.from == -1) for (int i = 0; i < n; ++i) { l[i] = mainL[i] - tableOut[size_t(i)]; rr[i] = mainR[i] - tableOut[size_t(maxBlock + i)]; } // (the mix, less the table: FEED is how it hears itself)
    table.record(tapeCtx(playing, lossStart, lossSps, n, sr, pdcTotal.load(std::memory_order_relaxed) - pdc.master), r.set, l, rr);
}

bool Engine::lossCopy(int k, unsigned revision, bool first, std::vector<float>& out) const {
    if (k < 0 || k >= numLoops) return false;
    const auto& l = looper.loop(k);
    if (!l.memory.generation || l.memory.revision != revision || l.len <= 0) return false;
    const auto* source = first ? l.memory.first() : l.memory.latest(l.buf);
    const long n = l.len;
    out.resize(2 * size_t(n));
    for (long i = 0; i < n; ++i) {
        const long j = l.rev ? n-1-i : i;
        out[2*i] = source[2*j] / 32767.f;
        out[2*i+1] = source[2*j+1] / 32767.f;
    }
    return l.memory.revision == revision && l.len == n;
}

bool Engine::loopCopy(int k, std::vector<float>& out, double& steps, bool latest) const {
    out.clear();
    if (k < 0 || k >= numLoops) return false;
    const Looper::Loop& l = looper.loop(k);
    out.resize(size_t(std::max(0L, l.len)) * 2);
    long frames = 0;
    if (!looper.copy(k, out.data(), l.len, frames, latest)) { out.clear(); return false; }
    out.resize(size_t(frames) * 2);
    steps = l.steps;
    return true;
}

bool Engine::audioRecDone(size_t& frames, int& track, int& inBar) {
    if (!arDone.exchange(false, std::memory_order_acquire)) return false;
    frames = arLen;
    track = arTrack;
    inBar = arIn;
    return true;
}

// ---- the AUDIO track (section 44)
double Engine::laneBar(double p16) const {
    const Song& S = cur->song;
    if (mode != 1) { double wrap = 0; const double q = songSteps(0, p16, wrap); return q < 0 ? -1 : q / 16; } // (a scene that goes round: the first section that plays it)
    const double len = double(S.loop[1] - S.loop[0]) * 16;
    if (len <= 0) return -1;
    const double q = std::fmod(p16, len);
    return double(S.loop[0]) + (q < 0 ? q + len : q) / 16;
}

// the bar of the song that a time on the clock is in: the clock counts from where playing began, and a loop begins where it is set
long Engine::songBar(double p16) const {
    const double bar = mode == 1 && playing ? laneBar(p16) : -1;
    return long(std::floor((bar >= 0 ? bar : p16 / 16) + 1e-9));
}

double Engine::songSteps(int t, double p16, double& wrap) const {
    const Song& S = cur->song;
    if (mode == 1) { // the song: its place in the loop of its bars
        const double loopLen = double(S.loop[1] - S.loop[0]) * 16;
        if (loopLen <= 0) return -1;
        double q = std::fmod(p16 - trk[size_t(t)].origin, loopLen);
        if (q < 0) q += loopLen;
        if (q >= loopLen - 1e-9) q = 0;
        wrap = loopLen - q;
        return double(S.loop[0]) * 16 + q;
    }
    // a scene looping: the clips under the first section that plays it, its bars over again
    if (loopSceneIdx < 0) return -1;
    for (size_t k = 0; k < S.sections.size() && k + 1 < S.sectionStart.size(); ++k) {
        if (S.sections[k].scene != loopSceneIdx) continue;
        const double len = double(std::max(1, S.sections[k].bars)) * 16;
        double q = std::fmod(p16 - double(sceneOrigin) * 16, len);
        if (q < 0) q += len;
        wrap = len - q;
        return double(S.sectionStart[k]) * 16 + q;
    }
    return -1;
}

// ---- PDC (section 69): this block's plan. Each track is as late as its latest split pad's insert and its own inserts in
// series; a bus's input as its latest track (the others delayed to meet it), its output that plus its inserts; the
// output as the latest of the tracks to the master and the buses. Everything earlier is delayed to meet it: the
// tracks before their strips (so their sends meet too), the buses before theirs, a bus's tracks' sends by the
// bus's own latency. The sends' programs and the master add none here (the limiter's lookahead is the master's).
// the meters as heard (section 69): each one read from as far back as its path is early of the output. A track's strip
// is at its bus's input (the output's, straight to the master); a split pad's at its kit's latency; a track's
// inserts' reduction at its latency; a bus's at its own
void Engine::lagMeters(int n) {
    auto* m = meterLag.get();
    if (m == nullptr) return;
    const int all = pdc.total + pdc.master;
    if (!pdc.comp || all == 0) { m->clear(); return; }
    const Song& S = cur->song;
    float v[lagK];
    for (int t = 0; t < numTracks; ++t) {
        v[t] = peaks[t];
        std::copy_n(padPeaks[t], maxPads, &v[numTracks * 2 + t * maxPads]);
        v[numTracks + t] = st.mix.dynGr[t];
    }
    for (int g = 0; g < numBuses; ++g) v[numTracks * (2 + maxPads) + g] = st.mix.busDyn[g];
    m->push(sampleClock, n, v);
    for (int t = 0; t < S.nTracks; ++t) {
        peaks[t] = m->read(t, all - pdc.wants[pdc.trackFor[t]]);
        for (int p = 0; padSplit[t] >> p; ++p) padPeaks[t][p] = m->read(numTracks * 2 + t * maxPads + p, all - pdc.padLat[t]);
        st.mix.dynGr[t] = m->read(numTracks + t, all - pdc.trackLat[t]);
    }
    for (int g = 0; g < S.nBuses; ++g) st.mix.busDyn[g] = m->read(numTracks * (2 + maxPads) + g, all - pdc.wants[pdc.busFor[g]]);
}

int Engine::externalSlotLatency(int track, int slotIdx, bool isInstrument) const {
    if (cur == nullptr || track < 0 || track >= cur->song.nTracks) return 0;
    const Song& S = cur->song;
    const Track& tr = S.tracks[size_t(track)];
    int instLat = 0;
    if (auto* es = instrumentOf(track); es && !es->spec.bypass) {
        instLat = es->effectiveLatencySamples();
    }
    if (isInstrument) return instLat;
    int L = pdc.padLat[track] + tr.netLate + instLat;
    if (!tr.inserts.parallel()) {
        for (int k = 0; k < tr.inserts.size(); ++k) {
            const InsertSlot& is = tr.inserts[k];
            int insLat = (trackInsertRuns(is) && is.fits) ? insertLatency(is, S, sr) : 0;
            if (auto* es = outsideOf(is); es && is.on) {
                if (es->usingFreeze()) { L = 0; if (k == slotIdx) return 0; continue; }
                insLat += es->effectiveLatencySamples();
            }
            L += insLat;
            if (k == slotIdx) return L;
        }
    } else if (slotIdx >= 0 && slotIdx < tr.inserts.size()) {
        int end[15] {};
        for (int k : tr.inserts.order) {
            int start = L;
            for (const auto& j : tr.inserts.joins) {
                if (j.to == k && j.from >= 0) start = std::max(start, end[j.from]);
            }
            const InsertSlot& is = tr.inserts[k];
            int insLat = (trackInsertRuns(is) && is.fits) ? insertLatency(is, S, sr) : 0;
            if (auto* es = outsideOf(is); es && is.on) {
                if (es->usingFreeze()) start = 0;
                else insLat += es->effectiveLatencySamples();
            }
            end[k] = start + insLat;
            if (k == slotIdx) return end[k];
        }
    }
    return 0;
}

void Engine::pdcPlan(const Song& S) {
    pdc = PdcPlan();
    const bool llOn = lowLatencyOn.load(std::memory_order_relaxed) || S.io.lowLatencyActive;
    const double llMs = lowLatencyLimitMs.load(std::memory_order_relaxed) > 0.0 ? lowLatencyLimitMs.load(std::memory_order_relaxed) : S.io.lowLatencyLimitMs;
    const int llLimit = (llOn && llMs > 0.0) ? std::clamp(int(std::lround(llMs * 0.001 * sr)), 0, PDC_CAP - 1) : PDC_CAP;
    st.lowLatencyOn = llOn && llMs > 0.0;
    st.lowLatencyLimitMs = llMs;
    pdc.on = pdcLoop.get() != nullptr; // (made last of the lines a song with latency needs)
    pdc.comp = pdc.on && pdcOn.load(std::memory_order_relaxed);
    for (int t = 0; t < S.nTracks; ++t) {
        const Track& tr = S.tracks[size_t(t)];
        const bool armed = tr.arm || S.io.tracks[size_t(t)].arm;
        if (tr.mode == MODE_DRUMS) {
            const std::vector<Patch>& kit = tr.kitOf(trk[size_t(t)].snd);
            for (int p = 0; padSplit[t] >> p && p < int(kit.size()); ++p) {
                if (((padSplit[t] >> p) & 1) && pdcPad[t][p].get() != nullptr) pdc.padLat[t] = std::max(pdc.padLat[t], padLate(t, kit[size_t(p)].strip.inserts));
            }
        }
        int instLat = 0;
        if (auto es = instrumentOf(t); es && !es->spec.bypass) {
            const int rawLat = es->usingFreeze() || es->crashed.load(std::memory_order_acquire)
                || es->stateAwaitingApproval.load(std::memory_order_acquire)
                || es->stateDeclined.load(std::memory_order_acquire)
                || !es->live || es->live->health() != PluginState::Live
                ? 0 : std::clamp(es->live->latencySamples(), 0, kMaxPluginLatencySamples);
            // Never bypass the armed instrument the person is playing.
            es->lowLatencyBypass.store(false, std::memory_order_relaxed);
            instLat = rawLat;
        }
        int L = pdc.padLat[t] + tr.netLate + instLat;
        if (!tr.inserts.parallel()) {
            for (int k = 0; k < tr.inserts.size(); ++k) {
                const InsertSlot& is = tr.inserts[k];
                int insLat = (trackInsertRuns(is) && is.fits && !(insHush[t] && is.type == INS_USER)) ? insertLatency(is, S, sr) : 0;
                if (auto es = outsideOf(is); es && is.on) {
                    if (es->usingFreeze()) { L = 0; is.at->passedBy.store(false, std::memory_order_relaxed); continue; }
                    insLat += es->effectiveLatencySamples();
                }
                const bool by = shouldBypassForLowLatency(armed, st.lowLatencyOn, insLat, llLimit);
                is.at->passedBy.store(by, std::memory_order_relaxed);
                if (!by) L += insLat;
            }
        } else {
            L += tr.inserts.latency([&](const InsertSlot& is) {
                int insLat = (trackInsertRuns(is) && is.fits && !(insHush[t] && is.type == INS_USER)) ? insertLatency(is, S, sr) : 0;
                if (auto es = outsideOf(is); es && is.on) insLat += es->effectiveLatencySamples();
                const bool by = shouldBypassForLowLatency(armed, st.lowLatencyOn, insLat, llLimit);
                is.at->passedBy.store(by, std::memory_order_relaxed);
                if (by) insLat = 0;
                return insLat;
            });
        }
        pdc.trackLat[t] = L;
    }
    // each bus is fed as late as it can be: in time for whichever of the places it plays into or sends to wants it first
    // (counted back from the master, 0, so the numbers are below it), less what its own effects take
    int wants[busPlaces] = {}, after[numBuses] = {}; // (after: how late a bus's sound is, from the latest that feeds it)
    for (int at = S.nBuses - 1; at >= 0; --at) {
        const int g = S.busOrder[at];
        pdc.busLat[g] += S.buses[size_t(g)].inserts.latency([&](const InsertSlot& s) {
            return runs(s) && !(busHush && s.type == INS_USER) ? insertLatency(s,S,sr) : 0;
        });
        int to = S.outOfBus(g);
        const uint32_t sends = S.sendsOf(g);
        for (int k = 0; k < S.nBuses; ++k) if (((sends >> k) & 1) && wants[k + 1] < wants[to]) to = k + 1;
        pdc.busFor[g] = to;
        wants[g + 1] = wants[to] - pdc.busLat[g];
    }
    // what is latest leaves at once, and all else waits for it (a bus nothing goes to holds nothing up)
    int total = 0;
    const auto feed = [&](int g, int late) { total = std::max(total, late - wants[g + 1]); after[g] = std::max(after[g], late); };
    for (int t = 0; t < S.nTracks; ++t) {
        const Track& tr = S.tracks[size_t(t)];
        const uint32_t sends = S.sendsOf(tr);
        int to = S.outOf(tr);
        for (int k = 0; k < S.nBuses; ++k) if (((sends >> k) & 1) && wants[k + 1] < wants[to]) to = k + 1;
        pdc.trackFor[t] = to;
        // A post-insert print is already aligned. Keep the source path's
        // delay before its live fader even when the source is removed.
        total = std::max(total, std::max(tr.printDelay, pdc.trackLat[t]) - wants[to]);
        if (const int og = S.outOf(tr); og > 0) feed(og - 1, pdc.trackLat[t]);
        for (int k = 0; k < S.nBuses; ++k) if ((sends >> k) & 1) feed(k, pdc.trackLat[t]);
        for (int g = 0; g < S.nBuses; ++g) if ((opRoute[t] >> g) & 1) feed(g, tr.netLate);
        for (int p = 0; p < auxOuts; ++p) if (const int g = auxBus(t, p); g > 0) feed(g - 1, 0); // (a rack's AUX OUT leaves before the inserts: it is never late itself)
    }
    total = std::min(total, PDC_CAP - 1);
    for (int t = 0; t < S.nTracks; ++t) { st.pdcTrack[t] = pdc.trackLat[t]; }
    for (int g = 0; g < numBuses; ++g) st.pdcBus[g] = 0;
    for (int at = 0; at < S.nBuses; ++at) {
        const int g = S.busOrder[at];
        const int late = st.pdcBus[g] = after[g] + pdc.busLat[g];
        if (const int o = S.outOfBus(g); o > 0) after[o - 1] = std::max(after[o - 1], late);
        const uint32_t sends = S.sendsOf(g);
        for (int k = 0; k < S.nBuses; ++k) if ((sends >> k) & 1) after[k] = std::max(after[k], late);
    }
    st.pdcOn = pdcOn.load(std::memory_order_relaxed);
    if (!pdc.comp) { st.pdcTotal = 0; pdcTotal.store(0, std::memory_order_relaxed); return; }
    pdc.total = total;
    for (int p = 0; p <= S.nBuses; ++p) pdc.wants[p] = std::max(0, wants[p] + total);
    for (int t = 0; t < S.nTracks; ++t) {
        pdc.trackComp[t] = std::max(0, pdc.wants[pdc.trackFor[t]] - pdc.trackLat[t]);
        for (int p = 0; p < auxOuts; ++p) if (const int g = auxBus(t, p); g > 0) pdc.auxComp[t][p] = pdc.wants[g]; // (all of what its bus waits for)
    }
    // (the master's inserts are after all that is lined up: what is heard is later by them, and nothing waits)
    pdc.master += S.mix.inserts.latency([&](const InsertSlot& s) {
            return runs(s) && !(busHush && s.type == INS_USER) ? insertLatency(s,S,sr) : 0;
        });
    pdc.master = std::min(pdc.master, PDC_CAP - 1 - total);
    st.pdcTotal = total + pdc.master;
    pdcTotal.store(total + pdc.master, std::memory_order_relaxed);
}

void Engine::renderClips(int t, int i0, int i1) {
    const Track& tr = cur->song.tracks[size_t(t)];
    if (!playing || tr.clips.empty() || i1 <= i0) return;
    float* L = &trackBuf[size_t(t * 2 * maxBlock)];
    float* R = L + maxBlock;
    const double ds = 1 / spanSps, secPerStep = 60.0 / (bpm * 4);
    if (warpOn) { // (the tempo bends: a few samples at a time from the map itself, none across a sixteenth, where it may step)
        TempoClock song = warp;
        song.origin = 0; // (a clip's place is the song's, not the transport's)
        for (int i = i0; i < i1;) {
            const double x = warpX + i, a = warp.pos(x);
            const long xi = long(std::floor(x + 1e-6));
            const int m = int(std::clamp(std::min(long(32) - ((xi % 32) + 32) % 32, long(warpFrame(std::floor(a + 1e-9) + 1)) - i), 1L, long(i1 - i)));
            double wrap = 1e18;
            const double s0 = songSteps(t, a, wrap), d = (warp.pos(x + m) - a) / m;
            if (s0 >= 0) for (const Clip& c : tr.clips) renderClip(c, s0, d, m, sr, secPerStep, L + i, R + i, &song);
            i += m;
        }
        return;
    }
    for (int i = i0; i < i1;) {
        double wrap = 1e18;
        const double s0 = songSteps(t, spanP0 + double(i) / spanSps, wrap);
        int m = i1 - i;
        if (wrap < 1e17) m = std::clamp(int(std::ceil(wrap / ds - 1e-6)), 1, m); // (up to where the place jumps back)
        if (s0 >= 0) for (const Clip& c : tr.clips) renderClip(c, s0, ds, m, sr, secPerStep, L + i, R + i, nullptr, tempoSteps);
        i += m;
    }
}

bool Engine::resampleDone(size_t& len, int& track) {
    if (!rsDone.exchange(false, std::memory_order_acquire)) return false;
    len = rsLen;
    track = rsTrack;
    return true;
}

// ---- the tempo curve (Tempo.h; docs/STELLATE88.md, "The tempo curve")
bool Engine::warpClock(TempoClock& w) const {
    if (!playing || cur == nullptr || bpmHold > 0 || (host.valid && syncToHost.load(std::memory_order_relaxed))) return false;
    const Song& S = cur->song;
    const TempoMap* m = mode == 1 && S.curve.on() ? &S.curve : S.lilt.on() ? &S.lilt : nullptr;
    if (m == nullptr) return false;
    w.map = m;
    w.scale = m->perBpm() ? sr / bpmBase : sr;
    w.origin = 0;
    if (mode == 1) { // the song's length a whole number of samples: every pass of it the same
        const double L = double(S.loop[1] - S.loop[0]) * 16, T = m->at(L) * w.scale;
        if (T >= 1) w.scale *= std::round(T) / T;
        w.origin = trk[0].origin; // (the pass's start; the tracks are scheduled ahead, so it may be the next one's)
        while (w.origin > pos16 + 1e-6) w.origin -= L;
    }
    return true;
}

double Engine::warpHere(const TempoClock& w) const {
    const double x = w.sample(pos16), r = std::round(x);
    return std::fabs(x - r) < 1e-5 ? r : x;
}

// (a key struck at the head of a block asks for the place before warpBlock has seated it)
void Engine::warpAgain() {
    if (!warpOn) return;
    TempoClock w;
    if (warpClock(w)) { warp = w; warpX = warpHere(w); }
    else warpOff();
}

// off the curve: the tempo glides from where it was to the song's
void Engine::warpOff() {
    warpOn = false;
    warp = {};
    bpmGoal = bpm; bpmRate = 0;
    warpTail = !playing;
}

void Engine::warpBlock(int n) {
    TempoClock w;
    if (!warpClock(w)) { warpOn = false; return; }
    if (!warpOn) warpSeat = true;
    warpOn = true;
    warp = w;
    warpX = warpHere(w);
    if (warpSeat) { // from a place given (PLAY at a bar, a jump): the first whole sample there, as playing up to it has it
        warpSeat = false;
        warpX = std::ceil(warpX - 1e-5);
        const double p = w.pos(warpX);
        if (clkWas && std::fabs(pos16 - clkExpect) <= 1e-6) clkExpect = p; // (less than a sample on: not a jump to MIDI out)
        pos16 = p;
    }
    bpm = 15 * sr * (w.pos(warpX + n) - pos16) / n;
}

// Players breathe at a phrase's end and lean within a bar, and bpm goes with them; an echo is timed by the song, and does not.
// Where the song is left while it breathes (Stop), bpm goes home over two seconds and this with it, from what was written there
void Engine::writtenTempo() {
    if (warpOn) {
        bpmSong = warp.map->perBpm() ? bpmBase : warp.map->written(pos16 - warp.origin);
        songFrom = bpmSong; playedFrom = bpm;
        return;
    }
    const double way = playedFrom - bpmGoal, left = bpm - bpmGoal;
    if (playedFrom > 0 && bpmRate > 0 && left * way > 0 && std::fabs(left) <= std::fabs(way)) { bpmSong = bpmGoal + (songFrom - bpmGoal) * left / way; return; }
    playedFrom = 0;
    bpmSong = bpm;
}

int Engine::warpFrame(double pos) const { return int(std::clamp(std::ceil(warp.sample(pos) - warpX - 1e-5), -1e9, 1e9)); }

double Engine::before16(double pos, double secs) const { return warpOn ? pos - warp.pos(warp.sample(pos) - secs * sr) : secs * bpm / 15; }

void Engine::setHostClock(bool isPlaying, double hostBpm, double hostPos16) {
    host.valid = true;
    host.playing = isPlaying;
    host.bpm = hostBpm;
    host.pos16 = hostPos16;
}

// MIDI clock in (60.4, ClockIn.h): the block's clock messages read, each at its frame; then the tempo and the place the
// clock gives for the block's start, as a host's (setHostClock). Off: the clock it gave let go once
void Engine::clockInBlock(const MidiEvent* midi, int numMidi, int n) {
    const bool on = clockInOn.load(std::memory_order_relaxed);
    if (on != clkInWas) { clkIn.reset(); clkInWas = on; if (!on) clearHostClock(); }
    if (on) {
        const double r = sr > 0 ? sr : 48000;
        for (int i = 0; i < numMidi; ++i) {
            const int st_ = midi[i].status;
            if (st_ == 0xF8 || st_ == 0xFA || st_ == 0xFB || st_ == 0xFC || st_ == 0xF2) clkIn.message(st_, midi[i].d1, midi[i].d2, double(clkInFrames + uint64_t(std::max(0, midi[i].offset))) / r);
        }
        const ClockIn::Clock c = clkIn.advance(double(clkInFrames) / r);
        if (c.valid) setHostClock(c.playing, c.bpm, c.pos);
        else clearHostClock();
    }
    clkInFrames += uint64_t(std::max(0, n));
}

void Engine::setHostTuning(const double* hz, const char* name) {
    hostTuned = hz != nullptr;
    if (!hostTuned) return;
    for (int k = 0; k < 128; ++k) hostTune[size_t(k)] = hz[k] > 0 ? float(69 + 12 * s88m::log2(hz[k] / 440)) : float(k);
    hostMicrotonal = microtonalIntervals(hostTune);
    if (!name || !*name) name = "MTS-ESP";
    std::strncpy(hostTuneName, name, sizeof hostTuneName - 1);
    hostTuneName[sizeof hostTuneName - 1] = 0;
}

bool Engine::microtonal(int t) const {
    if (t < 0 || t >= numTracks) return false;
    const Track& tr = cur->song.tracks[size_t(t)];
    return tr.retuned ? tr.microtonal : hostTuned && tr.mode != MODE_DRUMS && hostMicrotonal;
}

const float* Engine::keyTable(int t) const {
    if (t < 0 || t >= numTracks) return nullptr;
    const Track& tr = cur->song.tracks[size_t(t)];
    return tr.retuned ? tr.tune.data() : hostTuned && tr.mode != 3 ? hostTune.data() : nullptr;
}

int Engine::reg(int t, int note) const {
    if (t < 0 || t >= numTracks || cur->song.tracks[size_t(t)].oct == nullptr) return note;
    return std::clamp(int(std::lround(cur->song.tracks[size_t(t)].tuned(note))), 0, 127);
}

double Engine::keyPitch(int t, double n) const {
    const Track& tr = cur->song.tracks[size_t(t)];
    if (tr.retuned || !hostTuned || tr.mode == 3) return tr.tuned(n);
    const double c = std::clamp(n, 0.0, 127.0);
    const int a = std::min(126, int(c));
    return hostTune[size_t(a)] + (c - a) * (hostTune[size_t(a + 1)] - hostTune[size_t(a)]);
}

void Engine::turnKnobs() {
    const Song& S = cur->song;
    const tabletop::Unit* u = nullptr;
    for (int t = 0; t < S.nTracks; ++t) {
        const Track& tr = S.tracks[size_t(t)];
        if (tr.stands < 0) continue;
        const auto turn = [&](const Patch& p) {
            for (const Op& o : p.ops) if (o.netUse && o.netUse->now) {
                if (!u) for (int r = 0; r < S.nTracks && !u; ++r) for (const InsertSlot& q : S.tracks[size_t(r)].inserts) if (q.on && q.tabletop && procOf(q)) u = procOf(q)->tabletopUnit();
                o.netUse->turn(u ? u->knob(tr.stands) : 0.f);
            }
        };
        turn(tr.patch);
        for (const auto& d : tr.sounds) turn(d.patch);
    }
}
void Engine::renderSpan(int i0, int i1) {
    if (i0 == 0) turnKnobs();
    if (i1 <= i0 || notesOnly) return;
    for (int t = 0; t < cur->song.nTracks; ++t) picture[t].ready = false;
#ifndef S88_PORTABLE_SILVERFISH
    g_pcmBank = cur ? &cur->bank : nullptr;
    g_subTap = subTapBuf.empty() ? nullptr : subTapBuf.data();
    g_subTapStride = maxBlock;
    g_blockSample = i0;
#endif
    // CHIP (63.1): with tracks on the CONSOLE bus, every track's voices first, then the bus's one mixer, then each
    // track's DC blocker and converter (without, each track whole in turn, as ever)
    bool bus = false;
    bool anyHands = false;
    for (int t = 0; t < cur->song.nTracks; ++t) {
        const Track& tr = cur->song.tracks[size_t(t)];
        if (tr.console && tr.mode != MODE_AUDIO && !(tr.free && tr.freeKind == FREE_AUDIO)) bus = true;
        if (hands[t] != 0) anyHands = true;
    }
    const bool useParallel = parallelOn.load(std::memory_order_acquire) && graph.workerCount() > 0 && !bus && !anyHands && cur->song.nTracks > 1;
    auto runOneTrack = [&](int t, bool doTail) {
        const double tq = prof.now(); // (MEMORY's CPU: each track's voices)
        trackAny[t] = false;
        const Track& tr = cur->song.tracks[size_t(t)];
        // All synth voices share the allocator. Even an unheard note must
        // run its envelope and release its slots at the original sample.
        if (stemBuf && tr.skipStem && tr.mode == MODE_AUDIO) return;
        if (instrumentOf(t)) {
            trackAny[t] = true;
        } else if (tr.free && tr.freeKind == FREE_AUDIO) {
            if (playing) {
                float* L = &trackBuf[size_t(t * 2 * maxBlock)];
                float* R = L + maxBlock;
                const double s0 = ffSec0 + double(i0) / sr;
                const double s1 = ffSec0 + double(i1) / sr;
                const double b0 = warpOn ? warp.pos(warpX + i0) / 4.0 : (spanP0 + double(i0) / spanSps) / 4.0;
                const double b1 = warpOn ? warp.pos(warpX + i1) / 4.0 : (spanP0 + double(i1) / spanSps) / 4.0;
                freeForm.renderAudioTrack(cur->song, tr, L + i0, R + i0, i1 - i0, sr, s0, s1, b0, b1);
            }
        } else if (tr.mode == MODE_AUDIO) {
            renderClips(t, i0, i1);
            if (inL) {
                const float* input[] = {inL + i0, (inR ? inR : inL) + i0};
                float* left = trackBuf.data() + t * 2 * maxBlock + i0;
                const bool recording = ar.state != 0 && ar.track == t;
                applyDirectMonitor(input, 2, cur->song.io, t, playing && !recording, tr.arm || recording, left, left + maxBlock, i1 - i0, true);
            }
        } else if (!playing || trk[size_t(t)].nShp == 0) {
            renderTrackVoices(t, i0, i1, doTail);
        } else { // a shaped lane moves through its step: its value worked out each control block, from the step's place in time
            for (int i = i0; i < i1; i += eng::CTL) {
                shapeLanes(t, spanP0 + i / spanSps);
                renderTrackVoices(t, i, std::min(i1, i + eng::CTL), doTail);
            }
        }
        if (lends(t)) lendTrack(t, i0, i1);
        prof.acc.voices[t] += prof.now() - tq;
    };
    if (useParallel) {
        struct SpanCtx {
            Engine* eng;
            const Bank* bank;
            const float* subTap;
            int subTapStride;
            int blockSample;
            int i0;
            int i1;
            bool playing;
            double spanP0;
            double spanSps;
        } ctx { this, g_pcmBank, g_subTap, g_subTapStride, g_blockSample, i0, i1, playing, spanP0, spanSps };
        std::array<DagTask, numTracks> tasks {};
        int nTasks = 0;
        std::array<int, numTracks> serialTracks {};
        int nSerial = 0;
        if (anyLent) for (int t = 0; t < cur->song.nTracks; ++t) if (cur->song.tracks[size_t(t)].lent) serialTracks[size_t(nSerial++)] = t; // (before the racks that hear them)
        for (int t = 0; t < cur->song.nTracks; ++t) {
            const Track& tr = cur->song.tracks[size_t(t)];
            if (tr.lent) continue;
            if (stemBuf && tr.skipStem && tr.mode == MODE_AUDIO) continue;
            const bool hasMat = tr.patch.n9MatAny;
            // An older sound can still be driving the shared SINGER modulation source.
            bool sings = trackSings(tr, trk[size_t(t)].snd);
            for (int snd = 0; !sings && snd <= int(tr.sounds.size()) && !tr.sounds.empty(); ++snd)
                sings = trackSings(tr, snd);
            if (sings || stageVoices[t] || hasMat || tr.free || tr.mode == MODE_AUDIO || instrumentOf(t) || lends(t) || tr.hears) {
                serialTracks[size_t(nSerial++)] = t;
            } else {
                tasks[size_t(nTasks++)] = { [](void* p, int tIdx, int wIdx) {
                    auto* c = static_cast<SpanCtx*>(p);
                    g_pcmBank = c->bank;
                    g_subTap = c->subTap;
                    g_subTapStride = c->subTapStride;
                    g_blockSample = c->blockSample;
                    auto* prevVb = tlsVblocks;
                    auto* prevVo = tlsVoiceOut;
                    tlsVblocks = &c->eng->workerVblocks[size_t(std::clamp(wIdx, 0, kMaxDagWorkers))];
                    tlsVoiceOut = nullptr;
                    const double tq = c->eng->prof.now();
                    c->eng->trackAny[tIdx] = false;
                    if (!c->playing || c->eng->trk[size_t(tIdx)].nShp == 0) {
                        c->eng->renderTrackVoices(tIdx, c->i0, c->i1, true);
                    } else {
                        for (int i = c->i0; i < c->i1; i += eng::CTL) {
                            c->eng->shapeLanes(tIdx, c->spanP0 + i / c->spanSps);
                            c->eng->renderTrackVoices(tIdx, i, std::min(c->i1, i + eng::CTL), true);
                        }
                    }
                    c->eng->prof.acc.voices[tIdx] += c->eng->prof.now() - tq;
                    tlsVblocks = prevVb;
                    tlsVoiceOut = prevVo;
                }, &ctx, t };
            }
        }
        if (nTasks > 0) graph.dispatch(tasks.data(), nTasks);
        for (int s = 0; s < nSerial; ++s) runOneTrack(serialTracks[size_t(s)], true);
    } else {
        if (anyLent) for (int t = 0; t < cur->song.nTracks; ++t) if (cur->song.tracks[size_t(t)].lent) runOneTrack(t, true);
        for (int t = 0; t < cur->song.nTracks; ++t) if (!cur->song.tracks[size_t(t)].lent) runOneTrack(t, !bus || lends(t));
    }
    publishTract();
    if (!bus) return;
    consoleBus(i0, i1);
    for (int t = 0; t < cur->song.nTracks; ++t) {
        const Track& tr = cur->song.tracks[size_t(t)];
        if (tr.mode != MODE_AUDIO && !(tr.free && tr.freeKind == FREE_AUDIO) && !lends(t)) trackTail(t, i0, i1, trackAny[t] || busAny[t]);
    }
}

// CHIP (63.1): the CONSOLE bus. The tracks on it put their chip voices' DAC inputs in busP (the pulse DAC's) and busT
// (the triangle-noise DAC's, weighted); summed, through the console's two non-linear DACs, and each track given the
// part of each DAC's output its input made: a loud chord on one track squeezes the others, the noise ducks the
// triangle across tracks, and each track still has its own strip. Then each track's own 20 Hz high-pass, as a voice's
void Engine::consoleBus(int i0, int i1) {
    const Song& S = cur->song;
    const float k = float(1 - 2 * PI * 20 / sr);
    for (int t = 0; t < numTracks; ++t) busAny[t] = false;
    for (int i = i0; i < i1; ++i) {
        float P = 0, T = 0;
        for (int t = 0; t < S.nTracks; ++t) if (S.tracks[size_t(t)].console) { P += busP[size_t(t * maxBlock + i)]; T += busT[size_t(t * maxBlock + i)]; }
        const float gp = P > 0 ? consolePulse(P) / P : 0.f, gt = T > 0 ? consoleTnd(T) / T : 0.f;
        for (int t = 0; t < S.nTracks; ++t) {
            if (!S.tracks[size_t(t)].console || S.tracks[size_t(t)].mode == MODE_AUDIO) continue;
            float& p = busP[size_t(t * maxBlock + i)];
            float& q = busT[size_t(t * maxBlock + i)];
            const float y = (p * gp + q * gt) * 13.39f * 0.3f; // (as a voice's console mix, at its VCA's 0.3)
            p = q = 0;
            float* d = busDc[t];
            const float hp = y - d[0] + d[1] * k;
            d[0] = y;
            d[1] = std::fabs(hp) < 1e-20f ? 0.f : hp;
            if (d[1] != 0 || y != 0) busAny[t] = true;
            float* L = &trackBuf[size_t(t * 2 * maxBlock)];
            L[i] += d[1];
            L[i + maxBlock] += d[1];
        }
    }
}

// A NaN or an infinity stays in every filter and delay line it reaches, and the host plays it as silence: the sound gone
// until a reload (Paul, 2026-12-12: "the audio cuts out and I have to reload"). So it is caught where it is made: after a
// track's voices, after its inserts and EQ, after a bus's, after each send's program, and in the mix before the master.
// What made it is cleared and that block of it is silent; everything else plays on. Counted in the status (healed)
namespace {
inline bool bad(const float* x, int n) { // (x * 0 is 0, or NaN: four sums side by side)
    float a[4] = {};
    int i = 0;
    for (; i + 4 <= n; i += 4) for (int q = 0; q < 4; ++q) a[q] += x[i + q] * 0.f;
    for (; i < n; ++i) a[0] += x[i] * 0.f;
    return !((a[0] + a[1]) + (a[2] + a[3]) == 0.f);
}
inline bool caught(float* L, float* R, int n) {
    if (!bad(L, n) && !bad(R, n)) return false;
    std::fill_n(L, n, 0.f); std::fill_n(R, n, 0.f);
    return true;
}
} // namespace

void Engine::healVoices(int t) { // the track's voices and what follows them, stopped and clean
    TrackRt& rt = trk[size_t(t)];
    for (auto& v : voices) if (v.t == t) v.stop();
    for (auto& v : ghosts) if (v.t == t) v.stop();
    rt.organ.clear();
    if (rt.board) rt.board->silence();
    if (rt.piano) rt.piano->reset();
    rt.stringBody = {};
    rt.performer = {};
    for (auto& l : rt.laid) l.clear();
    rt.dcX[0] = rt.dcX[1] = rt.dcY[0] = rt.dcY[1] = rt.cut[0] = rt.cut[1] = 0;
    convs[t].reset();
    if (RackOuts* a = rackOuts[t].get()) a->silence();
    for (int p = 0; p < padsMade(t); ++p) { padEq(t, p).reset(); padStrip(t, p).reset(); }
    resetPads(t);
    ++st.healed;
}

// a rack's AUX OUTs (RackOuts.h), from the track's voices into their buses: the patch's own gain, the wait that puts each
// in time with what else its bus has (PDC), and the track's mute and solo. A bus's solo keeps what goes into it
void Engine::mixAux(int t, const float* color, int n) {
    RackOuts* a = rackOuts[t].get();
    if (a == nullptr) return;
    const Song& S = cur->song;
    const Track& tr = S.tracks[size_t(t)];
    const TrackRt& rt = trk[size_t(t)];
    const float to = float(s88m::pow(10.0, double(tr.sound(tr.soundOk(rt.snd)).gain) / 20)), from = a->gain < 0 ? to : a->gain, step = (to - from) / float(n);
    a->gain = to;
    const float none[numBuses] = {};
    float* const nowhere_[numBuses] = {};
    for (int p = 0; p < auxOuts; ++p) {
        float *L = a->side(p, 0, maxBlock), *R = L + maxBlock;
        const bool on = ((auxRoute[t] >> p) & 1) != 0;
        if (on && (from != 1 || to != 1)) for (int i = 0; i < n; ++i) { const float g = from + step * float(i + 1); L[i] *= g; R[i] *= g; }
        if (pdc.on) if (PdcLine* l = pdcAux[t][p].get()) l->run(L, R, n, pdc.auxComp[t][p]);
        if (!on) { a->strip[p].reset(); for (float& v : a->dc[p]) v = 0; continue; }
        const int og = auxBus(t, p);
        if (og == 0) continue;
        bool muted = rt.muteHold >= 0 ? rt.muteHold != 0 : tr.mute != 0;
        if (anySolo && !tr.solo && !soloLeads[og]) muted = true;
        float* out = busIn(og - 1);
        a->strip[p].process(L, R, 100, 0, muted, none, out, out + maxBlock, nowhere_, nowhere_, nullptr, nullptr, n, sr, 0, color);
    }
}

void Engine::mixOps(int t, const float* color, int n) {
    const Song& S = cur->song;
    const Track& tr = S.tracks[size_t(t)];
    const TrackRt& rt = trk[size_t(t)];
    const float none[numBuses] = {};
    float* const nowhere_[numBuses] = {};
    OpOuts& own = *opOuts[t].get(); // (deskMasks: opRoute only for one that has them)
    for (int g = 0; opRoute[t] >> g && g < S.nBuses; ++g) {
        if (!((opRoute[t] >> g) & 1)) continue;
        float *L = opSide(t, g), *R = L + maxBlock, *out = busIn(g);
        if (pdc.on) if (PdcLine* l = pdcOp[t][g].get()) l->run(L, R, n, pdc.comp ? std::max(0, pdc.wants[g + 1] - tr.netLate) : 0);
        bool muted = rt.muteHold >= 0 ? rt.muteHold != 0 : tr.mute != 0;
        if (anySolo && !tr.solo && !soloLeads[g + 1]) muted = true;
        own.strip[g].process(L, R, 100, 0, muted, none, out, out + maxBlock, nowhere_, nowhere_, nullptr, nullptr, n, sr, 0, color);
    }
}

// ---- whole tracks in a rack (docs/RACKS.md, Whole instruments). One the rack patches is lent to it: the rack's TRACK unit
// (UnitTrack.cpp) hears it in the span it is played in, its pads through their strips. What joins a track is added to it before
// its inserts, so the rack and what stands in it whole go through one strip
const float* Engine::Near::sound(int track, int pad, int side) const {
    const Song& S = e.cur->song;
    if (track < 0 || track >= S.nTracks || !S.tracks[size_t(track)].lent) return e.silence.data();
    if (pad < 0) return &e.trackBuf[size_t((track * 2 + side) * e.maxBlock)];
    return pad < e.padsMade(track) && ((e.padSplit[track] & S.tracks[size_t(track)].lentPads) >> pad) & 1 ? e.padOut(track, pad) + side * e.maxBlock : e.silence.data();
}
void Engine::Near::strike(int track, int pad, int at, bool down) {
    if (track < 0 || track >= e.cur->song.nTracks || e.numLive + (down ? 2 : 1) > maxLive) return;
    e.pushLive(e.sampleClock + uint64_t(at), down ? ev::ON : ev::OFF, track, pad, down ? 100 : 64, NOTE_POSTED);
}
void Engine::Near::held(int track, uint64_t* keys) const {
    if (track < 0 || track >= e.cur->song.nTracks) return;
    for (int i = 0; i < numVoices; ++i) { const Voice& v = e.voices[size_t(track * numVoices + i)]; if (v.on && v.held && v.note >= 0 && v.note < 128) keys[v.note >> 6] |= 1ull << (v.note & 63); }
}
SongGrid Engine::gridOf(const Track* tr) const {
    const Song& S = cur->song;
    SongGrid g; g.swing = S.swing; g.swingDiv = S.swingDiv; g.bar = S.bar; g.shuffle = tr != nullptr ? tr->shuffle : 0;
    if (!playing) return g;
    if (mode == 1) { g.start = double(S.loop[0]) * 16; g.length = double(S.loop[1] - S.loop[0]) * 16; }
    else g.from = double(sceneOrigin) * 16; // (a scene that goes round counts on: lanes of unlike length turn against one another)
    return g;
}
// Removed slots no longer have a song index or a modulation destination.
static void fadeRemoved(const InsertRow& row,int k,float* l,float* r,int n,const Clock& clk) {
    for(const auto& [at,place]:row.leaving) if(std::min(at,row.size())==k) {
        if(auto p=place->proc.get(); p && p->fading()) p->process(InsertSlot{},l,r,n,clk,0);
    }
}
void Engine::lendTrack(int t, int i0, int i1) {
    const Track& tr = cur->song.tracks[size_t(t)];
    if (tr.mode != MODE_DRUMS || !padSplit[t]) return;
    const int n = i1 - i0;
    float *L = &trackBuf[size_t(t * 2 * maxBlock + i0)], *R = L + maxBlock, *own = &keyScratch[size_t(t * 2 * maxBlock)];
    float *sl[numBuses], *sr2[numBuses];
    sendsAt(sl, sr2, i0);
    Clock clk;
    clk.inc16 = 1 / s16(); clk.pos16 = playing ? spanP0 + i0 / spanSps : free16 + i0 * clk.inc16; clk.bpm = bpmSong; clk.sr = sr; clk.running = playing;
    clk.grid = gridOf(&tr);
    const bool off = shut(t);
    const std::vector<Patch>& kit = tr.kitOf(trk[size_t(t)].snd);
    for (int p = 0; p < padsMade(t); ++p) {
        if (!((padSplit[t] >> p) & 1) || p >= int(kit.size())) { padStrip(t, p).reset(); continue; }
        const PadStrip& ps = kit[size_t(p)].strip;
        float *pL = padOut(t, p) + i0, *pR = pL + maxBlock;
        clk.grid.late = 0;
        GridBlock routing(ps.inserts,pL,pR,n,clk,clk.grid.late,[&](const InsertSlot& s) {
            return padRuns(t,s) ? insertLatency(s,cur->song,sr) : 0;
        });
        for (;;) {
            const int k=routing.next(clk.grid.late);
            fadeRemoved(ps.inserts,k,pL,pR,n,clk);
            if(k==ps.inserts.size()) break;
            if (!routing.run(k)) continue;
            if (const InsertSlot& s = ps.inserts[size_t(k)]; padRuns(t, s)) {
                const int l = insertLatency(s, cur->song, sr);
                procOf(s)->routed(insertDry.data(), l, s, pL, pR, n, clk, padDice(t, p, k), nullptr, routing.key);
                clk.grid.late += l;
            } else if(auto ip=procOf(s); ip && ip->fading()) {
                ip->process(InsertSlot{},pL,pR,n,clk,0);
            }
        }
        padEq(t, p).process(ps.eq, pL, pR, n);
        float v[5] = { ps.level, ps.pan, ps.sends[0], ps.sends[1], ps.sends[2] };
        if (tr.genT) for (int q = 0; q < 5; ++q) v[q] = trackMoved(t, padStripDest(p) + q, v[q]);
        float sends[numBuses] = {};
        for (int k = 0; k < cur->song.nBuses && !off; ++k) if (lets(trackThru[t], k + 1)) sends[k] = clampf(k < 3 ? v[2 + k] : ps.sends[k], 0, 100) / 100;
        const bool alone = (tr.lentPads >> p) & 1; // (it has a cord of its own, and is not in the rest)
        if (alone) std::fill_n(own, 2 * maxBlock, 0.f);
        padStrip(t, p).process(pL, pR, v[0], v[1], false, sends, alone ? own : L, alone ? own + maxBlock : R, sl, sr2, nullptr, nullptr, n, sr, ps.sendPre);
        padPeaks[t][p] = std::max(padPeaks[t][p], padStrip(t, p).peak);
        if (alone) { std::copy_n(own, n, pL); std::copy_n(own + maxBlock, n, pR); }
    }
}
void Engine::joinTracks(int n) {
    const Song& S = cur->song;
    for (int t = 0; t < S.nTracks; ++t) {
        const Track& tr = S.tracks[size_t(t)];
        if (!tr.lent && tr.joins < 0) continue;
        float* from = &trackBuf[size_t(t * 2 * maxBlock)];
        if (!tr.lent) for (int c = 0; c < 2; ++c) { float* to = &trackBuf[size_t((tr.joins * 2 + c) * maxBlock)]; for (int i = 0; i < n; ++i) to[i] += from[c * maxBlock + i]; }
        std::fill_n(from, 2 * maxBlock, 0.f);
    }
}
bool Engine::shut(int t) const {
    const Song& S = cur->song;
    const Track& tr = S.tracks[size_t(t)];
    const TrackRt& rt = trk[size_t(t)];
    if (hands[t] != 0) { // (PLAYS INTO: each hand's MUTE and SOLO are its notes'; the strip is shut when no hand plays)
        for (int h = 0; h < S.nTracks; ++h) if (((hands[t] >> h) & 1) && !handMuted(h)) return false;
        return true;
    }
    return (rt.muteHold >= 0 ? rt.muteHold != 0 : tr.mute != 0) || (anySolo && !trackThru[t] && !trackLeads[t]);
}
void Engine::soloPlan() {
    const Song& S = cur->song;
    anySolo = false;
    for (int t = 0; t < S.nTracks; ++t) anySolo = anySolo || S.tracks[size_t(t)].solo;
    for (int g = 0; g < S.nBuses; ++g) anySolo = anySolo || S.buses[size_t(g)].solo;
    std::fill_n(soloPath, busPlaces, false); std::fill_n(soloLeads, busPlaces, false); std::fill_n(busThru, numBuses, false);
    std::fill_n(trackThru, numTracks, false); std::fill_n(trackLeads, numTracks, false);
    room = -1;
    bool played = false;
    for (int t = 0; t < S.nTracks; ++t) played = played || S.tracks[size_t(t)].stands >= 0;
    for (int t = 0; played && t < S.nTracks && room < 0; ++t) for (const InsertSlot& q : S.tracks[size_t(t)].inserts) if (q.on && q.tabletop) room = t;
    if (!anySolo) return;
    const auto any = [&](uint32_t sends, const bool* of) { for (int k = 0; k < S.nBuses; ++k) if (((sends >> k) & 1) && of[k + 1]) return true; return false; };
    for (int at = S.nBuses - 1; at >= 0; --at) { // (what plays into one soloed, and what leads to it)
        const int b = S.busOrder[at], o = S.outOfBus(b);
        const bool own = S.buses[size_t(b)].solo != 0;
        soloPath[b + 1] = own || soloPath[o];
        soloLeads[b + 1] = own || soloLeads[o] || any(S.sendsOf(b), soloLeads);
        busThru[b] = soloPath[b + 1];
    }
    const auto open = [&](uint32_t sends, int out) { if (out > 0) busThru[out - 1] = true; for (int k = 0; k < S.nBuses; ++k) if ((sends >> k) & 1) busThru[k] = true; };
    for (int t = 0; t < S.nTracks; ++t) {
        const Track& tr = S.tracks[size_t(t)];
        const int o = S.outOf(tr);
        bool own = tr.solo != 0;
        for (int h = 0; h < S.nTracks && !own; ++h) own = ((hands[t] >> h) & 1) && S.tracks[size_t(h)].solo; // (one of those that play into it)
        const uint32_t sends = S.sendsOf(tr);
        trackThru[t] = own || soloPath[o];
        trackLeads[t] = soloLeads[o] || any(sends, soloLeads);
        if (tr.mode == MODE_DRUMS && !trackLeads[t]) for (const Patch& p : tr.kitOf(trk[size_t(t)].snd)) for (int k = 0; k < S.nBuses; ++k) trackLeads[t] = trackLeads[t] || (p.strip.sends[k] > 0 && soloLeads[k + 1]);
        // (a player heard alone is heard by the room too; and what plays in a room that is, leads to it)
        if (t == room) for (int p = 0; p < S.nTracks; ++p) trackThru[t] = trackThru[t] || (S.tracks[size_t(p)].stands >= 0 && S.tracks[size_t(p)].solo);
        if (room >= 0 && tr.stands >= 0 && t != room) trackLeads[t] = trackLeads[t] || S.tracks[size_t(room)].solo || soloLeads[S.outOf(S.tracks[size_t(room)])] || any(S.sendsOf(S.tracks[size_t(room)]), soloLeads);
        if (!trackThru[t]) continue;
        open(sends, o);
        if (own) for (int g = 0; g < S.nBuses; ++g) if ((opRoute[t] >> g) & 1) busThru[g] = true;
        if (own) for (int p = 0; p < auxOuts; ++p) if (const int g = auxBus(t, p); g > 0) busThru[g - 1] = true;
        if (tr.mode == MODE_DRUMS) for (const Patch& p : tr.kitOf(trk[size_t(t)].snd)) for (int k = 0; k < S.nBuses; ++k) if (p.strip.sends[k] > 0) busThru[k] = true;
    }
    for (int at = 0; at < S.nBuses; ++at) if (const int b = S.busOrder[at]; busThru[b]) open(S.sendsOf(b), S.outOfBus(b));
}
Engine::Aim Engine::aim(int from, int out, float* mainL, float* mainR) {
    Aim a;
    const BusLates* q = pdc.on ? busLates.get() : nullptr;
    const auto late = [&](int to, bool sent) -> float* { const BusLate* l = q != nullptr && to != from ? q->find(from, to, sent) : nullptr; return l != nullptr ? const_cast<float*>(l->buf.data()) : nullptr; };
    if (float* w = late(out, false)) { a.l = w; a.r = w + maxBlock; }
    else if (out > 0) { a.l = busIn(out - 1); a.r = a.l + maxBlock; }
    else { a.l = mainL; a.r = mainR; }
    sendsAt(a.sl, a.sr);
    if (q != nullptr) for (int k = 0; k < numBuses; ++k) if (a.sl[k] != nullptr) if (float* w = late(k + 1, true)) { a.sl[k] = w; a.sr[k] = w + maxBlock; }
    return a;
}
void Engine::arrive(int place, float* l, float* r, float* sentL, float* sentR, int n) {
    BusLates* q = pdc.on ? busLates.get() : nullptr;
    if (q == nullptr) return;
    for (auto& w : q->all) {
        if (w->to != place) continue;
        float *wl = w->buf.data(), *wr = wl + maxBlock, *to = w->sent ? sentL : l, *to2 = w->sent ? sentR : r;
        w->line.run(wl, wr, n, pdc.wants[place] - pdc.wants[w->from]);
        if (to != nullptr) for (int i = 0; i < n; ++i) { to[i] += wl[i]; to2[i] += wr[i]; }
        std::fill_n(wl, n, 0.f); std::fill_n(wr, n, 0.f);
    }
}
float Engine::trackMoved(int t, int d, float own) const {
    const TrackRt& rt = trk[size_t(t)];
    if (d <= 0 || !cur->song.tracks[size_t(t)].genT) return own;
    if (!rt.hasDest(d)) return own;
    const DestDef& D = destAt(d);
    const float ln = rt.laneOf(d);
    return clampf(destMove(D, ln >= 0 ? destFromLane(D, ln) : own, rt.glided(d)), D.lo, D.hi);
}

// the chord of a place of the song, for what asks for another than the block's own (FxCtx::chordAt)
uint16_t Engine::fourthChord(const void* engine, double pos16, int& root) {
    const Engine& e = *static_cast<const Engine*>(engine);
    const Song& S = e.cur->song;
    long sceneBar = 0;
    const int scene = S.scenes.empty() ? -1 : e.sceneFor(e.songBar(pos16), sceneBar);
    if (scene < 0) return 0;
    const Chord ch = chordAt(S, scene, double(sceneBar) * 4 + std::fmod(pos16, 16.0) / 4); // (by the step, as a locked track's notes are: ui/os/doc/lock.js)
    if (ch.n <= 0) return 0;
    const auto half = [&](int k) { return S.oct != nullptr ? S.oct->half(k) : ((k % 12) + 12) % 12; };
    const int from = S.oct ? S.oct->home(ch.root) : ch.root;
    uint16_t all = 0;
    for (int q = 0; q < ch.n; ++q) all = uint16_t(all | 1u << half(from + ch.tones[q]));
    root = half(from);
    return all;
}

void Engine::fourthAhead(const Due* events, int nd, int nFf, double p0, int n) {
    const Song& S = cur->song;
    std::fill(rod, rod + numTracks, 0.f);
    float first = 0; // (a control of a track with no Fourth Hand of its own goes by the first of the song)
    uint64_t own = 0;
    int asked = 0;
    ++fourthRound;
    for (int t = 0; t < S.nTracks; ++t) for (const InsertSlot& s : S.tracks[size_t(t)].inserts) {
        if (!s.fourth || !s.on) continue; // (muted, it goes on: what it plays has strips of their own)
        InsertProc* proc = procOf(s);
        fourth::Unit* unit = proc ? proc->fourthHand() : nullptr;
        if (!unit) continue;
        Clock clk;
        clk.inc16 = 1 / s16(); clk.pos16 = playing ? p0 : clock16(); clk.bpm = bpmSong; clk.sr = sr; clk.running = playing;
        StruckNotes keys;
        FxCtx c;
        for (int k = 0; k < nd; ++k) {
            if (events[k].t != t || events[k].layer >= 0 || events[k].note >= 12) continue;
            const int type = events[k].type & 7;
            if (type == ev::ON) { keys.add(events[k].off, events[k].note, false); c.lowest = -1; }
            else if (type == ev::OFF) c.lowest = fourth::Unit::LET;
        }
        // (and one played by hand or by a clip in this block: else what stands at its first sample would be missed)
        const auto struck = [&](int in, int note, bool on) {
            if (in >= n || note >= 12) return;
            if (on) { keys.add(std::max(0, in), note, false); c.lowest = -1; }
            else c.lowest = fourth::Unit::LET;
        };
        for (int k = 0; k < numLive; ++k)
            if (liveQ[k].t == t && liveQ[k].at < sampleClock + uint64_t(n) && (liveQ[k].type == ev::ON || liveQ[k].type == ev::OFF))
                struck(int(std::max(liveQ[k].at, sampleClock) - sampleClock), liveQ[k].note, liveQ[k].type == ev::ON);
        for (int k = 0; k < nFf; ++k)
            if (ffMidiBuf[size_t(k)].track == t && ffMidiBuf[size_t(k)].kind <= FreeMidiEvent::NoteOff)
                struck(ffMidiBuf[size_t(k)].offset, ffMidiBuf[size_t(k)].note, ffMidiBuf[size_t(k)].kind == FreeMidiEvent::NoteOn);
        for (int k = 0; k < numVoices && !c.held; ++k) { // (pressed before this block began)
            const Voice& v = voices[size_t(t * numVoices + k)];
            c.held = v.on && v.held && v.fadeStep <= 0 && v.note < 12;
        }
        // Clockwork replaces the score's held crank key with host play.
        if (strikeOut && playing) { c.held = true; c.lowest = 0; }
        c.struck = &keys;
        c.pos16 = clk.pos16; c.inc16 = clk.inc16; c.bpm = clk.bpm; c.running = playing;
        c.keyPc = ((S.key % 12) + 12) % 12;
        c.scale = pack::scaleMask(S.steps);
        c.chordAt = fourthChord;
        c.chordOf = this;
        c.tune = S.retuned ? S.tune.data() : hostTuned ? hostTune.data() : nullptr;
        fourth::Unit::Note note[fourth::Unit::NOTES];
        const int notes = unit->ahead(*s.fourth, n, clk, c, note);
        for (Posted& q : posted) if (q.whose == unit) q.round = fourthRound;
        for (int k = 0; k < notes && asked < int(std::size(postAsk)); ++k) {
            const auto& q = note[k];
            if (q.to >= 0 && q.to != t && (q.to < S.nTracks || !q.vel)) {
                // (a kit has its pads from key 36 on, as a keyboard has them)
                const int key = q.to < S.nTracks && S.tracks[size_t(q.to)].mode == MODE_DRUMS ? S.tracks[size_t(q.to)].padOfKey(q.note) : q.note;
                postAsk[asked] = { unit, q.in, asked, int16_t(q.to), uint8_t(key), uint8_t(q.vel) };
                ++asked;
            }
        }
        if (s.fourth->works.rod.arbor >= 0) {
            if (!own) first = unit->rod();
            if (!(own >> t & 1)) rod[t] = unit->rod();
            own |= uint64_t(1) << t;
        }
    }
    for (int t = 0; t < numTracks; ++t) if (!(own >> t & 1)) rod[t] = first;
    // Several machines, or two parts of one, may hold the same key of a track. It goes up with the last of them
    const auto let = [&](Posted& q, int in) {
        if (q.whose == nullptr) return;
        bool others = false;
        for (const Posted& o : posted) others |= &o != &q && o.whose != nullptr && o.to == q.to && o.note == q.note;
        if (!others && q.to < S.nTracks) {
            if (numLive >= maxLive) { q.round = 0; return; } // (no room: in the next block)
            pushLive(sampleClock + uint64_t(in), ev::OFF, q.to, q.note, 64, NOTE_POSTED);
        }
        q.whose = nullptr;
    };
    for (Posted& q : posted) if (q.round != fourthRound) let(q, 0); // (its machine is gone, or is off)
    std::sort(postAsk, postAsk + asked, [](const PostAsk& a, const PostAsk& b) { return a.in != b.in ? a.in < b.in : a.turn < b.turn; });
    for (int k = 0; k < asked; ++k) {
        const PostAsk& a = postAsk[k];
        if (!a.vel) {
            for (Posted& q : posted) if (q.whose == a.whose && q.to == a.to && q.note == a.note) { let(q, a.in); break; }
            continue;
        }
        Posted* free = nullptr;
        for (Posted& q : posted) if (q.whose == nullptr) { free = &q; break; }
        if (free == nullptr || numLive + 3 > maxLive) continue;
        // (one that another machine holds comes up too, and goes down again)
        for (const Posted& q : posted) if (q.whose != nullptr && q.to == a.to && q.note == a.note) { pushLive(sampleClock + uint64_t(a.in), ev::OFF, a.to, a.note, 64, NOTE_POSTED); break; }
        *free = { a.whose, fourthRound, a.to, a.note };
        pushLive(sampleClock + uint64_t(a.in), ev::ON, a.to, a.note, a.vel, NOTE_POSTED);
    }
}

// Engine::prepare has built the table. Compare literal names in place so
// even the first block needs no temporary string storage.
static int mixDest(const char* name) {
    const auto& table = dests();
    for (size_t i = 0; i < table.size(); ++i)
        if (table[i].id == name) return int(i);
    return -1;
}

void Engine::beginStage(int n) {
    const Song& S = cur->song;
    float set[5];
    for (int k = 0; k < 5; ++k) {
        const float own = S.stage.value(k);
        set[k] = own;
        for (int t = 0; t < S.nTracks; ++t) if (S.tracks[size_t(t)].stageMoves)
            set[k] += trackMoved(t, stageDest(1 + k), own) - own;
        set[k] = clampf(set[k], 0, 100);
    }
    stageRoom->begin(set, n, S.stage.aspect);
}

void Engine::mix(float* mainL, float* mainR, float* const* trackOuts, int n) {
    const Song& S = cur->song;
    for (int t = 0; t < S.nTracks; ++t) {
        float* bL = &trackBuf[size_t(t * 2 * maxBlock)];
        if (poison == t) { bL[0] = std::numeric_limits<float>::quiet_NaN(); poison = -1; } // (tests: testPoison)
        bool hit = caught(bL, bL + maxBlock, n);
        for (int p = 0; padSplit[t] >> p; ++p)
            if ((padSplit[t] >> p) & 1) hit = caught(padOut(t, p), padOut(t, p) + maxBlock, n) || hit;
        if (auxRoute[t]) { // (a rack's AUX OUTs)
            RackOuts& a = *rackOuts[t].get();
            for (int p = 0; p < auxOuts; ++p) if ((auxRoute[t] >> p) & 1) hit = caught(a.side(p, 0, maxBlock), a.side(p, 1, maxBlock), n) || hit;
        }
        for (int g = 0; opRoute[t] >> g; ++g) if ((opRoute[t] >> g) & 1) hit = caught(opSide(t, g), opSide(t, g) + maxBlock, n) || hit;
        if (hit) healVoices(t);
    }
    if (anyLent) joinTracks(n);
    Clock clk;
    clk.inc16 = 1 / s16();
    clk.pos16 = clock16() - n * clk.inc16; // the clock has moved on to the block's end
    clk.bpm = bpmSong;
    clk.sr = sr;
    clk.running = playing;
    clk.grid = gridOf(nullptr);
    if (tapBank.active()) tapBank.setClock(clk.pos16, clk.inc16);
    const float* color = consoleRamp.render(consoleControl.data(), n, S.mix.consoleOn ? S.mix.consoleDrive : 0.f, sr);
    std::fill_n(mainL, n, 0.f);
    std::fill_n(mainR, n, 0.f);
    float* sl[numBuses];
    float* sr2[numBuses];
    sendsAt(sl, sr2);
    // ---- MXA-88 hook: every track's insert, then its trim (Mix.cpp), then the strips
    float* aL[numTracks];
    float* aR[numTracks];
    float aGain[numTracks], aDrive[numTracks], aRes[numTracks];
    bool aMuted[numTracks];
    // everything modulatable: the track destinations' routes (their sum from the track's most recent voice), glided
    // through two 5 ms lags a block, and tmove: a track destination's value from its own (or a lane's) and the routes
    {
        const float g = float(1 - s88m::exp(-double(n) / (0.005 * sr)));
        for (int t = 0; t < S.nTracks; ++t) {
            if (!S.tracks[size_t(t)].genT) continue;
            TrackRt& rt = trk[size_t(t)];
            const auto glide = [g](std::vector<float>& tx, std::vector<float>& txM, std::vector<float>& txN) {
                for (size_t d = 0; d < tx.size(); ++d) {
                    if (tx[d] == 0 && txN[d] == 0 && txM[d] == 0) continue;
                    txM[d] += (tx[d] - txM[d]) * g;
                    txN[d] += (txM[d] - txN[d]) * g;
                    if (std::fabs(txN[d] - tx[d]) < 1e-6f && std::fabs(txM[d] - tx[d]) < 1e-6f) txM[d] = txN[d] = tx[d];
                }
            };
            glide(rt.tx, rt.txM, rt.txN);
            if (TrackRt::Moves* m = rt.more.get()) glide(m->tx, m->txM, m->txN);
        }
    }
    auto tmove = [&](int t, int d, float own) { return trackMoved(t, d, own); };
    static const int dLevel = mixDest("LEVEL"), dPan = mixDest("PAN"), dEq = mixDest("EQ LOW");
    static const int dWidth = mixDest("TRACK WIDTH");
    static const int dPlace = mixDest("TRACK AZIMUTH"); // (then ELEVATION, DISTANCE: section 67)
    // ---- THE STAGE (Stage.h): its settings as they are this block, moved by any track; and who stands on it, where
    StageRoom* const stage = S.stage.here ? stageRoom.get() : nullptr;
    const bool stageOn = stage != nullptr && S.stage.on;
    const double stageBeats = playing ? clk.pos16 * 0.25 : stageSec * S.bpm / 60.0;
    const double stageNowSec = stageSec;
    if (stage != nullptr) {
        stageSec += double(n) / sr;
        if (!earlyStage) beginStage(n);
    }
    float* const roomL = stage != nullptr ? stage->in.data() : nullptr;
    float* const roomR = stage != nullptr ? roomL + maxBlock : nullptr;
    // a track's PAN as it is this block: its balance, or its left-right on the stage
    const auto panOf = [&](int t) {
        const Track& tr = S.tracks[size_t(t)];
        const float ln = trk[size_t(t)].lane[LD_PAN];
        return tmove(t, dPan, ln >= 0 ? ln / 127 * 200 - 100 + tr.pan - tr.basePan : tr.pan);
    };
    const auto depthOf = [&](int t) { const float d = S.tracks[size_t(t)].depth; return d < 0 ? d : tmove(t, stageDest(0), d); };
    // the drums of a kit that stand apart: the kit's own place is then where the rest of them are
    const auto kitApart = [&](int t) {
        const Track& tr = S.tracks[size_t(t)];
        if (stage == nullptr || tr.mode != MODE_DRUMS || !stagePads[t] || lends(t) || S.outOf(tr) != S.stage.bus) return false;
        for (const Patch& p : tr.kitOf(trk[size_t(t)].snd)) if (p.strip.depth >= 0) return true;
        return false;
    };
    float* const feed = keyScratch.data(); // (a strip's own to the room, one at a time)
    // ---- the MXA-88 desk (section 35): the keys, taken before anything moves the tracks: a keyed track's voices (its
    // split pads with them), a keyed pad's (a split one's from its own buffer; the rest were caught as they played)
    for (int t = 0; t < S.nTracks; ++t) {
        float* bL = &trackBuf[size_t(t * 2 * maxBlock)];
        for (int p = 0; (padKeyMask[t] & padSplit[t]) >> p; ++p)
            if (((padKeyMask[t] & padSplit[t]) >> p) & 1) {
                const float* pL = padOut(t, p);
                float* k = padKey(t, p);
                for (int i = 0; i < n; ++i) k[i] = (pL[i] + pL[i + maxBlock]) * 0.5f;
            }
        if (!((trackKeyMask >> t) & 1)) continue;
        float* k = &keyBuf[size_t(t * maxBlock)];
        for (int i = 0; i < n; ++i) k[i] = (bL[i] + bL[i + maxBlock]) * 0.5f;
        for (int p = 0; !lends(t) && padSplit[t] >> p; ++p) // (one that lends its sound has them in it already)
            if ((padSplit[t] >> p) & 1) { const float* pL = padOut(t, p); for (int i = 0; i < n; ++i) k[i] += (pL[i] + pL[i + maxBlock]) * 0.5f; }
        if (auxRoute[t]) for (int p = 0; p < auxOuts; ++p) // (and a rack's AUX OUTs with them: the KEY is the whole track)
            if ((auxRoute[t] >> p) & 1) { const float *pL = rackOuts[t].get()->side(p, 0, maxBlock), *pR = pL + maxBlock; for (int i = 0; i < n; ++i) k[i] += (pL[i] + pR[i]) * 0.5f; }
    }
    // the key a slot listens to (nullptr: the track itself, as ever); its own signal when it only high-passes it
    // ---- PDC (section 69): a KEY is the voices as they are, before any insert; the slot that hears it is as late as
    // the inserts before it make its input (kd), so its KEY goes through that delay too (its slot's line, kl)
    auto keyLate = [&](const float* k, Part<PdcLine>* kl, int kd, int half) -> const float* {
        PdcLine* l = pdc.on && kl != nullptr ? kl->get() : nullptr;
        if (l == nullptr) return k;
        float* d = &pdcKeyBuf[size_t(half * maxBlock)];
        std::copy_n(k, n, d);
        l->run(d, nullptr, n, kd);
        return d;
    };
    const auto quiet = [&](int t) { return shut(t); }; // (muted, or left out by a solo)
    auto keyOf = [&](const InsertSlot& s, const float* L, const float* R, Part<PdcLine>* kl = nullptr, int kd = 0) -> const float* {
        if (!insertKeyed(s.type)) return nullptr;
        int kt, kp;
        if (keyTap(s, kt, kp) && s.type == INS_FREQLAB && kp < 0 && quiet(kt) && trackSings(S.tracks[size_t(kt)], trk[size_t(kt)].snd)) return silence.data(); // (room is made for a voice that is heard)
        if (keyTap(s, kt, kp)) return keyLate(keyTapBuf(kt, kp), kl, std::max(0, kd - S.tracks[size_t(kt)].netLate), 0);
        if (s.keyHp <= 0) return nullptr;
        for (int i = 0; i < n; ++i) ownKey[size_t(i)] = (L[i] + R[i]) * 0.5f;
        return ownKey.data();
    };
    // a USER program's second input: its tap (T: the track it is on, which it does not hear so)
    const auto sideOf = [&](const InsertSlot& s, Part<PdcLine>* kl, int kd, int t = -1) -> const float* {
        int kt, kp;
        return s.type == INS_USER && keyTap(s, kt, kp) && kt != t ? keyLate(keyTapBuf(kt, kp), kl, std::max(0, kd - S.tracks[size_t(kt)].netLate), 1) : nullptr;
    };
    // ---- the DSP-88's budget (22.8): each insert in track order while it fits
    st.insertNowCount = 0;
    st.dspLoad = dspLoad(S, &st.dspBypassed);
    pdcPlan(S);
    // ---- the effects pack (section 37): what its programs know of the song now (the key, the scale, the chord track at
    // this beat), and the keys an insert listens to (a track as one, before anything moves it)
    const StruckNotes* strikes[numTracks];
    for (int t=0; t<S.nTracks; ++t) {
        const auto& tr=S.tracks[size_t(t)];
        strikes[t]=tr.mode==MODE_AUDIO || (tr.free && tr.freeKind==FREE_AUDIO)
            ? nullptr : &trk[size_t(t)].struck;
    }
    FxCtx songCtx;
    songCtx.strikeTarget = strikeTarget;
    songCtx.strikeOut = strikeOut;
    songCtx.live = listened;
    playTable(n);
    if (tableOn) {
        std::fill(reelIn.begin(), reelIn.end(), 0.f);
        reel = { tableOut.data(), tableOut.data() + maxBlock, reelIn.data(), reelIn.data() + maxBlock, &tapeWind, sampleClock, 0 };
        for (int i = 0; i < n; ++i) reel.peak = std::max(reel.peak, std::max(std::fabs(reel.l[i]), std::fabs(reel.r[i])));
        songCtx.reel = &reel;
    }
    // The Room and assigned strips offer controls only. Loop audio
    // enters the mix once, downstream of every tap that can feed a loop.
    const bool loops = looper.active() || S.lossActive;
    ReturnGain faders[numTracks], buses[busPlaces], cabinet;
    const auto fader = [](float level, float pan, bool open) {
        const float g = open ? clampf(level, 0, 200) / 100 : 0;
        const float p = clampf(pan / 100, -1, 1);
        return ReturnGain{g * std::min(1.f, 1 - p), g * std::min(1.f, 1 + p)};
    };
    const auto times = [](ReturnGain a, ReturnGain b) { return ReturnGain{a.l * b.l, a.r * b.r}; };
    int deck = -1, deckTrack = -1;
    bool multipleDecks = false;
    bool lossSolo = false;
    if (S.lossActive)
        for (const auto& r : S.loss) lossSolo |= r.on && r.solo && !r.bypass;
    songCtx.tracks=strikes;
    songCtx.trackCount=S.nTracks;
    songCtx.pos16 = clk.pos16; songCtx.inc16 = clk.inc16; songCtx.bpm = bpmSong; songCtx.running = playing;
    songCtx.keyPc = ((S.key % 12) + 12) % 12;
    songCtx.ownScale = bool(S.oct);
    songCtx.scale = pack::scaleMask(S.steps);
    songCtx.chordAt = fourthChord;
    songCtx.chordOf = this;
    songCtx.tune = S.retuned ? S.tune.data() : hostTuned ? hostTune.data() : nullptr; // (the song's, or the DAW's: MTS-ESP)
    {
        long sceneBar = 0;
        const double p16 = std::max(0.0, clk.pos16);
        const long bar = songBar(p16);
        const int scene = S.scenes.empty() ? -1 : sceneFor(bar, sceneBar);
        st.chordProg = st.chordIndex = -1;
        if (scene >= 0) {
            const Chord ch = chordAt(S, scene, double(sceneBar) * 4 + std::floor(std::fmod(p16, 16.0)) / 4, &st.chordIndex, &st.chordProg);
            if (ch.n > 0) {
                auto half = [&](int k) { return S.oct != nullptr ? S.oct->half(k) : ((k % 12) + 12) % 12; }; // (what reads it chooses among half steps)
                const int root = S.oct ? S.oct->home(ch.root) : ch.root;
                songCtx.chordRoot = half(root);
                for (int q = 0; q < ch.n; ++q) songCtx.chord = uint16_t(songCtx.chord | (1u << half(root + ch.tones[q])));
            }
        }
    }
    const float release = s88m::pow(0.85f, float(n) / 2048);
    // (a VOCODER's modulator is in keyBuf too: Engine::deskMasks counts it, and the desk's keys were taken above)
    // ---- a DRUMS track's split pads (section 35): each through its insert, EQ, level, pan and sends into the track
    bool padded[numTracks] = {}; // (a machine that stands in the room is played through its loudspeaker, so its pads come before the room)
    const auto pads = [&](int t) {
        const Track& tr = S.tracks[size_t(t)];
        const TrackRt& rt = trk[size_t(t)];
        padded[t] = true;
        if (tr.mode != MODE_DRUMS || lends(t)) return;
        aL[t] = &trackBuf[size_t(t * 2 * maxBlock)]; aR[t] = aL[t] + maxBlock; aMuted[t] = quiet(t);
        clk.grid.shuffle = tr.shuffle;
        const std::vector<Patch>& kit = tr.kitOf(rt.snd);
        StagePads* const apart = kitApart(t) ? stagePads[t].get() : nullptr;
        const float kitPan = apart != nullptr ? panOf(t) : 0, kitDepth = apart != nullptr ? depthOf(t) : -1;
        if (apart != nullptr) std::fill(apart->feed.begin(), apart->feed.end(), 0.f);
        PdcLine* kitLine = pdc.on ? pdcPad[t][maxPads].get() : nullptr; // (PDC: the kit's own voices, as late as its latest pad)
        if (kitLine != nullptr) kitLine->run(aL[t], aR[t], n, pdc.comp ? pdc.padLat[t] : 0);
        for (int p = 0; p < padsMade(t); ++p) {
            if (!((padSplit[t] >> p) & 1) || p >= int(kit.size())) { padStrip(t, p).reset(); continue; }
            const PadStrip& ps = kit[size_t(p)].strip;
            float* pL = padOut(t, p);
            float* pR = pL + maxBlock;
            clk.grid.late = 0;
            GridBlock routing(ps.inserts,pL,pR,n,clk,clk.grid.late,[&](const InsertSlot& s) {
                return padRuns(t,s) ? insertLatency(s,S,sr) : 0;
            });
            for (;;) {
                const int k=routing.next(clk.grid.late);
                fadeRemoved(ps.inserts,k,pL,pR,n,clk);
                if(k==ps.inserts.size()) break;
                if (!routing.run(k)) continue;
                if (const InsertSlot& s = ps.inserts[size_t(k)]; padRuns(t, s)) {
                    const int l = insertLatency(s, S, sr);
                    const float* key=routing.key ? routing.key : keyOf(s,pL,pR);
                    const FxCtx* events=s.send.hears ? &songCtx : nullptr;
                    procOf(s)->routed(insertDry.data(),l,s,pL,pR,n,clk,padDice(t,p,k),events,key);
                    clk.grid.late += l;
                } else if(auto ip=procOf(s); ip && ip->fading()) {
                    ip->process(InsertSlot{},pL,pR,n,clk,0);
                }
            }
            if (kitLine != nullptr) if (PdcLine* l = pdcPad[t][p].get()) l->run(pL, pR, n, pdc.comp ? pdc.padLat[t] - padLate(t, ps.inserts) : 0);
            padEq(t, p).process(ps.eq, pL, pR, n);
            float ps5[5] = { ps.level, ps.pan, ps.sends[0], ps.sends[1], ps.sends[2] };
            if (tr.genT) for (int q = 0; q < 5; ++q) ps5[q] = tmove(t, padStripDest(p) + q, ps5[q]);
            float psends[numBuses] = {};
            for (int k = 0; k < S.nBuses; ++k) if (lets(trackThru[t], k + 1)) psends[k] = clampf(k < 3 ? ps5[2 + k] : ps.sends[k], 0, 100) / 100;
            if (apart != nullptr && p < int(apart->at.size())) { // on the stage: at its own place, or its kit's
                float x = clampf(ps5[1] + kitPan, -100, 100), z = ps.depth >= 0 ? tmove(t, padDepthDest(p), ps.depth) : kitDepth, y = ps.depth >= 0 ? ps.height : tr.height;
                if (stageOn && z >= 0) {
                    const SpaceLfo& lfo = ps.depth >= 0 ? ps.spaceLfo : tr.spaceLfo;
                    if (lfo.on()) {
                        float dx, dy, dz; spaceLfoAt(lfo, stageBeats, stageNowSec, dx, dy, dz);
                        x = clampf(x + dx, -100, 100); y = clampf(y + dy, -100, 100); z = clampf(z + dz, 0, 100);
                    }
                }
                StageSource& src = apart->at[size_t(p)];
                const int late = pdc.on && pdc.comp ? pdc.wants[S.stage.bus] - pdc.padLat[t] : 0;
                src.process(stage->space, x, std::max(0.f, z), stageOn && z >= 0, pL, pR, feed, n, late, y);
                if (src.standing()) src.give(feed, aMuted[t] ? 0.f : clampf(ps5[0], 0, 200) / 100, apart->feed.data(), apart->feed.data() + maxBlock, n);
                if (stageOn) ps5[1] = z >= 0 ? 0 : x;
            }
            padStrip(t, p).process(pL, pR, ps5[0], ps5[1], aMuted[t], psends, aL[t], aR[t], sl, sr2, nullptr, nullptr, n, sr, ps.sendPre);
            padPeaks[t][p] = std::max(padPeaks[t][p], padStrip(t, p).peak);
        }
    };
    // the players in the room: their notes, and where what their microphones hear goes. The room's track is the first of all
    const auto lyrics = [&](int t) -> tabletop::Lyrics {
        const Track& tr = S.tracks[size_t(t)];
        const double step = tr.stepSize();
        const long k = long(std::floor(std::max(0., clk.pos16) / step));
        int pat = 0, local = 0;
        if (!playing || handMuted(t) || !patternFor(t, k, pat, local)) return {};
        const Pattern& p = tr.patterns[size_t(pat)];
        tabletop::Lyrics page { &p, double(k - local) * step, p.len * step };
        int next=0, first=0;
        if (patternFor(t,k-local+p.len,next,first) && !first && next!=pat)
            page.following=&tr.patterns[size_t(next)];
        return page;
    };
    const auto stripLevel = [&](int t) {
        const Track& tr = S.tracks[size_t(t)];
        const TrackRt& rt = trk[size_t(t)];
        float level = rt.lane[LD_LEVEL] >= 0 ? rt.lane[LD_LEVEL] / 127 * 100 + tr.level - tr.baseLevel : tr.level;
        if (tr.genT) level = tmove(t, dLevel, level);
        if (tr.vca >= 1 && tr.vca <= S.nBuses)
            level = clampf(level * (S.buses[size_t(tr.vca - 1)].vca / 100.0f), 0.f, 200.f);
        return level;
    };
    bool directStem = false;
    tabletop::Stand stands[numTracks];
    int standing = 0;
    if (room >= 0) for (int t = 0; t < S.nTracks; ++t) {
        const TrackRt& rt = trk[size_t(t)];
        if (S.tracks[size_t(t)].stands < 0 || t == room) continue;
        tabletop::Stand& q = stands[standing++];
        q.lyrics = lyrics(t);
        q.cues = singerCues(t, n);
        q.slot = S.tracks[size_t(t)].stands; q.notes = &rt.struck; q.mute = handMuted(t);
        q.pedal = std::max(rt.lane[LD_SUSTAIN] / 127.f, rt.pedal); q.soft = std::max(rt.lane[LD_SOFT] / 127.f, rt.soft); q.sostenuto = rt.sostenuto;
        q.bend = newestNote(t).bend; q.breath = rt.lane[LD_BREATH] >= 0 ? rt.lane[LD_BREATH] / 127.f : -1.f;
        // The send is upstream of TrackTrim. Follow its gliding gain at the
        // start of this block, including the very first attack of a patch.
        q.fader = q.mute ? 0 : clampf(stripLevel(t), 0, 200) / 100 * trim.currentGain(t);
        q.L = &trackBuf[size_t(t * 2 * maxBlock)]; q.R = q.L + maxBlock;
        pads(t);
    }
    // A smaller song may never visit the previous Room track again.
    st.tabletopTrack = -1;
    for (int o = 0; o < S.nTracks; ++o) {
        const int t = room < 0 || o > room ? o : o == 0 ? room : o - 1;
        const double tq = prof.now(); // (MEMORY's CPU: the track's pads, inserts and EQ)
        const Track& tr = S.tracks[size_t(t)];
        const TrackRt& rt = trk[size_t(t)];
        aL[t] = &trackBuf[size_t(t * 2 * maxBlock)];
        aR[t] = aL[t] + maxBlock;
        aMuted[t] = quiet(t);
        if (stemBuf && tr.skipStem) {
            directStem = true;
            aMuted[t] = true;
            aGain[t] = aDrive[t] = aRes[t] = 0;
            continue;
        }
        clk.grid.shuffle = tr.shuffle;
        if (!padded[t]) pads(t);
        if (poison == -2 - t) { aL[t][0] = std::numeric_limits<float>::quiet_NaN(); poison = -1; } // (tests: testPoison)
        if (tr.phase) for (int i = 0; i < n; ++i) { aL[t][i] = -aL[t][i]; aR[t][i] = -aR[t][i]; } // (the polarity, at the input)
        FxCtx tctx = songCtx; // (the track's: its newest note, its tuning)
        tctx.struck = &rt.struck;
        if (!tr.words.empty() && std::any_of(tr.inserts.begin(), tr.inserts.end(), [](const auto& i) { return bool(i.tabletop); }))
            tctx.lyrics = lyrics(t);
        if (tapBank.active() && tapBank.slotsWatched(TAP_PLACE_THING, t)) {
            tctx.probes = &tapBank;
            tctx.probeTrack = t;
        }
        if (t == room) { tctx.stands = stands; tctx.standing = standing; }
        tctx.percussion = tr.mode == MODE_DRUMS;
        if (tr.retuned) tctx.ownScale = bool(tr.oct);
        tctx.tune = tr.retuned ? tr.tune.data() : tr.mode == 3 ? nullptr : songCtx.tune;
        if (tr.inserts.size() > 0) {
            uint64_t best = 0;
            const Voice* wave=nullptr;
            tctx.pedal = std::max(rt.lane[LD_SUSTAIN] / 127.f, rt.pedal); tctx.soft = std::max(rt.lane[LD_SOFT] / 127.f, rt.soft); tctx.sostenuto = rt.sostenuto;
            std::copy_n(rt.struck.down, 4, tctx.down);
            for (int i = 0; i < numVoices; ++i) {
                const Voice& v = voices[size_t(t * numVoices + i)];
                if(tr.labWaves && v.on && v.fadeStep<=0 &&
                    (!wave || (v.held && !wave->held) || (v.held==wave->held && v.age>wave->age))) wave=&v;
                if (v.on && v.held && v.fadeStep <= 0) { tctx.held = true; if (tctx.lowest < 0 || v.note < tctx.lowest) tctx.lowest = v.note; }
                if (v.age > best) {
                    best = v.age;
                    tctx.note = v.note;
                    tctx.velocity = v.vel;
                }
            }
            if(wave) {
                tctx.waveOwner=true;
                for(int j=0;j<4;j++) {
                    tctx.waveHz[j]=wave->labHz[j];
                    tctx.waveTurns[j]=wave->labTurns[j]-n*wave->labHz[j]/sr+patchOf(*wave).lfo[size_t(j)].phase/360;
                }
            }
        }
        st.weather[t] = {};
        const bool tWatch = tapBank.trackWatched(t);
        const TapPlace chanPl { TAP_PLACE_TRACK, int8_t(t), -1 };
        const bool chanWatch = tWatch && tapBank.placeWatched(chanPl);
        const bool chanNeedSink = chanWatch && tapBank.placeNeedsGr(chanPl);
        if (rawStems) rawStem(t, aL[t], aR[t], n, pdc.padLat[t] + tr.netLate);
        if (chanWatch) tapBank.captureChanPre(chanPl, aL[t], aR[t], n);
        if (chanNeedSink) tapBank.chanSink().reset(clk.pos16, clk.inc16, false, false);
        int late = pdc.padLat[t] + tr.netLate; // (PDC: how late the insert's input is, for its KEY)
        GridBlock routing(tr.inserts,aL[t],aR[t],n,clk,late,[&](const InsertSlot& s) {
            if (!trackInsertRuns(s) || !s.fits || s.at->passedBy.load(std::memory_order_relaxed)
                || (insHush[t] && s.type==INS_USER)) return 0;
            auto es=outsideOf(s);
            return insertLatency(s,S,sr)+(es ? es->effectiveLatencySamples() : 0);
        });
        for (;;) {
            const int k=routing.next(late);
            fadeRemoved(tr.inserts,k,aL[t],aR[t],n,clk);
            if(k==tr.inserts.size()) break;
            const InsertSlot& own = tr.inserts[size_t(k)];
            // Bypassing the cabinet skips its acoustics, not its output strip.
            if (loops && deckTrack < 0 && own.tabletop && own.tabletop->deck >= 0) {
                deckTrack = t;
                multipleDecks = own.tabletop->multipleDecks;
            }
            if (!routing.run(k)) continue;
            const bool passedBy = own.at->passedBy.load(std::memory_order_relaxed);
            struct Level { InsertPlace& of; bool on = false; ~Level() { if (!on) of.prog.store(-1, std::memory_order_relaxed); } } level { *own.at };
            const TapPlace insPl { TAP_PLACE_TRACK, int8_t(t), int16_t(k) };
            const bool insWatch = tWatch && tapBank.placeWatched(insPl);
            InsertProc* const ip = procOf(own); // (none for an empty slot)
            if (trackInsertRuns(own) && own.fits && !passedBy && !(insHush[t] && own.type == INS_USER)) {
                const uint32_t dice = k == 0 ? hash32(S.seed, uint32_t(t), 0x1A5u) : hash32(S.seed, uint32_t(t), 0x1A5u + uint32_t(k));
                Part<PdcLine>* kl = &own.at->key;
                const int kd = pdc.comp ? late : 0;
                clk.grid.late = late;
                late += insertLatency(own, S, sr);
                if (auto es = outsideOf(own)) {
                    const bool hostKey = inputKey && !t && !k && isLab(own.type);
                    const float* keyPtr = routing.key ? routing.key : hostKey ? inputKey + outBase
                        : keyOf(own, aL[t], aR[t], kl, kd);
                    ExternalParamChange slotParams[kMaxExtParams] {};
                    int np = 0;
                    const ExtBlockQueue& q = extEv[size_t(t)];
                    for (int i = 0; i < q.nParams && np < kMaxExtParams; ++i) {
                        if (!q.params[i].isInst && q.params[i].slot == k)
                            slotParams[np++] = { q.params[i].offset, q.params[i].paramId, q.params[i].value };
                    }
                    ExternalProcessContext ctx {};
                    ctx.params = slotParams;
                    ctx.numParams = np;
                    ctx.sideL = keyPtr;
                    ctx.sideR = keyPtr;
                    ctx.transport = extTransport(extPlayFrame, n);
                    if (insWatch) tapBank.capturePre(insPl, aL[t], aR[t], n);
                    es->processBlock(aL[t], aR[t], n, playing ? extPlayFrame : -n, ctx);
                    if (insWatch) tapBank.capturePost(insPl, aL[t], aR[t], n, keyPtr, nullptr);
                    late += es->effectiveLatencySamples();
                    continue;
                }
                if (ip == nullptr) continue;
                tctx.side = sideOf(own, kl, kd, t);
                const auto peak = [&]() {
                    float level = 0;
                    for (int i = 0; i < n; ++i)
                        level = std::max(level, std::max(std::abs(aL[t][i]), std::abs(aR[t][i])));
                    return level;
                };
                const auto run = [&](const InsertSlot& slot) {
                    const bool meter = slot.type == INS_USER && slot.prog >= 0;
                    const float input = meter ? peak() : 0.f;
                    const bool insNeedSink = (insWatch && tapBank.placeNeedsSink(insPl)) || chanNeedSink;
                    TapGrSink* sink = insNeedSink && slot.type != INS_OFF ? &tapBank.grSink() : nullptr;
                    if (insWatch) tapBank.capturePre(insPl, aL[t], aR[t], n);
                    if (sink) sink->reset(clk.pos16, clk.inc16, insWatch && tapBank.placeNeedsKey(insPl),
                                          insWatch && tapBank.placeNeedsHits(insPl), insWatch && tapBank.placeNeedsPitch(insPl));
                    const bool hostKey = inputKey && !t && !k && isLab(slot.type);
                    const float* keyPtr = routing.key ? routing.key : hostKey ? inputKey + outBase
                        : keyOf(slot, aL[t], aR[t], kl, kd);
                    float pair[2] = {-1, -1};
                    if (loops && deck < 0 && slot.on && slot.mix > 0 &&
                        slot.tabletop && slot.tabletop->deck >= 0 && ip->tabletopUnit())
                        tctx.cabinet = pair;
                    ip->routed(insertDry.data(), insertLatency(slot, S, sr), slot, aL[t], aR[t], n, clk, dice, &tctx, keyPtr, sink);
                    tctx.cabinet = nullptr;
                    if (pair[0] >= 0) {
                        deck = t;
                        multipleDecks = slot.tabletop->multipleDecks;
                        cabinet = {pair[0] * slot.mix / 100, pair[1] * slot.mix / 100};
                    }
                    if (insWatch) tapBank.capturePost(insPl, aL[t], aR[t], n, keyPtr != nullptr ? keyPtr : tctx.side, sink);
                    if (chanNeedSink && sink) tapBank.chanSink().mergeFrom(*sink);
                    if (slot.type == INS_WEATHER && st.weather[t].slot < 0) {
                        st.weather[t] = ip->weatherNow();
                        st.weather[t].slot = k;
                    }
                    if (!meter) return;
                    InsertPlace& q = level.of;
                    level.on = true;
                    const auto get = [](const auto& v) { return v.load(std::memory_order_relaxed); };
                    const float hold = get(q.prog) == slot.prog ? release : 0.f;
                    q.input.store(std::max(input, get(q.input) * hold), std::memory_order_relaxed);
                    q.output.store(std::max(peak(), get(q.output) * hold), std::memory_order_relaxed);
                    q.prog.store(slot.prog, std::memory_order_relaxed);
                };
                if (!tr.genT) {
                    run(own);
                    if ((insWatch || own.type == INS_LOOPLAB) && insertWide(own.type) && st.insertNowCount < 8) {
                        auto& now = st.insertNow[st.insertNowCount++];
                        now.loop = own.type == INS_LOOPLAB;
                        if (now.loop) ip->loopPicture(now.picture);
                        now.track = t; now.slot = k; now.mix = own.mix;
                        now.count = insertKnobs(own.type);
                        std::copy_n(own.p, now.count, now.p);
                        ip->bandMeters(now.p + now.count,now.count);
                        now.count += 16;
                    }
                    continue;
                }
                InsertSlot is = own; // moved: its four parameters (INSERT n P1..P4), its mix, its key's high-pass
                for (int q = 0; q < insertKnobs(own.type); ++q) {
                    if (isLab(own.type) && lab::steps(own.type, q)) continue;
                    // Insert destinations use a 0..100 lane. Pan is bipolar.
                    const int dest = insertDest(k, q);
                    if (own.type == INS_LOOPLAB && q >= 48)
                        is.p[q] = 2 * tmove(t, dest, (is.p[q]+100)*.5f) - 100;
                    else if (own.type == INS_LOOPLAB && q < 48 && q%12 == 5) {
                        const float held = is.p[q]/1.5f, moved = tmove(t,dest,held);
                        if (moved != held) is.p[q] = moved*1.5f;
                    } else is.p[q] = tmove(t, dest, is.p[q]);
                }
                is.mix = tmove(t, insertDest(k, DI_MIX), is.mix);
                is.keyHp = tmove(t, insertDest(k, DI_KEYHP), is.keyHp);
                run(is);
                if ((insWatch || own.type == INS_LOOPLAB) && st.insertNowCount < 8) {
                    auto& now = st.insertNow[st.insertNowCount++];
                    now.loop = is.type == INS_LOOPLAB;
                    if (now.loop) ip->loopPicture(now.picture);
                    now.track = t; now.slot = k; now.mix = is.mix;
                    now.count = insertWide(own.type) ? insertKnobs(own.type) : 16;
                    std::copy_n(is.p, now.count, now.p);
                    if (insertWide(own.type)) {
                        ip->bandMeters(now.p + now.count,now.count);
                        now.count += 16;
                    }
                }
            } else if (ip != nullptr && ip->fading()) {
                // Fade out smoothly when bypassed while playing so nothing clicks.
                InsertSlot off = own;
                off.type = INS_OFF;
                if (insWatch) tapBank.capturePre(insPl, aL[t], aR[t], n);
                ip->process(off, aL[t], aR[t], n, clk, 0);
                if (insWatch) tapBank.capturePost(insPl, aL[t], aR[t], n, nullptr, nullptr);
            } else if (insWatch) {
                tapBank.capturePair(insPl, aL[t], aR[t], aL[t], aR[t], n, nullptr, nullptr);
            }
        }
        // Print just this interval. Keep feeding the instrument and effects
        // so sustained notes and delay lines resume with their full history.
        if (playing && tr.printedEnd > tr.printedFrom) {
            for (int i = 0; i < n; ++i) {
                double wrap = 0;
                const double at = songSteps(t, clk.pos16 + (i - late) * clk.inc16, wrap);
                if (at >= tr.printedFrom - 1e-9 && at < tr.printedEnd - 1e-9) aL[t][i] = aR[t][i] = 0;
            }
        }
        if (tWatch) {
            for (int k = tr.inserts.size(); k < tapBank.slotsWatched(TAP_PLACE_TRACK, t); ++k) {
                const TapPlace insPl { TAP_PLACE_TRACK, int8_t(t), int16_t(k) };
                if (tapBank.placeWatched(insPl)) tapBank.capturePair(insPl, aL[t], aR[t], aL[t], aR[t], n, nullptr, nullptr);
            }
        }
        {
            float gr = 0;
            st.drone[t].on = false;
            for (const InsertSlot& s : tr.inserts) if (s.drone) if (const drone::Unit* d = procOf(s) ? procOf(s)->droneUnit() : nullptr) {
                d->report(st.drone[t]);
                const bool seen = tWatch && tapBank.placeNeeds(chanPl, TAP_DRONE); // (from the next block on, and no longer than it is watched)
                d->look(seen);
                float said[drone::Unit::WATCHED];
                if (seen && tapBank.frameDue(chanPl, TAP_DRONE, n) && d->watched(said)) tapBank.pushFrame(chanPl, TAP_DRONE, said, drone::Unit::WATCHED);
            }
            if (tWatch && t == rackLook.list().track && tapBank.frameDue(chanPl, TAP_RACK, n)) {
                float said[RackLook::HEAD + RackLook::EACH * RackLook::MOST];
                tapBank.pushFrame(chanPl, TAP_RACK, said, rackLook.frame(said));
            }
            const bool units = tWatch && tapBank.placeNeeds(chanPl, TAP_UNITS);
            graph::TrackNets& nets = trk[size_t(t)].nets;
            nets.watched(tr.nets, t, units);
            if (units && tapBank.frameDue(chanPl, TAP_UNITS, n)) {
                float said[1000]; // (a frame is no longer than a tap's ring: Taps.h, RING_CAP)
                tapBank.pushFrame(chanPl, TAP_UNITS, said, nets.says(tr.nets, t, said, 1000));
            }
            if (tWatch && tapBank.frameDue(chanPl, TAP_VOICES, n)) { // (which slot has which note)
                float said[3 * numVoices];
                for (int vi = 0; vi < numVoices; ++vi) {
                    const Voice& v = voices[size_t(t * numVoices + vi)];
                    const bool on = v.on && v.fadeStep <= 0; // (one that is being taken for another note is the other's)
                    float loud = 0;
                    if (on) for (const auto& s : v.ops) loud = std::max(loud, s.env);
                    said[3 * vi] = on ? float(v.note) : -1.f;
                    said[3 * vi + 1] = on && v.held ? 1.f : 0.f;
                    said[3 * vi + 2] = loud;
                }
                tapBank.pushFrame(chanPl, TAP_VOICES, said, 3 * numVoices);
            }
            st.fourth[t].on = false;
            for (const InsertSlot& s : tr.inserts) if (s.fourth)
                if (const fourth::Unit* u = procOf(s) ? procOf(s)->fourthUnit() : nullptr) u->report(st.fourth[t]);
            if (st.tabletopTrack < 0) for (const InsertSlot& s : tr.inserts) if (s.tabletop) if (const tabletop::Unit* u = procOf(s) ? procOf(s)->tabletopUnit() : nullptr) { u->report(st.tabletop); st.tabletopTrack = t; }
            for (const InsertSlot& s : tr.inserts) if (const InsertProc* p = procOf(s); s.on && p != nullptr) gr = std::max(gr, p->reduction());
            st.mix.dynGr[t] = gr;
        }
        if (t == room) for (int k = 0; k < S.nTracks; ++k) if (S.tracks[size_t(k)].stands >= 0 && k != room && (trackKeyMask >> k & 1)) { // (one that an effect listens to is heard as its microphone has it)
            const float* l = &trackBuf[size_t(k * 2 * maxBlock)];
            for (int i = 0; i < n; ++i) keyBuf[size_t(k * maxBlock + i)] = (l[i] + l[i + maxBlock]) * 0.5f;
        }
        { // the strip EQ (14.1): a lane writes a value (0..127), a perform move of the track's own shifts it from there
            EqSettings e = tr.eq;
            auto laned = [&](int ld, float now, float base) { return rt.lane[ld] >= 0 ? clampf(rt.lane[ld] + now - base, 0, 127) : now; };
            e.low = laned(LD_EQLO, tr.eq.low, tr.baseEq.low);
            e.mid = laned(LD_EQMID, tr.eq.mid, tr.baseEq.mid);
            e.midF = laned(LD_EQMIDF, tr.eq.midF, tr.baseEq.midF);
            e.high = laned(LD_EQHI, tr.eq.high, tr.baseEq.high);
            if (tr.genT) { e.low = tmove(t, dEq, e.low); e.mid = tmove(t, dEq + 1, e.mid); e.midF = tmove(t, dEq + 2, e.midF); e.high = tmove(t, dEq + 3, e.high); }
            eqs[t].process(e, aL[t], aR[t], n);
            st.eqOn[t] = !e.flat();
            st.eqNow[t][0] = e.low; st.eqNow[t][1] = e.mid; st.eqNow[t][2] = e.midF; st.eqNow[t][3] = e.high;
        }
        if (chanWatch) tapBank.captureChanPost(chanPl, aL[t], aR[t], n, chanNeedSink ? &tapBank.chanSink() : nullptr);
        if (caught(aL[t], aR[t], n)) {
            resetRow(cur->song.tracks[size_t(t)].inserts);
            resetPads(t);
            for (int p = 0; p < padsMade(t); ++p) { padEq(t, p).reset(); padStrip(t, p).reset(); }
            eqs[t].reset(); ++st.healed;
        }
        if (pdc.on) if (PdcLine* l = pdcTrack[t].get()) l->run(aL[t], aR[t], n, pdc.trackComp[t]); // (PDC: in time with the others)
        // Shared Track-Bus Stereo Chorus (BFX mode): runs ONCE per track instead of 32x per voice!
        if (!busChBuf.empty()) {
            bool hasBfx = false;
            const Patch& pNow = tr.sound(rt.snd);
            for (int k = 0; k < numOps; ++k) {
                const Op& op = pNow.ops[size_t(k)];
                if (op.type == OP_BUILT && op.inst.text && op.inst.text->find("\"busFx\":1") != std::string::npos) { hasBfx = true; break; }
            }
            if (hasBfx) {
                float* ring = &busChBuf[size_t(t * 2048)];
                int wp = busChWp[t];
                const double dInc = 0.72 / std::max(8000.0, sr);
                const float wet = 0.34f, dry = 0.86f;
                for (int i = 0; i < n; ++i) {
                    const float mono = 0.5f * (aL[t][i] + aR[t][i]);
                    ring[wp & 2047] = mono;
                    float wL = 0.f, wR = 0.f;
                    for (int h = 0; h < 3; ++h) {
                        busChPh[t][h] += dInc * (1.0 + 0.17 * h);
                        if (busChPh[t][h] >= 1.0) busChPh[t][h] -= 1.0;
                        const float d = float(280.0 + 170.0 * s88m::sin(busChPh[t][h] * 6.283185307));
                        const int di = int(d);
                        const float fr = d - float(di);
                        const float s0 = ring[(wp - di) & 2047];
                        const float s1 = ring[(wp - di - 1) & 2047];
                        const float sv = s0 + (s1 - s0) * fr;
                        if (h == 0) wL += sv * 0.65f;
                        else if (h == 1) wR += sv * 0.65f;
                        else { wL += sv * 0.35f; wR += sv * 0.35f; }
                    }
                    aL[t][i] = aL[t][i] * dry + wL * wet;
                    aR[t][i] = aR[t][i] * dry + wR * wet;
                    wp = (wp + 1) & 2047;
                }
                busChWp[t] = wp;
            }
        }
        // Record direct Track-to-Track mono sidechain tap (indices numBuses + t -> busIn = 5..12)
        if (!subTapBuf.empty()) {
            float* ttap = &subTapBuf[size_t((numBuses + t) * maxBlock)];
            for (int i = 0; i < n; ++i) ttap[i] = 0.5f * (aL[t][i] + aR[t][i]);
        }
        aGain[t] = aMuted[t] ? 0.f : clampf(tr.level, 0, 200) / 100;
        aDrive[t] = rt.lane[LD_DRIVE] >= 0 ? rt.lane[LD_DRIVE] : tr.patch.drive; // a lane sets it (Synth.cpp)
        aRes[t] = rt.lane[LD_RES] >= 0 ? rt.lane[LD_RES] : tr.patch.res;
        prof.acc.inserts[t] += prof.now() - tq;
    }
    double tp = prof.now(); // (MEMORY's CPU: the strips, then the groups, the sends, the master)
    int aSnd[numTracks];
    for (int t = 0; t < numTracks; ++t) aSnd[t] = trk[size_t(t)].snd;
    trim.process(S, aL, aR, aGain, aDrive, aRes, n, st.mix, aSnd);
    // ---- DSP-88 TRANSITION (REMIX) hook: the STUTTER parameter holds it, at once (a held one never waits for the scene's
    // end); a track's comes before its strip
    {
        const bool hs = S.stutterOn >= 0.5f;
        if (hs != hostStutter) {
            hostStutter = hs;
            if (hs) {
                const RemixSettings& r = S.remix;
                RemixOpts o;
                o.mode = r.mode; o.length = r.length; o.quant = r.quant; o.target = r.target; o.slice = r.slice; o.curve = r.curve;
                o.mix = r.mix / 100; o.seed = r.seed; o.hold = 1; o.amount = r.amount / 100; o.edit = r.edit;
                remixer.trigger(o);
            } else remixer.release();
        }
        remixer.setSource(S.remix.target);
        if (hostStutter) remixer.setMix(S.remix.mix / 100); // REMIX MIX automates a remix the parameter holds
    }
    const int rsrc = remixer.source();
    if (rsrc >= 0 && rsrc < S.nTracks) remixer.process(aL[rsrc], aR[rsrc], n, clk);
    // Tap the same post-fader stereo pair as track export, before groups and returns.
    if (S.lossActive) std::fill(lossBuf.begin(), lossBuf.begin() + 2 * numLoops * maxBlock, 0.f);
    float* tap = lossBuf.data() + 2 * numLoops * maxBlock;
    std::fill(tableIn.begin(), tableIn.end(), 0.f);
    for (int t = 0; t < numTracks; ++t) {
        float* oL = trackOuts != nullptr ? trackOuts[t * 2] : nullptr;
        float* oR = trackOuts != nullptr ? trackOuts[t * 2 + 1] : nullptr;
        if (!rawStems && stemBuf != nullptr && !oL && !oR) { oL = stem(t, 0, n); oR = stem(t, 1, n); }
        if (t >= S.nTracks) { if (oL) std::fill_n(oL, n, 0.f); if (oR) std::fill_n(oR, n, 0.f); continue; }
        const Track& tr = S.tracks[size_t(t)];
        const TrackRt& rt = trk[size_t(t)];
        float* L = aL[t];
        float* R = aR[t];
        const bool muted = aMuted[t];
        float sends[numBuses];
        // a lane on LEVEL, PAN or a send writes it (0..127 over its range), shifted by a perform move from the song's own
        for (int k = 0; k < numBuses; ++k) {
            const float lv = k < 3 ? rt.lane[LD_SENDA + k] : -1.f;
            sends[k] = clampf(lv >= 0 ? lv / 127 * 100 + tr.sends[k] - tr.baseSends[k] : tr.sends[k], 0, 100) / 100;
        }
        const float level = stripLevel(t);
        float pan = panOf(t);
        if (tr.genT) {
            for (int k = 0; k < S.nBuses; ++k) if ((tr.sendMoves >> k) & 1) sends[k] = tmove(t, sendDest(k), sends[k] * 100) / 100;
        }
        const int og = S.outOf(tr); // (section 35: into a bus, or the master)
        StageSource* const src = stage != nullptr && og == S.stage.bus ? stagers[t].get() : nullptr;
        const bool apart = stageOn && kitApart(t);
        StageVoices* const vp = stageVoices[t].get();
        const bool voicesApart = vp && vp->active && og == S.stage.bus;
        const bool onStage = stageOn && src != nullptr && !apart && !voicesApart && tr.depth >= 0;
        if (tr.place.render != PLACE_OFF && places[t] && !onStage && !apart && !voicesApart) { // PLACE (section 67): the track put around the listener, before its width and pan
            const PlaceSettings& pl = tr.place;
            const float az = tr.genT ? tmove(t, dPlace, pl.az) : pl.az, el = tr.genT ? tmove(t, dPlace + 1, pl.el) : pl.el;
            const float dist = tr.genT ? tmove(t, dPlace + 2, pl.dist) : pl.dist;
            places[t]->process(pl.render, az, el, dist, pl.doppler != 0, pl.air != 0, L, R, n);
        }
        const float width = tr.genT ? tmove(t, dWidth, tr.width) : tr.width;
        if (width != 100 || strips[t].widening()) strips[t].width(L, R, width, n, sr); // (100: as it is, untouched)
        if (src != nullptr) { // THE STAGE / SPACE CUBE: its 3D place + 3D LFO, heard. PAN is its left-right there, so the strip has none to give
            float sx = pan, sz = std::max(0.f, depthOf(t)), sy = tr.height;
            if (onStage && tr.spaceLfo.on()) {
                float dx, dy, dz; spaceLfoAt(tr.spaceLfo, stageBeats, stageNowSec, dx, dy, dz);
                sx = clampf(sx + dx, -100, 100); sy = clampf(sy + dy, -100, 100); sz = clampf(sz + dz, 0, 100);
            }
            const bool handingOver = voicesApart && src->standing();
            src->process(stage->space, sx, sz, onStage, L, R, feed, n, pdc.on ? pdc.wants[og] - pdc.wants[pdc.trackFor[t]] : 0, sy);
            const float gain = muted || !lets(trackThru[t], og) ? 0.f : clampf(level, 0, 200) / 100;
            if (handingOver || src->standing()) src->give(feed, gain, roomL, roomR, n);
            if (kitApart(t)) stagePads[t]->give(gain, roomL, roomR, n, sr);
            if (voicesApart) {
                // The send branches before the inserts and track compensation.
                // It must wait the entire way to the destination bus.
                if (auto* line = pdcVoiceSend[t].get()) {
                    const int wait = std::max(0, (pdc.comp ? pdc.wants[og] : pdc.trackLat[t]) - tr.netLate);
                    line->run(vp->feed.data(), vp->feed.data() + maxBlock, n, wait);
                    // Keep the last part of the fade in flight before the
                    // track source takes over or the part is returned.
                    if (vp->weight[0] > 0 || vp->blend > 0) vp->pending = wait;
                }
                vp->give(gain, roomL, roomR, n, sr);
            }
            if (onStage || apart || voicesApart) pan = 0;
        }
        const Aim to = aim(pdc.trackFor[t], og, mainL, mainR);
        for (int k = 0; k < S.nBuses; ++k) if (!lets(trackThru[t], k + 1)) sends[k] = 0;
        const bool taped = S.table.set.on && S.table.from == t;
        const bool resampled = rs.state == 2 && rs.track == t;
        auto* line = lossTap[t].get();
        if (S.lossActive || taped || resampled || line) {
            if (!oL) oL = tap;
            if (!oR) oR = tap + maxBlock;
        }
        strips[t].process(L, R, level, pan, muted, sends, to.l, to.r, to.sl, to.sr, oL, oR, n, sr, tr.sendPre, color, true, lets(trackThru[t], og));
        if (loops) faders[t] = fader(level, pan, !muted && lets(trackThru[t], og));
        if (taped) { std::copy_n(oL, n, tableIn.data()); std::copy_n(oR, n, tableIn.data() + maxBlock); }
        if (resampled) {
            const int from = recStartAt >= 0 ? recStartAt : 0;
            for (int i = from; i < n && rs.len < rs.cap; ++i) rs.buf[rs.len++] = (oL[i] + oR[i]) * 0.5f;
            if (rs.len >= rs.cap) { rsLen = rs.len; rsTrack = rs.track; rs.state = 0; rsDone.store(true, std::memory_order_release); }
        }
        const float *sendL = oL, *sendR = oR;
        // A latent output bus is still ahead of this strip. Delay only
        // the private send copy, never a stem or the recorded track.
        if (line) {
            if (oL != tap) std::copy_n(oL, n, tap);
            if (oR != tap + maxBlock) std::copy_n(oR, n, tap + maxBlock);
            line->run(tap, tap + maxBlock, n, pdc.total - pdc.wants[pdc.trackFor[t]]);
            sendL = tap; sendR = tap + maxBlock;
        }
        if (S.lossActive) for (int k = 0; k < numLoops; ++k) {
            const float gain = tr.lossSends[k];
            float& now = sendGain[t][k];
            if (now < 0) now = gain;
            if (!S.loss[k].on || !(gain > 0 || now > 0)) continue;
            const float step = float(200 / sr);
            float* bus = lossBuf.data() + 2 * k * maxBlock;
            for (int i = 0; i < n; ++i) {
                now += std::clamp(gain - now, -step, step);
                bus[i] += sendL[i] * now;
                bus[i + maxBlock] += sendR[i] * now;
            }
        }
        peaks[t] = strips[t].peak;
        mixAux(t, color, n);
        if (opRoute[t]) mixOps(t, color, n);
        if (!rawStems && stemBuf != nullptr && oL == stem(t, 0, n)) stemInTime(t, pdc.trackFor[t], n);
    }
    { const double t1 = prof.now(); prof.acc.strips += t1 - tp; tp = t1; }
    // A direct offline print reads only the compensated track stems.
    if (directStem) return;
    sendTable(n, sl, sr2);
    { const double t1 = prof.now(); prof.acc.sends += t1 - tp; tp = t1; }
    // ---- the buses, each after all that goes into it: what is played into it and what is sent to it, together through its
    // effects, its EQ and its strip, into the master or another bus, and on by its own sends
    for (int g = S.nBuses; g < numBuses; ++g) {
        for (int ch = 0; ch < 2; ++ch) if (float* o = stem(numTracks + g, ch, n)) std::fill_n(o, n, 0.f);
        st.mix.busDyn[g] = 0;
        if (!subTapBuf.empty()) std::fill_n(&subTapBuf[size_t(g * maxBlock)], n, 0.f);
    }
    for (int at = 0; at < S.nBuses; ++at) {
        const int g = S.busOrder[at];
        const MixBus& G = S.buses[size_t(g)];
        BusRun* const run = busRuns[g].get();
        if (run == nullptr) { // (not made yet)
            buses[g + 1] = {0, 0};
            for (int ch = 0; ch < 2; ++ch) if (float* o = stem(numTracks + g, ch, n)) std::fill_n(o, n, 0.f);
            continue;
        }
        float *gL = run->in.data(), *gR = gL + maxBlock;
        {
            float *sentL = gR + maxBlock, *sentR = sentL + maxBlock;
            arrive(g + 1, gL, gR, sentL, sentR, n);
            consoleColor::receive(gL, gR, color, n);
            for (int i = 0; i < n; ++i) { gL[i] += sentL[i]; gR[i] += sentR[i]; }
            if (stage != nullptr && S.stage.bus == g + 1) stage->finish(gL, gR, n);
        }
        if (run->fresh) { run->fresh = false; for (const InsertSlot& s : G.inserts) if (InsertProc* p = procOf(s)) p->atOnce(); }
        float gr = 0;
        int late = pdc.wants[g + 1];
        const bool gWatch = tapBank.busWatched(g);
        const TapPlace gChanPl { TAP_PLACE_BUS, int8_t(g), -1 };
        const bool gChanWatch = gWatch && tapBank.placeWatched(gChanPl);
        const bool gChanNeedSink = gChanWatch && (tapBank.placeNeedsGr(gChanPl) || tapBank.placeNeedsHits(gChanPl));
        if (rawStems) rawStem(numTracks + g, gL, gR, n, late);
        if (gChanWatch) tapBank.captureChanPre(gChanPl, gL, gR, n);
        if (gChanNeedSink) tapBank.chanSink().reset(clk.pos16, clk.inc16, false, tapBank.placeNeedsHits(gChanPl));
        // the first effect's first four parameters, moved by any track's routes and lanes on FX A P1 .. (their moves add; section 37)
        float moved[4];
        bool moves = false;
        for (int t = 0; t < S.nTracks && G.inserts.size() > 0; ++t) if (S.tracks[size_t(t)].busMoves >> g & 1) {
            if (!moves) std::copy_n(G.inserts[0].p, 4, moved);
            moves = true;
            for (int q = 0; q < 4; ++q) { const float own = G.inserts[0].p[q]; moved[q] += tmove(t, fxpDest(g) + q, own) - own; }
        }
        clk.grid.shuffle = 0;
        GridBlock routing(G.inserts,gL,gR,n,clk,late,[&](const InsertSlot& s) {
            return runs(s) && !(busHush && s.type==INS_USER) ? insertLatency(s,S,sr) : 0;
        });
        for (;;) {
            const int k=routing.next(late);
            fadeRemoved(G.inserts,k,gL,gR,n,clk);
            if(k==G.inserts.size()) break;
            if (!routing.run(k)) continue;
            InsertSlot turned;
            if (k == 0 && moves) { // (one that would make it later than the plan has it stays as it is: a LIMITER's look-ahead)
                turned = G.inserts[0];
                const int planned = insertLatency(turned, S, sr);
                for (int q = 0; q < 4; ++q) { const float own = turned.p[q]; turned.p[q] = clampf(moved[q], 0, 100); if (insertLatency(turned, S, sr) != planned) turned.p[q] = own; }
            }
            const InsertSlot& slot = k == 0 && moves ? turned : G.inserts[size_t(k)];
            InsertProc* const p = procOf(slot);
            const TapPlace gInsPl { TAP_PLACE_BUS, int8_t(g), int16_t(k) };
            const bool gInsWatch = gWatch && tapBank.placeWatched(gInsPl);
            if (runs(slot) && !(busHush && slot.type == INS_USER)) {
                const int kd = late;
                clk.grid.late = late;
                late += pdc.comp ? insertLatency(slot, S, sr) : 0;
                const bool gNeedSink = (gInsWatch && tapBank.placeNeedsSink(gInsPl)) || gChanNeedSink;
                TapGrSink* sink = gNeedSink && slot.type != INS_OFF ? &tapBank.grSink() : nullptr;
                if (gInsWatch) tapBank.capturePre(gInsPl, gL, gR, n);
                if (sink) sink->reset(clk.pos16, clk.inc16, gInsWatch && tapBank.placeNeedsKey(gInsPl),
                                      (gInsWatch && tapBank.placeNeedsHits(gInsPl)) || (gChanNeedSink && tapBank.chanSink().wantHits),
                                      gInsWatch && tapBank.placeNeedsPitch(gInsPl));
                const float* keyPtr = routing.key ? routing.key : keyOf(slot, gL, gR, &slot.at->key, kd);
                FxCtx gctx = songCtx;
                gctx.side = sideOf(slot, &slot.at->key, kd);
                p->routed(insertDry.data(), insertLatency(slot, S, sr), slot, gL, gR, n, clk, hash32(S.seed, uint32_t(100 + g), 0x1A5u + uint32_t(k)), &gctx, keyPtr, sink);
                if (gInsWatch) tapBank.capturePost(gInsPl, gL, gR, n, keyPtr, sink);
                if (gInsWatch && insertWide(slot.type) && st.insertNowCount < 8) {
                    auto& now = st.insertNow[st.insertNowCount++];
                    now.track = -1 - g;
                    now.slot = k;
                    now.mix = slot.mix;
                    now.count = insertKnobs(slot.type);
                    std::copy_n(slot.p, now.count, now.p);
                    p->bandMeters(now.p + now.count,now.count);
                    now.count += 16;
                }
                if (gChanNeedSink && sink) tapBank.chanSink().mergeFrom(*sink);
                gr = std::max(gr, p->reduction());
            } else if (p != nullptr && p->fading()) {
                InsertSlot off = slot;
                off.type = INS_OFF;
                if (gInsWatch) tapBank.capturePre(gInsPl, gL, gR, n);
                p->process(off, gL, gR, n, clk, 0);
                if (gInsWatch) tapBank.capturePost(gInsPl, gL, gR, n, nullptr, nullptr);
            } else if (gInsWatch) {
                tapBank.capturePair(gInsPl, gL, gR, gL, gR, n, nullptr, nullptr);
            }
        }
        if (gWatch) {
            for (int k = G.inserts.size(); k < tapBank.slotsWatched(TAP_PLACE_BUS, g); ++k) {
                const TapPlace gInsPl { TAP_PLACE_BUS, int8_t(g), int16_t(k) };
                if (tapBank.placeWatched(gInsPl)) tapBank.capturePair(gInsPl, gL, gR, gL, gR, n, nullptr, nullptr);
            }
        }
        st.mix.busDyn[g] = gr;
        run->eq.process(G.eq, gL, gR, n);
        if (gChanWatch) tapBank.captureChanPost(gChanPl, gL, gR, n, gChanNeedSink ? &tapBank.chanSink() : nullptr);
        if (caught(gL, gR, n)) { resetRow(cur->song.buses[size_t(g)].inserts); run->eq.reset(); ++st.healed; }
        // Tap post-EQ / pre-mute mono audio for Neural9 BUS IN coupling on next block (1-block latency, zero deadlock!)
        // When fbLoop > 0, apply 1-pole DC blocker + soft tanh limiter for bounded cybernetic feedback loops!
        if (!subTapBuf.empty()) {
            float* tap_ = &subTapBuf[size_t(g * maxBlock)];
            if (G.fbLoop > 0) {
                const float drive = 0.65f + (float(G.fbLoop) / 100.f) * 2.2f;
                const float trimFb = 0.4f + (float(G.fbLoop) / 100.f) * 0.58f;
                float x1 = run->dc[0], y1 = run->dc[1];
                for (int i = 0; i < n; ++i) {
                    const float x = 0.5f * (gL[i] + gR[i]);
                    const float dc = x - x1 + 0.995f * y1;
                    x1 = x;
                    y1 = std::fabs(dc) < 1e-20f ? 0.f : dc;
                    tap_[i] = s88m::tanh(y1 * drive) * trimFb;
                }
                run->dc[0] = x1;
                run->dc[1] = y1;
            } else {
                for (int i = 0; i < n; ++i) tap_[i] = 0.5f * (gL[i] + gR[i]);
            }
        }
        const int out = S.outOfBus(g);
        const uint32_t sent = S.sendsOf(g);
        float gs[numBuses] = {};
        for (int k = 0; k < S.nBuses; ++k) if (((sent >> k) & 1) && lets(busThru[g], k + 1)) gs[k] = clampf(G.sends[k], 0, 100) / 100;
        Aim to = aim(pdc.busFor[g], out, mainL, mainR);
        for (int k = 0; k < S.nBuses; ++k) if (!S.feeds(g, k)) to.sl[k] = to.sr[k] = nullptr;
        float pan = G.pan, depth = G.depth;
        for (int t = 0; t < S.nTracks; ++t) if (S.tracks[size_t(t)].placeMoves >> g & 1) { // (BUS A PAN, DEPTH: any track's, added)
            pan += tmove(t, busPlaceDest(g), G.pan) - G.pan;
            if (depth >= 0) depth += tmove(t, busPlaceDest(g) + 1, G.depth) - G.depth;
        }
        pan = clampf(pan, -100, 100);
        if (StageSource* const src = stage != nullptr && out == S.stage.bus && g + 1 != out ? stagers[numTracks + g].get() : nullptr) {
            const bool onStage = stageOn && G.depth >= 0;
            float sx = pan, sz = clampf(depth, 0, 100), sy = G.height;
            if (onStage && G.spaceLfo.on()) {
                float dx, dy, dz; spaceLfoAt(G.spaceLfo, stageBeats, stageNowSec, dx, dy, dz);
                sx = clampf(sx + dx, -100, 100); sy = clampf(sy + dy, -100, 100); sz = clampf(sz + dz, 0, 100);
            }
            src->process(stage->space, sx, sz, onStage, gL, gR, feed, n, pdc.on ? pdc.wants[out] - pdc.wants[pdc.busFor[g]] : 0, sy);
            if (src->standing()) src->give(feed, G.mute != 0 || !lets(busThru[g], out) ? 0.f : clampf(G.level, 0, 200) / 100, roomL, roomR, n);
            if (onStage) pan = 0;
        }
        run->strip.process(gL, gR, G.level, pan, G.mute != 0, gs, to.l, to.r, to.sl, to.sr, rawStems ? nullptr : stem(numTracks + g, 0, n), rawStems ? nullptr : stem(numTracks + g, 1, n), n, sr, G.sendPre, color, false, lets(busThru[g], out));
        if (loops) buses[g + 1] = fader(G.level, pan, !G.mute && lets(busThru[g], out));
        busPeaks[g] = std::max(busPeaks[g], run->strip.peak);
        if (!rawStems) stemInTime(numTracks + g, pdc.busFor[g], n);
        std::fill(run->in.begin(), run->in.end(), 0.f);
    }
    arrive(0, mainL, mainR, nullptr, nullptr, n);
    if (stage != nullptr && S.stage.bus == 0) stage->finish(mainL, mainR, n);
    { const double t1 = prof.now(); prof.acc.groups += t1 - tp; tp = t1; }
    consoleColor::receive(mainL, mainR, color, n);
    // the metronome: each click the PDC's delay after its beat, in time with the tracks (section 69); one that runs past
    // the block's end goes on in the next
    if (click) {
        if (nClickQ < 8) clickQ[nClickQ++] = { sampleClock + uint64_t(clickAt) + uint64_t(pdc.total + pdc.master), click };
        click = 0;
    }
    for (int q = 0; q < nClickQ;) {
        const ClickQ& k = clickQ[q];
        const int64_t at = int64_t(k.at) - int64_t(sampleClock);
        if (at >= n) { ++q; continue; }
        const float a = k.kind == 2 ? 0.25f : 0.15f, w = k.kind == 2 ? 0.25f : 0.18f;
        for (int64_t i = std::max<int64_t>(0, at); i < std::min<int64_t>(n, at + 400); ++i) {
            const float s = s88m::sin(float(i - at) * w) * a * (1 - float(i - at) / 400);
            mainL[i] += s;
            mainR[i] += s;
        }
        if (at + 400 <= n) clickQ[q] = clickQ[--nClickQ];
        else ++q;
    }
    // A standalone master tape can print the full return. Keep its own
    // playback outside the print. A Room tape or a tape feeding buses can
    // reach a track again, so keep those taps upstream of the looper.
    bool printMaster = !tableOn && S.table.set.on && S.table.from == -1;
    for (int g = 0; g < S.nBuses; ++g) if (S.table.sends[g] > 0) printMaster = false;
    if (!tableOn) for (int i = 0; i < n; ++i) { mainL[i] += tableOut[size_t(i)]; mainR[i] += tableOut[size_t(maxBlock + i)]; }
    if (!printMaster) recordTable(n, mainL, mainR);
    const float dry = !S.lossActive ? 1.f : lossSolo ? 0.f : S.lossDry;
    if (printMaster) {
        // recordTable subtracts the direct tape. Give that copy exactly
        // the same dry ramp as the mix, even on entry to Loss solo.
        auto tapeGain = lossReturn;
        tapeGain.monitor(tableOut.data(), tableOut.data() + maxBlock, n, sr, dry);
    }
    lossReturn.monitor(mainL, mainR, n, sr, dry);
    // Fold main outputs backwards in bus order. Bus inserts also feed
    // instruments via subTapBuf, so only their strip controls are safe.
    if (loops) {
        for (int at = S.nBuses - 1; at >= 0; --at) {
            const int g = S.busOrder[at];
            buses[g + 1] = times(buses[g + 1], buses[S.outOfBus(g)]);
        }
        for (int t = 0; t < S.nTracks; ++t)
            faders[t] = times(faders[t], buses[S.outOf(S.tracks[size_t(t)])]);
        if (deck < 0) deck = deckTrack;
        if (deck >= 0) {
            cabinet = times(cabinet, faders[deck]);
            if (multipleDecks) faders[deck] = {0, 0};
        }
    }
    // Render each head once, crossfading between two returns in the
    // same sample time. Track inputs have already reached master time.
    // Keep clocking both lines with silence until their tails leave.
    auto* wet = lossPlayback.get();
    if (loops || pdc.on || (wet && wet->gliding())) {
        float *l = loopBuf.data(), *r = l + maxBlock;
        float *monitorL = r + maxBlock, *monitorR = monitorL + maxBlock;
        for (float* buf : {l, r, tap, tap + maxBlock, monitorL, monitorR}) std::fill_n(buf, n, 0.f);
        if (loops) {
            Looper::Ctx c;
            c.playing = playing; c.p0 = lossStart; c.sps = lossSps; c.n = n; c.sr = sr;
            c.sel = loopSel;
            c.late16 = double(pdcTotal.load(std::memory_order_relaxed) + loopLate()) / std::max(1e-9, lossSps);
            c.busLate16 = pdc.total / std::max(1e-9, lossSps);
            c.wetL = tap; c.wetR = tap + maxBlock;
            c.monitorL = monitorL; c.monitorR = monitorR;
            float *left[numLoops], *right[numLoops];
            for (int k = 0; k < numLoops; ++k) {
                left[k] = l; right[k] = r;
                const auto& route = S.loss[k];
                auto& bus = c.bus[k];
                bus.active = route.on;
                const int t = looper.track(k);
                const ReturnGain through = t >= 0 && t < S.nTracks ? faders[t] : cabinet;
                const ReturnGain gain = route.on ? cabinet : times(through, {dry, dry});
                bus.gainL = gain.l; bus.gainR = gain.r;
                if (!route.on) continue;
                bus.monitor = route.monitor;
                bus.silent = route.bypass || (lossSolo && !route.solo);
                bus.copy = { route.copyMode, route.hz, route.bits, route.linear, route.medium, route.tape, route.room, route.listen, route.motion, route.film, route.disc };
                bus.grid = route.grid; bus.length = route.length;
                bus.left = lossBuf.data() + 2 * k * maxBlock;
                bus.right = bus.left + maxBlock;
            }
            for (int k = 0; k < numLoops; ++k)
                lossChain[k].attach(looper.memory(k), S.loss[k].on && S.loss[k].inserts.size() > 0);
            looper.process(c, inL, inR, left, right);
            for (int k = 0; k < numLoops; ++k)
                if (S.loss[k].on && S.loss[k].inserts.size() > 0)
                    lossChain[k].run(looper.memory(k), looper.loop(k), S.loss[k].inserts, S, songCtx, sr, hash32(S.seed, uint32_t(200 + k), 0x1A5u));
            const double tempo = looper.takeTempo();
            if (tempo > 0) {
                bpmHold = bpm = bpmGoal = tempo;
                bpmRate = 0;
                loopTempoOut.store(tempo);
                loopWantPlay = true;
            }
        }
        if (pdc.on) pdcLoop.get()->run(l, r, n, pdc.total);
        if (wet) wet->run(tap, tap + maxBlock, n, pdc.total);
        for (int i = 0; i < n; ++i) {
            mainL[i] += l[i];
            mainR[i] += r[i];
            tap[i] += monitorL[i];
            tap[i + maxBlock] += monitorR[i];
        }
        lossReturn.mix(tap, tap + maxBlock, mainL, mainR, n, sr);
    } else if (lossReturn.ringing()) {
        lossReturn.mix(silence.data(), silence.data(), mainL, mainR, n, sr);
    }
    if (printMaster) recordTable(n, mainL, mainR);
    if (float* o = stem(stemCount - 1, 0, n)) { std::copy_n(mainL, n, o); std::copy_n(mainR, n, stem(stemCount - 1, 1, n)); } // (STEMS: the mix, before the master)
    if (caught(mainL, mainR, n)) { healAll(); ++st.healed; } // (nothing above caught it: every line that keeps a past)
    // ---- the master's own inserts: the whole mix through each, before its level and the master's section
    clk.grid.shuffle = 0;
    int masterLate=pdc.total;
    GridBlock masterGrid(S.mix.inserts,mainL,mainR,n,clk,masterLate,[&](const InsertSlot& s) {
        return runs(s) && !(busHush && s.type==INS_USER) ? insertLatency(s,S,sr) : 0;
    });
    for (;;) {
        const int k=masterGrid.next(masterLate);
        int& late=masterLate;
        fadeRemoved(S.mix.inserts,k,mainL,mainR,n,clk);
        if(k==S.mix.inserts.size()) break;
        if (!masterGrid.run(k)) continue;
        const InsertSlot& slot = S.mix.inserts[size_t(k)];
        InsertProc* const p = procOf(slot);
        const TapPlace place { TAP_PLACE_MASTER, 0, int16_t(k) };
        const bool watch = tapBank.placeWatched(place);
        TapGrSink* const sink = watch && tapBank.placeNeedsSink(place) ? &tapBank.grSink() : nullptr;
        const float* key = nullptr;
        if (watch) tapBank.capturePre(place, mainL, mainR, n);
        if (sink) sink->reset(clk.pos16, clk.inc16, tapBank.placeNeedsKey(place), tapBank.placeNeedsHits(place), tapBank.placeNeedsPitch(place));
        if (runs(slot) && !(busHush && slot.type == INS_USER)) {
            key = masterGrid.key ? masterGrid.key : keyOf(slot, mainL, mainR, &slot.at->key, late);
            clk.grid.late = late;
            FxCtx mctx = songCtx;
            mctx.side = sideOf(slot, &slot.at->key, late);
            p->routed(insertDry.data(), insertLatency(slot, S, sr), slot, mainL, mainR, n, clk, hash32(S.seed, 90u, 0x1A5u + uint32_t(k)), &mctx, key, sink);
            late += pdc.comp ? insertLatency(slot, S, sr) : 0;
        }
        else if (p != nullptr && p->fading()) { // (switched off as it played: it leaves without a click)
            InsertSlot off = slot;
            off.type = INS_OFF;
            p->process(off, mainL, mainR, n, clk, 0);
        }
        if (watch) tapBank.capturePost(place, mainL, mainR, n, key, sink);
        if (watch && insertWide(slot.type) && p != nullptr && st.insertNowCount < 8) {
            auto& now = st.insertNow[st.insertNowCount++];
            now.track = -1 - numBuses; now.slot = k; now.mix = slot.mix; now.count = insertKnobs(slot.type);
            std::copy_n(slot.p, now.count, now.p);
            p->bandMeters(now.p + now.count,now.count);
            now.count += 16;
        }
    }
    if (S.mix.inserts.size() > 0 && caught(mainL, mainR, n)) { resetRow(cur->song.mix.inserts); ++st.healed; }
    const float mg = S.master / 100 * float(MASTER_GAIN), mg0 = masterPrev < 0 ? mg : masterPrev, dm = (mg - mg0) / float(n); // (a ramp glides across the block)
    masterPrev = mg;
    for (int i = 0; i < n; ++i) { const float g = mg0 + dm * float(i + 1); mainL[i] *= g; mainR[i] *= g; }
    // Arm once on entry. A placed transition uses the same transport clock as a pinned ending.
    if (playing && mode == 1 && !S.sections.empty()) {
        // The section and the place it was entered, on the clock sceneEnd16 reads (the loop's, where one is set), so a
        // section the loop returns to is a new entry and arms again.
        long into = 0;
        const double loopLen = double(S.loop[1] - S.loop[0]) * 16;
        double q = loopLen > 0 ? std::fmod(pos16, loopLen) : 0;
        if (q < 0) q += loopLen;
        const long bar = loopLen > 0 ? S.loop[0] + long(std::floor(q / 16 + 1e-9)) : long(std::floor(pos16 / 16 + 1e-9));
        const int sec = S.sectionAt(bar, into);
        const double entered = (std::floor(pos16 / 16 + 1e-9) - double(into)) * 16;
        const Section* se = sec >= 0 && sec < int(S.sections.size()) ? &S.sections[size_t(sec)] : nullptr;
        const bool preview = arrivingPreview.count != 0;
        const bool wanted = se != nullptr && (preview || se->tMode >= 0);
        // The section before may still be ending its own transition in this block: wait for it and arm in the next,
        // not never (Paul, 2026-12-14: "Transitions do not always play. Hit or miss.").
        const bool busy = wanted && remixer.status().state != 0;
        if ((sec != autoTxSec || entered != autoTxAt) && !busy) {
            autoTxSec = sec;
            autoTxAt = entered;
            if (wanted) {
                RemixOpts o;
                o.preview = preview;
                o.program = preview ? arrivingPreview : se->transition; o.mode = std::max(0, se->tMode); o.length = se->tLen; o.quant = RQ_END; o.mix = se->tMix / 100; o.slice = se->tSlice; o.edit = se->tEdit;
                o.amount = se->tAmount / 100; o.seed = preview && se->tMode < 0 ? uint32_t(sec + 1) : se->tSeed; o.endAt16 = sceneEnd16();
                const double lead = o.score().steps[0].op == RM_SPLICER ? 16 : 0;
                const double size = 16.0 * se->bars * se->repeat;
                const double duration = se->tBeats ? se->tBeats * 4 : REMIX_LEN16[o.length];
                o.duration16 = std::min(size - lead, duration);
                if (se->tBeat >= 0)
                    o.endAt16 -= std::max(0.0, size - std::max(lead, 4.0 * se->tBeat) - o.duration16);
                // (armed late, after a wait: only while its start is still ahead, give or take a block)
                if (o.duration16 > 0 && o.endAt16 > pos16 && o.endAt16 - o.duration16 > pos16 - 1) remixer.trigger(o);
            }
        }
    } else { autoTxSec = -1; autoTxAt = -1; }
    arrivingPreview = {};
    if (rsrc < 0 || rsrc >= S.nTracks) remixer.process(mainL, mainR, n, clk); // ---- DSP-88 REMIX hook: on the master
    st.remix = remixer.status();
    st.stutter = remixer.active();
    const bool mWatch = tapBank.masterWatched();
    const TapPlace mPl { TAP_PLACE_MASTER, 0, -1 };
    TapGrSink* mSink = nullptr;
    if (mWatch) {
        tapBank.capturePre(mPl, mainL, mainR, n);
        if (tapBank.placeNeedsGr(mPl) || tapBank.placeNeedsHits(mPl)) {
            mSink = &tapBank.grSink();
            mSink->reset(clk.pos16, clk.inc16, false, tapBank.placeNeedsHits(mPl));
        }
    }
    master.process(mainL, mainR, n, S.mix, playing, st.mix, mSink); // ---- MXA-88 hook: the master section (Master.cpp)
    if (mWatch) tapBank.capturePost(mPl, mainL, mainR, n, nullptr, mSink);
    if (caught(mainL, mainR, n)) { master.reset(); ++st.healed; } // (the master's own)
    if (S.machine.led) led.process(mainL, mainR, n); // (section 68: the LED low-pass)
    if (S.limits.rate > 0 || S.limits.bits > 0) outLimit.process(mainL, mainR, n, S.limits.rate, S.limits.bits, S.mix.dither != 0, S.machine.dac == DAC_CLEAN);
    if (monitorMono) for (int i = 0; i < n; ++i) { const float m = (mainL[i] + mainR[i]) * 0.5f; mainL[i] = mainR[i] = m; } // (section 35: MONO, a listen)
    prof.acc.master += prof.now() - tp;
}

// What falls at one moment on an instrument that has a player (both hands of a piano): the keys let go, then the chord from the bottom up. As taken, the order
// hangs on the size of the blocks before, and a hand would find its fingers otherwise in each.
void Engine::inOrder(Due* d, int n) {
    // (by the sound the note plays, which may have a player where the track's own has none)
    const auto ours = [&](const Due& e) {
        if (e.layer >= 0 || ((e.type & 7) != ev::ON && (e.type & 7) != ev::OFF)) return false;
        const Track& tr = cur->song.tracks[size_t(playsOn[e.t])];
        return tr.sound(tr.soundOk(e.pat > 0 ? e.pat - 1 : trk[size_t(playsOn[e.t])].snd)).player > 0;
    };
    const auto rank = [&](int i) { const Due& e = d[i]; return (int(playsOn[e.t]) << 15) + ((e.type & 7) == ev::ON ? 1 << 14 : 0) + (e.note << 7) + e.t; };
    for (int a = 0, b; a < n; a = b) {
        for (b = a + 1; b < n && d[b].pos == d[a].pos;) ++b;
        int m = 0;
        for (int i = a; b - a > 1 && i < b; ++i) if (ours(d[i])) dueSlots[m] = dueOrder[m] = uint16_t(i), ++m;
        if (m < 2) continue;
        // each instrument keeps the places its notes have, and fills them in its order
        std::sort(dueSlots, dueSlots + m, [&](int i, int j) { const int p = playsOn[d[i].t], q = playsOn[d[j].t]; return p != q ? p < q : i < j; });
        std::sort(dueOrder, dueOrder + m, [&](int i, int j) { const int p = rank(i), q = rank(j); return p != q ? p < q : i < j; });
        for (int i = 0; i < m; ++i) dueFrom[dueSlots[i]] = dueOrder[i];
        const auto put = [&](int at, const Due& e) { const int off = d[at].off; d[at] = e; d[at].off = off; };
        for (int i = 0; i < m; ++i) {
            const int first = dueSlots[i];
            if (dueFrom[first] == first) continue;
            const Due held = d[first];
            for (int at = first;;) {
                const int from = dueFrom[at]; dueFrom[at] = uint16_t(at);
                if (from == first) { put(at, held); break; }
                put(at, d[from]); at = from;
            }
        }
    }
}

void Engine::process(float* mainL, float* mainR, float* const* trackOuts, int n, const MidiEvent* midi, int numMidi) {
    const isd::FlushDenormals ftz; // denormals are zero on the audio thread, whatever the host set
    // Time one host block against its deadline, including all its internal
    // slices. Each profNowMs crosses into JS on the web and may box a number.
    // MIDI out also spans the whole block, with offsets from its start.
    struct BlockScope {
        Engine& e;
        int n;
        double start = 0;
        BlockScope(Engine& engine, int frames) : e(engine), n(frames) {
            if (e.procDepth++ != 0) return;
            ++e.renderEpoch;
            // An instrument removed mid-block still needs releases in later slices.
            // publishExternal retains the old owner until this epoch ends.
            if (e.extAny.load(std::memory_order_acquire))
                for (size_t t = 0; t < e.blockInstruments.size(); ++t)
                    e.blockInstruments[t] = e.extInstSlots[t].published.load();
            start = profNowMs();
            e.prof.begin();
            e.nMout = 0;
            e.outBase = 0;
            e.outLate = e.pdcTotal.load(std::memory_order_relaxed);
        }
        ~BlockScope() {
            if (--e.procDepth != 0) return;
            ++e.renderEpoch;
            e.outFinish();
            if (n <= 0) return;
            const double ms = profNowMs() - start, deadline = n * 1000.0 / e.sr;
            CpuReport& a = e.prof.acc;
            a.total += ms; a.peak = std::max(a.peak, ms); a.blocks++; a.blockMs = deadline; a.seconds += n / e.sr;
#ifdef __EMSCRIPTEN__
            if (ms > deadline + 1) a.late++; // (the browser's clock may be a millisecond one: late only by more than its grain)
#else
            if (ms > deadline) a.late++;
#endif
            a.slots = e.st.slots; a.slotsPeak = std::max(a.slotsPeak, e.st.slots); a.pool = e.st.slotsMax;
            if (a.seconds * 1000 >= e.prof.windowMs) e.prof.publish();
        }
    } blockScope(*this, n);
    const int outBase0 = outBase;
    if (procDepth == 1) clockInBlock(midi, numMidi, n); // (60.4: MIDI clock in, the engine's, for the whole block)
    // long blocks run in pieces. Each is given its own events where they are, still counted from the start of the whole block
    // (outBase is how far into it the piece begins), so none is copied and none can be left out for want of room
    int done = 0, mi = 0;
    // Plan even the first block from the incoming song. Track routes
    // can also move the first insert on a bus (FX A P1, etc.).
    swapIn();
    if (cur && cur->applyControls) cur->applyControls();
    bool movingLab=cur && cur->song.labLane;
    if(cur && n>16 && !movingLab) {
        const auto& song=cur->song;
        unsigned buses=0;
        for(int t=0;t<song.nTracks && !movingLab;++t) {
            movingLab=song.tracks[t].labMoves;
            buses|=song.tracks[t].busMoves;
        }
        for(int g=0;buses && g<song.nBuses && !movingLab;++g) {
            const auto& row=song.buses[g].inserts;
            movingLab=(buses>>g&1) && row.has(0) && isLab(row[0].type);
        }
    }
    int most = lanes.any() ? std::min(maxBlock, LANE_PIECE) : maxBlock;
    if (movingLab) most = std::min(maxBlock, 16);
    // Keep Room sends and their control changes inside one control interval.
    if (cur && n > eng::CTL && most > eng::CTL) {
        for (int t = 0; t < cur->song.nTracks; ++t) {
            if (!cur->song.tracks[size_t(t)].seq.patched) continue;
            most = eng::CTL;
            break;
        }
    }
    // Let the ordinary block splitter handle a count ending between quanta.
    // The first block arms the count. Even one beat is longer than a quantum.
    auto countBeat = [&] {
        const auto& song = cur->song;
        const double own = song.curve.on() ? 15 / song.curve.length(0) * (song.curve.perBpm() ? song.bpm : 1) : song.bpm;
        const double outside = outsideBpm();
        return sr * 60.0 / std::max(BPM_MIN, outside > 0 ? outside : own);
    };
    const int regular = most;
    // A short callback may have ended inside a rotor control interval.
    // Split at its end before reading the next speed from the dial.
    if (playing && lanes.manuals)
        most = std::min(most, 16 - int((sampleClock - cardOrigin) & 15));
    if (cur && ar.state == 1 && !playing && ar.countLeft > 0) {
        const double left = std::round(ar.countLeft * countBeat()) - ar.countPos;
        if (left > 0 && left < most) most = int(left);
    }
    while (n - done > most) {
        const int end = done + most;
        const int m0 = mi;
        while (mi < numMidi && midi[mi].offset - outBase0 < end) ++mi;
        float* to[2 * numTracks];
        if (trackOuts != nullptr) for (int c = 0; c < 2 * numTracks; ++c) to[c] = trackOuts[c] != nullptr ? trackOuts[c] + done : nullptr;
        const float* const iL = inL; const float* const iR = inR;
        if (iL != nullptr) { inL = iL + done; inR = iR + done; }
        outBase = outBase0 + done;
        process(mainL + done, mainR + done, trackOuts != nullptr ? to : nullptr, most, midi + m0, mi - m0);
        outBase = outBase0;
        inL = iL; inR = iR;
        done = end;
        if (host.valid) host.pos16 += most / s16();
        most = regular;
    }
    if (done > 0) {
        float* to[2 * numTracks];
        if (trackOuts != nullptr) for (int c = 0; c < 2 * numTracks; ++c) to[c] = trackOuts[c] != nullptr ? trackOuts[c] + done : nullptr;
        const float* const iL = inL; const float* const iR = inR;
        if (iL != nullptr) { inL = iL + done; inR = iR + done; }
        outBase = outBase0 + done;
        process(mainL + done, mainR + done, trackOuts != nullptr ? to : nullptr, n - done, midi + mi, numMidi - mi);
        outBase = outBase0;
        inL = iL; inR = iR;
        return;
    }

    // a song waiting for the bar (replaceSong): stopped, it is in now; playing, it takes over on the bar's first sample,
    // the block cut there (the arrangement's place kept in SONG; a looped scene loops on)
    if (waiting != nullptr) {
        if (!playing) { if (adopt(waiting, false)) waiting = nullptr; }
        else {
            const double sps = s16(), into = pos16 - std::floor(pos16 / 16 + 1e-9) * 16;
            TempoClock w;
            const double left = warpClock(w) ? w.sample((std::floor(pos16 / 16 + 1e-9) + 1) * 16) - warpHere(w) : (16 - into) * sps; // (the bar's samples to go)
            if (16 * sps > LONG_BAR * sr) { if (adopt(waiting, false)) waiting = nullptr; } // (a bar of minutes: here and now)
            else if (into < 1e-9 || left <= 1) { if (adopt(waiting, mode == 1)) waiting = nullptr; } // (at the edge, or within a sample of it)
            else {
                const int k = int(std::floor(left)); // (the first part ends within a sample of the edge: its notes not yet due)
                if (k > 0 && k < n) {
                    int m1 = 0;
                    while (m1 < numMidi && midi[m1].offset - outBase0 < k) ++m1;
                    float* to[2 * numTracks];
                    process(mainL, mainR, trackOuts, k, midi, m1);
                    if (trackOuts != nullptr) for (int c = 0; c < 2 * numTracks; ++c) to[c] = trackOuts[c] != nullptr ? trackOuts[c] + k : nullptr;
                    if (host.valid) host.pos16 += k / sps;
                    const float* const iL = inL; const float* const iR = inR;
                    if (iL != nullptr) { inL = iL + k; inR = iR + k; }
                    outBase = outBase0 + k;
                    process(mainL + k, mainR + k, trackOuts != nullptr ? to : nullptr, n - k, midi + m1, numMidi - m1);
                    outBase = outBase0;
                    inL = iL; inR = iR;
                    return;
                }
            }
        }
    }
    if (cur == nullptr || maxBlock == 0) {
        std::fill(mainL, mainL + n, 0.f);
        std::fill(mainR, mainR + n, 0.f);
        if (trackOuts != nullptr) for (int c = 0; c < 2 * numTracks; ++c) if (trackOuts[c] != nullptr) std::fill(trackOuts[c], trackOuts[c] + n, 0.f);
        return;
    }
    const Song& S = cur->song;
    tapBank.beginBlock(clock16(), 1.0 / s16());
    struct TapScope { TapBank& tb; ~TapScope() { tb.endBlock(); } } tapScope { tapBank };
    lookBegin();
    blockPos = 0;
    takeParts(); // (Parts.cpp: what is still on its way in or out)
    tidy(); // (Room.cpp)
    // (before the commands: a key struck by hand comes as one, and is of this block)
    for (int t = 0; t < numTracks; ++t) trk[size_t(t)].struck.settle();
    if (extAny.load(std::memory_order_acquire))
        for (int t = 0; t < numTracks; ++t) {
            auto& q = extEv[size_t(t)];
            q.nMidi = q.nParams = 0;
            if (!q.silence) continue;
            if (instrumentOf(t)) for (int ch = 0; ch < 16; ++ch) if (q.silence & (1u << ch)) {
                for (int cc : {120, 121}) q.midi[q.nMidi++] = {0, uint8_t(0xb0 + ch), uint8_t(cc), 0, 0};
            }
            q.silence = 0;
        }
    Command c;
    bool stoppedHere = false;
    if (hushWanted.exchange(false, std::memory_order_acquire)) runCommand({ Command::AllOff });
    for (;;) {
        const bool ordinary = commands.front() != nullptr;
        const auto* next = deckCommands.front();
        if (next && int(next->song - st.loopSong) <= 0 && int(next->before - readCommands) <= 0) {
            DeckCommand d;
            deckCommands.pop(d);
            // Buffer ownership outlives a document. Retire superseded loads
            // in order without writing them into the new deck.
            if (d.song == st.loopSong || d.cmd.b == LOOP_BUFFERS || d.cmd.b == LOOP_PAGES || d.cmd.b == LOOP_CC)
                runCommand(d.cmd);
            else if (d.cmd.b == LOOP_LOAD) loopLoads.fetch_add(1, std::memory_order_release);
        } else if (ordinary && commands.pop(c)) {
            ++readCommands;
            // An immediate restart has no intervening audio block to
            // drain the previous pass from the limiter's lookahead.
            if (c.type == Command::Stop && playing) {
                stoppedHere = true;
                // A reload before this block adopted the new inserts while
                // the outgoing song still appeared to be playing.
                if (cur->performance != 0 && performanceOrigin == sampleClock) hushInserts();
            }
            if (stoppedHere && c.type == Command::Play) master.reset();
            runCommand(c);
        } else break;
    }
    const bool turned = turning.step(cur->song, n, sampleClock, sr); // (what a hand turns, a block nearer to where the hand is)
    if (loopWantPlay) { loopWantPlay = false; if (!playing && !(host.valid && syncToHost.load(std::memory_order_relaxed))) play(); }

    // ---- an AUDIO take counted in before the song's first bar (section 44): beats of clicks alone, then the song plays
    if (ar.state == 1 && !playing && ar.countLeft > 0) {
        const double beat = countBeat();
        if (ar.countPos >= std::round(ar.countLeft * beat)) { ar.countLeft = 0; play(); }
        else {
        const double b0 = ar.countPos / beat;
        ar.countPos += n;
        const double b1 = ar.countPos / beat;
        if (std::floor(b1 - 1e-9) > std::floor(b0 - 1e-9) || ar.countPos == double(n)) {
            const double nb = std::ceil(b0 - 1e-9);
            clickAt = std::clamp(int(nb * beat - (ar.countPos - n)), 0, n - 1);
            click = std::lround(nb) % 4 == 0 ? 2 : 1;
        }
        }
    }
    // the clock: the host's when it plays and we follow it, our own otherwise; the host's tempo whenever we have it
    const bool sync = host.valid && syncToHost.load(std::memory_order_relaxed);
    const bool follow_ = sync && host.playing;
    // the song's tempo map leads the arrangement (SONG mode) unless the host sets the tempo
    const double loopLen16 = double(S.loop[1] - S.loop[0]) * 16;
    // the song's own tempo, changed while it plays, glides there in a straight line over BPM_GLIDE_S (a jump crackles:
    // every echo and synced LFO jumps with it); the host's tempo and the tempo map's bars land exactly
    constexpr double BPM_GLIDE_S = 2.0;
    const TempoMap* bends = sync || !playing || bpmHold > 0 ? nullptr : mode == 1 && S.curve.on() ? &S.curve : S.lilt.on() ? &S.lilt : nullptr;
    const bool mapped = mode == 1 && playing && !S.tempo.empty() && bends == nullptr;
    tempoSteps = mapped && !sync && bpmHold <= 0;
    if (warpOn && bends == nullptr) warpOff();
    if (bpmHold > 0 && (sync || std::fabs(S.bpm - bpmHold) < 1e-6)) bpmHold = 0; // (THE LOOPER's tempo: the song has it now)
    if (bpmHold > 0) { bpm = bpmGoal = bpmHold; bpmRate = 0; }
    else if (bends != nullptr && !bends->perBpm()) { bpmGoal = bpm; bpmRate = 0; } // (the curve's: warpBlock, below)
    else if (sync || mapped || (!playing && !warpTail)) { bpm = sync ? bpmIn(host.bpm) : mapped ? S.bpmAt(S.loop[0] + int(std::floor(std::fmod(pos16, loopLen16) / 16 + 1e-9))) : S.bpm; bpmGoal = bpm; bpmRate = 0; }
    else {
        double& b = bends != nullptr ? bpmBase : bpm; // (a swell leans on it)
        if (S.bpm != bpmGoal) { bpmGoal = S.bpm; bpmRate = std::fabs(bpmGoal - b) / (BPM_GLIDE_S * sr); }
        const double step = bpmRate * double(n);
        b = std::fabs(bpmGoal - b) <= step ? bpmGoal : b + (bpmGoal > b ? step : -step);
        if (b == bpmGoal) warpTail = false;
    }
    if (bends == nullptr || !bends->perBpm()) bpmBase = bpm;
    if (follow_) {
        queuedPreview = arrivingPreview = {};
        // AllOff silences USER inserts until the next key. The Clockwork
        // plug-in can restart after deactivation with transport alone.
        if (strikeOut) insHush[0] = false;
        if (!playing) { playing = true; freshTake(); pos16 = host.pos16; relocate(pos16); }
        else if (!hostWasPlaying || std::fabs(host.pos16 - expectedPos) > 0.05) { pos16 = host.pos16; relocate(pos16); } // a loop or a jump
        else pos16 = host.pos16;
    } else if (hostWasPlaying && sync) stop(); // the host stopped
    hostWasPlaying = follow_;
    if (songAt >= 0 && (!playing || follow_)) songAt = -1; // (the host's clock leads: no locate of ours)
    if (songAt >= 0 && pos16 >= songAt - 1e-9) songHandover();
    warpBlock(n);
    writtenTempo();
    singersHeed();

    std::fill_n(bridgeBuf.data(), S.nTracks * maxBlock, 0.f);
    std::fill_n(woodBuf.data(), S.nTracks * numOps * maxBlock, 0.f);
    for (int t = 0; t < S.nTracks; ++t) std::fill_n(&trackBuf[size_t(t * 2 * maxBlock)], 2 * maxBlock, 0.f);
    deskMasks(); // ---- the MXA-88 desk (section 35): the split pads and the keys, their buffers clean
    for (int t = 0; t < S.nTracks; ++t)
        for (int p = 0; (padSplit[t] | padKeyMask[t]) >> p; ++p) {
            if ((padSplit[t] >> p) & 1) std::fill_n(padOut(t, p), 2 * maxBlock, 0.f);
            if ((padKeyMask[t] >> p) & 1) std::fill_n(padKey(t, p), maxBlock, 0.f);
        }
    std::fill(nowhere.begin(), nowhere.end(), 0.f);
    for (int t = 0; t < numTracks; ++t) if (opRoute[t]) std::fill_n(opSide(t, 0), numBuses * 2 * maxBlock, 0.f);
    for (int t = 0; t < numTracks; ++t) if (RackOuts* a = rackOuts[t].get()) std::fill(a->buf.begin(), a->buf.end(), 0.f);
    // each track's converter: its own (Track.dac) or the song's; a change wakes it clean, as either converter
    for (int t = 0; t < numTracks; ++t) {
        const int m = S.tracks[size_t(t)].dac >= 0 ? S.tracks[size_t(t)].dac : S.machine.dac;
        if (PadMore* q = padMore[t].get(); q != nullptr && q->conv != m) { // (pads 9 to 16: as the track's, or just made)
            q->conv = m;
            for (auto& l : q->at) l.conv.setModel(m == DAC_8BIT, m == DAC_8BIT ? &ladders8[t] : &ladders[t]);
        }
        if (RackOuts* a = rackOuts[t].get(); a != nullptr && a->model != m) { a->model = m; for (auto& c_ : a->conv) c_.setModel(m == DAC_8BIT, m == DAC_8BIT ? &ladders8[t] : &ladders[t]); }
        if (m == convMode[t]) continue;
        convMode[t] = m;
        const bool e8 = m == DAC_8BIT;
        convs[t].setModel(e8, e8 ? &ladders8[t] : &ladders[t]);
        for (int p = 0; p < 8; ++p) padConvs[t][p].setModel(e8, e8 ? &ladders8[t] : &ladders[t]);
    }
    for (auto& p : peaks) p = 0;
    soloPlan();
    quietHands();
    glfoPh += n / sr * bpm / 60 / 4;
    glfoPh -= std::floor(glfoPh);
    glfo = s88m::sin(float(2 * PI * glfoPh));

    const double sps = s16();
    const double p0 = pos16, p1 = warpOn ? warp.pos(warpX + n) : playing ? p0 + n / sps : p0;
    ffSec0 = freeForm.seconds();
    ffSec1 = playing ? ffSec0 + double(n) / sr : ffSec0;
    ffBeat0 = p0 / 4.0;
    ffBeat1 = p1 / 4.0;
    int nFf = 0;
    outClock(p0, p1, sps, n); // ---- MIDI out (section 60): the clock; the tracks' controllers where they moved
    for (int t = 0; t < S.nTracks; ++t) if (S.tracks[size_t(t)].midiPort > 0) outControls(t);
    spanP0 = p0; spanSps = sps;
    double manualBar = -1;
    if (playing && lanes.manuals) {
        const int frames = 16 - int((sampleClock - cardOrigin) & 15);
        // All pieces of one interval read the same endpoint,
        // even when a speed ramp crosses a callback boundary.
        double at = p0 * sps;
        if (std::abs(at - std::round(at)) < 1e-5) at = std::round(at);
        manualBar = laneBar(warpOn ? warp.pos(warpX + frames) : (at + frames) / sps);
    }
    lanes.step(cur->song, playing, playing ? laneBar(p1) : -1, n, sr, turned, manualBar);
    if (lanes.begins) lanesBegin();
    runRamps(n);
    runMotions(n);
    smoothBlock(n);
    // the MANGLE operators' layers play the track's patch as moved now (a macro, a host parameter, a ramp, a CC)
    for (int t = 0; t < S.nTracks; ++t) if (cur->song.tracks[size_t(t)].hasLayers()) refreshLayers(cur->song.tracks[size_t(t)]);
    arpTicks(n);
    int nd = 0;
    if (playing) {
        nFf = freeForm.collectMidi(S, ffSec0, ffSec1, ffBeat0, ffBeat1, n, ffMidiBuf.data(), int(ffMidiBuf.size()), outsideBpm());
        sequence(p1);
        // beats: the metronome, and an armed resample starts on a bar
        for (; barNext * 4 < p1 && numPending < maxPending; barNext += 1) schedule(barNext * 4, ev::BEAT, 0, rtmod(long(barNext), 4) == 0 ? 1 : 0, 0);
        // take the events that fall in this block
        // (on a curve each at the first sample at or after its own time, a note's end two before; else by the block's tempo)
        for (int i = 0; i < numPending;) {
            int off = 0;
            bool now = pend[i].pos < p1;
            if (warpOn) {
                now = pend[i].pos < p1 + 0.05;
                if (now) { off = warpFrame(pend[i].pos); if ((pend[i].type & 7) == ev::OFF) off = std::max(off - 2, warpFrame(pend[i].from) + 1); now = off < n; }
            } else if (now) {
                // Summing block lengths can put an integer sample just below itself.
                // Keep a note on the next boundary for the next block, too.
                off = int(std::floor(std::max(-1e9, (pend[i].pos - p0) * sps) + 1e-6));
                now = off < n;
            }
            if (now) {
                const Pending& e = pend[i];
                due[nd] = { std::clamp(off, 0, n - 1), e.type, e.t, e.note, e.vel, e.flags, e.pos, e.pat, e.local, e.pass, e.u, e.lead, e.ut, e.layer, e.chord, e.len, e.seq, e.x, e.before, e.from, e.own, e.upVel, e.hers, e.place };
                ++nd;
                pend[i] = pend[--numPending];
            } else ++i;
        }
        // by position, and events at one position (a chord, a bar's first hits) in the order queued: a total order, so every
        // standard library sorts them alike (std::sort leaves ties where it likes: libc++ and libstdc++ parted above 16 events)
        if (warpOn) std::sort(due, due + nd, [](const Due& a, const Due& b) { return a.off != b.off ? a.off < b.off : a.pos != b.pos ? a.pos < b.pos : a.seq < b.seq; });
        else std::sort(due, due + nd, [](const Due& a, const Due& b) { return a.pos < b.pos || (a.pos == b.pos && a.seq < b.seq); });
        inOrder(due, nd);
    }
    fourthAhead(due, nd, nFf, p0, n);
    if (extAny.load(std::memory_order_acquire)) {
        // Follow the transport, not the device clock. Preserve sample continuity
        // over tempo changes and re-anchor on play, seeks and loop wraps.
        extBlockP0 = playing ? p0 : free16;
        const double position = mode == 1 && loopLen16 > 0 ? std::fmod(p0, loopLen16) : p0;
        if (!playing || p0 == 0 || std::fabs(p0 - cameTo) > 1.e-6 || position < n / sps)
            extPlayFrame = std::llround(FreeFormEngine::beatsToSeconds(S, position / 4, outsideBpm()) * sr);
        extCollectAutomation(S, n, p0, p1);
    }

    // The first source opens the room for everyone. With no split keep
    // the original timing (after this block's voices have moved routes).
    earlyStage = false;
    stageBeatsNow = playing ? p0 * .25 : stageSec * S.bpm / 60.;
    stageSecNow = stageSec;
    for (int t = 0; t < S.nTracks; ++t) if (auto* vp = stageVoices[t].get()) {
        const Track& tr = S.tracks[size_t(t)];
        if (!S.stage.here || !stageRoom || S.outOf(tr) != S.stage.bus) {
            if (vp->active) vp->reset();
            continue;
        }
        const bool was = vp->active;
        vp->begin(tr, S.stage.on && !stageVoices[t].due(), stagers[t] && stagers[t]->standing(), sampleClock > 0, sr, n);
        if (was && !vp->active && pdcVoiceSend[t]) pdcVoiceSend[t]->reset();
        earlyStage |= vp->active;
    }
    if (earlyStage) beginStage(n);
    int pos = 0, di = 0, mj = 0, fi = 0;
    const uint64_t end = sampleClock + uint64_t(n);
    const int recT = rs.state > 0 && rs.track >= 0 ? rs.track : -1;
    for (;;) {
        while (di < nd && (due[di].type & 7) == ev::OFF && !S.tracks[size_t(due[di].t)].seq.patched && struckOver(due[di])) { if (due[di].layer < 0) trk[size_t(playsOn[due[di].t])].struck.close(due[di].note, due[di].own, false, std::clamp(due[di].off, 0, n - 1), due[di].vel, due[di].t); ++di; } // (nothing happens there but its key: the span is not cut for it)
        const int nextDue = di < nd ? due[di].off : n;
        const int nextMidi = mj < numMidi ? std::clamp(midi[mj].offset - outBase0, 0, n - 1) : n;
        const int nextFf = fi < nFf ? std::clamp(ffMidiBuf[size_t(fi)].offset, 0, n - 1) : n;
        int li = -1;
        uint64_t la = end;
        for (int q = 0; q < numLive; ++q) if (liveQ[q].at < la) { la = liveQ[q].at; li = q; }
        const int nextLive = li >= 0 ? int(std::max<uint64_t>(la, sampleClock + uint64_t(pos)) - sampleClock) : n;
        const int next = std::min(std::min(nextDue, nextMidi), std::min(nextLive, nextFf));
        if (anyStruck && next > pos + graph::lag && n > pos + graph::lag) { // (a cord strikes a track's pads: a little at a time, so that a stroke is always as late, whatever the block)
            renderSpan(pos, pos + graph::lag);
            blockPos = pos += graph::lag;
            if (playing) pos16 = p0 + pos / sps;
            continue;
        }
        if (next >= n) break;
        renderSpan(pos, next);
        pos = std::max(pos, next);
        blockPos = pos;
        if (playing) pos16 = p0 + pos / sps; // so live notes record at the right place
        if (nextFf <= nextDue && nextFf <= nextMidi && nextFf <= nextLive && fi < nFf) {
            const FreeMidiEvent& fe = ffMidiBuf[size_t(fi++)];
            if (fe.track >= 0 && fe.track < numTracks) {
                TrackRt& frt = trk[size_t(fe.track)];
                const int instrument = playsOn[fe.track];
                auto& in = trk[size_t(instrument)];
                switch (fe.kind) {
                case FreeMidiEvent::NoteOn: // (a clip's note is written, and has a place and a length as a pattern's has)
                    striking.own = fe.own; frt.nextPos = std::max(0., fe.at); frt.nextLen = -fe.len;
                    extPushMidi(fe.track, pos, 0x90, uint8_t(fe.note & 127), uint8_t(std::clamp(fe.value, 1, 127)), true);
                    noteOn(fe.track, fe.note, fe.value, 0, -1, -2, -1, -1);
                    striking = {}; frt.nextPos = -1; frt.nextLen = 0;
                    break;
                case FreeMidiEvent::NoteOff:
                    extPushMidi(fe.track, pos, 0x80, uint8_t(fe.note & 127), uint8_t(std::clamp(fe.value, 0, 127)), true);
                    noteOff(fe.track, fe.note, fe.value, fe.own);
                    break;
                case FreeMidiEvent::Bend: {
                    in.clipBend(fe.bend);
                    const int bend14 = std::clamp(int(std::lround(fe.bend * 8192.0)) + 8192, 0, 16383);
                    extPushMidi(fe.track, pos, 0xE0, uint8_t(bend14 & 127), uint8_t((bend14 >> 7) & 127), true);
                    break;
                }
                case FreeMidiEvent::Cc:
                    extPushMidi(fe.track, pos, 0xB0, uint8_t(fe.note & 127), uint8_t(std::clamp(fe.value, 0, 127)), true);
                    if (fe.note == 1) in.clipWheel(float(fe.value) / 127.f);
                    else if (fe.note == 121) resetControllers(instrument);
                    else if (fe.note == 11) in.clipExpression(S.tracks[size_t(instrument)], int16_t(fe.value + 1));
                    else if (fe.note == 64) {
                        TrackRt::Clip::write(in.clip.pedal, in.pedal, float(fe.value) / 127.f);
                        in.sustain = fe.value >= 64;
                        releaseWaiting(instrument);
                    } else if (fe.note == 7) frt.lane[LD_LEVEL] = float(fe.value);
                    else if (fe.note == 10) frt.lane[LD_PAN] = float(fe.value);
                    break;
                }
            }
            continue;
        }
        if (nextLive <= nextDue && nextLive <= nextMidi && li >= 0) {
            const LiveEv e = liveQ[li];
            liveQ[li] = liveQ[--numLive];
            if (e.flags & NOTE_POSTED) { if (e.type == ev::ON) postOn(e.t, e.note, e.vel); else postOff(e.t, e.note); }
            else if (e.type == ev::ON) {
                extPushMidi(e.t, pos, 0x90, uint8_t(e.note & 127), uint8_t(std::clamp(int(e.vel), 1, 127)));
                striking = { .own = e.own, .src = e.src };
                if (e.layer >= 0) noteOnLayer(e.t, e.layer, e.note, e.vel, e.flags); else noteOn(e.t, e.note, e.vel, e.flags);
                striking = {};
            } else {
                extPushMidi(e.t, pos, 0x80, uint8_t(e.note & 127), uint8_t(std::clamp(int(e.vel), 0, 127)));
                if (e.layer >= 0) noteOffLayer(e.t, e.layer, e.note, e.vel, e.own);
                else noteOff(e.t, e.note, e.vel, e.own);
            }
            continue;
        }
        if (nextMidi <= nextDue) {
            const MidiEvent& me = midi[mj++];
            if (extAny.load(std::memory_order_acquire)) {
                const uint8_t mtype = me.status & 0xF0;
                if (mtype == 0x90 || mtype == 0x80 || mtype == 0xB0 || mtype == 0xE0) {
                    const int ch = (me.status & 15) + 1;
                    int targets[numTracks];
                    const int nt = channelTracks(ch, targets);
                    for (int k = 0; k < nt; ++k) extPushMidi(targets[k], pos, me.status, me.d1, me.d2);
                }
            }
            handleMidi(me);
            continue;
        }
        const Due& e = due[di++];
        const int type = e.type & 7;
        TrackRt& rt = trk[size_t(std::clamp(int(e.t), 0, numTracks - 1))];
        // Only scored strokes travel down patch leads. Live fingers keep their own
        // destination. The same stroke id releases every copy on the same sample.
        if (type == ev::ON || type == ev::OFF || type == ev::HR) {
            const auto play = [&](int target) {
                TrackRt& dest = trk[size_t(target)];
                const int sound = target == e.t ? e.pat - 1 : -1;
                switch (type) {
                case ev::ON:
                    extPushMidi(target, pos, 0x90, uint8_t(e.note & 127), uint8_t(std::clamp(int(e.vel), 1, 127)), true);
                    striking = { e.own, e.from, e.upVel, true, 0, e.hers };
                    dest.nextX = e.x;
                    if (e.layer >= 0) noteOnLayer(target, e.layer, e.note, e.vel, e.flags, sound, e.u, e.ut, e.lead);
                    else {
                        dest.nextLen = e.len; dest.nextPos = std::max(0., e.from); dest.nextPlace = e.place;
                        noteOn(target, e.note, e.vel, e.flags, sound, e.u, e.ut, e.lead);
                        dest.nextLen = 0; dest.nextPos = -1; dest.nextPlace = -1;
                    }
                    dest.nextX = -1;
                    striking = {};
                    break;
                case ev::OFF: // (vel: its release velocity)
                    extPushMidi(target, pos, 0x80, uint8_t(e.note & 127), uint8_t(std::clamp(int(e.vel), 0, 127)), true);
                    if (e.layer >= 0) { noteOffLayer(target, e.layer, e.note, e.vel, e.own); break; }
                    dest.nextPos = std::max(0., e.pos + double(e.len)); // (where its end is written. A finger lifted off a written note is a gesture too: back to the note under it)
                    noteOff(target, e.note, e.vel, e.own);
                    dest.nextPos = -1;
                    break;
                case ev::HR: hardRestart(target, e.layer); break;
                }
            };
            const auto& seq = S.tracks[size_t(e.t)].seq;
            if (!seq.patched) {
                play(e.t);
                if (type == ev::ON && S.tracks[size_t(e.t)].stands >= 0) rt.stepHits |= 1 << (e.note & 15);
            }
            else if (!seq.stopped && (type == ev::OFF || !handMuted(e.t))) {
                for (int t = 0; t < S.nTracks; ++t) {
                    if (!((seq.outputs >> t) & 1u)) continue;
                    // A second pattern on the same instrument goes through Hands.
                    play(playsOn[e.t] == t ? e.t : t);
                    if (type == ev::ON) rt.stepHits |= 1 << (e.note & 15);
                }
            }
            continue;
        }
        switch (type) {
        case ev::STEP:
            rt.stepHits = 0;
            rt.playStep = e.pat >= 0 ? e.local : -1;
            rt.playPass = e.pat >= 0 ? int(e.pass) : 0; rt.playBefore = int(e.before);
            if (e.chord != 0xFFFF) { rt.chordRoot = e.chord & 15; rt.chordTones = e.chord >> 4; }
            applyLanes(e.t, e.pat, e.local, e.pass, e.pos, e.len);
            break;
        case ev::BEAT:
            if (e.note && rs.state == 1) { rs.state = 2; rs.len = 0; recStartAt = pos; }
            if (metro || ar.state == 1) click = e.note ? 2 : 1; // (an AUDIO take's count-in clicks, metronome or not)
            if (click) clickAt = pos;
            break;
        case ev::MUTE: rt.muteHold = -1; scenePending = -1; quietHands(); break;
        default: break;
        }
    }
    renderSpan(pos, n);
    if (!notesOnly) extRunInstruments(0, n);
    blockPos = n;
    lossStart = p0;
    lossSps = sps;
    if (playing) {
        pos16 = p1;
        freeForm.advance(ffSec1, ffBeat1);
    }
    else free16 += n / sps;
    expectedPos = p1;
    cameTo = playing ? p1 : -1;

    tapFrames = notesOnly ? 0 : n;
    if (!notesOnly) mix(mainL, mainR, trackOuts, n);
    else {
        std::fill_n(mainL, n, 0.f);
        std::fill_n(mainR, n, 0.f);
        if (trackOuts != nullptr) for (int ch = 0; ch < 2 * numTracks; ++ch) if (trackOuts[ch] != nullptr) std::fill_n(trackOuts[ch], n, 0.f);
    }

    if (playing && extAny.load(std::memory_order_acquire)) extPlayFrame += n;

    // capture: the tape, and a resample of the master or one track
    if (!tape.empty()) {
        for (int i = 0; i < n; ++i) {
            tape[tapePos] = int16_t(std::lrintf(clampf((mainL[i] + mainR[i]) * 0.5f, -1, 1) * 32767));
            if (++tapePos == tape.size()) tapePos = 0;
        }
        tapeWrite.store(tapePos, std::memory_order_release);
        tapeLen.store(std::min(tape.size(), tapeLen.load(std::memory_order_relaxed) + size_t(n)), std::memory_order_release);
    }
    if (rs.state == 2 && (recT < 0 || notesOnly || recT >= S.nTracks)) {
        const int from = recStartAt >= 0 ? recStartAt : 0;
        for (int i = from; i < n && rs.len < rs.cap; ++i) {
            rs.buf[rs.len++] = recT < 0 ? (mainL[i] + mainR[i]) * 0.5f : 0.f;
        }
        if (rs.len >= rs.cap) { rsLen = rs.len; rsTrack = rs.track; rs.state = 0; rsDone.store(true, std::memory_order_release); }
    }
    recStartAt = -1;
    // ---- the AUDIO track's recorder (section 44): from the first sample on (or past) the punch-in, to the punch-out
    {
        float pk = 0;
        if (inL != nullptr) for (int i = 0; i < n; ++i) pk = std::max(pk, std::max(std::fabs(inL[i]), std::fabs(inR != nullptr ? inR[i] : inL[i])));
        inPk = std::max(inPk * s88m::pow(0.85f, float(n) / 2048), pk);
        if (ar.state != 0 && playing && mode == 1) {
            const double in16 = double(ar.inBar) * 16, out16 = ar.outBar >= 0 ? double(ar.outBar) * 16 : -1;
            // what comes in was played to what was heard: the PDC's delay and the interface's round trip behind the
            // transport (section 69; 61.5), so each frame is placed that much earlier on the song
            const int late = pdcTotal.load(std::memory_order_relaxed) + loopLate();
            for (int i = 0; i < n; ++i) {
                double wrap = 0;
                const double at = warpOn ? warp.pos(warpX + double(i - late)) : p0 + double(i - late) / sps;
                const bool before = late > 0 && (warpOn ? at < -1e-9 : p0 * sps + double(i - late) < -1e-6); // (before the song: what played before it)
                if (before && ar.state == 1) continue;
                const double s = before ? ar.was : songSteps(ar.track, at, wrap); // (recording, and the song back at its first bar: the end of the pass before, still coming in)
                if (s < 0) continue;
                auto past = [&](double bar16) { return warpOn ? warp.scale * (warp.map->at(s) - warp.map->at(bar16)) : (s - bar16) * sps; }; // (samples since a bar of the song)
                if (ar.state == 1) {
                    double d = past(in16);
                    if (std::fabs(d - std::round(d)) < 1e-4) d = std::round(d);
                    if (d < 0 || d >= sps * 16) continue; // (not yet; or the place came round past it: a loop)
                    ar.state = 2; ar.len = 0; ar.bent = warpOn;
                }
                if (out16 >= 0) { double d = past(out16); if (std::fabs(d - std::round(d)) < 1e-4) d = std::round(d); if (d >= 0 && d < sps * 16) { runCommand({ Command::AudioRecStop }); break; } }
                if (ar.was >= 0 && s < ar.was - 1 && ar.passes < int(ar.pass.size())) { // (the song went back: a pass begins, at the bar it went back to)
                    const double on = -past(std::round(s / 16) * 16), d = std::fabs(on) <= late + n + 1 ? on : 0; // (to that bar: ahead by the lateness, or behind by what the block ran over)
                    ar.pass[size_t(ar.passes++)] = uint32_t(std::max(0L, long(ar.len) + std::lround(d)));
                }
                ar.was = s;
                const float l = inL != nullptr ? inL[i] : 0.f, r = inR != nullptr ? inR[i] : l;
                if (!ar.sink->put(l, r)) { runCommand({ Command::AudioRecStop }); break; }
                if (++ar.len >= ar.cap) { runCommand({ Command::AudioRecStop }); break; }
            }
        }
    }
    if (!notesOnly) lagMeters(n);
    hush(n);
    sampleClock += uint64_t(n);
    publishedClock.store(sampleClock, std::memory_order_relaxed);

    // status
    const float decay = s88m::pow(0.85f, float(n) / 2048);
    float pl = 0, pr = 0;
    for (int i = 0; i < n; ++i) { pl = std::max(pl, std::fabs(mainL[i])); pr = std::max(pr, std::fabs(mainR[i])); }
    st.nTracks = S.nTracks;
    st.masterLR[0] = std::max(st.masterLR[0] * decay, pl);
    st.masterLR[1] = std::max(st.masterLR[1] * decay, pr);
    st.meters[numTracks] = std::max(st.masterLR[0], st.masterLR[1]);
    st.hostTuned = hostTuned && !S.retuned;
    st.hostClock = host.valid && syncToHost.load(std::memory_order_relaxed);
    static_assert(sizeof st.hostTuning == sizeof hostTuneName);
    if (st.hostTuned) std::memcpy(st.hostTuning, hostTuneName, sizeof hostTuneName);
    else st.hostTuning[0] = 0;
    st.slots = st.voices = 0;
    st.slotsMax = poolSize();
    for (int t = 0; t < numTracks; ++t) { // (section 35: the pad strips' and the groups' meters)
        st.mix.pads[t] = t < S.nTracks ? S.tracks[size_t(t)].pads() : minPads;
        for (int p = 0; p < maxPads; ++p) { st.mix.padPeak[t][p] = (padSplit[t] >> p) & 1 ? std::max(st.mix.padPeak[t][p] * decay, padPeaks[t][p]) : 0.f; padPeaks[t][p] = 0; }
        if (t >= S.nTracks) st.mix.dynGr[t] = 0;
        if (notesOnly && t < S.nTracks) for (const InsertSlot& s : S.tracks[size_t(t)].inserts) s.at->prog.store(-1, std::memory_order_relaxed);
    }
    for (int g = 0; g < numBuses; ++g) { st.mix.busPeak[g] = g < S.nBuses ? std::max(st.mix.busPeak[g] * decay, busPeaks[g]) : 0.f; busPeaks[g] = 0; }
    for (int t = 0; t < numTracks; ++t) {
        st.meters[t] = std::max(st.meters[t] * decay, peaks[t]);
        voicePulse(t, decay);
        st.slots += st.pool[t];
        st.stolen[t] = trk[size_t(t)].stolen;
        st.snd[t] = trk[size_t(t)].snd;
        st.playStep[t] = trk[size_t(t)].playStep;
        st.stepHits[t] = trk[size_t(t)].stepHits;
        st.playPass[t] = trk[size_t(t)].playPass; st.playBefore[t] = trk[size_t(t)].playBefore;
        st.cur[t] = trk[size_t(t)].cur;
        st.queued[t] = trk[size_t(t)].queued;
    }
    st.waitingSong = waiting ? waiting->performance : st.loopSong;
    st.playing = playing;
    st.rec = rec;
    st.fill = fill;
    st.metro = metro;
    st.mode = mode;
    st.bpm = bpm;
    st.scenePending = scenePending;
    {
        long into = 0;
        const long bar = long(std::floor((playing ? pos16 : double(startBar) * 16) / 16 + 1e-9));
        st.section = mode == 1 ? S.sectionAt(bar, into) : -1;
        st.scene = st.section >= 0 ? S.sections[size_t(st.section)].scene : mode == 0 ? loopSceneIdx : -1;
    }
    const double loopLen = double(S.loop[1] - S.loop[0]) * 16;
    st.posSteps = playing ? (mode == 1 ? std::fmod(pos16, loopLen) : pos16) : 0;
    st.bar = int(std::floor(st.posSteps / 16));
    st.autos = lanes.many; st.autosOn = playing ? lanes.on : 0;
    std::copy_n(lanes.value, lanes.many, st.autosAt);
    st.resample = rs.state;
    st.audioRec = ar.state; st.audioRecTrack = ar.state ? ar.track : -1; st.audioRecIn = ar.inBar; st.audioRecFrames = long(ar.len);
    st.inPeak = inPk;
    st.loopMonitor = looper.monitoring();
    st.clockIn = clkInWas;
    st.clockInLock = clkInWas && clkIn.locked(double(clkInFrames) / std::max(1.0, sr));
    st.clockInBpm = clkInWas ? float(std::round(clkIn.bpm() * 10) / 10) : 0;
    st.loopSel = loopSel; st.loopCc = loopCc; st.loopLearn = loopLearn;
    st.reduction = st.mix.limiterGr;
    if (ONE_THREAD) shown = false; // (status() shows it, if anybody asks before the next block)
    else {
        show();
        sbuf[sBack] = st;
        sBack = sLatest.exchange(sBack | 4, std::memory_order_acq_rel) & 3;
    }
}

void Engine::readTape(double secsBack, double secsLen, std::vector<float>& out) const {
    out.clear();
    if (tape.empty()) return;
    const size_t total = tape.size(), have = tapeLen.load(std::memory_order_acquire), w = tapeWrite.load(std::memory_order_acquire);
    const size_t n = std::min(size_t(std::max(0.0, secsLen) * sr), have), back = std::min(size_t(std::max(0.0, secsBack) * sr), have);
    out.resize(n);
    for (size_t i = 0; i < n; ++i) out[i] = tape[(w + total - back + i) % total] / 32767.f;
}

void Engine::tapeEnvelope(float* out, int cols) const { // peaks of the tape, oldest first, for drawing
    std::fill(out, out + cols, 0.f);
    if (tape.empty() || cols <= 0) return;
    const size_t total = tape.size(), w = tapeWrite.load(std::memory_order_acquire), per = total / size_t(cols);
    for (int c = 0; c < cols; ++c) {
        float pk = 0;
        const size_t s0 = w + size_t(c) * per;
        for (size_t i = 0; i < per; i += 64) pk = std::max(pk, float(std::abs(int(tape[(s0 + i) % total]))) / 32767.f);
        out[c] = pk;
    }
}

uint32_t Engine::tabletopThrow(int track, int insert, int what, tabletop::Pose at, tabletop::Vec v, tabletop::Vec spin, int one) {
    InsertProc* p = insertOf(track, insert);
    tabletop::Unit* u = p ? p->tabletopHand() : nullptr;
    if (!u) return 0;
    if (!u->moves()) {
        // First throw in a previously static room, on the command thread.
        const Need need = tabletop::bodiesNeed();
        if (!heap::more(need.most(), need.piece)) return 0;
    }
    return u->toss(what, at, v, spin, one);
}
tabletop::Unit::Lain Engine::tabletopLies(int track, int insert, uint32_t toss) {
    if (InsertProc* p = insertOf(track, insert)) if (const tabletop::Unit* u = p->tabletopUnit()) return u->lain(toss);
    return {};
}
std::vector<double> Engine::tabletopBroken(int track, int insert, int slot) {
    if (InsertProc* p = insertOf(track, insert)) if (const tabletop::Unit* u = p->tabletopUnit()) return u->broken(slot);
    return {};
}
std::vector<float> Engine::tabletopWorn(int track, int insert, int slot) {
    if (InsertProc* p = insertOf(track, insert)) if (const tabletop::Unit* u = p->tabletopUnit()) return u->worn(slot);
    return {};
}

} // namespace s88
