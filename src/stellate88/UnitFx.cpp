// AN EFFECT IN A SLOT (docs/RACKS.md, "Effects as modules"): every insert of the machine's as a unit, by this one adapter.
// Nothing here knows an effect by what it does: a unit is made for each name in INSERT_NAMES, "fx:HALL", with as many
// settings as insertKnobs() says, and one more, "fx:program", runs a microcode effect that its config holds. What a
// setting is called, its ends and where it starts are the page's (ui/model.js, INSERT_TYPES), read by os/core/rack-fx.js.
//
// It stands once for the track (Life::Instrument): one echo hears every note, and rings on from one to the next. An
// insert's code takes a block, so 16 samples are gathered, run and given out: 16 late here, and 16 more on the way back
// to the voices (graph::lag). A setting's jack is read once a block, and the insert glides between.
//
// Nothing is cleared as it plays: an effect that still has something to give is run until it has given it, so none is
// ever found with an old sound in it. The one time is an effect whose own sums have gone wrong: it is made as new, at
// most four times a second, and is silent until then.
//
// config: { mode, steps (a TRANCE GATE's), program (a microcode effect's), scale, key }
#include "Unit.h"
#include "UnitFx.h"
#include "Insert.h"
#include "Maths.h"
#include "Model.h"
#include <cmath>
#include <deque>

namespace s88 {
namespace unit {
namespace {

constexpr int BLOCK = 16, SETTINGS = insertCapacity;
constexpr float FLOOR = 3e-5f; // (under this it is silence: the rack's own, UnitRack.cpp)

struct FxDecl { Decl d; int type = 0; };
struct Tuned { int key = 0; uint16_t scale = 0xAB5; }; // the song's key, which some follow

// how long it may be silent and still have something to say, in seconds: an echo's gap, a reverb's pre-delay
double gapOf(int type, const mc::Prog* p) {
    if (type == INS_USER) return p != nullptr && !p->lines.empty() ? 2.2 : .05;
    switch (type) {
    case INS_ECHO: case INS_PINGPONG: case INS_TAPEECHO: case INS_PINGPONG2: case INS_MAILECHO: case INS_FIRECHO:
    case INS_BBD: case INS_CLOUD: case INS_GRANULAR: case INS_CHOPPER: case INS_REVERSE: return 2.2;
    case INS_HALL: case INS_PLATE: case INS_ROOM: case INS_GATED: case INS_SHIMMER: case INS_SHOEBOX:
    case INS_SPRING: case INS_HALL16: case INS_TANK: case INS_CONVOLVER: return .4;
    default: return type > INS_AMP ? 2.2 : .05; // (a new one: as long as any, until somebody says)
    }
}

// One declaration for all labs. The graph holds the complete plan in
// config.p and assigns up to eight continuous addresses to live CV.
int actualType(int type,const Json& config) {
    if(!isLab(type)) return type;
    const int t=insertTypeIndex(config["lab"].str(""));
    return isLab(t)?t:INS_OFF;
}
struct Fx final : Unit {
    int address[8]{};
    enum { InL, InR, Key, Mix, P1 };
    InsertProc ip; InsertSlot slot;
    const float* tuning = nullptr;
    const Tuned* tuned = nullptr; Tuned mine;
    int settings = 4, at = 0, since = 0; double gap = .05;
    float inL[BLOCK] = {}, inR[BLOCK] = {}, side[BLOCK] = {}, outL[BLOCK] = {}, outR[BLOCK] = {};
    double beat = 0, step = 0, bpm = 120, hz = 440; float vel = 1; bool held = false;
    int bad = 0;                         // the samples it is silent for yet, after its sums went wrong
    int still = 1 << 30, idle = 1 << 30; // the samples since it gave a sound, and since it was given one
    float open = 1;                      // (what hisses by itself is shut when nothing has come in for a while)

    void reset() override {
        ip.reset(); at = since = bad = 0; still = idle = 1 << 30; open = 0;
        for (int i = 0; i < BLOCK; ++i) inL[i] = inR[i] = side[i] = outL[i] = outR[i] = 0;
    }
    void start(const NoteOn&) override {}
    void control(const Block& b) override {
        beat = b.song.beat; step = b.song.step; bpm = b.song.bpm; since = 0;
        tuning=b.song.tune;
        hz = b.hz; vel = b.vel; held = b.held;
        tuned = b.data != nullptr ? static_cast<const Tuned*>(b.data) : &mine;
    }
    void run(const float* in) {
        slot.mix = real(in[Mix], slot.mix);
        for (int i=0;i<settings;++i) {
            int q=isLab(slot.type)?address[i]:i;
            slot.p[q]=real(in[P1+i],slot.p[q]);
        }
        Clock c; c.sr = sr; c.bpm = bpm; c.inc16 = step * 4; c.running = true; // (the beat runs on when the song is stopped)
        c.pos16 = (beat + step * (since - BLOCK)) * 4;
        FxCtx x; x.pos16 = c.pos16; x.inc16 = c.inc16; x.bpm = bpm; x.running = true;
        x.tune = tuning;
        x.keyPc = tuned->key; x.scale = tuned->scale; x.seed = 0x5338u;
        x.held = held; x.velocity = vel;
        const double at = 69 + 12 * s88m::log2(std::max(1.0, hz) / 440);
        x.note = int(std::lround(at));
        if (tuning != nullptr) for (int k = x.note = 0; k < 128; ++k) if (std::fabs(tuning[k] - at) < std::fabs(tuning[x.note] - at)) x.note = k; // (the key that sounds it)
        const bool keyed = plug(Key);
        x.side = keyed ? side : nullptr;
        const bool given = loudest(inL, inR) > FLOOR;
        for (int i = 0; i < BLOCK; ++i) { outL[i] = inL[i]; outR[i] = inR[i]; }
        ip.process(slot, outL, outR, BLOCK, c, 0x5338u, &x, keyed && insertKeyed(slot.type) ? side : nullptr);
        heal();
        idle = given ? 0 : idle + (idle < 1 << 29 ? BLOCK : 0);
        const bool shut = idle > int((gap + .4) * sr) && hisses();
        const float to = shut ? 0.f : 1.f, k = float(BLOCK / (.02 * sr));
        for (int i = 0; i < BLOCK; ++i) {
            open += (to - open) * k / BLOCK * (shut ? .2f : 1.f);
            if (shut) { outL[i] *= open; outR[i] *= open; }
        }
        still = given || loudest(outL, outR) > FLOOR ? 0 : still + (still < 1 << 29 ? BLOCK : 0);
    }
    static float real(float x, float was) { return std::isfinite(x) ? x : was; }
    void heal() {
        bool fine = true;
        for (int i = 0; i < BLOCK; ++i) fine = fine && std::isfinite(outL[i]) && std::isfinite(outR[i]);
        if (bad > 0) bad -= BLOCK;
        if (!fine && bad <= 0) { ip.reset(); bad = int(sr / 4); }
        if (!fine || bad > 0) for (int i = 0; i < BLOCK; ++i) outL[i] = outR[i] = 0;
    }
    static float loudest(const float* l, const float* r) {
        float m = 0; for (int i = 0; i < BLOCK; ++i) m = std::max(m, std::max(std::fabs(l[i]), std::fabs(r[i]))); return m;
    }
    // tape, vinyl and the like sound with nothing going in: here they run only while the rack is played
    bool hisses() const {
        switch (slot.type) {
        case INS_TAPE: case INS_LOFI: case INS_VINYL: case INS_VHS: case INS_LAUGH: case INS_USER: case INS_AMP: case INS_TAPEECHO: return true;
        case INS_MORTAR: return false;
        case INS_FURNACE: return false; // (its noise follows the sound)
        case INS_SAWMILL: case INS_CAMSHAFT:
#define LAB(id,name,n,price,matrix,block) case INS_##id:
#include "LabRegistry.inc"
#undef LAB
            return false;
        default: return slot.type > INS_AMP;
        }
    }
    void end(const float* in, float* out) override {
        out[0] = outL[at]; out[1] = outR[at];
        const float l = real(in[InL], 0), r = real(in[InR], 0);
        inL[at] = plug(InL) || !plug(InR) ? l : r;
        inR[at] = plug(InR) ? r : l;
        side[at] = real(in[Key], 0);
        ++since;
        if (++at == BLOCK) { at = 0; run(in); }
    }
    bool done() const override { return still > int(gap * sr) && !ip.waiting(); }
};

const FxDecl& declOf(const Decl& d);
int scaleOf(const Json& c) { return c["scale"].integer(0xAB5); }
// (a recording of the song's own is an insert's only)
int modeOf(int type, const Json& config) {
    const int last = type == INS_CONVOLVER ? CONV_SAMPLE - 1 : insertModes(type);
    return std::min(last, std::max(0, config["mode"].integer(0)));
}
InsertSlot slotOf(int type, const Json& config, const float* set) {
    InsertSlot s; s.type = type; s.mode = modeOf(type, config);
    if(isLab(type)) {
        for(int q=0;q<insertKnobs(type);q++)
            s.p[q]=std::clamp(float(config["p"][size_t(q)].num(insertUnset(type,q))),0.f,100.f);
        for(int q=0;q<4;q++) s.labClock[q]=config["labClock"][size_t(q)].integer(0);
        return s;
    }
    else if (type == INS_FURNACE || type == INS_SAWMILL || type == INS_CAMSHAFT) for (int q = 16; q < insertKnobs(type); ++q) s.p[q] = insertUnset(type, q);
    std::copy_n(set, std::min(16, insertKnobs(type)), s.p);
    return s;
}

std::unique_ptr<Unit> make(const Decl& d, const Json& config, double sr, std::string* why) {
    auto u = std::make_unique<Fx>();
    const int type = actualType(declOf(d).type,config);
    u->decl = &d; u->sr = sr; u->slot.type = type; u->settings = insertKnobs(type);
    for(int q=0;q<u->settings;q++) u->slot.p[q]=insertUnset(type,q);
    if(type==INS_OFF) {if(why) *why="Unknown lab";return nullptr;}
    if(isLab(type)) {
        u->slot=slotOf(type,config,nullptr);
        u->slot.on=true;
        u->settings=int(config["cv"].size());
        if(u->settings>8 || lab::cost(type,u->slot.p)>1536) {
            if(why) *why="The lab exceeds its CV or sound budget";
            return nullptr;
        }
        for(int j=0;j<u->settings;++j) {
            int q=config["cv"][size_t(j)].integer(-1);
            if(q<0 || q>=insertKnobs(type) || lab::steps(type,q)) {
                if(why) *why="A lab CV must address a continuous parameter";
                return nullptr;
            }
            u->address[j]=q;
            if(q==157) u->slot.labReturn=true;
        }
    }
    u->slot.mode = modeOf(type, config);
    u->slot.steps = config["steps"].integer(0xFFFF); // (a TRANCE GATE's)
    u->ip.prepare(sr, true, true, true);
    if (type == INS_USER) {
        auto song = std::make_unique<Song>();
        song->micro.push_back(mc::fromJson(config["program"]));
        const mc::Prog& p = song->micro.front();
        if (!p.ok) { if (why) *why = "the effect does not run: " + p.error; return nullptr; }
        u->slot.prog = 0; u->gap = gapOf(type, &p);
        u->ip.provisionMicro(u->slot, *song);
    } else {
        u->gap = gapOf(type, nullptr);
        u->ip.provisionRing(type); u->ip.provisionPack(type); u->ip.provision(type); u->ip.provisionConv(u->slot);
    }
    u->mine = { config["key"].integer(0), uint16_t(scaleOf(config)) }; u->tuned = &u->mine;
    u->reset();
    return u;
}

const char* keep(const std::string& s) { static std::deque<std::string> all; all.push_back(s); return all.back().c_str(); }

FxDecl declare(int type) {
    FxDecl f; Decl& d = f.d; f.type = type;
    d.name = isLab(type) ? "fx:lab" : type == INS_USER ? "fx:program" : keep(std::string("fx:") + INSERT_NAMES[type]);
    d.tip = type == INS_USER ? "A microcode effect. config: its program" : "One of the machine's effects";
    const auto sound = [&](const char* n, const char* tip) { d.in.push_back({ n, "", -1, 1, 0, Rate::Audio, Curve::Lin, tip }); };
    sound("left", "What it hears"); sound("right", "Its right side: the left, until a cord is in it");
    sound("key", "Another sound it listens to");
    d.in.push_back({ "mix", "", 0, 100, 100, Rate::Audio, Curve::Lin, "From the sound as it came to the effect alone" });
    for (int i = 0; i < (isLab(type)?8:insertKnobs(type)); ++i) d.in.push_back({ keep("p" + std::to_string(i + 1)), "", 0, 100, insertUnset(type, i), Rate::Audio, Curve::Lin, "A setting" });
    d.out = { { "sound", "The effect, its left side" }, { "other", "Its right side" } };
    // A rack can wire a choice above the first sixteen settings. Reserve its largest plan.
    const int cycles = isLab(type) ? 1536 : INS_COST[type];
    d.need = { type == INS_USER ? 4 : std::max(1, fxSlots(cycles)), 1, false };
    d.life = Life::Instrument; d.make = make; d.spread = true;
    d.shape = [](const Json& c) {
        if(c["lab"].isString()) return c.dump();
        const Json& p = c["program"];
        return std::to_string(c["mode"].integer(0)) + "/" + std::to_string(c["steps"].integer(0xFFFF)) + (p.isNull() ? "" : "|" + std::to_string(std::hash<std::string>()(p.dump())));
    };
    d.read = [](const Json& c) -> std::shared_ptr<const void> {
        auto t = std::make_shared<Tuned>(); t->key = c["key"].integer(0); t->scale = uint16_t(scaleOf(c)); return t;
    };
    return f;
}
const std::deque<FxDecl>& table() {
    static const std::deque<FxDecl> t = [] {
        std::deque<FxDecl> v;
        for (int i = INS_OFF + 1; i < INS_COUNT; ++i) if (i != INS_EXT_HW && i != INS_NOTICE && (!isLab(i) || i==INS_FUZZLAB)) v.push_back(declare(i)); // (the one is a cable to a box, and does nothing yet; the other is late by the tempo, which a rack is not told)
        return v;
    }();
    return t;
}
const FxDecl& declOf(const Decl& d) { for (const FxDecl& f : table()) if (&f.d == &d) return f; return table().front(); }
bool isFx(const Decl& d) { return &declOf(d).d == &d; } // (or another that stands once for its track: UnitDrone.cpp)

} // namespace

int fxSlots(int cycles) { return (cycles + 29) / 30; } // (a price is three cycles a nanosecond, a slot ten nanoseconds)
bool fxHeavy(const Decl& d, const Json& config, const float* set) {
    if (!d.spread) return false;
    if (!isFx(d)) return d.need.slots >= fxHeavySlots;
    const int type = actualType(declOf(d).type,config);
    if (isLab(declOf(d).type)) return d.need.slots >= fxHeavySlots;
    static const Song none {};
    int cost;
    if (type == INS_USER) { const mc::Prog p = mc::fromJson(config["program"]); cost = p.ok ? p.cost : 0; }
    else cost = insertCost(none, slotOf(type, config, set)); // (a FILTER by its kind and its DRIVE, a room by its length)
    return fxSlots(cost) >= fxHeavySlots;
}
int fxLate(const Decl& d, const Json& config, const float* set, double sr) {
    if (!d.spread || !isFx(d)) return 0;
    const int type = actualType(declOf(d).type,config);
    static const Song none {};
    if (type == INS_USER) return BLOCK + microLatency(mc::fromJson(config["program"]), set, sr);
    if(type==INS_OFF) return 0;
    InsertSlot s = slotOf(type, config, set); s.mix = 100;
    return BLOCK + insertLatency(s, none, sr);
}
int fxSetting(const std::string& port) {
    if (port.size() < 2 || port[0] != 'p' || port[1] < '1' || port[1] > '9') return -1;
    const int k = std::atoi(port.c_str() + 1) - 1;
    return k < SETTINGS ? k : -1;
}
const std::vector<const Decl*>& fxDecls() {
    static const std::vector<const Decl*> v = [] { std::vector<const Decl*> q; for (const FxDecl& f : table()) q.push_back(&f.d); return q; }();
    return v;
}

} // namespace unit
} // namespace s88
