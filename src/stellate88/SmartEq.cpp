// SMART MIX's EQ and dynamics: rules on each part's notes and role (SmartEq.h). Nothing is rendered or measured.
#include "SmartEq.h"
#include "SmartMix.h"
#include "Eq.h"
#include "Insert.h"
#include "Mix.h"
#include "VoiceDsp.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <string>
#include "Maths.h"

namespace s88 {
namespace smart {

const char* const BAND_NAMES[NB] = { "31", "63", "125", "250", "500", "1K", "2K", "4K", "8K" };
int bandOf(double hz) { return std::clamp(int(std::floor(s88m::log2(std::max(1.0, hz) / BAND0))), 0, NB - 1); }
double eqBandPower(const EqSettings& e, int b) {
    if (e.flat()) return 1;
    double m = 0;
    for (int i = 0; i < 4; ++i) m += eq::stripPower(e, bandLo(b) * s88m::pow(2.0, (i + 0.5) / 4)) / 4;
    return m;
}

// ============================================================================================ the plans
namespace {
// a role's key in the profiles (ui/stellate.js B.MIX_PROFILES: drums bass keys pad lead voice)
const char* roleKey(int role) {
    switch (role) { case ROLE_DRUMS: return "drums"; case ROLE_BASS: return "bass"; case ROLE_PAD: return "pad"; case ROLE_LEAD: return "lead"; case ROLE_VOICE: return "voice"; default: return "keys"; }
}
const char* roleWord(int role) { return ROLE_NAMES[std::clamp(role, 0, ROLE_COUNT - 1)]; }
// a number of the profile's: o[k][role] when o[k] is an object, o[k] when a number, else the default
double pval(const Json& o, const char* k, const char* role, double def) {
    const Json& x = o[k];
    if (x.isNumber()) return x.num();
    if (x.isObject() && role && x[role].isNumber()) return x[role].num();
    return def;
}
std::string fmt(const char* f, double a) { char b[64]; std::snprintf(b, sizeof b, f, a); return b; }
std::string hzText(double hz) { return hz >= 1000 ? fmt(hz >= 9950 ? "%.0fK" : "%.1fK", hz / 1000) : fmt("%.0f HZ", hz); }
std::string dbText(double db) { return fmt(std::fabs(db) < 0.05 ? "0 DB" : "%+.1f DB", db); }
const char* const NOTE_NAMES[12] = { "C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B" };
std::string noteName(int n) { return std::string(NOTE_NAMES[((n % 12) + 12) % 12]) + std::to_string(n / 12 - 1); }
// the strip's 0..127 from dB and Hz (Eq.h's scales inverted), to a tenth
inline double r10(double v) { return std::round(std::clamp(v, 0.0, 127.0) * 10) / 10; }
double gainVal(double db) { return r10(64 + (db >= 0 ? db / 15 * 63 : db / 15 * 64)); }
double logVal(double f, double lo, double mid, double hi, double d) { return r10(f <= mid ? d * s88m::log(f / lo) / s88m::log(mid / lo) : d + (127 - d) * s88m::log(f / mid) / s88m::log(hi / mid)); }
double lowVal(double hz) { return logVal(std::clamp(hz, 20.0, 500.0), 20, 100, 500, 64); }
double midVal(double hz) { return logVal(std::clamp(hz, 200.0, 8000.0), 200, 1000, 8000, 55); }
double qVal(double q) { return logVal(std::clamp(q, 0.3, 6.0), 0.3, 1, 6, 51); }
double highVal(double hz) { return logVal(std::clamp(hz, 1500.0, 16000.0), 1500, 8000, 16000, 90); }
double cutVal(double hz) { return std::max(0.1, lowVal(hz)); }

// a band of the strip's EQ SMART MIX would like: a gain (dB) at a frequency, and why
struct Wish { bool on = false; double db = 0, hz = 0, q = 0.7071; std::string why; };
struct Plan { Wish cut, low, mid, high; };

Json setOp(Json path, Json value) { Json op = Json::object(); op.set("op", "set"); op.set("path", std::move(path)); op.set("value", std::move(value)); return op; }
Json pathOf(int t, const char* a, const char* b = nullptr) { Json p = Json::array(); p.push("tracks"); p.push(t); p.push(a); if (b) p.push(b); return p; }
} // namespace

namespace {
inline double hzOf(int note) { return 440 * s88m::pow(2.0, (note - 69) / 12.0); }
} // namespace

void eqPlan(const PlanIn& in, Song& after, Json& ops, std::vector<Json>& per, Json& notes) {
    const Song& s = in.s;
    const Parts& e = in.p;
    const int n = s.nTracks;
    const Json none = Json::object();
    const Json& P = in.profile.isObject() && in.profile["eq"].isObject() ? in.profile["eq"] : none;
    const double scale = std::clamp(pval(P, "scale", nullptr, 1), 0.0, 1.5), margin = std::clamp(pval(P, "margin", nullptr, 0.71), 0.4, 1.0);
    auto live = [&](int t) { return e.tracks[size_t(t)].sounds && !s.tracks[size_t(t)].mute; };
    auto X = [&](int t) -> const Part& { return e.tracks[size_t(t)]; };
    std::vector<Plan> plan(static_cast<size_t>(n));
    // ---- the low end: one or two owners. The kick: the first kit with a kick on a pad. The bass: the BASS part that
    // goes lowest. Neither: the part that goes lowest (a drone, a choir's basses, an organ's pedal)
    int kick = -1, bass = -1, other = -1;
    for (int t = 0; t < n; ++t) {
        if (!live(t)) continue;
        if (kick < 0 && X(t).drums && X(t).kick) kick = t;
        if (X(t).role == ROLE_BASS && X(t).lo >= 0 && (bass < 0 || X(t).p10 < X(bass).p10)) bass = t;
    }
    if (kick < 0 && bass < 0)
        for (int t = 0; t < n; ++t) if (live(t) && X(t).lo >= 0 && (other < 0 || X(t).lo < X(other).lo)) other = t;
    auto owner = [&](int t) { return t == kick || t == bass || t == other; };
    // under 60 Hz: the genre's choice, else the bass when it goes under 55 Hz (A1), else the kick
    std::string sub = P["lowOwner"].str("");
    if (kick >= 0 && bass >= 0) {
        if (sub != "kick" && sub != "bass") sub = X(bass).lowHz < 55 ? "bass" : "kick";
        const int win = sub == "kick" ? kick : bass, lose = sub == "kick" ? bass : kick;
        // (a bass that stays over 70 Hz leaves the kick that bottom by itself)
        if (!(lose == bass && X(bass).lowHz >= 70)) {
            Wish& w = plan[size_t(lose)].low;
            w.on = true; w.hz = 60; w.db = -3 * scale;
            w.why = std::string("leaves the bottom under 60 Hz to ") + s.tracks[size_t(win)].name;
        }
    }
    Json own = Json::array();
    for (int t : { kick, bass, other }) if (t >= 0) own.push(s.tracks[size_t(t)].name);
    notes.set("lowEnd", own);
    if (!sub.empty() && kick >= 0 && bass >= 0) notes.set("under60", sub == "kick" ? s.tracks[size_t(kick)].name : s.tracks[size_t(bass)].name);
    // the owners' weight, the genre's (a dub bass deep, post-rock's drums huge): a low shelf
    for (int t : { kick, bass }) {
        if (t < 0 || plan[size_t(t)].low.on) continue;
        const char* rk = roleKey(X(t).role);
        const double db = pval(P, "low", rk, 0) * scale, hz = pval(P, "lowHz", rk, 80);
        if (std::fabs(db) < 0.5) continue;
        Wish& w = plan[size_t(t)].low;
        w.on = true; w.hz = hz; w.db = std::clamp(db, -6.0, 6.0); w.why = db > 0 ? "more weight, as the genre has it" : "lighter, as the genre has it";
    }
    // ---- the rest: cut under the lowest note (margin: 0.71, half an octave down); a kit with no kick cut under its
    // drums; a part playing under 125 Hz with the owners shelved there
    const std::string ownName = bass >= 0 ? s.tracks[size_t(bass)].name : kick >= 0 ? s.tracks[size_t(kick)].name : other >= 0 ? s.tracks[size_t(other)].name : "";
    for (int t = 0; t < n; ++t) {
        if (!live(t) || owner(t)) continue;
        const Part& q = X(t);
        if (q.drums) {
            if (!q.kick && kick >= 0) { Wish& w = plan[size_t(t)].cut; w.on = true; w.hz = 90; w.why = "a kit with no kick, under " + s.tracks[size_t(kick)].name; }
            continue;
        }
        if (q.lo < 0) continue;
        if (q.lowHz * margin >= 50) { // (under 50 Hz a cut takes nothing anyone hears: left)
            Wish& w = plan[size_t(t)].cut;
            w.on = true; w.hz = std::min(300.0, q.lowHz * margin);
            w.why = "under its lowest note, " + noteName(q.lo);
        }
        if (ownName.empty()) continue;
        double cmax = 0;
        for (int o2 : { kick, bass, other }) if (o2 >= 0) cmax = std::max(cmax, together(q, X(o2)));
        const double h10 = hzOf(q.p10);
        const double most = pval(P, "clear", roleKey(q.role), q.role == ROLE_PAD ? 5 : q.role == ROLE_KEYS || q.role == ROLE_OTHER ? 4 : 3);
        if (h10 < 125 && cmax > 0.2 && most >= 1.5) {
            Wish& w = plan[size_t(t)].low;
            w.on = true; w.hz = 150; w.db = -std::clamp(1.5 + 2 * s88m::log2(125 / h10), 1.5, most) * scale * std::min(1.0, cmax + 0.3);
            w.why = "room under 125 Hz for " + ownName + ", it plays down to " + noteName(q.p10);
            if (std::fabs(w.db) < 1) w.on = false;
        }
    }
    // ---- crowding: a lesser part (keys, pad, another) whose notes cross the lead's or the voice's while both play,
    // dipped where the lead's notes carry (their second harmonic)
    auto prio = [](int role) { return role == ROLE_VOICE ? 5 : role == ROLE_LEAD ? 4 : role == ROLE_KEYS ? 2 : role == ROLE_PAD || role == ROLE_OTHER ? 1 : 0; };
    const double maskMax = pval(P, "mask", nullptr, 3);
    for (int j = 0; j < n; ++j) {
        if (!live(j)) continue;
        const Part& J = X(j);
        if (J.drums || J.lo < 0 || prio(J.role) == 0 || prio(J.role) >= 4) continue;
        double best = 0; int by = -1;
        for (int i = 0; i < n; ++i) {
            if (!live(i) || i == j) continue;
            const Part& I = X(i);
            if (I.drums || I.lo < 0 || prio(I.role) < 4) continue;
            const double cij = together(I, J);
            if (cij < 0.25) continue;
            const double ov = std::min(I.p90, J.p90) - std::max(I.p10, J.p10);
            if (ov < 0) continue;
            const double share = std::min(1.0, (ov + 1) / (I.p90 - I.p10 + 1));
            const double d = std::clamp(1.5 + 1.5 * share, 1.5, maskMax) * std::sqrt(cij);
            if (d > best + 1e-9) { best = d; by = i; }
        }
        if (by >= 0 && best * scale >= 1) {
            const Part& I = X(by);
            Wish& w = plan[size_t(j)].mid;
            w.on = true; w.hz = std::clamp(2 * hzOf(I.med), 300.0, 5000.0); w.q = 1.4; w.db = -best * scale;
            w.why = std::string("under ") + s.tracks[size_t(by)].name + " at " + hzText(w.hz) + ", both play " + noteName(std::max(I.p10, J.p10)) + "-" + noteName(std::min(I.p90, J.p90));
        }
    }
    // ---- presence (the lead's and the voice's bell) and air (the high shelf) by role and genre
    for (int t = 0; t < n; ++t) {
        if (!live(t)) continue;
        const Part& q = X(t);
        const char* rk = roleKey(q.role);
        if ((q.role == ROLE_LEAD || q.role == ROLE_VOICE) && !plan[size_t(t)].mid.on) {
            const double db = pval(P, "presence", rk, q.role == ROLE_VOICE ? 2 : 1.5) * scale;
            if (db >= 1) {
                Wish& w = plan[size_t(t)].mid;
                w.on = true; w.hz = q.role == ROLE_VOICE ? 3000 : 2500; w.q = 1; w.db = std::min(db, 4.0);
                w.why = P["presence"].isObject() ? "presence, as the genre has it" : "presence, as a " + std::string(roleWord(q.role)) + " has";
            }
        }
        if (q.role == ROLE_BASS) continue;
        const double db = pval(P, "air", rk, q.role == ROLE_DRUMS ? 1 : q.role == ROLE_LEAD ? 1.5 : q.role == ROLE_VOICE ? 2 : q.role == ROLE_PAD ? -1.5 : 0) * scale;
        if (std::fabs(db) < 1) continue;
        Wish& w = plan[size_t(t)].high;
        w.on = true; w.hz = pval(P, "airHz", rk, q.role == ROLE_VOICE || q.role == ROLE_DRUMS ? 10000 : 8000); w.db = std::clamp(db, -6.0, 6.0);
        w.why = db > 0 ? (P["air"].isObject() ? "air, as the genre has it" : "air, as " + std::string(q.role == ROLE_DRUMS ? "the hats have" : "a " + std::string(roleWord(q.role)) + " has"))
                       : (P["air"].isObject() ? "darker, as the genre has it" : "darker, behind the others");
    }
    // ---- the build-up: three or more parts with their middle notes in 125-500 Hz (B2 to B4) playing together: the
    // two that sound most there (notes at once, the share of the song) dipped
    {
        std::vector<std::pair<double, int>> who;
        for (int t = 0; t < n; ++t) {
            if (!live(t) || owner(t)) continue;
            const Part& q = X(t);
            if (q.drums || q.lo < 0 || q.role == ROLE_VOICE || q.role == ROLE_LEAD) continue;
            const double h = hzOf(q.med);
            if (h >= 120 && h < 500) who.emplace_back(q.activity * std::max(1.0, q.poly), t);
        }
        // (only those that play together: each counted with the others it shares half its beats with)
        std::vector<std::pair<double, int>> crowd;
        for (const auto& a : who) {
            int with = 0;
            for (const auto& b : who) if (b.second != a.second && together(X(a.second), X(b.second)) >= 0.5) ++with;
            if (with >= 2) crowd.push_back(a);
        }
        std::sort(crowd.begin(), crowd.end(), [](const auto& a, const auto& b) { return a.first > b.first || (a.first == b.first && a.second < b.second); });
        const double mudMax = pval(P, "mud", nullptr, 3);
        Json mud = Json::object();
        mud.set("parts", int(crowd.size()));
        Json dipped = Json::array();
        for (size_t i = 0; i < crowd.size() && i < 2; ++i) {
            const int t = crowd[i].second;
            if (plan[size_t(t)].mid.on) continue;
            Wish& w = plan[size_t(t)].mid;
            const bool upper = hzOf(X(t).med) >= 250;
            w.on = true; w.hz = upper ? 350 : 220; w.q = 1; w.db = -std::min(2.0, mudMax) * scale;
            w.why = fmt("%.0f parts crowd ", double(crowd.size())) + (upper ? "250-500" : "125-250") + " Hz, its notes among them";
            if (std::fabs(w.db) < 1) w.on = false; else dipped.push(s.tracks[size_t(t)].name);
        }
        mud.set("dipped", dipped);
        notes.set("mud", mud);
    }
    // ---- against what is there: a band already doing as much (or more, the same way) is left; one doing the opposite
    // is kept (it was set on purpose); else the wish
    for (int t = 0; t < n; ++t) {
        const Plan& pl = plan[size_t(t)];
        if (!pl.cut.on && !pl.low.on && !pl.mid.on && !pl.high.on) continue;
        const EqSettings& cur = s.tracks[size_t(t)].eq;
        const bool hadEq = in.doc["tracks"][size_t(t)]["eq"].isObject();
        EqSettings nx = cur;
        if (!cur.on) { // (the strip's EQ switched off: left as it is)
            Json k = Json::object(); k.set("what", "EQ"); k.set("kept", true); k.set("why", "the EQ is off on this strip");
            Json arr = per[size_t(t)]["eq"].isArray() ? per[size_t(t)]["eq"] : Json::array(); arr.push(k); per[size_t(t)].set("eq", arr);
            continue;
        }
        Json list = Json::array();
        auto note = [&](const char* what, const std::string& from, const std::string& to, const std::string& why, bool kept) {
            Json r = Json::object(); r.set("what", what); r.set("from", from); r.set("to", to); r.set("why", why); if (kept) r.set("kept", true); list.push(r);
        };
        if (pl.cut.on) {
            const double curHz = eq::cutHz(cur.cut);
            if (curHz > 0 && curHz >= pl.cut.hz / 1.19) {}
            else { nx.cut = float(cutVal(pl.cut.hz)); note("LOW CUT", curHz > 0 ? hzText(curHz) : "OFF", hzText(eq::cutHz(nx.cut)), pl.cut.why, false); }
        }
        auto band = [&](const char* what, const Wish& w, float& gain, float& freq, float* q, double (*toF)(double), double (*fromF)(double), double octTol) {
            if (!w.on) return;
            const double g = eq::gainDb(gain), f = fromF(freq);
            const bool flatNow = std::fabs(g) < 0.3;
            if (!flatNow) {
                const bool same = (g > 0) == (w.db > 0), near = std::fabs(s88m::log2(f / w.hz)) <= octTol;
                if (same && near && std::fabs(g) >= std::fabs(w.db) - 0.75) return; // already
                if (!same || !near) { note(what, dbText(g) + " AT " + hzText(f), dbText(g) + " AT " + hzText(f), "kept as set, SMART MIX would " + std::string(w.db < 0 ? "dip " : "lift ") + hzText(w.hz), true); return; }
            }
            gain = float(gainVal(w.db)); freq = float(toF(w.hz));
            if (q) *q = float(qVal(w.q));
            note(what, flatNow ? "0 DB" : dbText(g) + " AT " + hzText(f), dbText(eq::gainDb(gain)) + " AT " + hzText(fromF(freq)), w.why, false);
        };
        band("LOW", pl.low, nx.low, nx.lowF, nullptr, lowVal, eq::lowHz, 1.0);
        band("MID", pl.mid, nx.mid, nx.midF, &nx.midQ, midVal, eq::midHz, 1.0);
        band("HIGH", pl.high, nx.high, nx.highF, nullptr, highVal, eq::highHz, 1.0);
        bool changed = false;
        for (const auto& r : list.items()) changed |= !r["kept"].isNumber();
        if (changed) {
            Json o = Json::object();
            o.set("on", 1); o.set("low", double(nx.low)); o.set("lowF", double(nx.lowF)); o.set("mid", double(nx.mid)); o.set("midF", double(nx.midF));
            o.set("midQ", double(nx.midQ)); o.set("high", double(nx.high)); o.set("highF", double(nx.highF));
            if (nx.cut > 0 || (hadEq && in.doc["tracks"][size_t(t)]["eq"]["cut"].isNumber())) o.set("cut", double(nx.cut));
            if (std::fabs(nx.mid2 - 64) > 0) { o.set("mid2", double(nx.mid2)); o.set("mid2F", double(nx.mid2F)); o.set("mid2Q", double(nx.mid2Q)); } // (yours: kept)
            if (nx.top > 0) o.set("top", double(nx.top));
            ops.push(setOp(pathOf(t, "eq"), o));
            after.tracks[size_t(t)].eq = nx;
            after.tracks[size_t(t)].baseEq = nx;
        }
        if (list.size()) {
            Json arr = per[size_t(t)]["eq"].isArray() ? per[size_t(t)]["eq"] : Json::array();
            for (const auto& r : list.items()) arr.push(r);
            per[size_t(t)].set("eq", arr);
        }
    }
}

Json eqWithBell(const EqSettings& e, double db, double hz, double q) {
    Json o = Json::object();
    o.set("on", 1); o.set("low", double(e.low)); o.set("lowF", double(e.lowF)); o.set("mid", gainVal(db)); o.set("midF", midVal(hz)); o.set("midQ", qVal(q)); o.set("high", double(e.high)); o.set("highF", double(e.highF));
    if (e.cut > 0) o.set("cut", double(e.cut));
    return o;
}
Json bellNote(double db, double hz, const std::string& why) {
    Json r = Json::object(); r.set("what", "MID"); r.set("from", "0 DB"); r.set("to", dbText(db) + " AT " + hzText(hz)); r.set("why", why);
    return r;
}

// ============================================================================================ the dynamics
void dynPlan(const PlanIn& in, Song& after, Json& ops, std::vector<Json>& per) {
    const Song& s = in.s;
    const Json none = Json::object();
    const Json& P = in.profile.isObject() && in.profile["dyn"].isObject() ? in.profile["dyn"] : none;
    const double beat = 60 / std::max(BPM_MIN, s.bpm);
    for (int t = 0; t < s.nTracks; ++t) {
        const Track& tr = s.tracks[size_t(t)];
        const Part& x = in.p.tracks[size_t(t)];
        if (!x.sounds || tr.mute) continue;
        const bool drums = x.drums;
        const char* rk = roleKey(x.role);
        std::vector<InsertSlot> list(tr.inserts.begin(), tr.inserts.begin() + std::clamp(tr.nInserts, 0, maxInserts));
        Json rep = Json::array();
        bool changed = false;
        const double spread = x.velHi - x.velLo;
        // the compressor's settings: what it hears by rule (a levelled sound's -20 LUFS, its velocities and chords, the
        // inserts before it), its loud notes a few dB down by role (more in parallel)
        auto compFor = [&](size_t q, double mix, float* p, std::string& why) {
            double lvl = x.inDb;
            for (size_t k = 0; k < q && k < list.size(); ++k) if (list[k].on) lvl += insertLevelDb(list[k]);
            const double crest = drums ? 9 : x.role == ROLE_BASS ? 6 : 7; // (a part's loud notes over its mean: a card's)
            lvl += 0.5 * crest + 20 * s88m::log10(std::max(1.0, x.velHi) / std::max(1.0, x.velMean)); // (the detector: its loud notes)
            const bool par = mix < 70;
            double gr = x.role == ROLE_DRUMS ? 4 : x.role == ROLE_BASS ? 4 : x.role == ROLE_VOICE ? 3 : x.role == ROLE_LEAD ? 3 : x.role == ROLE_PAD ? 1.5 : 2.5;
            if (par) gr = 9;
            gr += std::clamp((spread - 30) / 15, 0.0, 2.0);
            gr *= std::clamp(pval(P, "squeeze", rk, 1), 0.3, 2.0);
            const double ratio = par ? 8 : x.role == ROLE_DRUMS || x.role == ROLE_BASS ? 4 : x.role == ROLE_LEAD ? 3 : x.role == ROLE_VOICE ? 2.5 : 2;
            const double thr = lvl - gr * ratio / (ratio - 1);
            // attack: the hits through (a kit's, a bass's front), a singer's consonants held; release: the notes' spacing
            const double atk = drums ? (par ? 3 : 12) : x.role == ROLE_BASS ? 10 : x.role == ROLE_VOICE ? 8 : x.role == ROLE_PAD ? 30 : 12;
            const double spacing = x.ioi > 0 ? x.ioi : beat;
            const double rel = std::clamp(spacing * 1000 * (drums ? 0.6 : 0.8), drums ? 50.0 : 60.0, std::clamp(beat * 1000, 100.0, 600.0)); // (back within a beat)
            p[0] = float(std::clamp((thr + 60) / 0.6, 0.0, 100.0));
            p[1] = float(std::clamp(100 * s88m::log(ratio) / s88m::log(20.0), 0.0, 100.0));
            p[2] = float(std::clamp(100 * s88m::log10(atk / 0.1) / 3, 0.0, 100.0));
            p[3] = float(std::clamp(100 * s88m::log(rel / 10) / s88m::log(100.0), 0.0, 100.0));
            why = fmt("%.0f dB off its loud notes", gr) + fmt(", %.0f to 1", ratio) + ", release " + fmt("%.0f ms", rel) + (par ? ", parallel" : "");
            return true;
        };
        for (size_t q = 0; q < list.size(); ++q) {
            InsertSlot& in2 = list[q];
            if (!in2.on) continue;
            float p[4] = { in2.p[0], in2.p[1], in2.p[2], in2.p[3] };
            std::string why;
            if (in2.type == INS_COMPRESSOR) { if (!compFor(q, in2.mix, p, why)) continue; }
            else if (in2.type == INS_TRANSIENT) {
                // attack by role and genre (a kit's hits: the genre's punch); sustain tighter on a busy kit, longer where
                // the genre wants ring; speed with the tempo
                const double punch = pval(P, "punch", rk, drums ? 30 : 15), ring = pval(P, "ring", rk, 0);
                const double busy = drums && x.poly > 3 ? -6 : 0; // (a kit's hits a beat)
                p[0] = float(std::clamp(50 + punch * 0.6, 50.0, 90.0));
                p[1] = float(std::clamp(50 + ring + busy, 30.0, 75.0));
                p[2] = float(std::clamp(50 + (s.bpm - 120) / 3, 30.0, 70.0));
                why = punch >= 40 ? "more attack, the genre's punch" : "a little more attack";
                if (busy < 0) why += ", shorter on a busy kit";
            } else continue;
            bool moved = false;
            for (int k = 0; k < 4; ++k) if (std::fabs(p[k] - in2.p[k]) > 2.5) moved = true;
            if (!moved) continue;
            Json r = Json::object();
            r.set("slot", int(q)); r.set("type", INSERT_NAMES[in2.type]); r.set("what", "set");
            Json from = Json::array(), to = Json::array();
            for (int k = 0; k < 4; ++k) { from.push(std::round(in2.p[k])); to.push(std::round(p[k] * 10) / 10); in2.p[k] = float(std::round(p[k] * 10) / 10); }
            r.set("from", from); r.set("to", to); r.set("why", why);
            rep.push(r);
            changed = true;
        }
        // a part that swings: a COMPRESSOR added where the genre allows it (never on a pad; on drums only if it says)
        bool hasComp = false;
        for (const InsertSlot& q : list) hasComp |= q.type == INS_COMPRESSOR;
        // (the genre's list of the roles it may add one to; none: the bass, the voice and the lead)
        const double allow = P["add"].isObject() ? P["add"][rk].num(0) : x.role == ROLE_BASS || x.role == ROLE_VOICE || x.role == ROLE_LEAD ? 1 : 0;
        const bool uneven = spread > (drums ? 50 : 45); // (its velocities spread wide: a part played unevenly)
        if (!hasComp && allow > 0 && uneven && list.size() < size_t(maxInserts)) {
            InsertSlot c;
            c.type = INS_COMPRESSOR; c.mix = 100; c.on = 1;
            std::string why;
            if (compFor(list.size(), 100, c.p, why)) {
                for (float& v : c.p) v = std::round(v * 10) / 10;
                list.push_back(c);
                Json r = Json::object();
                r.set("slot", int(list.size() - 1)); r.set("type", "COMPRESSOR"); r.set("what", "added");
                Json to = Json::array();
                for (float v : c.p) to.push(double(v));
                r.set("to", to);
                r.set("why", fmt("uneven, velocities %.0f", x.velLo) + fmt(" to %.0f", x.velHi));
                rep.push(r);
                changed = true;
            }
        }
        if (!changed) continue;
        Json arr = Json::array();
        const Json& old = in.doc["tracks"][size_t(t)]["inserts"];
        for (size_t q = 0; q < list.size(); ++q) {
            Json o = q < old.size() && old[q].isObject() ? old[q] : Json::object();
            const InsertSlot& v = list[q];
            o.set("type", INSERT_NAMES[v.type]);
            Json p = Json::array();
            for (float f : v.p) p.push(double(f));
            o.set("p", p);
            if (!o["steps"].isNumber()) o.set("steps", v.steps);
            if (!o["mix"].isNumber()) o.set("mix", double(v.mix));
            if (!o["on"].isNumber()) o.set("on", v.on);
            if (!o["mode"].isNumber()) o.set("mode", v.mode);
            arr.push(o);
        }
        ops.push(setOp(pathOf(t, "inserts"), arr));
        if (in.doc["tracks"][size_t(t)]["insert"].isObject() && !list.empty()) { // (a song's old single insert: the first one on)
            for (const auto& o : arr.items()) if (o["on"].num(1) != 0) { Json o2 = o; Json clean = Json::object(); for (const auto& kv : o2.members()) if (kv.first != "on") clean.set(kv.first, kv.second); ops.push(setOp(pathOf(t, "insert"), clean)); break; }
        }
        Track& at = after.tracks[size_t(t)];
        at.nInserts = int(list.size());
        for (size_t q = 0; q < list.size(); ++q) at.inserts[q] = list[q];
        per[size_t(t)].set("inserts", rep);
    }
}

} // namespace smart
} // namespace s88
