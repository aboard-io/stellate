// THE SINGER (docs/SINGER.md, "In the engine") against tools/sing, her other half in Python.
//   s88singer plan     its plans of the phrases are the ones in tools/sing/phrases
//   s88singer phrase   phrased, they are what tools/sing/phrasing makes of them (tests/fixtures/singer/phrased.json)
//   s88singer quick    a plain voice steps quickly from note to note, is on time, and does not scoop or shake
//   s88singer frames   its net and its voicing give Python's frames (tests/fixtures/singer, by tools/sing/engine/card.py)
//   s88singer sound    its harmonics are Python's, sample by sample, and its noise is as loud, at other rates too
//   s88singer line     a line sung as in a song is the same in blocks of any size, and by hand it is never late
//   s88singer goes     her line in the engine is there while a song needs it, and is let go when none does
//   s88singer wav FILE PHRASE [RATE]   a phrase as a song sings it
//   s88singer cost     what it takes on this machine
#include "../src/stellate88/Json.h"
#include "../src/stellate88/Maths.h"
#include "../src/stellate88/SingerLine.h"
#include "../src/stellate88/Stage.h"
#include "../src/stellate88/Studio.h"
#include "SpaceTest.h"
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <fstream>
#include <sstream>

using namespace s88;
using namespace s88::singer;
namespace s88 { namespace singer { int evictUnusedCards(uint32_t inUseMask, int keepUnused); } }

namespace {
using singer::Studio; // (the engine has a Studio and a Clock too)
using singer::Clock;
int bad = 0;
void check(bool ok, const std::string& what) { if (!ok) { ++bad; std::printf("FAILED: %s\n", what.c_str()); } }
const char* const PHRASES[] = { "row", "scale", "leaps", "slow", "fast", "clusters", "clementine", "moon" };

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
        for (int part = 0; part < 3; ++part) {
            const Json& l = j[nameOf(s)][part == 0 ? "onset" : part == 1 ? "coda" : "last"];
            if (l.isObject()) h.length[s][part] = { l["full"].num(), l["least"].num() };
        }
}
// a phrase, as tools/sing/plan/__main__.py reads it
struct Notes { std::vector<double> start, end; std::vector<Syllable> said; std::vector<Line::Kind> kind; };
Notes notesOf(const std::string& name) {
    const Json j = read("tools/sing/phrases/" + name + ".json");
    const double beat = 60 / j["tempo"].num();
    Notes out;
    std::vector<SungIn> texts;
    double at = 0;
    for (const Json& n : j["notes"].items()) {
        const double lasts = n[1].num();
        if (n[0].str() != "r") {
            out.start.push_back(at * beat); out.end.push_back((at + lasts) * beat);
            texts.push_back({ n[2].str(), "" });
            out.said.emplace_back();
            out.said.back().midi = float(midiOf(n[0].str()));
        }
        at += lasts;
    }
    const std::vector<SungOut> sung = singLine(texts, LANG_EN);
    for (size_t i = 0; i < sung.size(); ++i) { syllableOf(sung[i].ev, out.said[i]); out.kind.push_back(Line::Kind(sung[i].kind)); }
    return out;
}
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
        const Json want = read("tests/fixtures/singer/" + std::string(name) + ".plan.json");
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

// ---- phrased as Python phrases it. The walks of tools/sing/plan/life.py are left out of both
void phrased() {
    Habits h;
    habitsFrom("tools/sing/plan/lengths.json", h);
    const Json keep = read("tests/fixtures/singer/phrased.json");
    const int every = keep["every"].integer();
    check(every > 0 && keep["cases"].size() > 6, "there are phrases to compare with");
    for (const Json& want : keep["cases"].items()) {
        const std::string path = want["phrase"].str();
        const Json j = read(path);
        const double beat = 60 / j["tempo"].num();
        std::vector<SungIn> texts;
        std::vector<Heard> notes;
        double at = 0;
        for (const Json& n : j["notes"].items()) {
            const double lasts = n[1].num();
            if (n[0].str() != "r") {
                Heard x;
                x.start = at * beat; x.end = (at + lasts) * beat; x.midi = midiOf(n[0].str());
                notes.push_back(x); texts.push_back({ n[2].str(), "" });
            }
            at += lasts;
        }
        const std::vector<SungOut> sung = singLine(texts, LANG_EN);
        std::vector<Syllable> line(notes.size());
        for (size_t i = 0; i < notes.size(); ++i) {
            syllableOf(sung[i].ev, line[i]);
            notes[i].carries = sung[i].kind == 1; notes[i].word = sung[i].word; notes[i].said = &line[i];
        }
        const std::vector<Reading> read = readSong(notes, h, 1, want["style"].integer(), want["strength"].num(), uint32_t(want["chance"].num()), true);
        Planner p;
        p.reset();
        p.set(&h, 1, Vibrato());
        const double moved = want["starts"].num() - notes[0].start;
        const std::string name = path.substr(path.rfind('/') + 1) + " as " + std::to_string(want["style"].integer());
        const auto apart = [&](const char* what, double& most, double got, double is, double least, double t) {
            if (std::fabs(got - is) > least && most <= least) std::printf("  %s at %.3f s: %.3f, not %.3f\n", what, t, got, is);
            most = std::max(most, std::fabs(got - is));
        };
        // what she does at each moment, read while the notes come in as in a song: a plan does not keep what is long over
        double tune = 0, loud = 0, airy = 0;
        int seen = 0;
        const auto hear = [&](double until) {
            for (; seen * every < want["count"].integer() && seen * every * HOP < until; ++seen) {
                const double t = seen * every * HOP;
                apart("tune", tune, p.pitchAt(t), want["tune"][seen].num() / 1000, 0.002, t);
                apart("level", loud, p.loudAt(t), want["loud"][seen].num() / 100, 0.02, t);
                apart("breath", airy, p.airyAt(t), want["airy"][seen].num() / 100, 0.02, t);
            }
        };
        for (size_t i = 0; i < notes.size(); ++i) {
            Syllable& s = line[i];
            s.read = read[i]; s.late = read[i].late; s.midi = float(notes[i].midi); s.note = int(i);
            s.start = notes[i].start + moved + s.late; s.end = notes[i].end + moved;
            if (notes[i].carries && p.singing()) p.carry(s.start, s.end, s.midi, &s); else p.push(s);
            if (p.size() > 64) hear(line[i - 8].start);
        }
        p.finish();
        hear(NEVER);
        const Json& ends = want["ends"];
        std::string sounds;
        for (int i = 0; i < p.size(); ++i) sounds += (i ? " " : "") + std::string(nameOf(p.phone(i).sound));
        check(sounds == want["sounds"].str(), name + ": the same sounds");
        double time = 0, breath = 0;
        for (int i = 0; i < std::min(p.size(), int(ends.size())); ++i) {
            const double far = std::fabs(p.phone(i).t1 - ends[i].num());
            if (far > 2e-5 && time <= 2e-5) std::printf("  sound %d, %s: %.5f, not %.5f\n", i, nameOf(p.phone(i).sound), p.phone(i).t1, ends[i].num());
            time = std::max(time, far);
        }
        for (const Json& b : want["breaths"].items()) {
            const Planner::Intake* x = p.intakeAt((b[0].num() + b[1].num()) / 2);
            check(x != nullptr, name + ": the same breaths");
            if (x) breath = std::max({ breath, std::fabs(x->start - b[0].num()), std::fabs(x->end - b[1].num()), std::fabs(x->loud - b[2].num()) / 10 });
        }
        std::printf("%-24s %3d sounds, at most %.6f s, %.4f semitones, %.3f dB, %.3f dB of breath; breaths %.4f\n", name.c_str(), p.size(), time, tune, loud, airy, breath);
        check(time < 2e-5, name + ": the same times");
        check(tune < 0.002, name + ": the same tune");
        check(loud < 0.02 && airy < 0.02, name + ": the same level and breath");
        check(breath < 0.0051, name + ": breaths as long and as loud");
    }
}

// ---- a whole phrase through the net, her movements and her manner standing still
struct Still : Net::Told {
    const Planner* p = nullptr;
    const Card* c = nullptr;
    int near = 0;
    void input(int j, float* x) override {
        told(*p, *c, j, near, x);
        std::fill_n(x + INPUTS - WAYS, int(MOVES), 0.f);
        std::copy_n(c->manner, int(MANNERS), x + INPUTS - MANNERS);
    }
};
std::vector<Frame> sing(const std::string& name, const Card& c, int count) {
    Planner p;
    const Json ask = read("tools/sing/phrases/" + name + ".json")["vibrato"];
    Vibrato v;
    if (ask.isObject()) v = { float(ask["rate"].num()), float(ask["depth"].num()), float(ask["delay"].num(0.3)) };
    p.set(&c.habits, 1, v);
    plan(name, p);
    Still t;
    t.p = &p; t.c = &c;
    static Net net;
    net.reset();
    std::vector<Frame> out(static_cast<size_t>(count));
    std::vector<float> voice(static_cast<size_t>(count));
    for (int j = 0; j < count; ++j) {
        while (net.done() <= j) net.step(c, t, j + 1);
        Frame& f = out[size_t(j)];
        f.hz = float(std::round(440000 * s88m::exp2((p.pitchAt(j * HOP) - 69) / 12)) / 1000); // (the plan keeps three places)
        if (c.who == BASS) f.hz /= 2;
        dress(c, net.frame(j), Manners(), f);
        voice[size_t(j)] = net.sure(j);
    }
    int near = 0;
    for (int from = 0; from < count;) {
        near = p.placeOf((from + 0.5) * HOP, near);
        int to = from;
        while (to < count && p.placeOf((to + 0.5) * HOP, near) == near) ++to;
        const Turn turn = decide(p.phone(near).sound, &voice[size_t(from)], to - from);
        for (int j = from; j < to; ++j) out[size_t(j)].voiced = turn.at(j - from) ? 1.f : 0.f;
        from = to;
    }
    // what she does with a vowel as she climbs hears a frame a little early
    Life life;
    life.reset(1);
    std::vector<Frame> plain = out;
    near = 0;
    for (int j = -Life::SOON; j < count; ++j) {
        const int soon = std::min(j + Life::SOON, count - 1);
        near = p.placeOf((soon + 0.5) * HOP, near);
        Frame none;
        life.climbs(c, plain[size_t(soon)].env, p.phone(near).sound, j < 0 ? none : out[size_t(j)]);
    }
    return out;
}
// the table for how a vowel changes with pitch reaches the notes under its first row as well
void under() {
    static Card c = *card(BASS);
    c.high.much = 1;
    std::fill(c.high.table.begin(), c.high.table.end(), 0.f);
    for (int s = 0; s < KEYS; ++s) std::fill_n(c.high.table.begin() + s * c.high.steps * BINS, int(BINS), 3.f);
    Life life;
    life.reset(1);
    const std::vector<float> env(size_t(BINS), -30.f);
    Frame f;
    for (int j = 0; j < 40; ++j) {
        f = Frame();
        std::copy(env.begin(), env.end(), f.env);
        f.hz = c.high.from / 2;
        life.climbs(c, env.data(), AH, f);
    }
    check(std::fabs(f.env[BINS / 2] - env[0] - 3) < 0.01, "a note under the table is changed as its lowest one is");
}
// forty short tunes: how long they are on their way from note to note, s, and how far under its first note any begins
struct Moves { double between = 0, under = 0; };
Moves movesOf(float steps) {
    static const double TUNE[] = { 50, 57, 53, 60, 55, 50 };
    Habits h;
    habitsFrom("tools/sing/plan/lengths.json", h);
    h.steps = steps;
    const std::vector<SungOut> sung = singLine(std::vector<SungIn>(std::size(TUNE), { "come", "" }), LANG_EN);
    Moves out;
    for (uint32_t song = 1; song <= 40; ++song) {
        std::vector<Heard> notes(std::size(TUNE));
        std::vector<Syllable> line(notes.size());
        for (size_t i = 0; i < notes.size(); ++i) {
            syllableOf(sung[i].ev, line[i]);
            notes[i].start = 1 + 0.4 * double(i); notes[i].end = notes[i].start + 0.4; notes[i].midi = TUNE[i];
            notes[i].word = sung[i].word; notes[i].said = &line[i];
        }
        const std::vector<Reading> read = readSong(notes, h, 1, 1, 1, song, true);
        Planner p;
        p.reset();
        p.set(&h, 1, Vibrato());
        for (size_t i = 0; i < notes.size(); ++i) {
            Syllable& s = line[i];
            s.read = read[i]; s.late = read[i].late; s.midi = float(notes[i].midi); s.note = int(i);
            s.start = notes[i].start + s.late; s.end = notes[i].end;
            p.push(s);
        }
        p.finish();
        for (double t = 1.06; t < 1.2; t += HOP) out.under = std::max(out.under, TUNE[0] - p.pitchAt(t));
        for (double t = 1.2; t < 3.4; t += HOP) {
            double near = 100;
            for (double n : TUNE) near = std::min(near, std::fabs(p.pitchAt(t) - n));
            out.between += near > 0.5 ? HOP : 0;
        }
    }
    return out;
}
// two notes on one vowel, half a second each: how much softer it is at the step than on either side, dB
double dipOf(float steps) {
    Habits h;
    habitsFrom("tools/sing/plan/lengths.json", h);
    h.steps = steps;
    Syllable s;
    syllableOf(singLine(std::vector<SungIn>(1, { "come", "" }), LANG_EN)[0].ev, s);
    std::vector<Heard> notes(2);
    for (size_t i = 0; i < 2; ++i) { notes[i].start = 1 + 0.5 * double(i); notes[i].end = notes[i].start + 0.5; notes[i].midi = i ? 52 : 50; }
    notes[0].word = "come"; notes[0].said = &s; notes[1].carries = true;
    const std::vector<Reading> read = readSong(notes, h, 1, 1, 1, 1, true);
    Planner p;
    p.reset();
    p.set(&h, 1, Vibrato());
    s.read = read[0]; s.midi = 50; s.note = 0; s.start = 1; s.end = 1.5;
    p.push(s);
    Syllable more;
    more.read = read[1];
    p.carry(1.5, 2, 52, &more);
    p.finish();
    return (p.loudAt(1.42) + p.loudAt(1.58)) / 2 - p.loudAt(1.5);
}
// C3 and E3 in turn, half a second each, and a last one held for 2.4, forty times: how far off its note a plain singer is
// once a note has begun, how far the held one moves, and how late or early a note is there. With `slides`, each is slid into
struct Lands { double off = 0, moves = 0, late = 0; std::vector<double> way; };
Lands landsOf(bool slides) {
    Habits h;
    habitsFrom("tools/sing/plan/lengths.json", h);
    h.steps = 1;
    const size_t count = 6;
    const std::vector<SungOut> sung = singLine(std::vector<SungIn>(count, { "go", "" }), LANG_EN);
    Lands out;
    for (uint32_t song = 1; song <= 40; ++song) {
        std::vector<Heard> notes(count);
        std::vector<Syllable> line(count);
        for (size_t i = 0; i < count; ++i) {
            syllableOf(sung[i].ev, line[i]);
            notes[i].start = 1 + 0.5 * double(i); notes[i].end = notes[i].start + (i + 1 < count ? 0.5 : 2.4); notes[i].midi = i % 2 ? 52 : 48;
            notes[i].word = "go"; notes[i].said = &line[i];
        }
        const std::vector<Reading> read = readSong(notes, h, 1, 1, 1, song, true);
        Planner p;
        p.reset();
        p.set(&h, 1, Vibrato());
        for (size_t i = 0; i < count; ++i) {
            Syllable& s = line[i];
            s.read = read[i]; s.late = read[i].late; s.midi = float(notes[i].midi); s.slides = slides && i > 0;
            s.start = notes[i].start + s.late; s.end = notes[i].end;
            p.push(s);
        }
        p.finish();
        for (size_t i = 0; i < count; ++i) {
            out.late = std::max(out.late, std::fabs(read[i].late));
            for (double t = notes[i].start + 0.05; t < notes[i].start + 0.17; t += HOP) out.off = std::max(out.off, std::fabs(p.pitchAt(t) - notes[i].midi));
        }
        for (double t = 3.6; t < 5.8; t += HOP) out.moves = std::max(out.moves, std::fabs(p.pitchAt(t) - 52));
        if (song == 1) for (double t = 1.5; t < 2.06; t += 0.05) out.way.push_back(p.pitchAt(t + read[2].late));
    }
    return out;
}
void lands() {
    const Lands plain = landsOf(false), slid = landsOf(true);
    std::printf("a plain singer, 50 ms into a note: %.2f semitones off at the most; on a held one %.3f; %.0f ms off the beat\n", plain.off, plain.moves, plain.late * 1000);
    check(plain.off < 0.05 && plain.moves < 1e-6, "a plain singer is on his note, and stays there: no shake that nobody asked for");
    check(plain.late < 0.05, "and on his beat");
    std::printf("a written slide, every 50 ms:");
    for (double x : slid.way) std::printf(" %.1f", x);
    std::printf("\n");
    check(std::fabs(slid.way[1] - 52) < 0.05 && std::fabs(slid.way[3] - 52) < 0.3 && std::fabs(slid.way[7] - 50) < 1.7 && std::fabs(slid.way[10] - 48) < 0.05,
        "a written slide holds, moves, and is there on the beat");
}
void quick() {
    const Moves slow = movesOf(0), fast = movesOf(1);
    std::printf("from note to note: %.2f s of 40 tunes, quick %.2f s; a first note from %.2f under, quick %.2f\n", slow.between, fast.between, slow.under, fast.under);
    check(fast.between < 0.7 * slow.between, "a voice with quick steps is less long between its notes");
    check(slow.under > 0.5 && fast.under < 0.05, "and begins no phrase from under its note");
    const double run = dipOf(0), step = dipOf(1);
    std::printf("a step inside a vowel: %.1f dB softer, quick %.1f\n", run, step);
    check(run < 1 && step > 3, "and lets go for a moment at each step inside a vowel");
    lands();
}
bool openCard(Who who) {
    const std::string name = std::string("ui/") + ranges[who].file;
    std::ifstream f(name, std::ios::binary);
    std::stringstream s;
    s << f.rdbuf();
    const std::string b = s.str();
    static std::shared_ptr<const Card> held[SINGERS];
    held[who] = loadCard(reinterpret_cast<const uint8_t*>(b.data()), b.size(), who);
    const bool ok = bool(held[who]);
    check(ok && card(who) != nullptr && card(who)->who == who, "reads " + name);
    return ok;
}

// (his phrases are two of hers, an octave down)
std::vector<const char*> phrasesOf(Who who) { return who == BASS ? std::vector<const char*> { "leaps", "clusters" } : std::vector<const char*>(std::begin(PHRASES), std::end(PHRASES)); }
std::string fixture(Who who, const char* name) { return std::string("tests/fixtures/singer/") + (who == BASS ? "bass/" : "") + name; }
void frames(Who who) {
    const Json keep = read(fixture(who, "frames.json"));
    const int every = keep["every"].integer();
    for (const char* name : phrasesOf(who)) {
        const Json& k = keep["phrases"][name];
        const int count = k["frames"].integer();
        const size_t kept = size_t((count + every - 4) / every);
        const bool whole = every > 0 && count > 700 && k["voiced"].str().size() == size_t(count)
            && k["env"].size() == kept && k["noise"].size() == kept
            && k["env"][0].size() == size_t(BINS) && k["noise"][0].size() == size_t(BANDS);
        check(whole, std::string(name) + ": there is something to compare it with");
        if (!whole) continue;
        const std::vector<Frame> f = sing(name, *card(who), count);
        const std::string& voiced = k["voiced"].str();
        int wrong = 0;
        for (int j = 0; j < count; ++j) wrong += (f[size_t(j)].voiced > 0.5f) != (voiced[size_t(j)] == '1');
        double env = 0, most = 0, noise = 0;
        long n = 0, m = 0;
        // (Python's net has nothing after its last frame, where here the silence goes on: the frames that hear it are left out)
        for (int i = 0, j = 3; j < count - REACH; j += every, ++i) {
            for (int b = 0; b < BANDS; ++b) if (edgeHz(b + 1) < 8000) { noise += std::fabs(k["noise"][i][b].num() / 100 - double(f[size_t(j)].noise[b])); ++m; }
            if (voiced[size_t(j)] != '1') continue;
            for (int b = 0; b < BINS; ++b) if (levelHz(b) < 7500) {
                const double far = std::fabs(k["env"][i][b].num() / 100 - double(f[size_t(j)].env[b]));
                env += far; most = std::max(most, far); ++n;
            }
        }
        env /= double(std::max(1L, n)); noise /= double(std::max(1L, m));
        std::printf("%-9s harmonics %.3f dB apart (at most %.2f), noise %.3f dB, voicing %d of %d frames\n", name, env, most, noise, wrong, count);
        check(env < 0.05 && most < 0.6, std::string(name) + ": the same envelope");
        check(noise < 0.08, std::string(name) + ": the same noise");
        check(wrong * 200 <= count, std::string(name) + ": the same voicing");
    }
}

// what a phrase sounds like at a rate, in blocks of `block`
std::vector<float> sound(const std::vector<Frame>& f, const Studio& s, int parts, size_t total) {
    std::vector<float> out(total);
    Sound v;
    v.reset(1);
    v.parts = parts;
    const double span = s.rate * HOP;
    v.next(s, f[0]);
    size_t at = 0;
    for (size_t j = 0; j < f.size() && at < total; ++j) {
        v.next(s, f[std::min(j + 1, f.size() - 1)]);
        const size_t to = std::min(total, size_t(std::ceil(double(j + 1) * span - 1e-9)));
        v.add(s, *card(SOPRANO), &out[at], int(to - at), double(at) - double(j) * span);
        at = to;
    }
    return out;
}
double power(const std::vector<float>& x) { double p = 0; for (float v : x) p += double(v) * double(v); return p / double(x.size()); }

void sounds(Who who) {
    const Json keep = read(fixture(who, "frames.json"));
    std::ifstream file(fixture(who, "tone.bin"), std::ios::binary);
    std::stringstream s;
    s << file.rdbuf();
    const std::string bytes = s.str();
    size_t read = 0;
    const Studio at48(48000), at44(44100), at96(96000);
    for (const char* name : phrasesOf(who)) {
        const Json& k = keep["phrases"][name];
        const int count = k["frames"].integer(), start = k["start"].integer(), n = k["samples"].integer();
        const std::vector<Frame> f = sing(name, *card(who), count);
        const std::vector<float> tone = sound(f, at48, 1, size_t(count) * 240);
        double far = 0, all = 0;
        for (int i = 0; i < n; ++i, read += 2) {
            const double want = double(int16_t(uint8_t(bytes[read]) | (uint8_t(bytes[read + 1]) << 8))) / 32767, got = double(tone[size_t(start + i)]);
            far += (want - got) * (want - got); all += want * want;
        }
        const double error = 10 * std::log10(far / all);
        // the noise: as loud as its levels say, and as loud at other rates
        double said = 0;
        for (const Frame& x : f) for (float b : x.noise) said += s88m::pow(10.0, double(b) / 10);
        said /= double(f.size());
        const double p48 = power(sound(f, at48, 2, size_t(count) * 240)), p44 = power(sound(f, at44, 2, size_t(count * 220.5))), p96 = power(sound(f, at96, 2, size_t(count) * 480));
        const double t48 = power(tone), t44 = power(sound(f, at44, 1, size_t(count * 220.5)));
        std::printf("%-9s harmonics %.1f dB under Python's in error; noise %+.2f dB to its levels, %+.2f at 44.1 kHz, %+.2f at 96; harmonics %+.3f at 44.1\n",
                    name, error, 10 * std::log10(p48 / said), 10 * std::log10(p44 / p48), 10 * std::log10(p96 / p48), 10 * std::log10(t44 / t48));
        check(error < -26, std::string(name) + ": the same harmonics");
        check(std::fabs(10 * std::log10(p48 / said)) < 1 && std::fabs(10 * std::log10(p44 / p48)) < 1 && std::fabs(10 * std::log10(p96 / p48)) < 1, std::string(name) + ": noise as loud as it says");
        check(std::fabs(10 * std::log10(t44 / t48)) < 0.05, std::string(name) + ": as loud at 44.1 kHz");
    }
}

// ---- a phrase as the engine sings it: `ahead` seconds before the end of each block, notes are given to the line
// (a place in this song is a second)
struct Seconds : Clock {
    double rate;
    explicit Seconds(double r) : rate(r) {}
    double at(double place) const override { return std::floor(place * rate + 0.5); }
};
std::vector<float> asInASong(const std::string& name, double rate, int block, double before = 1, Manners m = Manners(), std::vector<float>* right = nullptr, const Under& chord = {}) {
    static Line line;
    line.reset();
    const Studio s(rate);
    const Notes n = notesOf(name);
    std::vector<float> out(size_t((n.end.back() + before + 1) * rate)), other(out.size());
    size_t given = 0;
    for (size_t at = 0; at < out.size(); at += size_t(block)) {
        while (given < n.start.size() && (n.start[given] + before) * rate < double(at + size_t(block)) + 1.7 * rate) {
            Line::Note note;
            note.place = note.step = n.start[given] + before; note.length = n.end[given] - n.start[given];
            note.midi = n.said[given].midi; note.kind = n.kind[given]; note.s = n.said[given];
            note.s.under = chord;
            line.sung(note, Seconds(rate));
            ++given;
        }
        line.add(*card(SOPRANO), s, m, &out[at], &other[at], int(std::min(size_t(block), out.size() - at)), at);
    }
    check(line.late() == 0, name + ": no frame was late");
    check(!line.busy(), name + ": she stops when it is over");
    if (right) *right = other; else check(out == other, name + ": one singer is the same on both sides");
    return out;
}
void lines() {
    const Studio s(48000);
    for (const char* name : { "clementine", "fast" }) {
        const std::vector<float> a = asInASong(name, 48000, 128);
        for (int block : { 1, 64, 441, 4096 }) {
            const std::vector<float> b = asInASong(name, 48000, block);
            size_t apart = 0;
            for (size_t i = 0; i < a.size(); ++i) apart += a[i] != b[i];
            std::printf("%-9s blocks of %d: %zu samples of %zu differ\n", name, block, apart, a.size());
            check(apart == 0, std::string(name) + ": the same in blocks of any size");
        }
        const double p44 = power(asInASong(name, 44100, 128)), p48 = power(a);
        std::printf("%-9s at 44.1 kHz: %+.2f dB\n", name, 10 * std::log10(p44 / p48));
        check(std::fabs(10 * std::log10(p44 / p48)) < 0.2, std::string(name) + ": as loud at 44.1 kHz");
        // at the very start of a song there is no time for her consonants: she is a little late, and catches up
        asInASong(name, 48000, 128, 0);
    }
    // by hand: keys down and up at any moment
    static Line line;
    line.reset();
    const Notes n = notesOf("clementine");
    std::vector<float> out(48000 * 20), other(out.size());
    double loudest = 0;
    for (size_t at = 0, i = 0; at < out.size(); at += 128) {
        const double t = double(at) / 48000, step = 0.21 + 0.13 * double(i % 5);
        static double nextOn = 0, off = -1;
        static int key = -1;
        if (at == 0) { nextOn = 0.1; off = -1; key = -1; }
        if (off >= 0 && t >= off) { line.lift(key); off = -1; }
        if (t >= nextOn && t < 18) {
            const int was = key;
            key = int(n.said[i % n.said.size()].midi);
            line.press(key, float(key), 1, n.kind[i % n.said.size()], n.said[i % n.said.size()]);
            if (off >= 0 && was != key) line.lift(was);
            nextOn = t + step;
            off = i % 3 == 0 ? t + step * 0.6 : t + step + 0.02;
            ++i;
        }
        line.add(*card(SOPRANO), s, Manners(), &out[at], &other[at], 128, at);
    }
    for (float x : out) loudest = std::max(loudest, double(std::fabs(x)));
    std::printf("by hand   %d frames late, %.3f rms, peak %.2f\n", line.late(), std::sqrt(power(out)), loudest);
    check(line.late() == 0, "by hand: no frame was late");
    check(!line.busy(), "by hand: she stops");
    check(loudest < 1.5 && power(out) > 1e-4, "by hand: a voice, and no louder than one");
}
// A long note while the tempo glides: where it ends moves at every step, and what is worked out of the vowel before that
// is not thrown away
struct Glides : Clock {
    double beat = 48000;
    double at(double place) const override { return std::floor(place * beat + 0.5); }
};
void glides() {
    const Studio s(48000);
    static Line line;
    line.reset();
    Glides clock;
    Line::Note note;
    note.place = note.step = 1; note.length = 8; note.midi = 64; note.s = notesOf("clementine").said[0];
    line.sung(note, clock);
    float out[128], other[128];
    int least = 1000;
    for (size_t at = 0; at < 48000 * 6; at += 128) {
        std::fill_n(out, 128, 0.f); std::fill_n(other, 128, 0.f);
        if (at > 48000 * 2 && at < 48000 * 4) clock.beat -= 3; // (a glide of two seconds, 5 % faster)
        line.heed(clock, double(at), 0);
        line.add(*card(SOPRANO), s, Manners(), out, other, 128, at);
        if (at > 48000 * 2) least = std::min(least, line.ready());
    }
    std::printf("a long note in a tempo that glides: at least %d frames ready\n", least);
    check(least > 40, "a glide throws nothing away that it does not change");
}
// A group: the same in blocks of any size, no copies of the first singer, and about as loud as one
void groups() {
    Manners m;
    m.singers = 6; m.scatter = 0.4f; m.detune = 12; m.wide = 0.6f;
    const float chord[] = { 64, 60, 57 };
    const Under under = shared(chord, 3, 6);
    check(under[0] == 0 && under[1] == 0 && under[2] == -4 && under[3] == -4 && under[4] == -7 && under[5] == -7, "six share three notes, two to each");
    check(shared(chord, 3, 2)[1] == -4, "two take the top two");
    std::vector<float> right, again;
    const std::vector<float> one = asInASong("clementine", 48000, 128), all = asInASong("clementine", 48000, 128, 1, m, &right), odd = asInASong("clementine", 48000, 441, 1, m, &again);
    check(all == odd && right == again, "a group: the same in blocks of any size");
    double both = 0;
    for (size_t i = 0; i < all.size(); ++i) both += double(all[i]) * double(one[i]);
    const double alike = both / std::sqrt(power(all) * power(one)) / double(all.size());
    std::printf("a group of six: %+.1f dB beside one, alike by %.2f\n", 10 * std::log10(power(all) / power(one)), alike);
    check(std::fabs(10 * std::log10(power(all) / power(one))) < 2.5, "a group is about as loud as one");
    check(alike < 0.75, "and the others are not copies of the first");
    asInASong("fast", 48000, 128, 1, m, &right, under);
}
// In the engine: a song with a singer on one track or two, or with none
std::string songOf(int singers, int tracks = 2) {
    std::string s = "{\"v\":5,\"name\":\"SHE GOES\",\"bpm\":96,\"tracks\":[";
    for (int t = 0; t < tracks; ++t) {
        const std::string op = t < singers ? "{\"type\":\"VOICE\",\"engine\":6,\"voiceType\":2,\"level\":100}" : "{\"type\":\"OFF\"}";
        s += std::string(t ? "," : "") + "{\"name\":\"T\",\"mode\":1,\"level\":80,\"lyric\":\"row the boat a- long\",\"patch\":{\"name\":\"P\",\"level\":100,\"ops\":[" + op +
            ",{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}]},\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":["
            "{\"s\":0,\"n\":64,\"l\":4,\"v\":100},{\"s\":4,\"n\":67,\"l\":4,\"v\":100},{\"s\":8,\"n\":65,\"l\":7,\"v\":100}]}]}";
    }
    return s + "],\"scenes\":[{\"id\":\"s0\",\"name\":\"A\",\"pats\":[0,0]}],\"sections\":[{\"scene\":\"s0\",\"bars\":8}]}";
}
// A 480-sample singer frame is consumed by 31-sample host callbacks.
// A mixed choir and its ordinary voice operators all share two places.
void splitSingers() {
    const auto song = [](int level, int filter, const std::string& op) {
        auto s = songOf(1, 1);
        s.insert(1, R"("stage":{"on":1,"walls":75,"size":45},)");
        s.insert(s.find("\"patch\""), R"("voicePlaces":[{"x":-60,"depth":70,"height":80},{"x":60,"depth":70,"height":-80}],)");
        const auto p = s.find("\"level\":100");
        s.replace(p, 11, "\"level\":" + std::to_string(level) + ",\"filter\":" + std::to_string(filter) + ",\"cut\":16");
        s.insert(s.find("\"engine\":6"), op);
        return s;
    };
    const auto render = [](const std::string& s, bool clock = false) {
        constexpr int block = 31, capacity = 512;
        s88::Studio studio;
        studio.prepare(96000, capacity);
        studio.setSong(s);
        studio.command({Command::Play});
        auto& e = studio.engine();
        float l[block], r[block];
        std::vector<float> wet;
        bool once = true, bounded = true;
        int heard = 0;
        for (int pos = 0; pos < 48000; pos += block) {
            e.process(l, r, nullptr, block);
            auto& stage = SpaceTest::places(e);
            for (int offset : {0, capacity}) {
                const auto channel = stage.feed.begin() + offset;
                wet.insert(wet.end(), channel, channel + block);
                if (clock) bounded &= std::all_of(channel + block, channel + capacity, [](float x) { return x == 0; });
            }
            if (clock && pos > 18000) {
                int w[2] = {SpaceTest::cursor(stage.at[0]), SpaceTest::cursor(stage.at[1])};
                e.process(l, r, nullptr, block);
                pos += block;
                for (int k = 0; k < 2; ++k) if (!SpaceTest::asleep(stage.at[size_t(k)])) {
                    ++heard;
                    once &= SpaceTest::advanced(stage.at[size_t(k)], w[k], block);
                }
            }
        }
        if (clock) check(heard > 100 && once, "mixed choir and keys advance each place once per callback");
        if (clock) check(bounded, "no singer frame writes beyond the consumed samples");
        return wet;
    };
    const auto choir = render(song(100, 0, R"("choir":8,"members":[{},{},{},{},{"voice":4},{"voice":4},{"voice":4},{"voice":4}],)"), true);
    check(std::isfinite(power(choir)) && power(choir) > 0, "the split choir reaches the room in short blocks");
    const auto full = render(song(100, 0, "")), half = render(song(50, 0, ""));
    check(power(full) > 0 && std::abs(power(half) / power(full) - .25) < .001 && power(render(song(0, 0, ""))) == 0,
          "the singer's send follows patch gain down to silence");
    check(power(render(song(100, 1, ""))) < .1 * power(full), "the singer's low pass reaches the send");
    auto muted = song(100, 0, "");
    muted.replace(muted.rfind("\"level\":100"), 11, "\"level\":0");
    check(power(render(muted)) == 0, "a silent operator cannot send");
    const auto river = read("ui/songs/band-river-road.json");
    bool neutral = true;
    int found = 0;
    for (const auto& tr : river["tracks"].items()) for (const auto& o : tr["patch"]["ops"].items())
        if (o["type"].str() == "VOICE" && o["engine"].integer() == 6) {
            ++found;
            for (const auto* field : {"len","open","tongue","nasal","vsq"}) neutral &= o[field].num() == 0;
        }
    check(found && neutral, "River Road has no inherited Singer tract shaping");
    check(render(song(100, 0, R"("len":14.8,)")) != full, "explicit tract length still changes the singer");

    s88::Studio studio;
    auto& e = studio.engine();
    studio.prepare(48000, 128);
    e.setParallelTracks(true, 2);
    auto duet = songOf(2);
    for (size_t i = 0; (i = duet.find("\"lyric\"", i)) != std::string::npos; i += 64)
        duet.insert(i, R"("sounds":[{"patch":{"ops":[{"type":"OFF"}]}}],)");
    const auto sing = [&] {
        studio.setSong(duet);
        studio.command({Command::Play});
        float l[128], r[128];
        for (int i = 0; i < 400; ++i) {
            e.process(l, r, nullptr, 128);
            const auto st = e.status();
            if (st.speechVoice > .5 && st.speechT == 1) return true;
        }
        return false;
    };
    const auto resting = [&] {
        float l[128], r[128];
        for (int i = 0; i < 20; ++i) e.process(l, r, nullptr, 128);
        const auto st = e.status();
        return st.speechT == -1 && !st.speechK[0] && !st.speechVoice && !st.speechVelum &&
               std::all_of(std::begin(st.speechArea), std::end(st.speechArea), [](float a) { return a == 0; });
    };
    check(sing(), "the duet voices the tract");
    check(SpaceTest::offSound(e), "rendering a non-current line cannot write shared status");
    studio.command({Command::Stop});
    check(resting(), "the tract rests on stop");
    check(sing(), "the duet can start again");
    studio.setSong(songOf(0));
    check(resting(), "the tract rests on song replacement");
    studio.command({Command::Stop});
    check(resting(), "the silent song stays at rest");
    duet.replace(duet.find("\"len\":16"), 8, "\"len\":64");
    duet.replace(duet.find("\"len\":16"), 8, "\"len\":64");
    check(sing(), "the duet starts a short phrase");
    float l[128], r[128];
    for (int i = 0; i < 1500; ++i) e.process(l, r, nullptr, 128);
    check(resting(), "the tract rests between phrases while playing");
}

void goes() {
    constexpr int BLOCK = 256;
    // four seconds of a song that two sing, and what is done to it in the second one
    const auto played = [](auto&& then, int& kept) {
        auto st = std::make_unique<s88::Studio>();
        st->prepare(48000, BLOCK);
        st->setSong(songOf(2));
        Command play;
        play.type = Command::Play;
        st->command(play);
        std::vector<float> l(48000 * 4 / BLOCK * BLOCK), r(l.size());
        for (size_t at = 0; at < l.size(); at += BLOCK) {
            if (at == 48000 / BLOCK * BLOCK) then(*st);
            st->engine().process(&l[at], &r[at], nullptr, BLOCK, nullptr, 0);
            st->idle();
            if (at == 48000 / BLOCK * BLOCK) kept = st->engine().singersKept();
        }
        kept = kept * 10 + st->engine().singersKept();
        return l;
    };
    int kept = 0;
    const std::vector<float> whole = played([](s88::Studio&) {}, kept);
    check(kept == 22 && power(whole) > 1e-5, "goes: two sing, and both stay");
    check(played([](s88::Studio& st) { st.setSong(songOf(2), false); }, kept) == whole && kept == 22, "goes: the same song again is the same sound");
    const std::vector<float> none = played([](s88::Studio& st) { st.setSong(songOf(0), false); }, kept);
    std::printf("goes      lines there a block after the song changed, and at the end: %d, %d\n", kept / 10, kept % 10);
    check(kept == 20, "goes: a line stays until it is silent, and then goes");
    // (she fades: the song's change does not cut her off)
    const size_t at = 48000 / BLOCK * BLOCK;
    float last = 0, step = 0, usual = 0;
    for (size_t i = at - 4800; i < at; ++i) usual = std::max(usual, std::fabs(none[i] - none[i - 1]));
    for (size_t i = at; i < at + 4800; ++i) step = std::max(step, std::fabs(none[i] - none[i - 1]));
    for (size_t i = at + 24000; i < none.size(); ++i) last = std::max(last, std::fabs(none[i]));
    check(step < 1.5f * usual && last < 1e-3f, "goes: she fades");
    played([](s88::Studio& st) { st.setSong(songOf(1), false); }, kept);
    check(kept == 21, "goes: the one who still sings stays");
    played([](s88::Studio& st) { st.setSong(songOf(0, 1), false); }, kept);
    check(kept % 10 == 0, "goes: with the track itself");
    played([](s88::Studio& st) { st.setSong(songOf(0), false); st.setSong(songOf(2), false); }, kept);
    check(kept == 22, "goes: gone and back before it was heard");
}
void eviction() {
    // Verify LRU / unused-card eviction from Shelf::kept without pinning all 6 cards permanently.
    // Open cards (keep local refs alive so we can inspect Shelf::card() lookups directly).
    const auto readBytes = [](Who who) {
        const std::string name = std::string("ui/") + ranges[who].file;
        std::ifstream f(name, std::ios::binary);
        std::stringstream s;
        s << f.rdbuf();
        return s.str();
    };
    std::shared_ptr<const Card> refs[SINGERS];
    for (int i = 0; i < SINGERS; ++i) {
        const std::string b = readBytes(Who(i));
        refs[i] = loadCard(reinterpret_cast<const uint8_t*>(b.data()), b.size(), i);
        check(bool(refs[i]) && card(Who(i)) != nullptr, "eviction: loads card " + std::to_string(i));
    }
    // Touch in known LRU order: 0 (oldest unused), 1, 2, 3, 4 (newest unused); 5 is marked in-use.
    for (int i = 0; i < SINGERS; ++i) check(card(Who(i)) != nullptr, "eviction: touch card " + std::to_string(i));
    const uint32_t inUse = 1u << uint32_t(SINGERS - 1);
    const int dropped = evictUnusedCards(inUse, 2);
    check(dropped == SINGERS - 3, "eviction: drops oldest unused cards down to keepUnused=2");
    check(card(Who(0)) == nullptr && card(Who(1)) == nullptr && card(Who(2)) == nullptr, "eviction: LRU unused cards evicted");
    check(card(Who(3)) != nullptr && card(Who(4)) != nullptr, "eviction: most-recent unused cards kept");
    check(card(Who(5)) != nullptr, "eviction: in-use card kept");
    // Engine::collectGarbage() (called by Studio::idle()) evicts unused cards from Shelf::kept.
    const int allDropped = evictUnusedCards(0, 0);
    check(allDropped == 3 && card(Who(5)) == nullptr, "eviction: evictUnusedCards(0, 0) clears remaining cards");
    // Prepare a silent song first (prepareSingers probes card 0 and setSong calls collectGarbage),
    // then load all 6 cards in strict order 0..5 and verify Studio::idle() -> Engine::collectGarbage()
    // evicts the oldest 4 unused cards from Shelf::kept, keeping only 4 and 5.
    {
        auto st = std::make_unique<s88::Studio>();
        st->prepare(48000, 256);
        st->setSong(songOf(0));
        std::shared_ptr<const Card> refs2[SINGERS];
        for (int i = 0; i < SINGERS; ++i) {
            const std::string b = readBytes(Who(i));
            refs2[i] = loadCard(reinterpret_cast<const uint8_t*>(b.data()), b.size(), i);
            check(bool(refs2[i]) && card(Who(i)) != nullptr, "eviction: reload " + std::to_string(i));
        }
        float l[256], r[256];
        st->engine().process(l, r, nullptr, 256, nullptr, 0);
        st->idle();
        int alive = 0;
        for (int i = 0; i < SINGERS; ++i) alive += card(Who(i)) != nullptr;
        check(alive == 2, "eviction: collectGarbage trims Shelf::kept to 2 LRU unused cards");
        check(card(Who(0)) == nullptr && card(Who(1)) == nullptr && card(Who(2)) == nullptr && card(Who(3)) == nullptr, "eviction: oldest 4 unused cards evicted by collectGarbage");
        check(card(Who(4)) != nullptr && card(Who(5)) != nullptr, "eviction: newest 2 unused cards kept by collectGarbage");
    }
    // Restore SOPRANO and BASS for bend() if run standalone.
    for (Who w : { SOPRANO, BASS }) {
        const std::string b = readBytes(w);
        loadCard(reinterpret_cast<const uint8_t*>(b.data()), b.size(), w);
    }
}
// Estimate fundamental frequency via normalized autocorrelation in [280 Hz, 780 Hz] (G4..D5 soprano range)
double estimateF0(const std::vector<float>& x, size_t i0, size_t i1, double sr = 48000.0) {
    const int lagMin = int(sr / 780.0), lagMax = int(sr / 280.0);
    if (i1 <= i0 + size_t(lagMax) + 2) return 0.0;
    const size_t n = i1 - i0 - size_t(lagMax);
    std::vector<double> corr(size_t(lagMax + 2), 0.0);
    int bestLag = lagMin;
    double best = -1.0;
    for (int lag = lagMin; lag <= lagMax; ++lag) {
        double num = 0.0, e0 = 0.0, e1 = 0.0;
        for (size_t i = 0; i < n; ++i) {
            const double a = x[i0 + i], b = x[i0 + i + size_t(lag)];
            num += a * b; e0 += a * a; e1 += b * b;
        }
        const double r = (e0 > 1e-10 && e1 > 1e-10) ? num / std::sqrt(e0 * e1) : 0.0;
        corr[size_t(lag)] = r;
        if (r > best) { best = r; bestLag = lag; }
    }
    if (best < 0.3) return 0.0;
    double refined = double(bestLag);
    if (bestLag > lagMin && bestLag < lagMax) {
        const double a = corr[size_t(bestLag - 1)], b = corr[size_t(bestLag)], c = corr[size_t(bestLag + 1)];
        const double d = a - 2.0 * b + c;
        if (std::fabs(d) > 1e-12) refined += 0.5 * (a - c) / d;
    }
    return sr / refined;
}
void bend() {
    constexpr int BLOCK = 128, SR = 48000;
    // 1. Sketched per-note bend curve (x.b) playback on Soprano, sung (engine: 6, voiceType: 3)
    {
        const std::string song =
            "{\"v\":5,\"name\":\"BEND TEST\",\"bpm\":120,\"tracks\":[{"
            "\"name\":\"SOPRANO\",\"mode\":0,\"level\":80,\"lyric\":\"ah\",\"patch\":{"
            "\"name\":\"Soprano, sung\",\"level\":100,\"ops\":[{\"type\":\"VOICE\",\"engine\":6,\"voiceType\":3,\"level\":100},"
            "{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}]},"
            "\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":["
            "{\"s\":0,\"n\":67,\"l\":16,\"v\":100,\"x\":{\"b\":[0,0,4,0,8,7,16,7]}}]}]}],"
            "\"scenes\":[{\"id\":\"s0\",\"name\":\"A\",\"pats\":[0]}],\"sections\":[{\"scene\":\"s0\",\"bars\":2}]}";
        auto st = std::make_unique<s88::Studio>();
        st->prepare(SR, BLOCK);
        st->setSong(song);
        Command play; play.type = Command::Play;
        st->command(play);
        std::vector<float> l(SR * 2 / BLOCK * BLOCK), r(l.size());
        for (size_t at = 0; at < l.size(); at += BLOCK)
            st->engine().process(&l[at], &r[at], nullptr, BLOCK, nullptr, 0);
        const double f0Early = estimateF0(l, size_t(SR * 0.25), size_t(SR * 0.45), SR);
        const double f0Late  = estimateF0(l, size_t(SR * 1.25), size_t(SR * 1.55), SR);
        const double ratio = f0Early > 0 ? f0Late / f0Early : 0.0;
        std::printf("bend playback   early %.1f Hz, late %.1f Hz, ratio %.3f\n", f0Early, f0Late, ratio);
        check(f0Early > 300.0 && f0Late > 450.0 && ratio > 1.38 && ratio < 1.62, "bend: soprano playback follows sketched x.b curve");
    }
    // 2. Live pitchBend command on non-selected soprano track (midiCh: 0)
    {
        const std::string song =
            "{\"v\":5,\"name\":\"LIVE BEND\",\"bpm\":120,\"tracks\":["
            "{\"name\":\"EMPTY\",\"mode\":0,\"level\":80,\"patch\":{\"name\":\"P\",\"level\":100,\"ops\":[{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}]},\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[]}],"
            "\"midiCh\":0},"
            "{\"name\":\"SOPRANO\",\"mode\":0,\"level\":80,\"midiCh\":0,\"lyric\":\"ah\",\"patch\":{"
            "\"name\":\"Soprano, sung\",\"level\":100,\"ops\":[{\"type\":\"VOICE\",\"engine\":6,\"voiceType\":3,\"level\":100},"
            "{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}]},\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[]}]}],"
            "\"scenes\":[{\"id\":\"s0\",\"name\":\"A\",\"pats\":[0,0]}],\"sections\":[{\"scene\":\"s0\",\"bars\":2}]}";
        auto st = std::make_unique<s88::Studio>();
        st->prepare(SR, BLOCK);
        st->setSong(song);
        bool ok = false;
        st->call("select", Json::parse("[0]"), ok);
        st->call("noteOn", Json::parse("[1,67,100]"), ok);
        std::vector<float> early(size_t(SR * 0.48) / BLOCK * BLOCK), late(early.size()), r(early.size());
        for (size_t at = 0; at < early.size(); at += BLOCK)
            st->engine().process(&early[at], &r[at], nullptr, BLOCK, nullptr, 0);
        const double f0Early = estimateF0(early, size_t(SR * 0.25), size_t(SR * 0.45), SR);
        st->call("pitchBend", Json::parse("[1,7]"), ok);
        check(ok, "bend: pitchBend command handled");
        for (size_t at = 0; at < late.size(); at += BLOCK)
            st->engine().process(&late[at], &r[at], nullptr, BLOCK, nullptr, 0);
        const double f0Late = estimateF0(late, size_t(SR * 0.25), size_t(SR * 0.45), SR);
        st->call("pitchBend", Json::parse("[1,0]"), ok);
        st->call("noteOff", Json::parse("[1,67]"), ok);
        const double ratio = f0Early > 0 ? f0Late / f0Early : 0.0;
        std::printf("bend live       early %.1f Hz, late %.1f Hz, ratio %.3f\n", f0Early, f0Late, ratio);
        check(f0Early > 300.0 && f0Late > 450.0 && ratio > 1.38 && ratio < 1.62, "bend: live pitchBend moves non-selected soprano track");
    }
}
void wav(const std::string& path, const std::string& name, int rate) {
    // (from where the phrase's plan begins, so that tools/sing/tests can measure the one by the other)
    std::vector<float> x = asInASong(name, rate, 128);
    x.erase(x.begin(), x.begin() + long((1 - read("tests/fixtures/singer/" + name + ".plan.json")["beats"][0].num()) * rate + 0.5));
    const float gain = float(s88m::pow(10.0, double(card(SOPRANO)->gain) / 20));
    std::ofstream f(path, std::ios::binary);
    const auto u32 = [&](uint32_t v) { for (int i = 0; i < 4; ++i) f.put(char(v >> (8 * i))); };
    f << "RIFF"; u32(uint32_t(36 + x.size() * 2)); f << "WAVEfmt "; u32(16); u32(1 | (1 << 16)); u32(uint32_t(rate)); u32(uint32_t(rate * 2)); u32(2 | (16 << 16));
    f << "data"; u32(uint32_t(x.size() * 2));
    for (float v : x) { const int16_t i = int16_t(std::max(-32767.f, std::min(32767.f, v * gain * 32767))); f.put(char(i & 255)); f.put(char(i >> 8)); }
}

void cost() {
    using clock = std::chrono::steady_clock;
    const auto since = [](clock::time_point t) { return std::chrono::duration<double>(clock::now() - t).count(); };
    auto t = clock::now();
    const Studio s(48000);
    std::printf("the noise and the phases: %.0f ms, once\n", since(t) * 1000);
    t = clock::now();
    const std::vector<Frame> f = sing("slow", *card(SOPRANO), 3000);
    std::printf("the net: %.2f%% of a core\n", since(t) / 15 * 100);
    t = clock::now();
    const std::vector<float> x = sound(f, s, 3, 3000 * 240);
    std::printf("the sound: %.2f%% of a core (%.3f)\n", since(t) / 15 * 100, std::sqrt(power(x)));
    std::printf("a singer: %.0f kB of memory; all of them, %.1f MB\n", double(sizeof(Line)) / 1000, 2.1 + 20 * 57000 * 2 / 1e6);
}
} // namespace

int main(int argc, char** argv) {
    const std::string what = argc > 1 ? argv[1] : "";
    if (what.empty() || what == "plan") plans();
    if (what.empty() || what == "phrase") phrased();
    if (what.empty() || what == "quick") quick();
    if (what != "plan" && what != "phrase" && what != "quick" && openCard(SOPRANO) && openCard(BASS)) {
        for (int i = 1; i < SINGERS; ++i) if (openCard(Who(i))) {
            auto c = card(Who(i));
            check(c->habits.steps == 0 && c->habits.depth > 0 && c->habits.swell > 0, "a phrased singer");
            check(c->high.steps > 10 && isVowel(c->vowel), "a full range and a resting vowel");
        }
        for (Who who : { SOPRANO, BASS }) {
            if (what.empty() || what == "frames") frames(who);
            if (what.empty() || what == "sound") sounds(who);
        }
        if (what.empty() || what == "frames") under();
        if (what.empty() || what == "split") splitSingers();
        if (what.empty() || what == "line") { lines(); glides(); groups(); }
        if (what.empty() || what == "goes") { goes(); eviction(); }
        if (what.empty() || what == "goes" || what == "bend") bend();
        if (what == "cost") cost();
        if (what == "wav" && argc > 3) wav(argv[2], argv[3], argc > 4 ? std::atoi(argv[4]) : 48000);
    }
    std::printf(bad ? "%d failed\n" : "ok\n", bad);
    return bad != 0;
}
