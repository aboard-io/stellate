// The fold-down (docs/STELLATE88.md section 22): a song of more tracks than the engine has, folded into that many as it loads. The same
// as ui/os/doc/fold.js, step for step (tests/fixtures/fold holds what both make; tests/s88budget.cpp and
// tests/ui/kernel.js check them):
//   PADS     a drum track whose pads fit in another drum track's free pads plays from there;
//   SOUND    a track that rests wherever another plays moves onto it as one of its sounds, with a sound change per section
//            (first between tracks of the same mode, then between POLY and MONO);
//   DROPPED  else the track that plays the fewest bars goes.
#include "Model.h"
#include <algorithm>
#include <cmath>
#include <map>
#include <set>
#include "Maths.h"

namespace s88 {
namespace {
constexpr int MAX_PATS = 64, MAX_SOUNDS = Track::maxSounds;
int gcdi(int a, int b) { return b ? gcdi(b, a % b) : a; }
int lcmi(int a, int b) { return a / gcdi(a, b) * b; }
double round1(double x) { return std::floor(x * 10 + 0.5) / 10; } // (JavaScript's Math.round)
int pmod(int n, int m) { return ((n % m) + m) % m; }
Json* mut(Json& j, const char* k) { return j.find(k); }
void erase(Json& o, const std::string& key) {
    auto& m = o.members();
    m.erase(std::remove_if(m.begin(), m.end(), [&](const std::pair<std::string, Json>& kv) { return kv.first == key; }), m.end());
}
std::string upto(const std::string& s, size_t n) { return s.size() > n ? s.substr(0, n) : s; }

struct Folder {
    Json s;
    Json report = Json::array();
    Json& tracks() { return *mut(s, "tracks"); }
    Json& scenes() { return *mut(s, "scenes"); }
    Json& sections() { return *mut(s, "sections"); }
    int nT() { return int(tracks().size()); }
    Json& tr(int t) { return tracks().at(size_t(t)); }
    Json& pats(int t) { return *mut(tr(t), "patterns"); }

    int sceneIdx(const Json& id) {
        if (!id.isString()) return -1;
        for (size_t k = 0; k < scenes().size(); ++k) if (scenes()[k]["id"].isString() && scenes()[k]["id"].str() == id.str()) return int(k);
        return -1;
    }
    std::set<int> used() {
        std::set<int> u;
        if (sections().size() == 0) { for (size_t k = 0; k < scenes().size(); ++k) u.insert(int(k)); return u; }
        for (const auto& x : sections().items()) { const int k = sceneIdx(x["scene"]); if (k >= 0) u.insert(k); }
        return u;
    }
    int pat(int t, int k) {
        const Json& sc = scenes()[size_t(k)];
        const Json& p = sc["pats"][size_t(t)];
        if (!sc["pats"].isArray() || size_t(t) >= sc["pats"].size() || !p.isNumber()) return -1;
        const int v = p.integer(-1);
        return v >= 0 && size_t(v) < pats(t).size() ? v : -1;
    }
    static bool sounds(const Json& p) { return p["notes"].size() > 0 || p["mangles"].size() > 0 || p["subs"].size() > 0; }
    bool plays(int t, int k) { const int p = pat(t, k); return p >= 0 && sounds(pats(t)[size_t(p)]); }
    double level(int t) { return tr(t)["level"].isNumber() ? tr(t)["level"].num() : 80; }
    size_t nSounds(int t) { return tr(t)["sounds"].isArray() ? tr(t)["sounds"].size() : 0; }
    static int pcOf(const Json& x, int t) { const Json& p = x["pc"][size_t(t)]; return x["pc"].isArray() && size_t(t) < x["pc"].size() && p.isNumber() ? p.integer(-1) : -1; }
    std::vector<int> chase(int t) {
        std::vector<int> out;
        int now = 0;
        for (const auto& x : sections().items()) { const int v = pcOf(x, t); if (v >= 0) now = v; out.push_back(now); }
        return out;
    }
    static void trim(Json& p, double d) {
        if (!p.isObject()) return;
        p.set("gain", round1(std::clamp(p["gain"].num(0) + d, -24.0, 24.0)));
    }
    static double dB(double lb, double la) { return 20 * s88m::log10(std::max(0.1, lb) / std::max(0.1, la)); }
    int kitLen(int t) { return std::clamp(int(tr(t)["kit"].size()), minPads, maxPads); } // (Track::pads, of a track with no sounds)
    std::vector<int> padsOf(int t) {
        std::set<int> u;
        for (const auto& p : pats(t).items()) {
            for (const auto& x : p["notes"].items()) u.insert(pmod(x["n"].integer(0), kitLen(t)));
            for (const auto& v : p["subs"].items()) for (const auto& vr : v["vars"].items()) for (const auto& x : vr["notes"].items()) u.insert(pmod(x["n"].integer(0), kitLen(t)));
        }
        return std::vector<int>(u.begin(), u.end());
    }
    static void setPc(Json& x, int t, int v) {
        Json pc = x["pc"].isArray() ? x["pc"] : Json::array();
        while (int(pc.size()) <= t) pc.push(Json(-1));
        pc.at(size_t(t)) = Json(v);
        while (pc.size() > 0 && pc[pc.size() - 1].integer(-1) < 0) pc.items().pop_back();
        if (pc.size() == 0) erase(x, "pc");
        else x.set("pc", pc);
    }
    void remove(int b) {
        auto& T = tracks().items();
        T.erase(T.begin() + b);
        for (auto& sc : scenes().items()) if (Json* p = mut(sc, "pats")) if (p->isArray() && size_t(b) < p->size()) p->items().erase(p->items().begin() + b);
        for (auto& x : sections().items())
            if (Json* p = mut(x, "pc"); p != nullptr && p->isArray()) {
                if (size_t(b) < p->size()) p->items().erase(p->items().begin() + b);
                while (p->size() > 0 && (*p)[p->size() - 1].integer(-1) < 0) p->items().pop_back();
                if (p->size() == 0) erase(x, "pc");
            }
        if (Json* r = mut(s, "remix"); r != nullptr && r->isObject() && (*r)["target"].isNumber()) {
            const int tg = (*r)["target"].integer(-1);
            if (tg == b) r->set("target", -1); else if (tg > b) r->set("target", tg - 1);
        }
        if (Json* bd = mut(s, "band"); bd != nullptr && bd->isObject()) {
            if (Json* m = mut(*bd, "members"); m != nullptr && m->isArray())
                for (auto& v : m->items()) { const int t = v.integer(-1); v = Json(t == b ? -1 : t > b ? t - 1 : t); }
            if (Json* a = mut(*bd, "added"); a != nullptr && a->isArray()) {
                Json out = Json::array();
                for (const auto& x : a->items()) {
                    const int t = x["track"].integer(-1);
                    if (t == b) continue;
                    Json y = x;
                    y.set("track", t > b ? t - 1 : t);
                    out.push(y);
                }
                *a = std::move(out);
            }
        }
    }
    void note(const std::string& name, const char* how, const std::string& into, int sound = -1) {
        Json r = Json::object();
        r.set("name", name);
        r.set("how", how);
        r.set("into", into);
        if (sound >= 0) r.set("sound", sound);
        report.push(r);
    }

    // ---- PADS
    struct Plan { std::map<int, int> map; std::map<std::pair<int, int>, int> seen; std::vector<std::pair<int, int>> combos; };
    bool padsPlan(int a, int b, Plan& plan) {
        Json& A = tr(a);
        Json& B = tr(b);
        if (A["mode"].integer(0) != 3 || B["mode"].integer(0) != 3 || A["div"].integer(1) != B["div"].integer(1) || nSounds(a) || nSounds(b)) return false;
        // (a mangle that is off comes along, its NOTE moved to the pad; one that plays would write onto the wrong pads)
        for (const auto& p : pats(b).items()) {
            for (const auto& m : p["mangles"].items()) if (m["on"].integer(1) != 0) return false;
            if (p["lanes"].size() || p["subs"].size()) return false;
        }
        const std::vector<int> pa = padsOf(a), pb = padsOf(b);
        std::vector<int> free;
        for (int k = 0; k < kitLen(a); ++k) if (std::find(pa.begin(), pa.end(), k) == pa.end()) free.push_back(k);
        if (pb.size() > free.size()) return false;
        for (size_t i = 0; i < pb.size(); ++i) plan.map[pb[i]] = free[i];
        const std::set<int> U = used();
        int n = int(pats(a).size());
        for (int k = 0; k < int(scenes().size()); ++k) {
            const int qb = pat(b, k);
            if (qb < 0) continue;
            const int qa = pat(a, k);
            const auto key = std::make_pair(qa, qb);
            if (plan.seen.count(key)) continue;
            if (qa >= 0) {
                const Json& P = pats(a)[size_t(qa)];
                const int la = P["len"].integer(16), L = lcmi(la, pats(b)[size_t(qb)]["len"].integer(16));
                const bool ok = L <= 64 && !P["mangles"].size() && !P["lanes"].size() && (!P["subs"].size() || L == la);
                if (!ok) { if (U.count(k)) return false; plan.seen[key] = -2; continue; }
            }
            plan.seen[key] = n++;
            plan.combos.push_back(key);
        }
        return n <= MAX_PATS;
    }
    void padsMerge(int a, int b, const Plan& plan) {
        const double d = dB(level(b), level(a));
        Json B = tr(b);
        Json& A = tr(a);
        const int nb = kitLen(b);
        std::set<int> chokes;
        for (const auto& p : A["kit"].items()) if (p["choke"].integer(0) > 0) chokes.insert(p["choke"].integer(0));
        std::map<int, int> chokeMap;
        Json* kit = mut(A, "kit");
        for (const auto& [from, to] : plan.map) {
            Json p = B["kit"][size_t(from)];
            trim(p, d);
            const int c = p["choke"].integer(0);
            if (c > 0) {
                if (!chokeMap.count(c)) { int k = c; while (chokes.count(k) && k < 16) ++k; chokeMap[c] = k; chokes.insert(k); }
                p.set("choke", chokeMap[c]);
            }
            if (kit != nullptr && size_t(to) < kit->size()) kit->at(size_t(to)) = p;
        }
        auto remap = [&](const Json& x) { Json y = x; y.set("n", plan.map.at(pmod(x["n"].integer(0), nb))); return y; };
        for (const auto& [qa, qb] : plan.combos) {
            const Json& P = B["patterns"][size_t(qb)];
            if (qa < 0) {
                Json q = P;
                Json notes = Json::array();
                for (const auto& x : P["notes"].items()) notes.push(remap(x));
                q.set("notes", notes);
                if (Json* ms = mut(q, "mangles"))
                    for (auto& m : ms->items())
                        if (Json* mp = mut(m, "p"); mp != nullptr && (*mp)["note"].isNumber()) {
                            const auto it = plan.map.find(pmod((*mp)["note"].integer(0), nb));
                            if (it != plan.map.end()) mp->set("note", it->second);
                        }
                q.set("name", upto(P["name"].str("B"), 16));
                pats(a).push(q);
                continue;
            }
            Json Q = pats(a)[size_t(qa)];
            const int la = Q["len"].integer(16), lb = P["len"].integer(16), L = lcmi(la, lb);
            std::vector<Json> all;
            for (int o = 0; o < L; o += la) for (const auto& x : Q["notes"].items()) { Json y = x; y.set("s", x["s"].num(0) + o); all.push_back(y); }
            for (int o = 0; o < L; o += lb) for (const auto& x : P["notes"].items()) { Json y = remap(x); y.set("s", x["s"].num(0) + o); all.push_back(y); }
            std::stable_sort(all.begin(), all.end(), [](const Json& x, const Json& y) {
                if (x["s"].num(0) != y["s"].num(0)) return x["s"].num(0) < y["s"].num(0);
                return x["n"].num(0) < y["n"].num(0);
            });
            Json notes = Json::array();
            for (auto& x : all) notes.push(x);
            Q.set("notes", notes);
            Q.set("len", L);
            Q.set("name", upto(upto(Q["name"].str("A"), 7) + "+" + upto(P["name"].str("B"), 8), 16));
            pats(a).push(Q);
        }
        for (int k = 0; k < int(scenes().size()); ++k) {
            const int qb = pat(b, k);
            if (qb < 0) continue;
            const auto it = plan.seen.find(std::make_pair(pat(a, k), qb));
            if (it != plan.seen.end() && it->second >= 0) mut(scenes().at(size_t(k)), "pats")->at(size_t(a)) = Json(it->second);
        }
        note(B["name"].str(""), "PADS", A["name"].str(""));
        remove(b);
    }

    // ---- SOUND
    bool soundFits(int a, int b, bool strict) {
        const Json& A = tr(a);
        const Json& B = tr(b);
        const int ma = A["mode"].integer(0), mb = B["mode"].integer(0);
        const bool modeOk = (ma == mb || (!strict && ma != 3 && mb != 3)) && ma != 4 && mb != 4; // (an AUDIO track is never a sound)
        if (!modeOk || A["div"].integer(1) != B["div"].integer(1) || A["follow"].str("DEGREE") != B["follow"].str("DEGREE") || A["clock"].str("RESET") != B["clock"].str("RESET")) return false;
        const std::string la = A["lyric"].str(""), lb = B["lyric"].str("");
        if (!la.empty() && !lb.empty() && la != lb) return false;
        if (int(A["patterns"].size() + B["patterns"].size()) > MAX_PATS || int(nSounds(a) + 1 + nSounds(b)) > MAX_SOUNDS) return false;
        for (int k : used()) if (plays(a, k) && plays(b, k)) return false;
        return true;
    }
    void soundMerge(int a, int b) {
        const double d = dB(level(b), level(a));
        const std::vector<int> ca = chase(a), cb = chase(b);
        std::vector<bool> playsA, playsB;
        for (const auto& x : sections().items()) { const int k = sceneIdx(x["scene"]); playsA.push_back(k >= 0 && plays(a, k)); playsB.push_back(k >= 0 && plays(b, k)); }
        Json B = tr(b);
        Json& A = tr(a);
        if (!A["sounds"].isArray()) A.set("sounds", Json::array());
        Json& snds = *mut(A, "sounds");
        const int base = int(snds.size()) + 1;
        Json own = Json::object();
        own.set("name", upto(B["name"].str("TRACK"), 24));
        if (B["mode"].integer(0) == 3) {
            Json kit = Json::array();
            for (const auto& p : B["kit"].items()) { Json q = p; trim(q, d); kit.push(q); }
            own.set("kit", kit);
            if (B["patch"].isObject()) { Json q = B["patch"]; trim(q, d); own.set("patch", q); }
        } else { Json q = B["patch"]; trim(q, d); own.set("patch", q); }
        snds.push(own);
        for (const auto& g : B["sounds"].items()) {
            Json x = g;
            if (Json* p = mut(x, "patch")) trim(*p, d);
            if (Json* k = mut(x, "kit")) for (auto& p : k->items()) trim(p, d);
            snds.push(x);
        }
        const int off = int(pats(a).size());
        for (const auto& p : B["patterns"].items()) pats(a).push(p);
        for (int k = 0; k < int(scenes().size()); ++k) {
            // (pat(b, k) reads track b's patterns, which are still in place)
            const int qb = pat(b, k);
            if (qb >= 0 && pat(a, k) < 0) mut(scenes().at(size_t(k)), "pats")->at(size_t(a)) = Json(off + qb);
        }
        if (!B["lyric"].str("").empty() && A["lyric"].str("").empty()) A.set("lyric", B["lyric"].str(""));
        int now = 0;
        for (size_t si = 0; si < sections().size(); ++si) {
            Json& x = sections().at(si);
            const int want = playsB[si] && !playsA[si] ? base + cb[si] : playsA[si] ? ca[si] : -1;
            if (want >= 0 && want != now) { setPc(x, a, want); now = want; } else setPc(x, a, -1);
        }
        note(B["name"].str(""), "SOUND", A["name"].str(""), base);
        remove(b);
    }

    void drop() {
        std::vector<long> bars(size_t(nT()), 0);
        for (int t = 0; t < nT(); ++t)
            for (const auto& x : sections().items()) {
                const int k = sceneIdx(x["scene"]);
                if (k >= 0 && plays(t, k)) bars[size_t(t)] += long(x["bars"].integer(1)) * x["repeat"].integer(1);
            }
        int b = nT() - 1;
        for (int t = nT() - 1; t >= 0; --t) if (bars[size_t(t)] < bars[size_t(b)]) b = t;
        note(tr(b)["name"].str(""), "DROPPED", "");
        remove(b);
    }
};
} // namespace

Json foldTracks(const Json& song, int most) {
    if (!song["tracks"].isArray() || int(song["tracks"].size()) <= most) return song;
    for (const Json& t : song["tracks"].items()) if (!t.isObject()) return song; // (not a track: the reader makes do with what it can, unfolded)
    Folder F;
    F.s = song;
    if (!F.s["scenes"].isArray()) F.s.set("scenes", Json::array());
    if (!F.s["sections"].isArray()) F.s.set("sections", Json::array());
    for (auto& t : F.tracks().items()) if (!t["patterns"].isArray()) t.set("patterns", Json::array()); // (pats() needs one)
    while (F.nT() > most) {
        const int n = F.nT();
        bool done = false;
        for (int b = n - 1; b >= 0 && !done; --b)
            for (int a = 0; a < n && !done; ++a) {
                if (a == b) continue;
                Folder::Plan plan;
                if (F.padsPlan(a, b, plan)) { F.padsMerge(a, b, plan); done = true; }
            }
        for (int strict = 1; strict >= 0 && !done; --strict)
            for (int b = n - 1; b >= 0 && !done; --b)
                for (int a = 0; a < n && !done; ++a)
                    if (a != b && F.soundFits(a, b, strict != 0)) { F.soundMerge(a, b); done = true; }
        if (!done) F.drop();
    }
    for (auto& t : F.tracks().items()) if (t["cur"].integer(0) >= int(t["patterns"].size())) t.set("cur", 0);
    Json rep = song["fold"].isArray() ? song["fold"] : Json::array();
    for (const auto& r : F.report.items()) rep.push(r);
    F.s.set("fold", rep);
    return F.s;
}

} // namespace s88
