// THE INSTRUMENT GRAPH (docs/INSTRUMENT.md 10): a modelled instrument as data, the parts the engine provides, the
// joins between them, their values (which are fitted, which are the card's controls), the shape lane, and how a player
// plays it; and the assembler that turns the data into a running voice. A script (SPL) produces the data; the engine
// would read it when the song loads (off the audio thread: every part sized and tuned here, nothing allocated while a
// voice plays except where noted). Standalone: not wired into the engine's kinds, presets, UI or wasm.
//
//   Instrument::load(json, &err)   the description, checked: unknown kinds, parameters, ports and joins are errors
//   Voice v(inst, sr)              the parts built and joined
//   v.noteOn(hz, velocity) / v.noteOff() / v.tick() / v.control(name, 0..1) / v.lane time from the note's start
#pragma once
#include "Json.h"
#include "PortNet.h"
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
    if (k == "board") return std::make_unique<Board>();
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
    if (k == "glottis") return std::make_unique<GlottisSource>();
    return nullptr;
}
struct NoRadiator : Radiator { void prepare(double) override {} double run(double in) override { return in; } };
inline std::unique_ptr<Radiator> makeRadiator(const std::string& k) {
    if (k == "body") return std::make_unique<Body>();
    if (k == "bell") return std::make_unique<Bell>();
    if (k == "pickup") return std::make_unique<Pickup>();
    if (k == "none") return std::make_unique<NoRadiator>();
    return nullptr;
}
inline bool isExciter(const std::string& k) { return makeExciter(k) != nullptr; }
inline bool isRadiator(const std::string& k) { return makeRadiator(k) != nullptr; }

// a part's named parameter set by name (its params(): name, unit, physical range); false if no such name or outside it
template <class P> bool setParam(P& p, const std::string& name, double v, std::string* err) {
    Param ps[16];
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
// the same for radiators (they have no params(): their few values by name here)
inline bool setRadiatorParam(Radiator& r, const std::string& name, double v) {
    if (auto* b = dynamic_cast<Bell*>(&r)) { if (name == "cutoff") { b->fc = v; return true; } }
    if (auto* p = dynamic_cast<Pickup*>(&r)) { if (name == "distance") { p->d0 = v; return true; } if (name == "resonance") { p->fres = v; return true; } }
    if (auto* b = dynamic_cast<Body*>(&r)) { if (name == "direct") { b->direct = v; return true; } }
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
struct ControlDesc { std::string name; int part = -1; std::string param; double lo = 0, hi = 1; bool exp = false; };
struct LanePoint { double t; float q1, q2; double velum; };
struct LaneDesc { std::string name; int part = -1; std::vector<LanePoint> pts; bool perNote = true; };

struct Instrument {
    std::string name;
    std::vector<PartDesc> parts;    // exciters, resonators and radiators alike, by id
    std::vector<JoinDesc> joins;
    std::vector<std::pair<int, int>> radiate; // (resonator part, radiator part)
    std::vector<int> players;       // the exciters a note starts and stops
    std::vector<int> dampers;       // the resonators damped on release
    double soft = 0.3, loud = 1.0, damperDelay = 0.0, gain = 1;
    std::vector<ControlDesc> controls;
    std::vector<LaneDesc> lanes;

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
        I = Instrument();
        I.name = j["instrument"].str("(unnamed)");
        I.gain = j["gain"].num(1);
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
                if (auto ra = makeRadiator(d.kind)) { if (!setRadiatorParam(*ra, nm, v)) { if (err) *err = d.id + ": no parameter " + nm; return false; } return true; }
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
                if (jn.has("on")) { PortRef r; if (!res(jn["on"].str(""), r)) return false; J.kind = JoinDesc::Excite; J.ports.push_back(r); }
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
            if (a < 0 || b < 0 || !makePart(I.parts[size_t(a)].kind) || !isRadiator(I.parts[size_t(b)].kind)) { if (err) *err = "radiate: from a resonator to a radiator"; return false; }
            I.radiate.push_back({ a, b });
        }
        const Json& pl = j["play"];
        for (const Json& e : pl["exciters"].items()) { const int i = I.find(e.str("")); if (i < 0 || !isExciter(I.parts[size_t(i)].kind)) { if (err) *err = "play: no exciter " + e.str(""); return false; } I.players.push_back(i); }
        for (const Json& e : pl["dampers"].items()) { const int i = I.find(e.str("")); if (i < 0) { if (err) *err = "play: no part " + e.str(""); return false; } I.dampers.push_back(i); }
        if (I.players.empty()) { if (err) *err = "play: no exciters"; return false; }
        I.soft = pl["soft"].num(0.3); I.loud = pl["loud"].num(1.0); I.damperDelay = pl["release"].num(0);
        for (const Json& c : j["controls"].items()) {
            ControlDesc C;
            C.name = c["name"].str(""); C.part = I.find(c["part"].str("")); C.param = c["param"].str("");
            C.lo = c["lo"].num(0); C.hi = c["hi"].num(1); C.exp = c["curve"].str("linear") == "exp";
            if (C.part < 0 || C.name.empty()) { if (err) *err = "control " + C.name + ": no part"; return false; }
            std::string e;
            const PartDesc& d = I.parts[size_t(C.part)];
            bool okp = false;
            if (auto pr = makePart(d.kind)) okp = setParam(*pr, C.param, C.lo, &e) && setParam(*pr, C.param, C.hi, &e);
            else if (auto ex = makeExciter(d.kind)) okp = setParam(*ex, C.param, C.lo, &e) && setParam(*ex, C.param, C.hi, &e);
            if (!okp) { if (err) *err = "control " + C.name + ": " + e; return false; }
            I.controls.push_back(C);
        }
        for (const Json& l : j["lanes"].items()) {
            LaneDesc L;
            L.name = l["name"].str("");
            L.part = I.find(l["part"].str(""));
            if (L.part < 0 || I.parts[size_t(L.part)].kind != "tract") { if (err) *err = "lane " + L.name + ": a lane moves a tract"; return false; }
            for (const Json& p : l["points"].items()) {
                LanePoint P{ p[0].num(0), 0, 0, p.size() > 2 ? p[2].num(0) : 0 };
                if (p[1].isString()) { if (!vowelQ(p[1].str(), P.q1, P.q2)) { if (err) *err = "lane: no vowel " + p[1].str(); return false; } }
                else { P.q1 = float(p[1][0].num(0)); P.q2 = float(p[1][1].num(0)); }
                L.pts.push_back(P);
            }
            I.lanes.push_back(L);
        }
        return true;
    }
};

// ---------------------------------------------------------------- the running voice

struct Voice {
    const Instrument& I;
    double sr;
    std::vector<std::unique_ptr<Part>> parts;          // by the description's index (null where it is not a resonator)
    std::vector<std::unique_ptr<Exciter>> exciters;    // likewise
    std::vector<std::unique_ptr<Radiator>> radiators;  // likewise
    std::vector<char> radiated;
    std::vector<int> netIndex;                         // the description's index -> the net's part index
    Net net;
    double hz = 261.63, t = 0;
    long sinceOff = -1;
    bool damped = false;

    Voice(const Instrument& ins, double rate) : I(ins), sr(rate) {
        const size_t n = I.parts.size();
        parts.resize(n); exciters.resize(n); radiators.resize(n);
        radiated.assign(n, 0); netIndex.assign(n, -1);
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
                exciters[i] = std::move(x);
            } else if (auto r = makeRadiator(d.kind)) {
                for (auto& kv : d.set) setRadiatorParam(*r, kv.first, kv.second);
                r->prepare(sr);
                radiators[i] = std::move(r);
            }
        }
        for (auto& rr : I.radiate) radiated[size_t(rr.first)] = 1;
        // a waveguide string whose bridge end is joined to something is tied there (its end a port, not its own loss)
        for (const JoinDesc& J : I.joins)
            if (J.kind == JoinDesc::Tie || J.kind == JoinDesc::Junction || J.kind == JoinDesc::Bridge)
                for (auto& r : J.ports)
                    if (auto* w = dynamic_cast<WString2*>(parts[size_t(r.part)].get())) if (r.port == 1) w->tied = true;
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
    }
    // the end each resonator is tuned for: the exciter on it (a reed's closed port, a jet's open one)
    End endFor(int part) const {
        for (const JoinDesc& J : I.joins)
            for (size_t k = 0; k < J.ports.size(); ++k)
                if (J.ports[k].part == part && J.exciter >= 0 && (J.kind != JoinDesc::Between || k == 1)) return exciters[size_t(J.exciter)]->end();
        return End::Open;
    }
    void noteOn(double f, double vel) {
        hz = f; t = 0; sinceOff = -1; damped = false;
        for (size_t i = 0; i < parts.size(); ++i) if (parts[i] && I.parts[i].tune && parts[i]->tuned()) { parts[i]->damp(false); parts[i]->tune(hz * I.parts[i].ratio, endFor(int(i))); }
        for (size_t i = 0; i < exciters.size(); ++i) if (exciters[i]) exciters[i]->tune(hz * I.parts[i].ratio);
        net.finish();
        const double drive = I.soft + (I.loud - I.soft) * std::max(0.0, std::min(1.0, vel));
        for (int p : I.players) exciters[size_t(p)]->on(drive);
        lane(0);
    }
    void noteOff() {
        for (int p : I.players) exciters[size_t(p)]->off();
        sinceOff = 0;
    }
    // a control, 0..1 over its range (a card's knob)
    bool control(const std::string& name, double v) {
        for (const ControlDesc& C : I.controls) if (C.name == name) {
            const double x = C.exp ? C.lo * std::pow(C.hi / C.lo, v) : C.lo + (C.hi - C.lo) * v;
            if (parts[size_t(C.part)]) return setParam(*parts[size_t(C.part)], C.param, x, nullptr);
            if (exciters[size_t(C.part)]) return setParam(*exciters[size_t(C.part)], C.param, x, nullptr);
        }
        return false;
    }
    void lane(double time) {
        for (const LaneDesc& L : I.lanes) {
            auto* vt = static_cast<VocalTract*>(parts[size_t(L.part)].get());
            if (L.pts.empty()) continue;
            size_t k = 0;
            while (k + 1 < L.pts.size() && L.pts[k + 1].t <= time) ++k;
            vt->vowel(L.pts[k].q1, L.pts[k].q2);
            vt->velumT = L.pts[k].velum;
            if (time == 0) { vt->q1 = vt->tq1; vt->q2 = vt->tq2; vt->velum = vt->velumT; }
        }
    }
    double tick() {
        if (!I.lanes.empty()) lane(t);
        if (sinceOff >= 0 && !damped && sinceOff >= long(I.damperDelay * sr)) {
            for (int d : I.dampers) if (parts[size_t(d)]) parts[size_t(d)]->damp(true);
            damped = true;
        }
        if (sinceOff >= 0) ++sinceOff;
        net.step();
        double o = 0;
        for (size_t i = 0; i < parts.size(); ++i) if (parts[i] && !radiated[i]) o += parts[i]->out();
        for (auto& rr : I.radiate) o += radiators[size_t(rr.second)]->run(parts[size_t(rr.first)]->out());
        t += 1 / sr;
        return o * I.gain;
    }
};

} // namespace inst
} // namespace s88
