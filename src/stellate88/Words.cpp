// The words side of the singer (Words.h; spec 21.x "Words"): pronunciations (the song's, the CMU dictionary, the NRL
// rules, church Latin, Japanese), syllables by the maximal onset, the lyric typed into syllables, and the phoneme
// stream a line of notes sings.
#include <mutex>
#include <unordered_map>
#include "Words.h"
#include <algorithm>
#include <cctype>
#include <cstdio>
#include <cstring>
#include <set>

#if defined(S88_HAS_ESPEAK_NG) && !defined(__EMSCRIPTEN__)
#include <espeak-ng/speak_lib.h>
#endif

namespace s88 {

const char* const LANG_NAMES[LANG_COUNT] = { "EN", "LA", "JA", "ES", "KO", "FR", "DE", "IT", "PT", "IPA" };
int langFromName(const std::string& s) {
    std::string u;
    for (char c : s) u += char(std::toupper((unsigned char)c));
    if (u == "LA" || u == "LATIN") return LANG_LA;
    if (u == "JA" || u == "JAPANESE") return LANG_JA;
    if (u == "ES" || u == "SPANISH") return LANG_ES;
    if (u == "KO" || u == "KOREAN") return LANG_KO;
    if (u == "FR" || u == "FRENCH") return LANG_FR;
    if (u == "DE" || u == "GERMAN") return LANG_DE;
    if (u == "IT" || u == "ITALIAN") return LANG_IT;
    if (u == "PT" || u == "PORTUGUESE") return LANG_PT;
    if (u == "IPA") return LANG_IPA;
    return LANG_EN;
}

namespace {
bool isV(int p) { return phonemeIsVowel(p); }
Ph P(int ph, int stress = 0, uint16_t fl = 0) { Ph x; x.ph = uint8_t(ph); x.stress = uint8_t(stress); x.flags = fl; return x; }
} // namespace

int phoneFromName(const std::string& name) {
    std::string b;
    for (char c : name) if (std::isalpha((unsigned char)c)) b += char(std::toupper((unsigned char)c));
    if (b.empty() || b.size() > 3) return -1;
    if (b == "SIL") return -1;
    const int id = phonemeId(b.c_str()); // (the letters alone: AH stays AH, its stress apart)
    return id > PH_SIL ? id : -1;
}

std::string cleanWord(const std::string& s) {
    std::string w;
    for (size_t i = 0; i < s.size(); ++i) {
        const char c = s[i];
        const unsigned char u = (unsigned char)c;
        // what a phone types for ' and ", a dash and three dots (U+2010 to U+2026): an apostrophe is one, the rest go
        if (u == 0xE2 && i + 2 < s.size() && (unsigned char)s[i + 1] == 0x80) {
            const unsigned char v = (unsigned char)s[i + 2];
            if (v >= 0x90 && v <= 0xA6) {
                if (v == 0x98 || v == 0x99) w += '\'';
                i += 2;
                continue;
            }
        }
        if (u >= 0x80) { w += c; continue; }                          // kana, a macron: kept as they are
        const char l = char(std::tolower(u));
        if ((l >= 'a' && l <= 'z') || l == '\'') w += l;
    }
    while (!w.empty() && w.front() == '\'') w.erase(w.begin());
    while (!w.empty() && w.back() == '\'') w.pop_back();
    return w;
}

std::vector<std::string> lyricTokens(const std::string& s) {
    std::vector<std::string> out;
    size_t i = 0;
    while (i < s.size()) {
        while (i < s.size() && std::isspace((unsigned char)s[i])) ++i;
        size_t j = i;
        while (j < s.size() && !std::isspace((unsigned char)s[j])) ++j;
        if (j > i) out.push_back(s.substr(i, j - i));
        i = j;
    }
    return out;
}

std::vector<Ph> parseArpabet(const std::string& s, bool* ok) {
    std::vector<Ph> out;
    bool good = true;
    for (const auto& t : lyricTokens([&] { std::string x; for (char c : s) x += c == '/' || c == ',' ? ' ' : c; return x; }())) {
        const int ph = phoneFromName(t);
        if (ph < 0) { good = false; continue; }
        int st = 0;
        const char last = t.back();
        if (last >= '0' && last <= '2') st = last - '0';
        else if (isV(ph)) st = ph == PH_AX ? 0 : 1;
        out.push_back(P(ph, isV(ph) ? st : 0));
    }
    if (ok != nullptr) *ok = good && !out.empty();
    return out;
}

std::string arpabet(const std::vector<Ph>& ph) {
    std::string s;
    for (const Ph& p : ph) {
        if (!s.empty()) s += ' ';
        s += phoneName(p.ph);
        if (isV(p.ph) && p.ph != PH_AX) s += char('0' + p.stress);
    }
    return s;
}

// ====================================================================== syllables: the maximal onset
namespace {
bool legalOnset(const std::vector<Ph>& ph, int a, int b, int lang, int nextV) {
    const int n = b - a;
    if (n == 0) return true;
    auto at = [&](int k) { return int(ph[size_t(a + k)].ph); };
    if (lang == LANG_JA || lang == LANG_KO) return true; // (moras / Hangul syllables keep their own boundaries)
    if (n == 1) return at(0) != PH_NG;
    const bool liquidR = [&] { const int x = at(n - 1); return x == PH_R || x == PH_DX; }();
    if (lang == LANG_LA) {
        if (n == 2) {
            const int c = at(0), d = at(1);
            const bool stop = c == PH_P || c == PH_B || c == PH_T || c == PH_D || c == PH_K || c == PH_G || c == PH_F;
            if (stop && (d == PH_DX || d == PH_R || d == PH_L)) return true;
            if ((c == PH_K || c == PH_G) && d == PH_W) return true;
            if ((c == PH_T && d == PH_S) || (c == PH_D && d == PH_Z) || (c == PH_N && d == PH_Y)) return true;
        }
        return false;
    }
    static const int two[][2] = {
        { PH_P, PH_R }, { PH_P, PH_L }, { PH_B, PH_R }, { PH_B, PH_L }, { PH_T, PH_R }, { PH_D, PH_R }, { PH_K, PH_R }, { PH_K, PH_L },
        { PH_G, PH_R }, { PH_G, PH_L }, { PH_F, PH_R }, { PH_F, PH_L }, { PH_TH, PH_R }, { PH_SH, PH_R }, { PH_S, PH_P }, { PH_S, PH_T },
        { PH_S, PH_K }, { PH_S, PH_M }, { PH_S, PH_N }, { PH_S, PH_L }, { PH_S, PH_W }, { PH_S, PH_F }, { PH_T, PH_W }, { PH_D, PH_W },
        { PH_K, PH_W }, { PH_G, PH_W }, { PH_TH, PH_W }, { PH_V, PH_R },
    };
    (void)liquidR;
    const bool yOk = nextV == PH_UW || nextV == PH_UH || nextV == PH_ER;
    if (n == 2) {
        const int c = at(0), d = at(1);
        for (const auto& t : two) if (t[0] == c && t[1] == d) return true;
        if (d == PH_Y && yOk && (c == PH_P || c == PH_B || c == PH_K || c == PH_G || c == PH_F || c == PH_V || c == PH_M || c == PH_HH)) return true;
        return false;
    }
    if (n == 3 && at(0) == PH_S) {
        const int c = at(1), d = at(2);
        if (c == PH_P && (d == PH_R || d == PH_L)) return true;
        if (c == PH_T && d == PH_R) return true;
        if (c == PH_K && (d == PH_R || d == PH_W || d == PH_L)) return true;
        if ((c == PH_P || c == PH_K) && d == PH_Y && yOk) return true;
    }
    return false;
}
} // namespace

std::vector<std::pair<int, int>> syllabify(const std::vector<Ph>& ph, int lang) {
    std::vector<int> vs;
    for (int i = 0; i < int(ph.size()); ++i) if (isV(ph[size_t(i)].ph)) vs.push_back(i);
    std::vector<std::pair<int, int>> out;
    if (vs.empty()) { if (!ph.empty()) out.push_back({ 0, int(ph.size()) }); return out; }
    int start = 0;
    for (size_t k = 0; k + 1 < vs.size(); ++k) {
        const int a = vs[k] + 1, b = vs[k + 1]; // the consonants between two vowels
        int cut = b;                            // the longest onset that is legal
        for (int c = a; c <= b; ++c) if (legalOnset(ph, c, b, lang, ph[size_t(b)].ph)) { cut = c; break; }
        out.push_back({ start, cut });
        start = cut;
    }
    out.push_back({ start, int(ph.size()) });
    return out;
}

// ====================================================================== the NRL rules (Elovitz, Johnson, McHugh and Shore, 1976)
// Each rule: left context, the letters it matches, right context, the phonemes. In a context:
//   ' ' a word's edge      '#' one or more vowels     ':' zero or more consonants     '^' one consonant
//   '.' a voiced consonant (B D V G J L M N R W Z)    '+' a front vowel (E I Y)
//   '%' a suffix (ER E ES ED ING ELY)                 '&' a sibilant (S C G Z X J CH SH)
//   '@' a consonant that makes a long U into OO (T S R D L Z N J TH CH SH)
namespace {
struct Rule { const char* left; const char* match; const char* right; const char* out; };
const Rule RULES[] = {
    // A
    { "", "A", " ", "AX" }, { " ", "ARE", " ", "AA R" }, { " ", "AR", "O", "AX R" }, { "", "AR", "#", "EH R" }, { "^", "AS", "#", "EY S" },
    { "", "A", "WA", "AX" }, { "", "AW", "", "AO" }, { " :", "ANY", "", "EH N IY" }, { "", "A", "^+#", "EY" }, { "#:", "ALLY", "", "AX L IY" },
    { " ", "AL", "#", "AX L" }, { "", "AGAIN", "", "AX G EH N" }, { "#:", "AG", "E", "IH JH" }, { "", "A", "^+:#", "AE" }, { " :", "A", "^+ ", "EY" },
    { "", "A", "^%", "EY" }, { " ", "ARR", "", "AX R" }, { "", "ARR", "", "AE R" }, { " :", "AR", " ", "AA R" }, { "", "AR", " ", "ER" },
    { "", "AR", "", "AA R" }, { "", "AIR", "", "EH R" }, { "", "AI", "", "EY" }, { "", "AY", "", "EY" }, { "", "AU", "", "AO" },
    { "#:", "AL", " ", "AX L" }, { "#:", "ALS", " ", "AX L Z" }, { "", "ALK", "", "AO K" }, { "", "AL", "^", "AO L" }, { " :", "ABLE", "", "EY B AX L" },
    { "", "ABLE", "", "AX B AX L" }, { "", "ANG", "+", "EY N JH" }, { "", "A", "", "AE" },
    // B
    { " ", "BE", "^#", "B IH" }, { "", "BEING", "", "B IY IH NG" }, { " ", "BOTH", " ", "B OW TH" }, { " ", "BUS", "#", "B IH Z" }, { "", "BUIL", "", "B IH L" },
    { "", "B", "", "B" },
    // C
    { " ", "CH", "^", "K" }, { "^E", "CH", "", "K" }, { "", "CH", "", "CH" }, { " S", "CI", "#", "S AY" }, { "", "CI", "A", "SH" }, { "", "CI", "O", "SH" },
    { "", "CI", "EN", "SH" }, { "", "C", "+", "S" }, { "", "CK", "", "K" }, { "", "COM", "%", "K AH M" }, { "", "C", "", "K" },
    // D
    { "#:", "DED", " ", "D IH D" }, { ".E", "D", " ", "D" }, { "#:^E", "D", " ", "T" }, { " ", "DE", "^#", "D IH" }, { " ", "DO", " ", "D UW" },
    { " ", "DOES", "", "D AH Z" }, { " ", "DOING", "", "D UW IH NG" }, { " ", "DOW", "", "D AW" }, { "", "DU", "A", "JH UW" }, { "", "D", "", "D" },
    // E
    { "#:", "E", " ", "" }, { "'^:", "E", " ", "" }, { " :", "E", " ", "IY" }, { "#", "ED", " ", "D" }, { "#:", "E", "D ", "" }, { "", "EV", "ER", "EH V" },
    { "", "E", "^%", "IY" }, { "", "ERI", "#", "IY R IY" }, { "", "ERI", "", "EH R IH" }, { "#:", "ER", "#", "ER" }, { "", "ER", "#", "EH R" },
    { "", "ER", "", "ER" }, { " ", "EVEN", "", "IY V EH N" }, { "#:", "E", "W", "" }, { "T", "EW", "", "UW" }, { "S", "EW", "", "UW" },
    { "R", "EW", "", "UW" }, { "D", "EW", "", "UW" }, { "L", "EW", "", "UW" }, { "Z", "EW", "", "UW" }, { "N", "EW", "", "UW" }, { "J", "EW", "", "UW" },
    { "TH", "EW", "", "UW" }, { "CH", "EW", "", "UW" }, { "SH", "EW", "", "UW" }, { "", "EW", "", "Y UW" }, { "", "E", "O", "IY" },
    { "#:S", "ES", " ", "IH Z" }, { "#:C", "ES", " ", "IH Z" }, { "#:G", "ES", " ", "IH Z" }, { "#:Z", "ES", " ", "IH Z" }, { "#:X", "ES", " ", "IH Z" },
    { "#:J", "ES", " ", "IH Z" }, { "#:CH", "ES", " ", "IH Z" }, { "#:SH", "ES", " ", "IH Z" }, { "#:", "E", "S ", "" }, { "#:", "ELY", " ", "L IY" },
    { "#:", "EMENT", "", "M EH N T" }, { "", "EFUL", "", "F UH L" }, { "", "EE", "", "IY" }, { "", "EARN", "", "ER N" }, { " ", "EAR", "^", "ER" },
    { "", "EAD", "", "EH D" }, { "#:", "EA", " ", "IY AX" }, { "", "EA", "SU", "EH" }, { "", "EA", "", "IY" }, { "", "EIGH", "", "EY" }, { "", "EI", "", "IY" },
    { " ", "EYE", "", "AY" }, { "", "EY", "", "IY" }, { "", "EU", "", "Y UW" }, { "", "E", "", "EH" },
    // F
    { "", "FUL", "", "F UH L" }, { "", "F", "", "F" },
    // G
    { "", "GIV", "", "G IH V" }, { " ", "G", "I^", "G" }, { "", "GE", "T", "G EH" }, { "SU", "GGES", "", "G JH EH S" }, { "", "GG", "", "G" },
    { " B#", "G", "", "G" }, { "", "G", "+", "JH" }, { "", "GREAT", "", "G R EY T" }, { "#", "GH", "", "" }, { "", "G", "", "G" },
    // H
    { " ", "HAV", "", "HH AE V" }, { " ", "HERE", "", "HH IY R" }, { " ", "HOUR", "", "AW ER" }, { "", "HOW", "", "HH AW" }, { "", "H", "#", "HH" },
    { "", "H", "", "" },
    // I
    { " ", "IN", "", "IH N" }, { " ", "I", " ", "AY" }, { "", "IN", "D", "AY N" }, { "", "IER", "", "IY ER" }, { "#:R", "IED", "", "IY D" },
    { "", "IED", " ", "AY D" }, { "", "IEN", "", "IY EH N" }, { "", "IE", "T", "AY EH" }, { " :", "I", "%", "AY" }, { "", "I", "%", "IY" },
    { "", "IE", "", "IY" }, { "", "I", "^+:#", "IH" }, { "", "IR", "#", "AY R" }, { "", "IZ", "%", "AY Z" }, { "", "IS", "%", "AY Z" },
    { "", "I", "D%", "AY" }, { "+^", "I", "^+", "IH" }, { "", "I", "T%", "AY" }, { "#:^", "I", "^+", "IH" }, { "", "I", "^+", "AY" },
    { "", "IR", "", "ER" }, { "", "IGH", "", "AY" }, { "", "ILD", "", "AY L D" }, { "", "IGN", " ", "AY N" }, { "", "IGN", "^", "AY N" },
    { "", "IGN", "%", "AY N" }, { "", "IQUE", "", "IY K" }, { "", "I", "", "IH" },
    // J K L M
    { "", "J", "", "JH" }, { " ", "K", "N", "" }, { "", "K", "", "K" }, { "", "LO", "C#", "L OW" }, { "L", "L", "", "" }, { "#:^", "L", "%", "AX L" },
    { "", "LEAD", "", "L IY D" }, { "", "L", "", "L" }, { "", "MOV", "", "M UW V" }, { "", "M", "", "M" },
    // N
    { "E", "NG", "+", "N JH" }, { "", "NG", "R", "NG G" }, { "", "NG", "#", "NG G" }, { "", "NGL", "%", "NG G AX L" }, { "", "NG", "", "NG" },
    { "", "NK", "", "NG K" }, { " ", "NOW", " ", "N AW" }, { "", "N", "", "N" },
    // O
    { "", "OF", " ", "AX V" }, { "", "OROUGH", "", "ER OW" }, { "#:", "OR", " ", "ER" }, { "#:", "ORS", " ", "ER Z" }, { "", "OR", "", "AO R" },
    { " ", "ONE", "", "W AH N" }, { "", "OW", "", "OW" }, { " ", "OVER", "", "OW V ER" }, { "", "OV", "", "AH V" }, { "", "O", "^%", "OW" },
    { "", "O", "^EN", "OW" }, { "", "O", "^I#", "OW" }, { "", "OL", "D", "OW L" }, { "", "OUGHT", "", "AO T" }, { "", "OUGH", "", "AH F" },
    { " ", "OU", "", "AW" }, { "H", "OU", "S#", "AW" }, { "", "OUS", "", "AX S" }, { "", "OUR", "", "AO R" }, { "", "OULD", "", "UH D" },
    { "^", "OU", "^L", "AH" }, { "", "OUP", "", "UW P" }, { "", "OU", "", "AW" }, { "", "OY", "", "OY" }, { "", "OING", "", "OW IH NG" },
    { "", "OI", "", "OY" }, { "", "OOR", "", "AO R" }, { "", "OOK", "", "UH K" }, { "", "OOD", "", "UH D" }, { "", "OO", "", "UW" },
    { "", "O", "E", "OW" }, { "", "O", " ", "OW" }, { "", "OA", "", "OW" }, { " ", "ONLY", "", "OW N L IY" }, { " ", "ONCE", "", "W AH N S" },
    { "", "ON'T", "", "OW N T" }, { "C", "O", "N", "AA" }, { "", "O", "NG", "AO" }, { " :^", "O", "N", "AH" }, { "I", "ON", "", "AX N" },
    { "#:", "ON", " ", "AX N" }, { "#^", "ON", "", "AX N" }, { "", "O", "ST ", "OW" }, { "", "OF", "^", "AO F" }, { "", "OTHER", "", "AH DH ER" },
    { "", "OSS", " ", "AO S" }, { "#:^", "OM", "", "AH M" }, { "", "O", "", "AA" },
    // P Q R
    { "", "PH", "", "F" }, { "", "PEOP", "", "P IY P" }, { "", "POW", "", "P AW" }, { "", "PUT", " ", "P UH T" }, { "", "P", "", "P" },
    { "", "QUAR", "", "K W AO R" }, { "", "QU", "", "K W" }, { "", "Q", "", "K" }, { " ", "RE", "^#", "R IY" }, { "", "R", "", "R" },
    // S
    { "", "SH", "", "SH" }, { "#", "SION", "", "ZH AX N" }, { "", "SOME", "", "S AH M" }, { "#", "SUR", "#", "ZH ER" }, { "", "SUR", "#", "SH ER" },
    { "#", "SU", "#", "ZH UW" }, { "#", "SSU", "#", "SH UW" }, { "#", "SED", " ", "Z D" }, { "#", "S", "#", "Z" }, { "", "SAID", "", "S EH D" },
    { "^", "SION", "", "SH AX N" }, { "", "S", "S", "" }, { ".", "S", " ", "Z" }, { "#:.E", "S", " ", "Z" }, { "#:^##", "S", " ", "Z" },
    { "#:^#", "S", " ", "S" }, { "U", "S", " ", "S" }, { " :#", "S", " ", "Z" }, { " ", "SCH", "", "S K" }, { "", "S", "C+", "" },
    { "#", "SM", "", "Z M" }, { "#", "SN", "'", "Z AX N" }, { "", "S", "", "S" },
    // T
    { " ", "THE", " ", "DH AX" }, { "", "TO", " ", "T UW" }, { "", "THAT", " ", "DH AE T" }, { " ", "THIS", " ", "DH IH S" }, { " ", "THEY", "", "DH EY" },
    { " ", "THERE", "", "DH EH R" }, { "", "THER", "", "DH ER" }, { "", "THEIR", "", "DH EH R" }, { " ", "THAN", " ", "DH AE N" }, { " ", "THEM", " ", "DH EH M" },
    { "", "THESE", " ", "DH IY Z" }, { " ", "THEN", "", "DH EH N" }, { "", "THROUGH", "", "TH R UW" }, { "", "THOSE", "", "DH OW Z" },
    { "", "THOUGH", " ", "DH OW" }, { " ", "THUS", "", "DH AH S" }, { "", "TH", "", "TH" }, { "#:", "TED", " ", "T IH D" }, { "S", "TI", "#N", "CH" },
    { "", "TI", "O", "SH" }, { "", "TI", "A", "SH" }, { "", "TIEN", "", "SH AX N" }, { "", "TUR", "#", "CH ER" }, { "", "TU", "A", "CH UW" },
    { " ", "TWO", "", "T UW" }, { "", "T", "", "T" },
    // U
    { " ", "UN", "I", "Y UW N" }, { " ", "UN", "", "AH N" }, { " ", "UPON", "", "AX P AO N" }, { "@", "UR", "#", "UH R" }, { "", "UR", "#", "Y UH R" },
    { "", "UR", "", "ER" }, { "", "U", "^ ", "AH" }, { "", "U", "^^", "AH" }, { "", "UY", "", "AY" }, { " G", "U", "#", "" }, { "G", "U", "%", "" },
    { "G", "U", "#", "W" }, { "#N", "U", "", "Y UW" }, { "@", "U", "", "UW" }, { "", "U", "", "Y UW" },
    // V W X Y Z
    { "", "VIEW", "", "V Y UW" }, { "", "V", "", "V" }, { " ", "WERE", "", "W ER" }, { "", "WA", "S", "W AA" }, { "", "WA", "T", "W AA" },
    { "", "WHERE", "", "W EH R" }, { "", "WHAT", "", "W AA T" }, { "", "WHOL", "", "HH OW L" }, { "", "WHO", "", "HH UW" }, { "", "WH", "", "W" },
    { "", "WAR", "", "W AO R" }, { "", "WOR", "^", "W ER" }, { "", "WR", "", "R" }, { "", "W", "", "W" }, { "", "X", "", "K S" },
    { "", "YOUNG", "", "Y AH NG" }, { " ", "YOU", "", "Y UW" }, { " ", "YES", "", "Y EH S" }, { " ", "Y", "", "Y" }, { "#:^", "Y", " ", "IY" },
    { "#:^", "Y", "I", "IY" }, { " :", "Y", " ", "AY" }, { " :", "Y", "#", "AY" }, { " :", "Y", "^+:#", "IH" }, { " :", "Y", "^#", "AY" },
    { "", "Y", "", "IH" }, { "", "Z", "", "Z" },
    // the apostrophe: silent
    { "", "'", "", "" },
};

bool vowelL(char c) { return c == 'A' || c == 'E' || c == 'I' || c == 'O' || c == 'U' || c == 'Y'; }
bool consL(char c) { return c >= 'A' && c <= 'Z' && !vowelL(c); }
bool voicedL(char c) { return std::strchr("BDVGJLMNRWZ", c) != nullptr && c != 0; }
bool frontL(char c) { return c == 'E' || c == 'I' || c == 'Y'; }

// the right context from position p (the text is padded with spaces)
bool rightOk(const char* pat, const std::string& s, int p) {
    for (const char* c = pat; *c; ++c) {
        const char ch = p < int(s.size()) ? s[size_t(p)] : ' ';
        switch (*c) {
        case '#': if (!vowelL(ch)) return false; while (p < int(s.size()) && vowelL(s[size_t(p)])) ++p; break;
        case ':': while (p < int(s.size()) && consL(s[size_t(p)])) ++p; break;
        case '^': if (!consL(ch)) return false; ++p; break;
        case '.': if (!voicedL(ch)) return false; ++p; break;
        case '+': if (!frontL(ch)) return false; ++p; break;
        case '&': if (s.compare(size_t(p), 2, "CH") == 0 || s.compare(size_t(p), 2, "SH") == 0) p += 2; else if (std::strchr("SCGZXJ", ch) && ch) ++p; else return false; break;
        case '@': if (s.compare(size_t(p), 2, "TH") == 0 || s.compare(size_t(p), 2, "CH") == 0 || s.compare(size_t(p), 2, "SH") == 0) p += 2; else if (std::strchr("TSRDLZNJ", ch) && ch) ++p; else return false; break;
        case '%': {
            static const char* const suf[] = { "ING", "ELY", "ER", "ES", "ED", "E" };
            bool m = false;
            for (const char* x : suf) if (s.compare(size_t(p), std::strlen(x), x) == 0) { p += int(std::strlen(x)); m = true; break; }
            if (!m) return false;
            break;
        }
        case ' ': if (ch != ' ') return false; ++p; break;
        default: if (ch != *c) return false; ++p; break;
        }
    }
    return true;
}
// the left context ending before position p, read right to left
bool leftOk(const char* pat, const std::string& s, int p) {
    const int n = int(std::strlen(pat));
    for (int k = n - 1; k >= 0; --k) {
        const char c = pat[k];
        const char ch = p - 1 >= 0 ? s[size_t(p - 1)] : ' ';
        switch (c) {
        case '#': if (!vowelL(ch)) return false; while (p - 1 >= 0 && vowelL(s[size_t(p - 1)])) --p; break;
        case ':': while (p - 1 >= 0 && consL(s[size_t(p - 1)])) --p; break;
        case '^': if (!consL(ch)) return false; --p; break;
        case '.': if (!voicedL(ch)) return false; --p; break;
        case '+': if (!frontL(ch)) return false; --p; break;
        case '&': if (p >= 2 && (s.compare(size_t(p - 2), 2, "CH") == 0 || s.compare(size_t(p - 2), 2, "SH") == 0)) p -= 2; else if (std::strchr("SCGZXJ", ch) && ch) --p; else return false; break;
        case '@': if (p >= 2 && (s.compare(size_t(p - 2), 2, "TH") == 0 || s.compare(size_t(p - 2), 2, "CH") == 0 || s.compare(size_t(p - 2), 2, "SH") == 0)) p -= 2; else if (std::strchr("TSRDLZNJ", ch) && ch) --p; else return false; break;
        case ' ': if (ch != ' ') return false; --p; break;
        default: if (ch != c) return false; --p; break;
        }
    }
    return true;
}

// the English stress, guessed: a prefix gives it to the syllable after, a suffix to the one before it, else the first
void guessStress(const std::string& w, std::vector<Ph>& ph) {
    const auto syl = syllabify(ph);
    const int n = int(syl.size());
    int pick = 0;
    auto starts = [&](const char* x) { return w.size() > std::strlen(x) + 2 && w.compare(0, std::strlen(x), x) == 0; };
    auto ends = [&](const char* x) { return w.size() > std::strlen(x) && w.compare(w.size() - std::strlen(x), std::strlen(x), x) == 0; };
    if (n >= 2) {
        static const char* const pre[] = { "be", "de", "re", "pre", "ex", "un", "con", "com", "dis", "mis", "en", "em", "per", "pro", "sub", "ob", "ad", "ab", "se", "trans", "for", "a" };
        static const char* const pen[] = { "tion", "sion", "cian", "tial", "cial", "ic", "ian", "ious", "eous", "ial", "ient", "ience" };
        static const char* const ante[] = { "ity", "ical", "ify", "ogy", "aphy", "ometer" };
        static const char* const last[] = { "ee", "eer", "ese", "ette", "oon", "ique", "esque", "ade" };
        bool done = false;
        for (const char* x : last) if (!done && ends(x)) { pick = n - 1; done = true; }
        for (const char* x : ante) if (!done && ends(x) && n >= 3) { pick = n - 3; done = true; }
        for (const char* x : pen) if (!done && ends(x)) { pick = n - 2; done = true; }
        for (const char* x : pre) if (!done && starts(x)) { pick = 1; done = true; }
        if (!done) {
            int v0 = -1;
            for (int i = syl[0].first; i < syl[0].second && v0 < 0; ++i) if (isV(ph[size_t(i)].ph)) v0 = ph[size_t(i)].ph;
            pick = v0 == PH_AX ? 1 : 0;
        }
    }
    for (int s = 0; s < n; ++s)
        for (int i = syl[size_t(s)].first; i < syl[size_t(s)].second; ++i) {
            Ph& p = ph[size_t(i)];
            if (!isV(p.ph)) continue;
            p.stress = uint8_t(s == pick ? 1 : 0);
            if (s == pick && p.ph == PH_AX) p.ph = PH_AH;
        }
}
} // namespace

// the rules a letter can start, in their order (a rule's match starts with its letter): the same first match as a walk
// through them all, faster
namespace {
struct RuleSet { std::vector<std::pair<const Rule*, std::vector<Ph>>> by[27]; };
int ruleSlot(char c) { return c == '\'' ? 26 : c - 'A'; }
const RuleSet& ruleSet() {
    static const RuleSet rs = [] {
        RuleSet r;
        for (const Rule& x : RULES) r.by[ruleSlot(x.match[0])].emplace_back(&x, parseArpabet(x.out));
        return r;
    }();
    return rs;
}
} // namespace

std::vector<Ph> nrlRules(const std::string& word) {
    std::string s;
    for (char c : word) { const char u = char(std::toupper((unsigned char)c)); if ((u >= 'A' && u <= 'Z') || u == '\'') s += u; }
    const RuleSet& rs = ruleSet();
    std::vector<Ph> out;
    int i = 0;
    while (i < int(s.size())) {
        const std::pair<const Rule*, std::vector<Ph>>* hit = nullptr;
        for (const auto& r : rs.by[ruleSlot(s[size_t(i)])]) {
            const int ml = int(std::strlen(r.first->match));
            if (s.compare(size_t(i), size_t(ml), r.first->match) != 0) continue;
            if (!leftOk(r.first->left, s, i) || !rightOk(r.first->right, s, i + ml)) continue;
            hit = &r;
            break;
        }
        if (hit == nullptr) { ++i; continue; }
        for (const Ph& p : hit->second) out.push_back(p);
        i += int(std::strlen(hit->first->match));
    }
    for (Ph& p : out) p.stress = 0;
    if (out.empty()) return out;
    const std::string w = cleanWord(word);
    guessStress(w, out);
    // what the dictionary does that the rules did not (each of these alone makes thousands of its words come out right):
    // an unstressed AE, AA or EH is a schwa ("about", "moment"); a doubled consonant is one ("batty"); a last S after a
    // vowel is Z ("ideas"), but not after s or u ("gas" and "bus" are dictionary words)
    for (Ph& p : out) if (p.stress == 0 && (p.ph == PH_AE || p.ph == PH_AA || p.ph == PH_EH)) p.ph = PH_AX;
    std::vector<Ph> one;
    for (const Ph& p : out) if (one.empty() || isV(p.ph) || p.ph != one.back().ph) one.push_back(p);
    out.swap(one);
    const size_t n = out.size();
    if (n >= 2 && w.size() > 3 && out[n - 1].ph == PH_S && isV(out[n - 2].ph) && w.back() == 's' && w[w.size() - 2] != 's' && w[w.size() - 2] != 'u')
        out[n - 1].ph = PH_Z;
    return out;
}

std::vector<std::string> nrlCmu(const std::string& word) {
    std::vector<std::string> out;
    for (const Ph& p : nrlRules(word)) {
        if (p.ph == PH_AX) { out.emplace_back("AH0"); continue; }
        std::string x = phoneName(p.ph);
        if (isV(p.ph)) x += char('0' + p.stress);
        out.push_back(x);
    }
    return out;
}

// ====================================================================== church Latin
namespace {
// the stressed syllable of the Mass's words (the rest by the rule: two syllables the first; more, the penult when it is
// heavy, else the one before)
const std::map<std::string, int>& latinStress() {
    static const std::map<std::string, int> m = {
        { "kyrie", 0 }, { "eleison", 1 }, { "christe", 0 }, { "gloria", 0 }, { "excelsis", 1 }, { "deo", 0 }, { "agnus", 0 }, { "dei", 0 },
        { "tollis", 0 }, { "peccata", 1 }, { "mundi", 0 }, { "miserere", 2 }, { "nobis", 0 }, { "dona", 0 }, { "pacem", 0 }, { "sanctus", 0 },
        { "dominus", 0 }, { "domine", 0 }, { "dominum", 0 }, { "alleluia", 2 }, { "ave", 0 }, { "maria", 1 }, { "gratia", 0 }, { "plena", 0 },
        { "benedictus", 2 }, { "pater", 0 }, { "noster", 0 }, { "requiem", 0 }, { "aeternam", 1 }, { "amen", 0 }, { "spiritu", 0 }, { "sancto", 0 },
        { "patri", 0 }, { "filio", 0 }, { "deus", 0 }, { "laudamus", 1 }, { "credo", 0 }, { "unum", 0 }, { "terra", 0 }, { "caeli", 0 },
        { "hosanna", 1 }, { "salve", 0 }, { "regina", 1 }, { "sanctum", 0 }, { "ora", 0 }, { "veni", 0 }, { "mater", 0 }, { "misericordiae", 3 },
        { "vita", 0 }, { "dulcedo", 1 }, { "spes", 0 }, { "nostra", 0 }, { "clamamus", 1 }, { "exsules", 0 }, { "filii", 0 }, { "hevae", 1 },
        { "suspiramus", 2 }, { "gementes", 1 }, { "flentes", 0 }, { "lacrimarum", 2 }, { "valle", 0 }, { "advocata", 2 }, { "illos", 0 }, { "tuos", 0 },
        { "misericordes", 3 }, { "oculos", 0 }, { "converte", 1 }, { "clemens", 0 }, { "pia", 0 }, { "dulcis", 0 }, { "virgo", 0 }, { "glori", 0 },
        { "domini", 0 }, { "jesu", 0 }, { "iesu", 0 }, { "christi", 0 }, { "christus", 0 }, { "lumen", 0 }, { "pacis", 0 }, { "panis", 0 },
        { "corpus", 0 }, { "sanguis", 0 }, { "magnificat", 1 }, { "anima", 0 }, { "mea", 0 }, { "dominum", 0 }, { "laudate", 1 }, { "jubilate", 2 },
        { "omnes", 0 }, { "gentes", 0 }, { "ubi", 0 }, { "caritas", 0 }, { "amor", 0 }, { "ibi", 0 }, { "est", 0 }, { "in", 0 }, { "et", 0 },
    };
    return m;
}
bool vLat(char c) { return c == 'a' || c == 'e' || c == 'i' || c == 'o' || c == 'u' || c == 'y'; }
bool softAfter(const std::string& w, size_t i) { // e, i, y, ae, oe at i
    if (i >= w.size()) return false;
    const char c = w[i];
    return c == 'e' || c == 'i' || c == 'y' || (c == 'a' && i + 1 < w.size() && w[i + 1] == 'e') || (c == 'o' && i + 1 < w.size() && w[i + 1] == 'e');
}
std::vector<Ph> latinPhones(const std::string& w) {
    std::vector<Ph> o;
    const size_t L = w.size();
    for (size_t i = 0; i < L;) {
        const char c = w[i], n = i + 1 < L ? w[i + 1] : 0, n2 = i + 2 < L ? w[i + 2] : 0;
        const char prev = i > 0 ? w[i - 1] : 0;
        auto add = [&](int ph, uint16_t fl = 0) { o.push_back(P(ph, 0, fl)); };
        if ((c == 'a' || c == 'o') && n == 'e') { add(PH_E); i += 2; continue; }
        if (c == 'a' && n == 'u') { add(PH_AW); i += 2; continue; }
        if (c == 'i' && vLat(n) && (i == 0 || vLat(prev))) { add(PH_Y); ++i; continue; } // consonantal i
        if (c == 'u' && vLat(n) && (prev == 'q' || (prev == 'g' && i >= 2 && w[i - 2] == 'n'))) { add(PH_W); ++i; continue; }
        switch (c) {
        case 'a': add(PH_AA); break;
        case 'e': add(PH_E); break;
        case 'i': case 'y': add(PH_IY); break;
        case 'o': add(PH_O); break;
        case 'u': add(PH_UW); break;
        case 'c':
            if (n == 'c' && softAfter(w, i + 2)) { add(PH_T); add(PH_CH); i += 2; continue; }
            if (n == 'h') { add(PH_K); i += 2; continue; }
            add(softAfter(w, i + 1) ? PH_CH : PH_K);
            break;
        case 's':
            if (n == 'c' && softAfter(w, i + 2)) { add(PH_SH); i += 2; continue; }
            if (n == 's') { add(PH_S, PF_LONG); i += 2; continue; }
            add(vLat(prev) && vLat(n) ? PH_Z : PH_S);
            break;
        case 'g':
            if (n == 'n') { add(PH_N); add(PH_Y); i += 2; continue; }
            add(softAfter(w, i + 1) ? PH_JH : PH_G);
            break;
        case 'h': break; // silent
        case 'p': if (n == 'h') { add(PH_F); i += 2; continue; } add(PH_P); break;
        case 't':
            if (n == 'h') { add(PH_T); i += 2; continue; }
            if (n == 'i' && vLat(n2) && prev != 's' && prev != 't' && prev != 'x' && i > 0) { add(PH_T); add(PH_S); break; }
            add(PH_T);
            break;
        case 'q': add(PH_K); if (n == 'u') { add(PH_W); i += 2; continue; } break;
        case 'r': add(PH_DX); if (n == 'r') { i += 2; continue; } break;
        case 'n': add((n == 'c' || n == 'g' || n == 'q' || n == 'k') && !softAfter(w, i + 2) ? PH_NG : PH_N); break;
        case 'x':
            if (prev == 'e' && i == 1 && vLat(n)) { add(PH_G); add(PH_Z); break; }
            add(PH_K); add(PH_S);
            break;
        case 'z': add(PH_D); add(PH_Z); break;
        case 'j': add(PH_Y); break;
        case 'b': add(PH_B); break;
        case 'd': add(PH_D); break;
        case 'f': add(PH_F); break;
        case 'k': add(PH_K); break;
        case 'l': add(PH_L); break;
        case 'm': add(PH_M); break;
        case 'v': add(PH_V); break;
        case 'w': add(PH_W); break;
        default: break;
        }
        // a doubled consonant is sung once, held
        if (!vLat(c) && n == c && c != 'c' && c != 's') { if (!o.empty()) o.back().flags |= PF_LONG; i += 2; continue; }
        ++i;
    }
    return o;
}
std::vector<Ph> latin(const std::string& w) {
    std::vector<Ph> ph = latinPhones(w);
    const auto syl = syllabify(ph, LANG_LA);
    const int n = int(syl.size());
    int pick = 0;
    auto it = latinStress().find(w);
    if (it != latinStress().end()) pick = std::min(it->second, n - 1);
    else if (n >= 3) {
        // the penult is heavy when it is closed (a consonant after its vowel in it) or a diphthong
        const auto& s = syl[size_t(n - 2)];
        bool heavy = !isV(ph[size_t(s.second - 1)].ph);
        for (int i = s.first; i < s.second; ++i) heavy = heavy || ph[size_t(i)].ph == PH_AW;
        pick = heavy ? n - 2 : n - 3;
    }
    for (int s = 0; s < n; ++s)
        for (int i = syl[size_t(s)].first; i < syl[size_t(s)].second; ++i) if (isV(ph[size_t(i)].ph)) ph[size_t(i)].stress = uint8_t(s == pick ? 1 : 0);
    return ph;
}

// ====================================================================== Japanese: kana to romaji, romaji to moras
// hiragana from U+3041; katakana are 0x60 above
const char* const KANA[] = {
    "a", "a", "i", "i", "u", "u", "e", "e", "o", "o", "ka", "ga", "ki", "gi", "ku", "gu", "ke", "ge", "ko", "go", "sa", "za", "shi", "ji", "su", "zu",
    "se", "ze", "so", "zo", "ta", "da", "chi", "ji", "Q", "tsu", "zu", "te", "de", "to", "do", "na", "ni", "nu", "ne", "no", "ha", "ba", "pa", "hi",
    "bi", "pi", "fu", "bu", "pu", "he", "be", "pe", "ho", "bo", "po", "ma", "mi", "mu", "me", "mo", "ya", "ya", "yu", "yu", "yo", "yo", "ra", "ri",
    "ru", "re", "ro", "wa", "wa", "i", "e", "wo", "n", "vu",
};
// small kana (combine with the mora before): ゃ ゅ ょ ぁ ぃ ぅ ぇ ぉ
bool smallKana(uint32_t cp, char& v, bool& yo) {
    switch (cp) {
    case 0x3083: v = 'a'; yo = true; return true;
    case 0x3085: v = 'u'; yo = true; return true;
    case 0x3087: v = 'o'; yo = true; return true;
    case 0x3041: v = 'a'; yo = false; return true;
    case 0x3043: v = 'i'; yo = false; return true;
    case 0x3045: v = 'u'; yo = false; return true;
    case 0x3047: v = 'e'; yo = false; return true;
    case 0x3049: v = 'o'; yo = false; return true;
    default: return false;
    }
}
uint32_t utf8At(const std::string& s, size_t& i) {
    const unsigned char c = (unsigned char)s[i];
    if (c < 0x80) { ++i; return c; }
    int n = c >= 0xF0 ? 3 : c >= 0xE0 ? 2 : 1;
    uint32_t cp = c & (0x3F >> n);
    ++i;
    while (n-- > 0 && i < s.size()) cp = (cp << 6) | ((unsigned char)s[i++] & 0x3F);
    return cp;
}
// kana (and macrons) to romaji: a long vowel mark doubles the vowel, a small tsu doubles the next consonant ("Q")
std::string toRomaji(const std::string& s) {
    std::string out;
    size_t i = 0;
    while (i < s.size()) {
        uint32_t cp = utf8At(s, i);
        if (cp >= 0x30A1 && cp <= 0x30F6) cp -= 0x60; // katakana as hiragana
        char v = 0;
        bool yo = false;
        if (smallKana(cp, v, yo) || (cp >= 0x30E3 - 0x60 + 0x60 && false)) {
            if (!out.empty() && out.back() >= 'a' && out.back() <= 'z') {
                const char last = out.back();
                if (yo) {
                    // ki + ya = kya; shi + ya = sha; chi + ya = cha; ji + ya = ja
                    if (last == 'i') {
                        out.pop_back();
                        const bool sh = out.size() >= 2 && (out.compare(out.size() - 2, 2, "sh") == 0 || out.compare(out.size() - 2, 2, "ch") == 0);
                        const bool j = !out.empty() && out.back() == 'j';
                        if (!sh && !j) out += 'y';
                    }
                    out += v;
                } else { // fa, ti, che ...
                    if (last == 'u' || last == 'i' || last == 'e' || last == 'o' || last == 'a') out.pop_back();
                    out += v;
                }
            } else out += v;
            continue;
        }
        if (cp == 0x30FC) { if (!out.empty()) out += out.back(); continue; } // ー
        if (cp == 0x3063) { out += 'Q'; continue; }                         // っ
        if (cp >= 0x3041 && cp <= 0x3094) { const char* k = KANA[cp - 0x3041]; if (std::strcmp(k, "Q") == 0) out += 'Q'; else out += k; continue; }
        switch (cp) { // macrons
        case 0x101: out += "aa"; continue;
        case 0x12B: out += "ii"; continue;
        case 0x16B: out += "uu"; continue;
        case 0x113: out += "ee"; continue;
        case 0x14D: out += "oo"; continue;
        default: break;
        }
        if (cp < 0x80) out += char(std::tolower(int(cp)));
    }
    // a small tsu: the next consonant doubled
    std::string r;
    for (size_t k = 0; k < out.size(); ++k) {
        if (out[k] == 'Q') { if (k + 1 < out.size()) r += out[k + 1] == 'c' ? 't' : out[k + 1]; continue; }
        r += out[k];
    }
    return r;
}
bool vJa(char c) { return c == 'a' || c == 'i' || c == 'u' || c == 'e' || c == 'o'; }
struct Mora { std::string text; std::vector<Ph> ph; bool longV = false; bool gem = false; };
std::vector<Mora> moras(const std::string& romaji) {
    std::vector<Mora> out;
    const std::string& s = romaji;
    size_t i = 0;
    auto vowel = [](char c) { switch (c) { case 'a': return int(PH_AA); case 'i': return int(PH_IY); case 'u': return int(PH_UW); case 'e': return int(PH_E); default: return int(PH_O); } };
    while (i < s.size()) {
        const char c = s[i];
        if (c == '\'' || c == '-') { ++i; continue; }
        if (vJa(c)) {
            // a long vowel: the same vowel again, or ou, or ei
            if (!out.empty() && !out.back().ph.empty() && isV(out.back().ph.back().ph) && !out.back().gem) {
                const char pv = out.back().text.back();
                if (c == pv || (pv == 'o' && c == 'u') || (pv == 'e' && c == 'i')) {
                    Mora m; m.text = "-"; m.longV = true; m.ph.push_back(out.back().ph.back()); m.ph.back().flags |= PF_LONG; m.ph.back().stress = 0;
                    out.push_back(m);
                    ++i;
                    continue;
                }
            }
            Mora m; m.text = std::string(1, c); m.ph.push_back(P(vowel(c), 2));
            out.push_back(m);
            ++i;
            continue;
        }
        // moraic n
        if (c == 'n' && (i + 1 >= s.size() || (!vJa(s[i + 1]) && s[i + 1] != 'y') || s[i + 1] == '\'')) {
            const char nx = i + 1 < s.size() ? (s[i + 1] == '\'' && i + 2 < s.size() ? s[i + 2] : s[i + 1]) : 0;
            Mora m; m.text = "n";
            m.ph.push_back(P(nx == 'p' || nx == 'b' || nx == 'm' ? PH_M : nx == 'k' || nx == 'g' ? PH_NG : PH_N, 0));
            out.push_back(m);
            ++i;
            if (i < s.size() && s[i] == '\'') ++i;
            continue;
        }
        // a doubled consonant: the mora before closes on it
        if (i + 1 < s.size() && s[i + 1] == c && c != 'n') {
            if (!out.empty()) { out.back().gem = true; out.back().text += c; }
            ++i;
            continue;
        }
        if (c == 't' && i + 2 < s.size() && s[i + 1] == 'c' && s[i + 2] == 'h') { if (!out.empty()) { out.back().gem = true; out.back().text += 't'; } ++i; continue; }
        // an onset, then its vowel
        static const struct { const char* k; int a, b; } ONS[] = {
            { "sh", PH_SH, 0 }, { "ch", PH_CH, 0 }, { "ts", PH_T, PH_S }, { "ky", PH_K, PH_Y }, { "gy", PH_G, PH_Y }, { "ny", PH_N, PH_Y },
            { "hy", PH_HH, PH_Y }, { "by", PH_B, PH_Y }, { "py", PH_P, PH_Y }, { "my", PH_M, PH_Y }, { "ry", PH_DX, PH_Y }, { "jy", PH_JH, 0 },
            { "k", PH_K, 0 }, { "g", PH_G, 0 }, { "s", PH_S, 0 }, { "z", PH_Z, 0 }, { "j", PH_JH, 0 }, { "t", PH_T, 0 }, { "d", PH_D, 0 },
            { "n", PH_N, 0 }, { "h", PH_HH, 0 }, { "f", PH_F, 0 }, { "b", PH_B, 0 }, { "p", PH_P, 0 }, { "m", PH_M, 0 }, { "y", PH_Y, 0 },
            { "r", PH_DX, 0 }, { "l", PH_DX, 0 }, { "w", PH_W, 0 }, { "v", PH_V, 0 }, { "c", PH_K, 0 },
        };
        bool hit = false;
        for (const auto& o : ONS) {
            const size_t kl = std::strlen(o.k);
            if (s.compare(i, kl, o.k) != 0 || i + kl >= s.size() || !vJa(s[i + kl])) continue;
            Mora m; m.text = s.substr(i, kl + 1);
            m.ph.push_back(P(o.a));
            if (o.b) m.ph.push_back(P(o.b));
            m.ph.push_back(P(vowel(s[i + kl]), 2));
            out.push_back(m);
            i += kl + 1;
            hit = true;
            break;
        }
        if (!hit) ++i; // a stray letter
    }
    for (size_t k = 0; k < out.size(); ++k) // a doubled consonant: the closure, held, at the end of the mora before
        if (out[k].gem && k + 1 < out.size() && !out[k + 1].ph.empty()) { Ph g = out[k + 1].ph.front(); g.flags |= PF_LONG; if (!isV(g.ph)) out[k].ph.push_back(g); }
    return out;
}
} // namespace

// ====================================================================== multilingual G2P (ES, KO, FR, DE, IT, PT, IPA)
namespace {
void appendUtf8(std::string& out, uint32_t cp) {
    if (cp < 0x80) out += char(cp);
    else if (cp < 0x800) { out += char(0xC0 | (cp >> 6)); out += char(0x80 | (cp & 0x3F)); }
    else if (cp < 0x10000) { out += char(0xE0 | (cp >> 12)); out += char(0x80 | ((cp >> 6) & 0x3F)); out += char(0x80 | (cp & 0x3F)); }
    else { out += char(0xF0 | (cp >> 18)); out += char(0x80 | ((cp >> 12) & 0x3F)); out += char(0x80 | ((cp >> 6) & 0x3F)); out += char(0x80 | (cp & 0x3F)); }
}
std::vector<uint32_t> toCodepoints(const std::string& s) {
    std::vector<uint32_t> cps;
    size_t i = 0;
    while (i < s.size()) {
        uint32_t cp = utf8At(s, i);
        if (cp >= 'A' && cp <= 'Z') cp += 32;
        else if (cp >= 0xC0 && cp <= 0xDE && cp != 0xD7) cp += 32;
        cps.push_back(cp);
    }
    return cps;
}
char stripCp(uint32_t cp) {
    if (cp < 0x80) return char(cp);
    switch (cp) {
    case 0xE0: case 0xE1: case 0xE2: case 0xE3: case 0xE4: case 0xE5: case 0xE6: return 'a';
    case 0xE7: return 'c';
    case 0xE8: case 0xE9: case 0xEA: case 0xEB: return 'e';
    case 0xEC: case 0xED: case 0xEE: case 0xEF: return 'i';
    case 0xF1: return 'n';
    case 0xF2: case 0xF3: case 0xF4: case 0xF5: case 0xF6: case 0x153: return 'o';
    case 0xF9: case 0xFA: case 0xFB: case 0xFC: return 'u';
    case 0xFD: case 0xFF: return 'y';
    case 0xDF: return 's';
    default: return 0;
    }
}
bool isBaseVowel(char c) { return c == 'a' || c == 'e' || c == 'i' || c == 'o' || c == 'u' || c == 'y'; }
bool isAcuteEs(uint32_t cp) { return cp == 0xE1 || cp == 0xE9 || cp == 0xED || cp == 0xF3 || cp == 0xFA; }
void applyStress(std::vector<Ph>& ph, int pick) {
    std::vector<size_t> vs;
    for (size_t i = 0; i < ph.size(); ++i) if (isV(ph[i].ph)) vs.push_back(i);
    if (vs.empty()) return;
    const int p = std::max(0, std::min(int(vs.size()) - 1, pick));
    for (size_t k = 0; k < vs.size(); ++k) {
        Ph& x = ph[vs[k]];
        x.stress = uint8_t(int(k) == p && x.ph != PH_AX ? 1 : 0);
    }
}
int consonantPh(char c) {
    switch (c) {
    case 'b': return PH_B; case 'd': return PH_D; case 'f': return PH_F; case 'g': return PH_G;
    case 'h': return PH_HH; case 'k': return PH_K; case 'l': return PH_L; case 'm': return PH_M;
    case 'n': return PH_N; case 'p': return PH_P; case 'q': return PH_K; case 'r': return PH_R;
    case 's': return PH_S; case 't': return PH_T; case 'v': return PH_V; case 'w': return PH_W;
    case 'y': return PH_Y; case 'z': return PH_Z; default: return -1;
    }
}

std::vector<Ph> spanishG2P(const std::string& w) {
    const auto cps = toCodepoints(w);
    std::vector<Ph> ph;
    int explicitStress = -1, sylCount = 0;
    std::string base;
    for (uint32_t cp : cps) { char b = stripCp(cp); if (b) base += b; }
    const size_t L = cps.size();
    auto B = [&](size_t idx) -> char { return idx < L ? stripCp(cps[idx]) : 0; };
    for (size_t i = 0; i < L;) {
        const uint32_t cp = cps[i];
        const char b = B(i), n = B(i + 1), n2 = B(i + 2), prev = i > 0 ? B(i - 1) : 0;
        if (b == 'c' && n == 'h') { ph.push_back(P(PH_CH)); i += 2; continue; }
        if (b == 'l' && n == 'l') { ph.push_back(P(PH_Y)); i += 2; continue; }
        if (b == 'r' && n == 'r') { ph.push_back(P(PH_RR)); i += 2; continue; }
        if (b == 'q' && n == 'u') { ph.push_back(P(PH_K)); i += 2; continue; }
        if (b == 'g' && n == 'u' && (n2 == 'e' || n2 == 'i')) { ph.push_back(P(PH_G)); i += 2; continue; }
        if (cp == 0xF1) { ph.push_back(P(PH_N)); ph.push_back(P(PH_Y)); ++i; continue; } // ñ
        if (cp == 0xFC) { ph.push_back(P(PH_W)); ++i; continue; } // ü
        if (isBaseVowel(b) && !(b == 'y' && (isBaseVowel(n) || i == 0))) {
            if (isAcuteEs(cp)) explicitStress = sylCount;
            ++sylCount;
            const int vp = b == 'a' ? PH_AA : b == 'e' ? PH_E : (b == 'i' || b == 'y') ? PH_IY : b == 'o' ? PH_O : PH_UW;
            ph.push_back(P(vp));
            ++i;
            continue;
        }
        if (b == 'h') { ++i; continue; }
        if (b == 'c') ph.push_back(P(n == 'e' || n == 'i' ? PH_S : PH_K));
        else if (b == 'g') ph.push_back(P(n == 'e' || n == 'i' ? PH_HH : PH_G));
        else if (b == 'j') ph.push_back(P(PH_HH));
        else if (b == 'z') ph.push_back(P(PH_S));
        else if (b == 'v' || b == 'b') ph.push_back(P(PH_B));
        else if (b == 'r') ph.push_back(P(i == 0 || prev == 'n' || prev == 'l' || prev == 's' ? PH_RR : PH_DX));
        else if (b == 'x') { ph.push_back(P(PH_K)); ph.push_back(P(PH_S)); }
        else if (b == 'y') ph.push_back(P(PH_Y));
        else { const int cid = consonantPh(b); if (cid >= 0) ph.push_back(P(cid)); }
        ++i;
    }
    const char last = base.empty() ? 0 : base.back();
    const bool penult = last == 'a' || last == 'e' || last == 'i' || last == 'o' || last == 'u' || last == 'n' || last == 's';
    const int pick = explicitStress >= 0 ? explicitStress : (sylCount >= 2 && penult ? sylCount - 2 : std::max(0, sylCount - 1));
    applyStress(ph, pick);
    return ph;
}

bool decomposeHangulCp(uint32_t cp, std::vector<Ph>& out) {
    if (cp < 0xAC00 || cp > 0xD7A3) return false;
    static const int CHO[19] = { PH_G, PH_K, PH_N, PH_D, PH_T, PH_DX, PH_M, PH_B, PH_P, PH_S, PH_S, -1, PH_JH, PH_CH, PH_CH, PH_K, PH_T, PH_P, PH_HH };
    static const int JUNG[21][2] = {
        { PH_AA, -1 }, { PH_EH, -1 }, { PH_Y, PH_AA }, { PH_Y, PH_EH }, { PH_AO, -1 }, { PH_E, -1 }, { PH_Y, PH_AO }, { PH_Y, PH_E },
        { PH_O, -1 }, { PH_W, PH_AA }, { PH_W, PH_EH }, { PH_W, PH_E }, { PH_Y, PH_O }, { PH_UW, -1 }, { PH_W, PH_AO }, { PH_W, PH_E },
        { PH_W, PH_IY }, { PH_Y, PH_UW }, { PH_AX, -1 }, { PH_AX, PH_IY }, { PH_IY, -1 },
    };
    static const int JONG[28] = {
        -1, PH_K, PH_K, PH_K, PH_N, PH_N, PH_N, PH_T, PH_L, PH_K, PH_M, PH_L, PH_L, PH_L,
        PH_P, PH_L, PH_M, PH_P, PH_P, PH_T, PH_T, PH_NG, PH_T, PH_T, PH_K, PH_T, PH_P, PH_T,
    };
    const uint32_t s = cp - 0xAC00;
    const uint32_t cho = s / 588, jung = (s % 588) / 28, jong = s % 28;
    if (CHO[cho] >= 0) out.push_back(P(CHO[cho]));
    for (int k = 0; k < 2; ++k) {
        const int v = JUNG[jung][k];
        if (v >= 0) out.push_back(P(v, isV(v) && v != PH_AX ? 1 : 0));
    }
    if (JONG[jong] >= 0) out.push_back(P(JONG[jong]));
    return true;
}

std::vector<Ph> koreanG2P(const std::string& w) {
    const auto cps = toCodepoints(w);
    std::vector<Ph> out;
    bool hasHangul = false;
    for (uint32_t cp : cps) if (decomposeHangulCp(cp, out)) hasHangul = true;
    return hasHangul ? out : spanishG2P(w);
}

std::vector<Ph> frenchG2P(const std::string& w) {
    const auto cps = toCodepoints(w);
    std::vector<Ph> ph;
    const size_t L = cps.size();
    auto B = [&](size_t idx) -> char { return idx < L ? stripCp(cps[idx]) : 0; };
    for (size_t i = 0; i < L;) {
        const uint32_t cp = cps[i];
        const char b = B(i), n = B(i + 1), n2 = B(i + 2), prev = i > 0 ? B(i - 1) : 0;
        const bool end = i + 1 >= L, end2 = i + 2 >= L;
        if (b == 'e' && n == 'a' && n2 == 'u') { ph.push_back(P(PH_O)); i += 3; continue; }
        if ((b == 'o' || cp == 0x153) && n == 'e' && n2 == 'u') { ph.push_back(P(PH_ER)); i += 3; continue; }
        if (b == 'c' && n == 'h') { ph.push_back(P(PH_SH)); i += 2; continue; }
        if (b == 'p' && n == 'h') { ph.push_back(P(PH_F)); i += 2; continue; }
        if (b == 'g' && n == 'n') { ph.push_back(P(PH_N)); ph.push_back(P(PH_Y)); i += 2; continue; }
        if (b == 'q' && n == 'u') { ph.push_back(P(PH_K)); i += 2; continue; }
        if (b == 'o' && n == 'u') { ph.push_back(P(PH_UW)); i += 2; continue; }
        if (b == 'o' && n == 'i') { ph.push_back(P(PH_W)); ph.push_back(P(PH_AA)); i += 2; continue; }
        if (b == 'a' && n == 'u') { ph.push_back(P(PH_O)); i += 2; continue; }
        if ((b == 'a' || b == 'e') && n == 'i' && !isBaseVowel(n2)) { ph.push_back(P(PH_EH)); i += 2; continue; }
        if ((b == 'e' && n == 'u') || cp == 0x153) { ph.push_back(P(PH_ER)); i += cp == 0x153 ? 1 : 2; continue; }
        if (b == 'i' && n == 'l' && n2 == 'l' && isBaseVowel(prev)) { ph.push_back(P(PH_Y)); i += 3; continue; }
        if ((n == 'n' || n == 'm') && (end2 || (!isBaseVowel(n2) && n2 != n))) {
            if (b == 'a' || b == 'e') { ph.push_back(P(PH_AA)); ph.push_back(P(PH_NG)); i += 2; continue; }
            if (b == 'o') { ph.push_back(P(PH_AO)); ph.push_back(P(PH_NG)); i += 2; continue; }
            if (b == 'i' || b == 'u') { ph.push_back(P(PH_AE)); ph.push_back(P(PH_NG)); i += 2; continue; }
        }
        if (cp == 0xE9) { ph.push_back(P(PH_E)); ++i; continue; }
        if (cp == 0xE8 || cp == 0xEA || cp == 0xEB) { ph.push_back(P(PH_EH)); ++i; continue; }
        if (cp == 0xE7) { ph.push_back(P(PH_S)); ++i; continue; }
        if (b == 'e' && end) { bool hv = false; for (const auto& q : ph) if (isV(q.ph)) hv = true; if (hv) { ++i; continue; } }
        if (end && L > 1 && (b == 's' || b == 't' || b == 'd' || b == 'p' || b == 'x' || b == 'z')) { ++i; continue; }
        if (b == 'h') { ++i; continue; }
        if (isBaseVowel(b)) ph.push_back(P(b == 'a' ? PH_AA : b == 'e' ? PH_AX : (b == 'i' || b == 'y') ? PH_IY : b == 'o' ? PH_O : PH_UW));
        else if (b == 'c') ph.push_back(P(n == 'e' || n == 'i' || n == 'y' ? PH_S : PH_K));
        else if (b == 'g') ph.push_back(P(n == 'e' || n == 'i' || n == 'y' ? PH_ZH : PH_G));
        else if (b == 'j') ph.push_back(P(PH_ZH));
        else if (b == 's') ph.push_back(P(isBaseVowel(prev) && isBaseVowel(n) ? PH_Z : PH_S));
        else if (b == 'x') { ph.push_back(P(PH_K)); ph.push_back(P(PH_S)); }
        else { const int cid = consonantPh(b); if (cid >= 0) ph.push_back(P(cid)); }
        ++i;
    }
    int nv = 0; for (const auto& q : ph) if (isV(q.ph)) ++nv;
    applyStress(ph, std::max(0, nv - 1));
    return ph;
}

std::vector<Ph> germanG2P(const std::string& w) {
    std::vector<uint32_t> cps;
    for (uint32_t cp : toCodepoints(w)) {
        if (cp == 0xDF) { cps.push_back('s'); cps.push_back('s'); } // ß
        else cps.push_back(cp);
    }
    std::vector<Ph> ph;
    const size_t L = cps.size();
    auto isGV = [&](uint32_t cp) { return cp == 'a' || cp == 'e' || cp == 'i' || cp == 'o' || cp == 'u' || cp == 'y' || cp == 0xE4 || cp == 0xF6 || cp == 0xFC; };
    auto C = [&](size_t idx) -> uint32_t { return idx < L ? cps[idx] : 0; };
    std::string asc;
    for (uint32_t cp : cps) asc += (cp < 0x80 ? char(cp) : '_');
    const bool unstressedPre = asc.size() >= 4 && (asc.compare(0, 2, "be") == 0 || asc.compare(0, 2, "ge") == 0 || asc.compare(0, 2, "er") == 0 || asc.compare(0, 3, "ver") == 0 || asc.compare(0, 3, "zer") == 0 || asc.compare(0, 3, "ent") == 0 || asc.compare(0, 3, "emp") == 0);
    for (size_t i = 0; i < L;) {
        const uint32_t c = cps[i], n = C(i + 1), n2 = C(i + 2), prev = i > 0 ? C(i - 1) : 0;
        const bool end = i + 1 >= L;
        if (c == 's' && n == 'c' && n2 == 'h') { ph.push_back(P(PH_SH)); i += 3; continue; }
        if (c == 'c' && n == 'h') { ph.push_back(P(prev == 'a' || prev == 'o' || prev == 'u' ? PH_HH : PH_SH)); i += 2; continue; }
        if ((c == 'e' || c == 'a') && (n == 'i' || n == 'y')) { ph.push_back(P(PH_AY)); i += 2; continue; }
        if ((c == 'e' || c == 0xE4) && n == 'u') { ph.push_back(P(PH_OY)); i += 2; continue; }
        if (c == 'i' && n == 'e') { ph.push_back(P(PH_IY)); i += 2; continue; }
        if (c == 'a' && n == 'u') { ph.push_back(P(PH_AW)); i += 2; continue; }
        if (c == 'n' && n == 'g') { ph.push_back(P(PH_NG)); i += 2; continue; }
        if (c == 'n' && n == 'k') { ph.push_back(P(PH_NG)); ph.push_back(P(PH_K)); i += 2; continue; }
        if (c == 'q' && n == 'u') { ph.push_back(P(PH_K)); ph.push_back(P(PH_V)); i += 2; continue; }
        if (c == 'p' && n == 'h') { ph.push_back(P(PH_F)); i += 2; continue; }
        if (c == 't' && n == 'z') { ph.push_back(P(PH_T)); ph.push_back(P(PH_S)); i += 2; continue; }
        if (c == 's' && (n == 'p' || n == 't') && i == 0) { ph.push_back(P(PH_SH)); ++i; continue; }
        if (c == 'h' && isGV(prev)) { ++i; continue; }
        if (c == 0xE4) ph.push_back(P(PH_EH));
        else if (c == 0xF6) ph.push_back(P(PH_ER));
        else if (c == 0xFC) ph.push_back(P(PH_IY));
        else if (c == 'a') ph.push_back(P(PH_AA));
        else if (c == 'e') ph.push_back(P(end ? PH_AX : PH_E));
        else if (c == 'i' || c == 'y') ph.push_back(P(PH_IY));
        else if (c == 'o') ph.push_back(P(PH_O));
        else if (c == 'u') ph.push_back(P(PH_UW));
        else if (c == 'w') ph.push_back(P(PH_V));
        else if (c == 'v') ph.push_back(P(PH_F));
        else if (c == 'j') ph.push_back(P(PH_Y));
        else if (c == 'z') { ph.push_back(P(PH_T)); ph.push_back(P(PH_S)); }
        else if (c == 's') ph.push_back(P(isGV(n) ? PH_Z : PH_S));
        else if (c == 'c') ph.push_back(P(n == 'e' || n == 'i' ? PH_T : PH_K));
        else if (c == 'b') ph.push_back(P(end ? PH_P : PH_B));
        else if (c == 'd') ph.push_back(P(end ? PH_T : PH_D));
        else if (c == 'g') ph.push_back(P(end ? PH_K : PH_G));
        else if (c == 'x') { ph.push_back(P(PH_K)); ph.push_back(P(PH_S)); }
        else if (c == 'r') ph.push_back(P(end ? PH_AX : PH_R));
        else if (c < 0x80) { const int cid = consonantPh(char(c)); if (cid >= 0) ph.push_back(P(cid)); }
        if (n == c && !isGV(c) && c != 's') ++i;
        ++i;
    }
    int nv = 0; for (const auto& q : ph) if (isV(q.ph)) ++nv;
    applyStress(ph, unstressedPre && nv >= 2 ? 1 : 0);
    return ph;
}

std::vector<Ph> italianG2P(const std::string& w) {
    const auto cps = toCodepoints(w);
    std::vector<Ph> ph;
    int explicitStress = -1, sylCount = 0;
    const size_t L = cps.size();
    auto B = [&](size_t idx) -> char { return idx < L ? stripCp(cps[idx]) : 0; };
    auto soft = [](char c) { return c == 'e' || c == 'i'; };
    for (size_t i = 0; i < L;) {
        const uint32_t cp = cps[i];
        const char b = B(i), n = B(i + 1), n2 = B(i + 2);
        if (b == 'g' && n == 'l' && n2 == 'i') { ph.push_back(P(PH_L)); ph.push_back(P(PH_Y)); i += 3; continue; }
        if (b == 'g' && n == 'n') { ph.push_back(P(PH_N)); ph.push_back(P(PH_Y)); i += 2; continue; }
        if (b == 's' && n == 'c' && n2 == 'h') { ph.push_back(P(PH_S)); ph.push_back(P(PH_K)); i += 3; continue; }
        if (b == 's' && n == 'c' && soft(n2)) { ph.push_back(P(PH_SH)); i += 2; continue; }
        if (b == 'c' && n == 'h') { ph.push_back(P(PH_K)); i += 2; continue; }
        if (b == 'g' && n == 'h') { ph.push_back(P(PH_G)); i += 2; continue; }
        if (b == 'q' && n == 'u') { ph.push_back(P(PH_K)); ph.push_back(P(PH_W)); i += 2; continue; }
        if (b == 'c' && n == 'i' && (n2 == 'a' || n2 == 'o' || n2 == 'u')) { ph.push_back(P(PH_CH)); i += 2; continue; }
        if (b == 'g' && n == 'i' && (n2 == 'a' || n2 == 'o' || n2 == 'u')) { ph.push_back(P(PH_JH)); i += 2; continue; }
        if (b == 'r' && n == 'r') { ph.push_back(P(PH_RR)); i += 2; continue; }
        if (b == 'h') { ++i; continue; }
        if (isBaseVowel(b) && b != 'y') {
            if (cp == 0xE0 || cp == 0xE8 || cp == 0xE9 || cp == 0xEC || cp == 0xF2 || cp == 0xF3 || cp == 0xF9) explicitStress = sylCount;
            ++sylCount;
            const int vp = cp == 0xE8 ? PH_EH : cp == 0xF2 ? PH_AO : b == 'a' ? PH_AA : b == 'e' ? PH_E : b == 'i' ? PH_IY : b == 'o' ? PH_O : PH_UW;
            ph.push_back(P(vp));
        } else if (b == 'c') ph.push_back(P(soft(n) ? PH_CH : PH_K));
        else if (b == 'g') ph.push_back(P(soft(n) ? PH_JH : PH_G));
        else if (b == 'z') { ph.push_back(P(PH_T)); ph.push_back(P(PH_S)); }
        else if (b == 'r') ph.push_back(P(PH_DX));
        else { const int cid = consonantPh(b); if (cid >= 0) ph.push_back(P(cid)); }
        if (n == b && !isBaseVowel(b) && b != 'r' && !ph.empty()) { ph.back().flags |= PF_LONG; ++i; }
        ++i;
    }
    const int pick = explicitStress >= 0 ? explicitStress : std::max(0, sylCount - 2);
    applyStress(ph, pick);
    return ph;
}

std::vector<Ph> portugueseG2P(const std::string& w) {
    const auto cps = toCodepoints(w);
    std::vector<Ph> ph;
    std::string base;
    for (uint32_t cp : cps) { char b = stripCp(cp); if (b) base += b; }
    int explicitStress = -1, sylCount = 0;
    const size_t L = cps.size();
    auto B = [&](size_t idx) -> char { return idx < L ? stripCp(cps[idx]) : 0; };
    auto isPtStress = [](uint32_t cp) { return cp == 0xE1 || cp == 0xE2 || cp == 0xE0 || cp == 0xE9 || cp == 0xEA || cp == 0xED || cp == 0xF3 || cp == 0xF4 || cp == 0xFA; };
    for (size_t i = 0; i < L;) {
        const uint32_t cp = cps[i];
        const char b = B(i), n = B(i + 1), n2 = B(i + 2), prev = i > 0 ? B(i - 1) : 0;
        const bool end = i + 1 >= L, end2 = i + 2 >= L;
        if (cp == 0xE3 && n == 'o') { explicitStress = sylCount++; ph.push_back(P(PH_AW)); ph.push_back(P(PH_NG)); i += 2; continue; }
        if (cp == 0xF5 && n == 'e') { explicitStress = sylCount++; ph.push_back(P(PH_OY)); ph.push_back(P(PH_NG)); i += 2; continue; }
        if (cp == 0xE3 && n == 'e') { explicitStress = sylCount++; ph.push_back(P(PH_AY)); ph.push_back(P(PH_NG)); i += 2; continue; }
        if (b == 'n' && n == 'h') { ph.push_back(P(PH_N)); ph.push_back(P(PH_Y)); i += 2; continue; }
        if (b == 'l' && n == 'h') { ph.push_back(P(PH_L)); ph.push_back(P(PH_Y)); i += 2; continue; }
        if (b == 'c' && n == 'h') { ph.push_back(P(PH_SH)); i += 2; continue; }
        if (b == 'q' && n == 'u' && (n2 == 'e' || n2 == 'i')) { ph.push_back(P(PH_K)); i += 2; continue; }
        if (b == 'g' && n == 'u' && (n2 == 'e' || n2 == 'i')) { ph.push_back(P(PH_G)); i += 2; continue; }
        if (b == 'r' && n == 'r') { ph.push_back(P(PH_HH)); i += 2; continue; }
        if (cp == 0xE3) { explicitStress = sylCount++; ph.push_back(P(PH_AA)); ph.push_back(P(PH_NG)); ++i; continue; }
        if (cp == 0xF5) { explicitStress = sylCount++; ph.push_back(P(PH_O)); ph.push_back(P(PH_NG)); ++i; continue; }
        if (cp == 0xE7) { ph.push_back(P(PH_S)); ++i; continue; }
        if (b == 'h') { ++i; continue; }
        if (isBaseVowel(b) && b != 'y' && (n == 'm' || n == 'n') && (end2 || !isBaseVowel(n2))) {
            if (isPtStress(cp)) explicitStress = sylCount;
            ++sylCount;
            ph.push_back(P(b == 'a' ? PH_AA : b == 'e' ? PH_E : b == 'i' ? PH_IY : b == 'o' ? PH_O : PH_UW));
            ph.push_back(P(PH_NG));
            i += 2;
            continue;
        }
        if (isBaseVowel(b) && b != 'y') {
            if (isPtStress(cp)) explicitStress = sylCount;
            ++sylCount;
            if (end && !isPtStress(cp) && sylCount > 1 && b == 'e') ph.push_back(P(PH_IY));
            else if (end && !isPtStress(cp) && sylCount > 1 && b == 'o') ph.push_back(P(PH_UW));
            else ph.push_back(P(cp == 0xE9 ? PH_EH : cp == 0xF3 ? PH_AO : b == 'a' ? PH_AA : b == 'e' ? PH_E : b == 'i' ? PH_IY : b == 'o' ? PH_O : PH_UW));
        } else if (b == 'c') ph.push_back(P(n == 'e' || n == 'i' ? PH_S : PH_K));
        else if (b == 'g') ph.push_back(P(n == 'e' || n == 'i' ? PH_ZH : PH_G));
        else if (b == 'j') ph.push_back(P(PH_ZH));
        else if (b == 'x') ph.push_back(P(PH_SH));
        else if (b == 's') ph.push_back(P(isBaseVowel(prev) && isBaseVowel(n) ? PH_Z : PH_S));
        else if (b == 'r') ph.push_back(P(i == 0 ? PH_HH : PH_DX));
        else if (b == 'l') ph.push_back(P(!n || !isBaseVowel(n) ? PH_W : PH_L));
        else { const int cid = consonantPh(b); if (cid >= 0) ph.push_back(P(cid)); }
        ++i;
    }
    auto endsWith = [&](const char* suf) { const size_t sl = std::strlen(suf); return base.size() >= sl && base.compare(base.size() - sl, sl, suf) == 0; };
    const bool penult = endsWith("a") || endsWith("e") || endsWith("o") || endsWith("as") || endsWith("es") || endsWith("os") || endsWith("em") || endsWith("ens");
    const int pick = explicitStress >= 0 ? explicitStress : (sylCount >= 2 && penult ? sylCount - 2 : std::max(0, sylCount - 1));
    applyStress(ph, pick);
    return ph;
}

std::vector<Ph> ipaG2P(const std::string& w) {
    std::vector<uint32_t> cps;
    size_t idx = 0;
    while (idx < w.size()) {
        uint32_t cp = utf8At(w, idx);
        if (cp == '/' || cp == '[' || cp == ']' || cp == '.' || cp == 0x0361 || cp == 0x035C) continue;
        cps.push_back(cp);
    }
    std::vector<Ph> ph;
    int nextStress = 0;
    for (size_t i = 0; i < cps.size(); ++i) {
        const uint32_t cp = cps[i], nx = i + 1 < cps.size() ? cps[i + 1] : 0;
        if (cp == 0x02C8) { nextStress = 1; continue; } // ˈ
        if (cp == 0x02CC) { nextStress = 2; continue; } // ˌ
        if (cp == 0x02D0 || cp == ':') { if (!ph.empty()) ph.back().flags |= PF_LONG; continue; } // ː
        if (cp == ' ') continue;
        auto push = [&](int p) { ph.push_back(P(p, isV(p) ? nextStress : 0)); if (isV(p)) nextStress = 0; };
        if (cp == 't' && nx == 0x0283) { push(PH_CH); ++i; continue; } // tʃ
        if (cp == 'd' && nx == 0x0292) { push(PH_JH); ++i; continue; } // dʒ
        if (cp == 'a' && nx == 0x026A) { push(PH_AY); ++i; continue; } // aɪ
        if (cp == 'a' && nx == 0x028A) { push(PH_AW); ++i; continue; } // aʊ
        if (cp == 0x0254 && nx == 0x026A) { push(PH_OY); ++i; continue; } // ɔɪ
        if (cp == 'e' && nx == 0x026A) { push(PH_EY); ++i; continue; } // eɪ
        if (cp == 'o' && nx == 0x028A) { push(PH_OW); ++i; continue; } // oʊ
        switch (cp) {
        case 'i': case 'y': push(PH_IY); break; case 0x026A: push(PH_IH); break;
        case 'e': push(PH_E); break; case 0x025B: push(PH_EH); break;
        case 0x00E6: push(PH_AE); break; case 'a': case 0x0251: push(PH_AA); break;
        case 0x0250: case 0x028C: push(PH_AH); break; case 0x0252: case 0x0254: push(PH_AO); break;
        case 'o': push(PH_O); break; case 0x028A: push(PH_UH); break; case 'u': push(PH_UW); break;
        case 0x0259: push(PH_AX); break; case 0x025C: case 0x025D: case 0x025A: case 0x00F8: case 0x0153: push(PH_ER); break;
        case 'p': push(PH_P); break; case 'b': push(PH_B); break; case 't': push(PH_T); break;
        case 'd': push(PH_D); break; case 'k': push(PH_K); break; case 'g': case 0x0261: push(PH_G); break;
        case 0x0294: push(PH_Q); break; case 'f': push(PH_F); break; case 'v': push(PH_V); break;
        case 0x03B8: push(PH_TH); break; case 0x00F0: push(PH_DH); break;
        case 's': push(PH_S); break; case 'z': push(PH_Z); break;
        case 0x0283: push(PH_SH); break; case 0x0292: push(PH_ZH); break;
        case 'h': case 'x': case 0x00E7: case 0x03C7: case 0x0127: push(PH_HH); break;
        case 'm': push(PH_M); break; case 'n': push(PH_N); break; case 0x014B: push(PH_NG); break;
        case 0x0272: push(PH_N); push(PH_Y); break;
        case 'l': case 0x026B: push(PH_L); break; case 0x028E: push(PH_L); push(PH_Y); break;
        case 0x0279: case 'r': case 0x0281: push(PH_R); break; case 0x027E: push(PH_DX); break;
        case 'j': push(PH_Y); break; case 'w': push(PH_W); break;
        default: break;
        }
    }
    bool hasPrimary = false;
    for (const auto& x : ph) if (isV(x.ph) && x.stress == 1) { hasPrimary = true; break; }
    if (!hasPrimary) {
        for (auto& x : ph) if (isV(x.ph)) { x.stress = 1; break; }
    }
    return ph;
}

std::vector<std::string> splitUtf8Syllables(const std::string& w, int k) {
    const auto cps = toCodepoints(w);
    const bool hasNonAscii = [&] { for (uint32_t c : cps) if (c >= 0x80) return true; return false; }();
    (void)hasNonAscii;
    std::vector<std::pair<size_t, size_t>> vg;
    for (size_t i = 0; i < cps.size();) {
        if (!isBaseVowel(stripCp(cps[i]))) { ++i; continue; }
        size_t j = i + 1;
        while (j < cps.size() && isBaseVowel(stripCp(cps[j]))) ++j;
        vg.push_back({ i, j });
        i = j;
    }
    while (int(vg.size()) > k && vg.size() > 1) { vg[vg.size() - 2].second = vg.back().second; vg.pop_back(); }
    if (vg.size() <= 1) return { w };
    std::vector<size_t> cuts;
    for (size_t q = 0; q + 1 < vg.size(); ++q) {
        const size_t a = vg[q].second, b = vg[q + 1].first;
        cuts.push_back(b > a ? b - 1 : b);
    }
    std::vector<std::string> out;
    size_t s0 = 0;
    for (size_t c : cuts) {
        std::string part;
        for (size_t i = s0; i < c; ++i) appendUtf8(part, cps[i]);
        out.push_back(part);
        s0 = c;
    }
    std::string tail;
    for (size_t i = s0; i < cps.size(); ++i) appendUtf8(tail, cps[i]);
    out.push_back(tail);
    return out;
}
} // namespace

// ====================================================================== a word's pronunciation
namespace {
// Sounds that make the ending S rather than Z, and those that need a vowel before it.
bool hushed(int p) { return p == PH_P || p == PH_T || p == PH_K || p == PH_F || p == PH_TH; }
bool hissing(int p) { return p == PH_S || p == PH_Z || p == PH_SH || p == PH_ZH || p == PH_CH || p == PH_JH; }

// "fog's" from "fog": the ending its last sound asks for. (The dictionary has only the common ones.)
void addPossessive(std::vector<Ph>& ph) {
    if (ph.empty()) return;
    const int last = ph.back().ph;
    if (hissing(last)) ph.push_back(P(PH_AX));
    ph.push_back(P(hushed(last) ? PH_S : PH_Z));
}
bool endsWith(const std::string& w, const char* end) {
    const size_t n = std::strlen(end);
    return w.size() > n && w.compare(w.size() - n, n, end) == 0;
}
} // namespace

static Pron pronounceEn(const std::string& w);
Pron pronounce(const std::string& word, int lang, const Exceptions* ex) {
    Pron p;
    const std::string w = cleanWord(word);
    if (w.empty()) return p;
    if (ex != nullptr) {
        auto it = ex->find(w);
        bool ok = false;
        if (it != ex->end()) { p.ph = parseArpabet(it->second, &ok); if (ok) { p.src = 'S'; return p; } }
        if (lang == LANG_EN && endsWith(w, "'s")) { // (a name the song spells out, and what is its)
            it = ex->find(w.substr(0, w.size() - 2));
            if (it != ex->end()) { p.ph = parseArpabet(it->second, &ok); if (ok) { addPossessive(p.ph); p.src = 'S'; return p; } }
        }
    }
    if (lang == LANG_JA) {
        for (const Mora& m : moras(toRomaji(w))) for (const Ph& x : m.ph) p.ph.push_back(x);
        p.src = 'J';
        return p;
    }
    if (lang == LANG_LA) { p.ph = latin(w); p.src = 'L'; return p; }
    if (lang == LANG_ES) { p.ph = spanishG2P(w); p.src = 'E'; return p; }
    if (lang == LANG_KO) { p.ph = koreanG2P(w); p.src = 'K'; return p; }
    if (lang == LANG_FR) { p.ph = frenchG2P(w); p.src = 'F'; return p; }
    if (lang == LANG_DE) { p.ph = germanG2P(w); p.src = 'G'; return p; }
    if (lang == LANG_IT) { p.ph = italianG2P(w); p.src = 'I'; return p; }
    if (lang == LANG_PT) { p.ph = portugueseG2P(w); p.src = 'P'; return p; }
    if (lang == LANG_IPA) { p.ph = ipaG2P(w); p.src = 'A'; return p; }
    // the dictionary and the rules, remembered by word: a song is read again whenever it changes (in the browser on
    // the audio thread), and looking every sung word up again was most of the read (a band song: 30 ms, heard)
    static std::mutex mu;
    static std::unordered_map<std::string, Pron> known;
    {
        std::lock_guard<std::mutex> lk(mu);
        auto it = known.find(w);
        if (it != known.end()) return it->second;
    }
    p = pronounceEn(w);
    std::lock_guard<std::mutex> lk(mu);
    if (known.size() > 20000) known.clear(); // (a bound: past it, start again)
    known.emplace(w, p);
    return p;
}

#if defined(S88_HAS_ESPEAK_NG) && !defined(__EMSCRIPTEN__)
namespace {
std::vector<Ph> espeakFallback(const std::string& w) {
    static std::mutex esMu;
    std::lock_guard<std::mutex> lk(esMu);
    static bool ready = false;
    static bool failed = false;
    if (failed) return {};
    if (!ready) {
        if (espeak_Initialize(AUDIO_OUTPUT_SYNCHRONOUS, 0, nullptr, espeakINITIALIZE_DONT_EXIT) < 0) {
            failed = true;
            return {};
        }
        espeak_SetVoiceByName("en-us");
        ready = true;
    }
    const void* ptr = w.c_str();
    const char* raw = espeak_TextToPhonemes(&ptr, espeakCHARS_UTF8, 0);
    if (raw == nullptr || raw[0] == '\0') return {};
    // Convert ASCII eSpeak phoneme tokens into Stellate ARPAbet only when unambiguous;
    // otherwise return empty so callers transparently fall back to built-in NRL rules.
    std::vector<Ph> out;
    const std::string s(raw);
    for (size_t i = 0; i < s.size();) {
        const char c = s[i];
        if (c == ' ' || c == '\t' || c == '\'' || c == ',' || c == '-' || c == '_') { ++i; continue; }
        int ph = -1, stress = (i > 0 && s[i - 1] == '\'') ? 1 : 0;
        if (c == 'i' && i + 1 < s.size() && s[i + 1] == ':') { ph = PH_IY; i += 2; }
        else if (c == 'u' && i + 1 < s.size() && s[i + 1] == ':') { ph = PH_UW; i += 2; }
        else if (c == 'A' && i + 1 < s.size() && s[i + 1] == ':') { ph = PH_AA; i += 2; }
        else if (c == 'O' && i + 1 < s.size() && s[i + 1] == ':') { ph = PH_AO; i += 2; }
        else if (c == '3' && i + 1 < s.size() && s[i + 1] == ':') { ph = PH_ER; i += 2; }
        else if (c == 't' && i + 1 < s.size() && s[i + 1] == 'S') { ph = PH_CH; i += 2; }
        else if (c == 'd' && i + 1 < s.size() && s[i + 1] == 'Z') { ph = PH_JH; i += 2; }
        else {
            ++i;
            switch (c) {
            case 'p': ph = PH_P; break; case 'b': ph = PH_B; break; case 't': ph = PH_T; break;
            case 'd': ph = PH_D; break; case 'k': ph = PH_K; break; case 'g': ph = PH_G; break;
            case 'f': ph = PH_F; break; case 'v': ph = PH_V; break; case 'T': ph = PH_TH; break;
            case 'D': ph = PH_DH; break; case 's': ph = PH_S; break; case 'z': ph = PH_Z; break;
            case 'S': ph = PH_SH; break; case 'Z': ph = PH_ZH; break; case 'h': ph = PH_HH; break;
            case 'm': ph = PH_M; break; case 'n': ph = PH_N; break; case 'N': ph = PH_NG; break;
            case 'l': ph = PH_L; break; case 'r': ph = PH_R; break; case 'w': ph = PH_W; break;
            case 'j': ph = PH_Y; break; case 'I': ph = PH_IH; break; case 'E': ph = PH_EH; break;
            case 'a': ph = PH_AE; break; case 'V': ph = PH_AH; break; case 'U': ph = PH_UH; break;
            case '@': ph = PH_AX; stress = 0; break;
            default: return {};
            }
        }
        if (ph >= 0) out.push_back(P(ph, isV(ph) ? stress : 0));
    }
    return out;
}
} // namespace
#endif

namespace {
// Words the dictionary gives first in the sense that songs seldom mean, or as a surname (Lovin), or in one accent
// only ("cause" with the vowel of "father"). A song's own pronunciation still comes before these.
const std::unordered_map<std::string, std::string>& inSongs() {
    static const std::unordered_map<std::string, std::string> m = {
        { "wind", "W IH1 N D" },       { "live", "L IH1 V" },          { "lead", "L IY1 D" },
        { "tears", "T IH1 R Z" },       { "wound", "W UW1 N D" },
        { "sow", "S OW1" },            { "bow", "B OW1" },             { "use", "Y UW1 Z" },
        { "record", "R EH1 K ER0 D" }, { "content", "K AH0 N T EH1 N T" },
        { "perfect", "P ER1 F IH0 K T" },
        { "cause", "K AO1 Z" },        { "because", "B IH0 K AO1 Z" }, { "cuz", "K AH1 Z" },
        { "blessed", "B L EH1 S IH0 D" },
        { "o'er", "AO1 R" },           { "e'er", "EH1 R" },            { "ne'er", "N EH1 R" },
    };
    return m;
}

// "lovin'": the word with its g, said without it.
std::vector<Ph> droppedG(const std::string& w) {
    const auto d = cmuLookup(w + "g");
    if (d.empty() || d[0].back() != "NG") return {};
    std::string s;
    for (size_t i = 0; i + 1 < d[0].size(); ++i) s += d[0][i] + ' ';
    return parseArpabet(s + "N");
}
// Surnames, or missing, in the dictionary, which has the others with their apostrophe (comin', makin').
bool dropsG(const std::string& w) { return w == "lovin" || w == "leavin" || w == "cryin"; }
} // namespace

// a cleaned English word: as songs mean it, from the dictionary, optional native eSpeak NG, or else the rules
static Pron plainEn(const std::string& w) {
    Pron p;
    p.src = 'D';
    if (const auto it = inSongs().find(w); it != inSongs().end()) { p.ph = parseArpabet(it->second); return p; }
    if (dropsG(w)) { p.ph = droppedG(w); if (!p.ph.empty()) return p; }
    auto d = endsWith(w, "in") ? cmuLookup(w + '\'') : std::vector<std::vector<std::string>>{};
    if (d.empty()) d = cmuLookup(w);
    if (!d.empty()) {
        std::string s;
        for (const auto& x : d[0]) { s += x; s += ' '; }
        p.ph = parseArpabet(s);
        return p;
    }
    if (w.size() > 4 && endsWith(w, "in")) { p.ph = droppedG(w); if (!p.ph.empty()) return p; }
#if defined(S88_HAS_ESPEAK_NG) && !defined(__EMSCRIPTEN__)
    if (auto es = espeakFallback(w); !es.empty()) {
        p.ph = std::move(es);
        p.src = 'E';
        return p;
    }
#endif
    p.ph = nrlRules(w);
    p.src = 'R';
    return p;
}

// The same, and "fog's" from "fog" where the dictionary has no such word. Once only: what is left of "fog's's" is
// read by the rules.
static Pron pronounceEn(const std::string& w) {
    if (!endsWith(w, "'s") || !cmuLookup(w).empty()) return plainEn(w);
    Pron p = plainEn(w.substr(0, w.size() - 2));
    addPossessive(p.ph);
    return p;
}

// ====================================================================== typed text to syllables (letters split)
namespace {
bool vEn(const std::string& w, size_t i) {
    const char c = w[i];
    if (c == 'a' || c == 'e' || c == 'i' || c == 'o' || c == 'u') return true;
    return c == 'y' && i > 0; // a y after the start is a vowel
}
bool onsetLetters(const std::string& x) {
    static const std::set<std::string> ok = { "bl", "br", "cl", "cr", "dr", "fl", "fr", "gl", "gr", "pl", "pr", "tr", "ch", "sh", "th", "ph", "wh",
                                              "tw", "qu", "str", "spr", "scr", "spl", "thr", "shr", "chr" }; // (s before a stop splits: lis-ten, mis-ter)
    return x.size() == 1 || ok.count(x) != 0;
}
// a word's letters cut into k pieces at its vowel groups
std::vector<std::string> hyphenate(const std::string& w, int k, int lang) {
    std::vector<std::pair<int, int>> g; // vowel groups [a, b)
    const int L = int(w.size());
    for (int i = 0; i < L;) {
        if (!vEn(w, size_t(i)) || (w[size_t(i)] == 'u' && i > 0 && w[size_t(i - 1)] == 'q')) { ++i; continue; }
        int j = i + 1;
        while (j < L && vEn(w, size_t(j))) ++j;
        g.push_back({ i, j });
        i = j;
    }
    if (lang == LANG_EN && g.size() > 1) { // a silent final e (but "-le" after a consonant is a syllable)
        const auto& last = g.back();
        const bool finalE = last.first == L - 1 && w[size_t(L - 1)] == 'e';
        const bool finalEs = last.first == L - 2 && last.second == L - 1 && w[size_t(L - 2)] == 'e' && (w[size_t(L - 1)] == 's' || w[size_t(L - 1)] == 'd');
        const bool le = finalE && L >= 3 && w[size_t(L - 2)] == 'l' && !vEn(w, size_t(L - 3));
        if ((finalE && !le) || finalEs) g.pop_back();
    }
    // a vowel group split where the word needs more syllables (gloria: o, i, a), not at a digraph
    static const std::set<std::string> di = { "ai", "ay", "ea", "ee", "ei", "ey", "oa", "oe", "oi", "oo", "ou", "ow", "oy", "au", "aw", "ue", "ui", "ae", "ie" };
    for (size_t q = 0; q < g.size() && int(g.size()) < k; ++q) {
        auto& x = g[q];
        for (int a = x.first; a + 1 < x.second && int(g.size()) < k; ++a) {
            const std::string pr = w.substr(size_t(a), 2);
            if (lang == LANG_EN && di.count(pr)) continue;
            if (lang == LANG_LA && (pr == "ae" || pr == "oe" || pr == "au")) continue;
            const std::pair<int, int> rest { a + 1, x.second };
            x.second = a + 1;
            g.insert(g.begin() + long(q) + 1, rest);
            break;
        }
    }
    while (int(g.size()) > k && g.size() > 1) { g[g.size() - 2].second = g.back().second; g.pop_back(); }
    if (g.size() <= 1) return { w };
    std::vector<int> cuts;
    for (size_t q = 0; q + 1 < g.size(); ++q) {
        const int a = g[q].second, b = g[q + 1].first; // the consonants between
        int cut = b;
        if (b - a == 1) cut = a;
        else if (b - a >= 2) {
            cut = b - 1;
            for (int c = a; c < b; ++c) if (onsetLetters(w.substr(size_t(c), size_t(b - c)))) { cut = c; break; }
            if (lang == LANG_EN && cut == a && b - a >= 2 && w[size_t(a)] == w[size_t(a + 1)]) cut = a + 1; // hap-py
            if (cut < b && (w.compare(size_t(cut), 2, "ck") == 0 || w.compare(size_t(cut), 2, "ng") == 0) && cut + 1 < b) cut += 1; // (sing-er, pick-le)
            if (cut == a && b - a >= 2 && !onsetLetters(w.substr(size_t(a), size_t(b - a)))) cut = a + 1;
        }
        if (lang == LANG_EN && q + 2 == g.size() && g.back().first == L - 1 && w[size_t(L - 1)] == 'e' && L >= 3 && w[size_t(L - 2)] == 'l' && b - a >= 2) cut = L - 3; // lit-tle, ta-ble
        cuts.push_back(cut);
    }
    std::vector<std::string> out;
    int s0 = 0;
    for (int c : cuts) { out.push_back(w.substr(size_t(s0), size_t(c - s0))); s0 = c; }
    out.push_back(w.substr(size_t(s0)));
    return out;
}
std::string stripPunct(const std::string& t) {
    size_t a = 0, b = t.size();
    auto p = [](char c) { return c == ',' || c == '.' || c == ';' || c == ':' || c == '!' || c == '?' || c == '"' || c == '(' || c == ')'; };
    while (a < b && p(t[a])) ++a;
    while (b > a && p(t[b - 1])) --b;
    return t.substr(a, b - a);
}
} // namespace

std::vector<TypedSyl> splitLyric(const std::string& text, int lang, const Exceptions* ex) {
    std::vector<TypedSyl> out;
    // /phonemes/ first: one syllable each, spaces and all
    std::vector<std::string> toks;
    for (size_t i = 0; i < text.size();) {
        if (std::isspace((unsigned char)text[i])) { ++i; continue; }
        if (text[i] == '/') {
            const size_t j = text.find('/', i + 1);
            const size_t e = j == std::string::npos ? text.size() : j + 1;
            toks.push_back(text.substr(i, e - i));
            i = e;
            continue;
        }
        size_t j = i;
        while (j < text.size() && !std::isspace((unsigned char)text[j]) && text[j] != '/') ++j;
        toks.push_back(text.substr(i, j - i));
        i = j;
    }
    for (const std::string& raw : toks) {
        if (raw.front() == '/') {
            TypedSyl s;
            if (lang == LANG_IPA) {
                const auto ph = ipaG2P(raw);
                if (ph.empty()) continue;
                s.ph = arpabet(ph);
                s.w = "/" + s.ph + "/";
                s.src = 'A';
                out.push_back(s);
                continue;
            }
            bool ok = false;
            const auto ph = parseArpabet(raw, &ok);
            if (!ok) continue;
            s.ph = arpabet(ph);
            s.w = "/" + s.ph + "/";
            s.src = 'N';
            out.push_back(s);
            continue;
        }
        const std::string t = stripPunct(raw);
        if (t.empty()) continue;
        if (t == "-" || t == "_") { TypedSyl s; s.w = t; out.push_back(s); continue; }
        if (lang == LANG_IPA) {
            const auto ph = ipaG2P(t);
            if (ph.empty()) continue;
            TypedSyl s;
            s.w = t;
            s.ph = arpabet(ph);
            s.src = 'A';
            s.word = t;
            out.push_back(s);
            continue;
        }
        // a hyphenated word: its parts as typed ("hal-le-lu-jah"), each part a note
        std::vector<std::string> parts;
        bool cont = false;
        {
            size_t i = 0;
            while (i <= t.size()) {
                const size_t j = t.find('-', i);
                const std::string part = t.substr(i, j == std::string::npos ? std::string::npos : j - i);
                if (!part.empty()) parts.push_back(part);
                if (j == std::string::npos) break;
                i = j + 1;
            }
            cont = t.back() == '-';
        }
        if (parts.empty()) continue;
        std::string whole;
        for (const auto& p : parts) whole += p;
        const std::string w = cleanWord(whole);
        if (w.empty()) continue;
        const Pron pr = pronounce(w, lang, ex);
        std::vector<std::string> sy;
        if (lang == LANG_JA) {
            const auto ms = moras(toRomaji(w));
            if (parts.size() == 1) for (const auto& m : ms) sy.push_back(m.text);
            else for (const auto& p : parts) sy.push_back(toRomaji(cleanWord(p)));
        } else if (lang == LANG_KO && parts.size() == 1) {
            for (uint32_t cp : toCodepoints(w)) {
                if (cp >= 0xAC00 && cp <= 0xD7A3) { std::string one; appendUtf8(one, cp); sy.push_back(one); }
            }
            if (sy.empty()) sy.push_back(w);
        } else if (parts.size() > 1) {
            for (const auto& p : parts) sy.push_back(cleanWord(p));
        } else if (lang == LANG_EN || lang == LANG_LA) {
            sy = hyphenate(w, std::max(1, int(syllabify(pr.ph, lang).size())), lang);
        } else {
            sy = splitUtf8Syllables(w, std::max(1, int(syllabify(pr.ph, lang).size())));
        }
        for (size_t k = 0; k < sy.size(); ++k) {
            TypedSyl s;
            const bool last = k + 1 == sy.size();
            s.w = sy[k] == "-" ? "-" : sy[k] + (last && !cont ? "" : "-");
            s.src = pr.src;
            s.unknown = pr.src == 'R';
            s.word = w;
            out.push_back(s);
        }
    }
    return out;
}

// ====================================================================== a line of notes to what each sings
std::vector<SungOut> singLine(const std::vector<SungIn>& notes, int lang, const Exceptions* ex) {
    const int N = int(notes.size());
    std::vector<SungOut> out(static_cast<size_t>(N));
    // the notes' parts: sung (a syllable or a word), melisma, breath
    std::vector<int> kind(size_t(N), 1);
    for (int i = 0; i < N; ++i) {
        const auto& w = notes[size_t(i)].w;
        if (!notes[size_t(i)].ph.empty()) kind[size_t(i)] = 0;
        else if (w == "_") kind[size_t(i)] = 2;
        else if (w.empty() || w == "-") kind[size_t(i)] = 1;
        else kind[size_t(i)] = cleanWord(w).empty() ? 1 : 0;
    }
    // words: runs of sung notes joined by a trailing hyphen (melismas between are passed over; a breath ends one)
    std::vector<std::vector<int>> words;
    std::vector<int> cur;
    for (int i = 0; i < N; ++i) {
        if (kind[size_t(i)] == 2) { if (!cur.empty()) { words.push_back(cur); cur.clear(); } continue; }
        if (kind[size_t(i)] == 1) continue;
        cur.push_back(i);
        const auto& w = notes[size_t(i)].w;
        const bool cont = w.size() > 1 && w.back() == '-' && notes[size_t(i)].ph.empty();
        if (!cont) { words.push_back(cur); cur.clear(); }
    }
    if (!cur.empty()) words.push_back(cur);
    // each word: its pronunciation, its syllables spread over its notes
    std::vector<std::vector<Ph>> phOf(static_cast<size_t>(N));
    std::vector<std::vector<std::pair<int, int>>> sylOf(static_cast<size_t>(N)); // per note, its syllables (ranges into phOf)
    for (const auto& wd : words) {
        std::string text;
        for (int i : wd) { std::string p = notes[size_t(i)].w; if (!p.empty() && p.back() == '-') p.pop_back(); text += p; }
        const std::string word = cleanWord(text);
        Pron pr = pronounce(word, lang, ex);
        std::vector<std::pair<int, int>> syl;
        if (lang == LANG_JA) { // a mora a syllable
            int at = 0;
            for (const Mora& m : moras(toRomaji(word))) { syl.push_back({ at, at + int(m.ph.size()) }); at += int(m.ph.size()); }
        } else if (lang == LANG_KO) { // each Hangul syllable block is one sung syllable
            int at = 0;
            for (uint32_t cp : toCodepoints(word)) {
                std::vector<Ph> one;
                if (decomposeHangulCp(cp, one)) { syl.push_back({ at, at + int(one.size()) }); at += int(one.size()); }
            }
            if (syl.empty()) syl = syllabify(pr.ph, lang);
        } else syl = syllabify(pr.ph, lang);
        const int n = int(wd.size()), m = int(syl.size());
        for (int k = 0; k < n; ++k) {
            const int i = wd[size_t(k)];
            SungOut& o = out[size_t(i)];
            o.word = word;
            o.wordPh = arpabet(pr.ph);
            o.src = pr.src;
            o.unknown = pr.src == 'R';
            if (!notes[size_t(i)].ph.empty()) { // the note's own phonemes
                bool ok = false;
                phOf[size_t(i)] = parseArpabet(notes[size_t(i)].ph, &ok);
                const auto s2 = syllabify(phOf[size_t(i)], lang);
                sylOf[size_t(i)] = s2;
                o.src = 'N';
                o.unknown = false;
                continue;
            }
            int a = k, b = k + 1;
            if (k == n - 1) b = m;    // the last note takes what is left
            if (a >= m) { kind[size_t(i)] = 1; o.kind = 1; continue; } // more notes than syllables: a melisma
            phOf[size_t(i)] = pr.ph;
            for (int q = a; q < b && q < m; ++q) sylOf[size_t(i)].push_back(syl[size_t(q)]);
        }
    }
    // the events
    SungEvent lastV;
    bool haveV = false;
    for (int i = 0; i < N; ++i) {
        SungOut& o = out[size_t(i)];
        o.kind = kind[size_t(i)];
        auto push = [&](const Ph& p, uint16_t fl) {
            SungEvent e;
            e.ph = p.ph; e.stress = p.stress; e.flags = uint16_t(fl | (p.flags & PF_LONG)); e.note = i;
            e.dur = phoneMs(p.ph, p.stress) * (p.flags & PF_LONG ? 1.6f : 1.f);
            o.ev.push_back(e);
        };
        if (o.kind == 2) { o.src = '_'; o.unknown = false; o.word.clear(); SungEvent e; e.flags = PF_BREATH; e.note = i; e.dur = 120; o.ev.push_back(e); haveV = false; continue; }
        if (o.kind == 1 || sylOf[size_t(i)].empty()) {
            o.kind = 1; o.src = '-'; o.unknown = false; o.word.clear();
            SungEvent e = haveV ? lastV : SungEvent {};
            if (!haveV) { e.ph = PH_AA; e.stress = 1; e.flags = 0; }
            e.flags = uint16_t(PF_NUCLEUS | PF_SUSTAIN | (haveV ? PF_MELISMA : 0));
            e.note = i;
            e.dur = phoneMs(e.ph, e.stress);
            o.ev.push_back(e);
            lastV = e; haveV = true;
            continue;
        }
        const auto& ph = phOf[size_t(i)];
        const auto& sy = sylOf[size_t(i)];
        int lastVowel = -1;
        for (const auto& s : sy) for (int q = s.first; q < s.second; ++q) if (isV(ph[size_t(q)].ph)) lastVowel = q;
        // the word's first and last phones
        const bool wordStart = sy.front().first == 0;
        for (size_t si = 0; si < sy.size(); ++si) {
            const auto& s = sy[si];
            int vq = -1;
            for (int q = s.first; q < s.second; ++q) if (isV(ph[size_t(q)].ph)) { vq = q; break; }
            int stress = 0;
            if (vq >= 0) stress = ph[size_t(vq)].stress;
            for (int q = s.first; q < s.second; ++q) {
                Ph p = ph[size_t(q)];
                if (!isV(p.ph)) p.stress = uint8_t(stress);
                uint16_t fl = 0;
                if (q == s.first) fl |= PF_SYLLABLE;
                if (q == 0 && wordStart) fl |= PF_WORD;
                if (q == int(ph.size()) - 1) fl |= PF_WORD_END;
                if (isV(p.ph)) fl |= PF_NUCLEUS;
                else if (vq < 0 || q < vq) fl |= PF_ONSET;
                else fl |= PF_CODA;
                if (q == lastVowel) fl |= PF_SUSTAIN;
                push(p, fl);
            }
        }
        if (lastVowel >= 0) { lastV = SungEvent {}; lastV.ph = ph[size_t(lastVowel)].ph; lastV.stress = ph[size_t(lastVowel)].stress; lastV.flags = 0; haveV = true; }
    }
    // a melisma after a sung note takes its closing consonants: they close the last note of the vowel
    for (int i = 0; i < N; ++i) {
        if (out[size_t(i)].kind != 0) continue;
        int j = i + 1;
        while (j < N && out[size_t(j)].kind == 1 && (out[size_t(j)].ev.front().flags & PF_MELISMA)) ++j;
        if (j == i + 1) continue;
        auto& ev = out[size_t(i)].ev;
        size_t c = ev.size();
        while (c > 0 && (ev[c - 1].flags & PF_CODA)) --c;
        for (size_t k = c; k < ev.size(); ++k) { SungEvent e = ev[k]; e.note = j - 1; out[size_t(j - 1)].ev.push_back(e); }
        ev.resize(c);
    }
    for (int i = 0; i < N; ++i) out[size_t(i)].phrase = out[size_t(i)].kind != 2 && (i == 0 || out[size_t(i - 1)].kind == 2);
    // untimed starts: the onset before the beat, the vowel on it, the rest after
    for (SungOut& o : out) {
        float pre = 0;
        size_t k = 0;
        while (k < o.ev.size() && (o.ev[k].flags & PF_ONSET)) { pre += o.ev[k].dur; ++k; }
        o.onsetMs = pre;
        float t = -pre;
        for (auto& e : o.ev) { e.start = t; t += e.dur; }
    }
    return out;
}

std::vector<SungEvent> timeStream(const std::vector<std::vector<SungEvent>>& perNote, const std::vector<NoteTime>& notes, float rate) {
    std::vector<SungEvent> out;
    const float k = 100.f / std::max(10.f, rate);
    for (size_t i = 0; i < perNote.size() && i < notes.size(); ++i) {
        const auto& ev = perNote[i];
        const NoteTime& nt = notes[i];
        float onset = 0, coda = 0;
        size_t a = 0;
        while (a < ev.size() && (ev[a].flags & PF_ONSET)) { onset += ev[a].dur * k; ++a; }
        const float lead = nt.lead >= 0 ? nt.lead : std::min(onset, 150.f);
        const float stretch = onset > 0 ? lead / onset : 1;
        int sus = -1;
        for (size_t q = 0; q < ev.size(); ++q) if (ev[q].flags & PF_SUSTAIN) sus = int(q);
        for (size_t q = size_t(sus + 1); sus >= 0 && q < ev.size(); ++q) coda += ev[q].dur * k;
        double t = nt.start - lead;
        for (size_t q = 0; q < ev.size(); ++q) {
            SungEvent e = ev[q];
            float d = e.dur * k;
            if (q < a) d *= stretch;
            if (int(q) == sus) { // the held vowel: to the note's end, less its closing consonants
                double before = 0;
                for (size_t r = a; r < q; ++r) before += ev[r].dur * k;
                d = float(std::max(20.0, nt.len - before - coda));
            }
            e.start = float(t);
            e.dur = d;
            e.note = int32_t(i);
            out.push_back(e);
            t += d;
        }
    }
    return out;
}

} // namespace s88

namespace s88 {
// a note's events as the stream VOICE reads (PhonemeStream.h): the held sound PE_NUCLEUS, a melisma PE_MELISMA, the
// first after a breath (or the line's first) PE_PHRASE; times as WORDS has them (VOICE may move them)
NotePhonemes toStream(const std::vector<SungEvent>& ev, const std::string& word, bool phrase) {
    NotePhonemes n;
    std::snprintf(n.word, sizeof n.word, "%s", word.c_str());
    for (const SungEvent& e : ev) {
        if (n.n >= maxNotePhonemes) break;
        PhonemeEvent p;
        p.ph = e.ph;
        p.stress = e.stress;
        uint8_t f = 0;
        if (e.flags & PF_SYLLABLE) f |= PE_SYLLABLE;
        if (e.flags & PF_WORD) f |= PE_WORD;
        if (e.flags & PF_WORD_END) f |= PE_WORD_END;
        if (e.flags & PF_SUSTAIN) f |= PE_NUCLEUS;
        if (e.flags & PF_MELISMA) f |= PE_MELISMA;
        if (phrase && n.n == 0) f |= PE_PHRASE;
        p.flags = f;
        p.start = e.start;
        p.dur = e.dur;
        n.ev[n.n++] = p;
    }
    return n;
}
} // namespace s88
