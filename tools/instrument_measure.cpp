// WHAT AN INSTRUMENT DOES (docs/INSTRUMENT.md 12.5): a description played soft, middling and loud at several keys as the
// engine plays it, and for each note: its pitch against the key, its level, the time it takes to speak (to 6 dB under its
// loudest), the centre of its spectrum just after that and half a second later, how fast its fundamental and its top fall
// (seconds to lose 60 dB, "-" while something holds the note), and how much of its first 40 ms lies between its partials
// (the attack's noise, dB under the whole).
//   build/s88instrumentmeasure FILE.json [KEY ...] [--partials] [--room]      (--room: with the room it stands in, if it has one)
#include "../src/stellate88/Instrument.h"
#include "../tests/portmeasure.h"
#include <fstream>
#include <sstream>
using namespace s88::inst;

namespace {
constexpr double SR = 48000;
// the spectrum in a window: its centre (Hz) up to 12 kHz, from a DFT each 25 Hz
double centre(const std::vector<double>& y, int a, int n) {
    double s = 0, w = 0;
    for (double f = 50; f < 12000; f += 25) { const double m = pm::mag(y, a, n, f, SR); s += m * m * f; w += m * m; }
    return w > 0 ? s / w : 0;
}
// the energy above f, dB under the whole, in a window
double t60(const std::vector<double>& y, double f0, double f1, int from, int to) {
    std::vector<double> e;
    const int win = 4096, hop = 1024;
    for (int a = from; a + win <= to; a += hop) {
        double s = 0;
        for (double f = f0; f <= f1; f += std::max(12.0, (f1 - f0) / 60)) s += pm::sq2(pm::mag(y, a, win, f, SR));
        e.push_back(10 * std::log10(s + 1e-30));
    }
    size_t n = 1;
    while (n < e.size() && e[n] > e[0] - 40) ++n;
    if (n < 4) return 0;
    const double sl = pm::slope(e, 0, int(n)) * SR / hop;
    return sl < -0.5 ? -60 / sl : 99;
}
}

int main(int argc, char** argv) {
    if (argc < 2) { std::fprintf(stderr, "s88instrumentmeasure FILE.json [KEY ...] [--partials]\n"); return 2; }
    std::ifstream f(argv[1]); std::stringstream ss; ss << f.rdbuf();
    Instrument I; std::string err;
    if (!Instrument::load(ss.str(), I, &err)) { std::fprintf(stderr, "%s: %s\n", argv[1], err.c_str()); return 1; }
    const std::string hears = s88::Json::parse(ss.str())["hears"].str("");
    const bool byPartial = hears == "fundamental", byComb = hears == "harmonics";
    std::vector<int> keys;
    bool parts = false, dry = true;
    for (int i = 2; i < argc; ++i) if (std::string(argv[i]) == "--partials") parts = true; else if (std::string(argv[i]) == "--room") dry = false; else keys.push_back(std::atoi(argv[i]));
    if (keys.empty()) { const int lo = I.rangeHi == 127 ? 36 : I.rangeLo, hi = I.rangeHi == 127 ? 84 : I.rangeHi; for (int k = 0; k < 4; ++k) keys.push_back(lo + (hi - lo) * k / 3); }
    std::printf("%s\n key  vel  cents   level  speaks  centre  0.5 s on  t60 low  t60 top  noise\n", I.name.c_str());
    for (int key : keys) for (double vel : { 0.2, 0.7, 1.0 }) {
        Voice v(I, SR);
        const double hz = 440 * std::pow(2.0, (key - 69) / 12.0);
        v.reset(); v.noteOn(hz, vel);
        for (size_t i = 0; dry && i < I.parts.size(); ++i) if (I.parts[i].kind == "room") static_cast<Room*>(v.radiators[i].get())->mix = 0;
        bool held = false;
        for (int p : I.players) { const std::string& k = I.parts[size_t(p)].kind; held = held || !(k == "hammer" || k == "mallet" || k == "plectrum" || k == "slap"); }
        const int on = int(1.5 * SR), all = int(4.0 * SR);
        std::vector<double> y;
        for (int i = 0; i < all; ++i) { if (i == on && held) v.noteOff(); y.push_back(v.tick()); }
        pm::Pitch p = pm::yin(y, int(0.25 * SR), SR, hz);
        if (p.ap > 0.2) { const pm::Pitch q = pm::yin(y, int(0.1 * SR), SR, hz); if (q.ap < p.ap) p = q; }
        if (byComb) p = held ? pm::comb(y, int(0.25 * SR), int(0.33 * SR), SR, hz) : pm::comb(y, int(0.03 * SR), int(0.5 * SR), SR, hz);
        if (byPartial) p = held ? pm::partial(y, int(0.25 * SR), int(0.33 * SR), SR, hz) : pm::partial(y, int(0.03 * SR), int(0.5 * SR), SR, hz);
        const std::vector<double> e = pm::envelope(y, 480, 120);
        double top = -300; size_t at = 0;
        for (size_t i = 0; i < e.size() && i < size_t(on / 120); ++i) top = std::max(top, e[i]);
        while (at < e.size() && e[at] < top - 6) ++at;
        const int a = int(at) * 120;
        // between the partials: the first 40 ms at the partials' halves against the partials themselves
        double pa = 0, no = 0;
        for (int k = 1; k * hz < 9000 && k < 40; ++k) { pa += pm::sq2(pm::mag(y, 0, 2880, k * hz, SR)); no += pm::sq2(pm::mag(y, 0, 2880, (k + 0.5) * hz, SR)); }
        const int from = held ? on + 2400 : a + 1200;
        std::printf(" %3d  %.1f  %+5.1f  %6.1f  %4.0f ms  %5.0f   %5.0f     %5.2f    %5.2f   %5.1f   ap %.2f\n", key, vel, pm::cents(p.hz, hz), pm::db(pm::rms(y, int(0.05 * SR), int(0.6 * SR))), 1000.0 * a / SR,
                    centre(y, a, 4096), centre(y, a + 24000, 4096), t60(y, hz * 0.8, hz * 1.2, from, all), t60(y, std::max(2000.0, 4 * hz), std::max(5000.0, 9 * hz), from, all), 10 * std::log10((no + 1e-30) / (pa + no + 1e-30)), p.ap);
        // the strongest eight partials just after it speaks and a third of a second on, as multiples of the key (dB)
        if (parts) for (int w : { a, a + 16000 }) {
            std::printf("        %s", w == a ? "at first" : "later   ");
            for (const auto& q : pm::peaks(y, w, 8192, SR, hz * 0.4, std::min(9000.0, hz * 16), 5, 8)) std::printf("  %5.2f:%-4.0f", q.first / hz, q.second);
            std::printf("\n");
        }
    }
    return 0;
}
