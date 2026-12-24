// MXA-88's leveller (docs/STELLATE88.md section 12): presets levelled to a common loudness, the demo songs balanced
// track against track. Measures through the engine itself (the master section out of the way, the trim's drive
// and resonance compensation in), so what it measures is what plays.
//
//   build/s88level presets [ui] [--write]   every patch at C3 (or at the preset's own `home`; a wind in its own range: home(); a bowed string over its whole range: everyNote()), velocity 100 (held two seconds); every kit's eight pads
//                                           in turn; its loudness is the loudest 400 ms (momentary LUFS), fair to a
//                                           pluck and a pad alike. --write trims each preset to the target: the trim
//                                           in dB is its `level` field and its patch.gain (every pad's, on a kit), which
//                                           the MXA-88 applies per track, and goes into tools/levels.json (which
//                                           tools/presets.js applies through tools/mix_levels.js). --only NAME (as often as
//                                           wanted): just the presets so named
//   build/s88level presets [ui] --check     fails (exit 1) when a preset is more than 1.5 LU from the target (ctest
//                                           s88levels: a preset too quiet for the 24 dB trim, as CLAV and BOWED
//                                           STRING were, or one changed without levelling)
//   build/s88level sounds FILE             any sounds, as [{ name, patch | kit, home, micro?, tables? }]: the trim each wants (tools/rack_levels.mjs)
//   build/s88level songs [ui] [--write]     every demo song (its sections, up to 240 s): each track's loudness against its
//                                           role's place in the mix, then the whole to -14 LUFS. --write puts the trims
//                                           in tools/levels.json, which tools/make_songs.js applies (tools/mix_levels.js);
//                                           then run make_songs.js. Run it again after: the trims add up.
#include "../src/stellate88/MixConst.h"
#include "../src/stellate88/Studio.h"
#include "../src/stellate88/SmartMix.h"
#include "../tests/Loudness.h"
#include "preset_names.h"
#include <algorithm>
#include <cstdio>
#include <cstring>
#include <dirent.h>
#include <fstream>
#include <map>
#include <sstream>
#include <string>
#include <vector>

using namespace s88;

namespace {
constexpr double SR = 48000;
constexpr int BLOCK = 512;
constexpr double PRESET_TARGET = -20; // LUFS of one preset at C3 alone, track at 100, master at unity
constexpr double PEAK_CEILING = -1; // dBFS: no preset alone goes over it at velocity 100
constexpr double SONG_TARGET = -14;   // LUFS integrated of a demo song through the whole master
constexpr double LIMIT_DB = 3;
constexpr double SONG_SECS = 240;     // the most of a demo song it hears (from the top, SONG mode)        // the most the master's limiter may take off a song's peaks, 99% of the time
// where each role sits against the song's drums (LU)
double roleOffset(int role) { return role >= 0 && role < ROLE_COUNT ? ROLE_TARGET_DB[role] : -7; } // (Mix.h)

std::string readFile(const std::string& p) { std::ifstream f(p, std::ios::binary); std::stringstream s; s << f.rdbuf(); return s.str(); }
void writeFile(const std::string& p, const std::string& s) { std::ofstream f(p, std::ios::binary); f << s; }
// as tools/presets.js writes them: one preset a line
std::string presetsText(const Json& list) {
    std::string s = list.dump(), out;
    out.reserve(s.size() + list.size());
    const std::string key = "},{\"name\"";
    for (size_t i = 0; i < s.size(); ++i) {
        if (s.compare(i, key.size(), key) == 0) { out += "},\n{\"name\""; i += key.size() - 1; continue; }
        out += s[i];
    }
    return out;
}
double median(std::vector<double> v) { if (v.empty()) return 0; std::sort(v.begin(), v.end()); return v[v.size() / 2]; }

// The note a patch is measured at: C3, but a simulated wind in the middle of its own range. A piccolo at C3 is far under
// its lowest note and nearly silent: levelled there it plays 15 dB too loud where it is played.
int home(const Json& patch) {
    const Json& op = patch["ops"][size_t(0)];
    const std::string type = op["type"].str("");
    const int wave = int(op["wave"].num(0));
    if (type == "WIND") switch (wave) {
        case 4: return 72; case 5: return 65; case 6: return 48; case 7: return 36;     // oboe, English horn, bassoon, contra
        case 8: return 67; case 9: return 53;                                           // clarinet, bass clarinet
        case 10: return 76; case 11: return 88; case 12: return 77; case 13: return 74; // flute, piccolo, recorder, pan pipes
        case 14: return 72; case 15: return 77;                                         // shakuhachi, ocarina
        default: return 48;
    }
    if (type == "PHYS" && (wave == 14 || wave == 32)) return 72; // harmonica, melodica
    if (type == "PHYS" && wave >= 9 && wave <= 12) return wave == 9 ? 72 : wave == 10 ? 65 : wave == 11 ? 52 : 40; // violin, viola, cello, double bass
    if (type == "PHYS" && (wave == 13 || wave == 15)) return 60; // accordion, harmonium
    return 48;
}
// A bowed string's wood makes one note 6 dB louder than the next, so one note is no measure of it (the violin's home, G4, had
// the whole violin 6 dB too quiet): these are levelled on the median of every note in their range. Lowest and highest key; none: { 0, -1 }
std::pair<int, int> everyNote(const Json& patch) {
    const Json& op = patch["ops"][size_t(0)];
    if (op["type"].str("") != "PHYS") return { 0, -1 };
    for (size_t i = 1; i < patch["ops"].size(); ++i) if (patch["ops"][i]["type"].str("OFF") != "OFF") return { 0, -1 }; // (several at once, as a quartet: its home)
    switch (int(op["wave"].num(0))) {
        case 9: return { 55, 93 }; case 10: return { 48, 84 }; case 11: return { 36, 72 }; case 12: return { 28, 60 }; // violin, viola, cello, double bass
        default: return { 0, -1 };
    }
}
// tagged "spoken", with words of its own: levelled on them (a whisper's held vowel is nearly nothing, its words are not)
bool speaks(const Json& item) {
    if (!item["lyric"].isString() || !item["tags"].isArray()) return false;
    for (const auto& t : item["tags"].items()) if (t.str("") == "spoken") return true;
    return false;
}
struct Measure {
    std::string lib, wav, tj, tw;
    std::unique_ptr<Studio> fresh() const {
        auto st = std::make_unique<Studio>();
        st->loadLibrary(lib, reinterpret_cast<const uint8_t*>(wav.data()), wav.size());
        st->loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
        st->prepare(SR, BLOCK);
        return st;
    }
    // one preset, alone: the master at unity and out of the way; one that speaks says its own words (a singer
    // holds a vowel, as a song's long notes do); its largest
    // sample in `peak` (dBFS)
    double preset(const Json& item, double* peak = nullptr) const {
        const auto [low, high] = item["kit"].isArray() ? std::pair<int, int> { 0, -1 } : everyNote(item["patch"]);
        if (high < low) return at(item, int(item["home"].num(home(item["patch"]))), peak);
        std::vector<double> loud;
        double top = -200;
        for (int n = low; n <= high; ++n) { double p = -200; loud.push_back(at(item, n, &p)); top = std::max(top, p); }
        if (peak) *peak = top;
        return median(loud);
    }
    double at(const Json& item, int n, double* peak) const {
        auto st = fresh();
        const bool kit = item["kit"].isArray();
        bool ok = false;
        Json song = Json::parse("{\"v\":2,\"name\":\"L\",\"bpm\":120,\"tracks\":[{\"name\":\"T\",\"level\":100}],\"master\":" + std::to_string(100.0 / s88::MASTER_GAIN) + ","
                                "\"mix\":{\"glue\":0,\"tape\":0,\"limiter\":0,\"monoBass\":0,\"comp\":1}}", &ok);
        Json& tr = song.find("tracks")->at(0);
        if (kit) { tr.set("mode", Json(3)); tr.set("kit", item["kit"]); }
        else { tr.set("mode", Json(0)); tr.set("patch", item["patch"]); if (speaks(item)) tr.set("lyric", item["lyric"]); }
        for (const char* k : { "micro", "tables" }) if (item[k].isArray()) song.set(k, item[k]); // (a rack's own designs, which its patch only names)
        st->setSong(song);
        Engine& e = st->engine();
        std::vector<float> L(BLOCK), R(BLOCK);
        meas::LoudnessMeter mm(SR);
        float top = 0;
        e.process(L.data(), R.data(), nullptr, BLOCK);
        auto run = [&](double secs) { for (int b = 0; b < int(secs * SR / BLOCK); ++b) { e.process(L.data(), R.data(), nullptr, BLOCK); mm.push(L.data(), R.data(), BLOCK); for (int i = 0; i < BLOCK; ++i) top = std::max({ top, std::fabs(L[size_t(i)]), std::fabs(R[size_t(i)]) }); } };
        if (kit) for (int p = 0; p < int(item["kit"].size()); ++p) { e.noteOn(0, p, 100); run(0.3); }
        else { e.noteOn(0, n, 100); run(2.0); e.noteOff(0, n); run(0.4); } // (two seconds: a slow pad is at its loudest)
        if (peak) *peak = 20 * std::log10(double(top) + 1e-10);
        return mm.result().momentaryMax; // the loudest 400 ms: fair to a pluck and a pad alike
    }
    // (spec 74) an insert preset: a phrase (a patch's chord, then a note, a second each) through it, its wet alone (MIX
    // 100, no trim), or dry (none): the loudest 400 ms
    double insert(const Json& patch, const Json* ins) const {
        auto st = fresh();
        bool ok = false;
        Json song = Json::parse("{\"v\":2,\"name\":\"L\",\"bpm\":120,\"tracks\":[{\"name\":\"T\",\"level\":100,\"mode\":0}],\"master\":" + std::to_string(100.0 / s88::MASTER_GAIN) + ","
                                "\"mix\":{\"glue\":0,\"tape\":0,\"limiter\":0,\"monoBass\":0,\"comp\":1}}", &ok);
        Json& tr = song.find("tracks")->at(0);
        tr.set("patch", patch);
        if (ins) { Json i = *ins; i.set("mix", Json(100)); i.set("gain", Json(0)); Json l = Json::array(); l.push(i); tr.set("inserts", l); }
        st->setSong(song);
        Engine& e = st->engine();
        std::vector<float> L(BLOCK), R(BLOCK);
        meas::LoudnessMeter mm(SR);
        for (int b = 0; b < 20; ++b) e.process(L.data(), R.data(), nullptr, BLOCK); // (the insert made off the audio thread meanwhile)
        auto run = [&](double secs) { for (int b = 0; b < int(secs * SR / BLOCK); ++b) { e.process(L.data(), R.data(), nullptr, BLOCK); mm.push(L.data(), R.data(), BLOCK); } };
        for (int n : { 48, 52, 55 }) e.noteOn(0, n, 100);
        run(1.0);
        for (int n : { 48, 52, 55 }) e.noteOff(0, n);
        e.noteOn(0, 60, 110); run(1.0); e.noteOff(0, 60); run(1.0);
        return mm.result().momentaryMax;
    }
    // a song: the whole (through the master) and each track (its output, as the mix hears it)
    struct SongLoud { double whole; std::vector<double> tracks; std::vector<int> roles; double limP99 = 0; };
    SongLoud song(const Json& song, double maxSecs) const {
        auto st = fresh();
        st->setSong(song);
        Engine& e = st->engine();
        std::vector<float> L(BLOCK), R(BLOCK);
        std::vector<std::vector<float>> to(size_t(2 * numTracks), std::vector<float>(BLOCK));
        float* outs[2 * numTracks];
        for (int c = 0; c < 2 * numTracks; ++c) outs[c] = to[size_t(c)].data();
        e.process(L.data(), R.data(), outs, BLOCK);
        st->setTransport(1, 0, 0, -1);
        st->command({ Command::Play });
        const int nt = int(song["tracks"].size());
        // (metered as it plays: the 100 ms energies kept, not the samples; a whole song's tracks held 2.1 GB)
        meas::LoudnessMeter mm(SR);
        std::vector<meas::LoudnessMeter> tm(static_cast<size_t>(nt), meas::LoudnessMeter(SR));
        // the song as SONG mode plays it from the top: its sections in order, repeats included (a song without sections:
        // its loop). It heard only the loop (16 bars when a song has none) and judged RIVER by its intro, where the
        // singer has hardly begun; SMART MIX hears the whole, and the two disagreed by 15 LU
        int bars = 0;
        for (const auto& x : song["sections"].items()) bars += std::max(1, int(x["bars"].integer(4))) * std::max(1, int(x["repeat"].integer(1)));
        if (bars <= 0) bars = int(song["loop"][1].integer(16) - song["loop"][0].integer(0));
        const double secs = std::min(maxSecs, bars * 4 * 60.0 / song["bpm"].num(120));
        std::vector<double> lim;
        for (int b = 0; b < int(secs * SR / BLOCK); ++b) {
            e.process(L.data(), R.data(), outs, BLOCK);
            lim.push_back(e.status().mix.limiterGr);
            mm.push(L.data(), R.data(), BLOCK);
            for (int t = 0; t < nt; ++t) tm[size_t(t)].push(to[size_t(2 * t)].data(), to[size_t(2 * t + 1)].data(), BLOCK);
        }
        SongLoud r;
        r.whole = mm.result().integrated;
        std::sort(lim.begin(), lim.end());
        r.limP99 = lim.empty() ? 0 : lim[lim.size() * 99 / 100];
        const Status s = e.status();
        for (int t = 0; t < nt; ++t) { r.tracks.push_back(tm[size_t(t)].result().integrated); r.roles.push_back(s.mix.role[t]); }
        return r;
    }
};
} // namespace

int main(int argc, char** argv) {
    const std::string mode = argc > 1 ? argv[1] : "presets";
    std::string ui = "ui";
    bool write = false, check = false;
    int off = 0;
    std::vector<std::string> only;
    for (int i = 2; i < argc; ++i) {
        if (std::strcmp(argv[i], "--only") == 0 && i + 1 < argc) { only.push_back(argv[++i]); continue; }
        if (std::strcmp(argv[i], "--write") == 0) write = true;
        else if (std::strcmp(argv[i], "--check") == 0) check = true;
        else ui = argv[i];
    }
    const std::string levelsPath = ui + "/../tools/levels.json";
    Measure m { readFile(ui + "/samples.json"), readFile(ui + "/samples.wav"), readFile(ui + "/tables.json"), readFile(ui + "/tables.wav") };
    bool ok = false;
    Json levels = Json::parse(readFile(levelsPath), &ok);
    if (!ok || !levels.isObject()) levels = Json::object();
    auto section = [&](const char* k) -> Json& { Json* s = levels.find(k); return s && s->isObject() ? *s : levels.set(k, Json::object()); };

    if (mode == "sounds") { // (tools/rack_levels.mjs: [{ name, patch | kit, home }] in the file named; each one's trim in dB, a line each)
        const Json list = Json::parse(readFile(ui), &ok);
        for (const Json& item : list.items()) {
            double peak = -200;
            const double l = m.preset(item, &peak), trim = std::min(PRESET_TARGET - l, PEAK_CEILING - peak);
            std::printf("%s\t%.2f\t%.1f\t%.1f\n", item["name"].str("").c_str(), std::round(std::clamp(trim, -24.0, 24.0) * 10) / 10, l, peak);
        }
        return 0;
    }

    if (mode == "presets") {
        for (const char* file : { "patches.json", "kits.json" }) {
            const bool kits = std::strcmp(file, "kits.json") == 0;
            Json list = Json::parse(readFile(ui + "/presets/" + file), &ok);
            Json& rec = section(kits ? "kits" : "patches");
            std::vector<double> before, after;
            std::vector<size_t> at; // (which each is in the list)
            for (size_t i = 0; i < list.size(); ++i) if (only.empty() || std::any_of(only.begin(), only.end(), [&](const std::string& n) { return presetIs(list[i], n); })) at.push_back(i);
            for (int pass = 0; pass < (write ? 3 : 1); ++pass) {
                std::vector<double> now;
                for (const size_t k : at) {
                    Json& item = list.at(k);
                    double peak = -200;
                    const double l = m.preset(item, &peak);
                    now.push_back(l);
                    if (!write || pass == 2) continue;
                    // the trim to the target, into patch.gain (every pad's, on a kit): the MXA-88 applies it per track
                    double trim = std::min(PRESET_TARGET - l, PEAK_CEILING - peak); // (a sharp pluck stops short of clipping)
                    if (std::fabs(trim) < 0.25 || l < -80) continue;
                    const double total = std::round(std::clamp(item["level"].num(0) + trim, -24.0, 24.0) * 100) / 100;
                    if (kits) for (auto& p : item.find("kit")->items()) p.set("gain", Json(total));
                    else item.find("patch")->set("gain", Json(total));
                    item.set("level", Json(total));
                    rec.set(item["name"].str("?"), Json(total));
                }
                if (pass == 0) before = now; else after = now;
            }
            auto spread = [](const std::vector<double>& v, const char* what, const char* f) {
                std::vector<double> s = v;
                s.erase(std::remove_if(s.begin(), s.end(), [](double x) { return x < -60; }), s.end());
                std::sort(s.begin(), s.end());
                if (s.empty()) return;
                int in = 0;
                for (double x : s) in += std::fabs(x - PRESET_TARGET) <= 1.5;
                std::printf("%-13s %-7s %3zu presets: %.1f .. %.1f LUFS (spread %.1f LU, middle 80%% %.1f LU), median %.1f; %d within 1.5 LU of %.0f\n",
                            f, what, s.size(), s.front(), s.back(), s.back() - s.front(), s[s.size() * 9 / 10] - s[s.size() / 10], median(s), in, PRESET_TARGET);
            };
            spread(before, "before", file);
            if (write) {
                spread(after, "after", file);
                for (size_t i = 0; i < after.size(); ++i)
                    if (std::fabs(after[i] - PRESET_TARGET) > 1.5) std::printf("     outside: %s %.1f LUFS (trim %+.1f dB, the most it takes)\n", list[at[i]]["name"].str("?").c_str(), after[i], list[at[i]]["level"].num(0));
                writeFile(ui + "/presets/" + file, presetsText(list));
            } else {
                for (size_t i = 0; i < before.size(); ++i) {
                    const bool out = std::fabs(before[i] - PRESET_TARGET) > 1.5;
                    off += out;
                    if (!check || out) std::printf("     %-22s %6.1f%s\n", list[at[i]]["name"].str("?").c_str(), before[i], out ? "  OUTSIDE 1.5 LU" : "");
                }
            }
        }
    } else if (mode == "inserts") {
        // (spec 74) each library insert's presets (HALL 16 .. GRANULAR): the wet as loud as the dry phrase, the trim its
        // insert.gain (tools/levels.json "inserts", which tools/presets.js puts on); --check: each within 1.5 LU
        static const char* LIB[] = { "HALL 16", "TANK", "CLOUD", "MULTIBAND", "LIMITER", "FREQ SHIFT", "DIODE CLIP", "GRANULAR", "AMP" };
        Json patches = Json::parse(readFile(ui + "/presets/patches.json"), &ok), list = Json::parse(readFile(ui + "/presets/inserts.json"), &ok);
        Json patch;
        for (const auto& p : patches.items()) if (presetIs(p, "INIT")) patch = p["patch"];
        const double dry = m.insert(patch, nullptr);
        Json& rec = section("inserts");
        std::printf("the phrase dry: %.1f LUFS\n", dry);
        for (const auto& item : list.items()) {
            const Json& ins = item["insert"];
            const std::string t = ins["type"].str("");
            if (!only.empty() && std::none_of(only.begin(), only.end(), [&](const std::string& n) { return presetIs(item, n); })) continue;
            if (std::find_if(std::begin(LIB), std::end(LIB), [&](const char* x) { return t == x; }) == std::end(LIB)) continue;
            const double wet = m.insert(patch, &ins), trim = std::round(std::clamp(dry - wet, -24.0, 24.0) * 100) / 100, now = wet + ins["gain"].num(0);
            const bool out = std::fabs(now - dry) > 1.5;
            off += check && out;
            std::printf("     %-18s %-11s wet %6.1f, trim %+6.2f dB%s\n", item["name"].str("?").c_str(), t.c_str(), wet, trim, check && out ? "  OUTSIDE 1.5 LU" : "");
            if (write) rec.set(item["name"].str("?"), Json(trim));
        }
    } else if (mode == "songs") {
        std::vector<std::string> files;
        DIR* d = opendir((ui + "/songs").c_str());
        for (dirent* en; d && (en = readdir(d));) { std::string n = en->d_name; if (n.size() > 5 && n.substr(n.size() - 5) == ".json" && n != "index.json" && n != "init.json") files.push_back(n); }
        if (d) closedir(d);
        std::sort(files.begin(), files.end());
        Json& rec = section("songs");
        for (const auto& f : files) {
            Json song = Json::parse(readFile(ui + "/songs/" + f), &ok);
            const auto a = m.song(song, SONG_SECS);
            // the anchor: where the drums are (or would be, from the other tracks), as the median of the tracks' implied anchors
            std::vector<double> anchors;
            for (size_t t = 0; t < a.tracks.size(); ++t) if (a.tracks[t] > -60) anchors.push_back(a.tracks[t] - roleOffset(a.roles[t]));
            double A = median(anchors);
            // a track that should come up but is at the top of its fader brings the others down instead (the song's
            // gain makes the level up)
            double shortfall = 0;
            for (size_t t = 0; t < a.tracks.size(); ++t) {
                if (a.tracks[t] <= -60) continue;
                const double up = (A + roleOffset(a.roles[t])) - a.tracks[t] - 1.0; // to the dead band's edge
                const double room = 20 * std::log10(100 / std::max(1.0, song["tracks"][t]["level"].num(80)));
                if (up > 0.5) shortfall = std::max(shortfall, up - room);
            }
            A -= std::min(6.0, shortfall);
            Json* r = rec.find(f);
            if (r == nullptr || !r->isObject()) r = &rec.set(f, Json::object());
            Json* trims = r->find("tracks");
            if (trims == nullptr || !trims->isObject()) trims = &r->set("tracks", Json::object());
            std::printf("%-22s %6.1f LUFS; tracks against their roles (LU):", f.c_str(), a.whole);
            double worst = 0;
            std::map<std::string, int> seen;
            for (size_t t = 0; t < a.tracks.size(); ++t) {
                const Json& tj = song["tracks"][t];
                const std::string base = tj["name"].str("?");
                const int nth = ++seen[base];
                const std::string name = nth > 1 ? base + " #" + std::to_string(nth) : base; // as tools/mix_levels.js keys them
                const double off = a.tracks[t] > -60 ? a.tracks[t] - (A + roleOffset(a.roles[t])) : 0;
                std::printf(" %s %s %+.1f", name.c_str(), ROLE_NAMES[a.roles[t]], off);
            if (std::getenv("S88_LEVELS")) std::printf(" (%.1f LUFS, the anchor %.1f)", a.tracks[t], A);
                // inside 1.5 LU: left as the composer had it; outside: brought to the edge (6 dB at most at a time; level <= 100)
                if (std::fabs(off) <= 1.5) continue;
                worst = std::max(worst, std::fabs(off));
                double delta = -smart::deadBandMove(off);
                delta = std::clamp(delta, -6.0, 6.0);
                const double lv = tj["level"].num(80);
                delta = std::min(delta, 20 * std::log10(100 / std::max(1.0, lv)));
                const double total = std::round(((*trims)[name].num(0) + delta) * 100) / 100;
                trims->set(name, Json(total));
            }
            // the whole to the target, by song.mix.gain (after the tracks moved: approximately; run it again to settle)
            // ... but no louder than the true-peak limiter can make it without working hard: its reduction at most
            // LIMIT_DB for 99% of the song. (Without that the trim went on up into the master's limiter and, before it
            // came after the limiter, the tape: RIVER +16 dB, its peaks 13 dB into a clip; Paul: "Choir voices now
            // distort -- even lower volumes".) Such a song plays under -14 LUFS; it says so.
            const double want = r->operator[]("gain").num(0) + (SONG_TARGET - a.whole);
            const double cap = r->operator[]("gain").num(0) - std::max(0.0, a.limP99 - LIMIT_DB);
            const double gain = std::round(std::min(want, cap) * 100) / 100;
            if (cap < want) std::printf(" [the limiter: %.1f dB at the 99th percentile, the trim held to %+.1f]", a.limP99, cap);
            r->set("gain", Json(std::clamp(gain, -24.0, 24.0)));
            std::printf("; worst %.1f LU; gain %+.1f dB\n", worst, gain);
        }
    } else {
        std::printf("usage: s88level presets|songs [ui] [--write|--check]\n");
        return 1;
    }
    if (write) { writeFile(levelsPath, levels.dump() + "\n"); std::printf("wrote %s\n", levelsPath.c_str()); }
    if (check) { std::printf("%s: %d preset(s) outside 1.5 LU of %.0f LUFS\n", off ? "FAIL" : "ok", off, PRESET_TARGET); return off ? 1 : 0; }
    return 0;
}
