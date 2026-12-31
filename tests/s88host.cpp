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
#include "../src/stellate88/OfflineRender.h"
#include "../src/stellate88/Studio.h"
#include <algorithm>
#include <chrono>
#include <cmath>
#include <csignal>
#include <cstdio>
#include <cstring>
#include <filesystem>
#include <memory>
#include <string>
#include <thread>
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
    return "{\"v\":5,\"name\":\"HOSTTEST\",\"bpm\":120,\"swing\":50,\"key\":0,\"scale\":\"MINOR\",\"master\":80,\"tracks\":[" +
           t + "],\"scenes\":[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[" + pats +
           "]}],\"sections\":[{\"scene\":\"s1\",\"bars\":4}],\"buses\":[],"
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
            const float peakCrash = std::fabs(*std::max_element(bL.begin(), bL.end(), [](float a, float b) { return std::fabs(a) < std::fabs(b); }));
            const bool silent = peakCrash == 0.f;
            check(!ran && crashSlot->currentState() == PluginState::Crashed && silent,
                  "Worker SIGABRT is isolated: host survives, slot marked Crashed, silent fail-safe output (ran=" +
                  std::to_string(ran) + " st=" + pluginStateName(crashSlot->currentState()) + " pk=" + std::to_string(peakCrash) + ")");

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

        // 5e. builtin://synth MIDI probe (sample-accurate offset, params, pitch bend, state recall)
        PluginSlotSpec synthSpec;
        synthSpec.pluginId = "builtin://synth";
        synthSpec.name = "Sandbox Synth";
        synthSpec.format = PluginFormat::CLAP;
        synthSpec.isInstrument = true;
        auto synthSlot = mgr.loadSlot("t2.p0", synthSpec, SR, BLOCK, &err);
        check(synthSlot && synthSlot->live && synthSlot->currentState() == PluginState::Live,
              "Out-of-process worker loads builtin://synth (" + err + ")");
        if (synthSlot && synthSlot->live) {
            const auto params = synthSlot->live->parameters();
            check(params.size() == 4 && params[0].name == "Gain" && !params[0].unit.empty(),
                  "builtin://synth exposes rich parameter metadata");
            std::vector<float> sL(256, 0.f), sR(256, 0.f);
            ExternalMidiMsg evs[2] = {
                { 32, 0x90, 69, 100, 0 },
                { 0, 0xE0, 0, 64, 0 },
            };
            ExternalProcessContext ctx {};
            ctx.midi = evs;
            ctx.numMidi = 1;
            ctx.transport.playing = 1;
            ctx.transport.bpm = 128.0;
            const bool ran = synthSlot->processBlock(sL.data(), sR.data(), 256, 0, ctx);
            float prePeak = 0.f, postPeak = 0.f;
            for (int i = 0; i < 32; ++i) prePeak = std::max(prePeak, std::fabs(sL[size_t(i)]));
            for (int i = 32; i < 256; ++i) postPeak = std::max(postPeak, std::fabs(sL[size_t(i)]));
            check(ran && prePeak < 1e-6f && postPeak > 0.02f,
                  "builtin://synth renders sample-accurate MIDI note starting at offset 32");
            synthSlot->live->setParam(0, 0.25f);
            std::vector<uint8_t> st;
            check(synthSlot->live->getState(st) && st.size() == 16,
                  "builtin://synth serializes state blob");
            synthSlot->live->setParam(0, 0.9f);
            check(synthSlot->live->setState(st) && std::fabs(synthSlot->live->getParam(0) - 0.25f) < 1e-4f,
                  "builtin://synth restores state blob");
        }

        // 5f. 3-miss hang timeout + 64-sample fade + reapHungWorkers + reload recovery
        PluginSlotSpec hangSpec;
        hangSpec.pluginId = "builtin://hang";
        hangSpec.format = PluginFormat::CLAP;
        auto hangSlot = mgr.loadSlot("t3.p0", hangSpec, SR, BLOCK, &err);
        check(hangSlot && hangSlot->live && hangSlot->currentState() == PluginState::Live,
              "Hang probe worker starts live");
        if (hangSlot && hangSlot->live) {
            std::vector<float> hL(256, 0.5f), hR(256, -0.5f);
            hangSlot->processBlock(hL.data(), hR.data(), 256, 0); // prime lastOutL/R
            hangSlot->live->setParam(0, 1.0f); // arm 2s sleep hang
            bool missed3 = false;
            std::vector<float> fL(256, 0.5f), fR(256, -0.5f);
            for (int k = 0; k < 4; ++k) {
                std::fill(fL.begin(), fL.end(), 0.5f);
                std::fill(fR.begin(), fR.end(), -0.5f);
                hangSlot->processBlock(fL.data(), fR.data(), 256, k * 256);
                if (hangSlot->currentState() == PluginState::Crashed) {
                    missed3 = true;
                    break;
                }
            }
            const bool faded = std::fabs(fL[0]) > 0.01f && std::fabs(fL[100]) < 1e-6f;
            check(missed3 && hangSlot->effectiveLatencySamples() == 0 && faded,
                  "Hung worker trips 3-miss deadline, fades over 64 samples to silence, zeroes latency, marks Crashed (m3=" +
                  std::to_string(missed3) + " f0=" + std::to_string(fL[0]) + " f100=" + std::to_string(fL[100]) + ")");
            mgr.reapHungWorkers();
            const auto events = mgr.events();
            check(events.size() == 1 && events.front()["type"].str() == "crashed" &&
                  events.front()["slotId"].str() == "t3.p0" && mgr.events().empty(), "one crash event even after reaping");
            hangSlot->spec.stateBlob.clear();
            static_cast<SandboxClientInstance*>(hangSlot->live.get())->setState({});
            const bool rec = mgr.reloadSlot("t3.p0", &err);
            std::vector<float> rL(64, 0.4f), rR(64, -0.4f);
            const bool ranRec = hangSlot->processBlock(rL.data(), rR.data(), 64, 0);
            check(rec && ranRec && hangSlot->currentState() == PluginState::Live && std::fabs(rL[0] - 0.4f) < 1e-5f,
                  "Hung worker killed cleanly and recovers via reloadSlot");
        }

        // 5g. Model.cpp timing offset [-100, 100] (docs/ISSUES.md fix) + extPlugins parse + engine MIDI/PDC/sidechain
        {
            const std::string songJs =
                "{\"v\":5,\"name\":\"EXTTEST\",\"bpm\":120,\"swing\":50,\"key\":0,\"scale\":\"MINOR\",\"master\":80,"
                "\"tracks\":[{\"name\":\"EXT\",\"mode\":0,\"level\":80,\"pan\":0,"
                "\"extPlugins\":[{\"slot\":0,\"isInstrument\":1,\"format\":\"VST3\",\"pluginId\":\"com.test.ext\","
                "\"name\":\"ExtSynth\",\"latencySamples\":320,\"stateRef\":\"sha256:" + std::string(64, 'a') + "\"}],"
                "\"patch\":{\"algo\":11,\"filter\":0,\"level\":90,\"slop\":0,"
                "\"ops\":[{\"type\":\"OSC\",\"wave\":0,\"level\":100,\"env\":{\"a\":0,\"d\":100,\"s\":100,\"r\":0}}]},"
                "\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[{\"s\":0,\"n\":60,\"l\":4,\"v\":100,\"o\":-90},"
                "{\"s\":4,\"n\":64,\"l\":4,\"v\":100,\"o\":95}]}]}],"
                "\"scenes\":[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[0]}],"
                "\"sections\":[{\"scene\":\"s1\",\"bars\":2}],"
                "\"buses\":[]}";
            bool ok = false;
            const Song parsed = songFromJson(Json::parse(songJs, &ok));
            check(ok && parsed.tracks[0].patterns[0].notes[0].o == -90.f && parsed.tracks[0].patterns[0].notes[1].o == 95.f,
                  "Model.cpp preserves note timing offset across full [-100, 100] range");
            check(parsed.tracks[0].extInst != nullptr && parsed.tracks[0].extInst->isInstrument &&
                  parsed.tracks[0].extInst->reportedLatencySamples == 320 &&
                  parsed.tracks[0].extInst->stateRef == ("sha256:" + std::string(64, 'a')),
                  "Model.cpp parses track.extPlugins into Track::extInst with stateRef and latency");

            // Probe instance verifying MIDI delivery, transport, and instrument PDC in Engine
            struct ProbeInst final : public ExternalPluginInstance {
                PluginSlotSpec s;
                int lat = 0;
                bool touched = true;
                bool popTouch(uint32_t& id) override {
                    id = 0xf1234567u;
                    const bool pending = touched;
                    touched = false;
                    return pending;
                }
                int midiSeen = 0;
                int processCalls = 0;
                int playingSeen = 0;
                double bpmSeen = 0.0;
                bool gesturePending = true;
                bool popGestureEnd(uint32_t& id, float& val) override {
                    if (!gesturePending) return false;
                    gesturePending = false;
                    id = 42u;
                    val = 0.73f;
                    return true;
                }
                explicit ProbeInst(int l) : lat(l) { s.pluginId = "probe://midi"; s.isInstrument = true; s.state = PluginState::Live; }
                const PluginSlotSpec& spec() const override { return s; }
                void prepare(double, int) override {}
                void reset() override {}
                void process(float* const*, int, float* const* outCh, int numOut, int n, const ExternalMidiMsg*, int nm) override {
                    ++processCalls;
                    midiSeen += nm;
                    for (int c = 0; c < numOut; ++c) if (outCh[c]) std::fill_n(outCh[c], n, nm > 0 ? 0.25f : 0.f);
                }
                void processWithContext(float* const*, int, float* const* outCh, int numOut, int n, const ExternalProcessContext& ctx) override {
                    ++processCalls;
                    midiSeen += ctx.numMidi;
                    if (ctx.transport.playing) playingSeen = 1;
                    bpmSeen = ctx.transport.bpm;
                    for (int c = 0; c < numOut; ++c) if (outCh[c]) std::fill_n(outCh[c], n, ctx.numMidi > 0 ? 0.25f : 0.1f);
                }
                int latencySamples() const override { return lat; }
                bool setParam(uint32_t, float) override { return true; }
                float getParam(uint32_t) const override { return 0.f; }
                bool getState(std::vector<uint8_t>&) const override { return true; }
                bool setState(const std::vector<uint8_t>&) override { return true; }
            };
            Studio extStudio;
            extStudio.prepare(SR, BLOCK);
            extStudio.setSong(songJs);
            auto probe = std::make_shared<ProbeInst>(320);
            host::PluginHostManager events;
            auto pSlot = events.loadSlot("t0.inst", probe->s, SR, BLOCK);
            pSlot->spec = probe->s;
            pSlot->live = probe;
            const auto learn = events.events();
            check(learn.size() == 2 && learn[0]["type"].str() == "paramTouched" &&
                  learn[0]["slotId"].str() == "t0.inst" && learn[0]["paramId"].num() == 0xf1234567u &&
                  learn[1]["type"].str() == "paramCommit" && learn[1]["slotId"].str() == "t0.inst" &&
                  learn[1]["paramId"].num() == 42 && std::fabs(learn[1]["value"].num() - 0.73) < 1e-4 &&
                  events.events().empty(), "one learn event and one gesture-end paramCommit event");
            extStudio.engine().setExternalInstrumentSlot(0, pSlot);
            std::vector<float> eL(BLOCK), eR(BLOCK);
            extStudio.engine().command({ Command::Play });
            // Deliver 4 live MIDI events at distinct offsets in one block -> extRunInstruments runs ONCE per host block!
            MidiEvent mEvs[4] = {
                { 0, 0x90, 62, 100 }, { 32, 0x90, 65, 100 }, { 64, 0x90, 67, 100 }, { 128, 0x80, 62, 0 }
            };
            probe->processCalls = 0;
            extStudio.engine().process(eL.data(), eR.data(), nullptr, BLOCK, mEvs, 4);
            const int callsForOneBlock = probe->processCalls;
            for (int b = 0; b < 3; ++b) extStudio.engine().process(eL.data(), eR.data(), nullptr, BLOCK);
            check(callsForOneBlock == 1 && probe->midiSeen >= 4 && probe->playingSeen == 1 &&
                  std::fabs(probe->bpmSeen - 120.0) < 0.01 &&
                  extStudio.engine().status().pdcTrack[0] == 320,
                  "Engine batches extInst to once per host block, passes MIDI + transport, counts instrument PDC"
                  " (calls=" + std::to_string(callsForOneBlock) + " midi=" + std::to_string(probe->midiSeen) +
                  " play=" + std::to_string(probe->playingSeen) + " bpm=" + std::to_string(probe->bpmSeen) +
                  " pdc=" + std::to_string(extStudio.engine().status().pdcTrack[0]) + ")");

            // Low Latency Mode bypasses high-latency external instrument on armed track
            Studio llInst;
            llInst.prepare(SR, BLOCK);
            llInst.setSong(makeSong({ sineTrack("ArmedExt", 60, ",\"arm\":1") }));
            auto llProbe = std::make_shared<ProbeInst>(1200);
            auto llSlot = std::make_shared<ExternalHostSlot>();
            llSlot->spec = llProbe->s;
            llSlot->live = llProbe;
            llInst.engine().setExternalInstrumentSlot(0, llSlot);
            llInst.engine().setLowLatencyMode(true, 5.0);
            llInst.engine().command({ Command::Play });
            llInst.engine().process(eL.data(), eR.data(), nullptr, BLOCK);
            llProbe->processCalls = 0;
            llInst.engine().process(eL.data(), eR.data(), nullptr, BLOCK);
            check(llSlot->lowLatencyBypass.load() && llProbe->processCalls == 0 && llInst.engine().status().pdcTrack[0] == 0,
                  "Low Latency Mode bypasses high-latency external instrument on armed track");
        }

        // The song snapshot, including simultaneous instrument and insert zero.
        {
            Studio st;
            st.prepare(SR, BLOCK);
            st.resolvePlugin = [&](const std::string& id, const PluginSlotSpec& spec) {
                auto slot = mgr.resolve(id, spec, SR, BLOCK);
                if (slot->live) slot->live->setNonRealtime(true);
                return slot;
            };
            auto doc = Json::parse(makeSong({sineTrack("Both", 60, R"(,"extPlugins":[{"slot":0,"isInstrument":1,
                "pluginId":"builtin://synth","params":{"1":0.27},"macros":[0.75],
                "macroMap":[{"paramId":0,"lo":0.2,"hi":0.6}]}],
                "inserts":[{"type":"EXT HW","ext":{"pluginId":"builtin://gain","params":{"0":0.25}}}])")}));
            check(st.setSong(doc), "hosting document accepted");
            auto instrument = mgr.slot("t0.inst"), insert = mgr.slot("t0.p0");
            check(instrument && insert && instrument->live && insert->live && instrument->live != insert->live,
                  "instrument and insert zero have distinct workers");
            if (instrument && insert && instrument->live && insert->live) {
                check(std::fabs(instrument->live->getParam(1) - .27f) < 1.e-6f &&
                      std::fabs(instrument->live->getParam(0) - .5f) < 1.e-6f &&
                      std::fabs(insert->live->getParam(0) - .25f) < 1.e-6f, "direct parameters and scaled macros delivered");
                float l[BLOCK], r[BLOCK];
                std::vector<float> dry(2*BLOCK), wet(2*BLOCK);
                instrument->capture = dry.data();
                insert->capture = wet.data();
                instrument->captureFrames = insert->captureFrames = BLOCK;
                st.command({Command::Play});
                st.engine().process(l,r,nullptr,BLOCK);
                check(rms(dry) > .001 && std::fabs(rms(wet) - .5*rms(dry)) < .0001,
                      "raw freeze taps capture instrument then insert, once per slot");
                instrument->capture = insert->capture = nullptr;
                auto& desc = doc.find("tracks")->at(0).find("extPlugins")->at(0);
                desc.find("macros")->at(0) = .25;
                st.setSong(doc);
                auto next = mgr.slot("t0.inst");
                check(next != instrument && next->live == instrument->live && instrument->spec.macros[0] == .75f &&
                      std::fabs(next->live->getParam(0) - .3f) < .0001f, "macro edit publishes a separate snapshot");
                // Card knob undo: removing param 1 from spec.params restores default (0.5f) on the live worker!
                desc.set("params", Json::object());
                st.setSong(doc);
                check(std::fabs(mgr.slot("t0.inst")->live->getParam(1) - 0.5f) < 1e-4f,
                      "undoing card param back to empty restores plug-in default value");
                next->live->setParam(0,.61f);
                auto saved = next->spec;
                check(next->live->getState(saved.stateBlob) && !saved.stateBlob.empty(), "capture native edit");
                mgr.removeSlot("t0.inst");
                auto opened = mgr.resolve("t0.inst",saved,SR,BLOCK);
                check(opened->live && std::fabs(opened->live->getParam(0)-.61f)<.0001f, "reopen preserves native edit over old macro");
                const int id = st.importAudioPcm(dry.data(),BLOCK,2,SR,"dry");
                desc.set("frozenMediaId",id);
                desc.set("preferFreeze",1);
                check(id > 0 && mediaOfSong(doc).count(id) && st.setSong(doc), "freeze media travels with the song");
                auto frozen = mgr.slot("t0.inst");
                check(frozen->usingFreeze() && !frozen->processBlock(l,r,BLOCK,0) && l[92] == dry[184],
                      "preferFreeze reads the original take over a live instrument");
                Studio web;
                web.prepare(96000,BLOCK);
                web.mediaForRestore() = st.media();
                web.setSong(doc);
                web.command({Command::Play});
                web.engine().process(l,r,nullptr,BLOCK);
                auto missing = web.engine().current()->song.tracks[0].hosted;
                check(missing && missing->usingFreeze() && !missing->processBlock(l,r,BLOCK,0) && l[184] == dry[184],
                      "worker-free song reopens frozen at a different sample rate");
                // Direct Engine::prepare sample-rate change updates frozen.outputRate without republishing song
                web.engine().prepare(48000, BLOCK);
                check(std::fabs(missing->frozen.outputRate - 48000.0) < 1e-6,
                      "Engine::prepare updates slot->frozen.outputRate on sample rate change");
                web.engine().prepare(96000, BLOCK);
                check(std::fabs(missing->frozen.outputRate - 96000.0) < 1e-6 &&
                      !missing->processBlock(l, r, BLOCK, 0) && std::fabs(l[184] - dry[184]) < 1e-5f,
                      "SR change resamples frozen stem at exact pitch ratio");
            }
        }

        // 5h. Multi-plugin test bundle: scan nested folder, load all 3 plugins individually, big state (>16 MiB chunked & >64 MiB refused), prune on delete
#ifdef S88_TEST_CLAP_BUNDLE
        {
            namespace fs = std::filesystem;
            const fs::path scanRoot = fs::temp_directory_path() / "s88host_bundle_scan";
            const fs::path nestedDir = scanRoot / "nested";
            std::error_code ec;
            fs::remove_all(scanRoot, ec);
            fs::create_directories(nestedDir, ec);
            const fs::path bundleCopy = nestedDir / "s88_test_bundle.clap";
            fs::copy_file(S88_TEST_CLAP_BUNDLE, bundleCopy, fs::copy_options::overwrite_existing, ec);

            PluginHostManager bMgr;
            bMgr.setWorkerPath(S88_WORKER_PATH);
            const std::string bReg = (scanRoot / "plugins.json").string();
            bMgr.setRegistryPath(bReg);
            const auto scanned = bMgr.scanDirectories({ scanRoot.string() });
            bool hasGain = false, hasSynth = false, hasDelay = false;
            PluginSlotSpec sGain, sSynth, sDelay;
            for (const auto& e : scanned) {
                if (e.spec.pluginId == "test.s88.bundle.gain" && !e.spec.isInstrument) { hasGain = true; sGain = e.spec; }
                if (e.spec.pluginId == "test.s88.bundle.synth" && e.spec.isInstrument) { hasSynth = true; sSynth = e.spec; }
                if (e.spec.pluginId == "test.s88.bundle.delay" && !e.spec.isInstrument) { hasDelay = true; sDelay = e.spec; }
            }
            check(scanned.size() == 3 && hasGain && hasSynth && hasDelay,
                  "Out-of-process scan discovers all 3 plugins inside one nested bundle");

            // Load each of the 3 plugins individually from the same bundle
            std::string bErr;
            auto gSlot = bMgr.loadSlot("b.gain", sGain, SR, BLOCK, &bErr);
            auto ySlot = bMgr.loadSlot("b.synth", sSynth, SR, BLOCK, &bErr);
            auto dSlot = bMgr.loadSlot("b.delay", sDelay, SR, BLOCK, &bErr);
            check(gSlot && gSlot->live && ySlot && ySlot->live && dSlot && dSlot->live,
                  "All 3 plugins from one bundle load into distinct workers (" + bErr + ")");
            if (gSlot && gSlot->live && ySlot && ySlot->live && dSlot && dSlot->live) {
                // Verify each plugin behaves distinctly
                gSlot->live->setParam(0, 0.25f); // 0.5x
                std::vector<float> gL(128, 0.8f), gR(128, -0.4f);
                gSlot->processBlock(gL.data(), gR.data(), 128, 0);
                std::vector<float> yL(128, 0.f), yR(128, 0.f);
                ExternalMidiMsg note { 0, 0x90, 69, 100, 0 };
                ySlot->processBlock(yL.data(), yR.data(), 128, 0, &note, 1);
                const float yPeak = *std::max_element(yL.begin(), yL.end(), [](float a, float b) { return std::fabs(a) < std::fabs(b); });
                check(std::fabs(gL[10] - 0.4f) < 1e-4f && std::fabs(yPeak) > 0.05f && dSlot->effectiveLatencySamples() == 256,
                      "Each plugin from multi-plugin bundle runs independently (gain=0.5x, synth plays MIDI, delay=256 smp)");

                // Big state: 20 MiB (> old 16 MiB limit) succeeds via chunked transfer
                constexpr size_t k20MiB = 20u * 1024u * 1024u;
                std::vector<uint8_t> big20(k20MiB);
                for (size_t i = 0; i < k20MiB; ++i) big20[i] = uint8_t((i * 31u + 7u) & 0xffu);
                const bool set20Ok = gSlot->live->setState(big20);
                std::vector<uint8_t> got20;
                const bool get20Ok = gSlot->live->getState(got20);
                check(set20Ok && get20Ok && got20 == big20,
                      "20 MiB state (>16 MiB) transfers cleanly in chunks and round-trips byte-for-byte");

                // Over-limit state: 65 MiB (> 64 MiB hard cap) is refused cleanly, keeps old 20 MiB state & worker stays Live
                constexpr size_t k65MiB = 65u * 1024u * 1024u;
                std::vector<uint8_t> tooBig65(k65MiB, 0x5Au);
                const bool set65Ok = gSlot->live->setState(tooBig65);
                const std::string err65 = gSlot->live->spec().lastError;
                std::vector<uint8_t> still20;
                const bool stillOk = gSlot->live->getState(still20);
                check(!set65Ok && !err65.empty() && gSlot->currentState() == PluginState::Live &&
                      stillOk && still20 == big20,
                      "65 MiB over-limit state refused with clear word (" + err65 + "), worker stays Live, previous 20 MiB state kept");

                // Live sample rate change on worker (48k -> 96k)
                ySlot->live->prepare(96000.0, 512);
                std::vector<float> yL96(256, 0.f), yR96(256, 0.f);
                ySlot->processBlock(yL96.data(), yR96.data(), 256, 0, &note, 1);
                const float yPeak96 = *std::max_element(yL96.begin(), yL96.end(), [](float a, float b) { return std::fabs(a) < std::fabs(b); });
                check(ySlot->currentState() == PluginState::Live && std::fabs(yPeak96) > 0.05f,
                      "Live worker survives sample rate change (48 kHz -> 96 kHz)");
            }

            // Prune removed bundle on rescan
            bMgr.removeSlot("b.gain"); bMgr.removeSlot("b.synth"); bMgr.removeSlot("b.delay");
            fs::remove(bundleCopy, ec);
            const auto afterPrune = bMgr.scanDirectories({ scanRoot.string() });
            check(afterPrune.empty(), "Removing bundle and rescanning prunes uninstalled entries from registry");
            fs::remove_all(scanRoot, ec);
        }
#endif

        // 5i. Abrupt worker death (SIGKILL) + safe PID reaping (never signals reaped PID)
#if S88_HAS_POSIX_IPC
        {
            PluginSlotSpec dieSpec;
            dieSpec.pluginId = "builtin://gain";
            dieSpec.format = PluginFormat::CLAP;
            auto dieSlot = mgr.loadSlot("t4.die", dieSpec, SR, BLOCK, &err);
            auto* sc = dieSlot && dieSlot->live ? dynamic_cast<SandboxClientInstance*>(dieSlot->live.get()) : nullptr;
            const int wpid = sc ? sc->workerPid() : -1;
            check(sc && wpid > 0, "Worker for abrupt-death test has valid pid > 0");
            if (sc && wpid > 0) {
                ::kill(pid_t(wpid), SIGKILL);
                std::this_thread::sleep_for(std::chrono::milliseconds(50));
                std::vector<float> dL(128, 0.6f), dR(128, -0.6f);
                const bool ran = dieSlot->processBlock(dL.data(), dR.data(), 128, 0);
                check(!ran && dieSlot->currentState() == PluginState::Crashed,
                      "Abrupt SIGKILL detected on audio thread without waitpid");
                mgr.reapHungWorkers();
                check(sc->workerPid() == -1, "Reaped worker clears pid to -1 so it is never signaled again");
                check(mgr.reloadSlot("t4.die", &err) && dieSlot->currentState() == PluginState::Live,
                      "Reload spawns fresh worker after abrupt death");
            }
            mgr.removeSlot("t4.die");
        }

        // 5j. Worker asleep for 5 seconds (Mac sleep/wake simulation: SIGSTOP 5s -> wake grace -> SIGCONT -> resumes live with state intact)
        {
            PluginSlotSpec sleepSpec;
            sleepSpec.pluginId = "builtin://gain";
            sleepSpec.format = PluginFormat::CLAP;
            auto sleepSlot = mgr.loadSlot("t5.sleep", sleepSpec, SR, BLOCK, &err);
            auto* sc = sleepSlot && sleepSlot->live ? dynamic_cast<SandboxClientInstance*>(sleepSlot->live.get()) : nullptr;
            const int wpid = sc ? sc->workerPid() : -1;
            check(sc && wpid > 0, "Worker for 5-second sleep test booted live");
            if (sc && wpid > 0) {
                sc->setParam(0, 0.25f); // 0.5x gain
                std::vector<float> sL(128, 0.8f), sR(128, -0.4f);
                sleepSlot->processBlock(sL.data(), sR.data(), 128, 0);
                check(std::fabs(sL[10] - 0.4f) < 1e-4f, "Pre-sleep block renders 0.5x gain");

                // Pause worker for 5 seconds (simulating Mac sleep)
                ::kill(pid_t(wpid), SIGSTOP);
                std::this_thread::sleep_for(std::chrono::seconds(5));

                // Audio callbacks resume right after 5s gap while worker is still waking (> kMaxConsecutiveMisses callbacks!)
                for (int k = 0; k < 5; ++k) {
                    std::fill(sL.begin(), sL.end(), 0.8f);
                    std::fill(sR.begin(), sR.end(), -0.4f);
                    sleepSlot->processBlock(sL.data(), sR.data(), 128, k * 128);
                }
                const bool survivedGrace = sleepSlot->currentState() == PluginState::Live && !sc->needsWorkerKill();

                // Worker wakes up (SIGCONT) -> resumes cleanly with state intact!
                ::kill(pid_t(wpid), SIGCONT);
                bool resumed = false;
                for (int k = 0; k < 20; ++k) {
                    std::fill(sL.begin(), sL.end(), 0.8f);
                    std::fill(sR.begin(), sR.end(), -0.4f);
                    sleepSlot->processBlock(sL.data(), sR.data(), 128, (k + 5) * 128);
                    if (std::fabs(sL[10] - 0.4f) < 1e-4f) { resumed = true; break; }
                    std::this_thread::sleep_for(std::chrono::milliseconds(10));
                }
                std::vector<uint8_t> stAfter;
                const bool stateAfterOk = sc->getState(stAfter) && stAfter.size() >= 8;
                check(survivedGrace && resumed && sleepSlot->currentState() == PluginState::Live && stateAfterOk,
                      "Worker asleep 5s survives wake grace (>3 missed blocks) and resumes live with state intact");
            }
            mgr.removeSlot("t5.sleep");
        }
#endif

        // 5k. GestureDebouncer: non-gesture knob move emits 1 commit after resting; real gesture emits once on end
        {
            GestureDebouncer deb(300000000LL); // 300 ms rest
            std::vector<ExternalGestureEvent> emitted;
            auto emit = [&](uint32_t id, float v) { emitted.push_back({ id, v }); };
            int64_t t = 1000000000LL;
            for (int k = 0; k < 20; ++k) {
                t += 20000000LL; // 20 ms apart
                deb.onValueChanged(42u, float(k) / 19.f, t);
                deb.flush(t + 100000000LL, emit); // only 100 ms since move -> not rested yet
            }
            const bool silentWhileMoving = emitted.empty();
            deb.flush(t + 299000000LL, emit); // 299 ms -> still resting
            const bool stillSilent = emitted.empty();
            deb.flush(t + 300000000LL, emit); // 300 ms -> rested!
            const bool oneCommit = emitted.size() == 1 && emitted[0].paramId == 42u && std::fabs(emitted[0].value - 1.f) < 1e-6f;
            deb.flush(t + 900000000LL, emit); // no duplicate
            const bool noDupAfter = emitted.size() == 1;

            // Real gesture: begin -> moves -> end emits once immediately, zero duplicates later
            emitted.clear();
            deb.onGestureBegin(7u);
            deb.onValueChanged(7u, 0.2f, t + 1000000000LL);
            deb.onValueChanged(7u, 0.6f, t + 1020000000LL);
            deb.flush(t + 2000000000LL, emit);
            const bool noMidGesture = emitted.empty();
            deb.onGestureEnd(7u, 0.8f, emit);
            deb.flush(t + 3000000000LL, emit);
            const bool oneGestureCommit = emitted.size() == 1 && emitted[0].paramId == 7u && std::fabs(emitted[0].value - 0.8f) < 1e-6f;
            check(silentWhileMoving && stillSilent && oneCommit && noDupAfter && noMidGesture && oneGestureCommit,
                  "GestureDebouncer coalesces gesture-less knob moves into one undo commit after resting and never duplicates real gestures");
        }

        // 5l. Offline export & freeze: chosen bars + tail, offline flag, latency alignment, dead plug-in failure, and cancel
        {
            // Two-section 4-bar song: section 1 (bars 0..2) silent, section 2 (bars 2..4) has a synth note with release tail
            const std::string twoSecSong =
                "{\"v\":5,\"name\":\"BOUNCETEST\",\"bpm\":120,\"swing\":50,\"key\":0,\"scale\":\"MINOR\",\"master\":80,"
                "\"tracks\":[{\"name\":\"Lead\",\"mode\":0,\"level\":80,\"pan\":0,"
                "\"extPlugins\":[{\"slot\":0,\"isInstrument\":1,\"format\":\"CLAP\",\"pluginId\":\"builtin://synth\",\"params\":{\"2\":0.4}}],"
                "\"inserts\":[{\"type\":\"EXT HW\",\"on\":1,\"ext\":{\"pluginId\":\"builtin://latency\",\"name\":\"LatProbe\",\"format\":\"CLAP\",\"params\":{\"0\":0.5}}}],"
                "\"patch\":{\"algo\":11,\"filter\":0,\"level\":90,\"slop\":0,"
                "\"ops\":[{\"type\":\"OSC\",\"wave\":0,\"level\":100,\"env\":{\"a\":0,\"d\":100,\"s\":100,\"r\":0}}]},"
                "\"patterns\":["
                "{\"name\":\"Quiet\",\"len\":16,\"notes\":[]},"
                "{\"name\":\"Play\",\"len\":16,\"notes\":[{\"s\":0,\"n\":64,\"l\":14,\"v\":100}]}"
                "]}],"
                "\"scenes\":[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[0]},{\"id\":\"s2\",\"name\":\"B\",\"pats\":[1]}],"
                "\"sections\":[{\"scene\":\"s1\",\"bars\":2},{\"scene\":\"s2\",\"bars\":2}],\"buses\":[],"
                "\"machine\":{\"dac\":\"CLEAN\"}}";

            // Same song with 0-latency gain (1.0x) instead of 512-sample latency probe for exact alignment reference
            const std::string refSong =
                "{\"v\":5,\"name\":\"BOUNCEREF\",\"bpm\":120,\"swing\":50,\"key\":0,\"scale\":\"MINOR\",\"master\":80,"
                "\"tracks\":[{\"name\":\"Lead\",\"mode\":0,\"level\":80,\"pan\":0,"
                "\"extPlugins\":[{\"slot\":0,\"isInstrument\":1,\"format\":\"CLAP\",\"pluginId\":\"builtin://synth\",\"params\":{\"2\":0.4}}],"
                "\"inserts\":[{\"type\":\"EXT HW\",\"on\":1,\"ext\":{\"pluginId\":\"builtin://gain\",\"name\":\"GainRef\",\"format\":\"CLAP\",\"params\":{\"0\":0.5}}}],"
                "\"patch\":{\"algo\":11,\"filter\":0,\"level\":90,\"slop\":0,"
                "\"ops\":[{\"type\":\"OSC\",\"wave\":0,\"level\":100,\"env\":{\"a\":0,\"d\":100,\"s\":100,\"r\":0}}]},"
                "\"patterns\":["
                "{\"name\":\"Quiet\",\"len\":16,\"notes\":[]},"
                "{\"name\":\"Play\",\"len\":16,\"notes\":[{\"s\":0,\"n\":64,\"l\":14,\"v\":100}]}"
                "]}],"
                "\"scenes\":[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[0]},{\"id\":\"s2\",\"name\":\"B\",\"pats\":[1]}],"
                "\"sections\":[{\"scene\":\"s1\",\"bars\":2},{\"scene\":\"s2\",\"bars\":2}],\"buses\":[],"
                "\"machine\":{\"dac\":\"CLEAN\"}}";

            auto renderOfflinePair = [&](const std::string& songText, const Json& req,
                                         std::vector<float>& mixL, std::vector<float>& stem0L,
                                         std::vector<float>& freezeCap) {
                Studio src;
                src.prepare(SR, BLOCK);
                src.setSong(songText);
                PluginHostManager bounceMgr;
                bounceMgr.setWorkerPath(S88_WORKER_PATH);
                OfflineRender bounce;
                const bool opened = bounce.open(src, SR, [&](const std::string& id, PluginSlotSpec spec) {
                    auto slot = bounceMgr.resolve(id, spec, SR, 256);
                    if (slot->live) slot->live->setNonRealtime(true);
                    return slot;
                });
                if (!opened) return false;
                const auto r = bounce.resolveRange(req);
                const int len = bounce.framesForRange(r.fromBar, r.toBar);
                const int tail = int(std::ceil(req["tail"].num(0.0) * SR));
                const int produced = len + tail;
                mixL.assign(size_t(produced), 0.f);
                stem0L.assign(size_t(produced), 0.f);
                freezeCap.assign(size_t(produced) * 2, 0.f);
                auto insSlot = bounceMgr.slot("t0.p0");
                const int capDrop = bounce.engine().externalSlotLatency(0, 0, false);
                if (insSlot) {
                    insSlot->capture = freezeCap.data();
                    insSlot->captureFrames = produced;
                    insSlot->captureSkip = capDrop;
                    insSlot->captureWritten = 0;
                }
                const bool ok = bounce.renderRange(r.fromBar, r.toBar, len, tail, true,
                    [&](int i, float l, float) { mixL[size_t(i)] = l; },
                    [&](int i, auto ch) { stem0L[size_t(i)] = ch(0); },
                    [] { return false; },
                    [](double) {},
                    capDrop);
                if (insSlot) insSlot->capture = nullptr;
                return ok;
            };

            // Export chosen bars (section 2 = bars 2..4, skipping quiet section 1!) + 0.5 s tail
            Json sec2Req = Json::object();
            sec2Req.set("range", "section 2");
            sec2Req.set("tail", 0.5);
            std::vector<float> latMix, latStem, latFreeze;
            std::vector<float> refMix, refStem, refFreeze;
            const bool latOk = renderOfflinePair(twoSecSong, sec2Req, latMix, latStem, latFreeze);
            const bool refOk = renderOfflinePair(refSong, sec2Req, refMix, refStem, refFreeze);
            const int expectedLen = int(4.0 * SR); // 2 bars @ 120 bpm = 4.0 s
            const int expectedTail = int(0.5 * SR);
            double mixDiff = 0.0, stemDiff = 0.0, freezeDiff = 0.0;
            if (latOk && refOk && latMix.size() == refMix.size()) {
                for (size_t i = 0; i < latMix.size(); ++i) {
                    const double dm = double(latMix[i]) - double(refMix[i]);
                    const double ds = double(latStem[i]) - double(refStem[i]);
                    const double df = double(latFreeze[2 * i]) - double(refFreeze[2 * i]);
                    mixDiff += dm * dm;
                    stemDiff += ds * ds;
                    freezeDiff += df * df;
                }
                mixDiff = std::sqrt(mixDiff / double(latMix.size()));
                stemDiff = std::sqrt(stemDiff / double(latStem.size()));
                freezeDiff = std::sqrt(freezeDiff / double(latMix.size()));
            }
            const double tailEnergy = latOk && latMix.size() > size_t(expectedLen + 2000)
                ? rms(latMix, size_t(expectedLen + 256), size_t(expectedLen + 4096)) : 0.0;
            const double freezeTailEnergy = latOk && latFreeze.size() > size_t(expectedLen + 2000) * 2
                ? rms(latFreeze, size_t(expectedLen + 256) * 2, size_t(expectedLen + 4096) * 2) : 0.0;
            check(latOk && refOk && int(latMix.size()) == expectedLen + expectedTail &&
                  rms(latMix, 0, 4096) > 0.01 && tailEnergy > 1e-4 && freezeTailEnergy > 1e-4 &&
                  mixDiff < 1e-4 && stemDiff < 1e-4 && freezeDiff < 1e-4,
                  "Offline export & freeze render chosen bars + tail and align 512-sample latency on mix, stems, and freeze capture"
                  " (mixDiff=" + std::to_string(mixDiff) + " stemDiff=" + std::to_string(stemDiff) +
                  " freezeDiff=" + std::to_string(freezeDiff) + " tail=" + std::to_string(tailEnergy) + ")");

            // Dead plug-in stops export and identifies which plug-in died (never silent file called good)
            const std::string crashSong =
                "{\"v\":5,\"name\":\"CRASHBOUNCE\",\"bpm\":120,\"swing\":50,\"key\":0,\"scale\":\"MINOR\",\"master\":80,"
                "\"tracks\":[{\"name\":\"Lead\",\"mode\":0,\"level\":80,\"pan\":0,"
                "\"inserts\":[{\"type\":\"EXT HW\",\"on\":1,\"ext\":{\"pluginId\":\"builtin://crash\",\"name\":\"CrashyFX\",\"format\":\"CLAP\",\"params\":{\"0\":1.0}}}],"
                "\"patch\":{\"algo\":11,\"filter\":0,\"level\":90,\"slop\":0,"
                "\"ops\":[{\"type\":\"OSC\",\"wave\":0,\"level\":100,\"env\":{\"a\":0,\"d\":100,\"s\":100,\"r\":0}}]},"
                "\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[{\"s\":0,\"n\":60,\"l\":8,\"v\":100}]}]}],"
                "\"scenes\":[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[0]}],"
                "\"sections\":[{\"scene\":\"s1\",\"bars\":1}],\"buses\":[]}";
            {
                Studio src;
                src.prepare(SR, BLOCK);
                src.setSong(crashSong);
                PluginHostManager crashMgr;
                crashMgr.setWorkerPath(S88_WORKER_PATH);
                OfflineRender bounce;
                bounce.open(src, SR, [&](const std::string& id, PluginSlotSpec spec) {
                    auto slot = crashMgr.resolve(id, spec, SR, 256);
                    if (slot->live) slot->live->setNonRealtime(true);
                    return slot;
                });
                std::string failedName;
                const bool renderOk = bounce.renderRange(0, 1, bounce.framesForRange(0, 1), 0, false,
                    [](int, float, float) {},
                    [](int, auto) {},
                    [&] {
                        for (const auto& kv : crashMgr.allSlots()) {
                            const auto& s = *kv.second;
                            if (!s.spec.bypass && !s.usingFreeze() &&
                                (s.crashed.load() || !s.live || s.live->health() != PluginState::Live)) {
                                failedName = s.spec.name;
                                return true;
                            }
                        }
                        return false;
                    },
                    [](double) {});
                check(!renderOk && (failedName == "Sandbox Crash Probe" || failedName == "CrashyFX"),
                      "Dead plug-in stops offline export immediately and names the failed plug-in (" + failedName + ")");
            }

            // Cancel stops export mid-render promptly
            {
                Studio src;
                src.prepare(SR, BLOCK);
                src.setSong(refSong);
                OfflineRender bounce;
                bounce.open(src, SR);
                int progressTicks = 0;
                const bool cancelledOk = bounce.renderRange(0, 4, bounce.framesForRange(0, 4), int(SR), false,
                    [](int, float, float) {},
                    [](int, auto) {},
                    [&] { return progressTicks >= 3; },
                    [&](double) { ++progressTicks; });
                check(!cancelledOk && progressTicks == 3,
                      "Offline export cancels cleanly mid-render (stopped after 3 blocks)");
            }

#ifdef S88_TEST_CLAP_BUNDLE
            // CLAP plug-in receives CLAP_EXT_RENDER offline notice during offline render
            {
                PluginHostManager clapMgr;
                clapMgr.setWorkerPath(S88_WORKER_PATH);
                PluginSlotSpec spec;
                spec.pluginId = "test.s88.bundle.gain";
                spec.name = "Test Bundle Gain";
                spec.bundlePath = S88_TEST_CLAP_BUNDLE;
                spec.format = PluginFormat::CLAP;
                std::string cerr;
                auto slot = clapMgr.loadSlot("t0.p0", spec, SR, BLOCK, &cerr);
                const float beforeOffline = slot && slot->live ? slot->live->getParam(2) : -1.f;
                if (slot && slot->live) slot->live->setNonRealtime(true);
                const float afterOffline = slot && slot->live ? slot->live->getParam(2) : -1.f;
                if (slot && slot->live) slot->live->setNonRealtime(false);
                const float backRealtime = slot && slot->live ? slot->live->getParam(2) : -1.f;
                check(slot && slot->live && beforeOffline < 0.5f && afterOffline > 0.5f && backRealtime < 0.5f,
                      "CLAP plug-in receives CLAP_RENDER_OFFLINE / CLAP_RENDER_REALTIME via setNonRealtime");
                clapMgr.removeSlot("t0.p0");
            }
#endif
        }
        std::filesystem::remove(regFile);
    }

    std::printf(failures ? "\n%d FAILED\n" : "\nALL PASSED\n", failures);
    return failures ? 1 : 0;
}
