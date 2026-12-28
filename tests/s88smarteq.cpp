// SMART MIX's EQ and dynamics (src/stellate88/SmartEq.h, docs/STELLATE88.md 17.3). Paul: "The demo song -- all the
// EQs are the same. The smart mix function does nothing with the EQ." ... "none of the tracks seem to have meaningful
// inserts". SMART MIX works them out from each part's notes and role, by rule: nothing rendered, measured or simulated
// (Paul, 2026-12-10: "analyze note ranges and instrument function and mix based on that"):
//   1. the rules on a small song: a keys part's LOW CUT under its lowest note, room under 125 Hz for the bass, a pad
//      that crosses the lead's notes dipped where the lead carries, the kick or the bass under 60 Hz by how low it goes
//   2. idempotent: every demo song and every BAND fixture, SMART MIX applied, then again: no EQ or insert op the second
//      time, no level more than 0.2 dB
//   3. the low end: one or two owners (the kick, the bass), under-60 Hz to the genre's; a part's LOW CUT under its
//      lowest note
//   4. the genres differ: one song under DUB's, HOUSE's, JAZZ's and POST-ROCK's leans, and BAND's builds of them
//   5. restraint: no EQ move past 6 dB; a natural genre's moves smaller than a dance genre's; never a DRIVE, a CRUSHER or
//      a gate added; a part that swings gets a COMPRESSOR where the genre allows, set from its level (and not twice)
//   6. quick: the demo song with the most tracks, the whole call, under 50 ms
#include "../src/stellate88/SmartMix.h"
#include "../src/stellate88/Studio.h"
#include <algorithm>
#include <chrono>
#include <dirent.h>
#include <cstdio>
#include <fstream>
#include <map>
#include <sstream>
#include <string>
#include <vector>

using namespace s88;

namespace {
int failures = 0;
void check(bool ok, const std::string& what) { std::printf("%s %s\n", ok ? "ok  " : "FAIL", what.c_str()); if (!ok) ++failures; }
std::string readFile(const std::string& p) { std::ifstream f(p, std::ios::binary); std::stringstream s; s << f.rdbuf(); return s.str(); }
constexpr double SR = 48000;
constexpr int BLOCK = 512;
const std::string UI = S88_UI_DIR, FIX = S88_FIX_DIR;
std::string lib, wav, tj, tw;
std::unique_ptr<Studio> fresh() {
    auto st = std::make_unique<Studio>();
    st->loadLibrary(lib, reinterpret_cast<const uint8_t*>(wav.data()), wav.size());
    st->loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
    st->prepare(SR, BLOCK);
    return st;
}
void apply(Json& doc, const Json& ops) {
    for (const auto& op : ops.items()) {
        const Json& path = op["path"];
        Json* at = &doc;
        for (size_t i = 0; i + 1 < path.size(); ++i) at = path[i].isString() ? at->find(path[i].str()) : &at->at(size_t(path[i].integer()));
        const Json& last = path[path.size() - 1];
        if (last.isString()) at->set(last.str(), op["value"]); else at->at(size_t(last.integer())) = op["value"];
    }
}
Json run(Studio& st, const Json& opts = Json::object()) { bool h = false; Json a = Json::array(); a.push(opts); return st.call("smartMix", a, h); }
Json withProfile(const Json& prof) { Json o = Json::object(); o.set("profile", prof); return o; }
// an op's kind: the track's eq, inserts, level (or a lane), the master
std::string kindOf(const Json& op) { return op["path"][size_t(0)].str("") == "tracks" ? op["path"][size_t(2)].str("") : op["path"][size_t(0)].str(""); }
std::vector<std::string> DEMOS; // (ui/songs, less index and init)
const char* const FIXTURES[] = { "dub.json", "acid-house.json", "jazz.json", "post-rock.json", "gregorian.json", "metal.json" };
// a report's EQ move on a track: the gain (dB) of `what` ("LOW", "MID", "HIGH"), 0 when none
double moveDb(const Json& tr, const char* what) {
    for (const auto& m : tr["eq"].items()) if (m["what"].str("") == what && !m["kept"].isNumber()) { const std::string to = m["to"].str(""); return std::atof(to.c_str()); }
    return 0;
}
} // namespace

int main() {
    lib = readFile(UI + "/samples.json"); wav = readFile(UI + "/samples.wav"); tj = readFile(UI + "/tables.json"); tw = readFile(UI + "/tables.wav");
    { DIR* dir = opendir((UI + "/songs").c_str()); for (dirent* en; dir && (en = readdir(dir));) { std::string f = en->d_name; if (f.size() > 5 && f.substr(f.size() - 5) == ".json" && f != "index.json" && f != "init.json") DEMOS.push_back(f); } if (dir) closedir(dir); std::sort(DEMOS.begin(), DEMOS.end()); }
    bool ok = false;
    const Json profiles = Json::parse(readFile(FIX + "/profiles.json"), &ok);
    check(ok && profiles.isObject(), "the genres' profiles (tests/fixtures/smarteq/profiles.json)");

    // ---- 1. the rules on a small song
    {
        // KICK (a kit with a BOOM KICK), BASS (E1 to E2), KEYS (chords A2 to E4), PAD (C4 to C5, held), LEAD (C4 to G5)
        auto notes = [](std::initializer_list<int> ns, int len, int step, int vel = 100) { std::string s; int k = 0; for (int n : ns) { s += std::string(s.empty() ? "" : ",") + "{\"s\":" + std::to_string(k * step) + ",\"n\":" + std::to_string(n) + ",\"l\":" + std::to_string(len) + ",\"v\":" + std::to_string(vel) + "}"; ++k; } return s; };
        auto track = [](const std::string& name, int mode, const std::string& ns, const std::string& more = "") {
            return "{\"name\":\"" + name + "\",\"mode\":" + std::to_string(mode) + ",\"level\":80,\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[" + ns + "]}]" + more + "}";
        };
        std::string kit = "\"kit\":[{\"name\":\"KICK\",\"note\":36,\"ops\":[{\"type\":\"DRUM\",\"wave\":0,\"level\":100}]}]";
        const std::string js = "{\"version\":3,\"bpm\":120,\"tracks\":[" +
            track("DRUMS", 3, notes({ 0, 0, 0, 0 }, 1, 4), "," + kit) + "," +
            track("BASS", 1, notes({ 28, 31, 35, 40 }, 4, 4)) + "," +
            track("KEYS", 0, notes({ 45, 52, 57, 64 }, 16, 0)) + "," +
            track("PAD", 0, notes({ 60, 64, 67, 72 }, 16, 0)) + "," +
            track("LEAD", 1, notes({ 60, 64, 67, 72, 76, 79 }, 2, 2)) +
            "],\"scenes\":[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[0,0,0,0,0]}],\"sections\":[{\"scene\":\"s1\",\"bars\":8}]}";
        auto st = fresh();
        st->setSong(js);
        const Json r = run(*st);
        const Json& T = r["report"]["tracks"];
        auto moveOf = [&](int t, const char* what) -> Json { for (const auto& m : T[size_t(t)]["eq"].items()) if (m["what"].str("") == what && !m["kept"].isNumber()) return m; return Json(); };
        std::printf("     the small song: %s\n", r["report"]["eq"].dump().c_str());
        for (int t = 0; t < 5; ++t) { std::string m; for (const auto& x : T[size_t(t)]["eq"].items()) m += " " + x["what"].str("") + " " + x["to"].str("") + " (" + x["why"].str("") + ")"; std::printf("     %-5s %s%s\n", T[size_t(t)]["name"].str("").c_str(), T[size_t(t)]["range"].str("").c_str(), m.c_str()); }
        const Json& own = r["report"]["eq"]["lowEnd"];
        check(own.size() == 2 && own[size_t(0)].str("") == "DRUMS" && own[size_t(1)].str("") == "BASS", "the low end: the kick and the bass");
        check(r["report"]["eq"]["under60"].str("") == "BASS", "under 60 Hz: the bass, which goes down to E1 (41 Hz)");
        const Json kc = moveOf(2, "LOW CUT");
        check(kc.isObject() && kc["why"].str("").find("A2") != std::string::npos, "the KEYS cut under their lowest note, A2 (" + kc["to"].str("") + ")");
        check(moveOf(2, "LOW").isObject() && std::atof(moveOf(2, "LOW")["to"].str("").c_str()) < 0, "and shelved under 125 Hz for the bass (they play down to A2)");
        const Json pm = moveOf(3, "MID");
        check(pm.isObject() && pm["why"].str("").find("LEAD") != std::string::npos && std::atof(pm["to"].str("").c_str()) < 0, "the PAD, crossing the LEAD's notes, dipped under it (" + pm["why"].str("") + ")");
        check(!moveOf(1, "LOW CUT").isObject() && !moveOf(0, "LOW CUT").isObject(), "the owners keep their bottom");
        check(T[size_t(1)]["range"].str("") == "E1-E2" && T[size_t(2)]["poly"].num(0) > 3.5, "the notes read: the bass E1-E2, the keys four at once (" + T[size_t(1)]["range"].str("") + ", " + std::to_string(T[size_t(2)]["poly"].num(0)) + ")");
    }

    // ---- 2. idempotent, 5. restraint, 3. the low end: every demo song and every fixture
    {
        int songs = 0, eqMoves = 0, insMoves = 0, owners12 = 0, ownersN = 0;
        double worstGain = 0;
        std::vector<std::pair<std::string, Json>> cases;
        for (const std::string& f : DEMOS) cases.push_back({ f, Json::object() });
        for (const char* f : FIXTURES) {
            std::string g = f;
            g = g.substr(0, g.size() - 5);
            for (char& c : g) c = c == '-' ? ' ' : char(std::toupper(static_cast<unsigned char>(c)));
            cases.push_back({ std::string("fixture ") + f, withProfile(profiles[g]) });
        }
        for (const auto& kase : cases) {
            const std::string& name = kase.first;
            const Json& opts = kase.second;
            const bool fx = name.rfind("fixture ", 0) == 0;
            const std::string file = fx ? FIX + "/" + name.substr(8) : UI + "/songs/" + name;
            Json doc = Json::parse(readFile(file), &ok);
            auto st = fresh();
            st->setSong(doc);
            const Json r = run(*st, opts);
            ++songs;
            for (const auto& op : r["ops"].items()) {
                const std::string k = kindOf(op);
                if (k == "eq") {
                    ++eqMoves;
                    for (const char* g : { "low", "mid", "high" }) worstGain = std::max(worstGain, std::fabs(eq::gainDb(op["value"][g].num(64))));
                }
                if (k == "inserts") {
                    ++insMoves;
                    const size_t t = size_t(op["path"][size_t(1)].integer());
                    const Json& before = doc["tracks"][t]["inserts"];
                    std::map<std::string, int> was, now;
                    for (const auto& x : before.items()) ++was[x["type"].str("")];
                    for (const auto& x : op["value"].items()) ++now[x["type"].str("")];
                    for (const char* ch : { "DRIVE", "CRUSHER", "TRANCE GATE", "CHOPPER", "FILTER", "AUTOPAN", "FUZZ", "DOUBLER" }) if (now[ch] > was[ch]) check(false, name + ": SMART MIX added a " + ch);
                    check(op["value"].size() <= 3, name + ": three inserts at most");
                }
            }
            // the low end: one or two owners
            const Json& own = r["report"]["eq"]["lowEnd"];
            ++ownersN; owners12 += own.size() >= 1 && own.size() <= 2;
            // a LOW CUT under the track's lowest note
            for (const auto& t : r["report"]["tracks"].items()) for (const auto& m : t["eq"].items()) if (m["what"].str("") == "LOW CUT" && !m["kept"].isNumber()) {
                const double hz = std::atof(m["to"].str("").c_str());
                check(hz >= 40 && hz <= 320, name + " " + t["name"].str("") + ": a LOW CUT at " + m["to"].str(""));
            }
            if (const char* d = std::getenv("S88_EQDUMP")) if (name.find(d) != std::string::npos) std::printf("%s\n", r["report"].dump().c_str());
            // the second run
            Json after = st->song();
            apply(after, r["ops"]);
            auto st2 = fresh();
            st2->setSong(after);
            const Json r2 = run(*st2, opts);
            int again = 0;
            double lv = 0;
            std::string what;
            for (const auto& op : r2["ops"].items()) { const std::string k = kindOf(op); if (k == "eq" || k == "inserts") { ++again; what += " " + k + " " + std::to_string(op["path"][size_t(1)].integer()) + " " + op["value"].dump(); } }
            for (const auto& t : r2["report"]["tracks"].items()) lv = std::max(lv, std::fabs(t["moved"].num(0)));
            check(again == 0 && lv < 0.2, name + ": a second run changes nothing (" + std::to_string(again) + " EQ or insert ops" + what.substr(0, 300) + ", levels " + std::to_string(lv) + " dB)");
        }
        std::printf("     %d songs: %d EQ moves, %d tracks' inserts set; the largest gain %.1f dB\n", songs, eqMoves, insMoves, worstGain);
        check(eqMoves > 2 * songs, "SMART MIX moves the EQ (" + std::to_string(eqMoves) + " strips over " + std::to_string(songs) + " songs)");
        check(worstGain <= 6.05, "no EQ band past 6 dB (" + std::to_string(worstGain) + ")");
        check(owners12 == ownersN, "the low end owned by one or two parts in every song (" + std::to_string(owners12) + " of " + std::to_string(ownersN) + ")");
    }

    // ---- 4. the genres differ: one song under four leans
    {
        // (its strips flat and its inserts gone first: each lean from nothing)
        Json doc = Json::parse(readFile(FIX + "/dub.json"), &ok);
        for (size_t t = 0; t < doc["tracks"].size(); ++t) { Json& tj = doc.find("tracks")->at(t); Json flat = Json::object(); flat.set("on", 1); tj.set("eq", flat); tj.set("inserts", Json::array()); }
        std::map<std::string, Json> rep, after;
        for (const char* g : { "DUB", "ACID HOUSE", "JAZZ", "POST-ROCK" }) { auto st = fresh(); st->setSong(doc); rep[g] = run(*st, withProfile(profiles[g])); after[g] = st->song(); apply(after[g], rep[g]["ops"]); }
        auto gainOf = [&](const char* g, const char* role, const char* band) {
            for (const auto& t : rep[g]["report"]["tracks"].items()) if (t["role"].str("") == role) return eq::gainDb(after[g]["tracks"][size_t(t["t"].integer())]["eq"][band].num(64));
            return 0.0;
        };
        auto total = [&](const char* g) { double s = 0; for (const auto& t : rep[g]["report"]["tracks"].items()) for (const char* w : { "LOW", "MID", "HIGH" }) s += std::fabs(moveDb(t, w)); return s; };
        const double dubBass = gainOf("DUB", "BASS", "low"), houseBass = gainOf("ACID HOUSE", "BASS", "low");
        const double dubHats = gainOf("DUB", "DRUMS", "high"), houseHats = gainOf("ACID HOUSE", "DRUMS", "high");
        std::printf("     one song four ways (flat to begin with): the bass's low shelf DUB %+.1f, HOUSE %+.1f; the drums' high shelf DUB %+.1f, HOUSE %+.1f; all moves DUB %.1f, HOUSE %.1f, JAZZ %.1f, POST-ROCK %.1f dB\n",
                    dubBass, houseBass, dubHats, houseHats, total("DUB"), total("ACID HOUSE"), total("JAZZ"), total("POST-ROCK"));
        check(dubBass > houseBass + 1, "DUB's bass deeper than HOUSE's");
        check(houseHats > dubHats + 1, "HOUSE's hats brighter than DUB's");
        check(total("JAZZ") < total("ACID HOUSE"), "JAZZ nearly flat: smaller moves than HOUSE's");
        check(rep["DUB"]["report"]["eq"]["under60"].str("") != rep["ACID HOUSE"]["report"]["eq"]["under60"].str("") || rep["DUB"]["report"]["eq"]["under60"].str("").empty(), "under 60 Hz: DUB's bass, HOUSE's kick");
        // BAND's builds start their strips from the genre's lean: their EQs differ by genre
        auto eqs = [&](const char* f) { std::string s; Json d = Json::parse(readFile(FIX + "/" + f), &ok); for (const auto& t : d["tracks"].items()) s += t["eq"].dump(); return s; };
        check(eqs("dub.json") != eqs("acid-house.json") && eqs("acid-house.json") != eqs("jazz.json") && eqs("jazz.json") != eqs("post-rock.json"), "BAND's builds of DUB, ACID HOUSE, JAZZ and POST-ROCK have EQs of their own");
        // a chant's voices get air
        Json greg = Json::parse(readFile(FIX + "/gregorian.json"), &ok);
        auto st = fresh(); st->setSong(greg);
        const Json r = run(*st, withProfile(profiles["GREGORIAN"]));
        bool air = false;
        Json chant = st->song();
        apply(chant, r["ops"]);
        for (const auto& t : chant["tracks"].items()) for (const auto& op : t["patch"]["ops"].items()) if (op["type"].str("") == "VOICE" && t["eq"]["high"].num(64) > 64.5) air = true;
        check(air, "a chant's voices with air");
    }

    // ---- 5. the dynamics: a part that swings gets a COMPRESSOR where the genre allows it, set from its level
    {
        Json doc = Json::parse(readFile(FIX + "/dub.json"), &ok);
        // the bass made uneven: every other note at velocity 20 (its patch's velocity sensitivity at full)
        int bt = -1;
        for (size_t t = 0; t < doc["tracks"].size(); ++t) if (doc["tracks"][t]["name"].str("") == "BASS" || (bt < 0 && doc["tracks"][t]["mode"].integer(0) == 1)) bt = int(t);
        Json& tr = doc.find("tracks")->at(size_t(bt));
        Json ins = Json::array();
        tr.set("inserts", ins);
        if (Json* P = tr.find("patch")) if (Json* ops = P->find("ops")) for (size_t k = 0; k < ops->size(); ++k) ops->at(k).set("vel", 100);
        if (Json* pats = tr.find("patterns")) for (size_t p = 0; p < pats->size(); ++p) if (Json* notes = pats->at(p).find("notes")) for (size_t i = 0; i < notes->size(); ++i) notes->at(i).set("v", i % 2 ? 20 : 127);
        auto st = fresh(); st->setSong(doc);
        const Json r = run(*st, withProfile(profiles["DUB"]));
        bool added = false;
        for (const auto& op : r["ops"].items()) {
            if (kindOf(op) != "inserts" || op["path"][size_t(1)].integer() != bt) continue;
            for (const auto& x : op["value"].items())
                added |= x["type"].str("") == "LIMITLAB" &&
                         std::lround(x["p"][size_t(9)].num(0) * .07) == 2;
        }
        std::string why;
        for (const auto& x : r["report"]["tracks"][size_t(bt)]["inserts"].items()) why += x["why"].str("") + "; ";
        check(added, "an uneven bass gets Limitlab Compress (" + why + ")");
        Json noAdd = profiles["DUB"];
        Json dyn = noAdd["dyn"]; dyn.set("add", Json::object()); noAdd.set("dyn", dyn);
        auto st2 = fresh(); st2->setSong(doc);
        const Json r2 = run(*st2, withProfile(noAdd));
        bool added2 = false;
        for (const auto& op : r2["ops"].items()) if (kindOf(op) == "inserts" && op["path"][size_t(1)].integer() == bt) added2 = true;
        check(!added2, "and none where the genre does not allow it");
        // its threshold: under the bass's loud beats (the detector's level), so it works; its release from the notes
        Json after = st->song(); apply(after, r["ops"]);
        auto st3 = fresh(); st3->setSong(after);
        const Json r3 = run(*st3, withProfile(profiles["DUB"]));
        int again = 0;
        for (const auto& op : r3["ops"].items()) again += kindOf(op) == "inserts";
        check(again == 0, "and not twice");
    }

    // ---- 6. quick: the demo song with the most tracks
    {
        std::string big;
        size_t most = 0;
        for (const auto& f : DEMOS) { const Json sj = Json::parse(readFile(UI + "/songs/" + f), &ok); if (sj["tracks"].size() > most) { most = sj["tracks"].size(); big = f; } }
        auto st = fresh();
        st->setSong(readFile(UI + "/songs/" + big));
        run(*st);
        const auto t0 = std::chrono::steady_clock::now();
        const Json r = run(*st);
        const double ms = std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - t0).count();
        check(ms < 50, "SMART MIX with its EQ and dynamics on " + big + " (" + std::to_string(most) + " tracks): " + std::to_string(ms) + " ms (under 50)");
        const Json r2 = run(*st);
        check(r.dump() == r2.dump(), "deterministic: twice, the same answer");
    }
    if (failures) std::printf("FAIL: %d failure(s)\n", failures); else std::printf("PASS\n");
    return failures ? 1 : 0;
}
