#include "Taps.h"
#include "Heap.h"
#include <algorithm>

namespace s88 {

namespace {
constexpr double TWO_PI = 6.28318530717958647692;

inline float linToDb(float v) {
    return v > 1e-6f ? 20.f * s88m::log10(v) : TapBank::FLOOR_DB;
}

inline void writeU32(std::vector<uint8_t>& out, uint32_t v) {
    out.push_back(uint8_t(v & 0xFFu));
    out.push_back(uint8_t((v >> 8) & 0xFFu));
    out.push_back(uint8_t((v >> 16) & 0xFFu));
    out.push_back(uint8_t((v >> 24) & 0xFFu));
}

inline void writeF32(std::vector<uint8_t>& out, float f) {
    uint32_t u = 0;
    std::memcpy(&u, &f, 4);
    writeU32(out, u);
}

inline void writeF64(std::vector<uint8_t>& out, double d) {
    uint64_t u = 0;
    std::memcpy(&u, &d, 8);
    writeU32(out, uint32_t(u & 0xFFFFFFFFu));
    writeU32(out, uint32_t(u >> 32));
}
} // namespace

float TapBank::bandFreqHz(int b) {
    const double t = double(std::clamp(b, 0, SPEC_BANDS - 1)) / double(SPEC_BANDS - 1);
    return float(20.0 * s88m::pow(1000.0, t));
}

void TapBank::Pool::prepare(int n) {
    preCap = n;
    preL.resize(size_t(n));
    preR.resize(size_t(n));
    preChanL.resize(size_t(n));
    preChanR.resize(size_t(n));
    scratchSink.prepare(n);
    channelSink.prepare(n);
    packet.values.reserve(RING_CAP * 4);
    packet.hits.reserve(HITS_CAP);
}

void TapBank::Pool::initFft(double sr) {
    const double rate = sr > 8000.0 ? sr : 48000.0;
    if (fft.valid() && preparedSr == rate) return;
    fft.init(SPEC_FFT);
    preparedSr = rate;
    for (int i = 0; i < SPEC_FFT; ++i) {
        hann[i] = float(0.5 * (1.0 - s88m::cos(TWO_PI * double(i) / double(SPEC_FFT))));
    }
    for (int b = 0; b < SPEC_BANDS; ++b) {
        const double fLo = 20.0 * s88m::pow(1000.0, (double(b) - 0.5) / (SPEC_BANDS - 1));
        const double fHi = 20.0 * s88m::pow(1000.0, (double(b) + 0.5) / (SPEC_BANDS - 1));
        bandLo[b] = fLo * double(SPEC_FFT) / rate;
        bandHi[b] = fHi * double(SPEC_FFT) / rate;
    }
}

TapBank::TapBank() = default;
TapBank::~TapBank() = default;

void TapBank::prepare(double sampleRate, int maxBlock) {
    srAtomic.store(sampleRate > 8000.0 ? sampleRate : 48000.0, std::memory_order_relaxed);
    maxBlockAtomic.store(std::max(64, maxBlock), std::memory_order_relaxed);
    const std::lock_guard<std::mutex> lock(ctrlMu);
    if (poolOwned) {
        poolOwned->prepare(maxBlockAtomic.load());
        poolOwned->initFft(srAtomic.load());
    }
}

TapBank::Pool* TapBank::ensurePoolLocked() {
    if (!poolOwned) {
        auto p = std::make_unique<Pool>();
        p->prepare(maxBlockAtomic.load());
        p->initFft(srAtomic.load(std::memory_order_relaxed));
        poolPtr.store(p.get(), std::memory_order_release);
        poolOwned = std::move(p);
    }
    return poolOwned.get();
}

int TapBank::watch(TapPlace place, TapKind kind, std::string* error) {
    const std::lock_guard<std::mutex> lock(ctrlMu);
    int uid = -1;
    for (int i = 0; i < MAX_WATCHERS; ++i) {
        if (userToPool[i] < 0) { uid = i; break; }
    }
    if (uid < 0) {
        if (error) *error = FULL_MSG;
        return -1;
    }
    const auto room = [&](size_t bytes) {
        if (heap::spare(bytes, bytes)) return true;
        if (error) *error = "There is no memory left for a meter.";
        return false;
    };
    if (!poolOwned && !room(sizeof(Pool) + 128 * heap::KB)) return -1;
    Pool* p = ensurePoolLocked();

    auto findFreeSlot = [&]() -> int {
        for (int i = 0; i < POOL_SIZE; ++i) {
            if (!p->slots[i] || p->slots[i]->state.load(std::memory_order_acquire) == SLOT_FREE) return i;
        }
        return -1;
    };
    int pi = findFreeSlot();
    if (pi < 0) {
        if (error) *error = FULL_MSG;
        return -1;
    }

    if (!p->slots[pi]) {
        if (!room(sizeof(Slot))) return -1;
        p->slots[pi] = std::make_unique<Slot>();
    }
    int specIdx = -1;
    if (kind == TAP_SPECTRUM) {
        for (int i = 0; i < SPEC_POOL; ++i) {
            if (p->specs[i] && p->specs[i]->refCount > 0
                && p->specs[i]->place == place) {
                specIdx = i;
                ++p->specs[i]->refCount;
                break;
            }
        }
        if (specIdx < 0) {
            auto findFreeSpec = [&]() -> int {
                for (int i = 0; i < SPEC_POOL; ++i) {
                    if (!p->specs[i] || p->specs[i]->state.load(std::memory_order_acquire) == SLOT_FREE) return i;
                }
                return -1;
            };
            specIdx = findFreeSpec();
            if (specIdx < 0) {
                if (error) *error = FULL_MSG;
                return -1;
            }
            if (!p->specs[specIdx]) {
                if (!room(sizeof(SpecPipe))) return -1;
                p->specs[specIdx] = std::make_unique<SpecPipe>();
            }
            SpecPipe& sp = *p->specs[specIdx];
            sp.place = place;
            sp.gen = nextGen++;
            sp.refCount = 1;
            sp.fftSeq = 0;
            sp.fftAt = 0;
            std::fill_n(sp.bandsIn, SPEC_BANDS, FLOOR_DB);
            std::fill_n(sp.bandsOut, SPEC_BANDS, FLOOR_DB);
            sp.back = 0;
            sp.latest.store(1, std::memory_order_relaxed);
            sp.front = 2;
            sp.state.store(SLOT_ACTIVE, std::memory_order_release);
            specActiveMask.fetch_or(uint32_t(1u) << specIdx, std::memory_order_release);
        }
    }

    Slot& s = *p->slots[pi];
    s.place = place;
    s.kind = uint8_t(kind);
    s.specIdx = specIdx;
    const uint32_t epoch = generation[uid]++ & 0x0fffffffu;
    s.userId = int(epoch * MAX_WATCHERS + uint32_t(uid));
    s.gen = nextGen++;
    s.specSeenSeq = specIdx >= 0 ? p->specs[specIdx]->fftSeq : 0;
    s.overflow.store(false);
    s.wr.store(0, std::memory_order_relaxed);
    s.rd.store(0, std::memory_order_relaxed);
    s.state.store(SLOT_ACTIVE, std::memory_order_release);

    userToPool[uid] = pi;
    activeNum.fetch_add(1, std::memory_order_release);
    activeMask.fetch_or(uint64_t(1u) << pi, std::memory_order_release);
    return s.userId;
}

int TapBank::indexOf(int id) const {
    if (id < 0) return -1;
    const int pi = userToPool[id % MAX_WATCHERS];
    return pi >= 0 && poolOwned->slots[pi]->userId == id ? pi : -1;
}

bool TapBank::stop(int id) {
    const std::lock_guard<std::mutex> lock(ctrlMu);
    const int pi = indexOf(id);
    if (pi < 0) return false;
    Pool* p = poolOwned.get();
    if (!p) return false;
    userToPool[id % MAX_WATCHERS] = -1;
    Slot& s = *p->slots[pi];
    activeMask.fetch_and(~(uint64_t(1u) << pi), std::memory_order_release);
    // Only a pinned slot must wait until the end of the audio block.
    auto retire = [](std::atomic<uint8_t>& state) {
        if (state.exchange(SLOT_STOPPING) == SLOT_ACTIVE) state.store(SLOT_FREE);
    };
    retire(s.state);
    if (s.kind == TAP_SPECTRUM && s.specIdx >= 0 && s.specIdx < SPEC_POOL) {
        SpecPipe& sp = *p->specs[s.specIdx];
        if (--sp.refCount <= 0) {
            sp.refCount = 0;
            specActiveMask.fetch_and(~(uint32_t(1u) << s.specIdx), std::memory_order_release);
            retire(sp.state);
        }
    }
    activeNum.fetch_sub(1, std::memory_order_release);
    return true;
}

void TapBank::stopAll() {
    for (int i = 0; i < MAX_WATCHERS; ++i) {
        int id;
        {
            const std::lock_guard<std::mutex> lock(ctrlMu);
            int pi = userToPool[i];
            if (pi < 0) continue;
            id = poolOwned->slots[pi]->userId;
        }
        stop(id);
    }
}

void TapBank::updateSpectrumLocked(Pool& p, SpecPipe& sp) {
    const int cur = sp.latest.load(std::memory_order_acquire);
    if ((cur & 4) == 0) return;
    sp.front = sp.latest.exchange(sp.front, std::memory_order_acq_rel) & 3;
    const SpecFrame& fr = sp.tri[sp.front];
    if (fr.seq == 0 || fr.seq == sp.fftSeq) return;
    p.initFft(srAtomic.load(std::memory_order_relaxed));
    const double invNorm2 = 1.0 / (double(SPEC_FFT) * 0.25 * double(SPEC_FFT) * 0.25);
    auto compute = [&](const float* pcm, float* outBands) {
        for (int i = 0; i < SPEC_FFT; ++i) {
            p.fftBuf[size_t(i) * 2] = double(pcm[i]) * double(p.hann[i]);
            p.fftBuf[size_t(i) * 2 + 1] = 0.0;
        }
        p.fft.runInterleaved(p.fftBuf, false, false);
        const int half = SPEC_FFT / 2;
        for (int b = 0; b < SPEC_BANDS; ++b) {
            const double lo = p.bandLo[b];
            const double hi = p.bandHi[b];
            const int k0 = std::clamp(int(std::ceil(lo)), 1, half - 1);
            const int k1 = std::clamp(int(std::floor(hi)), 1, half - 1);
            double best = 0.0;
            if (k0 <= k1) {
                for (int k = k0; k <= k1; ++k) {
                    const double re = p.fftBuf[size_t(k) * 2];
                    const double im = p.fftBuf[size_t(k) * 2 + 1];
                    const double m2 = (re * re + im * im) * invNorm2;
                    if (m2 > best) best = m2;
                }
            } else {
                const double mid = std::clamp(0.5 * (lo + hi), 1.0, double(half - 2));
                const int ka = int(std::floor(mid));
                const int kb = ka + 1;
                const double f = mid - double(ka);
                const double ma = (p.fftBuf[size_t(ka) * 2] * p.fftBuf[size_t(ka) * 2]
                    + p.fftBuf[size_t(ka) * 2 + 1] * p.fftBuf[size_t(ka) * 2 + 1]) * invNorm2;
                const double mb = (p.fftBuf[size_t(kb) * 2] * p.fftBuf[size_t(kb) * 2]
                    + p.fftBuf[size_t(kb) * 2 + 1] * p.fftBuf[size_t(kb) * 2 + 1]) * invNorm2;
                best = ma + (mb - ma) * f;
            }
            const float db = best > 1e-12 ? float(10.0 * s88m::log10(best)) : FLOOR_DB;
            outBands[b] = db < FLOOR_DB ? FLOOR_DB : db > 24.f ? 24.f : db;
        }
    };
    compute(fr.in, sp.bandsIn);
    compute(fr.out, sp.bandsOut);
    sp.fftSeq = fr.seq;
    sp.fftAt = fr.at;
    ++fftCount;
}

bool TapBank::read(int id, TapReadout& out) {
    const std::lock_guard<std::mutex> lock(ctrlMu);
    return readLocked(id, out);
}

bool TapBank::readLocked(int id, TapReadout& out) {
    out.at = 0;
    out.id = id;
    out.fresh = false;
    out.hasKey = false;
    out.count = 0;
    out.bands = 1;
    out.values.clear();
    out.hits.clear();
    const int pi = indexOf(id);
    if (pi < 0) return false;
    Pool* p = poolOwned.get();
    if (!p) return false;
    Slot& s = *p->slots[pi];
    out.kind = s.kind;

    if (s.kind == TAP_SPECTRUM) {
        if (s.specIdx < 0 || s.specIdx >= SPEC_POOL) return false;
        SpecPipe& sp = *p->specs[s.specIdx];
        updateSpectrumLocked(*p, sp);
        out.fresh = sp.fftSeq != 0 && sp.fftSeq != s.specSeenSeq;
        if (out.fresh) s.specSeenSeq = sp.fftSeq;
        out.at = sp.fftAt;
        out.count = SPEC_BANDS;
        out.values.resize(size_t(SPEC_BANDS) * 2);
        std::memcpy(out.values.data(), sp.bandsIn, size_t(SPEC_BANDS) * sizeof(float));
        std::memcpy(out.values.data() + SPEC_BANDS, sp.bandsOut, size_t(SPEC_BANDS) * sizeof(float));
        return true;
    }

    const uint32_t w = s.wr.load(std::memory_order_acquire);
    const uint32_t r = s.rd.load(std::memory_order_relaxed);
    if (s.overflow.exchange(false)) {
        s.rd.store(w, std::memory_order_release);
        return true;
    }
    if (w == r) return true;

    if (s.kind == TAP_HITS) {
        const uint32_t avail = (w - r) & HITS_MASK;
        out.fresh = avail > 0;
        out.count = int(avail);
        out.hits.resize(avail);
        for (uint32_t i = 0; i < avail; ++i) {
            const uint32_t idx = (r + i) & HITS_MASK;
            out.hits[i] = s.hits[idx];
            out.at = s.hits[idx].at;
        }
        s.rd.store(w, std::memory_order_release);
        return true;
    }

    const uint32_t avail = (w - r) & RING_MASK;
    out.fresh = avail > 0;
    out.count = int(avail);

    if (s.kind == TAP_GAIN) {
        uint8_t bands = 1;
        for (uint32_t i = 0; i < avail; ++i) {
            const uint8_t b = s.meta[(r + i) & RING_MASK];
            if (b > bands) bands = b;
        }
        out.bands = bands;
        out.values.resize(size_t(bands) * size_t(avail));
        for (uint32_t i = 0; i < avail; ++i) {
            const uint32_t idx = (r + i) & RING_MASK;
            out.values[i] = s.d0[idx];
            if (bands > 1) {
                out.values[size_t(avail) + i] = s.d1[idx];
                if (bands > 2) out.values[size_t(avail) * 2 + i] = s.d2[idx];
            }
            out.at = s.at[idx];
        }
        s.rd.store(w, std::memory_order_release);
        return true;
    }

    if (s.kind == TAP_WAVE || s.kind == TAP_TRACE) {
        out.bands = s.kind == TAP_TRACE ? 4 : 1;
        out.values.resize(size_t(avail) * out.bands);
        const float* rows[] = { s.d0, s.d1, s.d2, s.d3 };
        for (int k = 0; k < out.bands; ++k)
            for (uint32_t i = 0; i < avail; ++i) out.values[k * avail + i] = rows[k][(r + i) & RING_MASK];
        out.at = s.at[(w - 1u) & RING_MASK];
        s.rd.store(w, std::memory_order_release);
        return true;
    }

    if (s.kind == TAP_DRONE || s.kind == TAP_VOICES || s.kind == TAP_RACK || s.kind == TAP_UNITS) { // (the newest of those that wait. Each says on its last value how long it is)
        const uint32_t last = (w - 1u) & RING_MASK;
        const uint32_t n = std::min(avail, uint32_t(s.d1[last]));
        out.count = int(n);
        out.values.resize(size_t(n));
        for (uint32_t i = 0; i < n; ++i) out.values[i] = s.d0[(w - n + i) & RING_MASK];
        out.at = s.at[last];
        s.rd.store(w, std::memory_order_release);
        return true;
    }

    if (s.kind == TAP_PITCH) {
        out.values.resize(size_t(2) * size_t(avail));
        for (uint32_t i = 0; i < avail; ++i) {
            const uint32_t idx = (r + i) & RING_MASK;
            out.values[i] = s.d0[idx];
            out.values[size_t(avail) + i] = s.d1[idx];
            out.at = s.at[idx];
        }
        s.rd.store(w, std::memory_order_release);
        return true;
    }

    if (s.kind == TAP_LEVEL) {
        bool hasKey = false;
        for (uint32_t i = 0; i < avail; ++i) {
            if (s.meta[(r + i) & RING_MASK] != 0) { hasKey = true; break; }
        }
        out.hasKey = hasKey;
        out.values.resize(size_t(hasKey ? 3 : 2) * size_t(avail));
        for (uint32_t i = 0; i < avail; ++i) {
            const uint32_t idx = (r + i) & RING_MASK;
            out.values[i] = s.d0[idx];
            out.values[size_t(avail) + i] = s.d1[idx];
            if (hasKey) out.values[size_t(avail) * 2 + i] = s.d2[idx];
            out.at = s.at[idx];
        }
        s.rd.store(w, std::memory_order_release);
        return true;
    }
    return true;
}

size_t TapBank::packOne(int id, std::vector<uint8_t>& out) {
    const std::lock_guard<std::mutex> lock(ctrlMu);
    return packLocked(id, out);
}

size_t TapBank::packLocked(int id, std::vector<uint8_t>& out) {
    if (!poolOwned) return 0;
    TapReadout& r = poolOwned->packet;
    if (!readLocked(id, r)) return 0;
    const size_t start = out.size();
    uint32_t payloadBytes = 0;
    if (r.kind == TAP_HITS) payloadBytes = uint32_t(r.hits.size()) * 16u;
    else payloadBytes = uint32_t(r.values.size()) * 4u;
    const uint32_t paddedBytes = (payloadBytes + 7u) & ~7u;
    out.reserve(start + 24u + paddedBytes);
    writeU32(out, uint32_t(id));
    out.push_back(r.kind);
    out.push_back(r.bands);
    out.push_back(uint8_t((r.fresh ? 1u : 0u) | (r.hasKey ? 2u : 0u)));
    out.push_back(0);
    writeU32(out, uint32_t(r.count));
    writeU32(out, paddedBytes);
    writeF64(out, r.at);
    if (r.kind == TAP_HITS) {
        for (const TapHit& h : r.hits) {
            writeF64(out, h.at);
            writeF32(out, h.level);
            writeU32(out, 0);
        }
    } else {
        for (float v : r.values) writeF32(out, v);
        for (uint32_t pad = payloadBytes; pad < paddedBytes; ++pad) out.push_back(0);
    }
    return out.size() - start;
}

void TapBank::packAll(std::vector<uint8_t>& out) {
    out.clear();
    if (activeNum.load(std::memory_order_acquire) == 0) return;
#ifndef __EMSCRIPTEN__
    const std::lock_guard<std::mutex> lock(ctrlMu);
#endif
    for (int id = 0; id < MAX_WATCHERS; ++id)
        if (int pi = userToPool[id]; pi >= 0) packLocked(poolOwned->slots[pi]->userId, out);
}

// ========================================================================= Audio Thread

void TapBank::beginBlock(double pos16, double inc16) {
    const uint64_t act = activeMask.load(std::memory_order_acquire);
    const uint32_t sAct = specActiveMask.load(std::memory_order_acquire);
    if (act == 0 && sAct == 0) {
        blockActive = false;
        return;
    }
    Pool* p = poolPtr.load(std::memory_order_acquire);
    if (!p) {
        blockActive = false;
        return;
    }
    blockPool = p;
    blockActive = true;
    blockPos16 = pos16;
    blockInc16 = inc16;
    blockTrackMask = 0;
    blockBusMask = 0;
    blockMaster = false;
    nBlockSlots = 0;
    nBlockSpecs = 0;

    auto markPlace = [&](TapPlace pl) {
        switch (pl.kind) {
        case TAP_PLACE_TRACK:
            if (pl.index >= 0 && pl.index < 32) blockTrackMask |= (uint32_t(1u) << pl.index);
            break;
        case TAP_PLACE_BUS:
            if (pl.index >= 0 && pl.index < 32) blockBusMask |= uint32_t(1u) << pl.index;
            break;
        case TAP_PLACE_MASTER:
            blockMaster = true;
            break;
        default: break;
        }
    };

    uint64_t m = act;
    while (m != 0 && nBlockSlots < MAX_WATCHERS) {
        const int idx = __builtin_ctzll(m);
        m &= m - 1;
        Slot& s = *p->slots[idx];
        uint8_t expected = SLOT_ACTIVE;
        if (!s.state.compare_exchange_strong(expected, SLOT_BUSY)) continue;
        if (s.seenGen != s.gen) {
            s.seenGen = s.gen;
            s.accN = 0;
            s.accIn = s.accOut = s.accKey = 0.f;
            s.accHasKey = false;
            s.grAccN = 0;
            s.grAcc[0] = s.grAcc[1] = s.grAcc[2] = 0.f;
            s.grAccBands = 1;
            s.pitchAccN = 0;
            s.thinN = 0;
            std::fill_n(s.thin, 4, 0.f);
        }
        blockSlots[nBlockSlots++] = idx;
        markPlace(s.place);
    }

    uint32_t sm = sAct;
    while (sm != 0 && nBlockSpecs < MAX_WATCHERS) {
        const int idx = __builtin_ctz(sm);
        sm &= sm - 1;
        SpecPipe& sp = *p->specs[idx];
        uint8_t expected = SLOT_ACTIVE;
        if (!sp.state.compare_exchange_strong(expected, SLOT_BUSY)) continue;
        if (sp.seenGen != sp.gen) {
            sp.seenGen = sp.gen;
            std::memset(sp.workIn, 0, sizeof sp.workIn);
            std::memset(sp.workOut, 0, sizeof sp.workOut);
            sp.workPos = 0;
            sp.hopAcc = 0;
            sp.filled = 0;
            sp.seq = 0;
        }
        blockSpecs[nBlockSpecs++] = idx;
        markPlace(sp.place);
    }
}

void TapBank::endBlock() {
    if (!blockActive) return;
    auto release = [](std::atomic<uint8_t>& state) {
        uint8_t expected = SLOT_BUSY;
        if (!state.compare_exchange_strong(expected, SLOT_ACTIVE)) state.store(SLOT_FREE);
    };
    for (int i = 0; i < nBlockSlots; ++i) release(blockPool->slots[blockSlots[i]]->state);
    for (int i = 0; i < nBlockSpecs; ++i) release(blockPool->specs[blockSpecs[i]]->state);
    blockActive = false;
}

bool TapBank::placeWatched(TapPlace place) const {
    if (!blockActive) return false;
    Pool* p = poolPtr.load(std::memory_order_relaxed);
    if (!p) return false;
    for (int i = 0; i < nBlockSlots; ++i) {
        if (p->slots[blockSlots[i]]->place == place) return true;
    }
    return false;
}

int TapBank::slotsWatched(int kind, int index) const {
    int most = 0;
    if (const Pool* p = blockActive ? poolPtr.load(std::memory_order_relaxed) : nullptr)
        for (int i = 0; i < nBlockSlots; ++i)
            if (const TapPlace& at = p->slots[blockSlots[i]]->place; at.kind == kind && at.index == index) most = std::max(most, at.slot + 1);
    return most;
}

bool TapBank::placeNeedsGr(TapPlace place) const {
    if (!blockActive) return false;
    Pool* p = poolPtr.load(std::memory_order_relaxed);
    if (!p) return false;
    for (int i = 0; i < nBlockSlots; ++i) {
        const Slot& s = *p->slots[blockSlots[i]];
        if (s.kind == TAP_GAIN && s.place == place) return true;
    }
    return false;
}

bool TapBank::placeNeedsKey(TapPlace place) const {
    if (!blockActive) return false;
    Pool* p = poolPtr.load(std::memory_order_relaxed);
    if (!p) return false;
    for (int i = 0; i < nBlockSlots; ++i) {
        const Slot& s = *p->slots[blockSlots[i]];
        if (s.kind == TAP_LEVEL && s.place == place) return true;
    }
    return false;
}

bool TapBank::placeNeedsHits(TapPlace place) const {
    if (!blockActive) return false;
    Pool* p = poolPtr.load(std::memory_order_relaxed);
    if (!p) return false;
    for (int i = 0; i < nBlockSlots; ++i) {
        const Slot& s = *p->slots[blockSlots[i]];
        if (s.kind == TAP_HITS && s.place == place) return true;
    }
    return false;
}

bool TapBank::placeNeeds(TapPlace place, TapKind kind) const {
    if (!blockActive) return false;
    for (int i = 0; i < nBlockSlots; ++i) {
        const Slot& s = *blockPool->slots[blockSlots[i]];
        if (s.kind == kind && s.place == place) return true;
    }
    return false;
}

bool TapBank::frameDue(TapPlace place, TapKind kind, int n) {
    if (!blockActive) return false;
    const int hop = int(srAtomic.load(std::memory_order_relaxed) / 30);
    bool due = false;
    for (int i = 0; i < nBlockSlots; ++i) {
        Slot& s = *blockPool->slots[blockSlots[i]];
        if (s.kind == kind && s.place == place && (s.thinN = std::min(s.thinN + n, hop)) == hop) due = true;
    }
    return due;
}

void TapBank::pushFrame(TapPlace place, TapKind kind, const float* values, int count) {
    if (!blockActive || count <= 0 || count > RING_MASK) return;
    for (int i = 0; i < nBlockSlots; ++i) {
        Slot& s = *blockPool->slots[blockSlots[i]];
        if (s.kind != kind || !(s.place == place)) continue;
        s.thinN = 0;
        const uint32_t w = s.wr.load(std::memory_order_relaxed), r = s.rd.load(std::memory_order_acquire);
        if (int((r - w - 1u) & RING_MASK) < count) continue; // (nobody has read the last ones: this one is let go, whole)
        for (int k = 0; k < count; ++k) s.d0[(w + uint32_t(k)) & RING_MASK] = values[k];
        const uint32_t last = (w + uint32_t(count) - 1u) & RING_MASK;
        s.d1[last] = float(count);
        s.at[last] = blockPos16;
        s.wr.store((last + 1u) & RING_MASK, std::memory_order_release);
    }
}

bool TapBank::placeNeedsPitch(TapPlace place) const {
    if (!blockActive) return false;
    Pool* p = poolPtr.load(std::memory_order_relaxed);
    if (!p) return false;
    for (int i = 0; i < nBlockSlots; ++i) {
        const Slot& s = *p->slots[blockSlots[i]];
        if (s.kind == TAP_PITCH && s.place == place) return true;
    }
    return false;
}

void TapBank::pushGainPoint(Slot& s, int bands, float g0, float g1, float g2, double at16) {
    const uint32_t w = s.wr.load(std::memory_order_relaxed);
    const uint32_t next = (w + 1u) & RING_MASK;
    if (next == s.rd.load(std::memory_order_acquire)) {
        s.overflow.store(true);
        return;
    }
    s.d0[w] = g0 < 0.f ? g0 : 0.f;
    s.d1[w] = g1 < 0.f ? g1 : 0.f;
    s.d2[w] = g2 < 0.f ? g2 : 0.f;
    s.meta[w] = uint8_t(bands);
    s.at[w] = at16;
    s.wr.store(next, std::memory_order_release);
}

void TapBank::pushLevelPoint(Slot& s, float pkIn, float pkOut, float pkKey, bool hasKey, double at16) {
    const uint32_t w = s.wr.load(std::memory_order_relaxed);
    const uint32_t next = (w + 1u) & RING_MASK;
    if (next == s.rd.load(std::memory_order_acquire)) {
        s.overflow.store(true);
        return;
    }
    s.d0[w] = linToDb(pkIn);
    s.d1[w] = linToDb(pkOut);
    s.d2[w] = hasKey ? linToDb(pkKey) : FLOOR_DB;
    s.meta[w] = hasKey ? 1u : 0u;
    s.at[w] = at16;
    s.wr.store(next, std::memory_order_release);
}

void TapBank::pushHitPoint(Slot& s, double at16, float level) {
    const uint32_t w = s.wr.load(std::memory_order_relaxed);
    const uint32_t next = (w + 1u) & HITS_MASK;
    if (next == s.rd.load(std::memory_order_acquire)) {
        s.overflow.store(true);
        return;
    }
    s.hits[w] = { at16, level };
    s.wr.store(next, std::memory_order_release);
}

void TapBank::pushPitchPoint(Slot& s, float heard, float given, double at16) {
    const uint32_t w = s.wr.load(std::memory_order_relaxed);
    const uint32_t next = (w + 1u) & RING_MASK;
    if (next == s.rd.load(std::memory_order_acquire)) {
        s.overflow.store(true);
        return;
    }
    s.d0[w] = heard;
    s.d1[w] = given;
    s.at[w] = at16;
    s.wr.store(next, std::memory_order_release);
}

void TapBank::pushSpectrum(SpecPipe& sp, const float* inL, const float* inR,
                           const float* outL, const float* outR, int n) {
    const int hop = int((srAtomic.load(std::memory_order_relaxed) + 29) / 30);
    for (int i = 0; i < n; ++i) {
        const float mi = inL ? (inR ? (inL[i] + inR[i]) * 0.5f : inL[i]) : 0.f;
        const float mo = outL ? (outR ? (outL[i] + outR[i]) * 0.5f : outL[i]) : 0.f;
        sp.workIn[sp.workPos] = mi;
        sp.workOut[sp.workPos] = mo;
        if (++sp.workPos >= SPEC_FFT) sp.workPos = 0;
        if (sp.filled < SPEC_FFT) ++sp.filled;
        if (++sp.hopAcc >= hop && sp.filled == SPEC_FFT) {
            sp.hopAcc = 0;
            SpecFrame& dst = sp.tri[sp.back];
            const int tail = SPEC_FFT - sp.workPos;
            std::memcpy(dst.in, sp.workIn + sp.workPos, size_t(tail) * sizeof(float));
            if (sp.workPos > 0) std::memcpy(dst.in + tail, sp.workIn, size_t(sp.workPos) * sizeof(float));
            std::memcpy(dst.out, sp.workOut + sp.workPos, size_t(tail) * sizeof(float));
            if (sp.workPos > 0) std::memcpy(dst.out + tail, sp.workOut, size_t(sp.workPos) * sizeof(float));
            dst.at = blockPos16 + blockInc16 * double(i + 1);
            dst.seq = ++sp.seq;
            dst.filled = sp.filled;
            sp.back = sp.latest.exchange(sp.back | 4, std::memory_order_acq_rel) & 3;
        }
    }
}

void TapBank::capturePre(TapPlace place, const float* L, const float* R, int n) {
    if (!blockActive) return;
    Pool* p = poolPtr.load(std::memory_order_relaxed);
    if (!p || n <= 0) return;
    const int m = std::min(n, p->preCap);
    std::memcpy(p->preL.data(), L, size_t(m) * sizeof(float));
    std::memcpy(p->preR.data(), R, size_t(m) * sizeof(float));
    prePlace = place;
    preN = m;
}

void TapBank::captureChanPre(TapPlace place, const float* L, const float* R, int n) {
    if (!blockActive) return;
    Pool* p = poolPtr.load(std::memory_order_relaxed);
    if (!p || n <= 0) return;
    const int m = std::min(n, p->preCap);
    std::memcpy(p->preChanL.data(), L, size_t(m) * sizeof(float));
    std::memcpy(p->preChanR.data(), R, size_t(m) * sizeof(float));
    preChanPlace = place;
    preChanN = m;
}

void TapBank::capturePost(TapPlace place, const float* outL, const float* outR, int n,
                          const float* alignedKey, const TapGrSink* grSink) {
    if (!blockActive) return;
    Pool* p = poolPtr.load(std::memory_order_relaxed);
    if (!p || n <= 0) return;
    const float* inL = (prePlace == place && preN >= n) ? p->preL.data() : outL;
    const float* inR = (prePlace == place && preN >= n) ? p->preR.data() : outR;
    capturePair(place, inL, inR, outL, outR, n, alignedKey, grSink);
}

void TapBank::captureChanPost(TapPlace place, const float* outL, const float* outR, int n,
                              const TapGrSink* grSink) {
    if (!blockActive) return;
    Pool* p = poolPtr.load(std::memory_order_relaxed);
    if (!p || n <= 0) return;
    const float* inL = (preChanPlace == place && preChanN >= n) ? p->preChanL.data() : outL;
    const float* inR = (preChanPlace == place && preChanN >= n) ? p->preChanR.data() : outR;
    capturePair(place, inL, inR, outL, outR, n, nullptr, grSink);
}

void TapBank::capturePair(TapPlace place, const float* inL, const float* inR,
                          const float* outL, const float* outR, int n,
                          const float* alignedKey, const TapGrSink* grSink) {
    if (!blockActive || n <= 0) return;
    Pool* p = poolPtr.load(std::memory_order_relaxed);
    if (!p) return;

    // Shared spectrum pipes (one capture per unique watched place!)
    for (int i = 0; i < nBlockSpecs; ++i) {
        SpecPipe& sp = *p->specs[blockSpecs[i]];
        if (sp.place == place) pushSpectrum(sp, inL, inR, outL, outR, n);
    }

    for (int i = 0; i < nBlockSlots; ++i) {
        Slot& s = *p->slots[blockSlots[i]];
        if (!(s.place == place)) continue;

        if (s.kind == TAP_LEVEL) {
            if (grSink && grSink->keyCount == n) alignedKey = grSink->key.data();
            for (int j = 0; j < n; ++j) {
                const float ai = std::max(inL ? std::fabs(inL[j]) : 0.f, inR ? std::fabs(inR[j]) : 0.f);
                const float ao = std::max(outL ? std::fabs(outL[j]) : 0.f, outR ? std::fabs(outR[j]) : 0.f);
                if (ai > s.accIn) s.accIn = ai;
                if (ao > s.accOut) s.accOut = ao;
                if (alignedKey) {
                    const float ak = std::fabs(alignedKey[j]);
                    if (ak > s.accKey) s.accKey = ak;
                    s.accHasKey = true;
                }
                if (++s.accN == HOP) {
                    pushLevelPoint(s, s.accIn, s.accOut, s.accKey, s.accHasKey,
                                   blockPos16 + blockInc16 * double(j + 1));
                    s.accN = 0;
                    s.accIn = s.accOut = s.accKey = 0.f;
                    s.accHasKey = false;
                }
            }
        } else if (s.kind == TAP_GAIN) {
            for (int j = 0; j < n; ++j) {
                if (grSink && j < grSink->grCount) {
                    s.grAccBands = std::max(s.grAccBands, grSink->bands);
                    for (int k = 0; k < 3; ++k)
                        s.grAcc[k] = std::min(s.grAcc[k], grSink->gr[size_t(j)].db[k]);
                }
                if (++s.grAccN == HOP) {
                    pushGainPoint(s, s.grAccBands, s.grAcc[0], s.grAcc[1], s.grAcc[2],
                                  blockPos16 + blockInc16 * double(j + 1));
                    s.grAccN = 0;
                    s.grAccBands = 1;
                    for (auto& v : s.grAcc) v = 0;
                }
            }
        } else if (s.kind == TAP_HITS) {
            if (grSink && grSink->nHits > 0) {
                for (int h = 0; h < grSink->nHits; ++h) {
                    const auto& hit = grSink->hits[size_t(h)];
                    pushHitPoint(s, hit.at, hit.level);
                }
            }
        } else if (s.kind == TAP_WAVE || s.kind == TAP_TRACE) {
            const int each = std::max(1, int(std::lround(srAtomic.load(std::memory_order_relaxed) / 12000)));
            for (int j = 0; j < n; ++j) {
                const float l = outL ? outL[j] : 0.f, r = outR ? outR[j] : 0.f;
                if (s.kind == TAP_WAVE) s.thin[0] += (l + r) * 0.5f;
                else {
                    s.thin[0] += l; s.thin[1] += r;
                    s.thin[2] += inL ? inL[j] : 0.f; s.thin[3] += inR ? inR[j] : 0.f;
                }
                if (++s.thinN < each) continue;
                const uint32_t w = s.wr.load(std::memory_order_relaxed), next = (w + 1u) & RING_MASK;
                if (next == s.rd.load(std::memory_order_acquire)) s.overflow.store(true);
                else {
                    s.d0[w] = s.thin[0] / float(each);
                    if (s.kind == TAP_TRACE) {
                        s.d1[w] = s.thin[1] / float(each);
                        s.d2[w] = s.thin[2] / float(each);
                        s.d3[w] = s.thin[3] / float(each);
                    }
                    s.at[w] = blockPos16 + blockInc16 * double(j + 1);
                    s.wr.store(next, std::memory_order_release);
                }
                s.thinN = 0;
                std::fill_n(s.thin, 4, 0.f);
            }
        } else if (s.kind == TAP_PITCH) {
            // (nothing there listens for a note: no points, and so never fresh)
            if (!grSink || grSink->pitchCount != n) continue;
            for (int j = 0; j < n; ++j) {
                if (++s.pitchAccN < HOP) continue;
                s.pitchAccN = 0;
                const auto& q = grSink->pitch[size_t(j)];
                pushPitchPoint(s, q.heard, q.given, blockPos16 + blockInc16 * double(j + 1));
            }
        }
    }
}

void TapBank::recordTrackHit(int t, double at16, float level) {
    if (!trackWatched(t)) return;
    Pool* p = poolPtr.load(std::memory_order_relaxed);
    if (!p) return;
    for (int i = 0; i < nBlockSlots; ++i) {
        Slot& s = *p->slots[blockSlots[i]];
        if (s.kind == TAP_HITS && s.place.kind == TAP_PLACE_TRACK && s.place.index == t && s.place.slot < 0) {
            pushHitPoint(s, at16, level);
        }
    }
}

} // namespace s88
