// The list of units (Unit.h), what they declare as JSON, and the little maths they share.
#include "Unit.h"
#include "UnitFx.h"
#include "UnitList.h" // (S88_UNITS, written as the engine is built)
#include "Maths.h"
#include <algorithm>
#include <cmath>
#include <map>

namespace s88 {
namespace unit {

const std::vector<const Decl*>& kindDecls(); // UnitsKind.cpp
const std::vector<const Decl*>& partDecls(); // UnitsPart.cpp

#define S88_UNIT_DECL(name) const Decl& name();
S88_UNITS(S88_UNIT_DECL)
#undef S88_UNIT_DECL

const std::vector<const Decl*>& all() {
    static const std::vector<const Decl*> list = [] {
        std::vector<const Decl*> v;
#define S88_UNIT_LIST(name) v.push_back(&name());
        S88_UNITS(S88_UNIT_LIST)
#undef S88_UNIT_LIST
        for (const Decl* d : partDecls()) v.push_back(d);
        for (const Decl* d : kindDecls()) v.push_back(d);
        for (const Decl* d : fxDecls()) v.push_back(d);
        return v;
    }();
    return list;
}
const Decl* find(const std::string& name) {
    static const std::map<std::string, const Decl*> by = [] { std::map<std::string, const Decl*> m; for (const Decl* d : all()) m[d->name] = d; return m; }();
    const auto it = by.find(name);
    return it == by.end() ? nullptr : it->second;
}

float toNorm(const In& i, float v) {
    if (i.curve == Curve::Log) return float(s88m::log(double(std::max(i.lo, std::min(i.hi, v)) / i.lo)) / s88m::log(double(i.hi / i.lo)));
    return i.hi > i.lo ? (v - i.lo) / (i.hi - i.lo) : 0;
}
float fromNorm(const In& i, float n) {
    const float x = n < 0 ? 0 : n > 1 ? 1 : n;
    if (i.curve == Curve::Log) return x <= 0 ? i.lo : x >= 1 ? i.hi : float(i.lo * s88m::exp(double(x) * s88m::log(double(i.hi / i.lo))));
    return i.lo + (i.hi - i.lo) * x;
}
double tanPi(double c) {
    if (c <= 0) return 0;
    const double x = 1.57079632679489661923 * (c > .4999 ? .4999 : c), y = x * x; // half the angle: at most pi / 4
    const double s = x * (1 - y / 6 * (1 - y / 20 * (1 - y / 42 * (1 - y / 72 * (1 - y / 110)))));
    const double k = 1 - y / 2 * (1 - y / 12 * (1 - y / 30 * (1 - y / 56 * (1 - y / 90 * (1 - y / 132)))));
    return 2 * s * k / (k * k - s * s);
}

Json describe() {
    static const char* const lives[3] = { "note", "player", "instrument" };
    Json out = Json::array();
    for (const Decl* d : all()) {
        Json j = Json::object(), in = Json::array(), o = Json::array(), p = Json::array();
        j.set("name", d->name); j.set("tip", d->tip); j.set("life", lives[int(d->life)]); j.set("slots", d->need.slots); j.set("unison", d->need.unison); j.set("heard", d->need.heard);
        for (const In& i : d->in) {
            Json q = Json::object();
            q.set("name", i.name); q.set("unit", i.unit); q.set("lo", double(i.lo)); q.set("hi", double(i.hi)); q.set("def", double(i.def));
            q.set("rate", i.rate == Rate::Audio ? "audio" : "control"); q.set("curve", i.curve == Curve::Log ? "log" : "lin"); q.set("tip", i.tip);
            in.push(q);
        }
        for (const Out& i : d->out) { Json q = Json::object(); q.set("name", i.name); q.set("tip", i.tip); o.push(q); }
        for (const Port& i : d->port) { Json q = Json::object(); q.set("name", i.name); q.set("tip", i.tip); q.set("domain", i.domain == Domain::Mech ? "mech" : "acoustic"); q.set("role", i.role == Role::Line ? "line" : "law"); p.push(q); }
        j.set("in", in); j.set("out", o); j.set("port", p);
        out.push(j);
    }
    return out;
}

} // namespace unit
} // namespace s88
