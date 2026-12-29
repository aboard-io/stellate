// THE INSTRUMENT GRAPH (docs/INSTRUMENT.md 10): a modelled instrument as data, the parts the engine provides, the
// joins between them, their values (which are fitted, which are the card's controls), the shape lane, and how a player
// plays it; and the assembler that turns the data into a running voice. A script (SPL) produces the data; the engine
// would read it when the song loads (off the audio thread: every part sized and tuned here, nothing allocated while a
// voice plays). The engine's BUILT kind (BuiltKind.cpp) plays it: a pool of voices built when the song loads.
//
//   Instrument::load(json, &err)   the description, checked: unknown kinds, parameters, ports and joins are errors
//   Voice v(inst, sr)              the parts built and joined (all memory here)
//   v.reset() / v.noteOn(hz, velocity) / v.noteOff() / v.tick() / v.setControl(k, 0..1) / v.control(name, 0..1):
//   nothing allocates after the constructor
#pragma once
#include "Maths.h"
#include "Json.h"
#include "PartsMore.h"
#include "PortNet.h"
#include "SynthParts.h"
#include <cctype>
#include <cstdio>
#include <cstdlib>
#include <map>
#include <memory>
#include <string>
#include <vector>

namespace s88 {
namespace inst {

using namespace s88::port;

// ---------------------------------------------------------------- the parts the engine provides, by name

// a string with three strings' worth of parts would be "string.wave" three times: the kinds are the parts, not instruments
inline std::unique_ptr<Part> makePart(const std::string& k) {
    if (k == "string.modes") return std::make_unique<One>(new FastString());
    if (k == "string.wave") { auto w = std::make_unique<WString2>(); return w; }
    if (k == "string.bridged") { auto w = std::make_unique<WString2>(); w->tied = true; w->gain = 0.99985; w->fc = 9000; return w; }
    if (k == "string.tangent") { auto w = std::make_unique<WString2>(); w->tangent = true; w->x0 = 0.3; w->nutGain = 0.3; return w; }
    if (k == "string.pickup") { auto* f = new FastString(); f->listen = 0.22; return std::make_unique<One>(f); }
    if (k == "bar") return std::make_unique<One>(new ModalBar());
    if (k == "tube") return std::make_unique<One>(new Tube());
    if (k == "slide") return std::make_unique<One>(new SlideTube());
    if (k == "bore") { auto d = std::make_unique<Duct>(); d->tunable = true; return d; }
    if (k == "duct") { auto d = std::make_unique<Duct>(); d->tunable = false; d->closedEnd = true; d->endGain = 0.6; d->radius = 0.008; return d; }
    if (k == "tract") return std::make_unique<VocalTract>();
    if (k == "drum") return std::make_unique<One>(new Drum());
    if (k == "plate") return std::make_unique<One>(new Plate());
    if (k == "plate.free") return std::make_unique<One>(new FreePlate());
    if (k == "pipe") return std::make_unique<One>(new Pipe());
    if (k == "string.prepared") return std::make_unique<WString3>();
    if (k == "bolt") return std::make_unique<One>(new Bolt());
    if (k == "board") return std::make_unique<Board>();
    if (k == "bus") return std::make_unique<Bus>();
    return nullptr;
}
inline std::unique_ptr<Exciter> makeExciter(const std::string& k) {
    if (k == "hammer") return std::make_unique<Hammer>();
    if (k == "mallet") return std::make_unique<Mallet>();
    if (k == "reed") return std::make_unique<Valve>(Valve::makeReed());
    if (k == "lips") return std::make_unique<Valve>(Valve::makeLips());
    if (k == "fold") return std::make_unique<Valve>(makeFold());
    if (k == "folds") return std::make_unique<Fold2>();
    if (k == "bow") return std::make_unique<Bow>();
    if (k == "jet") return std::make_unique<Jet>();
    // the jet set for a pipe at its breath (docs/INSTRUMENT.md 9.6): travel 0.6 of a period, the roll-off at twice the note
    if (k == "jet.flute") { auto j = std::make_unique<Jet>(); j->tauR = 0.6; j->lpR = 2.0; return j; }
    if (k == "plectrum") return std::make_unique<Plectrum>();
    if (k == "tangent") return std::make_unique<Tangent>();
    if (k == "slap") return std::make_unique<Slap>();
    if (k == "wind") return std::make_unique<Wind>();
    if (k == "rattle") return std::make_unique<Rattle>();
    if (k == "glottis") return std::make_unique<GlottisSource>();
    if (k == "osc.blep") return std::make_unique<OscBlep>();
    if (k == "osc.supersaw") return std::make_unique<OscSupersaw>();
    if (k == "osc.fm") return std::make_unique<OscFm>();
    if (k == "osc.noise") return std::make_unique<OscNoise>();
    if (k == "ddsp") return std::make_unique<DdspExciter>();
    return nullptr;
}
struct NoRadiator : Radiator { void prepare(double) override {} double run(double in) override { return in; } };
inline std::unique_ptr<Radiator> makeRadiator(const std::string& k) {
    if (k == "body") return std::make_unique<Body>();
    if (k == "bell") return std::make_unique<Bell>();
    if (k == "pickup") return std::make_unique<Pickup>();
    if (k == "air") return std::make_unique<Air>();
    if (k == "room") return std::make_unique<Room>();
    if (k == "none") return std::make_unique<NoRadiator>();
    if (k == "filter.ladder") return std::make_unique<LadderFilter>();
    if (k == "filter.svf") return std::make_unique<SvfFilter>();
    if (k == "shaper.fold") return std::make_unique<WaveFolder>();
    if (k == "chorus.ens") return std::make_unique<EnsembleChorus>();
    return nullptr;
}
// what an exciter cannot play, in words, or null: a hair or a quill needs a surface to rub or catch, a paddle and a
// ring need what they are made for. (Everything else may be joined through a piston: a reed on a string, a hammer on air)
inline const char* cannotPlay(const std::string& x, const std::string& part, int port, Domain d) {
    if (d == Domain::Acoustic) {
        if (x == "bow") return "a bow rubs a surface, and air has none: play it with a jet, a reed or a slap";
        if (x == "plectrum" || x == "tangent") return "there is nothing in a column of air to catch: play it with a jet, a reed or a slap";
        if (x == "wind") return "wind sheds eddies behind a string: play air with a jet";
        if (x == "rattle") return "a ring rattles on something solid";
        return nullptr;
    }
    if (x == "slap") return "a slap shuts the open end of a pipe: strike it with a mallet";
    if (x == "wind" && part.rfind("string", 0) != 0) return "wind sheds eddies behind a string, and only a string";
    if (x != "rattle" && part == "string.prepared" && port == 2) return "that place on the string is for what is wedged there (a bolt, a rattle)";
    return nullptr;
}
inline bool isExciter(const std::string& k) { return makeExciter(k) != nullptr; }
inline bool isRadiator(const std::string& k) { return makeRadiator(k) != nullptr; }

// a part's named parameter set by name (its params(): name, unit, physical range); false if no such name or outside it
template <class P> bool setParam(P& p, const std::string& name, double v, std::string* err) {
    Param ps[40];
    const int n = p.params(ps);
    for (int i = 0; i < n; ++i)
        if (name == ps[i].name) {
            if (!(v >= ps[i].lo && v <= ps[i].hi)) { if (err) *err = name + " outside " + std::to_string(ps[i].lo) + " .. " + std::to_string(ps[i].hi) + " " + ps[i].unit; return false; }
            *ps[i].v = v;
            return true;
        }
    if (err) *err = "no parameter " + name;
    return false;
}
// the same for radiators (generic params() for filters/folders/chorus, plus Bell/Pickup/Body legacy names)
inline bool setRadiatorParam(Radiator& r, const std::string& name, double v, std::string* err = nullptr) {
    Param ps[40];
    if (r.params(ps) > 0) return setParam(r, name, v, err);
    if (auto* b = dynamic_cast<Bell*>(&r)) { if (name == "cutoff") { b->fc = v; return true; } }
    if (auto* p = dynamic_cast<Pickup*>(&r)) { if (name == "distance") { p->d0 = v; return true; } if (name == "resonance") { p->fres = v; return true; } }
    if (auto* b = dynamic_cast<Body*>(&r)) { if (name == "direct") { b->direct = v; return true; } }
    if (err) *err = "no parameter " + name;
    return false;
}

// ---------------------------------------------------------------- the description

struct PartDesc { std::string id, kind; std::vector<std::pair<std::string, double>> set; std::vector<std::string> fit; double ratio = 1; bool tune = true; };
struct PortRef { int part = -1, port = 0; };
struct JoinDesc {
    enum Kind { Excite, Between, Tie, Junction, Bridge } kind = Excite;
    int exciter = -1;               // Excite, Between, Junction (or -1)
    std::vector<PortRef> ports;     // Excite: one; Between: up, down; Tie: a, b; Junction: all; Bridge: the strings, then the board
    double area = 0;                // Tie: the transformer; Excite: 0 = matched
    std::vector<double> areas;      // Junction: a transformer per port (a mechanical port on an acoustic chest), or none
    bool commonEffort = true;       // Junction
};
// a control (a card's knob, 0..1): what it moves, each a part's parameter over a range (linear or exp), or a lane's
// place (a lane driven by the control, not by time)
struct MoveDesc { int part = -1; std::string param; double lo = 0, hi = 1; bool exp = false; int lane = -1; };
struct ControlDesc { std::string name, tip; double def = 0.5; std::vector<MoveDesc> moves; };
struct LanePoint { double t; float q1, q2; double velum; };
struct LaneDesc { std::string name; int part = -1; std::vector<LanePoint> pts; bool perNote = true; bool byControl = false; };
constexpr int maxControls = 7, maxParts = 32, maxZones = 64, maxNameLen = 8, maxTipLen = 79;

struct Instrument;
struct ZoneDesc {
    int skin = -1, chokeGroup = 0;
    double tune = 1;
    float damp = .5f, player = 0;
    int rackPair = -1; // optional level and tuning pair, sampled when the note starts
    int lo = 0, hi = 127;
    double pitchHz = 0; // > 0: fixed pitch (e.g. percussion hits); 0: follow MIDI note pitch
    std::shared_ptr<Instrument> inst;
};

struct Instrument {
    std::string name;
    std::vector<PartDesc> parts;    // exciters, resonators and radiators alike, by id
    std::vector<JoinDesc> joins;
    std::vector<std::pair<int, int>> radiate; // (resonator or radiator part, target radiator part)
    pnet::Role gestureRole = pnet::ROLE_COUNT;
    size_t gestureControl = 0;
    std::vector<int> players;       // the exciters a note starts and stops
    std::vector<int> dampers;       // the resonators damped on release
    double soft = 0.3, loud = 1.0, damperDelay = 0.0, gain = 1;
    std::vector<ControlDesc> controls;
    std::vector<LaneDesc> lanes;
    std::vector<ZoneDesc> zones;    // optional multi-zone kit (e.g. GM Channel 10 drums)
    // the per-key tuning pass (tools/instrument_tune.cpp): what each key sounds against the note asked (cents) and its
    // level against the instrument's (dB), from keysLo up, measured offline; a note is asked that much lower and played
    // that much softer. range: the keys it is made for (tuned and checked there)
    int keysLo = 0;
    std::vector<double> cents, db;
    int rangeLo = 0, rangeHi = 127;
    // the key's corrections (a key between two: between their values; past the table's ends, its ends')
    double centsAt(double key) const { return tableAt(cents, key); }
    double dbAt(double key) const { return tableAt(db, key); }
    double tableAt(const std::vector<double>& t, double key) const {
        if (t.empty()) return 0;
        const double x = std::max(0.0, std::min(double(t.size() - 1), key - keysLo));
        const size_t i = size_t(x);
        return i + 1 < t.size() ? t[i] + (t[i + 1] - t[i]) * (x - double(i)) : t[i];
    }

    int find(const std::string& id) const { for (size_t i = 0; i < parts.size(); ++i) if (parts[i].id == id) return int(i); return -1; }
    // "id" or "id.port"
    bool ref(const std::string& s, PortRef& r, std::string* err) const {
        const size_t dot = s.rfind('.');
        std::string id = s;
        int port = 0;
        if (dot != std::string::npos && dot + 1 < s.size() && std::isdigit((unsigned char)s[dot + 1])) { id = s.substr(0, dot); port = std::atoi(s.c_str() + dot + 1); }
        r.part = find(id); r.port = port;
        if (r.part < 0) { if (err) *err = "no part " + id; return false; }
        return true;
    }

    static bool load(const std::string& text, Instrument& I, std::string* err) {
        bool ok = false;
        const Json j = Json::parse(text, &ok);
        if (!ok || !j.isObject()) { if (err) *err = "not JSON"; return false; }
        return loadJson(j, I, err, 0);
    }

    static bool loadJson(const Json& j, Instrument& I, std::string* err, int depth) {
        if (depth > 2) { if (err) *err = "nested zones too deep"; return false; }
        I = Instrument();
        I.name = j["instrument"].str("(unnamed)");
        I.gain = j["gain"].num(1);
        if (!(I.gain > 0 && I.gain < 1e6)) { if (err) *err = "gain: a positive number"; return false; }

        // Optional multi-zone kit (e.g. Channel 10 GM Drums: each key range maps to a child instrument)
        if (j.has("zones") && j["zones"].isArray() && j["zones"].size() > 0) {
            if (j["zones"].size() > size_t(maxZones)) { if (err) *err = "at most " + std::to_string(maxZones) + " zones"; return false; }
            for (const Json& z : j["zones"].items()) {
                ZoneDesc zd;
                zd.lo = std::clamp(z["lo"].integer(0), 0, 127);
                zd.hi = std::clamp(z["hi"].integer(zd.lo), zd.lo, 127);
                zd.rackPair = std::clamp(z["rackPair"].integer(-1), -1, 5);
                const Json& struck = z["struck"];
                zd.skin = struck["skin"].integer(-1);
                zd.tune = std::clamp(struck["tune"].num(1), .25, 4.);
                zd.damp = float(std::clamp(struck["damp"].num(.5), 0., 1.));
                zd.player = float(std::clamp(z["player"].num(0), 0., 100.) / 100);
                zd.chokeGroup = z["chokeGroup"].integer(0);
                zd.pitchHz = z["pitchHz"].num(0);
                zd.inst = std::make_shared<Instrument>();
                std::string zerr;
                const Json& sub = z.has("inst") ? z["inst"] : z;
                if (!loadJson(sub, *zd.inst, &zerr, depth + 1)) {
                    if (err) *err = "zone " + std::to_string(zd.lo) + "-" + std::to_string(zd.hi) + ": " + zerr;
                    return false;
                }
                I.zones.push_back(std::move(zd));
            }
            if (j["range"].isArray() && j["range"].size() == 2) {
                I.rangeLo = std::max(0, std::min(127, j["range"][0].integer(0)));
                I.rangeHi = std::max(I.rangeLo, std::min(127, j["range"][1].integer(127)));
            }
            return true;
        }

        if (j["parts"].size() > size_t(maxParts)) { if (err) *err = "at most " + std::to_string(maxParts) + " parts"; return false; }
        for (const Json& p : j["parts"].items()) {
            PartDesc d;
            d.id = p["id"].str(""); d.kind = p["kind"].str("");
            if (d.id.empty() || d.kind.empty()) { if (err) *err = "a part needs an id and a kind"; return false; }
            if (!makePart(d.kind) && !isExciter(d.kind) && !isRadiator(d.kind)) { if (err) *err = "no kind " + d.kind; return false; }
            if (I.find(d.id) >= 0) { if (err) *err = "two parts called " + d.id; return false; }
            for (const auto& kv : p["set"].members()) d.set.push_back({ kv.first, kv.second.num(0) });
            for (const Json& f : p["fit"].items()) d.fit.push_back(f.str(""));
            if (p.has("tune")) { const double t = p["tune"].num(1); if (t > 0) d.ratio = t; else d.tune = false; } // (0 or false: not tuned)
            I.parts.push_back(d);
        }
        // every value set and every value to fit must be a parameter of its part, inside its range
        for (const PartDesc& d : I.parts) {
            auto check = [&](const std::string& nm, double v, bool range) -> bool {
                std::string e;
                if (auto pr = makePart(d.kind)) { if (!setParam(*pr, nm, range ? v : 0, &e) && (range || e.rfind("no parameter", 0) == 0)) { if (err) *err = d.id + ": " + e; return false; } return true; }
                if (auto ex = makeExciter(d.kind)) { if (!setParam(*ex, nm, range ? v : 0, &e) && (range || e.rfind("no parameter", 0) == 0)) { if (err) *err = d.id + ": " + e; return false; } return true; }
                if (auto ra = makeRadiator(d.kind)) { if (!setRadiatorParam(*ra, nm, range ? v : 0, &e) && (range || e.rfind("no parameter", 0) == 0)) { if (err) *err = d.id + ": " + e; return false; } return true; }
                return false;
            };
            for (auto& kv : d.set) if (!check(kv.first, kv.second, true)) return false;
            for (auto& f : d.fit) if (!check(f, 0, false)) return false;
        }
        for (const Json& jn : j["joins"].items()) {
            JoinDesc J;
            auto exc = [&](const std::string& id) { const int i = I.find(id); return i >= 0 && isExciter(I.parts[size_t(i)].kind) ? i : -1; };
            auto res = [&](const std::string& s, PortRef& r) {
                if (!I.ref(s, r, err)) return false;
                const std::string& k = I.parts[size_t(r.part)].kind;
                auto p = makePart(k);
                if (!p) { if (err) *err = s + " is not a resonator"; return false; }
                if (r.port < 0 || r.port >= p->nports()) { if (err) *err = s + ": no such port"; return false; }
                return true;
            };
            if (jn.has("excite")) {
                J.exciter = exc(jn["excite"].str(""));
                if (J.exciter < 0) { if (err) *err = "excite: no exciter " + jn["excite"].str(""); return false; }
                J.area = jn["area"].num(0);
                if (jn.has("on")) {
                    PortRef r; if (!res(jn["on"].str(""), r)) return false; J.kind = JoinDesc::Excite; J.ports.push_back(r);
                    const std::string& pk = I.parts[size_t(r.part)].kind;
                    if (const char* why = cannotPlay(I.parts[size_t(J.exciter)].kind, pk, r.port, makePart(pk)->domain(r.port))) {
                        if (err) *err = I.parts[size_t(J.exciter)].id + " cannot play " + I.parts[size_t(r.part)].id + ": " + why;
                        return false;
                    }
                }
                else if (jn.has("between")) {
                    J.kind = JoinDesc::Between;
                    for (const Json& s : jn["between"].items()) { PortRef r; if (!res(s.str(""), r)) return false; J.ports.push_back(r); }
                    if (J.ports.size() != 2) { if (err) *err = "between: two ports, upstream then downstream"; return false; }
                    const std::string& k = I.parts[size_t(J.exciter)].kind;
                    if (k != "reed" && k != "lips" && k != "fold" && k != "folds") { if (err) *err = "between: only a valve (reed, lips, fold) has two sides"; return false; }
                } else if (jn.has("junction")) {
                    J.kind = JoinDesc::Junction;
                    for (const Json& s : jn["junction"].items()) { PortRef r; if (!res(s.str(""), r)) return false; J.ports.push_back(r); }
                    J.commonEffort = jn["common"].str("effort") == "effort";
                    for (const Json& a : jn["areas"].items()) J.areas.push_back(a.num(1));
                } else { if (err) *err = "excite: on, between or junction"; return false; }
            } else if (jn.has("tie")) {
                J.kind = JoinDesc::Tie;
                for (const Json& s : jn["tie"].items()) { PortRef r; if (!res(s.str(""), r)) return false; J.ports.push_back(r); }
                if (J.ports.size() != 2) { if (err) *err = "tie: two ports"; return false; }
                J.area = jn["area"].num(1);
            } else if (jn.has("junction")) {
                J.kind = JoinDesc::Junction;
                for (const Json& s : jn["junction"].items()) { PortRef r; if (!res(s.str(""), r)) return false; J.ports.push_back(r); }
                J.commonEffort = jn["common"].str("effort") == "effort";
            } else if (jn.has("bridge")) {
                J.kind = JoinDesc::Bridge;
                for (const Json& s : jn["strings"].items()) { PortRef r; if (!res(s.str(""), r)) return false; J.ports.push_back(r); }
                PortRef b; if (!I.ref(jn["bridge"].str(""), b, err)) return false;
                if (I.parts[size_t(b.part)].kind != "board") { if (err) *err = "bridge: a board"; return false; }
                J.ports.push_back(b);
            } else { if (err) *err = "a join is excite, tie, junction or bridge"; return false; }
            I.joins.push_back(J);
        }
        for (const Json& r : j["radiate"].items()) {
            const int a = I.find(r["from"].str("")), b = I.find(r["to"].str(""));
            const bool aValid = a >= 0 && (makePart(I.parts[size_t(a)].kind) != nullptr || isRadiator(I.parts[size_t(a)].kind));
            if (!aValid || b < 0 || a == b || !isRadiator(I.parts[size_t(b)].kind)) {
                if (err) *err = "radiate: from a resonator or radiator to another radiator";
                return false;
            }
            I.radiate.push_back({ a, b });
        }
        const Json& pl = j["play"];
        for (const Json& e : pl["exciters"].items()) { const int i = I.find(e.str("")); if (i < 0 || !isExciter(I.parts[size_t(i)].kind)) { if (err) *err = "play: no exciter " + e.str(""); return false; } I.players.push_back(i); }
        for (const Json& e : pl["dampers"].items()) { const int i = I.find(e.str("")); if (i < 0) { if (err) *err = "play: no part " + e.str(""); return false; } I.dampers.push_back(i); }
        if (I.players.empty()) { if (err) *err = "play: no exciters"; return false; }
        I.soft = pl["soft"].num(0.3); I.loud = pl["loud"].num(1.0); I.damperDelay = pl["release"].num(0);
        if (!(I.soft >= 0 && I.soft <= 1 && I.loud >= 0 && I.loud <= 1)) { if (err) *err = "play: soft and loud are 0 to 1"; return false; }
        // several exciters on one port: all but one must need no solve (a jet or electronic/DDSP source), docs/INSTRUMENT.md 10.8
        for (size_t a = 0; a < I.joins.size(); ++a) {
            const JoinDesc& A = I.joins[a];
            if (A.kind != JoinDesc::Excite) continue;
            int solvers = isExplicit(I.parts[size_t(A.exciter)].kind) ? 0 : 1;
            for (size_t b = a + 1; b < I.joins.size(); ++b) {
                const JoinDesc& B = I.joins[b];
                if (B.kind == JoinDesc::Excite && B.ports[0].part == A.ports[0].part && B.ports[0].port == A.ports[0].port && !isExplicit(I.parts[size_t(B.exciter)].kind)) ++solvers;
            }
            if (solvers > 1) { if (err) *err = "two exciters that solve share one port: only a jet or explicit exciter can join another there"; return false; }
        }
        // and nothing else may share a port: a tie, a bridge or a junction decides the whole of how its ports move
        for (size_t a = 0; a < I.joins.size(); ++a)
            for (size_t b = a + 1; b < I.joins.size(); ++b)
                for (const PortRef& x : I.joins[a].ports)
                    for (const PortRef& y : I.joins[b].ports) {
                        if (x.part != y.part || x.port != y.port) continue;
                        const auto lone = [](const JoinDesc& J) { return J.kind == JoinDesc::Excite && J.ports.size() == 1; };
                        if (lone(I.joins[a]) && lone(I.joins[b])) continue;
                        if (err) *err = "two joins meet at port " + std::to_string(x.port) + " of " + I.parts[size_t(x.part)].id + ": a port holds one";
                        return false;
                    }
        // the lanes before the controls (a control may drive one)
        for (const Json& l : j["lanes"].items()) {
            LaneDesc L;
            L.name = l["name"].str("");
            L.byControl = l["by"].str("time") == "control";
            L.part = I.find(l["part"].str(""));
            if (L.part < 0 || I.parts[size_t(L.part)].kind != "tract") { if (err) *err = "lane " + L.name + ": a lane moves a tract"; return false; }
            for (const Json& p : l["points"].items()) {
                LanePoint P{ p[0].num(0), 0, 0, p.size() > 2 ? p[2].num(0) : 0 };
                if (p[1].isString()) { if (!vowelQ(p[1].str(), P.q1, P.q2)) { if (err) *err = "lane: no vowel " + p[1].str(); return false; } }
                else { P.q1 = float(p[1][0].num(0)); P.q2 = float(p[1][1].num(0)); }
                L.pts.push_back(P);
            }
            if (L.pts.empty()) { if (err) *err = "lane " + L.name + ": no points"; return false; }
            I.lanes.push_back(L);
        }
        if (j["controls"].size() > size_t(maxControls)) { if (err) *err = "at most seven controls"; return false; }
        for (const Json& c : j["controls"].items()) {
            ControlDesc C;
            C.name = c["name"].str(""); C.tip = c["tip"].str(""); C.def = c["value"].num(0.5);
            if (C.name.empty() || C.name.size() > size_t(maxNameLen)) { if (err) *err = "a control's name is one to eight letters: " + C.name; return false; }
            if (C.tip.size() > size_t(maxTipLen)) { if (err) *err = "control " + C.name + ": its tip is longer than 79 letters"; return false; }
            if (!(C.def >= 0 && C.def <= 1)) { if (err) *err = "control " + C.name + ": its value is 0 to 1"; return false; }
            for (const ControlDesc& o : I.controls) if (o.name == C.name) { if (err) *err = "two controls called " + C.name; return false; }
            // (the first form: one part's parameter named on the control itself)
            std::vector<const Json*> mv;
            if (c.has("moves")) for (const Json& m : c["moves"].items()) mv.push_back(&m);
            else mv.push_back(&c);
            if (mv.empty()) { if (err) *err = "control " + C.name + " moves nothing"; return false; }
            for (const Json* m : mv) {
                MoveDesc M;
                if (m->has("lane")) {
                    for (size_t k = 0; k < I.lanes.size(); ++k) if (I.lanes[k].name == (*m)["lane"].str("")) M.lane = int(k);
                    if (M.lane < 0 || !I.lanes[size_t(M.lane)].byControl) { if (err) *err = "control " + C.name + ": no lane " + (*m)["lane"].str("") + " driven by a control"; return false; }
                    C.moves.push_back(M);
                    continue;
                }
                M.part = I.find((*m)["part"].str("")); M.param = (*m)["param"].str("");
                M.lo = (*m)["lo"].num(0); M.hi = (*m)["hi"].num(1); M.exp = (*m)["curve"].str("linear") == "exp";
                if (M.part < 0) { if (err) *err = "control " + C.name + ": no part " + (*m)["part"].str(""); return false; }
                if (M.exp && !(M.lo > 0 && M.hi > 0)) { if (err) *err = "control " + C.name + ": an exp curve needs a range above zero"; return false; }
                std::string e;
                const PartDesc& d = I.parts[size_t(M.part)];
                bool okp = false;
                if (auto pr = makePart(d.kind)) okp = setParam(*pr, M.param, M.lo, &e) && setParam(*pr, M.param, M.hi, &e);
                else if (auto ex = makeExciter(d.kind)) okp = setParam(*ex, M.param, M.lo, &e) && setParam(*ex, M.param, M.hi, &e);
                else if (auto ra = makeRadiator(d.kind)) okp = setRadiatorParam(*ra, M.param, M.lo, &e) && setRadiatorParam(*ra, M.param, M.hi, &e);
                else e = "unknown part";
                if (!okp) { if (err) *err = "control " + C.name + ": " + e; return false; }
                C.moves.push_back(M);
            }
            I.controls.push_back(C);
        }
        if (pl.has("gesture")) {
            const auto& g = pl["gesture"];
            const auto role = g["role"].str("");
            I.gestureRole = role == "bow" ? pnet::ROLE_BOW : role == "brass" ? pnet::ROLE_BRASS :
                            role == "wind" ? pnet::ROLE_WIND : pnet::ROLE_COUNT;
            const auto name = g["control"].str("");
            while (I.gestureControl < I.controls.size() && I.controls[I.gestureControl].name != name) ++I.gestureControl;
            if (I.gestureRole == pnet::ROLE_COUNT || I.gestureControl == I.controls.size()) {
                if (err) *err = "gesture needs bow, brass or wind and a control name";
                return false;
            }
        }
        // the tuning pass's tables and the range
        const Json& K = j["keys"];
        I.keysLo = std::max(0, std::min(127, K["lo"].integer(0)));
        for (const Json& v : K["cents"].items()) { const double x = v.num(0); if (!(std::fabs(x) <= 2400)) { if (err) *err = "keys: a key's cents out of reach"; return false; } I.cents.push_back(x); }
        for (const Json& v : K["db"].items()) { const double x = v.num(0); if (!(std::fabs(x) <= 60)) { if (err) *err = "keys: a key's level out of reach"; return false; } I.db.push_back(x); }
        if (I.cents.size() > 128 || I.db.size() > 128) { if (err) *err = "keys: at most 128 keys"; return false; }
        if (j["range"].isArray() && j["range"].size() == 2) {
            I.rangeLo = std::max(0, std::min(127, j["range"][0].integer(0))); I.rangeHi = std::max(I.rangeLo, std::min(127, j["range"][1].integer(127)));
        }
        return true;
    }
    static bool isExplicit(const std::string& k) { auto x = makeExciter(k); return x && x->explicitEffort(); }
};

// ---------------------------------------------------------------- the running voice

struct Voice {
    const Instrument& I;
    double sr;
    struct MoveRt { double* v = nullptr; double lo = 0, hi = 1; bool exp = false; int lane = -1; };
    std::vector<std::vector<MoveRt>> moves;            // per control, its moves resolved to the values they set
    std::vector<double> ctl, lanePos;                  // each control's value 0..1; each lane's place (a lane by control)
    double keyGain = 1, dcx = 0, dcy = 0, dcR = 1;
    std::vector<std::unique_ptr<Part>> parts;          // by the description's index (null where it is not a resonator)
    std::vector<std::unique_ptr<Exciter>> exciters;    // likewise
    std::vector<std::unique_ptr<Radiator>> radiators;  // likewise
    std::vector<char> radiated;                        // part or radiator whose output is consumed by a downstream radiator
    std::vector<char> radLast;                         // per radiate entry: the last that reaches its radiator
    std::vector<double> radIn;                         // per part: what has reached a radiator this sample
    std::vector<double> radOut;                        // per-part scratch buffer for radiator chains (zero alloc in tick)
    std::vector<int> netIndex;                         // the description's index -> the net's part index
    Net net;
    std::vector<std::unique_ptr<Voice>> zoneVoices;    // pre-allocated child voices for multi-zone kits
    int activeZone = -1;
    // Fast direct pointers for standard Neural9 ("ddsp") bus -> [svf] -> [chorus] chain (zero virtual/string overhead)
    DdspExciter* ddspCached = nullptr;
    SvfFilter* svfCached = nullptr;
    EnsembleChorus* chorusCached = nullptr;
    bool fastDdspChain = false;
    std::unique_ptr<PlayerGesture> gesture;
    double gestureDrive = 0;
    double hz = 261.63, t = 0;
    long sinceOff = -1;
    bool damped = false;

    Voice(const Instrument& ins, double rate) : I(ins), sr(rate) {
        dcR = 1 - 2 * PI * 10 / sr;
        if (!I.zones.empty()) {
            zoneVoices.reserve(I.zones.size());
            for (const auto& z : I.zones) zoneVoices.push_back(std::make_unique<Voice>(*z.inst, sr));
            return;
        }
        const size_t n = I.parts.size();
        if (I.gestureRole != pnet::ROLE_COUNT) gesture = std::make_unique<PlayerGesture>();
        parts.resize(n); exciters.resize(n); radiators.resize(n);
        radiated.assign(n, 0); radOut.assign(n, 0.0); netIndex.assign(n, -1);
        net.prepare(sr);
        for (size_t i = 0; i < n; ++i) {
            const PartDesc& d = I.parts[i];
            if (auto p = makePart(d.kind)) {
                if (d.kind == "board") {
                    // a board's ports: as many as the strings joined to it, all vertical
                    int np = 0;
                    for (auto& J : I.joins) if (J.kind == JoinDesc::Bridge && J.ports.back().part == int(i)) np = int(J.ports.size()) - 1;
                    static_cast<Board*>(p.get())->setup(std::max(1, np), 0);
                }
                for (auto& kv : d.set) setParam(*p, kv.first, kv.second, nullptr);
                p->prepare(sr);
                netIndex[i] = int(net.parts.size());
                net.parts.push_back(p.get());
                parts[i] = std::move(p);
            } else if (auto x = makeExciter(d.kind)) {
                for (auto& kv : d.set) setParam(*x, kv.first, kv.second, nullptr);
                x->prepare(sr);
                if (d.kind == "ddsp" && !ddspCached) ddspCached = static_cast<DdspExciter*>(x.get());
                exciters[i] = std::move(x);
            } else if (auto r = makeRadiator(d.kind)) {
                for (auto& kv : d.set) setRadiatorParam(*r, kv.first, kv.second);
                r->prepare(sr);
                if (d.kind == "filter.svf" && !svfCached) svfCached = static_cast<SvfFilter*>(r.get());
                else if (d.kind == "chorus.ens" && !chorusCached) chorusCached = static_cast<EnsembleChorus*>(r.get());
                radiators[i] = std::move(r);
            }
        }
        for (auto& rr : I.radiate) radiated[size_t(rr.first)] = 1;
        // a radiator several parts reach hears their sum, and runs once a sample: when the last of them has spoken
        radLast.assign(I.radiate.size(), 1); radIn.assign(n, 0.0);
        for (size_t a = 0; a < I.radiate.size(); ++a)
            for (size_t b = a + 1; b < I.radiate.size(); ++b) if (I.radiate[b].second == I.radiate[a].second) radLast[a] = 0;
        // a waveguide string whose bridge end is joined to something is tied there (its end a port, not its own loss)
        for (const JoinDesc& J : I.joins)
            if (J.kind == JoinDesc::Tie || J.kind == JoinDesc::Junction || J.kind == JoinDesc::Bridge)
                for (auto& r : J.ports)
                    {
                        if (auto* w = dynamic_cast<WString2*>(parts[size_t(r.part)].get())) if (r.port == 1) w->tied = true;
                        if (auto* w = dynamic_cast<WString3*>(parts[size_t(r.part)].get())) if (r.port == 1) w->tied = true;
                    }
        // the joins
        for (const JoinDesc& J : I.joins) {
            switch (J.kind) {
            case JoinDesc::Excite: net.addExciter(exciters[size_t(J.exciter)].get(), netIndex[size_t(J.ports[0].part)], J.ports[0].port, J.area); break;
            case JoinDesc::Between: {
                Net::Two t2;
                t2.t.v = static_cast<Valve*>(exciters[size_t(J.exciter)].get());
                t2.upP = netIndex[size_t(J.ports[0].part)]; t2.upQ = J.ports[0].port;
                t2.dnP = netIndex[size_t(J.ports[1].part)]; t2.dnQ = J.ports[1].port;
                net.two.push_back(t2);
                break;
            }
            case JoinDesc::Tie: net.ties.push_back({ netIndex[size_t(J.ports[0].part)], J.ports[0].port, netIndex[size_t(J.ports[1].part)], J.ports[1].port, J.area }); break;
            case JoinDesc::Junction: {
                Net::Junc jn; jn.common = J.commonEffort; jn.S = J.areas;
                for (auto& r : J.ports) jn.ports.push_back({ netIndex[size_t(r.part)], r.port });
                net.juncs.push_back(jn);
                if (J.exciter >= 0) net.addExciterOnJunction(exciters[size_t(J.exciter)].get(), int(net.juncs.size()) - 1);
                break;
            }
            case JoinDesc::Bridge: {
                Net::BridgeJ b; b.board = netIndex[size_t(J.ports.back().part)];
                for (size_t k = 0; k + 1 < J.ports.size(); ++k) b.strings.push_back({ netIndex[size_t(J.ports[k].part)], J.ports[k].port });
                // the strings that meet a board are tied there
                for (auto& s : b.strings) if (auto* w = dynamic_cast<WString2*>(net.parts[size_t(s.first)])) w->tied = true;
                net.bridges.push_back(b);
                break;
            }
            }
        }
        net.build();
        // the controls: each move's value found once (a pointer into its part, exciter, or radiator), at the description's value
        moves.resize(I.controls.size()); ctl.assign(I.controls.size(), 0.5); lanePos.assign(I.lanes.size(), 0.0);
        for (size_t c = 0; c < I.controls.size(); ++c) {
            for (const MoveDesc& M : I.controls[c].moves) {
                MoveRt r; r.lo = M.lo; r.hi = M.hi; r.exp = M.exp; r.lane = M.lane;
                if (M.lane < 0) {
                    Param ps[40]; int np = 0;
                    if (parts[size_t(M.part)]) np = parts[size_t(M.part)]->params(ps);
                    else if (exciters[size_t(M.part)]) np = exciters[size_t(M.part)]->params(ps);
                    else if (radiators[size_t(M.part)]) np = radiators[size_t(M.part)]->params(ps);
                    for (int i = 0; i < np; ++i) if (M.param == ps[i].name) r.v = ps[i].v;
                    if (!r.v) continue;
                }
                moves[c].push_back(r);
            }
            ctl[c] = I.controls[c].def;
        }
        // Enable zero-overhead fast path for Neural9 bus -> [svf] -> [chorus] instruments
        fastDdspChain = I.lanes.empty() && I.dampers.empty() && I.zones.empty()
            && ddspCached != nullptr && I.parts.size() <= 4
            && exciters.size() <= 4 && I.joins.size() == 1
            && net.parts.size() == 1;
    }
    // back to rest, every part as it was built (its state zeroed, its described values again): a pooled voice taken for
    // a new note. Allocates nothing (each part's memory is sized already: prepare again only refills it)
    void reset() {
        if (!zoneVoices.empty()) {
            if (activeZone >= 0 && activeZone < int(zoneVoices.size())) zoneVoices[size_t(activeZone)]->reset();
            activeZone = -1; t = 0; sinceOff = -1; damped = false; dcx = dcy = 0;
            return;
        }
        for (size_t i = 0; i < I.parts.size(); ++i) {
            const PartDesc& d = I.parts[i];
            if (parts[i]) { for (auto& kv : d.set) setParam(*parts[i], kv.first, kv.second, nullptr); parts[i]->prepare(sr); }
            else if (exciters[i]) { for (auto& kv : d.set) setParam(*exciters[i], kv.first, kv.second, nullptr); exciters[i]->prepare(sr); }
            else if (radiators[i]) { for (auto& kv : d.set) setRadiatorParam(*radiators[i], kv.first, kv.second); radiators[i]->prepare(sr); }
        }
        for (auto& e : net.ex) e.was = false;
        net.work = 0;
        t = 0; sinceOff = -1; damped = false; dcx = dcy = 0;
    }
    // control k at v (0..1): each value it moves, now (a value a part reads only when tuned waits for the next note)
    void setControl(size_t k, double v) {
        if (!zoneVoices.empty()) {
            if (activeZone >= 0 && activeZone < int(zoneVoices.size())) zoneVoices[size_t(activeZone)]->setControl(k, v);
            return;
        }
        if (k >= moves.size()) return;
        v = std::max(0.0, std::min(1.0, v));
        ctl[k] = v;
        if (gesture && k == I.gestureControl) v *= gesture->depth;
        for (const MoveRt& r : moves[k]) {
            const double x = r.exp ? r.lo * s88m::pow(r.hi / r.lo, v) : r.lo + (r.hi - r.lo) * v;
            if (r.lane >= 0) lanePos[size_t(r.lane)] = v;
            else *r.v = x;
        }
    }
    void setCoreB(double mB, double dB) {
        if (!zoneVoices.empty()) {
            if (activeZone >= 0 && activeZone < int(zoneVoices.size()))
                zoneVoices[size_t(activeZone)]->setCoreB(mB, dB);
            return;
        }
        if (ddspCached) {
            ddspCached->matterB = mB;
            ddspCached->driveB = dB;
        }
    }
    // Live ADSR wiring for Neural9 ("ddsp") exciters from the track's Sound view ENV panel (zero alloc)
    void setEnvelope(double aSec, double dSec, double sus01, double rSec) {
        if (!zoneVoices.empty()) {
            if (activeZone >= 0 && activeZone < int(zoneVoices.size()))
                zoneVoices[size_t(activeZone)]->setEnvelope(aSec, dSec, sus01, rSec);
            return;
        }
        if (ddspCached) {
            ddspCached->env.attack = aSec;
            ddspCached->env.decay = dSec;
            ddspCached->env.sustain = sus01;
            ddspCached->env.release = rSec;
        }
    }
    // the end each resonator is tuned for: the exciter on it (a reed's closed port, a jet's open one)
    // (an exciter that solves before one that needs none: a reed and a jet on one bore tune it for the reed)
    End endFor(int part) const {
        int found = -1;
        for (const JoinDesc& J : I.joins)
            for (size_t k = 0; k < J.ports.size(); ++k)
                if (J.ports[k].part == part && J.exciter >= 0 && (J.kind != JoinDesc::Between || k == 1)) {
                    if (!exciters[size_t(J.exciter)]->explicitEffort()) return exciters[size_t(J.exciter)]->end();
                    if (found < 0) found = J.exciter;
                }
        return found >= 0 ? exciters[size_t(found)]->end() : End::Open;
    }
    // the note: f the pitch asked; the tuning pass's correction for its key, the controls as they stand
    void noteOn(double f, double vel) {
        if (!zoneVoices.empty()) {
            const int note = int(std::lround(69.0 + 12.0 * s88m::log2(std::max(1.0, f) / 440.0)));
            int pick = 0;
            for (size_t i = 0; i < I.zones.size(); ++i) {
                if (note >= I.zones[i].lo && note <= I.zones[i].hi) { pick = int(i); break; }
            }
            activeZone = pick;
            zoneVoices[size_t(pick)]->reset();
            const double useHz = I.zones[size_t(pick)].pitchHz > 0 ? I.zones[size_t(pick)].pitchHz : f;
            zoneVoices[size_t(pick)]->noteOn(useHz, vel);
            return;
        }
        const double key = 69 + 12 * s88m::log2(std::max(1.0, f) / 440);
        f *= s88m::pow(2.0, -I.centsAt(key) / 1200);
        keyGain = s88m::pow(10.0, -I.dbAt(key) / 20);
        if (gesture) {
            gesture->runner.reset();
            gesture->depth = 1;
            gesture->left = 0;
            gestureDrive = I.soft + (I.loud - I.soft) * std::clamp(vel, 0., 1.);
        }
        for (size_t k = 0; k < moves.size(); ++k) setControl(k, ctl[k]);
        hz = f; t = 0; sinceOff = -1; damped = false;
        for (auto& p : parts) if (p) p->refresh(); // (a part no note tunes takes what its controls moved here)
        for (size_t i = 0; i < parts.size(); ++i) if (parts[i] && I.parts[i].tune && parts[i]->tuned()) { parts[i]->damp(false); parts[i]->tune(hz * I.parts[i].ratio, endFor(int(i))); }
        for (size_t i = 0; i < exciters.size(); ++i) if (exciters[i]) exciters[i]->tune(hz * I.parts[i].ratio);
        net.finish();
        const double drive = I.soft + (I.loud - I.soft) * std::max(0.0, std::min(1.0, vel));
        for (int p : I.players) exciters[size_t(p)]->on(drive);
        for (auto& r : radiators) if (r) r->noteOn(hz, drive);
        lane(0);
    }
    void noteOff() {
        if (!zoneVoices.empty()) {
            if (activeZone >= 0 && activeZone < int(zoneVoices.size())) zoneVoices[size_t(activeZone)]->noteOff();
            return;
        }
        for (int p : I.players) exciters[size_t(p)]->off();
        for (auto& r : radiators) if (r) r->noteOff();
        sinceOff = 0;
    }
    // a control, 0..1 over its range (a card's knob)
    bool control(const std::string& name, double v) {
        for (size_t k = 0; k < I.controls.size(); ++k) if (I.controls[k].name == name) { setControl(k, v); return true; }
        return false;
    }
    void lane(double time) {
        for (size_t li = 0; li < I.lanes.size(); ++li) {
            const LaneDesc& L = I.lanes[li];
            auto* vt = static_cast<VocalTract*>(parts[size_t(L.part)].get());
            if (L.pts.empty()) continue;
            if (L.byControl) { // its place along the points, 0..1: between two, between their shapes
                const double x = lanePos[li] * double(L.pts.size() - 1);
                const size_t k = std::min(L.pts.size() - 1, size_t(x));
                const LanePoint& a = L.pts[k];
                const LanePoint& b = L.pts[std::min(L.pts.size() - 1, k + 1)];
                const float fr = float(x - double(k));
                vt->vowel(a.q1 + (b.q1 - a.q1) * fr, a.q2 + (b.q2 - a.q2) * fr);
                vt->velumT = a.velum + (b.velum - a.velum) * fr;
            } else {
                size_t k = 0;
                while (k + 1 < L.pts.size() && L.pts[k + 1].t <= time) ++k;
                vt->vowel(L.pts[k].q1, L.pts[k].q2);
                vt->velumT = L.pts[k].velum;
            }
            if (time == 0) { vt->q1 = vt->tq1; vt->q2 = vt->tq2; vt->velum = vt->velumT; }
        }
    }
    double tick() { return tick(0.0, 0.0); }
    double tick(double extPm, double extExc) {
        if (!zoneVoices.empty()) {
            if (activeZone < 0 || activeZone >= int(zoneVoices.size())) return 0;
            return zoneVoices[size_t(activeZone)]->tick(extPm, extExc) * I.gain;
        }
        if (gesture && gesture->step(I.gestureRole, hz, gestureDrive, t, sinceOff < 0, sr))
            setControl(I.gestureControl, ctl[I.gestureControl]);
        if (fastDdspChain) {
            double o = ddspCached->effortMod(extPm, extExc);
            if (ddspCached->busFx < 0.5) {
                if (svfCached) o = svfCached->run(o);
                if (chorusCached) o = chorusCached->run(o);
            }
            t += 1.0 / sr;
            o *= I.gain * keyGain;
            dcy = o - dcx + dcR * dcy;
            dcx = o;
            return dcy;
        }
        if (!I.lanes.empty()) lane(t);
        if (sinceOff >= 0 && !damped && sinceOff >= long(I.damperDelay * sr)) {
            for (int d : I.dampers) if (parts[size_t(d)]) parts[size_t(d)]->damp(true);
            damped = true;
        }
        if (sinceOff >= 0) ++sinceOff;
        net.step(extExc);
        double o = 0;
        for (size_t i = 0; i < parts.size(); ++i) {
            if (parts[i]) {
                radOut[i] = parts[i]->out();
                if (!radiated[i]) o += radOut[i];
            } else if (radiators[i]) {
                radOut[i] = 0;
            }
        }
        for (size_t k = 0; k < I.radiate.size(); ++k) {
            const auto& rr = I.radiate[k];
            radIn[size_t(rr.second)] += radOut[size_t(rr.first)];
            if (!radLast[k]) continue;
            const double y = radiators[size_t(rr.second)]->run(radIn[size_t(rr.second)]);
            radIn[size_t(rr.second)] = 0;
            radOut[size_t(rr.second)] = y;
            if (!radiated[size_t(rr.second)]) o += y;
        }
        t += 1 / sr;
        // what is heard: the steady push of an exciter (a bow's force bends a bar, a breath fills a pipe) blocked below
        // 10 Hz, as air and an ear would
        o *= I.gain * keyGain;
        dcy = o - dcx + dcR * dcy;
        dcx = o;
        return dcy;
    }
};

// ---------------------------------------------------------------- the cost (Built.h: the engine prices a voice by it)
inline double estimateNs(const Instrument& I) {
    if (!I.zones.empty()) {
        double worst = 40;
        for (const auto& z : I.zones) if (z.inst) worst = std::max(worst, estimateNs(*z.inst));
        return worst + 10; // only one zone runs per polyphonic voice
    }
    auto held = [&](int part) { // an exciter on it that does not leave (blown, bowed, held)
        for (const JoinDesc& J : I.joins)
            if (J.exciter >= 0)
                for (const auto& r : J.ports)
                    if (r.part == part) {
                        const std::string& k = I.parts[size_t(J.exciter)].kind;
                        if (k != "hammer" && k != "mallet" && k != "plectrum") return true;
                    }
        return false;
    };
    bool hasDdsp = false;
    for (const auto& pt : I.parts) if (pt.kind == "ddsp") { hasDdsp = true; break; }
    double ns = hasDdsp ? 15 : 40; // optimized Neural9 fast-chain base overhead
    for (size_t i = 0; i < I.parts.size(); ++i) {
        const std::string& k = I.parts[i].kind;
        double c = 0;
        if (k == "string.modes" || k == "string.pickup") c = held(int(i)) ? 300 : 60;
        else if (k == "string.wave" || k == "string.bridged" || k == "string.tangent") c = 25;
        else if (k == "bar") c = held(int(i)) ? 50 : 25;
        else if (k == "tube" || k == "slide") c = 16;
        else if (k == "bore") c = 150;
        else if (k == "duct") c = 30;
        else if (k == "tract") c = 120;
        else if (k == "drum") c = 90;
        else if (k == "plate") c = 300;
        else if (k == "board") c = 20;
        else if (k == "plate.free") { double m = 72; for (const auto& kv : I.parts[i].set) if (kv.first == "modes") m = kv.second; c = 20 + 1.6 * m; }
        else if (k == "pipe") c = 14;
        else if (k == "string.prepared") c = 45;
        else if (k == "bolt") c = 8;
        else if (k == "slap") c = 8;
        else if (k == "wind") c = 60;
        else if (k == "rattle") c = 60;
        else if (k == "room") c = 30;
        else if (k == "bus") c = 2;
        else if (k == "hammer" || k == "mallet") c = 15;
        else if (k == "plectrum") c = 15;
        else if (k == "tangent") c = 240;
        else if (k == "reed" || k == "lips" || k == "fold") c = 25;
        else if (k == "folds") c = 60;
        else if (k == "bow") c = 15;
        else if (k == "jet" || k == "jet.flute") c = 50;
        else if (k == "glottis") c = 20;
        else if (k == "osc.blep") c = 8;
        else if (k == "osc.supersaw") c = 24;
        else if (k == "osc.fm") c = 10;
        else if (k == "osc.noise") c = 6;
        else if (k == "ddsp") c = 5;
        else if (k == "body") c = 10;
        else if (k == "air") c = 2;
        else if (k == "bell") c = 5;
        else if (k == "pickup") c = 10;
        else if (k == "filter.ladder") c = 6;
        else if (k == "filter.svf") c = 2;
        else if (k == "shaper.fold") c = 8;
        else if (k == "chorus.ens") c = 2;
        ns += c;
    }
    for (const JoinDesc& J : I.joins) ns += J.kind == JoinDesc::Bridge ? 10.0 * double(J.ports.size()) : 3.0;
    if (!I.lanes.empty()) ns += 5;
    return ns;
}

} // namespace inst
} // namespace s88
