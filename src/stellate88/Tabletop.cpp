// THE TABLE (Tabletop.h): what is between the things. Read here: the song's text; time and its jumps; the strings and the
// air; and what falls. What a thing does by itself is in its own file (table/).
#include "Tabletop.h"
#include "Reckon.h"
#include "Taps.h"
#include "FxPack.h"
#include "Insert.h"
#include "Json.h"
#include "table/Band.h"
#include "table/Kinds.h"
#include "table/Rings.h"
#include "table/Thrown.h"
#include <climits>
#include <cstring>
#include <thread>

namespace s88 {
namespace tabletop {

// ------------------------------------------------------------------------------------------------ the song's text
namespace {
std::atomic<uint32_t> serials { 0 };
uint32_t bits(float v) { uint32_t u; std::memcpy(&u, &v, sizeof u); return u; }
float num(const Json& j, const char* k, float d) { return float(j[k].num(d)); }
int kindOf(const std::string& id) {
    for (int k = 0; k < KINDS; ++k) if (id == KIND[k].id) return k;
    return -1;
}
int dialOf(const Kind& k, const std::string& id) {
    for (int d = 0; d < k.many; ++d) if (id == k.dials[d].id) return d;
    return -1;
}

// what a text is, as one number, leaving out that list in it
uint64_t without(const std::string& t, const char* list) {
    const size_t from = t.find(list);
    size_t to = from;
    if (from != std::string::npos) { int deep = 0; for (to = t.find('[', from); to < t.size(); ++to) if (t[to] == '[') ++deep; else if (t[to] == ']' && --deep == 0) { ++to; break; } }
    uint64_t h = 14695981039346656037ull;
    for (size_t i = 0; i < t.size(); ++i) { if (i == from) { i = to; if (i >= t.size()) break; } h = (h ^ uint8_t(t[i])) * 1099511628211ull; }
    return h;
}

// the order things sound in: one after all that lead to it. Where strings go round, the one that would be waited for for
// ever is drawn slack: it carries what went in a step ago, and no more than it can hold
void putInOrder(Spec& s) {
    bool done[MOST_THINGS] = {};
    for (;;) {
        int next = -1, best = MOST_STRINGS + 1;
        for (int i = 0; i < s.things; ++i) {
            if (done[i] || !s.put[i].kind) continue;
            int waits = 0;
            for (const String& q : s.strings) waits += !q.belt && q.to == i && q.from != i && !done[q.from];
            if (waits < best) { best = waits; next = i; }
        }
        if (next < 0) return;
        for (String& q : s.strings) if (!q.belt && q.to == next && !done[q.from]) q.back = true;
        done[next] = true;
        s.order[s.many++] = next;
    }
}
} // namespace

std::shared_ptr<const Spec> read(const std::string& text) {
    auto out = std::make_shared<Spec>();
    Spec& s = *out;
    s.serial = ++serials;
    bool ok = false;
    const Json j = Json::parse(text, &ok);
    for (auto& l : s.lane) std::fill(std::begin(l), std::end(l), int16_t(-1));
    if (!ok || !j.isObject()) return out;
    s.rest = without(text, "\"flings\"");
    s.direct = j["direct"].integer(0) != 0;
    for (const Json& slot : j["tracks"].items()) {
        const int i = slot.integer(-1);
        if (i >= 0 && i < MOST_THINGS) s.track[i] = true;
    }
    s.seed = uint32_t(j["seed"].integer(1));
    s.bars = std::clamp(num(j, "bars", 4), 1.f, 64.f);
    s.knocks = std::clamp(num(j, "knocks", 100), 0.f, 100.f) * 0.01f;
    s.level = std::clamp(num(j, "level", 100), 0.f, 200.f) * 0.01f;
    s.cloth = std::clamp(num(j, "cloth", 0), 0.f, 1.f);
    for (const Json& q : j["thrown"].items()) { // [which, x, y, z, and how it lies: x, y, z, w]
        if (s.thrown.size() >= size_t(MOST_THROWN)) break;
        const auto v = [&](size_t k, float most) { return std::clamp(float(q[k].num(0)), -most, most); };
        Spec::Lies l; l.what = std::clamp(int(q[0].integer(0)), 0, thrown::WHATS - 1); l.at = { { v(1, 1800), v(2, 1800), v(3, 1800) }, { v(4, 1), v(5, 1), v(6, 1), v(7, 1) } };
        Turn& t = l.at.turn; const float d = std::sqrt(t.x * t.x + t.y * t.y + t.z * t.z + t.w * t.w);
        t = d > 0.1f ? Turn { t.x / d, t.y / d, t.z / d, t.w / d } : Turn {};
        s.thrown.push_back(l);
    }
    const Json& pour = j["pour"];
    if (pour.size() == 3) {
        s.pourX = std::clamp(float(pour[0].num(0)), -1e5f, 1e5f);
        s.pourY = std::clamp(float(pour[1].num(0)), -1e5f, 1e5f);
        s.grams = std::clamp(float(pour[2].num(0)), 0.f, 1000.f);
    }
    s.key = ((j["key"].integer(0) % 12) + 12) % 12;
    s.scale = uint32_t(j["scale"].integer(0xAB5)) & 0xFFF;
    if (!s.scale) s.scale = 0xFFF;
    std::string pushed[MOST_THINGS];
    for (const Json& t : j["things"].items()) {
        const int i = t["slot"].integer(-1), k = kindOf(t["kind"].str(""));
        if (i < 0 || i >= MOST_THINGS || k < 0 || s.put[i].kind) continue;
        Put& p = s.put[i];
        p.kind = &KIND[k];
        // Scores beyond the original 48 throws require modern fatigue
        // and projectile retirement even if copied from a version-one film.
        p.original = j["flingVersion"].integer(0) == 1 && j["flings"].size() <= 48;
        p.x = std::clamp(num(t, "x", 0), -1e5f, 1e5f);
        p.y = std::clamp(num(t, "y", 0), -1e5f, 1e5f);
        p.turn = std::clamp(num(t, "turn", 0), -1e5f, 1e5f) * 0.01745329f;
        // The desk grows in banks. Its two feet stay the same width.
        if (!std::strcmp(p.kind->id, "desk"))
            p.w = std::clamp(num(t, "deskWidth", p.kind->w), p.kind->w, 216.f);
        if (const Json& q = t["box"]; q.size() == 3) { // a synth: its case, and where its loudspeaker stands [x, y, degrees]
            const Json& a = t["horn"];
            p.sized = true;
            p.w = std::clamp(float(q[0].num(60)), 5.f, 600.f); p.d = std::clamp(float(q[1].num(40)), 5.f, 300.f); p.h = std::clamp(float(q[2].num(20)), 2.f, 300.f);
            for (int e = 0; e < 3; ++e) p.horn[e] = std::clamp(float(a[e].num(0)), -2000.f, 2000.f);
            const float way = p.horn[2] * 0.01745329f;
            p.bell = { true, { p.horn[0] - s88m::sin(way) * Put::HORN[1] * 0.5f, p.horn[1] + s88m::cos(way) * Put::HORN[1] * 0.5f, Put::TRAY + 25 }, { -s88m::sin(way), s88m::cos(way), 0 }, 12, 60 };
        }
        for (int d = 0; d < p.kind->many; ++d) {
            s.raw[i][d] = std::clamp(float(t["set"][p.kind->dials[d].id].num(p.kind->dials[d].rest)), 0.f, 100.f);
            p.dial[d] = meant(p.kind->dials[d], s.raw[i][d]);
        }
        if (p.kind->gear.pins) for (const Json& q : t["pins"].items()) {
            if (p.pins >= MOST_PINS) break;
            const float at = float(q[0].num(-1));
            if (!(at >= 0 && at < 1000)) continue;
            p.pin[p.pins][0] = at;
            p.pin[p.pins++][1] = std::clamp(float(q[1].num(80)), 1.f, 100.f) * 0.01f;
        }
        for (int a = 1; a < p.pins; ++a) for (int c = a; c > 0 && p.pin[c][0] < p.pin[c - 1][0]; --c) std::swap(p.pin[c], p.pin[c - 1]); // (in their order: Pins.h looks only at those beside it)
        for (const Json& q : t["lies"].items()) { // [which, over which key, how far along]
            if (p.laid >= MOST_LAID) break;
            const float key = float(q[1].num(60)), at = float(q[2].num(50));
            const int what = q[0].integer(0);
            int nth = 0;
            for (int index = 0; index < p.laid; ++index) nth += p.lies[index].what == what;
            p.lies[p.laid++] = { what, std::clamp(key, 0.f, 127.f), std::clamp(at, 0.f, 100.f) * 0.01f, std::clamp(q[3].integer(nth), 0, 99) };
        }
        for (const Json& q : t["made"].items()) { // [which part, which of those, of what]
            const int of = stuff::named(q[2].str("").c_str());
            if (p.mades < Put::MOST_MADE && of >= 0) p.made[p.mades++] = { q[0].integer(-1), q[1].integer(-1), of };
        }
        const Json& roll = t["roll"];
        if (roll["holes"].size()) { // [where, which key, how long, how hard], sorted
            auto& l = s.holes[i];
            for (const Json& q : roll["holes"].items()) {
                if (l.size() >= size_t(MOST_HOLES)) break;
                Hole h;
                h.at = std::clamp(float(q[0].num(0)), 0.f, 65536.f); h.key = uint8_t(std::clamp(q[1].integer(60), 0, 127));
                h.len = std::clamp(float(q[2].num(1)), 0.05f, 256.f); h.how = std::clamp(float(q[3].num(90)), 0.f, 127.f) / 127;
                if (!l.empty() && h.at < l.back().at) continue;
                p.roll.most = std::max(p.roll.most, h.len);
                l.push_back(h);
            }
            p.roll.holes = l.data(); p.roll.many = int(l.size()); p.roll.cut = 2166136261u;
            for (const Hole& h : l) for (uint32_t v : { bits(h.at), bits(h.len), bits(h.how), uint32_t(h.key) }) p.roll.cut = (p.roll.cut ^ v) * 16777619u + (v >> 16); // (the same holes, the same roll, whatever else of the song has changed)
            p.roll.length = std::clamp(num(roll, "length", 64), 1.f, 65536.f); p.roll.from = std::clamp(num(roll, "from", 0), 0.f, 65536.f);
            p.roll.parts = num(roll, "parts", -1); p.roll.again = roll["again"].integer(0) != 0;
        }
        p.wearing = uint32_t(t["mends"].integer(0));
        for (const Json& q : t["worn"].items()) { // [what, which key or leg, how]
            if (s.worn[i].size() >= size_t(MOST_WORN)) break;
            const Put::Worn o { q[0].integer(-1), q[1].integer(0), std::clamp(float(q[2].num(0)), -1e6f, 1e6f) };
            s.worn[i].push_back(o);
            p.wearing = p.wearing * 31u + (uint32_t(o.what) * 7u + uint32_t(o.which)) * 131u + uint32_t(int(o.how * 16));
        }
        p.worn = s.worn[i].data(); p.wears = int(s.worn[i].size());
        // (one table has so many pieces about and no more. What has too many of them for that is whole: half a thing is none)
        const size_t before = s.broken.size(); int lie = 0;
        const Json& broke = t["broken"];
        for (const Json& q : broke.items()) if (q.size() >= 11 && q[0].integer(0) >= 0) ++lie;
        for (const Shard& b : s.broken) if (b.free && b.form >= 0) ++lie;
        if (before + broke.size() <= size_t(MOST_SHARDS) && lie <= MOST_PIECES) for (const Json& q : broke.items()) { // [which form of it or -1, its parts, its broken bonds, and the rest of them, and if it lies about: x, y, z, and how it lies: x, y, z, w]
            const auto v = [&](size_t k, float most) { return std::clamp(float(q[k].num(0)), -most, most); };
            const auto half = [&](size_t k) { return uint64_t(std::clamp(q[k].num(0), 0., 4294967295.)); };
            Shard b; b.slot = i; b.form = std::clamp(int(q[0].integer(0)), -1, 63); b.parts = uint32_t(half(1)); b.bonds = half(2) | half(3) << 32; b.free = q.size() >= 11;
            if (b.free) {
                Turn& t_ = b.at.turn; b.at = { { v(4, 1800), v(5, 1800), v(6, 1800) }, { v(7, 1), v(8, 1), v(9, 1), v(10, 1) } };
                const float d = std::sqrt(t_.x * t_.x + t_.y * t_.y + t_.z * t_.z + t_.w * t_.w);
                t_ = d > 0.1f ? Turn { t_.x / d, t_.y / d, t_.z / d, t_.w / d } : Turn {};
            }
            if (b.form == -1 && q.size() == (b.free ? 14 : 7)) {
                b.grams = std::clamp(v(q.size() - 3, p.kind->grams), 0.f, p.kind->grams);
                b.peak = std::max(0.f, v(q.size() - 2, 1e9f));
                b.ground = std::max(0.f, v(q.size() - 1, 1e9f));
            }
            s.broken.push_back(b);
            for (size_t index = 0; index < q.size() && index < 14; ++index) p.wearing = (p.wearing ^ uint32_t(int64_t(std::clamp(q[index].num(0), -1e12, 1e12) * 16))) * 16777619u; // (broken otherwise, it is put there again as the song has it)
        }
        for (const Json& q : t["rests"].items()) { // [x, y, z, half as long, half as wide, at what angle, grams]
            if (p.rested >= MOST_THROWN) break;
            const auto v = [&](int k, float most) { return std::clamp(float(q[size_t(k)].num(0)), -most, most); };
            p.rests[p.rested++] = { v(0, 1e4f), v(1, 1e4f), v(2, 1e4f), v(3, 200), v(4, 200), v(5, 100), v(6, 1e5f), q[7].integer(-1) };
        }
        if (p.kind->gear.step > 0) { // [the slot that turns it, how far for one of its steps]
            p.root = t["train"][0].integer(-1);
            p.ratio = std::clamp(float(t["train"][1].num(0)), 0.f, 64.f);
            p.way = t["train"][2].num(1) < 0 ? -1.f : 1.f;
            p.push = t["push"][0].integer(-1); // [the slot its lever leans on, the dial it moves]
            pushed[i] = t["push"][1].str("");
        }
        s.things = std::max(s.things, i + 1);
        if (std::strcmp(p.kind->id, "looper") == 0) {
            s.multipleDecks = s.deck >= 0;
            s.deck = i;
        }
        if (std::strcmp(p.kind->id, "tape") == 0) s.tape = i;
    }
    const auto there = [&](int i) { return i >= 0 && i < s.things && s.put[i].kind; };
    for (int i = 0; i < s.things; ++i) if (s.put[i].root >= 0 && (!there(s.put[i].root) || s.put[i].kind->gear.step <= 0)) s.put[i].root = -1;
    for (int i = 0; i < s.things; ++i) if (Put& p = s.put[i]; p.push >= 0) {
        p.pushes = !there(p.push) || p.push == i ? -1 : s.put[p.push].sized && pushed[i] == "*" ? Put::KNOB : dialOf(*s.put[p.push].kind, pushed[i]);
        if (p.pushes == -1) p.push = -1;
    }
    for (const Json& t : j["strings"].items()) {
        String q;
        q.from = t[0].integer(-1); q.fromEnd = t[1].integer(0);
        q.to = t[2].integer(-1); q.toEnd = t[3].integer(0);
        q.level = std::clamp(float(t[4].num(100)), 0.f, 100.f) * 0.01f;
        q.belt = t[5].integer(0) != 0;
        if (!there(q.from) || !there(q.to) || s.strings.size() >= size_t(MOST_STRINGS)) continue;
        if (!q.belt && (q.fromEnd < 0 || q.fromEnd >= s.put[q.from].kind->out || q.toEnd < 0 || q.toEnd >= s.put[q.to].kind->in)) continue;
        if (!std::strcmp(s.put[q.to].kind->id, "scope")) continue; // passive leads never silence the microphone
        if (!q.belt && (!std::strcmp(s.put[q.to].kind->id, "out") || !std::strcmp(s.put[q.from].kind->id, "in"))) s.tied[q.from] = true;
        if (!q.belt && q.to == s.tape) s.taped = true;
        s.strings.push_back(q);
    }
    putInOrder(s);
    for (const Json& t : j["hands"].items()) { // [which knob, thing, dial]
        const int h = t[0].integer(-1), i = t[1].integer(-1);
        if (h < 0 || h >= HANDS || !there(i)) continue;
        const int d = dialOf(*s.put[i].kind, t[2].str(""));
        if (d >= 0) s.hand[h] = { i, d };
    }
    size_t points = 0;
    for (const Json& t : j["gestures"].items()) { // [thing, dial, [at, to, at, to ...]]
        const int i = t[0].integer(-1);
        if (!there(i)) continue;
        Lane l;
        l.thing = i;
        l.dial = dialOf(*s.put[i].kind, t[1].str(""));
        if (l.dial < 0) continue;
        const Json& v = t[2];
        for (size_t k = 0; k + 1 < v.size() && points < MOST_POINTS; k += 2) {
            const double when = std::clamp(v[k].num(0), -1e9, 1e9);
            if (!l.at.empty() && when < l.at.back().first) continue; // (in order, or not at all)
            l.at.push_back({ when, std::clamp(float(v[k + 1].num(0)), 0.f, 100.f) }); ++points;
        }
        if (l.at.empty()) continue;
        if (int16_t& one = s.lane[i][l.dial]; one >= 0) s.lanes[size_t(one)] = std::move(l); // (the last that is said of a dial)
        else { one = int16_t(s.lanes.size()); s.lanes.push_back(std::move(l)); }
    }
    if (const Json& q = j["room"]; q.isObject()) {
        RoomIs& o = s.room;
        o.on = true;
        o.w = std::clamp(num(q, "w", 800), 200.f, 4000.f); o.d = std::clamp(num(q, "d", 600), 200.f, 4000.f); o.h = std::clamp(num(q, "h", 300), 200.f, 1500.f);
        o.mix = std::clamp(num(q, "mix", 50), 0.f, 100.f);
        for (int k = 0; k < int(std::size(WALLS)); ++k) if (q["walls"].str("WOOD") == WALLS[k].id) o.walls = k;
    }
    s.chosen = j["chosen"].integer(-1);
    if (!there(s.chosen)) s.chosen = -1;
    for (int m = 0; m < 2; ++m) {
        const Json& q = j["mics"][m];
        const auto far = [](const Json& v, double none) { return std::clamp(float(v.num(none)), -1e4f, 1e4f); };
        s.mic[m] = { far(q[0], m ? 20 : -20), far(q[1], 60), far(q[2], 45) };
        for (const Json& t : j["walk"][m].items()) { // [when, x, y, z]
            if (s.walk[m].size() >= MOST_WALK) break;
            const Vec to { far(t[1], 0), far(t[2], 0), far(t[3], 45) };
            const double when = std::clamp(t[0].num(0), 0., 1e6);
            if (s.walk[m].empty() || when > s.walk[m].back().first + 1e-6) s.walk[m].push_back({ when, to });
        }
    }
    for (const Json& t : j["flings"].items()) { // [when, which, x, y, z, how fast: x, y, z, how it turns: x, y, z]
        if (s.flings.size() >= MOST_FLINGS) break;
        const auto v = [&](int k, float most) { return std::clamp(float(t[size_t(k)].num(0)), -most, most); };
        const auto number = [&](int i) {
            return t[size_t(i)].type() == Json::Type::Number && std::isfinite(t[size_t(i)].num());
        };
        if (!number(0) || !number(1) || t[0].num() < 0 || t[0].num() >= s.bars * 16 ||
            t[1].num() != t[1].integer(-1)) continue;
        Spec::Fling f;
        f.at = std::clamp(t[0].num(0), 0., 1e6); f.what = t[1].integer(-1);
        if (f.what >= thrown::SLOT) {
            const int slot = f.what - thrown::SLOT;
            if (slot >= s.things || !s.put[slot].kind) continue;
            const Kind& k = *s.put[slot].kind;
            if (!k.make || !k.out || !k.parts || k.parts > 64 || !(k.grams > 0)) continue;
            if (!std::strcmp(k.id, "fan") || !std::strcmp(k.id, "airbed") ||
                !std::strcmp(k.id, "the-drop")) continue;
            if (std::any_of(s.strings.begin(), s.strings.end(), [&](const auto& a) {
                return a.belt && (a.from == slot || a.to == slot);
            })) continue;
            if (t.size() != 2 && t.size() != 5 && t.size() != 8 && t.size() != 11) continue;
            if (std::any_of(s.flings.begin(), s.flings.end(), [&](const auto& q) { return q.what == f.what; })) continue;
        } else if (f.what < 0 || f.what >= thrown::WHATS) continue;
        f.from = { { v(2, 1800), v(3, 1800), v(4, 1800) }, {} };
        if (f.what >= thrown::SLOT) {
            const auto& stand = s.put[f.what - thrown::SLOT];
            const float x = std::min(1800.f, s.room.on ? s.room.w / 2 : 1800.f);
            const float y = std::min(1800.f, s.room.on ? s.room.d / 2 : 1800.f);
            if (t[2].isNull() && t[3].isNull() && t[4].isNull()) {
                if (std::fabs(stand.x) >= x || std::fabs(stand.y) >= y) continue;
                f.from.turn.w = 0;
            }
            else if (!number(2) || !number(3) || !number(4) ||
                     std::fabs(t[2].num()) >= x || std::fabs(t[3].num()) >= y ||
                     t[4].num() < 0 || t[4].num() > (s.room.on ? s.room.h : 1800)) continue;
            bool valid = true;
            for (int i = 5; i < int(t.size()); ++i) valid &= number(i);
            if (!valid) continue;
        }
        f.v = { v(5, 3000), v(6, 3000), v(7, 3000) }; f.spin = { v(8, 60), v(9, 60), v(10, 60) };
        if (f.what >= thrown::SLOT) {
            Put& p = s.put[f.what - thrown::SLOT];
            if (length(f.v) > 1200 || length(f.spin) > (p.kind->grams >= 300000 ? 8 : 24)) continue;
            if (f.from.turn.w != 0) {
                if (p.brassOnly()) f.from.at.z -= 58.6f;
                p.release = f.from.at;
            }
        }
        s.flings.push_back(f);
    }
    std::stable_sort(s.flings.begin(), s.flings.end(), [](const Spec::Fling& a, const Spec::Fling& b) { return a.at < b.at; });
    return out;
}

// ------------------------------------------------------------------------------------------------ the table, running
constexpr int PACE = 12, PACES = 60; // how many times as fast as the song the table goes to where the song has jumped, played live, with much on it and with little: it does so much and no more in one block
constexpr int KEPT = 16;       // places a round is kept at
constexpr double ROUNDS = 16 * 64; // sixteenths: the longest round there is, and as much as is asked for at once (hits)
constexpr size_t BODY = 2304;  // the most a thing's body may be, in bytes

// what the audio thread has written down for whoever asks on another: the last whole one. The writer never waits; a reader who is overtaken reads again
struct Page {
    std::unique_ptr<std::atomic<uint32_t>[]> word;
    size_t room = 0;
    std::atomic<uint32_t> turn { 0 }, many { 0 };
    void make(size_t words) { word = std::make_unique<std::atomic<uint32_t>[]>(words); room = words; }
    void write(const void* from, size_t words) {
        const auto* p = static_cast<const unsigned char*>(from);
        const uint32_t t = turn.load(std::memory_order_relaxed);
        turn.store(t + 1, std::memory_order_relaxed);
        std::atomic_thread_fence(std::memory_order_release);
        many.store(uint32_t(words), std::memory_order_relaxed);
        for (size_t i = 0; i < words; ++i) { uint32_t v; std::memcpy(&v, p + 4 * i, 4); word[i].store(v, std::memory_order_relaxed); }
        turn.store(t + 2, std::memory_order_release);
    }
    size_t read(std::vector<uint32_t>& to) const {
        to.resize(room);
        for (;;) {
            const uint32_t t = turn.load(std::memory_order_acquire);
            if (t & 1) { std::this_thread::yield(); continue; }
            const size_t n = std::min<size_t>(many.load(std::memory_order_relaxed), room);
            for (size_t i = 0; i < n; ++i) to[i] = word[i].load(std::memory_order_relaxed);
            std::atomic_thread_fence(std::memory_order_acquire);
            if (turn.load(std::memory_order_relaxed) == t) return n;
        }
    }
};

static Need thingNeed(const Kind& k, double sr);
struct Unit::State {
    const double sr;
    World w;
    // Provision publishes a complete node. The audio thread only looks it
    // up on a change of spec. Older entries live until this State retires,
    // so revisiting a kind in this slot can reuse its buffers safely.
    struct Entry {
        const Kind* kind;
        std::unique_ptr<Thing> thing;
        Entry* next;
    };
    std::atomic<Entry*> made[MOST_THINGS] {};
    Thing* find(int slot, const Kind* kind) const {
        for (auto* p = made[slot].load(std::memory_order_acquire); p; p = p->next)
            if (p->kind == kind) return p->thing.get();
        return nullptr;
    }
    uint32_t serial = 0;
    const Kind* was[MOST_THINGS] = {};
    float raw[MOST_THINGS][MOST_DIALS] = {};
    int into = 0, left = 0;       // samples since the last step, and until the next
    bool ran = false;
    double expect = 0;
    long round = 0;
    int idle = 0;
    float pourX = 0, pourY = 0, grams = 0;
    // What was thrown and lies about, as the song has it: bodies of nobody's. And what is in the air: a hand's, not the song's, so it goes on
    // over the end of a round and wherever the song jumps. Once it lies still the page writes it down, and it is one of the song's
    // Whoever throws writes down n and `asked`, and says ASKED. From then on it is the audio thread's, which has its own copy of all that (`own`) and says where it came to lie
    // (`at`, `on`) before it says LIES. Whoever throws may take it again when it is over and no body belongs to it any more
    struct Asked { int what = 0, one = -1; Pose at; Vec v, spin; };
    struct Toss { std::atomic<int> is { Unit::Lain::NONE }, body { -1 }; uint32_t n = 0; Asked asked; Pose at; int on = -1; Asked own; float secs = 0; };
    static constexpr int TOSSES = 4;
    static constexpr float UNSAID = 10;
    static constexpr float LONGEST = 8;                           // seconds. Whatever still rolls then is taken as it is
    Toss toss[TOSSES];
    Spec::Lies lies[MOST_THROWN]; int lying = 0;
    int laid[MOST_THROWN] {};
    bool byHand = false; // something was thrown since the round began: how it all stands by now is not only the song's doing
    void scatter() {
        w.self = -1;
        for (int i = 0; i < lying; ++i) {
            bool taken = false; // (it is the one that is in the air)
            for (const Toss& q : toss) taken = taken || ((q.is.load() == Lain::FLIES || q.is.load() == Lain::LIES) && q.own.one == i);
            laid[i] = taken ? -1 : thrown::put(w, bodies, lies[i].what, lies[i].at);
            if (laid[i] >= 0) bodies.sleeps(laid[i]);
        }
    }
    void scatter(const Spec& s) { // the song has other ones
        if (std::equal(lies, lies + lying, s.thrown.begin(), s.thrown.end())) return;
        for (int i = 0; i < lying; ++i) if (laid[i] >= 0) bodies.take(laid[i]);
        for (Toss& q : toss) if (q.is.load() == Lain::LIES && q.body >= 0) { bodies.take(q.body); q.own.one = -1; q.body = -1; }
        lie(s);
        scatter();
    }
    void lie(const Spec& s) { std::fill_n(laid, MOST_THROWN, -1); lying = std::min(int(s.thrown.size()), MOST_THROWN); std::copy_n(s.thrown.begin(), lying, lies); }
    using Lain = Unit::Lain;
    bool tossing() const { for (const Toss& q : toss) if (q.is.load(std::memory_order_acquire) == Lain::ASKED || q.is.load() == Lain::FLIES) return true; return false; }
    void fly() {
        for (Toss& q : toss) if (q.is.load(std::memory_order_acquire) == Lain::ASKED) {
            w.self = -1;
            q.own = q.asked;
            q.secs = 0; q.is.store(Lain::FLIES); byHand = true;
            if (const int one = q.own.one; one >= 0 && one < lying && laid[one] >= 0) { bodies.take(laid[one]); laid[one] = -1; }
            q.body = thrown::put(w, bodies, q.own.what, q.own.at, q.own.v, q.own.spin);
            if (q.body < 0) q.is.store(Lain::GONE);
            idle = 0;
        }
    }
    // taken out for a moment, while the table is put back, and let go again
    bool catches() {
        bool any = false;
        for (Toss& q : toss) if (q.is.load() == Lain::FLIES && q.body >= 0) {
            if (bodies.there(q.body)) { const Moving& m = bodies.of(q.body); q.own.at = m.is; q.own.v = m.v; q.own.spin = m.spin; bodies.take(q.body); any = true; }
            q.body = -1;
        } else if (q.is.load() == Lain::LIES) q.body = -1; // (nobody has written it down)
        return any;
    }
    void releases() { w.self = -1; for (Toss& q : toss) if (q.is.load() == Lain::FLIES && q.body < 0) { q.body = thrown::put(w, bodies, q.own.what, q.own.at, q.own.v, q.own.spin); byHand = true; } }
    void lands() {
        for (Toss& q : toss) if (q.is.load(std::memory_order_relaxed) == Lain::FLIES) {
            if (!bodies.there(q.body)) { q.body = -1; q.is.store(Lain::GONE, std::memory_order_release); continue; }
            const Moving& m = bodies.of(q.body);
            if (m.awake && (q.secs += w.dt) < LONGEST) continue;
            q.at = m.is; q.on = bodies.under(q.body); q.secs = 0; q.is.store(Lain::LIES, std::memory_order_release);
        } else if (q.is.load(std::memory_order_relaxed) == Lain::LIES && q.body >= 0 && (q.secs += w.dt) > UNSAID) q.body = -1; // (nobody has written it down: it lies there until the round is over, and there is room to throw another)
    }
    float handWas[HANDS] = { 50, 50, 50, 50, 50, 50, 50, 50 };

    // a place in a round, to come back to
    // The delay line and all seek points for a slot are made together before
    // its first publication. Neither moves or shrinks while audio may read it.
    struct History {
        Put put;
        float raw[MOST_DIALS];
        World::Limbs limbs;
        unsigned char body[BODY];
    };
    std::unique_ptr<History[]> history[MOST_THINGS];
    static size_t samples(double sr) {
        size_t n = 1024;
        while (double(n) < sr * .27 + STEP * 2) n *= 2;
        return n;
    }
    static Need slotNeed(double sr) {
        return Need(KEPT * sizeof(History) + samples(sr) * sizeof(float),
                    std::max(KEPT * sizeof(History), samples(sr) * sizeof(float)));
    }
    struct Place {
        uint32_t serial = 0; long round = 0, step = -1; double inc16 = 0;
        Loose loose[MOST_LOOSE];
        Knock knocks[World::MOST_KNOCKS];
        int nKnocks = 0;
        Vec mic[2];
        int laid[MOST_THROWN], flung = 0;
        std::pair<int, int> leant[MOST_THINGS]; int nLeant = 0;
        double clock = 0;                     // where the bodies' time was, where none of them were there
        int64_t album = -1; size_t pages = 0; // where the bodies are in it, and how much of it is this place's. -1: nobody's were there. -2: there was no room for them, or another round has it by now
    };
    std::vector<Place> kept;
    size_t filled = 0;            // how much of the bodies' album is (Bodies::album): they are in it at those places, one after the other

    // sound
    Sound in[MOST_THINGS], out[MOST_THINGS];
    float slack[MOST_STRINGS][2][STEP] = {};
    Bodies bodies;
    Rings rings;                  // what they meet, heard
    Rough<16> boards;             // what comes down on them, over the knock that goes through
    float boardL = 0, boardR = 0;
    float loud[MOST_THINGS] = {}, wood = 0, woodV = 0, woodAt = 0, sum = 0;
    Vec blown[MOST_THINGS];
    Vec mic[2];
    // a band in a room (table/Band.h)
    Band band;
    Scatter impactRoom;
    RoomIs room;
    bool hadImpact = false;
    float limEnv = 0.f, limRel = 0.9996f;
    static constexpr float CRASH_S = 3, EASES = 1.f, HOLDS = 2.4f; // s after the last blow; where the limit begins, and what nothing passes
    int crashing = 0;
    Some dozes = 0, carries = 0; // which things are still and hear nothing in this step; and whose keys are held over the end of a round
    int block = 0;                   // how far into the block the sound is

    explicit State(double rate) : sr(rate), kept(KEPT) {
        boards.provision(sr, 0.07f);
        rings.provision(sr); bodies.rate(sr);
        static_assert(sizeof(Shard) % 4 == 0 && std::is_trivially_copyable_v<Shard>);
        shards.make(MOST_SHARDS * sizeof(Shard) / 4);
        w.bodies = &bodies; w.laid = laid; w.rings = &rings;
        band.provision(sr); band.rest();
        limRel = float(s88m::exp(-1.0 / (0.030 * sr)));
        impactRoom.prepare(sr);
        impactRoom.set(RoomIs { true, 800, 600, 300, 1, 100 }, 0.f);
    }
    ~State() {
        for (auto& slot : made) {
            auto* p = slot.load();
            while (p) { auto* next = p->next; delete p; p = next; }
        }
        for (auto& p : wear) delete p.load();
    }

    void provision(const Spec& s) {
        for (int i = 0; i < s.things; ++i) {
            const Kind* k = s.put[i].kind;
            if (!k) continue;

            if (!history[i]) {
                history[i] = std::make_unique<History[]>(KEPT);
                w.air[i].line.assign(samples(sr), 0.f);
            }
            if (k->wears && !wear[i].load(std::memory_order_acquire)) { auto p = std::make_unique<Page>(); p->make(MOST_WORN * 3); wear[i].store(p.release(), std::memory_order_release); }
            if (!k->make || find(i, k)) continue;
            std::unique_ptr<Thing> t(k->make());
            if (t->bodySize() > BODY) continue;
            t->provision(sr);
            auto* entry = new Entry { k, std::move(t), made[i].load(std::memory_order_relaxed) };
            made[i].store(entry, std::memory_order_release);
        }
        if (goes(s)) bodies.make();
    }


    Need lacks(const Spec& s) const {
        Need all;
        for (int i = 0; i < s.things; ++i)
            if (const Kind* k = s.put[i].kind) {
                if (!history[i]) all += slotNeed(sr);
                if (k->make && !find(i, k)) all += thingNeed(*k, sr);
            }
        return all;
    }

    // ---- what is broken and how worn it all is by now, for the page (Unit::broken, Unit::worn): said a hundred times a second, and at once where the song has changed
    Page shards; std::atomic<Page*> wear[MOST_THINGS] {};
    int unsaid = 0; bool hurt = false;
    void says(const Spec& s, int n, bool now) {
        if ((unsaid += n) < int(sr * 0.01) && !now) return;
        unsaid = 0;
        Shard all[MOST_SHARDS];
        const int shardCount = bodies.broken(w, s.put, all, MOST_SHARDS);
        if (shardCount || hurt) shards.write(all, size_t(shardCount) * sizeof(Shard) / 4);
        hurt = shardCount > 0;
        float list[MOST_WORN * 3];
        for (int i = 0; i < w.things; ++i) if (Page* p = wear[i].load(std::memory_order_acquire); p && w.thing[i]) p->write(list, size_t(w.thing[i]->worn(list, MOST_WORN)) * 3);
    }

    // What the song throws, as it was when the round was reckoned so far. Another one where that is over already, or one gone: what came of it is wrong, and the table goes back to
    // before it and comes here again (`again`). The places kept before that are still good, if nothing else of the song is another
    Spec::Fling flings_[MOST_FLINGS]; int many = 0, flung = 0; // (flung: how many of them have gone in this round)
    uint64_t rest = 0; float bars = 0; bool again = false;
    static constexpr int SHORT_SCORE = 48; // original maximum number of throws
    void throws(const Spec& s, uint32_t was_, bool first) {
        const int n = int(s.flings.size());
        int same = 0; while (same < std::min(n, many) && s.flings[size_t(same)] == flings_[same]) ++same;
        double early = 1e18; // (the first that is another)
        if (same < n) early = s.flings[size_t(same)].at;
        if (same < many) early = std::min(early, flings_[same].at);
        if ((n > SHORT_SCORE) != (many > SHORT_SCORE)) early = -1;
        if (!first && same < std::max(n, many)) {
            const auto instrument = [](const Spec::Fling& f) { return f.what >= thrown::SLOT; };
            if (std::any_of(flings_ + same, flings_ + many, instrument) ||
                std::any_of(s.flings.begin() + same, s.flings.end(), instrument)) early = -1;
        }
        if (!first && (s.bars != bars || early < double(w.now) * STEP * w.inc16)) again = true;
        if (!first && s.rest == rest) for (Place& p : kept) if (p.serial == was_ && double(p.step) * STEP * p.inc16 <= early) p.serial = s.serial;
        std::copy_n(s.flings.begin(), n, flings_); many = n; rest = s.rest; bars = s.bars;
    }
    // all that is broken of those, as the song has it
    void broken(const Spec& s, int i) { bodies.breaks(w, s.broken.data(), int(s.broken.size()), i); }

    // ---- what the song says now, taken over at the start of a block
    void take(const Spec& s, bool running) {
        if (s.serial == serial) return;
        const bool first = serial == 0;
        Some mended = 0;
        const uint32_t before = serial;
        serial = s.serial;
        w.sr = sr; w.dt = float(STEP / sr);
        w.seed = s.seed; w.cloth = s.cloth; w.key = s.key; w.scale = s.scale;
        w.things = s.things;
        ++w.paths;
        w.screenCount = 0;
        if (room.on != s.room.on) {
            band.clearWalls();
            for (auto& a : w.air) a.mic = false;
        }
        throws(s, before, first);
        room = s.room;
        for (int i = 0; i < MOST_THINGS; ++i) {
            const Kind* k = i < s.things ? s.put[i].kind : nullptr;
            if (k && std::strcmp(k->id, "baffle") == 0) w.screens[w.screenCount++] = i;
            if (k != was[i]) { for (auto& l : w.limbs) l = {}; w.nPresses = 0; }
            w.thing[i] = k && k->make ? find(i, k) : nullptr;
            Air& a = w.air[i];
            a.open = k && k->out && !s.tied[i];
            if (first || k != was[i]) { a.valid = a.still = 0; a.mic = false; band.forget(i); }
            if (k == was[i] && !first) {
                Put& p = w.put[i];
                if (p.wearing != s.put[i].wearing) mended |= Some(1) << i;
                p.kind = k;
                p.sized = s.put[i].sized; p.w = s.put[i].w; p.d = s.put[i].d; p.h = s.put[i].h; p.bell = s.put[i].bell; std::copy_n(s.put[i].horn, 3, p.horn);
                p.laid = s.put[i].laid; std::copy_n(s.put[i].lies, MOST_LAID, p.lies);
                p.mades = s.put[i].mades; std::copy_n(s.put[i].made, Put::MOST_MADE, p.made);
                p.roll = s.put[i].roll; p.worn = s.put[i].worn; p.wears = s.put[i].wears; p.wearing = s.put[i].wearing;
                p.rested = s.put[i].rested; std::copy_n(s.put[i].rests, MOST_THROWN, p.rests);
                if (k && k->gear.step > 0) {
                    const Put& q = s.put[i];
                    p.pins = q.pins; std::copy_n(&q.pin[0][0], 2 * MOST_PINS, &p.pin[0][0]);
                    p.root = q.root; p.ratio = q.ratio; p.way = q.way;
                    p.push = q.push; p.pushes = q.pushes;
                }
                continue;
            }
            was[i] = k;
            for (Loose& q : w.loose) if (q.on && q.from == i) q.on = 0;
            bodies.gather(i);
            stand(s, i);
            if (w.thing[i] && !first) { w.thing[i]->reset(); broken(s, i); start(i); }
        }
        for (int i = 0; i < s.things; ++i) if (mended >> i & 1 && w.thing[i]) { // (whole again, or as broken as the song says)
            bodies.gather(i);
            broken(s, i);
            start(i, true, true);
        }
        leads(s);
        const bool poured = s.grams != grams || s.pourX != pourX || s.pourY != pourY;
        grams = s.grams;
        pourX = s.pourX;
        pourY = s.pourY;
        if (!running) {
            if (first || again) restart(s, first ? 0 : round);
            else if (poured) pour(s);
            again = false;
        }
        if (!first) scatter(s);
        idle = 0;
    }
    // who does not hear each thing through the air: what it is tied to, and all that its own sound comes from by strings
    void leads(const Spec& s) {
        for (Some& q : w.led) q = 0;
        std::fill_n(w.inputs, MOST_THINGS, 0);
        for (const String& q : s.strings) if (!q.belt) {
            ++w.inputs[q.to];
            w.led[q.to] |= tabletop::some(q.from);
        }
        for (int k = 0; k < s.things; ++k) for (int i = 0; i < s.things; ++i) if (w.led[i] >> k & 1) w.led[i] |= w.led[k];
        for (const String& q : s.strings) if (!q.belt) w.led[q.from] |= tabletop::some(q.to);
    }
    void stand(const Spec& s, int i) {
        w.put[i] = i < s.things ? s.put[i] : Put {};
        if (i < s.things) std::copy_n(s.raw[i], MOST_DIALS, raw[i]);
    }
    void start(int i, bool held = false, bool goesOn = false) {
        w.turn(i);
        if (Thing* t = w.thing[i]) {
            if (!held) t->held(w, false);
            if (goesOn) t->seam(w); else t->begin(w);
            if (!bodies.built(i)) { t->builds(w); bodies.restore(w); }
        } else bodies.restore(w);
    }

    // ---- time
    // Only a new table or a jump starts with an empty room.
    void restart(const Spec& s, long r, bool seek = false) {
        band.rest();
        impactRoom.reset();
        impactRoom.set(RoomIs { true, 800, 600, 300, 1, 100 }, 0.f);
        hadImpact = false;
        limEnv = 0.f; crashing = 0;
        w.heavy = false;
        ++w.paths;
        // Start the listeners with the same silence as a fresh table.
        // A long tail before a seek must not change who wakes first.
        dozes = w.hearing = 0;
        w.thump = sum = wood = woodV = 0; w.floor = {}; boards.reset(); rings.reset();
        for (auto& a : slack) for (auto& b : a) std::fill_n(b, STEP, 0.f);
        for (int i = 0; i < s.things; ++i) {
            Air& a = w.air[i];
            a.valid = a.still = a.quietAtStep = 0;
            a.mic = false;
            loud[i] = 0;
            if (!w.thing[i]) continue;
            if (seek) w.thing[i]->jump(w.band ? w.player[i].keys : i == s.chosen ? w.keys : nullptr);
            else w.thing[i]->reset();
        }
        beginRound(s, r, -1, false);
    }
    // Put the movement back at the start. Let every sound ring on,
    // even when a key is released or struck again on this sample.
    void beginRound(const Spec& s, long r, int held = -1, bool goesOn = true) {
        idle = 0;
        round = r; flung = 0; rings.seam();
        for (int m = 0; m < 2; ++m) mic[m] = micAt(s, m);
        const double gone = (double(w.now - 1) * STEP + w.span) / sr; // (how long the round was that is over)
        w.now = 0;
        for (auto& l : w.limbs) l = {};
        w.nPresses = 0;
        w.nHits = w.nKnocks = 0;
        std::fill_n(w.knob, MOST_THINGS, 0.f);
        w.jolt = 0;
        nLeant = 0;
        byHand = false;
        const bool caught = catches(), rolls = goesOn && bodies.free();
        const auto goes = [&](int slot) { return rolls && slot >= 0 && slot < s.things && w.thing[slot] && w.thing[slot]->carries(); };
        for (Loose& q : w.loose) if (q.on && !goes(q.from)) q.on = 0;
        for (int i = -1; i < MOST_THINGS; ++i) if (!goes(i)) bodies.gather(i);
        for (int i = 0; i < s.things; ++i) { stand(s, i); aim(s, i, handWas, 1); }
        if (bodies.free()) bodies.seam(gone); else { for (int i = -1; i < MOST_THINGS; ++i) bodies.gather(i); bodies.bare(w); }
        for (int i = 0; i < s.things; ++i) if (!bodies.built(i)) broken(s, i);
        for (int k = 0; k < s.many; ++k) start(s.order[k], s.order[k] == held || carries >> s.order[k] & 1, goesOn);
        wings(s);
        pour(s);
        lie(s);
        scatter();
        if (caught) releases();
    }
    // After an arena reset a released slot is gone until the next
    // round. Its empty stand stays hidden, just as in the picture.
    void wings(const Spec& s) {
        Some hidden = 0;
        bool any = false;
        for (const auto& f : s.flings) if (f.what >= thrown::SLOT) {
            any = true;
            if (f.from.turn.w != 0) hidden |= Some(1) << (f.what - thrown::SLOT);
        }
        if (any) bodies.wings(hidden, room.on ? room.w : 3600, room.on ? room.d : 3600);
    }
    // Rebuild after Bodies::full, without rerunning earlier flings.
    void mends(const Spec& s) {
        const bool caught = catches();
        for (Loose& q : w.loose) q.on = 0;
        bodies.bare(w);
        for (int i = 0; i < s.things; ++i) broken(s, i);
        for (int k = 0; k < s.many; ++k) start(s.order[k], true, true);
        wings(s);
        scatter();
        if (caught) releases();
    }
    void pour(const Spec& s) {
        if (s.grams > 0) {
            const int wasSelf = w.self;
            w.self = -1; // poured from above the table
            w.pour(s.pourX, s.pourY, s.grams);
            w.self = wasSelf;
        }
    }
    void keep(const Spec& s) {
        if (byHand || tossing()) return; // (that is not the song's)
        const long per = std::max(1L, long(16 * s.bars / w.inc16 / STEP) / KEPT);
        if (w.now % per || w.now / per >= KEPT) return;
        Place& p = kept[size_t(w.now / per)];
        p.serial = s.serial; p.round = round; p.step = w.now; p.inc16 = w.inc16;
        for (int i = 0; i < s.things; ++i) if (s.put[i].kind) {
            History& h = history[i][size_t(w.now / per)];
            h.put = w.put[i];
            h.limbs = w.limbs[i];
            std::copy_n(raw[i], MOST_DIALS, h.raw);
            if (Thing* t = w.thing[i]) if (t->bodySize()) std::memcpy(h.body, t->body(), t->bodySize());
        }
        std::copy_n(w.loose, MOST_LOOSE, p.loose);
        std::copy_n(w.knocks, World::MOST_KNOCKS, p.knocks);
        p.nKnocks = w.nKnocks;
        std::copy_n(mic, 2, p.mic); std::copy_n(laid, MOST_THROWN, p.laid); p.flung = flung;
        std::copy_n(leant, MOST_THINGS, p.leant); p.nLeant = nLeant;
        p.clock = bodies.clock();
        const size_t n = bodies.size();
        if (bodies.empty()) { p.album = -1; return; }
        if (p.album < 0 || p.pages < n) { // (a little over, for when it comes by here again)
            p.pages = n + n / 8;
            p.album = filled + p.pages <= bodies.pages() ? int64_t(filled) : -2;
            if (p.album >= 0) filled += p.pages;
        }
        if (p.album >= 0) bodies.keep(bodies.album() + p.album);
    }
    // (another round: its places are put where these were)
    void forget() { for (Place& p : kept) { p.album = -2; p.pages = 0; } filled = 0; }
    // the song is somewhere else: stand as it would have stood there
    // (all at once, or `most` steps now and the rest in the blocks after it: comes())
    bool coming = false, freed = false;
    void jump(const Spec& s, double pos, double inc, const float* hands, long most = LONG_MAX) {
        const double all = 16. * double(s.bars);
        const long r = long(std::floor(pos / all + 1e-9));
        const long target = long(std::floor((pos - double(r) * all) / inc + 1e-4)) / STEP;
        w.inc16 = inc;
        const Place* best = nullptr;
        for (const Place& p : kept)
            if (p.serial == s.serial && p.round == r && p.album > -2 && p.step > 0 && p.step <= target && std::fabs(p.inc16 - inc) < 1e-12 && (!best || p.step > best->step)) best = &p;
        const double start = double(r) * all;
        w.pos16 = start;
        if (!best && (kept[0].round != r || kept[0].serial != s.serial)) forget(); // (not from under the one that it goes to)
        freed = catches() || (coming && freed);
        restart(s, r, true);
        if (best) {
            w.now = best->step;
            for (int i = 0; i < s.things; ++i) { // (kept by the same song's text, but for what it throws: what they point to is where this one has it)
                if (!s.put[i].kind) continue;
                const History& h = history[i][size_t(best - kept.data())];
                Put& p = w.put[i]; p = h.put;
                w.limbs[i] = h.limbs;
                std::copy_n(h.raw, MOST_DIALS, raw[i]);
                if (Thing* t = w.thing[i]) if (t->bodySize()) std::memcpy(t->body(), h.body, t->bodySize());
                p.roll = s.put[i].roll; p.worn = s.put[i].worn;
            }
            std::copy_n(best->loose, MOST_LOOSE, w.loose);
            std::copy_n(best->knocks, World::MOST_KNOCKS, w.knocks);
            w.nKnocks = best->nKnocks;
            if (best->album >= 0) bodies.back(bodies.album() + best->album); else bodies.clock(best->clock);
            std::copy_n(best->mic, 2, mic); std::copy_n(best->laid, MOST_THROWN, laid); flung = best->flung;
            std::copy_n(best->leant, MOST_THINGS, leant); nLeant = best->nLeant;
        }
        coming = true;
        comes(s, pos, inc, hands, most);
    }
    // further on its way there; false: it is not there yet, and is not heard
    bool comes(const Spec& s, double pos, double inc, const float* hands, long most) {
        const double all = 16. * double(s.bars), start = double(round) * all;
        const long sample = long(std::floor((pos - start) / inc + 1e-4)), target = sample / STEP;
        w.silent = true;
        w.span = STEP;
        while (w.now < target && most-- > 0) { w.pos16 = start + double(w.now) * STEP * inc; step(s, hands, true); }
        w.silent = false;
        w.nHits = 0;
        if (w.now < target) return false;
        coming = false;
        if (freed) releases();
        w.thump = 0; w.floor = {}; // (what landed on the way here was not heard)
        w.pos16 = start + double(w.now) * STEP * inc;
        w.span = upTo(s, w.pos16, inc);
        w.block = 0;
        w.past = this->into = int(sample - target * STEP);
        step(s, hands, true);
        w.past = 0;
        left = std::min(STEP - this->into, upTo(s, pos, inc));
        return true;
    }
    // samples until the round ends: the next one begins on its own first sample, and cuts the step short
    int upTo(const Spec& s, double pos, double inc) const {
        const double to = std::ceil((double(round + 1) * 16 * double(s.bars) - pos) / inc - 1e-4);
        return to < STEP ? std::max(1, int(to)) : STEP;
    }

    // ---- a step
    // each dial goes to where the song has it, in about a fiftieth of a second. k: how much of the way now
    void aim(const Spec& s, int i, const float* hands, float k) {
        const Put& to = s.put[i];
        Put& p = w.put[i];
        if (!to.kind) return;
        const Vec shift = k < 1 && w.thing[i] ? w.thing[i]->travel() : Vec{};
        Vec centre{to.x, to.y, 0};
        if (shift.x != 0 || shift.y != 0) {
            const float c = s88m::cos(to.turn), sn = s88m::sin(to.turn);
            centre.x += c * shift.x - sn * shift.y;
            centre.y += sn * shift.x + c * shift.y;
        }
        const float turn = to.turn + shift.z;
        p.x += (centre.x - p.x) * k; p.y += (centre.y - p.y) * k;
        if (p.turn != turn) {
            const float angle = std::remainder(turn - p.turn, 6.28318531f);
            p.turn = std::fabs(angle) < .00001f ? turn : p.turn + angle * k;
        }
        bool held = false; // (one of the hands is on it: asked once, and not for each dial)
        if (hands) for (int h = 0; h < HANDS; ++h) held = held || s.hand[h].thing == i;
        for (int d = 0; d < to.kind->many; ++d) {
            float want = s.raw[i][d];
            if (w.running && s.lane[i][d] >= 0) want = laneAt(s.lanes[size_t(s.lane[i][d])], w.pos16, want);
            if (held) for (int h = 0; h < HANDS; ++h) if (s.hand[h].thing == i && s.hand[h].dial == d && std::isfinite(hands[h])) want = std::clamp(want + (hands[h] - 50) * 2, 0.f, 100.f);
            float& at = raw[i][d];
            if (at == want) continue;
            const Dial& q = to.kind->dials[d];
            at = q.curve >= CHOICE || std::fabs(want - at) < 0.01f ? want : at + (want - at) * k;
            p.dial[d] = meant(q, at);
        }
    }
    // the levers of cams: each moves a dial of what it leans on, from where the song has it, and two on one dial add up
    std::pair<int, int> leant[MOST_THINGS] = {};
    int nLeant = 0;
    void lean(const Spec& s) {
        float by[MOST_THINGS] = {};
        std::fill_n(w.knob, MOST_THINGS, 0.f);
        for (int i = 0; i < s.things; ++i) {
            const Put& p = s.put[i];
            if (p.push < 0 || !w.thing[i] || !w.put[p.push].kind) continue;
            w.turn(i);
            const float more = w.thing[i]->leans(w);
            if (p.pushes == Put::KNOB) { w.knob[p.push] = std::clamp(w.knob[p.push] + more, -100.f, 100.f); continue; }
            int n = 0;
            while (n < nLeant && leant[n] != std::pair(p.push, p.pushes)) ++n;
            if (n == nLeant) leant[nLeant++] = { p.push, p.pushes };
            by[n] += more;
        }
        for (int n = 0; n < nLeant; ++n) {
            const auto [i, d] = leant[n];
            w.put[i].dial[d] = meant(w.put[i].kind->dials[d], std::clamp(raw[i][d] + by[n], 0.f, 100.f));
        }
    }
    static float laneAt(const Lane& l, double pos, float before) {
        const auto next = std::upper_bound(l.at.begin(), l.at.end(), pos, [](double p, const std::pair<double, float>& q) { return p < q.first; });
        if (next == l.at.begin()) return before;
        const auto last = next - 1;
        if (next == l.at.end() || next->first - last->first > 1) return last->second;
        const float f = float((pos - last->first) / std::max(1e-9, next->first - last->first));
        return last->second + (next->second - last->second) * f;
    }
    // where a microphone is carried to by now: from one place to the next in a straight line, setting off and arriving gently
    Vec micAt(const Spec& s, int m) const {
        const auto& l = s.walk[m];
        if (l.empty()) return s.mic[m];
        const double pos = w.pos16 - double(round) * 16 * double(s.bars);
        const auto next = std::upper_bound(l.begin(), l.end(), pos, [](double p, const std::pair<double, Vec>& q) { return p < q.first; });
        if (next == l.begin()) return l.front().second;
        if (next == l.end()) return l.back().second;
        const auto last = next - 1;
        const float f = float((pos - last->first) / (next->first - last->first));
        return last->second + (next->second - last->second) * (f * f * (3 - 2 * f));
    }
    // what the song throws in this step: each at its own sample of the round, and once
    void flings(const Spec& s) {
        if (flung >= int(s.flings.size()) || !(w.inc16 > 0)) return;
        // The step starts on a sample. Accumulating the host clock one
        // sample at a time can put it just below that integer after a
        // long run. Floor only the authored event, never the clock.
        const double pos = w.pos16 - double(round) * 16 * double(s.bars);
        const long now = std::lround(pos / w.inc16);
        for (; flung < int(s.flings.size()); ++flung) {
            const Spec::Fling& f = s.flings[size_t(flung)];
            const long late = long(std::floor(f.at / w.inc16 + 1e-4)) - now;
            if (late >= w.span) return;
            w.self = -1;
            if (f.what >= thrown::SLOT) {
                if (s.flings.size() > SHORT_SCORE) bodies.scheduled(-1, flung + 1, true);
                bodies.launch(w, f.what - thrown::SLOT, f.from, f.v, f.spin, float(std::max(0L, late)));
            } else {
                // Preserve the contact history of existing scores. For
                // longer volleys make room before the next allocation.
                const bool longScore = s.flings.size() > SHORT_SCORE;
                const auto put = [&] { return thrown::put(w, bodies, f.what, f.from, f.v, f.spin, float(std::max(0L, late))); };
                int n = put();
                if (longScore) {
                    if (n < 0) { bodies.scheduled(-1, flung + 1); n = put(); }
                    bodies.scheduled(n, flung + 1);
                }
            }
        }
    }
    Turn lastPose[MOST_THINGS] {};
    Vec lastSource[MOST_THINGS] {}, lastMic[2] {};
    float lastTurn[MOST_THINGS] {}, lastLoss[MOST_THINGS] {};
    void paths() {
        auto moved = [&](Vec& last, Vec at) {
            if (last.x != at.x || last.y != at.y || last.z != at.z) { last = at; ++w.paths; }
        };
        for (int m=0;m<2;++m) moved(lastMic[m],mic[m]);
        for (int i=0;i<w.things;++i) if (w.put[i].kind) {
            moved(lastSource[i],w.source(i));
            if (w.bodies && w.bodies->hangs(i)) {
                const Turn q = w.bodies->stood(w,i).turn;
                Turn& t = lastPose[i];
                if (t.x != q.x || t.y != q.y || t.z != q.z || t.w != q.w) {
                    t = q; ++w.paths;
                }
            }
            const float turn=w.put[i].turn;
            if (lastTurn[i]!=turn) { lastTurn[i]=turn; ++w.paths; }
        }
        for (int j=0;j<w.screenCount;++j) {
            const float loss=w.put[w.screens[j]].dial[dials::baffle::LOSS];
            if (lastLoss[j]!=loss) { lastLoss[j]=loss; ++w.paths; }
        }
    }
    void step(const Spec& s, const float* hands, bool keeps) {
        if (keeps && w.running) keep(s);
        for (int m = 0; m < 2; ++m) mic[m] = mic[m] + (micAt(s, m) - mic[m]) * std::min(1.f, w.dt * 8);
        rings.listen(mic); // Frame voices store the distance at contact.
        if (w.running) flings(s);
        const float k = std::min(1.f, w.dt * 50);
        for (const auto& [i, d] : leant) if (w.put[i].kind && d < w.put[i].kind->many) w.put[i].dial[d] = meant(w.put[i].kind->dials[d], raw[i][d]);
        nLeant = 0;
        for (auto& q : leant) q = { 0, 0 };
        for (int i = 0; i < s.things; ++i) if (s.put[i].kind) aim(s, i, hands, k);
        lean(s);
        if (!w.silent) paths();
        for (const String& q : s.strings) if (q.belt && w.thing[q.from] && w.thing[q.to]) {
            if (s.put[q.to].root >= 0 && s.put[q.to].root == s.put[q.from].root) continue; // (one train: that belt is in its ratios)
            w.turn(q.to); w.thing[q.to]->turned(w, w.thing[q.from]->turns());
        }
        for (int i = 0; i < s.things; ++i) if (s.put[i].root == i && w.thing[i]) { w.turn(i); w.rim[i] = {}; w.thing[i]->drive(w, w.rim[i].from, w.rim[i].to); }
        for (int i = 0; i < s.things; ++i) if (const int r = s.put[i].root; r != i) w.rim[i] = r < 0 ? World::Rim {} : World::Rim { w.rim[r].from * double(s.put[i].ratio), w.rim[r].to * double(s.put[i].ratio) };
        tellKnocks();
        if (!w.silent) rings.step(w.span);
        if (!w.silent && bodies.movingSlots()) for (int i = 0; i < s.things; ++i) {
            Air& a = w.air[i];
            // Sleeping receivers may still remember the source's old
            // position. Once silence has cleared even the longest path,
            // the first wave of a new impact starts where it happened.
            if (a.quietAtStep > sr * .27 + 512 && a.still <= STEP)
                for (int j = 0; j < s.things; ++j) for (auto& ear : w.ears[j]) ear[i].on = false;
            a.quietAtStep = a.still;
        }
        bodies.step(w);
        if (w.heavy) {
            if (!w.silent) crashing = int(CRASH_S * sr);
            w.heavy = false;
        }
        if (!w.silent && (!s.flings.empty() || bodies.movingSlots() || !bodies.still() || !rings.quiet() || !boards.quiet())) hadImpact = true;
        if (bodies.full()) mends(s);
        if (!w.silent) lands();
        for (Loose& q : w.loose) if (q.on) {
            const Moving& m = bodies.of(q.body);
            if (!m.on) { q.on = 0; continue; }
            q.at = m.is.at; q.v = m.v; q.spin = m.spin; q.still = m.awake ? 0 : q.still + 1;
        }
        for (int q = 0; q < s.many; ++q) {
            const int i = s.order[q];
            Thing* t = w.thing[i];
            if (!t) continue;
            w.turn(i);
            band.source(w,i);
            const bool silent = w.silent;
            w.picture = !silent && band.picture(i);
            w.silent |= w.picture;
            t->step(w);
            w.picture = false;
            w.silent = silent;
        }
        if (w.jolt > 0.3f) bodies.wake(w.joltAt, 120, w.jolt);
        w.jolt = 0;
        ++w.now;
        if (w.silent) w.limbsPress(STEP, 0);
    }
    void tellKnocks() {
        const int n = w.nKnocks;
        int kept_ = 0;
        Knock due[World::MOST_KNOCKS];
        int dueCount = 0;
        for (int i = 0; i < n; ++i) { Knock q = w.knocks[i]; if (--q.due <= 0) due[dueCount++] = q; else w.knocks[kept_++] = q; }
        w.nKnocks = kept_;
        for (int i = 0; i < dueCount; ++i) if (Thing* t = w.thing[due[i].to]) { w.turn(due[i].to); w.deep = due[i].deep; t->knocked(w, due[i].how); }
        w.deep = 0;
    }

    // ---- sound
    void sound(const Spec& s, const FxCtx& ctx, float* L, float* R, int n) {
        w.into = into;
        w.samples = n;
        w.hears = 0;
        for (uint8_t& q : w.asked) q = 0;
        for (int q = 0; q < s.many; ++q) for (int e = 0; e < s.put[s.order[q]].kind->in; ++e) {
            std::fill_n(in[s.order[q]].l[e], n, 0.f); std::fill_n(in[s.order[q]].r[e], n, 0.f);
        }
        // Feedback is always STEP samples late, even when a round ends
        // partway through a movement step and 'into' goes back to zero.
        const auto delayAt = [&](int x) { return (w.next + uint32_t(x)) % STEP; };
        for (size_t k = 0; k < s.strings.size(); ++k) { // what goes round, from a step ago
            const String& q = s.strings[k];
            if (!q.back || q.belt) continue;
            for (int i = 0; i < n; ++i) { in[q.to].l[q.toEnd][i] += slack[k][0][delayAt(i)]; in[q.to].r[q.toEnd][i] += slack[k][1][delayAt(i)]; }
        }
        float coupled[2][STEP] {};
        float mixL[STEP] = {}, mixR[STEP] = {}, wireL[STEP] = {}, wireR[STEP] = {};
        for (int o = 0; o < s.many; ++o) {
            const int i = s.order[o];
            const Kind& k = *s.put[i].kind;
            for (int e = 0; e < k.out; ++e) { std::fill_n(out[i].l[e], n, 0.f); std::fill_n(out[i].r[e], n, 0.f); }
            w.turn(i);
            if (room.on || microphones) {
                if (dozes >> i & 1) for (int e = 0; e < k.in && dozes >> i & 1; ++e) for (int x = 0; x < n; ++x) if (in[i].l[e][x] != 0 || in[i].r[e][x] != 0) { dozes &= ~tabletop::some(i); break; }
            }
            if (dozes >> i & 1) {} // (it is still, and nothing comes to it: its ends are silent, as they were cleared)
            else if (Thing* t = w.thing[i]) t->play(w, in[i], out[i], n);
            else if (std::strcmp(k.id, "in") == 0) { std::copy_n(L, n, out[i].l[0]); std::copy_n(R, n, out[i].r[0]); } // the way in: what the track plays
            else if (k.in && !k.out) for (int x = 0; x < n; ++x) { wireL[x] += in[i].l[0][x]; wireR[x] += in[i].r[0][x]; } // the way out
            if (k.out) band.radiate(w, i, out[i], n, room, air, s.direct ? 0.f : 1.f);
            float pk = 0;
            const auto up = [&](float v) {
                v = std::fabs(v);
                if (!(v < 256)) pk = 256;
                else if (v > pk) pk = v;
            };
            for (int e = 0; e < k.out; ++e) for (int x = 0; x < n; ++x) {
                up(out[i].l[e][x]); up(out[i].r[e][x]);
            }
            if (!k.out) for (int x = 0; x < n; ++x) {
                up(in[i].l[0][x]); up(in[i].r[0][x]);
            }
            if (w.overload || pk >= 256) {
                for (int e = 0; e < k.out; ++e) {
                    std::fill_n(out[i].l[e], n, 0.f);
                    std::fill_n(out[i].r[e], n, 0.f);
                }
                if (w.thing[i]) w.thing[i]->reset();
                pk = 0;
                std::fill_n(w.contact,n,0.f);
                w.overload = w.conducted = false;
            }
            if (w.conducted) {
                const Vec source = w.source(i);
                for (int ear = 0; ear < 2; ++ear) {
                    const Vec v = source - mic[ear];
                    const float scale = 235 / std::sqrt(22500 + dot(v,v));
                    for (int j = 0; j < n; ++j) coupled[ear][j] += w.contact[j] * scale;
                }
                std::fill_n(w.contact,n,0.f);
                w.conducted = false;
            }
            if (ctx.probes) for (int e = 0; e < k.out; ++e) {
                const TapPlace probe { TAP_PLACE_THING, int8_t(ctx.probeTrack), int16_t(i * 4 + e) };
                if (ctx.probes->placeWatched(probe)) {
                    const float *l = out[i].l[e], *r = out[i].r[e];
                    ctx.probes->capturePair(probe, l, r, l, r, n, nullptr, nullptr);
                }
            }
            loud[i] = std::max(pk, loud[i] * (1 - 0.0004f * float(n)));
            for (size_t c = 0; c < s.strings.size(); ++c) {
                const String& q = s.strings[c];
                if (q.from != i || q.belt) continue;
                const float *l = out[i].l[q.fromEnd], *r = out[i].r[q.fromEnd];
                if (!q.back) { for (int x = 0; x < n; ++x) { in[q.to].l[q.toEnd][x] += l[x] * q.level; in[q.to].r[q.toEnd][x] += r[x] * q.level; } continue; }
                const auto held = [&](float v) { v *= q.level; return v / std::sqrt(1 + v * v); };
                for (int x = 0; x < n; ++x) { slack[c][0][delayAt(x)] = held(l[x]); slack[c][1][delayAt(x)] = held(r[x]); }
            }
        }
        // Publish together, after every ear has read the same history.
        for (int i = 0; i < s.things; ++i) {
            Air& a = w.air[i];
            if (!a.open) a.mic = false;
            if (a.open || (s.put[i].kind && s.put[i].kind->out && (w.hears & ~w.led[i] & ~tabletop::some(i)))) hear(i, *s.put[i].kind, n, mixL, mixR);
            else a.valid = 0; // (nobody listens: it costs nothing)
        }
        // The feedback paths of moving sources belong to a physics step.
        // Do not admit listeners partway through it on a short host call.
        if (!bodies.movingSlots() || w.ends(n)) w.hearing = w.hears;
        if (w.floor.ns > 0) {
            const World::Floor& q = w.floor;
            const float weight = std::min(1.f, s88m::pow(q.ns / 14, 0.4f)), how = 0.2f * s88m::pow(q.ns, 0.45f);
            boards.contact(how, 0.5f + 1.3f * q.hard - 0.4f * weight, q.hard, weight, q.n, std::max(0, q.when - into));
            boardL = 60 / std::max(60.f, length(q.at - mic[0])); boardR = 60 / std::max(60.f, length(q.at - mic[1]));
            w.floor = {};
            hadImpact = true;
        }
        float under[2][STEP] = {};
        boards.play(under[0], under[1], n, boardL, boardR);
        rings.listens(mic, room.on ? room.w : 3600, room.on ? room.d : 3600);
        rings.play(under[0], under[1], n, into);
        float frameL[STEP] = {}, frameR[STEP] = {};
        rings.frames(frameL, frameR, n, into);
        float coupling[STEP];
        rings.pickup(frameL, frameR, n, s.knocks, coupling);
        for (int x = 0; x < n; ++x) {
            frameL[x] += coupling[x] * Rings::takes(coupled[0][x]);
            frameR[x] += coupling[x] * Rings::takes(coupled[1][x]);
        }
        float impL[STEP], impR[STEP], rawImp[STEP];
        for (int x = 0; x < n; ++x) {
            const float push = w.thump;
            w.thump = 0;
            if (push > 0.f) hadImpact = true;
            woodV += push * 1.6f * woodAt; woodV -= (woodAt * woodAt * wood + 2.4f * woodAt * 0.12f * woodV); wood += woodV;
            const float rl = wood + under[0][x], rr = wood + under[1][x];
            impL[x] = rl * s.knocks + frameL[x];
            impR[x] = rr * s.knocks + frameR[x];
            rawImp[x] = std::max({std::fabs(rl), std::fabs(rr), std::fabs(impL[x]), std::fabs(impR[x])});
        }
        if (room.on || microphones) {
            for (int i = 0; i < s.things; ++i) if (w.air[i].open) band.said(w, i, n);
            band.near(w, room, s.level, block, n);
            if (room.on) band.walls(w, room, mixL, mixR, n, impL, impR);
            band.done();
        }
        if (!room.on && !band.roomQuiet()) band.rings(mixL, mixR, n);
        const float direct = room.on ? 0.f : 1.f; // (in a room the blows are in the pair already)
        if (room.on && !impactRoom.quiet()) {
            const float none[STEP] = {};
            impactRoom.addSpace(none, none, mixL, mixR, n, 1.f);
        }
        if (!room.on && hadImpact) {
            // The blows alone: the tune must not move to another room when something lands.
            impactRoom.addSpace(impL, impR, mixL, mixR, n, 1.f);
        }
        const auto guard = [](float v) {
            if (!std::isfinite(v)) return 0.f;
            const float a = std::fabs(v);
            return a <= 2.4f ? v : std::copysign(2.4f + 1.0f * (a - 2.4f) / (a - 1.4f), v);
        };
        const bool hasStrips = (room.on || microphones) && band.players() > 0;
        float stripSumL[STEP] = {}, stripSumR[STEP] = {}, stripMax[STEP] = {}, linkGain[STEP];
        bool needStripMeasure = false;
        if (hasStrips && air > 0) {
            if (crashing > 0 || limEnv > EASES) needStripMeasure = true;
            else for (int x = 0; x < n; ++x) if (rawImp[x] >= 1.f) { needStripMeasure = true; break; }
            if (needStripMeasure) band.nearMeasure(w, block, n, stripSumL, stripSumR, stripMax);
        }
        bool limited = false;
        for (int x = 0; x < n; ++x) { // the table itself, struck, and the small hard things that land on it
            float a = (wireL[x] + mixL[x] + impL[x] * direct) * s.level, b = (wireR[x] + mixR[x] + impR[x] * direct) * s.level;
            if (!std::isfinite(a)) a = 0.f;
            if (!std::isfinite(b)) b = 0.f;
            // After a heavy blow (measured before floor volume), one linked soft limit holds
            // the pair and every player strip alike. Light hits and pure playing pass untouched.
            if (rawImp[x] >= 1.f) crashing = int(CRASH_S * sr);
            float loudest = 0.f;
            if (crashing > 0) {
                loudest = std::max(std::fabs(a), std::fabs(b));
                if (needStripMeasure)
                    loudest = std::max({ loudest, std::fabs(a + stripSumL[x]), std::fabs(b + stripSumR[x]), stripMax[x] });
                --crashing;
            }
            limEnv = std::max(loudest, limEnv * limRel);
            if (limEnv < 1e-9f) limEnv = 0;
            float g = 1.f;
            if (limEnv > EASES) {
                const float over = limEnv - EASES, room_ = HOLDS - EASES;
                g = (EASES + room_ * over / (over + room_)) / limEnv;
                a *= g; b *= g;
                limited = true;
            }
            linkGain[x] = g;
            air += std::clamp((s.direct ? 0.f : 1.f) - air, -.001f, .001f);
            L[x] = guard(a);
            R[x] = guard(b);
            L[x] *= air; R[x] *= air;
            sum = std::max(std::fabs(L[x]) + std::fabs(R[x]), sum * 0.9998f);
        }
        if (limited && needStripMeasure) band.nearLimit(w, block, n, linkGain);
        if (into + n >= w.span && std::fabs(wood) + std::fabs(woodV) < 1e-9f) wood = woodV = 0; // (what is left of a knock would slow down all that comes after)
        if (ctx.strikeOut) for (int i = 0; i < w.nHits; ++i) {
            const auto& hit = w.hits[i];
            const int after = w.inc16 > 0 ? int(std::lround((hit.pos16 - w.pos16) / w.inc16)) : 0;
            ctx.strikeOut(ctx.strikeTarget, ctx.struckFrom + block + std::max(0, after - into), hit.note, hit.how);
        }
        w.next += uint32_t(n);
        w.samples = 0;
        w.nHits = 0;
    }
    // What sounds goes into the air, for whoever listens. The two room microphones hear what is untied: as late and as soft as it is far. 30 cm away it is as loud as by a string
    void hear(int i, const Kind& k, int n, float* mixL, float* mixR) {
        Air& a = w.air[i];
        if (a.line.empty()) return;
        const uint32_t mask = uint32_t(a.line.size() - 1);
        // Two coherent patches share the amplitude of a wide soundboard.
        const int paths = room.on && k.bell.span > 0 ? 4 : 2;
        auto& far = a.targetFar;
        auto& gain = a.targetGain;
        if (a.open && (!a.mic || a.paths != w.paths)) {
            a.paths = w.paths;
            for (int m = 0; m < paths; ++m) {
                const Vec from = paths == 2 ? w.source(i) :
                    w.patch(i, k.bell.at + Vec { (m < 2 ? -.5f : .5f)*k.bell.span, 0, 0 });
                const Vec receiver = mic[m%2];
                const float cm = length(from - receiver);
                far[m] = a.delay(cm, sr);
                gain[m] = band.pairGain(room,i,cm)*w.pass(from, receiver)*(paths == 2 ? 1.f : .5f);
                if (room.on || microphones) {
                    a.direct[m].aim(w.put[i], w.ray(i, receiver - from), cm, sr);
                    if (!a.mic) a.direct[m].reset();
                }
                if (!a.mic) { a.far[m] = far[m]; a.gain[m] = gain[m]; }
            }
        }
        a.mic = a.open;
        // An open case no longer couples the whole cabinet panel to the air.
        // A grand piano's exposed strings and soundboard still radiate directly.
        const bool openGrand = k.id && std::strcmp(k.id, "piano") == 0;
        const float panel = !openGrand && bodies.thrownFrame(i) && bodies.level(i) > 0 ?
            1 / std::sqrt(1 + 2400 * bodies.panelLoad(i) / std::max(1.f,k.grams)) : 1.f;
        for (int x = 0; x < n; ++x) {
            float v = 0;
            for (int e = 0; e < k.out; ++e)
                v += 0.5f * (out[i].l[e][x] + out[i].r[e][x]);
            const uint32_t at = w.next + uint32_t(x);
            v *= panel;
            a.line[at & mask] = std::isfinite(v) ? v : 0;
            a.valid = std::min(mask, a.valid + 1);
            a.still = std::fabs(v) < 1e-9f ? std::min(mask, a.still + 1) : 0;
            if (a.open) for (int m = 0; m < paths; ++m) {
                float& d = a.far[m];
                float& g = a.gain[m];
                d += std::clamp((far[m] - d) * 0.002f, -0.05f, 0.05f);
                g += (gain[m] - g) * 0.002f;
                float sample = a.sample(at + 1, d + 1);
                (m%2 ? mixR : mixL)[x] += g * (room.on || microphones ? a.direct[m].filter(sample) : sample);
            }
        }
    }

    bool quiet() const {
        if (sum >= 1e-6f || w.nKnocks || w.thump > 0 || tossing() || !boards.quiet() || !rings.quiet() || !bodies.still() || !impactRoom.quiet() || !band.roomQuiet()) return false;
        if (w.band) { for (const World::Player& p : w.player) if (p.held()) return false; }
        else for (uint32_t k : w.keys) if (k) return false; // (a key held after its string has died is still to be seen coming up)
        for (Thing* t : w.thing) if (t && !t->quiet()) return false;
        return true;
    }
    bool asleep() const { return idle >= int(sr * (room.on ? 0.28 : 0.1)); }

    int pace() const {
        int goes_ = 0; for (int i = 0; i < MOST_BODIES; ++i) if (bodies.there(i)) if (const Moving& m = bodies.of(i); m.held == Held::FREE && m.awake) ++goes_;
        return std::clamp(480 / (2 + w.things + 3 * goes_), PACE, PACES);
    }
    void run(const Spec& s, const float* hands, float* L, float* R, int n, const Clock& clk, const FxCtx& c) {
        if (bodies.adopt()) { bodies.bare(w); for (Place& p : kept) p.serial = 0; } // (from here on something can go about)
        const bool other = s.serial != serial;
        bool moved = false;
        for (int h = 0; h < HANDS; ++h) if (hands[h] != handWas[h]) { handWas[h] = hands[h]; moved = true; }
        take(s, clk.running);
        fly();
        sit(s, c);
        // Only seated tracks have a direct sound to crossfade on joining mid-song.
        // Backing up the block clock can put sample zero a fraction above zero.
        if (air < 0) air = s.direct || (w.standing && clk.running && clk.pos16 > .5 * clk.inc16) ? 0 : 1;
        woodAt = 6.2831853f * 96 / float(sr);
        const double all = 16. * double(s.bars);
        w.reel = s.tape >= 0 ? c.reel : nullptr;
        w.reelAt = 0;
        if (moved) idle = 0;
        const long most = c.live ? long(pace()) * std::max(1, n / STEP) : LONG_MAX;
        if (!clk.running && coming) { coming = false; if (freed) releases(); left = 0; }
        if (clk.running && (!ran || again || std::fabs(clk.pos16 - expect) > 0.01 || (coming && clk.pos16 >= double(round + 1) * all - 1e-9))) { w.running = true; again = false; if (w.band) band.settle(w); else keys(s, c); jump(s, clk.pos16, clk.inc16, hands, most); idle = 0; }
        else if (coming) { keys(s, c); comes(s, clk.pos16, clk.inc16, hands, most); }
        else if (!clk.running && ran) idle = 0;
        w.running = clk.running;
        w.inc16 = clk.inc16 > 0 ? clk.inc16 : clk.bpm / 15 / sr;
        ran = clk.running;
        expect = clk.pos16 + clk.inc16 * n;
        if (c.cabinet && s.deck >= 0) {
            // The cabinet is a monitor. Its position follows the two ears,
            // but it never writes air, strings, tape or the near microphones.
            const int d = s.deck;
            float wire = 0;
            if (s.tied[d]) for (const auto& q : s.strings)
                if (q.from == d && !q.belt && !std::strcmp(s.put[q.to].kind->id, "out"))
                    wire += q.level;
            for (int ch = 0; ch < 2; ++ch) {
                const Vec from = w.patch(d, {ch ? 24.f : -24.f, 0, 88});
                const float gain = Air::level(length(from - mic[ch])) * w.pass(from, mic[ch]);
                c.cabinet[ch] = s.level * (s.tied[d] ? wire : gain);
            }
        }
        if (coming) { std::fill_n(L, n, 0.f); std::fill_n(R, n, 0.f); says(s, n, other); return; }

        for (int i = 0; i < n;) {
            w.reelAt = i;
            if (left <= 0) {
                left = STEP;
                into = 0;
                if (clk.running) {
                    const double pos = clk.pos16 + clk.inc16 * i;
                    w.pos16 = pos;
                    if (pos >= double(round + 1) * all - 1e-9) {
                        // A new strike on the downbeat starts a fresh voice.
                        bool carry = c.held;
                        if (c.struck) for (int k = 0; k < c.struck->n; ++k)
                            if (c.struck->now[k].at == c.struckFrom + i) carry = false;
                        forget();
                        carries = w.band ? band.holds(w, c.struckFrom, i) : 0;
                        beginRound(s, long(std::floor(pos / all + 1e-9)),
                                   carry && !w.band ? s.chosen : -1);
                        carries = 0;
                    }
                    left = upTo(s, pos, clk.inc16);
                } else w.pos16 += w.inc16 * STEP;
                w.span = left;
                w.block = i;
                if (!asleep() || clk.running) step(s, hands, true);
                dozes = 0;
                if (room.on || microphones) {
                    band.look(w, room, mic);
                    for (int k = 0; k < s.things; ++k) if (w.thing[k] && w.thing[k]->quiet() && band.still(k)) dozes |= tabletop::some(k);
                }
                if (asleep() && clk.running && !quiet()) idle = 0;
                if (!asleep()) for (int k = 0; k < s.things; ++k) if (w.thing[k] && (w.now & 63) == 0) { w.self = k; blown[k] = w.wind({ w.put[k].x, w.put[k].y, w.put[k].high() * 0.6f }, k); }
            }
            int m = std::min(n - i, left);
            m = std::min(m, noted(s, c, i, m));
            if (w.nPresses) { m = std::max(1, w.limbsPress(into, m)); idle = 0; for (int k = 0; k < s.things; ++k) if (w.limbs[k].any()) dozes &= ~tabletop::some(k); }
            block = w.block = i;
            const Some audible = w.band ? band.sounds(i, m) : 0;
            dozes &= ~(audible & ~band.pictures());
            // The reel feeds the tape machine independently of its input lead.
            // A silent player can still have a recorded loop playing back.
            if (w.reel) dozes &= ~tabletop::some(s.tape);
            // Sleep only at step boundaries. Wake at the actual input
            // sample, never at the start of a block containing it.
            for (int x = 0; x < m; ++x) {
                const int at = i + x;
                const auto* r = w.reel;
                if (!(audible && band.sounds(at, 1)) && std::fabs(L[at]) + std::fabs(R[at]) < 1e-6f &&
                    (!r || std::fabs(r->l[at]) + std::fabs(r->r[at]) < 1e-6f)) continue;
                if (asleep() && x > 0) m = x;
                else idle = 0;
                break;
            }
            if (asleep()) {
                std::fill_n(L + i, m, 0.f);
                std::fill_n(R + i, m, 0.f);
                w.nHits = 0;
                if (crashing > 0) crashing = std::max(0, crashing - m);
                if (limEnv > 0.f) {
                    for (int x = 0; x < m; ++x) limEnv *= limRel;
                    if (limEnv < 1e-9f) limEnv = 0.f;
                }
            } else {
                sound(s, c, L + i, R + i, m);
                if (m == left) idle = quiet() ? idle + STEP : 0;
            }
            left -= m;
            into += m;
            i += m;
        }
        if (w.band) band.settle(w);
        says(s, n, other);
    }
    // who plays what in this block: the tracks that stand at a thing, and the Table's own at the chosen one, if nobody does there
    bool microphones=false;
    float air = -1;
    void sit(const Spec& s, const FxCtx& c) {
        for (auto& l : w.lyrics) l = {};
        if (s.chosen >= 0) w.lyrics[s.chosen] = c.lyrics;
        Stand list[MOST_THINGS];
        int standCount = 0;
        Some taken = 0;
        for (int k = 0; k < c.standing; ++k) {
            const Stand& q = c.stands[k];
            if (q.slot < 0 || q.slot >= s.things || !s.put[q.slot].kind || taken >> q.slot & 1 || !q.notes) continue;
            w.lyrics[q.slot] = q.lyrics;
            taken |= tabletop::some(q.slot); list[standCount] = q;
            list[standCount++].track = s.track[q.slot];
        }
        w.standing = taken;
        // Borrow the stand's timed lifts without changing the microphone path.
        const bool own=s.chosen>=0 && c.struck && w.thing[s.chosen];
        microphones=standCount || (own && w.thing[s.chosen]->timedLifts());
        if (!standCount && !own) { if (w.band) { band.sit(w, nullptr, 0); w.alone(); idle = 0; } return; }
        if (!w.band) idle = 0;
        if (s.chosen >= 0 && !(taken >> s.chosen & 1) && c.struck && standCount < MOST_THINGS) {
            Stand chosenStand;
            chosenStand.slot = s.chosen; chosenStand.notes = c.struck; chosenStand.bend = std::isfinite(c.bend) ? c.bend : 0; chosenStand.pedal = c.pedal; chosenStand.soft = c.soft; chosenStand.sostenuto = c.sostenuto;
            list[standCount++] = chosenStand;
        }
        band.sit(w, list, standCount);
    }
    // which keys are down, for whom. A jump has to know it before it goes: what is not down now was let go on the way
    void keys(const Spec& s, const FxCtx& c) { if (w.band) return; w.turn(-1); std::copy_n(c.down, 4, w.keys); w.pedal = c.pedal; w.soft = c.soft; w.sostenuto = c.sostenuto; w.whose = w.chosen = s.chosen; }
    // the notes struck at sample i, told to the chosen thing; how many samples there are to the next one
    int noted(const Spec& s, const FxCtx& c, int i, int most) {
        if (w.band) {
            Some whom = 0;
            most = std::max(1, band.play(w, c.struckFrom, i, most, whom));
            if (whom) { idle = 0; dozes &= ~(whom & ~band.pictures()); }
            return most;
        }
        if (i == 0) keys(s, c);
        if (i == 0 && s.chosen >= 0) if (Thing* t = w.thing[s.chosen]) { w.turn(s.chosen); t->held(w, c.held); }
        if (!c.struck) return most;
        int next = most;
        if (s.chosen >= 0 && w.thing[s.chosen]) for (int k = 0; k < c.struck->ups; ++k) {
            const auto& q = c.struck->up[k];
            const int at = q.at - c.struckFrom - i;
            if (at == 0) w.thing[s.chosen]->keyUp(q.note, q.speed);
            if (at > 0) next = std::min(next, at);
        }
        for (int k = 0; k < c.struck->n; ++k) {
            const auto& q = c.struck->now[k];
            const int at = q.at - c.struckFrom - i;
            if (at > 0) { next = std::min(next, at); continue; }
            if (at < 0) continue;
            idle = 0;
            w.note = q.note;
            if (s.chosen < 0) continue;
            if (w.thing[s.chosen]) { w.turn(s.chosen); w.plays(s.chosen, q.note, q.vel); }
        }
        return std::max(1, next);
    }
};

// A rate change normally finds no readers. If a block is in flight,
// defer reclamation until a later provision, always off the audio thread.
// The counter and pointer share the sequentially consistent order.
struct Unit::Reader {
    const Unit& unit;
    explicit Reader(const Unit& u) : unit(u) { ++unit.readers; }
    ~Reader() { --unit.readers; }
};
static_assert(std::atomic<unsigned>::is_always_lock_free);

// What one thing takes besides its place, in KB: most have a string or two, or none
static Need thingNeed(const Kind& k, double sr) {
    static constexpr struct { const char* id; int kb; } LARGE[] = { { "piano", 1240 }, { "automaton", 420 }, { "harp", 320 }, { "geneva", 260 } };
    size_t own = 40;
    for (const auto& l : LARGE) if (!std::strcmp(l.id, k.id)) own = size_t(l.kb);
    // The generated player and its provisioned voices are fixed-size.
    // Only the time-based buffers grow with the sample rate.
    return Need(sizeof(Unit::State::Entry) + size_t(k.graphKB) * heap::KB
                + size_t(double(own * heap::KB) * std::max(1., sr / 48000)), 0);
}
// Shared room buffers plus only the occupied slots.
Need roomNeed(const Spec& s, double sr) {
    const size_t places = KEPT * sizeof(Unit::State::Place), sounds = size_t(1480 * heap::KB * std::max(1., sr / 48000)); // (sounds: the rings, the scatter and the boards)
    Need all(sizeof(Unit::State) + places + sounds, std::max({ sizeof(Unit::State), places }));
    for (int i = 0; i < s.things; ++i) if (const Kind* k = s.put[i].kind) {
        all += Unit::State::slotNeed(sr);
        all += thingNeed(*k, sr);
    }
    return all;
}
// (what a room that is there already still lacks for this: the things that are new to it, and the bodies' engine)
Need Unit::lacks(const Spec& s, double sr) const {
    Reader reader(*this);
    const State* t = state.load();
    Need all = t && t->sr == sr ? t->lacks(s) : roomNeed(s, sr);
    if (goes(s) && !(t && t->sr == sr && t->bodies.exists())) all += bodiesNeed();
    return all;
}
Unit::Unit() = default;
Unit::~Unit() { delete state.exchange(nullptr); }
void Unit::provision(const Spec& s, double sr) {
    State* t = state.load(std::memory_order_acquire);
    if (!kept.empty() && !readers.load()) kept.clear();
    if (t && t->sr == sr) {
        t->provision(s);
        return;
    }
    // Publish the rate, delay lines and instruments together. A block
    // already in flight can finish with the old instruments.
    auto next = std::make_unique<State>(sr);
    next->provision(s);
    if (t) kept.emplace_back(t);
    state.store(next.release());
    if (!readers.load()) kept.clear();
}
void Unit::process(const Spec& s, const float* hands, float* L, float* R, int n, const Clock& clk, const FxCtx& c) {
    Reader reader(*this);
    if (State* t = state.load()) t->run(s, hands, L, R, n, clk, c);
}
void Unit::hand(int slot, int what, int key, float at, float how) {
    Reader reader(*this);
    State* t = state.load();
    if (!t || slot < 0 || slot >= t->w.things || !t->w.thing[slot] || what < PLUCK || what > HIT) return;
    t->idle = 0;
    t->w.turn(slot);
    t->dozes &= ~tabletop::some(slot);
    t->w.thing[slot]->hand(t->w, Touch(what), key, at, how);
}
uint32_t Unit::toss(int what, Pose at, Vec v, Vec spin, int one) {
    Reader reader(*this);
    State* t = state.load();
    if (!t || what < 0 || what >= thrown::WHATS) return 0;
    State::Toss* q = nullptr; uint32_t last = 0;
    for (State::Toss& o : t->toss) { last = std::max(last, o.n); if (const int is = o.is.load(std::memory_order_acquire); is != Lain::ASKED && is != Lain::FLIES && o.body.load(std::memory_order_acquire) < 0 && (!q || o.n < q->n)) q = &o; }
    if (!q) return 0;
    t->bodies.make();
    q->n = last + 1; q->asked = { what, one, at, v, spin };
    q->is.store(Lain::ASKED, std::memory_order_release);
    return q->n;
}
bool Unit::moves() const { Reader reader(*this); const State* t = state.load(); return t && t->bodies.exists(); }
Unit::Lain Unit::lain(uint32_t n) const {
    Reader reader(*this);
    Lain l;
    if (const State* t = state.load()) for (const State::Toss& q : t->toss) if (n && q.n == n) {
        l.is = decltype(l.is)(q.is.load(std::memory_order_acquire));
        if (l.is == Lain::LIES) { l.at = q.at; l.on = q.on; }
    }
    return l;
}
std::vector<float> Unit::worn(int slot) const {
    Reader reader(*this);
    State* t = state.load();
    if (!t || slot < 0 || slot >= MOST_THINGS) return {};
    std::vector<uint32_t> q; std::vector<float> l;
    if (const Page* p = t->wear[slot].load(std::memory_order_acquire)) { l.resize(p->read(q)); std::memcpy(l.data(), q.data(), l.size() * 4); }
    return l;
}
std::vector<double> Unit::broken(int slot) const {
    Reader reader(*this);
    State* t = state.load();
    if (!t || slot < 0 || slot >= MOST_THINGS) return {};
    std::vector<uint32_t> q; std::vector<double> l;
    const size_t n = t->shards.read(q) * 4 / sizeof(Shard);
    std::vector<Shard> all(n);
    if (n) std::memcpy(static_cast<void*>(all.data()), q.data(), n * sizeof(Shard));
    for (size_t i = 0; i < n; ++i) if (const Shard& b = all[i]; b.slot == slot) {
        for (double v : { double(b.form), double(b.parts), double(b.bonds & 0xffffffffu), double(b.bonds >> 32), double(b.free), double(b.at.at.x), double(b.at.at.y), double(b.at.at.z), double(b.at.turn.x), double(b.at.turn.y), double(b.at.turn.z), double(b.at.turn.w) }) l.push_back(v);
        // The frame carries a second row for mass and impact work.
        if (b.form == -1) l.insert(l.end(), { -2, b.grams, b.peak, b.ground, 0, 0, 0, 0, 0, 0, 0, 0 });
    }
    return l;
}
void Unit::reset() {
    Reader reader(*this);
    State* t = state.load();
    if (!t) return;
    t->serial = 0;
    t->ran = false;
    t->left = 0;
    t->w.pos16 = 0;
    std::fill_n(t->w.knob, MOST_THINGS, 0.f); // (a rod's turn goes with the movement it came from: the engine reads it before the table's next block)
    for (auto& p : t->kept) p.serial = 0;
    t->forget();
    for (State::Toss& q : t->toss) if (const int is = q.is.load(); is == Lain::FLIES || is == Lain::LIES) { q.body = -1; q.is.store(Lain::GONE, std::memory_order_release); }
}
float Unit::knob(int slot) const {
    const State* t = state.load();
    return t && slot >= 0 && slot < t->w.things ? t->w.knob[slot] * 0.01f : 0.f;
}
void Unit::report(Report& r) const {
    Reader reader(*this);
    const State* t = state.load();
    r.on = t != nullptr && t->serial != 0;
    if (!r.on) return;
    r.things = t->w.things;
    r.thump = std::fabs(t->wood); r.out = t->sum; r.pos16 = t->w.pos16;
    for (int i = 0; i < t->w.things; ++i) {
        t->bodies.damage(t->w, i, r.damage[i]);
        r.loud[i] = t->loud[i];
        r.wind[i][0] = t->blown[i].x; r.wind[i][1] = t->blown[i].y;
        if (t->w.thing[i]) t->w.thing[i]->tell(r.told[i]);
    }
    r.whose = -1; r.many = 0;
    r.others = 0;
    for (int i = 0; i < t->w.things; ++i) if (t->w.thing[i]) {
        if (r.whose < 0) { if (const int n = t->w.thing[i]->more(r.more, MOST_MORE)) { r.whose = i; r.many = n; } continue; }
        uint8_t own[MOST_MORE];
        const int n = t->w.thing[i]->more(own, MOST_MORE);
        if (n <= 0 || r.others + n + 2 > MOST_ALSO) continue;
        r.also[r.others++] = uint16_t(i); r.also[r.others++] = uint16_t(n);
        for (int k = 0; k < n; ++k) r.also[r.others++] = own[k];
    }
    for (int i = 0; i < MOST_LOOSE; ++i) {
        const Loose& q = t->w.loose[i];
        const float v[6] = { q.on ? float(q.from) : -1.f, q.at.x, q.at.y, q.at.z, q.r, q.on ? t->bodies.of(q.body).rolled : 0.f };
        std::copy_n(v, 6, r.loose[i]);
    }
    for (int i = 0; i < MOST_BODIES; ++i) {
        r.body[i][0] = -1;
        if (!t->bodies.there(i)) continue;
        const Moving& m = t->bodies.of(i);
        if ((m.whole && !m.launched) || (m.faces && !m.whole && m.like && m.like->holds && !m.piece) || m.held != Held::FREE || std::any_of(t->w.loose, t->w.loose + MOST_LOOSE, [&](const Loose& q) { return q.on && q.body == i; })) continue;
        const Vec v = m.awake ? m.v : Vec {};
        const auto* song = std::find(t->laid, t->laid + t->lying, i); // (-1: it is in the air. -2 and on: it is that one of the song's)
        const float row[15] = { float(i), m.flung && song != t->laid + t->lying ? float(-2 - (song - t->laid)) : float(m.slot), m.collapsed ? -3.f : m.launched ? -2.f : float(m.form), m.is.at.x, m.is.at.y, m.is.at.z, m.is.turn.x, m.is.turn.y, m.is.turn.z, m.is.turn.w, v.x, v.y, v.z, m.launched ? float(t->bodies.foot(m.slot).on + 1) : m.r,
            m.launched ? t->bodies.joules(i) : m.piece ? float(m.parts & 0xffffffu) : -1.f };
        std::copy_n(row, 15, r.body[i]);
    }
}

bool goes(const Spec& s) {
    if (!s.thrown.empty() || !s.broken.empty() || !s.flings.empty()) return true;
    for (int i = 0; i < s.things; ++i) if (s.put[i].kind && s.put[i].kind->goes) {
        // The unprepared grand accompanying a song follows the track.
        // Its lid needs collision bodies only once something can hit it.
        // A live throw provisions them in Unit::toss, before the launch.
        const Put& p = s.put[i];
        if (!s.track[i] || std::strcmp(p.kind->id, "piano") || p.laid || p.mades ||
            p.wears || p.rested || p.roll.many) return true;
    }
    return false;
}

std::vector<Hit> hits(const Spec& s, int which, double from16, double to16, double bpm, double sr, int note, bool held) {
    std::vector<Hit> out;
    from16 = std::clamp(from16, 0., 1e6); to16 = std::min(to16, from16 + ROUNDS);
    const auto t = std::make_unique<Unit::State>(sr);
    t->provision(s);
    if (t->bodies.adopt()) t->bodies.bare(t->w);
    t->take(s, true); t->again = false;
    World& w = t->w;
    w.running = true;
    const double inc = bpm / 15 / sr;
    const auto press = [&] { if (note >= 0 && which >= 0 && w.thing[which]) { w.self = which; w.note = note; w.thing[which]->key(w, note, 0.8f); w.thing[which]->held(w, held); } };
    t->jump(s, from16, inc, nullptr);
    press();
    const double all = 16. * double(s.bars);
    for (double pos = from16; pos < to16 && out.size() < 20000; pos += STEP * inc) {
        if (pos > from16) { // (the first step was taken by the jump)
            w.pos16 = pos;
            if (pos >= double(t->round + 1) * all - 1e-9) { t->beginRound(s, t->round + 1); press(); }
            w.nHits = 0;
            t->step(s, nullptr, false);
        }
        for (int k = 0; k < w.nHits; ++k) if (w.hits[k].thing == which) out.push_back({ w.hits[k].pos16, w.hits[k].note, w.hits[k].how });
    }
    return out;
}

} // namespace tabletop
} // namespace s88
