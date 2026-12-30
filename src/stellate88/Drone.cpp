#include "Drone.h"
#include "FxPack.h"
#include "Insert.h"
#include "Json.h"
#include "Mangles.h"
#include "Model.h"
#include "Maths.h"
#include "Reckon.h"
#include "Spatial.h"
#include <algorithm>
#include <atomic>
#include <bitset>
#include <cmath>
#include <cstring>

namespace s88 {
namespace drone {
const float FILTER_HZ[FILTERS] = { 15.6f, 22, 31.2f, 44, 62.5f, 88, 125, 175, 250, 350, 500, 700, 1000, 1400, 2000, 2800, 4000, 5600 };
const char* const KIND_NAMES[KINDS] = { "STRING", "HOWL", "ECHO", "FOLD", "SHIFT", "RING", "BREATH" };

namespace {
constexpr double TAU = 6.283185307179586;
const char* const V_NAMES[V_COUNT] = { "ratio", "fine", "level", "pan", "noise", "color", "x", "y", "z", "size", "stretch", "turn", "tilt", "period", "start", "shut", "fall" };
const char* const U_NAMES[COUNT - AT_U] = { "rate", "soft", "swing", "follower", "bar" };
const char* const F_NAMES[F_COUNT] = { "tune", "tone", "level" };
const char* const L_NAMES[L_COUNT] = { "rate", "depth", "phase", "x", "y", "z" };
const char* const O_NAMES[4] = { "drive", "space", "level", "feed" };
const char* const G_NAMES[2] = { "speed", "doppler" };
const char* const D_NAMES[4] = { "time", "feedback", "tone", "mix" };
constexpr double ECHO_MOST = 6; // seconds
constexpr float V_LO[V_COUNT] = { 0, -50, 0, -100, 0, 0, 0, 0, 0, 0, 0, 0, -90, 0, 0, 0, 0 }, V_HI[V_COUNT] = { 1, 50, 100, 100, 100, 4, 127, 127, 127, 100, 95, 360, 90, 100, 360, 100, 100 };
constexpr double JUST[26] = { 1. / 4, 1. / 2, 3. / 4, 7. / 8, 1, 16. / 15, 9. / 8, 6. / 5, 5. / 4, 4. / 3, 45. / 32, 3. / 2, 8. / 5, 5. / 3, 7. / 4, 15. / 8, 2, 9. / 4, 5. / 2, 3, 7. / 2, 4, 5, 6, 7, 8 }; // (with no tuning given)
constexpr float F_LO[F_COUNT] = { -36, 0, 0 }, F_HI[F_COUNT] = { 36, 100, 100 };
constexpr float L_LO[L_COUNT] = { -48, 0, 0, 0, 0, 0 }, L_HI[L_COUNT] = { 127, 100, 360, 127, 127, 127 };

inline float unit01(float x) { return x > 0 ? (x < 1 ? x : 1.f) : 0.f; } // (a number that is not one: 0)
inline float bend(float x) { return x / std::sqrt(1 + x * x); }
inline float loud(float x) { return x * std::sqrt(x); } // a level's curve
int which(const std::string& s, const char* const* names, int n) { for (int i = 0; i < n; ++i) if (s == names[i]) return i; return -1; }
// a whole number from 1 to most at the end of a name, less one; -1 where it is not one
int numberIn(const std::string& s, size_t from, int most) {
    if (from >= s.size() || s.size() - from > 2) return -1;
    int v = 0;
    for (size_t i = from; i < s.size(); ++i) { if (s[i] < '0' || s[i] > '9') return -1; v = v * 10 + (s[i] - '0'); }
    return v >= 1 && v <= most ? v - 1 : -1;
}
int nodeOf(const std::string& s) { if (s.empty()) return -1; const int i = numberIn(s, 1, s[0] == 'v' ? VOICES : MODULES); return i < 0 ? -1 : s[0] == 'v' ? i : s[0] == 'f' ? VOICES + i : -1; }
int sourceOf(const std::string& s) { if (s == "fb") return VOICES; if (s == "bank") return VOICES + 1 + BANK; if (s.empty()) return -1; if (s[0] == 'p') { const int q = numberIn(s, 1, VOICES); return q < 0 ? -1 : VOICES + 1 + PLACE + q; } const int i = numberIn(s, 1, s[0] == 'v' ? VOICES : INSERTS); return i < 0 ? -1 : s[0] == 'v' ? i : s[0] == 'i' ? VOICES + 1 + i : -1; }
std::atomic<uint32_t> serials { 0 };
inline float quieter(float x) { return x > 0 ? s88m::pow(x, 2.f / 3) : 0.f; } // (loud, undone)
inline double eased(double x) { return x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x); }
int sinkOf(const std::string& s) { if (s == "out") return OUT; if (s == "bank") return BANK; if (!s.empty() && s[0] == 'p') { const int q = numberIn(s, 1, VOICES); return q < 0 ? -1 : PLACE + q; } return !s.empty() && s[0] == 'i' ? numberIn(s, 1, INSERTS) : -1; }
} // namespace

void range(int at, float& lo, float& hi) {
    lo = at == AT_BAR ? -100.f : 0.f; hi = at == AT_O + O_DOPPLER ? 300.f : 100.f;
    if (at < AT_F) { lo = V_LO[at % V_COUNT]; hi = V_HI[at % V_COUNT]; }
    else if (at < AT_L) { lo = F_LO[(at - AT_F) % F_COUNT]; hi = F_HI[(at - AT_F) % F_COUNT]; }
    else if (at < AT_O) { lo = L_LO[(at - AT_L) % L_COUNT]; hi = L_HI[(at - AT_L) % L_COUNT]; }
}

int place(const std::string& s) {
    size_t p = s.find('>');
    if (p != std::string::npos) { const int a = nodeOf(s.substr(0, p)), b = nodeOf(s.substr(p + 1)); return a < 0 || b < 0 ? -1 : tieAt(a, b); }
    p = s.find(':');
    if (p != std::string::npos) { const int a = sourceOf(s.substr(0, p)), b = sinkOf(s.substr(p + 1)); return a < 0 || b < 0 || a == VOICES + 1 + b ? -1 : wireAt(a, b); }
    p = s.find('.');
    if (p == std::string::npos) { const int k = which(s, O_NAMES, 4); return k < 0 ? -1 : AT_O + O_DRIVE + k; }
    const std::string a = s.substr(0, p), b = s.substr(p + 1);
    if (a == "pulse") { const int k = which(b, U_NAMES, COUNT - AT_U); return k < 0 ? -1 : AT_U + k; }
    if (a == "delay") { const int k = which(b, D_NAMES, 4); return k < 0 ? -1 : AT_O + O_TIME + k; }
    if (a == "orbit") { const int k = which(b, G_NAMES, 2); return k < 0 ? -1 : AT_O + O_SPEED + k; }
    if (a == "bank") { const int k = numberIn(b, 0, BANDS); return k < 0 ? -1 : AT_O + k; }
    if (a.compare(0, 3, "lfo") == 0) { const int i = numberIn(a, 3, LFOS), k = which(b, L_NAMES, L_COUNT); return i < 0 || k < 0 ? -1 : AT_L + i * L_COUNT + k; }
    if (a.empty()) return -1;
    if (a[0] == 'v' && b.compare(0, 3, "peg") == 0) { const int i = numberIn(a, 1, VOICES), k = numberIn(b, 3, HOLES); return i < 0 || k < 0 ? -1 : AT_PEG + i * HOLES + k; }
    if (a[0] == 'v') { const int i = numberIn(a, 1, VOICES), k = which(b, V_NAMES, V_COUNT); return i < 0 || k < 0 ? -1 : AT_V + i * V_COUNT + k; }
    if (a[0] == 'f') { const int i = numberIn(a, 1, MODULES), k = which(b, F_NAMES, F_COUNT); return i < 0 || k < 0 ? -1 : AT_F + i * F_COUNT + k; }
    if (a[0] == 'i') { const int i = numberIn(a, 1, INSERTS), k = b == "mix" ? KNOBS : !b.empty() && b[0] == 'p' ? numberIn(b, 1, KNOBS) : -1; return i < 0 || k < 0 ? -1 : AT_I + i * I_COUNT + k; }
    return -1;
}

namespace {
std::shared_ptr<Spec> readOne(const Json& given) {
    auto out = std::make_shared<Spec>();
    Spec& s = *out; s.serial = ++serials;
    const Json none = Json::object(); const Json& j = given.isObject() ? given : none;
    auto put = [&](int at, const Json& v, float def) {
        float lo, hi; range(at, lo, hi);
        const double n = v.num(def);
        const float x = std::isfinite(n) ? float(std::clamp(n, double(lo), double(hi))) : def;
        s.value[size_t(at)] = unit01((x - lo) / (hi - lo));
    };
    bool solo = false;
    for (size_t k = 0; k < VOICES; ++k) solo = solo || j["voices"][k]["solo"].num(0) != 0;
    for (const Json& x : j["ratios"].items()) { const double r = x.num(0); if (r > 1. / 64 && r < 64 && s.tuning.size() < size_t(MOST_RATIOS)) s.tuning.push_back(s88m::log2(r)); }
    if (s.tuning.size() < 2) { s.tuning.clear(); for (double r : JUST) s.tuning.push_back(s88m::log2(r)); }
    std::sort(s.tuning.begin(), s.tuning.end());
    static const float V_DEF[V_COUNT] = { 0, 0, 0, 0, 0, 1, 40, 40, 20, 50, 40, 0, 0, 60, 0, 0, 45 };
    for (int k = 0; k < VOICES; ++k) {
        const Json& v = j["voices"][size_t(k)];
        for (int q = 0; q < V_COUNT; ++q) put(AT_V + k * V_COUNT + q, v[V_NAMES[q]], V_DEF[q]);
        s.value[size_t(AT_V + k * V_COUNT + V_RATIO)] = unit01(float(v["ratio"].num(4)) / float(s.tuning.size() - 1));
        s.value[size_t(AT_HEARD + k)] = v.isObject() && (solo ? v["solo"].num(0) != 0 : v["mute"].num(0) == 0) ? 1.f : 0.f;
        s.orbit[size_t(k)] = v["orbit"].num(0) != 0; s.back[size_t(k)] = v["back"].num(0) != 0; s.still[size_t(k)] = v["still"].num(0) != 0;
        s.holes[size_t(k)] = std::clamp(v["holes"].integer(8), 1, HOLES); for (int q = 0; q < HOLES; ++q) put(AT_PEG + k * HOLES + q, v["pegs"][size_t(q)], q ? 0.f : 100.f);
        s.cube[size_t(k)] = v["cube"].str("ANALOG CUBE");
    }
    static const float F_DEF[F_COUNT] = { 0, 60, 0 };
    for (int k = 0; k < MODULES; ++k) {
        const Json& f = j["modules"][size_t(k)];
        s.kind[size_t(k)] = std::max(0, which(f["kind"].str("STRING"), KIND_NAMES, KINDS));
        for (int q = 0; q < F_COUNT; ++q) put(AT_F + k * F_COUNT + q, f[F_NAMES[q]], F_DEF[q]);
    }
    static const float L_DEF[L_COUNT] = { 20, 100, 0, 0, 0, 0 };
    for (int k = 0; k < LFOS; ++k) {
        const Json& l = j["lfos"][size_t(k)];
        Lfo& to = s.lfo[size_t(k)];
        to.gear = { std::clamp(l["wheel"].integer(), 0, VOICES), std::clamp(l["over"].integer(1), 1, 8), std::clamp(l["under"].integer(1), 1, 8) };
        if (to.gear.wheel) s.movement = true;
        to.shape = std::clamp(l["shape"].integer(0), 0, numLfoShapes - 1); to.div = to.gear.wheel ? 0 : std::clamp(l["div"].integer(0), 0, numLfoDivs - 1); to.table = l["table"].str("LFO SHAPES");
        for (int q = 0; q < L_COUNT; ++q) put(AT_L + k * L_COUNT + q, l[L_NAMES[q]], L_DEF[q]);
    }
    for (int k = 0; k < BANDS; ++k) put(AT_O + k, j["bank"][size_t(k)], 50);
    static const float O_DEF[4] = { 0, 30, 80, 80 };
    for (int k = 0; k < 4; ++k) put(AT_O + O_DRIVE + k, j[O_NAMES[k]], O_DEF[k]);
    static const float D_DEF[4] = { 62, 45, 55, 0 };
    for (int k = 0; k < 4; ++k) put(AT_O + O_TIME + k, j["delay"][D_NAMES[k]], D_DEF[k]);
    put(AT_O + O_SPEED, j["orbit"]["speed"], 50); put(AT_O + O_DOPPLER, j["orbit"]["doppler"], 100);
    s.render = j["orbit"]["for"].str("PHONES") == "SPEAKERS" ? PLACE_SPEAKERS : PLACE_PHONES;
    static const float U_DEF[COUNT - AT_U] = { 60, 12, 0, 0, 0 }; for (int k = 0; k < COUNT - AT_U; ++k) put(AT_U + k, j["pulse"][U_NAMES[k]], U_DEF[k]);
    s.pulseDiv = std::clamp(j["pulse"]["div"].integer(0), 0, numLfoDivs - 1);
    s.echoDiv = std::clamp(j["delay"]["div"].integer(0), 0, numLfoDivs - 1);
    s.glide = clampf(float(j["glide"].num(20)), 0, 600);
    s.value[AT_SPREAD] = clampf(float(j["spread"].num(0)), 0, 360) / 360;
    s.weight = clampf(float(j["weight"].num(0)), 0, 3600); s.root = clampf(float((j["oct"].num(2) + 1) * 12 + j["root"].num(2)), 0, 127);
    for (const Json& x : j["inserts"].items()) {
        const int id = x["id"].integer(0) - 1; if (id < 0 || id >= INSERTS) continue;
        Insert& in = s.insert[size_t(id)];
        in.type = insertTypeIndex(x["type"].str("OFF"));
        if (in.type == INS_USER || in.type == INS_PITCHLAB || in.type >= INS_COUNT || in.type < 0) in.type = INS_OFF;
        in.mode = std::clamp(x["mode"].integer(0), 0, insertModes(in.type)); in.on = x["on"].num(1) != 0; in.used = in.type != INS_OFF; in.steps = x["steps"].integer(0); in.gear = std::clamp(x["gear"].integer(1), 1, VOICES) - 1;
        for (int q = 0; q < KNOBS; ++q) put(AT_I + id * I_COUNT + q, x["p"][size_t(q)], insertUnset(in.type, q));
        for (int q = KNOBS; q < insertKnobs(in.type); ++q) in.rest[size_t(q)] = clampf(float(x["p"][size_t(q)].num(insertUnset(in.type, q))), 0, 127);
        put(AT_I + id * I_COUNT + KNOBS, x["mix"], 100);
    }
    for (const Json& x : j["ties"].items()) { const int at = place(x["from"].str("") + ">" + x["to"].str("")); if (at >= 0) put(at, x["amt"], 0); }
    // the inserts' lines. What has none goes on: a voice and its inserts to its place, the places and the feedback to the bank, the rest to OUT
    std::array<bool, SOURCES> sent {};
    std::array<std::vector<int>, PARTS> into;
    const auto there = [&](int part) { return part >= BANK || s.insert[size_t(part)].used; }; // (what feeds each insert)
    for (const Json& x : j["wires"].items()) {
        const int at = place(x["from"].str("") + ":" + x["to"].str("")); if (at < AT_WIRE) continue;
        const int from = (at - AT_WIRE) / SINKS, to = (at - AT_WIRE) % SINKS;
        if ((from > VOICES && !there(from - VOICES - 1)) || !there(to)) continue;
        put(at, x["amt"], 100); sent[size_t(from)] = true;
        if (from > VOICES && to < PARTS) into[size_t(to)].push_back(from - VOICES - 1);
    }
    for (int k = 0; k < SOURCES; ++k) { const int part = k - VOICES - 1; if (sent[size_t(k)] || (part >= 0 && !there(part))) continue; const int to = k < VOICES ? PLACE + k : part < 0 || part >= PLACE ? BANK : part < TRAY ? PLACE + s.insert[size_t(part)].gear : OUT; s.value[size_t(wireAt(k, to))] = 1; if (part >= 0 && to < PARTS) into[size_t(to)].push_back(part); }
    { // each insert after those that feed it; a line back into one already placed is the loop's delay
        std::array<int, PARTS> seen {}; int n = 0;
        struct Visit { const std::array<std::vector<int>, PARTS>& into; std::array<int, PARTS>& seen; Spec& s; int& n;
            void go(int k) { if (seen[size_t(k)]) return; seen[size_t(k)] = 1; for (int q : into[size_t(k)]) go(q); s.rank[size_t(k)] = n; s.order[size_t(n++)] = k; } } visit { into, seen, s, n };
        for (int k = 0; k < PARTS; ++k) visit.go(k);
    }
    for (const Json& x : j["routes"].items()) {
        const int lfo = x["lfo"].integer();
        const double amount = x["amt"].num();
        if (lfo < 1 || lfo > LFOS || !std::isfinite(amount) || s.routes.size() >= 512) continue;
        const int to = place(x["to"].str(""));
        if (to >= 0) s.routes.push_back({lfo - 1, to, float(std::clamp(amount, -100., 100.)) / 100});
    }
    if (s.value[AT_FOLLOWER] > 0 || s.value[AT_BAR] != .5f) s.movement = true;
    for (const Route& r : s.routes) if ((r.to == AT_FOLLOWER || r.to == AT_BAR) && r.amt != 0) s.movement = true;
    return out;
}
} // namespace
std::shared_ptr<const Spec> read(const std::string& text) {
    bool ok = false; const Json j = Json::parse(text, &ok); auto s = readOne(ok ? j : Json::object());
    const Json& m = j["travel"];
    if (ok && m.isObject() && m["from"].isObject()) {
        s->from = readOne(m["from"]); s->secs = clampf(float(m["secs"].num(60)), 0.05f, 14400); s->at = clampf(float(m["at"].num(0)), 0, 1); s->hold = m["hold"].num(0) != 0;
        const std::string to = m["to"].str("A"); s->move = 1 + (m["n"].integer(0) & 0xffffff) * 8 + (to.empty() ? 0 : to[0] & 7);
    }
    return s;
}

std::shared_ptr<const Spec> resolve(const Spec& was, const std::function<const WaveSet*(const std::string&)>& find) {
    auto s = std::make_shared<Spec>(was); s->serial = ++serials;
    if (was.from) { Spec from = *was.from; from.rom = was.rom; s->from = resolve(from, find); }
    for (int k = 0; k < VOICES; ++k) s->set[size_t(k)] = find(s->cube[size_t(k)]);
    for (Lfo& l : s->lfo) l.set = l.shape == LFO_CUBE ? find(l.table) : nullptr;
    return s;
}
std::shared_ptr<const Spec> resolve(const Spec& was, const TableRom* rom) {
    if (rom == nullptr || rom->sets.empty()) rom = builtinTableRom().get(); // (kept for good)
    Spec s = was; s.rom = rom;
    return resolve(s, [rom](const std::string& name) { const WaveSet* w = rom->find(name); if (w == nullptr) w = &rom->sets[0]; w->ensure(); return w; });
}

// ---------------------------------------------------------------------------- the sound
namespace {
constexpr int ROUTES = 1024, N_PITCH = COUNT, N_TIME = N_PITCH + VOICES, N_TICK = N_TIME + 1, N_WAY = N_TICK + 1, N = N_WAY + ROUTES; // (every number that moves: the controls, the voices' pitches, the delay's time, the pulse's rate, the LFOs' lines)
// what of a state has no middle, and what follows from it: the memory for it is here, for the audio thread
struct Form {
    std::array<bool, VOICES> orbit {}, back {}, still {}; int render = PLACE_PHONES; std::array<int, VOICES> holes {};
    std::array<const WaveSet*, VOICES> set {}; std::array<int, MODULES> kind {};
    struct Lfo {
        int shape = 0, div = 0;
        const WaveSet* set = nullptr;
        Gear gear;
        bool operator==(const Lfo& o) const { return shape == o.shape && div == o.div && set == o.set && gear == o.gear; }
    };
    std::array<Lfo, LFOS> lfo;
    bool movement = false;
    std::array<Insert, INSERTS> insert; float step[INSERTS][KNOBS] = {}; std::array<int, PARTS> order {}, rank {};
    double tuning[MOST_RATIOS] = {}; int many = 1; bool ratioMoved = false; const TableRom* rom = nullptr;
    void take(const Spec& s) {
        orbit = s.orbit; back = s.back; still = s.still; holes = s.holes; render = s.render; set = s.set; kind = s.kind; insert = s.insert; order = s.order; rank = s.rank; rom = s.rom;
        movement = s.movement;
        for (int k = 0; k < LFOS; ++k) {
            const auto& l = s.lfo[size_t(k)];
            lfo[size_t(k)] = { l.shape, l.div, l.set, l.gear };
        }
        for (int k = 0; k < INSERTS; ++k) for (int q = 0; q < KNOBS; ++q) step[k][q] = insert[size_t(k)].used && (insert[size_t(k)].steps >> q & 1) ? s.value[size_t(AT_I + k * I_COUNT + q)] : 0;
        many = std::clamp(int(s.tuning.size()), 1, MOST_RATIOS); for (int k = 0; k < many; ++k) tuning[k] = s.tuning[size_t(k)];
        ratioMoved = false; for (const Route& r : s.routes) ratioMoved = ratioMoved || (r.to < AT_F && r.to % V_COUNT == V_RATIO);
    }
    bool sameInsert(const Form& o, int k) const { const Insert &a = insert[size_t(k)], &b = o.insert[size_t(k)]; if (!a.used && !b.used) return true; return a.used == b.used && a.type == b.type && a.mode == b.mode && a.on == b.on && a.rest == b.rest && std::equal(step[k], step[k] + KNOBS, o.step[k]); }
    bool sameLines(const Form& o) const { if (order != o.order) return false; for (int k = 0; k < INSERTS; ++k) if (!sameInsert(o, k)) return false; return true; }
    bool same(const Form& o) const {
        for (int k = 0; k < VOICES; ++k) if (orbit[size_t(k)] != o.orbit[size_t(k)] || (orbit[size_t(k)] && render != o.render)) return false; // (which way it goes, and how many holes, change where they are)
        if (set != o.set || kind != o.kind || !(lfo == o.lfo) || !sameLines(o)) return false;
        return !(ratioMoved || o.ratioMoved) || (many == o.many && std::equal(tuning, tuning + many, o.tuning));
    }
};
// ---- one of the instrument, up to what reaches OUT. State has two, and most of the time one sounds
struct Side {
    double sr = 48000;
    uint64_t clock = 0;     // samples
    int left = 0;           // of this control block
    bool begun = false; int dirty = 0; // (dirty: what it still has to forget before it sounds again, a piece at a time)
    float amp = 0; Form form;
    int64_t tick = 0; bool struck = false; float open[VOICES] = {}, goal[VOICES] = {}; bool rising[VOICES] = {}; // (the pulse: State's tick, and each voice's damper)
    // A parabolic peg, height h at t = rise. The return spring pulls with
    // constant force. A face curving away faster than that acceleration
    // loses contact. At contact take its tangent, in flight solve exactly.
    struct Damper {
        double height = 0, speed = 0, age = 0, rise = 1, h = 0;
        float advance(double dt, double mass, double peg, double width) {
            if (peg > 0) {
                age = 0; rise = width; h = peg;
                if (height == 0) speed = 2 * h / rise;
            }
            const double a = 500 / std::max(.001, mass);
            height += (speed - .5 * a * dt) * dt;
            speed -= a * dt;
            if (height <= 0) height = speed = 0;
            if (h > 0) {
                age += dt;
                const double u = age / rise, face = h * u * (2 - u);
                if (u >= 2) h = 0;
                else if (height <= face) { height = face; speed = 2 * h * (1 - u) / rise; }
            }
            return unit01(float(height));
        }
    };
    std::array<Damper, VOICES> dampers {};
    double toothSeconds = 0;
    // One critically damped mounting, driven only by the independent lifts.
    // Feed its displacement to the gains, never back into its own force.
    struct Bar {
        double lift = 0, speed = 0;
        float offset = 0;
    } bar;
    float opening(int k) const { return bar.offset == 0 ? open[k] : unit01(open[k] + bar.offset); }
    void mounting(double dt) {
        double load = 0;
        int engaged = 0;
        for (int k = 0; k < VOICES; ++k) {
            const double down = val[AT_V + k * V_COUNT + V_SHUT] * val[AT_HEARD + k];
            if (down > 0) ++engaged;
            load += open[k] * down;
        }
        if (engaged < 2) {
            // Let the spring return the bar before putting it to rest.
            if (bar.lift < 1e-8 && std::fabs(bar.speed) < 1e-8) { bar = {}; return; }
            load = 0;
        }
        // Exact step with the load held for this control interval. About
        // half a second to settle, up to a quarter of the travel in either direction.
        constexpr double omega = 12;
        const double target = std::min(1., load), d = bar.lift - target;
        const double b = bar.speed + omega * d, decay = s88m::exp(-omega * dt);
        bar.lift = target + (d + b * dt) * decay;
        bar.speed = (bar.speed - omega * b * dt) * decay;
        bar.offset = float(.25 * bar.lift * (2 * val[AT_BAR] - 1));
        for (int k = 0; k < VOICES; ++k)
            gain1[k] = val[AT_HEARD + k] * (1 - val[AT_V + k * V_COUNT + V_SHUT] * (1 - opening(k)));
    }
    void rest() {
        bar = {};
        dampers = {};
        for (int k = 0; k < VOICES; ++k) { open[k] = goal[k] = 0; rising[k] = false; }
    }
    double pitchAt[VOICES] = {}; // each voice's, over the root, as the state has it
    struct Way { int lfo, to; float amt; }; Way way[ROUTES]; int ways = 0;
    std::array<float, COUNT> base {}, val {}, was {};   // glided; with the LFOs; the block before's
    std::array<double, LFOS> turn {};                   // cycles since it began
    // Keep the phase at the last tooth position when re-gearing a running LFO.
    double lastTeeth = 0;
    std::array<double, LFOS> cyclesPerTooth {}, phaseOffset {};
    float lfoOut[LFOS][VOICES] = {};
    float peakNode[NODES] = {}, peakIns[INSERTS] = {}, peakBand[BANDS] = {}; bool looked = false; // (looked: somebody watches its bands)

    struct Tap { const float* t; int n, frame, lev; float a, b; };
    struct Voice {
        double ph = 0, pitch = 0; // (pitch: what an LFO's steps and FINE add, in octaves, smoothed. The rest is smooth as it comes)
        double inc = 0, inc1 = 0;
        const WaveSet* set = nullptr; float at[3] = {}; int lev = 0;
        Tap tap[16]; int taps = 0;
        float fade = 0, fade1 = 0, pm = 0, brown = 0, p0 = 0, p1 = 0, p2 = 0, lastP = 0, lastW = 0; uint32_t rs = 1; int ratio = -1;
    } voice[VOICES];
    struct Module {
        int kind = -1; float fade = 0, fade1 = 0;
        std::vector<float> line; int w = 0; float len = 0, len1 = 0;
        float dc = 0, lp = 0, lpK = 1, env = 0, gain = 1, envK = 0, fold = 1; double ph = 0, inc = 0;
        float g = 0, ic1 = 0, ic2 = 0;
        float ap[2][4][4] = {}, apLag = 0; // (the shifter's two rows of all-passes)
    } mod[MODULES];
    // a voice's way round the head. at, at1: where it is as this control block begins and ends, in metres (right, ahead, up)
    struct Orbit { double turns = 0; float wait = 0, near[2] = { 1, 1 }, size = 0, e = 0, ux = 0, uy = 1, tilt = 0, far = 0, wet = 0, wet1 = 0; float at[3] = {}, at1[3] = {}; bool on = false; int render = PLACE_PHONES; Spatial ear; } orbit[VOICES];
    float bendNow = 1;
    float out[NODES] = {};
    float gain[NODES] = {}, gain1[NODES] = {}, panL[NODES] = {}, panR[NODES] = {}, panL1[NODES] = {}, panR1[NODES] = {}, noise[VOICES] = {}, noise1[VOICES] = {}, tint[VOICES][5] = {}; // (how much of each colour)
    struct Tie { int from, to; float a, b; }; Tie tie[NODES * NODES]; int ties = 0;
    // inserts
    std::atomic<InsertProc*> ins[INSERTS] {};
    std::bitset<INS_COUNT> given[INSERTS]; // (the message thread's: each effect its memory was made for)
    InsertSlot slot[INSERTS];
    float live[INSERTS] = {};  // 0..1: in the design now, glided, so one taken away fades
    float buf[SOURCES][2][BLOCK] = {}, hist[PARTS][2][2 * LAG] = {}, sum[2][BLOCK] = {}, mix[2][BLOCK] = {};
    struct Band { float a1 = 0, a2 = 0, a3 = 0, k = 1, ic[2][2] = {}; } band[FILTERS];
    float env0 = 0, env1 = 0;
    ~Side() { for (auto& p : ins) delete p.exchange(nullptr); }
    void prepare(double rate) {
        sr = rate;
        for (auto& o : orbit) o.ear.prepare(sr);
        for (auto& m : mod) m.line.assign(size_t(sr * 1.6) + 8, 0.f);
        for (int k = 0; k < VOICES; ++k) voice[k].rs = hash32(0xD20Eu, uint32_t(k)) | 1u;
        for (int k = 0; k < FILTERS; ++k) { const double g = s88m::tan(TAU / 2 * std::min(double(FILTER_HZ[k]) / sr, 0.45)), q = 0.3125; band[k].k = float(q); band[k].a1 = float(1 / (1 + g * (g + q))); band[k].a2 = float(g * band[k].a1); band[k].a3 = float(g * band[k].a2); }
    }
    void empty() { // everything it was sounding, let go
        for (auto& m : mod) { std::fill(m.line.begin(), m.line.end(), 0.f); m.dc = m.lp = m.env = m.ic1 = m.ic2 = m.apLag = 0; m.gain = 1; std::memset(m.ap, 0, sizeof m.ap); }
        for (auto& o : orbit) o.ear.reset();
        std::memset(out, 0, sizeof out); std::memset(hist, 0, sizeof hist);
        for (auto& v : voice) v.pm = v.brown = v.p0 = v.p1 = v.p2 = v.lastP = v.lastW = 0;
        for (auto& b : band) std::memset(b.ic, 0, sizeof b.ic);
        for (auto& p : ins) if (InsertProc* q = p.load(std::memory_order_acquire)) q->reset();
        dirty = 0;
    }
    void clean() { // one piece of it: called once a block until it is done
        if (dirty > INSERTS + 1) { auto& l = mod[dirty - INSERTS - 2].line; std::fill(l.begin(), l.end(), 0.f); }
        else if (dirty > 1) { if (InsertProc* q = ins[dirty - 2].load(std::memory_order_acquire)) q->reset(); }
        else if (dirty == 1) { for (auto& m : mod) { m.dc = m.lp = m.env = m.ic1 = m.ic2 = m.apLag = 0; m.gain = 1; m.kind = -1; m.fade = m.fade1 = 0; std::memset(m.ap, 0, sizeof m.ap); } std::memset(out, 0, sizeof out); std::memset(hist, 0, sizeof hist); std::memset(live, 0, sizeof live); std::memset(peakIns, 0, sizeof peakIns); for (auto& b : band) std::memset(b.ic, 0, sizeof b.ic); }
        if (dirty > 0) --dirty;
    }
    void soil() { dirty = INSERTS + 1 + MODULES; }
    void follow(const Side& o) { // the other's place in every cycle: what the two have alike is one sound, not two
        lastTeeth = o.lastTeeth; cyclesPerTooth = o.cyclesPerTooth; phaseOffset = o.phaseOffset;
        bar = o.bar; dampers = o.dampers;
        clock = o.clock; begun = true; amp = o.amp; env0 = o.env0; env1 = o.env1; base = o.base; val = o.val; was = o.was; turn = o.turn; std::memcpy(lfoOut, o.lfoOut, sizeof lfoOut); bendNow = o.bendNow; feedWas = o.feedWas;
        for (int k = 0; k < VOICES; ++k) { voice[k] = o.voice[k]; voice[k].pm = 0; open[k] = o.open[k]; goal[k] = o.goal[k]; rising[k] = o.rising[k]; orbit[k] = o.orbit[k]; vol[k] = o.vol[k]; vol1[k] = o.vol1[k]; noise[k] = o.noise[k]; noise1[k] = o.noise1[k]; gain[k] = o.gain[k]; gain1[k] = o.gain1[k]; panL[k] = o.panL[k]; panR[k] = o.panR[k]; panL1[k] = o.panL1[k]; panR1[k] = o.panR1[k]; std::memcpy(tint[k], o.tint[k], sizeof tint[k]); }
    }

    static float chance(int k, int64_t cycle) { return float(hash32(0x1F0u + uint32_t(k), uint32_t(cycle & 0xffffffff), uint32_t(cycle >> 32)) >> 8) / float(1 << 23) - 1; }
    static float shape(const Form& s, int k, double at, const float* xyz) {
        const double cyc = std::floor(at); const float p = float(at - cyc); const int64_t c = int64_t(cyc);
        const Form::Lfo& l = s.lfo[size_t(k)];
        switch (l.shape) {
        case 0: return float(s88m::sin(TAU * double(p)));
        case 1: return p < 0.5f ? 4 * p - 1 : 3 - 4 * p;
        case 2: return 2 * p - 1;
        case 3: return 1 - 2 * p;
        case 4: return p < 0.5f ? 1.f : -1.f;
        case 5: return p < 51.f / 256 ? 1.f : -1.f;
        case LFO_SH: return chance(k, c);
        case LFO_SMOOTH: { const float a = chance(k, c - 1), b = chance(k, c); return a + (b - a) * p * p * (3 - 2 * p); }
        case 8: { static const float st[8] = { -1, 0.33f, -0.33f, 1, 0, -0.66f, 0.66f, -0.2f }; return st[std::min(7, int(p * 8))]; }
        case 9: return std::fabs(float(s88m::sin(TAU / 2 * double(p)))) * 2 - 1;
        case 10: return float((s88m::exp(double(p) * 4) - 1) / (s88m::exp(4.0) - 1)) * 2 - 1;
        case LFO_GLIDESH: { const float a = chance(k, c - 1), b = chance(k, c); return p < 0.4f ? a + (b - a) * (p / 0.4f) : b; }
        case LFO_CUBE: {
            const WaveSet* w = l.set; if (w == nullptr || !w->raw || w->frames < 1) return 0;
            float pt[3]; for (int a = 0; a < 3; ++a) pt[a] = xyz[a] * float(std::max(1, w->dims[a]) - 1);
            Corners q; cornersOf(*w, pt, q);
            const float x = p * 256; const int i = int(x) & 255; const float f = x - std::floor(x); const float* R = w->raw->data(); float y = 0;
            for (int n = 0; n < q.n; ++n) { const float* fr = R + size_t(q.frame[n]) * 256; const float d = fr[(i + 1) & 255] - fr[i]; y += (std::fabs(d) > 0.25f ? fr[i] : fr[i] + d * f) * q.w[n]; }
            return clampf(y, -1, 1);
        }
        default: return float(s88m::sin(TAU * double(p)));
        }
    }

    // ---- once a control block: the LFOs, every control, and what each part works out from its own
    void control(const Clock& clk, const float* host, double root, double teeth, bool relocated) { // (its base and its ways are State's)
        const Form& s = form;
        const float dt = float(BLOCK / sr); was = val;
        // the LFOs, at the rates and depths the block before left them: an LFO may move another, or itself
        for (int k = 0; k < LFOS; ++k) {
            const float* v = &(begun ? val : base)[size_t(AT_L + k * L_COUNT)];
            const auto& l = s.lfo[size_t(k)];
            const Gear& g = l.gear;
            if (g.wheel) {
                // Multiply before dividing so exact common turns stay on the boundary.
                const int period = s.holes[size_t(g.wheel - 1)] * g.under;
                const auto cycles = [&](double count) { return count * g.over / period; };
                const double ratio = cycles(1);
                if (relocated || !begun) phaseOffset[k] = 0;
                else if (ratio != cyclesPerTooth[k]) phaseOffset[k] = turn[k] - cycles(lastTeeth);
                cyclesPerTooth[k] = ratio;
                turn[k] = cycles(teeth) + phaseOffset[k];
            } else {
                cyclesPerTooth[k] = 0;
                const double rate = -48 + 175 * double(v[L_RATE]), hz = l.div ? clk.bpm / 60 / LFO_DIV_BEATS[l.div] : 0.02 * s88m::pow(2.0, rate / 127 * 12);
                turn[size_t(k)] += hz * double(dt);
            }
            for (int q = 0; q < VOICES; ++q) lfoOut[k][q] = shape(s, k, turn[size_t(k)] + double(v[L_PHASE]) + double(base[AT_SPREAD]) * q, v + L_X) * v[L_DEPTH];
        }
        lastTeeth = teeth;
        val = base;
        for (int i = 0; i < ways; ++i) { const Way& r = way[i]; val[size_t(r.to)] += lfoOut[r.lfo][r.to < AT_F ? r.to / V_COUNT : r.to >= AT_TIE && r.to < AT_WIRE ? ((r.to - AT_TIE) / NODES) % VOICES : 0] * r.amt; }
        // the slot's own knobs, for the song's lanes: 50 leaves things as they are
        const float turnBy[8] = { (host[0] - 50) / 100, (host[1] - 50) / 100, (host[2] - 50) / 100, (host[3] - 50) / 100, (host[4] - 50) / 100, (host[5] - 50) / 100, (host[6] - 50) / 100, (host[7] - 50) / 100 };
        for (int k = 0; k < VOICES; ++k) { for (int a = 0; a < 3; ++a) val[size_t(AT_V + k * V_COUNT + V_X + a)] += turnBy[a]; val[size_t(AT_V + k * V_COUNT + V_FINE)] += turnBy[7]; }
        val[size_t(AT_O + O_FEED)] += turnBy[3]; val[size_t(AT_O + O_DRIVE)] += turnBy[4]; val[size_t(AT_O + O_SPACE)] += turnBy[5]; val[size_t(AT_O + O_LEVEL)] += turnBy[6];
        for (int k = 0; k < VOICES; ++k) for (int q : { V_TURN, V_START }) { float& x = val[size_t(AT_V + k * V_COUNT + q)]; if (x < 0 || x > 1) x -= std::floor(x); } // (round and round)
        for (int k = 0; k < LFOS; ++k) { float& x = val[size_t(AT_L + k * L_COUNT + L_PHASE)]; if (x < 0 || x > 1) x -= std::floor(x); }
        for (float& x : val) x = unit01(x);
        if (!begun) was = val;

        if (val[AT_FOLLOWER] == 0 && was[AT_FOLLOWER] > 0) dampers = {};
        const float feed = val[size_t(AT_O + O_FEED)] * 1.25f; // (80, where it rests, is the lines as they are drawn)
        for (int k = 0; k < VOICES; ++k) voiceControl(s, k, root, dt, feed);
        if (val[AT_BAR] != .5f) mounting(BLOCK / sr);
        else if (bar.offset != 0) bar = {};
        for (int k = 0; k < MODULES; ++k) moduleControl(s, k, root, dt);
        ties = 0; if (!begun) feedWas = feed;
        for (int a = 0; a < NODES; ++a) for (int b = 0; b < NODES; ++b) {
            const size_t i = size_t(tieAt(a, b)); const float x = was[i] * feedWas, y = val[i] * feed;
            if (x > 1e-5f || y > 1e-5f) tie[ties++] = { a, b, x * 1.1f, y * 1.1f };
        }
        for (int k = 0; k < VOICES; ++k) orbitControl(s, k, dt);
        feedWas = feed; begun = true;
    }
    float feedWas = 0;

    // where a voice is after `m` of a turn on an ellipse with the head at a focus: Kepler's equation, m = E - e sin E
    static double sweep(double m, double e) { m -= std::floor(m + 0.5); m *= TAU; double E = e > 0.8 ? (m < 0 ? -TAU / 2 : TAU / 2) : m; for (int i = 0; i < 7; ++i) E -= (E - e * s88m::sin(E) - m) / (1 - e * s88m::cos(E)); return E; }
    void orbitControl(const Form& s, int k, float dt) {
        Orbit& o = orbit[k]; const float* p = &val[size_t(AT_V + k * V_COUNT)]; const float* g = &val[size_t(AT_O)];
        const double secs = 0.5 * s88m::pow(600.0, double(p[V_PERIOD])), fast = s88m::pow(2.0, (double(g[O_SPEED]) - 0.5) * 8);
        if (!s.still[size_t(k)]) o.turns += double(dt) / secs * fast * (s.back[size_t(k)] ? -1 : 1); o.turns -= std::floor(o.turns);
        // on or off, and headphones or speakers: faded, never cut
        o.wet = o.wet1; const bool in = s.orbit[size_t(k)];
        if (o.wet1 <= 0) { o.render = s.render; if (!in) o.on = false; }
        if (in && !o.on) { o.on = true; o.ear.reset(); o.wait = 0; }
        o.wait += dt; const bool want = in && o.render == s.render && (!begun || o.wait > 0.01f + 12.f / 343 * bendNow); // (its sound has come as far as the ears)
        o.wet1 = begun ? std::clamp(o.wet1 + (want ? 0.04f : -0.04f), 0.f, 1.f) : want ? 1.f : 0.f; if (!begun) o.wet = o.wet1;
        // its shape, a third of a second behind the hand
        const float ease = begun && o.on ? 1 - s88m::exp(-dt / 0.3f) : 1, bearing = p[V_TURN] * float(TAU);
        o.size += (0.5f * s88m::pow(12.f, p[V_SIZE]) - o.size) * ease; o.e += (p[V_STRETCH] * 0.95f - o.e) * ease; o.tilt += ((p[V_TILT] - 0.5f) * float(TAU / 2) - o.tilt) * ease;
        o.ux += (s88m::sin(bearing) - o.ux) * ease; o.uy += (s88m::cos(bearing) - o.uy) * ease;
        const float n = std::sqrt(o.ux * o.ux + o.uy * o.uy), ux = n > 1e-4f ? o.ux / n : 0, uy = n > 1e-4f ? o.uy / n : 1; // (the way to its far end)
        const double E = sweep(o.turns + double(p[V_START]), o.e);
        const float ahead = o.size * (o.e - float(s88m::cos(E))), side = o.size * std::sqrt(1 - o.e * o.e) * float(s88m::sin(E)), flat = side * s88m::cos(o.tilt);
        const float now3[3] = { ahead * ux - flat * uy, ahead * uy + flat * ux, side * s88m::sin(o.tilt) };
        for (int a = 0; a < 3; ++a) { o.at[a] = begun && o.on && o.wait > 1.5f * dt ? o.at1[a] : now3[a]; o.at1[a] = now3[a]; }
        if (k == 0) bendNow = g[O_DOPPLER] * 3;
    }
    // a voice, as its own inserts left it (in sum), put where it is: its level and pan, or its way round the head
    void place(int k, int at0, int n) {
        {
            float alone[BLOCK];
            for (int j = 0; j < n; ++j) { const float u = float(at0 + j + 1) * (1.f / BLOCK); alone[j] = 0.5f * (sum[0][j] + sum[1][j]) * (vol[k] + (vol1[k] - vol[k]) * u); sum[0][j] *= panL[k] + (panL1[k] - panL[k]) * u; sum[1][j] *= panR[k] + (panR1[k] - panR[k]) * u; }
            Orbit& o = orbit[k]; if (!o.on) return;
            for (int i = 0; i < n;) {
                const int at = at0 + i, m = std::min(16 - (at & 15), n - i); const float u = float(at + m) * (1.f / BLOCK); float q[3], L[16], R[16];
                for (int a = 0; a < 3; ++a) q[a] = o.at[a] + (o.at1[a] - o.at[a]) * u;
                const float flat = std::sqrt(q[0] * q[0] + q[1] * q[1]), want = std::clamp(std::sqrt(flat * flat + q[2] * q[2]), 0.2f, 12.f), step = float(120 * m / sr); // (never nearer than the head, and never faster than sound)
                o.far = o.ear.fresh ? want : o.far + std::clamp(want - o.far, -step, step);
                for (int j = 0; j < m; ++j) L[j] = R[j] = alone[i + j];
                o.ear.process(o.render, s88m::atan2(q[0], q[1]) * float(360 / TAU), s88m::atan2(q[2], flat) * float(360 / TAU), o.far, true, true, L, R, m, bendNow);
                // close by, the nearer ear hears it louder at every pitch, the lowest too: each ear at its own distance
                float side[2] = { 1, 1 }; if (o.render == PLACE_PHONES) for (int e = 0; e < 2; ++e) { const float x = q[0] + (e ? -1.f : 1.f) * float(Spatial::HEAD); side[e] = want / std::max(0.08f, std::sqrt(x * x + q[1] * q[1] + q[2] * q[2])); side[e] = std::min(side[e], 2.f); }
                for (int j = 0; j < m; ++j) { const float f = float(j + 1) / float(m); L[j] *= o.near[0] + (side[0] - o.near[0]) * f; R[j] *= o.near[1] + (side[1] - o.near[1]) * f; }
                o.near[0] = side[0]; o.near[1] = side[1];
                for (int j = 0; j < m; ++j) { const float w = o.wet + (o.wet1 - o.wet) * float(at + j + 1) * (1.f / BLOCK); sum[0][i + j] += (L[j] * 0.8f - sum[0][i + j]) * w; sum[1][i + j] += (R[j] * 0.8f - sum[1][i + j]) * w; }
                i += m;
            }
        }
    }
    float vol[VOICES] = {}, vol1[VOICES] = {}; // (each voice's level)

    void voiceControl(const Form& s, int k, double root, float dt, float feed) {
        Voice& v = voice[k]; const float* p = &val[size_t(AT_V + k * V_COUNT)]; const float* q = &was[size_t(AT_V + k * V_COUNT)];
        const int many = s.many, r0 = std::clamp(int(std::lround(base[size_t(AT_V + k * V_COUNT + V_RATIO)] * float(many - 1))), 0, many - 1); const float at = p[V_RATIO] * float(many - 1); int r = std::min(v.ratio, many - 1);
        if (r < 0 || std::fabs(at - float(r)) > 0.6f) r = std::clamp(int(std::lround(at)), 0, many - 1); // (it steps: a little past the middle, so it does not flutter there)
        v.ratio = r;
        const double glides = pitchAt[k] + s88m::log2(root / 440), want = s.tuning[r] - s.tuning[r0] + (double(p[V_FINE]) * 100 - 50) / 1200;
        if (!begun || amp < 1e-4f) v.pitch = want; else v.pitch += (want - v.pitch) * (1 - s88m::exp(-double(dt) / 0.07));
        const double inc = std::min(0.45, 440 * s88m::pow(2.0, v.pitch + glides) / sr);
        v.inc = begun ? v.inc1 : inc; v.inc1 = inc;
        // the wave: the frames about the place it stood and about the place it stands now, one set faded into the other
        const WaveSet* set = s.set[size_t(k)];
        v.fade = v.fade1;
        if (v.set != set) { if (v.fade1 > 0.01f && v.set != nullptr && s.rom == rom) v.fade1 = std::max(0.f, v.fade1 - 0.25f); else { v.set = set; v.fade = v.fade1 = 0; } }
        else v.fade1 = std::min(1.f, v.fade1 + 0.1f);
        v.taps = 0;
        if (v.set == nullptr || !v.set->ready()) return;
        const WaveSet& w = *v.set;
        float in = 0; for (int a = 0; a < NODES; ++a) in += val[size_t(tieAt(a, k))]; // (what the feedback adds to its brightness, off its table's top)
        const int lev = w.levelFor(inc * double(1 + 2.5f * std::min(1.f, in * feed)));
        float here[3], old[3];
        for (int a = 0; a < 3; ++a) { const float m = float(std::max(1, w.dims[a]) - 1); here[a] = p[V_X + a] * m; old[a] = q[V_X + a] * m; }
        Corners A, B; cornersOf(w, old, A); cornersOf(w, here, B);
        const int levA = std::clamp(v.lev, 0, w.nlev - 1);
        auto tap = [&](int frame, int lv, float a, float b) {
            for (int i = 0; i < v.taps; ++i) if (v.tap[i].frame == frame && v.tap[i].lev == lv) { v.tap[i].a += a; v.tap[i].b += b; return; }
            const int st = w.stored(frame, lv); v.tap[v.taps++] = { w.level(frame, st), w.size(st), frame, lv, a, b };
        };
        for (int i = 0; i < A.n; ++i) tap(A.frame[i], levA, A.w[i], 0);
        for (int i = 0; i < B.n; ++i) tap(B.frame[i], lev, 0, B.w[i]);
        v.lev = lev;
        const float peg = struck ? val[size_t(AT_PEG + k * HOLES + int(tick % s.holes[size_t(k)]))] : 0;
        if (val[AT_FOLLOWER] > 0) {
            // Soft widens the face. Fall can keep the voice open after the damper lands.
            const double rise = std::clamp(toothSeconds * (.05 + .25 * val[AT_U + 1]), .018, .32);
            const float lift = dampers[size_t(k)].advance(BLOCK / sr, val[AT_FOLLOWER], peg, rise);
            open[k] = std::max(lift, open[k] * s88m::exp(-dt / (0.02f * s88m::pow(300.f, p[V_FALL]))));
            rising[k] = false;
        } else {
            if (peg > 0.01f) { goal[k] = peg; rising[k] = peg > open[k]; }
            if (rising[k]) { open[k] += (goal[k] * 1.1f - open[k]) * (1 - s88m::exp(-dt / (0.001f * s88m::pow(300.f, val[AT_U + 1])))); if (open[k] >= goal[k]) { open[k] = goal[k]; rising[k] = false; } }
            else open[k] *= s88m::exp(-dt / (0.02f * s88m::pow(300.f, p[V_FALL])));
        }
        gain[k] = gain1[k]; gain1[k] = val[size_t(AT_HEARD + k)] * (1 - p[V_SHUT] * (1 - open[k]));
        const float lv = loud(p[V_LEVEL]), pan = p[V_PAN] * float(TAU / 4);
        panL[k] = panL1[k]; panR[k] = panR1[k]; panL1[k] = lv * s88m::cos(pan); panR1[k] = lv * s88m::sin(pan); vol[k] = vol1[k]; vol1[k] = lv;
        noise[k] = noise1[k]; noise1[k] = p[V_NOISE] * p[V_NOISE] * 1.2f;
        { static const float EVEN[5] = { 0.22f / 0.0443f, 0.22f / 1.693f, 0.22f / 0.577f, 0.22f / 1.026f, 0.22f / 0.816f }; const float c = p[V_COLOR] * 4; const int i = std::min(3, int(c)); const float f = c - float(i); // (as loud as one another; between two, as much power)
          for (float& x : tint[k]) x = 0; tint[k][i] = std::sqrt(1 - f) * EVEN[i] * 2; tint[k][i + 1] = std::sqrt(f) * EVEN[i + 1] * 2; }
    }
    const TableRom* rom = nullptr;

    void moduleControl(const Form& s, int k, double root, float dt) {
        Module& m = mod[k]; const float* p = &val[size_t(AT_F + k * F_COUNT)]; const int n = VOICES + k;
        const int kind = s.kind[size_t(k)];
        m.fade = m.fade1;
        bool fresh = false;
        if (m.kind != kind) { if (m.fade1 > 0.01f && m.kind >= 0) m.fade1 = std::max(0.f, m.fade1 - 0.25f); else { m.kind = kind; m.fade = m.fade1 = 0; fresh = true; std::fill(m.line.begin(), m.line.end(), 0.f); m.dc = m.lp = m.env = m.ic1 = m.ic2 = 0; } }
        else m.fade1 = std::min(1.f, m.fade1 + 0.1f);
        const double st = double(p[F_TUNE]) * 72 - 36, hz = std::min(sr * 0.4, root * s88m::pow(2.0, st / 12));
        const double tone = std::min(sr * 0.45, 200 * s88m::pow(2.0, 6.2 * double(p[F_TONE])));
        m.lpK = float(1 - s88m::exp(-TAU * tone / sr));
        float len = m.len1;
        const float most = float(m.line.size()) - 4;
        switch (m.kind) {
        case STRING: len = float(sr / hz) - (1 - m.lpK) / m.lpK - 1; break; // (the tone's own lateness and the line's sample come off, so its loop is in tune)
        case ECHO: len = float(sr * 0.03 * s88m::pow(50.0, 1 - double(p[F_TUNE]))); break;
        case HOWL: m.g = float(s88m::tan(TAU / 2 * std::min(0.45, hz / sr))); break;
        case FOLD: m.fold = float(s88m::pow(12.0, double(p[F_TUNE]))) * float(TAU / 4); break;
        case SHIFT: m.inc = (st < 0 ? -0.5 : 0.5) * (s88m::pow(2.0, std::fabs(st) / 5) - 1) / sr; break;
        case RING: m.inc = hz / sr; break;
        case BREATH: m.envK = float(1 - s88m::exp(-TAU * 0.1 * s88m::pow(100.0, double(p[F_TUNE])) / sr)); break;
        default: break;
        }
        len = clampf(len, 1, most);
        m.len = fresh ? len : m.len1; m.len1 = m.kind == ECHO ? m.len + (len - m.len) * 0.02f : len;
        gain[n] = m.fade; gain1[n] = m.fade1;
        const float lv = loud(p[F_LEVEL]) * 0.8f, pan = (0.5f + ((k & 1) ? 0.3f : -0.3f) * (1 - float(k / 2) * 0.2f)) * float(TAU / 4);
        panL[n] = panL1[n]; panR[n] = panR1[n]; panL1[n] = lv * s88m::cos(pan); panR1[n] = lv * s88m::sin(pan);
        (void)dt;
    }

    float moduleTick(Module& m, float x, float u) {
        m.dc += (x - m.dc) * 0.002f; x = bend(x - m.dc);
        float y = 0;
        switch (m.kind) {
        case STRING: case ECHO: {
            const int N_ = int(m.line.size()); m.line[size_t(m.w)] = x;
            const float d = m.len + (m.len1 - m.len) * u; const int i = int(d); const float f = d - float(i);
            int a = m.w - i; if (a < 0) a += N_; int b = a - 1; if (b < 0) b += N_;
            y = m.line[size_t(a)] + (m.line[size_t(b)] - m.line[size_t(a)]) * f; if (++m.w >= N_) m.w = 0; break;
        }
        case HOWL: { constexpr float k = 0.04f; const float a1 = 1 / (1 + m.g * (m.g + k)), v3 = x - m.ic2, v1 = a1 * (m.ic1 + m.g * v3), v2 = m.ic2 + m.g * v1; m.ic1 = 2 * v1 - m.ic1; m.ic2 = 2 * v2 - m.ic2; y = bend(v1 * k * 1.1f); break; }
        case FOLD: y = s88m::sin(x * m.fold); break;
        case SHIFT: { // one sideband: the signal and itself a quarter turn on, each with its half of a turning circle
            static const float A[2][4] = { { 0.6923878f, 0.9360654322959f, 0.9882295226860f, 0.9987488452737f }, { 0.4021921162426f, 0.8561710882420f, 0.9722909545651f, 0.9952884791278f } };
            float z[2] = { m.apLag, x }; m.apLag = x;
            for (int r = 0; r < 2; ++r) for (int i = 0; i < 4; ++i) { float* h = m.ap[r][i]; const float a = A[r][i] * A[r][i], o = a * (z[r] + h[3]) - h[1]; h[1] = h[0]; h[0] = z[r]; h[3] = h[2]; h[2] = o; z[r] = o; }
            m.ph += m.inc; m.ph -= std::floor(m.ph); const float t = float(m.ph * TAU); y = 0.9f * (z[0] * s88m::cos(t) + z[1] * s88m::sin(t)); break;
        }
        case RING: m.ph += m.inc; m.ph -= std::floor(m.ph); y = x * s88m::sin(float(m.ph * TAU)) * 1.2f; break;
        case BREATH: { m.env += (std::fabs(x) - m.env) * m.envK; const float want = m.env > 0.28f ? 0.f : 1.f; m.gain += (want - m.gain) * m.envK * 2; y = x * m.gain; break; } // (loud, it lets go; quiet, it opens: in a loop it surges)
        default: break;
        }
        m.lp += (y - m.lp) * m.lpK;
        return m.lp;
    }

    // ---- N samples, N <= left
    void run(int n, const Clock& clk, const FxCtx& c) { // into mix
        const Form& s = form;
        const int at0 = BLOCK - left; constexpr float per = 1.f / BLOCK;
        float peak[NODES] = {};
        for (int j = 0; j < n; ++j) {
            const float u = float(at0 + j + 1) * per, amp1 = env0 + (env1 - env0) * u;
            float in[NODES] = {};
            for (int i = 0; i < ties; ++i) in[tie[i].to] += out[tie[i].from] * (tie[i].a + (tie[i].b - tie[i].a) * u);
            const float hold = std::sqrt(amp1);
            float fl = 0, fr = 0;
            for (int k = 0; k < VOICES; ++k) {
                Voice& v = voice[k];
                const float push = bend(in[k]); const float pm = (push + v.pm) * 0.5f; v.pm = push; // (two samples' mean: a voice into itself does not buzz)
                v.ph += v.inc + (v.inc1 - v.inc) * double(u); v.ph -= std::floor(v.ph);
                double ph = v.ph + double(pm) * 0.5; ph -= std::floor(ph);
                float y = 0;
                for (int i = 0; i < v.taps; ++i) { const Tap& t = v.tap[i]; const float x = float(ph) * float(t.n); int q = int(x); const float f = x - float(q); q &= t.n - 1; y += (t.t[q] + (t.t[(q + 1) & (t.n - 1)] - t.t[q]) * f) * (t.a + (t.b - t.a) * u); }
                y *= v.fade + (v.fade1 - v.fade) * u;
                v.rs ^= v.rs << 13; v.rs ^= v.rs >> 17; v.rs ^= v.rs << 5; 
                const float hiss = noise[k] + (noise1[k] - noise[k]) * u;
                if (hiss > 1e-6f) { // brown, pink, white, blue, violet: each 3 dB an octave from the next
                    const float w = float(int32_t(v.rs)) * 4.6566e-10f; v.brown += (w - v.brown) * 0.012f;
                    v.p0 = 0.99765f * v.p0 + w * 0.099046f; v.p1 = 0.963f * v.p1 + w * 0.2965164f; v.p2 = 0.57f * v.p2 + w * 1.0526913f; const float p = v.p0 + v.p1 + v.p2 + w * 0.1848f; const float* t = tint[k];
                    y += hiss * (v.brown * t[0] + p * t[1] + w * t[2] + (p - v.lastP) * t[3] + (w - v.lastW) * t[4]); v.lastP = p; v.lastW = w;
                }
                y = y * amp1 * (gain[k] + (gain1[k] - gain[k]) * u);
                out[k] = y; peak[k] = std::max(peak[k], std::fabs(y));
                buf[k][0][j] = buf[k][1][j] = y; // (as it comes: it has its level and its place after its own inserts)
            }
            for (int k = 0; k < MODULES; ++k) {
                const int m = VOICES + k; const float y = moduleTick(mod[k], in[m] * hold, u) * (gain[m] + (gain1[m] - gain[m]) * u);
                out[m] = y; peak[m] = std::max(peak[m], std::fabs(y));
                fl += y * (panL[m] + (panL1[m] - panL[m]) * u); fr += y * (panR[m] + (panR1[m] - panR[m]) * u);
            }
            buf[VOICES][0][j] = fl * hold; buf[VOICES][1][j] = fr * hold;
        }
        parts(s, n, at0, clk, c);
        gather(s, OUT, n, at0); for (int ch = 0; ch < 2; ++ch) for (int j = 0; j < n; ++j) mix[ch][j] = clampf(sum[ch][j], -8, 8);
        if (!std::isfinite(mix[0][n - 1] + mix[1][n - 1])) { empty(); std::memset(mix, 0, sizeof mix); }
        for (int k = 0; k < NODES; ++k) peakNode[k] = std::max(peakNode[k] * 0.97f, peak[k]);
        clock += uint64_t(n); left -= n;
    }

    void gather(const Form& s, int sink, int n, int at0) { // what the lines bring to one insert, or to OUT, into sum
        std::memset(sum, 0, sizeof sum);
        for (int a = 0; a < SOURCES; ++a) {
            const size_t i = size_t(wireAt(a, sink)); const float g0 = loud(was[i]), g1 = loud(val[i]); if (g0 < 1e-6f && g1 < 1e-6f) continue;
            const int q = a - VOICES - 1; const bool late = q >= 0 && sink < PARTS && s.rank[size_t(q)] >= s.rank[size_t(sink)];
            for (int ch = 0; ch < 2; ++ch) for (int j = 0; j < n; ++j) {
                const float u = float(at0 + j + 1) * (1.f / BLOCK), x = late ? bend(hist[q][ch][(clock + uint64_t(j) + LAG) & (2 * LAG - 1)]) : buf[a][ch][j];
                sum[ch][j] += x * (g0 + (g1 - g0) * u);
            }
        }
    }
    void keep(int k, int n, float g) { for (int ch = 0; ch < 2; ++ch) for (int j = 0; j < n; ++j) { const float x = clampf(sum[ch][j], -4, 4) * g; buf[VOICES + 1 + k][ch][j] = x; hist[k][ch][(clock + uint64_t(j)) & (2 * LAG - 1)] = x; } }
    void parts(const Form& s, int n, int at0, const Clock& clk, const FxCtx& c) {
        for (int o = 0; o < PARTS; ++o) {
            const int k = s.order[size_t(o)], src = VOICES + 1 + k;
            if (k == BANK) { gather(s, k, n, at0); bands(n, at0); for (int ch = 0; ch < 2; ++ch) for (int j = 0; j < n; ++j) if (!std::isfinite(sum[ch][j])) { for (auto& b : band) std::memset(b.ic, 0, sizeof b.ic); std::memset(sum, 0, sizeof sum); } keep(k, n, 1); continue; }
            if (k >= PLACE) { gather(s, k, n, at0); place(k - PLACE, at0, n); keep(k, n, 1); continue; }
            const Insert& in = s.insert[size_t(k)]; InsertProc* fx = ins[k].load(std::memory_order_acquire);
            if (in.used) { slot[k].type = in.type; slot[k].mode = in.mode; slot[k].on = in.on; }
            live[k] = in.used ? 1.f : std::max(0.f, live[k] - float(n) / float(0.2 * sr));
            if (live[k] <= 0 || fx == nullptr) { if (peakIns[k] > 0) { std::memset(hist[k], 0, sizeof hist[k]); if (fx) fx->reset(); peakIns[k] = 0; } std::memset(buf[src], 0, sizeof buf[src]); continue; }
            gather(s, k, n, at0);
            for (int q = 0; q < KNOBS; ++q) slot[k].p[q] = val[size_t(AT_I + k * I_COUNT + q)] * 100;
            if(isLab(in.type)) {
                for(int q=KNOBS;q<insertKnobs(in.type);q++)
                    slot[k].p[q]=in.rest[size_t(q)];
            }
            slot[k].mix = val[size_t(AT_I + k * I_COUNT + KNOBS)] * 100;
            for (int ch = 0; ch < 2; ++ch) for (int j = 0; j < n; ++j) sum[ch][j] = clampf(sum[ch][j], -4, 4);
            if (slot[k].on) fx->process(slot[k], sum[0], sum[1], n, clk, hash32(0xD0Fu, uint32_t(k)), &c);
            float pk = 0; bool ok = true;
            for (int ch = 0; ch < 2; ++ch) for (int j = 0; j < n; ++j) { const float x = sum[ch][j]; ok = ok && std::isfinite(x); pk = std::max(pk, std::fabs(x)); }
            if (!ok) { fx->reset(); std::memset(sum, 0, sizeof sum); pk = 0; }
            keep(k, n, live[k]);
            peakIns[k] = std::max(peakIns[k] * 0.97f, std::max(pk, 1e-9f));
        }
    }
    void bands(int n, int at0) { if (looked) through<true>(n, at0); else through<false>(n, at0); }
    template <bool LOOK> void through(int n, int at0) {
        const float* v = &val[size_t(AT_O)]; const float* w = &was[size_t(AT_O)];
        for (int ch = 0; ch < 2; ++ch) {
            for (int j = 0; j < n; ++j) {
                const float u = float(at0 + j + 1) * (1.f / BLOCK), y = clampf(sum[ch][j], -8, 8);
                float one[LOOK ? BANDS : 1] = {}; float z = 0, open_[BANDS]; for (int b = 0; b < BANDS; ++b) open_[b] = loud(w[b] + (v[b] - w[b]) * u);
                for (int b = 0; b < FILTERS; ++b) { Band& B = band[b]; float* ic = B.ic[ch]; const float v3 = y - ic[1], v1 = B.a1 * ic[0] + B.a2 * v3, v2 = ic[1] + B.a2 * ic[0] + B.a3 * v3; ic[0] = 2 * v1 - ic[0]; ic[1] = 2 * v2 - ic[1]; const float q = v1 * B.k * open_[bandOf(b)]; z += q; if (LOOK) one[bandOf(b)] += q; }
                if (LOOK) for (int b = 0; b < BANDS; ++b) peakBand[b] = std::max(peakBand[b], std::fabs(one[b]));
                sum[ch][j] = z;
            }
        }
    }
};
} // namespace

struct Unit::State {
    double sr = 48000; int left = 0;
    bool begun = false, gate = false, asleep = true;
    double quiet = 0;       // samples of silence
    int note = 48;
    float amp = 0, env0 = 0, env1 = 0, peakOut = 0;
    double from = 0, to = 0, along = 1, noteNow = 0, noteRes = 0, noteWait = 0; // the note's glide, in octaves from A440: smooth at both ends; or a move's own (noteRes)
    std::atomic<Side*> made[2] {}; int at = 0; bool two = false;     // (at: the one that is to stay)
    Side& cur() { return *made[at].load(std::memory_order_acquire); }
    Side* other() { return made[1 - at].load(std::memory_order_acquire); }

    // ---- every number: where it is to be, and what is left of where it was. now = target + res * (what is left of the move) + slow
    // (what is left of a change by hand, let go over the weight). A line's amount goes by its loudness, an angle the short way round
    float target[N] = {}, next[N] = {}, res[N] = {}, slow[N] = {}, vel[N] = {}, now[N] = {}, kept[N] = {}, fromWas[COUNT] = {}; // (kept: what the side that is going has of its own)
    bool own[N] = {}; int wayLfo[ROUTES] = {}, wayTo[ROUTES] = {}, ways = 0; int16_t wayAt[LFOS][COUNT];
    uint32_t seen = 0; int moving = 0; double x = 1, e = 1, e0 = 0, secs = 60, startAt = 0; float weight = 0, glide = 20; bool hold = false;
    float w = 1, w0 = 0, wWas = 1; bool byMove = false, dropping = false; double wx = 1, wSecs = 1;
    Form form, fromForm, spare; bool hadOwn[N] = {}; int echoDiv = 0; const TableRom* rom = nullptr;
    float outs[O_COUNT] = {}, outs0[O_COUNT] = {}, mix[2][BLOCK] = {}, still[2][2] = {}; double timeBy = 0; // (still: the offset on its way out, let go under 2 Hz; again after the limit, which makes one of a lopsided wave)
    float pw[3] = {}, sumP[3] = {}, even = 1, even1 = 1; // the two sides' power, and the mix's: as they fade, it holds
    std::atomic<InsertProc*> hall { nullptr }; InsertSlot hallSlot;
    // the delay: a line a side, each side's feedback into the other. Its time slides, at no more than 3/4 of a second a second,
    // so what is in it bends in pitch and never jumps. In the loop: under 1 in gain, and bent under full scale
    struct Echo { std::vector<float> line[2]; int w = 0; double len = 0, len1 = 0, speed = 0; float back = 0, back1 = 0, lpK = 1, lpK1 = 1, lp[2] = {}, dc[2] = {}; } echo;


    State() { for (auto& r : wayAt) for (int16_t& q : r) q = -1; }
    ~State() { for (auto& p : made) delete p.exchange(nullptr); delete hall.exchange(nullptr); }
    void prepare(double rate) {
        sr = rate; auto* s = new Side(); s->prepare(sr); made[0].store(s, std::memory_order_release);
        for (auto& l : echo.line) l.assign(size_t(sr * ECHO_MOST) + 8, 0.f);
        hallSlot.type = INS_VERBLAB;
        hallSlot.p[0]=66; hallSlot.p[1]=85; hallSlot.p[3]=80;
        hallSlot.p[4]=18; hallSlot.p[5]=50; hallSlot.p[6]=40;
        hallSlot.p[8]=71; hallSlot.p[51]=90;
        auto* h = new InsertProc(); h->prepare(sr, true, true, true); h->provisionLib(INS_VERBLAB); h->provisionSteps(hallSlot); hall.store(h, std::memory_order_release);
    }
    void empty() {
        for (auto& p : made) if (Side* q = p.load(std::memory_order_acquire)) q->empty();
        for (auto& l : echo.line) std::fill(l.begin(), l.end(), 0.f);
        echo.lp[0] = echo.lp[1] = echo.dc[0] = echo.dc[1] = 0; std::memset(still, 0, sizeof still);
        if (InsertProc* q = hall.load(std::memory_order_acquire)) q->reset();
    }
    void begin() { // the next note starts as the state says
        tracking = false;
        empty(); amp = 0; begun = false; asleep = true; left = 0; two = false; moving = 0; x = e = 1; w = wWas = 1; dropping = false; seen = 0;
        for (auto& p : made) if (Side* q = p.load(std::memory_order_acquire)) { q->begun = false; for (double& t : q->turn) t = 0; }
    }

    static bool isWire(int i) { return i >= AT_WIRE && i < AT_HEARD; }
    static bool isRatio(int i) { return i < AT_F && i % V_COUNT == V_RATIO; }
    // the rhythm answers at once, whatever the weight: a peg is put in, not grown
    static bool prompt(int i) { return i == N_TICK || (i >= AT_PEG && i < COUNT) || (i < AT_F && i % V_COUNT >= V_SHUT); }
    static bool isAngle(int i) { return i < AT_F ? i % V_COUNT == V_TURN || i % V_COUNT == V_START : i >= AT_L && i < AT_O && (i - AT_L) % L_COUNT == L_PHASE; }
    static float gap(int i, float a, float b) { if (isWire(i)) return loud(unit01(a)) - loud(b); const float d = a - b; return isAngle(i) ? d - std::floor(d + 0.5f) : d; }
    static float with(int i, float t, float d) { return isWire(i) ? quieter(loud(t) + d) : t + d; }

    void aims(const Spec& s) { // into next: what S asks of every number
        std::copy(s.value.begin(), s.value.end(), next);
        for (int k = 0; k < VOICES; ++k) next[N_PITCH + k] = float(s.tuning[size_t(std::clamp(int(std::lround(s.value[size_t(AT_V + k * V_COUNT + V_RATIO)] * float(s.tuning.size() - 1))), 0, int(s.tuning.size()) - 1))]);
        next[N_TIME] = s.echoDiv ? inBeats(s.echoDiv) : s.value[AT_O + O_TIME]; next[N_TICK] = s.pulseDiv ? inTicks(s.pulseDiv) : s.value[AT_U];
        for (int i = 0; i < ways; ++i) next[N_WAY + i] = 0;
        for (const Route& r : s.routes) {
            int k = wayAt[r.lfo][r.to];
            if (k < 0) { for (k = 0; k < ways && wayLfo[k] >= 0;) ++k; if (k >= ROUTES) continue; if (k == ways) ++ways; wayAt[r.lfo][r.to] = int16_t(k); wayLfo[k] = r.lfo; wayTo[k] = r.to; const int i = N_WAY + k; target[i] = next[i] = res[i] = slow[i] = vel[i] = now[i] = kept[i] = 0; own[i] = false; }
            next[N_WAY + k] += r.amt;
        }
    }
    void owned(const Form& a, const Form& b) { // the numbers of what the two sides do not have alike
        std::fill(own, own + N, false);
        const auto mine = [&](int from_, int n) { std::fill(own + from_, own + from_ + n, true); };
        for (int k = 0; k < VOICES; ++k) { const int p = AT_V + k * V_COUNT; own[p + V_RATIO] = true; if (a.set[size_t(k)] != b.set[size_t(k)]) mine(p + V_X, 3); if (a.orbit[size_t(k)] != b.orbit[size_t(k)]) mine(p + V_SIZE, V_SHUT - V_SIZE); if (a.holes[size_t(k)] != b.holes[size_t(k)]) mine(AT_PEG + k * HOLES, HOLES); }
        for (int k = 0; k < MODULES; ++k) if (a.kind[size_t(k)] != b.kind[size_t(k)]) mine(AT_F + k * F_COUNT, F_LEVEL);
        for (int k = 0; k < LFOS; ++k) if (!(a.lfo[size_t(k)] == b.lfo[size_t(k)])) { mine(AT_L + k * L_COUNT + L_X, 3); own[AT_L + k * L_COUNT + L_RATE] = own[AT_L + k * L_COUNT + L_PHASE] = true; }
        for (int k = 0; k < INSERTS; ++k) if (!a.sameInsert(b, k)) mine(AT_I + k * I_COUNT, I_COUNT);
        if (!a.sameLines(b)) mine(AT_WIRE, AT_HEARD - AT_WIRE);
        for (int i = 0; i < ways; ++i) own[N_WAY + i] = wayLfo[i] >= 0 && own[wayTo[i]] && !isRatio(wayTo[i]);
    }
    void release() { if (!two) return; two = false; dropping = false; w = 1; if (Side* o = other()) o->soil(); std::fill(own, own + N, false); }
    void swap() { // the side that was going is the one that stays
        const double left_ = byMove || moving ? std::max(1e-3, 1 - e) : 1;
        for (int i = 0; i < N; ++i) if (own[i]) { const float was = kept[i]; kept[i] = now[i]; now[i] = was; slow[i] = vel[i] = 0; res[i] = float(gap(i, was, target[i]) / left_); }
        at = 1 - at; w = 1 - w; wWas = 1 - wWas; std::swap(pw[0], pw[1]);
    }
    // S as it now is. False: not yet (two are sounding and a third is wanted: the fainter goes first, in a second)
    bool apply(const Spec& s) {
        form.take(s); aims(s); weight = s.weight; glide = s.glide; hold = s.hold;
        if (rom != s.rom) { release(); rom = s.rom; cur().form = form; cur().rom = rom; if (Side* o = other()) o->rom = rom; } // (the sets it had are gone)
        if (!begun) {
            const Spec& a = s.from && s.at < 1 ? *s.from : s; if (&a != &s) { form.take(a); aims(a); }
            std::copy(next, next + N, target); std::copy(next, next + N, now); std::fill(res, res + N, 0.f); std::fill(slow, slow + N, 0.f); std::fill(vel, vel + N, 0.f);
            cur().form = form; two = false; w = wWas = 1; x = e = 1; moving = s.move; noteRes = 0; echoDiv = a.echoDiv; pulseDiv = a.pulseDiv; beat = 0; tick = -1;
            if (&a == &s) return true;
            moving = 0; startAt = s.at; noteRes = double(a.root - s.root) / 12; begun = true; const bool ok = apply(s); begun = false; return ok;
        }
        const bool keyed = s.from && s.move != moving, settle = !s.from && moving; bool alike = form.same(cur().form) && !(keyed && form.holes != cur().form.holes);
        if (!alike && two && form.same(other()->form)) { swap(); alike = true; }
        bool split = false;
        if (!alike && (keyed || settle || weight > 0) && other() != nullptr) {
            if (two) { dropping = true; return false; } if (other()->dirty) return false; split = true;
        }
        if (split) {
            Side& a = cur(); Side& b = *other(); b.form = form; b.rom = rom; b.follow(a); owned(a.form, b.form); std::copy(now, now + N, kept);
            at = 1 - at; two = true; dropping = false; w = wWas = 0; pw[0] = pw[2]; pw[1] = 0;
        } else cur().form = form;
        if (keyed) { x = startAt; startAt = 0; moving = s.move; noteWait = 0.5; }
        if (keyed || split || settle) { byMove = keyed || (split && moving && !settle && x < 1); e0 = byMove && !keyed ? e : 0; w0 = w; wx = 0; wSecs = std::max(0.5f, settle ? std::max(2.f, weight) : weight); }
        if (keyed) e = eased(x);
        secs = s.secs;
        if (settle) { moving = 0; const float l = float(1 - e); for (int i = 0; i < N; ++i) { slow[i] += res[i] * l; res[i] = 0; } from = to = noteNow; noteRes = 0; along = 0; x = e = 1; }
        for (int i = 0; i < N; ++i) {
            const float t = next[i];
            if (isRatio(i) || (split && own[i])) { target[i] = now[i] = t; res[i] = slow[i] = vel[i] = 0; }
            else if (keyed) { res[i] = gap(i, now[i], t); slow[i] = vel[i] = 0; target[i] = t; }
            else if (t != target[i]) { slow[i] = gap(i, now[i], t); res[i] = 0; target[i] = t; }
        }
        // a change made by hand to the state it comes from: the side that is going has it too
        if (s.from) { if (!keyed && two) for (int i = 0; i < COUNT; ++i) if (own[i] && s.from->value[size_t(i)] != fromWas[i]) kept[i] = s.from->value[size_t(i)]; std::copy(s.from->value.begin(), s.from->value.end(), fromWas); }
        echoDiv = s.echoDiv; pulseDiv = s.pulseDiv;
        if (two && !split) {
            if (s.from && !keyed) { spare.take(*s.from); if (!spare.same(fromForm) && other()->form.same(fromForm)) other()->form = spare; }
            std::copy(own, own + N, hadOwn); owned(other()->form, cur().form);
            for (int i = 0; i < N; ++i) if (own[i] && !hadOwn[i]) { kept[i] = s.from && i < COUNT ? s.from->value[size_t(i)] : now[i]; if (!isRatio(i)) res[i] = 0; }
        }
        if (s.from) fromForm.take(*s.from);
        return true;
    }
    float bpm = 120; int pulseDiv = 0; double beat = 0; int64_t tick = -1; // (beat: ticks since the note began)
    // The host may jump in the middle of our 64 samples. Start a new control interval
    // there. Between jumps count samples, so splitting a buffer cannot round a tooth away.
    double expected = 0, origin = 0, step = 0, beatOffset = 0;
    int syncedDiv = 0;
    bool refresh = false;
    uint64_t samples = 0;
    bool tracking = false, running = false, jump = false;
    void locate(const Clock& clk, int n) {
        // Match the transport's seek threshold. Smaller host corrections update
        // the clock reference without silencing the dampers or skipping strikes.
        const double error = std::fabs(clk.pos16 - expected);
        jump = !begun || (tracking && (running != clk.running || (clk.running && error > .05)));
        refresh = refresh || !tracking || error > 1e-7;
        if (jump) { left = 0; tick = -1; }
        expected = clk.pos16 + n * clk.inc16;
        running = clk.running;
        tracking = true;
    }
    double anchor = 0, tickRate = 0, toothSeconds = 0;
    uint64_t since = 0;
    void wheelClock(const Clock& clk, double fine) {
        if (jump || refresh || step != clk.inc16) {
            refresh = false;
            origin = std::isfinite(clk.pos16) ? std::clamp(clk.pos16, 0., 1e12) : 0;
            step = clk.inc16;
            samples = 0;
        }
        const double position = std::max(0., origin + double(samples) * step);
        samples += BLOCK;
        const bool sync = pulseDiv && now[N_TICK] == target[N_TICK];
        const double tempo = std::max(1., clk.bpm);
        const double rate = sync ? tempo / (60 * LFO_DIV_BEATS[pulseDiv]) :
            5. / 60 * s88m::pow(60.0, double(now[N_TICK]) + fine);
        toothSeconds = 1 / rate;
        if (jump) {
            cur().rest();
            if (two) other()->rest();
        }
        if (sync && running) {
            // A division edit (including Travel) glides in real time. Lock the
            // new rate at the phase reached, until a real seek restores song phase.
            const double songBeat = position / (4 * LFO_DIV_BEATS[pulseDiv]);
            if (jump) beatOffset = 0;
            else if (syncedDiv != pulseDiv) beatOffset = beat + BLOCK / sr * rate - songBeat;
            syncedDiv = pulseDiv;
            beat = std::max(0., songBeat + beatOffset);
            // A division such as a triplet can be a few ulps below an exact strike.
            if (std::fabs(beat - std::round(beat)) < 1e-9) beat = std::round(beat);
            since = 0;
        } else {
            syncedDiv = 0;
            // A free pulse has no tempo map. Locate at the current tempo, then
            // measure real seconds. A change of speed starts a new span.
            if (jump) beat = running ? position * 15 / tempo * rate : 0;
            if (jump || rate != tickRate || !since) { anchor = beat; tickRate = rate; since = 0; }
            if (!jump) since += BLOCK;
            beat = anchor + double(since) / sr * tickRate;
        }
        jump = false;
    }
    float inTicks(int d) const { return float(s88m::log2(double(bpm) / LFO_DIV_BEATS[d] / 5) / s88m::log2(60.0)); }
    float inBeats(int d) const { double beat_ = LFO_DIV_BEATS[d] * 60 / std::max(1.0, double(bpm)); while (beat_ > ECHO_MOST - 0.1) beat_ /= 2; return float(s88m::log2(beat_ / 0.02) / s88m::log2(300.0)); } // (the delay in the song's time)

    void control(const Spec& s, const Clock& clk, const FxCtx& c, const float* host) {
        const float dt = float(BLOCK / sr); bpm = float(std::max(1., clk.bpm));
        if (Side* o = other()) if (!two && o->dirty) o->clean();
        if (s.serial != seen && apply(s)) seen = s.serial;
        // how far the move has come, and the fade
        if (moving && !hold && x < 1) x = std::min(1.0, x + double(dt) / secs);
        e = eased(x); const float rest = float(1 - e);
        wWas = w; if (!begun && !two) wWas = 1;
        if (two) {
            if (dropping) w = w < 0.5f ? std::max(0.f, w - dt) : std::min(1.f, w + dt);
            else if (byMove) w = w0 + (1 - w0) * float(e0 < 1 ? (e - e0) / (1 - e0) : 1);
            else { wx = std::min(1.0, wx + double(dt) / wSecs); w = w0 + (1 - w0) * float(eased(wx)); }
            if (!begun) wWas = w;
        }
        const float quick = s88m::exp(-dt / 0.02f), om = weight > 0 ? 6.6f / weight : 0, turned = s88m::exp(-dt / 0.07f), fall = weight > 0 ? s88m::exp(-om * dt) : 0; const bool heavy = weight > 0.14f;
        if (echoDiv) target[N_TIME] = inBeats(echoDiv);
        if (pulseDiv) target[N_TICK] = inTicks(pulseDiv);
        for (int i = 0; i < N; ++i) {
            if (res[i] == 0 && slow[i] == 0 && vel[i] == 0) { now[i] = target[i]; continue; }
            if (heavy && !prompt(i)) { const float b = vel[i] + om * slow[i]; slow[i] = (slow[i] + b * dt) * fall; vel[i] = (vel[i] - om * b * dt) * fall; } else { slow[i] *= i >= N_PITCH && i < N_TIME ? turned : quick; vel[i] = 0; } // (a ratio slides a little longer than a level)
            if (std::fabs(slow[i]) < 1e-7f && std::fabs(vel[i]) < 1e-7f) slow[i] = vel[i] = 0;
            if (x >= 1) res[i] = 0;
            now[i] = with(i, target[i], res[i] * rest + slow[i]);
        }
        for (int i = 0; i < ways; ++i) if (wayLfo[i] >= 0 && now[N_WAY + i] == 0 && target[N_WAY + i] == 0 && res[N_WAY + i] == 0 && slow[N_WAY + i] == 0 && !(two && kept[N_WAY + i] != 0)) { wayAt[wayLfo[i]][wayTo[i]] = -1; wayLfo[i] = -1; }
        while (ways > 0 && wayLfo[ways - 1] < 0) --ways;

        // the note
        const bool tied = gate && c.held && begun; // (a key pressed while another is down)
        if (c.note >= 0 && (c.held || !begun)) note = c.note;
        gate = c.held; noteWait -= double(dt);
        const double midi = c.tune != nullptr && note >= 0 && note < 128 ? double(c.tune[note]) : double(note), want = (midi - 69) / 12;
        if (std::fabs(want - to) > 1e-9 || !begun) {
            if (tied && noteWait > 0 && x < 1) { noteRes = (noteNow - want) / std::max(1e-3, double(rest)); from = to = want; along = 1; } // (a move to a state on another note goes there with it)
            else { from = tied ? noteNow - noteRes * double(rest) : want; to = want; along = 0; }
        }
        along = glide > 0.02f ? std::min(1.0, along + double(dt) / double(glide)) : 1; if (x >= 1) noteRes = 0;
        noteNow = from + (to - from) * along * along * (3 - 2 * along) + noteRes * double(rest);
        const double root = 440 * s88m::pow(2.0, noteNow + double(c.bend) / 12);
        env0 = amp; amp += ((gate ? 1.f : 0.f) - amp) * (1 - s88m::exp(-dt / (gate ? 0.3f : 0.4f))); if (!gate && amp < 1e-5f) amp = 0; env1 = amp;

        // the pulse: 5 to 300 ticks a minute; every other one late, by up to half a tick
        const Side& c0 = cur(); const float swing = begun && !jump ? c0.val[AT_U + 2] * 0.5f : now[AT_U + 2] * 0.5f; const double fine = !pulseDiv && begun && !jump ? double(c0.val[AT_U]) - double(c0.base[AT_U]) : 0;
        const bool movement = c0.form.movement || (two && other()->form.movement) || (moving && s.from && s.from->movement);
        const bool relocated = movement && jump;
        if (movement) wheelClock(clk, fine);
        else {
            syncedDiv = 0; since = 0; jump = false;
            if (tick >= 0) beat += 5. / 60 * s88m::pow(60.0, double(now[N_TICK]) + fine) * double(dt);
        }
        const int64_t whole = int64_t(beat), due = (whole & 1) && beat - double(whole) < double(swing) ? whole - 1 : whole;
        // Starting partway between two teeth must not strike the last peg again.
        const bool struck = relocated ? std::fabs(beat - double(due) - ((due & 1) ? swing : 0)) < 1e-9 : due > tick;
        // Swing can move the odd tooth back ahead of us. Interpolate from
        // the current interval, but remember the furthest peg already passed.
        if (struck || relocated) tick = due;
        // Remember the swung position even before the first LFO takes hold.
        double teeth = beat;
        if (swing > 0) {
            const double late = (due & 1) ? swing : 0;
            teeth = double(due) + (beat - double(due) - late) / (1. + double(swing) - 2 * late);
        }

        for (int k = two ? 0 : 1; k < 2; ++k) { // (the one that is going, then the one that stays)
            Side& d = k ? cur() : *other(); const bool old = k == 0; d.amp = amp; d.env0 = env0; d.env1 = env1; d.left = BLOCK; d.tick = tick; d.struck = struck;
            for (int i = 0; i < COUNT; ++i) d.base[size_t(i)] = old && own[i] ? kept[i] : now[i];
            for (int i = 0; i < VOICES; ++i) d.pitchAt[i] = double(now[N_PITCH + i]);
            d.ways = 0; for (int i = 0; i < ways; ++i) if (wayLfo[i] >= 0) { const float a = old && own[N_WAY + i] ? kept[N_WAY + i] : now[N_WAY + i]; if (a != 0) d.way[d.ways++] = { wayLfo[i], wayTo[i], a }; }
            if (movement) d.toothSeconds = toothSeconds;
            d.control(clk, host, root, teeth, relocated);
        }
        // the delay, the hall and the level are one for both
        const float* a = &cur().val[size_t(AT_O)]; const float* b = two ? &other()->val[size_t(AT_O)] : a; std::copy(outs, outs + O_COUNT, outs0);
        for (int i = 0; i < O_COUNT; ++i) outs[i] = b[i] + (a[i] - b[i]) * w; if (!begun) std::copy(outs, outs + O_COUNT, outs0);
        timeBy = double(outs[O_TIME]) - double(unit01(now[AT_O + O_TIME])); echoControl();
        // as loud between the two as it is at either end, whether they agree or not
        even = even1; if (two) { const float t = 1 - s88m::exp(-dt / 0.3f); for (int i = 0; i < 3; ++i) pw[i] += (sumP[i] / (2 * BLOCK) - pw[i]) * t; const float want_ = pw[2] > 1e-8f ? std::clamp(std::sqrt((pw[0] + (pw[1] - pw[0]) * w) / pw[2]), 0.8f, 1.5f) : 1.f; even1 += (want_ - even1) * t; } else { pw[2] += (sumP[2] / (2 * BLOCK) - pw[2]) * 0.01f; even1 += (1 - even1) * 0.02f; if (std::fabs(even1 - 1) < 1e-5f) even1 = 1; }
        std::memset(sumP, 0, sizeof sumP);
        begun = true;
    }
    void run(float* L, float* R, int n, const Clock& clk, const FxCtx& c) {
        const int at0 = BLOCK - left; Side& a = cur(); a.run(n, clk, c); Side* o = two ? other() : nullptr; if (o) o->run(n, clk, c);
        for (int ch = 0; ch < 2; ++ch) for (int j = 0; j < n; ++j) {
            const float u = float(at0 + j + 1) * (1.f / BLOCK), p = a.mix[ch][j]; float y = p;
            if (o) { const float q = o->mix[ch][j]; y = q + (p - q) * (wWas + (w - wWas) * u); sumP[0] += q * q; sumP[1] += p * p; }
            sumP[2] += y * y; mix[ch][j] = y * (even + (even1 - even) * u);
        }
        output(L, R, n, at0, clk, c); left -= n;
        if (left == 0 && two) { if (w >= 1) release(); else if (dropping && w <= 0) { swap(); release(); } }
    }
    void echoControl() {
        Echo& e_ = echo; const float* v = outs;
        const double secs_ = 0.02 * s88m::pow(300.0, double(now[N_TIME]) + timeBy); // (timeBy: what an LFO adds)
        const double want = std::clamp(secs_, 0.01, ECHO_MOST - 0.01) * sr;
        if (!begun) { e_.len1 = want; e_.speed = 0; }
        e_.speed += (std::clamp((want - e_.len1) * 0.01 * 48000 / sr, -0.75 * BLOCK, 0.75 * BLOCK) - e_.speed) * 0.1;
        e_.len = e_.len1; e_.len1 = std::clamp(e_.len + e_.speed, 0.01 * sr, (ECHO_MOST - 0.01) * sr);
        const float back = v[O_BACK] * 0.96f * (0.7f + 0.3f * amp), k = float(1 - s88m::exp(-TAU * std::min(sr * 0.45, 300 * s88m::pow(50.0, double(v[O_TONE]))) / sr)); // (the key let go, it dies sooner)
        e_.back = begun ? e_.back1 : back; e_.back1 = back; e_.lpK = begun ? e_.lpK1 : k; e_.lpK1 = k;
    }
    void delay(int n, int at0) { // over mix, in place
        Echo& e_ = echo; const int N_ = int(e_.line[0].size());
        const float m0 = outs0[O_ECHO], m1 = outs[O_ECHO];
        for (int j = 0; j < n; ++j) {
            const float u = float(at0 + j + 1) * (1.f / BLOCK), m = m0 + (m1 - m0) * u, dry = std::min(1.f, 2 - 2 * m), wet = std::min(1.f, 2 * m), back = e_.back + (e_.back1 - e_.back) * u, k = e_.lpK + (e_.lpK1 - e_.lpK) * u;
            const double d = e_.len + (e_.len1 - e_.len) * double(u); const int i = int(d); const float f = float(d - i);
            float y[2];
            for (int ch = 0; ch < 2; ++ch) {
                const float* l = e_.line[ch].data(); const auto at_ = [&](int back_) { int q = e_.w - back_; if (q < 0) q += N_; return l[q]; };
                const float a = at_(i - 1), b = at_(i), c = at_(i + 1), g = at_(i + 2), c1 = 0.5f * (c - a), c3 = 0.5f * (g - a) + 1.5f * (b - c), c2 = a - b + c1 - c3;
                const float x_ = ((c3 * f + c2) * f + c1) * f + b;
                e_.lp[ch] += (x_ - e_.lp[ch]) * k; e_.dc[ch] += (e_.lp[ch] - e_.dc[ch]) * 0.005f; y[ch] = e_.lp[ch] - e_.dc[ch]; // (and no low end that piles up)
            }
            for (int ch = 0; ch < 2; ++ch) { const float x_ = mix[ch][j]; e_.line[ch][size_t(e_.w)] = 1.5f * bend((x_ + y[1 - ch] * back) / 1.5f); mix[ch][j] = x_ * dry + y[ch] * wet; }
            if (++e_.w >= N_) e_.w = 0;
        }
    }

    void output(float* L, float* R, int n, int at0, const Clock& clk, const FxCtx& c) {
        const float *v = outs, *w_ = outs0;
        delay(n, at0);
        hallSlot.mix = v[O_SPACE] * 60;
        if (InsertProc* h = hall.load(std::memory_order_acquire)) h->process(hallSlot, mix[0], mix[1], n, clk, 0xD0Eu, &c);
        const auto back = [](float d) { return 1.6f * s88m::pow(1 + 14 * d * d, -0.4f); }; const float back0 = back(w_[O_DRIVE]), back1 = back(v[O_DRIVE]); // (the drive's own loudness, given back)
        if (v[O_DRIVE] > 0 || w_[O_DRIVE] > 0) for (int j = 0; j < n; ++j) { const float u = float(at0 + j + 1) * (1.f / BLOCK), d = w_[O_DRIVE] + (v[O_DRIVE] - w_[O_DRIVE]) * u, g = 1 + 14 * d * d; for (int ch = 0; ch < 2; ++ch) { const float x_ = mix[ch][j]; mix[ch][j] = x_ + (bend(x_ * g) * (back0 + (back1 - back0) * u) - x_) * std::min(1.f, d * 2.5f); } }
        float pk = 0; const float slow_ = float(1 - s88m::exp(-TAU * 2 / sr));
        for (int j = 0; j < n; ++j) {
            const float u = float(at0 + j + 1) * (1.f / BLOCK), g = loud(w_[O_LEVEL] + (v[O_LEVEL] - w_[O_LEVEL]) * u) * 1.1f;
            for (int ch = 0; ch < 2; ++ch) { float* dc = still[ch]; dc[0] += (mix[ch][j] - dc[0]) * slow_; float x_ = (mix[ch][j] - dc[0]) * g; const float a = std::fabs(x_); if (a > 0.6f) x_ = std::copysign(0.6f + 0.35f * bend((a - 0.6f) / 0.35f), x_); dc[1] += (x_ - dc[1]) * slow_; x_ -= dc[1]; mix[ch][j] = x_; pk = std::max(pk, std::fabs(x_)); }
        }
        if (!std::isfinite(pk) || !std::isfinite(mix[0][n - 1] + mix[1][n - 1])) { empty(); return; }
        for (int j = 0; j < n; ++j) { L[j] += mix[0][j]; R[j] += mix[1][j]; }
        peakOut = std::max(peakOut * 0.97f, pk);
        quiet = !gate && amp <= 0 && pk < 1e-5f ? quiet + n : 0;
    }
};

Unit::Unit() = default;
Unit::~Unit() { delete state.exchange(nullptr); }

// one of the lab's own effects, as an insert of a track would be
// (other: the other end of a move. A lab with a feedback path for one of them keeps it for both)
static InsertSlot slotOf(const Spec& s, int k, const Spec* other = nullptr) {
    const Insert& in = s.insert[size_t(k)];
    InsertSlot q; q.type = in.type; q.mode = in.mode; q.on = in.on;
    for (int i = 0; i < insertKnobs(in.type); ++i) q.p[i] = i < KNOBS ? s.value[size_t(AT_I + k * I_COUNT + i)] * 100 : in.rest[size_t(i)];
    q.mix = s.value[size_t(AT_I + k * I_COUNT + KNOBS)] * 100;
    q.labBoth = true;
    if (other && other->insert[size_t(k)].type == in.type) q.labReturn = lab::needsReturn(slotOf(*other, k));
    return q;
}

void Unit::provision(const Spec& s, double sr) {
    State* t = state.load(std::memory_order_acquire);
    if (t == nullptr) { t = new State(); t->prepare(sr); state.store(t, std::memory_order_release); }
    if ((s.from || s.weight > 0) && t->made[1].load() == nullptr) { auto* d = new Side(); d->prepare(sr); t->made[1].store(d, std::memory_order_release); }
    const Song none {};
    const Spec* ends[2] = { s.from.get(), &s };
    for (auto& p : t->made) if (Side* d = p.load(std::memory_order_acquire)) for (int k = 0; k < INSERTS; ++k) {
        InsertProc* fx = d->ins[k].load(std::memory_order_acquire); const bool made = fx == nullptr;
        if (made && !s.insert[size_t(k)].used && !(s.from && s.from->insert[size_t(k)].used)) continue;
        if (made) { fx = new InsertProc(); fx->prepare(sr, true, true, true); }
        // (the end of a move that is there already goes first: it is asked for again, and not put out by the other)
        const bool first = s.from && s.insert[size_t(k)].used && fx->madeFor(slotOf(s, k, s.from.get()), none);
        for (int q = 0; q < 2; ++q) {
            const Spec* e = ends[first ? 1 - q : q];
            if (!e || !e->insert[size_t(k)].used) continue;
            const int type = e->insert[size_t(k)].type;
            fx->provisionRing(type); fx->provisionPack(type);
            if (isLab(type)) fx->provisionSteps(slotOf(*e, k, e == &s ? s.from.get() : &s));
            d->given[k].set(size_t(type));
        }
        if (made) d->ins[k].store(fx, std::memory_order_release);
    }
}

void Unit::forget() {
    State* t = state.load(std::memory_order_acquire);
    if (!t) return;
    if (InsertProc* h = t->hall.load(std::memory_order_acquire)) h->forget();
    for (auto& p : t->made) if (Side* d = p.load(std::memory_order_acquire))
        for (auto& ins : d->ins) if (InsertProc* fx = ins.load(std::memory_order_acquire)) fx->forget();
}

Need Unit::insertsNeed(const Spec& s, const Unit* unit, double sr) {
    const State* t = unit ? unit->state.load(std::memory_order_acquire) : nullptr;
    const Side* sides[2] = { t ? t->made[0].load() : nullptr, t ? t->made[1].load() : nullptr };
    const int many = s.from || s.weight > 0 || sides[1] ? 2 : 1;
    const Song none {};
    Need n;
    for (int side = 0; side < many; ++side) for (int k = 0; k < INSERTS; ++k) {
        std::bitset<INS_COUNT> had;
        if (sides[side]) had = sides[side]->given[k];
        const InsertProc* fx = sides[side] ? sides[side]->ins[k].load() : nullptr;
        for (const Spec* p = &s; p; p = p->from.get()) {
            const Insert& in = p->insert[size_t(k)];
            if (!in.used) continue;
            const InsertSlot q = slotOf(*p, k, p == &s ? s.from.get() : &s);
            Need one = insertNeed(q, none, sr);
            if (had[size_t(in.type)]) { // (there already: only what its new settings take besides)
                if (!isLab(in.type) || (fx && fx->madeFor(q, none))) continue;
                InsertSlot plain; plain.type = in.type;
                for (int i = 0; i < insertKnobs(in.type); ++i) plain.p[i] = insertUnset(in.type, i);
                one.bytes -= std::min(one.bytes, insertNeed(plain, none, sr).bytes);
            }
            had.set(size_t(in.type));
            n += one;
        }
    }
    if (t && many == 2 && !sides[1]) n += Need(size_t(4700 * 1024 * std::max(1., sr / 48000)), size_t(620 * 1024 * std::max(1., sr / 48000)));
    return n;
}

bool Unit::holds(const Spec& s) const { return holds(s, s.from.get()) && (!s.from || holds(*s.from, &s)); }
bool Unit::holds(const Spec& s, const Spec* other) const {
    const Song none {};
    const State* t = state.load(std::memory_order_acquire);
    if (!t) return false;
    const Side* sides[2] = { t->made[0].load(), t->made[1].load() };
    if ((other || s.weight > 0) && !sides[1]) return false;
    for (const Side* side : sides) if (side) for (int k = 0; k < INSERTS; ++k) {
        const Insert& in = s.insert[size_t(k)];
        if (!in.used) continue;
        if (!side->given[k][size_t(in.type)]) return false;
        if (isLab(in.type) && !side->ins[k].load()->madeFor(slotOf(s, k, other), none)) return false;
    }
    return true;
}

void Unit::process(const Spec& s, const float* knobs, float* L, float* R, int n, const Clock& clk, const FxCtx& ctx) {
    State* t = state.load(std::memory_order_acquire); if (t == nullptr) return;
    if (t->asleep) { if (!ctx.held) return; t->asleep = false; t->quiet = 0; }
    if (s.movement || (s.from && s.from->movement) || t->cur().form.movement || (t->two && t->other()->form.movement)) t->locate(clk, n);
    else t->tracking = t->jump = false;
    for (int i = 0; i < n;) {
        Clock at = clk; at.pos16 += clk.inc16 * i; FxCtx c = ctx; c.pos16 = at.pos16; c.side = nullptr;
        if (t->left == 0) { t->control(s, at, c, knobs); t->left = BLOCK; }
        const int m = std::min(t->left, n - i);
        t->run(L + i, R + i, m, at, c); i += m;
    }
    if (t->quiet > 1.5 * t->sr) t->begin();
}

void Unit::report(Report& r) const {
    const State* t = state.load(std::memory_order_acquire); r.on = t != nullptr && !t->asleep; if (!r.on) return;
    const Side& d = *t->made[t->two && t->w < 0.5f ? 1 - t->at : t->at].load(std::memory_order_acquire); r.moved = t->moving ? float(t->x) : -1.f; r.blend = t->two ? t->w : 1.f;
    for (int k = 0; k < LFOS; ++k) { const double at = d.turn[size_t(k)] + double(d.val[size_t(AT_L + k * L_COUNT + L_PHASE)]); r.lfo[k][0] = float(at - std::floor(at)); for (int q = 0; q < VOICES; ++q) r.lfo[k][1 + q] = d.lfoOut[k][q]; }
    for (int k = 0; k < VOICES; ++k) { for (int a = 0; a < 3; ++a) r.place[k][a] = d.orbit[k].at1[a], r.cube[k][a] = d.val[size_t(AT_V + k * V_COUNT + V_X + a)]; r.hz[k] = float(d.voice[k].inc1 * t->sr); }
    for (int k = 0; k < NODES; ++k) r.node[k] = d.peakNode[k];
    for (int k = 0; k < INSERTS; ++k) r.insert[k] = d.peakIns[k];
    r.out = t->peakOut; r.tick = float(std::fmod(t->beat, 65536.0)); for (int k = 0; k < VOICES; ++k) r.open[k] = d.opening(k), r.turns[k] = float(d.orbit[k].turns);
}
void Unit::look(bool on) const {
    if (State* t = state.load(std::memory_order_acquire)) for (auto& p : t->made) if (Side* d = p.load(std::memory_order_acquire)) if (d->looked != on) { d->looked = on; std::memset(d->peakBand, 0, sizeof d->peakBand); }
}
bool Unit::asleep() const { const State* t = state.load(std::memory_order_acquire); return t == nullptr || t->asleep; }
bool Unit::watched(float* out) const {
    State* t = state.load(std::memory_order_acquire); if (t == nullptr || t->asleep) return false;
    Side& d = *t->made[t->two && t->w < 0.5f ? 1 - t->at : t->at].load(std::memory_order_acquire);
    for (int k = 0; k < LFOS; ++k) for (int q = 0; q < VOICES; ++q) { const double at = d.turn[size_t(k)] + double(d.val[size_t(AT_L + k * L_COUNT + L_PHASE)]) + double(d.base[AT_SPREAD]) * q; *out++ = float(at - std::floor(at)); }
    for (auto& p : t->made) if (Side* o = p.load(std::memory_order_acquire); o != nullptr && o != &d) std::memset(o->peakBand, 0, sizeof o->peakBand);
    for (float& q : d.peakBand) { *out++ = q; q = 0; }
    return true;
}
void Unit::reset() { if (State* t = state.load(std::memory_order_acquire)) t->begin(); }
} // namespace drone
} // namespace s88
