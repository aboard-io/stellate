// SPDX-License-Identifier: MIT
#pragma once
// The song and motion rules are shared with the original shell. Only control
// threads edit a Studio. Render consumes the engine's published snapshots.
#include <functional>
#include <utility>
#include <unordered_map>
#include <cstdio>
#include <cctype>
#include <chrono>
#include "Json.h"
#include "Studio.h"
#include "RomNeeds.h"
#include "Net.h"
#include "Insert.h"
#include "Taps.h"
#include "WestDistributor.h"
#include <algorithm>
#include <array>
#include <atomic>
#include <bitset>
#include <cmath>
#include <cstring>
#include <deque>
#include <map>
#include <memory>
#include <mutex>
#include <string_view>
#include <thread>
namespace native { bool isMain(); }
#include <vector>

namespace {
using s88::Json;

std::string resource(const char *name);
/** a step into AT: a name, a number, or { id }: the item with that id */
const Json *step(const Json *at, const Json &k) {
    if (k.isNumber()) {
        const int i = k.integer();
        return at->isArray() && i >= 0 && size_t(i) < at->size() ? &(*at)[size_t(i)] : nullptr;
    }
    if (k.isObject()) {
        if (at->isArray())
            for (const auto &x : at->items())
                if (x["id"].num(-1) == k["id"].num())
                    return &x;
        return nullptr;
    }
    return at->isObject() && at->has(k.str()) ? &(*at)[k.str()] : nullptr;
}
const Json *find(const Json &root, const Json &path) {
    const Json *at = &root;
    for (const auto &k : path.items())
        if (at = step(at, k); at == nullptr)
            return nullptr;
    return at;
}
/** VALUE put at PATH in ROOT, where the last name may be new. False: there is no such place */
bool put(Json &root, const Json &path, Json value) {
    Json *at = &root;
    for (size_t i = 0; i < path.size(); ++i) {
        if (i + 1 == path.size() && path[i].isString() && at->isObject()) {
            at->set(path[i].str(), std::move(value));
            return true;
        }
        at = const_cast<Json *>(step(at, path[i]));
        if (at == nullptr)
            return false;
    }
    *at = std::move(value);
    return true;
}
/** whether PATH leads to, or through, what WHOLE leads to: how much of it is left, or -1 */
int restOf(const Json &whole, const Json &path) {
    if (whole.size() > path.size())
        return -1;
    for (size_t i = 0; i < whole.size(); ++i)
        if (whole[i].isNumber() ? whole[i].num() != path[i].num(-1) : whole[i].str() != path[i].str())
            return -1;
    return int(path.size() - whole.size());
}

/** a number that is whole but for the arithmetic, whole */
double whole(double v) {
    const double n = std::round(v);
    return std::fabs(v - n) < 1e-6 ? n : v;
}

// A parameter and what it moves: plugins/ui/moves.js says the same to the page and to plugins/bake.mjs, and
// what each part is
struct Move {                // one place of the song that a parameter moves
    Json path, sub;          // (sub: inside a text of the song that is JSON itself, the Drone Lab's)
    std::vector<double> t;   // its value at even steps from 0 to 1
    std::vector<Json> words; // (or what is written there for each choice: a word, or a list)
    Json by;                 // ({ of, most }: how far it goes depends on what is written at OF)
    Json rest;               // what it is where the song does not say
    bool as = false;         // between the ends of T it goes the parameter's own way
};
std::vector<Move> movesOf(const Json &sets) {
    std::vector<Move> out;
    for (const auto &s : sets.items()) {
        Move m{s["path"], s["sub"], {}, {}, s["by"], s["or"], s.has("as")};
        for (const auto &v : s["t"].items())
            m.t.push_back(v.num());
        for (const auto &w : s["words"].items())
            m.words.push_back(w);
        out.push_back(std::move(m));
    }
    return out;
}

struct Knob {
    int slot = -1, wave = -1, shift = 0;
    std::vector<std::pair<double,std::string>> marks;
    std::string id, key, name, brief, group, unit, none;
    int since = 1; // (which list of parameters it came with: an Audio Unit's host asks)
    double lo = 0, hi = 1;
    int curve = 0; // 0 even, 1 by octaves, 2 by squares, 3 by cubes
    int steps = 0; // (how many places it has, or 0: it turns freely)
    std::vector<std::string> names;
    std::vector<Move> moves;
    double real(double x) const {
        return curve == 1   ? lo * std::pow(hi / lo, x)
               : curve == 2 ? lo + (hi - lo) * x * x
               : curve == 3 ? lo + (hi - lo) * x * x * x
                            : lo + (hi - lo) * x;
    }
    double norm(double v) const {
        v = std::clamp(v, std::min(lo, hi), std::max(lo, hi));
        return curve == 1   ? std::log(v / lo) / std::log(hi / lo)
               : curve == 2 ? std::sqrt((v - lo) / (hi - lo))
               : curve == 3 ? std::cbrt((v - lo) / (hi - lo))
                            : (v - lo) / (hi - lo);
    }
    double snap(double x) const {
        x = std::clamp(x, 0., 1.);
        return steps > 1 ? std::round(x * (steps - 1)) / (steps - 1) : x;
    }
    /** what is written at M when it is at X. FROM: the thing M.sub is in */
    Json value(const Move &m, double x, const Json &from) const {
        x = snap(x);
        if (!m.words.empty())
            return m.words[size_t(std::lround(x * double(m.words.size() - 1)))];
        if (m.t.size() < 2) return {};
        if (const double most = reach(m, from); most > 0)
            return Json(std::round(x * most));
        if (m.as)
            x = (real(x) - lo) / (hi - lo);
        const double p = std::clamp(x, 0., 1.) * double(m.t.size() - 1);
        const size_t i = std::min(size_t(p), m.t.size() - 2);
        return Json(whole(m.t[i] + (m.t[i + 1] - m.t[i]) * (p - double(i))));
    }
    /** where it is when V is written at M, or -1 when that does not say */
    double where(const Move &m, const Json &v, const Json &from) const {
        if (!m.words.empty()) {
            for (size_t i = 0; i < m.words.size(); ++i)
                if (v.isString() ? v.str() == m.words[i].str() : v.dump() == m.words[i].dump())
                    return double(i) / double(m.words.size() - 1);
            return -1;
        }
        if (!v.isNumber())
            return -1;
        const double n = v.num();
        if (const double most = reach(m, from); most > 0)
            return std::clamp(n / most, 0., 1.);
        double best = 0, off = 1e300;
        for (size_t i = 0; i + 1 < m.t.size(); ++i) {
            const double a = m.t[i], b = m.t[i + 1], x = a == b ? 0 : std::clamp((n - a) / (b - a), 0., 1.),
                         e = std::fabs(a + (b - a) * x - n);
            if (e < off - 1e-12) {
                off = e;
                best = (double(i) + x) / double(m.t.size() - 1);
            }
        }
        return m.as ? norm(lo + best * (hi - lo)) : best;
    }
    std::string text(double x) const {
        x = snap(x);
        const double v = real(x), a = std::floor(std::fabs(v) * 1e4 + .5) / 1e4;
        const std::string plus = lo < 0 && std::atof(fixed(v, 2).c_str()) > 0 ? "+" : "";
        if (!marks.empty()) {
            const auto distance = [v](const auto &q){return std::abs(q.first-v);};
            return std::min_element(marks.begin(),marks.end(),[&](auto &a,auto &b){
                return distance(a)<distance(b);
            })->second;
        }
        if (names.size() > 0)
            return names[std::clamp(int(std::lround(v - lo)), 0, int(names.size()) - 1)];
        if (!none.empty() && std::lround(v) == 0)
            return none;
        if (unit == "keys") {
            const int k = int(std::lround(v));
            return NOTES[k % 12] + std::to_string(k / 12 - 1);
        }
        if (unit == "pan") {
            const int k = int(std::lround(a));
            return k ? (v < 0 ? "L " : "R ") + std::to_string(k) : std::string("Center");
        }
        if (unit == "s" || unit == "ms") {
            const double m = unit == "s" ? v * 1000 : v;
            return m == 0       ? "0 ms"
                   : m < 10     ? fixed(m, 1) + " ms"
                   : m < 1000   ? fixed(m, 0) + " ms"
                   : m < 10000  ? fixed(m / 1000, 2) + " s"
                   : m < 120000 ? fixed(m / 1000, 1) + " s"
                                : fixed(m / 60000, 1) + " min";
        }
        if (unit == "Hz")
            return a >= 1000 ? fixed(v / 1000, 2) + " kHz"
                             : fixed(v, a >= 100  ? 0
                                        : a >= 10 ? 1
                                        : a >= 1  ? 2
                                                  : 3) +
                                   " Hz";
        const std::string after = unit.empty() ? std::string() : " " + unit;
        if (steps > 0)
            return (lo < 0 && v > 0 ? "+" : "") + fixed(v, 0) + after;
        if (unit == "%")
            return plus + fixed(v, hi - lo <= 20 ? 1 : 0) + "%";
        if (unit == std::string("\xc2\xb0"))
            return fixed(v, 0) + unit;
        return plus +
               fixed(v, unit == "cm" ? 0
                        : unit == "cents" || unit == "dB" || unit == "m" || unit == "/min" ||
                                (unit.empty() && hi - lo > 5)
                            ? 1
                            : 2) +
               after;
    }
    /** where it is by what was typed: a word, or a number with its unit or without. Without, it is in the
     * unit the knob shows at NOW */

    static std::string lower(std::string t) {
        for (char &c : t)
            c = char(std::tolower((unsigned char)c));
        const auto at = t.find_first_not_of(" \t\n\r");
        return at == t.npos ? "" : t.substr(at, t.find_last_not_of(" \t\n\r") - at + 1);
    }
    double typed(std::string t, double now) const {
        t = lower(t);
        if (t.empty())
            return now;
        for (const auto &[value,label] : marks)
            if (lower(label)==t) return norm(value);
        for (int exact : {1, 0})
            for (size_t i = 0; i < names.size(); ++i) {
                const auto n = lower(names[i]);
                if (exact ? n == t : n.find(t) == 0)
                    return norm(lo + i);
            }
        if (!names.empty() && !steps)
            return now;
        if (!none.empty() && lower(none) == t)
            return norm(0);
        std::replace(t.begin(), t.end(), ',', '.');
        if (unit == "pan" && t[0] == 'c')
            return norm(0);
        auto from = t.find_first_of("0123456789");
        if (from == t.npos)
            return now;
        if (unit == "keys" && from) {
            for (int i = 11; i >= 0; --i) {
                auto n = lower(NOTES[i]);
                if (t.find(n) == 0 || (n.size() == 2 && t.find(lower(NOTES[(i + 1) % 12]) + "b") == 0))
                    return norm(i + 12 * (std::atoi(t.c_str() + t.find_first_of("-0123456789")) + 1));
            }
            return now;
        }
        if (from && t[from - 1] == '.')
            --from;
        double v = std::atof(t.c_str() + from);
        if (t.substr(0, from).find('-') != t.npos || (unit == "pan" && t.find('l') != t.npos))
            v = -v;
        const auto suffix = [](const std::string &x) {
            return lower(x.substr(x.find_last_of("0123456789") + 1));
        };
        auto u = suffix(t);
        if (u.empty())
            u = suffix(text(now));
        if (unit == "Hz" && u[0] == 'k')
            v *= 1000;
        if (unit == "s" || unit == "ms")
            v *= (u == "ms" ? 1. : u[0] == 'm' ? 60000. : 1000.) / (unit == "s" ? 1000. : 1.);
        return snap(norm(v));
    }

  private:
    static constexpr const char *NOTES[12] = {"C",  "C#", "D",  "D#", "E",  "F",
                                              "F#", "G",  "G#", "A",  "A#", "B"};

    static std::string fixed(double v, int d) {
        double p = std::pow(10., d), n = std::floor(std::abs(v) * p + .5) / p;
        char b[64];
        std::snprintf(b, sizeof b, "%.*f", d, v < 0 && n > 0 ? -n : n);
        return b;
    }
  public:
    static double reach(const Move &m, const Json &from) {
        if (!m.by.isObject())
            return 0;
        const Json *w = find(from, m.by["of"]);
        return w == nullptr ? 0 : m.by["most"][w->str()].num(0);
    }
};

/** what this plug-in is, read once */
struct Product {
    std::string id, name, kind, insert;
    int tail = 0;
    bool keyed = false;
    int width = 980, height = 640, root = 48;
    std::vector<Knob> knobs;
    std::array<std::map<int,Knob>,s88::INS_COUNT> effects;
    std::vector<bool> loop;
    std::vector<std::vector<std::string>> labels;
    // The host IDs and scales are fixed. The text at a given position
    // can still name the selected stop on this program.
    std::map<std::pair<size_t,size_t>,std::vector<std::string>> stops;
    std::vector<std::string> presets;
    std::vector<std::pair<const char *, size_t>> bank; // (a line of the bank each)
    std::vector<std::vector<float>> stands; // (and where each parameter stands in it: the end of the line)

    std::string bankText, uid, version;
    explicit Product(const std::string &prefix = {}, bool index=false) {
        const auto j = Json::parse(resource((prefix + (index?"index.json":"plugin.json")).c_str()));
        uid = "com.stellate.vst." + j["id"].str();
        version = j["version"].str();
        id = j["id"].str();
        name = j["name"].str();
        kind = j["kind"].str();
        insert = j["insert"].str();
        keyed = j["keyed"].integer();
        tail = j["tail"].integer();
        width = j["size"][0].integer(width);
        height = j["size"][1].integer(height);
        root = j["root"].integer(root);
        auto parse=[&](const Json &p) {
            Knob k;
            const auto word = [&](const char *q) { return std::string(p[q].str().c_str()); };
            k.id = word("id");
            k.slot = p["slot"].integer(-1);
            k.wave = p["wave"].integer(-1);
            k.shift = p["shift"].integer();
            for (const auto &[value,label] : p["marks"].members())
                k.marks.emplace_back(std::atof(value.c_str()),label.str());
            k.since = p["since"].integer(1);
            k.key = word("key");
            k.name = word("name");
            k.brief = word("short");
            k.group = word("group");
            k.unit = word("unit");
            k.none = word("none");
            k.lo = p["min"].num(0);
            k.hi = p["max"].num(1);
            const std::string c = p["curve"].str();
            k.curve = c == "log" ? 1 : c == "square" ? 2 : c == "cube" ? 3 : 0;
            for (const auto &n : p["names"].items())
                k.names.push_back(std::string(n.str().c_str()));
            k.moves = movesOf(p["sets"]);
            const int choices = p["choices"].integer(-1);
            if (choices>=0 && size_t(choices)<knobs.size()) {
                k.names = knobs[choices].names;
                k.moves[0].t = knobs[choices].moves[0].t;
            }
            k.steps = p.has("between") ? 0 : k.names.size() > 0 ? k.names.size() : p["steps"].integer(0);
            return k;
        };
        for(auto &p:j["params"].items()) knobs.push_back(parse(p));
        auto &sheets=j.has("effects")?j["effects"]:j["sheet"]["effects"];
        for(auto &[type,sheet]:sheets.members())
            for(auto &p:sheet.items()) effects[s88::insertTypeIndex(type)].emplace(p["slot"].integer(),parse(p));
        for (const auto &row : j["labels"].items()) {
            auto &names=labels.emplace_back();
            for (const auto &n:row.items()) names.emplace_back(n.str());
        }
        for (const auto &n : j["presets"].items())
            presets.push_back(std::string(n.str().c_str()));

        if (index) return;
        bankText = resource((prefix + "bank.txt").c_str());
        auto d = bankText.data();
        auto size = bankText.size();
        for (const char *p = d, *end = d + size; p < end;) {
            const char *q = std::find(p, end, '\n');
            if (q > p)
                bank.push_back({p, size_t(q - p)});
            p = q == end ? q : q + 1;
        }
        for (const auto &b : bank) {
            const std::string_view line(b.first, b.second);
            if(line.find("\"choices\":")!=line.npos) {
                const auto row=Json::parse(std::string(line));
                for(size_t k=0;k<knobs.size();++k) {
                    const auto &move=row["map"][knobs[k].key][0];
                    for(const auto &name:move["choices"].items())
                        stops[{stands.size(),k}].emplace_back(name.str());
                }
            }
            if(insert=="GRID") loop.push_back(line.find("\"type\":\"LOOPLAB\"")!=line.npos);
            const size_t marker = line.rfind("\"p\":"), to = line.rfind(']') + 1;
            if (marker == line.npos || marker+4 >= to || !line.ends_with("}")) {
                bank.clear();
                return;
            }
            const size_t from = marker+4;
            stands.emplace_back(knobs.size(), 0.f);
            const Json p = Json::parse(std::string(line.substr(from, to - from)));
            if (!p.isArray() || p.size()!=knobs.size()) {
                bank.clear();
                return;
            }
            for (size_t k = 0; k < knobs.size(); ++k)
                stands.back()[k] = float(p[k].num());
        }
    }
    bool poly() const {
        return id == "model" || id == "voice";
    }
    bool west() const { return kind == "west"; }
    bool effect() const { return kind == "effect"; }
};
const Product &product() {
    static const Product p;
    return p;
}

#include "Lab.h"
#include "Controls.h"

class Core {
  public:
    struct Param;
    std::function<void(char, int, float)> notify;
    void emit(char kind, int k, float value = 0) {
        if (notify)
            notify(kind, k, value);
    }
    std::atomic<bool> offline{false}, bypass{false};
    std::atomic<double> rateHz{48000};
    double getSampleRate() const { return rateHz.load(); }
    int getLatencySamples() const { return told.load(); }
    const auto &getParameters() const { return params; }
    bool ready=false;
    explicit Core(const Product &selected = product()) : is(selected) {
        done.assign(is.knobs.size(), 0.f);
        held.assign(is.knobs.size(), 0);
        moved = std::vector<Moved>(is.knobs.size());
        said = std::vector<Said>(is.knobs.size());
        for (size_t i = 0; i < is.knobs.size(); ++i) {
            const Knob &k = is.knobs[i];

            owned.emplace_back(std::make_unique<Param>(*this, i));
            params.push_back(owned.back().get());
            if (is.west())
                paths.push_back(s88::WestDistributor::paramAt(k.moves[0].path));
        }
        if (is.west()) {
            west = std::make_unique<s88::WestDistributor>();
            west->setPower(false);
        } else if (is.effect()) lab = std::make_unique<Lab>(is);
        else
            studio = std::make_unique<s88::Studio>();
        if (is.id=="rack") {
            distributor=std::make_unique<s88::WestDistributor>();
            for (size_t k=0;k<is.knobs.size();++k) westKeys.emplace_back(-1);
        }
        if (studio) studio->bindControls=[this](s88::Snapshot &snap,const Json &song){bind(snap,song);};
        ready=load(0, ++clock);
        presetChanged = false;
    }
    double getTailLengthSeconds() const { return is.kind == "drone" ? 12 : 6; }
    int getNumPrograms() { return int(is.bank.size()); }
    int getCurrentProgram() { return asked.load(); } // (the last one asked for, though it may not be in yet)
    /** A host asks for it from any thread, and again after a state is put back. The last one asked for is the
     * one it gets */
    bool setCurrentProgram(int i, bool defer = false) {
        if (i < 0 || i >= getNumPrograms()) return false;
        if (asked.exchange(i) == i) return true;
        const uint32_t now = ++clock;

        const bool here = !defer && native::isMain();
        if (!here)
            wanted.store(uint64_t(now) << 32 | uint32_t(i + 1));
        aim(i, now);
        if (here) return load(i, now);
        if (lab && offline && defer) lab->select(i);
        return true;
    }
    const std::string getProgramName(int i) { return is.presets[i]; }
    void prepareToPlay(double rate, int block) {
        const std::lock_guard<std::recursive_mutex> lock(mu);
        room = std::max(64, block);

        rateHz = rate;
        for (auto &c : input)
            c.resize(room);
        for (auto &d : dry)
            d.assign(DRY, 0.f);
        dryAt = 0;
        wet = -1;
        rolling = false;
        late.clear();
        early = 0;
        if (west) {
            west->prepare(rate);
            return;
        }
        if (lab) {
            report(lab->prepare(rate,room,params));
            if (offline && lab->grid()) lab->prepareBank();
            return;
        }
        if (distributor) distributor->prepare(rate);
        studio->engine().live(is.id=="clockwork" && !offline);
        studio->prepare(rate, room);
        if (is.poly())
            studio->command({s88::Command::Mpe, 15, 0, 48, 2});
        if (is.id == "drums")
            studio->engine().hardAccent.store(
                112); // (a hard note is an accent, as in other drum plug-ins: how much, the ACCENT knob says)
        studio->idle();
        report(studio->engine().latencySamples());
        if (holding.load())
            note(ground, 100);
    }
    void releaseResources() { reset(); }
    void acknowledgePreset() { presetChanged = false; }
    void setOffline(bool on) {
        offline = on;
        if (studio && is.id=="clockwork") studio->engine().live(!on);
    }
    /** silent from the next block on, and nothing left of what came before (any thread) */
    void reset() {
        if (west)
            west->reset();
        else if (studio)
            studio->engine().hush();
        if (distributor) distributor->reset();
        clean.store(true);
        if (holding.load())
            again.store(true); // (the drone's own note is not a key: it comes back)
    }

    // ---------------------------------------------------------------- the song and its knobs
    /** A preset of the bank, whole, as it was asked for at WHEN. One asked for since is not overridden, and a
       parameter the host has moved since stays where the host put it */
    bool load(int i, uint32_t when) {
        {
            const std::lock_guard<std::recursive_mutex> lock(mu);
            if (int32_t(when - loadedAt) <= 0)
                return false;
            const Json j = Json::parse(std::string(is.bank[size_t(i)].first, is.bank[size_t(i)].second));
            const bool palette = lab && !lab->song.isNull();
            if (!resourcesFor(j["song"]) || !take(j["song"], j["map"], when)) {
                int expected=i;
                if (asked.compare_exchange_strong(expected,program.load()))
                    for(size_t k=0;k<params.size();++k) if(!since(k,when)) set(k,done[k]);
                return false;
            }
            doc = j["doc"].isNull() ? std::string() : j["doc"].dump();
            for (size_t k = 0; k < params.size(); ++k) {
                if (palette && lab->keep(k,i)) continue;
                const float v = is.stands[size_t(i)][k];
                // Presets replace the whole bank of values. Only the rescan
                // goes back to the host, never an automation write per knob.
                done[k] = v;
                if (!since(k, when)) set(k, v);
                if (since(k, when)) set(k, moved[k].point.load().value);
                said[k].to = params[k]->get();
            }
            if (lab) lab->publish(params);
            program.store(i);
            ++changes;
        }
        presetChanged = true;
        return true;
    }
    void pick(int i) {
        asked.store(i);
        const uint32_t now = ++clock;
        aim(i, now);
        load(i, now);
    }
    /** What the page changed, all at once: places in the song (or the song whole), and the page's own copy of
       it. OF is the count of `changes` the page last saw: what it did to a song that is no longer here is not
       done to this one. TURNED: the parameters a hand moved by it, and where to ([[which, 0..1], ...]); every
       other stands where the host has it, whatever the page thought. MAP: where a patch bay's settings are
       now, when a cord has moved */
    bool change(int of, const Json &edits, const std::string &song, const std::string &copy,
                const Json &turned = Json::array(), const Json &map = {}) {
        const std::lock_guard<std::recursive_mutex> lock(mu);
        if (lab && of == changes.load()) {
            if (lab->grid() && !song.empty()) {
                auto next=Json::parse(song);
                if (!lab->valid(next)) return false;
                lab->song=std::move(next);
                Reader r{lab->song,{}};
                for(size_t k=0;k<params.size();++k) stand(k,std::max(0.f,where(r,k)));
                lab->publish(params);
                ++changes;
                presetChanged=true;
                return true;
            }
            for (const auto &edit : edits.items()) {
                const auto field = edit[0][4].str();
                if (field != "rows" && field != "labRecall") return false;
                lab->control().set(field,edit[1]);
            }
            lab->publish(params);
            return true;
        }
        if (!studio || of != changes.load() || (!map.isNull() && !validMap(map)))
            return false;
        if (!song.empty()) {
            auto replacement=filled(Json::parse(song));
            if (!resourcesFor(replacement)) return false;
            if (!submit(replacement, map, false, loadedAt.load())) return false;
            Reader read{studio->song(), {}};
            for (size_t k = 0; k < params.size(); ++k)
                check(read, k);
        } else if (edits.size() > 0 && studio->setValues(edits)) {
            if (map.isObject())
                learn(map);
            Reader read{studio->song(), {}};
            for (size_t k = 0; k < params.size(); ++k)
                if (std::any_of(moves(k).begin(), moves(k).end(), [&](const Move &m) {
                        return std::any_of(edits.items().begin(), edits.items().end(),
                                           [&](const Json &e) { return restOf(e[0], m.path) >= 0; });
                    }))
                    check(read, k);
        }
        if (map.isObject())
            learn(map);
        for (const auto &t : turned.items())
            if (const int k = t[0].integer(-1); k >= 0 && size_t(k) < params.size())
                hand(size_t(k), float(t[1].num()));
        if (!copy.empty())
            doc = copy;
        return true;
    }
    /** its state from its page (whether it plays is asked for by itself), and the knobs a hand turned there:
     * the rest are the host's */
    bool setWest(int of, const std::string &state, const std::vector<std::string> &turned) {
        const std::lock_guard<std::recursive_mutex> lock(mu);
        if (of != changes.load())
            return false;
        west->loadStateJson(state, false);
        for (const auto &t : turned)
            if (const int k = std::atoi(t.c_str()); k >= 0 && size_t(k) < params.size())
                hand(size_t(k), westAt(size_t(k)));
        return true;
    }
    /** a knob turned on the page: the host is told a hand is on it, until it has been still for a moment */
    void turn(int of, size_t k, float v) {
        if (k < params.size() && of == changes.load()) {
            touch(k);
            params[k]->setValue(v);
            say(k, v);
        }
    }

    // A captured grip can pause for longer than the knob inactivity timer.
    void grip(size_t k, bool down) {
        if (k >= held.size())
            return;
        if (down) {
            touch(k);
            held[k] = -1;
        } else if (held[k] < 0) {
            held[k] = 0;
            emit(')', int(k));
        }
    }

    void endEditing() {
        if (lab) lab->listen = 0;
        if (taps()) taps()->stopAll();
        for (size_t k=0; k<held.size(); ++k)
            if (std::exchange(held[k],0)) emit(')',int(k));
    }

    std::string save() {
        settle(); // (a preset asked for a moment ago is the one to save)
        const std::lock_guard<std::recursive_mutex> lock(mu);
        auto s = Json::object();
        s.set("version", 1);
        s.set("id", is.id);
        s.set("program", program.load());
        s.set("preset", is.presets[program.load()]);
        // Some controls act relative to the loaded patch (notably a
        // bypassed filter). Keep that reference and the order of edits
        // to overlapping main and deep destinations.
        s.set("song", lab ? lab->saved(params) : west ? west->stateJson() : studio->song().dump());
        s.set("doc", doc);
        s.set("map", mapped);
        s.set("hold", holding.load());
        s.set("width", width);
        s.set("bypass", bypass.load());
        for (size_t k = 0; k < params.size(); ++k)
            s.members().emplace_back("@"+is.knobs[k].id,double(params[k]->get()));
        if (studio) {
            std::vector<Change> list;
            changesSince(loadedAt.load(),list);
            auto order=Json::array();
            for (auto change:list) {
                const auto &id=is.knobs[change.index].id;
                order.push(id);
                s.set("@"+id,double(change.value));
            }
            s.set("edits",std::move(order));
        }
        return s.dump();
    }
    bool restore(std::string_view bytes) {
        const auto s = Json::parse(bytes);
        const Json parsed = Json::parse(s["song"].str());
        const auto map = Json::parse(s["map"].str());
        if (s["version"].integer() != 1 || s["id"].str() != is.id ||
            !parsed.isObject() || !parsed.size() || (!west && !parsed["tracks"][0].isObject()) ||
            (s.has("map") && !s["map"].isString()) || (!s["map"].str().empty() && !validMap(map)))
            return false;
        if (lab && !lab->valid(parsed)) return false;
        {
            const std::lock_guard<std::recursive_mutex> lock(mu);
            if (!resourcesFor(parsed)) return false;
            const uint32_t when = ++clock;
            const bool replay=studio && s["edits"].isArray();
            const Json now = west ? Json() : replay ? parsed : filled(parsed);
            if (west) {
                loadedAt = when;
                learn(map);
                west->loadStateJson(s88::WestDistributor().stateJson(), false);
                west->loadStateJson(s["song"].str());
            } else if (!take(now, map, when)) return false;
            bypass = s["bypass"].integer() != 0;
            doc = s["doc"].str();
            // Index once. A Grid state has 1065 distinct addresses.
            std::unordered_map<std::string_view,double> values;
            for (const auto &[key,value]:s.members())
                if (key.starts_with("@")) values.emplace(std::string_view(key).substr(1),value.num());
            Reader read{now, {}};
            for (size_t k = 0; k < params.size();
                 ++k) { // (one that a state does not have yet stands where the song has it)
                if (auto it=values.find(is.knobs[k].id); it!=values.end()) {
                    own(k, float(std::clamp(it->second, 0., 1.)));
                    if (west)
                        done[k] = -1;
                    else
                        check(read, k);
                } else if (west)
                    stand(k, westAt(k));
                else {
                    const float v = where(read, k);
                    stand(k, v >= 0 ? v : is.stands[0][k]);
                }
            }

            // (no more edits than knobs were ever saved)
            if (replay && s["edits"].size() <= is.knobs.size()) {
                for (const auto &id:s["edits"].items()) {
                    auto it=std::find_if(is.knobs.begin(),is.knobs.end(),
                        [&](const Knob &q){return q.id==id.str();});
                    if (it==is.knobs.end()) continue;
                    auto *param=params[it-is.knobs.begin()];
                    param->setValue(param->get());
                }
            }
            if (lab) lab->publish(params);
            auto it = std::find(is.presets.begin(), is.presets.end(), s["preset"].str());
            int named = it == is.presets.end() ? -1 : int(it - is.presets.begin());
            program.store(named >= 0 ? named : std::clamp(s["program"].integer(), 0, getNumPrograms() - 1));
            asked.store(program.load());
            width = s["width"].integer();
            ++changes;
        }
        hold(s["hold"].integer() != 0);

        return true;
    }

    // ---------------------------------------------------------------- the page's
    /** While a host plays nothing the engine's queue may be full: a note is left out then, but one let go is
     * not (lift) */
    void note(int key, int velocity) {
        if (lab || key < 0 || key > 127)
            return;
        const std::lock_guard<std::recursive_mutex> lock(
            mu); // (the engine's commands come from one thread at a time)
        if (west) {
            if (velocity > 0) {
                west->setPower(true);
                west->noteOn(key, float(velocity) / 127.f);
            }
            return;
        }
        const bool drums = isDrumTrack(); // (a drum's key counts from 36, as a MIDI note's does)
        s88::Command c{velocity > 0 ? drums ? s88::Command::LiveNoteOn : s88::Command::NoteOn
                       : drums      ? s88::Command::LiveNoteOff
                                    : s88::Command::NoteOff};
        c.b = key;
        c.c = velocity > 0 ? velocity : 64;
        lift();
        if (velocity > 0) {
            if (ups[size_t(key)] == 0 && !studio->command(c) && holding.load() && key == ground)
                again.store(true);
        } else if (ups[size_t(key)] > 0 || !studio->command(c))
            ++ups[size_t(key)];
    }
    /** the drone's own note, held with no key down: its Key and its Octave */
    void hold(bool on) {
        if (is.kind != "drone")
            return;
        const std::lock_guard<std::recursive_mutex> lock(mu);
        if (holding.load() == on)
            return;
        if (on)
            ground = root(); // (before it is said to be held: an engine's timer looks at both)
        holding.store(on);
        note(ground, on ? 100 : 0);
    }
    int root() const {
        int key = is.root;
        for (const char *name : {"root", "oct"})
            for (size_t k = 0; k < params.size(); ++k)
                if (const Json &sub = is.knobs[k].moves[0].sub; sub.size() == 1 && sub[0].str() == name) {
                    const int v = int(
                        std::lround(is.knobs[k].value(is.knobs[k].moves[0], params[k]->get(), Json()).num()));
                    key = name[0] == 'r' ? key / 12 * 12 + v : (v + 1) * 12 + key % 12;
                }
        return std::clamp(key, 0, 127);
    }
    std::string mapText() {
        const std::lock_guard<std::recursive_mutex> lock(mu);
        return mapped;
    }
    std::string docText() {
        const std::lock_guard<std::recursive_mutex> lock(mu);
        return doc;
    }
    std::string songText() {
        const std::lock_guard<std::recursive_mutex> lock(mu);
        return lab ? lab->saved(params) : west ? west->stateJson() : editedSong();
    }
    /** where the song has parameter K, 0 to 1, or -1: it has no such place (the check's:
     * plugins/settings-check.cpp) */
    float inSong(size_t k) {
        const std::lock_guard<std::recursive_mutex> lock(mu);
        if (west)
            return westAt(k);
        const Json now=Json::parse(lab ? lab->saved(params) : editedSong());
        Reader r{now, {}};
        return where(r, k);
    }
    std::string status() {
        const std::lock_guard<std::recursive_mutex> lock(mu);
        return studio ? studio->statusJson(false) : std::string("null");
    }

    const Product &is;
    std::unique_ptr<s88::WestDistributor> west;
    int strikeOffset = 0;
  private:
    // Leases outlive every snapshot held by Studio.
    std::shared_ptr<const s88::Bank> samples, tables;
    bool singers=false;
  public:
    std::unique_ptr<s88::Studio> studio;
    std::unique_ptr<Lab> lab;
    s88::TapBank *taps() { return lab ? &lab->taps : studio ? &studio->engine().taps() : nullptr; }
    uint32_t tailSamples() const {
        if (lab && lab->infinite) return INT32_MAX;
        if(lab && lab->grid()) return uint32_t(lab->seconds.load()*getSampleRate());
        return uint32_t((lab ? is.tail : getTailLengthSeconds())*getSampleRate());
    }

    std::vector<std::unique_ptr<Param>> owned;
    std::vector<Param *> params;
    std::atomic<int> program{0}, asked{0},
        changes{
            0}; // (the preset that is in, the one last asked for, and how many times another song has come)
    std::atomic<bool> holding{false};
    int ground = is.root; // (the key it is held at)
    std::atomic<float> loud{0};
    int width = 0; // (of the window, as it was last left; 0: as it comes)
    // the last of what was heard, for the page to draw
    static constexpr int SCOPE = 32768;
    std::array<std::array<std::atomic<float>, SCOPE>, 2> heard{};
    std::atomic<uint32_t> heardAt{0};

  private:
    std::unique_ptr<s88::WestDistributor> distributor;
    std::atomic<bool> onPaper{false};
    std::deque<std::atomic<int>> westKeys;
    // Only the producer opens resources. Bank copies have private loop edits
    // and usage stamps, but share const Frames, raw waves and mip levels.
    static bool missing(const std::string &path) {
        std::fprintf(stderr,"Stellate: missing or invalid %s\n",path.c_str());
        return false;
    }
    std::shared_ptr<const s88::Bank> library(bool waves) {
        static std::mutex mutex[2];
        static std::weak_ptr<const s88::Bank> cache[2];
        std::lock_guard lock(mutex[waves]);
        if (auto bank=cache[waves].lock()) return bank;
        auto bank=std::make_shared<s88::Bank>();
        const auto prefix=is.id+(waves?"/tables":"/samples");
        const auto wav=resource((prefix+".wav").c_str());
        const auto meta=resource((prefix+".json").c_str());
        auto data=reinterpret_cast<const uint8_t*>(wav.data());
        if (meta.empty() || wav.empty() || !(waves ? bank->loadTables(meta,data,wav.size())
                                                   : bank->loadLibrary(meta,data,wav.size()))) {
            missing(prefix+(meta.empty()?".json":wav.empty()?".wav":".json or "+prefix+".wav"));
            return {};
        }
        // Finish the card before publishing. Copies retain private usage
        // stamps but share the FFT levels and their frame offsets.
        if(waves) {
            auto cube=bank->tables->find("SUNG VOWEL CUBE");
            if(cube) cube->ensure();
            if(!cube || !cube->mips) {
                missing(prefix+".wav (SUNG VOWEL CUBE)");
                return {};
            }
        }
        cache[waves]=bank;
        return bank;
    }
    bool resourcesFor(const Json &song) {
        const bool drone=is.kind=="drone"; // (an insert, which no search of the song's sounds comes to)
        if(!drone && is.kind!="track") return true;
        auto need=drone ? s88::RomNeeds{} : s88::romNeeds(song);
        if(drone) need.tables=true;
        if(need.singers && !singers) {
            for(const auto voice:{"soprano","mezzo-soprano","contralto","tenor","baritone","bass"}) {
                const auto path=is.id+"/cards__singer-"+voice+".bin";
                auto card=resource(path.c_str());
                if(!studio->loadSinger(reinterpret_cast<const uint8_t*>(card.data()),card.size()))
                    return missing(path);
            }
            singers=true;
        }
        auto &bank=studio->bankForRestore();
        if(need.samples && !samples) {
            samples=library(false);
            if(!samples) return false;
            auto rom=bank.tables;
            bank=*samples;
            bank.tables=rom;
        }
        if(need.tables && !tables) {
            tables=library(true);
            if(!tables) return false;
            bank.tables=std::make_shared<const s88::TableRom>(*tables->tables);
        }
        return true;
    }
    // Binding runs on this thread after admission but before publication.
    // A refused song must never install a new control map or preset clock.
    bool submit(const Json &song, const Json &map, bool fresh, uint32_t when) {
        auto bindCurrent = std::move(studio->bindControls);
        studio->bindControls = [&](s88::Snapshot &snap, const Json &accepted) {
            if (fresh) loadedAt = when;
            if (fresh || map.isObject()) learn(map);
            bindCurrent(snap, accepted);
        };
        const bool ok = studio->setSong(song, fresh);
        studio->bindControls = std::move(bindCurrent);
        return ok;
    }
    bool take(const Json &song, const Json &map, uint32_t when) {
        if (lab || west) {
            loadedAt = when;
            learn(map);
            if (lab) lab->song = song;
            else west->loadStateJson(song.dump(), false);
            return true;
        }
        if (!submit(song, map, true, when)) return false;
        if (distributor) {
            const auto &state=song["distributor"];
            if (state.isObject()) {
                distributor->reset();
                distributor->loadStateJson(state.dump());
                // The original host normalized the bipolar compass to a
                // float before handing it back to the paper instrument.
                for(int k=s88::WestDistributor::ACROSS;k<s88::WestDistributor::ALWAYS;++k) {
                    const int i=(k-s88::WestDistributor::ACROSS)%4;
                    const double v=state["compass"][i][k<s88::WestDistributor::ALONG?"x":"y"].num();
                    distributor->setParam(k,2.f*float((v+1)*.5)-1.f);
                }
                for (size_t k=0;k<params.size();++k) {
                    Json path=Json::array();
                    const auto &full=moves(k)[0].path;
                    for(size_t i=1;i<full.size();++i) path.push(full[i]);
                    westKeys[k]=s88::WestDistributor::paramAt(path);
                }
            }
            onPaper.store(state.isObject());
        }
        return true;
    }
    /** what the host was told last, or a page's hand: a knob moved by us alone is not in it */
    struct Moved {
        struct Point { uint32_t at; float value; };
        static_assert(std::atomic<Point>::is_always_lock_free);
        std::atomic<Point> point{Point{0,0}};
        Moved() = default;
        Moved(const Moved &) {}
    };

    std::atomic<bool> presetChanged{false};

  public:
    struct Param {
        std::atomic<float> value{0};
        Param(Core &p, size_t i) : proc(p), k(i) {}
        float get() const { return value.load(); }
        float getValue() const { return get(); }
#ifdef S88_CORE_CHECK
        void setValueNotifyingHost(float v) {
            setValue(v);
            proc.say(k, v);
        }
#endif
        void setValue(float v) {
            if (!std::isfinite(v))
                return;
            const float x=std::clamp(v,0.f,1.f);
            proc.said[k].to=x;
            // (told first: a save that reads the new value also reads that it was moved)
            proc.moved[k].point.store({++proc.clock,x});
            value=x;
        }
        const Knob &is() const { return proc.lab?proc.lab->display(k):proc.is.knobs[k]; }
        /** a small display asks for a short name */
        std::string getName(int most) const {
            return is().name.length() <= most                  ? is().name
                   : most <= 16 && is().brief.length() <= most ? is().brief
                                                               : is().name.substr(0, most);
        }
        std::string getText(float x, int most) const {
            auto t = is().text(x);
            auto pos=proc.is.stops.find({size_t(proc.getCurrentProgram()),k});
            if(pos!=proc.is.stops.end()) {
                const auto &names=pos->second;
                t=names[size_t(std::lround(is().snap(x)*(names.size()-1)))];
            }
            return most > 0 ? t.substr(0, most) : t;
        }
        float getValueForText(const std::string &t) const {
            auto pos=proc.is.stops.find({size_t(proc.getCurrentProgram()),k});
            if(pos!=proc.is.stops.end()) {
                const auto &names=pos->second;
                for(size_t i=0;i<names.size();++i)
                    if(names[i]==t) return float(i)/float(names.size()-1);
            }
            return float(is().typed(t, get()));
        }
        int getNumSteps() const { return is().steps > 0 ? is().steps : 0; }
        bool isDiscrete() const { return is().steps > 0; }
        bool isBoolean() const { return is().steps == 2; }
        Core &proc;
        const size_t k;
    };

  private:
    void set(size_t k, float v) { params[k]->value.store(v); }
    void say(size_t k, float v) {
        if (native::isMain())
            emit('=', int(k), v);
    }
    bool since(size_t k, uint32_t when) const {
        const uint32_t at = moved[k].point.load().at;
        return at != 0 && int32_t(at - when) > 0;
    }
    /** a knob moved by us: the host hears of it if that is not where it has it */
    void own(size_t k, float v) {
        set(k, v);
        if (said[k].to.exchange(v) != v)
            say(k, v);
    }
    /** The parameters at once where preset I has them, though it is loaded later: a wrapper passes on only a
       value that is another than the parameter has, so what the host says next is measured against this
       preset. Any thread, and no lock */
    void aim(int i, uint32_t when) {

        for (size_t k = 0; k < params.size() && int32_t(when - loadedAt.load()) > 0; ++k) {
            if (lab && lab->keep(k,i)) continue;
            if (!since(k, when))
                set(k, is.stands[size_t(i)][k]);
            if (since(k, when))
                set(k, moved[k].point.load().value);
        }
    }
    bool isDrumTrack() const {
        return is.id == "drums" || (is.kind == "track" && studio->song()["tracks"][0]["mode"].integer() == 3);
    }
    /** the notes let go that the queue had no room for (with mu) */
    void lift() {
        for (size_t k = 0; k < ups.size(); ++k)
            while (ups[k] > 0) {
                s88::Command c{isDrumTrack() ? s88::Command::LiveNoteOff : s88::Command::NoteOff};
                c.b = int(k);
                c.c = 64;
                if (!studio->command(c))
                    return;
                --ups[k];
            }
    }
    /** a knob put where the song has it already */
    void stand(size_t k, float v) {
        own(k, v);
        done[k] = v;
    }
    /** a song, and those of its texts that have been read */
    struct Reader {
        const Json &song;
        std::deque<std::pair<const Json *, Json>> texts;
        const Json &in(const Move &m) { // (the thing M.sub is in, or the song)
            if (!m.sub.isArray())
                return song;
            for (const auto &t : texts)
                if (restOf(*t.first, m.path) == 0 && t.first->size() == m.path.size())
                    return t.second;
            const Json *v = find(song, m.path);
            texts.push_back({&m.path, v == nullptr ? Json() : Json::parse(v->str())});
            return texts.back().second;
        }
    };
    /** what knob K moves: where the baked plug-in says, or where this song's own map does */
    const std::vector<Move> &moves(size_t k) const {
        return mine.empty() || mine[k].empty() ? is.knobs[k].moves : mine[k];
    }
    bool validMap(const Json &map) const {
        if (!map.isObject()) return false;
        for (const auto &[key, sets] : map.members()) {
            if (!sets.isArray() || !sets.size() || key.empty() ||
                std::none_of(is.knobs.begin(), is.knobs.end(), [&](const Knob &k) { return k.key == key; }))
                return false;
            for (const auto &m : sets.items()) {
                const auto &path = m["path"];
                if (!path.isArray() || !path.size()) return false;
                for (const auto &step : path.items())
                    if (!step.isString() && !step.isNumber() && !step["id"].isNumber()) return false;
                if (m.has("words")) {
                    if (!m["words"].isArray() || m["words"].size() < 2) return false;
                } else {
                    if (!m["t"].isArray() || m["t"].size() < 2) return false;
                    for (const auto &x : m["t"].items())
                        if (!x.isNumber() || !std::isfinite(x.num())) return false;
                }
            }
        }
        return true;
    }
    void learn(const Json &map) {
        mine.clear();
        mapped.clear();
        if (!map.isObject())
            return;
        if (!validMap(map)) return;
        mapped = map.dump();
        mine.resize(is.knobs.size());
        for (size_t k = 0; k < is.knobs.size(); ++k)
            if (const auto key = is.knobs[k].key; map.has(key))
                mine[k] = movesOf(map[key]);
    }
    /** where the song has a knob, or -1 */
    float where(Reader &r, size_t k) const {
        if(lab && lab->grid()) return lab->standing(r.song,k);
        const Move &m = moves(k)[0];
        const Json &in = r.in(m), *v = find(in, m.sub.isArray() ? m.sub : m.path);
        return v == nullptr && m.rest.isNull() ? -1.f
                                               : float(is.knobs[k].where(m, v == nullptr ? m.rest : *v, in));
    }
    /** a song with every setting said: one of an older plug-in leaves out what was not there yet, and that is
     * at its default */
    Json filled(Json song) const {
        for (size_t k = 0; k < is.knobs.size(); ++k)
            for (const Move &m : is.knobs[k].moves)
                if (!m.rest.isNull() && !m.sub.isArray() && find(song, m.path) == nullptr)
                    put(song, m.path, m.rest);
        return song;
    }
    float westAt(size_t k) const {
        const Knob &q = is.knobs[k];
        const Move &m = q.moves[0];
        const double v = west->getParam(paths[k]);
        return float(m.words.empty() ? q.where(m, Json(v), Json()) : v / double(m.words.size() - 1));
    }
    void toWest(size_t k) {
        const Knob &q = is.knobs[k];
        const Move &m = q.moves[0];
        const double x = q.snap(params[k]->get());
        west->setParam(paths[k], float(m.words.empty() ? m.t.front() + (m.t.back() - m.t.front()) * x
                                                       : x * double(m.words.size() - 1)));
    } // (each of its moves is even)
    /** Is parameter K in the song where it stands? Then what the song has is left as it was written, to its
     * last digit; if not, it is put there */
    void check(Reader &read, size_t k) {
        const float v = where(read, k), x = params[k]->get();
        done[k] = v >= 0 && std::fabs(is.knobs[k].snap(v) - is.knobs[k].snap(x)) < 2e-6 ? x : -1.f;
    }
    void touch(size_t k) {
        if (held[k] == 0)
            emit('(', int(k));
        if (held[k] >= 0)
            held[k] = 20;
    }
    void hand(size_t k, float v) {
        if (std::fabs(params[k]->get() - v) < 1e-5f) {
            done[k] = v;
            return;
        }
        touch(k);
        stand(k, v);
    }

    // A point is a single atomic publication. Order simultaneous changes,
    // including a main and a deep control which address the same field.
    struct Change { uint32_t at; float value; size_t index; };
    void changesSince(uint32_t when, std::vector<Change> &list) const {
        list.clear();
        for (size_t k=0;k<moved.size();++k) {
            const auto p=moved[k].point.load();
            if (p.at && int32_t(p.at-when)>0) list.push_back({p.at,p.value,k});
        }
        std::sort(list.begin(),list.end(),[](auto a,auto b){return int32_t(a.at-b.at)<0;});
    }

    void bind(s88::Snapshot &snap,const Json &song) {
        std::shared_ptr<InsertControls> insert;
        auto &row=snap.song.tracks[0].inserts;
        if ((is.kind=="drone" || is.id=="clockwork") && row.has(0))
            insert=std::make_shared<InsertControls>(row[0]);
        std::vector<std::vector<Destination>> writes(params.size());
        Reader reader{song,{}};
        for (size_t k=0;k<params.size();++k) {
            const auto &q=is.knobs[k];
            for (const auto &m:moves(k)) {
                auto target=insert?insert->bind(m,reader.in(m)):patchControl(snap.song,song,m.path);
                if (!target) continue;
                // The host stores a float, while the bank can contain more
                // precision. At the inverse position replay the original
                // number exactly, including on the way back from a move.
                const auto *written=find(song,m.path);
                const bool main=q.key.starts_with("main.");
                const bool hasSub=m.sub.isArray() && m.sub.size()>0;
                const float home=(main || (!hasSub && written && written->isNumber()))?where(reader,k):-1;
                const float original=float((written?*written:m.rest).num());
                auto table=m.t;
                const size_t words=m.words.size();
                if(main && words) {
                    table.clear();
                    for(const auto &w:m.words) table.push_back(w.num());
                }
                const bool ratio=m.sub[2].str()=="ratio";
                const double most=q.reach(m,reader.in(m));
                writes[k].push_back([&q,table=std::move(table),target=std::move(target),words,main,ratio,most,home,original,scale=m.as](float v){
                    if (v==home) return target(original);
                    const double x=q.snap(v);
                    if (words) {
                        const auto choice=size_t(std::lround(x*(words-1)));
                        return target(main?float(table[choice]):float(choice));
                    }
                    if (ratio) return target(float(x));
                    if (most>0) return target(float(std::round(x*most)));
                    if (table.size()<2) return;
                    const double pos=(scale?std::clamp((q.real(x)-q.lo)/(q.hi-q.lo),0.,1.):x)*(table.size()-1);
                    const size_t i=std::min(size_t(pos),table.size()-2);
                    target(float(whole(table[i]+(pos-i)*(table[i+1]-table[i]))));
                });
            }
        }
        snap.applyControls=[this,insert,writes=std::move(writes),when=loadedAt.load(),
                            list=std::vector<Change>(params.size())]() mutable {
            if (clock.load()==when || int32_t(loadedAt.load()-when)>0) return;
            changesSince(when,list);
            for (auto change:list) {
                for (auto &write:writes[change.index]) write(change.value);
                when=change.at;
            }
            if (!list.empty() && insert) {
                // Parser serials count up. Count live revisions down so a
                // new preset cannot reuse the preceding turn's revision.
                const auto serial=--revision;
                if(insert->drone) insert->drone->serial=serial;
                if(insert->table) insert->table->serial=serial;
                if(insert->gear) insert->gear->serial=serial;
            }
        };
    }

    // Materialize a copy only when the editor or host requests the document.
    // Saving must never publish a second, late version of an automation point.
    std::string editedSong() const {
        Json song=studio->song();
        std::vector<Change> list;
        changesSince(loadedAt.load(),list);
        Reader original{song,{}};
        for (auto change:list) {
            const auto &q=is.knobs[change.index];
            if(q.key.starts_with("main.") && change.value==where(original,change.index)) continue;
            for (const auto &m:moves(change.index)) {
                const auto *at=find(song,m.path);
                if (m.sub.isArray()) {
                    if (!at) continue;
                    auto tree=Json::parse(at->str());
                    put(tree,m.sub,q.value(m,change.value,tree));
                    put(song,m.path,tree.dump());
                } else {
                    auto value=q.value(m,change.value,song);
                    if (m.path[5].str()=="fm") value=Json(fmByte(float(value.num())));
                    if (m.path[3].str()=="instrument") value=Json(std::round(value.num()));
                    put(song,m.path,value);
                }
            }
        }
        return song.dump();
    }
    /** the preset last asked for from another thread, if it is not in yet */
    void settle() {
        // Serialize claims with state restores and editor refreshes.
        const std::lock_guard<std::recursive_mutex> lock(mu);
        if (const uint64_t w = wanted.exchange(0); w != 0)
            load(int(uint32_t(w)) - 1, uint32_t(w >> 32));
    }

    void report(int samples) { told = samples; }

  public:
    void timerCallback() {
        settle();
        if (presetChanged.exchange(false)) emit('p', program.load());
        for (size_t k = 0; k < held.size(); ++k)
            if (held[k] > 0 && --held[k] == 0)
                emit(')', int(k));
        if (!studio)
            return;
        const std::lock_guard<std::recursive_mutex> lock(mu);
        studio->idle();
        lift();
        if (again.exchange(false) && holding.load())
            note(ground, 100);
        report(studio->engine().latencySamples());
    }

    // ---------------------------------------------------------------- the audio thread's
    /** Notes let go and pedals lifted that a block had no room for (more than EVENTS at its last sample):
     * first in the next. */
    struct Late {
        std::bitset<128> up;
        std::array<int, 3> pedal{-1, -1, -1}; // (64, 66, 67)
        bool all = false, any = false;
        void clear() { *this = {}; }
        void add(const s88::MidiEvent &e) {
            if ((e.status & 15) && ((e.status & 240) == 128 || (e.status & 240) == 144)) {
                all = any = true;
                return;
            }
            if (e.status == 0x80 || (e.status == 0x90 && e.d2 == 0)) {
                up.set(e.d1 & 127);
                any = true;
            } else if (e.status == 0xB0 && (e.d1 == 120 || e.d1 == 123))
                all = any = true;
            else if (e.status == 0xB0)
                for (size_t i = 0; i < 3; ++i)
                    if (e.d1 == 64 + int(i) + (i > 0)) {
                        pedal[i] = e.d2;
                        any = true;
                    }
        }
    };
    /** a channel message as the engine takes it: every channel plays the one track */
    template <class M> bool read(const M &m, s88::MidiEvent &e) {
        if (m.numBytes < 2 || m.data[0] < 0x80 || m.data[0] >= 0xF0)
            return false;
        e = {m.samplePosition, uint8_t(m.data[0] & (is.poly() ? 0xFF : 0xF0)), m.data[1], m.numBytes > 2 ? m.data[2] : uint8_t(0)};
        return true;
    }

    void forget() {
        clean.store(false);
        for (auto &d : dry)
            std::fill(d.begin(), d.end(), 0.f);
        late.clear();
        early = 0;
    }
    /** One block, of any length: it is played in pieces no longer than the host said they would be, each with
     * its own events. */

    struct Block {
        int n;
        float *l, *r;
        const float *left = nullptr, *right = nullptr, *key = nullptr, *keyR = nullptr;
        bool rolls = false;
        double bpm = 0, sixteenth = 0;
        double bar = 16;
        bool located = false;
        int reported = -1;
    };
    template <class Midi> void play(Block b, const Midi &midi, bool bypassed) {
        const auto [n, l, r, left, right, key, keyR, rolls, bpm, sixteenth, bar, located, reported] = b;
        const bool drone = is.kind == "drone", nothing = !n || !l || !r;
        if (!room)
            return;
        if (lab) {
            if (nothing) return;
            if (clean.exchange(false)) {
                if (lab->grid()) {
                    lab->reset();
                } else {lab->proc->reset(); lab->proc->atOnce();}
                lab->next=0;
                wet=-1;
                for (auto &d:dry) std::fill(d.begin(),d.end(),0.f);
            }
            auto &slot = lab->read(params);
            const int delay = lab->grid()?lab->latency():s88::insertLatency(slot,*lab->context,getSampleRate());
            report(delay);
            bool mute = bypassed || ((!lab->grid() || lab->single() || lab->graph().row().size()==1) && (!slot.on || slot.mix==0));
            if (wet<0) wet = mute ? 0 : 1;
            s88::Clock clk;
            clk.sr=getSampleRate();
            clk.bpm=bpm>0 && std::isfinite(bpm)?bpm:lab->tempo.load();
            clk.running=rolls;
            clk.inc16=rolls?clk.bpm/(15*clk.sr):0;
            clk.pos16=located?sixteenth:lab->next;
            clk.grid.bar=bar;
            for (int at=0;at<n;) {
                const int len=std::min(room,n-at);
                for (int i=0;i<len;++i) {
                    int j=at+i;
                    float a=left?left[j]:0, b=right?right[j]:a;
                    dry[0][(dryAt+i)%DRY]=l[j]=a;
                    dry[1][(dryAt+i)%DRY]=r[j]=b;
                    if (key) input[2][i]=keyR?.5f*(key[j]+keyR[j]):key[j];
                }
                lab->process(slot,l+at,r+at,key?input[2].data():nullptr,len,clk,delay);
                pass(l+at,r+at,len,mute,reported);
                dryAt+=len;
                clk.pos16=lab->next;
                at+=len;
            }
            meter(l,r,n);
            return;
        }
        // When a burst exceeds the buffer, keep room for releases.
        // The engine routes one key per pitch across all MIDI channels.
        const bool overflow = midi.getNumEvents() > int(nothing ? first.size() - early : events.size());
        std::bitset<128> down;
        auto accept = [&](const s88::MidiEvent &e) {
            if (!overflow)
                return true;
            const auto k = e.d1 & 127;
            if (e.status == 0x90 && e.d2) {
                if (down[k])
                    return false;
                down.set(k);
            } else if (e.status == 0x80 || e.status == 0x90)
                down.reset(k);
            else if (e.status == 0xB0 && (e.d1 == 120 || e.d1 == 123))
                down.reset();
            return true;
        };
        if (nothing) { // (a host may give notes with no sound to make: they are the next block's)
            if (clean.load())
                forget();
            for (const auto m : midi)
                if (s88::MidiEvent e; read(m, e) && accept(e)) {
                    e.offset = 0;
                    if (early < int(first.size())) {
                        first[size_t(early++)] = e;
                        continue;
                    }
                    for (int i = 0; i < early; ++i)
                        late.add(first[size_t(i)]); // (too many: what was let go is kept)
                    early = 0;
                    late.add(e);
                }
            return;
        }
        if (clean.load())
            forget();
        if (wet < 0)
            wet = bypassed
                      ? 0.f
                      : 1.f; // (it begins as it is; after that a bypass takes a moment, and does not click)
        const bool stopped = rolling && !rolls;
        rolling = rolls;
        auto *machine=onPaper.load()?distributor.get():west.get();
        if (machine)
            paper(machine,l, r, n, midi, stopped);
        else {
            auto &e = studio->engine();
            auto next = midi.begin();
            const auto last = midi.end();
            for (int at = 0; at < n;) {
                int len = std::min(n - at, room), nm = 0;
                if (late.any) {
                    if (late.all)
                        events[size_t(nm++)] = {0, 0xB0, 123, 0};
                    for (int k = 0; k < 128; ++k)
                        if (late.up[size_t(k)])
                            events[size_t(nm++)] = {0, 0x80, uint8_t(k), 64};
                    for (size_t i = 0; i < 3; ++i)
                        if (late.pedal[i] >= 0)
                            events[size_t(nm++)] = {0, 0xB0, uint8_t(64 + int(i) + (i > 0)),
                                                    uint8_t(late.pedal[i])};
                    late.clear();
                }
                for (int i = 0; i < early; ++i)
                    events[size_t(nm++)] = first[size_t(i)];
                early = 0;
                for (s88::MidiEvent ev; next != last; ++next) {
                    if (!read(*next, ev))
                        continue;
                    ev.offset = std::max(0, ev.offset - at);
                    if (ev.offset >= len && at + len < n)
                        break;
                    if (drone && ev.offset >= 16 && (ev.status & 0xE0) == 0x80 && at + ev.offset < n) {
                        len = std::min(len, ev.offset);
                        break;
                    } // (the drone is an insert, which takes its note at the head of a block)
                    if (nm < int(events.size())) {
                        if (accept(ev))
                            events[size_t(nm++)] = ev;
                        continue;
                    }
                    if (const int cut = std::max(1, ev.offset); at + cut < n) {
                        len = std::min(len, cut);
                        break;
                    } // (no room for more: the rest are in the next piece, which begins here)
                    late.add(ev);
                }
                if (bpm > 0)
                    e.setHostClock(rolls, bpm, sixteenth + double(at) / getSampleRate() * bpm / 15);
                else
                    e.clearHostClock();
                strikeOffset = at;
                e.process(l + at, r + at, nullptr, len, events.data(), nm);
                pass(l + at, r + at, len, bypassed);
                dryAt += uint32_t(len);
                at += len;
            }
        }
        if (machine)
            pass(l, r, n, bypassed);
        meter(l, r, n);
    }
    /** The West Distributor, which plays on by itself from a first note: it stops when the host does, or says
     * all notes off */
    template <class Midi> void paper(s88::WestDistributor *machine,float *l, float *r, int n, const Midi &midi, bool stopped) {
        for (size_t k = 0; k < params.size(); ++k)
            if (west) toWest(k);
            else machine->setParam(westKeys[k].load(),params[k]->get());
        if (stopped)
            machine->stopNow();
        int at = 0;
        const auto take = [&](const s88::MidiEvent &e) {
            const bool on = e.status == 0x90 && e.d2 > 0,
                       off = e.status == 0xB0 && (e.d1 == 120 || e.d1 == 123);
            if (!on && !off)
                return;
            if (const int to = std::clamp(e.offset, at, n); to > at) {
                machine->process(l + at, r + at, to - at);
                at = to;
            }
            if (on) {
                machine->setPower(true);
                machine->noteNow(e.d1, float(e.d2) / 127.f);
            } else
                machine->stopNow();
        };
        if (late.all)
            machine->stopNow();
        late.clear();
        for (int i = 0; i < early; ++i)
            take(first[size_t(i)]);
        early = 0;
        for (const auto m : midi)
            if (s88::MidiEvent e; read(m, e))
                take(e);
        if (at < n)
            machine->process(l + at, r + at, n - at);
    }
    /** what comes out, or while it is bypassed what came in, as late (an instrument: nothing) */
    void pass(float *l, float *r, int n, bool bypassed, int reported=-1) {
        const float to = bypassed ? 0.f : 1.f;
        if (wet == 1 && !bypassed)
            return;
        const uint32_t behind = uint32_t(std::clamp(reported<0 ? told.load() : reported, 0, int(DRY) - 1));
        for (int i = 0; i < n; ++i) {
            wet += std::clamp(to - wet, -1.f / 256, 1.f / 256);
            const uint32_t from = (dryAt + uint32_t(i) - behind) % DRY;
            const float a = is.effect() ? dry[0][from] : 0.f, b = is.effect() ? dry[1][from] : 0.f;
            l[i] = wet == 0 ? a : a + (l[i] - a) * wet;
            r[i] = wet == 0 ? b : b + (r[i] - b) * wet;
        }
    }
    void meter(const float *l, const float *r, int n) {
        float top = 0;
        uint32_t at = heardAt.load(std::memory_order_relaxed);
        for (int i = 0; i < n; ++i, ++at) {
            top = std::max({top, std::fabs(l[i]), std::fabs(r[i])});
            heard[0][at % SCOPE].store(l[i], std::memory_order_relaxed);
            heard[1][at % SCOPE].store(r[i], std::memory_order_relaxed);
        }
        heardAt.store(at, std::memory_order_release);
        loud.store(std::max(top, loud.load(std::memory_order_relaxed) * 0.9f), std::memory_order_relaxed);
    }

    std::recursive_mutex mu; // (a host may ask for the state from inside a knob it is told of)
    std::string doc; // (the page's own copy of the song, where the page needs more than the engine does: a
                     // rack's panel, the drone's desk)
    std::vector<float> done; // where the song has each knob (with mu)
    std::vector<std::vector<Move>> mine; // where the knobs of a patch bay are in this song, if not where the
                                         // plug-in's first has them (with mu)
    std::string mapped;                  // (and as text)
    std::vector<int> paths;              // (the West Distributor's own number for each)
    std::vector<int> held;               // how many ticks more a hand is taken to be on it
    std::vector<Moved> moved;            // when each was last moved by the host or a hand, and to what
    struct Said {
        std::atomic<float> to{-1};
        Said() = default;
        Said(const Said &) {}
    };
    std::vector<Said> said; // where the host has each, by the last that either of us said

    std::atomic<uint32_t> clock{0};    // (counts what was asked for and moved, to tell which came later)
    std::atomic<uint32_t> loadedAt{0}; // when the song that is in was asked for (written with mu)
    std::atomic<uint64_t> wanted{0};   // a preset asked for on another thread: when, and which + 1
    std::array<int, 128>
        ups{}; // how often the page let each key go that the engine has not heard of yet (with mu)
    std::atomic<bool> again{false}, clean{false};
    std::atomic<int> told{0}; // the latency the host was told
    // the audio thread's own
    uint32_t revision=0;
    static constexpr int EVENTS = 4096;
    std::array<s88::MidiEvent, EVENTS> events{};
    Late late;
    std::array<s88::MidiEvent, 1024> first{}; // what came with no samples to play it in
    int early = 0;

    std::array<std::vector<float>, 3> input;
    static constexpr uint32_t DRY = 65536; // (samples kept of what came in, for the bypass)
    std::array<std::vector<float>, 2> dry;
    uint32_t dryAt = 0;
    int room = 0;   // the longest piece the engine is ready for
    float wet = -1; // 1 heard, 0 bypassed
    bool rolling = false;
};

} // namespace
