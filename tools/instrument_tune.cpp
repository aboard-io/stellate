// THE TUNING PASS (docs/INSTRUMENT.md 11.3): a description played key by key, offline, and what each key sounds against
// the note asked kept in it as its table ("keys": cents and dB from a key up), so the engine asks each note that much
// lower and plays it that much softer. Then played again with the table, every key checked; the worst error printed.
//   build/s88instrumenttune --params                 every part's values, by kind (what a script may set and move)
//   build/s88instrumenttune FILE.json LO HI [--write] measure keys LO..HI (MIDI), print; --write keeps the table in FILE
//   build/s88instrumenttune FILE.json --check        the table as it stands: each key's error, the worst, ns a sample
//   build/s88instrumenttune FILE.json --slots        the engine's estimate of a voice's slots (Instrument.h estimateNs)
// A key that does not speak (no pitch found), or speaks more than half an octave off, is outside the range: the range
// kept is the longest run of keys that do.
#include "../src/stellate88/Instrument.h"
#include "../tests/portmeasure.h"
#include <chrono>
#include <fstream>
#include <sstream>

using namespace s88::inst;
using s88::Json;

namespace {
std::string slurp(const std::string& p) { std::ifstream f(p); std::stringstream s; s << f.rdbuf(); return s.str(); }
double nowNs() { return double(std::chrono::duration_cast<std::chrono::nanoseconds>(std::chrono::steady_clock::now().time_since_epoch()).count()); }
constexpr double SR = 48000, TARGET_DB = -20; // (the level every key is tuned to, rms over its first 0.6 s)
double hzOf(double k) { return 440 * std::pow(2.0, (k - 69) / 12); }

// "headroom" in the description: how high a note's peak may stand at the velocity it is tuned at. A slap is all attack:
// evened by what rings after it, its first moment would be ten times too loud
double headroom = 0;
struct Key { double cents = 0, db = -200, ap = 1; bool ok = false; };
// a struck or plucked note's fundamental may be weak where it was struck, and the tracker catch its octave: the note is
// there. A blown or bowed one sounding its octave has overblown, and that key does not speak
bool foldOctave = true;
// "hears": "fundamental" in the description: a note whose partials are not harmonics (a prepared string, a slapped pipe
// that is gone in a moment, a bowed plate with its own tones about it) is tuned by its lowest partial, not by its period
bool byPartial = false;
// "hears": "harmonics": by its first six harmonics together (a string left alone beside others with things wedged in them)
bool byComb = false;
// one key played (0.6 s held at velocity 0.7, a pooled voice reset first as the engine does), its pitch and level
Key play(Voice& v, int key, double* ns, bool raw, double vel = 0.7, double nudge = 1) {
    v.reset();
    for (size_t c = 0; c < v.I.controls.size(); ++c) v.setControl(c, v.I.controls[c].def);
    const double hz = hzOf(key) * nudge;
    const int on = int(0.6 * SR);
    std::vector<double> y(static_cast<size_t>(on));
    if (raw) { // (as measured for the table: no correction of its own)
        v.noteOn(hz * std::pow(2.0, v.I.centsAt(key) / 1200), vel);
        v.keyGain = 1;
    } else v.noteOn(hz, vel);
    // the instrument is tuned, not the room it stands in: a room's own tones ring on after a short note and pull its reading
    for (size_t i = 0; i < v.I.parts.size(); ++i) if (v.I.parts[i].kind == "room") static_cast<Room*>(v.radiators[i].get())->mix = 0;
    const double t0 = nowNs();
    bool finite = true;
    for (int n = 0; n < on; ++n) { y[size_t(n)] = v.tick(); if (!std::isfinite(y[size_t(n)]) || std::fabs(y[size_t(n)]) > 1e3) { finite = false; break; } }
    if (ns) *ns += nowNs() - t0;
    v.noteOff();
    Key k;
    if (!finite) return k;
    // the pitch over 0.25 .. 0.35 s (after the attack); a struck note fades, so earlier if it must
    pm::Pitch p = pm::yin(y, int(0.25 * SR), SR, hz);
    if (p.ap > 0.2) { const pm::Pitch q = pm::yin(y, int(0.1 * SR), SR, hz); if (q.ap < p.ap) p = q; }
    if (byPartial) p = foldOctave ? pm::partial(y, int(0.03 * SR), int(0.5 * SR), SR, hz) : pm::partial(y, int(0.25 * SR), int(0.33 * SR), SR, hz);
    if (byComb) p = pm::comb(y, int(0.03 * SR), int(0.5 * SR), SR, hz);
    k.ap = p.ap;
    k.cents = pm::cents(p.hz, hz);
    if (foldOctave && std::fabs(k.cents - 1200) < 100) k.cents -= 1200;
    else if (foldOctave && std::fabs(k.cents + 1200) < 100) k.cents += 1200;
    k.db = pm::db(pm::rms(y, int(0.05 * SR), on));
    if (headroom > 0) { double top = 0; for (double u : y) top = std::max(top, std::fabs(u)); k.db = std::max(k.db, pm::db(top / headroom) + TARGET_DB); }
    k.ok = p.ap < 0.25 && std::fabs(k.cents) < 600;
    return k;
}
std::string num(double v, int d) { char b[32]; std::snprintf(b, sizeof b, "%.*f", d, v); return b; }
} // namespace

int main(int argc, char** argv) {
    if (argc > 1 && std::string(argv[1]) == "--params") {
        const char* parts[] = { "string.modes", "string.wave", "string.bridged", "string.tangent", "string.pickup", "bar", "tube", "slide", "bore", "duct", "tract", "drum", "plate", "board", "plate.free", "pipe", "string.prepared", "bolt" };
        const char* exs[] = { "hammer", "mallet", "reed", "lips", "fold", "folds", "bow", "jet", "jet.flute", "plectrum", "tangent", "glottis", "slap", "wind", "rattle" };
        Param ps[32];
        for (const char* k : parts) { auto p = makePart(k); p->prepare(SR); const int n = p->params(ps); std::printf("%-15s", k); for (int i = 0; i < n; ++i) std::printf(" %s=%g[%g..%g]", ps[i].name, *ps[i].v, ps[i].lo, ps[i].hi); std::printf("\n"); }
        for (const char* k : exs) { auto p = makeExciter(k); const int n = p->params(ps); std::printf("%-15s", k); for (int i = 0; i < n; ++i) std::printf(" %s=%g[%g..%g]", ps[i].name, *ps[i].v, ps[i].lo, ps[i].hi); std::printf("\n"); }
        return 0;
    }
    if (argc < 3) { std::fprintf(stderr, "s88instrumenttune --params | FILE.json LO HI [--write] | FILE.json --check\n"); return 2; }
    const std::string file = argv[1], text = slurp(file);
    Json doc = Json::parse(text);
    Instrument I;
    std::string err;
    if (!Instrument::load(text, I, &err)) { std::fprintf(stderr, "%s: %s\n", file.c_str(), err.c_str()); return 1; }
    for (int p : I.players) { const std::string& k = I.parts[size_t(p)].kind; if (k != "hammer" && k != "mallet" && k != "plectrum" && k != "tangent" && k != "slap") foldOctave = false; }
    byPartial = doc["hears"].str("") == "fundamental";
    headroom = doc["headroom"].num(0);
    byComb = doc["hears"].str("") == "harmonics";
    if (std::string(argv[2]) == "--slots") { std::printf("%d\n", int(std::ceil(estimateNs(I) / 10))); return 0; }
    const bool check = std::string(argv[2]) == "--check";
    const bool write = argc > 4 && std::string(argv[4]) == "--write";
    int lo = check ? I.rangeLo : std::atoi(argv[2]), hi = check ? I.rangeHi : std::atoi(argv[3]);
    if (check && I.rangeHi == 127) { lo = 36; hi = 84; }
    Voice v(I, SR);
    double ns = 0;
    long samples = 0;
    if (!check) {
        // the table found by passes: each key played through the table as it stands, what it sounds against the note
        // added to its entry (a blown pipe's error moves with the pitch it is asked, so once is not enough)
        const int n = hi - lo + 1;
        I.keysLo = lo;
        I.cents.assign(size_t(n), 0.0);
        I.db.assign(size_t(n), 0.0);
        std::vector<Key> keys(static_cast<size_t>(n));
        for (int pass = 0; pass < 4; ++pass) {
            int ok = 0;
            for (int k = lo; k <= hi; ++k) { keys[size_t(k - lo)] = play(v, k, &ns, false); samples += long(0.6 * SR); }
            for (const Key& k : keys) ok += k.ok;
            double worst = 0;
            for (int i = 0; i < n; ++i) {
                const Key& k = keys[size_t(i)];
                if (!k.ok) continue;
                worst = std::max(worst, std::fabs(k.cents));
                I.cents[size_t(i)] += k.cents;
                // (each key to the level all are played at, -20 dB rms: within 18 dB of what it makes, a key evened, not made up)
                I.db[size_t(i)] = std::max(-18.0, std::min(18.0, I.db[size_t(i)] + k.db - TARGET_DB));
            }
            std::printf("  pass %d: %d of %d keys speak, worst %.1f cents\n", pass + 1, ok, n, worst);
            if (worst < 0.5) break;
        }
        // a key that speaks only just (a touch harder, or a hair sharper, and it jumps to another note: a jet between
        // registers) does not count as speaking: the engine's note is never quite the one measured here
        for (int k = lo; k <= hi; ++k) {
            Key& a = keys[size_t(k - lo)];
            if (!a.ok) continue;
            const Key b = play(v, k, &ns, false, 0.703, 1.0002), c = play(v, k, &ns, false, 0.697, 0.9998);
            samples += long(1.2 * SR);
            if (!b.ok || !c.ok || std::fabs(b.cents - a.cents) > 4 || std::fabs(c.cents - a.cents) > 4) {
                std::printf("  key %d speaks only just: %+.1f c, a hair harder and sharper %+.1f c, softer and flatter %+.1f c\n", k, a.cents, b.cents, c.cents);
                a.ok = false;
            }
        }
        // the longest run of keys that speak, their entries a little past it on either side
        int bestA = 0, bestN = 0;
        for (int a = 0; a < n;) {
            if (!keys[size_t(a)].ok) { ++a; continue; }
            int b = a;
            while (b < n && keys[size_t(b)].ok) ++b;
            if (b - a > bestN) { bestN = b - a; bestA = a; }
            a = b;
        }
        if (bestN == 0) { std::printf("%s: no key speaks between %d and %d\n", file.c_str(), lo, hi); return 1; }
        Json cents = Json::array(), dbs = Json::array();
        std::printf("%s (%s): keys %d..%d speak\n", file.c_str(), I.name.c_str(), lo + bestA, lo + bestA + bestN - 1);
        for (int i = 0; i < n; ++i) {
            const Key& k = keys[size_t(i)];
            std::printf("  key %3d  %s  table %+7.1f c %+6.1f dB   then %+6.1f c  ap %.2f\n", lo + i, k.ok ? "  " : "--", I.cents[size_t(i)], I.db[size_t(i)], k.cents, k.ap);
        }
        for (int i = bestA; i < bestA + bestN; ++i) { cents.push(Json(std::round(I.cents[size_t(i)] * 10) / 10)); dbs.push(Json(std::round(I.db[size_t(i)] * 10) / 10)); }
        if (write) {
            Json K = Json::object();
            K.set("lo", Json(double(lo + bestA)));
            K.set("cents", cents);
            K.set("db", dbs);
            doc.set("keys", K);
            Json r = Json::array(); r.push(Json(double(lo + bestA))); r.push(Json(double(lo + bestA + bestN - 1)));
            doc.set("range", r);
            std::ofstream(file) << doc.dump() << "\n";
            std::printf("kept in %s\n", file.c_str());
        }
        return 0;
    }
    // the check: every key of its range through the table
    double worst = 0, lvLo = 1e9, lvHi = -1e9;
    int at = -1, silent = 0;
    std::string row;
    for (int k = lo; k <= hi; ++k) {
        const Key r = play(v, k, &ns, false);
        samples += long(0.6 * SR);
        if (!r.ok) { ++silent; row += " " + std::to_string(k) + ":--"; continue; }
        if (std::fabs(r.cents) > std::fabs(worst)) { worst = r.cents; at = k; }
        lvLo = std::min(lvLo, r.db); lvHi = std::max(lvHi, r.db);
        row += " " + std::to_string(k) + ":" + num(r.cents, 1);
    }
    std::printf("%s (%s): keys %d..%d, worst %+.1f cents (key %d), %d silent, level %.1f..%.1f dB, %.0f ns a sample (estimate %.0f, %d slots)\n%s\n", file.c_str(), I.name.c_str(), lo, hi, worst, at, silent, lvLo, lvHi,
                ns / double(samples), estimateNs(I), int(std::ceil(estimateNs(I) / 10)), row.c_str());
    return std::fabs(worst) <= 5 && silent == 0 ? 0 : 1;
}
