// THE HAND THAT SLIDES (src/stellate88/SlideHand.h): a lick played three times over on a resonator, a pedal steel and a guqin, and a
// cornett's run. Checks: no two playings are alike; stopped and played again the song is the same to the sample; the blocks
// the host asks for and the sample rate move nothing that is heard; and every slide comes to rest on its note.
#include "../src/stellate88/SlideHand.h"
#include "../src/stellate88/Studio.h"
#include <cmath>
#include <cstdio>
#include <string>
#include <vector>

using namespace s88;

namespace {
int failures = 0;
void check(bool ok, const std::string& what) {
    std::printf("%s %s\n", ok ? "ok  " : "FAIL", what.c_str());
    if (!ok) ++failures;
}
std::string note(double s, int n, double l) {
    char b[96];
    std::snprintf(b, sizeof b, "{\"s\":%d,\"o\":%d,\"n\":%d,\"l\":%g,\"v\":90}", int(s), int(std::lround((s - int(s)) * 100)), n, l);
    return b;
}
// three bars of one lick, each note slid to from the last
std::string song(const std::string& type, int wave, int glide, const std::string& notes) {
    return "{\"v\":4,\"name\":\"H\",\"bpm\":120,\"swing\":50,\"key\":0,\"scale\":\"MINOR\",\"master\":80,\"seed\":7,\"tracks\":[{\"name\":\"A\",\"mode\":1,"
           "\"level\":80,\"pan\":0,\"follow\":\"OFF\",\"patch\":{\"name\":\"T\",\"algo\":11,\"filter\":0,\"level\":90,\"glide\":" + std::to_string(glide) +
           ",\"glideMode\":1,\"ops\":[{\"type\":\"" + type + "\",\"wave\":" + std::to_string(wave) + ",\"pos\":80,\"posY\":64,\"level\":100,\"cons\":45,"
           "\"env\":{\"a\":5,\"d\":400,\"s\":100,\"r\":200}}]},\"patterns\":[{\"name\":\"A\",\"len\":48,\"notes\":[" + notes + "],\"lanes\":[]}]}],"
           "\"scenes\":[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[0]}],\"sections\":[{\"scene\":\"s1\",\"bars\":3}],"
           "\"fx\":[{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}],\"mix\":{\"glue\":0,\"tape\":0,\"limiter\":0,\"monoBass\":0}}";
}
std::vector<float> take(Studio& st, double sr, int block, double secs) {
    std::vector<float> l(static_cast<size_t>(block)), r(l.size()), out;
    st.command({ Command::Play });
    while (double(out.size()) < secs * sr) { st.engine().process(l.data(), r.data(), nullptr, block); out.insert(out.end(), l.begin(), l.end()); }
    st.command({ Command::Stop });
    for (int i = 0; i < int(4 * sr / block); ++i) st.engine().process(l.data(), r.data(), nullptr, block); // (until it has rung out)
    return out;
}
double power(const std::vector<float>& x, size_t from, size_t n) { double s = 0; for (size_t i = from; i < from + n && i < x.size(); ++i) s += double(x[i]) * x[i]; return s / double(n); }
// how far apart two takes are, in decibels under the first
double apart(const std::vector<float>& a, const std::vector<float>& b, size_t from = 0, size_t shift = 0, size_t n = 0) {
    if (n == 0) n = std::min(a.size(), b.size());
    double s = 0, d = 0;
    for (size_t i = from; i < from + n && i + shift < b.size(); ++i) { s += double(a[i]) * a[i]; d += (double(a[i]) - b[i + shift]) * (double(a[i]) - b[i + shift]); }
    return d == 0 ? -300 : 10 * std::log10(d / std::max(s, 1e-30));
}
} // namespace

int main() {
    // ---- the moves themselves: they arrive, they differ, and the blocks they are asked for in do not matter
    const hand::Manner bar { 24, .3f, 0, 5, 1 };
    double worst = 0, quick = 1e9, slow = 0;
    int past = 0, shy = 0;
    for (uint32_t i = 1; i <= 400; ++i) {
        const float to = 60, from = to + float(int(i % 9) - 4) + (i % 9 == 4 ? 5.f : 0.f);
        const hand::Move m = hand::slide(bar, { from, to, .09f, .5f, .5f, false, false }, i * 2654435761u);
        worst = std::max(worst, std::fabs(m.at(double(m.wait + m.run + m.settle) + .001, to) - 60));
        quick = std::min(quick, double(m.run)); slow = std::max(slow, double(m.run));
        past += m.past > .03f; shy += m.past < -.03f;
    }
    check(worst < 1e-6, "every slide ends on its note (" + std::to_string(worst * 100) + " cents off at most)");
    check(slow > 3 * quick && past > 40 && shy > 40, "some are quick and some slow, some go past and some stop short: " + std::to_string(past) + " and " + std::to_string(shy) + " of 400");

    struct { const char* name; const char* type; int wave, glide, at; } const all[] = {
        { "resonator", "GUITAR", 32, 90, 55 }, { "pedal steel", "GUITAR", 33, 160, 64 }, { "guqin", "GUITAR", 22, 110, 48 }, { "cornett", "BRASS", 5, 0, 67 }, { "clarinet", "WIND", 8, 0, 67 }, { "flute", "WIND", 10, 0, 74 } };
    for (const auto& k : all) {
        std::string notes;
        for (int bar_ = 0; bar_ < 3; ++bar_) {
            const int s = bar_ * 16;
            if (k.glide > 0) notes += (bar_ ? "," : "") + note(s, k.at, 4.4) + "," + note(s + 4, k.at + 2, 4.4) + "," + note(s + 8, k.at, 6);
            else for (int j = 0; j < 16; ++j) notes += (bar_ || j ? "," : "") + note(s + j, k.at + (j % 8 < 4 ? j % 4 : 4 - j % 4), .9);
        }
        const std::string s = song(k.type, k.wave, k.glide, notes), who = std::string(k.name) + ": ";
        const double SR = 48000;
        Studio st; st.prepare(SR, 256);
        if (!st.setSong(s)) { check(false, who + "the song is read"); continue; }
        const auto a = take(st, SR, 256, 6), again = take(st, SR, 256, 6);
        check(power(a, 0, a.size()) > 1e-7, who + "it sounds");
        const size_t bar1 = size_t(2 * SR);
        check(apart(a, a, bar1, bar1, bar1) > -30, who + "the lick is not the same twice (" + std::to_string(apart(a, a, bar1, bar1, bar1)) + " dB)");
        // (from a quarter of a second in: the desk fades itself up the first time it is played, whatever the instrument)
        check(apart(a, again, size_t(SR / 4), 0, a.size() / 2) < -200, who + "played again it is the same, to the sample");
        // by its loudness, a tenth of a second at a time: a wave a few degrees round is the same slide
        struct { double sr; int block; const char* name; } const hosts[] = {
            { 48000, 64, "blocks of 64" }, { 48000, 441, "blocks of 441" }, { 44100, 256, "44.1 kHz" }, { 96000, 512, "96 kHz" } };
        for (const auto& h : hosts) {
            Studio o; o.prepare(h.sr, h.block); (void)o.setSong(s);
            const auto b = take(o, h.sr, h.block, 6);
            double off = 0;
            for (int i = 0; i < 59; ++i) {
                const double p = power(a, size_t(i * SR / 10), size_t(SR / 10)), q = power(b, size_t(i * h.sr / 10), size_t(h.sr / 10));
                if (p > 1e-6) off = std::max(off, std::fabs(10 * std::log10((q + 1e-12) / p)));
            }
            check(off < 2, who + "at " + h.name + " it is as loud throughout (" + std::to_string(off) + " dB)");
        }
    }
    std::printf(failures ? "%d failed\n" : "slides: all passed\n", failures);
    return failures != 0;
}
