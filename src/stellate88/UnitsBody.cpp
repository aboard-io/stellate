// The units that ring: a string, a body of any size, material and shape, a tube, a piano's open strings (Unit.h).
#include "ModeBank.h"
#include "Maths.h"
#include "table/Materials.h"
#include <algorithm>
#include <cmath>

namespace s88 {
namespace unit {
namespace {

constexpr double PI = 3.14159265358979323846;
double semis(double x) { return s88m::exp2(x / 12); }
template <class T> std::unique_ptr<Unit> makeOf(const Decl& d, const Json& c, double sr, std::string* why) {
    auto u = std::make_unique<T>();
    u->decl = &d; u->sr = sr;
    if (!u->prepare(c, why)) return nullptr;
    u->reset();
    return u;
}

// WHAT A PART IS MADE OF (docs/INSTRUMENTS.md): a name from the one table of materials and its sizes, in metres and millimetres. A part
// that is given them sounds as that would; one that is not is played by its own inputs, as ever.
//   of     the material          long  m      thick  mm (a string's gauge, a bar's or a plate's thickness)      wide  m
//   at     the key these sizes are for       shrink  how far the length follows the key: 1 as frets do, 0 the tension does it all
//   thin   the same for the gauge            wound   mm across, over a core of `thick`, in copper
struct Made {
    int of = -1; double lon = 0, thick = 0, wide = 0, at = 60, shrink = 0, thin = 0, wound = 0;
    bool is() const { return of >= 0; }
    bool read(const Json& c, std::string* why, double defLong, double defThick, double defWide) {
        if (!c["of"].isString()) return true;
        of = stuff::named(c["of"].str("").c_str());
        if (of < 0) { if (why) *why = "there is no material called " + c["of"].str(""); return false; }
        const auto num = [&](const char* k, double def, double lo, double hi) { return std::min(hi, std::max(lo, c[k].num(def))); };
        lon = num("long", defLong, .01, 30); thick = num("thick", defThick, .02, 200) * 1e-3; wide = num("wide", defWide, .001, 20);
        at = num("at", 60, 0, 127); shrink = num("shrink", 0, 0, 1); thin = num("thin", 0, 0, 1); wound = num("wound", 0, 0, 30) * 1e-3;
        return true;
    }
    const stuff::Material& m() const { return stuff::OF[of]; }
    double inner(double hz) const { return PI * hz * stuff::loss(of, float(hz)); } // amplitude's e-folds a second, by the material alone
};

// what the modal units share: the bank between its ports and its outputs, an audio input that pushes at port 0
struct Ringing : Unit {
    ModeBank bank;
    int ports = 2, outs = 2, pushIn = -1;
    Real push = 0, f0[ModeBank::P] = {};
    double src = 0, level = 0;
    bool fresh = true, held = false;
    int quiet = 0;
    void reset() override { bank.rest(); src = 0; push = 0; fresh = true; held = false; quiet = 0; level = 0; for (auto& e : effort) e = 0; }
    void lines() { // after the coefficients moved
        for (int i = 0; i < ports; ++i) for (int k = 0; k < ports; ++k) { const double y = bank.Y(i, k); if (i == k) line[i].Y = y; else cross[i][k] = y; }
        lineMoved = true;
    }
    void begin(const float* in) override {
        push = pushIn >= 0 ? in[pushIn] : 0;
        bank.free(f0, ports);
        for (int k = 0; k < ports; ++k) line[k].f0 = f0[k] + (k == 0 ? line[0].Y : cross[k][0]) * push;
    }
    void end(const float*, float* out) override {
        Real e[ModeBank::P] = {};
        for (int k = 0; k < ports; ++k) e[k] = Real(effort[k]);
        if (books && push != 0) { double f = line[0].f0; for (int k = 0; k < ports; ++k) f += (k == 0 ? line[0].Y : cross[0][k]) * effort[k]; src += push * f / sr; }
        e[0] += push;
        bank.step(e, ports, out, outs, books);
        const double l = std::fabs(out[0]);
        level = l > level ? l : level * .9995;
    }
    double energy() const override { return bank.energy(); }
    double work() const override { return src; }
    double lost() const override { return bank.lost; }
    bool done() const override { return level < 2e-5; }
};

// ---------------------------------------------------------------- a string
struct String : Ringing {
    enum { Push, Tune, Decay, Bright, Stiff, Place, Weight, Damp };
    float seen[8] = {}; double hzSeen = 0;
    int modes = 56;
    double Z = .4; Made made;
    bool prepare(const Json& c, std::string* why) {
        if (!made.read(c, why, .65, .5, 0)) return false;
        modes = std::min(192, std::max(8, c["partials"].integer(56)));
        pushIn = Push; bank.prepare(modes, sr); return true;
    }
    double nominalY(int p) const override { return (p == 1 ? .004 : 1) / (2 * .4); } // (the bridge hardly moves: a body joined there is matched to that)
    void start(const NoteOn& n) override { held = true; if (!n.slur) hzSeen = 0; level = 1; }
    void control(const Block& c) override {
        bank.still();
        const double hz = std::min(.45 * sr, std::max(8.0, c.hz * semis(c.in[Tune]) * (joinedPorts & 2 ? .981 : 1))); // (a body that holds the bridge port shortens the string to it)
        bool same = std::fabs(hz - hzSeen) < 1e-7 * hz;
        for (int i = 1; i < 8; ++i) same = same && c.in[i] == seen[i];
        const bool up = held && !c.held; held = c.held;
        if (same && !up && fresh == false) return;
        fresh = false; hzSeen = hz; for (int i = 1; i < 8; ++i) seen[i] = c.in[i];
        Z = c.in[Weight];
        const double B = c.in[Stiff], s0 = 6.91 / std::max(.02f, c.in[Decay]) + (c.held ? 0 : 1) * 60.0 * c.in[Damp], s1 = 6.0 * s88m::pow(400.0, 1.0 - double(c.in[Bright]));
        double stiff = B, air = 0, airRoot = 0, bend = 0;
        if (made.is()) { // its tension is what brings it to the note
            const double off = hz / (440 * semis(made.at - 69)), L = made.lon * s88m::pow(off, -made.shrink), d = made.thick * s88m::pow(off, -made.thin), D = std::max(d, made.wound * s88m::pow(off, -made.thin));
            const double mu = PI / 4 * (made.m().density * d * d + .9 * stuff::OF[stuff::COPPER].density * (D * D - d * d)), T = 4 * L * L * hz * hz * mu;
            Z = std::sqrt(T * mu); stiff = std::min(.05, PI * PI * PI * made.m().along * 1e9 * d * d * d * d / (64 * T * L * L));
            const double thickness = 1.8e-5, all = (1.6 - c.in[Bright]) / (2 * mu); // (the air it drags along: Stokes, by its own width)
            air = 2 * PI * thickness * all; airRoot = 2 * PI * D * std::sqrt(PI * thickness * 1.2) * all; bend = 1.6 - c.in[Bright];
        }
        const double x = c.in[Place], g = 2 * std::sqrt(hz / Z);
        int k = 0;
        for (; k < modes; ++k) {
            const double m = k + 1, f = hz * m * std::sqrt((1 + stiff * m * m) / (1 + stiff));
            if (f > .47 * sr && k > 0) break;
            const double dies = made.is() ? air + airRoot * std::sqrt(f) + bend * made.inner(f) * stiff * m * m / (1 + stiff * m * m) : s1 * (f * 1e-3) * (f * 1e-3) * .05;
            const float on = bank.mode(k, f, s0 + dies);
            bank.b[0][k] = Real(on * g * s88m::sin(PI * m * x));
            bank.b[1][k] = Real(on * g * s88m::sin(PI * m * .985));
            bank.op[0][k] = 0; bank.oq[0][k] = Real((k & 1 ? -1 : 1) * on * std::sqrt(4 * hz * Z) * .2); // the force on the bridge, N, over 5
            bank.op[1][k] = bank.b[0][k]; bank.oq[1][k] = 0;
        }
        bank.count(k);
        lines();
    }
};

// ---------------------------------------------------------------- a body: X its size, Y its material, Z its shape
constexpr int bodyModes = 32, bodyShapes = 7;
struct Ratios {
    double r[bodyShapes][bodyModes];
    Ratios() {
        static const double skin[bodyModes] = { 1, 1.594, 2.136, 2.296, 2.653, 2.918, 3.156, 3.501, 3.600, 3.652, 4.060, 4.154, 4.230, 4.602, 4.610, 4.832, 4.903, 5.084, 5.131, 5.412, 5.540, 5.553, 5.651, 5.977, 6.02, 6.153, 6.163, 6.209, 6.482, 6.529, 6.669, 6.848 };
        static const double bell[bodyModes] = { .5, 1, 1.2, 1.5, 2, 2.5, 2.67, 3, 3.36, 4, 4.36, 5.33, 5.68, 6.67, 7.1, 8, 8.6, 9.33, 10.2, 10.9, 11.6, 12.4, 13.3, 14.1, 15, 16, 17.1, 18.2, 19.4, 20.6, 21.9, 23.2 };
        std::vector<double> plate, room;
        for (int m = 1; m < 12; ++m) for (int k = 1; k < 12; ++k) plate.push_back((m * m + 1.21 * k * k) / 2.21);
        for (int x = 0; x < 8; ++x) for (int y = 0; y < 8; ++y) for (int z = 0; z < 8; ++z) if (x + y + z > 0) room.push_back(std::sqrt(x * x + 1.69 * y * y + 2.6 * z * z));
        std::sort(plate.begin(), plate.end()); std::sort(room.begin(), room.end());
        for (int k = 0; k < bodyModes; ++k) {
            r[0][k] = k + 1; r[1][k] = 2 * k + 1; r[2][k] = (k + 1.5) * (k + 1.5) / 2.25;
            r[3][k] = skin[k]; r[4][k] = plate[size_t(k)]; r[5][k] = bell[k]; r[6][k] = room[size_t(k)];
        }
        for (auto& row : r) for (double& v : row) v = s88m::log2(v);
    }
};
const Ratios& ratios() { static const Ratios r; return r; }

// a bar that is free at both ends, x from 0 to 1 along it: its own shape, whose mean square is 1
double freeBar(int k, double x) {
    static const double beta[4] = { 4.730040745, 7.853204624, 10.995607838, 14.137165491 };
    const double b = k < 4 ? beta[k] : (k + 1.5) * PI, y = std::min(x, 1 - x), turn = x > .5 && (k & 1) ? -1 : 1;
    const double e2 = s88m::exp(-b), sig = (1 + e2 * e2 - 2 * e2 * s88m::cos(b)) / (1 - e2 * e2 - 2 * e2 * s88m::sin(b)), rise = s88m::exp(b * y), fall = s88m::exp(-b * y);
    return turn * (.5 * (rise + fall) - sig * .5 * (rise - fall) + s88m::cos(b * y) - sig * s88m::sin(b * y));
}

struct Body : Ringing {
    enum { Push, Tune, Follow, Size, Material, Shape, Place, Decay, Damp };
    float seen[9] = {}; double hzSeen = 0;
    Made made; bool plate = false; double own = 0, ratio[bodyModes] = {}; int mx[bodyModes] = {}, my[bodyModes] = {};
    // {of, long, wide, thick} is a bar free at both ends; with cut "plate" a plate held at its edges, its grain along `long`
    bool prepare(const Json& c, std::string* why) {
        if (!made.read(c, why, .3, 8, .04)) return false;
        plate = c["cut"].str("") == "plate";
        (void)ratios(); pushIn = Push; bank.prepare(bodyModes, sr);
        if (!made.is()) return true;
        const auto& m = made.m(); const double t = made.thick;
        if (!plate) {
            const double c1 = std::sqrt(m.along * 1e9 / (12 * m.density)) * t / (2 * PI * made.lon * made.lon);
            own = 4.730040745 * 4.730040745 * c1;
            for (int k = 0; k < bodyModes; ++k) { const double b = k ? (k + 1.5) * PI : 4.730040745; ratio[k] = b * b / (4.730040745 * 4.730040745); }
            return true;
        }
        const double x = std::sqrt(m.along * 1e9) / (made.lon * made.lon), y = std::sqrt(m.across * 1e9) / (made.wide * made.wide), c1 = PI / 2 * t / std::sqrt(12 * .91 * m.density);
        struct One { double f; int a, b; }; std::vector<One> all;
        for (int a = 1; a <= bodyModes; ++a) for (int b = 1; b <= bodyModes; ++b) all.push_back({ c1 * (x * a * a + y * b * b), a, b });
        std::sort(all.begin(), all.end(), [](const One& p, const One& q) { return p.f < q.f; });
        own = all[0].f;
        for (int k = 0; k < bodyModes; ++k) { ratio[k] = all[size_t(k)].f / own; mx[k] = all[size_t(k)].a; my[k] = all[size_t(k)].b; }
        return true;
    }
    // `follow` cuts it to the note, and `size` makes all of it larger
    void real(const Block& c) {
        const auto& q = made.m();
        const double f1 = own / c.in[Size] * s88m::exp2(double(c.in[Follow]) * s88m::log2(std::max(8.0, c.hz) / own) + c.in[Tune] / 12.0), cut = std::sqrt(own / f1), wide = made.wide * (plate ? cut : c.in[Size]);
        const double kg = q.density * made.lon * cut * wide * made.thick * (plate ? 1 : c.in[Size]), g = std::sqrt(1 / kg), s0 = 6.91 / std::max(.02f, c.in[Decay]) + (c.held ? 0 : 1) * 80.0 * c.in[Damp];
        const double x = .5 * c.in[Place], loud = .84 * std::min(3.0, std::sqrt(made.lon * cut * wide / .012));
        for (int k = 0; k < bodyModes; ++k) {
            const double f = f1 * ratio[k]; const float on = bank.mode(k, std::max(4.0, f), s0 + made.inner(f));
            const auto shape = [&](double a) { return plate ? 2 * s88m::sin(PI * mx[k] * a) * s88m::sin(PI * my[k] * a * .83) : freeBar(k, a); };
            bank.b[0][k] = Real(on * g * shape(plate ? .04 + x : x)); bank.b[1][k] = Real(on * g * shape(plate ? .31 : .2242));
            bank.op[0][k] = Real(on * g * (k & 1 ? -1 : 1) * std::min(1.0, f / 90) * loud); bank.oq[0][k] = 0;
            bank.op[1][k] = bank.b[1][k]; bank.oq[1][k] = 0;
        }
        bank.count(bodyModes); lines();
    }
    double nominalY(int) const override { return 1; }
    void start(const NoteOn& n) override { held = true; if (!n.slur) hzSeen = 0; level = 1; }
    void control(const Block& c) override {
        bank.still();
        const double hz = 110 * s88m::exp2(double(c.in[Follow]) * s88m::log2(std::max(8.0, c.hz) / 110) + c.in[Tune] / 12.0);
        bool same = std::fabs(hz - hzSeen) < 1e-7 * hz;
        for (int i = 1; i < 9; ++i) same = same && c.in[i] == seen[i];
        const bool up = held && !c.held; held = c.held;
        if (same && !up && !fresh) return;
        fresh = false; hzSeen = hz; for (int i = 1; i < 9; ++i) seen[i] = c.in[i];
        if (made.is()) { real(c); return; }
        const double size = c.in[Size], base = s88m::log2(hz / size);
        const double z = std::min(double(bodyShapes - 1) - 1e-6, std::max(0.0, double(c.in[Shape]))); const int zi = int(z); const double zf = z - zi;
        // material: skin and wood lose their high modes first, metal hardly at all
        const double soft = 1 - c.in[Material], s0 = 6.91 / std::max(.02f, c.in[Decay]) + (c.held ? 0 : 1) * 80.0 * c.in[Damp], s1 = 60 * soft * soft * soft + .15;
        const double m = .02 * size * size * (1 + 3 * double(c.in[Material])), g = std::sqrt(1 / m), x = .03 + .47 * c.in[Place];
        const Ratios& R = ratios();
        for (int k = 0; k < bodyModes; ++k) {
            const double f = s88m::exp2(base + R.r[zi][k] + zf * (R.r[zi + 1][k] - R.r[zi][k]));
            const float on = bank.mode(k, std::max(4.0, f), s0 + s1 * f * 1e-3);
            const double at = s88m::sin(PI * (k + 1) * x), rim = .35 + .2 * (k % 3);
            bank.b[0][k] = Real(on * g * at); bank.b[1][k] = Real(on * g * rim);
            bank.op[0][k] = Real(on * g * (k & 1 ? -.7 : .7) * std::min(1.0, f / 90) * 1.2 * size); bank.oq[0][k] = 0; // (a bigger body moves more air)
            bank.op[1][k] = bank.b[1][k]; bank.oq[1][k] = 0;
        }
        bank.count(bodyModes);
        lines();
    }
};

// ---------------------------------------------------------------- a tube, played at its closed end or across an open one
// A reed or lips shut the end they blow ("mouth"): the tube is strong where the pressure there is. A jet leaves it open
// ("edge"): strong where the flow is, open at both ends. Joined there, the tube is the length that has the note.
struct Tube : Ringing {
    enum { Push, Tune, Size, Cone, Loss, Bell };
    static constexpr int modes = 32;
    float seen[6] = {}; double hzSeen = 0;
    double Zc = 1, inY = 1, lon = 0, walls = 1; bool open = false;
    // long, m: a tube of that length, whatever the key; what blows it finds a note that it has. tune adds valves' tubing, 2 semitones down 12 %
    bool prepare(const Json& c, std::string*) {
        const double mm = std::min(80.0, std::max(1.0, c["bore"].num(14)));
        lon = c["long"].num(0) > 0 ? std::min(60.0, std::max(.02, c["long"].num(0))) : 0; if (lon > 0) walls = 7 / (mm * .5) * .99; // (the air rubs on them: a narrow tube more)
        Zc = 1.2 * 345 / (PI * mm * mm * 2.5e-7);
        ports = 1; outs = 2; pushIn = -1; bank.prepare(modes, sr); line[1] = { 0, 1 / Zc };
        return true;
    }
    double nominalY(int) const override { return 1 / Zc; }
    void start(const NoteOn& n) override { held = true; if (!n.slur) hzSeen = 0; level = 1; }
    void control(const Block& c) override {
        bank.still(); held = c.held;
        const double hz = std::min(.4 * sr, std::max(lon > 0 ? 1.0 : 8.0, (lon > 0 ? 345 / (4 * lon) * (joinedPorts & 2 ? 2 : 1 + c.in[Cone]) : double(c.hz)) * semis(c.in[Tune]) / c.in[Size]));
        bool same = std::fabs(hz - hzSeen) < 1e-7 * hz;
        for (int i = 1; i < 6; ++i) same = same && c.in[i] == seen[i];
        if (same && !fresh) return;
        fresh = false; hzSeen = hz; for (int i = 1; i < 6; ++i) seen[i] = c.in[i];
        open = joinedPorts & 2;
        const double cone = c.in[Cone], step = open ? 1 : 2 - cone; // odd harmonics for a cylinder, all of them for a cone
        const double g = std::sqrt(4 * step * hz * (open ? 1 / Zc : Zc)), air = (open ? Zc : 1) / 4000, cut = 300 * s88m::pow(20.0, double(c.in[Bell]));
        int k = 0;
        for (; k < modes; ++k) {
            const double f = hz * (1 + step * k);
            if (f > .47 * sr && k > 0) break;
            const double rad = f * f / (f * f + cut * cut);
            const float on = bank.mode(k, f, (lon > 0 ? walls * 14.7 * (.5 + 2.5 * c.in[Loss]) : 2 + 26 * c.in[Loss]) * std::sqrt(f / 100) + 240 * rad * f / (f + 2000));
            bank.b[0][k] = Real(on * g);
            bank.op[0][k] = Real((k & 1 ? -1 : 1) * on * g * (.12 + .88 * rad) * air); bank.oq[0][k] = 0;
            bank.op[1][k] = Real(on * g * air); bank.oq[1][k] = 0;
        }
        bank.count(k);
        const double z = bank.Y(0, 0); // (the bank gives pressure for flow: the port's line is that turned round)
        inY = z; line[0].Y = z > 0 ? 1 / z : 1e9;
        if (open) { line[1].Y = z; line[0] = { 0, 1e-6 / Zc }; } // (nothing goes in at a mouth that is not there)
        lineMoved = true;
    }
    void begin(const float* in) override {
        push = in[Push] * Real(2000 / Zc); // (a flow blown in beside the port)
        bank.free(f0, 1);
        if (open) { push *= Real(Zc); line[1].f0 = f0[0] + inY * push; return; }
        line[0].f0 = -(f0[0] + inY * push) * line[0].Y;
    }
    void end(const float*, float* out) override {
        const Real blown = push;
        const Real U = open ? Real(effort[1]) : joinedPorts & 1 ? Real(line[0].f0 + line[0].Y * effort[0]) : Real(0);
        const Real e[1] = { U + blown };
        if (books && blown != 0) src += blown * (f0[0] + inY * e[0]) / sr;
        bank.step(e, 1, out, 2, books);
        const double l = std::fabs(out[0]);
        level = l > level ? l : level * .9995;
    }
};

// ---------------------------------------------------------------- a piano's strings with the pedal down
struct OpenStrings : Ringing {
    enum { Push, Tune, Pedal, Decay, Bright };
    int strings = 0, low = 21, each = 4;
    float seen[5] = {}, tuned[2] = { 60, 64 };
    bool prepare(const Json& c, std::string* why) {
        low = c["low"].integer(28); const int high = c["high"].integer(88); each = std::min(8, std::max(1, c["partials"].integer(5)));
        if (low < 12 || high > 120 || high < low) { if (why) *why = "the strings run from low to high, keys 12 to 120"; return false; }
        strings = high - low + 1; pushIn = Push; bank.prepare(strings * each, sr);
        return true;
    }
    double nominalY(int) const override { return 1 / 60.0; } // a soundboard's own, about: the strings hang from it
    void start(const NoteOn&) override {}
    void control(const Block& c) override {
        bank.still();
        const float* keys = c.song.tune; const float shown[2] = { keys != nullptr ? keys[60] : 60, keys != nullptr ? keys[64] : 64 };
        bool same = !fresh && shown[0] == tuned[0] && shown[1] == tuned[1]; for (int i = 1; i < 5; ++i) same = same && c.in[i] == seen[i];
        if (same) return;
        fresh = false; tuned[0] = shown[0]; tuned[1] = shown[1]; for (int i = 1; i < 5; ++i) seen[i] = c.in[i];
        const double damp = (1 - c.in[Pedal]) * 45;
        for (int s = 0; s < strings; ++s) {
            const double f1 = 440 * semis((keys != nullptr ? keys[low + s] : float(low + s)) - 69 + c.in[Tune]), B = 4e-4 * s88m::exp2((low + s - 60) / 9.0 * (low + s > 52 ? 1 : -.4));
            const double Z = 12 * s88m::exp2(-(low + s - 60) / 40.0);
            for (int k = 0; k < each; ++k) {
                const double m = k + 1, f = f1 * m * std::sqrt(1 + B * m * m); const int i = s * each + k;
                const float on = bank.mode(i, f, (6.91 / c.in[Decay]) * s88m::exp2((low + s - 60) / 18.0) + damp + (1.05 - c.in[Bright]) * 3 * f * 1e-3);
                // (the strings hang from the bridge: what it does to them is their force there, small by the impedances)
                const double g = 2 * std::sqrt(f1 / Z) * .02 * ((s * 7 + 3) % 5 * .12 + .7);
                bank.b[0][i] = Real(on * g); bank.b[1][i] = 0;
                bank.op[0][i] = Real(on * 6 * (((s + k) & 1) ? -1 : 1)); bank.oq[0][i] = 0;
                bank.op[1][i] = Real(on * 6 * ((s & 2) ? -1 : 1)); bank.oq[1][i] = 0;
            }
        }
        bank.count(strings * each);
        ports = 1; lines();
    }
};

} // namespace

const Decl& string() {
    static const Decl d { "string", "A string: plucked, struck, bowed or blown at a place along it. config: of a material, long m, thick mm, wound mm, at a key, shrink, thin, partials",
        { { "push", "N", -20, 20, 0, Rate::Audio, Curve::Lin, "A force where it is played" },
          { "tune", "semitones", -48, 48, 0, Rate::Control, Curve::Lin, "From the note" },
          { "decay", "s", .05f, 30, 4, Rate::Control, Curve::Log, "How long it rings" },
          { "bright", "", 0, 1, .6f, Rate::Control, Curve::Lin, "How long its high partials last" },
          { "stiffness", "", 1e-6f, .02f, 1e-4f, Rate::Control, Curve::Log, "From a thread to a rod" },
          { "place", "of the length", .02f, .98f, .13f, Rate::Control, Curve::Lin, "Where it is played" },
          { "weight", "kg/s", .05f, 20, .4f, Rate::Control, Curve::Log, "Its impedance: a light string or a heavy one" },
          { "damp", "", 0, 1, .3f, Rate::Control, Curve::Lin, "The damper as the key comes up" } },
        { { "bridge", "The force on the bridge" }, { "contact", "Its speed where it is played" } },
        { { "contact", Domain::Mech, Role::Line, "Where it is played" }, { "bridge", Domain::Mech, Role::Line, "Near its end, where it pulls on a body" } },
        { 3, 1, true }, Life::Note, makeOf<String> };
    return d;
}
const Decl& body() {
    static const Decl d { "body", "A body of any size, material and shape: string, tube, bar, skin, plate, bell, room. config: of a material, long m, wide m, thick mm, cut bar or plate",
        { { "push", "N", -20, 20, 0, Rate::Audio, Curve::Lin, "A force where it is struck" },
          { "tune", "semitones", -48, 48, 0, Rate::Control, Curve::Lin, "From the note" },
          { "follow", "", 0, 1, 1, Rate::Control, Curve::Lin, "How far the keys tune it" },
          { "size", "times", .25f, 8, 1, Rate::Control, Curve::Log, "Bigger is lower and heavier" },
          { "material", "", 0, 1, .5f, Rate::Control, Curve::Lin, "Skin, wood, glass, metal" },
          { "shape", "", 0, 6, 3, Rate::Control, Curve::Lin, "String, tube, bar, skin, plate, bell, room" },
          { "place", "", 0, 1, .35f, Rate::Control, Curve::Lin, "Where it is struck, the rim to the middle" },
          { "decay", "s", .03f, 30, 1.5f, Rate::Control, Curve::Log, "How long it rings" },
          { "damp", "", 0, 1, 0, Rate::Control, Curve::Lin, "A hand on it as the key comes up" } },
        { { "sound", "What it gives the air" }, { "rim", "Its speed at the mount" } },
        { { "strike", Domain::Mech, Role::Line, "Where it is struck" }, { "mount", Domain::Mech, Role::Line, "Where it is held" } },
        { 3, 1, true }, Life::Note, makeOf<Body> };
    return d;
}
const Decl& tube() {
    static const Decl d { "tube", "A tube, open at the far end; shut by what blows it at the mouth, or blown across its edge. config: bore, mm; long, m",
        { { "blow", "", -1, 1, 0, Rate::Audio, Curve::Lin, "Air pushed in beside the mouth" },
          { "tune", "semitones", -48, 48, 0, Rate::Control, Curve::Lin, "From the note" },
          { "size", "times", .25f, 4, 1, Rate::Control, Curve::Log, "Its length" },
          { "cone", "", 0, 1, 0, Rate::Control, Curve::Lin, "A cylinder's odd partials to a cone's" },
          { "loss", "", 0, 1, .2f, Rate::Control, Curve::Lin, "The walls" },
          { "bell", "", 0, 1, .5f, Rate::Control, Curve::Lin, "How high the open end holds sound back" } },
        { { "bell", "What it gives the air" }, { "mouth", "The pressure at the closed end" } },
        { { "mouth", Domain::Acoustic, Role::Line, "Its closed end: for a reed, lips, a fold" }, { "edge", Domain::Acoustic, Role::Line, "Its open end, blown across: for a jet" } },
        { 3, 1, true }, Life::Player, makeOf<Tube> };
    return d;
}
const Decl& open_strings() {
    static const Decl d { "open_strings", "A piano's strings with the pedal down, ringing with what reaches them. config: low, high, partials",
        { { "push", "N", -20, 20, 0, Rate::Audio, Curve::Lin, "A force on the bridge" },
          { "tune", "semitones", -12, 12, 0, Rate::Control, Curve::Lin, "All of them together" },
          { "pedal", "", 0, 1, 1, Rate::Control, Curve::Lin, "The dampers, down to up" },
          { "decay", "s", .2f, 30, 9, Rate::Control, Curve::Log, "How long they ring" },
          { "bright", "", 0, 1, .6f, Rate::Control, Curve::Lin, "How long their high partials last" } },
        { { "sound", "The strings on the board, one side" }, { "other", "The other side" } },
        { { "bridge", Domain::Mech, Role::Line, "The bridge they hang from" } },
        { 12, 1, false }, Life::Instrument, makeOf<OpenStrings> };
    return d;
}

S88_UNIT(string)
S88_UNIT(body)
S88_UNIT(tube)
S88_UNIT(open_strings)

} // namespace unit
} // namespace s88
