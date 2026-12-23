// THE TAPE WARREN in the song (docs/TAPE-WARREN.md): its settings read, its reels made and handed to the engine
// (TapeWarren.h), and the tape kept with the song: the take as it was recorded, and the worn tape as it is.
#include "Studio.h"
#include <algorithm>
#include <cmath>

namespace s88 {

namespace {
const char* const HEADS[] = { "OFF", "PLAY", "RECORD", "ERASE", "LOSS" };
const char* const THINGS[] = { "NONE", "POST", "PINE", "BIRCH", "OAK", "MAGNET" };
template <int N> int indexOf(const char* const (&list)[N], const std::string& s, int def) { for (int i = 0; i < N; ++i) if (s == list[i]) return i; return def; }
float part(const Json& j, const char* key, double def, double lo, double hi) { return float(std::clamp(j[key].num(def), lo, hi)); }
constexpr int cellFloats = 10; // a patch of oxide in the worn take: five frames
}

int tapeThingKind(const std::string& name) { return indexOf(THINGS, name, TT_NONE); }

void tapeFromJson(Song& s, const Json& j) {
    s.table = TapeRoute {};
    if (!j.isObject()) return;
    TapeRoute& r = s.table;
    WarrenSettings& t = r.set;
    t.on = j["on"].integer(1) != 0;
    t.run = j["run"].integer(1) != 0;
    t.always = j["always"].integer(1) != 0;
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
        q.at = part(e, "at", 0, 0, 1); if (q.at >= 1) q.at = 0;
        q.level = part(e, "level", 100, 0, 100) / 100;
        q.pan = part(e, "pan", 0, -100, 100) / 100;
    }
    for (int k = 0; k < tapeThings; ++k) {
        const Json& e = j["things"][size_t(k)];
        TapeThing& q = t.things[k];
        q.kind = tapeThingKind(e["kind"].str("NONE"));
        q.at = part(e, "at", 0, 0, 1); if (q.at >= 1) q.at = 0;
        q.press = part(e, "press", 50, 0, 100) / 100;
        q.rough = part(e, "rough", 50, 0, 100) / 100;
        q.turn = part(e, "turn", 0, 0, 360) / 360;
        q.spin = part(e, "spin", 0, -60, 60);
        q.strength = part(e, "strength", 50, 0, 100) / 100;
        q.dist = part(e, "dist", 1.5, 0.2, 8);
        q.period = part(e, "period", 4, 0.2, 120);
        q.swing = part(e, "swing", 3, 0, 8);
    }
}

// the loop the settings ask for, in frames; steps: its length in sixteenths (0 by the clock)
long Studio::warrenFrames(double& steps) const {
    const Json& j = doc["tapeWarren"];
    const double sr = eng->sampleRate();
    double secs = 0;
    steps = 0;
    if (j["lock"].str("BARS") != "FREE") {
        const double sixteenth = 15 / std::clamp(doc["bpm"].num(120), 20., 400.);
        steps = 16 * std::clamp(j["bars"].num(4), 0.25, 256.);
        while (steps * sixteenth > tapeSecsMost && steps > 16) steps = std::max(16., std::floor(steps / 32) * 16); // (no longer than the tape there is)
        secs = steps * sixteenth;
    } else secs = j["secs"].num(16);
    return std::lround(std::clamp(secs, 0.1, tapeSecsMost) * sr);
}

void Studio::sendReel(int act, std::unique_ptr<TapeReel> r) {
    // the reels the engine has done with go
    const unsigned seen = eng->tableSeen.load(std::memory_order_acquire);
    const TapeReel *a = eng->tapeWarren().holds.load(), *b = eng->tapeWarren().waits.load();
    tapeReels.erase(std::remove_if(tapeReels.begin(), tapeReels.end(), [&](const auto& q) { return int(seen - q.first) >= 0 && q.second.get() != a && q.second.get() != b; }), tapeReels.end());
    Command c { Command::Table, act };
    c.u = ++tapeSeq ? tapeSeq : ++tapeSeq;
    if (r) { c.reel = r.get(); tapeReels.emplace_back(c.u, std::move(r)); }
    eng->command(c);
}

bool Studio::warrenAct(const std::string& act) {
    static const char* const ACTS[] = { "RECORD", "DUB", "ERASE", "RESTART", "CLEAR" };
    const int a = indexOf(ACTS, act, -1);
    if (a < 0 || !doc["tapeWarren"].isObject()) return false;
    if (a != TA_RECORD) { sendReel(a, nullptr); if (a == TA_CLEAR) { tapeMedia = tapeWorn = 0; tapeKept = -1; } return true; }
    double steps = 0;
    std::unique_ptr<TapeReel> r(TapeReel::make(warrenFrames(steps)));
    if (!r) return false;
    r->steps = steps;
    r->speed = std::clamp(doc["tapeWarren"]["speed"].num(19.05), 2., 80.);
    sendReel(TA_RECORD, std::move(r));
    return true;
}

namespace {
int16_t to16(float v) { return int16_t(std::lround(std::clamp(v, -1.f, 1.f) * 32767)); }
}

bool Studio::warrenPut(int id, long before, double steps) {
    const Media* m = med.find(id);
    if (!m || !m->take || !doc["tapeWarren"].isObject()) return false;
    const double sr = eng->sampleRate();
    const std::vector<float> x = takeFrames(m->take, int(std::lround(sr)), size_t(sr * tapeSecsMost) + size_t(std::max(0L, before)));
    before = std::clamp(before, 0L, long(x.size() / 2) - 1);
    const long n = long(x.size() / 2) - before;
    std::unique_ptr<TapeReel> r(TapeReel::make(n));
    if (!r) return false;
    for (long i = 0; i < 2 * n; ++i) r->take[i] = to16(x[size_t(2 * before + i)]);
    r->steps = steps > 0 ? steps : 0;
    r->speed = std::clamp(doc["tapeWarren"]["speed"].num(19.05), 2., 80.);
    r->seed = uint32_t(std::clamp(doc["tapeWarren"]["seed"].integer(88), 0, 65535));
    if (before > 0) { // (as long a splice as the table is set to)
        const long cut = std::min(before, TapeReel::spliceFrames(n, std::lround(std::clamp(doc["tapeWarren"]["cut"].num(0.03), 0.005, 2.) * sr)));
        r->join(x.data() + 2 * (before - cut), cut);
    }
    r->fresh();
    r->full = true;
    r->made = 1; // (to be kept with the song as any take made here)
    sendReel(TA_LOAD, std::move(r));
    return true;
}

bool Studio::syncWarren(bool saving) {
    TapeReel* r = eng->tapeWarren().holds.load();
    if (!r || int(eng->tableSeen.load(std::memory_order_acquire) - tapeSeq) < 0 || !r->full) return true;
    const Status st = eng->status();
    if (st.table.state != TS_PLAY || st.table.dub || eng->tapeWarren().waits.load()) return true;
    if (doc["tapeWarren"]["arm"].num(-1) >= 0) return true; // (the song makes this tape itself, each time it is played)
    const double sr = eng->sampleRate();
    std::vector<float> x;
    if (const unsigned made = r->made.load(); made != r->saved) {
        r->saved = made;
        if (r->n * 8 > takeRoom()) return false;
        x.resize(size_t(r->n) * 2);
        for (size_t i = 0; i < x.size(); ++i) x[i] = r->take[i] / 32767.f;
        tapeMedia = addTake(makeTake(x.data(), size_t(r->n), 2, sr), "TAPE LOOP");
        if (tapeMedia < 0) tapeMedia = 0;
        tapeWorn = 0; tapeKept = -1;
    }
    if (!saving || tapeMedia <= 0 || r->travel == tapeKept) return true;
    // the worn tape: its frames, then each patch of oxide as five more
    const Media* old = tapeWorn > 0 ? med.find(tapeWorn) : nullptr;
    const long n = r->n + long(r->cells) * (cellFloats / 2);
    if (n * 8 > takeRoom() + (old ? old->bytes() : 0)) return false;
    x.assign(size_t(n) * 2, 0.f);
    for (long i = 0; i < r->n; ++i) for (int ch = 0; ch < 2; ++ch) x[size_t(2 * i + ch)] = r->now(i, ch);
    float* q = x.data() + 2 * r->n;
    for (int c = 0; c < r->cells; ++c, q += cellFloats) {
        const TapeCell p = r->cellNow(c);
        const float v[cellFloats] = { p.ox[0], p.ox[1], p.rough[0], p.rough[1], p.weak[0], p.weak[1], p.dirt, p.slip, 0, 0 };
        std::copy(v, v + cellFloats, q);
    }
    Media m;
    m.name = "TAPE LOOP, WORN";
    m.take = makeTake(x.data(), size_t(n), 2, sr);
    if (!m.take) return false;
    if (old) { m.id = tapeWorn; med.put(std::move(m)); }
    else tapeWorn = med.add(std::move(m));
    tapeKept = r->travel;
    ++mediaVer;
    return true;
}

Json Studio::warrenTape() const {
    const TapeReel* r = eng->tapeWarren().holds.load();
    if (tapeMedia <= 0) return doc["tapeWarren"]["tape"];
    if (!r || int(eng->tableSeen.load(std::memory_order_acquire) - tapeSeq) < 0) return doc["tapeWarren"]["tape"];
    Json o = Json::object();
    o.set("media", tapeMedia);
    o.set("steps", r->steps); o.set("speed", std::round(r->speed * 1000) / 1000); o.set("splice", double(r->splice) / double(r->n)); o.set("seed", double(r->seed));
    if (tapeWorn > 0) {
        o.set("worn", tapeWorn);
        o.set("laps", tapeKept / double(r->n));
        if (tapeKept == r->travel) {
            o.set("at", r->pos / double(r->n));
            Json a = Json::array(), b = Json::array();
            for (int k = 0; k < tapeThings; ++k) { a.push(r->spun[k]); b.push(r->swung[k]); }
            o.set("spun", std::move(a)); o.set("swung", std::move(b));
        } else for (const char* key : { "at", "spun", "swung" }) if (doc["tapeWarren"]["tape"].has(key)) o.set(key, doc["tapeWarren"]["tape"][key]);
    }
    return o;
}

// the song's tape into the engine: one it does not have, loaded; one the song had and has no longer, off the table
void Studio::tableFromSong(const Json& old) {
    const Json& j = doc["tapeWarren"];
    if (!j.isObject()) {
        if (old["tapeWarren"].isObject() || tapeMedia > 0) { sendReel(TA_CLEAR, nullptr); tapeMedia = tapeWorn = 0; tapeKept = -1; }
        return;
    }
    const double sr = eng->sampleRate();
    if (j["arm"].num(-1) >= 0) { // the song's own take: a blank reel waiting for its bar
        double steps = 0;
        const long n = warrenFrames(steps);
        const TapeReel* r = !tapeReels.empty() ? tapeReels.back().second.get() : nullptr;
        if (r && r->n == n && r->steps == steps && old["tapeWarren"]["arm"].num(-1) >= 0) return;
        std::unique_ptr<TapeReel> fresh(TapeReel::make(n));
        if (!fresh) return;
        fresh->steps = steps;
        fresh->speed = std::clamp(j["speed"].num(19.05), 2., 80.);
        tapeMedia = tapeWorn = 0;
        sendReel(TA_ARM, std::move(fresh));
        return;
    }
    const Json& e = j["tape"];
    const int id = e.isObject() ? int(e["media"].integer(0)) : 0;
    if (id <= 0) { // (the step before its recording, or another song with a bare table)
        const Json& was = old["tapeWarren"]["tape"];
        if (tapeMedia > 0 && was.isObject() && was["media"].integer(0) == tapeMedia) { sendReel(TA_CLEAR, nullptr); tapeMedia = tapeWorn = 0; tapeKept = -1; }
        return;
    }
    if (id == tapeMedia) return;
    const Media* m = med.find(id);
    if (!m || !m->take) return;
    const double k = sr / m->take->rate;
    const std::vector<float> x = takeFrames(m->take, int(std::lround(sr)), size_t(sr * tapeSecsMost));
    const long n = long(x.size() / 2);
    std::unique_ptr<TapeReel> r(TapeReel::make(n));
    if (!r) return;
    for (long i = 0; i < 2 * n; ++i) r->take[i] = to16(x[size_t(i)]);
    r->steps = std::max(0., e["steps"].num(0));
    r->speed = std::clamp(e["speed"].num(19.05), 2., 80.);
    r->splice = std::clamp(long(std::lround(e["splice"].num(0) * double(n))), 0L, n - 1);
    r->seed = uint32_t(std::clamp(e["seed"].integer(88), 0, 65535));
    r->fresh();
    r->full = true;
    int worn = int(e["worn"].integer(0));
    const Media* w = worn > 0 ? med.find(worn) : nullptr;
    const long n0 = m->take->n;
    const int cells0 = w && w->take ? int((w->take->n - n0) / (cellFloats / 2)) : 0;
    if (cells0 == int(n0 / tapeCell) && cells0 > 0) {
        std::vector<float> mag;
        if (k == 1) { mag.resize(size_t(2 * n)); for (long i = 0; i < n; ++i) for (int ch = 0; ch < 2; ++ch) mag[size_t(2 * i + ch)] = w->take->at(i, ch); }
        else {
            TakeWriter part(m->take->rate);
            if (part.add(*w->take, 0, n0)) mag = takeFrames(part.done(), int(std::lround(sr)), size_t(n));
            mag.resize(size_t(2 * n), 0.f);
        }
        for (long i = 0; i < 2 * n; ++i) r->mag[i] = to16(mag[size_t(i)]);
        for (int c = 0; c < r->cells; ++c) {
            const long f = n0 + long(std::min(cells0 - 1, int(double(c) * cells0 / r->cells))) * (cellFloats / 2);
            TapeCell& p = r->cell[c];
            for (int ch = 0; ch < 2; ++ch) { p.ox[ch] = std::clamp(w->take->at(f, ch), 0.f, 1.f); p.rough[ch] = std::clamp(w->take->at(f + 1, ch), 0.f, 28.f); p.weak[ch] = std::clamp(w->take->at(f + 2, ch), 0.01f, 100.f); }
            p.dirt = std::clamp(w->take->at(f + 3, 0), 0.f, 1.f); p.slip = std::clamp(w->take->at(f + 3, 1) * float(k), -900.f, 900.f);
            r->gone += 2. - p.ox[0] - p.ox[1];
        }
        r->travel = std::max(0., e["laps"].num(0)) * double(n);
        r->pos = std::clamp(e["at"].num(0), 0., 1.) * double(n);
        if (r->pos >= double(n)) r->pos = 0;
        for (int t = 0; t < tapeThings; ++t) { r->spun[t] = std::clamp(e["spun"][size_t(t)].num(0), 0., 1.); r->swung[t] = std::clamp(e["swung"][size_t(t)].num(0), 0., 1.); }
    } else worn = 0;
    tapeMedia = id; tapeWorn = worn; tapeKept = worn > 0 ? r->travel : -1;
    sendReel(TA_LOAD, std::move(r));
}

} // namespace s88
