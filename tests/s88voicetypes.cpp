// The choir tuned and its characters (roadmap 14.2, 14.3; spec section 21, "Voice types" and "COARSE and FINE"):
// a VOICE's COARSE and FINE move the sung pitch (+12 an octave up, +50 cents a quarter tone), 0/0 renders as a song
// without them; each voice type's tract and range are as the table has them, a character sings a note in its range
// where it is and one outside it an octave (or more) in, and each sings about as loud as the TENOR.
#include "../src/stellate88/Studio.h"
#include "../src/stellate88/Speech.h"
#include "Pitch.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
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
constexpr int BLOCK = 256;

double rms(const std::vector<float>& x, size_t a, size_t b) {
    b = std::min(b, x.size());
    double s = 0;
    for (size_t i = a; i < b; ++i) s += double(x[i]) * x[i];
    return b > a ? std::sqrt(s / double(b - a)) : 0;
}
void writeWav(const std::string& path, const std::vector<float>& mono) {
    std::ofstream f(path, std::ios::binary);
    auto u32 = [&](uint32_t v) { f.write(reinterpret_cast<const char*>(&v), 4); };
    auto u16 = [&](uint16_t v) { f.write(reinterpret_cast<const char*>(&v), 2); };
    const uint32_t bytes = uint32_t(mono.size() * 2);
    f.write("RIFF", 4); u32(36 + bytes); f.write("WAVEfmt ", 8); u32(16); u16(1); u16(1); u32(uint32_t(SR)); u32(uint32_t(SR) * 2); u16(2); u16(16);
    f.write("data", 4); u32(bytes);
    for (float x : mono) u16(uint16_t(int16_t(std::lround(std::clamp(x, -1.f, 1.f) * 32767))));
}

struct Rig {
    Studio studio;
    std::vector<float> L = std::vector<float>(BLOCK), R = std::vector<float>(BLOCK);
    Rig() { studio.prepare(SR, BLOCK); }
    Engine& e() { return studio.engine(); }
    void song(const std::string& op, const std::string& lyric = "ah", int vib = 0, const std::string& notes = "[]", double bpm = 120) {
        const std::string patch = "{\"name\":\"P\",\"algo\":11,\"filter\":0,\"level\":90,\"glide\":0,\"speech\":{\"rate\":100,\"size\":100,\"vib\":" + std::to_string(vib) + ",\"glide\":35},\"ops\":[" + op + "]}";
        const std::string s = "{\"v\":2,\"name\":\"V\",\"bpm\":" + std::to_string(bpm) + ",\"key\":0,\"scale\":\"MAJOR\",\"master\":80,\"tracks\":[{\"name\":\"V\",\"mode\":1,\"level\":100,\"pan\":0,\"lyric\":\"" + lyric +
                              "\",\"patch\":" + patch + ",\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":" + notes + "}]}],\"fx\":[{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}],\"machine\":{\"dac\":\"CLEAN\"}}";
        if (!studio.setSong(s)) std::printf("bad song: %s\n", s.c_str());
        studio.command({ Command::Stop });
        studio.command({ Command::AllOff });
        block();
    }
    void block() { e().process(L.data(), R.data(), nullptr, BLOCK); studio.idle(); }
    std::vector<float> run(double secs) {
        std::vector<float> out;
        for (int b = 0; b < int(secs * SR / BLOCK); ++b) {
            block();
            for (int i = 0; i < BLOCK; ++i) out.push_back((L[size_t(i)] + R[size_t(i)]) * 0.5f);
        }
        return out;
    }
    std::vector<float> hold(int note, double secs) {
        e().noteOn(0, note, 100);
        auto x = run(secs);
        e().noteOff(0, note);
        auto y = run(0.4);
        x.insert(x.end(), y.begin(), y.end());
        return x;
    }
};
const char* ENV = "\"env\":{\"a\":5,\"d\":400,\"s\":100,\"r\":120}";
std::string voice(int type, const std::string& more = "") {
    return "{\"type\":\"VOICE\",\"level\":100,\"choir\":1,\"harmony\":0,\"voiceType\":" + std::to_string(type) + "," + ENV +
           ",\"vibReg\":100,\"scoop\":0,\"spread\":0" + (more.empty() ? "" : "," + more) + "}";
}
// the held vowel's F0 (YIN's median, 0.5 .. 1.3 s)
double f0Of(const std::vector<float>& x) {
    std::vector<double> fs;
    for (const auto& f : pitch::track(x, SR, 0.01, 0.09, 25, 1800, 0.3, -60, 0.1)) if (f.hz > 0 && f.t > 0.5 && f.t < 1.3) fs.push_back(f.hz);
    return fs.empty() ? 0 : pitch::pct(fs, 50);
}
double hzOf(double midi) { return 440 * std::pow(2.0, (midi - 69) / 12); }
} // namespace

int main() {
    Rig rig;
    const char* wavDir = std::getenv("S88_VOICETYPES_WAV"); // a directory: one short phrase per character, for listening

    // ---- 14.2: COARSE and FINE ----
    {
        // (each on a machine of its own: the engine's seeds go on from one note to the next)
        Rig r1, r2;
        r1.song(voice(VT_TENOR));
        const auto a = r1.hold(57, 1.4);
        r2.song(voice(VT_TENOR, "\"singCoarse\":0,\"singFine\":0"));
        const auto b = r2.hold(57, 1.4);
        check(a == b, "COARSE 0, FINE 0 sing exactly as a VOICE without them (an older song)");
        // an operator made a VOICE keeps the oscillator's FINE and the sample's COARSE: the singer does not hear them
        Rig r3;
        r3.song(voice(VT_TENOR, "\"coarse\":5,\"fine\":6,\"ratio\":3"));
        check(a == r3.hold(57, 1.4), "an older song's VOICE with an OSC's FINE 6 and a SAMPLE's COARSE 5 left on it sings as it did");
        const double f = f0Of(a);
        check(std::abs(f / hzOf(57) - 1) < 0.01, "the note as played: " + std::to_string(f) + " Hz for A3");
        rig.song(voice(VT_TENOR, "\"singCoarse\":12"));
        const double up = f0Of(rig.hold(57, 1.4));
        check(std::abs(up / hzOf(69) - 1) < 0.01, "COARSE +12 sings an octave up: " + std::to_string(up) + " Hz for A3 (A4 440)");
        rig.song(voice(VT_TENOR, "\"singCoarse\":-7"));
        const double dn = f0Of(rig.hold(57, 1.4));
        check(std::abs(dn / hzOf(50) - 1) < 0.01, "COARSE -7 sings a fifth down: " + std::to_string(dn) + " Hz");
        rig.song(voice(VT_TENOR, "\"singFine\":50"));
        const double q = f0Of(rig.hold(57, 1.4));
        const double cents = 1200 * std::log2(q / f);
        // (12: each note wanders its own few cents, as the singers measured, 3 cents SD; it was 6)
        check(std::abs(cents - 50) < 12, "FINE +50 sings a quarter tone up: " + std::to_string(cents) + " cents");
        // a character's COARSE goes on after its octave: a CHILD's COARSE -12 sings under its range
        rig.song(voice(VT_CHILD, "\"singCoarse\":-12"));
        const double c = f0Of(rig.hold(72, 1.4));
        check(std::abs(c / hzOf(60) - 1) < 0.015, "a CHILD's COARSE -12 is an octave under its note (C5 sung at C4): " + std::to_string(c) + " Hz");
        // CUBE with its sung vowels (the tables' SUNG VOWEL CUBE, as the app has it): the demo's singer, an ALTO, COARSE 0 and +7
        {
            std::string ui = "ui";
            for (const char* d : { "ui", "../ui", "../../ui" }) if (std::ifstream(std::string(d) + "/tables.json")) { ui = d; break; }
            auto rd = [](const std::string& p) { std::ifstream f(p, std::ios::binary); std::stringstream q; q << f.rdbuf(); return q.str(); };
            const std::string tj = rd(ui + "/tables.json"), tw = rd(ui + "/tables.wav");
            for (int sc : { 0, 7, -5 }) {
                Rig rc;
                rc.studio.loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
                rc.song(voice(1, "\"engine\":3,\"singCoarse\":" + std::to_string(sc)));
                const double h = f0Of(rc.hold(57, 1.4));
                check(std::abs(h / hzOf(57 + sc) - 1) < 0.015, "CUBE, its vowels loaded, COARSE " + std::to_string(sc) + ": " + std::to_string(h) + " Hz, " + std::to_string(hzOf(57 + sc)) + " wanted");
            }
        }
        // every engine hears it: RESON, TUBE, FOF and CUBE each sung a fifth up
        for (int e = 0; e < 4; ++e) {
            Rig re;
            re.song(voice(VT_TENOR, "\"engine\":" + std::to_string(e) + ",\"singCoarse\":7"));
            const double h = f0Of(re.hold(57, 1.4));
            check(std::abs(h / hzOf(64) - 1) < 0.015, "engine " + std::to_string(e) + ": COARSE +7 sings a fifth up: " + std::to_string(h) + " Hz for A3 (E4 330)");
        }
        // the SECOND voice: each VOICE operator is a section of its own (spec 21), so the second's COARSE, ENGINE and
        // type are its own, not the first's. The first silent (LEVEL 0), the second heard alone
        {
            auto quiet = [](const std::string& more) { std::string s = voice(VT_TENOR, more); return s.replace(s.find("\"level\":100"), 11, "\"level\":0"); };
            const std::string off = "{\"type\":\"OFF\"}";
            for (int e = 0; e < 4; ++e) {
                Rig r2;
                r2.song(quiet("\"singCoarse\":0") + "," + voice(VT_TENOR, "\"engine\":" + std::to_string(e) + ",\"singCoarse\":7") + "," + off + "," + off);
                const double h = f0Of(r2.hold(57, 1.4));
                check(std::abs(h / hzOf(64) - 1) < 0.015, "the second VOICE (engine " + std::to_string(e) + "), COARSE +7 under a first at 0: " + std::to_string(h) + " Hz for A3 (E4 330)");
            }
            Rig r3;
            r3.song(quiet("\"singCoarse\":12") + "," + voice(VT_TENOR, "\"singCoarse\":-12") + "," + off + "," + off);
            const double lo = f0Of(r3.hold(57, 1.4));
            check(std::abs(lo / hzOf(45) - 1) < 0.015, "the second VOICE's COARSE -12, the first's +12: the second sings an octave down: " + std::to_string(lo) + " Hz");
            // both heard: the first at the note, the second an octave up; the sum's period is the first's
            Rig r4;
            r4.song(voice(VT_TENOR) + "," + voice(VT_TENOR, "\"singCoarse\":12") + "," + off + "," + off);
            const auto both = r4.hold(57, 1.4);
            Rig r5;
            r5.song(voice(VT_TENOR) + "," + voice(VT_TENOR) + "," + off + "," + off);
            const auto same = r5.hold(57, 1.4);
            check(both != same, "two sections, the second an octave up, are not the one choir twice");
        }
    }

    // ---- 14.3: the voice types ----
    struct Spec { int type; const char* name; float len; int lo, hi; };
    const Spec specs[] = {
        { VT_CHILD, "CHILD", 12.0f, 60, 84 }, { VT_OLDMAN, "OLD MAN", 18.0f, 43, 64 }, { VT_OLDWOMAN, "OLD WOMAN", 15.2f, 55, 77 },
        { VT_GIANT, "GIANT", 26.0f, 26, 48 }, { VT_CHIPMUNK, "CHIPMUNK", 10.5f, 72, 91 }, { VT_DIVA, "DIVA", 14.2f, 62, 93 },
        { VT_MONK, "MONK", 18.5f, 38, 57 },
        // the doomed workstation's (roadmap, "The doomed workstation")
        { VT_GHOST, "GHOST CHOIR", 15.0f, 52, 79 }, { VT_BREATHER, "BREATHER", 21.0f, 33, 53 }, { VT_GOBLINS, "GOBLINS", 10.0f, 67, 88 },
        { VT_COCAINE, "COCAINE", 16.5f, 55, 79 }, { VT_LUTEFISK, "LUTEFISK", 17.0f, 50, 74 }, { VT_PRIMASOW, "PRIMA SOW", 13.8f, 60, 91 },
        { VT_PONDTENOR, "POND TENOR", 16.0f, 50, 74 },
    };
    // the classic six are as they were (their tracts; they sing any note)
    {
        const float old[6] = { 19.0f, 17.5f, 15.6f, 14.6f, 17.5f, 17.5f };
        bool same = true;
        for (int t = 0; t < 6; ++t) same = same && voiceTypeLen(t) == old[t] && !voiceTypeInfo(t).keep && voiceTypeInfo(t).wobble == 0 && voiceTypeInfo(t).gain == 1;
        check(same, "BASS .. WHISPER keep their tracts, no range kept, no wobble");
        rig.song(voice(VT_TENOR));
        const double f = f0Of(rig.hold(84, 1.4));
        check(std::abs(f / hzOf(84) - 1) < 0.01, "a TENOR still sings C6 where it is (no range kept): " + std::to_string(f) + " Hz");
    }
    double tenorRms = 0;
    {
        rig.song(voice(VT_TENOR), "ah", 20);
        const auto x = rig.hold(55, 1.4);
        tenorRms = rms(x, size_t(0.4 * SR), size_t(1.3 * SR));
    }
    if (std::getenv("S88_VT_CLASSIC")) for (int t = 0; t < 4; ++t) for (int nt : { 47, 55, 66, 72, 81 }) {
        rig.song(voice(t), "ah", 20);
        const auto x = rig.hold(nt, 1.4);
        std::printf("     classic %d at %d: %+.1f dB\n", t, nt, 20 * std::log10(rms(x, size_t(0.4 * SR), size_t(1.3 * SR)) / tenorRms));
    }
    for (const auto& sp : specs) {
        const VoiceTypeInfo& ti = voiceTypeInfo(sp.type);
        const std::string nm = sp.name;
        check(nm == ti.name && ti.len == sp.len && ti.lo == sp.lo && ti.hi == sp.hi && ti.keep,
              nm + ": a tract of " + std::to_string(ti.len) + " cm, MIDI " + std::to_string(ti.lo) + ".." + std::to_string(ti.hi) + ", kept");
        // the singer's formants scaled by the tract (17.5 cm the phoneme table's)
        {
            Choir ch;
            Seg g;
            phoneme("AA", g);
            ChoirSetup su;
            su.voiceType = sp.type;
            ch.start(&g, 1, 0, false, su, SR);
            check(std::abs(ch.singer(0).scale - 17.5f / sp.len) < 1e-4f, nm + ": its formants scaled by 17.5 / " + std::to_string(sp.len));
        }
        // its range: the middle sung where it is, a note an octave under it and one over it sung inside it
        const int mid = (sp.lo + sp.hi) / 2;
        const int cases[3][2] = { { mid, mid }, { sp.lo - 12, sp.lo }, { sp.hi + 5, sp.hi + 5 - 12 } };
        for (const auto& cs : cases) {
            rig.song(voice(sp.type));
            const double f = f0Of(rig.hold(cs[0], 1.4));
            char b[200];
            std::snprintf(b, sizeof b, "%s sings MIDI %d at %d: %.1f Hz for %.1f", sp.name, cs[0], cs[1], f, hzOf(cs[1]));
            // (a bounce or a cackle moves the pitch about: there the octave is what is checked, within a semitone and a half)
            check(std::abs(f / (hzOf(cs[1]) * std::exp2(ti.sharp / 1200)) - 1) < (ti.bounce > 0 || ti.cackle > 0 ? 0.1 : 0.015), b);
        }
        // its level, with its own vibrato and wobble: within 4 dB of the TENOR's (the AGC evens the vowels; SMART MIX
        // measures what is left)
        rig.song(voice(sp.type), "ah", 20);
        const auto x = rig.hold(mid, 1.4);
        const double d = 20 * std::log10(std::max(1e-9, rms(x, size_t(0.4 * SR), size_t(1.3 * SR))) / tenorRms);
        char b[160];
        std::snprintf(b, sizeof b, "%s at MIDI %d is %+.1f dB against the TENOR at G3", sp.name, mid, d);
        check(std::abs(d) < 4, b);
        if (wavDir != nullptr && *wavDir) { // a short phrase, for listening
            rig.song(voice(sp.type, "\"vibReg\":40,\"scoop\":15,\"spread\":20"), "la la la la", 30,
                     "[{\"s\":0,\"n\":" + std::to_string(mid - 5) + ",\"v\":100,\"l\":3},{\"s\":4,\"n\":" + std::to_string(mid) +
                     ",\"v\":100,\"l\":3},{\"s\":8,\"n\":" + std::to_string(mid + 4) + ",\"v\":100,\"l\":3},{\"s\":12,\"n\":" + std::to_string(mid + 7) + ",\"v\":100,\"l\":4}]", 90);
            rig.studio.command({ Command::Play });
            const auto y = rig.run(3.0);
            rig.studio.command({ Command::Stop });
            std::string f = nm;
            std::replace(f.begin(), f.end(), ' ', '_');
            writeWav(std::string(wavDir) + "/voice_" + f + ".wav", y);
        }
    }
    // ---- the doomed workstation's singers: what each does that the others don't ----
    {
        // a Choir on its own, held on AA at 220 Hz for secs; out: its singers' pitches (semitones re A4) at the end
        auto sing = [](int type, double secs, int* singers = nullptr, int* seg = nullptr) {
            static Seg segs[8];
            const char* ph[8] = { "L", "AA", "L", "AA", "L", "AA", "L", "AA" };
            for (int i = 0; i < 8; ++i) phoneme(ph[i], segs[i]);
            Choir ch;
            ChoirSetup su;
            su.voiceType = type;
            su.singers = 1;
            su.scatter = 0;
            ch.start(segs, seg != nullptr ? 8 : 1, seg != nullptr ? 7 : 0, false, su, SR);
            ChoirCtl c;
            c.hz = 220;
            float L = 0, R = 0;
            for (int b = 0; b < int(secs * SR / 16); ++b) { ch.control(16, c); for (int i = 0; i < 16; ++i) ch.run(0, L, R); }
            if (singers != nullptr) *singers = ch.singers();
            if (seg != nullptr) *seg = ch.segIndex();
            std::vector<double> px;
            for (int i = 0; i < ch.singers(); ++i) px.push_back(ch.singer(i).px);
            return px;
        };
        auto width = [](const std::vector<double>& v) { return 100 * (*std::max_element(v.begin(), v.end()) - *std::min_element(v.begin(), v.end())); };
        int nGhost = 0, nGob = 0, nTen = 0;
        const double early = width(sing(VT_GHOST, 0.3, &nGhost)), late = width(sing(VT_GHOST, 2.5));
        sing(VT_GOBLINS, 0.1, &nGob);
        sing(VT_TENOR, 0.1, &nTen);
        check(nGhost == 3 && nGob == 4 && nTen == 1, "a GHOST CHOIR is three at least, GOBLINS four, a TENOR as many as asked (" + std::to_string(nGhost) + ", " + std::to_string(nGob) + ", " + std::to_string(nTen) + ")");
        char b[200];
        std::snprintf(b, sizeof b, "the GHOST CHOIR drifts apart: %.0f cents between its singers at 0.3 s, %.0f at 2.5 s", early, late);
        check(late > early + 25, b);
        int segT = 0, segG = 0, segC = 0;
        sing(VT_TENOR, 0.5, nullptr, &segT);
        sing(VT_GOBLINS, 0.5, nullptr, &segG);
        sing(VT_COCAINE, 0.5, nullptr, &segC);
        std::snprintf(b, sizeof b, "GOBLINS and COCAINE talk faster: after half a second at segment %d and %d, the TENOR at %d", segG, segC, segT);
        check(segG > segT && segC > segT, b);
        // COCAINE pushed sharp: against a TENOR on the same note
        rig.song(voice(VT_TENOR));
        const double ft = f0Of(rig.hold(64, 1.4));
        rig.song(voice(VT_COCAINE));
        const double fc = f0Of(rig.hold(64, 1.4));
        std::snprintf(b, sizeof b, "COCAINE sings %.0f cents sharp of the TENOR", 1200 * std::log2(fc / ft));
        check(std::abs(1200 * std::log2(fc / ft) - 30) < 8, b);
        // LUTEFISK's sing-song: its pitch moves over two semitones each way within a held note, the TENOR's not one
        auto swing = [&](int type) {
            rig.song(voice(type));
            std::vector<double> fs;
            for (const auto& f : pitch::track(rig.hold(62, 1.4), SR, 0.01, 0.09, 25, 1800, 0.3, -60, 0.1)) if (f.hz > 0 && f.t > 0.5 && f.t < 1.3) fs.push_back(12 * std::log2(f.hz / 440));
            return fs.empty() ? 0 : pitch::pct(fs, 95) - pitch::pct(fs, 5);
        };
        const double sl = swing(VT_LUTEFISK), st = swing(VT_TENOR);
        std::snprintf(b, sizeof b, "LUTEFISK bounces: %.1f semitones from low to high in a held note, the TENOR %.1f", sl, st);
        check(sl > 2.5 && st < 1, b);
        // the GHOST CHOIR's long tail: more of it left 0.3 s after the key is let go than of a TENOR
        auto tail = [&](int type) {
            rig.song(voice(type));
            const auto x = rig.hold(64, 1.0);
            return rms(x, size_t(1.25 * SR), size_t(1.4 * SR)) / std::max(1e-9, rms(x, size_t(0.6 * SR), size_t(0.95 * SR)));
        };
        const double tg = tail(VT_GHOST), tt = tail(VT_TENOR);
        std::snprintf(b, sizeof b, "the GHOST CHOIR's tail: %.1f dB 0.3 s after the key, the TENOR's %.1f dB", 20 * std::log10(std::max(1e-9, tg)), 20 * std::log10(std::max(1e-9, tt)));
        check(tg > tt * 4, b);
        // the noses: a POND TENOR's and a PRIMA SOW's nasal, a BREATHER's breath
        check(voiceTypeInfo(VT_PONDTENOR).nasal >= 50 && voiceTypeInfo(VT_PRIMASOW).nasal >= 50 && voiceTypeInfo(VT_PRIMASOW).swoop > 2 && voiceTypeInfo(VT_BREATHER).breath > 0.3f,
              "the POND TENOR and the PRIMA SOW sing through their noses, the SOW swoops, the BREATHER breathes");
        // every singer added sings about as loud as the TENOR (above), and none of the first thirteen moved
        bool none = true;
        for (int t = 0; t < 13; ++t) { const auto& i = voiceTypeInfo(t); none = none && i.sharp == 0 && i.nasal == 0 && i.round == 0 && i.bounce == 0 && i.swoop == 0 && i.apart == 0 && i.cackle == 0 && i.speed == 1 && i.tail == 0 && i.minSingers == 1; }
        check(none, "the first thirteen singers are as they were");
    }
    std::printf("%s\n", failures ? "STELLATE 88 VOICE TYPES TEST FAILED" : "STELLATE 88 VOICE TYPES TEST PASSED");
    return failures ? 1 : 0;
}
