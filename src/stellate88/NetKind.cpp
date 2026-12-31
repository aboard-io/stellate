// NET (Net.h): the graph as an operator kind: the shipped patches, the pools, a voice's part and the track's.
#include "Net.h"
#include "Kinds.h"
#include "Model.h"
#include "Part.h"
#include "Reckon.h"
#include "UnitFx.h"
#include <algorithm>
#include <array>
#include <cstring>
#include <map>
#include <mutex>
#include <type_traits>

namespace s88 {
namespace graph {

namespace {
const char* const LIB[] = {
    // BOWED STRING: a bow on a string on a violin's body, two-way all the way
    R"J({"v":2,"name":"BOWED STRING","slots":[{"unit":"bow"},{"unit":"string","level":0.6},{"unit":"body","level":4,"set":{"shape":5}}],"cables":[["note.press","bow.force",0.3],["knob.x","bow.force",0.4],["knob.y","string.place",0.3],["knob.z","body.size",0.4]],"joints":[["bow.hair","string.contact"],["string.bridge","body.mount"]]})J",
    // REED CELLO: a reed blowing the fitted cello
    R"J({"v":2,"name":"REED CELLO","slots":[{"unit":"reed"},{"unit":"cello"}],"cables":[["note.press","reed.breath",0.3],["knob.x","reed.breath",0.3],["knob.y","reed.grip",0.6],["knob.z","reed.opening",0.5]],"joints":[["reed.mouth","cello.contact","turn"]]})J",
    // CROWD PIANO: a crowd in front of a piano's open strings, one set of strings for every voice
    R"J({"v":2,"name":"CROWD PIANO","slots":[{"unit":"crowd","level":0.3},{"unit":"open_strings","level":4}],"cables":[["knob.x","crowd.vowel",0.9],["knob.y","crowd.rough",0.7],["knob.z","crowd.roar",0.7]],"joints":[["crowd.air","open_strings.bridge","turn"]]})J",
    // GROWING DRUM: a skin that grows while the key is pressed harder
    R"J({"v":2,"name":"GROWING DRUM","slots":[{"unit":"hammer"},{"unit":"body","level":2,"set":{"shape":3}}],"cables":[["note.press","body.size",0.4],["knob.x","body.size",0.4],["knob.y","body.place",0.6],["knob.z","body.decay",0.5]],"joints":[["hammer.head","body.strike"]]})J",
    // DOUBLE VOICE: two folds of a syrinx in one windpipe
    R"J({"v":2,"name":"DOUBLE VOICE","slots":[{"name":"left","unit":"fold"},{"name":"right","unit":"fold","set":{"tune":7}},{"unit":"tube","level":4}],"cables":[["knob.x","left.grip",0.6],["knob.x","right.grip",0.6],["knob.y","right.tune",0.25],["knob.z","tube.size",0.4],["note.slide","right.tune",0.25]],"joints":[["left.mouth","tube.mouth"],["right.mouth","tube.mouth"]]})J",
    // GONG LION: lips that growl into a metal plate
    R"J({"v":2,"name":"GONG LION","slots":[{"unit":"lips"},{"unit":"tube","set":{"cone":1}},{"unit":"body","set":{"shape":4}}],"cables":[["knob.x","lips.grip",0.6],["knob.y","body.size",0.4],["knob.z","body.decay",0.5]],"joints":[["lips.mouth","tube.mouth"],["tube.mouth","body.strike","turn",{"ratio":0.3}]]})J",
    // EIGHT CORNERS: a cube of eight patches of one bow and string; the finger's slide, its press and the knobs move in it
    R"J({"v":2,"name":"EIGHT CORNERS","cube":[)J"
    R"J({"slots":[{"unit":"bow"},{"unit":"string"}],"joints":[["bow.hair","string.contact"]]},)J"
    R"J({"slots":[{"unit":"bow"},{"unit":"string","set":{"place":0.05,"bright":0.9}}],"joints":[["bow.hair","string.contact"]]},)J"
    R"J({"slots":[{"unit":"bow"},{"unit":"string"},{"unit":"body","set":{"shape":5}}],"joints":[["bow.hair","string.contact"],["string.bridge","body.mount"]]},)J"
    R"J({"slots":[{"unit":"bow"},{"unit":"string","level":0},{"unit":"body","set":{"shape":3}}],"joints":[["bow.hair","string.contact"],["string.bridge","body.mount"]]},)J"
    R"J({"slots":[{"unit":"bow"},{"unit":"string"},{"unit":"osc","level":0.2}],"joints":[["bow.hair","string.contact"]]},)J"
    R"J({"slots":[{"unit":"osc","level":0.3},{"unit":"bow"},{"unit":"string","level":0.3}],"joints":[["bow.hair","string.contact"]]},)J"
    R"J({"slots":[{"unit":"osc","level":0.3}]},)J"
    R"J({"slots":[{"unit":"osc","level":0.2},{"unit":"noise","level":0.02}]})J"
    R"J(],"place":[0,0,0],"paths":[["note.slide","x",0.5],["note.press","y",1],["knob.x","x",1],["knob.y","y",1],["knob.z","z",1]]})J",
    R"J({"v":2,"name":"PLAIN","slots":[{"unit":"osc","level":0.5}],"cables":[["knob.x","osc.shape",0.9],["knob.y","osc.tune",0.25]]})J",
    // CELLO IN WOOD: the fitted cello, its bow and player, on a cello's body: heard through the wood, and loaded by it
    R"J({"v":2,"name":"CELLO IN WOOD","slots":[{"unit":"cello","level":0},{"unit":"wood","level":1,"set":{"heard":0,"strings":0.4}}],"cables":[["cello","wood.push",1],["knob.x","wood.size",0.5],["knob.y","wood.strings",0.6],["knob.z","cello.place",0.5]],"joints":[["cello.bridge","wood.bridge"]]})J",
};
} // namespace

int libraryCount() { return int(sizeof LIB / sizeof LIB[0]); }
const std::string& libraryText(int i) {
    static const std::vector<std::string> l(LIB, LIB + libraryCount());
    return l[size_t(std::min(libraryCount() - 1, std::max(0, i)))];
}
const std::string& textOf(const Op& o) { return o.net ? *o.net : libraryText(o.wave); }

Checked check(const std::string& text) {
    static std::mutex mu; static std::map<std::string, Checked> seen;
    const std::lock_guard<std::mutex> lock(mu);
    const auto it = seen.find(text); if (it != seen.end()) return it->second;
    if (seen.size() > 128) seen.clear();
    Checked c; bool good = false; const Json j = Json::parse(text, &good); Cube cube;
    auto p = std::make_shared<Program>(); auto n = std::make_shared<Numbers>();
    if (!good) c.why = "The patch is not JSON.";
    else if (Cube::read(j, cube, &c.why) && compile(cube, *p, *n, &c.why)) {
        // (made once here, so that a slot whose settings are refused is refused in words and not in silence)
        // (and once for all its settings: a knob turned makes no room of an effect's again)
        static std::map<std::string, std::array<size_t, 2>> built; if (built.size() > 64) built.clear(); // (and what it takes)
        Runtime r; Shared s;
        const auto known = built.find(p->key);
        if (known != built.end()) { p->voiceBytes = known->second[0]; p->sharedBytes = known->second[1]; c.ok = true; c.prog = p; c.num = n; }
        else if (const Need all = rackNeed(*p, 48000); !all.fits() && !heap::more(all.most(), all.piece)) { c.why = "There is no memory left for it."; return c; } // (there may be, another time)
        else {
            const size_t none = heap::used();
            if (r.build(*p, 48000, false, &c.why)) {
                const size_t voice = heap::used();
                if (!p->anyShared || s.build(*p, 48000, &c.why)) {
                    c.ok = true; c.prog = p; c.num = n;
                    p->voiceBytes = voice - none; p->sharedBytes = heap::used() - voice;
                    built[p->key] = { p->voiceBytes, p->sharedBytes };
                }
            }
        }
        for (const Patch& q : cube.corner) if (!q.through.empty() && !c.cube) c.cube = std::make_shared<Cube>(cube);
    }
    seen.emplace(text, c);
    return c;
}

int lateOf(const Checked& c, double sr) { return c.ok && c.cube ? lateness(*c.cube, sr) : 0; }

// one operator that is not late, and the track is not: nothing of it may come too soon
static int lateOf(const s88::Patch& p, double sr) {
    int late = 1 << 28;
    for (const Op& o : p.ops) if (o.type != OP_OFF && o.level > 0) late = std::min(late, o.type == OP_NET ? lateOf(check(textOf(o)), sr) : 0);
    return late;
}
void look(Song& s, double sr) {
    const auto racks = [&](InsertRow& row) {
        int heavy = 0;
        for (InsertSlot& is : row) {
            is.netLate = 0;
            if (is.type != INS_USER || !is.net || is.net->empty()) continue;
            const Checked c = check(*is.net);
            if (!c.ok) continue;
            if (heavy + c.prog->heavy > unit::fxHeavyMost) { is.net.reset(); continue; }
            heavy += c.prog->heavy;
            if (is.on) is.netLate = lateOf(c, sr);
        }
        return heavy;
    };
    for (int g = 0; g < s.nBuses && g < numBuses; ++g) racks(s.buses[size_t(g)].inserts);
    racks(s.mix.inserts);
    for (int t = 0; t < s.nTracks && t < numTracks; ++t) {
        Track& tr = s.tracks[size_t(t)];
        tr.netHeavy = racks(tr.inserts);
        int late = lateOf(tr.patch, sr);
        for (const auto& d : tr.sounds) { late = std::min(late, lateOf(d.patch, sr)); for (const auto& l : d.layers) late = std::min(late, lateOf(l.patch, sr)); }
        for (const auto& l : tr.layers) late = std::min(late, lateOf(l.patch, sr));
        tr.netLate = tr.mode == MODE_DRUMS || late >= 1 << 28 ? 0 : late;
    }
}

Voice* Pool::claim(const void* owner, uint64_t now) {
    const int k = n.load(std::memory_order_acquire);
    const auto still = [now](const Voice& v) { return now > v.used + 512; }; // (as in BuiltKind.cpp)
    Voice* best = nullptr;
    for (int i = 0; i < k; ++i) {
        Voice& v = voice[i];
        if (v.owner == nullptr || now > v.used + 4096) { best = &v; break; }
        if (best == nullptr || (still(v) != still(*best) ? still(v) : v.taken < best->taken)) best = &v;
    }
    if (best == nullptr) return nullptr;
    best->owner = owner; ++best->gen; best->used = best->taken = now;
    return best;
}

// A fitted Room instrument is its own track with one shared seat.
std::shared_ptr<Use> roomUse(const std::string& text, int wave, double sr, int voices) {
    const auto c = check(text.empty() ? libraryText(wave) : text);
    if (!c.ok || voices > maxVoicesNet) return {};
    auto u = std::make_shared<Use>();
    u->num = c.num;
    u->pool = std::make_shared<Pool>();
    auto& p = *u->pool;
    p.sr = sr; p.prog = c.prog;
    if (p.prog->anyShared) {
        if (!Need(p.prog->sharedBytes, p.prog->sharedBytes / 4).fits()) return {};
        u->seat = 0;
        p.shared.push_back(std::make_unique<Shared>());
        if (!p.shared[0]->build(*p.prog, sr, nullptr)) return {};
    }
    for (int i = 0; i < voices && rackNeed(*p.prog, sr).fits(); ++i) {
        auto& run = p.voice[i].run;
        run = std::make_unique<Runtime>();
        if (!run->build(*p.prog, sr, false, nullptr)) return {};
        run->reset();
        p.n.store(i + 1, std::memory_order_release);
    }
    return u;
}

void Registry::provision(Song& s, double sr, uint64_t clock) {
    silent.clear(); fewer = false; lacked = 0;
    struct Want { int voices = 0, track = -1; std::vector<bool> places; };
    std::map<Pool*, Want> want;
    std::vector<std::shared_ptr<Use>> uses;
    for (int t = 0; t < s.nTracks && t < numTracks; ++t) {
        Track& tr = s.tracks[size_t(t)];
        tr.nets.clear();
        int heavy = tr.netHeavy;
        std::map<Pool*, int> most;
        auto patch = [&](s88::Patch& p) {
            std::map<Pool*, int> here;
            std::vector<int> mine; // the seats this patch's operators have
            for (Op& o : p.ops) {
                o.netUse.reset();
                if (o.type != OP_NET) continue;
                const Checked c = check(textOf(o));
                o.netSlots = c.ok ? c.prog->cost : 1;
                if (!c.ok) continue; // (refused: it plays nothing; the command net.check says why)
                std::shared_ptr<Pool> pool;
                for (auto& q : pools) if (q->sr == sr && q->prog->key == c.prog->key) { pool = q; break; }
                if (!pool) { pool = std::make_shared<Pool>(); pool->prog = c.prog; pool->sr = sr; pool->shared.resize(size_t(numTracks * Pool::seats)); pools.push_back(pool); }
                auto u = std::make_shared<Use>();
                u->pool = pool; u->num = c.num; u->text = o.net; u->level = o.level / 100;
                u->knob[0] = o.pos / 127; u->knob[1] = o.posY / 127; u->knob[2] = o.posZ / 127;
                for (int i = 0; i < 12; ++i) u->knob[3 + i] = p.rack[i] / 100;
                if (o.netTurn) { // (where the knob makes another patch of it, not only other numbers, no rod turns it)
                    for (const auto& text : *o.netTurn) { const Checked at = check(*text); if (!at.ok || at.prog->key != c.prog->key) { u->turned.clear(); break; } u->turned.push_back(at.num); }
                    if (!u->turned.empty()) { u->now = std::make_shared<Numbers>(*u->turned[0]); u->turnAt = o.netTurnAt; u->turn(0); }
                }
                o.netUse = u; uses.push_back(u);
                ++here[pool.get()];
                Want& w = want[pool.get()]; if (w.track < 0) w.track = t; w.places.resize(size_t(numTracks * Pool::seats));
                if (!pool->prog->anyShared) continue;
                // an operator has a shared instrument of its own. The same one in another sound or layer, set the same, is
                // that one; and so is any of the same program when the track has no seat left
                const int n = int(tr.nets.size());
                for (int i = 0; i < n && u->seat < 0; ++i)
                    if (tr.nets[size_t(i)]->sameAs(*u) && std::find(mine.begin(), mine.end(), i) == mine.end()) u->seat = i;
                if (u->seat < 0 && n < TrackNets::most && heavy + pool->prog->heavy <= unit::fxHeavyMost) {
                    u->seat = n; heavy += pool->prog->heavy; tr.nets.push_back(u);
                }
                for (int i = 0; i < n && u->seat < 0; ++i) if (tr.nets[size_t(i)]->pool == pool) u->seat = i;
                if (u->seat < 0) continue;
                mine.push_back(u->seat);
                w.places[size_t(t * Pool::seats + u->seat)] = true;
            }
            for (const auto& h : here) most[h.first] = std::max(most[h.first], h.second);
        };
        patch(tr.patch); for (auto& p : tr.kit) patch(p);
        for (auto& d : tr.sounds) { patch(d.patch); for (auto& p : d.kit) patch(p); for (auto& l : d.layers) patch(l.patch); }
        for (auto& l : tr.layers) patch(l.patch);
        for (const auto& m : most) want[m.first].voices += m.second * (numVoices * (tr.layers.empty() ? 1 : 2) + 2); // (two for the notes a steal fades out)
    }
    const auto now = std::chrono::steady_clock::now();
    auto still = std::make_shared<std::vector<std::shared_ptr<Pool>>>();
    if (ONE_THREAD && !heap::fits(poolsSpare)) // (little is left: one that is in the song no more waits for nothing once it is quiet)
        pools.erase(std::remove_if(pools.begin(), pools.end(), [&](const std::shared_ptr<Pool>& p) { return !want.count(p.get()) && p->used.load(std::memory_order_relaxed) + 4096 < clock; }), pools.end());
    for (size_t i = 0; i < pools.size();) {
        Pool& p = *pools[i]; const auto w = want.find(&p); const uint64_t u = p.used.load(std::memory_order_relaxed);
        if (w != want.end()) {
            const Need each = rackNeed(*p.prog, sr);
            for (int k = p.n.load(std::memory_order_relaxed); k < std::min(maxVoicesNet, w->second.voices); ++k) {
                if (!each.fits()) { if (k == 0) silent.push_back(w->second.track); else fewer = true; lacked += size_t(std::min(maxVoicesNet, w->second.voices) - k) * each.bytes; break; } // (those there are take the notes in turn)
                p.voice[k].run = std::make_unique<Runtime>(); p.voice[k].run->build(*p.prog, sr, false, nullptr); p.voice[k].run->reset();
                p.n.store(k + 1, std::memory_order_release);
            }
            if (p.prog->anyShared) for (size_t j = 0; j < p.shared.size(); ++j) if (w->second.places[j] && !p.shared[j]) {
                if (!Need(p.prog->sharedBytes, p.prog->sharedBytes / 4).fits()) { silent.push_back(int(j) / Pool::seats); lacked += p.prog->sharedBytes; continue; }
                p.shared[j] = std::make_unique<Shared>(); p.shared[j]->build(*p.prog, sr, nullptr); }
        }
        if (w != want.end() || p.inSong || u != p.seenUsed) p.seenAt = now; // (in the song until now: a note may have begun on it just before)
        p.inSong = w != want.end(); p.seenUsed = u;
        if (now - p.seenAt > std::chrono::seconds(2)) { pools.erase(pools.begin() + long(i)); continue; } // (a snapshot not yet let go keeps it as long as it needs)
        still->push_back(pools[i]); ++i;
    }
    letGo();
    for (auto& u : uses) { u->peers = still; kept.push_back(u); }
}

void Use::turn(float by) {
    if (!now) return;
    const float x = std::min(1.f, std::max(0.f, turnAt + by)) * float(turned.size() - 1); const size_t i = std::min(turned.size() - 2, size_t(x)); const float f = x - float(i);
    const Numbers &a = *turned[i], &b = *turned[i + 1], &near = f < .5f ? a : b;
    for (int c = 0; c < std::min(a.corners, now->corners); ++c) for (size_t k = 0; k < now->row[c].size() && k < a.row[c].size() && k < b.row[c].size(); ++k) now->row[c][k] = a.row[c][k] + (b.row[c][k] - a.row[c][k]) * f;
    for (size_t s = 0; s < now->data.size() && s < near.data.size(); ++s) if (now->data[s] != near.data[s]) now->data[s] = near.data[s]; // (none is freed here: `turned` has them all)
}

void Registry::letGo() { kept.erase(std::remove_if(kept.begin(), kept.end(), [](const std::shared_ptr<Use>& u) { return u.use_count() == 1; }), kept.end()); }

bool Registry::others(uint64_t clock) {
    pools.erase(std::remove_if(pools.begin(), pools.end(), [&](const std::shared_ptr<Pool>& p) { return !p->inSong && p->used.load(std::memory_order_relaxed) + 4096 < clock; }), pools.end());
    return std::any_of(pools.begin(), pools.end(), [](const std::shared_ptr<Pool>& p) { return !p->inSong; });
}

bool TrackNets::self(const List& l) { for (const auto& u : l) if (u && u->pool && u->pool->prog->anySelf) return true; return false; }
void TrackNets::before(const List& l, int t, uint64_t now, int n, const unit::SongClock& song) {
    for (int i = 0; i < most; ++i) {
        At& a = at[i]; const Use* u = i < int(l.size()) ? l[size_t(i)].get() : nullptr; Pool* p = u ? u->pool.get() : nullptr;
        if (a.pool == p) { if (a.next) { if (Shared* s = p->sharedOf(t, i)) s->run.stay(); a.next = nullptr; } continue; }
        Shared* was = a.pool != nullptr && u != nullptr && u->knows(a.pool) && a.pool->sr == p->sr ? a.pool->sharedOf(t, i) : nullptr;
        Shared* is = p ? p->sharedOf(t, i) : nullptr;
        if (was == nullptr || is == nullptr) { a.pool = p; a.next = nullptr; continue; }
        if (a.next != p) { was->run.leave(*p->prog); a.next = p; continue; }
        if (!was->run.ready()) continue;
        Context c; c.num = u->numbers(); c.now = now; c.n = n; c.song = song; std::copy(u->knob, u->knob + 15, c.knob);
        is->take(*was, c);
        a.pool = p; a.next = nullptr;
    }
}

bool TrackNets::after(const List& l, int t, uint64_t now, int n, const unit::SongClock& song, float gain, float* L, float* R) {
    bool any = false;
    for (int i = 0; i < most && i < int(l.size()); ++i) {
        Pool* p = at[i].pool; const Use& u = *l[size_t(i)];
        const float from = over[i];
        if (asked[i] >= 0) over[i] = asked[i];
        asked[i] = -1;
        if (p == nullptr || !(p == u.pool.get() || u.knows(p))) continue;
        Shared* s = p->sharedOf(t, i); if (s == nullptr || !(s->sounding() || at[i].next)) continue;
        p->used.store(now, std::memory_order_relaxed);
        Context c; c.num = u.numbers(); c.now = now; c.n = n; c.song = song; c.held = true; std::copy(u.knob, u.knob + 15, c.knob);
        for (int k = 0; k < 3; ++k) c.knob[k] = kind::clip(c.knob[k] + s->moved[k], 0, 1);
        float a[lag] = {}, b[lag] = {};
        s->render(c, a, b, n);
        if (from == 1 && over[i] == 1) for (int k = 0; k < n; ++k) { L[k] += a[k] * gain * u.level; R[k] += b[k] * gain * u.level; }
        else for (int k = 0; k < n; ++k) { const float g = gain * u.level * (from + (over[i] - from) * float(k + 1) / float(n)); L[k] += a[k] * g; R[k] += b[k] * g; }
        any = true;
    }
    return any;
}

// the shared instruments of seat I, or null (before a pool is looked at: it may be gone, as in after())
Shared* TrackNets::sounding(const List& l, int t, int i) const {
    Pool* p = at[i].pool;
    if (p == nullptr || i >= int(l.size()) || !(p == l[size_t(i)]->pool.get() || l[size_t(i)]->knows(p))) return nullptr;
    return p->sharedOf(t, i);
}
void TrackNets::watched(const List& l, int t, bool on) {
    if (!on && !looked) return;
    looked = on;
    for (int i = 0; i < most; ++i) if (Shared* s = sounding(l, t, i)) s->run.watched(on);
}
void TrackNets::hear(const List& l, int t, uint32_t mark, const float* in, int n) { for (int i = 0; i < most; ++i) if (Shared* s = sounding(l, t, i)) s->run.hear(mark, in, n); }
int TrackNets::says(const List& l, int t, float* out, int room) const {
    int n = 0;
    for (int i = 0; i < most; ++i) if (const Shared* s = sounding(l, t, i)) n += s->run.says(out + n, room - n);
    return n;
}

} // namespace graph

// ---------------------------------------------------------------- the kind
namespace kind {
namespace {
struct St {
    graph::Pool* pool; graph::Voice* v; uint32_t gen; const graph::Pool* next; int track, seat, note; uint32_t played; bool dead; Expr x;
};
static_assert(sizeof(St) <= stateBytes && std::is_trivially_copyable<St>::value, "a NET note's state is the voice's to copy");

graph::Runtime* runOf(const St& S) { return !S.dead && S.v != nullptr && S.v->gen == S.gen ? S.v->run.get() : nullptr; }
graph::Context told(const St& S, const Ctl& c, const graph::Use& u) {
    graph::Context k; k.num = u.numbers(); k.expr = &S.x; k.hz = c.hz; k.key = c.note; k.vel = clip(c.vel, 0, 1); k.held = c.held; k.over = c.over; k.now = c.now; k.n = c.n > 0 ? c.n : 16;
    k.song = { c.beat, c.pace / 60 / c.sr, c.bpm, c.running };
    k.knob[0] = c.pos; k.knob[1] = c.posY; k.knob[2] = c.posZ;
    for (int i = 0; i < 12; ++i) k.knob[3 + i] = c.rack ? clip(c.rack[i] / 100, 0, 1) : .5f;
    k.track = c.n > 0 ? c.side : nullptr;
    return k;
}
unit::NoteOn noteOf(const Ctl& c, bool slur) { unit::NoteOn n; n.hz = c.hz; n.key = c.note; n.vel = clip(c.vel, 0, 1); n.seed = c.seed; n.slur = slur; n.accent = c.accent; n.slide = c.slid; n.voice = c.voice; n.circuit = c.circuit; n.rotor = c.rotor; return n; }
bool claim(St& S, const graph::Use& u, const Ctl& c, const void* owner) {
    graph::Pool* p = u.pool.get(); graph::Voice* v = p->claim(owner, c.now); if (v == nullptr) return false;
    S.pool = p; S.v = v; S.gen = v->gen; S.next = nullptr; S.seat = u.seat;
    v->run->reset(); v->run->attach(p->sharedOf(S.track, S.seat));
    return true;
}
void start(Mem m, const Ctl& c) {
    St& S = state<St>(m); S = St {}; S.track = c.track; S.note = c.note; S.played = c.played;
    const graph::Use* u = c.op ? c.op->netUse.get() : nullptr;
    if (u == nullptr || u->pool->sr != c.sr || !claim(S, *u, c, m.st)) { S.dead = true; return; }
    S.x.start(c.x);
    S.v->run->start(noteOf(c, false), told(S, c, *u));
}
void block(Mem m, const Ctl& c) {
    St& S = state<St>(m); if (S.dead) return;
    const graph::Use* u = c.op ? c.op->netUse.get() : nullptr;
    if (u == nullptr || (u->pool.get() != S.pool && (!u->knows(S.pool) || u->pool->sr != c.sr))) { S.dead = true; return; } // (before S.v is looked at: its pool may be gone)
    graph::Runtime* r = runOf(S); if (r == nullptr) return;
    S.x.feed(c.x, double(c.n) / c.sr);
    const graph::Context k = told(S, c, *u);
    if (u->pool.get() != S.pool) { // (the patch has other units or other cables now)
        if (S.next != u->pool.get()) { S.next = u->pool.get(); r->leave(*u->pool->prog); }
        else if (r->ready()) {
            graph::Voice* was = S.v;
            if (!claim(S, *u, c, m.st)) { S.dead = true; return; }
            S.v->run->take(*r, k); r = S.v->run.get();
            was->owner = nullptr;
        }
    } else if (S.next) { S.next = nullptr; r->stay(); } // (changed back before it had left)
    else if (S.seat != u->seat) { S.seat = u->seat; r->attach(S.pool->sharedOf(S.track, S.seat)); } // (an operator before it was taken out)
    S.v->used = c.now; S.pool->used.store(c.now, std::memory_order_relaxed);
    if (c.note != S.note || c.played != S.played) { // (a MONO track's next note under the last: a slur. A kept voice's: the same units, struck again)
        const bool slur = c.played == S.played || !c.struck;
        S.note = c.note; S.played = c.played; r->start(noteOf(c, slur), k);
    }
    r->control(k);
    r->setLook(c.look);
    // (a wheel on the operator's X must turn the speaker they all share, not only the note's own units)
    graph::Shared* all = S.pool->sharedOf(S.track, S.seat);
    if (all != nullptr && all->newest == r) for (int i = 0; i < 3; ++i) all->moved[i] = k.knob[i] - u->knob[i];
}
float tick(Mem m, float pm) {
    St& S = state<St>(m); graph::Runtime* r = runOf(S); if (r == nullptr) return 0;
    float L, R; r->tick(pm, L, R);
    if (m.side) *m.side = .5f * (R - L);
    return .5f * (L + R);
}
bool done(Mem m) {
    St& S = state<St>(m); const graph::Runtime* r = runOf(S);
    if (r != nullptr && !r->done()) return false;
    if (r != nullptr && S.v->owner == m.st) S.v->owner = nullptr;
    S.dead = true;
    return true;
}
} // namespace
#define S88_NET_MODEL(name) { name, start, block, tick, false, done },
const Model NET_MODELS[] = { S88_NET_MODEL_NAMES(S88_NET_MODEL) };
#undef S88_NET_MODEL
} // namespace kind
} // namespace s88
