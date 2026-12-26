// THE TAPE TABLE in the song (docs/TAPE-TABLE.md): its settings read, its reels made and handed to the engine
// (TapeTable.h), and the tape kept with the song: the take as it was recorded, and the worn tape as it is.
#include "Studio.h"
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdlib>
#include <cstring>

namespace s88 {

namespace {
const char* const HEADS[] = { "OFF", "PLAY", "RECORD", "ERASE", "LOSS" };
const char* const THINGS[] = { "NONE", "POST", "PINE", "BIRCH", "OAK", "SANDPAPER", "STONE", "GLASS", "FELT", "IRON", "TIN", "ICE", "HONEY", "MAGNET", "MARBLE", "CAM", "HAMMER", "ARM", "ROLLER", "PINCH", "HOOK", "PULLEY", "WEIGHT" };
const float SIZES[] = { 2, 2.2f, 6, 4.5f, 7, 5, 6, 4, 6, 5, 5, 6, 5, 2, 1.7f, 4.5f, 2, 2.6f, 2.6f, 2, 1, 2.6f, 2.6f }; // (S88TapePath.SIZE)
template <int N> int indexOf(const char* const (&list)[N], const std::string& s, int def) { for (int i = 0; i < N; ++i) if (s == list[i]) return i; return def; }
float part(const Json& j, const char* key, double def, double lo, double hi) { return float(std::clamp(j[key].num(def), lo, hi)); }
constexpr int cellFrames = 7; // a place in the worn take: fourteen numbers of 16 bits
double placeOf(const Json& j) { const double v = std::clamp(j.num(0), 0., 1.); return v >= 1 ? 0 : v; }
}

int tapeThingKind(const std::string& name) { return indexOf(THINGS, name, TT_NONE); }

// who walks where (TapeWalk.h): the walks the commands found, and where everyone stands without them
static int walkSlot(const std::string& who) {
    const int k = who.size() > 1 ? std::atoi(who.c_str() + 1) : -1;
    if (k < 0) return -1;
    switch (who[0]) {
    case 's': return k < airSpeakers ? k : -1;
    case 'm': return k < airMics ? walkMics + k : -1;
    case 't': return k < walkThings ? walkWheels + k : -1;
    case 'r': return k < walkRabbits ? walkFree + k : -1;
    default: return -1;
    }
}
static std::shared_ptr<const WalkSet> walkFromJson(const Json& j) {
    static uint32_t made = 0;
    auto w = std::make_shared<WalkSet>();
    w->serial = ++made;
    const Json &h = j["hill"], &a = j["air"], &q = j["walk"];
    if (h.isObject()) { w->hilly = true; w->x = h["x"].num(0); w->y = h["y"].num(0); w->h = h["h"].num(0); w->w = std::max(1., h["w"].num(1)); w->seed = h["seed"].num(0); }
    const auto homes = [&](const Json& l, int from, int most) { for (int k = 0; k < most; ++k) { const Json& e = l[size_t(k)]; if (e.isObject()) { w->there[from + k] = true; w->home[from + k] = { float(e["x"].num(0)), float(e["y"].num(0)), float(e["turn"].num(0)) }; } } };
    homes(a["speakers"], 0, airSpeakers); homes(a["mics"], walkMics, airMics); homes(j["things"], walkWheels, walkThings); homes(q["rabbits"], walkFree, walkRabbits);
    const Json& orders = q["orders"];
    for (size_t k = 0; k < orders.size(); ++k) {
        const Json &o = orders[k], &legs = o["legs"];
        for (size_t i = 0; i < legs.size(); ++i) {
            const Json &e = legs[i], &rows = e["rows"], &heads = e["heads"];
            WalkLeg l;
            l.slot = walkSlot(e["who"].str(""));
            if (l.slot < 0 || !w->there[l.slot] || rows.size() < 4) continue;
            l.at = o["at"].num(-1); l.beat = std::clamp(o["beat"].num(0.125), 0.005, 2.); l.n = int64_t(o["n"].num(0));
            l.lead = std::max(0., e["lead"].num(0)); l.loop = std::max(0., e["loop"].num(0));
            for (size_t r = 0; r < rows.size() / 4 * 4; ++r) l.rows.push_back(float(rows[r].num(0)));
            for (size_t r = 0; r < heads.size(); ++r) l.heads.push_back(float(heads[r].num(0)));
            w->legs.push_back(std::move(l));
        }
    }
    return w;
}

void tapeFromJson(Song& s, const Json& j) {
    s.table = TapeRoute {};
    if (!j.isObject()) return;
    TapeRoute& r = s.table;
    TableSettings& t = r.set;
    t.on = j["on"].integer(1) != 0;
    t.run = j["run"].integer(1) != 0;
    t.always = j["always"].integer(1) != 0;
    t.back = j["back"].integer(0) != 0;
    t.hold = j["hold"].integer(0) != 0;
    t.bars = j["lock"].str("BARS") != "FREE";
    t.speed = part(j, "speed", 19.05, 2, 80);
    t.level = part(j, "level", 80, 0, 100) / 100;
    t.keep = part(j, "keep", 100, 0, 100) / 100;
    t.feed = part(j, "feed", 0, 0, 100) / 100;
    t.hiss = part(j, "hiss", 20, 0, 100) / 100;
    t.cut = part(j, "cut", 0.03, 0.005, 2);
    const double arm = j["arm"].num(-1);
    t.armAt = arm >= 0 ? float(arm * 16) : -1.f;
    t.seed = uint32_t(std::clamp(j["seed"].integer(88), 0, 65535));
    r.from = std::clamp(j["from"].integer(-1), -2, numTracks - 1);
    for (int k = 0; k < numFx; ++k) r.sends[k] = float(std::clamp(j["sends"][size_t(k)].num(0), 0., 100.) / 100);
    for (int h = 0; h < tapeHeads; ++h) {
        const Json& e = j["heads"][size_t(h)];
        TapeHead& q = t.heads[h];
        q.kind = indexOf(HEADS, e["kind"].str("OFF"), TH_OFF);
        q.at = placeOf(e["at"]);
        q.level = part(e, "level", 100, 0, 100) / 100;
        q.pan = part(e, "pan", 0, -100, 100) / 100;
        const Json& w = e["set"]; // (what is wrong with it, and its bias: docs/TAPE-HEADS.md)
        TapeHeadSet& g = q.set = {};
        if (w.isObject()) {
            const auto of = [&](const char* key, float& to, double lo, double hi) { to = part(w, key, to, lo, hi); };
            of("worn", g.worn, 0, 1); of("dirt", g.dirt, 0, 1); of("cakes", g.cakes, 0, 1); of("tilt", g.tilt, -2, 2); of("magnet", g.magnet, 0, 1); of("loose", g.loose, 0, 1); of("crack", g.crack, 0, 1);
            of("left", g.left, 0, 1); of("right", g.right, 0, 1); of("hum", g.hum, 0, 1); of("mains", g.mains, 50, 60); of("cross", g.cross, 0, 1);
            of("bias", g.bias, 0, 2); of("dc", g.dc, 0, 1); of("unsteady", g.unsteady, 0, 1); of("drive", g.drive, 0, 24);
        }
    }
    for (int k = 0; k < tapeThings; ++k) {
        const Json& e = j["things"][size_t(k)];
        TapeThing& q = t.things[k];
        q.kind = tapeThingKind(e["kind"].str("NONE"));
        q.at = placeOf(e["at"]);
        q.press = part(e, "press", 50, 0, 100) / 100;
        q.rough = part(e, "rough", 50, 0, 100) / 100;
        q.turn = part(e, "turn", 0, 0, 360) / 360;
        q.spin = part(e, "spin", 0, -60, 60);
        q.strength = part(e, "strength", 50, 0, 100) / 100;
        q.dist = part(e, "dist", 1.5, 0.2, 8);
        q.period = part(e, "period", 4, 0.2, 120);
        q.swing = part(e, "swing", 3, 0, 8);
        q.every = part(e, "every", 0, 0, 1024);
        q.x = part(e, "x", 0, -40000, 40000); q.y = part(e, "y", 0, -40000, 40000);
        q.r = part(e, "r", 0, 0, 13); if (q.r <= 0) q.r = SIZES[q.kind];
        q.side = e["side"].num(1) < 0 ? -1.f : 1.f;
        q.z = part(e, "z", 0, 0, 230); if (q.z <= 0) q.z = 5.3f;
        q.off = e["off"].num(0) > 0;
        q.vx = part(e, "vx", 0, -160, 160); q.vy = part(e, "vy", 0, -160, 160);
    }
    t.floor.tilt = part(j, "tilt", 0, 0, 10); t.floor.lean = part(j, "lean", 0, 0, 360) / 360; t.floor.rock = part(j, "rock", 0, 0, 120); t.floor.dish = part(j, "dish", 0, 0, 100) / 100; t.floor.rocks = part(j, "rocks", 0, 0, 1024);
    const Json& fl = j["flicks"];
    t.flicks = fl.isArray() ? int(std::min(fl.size(), size_t(tapeFlicks))) : 0;
    for (int k = 0; k < t.flicks; ++k) { const Json& e = fl[size_t(k)]; t.flick[k] = { e["k"].integer(0), std::max(0., e["lap"].num(0)), part(e, "vx", 0, -160, 160), part(e, "vy", 0, -160, 160) }; }
    const Json& w = j["way"]; const bool hilly = j["hill"].isObject(); // (over a hill the tape goes by its things' places)
    int way[tapeLines]; const int ways = w.isArray() && !hilly ? int(std::min(w.size(), size_t(tapeLines))) : 0;
    for (int i = 0; i < ways; ++i) way[i] = std::clamp(w[size_t(i)].integer(0), 0, 65535);
    t.path.make(t.things, t.heads, ways ? way : nullptr, ways, j["start"].num(0));
    if (hilly || j["air"].isObject()) t.walk = walkFromJson(j);
    // ---- A very long goodnight (TapeNight.h): Nell and Bert's director settings
    const Json& ni = j["night"];
    if (ni.isObject()) {
        t.night.on = ni["on"].integer(1) != 0;
        t.night.stay = ni["stay"].integer(0) != 0;
        t.night.seed = uint32_t(std::clamp(ni["seed"].integer(7), 0, 65535));
        const Json& tr = ni["tricks"];
        if (tr.isObject()) {
            for (int k = 0; k < TN_COUNT; ++k)
                t.night.tricks[k] = tr[nightTrickName(k)].integer(1) != 0 ? 1 : 0;
        }
    }
    // ---- loudspeakers and microphones round it (TapeAir.h): where they stand, as the commands found it on the ground
    const Json& a = j["air"];
    if (!a.isObject()) return;
    AirSettings& air = t.air;
    constexpr double far = 100000;
    air.amp = part(a, "amp", 0, 0, 100) / 100;
    air.hear = part(a, "hear", 0, 0, 100) / 100;
    air.echo = part(a, "echo", 50, 0, 100) / 100;
    for (int k = 0; k < airSpeakers; ++k) {
        const Json& e = a["speakers"][size_t(k)];
        if (!e.isObject()) continue;
        AirSpeaker& q = air.speakers[k];
        q.on = true;
        q.x = part(e, "x", 0, -far, far); q.y = part(e, "y", 0, -far, far); q.z = part(e, "z", 0, -far, far);
        q.turn = part(e, "turn", 0, 0, 360) / 360;
        q.level = part(e, "level", 50, 0, 100) / 100;
        for (int m = 0; m < airMics; ++m) q.over[m] = float(std::clamp(e["over"][size_t(m)].num(0), 0., far));
    }
    for (int k = 0; k < airMics; ++k) {
        const Json& e = a["mics"][size_t(k)];
        if (!e.isObject()) continue;
        AirMic& q = air.mics[k];
        q.on = true;
        q.x = part(e, "x", 0, -far, far); q.y = part(e, "y", 0, -far, far); q.z = part(e, "z", 0, -far, far);
        q.level = part(e, "level", 50, 0, 100) / 100;
    }
    for (int k = 0; k < airFaces; ++k) {
        const Json& e = a["faces"][size_t(k)];
        if (!e.isObject()) continue;
        AirFace& q = air.faces[k];
        q.x = part(e, "x", 0, -far, far); q.y = part(e, "y", 0, -far, far); q.z = part(e, "z", 0, -far, far);
        q.turn = part(e, "turn", 0, 0, 360) / 360;
        q.size = part(e, "size", 0, 0, 1);
    }
}

// how long the path is, in centimetres of tape: song.tapeTable.cm, as the page measures it (a song without: by `secs`)
double Studio::tableCm() const {
    const Json& j = doc["tapeTable"];
    const double speed = std::clamp(j["speed"].num(19.05), 2., 80.);
    return std::clamp(j["cm"].num(j["secs"].num(16) * speed), 0.1 * speed, tapeSecsMost * speed);
}

// the loop the settings ask for, in frames; steps: its length in sixteenths (0 by the clock); speed: what the tape runs at
// to go once round the path in that time
long Studio::tableFrames(double& steps, double& speed) const {
    const Json& j = doc["tapeTable"];
    const double sr = eng->sampleRate();
    double secs = 0;
    steps = 0;
    speed = std::clamp(j["speed"].num(19.05), 2., 80.);
    if (j["lock"].str("BARS") != "FREE") {
        const double sixteenth = 15 / std::clamp(doc["bpm"].num(120), 20., 400.);
        steps = 16 * std::clamp(j["bars"].num(4), 0.25, 8192.);
        while (steps * sixteenth > tapeSecsMost && steps > 16) steps = std::max(16., std::floor(steps / 32) * 16); // (no longer than the tape there is)
        secs = steps * sixteenth;
        if (j["cm"].isNumber()) speed = std::clamp(tableCm() / secs, 1., 160.);
    } else secs = tableCm() / speed;
    return std::lround(std::clamp(secs, 0.1, tapeSecsMost) * sr);
}

// how long a tape already recorded should be on the path as it is now. The recording is never cut: a longer loop has blank
// tape after it, a shorter one leaves its end hanging, there again when the loop grows
long Studio::tableLength(TapeReel& r, double& steps) const {
    const Json& j = doc["tapeTable"];
    const double sr = eng->sampleRate(), most = tapeSecsMost * sr;
    double n = 0;
    steps = 0;
    if (j["lock"].str("BARS") != "FREE") {
        if (r.wholeSteps <= 0) { // (made by the clock: it is the bars it is nearest to)
            const double bar = 240 / std::clamp(doc["bpm"].num(120), 20., 400.) * sr;
            r.wholeSteps = 16 * std::max(1., std::round(double(r.whole) / bar));
        }
        steps = 16 * std::clamp(j["bars"].num(r.wholeSteps / 16), 0.25, 8192.);
        while (double(r.whole) * steps / r.wholeSteps > most && steps > 16) steps = std::max(16., std::floor(steps / 32) * 16);
        n = double(r.whole) * steps / r.wholeSteps;
    } else {
        if (!j["cm"].isNumber()) return r.n;
        n = tableCm() / r.speed * sr;
    }
    n = std::clamp(n, 0.1 * sr, most);
    if (std::fabs(n - double(r.whole)) < 0.003 * double(r.whole)) n = double(r.whole); // (a hair's breadth is nobody's wish)
    return std::lround(n);
}

void Studio::sendReel(int act, std::unique_ptr<TapeReel> r, double x) {
    // the reels the engine has done with go
    const unsigned seen = eng->tableSeen.load(std::memory_order_acquire);
    const TapeReel *a = eng->tapeTable().holds.load(), *b = eng->tapeTable().waits.load();
    tapeReels.erase(std::remove_if(tapeReels.begin(), tapeReels.end(), [&](const auto& q) { return int(seen - q.first) >= 0 && q.second.get() != a && q.second.get() != b; }), tapeReels.end());
    Command c { Command::Table, act };
    c.u = ++tapeSeq ? tapeSeq : ++tapeSeq;
    c.x = float(x);
    if (r) { c.reel = r.get(); tapeReels.emplace_back(c.u, std::move(r)); }
    eng->command(c);
}

int Studio::tableAct(const std::string& act, double x) {
    static const char* const ACTS[] = { "RECORD", "DUB", "ERASE", "RESTART", "CLEAR", "LATER", "CLEAN", "ROCK", "LETGO", "KNOCK", "NIGHT_DO", "NIGHT_RESET" };
    static const int IS[] = { TA_RECORD, TA_DUB, TA_ERASE, TA_RESTART, TA_CLEAR, TA_LATER, TA_CLEAN, TA_ROCK, TA_LETGO, TA_KNOCK, TA_NIGHT_DO, TA_NIGHT_RESET };
    const int k = indexOf(ACTS, act, -1), a = k < 0 ? -1 : IS[k];
    if (a < 0 || !doc["tapeTable"].isObject()) return 0;
    if (a != TA_RECORD) { sendReel(a, nullptr, x); if (a == TA_CLEAR) { tapeMedia = tapeWorn = 0; tapeKept = -1; tapeSave.reset(); } return 1; }
    double steps = 0, speed = 0;
    const long n = tableFrames(steps, speed);
    // (its memory comes as it records; asked for once now, so a device that has not got it says so before the first note)
    const size_t all = size_t(n) * 4 + size_t(n / tapeCell) * sizeof(TapeCell) + (size_t(16) << 20);
    if (double(n) * 4 > double(takeRoom())) return -1;
    { void* volatile p = std::malloc(all); if (!p) return -1; std::free(p); }
    std::unique_ptr<TapeReel> r(TapeReel::make(n, false));
    if (!r || !r->supply()) return -1;
    r->steps = r->wholeSteps = steps;
    r->speed = speed;
    sendReel(TA_RECORD, std::move(r));
    return 1;
}

namespace {
int16_t to16(float v) { return int16_t(std::lround(std::clamp(v, -1.f, 1.f) * 32767)); }
// a take put on a reel from frame `from`: its own parts, when it has them in 16 bits, else copied
void lay(TapeReel& r, const Take& t, long from) {
    if (!t.packed.empty() && from == 0) {
        for (size_t k = 0; k < t.packed.size() && k < r.take.size(); ++k) if (t.packed[k]) r.share(k, std::const_pointer_cast<int16_t>(t.packed[k]));
        return;
    }
    const float* p = nullptr;
    for (long i = 0; i < r.whole;) {
        const long m = t.run(from + i, r.whole - i, p);
        if (m <= 0) break;
        for (long f = 0; f < m; ++f) if (int16_t* q = r.at(r.take, i + f)) { q[0] = to16(p[2 * f]); q[1] = to16(p[2 * f + 1]); }
        i += m;
    }
}
// a take at the engine's rate, no longer than a tape can be
std::shared_ptr<const Take> tapeTake(const Media* m, double sr) {
    if (!m || !m->take || double(m->take->n) / m->take->rate > takeSecsMost + 4) return nullptr;
    return takeAt(m->take, int(std::lround(sr)));
}
}

bool Studio::tablePut(int id, long before, double steps) {
    if (!doc["tapeTable"].isObject()) return false;
    const double sr = eng->sampleRate();
    const auto t = tapeTake(med.find(id), sr);
    if (!t) return false;
    before = std::clamp(before, 0L, t->n - 1);
    const long n = std::min(t->n - before, long(tapeSecsMost * sr));
    std::unique_ptr<TapeReel> r(TapeReel::make(n));
    if (!r) return false;
    lay(*r, *t, before);
    r->steps = r->wholeSteps = steps > 0 ? steps : 0;
    // (as it goes round the path in the time it lasts)
    r->speed = doc["tapeTable"]["cm"].isNumber() ? std::clamp(tableCm() / (double(n) / sr), 1., 160.) : std::clamp(doc["tapeTable"]["speed"].num(19.05), 2., 80.);
    r->seed = uint32_t(std::clamp(doc["tapeTable"]["seed"].integer(88), 0, 65535));
    if (before > 0) { // (as long a splice as the table is set to)
        const long cut = std::min(before, TapeReel::spliceFrames(n, std::lround(std::clamp(doc["tapeTable"]["cut"].num(0.03), 0.005, 2.) * sr)));
        std::vector<float> x(size_t(cut) * 2);
        for (long i = 0; i < cut; ++i) for (int ch = 0; ch < 2; ++ch) x[size_t(2 * i + ch)] = t->at(before - cut + i, ch);
        r->join(x.data(), cut);
    }
    r->fresh();
    r->full = true;
    r->made = 1; // (to be kept with the song as any take made here)
    sendReel(TA_LOAD, std::move(r));
    return true;
}

// what is wanted of the reel between blocks: parts ahead of it, its length as the path has it, its take kept with the song
bool Studio::syncTable(bool saving) {
    if (TapeReel* w = eng->tapeTable().waits.load()) w->supply();
    TapeReel* r = eng->tapeTable().holds.load();
    if (!r) return true;
    r->supply();
    if (int(eng->tableSeen.load(std::memory_order_acquire) - tapeSeq) < 0 || !r->full) return true;
    const Status st = eng->status();
    if (st.table.state != TS_PLAY || eng->tapeTable().waits.load()) return true;
    if (doc["tapeTable"]["arm"].num(-1) >= 0) return true; // (the song makes this tape itself, each time it is played)
    if (st.table.later <= 0) { // (asked for once it has stood still: a post is dragged through many lengths)
        double steps = 0;
        const long n = tableLength(*r, steps);
        if (n == r->n && steps == r->steps) tapeWait = 0;
        else if (n != tapeAsked) { tapeAsked = n; tapeWait = 0; }
        else if (++tapeWait >= 6) {
            tapeWait = 0;
            if (r->room(std::max(n, r->whole))) { r->nextN = n; r->nextSteps = steps; sendReel(TA_LENGTH, nullptr); return true; }
        }
    }
    if (st.table.dub) return true;
    const double sr = eng->sampleRate();
    if (const unsigned made = r->made.load(); made != r->saved) { // (the saved take is the reel's own parts: nothing is copied)
        r->saved = made;
        if (r->whole * 4 > takeRoom()) return false;
        auto t = std::make_shared<Take>();
        t->rate = int(std::lround(sr)); t->n = r->whole;
        for (size_t k = 0; k <= size_t((r->whole - 1) >> TapeReel::partBits); ++k) { t->packed.push_back(r->page(r->take[k])); r->sealed[k] = 1; }
        tapeMedia = addTake(std::move(t), "TAPE LOOP");
        if (tapeMedia < 0) tapeMedia = 0;
        tapeWorn = 0; tapeKept = -1; tapeSave.reset();
    }
    if (!saving) return true;
    while (saveWorn(1 << 20) == 1) {}
    return !tapeFull;
}

// The worn tape written, `cells` places at a time so the music goes on: how many parts heads have written over, which they
// are, every place's state, then those parts. 0 done (or nothing to do), 1 more to do
int Studio::saveWorn(int cells) {
    TapeReel* r = eng->tapeTable().holds.load();
    tapeFull = false;
    if (!r || !r->full || tapeMedia <= 0 || (r->travel == tapeKept && !tapeSave)) { tapeSave.reset(); return 0; }
    if (tapeSave && tapeSave->of != r) tapeSave.reset();
    const auto full = [&] { tapeSave.reset(); tapeFull = true; return 0; };
    const Media* old = tapeWorn > 0 ? med.find(tapeWorn) : nullptr;
    if (!tapeSave) {
        tapeSave = std::make_unique<WornSave>(int(std::lround(eng->sampleRate())));
        WornSave& w = *tapeSave;
        w.of = r;
        w.cells = TapeReel::cellsOf(std::max(r->n, r->whole));
        for (size_t k = 0; k < r->mag.size(); ++k) if (r->mag[k]) w.parts.push_back(int(k));
        const long n = 1 + long(w.parts.size()) + long(w.cells) * cellFrames + long(w.parts.size()) * TapeReel::partFrames;
        if (n * 4 > takeRoom() + (old ? old->bytes() : 0)) return full();
        std::vector<float> x { float(w.parts.size()) / 32768, 0 };
        for (int k : w.parts) { x.push_back(float(k) / 32768); x.push_back(0); }
        if (!w.out.add(x.data(), long(x.size() / 2))) return full();
    }
    WornSave& w = *tapeSave;
    if (w.cell < w.cells) {
        float x[256 * cellFrames * 2];
        for (int go = std::max(1, cells / 256); go > 0 && w.cell < w.cells; --go) {
            int m = 0;
            for (; m < 256 && w.cell < w.cells; ++m, ++w.cell) {
                const TapeCell p = r->cellNow(w.cell);
                const auto put = [&](int k, float v) { x[m * cellFrames * 2 + k] = float(std::lround(std::clamp(v, -1.f, 1.f) * 32767)) / 32768; };
                const auto ox = [&](int k, float v, bool flag) { const float a = float(1 + std::lround(std::clamp(v, 0.f, 1.f) * 32766)) / 32768; x[m * cellFrames * 2 + k] = flag ? -a : a; };
                ox(0, p.ox[0], p.from == TF_BLANK); ox(1, p.ox[1], p.from == TF_OWN);
                put(2, p.rough[0] / 28); put(3, p.rough[1] / 28); put(4, p.pull[0]); put(5, p.pull[1]); put(6, p.dirt); put(7, p.slip / 900);
                put(8, float(p.crease) / 65535); put(9, float(p.wet) / 65535); put(10, float(p.print) / 65535); put(11, float(p.ripple) / 65535);
                put(12, float(p.tilt) / 32767); put(13, float(p.rubbed) / 65535);
            }
            if (!w.out.add(x, long(m) * cellFrames)) return full();
        }
        return 1;
    }
    if (w.part < w.parts.size()) {
        const int16_t* p = r->mag[size_t(w.parts[w.part])];
        std::vector<float> x(8192);
        for (long f = 0; f < TapeReel::partFrames; f += 4096) {
            for (size_t i = 0; i < x.size(); ++i) x[i] = p ? float(p[size_t(f) * 2 + i]) / 32768 : 0.f;
            if (!w.out.add(x.data(), 4096)) return full();
        }
        ++w.part;
        return 1;
    }
    Media m;
    m.name = "TAPE LOOP, WORN";
    m.take = w.out.done();
    if (old) { m.id = tapeWorn; med.put(std::move(m)); }
    else tapeWorn = med.add(std::move(m));
    tapeKept = r->travel;
    tapeSave.reset();
    ++mediaVer;
    return 0;
}

Json Studio::tableTape() const {
    const TapeReel* r = eng->tapeTable().holds.load();
    if (tapeMedia <= 0) return doc["tapeTable"]["tape"];
    if (!r || int(eng->tableSeen.load(std::memory_order_acquire) - tapeSeq) < 0) return doc["tapeTable"]["tape"];
    const double n = double(r->n);
    Json o = Json::object();
    o.set("media", tapeMedia);
    o.set("steps", r->wholeSteps); o.set("speed", std::round(r->speed * 1000) / 1000); o.set("cm", std::round(double(r->whole) / eng->sampleRate() * r->speed * 100) / 100); o.set("seed", double(r->seed));
    if (r->phase != 0) o.set("phase", r->phase / n);
    if (tapeWorn > 0) {
        o.set("worn", tapeWorn);
        o.set("laps", tapeKept / n);
        { Json c = Json::array(); float most = 0; for (const auto& h : r->caked) for (float v : h) { c.push(std::round(double(v) * 100) / 100); most = std::max(most, v); } if (most > 0.005f) o.set("caked", std::move(c)); }
        if (tapeKept == r->travel) {
            o.set("at", r->pos / n);
            Json a = Json::array(), b = Json::array();
            int last_ = 0;
            for (int k = 0; k < tapeThings; ++k) if (r->spun[k] != 0 || r->swung[k] != 0) last_ = k + 1;
            for (int k = 0; k < last_; ++k) { a.push(r->spun[k]); b.push(r->swung[k]); }
            o.set("spun", std::move(a)); o.set("swung", std::move(b));
            const TapeMotion& m = r->motion; // (what rolls and pulls, as it is)
            const auto of = [&](int k) { const auto& q = m.of[k]; return std::array<float, 13> { q.x, q.y, q.vx, q.vy, q.d * m.way, q.v * m.way, q.a, q.b, q.phase, q.mode, q.t, q.count, m.melt[k] }; };
            Json c = Json::array(); last_ = 0;
            for (int k = 0; k < tapeThings; ++k) for (float v : of(k)) if (v != 0) last_ = k + 1;
            for (int k = 0; k < last_; ++k) for (float v : of(k)) c.push(double(v));
            Json d = Json::array(); last_ = 0; // (where it lies on itself, and where it hangs free: five numbers each, and two)
            float held[tapeRubs * 5 + tapeHung * 2]; for (int k = 0; k < tapeRubs; ++k) { const auto& q = m.chafe[k]; const float v[5] = { q.d * m.way, q.v * m.way, q.t, q.count, q.held ? 1.f : 0.f }; std::copy(v, v + 5, held + k * 5); }
            for (int k = 0; k < tapeHung; ++k) { held[tapeRubs * 5 + k * 2] = m.sway[k].d; held[tapeRubs * 5 + k * 2 + 1] = m.sway[k].v; }
            for (int k = 0; k < int(std::size(held)); ++k) if (held[k] != 0) last_ = k + 1;
            for (int k = 0; k < last_; ++k) d.push(double(held[k]));
            if (last_) o.set("held", std::move(d));
            if (last_ || c.size() || m.time > 0) { o.set("moved", std::move(c)); o.set("flicked", m.flicked); o.set("rocked", m.time); }
        } else for (const char* key : { "at", "spun", "swung", "moved", "held", "flicked", "rocked" }) if (doc["tapeTable"]["tape"].has(key)) o.set(key, doc["tapeTable"]["tape"][key]);
    }
    return o;
}

// the song's tape into the engine: one it does not have, loaded; one the song had and has no longer, off the table
void Studio::tableFromSong(const Json& old) {
    const Json& j = doc["tapeTable"];
    if (!j.isObject()) {
        if (old["tapeTable"].isObject() || tapeMedia > 0) { sendReel(TA_CLEAR, nullptr); tapeMedia = tapeWorn = 0; tapeKept = -1; }
        return;
    }
    const double sr = eng->sampleRate();
    if (j["arm"].num(-1) >= 0) { // the song's own take: a blank reel waiting for its bar
        double steps = 0, speed = 0;
        const long n = tableFrames(steps, speed);
        const TapeReel* r = !tapeReels.empty() ? tapeReels.back().second.get() : nullptr;
        if (r && r->n == n && r->steps == steps && old["tapeTable"]["arm"].num(-1) >= 0) return;
        std::unique_ptr<TapeReel> fresh(TapeReel::make(n));
        if (!fresh) return;
        fresh->steps = fresh->wholeSteps = steps;
        fresh->speed = speed;
        tapeMedia = tapeWorn = 0; tapeSave.reset();
        sendReel(TA_ARM, std::move(fresh));
        return;
    }
    const Json& e = j["tape"];
    const int id = e.isObject() ? int(e["media"].integer(0)) : 0;
    if (id <= 0) { // (the step before its recording, a live Goodnight blank loop, or a bare table)
        const Json& was = old["tapeTable"]["tape"];
        if (tapeMedia > 0 && was.isObject() && was["media"].integer(0) == tapeMedia) { sendReel(TA_CLEAR, nullptr); tapeMedia = tapeWorn = 0; tapeKept = -1; }
        const Json& ni = j["night"];
        if (ni.isObject() && ni["on"].integer(1) != 0) {
            double steps = 0, speed = 0;
            const long n = tableFrames(steps, speed);
            const TapeReel* r = !tapeReels.empty() ? tapeReels.back().second.get() : nullptr;
            const bool hadNight = old["tapeTable"]["night"].isObject() && old["tapeTable"]["night"]["on"].integer(1) != 0;
            if (r && r->n == n && r->steps == steps && hadNight && tapeMedia == 0) return;
            std::unique_ptr<TapeReel> fresh(TapeReel::make(n, false));
            if (!fresh) return;
            const size_t parts = size_t((n - 1) >> TapeReel::partBits) + 1;
            if (parts <= 12) for (size_t k = 0; k < parts; ++k) { if (auto p = Take::part16()) fresh->lend(k, p); }
            fresh->supply();
            fresh->steps = fresh->wholeSteps = steps;
            fresh->speed = speed;
            fresh->seed = uint32_t(std::clamp(j["seed"].integer(88), 0, 65535));
            fresh->lazy = 0;
            fresh->full = true;
            fresh->made = 0;
            fresh->saved = 0;
            tapeMedia = tapeWorn = 0; tapeSave.reset();
            sendReel(TA_LOAD, std::move(fresh));
        }
        return;
    }
    if (id == tapeMedia) return;
    const Media* m = med.find(id);
    if (!m || !m->take) return;
    const double k = sr / m->take->rate;
    const auto t = tapeTake(m, sr);
    if (!t) return;
    const long n0 = m->take->n;
    std::unique_ptr<TapeReel> r(TapeReel::make(t->n, t->packed.empty()));
    if (!r) return;
    lay(*r, *t, 0);
    r->steps = r->wholeSteps = std::max(0., e["steps"].num(0));
    r->speed = std::clamp(e["speed"].num(19.05), 1., 160.);
    r->seed = uint32_t(std::clamp(e["seed"].integer(88), 0, 65535));
    r->fresh();
    r->full = true;
    double steps = 0;
    const long n = tableLength(*r, steps);
    if (!r->room(std::max(n, r->whole))) return;
    r->n = n; r->cells = TapeReel::cellsOf(n); r->steps = steps;
    r->phase = std::clamp(e["phase"].num(0), 0., 1.) * double(n);
    int worn = int(e["worn"].integer(0));
    const Media* w = worn > 0 ? med.find(worn) : nullptr;
    const Take* q = w && w->take ? w->take.get() : nullptr;
    const auto whole = [&](long f, int ch) { return int(std::lround(q->at(f, ch) * 32768)); };
    const long parts = q ? whole(0, 0) : -1, head = 1 + parts;
    const long cells0 = q ? (q->n - head - parts * TapeReel::partFrames) / cellFrames : 0;
    if (parts >= 0 && cells0 >= TapeReel::cellsOf(n0)) {
        if (parts > 0) { // (what heads wrote over the recording, at the engine's own rate)
            std::vector<Take::Part16> own;
            const long body = head + cells0 * cellFrames;
            auto all = std::make_shared<Take>();
            all->rate = m->take->rate;
            for (long p = 0; p < parts; ++p) {
                const size_t at = size_t(std::clamp(whole(1 + p, 0), 0, 1 << 14));
                if (all->packed.size() <= at) all->packed.resize(at + 1);
                Take::Part16 page = Take::part16();
                if (!page) return;
                for (long f = 0; f < TapeReel::partFrames; ++f) for (int ch = 0; ch < 2; ++ch) page.get()[2 * f + ch] = int16_t(whole(body + p * TapeReel::partFrames + f, ch));
                all->packed[at] = page;
            }
            all->n = long(all->packed.size()) * TapeReel::partFrames;
            const auto to = takeAt(all, int(std::lround(sr)));
            for (size_t p = 0; to && p < to->packed.size() && p < r->mag.size(); ++p) if (to->packed[p]) r->lend(p, std::const_pointer_cast<int16_t>(to->packed[p]));
        }
        const int cells = TapeReel::cellsOf(std::max(n, r->whole));
        for (int c = 0; c < cells; ++c) {
            const long from = std::lround(double(c) / k);
            if (from >= cells0) break;
            const long f = head + from * cellFrames;
            TapeCell p;
            const int a = whole(f, 0), b = whole(f, 1);
            p.epoch = r->epoch & 0x3fffffffu; p.from = a < 0 ? TF_BLANK : b < 0 ? TF_OWN : TF_TAKE;
            p.ox[0] = float(std::abs(a) - 1) / 32766; p.ox[1] = float(std::abs(b) - 1) / 32766;
            const auto get = [&](long at, int ch) { return float(whole(f + at, ch)) / 32767; };
            for (int ch = 0; ch < 2; ++ch) { p.ox[ch] = std::clamp(p.ox[ch], 0.f, 1.f); p.rough[ch] = std::clamp(get(1, ch), 0.f, 1.f) * 28; p.pull[ch] = std::clamp(get(2, ch), 0.f, 1.f); }
            p.dirt = std::clamp(get(3, 0), 0.f, 1.f); p.slip = std::clamp(get(3, 1) * 900 * float(k), -900.f, 900.f);
            const auto un = [&](long at, int ch) { return uint16_t(std::lround(std::clamp(get(at, ch), 0.f, 1.f) * 65535)); };
            p.crease = un(4, 0); p.wet = un(4, 1); p.print = un(5, 0); p.ripple = un(5, 1);
            p.tilt = int16_t(whole(f + 6, 0)); r->tilted |= p.tilt != 0; p.rubbed = un(6, 1);
            r->cell[size_t(c / TapeReel::partCells)][c % TapeReel::partCells] = p;
            const float lost = 2.f - p.ox[0] - p.ox[1];
            r->goneIn[size_t(c / TapeReel::partCells)] += lost;
            if (c < r->cells) r->gone += lost;
        }
        r->travel = std::max(0., e["laps"].num(0)) * double(n);
        r->pos = placeOf(e["at"]) * double(n);
        for (int h = 0; h < tapeHeads * 2; ++h) r->caked[h / 2][h % 2] = float(std::clamp(e["caked"][size_t(h)].num(0), 0., 40.));
        for (int h = 0; h < tapeThings; ++h) { r->spun[h] = std::clamp(e["spun"][size_t(h)].num(0), 0., 1.); r->swung[h] = std::clamp(e["swung"][size_t(h)].num(0), 0., 1.); }
        TapeMotion& m_ = r->motion;
        const Json& c = e["moved"];
        if (c.isArray()) {
            m_.fresh = m_.still = false;
            for (int h = 0; h < tapeThings; ++h) { float* const to[13] = { &m_.of[h].x, &m_.of[h].y, &m_.of[h].vx, &m_.of[h].vy, &m_.of[h].d, &m_.of[h].v, &m_.of[h].a, &m_.of[h].b, &m_.of[h].phase, &m_.of[h].mode, &m_.of[h].t, &m_.of[h].count, &m_.melt[h] }; for (int i = 0; i < 13; ++i) *to[i] = float(std::clamp(c[size_t(h * 13 + i)].num(0), -1e6, 1e6)); }
            const Json& d = e["held"];
            if (d.isArray()) {
                const auto of = [&](int i) { return float(std::clamp(d[size_t(i)].num(0), -1e6, 1e6)); };
                for (int h = 0; h < tapeRubs; ++h) m_.chafe[h] = { of(h * 5), of(h * 5 + 1), of(h * 5 + 2), of(h * 5 + 3), of(h * 5 + 4) > 0.5f };
                for (int h = 0; h < tapeHung; ++h) m_.sway[h] = { of(tapeRubs * 5 + h * 2), of(tapeRubs * 5 + h * 2 + 1) };
            }
            m_.flicked = std::max(0., e["flicked"].num(0)); m_.time = std::max(0., e["rocked"].num(0));
        }
    } else worn = 0;
    tapeMedia = id; tapeWorn = worn; tapeKept = worn > 0 ? r->travel : -1; tapeSave.reset();
    sendReel(TA_LOAD, std::move(r));
}

} // namespace s88
