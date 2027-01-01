// Section 57 (docs/STELLATE88.md): the synthesis kinds past DRUM (roadmap 1c; src/stellate88/Kinds.h).
//   the table: the engine's names and prices are Kinds.cpp's, and ui/model.js M.KINDS is the same table, line for line
//   every model of every kind sounds, stays in range and plays the same twice
//   each kind renders what it should: a bowed string and a blown pipe sustain at the key's pitch, a bell's partials are
//   not harmonics, the freeze holds a spectrum, a partial has its own envelope, a formant stays put across the keys ...
//   build/s88kinds --js prints the screen's table; --time each kind's cost a sample
#include "../src/stellate88/Kinds.h"
#include "../src/stellate88/Hand.h"
#include "../src/stellate88/Studio.h"
#include "../src/stellate88/Samples.h"
#include <chrono>
#include <cmath>
#include <cstdlib>
#include <cstdio>
#include <cstring>
#include <fstream>
#include <sstream>
#include <map>
#include <string>
#include <vector>

using namespace s88;

namespace {
int failures = 0;
void check(bool ok, const std::string& what) {
    std::printf("%s %s\n", ok ? "ok  " : "FAIL", what.c_str());
    if (!ok) ++failures;
}
constexpr double SR = 48000;
std::string lj, lw, tj, tw;
std::string readFile(const std::string& p) { std::ifstream f(p, std::ios::binary); std::stringstream s; s << f.rdbuf(); return s.str(); }

// a song of one POLY track, its sound one operator (JSON, without its braces); notes [s, n, l] in sixteenths (0.125 s)
std::string song(const std::string& op, const std::string& notes, const std::string& mod = "") {
    return "{\"v\":5,\"name\":\"K\",\"bpm\":120,\"key\":0,\"scale\":\"MINOR\",\"master\":80,\"machine\":{\"dac\":\"CLEAN\"},\"tracks\":[{\"name\":\"A\",\"mode\":0,\"level\":80,\"pan\":0,"
           "\"sends\":[0,0,0],\"follow\":\"OFF\",\"patch\":{\"name\":\"P\",\"algo\":11,\"filter\":0,\"level\":90,\"slop\":0,\"ops\":[{" + op + "},{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}],"
           "\"lfo\":[{\"shape\":0,\"rate\":70},{\"shape\":7,\"rate\":30}],\"mod\":[" + mod + "]},\"patterns\":[{\"name\":\"A\",\"len\":64,\"notes\":[" + notes + "]}]}],\"scenes\":[{\"id\":\"s1\",\"pats\":[0]}],"
           "\"sections\":[{\"scene\":\"s1\",\"bars\":4}],\"buses\":[]}";
}
std::string op(const std::string& type, int wave, const std::string& more = "", const std::string& env = "\"a\":5,\"d\":400,\"s\":100,\"r\":200") {
    return "\"type\":\"" + type + "\",\"wave\":" + std::to_string(wave) + ",\"level\":80,\"env\":{" + env + "}" + more;
}
std::string note(int n, int len = 24, int at = 0) { return "{\"s\":" + std::to_string(at) + ",\"n\":" + std::to_string(n) + ",\"l\":" + std::to_string(len) + ",\"v\":100}"; }

std::vector<float> render(const std::string& s, double secs = 2.5, double* nsPerSample = nullptr) {
    Studio st;
    st.prepare(SR, 256);
    st.loadLibrary(lj, reinterpret_cast<const uint8_t*>(lw.data()), lw.size());
    st.loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
    st.setSong(s);
    st.command({ Command::Play });
    std::vector<float> L(256), R(256), out;
    const auto t0 = std::chrono::steady_clock::now();
    for (int b = 0; b < int(secs * SR / 256); ++b) { st.engine().process(L.data(), R.data(), nullptr, 256); st.idle(); out.insert(out.end(), L.begin(), L.end()); }
    if (nsPerSample != nullptr) *nsPerSample = std::chrono::duration<double, std::nano>(std::chrono::steady_clock::now() - t0).count() / double(out.size());
    return out;
}
// a song played by MIDI, stopped (live): at(block) the events of a block of 256 samples
template <class F> std::vector<float> renderMidi(const std::string& s, double secs, F at) {
    Studio st;
    st.prepare(SR, 256);
    st.loadLibrary(lj, reinterpret_cast<const uint8_t*>(lw.data()), lw.size());
    st.loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
    st.setSong(s);
    std::vector<float> L(256), R(256), out;
    for (int b = 0; b < int(secs * SR / 256); ++b) {
        std::vector<MidiEvent> ev = at(b);
        st.engine().process(L.data(), R.data(), nullptr, 256, ev.data(), int(ev.size()));
        st.idle();
        out.insert(out.end(), L.begin(), L.end());
    }
    return out;
}
int blockAt(double secs) { return int(secs * SR / 256); }
double rms(const std::vector<float>& a, double t0, double t1) {
    double e = 0;
    const size_t i0 = size_t(t0 * SR), i1 = std::min(a.size(), size_t(t1 * SR));
    for (size_t i = i0; i < i1; ++i) e += double(a[i]) * a[i];
    return i1 > i0 ? std::sqrt(e / double(i1 - i0)) : 0;
}
double peak(const std::vector<float>& a) { double m = 0; for (float v : a) m = std::max(m, double(std::fabs(v))); return m; }
bool finite(const std::vector<float>& a) { for (float v : a) if (!std::isfinite(v)) return false; return true; }
// how much of the signal is at hz, over t0..t1 (a Hann window's amplitude)
double at(const std::vector<float>& a, double hz, double t0, double t1) {
    const size_t i0 = size_t(t0 * SR), i1 = std::min(a.size(), size_t(t1 * SR));
    double re = 0, im = 0;
    for (size_t i = i0; i < i1; ++i) {
        const double w = 0.5 - 0.5 * std::cos(2 * M_PI * double(i - i0) / double(i1 - i0)), p = 2 * M_PI * hz * double(i) / SR;
        re += a[i] * w * std::cos(p); im += a[i] * w * std::sin(p);
    }
    return i1 > i0 ? 4 * std::sqrt(re * re + im * im) / double(i1 - i0) : 0;
}
// the loudest of at() within a few percent of hz (a partial a little off where it is looked for)
double near(const std::vector<float>& a, double hz, double t0, double t1, double within = 0.02) {
    double m = 0;
    for (int k = -8; k <= 8; ++k) m = std::max(m, at(a, hz * (1 + within * k / 8), t0, t1));
    return m;
}
// the pitch over t0..t1: the lag the signal best repeats at (lo..hi hertz)
double pitch(const std::vector<float>& a, double t0, double t1, double lo = 50, double hi = 1500) {
    const size_t i0 = size_t(t0 * SR), i1 = std::min(a.size(), size_t(t1 * SR));
    const int l0 = int(SR / hi), l1 = int(SR / lo);
    std::vector<double> r(size_t(l1 + 2));
    double r0 = 0;
    for (size_t i = i0; i < i1; ++i) r0 += double(a[i]) * a[i];
    for (int lag = l0 - 1; lag <= l1 + 1; ++lag) { double s = 0; for (size_t i = i0; i + size_t(lag) < i1; ++i) s += double(a[i]) * a[i + size_t(lag)]; r[size_t(lag)] = s * double(i1 - i0) / double(i1 - i0 - size_t(lag)); }
    int best = -1;
    for (int lag = l0; lag <= l1; ++lag) // the first peak nearly as high as the highest (not a multiple of the period)
        if (r[size_t(lag)] > r[size_t(lag - 1)] && r[size_t(lag)] >= r[size_t(lag + 1)] && r[size_t(lag)] > 0.8 * r0) { best = lag; break; }
    if (best < 0) { double m = -1e30; for (int lag = l0; lag <= l1; ++lag) if (r[size_t(lag)] > m) { m = r[size_t(lag)]; best = lag; } }
    const double y0 = r[size_t(best - 1)], y1 = r[size_t(best)], y2 = r[size_t(best + 1)], d = y0 - 2 * y1 + y2;
    return SR / (best + (std::fabs(d) > 1e-12 ? 0.5 * (y0 - y2) / d : 0));
}
double cents(double hz, double want) { return 1200 * std::log2(hz / want); }
double hzOf(int n) { return 440 * std::pow(2.0, (n - 69) / 12.0); }
std::string num(double v) { char b[32]; std::snprintf(b, sizeof b, "%.3g", v); return b; }

// Exercise the public instrument schema and the scalar playback branch
// independently of the editor or its four-operator patch builder.
void modelVoices() {
    const Json direct = Json::parse(R"({"instrument":{"family":"model","id":"concert-grand","controls":{"hardness":64,"strike":64,"stiffness":64,"spread":12,"decay":50,"body":50,"lid":0,"stretch":50}}})");
    const Json factory = Json::parse(R"({
        "name":"Grand piano, model","algo":11,"filter":0,"gain":17.81,"level":90,
        "menv":{"a":0,"d":950,"s":0,"r":300},"panMode":3,"width":40,
        "slop":0,"sympathy":30,"player":50,"handling":20,
        "ops":[{"type":"PIANO","wave":0,"vel":0,"pos":64,"posY":64,"posZ":64,
                "detune":12,"damp":50,"snap":50,"sub":0,"dens":50}]
    })");
    const auto document = [](const Json& patch) {
        Json song = Json::parse(R"({"v":5,"seed":12345,"tracks":[{"midiCh":1,"sends":[0,0,0]}]})");
        song.find("tracks")->at(0).set("patch", patch);
        return song;
    };
    const auto strike = [&](const Json& patch) {
        return renderMidi(document(patch).dump(), .6, [](int block) {
            std::vector<MidiEvent> events;
            if (block == 0) events.push_back({0, 0x90, 60, 91});
            if (block == blockAt(.25)) events.push_back({0, 0x80, 60, 45});
            return events;
        });
    };
    const auto piano = strike(direct);
    check(finite(piano) && peak(piano) > 0 && piano == strike(factory),
          "Model voices: the concert grand matches the factory strike and release sample for sample");
    Json stale = direct;
    stale.set("ops", Json::parse(R"([{"type":"OSC","mangles":[{}]}])"));
    stale.set("opLinks", Json::parse("[[1,0,2,100]]"));
    stale.set("algo", 0);
    check(!Studio{}.setSong(document(stale)), "Model voices: stray routing cannot replace a direct instrument");

    Studio st;
    st.prepare(SR, 256);
    check(st.setSong(document(direct)) &&
          st.setValues(Json::parse(R"([[["tracks",0,"patch","instrument","controls","hardness"],117]])")),
          "Model voices: edit a named control without replacing the song");
    const Json saved = Json::parse(st.songJson(false))["tracks"][0]["patch"];
    check(!saved.has("ops") && !saved.has("algo") && saved["instrument"]["controls"]["hardness"].num() == 117 &&
          strike(saved) != piano, "Model voices: edits survive saving and change the next strike");
    const auto extreme = patchFromJson(Json::parse(R"({
        "instrument":{"id":"concert-grand","family":"model","controls":{"hardness":255,"spread":-1}},
        "gain":0
    })"));
    check(extreme.ops.front().pos == 127 && extreme.ops.front().detune == 0 && extreme.gain == 0,
          "Model voices: clamp each control to its own range and respect explicit zero gain");
    const auto wrongFamily = patchFromJson(Json::parse(R"({"instrument":{"family":"drums","id":"concert-grand"}})"));
    check(wrongFamily.cost == 0, "Model voices: an ID cannot select a voice from another family");
    const auto tom = patchFromJson(Json::parse(R"({"instrument":{"family":"drums","id":"melodic-tom"}})"));
    check(tom.source == PatchVoice::Source::Direct && tom.cost == opCost(tom.ops.front()),
          "Model voices: a drum uses one physical voice");
}
} // namespace

int main(int argc, char** argv) {
    if (argc > 1 && std::strcmp(argv[1], "--js") == 0) { std::printf("%s", kind::jsTable()); return 0; }
    modelVoices();
    if (argc > 1 && std::strcmp(argv[1], "--model-voices") == 0) return failures ? 1 : 0;
    std::string ui = "ui";
    for (const char* d : { "ui", "../ui", "../../ui" }) if (std::ifstream(std::string(d) + "/tables.json")) { ui = d; break; }
    lj = readFile(ui + "/samples.json"); lw = readFile(ui + "/samples.wav"); tj = readFile(ui + "/tables.json"); tw = readFile(ui + "/tables.wav");
    const bool timing = argc > 1 && std::strcmp(argv[1], "--time") == 0;
    const std::string SMP = ",\"sample\":\"CHOIR AAH\"";

    // ---------------------------------------------------------------- the table
    {
        bool names = true, costs = true;
        int kinds = 0;
        for (int t = OP_PHYS; t < OP_TYPE_COUNT; ++t) {
            const kind::Def* d = kind::defOf(t);
            if (d == nullptr) { names = false; continue; }
            ++kinds;
            names = names && std::string(d->name) == OP_TYPE_NAMES[t];
            costs = costs && d->cost == OP_COST[t];
        }
        check(kinds == OP_TYPE_COUNT - OP_PHYS && names, "every operator type past MANGLE is a kind, under the name the song gives it");
        check(costs, "a kind's price in the pool is the one OP_COST charges");
        check(kind::defOf(OP_DRUM) == nullptr && kind::defOf(OP_OFF) == nullptr && kind::defOf(OP_TYPE_COUNT) == nullptr, "the first nine are not kinds");
        const std::string js = readFile(ui + "/model.js"), want = kind::jsTable();
        check(js.find(want) != std::string::npos, "ui/model.js M.KINDS is the engine's table, line for line (build/s88kinds --js prints it)");
        // the band's planner prices a kind's unison too (ui/stellate.js B.KIND_UNI, spec 57.6): its flags, model by model
        std::string uni = "B.KIND_UNI = { ";
        for (int t = OP_PHYS; t < OP_TYPE_COUNT; ++t) {
            const kind::Def* d = kind::defOf(t);
            uni += std::string(t > OP_PHYS ? ", " : "") + d->name + ": [";
            for (int m = 0; m < d->nModels; ++m) uni += std::string(m ? ", " : "") + (kind::takesUnison(t, m) ? "1" : "0");
            uni += "]";
        }
        uni += " };";
        check(readFile(ui + "/stellate.js").find(uni) != std::string::npos, "ui/stellate.js B.KIND_UNI is the engine's unison, model by model: " + uni);
    }

    // ---------------------------------------------------------------- every model: sounds, in range, twice the same
    {
        std::string silent, loud, twice, timed;
        for (int t = OP_PHYS; t < OP_TYPE_COUNT; ++t) {
            const kind::Def* d = kind::defOf(t);
            for (int m = 0; d != nullptr && m < d->nModels; ++m) {
                const std::string s = song(op(d->name, m, SMP + ",\"partials\":[100,60,40,30,20,15,10,8,6,5,4,3,2,2,1,1]"), note(57, 16) + "," + note(64, 8, 20));
                double ns = 0;
                const auto a = render(s, 4.0, &ns), b = render(s, 4.0);
                const std::string name = std::string(" ") + d->name + ":" + d->models[m].name;
                const double r = rms(a, 0.2, 1.5), p = peak(a);
                const bool brief = name == " BUILT:SLAP TUBE" || name == " STRUCK:XYLOPHONE" || name == " WILD:TUTTI" || name == " GUITAR:MUTED"; // (a slapped pipe, a short bar of hard wood, an orchestra cut short, a string under the palm: over by 0.2 s, they are heard before that)
                const bool blow = t == OP_HAND && (m <= kind::HAND_KENDANG || m == kind::HAND_JANGGU); // (claps, scrapes and shut strokes: a tenth of a second and done)
                if (!((blow ? rms(a, 0, 0.2) : brief ? rms(a, 0.02, 0.2) : r) > (blow ? 2e-3 : brief ? 1e-2 : 2e-3)) || !finite(a)) silent += name + " " + num(r);
                if (!(p < 1.2) || !(r < 0.35)) loud += name + " " + num(p) + "/" + num(r);
                if (a != b) twice += name;
                if (timing) std::printf("     %-22s rms %.3f peak %.3f  %5.0f ns a sample\n", name.c_str(), r, p, ns);
            }
        }
        check(silent.empty(), "every model of every kind sounds" + silent);
        check(loud.empty(), "and none is far louder than the rest" + loud);
        check(twice.empty(), "and plays the same twice" + twice);
    }

    // ---------------------------------------------------------------- STRUCK (docs/STRUCK.md)
    {
        const kind::Def* d = kind::defOf(OP_STRUCK);
        const auto at = [&](int m, int k, int v, const std::string& knobs) {
            std::string n = note(k, 8);
            n.replace(n.find("\"v\":100"), 7, "\"v\":" + std::to_string(v));
            return render(song(op("STRUCK", m, knobs), n), 0.7);
        };
        std::string wild, mute, flat;
        const std::string mid = ",\"pos\":64,\"posY\":64,\"posZ\":64,\"damp\":50,\"snap\":50,\"cons\":0";
        const std::string ends[] = { ",\"pos\":0,\"posY\":0,\"posZ\":0,\"damp\":0,\"snap\":0,\"cons\":0", ",\"pos\":127,\"posY\":127,\"posZ\":127,\"damp\":100,\"snap\":100,\"cons\":100", mid };
        for (int m = 0; m < d->nModels; ++m) {
            const std::string name = std::string(" ") + d->models[m].name;
            for (const auto& e : ends) for (int k : { 21, 108 }) {
                const auto a = at(m, k, 127, e);
                if (!finite(a) || !(peak(a) < 1.5)) wild += name + " " + std::to_string(k) + " " + num(peak(a));
            }
            const double hard = rms(at(m, 84, 127, mid), 0.02, 0.1), soft = rms(at(m, 84, 25, mid), 0.02, 0.1);
            if (!(soft > hard * 0.003)) mute += name + " " + num(soft / hard); // (50 dB)
            if ((m == 4 || m == 13) ? !(soft > hard * 0.7 && hard > soft * 0.7) : !(soft < hard * 0.7)) flat += name + " " + num(soft / hard); // (4, 13: harpsichord quill and music box comb pluck at fixed displacement)
        }
        check(wild.empty(), "STRUCK: every model stays finite and in range at both ends of the keyboard and of its knobs" + wild);
        check(mute.empty(), "a soft high note is quiet, not gone" + mute);
        check(flat.empty(), "and quieter than a hard one" + flat);
    }

    // ---------------------------------------------------------------- WILD (docs/WILD.md)
    {
        const kind::Def* d = kind::defOf(OP_WILD);
        const auto knobs = [](int pos, int posY, int posZ, int dens, int cons, int damp, int snap, int sub) {
            return ",\"pos\":" + std::to_string(pos) + ",\"posY\":" + std::to_string(posY) + ",\"posZ\":" + std::to_string(posZ) + ",\"dens\":" + std::to_string(dens) + ",\"cons\":" + std::to_string(cons)
                + ",\"damp\":" + std::to_string(damp) + ",\"snap\":" + std::to_string(snap) + ",\"sub\":" + std::to_string(sub) + ",\"breath\":10,\"detune\":40";
        };
        const auto play = [&](int m, const std::string& k, int n, double secs) { return render(song(op("WILD", m, k), note(n, 16)), secs); };
        // everything at both ends
        std::string broke;
        for (int m = 0; m < d->nModels; ++m) for (int e = 0; e < 2; ++e) for (int k : { 21, 108 }) {
            const auto a = play(m, e ? knobs(127, 127, 127, 100, 100, 100, 100, 100) : knobs(0, 0, 0, 0, 0, 0, 0, 0), k, 1.0);
            if (!finite(a) || !(peak(a) < 1.5)) broke += std::string(" ") + d->models[m].name + " " + std::to_string(k) + " " + num(peak(a));
        }
        check(broke.empty(), "WILD: every model stays finite and in range at both ends of the keyboard and of its knobs" + broke);
        // the key is the pitch: a held AH, a whistled syllable, teeth in mesh, the end of a crack in the ice
        std::string off;
        const std::string ah = knobs(70, 54, 0, 0, 0, 0, 0, 0);
        const struct { int m; std::string k; const char* name; } tuned[] = { { 0, ah, "SHOUT" }, { 3, knobs(110, 54, 0, 60, 0, 20, 20, 0), "SYRINX" }, { 4, knobs(60, 54, 0, 40, 0, 30, 0, 0), "GEARS" }, { 10, knobs(100, 20, 0, 0, 0, 100, 0, 0), "ICE" }, { 12, knobs(80, 0, 64, 0, 100, 100, 0, 0), "BODY" } };
        for (const auto& t : tuned) for (int n : { 48, 69 }) { // (the line at the key is far over those 60 cents each side)
            const auto a = play(t.m, t.k, n, 2);
            const double on = near(a, hzOf(n), 0.8, 1.9, 0.006), aside = std::max(at(a, hzOf(n) * 1.035, 0.8, 1.9), at(a, hzOf(n) / 1.035, 0.8, 1.9));
            if (!(on > 5 * aside)) off += std::string(" ") + t.name + " " + std::to_string(n) + " " + num(on / aside);
        }
        check(off.empty(), "the key is the pitch" + off);
        // SHOUT: effort is brightness as well as loudness; roughness puts a tone an octave under; a gang is not in unison
        const auto calm = play(0, knobs(20, 54, 0, 0, 0, 0, 0, 0), 57, 1.6), yell = play(0, knobs(120, 54, 0, 0, 0, 0, 0, 0), 57, 1.6);
        // (over 1 kHz against under it, as the singers were measured: theirs rises 3.4 times from straight to belt)
        const auto bright = [&](const std::vector<float>& a) { double hi = 0, lo = 0; for (int h = 1; h <= 20; ++h) { const double v = near(a, 220 * h, 0.5, 1.5, 0.004); (h * 220 > 1000 ? hi : lo) += v * v; } return hi / lo; };
        check(rms(yell, 0.5, 1.5) > 4 * rms(calm, 0.5, 1.5) && bright(yell) > 3 * bright(calm), "SHOUT: EFFORT is louder and brighter (" + num(rms(yell, 0.5, 1.5) / rms(calm, 0.5, 1.5)) + " and " + num(bright(yell) / bright(calm)) + " times)");
        const auto clean = play(0, knobs(100, 54, 0, 0, 0, 0, 0, 0), 55, 1.6), rough = play(0, knobs(100, 54, 64, 0, 0, 0, 0, 0), 55, 1.6);
        const double half = hzOf(55) * 1.5; // (between the first two harmonics: there only when the cycles come in pairs)
        check(near(rough, half, 0.5, 1.5, 0.01) > 8 * near(clean, half, 0.5, 1.5, 0.01), "ROUGH: the cycles come in pairs, a tone an octave under");
        const auto gang = play(0, knobs(100, 54, 0, 100, 0, 0, 0, 0), 57, 1.6), one = play(0, knobs(100, 54, 0, 0, 0, 0, 0, 0), 57, 1.6);
        const auto spread = [&](const std::vector<float>& a) { // cents either side that the energy round the key lies
            double p = 0, m = 0, v = 0;
            for (int h = 205; h <= 235; ++h) { const double e = std::pow(at(a, h, 0.5, 1.5), 2); p += e; m += e * h; }
            m /= p;
            for (int h = 205; h <= 235; ++h) v += std::pow(at(a, h, 0.5, 1.5) * (h - m), 2);
            return cents(m + std::sqrt(v / p), m);
        };
        check(spread(one) < 12 && spread(gang) > 25, "PEOPLE: twelve are never in unison (" + num(spread(one)) + " cents wide alone, " + num(spread(gang)) + " together)");
        // ANSWER waits to be fed, and holds the note after what fed it has gone; a machine keeps the song's time
        const std::string pluck = ",{\"type\":\"OSC\",\"wave\":2,\"level\":100,\"env\":{\"a\":0,\"d\":300,\"s\":0,\"r\":50}},{\"type\":\"OFF\"},{\"type\":\"OFF\"}]";
        const auto fed = [&](bool on) {
            std::string j = song(op("WILD", 2, knobs(90, 54, 10, 30, 0, 80, 0, 0)), note(57, 16));
            const std::string rest = ",{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}]";
            j.replace(j.find(rest), rest.size(), pluck + ",\"opLinks\":[[1,0,4," + (on ? "100" : "0") + "]]");
            return render(j, 2.0);
        };
        const auto answered = fed(true);
        check(rms(answered, 1.2, 1.9) > 0.005 && fed(true) == answered, "ANSWER: people take up a note that has gone, and the same way each time (" + num(rms(answered, 1.2, 1.9)) + ")");
        const auto stamp = play(5, knobs(110, 0, 0, 16, 0, 0, 0, 0), 57, 2.4);
        std::string late;
        for (int b = 1; b < 4; ++b) if (!(rms(stamp, b * 0.5 - 0.02, b * 0.5 + 0.12) > 1.5 * rms(stamp, b * 0.5 - 0.2, b * 0.5 - 0.06))) late += " " + std::to_string(b);
        check(late.empty(), "PRESS: a stroke on the beat" + late);
    }

    // ---------------------------------------------------------------- PIANO: the bridge's push on a string under the felt
    { // (a steady push of 0.01 at the bridge for 50 ms, while the string rings and once the damper has it: what it adds)
        const auto run = [&](int n, double from) {
            static kind::State st;
            alignas(16) static float buf[kind::memLen];
            st = kind::State {}; st.opType = -1;
            kind::Ctl c;
            c.hz = c.key = hzOf(n); c.sr = SR; c.note = n; c.vel = 0.9f; c.env = 1;
            static Op o; o.type = OP_PIANO; c.op = &o;
            kind::noteOn(st, buf, c);
            std::vector<float> out;
            for (int i = 0; i < int(1.6 * SR); ++i) {
                if (i % 32 == 0) { c.n = 32; c.held = i < int(SR); kind::control(st, buf, c); }
                float incident = 0;
                kind::Mem m { buf, st.st };
                m.incident = &incident;
                m.returning = i >= int(from * SR) && i < int((from + 0.05) * SR) ? 0.01f : 0.f;
                out.push_back(st.tick(m, 0));
            }
            return out;
        };
        double worst = 0;
        int at = 0;
        const auto with = [&](int n, double from) {
            const auto none = run(n, 9), a = run(n, from);
            double d = 0;
            for (int i = int(from * SR); i < int((from + 0.05) * SR); ++i) d = std::max(d, double(std::fabs(a[size_t(i)] - none[size_t(i)])));
            return d;
        };
        for (int n : { 28, 40, 52, 64, 76 }) { const double r = with(n, 1.25) / with(n, 0.7); if (!(r <= worst)) { worst = r; at = n; } }
        check(worst < 3, "PIANO: the board pushes a damped string no harder than a ringing one (at worst " + num(worst) + " times, key " + std::to_string(at) + ")");
    }

    // ---------------------------------------------------------------- PHYS
    {
        const int n = 57; // A3, 220 Hz
        const auto bow = render(song(op("PHYS", 2, ",\"pos\":70,\"posY\":40,\"damp\":20"), note(n, 28)), 4.0);
        check(rms(bow, 2.5, 3.2) > 0.6 * rms(bow, 0.8, 1.5) && rms(bow, 2.5, 3.2) > 0.01, "a bowed string sustains for as long as the bow moves (" + num(rms(bow, 0.8, 1.5)) + " then " + num(rms(bow, 2.5, 3.2)) + ")");
        check(std::fabs(cents(pitch(bow, 1.0, 1.5), hzOf(n))) < 25, "at the key's pitch (" + num(cents(pitch(bow, 1.0, 1.5), hzOf(n))) + " cents)");
        check(rms(bow, 3.9, 4.0) < 0.2 * rms(bow, 2.5, 3.2), "and stops when the bow does");
        const auto reed = render(song(op("PHYS", 0, ",\"pos\":70,\"posY\":50,\"damp\":30,\"snap\":20"), note(n, 28)), 4.0);
        check(rms(reed, 2.5, 3.2) > 0.6 * rms(reed, 0.8, 1.5) && rms(reed, 2.5, 3.2) > 0.01, "a blown reed pipe sustains");
        check(std::fabs(cents(pitch(reed, 1.0, 1.5), hzOf(n))) < 25, "at the key's pitch (" + num(cents(pitch(reed, 1.0, 1.5), hzOf(n))) + " cents)");
        check(near(reed, hzOf(n) * 3, 1.0, 2.0) > 3 * near(reed, hzOf(n) * 2, 1.0, 2.0), "a pipe closed at the reed: the odd harmonics over the even");
        const auto jet = render(song(op("PHYS", 1, ",\"pos\":60,\"posY\":50,\"damp\":30,\"snap\":20"), note(n + 12, 28)), 4.0);
        check(rms(jet, 2.5, 3.2) > 0.6 * rms(jet, 0.8, 1.5) && rms(jet, 2.5, 3.2) > 0.01, "a jet-blown pipe sustains");
        check(std::fabs(cents(pitch(jet, 1.0, 1.5), hzOf(n + 12))) < 40, "at the key's pitch (" + num(cents(pitch(jet, 1.0, 1.5), hzOf(n + 12))) + " cents)");
        { // JET down the keys: it once overblew below about A2 (its loop's filters fixed, brighter low down); now the same shape on every key
            double worst = 0;
            int at = 0;
            for (int k = 36; k <= 84; k += 4) {
                const auto j = render(song(op("PHYS", 1, ",\"pos\":60,\"posY\":64,\"damp\":30,\"snap\":25"), note(k, 28)), 1.6);
                const double c = cents(pitch(j, 1.0, 1.5, 25, 3000), hzOf(k));
                if (!(std::fabs(c) <= std::fabs(worst))) { worst = c; at = k; }
            }
            check(std::fabs(worst) < 10, "JET plays at the key's pitch from C2 to C6, not overblown (at worst " + num(worst) + " cents, key " + std::to_string(at) + ")");
        }
        // the bell: its partials where a bell's are (the tierce a minor third over the prime, the hum an octave under), not at harmonics
        const auto bell = render(song(op("PHYS", 3, ",\"pos\":90,\"posY\":60,\"damp\":15", "\"a\":0,\"d\":400,\"s\":100,\"r\":2000"), note(n + 12, 28)), 3.0);
        const double f = hzOf(n + 12), prime = near(bell, f, 0.1, 1.1, 0.004);
        check(near(bell, f * 1.183, 0.1, 1.1, 0.004) > 0.2 * prime && near(bell, f * 2.514, 0.1, 1.1, 0.004) > 0.05 * prime && near(bell, f * 0.5, 0.1, 1.1, 0.004) > 0.2 * prime,
              "the bell's partials are inharmonic: the hum, the tierce (1.183) and 2.514 times the prime are there");
        check(near(bell, f * 3.5, 0.1, 1.1, 0.004) < 0.02 * prime && near(bell, f * 1.75, 0.1, 1.1, 0.004) < 0.03 * prime, "and nothing between them");
        check(rms(bell, 2.0, 2.5) < 0.7 * rms(bell, 0.1, 0.6) && rms(bell, 2.0, 2.5) > 0.02 * rms(bell, 0.1, 0.6), "struck once, it rings and dies away");
        const auto bar = render(song(op("PHYS", 4, ",\"pos\":90,\"posY\":30,\"damp\":30", "\"a\":0,\"d\":400,\"s\":100,\"r\":2000"), note(n, 28)), 2.0);
        check(near(bar, hzOf(n) * 2.756, 0.05, 0.6, 0.004) > 10 * near(bar, hzOf(n) * 2, 0.05, 0.6, 0.004), "a bar's second mode is 2.756 times its first, not twice");
        const auto scan = render(song(op("PHYS", 8, ",\"pos\":80,\"posY\":30,\"posZ\":70,\"damp\":10"), note(n, 28)), 3.0);
        const double early = near(scan, hzOf(n) * 3, 0.05, 0.4) / near(scan, hzOf(n), 0.05, 0.4), late = near(scan, hzOf(n) * 3, 2.0, 2.5) / near(scan, hzOf(n), 2.0, 2.5);
        check(std::fabs(cents(pitch(scan, 0.3, 0.8), hzOf(n))) < 10 && std::fabs(std::log(early / late)) > 0.3, "a scanned string plays at the key's pitch, its timbre moving as the string does (" + num(early) + " to " + num(late) + ")");
    }

    // ---------------------------------------------------------------- ADD
    {
        const int n = 57;
        const double f = hzOf(n);
        const std::string parts = ",\"partials\":[100,0,0,0,0,0,0,100,0,0,0,0,0,0,0,0]";
        const auto flat = render(song(op("ADD", 0, parts + ",\"pos\":64", "\"a\":2,\"d\":300,\"s\":100,\"r\":200"), note(n, 28)), 3.0);
        const auto right = render(song(op("ADD", 0, parts + ",\"pos\":127", "\"a\":2,\"d\":300,\"s\":100,\"r\":200"), note(n, 28)), 3.0);
        const auto left = render(song(op("ADD", 0, parts + ",\"pos\":0", "\"a\":2,\"d\":300,\"s\":100,\"r\":200"), note(n, 28)), 3.0);
        const auto ratio = [&](const std::vector<float>& a, double t) { const double w = t < 0.01 ? 0.04 : 0.15; return at(a, f * 8, t, t + w) / at(a, f, t, t + w); };
        check(std::fabs(ratio(flat, 0.05) - 1) < 0.1 && std::fabs(ratio(flat, 2.0) - 1) < 0.1, "ADD, no tilt: the partials as drawn, all note long");
        check(ratio(right, 0.0) > 0.6 && ratio(right, 2.0) < 0.4 && ratio(right, 2.0) < 0.6 * ratio(right, 0.0), "TILT right: the eighth partial dies away under the first (" + num(ratio(right, 0.02)) + " then " + num(ratio(right, 2.0)) + ")");
        check(ratio(left, 0.02) < 0.5 && ratio(left, 2.0) > 0.9, "TILT left: it swells in after it (" + num(ratio(left, 0.02)) + " then " + num(ratio(left, 2.0)) + ")");
        const auto str = render(song(op("ADD", 0, parts + ",\"pos\":64,\"posY\":127"), note(n, 28)), 1.5);
        check(near(str, f * 8 * std::sqrt(1 + 0.004 * 64), 0.5, 1.2, 0.003) > 20 * near(str, f * 8, 0.5, 1.2, 0.003), "STRETCH: the eighth partial sharp of eight times the first");
        // RESYNTH: the sample's harmonics, at the key's pitch whatever the sample's own; SPEED 0 holds a moment
        const std::string org = ",\"sample\":\"DRAWBAR ORGAN\"", rs = ",\"partials\":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],\"posZ\":127,\"pos\":64" + org;
        const auto re = render(song(op("ADD", 1, rs + ",\"dens\":50"), note(n, 28)), 3.0), up = render(song(op("ADD", 1, rs + ",\"dens\":50"), note(n + 7, 28)), 3.0);
        check(rms(re, 0.5, 1.5) > 0.005 && std::fabs(cents(pitch(re, 0.5, 1.0), f)) < 10 && std::fabs(cents(pitch(up, 0.5, 1.0), hzOf(n + 7))) < 10,
              "RESYNTH: the sample's partials found and played at the key's pitch (" + num(cents(pitch(re, 0.5, 1.0), f)) + " and " + num(cents(pitch(up, 0.5, 1.0), hzOf(n + 7))) + " cents)");
        const auto src = render(song(op("SAMPLE", 0, org), note(n, 28)), 3.0);
        double dot = 0, ea = 0, eb = 0;
        for (int h = 1; h <= 10; ++h) { const double x = at(re, f * h, 0.5, 1.5), y = near(src, f * h, 0.5, 1.5, 0.01); dot += x * y; ea += x * x; eb += y * y; }
        check(dot / std::sqrt(ea * eb + 1e-30) > 0.9, "and they are the sample's: its first ten harmonics, alike (" + num(dot / std::sqrt(ea * eb + 1e-30)) + ")");
        const auto held = render(song(op("ADD", 1, ",\"partials\":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],\"posZ\":127,\"pos\":64,\"sample\":\"XYLOPHONE\",\"start\":10,\"dens\":0"), note(n, 28)), 3.0);
        check(rms(held, 2.5, 3.0) > 0.8 * rms(held, 0.5, 1.0) && rms(held, 2.5, 3.0) > 0.003, "SPEED 0 holds one moment of a sample that dies away");
    }

    // ---------------------------------------------------------------- 57.8 RESYNTH kept: analysed once, edited, played
    {
        const int n = 57;
        const double f = hzOf(n);
        // a made tone: partials at 1, 2.2 and 3.2 times its pitch (C4), the second loud, the third fading, then noise
        Sample sm;
        sm.rate = 32000; sm.root = 60;
        const double f0 = hzOf(60);
        auto pcm = std::make_shared<std::vector<float>>(size_t(32000));
        uint32_t z = 7;
        const auto tone = [&](double noise) {
            for (size_t i = 0; i < pcm->size(); ++i) {
                const double t = double(i) / 32000;
                z ^= z << 13; z ^= z >> 17; z ^= z << 5;
                (*pcm)[i] = float(0.3 * std::sin(2 * M_PI * f0 * t) + 0.5 * std::sin(2 * M_PI * f0 * 2.2 * t) + 0.2 * std::exp(-3 * t) * std::sin(2 * M_PI * f0 * 3.2 * t) + noise * (double(z >> 8) / double(1 << 23) - 1));
            }
            sm.data = std::make_shared<Frames>(*pcm);
            Resynth r;
            kind::analyseResynth(sm, r);
            return r;
        };
        const Resynth clean = tone(0), noisy = tone(0.3);
        check(clean.frames > 8 && clean.frames <= rsMaxFrames && std::fabs(clean.ratio[0] - 1) < 0.01 && std::fabs(clean.ratio[1] - 2.2f) < 0.01 && std::fabs(clean.ratio[2] - 3.2f) < 0.01,
              "RESYNTH kept: each partial found where it lies, not at the harmonic (" + num(clean.ratio[0]) + " " + num(clean.ratio[1]) + " " + num(clean.ratio[2]) + "), in " + std::to_string(clean.frames) + " frames");
        const int mid = clean.frames / 2;
        check(std::fabs(clean.gain - 0.5f) < 0.03 && std::fabs(clean.amp[size_t(mid)][1] - 100) < 3 && std::fabs(clean.amp[size_t(mid)][0] - 60) < 4,
              "its levels: the loudest partial 100 of the gain (0.5 as made: " + num(clean.gain) + "), the first 60 (" + num(clean.amp[size_t(mid)][0]) + ")");
        check(clean.amp[1][2] > 3 * clean.amp[size_t(clean.frames - 1)][2], "each partial's own envelope: the third fades (" + num(clean.amp[1][2]) + " to " + num(clean.amp[size_t(clean.frames - 1)][2]) + ")");
        check(clean.noise < 10 && noisy.noise > 30, "the noise the partials leave: " + num(clean.noise) + " without, " + num(noisy.noise) + " with");
        // the command the screen asks it by, on a ROM sample; the operator keeps what it answers and plays from that
        Studio st;
        st.prepare(SR, 256);
        st.loadLibrary(lj, reinterpret_cast<const uint8_t*>(lw.data()), lw.size());
        st.loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
        bool handled = false;
        Json args = Json::array(); args.push("DRAWBAR ORGAN");
        const Json got = st.call("resynthOf", args, handled);
        check(handled && got["a"].size() >= 2 && got["r"].size() == 16 && got["g"].num(0) > 0, "resynthOf(DRAWBAR ORGAN): its frames, ratios and gain (" + std::to_string(got["a"].size()) + " frames)");
        Json none = Json::array(); none.push("NO SUCH SAMPLE"); bool h2 = false;
        check(st.call("resynthOf", none, h2).isNull(), "and nothing for a sample there is not");
        const std::string kept = got.dump();
        const std::string base = ",\"partials\":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],\"posZ\":127,\"pos\":64,\"dens\":50";
        const auto live = render(song(op("ADD", 1, base + ",\"sample\":\"DRAWBAR ORGAN\""), note(n, 28)), 3.0);
        const auto stored = render(song(op("ADD", 1, base + ",\"sample\":\"DRAWBAR ORGAN\",\"rs\":" + kept), note(n, 28)), 3.0);
        const auto alone = render(song(op("ADD", 1, base + ",\"sample\":\"NO SUCH SAMPLE\",\"rs\":" + kept), note(n, 28)), 3.0);
        double dot = 0, ea = 0, eb = 0;
        for (int h = 1; h <= 10; ++h) { const double x = at(stored, f * h, 0.5, 1.5), y = at(live, f * h, 0.5, 1.5); dot += x * y; ea += x * x; eb += y * y; }
        check(dot / std::sqrt(ea * eb + 1e-30) > 0.9 && std::fabs(cents(pitch(stored, 0.5, 1.0), f)) < 10 && rms(stored, 0.5, 1.5) > 0.3 * rms(live, 0.5, 1.5) && rms(stored, 0.5, 1.5) < 3 * rms(live, 0.5, 1.5),
              "played from what was kept: at the key's pitch, its first ten partials as the live analysis has them (" + num(dot / std::sqrt(ea * eb + 1e-30)) + "), as loud (" + num(rms(stored, 0.5, 1.5)) + " against " + num(rms(live, 0.5, 1.5)) + ")");
        check(alone == stored, "and the sample is not read: the same with no sample at all");
        // edited: the third partial's every frame doubled (up to 100), the noise raised
        Json ed = got;
        for (auto& fr : ed.find("a")->items()) fr.items()[2] = Json(std::min(100.0, fr[2].num(0) * 2 + 20));
        const auto more = render(song(op("ADD", 1, base + ",\"rs\":" + ed.dump()), note(n, 28)), 3.0);
        check(at(more, f * 3, 0.5, 1.5) > 1.5 * at(stored, f * 3, 0.5, 1.5) && std::fabs(at(more, f, 0.5, 1.5) / at(stored, f, 0.5, 1.5) - 1) < 0.05,
              "an edited partial plays as edited, the rest as they were (" + num(at(more, f * 3, 0.5, 1.5) / at(stored, f * 3, 0.5, 1.5)) + ")");
        Json nz = got; nz.set("n", 60.0);
        const auto hiss = render(song(op("ADD", 1, base + ",\"rs\":" + nz.dump()), note(n, 28)), 3.0);
        double off = 0, offWas = 0;
        for (double x = 1.3; x < 9; x += 0.5) { off += at(hiss, f * x, 0.5, 1.5); offWas += at(stored, f * x, 0.5, 1.5); }
        check(off > 3 * offWas && finite(hiss) && peak(hiss) < 1.2, "NOISE: between the partials, the residue (" + num(off / (offWas + 1e-12)) + " times)");
    }

    // ---------------------------------------------------------------- SPECTRA
    {
        const int n = 60;
        // a sample that dies away (a piano string), frozen a quarter of the way in: the spectrum there, held
        const std::string pn = ",\"sample\":\"XYLOPHONE\"";
        const auto fz = render(song(op("SPECTRA", 1, pn + ",\"pos\":25,\"posY\":64"), note(n, 40)), 5.5);
        const auto plain = render(song(op("SAMPLE", 0, pn), note(n, 40)), 5.5);
        const double f0 = pitch(plain, 0.05, 0.3, 100, 2000);
        double dot = 0, ea = 0, eb = 0;
        for (int h = 1; h <= 12; ++h) { const double x = near(fz, f0 * h, 1.0, 1.5), y = near(fz, f0 * h, 4.0, 4.5); dot += x * y; ea += x * x; eb += y * y; }
        const double alike = dot / std::sqrt(ea * eb + 1e-30), loud = rms(fz, 4.0, 4.5) / rms(fz, 1.0, 1.5);
        check(alike > 0.99 && loud > 0.7 && loud < 1.4 && rms(fz, 4.0, 4.5) > 0.005, "the freeze holds a spectrum: twelve harmonics three seconds apart, alike (" + num(alike) + "), as loud (" + num(loud) + ")");
        check(rms(plain, 4.0, 4.5) < 0.02 * rms(fz, 4.0, 4.5), "long after the sample itself has died away");
        const std::string og = ",\"sample\":\"DRAWBAR ORGAN\"";
        const auto fo = render(song(op("SPECTRA", 1, og + ",\"pos\":40,\"posY\":64"), note(n, 40)), 3.0), po = render(song(op("SAMPLE", 0, og), note(n, 40)), 3.0);
        check(std::fabs(cents(pitch(fo, 1.0, 1.5), pitch(po, 1.0, 1.5))) < 5, "at the pitch the sample plays the key at (" + num(cents(pitch(fo, 1.0, 1.5), pitch(po, 1.0, 1.5))) + " cents; the bar struck " + num(cents(pitch(fz, 2.0, 2.5, 100, 2000), f0)) + ")");
        // STRETCH: half speed takes twice as long to reach the same moment; the pitch is the key's either way
        const std::string xy = ",\"sample\":\"XYLOPHONE\"";
        const auto one = render(song(op("SPECTRA", 0, xy + ",\"pos\":0,\"posY\":64"), note(n, 40)), 3.0), half = render(song(op("SPECTRA", 0, xy + ",\"pos\":0,\"posY\":32"), note(n, 40)), 3.0);
        const double d1 = rms(one, 0.20, 0.30) / rms(one, 0.05, 0.15), d2 = rms(half, 0.40, 0.60) / rms(half, 0.10, 0.30);
        check(std::fabs(std::log(d1 / d2)) < 0.5 && rms(half, 0.2, 0.3) > 1.3 * rms(one, 0.2, 0.3), "STRETCH at half speed: the sample's decay takes twice as long (" + num(d1) + " and " + num(d2) + ")");
        check(std::fabs(cents(pitch(half, 0.1, 0.3, 100, 2000), pitch(one, 0.05, 0.15, 100, 2000))) < 20, "and its pitch does not move");
        const auto blur = render(song(op("SPECTRA", 0, xy + ",\"pos\":0,\"posY\":64,\"posZ\":127"), note(n, 40)), 3.0);
        check(rms(blur, 0.5, 0.7) > 3 * rms(one, 0.5, 0.7), "BLUR: each band slow to fall, the strike smeared on");
    }

    // ---------------------------------------------------------------- VECTOR
    {
        const int n = 57;
        const std::string set = ",\"table\":\"SAW\"";
        const auto a = render(song(op("VECTOR", 0, set + ",\"pos\":0,\"posY\":0,\"detune\":0"), note(n, 28)), 1.5), d = render(song(op("VECTOR", 0, set + ",\"pos\":127,\"posY\":127,\"detune\":0"), note(n, 28)), 1.5);
        const auto tab0 = render(song(op("TABLE", 0, set + ",\"pos\":0"), note(n, 28)), 1.5), tab1 = render(song(op("TABLE", 0, set + ",\"pos\":127"), note(n, 28)), 1.5);
        const auto like = [&](const std::vector<float>& x, const std::vector<float>& y) { double dot = 0, ea = 0, eb = 0; for (int h = 1; h <= 12; ++h) { const double p = at(x, hzOf(n) * h, 0.5, 1.0), q = at(y, hzOf(n) * h, 0.5, 1.0); dot += p * q; ea += p * p; eb += q * q; } return dot / std::sqrt(ea * eb + 1e-30); };
        check(like(a, tab0) > 0.999 && like(d, tab1) > 0.999, "the joystick in a corner: that source alone, the set's first frame or its last");
        const auto mid = render(song(op("VECTOR", 0, set + ",\"pos\":64,\"posY\":64,\"detune\":20"), note(n, 28)), 3.0);
        double lo = 1e9, hi = 0;
        for (double t = 0.5; t < 2.4; t += 0.05) { const double r = rms(mid, t, t + 0.05); lo = std::min(lo, r); hi = std::max(hi, r); }
        check(hi > 1.15 * lo, "in the middle, four sources tuned apart: they beat (" + num(lo) + " to " + num(hi) + ")");
        // SEQUENCE: a wave a step (a quarter note, 0.5 s), round the set
        const auto seq = render(song(op("VECTOR", 1, set + ",\"dens\":45,\"damp\":0"), note(n, 60)), 6.0);
        const auto bright = [&](double t) { return at(seq, hzOf(n) * 6, t, t + 0.3) / (at(seq, hzOf(n), t, t + 0.3) + 1e-9); };
        check(std::fabs(std::log((bright(0.1) + 1e-6) / (bright(0.6) + 1e-6))) > 0.05 || std::fabs(std::log((bright(0.6) + 1e-6) / (bright(1.1) + 1e-6))) > 0.05, "SEQUENCE: the wave changes a step at a time (" + num(bright(0.1)) + ", " + num(bright(0.6)) + ", " + num(bright(1.1)) + ")");
    }

    // ---------------------------------------------------------------- SPLICE
    {
        const int n = 57;
        const std::string att = ",\"sample\":\"XYLOPHONE\",\"pos\":40,\"posY\":127";
        const auto la = render(song(op("SPLICE", 0, att + ",\"snap\":100"), note(n, 28)), 3.0), dry = render(song(op("SPLICE", 0, att + ",\"snap\":0"), note(n, 28)), 3.0);
        double diffEarly = 0, diffLate = 0;
        for (size_t i = 0; i < size_t(0.1 * SR); ++i) diffEarly = std::max(diffEarly, double(std::fabs(la[i] - dry[i])));
        for (size_t i = size_t(1.5 * SR); i < size_t(2.5 * SR); ++i) diffLate = std::max(diffLate, double(std::fabs(la[i] - dry[i])));
        check(diffEarly > 0.01 && diffLate < 1e-6, "SPLICE: the sampled attack is the note's first moments only");
        check(rms(la, 2.0, 2.5) > 0.02 && std::fabs(cents(pitch(la, 2.0, 2.5), hzOf(n))) < 5 && at(la, hzOf(n) * 2, 2.0, 2.5) > 0.3 * at(la, hzOf(n), 2.0, 2.5), "and a synthesised saw sustains after it, at the key's pitch");
        check(render(song(op("LA", 0, att + ",\"snap\":100"), note(n, 28)), 3.0) != la, "version 5 does not translate LA to SPLICE");
    }

    // ---------------------------------------------------------------- SHAPER
    {
        const int n = 57;
        const double f = hzOf(n);
        const auto h3 = render(song(op("SHAPER", 0, ",\"partials\":[0,0,100,0,0,0,0,0,0,0,0,0,0,0,0,0],\"pos\":127,\"posY\":0,\"posZ\":0"), note(n, 28)), 1.5);
        check(at(h3, f * 3, 0.5, 1.0) > 50 * at(h3, f, 0.5, 1.0) && at(h3, f * 3, 0.5, 1.0) > 50 * at(h3, f * 2, 0.5, 1.0) && at(h3, f * 3, 0.5, 1.0) > 50 * at(h3, f * 5, 0.5, 1.0), "HARMONIC: the third bar alone at full drive is the third harmonic alone");
        const std::string mix = ",\"partials\":[100,0,60,0,40,0,0,0,0,0,0,0,0,0,0,0]";
        const auto lo = render(song(op("SHAPER", 0, mix + ",\"pos\":30"), note(n, 28)), 1.5), hi = render(song(op("SHAPER", 0, mix + ",\"pos\":127"), note(n, 28)), 1.5);
        check(at(hi, f * 5, 0.5, 1.0) / at(hi, f, 0.5, 1.0) > 4 * at(lo, f * 5, 0.5, 1.0) / at(lo, f, 0.5, 1.0), "DRIVE is the timbre: the fifth harmonic comes in as the sine is pushed");
        const auto bias = render(song(op("SHAPER", 0, mix + ",\"pos\":100,\"posZ\":100"), note(n, 28)), 1.5);
        check(at(bias, f * 2, 0.5, 1.0) > 10 * at(hi, f * 2, 0.5, 1.0), "BIAS brings the even harmonics");
        const auto cv = render(song(op("SHAPER", 1, ",\"partials\":[0,0,0,0,10,25,40,50,50,60,75,90,100,100,100,100],\"pos\":127"), note(n, 28)), 1.5);
        check(rms(cv, 0.5, 1.0) > 0.01 && at(cv, f * 3, 0.5, 1.0) > 0.02 * at(cv, f, 0.5, 1.0), "CURVE: a drawn curve that flattens at its ends clips the sine (the third harmonic)");
    }

    // ---------------------------------------------------------------- FORMANT
    {
        // the loudest harmonic near 650 Hz (the vowel A's first formant), on two keys an octave apart
        const auto peakNear = [&](const std::vector<float>& a, double f0, double lo, double hi) { double best = 0, m = 0; for (int h = 1; h * f0 < hi; ++h) if (h * f0 > lo) { const double v = at(a, h * f0, 0.5, 1.2); if (v > m) { m = v; best = h * f0; } } return best; };
        for (const char* nm : { "FOF", "LPC" }) {
            const int model = std::strcmp(nm, "FOF") == 0 ? 0 : 2;
            const auto a = render(song(op("FORMANT", model, ",\"pos\":0,\"posY\":64,\"posZ\":" + std::string(model ? "0" : "80")), note(45, 12)), 1.5), b = render(song(op("FORMANT", model, ",\"pos\":0,\"posY\":64,\"posZ\":" + std::string(model ? "0" : "80")), note(57, 12)), 1.5);
            const double pa = peakNear(a, hzOf(45), 300, 1000), pb = peakNear(b, hzOf(57), 300, 1000);
            check(std::fabs(pa - 650) < 130 && std::fabs(pb - 650) <= 220 && std::fabs(cents(pitch(a, 0.5, 1.0), hzOf(45))) < 10, std::string(nm) + ": the vowel A's first formant stays near 650 Hz on any key (" + num(pa) + ", " + num(pb) + "), the pitch the key's");
            const auto e = render(song(op("FORMANT", model, ",\"pos\":64,\"posY\":64,\"posZ\":" + std::string(model ? "0" : "80")), note(45, 12)), 1.5);
            check(at(e, hzOf(45) * 3, 0.5, 1.2) > 2 * at(e, hzOf(45) * 6, 0.5, 1.2) && at(a, hzOf(45) * 6, 0.5, 1.2) > at(a, hzOf(45) * 3, 0.5, 1.2), std::string(nm) + ": VOWEL moves it (I's is under 330 Hz)");
        }
        const auto v1 = render(song(op("FORMANT", 1, ",\"pos\":60,\"posY\":50,\"posZ\":30"), note(45, 12)), 1.5), v2 = render(song(op("FORMANT", 1, ",\"pos\":60,\"posY\":50,\"posZ\":30"), note(52, 12)), 1.5);
        const double fv = 200 * std::pow(2.0, 60.0 / 127 * 4.5);
        check(std::fabs(peakNear(v1, hzOf(45), 400, 3000) - fv) < 150 && std::fabs(peakNear(v2, hzOf(52), 400, 3000) - fv) < 200, "VOSIM: the pulses' rate is the formant, on any key (" + num(peakNear(v1, hzOf(45), 400, 3000)) + ", " + num(peakNear(v2, hzOf(52), 400, 3000)) + " for " + num(fv) + ")");
        const auto ls = render(song(op("FORMANT", 3, SMP + ",\"pos\":10,\"posY\":64,\"posZ\":0"), note(45, 20)), 2.5);
        check(rms(ls, 0.5, 1.5) > 0.005 && std::fabs(cents(pitch(ls, 0.5, 1.0), hzOf(45))) < 10, "LPC SAMPLE: the sample's formants on a buzz at the key's pitch");
        const auto src = render(song(op("SAMPLE", 0, SMP), note(57, 20)), 2.5);
        const auto band = [&](const std::vector<float>& a, double f0, double lo, double hi) { double e = 0; for (int h = 1; h * f0 < hi; ++h) if (h * f0 >= lo) { const double v = at(a, h * f0, 0.5, 1.5); e += v * v; } return e; };
        const double tiltL = band(ls, hzOf(45), 300, 1200) / (band(ls, hzOf(45), 2000, 5000) + 1e-12), tiltS = band(src, hzOf(57), 300, 1200) / (band(src, hzOf(57), 2000, 5000) + 1e-12);
        check(tiltL > 3 && tiltS > 3, "its spectrum leaning as the sample's does (the vowel's low formants over its highs: " + num(tiltL) + ", the sample " + num(tiltS) + ")");
    }

    // ---------------------------------------------------------------- CHAOS
    {
        const int n = 57;
        const auto ro = render(song(op("CHAOS", 1, ",\"pos\":0"), note(n, 28)), 2.5);
        check(std::fabs(cents(pitch(ro, 1.0, 2.0), hzOf(n))) < 100, "SPIRAL at rest: an orbit near the key's pitch (" + num(cents(pitch(ro, 1.0, 2.0), hzOf(n))) + " cents)");
        const auto lg = render(song(op("CHAOS", 2, ",\"pos\":0,\"posY\":0"), note(n, 28)), 2.5), wild = render(song(op("CHAOS", 2, ",\"pos\":127,\"posY\":0"), note(n, 28)), 2.5);
        check(std::fabs(cents(pitch(lg, 1.0, 1.5), hzOf(n))) < 5, "LOGISTIC at rest: two values in turn, a square at the key's pitch");
        const auto tonal = [&](const std::vector<float>& a) { return at(a, hzOf(n), 1.0, 2.0) / (rms(a, 1.0, 2.0) + 1e-12); };
        check(tonal(wild) < 0.3 * tonal(lg), "and at full CHAOS no pattern: the tone gone into noise (" + num(tonal(lg)) + " to " + num(tonal(wild)) + ")");
        const auto lz = render(song(op("CHAOS", 0, ",\"pos\":127"), note(n, 28)), 2.5), lz2 = render(song(op("CHAOS", 0, ",\"pos\":127"), note(n + 12, 28)), 2.5);
        const auto centroid = [&](const std::vector<float>& a) { double s = 0, w = 0; for (double f = 40; f < 6000; f *= 1.06) { const double v = at(a, f, 1.0, 1.5); s += v * f; w += v; } return s / (w + 1e-12); };
        check(centroid(lz2) > 1.3 * centroid(lz), "BUTTERFLY: stepped at the key's rate, an octave up is an octave brighter (" + num(centroid(lz)) + " to " + num(centroid(lz2)) + " Hz)");
    }

    // ---------------------------------------------------------------- 57.1 CHORUS: the unison by a ratio
    {
        const int n = 57;
        const double f = hzOf(n);
        const auto middle = [](std::string x) { x.replace(x.find("\"slop\":0"), 8, "\"slop\":0,\"width\":0"); return x; }; // (one side is measured)
        const std::string sine = "\"type\":\"OSC\",\"wave\":0,\"level\":80,\"env\":{\"a\":5,\"d\":400,\"s\":100,\"r\":200}";
        const auto one = render(song(sine, note(n, 16)), 1.5), off = render(song(sine + ",\"chorus\":0", note(n, 16)), 1.5);
        check(one == off, "CHORUS 0 is no chorus: a sound without it plays as it did");
        for (double r : { 2.01, 3.17 }) {
            const auto c = render(middle(song(sine + ",\"chorus\":" + num(r), note(n, 16))), 1.5);
            const double a0 = near(c, f, 0.5, 1.5, 0.004), a1 = near(c, f * r, 0.5, 1.5, 0.004), a2 = near(c, f * 2, 0.5, 1.5, 0.004);
            check(a0 > 0.03 && std::fabs(a1 / a0 - 1) < 0.35 && (r < 3 || a2 < 0.05 * a0), // (2.01 is too near 2 for a second's window to tell apart)
                  "CHORUS " + num(r) + " doubles one voice at the ratio, not at a harmonic: " + num(a0) + " at the note, " + num(a1) + " at x" + num(r) + ", " + num(a2) + " at x2");
        }
        // a ratio, not cents: three voices from the note to x 1.01, the same ratio on any key (the beat follows the pitch)
        const auto lo = render(song(sine + ",\"unison\":3,\"chorus\":1.01", note(45, 16)), 1.5), hi = render(song(sine + ",\"unison\":3,\"chorus\":1.01", note(69, 16)), 1.5);
        const double l1 = near(lo, hzOf(45) * 1.01, 0.5, 1.5, 0.001), h1 = near(hi, hzOf(69) * 1.01, 0.5, 1.5, 0.001), l0 = near(lo, hzOf(45), 0.5, 1.5, 0.001), h0 = near(hi, hzOf(69), 0.5, 1.5, 0.001);
        check(l1 > 0.5 * l0 && h1 > 0.5 * h0, "three voices to x1.01: the top voice is 1% over the note on any key (" + num(l1 / l0) + ", " + num(h1 / h0) + ")");
        Op o; o.type = OP_OSC; o.unison = 1; o.chorus = 2.01f;
        Op t = o; t.unison = 3;
        check(unisonOf(o) == 2 && unisonOf(t) == 3, "a single voice with CHORUS is two in the pool; a unison of three stays three");
        Op k; k.type = OP_PHYS; k.unison = 4; k.chorus = 1.5f;
        check(unisonOf(k) == 1, "a model that takes no unison takes no chorus either");
    }

    // ---------------------------------------------------------------- 57.2 the kinds' unison
    {
        const int n = 57;
        const std::string harm = ",\"partials\":[100,60,40,30,20,15,10,8,6,5,4,3,2,2,1,1],\"pos\":90,\"posY\":0";
        const auto s1 = render(song(op("SHAPER", 0, harm), note(n, 24)), 2.0), s3 = render(song(op("SHAPER", 0, harm + ",\"unison\":3,\"detune\":30"), note(n, 24)), 2.0);
        const auto wobble = [&](const std::vector<float>& a) { double lo = 1e9, hi = 0; for (double t = 0.6; t < 1.6; t += 0.04) { const double r = rms(a, t, t + 0.04); lo = std::min(lo, r); hi = std::max(hi, r); } return hi / (lo + 1e-12); };
        check(wobble(s3) > 1.5 * wobble(s1) && std::fabs(cents(pitch(s3, 0.6, 1.0), hzOf(n))) < 15, "SHAPER in unison: three copies a few cents apart beat (" + num(wobble(s1)) + " to " + num(wobble(s3)) + "), at the key's pitch");
        const auto f3 = render(song(op("FORMANT", 0, ",\"pos\":0,\"posY\":64,\"posZ\":40,\"unison\":3,\"detune\":20"), note(45, 24)), 2.0);
        double best = 0, pf = 0;
        for (double hz = 300; hz < 1200; hz += 10) { const double v = at(f3, hz, 0.5, 1.5); if (v > best) { best = v; pf = hz; } }
        check(rms(f3, 0.5, 1.5) > 0.005 && std::fabs(pf - 650) < 220, "FOF in unison: a choir of three, the vowel A's formant where it was (" + num(pf) + " Hz)");
        for (const char* m : { "0", "1", "2" }) { // SPLICE, VECTOR's sequence: in unison, still in range and the same twice
            const std::string t = std::string(m) == "0" ? "SPLICE" : "VECTOR";
            const std::string more = t == "SPLICE" ? SMP : ",\"table\":\"DRAWBARS\"";
            const std::string sg = song(op(t, t == "SPLICE" ? std::atoi(m) : 1 + std::atoi(m) % 2, more + ",\"unison\":4,\"detune\":15"), note(n, 16));
            const auto a = render(sg, 1.5), b = render(sg, 1.5);
            check(a == b && finite(a) && peak(a) < 1.2 && rms(a, 0.3, 1.0) > 2e-3, t + " in unison sounds, in range, the same twice");
        }
        const auto p1 = render(song(op("PHYS", 0, ",\"pos\":70,\"posY\":50"), note(n, 16)), 1.5), p4 = render(song(op("PHYS", 0, ",\"pos\":70,\"posY\":50,\"unison\":4,\"detune\":20"), note(n, 16)), 1.5);
        check(p1 == p4, "a model that takes no unison (a reed) plays one voice whatever its UNISON");
        const auto chor = render(song(op("SHAPER", 0, harm + ",\"chorus\":2.01"), note(n, 24)), 2.0);
        check(near(chor, hzOf(n) * 2.01, 0.6, 1.6, 0.004) > 0.3 * near(chor, hzOf(n), 0.6, 1.6, 0.004), "and a kind's CHORUS doubles it at the ratio");
    }

    // ---------------------------------------------------------------- 57.3 RELEASE VEL and PRESSURE
    {
        const std::string sine = "\"type\":\"OSC\",\"wave\":0,\"level\":80,\"env\":{\"a\":5,\"d\":400,\"s\":100,\"r\":1500}";
        const std::string toVol = "{\"src\":14,\"dst\":\"VOICE VOLUME\",\"amt\":-100}";
        const auto rnote = [](int rv) { return "{\"s\":0,\"n\":57,\"l\":8,\"v\":100,\"rv\":" + std::to_string(rv) + "}"; };
        const auto soft = render(song(sine, rnote(0), toVol), 2.5), hard = render(song(sine, rnote(127), toVol), 2.5);
        check(rms(soft, 0.2, 0.9) == rms(hard, 0.2, 0.9) && rms(hard, 1.2, 1.6) < 0.05 * rms(soft, 1.2, 1.6) && rms(soft, 1.2, 1.6) > 0.01,
              "RELEASE VEL from the sequencer (a note's rv): nothing while the key is down, then the tail as the note was let go (" + num(rms(soft, 1.2, 1.6)) + ", " + num(rms(hard, 1.2, 1.6)) + ")");
        const std::string live = song(sine, "", toVol);
        const auto up = [&](int rv) { return renderMidi(live, 2.0, [rv](int b) { std::vector<MidiEvent> e; if (b == 0) e.push_back({ 0, 0x90, 57, 100 }); if (b == blockAt(0.8)) e.push_back({ 0, 0x80, 57, uint8_t(rv) }); return e; }); };
        const auto ms = up(0), mh = up(127);
        check(rms(ms, 0.2, 0.7) > 0.01 && rms(mh, 1.0, 1.4) < 0.05 * rms(ms, 1.0, 1.4), "and from MIDI: a note-off's velocity");
        const std::string pr = song(sine, "", "{\"src\":15,\"dst\":\"VOICE VOLUME\",\"amt\":-100}");
        const auto press = [&](uint8_t st, uint8_t d1, uint8_t d2) { return renderMidi(pr, 1.6, [=](int b) { std::vector<MidiEvent> e; if (b == 0) e.push_back({ 0, 0x90, 57, 100 }); if (b == blockAt(0.6)) e.push_back({ 0, st, d1, d2 }); return e; }); };
        const auto ch = press(0xD0, 127, 0), poly = press(0xA0, 57, 127), other = press(0xA0, 60, 127);
        check(rms(ch, 0.2, 0.5) > 0.01 && rms(ch, 1.0, 1.5) < 0.05 * rms(ch, 0.2, 0.5), "PRESSURE: the channel's moves every voice");
        check(rms(poly, 1.0, 1.5) < 0.05 * rms(poly, 0.2, 0.5) && rms(other, 1.0, 1.5) > 0.8 * rms(other, 0.2, 0.5), "and a key's own moves that key's voice, not another's");
        // SLIDE (controller 74): without an MPE zone it is the track's, sent before the key or while it is down (each note's own, in a zone: s88mpe)
        const std::string sl = song(sine, "", "{\"src\":28,\"dst\":\"VOICE VOLUME\",\"amt\":-100}");
        const auto slide = [&](double when, uint8_t chan) { return renderMidi(sl, 1.6, [=](int b) { std::vector<MidiEvent> e; if (b == blockAt(when)) e.push_back({ 0, uint8_t(0xB0 | chan), 74, 127 }); if (b == 10) e.push_back({ 0, 0x90, 57, 100 }); return e; }); };
        const auto during = slide(0.6, 0), before = slide(0, 0);
        check(rms(during, 0.2, 0.5) > 0.01 && rms(during, 1.0, 1.5) < 0.05 * rms(during, 0.2, 0.5) && rms(before, 0.2, 1.5) < 0.05 * rms(during, 0.2, 0.5),
              "SLIDE: before the key and while it is down");
    }

    // ---------------------------------------------------------------- 57.7 a MIDI recording keeps how each key came up
    {
        const std::string sine = "\"type\":\"OSC\",\"wave\":0,\"level\":80,\"env\":{\"a\":5,\"d\":400,\"s\":100,\"r\":200}";
        Studio st;
        st.prepare(SR, 256);
        st.setSong(song(sine, ""));
        st.setTransport(0, 1, 0, 100);
        st.command({ Command::Play });
        std::vector<float> L(256), R(256);
        const auto blk = [&](std::vector<MidiEvent> ev) { st.engine().process(L.data(), R.data(), nullptr, 256, ev.data(), int(ev.size())); st.idle(); };
        // key 57 up at 20 (0x80), key 60 by a note-on at velocity 0 (64), key 64 up at 110 under the sustain pedal
        for (int b = 0; b < 120; ++b) {
            std::vector<MidiEvent> e;
            if (b == 2) { e.push_back({ 0, 0x90, 57, 100 }); e.push_back({ 0, 0x90, 60, 90 }); }
            if (b == 60) { e.push_back({ 0, 0x80, 57, 20 }); e.push_back({ 0, 0x90, 60, 0 }); }
            if (b == 70) { e.push_back({ 0, 0xB0, 64, 127 }); e.push_back({ 0, 0x90, 64, 80 }); }
            if (b == 90) e.push_back({ 0, 0x80, 64, 110 });
            if (b == 110) e.push_back({ 0, 0xB0, 64, 0 });
            blk(e);
        }
        std::map<int, int> rv, len;
        for (const Json& n : st.song()["tracks"][0]["patterns"][0]["notes"].items()) { rv[int(n["n"].integer(-1))] = int(n["rv"].integer(-1)); len[int(n["n"].integer(-1))] = int(n["l"].integer(0)); }
        check(rv.size() == 3 && rv[57] == 20 && rv[60] == -1 && rv[64] == 110 && len[57] > 1,
              "a MIDI recording keeps each note-off's velocity as the note's rv (20; a note-on at 0 leaves it out, 64; 110 let go under the pedal): " +
              std::to_string(rv[57]) + " " + std::to_string(rv[60]) + " " + std::to_string(rv[64]));
    }

    std::printf(failures ? "%d FAILED\n" : "all passed\n", failures);
    return failures ? 1 : 0;
}
