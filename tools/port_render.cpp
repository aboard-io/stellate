// THE JOIN's renderer (docs/INSTRUMENT.md 10): plays an instrument description, or any exciter on any resonator, to a
// 48 kHz 16-bit mono WAV, peak at -1 dBFS (the parts' levels are physical, not audio). Nothing here is used by the
// engine.
//
//   build/s88portrender OUT.wav instruments/unison.json [options]
//   build/s88portrender OUT.wav reed:bore [options]          (an exciter on a resonator, Instrument.h's kinds)
//   build/s88portrender --join OUT.wav A.wav B.wav ...       (one file of several, 0.75 s apart)
//
//   --notes "48 50 52"   MIDI notes, one after another (default the C major scale from C3, 8 notes)
//   --chord              the notes all at once, a voice each
//   --hold S             seconds each note is held (default 0.6)
//   --gap S              seconds after its release before the next (default 0.25)
//   --vel V              velocity 0..1 (default 0.7)
//   --control NAME=V     a description's control, 0..1 (repeatable)
#include "../src/stellate88/Instrument.h"
#include "../tests/portmeasure.h"
#include <cstring>
#include <fstream>
#include <sstream>

using namespace s88::inst;

namespace {
std::string slurp(const std::string& p) { std::ifstream f(p); std::stringstream s; s << f.rdbuf(); return s.str(); }

bool readWav(const std::string& p, std::vector<float>& x) {
    FILE* f = std::fopen(p.c_str(), "rb");
    if (!f) return false;
    char h[44];
    if (std::fread(h, 1, 44, f) != 44 || std::memcmp(h, "RIFF", 4) || std::memcmp(h + 36, "data", 4)) { std::fclose(f); return false; }
    int16_t s;
    while (std::fread(&s, 2, 1, f) == 1) x.push_back(float(s) / 32767.f);
    std::fclose(f);
    return true;
}

// an exciter on a resonator, as a description
std::string pairing(const std::string& ex, const std::string& res) {
    const bool struck = ex == "hammer" || ex == "mallet" || ex == "plectrum" || ex == "tangent";
    return "{\"instrument\":\"" + ex + " on " + res + "\",\"parts\":[{\"id\":\"x\",\"kind\":\"" + ex + "\"},{\"id\":\"r\",\"kind\":\"" + res +
           "\"" + (res == "tract" || res == "board" ? ",\"tune\":0" : "") + "}],\"joins\":[{\"excite\":\"x\",\"on\":\"r\"}],\"play\":{\"exciters\":[\"x\"],\"dampers\":[" +
           (struck ? "\"r\"" : "") + "],\"soft\":" + (struck ? "0.3" : "0.6") + ",\"loud\":" + (struck ? "1" : "0.9") + ",\"release\":0.05}}";
}
}

int main(int argc, char** argv) {
    if (argc >= 3 && std::string(argv[1]) == "--join") {
        std::vector<float> all;
        for (int i = 3; i < argc; ++i) {
            std::vector<float> x;
            if (!readWav(argv[i], x)) { std::fprintf(stderr, "cannot read %s\n", argv[i]); return 1; }
            all.insert(all.end(), x.begin(), x.end());
            all.insert(all.end(), size_t(0.75 * 48000), 0.f);
        }
        return pm::writeWav(argv[2], all, 48000) ? 0 : 1;
    }
    if (argc < 3) { std::fprintf(stderr, "usage: s88portrender OUT.wav DESCRIPTION.json|EXCITER:RESONATOR [--notes \"48 50\"] [--chord] [--hold s] [--gap s] [--vel v] [--control NAME=v]\n       s88portrender --join OUT.wav A.wav B.wav ...\n"); return 2; }
    const std::string out = argv[1], spec = argv[2];
    std::vector<int> notes = { 48, 50, 52, 53, 55, 57, 59, 60 };
    double hold = 0.6, gap = 0.25, vel = 0.7;
    bool chord = false;
    std::vector<std::pair<std::string, double>> controls;
    for (int i = 3; i < argc; ++i) {
        const std::string a = argv[i];
        if (a == "--chord") chord = true;
        else if (i + 1 < argc && a == "--notes") { notes.clear(); std::istringstream s(argv[++i]); int n; while (s >> n) notes.push_back(n); }
        else if (i + 1 < argc && a == "--hold") hold = std::atof(argv[++i]);
        else if (i + 1 < argc && a == "--gap") gap = std::atof(argv[++i]);
        else if (i + 1 < argc && a == "--vel") vel = std::atof(argv[++i]);
        else if (i + 1 < argc && a == "--control") { const std::string c = argv[++i]; const size_t e = c.find('='); if (e != std::string::npos) controls.push_back({ c.substr(0, e), std::atof(c.c_str() + e + 1) }); }
        else { std::fprintf(stderr, "what is %s?\n", a.c_str()); return 2; }
    }
    std::string text;
    const size_t colon = spec.find(':');
    if (spec.size() > 5 && spec.substr(spec.size() - 5) == ".json") text = slurp(spec);
    else if (colon != std::string::npos) text = pairing(spec.substr(0, colon), spec.substr(colon + 1));
    else { std::fprintf(stderr, "%s: a .json description or exciter:resonator\n", spec.c_str()); return 2; }
    Instrument I;
    std::string err;
    if (!Instrument::load(text, I, &err)) { std::fprintf(stderr, "%s: %s\n", spec.c_str(), err.c_str()); return 1; }
    const double SR = 48000;
    auto hzOf = [](int n) { return 440.0 * std::pow(2.0, (n - 69) / 12.0); };
    std::vector<double> y;
    if (chord) {
        std::vector<std::unique_ptr<Voice>> vs;
        for (int n : notes) {
            vs.push_back(std::make_unique<Voice>(I, SR));
            for (auto& c : controls) vs.back()->control(c.first, c.second);
            vs.back()->noteOn(hzOf(n), vel);
        }
        const long on = long(hold * SR), all = on + long(gap * SR);
        for (long k = 0; k < all; ++k) {
            if (k == on) for (auto& v : vs) v->noteOff();
            double s = 0;
            for (auto& v : vs) s += v->tick();
            y.push_back(s);
        }
    } else {
        Voice v(I, SR);
        for (auto& c : controls) if (!v.control(c.first, c.second)) std::fprintf(stderr, "no control %s\n", c.first.c_str());
        for (int n : notes) {
            v.noteOn(hzOf(n), vel);
            const long on = long(hold * SR), all = on + long(gap * SR);
            for (long k = 0; k < all; ++k) {
                if (k == on) v.noteOff();
                y.push_back(v.tick());
            }
        }
    }
    for (double s : y) if (!std::isfinite(s)) { std::fprintf(stderr, "%s: NaN\n", spec.c_str()); return 1; }
    // fades: 5 ms in, 50 ms out
    std::vector<float> o = pm::normalise(y);
    for (size_t k = 0; k < o.size() && k < 240; ++k) o[k] *= float(k) / 240.f;
    for (size_t k = 0; k < o.size() && k < 2400; ++k) o[o.size() - 1 - k] *= float(k) / 2400.f;
    if (!pm::writeWav(out, o, int(SR))) { std::fprintf(stderr, "cannot write %s\n", out.c_str()); return 1; }
    std::printf("%s: %s, %zu notes, %.1f s\n", out.c_str(), I.name.c_str(), notes.size(), double(y.size()) / SR);
    return 0;
}
