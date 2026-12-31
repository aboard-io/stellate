// The sung voice (VOICE, the formant choir), measured as a singer would be: as loud as a saw at the same level (one
// singer and four), a legato phrase without holes or clicks at the joins, the vowel landing on the beat, and a
// detached phrase on a POLY track. Writes s88_voice_*.wav; with S88_WHISPER set to a command, they are transcribed.
#include "../src/stellate88/Studio.h"
#include "../tools/preset_names.h"
#include "Formants.h"
#include "Loudness.h"
#include "../src/stellate88/Tract.h"
#include "../src/stellate88/Tube.h"
#include "../src/stellate88/Speech.h"
#include <chrono>
#include "Pitch.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <fstream>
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
constexpr double SR = 48000;
constexpr int BLOCK = 256;

void writeWav(const std::string& path, const std::vector<float>& mono) {
    std::ofstream f(path, std::ios::binary);
    auto u32 = [&](uint32_t v) { f.write(reinterpret_cast<const char*>(&v), 4); };
    auto u16 = [&](uint16_t v) { f.write(reinterpret_cast<const char*>(&v), 2); };
    const uint32_t bytes = uint32_t(mono.size() * 2);
    f.write("RIFF", 4); u32(36 + bytes); f.write("WAVEfmt ", 8); u32(16); u16(1); u16(1); u32(uint32_t(SR)); u32(uint32_t(SR) * 2); u16(2); u16(16);
    f.write("data", 4); u32(bytes);
    for (float x : mono) u16(uint16_t(int16_t(std::lround(std::clamp(x, -1.f, 1.f) * 32767))));
}
double rms(const std::vector<float>& x, size_t a, size_t b) {
    b = std::min(b, x.size());
    double s = 0;
    for (size_t i = a; i < b; ++i) s += double(x[i]) * x[i];
    return b > a ? std::sqrt(s / double(b - a)) : 0;
}
double db(double x) { return 20 * std::log10(std::max(1e-12, x)); }

struct Rig {
    Studio studio;
    std::vector<float> L = std::vector<float>(BLOCK), R = std::vector<float>(BLOCK);
    Rig() { studio.prepare(SR, BLOCK); }
    Engine& e() { return studio.engine(); }
    // a one-track song: the patch, the mode, the lyric, a pattern's notes (JSON), the tempo
    void song(const std::string& patch, int mode, const std::string& lyric, const std::string& notes = "[]", int len = 16, double bpm = 120, const std::string& mix = "") {
        const std::string s = "{\"v\":5,\"name\":\"V\",\"bpm\":" + std::to_string(bpm) + ",\"key\":0,\"scale\":\"MAJOR\",\"master\":80,\"tracks\":[{\"name\":\"V\",\"mode\":" +
                              std::to_string(mode) + ",\"level\":100,\"pan\":0,\"lyric\":\"" + lyric + "\",\"patch\":" + patch +
                              ",\"patterns\":[{\"name\":\"A\",\"len\":" + std::to_string(len) + ",\"notes\":" + notes + "}]}],\"buses\":[],\"machine\":{\"dac\":\"CLEAN\"}" + (mix.empty() ? "" : ",\"mix\":" + mix) + "}"; // (the voice measured, not the converter: s88dac)
        if (!studio.setSong(s)) std::printf("bad song: %s\n", s.c_str());
        studio.command({ Command::Stop });
        studio.command({ Command::AllOff });
        block();
    }
    void block() { e().process(L.data(), R.data(), nullptr, BLOCK); studio.idle(); }
    std::vector<char> kinds; // per block run: the kind of the sound the first singer is on (V vowel, S semivowel, N nasal ...)
    std::vector<float> run(double secs) {
        std::vector<float> out;
        for (int b = 0; b < int(secs * SR / BLOCK); ++b) {
            block();
            for (int i = 0; i < BLOCK; ++i) out.push_back((L[size_t(i)] + R[size_t(i)]) * 0.5f);
            const Status st = e().status();
            Seg g;
            kinds.push_back(st.speechK[0] && phoneme(std::string(st.speechK, strnlen(st.speechK, sizeof st.speechK)), g) ? g.kind : 'P');
        }
        return out;
    }
    std::vector<float> hold(int note, double secs) { // a note held, by hand
        e().noteOn(0, note, 100);
        auto x = run(secs);
        e().noteOff(0, note);
        auto y = run(0.6);
        x.insert(x.end(), y.begin(), y.end());
        return x;
    }
};
std::string patchOf(const std::string& op, const std::string& more = "") {
    return "{\"name\":\"P\",\"algo\":11,\"filter\":0,\"level\":90,\"glide\":40,\"speech\":{\"rate\":100,\"size\":100,\"vib\":20,\"glide\":35}" + more + ",\"ops\":[" + op + "]}";
}
const char* ENV = "\"env\":{\"a\":5,\"d\":400,\"s\":100,\"r\":120}";
// a VOICE operator with more of the singing voice's settings (spec section 21), e.g. "\"overshoot\":80"
// (a key in more wins: the defaults leave it out, as the JSON reader takes a key's first value)
std::string voiceOpX(int choir, const std::string& more, int type = 1) {
    const auto has = [&](const char* k) { return more.find(std::string("\"") + k + "\":") != std::string::npos; };
    return "{\"type\":\"VOICE\",\"level\":100,\"choir\":" + std::to_string(choir) + (has("harmony") ? "" : ",\"harmony\":0") + ",\"voiceType\":" + std::to_string(type) + "," + ENV + (more.empty() ? "" : "," + more) + "}";
}
std::string patchVib(const std::string& op, int vib, int glide = 0) {
    return "{\"name\":\"P\",\"algo\":11,\"filter\":0,\"level\":90,\"glide\":" + std::to_string(glide) + ",\"speech\":{\"rate\":100,\"size\":100,\"vib\":" + std::to_string(vib) + ",\"glide\":35},\"ops\":[" + op + "]}";
}
// energy in a band (two one-pole high-passes then two low-passes), dB
double bandDb(const std::vector<float>& x, size_t a, size_t b, double lo, double hi) {
    const float kh = float(std::exp(-2 * PI * lo / SR)), kl = float(1 - std::exp(-2 * PI * hi / SR));
    float h1 = 0, h1x = 0, h2 = 0, h2x = 0, l1 = 0, l2 = 0;
    double e = 0;
    for (size_t i = 0; i < b && i < x.size(); ++i) {
        float y = x[i];
        h1 = kh * (h1 + y - h1x); h1x = y; y = h1;
        h2 = kh * (h2 + y - h2x); h2x = y; y = h2;
        l1 += (y - l1) * kl; l2 += (l1 - l2) * kl;
        if (i >= a) e += double(l2) * l2;
    }
    return 10 * std::log10(e / double(b - a) + 1e-30);
}
// the power in a band (Hann-windowed FFTs of 4096, averaged), dB
double specDb(const std::vector<float>& x, size_t a, size_t b, double lo, double hi) {
    const size_t N = 4096;
    double e = 0;
    int frames = 0;
    for (size_t s0 = a; s0 + N <= b && s0 + N <= x.size(); s0 += N / 2, ++frames) {
        std::vector<std::complex<double>> X(N);
        for (size_t i = 0; i < N; ++i) X[i] = x[s0 + i] * (0.5 - 0.5 * std::cos(2 * PI * double(i) / double(N)));
        meas::fft(X);
        for (size_t k = size_t(lo / SR * N); k <= size_t(hi / SR * N) && k < N / 2; ++k) e += std::norm(X[k]);
    }
    return 10 * std::log10(e / std::max(1, frames) + 1e-30);
}
std::string voiceOp(int choir) { return "{\"type\":\"VOICE\",\"engine\":0,\"level\":100,\"choir\":" + std::to_string(choir) + ",\"harmony\":0,\"voiceType\":1," + ENV + "}"; }
} // namespace

int main() {
    Rig rig;
    std::vector<std::string> wavs;

    // ---------------------------------------------------------------- loudness: a voice is as loud as a saw
    {
        rig.song(patchOf(std::string("{\"type\":\"OSC\",\"wave\":2,\"level\":100,") + ENV + "}"), 0, "");
        const auto saw = rig.hold(57, 1.5);
        const double rs = rms(saw, size_t(0.3 * SR), size_t(1.4 * SR));
        if (std::getenv("S88_VOWELS")) for (const char* vw : { "ah", "ee", "oo", "eh", "oh", "mm", "la" }) {
            rig.song(patchOf(voiceOp(1)), 0, vw);
            const auto v = rig.hold(57, 1.5);
            std::printf("     %s: %+.1f dB\n", vw, db(rms(v, size_t(0.3 * SR), size_t(1.4 * SR)) / rs));
        }
        static const char* const ENG[3] = { "KLATT", "TUBE", "FOF" };
        for (int e = 0; e < 3; ++e) for (int n : { 1, 4 }) {
            rig.song(patchOf(voiceOpX(n, "\"engine\":" + std::to_string(e))), 0, "ah");
            const auto v = rig.hold(57, 1.5);
            const double rv = rms(v, size_t(0.3 * SR), size_t(1.4 * SR));
            double pk = 0;
            for (float x : v) pk = std::max(pk, double(std::fabs(x)));
            char b[220];
            std::snprintf(b, sizeof b, "loudness: VOICE %s (%d singer%s) at level 100 is %+.1f dB against an OSC saw at level 100 (within 2 dB; peak %.2f)", ENG[e], n, n > 1 ? "s" : "", db(rv / rs), pk);
            check(std::fabs(db(rv / rs)) < 2 && pk < 1, b);
            if (std::getenv("S88_VOWELS")) for (int note : { 40, 52, 64, 76 }) for (const char* vw : { "ee", "oo", "mm" }) {
                rig.song(patchOf(voiceOpX(n, "\"engine\":" + std::to_string(e))), 0, vw);
                const auto w = rig.hold(note, 1.5);
                std::printf("     %s %d %s: %+.1f dB\n", ENG[e], note, vw, db(rms(w, size_t(0.3 * SR), size_t(1.4 * SR)) / rs));
            }
        }
    }

    // ---------------------------------------------------------------- a phrase, legato on MONO and detached on POLY
    const std::string lyric = "listen to the rhythm of the river in the night";
    const int nw = 10;
    const int melody[nw] = { 60, 62, 64, 65, 67, 65, 64, 62, 64, 60 };
    for (int pass = 0; pass < 4; ++pass) {
        const bool legato = pass % 2 == 0;
        const int singers = pass < 2 ? 1 : 4;
        // two steps a word at 100 bpm (300 ms); legato: the notes join; detached: one step on, one off
        std::string notes = "[";
        for (int w = 0; w < nw; ++w) {
            char b[96];
            std::snprintf(b, sizeof b, "%s{\"s\":%d,\"n\":%d,\"l\":%d,\"v\":100}", w ? "," : "", 2 + w * 2, melody[w], legato ? 2 : 1);
            notes += b;
        }
        notes += "]";
        rig.song(patchOf(voiceOp(singers)), legato ? 1 : 0, lyric, notes, 32, 100);
        rig.studio.command({ Command::Play });
        rig.kinds.clear();
        const double s16 = 60.0 / 100 / 4;
        auto x = rig.run(s16 * 25);
        rig.studio.command({ Command::Stop });
        auto tail = rig.run(0.5);
        x.insert(x.end(), tail.begin(), tail.end());
        const std::string name = std::string("s88_voice_") + (legato ? "legato" : "detached") + "_" + std::to_string(singers) + ".wav";
        writeWav(name, x);
        wavs.push_back(name);
        // 10 ms frames over the phrase, from the first beat to the last note's end
        const size_t a = size_t(2 * s16 * SR), b = size_t((2 + nw * 2) * s16 * SR);
        std::vector<double> fr;
        for (size_t i = a; i + 480 <= b; i += 480) fr.push_back(rms(x, i, i + 480));
        double mean = 0;
        for (double v : fr) mean += v * v;
        mean = std::sqrt(mean / double(fr.size()));
        // a dip counts where the singer is on a voiced sound (a vowel, a glide, a semivowel); a consonant that closes or
        // narrows the tract (a stop, a fricative, a nasal) may be quiet
        int run = 0, longest = 0, dips = 0, consonant = 0;
        auto kindAt = [&](size_t i) { const size_t blk = (a + i * 480 + 240) / BLOCK; return blk < rig.kinds.size() ? rig.kinds[blk] : 'P'; };
        for (size_t i = 0; i < fr.size(); ++i) {
            const char k = kindAt(i);
            bool voiced = true; // (and not within 20 ms of a consonant: the tract on its way there, the other singers a little behind)
            for (size_t j = i >= 2 ? i - 2 : 0; j <= i + 2 && j < fr.size(); ++j) { const char q = kindAt(j); voiced = voiced && (q == 'V' || q == 'G' || q == 'S'); }
            if (db(fr[i] / mean) < -12) { if (!voiced) { ++consonant; run = 0; continue; } ++dips; ++run; longest = std::max(longest, run); } else run = 0;
            if (std::getenv("S88_DIPS") && db(fr[i] / mean) < -12) std::printf("     dip %zu ms (word %d) on %c\n", i * 10, int(i * 10 / 300), k);
        }
        // clicks: the largest second difference near each join, against the phrase's own 99th percentile
        std::vector<double> d2;
        for (size_t i = a + 2; i < b; ++i) d2.push_back(std::fabs(double(x[i]) - 2 * x[i - 1] + x[i - 2]));
        std::vector<double> sorted = d2;
        std::nth_element(sorted.begin(), sorted.begin() + long(sorted.size() * 99 / 100), sorted.end());
        const double p99 = sorted[sorted.size() * 99 / 100];
        double worst = 0;
        for (int w = 1; w < nw; ++w) {
            const size_t j = size_t((2 + w * 2) * s16 * SR) - a;
            for (size_t i = j > 300 ? j - 300 : 0; i < j + 300 && i < d2.size(); ++i) worst = std::max(worst, d2[i] / p99);
        }
        std::printf("     %s, %d singer(s): %d of %zu frames on voiced sounds under -12 dB of the phrase (longest %d ms), %d on consonants; worst join %.2fx the 99th percentile of the 2nd difference\n",
                    legato ? "legato MONO" : "detached POLY", singers, dips, fr.size(), longest * 10, consonant, worst);
        // (after rev B, the voice card's slop leaves the 4-singer choir a 20 ms dip at most at a join: a hole is longer than that)
        if (legato) check(longest <= 2, "legato phrase (" + std::to_string(singers) + "): no hole under -12 dB of the phrase's mean longer than 20 ms but on a consonant");
        check(worst < 3, std::string(legato ? "legato" : "detached") + " phrase (" + std::to_string(singers) + "): no click at the word joins");
        double pk = 0;
        bool finite = true;
        for (float v : x) { pk = std::max(pk, double(std::fabs(v))); finite = finite && std::isfinite(v); }
        check(finite && pk < 1 && pk > 0.05, "the phrase sounds, finite, under full scale");
    }

    // ---------------------------------------------------------------- the vowel lands on the beat
    {
        // "sing" sung on a beat: the S before it, the vowel's onset within 25 ms of the beat
        rig.song(patchOf(voiceOp(1)), 1, "sing", "[{\"s\":4,\"n\":60,\"l\":4,\"v\":100}]", 16, 120);
        rig.studio.command({ Command::Play });
        auto x = rig.run(1.2);
        rig.studio.command({ Command::Stop });
        const double beat = 4 * 0.125;
        // voicing: energy below 1 kHz (a one-pole low-pass), 5 ms frames
        std::vector<float> lp(x.size());
        float z = 0;
        for (size_t i = 0; i < x.size(); ++i) { z += (x[i] - z) * 0.12f; lp[i] = z; }
        double peak = 0;
        for (size_t i = 0; i + 240 < lp.size(); i += 240) peak = std::max(peak, rms(lp, i, i + 240));
        double onset = -1;
        for (size_t i = 0; i + 240 < lp.size(); i += 240) if (rms(lp, i, i + 240) > peak * 0.3) { onset = double(i) / SR; break; }
        double sStart = -1; // the S: high-passed energy before the vowel
        for (size_t i = 1; i + 240 < x.size(); i += 240) { double e = 0; for (size_t k = i; k < i + 240; ++k) e += std::fabs(x[k] - x[k - 1]); if (e / 240 > 0.004) { sStart = double(i) / SR; break; } }
        std::printf("     \"sing\" on the beat at %.3f s: the S from %.3f s, the vowel from %.3f s\n", beat, sStart, onset);
        check(onset > 0 && std::fabs(onset - beat) < 0.03 && sStart >= 0 && sStart < beat - 0.02, "a leading consonant comes before the beat, the vowel on it");
    }

    // ---------------------------------------------------------------- the singing physics (spec 21.2): the pitch a singer sings
    {
        // OVERSHOOT: a legato major third up; the pitch overshoots its target and settles (a second-order system)
        const std::string calm = "\"vibReg\":100,\"scoop\":0,\"spread\":0";
        double peak[2] = {};
        for (int k = 0; k < 2; ++k) {
            const int os = k ? 80 : 0;
            rig.song(patchVib(voiceOpX(1, calm + ",\"overshoot\":" + std::to_string(os)), 0), 1, "ah", "[{\"s\":0,\"n\":57,\"l\":8,\"v\":100},{\"s\":8,\"n\":61,\"l\":8,\"v\":100}]", 16, 120);
            rig.studio.command({ Command::Play });
            auto x = rig.run(2.0);
            rig.studio.command({ Command::Stop });
            const auto fr = pitch::track(x, SR);
            const double hz2 = 440 * std::pow(2.0, (61 - 69) / 12.0);
            double pk = -1e9;
            for (const auto& f : fr) if (f.hz > 0 && f.t > 1.0 && f.t < 1.5) pk = std::max(pk, pitch::cents(f.hz, hz2));
            peak[k] = pk;
        }
        char b[200];
        std::snprintf(b, sizeof b, "OVERSHOOT: a legato third up peaks %+.0f cents over the note at 80, %+.0f at 0", peak[1], peak[0]);
        check(peak[1] > 25 && peak[0] < 8 && peak[0] > -30, b);
    }
    {
        // SCOOP: a fresh note starts off its pitch and settles into it (from either side: the singers measured scoop from
        // above more often than below, 56 cents either way, docs/VOICE-MEASURED.md)
        rig.song(patchVib(voiceOpX(1, "\"vibReg\":100,\"spread\":0,\"scoop\":80,\"overshoot\":0"), 0), 1, "ah", "[{\"s\":4,\"n\":57,\"l\":8,\"v\":100}]", 16, 120);
        rig.studio.command({ Command::Play });
        auto x = rig.run(1.5);
        rig.studio.command({ Command::Stop });
        const auto fr = pitch::track(x, SR);
        const double hz = 440 * std::pow(2.0, (57 - 69) / 12.0);
        double first = 0, late = 0;
        int nlate = 0;
        double t0 = -1;
        for (const auto& f : fr) {
            if (f.hz <= 0) continue;
            if (t0 < 0) t0 = f.t;
            if (f.t < t0 + 0.05 && std::fabs(pitch::cents(f.hz, hz)) > std::fabs(first)) first = pitch::cents(f.hz, hz);
            if (f.t > t0 + 0.4 && f.t < t0 + 0.8) { late += pitch::cents(f.hz, hz); ++nlate; }
        }
        late /= std::max(1, nlate);
        char b[200];
        std::snprintf(b, sizeof b, "SCOOP: the note starts %+.0f cents from its pitch and settles at %+.1f", first, late);
        check(std::fabs(first) > 60 && std::fabs(late) < 10, b);
    }
    {
        // F1 tuning: a soprano's EE at C6 has its first formant opened above the pitch; at C4 it is where the vowel has it
        double f1[2] = {}, f0[2] = {};
        const int notes[2] = { 60, 84 };
        for (int k = 0; k < 2; ++k) {
            rig.song(patchVib(voiceOpX(1, "\"vibReg\":100,\"spread\":0,\"scoop\":0", VT_SOPRANO), 0), 0, "ee");
            rig.e().noteOn(0, notes[k], 100);
            rig.run(0.6);
            f1[k] = rig.e().status().speechF1;
            f0[k] = 440 * std::pow(2.0, (notes[k] - 69) / 12.0);
            rig.e().noteOff(0, notes[k]);
            rig.run(0.4);
        }
        char b[220];
        std::snprintf(b, sizeof b, "F1 tuning: a soprano's EE at C6 (%.0f Hz) has F1 at %.0f Hz (at least 1.05 f0); at C4 at %.0f Hz (the vowel's)", f0[1], f1[1], f1[0]);
        check(f1[1] >= 1.05 * f0[1] && f1[0] < 450, b);
    }
    {
        // THE THROAT (14.4): the status carries the tract as it sings, for the screen's drawing. EE closes the front of
        // the mouth (the tongue up to the palate) and opens the throat; AH the other way round; an M shuts the lips
        // and opens the nose. Whichever engine sings (KLATT here: the tube's shape is the frame's all the same)
        auto shape = [&](const char* word, double at) {
            rig.song(patchVib(voiceOpX(1, "\"vibReg\":100,\"spread\":0,\"scoop\":0"), 0), 0, word);
            rig.e().noteOn(0, 57, 100);
            rig.run(at);
            const auto& st = rig.e().status();
            std::vector<double> a(st.speechArea, st.speechArea + 44);
            a.push_back(st.speechVelum);
            rig.e().noteOff(0, 57);
            rig.run(0.4);
            return a;
        };
        const auto ee = shape("ee", 0.6), ah = shape("ah", 0.6), mm = shape("mmm", 0.35);
        double eeFront = 0, ahFront = 0, eeBack = 0, ahBack = 0;
        for (int j = 30; j < 40; ++j) eeFront += ee[size_t(j)], ahFront += ah[size_t(j)];
        for (int j = 6; j < 16; ++j) eeBack += ee[size_t(j)], ahBack += ah[size_t(j)];
        char b[260];
        std::snprintf(b, sizeof b, "THE THROAT: EE's mouth narrower than AH's (%.1f, %.1f cm2) and its throat wider (%.1f, %.1f); an M's lips shut (%.2f) and nose open (%.2f)",
                      eeFront, ahFront, eeBack, ahBack, std::min(mm[42], mm[43]), mm[44]);
        check(eeFront < ahFront * 0.7 && eeBack > ahBack * 1.2 && std::min(mm[42], mm[43]) < 0.3 && mm[44] > 0.2, b);
    }
    {
        // EFFORT: loud rings (the highs up against the lows), soft is breathy and dark, and quieter
        double tilt[2] = {}, lev[2] = {};
        for (int k = 0; k < 2; ++k) {
            rig.song(patchVib(voiceOpX(1, std::string("\"engine\":0,\"vibReg\":100,\"spread\":0,\"effort\":") + (k ? "95" : "5")), 0), 0, "ah");
            const auto x = rig.hold(57, 1.2);
            const size_t a = size_t(0.4 * SR), b = size_t(1.1 * SR);
            tilt[k] = specDb(x, a, b, 2000, 5000) - specDb(x, a, b, 100, 1000);
            lev[k] = db(rms(x, a, b));
        }
        char b[220];
        std::snprintf(b, sizeof b, "EFFORT: 2-5 kHz against 0.1-1 kHz is %+.1f dB loud, %+.1f dB soft; loud is %+.1f dB louder", tilt[1], tilt[0], lev[1] - lev[0]);
        // (pass two: brighter with level as the singers are, 0..6 dB of 2-5 kHz per 10 dB of level, VOICE-MEASURED
        // section 7, 5; the engine was 6..14 and the test asked over 8 dB in 15: now at least 1 a 10 dB, at most 6)
        const double per10 = (tilt[1] - tilt[0]) / std::max(1.0, lev[1] - lev[0]) * 10;
        check(per10 >= 1 && per10 <= 6 && lev[1] - lev[0] > 3, b);
    }
    {
        // a VOICE in a modulator's socket (STACK: only D is heard) still sings: a singer is no FM modulator
        Rig r2;
        const std::string pt = "{\"name\":\"P\",\"algo\":0,\"filter\":0,\"level\":90,\"ops\":[" + voiceOpX(1, "") + ",{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}]}";
        r2.song(pt, 1, "", "[{\"s\":0,\"n\":55,\"l\":8,\"v\":110}]", 16, 120);
        r2.studio.command({ Command::Play });
        const auto x = r2.run(1.0);
        double pk = 0;
        for (float v : x) pk = std::max(pk, double(std::fabs(v)));
        char b[160];
        std::snprintf(b, sizeof b, "a VOICE in operator A of STACK (only D heard) still sings: peak %.3f", pk);
        check(pk > 0.02, b);
    }
    {
        // determinism: the same phrase twice, sample for sample; and no click in a held note with everything moving
        auto phrase = [&]() {
            Rig r2;
            r2.song(patchVib(voiceOpX(4, "\"growl\":30,\"overshoot\":70,\"scoop\":40,\"vibDelay\":100", 2), 60, 40), 1, "kyrie eleison", "[{\"s\":0,\"n\":64,\"l\":4,\"v\":110},{\"s\":4,\"n\":67,\"l\":4,\"v\":90},{\"s\":8,\"n\":72,\"l\":8,\"v\":120}]", 16, 110);
            r2.studio.command({ Command::Play });
            return r2.run(2.5);
        };
        const auto a = phrase(), b = phrase();
        check(a == b, "determinism: a phrase sung twice is the same sample for sample");
        std::vector<double> d2;
        for (size_t i = size_t(1.4 * SR); i < size_t(2.3 * SR) && i < a.size(); ++i) d2.push_back(std::fabs(double(a[i]) - 2 * a[i - 1] + a[i - 2]));
        std::vector<double> srt = d2;
        std::sort(srt.begin(), srt.end());
        const double p999 = srt[srt.size() * 999 / 1000], mx = srt.back();
        char m[200];
        std::snprintf(m, sizeof m, "no click in a held note (vibrato, growl, pitch-synchronous source): the largest 2nd difference is %.2fx the 99.9th percentile", mx / p999);
        check(mx / p999 < 2.5, m);
    }

    // ---------------------------------------------------------------- the tracts (spec 21.3): KLATT, TUBE, FOF
    {
        // the formants each engine sings, against the phoneme table's (17.5 cm): a held vowel at C2 (65 Hz, the
        // harmonics close enough to find the envelope's peaks), tenor's tract, no vibrato
        static const char* const ENG[3] = { "KLATT", "TUBE", "FOF" };
        struct V { const char* word; const char* ph; };
        const V vowels[] = { { "ee", "IY" }, { "ih", "IH" }, { "eh", "EH" }, { "ah", "AA" }, { "all", "AO" }, { "oo", "UW" }, { "up", "AH" } };
        for (int e = 0; e < 3; ++e) {
            double sum = 0, worst = 0;
            int nf = 0;
            std::string line;
            for (const V& v : vowels) {
                Seg g;
                phoneme(v.ph, g);
                rig.song(patchVib(voiceOpX(1, "\"engine\":" + std::to_string(e) + ",\"len\":17.5,\"vibReg\":100,\"scoop\":0,\"spread\":0,\"singRing\":0"), 0), 0, v.word);
                const auto x = rig.hold(36, 1.6);
                const double f0 = 440 * std::pow(2.0, (36 - 69) / 12.0);
                const auto fm = fmeas::formants(x, size_t(0.5 * SR), 32768, f0, SR, 4000, 9);
                // the measured peak nearest each target
                const double tg[2] = { g.f1, g.f2 };
                char b[80];
                std::snprintf(b, sizeof b, " %s", v.ph);
                line += b;
                for (int k = 0; k < 2; ++k) {
                    double best = 1e9;
                    for (double f : fm) if (std::fabs(f / tg[k] - 1) < std::fabs(best / tg[k] - 1)) best = f;
                    const double err = std::fabs(best / tg[k] - 1);
                    sum += err; worst = std::max(worst, err); ++nf;
                    std::snprintf(b, sizeof b, " %.0f/%.0f", best, tg[k]);
                    line += b;
                }
                if (std::getenv("S88_FORMANTS")) { line += " ["; for (double f : fm) line += " " + std::to_string(int(f)); line += " ]"; }
            }
            char b[300];
            std::snprintf(b, sizeof b, "%s's F1 and F2 against the table's: mean %.1f%%, worst %.1f%%", ENG[e], 100 * sum / nf, 100 * worst);
            std::printf("    %s\n", line.c_str());
            check(sum / nf < 0.08 && worst < 0.2, b);
        }
    }
    {
        // TUBE's lanes: the scalar reference (L4) and the SIMD lanes give the same samples, bit for bit
#if S88_SIMD
        tube::Core<L4> a;
        tube::Core<simd::f4> b;
        a.prepare(SR); b.prepare(SR);
        float area[tube::NS];
        uint32_t r = 7;
        bool same = true;
        for (int blk = 0; blk < 400 && same; ++blk) {
            for (int i = 0; i < 4; ++i) {
                tract::areaFromQ(float(i) - 1.5f + 0.002f * blk, 0.8f * std::sin(0.01f * blk + i), area);
                if (blk > 200 && i == 2) for (int j = 30; j < 40; ++j) area[j] = 0.05f; // (a fricative)
                const float len = 14.5f + float(i) * 1.3f, vel = i == 1 ? 0.4f : 0.f, abd = i == 3 ? 0.25f : 0.02f;
                a.shape(i, area, len, vel, abd, true);
                b.shape(i, area, len, vel, abd, true);
            }
            for (int n = 0; n < 16; ++n) {
                float src[4], flow[4], asp[4], fric[4], nz[4], oa[4], ob[4];
                for (int i = 0; i < 4; ++i) {
                    r = r * 1664525u + 1013904223u;
                    src[i] = float(int32_t(r)) / 2147483648.f * ((n + blk) % 9 == 0 ? 1.f : 0.05f);
                    flow[i] = 0.5f + 0.5f * std::sin(0.1f * float(n + 16 * blk + i));
                    asp[i] = 0.01f * src[i]; fric[i] = 1; nz[i] = src[i];
                }
                a.run(src, flow, asp, fric, nz, oa);
                b.run(src, flow, asp, fric, nz, ob);
                for (int i = 0; i < 4; ++i) same = same && std::memcmp(&oa[i], &ob[i], sizeof(float)) == 0;
            }
        }
        check(same, "TUBE: the SIMD lanes and the scalar reference give the same samples, bit for bit (four tracts, a nose, a fricative)");
#endif
    }
    {
        // the vowel square: at full pull, an AH sung at the square's front-close corner comes out an EE (F2 up)
        double f2[2] = {};
        for (int k = 0; k < 2; ++k) {
            float x, y;
            tract::qToSquare(-4.2f, 0.f, x, y); // (IY's shape)
            rig.song(patchVib(voiceOpX(1, std::string("\"engine\":1,\"len\":17.5,\"vibReg\":100,\"scoop\":0,\"vsq\":") + (k ? "100" : "0") + ",\"pos\":" + std::to_string(x) + ",\"posY\":" + std::to_string(y)), 0), 0, "ah");
            const auto v = rig.hold(36, 1.4);
            const auto fm = fmeas::formants(v, size_t(0.5 * SR), 32768, 440 * std::pow(2.0, (36 - 69) / 12.0), SR, 4000);
            // (F2: the strongest peak over 900 Hz, above any F1 here; a ripple in the deep valley between an EE's F1 and F2
            // is a peak too, and at C2 a drifting pitch can split an EE's F1 in two, 123 and 253 Hz: "over the first peak"
            // took the second half of F1)
            const auto hh = fmeas::harmonics(v, size_t(0.5 * SR), 32768, 440 * std::pow(2.0, (36 - 69) / 12.0), SR, 4000);
            double best = -1e9;
            for (size_t q = 0; q < fm.size(); ++q) { if (fm[q] < 900) continue; const size_t hi = size_t(std::lround(fm[q] / (440 * std::pow(2.0, (36 - 69) / 12.0)))) - 1; if (hi < hh.size() && hh[hi] > best) { best = hh[hi]; f2[k] = fm[q]; } }
        }
        char b[200];
        std::snprintf(b, sizeof b, "the vowel square: AH pulled to EE's corner moves F2 from %.0f to %.0f Hz", f2[0], f2[1]);
        check(f2[0] < 1400 && f2[1] > 1800, b);
    }
    {
        // the CPU TUBE costs: eight voices of four singers each, a chord held (the worst the machine promises)
        rig.song(patchVib(voiceOpX(4, "\"engine\":1"), 30), 0, "ah");
        for (int k = 0; k < 8; ++k) rig.e().noteOn(0, 48 + k * 3, 100);
        rig.run(0.3);
        const auto t0 = std::chrono::steady_clock::now();
        rig.run(4.0);
        const double cpu = std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count() / 4.0;
        for (int k = 0; k < 8; ++k) rig.e().noteOff(0, 48 + k * 3);
        rig.run(0.5);
        char b[200];
        std::snprintf(b, sizeof b, "TUBE: 8 voices x 4 singers run at %.1f%% of a core (native)", cpu * 100);
        check(cpu < 0.6, b);
    }

    // ---------------------------------------------------------------- the choir director (spec 21.4)
    auto playSong = [&](const std::string& op, int vib, const std::string& notes, double secs, int mode = 0, int bpm = 120) {
        rig.song(patchVib(op, vib), mode, "ah", notes, 16, bpm);
        rig.studio.command({ Command::Play });
        std::vector<float> L, R;
        for (int b = 0; b < int(secs * SR / BLOCK); ++b) { rig.block(); L.insert(L.end(), rig.L.begin(), rig.L.end()); R.insert(R.end(), rig.R.begin(), rig.R.end()); }
        rig.studio.command({ Command::Stop });
        rig.run(0.4);
        return std::make_pair(L, R);
    };
    auto mono = [](const std::pair<std::vector<float>, std::vector<float>>& s) { std::vector<float> m(s.first.size()); for (size_t i = 0; i < m.size(); ++i) m[i] = 0.5f * (s.first[i] + s.second[i]); return m; };
    {
        // JUST: a C major triad (C4 E4 G4) held; the third's 4th harmonic and the root's 5th (1318 and 1308 Hz in equal
        // temperament) beat at about 10 Hz. Tuned just, the third comes down 13.7 cents and the beating goes
        // (each tuning played four times, its beating's power averaged: the drift, 3.5 cents SD a singer, moves one render's
        // beating either way, 2026-12-09)
        double beat[2] = {};
        for (int k = 0; k < 2; ++k) for (int rep = 0; rep < 4; ++rep) {
            const auto s = playSong(voiceOpX(3, std::string("\"harmony\":3,\"detune\":0,\"vibReg\":100,\"spread\":0,\"scatter\":0,\"blend\":100,\"scoop\":0,\"just\":") + (k ? "100" : "0")), 0,
                                    "[{\"s\":0,\"n\":60,\"l\":16,\"v\":100}]", 2.2);
            const auto x = mono(s);
            Bp bp;
            bp.set(1313, 40, SR);
            float env = 0;
            std::vector<double> e;
            for (size_t i = 0; i < x.size(); ++i) { env += (std::fabs(bp.run(x[i])) - env) * 0.004f; if (i % 240 == 0 && i > size_t(0.8 * SR)) e.push_back(env); }
            double mean = 0;
            for (double v : e) mean += v / double(e.size());
            std::vector<std::complex<double>> X(512, 0.0);
            for (size_t i = 0; i < e.size() && i < 512; ++i) X[i] = (e[i] - mean) * (0.5 - 0.5 * std::cos(2 * PI * double(i) / double(std::min<size_t>(512, e.size()))));
            meas::fft(X);
            double p = 0;
            for (int b = int(6.0 / 200 * 512); b <= int(15.0 / 200 * 512); ++b) p += std::norm(X[size_t(b)]);
            beat[k] += p / (mean * mean * double(e.size())) / 4;
        }
        for (double& x : beat) x = 10 * std::log10(x + 1e-30);
        char b[200];
        std::snprintf(b, sizeof b, "JUST: a major triad's beating (6-15 Hz on the third's 4th harmonic) is %.1f dB in equal temperament, %.1f dB just", beat[0], beat[1]);
        // (3: averaged so, just takes 4 to 9 dB off, about 7, across six engine seeds; 6 was one render's draw)
        check(beat[0] - beat[1] > 3, b);
    }
    {
        // SCATTER: four singers come in apart (log-normal, about 30 ms at 50): the onset changes (a singer's own swell takes
        // about 200 ms, as measured, so four swells apart rise as one long one, its 10 % later and its top earlier)
        double rise[2] = {}, top[2] = {};
        for (int k = 0; k < 2; ++k) {
            const auto s = playSong(voiceOpX(4, std::string("\"scoop\":0,\"scatter\":") + (k ? "100" : "0")), 30, "[{\"s\":4,\"n\":57,\"l\":8,\"v\":100}]", 1.4);
            const auto x = mono(s);
            std::vector<double> e;
            for (size_t i = 0; i + 96 < x.size(); i += 96) e.push_back(rms(x, i, i + 96));
            const double pk = *std::max_element(e.begin(), e.end());
            int a = -1, z = -1;
            for (size_t i = 0; i < e.size(); ++i) { if (a < 0 && e[i] > 0.1 * pk) a = int(i); if (z < 0 && e[i] > 0.7 * pk) z = int(i); }
            rise[k] = (z - a) * 2.0;
            top[k] = z * 2.0;
        }
        char b[160];
        std::snprintf(b, sizeof b, "SCATTER: four singers' onset rises in %.0f ms scattered, %.0f ms together, its top %+.0f ms later", rise[1], rise[0], top[1] - top[0]);
        check(std::fabs(rise[1] - rise[0]) > 15 || std::fabs(top[1] - top[0]) > 15, b);
    }
    {
        // STAGE: the singers placed across the stereo (left and right alike at 0)
        double corr[2] = {};
        for (int k = 0; k < 2; ++k) {
            const auto s = playSong(voiceOpX(4, std::string("\"stage\":") + (k ? "100" : "0")), 30, "[{\"s\":0,\"n\":57,\"l\":8,\"v\":100}]", 1.2);
            double lr = 0, ll = 0, rr = 0;
            for (size_t i = size_t(0.3 * SR); i < s.first.size(); ++i) { lr += double(s.first[i]) * s.second[i]; ll += double(s.first[i]) * s.first[i]; rr += double(s.second[i]) * s.second[i]; }
            corr[k] = lr / std::sqrt(ll * rr + 1e-30);
        }
        char b[160];
        std::snprintf(b, sizeof b, "STAGE: left against right correlates %.2f at 100, %.2f at 0", corr[1], corr[0]);
        check(corr[0] > 0.999 && corr[1] < 0.95, b);
    }
    {
        // BREATH SYNC: a phrase after a rest starts with a breath in, before its beat (the vowel still lands on it)
        double pre[2] = {}, onset[2] = {};
        for (int k = 0; k < 2; ++k) {
            const auto s = playSong(voiceOpX(1, std::string("\"engine\":0,\"inhale\":") + (k ? "100" : "0")), 30, "[{\"s\":8,\"n\":57,\"l\":4,\"v\":100}]", 1.8);
            const auto x = mono(s);
            const double beat = 8 * 0.125;
            pre[k] = db(rms(x, size_t((beat - 0.3) * SR), size_t((beat - 0.08) * SR)));
            std::vector<float> lp(x.size());
            float z = 0;
            for (size_t i = 0; i < x.size(); ++i) { z += (x[i] - z) * 0.12f; lp[i] = z; }
            double pk = 0;
            for (size_t i = 0; i + 240 < lp.size(); i += 240) pk = std::max(pk, rms(lp, i, i + 240));
            for (size_t i = 0; i + 240 < lp.size(); i += 240) if (rms(lp, i, i + 240) > pk * 0.3) { onset[k] = double(i) / SR - beat; break; }
        }
        char b[220];
        std::snprintf(b, sizeof b, "BREATH SYNC: before the phrase %.0f dB with a breath, %.0f dB without; the vowel %+.0f ms from the beat", pre[1], pre[0], onset[1] * 1000);
        // (pass two: BREATH SYNC 0 is the STYLE's own breath, CLASSICAL's 22 at three quarters, -17 dB under 100's: 12
        // dB apart, not 20 as when 0 was none)
        check(pre[1] - pre[0] > 12 && std::fabs(onset[1]) < 0.04, b);
    }
    {
        // WHISTLE: F2 and F3 merged on the 8th harmonic (overtone singing): that harmonic stands over its neighbours
        double lift[2] = {};
        for (int k = 0; k < 2; ++k) {
            rig.song(patchVib(voiceOpX(1, std::string("\"engine\":0,\"vibReg\":100,\"wharm\":8,\"whistle\":") + (k ? "100" : "0")), 0), 0, "ah");
            const auto x = rig.hold(45, 1.4);
            const auto h = fmeas::harmonics(x, size_t(0.5 * SR), 32768, 110, SR, 2000);
            lift[k] = h[7] - 0.5 * (h[6] + h[8]);
        }
        char b[160];
        std::snprintf(b, sizeof b, "WHISTLE: the 8th harmonic stands %.1f dB over its neighbours (%.1f dB without)", lift[1], lift[0]);
        check(lift[1] > 10 && lift[1] > lift[0] + 6, b);
    }

    // ---------------------------------------------------------------- the demo choirs, rendered (for the ear, and whisper)
#ifdef S88_UI_DIR
    {
        auto readFile = [](const std::string& path) { std::ifstream f(path, std::ios::binary); std::stringstream s; s << f.rdbuf(); return s.str(); };
        const std::string ui = S88_UI_DIR;
        const std::string lj = readFile(ui + "/samples.json"), lw = readFile(ui + "/samples.wav");
        Studio st;
        st.loadLibrary(lj, reinterpret_cast<const uint8_t*>(lw.data()), lw.size());
        st.prepare(SR, BLOCK);
        for (const char* name : { "choir", "chant-beat" }) {
            if (!st.setSong(readFile(ui + "/songs/" + name + ".json"))) continue;
            st.setTransport(1, 0, 0, 100);
            st.command({ Command::Play });
            std::vector<float> out, L(BLOCK), R(BLOCK);
            double pk = 0;
            for (int b = 0; b < int(20 * SR / BLOCK); ++b) {
                st.engine().process(L.data(), R.data(), nullptr, BLOCK);
                st.idle();
                for (int i = 0; i < BLOCK; ++i) { out.push_back((L[size_t(i)] + R[size_t(i)]) * 0.5f); pk = std::max(pk, double(std::max(std::fabs(L[size_t(i)]), std::fabs(R[size_t(i)])))); }
            }
            st.command({ Command::Stop });
            const std::string f = std::string("s88_voice_demo_") + name + ".wav";
            writeWav(f, out);
            wavs.push_back(f);
            std::printf("     demo %s: 20 s, rms %.3f, peak %.3f\n", name, rms(out, 0, out.size()), pk);
            check(pk < 1.0, std::string("the demo ") + name + " does not clip");
        }
    }
#endif

    {
        // THE ENSEMBLE AT FORTE (pass two, Paul on pass one: "choir sounds quite saturated and distorted"): sixteen singers
        // (a POLY track, a four-note chord, four singers a note) through a voice's filter, velocity 127. The voice's
        // drive (a tanh, run wherever a filter is) took the singers' sum into its bend with no DRIVE asked for: crest
        // 14.5 dB clean, 7.8 through it, the level halved coming back 8 dB short of linear. Now: no sample at full
        // scale, the operator's level halved halves the track within -35 dB (what is left is a nonlinearity's), and
        // the singers of one note not one waveform (the median correlation of a pair under 0.3: a choir, not a flanger)
        auto chord = [&](int level, bool mix) { // (a fresh studio each: the same draws; the master's limiter on or off)
            Rig rig;
            rig.song("{\"name\":\"P\",\"algo\":11,\"filter\":1,\"cut\":100,\"res\":10,\"level\":90,\"speech\":{\"rate\":100,\"size\":100,\"vib\":30,\"glide\":35},\"ops\":[" +
                     std::string("{\"type\":\"VOICE\",\"level\":") + std::to_string(level) + ",\"choir\":4,\"harmony\":0,\"voiceType\":2,\"effort\":90," + ENV + "}]}", MODE_POLY, "ah", "[]", 16, 120, mix ? "" : "{\"glue\":0,\"tape\":0,\"limiter\":0,\"monoBass\":0}");
            for (int n : { 55, 60, 64, 67 }) rig.e().noteOn(0, n, 127);
            auto x = rig.run(2.0);
            for (int n : { 55, 60, 64, 67 }) rig.e().noteOff(0, n);
            return x;
        };
        // (the sum of sixteen at forte is over full scale before the master: the master's limiter is what keeps a mix
        // under it, so the clipping is counted at the master, as a song plays; the voice's own path, linear, without it)
        const auto a = chord(100, false), b = chord(50, false), o = chord(100, true);
        size_t clipped = 0; double pk = 0, e = 0, s = 0;
        for (size_t i = size_t(0.5 * SR); i < a.size(); ++i) { const double d = a[i] - 2.0 * b[i]; e += d * d; s += double(a[i]) * a[i]; }
        for (float v : o) { pk = std::max(pk, double(std::fabs(v))); clipped += std::fabs(v) >= 0.999f; }
        const double res = 10 * std::log10(std::max(e, 1e-30) / std::max(s, 1e-30));
        Seg g; phoneme("AA", g);
        Choir c; ChoirSetup su; su.singers = 4; su.voiceType = VT_ALTO; su.note = 64; su.seed = 3;
        c.start(&g, 1, 0, false, su, SR);
        ChoirCtl cc; cc.hz = 329.63; cc.effort = 90;
        std::vector<std::vector<float>> each(4);
        for (int bl = 0; bl < int(2.5 * SR / 16); ++bl) { c.control(16, cc); for (int i = 0; i < 16; ++i) { float L, R; c.run(0, L, R); for (int k = 0; k < 4; ++k) each[size_t(k)].push_back(c.each[k]); } }
        std::vector<double> cs;
        for (int p = 0; p < 4; ++p) for (int q = p + 1; q < 4; ++q) {
            std::vector<double> w;
            for (size_t i = size_t(SR); i + 4800 <= each[0].size(); i += 4800) {
                double xy = 0, xx = 0, yy = 0;
                for (size_t k = i; k < i + 4800; ++k) { const double x = each[size_t(p)][k], z = each[size_t(q)][k]; xy += x * z; xx += x * x; yy += z * z; }
                w.push_back(xy / std::sqrt(std::max(xx * yy, 1e-30)));
            }
            std::sort(w.begin(), w.end());
            cs.push_back(w[w.size() / 2]);
        }
        const double corr = *std::max_element(cs.begin(), cs.end());
        char m[260];
        std::snprintf(m, sizeof m, "THE ENSEMBLE AT FORTE: 16 singers peak %.2f at the master, %zu samples at full scale; level halved %.1f dB from linear; singers' correlation %.2f at most (a pair's median)", pk, clipped, res, corr);
        check(clipped == 0 && res < -35 && corr < 0.3, m);
    }
    {
        // THE OCTAVE: every voice type sings the note it is given, through its range (Paul: "the tenor and bass play the
        // same octave"). The F0 (YIN's median over the held vowel) within 1% of the note, BASS down to E2 and SOPRANO up
        // to C6, in each engine; and no energy at half the note (a period doubled reads an octave low), none missing at
        // the note (a bass whose fundamental the tract filtered away reads an octave up: H1 within 30 dB of the loudest)
        struct Range { int type, lo, hi; const char* name; };
        const Range ranges[] = { { VT_BASS, 40, 64, "BASS" }, { VT_TENOR, 48, 72, "TENOR" }, { VT_ALTO, 53, 77, "ALTO" }, { VT_SOPRANO, 60, 84, "SOPRANO" } };
        const char* engs[3] = { "KLATT", "TUBE", "FOF" };
        for (int e = 0; e < 3; ++e)
            for (const auto& rg : ranges) {
                double worst = 0, worstSub = -999, worstH1 = 0;
                int worstNote = 0, bad = 0;
                const int step = std::getenv("S88_OCTSTEP") ? std::atoi(std::getenv("S88_OCTSTEP")) : 4;
                for (int note = rg.lo; note <= rg.hi; note += step) {
                    rig.song(patchVib(voiceOpX(1, "\"engine\":" + std::to_string(e) + ",\"vibReg\":100,\"scoop\":0,\"spread\":0", rg.type), 0), 1, "ah");
                    const auto x = rig.hold(note, 1.4);
                    if (const char* ow = std::getenv("S88_OCTAVE"); ow && *ow == 'w') writeWav(std::string("oct_") + engs[e] + "_" + rg.name + "_" + std::to_string(note) + ".wav", x);
                    const double hz = 440 * std::pow(2.0, (note - 69) / 12.0);
                    std::vector<double> fs;
                    for (const auto& f : pitch::track(x, SR, 0.01, 0.043, 40, 1800, 0.25, -60, 0.1)) if (f.hz > 0 && f.t > 0.5 && f.t < 1.3) fs.push_back(f.hz);
                    const double med = fs.empty() ? 0 : pitch::pct(fs, 50), err = med > 0 ? std::abs(med / hz - 1) : 1;
                    // the half-note's odd harmonics against its even ones (the note's): a doubled period fills the odd
                    const auto h = fmeas::harmonics(x, size_t(0.5 * SR), 32768, hz / 2, SR, std::min(4000.0, hz * 12));
                    double odd = -999, even = -999;
                    for (size_t k = 0; k < h.size(); ++k) (k % 2 == 0 ? odd : even) = std::max(k % 2 == 0 ? odd : even, h[k]);
                    const auto hn = fmeas::harmonics(x, size_t(0.5 * SR), 32768, hz, SR, 4000);
                    const double h1 = hn.empty() ? -999 : hn[0] - *std::max_element(hn.begin(), hn.end());
                    if (std::getenv("S88_OCTAVE")) { std::printf("     %s %s %d: %.1f Hz for %.1f, half %.0f dB, H1 %.0f dB  (f0/2 x1..8:", engs[e], rg.name, note, med, hz, odd - even, h1); const double mx = *std::max_element(h.begin(), h.end()); for (size_t k = 0; k < 8 && k < h.size(); ++k) std::printf(" %.0f", h[k] - mx); std::printf(") yin p10 %.0f p90 %.0f n %zu H1-H2 %+.0f dB\n", pitch::pct(fs, 10), pitch::pct(fs, 90), fs.size(), hn.size() > 1 ? hn[0] - hn[1] : 0.0); }
                    if (err > worst) { worst = err; worstNote = note; }
                    worstSub = std::max(worstSub, odd - even);
                    worstH1 = std::min(worstH1, h1);
                    if (err > 0.01 || odd - even > -20 || h1 < -30) ++bad;
                }
                char b[220];
                std::snprintf(b, sizeof b, "THE OCTAVE %s %s MIDI %d..%d: F0 within %.2f%% of the note (worst at %d), half the note %.0f dB under it, H1 %.0f dB under the loudest",
                              engs[e], rg.name, rg.lo, rg.hi, worst * 100, worstNote, -worstSub, -worstH1);
                check(bad == 0, b);
            }
    }

    // ---------------------------------------------------------------- CUBE (section 47): the SUNG VOWEL CUBE sung
#ifdef S88_UI_DIR
    {
        auto readFile = [](const std::string& path) { std::ifstream f(path, std::ios::binary); std::stringstream s; s << f.rdbuf(); return s.str(); };
        const std::string tj = readFile(std::string(S88_UI_DIR) + "/tables.json"), tw = readFile(std::string(S88_UI_DIR) + "/tables.wav");
        Rig cr;
        cr.studio.loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
        auto sing = [&](Rig& r, int engine, int n, const char* lyric, int note, int vel, double secs = 1.5, const std::string& more = "") {
            r.song(patchOf(voiceOpX(n, "\"engine\":" + std::to_string(engine) + more)), 0, lyric);
            r.e().noteOn(0, note, vel);
            auto x = r.run(secs);
            r.e().noteOff(0, note);
            auto y = r.run(0.5);
            x.insert(x.end(), y.begin(), y.end());
            return x;
        };
        const size_t a = size_t(0.3 * SR), b = size_t(1.4 * SR);
        cr.song(patchOf(std::string("{\"type\":\"OSC\",\"wave\":2,\"level\":100,") + ENV + "}"), 0, "");
        const double rs = rms(cr.hold(57, 1.5), a, b);
        for (int n : { 1, 4 }) {
            const auto v = sing(cr, 3, n, "ah", 57, 100);
            double pk = 0;
            for (float x : v) pk = std::max(pk, double(std::fabs(x)));
            char m[200];
            std::snprintf(m, sizeof m, "loudness: VOICE CUBE (%d singer%s) at level 100 is %+.1f dB against an OSC saw at level 100 (within 2 dB; peak %.2f)", n, n > 1 ? "s" : "", db(rms(v, a, b) / rs), pk);
            check(std::fabs(db(rms(v, a, b) / rs)) < 2 && pk < 1, m);
        }
        if (std::getenv("S88_VOWELS")) for (int note : { 40, 52, 64, 76 }) for (const char* vw : { "ee", "eh", "ah", "oh", "oo", "mm" })
            std::printf("     CUBE %d %s: %+.1f dB\n", note, vw, db(rms(sing(cr, 3, 1, vw, note, 100), a, b) / rs));
        {   // the word's vowel is the cube's Y: EE's second formant high, OO's low
            const auto ee = sing(cr, 3, 1, "ee", 52, 100), oo = sing(cr, 3, 1, "oo", 52, 100);
            const double d = (specDb(ee, a, b, 1800, 3200) - specDb(ee, a, b, 100, 1000)) - (specDb(oo, a, b, 1800, 3200) - specDb(oo, a, b, 100, 1000));
            char m[200];
            std::snprintf(m, sizeof m, "CUBE: the vowel is the word's (EE against OO, 1.8-3.2 kHz over 0.1-1 kHz: %+.1f dB, over 10)", d);
            check(d > 10, m);
        }
        {   // EFFORT is the cube's Z (BREATHY .. BELT), and the velocity moves it: sung harder, brighter
            auto tilt = [&](const std::vector<float>& x) { return specDb(x, a, b, 2000, 5000) - specDb(x, a, b, 100, 1000); };
            const double e = tilt(sing(cr, 3, 1, "ah", 57, 100, 1.5, ",\"effort\":100")) - tilt(sing(cr, 3, 1, "ah", 57, 100, 1.5, ",\"effort\":0"));
            const double v = tilt(sing(cr, 3, 1, "ah", 57, 127)) - tilt(sing(cr, 3, 1, "ah", 57, 30));
            char m[200];
            std::snprintf(m, sizeof m, "CUBE: EFFORT 100 (BELT) against 0 (BREATHY) is %+.1f dB brighter (2-5 kHz over 0.1-1 kHz; over 8), velocity 127 against 30 %+.1f (over 2)", e, v);
            check(e > 8 && v > 2, m);
        }
        {   // the consonants are KLATT's: an S's hiss as KLATT sings it
            Rig kr;
            kr.studio.loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
            const auto c = sing(cr, 3, 1, "sss", 57, 100, 0.6), k = sing(kr, 0, 1, "sss", 57, 100, 0.6);
            const double dc = specDb(c, size_t(0.05 * SR), size_t(0.5 * SR), 4000, 9000), dk = specDb(k, size_t(0.05 * SR), size_t(0.5 * SR), 4000, 9000);
            char m[200];
            std::snprintf(m, sizeof m, "CUBE: an S hisses as KLATT's does (4-9 kHz %+.1f dB against KLATT's, within 3)", dc - dk);
            check(std::fabs(dc - dk) < 3, m);
        }
        {   // without the cube in the ROM, CUBE is KLATT, sample for sample
            Rig none, k;
            const auto c = sing(none, 3, 2, "la la", 57, 100), kk = sing(k, 0, 2, "la la", 57, 100);
            check(c == kk, "CUBE without the SUNG VOWEL CUBE in the ROM sings as KLATT, sample for sample");
            const auto withCube = sing(cr, 3, 2, "la la", 57, 100);
            check(withCube != kk, "CUBE with the cube is not KLATT");
        }
        if (const char* dir = std::getenv("S88_CUBE_WAVS"); dir != nullptr && *dir) // (for the ear: a line low and high, KLATT then CUBE)
            for (int note : { 48, 67 }) for (int eng : { 0, 3 }) {
                Rig r;
                r.studio.loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
                r.song(patchOf(voiceOpX(1, "\"engine\":" + std::to_string(eng))), 0, "a men so be it");
                std::vector<float> x;
                for (int k = 0; k < 4; ++k) { r.e().noteOn(0, note + (k == 1 ? 2 : k == 2 ? 4 : 0), 100); auto y = r.run(0.7); r.e().noteOff(0, note + (k == 1 ? 2 : k == 2 ? 4 : 0)); x.insert(x.end(), y.begin(), y.end()); }
                auto t = r.run(0.6);
                x.insert(x.end(), t.begin(), t.end());
                writeWav(std::string(dir) + "/cube-" + (eng ? "CUBE" : "KLATT") + "-" + std::to_string(note) + ".wav", x);
            }
    }
#endif

    {
        check(Op().engine == SE_SINGER, "new voices use The Singer");
        const Patch none = patchFromJson(Json::parse(patchOf(voiceOpX(1, ""))));
        check(none.ops[0].engine == SE_SINGER, "a patch without engine uses The Singer");
        const Patch sung = patchFromJson(Json::parse(patchOf(voiceOpX(1, "\"engine\":5"))));
        check(sung.ops[0].engine == SE_SUNG, "default engine: a singer saved as SUNG sings SUNG");
        const Song song = songFromJson(Json::parse("{\"v\":5,\"tracks\":[{\"name\":\"T\",\"mode\":1,\"patch\":" + patchOf(voiceOpX(1, "")) + "}]}"));
        check(song.tracks[0].patch.ops[0].engine == SE_SINGER, "a song without an engine uses The Singer");
#ifdef S88_UI_DIR
        bool ok = false;
        auto readText = [](const std::string& path) { std::ifstream f(path, std::ios::binary); std::stringstream q; q << f.rdbuf(); return q.str(); };
        const Json pj = Json::parse(readText(std::string(S88_UI_DIR) + "/presets/patches.json"), &ok);
        int moved = 0, singers = 0, kept = 0;
        for (const Json& p : pj.items()) {
            const Patch q = patchFromJson(p["patch"]);
            for (const Op& o : q.ops) if (o.type == OP_VOICE) (o.engine == SE_SUNG ? moved : o.engine == SE_SINGER ? singers : kept) += 1;
            for (const char* n : { "Cantor, sung", "Vocoder voice" }) if (presetIs(p, n)) check(q.ops[0].engine == (std::string(n) == "Vocoder voice" ? SE_CUBE : SE_SINGER), std::string("default engine: the preset ") + n);
        }
        check(ok && moved == 0 && singers == 21 && kept == 6, "default engine: the factory's voices, 0 SUNG, 21 THE SINGER and 6 others ("
              + std::to_string(moved) + ", " + std::to_string(singers) + ", " + std::to_string(kept) + ")");
#endif
    }

    // ---------------------------------------------------------------- spoken phonetic fixes (docs/VOICE.md 7.8)
    {
        auto renderSpoken = [&](int vtype, int eng, const char* lyric, int note, double secs = 0.55) {
            rig.song(patchOf(voiceOpX(1, "\"engine\":" + std::to_string(eng) + ",\"style\":9", vtype)), 1, lyric);
            rig.e().noteOn(0, note, 100);
            auto x = rig.run(secs);
            rig.e().noteOff(0, note);
            auto t = rig.run(0.15);
            x.insert(x.end(), t.begin(), t.end());
            return x;
        };
        auto centroid = [&](const std::vector<float>& x, size_t a, size_t b, double lo, double hi) {
            const size_t N = 512;
            double num = 0, den = 0;
            for (size_t s0 = a; s0 + N <= b && s0 + N <= x.size(); s0 += N / 2) {
                std::vector<std::complex<double>> X(N);
                for (size_t i = 0; i < N; ++i) X[i] = x[s0 + i] * (0.5 - 0.5 * std::cos(2 * PI * double(i) / double(N)));
                meas::fft(X);
                for (size_t k = size_t(lo / SR * N); k <= size_t(hi / SR * N) && k < N / 2; ++k) {
                    const double f = double(k) * SR / double(N), p = std::norm(X[k]);
                    num += f * p; den += p;
                }
            }
            return den > 1e-24 ? num / den : 0.0;
        };
        const auto fa = renderSpoken(VT_TENOR, SE_KLATT, "fa", 55, 0.45);
        const auto sa = renderSpoken(VT_TENOR, SE_KLATT, "sa", 55, 0.45);
        const double fCent = centroid(fa, size_t(0.02 * SR), size_t(0.08 * SR), 1000, 9000);
        const double sCent = centroid(sa, size_t(0.02 * SR), size_t(0.08 * SR), 1000, 9000);
        check(fCent > 3200 && fCent < 4600 && fCent < sCent - 1500,
              "spoken F fricative peak sits below S (F=" + std::to_string(int(fCent)) + " Hz, S=" + std::to_string(int(sCent)) + " Hz)");

        const auto ga = renderSpoken(VT_TENOR, SE_KLATT, "ga", 55, 0.45);
        const auto da = renderSpoken(VT_TENOR, SE_KLATT, "da", 55, 0.45);
        const double gCent = centroid(ga, size_t(0.02 * SR), size_t(0.045 * SR), 1000, 9000);
        const double dCent = centroid(da, size_t(0.02 * SR), size_t(0.045 * SR), 1000, 9000);
        check(dCent > gCent + 800,
              "spoken G/D burst loci are separated (G=" + std::to_string(int(gCent)) + " Hz, D=" + std::to_string(int(dCent)) + " Hz)");

        const auto ma = renderSpoken(VT_TENOR, SE_KLATT, "ma", 55, 0.45);
        const auto na = renderSpoken(VT_TENOR, SE_KLATT, "na", 55, 0.45);
        const double mBal = specDb(ma, size_t(0.01 * SR), size_t(0.10 * SR), 150, 600) - specDb(ma, size_t(0.01 * SR), size_t(0.10 * SR), 700, 2200);
        const double nBal = specDb(na, size_t(0.01 * SR), size_t(0.10 * SR), 150, 600) - specDb(na, size_t(0.01 * SR), size_t(0.10 * SR), 700, 2200);
        check(std::isfinite(mBal) && std::isfinite(nBal) && mBal > -10 && std::fabs(mBal - nBal) > 0.25,
              "spoken M/N nasal murmur balance separated (M=" + std::to_string(mBal) + " dB, N=" + std::to_string(nBal) + " dB)");

        const auto bay = renderSpoken(VT_TENOR, SE_KLATT, "bay", 55, 0.55);
        const double eyEarly = centroid(bay, size_t(0.05 * SR), size_t(0.11 * SR), 900, 3000);
        const double eyLate = centroid(bay, size_t(0.24 * SR), size_t(0.38 * SR), 900, 3000);
        check(eyLate > eyEarly + 100,
              "spoken EY diphthong glides upward in F2 (early=" + std::to_string(int(eyEarly)) + " Hz, late=" + std::to_string(int(eyLate)) + " Hz)");

        const auto sopEe = renderSpoken(VT_SOPRANO, SE_KLATT, "ee", 69, 0.50);
        const auto sopAa = renderSpoken(VT_SOPRANO, SE_KLATT, "ah", 69, 0.50);
        const double eeRms = rms(sopEe, size_t(0.12 * SR), size_t(0.42 * SR));
        const double aaRms = rms(sopAa, size_t(0.12 * SR), size_t(0.42 * SR));
        check(eeRms > 0.02 && aaRms > 0.02 && std::isfinite(eeRms) && std::isfinite(aaRms),
              "spoken soprano harmonic fill keeps A4 vowels clear and audible");
    }

    if (const char* w = std::getenv("S88_WHISPER"); w != nullptr && *w) {
        std::string cmd = w;
        for (const auto& f : wavs) cmd += " " + f;
        std::fflush(stdout);
        const int rc = std::system(cmd.c_str());
        (void)rc;
    }
    std::printf("%s\n", failures ? "STELLATE 88 VOICE TEST FAILED" : "STELLATE 88 VOICE TEST PASSED");
    return failures ? 1 : 0;
}
