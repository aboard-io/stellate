// INSTRUMENTS FROM PARTS (docs/INSTRUMENT.md 12; src/stellate88/PartsMore.h): the four written with the "parts" words
// (ui/spl/instruments/slap-tube, bowed-plate, wind-harp, prepared-string), each
//   in tune: every key of its range within 5 cents of its note, heard as its description says to hear it
//   answering velocity: louder at every step at three keys, and brighter over them
//   bounded: every corner of its knobs, soft and loud, low, middle and high: finite, never past seven times its level
//     as built and never near the 64 the engine silences a voice at, no energy made; and with a knob thrown from end to end as it sounds
//   the same twice, to the bit; and playing at 44.1 and 96 kHz
//   build/s88parts [NAME]
#include "../src/stellate88/Instrument.h"
#include "portmeasure.h"
#include <cstdio>
#include <fstream>
#include <sstream>

using namespace s88::inst;

namespace {
int failures = 0;
void check(bool ok, const std::string& what) { std::printf("%s %s\n", ok ? "ok  " : "FAIL", what.c_str()); if (!ok) ++failures; }
std::string num(double v) { char b[32]; std::snprintf(b, sizeof b, "%.3g", v); return b; }
double hzOf(int k) { return 440 * std::pow(2.0, (k - 69) / 12.0); }

void dry(Voice& v) { for (size_t i = 0; i < v.I.parts.size(); ++i) if (v.I.parts[i].kind == "room") static_cast<Room*>(v.radiators[i].get())->mix = 0; }
struct Take { std::vector<double> y; bool finite = true; double peak = 0, made = 0; };
// one key, held for `on` seconds and let go: knobs as set (or as built), the room left out unless asked
Take note(Voice& v, int key, double vel, double on, double off, double sr, const std::vector<double>* knobs = nullptr, bool room = false, int throwKnob = -1) {
    v.reset();
    for (size_t c = 0; c < v.I.controls.size(); ++c) v.setControl(c, knobs ? (*knobs)[c] : v.I.controls[c].def);
    v.noteOn(hzOf(key), vel);
    if (!room) dry(v);
    Take t;
    const int a = int(on * sr), n = a + int(off * sr);
    const double E0 = v.net.energy(), S0 = v.net.source();
    double sc = 1e-30, ex = 0;
    for (int i = 0; i < n; ++i) {
        if (i == a) v.noteOff();
        if (throwKnob >= 0 && i % 2400 == 1200) v.setControl(size_t(throwKnob), (i / 2400) & 1 ? 1.0 : 0.0);
        const double y = v.tick();
        if (!std::isfinite(y)) { t.finite = false; break; }
        t.peak = std::max(t.peak, std::fabs(y));
        t.y.push_back(y);
        if ((i & 63) == 0) {
            const double E = v.net.energy(), S = v.net.source();
            sc = std::max({ sc, std::fabs(E), std::fabs(S - S0) });
            ex = std::max(ex, E - E0 - (S - S0));
        }
    }
    t.made = ex / sc;
    return t;
}
// where the power sits (Hz), over [a, a + n)
double centre(const std::vector<double>& y, int a, int n, double sr) {
    double p = 0, pf = 0;
    for (double f = 40; f < 12000; f *= 1.03) { const double m = pm::mag(y, a, n, f, sr), w = m * m * f; p += w; pf += w * std::log(f); }
    return std::exp(pf / std::max(p, 1e-300));
}
} // namespace

int main(int argc, char** argv) {
    constexpr double SR = 48000;
    std::string dir = "ui/spl/instruments/";
    if (!std::ifstream(dir + "slap-tube.json")) dir = "../" + dir;
    for (const std::string name : { "slap-tube", "bowed-plate", "wind-harp", "prepared-string" }) {
        if (argc > 1 && name != argv[1]) continue;
        std::ifstream f(dir + name + ".json");
        std::stringstream ss; ss << f.rdbuf();
        Instrument I;
        std::string err;
        const bool ok = Instrument::load(ss.str(), I, &err);
        check(ok, name + " loads" + (ok ? "" : ": " + err));
        if (!ok) continue;
        const std::string hears = s88::Json::parse(ss.str())["hears"].str("");
        Voice v(I, SR);
        bool held = true;
        for (int p : I.players) { const std::string& k = I.parts[size_t(p)].kind; if (k == "hammer" || k == "slap") held = false; }
        const int lo = I.rangeLo, hi = I.rangeHi, mid = (lo + hi) / 2;

        double worst = 0; int at = lo; std::string silent;
        for (int k = lo; k <= hi; ++k) {
            const Take t = note(v, k, 0.7, 0.6, 0, SR);
            const int a = int((held ? 0.25 : 0.03) * SR), n = int((held ? 0.33 : 0.5) * SR);
            const pm::Pitch p = hears == "fundamental" ? pm::partial(t.y, a, n, SR, hzOf(k)) : hears == "harmonics" ? pm::comb(t.y, a, n, SR, hzOf(k)) : pm::yin(t.y, int(0.25 * SR), SR, hzOf(k));
            if (!t.finite || p.ap > 0.25) { silent += " " + std::to_string(k); continue; }
            const double c = pm::cents(p.hz, hzOf(k));
            if (std::fabs(c) > std::fabs(worst)) { worst = c; at = k; }
        }
        check(hi - lo >= 45 && silent.empty() && std::fabs(worst) <= 5, name + ": keys " + std::to_string(lo) + " to " + std::to_string(hi) + " in tune, the worst " + num(worst) + " cents (key " + std::to_string(at) + ")" + (silent.empty() ? "" : "; no pitch at" + silent));

        const int keys[3] = { lo + 3, mid, hi - 3 };
        double soft = 0, loud = 0, level = 0;
        std::string flat, range;
        for (int k : keys) {
            double last = -1e9, first = 0;
            for (double vel : { 0.15, 0.4, 0.7, 1.0 }) {
                const Take t = note(v, k, vel, 0.6, 0, SR);
                const double db = pm::db(pm::rms(t.y, 0, int(0.6 * SR)));
                if (vel == 0.15) { first = db; soft += std::log(centre(t.y, 0, int(0.5 * SR), SR)); }
                if (vel == 1.0) { loud += std::log(centre(t.y, 0, int(0.5 * SR), SR)); level = std::max(level, t.peak); }
                if (db <= last) flat += " " + std::to_string(k) + "/" + num(vel);
                last = db;
            }
            range += " " + num(last - first);
            if (last - first < 6) flat += " " + std::to_string(k) + " only " + num(last - first) + " dB";
        }
        check(level < 3, name + ": its attack in the engine's range, the highest peak " + num(level) + " played as hard as it can be");
        const double brighter = std::exp((loud - soft) / 3);
        check(flat.empty(), name + ": louder at each velocity, by" + range + " dB from soft to loud" + flat);
        check(brighter > 1.02, name + ": and brighter, its power's middle " + num(brighter) + " times higher");

        const size_t nc = I.controls.size();
        std::string bad;
        double peak = 0, made = 0;
        for (size_t c = 0; c < (size_t(1) << nc); ++c) {
            std::vector<double> kn(nc);
            for (size_t i = 0; i < nc; ++i) kn[i] = (c >> i) & 1 ? 1 : 0;
            for (int k : keys)
                for (double vel : { 0.05, 1.0 }) {
                    const Take t = note(v, k, vel, 0.25, 0.08, SR, &kn, true);
                    peak = std::max(peak, t.peak); made = std::max(made, t.made);
                    if (!t.finite || t.peak > 7 * level || t.peak > 32 || t.made > 1e-6) bad += " " + std::to_string(c) + "@" + std::to_string(k);
                }
        }
        check(bad.empty(), name + ": bounded at every corner of its knobs, the highest peak " + num(peak / level) + " of its own, energy made " + num(made) + bad);
        bad.clear();
        for (size_t i = 0; i < nc; ++i) {
            const Take t = note(v, mid, 1, 0.5, 0.1, SR, nullptr, true, int(i));
            if (!t.finite || t.peak > 10 * level) bad += " " + I.controls[i].name;
        }
        check(bad.empty(), name + ": and with each knob thrown end to end as it sounds" + bad);

        const Take a = note(v, mid, 0.8, 0.4, 0.2, SR, nullptr, true);
        note(v, lo, 1, 0.1, 0, SR, nullptr, true); // (another note between: nothing of it is left)
        Voice w(I, SR);
        const Take b = note(v, mid, 0.8, 0.4, 0.2, SR, nullptr, true), c = note(w, mid, 0.8, 0.4, 0.2, SR, nullptr, true);
        check(a.y == b.y && a.y == c.y, name + ": the same twice, and in a new voice");

        std::string rates;
        for (double sr : { 44100.0, 96000.0 }) {
            Voice u(I, sr);
            const Take t = note(u, mid, 0.7, 0.4, 0.1, sr);
            if (!t.finite || t.peak > 10 * level || pm::rms(t.y, 0, int(0.4 * sr)) < 1e-3) rates += " " + num(sr);
        }
        check(rates.empty(), name + ": plays at 44.1 and 96 kHz" + rates);
    }
    std::printf(failures ? "%d FAILED\n" : "all passed\n", failures);
    return failures ? 1 : 0;
}
