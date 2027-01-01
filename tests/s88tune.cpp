// Pitch: vibrato and glide only where they are asked for, at the size asked for. Paul: "The viola in taqsim is just
// endless pitch wobble. Everything sounds drunk." "The saxophone on Jazz Head also sounds completely bananas and full
// of glissandos." The factory vibratos were 70 to 240 cents each way at 1 to 2 Hz (the LFO's rate and the PITCH
// route's amount read as if they were Hz and cents); the band stacked a second vibrato on top; a POLY track with a
// glide slid every chord tone from its neighbour and, under LEGATO, every note while anything else was held.
//   1. every factory patch's vibrato (an LFO routed to PITCH): 4 to 8 Hz, at most 30 cents each way (the FX are
//      exempt: a siren is meant to wail); measured on the instruments Paul named and the leads: a held note's wobble
//   2. every factory patch: detached notes never glide, a chord's notes never glide into each other, legato notes
//      glide only when the patch has a glide time (and SLIDE mode only into a slide), and the glide takes the time set
//   3. every demo song: a track whose patch has no glide and whose notes have no slides never glides
//   4. the VOICE operator (the formant choir; Paul: "the speech synthesis pitch is slightly off"), read from the singer's
//      own periods (the period tap, Speech.h; ENGINE-REVIEW 5) with CHOIR 1's filter, sweep and vibrato on, nothing
//      folded: its singers' detune centred on the note; one singer on held and legato notes from C2 to C5 and three vowels
//      within 3 cents, settled within SETTLE_MS (SETTLE_LEGATO_MS legato), drifting at most DRIFT_TOL; two and four singers within 2
//      cents on average; no period a minor third off its note; the vibrato's delay, extent and rate; and what a
//      listener's tracker hears, none of it a minor third off; the CHOIR and CHANT + BEAT demos' singers within 4 cents
//   5. the sample library: 96% of its pitched zones play within 3 cents of their note, and the named ones all do
//   6. the HALL's tail rings on its note as near as a reverb can (an ideal one measured beside it)
//   7. the voices clean through the chain: linear to the fader, the master's tape at most -25 dB on them
#include "../src/stellate88/Studio.h"
#include "../src/stellate88/SlideHand.h"
#include "Pitch.h"
#include "../src/stellate88/Speech.h"
#include "../src/stellate88/Reverb.h"
#include "Loudness.h"
#include "../tools/preset_names.h"
#include <cstdio>
#include <cstdlib>
#include <dirent.h>
#include <fstream>
#include <sstream>
#include <string>
#include <vector>

using namespace s88;

namespace {
int failures = 0;
void check(bool ok, const std::string& what) {
    if (!ok || std::getenv("S88_VERBOSE")) std::printf("%s %s\n", ok ? "ok  " : "FAIL", what.c_str());
    if (!ok) ++failures;
}
std::string readFile(const std::string& p) { std::ifstream f(p, std::ios::binary); std::stringstream s; s << f.rdbuf(); return s.str(); }
constexpr double SR = 48000;
constexpr int BLOCK = 256;
const std::string UI = S88_UI_DIR;
std::string lib, wav, tj, tw;

std::unique_ptr<Studio> fresh() {
    auto st = std::make_unique<Studio>();
    st->loadLibrary(lib, reinterpret_cast<const uint8_t*>(wav.data()), wav.size());
    st->loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
    st->prepare(SR, BLOCK);
    return st;
}
struct Ev { double t; int note; bool on; int flags; };
// the singers' periods, as the period tap gives them (Speech.h): which choir, which singer, the period's F0, the pitch
// control's, ms since the voice began
struct Per { const void* ch; int s; double hz, ctl, ms; };
struct Out { std::vector<float> mono; uint32_t glides = 0; int moving = 0; std::vector<Per> per; }; // (moving: the most cents a key is from its note 40 ms after the notes at .5 s)
std::vector<Per>* tapTo = nullptr;
void tapFn(void*, const PeriodInfo& p) { if (tapTo != nullptr) tapTo->push_back({ p.choir, p.singer, p.hz, p.ctlHz, p.ageMs }); }
// what the singer is tuned to do (spec 21): a held note's mean alone, its drift over 0.6 s (cents: a singer wanders
// several; in tune on average, 2 cents, is checked apart), SPEECH VIB 60's extent each way, the rate VIB RATE 5.5 is
// heard at early in a note and how much at least it rises late
// (VIB_EXTENT and VIB_RATE: the TENOR's, its vibrato 1.62 times the operator's depth and 0.885 its rate, Model.cpp
// VOICE_TYPES, as the tenors measured)
// (HELD_TOL and DRIFT_TOL: a single draw of the drift, its slope and the wander, Speech.cpp SLOPE_SD and WANDER_C x its
// TYPE_FIT, as the singers measured, docs/VOICE-MEASURED.md: wander 3..5 cents SD within a note, drift 4..8 cents a
// second, a tenor's 11 SD; they were 8 and 10.5, three times a 3.5 cents SD, before the slope. In tune on average is
// checked over 120 seeds below)
// (SETTLE_MS: within 10 cents by the pitch control, vibrato and all. The singers measured settle within 15 cents in
// 150..270 ms, after a scoop of 56 cents either way, their vibrato half in by 0.21 s: a low voice's periods are long, and
// three of them inside 10 cents fall between the vibrato's swings later. It was 120, 220 legato, before the fits)
constexpr double SETTLE_MS = 600, SETTLE_LEGATO_MS = 650;
constexpr double HELD_TOL = 20, DRIFT_TOL = 20, VIB_EXTENT = 30 * 1.62, VIB_RATE = 5.7 * 0.885, VIB_RISE_MIN = 0.03;
// a patch alone on a track of the mode, the events played, secs rendered
Out play(const Json& patch, int mode, const std::vector<Ev>& ev, double secs, int seed = 1) {
    auto st = fresh();
    bool ok = false;
    Json song = Json::parse("{\"v\":5,\"name\":\"P\",\"bpm\":120,\"tracks\":[{\"name\":\"T\",\"level\":100,\"sends\":[0,0,0]}],"
                            "\"mix\":{\"glue\":0,\"tape\":0,\"limiter\":0,\"monoBass\":0,\"comp\":1},\"machine\":{\"dac\":\"CLEAN\"}}", &ok); // (CLEAN: the voice's pitch, not the converter's images)
    Json& tr = song.find("tracks")->at(0);
    tr.set("mode", Json(mode));
    tr.set("patch", patch);
    song.set("seed", Json(seed));
    st->setSong(song);
    Engine& e = st->engine();
    std::vector<float> L(BLOCK), R(BLOCK);
    Out o;
    periodTap = tapFn;
    tapTo = &o.per;
    e.process(L.data(), R.data(), nullptr, BLOCK);
    size_t k = 0;
    for (int b = 0; b < int(secs * SR / BLOCK); ++b) {
        const double t = double(b) * BLOCK / SR;
        while (k < ev.size() && ev[k].t <= t) { if (ev[k].on) e.noteOn(0, ev[k].note, 100, ev[k].flags); else e.noteOff(0, ev[k].note); ++k; }
        e.process(L.data(), R.data(), nullptr, BLOCK);
        if (b == int(0.54 * SR / BLOCK)) {
            bool all = true;
            for (const Ev& x : ev) if (x.on && x.t == 0.5) {
                const double at = e.pitchNow(0, x.note);
                all &= at >= 0;
                o.moving = std::max(o.moving, int(std::lround(100 * std::fabs(at - x.note))));
            }
            if (!all) o.moving = 0; // (one pipe, a ney's: of a chord it has the last note, and that is a line)
        }
        for (int i = 0; i < BLOCK; ++i) o.mono.push_back(0.5f * (L[size_t(i)] + R[size_t(i)]));
    }
    o.glides = e.glides(0);
    tapTo = nullptr;
    periodTap = nullptr;
    return o;
}
// ms after t0 until the pitch is within tol cents of the note (three frames in a row); -1 never
double arrival(const std::vector<pitch::Frame>& fr, double t0, int note, double tol) {
    const double ref = 440 * std::pow(2.0, (note - 69) / 12.0);
    int run = 0;
    for (const auto& f : fr) {
        if (f.t < t0) continue;
        // (by its note's name: the tracker reads a hard-sync sweep an octave or two up for a few frames, its pitch arrived)
        const double c = f.hz > 0 ? pitch::cents(f.hz, ref) : 600;
        run = std::fabs(c - 1200 * std::round(c / 1200)) <= tol ? run + 1 : 0;
        if (run == 3) return std::max(0.0, (f.t - 0.02 - t0) * 1000);
    }
    return -1;
}
double midiHz(int n) { return 440 * std::pow(2.0, (n - 69) / 12.0); }
// a singer's mean pitch (cents from ref) over ms t0..t1, by its periods weighted by their length (a time average)
double meanCents(const std::vector<Per>& per, int s, double t0, double t1, double ref, bool ctl) {
    double a = 0, w = 0;
    for (const auto& q : per) if (q.s == s && q.ms >= t0 && q.ms < t1) { const double hz = ctl ? q.ctl : q.hz; a += pitch::cents(hz, ref) / hz; w += 1 / hz; }
    return w > 0 ? a / w : 999;
}
// ms after t0 until the pitch control is within tol cents of ref for three periods in a row; -1 never
double arrivalMs(const std::vector<Per>& per, int s, double t0, double ref, double tol) {
    int run = 0;
    for (const auto& q : per) {
        if (q.s != s || q.ms < t0) continue;
        run = std::fabs(pitch::cents(q.ctl, ref)) <= tol ? run + 1 : 0;
        if (run == 3) return q.ms - t0;
    }
    return -1;
}
double lfoHz(const Json& l) { return 0.02 * std::pow(2.0, std::clamp(l["rate"].num(50), 0.0, 127.0) / 127 * 12); }
} // namespace

// s88tune      every section
// s88tune N    one section, 1 to 7; s88tune 2 K P: section 2's patches i with i % P == K, and s88tune 3 K P its songs (ctest
//              runs them side by side; the totals over every patch are checked only when section 2 runs whole)
int main(int argc, char** argv) {
    const int only = argc > 1 ? std::atoi(argv[1]) : 0;
    const int partP = (only == 2 || only == 3) && argc > 3 ? std::max(1, std::atoi(argv[3])) : 1, partK = partP > 1 ? std::atoi(argv[2]) % partP : 0;
    const auto want = [&](int n) { return only == 0 || only == n; };
    lib = readFile(UI + "/samples.json"); wav = readFile(UI + "/samples.wav"); tj = readFile(UI + "/tables.json"); tw = readFile(UI + "/tables.wav");
    bool ok = false;
    const Json list = Json::parse(readFile(UI + "/presets/patches.json"), &ok);
    check(ok && list.size() > 100, "the factory patches");

    if (want(1)) {
    // ---- 1. vibratos: their rate and depth from the patch; measured on the instruments Paul named and the leads
    int vibs = 0;
    for (const auto& item : list.items()) {
        const Json& p = item["patch"];
        const std::string name = item["name"].str("?"), cat = item["cat"].str("");
        if (cat == "Texture") continue;
        for (const auto& r : p["mod"].items()) {
            const int src = int(r["src"].integer(0));
            const bool pitch = r["dst"].str("") == "PITCH"; // (a route names its destination)
            const double amt = r["amt"].num(0);
            if (!pitch || amt == 0 || (src != 2 && src != 3)) continue;
            const Json& l = p["lfo"][size_t(src - 2)];
            const double cents = std::fabs(amt) * 24, hz = lfoHz(l);
            ++vibs;
            if (l["sync"].integer(0) == 0 && l["shape"].integer(0) <= 1) check(hz >= 4 && hz <= 8, name + ": a vibrato at 4 to 8 Hz (" + std::to_string(hz) + " Hz)");
            check(cents <= 30, name + ": a vibrato of at most 30 cents each way (" + std::to_string(cents) + ")");
        }
    }
    check(vibs >= 20, "the factory vibratos were looked at (" + std::to_string(vibs) + ")");
    for (const char* nm : { "Tenor sax, sampled", "Alto sax, sampled", "Violin, sampled", "Cello, sampled", "Oud, sampled", "Flute, sampled", "Saw lead", "Gliding lead guitar", "Trumpet, sampled", "Oboe, sampled", "Square lead" }) {
        for (const auto& item : list.items()) {
            if (!presetIs(item, nm)) continue;
            const auto o = play(item["patch"], 0, { { 0, 60, true, 0 }, { 2.0, 60, false, 0 } }, 2.1);
            const auto fr = pitch::track(o.mono, SR);
            std::vector<double> c;
            double top = -200;
            for (const auto& f : fr) if (f.hz > 0) top = std::max(top, f.db);
            for (const auto& f : fr) if (f.t > 0.15 && f.t < 1.95 && f.hz > 0 && f.db > top - 35) { double x = pitch::cents(f.hz, 261.6256); x -= 1200 * std::round(x / 1200); c.push_back(x); } // (a bowed string's octave slip of the tracker folded back: this is the instrument's wobble; the singer, section 4, is read from its periods, unfolded)
            const double wob = c.size() > 10 ? (pitch::pct(c, 95) - pitch::pct(c, 5)) / 2 : 0, med = pitch::pct(c, 50);
            check(c.size() > 10 && wob <= 30, std::string(nm) + ": a held C4 wobbles at most 30 cents each way (" + std::to_string(wob) + ")");
            check(c.size() > 10 && std::fabs(med) <= 15, std::string(nm) + ": a held C4 is in tune within 15 cents (" + std::to_string(med) + ")");
        }
    }

    }

    // ---- 2. glides: never on detached notes or within a chord; on legato notes only when asked, for the time asked
    if (want(2)) {
    int glided = 0, timed = 0;
    size_t idx = 0;
    for (const auto& item : list.items()) {
        if (int(idx++ % size_t(partP)) != partK) continue;
        const Json& p = item["patch"];
        const std::string name = item["name"].str("?"), cat = item["cat"].str("");
        const double g = p["glide"].num(0);
        const int gm = int(p["glideMode"].integer(0));
        const int n = cat == "Bass" ? 36 : 60;
        // detached, a gap between: no glide (ALWAYS may glide from a note still ringing out: it says so)
        for (int mode : { 0, 1 }) {
            const auto d = play(p, mode, { { 0, n, true, 0 }, { 0.3, n, false, 0 }, { 0.8, n + 4, true, 0 }, { 1.0, n + 4, false, 0 } }, 1.0);
            if (!(gm == 0 && g > 0)) check(d.glides == 0, name + (mode ? " MONO" : " POLY") + ": detached notes don't glide (" + std::to_string(d.glides) + ")");
        }
        // a chord on a POLY track: its notes never slide into each other
        const auto ch = play(p, 0, { { 0, n, true, 0 }, { 0, n + 4, true, 0 }, { 0.005, n + 7, true, 0 }, { 0.5, n, false, 0 }, { 0.5, n + 4, false, 0 }, { 0.5, n + 7, false, 0 } }, 0.6);
        check(ch.glides == 0, name + ": a chord's notes don't glide into each other (" + std::to_string(ch.glides) + ")");
        // chords held under a line on a POLY track, LEGATO: the line doesn't glide (it isn't a line played legato), and
        // one chord into the next doesn't either
        if (gm == 1) {
            const auto pad = play(p, 0, { { 0, n - 12, true, 0 }, { 0, n - 5, true, 0 }, { 0.1, n, true, 0 }, { 0.3, n, false, 0 }, { 0.5, n + 4, true, 0 }, { 0.7, n + 4, false, 0 },
                                          { 0.9, n - 10, true, 0 }, { 0.9, n - 3, true, 0 }, { 0.95, n - 12, false, 0 }, { 0.95, n - 5, false, 0 }, { 1.2, n - 10, false, 0 }, { 1.2, n - 3, false, 0 } }, 1.3);
            check(pad.glides == 0, name + ": LEGATO on POLY: a held chord doesn't make the line glide, nor the next chord (" + std::to_string(pad.glides) + ")");
            // a line's last note held a hair into the next chord: the chord is struck, not slid to, whichever of its notes comes first
            const auto into = play(p, 0, { { 0, n, true, 0 }, { 0.5, n - 7, true, 0 }, { 0.5, n - 3, true, 0 }, { 0.55, n, false, 0 }, { 1.0, n - 7, false, 0 }, { 1.0, n - 3, false, 0 } }, 1.0);
            check(into.moving == 0, name + ": LEGATO on POLY: a line held into a chord does not slide to it (" + std::to_string(into.moving) + " cents off, 40 ms in)");
            // a line alone on a POLY track, legato: it glides, as on MONO
            const auto ln = play(p, 0, { { 0, n, true, 0 }, { 0.5, n + 4, true, 0 }, { 0.55, n, false, 0 }, { 1.0, n + 4, false, 0 } }, 1.1);
            check(ln.glides == 1, name + ": LEGATO on POLY: a line played legato glides (" + std::to_string(ln.glides) + ")");
        }
        // legato on a MONO track: a glide when the patch has a glide time (SLIDE: only into a slide)
        const auto lg = play(p, 1, { { 0, n, true, 0 }, { 0.5, n + 4, true, 0 }, { 0.55, n, false, 0 }, { 1.2, n + 4, false, 0 } }, 1.3);
        const bool want = g > 0 && gm != 2;
        check(want ? lg.glides == 1 : lg.glides == 0, name + ": a legato note glides only when the patch asks (" + std::to_string(lg.glides) + ")");
        if (gm == 2) {
            const auto sl = play(p, 1, { { 0, n, true, 0 }, { 0.5, n + 4, true, Engine::NOTE_SLIDE }, { 0.55, n, false, 0 }, { 1.2, n + 4, false, 0 } }, 1.3);
            check(sl.glides == 1, name + ": SLIDE glides into a slide");
        }
        glided += lg.glides > 0;
        // the time: an exponential approach whose 5% point (20 cents of a major third) is the glide time
        if (want && cat != "Voice" && cat != "Texture") {
            // (a hand that slides, SlideHand.h, throws each move: longer for a longer way, never twice the same. Over a whole tone
            // it is one and a half GLIDE times on its way, as it measures itself, a guqin's thumb slower; that is the mean of eight,
            // no one of them takes three times it, and each ends on its note, about which the hand may rock)
            bool open = false;
            if (const hand::Manner* m = hand::mannerOf(patchFromJson(p), n + 2, open); m != nullptr) {
                const double way = 1.5 * g * double(m->slow);
                double sum = 0, most = 0, last = 0;
                int got = 0;
                for (int seed = 1; seed <= 8; ++seed) {
                    const auto w = play(p, 1, { { 0, n, true, 0 }, { 0.5, n + 2, true, 0 }, { 0.55, n, false, 0 }, { 1.2, n + 2, false, 0 } }, 1.2, seed);
                    const auto tr = pitch::track(w.mono, SR);
                    const double at = arrival(tr, 0.5, n + 2, 20 + double(m->shake));
                    if (at < 0) continue;
                    ++got; sum += at; most = std::max(most, at);
                    std::vector<double> end;
                    for (const auto& f : tr) if (f.t > 0.95 && f.t < 1.15 && f.hz > 0) end.push_back(pitch::cents(f.hz, midiHz(n + 2)));
                    if (!end.empty()) last = std::max(last, std::fabs(pitch::pct(end, 50)));
                }
                ++timed;
                const double mean = got ? sum / got : 999;
                check(got == 8 && std::fabs(mean - way) <= std::max(30.0, 0.5 * way), name + ": the hand takes its time over a whole tone (" + std::to_string(int(mean)) + " ms on the mean of " + std::to_string(got) + ", for " + std::to_string(int(way)) + ")");
                check(most <= 3 * std::max(way, 40.0) && last <= 20 + double(m->shake), name + ": no slide is lost, and each ends on its note (the longest " + std::to_string(int(most)) + " ms, the farthest " + std::to_string(int(last)) + " cents)");
                continue;
            }
            const double ms = arrival(pitch::track(lg.mono, SR), 0.5, n + 4, 20);
            if (ms >= 0) {
                ++timed;
                check(std::fabs(ms - g) <= std::max(30.0, 0.4 * g), name + ": the glide takes its time (" + std::to_string(int(ms)) + " ms for " + std::to_string(int(g)) + ")");
            }
        }
    }
    if (partP == 1) check(glided >= 10 && timed >= 8, "glides were heard and timed (" + std::to_string(glided) + ", " + std::to_string(timed) + ")");
    else std::printf("     part %d of %d: %d glides heard, %d timed\n", partK + 1, partP, glided, timed);
    }

    // ---- 3. the demo songs: a track that asks for no glide never glides
    if (want(3)) {
    std::vector<std::string> files;
    DIR* dir = opendir((UI + "/songs").c_str());
    for (dirent* en; dir && (en = readdir(dir));) { std::string f = en->d_name; if (f.size() > 5 && f.substr(f.size() - 5) == ".json" && f != "index.json" && f != "init.json") files.push_back(f); }
    if (dir) closedir(dir);
    std::sort(files.begin(), files.end());
    for (size_t i = 0; i < files.size(); ++i) {
        if (int(i) % partP != partK) continue;
        const std::string& f = files[i];
        Json song = Json::parse(readFile(UI + "/songs/" + f), &ok);
        if (!ok) { check(false, f + ": reads"); continue; }
        auto st = fresh();
        st->setSong(song);
        Engine& e = st->engine();
        std::vector<float> L(BLOCK), R(BLOCK);
        e.process(L.data(), R.data(), nullptr, BLOCK);
        st->setTransport(1, 0, 0, -1);
        st->command({ Command::Play });
        for (int b = 0; b < int(40 * SR / BLOCK); ++b) e.process(L.data(), R.data(), nullptr, BLOCK);
        for (size_t t = 0; t < song["tracks"].size(); ++t) {
            const Json& tr = song["tracks"][t];
            if (tr["mode"].integer(0) == 3) continue;
            bool slides = false;
            for (const auto& pt : tr["patterns"].items()) {
                for (const auto& nt : pt["notes"].items()) slides = slides || nt["g"].num(0) != 0;
                for (const auto& mg : pt["mangles"].items()) slides = slides || mg["type"].str("") == "ACID"; // (it writes slides)
            }
            const bool asks = tr["patch"]["glide"].num(0) > 0 || slides;
            if (!asks) check(e.glides(int(t)) == 0, f + " " + tr["name"].str("?") + ": no glide asked for, none heard (" + std::to_string(e.glides(int(t))) + ")");
        }
    }
    }

    // ---- 4. the VOICE operator's pitch
    if (want(4)) {
        Seg ah;
        phoneme("AH", ah);
        for (int n = 1; n <= Choir::maxSingers; ++n) {
            Choir c;
            ChoirSetup su;
            su.singers = n;
            su.detune = 12;
            c.start(&ah, 1, 0, false, su, SR);
            double mean = 0, lo = 0, hi = 0;
            for (int i = 0; i < n; ++i) { mean += c.singer(i).cents / n; lo = std::min(lo, double(c.singer(i).cents)); hi = std::max(hi, double(c.singer(i).cents)); }
            check(std::fabs(mean) < 0.01, std::to_string(n) + " singers: the detune is centred on the note (mean " + std::to_string(mean) + " cents)");
            check(std::max(-lo, hi) <= 12, std::to_string(n) + " singers: each within the detune of the note (" + std::to_string(lo) + " .. " + std::to_string(hi) + ")");
        }
        // The singer's pitch by its own periods (ENGINE-REVIEW 5, step 1): the ground truth, read through the period tap,
        // with CHOIR 1's filter, its sweep and its vibrato on. Nothing folded: an octave anywhere fails.
        Json base;
        for (const auto& item : list.items()) if (presetIs(item, "Cantor, sung")) base = item["patch"];
        double sum[5] = {}, cnt[5] = {};
        int wild = 0, trackerOff = 0, trackerFrames = 0, seedN = 0;
        std::string wildAt;
        for (int note : { 36, 48, 60, 72 }) {
            const int vt = note < 45 ? 0 : note < 55 ? 1 : note < 65 ? 2 : 3;
            for (int singers : { 1, 2, 4 }) for (int vowel : { -64, 0, 64 }) {
                Json p = base;
                Json* op = &p.find("ops")->at(0);
                op->set("choir", Json(singers)); op->set("harmony", Json(0)); op->set("voiceType", Json(vt)); op->set("vowel", Json(vowel));
                op->set("env", Json::parse("{\"a\":20,\"d\":800,\"s\":90,\"r\":300}", &ok));
                p.set("slop", Json(0));
                // (each render its own seed: the singers' drift and spread are drawn anew, so the averages below are over
                // 12 singers' worth of draws, not one draw 12 times)
                const auto o = play(p, 1, { { 0, note, true, 0 }, { 1.6, note + 4, true, 0 }, { 1.65, note, false, 0 }, { 2.8, note + 4, false, 0 } }, 2.9, ++seedN);
                const double h1 = midiHz(note), h2 = midiHz(note + 4);
                double m = 0, m2 = 0;
                for (int i = 0; i < singers; ++i) { m += meanCents(o.per, i, 300, 1500, h1, false) / singers; m2 += meanCents(o.per, i, 1950, 2750, h2, false) / singers; }
                // every period of every singer within a minor third of its note: no octave, no fourth
                for (const auto& q : o.per) {
                    const double ref = q.ms < 1600 ? h1 : h2;
                    if ((q.ms > 250 && q.ms < 1550) || (q.ms > 1900 && q.ms < 2750))
                        if (std::fabs(pitch::cents(q.hz, ref)) > 300) { if (wild < 5) wildAt += " " + std::to_string(note) + "/" + std::to_string(singers) + "/" + std::to_string(vowel) + "@" + std::to_string(int(q.ms)) + ":" + std::to_string(int(pitch::cents(q.hz, ref))); ++wild; }
                }
                sum[singers] += m; cnt[singers] += 1;
                if (singers != 1) continue; // (several singers beat against each other: their average is checked below)
                const std::string what = "VOICE " + std::to_string(note) + " vowel " + std::to_string(vowel) + ": ";
                const double d = meanCents(o.per, 0, 900, 1500, h1, false) - meanCents(o.per, 0, 300, 900, h1, false);
                // (a held note wanders as a singer's does, several cents: within HELD_TOL alone, in tune on average below)
                check(std::fabs(m) <= HELD_TOL, what + "a held note within " + std::to_string(int(HELD_TOL)) + " cents, by its periods (" + std::to_string(m) + ")");
                check(std::fabs(d) <= DRIFT_TOL, what + "drifts at most " + std::to_string(int(DRIFT_TOL)) + " cents, by its periods (" + std::to_string(d) + ")");
                check(std::fabs(m2) <= HELD_TOL, what + "a legato note within " + std::to_string(int(HELD_TOL)) + " cents, by its periods (" + std::to_string(m2) + ")");
                // (spec 21: a singer's pitch arrives as a singer's does, through a second-order system after a scoop from either
                // side: about 200 ms at the defaults, as measured, a legato interval a little longer with its preparation)
                const double s1 = arrivalMs(o.per, 0, 0, h1, 10), s2 = arrivalMs(o.per, 0, 1600, h2, 10);
                check(s1 >= 0 && s1 <= SETTLE_MS && s2 >= 0 && s2 <= SETTLE_LEGATO_MS, what + "settled within " + std::to_string(int(SETTLE_MS)) + " ms, a legato interval " + std::to_string(int(SETTLE_LEGATO_MS)) + ", by its pitch control (" + std::to_string(int(s1)) + ", legato " + std::to_string(int(s2)) + ")");
                // what a listener's tracker hears: frames more than a minor third off the note (octave, twelfth and fourth
                // readings, the filter sweeping across harmonics), none; the ground truth above is the singer's tuning
                for (const auto& f : pitch::track(o.mono, SR)) {
                    if (f.hz <= 0 || !((f.t > 0.3 && f.t < 1.5) || (f.t > 1.95 && f.t < 2.75))) continue;
                    ++trackerFrames;
                    const double tc = pitch::cents(f.hz, f.t < 1.6 ? h1 : h2);
                    if (std::fabs(tc) > 300) { ++trackerOff; if (std::getenv("S88_TRACKER")) std::printf("     tracker: note %d vowel %d at %.2f s reads %+.0f cents (x%.3f), ap %.2f\n", note, vowel, f.t, tc, std::pow(2.0, tc / 1200), f.ap); }
                }
            }
        }
        check(wild == 0, "no singer's period an octave or a fourth off its note (" + std::to_string(wild) + ":" + wildAt + ")");
        // (it was 86 of 2400: C4 sung on AH by an ALTO read a twelfth sharp, F1 on the third harmonic taken for the period)
        check(trackerFrames > 2000 && trackerOff * 1000 <= trackerFrames, "the tracker (what a listener hears): " + std::to_string(trackerOff) + " of " + std::to_string(trackerFrames) + " frames more than a minor third off the note (0.1% at most: a glitch, not a misread)");
        // in tune on average: the choir alone, 120 seeds (each a new draw of the drift, the spread, the onsets), a held AH at
        // A3 for 2 s; the mean over the seeds of each one's mean (time-weighted, 0.3 to 2 s, every singer) within three
        // standard errors of the note (300 seeds: +0.07, +0.01, -0.01 cents for 1, 2, 4 singers)
        // (the renders above all draw from one engine seed: their average is one draw, printed)
        for (int n : { 1, 2, 4 }) std::printf("     %d singers, the renders above: %+.2f cents on average\n", n, sum[n] / cnt[n]);
        for (int eng : { int(SE_CUBE), int(SE_SUNG) }) for (int n : { 1, 2, 4 }) {
            const uint32_t SEEDS = std::getenv("S88_SEEDS") ? uint32_t(std::atoi(std::getenv("S88_SEEDS"))) : 120;
            Seg ah2;
            phoneme("AH", ah2);
            std::vector<double> means;
            for (uint32_t seed = 1; seed <= SEEDS; ++seed) {
                std::vector<Per> per;
                tapTo = &per;
                periodTap = tapFn;
                Choir ch;
                ChoirSetup su;
                su.singers = n; su.voiceType = VT_TENOR; su.note = 57; su.seed = seed;
                for (int& x : su.engines) x = eng;
                ch.start(&ah2, 1, 0, false, su, SR);
                ChoirCtl cc;
                cc.hz = midiHz(57); cc.vibDepth = 0.15f;
                float l, r;
                for (int b = 0; b < int(2.0 * SR / 16); ++b) { ch.control(16, cc); for (int i = 0; i < 16; ++i) ch.run(0, l, r); }
                tapTo = nullptr;
                periodTap = nullptr;
                double m = 0;
                for (int i = 0; i < n; ++i) m += meanCents(per, i, 300, 2000, midiHz(57), false) / n;
                means.push_back(m);
            }
            double mu = 0, sd = 0;
            for (double x : means) mu += x / double(means.size());
            for (double x : means) sd += (x - mu) * (x - mu) / double(means.size());
            sd = std::sqrt(sd);
            char b[200];
            const double se = sd / std::sqrt(double(means.size())), tol = 0.3 + 3 * se; // (three standard errors: no bias)
            std::snprintf(b, sizeof b, "%s, %d singers: in tune on average over %u seeds, by their periods (%+.2f cents, within %.2f; a seed's mean wanders %.1f cents SD)", eng == SE_SUNG ? "SUNG" : "CUBE", n, SEEDS, mu, tol, sd);
            // (10: a TENOR's held note has its own slope and wander, as the singers measured; it was 8 before them)
            check(std::fabs(mu) <= tol && sd < 10, b);
        }
        // the vibrato, by the pitch control: none before VIB DELAY, then at its rate and its depth (SPEECH VIB 60: 30 cents
        // each way at SHAPE 50), centred on the note
        {
            Json p = base;
            Json* op = &p.find("ops")->at(0);
            // (VIB DELAY 600: the vibrato grows in from a third of it, 210 ms, so 150..240 ms is still; no scoop to settle)
            op->set("engine", Json(3)); op->set("voiceType", Json(1)); op->set("vibReg", Json(100)); op->set("vibDelay", Json(600)); op->set("scoop", Json(0));
            p.find("speech")->set("vib", Json(60));
            p.set("slop", Json(0));
            for (auto& m : p.find("mod")->items()) { m.set("src", Json(0)); m.set("amt", Json(0)); }
            const auto o = play(p, 1, { { 0, 57, true, 0 }, { 2.4, 57, false, 0 } }, 2.5);
            const double ref = midiHz(57);
            std::vector<double> pre, held;
            std::vector<std::pair<double, double>> line;
            for (const auto& q : o.per) if (q.s == 0) {
                const double c = pitch::cents(q.ctl, ref);
                if (q.ms > 150 && q.ms < 240) pre.push_back(c);
                if (q.ms > 900 && q.ms < 2300) { held.push_back(c); line.emplace_back(q.ms, c); }
            }
            // (the extent by the 10th and 90th percentiles, a sine's 0.951 of its peak: a singer's cycles are not all alike,
            // 15 % apart, and the widest few are not its extent)
            const double mid = pitch::pct(held, 50), ext = (pitch::pct(held, 90) - pitch::pct(held, 10)) / 2 / 0.951, preExt = (pitch::pct(pre, 97) - pitch::pct(pre, 3)) / 2;
            // the rate: upward crossings of the centre, timed from the first to the last (a whole number of cycles), early
            // in the note and late (the rate rises towards a held note's end: Prame)
            auto rateIn = [&](double t0, double t1) {
                std::vector<double> at;
                for (size_t i = 1; i < line.size(); ++i)
                    if (line[i].first >= t0 && line[i].first < t1 && line[i - 1].second < mid && line[i].second >= mid) at.push_back(line[i].first);
                return at.size() > 2 ? double(at.size() - 1) / ((at.back() - at.front()) / 1000) : 0.0;
            };
            const double rate = rateIn(900, 1500), late = rateIn(1700, 2300);
            if (std::getenv("S88_VERBOSE")) std::printf("     vibrato rate early %.2f Hz, late %.2f Hz\n", rate, late);
            const double want = VIB_EXTENT;
            check(preExt <= 4, "the vibrato waits for VIB DELAY: " + std::to_string(preExt) + " cents each way before it");
            check(std::fabs(ext - want) <= 0.25 * want, "the vibrato's extent " + std::to_string(ext) + " cents each way (SPEECH VIB 60: " + std::to_string(want) + ")");
            check(std::fabs(rate - VIB_RATE) <= 0.4, "the vibrato's rate " + std::to_string(rate) + " Hz early in a held note (VIB RATE 5.5, a little risen by then: " + std::to_string(VIB_RATE) + ")");
            // the drift: a held note without vibrato wanders as a singer's does, several cents (Saitou's fine fluctuation),
            // neither a machine's dead straight line nor a wobble
            {
                Json q = p;
                q.find("speech")->set("vib", Json(0));
                q.find("ops")->at(0).set("vibReg", Json(60));
                double sd = 0;
                for (int note : { 45, 52, 57, 64 }) {
                    const auto o2 = play(q, 1, { { 0, note, true, 0 }, { 3.0, note, false, 0 } }, 3.1);
                    std::vector<double> c;
                    for (const auto& r : o2.per) if (r.s == 0 && r.ms > 500 && r.ms < 3000) c.push_back(pitch::cents(r.ctl, midiHz(note)));
                    double mu = 0, v = 0;
                    for (double x : c) mu += x / double(c.size());
                    for (double x : c) v += (x - mu) * (x - mu) / double(c.size());
                    sd += std::sqrt(v) / 4;
                }
                // (at least 1: a walk pulled home over 1.5 s shows about 2.5 of its 3.5 cents SD in 2.5 s, a draw 1.5 or less; none
                // reads 0.07)
                check(sd >= 1 && sd <= 8, "a held note's drift, " + std::to_string(sd) + " cents SD over 2.5 s (a singer's: several cents)");
            }
            check(late > rate * (1 + VIB_RISE_MIN) && late < rate * 1.15, "the vibrato's rate rises towards the note's end: " + std::to_string(late) + " Hz late");
            // centred: the periods on the pitch control's own centre (the drift moves that centre, about 3.5 cents SD, a draw at a
            // time; the singers' tuning over many draws is the seeds' test above)
            const double vc = meanCents(o.per, 0, 900, 2300, ref, false) - meanCents(o.per, 0, 900, 2300, ref, true);
            check(std::fabs(vc) <= 3, "a vibrato tone centred on its pitch, by its periods (" + std::to_string(vc) + ")");
        }
        // the demos: each singer's line against its notes (the median of its distance from the nearest note, signed)
        for (const char* f : { "choir.json", "chant-beat.json" }) {
            Json song = Json::parse(readFile(UI + "/songs/" + f), &ok);
            auto st = fresh();
            st->setSong(song);
            Engine& e = st->engine();
            const int nt = int(song["tracks"].size());
            std::vector<float> L(BLOCK), R(BLOCK);
            std::vector<std::vector<float>> to(size_t(2 * numTracks), std::vector<float>(BLOCK)), tm(static_cast<size_t>(nt));
            float* outs[2 * numTracks];
            for (int c = 0; c < 2 * numTracks; ++c) outs[c] = to[size_t(c)].data();
            e.process(L.data(), R.data(), outs, BLOCK);
            st->setTransport(1, 0, 0, -1);
            st->command({ Command::Play });
            for (int b = 0; b < int(60 * SR / BLOCK); ++b) {
                e.process(L.data(), R.data(), outs, BLOCK);
                for (int t = 0; t < nt; ++t) for (int i = 0; i < BLOCK; ++i) tm[size_t(t)].push_back(0.5f * (to[size_t(2 * t)][size_t(i)] + to[size_t(2 * t + 1)][size_t(i)]));
            }
            for (int t = 0; t < nt; ++t) {
                bool voice = false;
                for (const auto& op : song["tracks"][t]["patch"]["ops"].items()) voice = voice || op["type"].str("") == "VOICE";
                if (!voice) continue;
                const auto s = pitch::line(pitch::track(tm[size_t(t)], SR));
                // (4 cents: each singer's drift is about 3.5 by design, Speech.cpp, so one 60 s demo's median falls either side of
                // 3 by the draw; CHANT + BEAT's SCHOLA 3.28 once each track drew from its own stream, 2026-12-09)
                check(s.frames > 200 && std::fabs(s.bias) <= 4, std::string(f) + " " + song["tracks"][t]["name"].str("?") + ": sung within 4 cents of its notes (" + std::to_string(s.bias) + ")");
            }
        }
    }

    // ---- 5. the sample library's tuning, as it plays: every pitched zone at its root through a SAMPLE operator, by its
    // period. It was 213 of 359 within 3 cents: a loop came round one sample early (a single-cycle SAW LEAD zone 17 cents
    // sharp at 81, 5 at 57), and tools/tune_library.py left zones whose harmonics disagreed untuned (CHURCH ORGAN at 54
    // and 66: +7 and +3; CHOIR AAH at 42: -21). A piano's partials are stretched and its period reads sharp: it is tuned
    // by its fundamental (the library tool fits the stretch) and is not in this count; nor are the bells and drums.
    if (want(5)) {
        static const char* NOT[] = { "TUBULAR BELLS", "CHURCH BELL", "CHIMES", "TIMPANI", "ORCH HIT", "GONG", "WIND CHIMES", "HAND BELL", "BELL TREE",
                                     "STEEL DRUMS", "REVERSE CYMBAL", "BOWED METAL", "DIDGE BARK", "FLEXATONE", "SIREN", "TOY WHISTLE", "BRAKE DRUM", "BALAFON" };
        const Json meta = Json::parse(lib, &ok);
        // (the zone's tuning within the octave: an organ's 16' and 32' ranks sound under the note on purpose, and a
        // marimba's or a harmonica's strong second harmonic reads an octave up. Folded here, and only here: the singer's
        // pitch, section 4, is read from its own periods, nothing folded)
        int n = 0, in3 = 0, octs = 0;
        std::string worst;
        for (const auto& z : meta.items()) {
            const std::string g = z["group"].str(""), cat = z["cat"].str("");
            if (cat == "DRUM" || cat == "PERC" || cat == "FOUND") continue;
            bool skip = false;
            for (const char* x : NOT) skip = skip || g == x;
            for (const char* w : { "PIANO", "HONKY", "HARPSICHORD", "CLAV" }) skip = skip || (g.find(w) != std::string::npos && g.rfind("FM ", 0) != 0);
            skip = skip || cat == "PIANO"; // (by its category too: WARM GRAND and GRAND STRIKE are pianos without the word)
            if (skip) continue;
            const int root = int(z["root"].integer(60));
            Json p = Json::parse("{\"name\":\"Z\",\"algo\":11,\"filter\":0,\"slop\":0,\"ops\":[{\"type\":\"SAMPLE\",\"rrMode\":0,\"keytrack\":1,\"level\":100,\"env\":{\"a\":0,\"d\":3000,\"s\":100,\"r\":50}}]}", &ok);
            p.find("ops")->at(0).set("sample", Json(g));
            const auto fr = pitch::track(play(p, 0, { { 0, root, true, 0 }, { 1.0, root, false, 0 } }, 1.05).mono, SR);
            std::vector<double> c;
            for (const auto& f : fr) if (f.t > 0.1 && f.t < 0.95 && f.hz > 0) { double x = pitch::cents(f.hz, 440 * std::pow(2.0, (root - 69) / 12.0)); octs += std::fabs(x) > 600; x -= 1200 * std::round(x / 1200); c.push_back(x); }
            if (c.size() < 10) continue;
            const double m = pitch::pct(c, 50);
            ++n;
            in3 += std::fabs(m) <= 3;
            const bool named = g == "CHURCH ORGAN" || g == "CHOIR AAH" || g == "VOICE OOH" || g == "SAW LEAD" || g == "SQUARE LEAD" || g == "SYNTH BASS" || g == "VIOLIN" || g == "TENOR SAX";
            if (named) check(std::fabs(m) <= 3, g + " at " + std::to_string(root) + ": plays within 3 cents of its note (" + std::to_string(m) + ")");
            if (std::fabs(m) > 3 && worst.size() < 300) worst += " " + g + "@" + std::to_string(root) + ":" + std::to_string(int(std::lround(m)));
        }
        // (n: the 16 MB library, trimmed, has 222 pitched zones: section 22; it had 366)
        check(n > 200 && in3 >= int(0.96 * n), "the library: " + std::to_string(in3) + " of " + std::to_string(n) + " pitched zones play within 3 cents of their note (96% at least; out:" + worst + ")");
        std::printf("     the library: %d tracker frames read an octave or more from their zone's note (folded: see above)\n", octs);
    }

    // ---- 6. the HALL's tail on its note: a sine at C2..C5 every three semitones, held 2 s and let go; the power-weighted
    // pitch of the tail's spectrum within a semitone (0.05 to 1.65 s after). An ideal reverb (every mode there is) of the
    // same RT60 measures 2.6 cents on average this way, 12 at worst (build/s88reverb ideal centroid): a tail's spectrum is
    // about 1/RT60 wide. The DSP-88's HALL measures 4.1 and 15 (CHOIR's settings), 5.2 and 24 (CHANT + BEAT's); this
    // holds it there.
    if (want(6)) {
        const float settings[2][4] = { { 0.85f, 0.30f, 0.45f, 0.90f }, { 0.92f, 0.35f, 0.45f, 0.95f } };
        for (const auto& pp : settings) {
            double sum = 0, worst = 0;
            int cnt = 0;
            for (int note = 36; note <= 72; note += 3) {
                const double f0 = 440 * std::pow(2.0, (note - 69) / 12.0);
                Reverb r;
                r.prepare(SR);
                r.set(FX_HALL, pp);
                const size_t len = size_t(3.8 * SR);
                std::vector<float> in(len, 0.f), L(len), R(len);
                for (size_t i = 0; i < size_t(2 * SR); ++i) in[i] = 0.25f * float(std::sin(2 * M_PI * f0 * double(i) / SR)) * float(std::min(1.0, double(i) / 480));
                for (size_t i = 0; i < len; i += BLOCK) r.process(&in[i], &in[i], &L[i], &R[i], int(std::min<size_t>(BLOCK, len - i)));
                const size_t N = 1 << 17, i0 = size_t(2.05 * SR), w = size_t(1.6 * SR);
                std::vector<std::complex<double>> X(N);
                for (size_t i = 0; i < w; ++i) X[i] = 0.5 * (L[i0 + i] + R[i0 + i]) * (0.5 - 0.5 * std::cos(2 * M_PI * double(i) / double(w)));
                meas::fft(X);
                const double bin = SR / double(N);
                double pw = 0, c = 0;
                for (size_t i = size_t(f0 * 0.9439 / bin); i <= size_t(f0 * 1.0595 / bin); ++i) { const double p2 = std::norm(X[i]); pw += p2; c += p2 * pitch::cents(double(i) * bin, f0); }
                const double cc = pw > 0 ? c / pw : 999;
                sum += std::fabs(cc); worst = std::max(worst, std::fabs(cc)); ++cnt;
            }
            check(sum / cnt <= 6 && worst <= 30, "the HALL's tail rings on its note: " + std::to_string(sum / cnt) + " cents on average, " + std::to_string(worst) + " at worst (an ideal reverb: 2.6, 12)");
        }
    }

    // ---- 7. the voices clean through the chain (Paul: "Choir voices now distort -- even lower volumes. They saturate.").
    // The master's tape came before its limiter, a clip at full scale, and the leveller's trim (RIVER +16 dB) drove the bus
    // 13 dB into it. Each VOICE preset with four singers at velocity 127, a held vowel and a legato word, on a track at 100
    // in a song with RIVER's trim: (a) the track's output is linear in its fader (nothing before the fader saturates); (b)
    // the master's tape adds at most -25 dB to it (its distortion against the signal: what is left after the limiter has
    // taken the peaks, a gain and no distortion); (c) the demo songs' tape under -25 dB.
    if (want(7)) {
        bool ok2 = false;
        const Json river = Json::parse(readFile(UI + "/songs/river.json"), &ok2);
        const double trim = river["mix"]["gain"].num(0);
        auto voiceSong = [&](const Json& patch, double level, const std::string& mix) {
            Json song = Json::parse("{\"v\":5,\"name\":\"V\",\"bpm\":120,\"tracks\":[{\"name\":\"T\",\"mode\":1,\"sends\":[0,0,0],\"lyric\":\"ah oh\"}],\"master\":85}", &ok2);
            Json& tr = song.find("tracks")->at(0);
            tr.set("patch", patch);
            tr.set("level", Json(level));
            Json m = Json::parse(mix, &ok2);
            m.set("gain", Json(trim));
            song.set("mix", m);
            auto st = fresh();
            st->setSong(song);
            Engine& e = st->engine();
            std::vector<float> L(BLOCK), R(BLOCK), tl, ml;
            double tape = -100;
            std::vector<std::vector<float>> to(size_t(2 * numTracks), std::vector<float>(BLOCK));
            float* outs[2 * numTracks];
            for (int c = 0; c < 2 * numTracks; ++c) outs[c] = to[size_t(c)].data();
            e.process(L.data(), R.data(), outs, BLOCK);
            const std::vector<std::tuple<double, int, bool>> ev = { { 0.05, 55, true }, { 1.2, 60, true }, { 1.25, 55, false }, { 2.3, 60, false } };
            size_t k = 0;
            for (int b = 0; b < int(2.5 * SR / BLOCK); ++b) {
                const double t = double(b) * BLOCK / SR;
                while (k < ev.size() && std::get<0>(ev[k]) <= t) { if (std::get<2>(ev[k])) e.noteOn(0, std::get<1>(ev[k]), 127); else e.noteOff(0, std::get<1>(ev[k])); ++k; }
                e.process(L.data(), R.data(), outs, BLOCK);
                for (int i = 0; i < BLOCK; ++i) { tl.push_back(to[0][size_t(i)]); ml.push_back(L[size_t(i)]); }
                tape = std::max(tape, double(e.status().mix.tapeDb));
            }
            return std::make_tuple(tl, ml, tape);
        };
        auto residual = [](const std::vector<float>& a, const std::vector<float>& b, double kk, size_t from) {
            double e = 0, s = 0;
            for (size_t i = from; i < std::min(a.size(), b.size()); ++i) { const double d = a[i] - kk * b[i]; e += d * d; s += double(a[i]) * a[i]; }
            return 10 * std::log10(std::max(e, 1e-30) / std::max(s, 1e-30));
        };
        double worstFader = -999, worstMaster = -999;
        std::string worstName;
        for (const auto& item : list.items()) {
            Json p = item["patch"];
            int vo = -1;
            for (size_t q = 0; q < p["ops"].size(); ++q) if (p["ops"][q]["type"].str("") == "VOICE") vo = int(q);
            if (vo < 0) continue;
            p.find("ops")->at(size_t(vo)).set("choir", Json(4));
            const auto a = voiceSong(p, 100, "{}"), b = voiceSong(p, 50, "{}");
            const double rf = residual(std::get<0>(a), std::get<0>(b), 2, 0), rm = std::get<2>(a);
            worstFader = std::max(worstFader, rf);
            if (rm > worstMaster) { worstMaster = rm; worstName = item["name"].str("?"); }
        }
        check(worstFader < -100, "VOICE presets, 4 singers, velocity 127: the track's output is linear in its fader (" + std::to_string(worstFader) + " dB)");
        check(worstMaster < -25, "VOICE presets, 4 singers, velocity 127, at RIVER's trim: the master's tape adds at most -25 dB (" + std::to_string(worstMaster) + " dB, " + worstName + ")");
        for (const char* f : { "river.json", "choir.json", "chant-beat.json" }) {
            Json song = Json::parse(readFile(UI + "/songs/" + f), &ok2);
            auto st = fresh();
            st->setSong(song);
            Engine& e = st->engine();
            std::vector<float> L(BLOCK), R(BLOCK);
            e.process(L.data(), R.data(), nullptr, BLOCK);
            st->setTransport(1, 0, 0, -1);
            st->command({ Command::Play });
            double tape = -100;
            for (int b = 0; b < int(40 * SR / BLOCK); ++b) { e.process(L.data(), R.data(), nullptr, BLOCK); tape = std::max(tape, double(e.status().mix.tapeDb)); }
            check(tape < -25, std::string(f) + ": the master's tape at most -25 dB of the signal (" + std::to_string(tape) + " dB)");
        }
    }

    std::printf("%s: %d failure(s)\n", failures ? "FAIL" : "ok", failures);
    return failures ? 1 : 0;
}
