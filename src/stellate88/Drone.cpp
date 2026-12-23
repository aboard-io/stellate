#include "Drone.h"
#include "FxPack.h"
#include "Insert.h"
#include "Json.h"
#include "Mangles.h"
#include "Model.h"
#include "Maths.h"
#include "Spatial.h"
#include <algorithm>
#include <cmath>
#include <cstring>

namespace s88 {
namespace drone {
const float FILTER_HZ[FILTERS] = { 15.6f, 22, 31.2f, 44, 62.5f, 88, 125, 175, 250, 350, 500, 700, 1000, 1400, 2000, 2800, 4000, 5600 };
const char* const KIND_NAMES[KINDS] = { "STRING", "HOWL", "ECHO", "FOLD", "SHIFT", "RING", "BREATH" };

namespace {
constexpr double TAU = 6.283185307179586;
const char* const V_NAMES[V_COUNT] = { "ratio", "fine", "level", "pan", "noise", "color", "x", "y", "z", "size", "stretch", "turn", "tilt", "period", "start" };
const char* const F_NAMES[F_COUNT] = { "tune", "tone", "level" };
const char* const L_NAMES[L_COUNT] = { "rate", "depth", "phase", "x", "y", "z" };
const char* const O_NAMES[4] = { "drive", "space", "level", "feed" };
const char* const G_NAMES[2] = { "speed", "doppler" };
const char* const D_NAMES[4] = { "time", "feedback", "tone", "mix" };
constexpr double ECHO_MOST = 6; // seconds
constexpr float V_LO[V_COUNT] = { 0, -50, 0, -100, 0, 0, 0, 0, 0, 0, 0, 0, -90, 0, 0 }, V_HI[V_COUNT] = { 1, 50, 100, 100, 100, 4, 127, 127, 127, 100, 95, 360, 90, 100, 360 };
constexpr double JUST[26] = { 1. / 4, 1. / 2, 3. / 4, 7. / 8, 1, 16. / 15, 9. / 8, 6. / 5, 5. / 4, 4. / 3, 45. / 32, 3. / 2, 8. / 5, 5. / 3, 7. / 4, 15. / 8, 2, 9. / 4, 5. / 2, 3, 7. / 2, 4, 5, 6, 7, 8 }; // (with no tuning given)
constexpr float F_LO[F_COUNT] = { -36, 0, 0 }, F_HI[F_COUNT] = { 36, 100, 100 };
constexpr float L_LO[L_COUNT] = { -48, 0, 0, 0, 0, 0 }, L_HI[L_COUNT] = { 127, 100, 360, 127, 127, 127 };

inline float unit01(float x) { return x > 0 ? (x < 1 ? x : 1.f) : 0.f; } // (a number that is not one: 0)
inline float bend(float x) { return x / std::sqrt(1 + x * x); }
inline float loud(float x) { return x * std::sqrt(x); } // a level's curve
int which(const std::string& s, const char* const* names, int n) { for (int i = 0; i < n; ++i) if (s == names[i]) return i; return -1; }
// a whole number from 1 to most at the end of a name, less one; -1 where it is not one
int numberIn(const std::string& s, size_t from, int most) {
    if (from >= s.size() || s.size() - from > 2) return -1;
    int v = 0;
    for (size_t i = from; i < s.size(); ++i) { if (s[i] < '0' || s[i] > '9') return -1; v = v * 10 + (s[i] - '0'); }
    return v >= 1 && v <= most ? v - 1 : -1;
}
int nodeOf(const std::string& s) { if (s.empty()) return -1; const int i = numberIn(s, 1, s[0] == 'v' ? VOICES : MODULES); return i < 0 ? -1 : s[0] == 'v' ? i : s[0] == 'f' ? VOICES + i : -1; }
int sourceOf(const std::string& s) { if (s == "fb") return VOICES; if (s == "bank") return VOICES + 1 + BANK; if (s.empty()) return -1; const int i = numberIn(s, 1, s[0] == 'v' ? VOICES : INSERTS); return i < 0 ? -1 : s[0] == 'v' ? i : s[0] == 'i' ? VOICES + 1 + i : -1; }
int sinkOf(const std::string& s) { if (s == "out") return OUT; if (s == "bank") return BANK; return !s.empty() && s[0] == 'i' ? numberIn(s, 1, INSERTS) : -1; }
} // namespace

void range(int at, float& lo, float& hi) {
    lo = 0; hi = at == AT_O + O_DOPPLER ? 300.f : 100.f;
    if (at < AT_F) { lo = V_LO[at % V_COUNT]; hi = V_HI[at % V_COUNT]; }
    else if (at < AT_L) { lo = F_LO[(at - AT_F) % F_COUNT]; hi = F_HI[(at - AT_F) % F_COUNT]; }
    else if (at < AT_O) { lo = L_LO[(at - AT_L) % L_COUNT]; hi = L_HI[(at - AT_L) % L_COUNT]; }
}

int place(const std::string& s) {
    size_t p = s.find('>');
    if (p != std::string::npos) { const int a = nodeOf(s.substr(0, p)), b = nodeOf(s.substr(p + 1)); return a < 0 || b < 0 ? -1 : tieAt(a, b); }
    p = s.find(':');
    if (p != std::string::npos) { const int a = sourceOf(s.substr(0, p)), b = sinkOf(s.substr(p + 1)); return a < 0 || b < 0 || a == VOICES + 1 + b ? -1 : wireAt(a, b); }
    p = s.find('.');
    if (p == std::string::npos) { const int k = which(s, O_NAMES, 4); return k < 0 ? -1 : AT_O + O_DRIVE + k; }
    const std::string a = s.substr(0, p), b = s.substr(p + 1);
    if (a == "delay") { const int k = which(b, D_NAMES, 4); return k < 0 ? -1 : AT_O + O_TIME + k; }
    if (a == "orbit") { const int k = which(b, G_NAMES, 2); return k < 0 ? -1 : AT_O + O_SPEED + k; }
    if (a == "bank") { const int k = numberIn(b, 0, BANDS); return k < 0 ? -1 : AT_O + k; }
    if (a.compare(0, 3, "lfo") == 0) { const int i = numberIn(a, 3, LFOS), k = which(b, L_NAMES, L_COUNT); return i < 0 || k < 0 ? -1 : AT_L + i * L_COUNT + k; }
    if (a.empty()) return -1;
    if (a[0] == 'v') { const int i = numberIn(a, 1, VOICES), k = which(b, V_NAMES, V_COUNT); return i < 0 || k < 0 ? -1 : AT_V + i * V_COUNT + k; }
    if (a[0] == 'f') { const int i = numberIn(a, 1, MODULES), k = which(b, F_NAMES, F_COUNT); return i < 0 || k < 0 ? -1 : AT_F + i * F_COUNT + k; }
    if (a[0] == 'i') { const int i = numberIn(a, 1, INSERTS), k = b == "mix" ? KNOBS : !b.empty() && b[0] == 'p' ? numberIn(b, 1, KNOBS) : -1; return i < 0 || k < 0 ? -1 : AT_I + i * I_COUNT + k; }
    return -1;
}

std::shared_ptr<const Spec> read(const std::string& text) {
    auto out = std::make_shared<Spec>();
    Spec& s = *out;
    bool ok = false;
    Json j = Json::parse(text, &ok);
    if (!ok || !j.isObject()) j = Json::object();
    auto put = [&](int at, const Json& v, float def) { float lo, hi; range(at, lo, hi); s.value[size_t(at)] = unit01((float(v.num(double(def))) - lo) / (hi - lo)); };
    bool solo = false;
    for (size_t k = 0; k < VOICES; ++k) solo = solo || j["voices"][k]["solo"].num(0) != 0;
    for (const Json& x : j["ratios"].items()) { const double r = x.num(0); if (r > 1. / 64 && r < 64 && s.tuning.size() < size_t(MOST_RATIOS)) s.tuning.push_back(s88m::log2(r)); }
    if (s.tuning.size() < 2) { s.tuning.clear(); for (double r : JUST) s.tuning.push_back(s88m::log2(r)); }
    std::sort(s.tuning.begin(), s.tuning.end());
    static const float V_DEF[V_COUNT] = { 0, 0, 0, 0, 0, 1, 40, 40, 20, 50, 40, 0, 0, 60, 0 };
    for (int k = 0; k < VOICES; ++k) {
        const Json& v = j["voices"][size_t(k)];
        for (int q = 0; q < V_COUNT; ++q) put(AT_V + k * V_COUNT + q, v[V_NAMES[q]], V_DEF[q]);
        s.value[size_t(AT_V + k * V_COUNT + V_RATIO)] = unit01(float(v["ratio"].num(4)) / float(s.tuning.size() - 1));
        s.heard[size_t(k)] = v.isObject() && (solo ? v["solo"].num(0) != 0 : v["mute"].num(0) == 0);
        s.orbit[size_t(k)] = v["orbit"].num(0) != 0; s.back[size_t(k)] = v["back"].num(0) != 0;
        s.cube[size_t(k)] = v["cube"].str("ANALOG CUBE");
    }
    static const float F_DEF[F_COUNT] = { 0, 60, 0 };
    for (int k = 0; k < MODULES; ++k) {
        const Json& f = j["modules"][size_t(k)];
        s.kind[size_t(k)] = std::max(0, which(f["kind"].str("STRING"), KIND_NAMES, KINDS));
        for (int q = 0; q < F_COUNT; ++q) put(AT_F + k * F_COUNT + q, f[F_NAMES[q]], F_DEF[q]);
    }
    static const float L_DEF[L_COUNT] = { 20, 100, 0, 0, 0, 0 };
    for (int k = 0; k < LFOS; ++k) {
        const Json& l = j["lfos"][size_t(k)];
        Lfo& to = s.lfo[size_t(k)];
        to.shape = std::clamp(l["shape"].integer(0), 0, numLfoShapes - 1); to.div = std::clamp(l["div"].integer(0), 0, numLfoDivs - 1); to.table = l["table"].str("LFO SHAPES");
        for (int q = 0; q < L_COUNT; ++q) put(AT_L + k * L_COUNT + q, l[L_NAMES[q]], L_DEF[q]);
    }
    for (int k = 0; k < BANDS; ++k) put(AT_O + k, j["bank"][size_t(k)], 50);
    static const float O_DEF[4] = { 0, 30, 80, 80 };
    for (int k = 0; k < 4; ++k) put(AT_O + O_DRIVE + k, j[O_NAMES[k]], O_DEF[k]);
    static const float D_DEF[4] = { 62, 45, 55, 0 };
    for (int k = 0; k < 4; ++k) put(AT_O + O_TIME + k, j["delay"][D_NAMES[k]], D_DEF[k]);
    put(AT_O + O_SPEED, j["orbit"]["speed"], 50); put(AT_O + O_DOPPLER, j["orbit"]["doppler"], 100);
    s.render = j["orbit"]["for"].str("PHONES") == "SPEAKERS" ? PLACE_SPEAKERS : PLACE_PHONES;
    s.echoDiv = std::clamp(j["delay"]["div"].integer(0), 0, numLfoDivs - 1);
    s.glide = clampf(float(j["glide"].num(20)), 0, 600);
    s.spread = clampf(float(j["spread"].num(0)), 0, 360) / 360;
    for (const Json& x : j["inserts"].items()) {
        const int id = x["id"].integer(0) - 1; if (id < 0 || id >= INSERTS) continue;
        Insert& in = s.insert[size_t(id)];
        in.type = insertTypeIndex(x["type"].str("OFF"));
        if (in.type == INS_USER || in.type == INS_VOCODER || in.type >= INS_COUNT || in.type < 0) in.type = INS_OFF;
        in.mode = std::clamp(x["mode"].integer(0), 0, insertModes(in.type)); in.on = x["on"].num(1) != 0; in.used = in.type != INS_OFF;
        for (int q = 0; q < KNOBS; ++q) put(AT_I + id * I_COUNT + q, x["p"][size_t(q)], insertUnset(in.type, q));
        put(AT_I + id * I_COUNT + KNOBS, x["mix"], 100);
    }
    for (const Json& x : j["ties"].items()) { const int at = place(x["from"].str("") + ">" + x["to"].str("")); if (at >= 0) put(at, x["amt"], 0); }
    // the inserts' lines. What has none goes on: the voices, the feedback and the first tray to the bank, the rest to OUT
    std::array<bool, SOURCES> sent {};
    std::array<std::vector<int>, PARTS> into;
    const auto there = [&](int part) { return part >= BANK || s.insert[size_t(part)].used; }; // (what feeds each insert)
    for (const Json& x : j["wires"].items()) {
        const int at = place(x["from"].str("") + ":" + x["to"].str("")); if (at < AT_WIRE) continue;
        const int from = (at - AT_WIRE) / SINKS, to = (at - AT_WIRE) % SINKS;
        if ((from > VOICES && !there(from - VOICES - 1)) || !there(to)) continue;
        put(at, x["amt"], 100); sent[size_t(from)] = true;
        if (from > VOICES && to < PARTS) into[size_t(to)].push_back(from - VOICES - 1);
    }
    for (int k = 0; k < SOURCES; ++k) { const int part = k - VOICES - 1; if (sent[size_t(k)] || (part >= 0 && !there(part))) continue; const int to = part < TRAY ? BANK : OUT; s.value[size_t(wireAt(k, to))] = 1; if (part >= 0 && to < PARTS) into[size_t(to)].push_back(part); }
    { // each insert after those that feed it; a line back into one already placed is the loop's delay
        std::array<int, PARTS> seen {}; int n = 0;
        struct Visit { const std::array<std::vector<int>, PARTS>& into; std::array<int, PARTS>& seen; Spec& s; int& n;
            void go(int k) { if (seen[size_t(k)]) return; seen[size_t(k)] = 1; for (int q : into[size_t(k)]) go(q); s.rank[size_t(k)] = n; s.order[size_t(n++)] = k; } } visit { into, seen, s, n };
        for (int k = 0; k < PARTS; ++k) visit.go(k);
    }
    for (const Json& x : j["routes"].items()) {
        Route r; r.lfo = x["lfo"].integer(0) - 1; r.to = place(x["to"].str("")); r.amt = clampf(float(x["amt"].num(0)), -100, 100) / 100;
        if (r.lfo >= 0 && r.lfo < LFOS && r.to >= 0 && s.routes.size() < 512) s.routes.push_back(r);
    }
    return out;
}

std::shared_ptr<const Spec> resolve(const Spec& was, const TableRom* rom) {
    auto s = std::make_shared<Spec>(was);
    if (rom == nullptr || rom->sets.empty()) rom = builtinTableRom().get(); // (kept for good)
    auto find = [&](const std::string& name) { const WaveSet* w = rom->find(name); if (w == nullptr) w = &rom->sets[0]; w->ensure(); return w; };
    for (int k = 0; k < VOICES; ++k) s->set[size_t(k)] = find(s->cube[size_t(k)]);
    for (Lfo& l : s->lfo) l.set = l.shape == LFO_CUBE ? find(l.table) : nullptr;
    s->rom = rom;
    return s;
}

// ---------------------------------------------------------------------------- the sound
struct Unit::State {
    double sr = 48000;
    uint64_t clock = 0;     // samples
    int left = 0;           // of this control block
    bool begun = false, gate = false, asleep = true;
    double quiet = 0;       // samples of silence
    int note = 48;
    float amp = 0;
    double from = 0, to = 0, along = 1, now = 0; // the note's glide, in octaves from A440: smooth at both ends
    std::array<float, COUNT> base {}, val {}, was {};   // glided; with the LFOs; the block before's
    std::array<double, LFOS> turn {};                   // cycles since it began
    float lfoOut[LFOS][VOICES] = {};
    float peakNode[NODES] = {}, peakIns[INSERTS] = {}, peakOut = 0;

    struct Tap { const float* t; int n, frame, lev; float a, b; };
    struct Voice {
        double ph = 0, pitch = 0; // (pitch: octaves over the root, glided)
        double inc = 0, inc1 = 0;
        const WaveSet* set = nullptr; float at[3] = {}; int lev = 0;
        Tap tap[16]; int taps = 0;
        float fade = 0, fade1 = 0, pm = 0, brown = 0, p0 = 0, p1 = 0, p2 = 0, lastP = 0, lastW = 0; uint32_t rs = 1; int ratio = -1;
    } voice[VOICES];
    struct Module {
        int kind = -1; float fade = 0, fade1 = 0;
        std::vector<float> line; int w = 0; float len = 0, len1 = 0;
        float dc = 0, lp = 0, lpK = 1, env = 0, gain = 1, envK = 0, fold = 1; double ph = 0, inc = 0;
        float g = 0, ic1 = 0, ic2 = 0;
        float ap[2][4][4] = {}, apLag = 0; // (the shifter's two rows of all-passes)
    } mod[MODULES];
    // a voice's way round the head. at, at1: where it is as this control block begins and ends, in metres (right, ahead, up)
    struct Orbit { double turns = 0; float wait = 0, near[2] = { 1, 1 }, size = 0, e = 0, ux = 0, uy = 1, tilt = 0, far = 0, wet = 0, wet1 = 0; float at[3] = {}, at1[3] = {}; bool on = false; int render = PLACE_PHONES; Spatial ear; } orbit[VOICES];
    float bendNow = 1;
    float out[NODES] = {};
    float gain[NODES] = {}, gain1[NODES] = {}, panL[NODES] = {}, panR[NODES] = {}, panL1[NODES] = {}, panR1[NODES] = {}, noise[VOICES] = {}, noise1[VOICES] = {}, tint[VOICES][5] = {}; // (how much of each colour)
    struct Tie { int from, to; float a, b; }; Tie tie[NODES * NODES]; int ties = 0;
    // inserts
    std::atomic<InsertProc*> ins[INSERTS] {}, hall { nullptr };
    InsertSlot slot[INSERTS], hallSlot;
    float live[INSERTS] = {};  // 0..1: in the design now, glided, so one taken away fades
    float buf[SOURCES][2][BLOCK] = {}, hist[PARTS][2][2 * LAG] = {}, sum[2][BLOCK] = {}, mix[2][BLOCK] = {};
    struct Band { float a1 = 0, a2 = 0, a3 = 0, k = 1, ic[2][2] = {}; } band[FILTERS];
    float env0 = 0, env1 = 0, still[2][2] = {}; // (still: the offset on its way out, let go under 2 Hz; again after the limit, which makes one of a lopsided wave)
    // the delay: a line a side, each side's feedback into the other. Its time slides, at no more than 3/4 of a second a second,
    // so what is in it bends in pitch and never jumps. In the loop: under 1 in gain, and bent under full scale
    struct Echo { std::vector<float> line[2]; int w = 0; double len = 0, len1 = 0, speed = 0; float back = 0, back1 = 0, lpK = 1, lpK1 = 1, lp[2] = {}, dc[2] = {}; } echo;

    ~State() { for (auto& p : ins) delete p.exchange(nullptr); delete hall.exchange(nullptr); }
    void prepare(double rate) {
        sr = rate;
        for (auto& o : orbit) o.ear.prepare(sr);
        for (auto& l : echo.line) l.assign(size_t(sr * ECHO_MOST) + 8, 0.f);
        for (auto& m : mod) m.line.assign(size_t(sr * 1.6) + 8, 0.f);
        for (int k = 0; k < VOICES; ++k) voice[k].rs = hash32(0xD20Eu, uint32_t(k)) | 1u;
        for (int k = 0; k < FILTERS; ++k) { const double g = s88m::tan(TAU / 2 * std::min(double(FILTER_HZ[k]) / sr, 0.45)), q = 0.3125; band[k].k = float(q); band[k].a1 = float(1 / (1 + g * (g + q))); band[k].a2 = float(g * band[k].a1); band[k].a3 = float(g * band[k].a2); }
        hallSlot.type = INS_HALL; hallSlot.p[0] = 85; hallSlot.p[1] = 20; hallSlot.p[2] = 45; hallSlot.p[3] = 90;
        auto* h = new InsertProc(); h->prepare(sr, true, true, true); h->provision(INS_HALL); hall.store(h, std::memory_order_release);
    }
    void empty() { // everything it was sounding, let go
        for (auto& m : mod) { std::fill(m.line.begin(), m.line.end(), 0.f); m.dc = m.lp = m.env = m.ic1 = m.ic2 = m.apLag = 0; m.gain = 1; std::memset(m.ap, 0, sizeof m.ap); }
        for (auto& l : echo.line) std::fill(l.begin(), l.end(), 0.f);
        for (auto& o : orbit) o.ear.reset();
        echo.lp[0] = echo.lp[1] = echo.dc[0] = echo.dc[1] = 0; std::memset(still, 0, sizeof still);
        std::memset(out, 0, sizeof out); std::memset(hist, 0, sizeof hist);
        for (auto& v : voice) v.pm = v.brown = v.p0 = v.p1 = v.p2 = v.lastP = v.lastW = 0;
        for (auto& b : band) std::memset(b.ic, 0, sizeof b.ic);
        for (auto& p : ins) if (InsertProc* q = p.load(std::memory_order_acquire)) q->reset();
        if (InsertProc* q = hall.load(std::memory_order_acquire)) q->reset();
    }

    static float chance(int k, int64_t cycle) { return float(hash32(0x1F0u + uint32_t(k), uint32_t(cycle & 0xffffffff), uint32_t(cycle >> 32)) >> 8) / float(1 << 23) - 1; }
    static float shape(const Spec& s, int k, double at, const float* xyz) {
        const double cyc = std::floor(at); const float p = float(at - cyc); const int64_t c = int64_t(cyc);
        const Lfo& l = s.lfo[size_t(k)];
        switch (l.shape) {
        case 0: return float(s88m::sin(TAU * double(p)));
        case 1: return p < 0.5f ? 4 * p - 1 : 3 - 4 * p;
        case 2: return 2 * p - 1;
        case 3: return 1 - 2 * p;
        case 4: return p < 0.5f ? 1.f : -1.f;
        case 5: return p < 51.f / 256 ? 1.f : -1.f;
        case LFO_SH: return chance(k, c);
        case LFO_SMOOTH: { const float a = chance(k, c - 1), b = chance(k, c); return a + (b - a) * p * p * (3 - 2 * p); }
        case 8: { static const float st[8] = { -1, 0.33f, -0.33f, 1, 0, -0.66f, 0.66f, -0.2f }; return st[std::min(7, int(p * 8))]; }
        case 9: return std::fabs(float(s88m::sin(TAU / 2 * double(p)))) * 2 - 1;
        case 10: return float((s88m::exp(double(p) * 4) - 1) / (s88m::exp(4.0) - 1)) * 2 - 1;
        case LFO_GLIDESH: { const float a = chance(k, c - 1), b = chance(k, c); return p < 0.4f ? a + (b - a) * (p / 0.4f) : b; }
        case LFO_CUBE: {
            const WaveSet* w = l.set; if (w == nullptr || !w->raw || w->frames < 1) return 0;
            float pt[3]; for (int a = 0; a < 3; ++a) pt[a] = xyz[a] * float(std::max(1, w->dims[a]) - 1);
            Corners q; cornersOf(*w, pt, q);
            const float x = p * 256; const int i = int(x) & 255; const float f = x - std::floor(x); const float* R = w->raw->data(); float y = 0;
            for (int n = 0; n < q.n; ++n) { const float* fr = R + size_t(q.frame[n]) * 256; const float d = fr[(i + 1) & 255] - fr[i]; y += (std::fabs(d) > 0.25f ? fr[i] : fr[i] + d * f) * q.w[n]; }
            return clampf(y, -1, 1);
        }
        default: return float(s88m::sin(TAU * double(p)));
        }
    }

    // ---- once a control block: the LFOs, every control, and what each part works out from its own
    void control(const Spec& s, const Clock& clk, const FxCtx& c, const float* host) {
        const float dt = float(BLOCK / sr), glide = 1 - s88m::exp(-dt / 0.02f);
        was = val;
        if (!begun) { base = s.value; }
        else for (int i = 0; i < COUNT; ++i) base[size_t(i)] += (s.value[size_t(i)] - base[size_t(i)]) * glide;
        // the LFOs, at the rates and depths the block before left them: an LFO may move another, or itself
        for (int k = 0; k < LFOS; ++k) {
            const float* v = &(begun ? val : base)[size_t(AT_L + k * L_COUNT)];
            const int div = s.lfo[size_t(k)].div;
            const double rate = -48 + 175 * double(v[L_RATE]), hz = div ? clk.bpm / 60 / LFO_DIV_BEATS[div] : 0.02 * s88m::pow(2.0, rate / 127 * 12);
            turn[size_t(k)] += hz * double(dt);
            for (int q = 0; q < VOICES; ++q) lfoOut[k][q] = shape(s, k, turn[size_t(k)] + double(v[L_PHASE]) + double(s.spread) * q, v + L_X) * v[L_DEPTH];
        }
        val = base;
        for (const Route& r : s.routes) val[size_t(r.to)] += lfoOut[r.lfo][r.to < AT_F ? r.to / V_COUNT : r.to >= AT_TIE && r.to < AT_WIRE ? ((r.to - AT_TIE) / NODES) % VOICES : 0] * r.amt;
        // the slot's own knobs, for the song's lanes: 50 leaves things as they are
        const float turnBy[8] = { (host[0] - 50) / 100, (host[1] - 50) / 100, (host[2] - 50) / 100, (host[3] - 50) / 100, (host[4] - 50) / 100, (host[5] - 50) / 100, (host[6] - 50) / 100, (host[7] - 50) / 100 };
        for (int k = 0; k < VOICES; ++k) { for (int a = 0; a < 3; ++a) val[size_t(AT_V + k * V_COUNT + V_X + a)] += turnBy[a]; val[size_t(AT_V + k * V_COUNT + V_FINE)] += turnBy[7]; }
        val[size_t(AT_O + O_FEED)] += turnBy[3]; val[size_t(AT_O + O_DRIVE)] += turnBy[4]; val[size_t(AT_O + O_SPACE)] += turnBy[5]; val[size_t(AT_O + O_LEVEL)] += turnBy[6];
        for (int k = 0; k < VOICES; ++k) for (int q : { V_TURN, V_START }) { float& x = val[size_t(AT_V + k * V_COUNT + q)]; if (x < 0 || x > 1) x -= std::floor(x); } // (round and round)
        for (float& x : val) x = unit01(x);
        if (!begun) was = val;

        // the note
        const bool tied = gate && c.held && begun; // (a key pressed while another is down)
        if (c.note >= 0 && (c.held || !begun)) note = c.note;
        gate = c.held;
        const double midi = c.tune != nullptr && note >= 0 && note < 128 ? double(c.tune[note]) : double(note), want = (midi - 69) / 12;
        if (std::fabs(want - to) > 1e-9 || !begun) { from = tied ? now : want; to = want; along = 0; }
        along = s.glide > 0.02f ? std::min(1.0, along + double(dt) / double(s.glide)) : 1;
        now = from + (to - from) * along * along * (3 - 2 * along);
        const double root = 440 * s88m::pow(2.0, now);
        env0 = amp; amp += ((gate ? 1.f : 0.f) - amp) * (1 - s88m::exp(-dt / (gate ? 0.3f : 0.4f))); if (!gate && amp < 1e-5f) amp = 0; env1 = amp;

        const float feed = val[size_t(AT_O + O_FEED)] * 1.25f; // (80, where it rests, is the lines as they are drawn)
        for (int k = 0; k < VOICES; ++k) voiceControl(s, k, root, dt, feed);
        for (int k = 0; k < MODULES; ++k) moduleControl(s, k, root, dt);
        ties = 0; if (!begun) feedWas = feed;
        for (int a = 0; a < NODES; ++a) for (int b = 0; b < NODES; ++b) {
            const size_t i = size_t(tieAt(a, b)); const float x = was[i] * feedWas, y = val[i] * feed;
            if (x > 1e-5f || y > 1e-5f) tie[ties++] = { a, b, x * 1.1f, y * 1.1f };
        }
        for (int k = 0; k < VOICES; ++k) orbitControl(s, k, dt);
        echoControl(s, clk);
        feedWas = feed; begun = true;
    }
    float feedWas = 0;

    // where a voice is after `m` of a turn on an ellipse with the head at a focus: Kepler's equation, m = E - e sin E
    static double sweep(double m, double e) { m -= std::floor(m + 0.5); m *= TAU; double E = e > 0.8 ? (m < 0 ? -TAU / 2 : TAU / 2) : m; for (int i = 0; i < 7; ++i) E -= (E - e * s88m::sin(E) - m) / (1 - e * s88m::cos(E)); return E; }
    void orbitControl(const Spec& s, int k, float dt) {
        Orbit& o = orbit[k]; const float* p = &val[size_t(AT_V + k * V_COUNT)]; const float* g = &val[size_t(AT_O)];
        const double secs = 0.5 * s88m::pow(600.0, double(p[V_PERIOD])), fast = s88m::pow(2.0, (double(g[O_SPEED]) - 0.5) * 8);
        o.turns += double(dt) / secs * fast * (s.back[size_t(k)] ? -1 : 1); o.turns -= std::floor(o.turns);
        // on or off, and headphones or speakers: faded, never cut
        o.wet = o.wet1; const bool in = s.orbit[size_t(k)];
        if (o.wet1 <= 0) { o.render = s.render; if (!in) o.on = false; }
        if (in && !o.on) { o.on = true; o.ear.reset(); o.wait = 0; }
        o.wait += dt; const bool want = in && o.render == s.render && (!begun || o.wait > 0.01f + 12.f / 343 * bendNow); // (its sound has come as far as the ears)
        o.wet1 = begun ? std::clamp(o.wet1 + (want ? 0.04f : -0.04f), 0.f, 1.f) : want ? 1.f : 0.f; if (!begun) o.wet = o.wet1;
        // its shape, a third of a second behind the hand
        const float ease = begun && o.on ? 1 - s88m::exp(-dt / 0.3f) : 1, bearing = p[V_TURN] * float(TAU);
        o.size += (0.5f * s88m::pow(12.f, p[V_SIZE]) - o.size) * ease; o.e += (p[V_STRETCH] * 0.95f - o.e) * ease; o.tilt += ((p[V_TILT] - 0.5f) * float(TAU / 2) - o.tilt) * ease;
        o.ux += (s88m::sin(bearing) - o.ux) * ease; o.uy += (s88m::cos(bearing) - o.uy) * ease;
        const float n = std::sqrt(o.ux * o.ux + o.uy * o.uy), ux = n > 1e-4f ? o.ux / n : 0, uy = n > 1e-4f ? o.uy / n : 1; // (the way to its far end)
        const double E = sweep(o.turns + double(p[V_START]), o.e);
        const float ahead = o.size * (o.e - float(s88m::cos(E))), side = o.size * std::sqrt(1 - o.e * o.e) * float(s88m::sin(E)), flat = side * s88m::cos(o.tilt);
        const float now3[3] = { ahead * ux - flat * uy, ahead * uy + flat * ux, side * s88m::sin(o.tilt) };
        for (int a = 0; a < 3; ++a) { o.at[a] = begun && o.on && o.wait > 1.5f * dt ? o.at1[a] : now3[a]; o.at1[a] = now3[a]; }
        if (k == 0) bendNow = g[O_DOPPLER] * 3;
    }
    // voices 0..3 from where they are, over the pan they would have had. from: the first of the n in this control block
    void orbits(int at0, int n) {
        for (int k = 0; k < VOICES; ++k) {
            Orbit& o = orbit[k]; if (!o.on) continue;
            for (int i = 0; i < n;) {
                const int at = at0 + i, m = std::min(16 - (at & 15), n - i); const float u = float(at + m) * (1.f / BLOCK); float q[3], L[16], R[16];
                for (int a = 0; a < 3; ++a) q[a] = o.at[a] + (o.at1[a] - o.at[a]) * u;
                const float flat = std::sqrt(q[0] * q[0] + q[1] * q[1]), want = std::clamp(std::sqrt(flat * flat + q[2] * q[2]), 0.2f, 12.f), step = float(120 * m / sr); // (never nearer than the head, and never faster than sound)
                o.far = o.ear.fresh ? want : o.far + std::clamp(want - o.far, -step, step);
                for (int j = 0; j < m; ++j) L[j] = R[j] = alone[k][i + j];
                o.ear.process(o.render, s88m::atan2(q[0], q[1]) * float(360 / TAU), s88m::atan2(q[2], flat) * float(360 / TAU), o.far, true, true, L, R, m, bendNow);
                // close by, the nearer ear hears it louder at every pitch, the lowest too: each ear at its own distance
                float side[2] = { 1, 1 }; if (o.render == PLACE_PHONES) for (int e = 0; e < 2; ++e) { const float x = q[0] + (e ? -1.f : 1.f) * float(Spatial::HEAD); side[e] = want / std::max(0.08f, std::sqrt(x * x + q[1] * q[1] + q[2] * q[2])); side[e] = std::min(side[e], 2.f); }
                for (int j = 0; j < m; ++j) { const float f = float(j + 1) / float(m); L[j] *= o.near[0] + (side[0] - o.near[0]) * f; R[j] *= o.near[1] + (side[1] - o.near[1]) * f; }
                o.near[0] = side[0]; o.near[1] = side[1];
                for (int j = 0; j < m; ++j) { const float w = o.wet + (o.wet1 - o.wet) * float(at + j + 1) * (1.f / BLOCK); buf[k][0][i + j] += (L[j] * 0.8f - buf[k][0][i + j]) * w; buf[k][1][i + j] += (R[j] * 0.8f - buf[k][1][i + j]) * w; }
                i += m;
            }
        }
    }
    float vol[VOICES] = {}, vol1[VOICES] = {}, alone[VOICES][BLOCK] = {}; // (each voice at its level, in the middle)

    void echoControl(const Spec& s, const Clock& clk) {
        Echo& e = echo; const float* v = &val[size_t(AT_O)];
        double secs = 0.02 * s88m::pow(300.0, double(v[O_TIME]));
        if (s.echoDiv) { // in the song's time: an LFO on it still bends it, from there
            double beat = LFO_DIV_BEATS[s.echoDiv] * 60 / std::max(1.0, double(clk.bpm)); while (beat > ECHO_MOST - 0.1) beat /= 2;
            secs = beat * s88m::pow(300.0, double(v[O_TIME]) - double(base[size_t(AT_O + O_TIME)]));
        }
        const double want = std::clamp(secs, 0.01, ECHO_MOST - 0.01) * sr;
        if (!begun) { e.len1 = want; e.speed = 0; }
        e.speed += (std::clamp((want - e.len1) * 0.01 * 48000 / sr, -0.75 * BLOCK, 0.75 * BLOCK) - e.speed) * 0.1;
        e.len = e.len1; e.len1 = std::clamp(e.len + e.speed, 0.01 * sr, (ECHO_MOST - 0.01) * sr);
        const float back = v[O_BACK] * 0.96f * (0.7f + 0.3f * amp), k = float(1 - s88m::exp(-TAU * std::min(sr * 0.45, 300 * s88m::pow(50.0, double(v[O_TONE]))) / sr)); // (the key let go, it dies sooner)
        e.back = begun ? e.back1 : back; e.back1 = back; e.lpK = begun ? e.lpK1 : k; e.lpK1 = k;
    }
    void delay(int n, int at0) { // over mix, in place
        Echo& e = echo; const int N = int(e.line[0].size());
        const float m0 = was[size_t(AT_O + O_ECHO)], m1 = val[size_t(AT_O + O_ECHO)];
        for (int j = 0; j < n; ++j) {
            const float u = float(at0 + j + 1) * (1.f / BLOCK), m = m0 + (m1 - m0) * u, dry = std::min(1.f, 2 - 2 * m), wet = std::min(1.f, 2 * m), back = e.back + (e.back1 - e.back) * u, k = e.lpK + (e.lpK1 - e.lpK) * u;
            const double d = e.len + (e.len1 - e.len) * double(u); const int i = int(d); const float f = float(d - i);
            float y[2];
            for (int ch = 0; ch < 2; ++ch) {
                const float* l = e.line[ch].data(); const auto at = [&](int back_) { int q = e.w - back_; if (q < 0) q += N; return l[q]; };
                const float a = at(i - 1), b = at(i), c = at(i + 1), g = at(i + 2), c1 = 0.5f * (c - a), c3 = 0.5f * (g - a) + 1.5f * (b - c), c2 = a - b + c1 - c3;
                const float x = ((c3 * f + c2) * f + c1) * f + b;
                e.lp[ch] += (x - e.lp[ch]) * k; e.dc[ch] += (e.lp[ch] - e.dc[ch]) * 0.005f; y[ch] = e.lp[ch] - e.dc[ch]; // (and no low end that piles up)
            }
            for (int ch = 0; ch < 2; ++ch) { const float x = mix[ch][j]; e.line[ch][size_t(e.w)] = 1.5f * bend((x + y[1 - ch] * back) / 1.5f); mix[ch][j] = x * dry + y[ch] * wet; }
            if (++e.w >= N) e.w = 0;
        }
    }

    void voiceControl(const Spec& s, int k, double root, float dt, float feed) {
        Voice& v = voice[k]; const float* p = &val[size_t(AT_V + k * V_COUNT)]; const float* q = &was[size_t(AT_V + k * V_COUNT)];
        const int many = int(s.tuning.size()); const float at = p[V_RATIO] * float(many - 1); int r = std::min(v.ratio, many - 1);
        if (r < 0 || std::fabs(at - float(r)) > 0.6f) r = std::clamp(int(std::lround(at)), 0, many - 1); // (it steps: a little past the middle, so it does not flutter there)
        v.ratio = r;
        const double want = s.tuning[size_t(r)] + s88m::log2(root / 440) + (double(p[V_FINE]) * 100 - 50) / 1200;
        if (!begun || amp < 1e-4f) v.pitch = want; else v.pitch += (want - v.pitch) * (1 - s88m::exp(-double(dt) / 0.07));
        const double inc = std::min(0.45, 440 * s88m::pow(2.0, v.pitch) / sr);
        v.inc = begun ? v.inc1 : inc; v.inc1 = inc;
        // the wave: the frames about the place it stood and about the place it stands now, one set faded into the other
        const WaveSet* set = s.set[size_t(k)];
        v.fade = v.fade1;
        if (v.set != set) { if (v.fade1 > 0.01f && v.set != nullptr && s.rom == rom) v.fade1 = std::max(0.f, v.fade1 - 0.25f); else { v.set = set; v.fade = v.fade1 = 0; } }
        else v.fade1 = std::min(1.f, v.fade1 + 0.1f);
        v.taps = 0;
        if (v.set == nullptr || !v.set->ready()) return;
        const WaveSet& w = *v.set;
        float in = 0; for (int a = 0; a < NODES; ++a) in += val[size_t(tieAt(a, k))]; // (what the feedback adds to its brightness, off its table's top)
        const int lev = w.levelFor(inc * double(1 + 2.5f * std::min(1.f, in * feed)));
        float here[3], old[3];
        for (int a = 0; a < 3; ++a) { const float m = float(std::max(1, w.dims[a]) - 1); here[a] = p[V_X + a] * m; old[a] = q[V_X + a] * m; }
        Corners A, B; cornersOf(w, old, A); cornersOf(w, here, B);
        const int levA = std::clamp(v.lev, 0, w.nlev - 1);
        auto tap = [&](int frame, int lv, float a, float b) {
            for (int i = 0; i < v.taps; ++i) if (v.tap[i].frame == frame && v.tap[i].lev == lv) { v.tap[i].a += a; v.tap[i].b += b; return; }
            const int st = w.stored(frame, lv); v.tap[v.taps++] = { w.level(frame, st), w.size(st), frame, lv, a, b };
        };
        for (int i = 0; i < A.n; ++i) tap(A.frame[i], levA, A.w[i], 0);
        for (int i = 0; i < B.n; ++i) tap(B.frame[i], lev, 0, B.w[i]);
        v.lev = lev;
        const float on = heardNow[k]; heardNow[k] += ((s.heard[size_t(k)] ? 1.f : 0.f) - on) * (1 - s88m::exp(-dt / 0.02f)); if (heardNow[k] < 1e-5f) heardNow[k] = 0;
        gain[k] = gain1[k]; gain1[k] = heardNow[k];
        const float lv = loud(p[V_LEVEL]), pan = p[V_PAN] * float(TAU / 4);
        panL[k] = panL1[k]; panR[k] = panR1[k]; panL1[k] = lv * s88m::cos(pan); panR1[k] = lv * s88m::sin(pan); vol[k] = vol1[k]; vol1[k] = lv;
        noise[k] = noise1[k]; noise1[k] = p[V_NOISE] * p[V_NOISE] * 1.2f;
        { static const float EVEN[5] = { 0.22f / 0.0443f, 0.22f / 1.693f, 0.22f / 0.577f, 0.22f / 1.026f, 0.22f / 0.816f }; const float c = p[V_COLOR] * 4; const int i = std::min(3, int(c)); const float f = c - float(i); // (as loud as one another; between two, as much power)
          for (float& x : tint[k]) x = 0; tint[k][i] = std::sqrt(1 - f) * EVEN[i] * 2; tint[k][i + 1] = std::sqrt(f) * EVEN[i + 1] * 2; }
    }
    float heardNow[VOICES] = {};
    const TableRom* rom = nullptr;

    void moduleControl(const Spec& s, int k, double root, float dt) {
        Module& m = mod[k]; const float* p = &val[size_t(AT_F + k * F_COUNT)]; const int n = VOICES + k;
        const int kind = s.kind[size_t(k)];
        m.fade = m.fade1;
        bool fresh = false;
        if (m.kind != kind) { if (m.fade1 > 0.01f && m.kind >= 0) m.fade1 = std::max(0.f, m.fade1 - 0.25f); else { m.kind = kind; m.fade = m.fade1 = 0; fresh = true; std::fill(m.line.begin(), m.line.end(), 0.f); m.dc = m.lp = m.env = m.ic1 = m.ic2 = 0; } }
        else m.fade1 = std::min(1.f, m.fade1 + 0.1f);
        const double st = double(p[F_TUNE]) * 72 - 36, hz = std::min(sr * 0.4, root * s88m::pow(2.0, st / 12));
        const double tone = std::min(sr * 0.45, 200 * s88m::pow(2.0, 6.2 * double(p[F_TONE])));
        m.lpK = float(1 - s88m::exp(-TAU * tone / sr));
        float len = m.len1;
        const float most = float(m.line.size()) - 4;
        switch (m.kind) {
        case STRING: len = float(sr / hz) - (1 - m.lpK) / m.lpK - 1; break; // (the tone's own lateness and the line's sample come off, so its loop is in tune)
        case ECHO: len = float(sr * 0.03 * s88m::pow(50.0, 1 - double(p[F_TUNE]))); break;
        case HOWL: m.g = float(s88m::tan(TAU / 2 * std::min(0.45, hz / sr))); break;
        case FOLD: m.fold = float(s88m::pow(12.0, double(p[F_TUNE]))) * float(TAU / 4); break;
        case SHIFT: m.inc = (st < 0 ? -0.5 : 0.5) * (s88m::pow(2.0, std::fabs(st) / 5) - 1) / sr; break;
        case RING: m.inc = hz / sr; break;
        case BREATH: m.envK = float(1 - s88m::exp(-TAU * 0.1 * s88m::pow(100.0, double(p[F_TUNE])) / sr)); break;
        default: break;
        }
        len = clampf(len, 1, most);
        m.len = fresh ? len : m.len1; m.len1 = m.kind == ECHO ? m.len + (len - m.len) * 0.02f : len;
        gain[n] = m.fade; gain1[n] = m.fade1;
        const float lv = loud(p[F_LEVEL]) * 0.8f, pan = (0.5f + ((k & 1) ? 0.3f : -0.3f) * (1 - float(k / 2) * 0.2f)) * float(TAU / 4);
        panL[n] = panL1[n]; panR[n] = panR1[n]; panL1[n] = lv * s88m::cos(pan); panR1[n] = lv * s88m::sin(pan);
        (void)dt;
    }

    float moduleTick(Module& m, float x, float u) {
        m.dc += (x - m.dc) * 0.002f; x = bend(x - m.dc);
        float y = 0;
        switch (m.kind) {
        case STRING: case ECHO: {
            const int N = int(m.line.size()); m.line[size_t(m.w)] = x;
            const float d = m.len + (m.len1 - m.len) * u; const int i = int(d); const float f = d - float(i);
            int a = m.w - i; if (a < 0) a += N; int b = a - 1; if (b < 0) b += N;
            y = m.line[size_t(a)] + (m.line[size_t(b)] - m.line[size_t(a)]) * f; if (++m.w >= N) m.w = 0; break;
        }
        case HOWL: { constexpr float k = 0.04f; const float a1 = 1 / (1 + m.g * (m.g + k)), v3 = x - m.ic2, v1 = a1 * (m.ic1 + m.g * v3), v2 = m.ic2 + m.g * v1; m.ic1 = 2 * v1 - m.ic1; m.ic2 = 2 * v2 - m.ic2; y = bend(v1 * k * 1.1f); break; }
        case FOLD: y = s88m::sin(x * m.fold); break;
        case SHIFT: { // one sideband: the signal and itself a quarter turn on, each with its half of a turning circle
            static const float A[2][4] = { { 0.6923878f, 0.9360654322959f, 0.9882295226860f, 0.9987488452737f }, { 0.4021921162426f, 0.8561710882420f, 0.9722909545651f, 0.9952884791278f } };
            float z[2] = { m.apLag, x }; m.apLag = x;
            for (int r = 0; r < 2; ++r) for (int i = 0; i < 4; ++i) { float* h = m.ap[r][i]; const float a = A[r][i] * A[r][i], o = a * (z[r] + h[3]) - h[1]; h[1] = h[0]; h[0] = z[r]; h[3] = h[2]; h[2] = o; z[r] = o; }
            m.ph += m.inc; m.ph -= std::floor(m.ph); const float t = float(m.ph * TAU); y = 0.9f * (z[0] * s88m::cos(t) + z[1] * s88m::sin(t)); break;
        }
        case RING: m.ph += m.inc; m.ph -= std::floor(m.ph); y = x * s88m::sin(float(m.ph * TAU)) * 1.2f; break;
        case BREATH: { m.env += (std::fabs(x) - m.env) * m.envK; const float want = m.env > 0.28f ? 0.f : 1.f; m.gain += (want - m.gain) * m.envK * 2; y = x * m.gain; break; } // (loud, it lets go; quiet, it opens: in a loop it surges)
        default: break;
        }
        m.lp += (y - m.lp) * m.lpK;
        return m.lp;
    }

    // ---- N samples, N <= left
    void run(const Spec& s, float* L, float* R, int n, const Clock& clk, const FxCtx& c) {
        const int at0 = BLOCK - left; constexpr float per = 1.f / BLOCK;
        float peak[NODES] = {};
        for (int j = 0; j < n; ++j) {
            const float u = float(at0 + j + 1) * per, amp1 = env0 + (env1 - env0) * u;
            float in[NODES] = {};
            for (int i = 0; i < ties; ++i) in[tie[i].to] += out[tie[i].from] * (tie[i].a + (tie[i].b - tie[i].a) * u);
            const float hold = std::sqrt(amp1);
            float fl = 0, fr = 0;
            for (int k = 0; k < VOICES; ++k) {
                Voice& v = voice[k];
                const float push = bend(in[k]); const float pm = (push + v.pm) * 0.5f; v.pm = push; // (two samples' mean: a voice into itself does not buzz)
                v.ph += v.inc + (v.inc1 - v.inc) * double(u); v.ph -= std::floor(v.ph);
                double ph = v.ph + double(pm) * 0.5; ph -= std::floor(ph);
                float y = 0;
                for (int i = 0; i < v.taps; ++i) { const Tap& t = v.tap[i]; const float x = float(ph) * float(t.n); int q = int(x); const float f = x - float(q); q &= t.n - 1; y += (t.t[q] + (t.t[(q + 1) & (t.n - 1)] - t.t[q]) * f) * (t.a + (t.b - t.a) * u); }
                y *= v.fade + (v.fade1 - v.fade) * u;
                v.rs ^= v.rs << 13; v.rs ^= v.rs >> 17; v.rs ^= v.rs << 5; 
                const float hiss = noise[k] + (noise1[k] - noise[k]) * u;
                if (hiss > 1e-6f) { // brown, pink, white, blue, violet: each 3 dB an octave from the next
                    const float w = float(int32_t(v.rs)) * 4.6566e-10f; v.brown += (w - v.brown) * 0.012f;
                    v.p0 = 0.99765f * v.p0 + w * 0.099046f; v.p1 = 0.963f * v.p1 + w * 0.2965164f; v.p2 = 0.57f * v.p2 + w * 1.0526913f; const float p = v.p0 + v.p1 + v.p2 + w * 0.1848f; const float* t = tint[k];
                    y += hiss * (v.brown * t[0] + p * t[1] + w * t[2] + (p - v.lastP) * t[3] + (w - v.lastW) * t[4]); v.lastP = p; v.lastW = w;
                }
                y = y * amp1 * (gain[k] + (gain1[k] - gain[k]) * u);
                out[k] = y; peak[k] = std::max(peak[k], std::fabs(y));
                alone[k][j] = y * (vol[k] + (vol1[k] - vol[k]) * u);
                buf[k][0][j] = y * (panL[k] + (panL1[k] - panL[k]) * u); buf[k][1][j] = y * (panR[k] + (panR1[k] - panR[k]) * u);
            }
            for (int k = 0; k < MODULES; ++k) {
                const int m = VOICES + k; const float y = moduleTick(mod[k], in[m] * hold, u) * (gain[m] + (gain1[m] - gain[m]) * u);
                out[m] = y; peak[m] = std::max(peak[m], std::fabs(y));
                fl += y * (panL[m] + (panL1[m] - panL[m]) * u); fr += y * (panR[m] + (panR1[m] - panR[m]) * u);
            }
            buf[VOICES][0][j] = fl * hold; buf[VOICES][1][j] = fr * hold;
        }
        orbits(at0, n);
        parts(s, n, at0, clk, c);
        output(s, L, R, n, at0, clk, c);
        for (int k = 0; k < NODES; ++k) peakNode[k] = std::max(peakNode[k] * 0.97f, peak[k]);
        clock += uint64_t(n); left -= n;
    }

    void gather(const Spec& s, int sink, int n, int at0) { // what the lines bring to one insert, or to OUT, into sum
        std::memset(sum, 0, sizeof sum);
        for (int a = 0; a < SOURCES; ++a) {
            const size_t i = size_t(wireAt(a, sink)); const float g0 = loud(was[i]), g1 = loud(val[i]); if (g0 < 1e-6f && g1 < 1e-6f) continue;
            const int q = a - VOICES - 1; const bool late = q >= 0 && sink < PARTS && s.rank[size_t(q)] >= s.rank[size_t(sink)];
            for (int ch = 0; ch < 2; ++ch) for (int j = 0; j < n; ++j) {
                const float u = float(at0 + j + 1) * (1.f / BLOCK), x = late ? bend(hist[q][ch][(clock + uint64_t(j) + LAG) & (2 * LAG - 1)]) : buf[a][ch][j];
                sum[ch][j] += x * (g0 + (g1 - g0) * u);
            }
        }
    }
    void keep(int k, int n, float g) { for (int ch = 0; ch < 2; ++ch) for (int j = 0; j < n; ++j) { const float x = clampf(sum[ch][j], -4, 4) * g; buf[VOICES + 1 + k][ch][j] = x; hist[k][ch][(clock + uint64_t(j)) & (2 * LAG - 1)] = x; } }
    void parts(const Spec& s, int n, int at0, const Clock& clk, const FxCtx& c) {
        for (int o = 0; o < PARTS; ++o) {
            const int k = s.order[size_t(o)], src = VOICES + 1 + k;
            if (k == BANK) { gather(s, k, n, at0); bands(n, at0); for (int ch = 0; ch < 2; ++ch) for (int j = 0; j < n; ++j) if (!std::isfinite(sum[ch][j])) { for (auto& b : band) std::memset(b.ic, 0, sizeof b.ic); std::memset(sum, 0, sizeof sum); } keep(k, n, 1); continue; }
            const Insert& in = s.insert[size_t(k)]; InsertProc* fx = ins[k].load(std::memory_order_acquire);
            if (in.used) { slot[k].type = in.type; slot[k].mode = in.mode; slot[k].on = in.on; }
            live[k] = in.used ? 1.f : std::max(0.f, live[k] - float(n) / float(0.2 * sr));
            if (live[k] <= 0 || fx == nullptr) { if (peakIns[k] > 0) { std::memset(hist[k], 0, sizeof hist[k]); if (fx) fx->reset(); peakIns[k] = 0; } std::memset(buf[src], 0, sizeof buf[src]); continue; }
            gather(s, k, n, at0);
            for (int q = 0; q < KNOBS; ++q) slot[k].p[q] = val[size_t(AT_I + k * I_COUNT + q)] * 100;
            slot[k].mix = val[size_t(AT_I + k * I_COUNT + KNOBS)] * 100;
            for (int ch = 0; ch < 2; ++ch) for (int j = 0; j < n; ++j) sum[ch][j] = clampf(sum[ch][j], -4, 4);
            if (slot[k].on) fx->process(slot[k], sum[0], sum[1], n, clk, hash32(0xD0Fu, uint32_t(k)), &c);
            float pk = 0; bool ok = true;
            for (int ch = 0; ch < 2; ++ch) for (int j = 0; j < n; ++j) { const float x = sum[ch][j]; ok = ok && std::isfinite(x); pk = std::max(pk, std::fabs(x)); }
            if (!ok) { fx->reset(); std::memset(sum, 0, sizeof sum); pk = 0; }
            keep(k, n, live[k]);
            peakIns[k] = std::max(peakIns[k] * 0.97f, std::max(pk, 1e-9f));
        }
    }
    void bands(int n, int at0) {
        const float* v = &val[size_t(AT_O)]; const float* w = &was[size_t(AT_O)];
        const auto back = [](float d) { return 1.6f * s88m::pow(1 + 14 * d * d, -0.4f); }; const float back0 = back(w[O_DRIVE]), back1 = back(v[O_DRIVE]); // (the drive's own loudness, given back)
        for (int ch = 0; ch < 2; ++ch) { // the drive, and the bands
            for (int j = 0; j < n; ++j) {
                const float u = float(at0 + j + 1) * (1.f / BLOCK), d = w[O_DRIVE] + (v[O_DRIVE] - w[O_DRIVE]) * u, g = 1 + 14 * d * d, x = clampf(sum[ch][j], -8, 8);
                const float y = x + (bend(x * g) * (back0 + (back1 - back0) * u) - x) * std::min(1.f, d * 2.5f);
                float z = 0, open[BANDS]; for (int b = 0; b < BANDS; ++b) open[b] = loud(w[b] + (v[b] - w[b]) * u);
                for (int b = 0; b < FILTERS; ++b) { Band& B = band[b]; float* ic = B.ic[ch]; const float v3 = y - ic[1], v1 = B.a1 * ic[0] + B.a2 * v3, v2 = ic[1] + B.a2 * ic[0] + B.a3 * v3; ic[0] = 2 * v1 - ic[0]; ic[1] = 2 * v2 - ic[1]; z += v1 * B.k * open[bandOf(b)]; }
                sum[ch][j] = z;
            }
        }
    }
    void output(const Spec& s, float* L, float* R, int n, int at0, const Clock& clk, const FxCtx& c) {
        gather(s, OUT, n, at0); for (int ch = 0; ch < 2; ++ch) for (int j = 0; j < n; ++j) mix[ch][j] = clampf(sum[ch][j], -8, 8);
        const float* v = &val[size_t(AT_O)]; const float* w = &was[size_t(AT_O)];
        delay(n, at0);
        hallSlot.mix = v[O_SPACE] * 60;
        if (InsertProc* h = hall.load(std::memory_order_acquire)) h->process(hallSlot, mix[0], mix[1], n, clk, 0xD0Eu, &c);
        float pk = 0; const float slow = float(1 - s88m::exp(-TAU * 2 / sr));
        for (int j = 0; j < n; ++j) {
            const float u = float(at0 + j + 1) * (1.f / BLOCK), g = loud(w[O_LEVEL] + (v[O_LEVEL] - w[O_LEVEL]) * u) * 1.1f;
            for (int ch = 0; ch < 2; ++ch) { float* dc = still[ch]; dc[0] += (mix[ch][j] - dc[0]) * slow; float x = (mix[ch][j] - dc[0]) * g; const float a = std::fabs(x); if (a > 0.6f) x = std::copysign(0.6f + 0.35f * bend((a - 0.6f) / 0.35f), x); dc[1] += (x - dc[1]) * slow; x -= dc[1]; mix[ch][j] = x; pk = std::max(pk, std::fabs(x)); }
        }
        if (!std::isfinite(pk) || !std::isfinite(mix[0][n - 1] + mix[1][n - 1])) { empty(); return; }
        for (int j = 0; j < n; ++j) { L[j] += mix[0][j]; R[j] += mix[1][j]; }
        peakOut = std::max(peakOut * 0.97f, pk);
        quiet = !gate && amp <= 0 && pk < 1e-5f ? quiet + n : 0;
    }
};

Unit::Unit() = default;
Unit::~Unit() { delete state.exchange(nullptr); }

void Unit::provision(const Spec& s, double sr) {
    State* t = state.load(std::memory_order_acquire);
    if (t == nullptr) { t = new State(); t->prepare(sr); state.store(t, std::memory_order_release); }
    for (int k = 0; k < INSERTS; ++k) {
        const Insert& in = s.insert[size_t(k)]; if (!in.used) continue;
        InsertProc* fx = t->ins[k].load(std::memory_order_acquire); const bool made = fx == nullptr;
        if (made) { fx = new InsertProc(); fx->prepare(sr, true, true, true); }
        fx->provision(in.type); fx->provisionRing(in.type); fx->provisionPack(in.type);
        if (in.type == INS_CONVOLVER) { InsertSlot q; q.type = in.type; q.mode = in.mode; fx->provisionConv(q); }
        if (made) t->ins[k].store(fx, std::memory_order_release);
    }
}

void Unit::process(const Spec& s, const float* knobs, float* L, float* R, int n, const Clock& clk, const FxCtx& ctx) {
    State* t = state.load(std::memory_order_acquire); if (t == nullptr) return;
    if (t->asleep) { if (!ctx.held) return; t->asleep = false; t->quiet = 0; }
    for (int i = 0; i < n;) {
        Clock at = clk; at.pos16 += clk.inc16 * i; FxCtx c = ctx; c.pos16 = at.pos16; c.side = nullptr;
        if (t->left == 0) { t->control(s, at, c, knobs); t->rom = s.rom; t->left = BLOCK; }
        const int m = std::min(t->left, n - i);
        t->run(s, L + i, R + i, m, at, c); i += m;
    }
    if (t->quiet > 1.5 * t->sr) { t->asleep = true; t->empty(); }
}

void Unit::report(Report& r) const {
    const State* t = state.load(std::memory_order_acquire); r.on = t != nullptr && !t->asleep; if (!r.on) return;
    for (int k = 0; k < LFOS; ++k) { const double at = t->turn[size_t(k)] + double(t->val[size_t(AT_L + k * L_COUNT + L_PHASE)]); r.lfo[k][0] = float(at - std::floor(at)); for (int q = 0; q < VOICES; ++q) r.lfo[k][1 + q] = t->lfoOut[k][q]; }
    for (int k = 0; k < VOICES; ++k) { for (int a = 0; a < 3; ++a) r.place[k][a] = t->orbit[k].at1[a], r.cube[k][a] = t->val[size_t(AT_V + k * V_COUNT + V_X + a)]; r.hz[k] = float(t->voice[k].inc1 * t->sr); }
    for (int k = 0; k < NODES; ++k) r.node[k] = t->peakNode[k];
    for (int k = 0; k < INSERTS; ++k) r.insert[k] = t->peakIns[k];
    r.out = t->peakOut;
}
void Unit::reset() { if (State* t = state.load(std::memory_order_acquire)) { t->empty(); t->amp = 0; t->begun = false; t->asleep = true; t->left = 0; for (double& x : t->turn) x = 0; } }
} // namespace drone
} // namespace s88
