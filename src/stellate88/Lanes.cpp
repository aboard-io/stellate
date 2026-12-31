// The song's automation (Lanes.h).
#include "Lanes.h"
#include "OrganConsole.h"
#include "Engine.h"
#include "Json.h"
#include "Model.h"
#include "Turning.h"
#include <algorithm>
#include <cmath>
#include <string>

namespace s88 {
bool parseMixEdit(const Json& path, const Json& val, Command& outCmd); // (Studio.cpp)

namespace {
bool onManual(Song& s, const LanePlace& p) {
    if (p.kind != LK_SOUND || p.b >= 0 || p.a < 0 || p.a >= s.nTracks) return false;
    const auto& tr = s.tracks[size_t(p.a)];
    const auto* dial = turnPlace(s, {p.f, p.a, p.b, p.c});
    const auto matches = [&](int k, const Op& o) {
        if (wheel(o)) return dial == &tr.patch.ops[size_t(k)].posZ;
        return o.type == OP_NET && o.rotaryKnob > 0 && dial == &tr.patch.rack[o.rotaryKnob - 1];
    };
    for (int k = 0; k < numOps; ++k)
        if (matches(k, tr.patch.ops[size_t(k)])) return true;
    for (const auto& layer : tr.layers)
        if (matches(layer.op, layer.patch.ops[size_t(layer.op)])) return true;
    return false;
}

Patch* soundOf(Song& s, const LanePlace& p) {
    if (p.a < 0 || p.a >= s.nTracks) return nullptr;
    Track& t = s.tracks[size_t(p.a)];
    if (p.b < 0) return &t.patch;
    return p.b < int(t.kit.size()) ? &t.kit[size_t(p.b)] : nullptr;
}
// a sound's place that Turning does not know, as a number that is not whole
InsertRow* gridRow(Song& s,const LanePlace& p) {
    if (p.a==-1) return &s.mix.inserts;
    if (p.a<=-2 && p.a>=-1-s.nBuses) return &s.buses[-2-p.a].inserts;
    if (p.a<0 || p.a>=s.nTracks) return nullptr;
    auto& t=s.tracks[p.a];
    if (p.b<0) return &t.inserts;
    return p.b<int(t.kit.size()) ? &t.kit[p.b].strip.inserts : nullptr;
}
float* placeOf(Song& s, const LanePlace& p) {
    if (p.kind==LK_JOIN || p.kind==LK_SEND_MODE) {
        auto r=gridRow(s,p);
        if (!r || p.c<0) return nullptr;
        if (p.kind==LK_SEND_MODE) return r->has(p.c) ? &(*r)[p.c].send.mode : nullptr;
        if (p.c>=int(r->joins.size())) return nullptr;
        auto& j=r->joins[p.c];
        return p.d ? &j.split : &j.level;
    }
    Patch* const q = soundOf(s, p);
    if (q == nullptr) return nullptr;
    Op* const o = p.c >= 0 && p.c < numOps ? &q->ops[size_t(p.c)] : nullptr;
    switch (p.kind) {
    case LK_STRIP_LEVEL: return &q->strip.level;
    case LK_STRIP_PAN: return &q->strip.pan;
    case LK_STRIP_DEPTH: return q->strip.depth >= 0 ? &q->strip.depth : nullptr;
    case LK_STRIP_SEND: return p.c >= 0 && p.c < numBuses ? &q->strip.sends[p.c] : nullptr;
    case LK_GLIDE: return &q->glide;
    case LK_OP_DECAY: return o ? &o->env.d : nullptr;
    default: return nullptr;
    }
}
TurnKey keyOf(const LanePlace& p) { return { p.f, p.a, p.b, p.c }; }
LanePlace mixPlace(int f, int a = 0, int b = 0, int c = 0) { return lanePlaceOfMix(f, a, b, c); }
} // namespace

LanePlace lanePlaceOfMix(int f, int a, int b, int c) { LanePlace p; p.kind = LK_MIX; p.f = f; p.a = a; p.b = b; p.c = c; return p; }

LanePlace lanePlace(const Json& path) {
    LanePlace p;
    if (!path.isArray() || path.size() == 0) return p;
    const auto word = [&](size_t i) { return i < path.size() ? path[i].str("") : std::string(); };
    const size_t end=path.size();
    if (end>=4 && (word(end-3)=="joins" ||
        (word(end-3)=="inserts" && word(end-1)=="send"))) {
        p.b=-1;
        if (word(0)=="mix" && end==4) p.a=-1;
        else if (word(0)=="buses" && end==5 && path[1].integer(-1)>=0)
            p.a=-2-std::min(numBuses,path[1].integer(-1));
        else if (word(0)=="tracks" && (end==5 || end==8)) {
            p.a=path[1].integer(-1);
            if (p.a<0) return {};
            if (end==8) {
                p.b=path[3].integer(-1);
                if (p.b<0 || word(2)!="kit" || word(4)!="strip") return {};
            }
        } else return {};
        p.c=path[end-2].integer(-1);
        p.kind=word(end-3)=="joins" ? LK_JOIN : LK_SEND_MODE;
        p.d=word(end-1)=="split";
        if (p.kind==LK_JOIN && !p.d && word(end-1)!="level") return {};
        return p;
    }
    if (word(0) == "tracks" && path.size() >= 3 && path[size_t(1)].isNumber()) {
        const int t = path[size_t(1)].integer(-1);
        if (t < 0 || t >= numTracks) return p;
        if (path.size() == 3 && word(2) == "decay") { p.kind = LK_PARAM; p.f = trackParam(t, TP_DECAY); return p; }
        const bool kit = word(2) == "kit";
        if (kit || word(2) == "patch") {
            size_t at = 3;
            p.a = t; p.b = kit ? path[at++].integer(-2) : -1; p.c = -1;
            if (p.b < -1 || p.b >= maxPads) return {};
            const std::string k = word(at);
            const size_t more = path.size() - at;
            if (!kit && more == 1) { // (what the whole track's own knobs move: a kit's drums with it)
                static const struct { const char* name; int k; } OWN[] = { { "cut", TP_CUTOFF }, { "res", TP_RES }, { "drive", TP_DRIVE }, { "fenv", TP_ENV }, { "age", TP_AGE } };
                for (const auto& o : OWN) if (k == o.name) { p = {}; p.kind = LK_PARAM; p.f = trackParam(t, o.k); return p; }
            }
            if (k == "strip" && more == 2 && word(at + 1) == "level") { p.kind = LK_STRIP_LEVEL; return p; }
            if (k == "strip" && more == 2 && word(at + 1) == "pan") { p.kind = LK_STRIP_PAN; return p; }
            if (k == "strip" && more == 2 && word(at + 1) == "depth") { p.kind = LK_STRIP_DEPTH; return p; }
            if (k == "strip" && more == 3 && word(at + 1) == "sends") { p.kind = LK_STRIP_SEND; p.c = path[at + 2].integer(-1); return p.c >= 0 && p.c < numBuses ? p : LanePlace {}; }
            if (k == "note" && more == 1) { p.kind = LK_NOTE; return p; }
            if (k == "grit" && more == 1) { p.kind = LK_GRIT; return p; }
            if (k == "glide" && more == 1) { p.kind = LK_GLIDE; return p; }
            if (k == "rack" && more == 2) {
                p.kind = LK_SOUND; p.f = TURN_RACK;
                p.c = path[at + 1].integer(-1);
                return p.c >= 0 && p.c < 12 ? p : LanePlace {};
            }
            const bool op = k == "ops" && more >= 3;
            if (op) {
                p.c = path[at + 1].integer(-1);
                if (p.c < 0 || p.c >= numOps) return {};
                const std::string q = word(at + 2);
                if (more == 4 && q == "env" && word(at + 3) == "d") { p.kind = LK_OP_DECAY; return p; }
            }
            if (more == (op ? 3u : 1u) && (p.f = soundField(word(op ? at + 2 : at), op)) >= 0) { p.kind = LK_SOUND; return p; }
            p = {};
        }
    }
    Command m;
    static const Json nought(0.0);
    return parseMixEdit(path, nought, m) ? mixPlace(m.a, m.b, m.c, m.d) : p;
}

LanePlace lanePlaceOfParam(int i) {
    static const int EQ[EP_COUNT] = { 1, 3, 4, 6 }; // (EP_LOW, EP_MID, EP_MIDF, EP_HIGH, as MIX_TRK_EQ has them)
    const TrackParamAt at = trackParamAt(i);
    if (at.t >= 0 && at.eq) return mixPlace(MIX_TRK_EQ, at.t, EQ[at.k]);
    if (at.t >= 0) {
        if (at.k == TP_LEVEL) return mixPlace(MIX_TRK_LEVEL, at.t);
        if (at.k == TP_PAN) return mixPlace(MIX_TRK_PAN, at.t);
        if (at.k >= TP_SENDA && at.k < TP_SENDA + 3) return mixPlace(MIX_TRK_SEND, at.t, at.k - TP_SENDA);
    } else if (i == P_MASTER) return mixPlace(MIX_MASTER);
    else if (i >= P_BUS && i < P_MEQ) {
        const int b = (i - P_BUS) / BP_COUNT, k = (i - P_BUS) % BP_COUNT;
        return mixPlace(k == BP_LEVEL ? MIX_BUS_LEVEL : k == BP_PAN ? MIX_BUS_PAN : MIX_BUS_VCA, b);
    } else if (i >= P_MEQ && i < numLegacyParams) return mixPlace(MIX_MASTER_EQ, 0, EQ[i - P_MEQ]);
    LanePlace p; p.kind = LK_PARAM; p.f = i;
    return p;
}

bool laneOpensSend(const LanePlace& p) { return p.kind == LK_MIX && p.f == MIX_BUS_SEND && p.a != p.b; }

bool laneRead(Song& s, const LanePlace& p, float& v) {
    switch (p.kind) {
    case LK_NONE: return false;
    case LK_PARAM: { if (const TrackParamAt at = trackParamAt(p.f); at.t >= s.nTracks) return false; v = paramFromSong(s, p.f); return true; }
    case LK_MIX:
        if (p.f == MIX_BPM) { v = float(s.bpm); return true; }
        if (p.f == MIX_SWING) { v = float(s.swing); return true; }
        if (p.f >= MIX_TRK_LEVEL && p.f <= MIX_TRK_SEND && p.a >= s.nTracks) return false;
        [[fallthrough]];
    case LK_SOUND: { const float* q = turnPlace(s, keyOf(p)); if (q == nullptr) return false; v = *q; return true; }
    case LK_NOTE: case LK_GRIT: { const Patch* q = soundOf(s, p); if (q == nullptr) return false; v = float(p.kind == LK_NOTE ? q->note : q->grit); return true; }
    default: { const float* q = placeOf(s, p); if (q == nullptr) return false; v = *q; return true; }
    }
}

void laneWrite(Song& s, const LanePlace& p, float v) {
    switch (p.kind) {
    case LK_NONE: return;
    case LK_PARAM: paramToSong(s, p.f, v); return;
    case LK_MIX: applyMixField(s, p.f, p.a, p.b, p.c, v); return;
    case LK_SOUND: turnPut(s, keyOf(p), v); return;
    case LK_NOTE: case LK_GRIT:
        if (Patch* q = soundOf(s, p)) {
            (p.kind == LK_NOTE ? q->note : q->grit) = std::clamp(int(std::lround(v)), 0, 127);
            ++q->turns;
        }
        return;
    default:
        if (float* q = placeOf(s, p)) {
            *q = p.kind==LK_SEND_MODE ? std::clamp(v,0.f,3.f) :
                p.kind==LK_JOIN ? std::clamp(v,0.f,100.f) : v;
            if (p.kind == LK_GLIDE || p.kind == LK_OP_DECAY) ++soundOf(s, p)->turns;
        }
    }
}

float SongLane::height(double bar) const {
    if (points.empty()) return 0;
    const auto next = std::upper_bound(points.begin(), points.end(), bar, [](double b, const Point& p) { return b < p.bar; });
    if (next == points.begin()) return points.front().val;
    const Point& a = *(next - 1);
    if (next == points.end()) return a.val;
    const double t = std::clamp((bar - a.bar) / std::max(1e-6, next->bar - a.bar), 0.0, 1.0);
    double u = t;
    switch (a.curve) {
    case EXP: u = t * t * t; break;
    case LOG: u = 1 - (1 - t) * (1 - t) * (1 - t); break;
    case SMOOTH: u = t * t * (3 - 2 * t); break;
    case STEP: u = 0; break;
    default: break;
    }
    return float(a.val + (next->val - a.val) * u);
}

void readLanes(Song& s, const Json& j) {
    s.autos.clear();
    s.labLane=false;
    for (const Json& l : j["autos"].items()) {
        if (int(s.autos.size()) >= LANES_MOST) break;
        // Model Lab controls, like insert controls, follow the voice control
        // interval. A note must see the same setting at any host block size.
        if (l["at"].str("").find(".patch.instrument.controls.") != std::string::npos)
            s.labLane = true;
        SongLane x;
        // (every lane that was sent has its number, so that the page finds the value of each: one that goes nowhere has no way)
        x.id = 2166136261u;
        for (const char c : l["id"].str("")) x.id = (x.id ^ uint8_t(c)) * 16777619u;
        x.lo = float(l["lo"].num(0)); x.hi = float(l["hi"].num(1));
        x.adds = l["add"].integer(0) != 0;
        x.based = l["base"].isNumber(); x.base = float(l["base"].num(0));
        const Json& p = l["pts"];
        for (size_t i = 0; i + 2 < p.size() && x.points.size() < 4096; i += 3)
            x.points.push_back({ p[i].num(0), std::clamp(float(p[i + 1].num(0)), 0.f, 1.f), uint8_t(std::clamp(p[i + 2].integer(0), 0, int(SongLane::STEP))) });
        std::stable_sort(x.points.begin(), x.points.end(), [](const SongLane::Point& a, const SongLane::Point& b) { return a.bar < b.bar; });
        for (const Json& w : l["to"].items()) {
            SongLane::Way way;
            // Page lanes usually arrive bound already. Resolve a public
            // address once here, just as for a hand on the same control.
            const Json bound = modelPath(j, w["p"], &way.control);
            way.to = lanePlace(bound.isArray() ? bound : w["p"]);
            // Raw and lifted wheels follow the same 16-frame interval
            // as their named panel, including during silent spin-up.
            if (bound.isArray() || onManual(s, way.to)) s.labLane = true;
            float v = 0;
            if (int(x.ways.size()) >= LANE_PLACES || !laneRead(s, way.to, v)) continue;
            for (const Json& m : w["m"].items()) if (way.map.size() < 256) way.map.push_back(float(m.num(0)));
            const auto& a=way.to;
            if ((a.kind==LK_JOIN || a.kind==LK_SEND_MODE) && !x.points.empty()) {
                auto& row=*gridRow(s,a);
                if (a.kind==LK_SEND_MODE) row[a.c].send.automated=true;
                else if (!row.parallel() && row.size()<=15) {
                    // A unity chain can cease to be unity on the first beat.
                    for (int k=0;k<row.size();++k) if (row[k].type!=INS_OFF) row.order.push_back(k);
                    row.shape=3;
                }
            }
            if(a.kind==LK_MIX && !x.points.empty()) {
                auto mark=[&](InsertRow& slots) {
                    if(slots.has(a.b) && isLab(slots[a.b].type)) {
                        s.labLane=true;
                        if(a.c==157) slots[a.b].labReturn=true;
                    }
                };
                if(a.f==MIX_TRK_INS_P || a.f==MIX_TRK_INS_MIX) mark(s.tracks[a.a].inserts);
                if(a.f==MIX_BUS_INS_P || a.f==MIX_BUS_INS_MIX) mark(s.buses[a.a].inserts);
                if(a.f==MIX_MST_INS_P || a.f==MIX_MST_INS_MIX) mark(s.mix.inserts);
            }
            x.ways.push_back(std::move(way));
        }
        if (x.points.empty()) x.ways.clear();
        s.autos.push_back(std::move(x));
    }
    // (a send that a lane may open is open to the order that the buses are mixed in)
    s.orderBuses();
}

void laneStrip(const Song& s, int track, int pad, const Json& strip, std::vector<LanePlace>& out) {
    if (track < 0 || track >= s.nTracks || pad < 0 || pad >= int(s.tracks[size_t(track)].kit.size())) return;
    const PadStrip& was = s.tracks[size_t(track)].kit[size_t(pad)].strip;
    for (const SongLane& l : s.autos) for (const auto& w : l.ways) {
        const LanePlace& p = w.to;
        if (p.a != track || p.b != pad) continue;
        const bool moved = p.kind == LK_STRIP_LEVEL ? std::fabs(strip["level"].num(100) - double(was.level)) > 1e-4
            : p.kind == LK_STRIP_PAN ? std::fabs(strip["pan"].num(0) - double(was.pan)) > 1e-4
            : p.kind == LK_STRIP_DEPTH ? std::fabs(strip["depth"].num(-1) - double(was.depth)) > 1e-4
            : p.kind == LK_STRIP_SEND && std::fabs(strip["sends"][size_t(p.c)].num(0) - double(was.sends[p.c])) > 1e-4;
        if (moved) out.push_back(p);
    }
}

// ---------------------------------------------------------------- played
void LaneRun::adopt(Song& s, const std::vector<LanePlace>& hands, bool another) {
    const int had = many;
    std::copy_n(runs, had, was);
    many = std::min(int(s.autos.size()), LANES_MOST);
    uint64_t going = 0;
    manuals = 0;
    for (int i = 0; i < many; ++i) {
        const SongLane& l = s.autos[size_t(i)];
        Run& r = runs[i];
        r = {};
        r.id = l.id;
        for (const auto& w : l.ways)
            if (onManual(s, w.to)) manuals |= uint64_t(1) << i;
        for (size_t k = 0; k < l.ways.size(); ++k) { laneRead(s, l.ways[k].to, r.rest[k]); r.now[k] = r.rest[k]; }
        if (!another && !l.ways.empty()) for (int o = 0; o < had; ++o) if (was[o].id == l.id) { r.taken = was[o].taken; if (on >> o & 1) going |= 1ull << i; }
    }
    on = going;
    left = 0;
    of = &s;
    for (const LanePlace& p : hands) hand(p);
}

void LaneRun::hand(const LanePlace& p) {
    if (of == nullptr || p.kind == LK_NONE) return;
    for (int i = 0; i < many; ++i)
        for (const auto& w : of->autos[size_t(i)].ways) if (w.to == p) { runs[i].taken = true; on &= ~(1ull << i); }
}

void LaneRun::hand(Song& s, const LanePlace& p, float v) {
    for (int i = 0; i < many; ++i) {
        const auto& ways = s.autos[size_t(i)].ways;
        for (size_t k = 0; k < ways.size(); ++k) if (ways[k].to == p && std::fabs(runs[i].rest[k] - v) > 1e-4f) { hand(p); return; }
    }
}

void LaneRun::step(Song& s, bool playing, double bar, int n, double sr, bool turned,
                   double manualBar) {
    begins = false;
    if (many == 0) return;
    const bool here = playing && bar >= 0;
    if (here) left = 0;
    else if (on != 0 && left == 0) { // (it goes back, over a moment: not a click where a level was)
        left = back = std::max(1, int(LANE_BACK * sr));
        for (int i = 0; i < many; ++i) runs[i].said = false;
        for (int i = 0; i < many; ++i) if (on >> i & 1) for (size_t k = 0; k < s.autos[size_t(i)].ways.size(); ++k) laneRead(s, s.autos[size_t(i)].ways[k].to, runs[i].now[k]);
    }
    const uint64_t moved = on;
    if (here)
        for (int i = 0; i < many; ++i) {
            const SongLane& l = s.autos[size_t(i)];
            Run& r = runs[i];
            if (r.taken || l.ways.empty()) continue;
            // The rotor integrates the speed between moves. A bar
            // reached by adding control blocks can miss an exact step
            // by a few ulps, unlike the same bar reached by a locate.
            const double laneBar = (manuals >> i & 1) && manualBar >= 0
                ? manualBar + 1e-10 : bar;
            const float h = l.height(laneBar), range = l.hi - l.lo;
            const float base = l.based ? l.base : r.rest[0] - l.ways[0].control.offset;
            const float x = l.adds ? std::clamp(base + (h - 0.5f) * range, std::min(l.lo, l.hi), std::max(l.lo, l.hi)) : l.lo + h * range;
            const bool first = !(on >> i & 1);
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wfloat-equal" // exact on purpose: what stands is not written again
            // A hand ramp can still write after a quick Stop/Play.
            if (!turned && !first && r.said && x == value[i]) continue;
#pragma clang diagnostic pop
            on |= 1ull << i;
            value[i] = x;
            for (size_t k = 0; k < l.ways.size(); ++k) {
                const auto& m = l.ways[k].map;
                float v = x;
                if (m.size() > 1 && std::fabs(range) > 1e-9f) {
                    const float at = std::clamp((x - l.lo) / range, 0.f, 1.f) * float(m.size() - 1);
                    const size_t q = std::min(size_t(at), m.size() - 2);
                    v = m[q] + (m[q + 1] - m[q]) * (at - float(q));
                }
                laneWrite(s, l.ways[k].to, l.ways[k].control.apply(v));
            }
            r.said = true;
        }
    else if (left > 0) {
        left = std::max(0, left - n);
        const float f = float(left) / float(back);
        for (int i = 0; i < many; ++i) if (on >> i & 1)
            for (size_t k = 0; k < s.autos[size_t(i)].ways.size(); ++k) laneWrite(s, s.autos[size_t(i)].ways[k].to, runs[i].rest[k] + (runs[i].now[k] - runs[i].rest[k]) * f);
        if (left == 0) on = 0;
    }
    if (here && !went) begins = moved == 0 && on != 0;
    went = here;
    if (!playing) releaseHands(); // (a hand has it until it stops)
}
} // namespace s88
