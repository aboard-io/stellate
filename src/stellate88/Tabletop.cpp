// THE TABLE (Tabletop.h): what is between the things. Read here: the song's text; time and its jumps; the strings and the
// air; and what falls. What a thing does by itself is in its own file (table/).
#include "Tabletop.h"
#include "Taps.h"
#include "FxPack.h"
#include "Insert.h"
#include "Json.h"
#include "table/Band.h"
#include "table/Kinds.h"
#include <cstring>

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
    if (!ok || !j.isObject()) return out;
    s.seed = uint32_t(j["seed"].integer(1));
    s.bars = std::clamp(num(j, "bars", 4), 1.f, 64.f);
    s.level = std::clamp(num(j, "level", 100), 0.f, 200.f) * 0.01f;
    s.cloth = std::clamp(num(j, "cloth", 0), 0.f, 1.f);
    const Json& pour = j["pour"];
    if (pour.size() == 3) {
        s.pourX = float(pour[0].num(0));
        s.pourY = float(pour[1].num(0));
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
        p.x = std::clamp(num(t, "x", 0), -1e5f, 1e5f);
        p.y = std::clamp(num(t, "y", 0), -1e5f, 1e5f);
        p.turn = num(t, "turn", 0) * 0.01745329f;
        if (const Json& q = t["box"]; q.size() == 3) { // a synth: its case, and where its loudspeaker stands [x, y, degrees]
            const Json& a = t["horn"];
            p.sized = true;
            p.w = std::clamp(float(q[0].num(60)), 5.f, 600.f); p.d = std::clamp(float(q[1].num(40)), 5.f, 300.f); p.h = std::clamp(float(q[2].num(20)), 2.f, 300.f);
            for (int e = 0; e < 3; ++e) p.horn[e] = std::clamp(float(a[e].num(0)), -2000.f, 2000.f);
            const float way = p.horn[2] * 0.01745329f;
            p.bell = { true, { p.horn[0] - s88m::sin(way) * Put::HORN[1] * 0.5f, p.horn[1] + s88m::cos(way) * Put::HORN[1] * 0.5f, 25 }, { -s88m::sin(way), s88m::cos(way), 0 }, 12, 60 };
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
            for (int i = 0; i < p.laid; ++i) nth += p.lies[i].what == what;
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
            const Put::Worn o { q[0].integer(-1), q[1].integer(0), float(q[2].num(0)) };
            s.worn[i].push_back(o);
            p.wearing = p.wearing * 31u + uint32_t(o.what * 7 + o.which) * 131u + uint32_t(int(o.how * 16));
        }
        p.worn = s.worn[i].data(); p.wears = int(s.worn[i].size());
        for (const Json& q : t["rests"].items()) { // [x, y, z, half as long, half as wide, at what angle, grams]
            if (p.rested >= MOST_THROWN) break;
            const auto v = [&](int k, float most) { return std::clamp(float(q[size_t(k)].num(0)), -most, most); };
            p.rests[p.rested++] = { v(0, 1e4f), v(1, 1e4f), v(2, 1e4f), v(3, 200), v(4, 200), v(5, 100), v(6, 1e5f) };
        }
        if (p.kind->gear.step > 0) { // [the slot that turns it, how far for one of its steps]
            p.root = t["train"][0].integer(-1);
            p.ratio = std::clamp(float(t["train"][1].num(0)), 0.f, 64.f);
            p.push = t["push"][0].integer(-1); // [the slot its lever leans on, the dial it moves]
            pushed[i] = t["push"][1].str("");
        }
        s.things = std::max(s.things, i + 1);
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
        if (!q.belt && !std::strcmp(s.put[q.to].kind->id, "out")) s.tied[q.from] = true;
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
    for (const Json& t : j["gestures"].items()) { // [thing, dial, [at, to, at, to ...]]
        const int i = t[0].integer(-1);
        if (!there(i)) continue;
        Lane l;
        l.thing = i;
        l.dial = dialOf(*s.put[i].kind, t[1].str(""));
        const Json& v = t[2];
        for (size_t k = 0; k + 1 < v.size(); k += 2) l.at.push_back({ v[k].num(0), std::clamp(float(v[k + 1].num(0)), 0.f, 100.f) });
        if (l.dial >= 0 && !l.at.empty()) { s.laned[i] |= uint32_t(1) << l.dial; s.lanes.push_back(std::move(l)); }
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
        s.mic[m] = { float(q[0].num(m ? 20 : -20)), float(q[1].num(60)), float(q[2].num(45)) };
    }
    return out;
}

// ------------------------------------------------------------------------------------------------ the table, running
constexpr int KEPT = 16;       // places a round is kept at
constexpr size_t BODY = 1024;  // the most a thing's body may be, in bytes
constexpr int PINGS = 12;
constexpr uint32_t FLOWN = 128;   // blows on their way, a power of two

struct Unit::State {
    const double sr;
    World w;
    std::atomic<Thing*> made[MOST_THINGS][KINDS];
    uint32_t serial = 0;
    const Kind* was[MOST_THINGS] = {};
    float raw[MOST_THINGS][MOST_DIALS] = {};
    int into = 0, left = 0;       // samples since the last step, and until the next
    bool ran = false;
    double expect = 0;
    long round = 0;
    int idle = 0;
    float pourX = 0, pourY = 0, grams = 0;
    // what was thrown: written off the audio thread, read on it
    Unit::Flown flown[FLOWN];
    std::atomic<uint32_t> flew { 0 }, landed { 0 };
    std::atomic<float> rests { 0 };
    Unit::Flown due[FLOWN];
    int dues = 0;
    void fly() {
        uint32_t at = landed.load(std::memory_order_relaxed);
        const uint32_t to = flew.load(std::memory_order_acquire);
        if (at == to) return;
        for (; at != to; ++at) if (dues < int(FLOWN)) due[dues++] = flown[at % FLOWN];
        landed.store(at, std::memory_order_release);
        w.flying = std::max(w.flying, rests.load(std::memory_order_relaxed));
        idle = 0;
    }
    void hits(float secs) {
        if (w.flying > 0) w.flying -= secs;
        int left_ = 0;
        for (int i = 0; i < dues; ++i) {
            Unit::Flown q = due[i];
            if ((q.wait -= secs) > 0) { due[left_++] = q; continue; }
            if (q.slot >= w.things || (q.slot >= 0 && !w.put[q.slot].kind)) continue;
            w.self = -1;
            q.blow.when = std::clamp(float((q.wait + secs) * sr), 0.f, float(STEP - 1));
            w.blow(q.blow, q.slot);
        }
        dues = left_;
    }
    float handWas[HANDS] = { 50, 50, 50, 50, 50, 50, 50, 50 };

    // a place in a round, to come back to
    struct Place {
        uint32_t serial = 0; long round = 0, step = -1; double inc16 = 0;
        Put put[MOST_THINGS];
        float raw[MOST_THINGS][MOST_DIALS];
        Loose loose[MOST_LOOSE];
        Knock knocks[World::MOST_KNOCKS];
        int nKnocks = 0;
        World::Limbs limbs[MOST_THINGS];
        unsigned char body[MOST_THINGS][BODY];
    };
    std::vector<Place> kept;

    // sound
    Sound in[MOST_THINGS], out[MOST_THINGS];
    float slack[MOST_STRINGS][2][STEP] = {};
    struct Ping { float re = 0, im = 0, c = 1, s = 0, k = 0, l = 0, r = 0; } ping[PINGS];
    int nextPing = 0;
    Rough<16> boards;             // what comes down on them, over the knock that goes through
    float boardL = 0, boardR = 0;
    float loud[MOST_THINGS] = {}, wood = 0, woodV = 0, woodAt = 0, sum = 0, rolled[MOST_LOOSE] = {};
    Vec blown[MOST_THINGS];
    Vec mic[2];
    // a band in a room (table/Band.h)
    Band band;
    RoomIs room;
    Some dozes = 0, carries = 0; // which things are still and hear nothing in this step; and whose keys are held over the end of a round
    int block = 0;                   // how far into the block the sound is

    explicit State(double rate) : sr(rate), kept(KEPT) {
        boards.provision(sr, 0.07f);
        band.provision(sr); band.rest();
        for (auto& a : made)
            for (auto& p : a) p.store(nullptr, std::memory_order_relaxed);
    }
    ~State() { for (auto& a : made) for (auto& p : a) delete p.load(); }

    void provision(const Spec& s) {
        size_t n = 1024;
        // A 40 x 40 x 15 m room has first-order paths up to sqrt(80² + 40² + 15²) m.
        // Size once, even if the room is enabled or enlarged during playback.
        while (double(n) < sr * 0.27 + STEP * 2) n *= 2;
        for (int i = 0; i < s.things; ++i) {
            const Kind* k = s.put[i].kind;
            if (!k) continue;
            if (k->out && w.air[i].line.empty()) w.air[i].line.assign(n, 0.f);
            auto& at = made[i][k - KIND];
            if (!k->make || at.load(std::memory_order_acquire)) continue;
            std::unique_ptr<Thing> t(k->make());
            if (t->bodySize() > BODY) continue;
            t->provision(sr);
            at.store(t.release(), std::memory_order_release);
        }
    }

    // ---- what the song says now, taken over at the start of a block
    void take(const Spec& s, bool running) {
        if (s.serial == serial) return;
        const bool first = serial == 0;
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
        room = s.room;
        for (int i = 0; i < MOST_THINGS; ++i) {
            const Kind* k = i < s.things ? s.put[i].kind : nullptr;
            if (k && std::strcmp(k->id, "baffle") == 0) w.screens[w.screenCount++] = i;
            if (k != was[i]) { for (auto& l : w.limbs) l = {}; w.nPresses = 0; }
            w.thing[i] = k && k->make ? made[i][k - KIND].load(std::memory_order_acquire) : nullptr;
            Air& a = w.air[i];
            a.open = k && k->out && !s.tied[i];
            if (first || k != was[i]) { a.valid = a.still = 0; a.mic = false; band.forget(i); }
            if (k == was[i] && !first) {
                Put& p = w.put[i];
                p.kind = k;
                p.sized = s.put[i].sized; p.w = s.put[i].w; p.d = s.put[i].d; p.h = s.put[i].h; p.bell = s.put[i].bell; std::copy_n(s.put[i].horn, 3, p.horn);
                p.laid = s.put[i].laid; std::copy_n(s.put[i].lies, MOST_LAID, p.lies);
                p.mades = s.put[i].mades; std::copy_n(s.put[i].made, Put::MOST_MADE, p.made);
                p.roll = s.put[i].roll; p.worn = s.put[i].worn; p.wears = s.put[i].wears; p.wearing = s.put[i].wearing;
                p.rested = s.put[i].rested; std::copy_n(s.put[i].rests, MOST_THROWN, p.rests);
                if (k && k->gear.step > 0) {
                    const Put& q = s.put[i];
                    p.pins = q.pins; std::copy_n(&q.pin[0][0], 2 * MOST_PINS, &p.pin[0][0]);
                    p.root = q.root; p.ratio = q.ratio;
                    p.push = q.push; p.pushes = q.pushes;
                }
                continue;
            }
            was[i] = k;
            for (Loose& q : w.loose) if (q.on && q.from == i) q.on = 0;
            stand(s, i);
            if (w.thing[i] && !first) { w.thing[i]->reset(); start(i); }
        }
        leads(s);
        const bool poured = s.grams != grams || s.pourX != pourX || s.pourY != pourY;
        grams = s.grams;
        pourX = s.pourX;
        pourY = s.pourY;
        if (!running) {
            if (first) restart(s, 0);
            else if (poured) pour(s);
        }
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
        }
    }

    // ---- time
    // Only a new table or a jump starts with an empty room.
    void restart(const Spec& s, long r, bool seek = false) {
        nextPing = 0;
        band.rest();
        ++w.paths;
        w.thump = sum = wood = woodV = 0; w.floor = {}; boards.reset();
        for (auto& p : ping) p = {};
        for (auto& a : slack) for (auto& b : a) std::fill_n(b, STEP, 0.f);
        for (int m = 0; m < 2; ++m) mic[m] = s.mic[m];
        for (int i = 0; i < s.things; ++i) {
            w.air[i].valid = 0; w.air[i].mic = false;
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
        round = r;
        w.now = 0;
        for (auto& l : w.limbs) l = {};
        w.nPresses = 0;
        w.nHits = w.nKnocks = 0;
        for (float& x : rolled) x = 0;
        std::fill_n(w.knob, MOST_THINGS, 0.f);
        for (Loose& q : w.loose) q.on = 0;
        for (int i = 0; i < s.things; ++i) { stand(s, i); aim(s, i, nullptr, 1); }
        for (int k = 0; k < s.many; ++k) start(s.order[k], s.order[k] == held || carries >> s.order[k] & 1, goesOn);
        pour(s);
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
        const long per = std::max(1L, long(16 * s.bars / w.inc16 / STEP) / KEPT);
        if (w.now % per || w.now / per >= KEPT) return;
        Place& p = kept[size_t(w.now / per)];
        p.serial = s.serial; p.round = round; p.step = w.now; p.inc16 = w.inc16;
        std::copy_n(w.put, MOST_THINGS, p.put);
        std::copy_n(&raw[0][0], MOST_THINGS * MOST_DIALS, &p.raw[0][0]);
        std::copy_n(w.loose, MOST_LOOSE, p.loose);
        std::copy_n(w.knocks, World::MOST_KNOCKS, p.knocks);
        p.nKnocks = w.nKnocks;
        std::copy_n(w.limbs, MOST_THINGS, p.limbs);
        for (int i = 0; i < s.things; ++i) if (Thing* t = w.thing[i]) if (t->bodySize()) std::memcpy(p.body[i], t->body(), t->bodySize());
    }
    // the song is somewhere else: stand as it would have stood there
    void jump(const Spec& s, double pos, double inc, const float* hands) {
        const double all = 16. * double(s.bars);
        const long r = long(std::floor(pos / all + 1e-9));
        const long sample = long(std::floor((pos - double(r) * all) / inc + 1e-4)), target = sample / STEP;
        w.inc16 = inc;
        const Place* best = nullptr;
        for (const Place& p : kept)
            if (p.serial == s.serial && p.round == r && p.step > 0 && p.step <= target && std::fabs(p.inc16 - inc) < 1e-12 && (!best || p.step > best->step)) best = &p;
        const double start = double(r) * all;
        w.pos16 = start;
        restart(s, r, true);
        if (best) {
            w.now = best->step;
            std::copy_n(best->put, MOST_THINGS, w.put); // (kept by the same song's text, so what they point to is there)
            std::copy_n(&best->raw[0][0], MOST_THINGS * MOST_DIALS, &raw[0][0]);
            std::copy_n(best->loose, MOST_LOOSE, w.loose);
            std::copy_n(best->knocks, World::MOST_KNOCKS, w.knocks);
            w.nKnocks = best->nKnocks;
            std::copy_n(best->limbs, MOST_THINGS, w.limbs);
            for (int i = 0; i < s.things; ++i) if (Thing* t = w.thing[i]) if (t->bodySize()) std::memcpy(t->body(), best->body[i], t->bodySize());
        }
        w.silent = true;
        w.span = STEP;
        while (w.now < target) { w.pos16 = start + double(w.now) * STEP * inc; step(s, hands, true); }
        w.silent = false;
        w.thump = 0; w.floor = {}; // (what landed on the way here was not heard)
        w.pos16 = start + double(w.now) * STEP * inc;
        w.span = upTo(s, w.pos16, inc);
        w.block = 0;
        w.past = this->into = int(sample - target * STEP);
        step(s, hands, true);
        w.past = 0;
        left = std::min(STEP - this->into, upTo(s, pos, inc));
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
        if (shift.x || shift.y) {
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
            if (w.running && s.laned[i] >> d & 1) for (const Lane& l : s.lanes) if (l.thing == i && l.dial == d) want = laneAt(l, w.pos16, want);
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
    Vec lastSource[MOST_THINGS] {}, lastMic[2] {};
    float lastTurn[MOST_THINGS] {}, lastLoss[MOST_THINGS] {};
    void paths() {
        auto moved = [&](Vec& last, Vec at) {
            if (last.x != at.x || last.y != at.y || last.z != at.z) { last = at; ++w.paths; }
        };
        for (int m=0;m<2;++m) moved(lastMic[m],mic[m]);
        for (int i=0;i<w.things;++i) if (w.put[i].kind) {
            moved(lastSource[i],w.source(i));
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
        for (int m = 0; m < 2; ++m)
            mic[m] = mic[m] + (s.mic[m] - mic[m]) * std::min(1.f, w.dt * 8);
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
        if (keeps && !w.silent && (dues || w.flying > 0)) hits(float(w.span / sr));
        for (int q = 0; q < s.many; ++q) { const int i = s.order[q]; if (Thing* t = w.thing[i]) { w.turn(i); t->step(w); } }
        fall();
        ++w.now;
        if (w.silent) w.limbsPress(STEP, 0);
    }
    void tellKnocks() {
        const int n = w.nKnocks;
        int kept_ = 0;
        Knock due[World::MOST_KNOCKS];
        int many = 0;
        for (int i = 0; i < n; ++i) { Knock q = w.knocks[i]; if (--q.due <= 0) due[many++] = q; else w.knocks[kept_++] = q; }
        w.nKnocks = kept_;
        for (int i = 0; i < many; ++i) if (Thing* t = w.thing[due[i].to]) { w.turn(due[i].to); w.deep = due[i].deep; t->knocked(w, due[i].how); }
        w.deep = 0;
    }

    // ---- what falls. Each body in turn: its way in this step, and the first thing in that way
    void fall() {
        for (int i = 0; i < MOST_LOOSE; ++i) {
            Loose& q = w.loose[i];
            if (!q.on) continue;
            const Vec air_ = q.drag > 0 ? w.wind(q.at) : Vec {};
            if (q.still > 400 && length(air_) < 60) { if (w.nKnocks == 0) continue; q.still = 0; }
            const Vec rel = air_ - q.v;
            const float drag = q.drag * length(rel) * 0.0012f; // (a table tennis ball falls no faster than 9 m a second)
            q.v = q.v + rel * std::min(0.5f, drag * w.dt);
            const bool down = q.at.z <= q.r + 0.01f && std::fabs(q.v.z) < 6;
            if (down) { // it rolls
                q.at.z = q.r; q.v.z = 0;
                const float v = std::sqrt(q.v.x * q.v.x + q.v.y * q.v.y), slow = std::min(v, 9 * w.dt);
                if (v > 1e-6f) { q.v.x -= q.v.x / v * slow; q.v.y -= q.v.y / v * slow; }
            } else q.v.z -= 981 * w.dt;
            const Vec to = q.at + q.v * w.dt;
            if (!down && to.z < q.r && q.v.z < 0) { // the table, reached part of the way through the step
                const float f = std::clamp((q.at.z - q.r) / std::max(1e-6f, q.at.z - to.z), 0.f, 1.f), hard = -q.v.z;
                q.at = q.at + q.v * (w.dt * f);
                q.at.z = q.r;
                q.v.z = hard * q.bounce;
                land(q, hard);
                q.at = q.at + q.v * (w.dt * (1 - f));
            } else q.at = to;
            touch(q, i);
            const float v = length(q.v);
            q.still = v < 0.4f ? q.still + 1 : 0;
            if (std::fabs(q.at.x) > 1e5f || std::fabs(q.at.y) > 1e5f) q.on = 0;
            rolled[i] += v * w.dt;
        }
    }
    // what a body does when it reaches the wood: a tick, and a knock as strong as the push
    void land(const Loose& q, float hard) {
        const float how = std::min(1.f, q.grams * hard * (1 + q.bounce) / 60000);
        if (how > 0.002f) w.knockAt(q.at.x, q.at.y, how, -1);
        tick(q.at, std::min(1.f, hard / 300) * std::min(1.f, std::sqrt(q.grams / 8)), 2600 / std::max(0.4f, q.r));
    }
    void touch(Loose& q, int me) {
        for (int j = 0; j < w.things; ++j) {
            const Put& p = w.put[j];
            if (!p.kind) continue;
            const Contact hit = p.touch(q);
            if (hit.depth <= 0) continue;
            w.turn(j);
            if (w.thing[j] && w.thing[j]->meets(w, q)) {
                if (!q.on) return;
                continue;
            }
            const float in_ = dot(q.v, hit.normal);
            q.at = q.at + hit.normal * hit.depth;
            if (in_ >= 0) continue;
            q.v = q.v - hit.normal * ((1 + q.bounce) * in_);
            const float how = std::min(1.f, q.grams * -in_ / 20000);
            if (how > 0.002f && w.thing[j]) w.thing[j]->knocked(w, how);
            tick(q.at, std::min(1.f, -in_ / 300), 1500 / std::max(0.4f, q.r));
        }
        for (int j = 0; j < me; ++j) { // against another that rolls
            Loose& o = w.loose[j];
            if (!o.on) continue;
            const Vec d = q.at - o.at;
            const float l = length(d);
            if (l >= q.r + o.r || l < 1e-4f) continue;
            const Vec n = d * (1 / l);
            const float in_ = dot(q.v - o.v, n), all = q.grams + o.grams, e = 1 + std::min(q.bounce, o.bounce);
            q.at = o.at + n * (q.r + o.r);
            if (in_ >= 0) continue;
            q.v = q.v - n * (e * in_ * o.grams / all);
            o.v = o.v + n * (e * in_ * q.grams / all);
            o.still = 0;
            tick(q.at, std::min(1.f, -in_ / 200), 4200);
        }
    }

    // ---- sound
    void tick(Vec at, float how, float hz, double secs = 0.006) {
        if (w.silent || how < 0.003f) return;
        Ping& p = ping[nextPing++ % PINGS];
        const float a = 6.2831853f * std::min(hz, 9000.f) / float(sr);
        p.c = s88m::cos(a); p.s = s88m::sin(a); p.k = s88m::exp(float(-1 / (secs * sr)));
        p.re = how * 0.35f; p.im = 0;
        p.l = 30 / std::max(30.f, length(at - mic[0]));
        p.r = 30 / std::max(30.f, length(at - mic[1]));
    }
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
        float mixL[STEP] = {}, mixR[STEP] = {}, wireL[STEP] = {}, wireR[STEP] = {};
        for (int o = 0; o < s.many; ++o) {
            const int i = s.order[o];
            const Kind& k = *s.put[i].kind;
            for (int e = 0; e < k.out; ++e) { std::fill_n(out[i].l[e], n, 0.f); std::fill_n(out[i].r[e], n, 0.f); }
            w.turn(i);
            if (room.on || w.band) {
                if (dozes >> i & 1) for (int e = 0; e < k.in && dozes >> i & 1; ++e) for (int x = 0; x < n; ++x) if (in[i].l[e][x] != 0 || in[i].r[e][x] != 0) { dozes &= ~tabletop::some(i); break; }
            }
            if (dozes >> i & 1) {} // (it is still, and nothing comes to it: its ends are silent, as they were cleared)
            else if (Thing* t = w.thing[i]) t->play(w, in[i], out[i], n);
            else if (k.out && !k.in) { std::copy_n(L, n, out[i].l[0]); std::copy_n(R, n, out[i].r[0]); } // the way in: what the track plays
            else if (k.in && !k.out) for (int x = 0; x < n; ++x) { wireL[x] += in[i].l[0][x]; wireR[x] += in[i].r[0][x]; } // the way out
            float pk = 0;
            for (int e = 0; e < k.out; ++e) for (int x = 0; x < n; ++x) pk = std::max(pk, std::max(std::fabs(out[i].l[e][x]), std::fabs(out[i].r[e][x])));
            if (!k.out) for (int x = 0; x < n; ++x) pk = std::max(pk, std::max(std::fabs(in[i].l[0][x]), std::fabs(in[i].r[0][x])));
            if (!(pk < 64)) { for (int e = 0; e < k.out; ++e) { std::fill_n(out[i].l[e], n, 0.f); std::fill_n(out[i].r[e], n, 0.f); } if (w.thing[i]) w.thing[i]->reset(); pk = 0; }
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
        w.hearing = w.hears;
        if (room.on || w.band) {
            for (int i = 0; i < s.things; ++i) if (w.air[i].open) band.said(w, i, n);
            band.near(w, room, s.level, block, n);
            if (room.on) band.walls(w, room, mixL, mixR, n);
            band.done();
        }
        const float pair = room.on ? band.pair() : 1;
        if (w.floor.ns > 0) {
            const World::Floor& q = w.floor;
            const float weight = std::min(1.f, s88m::pow(q.ns / 14, 0.4f)), how = 0.2f * s88m::pow(std::min(q.ns, 14.f), 0.45f);
            boards.contact(how, 0.5f + 1.3f * q.hard - 0.4f * weight, q.hard, weight, q.n, std::max(0, q.when - into));
            if (q.ns > 1) boards.rattle(how * 0.16f, 0.35f, 2, q.n + 5u, q.when); // (the boards beside it)
            boardL = 60 / std::max(60.f, length(q.at - mic[0])); boardR = 60 / std::max(60.f, length(q.at - mic[1]));
            w.floor = {};
        }
        float under[2][STEP] = {};
        boards.play(under[0], under[1], n, boardL, boardR);
        for (int x = 0; x < n; ++x) { // the table itself, struck, and the small hard things that land on it
            const float push = w.thump;
            w.thump = 0;
            woodV += push * 1.6f * woodAt; woodV -= (woodAt * woodAt * wood + 2.4f * woodAt * 0.12f * woodV); wood += woodV;
            float l = wood + under[0][x], r = wood + under[1][x];
            for (Ping& p : ping) if (p.re * p.re + p.im * p.im > 1e-10f) {
                const float a = (p.re * p.c - p.im * p.s) * p.k; p.im = (p.re * p.s + p.im * p.c) * p.k; p.re = a;
                l += p.im * p.l; r += p.im * p.r;
            }
            const float a = (wireL[x] + mixL[x] + l * pair) * s.level, b = (wireR[x] + mixR[x] + r * pair) * s.level;
            L[x] = std::isfinite(a) ? std::clamp(a, -4.f, 4.f) : 0.f;
            R[x] = std::isfinite(b) ? std::clamp(b, -4.f, 4.f) : 0.f;
            sum = std::max(std::fabs(L[x]) + std::fabs(R[x]), sum * 0.9998f);
        }
        if (std::fabs(wood) + std::fabs(woodV) < 1e-9f) wood = woodV = 0; // (what is left of a knock would slow down all that comes after)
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
                    w.put[i].place(k.bell.at + Vec { (m < 2 ? -.5f : .5f)*k.bell.span, 0, 0 });
                const Vec receiver = mic[m%2];
                const float cm = length(from - receiver);
                far[m] = a.delay(cm, sr);
                gain[m] = Air::level(cm)*w.pass(from, receiver)*(paths == 2 ? 1.f : .5f);
                if (room.on || w.band) {
                    a.direct[m].aim(w.put[i], receiver - from, cm, sr);
                    if (!a.mic) a.direct[m].reset();
                }
                if (!a.mic) { a.far[m] = far[m]; a.gain[m] = gain[m]; }
            }
        }
        a.mic = a.open;
        for (int x = 0; x < n; ++x) {
            float v = 0;
            for (int e = 0; e < k.out; ++e)
                v += 0.5f * (out[i].l[e][x] + out[i].r[e][x]);
            const uint32_t at = w.next + uint32_t(x);
            a.line[at & mask] = std::isfinite(v) ? v : 0;
            a.valid = std::min(mask, a.valid + 1);
            a.still = std::fabs(v) < 1e-9f ? std::min(mask, a.still + 1) : 0;
            if (a.open) for (int m = 0; m < paths; ++m) {
                float& d = a.far[m];
                float& g = a.gain[m];
                d += std::clamp((far[m] - d) * 0.002f, -0.05f, 0.05f);
                g += (gain[m] - g) * 0.002f;
                const float sample = a.sample(at + 1, d + 1);
                (m%2 ? mixR : mixL)[x] += g * (room.on || w.band ? a.direct[m].filter(sample) : sample);
            }
        }
    }

    bool quiet() const {
        if (sum >= 1e-6f || w.nKnocks || w.thump > 0 || dues || !boards.quiet()) return false;
        if (w.band) { for (const World::Player& p : w.player) if (p.held()) return false; }
        else for (uint32_t k : w.keys) if (k) return false; // (a key held after its string has died is still to be seen coming up)
        for (Thing* t : w.thing) if (t && !t->quiet()) return false;
        for (const Loose& q : w.loose) if (q.on && q.still <= 400) return false;
        return true;
    }
    bool asleep() const { return idle >= int(sr * (room.on ? 0.28 : 0.1)); }

    void run(const Spec& s, const float* hands, float* L, float* R, int n, const Clock& clk, const FxCtx& c) {
        take(s, clk.running);
        fly();
        sit(s, c);
        woodAt = 6.2831853f * 96 / float(sr);
        const double all = 16. * double(s.bars);
        w.reel = s.tape >= 0 ? c.reel : nullptr;
        w.reelAt = 0;
        bool moved = false;
        for (int h = 0; h < HANDS; ++h) if (hands[h] != handWas[h]) { handWas[h] = hands[h]; moved = true; }
        if (moved) idle = 0;
        if (clk.running && (!ran || std::fabs(clk.pos16 - expect) > 0.01)) { w.running = true; if (w.band) band.settle(w); else keys(s, c); jump(s, clk.pos16, clk.inc16, hands); idle = 0; }
        else if (!clk.running && ran) idle = 0;
        w.running = clk.running;
        w.inc16 = clk.inc16 > 0 ? clk.inc16 : clk.bpm / 15 / sr;
        ran = clk.running;
        expect = clk.pos16 + clk.inc16 * n;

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
                if (room.on || w.band) {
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
            const Some loud = w.band ? band.sounds(i, m) : 0;
            dozes &= ~loud;
            // Sleep only at step boundaries. Wake at the actual input
            // sample, never at the start of a block containing it.
            for (int x = 0; x < m; ++x) {
                const int at = i + x;
                const auto* r = w.reel;
                if (!(loud && band.sounds(at, 1)) && std::fabs(L[at]) + std::fabs(R[at]) < 1e-6f &&
                    (!r || std::fabs(r->l[at]) + std::fabs(r->r[at]) < 1e-6f)) continue;
                if (asleep() && x > 0) m = x;
                else idle = 0;
                break;
            }
            if (asleep()) {
                std::fill_n(L + i, m, 0.f);
                std::fill_n(R + i, m, 0.f);
                w.nHits = 0;
            } else {
                sound(s, c, L + i, R + i, m);
                if (m == left) idle = quiet() ? idle + STEP : 0;
            }
            left -= m;
            into += m;
            i += m;
        }
        if (w.band) band.settle(w);
    }
    // who plays what in this block: the tracks that stand at a thing, and the Table's own at the chosen one, if nobody does there
    void sit(const Spec& s, const FxCtx& c) {
        for (auto& l : w.lyrics) l = {};
        if (s.chosen >= 0) w.lyrics[s.chosen] = c.lyrics;
        Stand list[MOST_THINGS];
        int many = 0;
        Some taken = 0;
        for (int k = 0; k < c.standing; ++k) {
            const Stand& q = c.stands[k];
            if (q.slot < 0 || q.slot >= s.things || !s.put[q.slot].kind || taken >> q.slot & 1 || !q.notes) continue;
            w.lyrics[q.slot] = q.lyrics;
            taken |= tabletop::some(q.slot); list[many++] = q;
        }
        // A drum on the room track needs the same sample-timed lifts as a stand.
        const bool timed = s.chosen >= 0 && c.struck && w.thing[s.chosen] && w.thing[s.chosen]->timedLifts();
        if (!many && !timed) { if (w.band) { band.sit(w, nullptr, 0); w.alone(); idle = 0; } return; }
        if (!w.band) idle = 0;
        if (s.chosen >= 0 && !(taken >> s.chosen & 1) && c.struck && many < MOST_THINGS) {
            Stand own;
            own.slot = s.chosen; own.notes = c.struck; own.bend = std::isfinite(c.bend) ? c.bend : 0; own.pedal = c.pedal; own.soft = c.soft; own.sostenuto = c.sostenuto;
            list[many++] = own;
        }
        band.sit(w, list, many);
    }
    // which keys are down, for whom. A jump has to know it before it goes: what is not down now was let go on the way
    void keys(const Spec& s, const FxCtx& c) { if (w.band) return; w.turn(-1); std::copy_n(c.down, 4, w.keys); w.pedal = c.pedal; w.soft = c.soft; w.sostenuto = c.sostenuto; w.whose = w.chosen = s.chosen; }
    // the notes struck at sample i, told to the chosen thing; how many samples there are to the next one
    int noted(const Spec& s, const FxCtx& c, int i, int most) {
        if (w.band) {
            Some whom = 0;
            most = std::max(1, band.play(w, c.struckFrom, i, most, whom));
            if (whom) { idle = 0; dozes &= ~whom; }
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
            if (Thing* t = w.thing[s.chosen]) { w.turn(s.chosen); t->key(w, q.note, q.vel); }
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
bool Unit::thrown(const Flown* list, int n, float rests) {
    Reader reader(*this);
    State* t = state.load();
    if (!t || n < 0) return false;
    uint32_t at = t->flew.load(std::memory_order_relaxed);
    if (at - t->landed.load(std::memory_order_acquire) + uint32_t(n) > FLOWN) return false;
    for (int i = 0; i < n; ++i) t->flown[at++ % FLOWN] = list[i];
    t->rests.store(rests, std::memory_order_relaxed);
    t->flew.store(at, std::memory_order_release);
    return true;
}
std::vector<float> Unit::worn(int slot) const {
    Reader reader(*this);
    State* t = state.load();
    if (!t || slot < 0 || slot >= t->w.things || !t->w.thing[slot]) return {};
    std::vector<float> l(MOST_WORN * 3);
    l.resize(size_t(t->w.thing[slot]->worn(l.data(), MOST_WORN)) * 3);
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
        const float v[6] = { q.on ? float(q.from) : -1.f, q.at.x, q.at.y, q.at.z, q.r, t->rolled[i] };
        std::copy_n(v, 6, r.loose[i]);
    }
}

std::vector<Hit> hits(const Spec& s, int which, double from16, double to16, double bpm, double sr, int note, bool held) {
    std::vector<Hit> out;
    const auto t = std::make_unique<Unit::State>(sr);
    t->provision(s);
    t->take(s, true);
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
