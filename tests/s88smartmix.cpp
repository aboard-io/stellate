// SMART MIX's levels (src/stellate88/SmartMix.h). 1 to 8: from each part's notes and role, by rule, with the rule as its own
// judge. 9: by ear (SmartListen.h), judged by a meter of the test's own. 10: what lets a lost part
// through (SmartClear.h). tools/smart_lab.cpp is the whole trial.
//   1. it is quick (every demo song under 20 ms) and deterministic (twice, the same answer, byte for byte)
//   2. the notes read: a part's range, its notes at once, a kit's hits a beat, the share of the song it plays
//   3. the rules: a doubling of the notes at once 3 dB; under C2 2 dB less an octave; velocity 50 6 dB under 100
//   4. the places: every demo song, its ops applied, each part within the dead band of its role's place
//   5. idempotent: its ops applied, a second run moves no level more than 0.2 dB
//   6. a track 20 dB too loud is brought back (within 3 dB: the dead band leaves 1, and it moved the parts' middle)
//   7. its ops are what the screen applies: levels and the song's trim, in range; the master to the target
//   8. a genre's profile moves the places (the drums up 3 dB: their fader up against the others)
// (Undo: tests/ui applies the ops as one step and undoes them. The EQ and dynamics: tests/s88smarteq.cpp.)
#include "../src/stellate88/SmartMix.h"
#include "../src/stellate88/SmartListen.h"
#include "../src/stellate88/Studio.h"
#include "Loudness.h"
#include <memory>
#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <dirent.h>
#include <fstream>
#include <sstream>
#include <string>
#include <vector>

using namespace s88;

namespace {
int failures = 0;
void check(bool ok, const std::string& what) { std::printf("%s %s\n", ok ? "ok  " : "FAIL", what.c_str()); if (!ok) ++failures; }
std::string readFile(const std::string& p) { std::ifstream f(p, std::ios::binary); std::stringstream s; s << f.rdbuf(); return s.str(); }
const std::string UI = S88_UI_DIR;
void apply(Json& doc, const Json& ops) {
    for (const auto& op : ops.items()) {
        const Json& path = op["path"];
        Json* at = &doc;
        for (size_t i = 0; i + 1 < path.size(); ++i) at = path[i].isString() ? at->find(path[i].str()) : &at->at(size_t(path[i].integer()));
        const Json& last = path[path.size() - 1];
        if (last.isString()) at->set(last.str(), op["value"]); else at->at(size_t(last.integer())) = op["value"];
    }
}
Json mix(const Json& doc, const Json& opts = Json::object()) { return smart::smartMix(songFromJson(doc), doc, opts); }
// a one-pattern song of tracks (each {name, mode, notes, more})
std::string notes(std::initializer_list<int> ns, int len, int step, int vel = 100, int at = 0) {
    std::string s; int k = 0;
    for (int n : ns) { s += std::string(s.empty() ? "" : ",") + "{\"s\":" + std::to_string(at + k * step) + ",\"n\":" + std::to_string(n) + ",\"l\":" + std::to_string(len) + ",\"v\":" + std::to_string(vel) + "}"; ++k; }
    return s;
}
std::string track(const std::string& name, int mode, const std::string& ns, const std::string& more = "") {
    return "{\"name\":\"" + name + "\",\"mode\":" + std::to_string(mode) + ",\"level\":80,\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[" + ns + "]}]" + more + "}";
}
std::string song(const std::vector<std::string>& tracks) {
    std::string t, pats;
    for (size_t i = 0; i < tracks.size(); ++i) { t += (i ? "," : "") + tracks[i]; pats += std::string(i ? "," : "") + "0"; }
    return "{\"version\":3,\"bpm\":120,\"tracks\":[" + t + "],\"scenes\":[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[" + pats + "]}],\"sections\":[{\"scene\":\"s1\",\"bars\":8}]}";
}
} // namespace

int main() {
    std::vector<std::string> demos;
    { DIR* dir = opendir((UI + "/songs").c_str()); for (dirent* en; dir && (en = readdir(dir));) { std::string f = en->d_name; if (f.size() > 5 && f.substr(f.size() - 5) == ".json" && f != "index.json" && f != "init.json") demos.push_back(f); } if (dir) closedir(dir); std::sort(demos.begin(), demos.end()); }
    check(demos.size() >= 10, "the demo songs (" + std::to_string(demos.size()) + ")");
    // (each demo as the engine has it: migrated, defaults in)
    auto load = [&](const std::string& f) { Studio st; st.setSong(readFile(UI + "/songs/" + f)); return st.song(); };

    // ---- 1. quick, deterministic
    {
        double worst = 0; std::string at;
        bool same = true;
        for (const std::string& f : demos) {
            const Json doc = load(f);
            const auto t0 = std::chrono::steady_clock::now();
            const Json r = mix(doc);
            const double ms = std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - t0).count();
            if (ms > worst) { worst = ms; at = f; }
            same = same && mix(doc).dump() == r.dump();
        }
        check(worst < 20, "every demo song mixed in under 20 ms (the slowest " + at + ", " + std::to_string(worst) + " ms)");
        check(same, "deterministic: twice, the same answer");
    }

    // ---- 2. the notes read
    {
        const std::string kick = ",\"kit\":[{\"name\":\"KICK\",\"note\":36,\"ops\":[{\"type\":\"DRUM\",\"wave\":0,\"level\":100}]}]";
        const Json doc = Json::parse(song({ track("DRUMS", 3, notes({ 0, 0, 0, 0, 0, 0, 0, 0 }, 1, 2), kick), track("BASS", 1, notes({ 28, 31, 35, 40 }, 4, 4)),
                                            track("KEYS", 0, notes({ 48, 52, 55 }, 16, 0)), track("LEAD", 1, notes({ 72, 74 }, 2, 2, 100, 8)) }));
        const smart::Parts P = smart::analyze(songFromJson(doc));
        const smart::Part &d = P.tracks[0], &b = P.tracks[1], &k = P.tracks[2], &l = P.tracks[3];
        std::printf("     DRUMS %.1f hits a beat, kick %d; BASS %d..%d (%.0f Hz), at once %.2f; KEYS at once %.2f; LEAD plays %.2f of the song\n", d.poly, d.kick, b.lo, b.hi, b.lowHz, b.poly, k.poly, l.activity);
        check(d.drums && d.kick && std::fabs(d.poly - 2) < 0.01, "a kit: two hits a beat, a kick on a pad");
        check(b.role == ROLE_BASS && b.lo == 28 && b.hi == 40 && std::fabs(b.lowHz - 41.2) < 0.1 && std::fabs(b.poly - 1) < 0.01, "the bass: E1 to E2, one note at a time");
        check(k.role != ROLE_BASS && std::fabs(k.poly - 3) < 0.01 && k.med == 52, "the keys: three notes at once, E3 in the middle");
        check(std::fabs(l.activity - 0.5) < 0.05 && std::fabs(d.activity - 1) < 1e-9, "the lead plays half the song (the second half of each bar), the drums all of it");
    }

    // ---- 3. the rules
    {
        auto rule = [&](const std::string& ns, int mode = 0) { return smart::analyze(songFromJson(Json::parse(song({ track("KEYS", mode, ns) })))).tracks[0].ruleDb; };
        const double one = rule(notes({ 60 }, 16, 0)), two = rule(notes({ 60, 67 }, 16, 0)), four = rule(notes({ 60, 64, 67, 71 }, 16, 0));
        check(std::fabs(two - one - 3) < 0.01 && std::fabs(four - one - 6) < 0.01, "a doubling of the notes at once: 3 dB (" + std::to_string(two - one) + ", " + std::to_string(four - one) + ")");
        const double c1 = rule(notes({ 24 }, 16, 0), 1), c2 = rule(notes({ 36 }, 16, 0), 1), c3 = rule(notes({ 48 }, 16, 0), 1);
        check(std::fabs(c2 - c1 - 2) < 0.01 && std::fabs(c3 - c2) < 0.01, "under C2: 2 dB less an octave; over it none (" + std::to_string(c2 - c1) + ")");
        const double v50 = rule(notes({ 60 }, 16, 0, 50));
        check(std::fabs(one - v50 - 20 * std::log10(2.0)) < 0.01, "velocity 50: 6 dB under 100");
        check(std::fabs(one - smart::REF_LUFS - 20 * std::log10(0.8)) < 0.01, "a levelled sound at its fader: -20 LUFS at 100, the fader's dB on it");
    }

    // ---- 4. the places, 5. idempotent, 7. the ops in range and the master at the target
    {
        int parts = 0, placed = 0, idem = 0, songs = 0, master = 0;
        std::string far, moved;
        for (const std::string& f : demos) {
            Json doc = load(f);
            const Json r = mix(doc);
            bool inRange = true;
            for (const auto& op : r["ops"].items()) {
                const std::string k = op["path"][size_t(0)].str("") == "tracks" ? op["path"][size_t(2)].str("") : op["path"][size_t(0)].str("");
                if (k == "level") inRange = inRange && op["value"].num(-1) >= 0 && op["value"].num(-1) <= 200;
                if (k == "mix") { const double g = op["value"].isObject() ? op["value"]["gain"].num(0) : op["value"].num(0); inRange = inRange && g >= -24 && g <= 24; }
            }
            check(inRange, f + ": its levels 0..200, its trim -24..24 dB");
            apply(doc, r["ops"]);
            const Json r2 = mix(doc);
            ++songs;
            double worst = 0;
            for (const auto& t : r2["report"]["tracks"].items()) {
                worst = std::max(worst, std::fabs(t["moved"].num(0)));
                if (!t["target"].isNumber()) continue;
                ++parts;
                const double off = t["loudness"].num(0) - t["target"].num(0);
                if (std::fabs(off) <= 2.0 || t["why"].str("") == "at the top" || t["lanes"].isNumber()) ++placed; else far += " " + f + " " + t["name"].str("") + std::to_string(off).substr(0, 5);
            }
            idem += worst < 0.2;
            if (worst >= 0.2) moved += " " + f;
            master += std::fabs(r2["report"]["master"]["after"].num(0) - r2["report"]["master"]["target"].num(0)) < 0.5;
        }
        check(placed == parts, "every part within 2 dB of its role's place after SMART MIX (" + std::to_string(placed) + " of " + std::to_string(parts) + ")" + far.substr(0, 300));
        check(idem == songs, "a second run moves nothing (" + std::to_string(idem) + " of " + std::to_string(songs) + ")" + moved);
        check(master == songs, "the master at the target (" + std::to_string(master) + " of " + std::to_string(songs) + ")");
    }

    // ---- 6. a track 20 dB too loud is brought back
    {
        Json doc = load("band-jazz.json");
        apply(doc, mix(doc)["ops"]);
        const double was = doc["tracks"][size_t(1)]["level"].num(0);
        Json loud = doc;
        Json& tr = loud.find("tracks")->at(1);
        tr.set("level", std::min(200.0, was * 10));
        const Json r = mix(loud);
        apply(loud, r["ops"]);
        const double now = loud["tracks"][size_t(1)]["level"].num(0), others = loud["tracks"][size_t(0)]["level"].num(0) / doc["tracks"][size_t(0)]["level"].num(1);
        const double rel = 20 * std::log10(now / was / others);
        check(std::fabs(rel) < 3, "a track 20 dB too loud comes back within 3 dB of its place against the others (the dead band's 1, the middle it moved; " + std::to_string(rel) + " dB)");
    }

    // ---- 8. a genre's profile moves the places
    {
        const Json doc = load("band-jazz.json");
        Json prof = Json::object(), dr = Json::object();
        dr.set("drums", 3); prof.set("roleDb", dr);
        Json o = Json::object(); o.set("profile", prof);
        Json a = doc, b = doc;
        apply(a, mix(doc)["ops"]); apply(b, mix(doc, o)["ops"]);
        int dt = -1, ot = -1;
        for (size_t t = 0; t < a["tracks"].size(); ++t) { const int m = int(a["tracks"][t]["mode"].integer(0)); if (m == 3 && dt < 0) dt = int(t); else if (m != 3 && ot < 0) ot = int(t); }
        const double d = 20 * std::log10((b["tracks"][size_t(dt)]["level"].num(1) / b["tracks"][size_t(ot)]["level"].num(1)) / (a["tracks"][size_t(dt)]["level"].num(1) / a["tracks"][size_t(ot)]["level"].num(1)));
        check(d > 1.5 && d < 4.5, "a profile's drums +3: the drums up against the others (" + std::to_string(d) + " dB)");
    }

    // ---- 8b. heard near enough: what is within `near` dB of right stays, and one that is not is brought to it alone
    {
        const Json doc = load("band-jazz.json");
        const size_t nt = doc["tracks"].size();
        auto told = [&](double off) {
            Json l = Json::array(), places = Json::array(), h = Json::object(), o = Json::object();
            for (size_t t = 0; t < nt; ++t) { l.push(-30 + (t % 2 ? 0.8 : -0.8) + (t == 2 ? off : 0)); places.push(-30); }
            h.set("tracks", l); h.set("master", -17.4); h.set("slope", 1);
            o.set("heard", h); o.set("places", places); o.set("target", -17); o.set("near", 2); o.set("eq", 0); o.set("inserts", 0);
            return mix(doc, o)["ops"];
        };
        check(told(0).size() == 0, "a mix that is right already is left as it is");
        const Json ops = told(6);
        bool alone = ops.size() > 0;
        for (const Json& op : ops.items()) alone = alone && (op["path"][size_t(0)].str("") == "mix" || op["path"][size_t(1)].integer(-1) == 2);
        check(alone, "one part 6 dB over moves, and the others stay");
        const Json low = told(-6);
        std::vector<double> by(nt, 0);
        for (const Json& op : low.items()) if (op["path"].size() == 3 && op["path"][size_t(2)].str("") == "level") { const size_t t = size_t(op["path"][size_t(1)].integer(0)); by[t] = 20 * std::log10(op["value"].num(1) / doc["tracks"][t]["level"].num(1)); }
        bool even = by[0] < -0.5; // (they do go down)
        for (size_t t = 0; t < nt; ++t) if (t != 2) even = even && std::fabs(by[t] - by[t ? 0 : 1]) < 0.2;
        check(even, "one that has no room to come up: the others go down together");
    }

    // ---- 9. by ear (SmartListen.h), judged by another meter over the whole song: each part at the place it was given,
    // and the same balance back after every fader is thrown. (The whole judge, over many songs: tools/smart_lab.cpp)
    {
        auto read = [&](const char* f) { return readFile(UI + "/" + f); };
        const std::string lj = read("samples.json"), lw = read("samples.wav"), tj = read("tables.json"), tw = read("tables.wav");
        auto fresh = [&] { auto st = std::make_unique<Studio>(); st->loadLibrary(lj, reinterpret_cast<const uint8_t*>(lw.data()), lw.size()); st->loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size()); st->prepare(48000, 512); return st; };
        auto byEar = [&](const Json& doc) { auto st = fresh(); return smart::smartMixHeard(*st, doc, Json::object()); };
        auto meter = [&](const Json& doc) {
            auto st = fresh();
            st->setSong(doc);
            st->setTransport(1, 0, 0, -1);
            std::vector<float> L(512), R(512), sb(size_t(Engine::stemCount) * 1024);
            st->engine().setStems(sb.data(), 512);
            const size_t nt = doc["tracks"].size();
            std::vector<meas::LoudnessMeter> m(nt, meas::LoudnessMeter { 48000 });
            for (int b = 0; b < 94; ++b) { st->engine().process(L.data(), R.data(), nullptr, 512); st->idle(); }
            st->command({ Command::Play });
            for (int b = 0; b < 100 * 94; ++b) { st->engine().process(L.data(), R.data(), nullptr, 512); if (b % 8 == 0) st->idle(); for (size_t t = 0; t < nt; ++t) m[t].push(&sb[2 * t * 512], &sb[(2 * t + 1) * 512], 512); }
            std::vector<double> out;
            for (auto& x : m) out.push_back(x.result().integrated);
            return out;
        };
        auto spread = [](std::vector<double> d) { std::vector<double> s = d; std::sort(s.begin(), s.end()); double w = 0; for (double x : d) w = std::max(w, std::fabs(x - s[s.size() / 2])); return w; };
        Json a = load("band-acid-house.json"), b = a;
        const Json r = byEar(a);
        smart::applyOps(a, r["ops"]);
        const std::vector<double> got = meter(a);
        std::vector<double> off;
        for (size_t t = 0; t < got.size(); ++t) off.push_back(got[t] - r["report"]["tracks"][t]["target"].num(0));
        check(spread(off) < 1, "by ear: every part within 1 LU of its place, by another meter (" + std::to_string(spread(off)) + ")");
        const double throws[4] = { 0.3, 1.8, 0.5, 0.25 };
        for (size_t t = 0; t < b["tracks"].size(); ++t) {
            Json& tr = b.find("tracks")->at(t);
            tr.set("level", tr["level"].num(80) * throws[t % 4]);
            if (Json* ps = tr.find("patterns")) for (size_t p = 0; p < ps->size(); ++p) if (Json* ls = ps->at(p).find("lanes")) for (size_t l = ls->size(); l-- > 0;) if (ls->at(l)["dst"].str("") == "LEVEL") { ls->at(l).set("on", 0); }
        }
        Json c = b;
        for (size_t t = 0; t < c["tracks"].size(); ++t) { Json& tr = c.find("tracks")->at(t); tr.set("level", 80); }
        smart::applyOps(b, byEar(b)["ops"]);
        smart::applyOps(c, byEar(c)["ops"]);
        const std::vector<double> x = meter(b), y = meter(c);
        std::vector<double> d;
        for (size_t t = 0; t < x.size(); ++t) d.push_back(x[t] - y[t]);
        check(spread(d) < 0.5, "by ear: the faders thrown 12 dB down and 5 up, the same balance comes back (" + std::to_string(spread(d)) + " LU)");
    }
    // ---- 10. letting a part through (SmartClear.h), from bands made by hand: a singer, a bass, a pad in the bass's upper
    // bands and far under it, and the pad's double on the other side
    {
        constexpr int F = 40;
        auto song = std::unique_ptr<Song>(new Song());
        song->nTracks = 4;
        for (int t = 0; t < 4; ++t) { Pattern p; NoteEv n; n.s = 0; n.n = t == 0 ? 72 : t == 1 ? 36 : 60; p.notes.push_back(n); song->tracks[size_t(t)].patterns.assign(1, p); }
        auto plan = [&](double pad, int nt) {
            smart::Sight g;
            g.nt = nt; g.frames = F; g.e.assign(size_t(F * nt * 2 * smart::Sight::NB), 0);
            for (int f = 0; f < F; ++f) for (int c = 0; c < 2; ++c) {
                for (int b = 14; b < 20; ++b) g.at(f, 0, c)[b] = 1e-2f;             // the singer, 1.6 to 5 kHz
                for (int b = 1; b < 14; ++b) g.at(f, 1, c)[b] = 1e-2f;              // the bass, 80 Hz to 1.3 kHz
                for (int b = 8; b < 12; ++b) g.at(f, 2, c)[b] = float(c == 0 ? pad : pad * 1e-3); // the pad, 400 to 800 Hz, on the left
                if (nt > 3) for (int b = 8; b < 12; ++b) g.at(f, 3, c)[b] = float(c == 1 ? pad : pad * 1e-3);
            }
            smart::ClearIn in { *song, *song, g, std::vector<double>(size_t(nt), -20), std::vector<double>(size_t(nt), -20), { ROLE_VOICE, ROLE_BASS, ROLE_PAD, ROLE_PAD }, { 0, 0, 0, 0 } };
            in.role.resize(size_t(nt));
            return smart::clearPlan(in);
        };
        const smart::Clear lost = plan(5e-4, 3), fine = plan(2e-2, 3), two = plan(5e-4, 4);
        check(lost.before[2] < 0.25 && lost.after[2] > lost.before[2] + 0.08, "a pad 13 dB under a bass is let through (" + std::to_string(lost.before[2]) + " to " + std::to_string(lost.after[2]) + ")");
        check(lost.bells[1].db < 0 && lost.bells[1].hz >= 350 && lost.bells[1].hz <= 1000, "by a dip in the bass where the pad is (" + std::to_string(lost.bells[1].db) + " dB at " + std::to_string(lost.bells[1].hz) + ")");
        check(lost.bells[0].db == 0 && lost.raise[0] == 0 && lost.after[0] > lost.before[0] - 0.02, "the singer is left alone, and as clear");
        bool still = true, inside = true;
        for (size_t t = 0; t < 3; ++t) { still = still && fine.bells[t].db == 0 && fine.raise[t] == 0; inside = inside && std::fabs(lost.bells[t].db) <= 4 && lost.raise[t] <= 3; }
        check(still, "where every part is clear, nothing is moved");
        check(inside, "no more than 4 dB of EQ and 3 of fader");
        check(two.bells[2].db == two.bells[3].db && two.raise[2] == two.raise[3] && std::fabs(two.before[2] - two.before[3]) < 1e-9, "a part and its double are one part");
    }
    std::printf(failures ? "\n%d FAILED\n" : "\nall ok\n", failures);
    return failures ? 1 : 0;
}
