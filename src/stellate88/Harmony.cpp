// The chord track's language: Roman numerals in the song's key and scale ("i VI III VII", "ii7 V7 Imaj7",
// "I6" first inversion, "V64" second, "bVII", "viio", "iiø7") and chord names ("Dm7 Bb C/E F#m7b5 Gsus4 A7").
#include "Model.h"
#include <algorithm>
#include <cctype>
#include <cstring>
#include <map>

namespace s88 {

namespace {
// Quality suffix -> semitones above the root. Longest match first.
struct Quality { const char* suffix; int n; int t[6]; };
const Quality QUALITIES[] = {
    { "m7b5", 4, { 0, 3, 6, 10 } }, { "maj9", 5, { 0, 4, 7, 11, 14 } }, { "maj7", 4, { 0, 4, 7, 11 } }, { "min7", 4, { 0, 3, 7, 10 } },
    { "dim7", 4, { 0, 3, 6, 9 } }, { "add9", 4, { 0, 4, 7, 14 } }, { "sus2", 3, { 0, 2, 7 } }, { "sus4", 3, { 0, 5, 7 } },
    { "7sus4", 4, { 0, 5, 7, 10 } }, { "mmaj7", 4, { 0, 3, 7, 11 } },
    { "M7", 4, { 0, 4, 7, 11 } }, { "m9", 5, { 0, 3, 7, 10, 14 } }, { "m7", 4, { 0, 3, 7, 10 } }, { "m6", 4, { 0, 3, 7, 9 } },
    { "min", 3, { 0, 3, 7 } }, { "maj", 3, { 0, 4, 7 } }, { "dim", 3, { 0, 3, 6 } }, { "aug", 3, { 0, 4, 8 } }, { "sus", 3, { 0, 5, 7 } },
    { "13", 5, { 0, 4, 7, 10, 21 } }, { "11", 5, { 0, 4, 7, 10, 17 } }, { "9", 5, { 0, 4, 7, 10, 14 } }, { "7", 4, { 0, 4, 7, 10 } },
    { "6", 4, { 0, 4, 7, 9 } }, { "5", 2, { 0, 7 } }, { "m", 3, { 0, 3, 7 } }, { "-", 3, { 0, 3, 7 } }, { "o", 3, { 0, 3, 6 } },
    { "+", 3, { 0, 4, 8 } }, { "", 3, { 0, 4, 7 } },
};

int letterPc(char c) {
    static const int pcs[7] = { 9, 11, 0, 2, 4, 5, 7 }; // A B C D E F G
    c = char(std::toupper((unsigned char)c));
    return c >= 'A' && c <= 'G' ? pcs[c - 'A'] : -1;
}

void invert(Chord& c, int inv) { // the bass becomes the inversion's lowest tone
    if (inv <= 0 || c.n < 2) return;
    c.bass = (c.root + c.tones[std::min(inv, c.n - 1)]) % 12;
}

bool nameChord(const std::string& tok, Chord& out) {
    const int r = letterPc(tok[0]);
    if (r < 0) return false;
    size_t i = 1;
    int root = r;
    while (i < tok.size() && (tok[i] == '#' || tok[i] == 'b' || tok[i] == '^' || tok[i] == 'v')) { root += tok[i] == '#' ? 1 : tok[i] == 'b' ? -1 : 0; ++i; } // (^ and v: a key of the tuning up or down, Octave.cpp)
    std::string rest = tok.substr(i), bass;
    const size_t slash = rest.find('/');
    if (slash != std::string::npos) { bass = rest.substr(slash + 1); rest = rest.substr(0, slash); }
    if (rest == "\xC3\xB8" || rest == "\xC3\xB8" "7") rest = "m7b5"; // ø
    for (const auto& q : QUALITIES) {
        if (rest != q.suffix) continue;
        out.root = ((root % 12) + 12) % 12;
        out.n = q.n;
        for (int k = 0; k < q.n; ++k) out.tones[k] = q.t[k];
        out.bass = out.root;
        if (!bass.empty()) {
            int b = letterPc(bass[0]);
            if (b < 0) return false;
            for (size_t k = 1; k < bass.size(); ++k) b += bass[k] == '#' ? 1 : bass[k] == 'b' ? -1 : 0;
            out.bass = ((b % 12) + 12) % 12;
        }
        return true;
    }
    return false;
}

int romanValue(const std::string& s, size_t& len) { // the longest numeral at the start, case-insensitive
    static const char* const R[7] = { "VII", "III", "VI", "IV", "II", "V", "I" };
    static const int V[7] = { 7, 3, 6, 4, 2, 5, 1 };
    for (int k = 0; k < 7; ++k) {
        const size_t n = std::strlen(R[k]);
        if (s.size() < n) continue;
        bool ok = true;
        for (size_t i = 0; i < n; ++i) ok = ok && std::toupper((unsigned char)s[i]) == R[k][i];
        if (ok) { len = n; return V[k]; }
    }
    return 0;
}

bool romanChord(const std::string& tok, int key, const std::string& scale, Chord& out) {
    size_t i = 0;
    int acc = 0;
    while (i < tok.size() && (tok[i] == 'b' || tok[i] == '#')) { acc += tok[i] == '#' ? 1 : -1; ++i; }
    size_t len = 0;
    const std::string body = tok.substr(i);
    const int deg = romanValue(body, len);
    if (deg == 0) return false;
    const bool minor = std::islower((unsigned char)body[0]) != 0;
    // the numeral counts degrees of the song's scale when it has seven, of the major scale otherwise
    const auto& sc = scaleSteps(scale);
    const auto& degs = sc.size() == 7 ? sc : scaleSteps("MAJOR");
    out.root = ((key + degs[size_t(deg - 1)] + acc) % 12 + 12) % 12;
    std::string suf = body.substr(len);
    int inv = 0;
    auto ends = [&](const char* e) { const size_t n = std::strlen(e); return suf.size() >= n && suf.compare(suf.size() - n, n, e) == 0; };
    // figured bass: 6 and 64 on a triad, 65 43 42 on a seventh (an added sixth is "add6")
    bool seventh = false;
    if (ends("64")) { inv = 2; suf.resize(suf.size() - 2); }
    else if (ends("65")) { inv = 1; seventh = true; suf.resize(suf.size() - 2); }
    else if (ends("43")) { inv = 2; seventh = true; suf.resize(suf.size() - 2); }
    else if (ends("42")) { inv = 3; seventh = true; suf.resize(suf.size() - 2); }
    else if (ends("6") && !ends("add6")) { inv = 1; suf.resize(suf.size() - 1); }
    if (suf == "add6") suf = "6";
    if (seventh && suf.empty()) suf = "7";
    int t[6] = { 0, minor ? 3 : 4, 7 }, n = 3;
    if (suf == "o" || suf == "\xC2\xB0" || suf == "dim") { t[1] = 3; t[2] = 6; }
    else if (suf == "o7" || suf == "\xC2\xB0" "7" || suf == "dim7") { t[1] = 3; t[2] = 6; t[3] = 9; n = 4; }
    else if (suf == "\xC3\xB8" || suf == "\xC3\xB8" "7" || suf == "m7b5") { t[1] = 3; t[2] = 6; t[3] = 10; n = 4; }
    else if (suf == "+" || suf == "aug") { t[1] = 4; t[2] = 8; }
    else if (suf == "7") { t[3] = 10; n = 4; }
    else if (suf == "maj7" || suf == "M7") { t[3] = 11; n = 4; }
    else if (suf == "9") { t[3] = 10; t[4] = 14; n = 5; }
    else if (suf == "sus4" || suf == "sus") { t[1] = 5; }
    else if (suf == "sus2") { t[1] = 2; }
    else if (suf == "6") { t[3] = 9; n = 4; }
    else if (suf == "5") { t[1] = 7; n = 2; }
    else if (!suf.empty()) return false;
    out.n = n;
    for (int k = 0; k < n; ++k) out.tones[k] = t[k];
    out.bass = out.root;
    invert(out, inv);
    return true;
}
} // namespace

bool parseChord(const std::string& token, int key, const std::string& scale, Chord& out) {
    if (token.empty()) return false;
    Chord c;
    // a capital A-G followed by nothing roman is a chord name; I V v i are numerals
    const char f = token[0];
    if (letterPc(f) >= 0 && std::isupper((unsigned char)f) && nameChord(token, c)) { out = c; return true; }
    if (romanChord(token, key, scale, c)) { out = c; return true; }
    if (letterPc(f) >= 0 && nameChord(std::string(1, char(std::toupper((unsigned char)f))) + token.substr(1), c)) { out = c; return true; }
    return false;
}

std::vector<Chord> parseProgression(const std::string& text, int key, const std::string& scale, const KeyOctave* oct) {
    std::vector<Chord> out;
    std::string tok;
    auto flush = [&]() {
        Chord c;
        if (!tok.empty() && parseChord(tok, key, scale, c)) {
            if (oct != nullptr) { // its root and bass as they are spelt
                size_t i = 1;
                while (i < tok.size() && std::strchr("#b^v", tok[i]) != nullptr) ++i;
                const size_t sl = tok.find('/');
                const bool named = tok[0] >= 'A' && tok[0] <= 'G';
                c = oct->put(c, named ? tok.substr(0, i) : std::string(), "", named && sl != std::string::npos ? tok.substr(sl + 1) : std::string());
            }
            out.push_back(c);
        }
        tok.clear();
    };
    for (char ch : text) {
        if (std::isspace((unsigned char)ch) || ch == ',' || ch == '|') flush();
        else tok += ch;
    }
    flush();
    return out;
}

} // namespace s88
