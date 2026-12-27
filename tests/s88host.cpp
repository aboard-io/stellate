// Native C++17 verification for:
//   1. Multithreaded DAG AudioGraph (topological levels, cycle safety, bit-identity vs single-threaded Engine)
//   2. Full-graph PDC expanded to PDC_CAP = 65536 (cancel > 16384 samples) + Low Latency Mode bypass
//   3. IoMatrix (named buses up to 32ch, direct monitor, cue mixes, JSON round-trip, impulse Latency Ping)
//   4. Auto-Freeze stem fallback (missing/crashed plugin seamlessly plays rendered stem)
//   5. Real out-of-process s88-plugin-worker POSIX IPC (gain, 512-sample latency, state restore, crash survival, reload)
#include "../src/host/PluginHostManager.h"
#include "../src/stellate88/AudioGraph.h"
#include "../src/stellate88/ExternalNode.h"
#include "../src/stellate88/IoMatrix.h"
#include "../src/stellate88/Studio.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <filesystem>
#include <memory>
#include <string>
#include <vector>

using namespace s88;
using namespace s88::host;

namespace {
int failures = 0;

void check(bool ok, const std::string& msg) {
    std::printf("%s %s\n", ok ? "ok  " : "FAIL", msg.c_str());
    if (!ok) ++failures;
}

constexpr double SR = 48000.0;
constexpr int BLOCK = 256;

std::string sineTrack(const char* name, int note, const std::string& extra = "") {
    return std::string("{\"name\":\"") + name + "\"" + extra +
           ",\"mode\":0,\"level\":80,\"pan\":0,\"patch\":{\"algo\":11,\"filter\":0,\"level\":90,\"slop\":0,"
           "\"ops\":[{\"type\":\"OSC\",\"wave\":0,\"level\":100,\"env\":{\"a\":0,\"d\":100,\"s\":100,\"r\":0}}]},"
           "\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[{\"s\":0,\"n\":" + std::to_string(note) + ",\"l\":16,\"v\":100}]}]}";
}

std::string makeSong(const std::vector<std::string>& tracks, const std::string& extra = "") {
    std::string t, pats;
    for (size_t i = 0; i < tracks.size(); ++i) {
        t += (i ? "," : "") + tracks[i];
        pats += (i ? ",0" : "0");
    }
    return "{\"v\":3,\"name\":\"HOSTTEST\",\"bpm\":120,\"swing\":50,\"key\":0,\"scale\":\"MINOR\",\"master\":80,\"tracks\":[" +
           t + "],\"scenes\":[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[" + pats +
           "]}],\"sections\":[{\"scene\":\"s1\",\"bars\":4}],\"fx\":[{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}],"
           "\"machine\":{\"dac\":\"CLEAN\"}" + extra + "}";
}

double rms(const std::vector<float>& x, size_t from = 0, size_t to = ~size_t(0)) {
    to = std::min(to, x.size());
    double s = 0.0;
    for (size_t i = from; i < to; ++i) s += double(x[i]) * double(x[i]);
    return to > from ? std::sqrt(s / double(to - from)) : 0.0;
}

double db(double v) { return 20.0 * std::log10(v + 1e-12); }

} // namespace

int main() {
    // ------------------------------------------------------------------ 1. DAG level plan & bit-identity
    {
        DagLevelPlan plan = DagLevelPlan::build(4, { { 0, 2 }, { 1, 2 }, { 2, 3 } });
        check(!plan.hasCycle && plan.levels.size() == 3 && plan.levels[0].size() == 2 && plan.levels[1].size() == 1 && plan.levels[2].size() == 1,
              "DAG topological level plan orders independent tracks in parallel");
        DagLevelPlan cyc = DagLevelPlan::build(2, { { 0, 1 }, { 1, 0 } });
        check(cyc.hasCycle && cyc.levels.size() == 1 && cyc.levels[0].size() == 2,
              "DAG cycle detection falls back cleanly without deadlock");

        const std::string js = makeSong({
            sineTrack("T1", 48), sineTrack("T2", 52), sineTrack("T3", 55), sineTrack("T4", 60),
            sineTrack("T5", 64), sineTrack("T6", 67), sineTrack("T7", 72), sineTrack("T8", 76)
        });
        auto renderWith = [&](bool parallel) {
            Studio studio;
            studio.prepare(SR, BLOCK);
            studio.setSong(js);
            studio.setTransport(0, 0, 0, 100);
            Engine& e = studio.engine();
            e.setParallelTracks(parallel, parallel ? 4 : 0);
            std::vector<float> L(BLOCK), R(BLOCK), outL, outR;
            e.process(L.data(), R.data(), nullptr, BLOCK);
            e.command({ Command::Play });
            for (int b = 0; b < 40; ++b) {
                e.process(L.data(), R.data(), nullptr, BLOCK);
                outL.insert(outL.end(), L.begin(), L.end());
                outR.insert(outR.end(), R.begin(), R.end());
            }
            return std::make_pair(outL, outR);
        };
        const auto single = renderWith(false);
        const auto multi = renderWith(true);
        const bool bitIdentical = (single.first.size() == multi.first.size()) &&
                                  (std::memcmp(single.first.data(), multi.first.data(), single.first.size() * sizeof(float)) == 0) &&
                                  (std::memcmp(single.second.data(), multi.second.data(), single.second.size() * sizeof(float)) == 0);
        check(bitIdentical && rms(single.first) > 0.01,
              "Multithreaded DAG track render is bit-identical to single-threaded");
    }

    // ------------------------------------------------------------------ 2. Full-graph PDC_CAP = 65536 + Low Latency Mode
    {
        check(PDC_CAP == 65536, "PDC_CAP expanded to 65536 samples (1.36 s @ 48 kHz)");
        constexpr int LONG_LAT = 24000; // > old 16384 limit!
        const std::string js = makeSong({ sineTrack("A", 45, ",\"phase\":1"), sineTrack("B", 45) });
        Studio studio;
        studio.prepare(SR, BLOCK);
        studio.setSong(js);
        studio.setTransport(0, 0, 0, 100);
        Engine& e = studio.engine();
        std::vector<float> L(BLOCK), R(BLOCK);
        std::vector<std::vector<float>> tb(2 * numTracks, std::vector<float>(BLOCK));
        float* to[2 * numTracks];
        for (int c = 0; c < 2 * numTracks; ++c) to[c] = tb[size_t(c)].data();
        e.process(L.data(), R.data(), to, BLOCK);
        e.testLatency(0, 0, LONG_LAT);
        for (int b = 0; b < 3; ++b) { e.process(L.data(), R.data(), to, BLOCK); studio.idle(); }
        e.command({ Command::Play });
        std::vector<float> outL, refL;
        for (int b = 0; b < 140; ++b) {
            e.process(L.data(), R.data(), to, BLOCK);
            outL.insert(outL.end(), L.begin(), L.end());
            for (int i = 0; i < BLOCK; ++i) refL.push_back(tb[2][size_t(i)] + tb[3][size_t(i)]);
        }
        const size_t from = size_t(LONG_LAT + 4096);
        const double cancel = db(rms(outL, from)) - db(rms(refL, from) * 0.5);
        check(e.pdcDelay() == LONG_LAT && cancel < -100.0,
              "PDC aligns 24000-sample latency beyond old 16384 cap (cancel " + std::to_string(cancel) + " dB)");

        // Low Latency Mode: arm track 0 with 24000-sample latency (500 ms) and 5 ms limit -> bypassed!
        Studio llStudio;
        llStudio.prepare(SR, BLOCK);
        llStudio.setSong(makeSong({ sineTrack("A", 45, ",\"arm\":1"), sineTrack("B", 45) }));
        Engine& le = llStudio.engine();
        le.setLowLatencyMode(true, 5.0);
        le.process(L.data(), R.data(), nullptr, BLOCK);
        le.testLatency(0, 0, LONG_LAT);
        for (int b = 0; b < 4; ++b) le.process(L.data(), R.data(), nullptr, BLOCK);
        const Status lst = le.status();
        check(lst.lowLatencyOn && le.insertPlace(0, 0)->passedBy.load() && lst.pdcTotal == 0,
              "Low Latency Mode bypasses high-latency insert on armed track");
    }

    // ------------------------------------------------------------------ 3. IoMatrix + Latency Ping
    {
        IoMatrixConfig io = IoMatrixConfig::defaultConfig();
        io.inputChannels = 32;
        io.outputChannels = 32;
        io.inputBuses.push_back({ "vox", "Vocals 3", 2, BusWidth::Mono, true });
        io.outputBuses.push_back({ "ext", "Ext HW 7-8", 6, BusWidth::Stereo, true });
        io.tracks[0].inputBus = 1;
        io.tracks[0].outputBus = 3;
        io.tracks[0].arm = true;
        io.tracks[0].monitor = MonitorMode::Auto;
        io.tracks[0].cueSend[0] = 0.75f;
        io.tracks[0].cuePre[0] = true;
        io.lowLatencyActive = true;
        io.lowLatencyLimitMs = 4.0;
        io.midiPorts.push_back({ "m1", "Studio Keys", true, true, true, true, true, 0, -2, 0, 14, 48 });
        std::string why;
        check(io.validate(&why) && io.armedCount() == 1, "IoMatrix validates multi-bus 32ch config");

        const Json j = ioMatrixToJson(io);
        const IoMatrixConfig rt = ioMatrixFromJson(j);
        check(rt.inputBuses.size() == 2 && rt.inputBuses[1].name == "Vocals 3" &&
              rt.outputBuses.size() == 4 && rt.tracks[0].arm &&
              std::fabs(rt.tracks[0].cueSend[0] - 0.75f) < 1e-5f &&
              rt.midiPorts.size() == 1 && rt.midiPorts[0].mpe && rt.midiPorts[0].offsetMs == -2,
              "IoMatrix JSON round-trip preserves buses, arm, cues, and MIDI/MPE routing");

        // Direct monitoring & Cue A mix
        std::vector<float> in2(64, 0.4f);
        const float* physIn[4] = { nullptr, nullptr, in2.data(), nullptr };
        std::vector<float> mL(64, 0.f), mR(64, 0.f);
        applyDirectMonitor(physIn, 4, io, 0, false, true, mL.data(), mR.data(), 64, false);
        check(std::fabs(mL[0] - 0.4f) < 1e-6f && std::fabs(mR[0] - 0.4f) < 1e-6f,
              "Direct monitoring AUTO feeds armed mono bus when stopped");
        std::vector<float> cAL(64), cAR(64), cBL(64), cBR(64);
        const float* tLs[1] = { mL.data() };
        const float* tRs[1] = { mR.data() };
        const float gains[1] = { 0.5f };
        float* cueL[kMaxCueBuses] = { cAL.data(), cBL.data() };
        float* cueR[kMaxCueBuses] = { cAR.data(), cBR.data() };
        mixCueBuses(tLs, tRs, gains, 1, io, cueL, cueR, 64);
        check(std::fabs(cAL[0] - 0.3f) < 1e-6f && std::fabs(cBL[0]) < 1e-6f,
              "Cue A pre-fader send mixes independently of track fader");

        // Hardware Insert impulse Latency Ping
        constexpr int PING_LAT = 373;
        std::vector<float> pingBuf(1024, 0.f);
        pingBuf[PING_LAT] = 0.85f;
        check(PingCalibrator::measureImpulseLatency(pingBuf.data(), int(pingBuf.size())) == PING_LAT,
              "PingCalibrator one-shot measures exact hardware loopback latency");

        PingCalibrator cal;
        cal.start(2048, 0.1f);
        std::vector<float> txL(128), txR(128), rxL(128), rxR(128);
        bool done = false;
        int measured = -1;
        for (int b = 0; b < 10 && !done; ++b) {
            cal.emit(txL.data(), txR.data(), 128);
            std::fill(rxL.begin(), rxL.end(), 0.f);
            std::fill(rxR.begin(), rxR.end(), 0.f);
            const int local = PING_LAT - b * 128;
            if (local >= 0 && local < 128) rxL[size_t(local)] = 0.9f;
            done = cal.feed(rxL.data(), rxR.data(), 128, measured);
        }
        check(done && measured == PING_LAT,
              "PingCalibrator streaming block-by-block measures exact latency (" + std::to_string(measured) + ")");
    }

    // ------------------------------------------------------------------ 4. Auto-Freeze fallback
    {
        ExternalHostSlot slot;
        slot.spec.pluginId = "com.example.missing-synth";
        slot.spec.format = PluginFormat::VST3;
        slot.spec.isInstrument = true;
        slot.spec.frozenMediaId = 42;
        slot.spec.state = PluginState::Missing;

        std::vector<float> stemL(128), stemR(128);
        for (int i = 0; i < 128; ++i) { stemL[size_t(i)] = 0.25f; stemR[size_t(i)] = -0.25f; }
        slot.frozen = { stemL.data(), stemR.data(), 128, SR };
        std::vector<float> outL(64, 0.f), outR(64, 0.f);
        const bool ranLive = slot.processBlock(outL.data(), outR.data(), 64, 0);
        check(!ranLive && slot.currentState() == PluginState::Frozen &&
              slot.effectiveLatencySamples() == 0 &&
              std::fabs(outL[0] - 0.25f) < 1e-6f && std::fabs(outR[0] + 0.25f) < 1e-6f,
              "Auto-Freeze fallback seamlessly plays rendered stem when plugin is absent");
    }

    // ------------------------------------------------------------------ 5. Out-of-process s88-plugin-worker IPC
    {
        const std::string regFile = (std::filesystem::temp_directory_path() / "s88host_test_plugins.json").string();
        std::filesystem::remove(regFile);

        PluginHostManager mgr;
        mgr.setWorkerPath(S88_WORKER_PATH);
        mgr.setRegistryPath(regFile);

        // 5a. Gain audio round-trip + state serialization
        PluginSlotSpec gainSpec;
        gainSpec.pluginId = "builtin://gain";
        gainSpec.name = "Sandbox Gain";
        gainSpec.format = PluginFormat::CLAP;
        std::string err;
        auto gainSlot = mgr.loadSlot("t0.i0", gainSpec, SR, BLOCK, &err);
        check(gainSlot && gainSlot->live && gainSlot->currentState() == PluginState::Live,
              "Out-of-process s88-plugin-worker loads builtin://gain (" + err + ")");
        if (gainSlot && gainSlot->live) {
            gainSlot->live->setParam(0, 0.25f); // 0.5x gain
            std::vector<float> inL(128, 0.8f), inR(128, -0.4f), outL(128, 0.f), outR(128, 0.f);
            float* inP[2] = { inL.data(), inR.data() };
            float* outP[2] = { outL.data(), outR.data() };
            gainSlot->live->process(inP, 2, outP, 2, 128, nullptr, 0);
            check(std::fabs(outL[10] - 0.4f) < 1e-5f && std::fabs(outR[10] + 0.2f) < 1e-5f,
                  "Out-of-process shm audio round-trip applies exact 0.5x gain");
            std::vector<uint8_t> blob;
            check(gainSlot->live->getState(blob) && blob.size() >= 8,
                  "Out-of-process getState captures plugin state blob");
            gainSlot->spec.stateBlob = blob;
        }

        // 5b. Latency reporting (512 samples)
        PluginSlotSpec latSpec;
        latSpec.pluginId = "builtin://latency";
        latSpec.format = PluginFormat::CLAP;
        auto latSlot = mgr.loadSlot("t0.i1", latSpec, SR, BLOCK, &err);
        check(latSlot && latSlot->live && latSlot->effectiveLatencySamples() == 512,
              "Out-of-process worker reports exact 512-sample latency");
        if (latSlot && latSlot->live) {
            std::vector<float> inL(512, 0.f), inR(512, 0.f), outL(512, 0.f), outR(512, 0.f);
            inL[0] = inR[0] = 1.f;
            float* inP[2] = { inL.data(), inR.data() };
            float* outP[2] = { outL.data(), outR.data() };
            latSlot->live->process(inP, 2, outP, 2, 256, nullptr, 0);
            const float earlyPeak = *std::max_element(outL.begin(), outL.begin() + 256);
            inL[0] = inR[0] = 0.f;
            latSlot->live->process(inP, 2, outP, 2, 256, nullptr, 0);
            latSlot->live->process(inP, 2, outP, 2, 256, nullptr, 0);
            check(earlyPeak < 1e-5f && std::fabs(outL[0] - 1.f) < 1e-5f,
                  "Out-of-process latency plugin delays impulse by exactly 512 samples");
        }

        // 5c. Crash isolation + silent fail-safe output + clean recovery (reload)
        PluginSlotSpec crashSpec;
        crashSpec.pluginId = "builtin://crash";
        crashSpec.format = PluginFormat::CLAP;
        auto crashSlot = mgr.loadSlot("t1.i0", crashSpec, SR, BLOCK, &err);
        check(crashSlot && crashSlot->live && crashSlot->currentState() == PluginState::Live,
              "Crash probe worker starts live");
        if (crashSlot && crashSlot->live) {
            // Trigger SIGABRT inside worker process during next process()!
            crashSlot->live->setParam(0, 1.0f);
            std::vector<float> bL(64, 0.7f), bR(64, -0.7f);
            const bool ran = crashSlot->processBlock(bL.data(), bR.data(), 64, 0);
            const bool silent = *std::max_element(bL.begin(), bL.end(), [](float a, float b) { return std::fabs(a) < std::fabs(b); }) == 0.f;
            check(!ran && crashSlot->currentState() == PluginState::Crashed && silent,
                  "Worker SIGABRT is isolated: host survives, slot marked Crashed, silent fail-safe output");

            // Disarm crash state in spec blob? Reload spawns fresh worker with default trigger=0!
            crashSlot->spec.stateBlob.clear();
            auto* sc = static_cast<SandboxClientInstance*>(crashSlot->live.get());
            sc->setState({}); // clear cached state so fresh worker boots clean
            const bool reloaded = mgr.reloadSlot("t1.i0", &err);
            std::vector<float> rL(64, 0.5f), rR(64, -0.5f);
            const bool ranAfter = crashSlot->processBlock(rL.data(), rR.data(), 64, 0);
            check(reloaded && ranAfter && crashSlot->currentState() == PluginState::Live && std::fabs(rL[0] - 0.5f) < 1e-5f,
                  "Crashed slot recovers cleanly via reload() and resumes audio");
        }

        // 5d. Native bridge JSON endpoints
        bool handled = false;
        const Json devRes = mgr.callBridge("io.devices", Json::array(), handled);
        check(handled && devRes["sampleRates"].isArray() && devRes["config"].isObject(),
              "Bridge io.devices returns sample rates, buffer sizes, and config");
        Json pingArgs = Json::array();
        Json pObj = Json::object(); pObj.set("sendBus", 2); pObj.set("returnBus", 1); pObj.set("measuredSamples", 256);
        pingArgs.push(pObj);
        const Json pingRes = mgr.callBridge("io.pingHardware", pingArgs, handled);
        check(handled && pingRes["ok"].num(0) && pingRes["latencySamples"].integer(0) == 256,
              "Bridge io.pingHardware reports measured latency");
        mgr.blacklistPlugin("builtin://crash", "crash test");
        check(mgr.isBlacklisted("builtin://crash") && std::filesystem::exists(regFile),
              "Registry persists crash blacklist to plugins.json");
        std::filesystem::remove(regFile);
    }

    std::printf(failures ? "\n%d FAILED\n" : "\nALL PASSED\n", failures);
    return failures ? 1 : 0;
}
