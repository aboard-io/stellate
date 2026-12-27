// The MXA-88 / DSP-88 measurements, before and after (docs/STELLATE88.md section 12): per demo song its loudness
// (integrated LUFS, max short-term), sample and true peak; masking (how much of the bass's sub band collides with the
// kick, and of the pads' presence band with the voice or lead); per reverb its RT60, echo density and the tail's
// modal smoothness; CPU. Only the engine's public API, so the same file builds against an older engine.
//   cmake --build build --target s88mixmeasure && build/s88mixmeasure ui [seconds]
#include "../src/stellate88/Studio.h"
#include "../tests/Loudness.h"
#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <dirent.h>
#include <fstream>
#include <sstream>
#include <string>

using namespace s88;

namespace {
constexpr double SR = 48000;
constexpr int BLOCK = 512;
std::string readFile(const std::string& p) { std::ifstream f(p, std::ios::binary); std::stringstream s; s << f.rdbuf(); return s.str(); }

// what a track is, by its mode, name and notes (the tool's own guess, so it works on any engine)
enum Role { R_OTHER, R_DRUMS, R_BASS, R_LEAD, R_VOICE, R_PAD };
const char* ROLE[] = { "OTHER", "DRUMS", "BASS", "LEAD", "VOICE", "PAD" };
Role roleOf(const Json& t) {
    const std::string nm = t["name"].str("");
    auto has = [&](const char* w) { return nm.find(w) != std::string::npos; };
    const int mode = t["mode"].integer(0);
    if (mode == 3) return R_DRUMS;
    bool voice = false;
    for (const auto& o : t["patch"]["ops"].items()) voice = voice || o["type"].str("") == "VOICE";
    if (voice && !t["lyric"].str("").empty()) return R_VOICE;
    if (has("BASS") || has("SUB") || has("ACID")) return R_BASS;
    std::vector<int> notes;
    for (const auto& p : t["patterns"].items()) for (const auto& n : p["notes"].items()) notes.push_back(n["n"].integer(60));
    std::sort(notes.begin(), notes.end());
    const int med = notes.empty() ? 60 : notes[notes.size() / 2];
    if (med < 48) return R_BASS;
    if (has("LEAD") || mode == 1) return R_LEAD;
    return R_PAD;
}

struct SongResult { std::string name; double lufs, stMax, peakDb, tpDb, kickBass, voicePad, kbDip, vpDip; int nk, nb, nv, np; double cpu; };

SongResult measureSong(Studio& st, const std::string& path, double maxSecs) {
    bool ok = false;
    Json song = Json::parse(readFile(path), &ok);
    SongResult r {};
    r.name = song["name"].str("?");
    st.setSong(song);
    Engine& e = st.engine();
    std::vector<float> L(BLOCK), R(BLOCK);
    std::vector<std::vector<float>> to(2 * numTracks, std::vector<float>(BLOCK));
    float* outs[2 * numTracks];
    for (int c = 0; c < 2 * numTracks; ++c) outs[c] = to[size_t(c)].data();
    e.allOff();
    for (int b = 0; b < 8; ++b) e.process(L.data(), R.data(), outs, BLOCK);
    st.setTransport(1, 0, 0, -1);
    st.command({ Command::Play });
    const int bars = song["loop"][1].integer(16) - song["loop"][0].integer(0);
    const double secs = std::min(maxSecs, bars * 4 * 60.0 / song["bpm"].num(120));
    const int blocks = int(secs * SR / BLOCK);
    const int nt = int(song["tracks"].size());
    std::vector<float> ml, mr;
    std::vector<std::vector<float>> tm(static_cast<size_t>(nt));
    double used = 0;
    for (int b = 0; b < blocks; ++b) {
        const auto t0 = std::chrono::steady_clock::now();
        e.process(L.data(), R.data(), outs, BLOCK);
        used += std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count();
        ml.insert(ml.end(), L.begin(), L.end());
        mr.insert(mr.end(), R.begin(), R.end());
        for (int t = 0; t < nt; ++t) for (int i = 0; i < BLOCK; ++i) tm[size_t(t)].push_back(to[size_t(2 * t)][size_t(i)] + to[size_t(2 * t + 1)][size_t(i)]);
    }
#ifdef S88_MIX_STATUS // the engine's own view (MXA-88 engines only)
    {
        const MixStatus& m = e.status().mix;
        std::printf("    [%s] engine: LUFS-I %.1f S %.1f M %.1f, dBTP %.1f, limiter %.1f dB, glue %.1f/%.1f/%.1f dB, tape %.1f dB; trims:",
                    r.name.c_str(), m.lufsI, m.lufsS, m.lufsM, m.truePeak, m.limiterGr, m.glueGr[0], m.glueGr[1], m.glueGr[2], m.tapeDb);
        for (int t = 0; t < nt; ++t) std::printf(" %s %+.1f", ROLE_NAMES[m.role[t]], m.comp[t]);
        std::printf("\n");
    }
#endif
    st.command({ Command::Stop });
    for (int b = 0; b < 40; ++b) e.process(L.data(), R.data(), nullptr, BLOCK);
    r.cpu = used / secs;
    const auto lu = meas::loudness(ml, mr, SR);
    r.lufs = lu.integrated;
    r.stMax = lu.shortMax;
    double pk = 0;
    for (size_t i = 0; i < ml.size(); ++i) pk = std::max(pk, double(std::max(std::fabs(ml[i]), std::fabs(mr[i]))));
    r.peakDb = 20 * std::log10(std::max(pk, 1e-9));
    r.tpDb = std::max(meas::truePeakDb(ml), meas::truePeakDb(mr));
    // masking
    const size_t frame = size_t(SR * 0.01);
    std::vector<double> kick, bass, vox, pad;
    auto add = [&](std::vector<double>& acc, const std::vector<double>& e2) { if (acc.empty()) acc.assign(e2.size(), 0); for (size_t i = 0; i < e2.size(); ++i) acc[i] += e2[i]; };
    for (int t = 0; t < nt; ++t) {
        const Json& tj = song["tracks"][size_t(t)];
        const Role ro = roleOf(tj);
        if (ro == R_DRUMS) { add(kick, meas::bandFrames(tm[size_t(t)], SR, 0, 120, frame)); ++r.nk; }
        if (ro == R_BASS) { add(bass, meas::bandFrames(tm[size_t(t)], SR, 0, 120, frame)); ++r.nb; }
        if (ro == R_VOICE || ro == R_LEAD) { add(vox, meas::bandFrames(tm[size_t(t)], SR, 2000, 5000, frame)); ++r.nv; }
        if (ro == R_PAD) { add(pad, meas::bandFrames(tm[size_t(t)], SR, 2000, 5000, frame)); ++r.np; }
    }
    r.kickBass = kick.empty() || bass.empty() ? -1 : meas::overlap(kick, bass);
    r.voicePad = vox.empty() || pad.empty() ? -1 : meas::overlap(vox, pad);
    r.kbDip = kick.empty() || bass.empty() ? 0 : meas::dipDb(kick, bass);
    r.vpDip = vox.empty() || pad.empty() ? 0 : meas::dipDb(vox, pad);
    return r;
}

// ---------------------------------------------------------------- reverbs: an impulse through a send slot
struct VerbResult { double rt60, energyDb, ned, flat, cpu; };
VerbResult measureVerb(int type, const float p[4]) {
    FxSlotProc fx;
    fx.prepare(SR);
    FxSlot s;
    s.type = type;
    for (int k = 0; k < 4; ++k) s.p[k] = p[k];
    fx.set(s, 120);
    const size_t n = size_t(SR * 4);
    std::vector<float> inL(n, 0.f), inR(n, 0.f), oL(n), oR(n);
    inL[0] = inR[0] = 1;
    for (size_t i = 0; i < n; i += BLOCK) fx.process(&inL[i], &inR[i], &oL[i], &oR[i], int(std::min<size_t>(BLOCK, n - i)));
    VerbResult r {};
    std::vector<double> m(n);
    double tot = 0;
    for (size_t i = 0; i < n; ++i) { m[i] = 0.5 * (double(oL[i]) + oR[i]); tot += double(oL[i]) * oL[i] + double(oR[i]) * oR[i]; }
    r.energyDb = 10 * std::log10(tot + 1e-30);
    // RT60 from the backward-integrated decay, -5 to -25 dB (T20) times 3
    std::vector<double> sch(n);
    double acc = 0;
    for (size_t i = n; i-- > 0;) { acc += m[i] * m[i]; sch[i] = acc; }
    double t5 = -1, t25 = -1;
    for (size_t i = 0; i < n; ++i) {
        const double db = 10 * std::log10(sch[i] / sch[0] + 1e-30);
        if (t5 < 0 && db <= -5) t5 = double(i) / SR;
        if (t25 < 0 && db <= -25) { t25 = double(i) / SR; break; }
    }
    r.rt60 = t5 >= 0 && t25 > t5 ? 3 * (t25 - t5) : -1;
    // echo density (Abel and Huang's normalised echo density), mean over 20 ms windows from 50 to 250 ms
    double ned = 0; int nw = 0;
    const size_t W = size_t(SR * 0.02);
    for (size_t c = size_t(SR * 0.05); c + W < size_t(SR * 0.25); c += W / 2, ++nw) {
        double s2 = 0;
        for (size_t i = c; i < c + W; ++i) s2 += m[i] * m[i];
        const double sd = std::sqrt(s2 / double(W));
        int out = 0;
        for (size_t i = c; i < c + W; ++i) out += std::fabs(m[i]) > sd;
        ned += double(out) / double(W) / 0.3173;
    }
    r.ned = nw ? ned / nw : 0;
    // modal smoothness: the tail's spectral flatness (200 to 700 ms, 150 Hz to 8 kHz) against its own 1/3-octave
    // smoothed spectrum, so the damping's slope does not count; a noise-like tail is about 0.56, ringing modes less
    const size_t N = 16384, a = size_t(SR * 0.2);
    std::vector<std::complex<double>> b(N);
    for (size_t i = 0; i < N; ++i) { const double w = 0.5 - 0.5 * std::cos(2 * M_PI * double(i) / double(N)); b[i] = (a + i < n ? m[a + i] : 0) * w; }
    meas::fft(b);
    std::vector<double> pw(N / 2);
    for (size_t i = 0; i < N / 2; ++i) pw[i] = std::norm(b[i]);
    const size_t lo = size_t(150 * N / SR), hi = size_t(8000 * N / SR);
    double lg = 0, ar = 0; int cnt = 0;
    for (size_t i = lo; i < hi; ++i) {
        const size_t h = std::max<size_t>(2, size_t(double(i) * 0.115));
        double s2 = 0; int c2 = 0;
        for (size_t j = i - h; j <= i + h; ++j) { s2 += pw[j]; ++c2; }
        const double rel = pw[i] / (s2 / c2 + 1e-30);
        lg += std::log(rel + 1e-30); ar += rel; ++cnt;
    }
    r.flat = cnt ? std::exp(lg / cnt) / (ar / cnt) : 0;
    // CPU on noise
    uint32_t sd = 1;
    for (size_t i = 0; i < n; ++i) { sd = sd * 1664525u + 1013904223u; inL[i] = float(int32_t(sd)) / 2.2e9f; inR[i] = inL[i]; }
    const auto t0 = std::chrono::steady_clock::now();
    for (size_t i = 0; i < n; i += BLOCK) fx.process(&inL[i], &inR[i], &oL[i], &oR[i], int(std::min<size_t>(BLOCK, n - i)));
    r.cpu = std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count() / 4.0;
    return r;
}
} // namespace

int main(int argc, char** argv) {
    const std::string ui = argc > 1 ? argv[1] : "ui";
    const double maxSecs = argc > 2 ? std::atof(argv[2]) : 60;
    Studio st;
    const std::string lib = readFile(ui + "/samples.json"), wav = readFile(ui + "/samples.wav");
    const std::string tj = readFile(ui + "/tables.json"), tw = readFile(ui + "/tables.wav");
    st.loadLibrary(lib, reinterpret_cast<const uint8_t*>(wav.data()), wav.size());
    st.loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
    st.prepare(SR, BLOCK);
    std::vector<std::string> files;
    DIR* d = opendir((ui + "/songs").c_str());
    for (dirent* en; d && (en = readdir(d));) { std::string n = en->d_name; if (n.size() > 5 && n.substr(n.size() - 5) == ".json" && n != "index.json" && n != "init.json") files.push_back(n); }
    if (d) closedir(d);
    std::sort(files.begin(), files.end());
    std::printf("%-18s %7s %7s %7s %7s  %-27s %-27s %6s\n", "song", "LUFS-I", "ST-max", "peak", "dBTP", "kick/bass sub: overlap dip", "voice/pad pres: overlap dip", "CPU%");
    double lmin = 1e9, lmax = -1e9;
    for (const auto& f : files) { // (seconds 0: the reverbs only)
        if (maxSecs <= 0) break;
        const SongResult r = measureSong(st, ui + "/songs/" + f, maxSecs);
        char kb[32] = "-", vp[32] = "-";
        if (r.kickBass >= 0) std::snprintf(kb, sizeof kb, "%5.1f%% %+5.1f dB", r.kickBass * 100, r.kbDip);
        if (r.voicePad >= 0) std::snprintf(vp, sizeof vp, "%5.1f%% %+5.1f dB", r.voicePad * 100, r.vpDip);
        std::printf("%-18s %7.1f %7.1f %7.2f %7.2f  %-27s %-27s %6.2f\n", r.name.c_str(), r.lufs, r.stMax, r.peakDb, r.tpDb, kb, vp, r.cpu * 100);
        lmin = std::min(lmin, r.lufs); lmax = std::max(lmax, r.lufs);
    }
    std::printf("loudness spread across songs: %.1f LU (%.1f .. %.1f)\n\n", lmax - lmin, lmin, lmax);
    struct V { const char* name; int type; float p[4]; };
    const V verbs[] = { { "HALL", FX_HALL, { 60, 20, 50, 80 } }, { "HALL big", FX_HALL, { 90, 10, 30, 100 } }, { "PLATE", FX_PLATE, { 50, 40, 20, 80 } },
                        { "ROOM", FX_ROOM, { 40, 50, 50, 70 } }, { "GATED", FX_GATED, { 50, 60, 40, 80 } }, { "SHIMMER", FX_SHIMMER, { 70, 50, 40, 90 } },
                        { "ECHO", FX_ECHO, { 40, 50, 60, 30 } }, { "TAPE ECHO", FX_TAPE, { 40, 50, 50, 50 } } };
    std::printf("%-10s %7s %9s %9s %9s %7s\n", "reverb", "RT60 s", "energy dB", "density", "flatness", "CPU%");
    for (const auto& v : verbs) {
        const VerbResult r = measureVerb(v.type, v.p);
        std::printf("%-10s %7.2f %9.1f %9.2f %9.3f %7.3f\n", v.name, r.rt60, r.energyDb, r.ned, r.flat, r.cpu * 100);
    }
    return 0;
}
