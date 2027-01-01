#include "BeatRows.h"
#include "Warp.h"
#include "Vintage.h"
#include "Model.h"
#include "Piano.h"
#include "RomNeeds.h"
#include "FmVoice.h"
#include "Kinds.h"
#include "Built.h"
#include "Net.h"
#include "Drone.h"
#include "Tabletop.h"
#include "FourthHand.h"
#include "Words.h"
#include "Dests.h"
#include "FilterLib.h"
#include "MicroFrame.h"
#include "Mangles.h"
#include <cstdlib>
#include "Mix.h"
#include "Remix.h"
#include <algorithm>
#include <cctype>
#include <cstdio>
#include <cstring>
#include <functional>
#include <map>
#include <mutex>
#include "Maths.h"

namespace s88 {

bool microtonalIntervals(const std::array<float, 128>& keys) {
    const float ref = keys[69];
    for (float key : keys) {
        const float interval = key - ref;
        if (std::abs(interval - std::round(interval)) > 0.0001f) return true;
    }
    return false;
}

const float RATIOS[20] = { 0.25f, 0.5f, 0.75f, 1, 1.5f, 2, 2.5f, 3, 3.5f, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 16 };

int Sub::variantAt(int pass) const {
    if (type == ST_LIFE) return sel;
    if (vars.size() <= 1 || total <= 0) return 0;
    int k = int(((long(pass) % total) + total) % total);
    for (size_t i = 0; i < vars.size(); ++i) { if (k < vars[i].rep) return int(i); k -= vars[i].rep; }
    return 0;
}

long Sub::visits(int v, long pass) const {
    if (vars.size() <= 1 || total <= 0) return pass;
    long at = 0;
    for (int i = 0; i < v; ++i) at += vars[size_t(i)].rep;
    const long round = pass / total, k = pass % total;
    return round * vars[size_t(v)].rep + std::clamp(k - at, 0L, long(vars[size_t(v)].rep));
}

// mods[i]: the operators modulating operator i; out: the ones you hear; ring: multiplies instead of modulating
// (FEEDBACK LOOP's A reads D's previous sample, since D is computed after it)
const char* dacName(int dac) { return dac == DAC_LADDER ? "LADDER" : dac == DAC_8BIT ? "8-BIT" : "CLEAN"; }
int dacFrom(const Json& j, int def) {
    if (j.isString()) { const std::string v = j.str(""); return v == "LADDER" ? DAC_LADDER : v == "CLEAN" ? DAC_CLEAN : v == "8-BIT" ? DAC_8BIT : def; }
    if (j.isNumber()) return std::clamp(int(j.integer(def)), 0, 2);
    return def;
}

const Algo ALGOS[numAlgos] = {
    { "STACK",             { {}, { 0 }, { 1 }, { 2 } },    { 0, 1, 1, 1 }, { false, false, false, true }, {} },
    { "TWO INTO TWO",      { {}, {}, { 0, 1 }, { 2 } },    { 0, 0, 2, 1 }, { false, false, false, true }, {} },
    { "TWO PAIRS",         { {}, { 0 }, {}, { 2 } },       { 0, 1, 0, 1 }, { false, true, false, true }, {} },
    { "THREE AND ONE",     { {}, { 0 }, { 1 }, {} },       { 0, 1, 1, 0 }, { false, false, true, true }, {} },
    { "ONE TO THREE",      { {}, { 0 }, { 0 }, { 0 } },    { 0, 1, 1, 1 }, { false, true, true, true }, {} },
    { "PAIR AND TWO",      { {}, { 0 }, {}, {} },          { 0, 1, 0, 0 }, { false, true, true, true }, {} },
    { "Y",                 { {}, { 0 }, {}, { 1, 2 } },    { 0, 1, 0, 2 }, { false, false, false, true }, {} },
    { "RING",              { {}, { 0 }, {}, { 2 } },       { 0, 1, 0, 1 }, { false, true, false, true }, { false, true, false, true } },
    { "FEEDBACK LOOP",     { { 3 }, { 0 }, { 1 }, { 2 } }, { 1, 1, 1, 1 }, { false, false, false, true }, {} },
    { "THREE TO ONE",      { {}, {}, {}, { 0, 1, 2 } },    { 0, 0, 0, 3 }, { false, false, false, true }, {} },
    { "CHAIN AND CARRIER", { {}, { 0 }, { 1 }, {} },       { 0, 1, 1, 0 }, { false, false, true, true }, {} },
    { "LAYER",             { {}, {}, {}, {} },             { 0, 0, 0, 0 }, { true, true, true, true }, {} },
};
Algo algoOf(const Patch& p) {
    Algo a = ALGOS[std::clamp(p.algo, 0, numAlgos - 1)];
    for (int k = 0; k < 4; ++k) if (p.ops[size_t(k)].type == OP_VOICE) a.out[k] = true;
    return a;
}


const double SYNC_BEATS[13] = { 0, 16, 8, 4, 2, 1, 0.5, 0.25, 0.125, 2.0 / 3, 1.0 / 3, 1.0 / 6, 0.75 };
// an LFO's divisions (section 31), short to long, then whole bars: FREE, 1/32, 1/16 T, 1/16, 1/16 DOT, 1/8 T, 1/8, 1/8 DOT,
// 1/4 T, 1/4, 1/4 DOT, 1/2 T, 1/2, 1/2 DOT, 1 BAR, 2 BARS, 3 BARS, 4 BARS, 8 BARS, 16 BARS, 32 BARS (in beats)
const double LFO_DIV_BEATS[numLfoDivs] = { 0, 0.125, 1.0 / 6, 0.25, 0.375, 1.0 / 3, 0.5, 0.75, 2.0 / 3, 1, 1.5, 4.0 / 3, 2, 3,
                                           4, 8, 12, 16, 32, 64, 128 };
int lfoDivOfSync(int sync) { // SYNC_BEATS' order (FREE, 4 BARS, 2 BARS, 1 BAR, 1/2, 1/4, 1/8, 1/16, 1/32, 1/4 T, 1/8 T, 1/16 T, 1/8 DOT)
    static const int map[13] = { 0, 17, 15, 14, 12, 9, 6, 3, 1, 8, 5, 2, 7 };
    return map[std::clamp(sync, 0, 12)];
}
const double DIV_STEPS[5] = { 2, 1, 0.5, 4.0 / 3, 2.0 / 3 };
const double ECHO_BEATS[6] = { 0.25, 0.5, 0.75, 1, 1.5, 2 };
const char* const INSERT_NAMES[INS_COUNT] = {
    "OFF", "LAUGH TRACK", "USER", "EXT HW", "WEATHER", "ADVANCE NOTICE",
#define LAB(id,name,n,price,matrix,block) #id,
#include "LabRegistry.inc"
#undef LAB
    "LOOPLAB",
};
// A native block may take a one-digit mode suffix. Only Verblab and
// Fuzzlab are available as native blocks among the labs.
int mc::nativeType(const std::string& name, int* mode) {
    const size_t c = name.find(':');
    const std::string base = name.substr(0, c);
    int m = 0;
    if (c != std::string::npos) {
        const std::string tail = name.substr(c + 1);
        if (tail.size() != 1 || tail[0] < '0' || tail[0] > '9') return -1;
        m = tail[0] - '0';
    }
    if (mode) *mode = m;
    for (int t = INS_OFF + 1; t < INS_COUNT; ++t) {
        if (base != INSERT_NAMES[t] || t == INS_USER || t == INS_LOOPLAB) continue;
        if (isLab(t) && t != INS_VERBLAB && t != INS_FUZZLAB) continue;
        return t;
    }
    return -1;
}
int mc::nativeCost(const std::string& name) { int m = 0; const int t = nativeType(name, &m); return t < 0 ? -1 : INS_COST[t]; }
// ---- what an effect costs (docs/STELLATE88.md 22.8), in cycles a sample. Each program's price is three
// times what the engine measures it takes, in ns a stereo sample on one core of an M-series Mac (tests/s88fxchain.cpp
// prints both), to the nearest 4: the work in proportion. (23 December 2026: timed again
// by tests/s88fxcost.mjs, 4 cycles to a hundredth of a per cent of a core; what cost a quarter more than its price has the price it costs. The
// rest keep theirs: an insert may idle in the test and work in a song.)
const int INS_COST[INS_COUNT] = {
    0, // OFF
    160, // LAUGH TRACK
    0, // USER
    0, // EXT HW
    224, // WEATHER
    300, // ADVANCE NOTICE

#define LAB(id,name,n,price,matrix,block) price,
#include "LabRegistry.inc"
#undef LAB
    1200, // LOOPLAB
};
const double ECHO_SYNC_BEATS[numEchoSync] = { 0.25, 1.0 / 3, 0.5, 0.75, 2.0 / 3, 1, 1.5, 2, 4 };
const double RATE_SYNC_BEATS[numRateSync] = { 16, 8, 4, 2, 1, 0.5, 0.25, 0.125 };
const char* const SMOOTH_NAMES[numSmooth] = { "JUMP", "STEP", "1/4", "1 BAR", "2 BARS", "4 BARS", "1/2", "8 BARS" };
const double SMOOTH_STEPS[numSmooth] = { 0, -1, 4, 16, 32, 64, 8, 128 };
const double STUTTER_STEPS[numStutterLen] = { 4, 2, 1, 0.5, 4 };
const char* const OP_TYPE_NAMES[OP_TYPE_COUNT] = { "OFF", "OSC", "FM", "TABLE", "PD", "PLUCK", "SAMPLE", "VOICE", "DRUM", "MANGLE",
                                                   "PHYS", "ADD", "SPECTRA", "VECTOR", "SPLICE", "SHAPER", "FORMANT", "CHAOS", "FM6", "FM4", "PIANO",

                                                   "WIND", "BRASS", "BUILT", "GUITAR", "STRUCK", "NET", "WILD", "HAND" }; // (WIND: Reed.cpp; BRASS: Brass.cpp; BUILT: BuiltKind.cpp; GUITAR: Guitar.cpp)
// slots per sounding operator (per unison voice, per singer): section 22 has the reasoning
// (MANGLE: reserved index, silent)
// (2026-12-09, made honest by measuring: a DRUM, 2 before, takes about 90 ns a sample, as a VOICE does: 6)
const int OP_COST[OP_TYPE_COUNT] = { 0, 1, 1, 3, 1, 2, 2, 6, 6, 0,
                                     4, 6, 12, 4, 3, 2, 6, 2, 4, 3, 6, // (the kinds of section 57, as Kinds.cpp prices them: s88kinds holds the two equal)
                                     3, 3, 8, 4, 4, 8, 6, 6 }; // (WIND: Reed.cpp; BRASS: Brass.cpp; BUILT: the least an instrument costs, its own estimate below; GUITAR: Guitar.cpp, docs/GUITAR.md 6)
// section 31: an OSC's SUPERSAW is seven saws (3 slots), its ADDITIVE sixteen sines (2); a noise kind one voice whatever
// the unison (its own generator, one slot); the rest of the library a table read, as an OSC
int opCost(const Op& o) {
    if (o.type <= OP_OFF || o.type >= OP_TYPE_COUNT) return 0;
    if (o.type == OP_OSC) return o.wave == W_SUPERSAW ? 3 : o.wave == W_ADDITIVE ? 2 : 1;
    if (o.type == OP_TABLE && genOf(o.table) != GEN_NONE) return o.morph.on || o.drive > 0 ? 2 : 1; // (docs/CUBE.md: worked out, not read; moving (a morph, a path), two shapes at once)
    if (o.type == OP_BUILT) return std::max(OP_COST[OP_BUILT], o.builtSlots); // (Built.h: the instrument's own estimate, set when the song is read)
    if (o.type == OP_NET) return o.netSlots > 0 ? o.netSlots : OP_COST[OP_NET]; // (Graph.h: the sum of its units')
    return OP_COST[o.type];
}
int unisonOf(const Op& o) {
    if (o.type == OP_VOICE || o.type == OP_PLUCK || o.type == OP_DRUM || (o.type == OP_OSC && isNoiseWave(o.wave))) return 1;
    if (o.type >= OP_PHYS && !kind::takesUnison(o.type, o.wave)) return 1;
    const int n = std::clamp(o.unison, 1, 8);
    return o.chorus > 0 && n < 2 ? 2 : n;
}
int patchCost(const Patch& p) {
    int c = 0;
    for (const auto& o : p.ops) {
        if (o.type <= OP_OFF || o.type >= OP_TYPE_COUNT) continue;
        const int n = o.type == OP_VOICE ? std::clamp(o.choir, 1, 4) : unisonOf(o);
        c += opCost(o) * n;
        if (o.sync || o.ring) c += 1; // (section 24: a synced or ringed operator reads another's phase sample by sample, off the SIMD lanes)
    }
    if (p.drv.on) c += 1; // (section 24: a driven voice ticks on its own, a voice at a time)
    c += chipCost(p.chip); // (section 63: so does a voice with a chip)
    return c > 0 ? c + voiceCost(p) : 0;
}
// the voice's own parts after its operators (section 22.10, measured 2026-12-09 by s88measure's section 4, a slot about
// 10 ns a sample): the filter (LOW, BAND, HIGH, NOTCH 1; ACID, a ladder run four times over, 6; the library's types their
// own, FilterLib.h's FILTER_INFO, section 50), the drive, and the DAC's grit, each a slot: fewer bits, a lower rate,
// crush, age. A bare voice (its envelopes, its control) stays free.
int voiceCost(const Patch& p) {
    int c = isd::filterInfo(p.filter).cost + isd::filterInfo(p.filter2).cost;
    if (p.drive > 0) c += 1;
    if (p.bits < 16) c += 1;
    if (p.rate > 0) c += 1;
    if (p.crush > 0) c += 1;
    if (p.age > 0) c += 1;
    return c;
}


// ------------------------------------------------------------------ the operators' MANGLE chains: layers
void readLayers(Track& tr, const Json& tj, int key, const std::string& scale) { // (tr.oct is read first)
    auto one = [&](Patch& P, const Json& pj, std::vector<OpLayer>& out) {
        out.clear();
        if (P.source == PatchVoice::Source::Direct) return;
        // an operator that sounds and carries a chain of its own plays the chain's notes as a layer; not on drums
        for (int k = 0; k < numOps && tr.mode != MODE_DRUMS; ++k) {
            const int t = P.ops[size_t(k)].type;
            const Json& mj = pj["ops"][size_t(k)]["mangles"];
            if (t == OP_OFF || !mj.isArray() || mj.size() == 0 || int(out.size()) >= maxLayers) continue;
            OpLayer L;
            L.op = k; L.type = t;
            for (const auto& m1 : mj.items()) {
                if (int(L.mangles.size()) >= maxOpMangles) break;
                MangleDef m;
                if (mangleFromJson(m1, key, scale, m, tr.oct.get())) L.mangles.push_back(std::move(m));
            }
            for (const auto& m : L.mangles) L.follows = L.follows || (m.on && (m.type == MG_FOLLOW || m.type == MG_PROGRESSION || m.type == MG_THEME));
            out.push_back(std::move(L));
        }
        if (out.empty()) return;
        // (out of the algorithm: no operator syncs to or rings from a lifted one, section 24's tricks included)
        for (const auto& L : out) for (auto& o : P.ops) { if (o.sync == L.op + 1) o.sync = 0; if (o.ring == L.op + 1) o.ring = 0; }
        for (const auto& L : out) P.ops[size_t(L.op)].type = OP_OFF; // (the rest of it stays: the layer's patch takes it from here)
        P.cost = patchCost(P);
    };
    one(tr.patch, tj["patch"], tr.layers);
    size_t g = 0;
    for (const auto& pj : tj["sounds"].items()) {
        if (!pj.isObject() || g >= tr.sounds.size()) continue;
        Track::Sound& pr = tr.sounds[g++];
        if (pj["patch"].isObject()) one(pr.patch, pj["patch"], pr.layers);
        else { pr.patch = tr.patch; pr.layers = tr.layers; } // (a sound without its own patch: the track's, as read)
    }
    refreshLayers(tr);
}

void refreshLayers(Track& tr) {
    for (int g = 0; g <= int(tr.sounds.size()); ++g) {
        std::vector<OpLayer>& Ls = tr.layersOf(g);
        if (Ls.empty()) continue;
        const Patch& P = tr.sound(g);
        for (OpLayer& L : Ls) {
            // The lifted operator is OFF in P. Only its layer was provisioned.
            auto& op = L.patch.ops[size_t(L.op)];
            auto pool = std::move(op.built);
            const int mask = op.builtVoxMask;
            L.patch = P; // (the same strings each time: no allocation once built)
            for (int k = 0; k < numOps; ++k) L.patch.ops[size_t(k)].type = k == L.op ? L.type : OP_OFF;
            if (pool) {
                op.built = std::move(pool);
                op.builtVoxMask = mask;
            }
            op.sync = op.ring = 0; // (alone: nothing to sync to or ring from)
            L.patch.algo = ALGO_LAYER; // lifted out of the algorithm: a carrier, alone
            L.patch.cost = patchCost(L.patch);
        }
    }
}

bool trackSings(const Track& tr, int snd) {
    for (const auto& o : tr.sound(snd).ops) if (o.type == OP_VOICE) return true;
    for (const auto& L : tr.layersOf(snd)) if (L.type == OP_VOICE) return true;
    return false;
}

// ------------------------------------------------------------------ song from JSON
namespace {
float num(const Json& j, const char* k, float d) { return float(j[k].num(d)); }
float depthFrom(const Json& j) { return j["depth"].isNumber() ? clampf(num(j, "depth", 0), 0, 100) : -1.f; } // (Stage.h; missing: not on the stage)
float heightFrom(const Json& j) { return clampf(num(j, "height", 0), -100, 100); }
SpaceLfo spaceLfoFrom(const Json& j) {
    SpaceLfo l;
    if (!j.isObject()) return l;
    if (j["shape"].isString()) {
        const std::string s = j["shape"].str();
        static const char* const NAMES[7] = { "OFF", "ORBIT", "FIG8", "HELIX", "PENDULUM", "BOUNCE", "DRIFT" };
        for (int i = 0; i < 7; ++i) if (s == NAMES[i]) { l.shape = i; break; }
    } else l.shape = std::clamp(int(j["shape"].integer(0)), 0, 6);
    l.rate = clampf(num(j, "rate", l.rate), 0, 100);
    l.sync = j["sync"].integer(l.sync) != 0 ? 1 : 0;
    l.size = clampf(num(j, "size", l.size), 0, 100);
    l.tilt = clampf(num(j, "tilt", l.tilt), -90, 90);
    l.phase = clampf(num(j, "phase", l.phase), 0, 360);
    return l;
}
int inum(const Json& j, const char* k, int d) { return j[k].integer(d); }
static std::shared_ptr<PluginSlotSpec> parsePluginSpec(const Json& ext, bool defaultBypass) {
    auto spec = std::make_shared<PluginSlotSpec>();
    auto& p = *spec;
    p.slot = inum(ext, "slot", 0);
    p.uid = ext["uid"].str();
    for (const auto& kv : ext["params"].members()) {
        char* end = nullptr;
        const unsigned long id = std::strtoul(kv.first.c_str(), &end, 10);
        if (!kv.first.empty() && !*end && id <= UINT32_MAX && kv.second.isNumber())
            p.params.emplace_back(uint32_t(id), clampf(float(kv.second.num()), 0.f, 1.f));
    }
    p.pluginId = ext["pluginId"].str();
    p.name = ext["name"].str();
    p.vendor = ext["vendor"].str();
    p.bundlePath = ext["bundlePath"].str();
    p.fileOrIdentifier = ext["fileOrIdentifier"].str();
    p.uniqueId = inum(ext, "uniqueId", 0);
    p.deprecatedUid = inum(ext, "deprecatedUid", 0);
    p.format = pluginFormatFrom(ext["format"].str());
    p.isInstrument = inum(ext, "isInstrument", 0) != 0;
    p.bypass = defaultBypass || inum(ext, "bypass", 0) != 0;
    p.reportedLatencySamples = std::clamp(inum(ext, "latencySamples", 0), 0, PDC_CAP - 1);
    p.stateRef = ext["stateRef"].str();
    p.untrustedState = inum(ext, "untrustedState", 0) != 0;
    p.frozenMediaId = inum(ext, "frozenMediaId", 0);
    p.frozenName = ext["frozenName"].str();
    p.frozenHash = ext["frozenHash"].str();
    p.preferFreeze = inum(ext, "preferFreeze", 0) != 0;
    for (int i = 0; i < kMaxPluginMacros; ++i) {
        p.macros[i] = clampf(float(ext["macros"][i].num(.5)), 0.f, 1.f);
        p.macroNames[i] = ext["macroNames"][i].str();
        const auto& mm = ext["macroMap"][i];
        if (mm.isObject()) {
            p.macroMap[i].paramId = uint32_t(std::clamp(mm["paramId"].num(), 0., double(UINT32_MAX)));
            p.macroMap[i].name = mm["name"].str();
            p.macroMap[i].lo = clampf(float(mm["lo"].num(0.0)), 0.f, 1.f);
            p.macroMap[i].hi = clampf(float(mm["hi"].num(1.0)), 0.f, 1.f);
            p.macroMap[i].bound = true;
        }
    }
    for (int i = 0; i <= int(PluginState::Missing); ++i)
        if (ext["state"].str() == pluginStateName(PluginState(i))) p.state = PluginState(i);
    return spec;
}

// an insert slot (a track's, a group's, a pad's): its type by name, four parameters, the gate's steps, its mix, and the
// key a COMPRESSOR or NOISE GATE listens to (section 35)
void insertSlotFrom(const Json& ins, InsertSlot& is) {
    is = InsertSlot {};
    is.cell = inum(ins,"cell",-1);
    auto& send=is.send;
    send.mode=float(std::clamp(inum(ins,"send",0),0,3));
    send.threshold=clampf(num(ins,"threshold",-24),-60,0);
    send.hears=inum(ins,"hears",0)!=0;
    send.length=std::clamp(inum(ins,"length",16),1,16);
    send.pattern=inum(ins,"pattern",4369);
    for (const auto& step:ins["sendSteps"].items()) {
        if (send.count==16) break;
        send.steps[send.count++]=std::clamp(step.integer(0),0,3);
    }
    is.type = insertTypeIndex(ins["type"].str("OFF"));
    for (int q = 0; q < std::max(16, insertKnobs(is.type)); ++q) is.p[q] = clampf(float(ins["p"][size_t(q)].num(insertUnset(is.type, q))), -1000, 1000); // (P5..P16: a USER insert's)
    if(isLab(is.type)) {
        is.labRecall=ins["labRecall"].integer(0);
        for(int j=0;j<4;j++) is.labClock[j]=ins["labClock"][size_t(j)].integer(0);
        is.labReturn=ins["labReturn"].integer(0)!=0;
    }
    is.mix = clampf(num(ins, "mix", 100), 0, 100);
    is.gain = clampf(num(ins, "gain", 0), -40, 40); // (spec 74: a library insert preset's trim)
    is.sync = std::clamp(inum(ins, "sync", -1), -1, 1);
    is.div = std::clamp(inum(ins, "div", 4), 0, numRateSync - 1);
    is.mode = std::clamp(inum(ins, "mode", 0), 0, insertModes(is.type));
    if (is.type == INS_BEATLAB && ins["rows"].isArray()) {
        auto rows = std::make_shared<rhythm::Rows>();
        for (int l = 0; l < rhythm::LANES; ++l) rhythm::readRow(ins["rows"][size_t(l)].str(), l, rows->at[size_t(l)]);
        rows->arrange(ins["rows"][7].str());
        is.beatRows=std::move(rows);
    }
    is.on = inum(ins, "on", 1) ? 1 : 0;
    is.key = std::clamp(inum(ins, "key", -1), -1, numTracks - 1);
    is.keyPad = std::clamp(inum(ins, "keyPad", -1), -1, maxPads - 1);
    is.keyHp = clampf(num(ins, "keyHp", 0), 0, 127);
    is.prog = std::clamp(inum(ins, "prog", -1), -1, 255);
    if (is.type == INS_USER && ins["net"].isString()) is.net = std::make_shared<const std::string>(ins["net"].str());
    if (is.type == INS_USER && ins["drone"].isString()) is.drone = drone::read(ins["drone"].str());
    if (is.type == INS_USER && ins["tabletop"].isString()) is.tabletop = tabletop::read(ins["tabletop"].str());
    if (is.type == INS_USER && ins["fourth"].isString()) is.fourth = fourth::read(ins["fourth"].str());
    if (is.type == INS_VERBLAB) is.ir = ins["ir"].str("").substr(0, 64);
    const auto& ext = ins["ext"];
    if (is.type == INS_EXT_HW && ext.isObject()) {
        is.ext = parsePluginSpec(ext, !is.on);
    }
    is.extHwSend = inum(ins, "extHwSend", -1);
    is.extHwRet = inum(ins, "extHwRet", -1);
    is.extHwLat = std::clamp(inum(ins, "extHwLat", 0), 0, PDC_CAP - 1);
}
// Compile once on import. A malformed graph never reaches the render loop.
void gridFrom(const Json& strip,InsertRow& row) {
    if (row.size()>15) return;
    int cells[15], degree[15]{};
    std::fill_n(cells,15,-1);
    int count=0;
    for (int k=0;k<row.size();++k) {
        auto& slot=row[k];
        if (slot.type==INS_OFF) continue;
        int& c=slot.cell;
        if (c<0) c=count%10<5 ? count : count+4-2*(count%5);
        if (c>=15 || cells[c]>=0) return;
        cells[c]=k;
        ++count;
    }
    if (!count) return;
    if (!strip["joins"].isArray()) {
        int last=-1;
        for (int k=0;k<row.size();++k) if (row[k].type!=INS_OFF) {
            if (last>=0) {
                LabJoin j{};
                j.from=last; j.to=k;
                row.joins.push_back(std::move(j));
            }
            last=k;
        }
        return;
    }
    constexpr const char* names[]={"all","lows","highs","loud","quiet","removed","listens"};
    bool seen[16][16]{};
    std::vector<LabJoin> joins;
    for (const auto& x:strip["joins"].items()) {
        int a=inum(x,"from",-2), b=inum(x,"to",-2);
        // -1 is the strip input, or its direct path when both ends are -1.
        if (a< -1 || a>=15 || b< -1 || b>=15 || seen[a+1][b+1]) return;
        if (b>=0 && cells[b]<0) return;
        if (a>=0 && (b<0 || cells[a]<0 || a==b ||
            std::abs(a/5-b/5)>1 || std::abs(a%5-b%5)>1)) return;
        seen[a+1][b+1]=seen[b+1][a+1]=true;
        const auto kind=x["kind"].str();
        int i=0;
        while (i<7 && names[i]!=kind) ++i;
        if (i==7 || (a<0 && i>4) || (b<0 && i)) return;
        LabJoin j{};
        j.from=a<0 ? -1 : cells[a]; j.to=b<0 ? -1 : cells[b]; j.kind=JoinKind(i);
        j.level=clampf(num(x,"level",100),0,100);
        j.split=clampf(num(x,"split",50),0,100);
        j.rate=clampf(num(x,"rate",1),0,20);
        j.levelDepth=clampf(num(x,"levelDepth",0),-100,100);
        j.splitDepth=clampf(num(x,"splitDepth",0),-100,100);
        auto lane=[](const Json& steps,std::vector<float>& out) {
            for (const auto& v:steps.items()) {
                if (out.size()==16) break;
                out.push_back(clampf(float(v.num(0)),0,100));
            }
        };
        lane(x["levels"],j.levels);
        lane(x["splits"],j.splits);
        joins.push_back(std::move(j));
        if (a>=0) ++degree[cells[b]];
    }
    std::vector<int> order;
    while (int(order.size())<count) {
        int k=0;
        while (k<row.size() && (degree[k] || row[k].type==INS_OFF)) ++k;
        if (k==row.size()) return;
        order.push_back(k);
        degree[k]=-1;
        for (auto& j:joins) if (j.from==k) --degree[j.to];
    }
    bool serial=int(joins.size())==count-1;
    int prev=-1;
    for (int k:order) {
        if (prev>=0) serial=serial && prev<k && std::any_of(joins.begin(),joins.end(),
            [&](const LabJoin& j) {
                return j.from==prev && j.to==k && j.kind==JoinKind::All &&
                    j.level==100 && j.levels.empty() && j.levelDepth==0;
            });
        prev=k;
    }
    row.joins=std::move(joins);
    if (!serial) {
        row.order=std::move(order);
        row.shape=2;
        for (auto k:row.order) row.shape=row.shape*31+k;
        for (auto& j:row.joins) row.shape=row.shape*4099+((j.from+1)*16+j.to+1)*8+int(j.kind);
    }
}
// a strip EQ (14.1): missing, flat
void eqFrom(const Json& e, EqSettings& q) {
    if (!e.isObject()) return;
    q.on = inum(e, "on", 1) ? 1 : 0;
    q.low = clampf(num(e, "low", 64), 0, 127); q.lowF = clampf(num(e, "lowF", q.lowF), 0, 127);
    q.mid = clampf(num(e, "mid", 64), 0, 127); q.midF = clampf(num(e, "midF", q.midF), 0, 127);
    q.midQ = clampf(num(e, "midQ", q.midQ), 0, 127);
    q.high = clampf(num(e, "high", 64), 0, 127); q.highF = clampf(num(e, "highF", q.highF), 0, 127);
    q.cut = clampf(num(e, "cut", 0), 0, 127); // (LOW CUT; missing: off)
    q.mid2 = clampf(num(e, "mid2", 64), 0, 127); q.mid2F = clampf(num(e, "mid2F", q.mid2F), 0, 127); q.mid2Q = clampf(num(e, "mid2Q", q.mid2Q), 0, 127);
    q.top = clampf(num(e, "top", 0), 0, 127); // (HIGH CUT; missing: off)
}
// a kit pad's strip (section 35; missing: pass-through)
void padStripFrom(const Json& j, PadStrip& s) {
    s = PadStrip {};
    if (!j.isObject()) return;
    s.level = clampf(num(j, "level", 100), 0, 127);
    s.pan = clampf(num(j, "pan", 0), -100, 100);
    s.depth = depthFrom(j);
    s.height = heightFrom(j);
    s.spaceLfo = spaceLfoFrom(j["spaceLfo"]);
    for (int k = 0; k < numBuses; ++k) { s.sends[k] = clampf(float(j["sends"][size_t(k)].num(0)), 0, 100); if (j["sendPre"][size_t(k)].integer(0)) s.sendPre |= 1 << k; }
    if (j["inserts"].isArray()) { for (const Json& ij : j["inserts"].items()) if (ij.isObject()) insertSlotFrom(ij, s.inserts.add()); }
    gridFrom(j, s.inserts);
    eqFrom(j["eq"], s.eq);
}

// the envelope's MSEG (section 64): "pts" [[ms, level 0..100, curve -100..100], ...], "sus", "ls", "le" (point indexes,
// -1 none), "loop" (NONE REPEAT ALTERNATE HOLD, or 0..3), "inv". No points: none (the ADSR)
Mseg msegFrom(const Json& j) {
    Mseg m;
    if (!j["pts"].isArray()) return m;
    for (const Json& p : j["pts"].items()) {
        if (m.n >= msegMax || !p.isArray()) continue;
        const size_t i = size_t(m.n++);
        m.t[i] = clampf(float(p[size_t(0)].num(100)), 0, 30000);
        m.l[i] = clampf(float(p[size_t(1)].num(0)), 0, 100) / 100;
        m.c[i] = clampf(float(p[size_t(2)].num(0)), -100, 100) / 100;
    }
    if (m.n == 0) return m;
    m.sus = std::clamp(inum(j, "sus", -1), -1, m.n - 1);
    m.ls = std::clamp(inum(j, "ls", -1), -1, m.n - 1);
    m.le = std::clamp(inum(j, "le", -1), -1, m.n - 1);
    const Json& lp = j["loop"];
    static const char* const NAMES[ML_COUNT] = { "NONE", "REPEAT", "ALTERNATE", "HOLD" };
    if (lp.isString()) { for (int k = 0; k < ML_COUNT; ++k) if (lp.str() == NAMES[k]) m.loop = k; }
    else m.loop = std::clamp(int(lp.integer(0)), 0, ML_COUNT - 1);
    if ((m.loop == ML_REPEAT || m.loop == ML_ALTERNATE) && !(m.ls >= 0 && m.le > m.ls)) m.loop = ML_NONE; // (a loop needs two points)
    m.inv = inum(j, "inv", 0) ? 1 : 0;
    return m;
}

Env envFrom(const Json& j, Env d) {
    if (!j.isObject()) return d;
    Env e { num(j, "a", d.a), num(j, "d", d.d), num(j, "s", d.s), num(j, "r", d.r) };
    e.over = inum(j, "over", 0) != 0;
    e.ring = inum(j, "ring", 0) != 0;
    e.m = msegFrom(j);
    return e;
}

int opType(const Json& j) {
    const std::string t = j.str("OFF");
    for (int i = 0; i < OP_TYPE_COUNT; ++i) if (t == OP_TYPE_NAMES[i]) return i == OP_MANGLE ? OP_OFF : i;
    return OP_OFF;
}

Op::Morph morphFrom(const Json& j) {
    Op::Morph m;
    if (!j.isObject()) return m;
    const float maxF = float(WaveSet::maxFrames - 1);
    auto point = [&](const Json& p, float& x, float& y, float& z) { // 0..127 on each axis, as pos, posY and posZ
        x = clampf(num(p, "x", 0), 0, 127); y = clampf(num(p, "y", 0), 0, 127); z = clampf(num(p, "z", 0), 0, 127);
    };
    m.on = inum(j, "on", 0) ? 1 : 0;
    if (j["from"].isObject()) { m.from = -1; point(j["from"], m.fx, m.fy, m.fz); }
    else m.from = clampf(num(j, "from", 0), 0, maxF);
    m.loop = std::clamp(inum(j, "loop", 0), 0, 3);
    if (m.loop == 3) m.loop = 1; // HOLD LAST (once, then its last stage over and over) is LOOP now
    for (const auto& st : j["stages"].items()) {
        if (m.n >= int(m.st.size()) || !st.isObject()) continue;
        Op::Stage& g = m.st[size_t(m.n++)];
        if (!st["to"].isNumber() && (st["x"].isNumber() || st["y"].isNumber() || st["z"].isNumber())) { g.to = -1; point(st, g.x, g.y, g.z); }
        else g.to = clampf(num(st, "to", 0), 0, maxF);
        g.time = clampf(num(st, "time", 400), 0, 60000);
        g.sync = std::clamp(inum(st, "sync", 0), 0, 12);
    }
    // MORPH as an envelope (roadmap 14.8): mode "ENV", env {a, d, s, r}, depth, axis "X" "Y" "Z" (or 0..2)
    m.mode = j["mode"].str("") == "ENV" ? MORPH_ENV : MORPH_AUTO;
    if (j["env"].isObject()) {
        const Json& e = j["env"];
        m.env.a = clampf(num(e, "a", m.env.a), 0, 10000); m.env.d = clampf(num(e, "d", m.env.d), 1, 10000);
        m.env.s = clampf(num(e, "s", m.env.s), 0, 100); m.env.r = clampf(num(e, "r", m.env.r), 1, 10000);
    }
    m.depth = clampf(num(j, "depth", 100), -100, 100);
    const Json& ax = j["axis"];
    m.axis = ax.isNumber() ? std::clamp(ax.integer(2), 0, 2) : ax.str("Z") == "X" ? 0 : ax.str("Z") == "Y" ? 1 : 2;
    return m;
}

// ADD RESYNTH's kept analysis (57.8): { hop, g, n, r: [16], a: [[16] a frame] }; null when there is none or no frame
std::shared_ptr<const Resynth> resynthFrom(const Json& j) {
    if (!j.isObject() || !j["a"].isArray() || j["a"].size() == 0) return nullptr;
    auto r = std::make_shared<Resynth>();
    r->hop = clampf(float(j["hop"].num(32)), 1, 10000);
    r->gain = clampf(float(j["g"].num(1)), 0, 10);
    r->noise = clampf(float(j["n"].num(0)), 0, 100);
    for (size_t h = 0; h < size_t(numPartials); ++h) r->ratio[h] = clampf(float(j["r"][h].num(double(h + 1))), 0, 32);
    r->frames = int(std::min(j["a"].size(), size_t(rsMaxFrames)));
    for (size_t f = 0; f < size_t(r->frames); ++f)
        for (size_t h = 0; h < size_t(numPartials); ++h) r->amp[f][h] = clampf(float(j["a"][f][h].num(0)), 0, 100);
    return r;
}

// A knob of a patch that a rod turns (Model.h, netTurn): the patch at each place of the knob's way. moves: [[where in the patch, [its value at each
// place]], ...], as ui/os/core/hosts.js writes them. Kept, since a song is read again at every edit
std::shared_ptr<const std::vector<std::shared_ptr<const std::string>>> turnedNets(const std::string& net, const Json& moves) {
    using List = std::vector<std::shared_ptr<const std::string>>;
    static std::mutex mu; static std::vector<std::pair<std::string, std::shared_ptr<const List>>> kept;
    const size_t many = std::min<size_t>(64, moves[0][1].size());
    if (many < 2) return nullptr;
    const std::string key = net + moves.dump();
    const std::lock_guard<std::mutex> lock(mu);
    for (const auto& q : kept) if (q.first == key) return q.second;
    bool ok = false; Json j = Json::parse(net, &ok); if (!ok) return nullptr;
    auto l = std::make_shared<List>();
    for (size_t k = 0; k < many; ++k) {
        for (const Json& m : moves.items()) {
            Json* at = &j;
            for (const Json& step : m[0].items()) {
                if (step.isString()) at = at->isObject() ? at->find(step.str()) : nullptr;
                else { const int i = step.integer(-1); at = at->isArray() && i >= 0 && size_t(i) < at->size() ? &at->at(size_t(i)) : nullptr; }
                if (!at) return nullptr;
            }
            *at = m[1][k];
        }
        l->push_back(std::make_shared<const std::string>(j.dump()));
    }
    if (kept.size() >= 16) kept.erase(kept.begin());
    kept.emplace_back(key, l);
    return l;
}

std::string builtDescription(const Json& inst);

Op opFrom(const Json& j, const std::string& patchName = {}) {
    Op o;
    if (!j.isObject()) return o;
    const int type = opType(j["type"]);
    const int wave = inum(j, "wave", type == OP_WIND ? 2 : 0); // (WIND: a tenor unless said)
    applyTypeDefaults(o, type);
    const int waves = type == OP_OSC ? W_COUNT : type == OP_PD ? PD_COUNT : type == OP_PLUCK ? PL_COUNT : type == OP_DRUM ? DR_COUNT : kind::defOf(type) != nullptr ? kind::defOf(type)->nModels : 1;
    o.wave = type == OP_OSC ? oscWave(wave) : std::clamp(wave, 0, waves - 1);
    // The fitter plays the raw operator. Keep the same construction when
    // the instrument's controls are projected down to that operator.
    const auto& build = j["construction"].str();
    if (type == OP_GUITAR && wave == 12 && build == "gayageum") o.construction = Op::Construction::Gayageum;
    if (type == OP_GUITAR && wave == 13 && build == "santur") o.construction = Op::Construction::Santur;
    if (type == OP_PHYS && wave == 49 && build == "haegeum") o.construction = Op::Construction::Haegeum;
    if (type == OP_STRUCK && wave == 6 && build == "gyil") o.construction = Op::Construction::Gyil;
    // Both profiles share one kind. Wave 1 is the saved soft grand.
    if (type == OP_PIANO && (wave == 1 || wave == piano::UprightWave))
        o.wave = wave;
    o.pos = num(j, "pos", o.pos);
    o.posY = clampf(num(j, "posY", o.posY), 0, 127);
    o.posZ = clampf(num(j, "posZ", o.posZ), 0, 127);
    o.ratio = std::clamp(inum(j, "ratio", 3), 0, 19);
    o.fine = num(j, "fine", 0);
    o.fixed = inum(j, "fixed", 0);
    o.hz = float(kind::safeHz(num(j, "hz", 440)));
    o.level = num(j, "level", 100);
    o.fb = num(j, "fb", 0);
    o.unison = std::clamp(inum(j, "unison", 1), 1, 8);
    o.detune = num(j, "detune", 12);
    { const float ch = num(j, "chorus", 0); o.chorus = ch > 0 ? clampf(ch, 0.125f, 8) : 0.f; }
    o.pan = num(j, "pan", 0);
    o.pw = num(j, "pw", 50);
    o.bend = num(j, "bend", 0);
    if (j["sample"].isString()) o.sampleName = j["sample"].str(); // a library group, by name
    else o.sample = std::max(0, inum(j, "sample", 0));           // or by its index (the engine's tests)
    o.rrMode = std::clamp(inum(j, "rrMode", 1), 0, 3);
    o.slice = std::max(-2, inum(j, "slice", -1));
    o.start = num(j, "start", 0);
    o.rev = inum(j, "rev", 0);
    o.coarse = std::clamp(inum(j, "coarse", 0), -48, 48);
    o.root = std::clamp(inum(j, "root", -1), -1, 127);
    o.interp = std::clamp(inum(j, "interp", 2), 0, vin::INTERP_COUNT - 1); // (section 62: NONE LINEAR CUBIC GAUSS SINC; missing CUBIC)
    o.codec = std::clamp(inum(j, "codec", 0), 0, 4);
    o.xfade = clampf(num(j, "xfade", 0), 0, 1000);
    for (const auto& x : j["slices"].items()) { if (o.nsl >= int(o.sl.size())) break; if (x.isNumber()) o.sl[size_t(o.nsl++)] = std::max(0, x.integer(0)); }
    o.keytrack = inum(j, "keytrack", o.keytrack);
    o.vel = num(j, "vel", 50);
    o.vowel = num(j, "vowel", 0);
    o.cons = num(j, "cons", o.cons); // (o.cons, o.breath: a kind's own default where it has one, WIND)
    o.breath = num(j, "breath", o.breath);
    o.env = envFrom(j["env"], Env {});
    if (j["table"].isString() && !j["table"].str().empty()) o.table = j["table"].str();
    o.live = o.type == OP_TABLE && j["live"].num(0) != 0;
    o.morph = morphFrom(j["morph"]);
    // (docs/CUBE.md part two) the path that drives its point, its read rule, its wrapped axes, its origin
    o.drive = std::clamp(inum(j, "drive", 0), 0, numPaths);
    o.rule = std::clamp(inum(j, "rule", 0), int(RULE_MIX), int(RULE_STEP));
    o.wrap = (inum(j, "wrapX", 0) ? 1 : 0) | (inum(j, "wrapY", 0) ? 2 : 0) | (inum(j, "wrapZ", 0) ? 4 : 0);
    o.origin[0] = clampf(num(j, "originX", 0), -127, 127); o.origin[1] = clampf(num(j, "originY", 0), -127, 127); o.origin[2] = clampf(num(j, "originZ", 0), -127, 127);
    o.damp = clampf(num(j, "damp", o.damp), 0, 100);
    o.snap = clampf(num(j, "snap", o.snap), 0, 100);
    o.engine = std::clamp(inum(j, "engine", o.engine), 0, 6);
    o.choir = std::clamp(inum(j, "choir", o.choir), 1, o.engine == 6 ? 8 : 4); // (THE SINGERs are up to eight)
    o.voiceType = std::clamp(inum(j, "voiceType", o.voiceType), 0, VT_COUNT - 1);
    o.ownVoice = j["voice"].isObject();
    if (o.ownVoice) o.voice = voiceFromJson(j["voice"], o.voiceType);
    o.glottis = std::clamp(inum(j, "glottis", o.glottis), 0, 1);
    if (j["seng"].isArray()) for (int i = 0; i < 4; ++i) o.seng[i] = std::clamp(j["seng"][size_t(i)].isNumber() ? int(j["seng"][size_t(i)].integer(-1)) : -1, -1, 5);
    o.len = num(j, "len", o.len);
    if (o.len != 0) o.len = clampf(o.len, 13, 19);
    o.rd = clampf(num(j, "rd", o.rd), 0.3f, 2.7f);
    o.effort = clampf(num(j, "effort", o.effort), 0, 100);
    o.singRing = clampf(num(j, "singRing", o.singRing), 0, 100);
    o.open = clampf(num(j, "open", o.open), -100, 100);
    o.tongue = clampf(num(j, "tongue", o.tongue), -100, 100);
    o.nasal = clampf(num(j, "nasal", o.nasal), 0, 100);
    o.growl = clampf(num(j, "growl", o.growl), 0, 100);
    o.fry = clampf(num(j, "fry", o.fry), 0, 100);
    o.vibRate = clampf(num(j, "vibRate", o.vibRate), 3, 9);
    o.vibDelay = clampf(num(j, "vibDelay", o.vibDelay), 0, 2000);
    o.vibReg = clampf(num(j, "vibReg", o.vibReg), 0, 100);
    o.scoop = clampf(num(j, "scoop", o.scoop), 0, 100);
    o.overshoot = clampf(num(j, "overshoot", o.overshoot), 0, 100);
    o.diction = clampf(num(j, "diction", o.diction), 0, 100);
    o.legato = clampf(num(j, "legato", o.legato), 0, 100);
    o.just = clampf(num(j, "just", o.just), 0, 100);
    o.scatter = clampf(num(j, "scatter", o.scatter), 0, 100);
    o.spread = clampf(num(j, "spread", o.spread), 0, 100);
    o.blend = clampf(num(j, "blend", o.blend), 0, 100);
    o.stage = clampf(num(j, "stage", o.stage), 0, 100);
    o.inhale = clampf(num(j, "inhale", o.inhale), 0, 100);
    o.whistle = clampf(num(j, "whistle", o.whistle), 0, 100);
    o.wharm = clampf(num(j, "wharm", o.wharm), 2, 16);
    o.shape = clampf(num(j, "shape", o.shape), 0, 100);
    o.vsq = clampf(num(j, "vsq", o.vsq), 0, 100);
    o.vstyle = std::clamp(inum(j, "style", o.vstyle), 0, 9);
    o.singCoarse = std::round(clampf(num(j, "singCoarse", 0), -48, 48));
    o.singFine = clampf(num(j, "singFine", 0), -50, 50);
    o.phrasing = clampf(num(j, "phrasing", 80), 0, 100);
    // Songs saved before numbered cards chose by voice type.
    const int previous = patchName == "Alto, sung" ? singer::CONTRALTO :
        patchName == "Man, sung" || voiceTypeLen(o.voiceType) >= 16 ? singer::BARITONE : singer::SOPRANO;
    o.singerId = singer::Who(std::clamp(inum(j, "singer", previous), 0, singer::SINGERS - 1));
    o.phraseAs = std::clamp(inum(j, "phraseAs", 1), 0, 3);
    for (size_t i = 0; i < o.members.size(); ++i) { // (one that is not described sings the tune, with the singer's own voice)
        const Json& one = j["members"][i];
        auto& m = o.members[i];
        m.sings = std::clamp(one.isObject() ? inum(one, "sings", 1) : 1, -15, 15);
        if (m.sings >= -1 && m.sings <= 1) m.sings = 1;
        m.voice = singer::Who(std::clamp(one.isObject() ? inum(one, "voice", o.singerId) : int(o.singerId), 0, singer::SINGERS - 1));
    }
    o.sync = std::clamp(inum(j, "sync", 0), 0, numOps);
    o.ring = std::clamp(inum(j, "ring", 0), 0, numOps);
    o.sub = clampf(num(j, "sub", 0), 0, 100);
    o.dens = clampf(num(j, "dens", 50), 0, 100);
    o.pmod = clampf(num(j, "pmod", 100), 0, 200);
    if (j["partials"].isArray()) for (size_t h = 0; h < size_t(numPartials); ++h) o.partials[h] = clampf(float(j["partials"][h].num(0)), 0, 100);
    if (o.type == OP_ADD) o.rs = resynthFrom(j["rs"]); // (57.8: RESYNTH's analysis, kept)
    if ((o.type == OP_FM6 || o.type == OP_FM4) && j["fm"].isArray()) { // (section 70: the voice's numbers, each in its range; missing ones INIT's)
        const uint8_t* mx = o.type == OP_FM6 ? fmv::MAX6 : fmv::MAX4;
        for (size_t i = 0; i < size_t(o.fmLen) && i < j["fm"].size(); ++i) o.fm[i] = uint8_t(std::clamp(int(j["fm"][i].num(0)), 0, int(mx[i])));
    }
    if (o.type == OP_FM6) {
        o.fmDb = inum(j, "fmDb", 0) != 0;
        if (j["fmWave"].isArray())
            for (size_t i = 0; i < o.fmWave.size(); ++i) o.fmWave[i] = uint8_t(std::clamp(j["fmWave"][i].num(0), 0.0, 8.0));
    }
    if (o.type == OP_BUILT && j["inst"].isObject()) o.inst = builtDescription(j["inst"]); // (BUILT: the user's own instrument, carried in the song)
    if (o.type == OP_NET && j["net"].isObject()) o.net = std::make_shared<const std::string>(j["net"].dump());
    else if (o.type == OP_NET && !j["net"].str("").empty()) o.net = std::make_shared<const std::string>(j["net"].str("")); // (NET: its patch or its cube)
    if (o.type == OP_NET && o.net && j["turn"].isObject()) { o.netTurn = turnedNets(*o.net, j["turn"]["moves"]); o.netTurnAt = std::clamp(float(j["turn"]["at"].num(0)), 0.f, 1.f); }
    if (o.type == OP_NET) {
        const graph::Checked c = graph::check(graph::textOf(o));
        o.netSlots = c.ok ? c.prog->cost : 1;
        if (c.ok) for (const auto& slot : c.prog->slots) {
            if (std::string_view(slot.d->name) != "PHYS:TONEWHEEL") continue;
            o.rotaryKnob = 0;
            const int input = slot.d->findIn("rotary");
            for (const auto& cable : c.prog->cables) {
                if (cable.from >= 0 || &c.prog->slots[size_t(cable.to)] != &slot ||
                    cable.in != input || cable.out < graph::S_1 || cable.out >= graph::S_BEAT) continue;
                o.rotaryKnob = int8_t(1 + cable.out - graph::S_1);
            }
            break;
        }
    }
    if (o.type == OP_BUILT) o.builtSlots = built::check(built::descOf(o.inst, o.wave)).slots;
    o.out = std::clamp(inum(j, "out", 0), 0, numBuses);
    return o;
}

// the music driver (section 24): patch.drv = { rate, sync, speed, vib: {depth, speed, delay}, porta, hr, chord, digi,
// arp|wave|pulse|filter: { ops, rows: [{t, c, m, v, f, r}] } }; missing: no driver
Driver drvFrom(const Json& j) {
    Driver d;
    if (!j.isObject()) return d;
    d.on = true;
    d.rate = std::clamp(inum(j, "rate", DR_50), 0, numDrvRates - 1);
    d.sync = std::clamp(inum(j, "sync", 6), 1, 48);
    d.speed = clampf(num(j, "speed", 100), 10, 1000);
    const Json& vb = j["vib"];
    d.vibDepth = clampf(num(vb, "depth", 0), 0, 1200);
    d.vibSpeed = clampf(num(vb, "speed", 8), 1, 255);
    d.vibDelay = clampf(num(vb, "delay", 0), 0, 1000);
    d.porta = clampf(num(j, "porta", 0), 0, 2400);
    d.hr = std::clamp(inum(j, "hr", 0), 0, 8);
    d.chord = std::clamp(inum(j, "chord", 0), 0, 16);
    d.digi = inum(j, "digi", 0) ? 1 : 0;
    static const char* const names[numDrvTables] = { "arp", "wave", "pulse", "filter" };
    for (int k = 0; k < numDrvTables; ++k) {
        const Json& tj = j[names[k]];
        DrvTable& t = d.tab[size_t(k)];
        t.ops = std::clamp(inum(tj, "ops", 1), 0, 15);
        for (const auto& rj : tj["rows"].items()) {
            if (t.n >= drvRows || !rj.isObject()) break;
            DrvRow& r = t.rows[size_t(t.n++)];
            r.t = uint8_t(std::clamp(inum(rj, "t", 1), 1, 255));
            r.c = uint8_t(std::clamp(inum(rj, "c", DC_ROW), 0, 2));
            r.m = uint8_t(std::clamp(inum(rj, "m", 0), 0, 1));
            r.v = int16_t(std::clamp(inum(rj, "v", 0), -4095, 4095));
            r.f = uint8_t(std::clamp(inum(rj, "f", 0), 0, 15));
            r.r = int8_t(std::clamp(inum(rj, "r", -1), -1, 127));
        }
    }
    return d;
}

Lfo lfoFrom(const Json& j, int k) {
    Lfo l;
    if (k == 1) { l.shape = 7; l.rate = 30; }
    if (!j.isObject()) return l;
    l.shape = std::clamp(inum(j, "shape", l.shape), 0, numLfoShapes - 1);
    l.rate = num(j, "rate", l.rate);
    // `div` (section 31); an older song's `sync` counted in SYNC_BEATS' order: the same division
    l.sync = j["div"].isNumber() ? std::clamp(inum(j, "div", 0), 0, numLfoDivs - 1) : lfoDivOfSync(inum(j, "sync", 0));
    l.depth = clampf(num(j, "depth", 100), 0, 100);
    l.glide = clampf(num(j, "glide", 0), 0, 100);
    l.phase = clampf(num(j, "phase", 0), 0, 360);
    l.skew = clampf(num(j, "skew", 0), -100, 100);
    l.wait = clampf(num(j, "wait", 0), 0, 10000);
    l.once = inum(j, "once", 0) ? 1 : 0;
    l.share = inum(j, "share", 0) ? 1 : 0;
    if (j["pts"].isArray()) for (const Json& p : j["pts"].items()) {
        if (l.nPts >= lfoPointsMax) break;
        LfoPoint& q = l.pts[size_t(l.nPts)];
        q.x = int16_t(std::clamp(int(p[0].num(0)), l.nPts > 0 ? int(l.pts[size_t(l.nPts - 1)].x) : 0, 1000));
        q.y = int8_t(std::clamp(int(p[1].num(0)), -100, 100));
        q.bend = int8_t(std::clamp(int(p[2].num(0)), -100, 100));
        ++l.nPts;
    }
    if (j["steps"].isArray()) {
        l.nSteps = int(std::min<size_t>(32, j["steps"].size()));
        for (int i = 0; i < l.nSteps; ++i) l.steps[size_t(i)] = clampf(float(j["steps"][size_t(i)].num(0)), -100, 100);
    }
    if (j["table"].isString() && !j["table"].str().empty()) l.table = j["table"].str();
    l.pos = clampf(num(j, "pos", 0), 0, 127);
    l.posY = clampf(num(j, "posY", 0), 0, 127);
    l.posZ = clampf(num(j, "posZ", 0), 0, 127);
    l.delay = num(j, "delay", 0);
    l.retrig = inum(j, "retrig", 1);
    l.uni = inum(j, "uni", 0);
    return l;
}

NoteEv noteFrom(const Json& j) {
    NoteEv n;
    if (j.isArray()) { // the compact form engine.js's pattern() takes: [s, n, l, v, p, c, r, o]
        n.s = j[0].integer(0); n.n = j[1].integer(60);
        n.l = float(j[2].num(1)); n.v = j[3].integer(0) ? j[3].integer(100) : 100;
        n.p = j[4].isNull() ? 100 : j[4].integer(100); n.c = j[5].integer(0); n.r = j[6].integer(0) ? j[6].integer(1) : 1; n.o = float(j[7].num(0));
    } else {
        n.s = inum(j, "s", 0); n.n = inum(j, "n", 60); n.l = num(j, "l", 1); n.v = inum(j, "v", 100);
        n.p = inum(j, "p", 100); n.c = inum(j, "c", 0); n.r = std::max(1, inum(j, "r", 1)); n.o = num(j, "o", 0);
        n.g = inum(j, "g", 0) ? 1 : 0; n.a = inum(j, "a", 0) ? 1 : 0;
    }
    if (j.isObject()) { n.g = inum(j, "g", 0) ? 1 : 0; n.a = inum(j, "a", 0) ? 1 : 0; n.lead = int16_t(std::clamp(inum(j, "cl", -1), -1, 400)); n.rv = std::clamp(inum(j, "rv", 64), 0, 127); n.flam = std::clamp(num(j, "f", 0), 0.f, 60.f); n.j = std::clamp(inum(j, "j", 0), 0, 15); }
    n.v = std::clamp(n.v, 1, 127);
    n.r = std::clamp(n.r, 1, 16);
    if (n.l <= 0) n.l = 1;
    n.o = clampf(n.o, -100, 100);
    return n;
}

// a lane's destination: a name (LANE_DST_NAMES), "m<i>.<param>", {mangle: i, param: id or index}, or a number
bool laneDstFrom(const Json& d, const std::vector<MangleDef>& mangles, LaneDef& l) {
    auto mangleParam = [&](int mi, const Json& pid, const std::string& pname) {
        if (mi < 0 || mi >= int(mangles.size())) return false;
        const MangleInfo& info = MANGLES[std::clamp(mangles[size_t(mi)].type, 0, MG_COUNT - 1)];
        int k = -1;
        if (pid.isNumber()) k = pid.integer(-1);
        else for (int q = 0; q < info.np; ++q) if (pname == info.p[q].id) k = q;
        if (k < 0 || k >= info.np) return false;
        l.dst = LD_MANGLE; l.mangle = mi; l.mparam = k;
        return true;
    };
    if (d.isObject()) return mangleParam(d["mangle"].integer(-1), d["param"], d["param"].str(""));
    if (d.isNumber()) { const int k = d.integer(0); if (k <= LD_NONE || k >= LD_MANGLE) return false; l.dst = k; return true; }
    const std::string n = d.str("");
    // 'MANGLE <index> <param id>' (the screen's), or 'm<index>.<param id>'
    if (n.rfind("MANGLE ", 0) == 0) {
        const size_t sp = n.find(' ', 7);
        if (sp == std::string::npos) return false;
        return mangleParam(std::atoi(n.c_str() + 7), Json(), n.substr(sp + 1));
    }
    if (n.size() > 1 && n[0] == 'm' && std::isdigit((unsigned char)n[1])) {
        const size_t dot = n.find('.');
        if (dot == std::string::npos) return false;
        return mangleParam(std::atoi(n.c_str() + 1), Json(), n.substr(dot + 1));
    }
    // a name as the screen writes it ('CUTOFF', 'SEND A'), in any case, spaces or none ('sendA', 'cutoff')
    auto squash = [](const std::string& x) { std::string o; for (char c : x) if (c != ' ' && c != '_') o += char(std::toupper((unsigned char)c)); return o; };
    const std::string q = squash(n);
    for (int k = 1; k < LD_MANGLE; ++k) if (q == squash(LANE_DST_NAMES[k])) { l.dst = k; return true; }
    for (int k = LD_BREATH; k < LD_COUNT; ++k) if (q == squash(LANE_DST_NAMES[k])) { l.dst = k; return true; }
    if (q == "RES") { l.dst = LD_RES; return true; }
    if (q == "FM") { l.dst = LD_FM; return true; }
    // any other destination (Dests.h): the lane writes its value across the range
    const auto& D = dests();
    for (size_t k = 1; k < D.size(); ++k) if (q == squash(D[k].id)) { l.dst = LD_DEST; l.dest = int(k); return true; }
    if (const int insertDest = destInsert(q); insertDest > 0) { l.dst = LD_DEST; l.dest = insertDest; return true; } // (INSERT 4 and on)
    return false;
}

// a note's curves (JSON "x"), kept by the track
void exprFrom(const Json& j, NoteEv& e, std::vector<NoteExpr>& all) {
    if (!j.isObject() || !j["x"].isObject() || all.size() >= size_t(maxNoteExprs)) return;
    NoteExpr x;
    if (noteExprFrom(j["x"], x)) { e.x = int16_t(all.size()); all.push_back(x); }
}

// (section 19.1) the lines and the groups of each variant's notes. A note's "id" names it for lines; "lines" are the lines
// that end on it, {from: an id, when: PLAYS or RESTS, then: PLAY or STOP}; "group" is its group and "place" its place there.
// The variant's "groups" say how each picks, {how: RANDOM, IN TURN or SHUFFLE, n}. A line decided in time order reads
// this pass; one from a later note, or round a circle, reads the pass before.
struct RuleNote { NoteEv* e; const Json* j; };
void rulesFor(SubRules& R, std::vector<RuleNote>& in, const Json& groups, int sub) {
    in.erase(std::remove_if(in.begin(), in.end(), [](const RuleNote& x) { return inum(*x.j, "id", 0) <= 0 && inum(*x.j, "group", 0) <= 0 && (*x.j)["lines"].size() == 0; }), in.end());
    if (in.size() > 1024) in.resize(1024);
    const int N = int(in.size());
    if (N == 0) return;
    std::vector<std::vector<SubLine>> lines{ size_t(N) };
    std::vector<int> waits(size_t(N), 0);
    auto at = [&](int i) { return float(in[size_t(i)].e->s) + in[size_t(i)].e->o / 100; };
    for (int i = 0; i < N; ++i)
        for (const auto& l : (*in[size_t(i)].j)["lines"].items()) {
            const int from = inum(l, "from", 0);
            if (!l.isObject() || from <= 0) continue;
            for (int k = 0; k < N && lines[size_t(i)].size() < 48; ++k) {
                if (inum(*in[size_t(k)].j, "id", 0) != from) continue;
                SubLine x;
                x.from = int16_t(k); x.rests = l["when"].str("PLAYS") == "RESTS"; x.stops = l["then"].str("PLAY") == "STOP";
                x.before = k == i || at(k) > at(i) + 1e-6f;
                if (!x.before) ++waits[size_t(i)];
                lines[size_t(i)].push_back(x);
            }
        }
    // the order they are decided in: by time, a note after the ones its lines come from; round a circle on one step the
    // first note goes first and reads the pass before
    std::vector<int> order, place(size_t(N), -1);
    while (int(order.size()) < N) {
        int best = -1;
        auto sooner = [&](int a, int b) { return b < 0 || at(a) < at(b) - 1e-6f; };
        for (int i = 0; i < N; ++i) if (place[size_t(i)] < 0 && waits[size_t(i)] == 0 && sooner(i, best)) best = i;
        if (best < 0) {
            for (int i = 0; i < N; ++i) if (place[size_t(i)] < 0 && sooner(i, best)) best = i;
            for (SubLine& x : lines[size_t(best)]) if (place[size_t(x.from)] < 0) x.before = true;
        }
        place[size_t(best)] = int(order.size());
        order.push_back(best);
        for (int i = 0; i < N; ++i) if (place[size_t(i)] < 0) for (const SubLine& x : lines[size_t(i)]) if (x.from == best && !x.before) --waits[size_t(i)];
    }
    for (int k : order) {
        SubRule r;
        const RuleNote& x = in[size_t(k)];
        r.s = x.e->s; r.p = x.e->p; r.c = x.e->c; r.group = std::clamp(inum(*x.j, "group", 0), 0, 8);
        r.line = int(R.lines.size()); r.lines = int(lines[size_t(k)].size());
        for (SubLine l : lines[size_t(k)]) { l.from = int16_t(place[size_t(l.from)]); R.before = R.before || l.before; R.lines.push_back(l); }
        x.e->rule = int16_t(sub * 1024 + int(R.notes.size()));
        R.notes.push_back(r);
    }
    R.groups.resize(8);
    for (int g = 0; g < 8; ++g) {
        SubGroup& G = R.groups[size_t(g)];
        const Json& gj = groups[size_t(g)];
        if (gj.isObject()) { const std::string how = gj["how"].str("RANDOM"); G.how = how == "IN TURN" ? SP_TURN : how == "SHUFFLE" ? SP_SHUFFLE : SP_RANDOM; G.n = std::clamp(inum(gj, "n", 1), 1, 64); }
        for (int i = 0; i < N && G.notes.size() < 64; ++i) if (R.notes[size_t(i)].group == g + 1) G.notes.push_back(int16_t(i));
        std::stable_sort(G.notes.begin(), G.notes.end(), [&](int a, int b) { return inum(*in[size_t(order[size_t(a)])].j, "place", 0) < inum(*in[size_t(order[size_t(b)])].j, "place", 0); });
    }
}

// (section 19.2) a LIFE SUB's rows, a scale step each (a pad, or every key), and its run
void lifeFrom(Sub& u, const Json& j, int key, const std::string& scale, bool drums, const KeyOctave* oct) {
    const Json& l = j["life"];
    LifeSpec s;
    LifeVoice o;
    s.rule = l["rule"].str("B3/S23"); s.seed = uint32_t(std::max(0.0, l["seed"].num(1))); s.fill = std::clamp(inum(l, "fill", 30), 0, 100); s.wrap = inum(l, "wrap", 1) ? 1 : 0;
    const std::string end = l["end"].str("AGAIN");
    s.end = end == "NEW" ? LE_NEW : end == "HOLD" ? LE_HOLD : LE_AGAIN;
    s.drawn = l["cells"].isArray();
    for (const auto& c : l["cells"].items()) if (s.cells.size() < size_t(lifeCells)) s.cells.push_back(c.integer(0));
    o.most = std::clamp(inum(l, "most", 4), 1, 16); o.join = inum(l, "join", 1) ? 1 : 0; o.v = std::clamp(inum(l, "v", 100), 1, 127); o.flat = inum(l, "flat", 0) ? 1 : 0; o.fresh = inum(l, "fresh", 0) ? 1 : 0;
    u.every = std::clamp(inum(l, "every", 1), 1, 16);
    u.step = std::max(std::clamp(inum(l, "step", 1), 1, 16), (u.len + lifeCols - 1) / lifeCols);
    s.cols = (u.len + u.step - 1) / u.step;
    const std::string from = l["keys"].str("SCALE");
    const bool all = drums || from == "ALL";
    std::vector<int> steps = scaleSteps(scale);
    const bool major = std::find(steps.begin(), steps.end(), 4) != steps.end();
    if (oct != nullptr) steps = oct->steps;
    if (from == "FIVE" && steps.size() == 7) { // without its 4th and 7th, or, where it is minor, its 2nd and 6th (sub-life.js five)
        steps.erase(steps.begin() + (major ? 6 : 5)); steps.erase(steps.begin() + (major ? 3 : 1));
    }
    const int per = oct != nullptr ? oct->per : 12, home = oct != nullptr ? oct->key : key;
    for (int n = u.lo; n <= u.hi; ++n) if (all || std::find(steps.begin(), steps.end(), ((n - home) % per + per) % per) != steps.end()) u.keys.push_back(uint8_t(n));
    if (u.keys.empty()) for (int n = u.lo; n <= u.hi; ++n) u.keys.push_back(uint8_t(n));
    u.keys.resize(size_t(std::min({ int(u.keys.size()), lifeRows, lifeCells / s.cols })));
    s.rows = int(u.keys.size());
    u.life = lifeRun(s, o);
}

Pattern patternFrom(const Json& j, int key, const std::string& scale, bool drums, std::vector<NoteExpr>& exprs, const KeyOctave* oct = nullptr) {
    Pattern p;
    p.name = j["name"].str("A");
    p.len = std::clamp(inum(j, "len", 16), 1, 4096); // (a band section of 64 bars at most, or a STELLATE 85's whole piece in a rack: 64 places of four)
    if (drums) for (size_t i = 0; i < size_t(maxPads) && i < j["padSteps"].size(); ++i)
        p.padSteps[i] = uint16_t(std::clamp(j["padSteps"][i].integer(0), 0, 256));
    std::vector<const Json*> from; // (each note as written, for the SUBs' lines and groups)
    for (const auto& n : j["notes"].items()) {
        NoteEv e = noteFrom(n);
        if (e.s >= 0 && e.s < p.loopSteps(e.n) && p.notes.size() < 16384) { exprFrom(n, e, exprs); p.notes.push_back(e); from.push_back(&n); p.w.push_back(n["w"].str("")); p.ph.push_back(n["ph"].str("")); }
    }
    // A SUB covers editable steps, including hits beyond the kit wrap.
    // Its variation still advances once per pass of the kit.
    int grid = p.len;
    for (int length : p.padSteps) grid = std::max(grid, length);
    std::vector<std::vector<std::vector<const Json*>>> varFrom; // (each variant's notes as written, for its lines and groups)
    std::vector<std::vector<const Json*>> varGroups;
    for (const auto& sj : j["subs"].items()) { // (section 19) at most 8, none over another
        if (!sj.isObject() || p.subs.size() >= 8 || sj["vars"].size() < 1) continue;
        Sub u;
        u.s = inum(sj, "s", 0); u.len = std::max(1, inum(sj, "len", 1));
        u.lo = std::clamp(inum(sj, "lo", 0), 0, 127); u.hi = std::clamp(inum(sj, "hi", 127), u.lo, 127);
        if (u.s < 0 || u.s >= grid) continue;
        u.len = std::min(u.len, grid - u.s);
        bool clash = false;
        for (const Sub& o : p.subs) clash = clash || (u.s < o.s + o.len && o.s < u.s + u.len && u.lo <= o.hi && o.lo <= u.hi);
        if (clash) continue;
        u.total = 0;
        std::vector<std::vector<const Json*>> theirs;
        std::vector<const Json*> theirGroups;
        for (const auto& vj : sj["vars"].items()) {
            if (u.vars.size() >= 16) break;
            SubVar v;
            v.rep = std::clamp(inum(vj, "rep", 1), 1, 16);
            std::vector<const Json*> mine;
            for (const auto& n : vj["notes"].items()) {
                NoteEv e = noteFrom(n);
                e.s += u.s; e.n += u.lo;
                if (u.inside(e) && v.notes.size() < 1024) { exprFrom(n, e, exprs); v.notes.push_back(e); mine.push_back(&n); v.w.push_back(n["w"].str("")); v.ph.push_back(n["ph"].str("")); }
            }
            u.total += v.rep;
            u.vars.push_back(std::move(v));
            theirs.push_back(std::move(mine)); theirGroups.push_back(&vj["groups"]);
        }
        u.sel = std::clamp(inum(sj, "sel", 0), 0, int(u.vars.size()) - 1);
        const std::string type = sj["type"].str("NOTES");
        u.type = type == "LINKS" ? ST_LINKS : type == "LIFE" ? ST_LIFE : ST_NOTES;
        if (u.type == ST_LIFE) lifeFrom(u, sj, key, scale, drums, oct);
        p.subs.push_back(std::move(u));
        varFrom.push_back(std::move(theirs)); varGroups.push_back(std::move(theirGroups));
    }
    for (size_t u = 0; u < p.subs.size(); ++u) {
        Sub& U = p.subs[u];
        if (U.type != ST_LINKS) continue;
        for (size_t v = 0; v < U.vars.size(); ++v) {
            std::vector<RuleNote> in;
            if (int(v) == U.sel) { for (size_t k = 0; k < p.notes.size(); ++k) if (U.inside(p.notes[k])) in.push_back({ &p.notes[k], from[k] }); }
            else for (size_t k = 0; k < U.vars[v].notes.size(); ++k) in.push_back({ &U.vars[v].notes[k], varFrom[u][v][k] });
            rulesFor(U.vars[v].rules, in, *varGroups[u][v], int(u));
        }
    }
    for (const auto& mj : j["mangles"].items()) {
        if (p.mangles.size() >= size_t(maxMangles)) break;
        MangleDef m;
        if (mangleFromJson(mj, key, scale, m, oct)) p.mangles.push_back(std::move(m));
    }
    for (const auto& lj : j["lanes"].items()) {
        if (!lj.isObject() || p.lanes.size() >= 32) continue;
        LaneDef l;
        if (!laneDstFrom(lj["dst"], p.mangles, l)) continue;
        const std::string play = lj["play"].isString() ? lj["play"].str() : "";
        l.play = play == "ONCE" ? LP_ONCE : play == "PINGPONG" || play == "PING-PONG" ? LP_PINGPONG : lj["play"].isNumber() ? std::clamp(lj["play"].integer(0), 0, 2) : LP_LOOP;
        l.on = inum(lj, "on", 1) ? 1 : 0;
        { // its shape (an old song has none: STEP, as it always played)
            const std::string sh = lj["shape"].isString() ? lj["shape"].str() : "";
            l.shape = LS_STEP;
            for (int q = 0; q < LS_COUNT; ++q) if (sh == LANE_SHAPE_NAMES[q]) l.shape = q;
            if (lj["shape"].isNumber()) l.shape = std::clamp(lj["shape"].integer(0), 0, LS_COUNT - 1);
            l.intensity = std::clamp(inum(lj, "intensity", 50), 0, 100);
        }
        const int steps = std::clamp(inum(lj, "steps", 0), 0, 256);
        l.vals.assign(size_t(steps ? steps : p.len), -1);
        for (size_t i = 0; i < lj["vals"].size() && i < l.vals.size(); ++i) l.vals[i] = std::clamp(lj["vals"][i].integer(-1), -1, 127);
        p.lanes.push_back(std::move(l));
    }
    return p;
}

// a list of notes as its onsets in time order (a chord's notes are one onset: they sing one syllable), the highest first
std::vector<std::vector<int>> onsetsOf(const std::vector<const NoteEv*>& ns) {
    std::vector<int> o(ns.size());
    for (size_t i = 0; i < o.size(); ++i) o[i] = int(i);
    auto at = [&](int i) { return double(ns[size_t(i)]->s) + double(ns[size_t(i)]->o) / 100; };
    std::stable_sort(o.begin(), o.end(), [&](int a, int b) { return at(a) < at(b) - 1e-6 || (std::fabs(at(a) - at(b)) <= 1e-6 && ns[size_t(a)]->n > ns[size_t(b)]->n); });
    std::vector<std::vector<int>> g;
    for (int i : o) {
        if (!g.empty() && std::fabs(at(g.back().front()) - at(i)) <= 1e-6) g.back().push_back(i);
        else g.push_back({ i });
    }
    return g;
}

Word wordFrom(const SungOut& o, const std::string& text) {
    Word w;
    w.word = o.kind == 1 ? std::string("-") : o.kind == 2 ? std::string("_") : text;
    w.kind = o.kind;
    w.ev = o.ev;
    w.segs = o.kind == 2 ? std::vector<Seg> {} : eventSegs(o.ev);
    w.onsetMs = 0;
    for (const Seg& g : w.segs) { if (g.kind == 'V' || g.kind == 'G') break; w.onsetMs += g.dur; }
    for (const auto& e : o.ev) if (e.flags & PF_NUCLEUS) { w.stress = e.stress; break; } // (the first syllable's: the one on the beat)
    w.whole = o.word; w.wholePh = o.wordPh; w.src = o.src; w.unknown = o.unknown;
    w.stream = toStream(o.ev, o.word, o.phrase);
    return w;
}

// one line of notes (a pattern's, or a SUB variant's with the pattern's notes around it): what each note sings.
// texts: each note's syllable and phonemes; mine: whether a note takes its syllable from this line (u is set).
// The chord rule (spec 21.x): a note sings its own syllable when it has one; a note without one sings its chord-mates'
// (the onset's highest note that has one: the shared line). The notes with their own beside the shared one are lines
// of their own, by their place in the chord (the second from the top, the third ...: SATB on one track), so a word
// can go on over notes ("hal-" "le-") in each.
void singNotes(Track& t, const Song& s, std::vector<NoteEv*> ns, const std::vector<const std::string*>& w, const std::vector<const std::string*>& ph,
               const std::vector<bool>& mine, std::vector<int16_t>* order) {
    std::vector<const NoteEv*> cn(ns.begin(), ns.end());
    const auto g = onsetsOf(cn);
    auto has = [&](int i) { return !w[size_t(i)]->empty() || !ph[size_t(i)]->empty(); };
    auto textOf = [&](int i) { return ph[size_t(i)]->empty() ? *w[size_t(i)] : "/" + *ph[size_t(i)] + "/"; };
    std::vector<int> chosen(g.size(), -1);
    size_t ranks = 1;
    for (size_t k = 0; k < g.size(); ++k) {
        for (int i : g[k]) if (has(i)) { chosen[k] = i; break; } // (the highest with a syllable)
        ranks = std::max(ranks, g[k].size());
    }
    std::vector<int16_t> shared(g.size(), -1);
    for (size_t r = 0; r < ranks && r < 16; ++r) {
        std::vector<SungIn> in;
        std::vector<size_t> at;
        std::vector<std::string> text;
        for (size_t k = 0; k < g.size(); ++k) {
            int i = -1;
            if (r == 0) i = chosen[k];
            else if (r < g[k].size() && has(g[k][r]) && g[k][r] != chosen[k]) i = g[k][r];
            else continue;
            SungIn x;
            if (i >= 0) { x.w = *w[size_t(i)]; x.ph = *ph[size_t(i)]; }
            in.push_back(x);
            at.push_back(k);
            text.push_back(i >= 0 ? textOf(i) : std::string());
        }
        if (in.empty()) continue;
        const auto out = singLine(in, t.lang, &s.pron);
        for (size_t j = 0; j < at.size(); ++j) {
            const size_t k = at[j];
            bool any = false;
            if (r == 0) for (int i : g[k]) any = any || mine[size_t(i)];
            else any = mine[size_t(g[k][r])];
            if (!any || t.words.size() >= 32000) continue;
            const int16_t u = int16_t(t.words.size());
            t.words.push_back(wordFrom(out[j], text[j]));
            if (r == 0) { shared[k] = u; if (order != nullptr) order->push_back(u); }
            else ns[size_t(g[k][r])]->u = u;
        }
    }
    for (size_t k = 0; k < g.size(); ++k)
        for (size_t q = 0; q < g[k].size(); ++q) {
            const int i = g[k][q];
            if (mine[size_t(i)] && (i == chosen[k] || !has(i))) ns[size_t(i)]->u = shared[k];
        }
}

// the words a track's notes sing: each pattern's notes, each SUB variant's (among the pattern's notes outside its box)
// SCAT (a voice's value, SCATTER's): a note given no word sings a syllable of scat, chosen by the note's place and
// pitch (the same each time): a long note an open one (doo, bah, dah, oo), a short one a quick one (bi, da, dl, ba),
// a phrase's last note a stop (bop, dat, doot)
bool scats(const Track& t) {
    if (t.mode == MODE_DRUMS) return false;
    for (const Op& o : t.patch.ops) if (o.type == OP_VOICE && voiceOf(o).scat) return true;
    return false;
}
const char* scatSyllable(const NoteEv& n, size_t i, bool last) {
    static const char* const LONG[] = { "doo", "bah", "dah", "doo", "dee", "oo", "bwah", "yah" };
    static const char* const SHORT[] = { "bi", "da", "ba", "dl", "di", "ya", "ba", "do" };
    static const char* const END[] = { "bop", "dat", "doot", "bop" };
    const uint32_t h = (uint32_t(i) * 2654435761u) ^ (uint32_t(n.n) * 40503u) ^ uint32_t(n.s * 7);
    if (last) return END[(h >> 5) % 4];
    return n.l >= 2 ? LONG[(h >> 7) % 8] : SHORT[(h >> 7) % 8];
}
void prepareWords(Track& t, const Song& s) {
    t.words.clear();
    t.allSegs.clear();
    const bool scat = scats(t);
    for (Pattern& P : t.patterns) {
        P.sung.clear();
        std::vector<NoteEv*> ns;
        std::vector<const std::string*> w, ph;
        std::vector<std::string> sc(scat ? P.notes.size() : 0);
        int lastS = -1; // (the pattern's last onset: its note a stop)
        for (const NoteEv& n : P.notes) lastS = std::max(lastS, n.s);
        for (size_t i = 0; i < P.notes.size(); ++i) {
            ns.push_back(&P.notes[i]);
            const bool none = P.w[i].empty() && P.ph[i].empty();
            if (scat && none) sc[i] = scatSyllable(P.notes[i], i, P.notes[i].s == lastS);
            w.push_back(scat && none ? &sc[i] : &P.w[i]);
            ph.push_back(&P.ph[i]);
        }
        singNotes(t, s, ns, w, ph, std::vector<bool>(ns.size(), true), &P.sung);
        P.sings = false;
        for (int16_t u : P.sung) P.sings = P.sings || t.words[size_t(u)].kind == 0;
        P.drum.reset();
        if (P.sings && (t.stands >= 0 || std::any_of(t.inserts.begin(), t.inserts.end(), [](const auto& i) { return bool(i.tabletop); }))) {
            const double ms = 15000 / std::max(1., double(s.bpm)), step = DIV_STEPS[t.div] * ms;
            std::vector<NoteTime> times;
            std::vector<std::vector<SungEvent>> events;
            // A chord has one cam. Use its top note for the lead into the beat.
            std::vector<int> indices;
            const int first = P.sung.front(), last = P.sung.back();
            std::vector<int> top(size_t(last - first + 1), -1);
            for (size_t j = 0; j < P.notes.size(); ++j) {
                const NoteEv& n = P.notes[j];
                if (n.u < first || n.u > last) continue;
                int& at = top[size_t(n.u - first)];
                if (at < 0 || P.notes[size_t(at)].n < n.n) at = int(j);
            }
            for (int16_t u : P.sung) {
                const int index = top[size_t(u - first)];
                if (index < 0) continue;
                indices.push_back(index);
                const NoteEv* it = &P.notes[size_t(index)];
                times.push_back({ (it->s + it->o * .01) * step, it->l * step, float(it->lead) });
                events.push_back(t.words[size_t(u)].ev);
            }
            // Budget the drum backwards from each beat. Leave room for the
            // next pickup and give even a short syllable a voiced centre.
            for (size_t i = times.size(); i-- > 0;) {
                auto& timing = times[i];
                auto& phones = events[i];
                float onset = 0, other = 0;
                bool sustain = false;
                for (auto& e : phones) {
                    if (e.flags & PF_ONSET) onset += e.dur;
                    else if (e.flags & PF_SUSTAIN) sustain = true;
                    else other += e.dur;
                }
                if (timing.lead < 0) {
                    timing.lead = std::min(150.f, onset);
                    if (i) timing.lead = std::min(timing.lead, float(.36 * (timing.start - times[i-1].start)));
                }
                if (i + 1 < times.size())
                    timing.len = std::min(timing.len, std::max(20., times[i+1].start - times[i+1].lead - timing.start));
                if (sustain && other > 0) {
                    const float scale = std::min(1.f, float(.55 * timing.len) / other);
                    for (auto& e : phones) if (!(e.flags & (PF_ONSET | PF_SUSTAIN))) e.dur *= scale;
                }
            }
            auto drum = std::make_shared<std::vector<SungEvent>>(timeStream(events, times));
            for (auto& e : *drum) { e.start /= float(ms); e.dur /= float(ms); e.note = indices[size_t(e.note)]; }
            std::stable_sort(drum->begin(), drum->end(), [](auto& a, auto& b) { return a.start < b.start; });
            P.drum = drum;
        }
        for (Sub& u : P.subs)
            for (int v = 0; v < int(u.vars.size()); ++v) {
                if (v == u.sel) continue;
                SubVar& V = u.vars[size_t(v)];
                std::vector<NoteEv*> n2;
                std::vector<const std::string*> w2, p2;
                std::vector<bool> mine;
                for (size_t i = 0; i < P.notes.size(); ++i) if (!u.inside(P.notes[i])) { n2.push_back(&P.notes[i]); w2.push_back(&P.w[i]); p2.push_back(&P.ph[i]); mine.push_back(false); }
                for (size_t i = 0; i < V.notes.size(); ++i) { n2.push_back(&V.notes[i]); w2.push_back(&V.w[i]); p2.push_back(&V.ph[i]); mine.push_back(true); }
                singNotes(t, s, n2, w2, p2, mine, nullptr);
            }
    }
    // what live notes sing when the pattern has no words: the lyric (syllabified as lyricSplit does), a syllable a note, or ah
    t.lyricSung.clear();
    {
        std::vector<SungIn> ins;
        std::vector<std::string> texts;
        if (!t.lyric.empty()) {
            const auto syls = splitLyric(t.lyric, t.lang, &s.pron);
            for (const auto& sy : syls) {
                if (sy.w.empty() && sy.ph.empty()) continue;
                ins.push_back(SungIn { sy.w, sy.ph });
                texts.push_back(sy.ph.empty() ? sy.w : ("/" + sy.ph + "/"));
            }
        }
        if (ins.empty()) {
            const auto toks = lyricTokens(t.lyric.empty() ? std::string(scat ? "doo bi da bah dee da doo bop" : "ah") : t.lyric);
            for (const auto& tok : toks) { ins.push_back(SungIn { tok, "" }); texts.push_back(tok); }
        }
        for (size_t i = 0; i < ins.size(); ++i) {
            if (t.words.size() >= 32000) break;
            const auto out = singLine({ ins[i] }, t.lang, &s.pron);
            t.lyricSung.push_back(int16_t(t.words.size()));
            t.words.push_back(wordFrom(out[0], texts[i]));
        }
        t.words.done();
    }
    // SAY: continuous phrase from the pattern's words (or lyric fallback). Only pause on punctuation, not every word.
    Seg pause;
    phoneme("_", pause);
    std::snprintf(pause.ph, sizeof pause.ph, "%s", "_");
    pause.evHead = 1;
    pause.dur = 55;
    const Pattern& P = t.patterns[size_t(std::clamp(t.cur, 0, int(t.patterns.size()) - 1))];
    const auto& srcWords = !P.sung.empty() ? P.sung : t.lyricSung;
    bool prevHyphen = false;
    for (int16_t u : srcWords) {
        const Word& wd = t.words[size_t(u)];
        const bool isHyphenEnd = (!wd.word.empty() && wd.word.back() == '-');
        const bool isNewWord = !prevHyphen;
        uint8_t pc = 0;
        if (wd.kind == 0 && !wd.word.empty()) {
            const char lc = wd.word.back();
            if (lc == ',' || lc == ';' || lc == ':') pc = 1;
            else if (lc == '.' || lc == '!') pc = 2;
            else if (lc == '?') pc = 3;
        }
        const size_t base = t.allSegs.size();
        for (const auto& g : wd.segs) t.allSegs.push_back(g);
        if (t.allSegs.size() > base) {
            if (isNewWord) {
                for (size_t k = base; k < t.allSegs.size(); ++k) {
                    if (k == base || t.allSegs[k].evHead == 0) t.allSegs[k].pflags |= 4;
                    else break;
                }
            }
            if (!isHyphenEnd) {
                // Mark wordEnd (bit 3) and trailing punctuation on the final logical phoneme group of this word
                size_t head = t.allSegs.size() - 1;
                while (head > base && t.allSegs[head].evHead == 0) --head;
                for (size_t k = head; k < t.allSegs.size(); ++k) {
                    t.allSegs[k].pflags |= 8;
                    if (pc > 0) t.allSegs[k].punct = pc;
                }
            }
        }
        if (pc > 0) t.allSegs.push_back(pause);
        prevHyphen = isHyphenEnd;
    }
    if (t.allSegs.empty()) { Seg a; phoneme("AA", a); std::snprintf(a.ph, sizeof a.ph, "%s", "AA"); a.evHead = 1; t.allSegs.push_back(a); }
}
} // namespace

// a new voice: a classic singer's values, its own over them (the table's first rows, written out)
static const VoiceTypeInfo CLASSIC[4] = { { "BASS", 19.0f, 40, 64, false, 0.03f, 0.008f, 0.06f, 1, 1, 0, 1 }, { "TENOR", 17.5f, 48, 72, false, 0.03f, 0.008f, 0.06f, 1, 1, 0, 1 },
    { "ALTO", 15.6f, 53, 77, false, 0.05f, 0.007f, 0.05f, 1, 1, 0, 1 }, { "SOPRANO", 14.6f, 60, 84, false, 0.06f, 0.006f, 0.05f, 1, 1, 0, 1 } };
template <class F> static VoiceTypeInfo V(const char* name, int from, F f) { VoiceTypeInfo v = CLASSIC[from]; v.name = name; f(v); return v; }
// name, tract cm, range lo..hi, keep to it; breath, jitter, shimmer; vibrato depth and rate (x the operator's), wobble, gain
static const VoiceTypeInfo VOICE_TYPES[VT_COUNT] = {
    // (the classic four measured against 19 trained singers, docs/VOICE-MEASURED.md: the men's periods rougher than the
    // women's, the shimmer small, the vibrato wider and slower than the old 1 and 1, the sopranos' widest; 2026-12-15)
    { "BASS", 19.0f, 40, 64, false, 0.03f, 0.0060f, 0.022f, 1.5f, 0.84f, 0, 1 },
    { "TENOR", 17.5f, 48, 72, false, 0.035f, 0.0085f, 0.03f, 1.62f, 0.885f, 0, 1 },
    { "ALTO", 15.6f, 53, 77, false, 0.025f, 0.0018f, 0.012f, 1.82f, 0.865f, 0, 1 },
    { "SOPRANO", 14.6f, 60, 84, false, 0.022f, 0.0016f, 0.012f, 2.3f, 0.895f, 0, 1 },
    { "ROBOT", 17.5f, 36, 84, false, 0.0f, 0.0f, 0.0f, 1, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, true, false },   // a steady buzz, no vibrato, no drift
    { "WHISPER", 17.5f, 36, 84, false, 0.0f, 0.0f, 0.0f, 1, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, false, true }, // no voicing at all
    // the characters (roadmap 14.3): each keeps to its range
    { "CHILD", 12.0f, 60, 84, true, 0.07f, 0.010f, 0.06f, 0.5f, 1.1f, 0.2f, 0.75f }, // a short tract, high and light, little vibrato
    { "OLD MAN", 18.0f, 43, 64, true, 0.10f, 0.025f, 0.14f, 1.7f, 0.8f, 1.0f, 1 },  // breathy and rough, a slow wide wobble
    { "OLD WOMAN", 15.2f, 55, 77, true, 0.09f, 0.022f, 0.12f, 1.9f, 0.85f, 0.9f, 1 }, // a wide, quick-ish quaver, thin
    { "GIANT", 26.0f, 26, 48, true, 0.02f, 0.004f, 0.03f, 0.4f, 0.6f, 0.15f, 1 }, // the giant: a vast tract, two octaves down
    { "CHIPMUNK", 10.5f, 72, 91, true, 0.03f, 0.005f, 0.04f, 0.6f, 1.5f, 0, 1 },    // the tape sped up: a tiny tract, high
    { "DIVA", 14.2f, 62, 93, true, 0.04f, 0.005f, 0.04f, 2.2f, 1.05f, 0.1f, 1 },    // the opera: a wide, even vibrato, up high
    { "MONK", 18.5f, 38, 57, true, 0.03f, 0.005f, 0.04f, 0, 1, 0, 1 },             // the chant: low, steady, no vibrato
    // the doomed workstation's (roadmap, "The doomed workstation"; spec 21.7): Paul's names in the comments, ours on the panel
    //  name, cm, lo, hi, keep, breath, jitter, shimmer, vibD, vibR, wobble, gain; sharp, nasal, round, bounce, swoop, apart, cackle, speed, tail, fewest
    { "GHOST CHOIR", 15.0f, 52, 79, true, 0.14f, 0.006f, 0.05f, 0.8f, 0.7f, 0.3f, 1, 0, 0, 0.25f, 0, 0, 22, 0, 0.85f, 900, 3 },   // breath, detune, a slow drift apart, a long tail
    { "BREATHER", 21.0f, 33, 53, true, 0.40f, 0.012f, 0.08f, 0, 1, 0, 1, 0, 10, 0, 0, 0, 0, 0, 0.8f, 0, 1 },               // a masked breather, low
    { "GOBLINS", 10.0f, 67, 88, true, 0.05f, 0.020f, 0.10f, 0.6f, 1.8f, 0.3f, 1, 0, 30, 0, 0, 1.5f, 8, 0.7f, 1.6f, 0, 4 },   // small tracts, fast, many, cackling
    { "COCAINE", 16.5f, 55, 79, true, 0.0f, 0.004f, 0.03f, 0.5f, 1.6f, 0, 1, 30, 0, 0, 0, 0, 0, 0, 1.5f, 0, 1 },          // fast, tense, pushed sharp, no breath
    { "LUTEFISK", 17.0f, 50, 74, true, 0.04f, 0.010f, 0.06f, 1.2f, 1, 0.2f, 1, 0, 0, 0.5f, 2.0f, 0, 0, 0, 1.1f, 0, 1 },        // Paul's "Swedish cook": sing-song, rounded vowels, a bounce
    { "PRIMA SOW", 13.8f, 60, 91, true, 0.05f, 0.008f, 0.05f, 2.4f, 1, 0.2f, 1, 0, 60, 0, 0, 4.0f, 0, 0, 1, 0, 1 },       // Paul's "Mrs. Pig": a diva's vibrato and swoop through a snout
    { "POND TENOR", 16.0f, 50, 74, true, 0.03f, 0.010f, 0.06f, 0.8f, 1.2f, 0.1f, 1, 0, 70, 0, 0, 1.0f, 0, 0, 1, 0, 1 },     // Paul's "Kermie": a nasal frog tenor
    // the new voices (roadmap, Voices you design 2): each from a classic singer, its own values over it (V below)
    V("SCREAMER", VT_TENOR, [](VoiceTypeInfo& v) { v.len = 16.5f; v.lo = 52; v.hi = 79; v.keep = true; v.breath = 0.08f; v.jitter = 0.03f; v.shimmer = 0.15f; v.vibDepth = 0.3f; v.press = 1; v.growl = 40; v.gain = 0.9f; }),
    V("YELLER", VT_TENOR, [](VoiceTypeInfo& v) { v.len = 17; v.lo = 50; v.hi = 74; v.keep = true; v.breath = 0.05f; v.jitter = 0.015f; v.shimmer = 0.08f; v.vibDepth = 0.4f; v.press = 0.8f; v.sharp = 10; v.speed = 1.1f; }),
    V("SCATTER", VT_TENOR, [](VoiceTypeInfo& v) { v.len = 16.5f; v.lo = 50; v.hi = 77; v.keep = true; v.breath = 0.04f; v.vibDepth = 0.6f; v.speed = 1.8f; v.swoop = 2; v.flip = 0.8f; v.scat = true; }),
    V("CROONER", VT_BASS, [](VoiceTypeInfo& v) { v.len = 18.2f; v.lo = 43; v.hi = 67; v.keep = true; v.breath = 0.08f; v.vibDepth = 0.8f; v.vibRate = 0.75f; v.swoop = 1.5f; v.round = 0.15f; }),
    V("HOT LADY", VT_ALTO, [](VoiceTypeInfo& v) { v.len = 15.4f; v.lo = 52; v.hi = 76; v.keep = true; v.breath = 0.15f; v.vibDepth = 1.1f; v.vibRate = 0.9f; v.swoop = 1; v.round = 0.1f; v.speed = 0.9f; v.tail = 300; }),
    V("ENCHANTRESS", VT_SOPRANO, [](VoiceTypeInfo& v) { v.len = 14.8f; v.lo = 57; v.hi = 81; v.keep = true; v.breath = 0.1f; v.vibDepth = 1.3f; v.vibRate = 0.8f; v.wobble = 0.15f; v.swoop = 0.5f; v.round = 0.2f; v.apart = 6; v.tail = 1200; v.minSingers = 2; }),
    V("PERSIAN CAT", VT_ALTO, [](VoiceTypeInfo& v) { v.len = 15.8f; v.lo = 50; v.hi = 76; v.keep = true; v.breath = 0.12f; v.jitter = 0.01f; v.vibDepth = 0.9f; v.vibRate = 1.1f; v.flip = 2.5f; v.swoop = 0.8f; v.nasal = 15; }),
    V("BELTER", VT_ALTO, [](VoiceTypeInfo& v) { v.len = 15.4f; v.lo = 55; v.hi = 79; v.keep = true; v.breath = 0.02f; v.vibDepth = 1.4f; v.vibRate = 1.05f; v.press = 0.7f; }),
    V("FALSETTO", VT_TENOR, [](VoiceTypeInfo& v) { v.lo = 64; v.hi = 86; v.keep = true; v.breath = 0.18f; v.vibRate = 1.1f; v.round = 0.1f; v.gain = 0.9f; }),
    V("SOUL SHOUTER", VT_TENOR, [](VoiceTypeInfo& v) { v.len = 17.8f; v.lo = 48; v.hi = 72; v.keep = true; v.jitter = 0.012f; v.vibDepth = 1.3f; v.swoop = 2; v.press = 0.6f; v.growl = 25; }),
    V("YODELER", VT_TENOR, [](VoiceTypeInfo& v) { v.len = 17; v.lo = 50; v.hi = 79; v.keep = true; v.vibDepth = 0.6f; v.speed = 1.1f; v.flip = 5; }),
    V("THROAT SINGER", VT_BASS, [](VoiceTypeInfo& v) { v.len = 19; v.lo = 36; v.hi = 55; v.keep = true; v.breath = 0.02f; v.vibDepth = 0; v.press = 0.4f; v.whistle = 70; }),
    V("DEATH GROWL", VT_BASS, [](VoiceTypeInfo& v) { v.len = 20; v.lo = 33; v.hi = 57; v.keep = true; v.breath = 0.3f; v.jitter = 0.04f; v.shimmer = 0.25f; v.vibDepth = 0; v.press = 1; v.growl = 100; }),
    V("PUNK SNEER", VT_TENOR, [](VoiceTypeInfo& v) { v.len = 16.5f; v.lo = 50; v.hi = 74; v.keep = true; v.vibDepth = 0.2f; v.sharp = -15; v.nasal = 55; v.press = 0.6f; v.speed = 1.2f; }),
    V("CHANTEUSE", VT_ALTO, [](VoiceTypeInfo& v) { v.len = 15.2f; v.lo = 52; v.hi = 76; v.keep = true; v.breath = 0.07f; v.vibDepth = 1.6f; v.vibRate = 1.15f; v.round = 0.2f; v.nasal = 20; v.swoop = 0.6f; }),
    V("FLAMENCO", VT_TENOR, [](VoiceTypeInfo& v) { v.len = 16.8f; v.lo = 50; v.hi = 76; v.keep = true; v.breath = 0.06f; v.jitter = 0.014f; v.vibDepth = 0.8f; v.press = 0.5f; v.flip = 1.5f; v.growl = 10; }),
    V("BLUES MOAN", VT_BASS, [](VoiceTypeInfo& v) { v.len = 18; v.lo = 43; v.hi = 67; v.keep = true; v.breath = 0.1f; v.vibDepth = 1.2f; v.vibRate = 0.8f; v.swoop = 3; v.growl = 15; v.speed = 0.8f; v.tail = 500; }),
    V("LULLABY", VT_ALTO, [](VoiceTypeInfo& v) { v.len = 15.2f; v.lo = 55; v.hi = 76; v.keep = true; v.breath = 0.12f; v.vibDepth = 0.5f; v.vibRate = 0.8f; v.round = 0.3f; v.speed = 0.75f; v.gain = 0.85f; v.tail = 600; }),
    V("SNAP", VT_TENOR, [](VoiceTypeInfo& v) { v.len = 17; v.lo = 36; v.hi = 84; v.breath = 0.03f; v.jitter = 0; v.shimmer = 0.02f; v.vibDepth = 0; v.snap = true; }),
};
const VoiceTypeInfo& voiceTypeInfo(int vt) { return VOICE_TYPES[std::clamp(vt, 0, VT_COUNT - 1)]; }
float voiceTypeLen(int vt) { return voiceTypeInfo(vt).len; }

// a voice's values, by name (the JSON's "voice": the same names on the screen), with their ranges
namespace {
struct VoiceField { const char* key; float VoiceTypeInfo::*f; float lo, hi; };
const VoiceField VOICE_FIELDS[] = {
    { "len", &VoiceTypeInfo::len, 8, 30 }, { "breath", &VoiceTypeInfo::breath, 0, 1 }, { "jitter", &VoiceTypeInfo::jitter, 0, 0.1f },
    { "shimmer", &VoiceTypeInfo::shimmer, 0, 0.5f }, { "vibDepth", &VoiceTypeInfo::vibDepth, 0, 4 }, { "vibRate", &VoiceTypeInfo::vibRate, 0.2f, 3 },
    { "wobble", &VoiceTypeInfo::wobble, 0, 1 }, { "gain", &VoiceTypeInfo::gain, 0.1f, 2 }, { "sharp", &VoiceTypeInfo::sharp, -100, 100 },
    { "nasal", &VoiceTypeInfo::nasal, 0, 100 }, { "round", &VoiceTypeInfo::round, 0, 1 }, { "bounce", &VoiceTypeInfo::bounce, 0, 12 },
    { "swoop", &VoiceTypeInfo::swoop, 0, 12 }, { "apart", &VoiceTypeInfo::apart, 0, 100 }, { "cackle", &VoiceTypeInfo::cackle, 0, 1 },
    { "speed", &VoiceTypeInfo::speed, 0.25f, 4 }, { "tail", &VoiceTypeInfo::tail, 0, 4000 },
    { "press", &VoiceTypeInfo::press, 0, 1 }, { "growl", &VoiceTypeInfo::growl, 0, 100 }, { "whistle", &VoiceTypeInfo::whistle, 0, 100 }, { "flip", &VoiceTypeInfo::flip, 0, 7 },
    { "cubeReg", &VoiceTypeInfo::cubeReg, -24, 24 },
};
} // namespace
VoiceTypeInfo voiceFromJson(const Json& j, int vt) {
    VoiceTypeInfo v = voiceTypeInfo(vt);
    v.name = nullptr; // (its own: the screen keeps the name it was made from, voiceType)
    for (const VoiceField& f : VOICE_FIELDS) if (j[f.key].isNumber()) v.*(f.f) = clampf(float(j[f.key].num()), f.lo, f.hi);
    if (j["lo"].isNumber()) v.lo = std::clamp(int(j["lo"].integer()), 0, 127);
    if (j["hi"].isNumber()) v.hi = std::clamp(int(j["hi"].integer()), v.lo, 127);
    if (j["keep"].isNumber()) v.keep = j["keep"].num() != 0; // (true or false, or 1 or 0)
    if (j["buzz"].isNumber()) v.buzz = j["buzz"].num() != 0; // (true or false, or 1 or 0)
    if (j["unvoiced"].isNumber()) v.unvoiced = j["unvoiced"].num() != 0; // (true or false, or 1 or 0)
    if (j["snap"].isNumber()) v.snap = j["snap"].num() != 0;
    if (j["scat"].isNumber()) v.scat = j["scat"].num() != 0;
    if (j["fewest"].isNumber()) v.minSingers = std::clamp(int(j["fewest"].integer()), 1, 4);
    return v;
}
std::string voiceTypesJson() {
    Json a = Json::array();
    for (int i = 0; i < VT_COUNT; ++i) {
        const VoiceTypeInfo& v = VOICE_TYPES[i];
        Json o = Json::object();
        o.set("name", std::string(v.name));
        for (const VoiceField& f : VOICE_FIELDS) { char b[32]; std::snprintf(b, sizeof b, "%.7g", double(v.*(f.f))); o.set(f.key, std::strtod(b, nullptr)); } // (the float's short decimal: 0.03, not 0.0299999993)
        o.set("lo", v.lo); o.set("hi", v.hi); o.set("keep", v.keep ? 1 : 0); o.set("buzz", v.buzz ? 1 : 0); o.set("unvoiced", v.unvoiced ? 1 : 0); o.set("snap", v.snap ? 1 : 0); o.set("scat", v.scat ? 1 : 0);
        o.set("fewest", v.minSingers);
        a.push(o);
    }
    return a.dump();
}

// An older song's lyric (track.lyric, a word a note in the order they play) put onto its notes: the patterns in the
// order the song first plays them (the sections, then the rest; with no sections the current one first), each onset
// the next word, from track.word. A track whose notes already carry words keeps them.
// Flow track.lyric across all patterns in the order the song plays them (sections first, then current, then remaining).
// Patterns that already carry words/phonemes on any note are preserved (advancing the lyric cursor past their onsets),
// while blank patterns receive the continuing lyric syllables so later scenes never revert to "ah".
bool flowLyric(Track& tr, const Song& s, int t) {
    std::vector<TypedSyl> syls = splitLyric(tr.lyric, tr.lang, &s.pron);
    if (syls.empty()) {
        for (const auto& tok : lyricTokens(tr.lyric)) syls.push_back(TypedSyl { tok, "", 'R', false, tok });
    }
    if (syls.empty()) return false;
    std::vector<int> order;
    auto add = [&](int p) { if (p >= 0 && p < int(tr.patterns.size()) && std::find(order.begin(), order.end(), p) == order.end()) order.push_back(p); };
    for (const Section& x : s.sections) add(s.scenes[size_t(x.scene)].pats[t]);
    if (s.sections.empty()) add(tr.cur);
    for (int p = 0; p < int(tr.patterns.size()); ++p) add(p);
    const size_t n = syls.size();
    size_t k = size_t(tr.word) % n;
    bool changed = false;
    for (int p : order) {
        Pattern& P = tr.patterns[size_t(p)];
        std::vector<const NoteEv*> ns; ns.reserve(P.notes.size());
        for (const auto& e : P.notes) ns.push_back(&e);
        const auto onsets = onsetsOf(ns);
        bool hasWords = false;
        for (size_t i = 0; i < P.notes.size(); ++i) if (!P.w[i].empty() || !P.ph[i].empty()) { hasWords = true; break; }
        if (!hasWords) {
            for (const Sub& u : P.subs) for (const SubVar& v : u.vars) for (const auto& x : v.w) if (!x.empty()) { hasWords = true; break; }
        }
        if (hasWords) {
            k += onsets.size();
            continue;
        }
        for (const auto& on : onsets) {
            const TypedSyl& sy = syls[k % n];
            const size_t idx = size_t(on[0]);
            if (!sy.ph.empty()) P.ph[idx] = sy.ph.substr(0, 64);
            else if (!sy.w.empty()) P.w[idx] = sy.w.substr(0, 24);
            ++k;
            changed = true;
        }
    }
    return changed;
}

// a lyric that is church Latin (an older song had no language): one of the Mass's words in it
bool lyricIsLatin(const std::string& lyric) {
    static const char* const MARK[] = { "kyrie", "eleison", "christe", "gloria", "agnus", "dei", "deo", "sanctus", "dominus", "domine", "alleluia",
                                        "ave", "maria", "gratia", "requiem", "pater", "noster", "salve", "regina", "benedictus", "hosanna", "miserere",
                                        "nobis", "dona", "pacem", "excelsis", "laudamus", "credo", "spiritu" };
    for (const auto& w : lyricTokens(lyric)) { const std::string c = cleanWord(w); for (const char* m : MARK) if (c == m) return true; }
    return false;
}

void applyTypeDefaults(Op& o, int type) {
    o.type = type;
    switch (type) {
    case OP_PD: o.pos = 64; break;    // the DCW halfway
    case OP_PLUCK: o.pos = 90; break; // brightness
    case OP_DRUM: o.pos = 64; break;  // the circuit's own tone
    // the kinds of section 57 (ui/model.js M.OP_TYPE_DEFAULTS has the same)
    case OP_PHYS: o.pos = 64; o.posY = 40; break;
    case OP_ADD: o.pos = 64; break;
    case OP_SPECTRA: o.posY = 64; break;
    case OP_VECTOR: o.pos = 64; o.posY = 64; break;
    case OP_SPLICE: o.pos = 40; o.posY = 90; break;
    case OP_SHAPER: o.pos = 100; break;
    case OP_FORMANT: o.posY = 64; o.posZ = 64; break;
    case OP_CHAOS: o.pos = 30; break;
    case OP_FM6: o.pos = 64; o.posY = 64; std::copy(fmv::INIT6, fmv::INIT6 + fmv::LEN6, o.fm.begin()); o.fmLen = fmv::LEN6; break; // (section 70)
    case OP_FM4: o.pos = 64; o.posY = 64; std::copy(fmv::INIT4, fmv::INIT4 + fmv::LEN4, o.fm.begin()); o.fmLen = fmv::LEN4; break;
    case OP_PIANO: o.pos = 58; o.posY = 66; o.posZ = 60; o.damp = 54; o.snap = 54; break; // (Piano.h: each the table's own; DETUNE 12, dens 50 (the stretch), LID 0 are the defaults the song has)
    case OP_BRASS: o.pos = 90; o.posY = 64; o.posZ = 0; o.damp = 50; o.breath = 0; o.snap = 0; o.cons = 70; break; // (BRASS: Brass.cpp; a trumpet)
    case OP_GUITAR: o.pos = 64; o.posY = 64; o.posZ = 0; o.damp = 50; o.snap = 50; o.cons = 50; break; // (GUITAR: Guitar.cpp; each as the recordings were played, first position)
    case OP_STRUCK: o.pos = 64; o.posY = 64; o.posZ = 64; o.damp = 50; o.snap = 50; o.cons = 0; o.sub = 0; o.breath = 0; o.dens = 50; break; // (STRUCK: StruckKeys.cpp; each knob's middle is the instrument as measured)
    case OP_NET: o.pos = o.posY = o.posZ = 0; break; // (NET: a knob at nothing changes nothing)
    case OP_WILD: o.pos = 90; o.posY = 54; o.posZ = 16; o.dens = 0; o.detune = 40; o.damp = 10; o.cons = 9; o.breath = 10; o.snap = 0; o.sub = 0; break; // (WILD: Shout.cpp; one person says YEAH)
    case OP_HAND: o.pos = 64; o.posY = 64; o.posZ = 0; o.damp = 50; o.cons = 0; o.dens = 0; o.snap = 0; o.sub = 0; break; // (HAND: HandKind.cpp; strokes by key, as they are played)
    case OP_BUILT: o.pos = 64; o.posY = 64; o.posZ = 64; o.damp = 50; o.snap = 50; o.cons = 50; o.breath = 50; break; // (BUILT: each knob at its middle, which is the control at its description's value)
    case OP_WIND: o.pos = 104; o.posY = 40; o.posZ = 40; o.damp = 50; o.breath = 8; o.snap = 0; o.cons = 60; o.wave = 2; break; // (WIND: Reed.cpp; a tenor)
    default: break;
    }
}


namespace {
enum BindingTarget { First, Second, PatchField, Rack };
struct VoiceBinding {
    const char* control;
    const char* field;
    float low, high;
    BindingTarget target;
};

struct ModelVoice {
    const char* id;
    const char* family;
    const char* defaults;
    const char* voice;
    size_t first, count;
};

#include "ModelVoices.inc"

// Old embedded kits still have the complete oscillator in each zone.
// Upgrade only unchanged factory zones, leaving edited instruments and
// the song document alone. This runs while reading a patch, never at play.
bool sameDescription(const Json& a, const Json& b) {
    if (a.size() != b.size()) return false;
    if (a.isObject() && b.isObject()) {
        for (const auto& [key, value] : a.members())
            if (!b.has(key) || !sameDescription(value, b[key])) return false;
        return true;
    }
    if (a.isArray() && b.isArray()) {
        for (size_t i = 0; i < a.size(); ++i) if (!sameDescription(a[i], b[i])) return false;
        return true;
    }
    return a.dump() == b.dump();
}

std::string builtDescription(const Json& inst) {
    const auto& saved = inst["zones"];
    if (inst["instrument"].str() != "GM Drum Kit" || saved.size() != 47 || !saved.isArray() ||
        std::all_of(saved.items().begin(), saved.items().end(), [](const Json& z) { return z.has("player"); }))
        return inst.dump();
    static const Json kit = [] {
        for (const auto& m : modelVoices) if (std::string_view(m.id) == "gm-kit")
            return Json::parse(m.voice)["inst"];
        return Json{};
    }();
    Json copy = inst;
    auto& zones = copy.find("zones")->items();
    for (size_t i = 0; i < zones.size(); ++i) {
        const auto& current = kit["zones"][i];
        Json old = current;
        auto& fields = old.members();
        fields.erase(std::remove_if(fields.begin(), fields.end(), [](const auto& field) {
            return field.first == "struck" || field.first == "chokeGroup" || field.first == "player";
        }), fields.end());
        if (sameDescription(zones[i], old)) zones[i] = current;
    }
    return copy.dump();
}

// Control thread only. Resolve a named instrument to its factory settings
// and its records in the shared voice pool. Keep the authored song untouched.
// Explicit model controls override the patch defaults and use the same
// validation, envelopes and modulation destinations as the measured presets.
const ModelVoice* modelOf(const Json& instrument) {
    if (!instrument.isObject()) return nullptr;
    const auto& id = instrument["id"].str();
    const auto* def = std::lower_bound(std::begin(modelVoices), std::end(modelVoices), id,
        [](const ModelVoice& row, const std::string& key) { return row.id < key; });
    return def != std::end(modelVoices) && id == def->id && instrument["family"].str() == def->family ? def : nullptr;
}

bool readModelVoice(const Json& patch, Json& settings, Patch& p) {
    const Json& instrument = patch["instrument"];
    const auto* def = modelOf(instrument);
    if (!def) return false;
    // A layer, kit or alternate sound can require rebuilding the track
    // during a drag. Parse each immutable factory template only once.
    struct Factory { std::once_flag once; Json settings, source; };
    static Factory templates[std::size(modelVoices)];
    auto& factory = templates[def - modelVoices];
    std::call_once(factory.once, [&] {
        factory.settings = Json::parse(def->defaults);
        factory.source = Json::parse(def->voice);
    });
    settings = factory.settings;
    Json source = factory.source;
    for (const auto& [key, value] : patch.members()) settings.set(key, value);
    const Json& controls = instrument["controls"];
    for (size_t i = def->first; i < def->first + def->count; ++i) {
        const auto& binding = voiceBindings[i];
        const Json& value = controls[binding.control];
        if (!value.isNumber()) continue;
        const float v = clampf(float(value.num()), binding.low, binding.high);
        switch (binding.target) {
        case First: source.set(binding.field, v); break;
        case Second: source.find("second")->set(binding.field, v); break;
        case PatchField: settings.set(binding.field, v); break;
        case Rack: {
            const size_t k = size_t(binding.field[0] - '0');
            Json* rack = settings.find("rack");
            if (rack && rack->isArray() && k < rack->size()) rack->at(k) = v;
            break;
        }
        }
    }
    auto& voice = p.ops.front();
    voice = opFrom(source);
    if (source.has("second")) {
        p.ops[1] = opFrom(source["second"]);
        // Quartet and section presets have four independent players.
        if (source.has("extra")) {
            p.ops[2] = opFrom(source["extra"][0]);
            p.ops[3] = opFrom(source["extra"][1]);
        }
        p.algo = ALGO_LAYER;
    } else p.source = PatchVoice::Source::Direct;
    if (patch["modelVelocity"].isNumber()) voice.vel = clampf(num(patch, "modelVelocity", voice.vel), 0, 100);
    // GM tuning offsets belong to the program, independent of the eight performance controls.
    voice.fine += float(std::clamp(inum(patch, "tuningCents", 0), -100, 100));
    voice.tinkleBell = std::string_view(def->id) == "crotales" && inum(patch, "tinkleBell", 0);
    return true;
}
} // namespace

// The workstation expands family starters before sending a song. A remaining
// named patch must resolve here, or it would become four silent operators.
bool admittedInstrument(const Json& patch) {
    if (!patch.has("instrument")) return true;
    const auto& instrument = patch["instrument"];
    const auto* def = modelOf(instrument);
    const auto& controls = instrument["controls"];
    if (!def || instrument.members().size() != 3 || patch.has("ops") || patch.has("algo") || patch.has("n9Mat") || patch.has("n9Input") ||
        !controls.isObject() || controls.members().size() != def->count) return false;
    for (size_t i = def->first; i < def->first + def->count; ++i) {
        const auto& binding = voiceBindings[i];
        const auto& value = controls[binding.control];
        if (value.type() != Json::Type::Number || value.num() < binding.low || value.num() > binding.high ||
            std::floor(value.num()) != value.num()) return false;
    }
    return true;
}

Json modelPath(const Json& doc, const Json& path, ModelRange* range) {
    if (path.size() != 6 || path[3].str() != "instrument" || path[4].str() != "controls" ||
        path[2].str() != "patch" || path[size_t(0)].str() != "tracks") return {};
    const int t = path[1].integer(-1);
    if (t < 0 || t >= numTracks) return {};
    const auto& patch = doc["tracks"][size_t(t)]["patch"];
    const auto* def = modelOf(patch["instrument"]);
    if (!def) return {};
    for (size_t i = def->first; i < def->first + def->count; ++i) {
        const auto& b = voiceBindings[i];
        if (path[5].str() != b.control) continue;
        Json p = Json::array();
        p.push("tracks"); p.push(t); p.push("patch");
        if (range) *range = { b.low, b.high, 0 };
        if (b.target == Rack) {
            p.push("rack"); p.push(b.field[0] - '0');
        } else {
            if (b.target != PatchField) {
                p.push("ops"); p.push(b.target == Second ? 1 : 0);
                if (range && b.target == First && std::strcmp(b.field, "fine") == 0)
                    range->offset = float(std::clamp(inum(patch, "tuningCents", 0), -100, 100));
            }
            p.push(b.field);
        }
        return p;
    }
    return {};
}

static Patch readPatch(const Json& input, const std::shared_ptr<const regions::Map>& prior, const Json& edits, int track);
Patch patchFromJson(const Json& input) { return readPatch(input, {}, {}, -1); }
static Patch readPatch(const Json& input, const std::shared_ptr<const regions::Map>& prior, const Json& edits, int track) {
    Patch p;
    if (input.isObject()) {
        Json settings;
        const bool direct = readModelVoice(input, settings, p);
        const Json& j = direct ? settings : input;
        if (!direct) p.algo = std::clamp(inum(j, "algo", ALGO_LAYER), 0, numAlgos - 1);
        p.name = j["name"].str(p.name);
        if (j["sampler"].isObject()) p.sampler = regions::edited(j["sampler"],prior,edits,track);
        p.filter = std::clamp(inum(j, "filter", p.filter), 0, isd::FILTER_COUNT - 1);
        p.fshape = clampf(num(j, "fshape", 64), 0, 127);
        p.filter2 = std::clamp(inum(j, "filter2", 0), 0, isd::FILTER_COUNT - 1);
        p.cut2 = clampf(num(j, "cut2", 127), 0, 127); p.res2 = clampf(num(j, "res2", 0), 0, 127); p.fenv2 = clampf(num(j, "fenv2", 0), -127, 127);
        p.fshape2 = clampf(num(j, "fshape2", 64), 0, 127); p.push = clampf(num(j, "push", 0), -24, 24);
        { const Json& rk = j["rack"]; for (size_t i = 0; i < 12 && rk.isArray() && i < rk.size(); ++i) p.rack[i] = clampf(float(rk[i].num(50)), 0, 100); }
        p.rackCube = inum(j, "rackCube", 0) != 0;
        p.cut = num(j, "cut", 110); p.res = num(j, "res", 10); p.drive = num(j, "drive", 0);
        p.grit = inum(j, "grit", 0);
        p.keytrack = num(j, "keytrack", 30); p.fenv = num(j, "fenv", 0);
        p.menv = envFrom(j["menv"], p.menv);
        p.glide = std::max(0.f, num(j, "glide", 0));
        p.glideMode = std::clamp(inum(j, "glideMode", GM_ALWAYS), 0, 2);
        p.keep = std::clamp(inum(j, "keep", 0), 0, 1);
        p.priority = std::clamp(inum(j, "priority", KP_LAST), 0, 2);
        p.again = std::clamp(inum(j, "again", 0), 0, 1);
        p.voices = std::clamp(inum(j, "voices", 0), 0, numVoices);
        p.accent = clampf(num(j, "accent", 50), 0, 100);
        p.panMode = std::clamp(inum(j, "panMode", p.panMode), 0, 3);
        p.width = num(j, "width", p.width);
        p.bits = std::clamp(inum(j, "bits", 16), 8, 16);
        p.rate = std::clamp(inum(j, "rate", 0), 0, 3);
        { const Json& lw = j["law"]; p.law = lw.isString() ? (lw.str("") == "COMPAND" ? 1 : 0) : std::clamp(inum(j, "law", 0), 0, 1); }
        p.crush = clampf(num(j, "crush", 0), 0, 127); p.age = clampf(num(j, "age", 0), 0, 127); p.level = num(j, "level", 90); // (the screen's 0..127)
        p.gain = clampf(num(j, "gain", p.gain), -24, 24); // ---- MXA-88 hook
        p.note = inum(j, "note", 60); p.choke = inum(j, "choke", 0);
        p.board = clampf(num(j, "board", 0), 0, 100);
        p.sympathy = clampf(num(j, "sympathy", p.sympathy), 0, 100);
        p.hammerNoise = clampf(num(j, "hammerNoise", 0), 0, 100);
        p.micPair = std::clamp(inum(j, "micPair", 0), 0, 1);
        p.micLX = clampf(num(j, "micLX", 27), 0, 100);
        p.micLY = clampf(num(j, "micLY", 62), 0, 100);
        p.micRX = clampf(num(j, "micRX", 73), 0, 100);
        p.micRY = clampf(num(j, "micRY", 62), 0, 100);
        p.micHeight = clampf(num(j, "micHeight", 32), 0, 100);
        p.micPattern = std::clamp(inum(j, "micPattern", 1), 0, 2);
        p.handling = clampf(num(j, "handling", p.handling), 0, 100);
        p.player = clampf(num(j, "player", p.player), 0, 100);
        p.slop = clampf(num(j, "slop", p.slop), 0, 100);
        padStripFrom(j["strip"], p.strip); // ---- the MXA-88 desk: a pad's strip (section 35)
        const Json& sp = j["speech"];
        if (sp.isObject()) p.speech = { num(sp, "rate", 100), num(sp, "size", 100), num(sp, "vib", 30), num(sp, "glide", 35) };
        const auto& mix=j["materialMix"];
        const bool cube=!direct && j["material"].isArray() && j["material"].size()==material::Count && mix.isArray() && (mix.size()==material::MixCount || mix.size()==13);
        const int operation=cube ? inum(j,"materialMode",1) : 0;
        const bool physical=operation==5;
        p.body.anchored=operation>0 && operation<5;
        p.body.mix[material::PickupPoint]=.25f;
        if(cube) for(size_t k=0;k<mix.size();++k)p.body.mix[k]=clampf(float(mix[k].num(0)),0,1);
        if(p.body.anchored){
            p.algo=ALGO_LAYER;
            for(size_t k=0;k<16;++k)p.body.origin[k]=float(j["materialOrigin"][k].num(j["material"][k+3].num(0)));
        }
        // The source descriptions remain in the document for editing. A
        // physical point compiles to just one operator, with no corner DSP.
        if (physical) {
            auto& op=p.ops[0];
            op.type=OP_PHYS;
            op.wave=material::ModelIndex;
            op.env=Env(1,100,100,270);
            op.vel=20;
            p.algo=ALGO_LAYER;
            p.body.physical=true;
        } else if (!direct) for (int k = 0; k < (p.body.anchored?1:numOps); ++k) p.ops[size_t(k)] = opFrom(j["ops"][size_t(k)], p.name);
        const Op& first = p.ops.front();
        if (first.type == OP_PIANO && first.wave == piano::UprightWave && !j.has("sympathy"))
            p.sympathy = 30;
        for (int k = 0; k < 4; ++k) p.lfo[size_t(k)] = lfoFrom(j["lfo"][size_t(k)], k);
        for (int k = 0; k < int(p.mod.size()); ++k) {
            const Json& r = j["mod"][size_t(k)];
            if (!r.isObject()) continue;
            Route& q = p.mod[size_t(k)];
            q.src = std::clamp(inum(r, "src", 0), 0, numModSrcs - 1);
            q.via = std::clamp(inum(r, "via", 0), 0, numModSrcs - 1);
            q.amt = num(r, "amt", 0);
            const Json& d = r["dst"]; // a name (Dests.h), or an old number (M.MOD_DSTS)
            q.dst = d.isString() ? std::max(0, destIndex(d.str())) : destOfNumber(std::clamp(d.integer(0), 0, numModDsts - 1));
            q.code = destAt(q.dst).code;
        }
        for (const Route& r : p.mod)
            if (r.amt != 0 && r.dst != 0)
                for (int s : { r.src, r.via }) if (s == MS_LFO3 || s == MS_LFO4) p.lfoUsed[s - MS_LFO3 + 2] = true;
        if (direct) {
            p.cost = patchCost(p);
            return p;
        }
        p.drv = drvFrom(j["drv"]); // ---- the music driver (section 24)
        if (!physical && !p.body.anchored) p.chip = chipFrom(j["chip"]); // ---- CHIP (section 63)
        for (const auto& pj : j["paths"].items()) { // (docs/CUBE.md part two) its paths: {places: [{x, y, z, time, sync, smooth}], loop, rel}
            if (p.npaths >= numPaths) break;
            Path& q = p.paths[size_t(p.npaths++)];
            if (!pj.isObject()) continue;
            for (const auto& pl : pj["places"].items()) {
                if (q.n >= pathMax || !pl.isObject()) continue;
                Place& g = q.pl[size_t(q.n++)];
                g.p[0] = clampf(num(pl, "x", 0), 0, 127); g.p[1] = clampf(num(pl, "y", 0), 0, 127); g.p[2] = clampf(num(pl, "z", 0), 0, 127);
                g.time = clampf(num(pl, "time", 400), 0, 600000);
                g.sync = std::clamp(inum(pl, "sync", 0), 0, 12);
                g.smooth = inum(pl, "smooth", 0) ? 1 : 0;
            }
            q.loop = std::clamp(inum(pj, "loop", -1), -1, q.n - 1);
            q.rel = std::clamp(inum(pj, "rel", -1), -1, q.n - 1);
            q.free = inum(pj, "free", 0) ? 1 : 0;
        }
        const auto& body = j["material"];
        if (body.isArray() && body.size() == material::Count) {
            p.body.on = !physical;
            for (size_t k=0;k<body.size();++k)
                p.body.values[k] = clampf(float(body[k].num(0)),0.f,100.f);
        }
        p.n9Mat = {};
        p.n9MatAny = false;
        p.n9Input = {};
        // (a connection turned down to nothing is kept where a route opens it: OP B FROM A)
        auto routed = [&](int src, int dst) {
            for (const Route& r : p.mod) {
                const DestDef& d = destAt(r.dst);
                if (r.src > 0 && r.amt != 0 && d.field == F_OP_FROM && d.op == dst && d.sub == src) return true;
            }
            return false;
        };
        for (bool external : {false, true}) {
            if ((physical || p.body.anchored) && !external) continue;
            const auto& rows = j[external ? "n9Input" : "n9Mat"];
            if (!rows.isArray()) continue;
            for (const auto& entry : rows.items()) {
                if (!entry.isArray() || entry.items().size() < 4) continue;
                const int src = int(entry[0].integer(-1)), dst = int(entry[1].integer(-1));
                if (src < 0 || src >= (external ? numTracks : numOps) || dst < 0 || dst >= numOps) continue;
                const int mode = std::clamp(int(entry[2].integer(0)), 0, N9P_COUNT - 1);
                const float amt = clampf(float(entry[3].num(0)), -100.f, 100.f);
                if (external) p.n9Input[size_t(dst)].track = src; // (a rack hears it with no route: Synth.cpp, TRACK IN)
                if ((!external && src == dst) || mode <= 0 || (std::fabs(amt) <= 0.5f && (external || !routed(src, dst)))) continue;
                const N9Patch route { uint8_t(mode), amt };
                if (external) p.n9Input[size_t(dst)] = {src, route};
                else p.n9Mat[size_t(src)][size_t(dst)] = route;
                p.n9MatAny = true;
            }
        }
    } else {
        p.lfo[1] = lfoFrom(Json(), 1);
    }
    p.cost = patchCost(p);
    return p;
}

int insertModes(int) { return 2; }
int insertTypeIndex(const std::string& name) {
    for (int i = 0; i < INS_COUNT; ++i) if (name == INSERT_NAMES[i]) return i;
    return INS_OFF;
}


// a patch of units, TEXT, whose wave cubes and drones say which waves they read (UnitCube.cpp, UnitDrone.cpp): each name looked up, an
// operator's way or a drone's (which knows no waves of the song), and the mark of what was found put beside it. The same text for the same waves: nothing of the patch is made again
static std::shared_ptr<const std::string> netWaves(const std::shared_ptr<const std::string>& text, const std::function<const WaveSet*(const std::string&, bool)>& find) {
    if (!text || (text->find("\"wavecube\"") == std::string::npos && text->find("\"dronelab\"") == std::string::npos)) return text;
    using Names = std::vector<std::pair<std::string, bool>>; // (true: a drone's)
    struct Done { std::shared_ptr<const std::string> from, to; Names names; std::vector<std::string> marks; };
    static std::mutex mu; static std::vector<Done> done;
    const std::lock_guard<std::mutex> lock(mu);
    const auto marksOf = [&](const Names& names) { std::vector<std::string> m; for (const auto& n : names) { const WaveSet* w = find(n.first, n.second); m.push_back(w != nullptr ? keepSet(*w) : std::string()); } return m; };
    for (Done& d : done) if (d.from == text || *d.from == *text) { const auto m = marksOf(d.names); if (m == d.marks) return d.to; }
    Done d; d.from = text; bool ok = false; Json j = Json::parse(*text, &ok); if (!ok) return text;
    const std::function<void(Json&, int)> patch = [&](Json& p, int deep) {
        if (Json* c = p.find("cube"); c != nullptr && c->isArray()) for (Json& q : c->items()) patch(q, deep);
        Json* l = p.find("slots"); if (l == nullptr || !l->isArray()) return;
        for (Json& q : l->items()) {
            Json* c = q.isObject() ? q.find("config") : nullptr; if (c == nullptr || !c->isObject()) continue;
            if (q["unit"].str("") == "nest" && deep < 4) { patch(*c, deep + 1); continue; }
            const auto look = [&](const std::string& name, bool drones) { d.names.push_back({ name, drones }); d.marks.push_back(marksOf({ d.names.back() })[0]); return d.marks.back(); };
            if (q["unit"].str("") == "wavecube") c->set("at", look((*c)["set"].str(""), false));
            if (q["unit"].str("") != "dronelab") continue;
            Json at = Json::object(); const auto spec = drone::read((*c)["drone"].str(""));
            for (const drone::Spec* e = spec.get(); e != nullptr; e = e->from.get()) {
                for (const auto& name : e->cube) at.set(name, look(name, true));
                for (const auto& f : e->lfo) if (f.shape == LFO_CUBE) at.set(f.table, look(f.table, true));
            }
            c->set("at", at);
        }
    };
    patch(j, 0); d.to = std::make_shared<const std::string>(j.dump());
    if (done.size() >= 64) done.erase(done.begin());
    done.push_back(d); return d.to;
}

static void tablePass(Song& s, const TableRom* rom, RomNeeds* need) {
    auto find = [&](const std::string& name) -> const WaveSet* {
        for (const auto& t : s.tables) if (t.name == name && t.frames > 0) return &t;
        // Closed-form LFO shapes are built into the engine.
        if (need && name != "LFO SHAPES") need->tables = true;
        if (rom != nullptr) {
            if (const WaveSet* w = rom->find(name)) { w->ensure(); return w; } // (a card's set: worked out now, once)
            if (!rom->sets.empty()) { rom->sets[0].ensure(); return &rom->sets[0]; }
        }
        return nullptr;
    };
    // (52, LIVE) a TABLE switched LIVE whose set was printed from a design that may run so: that design's program
    auto live = [&](Op& o) {
        const int d = o.type == OP_TABLE && o.live && o.tab != nullptr ? o.tab->design : -1;
        o.liveProg = d >= 0 && d < int(s.waves.size()) && mc::liveOk(s.waves[size_t(d)]) ? d : -1;
    };
    // (docs/CUBE.md) a TABLE on a generated set that stands still on a frame is that oscillator: it plays as the OSC or
    // the PD operator it names, on the lanes, one slot. Nothing may move its X: no morph, no route, no lane
    // (docs/CUBE.md part two) what moves an operator's axis a (0 X, 1 Y, 2 Z): the voice's TABLE X/Y/Z (code 5, 21, 22)
    // and its own OP n TABLE X/Y/Z and ORIGIN X/Y/Z, by a route or a lane (own: those last only; the voice's TABLE Y
    // moves a lowered oscillator's width as it moves the cube's)
    auto moves = [&](const Patch& P, const Track& tr, int k, int a, bool own) {
        static const int CODE[3] = { 5, 21, 22 }, LANE[3] = { LD_TABLEX, LD_TABLEY, LD_TABLEZ };
        auto hits = [&](int d) {
            const DestDef& D = destAt(d);
            return (!own && D.code == CODE[a]) || ((D.field == F_OP_X + a || D.field == F_OP_OX + a) && D.op == k);
        };
        for (const auto& r : P.mod) if (r.src != 0 && r.amt != 0 && hits(r.dst)) return true;
        for (const auto& p : tr.patterns) for (const auto& l : p.lanes) if ((!own && l.dst == LANE[a]) || (l.dst == LD_DEST && hits(l.dest))) return true;
        return false;
    };
    auto lower = [&](Op& o, const Patch& P, const Track& tr) {
        o.gen = o.type == OP_TABLE && o.tab != nullptr ? o.tab->gen : 0;
        if (o.gen == GEN_NONE || o.live || o.morph.on) return;
        // (a path drives it; an axis wrapped, a circle, not a line; the chip's cube registers set its point)
        if (o.drive > 0 || o.wrap) return;
        if (P.chip.on && (P.chip.mac[MAC_CUBE].n > 0 || P.chip.mac[MAC_CUBEY].n > 0 || P.chip.mac[MAC_CUBEZ].n > 0)) return;
        const int k = int(&o - P.ops.data());
        if (moves(P, tr, k, 0, false) || moves(P, tr, k, 1, true)) return;
        // (its origin, standing still, is where it stands; STEP stands on the nearest shape)
        const bool step = o.rule == RULE_STEP || (P.chip.on && P.chip.step);
        const float px = clampf(o.pos + o.origin[0], 0, 127), py = clampf(o.posY + o.origin[1], 0, 127), pz = clampf(o.posZ + o.origin[2], 0, 127);
        const float span = float(std::max(1, o.tab->dims[0]) - 1), x = px / 127 * span, f = std::round(x);
        if (!step && std::fabs(x - f) > genSnap) return;
        static const int WV[2][4] = { { W_SINE, W_TRIANGLE, W_SAW, W_PULSE }, { W_TRISAW, W_PULSESAW, W_PULSETRI, W_PTS } };
        const int fr = int(f);
        if (o.gen == GEN_NOISE) { // on its wave, and Z on one of the four and still: that oscillator. The noise is worked out where it is
            if (fr != 1) return;
            if (moves(P, tr, k, 2, false)) return;
            const float z = pz / 127 * 3, zf = std::round(z);
            if (!step && std::fabs(z - zf) > genSnap) return;
            static const int BW[4] = { W_SINE, W_TRIANGLE, W_SAW, W_PULSE };
            o.type = OP_OSC; o.wave = BW[std::clamp(int(zf), 0, 3)]; o.pw = 50; o.gen = GEN_NONE; return;
        }
        if (o.gen == GEN_PD) { o.type = OP_PD; o.wave = std::clamp(fr, 0, int(PD_COUNT) - 1); o.pos = py; }
        else { o.type = OP_OSC; o.wave = WV[o.gen - 1][std::clamp(fr, 0, 3)]; o.pw = genWidth(py) * 100; }
        o.lowY = true;
        o.gen = GEN_NONE;
    };
    // (docs/CUBE.md) CHIP RAM: the sound's own chip's wave RAM as a set, a frame a wave, its 32 steps held (a row along X)
    s.chipSets.clear();
    auto chipRam = [&](Patch& P) {
        const WaveSet* made = nullptr;
        for (auto& o : P.ops) if (o.type == OP_TABLE && o.table == "CHIP RAM") {
            if (made == nullptr) {
                const int nw = std::clamp(P.chip.nw, 1, wramWaves);
                std::vector<std::vector<float>> fr;
                for (int w = 0; w < nw; ++w) { std::vector<float> f(256); for (int i = 0; i < 256; ++i) f[size_t(i)] = (float(P.chip.wram[size_t(w)][size_t(i / 8)]) - 7.5f) / 7.5f; fr.push_back(std::move(f)); }
                const int d[3] = { nw, 1, 1 };
                s.chipSets.push_back(makeWaveSet("CHIP RAM", "CHIP", fr, d));
                made = &s.chipSets.back();
            }
            o.tab = made;
        }
    };
    // (an LFO reads a set as stored: of one that is made for that, only its frames are worked out)
    auto slow = [&](const std::string& name) -> const WaveSet* {
        if (rom != nullptr && name.compare(0, 4, "LFO ") == 0) if (const WaveSet* w = rom->find(name)) { w->ensureRaw(); return w; }
        return find(name);
    };
    const auto either = [&](const std::string& name, bool drones) -> const WaveSet* {
        if (!drones) return find(name);
        if (need) need->tables = true;
        if (rom == nullptr || rom->sets.empty()) return nullptr;
        const WaveSet* w = rom->find(name); if (w == nullptr) w = &rom->sets[0]; w->ensure(); return w; };
    const auto nets = [&](Patch& P) { for (auto& o : P.ops) if (o.type == OP_NET) {
        o.net = netWaves(o.net, either);
        if (o.netTurn) { auto l = std::make_shared<std::vector<std::shared_ptr<const std::string>>>(*o.netTurn); for (auto& q : *l) q = netWaves(q, either); o.netTurn = l; }
    } };
    for (auto& tr : s.tracks) {
        for (int g = 0; g <= int(tr.sounds.size()); ++g) { nets(tr.sound(g)); for (auto& p : tr.kitOf(g)) nets(p); }
        for (auto& l : tr.layers) nets(l.patch);
        for (auto& d : tr.sounds) for (auto& l : d.layers) nets(l.patch);
        for (auto& x : tr.inserts) if (x.type == INS_USER) x.net = netWaves(x.net, either);
    }
    for (auto& g : s.buses) for (auto& x : g.inserts) if (x.type == INS_USER) x.net = netWaves(x.net, either);
    const auto resolveDrone = [&](InsertSlot& x) {
        if (!x.drone) return;
        if (need) need->tables = true;
        else x.drone = drone::resolve(*x.drone, rom);
    };
    for (auto& tr : s.tracks) for (auto& x : tr.inserts) resolveDrone(x);
    for (auto& g : s.buses) for (auto& x : g.inserts) resolveDrone(x);
    for (auto& tr : s.tracks)
        for (int g = 0; g <= int(tr.sounds.size()); ++g) {
            for (auto& l : tr.sound(g).lfo) l.tab = l.shape == LFO_CUBE ? slow(l.table) : lfoPlace(l.shape) >= 0 ? find("LFO SHAPES") : nullptr; // (a CUBE LFO's set; a closed form's, LFO SHAPES, for its SHAPE routes)
            for (auto& p : tr.kitOf(g)) for (auto& l : p.lfo) l.tab = l.shape == LFO_CUBE ? slow(l.table) : lfoPlace(l.shape) >= 0 ? find("LFO SHAPES") : nullptr;
            for (auto& o : tr.sound(g).ops) if (o.type == OP_TABLE || (o.type == OP_VOICE && o.glottis == 1)) { o.tab = find(o.table); live(o); lower(o, tr.sound(g), tr); }
            for (auto& p : tr.kitOf(g)) for (auto& o : p.ops) if (o.type == OP_TABLE || (o.type == OP_VOICE && o.glottis == 1)) { o.tab = find(o.table); live(o); lower(o, p, tr); }
            for (auto& o : tr.sound(g).ops) if (o.type == OP_VECTOR || (o.type == OP_SPECTRA && (o.wave == 5 || o.wave == 7))) o.tab = find(o.table); // (section 57: VECTOR's sources are a set's frames; 57.11: CROSS and WAVE PARTICLES)
            for (auto& p : tr.kitOf(g)) for (auto& o : p.ops) if (o.type == OP_VECTOR || (o.type == OP_SPECTRA && (o.wave == 5 || o.wave == 7))) o.tab = find(o.table);
            chipRam(tr.sound(g)); for (auto& p : tr.kitOf(g)) chipRam(p); // (after the sets by name: a chip's own RAM)
            for (const auto& L : tr.layersOf(g)) if (L.type == OP_TABLE || (L.type == OP_VOICE && tr.sound(g).ops[size_t(L.op)].glottis == 1)) { Op& o = tr.sound(g).ops[size_t(L.op)]; o.tab = find(o.table); live(o); } // (OFF in the track's patch)
        }
    // CUBE (section 47): a VOICE whose singers sing it reads the SUNG VOWEL CUBE (on the VOICES card), by its name only
    const WaveSet* sung = nullptr;
    if (rom != nullptr) if (const WaveSet* w = rom->find("SUNG VOWEL CUBE"); w != nullptr && w->frames > 0) sung = w;
    auto cube = [&](Op& o) {
        if (o.type != OP_VOICE) return;
        bool on = o.engine == 3;
        for (int i = 0; i < 4; ++i) on = on || o.seng[i] == 3;
        if (on && need) need->tables = true;
        if (on && sung != nullptr) sung->ensure();
        o.cube = on ? sung : nullptr;
    };
    for (auto& tr : s.tracks)
        for (int g = 0; g <= int(tr.sounds.size()); ++g) {
            for (auto& o : tr.sound(g).ops) cube(o);
            for (auto& p : tr.kitOf(g)) for (auto& o : p.ops) cube(o);
        }
    for (auto& tr : s.tracks) refreshLayers(tr);
}

void resolveTables(Song& s, const TableRom* rom) { tablePass(s, rom, nullptr); }

void tableNeeds(Song& song, RomNeeds& needs) { tablePass(song, nullptr, &needs); }

std::vector<int> notesWritten(const std::string& s, size_t most) {
    std::vector<int> out;
    if (s.empty() || s[0] != '0') return out;
    const char* p = s.c_str();
    double last = -1;
    while (*p) {
        char* end = nullptr;
        const double v = std::strtod(p, &end);
        if (end == p || !(v > last) || v > 48 || out.size() >= most || (*end && *end != ' ')) return {};
        last = v;
        const int k = int(std::floor(v + 0.5)); // (between two keys: the nearest, the upper of two; ui/model.js keyOf)
        if (out.empty() || k > out.back()) out.push_back(k);
        p = end;
        while (*p == ' ') ++p;
    }
    return out;
}

std::vector<int> scaleSteps(const std::string& name) {
    if (!name.empty() && name[0] == '0') {
        std::vector<int> own = notesWritten(name, 48);
        while (!own.empty() && own.back() > 11) own.pop_back();
        if (!own.empty()) return own;
    }
    static const std::map<std::string, std::vector<int>> scales = {
        { "MAJOR", { 0, 2, 4, 5, 7, 9, 11 } }, { "MINOR", { 0, 2, 3, 5, 7, 8, 10 } }, { "DORIAN", { 0, 2, 3, 5, 7, 9, 10 } },
        { "PHRYGIAN", { 0, 1, 3, 5, 7, 8, 10 } }, { "LYDIAN", { 0, 2, 4, 6, 7, 9, 11 } }, { "MIXOLYDIAN", { 0, 2, 4, 5, 7, 9, 10 } },
        { "HARMONIC MIN", { 0, 2, 3, 5, 7, 8, 11 } }, { "PENTA MAJOR", { 0, 2, 4, 7, 9 } }, { "PENTA MINOR", { 0, 3, 5, 7, 10 } },
        { "BLUES", { 0, 3, 5, 6, 7, 10 } }, { "HIJAZ", { 0, 1, 4, 5, 7, 8, 10 } },
        // the Persian dastgahs' modes (PERSIAN CAT's: their koron, three quarters of a tone, is the tuning's, D.TUNINGS)
        { "SHUR", { 0, 1, 3, 5, 7, 8, 10 } }, { "HOMAYUN", { 0, 1, 4, 5, 7, 8, 10 } }, { "CHAHARGAH", { 0, 1, 4, 5, 7, 8, 11 } }, { "PELOG", { 0, 1, 3, 7, 8 } },
        { "CHROMATIC", { 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11 } },
    };
    auto it = scales.find(name);
    return it != scales.end() ? it->second : scales.at("MAJOR");
}

// Each bus after what plays into it or sends to it, and otherwise in their own order. A circle is cut where the first of what is
// left in it stands. No allocation: the audio thread asks again when a send is opened as the song plays
void Song::orderBuses() {
    uint32_t into[numBuses] = {}, left = nBuses > 0 ? (nBuses >= 32 ? ~0u : (1u << nBuses) - 1) : 0; // (into: what each one waits for)
    for (int b = 0; b < nBuses; ++b) {
        const MixBus& from = buses[size_t(b)];
        for (int k = 0; k < nBuses; ++k) if (k != b && (from.sends[k] > 0 || from.out == k + 1)) into[k] |= 1u << b;
    }
    for (const SongLane& l : autos) for (const auto& w : l.ways) if (laneOpensSend(w.to)) into[w.to.b] |= 1u << w.to.a; // (a lane may open it)
    for (int at = 0; at < nBuses; ++at) {
        int next = -1;
        for (int b = 0; b < nBuses && next < 0; ++b) if (((left >> b) & 1) && !(into[b] & left)) next = b;
        for (int b = 0; b < nBuses && next < 0; ++b) if ((left >> b) & 1) next = b;
        busOrder[at] = next; busAt[next] = at;
        left &= ~(1u << next);
    }
    for (int b = nBuses; b < numBuses; ++b) { busOrder[b] = b; busAt[b] = b; }
}

int insertCost(const Song& s, const InsertSlot& is) {
    if (is.type == INS_USER) return is.prog >= 0 && is.prog < int(s.micro.size()) && s.micro[size_t(is.prog)].ok ? s.micro[size_t(is.prog)].cost : 0;
    if (isLab(is.type)) return lab::cost(is.type, is.p);
    return is.type >= 0 && is.type < INS_COUNT ? INS_COST[is.type] : 0; // (INS_TEST_DELAY, past the tables: none)
}

int dspLoad(const Song& s, int* bypassed) {
    int load = 0, off = 0;
    const int cap = effectsPool(s);
    for (int g = 0; g < s.nBuses && g < numBuses; ++g) {
        const MixBus& G = s.buses[size_t(g)];
        for (const InsertSlot& is : G.inserts) if (is.on && is.type != INS_OFF) load += insertCost(s, is);
    }
    for (const InsertSlot& is : s.mix.inserts) if (is.on && is.type != INS_OFF) load += insertCost(s, is);
    for (int t = 0; t < s.nTracks; ++t)
        for (const InsertSlot& is : s.tracks[size_t(t)].inserts) {
            const bool on = is.on && is.type != INS_OFF;
            const int c = on ? insertCost(s, is) : 0;
            is.fits = load + c <= cap;
            if (on && !is.fits) ++off;
            if (is.fits) load += c;
        }
    if (bypassed) *bypassed = off;
    return load;
}


namespace {
// a track's patch and kit (songFromJson, and an edit to a patch alone: patchesFromJson)
void readKit(std::vector<Patch>& kit, const Patch& patch, const Json& kj, int pads) {
    kit.clear();
    if (kj.isArray())
        for (const auto& pj : kj.items()) kit.push_back(patchFromJson(pj));
    while (kit.size() < size_t(pads)) { // a drum track without a kit plays its patch on every pad
        Patch p = patch;
        p.note = 36 + int(kit.size());
        kit.push_back(p);
    }
    kit.resize(size_t(pads));
}
void readTrackPatch(Track& tr, const Json& tj, int key, const std::string& scale, int slots, const Json& edits, int track) { // slots: song.limits', 0 free
    tr.plucks = {}; // (made again: pluckStrings)
    tr.patch = readPatch(tj["patch"],tr.patch.sampler,edits,track);
    // the kit's length: its longest kit's (its own, its sounds'), so a note plays the same pad whichever of them sounds
    int pads = std::clamp(int(tj["kit"].size()), minPads, maxPads);
    if (tr.mode == MODE_DRUMS) for (const auto& pj : tj["sounds"].items()) if (pj["kit"].isArray()) pads = std::clamp(int(pj["kit"].size()), pads, maxPads);
    if (tr.mode == MODE_DRUMS) readKit(tr.kit, tr.patch, tj["kit"], pads);
    else std::vector<Patch>().swap(tr.kit); // (a song may keep one from when the track was drums: it is read when it is again)
    // sounds (section 22): a patch, or on a drum track a kit (its patch the first pad's, as a kit preset's)
    tr.sounds.clear();
    for (const auto& pj : tj["sounds"].items()) {
        if (!pj.isObject() || int(tr.sounds.size()) >= Track::maxSounds) continue;
        Track::Sound g;
        g.name = pj["name"].str("SOUND");
        g.patch = pj["patch"].isObject() ? patchFromJson(pj["patch"]) : tr.patch;
        if (tr.mode == MODE_DRUMS && pj["kit"].isArray()) readKit(g.kit, g.patch, pj["kit"], pads);
        else g.kit = tr.kit;
        tr.sounds.push_back(std::move(g));
    }
    if (slots > 0) { // (the operators past the limit: none, and not paid for)
        auto cut = [&](Patch& P) { for (int k = slots; k < numOps; ++k) P.ops[size_t(k)] = Op(); P.cost = patchCost(P); };
        cut(tr.patch); for (Patch& P : tr.kit) cut(P);
        for (auto& g : tr.sounds) { cut(g.patch); for (Patch& P : g.kit) cut(P); }
    }
    readLayers(tr, tj, key, scale);
}
// what a track keeps of its patch as written (a perform move goes from there), and the DECAY macro over it
void trackBases(Track& tr) {
    tr.baseGlide = tr.patch.glide;
    tr.baseLevel = tr.level; tr.basePan = tr.pan; tr.baseDecay = tr.decay;
    for (int k = 0; k < numBuses; ++k) tr.baseSends[k] = tr.sends[k];
    for (int g = 0; g <= int(tr.sounds.size()); ++g)
        for (int k = 0; k <= tr.kitPads(); ++k) {
            const Patch& P = k == 0 ? tr.sound(g) : tr.kitOf(g)[size_t(k - 1)];
            Track::Base& b = tr.basesOf(g)[k];
            for (int o = 0; o < numOps; ++o) { b.d[o] = P.ops[size_t(o)].env.d; b.r[o] = P.ops[size_t(o)].env.r; }
            b.md = P.menv.d; b.mr = P.menv.r; b.drive = P.drive; b.fenv = P.fenv; b.cut = P.cut; b.res = P.res;
            for (int o = 0; o < numOps; ++o) { b.s[o] = P.ops[size_t(o)].env.s; b.py[o] = P.ops[size_t(o)].posY; b.damp[o] = P.ops[size_t(o)].damp; }
        }
    applyDecay(tr);
    refreshLayers(tr);
}
} // namespace

void clipsFromJson(Track& tr, const Json& cj) {
    tr.clips.clear();
    for (const auto& c : cj.items()) {
        if (!c.isObject() || tr.clips.size() >= size_t(Track::maxClips)) continue;
        Clip k;
        k.media = int(c["media"].integer(-1));
        k.at = std::max(0.0, c["at"].num(0));
        k.from = std::max(0L, long(c["from"].num(0)));
        k.len = std::max(0L, long(c["len"].num(0)));
        k.loops = std::clamp(int(c["loops"].integer(1)), 1, 64);
        k.fadeIn = std::max(0L, long(c["fadeIn"].num(0)));
        k.fadeOut = std::max(0L, long(c["fadeOut"].num(0)));
        k.gain = clampf(float(c["gain"].num(0)), -60, 24);
        k.lock = c["lock"].integer(1) ? 1 : 0;
        k.bpm = bpmIn(c["bpm"].num(120));
        k.mute = c["mute"].integer(0) ? 1 : 0;
        if (c["sung"]["v"].integer(0)==1 && c["sung"]["notes"].isArray())
            k.sung=std::make_shared<Json>(c["sung"]);
        k.warpSong = warpFromJson(c); // (44.9)
        tr.clips.push_back(std::move(k));
    }
}

int Song::opOuts(const Track& t) const {
    int to = 0;
    auto look = [&](const Patch& p) { for (const Op& o : p.ops) if (o.type != OP_OFF && o.out >= 1 && o.out <= nBuses) to |= 1 << (o.out - 1); };
    look(t.patch);
    for (const Patch& p : t.kit) look(p);
    for (const OpLayer& l : t.layers) look(l.patch);
    for (const auto& s : t.sounds) { look(s.patch); for (const Patch& p : s.kit) look(p); for (const OpLayer& l : s.layers) look(l.patch); }
    return to;
}

int Song::auxOn(const Track& t) const {
    if (t.mode == MODE_DRUMS || t.mode == MODE_AUDIO || paraOn(t)) return 0;
    int asked = 0, there = 0;
    for (int k = 0; k < auxOuts; ++k) if (t.auxOut[k] >= 1 && t.auxOut[k] <= nBuses) asked |= 1 << k;
    if (!asked) return 0;
    for (int g = 0; g <= int(t.sounds.size()); ++g)
        for (const Op& o : t.sound(g).ops)
            if (o.liveProg >= 0 && size_t(o.liveProg) < waves.size())
                for (int k = 0; k < auxOuts; ++k) if ((waves[size_t(o.liveProg)].aux >> (2 * k)) & 3u) there |= 1 << k;
    return asked & there;
}

// a design, into its place
void readDesign(Song& s, size_t i, const Json& m) {
    s.micro[i] = mc::fromJson(m); s.notes[i] = noteProgFromJson(m);
    s.waves[i] = m["wave"].isObject() ? mc::fromJson(m["wave"]) : mc::Prog();
    for (size_t k = 0; k < 3; ++k) s.waveSet[i][k] = float(m["defaults"][k + 1].num(50));
    s.waveJuice[i] = std::clamp(float(m["juice"].num(0)), 0.f, 100.f) / 100;
    s.waveGain[i] = std::clamp(float(m["gain"].num(1)), 0.f, 1e4f);
}
bool designsFromJson(Song& s, const Json& doc, const std::vector<int>& designs, const std::vector<int>& sets) {
    if (!currentSong(doc)) return false;
    for (int i : designs) { if (i < 0 || size_t(i) >= s.micro.size() || size_t(i) >= doc["micro"].size()) return false; readDesign(s, size_t(i), doc["micro"][size_t(i)]); }
    for (int i : sets) { // (one that has no frames is left out of the song's, so the places would not be the same)
        if (i < 0 || s.tables.size() != doc["tables"].size() || size_t(i) >= s.tables.size()) return false;
        WaveSet w = waveSetFromJson(doc["tables"][size_t(i)]); if (w.frames <= 0) return false; s.tables[size_t(i)] = std::move(w);
    }
    return true;
}
// a track that plays into another has no instrument of its own: nothing is made for it, and nothing of it runs. The song
// keeps its sound, for when it plays its own again
void noInstrument(Track& tr, int pads) { // pads: the kit's it plays, so that a mute, a loop and a note reach each of them
    tr.plucks = {};
    tr.patch = Patch {};
    tr.sounds.clear();
    tr.layers.clear();
    if (tr.mode == MODE_DRUMS) readKit(tr.kit, tr.patch, Json(), pads);
    else std::vector<Patch>().swap(tr.kit);
    trackBases(tr);
    resolveDests(tr);
}

// PLAYS INTO: one step, and only onto an instrument that takes the same notes (keys to keys, pads to pads). The target must
// play its own, so no loop can be made; a link that cannot be is left out and the track plays its own sound
void linkTracks(Song& s) {
    int want[numTracks];
    for (int t = 0; t < s.nTracks; ++t) { want[t] = s.tracks[size_t(t)].into; s.tracks[size_t(t)].into = -1; }
    for (int t = 0; t < s.nTracks; ++t) {
        const int to = want[t];
        if (to < 0 || to == t || to >= s.nTracks || want[to] >= 0 || !trackOpen(s.limits, to)) continue;
        const int a = s.tracks[size_t(t)].mode, b = s.tracks[size_t(to)].mode;
        if (a == MODE_AUDIO || b == MODE_AUDIO || (a == MODE_DRUMS) != (b == MODE_DRUMS)) continue;
        s.tracks[size_t(t)].into = to;
    }
    for (int t = 0; t < s.nTracks; ++t) if (const int to = s.tracks[size_t(t)].into; to >= 0) noInstrument(s.tracks[size_t(t)], s.tracks[size_t(to)].pads());
}

// how much of what the score player asks each track gives (ScorePlayer.h): it is asked in a bow's steps of velocity, a sixth of
// a decibel each, and of others for half as many. By the track's sound, so again whenever that changes
static void reaches(Song& s) {
    s.play.reach.clear();
    if (s.play.on) for (int t = 0; t < s.nTracks; ++t) s.play.reach.push_back(bowedOnly(s.tracks[size_t(t)].patch) ? 1.f : .5f);
}

// a patch of bowed strings and nothing else, one player's or a section's: it can be plucked (Track::plucks)
static bool strung(const Patch& P) {
    bool any = false;
    for (const Op& o : P.ops) {
        if (o.type == OP_OFF) continue;
        if (o.type != OP_PHYS || kind::woodOf(o.wave) < 0 || kind::pluckedSection(o.wave)) return false;
        any = true;
    }
    return any;
}
// A bowed sound as the same player plucks it: the string let go by a finger, as Iowa's plucked runs were measured (Section.cpp).
// The instrument, its body, its place and its level are the bowed sound's. The string rings a while after its written end:
// the finger stays on it until it is wanted elsewhere.
static Patch pluckedOf(const Patch& from) {
    Patch P = from;
    for (Op& o : P.ops) {
        if (o.type == OP_OFF) continue;
        const bool section = kind::sectionOf(o.wave);
        o.wave = kind::PHYS_PIZZ + (section ? kind::woodOf(o.wave) : kind::bowedLike(kind::bowedOf(o.wave)));
        o.pos = 64; o.posY = 60; o.damp = 50;
        if (!section) { o.posZ = 0; o.detune = 0; o.cons = 100; } // (one player, and every key)
        o.env = Env { 0, 300, 100, 1500 };
    }
    P.cost = patchCost(P);
    return P;
}
static bool asksPizz(const Track& tr) {
    for (const Pattern& p : tr.patterns) for (const NoteEv& n : p.notes) if (n.j & HAND_PLUCKED) return true;
    return false;
}
// The plucked sounds of the tracks that need them: where a note is marked pizz., on the track or on one that plays into it.
// Those that stand are left alone, for in the browser an edit is read on the audio thread.
void pluckStrings(Song& s) {
    for (int t = 0; t < s.nTracks; ++t) {
        Track& tr = s.tracks[size_t(t)];
        bool asked = tr.pizz;
        for (int from = 0; from < s.nTracks; ++from) asked = asked || (s.tracks[size_t(from)].into == t && s.tracks[size_t(from)].pizz);
        asked = asked && tr.mode != MODE_DRUMS && tr.mode != MODE_AUDIO;
        if (asked == tr.plucks.ready) continue;
        tr.plucks = {};
        if (!asked) continue;
        tr.plucks.ready = true;
        for (int g = 0; g <= int(tr.sounds.size()); ++g) {
            const Patch& P = g ? tr.sounds[size_t(g - 1)].patch : tr.patch;
            if (!strung(P)) continue;
            tr.plucks.at[size_t(g)] = int8_t(tr.plucks.made.size());
            tr.plucks.made.push_back(pluckedOf(P));
        }
    }
}

bool patchesFromJson(Song& s, const Json& doc, const std::vector<int>& tracks, const Json& edits) {
    if (!currentSong(doc)) return false;
    for (int t : tracks) {
        if (t < 0 || t >= s.nTracks) return false;
        Track& tr = s.tracks[size_t(t)];
        const Json& tj = doc["tracks"][size_t(t)];
        if (std::clamp(inum(tj, "mode", 0), 0, 4) != tr.mode) return false;
        readTrackPatch(tr, tj, s.key, s.scale, s.limits.slots, edits, t);
        trackBases(tr);
        tr.roleNow = inferRole(tr);
        resolveDests(tr);
    }
    for (int t = 0; t < s.nTracks; ++t) if (const int to = s.tracks[size_t(t)].into; to >= 0) noInstrument(s.tracks[size_t(t)], s.tracks[size_t(to)].pads()); // (after them all: a kit may have grown)
    if (!tracks.empty() && !s.autos.empty()) readLanes(s, doc);
    reaches(s);
    return true;
}

// how often each pattern has played through before each section (FREE counts from the song's start as it is)
static void sectionPlays(Song& s) {
    s.secPlays.clear();
    std::map<std::pair<int, int>, int> plays;
    for (const Section& x : s.sections) {
        std::array<int, numTracks> now {};
        for (int t = 0; t < s.nTracks; ++t) {
            const Track& tr = s.tracks[size_t(t)];
            const int p = s.scenes[size_t(x.scene)].pats[t];
            if (p < 0 || tr.freeClock) continue;
            int& n = plays[{ t, p }];
            now[size_t(t)] = n;
            n += int(std::ceil(double(x.bars * x.repeat) * 16 / tr.stepSize() / tr.patterns[size_t(p)].len - 1e-9));
        }
        s.secPlays.push_back(now);
    }
}

// a pattern drawn in: its track's patterns, all of them (they share the track's list of curves, and a lyric flows from one
// into the next), and what is worked out from them: the words, the role, the lanes' slots, the passes before each section
bool patternsFromJson(Song& s, const Json& doc, const std::vector<int>& tracks) {
    if (!currentSong(doc)) return false;
    for (int t : tracks) {
        if (t < 0 || t >= s.nTracks) return false;
        Track& tr = s.tracks[size_t(t)];
        const Json& pj = doc["tracks"][size_t(t)]["patterns"];
        if (pj.size() != tr.patterns.size()) return false;
        tr.patterns.clear(); tr.exprs.clear();
        for (const auto& p : pj.items()) tr.patterns.push_back(patternFrom(p, s.key, s.scale, tr.mode == MODE_DRUMS, tr.exprs, tr.oct.get()));
        tr.pizz = asksPizz(tr);
        flowLyric(tr, s, t); prepareWords(tr, s);
        tr.roleNow = inferRole(tr);
        resolveDests(tr);
    }
    if (!tracks.empty()) sectionPlays(s);
    return true;
}

// Both the saved score and one-shot comparisons cross this boundary. Reject
// incomplete moves before any part reaches the audio thread.
TxProgram transitionFromJson(const Json& steps) {
    if (!steps.isArray() || !steps.size() || steps.size() > 16) return {};
    TxProgram program;
    for (size_t i = 0; i < steps.size(); ++i) {
        const auto& step = steps[i];
        const auto op = step["op"].str("");
        const int parts = step["parts"].integer(0);
        if (parts < 1 || parts > 16 || step["parts"].num() != parts) return {};
        if (steps.size() > 1 && (op == "SPLICER" || op == "AUTO")) return {};
        for (const auto& entry : TX_OPS) if (op == entry.name) {
            program.steps[program.count++] = {entry.code, uint8_t(parts)};
            program.total += parts;
            break;
        }
        if (program.count != int(i + 1)) return {};
    }
    return program;
}

// a track of the song, all but what other parts of the song add to it (its words, its tuning, the song's limits, what it
// plays into: below, and in partsFromJson)
static void readTrack(Song& s, const Json& j, int t, const Json& edits = {}) {
    Track& tr = s.tracks[size_t(t)];
    const Json& tj = j["tracks"][size_t(t)];
    char nm[24];
    std::snprintf(nm, sizeof nm, "TRACK %d", t + 1);
    tr.name = tj["name"].str(nm);
    tr.printDelay = std::clamp(inum(tj["bounce"], "delay", 0), 0, 65535);
    tr.mode = std::clamp(inum(tj, "mode", 0), 0, 4);
    // its keys to the octave: the song's, or its own tuning's (made even for twelve, where the song's are not)
    if (tr.mode == MODE_DRUMS) tr.oct = nullptr;
    else if (!tj["tuning"].isObject()) tr.oct = s.oct;
    else tr.oct = keyOctave(tj["tuning"], s.key, s.scale, s.oct != nullptr);
    readTrackPatch(tr, tj, s.key, s.scale, limitsFromJson(j["limits"]).slots, edits, t);
    if (tr.mode == MODE_AUDIO) clipsFromJson(tr, tj["clips"]); // (section 44; resolveAudio finds their takes)
    tr.free = inum(tj, "free", 0) != 0;
    tr.freeKind = freeKindFrom(tj["freeKind"]);
    if (tr.mode == MODE_AUDIO && tr.free) tr.freeKind = FREE_AUDIO;
    tr.timeBase = timeBaseFrom(tj["timeBase"]);
    tr.fps = clampf(num(tj, "fps", 30), 23.976f, 60.0f);
    tr.autoMode = autoModeFrom(tj["autoMode"]);
    if (tr.free || tj["freeClips"].isArray()) freeClipsFromJson(tr, tj["freeClips"]);
    tr.lyric = tj["lyric"].str("");
    tr.word = std::max(0, inum(tj, "word", 0));
    tr.lang = tj["lang"].isString() ? langFromName(tj["lang"].str()) : lyricIsLatin(tr.lyric) ? LANG_LA : LANG_EN;
    tr.wordsFrom = std::clamp(inum(tj, "wordsFrom", -1), -1, numTracks - 1);
    if (tr.wordsFrom == t) tr.wordsFrom = -1;
    tr.into = std::clamp(inum(tj, "playsInto", -1), -1, numTracks - 1); // (checked below, when every track is read)
    tr.stands = std::clamp(inum(tj, "stands", -1), -1, tabletop::MOST_THINGS - 1);
    tr.joins = std::clamp(inum(tj, "joins", -1), -1, s.nTracks - 1);
    if (tr.joins == t) tr.joins = -1;
    tr.lent = inum(tj, "lent", 0) != 0;
    tr.lentPads = tr.lent ? inum(tj, "lentPads", 0) & 0xFFFF : 0;
    tr.struck = inum(tj, "struck", 0) != 0;
    tr.hears = inum(tj, "hears", 0) != 0;
    tr.level = num(tj, "level", 80);
    tr.pan = num(tj, "pan", 0);
    tr.depth = depthFrom(tj);
    tr.height = heightFrom(tj);
    tr.spaceLfo = spaceLfoFrom(tj["spaceLfo"]);
    tr.nVoicePlaces = 0;
    if (tj["voicePlaces"].isArray()) {
        for (const auto& vj : tj["voicePlaces"].items()) {
            if (!vj.isObject() || tr.nVoicePlaces >= maxVoicePlaces) break;
            VoicePlace& vp = tr.voicePlaces[size_t(tr.nVoicePlaces++)];
            vp.x = clampf(num(vj, "x", 0), -100, 100);
            vp.height = clampf(num(vj, "height", 0), -100, 100);
            vp.depth = clampf(num(vj, "depth", 25), 0, 100);
            vp.lfo = spaceLfoFrom(vj["lfo"]);
        }
    }
    tr.width = clampf(num(tj, "width", 100), 0, 200);
    for (int k = 0; k < numBuses; ++k) tr.sends[k] = float(tj["sends"][size_t(k)].num(0));
    tr.mute = inum(tj, "mute", 0);
    tr.solo = inum(tj, "solo", 0);
    tr.padMute = inum(tj, "padMute", 0) & 0xFFFF;
    tr.padSolo = inum(tj, "padSolo", 0) & 0xFFFF;
    for (const auto& pj : tj["patterns"].items()) { if (tr.patterns.size() >= 256) break; tr.patterns.push_back(patternFrom(pj, s.key, s.scale, tr.mode == MODE_DRUMS, tr.exprs, tr.oct.get())); }
    if (tr.patterns.empty()) { Pattern p; p.name = "A"; tr.patterns.push_back(p); }
    tr.pizz = asksPizz(tr);
    tr.cur = std::clamp(inum(tj, "cur", 0), 0, int(tr.patterns.size()) - 1);
    tr.div = std::clamp(inum(tj, "div", 1), 0, 4);
    for (const Json& lead : tj["roomCV"].items()) {
        const int source = lead[0].integer(-1), dial = lead[1].integer(-1);
        if (tr.controls < 4 && source >= 0 && source < numTracks && dial >= 0 && dial < 12)
            tr.control[tr.controls++] = { source, dial, destIndex("RACK 1") };
    }
    if (const auto& q = tj["roomSeq"]; q.isObject()) {
        auto& r = tr.seq;
        r.patched = true;
        r.slot = inum(q, "slot", -1);
        r.outputs = uint32_t(inum(q, "outputs", 0));
        r.dir = std::clamp(inum(q, "dir", 0), 0, 3);
        r.start = std::clamp(inum(q, "start", 0), 0, 255);
        r.end = std::clamp(inum(q, "end", 256), r.start + 1, 256);
        r.stopped = inum(q, "stop", 0) != 0;
        r.period = std::clamp(q["period"].num(tr.stepSize()), .5, 256.);
        r.swing = std::clamp(q["swing"].num(0), 0., .75);
    }
    tr.groove = num(tj, "groove", 0);
    tr.human = num(tj, "human", 0);
    tr.shuffle = std::clamp(num(tj, "shuffle", 0), 0.f, 100.f);
    tr.dynamics = std::clamp(num(tj, "dynamics", 100), 0.f, 200.f);
    tr.freeClock = tj["clock"].str("RESET") == "FREE";
    tr.midiCh = t < s.nTracks ? std::clamp(inum(tj, "midiCh", t + 1), 0, 16) : 0; // an empty slot claims no channel
    tr.midiPort = std::clamp(inum(tj, "midiPort", 0), 0, 4);
    tr.midiOutCh = std::clamp(inum(tj, "midiOutCh", t + 1), 1, 16);
    tr.midiLocal = inum(tj, "midiLocal", 1) != 0;
    tr.console = inum(tj, "console", 0) != 0; // (63.1: the CONSOLE bus)
    tr.dac = dacFrom(tj["dac"], -1); // (missing, or SONG: the song's)
    { // PARAPHONIC (section 65): "para" OFF | PARA | DIVIDE (or 0..2), "paraTrig" ANY | FIRST; a POLY track's alone
        const Json& pj = tj["para"];
        tr.para = pj.isString() ? (pj.str() == "PARA" ? PARA_ON : pj.str() == "DIVIDE" ? PARA_DIVIDE : PARA_OFF) : std::clamp(int(pj.integer(0)), 0, PARA_COUNT - 1);
        if (tr.mode != MODE_POLY) tr.para = PARA_OFF;
        const Json& tg = tj["paraTrig"];
        tr.paraTrig = tg.isString() ? (tg.str() == "FIRST" ? PT_FIRST : PT_ANY) : std::clamp(int(tg.integer(0)), 0, 1);
    }
    { // PLACE (section 67): "place" {render: OFF | PHONES | SPEAKERS, az, el, dist, doppler, air}
        const Json& sj = tj["place"];
        PlaceSettings& sp = tr.place;
        sp = PlaceSettings {};
        if (sj.isObject()) {
            const Json& rj = sj["render"];
            sp.render = rj.isString() ? (rj.str() == "PHONES" ? PLACE_PHONES : rj.str() == "SPEAKERS" ? PLACE_SPEAKERS : PLACE_OFF) : std::clamp(int(rj.integer(0)), 0, PLACE_COUNT - 1);
            sp.az = clampf(num(sj, "az", 0), -180, 180);
            sp.el = clampf(num(sj, "el", 0), -90, 90);
            sp.dist = clampf(num(sj, "dist", 2), 0.5f, 50);
            sp.doppler = inum(sj, "doppler", 0) ? 1 : 0;
            sp.air = inum(sj, "air", 1) ? 1 : 0;
        }
    }
    // inserts in series
    auto insertFrom = [&](const Json& ins) {
        if (ins.isObject()) insertSlotFrom(ins, tr.inserts.add());
    };
    if (tj["inserts"].isArray()) for (const auto& ins : tj["inserts"].items()) insertFrom(ins);
    tr.labWaves=0;
    gridFrom(tj, tr.inserts);
    for(const auto& slot:tr.inserts) if(isLab(slot.type)) for(int word:slot.labClock) {
        int source=(word>>3)&7;
        if((word&7)>=2 && source>0 && source<=4) tr.labWaves|=1u<<(source-1);
    }
    tr.decay = num(tj, "decay", 50);
    eqFrom(tj["eq"], tr.eq); // missing: flat (bypassed)
    tr.baseEq = tr.eq;
    // ---- the MXA-88 desk (section 35): the output (a bus), the pre-fader sends, the polarity
    tr.out = std::clamp(inum(tj, "out", 0), 0, numBuses);
    tr.vca = std::clamp(inum(tj, "vca", 0), 0, numBuses);
    for (int k = 0; k < auxOuts; ++k) tr.auxOut[k] = std::clamp(int(tj["auxOut"][size_t(k)].integer(0)), 0, numBuses);
    tr.vecOn = inum(tj, "vecOn", 0) ? 1 : 0;
    tr.vecX = clampf(num(tj, "vecX", 50), 0, 100);
    tr.vecY = clampf(num(tj, "vecY", 50), 0, 100);
    tr.vecOrbit = std::clamp(inum(tj, "vecOrbit", 0), 0, 3);
    for (int k = 0; k < 4; ++k) tr.lossSends[k] = clampf(float(tj["lossSends"][size_t(k)].num(0)), 0, 100) / 100;
    tr.sendPre = 0;
    for (int k = 0; k < numBuses; ++k) if (tj["sendPre"][size_t(k)].integer(0)) tr.sendPre |= 1 << k;
    tr.skipStem = tj["skipStem"].integer(0) != 0;
    tr.printedFrom = tj["bounce"]["from"].num(0);
    tr.printedEnd = tj["bounce"]["end"].num(0);
    tr.phase = inum(tj, "phase", 0) ? 1 : 0;
    tr.arm = inum(tj, "arm", 0) != 0;
    tr.inputBus = inum(tj, "inputBus", 0);
    tr.outputBus = inum(tj, "outputBus", 0);
    if (tj["monitor"].isString()) tr.monitor = int(monitorModeFrom(tj["monitor"].str("AUTO")));
    else tr.monitor = std::clamp(inum(tj, "monitor", 1), 0, 2);
    for (int c = 0; c < kMaxCueBuses; ++c) tr.cueSend[c] = clampf(float(tj["cueSend"][size_t(c)].num(0)), 0.f, 1.f);
    // Hosted external instrument plugins (track.extPlugins[0..3])
    tr.extInst.reset();
    if (tj["extPlugins"].isArray()) {
        const Json* chosen = nullptr;
        for (const Json& ep : tj["extPlugins"].items()) {
            if (!ep.isObject()) continue;
            if (inum(ep, "isInstrument", 0) != 0 || inum(ep, "slot", -1) == 0) { chosen = &ep; break; }
            if (!chosen) chosen = &ep;
        }
        if (chosen) {
            auto spec = parsePluginSpec(*chosen, false);
            spec->isInstrument = true;
            tr.extInst = std::move(spec);
        }
    }
    // Parse song.automation lanes targeting plugin:<slot>:<paramId> or plugin:<slot>:macro:<0..7> for track t.
    tr.extAutos.clear();
    if (j["automation"].isArray()) {
        for (const Json& l : j["automation"].items()) {
            if (!l.isObject() || inum(l, "on", 1) == 0) continue;
            const Json& tgt = l["target"];
            if (!tgt.isObject() || inum(tgt, "track", -1) != t) continue;
            const std::string param = tgt["param"].str("");
            if (param.rfind("plugin:", 0) != 0) continue;
            const size_t s1 = 7;
            const size_t s2 = param.find(':', s1);
            if (s2 == std::string::npos || s1 == s2) continue;
            const std::string key = param.substr(s1, s2 - s1);
            const int slot = key == "inst" ? -1 : std::atoi(key.c_str() + (key.front() == 'p'));
            const std::string rest = param.substr(s2 + 1);
            Track::ExtAutoLane lane;
            lane.insertOnly = key.front() == 'p';
            lane.slot = slot;
            if (rest.rfind("macro:", 0) == 0) {
                lane.isMacro = true;
                lane.paramId = uint32_t(std::clamp(std::atoi(rest.c_str() + 6), 0, kMaxPluginMacros - 1));
            } else {
                lane.paramId = uint32_t(std::strtoul(rest.c_str(), nullptr, 10));
            }
            lane.lo = float(tgt["lo"].num(0.0));
            lane.hi = float(tgt["hi"].num(1.0));
            if (l["points"].isArray()) {
                for (const Json& pt : l["points"].items()) {
                    if (!pt.isObject()) continue;
                    const std::string cs = pt["curve"].str("linear");
                    const uint8_t curve = cs == "exp" ? 1 : cs == "log" ? 2 : cs == "smooth" ? 3 : cs == "step" ? 4 : 0;
                    lane.points.push_back({ pt["bar"].num(0.0), clampf(float(pt["val"].num(0.0)), 0.f, 1.f), curve });
                }
                std::sort(lane.points.begin(), lane.points.end(), [](const auto& a, const auto& b) { return a.bar < b.bar; });
            }
            if (!lane.points.empty()) tr.extAutos.push_back(std::move(lane));
        }
    }
    {
        const Json& f = tj["follow"];
        tr.follow = FOLLOW_DEGREE;
        if (f.isString()) { for (int k = 0; k < 4; ++k) if (f.str() == FOLLOW_NAMES[k]) tr.follow = k; }
        else if (f.isNumber()) tr.follow = std::clamp(f.integer(1), 0, 3);
        if (tr.mode == MODE_DRUMS) tr.follow = FOLLOW_OFF; // drums never follow
    }
    trackBases(tr);
    // (its words: when the sections are read, below)
    // ---- MXA-88 hook: the track's role and arbiter (Mix.cpp)
    tr.role = roleIndex(tj["role"].str("AUTO"));
    tr.roleNow = inferRole(tr);
    resolveDests(tr);
}

// the buses (missing: none)
static void readBuses(Song& s, const Json& j) {
    s.stage = StageSettings {};
    if (const Json& q = j["stage"]; q.isObject()) { // THE STAGE (Stage.h): "stage" {on, bus, size, walls, ear, mix, level}
        const StageSettings was;
        s.stage.here = true;
        s.stage.on = inum(q, "on", 1) != 0;
        s.stage.bus = std::clamp(inum(q, "bus", 0), 0, numBuses);
        s.stage.size = clampf(num(q, "size", was.size), 0, 100); s.stage.walls = clampf(num(q, "walls", was.walls), 0, 100);
        s.stage.ear = clampf(num(q, "ear", was.ear), 0, 100); s.stage.mix = clampf(num(q, "mix", was.mix), 0, 100);
        s.stage.level = clampf(num(q, "level", was.level), 0, 100);
        s.stage.aspect = clampf(num(q, "aspect", was.aspect), 0, 100);
    }
    s.nBuses = 0;
    for (const auto& gj : j["buses"].items()) {
        if (!gj.isObject() || s.nBuses >= numBuses) continue;
        MixBus& g = s.buses[size_t(s.nBuses)];
        g = MixBus {};
        g.name = gj["name"].str("BUS " + std::to_string(s.nBuses + 1));
        g.level = clampf(num(gj, "level", 100), 0, 200);
        g.pan = clampf(num(gj, "pan", 0), -100, 100);
        g.depth = depthFrom(gj);
        g.height = heightFrom(gj);
        g.spaceLfo = spaceLfoFrom(gj["spaceLfo"]);
        g.vca = clampf(num(gj, "vca", 100), 0, 200);
        g.out = std::clamp(inum(gj, "out", 0), 0, numBuses);
        if (g.out == s.nBuses + 1) g.out = 0;
        g.fbLoop = std::clamp(inum(gj, "fbLoop", 0), 0, 100);
        for (int k = 0; k < numBuses; ++k) if (k != s.nBuses) { g.sends[k] = clampf(float(gj["sends"][size_t(k)].num(0)), 0, 100); if (gj["sendPre"][size_t(k)].integer(0)) g.sendPre |= 1 << k; }
        g.mute = inum(gj, "mute", 0) ? 1 : 0;
        g.solo = inum(gj, "solo", 0) ? 1 : 0;
        for (const auto& ins : gj["inserts"].items()) if (ins.isObject()) insertSlotFrom(ins, g.inserts.add());
        gridFrom(gj, g.inserts);
        eqFrom(gj["eq"], g.eq);
        ++s.nBuses;
    }
    for (int b = s.nBuses; b < numBuses; ++b) s.buses[size_t(b)] = MixBus {};
    s.orderBuses();
}

static void readProgs(Song& s, const Json& j) {
    s.progs.clear();
    // chord sequences
    for (const auto& q : j["progs"].items()) {
        if (!q.isObject() || s.progs.size() >= 256) continue;
        ChordSeq cs;
        std::vector<int> pedalSpan; // (each chord's own pedal's span, 0 none)
        cs.id = q["id"].str("");
        cs.name = q["name"].str("");
        for (const auto& cj : q["chords"].items()) {
            if (cs.chords.size() >= 512) break; // (as many as the page takes)
            Chord c;
            double beats = 4;
            if (!chordFromJson(cj, s.key, s.scale, c, beats, s.oct.get())) continue;
            cs.chords.push_back(c);
            cs.beats.push_back(beats);
            cs.total += beats;
            pedalSpan.push_back(cj.isObject() && cj["pedal"].isObject() ? std::clamp(cj["pedal"]["span"].integer(1), 1, 512) : 0);
        }
        // a pedal held under the chords its span reaches (a later one takes over), not past the sequence's end
        for (size_t i = 0; i < cs.chords.size(); ++i) {
            if (!pedalSpan[i] || cs.chords[i].pedal < 0) { if (pedalSpan[i]) cs.chords[i].pedal = -1; continue; }
            for (size_t k = i + 1; k < cs.chords.size() && k < i + size_t(pedalSpan[i]); ++k) if (!pedalSpan[k]) cs.chords[k].pedal = cs.chords[i].pedal;
        }
        double hb = 0;
        if (q["home"].isObject() && chordFromJson(q["home"], s.key, s.scale, cs.home, hb, s.oct.get())) cs.hasHome = true;
        s.progs.push_back(std::move(cs));
    }
}

// parts of the song read again: tracks, the buses, the chords. False when other parts hang on what changed (how
// many patterns or sounds a track has, a track that plays into another, a chord sequence's name): read it all then
bool partsFromJson(Song& s, const Json& j, const std::vector<int>& tracks, bool buses, bool progs, bool lanes, const Json& edits) {
    if (!currentSong(j) || int(j["tracks"].size()) != s.nTracks) return false;
    for (int t = 0; t < s.nTracks; ++t) if (s.tracks[size_t(t)].into >= 0 || inum(j["tracks"][size_t(t)], "playsInto", -1) >= 0) return false;
    if (progs) {
        std::vector<std::string> ids;
        for (const ChordSeq& q : s.progs) ids.push_back(q.id);
        readProgs(s, j);
        if (ids.size() != s.progs.size()) return false;
        for (size_t k = 0; k < ids.size(); ++k) if (ids[k] != s.progs[k].id) return false;
    }
    if (buses) readBuses(s, j);
    std::array<float, 128> songTune {};
    const bool songOn = songTable(j, s.key, songTune);
    for (int t : tracks) {
        if (t < 0 || t >= s.nTracks) return false;
        Track& tr = s.tracks[size_t(t)];
        const size_t pats = tr.patterns.size(), sounds = tr.sounds.size();
        const int mode = tr.mode;
        auto prior = std::move(tr.patch.sampler);
        tr = Track {};
        tr.patch.sampler = std::move(prior);
        readTrack(s, j, t, edits);
        if (tr.patterns.size() != pats || tr.sounds.size() != sounds || tr.mode != mode) return false;
        flowLyric(tr, s, t); prepareWords(tr, s);
        if (!trackOpen(s.limits, t)) { tr.mute = 1; tr.solo = 0; }
        const Json& tt = j["tracks"][size_t(t)]["tuning"];
        if (tr.mode == MODE_DRUMS) continue;
        tr.retuned = tt.isObject() ? trackTable(j, tt, s.key, tr.tune) : songOn;
        if (!tt.isObject() && songOn) tr.tune = songTune;
        tr.microtonal = tr.retuned && microtonalIntervals(tr.tune);
    }
    if (lanes || (!tracks.empty() && !s.autos.empty())) readLanes(s, j);
    if (!tracks.empty()) sectionPlays(s);
    reaches(s);
    pluckStrings(s);
    return true;
}

Track& Tracks::rest() {
    static Track none = [] { Track t; t.patterns.resize(1); return t; }();
    return none;
}

Song songFromJson(const Json& j0) {
    Song s;
    if (!currentSong(j0)) return s;
    const bool fold = j0["tracks"].size() > numTracks;
    const Json folded = fold ? foldTracks(j0) : Json();
    const Json& j = fold ? folded : j0;
    s.name = j["name"].str("SONG");
    if (j["micro"].isArray()) for (const Json& m : j["micro"].items()) { if (s.micro.size() < 256) { s.micro.emplace_back(); s.notes.emplace_back(); s.waves.emplace_back(); s.waveSet.emplace_back(); s.waveGain.emplace_back(); s.waveJuice.emplace_back(); readDesign(s, s.micro.size() - 1, m); } }
    s.bpm = bpmIn(j["bpm"].num(120));
    s.swing = std::clamp(j["swing"].num(50), 50.0, 75.0);
    s.swingDiv = j["swingDiv"].integer(16) == 8 ? 8 : 16;
    if (const Json& m = j["meter"]; m.isObject() && !m["unmetered"].integer(0)) s.bar = 16.0 * std::clamp(m["num"].integer(4), 1, 32) / std::clamp(m["den"].integer(4), 1, 16); // (as S88Piece.metre)
    s.key = ((j["key"].integer(0) % 12) + 12) % 12;
    s.scale = j["scale"].str("MAJOR");
    s.steps = scaleSteps(s.scale);
    s.oct = keyOctave(j["tuning"], s.key, s.scale);
    s.nTracks = std::clamp(int(j["tracks"].size()), 1, numTracks);
    s.tracks.size(s.nTracks);
    for (int t = 0; t < s.nTracks; ++t) readTrack(s, j, t);
    readBuses(s, j);
    s.lossActive = false;
    s.lossDry = std::clamp(float(j["lossDry"].num(100)), 0.f, 100.f) * .01f;
    for (int k = 0; k < 4; ++k) {
        const auto& entry = j["loss"][size_t(k)];
        auto& r = s.loss[k];
        r.on = entry["on"].integer(0) != 0;
        r.monitor = entry["monitor"].integer(0) != 0;
        r.solo = entry["solo"].integer(0) != 0;
        r.bypass = entry["bypass"].integer(0) != 0;
        r.inputSteps = std::clamp(entry["inputSteps"].integer(0), 0, 64);
        r.grid = entry["grid"].integer(16) == 4 ? 4 : 16;
        r.length = std::clamp(entry["length"].integer(16), 1, 64);
        r.copyMode = std::clamp(entry["copy"].integer(0), 0, 2);
        r.hz = entry["hz"].integer(0);
        if (r.hz) r.hz = std::clamp(r.hz, 4000, 192000);
        r.bits = std::clamp(entry["bits"].integer(16), 2, 16);
        r.motion.target = std::clamp(entry["target"].integer(0), 0, 6);
        r.motion.amount = std::clamp(entry["amount"].integer(40), 0, 100);
        r.motion.period = std::clamp(entry["period"].integer(4), -800, 64);
        if (!r.motion.period) r.motion.period = 4;
        r.motion.shape = std::clamp(entry["shape"].integer(0), 0, 3);
        r.motion.offset = std::clamp(entry["offset"].integer(0), 0, 360);
        r.listen = std::clamp(entry["listen"].integer(0), 0, 4);
        r.linear = entry["linear"].integer(1) != 0;
        r.medium = std::clamp(entry["medium"].integer(0), 0, 4);
        r.film.slit = std::clamp(entry["slit"].integer(60), 0, 160);
        r.film.contrast = std::clamp(entry["contrast"].integer(20), 0, 100);
        r.film.filmRate = std::clamp(entry["filmRate"].integer(24), 16, 30);
        r.film.weave = std::clamp(entry["weave"].integer(10), 0, 100);
        r.film.grain = std::clamp(entry["grain"].integer(10), 0, 100);
        r.film.dust = std::clamp(entry["dust"].integer(0), 0, 100);
        r.disc.rpm = std::clamp(entry["rpm"].integer(333), 333, 780);
        r.disc.groove = std::clamp(entry["groove"].integer(20), 0, 100);
        r.disc.eccentric = std::clamp(entry["eccentric"].integer(10), 0, 100);
        r.disc.bleed = std::clamp(entry["bleed"].integer(0), 0, 100);
        r.disc.scratch = std::clamp(entry["scratch"].integer(0), 0, 100);
        r.disc.crackle = std::clamp(entry["crackle"].integer(10), 0, 100);
        r.room.depth = std::clamp(entry["depth"].integer(600), 100, 3000);
        r.room.width = std::clamp(entry["width"].integer(400), 100, 3000);
        r.room.height = std::clamp(entry["height"].integer(300), 100, 3000);
        r.room.reflections = std::clamp(entry["reflections"].integer(40), 0, 100);
        r.room.damping = std::clamp(entry["damping"].integer(40), 0, 100);
        r.room.axis = std::clamp(entry["axis"].integer(0), 0, 3);
        r.tape.stock = std::clamp(entry["stock"].integer(0), 0, 2);
        r.tape.playback = std::clamp(entry["playback"].integer(100), 25, 400);
        r.tape.speed = std::clamp(entry["speed"].integer(750), 188, 3000);
        r.tape.bias = std::clamp(entry["bias"].integer(0), -100, 100);
        r.tape.wear = std::clamp(entry["wear"].integer(15), 0, 100);
        r.tape.drive = std::clamp(entry["drive"].integer(25), 0, 100);
        r.tape.hiss = std::clamp(entry["hiss"].integer(10), 0, 100);
        r.tape.wow = std::clamp(entry["wow"].integer(10), 0, 100);
        r.tape.flutter = std::clamp(entry["flutter"].integer(10), 0, 100);
        r.tape.dropout = std::clamp(entry["dropout"].integer(0), 0, 100);
        r.tape.seed = std::clamp(entry["seed"].integer(88), 0, 65535);
        for (const auto& ins : entry["inserts"].items()) if (ins.isObject()) insertSlotFrom(ins, r.inserts.add());
        s.lossActive |= r.on;
    }
    tapeFromJson(s, j["tapeTable"]);
    s.master = float(j["master"].num(85));
    markersFromJson(s, j["markers"]);
    readProgs(s, j);
    // scenes, and the sections that place them
    for (const auto& sc : j["scenes"].items()) {
        if (!sc.isObject() || s.scenes.size() >= 256) continue;
        Scene c;
        c.id = sc["id"].str(std::to_string(s.scenes.size() + 1));
        c.name = sc["name"].str("");
        for (int t = 0; t < s.nTracks; ++t) {
            const int p = sc["pats"][size_t(t)].isNumber() ? sc["pats"][size_t(t)].integer(-1) : -1;
            c.pats[t] = p >= 0 && p < int(s.tracks[size_t(t)].patterns.size()) ? p : -1;
            c.padMute[t] = uint16_t(sc["padMute"][size_t(t)].isNumber() ? sc["padMute"][size_t(t)].integer(0) & 0xFFFF : 0);
        }
        const std::string pid = sc["prog"].str("");
        for (size_t k = 0; k < s.progs.size(); ++k) if (!pid.empty() && s.progs[k].id == pid) c.prog = int(k);
        s.scenes.push_back(c);
    }
    s.sectionStart.push_back(0);
    for (const auto& se : j["sections"].items()) {
        if (!se.isObject() || s.sections.size() >= 1024) continue;
        Section x;
        x.scene = se["scene"].isString() ? s.sceneIndex(se["scene"].str()) : se["scene"].integer(-1);
        if (x.scene < 0 || x.scene >= int(s.scenes.size())) continue;
        x.bars = std::clamp(se["bars"].integer(1), 1, 1024);
        x.repeat = std::clamp(se["repeat"].integer(1), 1, 64);
        for (int t = 0; t < s.nTracks; ++t) {
            const Json& p = se["pc"][size_t(t)];
            if (p.isNumber()) x.pc[t] = int8_t(std::clamp(p.integer(-1), -1, int(s.tracks[size_t(t)].sounds.size())));
        }
        if (const Json& tj = se["transition"]; tj.isObject()) { // (the transition track: into the next section)
            x.tMode = tj["mode"].isNumber() ? std::clamp(tj["mode"].integer(0), 0, RM_COUNT - 1) : remixModeIndex(tj["mode"].str(""), -1);
            if (tj["mode"].str("") == "SPL") {
                x.transition = transitionFromJson(tj["steps"]);
                if (x.transition.count) x.tMode = 0; // armed, with the section's own score
            }
            x.tBeat = std::clamp(tj["beat"].integer(-1), -1, 65535);
            x.tBeats = std::clamp(tj["beats"].integer(0), 0, 65536);
            x.tLen = tj["length"].isNumber() ? std::clamp(tj["length"].integer(2), 0, numRemixLen - 1) : remixIndex(REMIX_LENGTHS, numRemixLen, tj["length"].str(""), 2);
            x.tSlice = remixIndex(REMIX_SLICES, numRemixSlice, tj["slice"].str(""), 0);
            x.tEdit = tj["edit"].isNumber() ? std::clamp(tj["edit"].integer(0), 0, numRemixEdit - 1) : remixIndex(REMIX_EDITS, numRemixEdit, tj["edit"].str(""), 0);
            x.tMix = clampf(num(tj, "mix", 100), 0, 100);
            x.tAmount = clampf(num(tj, "amount", 50), 0, 100);
            x.tSeed = uint32_t(tj["seed"].integer(1));
        }
        s.sections.push_back(x);
        s.sectionStart.push_back(s.sectionStart.back() + x.bars * x.repeat);
    }
    s.loop[0] = 0;
    s.loop[1] = std::max(1, s.sectionStart.back());
    sectionPlays(s);
    // the sounds each section plays, chased from the start; a scene looped plays them as its first section does
    {
        std::array<int8_t, numTracks> now {};
        s.sceneSound.assign(s.scenes.size(), std::array<int8_t, numTracks> {});
        for (auto& a : s.sceneSound) a.fill(-1);
        std::vector<bool> seen(s.scenes.size(), false);
        for (const Section& x : s.sections) {
            for (int t = 0; t < numTracks; ++t) if (x.pc[t] >= 0) now[size_t(t)] = x.pc[t];
            s.secSound.push_back(now);
            if (!seen[size_t(x.scene)]) { seen[size_t(x.scene)] = true; s.sceneSound[size_t(x.scene)] = now; }
        }
    }
    // the words: the song's own pronunciations, then each track's notes (an older song's lyric put onto them first)
    if (j["pron"].isObject()) for (const auto& kv : j["pron"].members()) if (kv.second.isString() && s.pron.size() < 4096) s.pron[cleanWord(kv.first)] = kv.second.str();
    if (j["sampleLoops"].isObject()) for (const auto& kv : j["sampleLoops"].members()) { // (62.5) library loops moved for this song
        const Json& v = kv.second;
        if (!v.isArray() || v.size() < 2 || s.sampleLoops.size() >= 1024) continue;
        const int a = int(v[0].integer(-1)), b = int(v[1].integer(-1));
        if (a >= 0 && b - a >= 8) s.sampleLoops[kv.first] = { a, b };
    }
    for (int t = 0; t < s.nTracks; ++t) { Track& tr = s.tracks[size_t(t)]; flowLyric(tr, s, t); prepareWords(tr, s); }
    const Json& pf = j["perform"];
    if (pf.isObject()) {
        const std::string sm = pf["smooth"].str("STEP");
        for (int k = 0; k < numSmooth; ++k) if (sm == SMOOTH_NAMES[k]) s.smooth = k;
        s.stutterLen = float(std::clamp(pf["stutterLen"].integer(2), 0, numStutterLen - 1));
    }
    s.seed = uint32_t(j["seed"].integer(1));
    // ---- DSP-88 TRANSITION (REMIX) hook: song.remix (the old perform.stutterLen is its slice when it names none)
    {
        static const int LEGACY_SLICE[numStutterLen] = { 1, 2, 3, 4, 0 }; // 1/4 1/8 1/16 1/32 SHRINK
        RemixSettings& r = s.remix;
        r.slice = LEGACY_SLICE[std::clamp(int(std::lround(s.stutterLen)), 0, numStutterLen - 1)];
        const Json& rj = j["remix"];
        if (rj.isObject()) {
            r.mode = rj["mode"].isNumber() ? std::clamp(rj["mode"].integer(0), 0, RM_COUNT - 1) : remixModeIndex(rj["mode"].str(""), 0);
            r.length = rj["length"].isNumber() ? std::clamp(rj["length"].integer(2), 0, numRemixLen - 1) : remixIndex(REMIX_LENGTHS, numRemixLen, rj["length"].str(""), 2);
            r.quant = remixIndex(REMIX_QUANTS, numRemixQuant, rj["quant"].str(""), RQ_END);
            r.slice = rj.has("slice") ? remixIndex(REMIX_SLICES, numRemixSlice, rj["slice"].str(""), r.slice) : r.slice;
            r.curve = remixIndex(REMIX_CURVES, numRemixCurve, rj["curve"].str(""), 1);
            r.mix = clampf(num(rj, "mix", 100), 0, 100);
            r.amount = clampf(num(rj, "amount", 50), 0, 100);
            r.edit = rj["edit"].isNumber() ? std::clamp(rj["edit"].integer(0), 0, numRemixEdit - 1) : remixIndex(REMIX_EDITS, numRemixEdit, rj["edit"].str(""), 0);
            r.target = std::clamp(inum(rj, "target", -1), -1, numTracks - 1);
            r.seed = uint32_t(rj["seed"].integer(1));
        }
    }
    // ---- KEY ZONES (section 59; missing: none, the input where it always went)
    s.nZones = 0;
    for (const auto& zj : j["zones"].items()) {
        if (!zj.isObject() || s.nZones >= maxZones) continue;
        KeyZone& z = s.zones[size_t(s.nZones++)];
        z.t = std::clamp(inum(zj, "t", 0), 0, numTracks - 1);
        z.lo = std::clamp(inum(zj, "lo", 0), 0, 127);
        z.hi = std::clamp(inum(zj, "hi", 127), 0, 127);
        z.ch = std::clamp(inum(zj, "ch", 0), 0, 16);
        z.tr = std::clamp(inum(zj, "tr", 0), -48, 48);
        z.vlo = std::clamp(inum(zj, "vlo", 1), 1, 127);
        z.vhi = std::clamp(inum(zj, "vhi", 127), 1, 127);
        z.pedal = inum(zj, "pedal", 1) ? 1 : 0;
        z.thru = std::clamp(inum(zj, "thru", 0), 0, 4);
    }
    readBuses(s, j);
    // ---- MXA-88 hook: song.mix (every field optional; missing: the gentle default)
    const Json& mx = j["mix"];
    if (mx.isObject()) {
        MixSettings& m = s.mix;
        m.gain = clampf(num(mx, "gain", m.gain), -24, 24);
        m.monoBass = inum(mx, "monoBass", m.monoBass) ? 1 : 0;
        m.monoHz = clampf(num(mx, "monoHz", m.monoHz), 40, 300);
        m.width = clampf(num(mx, "width", m.width), 0, 200);
        m.comp = inum(mx, "comp", m.comp) ? 1 : 0;
        { int k = 0; for (const char* key : { "bus", "busThr", "busRatio", "busAtk", "busRel", "busMake", "busMix", "busHp" }) { if (mx[key].isNumber()) m.bus.set(k, float(mx[key].num(0))); ++k; } }
        m.glue = clampf(num(mx, "glue", m.glue), 0, 100);
        m.consoleDrive = clampf(num(mx, "consoleDrive", 0), 0, 100);
        m.consoleOn = num(mx, "consoleOn", 1) != 0;
        m.tape = clampf(num(mx, "tape", m.tape), 0, 100);
        m.limiter = inum(mx, "limiter", m.limiter) ? 1 : 0;
        m.ceiling = clampf(num(mx, "ceiling", m.ceiling), -12, 0);
        m.bits = std::clamp(inum(mx, "bits", m.bits), 4, 16);
        m.dither = inum(mx, "dither", m.dither) ? 1 : 0;
        eqFrom(mx["eq"], m.eq); // the master EQ (section 35; missing: flat)
        for (const auto& ins : mx["inserts"].items()) if (ins.isObject()) insertSlotFrom(ins, m.inserts.add());
        gridFrom(mx, m.inserts);
    }
    { // the machine: "dac": "LADDER" | "CLEAN" | "8-BIT" (or 0, 1, 2); missing, CLEAN
        const Json& dj = j["machine"]["dac"];
        s.machine.dac = dacFrom(dj, DAC_CLEAN); // (missing: CLEAN, the default since 2026-12-09)
        s.machine.led = j["machine"]["led"].integer(0) ? 1 : 0; // (section 68: the LED low-pass on the output; missing, off)
        s.limits = limitsFromJson(j["limits"]);
        if (s.limits.converter >= 0) s.machine.dac = s.limits.converter;
        for (int t = 0; t < s.nTracks; ++t) if (!trackOpen(s.limits, t)) { s.tracks[size_t(t)].mute = 1; s.tracks[size_t(t)].solo = 0; }
    }
    if (j["io"].isObject()) s.io = ioMatrixFromJson(j["io"]);
    else s.io.ensureDefaults();
    for (int t = 0; t < s.nTracks; ++t) {
        const auto& track = s.tracks[size_t(t)];
        auto& route = s.io.tracks[size_t(t)];
        route.inputBus = track.inputBus;
        route.monitor = MonitorMode(track.monitor);
        route.arm = track.arm;
    }
    for (const auto& tm : j["tempo"].items())
        if (tm.isObject()) s.tempo.emplace_back(std::max(0, tm["bar"].integer(0)), bpmIn(tm["bpm"].num(s.bpm)));
    std::stable_sort(s.tempo.begin(), s.tempo.end(), [](const auto& a, const auto& b) { return a.first < b.first; }); // (two at one bar are a step, in their order)
    if (const Json& p = j["play"]; p.isObject()) {
        s.play.on = true;
        s.play.amount = std::clamp(float(p["amount"].num(50)), 0.f, 100.f) / 50;
        const auto& ph = p["phrases"].items(); // (each beginning and its highest place; last, where the music ends)
        for (size_t i = 0; i < ph.size(); i += 2) s.play.phrases.push_back({ float(ph[i].num(0)), i + 1 < ph.size() ? float(ph[i + 1].num(0)) : 0.f });
        for (const auto& q : p["tune"].items()) s.play.tunes.push_back({ float(q[0].num(0)), q[1].integer(-1) });
        for (const auto& l : p["loud"].items()) {
            s.play.loud.emplace_back();
            const auto& x = l.items();
            for (size_t i = 0; i + 1 < x.size(); i += 2) s.play.loud.back().push_back({ float(x[i].num(0)), float(x[i + 1].num(0)) });
        }
        const auto first = [](const auto& a, const auto& b) { return a.at < b.at; };
        s.play.settle();
        std::stable_sort(s.play.tunes.begin(), s.play.tunes.end(), first);
        for (auto& l : s.play.loud) std::stable_sort(l.begin(), l.end(), first);
        reaches(s);
    }
    pluckStrings(s);
    {
        const double swell = std::clamp(j["swell"].num(0), -50.0, 50.0);
        std::vector<TempoPoint> pts;
        const std::vector<Breath> breaths = s.play.breaths();
        bool shaped = swell != 0 || !breaths.empty();
        for (const auto& tm : j["tempo"].items()) {
            if (!tm.isObject()) continue;
            TempoPoint p;
            p.at = int(std::lround(std::clamp(tm["bar"].num(0), 0.0, 9999.0) * 16));
            p.bpm = bpmIn(tm["bpm"].num(s.bpm));
            const std::string to = tm["to"].str("");
            shaped = shaped || p.at % 16 != 0; // (inside a bar: only the curve can be there)
            for (int k = 0; k < TEMPO_TO_COUNT; ++k) if (to == TEMPO_TO_NAMES[k]) { p.to = k; shaped = true; }
            pts.push_back(p);
        }
        std::stable_sort(pts.begin(), pts.end(), [](const TempoPoint& a, const TempoPoint& b) { return a.at < b.at; });
        const int cells = (s.loop[1] - s.loop[0]) * 16;
        if (shaped) s.curve.make(s.bpm, pts, swell, cells);
        if (!breaths.empty() && pts.empty()) s.curve.makeSteady(swell, cells);
        s.curve.breathe(breaths);
        s.lilt.makeSwell(swell);
    }
    for (const auto& t : j["tables"].items()) {
        WaveSet w = waveSetFromJson(t);
        if (w.frames > 0) s.tables.push_back(std::move(w));
    }
    // the tunings: the song's, a track's own over it (a DRUMS track keeps its pads' pitches)
    {
        std::array<float, 128> songTune {};
        const bool songOn = songTable(j, s.key, songTune);
        if (songOn) { s.tune = songTune; s.retuned = true; }
        for (int t = 0; t < s.nTracks; ++t) {
            Track& tr = s.tracks[size_t(t)];
            const Json& tt = j["tracks"][size_t(t)]["tuning"];
            if (tr.mode == 3) continue;
            tr.retuned = tt.isObject() ? trackTable(j, tt, s.key, tr.tune) : songOn;
            if (!tt.isObject() && songOn) tr.tune = songTune;
            tr.microtonal = tr.retuned && microtonalIntervals(tr.tune);
        }
    }
    linkTracks(s);
    readLanes(s, j);
    return s;
}


// ------------------------------------------------------------------ macros
void applyDecay(Track& t) { applyDecayValue(t, t.decay); }

void applyDecayValue(Track& t, float decay) {
    const float mul = s88m::pow(2.f, (clampf(decay, 0, 100) - 50) / 25);
    for (int g = 0; g <= int(t.sounds.size()); ++g)
    for (int k = 0; k <= t.kitPads(); ++k) {
        Patch& P = k == 0 ? t.sound(g) : t.kitOf(g)[size_t(k - 1)];
        ++P.turns;
        const Track::Base& b = t.basesOf(g)[k];
        // shorter: the decay and release scale down and the sustain comes down with them (or a held or drum
        // note, its sustain at full, would not get any shorter); longer: the decay and release scale up
        for (int o = 0; o < numOps; ++o) {
            Op& op = P.ops[size_t(o)];
            op.env.d = b.d[o] * mul; op.env.r = b.r[o] * mul;
            op.env.s = b.s[o] * std::min(1.f, mul * mul);
            // FM6 and FM4 run their own envelopes: DECAY moves their TIME instead (a doubling about 20 of TIME, the
            // chip's rates a doubling about 6 apart: as the other operators' decay, twice as long every 25 of DECAY)
            if (op.type == OP_FM6 || op.type == OP_FM4) op.posY = clampf(b.py[o] - (clampf(decay, 0, 100) - 50) * 0.78f, 0, 127);
            // a plucked string, piano, or struck key rings by its own losses, not by an envelope: DECAY moves its ring;
            // at 50 it is as the sound was made
            if (op.type == OP_GUITAR || op.type == OP_PIANO || op.type == OP_STRUCK) op.damp = clampf(b.damp[o] + clampf(decay, 0, 100) - 50, 0, 100);
        }
        P.menv.d = b.md * mul;
        P.menv.r = b.mr * mul;
    }
}

void applyDrumMacros(Track& t) { // the track's DRIVE and ENV move every pad from where it is
    if (t.mode != MODE_DRUMS) return;
    const float dd = t.patch.drive - t.base[0].drive, de = t.patch.fenv - t.base[0].fenv;
    for (int g = 0; g <= int(t.sounds.size()); ++g)
        for (int k = 0; k < t.pads(); ++k) {
            Patch& P = t.kitOf(g)[size_t(k)];
            const Track::Base* B = t.basesOf(g);
            ++P.turns;
            P.drive = clampf(B[k + 1].drive + dd, 0, 127);
            P.fenv = clampf(B[k + 1].fenv + de, -127, 127);
        }
}

// ------------------------------------------------------------------ host parameters
const float TP_MIN[TP_COUNT] = { 0, -100, 0, 0, 0, -127, 0, 0, 0, 0, 0 };
const float TP_MAX[TP_COUNT] = { 100, 100, 127, 127, 127, 127, 100, 127, 100, 100, 100 };
namespace {
const char* const TP_IDS[TP_COUNT] = { "level", "pan", "cutoff", "res", "drive", "env", "decay", "age", "sendA", "sendB", "sendC" };
const char* const TP_NAMES[TP_COUNT] = { "LEVEL", "PAN", "CUTOFF", "RESONANCE", "DRIVE", "ENV", "DECAY", "AGE", "SEND A", "SEND B", "SEND C" };
const float TP_DEF[TP_COUNT] = { 80, 0, 110, 10, 0, 0, 50, 0, 0, 0, 0 };
} // namespace

ParamInfo paramInfo(int i, char* id, char* name) {
    const TrackParamAt at = trackParamAt(i);
    if (at.t >= 0 && !at.eq) {
        const int t = at.t, k = at.k;
        std::snprintf(id, 32, "t%d_%s", t + 1, TP_IDS[k]);
        std::snprintf(name, 32, "T%d %s", t + 1, TP_NAMES[k]);
        return { id, name, TP_MIN[k], TP_MAX[k], TP_DEF[k] };
    }
    if (at.t >= 0 && at.eq) {
        static const char* const IDS[EP_COUNT] = { "eqLow", "eqMid", "eqMidF", "eqHigh" };
        static const char* const NAMES[EP_COUNT] = { "EQ LOW", "EQ MID", "EQ MID FREQ", "EQ HIGH" };
        const int t = at.t, k = at.k;
        std::snprintf(id, 32, "t%d_%s", t + 1, IDS[k]);
        std::snprintf(name, 32, "T%d %s", t + 1, NAMES[k]);
        return { id, name, 0, 127, k == EP_MIDF ? EqSettings {}.midF : 64.f };
    }
    if (i == P_MASTER) {
        std::snprintf(id, 32, "master");
        std::snprintf(name, 32, "MASTER");
        return { id, name, 0, 100, 85 };
    }
    if (i == P_STUTTER) {
        std::snprintf(id, 32, "stutter");
        std::snprintf(name, 32, "STUTTER");
        return { id, name, 0, 1, 0 };
    }
    if (i == P_STUTTER_LEN) {
        std::snprintf(id, 32, "stutterLen");
        std::snprintf(name, 32, "STUTTER LEN");
        return { id, name, 0, float(numStutterLen - 1), 2 };
    }
    if (i == P_REMIX_MODE) { std::snprintf(id, 32, "remixMode"); std::snprintf(name, 32, "TRANSITION MODE"); return { id, name, 0, float(RM_COUNT - 1), 0 }; }
    if (i == P_REMIX_LEN) { std::snprintf(id, 32, "remixLen"); std::snprintf(name, 32, "TRANSITION LEN"); return { id, name, 0, float(numRemixLen - 1), 2 }; }
    if (i == P_REMIX_MIX) { std::snprintf(id, 32, "remixMix"); std::snprintf(name, 32, "TRANSITION MIX"); return { id, name, 0, 100, 100 }; }
    if (i >= P_BUS && i < P_MEQ) {
        static const char* const IDS[BP_COUNT] = { "level", "pan", "vca" };
        static const char* const NAMES[BP_COUNT] = { "LEVEL", "PAN", "VCA" };
        const int b = (i - P_BUS) / BP_COUNT, k = (i - P_BUS) % BP_COUNT;
        std::snprintf(id, 32, "b%d_%s", b + 1, IDS[k]);
        std::snprintf(name, 32, "BUS %d %s", b + 1, NAMES[k]);
        return { id, name, k == BP_PAN ? -100.f : 0.f, k == BP_VCA ? 200.f : 100.f, k == BP_PAN ? 0.f : 100.f };
    }
    if (i >= P_MEQ && i < numLegacyParams) {
        static const char* const IDS[EP_COUNT] = { "masterEqLow", "masterEqMid", "masterEqMidF", "masterEqHigh" };
        static const char* const NAMES[EP_COUNT] = { "MASTER EQ LOW", "MASTER EQ MID", "MASTER EQ MID FREQ", "MASTER EQ HIGH" };
        const int k = i - P_MEQ;
        std::snprintf(id, 32, "%s", IDS[k]);
        std::snprintf(name, 32, "%s", NAMES[k]);
        return { id, name, 0, 127, k == EP_MIDF ? EqSettings {}.midF : 64.f };
    }
    const int t = std::clamp(i - P_MUTE, 0, numTracks - 1);
    std::snprintf(id, 32, "t%d_mute", t + 1);
    std::snprintf(name, 32, "T%d MUTE", t + 1);
    return { id, name, 0, 1, 0 };
}

int paramIndex(const std::string& id) {
    char a[32], b[32];
    for (int i = 0; i < numPerformTargets; ++i) if (id == paramInfo(i, a, b).id) return i;
    return -1;
}

float paramFromSong(const Song& s, int i) {
    const TrackParamAt at = trackParamAt(i);
    if (at.t >= 0 && !at.eq) {
        const Track& t = s.tracks[size_t(at.t)];
        switch (at.k) {
        case TP_LEVEL: return t.level;
        case TP_PAN: return t.pan;
        case TP_CUTOFF: return t.patch.cut;
        case TP_RES: return t.patch.res;
        case TP_DRIVE: return t.patch.drive;
        case TP_ENV: return t.patch.fenv;
        case TP_DECAY: return t.decay;
        case TP_AGE: return t.patch.age;
        default: return t.sends[at.k - TP_SENDA];
        }
    }
    if (at.t >= 0 && at.eq) {
        const EqSettings& e = s.tracks[size_t(at.t)].eq;
        switch (at.k) { case EP_LOW: return e.low; case EP_MID: return e.mid; case EP_MIDF: return e.midF; default: return e.high; }
    }
    if (i == P_MASTER) return s.master;
    if (i == P_STUTTER) return s.stutterOn;
    if (i == P_STUTTER_LEN) return s.stutterLen;
    if (i == P_REMIX_MODE) return float(s.remix.mode);
    if (i == P_REMIX_LEN) return float(s.remix.length);
    if (i == P_REMIX_MIX) return s.remix.mix;
    if (i >= P_BUS && i < P_MEQ) {
        const MixBus& b = s.buses[size_t((i - P_BUS) / BP_COUNT)];
        const int k = (i - P_BUS) % BP_COUNT;
        return k == BP_LEVEL ? b.level : k == BP_PAN ? b.pan : b.vca;
    }
    if (i >= P_MEQ && i < numLegacyParams) {
        const EqSettings& e = s.mix.eq;
        switch (i - P_MEQ) { case EP_LOW: return e.low; case EP_MID: return e.mid; case EP_MIDF: return e.midF; default: return e.high; }
    }
    return float(s.tracks[size_t(std::clamp(i - P_MUTE, 0, numTracks - 1))].mute);
}

void paramToSong(Song& s, int i, float v) {
    if (i < 0) return;
    const TrackParamAt at = trackParamAt(i);
    if (at.t >= int(s.tracks.size())) return;
    if (at.t >= 0 && !at.eq) {
        Track& t = s.tracks[size_t(at.t)];
        switch (at.k) {
        case TP_LEVEL: t.level = v; break;
        case TP_PAN: t.pan = v; break;
        case TP_CUTOFF: t.patch.cut = v; break;
        case TP_RES: t.patch.res = v; break;
        case TP_DRIVE: t.patch.drive = v; applyDrumMacros(t); break;
        case TP_ENV: t.patch.fenv = v; applyDrumMacros(t); break;
        case TP_DECAY: t.decay = v; applyDecay(t); return;
        case TP_AGE: t.patch.age = v; break;
        default: t.sends[at.k - TP_SENDA] = v;
        }
        if (at.k >= TP_CUTOFF && at.k <= TP_AGE) ++t.patch.turns;
        return;
    }
    if (at.t >= 0 && at.eq) {
        EqSettings& e = s.tracks[size_t(at.t)].eq;
        v = clampf(v, 0, 127);
        switch (at.k) { case EP_LOW: e.low = v; break; case EP_MID: e.mid = v; break; case EP_MIDF: e.midF = v; break; default: e.high = v; }
    }
    else if (i == P_MASTER) s.master = v;
    else if (i == P_STUTTER) s.stutterOn = v;
    else if (i == P_STUTTER_LEN) { s.stutterLen = v; static const int LS[numStutterLen] = { 1, 2, 3, 4, 0 }; s.remix.slice = LS[std::clamp(int(std::lround(v)), 0, numStutterLen - 1)]; }
    else if (i == P_REMIX_MODE) s.remix.mode = std::clamp(int(std::lround(v)), 0, RM_COUNT - 1);
    else if (i == P_REMIX_LEN) s.remix.length = std::clamp(int(std::lround(v)), 0, numRemixLen - 1);
    else if (i == P_REMIX_MIX) s.remix.mix = clampf(v, 0, 100);
    else if (i >= P_BUS && i < P_MEQ) {
        MixBus& b = s.buses[size_t((i - P_BUS) / BP_COUNT)];
        const int k = (i - P_BUS) % BP_COUNT;
        if (k == BP_PAN) b.pan = clampf(v, -100, 100);
        else (k == BP_LEVEL ? b.level : b.vca) = clampf(v, 0, 200);
    }
    else if (i >= P_MEQ && i < numLegacyParams) {
        EqSettings& e = s.mix.eq;
        v = clampf(v, 0, 127);
        switch (i - P_MEQ) { case EP_LOW: e.low = v; break; case EP_MID: e.mid = v; break; case EP_MIDF: e.midF = v; break; default: e.high = v; }
    }
    else if (i < numPerformTargets) s.tracks[size_t(i - P_MUTE)].mute = v >= 0.5f || !trackOpen(s.limits, i - P_MUTE) ? 1 : 0;
}

namespace {
// a track's, from its part of the song (a track the song has not: as a new one's)
float trackParamIn(const Json& t, int k) {
    switch (k) {
    case TP_LEVEL: return float(t["level"].num(TP_DEF[k]));
    case TP_PAN: return float(t["pan"].num(TP_DEF[k]));
    case TP_CUTOFF: return float(t["patch"]["cut"].num(TP_DEF[k]));
    case TP_RES: return float(t["patch"]["res"].num(TP_DEF[k]));
    case TP_DRIVE: return float(t["patch"]["drive"].num(TP_DEF[k]));
    case TP_ENV: return float(t["patch"]["fenv"].num(TP_DEF[k]));
    case TP_DECAY: return float(t["decay"].num(TP_DEF[k]));
    case TP_AGE: return float(t["patch"]["age"].num(TP_DEF[k]));
    default: return float(t["sends"][size_t(k - TP_SENDA)].num(0));
    }
}
float eqParamIn(const Json& owner, int k) {
    static const char* const KEYS[EP_COUNT] = { "low", "mid", "midF", "high" };
    static const float midF = EqSettings {}.midF;
    return float(owner["eq"][KEYS[k]].num(k == EP_MIDF ? midF : 64.f));
}
} // namespace

void paramsFromJson(const Json& song, float* all) { // (the status asks thirty times a second: each track is looked up once)
    const Json& tracks = song["tracks"];
    for (int t = 0; t < numTracks; ++t) {
        const Json& of = tracks[size_t(t)];
        for (int k = 0; k < TP_COUNT; ++k) all[trackParam(t, k)] = trackParamIn(of, k);
        for (int k = 0; k < EP_COUNT; ++k) all[trackEqParam(t, k)] = eqParamIn(of, k);
    }
    for (int i = P_MASTER; i < numParams; ++i) if (trackParamAt(i).t < 0) all[i] = paramFromJson(song, i);
}

float paramFromJson(const Json& song, int i) {
    const TrackParamAt at = trackParamAt(i);
    if (at.t >= 0) { const Json& t = song["tracks"][size_t(at.t)]; return at.eq ? eqParamIn(t, at.k) : trackParamIn(t, at.k); }
    if (i == P_MASTER) return float(song["master"].num(85));
    if (i == P_STUTTER) return float(song["perform"]["stutter"].num(0));
    if (i == P_STUTTER_LEN) return float(song["perform"]["stutterLen"].num(2));
    if (i == P_REMIX_MODE) { const Json& m = song["remix"]["mode"]; return float(m.isNumber() ? m.integer(0) : remixModeIndex(m.str(""), 0)); }
    if (i == P_REMIX_LEN) { const Json& m = song["remix"]["length"]; return float(m.isNumber() ? m.integer(2) : remixIndex(REMIX_LENGTHS, numRemixLen, m.str(""), 2)); }
    if (i == P_REMIX_MIX) return float(song["remix"]["mix"].num(100));
    if (i >= P_BUS && i < P_MEQ) {
        const Json& b = song["buses"][size_t((i - P_BUS) / BP_COUNT)];
        const int k = (i - P_BUS) % BP_COUNT;
        return k == BP_LEVEL ? float(b["level"].num(100)) : k == BP_PAN ? float(b["pan"].num(0)) : float(b["vca"].num(100));
    }
    if (i >= P_MEQ && i < numLegacyParams) return eqParamIn(song["mix"], i - P_MEQ);
    return float(song["tracks"][size_t(std::clamp(i - P_MUTE, 0, numTracks - 1))]["mute"].num(0));
}

void paramToJson(Json& song, int i, float v) {
    const Json num(double(std::round(v * 100) / 100));
    if (i < 0) return;
    const TrackParamAt at = trackParamAt(i);
    if (at.t >= 0 && !at.eq) {
        Json* tracks = song.find("tracks");
        if (tracks == nullptr || !tracks->isArray() || size_t(at.t) >= tracks->size()) return;
        Json& t = tracks->at(size_t(at.t));
        const int k = at.k;
        switch (k) {
        case TP_LEVEL: t.set("level", num); break;
        case TP_PAN: t.set("pan", num); break;
        case TP_DECAY: t.set("decay", num); break;
        case TP_CUTOFF: case TP_RES: case TP_AGE: case TP_DRIVE: case TP_ENV: {
            Json* p = t.find("patch");
            if (p == nullptr || !p->isObject()) p = &t.set("patch", Json::object());
            p->set(k == TP_CUTOFF ? "cut" : k == TP_RES ? "res" : k == TP_AGE ? "age" : k == TP_DRIVE ? "drive" : "fenv", num);
            break;
        }
        default: {
            Json* s = t.find("sends");
            if (s == nullptr || !s->isArray()) s = &t.set("sends", Json::array());
            while (s->size() < 3) s->push(Json(0));
            s->at(size_t(k - TP_SENDA)) = num;
        }
        }
        return;
    }
    // an eq in an object (a track's, the master's), made (flat, as the defaults) if it has none
    auto eqIn = [](Json& owner) -> Json& {
        Json* e = owner.find("eq");
        if (e == nullptr || !e->isObject()) {
            const EqSettings d;
            Json o = Json::object();
            o.set("on", 1); o.set("low", 64); o.set("lowF", double(d.lowF)); o.set("mid", 64); o.set("midF", double(d.midF));
            o.set("midQ", double(d.midQ)); o.set("high", 64); o.set("highF", double(d.highF));
            e = &owner.set("eq", o);
        }
        return *e;
    };
    static const char* const EQ_KEYS[EP_COUNT] = { "low", "mid", "midF", "high" };
    if (at.t >= 0 && at.eq) { // the track's eq
        Json* tracks = song.find("tracks");
        const size_t t = size_t(at.t);
        if (tracks == nullptr || !tracks->isArray() || t >= tracks->size()) return;
        eqIn(tracks->at(t)).set(EQ_KEYS[at.k], num);
        return;
    }
    if (i == P_MASTER) { song.set("master", num); return; }
    if (i == P_STUTTER || i == P_STUTTER_LEN) {
        Json* pf = song.find("perform");
        if (pf == nullptr || !pf->isObject()) pf = &song.set("perform", Json::object());
        pf->set(i == P_STUTTER ? "stutter" : "stutterLen", num);
        return;
    }
    if (i == P_REMIX_MODE || i == P_REMIX_LEN || i == P_REMIX_MIX) {
        Json* r = song.find("remix");
        if (r == nullptr || !r->isObject()) r = &song.set("remix", Json::object());
        if (i == P_REMIX_MODE) r->set("mode", Json(REMIX_MODES[std::clamp(int(std::lround(v)), 0, RM_COUNT - 1)]));
        else if (i == P_REMIX_LEN) r->set("length", Json(REMIX_LENGTHS[std::clamp(int(std::lround(v)), 0, numRemixLen - 1)]));
        else r->set("mix", num);
        return;
    }
    if (i >= P_BUS && i < P_MEQ) { // a bus the song has (none: nothing to set)
        Json* buses = song.find("buses");
        const size_t b = size_t((i - P_BUS) / BP_COUNT);
        const int k = (i - P_BUS) % BP_COUNT;
        if (buses != nullptr && buses->isArray() && b < buses->size() && buses->at(b).isObject()) buses->at(b).set(k == BP_LEVEL ? "level" : k == BP_PAN ? "pan" : "vca", num);
        return;
    }
    if (i >= P_MEQ && i < numLegacyParams) { // the master EQ, in song.mix
        Json* mx = song.find("mix");
        if (mx == nullptr || !mx->isObject()) mx = &song.set("mix", Json::object());
        eqIn(*mx).set(EQ_KEYS[i - P_MEQ], num);
        return;
    }
    if (i < numPerformTargets) {
        Json* tracks = song.find("tracks");
        if (tracks != nullptr && tracks->isArray() && size_t(i - P_MUTE) < tracks->size()) tracks->at(size_t(i - P_MUTE)).set("mute", v >= 0.5f ? 1 : 0);
    }
}

// (for the AUDIO track's editor, section 44: an effect and an EQ as the song writes them)
void insertSlotFromJson(const Json& j, InsertSlot& is) { insertSlotFrom(j, is); }
void eqFromJson(const Json& j, EqSettings& q) { eqFrom(j, q); }

} // namespace s88
