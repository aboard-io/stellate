// THE INSTRUMENT GRAPH (docs/INSTRUMENT.md 10): every description in instruments/ (made from its SPL script by
// tools/instrument_build.mjs) loaded, assembled into a voice by src/stellate88/Instrument.h and played: eight notes,
// the energy books kept over the whole phrase, the pitch of each note, what a sample costs. Then descriptions that
// must be refused. Fails on a description that does not load, NaN, runaway or energy made.
//   build/instrumenttest [DIR]       (DIR: instruments/, from the source tree)
#include "../src/stellate88/Instrument.h"
#include "portmeasure.h"
#include <chrono>
#include <dirent.h>
#include <fstream>
#include <sstream>

using namespace s88::inst;

namespace {
std::string slurp(const std::string& p) { std::ifstream f(p); std::stringstream s; s << f.rdbuf(); return s.str(); }
double nowNs() { return double(std::chrono::duration_cast<std::chrono::nanoseconds>(std::chrono::steady_clock::now().time_since_epoch()).count()); }
}

int main(int argc, char** argv) {
    const std::string dir = argc > 1 ? argv[1] : "instruments";
    std::vector<std::string> files;
    if (DIR* d = opendir(dir.c_str())) {
        while (dirent* e = readdir(d)) { std::string n = e->d_name; if (n.size() > 5 && n.substr(n.size() - 5) == ".json") files.push_back(n); }
        closedir(d);
    }
    std::sort(files.begin(), files.end());
    bool fail = files.empty();
    if (files.empty()) std::printf("no descriptions in %s\n", dir.c_str());
    const double SR = 48000;
    std::printf("THE INSTRUMENT GRAPH: every description in %s, assembled and played (8 notes, C3 up a scale)\n\n", dir.c_str());
    std::printf("%-20s %-28s %-6s %-6s %-40s %-9s %s\n", "file", "instrument", "parts", "joins", "cents of each note (- no pitch: struck early)", "ns/smp", "energy made");
    const double scale[8] = { 0, 2, 4, 7, 9, 12, 14, 16 };
    for (const std::string& f : files) {
        Instrument I;
        std::string err;
        if (!Instrument::load(slurp(dir + "/" + f), I, &err)) { std::printf("%-20s FAIL: %s\n", f.c_str(), err.c_str()); fail = true; continue; }
        Voice v(I, SR);
        for (auto& c : I.controls) v.control(c.name, 0.5);
        std::string cs;
        double worst = 0, ns = 0;
        long samples = 0;
        bool finite = true;
        for (int k = 0; k < 8; ++k) {
            const double hz = 130.81 * std::pow(2.0, scale[k] / 12);
            const int on = int(0.5 * SR), tail = int(0.15 * SR);
            std::vector<double> y((size_t)(on + tail));
            v.noteOn(hz, 0.7);
            double E0 = v.net.energy(), S0 = v.net.source(), sc = 1e-30, ex = 0;
            const double t0 = nowNs();
            for (int n = 0; n < on + tail; ++n) {
                if (n == on) v.noteOff();
                y[size_t(n)] = v.tick();
                if (!std::isfinite(y[size_t(n)]) || std::fabs(y[size_t(n)]) > 1e6) { finite = false; break; }
                if ((n & 15) == 0) {
                    const double E = v.net.energy(), S = v.net.source();
                    sc = std::max({ sc, std::fabs(E), std::fabs(S - S0) });
                    ex = std::max(ex, E - E0 - (S - S0));
                }
            }
            worst = std::max(worst, ex / sc);
            ns += nowNs() - t0; samples += on + tail;
            const pm::Pitch p = pm::yin(y, int(0.25 * SR), SR, hz);
            char t[16];
            if (p.ap < 0.2) std::snprintf(t, sizeof t, "%+.0f ", pm::cents(p.hz, hz)); else std::snprintf(t, sizeof t, "- ");
            cs += t;
        }
        const bool bad = !finite || worst > 1e-6;
        if (bad) fail = true;
        std::printf("%-20s %-28s %-6zu %-6zu %-40s %-9.0f %.0e%s\n", f.c_str(), I.name.c_str(), I.parts.size(), I.joins.size(), cs.c_str(), ns / samples, worst,
                    !finite ? "  FAIL: NaN or runaway" : worst > 1e-6 ? "  FAIL" : "");
    }
    std::printf("\n(energy made: the parts' and exciters' energy over the start's plus the players' work, relative to the\n"
                "largest seen, each note's books from its start; 1e-6 allowed for the stiff tangent held all note. The vowel\n"
                "lanes, the moving holes and the kettle all run inside these books.)\n");

    // descriptions that must be refused, each for its reason
    std::printf("\nDescriptions refused:\n");
    const char* badOnes[][2] = {
        { "{\"instrument\":\"X\",\"parts\":[{\"id\":\"a\",\"kind\":\"kazoo\"}]}", "no kind" },
        { "{\"instrument\":\"X\",\"parts\":[{\"id\":\"h\",\"kind\":\"hammer\",\"set\":{\"weight\":500}},{\"id\":\"s\",\"kind\":\"string.modes\"}],\"joins\":[{\"excite\":\"h\",\"on\":\"s\"}],\"play\":{\"exciters\":[\"h\"]}}", "outside" },
        { "{\"instrument\":\"X\",\"parts\":[{\"id\":\"h\",\"kind\":\"hammer\",\"fit\":[\"colour\"]},{\"id\":\"s\",\"kind\":\"string.modes\"}],\"joins\":[{\"excite\":\"h\",\"on\":\"s\"}],\"play\":{\"exciters\":[\"h\"]}}", "no parameter" },
        { "{\"instrument\":\"X\",\"parts\":[{\"id\":\"h\",\"kind\":\"hammer\"},{\"id\":\"s\",\"kind\":\"string.modes\"}],\"joins\":[{\"excite\":\"h\",\"on\":\"s.3\"}],\"play\":{\"exciters\":[\"h\"]}}", "no such port" },
        { "{\"instrument\":\"X\",\"parts\":[{\"id\":\"h\",\"kind\":\"hammer\"},{\"id\":\"a\",\"kind\":\"tube\"},{\"id\":\"b\",\"kind\":\"tube\"}],\"joins\":[{\"excite\":\"h\",\"between\":[\"a\",\"b\"]}],\"play\":{\"exciters\":[\"h\"]}}", "two sides" },
        { "{\"instrument\":\"X\",\"parts\":[{\"id\":\"h\",\"kind\":\"hammer\"},{\"id\":\"s\",\"kind\":\"string.modes\"}],\"joins\":[{\"excite\":\"h\",\"on\":\"s\"}],\"play\":{\"exciters\":[]}}", "no exciters" },
        { "{\"instrument\":\"X\",\"parts\":[{\"id\":\"r\",\"kind\":\"reed\"},{\"id\":\"t\",\"kind\":\"tube\"}],\"joins\":[{\"excite\":\"r\",\"on\":\"t\"}],\"play\":{\"exciters\":[\"r\"]},\"lanes\":[{\"name\":\"V\",\"part\":\"t\",\"points\":[[0,\"AA\"]]}]}", "moves a tract" },
        { "{\"instrument\":\"X\",\"parts\":[{\"id\":\"b\",\"kind\":\"bow\"},{\"id\":\"p\",\"kind\":\"pipe\"}],\"joins\":[{\"excite\":\"b\",\"on\":\"p\"}],\"play\":{\"exciters\":[\"b\"]}}", "air has none" },
        { "{\"instrument\":\"X\",\"parts\":[{\"id\":\"s\",\"kind\":\"slap\"},{\"id\":\"p\",\"kind\":\"plate.free\"}],\"joins\":[{\"excite\":\"s\",\"on\":\"p\"}],\"play\":{\"exciters\":[\"s\"]}}", "strike it with a mallet" },
        { "{\"instrument\":\"X\",\"parts\":[{\"id\":\"w\",\"kind\":\"wind\"},{\"id\":\"b\",\"kind\":\"bar\"}],\"joins\":[{\"excite\":\"w\",\"on\":\"b\"}],\"play\":{\"exciters\":[\"w\"]}}", "behind a string" },
        { "{\"instrument\":\"X\",\"parts\":[{\"id\":\"h\",\"kind\":\"hammer\"},{\"id\":\"s\",\"kind\":\"string.prepared\"}],\"joins\":[{\"excite\":\"h\",\"on\":\"s.2\"}],\"play\":{\"exciters\":[\"h\"]}}", "what is wedged there" },
        { "{\"instrument\":\"X\",\"parts\":[{\"id\":\"h\",\"kind\":\"hammer\"},{\"id\":\"r\",\"kind\":\"rattle\"},{\"id\":\"b\",\"kind\":\"bolt\"},{\"id\":\"s\",\"kind\":\"string.prepared\"}],\"joins\":[{\"excite\":\"h\",\"on\":\"s\"},{\"excite\":\"r\",\"on\":\"s.2\"},{\"tie\":[\"s.2\",\"b\"],\"area\":1}],\"play\":{\"exciters\":[\"h\"]}}", "a port holds one" },
    };
    for (auto& b : badOnes) {
        Instrument I;
        std::string err;
        const bool ok = Instrument::load(b[0], I, &err);
        const bool right = !ok && err.find(b[1]) != std::string::npos;
        std::printf("  %-14s %s%s\n", b[1], ok ? "LOADED" : err.c_str(), right ? "" : "  FAIL");
        if (!right) fail = true;
    }
    std::printf("\n%s\n", fail ? "FAIL (above)" : "ok: every description loads and plays, no NaN, no runaway, no energy made");
    return fail ? 1 : 0;
}
