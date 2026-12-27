// Song version 4 to 5: the eight fixed sends (song.fx, song.fxOrder) and the four groups become buses (song.buses). The same,
// step for step, as ui/os/doc/sends-to-buses.js, whose head says what becomes what; tests/fixtures/v5 holds both to it.
#include "Model.h"
#include <algorithm>
#include <array>
#include <cmath>
#include <map>
#include "Maths.h"

namespace s88 {
namespace {
constexpr int SENDS = 8, GROUPS = 4;
constexpr double WET = 1.4; // (a send came back at 1.4 of its return)
const char* const COLOURS[8] = { "TEAL", "SKY", "PURPLE", "PINK", "RED", "ORANGE", "YELLOW", "GREEN" };
const std::pair<const char*, const char*> NAMES[] = { { "HALL", "Hall" }, { "PLATE", "Plate" }, { "ROOM", "Room" }, { "GATED", "Gated" }, { "SHIMMER", "Shimmer" }, { "REVERSE", "Reverse" },
    { "ECHO", "Echo" }, { "PING-PONG", "Ping-pong" }, { "TAPE ECHO", "Tape echo" }, { "ENSEMBLE", "Ensemble" }, { "FLANGER", "Flanger" }, { "PHASER", "Phaser" }, { "CRUSHER", "Crusher" }, { "DRIVE", "Drive" },
    { "SPRING", "Spring" }, { "HARMONIZER", "Harmonizer" }, { "ROTARY", "Rotary" }, { "SPACE", "Space" }, { "RESONATOR", "Resonator" } };
const char* nameOf(const std::string& type) { for (const auto& n : NAMES) if (type == n.first) return n.second; return nullptr; }
double held(double x, double a, double b) { return x < a ? a : x > b ? b : x; }
double rounded(double x) { return std::floor(x * 1000 + 0.5) / 1000; }
double dB(double x) { return 20 * s88m::log10(x); }

Json effect(const Json& f, const std::string& type) {
    double p[4];
    for (int k = 0; k < 4; ++k) p[k] = held(f["p"][k].num(50), 0, 100);
    const double boost = held(f["boost"].num(0), 0, 24), div = std::trunc(f["div"].num(0));
    const bool synced = std::fabs(f["sync"].num(0)) > 0;
    Json x = Json::object();
    x.set("type", type); x.set("p", Json::array()); x.set("mix", 100);
    double gain = boost;
    if (type == "ECHO" || type == "PING-PONG" || type == "TAPE ECHO") { if (synced) p[0] = div; else x.set("sync", 0); }
    else if (synced) { x.set("sync", 1); x.set("div", div); }
    if (type == "DRIVE") {
        const double d = 1 + p[0] / 10;
        gain += dB(WET * WET * (1 - 0.3 * p[2] / 100) * std::sqrt(d) / 2.56);
        p[0] = p[0] * 10 / 24; p[1] = (700 + 150 * p[1]) / 160; p[2] = 0;
    } else if (type == "CRUSHER") {
        gain += dB(WET);
        p[0] = 100 - 100 * (1 + std::floor((100 - p[0]) / 10 + 0.5)) / 14; p[1] *= std::sqrt(24. / 31); p[2] = std::min(100., p[2] * 10 / 6); p[3] = (200 + 160 * p[3]) / 170;
    } else if (type == "ENSEMBLE") gain += dB(WET / 0.45);
    else if (type == "FLANGER" || type == "PHASER") gain += dB(WET / 0.7);
    else if (type == "SPRING" || type == "HARMONIZER" || type == "ROTARY" || type == "SPACE" || type == "RESONATOR") gain += dB(WET);
    for (double v : p) x.find("p")->push(rounded(held(v, 0, 100)));
    if (std::fabs(rounded(gain)) > 0) x.set("gain", rounded(gain));
    return x;
}

struct Moves {
    std::array<int, SENDS> to {}; // the bus each send is now
    std::vector<int> on;
    int n = 0;
    std::string letter(char l) const { return std::string(1, char('A' + to[size_t(l - 'A')])); }
    std::string word(const std::string& v) const {
        const auto is = [](char c) { return c >= 'A' && c <= 'H'; };
        if (v.size() == 6 && v.compare(0, 5, "SEND ") == 0 && is(v[5])) return "SEND " + letter(v[5]);
        if (v.size() == 7 && v.compare(0, 3, "FX ") == 0 && is(v[3]) && v[4] == ' ' && v[5] == 'P' && v[6] >= '1' && v[6] <= '4') return "FX " + letter(v[3]) + v.substr(4);
        if (v.size() == 4 && v.compare(0, 3, "FX ") == 0 && is(v[3])) return "FX " + letter(v[3]);
        if (const size_t at = v.find(" SEND "); v.compare(0, 4, "PAD ") == 0 && at != std::string::npos && at > 4 && at + 7 == v.size() && is(v[at + 6]) && v.find_first_not_of("0123456789", 4) == at) return v.substr(0, at + 6) + letter(v[at + 6]);
        if (v.size() == 6 && v.compare(0, 5, "FEED ") == 0 && is(v[5])) return "OFF";
        return v;
    }
    void sends(Json* o) const {
        if (o == nullptr || !o->isObject()) return;
        for (const char* key : { "sends", "sendPre" }) {
            Json* a = o->find(key);
            if (a == nullptr || !a->isArray()) continue;
            Json now = Json::array();
            for (int k = 0; k < n; ++k) now.push(0);
            for (int k : on) now.at(size_t(to[size_t(k)])) = (*a)[k].num(0);
            *a = now;
        }
    }
    void walk(Json& o) const {
        if (o.isArray()) { for (Json& v : o.items()) if (v.size()) walk(v); return; }
        if (!o.isObject()) return;
        for (auto& [k, v] : o.members()) { if (v.isString()) { if (k == "dst" || k == "dest") v = word(v.str()); } else if (v.size()) walk(v); }
    }
};
} // namespace

Json sendsToBuses(Json s) {
    if (s["buses"].isArray()) return s; // (it has them already)
    std::vector<Json> groups, slots;
    for (const Json& g : s["groups"].items()) if (g.isObject() && groups.size() < GROUPS) groups.push_back(g);
    for (const Json& f : s["fx"].items()) if (slots.size() < SENDS) slots.push_back(f);
    while (slots.size() < SENDS) slots.push_back(Json());
    const auto type = [&](int k) { const std::string t = slots[size_t(k)]["type"].str(""), n = t == "DIMENSION" ? "SPACE" : t; return nameOf(n) ? n : std::string(); };
    Moves m;
    const int G = int(groups.size());
    std::vector<int> off;
    for (int k = 0; k < SENDS; ++k) (type(k).empty() ? off : m.on).push_back(k);
    for (size_t i = 0; i < m.on.size(); ++i) m.to[size_t(m.on[i])] = G + int(i);
    for (size_t i = 0; i < off.size(); ++i) m.to[size_t(off[i])] = G + int(m.on.size() + i);
    m.n = G + int(m.on.size());
    if (Json* tracks = s.find("tracks"); tracks && tracks->isArray())
        for (Json& t : tracks->items()) {
            if (!t.isObject()) continue;
            m.sends(&t);
            const auto kit = [&](Json& of) { if (Json* k = of.isObject() ? of.find("kit") : nullptr; k && k->isArray()) for (Json& p : k->items()) if (p.isObject()) m.sends(p.find("strip")); };
            kit(t);
            if (Json* q = t.find("sounds"); q && q->isArray()) for (Json& of : q->items()) kit(of);
        }
    for (Json& g : groups) m.sends(&g);
    m.sends(s.find("tapeTable"));
    std::vector<int> order;
    for (const Json& k : s["fxOrder"].items()) if (const int q = k.integer(-1); q >= 0 && q < SENDS && std::find(order.begin(), order.end(), q) == order.end()) order.push_back(q);
    for (int k = 0; k < SENDS; ++k) if (std::find(order.begin(), order.end(), k) == order.end()) order.push_back(k);
    std::map<std::string, int> said;
    std::vector<Json> made;
    for (size_t i = 0; i < m.on.size(); ++i) {
        const int k = m.on[i];
        const Json& f = slots[size_t(k)];
        std::string name = nameOf(type(k));
        if (const int q = ++said[name]; q > 1) name += " " + std::to_string(q);
        Json b = Json::object(), row = Json::array();
        b.set("name", name); b.set("color", COLOURS[(size_t(G) + i) % 8]); b.set("level", held(f["ret"].num(0), 0, 100));
        row.push(effect(f, type(k))); b.set("inserts", row);
        int next = -1;
        for (size_t at = size_t(std::find(order.begin(), order.end(), k) - order.begin()) + 1; at < order.size() && next < 0; ++at) if (!type(order[at]).empty()) next = order[at];
        const double feed = held(f["feed"].num(0), 0, 100);
        if (next >= 0 && feed > 0) {
            Json sends = Json::array(), pre = Json::array();
            for (int q = 0; q < m.n; ++q) { const bool it = q == m.to[size_t(next)]; sends.push(it ? rounded(feed / (WET * s88m::pow(10.0, held(f["boost"].num(0), 0, 24) / 20))) : 0.0); pre.push(it ? 1 : 0); }
            b.set("sends", sends); b.set("sendPre", pre);
        }
        made.push_back(b);
    }
    Json buses = Json::array();
    for (size_t i = 0; i < groups.size(); ++i) { if (!groups[i]["color"].isString()) groups[i].set("color", COLOURS[i % 8]); if (!groups[i]["level"].isNumber()) groups[i].set("level", 80.0); buses.push(groups[i]); }
    for (const Json& b : made) buses.push(b);
    s.set("buses", buses);
    for (const char* k : { "tracks", "scenes", "perform" }) if (Json* o = s.find(k)) m.walk(*o);
    if (Json* a = s.find("automation"); a && a->isArray())
        for (Json& lane : a->items()) {
            Json* g = lane.isObject() ? lane.find("target") : nullptr;
            if (g == nullptr || !g->isObject()) continue;
            const std::string module = (*g)["module"].str(""), param = (*g)["param"].str("");
            if (module == "send") {
                const int b = m.to[size_t(std::clamp((*g)["k"].integer(0), 0, SENDS - 1))];
                g->set("module", "bus"); g->set("k", b);
                if (param == "send_feed") {
                    int at = -1;
                    if (b - G >= 0 && b - G < int(made.size())) { const Json& of = made[size_t(b - G)]["sends"]; for (size_t q = 0; q < of.size() && at < 0; ++q) if (of[q].num(0) > 0) at = int(q); }
                    g->set("param", "bus_send" + std::string(1, char('A' + std::max(0, at)))); g->set("lo", rounded((*g)["lo"].num(0) / WET)); g->set("hi", rounded((*g)["hi"].num(100) / WET));
                } else g->set("param", "bus_level");
            } else if (module.empty() && param.size() == 5 && param.compare(0, 4, "send") == 0 && param[4] >= 'A' && param[4] <= 'H') g->set("param", "send" + m.letter(param[4]));
        }
    const auto drop = [](Json& o, std::initializer_list<const char*> keys) {
        auto& all = o.members();
        all.erase(std::remove_if(all.begin(), all.end(), [&](const auto& e) { return std::any_of(keys.begin(), keys.end(), [&](const char* k) { return e.first == k; }); }), all.end());
    };
    // (what a console put there and what was there before it: the rooms it has now are the song's)
    const auto forget = [&](Json& o) { if (Json* w = o.isObject() ? o.find("mixWas") : nullptr; w && w->isObject()) for (const char* k : { "was", "set" }) if (Json* of = w->find(k); of && of->isObject()) drop(*of, { "fx", "sends", "strips" }); };
    forget(s);
    if (Json* t = s.find("tracks"); t && t->isArray()) for (Json& tr : t->items()) forget(tr);
    drop(s, { "fx", "fxOrder", "fxPin", "groups" });
    return s;
}

} // namespace s88
