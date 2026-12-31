// EVERY MODEL OF EVERY KIND AS A UNIT (docs/MODELLER.md 8, step 1): "PIANO:GRAND", "WIND:TENOR SAX", "PHYS:CELLO". The
// declaration is made from the kind's own table (Kinds.cpp): each of its fields that the model has is an input under the
// field's name, 0..1. The unit owns its memory, so nothing is shared with, or bounded by, an engine voice.
//
// The bowed strings have their contact opened as a port. After a tick the string's two waves leaving the bow stand in
// known cells of its memory; a force e there adds e / 2Z to both. In waves of unit impedance the energy that adds is
// exactly e ((left + right) + e / 2), which is Port.h's line with f0 = left + right and Y = 1/2: the joint is exact, and
// the string hears of it only as waves. When something else holds the string the bow is lifted. The bridge is a port too: a
// wave a arrives and b goes back, the bridge moves at a + b, and the push it takes is Z (b - a): f0 = 2 a, Y = 1 / Z.
#include "Unit.h"
#include "Kinds.h"
#include "Material.h"
#include "Maths.h"
#include "Model.h"
#include <algorithm>
#include <cmath>
#include <cstring>
#include <deque>

namespace s88 {
namespace unit {
namespace {

constexpr int bowedFirst = 9, bowedLast = 12;
struct KindDecl { Decl d; int type = 0, model = 0; std::vector<int> field; bool own = false, bowed = false; std::vector<int> extra; }; // (extra: which of a wind player's own lanes are inputs too)
std::deque<std::string>& words() { static std::deque<std::string> w; return w; }
const char* keep(std::string s) { words().push_back(std::move(s)); return words().back().c_str(); }

// where a field lives, and its top on the card
struct Dial { const char* key; float top; float Op::*at; };
const Dial dials[] = { { "pos", 127, &Op::pos }, { "posY", 127, &Op::posY }, { "posZ", 127, &Op::posZ }, { "damp", 100, &Op::damp }, { "snap", 100, &Op::snap }, { "cons", 100, &Op::cons }, { "breath", 100, &Op::breath }, { "dens", 100, &Op::dens },
                       { "detune", 100, &Op::detune }, { "sub", 100, &Op::sub }, { "pw", 100, &Op::pw } };
constexpr int nDial = int(sizeof dials / sizeof dials[0]);

const KindDecl& kindOf(const Decl& d);

struct KindUnit : Unit {
    const KindDecl* K = nullptr;
    kind::State state;
    std::vector<float> mem;
    Op op; kind::Ctl c;
    material::Settings material;
    float lanes[LD_COUNT];
    float side = 0, env = 0, attack = 0, fall = 0, peak = 0;
    uint64_t now = 0, w = 0;
    bool on = false; double put = 0, through = 0; // (the books of a bowed string: what the bow gave, in squares of its waves, and what the ports did, J)
    float *left = nullptr, *right = nullptr;
    static constexpr double Z = 12; // the waves' impedance in the joint's units, set so that a full breath on a cello moves it about as far as a full bow
    kind::BridgeEnd bridge;
    double nominalY(int p) const override { return p == 1 ? .004 / Z : 1 / (2 * Z); } // (a bridge hardly moves: what is joined there is matched to that)
    void reset() override {
        state = kind::State {}; std::fill(mem.begin(), mem.end(), 0.f);
        on = false; env = peak = side = 0; w = 0; put = through = 0; left = right = nullptr; line[0] = { 0, 1 / (2 * Z) }; line[1] = { 0, 1 / Z }; effort[0] = effort[1] = 0; bridge = {};
    }
    void fill(const float* in) {
        const int nf = int(K->field.size());
        for (int i = 0; i < nf; ++i) { const Dial& q = dials[K->field[size_t(i)]]; op.*q.at = in[2 + i] * q.top; }
        c.pos = op.pos / 127; c.posY = op.posY / 127; c.posZ = op.posZ / 127;
        if (joinedPorts & 1) { c.pos = 0; lanes[LD_BOW_FORCE] = 0; } // (the bow is off the string: something else plays it)
        int i = 2 + nf;
        if (K->type == OP_WIND || K->type == OP_BRASS) {
            for (int x : K->extra) { const float v = in[i++]; (x == 0 ? c.tongue : x == 1 ? c.growl : x == 2 ? c.flutter : c.brassMute) = x == 0 && v <= 0 ? -1 : v; }
        }
        if (!K->own) { attack = 1 / (std::max(.0005f, in[i]) * float(sr)); fall = float(1 - s88m::exp(-4.6 / (std::max(.002f, in[i + 1]) * sr))); }
    }
    void start(const NoteOn& n) override {
        // A graph can lend the same unit to several successive notes.
        // Keep its original clock within a pass, rewind it at the join.
        if (n.rotor.origin && n.rotor.origin != c.rotor.origin &&
            K->type == OP_PHYS && K->model == kind::PHYS_TONEWHEEL)
            now = 0;
        c.rotor = n.rotor;
        c.hz = c.key = n.hz; c.note = n.key; c.vel = n.vel; c.seed = n.seed; pending = true; slur = n.slur && on;
    }
    bool pending = false, slur = false;
    void control(const Block& b) override {
        c.hz = c.key = b.hz * s88m::exp2(b.in[1] / 12.0); c.held = b.held; c.bpm = b.song.bpm; c.pace = b.song.step * 60 * sr; c.beat = b.song.beat; c.running = b.song.running; c.now = now; now += uint64_t(b.n);
        fill(b.in);
        if (pending) {
            pending = false; c.n = 0; c.env = 1;
            if (!slur) { kind::noteOn(state, mem.data(), c); on = true; w = 0; env = K->own ? 1.f : 0.f; }
        }
        c.n = b.n; c.env = K->own ? 1.f : c.held ? 1.f : env;
        if (on) kind::control(state, mem.data(), c);
    }
    float now_ = 0;
    void begin(const float* in) override {
        if (!on || state.tick == nullptr) { now_ = 0; return; }
        side = 0;
        kind::Mem m { mem.data(), state.st }; m.side = &side; if (K->bowed && (joinedPorts & 2)) m.bridge = &bridge; if (K->bowed && books) m.put = &put;
        now_ = state.tick(m, in[0]);
        if (!std::isfinite(now_)) now_ = 0;
        if (K->bowed) {
            constexpr size_t half = kind::memLen / 2;
            left = &mem[size_t(w) & (half - 1)]; right = &mem[half + (size_t(w) & (half - 1))]; ++w;
            line[0].f0 = (double(*left) + *right); line[1].f0 = 2 * double(bridge.arrive);
        }
    }
    void end(const float* in, float* out) override {
        if (K->bowed) bridge.back = float(effort[1] / Z - bridge.arrive * (joinedPorts & 2 ? -1 : 1));
        if (K->bowed && books) for (int p = 0; p < 2; ++p) if (joinedPorts >> p & 1) through += effort[p] * (line[p].f0 + line[p].Y * effort[p]) / sr;
        if (!K->bowed) begin(in);
        else if (effort[0] != 0 && left != nullptr) { const float d = float(effort[0] / (2 * Z)); *left += d; *right += d; }
        if (!K->own) { if (c.held) env = std::min(1.f, env + attack); else env -= env * fall; }
        const float y = now_ * env;
        out[0] = y - side * env; out[1] = y + side * env;
        peak = std::max(std::fabs(y), peak * .9998f);
    }
    // The bowed string's books; the other kinds keep their own counsel. What it lost is what was put in and is neither on
    // the string nor gone through a port, so the sum is no check of itself. The check is that lost() never falls: a string
    // that gives back more than it was given is one that makes energy, and a joint to it could run away.
    double energy() const override { return K->bowed && on ? kind::bowedWaves(memOf()) * Z / sr : 0; }
    double work() const override { return put * Z / sr; }
    double lost() const override { return K->bowed ? work() + through - energy() : 0; }
    kind::Mem memOf() const { auto* me = const_cast<KindUnit*>(this); return { me->mem.data(), me->state.st }; }
    bool done() const override { return !on || (K->own && state.tick ? kind::finished(const_cast<kind::State&>(state), const_cast<float*>(mem.data()), K->type) : env < 1e-4f) ; }
};

std::unique_ptr<Unit> make(const Decl& d, const Json& config, double sr, std::string*) {
    auto u = std::make_unique<KindUnit>();
    u->decl = &d; u->sr = sr; u->K = &kindOf(d);
    u->mem.assign(kind::memLen, 0.f);
    applyTypeDefaults(u->op, u->K->type);
    if (config.isObject()) { // (anything else the operator has: an FM voice's bytes, a drawn wave)
        Json o = config, p = Json::object(), l = Json::array(); o.set("type", OP_TYPE_NAMES[u->K->type]); l.push(o); p.set("ops", l);
        u->op = patchFromJson(p).ops[0];
    }
    u->op.wave = u->K->model;
    u->c.op = &u->op; u->c.wave = u->K->model; u->c.sr = sr; u->c.material = &u->material; u->c.lanes = u->lanes;
    std::fill(u->lanes, u->lanes + LD_COUNT, -1.f);
    u->reset();
    return u;
}

std::deque<KindDecl>& table() {
    static std::deque<KindDecl> t = [] {
        std::deque<KindDecl> v;
        for (int type = OP_PHYS; type < OP_TYPE_COUNT; ++type) {
            // (a kind that reads the song's samples or tables is an operator still; BUILT's parts are units of their own)
            if (type == OP_BUILT || type == OP_NET || type == OP_SPLICE || type == OP_SPECTRA || type == OP_VECTOR) continue;
            const kind::Def& def = *kind::defOf(type);
            Op base; applyTypeDefaults(base, type);
            for (int m = 0; m < def.nModels; ++m) {
                if ((type == OP_ADD && m > 0) || std::strstr(def.models[m].name, "SAMPLE") != nullptr) continue;
                KindDecl k; k.type = type; k.model = m; k.own = kind::ownsEnvelope(type); k.bowed = type == OP_PHYS && m >= bowedFirst && m <= bowedLast;
                k.d.name = keep(std::string(def.name) + ":" + def.models[m].name); k.d.tip = def.tip;
                k.d.in.push_back({ "push", "", -4, 4, 0, Rate::Audio, Curve::Lin, "What drives it: air, a force, or its phase" });
                k.d.in.push_back({ "tune", "semitones", -48, 48, 0, Rate::Control, Curve::Lin, "From the note" });
                for (int f = 0; f < def.nFields; ++f) {
                    if (def.fields[f].models != 0 && !(def.fields[f].models >> m & 1)) continue;
                    if (k.bowed && (std::strcmp(def.fields[f].key, "dens") == 0 || std::strcmp(def.fields[f].key, "breath") == 0)) continue; // (the wood is a unit of its own)
                    for (int q = 0; q < nDial; ++q) if (std::strcmp(dials[q].key, def.fields[f].key) == 0 && std::find(k.field.begin(), k.field.end(), q) == k.field.end()) {
                        std::string n = def.fields[f].label; for (char& ch : n) ch = ch == ' ' ? '_' : char(ch >= 'A' && ch <= 'Z' ? ch + 32 : ch);
                        bool twice = n == "push" || n == "tune"; for (const In& i : k.d.in) twice = twice || n == i.name;
                        if (twice) n += "_2";
                        k.field.push_back(q);
                        k.d.in.push_back({ keep(n), "", 0, 1, std::min(1.f, std::max(0.f, base.*dials[q].at / dials[q].top)), Rate::Control, Curve::Lin, def.fields[f].tip });
                    }
                }
                const auto more = [&](const char* n, float hi, float d, const char* tip) { k.d.in.push_back({ n, "", 0, hi, d, Rate::Control, Curve::Lin, tip }); };
                if (type == OP_WIND || type == OP_BRASS) { // (what the card has under the same name is not said twice)
                    static const char* const names[4] = { "tongue", "growl", "flutter", "mute" };
                    static const char* const tips[4] = { "The tongue on the start (0: as the model has it)", "A voice under the breath", "The tongue fluttering", "A mute in the bell" };
                    for (int x = 0; x < (type == OP_BRASS ? 4 : 3); ++x) if (k.d.findIn(names[x]) < 0) { k.extra.push_back(x); more(names[x], 1, 0, tips[x]); }
                }
                if (!k.own) { k.d.in.push_back({ "attack", "s", .0005f, 10, .003f, Rate::Control, Curve::Log, "" }); k.d.in.push_back({ "release", "s", .002f, 20, .2f, Rate::Control, Curve::Log, "" }); }
                k.d.out = { { "sound" }, { "other", "The other side, for a model that is stereo by itself" } };
                if (k.bowed) k.d.port = { { "contact", Domain::Mech, Role::Line, "The string where the bow sits; joined, the bow is lifted" }, { "bridge", Domain::Mech, Role::Line, "The string's end: a body, a mute, other strings; the bow plays on" } };
                k.d.need = { def.cost, 1, def.models[m].uni }; k.d.life = k.bowed || type == OP_WIND || type == OP_BRASS ? Life::Player : Life::Note; k.d.make = make;
                v.push_back(std::move(k));
            }
        }
        return v;
    }();
    return t;
}
const KindDecl& kindOf(const Decl& d) { // (by its own name, or by the plain name of one)
    const std::string n = std::string(d.name) == "cello" ? "PHYS:CELLO" : d.name;
    for (const KindDecl& k : table()) if (n == k.d.name) return k;
    return table().front();
}

} // namespace

const std::vector<const Decl*>& kindDecls() { static const std::vector<const Decl*> v = [] { std::vector<const Decl*> q; for (const KindDecl& k : table()) q.push_back(&k.d); return q; }(); return v; }

// the cello by its plain name: what most patches want
const Decl& cello() { static const Decl d = [] { Decl c = *kindDecls().front(); for (const KindDecl& k : table()) if (k.type == OP_PHYS && k.model == 11) c = k.d; c.name = "cello"; return c; }(); return d; }

S88_UNIT(cello)

} // namespace unit
} // namespace s88
