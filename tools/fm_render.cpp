// The FM measurement hook (docs/STELLATE88.md 70.5): a set of test voices of our own, each made to show one table of
// FM6 or FM4 that is a reconstruction here (FM6's pitch-envelope levels and rates, its amp mod depth, the LFO's speeds;
// FM4's pitch envelope, envelope rates, waves, fixed frequencies), written two ways for comparing off this machine:
//   <out>/fm6-test.syx, fm4-test.syx  the voices as single-voice dumps one after another, to send to the original or a
//                                     trusted emulator and record there, note 60 held 3 s, released for 1 s
//   <out>/fm6-NN-<what>.wav, fm4-...  the same voice and note as this machine plays them (CLEAN, 48 kHz, 16-bit mono)
//   <out>/fm-test.txt                 what each voice is for and what to measure on both recordings
// Nothing is measured here: the recordings from the reference are compared off-machine (spectra, pitch over time,
// level over time), and the tables in src/stellate88/FmVoice.cpp tuned from that.
//   build/s88fmrender <out-dir>
#include "../src/stellate88/Kinds.h"
#include "../src/stellate88/FmVoice.h"
#include "../src/stellate88/Model.h"
#include <cmath>
#include <cstdio>
#include <cstring>
#include <string>
#include <vector>

using namespace s88;

namespace {
constexpr double SR = 48000, HOLD = 3, TAIL = 1;
constexpr int BLK = 64;

struct TestVoice { std::string kind, file, what; std::vector<uint8_t> p; };

std::vector<float> render(int type, const std::vector<uint8_t>& p) {
    static float buf[kind::memLen];
    static kind::State st;
    Op o;
    applyTypeDefaults(o, type);
    std::memcpy(o.fm.data(), p.data(), p.size());
    o.fmLen = int(p.size());
    kind::Ctl c;
    c.op = &o; c.hz = 261.6256; c.sr = SR; c.note = 60; c.vel = 100 / 127.f; c.seed = 1;
    c.pos = 64 / 127.f; c.posY = 64 / 127.f;
    kind::noteOn(st, buf, c);
    std::vector<float> out;
    for (int i = 0; i < int((HOLD + TAIL) * SR); i += BLK) {
        c.n = BLK;
        c.held = i < HOLD * SR;
        kind::control(st, buf, c);
        for (int j = 0; j < BLK; ++j) out.push_back(st.tick({ buf, st.st }, 0));
    }
    return out;
}
void wav(const std::string& path, const std::vector<float>& a) {
    FILE* f = std::fopen(path.c_str(), "wb");
    if (!f) { std::fprintf(stderr, "cannot write %s\n", path.c_str()); return; }
    auto u32 = [&](uint32_t v) { std::fwrite(&v, 4, 1, f); };
    auto u16 = [&](uint16_t v) { std::fwrite(&v, 2, 1, f); };
    const uint32_t n = uint32_t(a.size());
    std::fwrite("RIFF", 1, 4, f); u32(36 + n * 2); std::fwrite("WAVEfmt ", 1, 8, f);
    u32(16); u16(1); u16(1); u32(uint32_t(SR)); u32(uint32_t(SR) * 2); u16(2); u16(16);
    std::fwrite("data", 1, 4, f); u32(n * 2);
    for (float x : a) { const long v = std::lround(std::fmax(-1.0, std::fmin(1.0, double(x))) * 32767); u16(uint16_t(int16_t(v))); }
    std::fclose(f);
}
// a system-exclusive message of this format: F0 43 00 fmt count data checksum F7
void sysex(std::vector<uint8_t>& out, int fmt, const std::vector<uint8_t>& d) {
    int sum = 0;
    for (uint8_t x : d) sum += x;
    out.insert(out.end(), { 0xF0, 0x43, 0x00, uint8_t(fmt), uint8_t((d.size() >> 7) & 127), uint8_t(d.size() & 127) });
    out.insert(out.end(), d.begin(), d.end());
    out.push_back(uint8_t((128 - (sum & 127)) & 127));
    out.push_back(0xF7);
}
void name(std::vector<uint8_t>& p, int at, const std::string& s) { for (int i = 0; i < 10; ++i) p[size_t(at + i)] = uint8_t(i < int(s.size()) ? s[size_t(i)] : ' '); }

// FM6: INIT, operator 1 a sine carrier at 99, the rest silent
std::vector<uint8_t> six() {
    std::vector<uint8_t> p(fmv::INIT6, fmv::INIT6 + fmv::LEN6);
    for (int n = 1; n <= 6; ++n) p[size_t((6 - n) * fmv::OPLEN6 + fmv::OL)] = n == 1 ? 99 : 0;
    return p;
}
uint8_t& op6(std::vector<uint8_t>& p, int n, int k) { return p[size_t((6 - n) * fmv::OPLEN6 + k)]; }
std::vector<uint8_t> four() {
    std::vector<uint8_t> p(fmv::INIT4, fmv::INIT4 + fmv::LEN4);
    for (int n = 1; n <= 4; ++n) p[size_t(fmv::block4(n) * fmv::OPLEN4 + fmv::OUT)] = n == 1 ? 99 : 0;
    return p;
}
uint8_t& op4(std::vector<uint8_t>& p, int n, int k) { return p[size_t(fmv::block4(n) * fmv::OPLEN4 + k)]; }
uint8_t& ext4(std::vector<uint8_t>& p, int n, int k) { return p[size_t(fmv::VLEN4 + fmv::block4(n) * 5 + k)]; }

std::vector<TestVoice> voices() {
    std::vector<TestVoice> v;
    char b[64];
    // FM6 pitch-envelope levels: every level the same, rates 99: the held pitch is the level's
    for (int l : { 0, 20, 35, 45, 55, 65, 80, 99 }) {
        auto p = six(); for (int i = 0; i < 4; ++i) { p[size_t(fmv::PL1 + i)] = uint8_t(l); p[size_t(fmv::PR1 + i)] = 99; }
        std::snprintf(b, sizeof b, "PEG L %02d", l); name(p, fmv::NAME6, b);
        std::snprintf(b, sizeof b, "peg-level-%02d", l);
        v.push_back({ "FM6", b, std::string("pitch envelope level ") + std::to_string(l) + ": the held pitch against middle C (cents)", p });
    }
    // FM6 pitch-envelope rates: from level 4 (an octave up, 81) to level 1 (the key) at the rate
    for (int r : { 10, 30, 50, 70, 90 }) {
        auto p = six(); p[fmv::PL1 + 3] = 81; p[fmv::PL1] = 50; p[fmv::PL1 + 1] = 50; p[fmv::PL1 + 2] = 50; p[fmv::PR1] = uint8_t(r);
        std::snprintf(b, sizeof b, "PEG R %02d", r); name(p, fmv::NAME6, b);
        std::snprintf(b, sizeof b, "peg-rate-%02d", r);
        v.push_back({ "FM6", b, std::string("pitch envelope rate ") + std::to_string(r) + ": the time to glide an octave down to the key", p });
    }
    // FM6 amp mod depth: a slow square LFO, AMD 99, each sensitivity
    for (int s : { 1, 2, 3 }) {
        auto p = six(); op6(p, 1, fmv::AMS) = uint8_t(s); p[fmv::AMD] = 99; p[fmv::LFS] = 10; p[fmv::LFW] = 3; p[fmv::LFD] = 0;
        std::snprintf(b, sizeof b, "AM SENS %d", s); name(p, fmv::NAME6, b);
        std::snprintf(b, sizeof b, "am-depth-ams%d", s);
        v.push_back({ "FM6", b, std::string("amp mod, AMS ") + std::to_string(s) + ", AMD 99: the level's swing (dB) between the square's halves", p });
    }
    for (int d : { 25, 50, 75 }) {
        auto p = six(); op6(p, 1, fmv::AMS) = 3; p[fmv::AMD] = uint8_t(d); p[fmv::LFS] = 10; p[fmv::LFW] = 3;
        std::snprintf(b, sizeof b, "AM DEPTH%02d", d); name(p, fmv::NAME6, b);
        std::snprintf(b, sizeof b, "am-depth-amd%02d", d);
        v.push_back({ "FM6", b, std::string("amp mod, AMS 3, AMD ") + std::to_string(d) + ": the level's swing (dB)", p });
    }
    // FM6 LFO speed, as vibrato (triangle, PMD 99, PMS 7)
    for (int s : { 10, 35, 70, 99 }) {
        auto p = six(); p[fmv::PMD] = 99; p[fmv::PMS] = 7; p[fmv::LFS] = uint8_t(s); p[fmv::LFW] = 0;
        std::snprintf(b, sizeof b, "LFO SPD %02d", s); name(p, fmv::NAME6, b);
        std::snprintf(b, sizeof b, "lfo-speed-%02d", s);
        v.push_back({ "FM6", b, std::string("LFO speed ") + std::to_string(s) + ": the vibrato's rate (Hz) and its depth (cents)", p });
    }
    // FM6 LFO delay: a vibrato that waits, then fades in
    for (int d : { 30, 60, 90 }) {
        auto p = six(); p[fmv::PMD] = 60; p[fmv::PMS] = 6; p[fmv::LFS] = 50; p[fmv::LFW] = 4; p[fmv::LFD] = uint8_t(d);
        std::snprintf(b, sizeof b, "LFO DLY %02d", d); name(p, fmv::NAME6, b);
        std::snprintf(b, sizeof b, "lfo-delay-%02d", d);
        v.push_back({ "FM6", b, std::string("LFO delay ") + std::to_string(d) + ": when the vibrato starts, how long it takes to reach its depth", p });
    }
    // FM4 pitch envelope: held levels, and a glide at a rate
    for (int l : { 0, 30, 70, 99 }) {
        auto p = four(); for (int i = 0; i < 3; ++i) { p[size_t(fmv::PEG4 + i)] = 99; p[size_t(fmv::PEG4 + 3 + i)] = uint8_t(l); }
        std::snprintf(b, sizeof b, "PEG L %02d", l); name(p, fmv::NAME4, b);
        std::snprintf(b, sizeof b, "peg-level-%02d", l);
        v.push_back({ "FM4", b, std::string("pitch envelope level ") + std::to_string(l) + ": the held pitch against middle C (cents)", p });
    }
    for (int r : { 30, 60, 90 }) {
        auto p = four(); p[fmv::PEG4] = uint8_t(r); p[fmv::PEG4 + 1] = 99; p[fmv::PEG4 + 2] = uint8_t(r);
        p[fmv::PEG4 + 3] = 50; p[fmv::PEG4 + 4] = 50; p[fmv::PEG4 + 5] = 81;
        std::snprintf(b, sizeof b, "PEG R %02d", r); name(p, fmv::NAME4, b);
        std::snprintf(b, sizeof b, "peg-rate-%02d", r);
        v.push_back({ "FM4", b, std::string("pitch envelope rate ") + std::to_string(r) + ": the glide an octave down at the key, and back up at the release", p });
    }
    // FM4 envelope rates: a decay alone (D1R to silence), and an attack alone
    for (int r : { 5, 10, 15, 20, 25 }) {
        auto p = four(); op4(p, 1, fmv::D1R) = uint8_t(r); op4(p, 1, fmv::D1L) = 0;
        std::snprintf(b, sizeof b, "DECAY %02d", r); name(p, fmv::NAME4, b);
        std::snprintf(b, sizeof b, "decay-%02d", r);
        v.push_back({ "FM4", b, std::string("first decay rate ") + std::to_string(r) + ", D1L 0: the fall in dB a second", p });
    }
    for (int r : { 10, 18, 26 }) {
        auto p = four(); op4(p, 1, fmv::AR) = uint8_t(r);
        std::snprintf(b, sizeof b, "ATTACK %02d", r); name(p, fmv::NAME4, b);
        std::snprintf(b, sizeof b, "attack-%02d", r);
        v.push_back({ "FM4", b, std::string("attack rate ") + std::to_string(r) + ": the rise, its shape and its time", p });
    }
    // FM4 waves, a carrier alone; and modulating a sine (ratio 1, level 70)
    for (int w = 0; w < 8; ++w) {
        auto p = four(); ext4(p, 1, fmv::OSW) = uint8_t(w);
        std::snprintf(b, sizeof b, "WAVE %d", w + 1); name(p, fmv::NAME4, b);
        std::snprintf(b, sizeof b, "wave-%d", w + 1);
        v.push_back({ "FM4", b, std::string("wave ") + std::to_string(w + 1) + " alone: its spectrum, its shape", p });
        p = four(); p[fmv::ALG4] = 0; op4(p, 2, fmv::OUT) = 70; ext4(p, 2, fmv::OSW) = uint8_t(w);
        std::snprintf(b, sizeof b, "MOD W%d", w + 1); name(p, fmv::NAME4, b);
        std::snprintf(b, sizeof b, "wave-%d-mod", w + 1);
        v.push_back({ "FM4", b, std::string("wave ") + std::to_string(w + 1) + " modulating a sine at level 70: the spectrum", p });
    }
    // FM4 fixed frequencies: each range at coarse 4 (operator 1 fixed)
    for (int rg = 0; rg < 8; rg += 2) {
        auto p = four(); ext4(p, 1, fmv::FIX) = 1; ext4(p, 1, fmv::FIXRG) = uint8_t(rg); op4(p, 1, fmv::CRS) = 4;
        std::snprintf(b, sizeof b, "FIXED R%d", rg); name(p, fmv::NAME4, b);
        std::snprintf(b, sizeof b, "fixed-range-%d", rg);
        v.push_back({ "FM4", b, std::string("fixed frequency, range ") + std::to_string(rg) + ", coarse 4: its pitch (Hz)", p });
    }
    return v;
}
} // namespace

int main(int argc, char** argv) {
    if (argc < 2) { std::fprintf(stderr, "usage: s88fmrender <out-dir>\n"); return 2; }
    const std::string dir = argv[1];
    std::vector<uint8_t> syx6, syx4;
    std::string txt = "FM test voices (docs/STELLATE88.md 70.5): note 60, velocity 100, held 3 s, released 1 s.\n"
                      "Send fm6-test.syx / fm4-test.syx to the reference, record each voice the same way, compare with the .wav here.\n\n";
    int n6 = 0, n4 = 0;
    for (const TestVoice& t : voices()) {
        const bool six = t.kind == "FM6";
        char b[16];
        std::snprintf(b, sizeof b, "%02d", six ? ++n6 : ++n4);
        const std::string file = (six ? "fm6-" : "fm4-") + std::string(b) + "-" + t.file + ".wav";
        wav(dir + "/" + file, render(six ? OP_FM6 : OP_FM4, t.p));
        if (six) sysex(syx6, 0, t.p);
        else { // the additional numbers first (their header), then the voice
            std::vector<uint8_t> x = { 'L', 'M', ' ', ' ', '8', '9', '7', '6', 'A', 'E' };
            x.insert(x.end(), t.p.begin() + fmv::VLEN4, t.p.end());
            sysex(syx4, 0x7E, x);
            sysex(syx4, 3, std::vector<uint8_t>(t.p.begin(), t.p.begin() + fmv::VLEN4));
        }
        txt += t.kind + " " + b + "  " + file + "  " + t.what + "\n";
    }
    auto put = [&](const std::string& f, const void* d, size_t n) { FILE* o = std::fopen((dir + "/" + f).c_str(), "wb"); if (o) { std::fwrite(d, 1, n, o); std::fclose(o); } };
    put("fm6-test.syx", syx6.data(), syx6.size());
    put("fm4-test.syx", syx4.data(), syx4.size());
    put("fm-test.txt", txt.data(), txt.size());
    std::printf("%d FM6 and %d FM4 test voices written to %s\n", n6, n4, dir.c_str());
    return 0;
}
