// Multi-bus Physical I/O Matrix, Direct Monitoring, Cue Mixes, External Hardware Insert
// latency ping calibration, and MIDI/Clock/MPE routing descriptors (pure C++17, JUCE-free).
#pragma once
#include "Json.h"
#include "Pdc.h"
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <string>
#include <vector>

namespace s88 {

#ifndef S88_TRACKS
#define S88_TRACKS 16
#endif

constexpr int kMaxPhysicalCh = 32;
constexpr int kMaxInputBuses = 16;
constexpr int kMaxOutputBuses = 16;
constexpr int kMaxCueBuses = 2; // Cue A, Cue B

enum class MonitorMode : uint8_t {
    Off = 0,
    Auto = 1,
    In = 2,
};

enum class BusWidth : uint8_t {
    Mono = 1,
    Stereo = 2,
};

inline const char* monitorModeName(MonitorMode m) {
    switch (m) {
    case MonitorMode::Off: return "OFF";
    case MonitorMode::In:  return "IN";
    default:               return "AUTO";
    }
}

inline MonitorMode monitorModeFrom(const std::string& s) {
    if (s == "OFF" || s == "off") return MonitorMode::Off;
    if (s == "IN" || s == "in") return MonitorMode::In;
    return MonitorMode::Auto;
}

struct PhysicalBus {
    std::string id;
    std::string name;
    int firstCh = 0; // 0-indexed physical channel
    BusWidth width = BusWidth::Stereo;
    bool enabled = true;

    int channels() const { return width == BusWidth::Mono ? 1 : 2; }
};

struct CueBus {
    std::string name;
    int outBus = -1; // -1 unassigned, else index into outputBuses
    float level = 1.f;
    bool preFader = true;
};

struct TrackIoRoute {
    int inputBus = 0;  // -1 none, else index into inputBuses
    int outputBus = 0; // 0 Main, else index into outputBuses
    bool arm = false;
    MonitorMode monitor = MonitorMode::Auto;
    float cueSend[kMaxCueBuses] = { 0.f, 0.f };
    bool cuePre[kMaxCueBuses] = { true, true };
};

struct ExtHardwareInsert {
    int sendBus = -1;
    int returnBus = -1;
    float sendGainDb = 0.f;
    float returnGainDb = 0.f;
    int measuredLatencySamples = 0;
    bool calibrated = false;
};

struct MidiRouteDesc {
    std::string portId;
    std::string name;
    bool isInput = true;
    bool enabled = true;
    bool clock = false;
    bool sync = false;
    bool mpe = false;
    int channel = 0; // 0 = omni, 1..16
    int offsetMs = 0; // -500..500
    int mpeLowerMembers = 0;
    int mpeUpperMembers = 0;
    int mpeBendRange = 48;
};

struct IoMatrixConfig {
    std::string deviceName = "Default";
    double sampleRate = 48000.0;
    int bufferSize = 256;
    int inputChannels = 2;
    int outputChannels = 2;
    double lowLatencyLimitMs = 0.0; // 0 = disabled
    bool lowLatencyActive = false;
    std::vector<PhysicalBus> inputBuses;
    std::vector<PhysicalBus> outputBuses;
    std::array<CueBus, kMaxCueBuses> cues;
    std::array<TrackIoRoute, S88_TRACKS> tracks;
    std::vector<MidiRouteDesc> midiPorts;

    static IoMatrixConfig defaultConfig();
    void ensureDefaults();
    int lowLatencyLimitSamples() const;
    int armedCount() const;
    bool validate(std::string* why = nullptr) const;
};

// Impulse latency ping calibrator for external hardware inserts (zero allocation in audio path).
class PingCalibrator {
public:
    void start(int maxWindowSamples = PDC_CAP - 1, float threshold = 0.1f);
    void cancel();
    bool active() const { return running; }
    // Generates outgoing ping impulse into outL/outR (single Dirac spike at frame 0).
    void emit(float* outL, float* outR, int n);
    // Inspects returning mono/stereo signal; returns true once latency is detected or timeout elapsed.
    bool feed(const float* inL, const float* inR, int n, int& outLatencySamples);
    // One-shot peak detector for offline/buffer ping tests. Returns sample index or -1.
    static int measureImpulseLatency(const float* returnBuf, int n, float threshold = 0.1f);

private:
    bool running = false;
    bool emitted = false;
    int elapsed = 0;
    int maxWindow = PDC_CAP - 1;
    float thr = 0.1f;
    float bestPeak = 0.f;
    int bestAt = -1;
};

// Direct monitoring helper: returns true if track should monitor live input.
inline bool shouldDirectMonitor(MonitorMode mode, bool armed, bool transportPlaying) {
    if (mode == MonitorMode::In) return true;
    if (mode == MonitorMode::Auto) return armed && !transportPlaying;
    return false;
}

// Mixes physical input bus channels into stereo track buffer when direct monitoring is active.
void applyDirectMonitor(const float* const* physIn, int numPhysIn,
                        const IoMatrixConfig& cfg, int trackIdx,
                        bool transportPlaying, bool armed,
                        float* outL, float* outR, int n,
                        bool addToOutput = true);

// Sums per-track Cue A/B sends into stereo cue output buffers.
void mixCueBuses(const float* const* trackL, const float* const* trackR,
                 const float* trackGain, int nTracks,
                 const IoMatrixConfig& cfg,
                 float* cueL[kMaxCueBuses], float* cueR[kMaxCueBuses], int n);

// JSON serialization helpers for songs and Standalone device config.
Json ioMatrixToJson(const IoMatrixConfig& cfg);
IoMatrixConfig ioMatrixFromJson(const Json& j);

} // namespace s88
