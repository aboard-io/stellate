// THE SINGER (docs/SINGER.md, "In the engine") against tools/sing, her other half in Python.
//   s88singer plan     its plans of the six phrases are the ones in tools/sing/phrases
#include "../src/stellate88/Json.h"
#include "../src/stellate88/Maths.h"
#include "../src/stellate88/SingerPlan.h"
#include <cmath>
#include <cstdio>
#include <cstring>
#include <fstream>
#include <sstream>

using namespace s88;
using namespace s88::singer;

namespace {
int bad = 0;
void check(bool ok, const std::string& what) { if (!ok) { ++bad; std::printf("FAILED: %s\n", what.c_str()); } }
const char* const PHRASES[] = { "row", "scale", "leaps", "slow", "fast", "clusters" };

Json read(const std::string& path) {
    std::ifstream f(path);
    std::stringstream s;
    s << f.rdbuf();
    bool ok = false;
    Json j = Json::parse(s.str(), &ok);
    check(ok, "reads " + path);
    return j;
}
double midiOf(const std::string& name) {
    static const int STEPS[] = { 9, 11, 0, 2, 4, 5, 7 };
    int step = STEPS[name[0] - 'A'];
    size_t i = 1;
    for (; name[i] == '#' || name[i] == 'b'; ++i) step += name[i] == '#' ? 1 : -1;
    return 12 * (std::stoi(name.substr(i)) + 1) + step;
}
void habitsFrom(const std::string& path, Habits& h) {
    const Json j = read(path);
    for (int s = 1; s < SOUNDS; ++s)
        for (int part = 0; part < 2; ++part) {
            const Json& l = j[nameOf(s)][part ? "coda" : "onset"];
            if (l.isObject()) h.length[s][part] = { l["full"].num(), l["least"].num() };
        }
}
// a phrase, as tools/sing/plan/__main__.py reads it
void plan(const std::string& name, Planner& p) {
    const Json j = read("tools/sing/phrases/" + name + ".json");
    const double beat = 60 / j["tempo"].num();
    struct Note { double start, dur, midi; };
    std::vector<Note> notes;
    std::vector<SungIn> texts;
    double at = 0;
    for (const Json& n : j["notes"].items()) {
        const double lasts = n[1].num();
        if (n[0].str() != "r") { notes.push_back({ at * beat, lasts * beat, midiOf(n[0].str()) }); texts.push_back({ n[2].str(), "" }); }
        at += lasts;
    }
    const std::vector<SungOut> sung = singLine(texts, LANG_EN);
    std::vector<Syllable> line(notes.size());
    double shift = 0;
    for (size_t i = 0; i < notes.size(); ++i) {
        syllableOf(sung[i].ev, line[i]);
        line[i].midi = float(notes[i].midi);
        line[i].note = int(i);
    }
    p.reset();
    // where the first vowel falls: the silence and its consonants before it
    { Planner q = p; Syllable s = line[0]; s.start = 10; s.end = 11; q.push(s); shift = LEAD + 10 - q.phone(0).t1 - notes[0].start; }
    for (size_t i = 0; i < notes.size(); ++i) {
        const double start = notes[i].start + shift, end = notes[i].start + notes[i].dur + shift;
        line[i].start = start; line[i].end = end;
        if (sung[i].kind == 1 && p.singing()) p.carry(start, end, line[i].midi, &line[i]);
        else p.push(line[i]);
    }
    p.finish();
}

void plans() {
    Habits h;
    habitsFrom("tools/sing/plan/lengths.json", h);
    for (const char* name : PHRASES) {
        const Json want = read("tools/sing/phrases/" + std::string(name) + ".plan.json");
        const Json ask = read("tools/sing/phrases/" + std::string(name) + ".json")["vibrato"];
        Vibrato v;
        if (ask.isObject()) v = { float(ask["rate"].num()), float(ask["depth"].num()), float(ask["delay"].num(0.3)) };
        Planner p;
        p.set(&h, 1, v);
        plan(name, p);
        const Json& phones = want["phones"];
        check(p.size() == int(phones.size()), std::string(name) + ": as many sounds");
        double worst = 0, pitch = 0;
        for (int i = 0; i < std::min(p.size(), int(phones.size())); ++i) {
            const Phone& a = p.phone(i);
            const Json& b = phones[i];
            check(nameOf(a.sound) == b["ph"].str(), std::string(name) + ": the same sounds");
            check(int(a.stress) == int(b["stress"].num() > 0), std::string(name) + ": the same stress");
            static const char* const PARTS[] = { "onset", "nucleus", "coda", "none" };
            check(PARTS[a.part] == b["part"].str(), std::string(name) + ": the same parts");
            worst = std::max({ worst, std::fabs(a.t0 - b["t0"].num()), std::fabs(a.t1 - b["t1"].num()) });
        }
        const Json& f0 = want["f0"];
        for (int j = 0; j < int(f0.size()); ++j) pitch = std::max(pitch, std::fabs(440 * s88m::exp2((p.pitchAt(j * HOP) - 69) / 12) - f0[j].num()));
        std::printf("%-9s %3d sounds, at most %.6f s and %.4f Hz from the plan\n", name, p.size(), worst, pitch);
        check(worst < 5.1e-6, std::string(name) + ": the same times, to its five places");
        check(pitch < 5.1e-4, std::string(name) + ": the same pitch, to its three places");
    }
}
} // namespace

int main(int argc, char** argv) {
    const std::string what = argc > 1 ? argv[1] : "";
    if (what.empty() || what == "plan") plans();
    std::printf(bad ? "%d failed\n" : "ok\n", bad);
    return bad != 0;
}
