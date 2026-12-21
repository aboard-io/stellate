// Text to speech for the formant choir: words to phonemes (a dictionary, then letter-to-sound rules),
// and phonemes to Klatt targets (Seg) with the stops split into closure, burst and aspiration.
// The targets follow Klatt (1980) and Peterson & Barney's male averages; the choir scales the tract.
#include "Model.h"
#include <cstring>
#include <unordered_map>
#include "PhonemeStream.h"
#include "Tract.h"
#include "Words.h"
#include <cmath>
#include <algorithm>
#include <cctype>
#include <cstdio>
#include <cstring>
#include <map>

namespace s88 {

namespace {
struct PhRow {
    const char* k;
    char kind;
    float dur, f1, f2, f3, b1, b2, b3, av, ah, af, ab, fp1, bp1, ap1, fp2, bp2, ap2, nasal;
};
// name kind dur | F1 F2 F3 | B1 B2 B3 | AV AH AF AB | FP1 BP1 AP1 | FP2 BP2 AP2 | nasal
const PhRow TABLE[] = {
    { "IY", 'V', 140, 280, 2250, 2890, 50, 100, 170, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0 },
    { "IH", 'V', 100, 400, 1920, 2560, 60, 100, 150, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0 },
    { "EH", 'V', 110, 550, 1770, 2490, 60, 100, 150, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0 },
    { "AE", 'V', 150, 690, 1660, 2490, 70, 110, 160, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0 },
    { "AA", 'V', 150, 710, 1100, 2540, 80, 90, 160, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0 },
    { "AO", 'V', 150, 590, 880, 2540, 70, 80, 160, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0 },
    { "UH", 'V', 100, 450, 1030, 2380, 60, 90, 150, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0 },
    { "UW", 'V', 140, 310, 870, 2250, 50, 80, 150, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0 },
    { "AH", 'V', 100, 620, 1220, 2550, 70, 90, 160, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0 },
    { "ER", 'V', 140, 470, 1380, 1690, 60, 90, 110, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0 },
    { "AX", 'V', 60, 500, 1400, 2450, 70, 100, 160, 0.9f, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0 },
    { "OW", 'V', 140, 540, 960, 2400, 70, 90, 150, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0 },
    { "E", 'V', 130, 440, 1980, 2600, 60, 100, 150, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0 },  // a pure close-mid e (Latin, Italian)
    // semivowels and liquids
    { "W", 'S', 60, 290, 610, 2150, 50, 80, 120, 0.85f, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0 },
    { "Y", 'S', 55, 260, 2070, 3020, 40, 150, 250, 0.85f, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0 },
    { "R", 'S', 72, 320, 990, 1240, 65, 80, 75, 0.90f, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0 },
    { "L", 'S', 66, 300, 1180, 3100, 55, 115, 175, 0.88f, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0 },
    { "DX", 'S', 22, 300, 1700, 2600, 60, 100, 200, 0.6f, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0 }, // a tapped R, as Latin and Italian have it
    // nasals: the murmur (the nasal pole and place-specific oral antiformant apart), the higher formants damped
    { "M", 'N', 86, 275, 980, 2120, 58, 200, 220, 0.54f, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1 },
    { "N", 'N', 86, 290, 1720, 2580, 62, 240, 250, 0.54f, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1 },
    { "NG", 'N', 88, 300, 2180, 2860, 68, 260, 270, 0.54f, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1 },
    // fricatives: formants are where the tract is (for the transitions); the noise is in the parallel branch
    { "F", 'F', 104, 340, 950, 2080, 200, 120, 150, 0, 0, 0.46f, 0.08f, 3400, 2800, 0.44f, 1700, 1400, 0.22f, 0 },
    { "V", 'F', 74, 220, 1100, 2080, 60, 120, 150, 0.52f, 0, 0.38f, 0.06f, 3300, 2800, 0.38f, 1650, 1400, 0.20f, 0 },
    { "TH", 'F', 90, 320, 1450, 2540, 200, 90, 200, 0, 0, 0.38f, 0.06f, 4500, 3200, 0.36f, 2500, 1700, 0.14f, 0 },
    { "DH", 'F', 50, 270, 1290, 2540, 60, 80, 170, 0.52f, 0, 0.30f, 0.05f, 4400, 3200, 0.30f, 2400, 1700, 0.12f, 0 },
    { "S", 'F', 110, 320, 1390, 2530, 200, 80, 200, 0, 0, 1, 0.03f, 5800, 900, 1, 7800, 1600, 0.40f, 0 },
    { "Z", 'F', 80, 240, 1390, 2530, 70, 60, 180, 0.55f, 0, 0.65f, 0.03f, 5800, 900, 1, 7800, 1600, 0.35f, 0 },
    { "SH", 'F', 115, 300, 1840, 2650, 200, 100, 300, 0, 0, 1, 0, 2350, 480, 1.0f, 3200, 750, 0.42f, 0 },
    { "ZH", 'F', 84, 300, 1840, 2650, 70, 100, 300, 0.55f, 0, 0.65f, 0, 2350, 480, 1.0f, 3200, 750, 0.42f, 0 },
    { "H", 'A', 60, 500, 1500, 2500, 300, 150, 200, 0, 0.75f, 0, 0, 0, 0, 0, 0, 0, 0, 0 },
    { "_", 'P', 90, 500, 1500, 2500, 70, 100, 150, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0 },
};

Seg fromPh(const PhRow& p) {
    Seg s;
    std::snprintf(s.k, sizeof s.k, "%s", p.k);
    s.kind = p.kind; s.dur = p.dur;
    s.f1 = p.f1; s.f2 = p.f2; s.f3 = p.f3; s.b1 = p.b1; s.b2 = p.b2; s.b3 = p.b3;
    s.av = p.av; s.ah = p.ah; s.af = p.af; s.ab = p.ab;
    s.fp1 = p.fp1; s.bp1 = p.bp1; s.ap1 = p.ap1; s.fp2 = p.fp2; s.bp2 = p.bp2; s.ap2 = p.ap2;
    s.nasal = p.nasal;
    if (std::strcmp(p.k, "M") == 0) { s.nzf = 1000.f; s.nzb = 140.f; }
    else if (std::strcmp(p.k, "N") == 0) { s.nzf = 1700.f; s.nzb = 180.f; }
    else if (std::strcmp(p.k, "NG") == 0) { s.nzf = 2800.f; s.nzb = 260.f; }
    return s;
}

void tubeTargets(std::vector<Seg>& s);
const std::map<std::string, Seg>& PH() {
    static const std::map<std::string, Seg> m = [] {
        std::map<std::string, Seg> p;
        for (const auto& e : TABLE) { std::vector<Seg> one { fromPh(e) }; tubeTargets(one); p[e.k] = one[0]; }
        return p;
    }();
    return m;
}

// a stop: closure (silent, or a voice bar if voiced) at the place's locus, the burst, and for the
// unvoiced ones the aspiration (the following vowel's formants, filled in by finish())
void stop(const char* k, std::vector<Seg>& out) {
    struct Stop { const char* k; bool voiced; float f2, f3, close, burst, asp, fp1, bp1, ap1, fp2, bp2, ap2, ab; };
    static const Stop stops[] = {
        { "P", false, 900, 2150, 56, 12, 46, 800, 1500, 0.30f, 0, 0, 0, 0.32f },
        { "B", true, 900, 2150, 42, 11, 0, 800, 1500, 0.28f, 0, 0, 0, 0.28f },
        { "T", false, 1700, 2600, 52, 14, 52, 4500, 1150, 0.96f, 3000, 780, 0.34f, 0.16f },
        { "D", true, 1700, 2600, 38, 13, 0, 4500, 1100, 0.88f, 3000, 760, 0.30f, 0.12f },
        { "K", false, 1990, 2850, 54, 18, 56, 2300, 300, 1.00f, 3200, 680, 0.45f, 0.05f },
        { "G", true, 1990, 2850, 40, 17, 0, 2300, 280, 1.00f, 3200, 640, 0.42f, 0.05f },
    };
    for (const auto& s : stops) {
        if (std::strcmp(s.k, k) != 0) continue;
        Seg c = PH().at("_");
        std::snprintf(c.k, sizeof c.k, "%s", k);
        c.kind = 'C';
        c.dur = s.close;
        c.f1 = s.voiced ? 200 : 280; c.f2 = s.f2; c.f3 = s.f3; c.b1 = 80; c.b2 = 120; c.b3 = 180;
        c.av = s.voiced ? 0.3f : 0; // the voice bar
        out.push_back(c);
        Seg b = c;
        b.kind = 'B';
        b.dur = s.burst;
        b.av = s.voiced ? 0.35f : 0;
        b.af = std::strcmp(k, "B") == 0 ? 0.72f : std::strcmp(k, "D") == 0 ? 0.76f : std::strcmp(k, "G") == 0 ? 0.90f : 1.0f;
        b.ab = s.ab; b.fp1 = s.fp1; b.bp1 = s.bp1; b.ap1 = s.ap1; b.fp2 = s.fp2; b.bp2 = s.bp2; b.ap2 = s.ap2;
        out.push_back(b);
        if (s.asp > 0) {
            Seg a = PH().at("H");
            std::snprintf(a.k, sizeof a.k, "%s", k);
            a.dur = s.asp;
            a.ah = 0.6f;
            out.push_back(a);
        }
        return;
    }
}

void expand(const std::string& code, std::vector<Seg>& out) {
    const auto& ph = PH();
    static const char* const stops[] = { "P", "B", "T", "D", "K", "G" };
    for (const char* s : stops) if (code == s) { stop(s, out); return; }
    if (code == "CH" || code == "J") {
        std::vector<Seg> st;
        stop(code == "CH" ? "T" : "D", st);
        out.push_back(st[0]);
        out.push_back(st[1]);
        Seg f = ph.at(code == "CH" ? "SH" : "ZH");
        std::snprintf(f.k, sizeof f.k, "%s", code.c_str());
        f.dur = code == "CH" ? 80.f : 60.f;
        out.push_back(f);
        return;
    }
    // diphthongs: a vowel and the glide to a second target (hold the nucleus clearly before gliding!)
    struct Di { const char* k; const char* a; const char* b; float f1, f2; float durA, durB; };
    static const Di di[] = {
        { "AY", "AA", "IY", 460, 1820, 142, 62 }, { "EY", "EH", "IY", 370, 2060, 118, 72 }, { "AW", "AA", "UW", 410, 860, 128, 74 },
        { "OY", "AO", "IY", 390, 1920, 120, 78 }, { "OH", "OW", "UW", 360, 800, 118, 74 },
    };
    for (const auto& d : di) {
        if (code != d.k) continue;
        Seg a = ph.at(d.a), b = ph.at(d.b);
        std::snprintf(a.k, sizeof a.k, "%s", d.k);
        std::snprintf(b.k, sizeof b.k, "%s", d.k);
        if (code == "EY") { a.f1 = 540; a.f2 = 1780; }
        if (code == "AY") { a.f1 = 780; a.f2 = 1080; }
        if (code == "AW") { a.f1 = 740; a.f2 = 1140; }
        if (code == "OY") { a.f1 = 580; a.f2 = 850; }
        if (code == "OH") { a.f1 = 530; a.f2 = 950; }
        a.dur = d.durA;
        b.f1 = d.f1; b.f2 = d.f2;
        b.kind = 'G';
        b.dur = d.durB;
        out.push_back(a);
        out.push_back(b);
        return;
    }
    auto p = ph.find(code);
    if (p != ph.end()) out.push_back(p->second);
}

// aspiration and H take the formants of what follows; pauses take their neighbours' (they are silent,
// and the transitions out of them should not sweep)
// TUBE's targets for a segment: the consonants' gestures in the tract (place 0 glottis .. 1 lips, area cm2), after the
// places phonetics gives them (bilabial at the lips, alveolar at 0.88, postalveolar 0.84, palatal 0.76, velar 0.66 of the
// way up a 17.5 cm tract) and the areas of Story's consonant superposition (a stop closes to 0, a fricative leaves a
// slit of 0.05..0.15 cm2, an approximant 0.25..0.6); the vowels' (q1, q2) from their formants
// tract::qFromFormants remembered on its exact inputs (the formants and the start), so the answer is the same bit for
// bit: a song's words solve the same few vowels from the same starts again and again, and a song is read again
// whenever it changes (in the browser on the audio thread). Each thread its own (the plugin's threads never share)
namespace {
struct QKey { uint32_t a, b, c, d; bool operator==(const QKey& o) const { return a == o.a && b == o.b && c == o.c && d == o.d; } };
struct QHash { size_t operator()(const QKey& k) const { return size_t(k.a) * 0x9E3779B1u ^ size_t(k.b) * 0x85EBCA77u ^ size_t(k.c) * 0xC2B2AE3Du ^ size_t(k.d) * 0x27D4EB2Fu; } };
uint32_t bitsOf(float x) { uint32_t u; std::memcpy(&u, &x, 4); return u; }
void qSolve(float f1, float f2, float& q1, float& q2) {
    thread_local std::unordered_map<QKey, std::pair<float, float>, QHash> known;
    const QKey k { bitsOf(f1), bitsOf(f2), bitsOf(q1), bitsOf(q2) };
    auto it = known.find(k);
    if (it != known.end()) { q1 = it->second.first; q2 = it->second.second; return; }
    tract::qFromFormants(f1, f2, q1, q2);
    if (known.size() > 50000) known.clear();
    known.emplace(k, std::make_pair(q1, q2));
}
} // namespace

void tubeTargets(std::vector<Seg>& s) {
    struct T { const char* k; float cx, ca, cx2, ca2, cw2, lips, velum, abd; };
    static const T TB[] = {
        { "P", 1.0f, 0, 0, 1, 0, 0, 0, 0.22f }, { "B", 1.0f, 0, 0, 1, 0, 0, 0, 0.04f }, { "M", 1.0f, 0, 0, 1, 0, 0, 0.5f, 0.02f },
        { "T", 0.88f, 0, 0, 1, 0, 0, 0, 0.22f }, { "D", 0.88f, 0, 0, 1, 0, 0, 0, 0.04f }, { "N", 0.88f, 0, 0, 1, 0, 0, 0.5f, 0.02f },
        { "DX", 0.88f, 0, 0, 1, 0, 0, 0, 0.02f },
        { "K", 0.66f, 0, 0, 1, 0, 0, 0, 0.22f }, { "G", 0.66f, 0, 0, 1, 0, 0, 0, 0.04f }, { "NG", 0.66f, 0, 0, 1, 0, 0, 0.5f, 0.02f },
        { "F", 0.99f, 0.1f, 0, 1, 0, 0, 0, 0.25f }, { "V", 0.99f, 0.12f, 0, 1, 0, 0, 0, 0.05f },
        { "TH", 0.95f, 0.14f, 0, 1, 0, 0, 0, 0.25f }, { "DH", 0.95f, 0.16f, 0, 1, 0, 0, 0, 0.05f },
        { "S", 0.9f, 0.05f, 0, 1, 0, 0, 0, 0.25f }, { "Z", 0.9f, 0.06f, 0, 1, 0, 0, 0, 0.05f },
        { "SH", 0.84f, 0.1f, 0, 1, 0, 0.5f, 0, 0.25f }, { "ZH", 0.84f, 0.12f, 0, 1, 0, 0.5f, 0, 0.05f },
        { "CH", 0.84f, 0.1f, 0, 1, 0, 0.5f, 0, 0.25f }, { "J", 0.84f, 0.12f, 0, 1, 0, 0.5f, 0, 0.05f },
        { "L", 0.87f, 0.3f, 0.4f, 1.2f, 0.5f, 0, 0, 0.02f }, { "R", 0.8f, 0.35f, 0.35f, 0.8f, 0.8f, 0.6f, 0, 0.02f },
        { "W", 0.64f, 0.6f, 1.0f, 0.3f, 1.0f, 0.9f, 0, 0.02f }, { "Y", 0.76f, 0.3f, 0, 1, 0, 0, 0, 0.02f },
        { "H", 0, 1, 0, 1, 0, 0, 0, 0.3f },
    };
    float q1 = NAN, q2 = NAN; // (the last solution starts the next search)
    for (Seg& g : s) {
        if (g.kind == 'V' || g.kind == 'G') { qSolve(g.f1, g.f2, q1, q2); g.q1 = q1; g.q2 = q2; }
        g.cw = 0; g.cw2 = 0; g.lips = 0; g.velum = g.nasal > 0 ? 0.5f : 0; g.abd = g.av > 0.2f ? 0.02f : 0;
        if (g.kind == 'V' || g.kind == 'G' || g.kind == 'P') continue;
        for (const T& t : TB) {
            if (std::strcmp(t.k, g.k) != 0) continue;
            if (t.cx > 0) { g.cx = t.cx; g.ca = t.ca; g.cw = 1; }
            if (t.cw2 > 0) { g.cx2 = t.cx2; g.ca2 = t.ca2; g.cw2 = t.cw2; }
            g.lips = t.lips; g.velum = std::max(g.velum, t.velum); g.abd = t.abd;
            break;
        }
        // a stop's parts: the closure is shut; the burst opens it a little; the aspiration (an 'A' named for the
        // stop) is open, the glottis apart
        if (g.kind == 'B') { g.ca = 0.12f; }
        if (g.kind == 'A') { g.cw = 0; g.abd = 0.3f; }
        if (g.kind == 'C' && g.av > 0) g.abd = 0.04f; // (a voiced closure: the voice bar)
    }
    // a consonant rides on the vowels around it: its (q1, q2) the next vowel's (anticipation), else the last one's
    for (size_t i = 0; i < s.size(); ++i) {
        Seg& g = s[i];
        if (g.kind == 'V' || g.kind == 'G') continue;
        const Seg* v = nullptr;
        for (size_t j = i + 1; j < s.size() && v == nullptr; ++j) if (s[j].kind == 'V' || s[j].kind == 'G') v = &s[j];
        for (size_t j = i; j-- > 0 && v == nullptr;) if (s[j].kind == 'V' || s[j].kind == 'G') v = &s[j];
        if (v != nullptr) { g.q1 = v->q1; g.q2 = v->q2; }
        else { float a = NAN, b = NAN; qSolve(500, 1500, a, b); g.q1 = a; g.q2 = b; }
        if (g.kind == 'S' || g.kind == 'N') { // a semivowel or nasal's own formants pull the vowel under it halfway
            float a = g.q1, b = g.q2;
            qSolve(g.f1, g.f2, a, b);
            if (g.kind == 'S') { g.q1 = 0.5f * (g.q1 + a); g.q2 = 0.5f * (g.q2 + b); }
        }
    }
}

void finish(std::vector<Seg>& s) {
    // Sussman (1991) locus equations: vowel-contextual F2/F3 onset targets for stops, nasals, labiodentals & dentals.
    // Velars bifurcate into palatalized front (velar pinch: F2 ~ F3) and compact back/central bursts.
    for (size_t i = 0; i < s.size(); ++i) {
        Seg& g = s[i];
        const bool isStop = g.kind == 'C' || g.kind == 'B';
        const bool isNasal = g.kind == 'N';
        const bool isFric = g.kind == 'F';
        if (!isStop && !isNasal && !isFric) continue;
        const char* k = g.k;
        const bool labial = std::strcmp(k, "P") == 0 || std::strcmp(k, "B") == 0 || std::strcmp(k, "M") == 0;
        const bool alveolar = std::strcmp(k, "T") == 0 || std::strcmp(k, "D") == 0 || std::strcmp(k, "N") == 0;
        const bool velar = std::strcmp(k, "K") == 0 || std::strcmp(k, "G") == 0 || std::strcmp(k, "NG") == 0;
        const bool labiodental = std::strcmp(k, "F") == 0 || std::strcmp(k, "V") == 0;
        const bool dental = std::strcmp(k, "TH") == 0 || std::strcmp(k, "DH") == 0;
        if (!labial && !alveolar && !velar && !labiodental && !dental) continue;
        const Seg* v = nullptr;
        for (size_t j = i + 1; j < s.size() && v == nullptr; ++j) if (s[j].kind == 'V' || s[j].kind == 'S') v = &s[j];
        for (size_t j = i; j-- > 0 && v == nullptr;) if (s[j].kind == 'V' || s[j].kind == 'G') v = &s[j];
        if (v == nullptr) continue;
        if (labial) {
            g.f2 = std::clamp(0.75f * v->f2 + 100.f, 620.f, 1750.f);
            g.f3 = std::clamp(v->f3 - 300.f, 1800.f, 2550.f);
        } else if (alveolar) {
            g.f2 = std::clamp(0.38f * v->f2 + 1120.f, 1450.f, 2050.f);
            g.f3 = std::clamp(0.25f * v->f3 + 2050.f, 2450.f, 2900.f);
        } else if (velar) {
            float f2, f3;
            if (v->f2 > 1500.f) { // front vowel: palatalized velar pinch
                f2 = std::clamp(0.88f * v->f2 + 350.f, 1850.f, 2550.f);
                f3 = std::clamp(f2 + 300.f, 2150.f, 2950.f);
            } else { // back/central vowel: compact mid-low velar (distinctly above labial <1.2 kHz!)
                f2 = std::clamp(0.68f * v->f2 + 650.f, 1300.f, 1850.f);
                f3 = std::clamp(v->f3 - 100.f, 2050.f, 2550.f);
            }
            g.f2 = f2;
            g.f3 = f3;
            if (g.kind == 'B') {
                g.fp1 = std::clamp(f2 * 1.12f, 1650.f, 3050.f);
                g.bp1 = 290.f;
                g.fp2 = std::clamp(g.fp1 + 850.f, 2500.f, 4200.f);
                g.bp2 = 650.f;
            }
        } else if (labiodental) {
            g.f2 = std::clamp(0.78f * v->f2 + 160.f, 700.f, 1900.f);
        } else if (dental) {
            g.f2 = std::clamp(0.45f * v->f2 + 880.f, 1300.f, 1900.f);
        }
    }
    for (size_t i = s.size(); i-- > 0;) {
        Seg& g = s[i];
        if (g.kind != 'A' && g.kind != 'P') continue;
        const Seg* src = nullptr;
        if (i + 1 < s.size() && s[i + 1].kind != 'P') src = &s[i + 1];
        else if (g.kind == 'P' && i > 0) src = &s[i - 1];
        if (src == nullptr) continue;
        g.f1 = src->f1; g.f2 = src->f2; g.f3 = src->f3;
        if (g.kind == 'P') { g.b1 = src->b1; g.b2 = src->b2; g.b3 = src->b3; }
    }
    tubeTargets(s);
}
} // namespace

const char* const VOWEL_ARC[5] = { "IY", "EH", "AA", "AO", "UW" };

bool phoneme(const std::string& k, Seg& out) {
    auto p = PH().find(k);
    if (p == PH().end()) return false;
    out = p->second;
    return true;
}

std::vector<std::string> wordPhonemes(const std::string& word) {
    std::vector<std::string> out;
    for (const Ph& p : pronounce(word, LANG_EN).ph) out.push_back(phoneName(p.ph));
    return out;
}

std::vector<Seg> wordSegments(const std::string& word) {
    const auto line = singLine({ SungIn { word, "" } }, LANG_EN);
    return line.empty() ? std::vector<Seg> {} : eventSegs(line[0].ev);
}

std::vector<std::string> lyricWords(const std::string& s) { return lyricTokens(s); }

// the Klatt targets an event is sung with (today's synthesis): its code in the table above
static std::string segCode(const SungEvent& e) {
    switch (e.ph) {
    case PH_AH: return e.stress == 0 ? "AX" : "AH";
    case PH_OW: return "OH"; // (a diphthong, to UW)
    case PH_O: return "OW";  // (the pure O: the table's OW holds)
    case PH_E: return "EH";
    case PH_RR: return "DX";
    case PH_Q: return "_";
    case PH_HH: return "H";
    case PH_JH: return "J";
    case PH_NONE: return "_";
    default: return phoneName(e.ph);
    }
}

std::vector<Seg> eventSegs(const std::vector<SungEvent>& ev) {
    std::vector<Seg> out;
    for (const SungEvent& e : ev) {
        const size_t a = out.size();
        const std::string code = segCode(e);
        expand(code, out);
        const bool cons = !phoneVowel(e.ph) && e.ph != PH_NONE;
        // a stressed syllable's consonants come stronger and a little longer; an unstressed one's softer and shorter
        float kd = 1, ka = 1;
        if (cons && (e.flags & PF_ONSET)) { if (e.stress == 1) { kd = 1.15f; ka = 1.25f; } else if (e.stress == 0) { kd = 0.85f; ka = 0.8f; } }
        if (e.flags & PF_LONG) kd *= 1.6f;
        uint8_t pf = 0;
        if (e.flags & PF_SYLLABLE) pf |= 1;
        if (e.flags & PF_WORD) pf |= 4;
        for (size_t k = a; k < out.size(); ++k) {
            Seg& g = out[k];
            g.dur *= kd;
            if (ka != 1) { g.af = std::min(1.f, g.af * ka); g.ab = std::min(1.f, g.ab * ka); g.ah = std::min(1.f, g.ah * ka); g.ap1 = std::min(1.f, g.ap1 * ka); g.ap2 = std::min(1.f, g.ap2 * ka); }
            std::snprintf(g.ph, sizeof g.ph, "%s", code.c_str());
            g.stress = e.stress;
            g.pflags = pf;
            g.evHead = (k == a) ? 1 : 0;
        }
    }
    // Walk logical phoneme groups and mark sylEnd (bit 1) and wordEnd (bit 3) cleanly.
    std::vector<size_t> heads;
    for (size_t i = 0; i < out.size(); ++i) if (out[i].evHead) heads.push_back(i);
    for (size_t gi = 0; gi < heads.size(); ++gi) {
        const size_t hs = heads[gi];
        const size_t he = (gi + 1 < heads.size()) ? heads[gi + 1] : out.size();
        const bool nextSyl = (gi + 1 == heads.size()) || ((out[heads[gi + 1]].pflags & 1) != 0);
        const bool nextWord = (gi + 1 == heads.size()) || ((out[heads[gi + 1]].pflags & 4) != 0);
        if (nextSyl) for (size_t k = hs; k < he; ++k) out[k].pflags |= 2;
        if (nextWord) for (size_t k = hs; k < he; ++k) out[k].pflags |= 8;
    }
    finish(out);
    return out;
}

// a note's phonemes (the WORDS stream, PhonemeStream.h) as the tract's targets: each event's phoneme expanded as a
// word's are (stops into closure, burst and aspiration; diphthongs into the vowel held and the glide at its end), with
// the event's length when it has one. hold: the nucleus's segment (the first vowel segment of the PE_NUCLEUS event).
int noteSegments(const NotePhonemes& np, Seg* out, int max, int& hold) {
    std::vector<Seg> segs;
    hold = -1;
    for (int i = 0; i < np.n && i < maxNotePhonemes; ++i) {
        const PhonemeEvent& e = np.ev[i];
        std::string code = phonemeName(e.ph);
        switch (e.ph) {
        case PH_SIL: case PH_Q: code = "_"; break;
        case PH_HH: code = "H"; break;
        case PH_JH: code = "J"; break;
        case PH_OW: code = "OH"; break; // ARPAbet's OW glides to UW; the table's OW is a pure o
        case PH_O: code = "OW"; break;
        default: break;
        }
        const size_t at = segs.size();
        if (e.ph == PH_RR) { for (int k = 0; k < 3; ++k) expand("DX", segs); }
        else expand(code, segs);
        for (size_t k = at; k < segs.size(); ++k) {
            std::snprintf(segs[k].ph, sizeof segs[k].ph, "%s", code.c_str());
            segs[k].evHead = (k == at) ? 1 : 0;
        }
        if (e.ph == PH_Q || e.ph == PH_SIL) for (size_t k = at; k < segs.size(); ++k) segs[k].dur = e.ph == PH_Q ? 35.f : e.dur > 0 ? e.dur : 90.f;
        else if (e.dur > 0 && segs.size() > at) { // its own length: the segments it made scaled to it
            float tot = 0;
            for (size_t k = at; k < segs.size(); ++k) tot += segs[k].dur;
            for (size_t k = at; k < segs.size(); ++k) segs[k].dur *= e.dur / std::max(1.f, tot);
        }
        if ((e.flags & PE_NUCLEUS) && hold < 0 && segs.size() > at) hold = int(at);
    }
    finish(segs);
    if (hold < 0) { // no nucleus marked: the last vowel, else a sound that can be held
        for (size_t j = 0; j < segs.size(); ++j) if (segs[j].kind == 'V') hold = int(j);
        if (hold < 0) for (size_t j = 0; j < segs.size(); ++j) if (segs[j].kind == 'G' || segs[j].kind == 'S' || segs[j].kind == 'N') hold = int(j);
    }
    const int n = std::min(max, int(segs.size()));
    for (int j = 0; j < n; ++j) out[j] = segs[size_t(j)];
    if (hold >= n) hold = -1;
    return n;
}

float phoneMs(int ph, int stress) {
    SungEvent e;
    e.ph = uint8_t(ph); e.stress = uint8_t(stress); e.flags = phoneVowel(ph) ? PF_NUCLEUS : PF_ONSET;
    std::vector<Seg> s;
    expand(segCode(e), s);
    float ms = 0;
    for (const Seg& g : s) ms += g.dur;
    if (!phoneVowel(ph) && ph != PH_NONE) ms *= stress == 1 ? 1.15f : stress == 0 ? 0.85f : 1.f;
    return ms;
}

} // namespace s88
