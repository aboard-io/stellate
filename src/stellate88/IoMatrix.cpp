#include "IoMatrix.h"
#include <algorithm>
#include <cmath>

namespace s88 {

IoMatrixConfig IoMatrixConfig::defaultConfig() {
    IoMatrixConfig cfg;
    cfg.ensureDefaults();
    return cfg;
}

void IoMatrixConfig::ensureDefaults() {
    if (sampleRate < 8000.0 || sampleRate > 384000.0) sampleRate = 48000.0;
    bufferSize = std::clamp(bufferSize, 16, 8192);
    inputChannels = std::clamp(inputChannels, 0, kMaxPhysicalCh);
    outputChannels = std::clamp(outputChannels, 2, kMaxPhysicalCh);
    if (lowLatencyLimitMs < 0.0) lowLatencyLimitMs = 0.0;
    if (inputBuses.empty()) {
        inputBuses.push_back({ "in1-2", "In 1-2", 0, BusWidth::Stereo, true });
    }
    if (outputBuses.empty()) {
        outputBuses.push_back({ "main1-2", "Main 1-2", 0, BusWidth::Stereo, true });
        outputBuses.push_back({ "cue-a", "Cue A", 2, BusWidth::Stereo, true });
        outputBuses.push_back({ "cue-b", "Cue B", 4, BusWidth::Stereo, true });
    }
    if (cues[0].name.empty()) { cues[0].name = "Cue A"; cues[0].outBus = outputBuses.size() > 1 ? 1 : -1; }
    if (cues[1].name.empty()) { cues[1].name = "Cue B"; cues[1].outBus = outputBuses.size() > 2 ? 2 : -1; }
}

int IoMatrixConfig::lowLatencyLimitSamples() const {
    if (!lowLatencyActive || lowLatencyLimitMs <= 0.0) return PDC_CAP;
    return std::clamp(int(std::lround(lowLatencyLimitMs * 0.001 * sampleRate)), 0, PDC_CAP - 1);
}

int IoMatrixConfig::armedCount() const {
    int c = 0;
    for (const auto& t : tracks) if (t.arm) ++c;
    return c;
}

bool IoMatrixConfig::validate(std::string* why) const {
    if (inputBuses.size() > kMaxInputBuses) {
        if (why) *why = "Too many input buses";
        return false;
    }
    if (outputBuses.size() > kMaxOutputBuses) {
        if (why) *why = "Too many output buses";
        return false;
    }
    for (const auto& b : inputBuses) {
        if (b.firstCh < 0 || b.firstCh + b.channels() > kMaxPhysicalCh) {
            if (why) *why = "Input bus channel out of range: " + b.name;
            return false;
        }
    }
    for (const auto& b : outputBuses) {
        if (b.firstCh < 0 || b.firstCh + b.channels() > kMaxPhysicalCh) {
            if (why) *why = "Output bus channel out of range: " + b.name;
            return false;
        }
    }
    return true;
}

void PingCalibrator::start(int maxWindowSamples, float threshold) {
    running = true;
    emitted = false;
    elapsed = 0;
    maxWindow = std::clamp(maxWindowSamples, 16, PDC_CAP - 1);
    thr = std::clamp(threshold, 1e-4f, 0.99f);
    bestPeak = 0.f;
    bestAt = -1;
}

void PingCalibrator::cancel() {
    running = false;
    emitted = false;
    elapsed = 0;
    bestPeak = 0.f;
    bestAt = -1;
}

void PingCalibrator::emit(float* outL, float* outR, int n) {
    if (!running || n <= 0) return;
    if (outL) std::fill_n(outL, n, 0.f);
    if (outR) std::fill_n(outR, n, 0.f);
    if (!emitted) {
        if (outL) outL[0] = 1.f;
        if (outR) outR[0] = 1.f;
        emitted = true;
    }
}

bool PingCalibrator::feed(const float* inL, const float* inR, int n, int& outLatencySamples) {
    if (!running || n <= 0) return false;
    for (int i = 0; i < n; ++i) {
        const float a = std::max(inL ? std::fabs(inL[i]) : 0.f, inR ? std::fabs(inR[i]) : 0.f);
        const int idx = elapsed + i;
        if (a >= thr && a > bestPeak) {
            bestPeak = a;
            bestAt = idx;
            // First sharp Dirac peak wins once we pass a short 16-sample settling tail.
        }
        if (bestAt >= 0 && idx >= bestAt + 16) {
            outLatencySamples = bestAt;
            running = false;
            return true;
        }
        if (idx >= maxWindow) {
            outLatencySamples = bestAt; // -1 if nothing exceeded threshold
            running = false;
            return true;
        }
    }
    elapsed += n;
    return false;
}

int PingCalibrator::measureImpulseLatency(const float* returnBuf, int n, float threshold) {
    if (!returnBuf || n <= 0) return -1;
    float best = 0.f;
    int bestIdx = -1;
    for (int i = 0; i < n; ++i) {
        const float a = std::fabs(returnBuf[i]);
        if (a >= threshold && a > best) {
            best = a;
            bestIdx = i;
        }
    }
    return bestIdx;
}

void applyDirectMonitor(const float* const* physIn, int numPhysIn,
                        const IoMatrixConfig& cfg, int trackIdx,
                        bool transportPlaying, bool armed,
                        float* outL, float* outR, int n,
                        bool addToOutput) {
    if (!physIn || numPhysIn <= 0 || !outL || !outR || n <= 0) return;
    if (trackIdx < 0 || trackIdx >= S88_TRACKS) return;
    const TrackIoRoute& tr = cfg.tracks[size_t(trackIdx)];
    if (!shouldDirectMonitor(tr.monitor, armed || tr.arm, transportPlaying)) return;
    if (tr.inputBus < 0 || size_t(tr.inputBus) >= cfg.inputBuses.size()) return;
    const PhysicalBus& bus = cfg.inputBuses[size_t(tr.inputBus)];
    if (!bus.enabled || bus.firstCh < 0 || bus.firstCh >= numPhysIn) return;
    const float* inL = physIn[bus.firstCh];
    const bool stereo = bus.width == BusWidth::Stereo && (bus.firstCh + 1 < numPhysIn);
    const float* inR = stereo ? physIn[bus.firstCh + 1] : inL;
    if (!inL) return;
    for (int i = 0; i < n; ++i) {
        const float l = inL[i];
        const float r = inR ? inR[i] : l;
        if (addToOutput) { outL[i] += l; outR[i] += r; }
        else { outL[i] = l; outR[i] = r; }
    }
}

void mixCueBuses(const float* const* trackL, const float* const* trackR,
                 const float* trackGain, int nTracks,
                 const IoMatrixConfig& cfg,
                 float* cueL[kMaxCueBuses], float* cueR[kMaxCueBuses], int n) {
    if (n <= 0) return;
    for (int c = 0; c < kMaxCueBuses; ++c) {
        if (cueL[c]) std::fill_n(cueL[c], n, 0.f);
        if (cueR[c]) std::fill_n(cueR[c], n, 0.f);
    }
    const int limit = std::min(nTracks, S88_TRACKS);
    for (int t = 0; t < limit; ++t) {
        if (!trackL[t] || !trackR[t]) continue;
        const TrackIoRoute& tr = cfg.tracks[size_t(t)];
        const float fader = trackGain ? trackGain[t] : 1.f;
        for (int c = 0; c < kMaxCueBuses; ++c) {
            if (!cueL[c] || !cueR[c]) continue;
            const float amt = std::clamp(tr.cueSend[c], 0.f, 1.f) * std::max(0.f, cfg.cues[size_t(c)].level);
            if (amt <= 1e-6f) continue;
            const float g = tr.cuePre[c] ? amt : amt * fader;
            for (int i = 0; i < n; ++i) {
                cueL[c][i] += trackL[t][i] * g;
                cueR[c][i] += trackR[t][i] * g;
            }
        }
    }
}

Json ioMatrixToJson(const IoMatrixConfig& cfg) {
    Json o = Json::object();
    o.set("deviceName", cfg.deviceName);
    o.set("sampleRate", cfg.sampleRate);
    o.set("bufferSize", cfg.bufferSize);
    o.set("inputChannels", cfg.inputChannels);
    o.set("outputChannels", cfg.outputChannels);
    o.set("lowLatencyLimitMs", cfg.lowLatencyLimitMs);
    o.set("lowLatencyActive", cfg.lowLatencyActive);

    auto encodeBuses = [](const std::vector<PhysicalBus>& list) {
        Json arr = Json::array();
        for (const auto& b : list) {
            Json bj = Json::object();
            bj.set("id", b.id);
            bj.set("name", b.name);
            bj.set("firstCh", b.firstCh);
            bj.set("width", b.channels());
            bj.set("enabled", b.enabled);
            arr.push(bj);
        }
        return arr;
    };
    o.set("inputBuses", encodeBuses(cfg.inputBuses));
    o.set("outputBuses", encodeBuses(cfg.outputBuses));

    Json cj = Json::array();
    for (int c = 0; c < kMaxCueBuses; ++c) {
        Json q = Json::object();
        q.set("name", cfg.cues[size_t(c)].name);
        q.set("outBus", cfg.cues[size_t(c)].outBus);
        q.set("level", double(cfg.cues[size_t(c)].level));
        q.set("preFader", cfg.cues[size_t(c)].preFader);
        cj.push(q);
    }
    o.set("cues", cj);

    Json tj = Json::array();
    for (int t = 0; t < S88_TRACKS; ++t) {
        const auto& tr = cfg.tracks[size_t(t)];
        Json q = Json::object();
        q.set("inputBus", tr.inputBus);
        q.set("outputBus", tr.outputBus);
        q.set("arm", tr.arm);
        q.set("monitor", std::string(monitorModeName(tr.monitor)));
        Json cs = Json::array(), cp = Json::array();
        for (int c = 0; c < kMaxCueBuses; ++c) {
            cs.push(double(tr.cueSend[c]));
            cp.push(tr.cuePre[c]);
        }
        q.set("cueSend", cs);
        q.set("cuePre", cp);
        tj.push(q);
    }
    o.set("tracks", tj);

    Json mj = Json::array();
    for (const auto& m : cfg.midiPorts) {
        Json q = Json::object();
        q.set("portId", m.portId);
        q.set("name", m.name);
        q.set("isInput", m.isInput);
        q.set("enabled", m.enabled);
        q.set("clock", m.clock);
        q.set("sync", m.sync);
        q.set("mpe", m.mpe);
        q.set("channel", m.channel);
        q.set("offsetMs", m.offsetMs);
        q.set("mpeLowerMembers", m.mpeLowerMembers);
        q.set("mpeUpperMembers", m.mpeUpperMembers);
        q.set("mpeBendRange", m.mpeBendRange);
        mj.push(q);
    }
    o.set("midiPorts", mj);
    return o;
}

IoMatrixConfig ioMatrixFromJson(const Json& j) {
    IoMatrixConfig cfg;
    if (!j.isObject()) { cfg.ensureDefaults(); return cfg; }
    if (j["deviceName"].isString()) cfg.deviceName = j["deviceName"].str("Default");
    if (j["sampleRate"].isNumber()) cfg.sampleRate = j["sampleRate"].num(48000.0);
    if (j["bufferSize"].isNumber()) cfg.bufferSize = j["bufferSize"].integer(256);
    if (j["inputChannels"].isNumber()) cfg.inputChannels = j["inputChannels"].integer(2);
    if (j["outputChannels"].isNumber()) cfg.outputChannels = j["outputChannels"].integer(2);
    if (j["lowLatencyLimitMs"].isNumber()) cfg.lowLatencyLimitMs = std::max(0.0, j["lowLatencyLimitMs"].num(0.0));
    if (j.has("lowLatencyActive")) cfg.lowLatencyActive = j["lowLatencyActive"].num(0) != 0;

    auto decodeBuses = [](const Json& arr, std::vector<PhysicalBus>& out, int maxN) {
        out.clear();
        for (const auto& bj : arr.items()) {
            if (!bj.isObject() || int(out.size()) >= maxN) continue;
            PhysicalBus b;
            b.id = bj["id"].str("bus" + std::to_string(out.size()));
            b.name = bj["name"].str(b.id);
            b.firstCh = std::clamp(bj["firstCh"].integer(0), 0, kMaxPhysicalCh - 1);
            b.width = bj["width"].integer(2) == 1 ? BusWidth::Mono : BusWidth::Stereo;
            if (b.firstCh + b.channels() > kMaxPhysicalCh) b.width = BusWidth::Mono;
            b.enabled = bj.has("enabled") ? bj["enabled"].num(1) != 0 : true;
            out.push_back(std::move(b));
        }
    };
    if (j["inputBuses"].isArray()) decodeBuses(j["inputBuses"], cfg.inputBuses, kMaxInputBuses);
    if (j["outputBuses"].isArray()) decodeBuses(j["outputBuses"], cfg.outputBuses, kMaxOutputBuses);

    if (j["cues"].isArray()) {
        const auto& cs = j["cues"].items();
        for (int c = 0; c < kMaxCueBuses && size_t(c) < cs.size(); ++c) {
            const Json& q = cs[size_t(c)];
            if (!q.isObject()) continue;
            cfg.cues[size_t(c)].name = q["name"].str(c == 0 ? "Cue A" : "Cue B");
            cfg.cues[size_t(c)].outBus = q["outBus"].integer(-1);
            cfg.cues[size_t(c)].level = float(std::clamp(q["level"].num(1.0), 0.0, 2.0));
            cfg.cues[size_t(c)].preFader = q.has("preFader") ? q["preFader"].num(1) != 0 : true;
        }
    }

    if (j["tracks"].isArray()) {
        const auto& ts = j["tracks"].items();
        for (int t = 0; t < S88_TRACKS && size_t(t) < ts.size(); ++t) {
            const Json& q = ts[size_t(t)];
            if (!q.isObject()) continue;
            auto& tr = cfg.tracks[size_t(t)];
            tr.inputBus = q["inputBus"].integer(0);
            tr.outputBus = q["outputBus"].integer(0);
            tr.arm = q["arm"].num(0) != 0;
            tr.monitor = q["monitor"].isString() ? monitorModeFrom(q["monitor"].str("AUTO"))
                                                 : static_cast<MonitorMode>(std::clamp(q["monitor"].integer(1), 0, 2));
            for (int c = 0; c < kMaxCueBuses; ++c) {
                if (q["cueSend"].isArray() && size_t(c) < q["cueSend"].size())
                    tr.cueSend[c] = float(std::clamp(q["cueSend"][size_t(c)].num(0.0), 0.0, 1.0));
                if (q["cuePre"].isArray() && size_t(c) < q["cuePre"].size())
                    tr.cuePre[c] = q["cuePre"][size_t(c)].num(1) != 0;
            }
        }
    }

    if (j["midiPorts"].isArray()) {
        for (const auto& q : j["midiPorts"].items()) {
            if (!q.isObject()) continue;
            MidiRouteDesc m;
            m.portId = q["portId"].str("");
            m.name = q["name"].str(m.portId);
            m.isInput = q.has("isInput") ? q["isInput"].num(1) != 0 : true;
            m.enabled = q.has("enabled") ? q["enabled"].num(1) != 0 : true;
            m.clock = q["clock"].num(0) != 0;
            m.sync = q["sync"].num(0) != 0;
            m.mpe = q["mpe"].num(0) != 0;
            m.channel = std::clamp(q["channel"].integer(0), 0, 16);
            m.offsetMs = std::clamp(q["offsetMs"].integer(0), -500, 500);
            m.mpeLowerMembers = std::clamp(q["mpeLowerMembers"].integer(0), 0, 14);
            m.mpeUpperMembers = std::clamp(q["mpeUpperMembers"].integer(0), 0, 14);
            m.mpeBendRange = std::clamp(q["mpeBendRange"].integer(48), 1, 96);
            cfg.midiPorts.push_back(std::move(m));
        }
    }

    cfg.ensureDefaults();
    return cfg;
}

} // namespace s88
