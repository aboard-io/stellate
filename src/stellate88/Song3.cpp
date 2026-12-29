// Song version 3 (docs/STELLATE88.md section 11): the song is a chain of scenes (sections), patterns carry their
// mangles and their lanes, and chord sequences sit under the scenes. The migration from version 2 is here, as
// JSON to JSON, so the plugin, the browser and the tests all see the same document; ui/ (the kernel's schema)
// migrates the same way and tests/fixtures/v3 holds what both must make of every demo song. Version 4 (section 30):
// the MANGLE operators' chains on the operators they acted on. Version 5: Song5.cpp.
#include "Mangles.h"
#include "Model.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <map>
#include "Maths.h"

namespace s88 {

// as the screen's schema names them (ui/os/doc/schema.js S.LANE.DSTS); a mangle's parameter is 'MANGLE <index> <param id>'
const char* const LANE_DST_NAMES[LD_COUNT] = { "", "LEVEL", "PAN", "CUTOFF", "RESONANCE", "DRIVE", "ENV", "DECAY", "AGE", "SEND A", "SEND B",
                                               "SEND C", "TABLE X", "TABLE Y", "TABLE Z", "FM AMOUNT", "BEND", "VOWEL", "EQ LOW", "EQ MID", "EQ MID FREQ", "EQ HIGH",
                                               "VELOCITY", "MANGLE", "DEST", "WIND BREATH", "EMBOUCHURE", "WIND TONGUE", "SLIDE", "WIND GROWL",
                                               "FLUTTER", "BRASS MUTE", "VIBRATO", "SUSTAIN PEDAL", "SOSTENUTO", "SOFT PEDAL", "BOW PRESSURE", "BOW SPEED",
                                               "CONTACT POINT", "CONTACT DAMPING", "REED BANK", "REED GAP", "HAND STRIKE", "HEAD PRESSURE",
                                               "HAND ROLL", "SHAKE ENERGY", "HAMMER STRIKE", "STRING PLUCK", "CONTACT HARDNESS", "PICKUP POSITION" };

const char* const LANE_SHAPE_NAMES[LS_COUNT] = { "STEP", "GLIDE", "CURVE", "RISE", "FALL" };

float laneShaped(int shape, float intensity, float prev, float cur, float next, float next2, float x) {
    const float k = std::clamp(intensity, 0.f, 100.f) / 100, u = std::clamp(x, 0.f, 1.f);
    switch (shape) {
    case LS_GLIDE: { // the step's level, then a straight slide into the next over the last k of the step
        if (k <= 0 || u < 1 - k) return cur;
        return cur + (next - cur) * (u - (1 - k)) / k;
    }
    case LS_CURVE: { // a straight line to the next step (k 0) rounded into a 4-point cubic curve through the steps (k 1)
        const float lin = cur + (next - cur) * u;
        const float u2 = u * u, u3 = u2 * u;
        const float cr = 0.5f * (2 * cur + (next - prev) * u + (2 * prev - 5 * cur + 4 * next - next2) * u2 + (3 * cur - prev - 3 * next + next2) * u3);
        return std::clamp(lin + (cr - lin) * k, 0.f, 127.f);
    }
    case LS_RISE: return cur * (1 - k * (1 - u));    // from k of the way down to nothing, up to the level; then the next snaps in
    case LS_FALL: {                                  // the level, then falling away as a pluck does, k of the way to nothing
        constexpr float R = 4, E = 0.98168436f;      // (E: 1 - e^-R)
        return cur * (1 - k * (1 - s88m::exp(-R * u)) / E);
    }
    default: return cur;
    }
}

int laneValue(const LaneDef& l, int local, int pass, int len) {
    const int n = int(l.vals.size());
    if (n <= 0 || len <= 0 || local < 0) return -1;
    // The lane counts from the same launch as the notes. Wrap and reverse on its own pass.
    const int64_t tick = int64_t(pass) * len + local;
    const int64_t cycle = n == len ? pass : tick / n;
    local = int(tick % n);
    if (l.play == LP_ONCE && cycle > 0) { // the first pass, then its last value held
        for (int i = n - 1; i >= 0; --i) if (l.vals[size_t(i)] >= 0) return l.vals[size_t(i)];
        return -1;
    }
    if (l.play == LP_PINGPONG && (cycle & 1)) local = n - 1 - local;
    return l.vals[size_t(local)];
}

int Song::sectionAt(long barIndex, long& into) const {
    into = 0;
    if (sections.empty() || sectionStart.size() != sections.size() + 1) return -1;
    const long total = std::max(1, sectionStart.back());
    barIndex = ((barIndex % total) + total) % total;
    for (size_t i = 0; i < sections.size(); ++i)
        if (barIndex < sectionStart[i + 1]) { into = barIndex - sectionStart[i]; return int(i); }
    return int(sections.size()) - 1;
}

int Song::sceneIndex(const std::string& id) const {
    for (size_t i = 0; i < scenes.size(); ++i) if (scenes[i].id == id) return int(i);
    return -1;
}

Chord homeChord(const Song& s, int scene) {
    const ChordSeq* q = nullptr;
    if (scene >= 0 && scene < int(s.scenes.size()) && s.scenes[size_t(scene)].prog >= 0 && s.scenes[size_t(scene)].prog < int(s.progs.size()))
        q = &s.progs[size_t(s.scenes[size_t(scene)].prog)];
    else if (!s.progs.empty()) q = &s.progs[0];
    if (q != nullptr && q->hasHome) return q->home;
    return chordAt(s, scene, 0);
}

Chord chordAt(const Song& s, int scene, double beat, int* index, int* prog) {
    if (index) *index = -1;
    if (prog) *prog = -1;
    const int requested = scene >= 0 && scene < int(s.scenes.size()) ? s.scenes[size_t(scene)].prog : -1;
    const int p = requested >= 0 && requested < int(s.progs.size()) ? requested : 0;
    const ChordSeq* q = s.progs.empty() ? nullptr : &s.progs[size_t(p)];
    if (q != nullptr && !q->chords.empty() && q->total > 0) {
        if (prog) *prog = p;
        double b = std::fmod(beat, q->total);
        if (!(b >= 0)) b = b < 0 ? b + q->total : 0;
        for (size_t i = 0; i < q->chords.size(); ++i) {
            if (b < q->beats[i] - 1e-9) {
                if (index) *index = int(i);
                return q->chords[i];
            }
            b -= q->beats[i];
        }
        if (index) *index = int(q->chords.size()) - 1;
        return q->chords.back();
    }
    Chord c; // the key's tonic chord, stacked in the scale
    if (s.oct != nullptr) {
        const KeyOctave& o = *s.oct;
        c.root = c.bass = o.key;
        c.n = 3;
        if (o.steps.size() == 7) { c.tones[1] = o.steps[2]; c.tones[2] = o.steps[4]; }
        else {
            const auto& w = s.steps;
            const bool minor = std::find(w.begin(), w.end(), 3) != w.end() && std::find(w.begin(), w.end(), 4) == w.end();
            c.tones[1] = o.over(o.key, minor ? 3 : 4, 0x80); c.tones[2] = o.over(o.key, 7, 0x80);
        }
        return c;
    }
    const auto& sc = s.steps;
    c.root = c.bass = s.key;
    c.n = 3;
    if (sc.size() == 7) { c.tones[1] = sc[2]; c.tones[2] = sc[4]; }
    else {
        const bool minor = std::find(sc.begin(), sc.end(), 3) != sc.end() && std::find(sc.begin(), sc.end(), 4) == sc.end();
        c.tones[1] = minor ? 3 : 4; c.tones[2] = 7;
    }
    return c;
}

// ====================================================================== migration
namespace {
Json arr() { return Json::array(); }
Json obj() { return Json::object(); }
void erase(Json& o, const char* key) {
    auto& m = o.members();
    m.erase(std::remove_if(m.begin(), m.end(), [&](const auto& kv) { return kv.first == key; }), m.end());
}
// version 2's lane destinations (M.LANE_DSTS), as version 3's
const int OLD_LANE[15] = { LD_NONE, LD_CUTOFF, LD_RES, LD_DRIVE, LD_TABLEX, LD_FM, LD_BEND, LD_VOWEL, LD_AGE, LD_PAN, LD_SENDA, LD_SENDB, LD_SENDC, LD_TABLEY, LD_TABLEZ };

} // namespace

// ---- what a new scene is called (docs/STELLATE88.md section 11, "Scene names"): ui/os/doc/names.js, the same algorithm
namespace {
struct SceneMusic { int n = 0, fill = 0; bool drums = false; }; // tracks playing notes; their notes per step x64; drums among them
SceneMusic sceneMusic(const Json& song, const Json& sc) {
    SceneMusic m;
    const Json& tracks = song["tracks"];
    const Json& pats = sc["pats"];
    for (size_t t = 0; t < pats.size(); ++t) {
        const int p = pats[t].integer(-1);
        const Json& tr = tracks[t];
        if (p < 0 || !tr.isObject() || !tr["patterns"].isArray() || !tr["patterns"][size_t(p)].isObject()) continue;
        const Json& q = tr["patterns"][size_t(p)];
        const int notes = q["notes"].isArray() ? int(q["notes"].size()) : 0;
        if (!notes) continue;
        ++m.n;
        m.fill += int(std::floor(double(notes) * 64.0 / double(std::max(1, q["len"].integer(16)))));
        if (tr["mode"].integer(0) == 3) m.drums = true;
    }
    return m;
}
std::string peakWord(const Json& song) {
    const Json& form = song["band"]["form"];
    bool drop = false, chorus = false;
    for (const auto& f : form.items()) { const std::string r = f["role"].str(""); drop = drop || r == "DROP"; chorus = chorus || r == "CHORUS"; }
    return drop ? "DROP" : chorus ? "CHORUS" : form.size() ? "PEAK" : "CHORUS";
}
} // namespace

std::vector<std::string> sceneNames(const Json& song, const std::vector<std::string>& ids) {
    const Json& scenes = song["scenes"];
    auto sceneById = [&](const std::string& id) -> const Json* { for (const auto& sc : scenes.items()) if (sc.isObject() && sc["id"].str("") == id) return &sc; return nullptr; };
    auto want = [&](const std::string& id) { return std::find(ids.begin(), ids.end(), id) != ids.end(); };
    std::vector<const Json*> secs; // the sections whose scene is there
    for (const auto& x : song["sections"].items()) if (x.isObject() && x["scene"].isString() && sceneById(x["scene"].str())) secs.push_back(&x);
    std::vector<std::string> extra; // the ids in no section
    for (const auto& id : ids) { bool in = false; for (const auto& x : song["sections"].items()) in = in || (x.isObject() && x["scene"].str("") == id); if (!in) extra.push_back(id); }
    std::vector<SceneMusic> m, em;
    for (const Json* x : secs) m.push_back(sceneMusic(song, *sceneById((*x)["scene"].str())));
    for (const auto& id : extra) { const Json* sc = sceneById(id); em.push_back(sc ? sceneMusic(song, *sc) : SceneMusic {}); }
    int maxN = 0, maxF = 0;
    bool anyDrums = false;
    for (const auto* v : { &m, &em }) for (const auto& x : *v) { maxN = std::max(maxN, x.n); maxF = std::max(maxF, x.fill); anyDrums = anyDrums || x.drums; }
    const std::string peak = peakWord(song);
    std::vector<std::string> distinctIds;
    for (const Json* x : secs) if (std::find(distinctIds.begin(), distinctIds.end(), (*x)["scene"].str()) == distinctIds.end()) distinctIds.push_back((*x)["scene"].str());
    auto len = [&](size_t k) { return std::max(1, (*secs[k])["bars"].integer(1)) * std::max(1, (*secs[k])["repeat"].integer(1)); };
    bool anyLong = false;
    for (size_t k = 0; k < secs.size(); ++k) anyLong = anyLong || len(k) > 1;
    auto less = [](const SceneMusic& a, const SceneMusic& b) { return a.n < b.n || (a.n == b.n && a.fill < b.fill); };
    std::vector<SceneMusic> order = m;
    std::sort(order.begin(), order.end(), less);
    const SceneMusic mid = order.empty() ? SceneMusic {} : order[(order.size() - 1) / 2];
    auto dense = [&](const SceneMusic& x) { return x.n > 0 && x.n * 4 >= maxN * 3 && x.fill * 8 >= maxF * 7 && less(mid, x); };
    auto sparse = [&](const SceneMusic& x) { return x.n * 2 <= maxN; };
    auto near = [&](int k, int d) { int first = -1; for (int j = k + d; j >= 0 && j < int(secs.size()); j += d) { if (first < 0) first = j; if (len(size_t(j)) > 1) return j; } return first; };
    std::vector<std::string> role(secs.size());
    for (int k = 0; k < int(secs.size()); ++k) {
        const SceneMusic& me = m[size_t(k)];
        const int last = int(secs.size()) - 1, p = near(k, -1), nx = near(k, 1);
        std::string& r = role[size_t(k)];
        if (distinctIds.size() <= 1 && extra.empty()) r = "LOOP";
        else if (maxN == 0) r = "VERSE";
        else if (k == 0 && nx >= 0 && less(me, m[size_t(nx)])) r = "INTRO";
        else if (k == last && p >= 0 && (sparse(me) || less(me, m[size_t(p)]) || (len(size_t(k)) == 1 && anyLong))) r = "OUTRO";
        else if (k > 0 && len(size_t(k)) == 1 && anyLong) r = "FILL";
        else if (dense(me)) r = peak;
        else if (p >= 0 && nx >= 0 && less(m[size_t(p)], me) && less(me, m[size_t(nx)]) && (sparse(m[size_t(p)]) || dense(m[size_t(nx)]))) r = "BUILD";
        else if (anyDrums && !me.drums) r = "BREAKDOWN";
        else if (sparse(me)) r = "BREAK";
        else r = "VERSE";
    }
    auto byMusic = [&](const SceneMusic& x) -> std::string { return maxN == 0 ? "VERSE" : dense(x) ? peak : anyDrums && !x.drums ? "BREAKDOWN" : sparse(x) ? "BREAK" : "VERSE"; };
    std::vector<std::string> base(ids.size());
    for (size_t i = 0; i < ids.size(); ++i) {
        for (size_t k = 0; k < secs.size() && base[i].empty(); ++k) if ((*secs[k])["scene"].str() == ids[i]) base[i] = role[k];
        if (base[i].empty()) {
            const size_t e = size_t(std::find(extra.begin(), extra.end(), ids[i]) - extra.begin());
            base[i] = e < extra.size() ? (secs.empty() && scenes.size() <= 1 ? "LOOP" : byMusic(em[e])) : "VERSE";
        }
    }
    std::vector<std::string> used, out;
    for (const auto& sc : scenes.items()) if (sc.isObject() && !want(sc["id"].str(""))) used.push_back(sc["name"].isString() ? sc["name"].str() : "");
    auto taken = [&](const std::string& n) { return std::find(used.begin(), used.end(), n) != used.end(); };
    for (size_t i = 0; i < ids.size(); ++i) {
        std::string name = base[i];
        for (int k = 2; taken(name); ++k) name = (base[i] + " " + std::to_string(k)).substr(0, 16);
        used.push_back(name);
        out.push_back(name);
    }
    return out;
}

namespace {
Json migrateV3(const Json& in) {
    if (in["v"].integer(2) >= 3) return in; // (version 2, or a song that does not say: version 1 is no longer read)
    Json j = in;
    const int key = ((j["key"].integer(0) % 12) + 12) % 12;
    const std::string scale = j["scale"].str("MAJOR");
    Json* tracks = j.find("tracks");
    if (tracks == nullptr || !tracks->isArray()) { j.set("tracks", arr()); tracks = j.find("tracks"); }
    const int nt = std::min(int(tracks->size()), 16); // (the old machine's sixteen: more than eight are folded after, foldTracks)
    // ---- the tracks: inserts, mangles onto patterns, lanes
    for (auto& t : tracks->items()) {
        if (!t.isObject()) continue;
        if (!t["inserts"].isArray()) {
            Json ins = arr();
            const Json& one = t["insert"];
            if (one.isObject() && insertTypeIndex(one["type"].str("OFF")) != INS_OFF) { Json x = one; if (!x["on"].isNumber()) x.set("on", 1); ins.push(x); }
            t.set("inserts", ins);
        }
        erase(t, "insert");
        if (!t["follow"].isString()) t.set("follow", "OFF"); // written as they sound: an older song's notes do not move with the chords
        const Json mangles = t["mangles"].isArray() ? t["mangles"] : arr();
        if (!t["patterns"].isArray() || t["patterns"].size() == 0) { // (a track without patterns had its mangles play over an empty one)
            Json pats = arr(), p = obj();
            p.set("name", "A"); p.set("len", 16); p.set("notes", arr());
            pats.push(p);
            t.set("patterns", pats);
        }
        if (Json* pats = t.find("patterns"))
            for (auto& p : pats->items()) {
                if (!p.isObject()) continue;
                p.set("mangles", mangles); // (version 2's chain is the track's: every pattern gets it, as the screen's schema does)
                if (!p["lanes"].isArray()) {
                    Json lanes = arr();
                    const Json& l = p["lane"];
                    const int d = l["dst"].integer(0);
                    if (l.isObject() && d > 0 && d < 15) {
                        Json x = obj();
                        x.set("dst", LANE_DST_NAMES[OLD_LANE[d]]);
                        Json vals = arr();
                        const int len = std::clamp(p["len"].integer(16), 1, 1024);
                        for (int i = 0; i < len; ++i) vals.push(l["vals"][size_t(i)].isNumber() ? l["vals"][size_t(i)].integer(-1) : -1);
                        x.set("vals", vals);
                        x.set("play", "LOOP");
                        x.set("on", 1);
                        lanes.push(x);
                    }
                    p.set("lanes", lanes);
                }
                erase(p, "lane");
            }
        erase(t, "mangles");
    }
    // ---- the chord track: prog {text, bars, lift} to progs, rotated to where each section starts
    const Json prog = j["prog"];
    struct Tok { std::string t; };
    std::vector<std::string> toks;
    int progBars = std::clamp(prog["bars"].integer(2), 1, 16);
    if (prog.isObject()) {
        std::string tok;
        const std::string text = prog["text"].str("");
        auto flush = [&] { Chord c; if (!tok.empty() && parseChord(tok, key, scale, c)) toks.push_back(tok); tok.clear(); };
        for (char ch : text) { if (ch == ' ' || ch == '\t' || ch == '\n' || ch == ',' || ch == '|') flush(); else tok += ch; }
        flush();
    }
    std::vector<std::pair<int, int>> lift;
    for (const auto& l : prog["lift"].items()) if (l.isObject()) lift.emplace_back(std::max(0, l["bar"].integer(0)), std::clamp(l["semis"].integer(0), -12, 12));
    std::sort(lift.begin(), lift.end());
    const long seqBars = long(toks.size()) * progBars;
    Json progs = arr();
    std::map<std::pair<long, int>, std::string> progIds; // (rotation in bars, lift) -> id
    auto progFor = [&](long startBar) -> std::string {
        if (toks.empty()) return "";
        int semis = 0;
        for (const auto& l : lift) if (l.first <= startBar) semis = l.second;
        const long rot = ((startBar % seqBars) + seqBars) % seqBars;
        const auto k = std::make_pair(rot, semis);
        auto it = progIds.find(k);
        if (it != progIds.end()) return it->second;
        char id[16];
        std::snprintf(id, sizeof id, "p%d", int(progIds.size()) + 1);
        Json q = obj();
        q.set("id", id);
        std::string name = "CHORDS";
        if (rot) name += " @" + std::to_string(rot + 1);
        if (semis) name += (semis > 0 ? " +" : " ") + std::to_string(semis);
        q.set("name", name);
        Json cs = arr();
        // the sequence from bar rot: its chord there (perhaps partway through it), then round
        long b = rot;
        for (long done = 0; done < seqBars;) {
            const size_t i = size_t(b / progBars) % toks.size();
            const long left = progBars - b % progBars, len = std::min(left, seqBars - done);
            Json c = chordToJson(toks[i], int(len * 4));
            if (semis) c.set("tr", semis);
            cs.push(c);
            done += len;
            b = (b + len) % seqBars;
        }
        q.set("chords", cs);
        progs.push(q);
        progIds[k] = id;
        return id;
    };
    // ---- scenes: the old ones kept (a track left unchanged plays its current pattern; off is silent)
    Json scenes = arr();
    std::vector<std::vector<int>> scenePats;
    std::vector<std::string> sceneProg;
    auto trackCur = [&](int t) { return std::max(0, (*tracks)[size_t(t)]["cur"].integer(0)); };
    auto nPats = [&](int t) { return int((*tracks)[size_t(t)]["patterns"].size()); };
    for (const auto& sc : j["scenes"].items()) {
        if (!sc.isObject()) continue;
        std::vector<int> pats(size_t(nt), -1);
        for (int t = 0; t < nt; ++t) { // (as the screen's schema does: off rests; a pattern missing or out of range is the first)
            const Json& pj = sc["pats"].isArray() ? sc["pats"][size_t(t)] : (*tracks)[size_t(t)]["cur"];
            const bool off = sc["on"].isArray() && sc["on"][size_t(t)].isNumber() && sc["on"][size_t(t)].integer(1) == 0;
            const int p = pj.isNumber() ? pj.integer(-1) : -1;
            pats[size_t(t)] = off ? -1 : p < 0 || p >= nPats(t) ? 0 : p;
        }
        Json x = obj();
        char id[16];
        std::snprintf(id, sizeof id, "s%d", int(scenes.size()) + 1);
        x.set("id", id);
        x.set("name", sc["name"].str("").substr(0, 16)); // (none: named with the new ones, below)
        x.set("color", sc["color"].str("t" + std::to_string(scenes.size() % 8)));
        Json pj = arr();
        for (int p : pats) pj.push(p);
        x.set("pats", pj);
        const std::string pid = progFor(0);
        if (!pid.empty()) x.set("prog", pid);
        scenes.push(x);
        scenePats.push_back(pats);
        sceneProg.push_back(pid);
    }
    // ---- sections: the clip grid cut at every bar where a clip starts or ends; each run a section, the same runs one scene
    struct C { int t, bar, p, len; };
    std::vector<C> clips;
    for (const auto& c : j["clips"].items()) {
        const C x { c["t"].integer(0), std::max(0, c["bar"].integer(0)), c["p"].integer(0), std::max(1, c["len"].integer(1)) };
        if (x.t >= 0 && x.t < nt && x.bar < 100000 && x.len < 100000) clips.push_back(x);
    }
    std::vector<int> cuts { 0 };
    for (const auto& c : clips) { cuts.push_back(c.bar); cuts.push_back(c.bar + c.len); }
    std::sort(cuts.begin(), cuts.end());
    cuts.erase(std::unique(cuts.begin(), cuts.end()), cuts.end());
    Json sections = arr();
    const size_t nOld = scenes.size();
    // the same run is one scene: an old scene that plays exactly these patterns over the same chords, else a new one
    // (named below, for what it does in the song: sceneNames)
    auto sceneFor = [&](const std::vector<int>& pats, const std::string& pid) {
        for (size_t i = 0; i < scenePats.size(); ++i) if (scenePats[i] == pats && sceneProg[i] == pid) return scenes[i]["id"].str();
        Json x = obj();
        char id[16];
        std::snprintf(id, sizeof id, "s%d", int(scenes.size()) + 1);
        x.set("id", id);
        x.set("name", "");
        x.set("color", "t" + std::to_string(scenes.size() % 8));
        Json pj = arr();
        for (int p : pats) pj.push(p);
        x.set("pats", pj);
        if (!pid.empty()) x.set("prog", pid);
        scenes.push(x);
        scenePats.push_back(pats);
        sceneProg.push_back(pid);
        return std::string(id);
    };
    if (!clips.empty()) {
        for (size_t k = 0; k + 1 < cuts.size(); ++k) {
            const int b0 = cuts[k], b1 = cuts[k + 1];
            std::vector<int> pats(size_t(nt), -1);
            for (int t = 0; t < nt; ++t)
                for (const auto& c : clips) if (c.t == t && b0 >= c.bar && b0 < c.bar + c.len) { pats[size_t(t)] = std::max(0, c.p); break; }
            Json s = obj();
            s.set("scene", sceneFor(pats, progFor(b0)));
            s.set("bars", b1 - b0);
            sections.push(s);
        }
    } else { // no arrangement: the patterns playing, one section as long as the old loop
        std::vector<int> pats(size_t(nt), -1);
        for (int t = 0; t < nt; ++t) pats[size_t(t)] = trackCur(t);
        const Json& loop = j["loop"];
        const int bars = loop.isArray() ? loop[1].integer(8) - loop[0].integer(0) : 8;
        Json s = obj();
        s.set("scene", sceneFor(pats, progFor(0)));
        s.set("bars", std::clamp(bars, 1, 1024));
        sections.push(s);
    }
    { // the new scenes' names, from the song as it now is
        Json named = obj();
        named.set("tracks", *tracks);
        named.set("scenes", scenes);
        named.set("sections", sections);
        if (j["band"].isObject()) named.set("band", j["band"]);
        std::vector<std::string> ids;
        std::vector<size_t> at;
        for (size_t i = 0; i < scenes.size(); ++i) if (i >= nOld || scenes[i]["name"].str("").empty()) { ids.push_back(scenes[i]["id"].str()); at.push_back(i); }
        const auto names = sceneNames(named, ids);
        for (size_t i = 0; i < ids.size(); ++i) scenes.at(at[i]).set("name", names[i]);
    }
    { // the scene the screen shows: the old current one, else the first section's
        const int cs = j["curScene"].integer(-1);
        int first = 0;
        if (sections.size()) for (size_t i = 0; i < scenes.size(); ++i) if (scenes[i]["id"].str() == sections[0]["scene"].str()) { first = int(i); break; }
        j.set("curScene", cs >= 0 && cs < int(nOld) ? cs : first);
    }
    j.set("scenes", scenes);
    j.set("sections", sections);
    j.set("progs", progs);
    erase(j, "clips");
    erase(j, "loop");
    j.set("v", 3);
    return j;
}

// Version 3 to 4 (docs/STELLATE88.md 30): a MANGLE is a tab on each operator, no longer an operator. A MANGLE operator's
// chain moves onto the operator to its left, which it acted on, and its socket becomes OFF; the patch plays the same.
// A MANGLE that did nothing (in A, beside OFF or another MANGLE, on a drum track, in a kit's pad) leaves no chain. A
// MANGLE with an empty chain did lift its neighbour out: an empty chain is no layer now, so that operator goes back into
// the algorithm (the one difference; no song or preset of ours has one). Another operator's `mangles` is left as it is:
// version 3 wrote none (a preset of version 4 wrapped in an older song keeps its chains). ui/os/doc/schema.js does the same.
void opChainsV4(Json& patch, bool drums) {
    Json* ops = patch.find("ops");
    if (!ops || !ops->isArray()) return;
    auto& o = ops->items();
    std::vector<std::string> was;
    for (const auto& op : o) was.push_back(op["type"].str("OFF"));
    for (size_t k = 0; k < o.size(); ++k) {
        if (was[k] != "MANGLE" || !o[k].isObject()) continue;
        const Json chain = o[k]["mangles"];
        const bool acts = !drums && k > 0 && was[k - 1] != "OFF" && was[k - 1] != "MANGLE" && o[k - 1].isObject();
        if (acts && chain.isArray() && chain.size() > 0) o[k - 1].set("mangles", chain);
        erase(o[k], "mangles");
        o[k].set("type", "OFF");
    }
}
Json migrateV4(const Json& in) {
    if (in["v"].integer(2) >= 4) return in;
    Json j = in;
    if (Json* tracks = j.find("tracks"); tracks && tracks->isArray())
        for (auto& tr : tracks->items()) {
            if (!tr.isObject()) continue;
            const bool drums = tr["mode"].integer(0) == MODE_DRUMS;
            if (Json* p = tr.find("patch"); p && p->isObject()) opChainsV4(*p, drums);
            if (Json* kit = tr.find("kit"); kit && kit->isArray()) for (auto& p : kit->items()) if (p.isObject()) opChainsV4(p, true);
            if (Json* pr = tr.find("sounds"); pr && pr->isArray())
                for (auto& g : pr->items()) {
                    if (!g.isObject()) continue;
                    if (Json* p = g.find("patch"); p && p->isObject()) opChainsV4(*p, drums);
                    if (Json* kit = g.find("kit"); kit && kit->isArray()) for (auto& p : kit->items()) if (p.isObject()) opChainsV4(p, true);
                }
        }
    j.set("v", 4);
    return j;
}
} // namespace

Json migrateSong(const Json& in) {
    if (!in.isObject()) return in;
    const Json four = migrateV4(migrateV3(in));
    if (four["v"].integer(2) >= 5) return four;
    Json five = sendsToBuses(four); // (Song5.cpp)
    five.set("v", 5);
    return five;
}

} // namespace s88
