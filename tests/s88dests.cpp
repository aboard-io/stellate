// Everything modulatable (docs/STELLATE88.md 15), generated from the destination table itself: for every destination,
// a patch where it can be heard (what its `need` says: an operator type, a cube, a routed LFO, the inserts ...), then
// a route to it (from VELOCITY, either way) and a lane on it, each against the same song without: the sound must move.
// Also: an older song's numeric destinations read as their names, a route to a general destination glides (no zipper:
// pitch, cutoff, an insert's rate, the EQ), and a patch without general destinations costs what it did.
#include "../src/stellate88/Dests.h"
#include "../src/stellate88/Studio.h"
#include <chrono>
#include <cmath>
#include <cstdlib>
#include <complex>
#include <cstdio>
#include <fstream>
#include <sstream>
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
std::string readFile(const std::string& p) { std::ifstream f(p, std::ios::binary); std::stringstream s; s << f.rdbuf(); return s.str(); }
std::string lj, lw, tj, tw;

std::string q(const std::string& s) { return "\"" + s + "\""; }

struct LabInfo { int type; const char* name; int stride, count, sources, matrix; };
const LabInfo LABS[] = {
    { INS_FUZZLAB, "FUZZLAB", 7, 4, 37, 60 },
    { INS_FILTERLAB, "FILTERLAB", 7, 2, 23, 46 },
    { INS_LIMITLAB, "LIMITLAB", 7, 3, 30, 53 },
    { INS_FREQLAB, "FREQLAB", 10, 8, 89, 112 },
    { INS_DELAYLAB, "DELAYLAB", 5, 16, 89, 112 },
    { INS_VERBLAB, "VERBLAB", 5, 8, 54, 77 },
    { INS_MODLAB, "MODLAB", 10, 8, 89, 112 },
    { INS_PITCHLAB, "PITCHLAB", 9, 8, 81, 104 },
    { INS_BEATLAB, "BEATLAB", 7, 8, 65, 88 },
};
bool labContinuousAnywhere(int q) {
    for (const auto& L : LABS) if (q < insertKnobs(L.type) && !lab::steps(L.type, q)) return true;
    return false;
}
std::string labInsertFor(int q) {
    const LabInfo* pick = nullptr;
    int kind = 0; // 1 = matrix depth, 2 = source, 3 = part, 4 = extra
    for (const auto& L : LABS) if (q >= L.matrix && q < L.matrix + 96 && (q - L.matrix) % 3 == 2 && !lab::steps(L.type, q)) { pick = &L; kind = 1; break; }
    if (!pick) for (const auto& L : LABS) if (q >= L.sources && q < L.matrix && q - L.sources != 13 && q - L.sources != 15 && !lab::steps(L.type, q)) { pick = &L; kind = 2; break; }
    if (!pick) for (const auto& L : LABS) if (q < L.sources && !lab::steps(L.type, q)) { pick = &L; kind = 3; break; }
    if (!pick) for (const auto& L : LABS) if (q >= 185 && L.type == INS_BEATLAB && q < insertKnobs(L.type) && !lab::steps(L.type, q)) { pick = &L; kind = 4; break; }
    if (!pick) for (const auto& L : LABS) if (q < insertKnobs(L.type) && !lab::steps(L.type, q)) { pick = &L; kind = 4; break; }
    if (!pick) return "{\"type\":\"FUZZLAB\",\"p\":[50,50,50,50],\"mix\":80}";
    const int n = insertKnobs(pick->type);
    std::vector<float> p(static_cast<size_t>(n));
    for (int i = 0; i < n; ++i) p[size_t(i)] = lab::start(pick->type, i);
    std::string extraJson;
    if (kind == 1) {
        p[size_t(q - 2)] = 1; p[size_t(q - 1)] = 0; p[size_t(q)] = 75;
        if (pick->type == INS_FREQLAB) { p[9] = 8; p[12] = 75; }
    } else if (kind == 2) {
        const int off = q - pick->sources;
        if (off < 18) {
            const int src = off < 12 ? 1 + off / 3 : off < 16 ? 5 + (off - 12) / 2 : 7;
            p[size_t(pick->matrix)] = float(src);
            p[size_t(pick->matrix + 1)] = 0;
            p[size_t(pick->matrix + 2)] = 100;
            if (pick->type == INS_FREQLAB) { p[9] = 8; p[12] = 75; }
        }
    } else if (kind == 3) {
        if (pick->type == INS_FUZZLAB) {
            for (int i = 0; i < 4; ++i) { const int b = 9 + 7 * i; p[size_t(b)] = 10; p[size_t(b + 2)] = 60; p[size_t(b + 3)] = 60; p[size_t(b + 4)] = 60; p[size_t(b + 5)] = 50; p[size_t(b + 6)] = 80; }
        } else if (pick->type == INS_FREQLAB) {
            for (int i = 0; i < 8; ++i) { const int b = 9 + 10 * i; p[size_t(b)] = 8; p[size_t(b + 2)] = 20.f + 9.f * i; p[size_t(b + 3)] = 75; p[size_t(b + 4)] = 40; p[size_t(b + 5)] = 20; p[size_t(b + 6)] = 80; p[size_t(b + 7)] = 40; p[size_t(b + 8)] = 50; }
        } else if (pick->type == INS_DELAYLAB) {
            const int tap = (q - 9) / 5;
            if (tap >= 0 && tap < 16) { const int b = 9 + 5 * tap; p[size_t(b)] = 100; p[size_t(b + 1)] = 70; p[size_t(b + 2)] = 25; p[size_t(b + 3)] = 80; }
        } else if (pick->type == INS_MODLAB) {
            const int st = (q - 9) / 10;
            if (st >= 0 && st < 8) { const int b = 9 + 10 * st; p[size_t(b)] = 10; p[size_t(b + 9)] = 100; }
        } else if (pick->type == INS_PITCHLAB) {
            const int st = (q - 9) / 9;
            if (st >= 0 && st < 8) { const int b = 9 + 9 * st; p[size_t(b)] = 12; p[size_t(b + 8)] = 100; }
        }
    } else if (kind == 4) {
        if (pick->type == INS_FUZZLAB) { p[157] = 50; p[158] = 50; }
        else if (pick->type == INS_LIMITLAB) { p[150] = 100; p[151] = 40; }
        else if (pick->type == INS_DELAYLAB) { p[211] = 50; p[212] = 50; }
        else if (pick->type == INS_PITCHLAB) { p[9] = 12; p[213] = 50; p[215] = 50; p[216] = 50; }
        else if (pick->type == INS_BEATLAB) {
            p[4] = 25; p[5] = 100; // mode 1 (always), 32 slices
            if (q >= 185 && q < 217) {
                const int seam = q - 185;
                p[9] = 100.f / 12.f; p[10] = float(seam) * 100.f / 31.f;
                p[16] = 200.f / 12.f;
            } else if (q >= 217 && q < 224) {
                static const int IDS[7] = { 3, 8, 7, 6, 10, 11, 12 };
                const int lane = q - 217;
                p[9] = float(IDS[lane]) * 100.f / 12.f; p[10] = 80;
                p[size_t(q)] = 40;
                std::string rows = "[";
                for (int r = 0; r < 7; ++r) rows += std::string(r ? "," : "") + "\"100 0 80 10 90 20 70 30 60 40 50 90 10 80 20 70\"";
                rows += ",\"\"]";
                extraJson = ",\"rows\":" + rows;
            }
        }
    }
    std::string out = std::string("{\"type\":\"") + pick->name + "\",\"p\":[";
    for (int i = 0; i < n; ++i) {
        if (i) out += ',';
        char b[32]; std::snprintf(b, sizeof b, "%.4g", double(p[size_t(i)]));
        out += b;
    }
    out += "],\"mix\":80" + extraJson + "}";
    return out;
}

// a song in which d can be heard; route: the test's route ("" none); lane: a lane on d ("" none)
std::string songFor(const DestDef& d, const std::string& route, const std::string& lane) {
    // (TRACK WIDTH is heard on a stereo part: a unison spread across the field)
    const std::string& need = d.id == "TRACK WIDTH" ? std::string("UNISON") : d.need;
    std::string op = "{\"type\":\"OSC\",\"wave\":2,\"level\":70,\"env\":{\"a\":5,\"d\":300,\"s\":80,\"r\":120}}";
    if (need == "FIXED") op = "{\"type\":\"OSC\",\"wave\":2,\"fixed\":1,\"hz\":220,\"level\":70}";
    if (need == "FM") op = "{\"type\":\"FM\",\"fb\":40,\"level\":70}";
    if (need == "UNISON") op = "{\"type\":\"OSC\",\"wave\":2,\"unison\":3,\"detune\":20,\"level\":70}";
    if (need == "PULSE") op = "{\"type\":\"OSC\",\"wave\":3,\"pw\":30,\"level\":70}";
    if (need == "TABLE") op = "{\"type\":\"TABLE\",\"table\":\"BASIC SHAPES\",\"pos\":40,\"level\":70}";
    if (need == "CUBE") op = "{\"type\":\"TABLE\",\"table\":\"ANALOG CUBE\",\"pos\":40,\"posY\":40,\"posZ\":40,\"level\":70}";
    if (need == "SAMPLE") op = "{\"type\":\"SAMPLE\",\"sample\":\"GRAND PIANO\",\"level\":70,\"keytrack\":1}";
    if (need == "VOICE" || need == "SING") op = "{\"type\":\"VOICE\",\"engine\":0,\"level\":90}";
    if (need == "CHOIR") op = "{\"type\":\"VOICE\",\"engine\":0,\"level\":90,\"choir\":4,\"harmony\":3,\"just\":40}"; // (a choir in a triad)
    if (need == "WHISTLE") op = "{\"type\":\"VOICE\",\"engine\":0,\"level\":90,\"whistle\":80}";
    if (need == "PLUCK") op = "{\"type\":\"PLUCK\",\"level\":90,\"damp\":40}";
    if (need == "DRUM" || need == "DRUMS") op = "{\"type\":\"DRUM\",\"level\":90,\"snap\":40}";
    if (need == "NOISE") op = "{\"type\":\"OSC\",\"wave\":34,\"dens\":30,\"level\":70}"; // (section 31: VELVET's DENSITY)
    if (need == "RACK") op = "{\"type\":\"TABLE\",\"live\":1,\"table\":\"R\",\"level\":70}"; // (a rack's twelve: a LIVE design whose level is their sum)
    if (need == "PMOD") op = "{\"type\":\"OSC\",\"wave\":2,\"level\":70,\"pmod\":60}";
    std::string ins0;
    std::string routes = "[";
    if (need == "MENV") routes += "{\"src\":1,\"dst\":\"CUTOFF\",\"amt\":70},";
    if (need.rfind("LFO", 0) == 0) { const int k = need[3] - '1'; const int src[4] = { 2, 3, 12, 13 }; routes += "{\"src\":" + std::to_string(src[k]) + ",\"dst\":\"PITCH\",\"amt\":15},"; }
    if (need == "PMOD") routes += "{\"src\":2,\"dst\":\"PITCH\",\"amt\":15},"; // (an operator's PITCH MOD scales the voice's pitch routes)
    // an LFO's GLIDE: that LFO a GLIDE S&H (section 31); Y/Z: a cube LFO (shape 13)
    const int glideLfo = need.size() == 5 && need.rfind("LFO", 0) == 0 && need[4] == 'G' ? need[3] - '1' : -1;
    const int cubeLfo = d.field == F_LFO_Y || d.field == F_LFO_Z ? d.op : -1;
    std::string lfos;
    for (int k = 0; k < 4; ++k) lfos += std::string(k ? "," : "") + (k == glideLfo ? "{\"shape\":12,\"rate\":90,\"glide\":50}" : k == cubeLfo ? "{\"shape\":13,\"table\":\"ANALOG CUBE\",\"pos\":40,\"posY\":40,\"posZ\":40,\"rate\":70}" : "{\"shape\":0,\"rate\":70}");
    routes += route.empty() ? "{\"src\":0,\"dst\":\"OFF\",\"amt\":0}" : route;
    routes += "]";
    const bool mono = need == "GLIDE";
    // the singer sings its first VOICE operator: an operator's own VOWEL, CONSONANTS, BREATH need it to be that one
    std::string ops = op + "," + op + "," + op + "," + op;
    if (need == "VOICE" || need == "SING" || need == "CHOIR" || need == "WHISTLE") { const int k = d.group.rfind("OP ", 0) == 0 ? d.op : 0; ops.clear(); for (int i = 0; i < 4; ++i) ops += std::string(i ? "," : "") + (i == k ? op : "{\"type\":\"OFF\"}"); }
    const std::string algo = need == "FM" ? "0" : "11"; // (FM AMOUNT: operators that modulate each other)
    const std::string patch = "{\"name\":\"P\",\"algo\":" + algo + ",\"filter\":" + std::string(need == "SHAPE" ? "16" : "1") + ",\"cut\":80,\"res\":20,\"level\":90,\"slop\":15,\"glide\":" + std::string(mono ? "80" : "0") +
                              ",\"menv\":{\"a\":50,\"d\":200,\"s\":30,\"r\":200},\"ops\":[" + ops + "],"
                              + std::string(need == "FILTER2" ? "\"filter2\":" + std::string(d.id == "FILTER 2 SHAPE" ? "16" : "1") + ",\"cut2\":80,\"res2\":20,\"drive\":30," : "") +
                              "\"lfo\":[" + lfos + "],\"mod\":" + routes +
                              (need == "DRIVER" ? ",\"drv\":{\"rate\":0,\"vib\":{\"depth\":40,\"speed\":8,\"delay\":5},\"porta\":30,\"arp\":{\"rows\":[{\"t\":2,\"v\":0},{\"t\":2,\"v\":7},{\"c\":1,\"v\":0}]}}" : "") + (need == "MATRIX" ? ",\"n9Mat\":[[0,1,1,30],[0,2,1,30],[0,3,1,30],[1,0,1,30],[1,2,1,30],[1,3,1,30],[2,0,1,30],[2,1,1,30],[2,3,1,30],[3,0,1,30],[3,1,1,30],[3,2,1,30]]" : "") + "}";
    std::string notes;
    const int ns[4] = { 48, 55, 60, 52 };
    const bool drums = need == "DRUMS"; // (a pad strip's: a DRUMS track, each pad struck in turn, section 35)
    // (two pads a step; the first two again, as a route reaches a pad the block after its first hit, and a TONE is mostly the strike)
    if (drums) for (int k = 0; k < 18; ++k) notes += std::string(k ? "," : "") + "{\"s\":" + std::to_string(k / 2) + ",\"n\":" + std::to_string(k % 16) + ",\"l\":1,\"v\":100}";
    else for (int k = 0; k < 4; ++k) notes += std::string(k ? "," : "") + "{\"s\":" + std::to_string(k * 4) + ",\"n\":" + std::to_string(ns[k]) + ",\"l\":" + (mono ? "5" : "3") + ",\"v\":100,\"a\":1}";
    std::string lanes = "[]";
    if (!lane.empty()) {
        lanes = "[{\"dst\":" + q(lane) + ",\"vals\":[";
        for (int k = 0; k < 16; ++k) lanes += std::string(k ? "," : "") + std::to_string(k < 8 ? 10 : 120);
        lanes += "],\"play\":\"LOOP\",\"on\":1}]";
    }
    if (need == "KEY") ins0 = ",\"inserts\":[{\"type\":\"LIMITLAB\",\"p\":[15,90,5,30],\"mix\":100,\"keyHp\":40},{\"type\":\"LIMITLAB\",\"p\":[15,90,5,30],\"mix\":100,\"keyHp\":40},{\"type\":\"LIMITLAB\",\"p\":[15,90,5,30],\"mix\":100,\"keyHp\":40}]";
    std::string kit;
    if (drums) { kit = ",\"kit\":["; for (int k = 0; k < 16; ++k) kit += std::string(k ? "," : "") + patch; kit += "]"; }
    // (PLACE's three, section 67: heard with the track placed, PHONES, a few metres off)
    if (d.field == F_T_PLACE) ins0 = ",\"place\":{\"render\":\"PHONES\",\"az\":30,\"el\":10,\"dist\":4}";
    // (THE STAGE's: heard with the track, every bus or every drum standing on it)
    const bool staged = d.field == F_T_STAGE || d.field == F_T_BUSPLACE || d.field == F_T_PADDEPTH;
    const std::string depth = staged && d.field != F_T_BUSPLACE ? ",\"depth\":30" : "", stage = staged ? ",\"stage\":{\"on\":1}" : "";
    if (d.field == F_T_PADDEPTH) for (size_t at = 0; (at = kit.find("{\"name\":\"P\",", at)) != std::string::npos; at += 8) kit.insert(at + 1, "\"strip\":{\"depth\":30},");
    // (the vector pad's two: heard with the pad on, off its middle; Neural9)
    const std::string vec = d.id.rfind("VEC ", 0) == 0 ? ",\"vecOn\":1,\"vecX\":30,\"vecY\":30" : "";
    // (spec 73: a USER insert's P5..P16, heard through a program whose level is the twelve knobs' sum)
    std::string micro, sum = "[\"KADD\",8,128,129]";
    for (int k = 130; k < 140; ++k) sum += ",[\"KADD\",8,8," + std::to_string(k) + "]";
    sum += ",[\"KMULI\",8,8,0,0.16666],[\"BMULK\",0,0,8],[\"BMULK\",1,1,8]";
    if (need == "USER") {
        micro = ",\"micro\":[{\"mc\":4,\"name\":\"K\",\"code\":[" + sum + "]}]";
        ins0 = ",\"inserts\":[{\"type\":\"USER\",\"prog\":0,\"mix\":100},{\"type\":\"USER\",\"prog\":0,\"mix\":100},{\"type\":\"USER\",\"prog\":0,\"mix\":100}]";
    }
    std::string tables;
    if (need == "RACK") {
        micro = ",\"micro\":[{\"mc\":4,\"name\":\"R\",\"tool\":\"VOICE\",\"lines\":[],\"init\":[],\"code\":[],\"gain\":1,\"wave\":{\"mc\":4,\"name\":\"R\",\"lines\":[],\"init\":[],\"code\":[" + sum + "]}}]";
        tables = ",\"tables\":[{\"name\":\"R\",\"frames\":[\"" + std::string(342, 'f') + "==\"],\"design\":0}]";
    }
    // every bus the song can have, each with an effect on it that is heard. (An echo's TIME, its P1, is heard free, not synced)
    std::string buses = "[", sends = "[";
    for (int k = 0; k < numBuses; ++k) {
        static const char* const FX[3] = { "VERBLAB", "DELAYLAB", "MODLAB" };
        const bool timed = d.field == F_T_BUSPLACE || d.id == std::string("FX ") + char('A' + k) + " P1";
        buses += std::string(k ? "," : "") + "{\"level\":80" + (d.field == F_T_BUSPLACE ? ",\"depth\":30" : "") + ",\"inserts\":[{\"type\":" + q(FX[k % 3]) + ",\"mix\":100" + (timed ? ",\"sync\":0" : "") + "}]}";
        sends += k ? ",30" : "30";
    }
    buses += "]"; sends += "]";
    std::string oneIns = d.field == F_T_INS && d.sub >= 16 ? labInsertFor(d.sub) : "{\"type\":\"FUZZLAB\",\"p\":[50,50,50,50],\"mix\":80}";
    std::string ins = !ins0.empty() ? ins0 : !kit.empty() ? kit : need == "INSERT" ? ",\"inserts\":[" + oneIns + "," + oneIns + "," + oneIns + "]" : "";
    return "{\"v\":5,\"name\":\"D\",\"bpm\":120,\"key\":0,\"scale\":\"MINOR\",\"master\":80" + micro + tables + stage + ",\"tracks\":[{\"name\":\"A\",\"mode\":" + std::string(drums ? "3" : mono ? "1" : "0") +
           ",\"level\":80,\"pan\":0,\"sends\":" + sends + ",\"eq\":{\"on\":1,\"mid\":96},\"follow\":\"OFF\",\"lyric\":\"sa ta ka fa\",\"patch\":" + patch + ins + vec + depth +
           ",\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[" + notes + "],\"lanes\":" + lanes + "}]}],\"scenes\":[{\"id\":\"s1\",\"pats\":[0]}],"
           "\"sections\":[{\"scene\":\"s1\",\"bars\":4}],\"buses\":" + buses + "}";
}

std::vector<float> render(const std::string& song, double secs = 1.6, bool simd = true) {
    Studio st;
    st.prepare(SR, 256);
    st.loadLibrary(lj, reinterpret_cast<const uint8_t*>(lw.data()), lw.size());
    st.loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
    st.setSong(song);
    st.engine().setSimd(simd);
    st.command({ Command::Play });
    std::vector<float> L(256), R(256), out;
    for (int b = 0; b < int(secs * SR / 256); ++b) { st.engine().process(L.data(), R.data(), nullptr, 256); st.idle(); out.insert(out.end(), L.begin(), L.end()); out.insert(out.end(), R.begin(), R.end()); }
    return out;
}
double diff(const std::vector<float>& a, const std::vector<float>& b) {
    double m = 0;
    for (size_t i = 0; i < a.size() && i < b.size(); ++i) m = std::max(m, double(std::fabs(a[i] - b[i])));
    return m;
}
} // namespace

// s88dests             every check, every destination
// s88dests part K N    the destinations i with i % N == K in the two long loops (a route and a lane on each; the SIMD
//                      lanes against the scalar voice), and the rest only in part 0: ctest runs the parts side by side
// s88dests only TEXT   the destinations of one need (STAGE) or with this in their names, and no more
int main(int argc, char** argv) {
    const int partN = argc > 3 && std::string(argv[1]) == "part" ? std::max(1, std::atoi(argv[3])) : 1, partK = partN > 1 ? std::atoi(argv[2]) % partN : 0;
    const std::string only = argc > 2 && std::string(argv[1]) == "only" ? argv[2] : "";
    const auto mine = [&](size_t i) { if (!only.empty()) return dests()[i].need == only || dests()[i].id.find(only) != std::string::npos; return int(i % size_t(partN)) == partK; };
    const std::string partOf = partN > 1 ? " (part " + std::to_string(partK + 1) + " of " + std::to_string(partN) + ")" : "";
    std::string ui = "ui";
    for (const char* d : { "ui", "../ui", "../../ui" }) if (std::ifstream(std::string(d) + "/tables.json")) { ui = d; break; }
    lj = readFile(ui + "/samples.json"); lw = readFile(ui + "/samples.wav"); tj = readFile(ui + "/tables.json"); tw = readFile(ui + "/tables.wav");
    const auto& D = dests();
    // Do not let a change to lab::steps silently remove a destination
    // from both audio tests. Only these zero-based choices are discrete
    // in every Lab that has them (P10 is also tested on USER).
    std::vector<int> choices;
    for (int q = 0; q < insertCapacity; ++q) if (!labContinuousAnywhere(q)) choices.push_back(q);
    check(choices == std::vector<int>{9,161,164,167,170,173,176,179,182,224,225,226,227,228},
          "all 215 continuous Lab positions retain route and lane coverage");
    // ---------------------------------------------------------------- every destination: a route and a lane move the sound
    {
        int routed = 0, laned = 0, pads = 0, mineN = 0, minePads = 0;
        std::string deaf, deafLane;
        for (size_t i = 1; i < D.size(); ++i) {
            const DestDef& d = D[i];
            if (d.field == F_T_PADMUTE) { ++pads; minePads += mine(i); continue; } // (a drum pad's mute: a lane on a DRUMS track, tests/s88padmute.cpp)
            if (d.field == F_T_INS && d.sub >= 16 && !labContinuousAnywhere(d.sub)) continue; // (discrete Lab choices are not modulated: Process.cpp)
            if (!mine(i)) continue;
            ++mineN;
            const auto none = render(songFor(d, "", ""));
            const auto heard = [&](const std::vector<float>& with) { return diff(none, with) > 1e-4; };
            bool moved = false;
            for (int amt : { 60, -60 }) {
                const auto with = render(songFor(d, "{\"src\":5,\"dst\":" + q(d.id) + ",\"amt\":" + std::to_string(amt) + "}", ""));
                if (heard(with)) { moved = true; break; }
            }
            if (moved) ++routed; else deaf += " " + d.id + ",";
            const auto ln = render(songFor(d, "", d.id));
            if (heard(ln)) ++laned; else deafLane += " " + d.id + ",";
        }
        std::printf("     %d destinations%s: %d moved by a route, %d by a lane\n", mineN, partOf.c_str(), routed, laned);
        if (!deaf.empty()) std::printf("     not moved by a route:%s\n", deaf.c_str());
        if (!deafLane.empty()) std::printf("     not moved by a lane:%s\n", deafLane.c_str());
        check(routed == mineN && mineN + minePads > 0, "every destination (M.DESTS) can be reached by a route and moves the sound (the pads' mutes: by a lane)" + partOf);
        check(laned == mineN, "every destination can be reached by a lane and moves the sound" + partOf);
        check(pads == maxPads, "PAD 1 MUTE .. PAD 16 MUTE: a destination a pad");
    }
    if (!only.empty()) return failures ? 1 : 0;
    // ---------------------------------------------------------------- an older song's numbers are the names they always were
    {
        bool ok = true;
        for (int n = 1; n < numModDsts; ++n) {
            const int k = destOfNumber(n);
            ok = ok && k > 0 && D[size_t(k)].code == n;
        }
        const DestDef& c = D[size_t(destIndex("CUTOFF"))];
        const std::string a = songFor(c, "{\"src\":5,\"dst\":2,\"amt\":40}", ""), b = songFor(c, "{\"src\":5,\"dst\":\"CUTOFF\",\"amt\":40}", "");
        check(ok && render(a) == render(b), "an old numeric destination (2) plays exactly as its name (CUTOFF); every old number has its entry");
    }
    // ---------------------------------------------------------------- the scalar voice and the SIMD lanes: the same
    {
        // chords (three voices at once, so the lanes are used): each destination's voices as four at a time and one at a time
        bool same = true;
        int n = 0;
        for (size_t i = 1; i < D.size(); ++i) {
            const DestDef& d = D[i];
            if (d.scope != DS_VOICE || d.code || !mine(i)) continue;
            std::string s = songFor(d, "{\"src\":2,\"dst\":" + q(d.id) + ",\"amt\":50}", "");
            for (const char* add : { ",{\"s\":0,\"n\":64,\"l\":3,\"v\":90}", ",{\"s\":0,\"n\":67,\"l\":3,\"v\":80}", ",{\"s\":8,\"n\":72,\"l\":3,\"v\":70}" }) {
                const size_t at = s.find("],\"lanes\"");
                s.insert(at, add);
            }
            if (render(s, 1.2, true) != render(s, 1.2, false)) { same = false; std::printf("     %s: the SIMD engine and the scalar voice differ\n", d.id.c_str()); }
            ++n;
        }
        check(same, "every general voice destination, in chords: the SIMD engine and the scalar voice play the same samples (" + std::to_string(n) + " destinations)" + partOf);
    }
    if (partK != 0) { std::printf("%s\n", failures ? "STELLATE 88 DESTINATIONS TEST FAILED" : "STELLATE 88 DESTINATIONS TEST PASSED"); return failures ? 1 : 0; } // (the rest: part 0's)
    // ---------------------------------------------------------------- no zipper: a slow LFO on general destinations
    {
        // a sine at 1500 Hz (32 samples a period), the filter open, no effects; a 0.5 Hz LFO on the destination. A
        // destination stepped every control block puts sidebands 3 kHz from every harmonic: the energy more than 300 Hz
        // from any harmonic, against the whole (dB), moving and still
        std::string insert = "{\"type\":\"FUZZLAB\",\"p\":[20,90,0,60],\"mix\":60}";
        auto far = [&](const std::string& id, int amt) {
            const std::string op = "{\"type\":\"OSC\",\"wave\":0,\"fixed\":1,\"hz\":1500,\"level\":90,\"fb\":10,\"env\":{\"a\":5,\"d\":300,\"s\":90,\"r\":120}}";
            const std::string s = "{\"v\":5,\"name\":\"Z\",\"bpm\":120,\"key\":0,\"scale\":\"MINOR\",\"master\":80,\"tracks\":[{\"name\":\"A\",\"mode\":0,\"level\":80,\"follow\":\"OFF\","
                                  "\"eq\":{\"on\":1,\"high\":90},\"inserts\":[" + insert + "],"
                                  "\"patch\":{\"name\":\"P\",\"algo\":11,\"filter\":0,\"level\":90,\"slop\":0,\"width\":0,\"ops\":[" + op + "],"
                                  "\"lfo\":[{\"shape\":0,\"rate\":42}],\"mod\":[{\"src\":2,\"dst\":" + q(id) + ",\"amt\":" + std::to_string(amt) + "}]},"
                                  "\"patterns\":[{\"name\":\"A\",\"len\":64,\"notes\":[{\"s\":0,\"n\":60,\"l\":64,\"v\":100}],\"lanes\":[]}]}],"
                                  "\"scenes\":[{\"id\":\"s1\",\"pats\":[0]}],\"sections\":[{\"scene\":\"s1\",\"bars\":8}],\"buses\":[],"
                                  "\"mix\":{\"comp\":0,\"glue\":0,\"tape\":0,\"limiter\":0,\"bits\":24,\"dither\":0,\"monoBass\":0}}";
            const auto y = render(s, 3.2);
            { double e = 0; for (float v : y) e += double(v) * v; if (std::getenv("S88_DEBUG")) std::printf("     (%s: rms %.4g)\n", id.c_str(), std::sqrt(e / double(y.size()))); }
            const size_t N = size_t(1) << 16, a0 = size_t(0.4 * SR);
            std::vector<std::complex<double>> X(N);
            for (size_t i = 0; i < N; ++i) X[i] = double(y[((a0 + i) / 256) * 512 + (a0 + i) % 256]) * (0.5 - 0.5 * std::cos(2 * 3.14159265358979 * double(i) / double(N)));
            for (size_t i = 1, j = 0; i < N; ++i) { size_t bit = N >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) std::swap(X[i], X[j]); }
            for (size_t len = 2; len <= N; len <<= 1) {
                const std::complex<double> wl = std::polar(1.0, -2 * 3.14159265358979323846 / double(len));
                for (size_t i = 0; i < N; i += len) { std::complex<double> w = 1; for (size_t k = 0; k < len / 2; ++k, w *= wl) { const auto u = X[i + k], v = X[i + k + len / 2] * w; X[i + k] = u + v; X[i + k + len / 2] = u - v; } }
            }
            double off = 0, all = 0;
            for (size_t k = 1; k < N / 2; ++k) {
                const double f = double(k) * SR / double(N), e = std::norm(X[k]);
                all += e;
                if (std::fabs(f - std::round(f / 1500) * 1500) > 300 && f < 20000) off += e;
            }
            return 10 * std::log10(std::max(1e-30, off / std::max(1e-30, all)));
        };
        bool ok = true;
        const double still = far("OP A FB", 0);
        for (const char* id : { "OP A FB", "OP A ENV S", "PATCH LEVEL", "OP A PW", "INSERT 1 P1", "INSERT 1 MIX", "EQ HIGH", "LEVEL" }) {
            const double m = far(id, std::string(id) == "OP A FB" ? 8 : 30);
            std::printf("     %-12s moved by a 0.5 Hz LFO: %.1f dB more than 300 Hz from the harmonics (still: %.1f dB)\n", id, m, still);
            ok = ok && m < -60;
        }
        check(ok, "a slow LFO on a general destination (an operator's feedback and envelope; the patch's level; an insert; the EQ; the strip) adds no zipper: under -60 dB away from the harmonics");
        // every insert's continuous parameters (a synced rate or a choice steps by design: not here; nor the crusher's bits,
        // rate and drive into its quantiser, which step the sound by their nature), each against the insert standing still:
        // the inserts glide their parameters inside the block. A gate or an autopan modulates by itself: moving its depth
        // or shape adds sidebands of its own (within 6 dB of it standing still)
        struct IP { const char* type; const char* p; std::vector<int> qs; };
        const IP ins[] = { { "FUZZLAB", "[20,90,0,60]", { 0, 1, 2, 3 } }, { "FILTERLAB", "[70,20,20,50]", { 0, 1, 2 } }, { "LIMITLAB", "[40,40,30,30]", { 0, 1, 2, 3 } },
                           { "FREQLAB", "[50,50,50,50]", { 0, 1, 2, 3 } }, { "MODLAB", "[30,60,30,50]", { 1, 2, 3 } } };
        bool iok = true;
        for (const IP& x : ins) {
            insert = std::string("{\"type\":\"") + x.type + "\",\"p\":" + x.p + ",\"mix\":70}";
            const double st = far("INSERT 1 P1", 0);
            std::string line = std::string("     ") + x.type + " still " + std::to_string(int(std::lround(st))) + " dB; moved:";
            for (int q : x.qs) {
                const double m = far("INSERT 1 P" + std::to_string(q + 1), 30);
                line += " P" + std::to_string(q + 1) + " " + std::to_string(int(std::lround(m)));
                iok = iok && m < std::max(-100.0, st + 6);
            }
            std::printf("%s dB\n", line.c_str());
        }
        insert = "{\"type\":\"FUZZLAB\",\"p\":[20,90,0,60],\"mix\":60}";
        check(iok, "every insert's continuous parameters under a 0.5 Hz LFO: under -100 dB away from the harmonics (a gate or an autopan, which modulate by themselves: within 6 dB of standing still)");
    }
    // ---------------------------------------------------------------- cost: a patch without general destinations
    {
        const std::string song = readFile(ui + "/songs/choir.json");
        auto timeIt = [&](const std::string& s) {
            Studio st;
            st.prepare(SR, 256);
            st.loadLibrary(lj, reinterpret_cast<const uint8_t*>(lw.data()), lw.size());
            st.loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
            st.setSong(s);
            st.command({ Command::Play });
            std::vector<float> L(256), R(256);
            const auto t0 = std::chrono::steady_clock::now();
            for (int b = 0; b < int(8 * SR / 256); ++b) { st.engine().process(L.data(), R.data(), nullptr, 256); st.idle(); }
            return std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count() / 8 * 100;
        };
        double best = 1e9;
        for (int k = 0; k < 3; ++k) best = std::min(best, timeIt(song));
        std::printf("     CHOIR (the demo choir): %.1f%% of one core, rendering 8 s\n", best);
    }
    std::printf("%s\n", failures ? "STELLATE 88 DESTINATIONS TEST FAILED" : "STELLATE 88 DESTINATIONS TEST PASSED");
    return failures ? 1 : 0;
}
