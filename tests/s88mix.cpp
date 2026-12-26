// MXA-88 and DSP-88 rev B, checked by the numbers: nothing dips one track under another (ROOM, the arbiter, is gone:
// an old song's "arbiter" loads and does nothing); drive and resonance compensation; the true-peak limiter's ceiling;
// the loudness meter against BS.1770; mono bass; the dithered DAC; the reverbs against the old ones; the REMIX
// (every mode at every length, the hand-back on the grid without a click, SLOWDOWN's pitch curve, SHUFFLE per seed).
#include "../src/stellate88/Studio.h"
#include "Loudness.h"
#include <chrono>
#include <cmath>
#include <cstdio>
#include <fstream>
#include <functional>
#include <sstream>
#include <string>
#include <vector>

using namespace s88;

namespace {
int failures = 0;
void check(bool ok, const std::string& what) {
    std::printf("%s %s\n", ok ? "ok  " : "FAIL", what.c_str());
    if (!ok) ++failures;
}
std::string readFile(const std::string& p) { std::ifstream f(p, std::ios::binary); std::stringstream s; s << f.rdbuf(); return s.str(); }
constexpr double SR = 48000;
constexpr int BLOCK = 256;
const char* DRY = "\"glue\":0,\"tape\":0,\"limiter\":0,\"monoBass\":0";

struct Rig {
    Studio st;
    std::vector<float> L = std::vector<float>(BLOCK), R = std::vector<float>(BLOCK);
    std::vector<std::vector<float>> to = std::vector<std::vector<float>>(size_t(2 * numTracks), std::vector<float>(BLOCK));
    float* outs[2 * numTracks];
    std::vector<float> ml, mr;
    std::vector<std::vector<float>> tm = std::vector<std::vector<float>>(16);
    Rig(const std::string& lib, const std::string& wav) {
        st.loadLibrary(lib, reinterpret_cast<const uint8_t*>(wav.data()), wav.size());
        st.prepare(SR, BLOCK);
        for (int c = 0; c < 2 * numTracks; ++c) outs[c] = to[size_t(c)].data();
    }
    void song(std::string s) {
        s.insert(s.size() - 1, ",\"machine\":{\"dac\":\"CLEAN\"}"); // the mixer measured, not the converter (s88dac)
        if (!st.setSong(s)) std::printf("bad song %s\n", s.c_str());
        st.engine().allOff();
        block(false);
    }
    void block(bool keep = true) {
        st.engine().process(L.data(), R.data(), outs, BLOCK);
        if (!keep) return;
        ml.insert(ml.end(), L.begin(), L.end());
        mr.insert(mr.end(), R.begin(), R.end());
        for (int t = 0; t < 16; ++t) for (int i = 0; i < BLOCK; ++i) tm[size_t(t)].push_back(to[size_t(2 * t)][size_t(i)] + to[size_t(2 * t + 1)][size_t(i)]);
    }
    void clear() { ml.clear(); mr.clear(); for (auto& t : tm) t.clear(); }
    size_t at(double secs) const { return size_t(secs * SR); }
};

double bandRms(const std::vector<float>& x, size_t a, size_t b, double lo, double hi) {
    meas::Bq f1 = lo > 0 ? meas::Bq::hp(lo, 0.7071, SR) : meas::Bq(), f2 = lo > 0 ? meas::Bq::hp(lo, 0.7071, SR) : meas::Bq();
    meas::Bq f3 = hi > 0 ? meas::Bq::lp(hi, 0.7071, SR) : meas::Bq(), f4 = hi > 0 ? meas::Bq::lp(hi, 0.7071, SR) : meas::Bq();
    double s = 0;
    for (size_t i = 0; i < std::min(b, x.size()); ++i) { const double y = f4.run(f3.run(f2.run(f1.run(x[i])))); if (i >= a) s += y * y; }
    return std::sqrt(s / double(std::max<size_t>(1, b - a)));
}
double db(double x) { return 20 * std::log10(std::max(x, 1e-12)); }

std::string osc(int wave, const std::string& extra = "") {
    return "{\"type\":\"OSC\",\"wave\":" + std::to_string(wave) + (extra.empty() ? "" : "," + extra) + ",\"env\":{\"a\":1,\"d\":400,\"s\":100,\"r\":40}}";
}
std::string patch(const std::string& ops, const std::string& extra = "") {
    return "{\"name\":\"P\",\"algo\":11,\"filter\":0,\"level\":90" + (extra.empty() ? "" : "," + extra) + ",\"ops\":[" + ops + "]}";
}
} // namespace

int main(int argc, char** argv) {
    const std::string ui = S88_UI_DIR;
    // (no arguments: everything. `rest`: all but REMIX at every mode and length. `remix K N`: that alone, every Nth mode
    // from the Kth, so ctest runs it in N parts side by side: 32 of the 38 s whole)
    const std::string mode = argc > 1 ? argv[1] : "";
    const bool rest = mode != "remix", remixOn = mode != "rest";
    const int partN = mode == "remix" && argc > 3 ? std::max(1, std::atoi(argv[3])) : 1, partK = partN > 1 ? std::atoi(argv[2]) % partN : 0;
    const std::string lib = readFile(ui + "/samples.json"), wav = readFile(ui + "/samples.wav");
    Rig rig(lib, wav);

    if (rest) { // (everything before REMIX at every mode and length)
    // ---------------------------------------------------------------- nothing dips the bass under the kick (ROOM is gone)
    {
        double dips[2] = {}, upper[2] = {};
        for (int k = 0; k < 2; ++k) {
            const int amount = k ? 50 : 0;
            const std::string kick = "{\"name\":\"K\",\"algo\":11,\"filter\":0,\"level\":90,\"ops\":[{\"type\":\"OSC\",\"wave\":0,\"fixed\":1,\"hz\":50,\"keytrack\":0,\"env\":{\"a\":0,\"d\":160,\"s\":0,\"r\":80}}]}";
            rig.song("{\"v\":2,\"bpm\":120,\"tracks\":[{\"name\":\"DRUMS\",\"mode\":3,\"level\":100,\"kit\":[" + kick + "]},"
                     "{\"name\":\"BASS\",\"mode\":1,\"level\":90,\"patch\":" + patch(osc(2)) + "}],\"master\":60,\"mix\":{\"arbiter\":" + std::to_string(amount) + "," + DRY + "}}");
            rig.clear();
            Engine& e = rig.st.engine();
            e.noteOn(1, 33, 100);
            const int blocks = int(4.0 * SR / BLOCK);
            for (int b = 0; b < blocks; ++b) {
                const double t = double(b) * BLOCK / SR;
                if (std::fmod(t, 0.5) < double(BLOCK) / SR && t > 0.4) e.noteOn(0, 0, 110);
                rig.block();
            }
            e.noteOff(1, 33);
            double in = 0, out = 0, hiIn = 0, hiOut = 0;
            int nk = 0;
            for (double kt = 1.0; kt < 3.6; kt += 0.5, ++nk) {
                const size_t k0 = size_t(std::ceil(kt * SR / BLOCK) * BLOCK);
                in += bandRms(rig.tm[1], k0 + rig.at(0.005), k0 + rig.at(0.045), 0, 120);
                out += bandRms(rig.tm[1], k0 + rig.at(0.30), k0 + rig.at(0.45), 0, 120);
                hiIn += bandRms(rig.tm[1], k0 + rig.at(0.005), k0 + rig.at(0.045), 400, 0);
                hiOut += bandRms(rig.tm[1], k0 + rig.at(0.30), k0 + rig.at(0.45), 400, 0);
            }
            dips[k] = db(in / out);
            upper[k] = db(hiIn / hiOut);
        }
        std::printf("     the bass's sub under the kick %+.1f dB (an old song's arbiter 50) and %+.1f (0), its upper bands %+.1f and %+.1f\n", dips[1], dips[0], upper[1], upper[0]);
        check(std::fabs(dips[1] - dips[0]) < 0.5 && std::fabs(dips[0]) < 0.5, "nothing dips the bass's sub under the kick, whatever an old song's arbiter says");
        check(std::fabs(upper[1] - upper[0]) < 1.0, "the bass's upper bands are left alone");
    }

    // ---------------------------------------------------------------- drive and resonance compensation
    {
        double lo[2] = { 1e9, 1e9 }, hi[2] = { -1e9, -1e9 };
        for (int comp = 0; comp < 2; ++comp)
            for (int filter : { 1, 2, 6 })
                for (float res : { 0.f, 50.f, 100.f })
                    for (float drive : { 0.f, 50.f, 100.f }) {
                        char ex[96];
                        std::snprintf(ex, sizeof ex, "\"filter\":%d,\"cut\":100,\"res\":%g,\"drive\":%g", filter, res, drive);
                        std::string p = "{\"name\":\"P\",\"algo\":11,\"level\":90," + std::string(ex) + ",\"ops\":[" + osc(2) + "]}";
                        rig.song("{\"v\":2,\"tracks\":[{\"name\":\"T\",\"mode\":1,\"level\":100,\"patch\":" + p + "}],\"master\":50,\"mix\":{\"comp\":" + std::to_string(comp) + "," + DRY + "}}");
                        rig.clear();
                        rig.st.engine().noteOn(0, 48, 100);
                        for (int b = 0; b < int(1.2 * SR / BLOCK); ++b) rig.block();
                        rig.st.engine().noteOff(0, 48);
                        const double l = meas::loudness(rig.ml, rig.mr, SR).integrated;
                        lo[comp] = std::min(lo[comp], l);
                        hi[comp] = std::max(hi[comp], l);
                    }
        std::printf("     compensation: loudness over drive and resonance spans %.1f dB with it, %.1f dB without\n", hi[1] - lo[1], hi[0] - lo[0]);
        check(hi[1] - lo[1] < 3.0 && hi[1] - lo[1] < hi[0] - lo[0] - 1.5, "drive and resonance hold their loudness within +-1.5 dB");
    }

    // ---------------------------------------------------------------- the master: ceiling, meter, CPU
    const std::string river = readFile(ui + "/songs/river.json");
    {
        bool ok = false;
        Json s = Json::parse(river, &ok);
        s.set("master", Json(100));
        Json mx = Json::object();
        mx.set("gain", Json(12));
        s.set("mix", mx);
        rig.st.setSong(s);
        rig.clear();
        rig.st.setTransport(1, 0, 0, -1);
        rig.st.command({ Command::Play });
        double used = 0;
        for (int b = 0; b < int(20 * SR / BLOCK); ++b) {
            const auto t0 = std::chrono::steady_clock::now();
            rig.block();
            used += std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count();
        }
        const Status stt = rig.st.engine().status();
        rig.st.command({ Command::Stop });
        const double tp = std::max(meas::truePeakDb(rig.ml), meas::truePeakDb(rig.mr));
        const auto lu = meas::loudness(rig.ml, rig.mr, SR);
        std::printf("     master, driven 12 dB: true peak %.2f dBTP (meter %.2f), LUFS-I %.2f (meter %.2f), short-term %.2f, limiter %.1f dB\n",
                    tp, stt.mix.truePeak, lu.integrated, stt.mix.lufsI, stt.mix.lufsS, stt.mix.limiterGr);
        check(tp <= -0.9, "the true-peak limiter holds -1 dBTP (within 0.1 dB) when driven 12 dB into it");
        check(std::fabs(lu.integrated - stt.mix.lufsI) < 0.5, "the integrated loudness meter agrees with BS.1770 within 0.5 LU");
        // the meter holds its peak for 3 s: against the last 3 s (the whole run's loudest may be earlier than that: it
        // was, by chance, until the sample loops came round at their end and the song's peaks moved)
        const size_t last = size_t(3 * SR);
        const std::vector<float> l3(rig.ml.end() - long(std::min(last, rig.ml.size())), rig.ml.end()), r3(rig.mr.end() - long(std::min(last, rig.mr.size())), rig.mr.end());
        const double tp3 = std::max(meas::truePeakDb(l3), meas::truePeakDb(r3));
        check(std::fabs(tp3 - stt.mix.truePeak) < 0.5, "the true-peak meter (held 3 s) agrees within 0.5 dB (" + std::to_string(tp3) + " vs " + std::to_string(stt.mix.truePeak) + ")");
        std::printf("     the demo song with the MXA-88: %.2f%% of a core\n", used / 20 * 100);
    }
    {
        Master m;
        m.prepare(SR);
        MixSettings ms;
        MixStatus st;
        const int n = int(SR * 10);
        std::vector<float> L(BLOCK), R(BLOCK);
        uint32_t s = 1;
        const auto t0 = std::chrono::steady_clock::now();
        for (int b = 0; b < n / BLOCK; ++b) {
            for (int i = 0; i < BLOCK; ++i) { s = s * 1664525u + 1013904223u; L[size_t(i)] = float(int32_t(s)) / 4e9f; R[size_t(i)] = -L[size_t(i)] * 0.5f; }
            m.process(L.data(), R.data(), BLOCK, ms, true, st);
        }
        const double cpu = std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count() / 10;
        std::printf("     the master section: %.3f%% of a core\n", cpu * 100);
        check(cpu < 0.01, "the master section costs under 1% of a core");
    }
    // mono bass: the side below 120 Hz goes, above stays
    {
        auto sideGain = [&](double hz, int on) {
            Master m;
            m.prepare(SR);
            MixSettings ms;
            ms.glue = 0; ms.tape = 0; ms.limiter = 0; ms.monoBass = on;
            MixStatus st;
            std::vector<float> L(BLOCK), R(BLOCK);
            double e = 0;
            long k = 0;
            for (int b = 0; b < int(SR / BLOCK); ++b) {
                for (int i = 0; i < BLOCK; ++i, ++k) { L[size_t(i)] = 0.3f * float(std::sin(2 * PI * hz * double(k) / SR)); R[size_t(i)] = -L[size_t(i)]; }
                m.process(L.data(), R.data(), BLOCK, ms, true, st);
                if (b > 40) for (int i = 0; i < BLOCK; ++i) e += 0.25 * double(L[size_t(i)] - R[size_t(i)]) * (L[size_t(i)] - R[size_t(i)]);
            }
            return std::sqrt(e / double((int(SR / BLOCK) - 41) * BLOCK)) / (0.3 / std::sqrt(2));
        };
        const double g40 = db(sideGain(40, 1)), g1k = db(sideGain(1000, 1)), off = db(sideGain(40, 0));
        std::printf("     mono bass: the side at 40 Hz %.1f dB (off %.1f), at 1 kHz %.2f dB\n", g40, off, g1k);
        check(g40 < -12 && std::fabs(g1k) < 0.5 && std::fabs(off) < 0.5, "mono bass: the side under 120 Hz is gone, the rest untouched");
    }
    // the DAC at 8 bits: TPDF dither takes the quantiser's harmonics away
    {
        auto h3 = [&](int dither) {
            Master m;
            m.prepare(SR);
            MixSettings ms;
            ms.glue = 0; ms.tape = 0; ms.limiter = 0; ms.monoBass = 0; ms.bits = 8; ms.dither = dither;
            MixStatus st;
            std::vector<float> L(BLOCK), R(BLOCK), out;
            long k = 0;
            const double lsb = 1.0 / 128;
            for (int b = 0; b < int(2 * SR / BLOCK); ++b) {
                for (int i = 0; i < BLOCK; ++i, ++k) L[size_t(i)] = R[size_t(i)] = float(1.5 * lsb * std::sin(2 * PI * 750 * double(k) / SR));
                m.process(L.data(), R.data(), BLOCK, ms, true, st);
                out.insert(out.end(), L.begin(), L.end());
            }
            // the 3rd harmonic against the fundamental, by correlation over a second
            double a1 = 0, b1 = 0, a3 = 0, b3 = 0;
            for (size_t i = size_t(SR / 2); i < size_t(SR * 1.5); ++i) {
                const double t = double(i) / SR;
                a1 += out[i] * std::sin(2 * PI * 750 * t); b1 += out[i] * std::cos(2 * PI * 750 * t);
                a3 += out[i] * std::sin(2 * PI * 2250 * t); b3 += out[i] * std::cos(2 * PI * 2250 * t);
            }
            return db(std::sqrt((a3 * a3 + b3 * b3) / (a1 * a1 + b1 * b1)));
        };
        const double plain = h3(0), dith = h3(1);
        std::printf("     DAC at 8 bits: the 3rd harmonic of a 1.5 LSB sine %.1f dB plain, %.1f dB dithered\n", plain, dith);
        check(dith < plain - 15, "TPDF dither removes the quantiser's distortion at low bit depths");
    }

    // ---------------------------------------------------------------- the reverbs, against the old network
    {
        struct V { const char* name; int type; float p[4]; double rt60, energy; };
        const V verbs[] = { { "HALL", FX_HALL, { 60, 20, 50, 80 }, 1.91, -10.3 }, { "PLATE", FX_PLATE, { 50, 40, 20, 80 }, 1.13, -8.8 },
                            { "ROOM", FX_ROOM, { 40, 50, 50, 70 }, 0.36, -14.5 }, { "SHIMMER", FX_SHIMMER, { 70, 50, 40, 90 }, 2.20, -8.9 },
                            { "GATED", FX_GATED, { 50, 60, 40, 80 }, -1, -2.4 } };
        for (const auto& v : verbs) {
            FxSlotProc fx;
            fx.prepare(SR);
            FxSlot s;
            s.type = v.type;
            for (int k = 0; k < 4; ++k) s.p[k] = v.p[k];
            fx.set(s, 120);
            const size_t n = size_t(SR * 5);
            std::vector<float> iL(n, 0.f), iR(n, 0.f), oL(n), oR(n);
            iL[0] = iR[0] = 1;
            for (size_t i = 0; i < n; i += BLOCK) fx.process(&iL[i], &iR[i], &oL[i], &oR[i], int(std::min<size_t>(BLOCK, n - i)));
            double e = 0, tail = 0, pk = 0;
            bool finite = true;
            for (size_t i = 0; i < n; ++i) {
                finite = finite && std::isfinite(oL[i]) && std::isfinite(oR[i]);
                e += double(oL[i]) * oL[i] + double(oR[i]) * oR[i];
                pk = std::max(pk, double(std::fabs(oL[i])));
                if (i > n - size_t(SR * 0.2)) tail = std::max(tail, double(std::fabs(oL[i])));
            }
            std::vector<double> sch(n);
            double acc = 0;
            for (size_t i = n; i-- > 0;) { acc += 0.25 * (double(oL[i]) + oR[i]) * (double(oL[i]) + oR[i]); sch[i] = acc; }
            double t5 = -1, t25 = -1;
            for (size_t i = 0; i < n; ++i) {
                const double d = 10 * std::log10(sch[i] / sch[0] + 1e-30);
                if (t5 < 0 && d <= -5) t5 = double(i) / SR;
                if (t25 < 0 && d <= -25) { t25 = double(i) / SR; break; }
            }
            const double rt = 3 * (t25 - t5), en = 10 * std::log10(e);
            char line[200];
            std::snprintf(line, sizeof line, "%s: RT60 %.2f s (was %.2f), energy %.1f dB (was %.1f), finite, dies away", v.name, rt, v.rt60, en, v.energy);
            check(finite && tail < pk * 1e-3 && (v.rt60 < 0 || std::fabs(rt / v.rt60 - 1) < 0.15) && std::fabs(en - v.energy) < 1.5, line);
        }
    }

    // ---------------------------------------------------------------- REMIX: SLOWDOWN's pitch curve, SHUFFLE per seed
    {
        auto run = [&](const RemixOpts& o, double secs, const std::function<float(long)>& src) {
            Remix r;
            RemixRing ring(size_t(20 * SR), size_t(1.2 * SR));
            r.lend(&ring);
            r.prepare(SR);
            Clock clk;
            clk.inc16 = 1 / (SR * 60 / 120 / 4); // 120 bpm
            clk.pos16 = 0;
            std::vector<float> L(BLOCK), R(BLOCK), out;
            long k = 0;
            for (int b = 0; b < int(2 * SR / BLOCK); ++b) { // two seconds of history
                for (int i = 0; i < BLOCK; ++i, ++k) L[size_t(i)] = R[size_t(i)] = src(k);
                r.process(L.data(), R.data(), BLOCK, clk);
                clk.pos16 += BLOCK * clk.inc16;
            }
            r.trigger(o);
            for (int b = 0; b < int(secs * SR / BLOCK); ++b) {
                for (int i = 0; i < BLOCK; ++i, ++k) L[size_t(i)] = R[size_t(i)] = src(k);
                r.process(L.data(), R.data(), BLOCK, clk);
                clk.pos16 += BLOCK * clk.inc16;
                out.insert(out.end(), L.begin(), L.end());
            }
            return out;
        };
        auto freqAt = [&](const std::vector<float>& x, double t, double win) { // zero crossings
            const size_t a = size_t((t - win / 2) * SR), b = size_t((t + win / 2) * SR);
            int z = 0;
            for (size_t i = a + 1; i < b; ++i) z += (x[i - 1] < 0) != (x[i] < 0);
            return z / 2.0 / win;
        };
        auto sine = [](long k) { return 0.5f * float(std::sin(2 * PI * 1000 * double(k) / SR)); };
        RemixOpts o;
        o.mode = RM_SLOWDOWN; o.length = 2; o.quant = 0; o.curve = 0; // 1 bar at 120 = 2 s
        const auto lin = run(o, 2.0, sine);
        o.curve = 1;
        const auto ex = run(o, 2.0, sine);
        const double l25 = freqAt(lin, 0.5, 0.1), l50 = freqAt(lin, 1.0, 0.1), l75 = freqAt(lin, 1.5, 0.1), e25 = freqAt(ex, 0.5, 0.1);
        std::printf("     SLOWDOWN: LIN at 1/4, 1/2, 3/4: %.0f %.0f %.0f Hz (750 500 250); EXP at 1/4: %.0f Hz (282)\n", l25, l50, l75, e25);
        check(std::fabs(l25 - 750) < 40 && std::fabs(l50 - 500) < 30 && std::fabs(l75 - 250) < 25 && std::fabs(e25 - 282) < 30,
              "SLOWDOWN's pitch follows its curve (linear in speed; exponential falls away fast)");
        uint32_t s0 = 99;
        std::vector<float> noise(size_t(SR * 6));
        for (auto& v : noise) { s0 = s0 * 1664525u + 1013904223u; v = float(int32_t(s0)) / 4.3e9f; }
        auto nz = [&](long k) { return noise[size_t(k) % noise.size()]; };
        o = RemixOpts();
        o.mode = RM_SHUFFLE; o.quant = 0; o.seed = 7;
        const auto a = run(o, 1.5, nz), b = run(o, 1.5, nz);
        o.seed = 8;
        const auto c = run(o, 1.5, nz);
        check(a == b && a != c, "SHUFFLE is the same for a seed and different for another");

        // PICKUP: a tone only in each bar's last 1/16, silence otherwise. The remix echoes that 1/16 into every 1/16 of
        // its bar, each quieter, then hands back: the bar after is the source's silence again.
        o = RemixOpts();
        o.mode = RM_PICKUP; o.length = 2; o.quant = 3; // 1 BAR, on the bar
        const double s16 = SR * 60.0 / 120 / 4;
        const auto pk = run(o, 6.0, [&](long i) { return long(std::floor(i / s16)) % 16 == 15 ? 0.5f * std::sin(6.2831853f * 500 * float(i) / SR) : 0.f; });
        auto rms16 = [&](long j) { double e = 0; const size_t a0 = size_t(j * s16 + SR * 0.01), a1 = size_t((j + 1) * s16);
            for (size_t i = a0; i < a1 && i < pk.size(); ++i) e += double(pk[i]) * pk[i]; return std::sqrt(e / double(a1 - a0)); };
        long first = -1; // the first 1/16 of the remix: the first loud 1/16 that is not a bar's last
        for (long j = 0; j < 40 && first < 0; ++j) if (j % 16 != 15 && rms16(j) > 0.01) first = j;
        int echoed = 0;
        for (long j = first; first >= 0 && j < first + 16; ++j) echoed += rms16(j) > 0.003;
        double after = 0;
        for (long j = first + 16; first >= 0 && j < first + 31; ++j) after = std::max(after, rms16(j));
        std::printf("     PICKUP: starts at 1/16 %ld; %d of 16 echo (first %.3f, last %.3f); the bar after, louder than the source's silence by %.5f\n",
                    first, echoed, first >= 0 ? rms16(first) : 0, first >= 0 ? rms16(first + 15) : 0, after);
        check(first >= 0 && first % 16 == 0 && echoed == 16 && rms16(first + 14) < rms16(first) * 0.5 && after < 1e-3,
              "PICKUP echoes the bar's last 1/16 through its length, fading, then plays on");

        // CHOPPER and SPLICER (14.7) on a ramp: each sample's value says which source sample it is
        const auto ramp = [](long k) { return 0.1f + float(k) * 1e-6f; };
        const long k0 = long(2 * SR); // the source sample under the remix's first (the run's two seconds of history)
        // CHOPPER: the read jumps only on its grid (the piece's edges, and the quarter points where a piece is cut short)
        auto chop = [&](float amount, int slice, uint32_t seed) {
            RemixOpts c; c.mode = RM_CHOPPER; c.length = 3; c.quant = 3; c.amount = amount; c.slice = slice; c.seed = seed;
            return run(c, 4.0, ramp);
        };
        auto offGrid = [&](const std::vector<float>& x, double size) { // jumps further than a seam from a quarter of a piece
            const double F = std::min(SR * 0.0015, size / 4) + 2, q = size / 4;
            int bad = 0;
            for (size_t i = 1; i < size_t(4 * SR); ++i) {
                if (std::fabs(x[i] - x[i - 1]) < 1e-5) continue;
                const double r = std::fmod(double(i), q);
                bad += std::min(r, q - r) > F;
            }
            return bad;
        };
        auto changed = [&](const std::vector<float>& x, double size) { // pieces not played as they were
            int n = 0;
            for (double a = 0; a + size <= 4 * SR; a += size) {
                const size_t m = size_t(a + size / 2);
                n += std::fabs(x[m] - ramp(k0 + long(m))) > 1e-5;
            }
            return n;
        };
        const auto c1 = chop(0.5f, 3, 5), c2 = chop(0.5f, 3, 5), c3 = chop(0.5f, 3, 6), few = chop(0, 3, 5), shred = chop(1, 3, 5), c32 = chop(0.5f, 4, 5), c4 = chop(0.5f, 1, 5);
        std::printf("     CHOPPER: 1/16 pieces changed of 32: amount 0 %d, 50 %d, 100 %d; jumps off the grid: %d %d %d (1/32, 1/4)\n",
                    changed(few, s16), changed(c1, s16), changed(shred, s16), offGrid(c1, s16), offGrid(c32, s16 / 2), offGrid(c4, s16 * 4));
        check(offGrid(c1, s16) == 0 && offGrid(c32, s16 / 2) == 0 && offGrid(c4, s16 * 4) == 0 && offGrid(shred, s16) == 0,
              "CHOPPER's pieces land on the tempo's grid (1/16, 1/32, 1/4)");
        check(c1 == c2 && c1 != c3, "CHOPPER is the same for a seed and different for another");
        check(changed(few, s16) >= 1 && changed(few, s16) <= 6 && changed(shred, s16) >= 24 && changed(c1, s16) > changed(few, s16),
              "CHOPPER's amount runs from a few cuts to shredded");
        // SPLICER: bar 0 plays as it is (recorded), bar 1 is bar 0's sixteenths in the edit's order, then play goes on
        auto splice = [&](int edit, int slice, uint32_t seed, int length, const std::function<float(long)>& src) {
            RemixOpts c; c.mode = RM_SPLICER; c.length = length; c.quant = 3; c.edit = edit; c.slice = slice; c.seed = seed;
            return run(c, 6.0, src);
        };
        auto holds = [&](const std::vector<float>& x, int edit, int n, long bar) { // the samples of the bar before, in the edit's order
            const double W = 16.0 / n * s16, F = SR * 0.0015 + 2;
            int bad = 0;
            for (int j = 0; j < n; ++j) {
                const int k = n == 16 ? j : 2 * j, src = n == 16 ? SPLICE_EDITS[edit].src[k] : SPLICE_EDITS[edit].src[k] / 2;
                const bool rev = (SPLICE_EDITS[edit].rev >> k) & 1;
                for (double t = F; t < W - F; t += 1) {
                    const long o = long(bar * 16 * s16 + j * W + t);
                    const double want = rev ? (bar - 1) * 16 * s16 + (src + 1) * W - 1 - t : (bar - 1) * 16 * s16 + src * W + t;
                    bad += std::fabs((double(x[size_t(o)]) - 0.1) / 1e-6 - double(k0) - want) > 0.5;
                }
            }
            return bad;
        };
        auto live = [&](const std::vector<float>& x, long a, long b) { int bad = 0; for (long i = a; i < b; ++i) bad += std::fabs(x[size_t(i)] - ramp(k0 + i)) > 1e-6; return bad; };
        const long bar = long(16 * s16);
        const auto sw = splice(1, 0, 1, 2, ramp), hr = splice(4, 0, 1, 2, ramp), e8 = splice(2, 2, 1, 2, ramp);
        const int swBad = holds(sw, 1, 16, 1), hrBad = holds(hr, 4, 16, 1), e8Bad = holds(e8, 2, 8, 1);
        std::printf("     SPLICER: samples not the bar before's in the edit's order: SWAP 2+4 %d, HALF REVERSE %d, KICK PUSH in eighths %d; "
                    "the recorded bar played as it is: %d off; the bar after, live: %d off\n", swBad, hrBad, e8Bad, live(sw, 0, bar), live(sw, 2 * bar + 400, 3 * bar));
        check(swBad == 0 && hrBad == 0 && e8Bad == 0, "SPLICER's bar holds the recorded bar's samples, sliced on the grid and rearranged");
        check(live(sw, 0, bar) == 0 && live(sw, 2 * bar + 400, 3 * bar) == 0, "SPLICER plays the bar it records as it is, and hands back in time");
        // running on (as held), every bar is the bar before spliced (RANDOM: a new edit each bar, the same for a seed)
        const auto h1 = splice(0, 0, 3, 5, ramp), h2 = splice(0, 0, 3, 5, ramp), h3 = splice(0, 0, 4, 5, ramp);
        auto fromBarBefore = [&](const std::vector<float>& x, long b) { int bad = 0; const double F = SR * 0.0015 + 2;
            for (long i = b * bar; i < (b + 1) * bar; ++i) { const double t = std::fmod(double(i), s16); if (t < F || t > s16 - F) continue;
                const double s = (double(x[size_t(i)]) - 0.1) / 1e-6 - double(k0); bad += s < (b - 1) * bar - 1 || s > b * bar; } return bad; };
        bool diff = false;
        for (long i = 2 * bar; i < 3 * bar; ++i) diff = diff || std::fabs(h1[size_t(i)] - h1[size_t(i - bar)] - float(bar) * 1e-6f) > 1e-5;
        std::printf("     SPLICER for 8 bars (RANDOM): bars 1 and 2 read only the bar before: %d %d off; bar 2's edit differs from bar 1's: %s\n",
                    fromBarBefore(h1, 1), fromBarBefore(h1, 2), diff ? "yes" : "no");
        check(fromBarBefore(h1, 1) == 0 && fromBarBefore(h1, 2) == 0 && diff && h1 == h2 && h1 != h3,
              "SPLICER splices bar after bar, a new edit each bar from its seed");
        // the cuts move onto a transient: a 700 Hz burst starting 2 ms before every sixteenth lands on the slot's start
        const long lead = 96;
        auto bursts = [&](long k) { const long r = (k + lead) % long(s16); return r < 2000 ? 0.5f * float(std::sin(2 * PI * 700 * double(r) / SR)) : 0.f; };
        const auto tb = splice(1, 0, 1, 2, bursts);
        double err = 0;
        for (int j : { 4, 5, 12 }) for (long t = 100; t < 1000; ++t)
            err = std::max(err, std::fabs(double(tb[size_t(bar + long(j * s16) + t)]) - 0.5 * std::sin(2 * PI * 700 * double(t) / SR)));
        std::printf("     SPLICER on transients: the burst's onset at each slot's start, within %.5f\n", err);
        check(err < 1e-3, "SPLICER's cuts move onto the transients near the grid");
    }

    // ---------------------------------------------------------------- REMIX: back on the grid, without a click
    {
        bool ok = false;
        Json s = Json::parse(readFile(ui + "/songs/acid-jam.json"), &ok);
        Json mx = Json::object();
        mx.set("glue", Json(0)); mx.set("tape", Json(0)); mx.set("limiter", Json(0)); mx.set("monoBass", Json(0));
        s.set("mix", mx);
        auto render = [&](bool remix, std::vector<float>& out, double& startPos) {
            Rig r(lib, wav);
            r.st.setSong(s);
            r.block(false);
            r.st.setTransport(0, 0, 0, -1);
            r.st.command({ Command::Play });
            const double bpm = s["bpm"].num(120), s16 = SR * 60 / bpm / 4;
            for (int b = 0; b < int(6 * SR / BLOCK); ++b) {
                if (remix && b == int(2 * SR / BLOCK)) {
                    bool handled = false;
                    Json args = Json::array();
                    args.push(Json("STUTTER"));
                    Json o = Json::object();
                    o.set("length", Json("1 BAR")); o.set("quant", Json("BEAT"));
                    args.push(o);
                    r.st.call("remix", args, handled);
                    startPos = std::ceil((double(b) * BLOCK / s16 + 1e-9) / 4) * 4; // the next beat, from the block's start
                }
                r.block();
            }
            out = r.ml;
        };
        std::vector<float> ref, rem;
        double start16 = 0, dummy = 0;
        render(false, ref, dummy);
        render(true, rem, start16);
        const double bpm = s["bpm"].num(120), s16 = SR * 60 / bpm / 4;
        Engine probe;
        probe.prepare(SR, BLOCK);
        const size_t lat = size_t(probe.latencySamples());
        const size_t endS = size_t(std::llround((start16 + 16) * s16)) + lat, startS = size_t(std::llround(start16 * s16)) + lat;
        size_t back = 0; // the first sample from which the remix's output is the song's again
        for (size_t i = rem.size(); i-- > startS;) if (std::fabs(rem[i] - ref[i]) > 1e-5f) { back = i + 1; break; }
        double jump = 0, refJump = 0;
        for (size_t i = endS - 200; i < endS + 400; ++i) { jump = std::max(jump, double(std::fabs(rem[i] - rem[i - 1]))); refJump = std::max(refJump, double(std::fabs(ref[i] - ref[i - 1]))); }
        bool changed = false;
        for (size_t i = startS + 400; i < endS; ++i) changed = changed || std::fabs(rem[i] - ref[i]) > 1e-3f;
        std::printf("     REMIX STUTTER 1 BAR: the song again %ld samples after the bar's end (the fade is %d); largest step there %.3f (the song's %.3f)\n",
                    long(back) - long(endS), int(SR * 0.003), jump, refJump);
        check(changed && back >= endS && back <= endS + size_t(SR * 0.003) + 2, "REMIX hands back exactly on the grid, after a 3 ms crossfade");
        check(jump < std::max(0.05, refJump * 1.5), "REMIX hands back without a click");
    }

    // ---------------------------------------------------------------- the tempo changed while playing glides, calmly
    {
        bool ok = false;
        Json s = Json::parse(readFile(ui + "/songs/acid-jam.json"), &ok);
        s.set("tempo", Json::array());
        s.set("bpm", Json(120));
        Rig r(lib, wav);
        r.st.setSong(s);
        r.st.setTransport(0, 0, 0, -1);
        r.st.command({ Command::Play });
        for (int b = 0; b < int(0.5 * SR / BLOCK); ++b) r.block(false);
        s.set("bpm", Json(160));
        r.st.setSong(s);
        std::vector<double> seen;
        for (int b = 0; b < int(3.0 * SR / BLOCK); ++b) { r.block(false); seen.push_back(r.st.engine().status().bpm); }
        const double atHalf = seen[size_t(1.0 * SR / BLOCK)], at2 = seen[size_t(2.1 * SR / BLOCK)];
        double worst = 0; // the largest step a block
        for (size_t i = 1; i < seen.size(); ++i) worst = std::max(worst, std::fabs(seen[i] - seen[i - 1]));
        std::printf("     TEMPO 120 -> 160 while playing: %.1f after 1 s, %.1f after 2.1 s; the largest step a block %.3f BPM\n", atHalf, at2, worst);
        check(atHalf > 135 && atHalf < 145 && at2 == 160 && worst < 0.5, "a tempo change while playing glides there in a straight line over 2 s");
    }

    } // (rest)

    // ---------------------------------------------------------------- REMIX: every mode at every length
    if (remixOn) {
        bool ok = false;
        Json s = Json::parse(readFile(ui + "/songs/acid-jam.json"), &ok);
        const double bpm = s["bpm"].num(120), bar = 60 / bpm * 4;
        int bad = 0, silent = 0, runs = 0;
        Rig r(lib, wav);
        r.st.setSong(s);
        r.st.setTransport(0, 0, 0, -1);
        r.st.command({ Command::Play });
        for (int b = 0; b < int(1.0 * SR / BLOCK); ++b) r.block(false);
        for (int m = 0; m < RM_COUNT; ++m)
            for (int len = 0; len < numRemixLen && m % partN == partK; ++len) {
                ++runs;
                bool handled = false;
                Json args = Json::array();
                args.push(Json(REMIX_MODES[m]));
                Json o = Json::object();
                o.set("length", Json(REMIX_LENGTHS[len])); o.set("quant", Json("1/16")); o.set("target", Json(m % 3 == 2 ? 1 : -1)); o.set("seed", Json(m + 3 * len));
                args.push(o);
                r.st.call("remix", args, handled);
                r.clear();
                const double secs = (REMIX_LEN16[len] / 16 + (m == RM_SPLICER ? 1 : 0)) * bar + 0.2; // SPLICER: and the bar it records
                for (int b = 0; b < int(secs * SR / BLOCK); ++b) r.block();
                long nf = 0;
                double e = 0;
                for (size_t i = 0; i < r.ml.size(); ++i) { if (!std::isfinite(r.ml[i]) || !std::isfinite(r.mr[i])) ++nf; else e += double(r.ml[i]) * r.ml[i]; }
                const double rms = std::sqrt(e / double(std::max<size_t>(1, r.ml.size())));
                if (nf) { ++bad; std::printf("     %s %s: %ld non-finite\n", REMIX_MODES[m], REMIX_LENGTHS[len], nf); }
                if (rms < 1e-3) { ++silent; std::printf("     %s %s: silent (rms %.5f)\n", REMIX_MODES[m], REMIX_LENGTHS[len], rms); }
                const Status stt = r.st.engine().status();
                if (stt.remix.state == 2) { std::printf("     %s %s: still running after its length\n", REMIX_MODES[m], REMIX_LENGTHS[len]); ++bad; }
            }
        std::printf("     REMIX: %d runs, %d with NaN or overrunning, %d silent\n", runs, bad, silent);
        check(bad == 0 && silent == 0, "REMIX: every mode at every length sounds, finite, and ends");
    }

    // the separate outputs (2b.2): a track's output carries that track and nothing else. Four tracks, each holding a
    // note (110, 156, 233, 349 Hz: none a harmonic of another), the mixer's helpers off; each output's own tone against the others'
    // (a DFT bin each); the outputs of tracks the song does not have are silent, and a muted track's output too.
    if (rest) {
        auto goertzel = [](const std::vector<float>& x, size_t a, double hz) {
            const double w = 2 * M_PI * hz / SR, N = double(x.size() - a); double re = 0, im = 0; size_t k = 0;
            for (size_t i = a; i < x.size(); ++i, ++k) { const double v = x[i] * (0.5 - 0.5 * std::cos(2 * M_PI * double(k) / N)); re += v * std::cos(w * double(k)); im -= v * std::sin(w * double(k)); } // (a Hann window: no leakage)
            return std::sqrt(re * re + im * im) / double(std::max<size_t>(1, k));
        };
        const int notes[4] = { 45, 51, 58, 65 };
        const double hz[4] = { 110, 155.563, 233.082, 349.228 }; // (no tone a harmonic of another)
        for (int pass = 0; pass < 2; ++pass) { // pass 1: track 3 muted
            std::string tr;
            for (int t = 0; t < 4; ++t) tr += std::string(t ? "," : "") + "{\"name\":\"T" + std::to_string(t) + "\",\"mode\":1,\"level\":90" + (pass && t == 2 ? ",\"mute\":1" : "") + ",\"patch\":" + patch(osc(0)) + "}";
            rig.song("{\"v\":2,\"bpm\":120,\"tracks\":[" + tr + "],\"master\":60,\"mix\":{\"arbiter\":0," + DRY + "}}");
            rig.clear();
            Engine& e = rig.st.engine();
            for (int t = 0; t < 4; ++t) e.noteOn(t, notes[t], 100);
            for (int b = 0; b < int(1.0 * SR / BLOCK); ++b) rig.block();
            for (int t = 0; t < 4; ++t) e.noteOff(t, notes[t]);
            const size_t a = rig.at(0.2);
            double worst = -300; bool own = true, rest = true;
            for (int t = 0; t < 4; ++t) {
                const double mine = goertzel(rig.tm[size_t(t)], a, hz[t]);
                if (pass && t == 2) { for (size_t i = a; i < rig.tm[size_t(t)].size(); ++i) if (std::fabs(rig.tm[size_t(t)][i]) > 1e-9f) own = false; continue; } // (the fader glides to nothing: under -180 dB after it)
                if (mine < 1e-3) own = false;
                for (int u = 0; u < 4; ++u) if (u != t) worst = std::max(worst, db(goertzel(rig.tm[size_t(t)], a, hz[u]) / std::max(mine, 1e-12)));
            }
            for (int t = 4; t < 16; ++t) for (float x : rig.tm[size_t(t)]) if (x != 0) rest = false;
            std::printf("     separate outputs%s: the worst other track's tone on an output %.1f dB under its own\n", pass ? " (track 3 muted)" : "", -worst);
            if (!pass) {
                check(own, "separate outputs: each track's output carries its own tone");
                check(worst < -80, "separate outputs: and no other track's (under -80 dB)");
                check(rest, "separate outputs: the tracks the song does not have are silent");
            } else {
                check(own, "separate outputs: a muted track's output is silent (under -180 dB)");
                check(worst < -80, "separate outputs: and the other tracks' outputs are unchanged in kind");
            }
        }
    }

    // ---------------------------------------------------------------- the bus compressor (Master.cpp)
    {
        struct Out { std::vector<float> l, r; std::vector<float> gr; };
        // a 1 kHz tone, its level by time and side, through the master with nothing on but this
        const auto run = [](const MixSettings& ms, auto level, double secs) {
            Master m; m.prepare(SR); MixStatus st; Out o; std::vector<float> L(BLOCK), R(BLOCK);
            for (int i = 0; i < int(secs * SR); i += BLOCK) {
                for (int k = 0; k < BLOCK; ++k) { const double t = (i + k) / SR, x = std::sin(2 * 3.14159265358979 * 1000 * t); L[size_t(k)] = float(x * level(t, 0)); R[size_t(k)] = float(x * level(t, 1)); }
                m.process(L.data(), R.data(), BLOCK, ms, true, st); o.l.insert(o.l.end(), L.begin(), L.end()); o.r.insert(o.r.end(), R.begin(), R.end()); o.gr.push_back(st.busGr);
            }
            return o;
        };
        const auto peak = [](const std::vector<float>& x, double a, double b) { float p = 0; for (size_t i = size_t(a * SR); i < size_t(b * SR) && i < x.size(); ++i) p = std::max(p, std::fabs(x[i])); return 20 * std::log10(std::max(double(p), 1e-9)); };
        MixSettings off; off.monoBass = 0; off.limiter = 0; off.comp = 0; MixSettings on = off; on.bus.on = 1; on.bus.thr = -20; on.bus.ratio = 4; on.bus.atk = 1; on.bus.rel = 100;
        const auto steady = [](double db) { return [db](double, int) { return std::pow(10.0, db / 20); }; };
        const double hi = peak(run(on, steady(-4), 1).l, 0.6, 0.9), lo = peak(run(on, steady(-12), 1).l, 0.6, 0.9);
        std::printf("     4:1 over -20 dB: -4 comes out at %.2f, -12 at %.2f (%.2f:1)\n", hi, lo, 8 / (hi - lo));
        check(std::fabs(8 / (hi - lo) - 4) < 0.5 && std::fabs(hi + 16) < 1.5, "the bus compressor: 4:1 over its threshold");
        const Out one = run(on, [](double, int c) { return c ? 0.02 : 0.63; }, 1); const double drop = peak(run(off, [](double, int c) { return c ? 0.02 : 0.63; }, 1).r, 0.6, 0.9) - peak(one.r, 0.6, 0.9), left = 20 * std::log10(0.63) - peak(one.l, 0.6, 0.9);
        check(drop > 8 && std::fabs(drop - left) < 0.05, "both sides turned down as one, so the picture stays where it is");
        const Out quiet = run(on, steady(-40), 0.5), dry = run(off, steady(-40), 0.5); check(quiet.l == dry.l, "under the threshold: the samples as they came");
        // AUTO: a hit is let go in 0.1 s; three seconds held, it lets go slowly
        MixSettings au = on; au.bus.rel = 0; const auto held = [](double secs) { return [secs](double t, int) { return t < secs ? 0.63 : 0.01; }; };
        const auto after = [&](double secs) { const Out o = run(au, held(secs), secs + 0.5); return o.gr[size_t((secs + 0.35) * SR / BLOCK)]; }; const float hit = after(0.02), chorus = after(3);
        std::printf("     AUTO, 0.35 s after: a hit %.2f dB, three seconds held %.2f dB\n", hit, chorus); check(hit < 1.2f && chorus > 5, "AUTO: a hit recovers at once, a long loud part does not");
        MixSettings up = on; up.bus.make = 6; up.bus.thr = 0; check(std::fabs(peak(run(up, steady(-20), 0.5).l, 0.3, 0.45) + 14) < 0.1, "make-up is 6 dB when it says 6"); MixSettings half = on; half.bus.mix = 0; check(peak(run(half, steady(-4), 0.5).l, 0.3, 0.45) > -4.05, "MIX 0: only the sound that goes round it");
    }

    std::printf("%s\n", failures ? "MXA-88 TEST FAILED" : "MXA-88 TEST PASSED");
    return failures ? 1 : 0;
}
