// The graph of Graph.h: a patch read, made into a Program and Numbers, and run.
#include "Graph.h"
#include "UnitFx.h"
#include "RackLook.h"
#include "Maths.h"
#include <algorithm>
#include <cmath>
#include <map>

namespace s88 {
namespace graph {
using namespace unit;

const char* const sourceNames[S_COUNT] = { "note.vel", "note.key", "note.bend", "note.press", "note.slide", "note.lift", "note.dbend", "note.dpress", "note.dslide",
                                           "note.gate", "note.age", "note.random", "in.audio", "in.track", "knob.x", "knob.y", "knob.z",
                                           "knob.1", "knob.2", "knob.3", "knob.4", "knob.5", "knob.6", "knob.7", "knob.8", "knob.9", "knob.10", "knob.11", "knob.12",
                                           "song.beat", "song.bar", "song.tempo" };
namespace {
const char* const kindNames[3] = { "hold", "spring", "turn" };
const char* const lifeNames[3] = { "note", "player", "instrument" };
const In levelIn { "level", "", 0, 1, 1, Rate::Audio, Curve::Lin, "How loud it is" };
const In panIn { "pan", "", -1, 1, 0, Rate::Audio, Curve::Lin, "Left to right" };
bool fail(std::string* why, const std::string& s) { if (why) *why = s; return false; }
float finite(double v, double d) { return std::isfinite(v) ? float(v) : float(d); }
// straight to 16 (24 dB over full), then bent, never past 32: a loop of cables saturates, a unit driven past sense is only loud
float bend(float x) { const float a = std::fabs(x); return a <= 16 ? x : std::copysign(32 - 256 / a, x); }
int sourceOf(const std::string& s) { for (int i = 0; i < S_COUNT; ++i) if (s == sourceNames[i]) return i; return -1; }
// what a cable's amount of 1 does to an input: half its span when it goes both ways, all of it when it does not
float spanOf(const In& i) { return i.curve == Curve::Lin && i.lo < 0 ? .5f : 1.f; }
} // namespace

// ---------------------------------------------------------------- the patch as written
bool Patch::read(const Json& j, Patch& o, std::string* why) {
    o = Patch {};
    if (!j.isObject()) return fail(why, "A patch is an object with slots");
    if (j["v"].integer(2) != 2) return fail(why, "This patch is of a version this Neural 9 does not read");
    o.name = j["name"].str("");
    const Json& sl = j["slots"];
    if (int(sl.size()) > maxSlots) return fail(why, "A patch has at most " + std::to_string(maxSlots) + " slots");
    for (size_t i = 0; i < sl.size(); ++i) {
        const Json& q = sl[i];
        Slot s;
        s.unit = q["unit"].str(""); s.name = q["name"].str(s.unit); s.config = q["config"];
        // The shipped drive guitar patches predate the common lab slot.
        if (s.unit == "fx:FUZZLAB") {
            s.unit = "fx:lab";
            if (!s.config.isObject()) s.config = Json::object();
            s.config.set("lab", "FUZZLAB");
        }
        const Decl* d = unit::find(s.unit);
        if (!d) return fail(why, "There is no unit called " + s.unit);
        if (s.name.empty() || s.name.find('.') != std::string::npos || s.name == "note" || s.name == "knob" || s.name == "in") return fail(why, "A slot needs a name without a dot that is not note, knob or in");
        for (const Slot& e : o.slots) if (e.name == s.name) return fail(why, "Two slots are called " + s.name);
        s.life = d->life;
        if (q["life"].isString()) {
            bool found = false;
            for (int k = 0; k < 3; ++k) if (q["life"].str() == lifeNames[k]) { s.life = Life(k); s.lifeSet = found = true; }
            if (!found) return fail(why, s.name + "'s life is note, player or instrument");
        }
        s.own = s.life == Life::Instrument && q["own"].integer(0) != 0;
        s.level = finite(q["level"].num(d->need.heard ? 1 : 0), 0); s.pan = finite(q["pan"].num(0), 0);
        const Json& set = q["set"];
        if (set.isObject()) for (const auto& kv : set.members()) {
            const int in = d->findIn(kv.first);
            if (in < 0) return fail(why, s.name + " has no input called " + kv.first);
            const In& I = d->in[size_t(in)];
            s.set.push_back({ kv.first, std::min(I.hi, std::max(I.lo, finite(kv.second.num(I.def), I.def))) });
        }
        o.slots.push_back(std::move(s));
    }
    const Json& ca = j["cables"];
    if (int(ca.size()) > maxCables) return fail(why, "A patch has at most " + std::to_string(maxCables) + " cables");
    for (size_t i = 0; i < ca.size(); ++i) o.cables.push_back({ ca[i][0].str(""), ca[i][1].str(""), std::min(16.f, std::max(-16.f, finite(ca[i][2].num(1), 1))) });
    for (const auto& kv : j["through"].members()) {
        std::vector<int> from;
        for (size_t i = 0; i < kv.second.size() && i < 16; ++i) from.push_back(kv.second[i].integer(0));
        if (o.through.size() < 16) o.through.push_back({ kv.first, from });
    }
    const Json& jo = j["joints"];
    if (int(jo.size()) > Joints::maxJoints) return fail(why, "A patch has at most " + std::to_string(Joints::maxJoints) + " joints");
    for (size_t i = 0; i < jo.size(); ++i) {
        const Json& q = jo[i]; const Json& s = q[3];
        Bond b; b.a = q[0].str(""); b.b = q[1].str("");
        const std::string k = q[2].str("hold"); bool found = false;
        for (int n = 0; n < 3; ++n) if (k == kindNames[n]) { b.kind = JointKind(n); found = true; }
        if (!found) return fail(why, "A joint is hold, spring or turn");
        auto in = [&](const char* n, double lo, double hi, double d) { return float(std::min(hi, std::max(lo, double(finite(s[n].num(d), d))))); };
        b.s = { in("amount", 0, 1, 1), in("ratio", .01, 100, 1), in("stiff", 0, 1, .5), in("loss", 0, 1, .1) };
        o.joints.push_back(std::move(b));
    }
    return true;
}

Json Patch::write() const {
    Json j = Json::object(); j.set("v", 2); if (!name.empty()) j.set("name", name);
    Json sl = Json::array(), ca = Json::array(), jo = Json::array();
    for (const Slot& s : slots) {
        Json q = Json::object(); q.set("name", s.name); q.set("unit", s.unit);
        if (!s.config.isNull()) q.set("config", s.config);
        if (s.lifeSet) q.set("life", lifeNames[int(s.life)]);
        if (s.own) q.set("own", 1);
        if (!s.set.empty()) { Json v = Json::object(); for (const auto& kv : s.set) v.set(kv.first, double(kv.second)); q.set("set", v); }
        q.set("level", double(s.level)); if (s.pan != 0) q.set("pan", double(s.pan));
        sl.push(q);
    }
    for (const Cable& c : cables) { Json q = Json::array(); q.push(c.from); q.push(c.to); q.push(double(c.amount)); ca.push(q); }
    for (const Bond& b : joints) {
        Json q = Json::array(), s = Json::object(); q.push(b.a); q.push(b.b); q.push(kindNames[int(b.kind)]);
        s.set("amount", double(b.s.amount)); s.set("ratio", double(b.s.ratio));
        if (b.kind == JointKind::Spring) { s.set("stiff", double(b.s.stiff)); s.set("loss", double(b.s.loss)); }
        q.push(s); jo.push(q);
    }
    j.set("slots", sl); j.set("cables", ca); j.set("joints", jo);
    if (!through.empty()) {
        Json t = Json::object();
        for (const auto& kv : through) { Json l = Json::array(); for (int k : kv.second) l.push(k); t.set(kv.first, l); }
        j.set("through", t);
    }
    return j;
}

bool Cube::read(const Json& j, Cube& o, std::string* why) {
    o = Cube {};
    if (!j["cube"].isArray()) { o.corner.resize(1); return Patch::read(j, o.corner[0], why); }
    const size_t n = j["cube"].size();
    if (n != 1 && n != 2 && n != 4 && n != 8) return fail(why, "A cube has 1, 2, 4 or 8 patches");
    o.corner.resize(n);
    for (size_t i = 0; i < n; ++i) { std::string w; if (!Patch::read(j["cube"][i], o.corner[i], &w)) return fail(why, "Corner " + std::to_string(i + 1) + ": " + w); }
    // (a slot's config is said once, at the first corner that has it: a later one of the same name and unit without one has that)
    for (size_t i = 1; i < n; ++i) for (Slot& q : o.corner[i].slots) if (q.config.isNull())
        for (size_t e = 0, found = 0; e < i && !found; ++e) for (const Slot& w : o.corner[e].slots) if (w.name == q.name && w.unit == q.unit && !w.config.isNull()) { q.config = w.config; found = 1; break; }
    for (int a = 0; a < 3; ++a) o.place[a] = std::min(1.f, std::max(0.f, finite(j["place"][a].num(0), 0)));
    const Json& p = j["paths"];
    for (size_t i = 0; i < p.size() && i < 16; ++i) {
        const int s = sourceOf(p[i][0].str("")); const std::string ax = p[i][1].str("x");
        if (s < 0 || s == S_IN || s == S_TRACK) return fail(why, "A path starts from a note's value or a knob");
        o.paths.push_back({ s, ax == "y" ? 1 : ax == "z" ? 2 : 0, finite(p[i][2].num(1), 1) });
    }
    return true;
}
Json Cube::write() const {
    if (corner.size() == 1 && paths.empty()) return corner[0].write();
    Json j = Json::object(), c = Json::array(), p = Json::array(), q = Json::array();
    j.set("v", 2);
    for (const Patch& k : corner) c.push(k.write());
    for (float v : place) p.push(double(v));
    for (const Path& k : paths) { Json w = Json::array(); w.push(sourceNames[k.source]); w.push(k.axis == 0 ? "x" : k.axis == 1 ? "y" : "z"); w.push(double(k.amount)); q.push(w); }
    j.set("cube", c); j.set("place", p); j.set("paths", q);
    return j;
}

// ---------------------------------------------------------------- made into a program
In Program::input(int slot, int in) const {
    const auto& d = *slots[size_t(slot)].d; const int n = int(d.in.size());
    return in < n ? d.in[size_t(in)] : in == n ? levelIn : panIn;
}

bool compile(const Cube& cube, Program& P, Numbers& N, std::string* why) {
    P = Program {}; N = Numbers {};
    if (cube.corner.empty()) return fail(why, "There is no patch");
    // the slots any corner has: one slot when its name, unit, config and life are the same
    auto keyOf = [](const Slot& s) { const Decl* d = unit::find(s.unit); return s.name + "|" + s.unit + "|" + (d && d->shape ? d->shape(s.config) : s.config.dump()) + "|" + lifeNames[int(s.life)] + (s.own ? "|own" : ""); };
    std::map<std::string, int> at;
    for (const Patch& p : cube.corner) for (const Slot& s : p.slots) {
        const std::string k = keyOf(s);
        if (at.count(k)) continue;
        Program::S q; q.d = unit::find(s.unit); q.config = s.config; q.name = s.name; q.key = k; q.life = s.life; q.shared = s.life == Life::Instrument; q.own = s.own;
        if (q.d == nullptr) return fail(why, "There is no unit called " + s.unit);
        at[k] = int(P.slots.size()); P.slots.push_back(q); N.data.push_back(q.d->read ? q.d->read(s.config) : nullptr);
        if (int(P.slots.size()) > maxSlots) return fail(why, "The corners have more than " + std::to_string(maxSlots) + " different slots between them");
        if (!q.shared) P.cost += q.d->need.slots;
        P.anyShared = P.anyShared || q.shared; P.anyOwn = P.anyOwn || q.own; P.anySelf = P.anySelf || q.d->self;
    }
    for (auto& s : P.slots) { s.num = P.nums; P.nums += int(s.d->in.size()) + 2; }
    auto split = [](const std::string& s, std::string& a, std::string& b) { const size_t d = s.find('.'); if (d == std::string::npos) { a = s; b.clear(); } else { a = s.substr(0, d); b = s.substr(d + 1); } };
    auto slotIn_ = [&](const Patch& p, const std::string& name) { for (const Slot& s : p.slots) if (s.name == name) return at[keyOf(s)]; return -1; };
    struct Found { int id; float v; };
    std::vector<std::vector<Found>> cableOf(cube.corner.size()), jointOf(cube.corner.size()), playOf(cube.corner.size());
    std::vector<std::vector<JointSetting>> settings(cube.corner.size());
    for (size_t c = 0; c < cube.corner.size(); ++c) {
        const Patch& p = cube.corner[c];
        for (const Cable& k : p.cables) {
            Program::C q; std::string a, b;
            const int src = sourceOf(k.from);
            if (src >= 0) { q.from = -1; q.out = src; }
            else {
                split(k.from, a, b); q.from = slotIn_(p, a);
                if (q.from < 0) return fail(why, "A cable starts from " + k.from + ", which is not a slot or a note's value");
                const Decl& d = *P.slots[size_t(q.from)].d;
                q.out = b.empty() ? 0 : d.findOut(b);
                if (q.out < 0) return fail(why, a + " has no output called " + b);
            }
            split(k.to, a, b); q.to = slotIn_(p, a);
            if (q.to < 0) return fail(why, "A cable goes to " + k.to + ", which is not a slot");
            const Decl& d = *P.slots[size_t(q.to)].d;
            if ((b == "pitch" || b == "gate") && d.findIn(b) < 0) { // (the two that every unit has: Program::K)
                const bool gate = b == "gate"; int id = -1;
                for (size_t i = 0; i < P.plays.size(); ++i) { const auto& e = P.plays[i]; if (e.from == q.from && e.out == q.out && e.to == q.to && e.gate == gate) id = int(i); }
                if (id < 0) { id = int(P.plays.size()); P.plays.push_back({ q.from, q.out, q.to, gate, 0 }); if (id >= maxCables) return fail(why, "The corners have more than " + std::to_string(maxCables) + " different cables between them"); }
                playOf[c].push_back({ id, k.amount }); continue;
            }
            q.in = b == "level" && d.findIn(b) < 0 ? int(d.in.size()) : b == "pan" && d.findIn(b) < 0 ? int(d.in.size()) + 1 : d.findIn(b);
            if (q.in < 0) return fail(why, a + " has no input called " + b);
            q.audio = P.input(q.to, q.in).rate == Rate::Audio && (q.from >= 0 || q.out == S_IN || q.out == S_TRACK);
            int id = -1;
            for (size_t i = 0; i < P.cables.size(); ++i) { const auto& e = P.cables[i]; if (e.from == q.from && e.out == q.out && e.to == q.to && e.in == q.in) id = int(i); }
            if (id < 0) { id = int(P.cables.size()); P.cables.push_back(q); if (id >= maxCables) return fail(why, "The corners have more than " + std::to_string(maxCables) + " different cables between them"); }
            cableOf[c].push_back({ id, k.amount });
        }
        for (const Bond& k : p.joints) {
            Program::J q; std::string a, b; q.kind = k.kind;
            split(k.a, a, b); q.a = slotIn_(p, a); if (q.a >= 0) q.ap = P.slots[size_t(q.a)].d->findPort(b);
            if (q.a < 0 || q.ap < 0) return fail(why, "There is no port called " + k.a);
            split(k.b, a, b); q.b = slotIn_(p, a); if (q.b >= 0) q.bp = P.slots[size_t(q.b)].d->findPort(b);
            if (q.b < 0 || q.bp < 0) return fail(why, "There is no port called " + k.b);
            const auto &A = P.slots[size_t(q.a)], &B = P.slots[size_t(q.b)];
            const bool la = A.d->port[size_t(q.ap)].role == Role::Law, lb = B.d->port[size_t(q.bp)].role == Role::Law;
            if (la && lb) return fail(why, k.a + " and " + k.b + " both play: one of them must be something that is played");
            if (q.a == q.b && q.ap == q.bp) return fail(why, k.a + " cannot be joined to itself");
            int id = -1;
            for (size_t i = 0; i < P.joints.size(); ++i) { const auto& e = P.joints[i]; if (e.a == q.a && e.ap == q.ap && e.b == q.b && e.bp == q.bp && e.kind == q.kind) id = int(i); }
            if (id < 0) {
                for (const auto& e : P.joints) for (const auto& x : { std::make_pair(e.a, e.ap), std::make_pair(e.b, e.bp) })
                    if ((la && x.first == q.a && x.second == q.ap) || (lb && x.first == q.b && x.second == q.bp)) return fail(why, (la ? k.a : k.b) + " can play one thing at a time");
                id = int(P.joints.size()); P.joints.push_back(q);
                if (id >= Joints::maxJoints) return fail(why, "The corners have more than " + std::to_string(Joints::maxJoints) + " different joints between them");
            }
            jointOf[c].push_back({ id, k.s.amount }); settings[c].push_back(k.s);
        }
    }
    for (auto& c : P.cables) c.num = P.nums++;
    for (auto& c : P.plays) c.num = P.nums++;
    for (auto& j : P.joints) { j.num = P.nums; P.nums += 4; }
    // each corner's row; what it has not, it holds at nothing, with the settings of a corner that has it
    N.corners = int(cube.corner.size());
    for (int a = 0; a < 3; ++a) N.place[a] = cube.place[a];
    N.paths = cube.paths;
    for (size_t c = 0; c < cube.corner.size(); ++c) {
        auto& row = N.row[c]; row.assign(size_t(P.nums), 0.f);
        for (size_t s = 0; s < P.slots.size(); ++s) {
            const auto& q = P.slots[s]; const Slot* mine = nullptr; const Slot* any = nullptr;
            for (size_t e = 0; e < cube.corner.size(); ++e) for (const Slot& w : cube.corner[(c + e) % cube.corner.size()].slots) if (keyOf(w) == q.key) { if (e == 0) mine = &w; if (!any) any = &w; }
            const int n = int(q.d->in.size());
            for (int i = 0; i < n; ++i) row[size_t(q.num + i)] = toNorm(q.d->in[size_t(i)], q.d->in[size_t(i)].def);
            for (const auto& kv : any->set) { const int i = q.d->findIn(kv.first); row[size_t(q.num + i)] = toNorm(q.d->in[size_t(i)], kv.second); }
            row[size_t(q.num + n)] = mine ? std::min(4.f, std::max(0.f, mine->level)) : 0.f;
            row[size_t(q.num + n + 1)] = toNorm(panIn, std::min(1.f, std::max(-1.f, any->pan)));
        }
        for (const Found& f : cableOf[c]) row[size_t(P.cables[size_t(f.id)].num)] += f.v;
        for (const Found& f : playOf[c]) row[size_t(P.plays[size_t(f.id)].num)] += f.v;
        for (size_t k = 0; k < P.joints.size(); ++k) { // (settings from any corner that has it; the amount only from this one)
            const int n = P.joints[k].num; JointSetting s; s.amount = 0; bool have = false;
            for (size_t e = 0; e < cube.corner.size() && !have; ++e) { const size_t w = (c + e) % cube.corner.size(); for (size_t i = 0; i < jointOf[w].size(); ++i) if (jointOf[w][i].id == int(k)) { s = settings[w][i]; if (e) s.amount = 0; have = true; } }
            row[size_t(n)] = s.amount; row[size_t(n + 1)] = s88m::log2(s.ratio); row[size_t(n + 2)] = s.stiff; row[size_t(n + 3)] = s.loss;
        }
    }
    // the order: each slot after what feeds it; a ring of cables is cut where the walk meets it again (one sample late)
    std::vector<int> mark(P.slots.size(), 0);
    struct Walk { static void go(int s, const Program& P, std::vector<int>& m, std::vector<int>& out) { if (m[size_t(s)]) return; m[size_t(s)] = 1; for (const auto& c : P.cables) if (c.to == s && c.from >= 0) go(c.from, P, m, out); for (const auto& c : P.plays) if (c.to == s && c.from >= 0) go(c.from, P, m, out); out.push_back(s); } };
    for (size_t s = 0; s < P.slots.size(); ++s) Walk::go(int(s), P, mark, P.order);
    for (size_t s = 0; s < P.slots.size(); ++s) { // (each setting at the most any corner or cord gives it)
        const auto& q = P.slots[s]; if (!q.d->spread) continue;
        float top[unit::maxIn] = {};
        for (size_t i = 0; i < q.d->in.size(); ++i) {
            const int k = unit::fxSetting(q.d->in[i].name); if (k < 0) continue;
            for (int c = 0; c < N.corners; ++c) top[k] = std::max(top[k], fromNorm(q.d->in[i], N.row[c][size_t(q.num) + i]));
            for (const auto& w : P.cables) if (w.to == int(s) && w.in == int(i)) top[k] = q.d->in[i].hi;
        }
        P.heavy += unit::fxHeavy(*q.d, q.config, top) ? 1 : 0;
    }
    if (P.heavy > unit::fxHeavyMost) return fail(why, "The patch has more than " + std::to_string(unit::fxHeavyMost) + " heavy effects");
    P.key.clear();
    for (const auto& s : P.slots) P.key += s.key + "\n";
    for (const auto& c : P.cables) P.key += std::to_string(c.from) + "." + std::to_string(c.out) + ">" + std::to_string(c.to) + "." + std::to_string(c.in) + "\n";
    for (const auto& c : P.plays) P.key += std::to_string(c.from) + "." + std::to_string(c.out) + ">" + std::to_string(c.to) + (c.gate ? ".gate\n" : ".pitch\n");
    for (const auto& j : P.joints) P.key += std::to_string(j.a) + "." + std::to_string(j.ap) + "=" + std::to_string(int(j.kind)) + "=" + std::to_string(j.b) + "." + std::to_string(j.bp) + "\n";
    return true;
}

// ---------------------------------------------------------------- how late it is
// The soonest way from what makes a sound to what is heard. A way is as late as the effects on it: a cord from an effect
// to a voice's unit is a line of `lag`, and each effect gathers a block (unit::fxLate). What is not an effect is not late.
static int latenessOf(const Patch& p, double sr) {
    constexpr int NEVER = 1 << 28;
    struct Heard { const Slot* s; std::string out; bool fx; int own, at; };
    std::vector<Heard> all;
    const auto end = [](const std::string& s, std::string& port) {
        const size_t d = s.find('.'); port = d == std::string::npos ? "" : s.substr(d + 1); return s.substr(0, d); };
    const auto place = [&](const Slot* s, const std::string& out) {
        for (size_t i = 0; i < all.size(); ++i) if (all[i].s == s && (all[i].fx || all[i].out == out)) return int(i);
        const Decl* d = unit::find(s->unit); float set[16];
        for (int k = 0; k < 16; ++k) {
            const int i = d->findIn("p" + std::to_string(k + 1)); set[k] = i < 0 ? 0.f : d->in[size_t(i)].def;
            for (const auto& kv : s->set) if (unit::fxSetting(kv.first) == k) set[k] = kv.second;
        }
        all.push_back({ s, out, d->spread, d->spread ? unit::fxLate(*d, s->config, set, sr) : 0, d->spread || s->unit == "rack" ? NEVER : 0 });
        return int(all.size()) - 1;
    };
    const auto slot = [&](const std::string& name) { for (const Slot& s : p.slots) if (s.name == name) return &s; return static_cast<const Slot*>(nullptr); };
    // the soonest of what is put in the input called TO of slot S, and how many samples the way there takes
    const auto into = [&](const Slot& s, const std::string& to, bool fx) {
        int best = NEVER; std::string a, b;
        for (const Cable& c : p.cables) {
            std::string port; if (end(c.to, port) != s.name || port != to) continue;
            a = end(c.from, b); const Slot* f = slot(a);
            if (f == nullptr) return 0; // (the note's own sound, or a knob)
            const int k = place(f, b);
            best = std::min(best, all[size_t(k)].at + (all[size_t(k)].fx && !fx ? lag : 0));
        }
        return best;
    };
    std::vector<int> ends;
    for (const Slot& s : p.slots) if (s.level > 0) ends.push_back(place(&s, s.unit == "rack" ? "out" : ""));
    for (size_t round = 0; round < 3 * p.slots.size() + 16; ++round) {
        bool moved = false;
        for (size_t i = 0; i < all.size(); ++i) {
            const Heard h = all[i]; int v = NEVER;
            if (h.fx) v = h.own + std::min(into(*h.s, "left", true), into(*h.s, "right", true));
            else if (h.s->unit == "rack") { // (a patch may have two that say what they are made of: the other's words have its name before them)
                const std::string out = h.out.compare(0, 4, "out.") == 0 ? h.out.substr(4) : h.out, key = h.s->name == "rack" ? out : h.s->name + "/" + out;
                bool said = false;
                for (const auto& t : p.through) if (t.first == key) {
                    said = true;
                    for (int r : t.second) v = std::min(v, r == 0 ? 0 : into(*h.s, "in." + std::to_string(r), false));
                }
                if (!said) v = 0;
            } else v = 0;
            if (v < all[i].at) { all[i].at = v; moved = true; }
        }
        if (!moved) break;
    }
    int best = NEVER;
    for (int e : ends) best = std::min(best, all[size_t(e)].at + (all[size_t(e)].fx ? lag : 0));
    return best >= NEVER ? 0 : best;
}
int lateness(const Cube& c, double sr) {
    int best = 1 << 28;
    for (const Patch& p : c.corner) best = std::min(best, latenessOf(p, sr));
    return best >= 1 << 28 ? 0 : best;
}

// ---------------------------------------------------------------- the ends of the line between a voice and the instrument
// Waves a sample, in the root of a watt: effort = (out + in) / sqrt Y, flow = (out - in) sqrt Y, so effort * flow = out^2 - in^2.
struct Runtime::LinkEnd : Unit { // a voice's end
    Shared* to = nullptr; int joint = 0, bus = 0, age = 0; double Y = 1, rY = 1, A = 0; float sent[ring] = {}; uint64_t* clock = nullptr; bool on = true;
    void reset() override { age = 0; A = 0; effort[0] = 0; for (float& x : sent) x = 0; line[0] = { 0, Y }; }
    void start(const NoteOn&) override {}
    void control(const Block&) override {}
    double nominalY(int) const override { return Y; }
    void begin(const float*) override {
        const size_t n = size_t((*clock - lag) & (ring - 1));
        A = to != nullptr && age >= lag ? double(sent[n]) - to->bus[size_t(bus)].back[n] : 0;
        line[0].f0 = -2 * A * rY;
    }
    void end(const float*, float*) override {
        const size_t n = size_t(*clock & (ring - 1));
        const double b = effort[0] * rY - A; // effort = (b + A) / sqrt Y
        sent[n] = float(b); ++age;
        if (to != nullptr) { auto& B = to->bus[size_t(bus)]; B.sum[n] += sent[n]; if (B.n[n] < 255) ++B.n[n]; }
    }
};
struct Runtime::BundleEnd : Unit { // the instrument's: every voice's line at one port, as one
    Shared* at = nullptr; int bus = 0, n = 0; double Y = 1, rY = 1; uint64_t* clock = nullptr;
    void reset() override { n = 0; effort[0] = 0; line[0] = { 0, Y * 1e6 }; lineMoved = true; }
    void start(const NoteOn&) override {}
    void control(const Block&) override {}
    double nominalY(int) const override { return Y; }
    void begin(const float*) override {
        auto& B = at->bus[size_t(bus)]; const size_t i = size_t(*clock & (ring - 1));
        const int now = B.n[i];
        if (now != n) { // (nobody there: a free end, nothing drawn from it)
            n = now; line[0].Y = n > 0 ? Y / n : Y * 1e6; lineMoved = true; }
        line[0].f0 = n > 0 ? 2 * rY * B.sum[i] / n : 0;
        B.sum[i] = 0; B.n[i] = 0;
    }
    void end(const float*, float*) override { at->bus[size_t(bus)].back[size_t(*clock & (ring - 1))] = n > 0 ? float((line[0].f0 + line[0].Y * effort[0]) / rY) : 0.f; }
};
namespace {
const Decl& lineDecl() { static const Decl d { "line", "", {}, {}, { { "end", unit::Domain::Mech, Role::Line, "" } }, {}, Life::Note, nullptr }; return d; }
const Json none;
}

// ---------------------------------------------------------------- a voice
bool Runtime::build(const Program& prog, double rate, bool whose, std::string* why) {
    P = &prog; sr = rate; side = whose;
    const size_t nS = prog.slots.size();
    st = std::vector<St>(nS);
    cur.assign(size_t(prog.nums), 0.f); to = cur; mask.assign(size_t(prog.nums), 0);
    ampl.assign(prog.cables.size(), 0.f); amplStep = ampl;
    for (size_t s = 0; s < nS; ++s) {
        St& q = st[s]; const auto& d = prog.slots[s];
        q.mine = d.shared == whose;
        if (!q.mine) continue;
        std::string w;
        q.u = d.d->make(*d.d, d.config, sr, &w);
        if (!q.u) return fail(why, d.name + " cannot be made: " + (w.empty() ? "its settings are not understood" : w));
        q.ported = !d.d->port.empty();
        for (int i = 0; i < int(d.d->in.size()) + 2; ++i) if (prog.input(int(s), i).rate == Rate::Audio) q.audio.push_back(i);
        for (size_t c = 0; c < prog.cables.size(); ++c) {
            const auto& w_ = prog.cables[c]; if (w_.to == int(s)) q.cables.push_back(int(c));
            if (w_.to == int(s) && w_.audio && w_.in < maxIn) q.u->plugged[w_.in >> 6] |= uint64_t(1) << (w_.in & 63);
            if (w_.from == int(s)) q.u->heard |= uint64_t(1) << w_.out;
        }
        for (const auto& w_ : prog.plays) {
            if (w_.from == int(s)) q.u->heard |= uint64_t(1) << w_.out;
            if (w_.to == int(s) && (!whose || d.own)) { (w_.gate ? q.gated : q.tuned) = true; q.played.push_back(int(&w_ - prog.plays.data())); } // (what the voices share is played by all of them)
        }
    }
    for (int s : prog.order) { // what is fed by a unit with ports runs after the joints
        St& q = st[size_t(s)]; if (!q.mine) continue;
        if (q.ported) { begun.push_back(s); continue; }
        const auto late = [&](int f) { if (f >= 0 && st[size_t(f)].mine && (st[size_t(f)].ported || st[size_t(f)].after)) q.after = true; };
        for (int c : q.cables) late(prog.cables[size_t(c)].from);
        for (int c : q.played) late(prog.plays[size_t(c)].from);
    }
    joints.clear(); joints.prepare(sr);
    jointOf.assign(prog.joints.size(), -1);
    if (whose) return true; // (the instrument's joints and lines are made by Shared, which has the buses)
    for (size_t k = 0; k < prog.joints.size(); ++k) {
        const auto& j = prog.joints[k];
        const bool sa = prog.slots[size_t(j.a)].shared, sb = prog.slots[size_t(j.b)].shared;
        if (sa && sb) continue;
        Unit *a = st[size_t(j.a)].u.get(), *b = st[size_t(j.b)].u.get();
        int ap = j.ap, bp = j.bp;
        if (sa || sb) {
            auto e = std::make_unique<LinkEnd>(); e->decl = &lineDecl(); e->sr = sr; e->clock = &clock;
            e->joint = int(k); // (which bus: known when the voice is attached)
            (sa ? a : b) = e.get(); (sa ? ap : bp) = 0;
            ends.push_back(std::move(e));
        }
        a->joinedPorts |= 1u << ap; b->joinedPorts |= 1u << bp;
        if ((jointOf[k] = joints.add(j.kind, { a, ap }, { b, bp })) < 0) return fail(why, "The patch has more joints than a voice can hold");
    }
    return true;
}

void Runtime::attach(Shared* s) {
    shared = s;
    if (side || s == nullptr) return;
    for (auto& e : ends) { // each line to the bus its joint reaches
        auto* l = static_cast<LinkEnd*>(e.get());
        const auto& j = P->joints[size_t(l->joint)]; const bool sa = P->slots[size_t(j.a)].shared;
        const int slot = sa ? j.a : j.b, port = sa ? j.ap : j.bp;
        l->bus = s->busOf[size_t(slot * maxPort + port)]; l->to = s;
        l->Y = s->run.st[size_t(slot)].u->nominalY(port); l->rY = std::sqrt(l->Y); l->reset(); l->lineMoved = true;
    }
}

void Runtime::reset() {
    for (auto& s : st) { if (s.u) s.u->reset(); s.dead = s.awake = false; s.high = s.down = s.begun = s.due = s.pending = false; s.oct = 0; for (float& o : s.out) o = 0; }
    for (auto& e : ends) e->reset();
    joints.rest(); joints.touch();
    fresh = 1; leaving = false; fade = 0; age = 0; peak = 0; tail = 1; still.start({});
}

void Runtime::start(const NoteOn& n, const Context& c) {
    note = n;
    if (!n.slur) { age = 0; peak = 0; }
    tail = 1; fresh = n.slur ? 0 : 1;
    if (!n.slur) { uint32_t x = n.seed * 2654435761u; x ^= x >> 15; src[S_RANDOM] = float(x >> 8) / 8388608.f - 1; }
    if (shared) shared->quiet = 0;
    if (shared && !side) {
        shared->newest = this; shared->hz = c.hz; shared->vel = c.vel;
        if (!n.slur) { part = 1.f / float(shared->were.count + 1); partStep = 0; }
    }
    for (size_t s = 0; s < st.size(); ++s) if (st[s].mine) { St& q = st[s]; q.dead = false; NoteOn m = n; m.slur = n.slur && P->slots[s].life != Life::Note; if (!q.gated && !q.tuned) q.u->start(m); else { q.on = m; q.pending = !q.gated; if (!n.slur) q.high = q.down = q.begun = false; } q.awake = n.slur && q.awake; }
    rows(c, fresh != 0);
}

void Runtime::leave(const Program& next) {
    // the numbers of what the next program has not: they go to nothing
    std::fill(mask.begin(), mask.end(), uint8_t(0));
    auto place = [&](int s) { if (s < 0) return -1; for (size_t i = 0; i < next.slots.size(); ++i) if (next.slots[i].key == P->slots[size_t(s)].key) return int(i); return -2; };
    for (size_t s = 0; s < P->slots.size(); ++s) if (place(int(s)) < 0) mask[size_t(P->slots[s].num) + P->slots[s].d->in.size()] = 1;
    for (const auto& c : P->cables) {
        const int f = place(c.from), t = place(c.to); bool kept = false;
        for (const auto& e : next.cables) if (e.from == f && e.to == t && e.out == c.out && e.in == c.in) kept = true;
        if (!kept) mask[size_t(c.num)] = 1;
    }
    for (const auto& c : P->plays) {
        const int f = place(c.from), t = place(c.to); bool kept = false;
        for (const auto& e : next.plays) if (e.from == f && e.to == t && e.out == c.out && e.gate == c.gate) kept = true;
        if (!kept) mask[size_t(c.num)] = 1;
    }
    for (const auto& j : P->joints) {
        const int a = place(j.a), b = place(j.b); bool kept = false;
        for (const auto& e : next.joints) if (e.a == a && e.b == b && e.ap == j.ap && e.bp == j.bp && e.kind == j.kind) kept = true;
        if (!kept) mask[size_t(j.num)] = 1;
    }
    leaving = true; fade = int(.010 * sr);
}

void Runtime::take(Runtime& w, const Context& at) {
    const Program &A = *w.P, &B = *P;
    auto was = [&](int s) { if (s < 0) return -1; for (size_t i = 0; i < A.slots.size(); ++i) if (A.slots[i].key == B.slots[size_t(s)].key) return int(i); return -2; };
    leaving = false; rows(at, true);
    look = w.look; w.look = nullptr; // (it goes over with the units)
    for (size_t s = 0; s < B.slots.size(); ++s) {
        const int o = was(int(s)); const size_t n = B.slots[s].d->in.size() + 2, num = size_t(B.slots[s].num);
        if (o < 0) { cur[num + n - 2] = 0; continue; }
        for (size_t i = 0; i < n; ++i) cur[num + i] = w.cur[size_t(A.slots[size_t(o)].num) + i];
        St &q = st[s], &p = w.st[size_t(o)];
        if (!q.mine) continue;
        std::swap(q.u, p.u);
        std::swap(q.u->joinedPorts, p.u->joinedPorts); std::swap(q.u->plugged, p.u->plugged); std::swap(q.u->heard, p.u->heard);
        joints.rewire(p.u.get(), q.u.get()); w.joints.rewire(q.u.get(), p.u.get());
        for (int i = 0; i < slotIn; ++i) { q.val[i] = p.val[i]; q.base[i] = p.base[i]; q.norm[i] = p.norm[i]; q.to_[i] = p.to_[i]; q.step[i] = 0; }
        for (int i = 0; i < maxOut; ++i) q.out[i] = p.out[i];
        q.awake = p.awake; q.dead = p.dead;
        q.high = p.high; q.down = p.gated ? p.down : true; q.begun = p.begun || !p.gated; q.oct = p.oct; q.pending = p.pending && !q.gated; q.on = p.on;
        if (p.pending && !q.pending && !q.gated) q.u->start(p.on);
    }
    for (size_t k = 0; k < B.cables.size(); ++k) {
        const auto& c = B.cables[k]; const int f = was(c.from), t = was(c.to); cur[size_t(c.num)] = 0; ampl[k] = 0;
        for (size_t i = 0; i < A.cables.size(); ++i) { const auto& e = A.cables[i]; if (e.from == f && e.to == t && e.out == c.out && e.in == c.in) { cur[size_t(c.num)] = w.cur[size_t(e.num)]; ampl[k] = w.ampl[i]; } }
    }
    for (size_t k = 0; k < B.joints.size(); ++k) {
        const auto& j = B.joints[k]; const int a = was(j.a), b = was(j.b); cur[size_t(j.num)] = 0;
        for (size_t i = 0; i < A.joints.size(); ++i) { const auto& e = A.joints[i]; if (e.a != a || e.b != b || e.ap != j.ap || e.bp != j.bp || e.kind != j.kind) continue;
            for (int n = 0; n < 4; ++n) cur[size_t(j.num + n)] = w.cur[size_t(e.num + n)];
            if (jointOf[k] >= 0 && w.jointOf[i] >= 0) joints.keep(jointOf[k], w.joints.kept(w.jointOf[i])); }
    }
    if (!side) for (auto& e : ends) for (auto& f : w.ends) { // what is on its way along the lines goes on
        auto *n = static_cast<LinkEnd*>(e.get()), *o = static_cast<LinkEnd*>(f.get());
        const auto &j = B.joints[size_t(n->joint)], &i = A.joints[size_t(o->joint)];
        if (i.a == was(j.a) && i.b == was(j.b) && i.ap == j.ap && i.bp == j.bp) { std::copy(o->sent, o->sent + ring, n->sent); n->age = o->age; n->A = o->A; }
    }
    for (int i = 0; i < S_COUNT; ++i) src[i] = w.src[i];
    note = w.note; still = w.still; age = w.age; clock = w.clock; peak = w.peak; fresh = 0; tail = w.tail;
    w.leaving = false;
}

void Runtime::rows(const Context& c, bool now) {
    const ExprValues& e = c.expr ? c.expr->now : still.now; const ExprValues& r = c.expr ? c.expr->rate : still.rate;
    src[S_VEL] = c.vel; src[S_KEY] = float(c.key - 60) / 60; src[S_BEND] = e.bend / 48; src[S_PRESS] = e.press; src[S_SLIDE] = 2 * e.slide - 1; src[S_LIFT] = e.lift;
    src[S_DBEND] = std::min(1.f, std::max(-1.f, r.bend / 200)); src[S_DPRESS] = std::min(1.f, std::max(-1.f, r.press / 10)); src[S_DSLIDE] = std::min(1.f, std::max(-1.f, r.slide / 10));
    src[S_GATE] = c.held ? 1.f : 0.f; src[S_AGE] = float(std::min(1.0, age / sr / 4)); for (int i = 0; i < 15; ++i) src[S_X + i] = c.knob[i];
    other = c.track; otherLeft = c.track ? c.n : 0;
    const double beat = c.song.beat, bar = beat / 4;
    src[S_BEAT] = float(beat - std::floor(beat)); src[S_BAR] = float(bar - std::floor(bar)); src[S_TEMPO] = float(std::min(1.0, c.song.bpm / 240));
    const Numbers* N = c.num;
    if (leaving) { // (what stays, stays where it is; what goes, goes to nothing in a straight line)
        const float k = fade > c.n ? 1 - float(c.n) / float(fade) : 0.f; fade -= c.n;
        for (size_t i = 0; i < cur.size(); ++i) if (mask[i]) cur[i] *= k;
        return;
    }
    if (N == nullptr || N->corners < 1 || int(N->row[0].size()) != P->nums) return;
    if (N->corners == 1) { const float* row = N->row[0].data(); for (size_t i = 0; i < to.size(); ++i) to[i] = row[i]; }
    else {
        float at[3]; for (int a = 0; a < 3; ++a) at[a] = N->place[a];
        for (const Path& p : N->paths) at[p.axis] += p.amount * src[p.source];
        for (float& a : at) a = std::isfinite(a) ? std::min(1.f, std::max(0.f, a)) : 0.f;
        std::fill(to.begin(), to.end(), 0.f);
        for (int k = 0; k < N->corners; ++k) {
            const float w = (k & 1 ? at[0] : N->corners > 1 ? 1 - at[0] : 1) * (k & 2 ? at[1] : N->corners > 2 ? 1 - at[1] : 1) * (k & 4 ? at[2] : N->corners > 4 ? 1 - at[2] : 1);
            if (w <= 0) continue;
            const float* row = N->row[k].data(); float* t = to.data(); const size_t n = to.size();
            for (size_t i = 0; i < n; ++i) t[i] += w * row[i];
        }
    }
    if (now) { cur = to; return; }
    const float k = float(c.n) / float(c.n + .004 * sr);
    for (size_t i = 0; i < cur.size(); ++i) { const float d = to[i] - cur[i]; cur[i] = std::fabs(d) < 1e-6f ? to[i] : cur[i] + d * k; }
}

void Runtime::inputs(const Context& c, bool now) {
    const float per = 1.f / float(std::max(1, c.n));
    for (size_t k = 0; k < P->cables.size(); ++k) { const float a = cur[size_t(P->cables[k].num)]; amplStep[k] = now ? 0 : (a - ampl[k]) * per; if (now) ampl[k] = a; }
    for (size_t s = 0; s < st.size(); ++s) {
        St& q = st[s]; if (!q.mine || !q.awake) continue;
        const int n = int(P->slots[s].d->in.size()) + 2; const float* set = &cur[size_t(P->slots[s].num)];
        float norm[slotIn]; for (int i = 0; i < n; ++i) norm[i] = set[i];
        const bool snap = now || q.snap; q.snap = false;
        for (int k : q.cables) { const auto& w = P->cables[size_t(k)]; if (w.audio) continue;
            float x = 0;
            if (side && w.from >= 0 && !st[size_t(w.from)].mine) { // (what the voices gave it, a sample ago)
                auto& f = shared->feed[size_t(k)]; x = f[size_t(clock & (ring - 1))]; for (int j = 0; j < c.n; ++j) f[size_t((clock + uint64_t(j)) & (ring - 1))] = 0;
                norm[w.in] += x * (w.in < n - 2 ? spanOf(P->slots[s].d->in[size_t(w.in)]) : w.in == n - 1 ? .5f : 1.f); continue;
            }
            x = w.from < 0 ? src[w.out] : st[size_t(w.from)].mine ? st[size_t(w.from)].out[w.out] : shared ? shared->run.st[size_t(w.from)].out[w.out] : 0.f;
            norm[w.in] += cur[size_t(w.num)] * x * (w.in < n - 2 ? spanOf(P->slots[s].d->in[size_t(w.in)]) : w.in == n - 1 ? .5f : 1.f); }
        for (int i = 0; i < n; ++i) {
            const bool level = i == n - 2, pan = i == n - 1;
            const bool audio = level || pan || P->slots[s].d->in[size_t(i)].rate == Rate::Audio;
            const bool same = q.norm[i] == norm[i] && !snap; float v = q.val[i];
            if (!same) { const float x = std::isfinite(norm[i]) ? norm[i] : 0.f; v = level ? std::min(4.f, std::max(0.f, x)) : pan ? std::min(1.f, std::max(-1.f, 2 * x - 1)) : fromNorm(P->slots[s].d->in[size_t(i)], x); q.norm[i] = norm[i]; }
            if (!audio) q.val[i] = v;
            else if (snap) { q.base[i] = q.val[i] = v; q.step[i] = 0; q.to_[i] = v; }
            else { if (!same) q.to_[i] = v; q.step[i] = (q.to_[i] - q.base[i]) * per; }
        }
    }
}

void Runtime::control(const Context& c) {
    clock = c.now; const bool now = fresh != 0;
    rows(c, now);
    if (shared && !side) {
        shared->quiet = 0; ++shared->here.count; shared->here.held += c.held ? 1 : 0;
        if (shared->newest == this) shared->hz = c.hz;
        const float to_ = 1.f / float(std::max(1, shared->were.count)), k = float(c.n) / float(c.n + .004 * sr);
        partStep = now ? 0.f : (to_ - part) * k / float(std::max(1, c.n));
    }
    // which slots are played at this place: heard, or feeding or joined to something
    for (size_t s = 0; s < st.size(); ++s) {
        St& q = st[s]; if (!q.mine || q.dead) continue;
        const size_t lv = size_t(P->slots[s].num) + P->slots[s].d->in.size();
        bool on = cur[lv] > 1e-5f || (to[lv] > 1e-5f && !leaving);
        for (const auto& w : P->cables) if (!on && ((w.from == int(s) && std::fabs(cur[size_t(w.num)]) > 1e-5f) || (w.to == int(s) && w.in == int(P->slots[s].d->in.size()) && std::fabs(cur[size_t(w.num)]) > 1e-5f))) on = true;
        for (const auto& w : P->plays) if (!on && w.from == int(s) && std::fabs(cur[size_t(w.num)]) > 1e-5f) on = true;
        for (const auto& j : P->joints) if (!on && (j.a == int(s) || j.b == int(s)) && (cur[size_t(j.num)] > 1e-4f)) on = true;
        if (on && !q.awake) { // (it joins in under a sounding note)
            q.awake = true;
            if (!now) { NoteOn m = note; m.slur = false; if (q.gated || q.tuned) { q.on = m; q.pending = !q.gated; } else q.u->start(m); q.snap = true; }
        } else if (!on && q.awake && !leaving) { q.awake = false; for (float& o : q.out) o = 0; }
    }
    inputs(c, now);
    Block b; b.expr = c.expr; b.hz = c.hz; b.vel = c.vel; b.held = c.held; b.over = c.over; b.n = c.n; b.song = c.song; b.song.time = double(c.now) / sr;
    const bool told = c.num != nullptr && c.num->data.size() == st.size() && !leaving;
    for (size_t s = 0; s < st.size(); ++s) { St& q = st[s]; if (q.mine && q.awake && !q.dead) {
        const bool own = P->slots[s].own, fx = side && (own || P->slots[s].d->spread); // (an effect knows what is played, and a voice of the patch's own: the instrument's others never did)
        const bool unplayed = own && shared->hz <= 0;
        b.hz = unplayed ? 261.6255653 : fx && shared->hz > 0 ? shared->hz : c.hz; b.held = fx ? shared->were.held > 0 : c.held; b.vel = unplayed ? 100.f / 127 : fx ? shared->vel : c.vel;
        b.in = q.val; b.data = told ? c.num->data[s].get() : nullptr;
        if (q.tuned || q.gated) { q.told = b; q.due = true; } else q.u->control(b); } }
    gone = 0;
    for (size_t k = 0; k < P->joints.size(); ++k) if (jointOf[k] >= 0) {
        const float* v = &cur[size_t(P->joints[k].num)];
        const auto &A = st[size_t(P->joints[k].a)], &B = st[size_t(P->joints[k].b)];
        const bool there = !(A.mine && (A.dead || !A.awake)) && !(B.mine && (B.dead || !B.awake));
        joints.set(jointOf[k], { there ? v[0] : 0.f, float(s88m::exp2(v[1])), v[2], v[3] });
    }
    fresh = 0;
    age += c.n;
}

// A cord in a unit's PITCH moves its note, and one in its GATE begins it and lets it go: in a key's voice while the key is down, in a
// voice of the patch's own by itself. Both are read at the sample the unit is about to run, after what gives them has, so that a
// gate begins its note where it rises, two in one block are two, and a pitch that steps with it is there. A pitch that only bends is
// told once a block, as the note's own is. (Round a ring of cords one of them is a sample late: Program::order.)
void Runtime::ready(int slot) {
    St& q = st[size_t(slot)]; const bool own = P->slots[size_t(slot)].own;
    float oct = 0, open = 0;
    for (int k : q.played) {
        const auto& w = P->plays[size_t(k)]; float x;
        if (w.from < 0) x = src[w.out];
        else if (st[size_t(w.from)].mine) x = st[size_t(w.from)].out[w.out];
        else if (side) { float& f = shared->feed[P->cables.size() + size_t(k)][size_t(clock & (ring - 1))]; x = f; f = 0; }
        else x = shared ? shared->run.st[size_t(w.from)].gone[w.out][size_t((clock - lag) & (ring - 1))] : 0.f;
        (w.gate ? open : oct) += x * cur[size_t(w.num)];
    }
    oct = std::isfinite(oct) ? std::min(8.f, std::max(-8.f, oct)) : 0.f;
    const auto note_ = [&](unit::NoteOn m) { m.hz = q.told.hz * s88m::exp2(double(oct)); if (own) { m.vel = q.told.vel; m.key = std::min(127, std::max(0, int(std::lround(69 + 12 * s88m::log2(float(m.hz / 440)))))); } return m; };
    bool tell = q.due || std::fabs(oct - q.oct) > 1.f / 24;
    if (q.gated) {
        q.told.song.struck = nullptr;
        q.high = open > (q.high ? .4f : .5f);
        const bool down = q.high && (own || q.told.held);
        if (down && !q.down) { NoteOn m = note_(note); m.slur = q.begun && P->slots[size_t(slot)].d->regates; q.u->start(m); q.begun = true; }
        tell = tell || down != q.down; q.down = down;
    } else if (q.pending) { q.u->start(note_(q.on)); q.pending = false; tell = true; }
    if (!tell) return;
    Block b = q.told; b.hz *= s88m::exp2(double(oct)); b.oct = oct; if (q.gated) b.held = q.down;
    b.n = std::max(1, b.n - gone); b.song.time += gone / sr; b.song.beat += gone * b.song.step;
    q.u->control(b); q.due = false; q.oct = oct;
}

void Runtime::gather(int s) {
    St& q = st[size_t(s)]; const auto& S = P->slots[size_t(s)];
    for (int i : q.audio) { q.base[i] += q.step[i]; q.val[i] = q.base[i]; }
    const int n = int(S.d->in.size());
    for (int k : q.cables) {
        const auto& w = P->cables[size_t(k)]; if (!w.audio) continue;
        float x;
        if (w.from < 0) x = ampl[size_t(k)] * src[w.out];
        else if (st[size_t(w.from)].mine) x = ampl[size_t(k)] * st[size_t(w.from)].out[w.out];
        else if (side) { float& f = shared->feed[size_t(k)][size_t(clock & (ring - 1))]; x = f; f = 0; } // (a voice's cable to the instrument, its amount already in it)
        else x = shared ? ampl[size_t(k)] * shared->run.st[size_t(w.from)].gone[w.out][size_t((clock - lag) & (ring - 1))] * (P->slots[size_t(w.from)].d->spread ? part : 1.f) : 0.f;
        if (w.in >= n) { q.val[w.in] += x; continue; }
        const In& I = S.d->in[size_t(w.in)];
        if (I.curve == Curve::Log) { const float e = x * s88m::log2(I.hi / I.lo); q.val[w.in] = std::min(I.hi, std::max(I.lo, q.val[w.in] * s88m::exp2(std::min(40.f, std::max(-40.f, e))))); }
        else if (I.lo < 0) { const float v = q.val[w.in] + x * I.hi, m = 16 * I.hi; q.val[w.in] = v > m ? m : v < -m ? -m : v; }
        else q.val[w.in] = std::min(I.hi, std::max(I.lo, q.val[w.in] + x * (I.hi - I.lo)));
    }
}

void Runtime::run(int s) {
    St& q = st[size_t(s)];
    float o[maxOut] = {};
    q.u->end(q.val, o);
    const size_t n = P->slots[size_t(s)].d->out.size();
    bool ok = true;
    for (size_t i = 0; i < n; ++i) ok = ok && std::fabs(o[i]) < 1e5f;
    if (!ok) { q.u->reset(); q.dead = true; ++faults; for (float& x : q.out) x = 0; joints.touch(); return; } // (it alone falls silent)
    for (size_t i = 0; i < n; ++i) q.out[i] = std::fabs(o[i]) < 1e-20f ? 0.f : bend(o[i]);
}

// a rack's lamps: what each unit asked about gives. One of the instrument's is the shared one, as it was a block ago
void Runtime::setLook(RackLook* l) {
    if (l == look && l == nullptr) return;
    look = l;
    for (size_t s = 0; s < st.size(); ++s) if (st[s].u && P->slots[s].name == "rack") st[s].u->setLook(l);
}
void Runtime::watched(bool on) { for (St& q : st) if (q.mine && q.u) q.u->watched(on); }
int Runtime::says(float* out, int most) const {
    int n = 0;
    for (size_t s = 0; s < st.size(); ++s) {
        if (!st[s].mine || !st[s].u || n + 2 >= most) continue;
        const int k = st[s].u->says(out + n + 2, most - n - 2); if (k <= 0) continue;
        out[n] = float(RackLook::tagOf(P->slots[s].name.c_str()) & 0xffffff); out[n + 1] = float(k); n += 2 + k;
    }
    return n;
}
void Runtime::hear(uint32_t mark, const float* in, int n) { for (size_t s = 0; s < st.size(); ++s) if (st[s].mine && st[s].u && (RackLook::tagOf(P->slots[s].name.c_str()) & 0xffffff) == mark) st[s].u->hear(in, n); }
void Runtime::lookNow() {
    RackLook& l = *look;
    const RackLook::List& q = l.list();
    if (l.patch != P || l.patchAt != l.turn) {
        l.patch = P; l.patchAt = l.turn;
        for (int i = 0; i < q.count; ++i) {
            l.of[i] = {};
            if (q.ask[i].unit == 0) continue;
            for (size_t s = 0; s < P->slots.size(); ++s) {
                if (RackLook::tagOf(P->slots[s].name.c_str()) != q.ask[i].unit) continue;
                const auto& outs = P->slots[s].d->out;
                for (size_t o = 0; o < outs.size(); ++o) if (RackLook::tagOf(outs[o].name) == q.ask[i].out) l.of[i] = { int16_t(s), int16_t(o) };
            }
        }
    }
    for (int i = 0; i < q.count; ++i) {
        const RackLook::Of& a = l.of[i];
        if (a.slot < 0) continue;
        const St& mine = st[size_t(a.slot)];
        const St* from = mine.mine ? &mine : shared != nullptr ? &shared->run.st[size_t(a.slot)] : nullptr;
        if (from != nullptr) l.saw(i, double(from->out[a.out]));
    }
}

void Runtime::tick(float in, float& L, float& R) {
    src[S_IN] = std::isfinite(in) ? std::min(8.f, std::max(-8.f, in)) : 0.f;
    src[S_TRACK] = otherLeft > 0 ? *other : 0.f; if (otherLeft > 0) { ++other; --otherLeft; }
    for (size_t k = 0; k < ampl.size(); ++k) ampl[k] += amplStep[k];
    part += partStep;
    for (int s : P->order) { St& q = st[size_t(s)]; if (q.mine && q.awake && !q.dead && !q.ported && !q.after) { if (!q.played.empty()) ready(s); gather(s); run(s); } }
    if (!begun.empty()) {
        for (int s : begun) {
            St& q = st[size_t(s)];
            for (double& e : q.u->effort) e = 0;
            if (!q.awake || q.dead) { for (auto& l : q.u->line) l.f0 = 0; continue; }
            if (!q.played.empty()) ready(s);
            gather(s); q.u->begin(q.val);
            if (q.u->lineMoved) { q.u->lineMoved = false; joints.touch(); }
        }
        for (auto& e : ends) { e->effort[0] = 0; e->begin(nullptr); if (e->lineMoved) { e->lineMoved = false; joints.touch(); } }
        joints.solve();
        for (int s : begun) { St& q = st[size_t(s)]; if (q.awake && !q.dead) run(s); }
        for (auto& e : ends) e->end(nullptr, nullptr);
    }
    for (int s : P->order) { St& q = st[size_t(s)]; if (q.mine && q.awake && !q.dead && !q.ported && q.after) { if (!q.played.empty()) ready(s); gather(s); run(s); } }
    if (!side && shared) { // the voice's cables into the instrument
        for (size_t k = 0; k < P->plays.size(); ++k) {
            const auto& w = P->plays[k]; if (st[size_t(w.to)].mine || w.from < 0 || !st[size_t(w.from)].mine) continue;
            shared->feed[P->cables.size() + k][size_t(clock & (ring - 1))] += st[size_t(w.from)].out[w.out];
        }
        for (size_t k = 0; k < P->cables.size(); ++k) {
            const auto& w = P->cables[k]; if (st[size_t(w.to)].mine || w.from < 0 || !st[size_t(w.from)].mine) continue;
            const Decl& d = *P->slots[size_t(w.to)].d; // (into an effect's setting: the notes' average)
            const float g = d.spread && w.in < int(d.in.size()) && d.in[size_t(w.in)].lo >= 0 ? part : 1.f;
            shared->feed[k][size_t(clock & (ring - 1))] += ampl[k] * g * st[size_t(w.from)].out[w.out];
        }
    }
    float l = 0, r = 0;
    for (size_t s = 0; s < st.size(); ++s) {
        St& q = st[s];
        if (!q.mine) continue;
        if (side) for (size_t o = 0; o < P->slots[s].d->out.size(); ++o) q.gone[o][size_t(clock & (ring - 1))] = q.out[o];
        if (!q.awake || q.dead) continue;
        const int n = int(P->slots[s].d->in.size()); const float g = std::min(8.f, std::max(-8.f, q.val[n]));
        if (g == 0) continue;
        const float p = std::min(1.f, std::max(-1.f, q.val[n + 1]));
        const bool wide = P->slots[s].d->out.size() > 1 && P->slots[s].d->out[1].name[0] == 'o' && P->slots[s].d->out[1].name[1] == 't'; // ("other": the unit is stereo by itself)
        l += q.out[0] * g * (1 - p); r += (wide ? q.out[1] : q.out[0]) * g * (1 + p);
    }
    l = bend(l); r = bend(r);
    if (look && (++look->unitPace & unsigned(RackLook::EVERY - 1)) == 0) lookNow();
    ++clock; ++gone;
    const float a = std::max(std::fabs(l), std::fabs(r)); peak = a > peak ? a : peak * .9997f;
    if (src[S_GATE] == 0 && !side && !always) { bool over = true; for (const St& q : st) if (q.mine && q.awake && !q.dead && !q.u->done()) { over = false; break; } if (over && !waits()) tail = std::max(0.f, tail - float(1 / (.006 * sr))); }
    L = l * tail; R = r * tail;
}

bool Runtime::done() const { return always ? false : tail <= 0 || (src[S_GATE] == 0 && peak < 2e-5f && age > .05 * sr && !waits()); }
bool Runtime::waits() const {
    if (shared == nullptr || side || shared->newest != this) return false;
    return shared->rings;
}
double Runtime::energy() const { double e = joints.energy(); for (const St& q : st) if (q.mine) e += q.u->energy(); return e; }
double Runtime::work() const { double e = 0; for (const St& q : st) if (q.mine) e += q.u->work(); return e; }
double Runtime::lost() const { double e = joints.heat(); for (const St& q : st) if (q.mine) e += q.u->lost(); return e; }

// ---------------------------------------------------------------- the instrument
bool Shared::build(const Program& prog, double sr, std::string* why) {
    P = &prog;
    if (!run.build(prog, sr, true, why)) return false;
    run.attach(this);
    feed.assign(prog.cables.size() + prog.plays.size(), {});
    busOf.assign(prog.slots.size() * maxPort, -1);
    for (size_t k = 0; k < prog.joints.size(); ++k) { // the ports the voices reach get a bus each and a bundle on it
        const auto& j = prog.joints[k];
        const bool sa = prog.slots[size_t(j.a)].shared, sb = prog.slots[size_t(j.b)].shared;
        if (sa == sb) continue;
        const int s = sa ? j.a : j.b, p = sa ? j.ap : j.bp;
        int& at = busOf[size_t(s * maxPort + p)];
        if (at >= 0) continue;
        at = int(bus.size()); bus.push_back({});
    }
    for (size_t s = 0; s < prog.slots.size(); ++s) for (int p = 0; p < maxPort; ++p) {
        const int at = busOf[s * maxPort + size_t(p)]; if (at < 0) continue;
        // (a player here is one for all the notes: a motor, a press. It plays the bundle, as it would any line)
        Unit* u = run.st[s].u.get();
        auto e = std::make_unique<Runtime::BundleEnd>(); e->decl = &lineDecl(); e->sr = sr; e->at = this; e->bus = at; e->clock = &run.clock; e->Y = u->nominalY(p); e->rY = std::sqrt(e->Y); e->reset();
        u->joinedPorts |= 1u << p;
        const int id = run.joints.add(JointKind::Hold, { e.get(), 0 }, { u, p });
        if (id < 0) return fail(why, "The instrument has more joints than it can hold");
        run.joints.set(id, { 1, 1, 0, 0 });
        run.ends.push_back(std::move(e));
    }
    for (size_t k = 0; k < prog.joints.size(); ++k) {
        const auto& j = prog.joints[k];
        if (!prog.slots[size_t(j.a)].shared || !prog.slots[size_t(j.b)].shared) continue;
        Unit *a = run.st[size_t(j.a)].u.get(), *b = run.st[size_t(j.b)].u.get();
        a->joinedPorts |= 1u << j.ap; b->joinedPorts |= 1u << j.bp;
        if ((run.jointOf[k] = run.joints.add(j.kind, { a, j.ap }, { b, j.bp })) < 0) return fail(why, "The instrument has more joints than it can hold");
    }
    run.reset(); quiet = 1 << 30;
    return true;
}

void Shared::take(Shared& was, const Context& c) {
    run.reset(); run.take(was.run, c);
    for (size_t s = 0; s < P->slots.size(); ++s) for (size_t o = 0; o < was.P->slots.size(); ++o) {
        if (P->slots[s].key != was.P->slots[o].key || !run.st[s].mine) continue;
        for (int k = 0; k < unit::maxOut; ++k) std::copy(was.run.st[o].gone[k], was.run.st[o].gone[k] + ring, run.st[s].gone[k]);
        for (size_t p = 0; p < size_t(maxPort); ++p) {
            const int a = busOf[s * size_t(maxPort) + p], b = was.busOf[o * size_t(maxPort) + p];
            if (a >= 0 && b >= 0) { bus[size_t(a)] = was.bus[size_t(b)]; was.bus[size_t(b)] = {}; }
        }
    }
    quiet = was.quiet; level = was.level; rings = was.rings; was.rings = false; hz = was.hz; vel = was.vel; was.quiet = 1 << 30; was.run.reset();
}

void Shared::render(const Context& c, float* L, float* R, int n) {
    if (!sounding()) return;
    if (run.fresh) { NoteOn on; on.hz = c.hz; on.key = c.key; on.vel = 1; run.start(on, c); }
    Context k = c; k.n = n; k.vel = vel; // (note.vel, into what a track has once: the last note struck)
    run.control(k);
    float most = 0;
    for (int i = 0; i < n; ++i) { float l = 0, r = 0; run.tick(0, l, r); L[i] += l; R[i] += r; most = std::max(most, std::fabs(l) + std::fabs(r)); }
    level = most; rings = false;
    for (size_t s = 0; s < P->slots.size(); ++s) {
        const auto& q = run.st[s];
        if (P->slots[s].d->spread && q.u && q.awake && !q.dead && !q.u->done()) rings = true;
    }
    were = here; here = {};
    if (most < 1e-5f) quiet += n; else quiet = 0;
}

} // namespace graph
} // namespace s88
