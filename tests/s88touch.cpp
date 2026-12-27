// THE TOUCH (Touch.h, docs/PLAYER.md): strokes that differ, held notes that move, and all of it the song's: the same in any block, at any
// rate, from any bar, after a stop, and round a loop whoever turns it.
#include "../src/stellate88/Hand.h"
#include "../src/stellate88/Performer.h"
#include "../src/stellate88/Studio.h"
#include "../src/stellate88/Touch.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <string>
#include <utility>
#include <vector>

using namespace s88;
using Sound = std::vector<float>;
namespace {
int failures = 0;
void check(bool ok, const std::string& what, double got) { std::printf("%s %s (%.4g)\n", ok ? "ok  " : "FAIL", what.c_str(), got); if (!ok) ++failures; }
struct Player { const char* type; int wave, player, mode = 0, tremolo = 50, level = 90; const char* set = nullptr; }; // (set: the operator's knobs, where the test is of a preset's)
std::string num(double v) { return std::to_string(v); }
std::string num(int v) { return std::to_string(v); }
std::string note(double s, int n, double l, int v = 90) { const int at = int(std::floor(s)); return "{\"s\":" + num(at) + ",\"o\":" + num(int(std::lround((s - at) * 100))) + ",\"n\":" + num(n) + ",\"l\":" + num(l) + ",\"v\":" + num(v) + "}"; }
std::string clipNote(double t, int n, double l, int v = 90) { return "{\"t\":" + num(t / 4) + ",\"dur\":" + num(l / 4) + ",\"pitch\":" + num(n) + ",\"vel\":" + num(v) + "}"; }
std::string patch(const Player& p) {
    return "{\"name\":\"T\",\"algo\":11,\"filter\":0,\"level\":" + num(p.level) + ",\"player\":" + num(p.player) + ",\"ops\":[{\"type\":\"" + p.type + "\",\"wave\":" + num(p.wave) + (p.set ? std::string(p.set) + "}]}" : ",\"snap\":" + num(p.tremolo) +
        ",\"pos\":80,\"posY\":64,\"level\":100,\"cons\":" + num(std::string(p.type) == "PHYS" && kind::sectionOf(p.wave) ? 60 : 45) + ",\"env\":{\"a\":5,\"d\":400,\"s\":100,\"r\":60}}]}");
}
// sound: a second sound the section plays, or none; clip: the notes are a free clip's, in beats, and `notes` is its list
std::string song(const Player& p, const std::string& notes, int bars, const Player* sound = nullptr, bool clip = false, const std::string& extra = "") {
    return "{\"v\":4,\"name\":\"T\",\"bpm\":120,\"swing\":50,\"key\":0,\"scale\":\"MINOR\",\"master\":80,\"seed\":7,\"tracks\":[{\"name\":\"A\",\"mode\":" + num(p.mode) +
        ",\"level\":80,\"pan\":0,\"follow\":\"OFF\"" + extra + ",\"patch\":" + patch(p) + (sound ? ",\"sounds\":[{\"patch\":" + patch(*sound) + "}]" : "") +
        (clip ? ",\"free\":true,\"freeKind\":\"MIDI\",\"timeBase\":\"BEATS\",\"freeClips\":[{\"id\":\"c\",\"name\":\"C\",\"start\":0,\"dur\":" + num(bars * 4) + ",\"rate\":1,\"notes\":[" + notes + "]}]" : std::string()) +
        ",\"patterns\":[{\"name\":\"A\",\"len\":" + num(bars * 16) + ",\"notes\":[" + (clip ? "" : notes) + "],\"lanes\":[]}]}],"
        "\"scenes\":[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[0]}],\"sections\":[{\"scene\":\"s1\",\"bars\":" + num(bars) + (sound ? ",\"pc\":[1]" : "") + "}],"
        "\"fx\":[{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}],\"mix\":{\"glue\":0,\"tape\":0,\"limiter\":0,\"monoBass\":0}}";
}
struct Rig {
    Studio st; int block; double sr, at = -1, round = 1e18; Sound out; std::vector<StrokeLogEntry> hits; std::vector<NoteLogEntry> struck;
    Rig(const std::string& text, int b = 64, double rate = 48000) : block(b), sr(rate) {
        st.prepare(sr, b); if (!st.setSong(text)) check(false, "the song is read", 0);
        hits.reserve(4096); struck.reserve(4096); st.engine().strokeLog = &hits; st.engine().noteLog = &struck; st.engine().locate(0);
        run(.3); clear();
    }
    void clear() { out.clear(); hits.clear(); struck.clear(); }
    void play() { (void)st.command({ Command::Play }); }
    void stop() { (void)st.command({ Command::Stop }); }
    void step() {
        Sound l(size_t(block), 0.f), r(size_t(block), 0.f);
        if (at >= 0) { st.engine().setHostClock(true, 120, std::fmod(at, round)); at += block / sr * 8; }
        st.engine().process(l.data(), r.data(), nullptr, block); out.insert(out.end(), l.begin(), l.end());
    }
    void run(double secs) { for (size_t end = out.size() + size_t(secs * sr); out.size() < end;) step(); } // (at: a host's place, in sixteenths; under 0 the engine's own clock)
    double loud(double from, double secs) const {
        double s = 1e-14; const size_t a = size_t(from * sr), n = size_t(secs * sr);
        for (size_t i = a; i < a + n && i < out.size(); ++i) s += double(out[i]) * out[i];
        return 10 * std::log10(s / double(n));
    }
    // the sharpest corner in a stretch: its third difference, which a click has and a wave does not
    double corner(double from, double secs) const {
        double d = 0;
        for (size_t i = size_t(from * sr) + 3, e = std::min(out.size(), size_t((from + secs) * sr)); i < e; ++i) d = std::max(d, std::fabs(double(out[i]) - 3. * out[i - 1] + 3. * out[i - 2] - out[i - 3]));
        return d;
    }
};
// the furthest apart two takes are in any 25 ms, from here on for so long
double apart(const Rig& a, double fromA, const Rig& b, double fromB, double secs) {
    double d = 0;
    for (double t = 0; t < secs; t += .025) { const double x = a.loud(fromA + t, .025), y = b.loud(fromB + t, .025); if (std::max(x, y) > -60) d = std::max(d, std::fabs(x - y)); }
    return d;
}
// every number of a stroke, each in its own place
constexpr int FIELDS = 11;
void fields(const touch::Stroke& h, double* g) { const double all[FIELDS] = { double(h.on), h.force, h.hard, h.place, double(h.weak), h.wet, h.length, double(h.dice), h.carry, h.deep, h.peak }; std::copy(all, all + FIELDS, g); }
// how far apart two lists of strokes are in any of them; 99 where there are not as many, or not the same keys. Seconds and what is worked out from them may be a hair apart
double differ(const std::vector<StrokeLogEntry>& a, const std::vector<StrokeLogEntry>& b, size_t fromA = 0, size_t fromB = 0, size_t many = 0) {
    if (!many) { if (a.size() - fromA != b.size() - fromB) return 99; many = a.size() - fromA; }
    if (!many || a.size() < fromA + many || b.size() < fromB + many) return 99;
    double d = 0;
    for (size_t i = 0; i < many; ++i) {
        const auto &p = a[fromA + i], &q = b[fromB + i]; double x[FIELDS], y[FIELDS]; fields(p.hit, x); fields(q.hit, y);
        if (p.n != q.n) return 99;
        for (int k = 0; k < FIELDS; ++k) d = std::max(d, std::fabs(x[k] - y[k]));
    }
    return d;
}
std::vector<Player> all() {
    return { { "PIANO", 0, 50 }, { "STRUCK", 7, 50 }, { "GUITAR", 1, 50 }, { "PHYS", 13, 50 }, { "BRASS", 0, 50, 1 }, { "WIND", 10, 50, 1 }, { "HAND", kind::HAND_SURDO, 50 },
             { "PHYS", kind::PHYS_SECTIONS, 100 }, { "PHYS", kind::PHYS_SECTIONS + 2, 100, 0, 85 } };
}
// (the bank's own violin: a bow's place, its speed and its slow start are what a turning bow costs it)
const char* const VIOLIN = ",\"level\":100,\"pos\":40,\"posY\":66,\"posZ\":94,\"damp\":18,\"snap\":0,\"cons\":100,\"breath\":40,\"dens\":62,\"env\":{\"a\":24,\"d\":300,\"s\":100,\"r\":165}";
std::string named(const Player& p) { return std::string(p.type) + " " + num(p.wave) + (p.tremolo > 50 ? " (tremolo)" : ""); }
// How much louder a sound is for having a player: some two hundred strokes of its players against as many of the bare sound, at six keys, dB: the
// mean of their decibels, and of their power. A player moves each stroke; were he to move the mean, every mix would move with it
std::pair<double, double> louder(const Player& p, int vel, int strokes = 12) {
    constexpr int TRACKS = 24, BARE = 6; static const int keys[] = { 48, 60, 67, 55, 72, 64 }; const int block = 128, on = 96, off = 88;
    std::string tracks; for (int t = 0; t < TRACKS; ++t) { Player q = p; if (t < BARE) q.player = 0; tracks += std::string(t ? "," : "") + "{\"name\":\"A\",\"mode\":0,\"level\":80,\"pan\":0,\"patch\":" + patch(q) + "}"; }
    Studio st; st.prepare(48000, block); if (!st.setSong("{\"v\":4,\"bpm\":120,\"seed\":7,\"tracks\":[" + tracks + "],\"fx\":[{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}],\"mix\":{\"glue\":0,\"tape\":0,\"limiter\":0,\"monoBass\":0}}")) return { 99, 99 };
    Engine& e = st.engine(); Sound L(block), R(block); std::vector<Sound> each(TRACKS * 2, Sound(block)); std::vector<float*> outs(size_t(numTracks) * 2, nullptr); for (size_t i = 0; i < each.size(); ++i) outs[i] = each[i].data();
    double power[TRACKS] = {}, sums[TRACKS] = {}, now[TRACKS] = {};
    const auto run = [&](int blocks, bool listen) { for (int i = 0; i < blocks; ++i) { e.process(L.data(), R.data(), outs.data(), block); if (listen) for (int t = 0; t < TRACKS; ++t) for (float x : each[size_t(t) * 2]) now[t] += double(x) * double(x); } };
    run(80, false);
    for (int i = 0; i < strokes; ++i) { for (int t = 0; t < TRACKS; ++t) (void)e.noteOn(t, keys[t % BARE], vel); run(on, true); for (int t = 0; t < TRACKS; ++t) { e.noteOff(t, keys[t % BARE]); power[t] += now[t]; sums[t] += 10 * std::log10(now[t] + 1e-14); now[t] = 0; } run(off, false); }
    double heard = 0, given = 0;
    for (int t = BARE; t < TRACKS; ++t) heard += (sums[t] - sums[t % BARE]) / strokes / (TRACKS - BARE);
    for (int k = 0; k < BARE; ++k) { double q = 0; for (int t = k + BARE; t < TRACKS; t += BARE) q += power[t] / (TRACKS / BARE - 1); given += 10 * std::log10((q + 1e-14) / (power[k] + 1e-14)) / BARE; }
    return { heard, given };
}
}
int main(int argc, char** argv) {
    std::string notes, chords;
    for (int i = 0; i < 24; ++i) notes += (i ? "," : "") + note(i * 2, 60, 1.6);
    for (int i = 0; i < 12; ++i) for (int k : { 67, 60, 64 }) chords += (chords.empty() ? "" : ",") + note(i * 4, k, 4); // (each let go as the next lands)
    // ---- PLAYER 0 is the engine as it was before there was a touch: these are its levels (run with "print" to write them out)
    {
        const std::vector<std::vector<double>> was = {
            { -33.668, -35.691, -33.600, -35.650, -33.915, -35.726, -33.443, -35.770 },
            { -30.435, -27.566, -28.098, -27.264, -28.201, -27.357, -27.542, -26.983 },
            { -28.825, -38.124, -28.719, -37.467, -28.572, -37.423, -28.862, -38.897 }, // (a string plucked again has no jump in it, 27 December 2026)
            { -22.140, -20.056, -21.919, -19.681, -21.658, -20.087, -21.985, -19.717 },
            { -46.960, -46.753, -46.804, -46.859, -46.804, -46.856, -46.742, -46.770 }, // (brass without its click, 27 December 2026)
            { -37.756, -37.248, -37.797, -36.971, -37.002, -37.771, -36.675, -37.311 },
            { -26.717, -31.389, -26.371, -31.898, -26.731, -30.933, -26.588, -30.781 },
            { -11.977, -9.971, -11.153, -10.601, -12.328, -8.903, -10.878, -10.500 }, // (the violins' body was evened, 26 December 2026)
            { -22.124, -19.558, -19.495, -19.671, -19.600, -20.160, -20.725, -19.841 },
        };
        const bool print = argc > 1 && !std::strcmp(argv[1], "print");
        size_t i = 0; double most = 0;
        for (Player p : all()) {
            p.player = 0; Rig r(song(p, p.mode ? notes : chords, 3)); r.play(); r.run(2);
            if (print) std::printf("{ ");
            for (size_t k = 0; k < 8; ++k) { const double x = r.loud(double(k) * .25, .1); if (print) std::printf("%s%.3f", k ? ", " : "", x); else most = std::max(most, i < was.size() && k < was[i].size() ? std::fabs(was[i][k] - x) : 99); }
            if (print) std::printf(" },\n");
            ++i;
        }
        if (print) return 0;
        check(most < .01, "PLAYER 0 is as it was before there was a touch, dB apart at most", most);
    }
    for (const Player& p : { Player { "PIANO", 0, 50 }, { "STRUCK", 0, 50 }, { "STRUCK", 7, 50 }, { "STRUCK", 15, 50 }, { "GUITAR", 0, 50 }, { "GUITAR", 2, 50 }, { "PHYS", 13, 50 }, { "PHYS", 9, 100, 0, 50, 90, VIOLIN }, { "PHYS", 29, 50 }, { "BRASS", 0, 50 }, { "WIND", 1, 50 }, { "WIND", 10, 50 }, { "HAND", kind::HAND_SURDO, 50 }, { "HAND", kind::HAND_KENONG, 50 } })
        for (int vel : { 40, 80, 115 }) { const auto d = louder(p, vel); check(std::fabs(d.first + d.second) / 2 < .3, named(p) + ": a player makes it neither louder nor softer, two hundred strokes at " + num(vel) + ", dB: their mean " + num(d.first).substr(0, 5) + ", their power's " + num(d.second).substr(0, 5), (d.first + d.second) / 2); }
    for (Player p : all()) {
        const std::string who = named(p) + ": ";
        double none = 0, some = 0;
        for (int on = 0; on < 2; ++on) { // ten strokes alike on the page: how far their loudness goes
            Player q = p; q.player = on ? p.player : 0; Rig r(song(q, notes, 3)); r.play(); r.run(3); double lo = 99, hi = -99;
            for (int i = 1; i < 11; ++i) { const double v = r.loud(i * .25, .2); lo = std::min(lo, v); hi = std::max(hi, v); }
            (on ? some : none) = hi - lo;
            check(lo > -50 && hi < 0, who + (on ? "with a player" : "without one") + " all ten sound, dB the softest", lo);
        }
        check(some > .7 && some > none, who + "ten strokes alike on the page are not alike, dB from the softest to the loudest", some);
        const std::string text = song(p, p.mode ? notes : chords, 3);
        Rig a(text); a.play(); a.run(5.9);
        check(a.hits.size() == size_t(p.mode ? 24 : 36), who + "every note is one stroke", double(a.hits.size()));
        // the strokes themselves are the same whatever the block and the rate, and so is what is heard but for the ear's own millisecond
        struct { int block; double sr; } ways[] = { { 441, 48000 }, { 32, 44100 }, { 1024, 44100 }, { 128, 96000 } };
        double strokes = 0, heard = 0, onsets = 0, always = 0; // (always: what the model itself makes of another rate)
        Player q = p; q.player = 0; const std::string bare = song(q, p.mode ? notes : chords, 3); Rig a0(bare); a0.play(); a0.run(5.9);
        for (const auto& w : ways) {
            Rig b0(bare, w.block, w.sr); b0.play(); b0.run(5.9); for (int i = 0; i < 11; ++i) always = std::max(always, std::fabs(a0.loud(i * .5 + .05, .4) - b0.loud(i * .5 + .05, .4)));
            Rig b(text, w.block, w.sr); b.play(); b.run(5.9); strokes = std::max(strokes, differ(a.hits, b.hits));
            for (int i = 0; i < 11; ++i) heard = std::max(heard, std::fabs(a.loud(i * .5 + .05, .4) - b.loud(i * .5 + .05, .4)));
            for (size_t i = 0; i < std::min(a.hits.size(), b.hits.size()); ++i) onsets = std::max(onsets, std::fabs(double(a.hits[i].at - a.hits[0].at) / a.sr - double(b.hits[i].at - b.hits[0].at) / b.sr) * 1000);
        }
        check(strokes < 1e-4, who + "the same strokes at other blocks and rates, the furthest apart in any number", strokes);
        check(onsets < .06, who + "at the same moments, ms", onsets);
        check(heard < 1 + always, who + "and as loud, dB apart in any note; without a player " + num(always).substr(0, 4), heard);
        // from the second bar; stopped and played again; and round a loop, by the host and by us
        const size_t bar = p.mode ? 8 : 12;
        Rig later(text); later.at = 16; later.run(3.5);
        check(differ(a.hits, later.hits, bar + bar / 4, bar / 4, 12) < 1e-6, who + "from the second bar the strokes are those from the top, once there is one before them", differ(a.hits, later.hits, bar + bar / 4, bar / 4, 12));
        Rig twice(text); twice.play(); twice.run(1.1); twice.stop(); twice.run(.02); twice.clear(); twice.play(); twice.run(5.9);
        check(differ(a.hits, twice.hits) == 0, who + "stopped and played again, the first stroke and all the rest are the same", differ(a.hits, twice.hits));
        Rig ours(text), host(text), odd(text, 441); ours.play(); ours.run(17.9); host.at = odd.at = 0; host.round = odd.round = 48; host.run(17.9); odd.run(17.9);
        const size_t pass = a.hits.size();
        check(differ(ours.hits, host.hits, 0, 0, 3 * pass - bar / 4) < 1e-4, who + "a host's loop is the same as ours, all three times round", differ(ours.hits, host.hits, 0, 0, 3 * pass - bar / 4));
        check(differ(ours.hits, odd.hits, 0, 0, 3 * pass - bar / 4) < 1e-4, who + "and in the host's blocks of 441", differ(ours.hits, odd.hits, 0, 0, 3 * pass - bar / 4));
        check(differ(ours.hits, ours.hits, 0, pass, pass) > .1, who + "and no two times round are alike", differ(ours.hits, ours.hits, 0, pass, pass));
        check(differ(a.hits, ours.hits, 0, 0, pass) == 0, who + "the first is what an export has", 0);
    }
    { // a hundredth of a player is all but none: nothing jumps as he comes in (a bar once gave twice as much under the mallet, and lost 10 dB)
        std::string one; for (int i = 0; i < 6; ++i) one += (i ? "," : "") + note(i * 5, 57 + 4 * (i % 4), 4);
        const std::pair<const char*, std::vector<int>> kinds[] = { { "PIANO", { 0, 1 } }, { "STRUCK", { 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15 } }, { "GUITAR", { 0, 1, 3, 9, 14 } },
            { "PHYS", { 13, 15, 29, 43, 44, 45 } }, { "HAND", { kind::HAND_SURDO, kind::HAND_KENDANG, kind::HAND_SARON, kind::HAND_KENONG } }, { "BRASS", { 0, 2, 5 } }, { "WIND", { 0, 2, 8, 10 } } };
        for (const auto& [type, waves] : kinds) for (int w : waves) {
            const bool blown = std::string(type) == "BRASS" || std::string(type) == "WIND";
            Rig none(song({ type, w, 0, blown }, one, 2)), hint(song({ type, w, 1, blown }, one, 2)); double most = 0, softest = 0;
            for (Rig* r : { &none, &hint }) { r->play(); r->run(3.8); }
            for (int i = 0; i < 6; ++i) { most = std::max(most, std::fabs(none.loud(i * .625, .5) - hint.loud(i * .625, .5))); softest = std::min(softest, hint.loud(i * .625, .5)); }
            check(most < 1 && softest > -60, std::string(type) + " " + num(w) + ": a hundredth of a player is all but none, dB a note at most", most);
        }
    }
    { // PLAYER turned up under a note that sounds, and down again: no click, and at nothing it is nothing
        for (const Player& p : { Player { "PHYS", 13, 0 }, { "PHYS", kind::PHYS_SECTIONS, 0 }, { "PHYS", kind::PHYS_SECTIONS + 2, 0, 0, 85 }, { "BRASS", 0, 0, 1 }, { "WIND", 1, 0, 1 }, { "PHYS", 9, 0, 1 } }) {
            Player full = p; full.player = std::string(p.type) == "PHYS" && p.wave != 13 ? 100 : 50; Rig r(song(p, "", 1)), plain(song(p, "", 1)); const std::string who = named(p);
            for (Rig* x : { &r, &plain }) { (void)x->st.engine().noteOn(0, 60, 90); x->run(1); }
            (void)r.st.setSong(song(full, "", 1)); (void)plain.st.setSong(song(p, "", 1)); r.run(1); plain.run(1);
            const double usual = std::max(r.corner(.5, .5), r.corner(1.1, .9)), as = r.corner(1, .05); // (before, and once he is there)
            check(as < 1.25 * usual && r.loud(1, .05) > -50, who + ": a player comes in under a held note without a click, times the sharpest corner before or after", as / usual);
            check(r.loud(1.2, .7) > plain.loud(1.2, .7) - 8 && r.loud(1.2, .7) < plain.loud(1.2, .7) + 8, who + ": and it goes on sounding, dB from the one left alone", r.loud(1.2, .7) - plain.loud(1.2, .7));
        }
    }
    { // short chords on reeds: every note sounds, however short, and lasts as long as without a player
        for (int w : { 13, 15 }) {
            std::string page; for (int i = 0; i < 6; ++i) for (int n : { 60, 64, 67, 72 }) page += (page.empty() ? "" : ",") + note(i * 2 + 2, n, w == 13 ? .4 : .8); // (the other hardly speaks in 50 ms)
            Rig on(song({ "PHYS", w, 50 }, page, 1)), off(song({ "PHYS", w, 0 }, page, 1)); double most = 0;
            for (Rig* x : { &on, &off }) { x->play(); x->run(2); }
            for (int i = 0; i < 6; ++i) most = std::max(most, off.loud((i * 2 + 2) * .125, .2) - on.loud((i * 2 + 2) * .125, .2));
            check(most < 4 && on.hits.size() == 24, "PHYS " + num(w) + ": a short chord sounds with a player as without, dB softer at most", most);
        }
        // the gates themselves: three fingers, each note's end as far behind its beginning as the first's
        Rig r(song({ "PHYS", 13, 100 }, chords, 3, nullptr, false, ",\"midiPort\":1"), 32); r.play(); std::vector<double> on(128, -1); double least = 9, most = 0, first = 9, last = 0; int n = 0; std::vector<int> vels;
        while (r.out.size() < size_t(5.5 * r.sr)) {
            const double t0 = double(r.out.size()); r.step();
            const Engine::MidiOut* e = nullptr; const int many = r.st.engine().midiOut(e);
            for (int i = 0; i < many; ++i, ++e) {
                const int kind = e->b[0] & 0xF0, key = e->b[1]; const double t = (t0 + e->offset) / r.sr;
                if (kind == 0x90) { on[size_t(key)] = t; vels.push_back(e->b[2]); const double into = std::fmod(t + .01, .5); first = std::min(first, into); last = std::max(last, into); }
                else if (kind == 0x80 && on[size_t(key)] >= 0) { const double held = t - on[size_t(key)]; least = std::min(least, held); most = std::max(most, held); ++n; }
            }
        }
        check(n > 20 && last - first > .008 && last - first < .045, "a chord's fingers land one after the other, and MIDI out has them so, ms", (last - first) * 1000);
        check(most - least < .047 && least > .44, "and each is as long as it was written but where the same key is wanted again, s", least);
        int lo = 127, hi = 0; for (int v : vels) { lo = std::min(lo, v); hi = std::max(hi, v); }
        check(hi - lo > 6, "and struck as hard as he strikes them, from the softest to the hardest", hi - lo);
    }
    { // a section: a tremolo has its strokes with a player as without; a turn of the bow is no click
        for (int w = 0; w < 4; ++w) {
            const auto waver = [&](int player, int tremolo) { // how far the level goes up and down in 20 ms steps, dB, over the first half second
                Rig r(song({ "PHYS", kind::PHYS_SECTIONS + w, player, 0, tremolo }, note(0, 55 - 7 * w, 30), 2)); r.play(); r.run(1); double was = 0, s = 0;
                for (int i = 5; i < 30; ++i) { const double v = r.loud(i * .02, .02); if (i > 5) s += std::fabs(v - was); was = v; }
                return s / 24;
            };
            const double plain = waver(0, 100), with = waver(100, 100), held_ = waver(100, 50);
            check(with > .6 * plain && with > 1.2 * held_, "section " + num(w) + ": a tremolo trembles from its start with a player, dB a step; without one " + num(plain).substr(0, 4) + ", a held note " + num(held_).substr(0, 4), with);
            Rig r(song({ "PHYS", kind::PHYS_SECTIONS + w, 100 }, note(0, 55 - 7 * w, 126), 8)), off(song({ "PHYS", kind::PHYS_SECTIONS + w, 0 }, note(0, 55 - 7 * w, 126), 8)); r.play(); off.play(); r.run(12); off.run(12);
            double usual = 0, worst = 0; std::vector<double> c; for (int i = 0; i < 1100; ++i) c.push_back(r.corner(.5 + i * .01, .01));
            for (double x : c) { usual += x / double(c.size()); worst = std::max(worst, x); }
            double usual0 = 0, worst0 = 0; c.clear(); for (int i = 0; i < 1100; ++i) c.push_back(off.corner(.5 + i * .01, .01)); for (double x : c) { usual0 += x / double(c.size()); worst0 = std::max(worst0, x); }
            check(worst / usual < 1.5 * worst0 / usual0 + 1, "section " + num(w) + ": no corner as the bows turn, the sharpest against the usual; without a player " + num(worst0 / usual0).substr(0, 4), worst / usual);
        }
    }
    { // a sound with no player on a track that has one keeps the page's order, and one with a player on a track that has none does not
        const Player with { "GUITAR", 1, 50 }, none { "GUITAR", 1, 0 };
        // (the second chord's: the first is found in order. In one of a hundredth of a player the fingers are together, to the sample)
        const auto keys = [&](const Player& track, const Player& sound) { Rig r(song(track, chords, 3, &sound)); r.st.engine().setMode(1); r.play(); r.run(.9); return r.struck.size() >= 6 ? r.struck[3].n * 10000 + r.struck[4].n * 100 + r.struck[5].n : 0; };
        const int silent = keys(none, none);
        check(keys(with, none) == silent, "a sound with no player on a track that has one is played as it always was", keys(with, none));
        check(keys(none, with) == 606467, "and one that has, on a track that has none, from the bottom up", keys(none, with));
    }
    { // a clip's notes have places as a pattern's have: the same strokes, in any block
        std::string clip; for (int i = 0; i < 12; ++i) for (int k : { 67, 60, 64 }) clip += (clip.empty() ? "" : ",") + clipNote(i * 4, k, 4);
        const Player p { "PIANO", 0, 50 }; Rig a(song(p, clip, 3, nullptr, true)), b(song(p, clip, 3, nullptr, true), 441), written(song(p, chords, 3));
        for (Rig* r : { &a, &b, &written }) { r->play(); r->run(5.4); }
        check(differ(a.hits, b.hits) < 1e-4, "a clip's strokes are the same in any block", differ(a.hits, b.hits));
        const auto byKey = [](Rig& r) { for (size_t i = 0; i + 3 <= r.hits.size(); i += 3) std::sort(r.hits.begin() + long(i), r.hits.begin() + long(i + 3), [](const auto& x, const auto& y) { return x.n < y.n; }); };
        byKey(a); byKey(written); // (a pattern's fingers land one after the other, a clip's where they were recorded)
        check(differ(a.hits, written.hits) < 1e-3, "and are the pattern's", differ(a.hits, written.hits));
        double level = 0; for (int i = 0; i < 10; ++i) level = std::max(level, std::fabs(a.loud(i * .5 + .05, .4) - b.loud(i * .5 + .05, .4)));
        check(level < 1 && a.loud(.05, .4) > -50, "and sound as loud, dB apart", level);
    }
    { // the touch itself, to the last bit: a chord's notes in either order, a later start, another take, whatever was played before
        const auto hits = [](int from, bool upside, bool before) {
            Performer p; std::vector<double> got(size_t(40 * 3 * FIELDS), 0.); const Throw d { 12345, .4f, 8, 0 };
            if (before) for (int i = 0; i < 9; ++i) { Throw e = d; e.at = i * 3; (void)p.press(uint64_t(i * 700), 48000, 1, i % 4, 50 + i, .7f, false, false, e); }
            if (before) p = {};
            for (int i = from; i < 40; ++i) for (int k = 0; k < 3; ++k) {
                const int j = upside ? 2 - k : k; Throw e = d; e.at = i * 1.5;
                fields(p.press(uint64_t(9000 + i * 9000 + k * 200), 48000, 1, j, 60 + 4 * j, .7f, false, false, e).hit, &got[size_t((i * 3 + j) * FIELDS)]);
            }
            return got;
        };
        const auto most = [](const std::vector<double>& a, const std::vector<double>& b, size_t from) { double d = 0; for (size_t i = from * 3 * FIELDS; i < a.size(); ++i) d = std::max(d, std::fabs(a[i] - b[i])); return d; };
        const auto top = hits(0, false, false);
        check(most(top, hits(0, true, false), 0) < 1e-3, "a chord is the same stroke in whatever order its notes come, from the first, every number of it", most(top, hits(0, true, false), 0));
        // (what still moves from the stroke before is all that a later start cannot know, on its first chord)
        check(most(top, hits(18, false, false), 19) == 0, "and a later start gives the strokes a start from the top does", most(top, hits(18, false, false), 19));
        check(most(top, hits(0, false, true), 0) == 0, "and nothing of another take is left in them", most(top, hits(0, false, true), 0));
        check(most(top, std::vector<double>(top.size(), 0.), 39) > .1, "(and they are not nothing)", 0);
    }
    { // a bellows turns by the song, never by a leap, and wherever it is asked for
        double most = 0, was = 0; int turns = 0; bool in = false;
        for (int i = 0; i < 60000; ++i) { const auto h = touch::bellows(77, i * .0002, 2.5f); if (i) { most = std::max(most, std::fabs(double(h.push) - was)); turns += h.in != in; } was = h.push; in = h.in; }
        check(turns >= 11 && turns <= 13 && most < 1.2, "twelve lengths of a bellows, and no leap in half a millisecond, dB", most);
        for (double at : { -5., 1e19, -1e300 }) check(std::fabs(touch::bellows(77, at, 2.5f).push) < 20, "a bellows asked for nowhere is a bellows, dB", touch::bellows(77, at, 2.5f).push);
        // a key played by hand between two blocks, or in the middle of a tune, does not move it
        const Player p { "PHYS", 13, 100 }; const std::string held_ = note(0, 60, 60);
        Rig a(song(p, held_, 4)), b(song(p, held_, 4)); for (Rig* r : { &a, &b }) { r->play(); r->run(2); }
        (void)b.st.engine().noteOn(0, 84, 1); b.st.engine().noteOff(0, 84); a.run(4); b.run(4);
        check(apart(a, 2.6, b, 2.6, 3.2) < .5, "a key played by hand does not move the bellows under a held note, dB apart", apart(a, 2.6, b, 2.6, 3.2));
        double level = 0; for (float x : b.out) level = std::max(level, double(std::fabs(x)));
        check(level > .001 && level < 4, "and what is heard is a sound", level);
    }
    std::printf(failures ? "%d failed\n" : "touch: all passed\n", failures);
    return failures != 0;
}
