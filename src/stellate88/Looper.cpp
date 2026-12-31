// THE LOOPER (docs/STELLATE88.md section 61): see Looper.h.
#include "Looper.h"
#include "Tempo.h"
#include <algorithm>
#include <cmath>
#include <cstring>

namespace s88 {

const char* const LOOP_ACT_NAMES[LA_COUNT] = { "REC", "PLAY", "DUB", "STOP", "CYCLE", "UNDO", "REDO", "CLEAR", "HALF", "DOUBLE", "REVERSE", "ORIGINAL", "REPHASE", "STOP_LOSS" };
const char* const LOOP_STATE_NAMES[6] = { "EMPTY", "ARMED", "REC", "PLAY", "DUB", "STOP" };

int loopActIndex(const char* name) {
    if (name == nullptr) return -1;
    for (int i = 0; i < LA_COUNT; ++i) if (std::strcmp(name, LOOP_ACT_NAMES[i]) == 0) return i;
    return -1;
}

namespace {
constexpr long JOB_CHUNK = 65536; // frames an UNDO or a REDO swaps back a block (a 30 s loop at 48 kHz: 22 blocks)
inline int16_t q16(float x) { x = x < -1.f ? -1.f : x > 1.f ? 1.f : x; return int16_t(std::lround(x * 32767.f)); }
inline float f16(int16_t v) { return float(v) * (1.f / 32767.f); }
inline bool bit(const uint64_t* b, long f) { return ((b[f >> 6] >> (f & 63)) & 1u) != 0; }
inline void setBit(uint64_t* b, long f) { b[f >> 6] |= uint64_t(1) << (f & 63); }
} // namespace

void Looper::setPages(int k, void* mem, long frames) {
    if (ok(k) && mem != nullptr && L[k].cap > 0) L[k].memory.attach(static_cast<int16_t*>(mem), std::min(frames, L[k].cap));
}

void Looper::setBuffers(int k, void* mem, long cap, bool pages) {
    if (!ok(k)) return;
    Loop& l = L[k];
    if (mem == nullptr) { // (given back: not if it has begun again meanwhile)
        if (l.state != LP_EMPTY || l.pend >= 0 || l.canUndo || l.canRedo) return;
        l.buf = l.undo = nullptr; l.touched = nullptr; l.cap = 0;
        l.memory.attach(nullptr, 0);
        return;
    }
    if (cap <= 0) return;
    l.buf = static_cast<int16_t*>(mem);
    l.undo = l.buf + 2 * cap;
    l.touched = reinterpret_cast<uint64_t*>(l.buf + 4 * cap);
    l.cap = cap;
    l.memory.attach(pages ? reinterpret_cast<int16_t*>(l.touched + loopUndoLayers * l.words()) : nullptr, cap);
    l.state = LP_EMPTY; l.pend = -1; l.len = 0; l.steps = 0; l.job = -1;
    l.rev = l.free = l.oneBar = l.waitStart = false;
    resetUndo(l, false);
}

// the UNDO stack emptied: as many layer slots as fit the undo buffer at this length (8 at most); base: UNDO under them
// empties the loop (the first recording)
void Looper::resetUndo(Loop& l, bool base) {
    l.memory.reset();
    l.nSlots = int(std::clamp(l.len > 0 ? l.cap / l.len : 1L, 1L, long(loopUndoLayers)));
    l.lay0 = l.nApplied = l.nRedo = l.dubSlot = l.jobSlot = 0;
    l.baseOn = base; l.baseUndone = false;
    flags(l);
}

void Looper::flags(Loop& l) {
    l.canUndo = l.nApplied > 0 || (l.baseOn && !l.baseUndone);
    l.canRedo = l.baseUndone || l.nRedo > 0;
}

void Looper::reset() {
    for (Loop& l : L) {
        l.state = LP_EMPTY; l.pend = -1; l.len = 0; l.steps = 0; l.job = -1; l.peak = 0; l.pos = 0; l.inputPeak = 0; l.captureSteps = 0;
        l.rev = l.free = l.oneBar = l.waitStart = false;
        l.internal = l.armBar = false;
        l.level = l.fade = 1;
        l.track = -1;
        l.gainL = l.gainR = l.wet = l.monitorL = l.monitorR = -1;
        l.listen = l.live = l.lastL = l.lastR = 0;
        l.playedL = l.playedR = l.release = 0;
        l.start16 = l.recAt = l.headOffset = 0;
        l.headRate = 1;
        resetUndo(l, false);
        ++l.ver;
    }
    monitor = false;
    tempoReq = 0;
}

bool Looper::hasContent() const {
    for (const Loop& l : L) if (l.state != LP_EMPTY && l.state != LP_ARMED && !(l.state == LP_REC && l.free)) return true;
    return false;
}

bool Looper::active() const {
    if (tempoReq > 0 || monitor) return true;
    for (const Loop& l : L) if (l.live > 0 || l.listen > 0 || l.release > 0) return true;
    for (const Loop& l : L) if (l.buf != nullptr && (l.state != LP_EMPTY || l.job >= 0)) return true;
    return false;
}

// a new layer on the stack (the layers taken off are gone; the stack full, its oldest goes, and with it the way back
// to the first recording)
void Looper::startDub(Loop& l) {
    l.memory.reset();
    l.nRedo = 0; l.baseUndone = false;
    if (l.nApplied >= l.nSlots) { l.lay0 = (l.lay0 + 1) % l.nSlots; --l.nApplied; l.baseOn = false; }
    l.dubSlot = (l.lay0 + l.nApplied) % l.nSlots;
    std::memset(l.touched + size_t(l.dubSlot) * l.words(), 0, (size_t(l.len) / 64 + 1) * sizeof(uint64_t));
    ++l.nApplied;
    l.state = LP_DUB;
    flags(l);
}

// the first recording done: `frames` of it, `steps` long on the song, then `next` (PLAY, DUB or STOP)
void Looper::endRec(Loop& l, long frames, double steps, int next) {
    l.pend = -1; l.oneBar = false; l.free = false; l.captureSteps = 0;
    if (frames <= 0 || steps < 1) { l.state = LP_EMPTY; l.len = 0; l.steps = 0; return; }
    l.len = std::min(frames, l.len);
    l.steps = steps;
    l.state = LP_PLAY;
    resetUndo(l, true);
    ++l.ver;
    if (next == LP_DUB) startDub(l);
    else if (next == LP_STOP) l.state = LP_STOP;
}

// a free loop done (the transport stopped): its length a power of two of bars (a quarter bar at least) whose tempo
// falls in 80..160; the tempo asked for, the loop waiting for the transport
void Looper::finishFree(Loop& l, double sr) {
    l.pend = -1; l.oneBar = false; l.free = false; l.captureSteps = 0;
    if (l.len < long(sr * 0.25)) { l.state = LP_EMPTY; l.len = 0; return; }
    const double secs = double(l.len) / sr;
    double steps = 16, bpm = 60.0 * (steps / 4) / secs;
    while (bpm < 80 && steps < 16 * 64) { steps *= 2; bpm *= 2; }
    while (bpm >= 160 && steps > 4) { steps /= 2; bpm /= 2; }
    bpm = bpmIn(std::round(bpm * 100) / 100);
    l.steps = steps;
    l.state = LP_PLAY;
    resetUndo(l, true);
    ++l.ver;
    l.waitStart = true;
    tempoReq = bpm;
}

bool Looper::act(int k, int a, bool playing, bool canFree, double sr, bool internal, int inputSteps) {
    if (!ok(k)) return false;
    rate = sr;
    Loop& l = L[k];
    if (a == LA_CYCLE) a = l.state == LP_EMPTY || l.state == LP_ARMED ? LA_REC : l.state == LP_PLAY ? LA_DUB : LA_PLAY;
    const bool has = l.len > 0 && (l.state == LP_PLAY || l.state == LP_DUB || l.state == LP_STOP);
    switch (a) {
    case LA_ARM_BAR:
    case LA_REC:
        if (l.buf == nullptr) return false;
        if (l.state == LP_EMPTY) {
            l.pend = -1; l.oneBar = false; l.captureSteps = 0; l.job = -1; l.rev = false; l.len = 0; l.waitStart = false;
            resetUndo(l, false);
            l.internal = internal;
            l.armBar = a == LA_ARM_BAR;
            // Latch the requested input duration on arm. Zero leaves the footswitch in charge.
            if (!internal) l.captureSteps = std::clamp(inputSteps, 0, 64);
            if (!internal && !l.captureSteps && canFree && !hasContent()) { l.state = LP_REC; l.free = true; return false; } // (its length sets the tempo)
            l.state = LP_ARMED; l.free = false;
            return canFree; // (stopped, with loops playing: the transport starts, and the recording with its first bar)
        }
        if (l.state == LP_ARMED) { l.oneBar = !l.oneBar; return false; } // (pressed again before the bar: one bar of it)
        if (l.state == LP_REC) return act(k, LA_PLAY, playing, canFree, sr);
        return false;
    case LA_PLAY:
        if (l.state == LP_ARMED) { l.oneBar = true; return false; }
        if (l.state == LP_REC) {
            if (l.free) { finishFree(l, sr); return tempoReq > 0; }
            l.pend = LP_PLAY; return false;
        }
        if (l.state == LP_DUB) { l.state = LP_PLAY; l.pend = -1; ++l.ver; return false; }
        if (l.state == LP_PLAY) { l.pend = -1; return false; } // (a STOP waiting for the bar, taken back)
        if (l.state == LP_STOP) { if (playing) l.pend = LP_PLAY; else { l.state = LP_PLAY; l.pend = -1; return canFree; } }
        return false;
    case LA_DUB:
        if (l.state == LP_REC) { if (l.free) { finishFree(l, sr); l.pend = LP_DUB; return tempoReq > 0; } l.pend = LP_DUB; return false; }
        if ((l.state == LP_PLAY || l.state == LP_STOP) && l.job < 0 && l.len > 0) { l.internal = internal; startDub(l); l.pend = -1; }
        return false;
    case LA_STOP_LOSS:
        // The rack stop is immediate. A normal footswitch stop waits for the grid.
        if (!internal) return false;
        l.pend = -1;
        l.waitStart = l.oneBar = false;
        l.captureSteps = 0;
        l.memory.interrupt();
        if (l.state == LP_ARMED || l.state == LP_REC) {
            l.state = LP_EMPTY;
            l.len = 0;
            l.steps = 0;
        } else if (l.state == LP_PLAY || l.state == LP_DUB) {
            if (l.state == LP_DUB) ++l.ver;
            l.state = LP_STOP;
        }
        return false;
    case LA_STOP:
        if (l.state == LP_ARMED) { l.state = LP_EMPTY; l.oneBar = false; return false; }
        if (l.state == LP_REC) { if (l.free) { finishFree(l, sr); l.pend = LP_STOP; return false; } l.pend = LP_STOP; return false; }
        if (l.state == LP_DUB) { l.state = LP_PLAY; ++l.ver; }
        if (l.state == LP_PLAY) { if (playing) l.pend = LP_STOP; else l.state = LP_STOP; }
        else if (l.state == LP_STOP) l.pend = -1;
        return false;
    case LA_REPHASE: l.memory.motion.restart(); return false;
    case LA_ORIGINAL: l.memory.reset(); return false;
    case LA_UNDO:
        l.memory.reset();
        if (l.state == LP_DUB) { l.state = LP_PLAY; ++l.ver; }
        if (l.job >= 0 || !has) return false;
        if (l.nApplied > 0) { --l.nApplied; ++l.nRedo; l.jobSlot = (l.lay0 + l.nApplied) % l.nSlots; l.job = 0; }
        else if (l.baseOn && !l.baseUndone) { l.baseUndone = true; l.state = LP_EMPTY; l.pend = -1; ++l.ver; } // (the first recording itself: the loop empty, its frames kept for REDO)
        flags(l);
        return false;
    case LA_REDO:
        l.memory.reset();
        if (l.job >= 0 || l.len <= 0) return false;
        if (l.baseUndone) { if (l.state != LP_EMPTY) return false; l.baseUndone = false; l.state = LP_PLAY; ++l.ver; }
        else if (l.nRedo > 0 && has) { l.jobSlot = (l.lay0 + l.nApplied) % l.nSlots; ++l.nApplied; --l.nRedo; l.job = 0; }
        flags(l);
        return false;
    case LA_CLEAR:
        if (l.state == LP_PLAY || l.state == LP_DUB) l.release = 1;
        l.captureSteps = 0;
        l.armBar = false;
        l.peak = l.pos = l.inputPeak = 0;
        l.state = LP_EMPTY; l.pend = -1; l.len = 0; l.steps = 0; l.job = -1;
        l.rev = l.free = l.oneBar = l.waitStart = false;
        resetUndo(l, false);
        ++l.ver;
        return false;
    case LA_HALF:
        if (!has || l.job >= 0 || l.steps < 8 || l.len < 2) return false;
        if (l.state == LP_DUB) l.state = LP_PLAY;
        l.steps /= 2; l.len /= 2;
        resetUndo(l, false); // (the layers' undo was the whole length's)
        ++l.ver;
        return false;
    case LA_DOUBLE:
        if (!has || l.job >= 0 || l.len * 2 > l.cap) return false;
        if (l.state == LP_DUB) l.state = LP_PLAY;
        std::memcpy(l.buf + 2 * l.len, l.buf, size_t(l.len) * 2 * sizeof(int16_t));
        l.len *= 2; l.steps *= 2;
        resetUndo(l, false);
        ++l.ver;
        return false;
    case LA_REVERSE:
        if (!has) return false;
        l.rev = !l.rev;
        ++l.ver;
        return false;
    default: return false;
    }
}

void Looper::transportStarted(double at) {
    for (Loop& l : L) {
        if (l.state == LP_REC && l.free) { const int next = l.pend; finishFree(l, rate); if (next == LP_DUB && l.state == LP_PLAY) startDub(l); }
        if (l.waitStart) { l.start16 = at; l.waitStart = false; if (l.pend == LP_DUB && l.state == LP_PLAY) startDub(l); if (l.pend == LP_STOP) l.state = LP_STOP; l.pend = -1; }
    }
}

void Looper::transportStopped(double at, double sps) {
    for (Loop& l : L) {
        if (l.state == LP_ARMED && (l.internal || l.captureSteps)) {
            l.state = LP_EMPTY; l.oneBar = false; l.pend = -1;
        }
        if (l.state == LP_REC && !l.free) {
            if (l.captureSteps) {
                // Keep a completed pass at a stop exactly on its end.
                if (at >= l.recAt + l.captureSteps - 1e-9) endRec(l, l.len, l.captureSteps, LP_PLAY);
                else { l.state = LP_EMPTY; l.len = 0; l.pend = -1; l.captureSteps = 0; }
                continue;
            }
            const double bars = std::floor((at - l.recAt) / 16 + 1e-9);
            if (bars >= 1) endRec(l, std::lround(bars * 16 * sps), bars * 16, LP_PLAY);
            else { l.state = LP_EMPTY; l.len = 0; l.pend = -1; l.oneBar = false; }
            continue;
        }
        if (l.state == LP_DUB) { l.state = LP_PLAY; ++l.ver; }
        if (l.pend >= 0 && (l.state == LP_PLAY || l.state == LP_STOP)) { l.state = l.pend == LP_DUB ? LP_PLAY : l.pend; l.pend = -1; }
    }
}

// UNDO or REDO: the layer slot's frames swapped with the loop's, a chunk a block
void Looper::runJob(Loop& l) {
    const long end = std::min(l.len, l.job + JOB_CHUNK);
    const uint64_t* t = l.touched + size_t(l.jobSlot) * l.words();
    int16_t* u = l.undo + 2 * size_t(l.jobSlot) * size_t(l.len);
    for (long f = l.job; f < end; ++f)
        if (bit(t, f)) { std::swap(l.buf[2 * f], u[2 * f]); std::swap(l.buf[2 * f + 1], u[2 * f + 1]); }
    l.job = end >= l.len ? -1 : end;
    if (l.job < 0) ++l.ver;
}

bool Looper::load(int k, const int16_t* pcm, long frames, double steps, double at, bool stopped, unsigned ver, const LossRecall* recall) {
    if (!ok(k)) return false;
    Loop& l = L[k];
    if (l.buf == nullptr || pcm == nullptr || frames <= 0 || frames > l.cap || steps < 1) return false;
    std::memcpy(l.buf, pcm, size_t(frames) * 2 * sizeof(int16_t));
    l.release = 0;
    l.len = frames; l.steps = steps;
    l.headRate = 1; l.headOffset = 0;
    l.start16 = std::isfinite(at) ? at : 0;
    l.state = stopped ? LP_STOP : LP_PLAY; l.pend = -1; l.job = -1; l.pos = 0; l.peak = 0;
    l.rev = l.free = l.oneBar = l.waitStart = false;
    resetUndo(l, false);
    if (recall) l.memory.recall(*recall, frames);
    l.ver = ver;
    return true;
}

void Looper::process(const Ctx& c, const float* inL, const float* inR, float* const* outL, float* const* outR) {
    rate = c.sr;
    for (int k = 0; k < numLoops; ++k) {
        const auto& bus = c.bus[k];
        if (!c.wetL && bus.active != c.lossPass) continue;
        Loop& l = L[k];
        // Undo or song replacement can remove a route during recording. Do not
        // change recording sources under a running head, especially to the mic.
        if (l.internal != bus.active) {
            if (l.state == LP_ARMED || l.state == LP_REC) {
                l.state = LP_EMPTY; l.len = 0; l.pend = -1; l.captureSteps = 0;
            } else if (l.state == LP_DUB) {
                l.state = LP_PLAY; l.pend = -1; ++l.ver;
            }
        }
        if (!bus.active && l.memory.generation) l.memory.reset();
        if (!c.playing || !bus.active || l.state != LP_PLAY || l.job >= 0) l.memory.interrupt();
        if (l.job >= 0) runJob(l);
        float pk = 0, input = 0;
        float* oL = outL[k];
        float* oR = outR[k];
        const float* left = bus.active ? bus.left : inL;
        const float* right = bus.active ? bus.right : inR;
        const double late = bus.active ? c.busLate16 : c.late16;
        // Pivot the new slope at the current read head. Changing speed
        // mid-turn must not seek or invalidate the pass under construction.
        const double speed = bus.active && bus.copy.medium == 1 ? bus.copy.tape.playback * .01 : 1.;
        if (!c.playing || (l.state != LP_PLAY && l.state != LP_DUB) || l.steps <= 0 || !bus.active)
            l.headOffset = 0;
        else if (speed != l.headRate)
            l.headOffset = std::fmod(l.headOffset + (l.headRate-speed)*(c.p0-l.start16), l.steps);
        l.headRate = speed;
        const auto position = [&](double p) {
            return std::fmod((p-l.start16)*speed + l.headOffset, l.steps);
        };
        const double grid = bus.active && !(l.state == LP_ARMED && l.armBar) ? bus.grid : 16;
        const double edgeAt = std::ceil(c.p0 / grid - 1e-9) * grid;
        // First frame on or past the line. The punch-out may be in this same block.
        const auto frame = [&](double at) {
            const double d = (at - c.p0) * c.sps;
            return std::ceil(std::fabs(d - std::round(d)) < 1e-4 ? std::round(d) : d);
        };
        const double edge = c.playing ? frame(edgeAt) : -1;
        double end = l.captureSteps ? frame(l.recAt + l.captureSteps) : -1;
        if (!bus.active) l.inputPeak = 0;
        const bool live = !bus.active && monitor && c.sel == k;
        if (!l.buf && !bus.active && !live && l.live == 0 && l.listen == 0 && l.release == 0) continue;
        const float step = float(200 / c.sr);
        const auto glide = [step, &c](float& x, float to) {
            // With no separate engine buses, the caller switches routes at the block boundary.
            if (!c.monitorL && !c.wetL) { x = to; return; }
            x = x < 0 ? to : x + std::clamp(to - x, -step, step);
        };
        const float level = bus.silent ? 0.f : l.level;
        for (int i = 0; i < c.n; ++i) {
            float xl = left ? left[i] : 0.f, xr = right ? right[i] : xl;
            glide(l.gainL, level * bus.gainL);
            glide(l.gainR, level * bus.gainR);
            glide(l.wet, bus.active ? 1.f : 0.f);
            glide(l.monitorL, bus.silent ? 0.f : bus.gainL);
            glide(l.monitorR, bus.silent ? 0.f : bus.gainR);
            glide(l.listen, bus.monitor ? 1.f : 0.f);
            glide(l.live, live ? 1.f : 0.f);
            if (bus.active) {
                if (!std::isfinite(xl)) xl = 0;
                if (!std::isfinite(xr)) xr = 0;
                input = std::max(input, std::max(std::fabs(xl), std::fabs(xr)));
                l.lastL = std::clamp(xl, -1.f, 1.f);
                l.lastR = std::clamp(xr, -1.f, 1.f);
            }
            if (l.live != 0) {
                const float micL = inL ? inL[i] : 0;
                oL[i] += micL * l.live * l.monitorL;
                oR[i] += (inR ? inR[i] : micL) * l.live * l.monitorR;
            }
            // A disconnected bus fades its last monitored pair without
            // writing it to the take. Playback level never trims the input.
            if (l.listen != 0) {
                (c.monitorL ? c.monitorL : oL)[i] += l.lastL * l.listen * l.monitorL;
                (c.monitorR ? c.monitorR : oR)[i] += l.lastR * l.listen * l.monitorR;
            }
            const auto play = [&](float left, float right) {
                const float wet = c.wetL ? l.wet : 0;
                oL[i] += left * (1 - wet);
                oR[i] += right * (1 - wet);
                if (wet != 0) {
                    c.wetL[i] += left * wet;
                    c.wetR[i] += right * wet;
                }
            };
            // CLEAR invalidates the take immediately. Release just the last
            // audible pair into the delay line, even if the buffers are gone.
            if (l.release > 0) {
                glide(l.release, 0);
                play(l.playedL * l.release, l.playedR * l.release);
            } else {
                l.playedL = l.playedR = 0;
            }
            if (!l.buf) continue;
            if (l.state == LP_REC && l.captureSteps && c.playing && i >= end) {
                endRec(l, l.len, l.captureSteps, l.pend >= 0 ? l.pend : LP_PLAY);
                l.captureSteps = 0;
            }
            if (i == edge) { // ---- the bar line: what waits for it
                if (l.state == LP_ARMED) {
                    l.state = LP_REC; l.start16 = edgeAt - late; l.recAt = edgeAt;
                    if (bus.active) l.captureSteps = bus.length;
                    end = frame(edgeAt + l.captureSteps);
                    l.len = 0; l.pend = l.oneBar ? LP_PLAY : -1; l.oneBar = false;
                } else if (l.state == LP_REC && !l.free && !l.captureSteps) {
                    if (l.pend >= 0) endRec(l, l.len, edgeAt - l.recAt, l.pend);
                } else if (l.pend >= 0 && (l.state == LP_PLAY || l.state == LP_DUB || l.state == LP_STOP)) {
                    const int to = l.pend;
                    l.pend = -1;
                    if (to == LP_DUB) { if (l.job < 0) startDub(l); }
                    else l.state = to;
                }
            }
            if (l.state == LP_REC) {
                if (!l.free && !c.playing) continue;
                if (l.len >= l.cap) { // (full: the bars it has, or a free one as it is)
                    if (l.free) { finishFree(l, c.sr); continue; }
                    const double bars = std::floor((c.p0 + double(i) / c.sps - l.recAt) / 16 + 1e-9);
                    double part = 8; // (a bar longer than the loop's store: the half, the quarter, the eighth.. of it that fits)
                    while (part * c.sps > double(l.len) && part > 1) part /= 2;
                    if (bars >= 1) endRec(l, std::lround(bars * 16 * c.sps), bars * 16, LP_PLAY);
                    else if (part * c.sps <= double(l.len)) endRec(l, std::lround(part * c.sps), part, LP_PLAY);
                    else { l.state = LP_EMPTY; l.len = 0; l.pend = -1; }
                    continue;
                }
                l.buf[2 * l.len] = q16(xl);
                l.buf[2 * l.len + 1] = q16(xr);
                ++l.len;
                continue;
            }
            if ((l.state != LP_PLAY && l.state != LP_DUB) || !c.playing || l.len <= 0 || l.steps <= 0 || l.waitStart) continue;
            // ---- its place: the song's, from its first bar, round its length (a tempo change is a change of speed)
            const double p = c.p0 + double(i) / c.sps;
            double q = position(p);
            if (q < 0) q += l.steps;
            // Accumulated block increments can put an exact splice a tiny
            // fraction of a sample before zero. Wrap before advancing either head.
            if (std::min(q, l.steps - q) * c.sps < 1e-4) q = 0;
            if (bus.active && l.state == LP_PLAY && l.job < 0) {
                l.memory.motion.advance(bus.copy.motion, 1 / c.sps, c.sr);
                // Keep the oscillator on the song clock. Integrate its rate
                // into the next sample's position for both read and copy.
                const double bend = speed * l.memory.motion.playbackDelta();
                l.headOffset += bend / c.sps;
                l.memory.tick(bus.copy, l.buf, l.len, q / l.steps, (speed + bend) / (c.sps * l.steps), c.sr);
            }
            double f = q / l.steps * double(l.len);
            if (std::fabs(f - std::round(f)) < 1e-4) f = std::round(f);
            if (l.rev) { f = double(l.len - 1) - f; if (f < 0) f += double(l.len); }
            long f0 = long(f);
            if (f0 >= l.len) f0 = l.len - 1;
            const long f1 = f0 + 1 < l.len ? f0 + 1 : 0;
            const float fr = float(f - double(f0));
            const auto read = [&](int channel) {
                const auto sample = [&](long frame) {
                    return f16(l.memory.read(l.buf, l.len, frame, channel, bus.copy.listen));
                };
                const float a = sample(f0);
                return a + (sample(f1) - a) * fr;
            };
            const float gain = l.memory.gain(bus.copy.listen);
            float vl = read(0) * gain, vr = read(1) * gain;
            if (l.memory.fading()) { // (a new generation at the seam: the old one heard on, fading into it)
                const auto old = [&](int channel) {
                    const auto sample = [&](long frame) {
                        return f16(l.memory.readOld(l.buf, l.len, frame, channel, bus.copy.listen));
                    };
                    const float a = sample(f0);
                    return (a + (sample(f1) - a) * fr) * l.memory.fadeGain(bus.copy.listen);
                };
                const float w = l.memory.fadeWeight();
                vl += (old(0) - vl) * w;
                vr += (old(1) - vr) * w;
                l.memory.fadeStep();
            }
            l.playedL = vl * (1 - l.listen) * l.gainL;
            l.playedR = vr * (1 - l.listen) * l.gainR;
            play(l.playedL, l.playedR);
            pk = std::max(pk, std::max(std::fabs(vl), std::fabs(vr)) * l.level);
            if (l.state == LP_DUB) { // ---- the layer: the frame under it faded, the input added (its old value kept for UNDO)
                long w = fr < 0.5f ? f0 : f1;
                if (late != 0) { // (the input as late as the output: written where it was heard)
                    double qw = std::fmod(p - late - l.start16, l.steps);
                    if (qw < 0) qw += l.steps;
                    double fw = qw / l.steps * double(l.len);
                    if (l.rev) { fw = double(l.len - 1) - fw; if (fw < 0) fw += double(l.len); }
                    w = std::clamp(long(std::lround(fw)), 0L, l.len - 1);
                }
                uint64_t* t = l.touched + size_t(l.dubSlot) * l.words();
                int16_t* u = l.undo + 2 * size_t(l.dubSlot) * size_t(l.len);
                if (!bit(t, w)) { u[2 * w] = l.buf[2 * w]; u[2 * w + 1] = l.buf[2 * w + 1]; setBit(t, w); }
                l.buf[2 * w] = q16(f16(l.buf[2 * w]) * l.fade + xl);
                l.buf[2 * w + 1] = q16(f16(l.buf[2 * w + 1]) * l.fade + xr);
            }
        }
        if (bus.active) l.inputPeak = std::max(input, l.inputPeak * 0.9f);
        l.peak = std::max(pk, l.peak * 0.9f);
        if ((l.state == LP_PLAY || l.state == LP_DUB) && c.playing && l.steps > 0 && !l.waitStart) {
            double q = position(c.p0 + double(c.n) / c.sps);
            if (q < 0) q += l.steps;
            l.pos = float(q / l.steps);
            if (l.rev) l.pos = 1 - l.pos;
        } else if (l.state == LP_REC && l.captureSteps && c.playing) {
            l.pos = float(std::clamp((c.p0 + c.n / c.sps - l.recAt) / l.captureSteps, 0., 1.));
        } else if (l.state == LP_REC && !l.free && c.playing) l.pos = 0;
        else if (l.state != LP_STOP) l.pos = 0;
    }

}

void Looper::status(LoopStatus* out) const {
    for (int k = 0; k < numLoops; ++k) {
        const Loop& l = L[k];
        LoopStatus& s = out[k];
        s.state = l.state; s.pend = l.state == LP_ARMED && l.oneBar ? LP_PLAY : l.pend;
        s.lfoPhase = float(l.memory.motion.position()); s.lfoValue = float(l.memory.motion.value());
        s.copyRevision = l.memory.revision;
        s.generation = l.memory.generation; s.copyPeak = l.memory.peak;
        s.inputPeak = l.inputPeak;
        s.armBar = l.state == LP_ARMED && l.armBar;
        s.frames = l.len; s.steps = l.state == LP_EMPTY ? 0 : l.steps;
        s.pos = l.pos; s.level = l.level; s.fade = l.fade; s.peak = l.peak; s.track = l.track;
        s.rev = l.rev; s.canUndo = l.canUndo && l.job < 0; s.canRedo = l.canRedo && l.job < 0; s.ready = l.buf != nullptr;
        s.layers = l.nApplied; s.ver = l.ver;
        s.at = l.steps > 0 ? std::fmod(std::fmod(l.start16, l.steps) + l.steps, l.steps) : 0;
    }
}

bool Looper::copy(int k, float* out, long maxFrames, long& frames, bool latest) const {
    frames = 0;
    if (!ok(k)) return false;
    const Loop& l = L[k];
    if (l.buf == nullptr || l.len <= 0 || !(l.state == LP_PLAY || l.state == LP_DUB || l.state == LP_STOP)) return false;
    const int16_t* source = latest ? l.memory.latest(l.buf) : l.buf;
    frames = std::min(l.len, maxFrames);
    for (long f = 0; f < frames; ++f) {
        const long s = l.rev ? l.len - 1 - f : f;
        out[2 * f] = f16(source[2 * s]);
        out[2 * f + 1] = f16(source[2 * s + 1]);
    }
    return frames > 0;
}

} // namespace s88
