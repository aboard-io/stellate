// STELLATE 88 — Exhaustive DSP Matrix Suite (s88dspmatrix)
// Learned from Surge XT (UnitTestDSP/UnitTestFX multi-sample-rate & block-size sweeps)
// and Airwindows Consolidated (AirwinRegistry exhaustive silence/subnormal/corner/reset checks).
//
// Sweeps:
//   1. Every filter in FilterLib.h (FILTER_COUNT) across 44.1 / 48 / 88.2 / 96 / 192 kHz
//   2. Every send effect (FX_COUNT) across 44.1 / 48 / 96 / 192 kHz & edge block sizes (1, 13, 64, 256, 513)
//   3. Every insert effect (INS_COUNT) across 44.1 / 48 / 96 / 192 kHz & edge block sizes + reset() contract
//   4. Every oscillator wave (W_COUNT) & drum model (DR_COUNT) across 44.1 / 48 / 96 kHz + determinism
#include "s88_test_kit.h"
#include "../src/stellate88/Filter.h"
#include "../src/stellate88/Fx.h"
#include "../src/stellate88/Insert.h"
#include "../src/stellate88/Studio.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <string>
#include <vector>

using namespace s88;
using namespace s88test;

namespace {

static std::string fmtCase(const char* prefix, const char* name, double sr, int blk, const char* tag) {
    char buf[200];
    std::snprintf(buf, sizeof buf, "%s %s @%.0fHz blk=%d (%s)", prefix, name, sr, blk, tag);
    return buf;
}

static Stereo runFx(FxSlotProc& fx, const FxSlot& slot, const Stereo& in, int blockSize, double bpm = 120.0, double sr = 48000.0) {
    Stereo out = silence(in.size());
    fx.set(slot, bpm);
    const double inc16 = bpm / 60.0 * 4.0 / sr;
    double pos16 = 0.0;
    for (size_t i = 0; i < in.size(); i += size_t(blockSize)) {
        const int n = int(std::min<size_t>(size_t(blockSize), in.size() - i));
        fx.setClock(pos16, inc16);
        fx.process(in.L.data() + i, in.R.data() + i, out.L.data() + i, out.R.data() + i, n);
        pos16 += double(n) * inc16;
    }
    return out;
}

static void prepareInsert(InsertProc& ip, int type, const InsertSlot& slot, double sr) {
    ip.prepare(sr, true, false, false);
    ip.provision(type);
    ip.provisionRing(type);
    ip.provisionPack(type);
    ip.provisionLib(type);
    if (type == INS_CONVOLVER) ip.provisionConv(slot);
}

static Stereo runInsert(InsertProc& ip, const InsertSlot& slot, const Stereo& in, int blockSize, double sr, double bpm = 120.0) {
    Stereo out = in;
    Clock clk;
    clk.sr = sr;
    clk.bpm = bpm;
    clk.inc16 = bpm / 60.0 * 4.0 / sr;
    clk.running = true;
    FxCtx ctx;
    ctx.pos16 = 0.0;
    ctx.inc16 = clk.inc16;
    ctx.bpm = bpm;
    ctx.running = true;
    ctx.keyPc = 0;
    ctx.note = 60;
    ctx.chordRoot = 0;
    ctx.chord = 0x091u; // C major triad (C, E, G)
    for (size_t i = 0; i < in.size(); i += size_t(blockSize)) {
        const int n = int(std::min<size_t>(size_t(blockSize), in.size() - i));
        ip.process(slot, out.L.data() + i, out.R.data() + i, n, clk, 0x12345678u, &ctx, nullptr);
        clk.pos16 += double(n) * clk.inc16;
    }
    return out;
}

static Stereo renderSingleTrack(double sr, int mode, const std::string& patchJson, int midiNote, double secs, int blockSize = 256) {
    Studio st;
    st.prepare(sr, 512);
    char songBuf[1024];
    std::snprintf(songBuf, sizeof songBuf,
        "{\"v\":4,\"bpm\":120,\"machine\":{\"dac\":\"CLEAN\"},"
        "\"fx\":[{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}],"
        "\"mix\":{\"gain\":0,\"comp\":0,\"limiter\":0,\"monoBass\":0,\"dither\":0},"
        "\"tracks\":[{\"name\":\"T1\",\"mode\":%d,\"level\":80,\"pan\":0,\"sends\":[0,0,0],%s}]}",
        mode, patchJson.c_str());
    st.setSong(std::string(songBuf));
    const size_t total = size_t(secs * sr);
    Stereo out = silence(total);
    Command on;
    on.type = Command::NoteOn;
    on.a = 0;
    on.b = midiNote;
    on.c = 100;
    st.command(on);
    for (size_t i = 0; i < total; i += size_t(blockSize)) {
        const int n = int(std::min<size_t>(size_t(blockSize), total - i));
        st.engine().process(out.L.data() + i, out.R.data() + i, nullptr, n, nullptr, 0);
    }
    return out;
}

static void testFiltersMatrix(Suite& t) {
    const double rates[] = { 44100.0, 48000.0, 88200.0, 96000.0, 192000.0 };
    int checked = 0;
    for (double sr : rates) {
        const size_t n = 2048;
        const Stereo sub = subnormalNoise(n, 1e-30f, 0x11223344u);
        const Stereo imp = impulse(n, 4.0f, 16);
        const Stereo noi = whiteNoise(n, 0.9f, 0x55667788u);
        for (int m = 1; m < isd::FILTER_COUNT; ++m) {
            const char* nm = isd::filterInfo(m).name;
            for (double res : { 0.0, 1.0 }) {
                for (double shape : { 0.0, 0.5, 1.0 }) {
                    // 1. Subnormal input -> must stay finite & near-zero
                    isd::Filter f;
                    std::vector<float> o(n, 0.f);
                    for (size_t i = 0; i < n; i += 16) {
                        f.set(m, 900.0, res, sr, false, i == 0 ? 0 : 16, shape);
                        for (size_t j = i; j < std::min(n, i + 16); ++j) o[j] = f.tickMono(sub.L[j]);
                        f.flush();
                    }
                    t.check(allFinite(o) && maxPeak(o) < 64.0, fmtCase("FLT", nm, sr, 16, "subnormal"));

                    // 2. Extreme cutoff throw + impulse + noise
                    isd::Filter f2;
                    std::vector<float> o2(n, 0.f);
                    for (size_t i = 0; i < n; i += 16) {
                        const double fc = ((i / 16) % 2 == 0) ? 25.0 : std::min(20000.0, sr * 0.44);
                        f2.set(m, fc, res, sr, false, i == 0 ? 0 : 16, shape);
                        for (size_t j = i; j < std::min(n, i + 16); ++j) {
                            const float x = (j < n / 2) ? (imp.L[j] + noi.L[j]) : 0.f;
                            o2[j] = f2.tickMono(x);
                        }
                        f2.flush();
                    }
                    t.check(allFinite(o2) && maxPeak(o2) < 64.0, fmtCase("FLT", nm, sr, 16, "throw+imp"));
                    ++checked;
                }
            }
        }
    }
    t.ok("all " + std::to_string(isd::FILTER_COUNT - 1) + " filters x 5 SRs x corners (" + std::to_string(checked) + " runs)");
}

static void testSendFxMatrix(Suite& t) {
    const double rates[] = { 44100.0, 48000.0, 96000.0, 192000.0 };
    const int blocks[] = { 1, 13, 64, 256, 513 };
    int checked = 0;
    for (int type = 1; type < FX_COUNT; ++type) {
        const char* nm = FX_NAMES[type];
        for (double sr : rates) {
            for (int blk : blocks) {
                FxSlotProc fx;
                fx.prepare(sr);
                FxSlot slot;
                slot.type = type;
                slot.ret = 100.f;
                slot.p[0] = slot.p[1] = slot.p[2] = slot.p[3] = 50.f;
                const size_t n = 1024;
                const Stereo sil = silence(n);
                const Stereo sub = subnormalNoise(n, 1e-30f, uint32_t(100 + type));
                const Stereo imp = impulse(n, 1.0f, 8);

                const Stereo oSil = runFx(fx, slot, sil, blk, 120.0, sr);
                t.check(allFinite(oSil) && maxPeak(oSil) < 32.0, fmtCase("FX", nm, sr, blk, "silence"));

                fx.reset();
                const Stereo oSub = runFx(fx, slot, sub, blk, 120.0, sr);
                t.check(allFinite(oSub) && maxPeak(oSub) < 32.0, fmtCase("FX", nm, sr, blk, "subnormal"));

                // Extreme corners: 0 and 100
                for (float pv : { 0.f, 100.f }) {
                    fx.reset();
                    slot.p[0] = slot.p[1] = slot.p[2] = slot.p[3] = pv;
                    const Stereo oImp = runFx(fx, slot, imp, blk, 120.0, sr);
                    t.check(allFinite(oImp) && maxPeak(oImp) < 64.0,
                            fmtCase("FX", nm, sr, blk, pv == 0.f ? "corner0" : "corner100"));
                }
                ++checked;
            }
        }
        // reset() contract at 48 kHz
        FxSlotProc a, b;
        a.prepare(48000.0);
        b.prepare(48000.0);
        FxSlot slot;
        slot.type = type;
        slot.ret = 100.f;
        slot.p[0] = slot.p[1] = slot.p[2] = slot.p[3] = 65.f;
        const Stereo loud = whiteNoise(2048, 0.5f, 0xCAFEBABEu);
        const Stereo probe = sineTone(1024, 48000.0, 440.0, 0.3f);
        (void)runFx(a, slot, loud, 256, 120.0, 48000.0);
        a.reset();
        const Stereo ra = runFx(a, slot, probe, 256, 120.0, 48000.0);
        const Stereo rb = runFx(b, slot, probe, 256, 120.0, 48000.0);
        const double diff = maxAbsDiff(ra, rb);
        t.check(allFinite(ra) && diff < 1e-4, fmtCase("FX", nm, 48000.0, 256, "reset-parity"));
    }
    t.ok("all " + std::to_string(FX_COUNT - 1) + " send FX x 4 SRs x 5 block sizes + reset (" + std::to_string(checked) + " runs)");
}

static void testInsertFxMatrix(Suite& t) {
    const double rates[] = { 44100.0, 48000.0, 96000.0, 192000.0 };
    const int blocks[] = { 1, 13, 64, 256, 513 };
    int checked = 0;
    for (int type = 1; type < INS_COUNT; ++type) {
        if (type == INS_USER) continue; // requires a compiled microcode program
        const char* nm = INSERT_NAMES[type];
        // Multi-SR + block-size sweep
        for (double sr : rates) {
            for (int blk : blocks) {
                InsertSlot slot;
                slot.type = type;
                slot.on = 1;
                slot.mix = 100.f;
                slot.mode = 0;
                for (float& pv : slot.p) pv = 50.f;

                InsertProc ip;
                prepareInsert(ip, type, slot, sr);

                const size_t n = 1024;
                const Stereo sil = silence(n);
                const Stereo sub = subnormalNoise(n, 1e-30f, uint32_t(200 + type));
                const Stereo imp = impulse(n, 1.0f, 8);

                const Stereo oSil = runInsert(ip, slot, sil, blk, sr);
                t.check(allFinite(oSil) && maxPeak(oSil) < 64.0, fmtCase("INS", nm, sr, blk, "silence"));

                ip.reset();
                const Stereo oSub = runInsert(ip, slot, sub, blk, sr);
                t.check(allFinite(oSub) && maxPeak(oSub) < 64.0, fmtCase("INS", nm, sr, blk, "subnormal"));

                for (float pv : { 0.f, 100.f }) {
                    ip.reset();
                    for (float& x : slot.p) x = pv;
                    const Stereo oImp = runInsert(ip, slot, imp, blk, sr);
                    t.check(allFinite(oImp) && maxPeak(oImp) < 128.0,
                            fmtCase("INS", nm, sr, blk, pv == 0.f ? "corner0" : "corner100"));
                }
                ++checked;
            }
        }
        // reset() contract at 48 kHz
        InsertSlot slot;
        slot.type = type;
        slot.on = 1;
        slot.mix = 100.f;
        slot.mode = 0;
        for (float& pv : slot.p) pv = 60.f;
        InsertProc a, b;
        prepareInsert(a, type, slot, 48000.0);
        prepareInsert(b, type, slot, 48000.0);
        const Stereo loud = whiteNoise(2048, 0.4f, 0xFACEFEEDu);
        const Stereo probe = sineTone(1024, 48000.0, 330.0, 0.25f);
        (void)runInsert(a, slot, loud, 256, 48000.0);
        a.reset();
        const Stereo ra = runInsert(a, slot, probe, 256, 48000.0);
        const Stereo rb = runInsert(b, slot, probe, 256, 48000.0);
        const double diff = maxAbsDiff(ra, rb);
        t.check(allFinite(ra) && diff < 1e-4, fmtCase("INS", nm, 48000.0, 256, "reset-parity"));

        // mix = 0 dry contract: what went in comes out, as late as the insert says it is (PITCH FIX looks ahead). The
        // LIMITER is left out: it still holds the peaks of the dry sound. So is ADVANCE NOTICE, which is made for a song's
        // tempo and is not made here (its own test plays it)
        if (type != INS_LIMITER && type != INS_NOTICE) {
            slot.mix = 0.f;
            InsertProc dry;
            prepareInsert(dry, type, slot, 48000.0);
            const Stereo sung = sineTone(8192, 48000.0, 330.0, 0.25f); // (longer than any look-ahead)
            const Stereo oDry = runInsert(dry, slot, sung, 256, 48000.0);
            static const Song plain{};
            const size_t late = size_t(insertLatency(slot, plain, 48000.0));
            Stereo due = sung;
            for (size_t i = 0; i < due.L.size(); ++i) {
                due.L[i] = i < late ? 0.f : sung.L[i - late];
                due.R[i] = i < late ? 0.f : sung.R[i - late];
            }
            t.check(late < due.L.size() && allFinite(oDry) && maxAbsDiff(oDry, due) < 1e-3, fmtCase("INS", nm, 48000.0, 256, "mix0-dry"));
        }
    }
    t.ok("all inserts (excl. USER) x 4 SRs x 5 block sizes + reset + mix0 (" + std::to_string(checked) + " runs)");
}

static void testWavesAndDrumsMultiSr(Suite& t) {
    const double rates[] = { 44100.0, 48000.0, 96000.0 };
    int checked = 0;
    for (double sr : rates) {
        // Test every valid oscillator wave
        for (int w = 0; w < W_COUNT; ++w) {
            if (w > W_METAL && w < W_PULSETRI) continue; // unused legacy slots 8..10
            char pj[256];
            std::snprintf(pj, sizeof pj,
                "\"patch\":{\"name\":\"W\",\"algo\":11,\"filter\":0,\"cut\":110,\"res\":0,\"level\":100,"
                "\"ops\":[{\"type\":\"OSC\",\"wave\":%d,\"level\":100,\"env\":{\"a\":2,\"d\":50,\"s\":90,\"r\":40}},"
                "{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}]}", w);
            const Stereo a = renderSingleTrack(sr, MODE_POLY, pj, 60, 0.08, 256);
            t.check(allFinite(a) && maxPeak(a) < 16.0, "OSC wave " + std::to_string(w) + " @" + std::to_string(int(sr)));
            if (sr == 48000.0 && (w == W_SINE || w == W_SAW || w == W_SUPERSAW || w == W_NOISE)) {
                const Stereo b = renderSingleTrack(sr, MODE_POLY, pj, 60, 0.08, 256);
                t.check(bitIdentical(a, b), "OSC wave " + std::to_string(w) + " bit-deterministic");
            }
            ++checked;
        }
        // Test every drum model
        for (int dm = 0; dm < DR_COUNT; ++dm) {
            char pj[256];
            std::snprintf(pj, sizeof pj,
                "\"patch\":{\"name\":\"D\",\"algo\":11,\"filter\":0,\"cut\":127,\"res\":0,\"level\":100,"
                "\"ops\":[{\"type\":\"DRUM\",\"wave\":%d,\"level\":100,\"env\":{\"a\":1,\"d\":80,\"s\":0,\"r\":40}},"
                "{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}]}", dm);
            const Stereo a = renderSingleTrack(sr, MODE_POLY, pj, 36, 0.08, 256);
            t.check(allFinite(a) && maxPeak(a) < 16.0, "DRUM model " + std::to_string(dm) + " @" + std::to_string(int(sr)));
            ++checked;
        }
    }
    t.ok("all oscillator waves & drum models x 3 SRs (" + std::to_string(checked) + " runs)");
}

} // namespace

int main(int argc, char** argv) {
    Suite suite("s88dspmatrix");
    suite.add("filters-multi-sr", testFiltersMatrix);
    suite.add("send-fx-multi-sr-and-blocks", testSendFxMatrix);
    suite.add("insert-fx-multi-sr-and-blocks", testInsertFxMatrix);
    suite.add("waves-and-drums-multi-sr", testWavesAndDrumsMultiSr);
    return suite.run(argc, argv);
}
