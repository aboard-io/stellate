// A VERY LONG GOODNIGHT (docs/GOODNIGHT.md): the director for Nell and Bert beside the Tape Table.
// Decides their eight tricks from the engine's own meters on the song's sixteenths, with no wall clock and no random
// number but one seeded by the song and the place in it. Runs on the audio thread with zero allocation, never edits the
// song, and with stay on does nothing at all.
#pragma once
#include "TapeAir.h"
#include "TapeWalk.h"
#include <cstdint>

namespace s88 {

struct TapeStatus;

enum NightTrick {
    TN_NONE = -1,
    TN_NEARER = 0,
    TN_AWAY = 1,
    TN_STEPS = 2,
    TN_AFTERYOU = 3,
    TN_WINDING = 4,
    TN_POLISH = 5,
    TN_MOTH = 6,
    TN_BASKET = 7,
    TN_COUNT = 8
};

const char* nightTrickName(int id);
int nightTrickIndex(const char* name);

struct NightSettings {
    bool on = false;
    bool stay = false;
    uint32_t seed = 7;
    uint8_t tricks[TN_COUNT] = { 1, 1, 1, 1, 1, 1, 1, 1 };
};

struct NightActorStatus {
    int trick = TN_NONE;
    double since = 0;
    double duration = 0;
    float amount = 0;
};

struct NightStatus {
    bool on = false;
    bool stay = false;
    double now = 0;      // the sixteenth it is, on the clock that since is read from
    int clock = 0;       // 0..540 minutes past eight: stops at five
    int dress = 0;       // 0..6: nightshirt .. hat
    bool asleep = false; // Nell, at five
    NightActorStatus nell;
    NightActorStatus bert;
    bool hasStone = false;
    float stone = 0;     // cm along hill, valid when hasStone
    float heard = 0;     // 0..1
    float sent = 0;      // 0..1
    float howl = 0;      // Hz, 0 for none
    double laps = 0;
};

// Live offsets applied to the tape, heads, air and walk slots without ever mutating the song.
struct NightOutputs {
    float headShift[4] = {};     // fraction of loop added to each head's position (AFTERYOU)
    float speedPull = 0;         // fractional tape speed pull >= 0 (WINDING)
    float lossLevel = 0;         // floor for TH_LOSS head level 0..1 (BASKET)
    float dirtScale = 1;         // multiplier for static head dirt during/after POLISH
    bool cleanHeads = false;     // edge pulse: polish caked oxide off playback heads
    bool airActive = false;      // whether air positions/turns are overridden
    float speakerTurnOff = 0;    // turns added to s0 (AWAY, asleep)
    float micDx = 0, micDy = 0;  // cm offset applied to m0 (NEARER, STEPS)
    float nellDx = 0, nellDy = 0, nellTurnOff = 0;
    float bertDx = 0, bertDy = 0, bertTurnOff = 0;
    bool nellMoving = false, bertMoving = false;
};

class TapeNight {
public:
    static constexpr int grid = TapeWalk::grid; // 64 samples: aligned with TapeWalk & TapeAir

    void prepare(double sr);
    void reset(bool keepQueued = false); // resets clock, dress, stone, asleep, moth, actors, meters (night.use / take start)

    // External one-shot actions (from TapeTable::act: TA_NIGHT_DO, TA_KNOCK, TA_NIGHT_RESET)
    void triggerNow(int trickId);
    void knock();

    // Called per sample inside TapeTable::turn (slice-aligned to `grid` samples)
    struct SampleIn {
        bool playing = false;
        double step = 0;          // current song/free sixteenth
        double sps = 6000;        // samples per sixteenth
        double lapSteps = 64;     // loop length in sixteenths
        double posFrac = 0;       // head 0 / reel pos in [0, 1)
        double playPhase = 0;     // first TH_PLAY head's phase on tape in [0, 1)
        int way = 1;              // +1 forward, -1 backward
        double travelDelta = 0;   // |r| / T.n for this sample (laps)
        double speed = 76.2;      // physical tape speed cm/s
        float left = 1;           // oxide left 0..1
        float fbPeak = 0;         // |fbL| + |fbR| * 0.5
        float headAbs[4] = {};    // per-head instantaneous level
        int headKind[4] = {};     // TH_OFF..TH_LOSS
        float playCaked = 0;      // max caked oxide on TH_PLAY heads (microns)
        float playDirt = 0;       // max static dirt on TH_PLAY heads (0..1)
        float baseMicX = 125;     // m0 home x (cm)
        float baseMicY = 40;      // m0 home y (cm)
        float baseSpkX = -125;    // s0 home x (cm)
        float baseSpkY = 40;      // s0 home y (cm)
        bool hasAir = false;
        float airAmp = 0;
    };

    void stepSample(const NightSettings& cfg, const SampleIn& in);
    // Called per sample right after TapeAir::run on the same `grid`-aligned slice
    void observeAir(const NightSettings& cfg, float spkOut, float micL, float micR);
    // Called at every `grid` sample boundary after observeAir completes that slice
    void tickGrid(const NightSettings& cfg, const SampleIn& in);

    // Per-sample synthesis outputs (zero when idle / stay)
    float knockSample(); // wooden door knocker hit (into mic/record head & direct)
    float mothSample(double playPhase, int way, const NightSettings& cfg); // small click at caught spot

    // Live outputs read by TapeTable and TapeAir
    const NightOutputs& out() const { return live; }
    bool active(const NightSettings& cfg) const { return cfg.on && (!cfg.stay || manualActive()); }
    bool manualActive() const { return (nell.trick != TN_NONE && nell.manual) || (bert.trick != TN_NONE && bert.manual); }
    bool knocking() const { return knockAt >= 0; }

    // Apply air offsets on top of standing speaker/mic arrays (inside TapeAir::run at `due(i)`)
    void standAir(const WalkSet* walk, const AirSettings& base, AirSpeaker* speakers, AirMic* mics) const;
    // Snapshot POD status & walk overrides at the end of TapeTable::play (RT-safe, no shared_ptr kept)
    void snapshot(const NightSettings& cfg, const WalkSet* walk, const AirSettings& air);
    // Write snapshotted status and walk overrides into TapeStatus
    void readStatus(TapeStatus& st) const;
    // Direct status query (for standalone tests)
    void status(const NightSettings& cfg, NightStatus& out) const;

private:
    struct Actor {
        int trick = TN_NONE;
        double since = 0;
        double duration = 0;
        float amount = 0;
        bool manual = false;
        double restUntil = 0;
    };

    static constexpr int howlN = 512; // 21.3 ms at 24 kHz (2x downsampled from 48 kHz)
    static constexpr int mothBins = 64;

    double sr = 48000;
    bool wasOn = false;
    uint32_t lastSeed = 7;

    // Timeline
    double curStep = 0;
    double freeStep = 0;
    int64_t lastQ = -1;
    bool stepDue = false;
    uint64_t sampleIdx = 0;
    double laps = 0;
    double dressLap = 0; // (the lap before which Bert puts nothing more on)
    int clockMin = 0;
    bool asleep = false;

    // Actors & scheduling
    Actor nell, bert;
    double lastStartStep = -100;
    double cooldownUntil[TN_COUNT] = {};
    int pendingManual = TN_NONE;

    // Long-term story state (reset by night.use / reset())
    int dress = 0;
    bool dyingEcho = false;
    bool hasStone = false;
    float stoneCm = 0;
    int stepsStopCount = 0;
    float lastStepsStopX = 125;

    // Moth state
    bool mothOn = false;
    double mothPos = 0;
    double prevPlayPhase = -1;
    int mothClickAt = -1; // 0..63 while click plays, -1 idle
    int mothBin = -1;
    float binPeak[mothBins] = {};
    float lapBinSum = 0;
    int lapBinCount = 0;
    float lapMean = 0;
    uint8_t accentStreak[mothBins] = {};
    int mothCandidate = -1;

    // Polish state (smoothly keeps cleaned dirt low after polishing)
    float polishEffect = 0; // 0..1

    // Knocker synthesis state
    int knockAt = -1; // 0..knockLen-1 while knocking, -1 idle
    static constexpr int knockLen = 2200;

    // Meters (accumulated per sixteenth)
    double qSamples = 0;
    double qFbSq = 0, qMicSq = 0, qSpkSq = 0;
    double qHeadSq[4] = {};
    float sent = 0;
    float heard = 0;
    float prevReply = 0;
    int replyTick = 0;
    float replyAcc = 0;
    int louderStreak = 0;
    int sustainStreak = 0;
    int bothHeadsStreak = 0;
    int quietLaps = 0;

    // Howl detector (2x downsampled circular buffer)
    float howlBuf[howlN] = {};
    int howlAt = 0;
    bool howlHalf = false;
    float howlAcc = 0;
    float howlHz = 0;
    float prevHowlHz = 0;
    int howlStreak = 0;

    // Smoothed audio/position outputs (zero-click)
    NightOutputs live;
    float smHeadShift[4] = {};
    float smSpeedPull = 0;
    float smLossLevel = 0;
    float smSpkTurn = 0;
    float smMicDx = 0, smMicDy = 0;
    float smNellDx = 0, smNellDy = 0, smNellTurn = 0;
    float smBertDx = 0, smBertDy = 0, smBertTurn = 0;
    int secondPlayHead = 2;
    double lapStepsNow = 64;
    float homeSpkX = -125, homeSpkY = 40, homeMicX = 125, homeMicY = 40;

    // POD status snapshot updated at the end of each TapeTable::play block
    NightStatus snap;
    int snapWalkN = 0;
    float snapWalk[4][5] = {};

    static bool isNell(int id);
    static float envelope(int trick, float u);
    static uint32_t hash(uint32_t seed, int64_t step, uint32_t salt);
    float measureHowl() const;
    void startActor(Actor& a, int id, double step, double dur, bool manual);
    void putOn();
    void onSixteenth(const NightSettings& cfg, const SampleIn& in);
    void updateTargets(const NightSettings& cfg, const SampleIn& in);
};

} // namespace s88
