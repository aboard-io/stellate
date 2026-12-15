// BUILT (Built.h; docs/INSTRUMENT.md 11): the modelled instrument as an operator kind. The descriptions checked and
// priced, the library, the pools, and the kind's three functions over a pooled voice.
#define S88_BUILT_LIB_TEXT
#include "Built.h"
#include "BuiltLib.h"
#include "Instrument.h"
#include "Kinds.h"
#include "Model.h"
#include <algorithm>
#include <cmath>
#include <map>
#include <mutex>

namespace s88 {
namespace built {

double estimateNs(const inst::Instrument& I) { return inst::estimateNs(I); }

const Checked& check(const std::string& json) {
    static std::mutex mu;
    static std::map<std::string, Checked> seen;
    const std::lock_guard<std::mutex> lock(mu);
    const auto it = seen.find(json);
    if (it != seen.end()) return it->second;
    if (seen.size() > 64) seen.clear(); // (a user trying script after script: the ones before let go; pools keep theirs)
    Checked c;
    auto I = std::make_shared<inst::Instrument>();
    std::string err;
    if (json.empty()) c.error = "No instrument";
    else if (!inst::Instrument::load(json, *I, &err)) c.error = "The instrument cannot be built: " + err + ".";
    else {
        c.ns = inst::estimateNs(*I);
        c.slots = int(std::ceil(c.ns / 10));
        if (c.slots > maxSlots)
            c.error = "The instrument is too heavy: about " + std::to_string(c.slots) + " slots a voice, and a voice may take " + std::to_string(maxSlots) + ".";
        else c.inst = I;
    }
    return seen.emplace(json, std::move(c)).first->second;
}

int libraryCount() { return int(sizeof(LIB) / sizeof(LIB[0])); }
const char* libraryJson(int i) { return LIB[i < 0 ? 0 : i >= libraryCount() ? libraryCount() - 1 : i]; }
const std::string& descOf(const std::string& own, int wave) {
    static std::vector<std::string> lib;
    static std::once_flag once;
    std::call_once(once, [] { for (int i = 0; i < libraryCount(); ++i) lib.emplace_back(LIB[i]); });
    if (!own.empty()) return own;
    return lib[size_t(wave < 0 ? 0 : wave >= libraryCount() ? libraryCount() - 1 : wave)];
}

// ---------------------------------------------------------------- the pools
Pool::~Pool() { for (Slot& s : slot) delete s.v; }

Slot* Pool::claim(const void* owner, uint64_t now) {
    const int k = n.load(std::memory_order_acquire);
    if (k <= 0) return nullptr;
    // a voice nobody holds, or whose holder has not played it for a while (its note stopped without giving it back:
    // the engine's voice taken for another sound), else the one taken longest ago
    Slot* best = nullptr;
    for (int i = 0; i < k; ++i) {
        Slot& s = slot[i];
        if (s.owner == nullptr || now > s.used + 4096) { best = &s; break; }
        if (best == nullptr || s.taken < best->taken) best = &s;
    }
    best->owner = owner;
    best->gen++;
    best->used = best->taken = now;
    return best;
}

namespace {
// the voices a song may ask of an instrument at once: the engine's voices on each track that plays it (8, and 8 more
// when the track has layers), as many as it has operators of it in one sound
int voicesWanted(const Song& s, const std::string& key) {
    int total = 0;
    for (int t = 0; t < s.nTracks && t < numTracks; ++t) {
        const Track& tr = s.tracks[size_t(t)];
        int most = 0;
        auto count = [&](const Patch& p) {
            int n = 0;
            for (const Op& o : p.ops) if (o.type == OP_BUILT && descOf(o.inst, o.wave) == key) ++n;
            most = std::max(most, n);
        };
        count(tr.patch);
        for (const Patch& p : tr.kit) count(p);
        for (const auto& sd : tr.sounds) { count(sd.patch); for (const Patch& p : sd.kit) count(p); for (const auto& l : sd.layers) count(l.patch); }
        for (const auto& l : tr.layers) count(l.patch);
        total += most * numVoices * (tr.layers.empty() ? 1 : 2);
    }
    return std::min(maxVoices, total);
}
} // namespace

void Registry::provision(Song& s, double sr) {
    std::vector<Pool*> wanted;
    auto each = [&](auto&& fn) {
        for (int t = 0; t < s.nTracks && t < numTracks; ++t) {
            Track& tr = s.tracks[size_t(t)];
            auto patch = [&](Patch& p) { for (Op& o : p.ops) if (o.type == OP_BUILT) fn(o); };
            patch(tr.patch);
            for (Patch& p : tr.kit) patch(p);
            for (auto& sd : tr.sounds) { patch(sd.patch); for (Patch& p : sd.kit) patch(p); for (auto& l : sd.layers) patch(l.patch); }
            for (auto& l : tr.layers) patch(l.patch);
        }
    };
    each([&](Op& o) {
        o.built.reset();
        const std::string& key = descOf(o.inst, o.wave);
        const Checked& c = check(key);
        o.builtSlots = c.slots > 0 ? c.slots : OP_COST[OP_BUILT];
        if (!c.inst) return; // (refused: it plays nothing; design.instrument said why)
        std::shared_ptr<Pool> pool;
        for (auto& p : pools) if (p->sr == sr && p->key == key) { pool = p; break; }
        if (!pool) {
            pool = std::make_shared<Pool>();
            pool->inst = c.inst; pool->key = key; pool->sr = sr; pool->slots = c.slots;
            pools.push_back(pool);
        }
        // grown to what the song asks (each voice made whole before the count says it is there)
        const int want = std::max(1, voicesWanted(s, key));
        for (int i = pool->n.load(std::memory_order_relaxed); i < want; ++i) {
            pool->slot[i].v = new inst::Voice(*pool->inst, sr);
            pool->n.store(i + 1, std::memory_order_release);
        }
        o.built = pool;
        wanted.push_back(pool.get());
    });
    // a pool no song holds (only this list does) and no note has played for two seconds (a note from a song before
    // may still be sounding on it): let go
    const auto now = std::chrono::steady_clock::now();
    for (size_t i = 0; i < pools.size();) {
        Pool& p = *pools[i];
        const uint64_t u = p.used.load(std::memory_order_relaxed);
        if (u != p.seenUsed) { p.seenUsed = u; p.seenAt = now; }
        const bool held = std::find(wanted.begin(), wanted.end(), &p) != wanted.end() || pools[i].use_count() > 1;
        if (held) p.seenAt = now;
        if (!held && now - p.seenAt > std::chrono::seconds(2)) pools.erase(pools.begin() + long(i));
        else ++i;
    }
}

} // namespace built

// ---------------------------------------------------------------- the kind
namespace kind {
namespace {

struct St {
    built::Pool* pool;
    built::Slot* slot;
    uint32_t gen;
    double sr, hz0, ratio, ph;
    float o0, o1, peak, level;
    float ctl[inst::maxControls];
    int nctl, quiet;
    bool held, dead;
};
static_assert(sizeof(St) <= stateBytes, "BUILT's note state fits a kind's state");

// the operator's fields as the instrument's controls, 0..1 (X, Y and Z with what moves them; the rest as set)
// the card's seven knobs: each at its middle (64 of 127, 50 of 100) is the control at the value its description gives
// (the instrument as it was built and tuned), down to the control's low end at 0 and up to its high end at the top
float around(double x, double mid, double value) {
    x = clip(x, 0, 1);
    return float(x <= mid ? value * x / mid : value + (1 - value) * (x - mid) / (1 - mid));
}
void fields(const Ctl& c, const inst::Instrument& I, float* v) {
    const Op& o = *c.op;
    const double raw[inst::maxControls] = { c.pos, c.posY, c.posZ, o.damp / 100, o.snap / 100, o.cons / 100, o.breath / 100 };
    for (size_t k = 0; k < I.controls.size() && k < inst::maxControls; ++k) v[k] = around(raw[k], k < 3 ? 64.0 / 127 : 0.5, I.controls[k].def);
}
inst::Voice* voiceOf(St& S) { return S.slot != nullptr && !S.dead && S.slot->gen == S.gen ? S.slot->v : nullptr; }

void begin(St& S, const Ctl& c, bool fresh) {
    inst::Voice* v = voiceOf(S);
    if (v == nullptr) return;
    if (fresh) v->reset();
    fields(c, v->I, S.ctl);
    S.nctl = int(v->I.controls.size());
    for (int k = 0; k < S.nctl; ++k) v->setControl(size_t(k), S.ctl[k]);
    // the voice is played at its key's own pitch, as the tuning pass played it (a jet near the edge of a register
    // answers a hair's difference with another note); what the engine asks besides, a bend or a tuning, is the rate
    S.hz0 = c.hz < 8 ? 8 : c.hz > 8000 ? 8000 : c.hz;
    const double key = std::round(69 + 12 * std::log2(S.hz0 / 440)), at = 440 * std::pow(2.0, (key - 69) / 12);
    if (std::fabs(1200 * std::log2(S.hz0 / at)) < 20) S.hz0 = at;
    S.ratio = c.hz / S.hz0; S.ph = 0; S.o0 = S.o1 = 0;
    v->noteOn(S.hz0, clip(c.vel, 0, 1));
}

void start(Mem m, const Ctl& c) {
    St& S = state<St>(m);
    S = St {};
    S.sr = c.sr; S.held = true; S.ratio = 1;
    built::Pool* pool = c.op != nullptr ? c.op->built.get() : nullptr;
    if (pool == nullptr || pool->sr != c.sr) { S.dead = true; return; }
    S.pool = pool;
    S.slot = pool->claim(m.st, c.now);
    if (S.slot == nullptr) { S.dead = true; return; }
    S.gen = S.slot->gen;
    begin(S, c, true);
}

void block(Mem m, const Ctl& c) {
    St& S = state<St>(m);
    inst::Voice* v = voiceOf(S);
    if (v == nullptr) return;
    S.slot->used = c.now;
    S.pool->used.store(c.now, std::memory_order_relaxed);
    // the key let go: the exciters stop, the dampers fall (after the description's delay)
    if (S.held && !c.held) v->noteOff();
    S.held = c.held;
    // the fields: a control moved
    float now[inst::maxControls];
    fields(c, v->I, now);
    for (int k = 0; k < S.nctl; ++k) if (std::fabs(now[k] - S.ctl[k]) > 1e-4f) { S.ctl[k] = now[k]; v->setControl(size_t(k), now[k]); }
    // the pitch: bends, glides and vibrato by the voice's own rate (it is run faster or slower and read between its
    // samples); a new note far from the one it was tuned to (a slur on a MONO track) tunes it again
    const double r = c.hz / S.hz0;
    if (r > 1.19 || r < 0.84) { Ctl q = c; q.vel = c.vel; begin(S, q, false); if (!c.held) v->noteOff(); }
    else S.ratio = r;
}

float tick(Mem m, float) {
    St& S = state<St>(m);
    inst::Voice* v = voiceOf(S);
    if (v == nullptr) { S.quiet = 1 << 30; return 0; }
    S.ph += S.ratio;
    while (S.ph >= 1) {
        S.ph -= 1;
        S.o0 = S.o1;
        const double o = v->tick();
        // a nonlinear join pushed past what it can hold (an odd value, a runaway): that voice is silenced and made
        // ready again; the next note plays
        if (!std::isfinite(o) || std::fabs(o) > 64) { v->reset(); S.dead = true; S.quiet = 1 << 30; return 0; }
        S.o1 = float(o);
    }
    float o = S.o0 + (S.o1 - S.o0) * float(S.ph);
    { const float ao = o < 0 ? -o : o; if (ao > 2) { const float x = (ao - 2) * 2; o = (o < 0 ? -1.f : 1.f) * (2 + 0.5f * x / (1 + x)); } }
    // done: the key up and nothing to hear for 50 ms (or a held tail past 30 s)
    const float ao = o < 0 ? -o : o;
    S.quiet = (!S.held && ao < 3e-5f) ? S.quiet + 1 : 0;
    return o;
}

bool done(Mem m) {
    St& S = state<St>(m);
    const bool over = S.dead || voiceOf(S) == nullptr || (!S.held && S.quiet > int(S.sr * 0.05));
    if (over && S.pool != nullptr && S.slot != nullptr) S.pool->release(S.slot, m.st);
    return over;
}
} // namespace

#define S88_BUILT_MODEL(name) { name, start, block, tick, false, done },
const Model BUILT_MODELS[] = { S88_BUILT_MODEL_NAMES(S88_BUILT_MODEL) };
#undef S88_BUILT_MODEL

} // namespace kind
} // namespace s88
