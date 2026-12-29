// Engine taps: lock-free, zero-allocation audio-thread measurement rings for watched places only.
// Nothing is measured or written when nothing watches. Memory is made ahead on the control thread.
// One FFT is shared by all spectrum watchers of the same place.
#pragma once
#include "Maths.h"
#include "S88Fft.h"
#include <algorithm>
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
    TAP_PLACE_BUS = 1,
    TAP_PLACE_THING = 2, // Table track, slot = thing * 4 + output
    TAP_PLACE_MASTER = 3,
};

enum TapKind : uint8_t {
    TAP_GAIN = 0,
    TAP_LEVEL = 1,
    TAP_SPECTRUM = 2,
    TAP_HITS = 3,
    TAP_PITCH = 4,
    // What an instrument says of itself, 30 times a second, whole: its last state, never half of one and half of the next.
    TAP_DRONE = 5,  // a track's Drone Lab: where each LFO is in its cycle for each voice, then what comes through each band
    TAP_VOICES = 6, // a track's voices: which slot has which note
    // The sound itself, thinned out to about 12000 points a second: enough for a picture.
    TAP_WAVE = 7,
    TAP_RACK = 8,   // a track's rack: what its lamps ask of the newest note (RackLook.h, frame)
    // the instruments of a track's rack that say more of themselves than their outputs do (Unit::says): for each, the mark of its
    // slot's name (RackLook::tagOf, its last 24 bits), how many numbers follow, and those
    TAP_UNITS = 9,
    TAP_TRACE = 10, // four rows at wave rate: out L/R, in L/R
    TAP_KINDS
};

struct TapPlace {
    uint8_t kind = TAP_PLACE_MASTER;
    int8_t index = 0; // track (0..31), group (0..3), fx (0..7), or 0 for master
    int16_t slot = -1; // insert slot (0, 1 ...), or -1 for whole channel/fx/master
    bool operator==(const TapPlace& o) const {
        return kind == o.kind && index == o.index && slot == o.slot;
    }
    uint32_t pack() const {
        return uint32_t(kind) | (uint32_t(uint8_t(index)) << 8) | (uint32_t(uint16_t(slot)) << 16);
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
    // Local sixteenth-note clock before downstream delay. Exclusive end
    // of the last peak window, or exact event sample for hits.
    double at = 0;
    int count = 0;
    // Gain: bands * count floats (row-major); Level: in[count], out[count], key[count] if hasKey;
    // Spectrum: in[96], out[96] (count = 96).
    // Pitch: heard[count], given[count], as note numbers with cents after the point. 0 where there is no note.
    // Drone: 12 LFOs of 4 voices, 0..1, then 13 band peaks (count = 61). Voices: 3 for each slot (count = 3 * slots): its note
    // or -1, 1 while its key is down, its level. Wave: the points since the last reading. Rack: RackLook.h, frame.
    std::vector<float> values;
    std::vector<TapHit> hits;
};

// Scratch sink passed to dynamics effects ONLY when a place is watched (nullptr when unwatched).
// Collects internal gain reduction (dB <= 0), aligned key peaks, internal trigger hits, and the pitch an effect
// heard and the one it gave.
struct TapGrSink {
    // Each reader can start on a different sample. Combine stages per sample
    // before taking the peak in that reader's 64-frame window.
    struct Gain { float db[3]; };
    struct Pitch { float heard, given; };
    std::vector<Gain> gr;
    std::vector<float> key;
    std::vector<TapHit> hits;
    std::vector<Pitch> pitch;
    int grCount = 0, keyCount = 0, nHits = 0, pitchCount = 0, bands = 1;
    int cursor = 0;
    bool wantKey = false, wantHits = false, wantPitch = false;
    double pos16 = 0, inc16 = 0;

    void prepare(int n) {
        gr.resize(size_t(n));
        key.resize(size_t(n));
        hits.resize(size_t(n));
        pitch.resize(size_t(n));
    }

    void reset(double p16, double d16, bool keyed, bool triggers, bool pitched = false) {
        grCount = keyCount = nHits = pitchCount = cursor = 0;
        bands = 1;
        wantKey = keyed;
        wantHits = triggers;
        wantPitch = pitched;
        pos16 = p16;
        inc16 = d16;
    }

    void beginStage() { cursor = 0; }

    void add(float a, float b, float c) {
        if (size_t(cursor) >= gr.size()) return;
        auto& v = gr[size_t(cursor)].db;
        if (cursor >= grCount) {
            v[0] = v[1] = v[2] = 0;
            ++grCount;
        }
        v[0] += a < 0 ? a : 0;
        v[1] += b < 0 ? b : 0;
        v[2] += c < 0 ? c : 0;
        ++cursor;
    }

    // Parallel stages blend amplitudes. Interpolating dB overstates the cut.
    static float mixedDb(float gain, float wet) {
        const float g = 1.f + wet * (gain - 1.f);
        return g > 1e-6f ? 20.f * s88m::log10(g) : -120.f;
    }
    void pushSample1(float v) { add(v, v, v); }
    void addSample1(float v) { pushSample1(v); }
    void pushSample3(float a, float b, float c) {
        bands = 3;
        add(a, b, c);
    }
    void pushKeySample(float v) {
        if (wantKey && size_t(keyCount) < key.size()) key[size_t(keyCount++)] = v;
    }
    // An effect that listens for a note opens the block, then says which
    // samples had one. The rest stay 0.
    bool beginPitch(int n) {
        if (!wantPitch || size_t(n) > pitch.size()) return false;
        std::fill_n(pitch.begin(), n, Pitch { 0, 0 });
        pitchCount = n;
        return true;
    }
    void pitchAt(int i, float heard, float given) { pitch[size_t(i)] = { heard, given }; }
    void pushHit(int i, float level) {
        if (!wantHits || size_t(nHits) >= hits.size()) return;
        hits[size_t(nHits++)] = { pos16 + inc16 * i, level < 0 ? 0.f : level > 1 ? 1.f : level };
    }

    void mergeFrom(const TapGrSink& src) {
        beginStage();
        if (src.bands == 3) bands = 3;
        for (int i = 0; i < src.grCount; ++i) {
            const auto& v = src.gr[size_t(i)].db;
            add(v[0], v[1], v[2]);
        }
        if (wantHits) {
            for (int i = 0; i < src.nHits && size_t(nHits) < hits.size(); ++i)
                hits[size_t(nHits++)] = src.hits[size_t(i)];
        }
    }
};

class TapBank {
public:
    static constexpr int MAX_WATCHERS = 8;
    static constexpr int HOP = 64;
    static constexpr int RING_CAP = 1024; // power of 2
    static constexpr int RING_MASK = RING_CAP - 1;
    static constexpr int HITS_CAP = 2048; // 1600 rising edges per 30 Hz tick at 96 kHz
    static constexpr int HITS_MASK = HITS_CAP - 1;
    static constexpr int SPEC_FFT = 2048;
    static constexpr int SPEC_BANDS = 96;
    static constexpr int PACK_BYTES = MAX_WATCHERS * (24 + HITS_CAP * 16);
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
    inline bool busWatched(int g) const {
        return blockActive && g >= 0 && g < 32 && ((blockBusMask >> g) & 1u) != 0;
    }
    inline bool masterWatched() const { return blockActive && blockMaster; }
    bool placeWatched(TapPlace place) const;
    int slotsWatched(int kind, int index) const; // one more than the last insert slot watched there, or 0
    bool placeNeedsGr(TapPlace place) const;
    bool placeNeedsKey(TapPlace place) const;
    bool placeNeedsHits(TapPlace place) const;
    bool placeNeedsPitch(TapPlace place) const;
    // Whether anything watched there reads the sink.
    bool placeNeedsSink(TapPlace place) const {
        return placeNeedsGr(place) || placeNeedsKey(place) || placeNeedsHits(place) || placeNeedsPitch(place);
    }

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
    // What an instrument says of itself: whether it is watched, whether another is due after N samples more, and the giving of it.
    bool placeNeeds(TapPlace place, TapKind kind) const;
    bool frameDue(TapPlace place, TapKind kind, int n);
    void pushFrame(TapPlace place, TapKind kind, const float* values, int count);

    // Scratch GR sink owned by TapBank (audio thread only, zero allocation).
    TapGrSink& grSink() { return blockPool->scratchSink; }
    TapGrSink& chanSink() { return blockPool->channelSink; }

    // Spectrum band center frequencies (20 Hz..20 kHz, 96 log-spaced bands).
    static float bandFreqHz(int b);

private:
    static constexpr int POOL_SIZE = 2 * MAX_WATCHERS; // active plus one pinned block
    static constexpr int SPEC_POOL = 16;

    enum SlotState : uint8_t { SLOT_FREE = 0, SLOT_ACTIVE = 1, SLOT_STOPPING = 2, SLOT_BUSY = 3 };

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
        int pitchAccN = 0;
        int thinN = 0;      // (a wave's samples so far in the point being made, or those since the last frame)
        float thin[4] = {};

        // SPSC ring (producer: audio thread, consumer: control thread)
        std::atomic<bool> overflow { false };
        std::atomic<uint32_t> wr { 0 };
        std::atomic<uint32_t> rd { 0 };
        float d0[RING_CAP] = {};
        float d1[RING_CAP] = {};
        float d2[RING_CAP] = {};
        float d3[RING_CAP] = {};
        uint8_t meta[RING_CAP] = {};
        double at[RING_CAP] = {};
        TapHit hits[HITS_CAP] = {};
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
        // Publish each pointer once via the active mask. Reuse its storage
        // only after the audio thread has released the slot.
        std::unique_ptr<Slot> slots[POOL_SIZE];
        std::unique_ptr<SpecPipe> specs[SPEC_POOL];
        TapGrSink scratchSink, channelSink;
        std::vector<float> preL, preR, preChanL, preChanR;
        int preCap = 0;
        TapReadout packet;
        void prepare(int n);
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
    bool readLocked(int id, TapReadout& out);
    size_t packLocked(int id, std::vector<uint8_t>& out);
    void updateSpectrumLocked(Pool& p, SpecPipe& sp);
    void pushGainPoint(Slot& s, int bands, float g0, float g1, float g2, double at16);
    void pushLevelPoint(Slot& s, float pkIn, float pkOut, float pkKey, bool hasKey, double at16);
    void pushHitPoint(Slot& s, double at16, float level);
    void pushPitchPoint(Slot& s, float heard, float given, double at16);
    void pushSpectrum(SpecPipe& sp, const float* inL, const float* inR,
                      const float* outL, const float* outR, int n);

    mutable std::mutex ctrlMu; // control thread ONLY; never taken on audio thread
    std::unique_ptr<Pool> poolOwned;
    std::atomic<Pool*> poolPtr { nullptr };
    std::atomic<double> srAtomic { 48000.0 };
    std::atomic<int> maxBlockAtomic { 512 };

    // Lock-free bitmasks published by control thread, read by audio thread
    std::atomic<uint64_t> activeMask { 0 };
    std::atomic<uint32_t> specActiveMask { 0 };
    std::atomic<int> activeNum { 0 };

    // Low bits select a watcher. Reopening it must not accept a packet
    // still in flight for the old face.
    uint32_t generation[MAX_WATCHERS] = {};
    int indexOf(int id) const;
    int userToPool[MAX_WATCHERS] = { -1, -1, -1, -1, -1, -1, -1, -1 };
    uint32_t nextGen = 1;
    uint64_t fftCount = 0;

    // Audio-thread per-block snapshot (no atomics touched during mix!)
    Pool* blockPool = nullptr;
    bool blockActive = false;
    double blockPos16 = 0;
    double blockInc16 = 0;
    uint32_t blockTrackMask = 0;
        uint32_t blockBusMask = 0;
    bool blockMaster = false;
    int blockSlots[MAX_WATCHERS] = {};
    int nBlockSlots = 0;
    int blockSpecs[MAX_WATCHERS] = {};
    int nBlockSpecs = 0;
    TapPlace prePlace;
    int preN = 0;
    TapPlace preChanPlace;
    int preChanN = 0;
};

} // namespace s88
