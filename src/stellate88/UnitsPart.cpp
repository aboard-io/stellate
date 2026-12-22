// BUILT'S PARTS AS UNITS: every resonator of Instrument.h with its ports open ("part:string.wave", "part:tract"), and the
// players Unit.h's own do not cover ("play:plectrum", "play:mallet"). A part's named parameters are its inputs, with the
// physical ranges it declares, so what BUILT could only set when the song loaded can now be moved by a cable.
#include "Unit.h"
#include "Instrument.h"
#include "Maths.h"
#include <cmath>
#include <deque>

namespace s88 {
namespace unit {
namespace {

std::deque<std::string>& words() { static std::deque<std::string> w; return w; }
const char* keep(std::string s) { for (char& c : s) if (c == ' ' || c == '.') c = '_'; words().push_back(std::move(s)); return words().back().c_str(); }
const char* keepName(std::string s) { words().push_back(std::move(s)); return words().back().c_str(); }
constexpr int maxParams = 40;

struct PartUnit : Unit {
    std::unique_ptr<port::Part> part;
    port::Param par[maxParams]; int nPar = 0, nP = 1;
    float seen[maxIn] = {}; double hz = 0, level = 0; bool live = false, held = false, was = false;
    port::End end_ = port::End::Closed;
    double nominalY(int p) const override { const double y = part->Ynom(p < nP ? p : 0); return y > 0 && std::isfinite(y) ? y : 1; }
    void reset() override { part->prepare(sr); hz = 0; live = false; level = 0; was = false; lineMoved = true; for (double& e : effort) e = 0; }
    void start(const NoteOn& n) override { held = true; level = 1; part->damp(false); if (!n.slur) hz = 0; }
    void control(const Block& c) override {
        const double at = std::min(.4 * sr, std::max(16.0, c.hz * s88m::exp2(c.in[0] / 12.0)));
        bool moved = !live || std::fabs(at - hz) > 1e-6 * at;
        for (int i = 0; i < nPar; ++i) if (c.in[1 + i] != seen[1 + i]) { seen[1 + i] = c.in[1 + i]; *par[i].v = c.in[1 + i]; moved = true; }
        if (moved) { hz = at; part->tune(at, end_); live = true; }
        if (held && !c.held) part->damp(true);
        held = c.held;
    }
    void begin(const float*) override {
        part->begin(joinedPorts != 0);
        if (!joinedPorts) return;
        const double* M = part->coupled() ? part->Ymat() : nullptr;
        for (int p = 0; p < nP; ++p) {
            const port::Drive d = part->line(p);
            if (d.Y != line[p].Y) lineMoved = true;
            line[p] = { d.f0, d.Y };
            if (M) for (int q = 0; q < nP; ++q) if (q != p && cross[p][q] != M[p * nP + q]) { cross[p][q] = M[p * nP + q]; lineMoved = true; }
        }
    }
    void end(const float*, float* out) override {
        if (joinedPorts) for (int p = 0; p < nP; ++p) part->put(p, effort[p]);
        part->end();
        const double y = part->out();
        out[0] = float(y * gain);
        const double a = std::fabs(out[0]); level = a > level ? a : level * .9998;
    }
    double gain = 1;
    double energy() const override { return part->energy(); }
    bool done() const override { return level < 2e-5; }
};

struct PlayUnit : Unit {
    std::unique_ptr<port::Exciter> x;
    port::Param par[maxParams]; int nPar = 0;
    float seen[maxIn] = {}; double hz = 0, lastE = 0, disp = 0; bool away = false, held = false, pending = false; float vel = 1;
    double nominalY(int) const override { return x->Ydesign(); }
    void reset() override { x->prepare(sr); hz = 0; lastE = disp = 0; away = pending = held = false; }
    void start(const NoteOn& n) override { pending = !n.slur || !held; vel = n.vel; }
    void control(const Block& c) override {
        const double at = c.hz * s88m::exp2(c.in[1] / 12.0);
        bool moved = std::fabs(at - hz) > 1e-6 * at;
        for (int i = 0; i < nPar; ++i) if (c.in[2 + i] != seen[2 + i]) { seen[2 + i] = c.in[2 + i]; *par[i].v = c.in[2 + i]; moved = true; }
        if (moved) { hz = at; x->tune(at); }
        if (pending) { pending = false; held = true; x->on(vel); }
        x->supply(c.in[0]);
        if (held && !c.held) { held = false; x->off(); }
    }
    double law(int, Line d) override {
        if (x->detached()) { away = true; disp += d.f0 / sr; return lastE = 0; }
        if (away) { away = false; x->reattach(disp); }
        double e = x->solve({ d.f0, d.Y });
        if (!std::isfinite(e)) e = 0;
        disp += (d.f0 + d.Y * e) / sr;
        return lastE = e;
    }
    void end(const float*, float* out) override { out[0] = float(lastE * .01); }
    double energy() const override { return x->energy(); }
    double work() const override { return x->sourceWork(); }
    bool done() const override { return !held; }
};

const char* const partNames[] = { "string.modes", "string.wave", "string.bridged", "string.tangent", "bar", "tube", "slide", "bore", "duct", "tract", "drum", "plate", "plate.free", "pipe", "string.prepared", "bolt" };
const char* const playNames[] = { "mallet", "folds", "plectrum", "tangent", "slap", "wind", "rattle" };

template <class T> int addParams(Decl& d, T& p, size_t room) {
    port::Param ps[maxParams]; const int n = p.params(ps); int k = 0;
    for (; k < n && d.in.size() < room; ++k) {
        const bool lg = ps[k].lo > 0 && ps[k].hi / ps[k].lo > 50;
        const double v = std::min(ps[k].hi, std::max(ps[k].lo, *ps[k].v));
        d.in.push_back({ keep(std::string(ps[k].name) == "tune" ? "tuning" : ps[k].name), ps[k].unit, float(ps[k].lo), float(ps[k].hi), float(v), Rate::Control, lg ? Curve::Log : Curve::Lin, "" });
    }
    return k;
}
std::unique_ptr<Unit> makePart(const Decl& d, const Json& c, double sr, std::string*) {
    auto u = std::make_unique<PartUnit>();
    u->decl = &d; u->sr = sr; u->part = inst::makePart(d.name + 5); u->nP = int(d.port.size());
    port::Param ps[maxParams]; const int n = u->part->params(ps); u->nPar = std::min(n, int(d.in.size()) - 1);
    for (int i = 0; i < u->nPar; ++i) { u->par[i] = ps[i]; u->seen[1 + i] = d.in[size_t(1 + i)].def; }
    if (c["end"].str("") == "open") u->end_ = port::End::Open;
    const std::string k = d.name + 5; // (each part's out() is in units of its own)
    u->gain = k == "bore" || k == "duct" || k == "tract" ? 2 : k == "pipe" ? .02 : d.port[0].domain == Domain::Acoustic ? 1.0 / 2000 : .05;
    u->reset();
    return u;
}
std::unique_ptr<Unit> makePlay(const Decl& d, const Json&, double sr, std::string*) {
    auto u = std::make_unique<PlayUnit>();
    u->decl = &d; u->sr = sr; u->x = inst::makeExciter(d.name + 5);
    port::Param ps[maxParams]; const int n = u->x->params(ps); u->nPar = std::min(n, int(d.in.size()) - 2);
    for (int i = 0; i < u->nPar; ++i) { u->par[i] = ps[i]; u->seen[2 + i] = d.in[size_t(2 + i)].def; }
    u->reset();
    return u;
}
Domain domainOf(port::Domain d) { return d == port::Domain::Mech ? Domain::Mech : Domain::Acoustic; }

} // namespace

const std::vector<const Decl*>& partDecls() {
    static std::deque<Decl> table;
    static const std::vector<const Decl*> v = [] {
        static const char* const portNames[maxPort] = { "contact", "end", "middle", "far" };
        const In tune { "tune", "semitones", -48, 48, 0, Rate::Control, Curve::Lin, "From the note" };
        for (const char* k : partNames) {
            auto p = inst::makePart(k); p->prepare(48000);
            Decl d; d.name = keepName(std::string("part:") + k); d.tip = "A part of BUILT with its ports open. config: end, open or closed";
            d.in.push_back(tune); addParams(d, *p, maxIn);
            d.out = { { "sound" } };
            for (int i = 0; i < std::min(maxPort, p->nports()); ++i) d.port.push_back({ portNames[i], domainOf(p->domain(i)), Role::Line });
            d.need = { 4, 1, true }; d.life = Life::Note; d.make = makePart;
            table.push_back(std::move(d));
        }
        for (const char* k : playNames) {
            auto x = inst::makeExciter(k); x->prepare(48000);
            Decl d; d.name = keepName(std::string("play:") + k); d.tip = "A player of BUILT";
            d.in.push_back({ "breath", "", 0, 2, 1, Rate::Control, Curve::Lin, "Its supply, times what the note asks" }); d.in.push_back(tune); addParams(d, *x, maxIn);
            d.out = { { "force" } }; d.port = { { "hand", domainOf(x->domain()), Role::Law } };
            d.need = { 2, 1, true, false }; d.life = Life::Player; d.make = makePlay;
            table.push_back(std::move(d));
        }
        std::vector<const Decl*> q; for (const Decl& d : table) q.push_back(&d); return q;
    }();
    return v;
}

} // namespace unit
} // namespace s88
