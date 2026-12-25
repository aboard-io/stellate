// Engine taps: lock-free, zero-allocation audio-thread measurement rings for watched places only.
// Nothing is measured or written when nothing watches. Memory is made ahead on the control thread.
// One FFT is shared by all spectrum watchers of the same place.
#pragma once
#include "Maths.h"
#include "S88Fft.h"
#include <atomic>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <memory>
#include <mutex>
#include <string>
#include <vector>

namespace s88 {

enum TapPlaceKind : uint8_t {
    TAP_PLACE_TRACK = 0,
    TAP_PLACE_GROUP = 1,
    TAP_PLACE_FX = 2,
    TAP_PLACE_MASTER = 3,
};

enum TapKind : uint8_t {
    TAP_GAIN = 0,
    TAP_LEVEL = 1,
    TAP_SPECTRUM = 2,
    TAP_HITS = 3,
};

struct TapPlace {
    uint8_t kind = TAP_PLACE_MASTER;
    int8_t index = 0; // track (0..31), group (0..3), fx (0..7), or 0 for master
    int8_t slot = -1; // insert slot (0..2), or -1 for whole channel/fx/master
    bool operator==(const TapPlace& o) const {
        return kind == o.kind && index == o.index && slot == o.slot;
    }
    uint32_t pack() const {
        return uint32_t(kind) | (uint32_t(uint8_t(index)) << 8) | (uint32_t(uint8_t(slot)) << 16);
    }
};

struct TapHit {
    double at = 0;
    float level = 0;
};

struct TapReadout {
    int id = -1;
    uint8_t kind = TAP_GAIN;
    uint8_t bands = 1;
    bool fresh = false;
    bool hasKey = false;
    double at = 0;
    int count = 0;
    // Gain: bands * count floats (row-major); Level: in[count], out[count], key[count] if hasKey;
    // Spectrum: in[96], out[96] (count = 96).
    std::vector<float> values;
    std::vector<TapHit> hits;
};

// Scratch sink passed to dynamics effects ONLY when a place is watched (nullptr when unwatched).
// Collects internal gain reduction (dB <= 0), aligned key peaks, and internal trigger hits.
struct TapGrSink {
    static constexpr int MAX_PTS = 128; // up to 8192 frames per block in 64-frame hops
    static constexpr int MAX_BANDS = 3;
    static constexpr int MAX_HITS = 64;

    float gr[MAX_PTS][MAX_BANDS] = {};
    int grCount = 0;
    int bands = 1;
    int grAcc = 0;
    int stageIdx = 0;
    float grCur[MAX_BANDS] = {};
    bool hasGr = false;
    bool stageFirst = true;

    float keyPk[MAX_PTS] = {};
    int keyCount = 0;
    int keyAcc = 0;
    float keyCur = 0.f;
    bool wantKey = false;
    bool hasKey = false;

    double hitAt[MAX_HITS] = {};
    float hitLv[MAX_HITS] = {};
    int nHits = 0;
    bool wantHits = false;

    double pos16 = 0;
    double inc16 = 0;

    void reset(double p16, double d16, bool key, bool hits) {
        grCount = 0;
        bands = 1;
        grAcc = 0;
        stageIdx = 0;
        grCur[0] = grCur[1] = grCur[2] = 0.f;
        hasGr = false;
        stageFirst = true;
        keyCount = 0;
        keyAcc = 0;
        keyCur = 0.f;
        wantKey = key;
        hasKey = false;
        nHits = 0;
        wantHits = hits;
        pos16 = p16;
        inc16 = d16;
    }

    void beginStage() {
        if (hasGr) stageFirst = false;
        grAcc = 0;
        stageIdx = 0;
        grCur[0] = grCur[1] = grCur[2] = 0.f;
    }

    inline void promoteTo3Bands() {
        if (bands >= 3) return;
        for (int i = 0; i < grCount; ++i) {
            gr[i][1] = gr[i][0];
            gr[i][2] = gr[i][0];
        }
        bands = 3;
    }

    inline void commitStagePoint(int stageBands) {
        if (stageBands == 3 && bands < 3) promoteTo3Bands();
        if (stageIdx < MAX_PTS) {
            const bool init = stageFirst || stageIdx >= grCount;
            if (bands == 3) {
                const float v0 = grCur[0];
                const float v1 = stageBands == 3 ? grCur[1] : grCur[0];
                const float v2 = stageBands == 3 ? grCur[2] : grCur[0];
                if (init) {
                    gr[stageIdx][0] = v0;
                    gr[stageIdx][1] = v1;
                    gr[stageIdx][2] = v2;
                } else {
                    gr[stageIdx][0] += v0;
                    gr[stageIdx][1] += v1;
                    gr[stageIdx][2] += v2;
                }
            } else {
                if (init) gr[stageIdx][0] = grCur[0];
                else gr[stageIdx][0] += grCur[0];
            }
            ++stageIdx;
            if (stageIdx > grCount) grCount = stageIdx;
        }
        grCur[0] = grCur[1] = grCur[2] = 0.f;
    }

    inline void addSample1(float grDb) {
        hasGr = true;
        const float v = grDb < 0.f ? grDb : 0.f;
        if (grAcc == 0 || v < grCur[0]) grCur[0] = v;
        if (++grAcc == 64) {
            commitStagePoint(1);
            grAcc = 0;
        }
    }

    inline void addChunk3(float g0, float g1, float g2, int m) {
        if (m <= 0) return;
        hasGr = true;
        const float v0 = g0 < 0.f ? g0 : 0.f;
        const float v1 = g1 < 0.f ? g1 : 0.f;
        const float v2 = g2 < 0.f ? g2 : 0.f;
        if (grAcc == 0) {
            grCur[0] = v0; grCur[1] = v1; grCur[2] = v2;
        } else {
            if (v0 < grCur[0]) grCur[0] = v0;
            if (v1 < grCur[1]) grCur[1] = v1;
            if (v2 < grCur[2]) grCur[2] = v2;
        }
        grAcc += m;
        while (grAcc >= 64) {
            commitStagePoint(3);
            grAcc -= 64;
            if (grAcc > 0) { grCur[0] = v0; grCur[1] = v1; grCur[2] = v2; }
        }
    }

    void mergeFrom(const TapGrSink& src) {
        if (src.hasGr) {
            if (src.bands == 3 && bands < 3) promoteTo3Bands();
            const int n = src.grCount;
            for (int i = 0; i < n && i < MAX_PTS; ++i) {
                const bool init = !hasGr || i >= grCount;
                if (bands == 3) {
                    const float v0 = src.gr[i][0];
                    const float v1 = src.bands == 3 ? src.gr[i][1] : v0;
                    const float v2 = src.bands == 3 ? src.gr[i][2] : v0;
                    if (init) { gr[i][0] = v0; gr[i][1] = v1; gr[i][2] = v2; }
                    else { gr[i][0] += v0; gr[i][1] += v1; gr[i][2] += v2; }
                } else {
                    if (init) gr[i][0] = src.gr[i][0];
                    else gr[i][0] += src.gr[i][0];
                }
            }
            if (n > grCount) grCount = n;
            if (src.grAcc > 0) {
                const bool init = !hasGr || grAcc == 0;
                const float v0 = src.grCur[0];
                const float v1 = src.bands == 3 ? src.grCur[1] : v0;
                const float v2 = src.bands == 3 ? src.grCur[2] : v0;
                if (init) {
                    grCur[0] = v0; grCur[1] = v1; grCur[2] = v2;
                    grAcc = src.grAcc;
                } else {
                    grCur[0] += v0;
                    if (bands == 3) { grCur[1] += v1; grCur[2] += v2; }
                    if (src.grAcc > grAcc) grAcc = src.grAcc;
                }
            }
            hasGr = true;
        }
        if (wantHits && src.nHits > 0) {
            for (int i = 0; i < src.nHits && nHits < MAX_HITS; ++i) {
                hitAt[nHits] = src.hitAt[i];
                hitLv[nHits] = src.hitLv[i];
                ++nHits;
            }
        }
    }

    inline void pushSample1(float grDb) {
        hasGr = true;
        const float v = grDb < 0.f ? grDb : 0.f;
        if (grAcc == 0 || v < grCur[0]) grCur[0] = v;
        if (++grAcc == 64) {
            if (grCount < MAX_PTS) {
                gr[grCount][0] = grCur[0];
                ++grCount;
            }
            grAcc = 0;
            grCur[0] = 0.f;
        }
    }

    inline void pushSample3(float g0, float g1, float g2) {
        hasGr = true;
        bands = 3;
        const float v0 = g0 < 0.f ? g0 : 0.f;
        const float v1 = g1 < 0.f ? g1 : 0.f;
        const float v2 = g2 < 0.f ? g2 : 0.f;
        if (grAcc == 0) {
            grCur[0] = v0;
            grCur[1] = v1;
            grCur[2] = v2;
        } else {
            if (v0 < grCur[0]) grCur[0] = v0;
            if (v1 < grCur[1]) grCur[1] = v1;
            if (v2 < grCur[2]) grCur[2] = v2;
        }
        if (++grAcc == 64) {
            if (grCount < MAX_PTS) {
                gr[grCount][0] = grCur[0];
                gr[grCount][1] = grCur[1];
                gr[grCount][2] = grCur[2];
                ++grCount;
            }
            grAcc = 0;
            grCur[0] = grCur[1] = grCur[2] = 0.f;
        }
    }

    inline void pushChunk1(float grDb, int m) {
        if (m <= 0) return;
        hasGr = true;
        const float v = grDb < 0.f ? grDb : 0.f;
        if (grAcc == 0 || v < grCur[0]) grCur[0] = v;
        grAcc += m;
        while (grAcc >= 64) {
            if (grCount < MAX_PTS) {
                gr[grCount][0] = grCur[0];
                ++grCount;
            }
            grAcc -= 64;
            grCur[0] = grAcc > 0 ? v : 0.f;
        }
    }

    inline void pushKeySample(float kx) {
        if (!wantKey) return;
        hasKey = true;
        const float a = std::fabs(kx);
        if (a > keyCur) keyCur = a;
        if (++keyAcc == 64) {
            if (keyCount < MAX_PTS) {
                keyPk[keyCount] = keyCur;
                ++keyCount;
            }
            keyAcc = 0;
            keyCur = 0.f;
        }
    }

    inline void pushHit(int sampleIdx, float level) {
        if (!wantHits || nHits >= MAX_HITS) return;
        hitAt[nHits] = pos16 + inc16 * double(sampleIdx);
        hitLv[nHits] = level < 0.f ? 0.f : level > 1.f ? 1.f : level;
        ++nHits;
    }
};

class TapBank {
public:
    static constexpr int MAX_WATCHERS = 8;
    static constexpr int HOP = 64;
    static constexpr int RING_CAP = 1024; // power of 2
    static constexpr int RING_MASK = RING_CAP - 1;
    static constexpr int HITS_CAP = 256;
    static constexpr int HITS_MASK = HITS_CAP - 1;
    static constexpr int SPEC_FFT = 2048;
    static constexpr int SPEC_BANDS = 96;
    static constexpr int SPEC_HOP = 512;
    static constexpr int MAX_BANDS = 3;
    static constexpr float FLOOR_DB = -120.f;
    static constexpr const char* FULL_MSG = "At most eight taps can be watched at once.";

    TapBank();
    ~TapBank();
    TapBank(const TapBank&) = delete;
    TapBank& operator=(const TapBank&) = delete;

    // Control thread (or before audio starts)
    void prepare(double sampleRate, int maxBlock);
    int watch(TapPlace place, TapKind kind, std::string* error = nullptr);
    bool stop(int id);
    void stopAll();
    int activeCount() const { return activeNum.load(std::memory_order_acquire); }
    bool read(int id, TapReadout& out);
    // Pack all active taps into a compact little-endian binary packet (for IPC / worklet / bridge).
    void packAll(std::vector<uint8_t>& out);
    // Pack a single tap into the same binary record format (returns bytes written).
    size_t packOne(int id, std::vector<uint8_t>& out);
    // Diagnostics (tests): count of FFT transforms actually run on the control thread.
    uint64_t fftRuns() const { return fftCount; }

    // Audio thread: zero allocation, zero lock, zero cost when nothing watches.
    bool active() const { return blockActive; }
    void beginBlock(double pos16, double inc16);
    void endBlock();

    inline bool trackWatched(int t) const {
        return blockActive && t >= 0 && t < 32 && ((blockTrackMask >> t) & 1u) != 0;
    }
    inline bool groupWatched(int g) const {
        return blockActive && g >= 0 && g < 4 && ((blockGroupMask >> g) & 1u) != 0;
    }
    inline bool fxWatched(int k) const {
        return blockActive && k >= 0 && k < 8 && ((blockFxMask >> k) & 1u) != 0;
    }
    inline bool masterWatched() const { return blockActive && blockMaster; }
    bool placeWatched(TapPlace place) const;
    bool placeNeedsGr(TapPlace place) const;
    bool placeNeedsKey(TapPlace place) const;
    bool placeNeedsHits(TapPlace place) const;

    void setClock(double pos16, double inc16) { blockPos16 = pos16; blockInc16 = inc16; }

    // Audio-thread capture buffers (pre-allocated on control thread):
    // Copy pre-signal before an insert/master/fx runs (only called when placeWatched(place) is true).
    void capturePre(TapPlace place, const float* L, const float* R, int n);
    void captureChanPre(TapPlace place, const float* L, const float* R, int n);
    // Finish capturing a place after it runs (in was saved by capturePre/captureChanPre, out is L/R now).
    void capturePost(TapPlace place, const float* outL, const float* outR, int n,
                     const float* alignedKey, const TapGrSink* grSink);
    void captureChanPost(TapPlace place, const float* outL, const float* outR, int n,
                         const TapGrSink* grSink);
    // Direct capture when in and out are separate buffers (e.g. send FX).
    void capturePair(TapPlace place, const float* inL, const float* inR,
                     const float* outL, const float* outR, int n,
                     const float* alignedKey, const TapGrSink* grSink);
    // Emit a hit on a track (e.g. from noteOn on audio thread).
    void recordTrackHit(int t, double at16, float level);

    // Scratch GR sink owned by TapBank (audio thread only, zero allocation).
    TapGrSink& grSink() { return scratchSink; }
    TapGrSink& chanSink() { return channelSink; }

    // Spectrum band center frequencies (20 Hz..20 kHz, 96 log-spaced bands).
    static float bandFreqHz(int b);

private:
    static constexpr int POOL_SIZE = 64;
    static constexpr int SPEC_POOL = 16;

    enum SlotState : uint8_t { SLOT_FREE = 0, SLOT_ACTIVE = 1, SLOT_STOPPING = 2 };

    struct Slot {
        std::atomic<uint8_t> state { SLOT_FREE };
        TapPlace place;
        uint8_t kind = TAP_GAIN;
        int specIdx = -1;
        int userId = -1;
        uint32_t gen = 0;

        // Control-thread tracking
        uint64_t specSeenSeq = 0;

        // Audio-thread private cross-block 64-frame accumulators
        uint32_t seenGen = 0;
        int accN = 0;
        float accIn = 0.f;
        float accOut = 0.f;
        float accKey = 0.f;
        bool accHasKey = false;
        int grAccN = 0;
        float grAcc[MAX_BANDS] = {};
        int grAccBands = 1;

        // SPSC ring (producer: audio thread, consumer: control thread)
        std::atomic<uint32_t> wr { 0 };
        std::atomic<uint32_t> rd { 0 };
        float d0[RING_CAP] = {};
        float d1[RING_CAP] = {};
        float d2[RING_CAP] = {};
        uint8_t meta[RING_CAP] = {};
        double at[RING_CAP] = {};
    };

    struct SpecFrame {
        float in[SPEC_FFT] = {};
        float out[SPEC_FFT] = {};
        double at = 0;
        uint64_t seq = 0;
        int filled = 0;
    };

    struct SpecPipe {
        std::atomic<uint8_t> state { SLOT_FREE };
        TapPlace place;
        uint32_t gen = 0;
        int refCount = 0; // control thread only

        // Audio-thread private capture window
        uint32_t seenGen = 0;
        float workIn[SPEC_FFT] = {};
        float workOut[SPEC_FFT] = {};
        int workPos = 0;
        int hopAcc = 0;
        int filled = 0;
        uint64_t seq = 0;

        // Wait-free triple buffer (audio -> control)
        SpecFrame tri[3];
        int back = 0;
        std::atomic<int> latest { 1 };
        int front = 2;

        // Control-thread cached FFT result (shared by all watchers of this place)
        uint64_t fftSeq = 0;
        double fftAt = 0;
        float bandsIn[SPEC_BANDS] = {};
        float bandsOut[SPEC_BANDS] = {};
    };

    struct Pool {
        Slot slots[POOL_SIZE];
        SpecPipe specs[SPEC_POOL];
        float preL[4096] = {};
        float preR[4096] = {};
        float preChanL[4096] = {};
        float preChanR[4096] = {};
        int preCap = 4096;
        // Pre-computed FFT plan, Hann window, and band bin mapping (control thread only)
        FftPlan fft;
        float hann[SPEC_FFT] = {};
        double fftBuf[SPEC_FFT * 2] = {};
        double bandLo[SPEC_BANDS] = {};
        double bandHi[SPEC_BANDS] = {};
        double preparedSr = 0;
        void initFft(double sr);
    };

    Pool* ensurePoolLocked();
    void updateSpectrumLocked(Pool& p, SpecPipe& sp);
    void pushGainPoint(Slot& s, int bands, float g0, float g1, float g2, double at16);
    void pushLevelPoint(Slot& s, float pkIn, float pkOut, float pkKey, bool hasKey, double at16);
    void pushHitPoint(Slot& s, double at16, float level);
    void pushSpectrum(SpecPipe& sp, const float* inL, const float* inR,
                      const float* outL, const float* outR, int n);

    mutable std::mutex ctrlMu; // control thread ONLY; never taken on audio thread
    std::unique_ptr<Pool> poolOwned;
    std::atomic<Pool*> poolPtr { nullptr };
    std::atomic<double> srAtomic { 48000.0 };
    std::atomic<int> maxBlockAtomic { 512 };
    std::atomic<bool> everProcessed { false };

    // Lock-free bitmasks published by control thread, read by audio thread
    std::atomic<uint64_t> activeMask { 0 };
    std::atomic<uint64_t> stopMask { 0 };
    std::atomic<uint32_t> specActiveMask { 0 };
    std::atomic<uint32_t> specStopMask { 0 };
    std::atomic<int> activeNum { 0 };

    // Control-thread map from external id (0..MAX_WATCHERS-1) to pool slot index (-1 = unused)
    int userToPool[MAX_WATCHERS] = { -1, -1, -1, -1, -1, -1, -1, -1 };
    uint32_t nextGen = 1;
    uint64_t fftCount = 0;

    // Audio-thread per-block snapshot (no atomics touched during mix!)
    bool blockActive = false;
    double blockPos16 = 0;
    double blockInc16 = 0;
    uint32_t blockTrackMask = 0;
    uint8_t blockGroupMask = 0;
    uint8_t blockFxMask = 0;
    bool blockMaster = false;
    int blockSlots[MAX_WATCHERS] = {};
    int nBlockSlots = 0;
    int blockSpecs[MAX_WATCHERS] = {};
    int nBlockSpecs = 0;
    TapPlace prePlace;
    int preN = 0;
    TapPlace preChanPlace;
    int preChanN = 0;
    TapGrSink scratchSink;
    TapGrSink channelSink;
};

} // namespace s88
