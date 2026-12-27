// Song version 3's chords (docs/STELLATE88.md, "Chord sequences"): { deg: 'ii' | root: 'D', q: 'M7', inv, bass?,
// beats, tr? }, the old chord track's tokens as such chords (the migration), and the spelling of a chord as notes with
// voice leading (ui/model.js has the same function, M.spellChord; a test checks they agree).
#include "Model.h"
#include <algorithm>
#include <cctype>
#include <cmath>
#include <cstring>
#include <map>

namespace s88 {

const char* const CHORD_QUALITIES[numQualities] = { "MAJ", "MIN", "7", "MAJ7", "M7", "DIM", "M7B5", "AUG", "SUS2", "SUS4", "6", "M6", "9",
                                                    "ADD9", "MIN9", "11", "13", "5" };
namespace {
const int QN[numQualities] = { 3, 3, 4, 4, 4, 3, 4, 3, 3, 3, 4, 4, 5, 4, 5, 6, 6, 2 };
const int QT[numQualities][6] = { { 0, 4, 7 }, { 0, 3, 7 }, { 0, 4, 7, 10 }, { 0, 4, 7, 11 }, { 0, 3, 7, 10 }, { 0, 3, 6 }, { 0, 3, 6, 10 },
                                  { 0, 4, 8 }, { 0, 2, 7 }, { 0, 5, 7 }, { 0, 4, 7, 9 }, { 0, 3, 7, 9 }, { 0, 4, 7, 10, 14 }, { 0, 4, 7, 14 },
                                  { 0, 3, 7, 10, 14 }, { 0, 4, 7, 10, 14, 17 }, { 0, 4, 7, 10, 14, 21 }, { 0, 7 } };
int qualityIndex(const std::string& q) {
    std::string u;
    for (char c : q) u += char(std::toupper((unsigned char)c));
    for (int k = 0; k < numQualities; ++k) if (u == CHORD_QUALITIES[k]) return k;
    return -1;
}
int letterPc(char c) {
    static const int pcs[7] = { 9, 11, 0, 2, 4, 5, 7 }; // A B C D E F G
    c = char(std::toupper((unsigned char)c));
    return c >= 'A' && c <= 'G' ? pcs[c - 'A'] : -1;
}
int notePc(const std::string& n) { // 'D', 'Bb', 'F#'
    if (n.empty()) return -1;
    int r = letterPc(n[0]);
    if (r < 0) return -1;
    for (size_t i = 1; i < n.size(); ++i) r += n[i] == '#' ? 1 : n[i] == 'b' ? -1 : 0;
    return ((r % 12) + 12) % 12;
}
int romanAt(const std::string& s, size_t& len) { // the longest numeral at the start, either case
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
// a numeral with its accidentals ('bVII', 'ii', '#iv'): the root in the key and scale, lower case or not, how much was read
bool degreeRoot(const std::string& d, int key, const std::string& scale, int& root, bool& minor, size_t& used) {
    size_t i = 0;
    int acc = 0;
    while (i < d.size() && (d[i] == 'b' || d[i] == '#')) { acc += d[i] == '#' ? 1 : -1; ++i; }
    size_t len = 0;
    const int deg = romanAt(d.substr(i), len);
    if (deg == 0) return false;
    minor = std::islower((unsigned char)d[i]) != 0;
    const auto& sc = scaleSteps(scale);
    const auto& degs = sc.size() == 7 ? sc : scaleSteps("MAJOR");
    root = ((key + degs[size_t(deg - 1)] + acc) % 12 + 12) % 12;
    used = i + len;
    return true;
}
} // namespace

bool chordFromJson(const Json& j, int key, const std::string& scale, Chord& out, double& beats, const KeyOctave* oct) {
    beats = 4;
    if (j.isString()) return parseChord(j.str(), key, scale, out, oct);
    if (!j.isObject()) return false;
    Chord c;
    bool minor = false;
    int q = qualityIndex(j["q"].str(""));
    const std::vector<int> own = q < 0 ? notesWritten(j["q"].str(""), maxTones) : std::vector<int>();
    if (own.size() > 1) q = -3;
    // Fixed roots in saved studio drafts may include an empty degree.
    const std::string d = j["deg"].str("");
    if (!d.empty()) {
        size_t used = 0;
        if (!degreeRoot(d, key, scale, c.root, minor, used)) return false;
        if (q < 0 && used < d.size()) { // a whole numeral with its suffix ('ii7', 'V65'), as the old chord track read it
            if (!parseChord(d, key, scale, c)) return false;
            q = -2;
        }
    } else if (j["root"].isString()) {
        c.root = notePc(j["root"].str());
        if (c.root < 0) return false;
    } else return false;
    if (q != -2) {
        if (q == -3) { c.n = int(own.size()); std::copy(own.begin(), own.end(), c.tones); }
        else {
            if (q < 0) q = minor ? 1 : 0;
            c.n = QN[q];
            std::copy(QT[q], QT[q] + c.n, c.tones);
        }
        c.bass = c.root;
        const int inv = std::clamp(j["inv"].integer(0), 0, c.n - 1);
        if (inv > 0) c.bass = (c.root + c.tones[inv]) % 12;
    }
    if (j["bass"].isString()) { const int b = notePc(j["bass"].str()); if (b >= 0) c.bass = b; }
    // as the composer voices it: the notes (semitones from the root), the root doubled below, a pedal (its own chord's;
    // Model.cpp carries it over the chords its span reaches)
    for (const auto& v : j["voicing"].items()) if (c.nv < maxTones && v.isNumber()) c.voicing[c.nv++] = std::clamp(v.integer(0), -48, 48);
    c.addBass = j["addBass"].integer(0) != 0;
    if (j["pedal"].isObject() && j["pedal"]["note"].isString()) c.pedal = notePc(j["pedal"]["note"].str());
    const int tr = std::clamp(j["tr"].integer(0), -12, 12);
    if (tr) { c.root = ((c.root + tr) % 12 + 12) % 12; c.bass = ((c.bass + tr) % 12 + 12) % 12; c.lift = tr; if (c.pedal >= 0) c.pedal = ((c.pedal + tr) % 12 + 12) % 12; }
    beats = std::clamp(j["beats"].num(4), 0.25, 256.0);
    std::vector<double> voiced; // (between two half steps, where the tuning has a key there)
    if (oct != nullptr) for (const auto& v : j["voicing"].items()) if (v.isNumber()) voiced.push_back(std::clamp(v.num(0), -48.0, 48.0));
    if (oct != nullptr) c = oct->put(c, d.empty() ? j["root"].str("") : std::string(), d, j["bass"].str(""), j["pedal"]["note"].str(""), q == -3 ? notesFine(j["q"].str(""), maxTones) : std::vector<double>(), voiced);
    out = c;
    return true;
}

Json chordToJson(const std::string& tok, int beats) {
    Json o = Json::object();
    if (tok.empty()) return o;
    const char f = tok[0];
    if (letterPc(f) >= 0 && std::isupper((unsigned char)f)) { // a name: root, quality, slash bass
        size_t i = 1;
        while (i < tok.size() && (tok[i] == '#' || tok[i] == 'b')) ++i;
        std::string rest = tok.substr(i), bass;
        const size_t sl = rest.find('/');
        if (sl != std::string::npos) { bass = rest.substr(sl + 1); rest = rest.substr(0, sl); }
        static const std::map<std::string, const char*> M = {
            { "", "MAJ" }, { "maj", "MAJ" }, { "m", "MIN" }, { "min", "MIN" }, { "-", "MIN" }, { "7", "7" }, { "maj7", "MAJ7" }, { "M7", "MAJ7" },
            { "m7", "M7" }, { "min7", "M7" }, { "dim", "DIM" }, { "o", "DIM" }, { "dim7", "0 3 6 9" }, { "m7b5", "M7B5" }, { "\xC3\xB8", "M7B5" },
            { "\xC3\xB8" "7", "M7B5" }, { "aug", "AUG" }, { "+", "AUG" }, { "sus2", "SUS2" }, { "sus4", "SUS4" }, { "sus", "SUS4" },
            { "7sus4", "0 5 7 10" }, { "6", "6" }, { "m6", "M6" }, { "9", "9" }, { "maj9", "0 4 7 11 14" }, { "add9", "ADD9" }, { "m9", "MIN9" },
            { "mmaj7", "0 3 7 11" }, { "11", "11" }, { "13", "13" }, { "5", "5" } };
        auto it = M.find(rest);
        if (it != M.end() && (bass.empty() || notePc(bass) >= 0)) {
            o.set("root", tok.substr(0, i));
            o.set("q", it->second);
            o.set("inv", 0);
            if (!bass.empty()) o.set("bass", bass);
            o.set("beats", beats);
            return o;
        }
    }
    // a numeral: the degree, then the suffix (figured bass is the inversion)
    size_t i = 0;
    while (i < tok.size() && (tok[i] == 'b' || tok[i] == '#')) ++i;
    size_t len = 0;
    if (romanAt(tok.substr(i), len) == 0) return Json::object();
    const bool minor = std::islower((unsigned char)tok[i]) != 0;
    const std::string deg = tok.substr(0, i + len);
    std::string suf = tok.substr(i + len);
    int inv = 0;
    bool seventh = false;
    auto ends = [&](const char* e) { const size_t n = std::strlen(e); return suf.size() >= n && suf.compare(suf.size() - n, n, e) == 0; };
    if (ends("64")) { inv = 2; suf.resize(suf.size() - 2); }
    else if (ends("65")) { inv = 1; seventh = true; suf.resize(suf.size() - 2); }
    else if (ends("43")) { inv = 2; seventh = true; suf.resize(suf.size() - 2); }
    else if (ends("42")) { inv = 3; seventh = true; suf.resize(suf.size() - 2); }
    else if (ends("6") && !ends("add6")) { inv = 1; suf.resize(suf.size() - 1); }
    if (suf == "add6") suf = "6";
    if (seventh && suf.empty()) suf = "7";
    const char* q = minor ? "MIN" : "MAJ";
    if (suf == "o" || suf == "\xC2\xB0" || suf == "dim") q = "DIM";
    else if (suf == "o7" || suf == "\xC2\xB0" "7" || suf == "dim7") q = "0 3 6 9";
    else if (suf == "\xC3\xB8" || suf == "\xC3\xB8" "7" || suf == "m7b5") q = "M7B5";
    else if (suf == "+" || suf == "aug") q = "AUG";
    else if (suf == "7") q = minor ? "M7" : "7";
    else if (suf == "maj7" || suf == "M7") q = "MAJ7";
    else if (suf == "9") q = minor ? "MIN9" : "9";
    else if (suf == "sus4" || suf == "sus") q = "SUS4";
    else if (suf == "sus2") q = "SUS2";
    else if (suf == "6") q = minor ? "M6" : "6";
    else if (suf == "5") q = "5";
    else if (!suf.empty()) return Json::object();
    o.set("deg", deg);
    o.set("q", q);
    o.set("inv", inv);
    o.set("beats", beats);
    return o;
}

int spellChord(const Chord& c, const int* prev, int nprev, int low, int* out, int per) {
    low = std::clamp(low, 0, 115);
    int bassNote = low + ((c.bass - low) % per + per) % per;
    if (bassNote > 127) bassNote -= per;
    if (bassNote < 0) return 0; // no key of this class, even at the bottom
    int pcs[maxTones], np = 0;
    for (int k = 0; k < c.n; ++k) {
        const int pc = ((c.root + c.tones[k]) % per + per) % per;
        bool have = false;
        for (int q = 0; q < np; ++q) have = have || pcs[q] == pc;
        if (!have) pcs[np++] = pc;
    }
    int n = 0;
    out[n++] = bassNote;
    if (nprev > 0) { // each tone nearest where the last chord's upper voices were (ties: the lower)
        double centre = 0;
        for (int i = 0; i < nprev; ++i) centre += prev[i];
        centre /= nprev;
        for (int q = 0; q < np; ++q) {
            int best = -1;
            for (int cand = pcs[q]; cand < 128; cand += per) {
                if (cand <= bassNote) continue;
                if (best < 0 || std::fabs(cand - centre) < std::fabs(best - centre)) best = cand;
            }
            if (best >= 0) out[n++] = best;
        }
    } else { // close position just above the bass, from the tone after it (the bass's own an octave up comes last)
        int start = 0;
        for (int q = 0; q < np; ++q) if (pcs[q] == c.bass) start = (q + 1) % np;
        int last = bassNote;
        for (int q = 0; q < np; ++q) {
            const int pc = pcs[(start + q) % np];
            const int note = last + 1 + ((pc - (last + 1)) % per + per) % per;
            if (note > 127) break;
            out[n++] = note;
            last = note;
        }
    }
    std::sort(out + 1, out + n);
    return n;
}

} // namespace s88
