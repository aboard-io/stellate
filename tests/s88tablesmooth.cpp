// A TABLE operator moved through its set must not click (Paul: "when I move the morph slider on a wavetable the sound is
// glitchy"). The measure: a TABLE operator at a fixed pitch f0 (a whole number of samples P a period). Moved slowly, its
// sound is its harmonics, each slowly changing: the spectrum stays within a few Hz of k f0. A position stepped every
// control block (16 samples, 3 kHz) puts sidebands 3 kHz either side of every harmonic, and a jump (a click) spreads
// over everything: so the energy more than 25 Hz from any harmonic, against the whole (dB; 2^17 points, Hann). A
// still position is the floor. Every way of moving it: the operator's own X (a screen's slider: a new song 60 times a
// second), a TABLE X lane, an LFO (sine, triangle; square and S+H jump by design), the automorph; on a row of frames
// and on a cube (Y, Z); at four pitches; the scalar voice and the SIMD lanes (which must agree bit for bit). -v (or
// S88_TABLE_REPORT=1) prints the table.
#include "../src/stellate88/Studio.h"
#include <cmath>
#include <complex>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <chrono>
#include <fstream>
#include <sstream>
#include <string>
#include <vector>

using namespace s88;

namespace {
int failures = 0;
bool verbose = false;
void check(bool ok, const std::string& what) {
    std::printf("%s %s\n", ok ? "ok  " : "FAIL", what.c_str());
    if (!ok) ++failures;
}
constexpr double SR = 48000;
std::string readFile(const std::string& p) { std::ifstream f(p, std::ios::binary); std::stringstream s; s << f.rdbuf(); return s.str(); }

struct Case {
    std::string name, table = "BASIC SHAPES";
    int period = 256;          // samples (the pitch: 48000 / period Hz)
    std::string how;           // SLIDER, LANE, LFO, MORPH, STILL
    int lfoShape = 0, axis = 0; // the LFO's shape; the axis moved (0 X, 1 Y, 2 Z)
    bool smoothExpected = true;
};

struct Result { double G = 0, far = 0, peak = 0, rms = 0; std::vector<float> y; };

std::string opJson(const Case& c, float pos, const std::string& extra = "") {
    char b[512];
    std::snprintf(b, sizeof b, "{\"type\":\"TABLE\",\"table\":\"%s\",\"level\":100,\"fixed\":1,\"hz\":%.10g,\"pos\":%.4g,\"posY\":%.4g,\"posZ\":%.4g,"
                  "\"unison\":1,\"vel\":0,\"env\":{\"a\":1,\"d\":100,\"s\":100,\"r\":30}%s}",
                  c.table.c_str(), SR / c.period, c.axis == 0 ? pos : 40.f, c.axis == 1 ? pos : 40.f, c.axis == 2 ? pos : 40.f, extra.c_str());
    return b;
}
std::string songJson(const Case& c, float pos, const std::string& opExtra, const std::string& mods, const std::string& lanes, const std::string& lfo) {
    return "{\"v\":3,\"name\":\"T\",\"bpm\":120,\"key\":0,\"scale\":\"MINOR\",\"master\":80,\"tracks\":[{\"name\":\"A\",\"mode\":0,\"level\":100,\"pan\":0,\"follow\":\"OFF\","
           "\"patch\":{\"name\":\"P\",\"algo\":11,\"filter\":0,\"level\":90,\"slop\":0,\"width\":0,\"ops\":[" + opJson(c, pos, opExtra) + "],\"mod\":" + mods + ",\"lfo\":" + lfo + "},"
           "\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[],\"lanes\":" + lanes + "}]}],\"scenes\":[{\"id\":\"s1\",\"pats\":[0]}],\"sections\":[{\"scene\":\"s1\",\"bars\":8}],"
           "\"fx\":[{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}],"
           "\"mix\":{\"gain\":0,\"monoBass\":0,\"comp\":0,\"glue\":0,\"tape\":0,\"limiter\":0,\"bits\":24,\"dither\":0},\"machine\":{\"dac\":\"CLEAN\"}}"; // (CLEAN: the voice, not the converter)
}

std::string tj, tw;
Result run(const Case& c, bool simd, int voices) {
    Studio st; // (a fresh one: the dice from the start, as the golden renders)
    st.prepare(SR, 256);
    st.loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
    const int B = 256;
    const double secs = 4;
    const int blocks = int(secs * SR / B);
    std::string mods = "[]", lanes = "[]", opExtra;
    const std::string lfo0 = "{\"shape\":" + std::to_string(c.lfoShape) + ",\"rate\":38,\"sync\":0,\"delay\":0,\"retrig\":1,\"uni\":0}"; // ~0.2 Hz... (rate 38: 0.02 * 2^(38/127*12) Hz)
    const std::string lfo = "[" + lfo0 + ",{\"shape\":0,\"rate\":50,\"sync\":0,\"delay\":0,\"retrig\":1,\"uni\":0}]";
    float pos0 = 0;
    if (c.how == "LFO") { mods = "[{\"src\":2,\"dst\":" + std::to_string(c.axis == 0 ? 5 : c.axis == 1 ? 21 : 22) + ",\"amt\":50}]"; pos0 = 64; }
    if (c.how == "STILL") pos0 = 52;
    if (c.how == "LANE") { // 0..127 a step at a time across the bar, LOOP
        lanes = "[{\"dst\":\"" + std::string(c.axis == 0 ? "TABLE X" : c.axis == 1 ? "TABLE Y" : "TABLE Z") + "\",\"vals\":[";
        for (int k = 0; k < 16; ++k) lanes += (k ? "," : "") + std::to_string(k * 127 / 15);
        lanes += "],\"play\":\"PINGPONG\",\"on\":1}]";
        pos0 = 64; // (a lane moves it about its own: value - 64)
    }
    if (c.how == "MORPH") { pos0 = 0; opExtra = std::string(",\"morph\":{\"on\":1,\"from\":") + (c.axis ? "{\"x\":0,\"y\":0,\"z\":0}" : "0") + ",\"loop\":2,\"stages\":[" +
                                      (c.axis ? "{\"x\":127,\"y\":127,\"z\":127,\"time\":1500}" : "{\"to\":7,\"time\":1500}") + "]}"; }
    if (c.how == "MENV") { pos0 = 0; opExtra = std::string(",\"morph\":{\"on\":1,\"mode\":\"ENV\",\"env\":{\"a\":1500,\"d\":1500,\"s\":50,\"r\":300},\"depth\":100,\"axis\":\"") + "XYZ"[c.axis] + "\"}"; }
    st.setSong(songJson(c, pos0, opExtra, mods, lanes, lfo));
    st.engine().setSimd(simd);
    std::vector<float> L(B), R(B);
    st.engine().process(L.data(), R.data(), nullptr, B);
    st.idle();
    if (c.how == "LANE") st.command({ Command::Play });
    for (int v = 0; v < voices; ++v) st.command({ Command::LiveNoteOn, 0, 48 + v * 7, 100 });
    Result r;
    double sliderPos = 0, nextSwap = 0;
    for (int b = 0; b < blocks; ++b) {
        const double t = double(b) * B / SR;
        if (c.how == "SLIDER" && t >= nextSwap) { // a drag: 0 -> 127 -> 0 over the 4 s, a new song 60 times a second
            nextSwap += 1.0 / 60;
            sliderPos = 127 * (1 - std::fabs(1 - 2 * t / secs));
            st.setSong(songJson(c, float(sliderPos), opExtra, mods, lanes, lfo));
        }
        st.engine().process(L.data(), R.data(), nullptr, B);
        st.idle();
        r.y.insert(r.y.end(), L.begin(), L.end());
    }
    st.command({ Command::AllOff });
    if (c.how == "LANE") st.command({ Command::Stop });
    for (int b = 0; b < 40; ++b) { st.engine().process(L.data(), R.data(), nullptr, B); st.idle(); }
    // 2^17 points from 0.5 s, Hann; the energy away from the harmonics (more than 25 Hz from every k f0)
    const size_t N = size_t(1) << 17, a = size_t(0.5 * SR);
    std::vector<std::complex<double>> X(N);
    double yy = 0;
    for (size_t n = 0; n < N; ++n) { const double w = 0.5 - 0.5 * std::cos(2 * 3.14159265358979 * double(n) / double(N)); X[n] = r.y[a + n] * w; yy += double(r.y[a + n]) * r.y[a + n]; }
    for (size_t i = 1, j = 0; i < N; ++i) { size_t bit = N >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) std::swap(X[i], X[j]); }
    for (size_t len = 2; len <= N; len <<= 1) {
        const std::complex<double> wl = std::polar(1.0, -2 * 3.14159265358979323846 / double(len));
        for (size_t i = 0; i < N; i += len) { std::complex<double> w = 1; for (size_t k = 0; k < len / 2; ++k, w *= wl) { const auto u = X[i + k], v = X[i + k + len / 2] * w; X[i + k] = u + v; X[i + k + len / 2] = u - v; } }
    }
    const double f0 = SR / c.period, bin = SR / double(N);
    double off = 0, far = 0, all = 0;
    for (size_t k = 1; k < N / 2; ++k) {
        const double f = double(k) * bin, e = std::norm(X[k]);
        all += e;
        const double h = std::round(f / f0) * f0;
        if (std::fabs(f - h) > 25 && f < 20000) off += e;
        if (std::fabs(f - h) > 200 && f < 20000) far += e;
    }
    r.far = 10 * std::log10(std::max(1e-30, far / std::max(1e-30, all)));
    r.rms = std::sqrt(yy / double(N));
    r.G = 10 * std::log10(std::max(1e-30, off / std::max(1e-30, all)));
    r.peak = 0;
    return r;
}
} // namespace

int main(int argc, char** argv) {
    for (int i = 1; i < argc; ++i) if (!std::strcmp(argv[i], "-v")) verbose = true;
    if (std::getenv("S88_TABLE_REPORT")) verbose = true;
    std::string ui = "ui";
    for (const char* d : { "ui", "../ui", "../../ui" }) if (std::ifstream(std::string(d) + "/tables.json")) { ui = d; break; }
    tj = readFile(ui + "/tables.json"); tw = readFile(ui + "/tables.wav");
    std::vector<Case> cases;
    for (int per : { 487, 243, 61, 29 }) {
        for (const char* how : { "STILL", "SLIDER", "LANE", "MORPH" }) { Case c; c.how = how; c.period = per; c.name = std::string(how) + " X"; cases.push_back(c); }
        for (int sh : { 0, 1, 4, 6 }) { Case c; c.how = "LFO"; c.lfoShape = sh; c.period = per; c.smoothExpected = sh < 2;
            c.name = std::string("LFO ") + (sh == 0 ? "SINE" : sh == 1 ? "TRIANGLE" : sh == 4 ? "SQUARE" : "S+H") + " X"; cases.push_back(c); }
        for (int ax : { 1, 2 }) for (const char* how : { "SLIDER", "LANE" }) { Case c; c.how = how; c.table = "ANALOG CUBE"; c.axis = ax; c.period = per; c.name = std::string(how) + " cube " + (ax == 1 ? "Y" : "Z"); cases.push_back(c); }
        { Case c; c.how = "LFO"; c.table = "ANALOG CUBE"; c.axis = 1; c.period = per; c.name = "LFO SINE cube Y"; cases.push_back(c); }
        { Case c; c.how = "MORPH"; c.table = "ANALOG CUBE"; c.axis = 1; c.period = per; c.name = "MORPH cube XYZ"; cases.push_back(c); }
        { Case c; c.how = "MENV"; c.period = per; c.name = "MORPH ENV X"; cases.push_back(c); } // (14.8: MORPH as an envelope)
        { Case c; c.how = "MENV"; c.table = "ANALOG CUBE"; c.axis = 2; c.period = per; c.name = "MORPH ENV cube Z"; cases.push_back(c); }
    }
    double worstSmooth = -300, still = -300;
    bool same = true;
    std::printf("     %-18s %6s  %-7s %12s %12s\n", "how", "period", "", ">25 Hz off", ">200 Hz off");
    for (const Case& c : cases) {
        const Result a = run(c, false, 4), b = run(c, true, 4);
        same = same && a.y == b.y;
        if (verbose || !c.smoothExpected)
            std::printf("     %-18s %6d  %-7s %9.1f dB %9.1f dB%s\n", c.name.c_str(), c.period, c.smoothExpected ? "" : "(jumps)", a.G, a.far, a.y == b.y ? "" : "  scalar != SIMD");
        if (c.how == "STILL") still = std::max(still, a.G);
        else if (c.smoothExpected && c.period < 100) worstSmooth = std::max(worstSmooth, a.far); // (harmonics far enough apart)
    }
    std::printf("     still: %.1f dB away from the harmonics; the worst smooth move: %.1f dB more than 200 Hz from them\n", still, worstSmooth);
    check(same, "the SIMD lanes and the scalar voice give the same samples, every case");
    check(still < -100, "a still position repeats exactly (the measure's floor)");
    check(worstSmooth < -60, "a slider, a lane, a sine or triangle LFO, the automorph and the MORPH envelope move a TABLE (a row and a cube) without a step: under -60 dB more than 200 Hz from every harmonic (no 3 kHz zipper, no clicks)");

    // ---------------------------------------------------------------- MORPH as an envelope (roadmap 14.8)
    {
        // a note held, then let go: TABLE Z (the status, 0..127) every block, and the level (rms a block)
        struct Trace { std::vector<float> x, z, rms; };
        auto play = [&](const std::string& song, double hold, double after) {
            Studio st;
            st.prepare(SR, 256);
            st.loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
            st.setSong(song);
            std::vector<float> L(256), R(256);
            st.engine().process(L.data(), R.data(), nullptr, 256);
            st.command({ Command::LiveNoteOn, 0, 60, 100 });
            Trace tr;
            const int held = int(hold * SR / 256), all = int((hold + after) * SR / 256);
            for (int b = 0; b < all; ++b) {
                if (b == held) { Command off; off.type = Command::LiveNoteOff; off.a = 0; off.b = 60; st.command(off); }
                st.engine().process(L.data(), R.data(), nullptr, 256);
                double e = 0;
                for (float v : L) e += double(v) * v;
                tr.rms.push_back(float(std::sqrt(e / 256)));
                tr.x.push_back(st.engine().status().tablePos[0][0]); tr.z.push_back(st.engine().status().tablePos[0][2]);
            }
            return tr;
        };
        // the card presets' old wiring (the MOD ENV on TABLE Z, -100, Z at 127) and the envelope that replaced it walk Z alike
        Case c; c.table = "GRAND CUBE"; c.period = 183; c.axis = 2;
        const std::string viaRoute = songJson(c, 127, "", "[{\"src\":1,\"dst\":22,\"amt\":-100}]", "[]", "[]");
        std::string menvSong = viaRoute;
        const std::string patchKey = "\"patch\":{\"name\":\"P\",";
        menvSong.replace(menvSong.find(patchKey), patchKey.size(), patchKey + "\"menv\":{\"a\":0,\"d\":2500,\"s\":0,\"r\":300},");
        const std::string viaEnv = songJson(c, 127, ",\"morph\":{\"on\":1,\"mode\":\"ENV\",\"env\":{\"a\":0,\"d\":2500,\"s\":0,\"r\":300},\"depth\":-100,\"axis\":\"Z\"}", "[]", "[]", "[]");
        const Trace a = play(menvSong, 3, 0.5), b = play(viaEnv, 3, 0.5);
        double worst = 0;
        for (size_t i = 0; i < a.z.size(); ++i) worst = std::max(worst, double(std::fabs(a.z[i] - b.z[i])));
        std::printf("     MORPH ENV against the MOD ENV route: Z at the strike %.1f and %.1f, after 1 s %.1f and %.1f; the most they differ %.2f\n",
                    a.z[2], b.z[2], a.z[size_t(SR / 256)], b.z[size_t(SR / 256)], worst);
        check(b.z[2] < 6 && b.z[size_t(SR / 256)] > 40 && worst < 1.5, "MORPH as an envelope walks TABLE Z as the MOD ENV's route did (the card presets' old wiring)");
        // the axis and the depth: on X, half the way
        const Trace x = play(songJson(c, 0, ",\"morph\":{\"on\":1,\"mode\":\"ENV\",\"env\":{\"a\":0,\"d\":2500,\"s\":100,\"r\":300},\"depth\":50,\"axis\":\"X\"}", "[]", "[]", "[]"), 0.5, 0);
        std::printf("     MORPH ENV on X, depth 50, held: X %.1f (40 + 63.5), Z %.1f (left at 0)\n", x.x.back(), x.z.back());
        check(std::fabs(x.x.back() - 103.5f) < 2 && x.z.back() < 1, "MORPH's envelope moves its own axis, by its depth, and no other");
        // a grand piano on a cube, as a preset had it: a real sustain, the level held and the timbre held partway along TIME, then let go
        bool ok = false;
        const Json grand = Json::parse(R"json({"name":"CUBE GRAND","algo":11,"filter":0,"cut":110,"res":10,"drive":0,"grit":0,"keytrack":30,"fenv":0,"menv":{"a":5,"d":300,"s":0,"r":300},"glide":0,"glideMode":0,"accent":50,"panMode":0,"width":30,"bits":16,"rate":0,"crush":0,"age":0,"level":90,"note":60,"choke":0,"speech":{"rate":100,"size":100,"vib":30,"glide":35},"ops":[{"type":"TABLE","wave":0,"pos":56,"ratio":3,"fine":0,"fixed":0,"hz":440,"level":100,"fb":0,"unison":2,"detune":4,"pan":0,"pw":50,"bend":0,"sample":"","rrMode":1,"slice":-1,"start":0,"rev":0,"keytrack":1,"vel":75,"env":{"a":0,"d":7000,"s":35,"r":450},"table":"GRAND CUBE","morph":{"on":1,"from":0,"stages":[],"loop":0,"mode":"ENV","env":{"a":0,"d":4000,"s":45,"r":300},"depth":-100,"axis":"Z"},"damp":50,"snap":0,"choir":1,"harmony":0,"voiceType":1,"vowel":0,"cons":100,"breath":0,"posY":0,"posZ":127},{"type":"SAMPLE","wave":0,"pos":0,"ratio":3,"fine":0,"fixed":0,"hz":440,"level":45,"fb":0,"unison":1,"detune":12,"pan":0,"pw":50,"bend":0,"sample":"GRAND STRIKE","rrMode":1,"slice":-1,"start":0,"rev":0,"keytrack":1,"vel":40,"env":{"a":0,"d":60,"s":0,"r":40},"table":"","morph":{"on":0,"from":0,"stages":[],"loop":0},"damp":50,"snap":0,"choir":1,"harmony":0,"voiceType":1,"vowel":0,"cons":100,"breath":0},{"type":"OFF","wave":0,"pos":0,"ratio":3,"fine":0,"fixed":0,"hz":440,"level":100,"fb":0,"unison":1,"detune":12,"pan":0,"pw":50,"bend":0,"sample":"","rrMode":1,"slice":-1,"start":0,"rev":0,"keytrack":1,"vel":50,"env":{"a":2,"d":400,"s":80,"r":300},"table":"","morph":{"on":0,"from":0,"stages":[],"loop":0},"damp":50,"snap":0,"choir":1,"harmony":0,"voiceType":1,"vowel":0,"cons":100,"breath":0},{"type":"OFF","wave":0,"pos":0,"ratio":3,"fine":0,"fixed":0,"hz":440,"level":100,"fb":0,"unison":1,"detune":12,"pan":0,"pw":50,"bend":0,"sample":"","rrMode":1,"slice":-1,"start":0,"rev":0,"keytrack":1,"vel":50,"env":{"a":2,"d":400,"s":80,"r":300},"table":"","morph":{"on":0,"from":0,"stages":[],"loop":0},"damp":50,"snap":0,"choir":1,"harmony":0,"voiceType":1,"vowel":0,"cons":100,"breath":0}],"lfo":[{"shape":0,"rate":50,"sync":0,"delay":0,"retrig":1,"uni":0},{"shape":7,"rate":30,"sync":0,"delay":0,"retrig":1,"uni":0}],"mod":[{"src":6,"dst":"TABLE X","amt":30},{"src":5,"dst":"TABLE Y","amt":100},{"src":0,"dst":"OFF","amt":0},{"src":0,"dst":"OFF","amt":0},{"src":0,"dst":"OFF","amt":0},{"src":0,"dst":"OFF","amt":0}],"gain":4.84})json", &ok);
        Json song = Json::parse(songJson(c, 127, "", "[]", "[]", "[]"), &ok);
        song.find("tracks")->at(0).set("patch", grand);
        const Trace g = play(song.dump(), 6, 1.5);
        auto rmsAt = [&](const Trace& t, double s0, double s1) { double e = 0; int n = 0; for (size_t i = size_t(s0 * SR / 256); i < size_t(s1 * SR / 256) && i < t.rms.size(); ++i, ++n) e += double(t.rms[i]) * t.rms[i]; return std::sqrt(e / std::max(1, n)); };
        const double early = rmsAt(g, 0.05, 0.3), late = rmsAt(g, 5.5, 6), gone = rmsAt(g, 7.2, 7.5);
        const float zHeld = g.z[size_t(5.9 * SR / 256)], zGone = g.z.back();
        std::printf("     CUBE GRAND held 6 s: the level %.1f dB under the strike at 5.5 s; Z (TIME) held at %.1f of 127 (wants 127 x 0.55 = 70); let go, Z %.1f and the level %.1f dB down\n",
                    20 * std::log10(late / early), zHeld, zGone, 20 * std::log10(std::max(1e-9, gone) / early));
        check(late > early * 0.12 && std::fabs(zHeld - 69.85f) < 3, "CUBE GRAND sustains: the level held, the timbre held partway along TIME, not run out to the last frame");
        check(zGone > 120 && gone < late * 0.1, "let go, CUBE GRAND's timbre runs on to the end of TIME as it dies away");
    }
    // ---------------------------------------------------------------- four LFOs, twelve routes
    {
        auto render = [&](const std::string& mods, const std::string& lfos) {
            Studio st;
            st.prepare(SR, 256);
            st.loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
            Case c; c.period = 243;
            std::string song = songJson(c, 20, "", mods, "[]", lfos);
            st.setSong(song);
            std::vector<float> L(256), R(256), out;
            st.engine().process(L.data(), R.data(), nullptr, 256);
            st.command({ Command::LiveNoteOn, 0, 60, 100 });
            for (int b = 0; b < int(1.5 * SR / 256); ++b) { st.engine().process(L.data(), R.data(), nullptr, 256); out.insert(out.end(), L.begin(), L.end()); }
            return out;
        };
        const std::string four = "[{\"shape\":0,\"rate\":60},{\"shape\":7,\"rate\":30},{\"shape\":4,\"rate\":70},{\"shape\":0,\"rate\":40}]";
        const std::string two = "[{\"shape\":0,\"rate\":60},{\"shape\":7,\"rate\":30}]";
        auto routes = [](const std::string& last) { std::string m = "["; for (int k = 0; k < 11; ++k) m += "{\"src\":0,\"dst\":0,\"amt\":0},"; return m + last + "]"; };
        const auto none = render("[]", four), noneTwo = render("[]", two);
        const auto l3 = render(routes("{\"src\":12,\"dst\":5,\"amt\":60}"), four);  // LFO 3 (a square) on TABLE X, the twelfth route
        const auto l4 = render(routes("{\"src\":13,\"dst\":1,\"amt\":10}"), four);  // LFO 4 on PITCH
        const auto l4fast = render("[{\"src\":13,\"dst\":1,\"amt\":10},{\"src\":8,\"dst\":24,\"amt\":0},{\"src\":5,\"dst\":24,\"amt\":80}]", four); // LFO 4 RATE from VELOCITY
        check(none == noneTwo, "a patch with two LFOs plays as before (LFO 3 and 4 unrouted: not run, the dice as ever)");
        check(l3 != none && l4 != none && l4 != l3 && l4fast != l4, "LFO 3 and LFO 4 are sources (the twelfth route too), LFO 4 RATE a destination");
    }

    // ---------------------------------------------------------------- the slider's path: setValues, not a whole song
    {
        const std::string lj = readFile(ui + "/samples.json"), lw = readFile(ui + "/samples.wav");
        bool same2 = true;
        double tSong = 0, tValues = 0;
        int n = 0;
        for (const char* f : { "river.json", "band-acid-house.json", "trance-gate.json" }) {
            const std::string text = readFile(ui + "/songs/" + f);
            bool ok = false;
            Json doc = Json::parse(text, &ok);
            // edits to patches: every track's cutoff, an operator's level and X, the LFO's rate, an envelope's attack
            Json edits = Json::array();
            auto edit = [&](Json path, double v) { Json e = Json::array(); e.push(path); e.push(Json(v)); edits.push(e); };
            for (size_t t = 0; t < doc["tracks"].size(); ++t) {
                auto P = [&](std::initializer_list<Json> ks) { Json a = Json::array(); a.push(Json("tracks")); a.push(Json(int(t))); a.push(Json("patch")); for (const auto& k : ks) a.push(k); return a; };
                const Json& pj = doc["tracks"][t]["patch"];
                if (pj["cut"].isNumber()) edit(P({ Json("cut") }), 61);
                if (pj["ops"][size_t(0)]["level"].isNumber()) edit(P({ Json("ops"), Json(0), Json("level") }), 77);
                if (pj["ops"][size_t(0)]["pos"].isNumber()) edit(P({ Json("ops"), Json(0), Json("pos") }), 93);
                if (pj["ops"][size_t(1)]["env"]["a"].isNumber()) edit(P({ Json("ops"), Json(1), Json("env"), Json("a") }), 40);
                if (pj["lfo"][size_t(0)]["rate"].isNumber()) edit(P({ Json("lfo"), Json(0), Json("rate") }), 70);
            }
            Json edited = doc;
            for (const Json& e : edits.items()) {
                Json* j = &edited;
                for (const Json& k : e[size_t(0)].items()) j = k.isString() ? j->find(k.str()) : &j->at(size_t(k.integer(0)));
                *j = e[size_t(1)];
            }
            auto render = [&](bool values) {
                Studio st;
                st.prepare(SR, 256);
                st.loadLibrary(lj, reinterpret_cast<const uint8_t*>(lw.data()), lw.size());
                st.loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
                st.setSong(text);
                const auto t0 = std::chrono::steady_clock::now();
                const bool done = values ? st.setValues(edits) : st.setSong(edited.dump());
                const double ms = std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - t0).count();
                (values ? tValues : tSong) += ms;
                if (!done) same2 = false;
                st.command({ Command::Play });
                std::vector<float> L(256), R(256), out;
                for (int b = 0; b < int(2 * SR / 256); ++b) { st.engine().process(L.data(), R.data(), nullptr, 256); st.idle(); out.insert(out.end(), L.begin(), L.end()); out.insert(out.end(), R.begin(), R.end()); }
                if (values && st.song().dump() != edited.dump()) same2 = false;
                return out;
            };
            if (render(false) != render(true)) { same2 = false; std::printf("     %s: setValues and setSong differ\n", f); }
            ++n;
        }
        std::printf("     an edit to patches (every track's cutoff, X, level, an attack, the LFO rate): setValues %.2f ms, setSong %.2f ms (mean of %d songs)\n", tValues / n, tSong / n, n);
        check(same2, "setValues (an edit to patches) plays exactly as setSong of the edited song, and leaves the same document");
        { // status.playPos: RIVER playing, the sample and table operators' places, moving
            Studio st;
            st.prepare(SR, 256);
            st.loadLibrary(lj, reinterpret_cast<const uint8_t*>(lw.data()), lw.size());
            st.loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
            st.setSong(readFile(ui + "/songs/river.json"));
            st.command({ Command::Play });
            std::vector<float> L(256), R(256);
            auto runFor = [&](double secs) { for (int b = 0; b < int(secs * SR / 256); ++b) { st.engine().process(L.data(), R.data(), nullptr, 256); st.idle(); } };
            runFor(6);
            bool ok = false;
            const Json a = Json::parse(st.statusJson(false), &ok);
            runFor(0.1);
            const Json b = Json::parse(st.statusJson(false), &ok);
            int samples = 0, tables = 0, moved = 0, sane = 1;
            for (size_t t = 0; t < a["playPos"].size(); ++t)
                for (size_t m = 0; m < a["playPos"][t].size(); ++m) {
                    const Json& e = a["playPos"][t][m];
                    const double pos = e["pos"].num(-1);
                    if (pos < 0 || pos > 1) sane = 0;
                    if (e["kind"].str("") == "SAMPLE") { ++samples; if (e["sample"].str("").empty()) sane = 0; }
                    if (e["kind"].str("") == "TABLE") ++tables;
                    const Json& f = b["playPos"][t][m];
                    if (f["op"].integer(-1) == e["op"].integer(-2) && f["voice"].integer(-1) == e["voice"].integer(-2) && f["pos"].num(-1) != pos) ++moved;
                }
            std::printf("     RIVER at 6 s: %d sample and %d table play positions, %d moved in 0.1 s\n", samples, tables, moved);
            check(sane && samples > 0 && tables > 0 && moved > 0, "status.playPos: each sounding voice's SAMPLE (named, 0..1 through its zone, the loop) and TABLE operators, moving");
        }
        Studio st;
        st.prepare(SR, 256);
        st.setSong(readFile(ui + "/songs/river.json"));
        const Json bad = Json::parse("[[[\"tracks\",0,\"patch\",\"nope\"],3]]");
        check(!st.setValues(bad), "setValues refuses a path that is not in the song");
    }

    std::printf("%s\n", failures ? "STELLATE 88 TABLE SMOOTHNESS TEST FAILED" : "STELLATE 88 TABLE SMOOTHNESS TEST PASSED");
    return failures ? 1 : 0;
}
