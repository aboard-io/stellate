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
                "\"fx\":[{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}]}";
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
                int playingSeen = 0;
                double bpmSeen = 0.0;
                explicit ProbeInst(int l) : lat(l) { s.pluginId = "probe://midi"; s.isInstrument = true; s.state = PluginState::Live; }
                const PluginSlotSpec& spec() const override { return s; }
                void prepare(double, int) override {}
                void reset() override {}
                void process(float* const*, int, float* const* outCh, int numOut, int n, const ExternalMidiMsg*, int nm) override {
                    midiSeen += nm;
                    for (int c = 0; c < numOut; ++c) if (outCh[c]) std::fill_n(outCh[c], n, nm > 0 ? 0.25f : 0.f);
                }
                void processWithContext(float* const*, int, float* const* outCh, int numOut, int n, const ExternalProcessContext& ctx) override {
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
            check(learn.size() == 1 && learn[0]["type"].str() == "paramTouched" &&
                  learn[0]["slotId"].str() == "t0.inst" && learn[0]["paramId"].num() == 0xf1234567u &&
                  events.events().empty(), "one learn event with an unsigned native parameter id");
            extStudio.engine().setExternalInstrumentSlot(0, pSlot);
            std::vector<float> eL(BLOCK), eR(BLOCK);
            extStudio.engine().command({ Command::Play });
            for (int b = 0; b < 4; ++b) extStudio.engine().process(eL.data(), eR.data(), nullptr, BLOCK);
            check(probe->midiSeen > 0 && probe->playingSeen == 1 && std::fabs(probe->bpmSeen - 120.0) < 0.01 &&
                  extStudio.engine().status().pdcTrack[0] == 320,
                  "Engine passes MIDI + transport to extInst and counts instrument latency in pdcPlan");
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
            }
        }
        std::filesystem::remove(regFile);
    }

    std::printf(failures ? "\n%d FAILED\n" : "\nALL PASSED\n", failures);
    return failures ? 1 : 0;
}
