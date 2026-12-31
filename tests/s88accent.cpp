// A drum struck hard by a hand is an accent (Engine::hardAccent, the Mac drum machines): with the ACCENT knob at 0 it is the ordinary
// note of its velocity, sample for sample; at full it is louder and sharper from the note's own sample; a softer note never is one;
// with nothing set, no hand's note is. As MIDI and as the page's pads, and in blocks of 1, 64 and 517.
#include "../src/stellate88/Studio.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <string>
#include <vector>

using namespace s88;

namespace {
int failures = 0;
void check(bool ok, const std::string& what, double got = 0) { std::printf("%s %s (%.3f)\n", ok ? "ok  " : "FAIL", what.c_str(), got); if (!ok) ++failures; }
constexpr double SR = 48000;
constexpr int N = 48000, AT = 1034; // (AT: where the note is: the start of a block of 517, inside one of 64)

std::string song(int model, int accent) {
    return "{\"v\":5,\"tracks\":[{\"mode\":3,\"midiCh\":1,\"kit\":[{\"algo\":11,\"filter\":0,\"level\":60,\"note\":60,\"accent\":" + std::to_string(accent) + ",\"ops\":[{\"type\":\"DRUM\",\"wave\":" + std::to_string(model) +
           ",\"level\":100,\"env\":{\"a\":0,\"d\":300,\"s\":0,\"r\":300}}]}]}],\"mix\":{\"limiter\":0,\"consoleOn\":0}}";
}
enum How { MIDI, PAGE };
std::vector<float> play(int model, int accent, int hard, int vel, int block, How how) {
    Studio studio; studio.prepare(SR, std::max(64, block)); studio.setSong(song(model, accent)); studio.idle();
    Engine& e = studio.engine(); e.hardAccent.store(hard);
    std::vector<float> out, L((size_t) block), R((size_t) block);
    { std::vector<float> l(64), r(64); e.process(l.data(), r.data(), nullptr, 64); studio.idle(); } // (the song is taken)
    for (int at = 0; at < N; at += block) {
        MidiEvent ev { AT - at, 0x90, 36, uint8_t(vel) }; const bool now = AT >= at && AT < at + block;
        if (how == PAGE && now) { Command c { Command::LiveNoteOn }; c.b = 36; c.c = vel; studio.command(c); }
        e.process(L.data(), R.data(), nullptr, block, &ev, how == MIDI && now ? 1 : 0);
        out.insert(out.end(), L.begin(), L.end());
    }
    return out;
}
double rms(const std::vector<float>& x) { double s = 0; for (float v : x) s += double(v) * v; return std::sqrt(s / double(x.size())); }
double dB(double v) { return 20 * std::log10(std::max(v, 1e-12)); }
double apart(const std::vector<float>& a, const std::vector<float>& b) { double m = 0; for (size_t i = 0; i < std::min(a.size(), b.size()); ++i) m = std::max(m, double(std::fabs(a[i] - b[i]))); return m; }
int first(const std::vector<float>& x) { for (size_t i = 0; i < x.size(); ++i) if (std::fabs(x[i]) > 1e-5f) return int(i); return -1; }
} // namespace

int main() {
    const struct { const char* name; int model; } drums[] = { { "boom kick", DR_BOOM_KICK }, { "boom snare", DR_BOOM_SNARE }, { "club kick", DR_CLUB_KICK }, { "club snare", DR_CLUB_SNARE }, { "clap", DR_CLAP }, { "closed hat", DR_CLOSEDHAT } };
    for (const auto& d : drums) for (How how : { MIDI, PAGE }) {
        std::vector<float> whole;
        for (int block : { 1, 64, 517 }) {
            const std::string what = std::string(d.name) + (how == MIDI ? ", MIDI" : ", its pad") + ", blocks of " + std::to_string(block);
            const auto plain = play(d.model, 0, 0, 120, block, how), zero = play(d.model, 0, 112, 120, block, how), full = play(d.model, 100, 112, 120, block, how);
            check(rms(plain) > 1e-4, what + ": it sounds, dB", dB(rms(plain)));
            check(apart(plain, zero) == 0, what + ": at 0 it is the ordinary note", apart(plain, zero));
            const double lift = dB(rms(full) / rms(zero)); check(lift > 3, what + ": at full it is louder, dB", lift);
            check(std::abs(first(full) - first(zero)) <= 2, what + ": it starts with its drum", first(full) - first(zero));
            check(apart(play(d.model, 0, 112, 111, block, how), play(d.model, 100, 112, 111, block, how)) == 0, what + ": at 111 the knob does nothing");
            check(apart(play(d.model, 0, 0, 120, block, how), play(d.model, 100, 0, 120, block, how)) == 0, what + ": with no rule set it is no accent");
            if (how == MIDI) { if (whole.empty()) whole = full; else check(std::fabs(dB(rms(full) / rms(whole))) < .2, what + ": as loud as in blocks of 1, dB", dB(rms(full) / rms(whole))); }
        }
    }
    std::printf(failures ? "%d failed\n" : "all is well\n", failures);
    return failures ? 1 : 0;
}
