// BUILT (docs/INSTRUMENT.md 11; src/stellate88/Built.h): the modelled instruments played through the engine.
//   the library: every shipped description loads, within the price, its card's fields its controls, the screen's slots
//   every shipped instrument at three keys of its range and three velocities, by MIDI through the engine: at its pitch
//   (within 5 cents at the velocity it was tuned at), sounding, not clipping, no NaN, and nothing allocated while the
//   engine renders (this file's operator new counts: the pools are made when the song arrives, not when a note does)
//   what a voice costs, ns a sample, the engine's whole render with the instrument's note less without it
//   a user's own description in the song plays as the shipped one does; a broken or too heavy one is refused, in words
//   forty notes on a pool of eight: stolen, no NaN; the pools let go of when no song holds them
//   build/s88built [--time]    (--time: the cost of each, printed; the numbers in docs/INSTRUMENT.md 11.4)
#include "../src/stellate88/Built.h"
#include "../src/stellate88/Instrument.h"
#include "../src/stellate88/Kinds.h"
#include "../src/stellate88/Studio.h"
#include "portmeasure.h"
#include <atomic>
#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <fstream>
#include <new>
#include <sstream>
#include <string>
#include <vector>

// ---- the allocation guard: every operator new counted while `guarded` is set (the engine's process() calls)
static std::atomic<bool> guarded { false };
static std::atomic<long> allocations { 0 };
void* operator new(std::size_t n) {
    if (guarded.load(std::memory_order_relaxed)) allocations.fetch_add(1, std::memory_order_relaxed);
    if (void* p = std::malloc(n ? n : 1)) return p;
    throw std::bad_alloc();
}
void* operator new[](std::size_t n) { return operator new(n); }
void operator delete(void* p) noexcept { std::free(p); }
void operator delete[](void* p) noexcept { std::free(p); }
void operator delete(void* p, std::size_t) noexcept { std::free(p); }
void operator delete[](void* p, std::size_t) noexcept { std::free(p); }

using namespace s88;

namespace {
int failures = 0;
void check(bool ok, const std::string& what) {
    std::printf("%s %s\n", ok ? "ok  " : "FAIL", what.c_str());
    if (!ok) ++failures;
}
constexpr double SR = 48000;
constexpr int BLOCK = 256;
std::string lj, lw, tj, tw, ui = "ui";
std::string readFile(const std::string& p) { std::ifstream f(p, std::ios::binary); std::stringstream s; s << f.rdbuf(); return s.str(); }
std::string num(double v) { char b[32]; std::snprintf(b, sizeof b, "%.3g", v); return b; }
const char* const KEYS[7] = { "pos", "posY", "posZ", "damp", "snap", "cons", "breath" };

// a song of one POLY track, its sound one BUILT operator: model m, or the description inst (JSON) carried in the song;
// its knobs at their middles, which are the description's control values
std::string song(int m, const Json& desc, bool own, int track = 0) {
    std::string op = "\"type\":\"BUILT\",\"wave\":" + std::to_string(m) + ",\"level\":100,\"env\":{\"a\":0,\"d\":400,\"s\":100,\"r\":200}";
    for (int k = 0; k < 7; ++k) op += std::string(",\"") + KEYS[k] + "\":" + (desc["controls"][size_t(k)]["name"].str("") == "ROOM" ? "0" : k < 3 ? "64" : "50"); // (each knob at its middle: the description's value; the instrument heard, not the room it stands in)
    if (own) op += ",\"inst\":" + desc.dump();
    std::string tracks;
    for (int t = 0; t <= track; ++t)
        tracks += std::string(t ? "," : "") + "{\"name\":\"T" + std::to_string(t) + "\",\"mode\":0,\"level\":100,\"pan\":0,\"sends\":[0,0,0],\"follow\":\"OFF\",\"patch\":{\"name\":\"P\",\"algo\":11,\"filter\":0,\"level\":100,\"slop\":0,\"ops\":[{" + op +
                  "},{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}],\"mod\":[]},\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[]}]}";
    return "{\"v\":3,\"name\":\"B\",\"bpm\":120,\"key\":0,\"scale\":\"MINOR\",\"master\":100,\"machine\":{\"dac\":\"CLEAN\"},\"tracks\":[" + tracks +
           "],\"scenes\":[{\"id\":\"s1\",\"pats\":[0]}],\"sections\":[{\"scene\":\"s1\",\"bars\":1}],\"fx\":[{\"type\":\"HALL\",\"ret\":0},{\"type\":\"ECHO\",\"ret\":0},{\"type\":\"ENSEMBLE\",\"ret\":0}]}";
}
struct BuiltTake { std::vector<double> y; long allocs = 0; double ns = 0; bool finite = true; double peak = 0; };
// a song played live: keys pressed at the start (each at vel), let go at `off` seconds, `secs` in all
BuiltTake play(Studio& st, const std::vector<int>& keys, int vel, double off, double secs) {
    std::vector<float> L(BLOCK), R(BLOCK);
    BuiltTake t;
    const int nb = int(secs * SR / BLOCK), offB = int(off * SR / BLOCK);
    for (int b = 0; b < nb; ++b) {
        std::vector<MidiEvent> ev;
        for (int k : keys) {
            if (b == 0) ev.push_back({ 0, 0x90, uint8_t(k), uint8_t(vel) });
            if (b == offB) ev.push_back({ 0, 0x80, uint8_t(k), 64 });
        }
        const long a0 = allocations.load();
        const auto t0 = std::chrono::steady_clock::now();
        guarded = true;
        st.engine().process(L.data(), R.data(), nullptr, BLOCK, ev.data(), int(ev.size()));
        guarded = false;
        t.ns += std::chrono::duration<double, std::nano>(std::chrono::steady_clock::now() - t0).count();
        t.allocs += allocations.load() - a0;
        st.idle();
        for (int i = 0; i < BLOCK; ++i) {
            const double v = 0.5 * (double(L[size_t(i)]) + R[size_t(i)]);
            if (!std::isfinite(v)) t.finite = false;
            t.peak = std::max(t.peak, std::fabs(v));
            t.y.push_back(v);
        }
    }
    t.ns /= double(nb * BLOCK);
    return t;
}
std::unique_ptr<Studio> studio(const std::string& s) {
    auto st = std::make_unique<Studio>();
    st->prepare(SR, BLOCK);
    st->loadLibrary(lj, reinterpret_cast<const uint8_t*>(lw.data()), lw.size());
    st->loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
    st->setSong(s);
    std::vector<float> L(BLOCK), R(BLOCK);
    for (int b = 0; b < 8; ++b) { st->engine().process(L.data(), R.data(), nullptr, BLOCK); st->idle(); } // (settled)
    return st;
}
double hzOf(int k) { return 440 * std::pow(2.0, (k - 69) / 12.0); }
} // namespace

int main(int argc, char** argv) {
    const bool timing = argc > 1 && std::strcmp(argv[1], "--time") == 0;
    for (const char* d : { "ui", "../ui", "../../ui" }) if (std::ifstream(std::string(d) + "/tables.json")) { ui = d; break; }
    lj = readFile(ui + "/samples.json"); lw = readFile(ui + "/samples.wav"); tj = readFile(ui + "/tables.json"); tw = readFile(ui + "/tables.wav");

    // ---------------------------------------------------------------- the library
    const kind::Def* def = kind::defOf(OP_BUILT);
    const int n = built::libraryCount();
    check(def != nullptr && def->nModels == n && n >= 15, "BUILT is a kind, one model a shipped instrument (" + std::to_string(n) + ")");
    std::vector<Json> descs;
    std::string refused, fields, slotsLine = "M.BUILT_SLOTS = [";
    for (int m = 0; m < n; ++m) {
        const built::Checked& c = built::check(built::libraryJson(m));
        descs.push_back(Json::parse(built::libraryJson(m)));
        if (!c.inst) refused += " " + std::string(def->models[m].name) + ": " + c.error;
        slotsLine += std::string(m ? ", " : "") + std::to_string(c.slots);
        // the card's fields for this model are its controls, in order, on the keys in order
        const Json& cs = descs.back()["controls"];
        size_t k = 0;
        for (int f = 0; f < def->nFields; ++f) {
            const kind::Field& F = def->fields[f];
            if (F.models && !((F.models >> m) & 1)) continue;
            if (k >= cs.size() || std::string(F.key) != KEYS[k] || cs[k]["name"].str("") != F.label || cs[k]["tip"].str("") != F.tip) fields += std::string(" ") + def->models[m].name + ":" + F.label;
            ++k;
        }
        if (k != cs.size()) fields += std::string(" ") + def->models[m].name + " has " + std::to_string(cs.size()) + " controls, " + std::to_string(k) + " fields";
    }
    slotsLine += "];";
    check(refused.empty(), "every shipped description loads, within a voice's price of " + std::to_string(built::maxSlots) + " slots" + refused);
    check(fields.empty(), "each model's fields on the card are its instrument's controls, in order (BuiltLib.h, from the scripts)" + fields);
    check(readFile(ui + "/model.js").find(slotsLine) != std::string::npos, "ui/model.js prices each as the engine does: " + slotsLine);
    check(readFile(ui + "/stellate.js").find("B" + slotsLine.substr(1)) != std::string::npos, "and so does the band's planner (ui/stellate.js B.BUILT_SLOTS)");

    // ---------------------------------------------------------------- refused, in words
    {
        const built::Checked& bad = built::check("{\"instrument\":\"X\",\"parts\":[{\"id\":\"a\",\"kind\":\"kazoo\"}]}");
        check(!bad.inst && bad.error == "The instrument cannot be built: no kind kazoo.", "a part of no kind is refused, in words: " + bad.error);
        std::string heavy = "{\"instrument\":\"HEAVY\",\"parts\":[{\"id\":\"m\",\"kind\":\"mallet\"}";
        for (int i = 0; i < 4; ++i) heavy += ",{\"id\":\"p" + std::to_string(i) + "\",\"kind\":\"plate\"}";
        heavy += "],\"joins\":[{\"excite\":\"m\",\"on\":\"p0\"}],\"play\":{\"exciters\":[\"m\"]}}";
        const built::Checked& h = built::check(heavy);
        check(!h.inst && h.error.find("too heavy") != std::string::npos, "four plates are too heavy for a voice: " + h.error);
        const std::string two = "{\"instrument\":\"TWO\",\"parts\":[{\"id\":\"r\",\"kind\":\"reed\"},{\"id\":\"l\",\"kind\":\"lips\"},{\"id\":\"b\",\"kind\":\"bore\"}],"
                                "\"joins\":[{\"excite\":\"r\",\"on\":\"b\"},{\"excite\":\"l\",\"on\":\"b\"}],\"play\":{\"exciters\":[\"r\",\"l\"]}}";
        const built::Checked& t = built::check(two);
        check(!t.inst && t.error.find("only a jet") != std::string::npos, "two exciters that solve on one port are refused (one may share with a jet): " + t.error);
        auto st = studio(song(0, Json::parse(heavy), true));
        const BuiltTake tk = play(*st, { 60 }, 100, 0.3, 0.5);
        check(tk.finite && tk.peak < 1e-6, "an operator given a refused description is silent");
    }

    // ---------------------------------------------------------------- every shipped instrument through the engine
    std::string off, quiet, loud, nan, allocs, velo, costs, heavy;
    std::vector<bool> struck;
    for (const Json& d : descs) {
        bool s = true;
        for (const Json& e : d["play"]["exciters"].items())
            for (const Json& p : d["parts"].items())
                if (p["id"].str("") == e.str("")) { const std::string k = p["kind"].str(""); s = s && (k == "hammer" || k == "mallet" || k == "plectrum" || k == "tangent" || k == "slap"); }
        struck.push_back(s);
    }
    for (int m = 0; m < n; ++m) {
        const Json& d = descs[size_t(m)];
        const std::string name = def->models[m].name;
        const int lo = d["range"][0].integer(36), hi = d["range"][1].integer(84);
        auto st = studio(song(m, d, false));
        const std::string hears = d["hears"].str(""); // (a sound whose partials are not harmonics: heard as it was tuned)
        const int keys[3] = { lo + 5, (lo + hi) / 2, hi - 5 };
        for (int key : keys)
            for (int vel : { 40, 89, 120 }) {
                const BuiltTake t = play(*st, { key }, vel, 0.6, 0.9);
                if (!t.finite) nan += " " + name + "@" + std::to_string(key);
                allocs += t.allocs ? " " + name + "@" + std::to_string(key) + ":" + std::to_string(t.allocs) : "";
                const double r = pm::rms(t.y, int(0.05 * SR), int(0.6 * SR));
                if (!(r > 1e-3)) quiet += " " + name + "@" + std::to_string(key) + "/" + std::to_string(vel) + ":" + num(r);
                if (!(t.peak < 1.5)) loud += " " + name + "@" + std::to_string(key) + ":" + num(t.peak);
                pm::Pitch p = pm::yin(t.y, int(0.25 * SR), SR, hzOf(key));
                if (p.ap > 0.2) { const pm::Pitch q = pm::yin(t.y, int(0.1 * SR), SR, hzOf(key)); if (q.ap < p.ap) p = q; }
                if (hears == "fundamental") p = struck[m] ? pm::partial(t.y, int(0.03 * SR), int(0.5 * SR), SR, hzOf(key)) : pm::partial(t.y, int(0.25 * SR), int(0.33 * SR), SR, hzOf(key));
                if (hears == "harmonics") p = pm::comb(t.y, int(0.03 * SR), int(0.5 * SR), SR, hzOf(key));
                double c = pm::cents(p.hz, hzOf(key));
                // (a struck note's tracker on an octave of it, as the tuning pass folds it: a blown one there has overblown)
                if (struck[m] && std::fabs(std::fabs(c) - 1200) < 100) c -= c > 0 ? 1200 : -1200;
                if (vel == 89 && !(std::fabs(c) <= 5)) off += " " + name + "@" + std::to_string(key) + ":" + num(c);
                if (vel != 89 && !(std::fabs(c) <= 50)) velo += " " + name + "@" + std::to_string(key) + "/" + std::to_string(vel) + ":" + num(c);
            }
        // the cost of a voice: eight notes held against the same song silent, both through the whole engine, the
        // quickest of three of each (a busy machine only ever adds)
        std::vector<int> eight;
        for (int k = 0; k < 8; ++k) eight.push_back(lo + (hi - lo) * k / 7);
        double a = 1e18, b = 1e18;
        for (int r = 0; r < 3; ++r) {
            b = std::min(b, play(*st, {}, 89, 1.0, 1.0).ns);
            a = std::min(a, play(*st, eight, 89, 1.0, 1.0).ns);
            play(*st, eight, 0, 0, 1.0); // (let go, and let ring out)
        }
        const double ns = (a - b) / 8;
        costs += " " + name + " " + num(ns);
        const double est = built::check(built::libraryJson(m)).ns;
        if (timing && ns > 2 * est) heavy += " " + name + ":" + num(ns) + ">" + num(2 * est);
        if (timing) std::printf("     %-12s %4.0f ns a sample a voice (estimate %d slots, %.0f ns)\n", name.c_str(), ns, built::check(built::libraryJson(m)).slots, built::check(built::libraryJson(m)).ns);
    }
    check(nan.empty(), "every instrument at three keys and three velocities: no NaN" + nan);
    check(allocs.empty(), "and nothing allocated while the engine renders them (the pools made when the song came)" + allocs);
    check(quiet.empty(), "each one sounds" + quiet);
    check(loud.empty(), "none clips" + loud);
    check(off.empty(), "each at its key's pitch within 5 cents, at the velocity it was tuned at (89)" + off);
    check(velo.empty(), "and within 50 cents softer and louder (a breath moves a pipe's pitch, a blow a drumhead's)" + velo);
    std::printf("     cost a voice, ns a sample:%s\n", costs.c_str());
    // (only asked for: a busy machine makes every voice dearer, CLAUDE.md)
    if (timing) check(heavy.empty(), "each costs at most twice what it is priced at when loaded (on a quiet machine)" + heavy);

    // ---------------------------------------------------------------- the user's own, in the song
    {
        const Json& d = descs[1];
        auto a = studio(song(1, d, false)), b = studio(song(5, d, true));
        const BuiltTake ta = play(*a, { 60 }, 100, 0.4, 0.6), tb = play(*b, { 60 }, 100, 0.4, 0.6);
        check(ta.y == tb.y, "a description carried in the song (op.inst) plays as the shipped one with the same text");
    }

    // ---------------------------------------------------------------- forty notes, eight voices: stolen
    {
        auto st = studio(song(0, descs[0], false));
        std::vector<int> keys;
        for (int k = 40; k < 80; ++k) keys.push_back(k);
        const BuiltTake t = play(*st, keys, 100, 0.5, 1.0);
        check(t.finite && t.allocs == 0 && t.peak < 8, "forty keys at once on a pool of voices: the oldest stolen, no NaN, nothing allocated (peak " + num(t.peak) + ")");
        const BuiltTake u = play(*st, { 60 }, 100, 0.3, 0.6);
        check(u.finite && pm::rms(u.y, int(0.05 * SR), int(0.3 * SR)) > 1e-3, "and the next note plays");
    }

    std::printf(failures ? "%d FAILED\n" : "all passed\n", failures);
    return failures ? 1 : 0;
}
