// The words side of the singer (docs/STELLATE88.md 21.x "Words"; src/stellate88/Words.h): the CMU dictionary embedded
// (lookups, words with several pronunciations: the first unless the song says), the NRL rules for the words it does
// not know, syllables by the maximal onset, a syllable a note with melismas and breaths, church Latin and Japanese,
// the phoneme stream and its timing, and the engine singing the syllables on the notes: an older song's lyric put onto
// its notes, chords on one syllable, a SUB whose variants sing three lines on three loops, a choir part that sings
// another track's words by time, an ARP that carries the syllable of the chord it plays.
#include "../src/stellate88/Studio.h"
#include "../src/stellate88/Words.h"
#include <algorithm>
#include <cmath>
#include <cctype>
#include <cstring>
#include <cstdio>
#include <string>
#include <vector>

using namespace s88;

namespace {
int failures = 0;
void check(bool ok, const std::string& what) {
    std::printf("%s %s\n", ok ? "ok  " : "FAIL", what.c_str());
    if (!ok) ++failures;
}
Json parsedArgs(const char* s) { return Json::parse(s); }
std::string join(const std::vector<std::string>& v, const char* sep = " ") { std::string s; for (const auto& x : v) s += (s.empty() ? "" : sep) + x; return s; }
std::string phones(const std::string& word, int lang = LANG_EN, const Exceptions* ex = nullptr) { return arpabet(pronounce(word, lang, ex).ph); }
// the syllables a text falls into (the LYRIC pop-up)
std::string syllables(const std::string& text, int lang = LANG_EN) { std::vector<std::string> v; for (const auto& s : splitLyric(text, lang)) v.push_back(s.w); return join(v); }
// what a line of syllables sings, a note each: its phonemes ("|" between notes; ~ a melisma; _ a breath)
std::string sung(const std::string& text, int lang = LANG_EN) {
    std::vector<SungIn> in;
    for (const auto& s : splitLyric(text, lang)) in.push_back({ s.w, s.ph });
    std::vector<std::string> notes;
    for (const auto& o : singLine(in, lang)) {
        std::string n;
        for (const auto& e : o.ev) {
            if (!n.empty()) n += ' ';
            n += e.ph == PH_NONE ? "_" : phoneName(e.ph);
            if (phoneVowel(e.ph) && e.ph != PH_AX) n += char('0' + e.stress);
            if (e.flags & PF_MELISMA) n += '~';
        }
        notes.push_back(n);
    }
    return join(notes, " | ");
}
std::string syllablesOf(const std::string& word, int lang = LANG_EN) {
    const Pron p = pronounce(word, lang);
    std::vector<std::string> out;
    for (const auto& s : syllabify(p.ph, lang)) out.push_back(arpabet(std::vector<Ph>(p.ph.begin() + s.first, p.ph.begin() + s.second)));
    return join(out, " . ");
}
void expect(const std::string& got, const std::string& want, const std::string& what) {
    check(got == want, what + ": " + got + (got == want ? "" : "   (wanted " + want + ")"));
}

// ---------------------------------------------------------------------- the engine, singing
constexpr double SR = 48000;
constexpr int BLOCK = 256;
const std::string VOICE = "{\"name\":\"V\",\"algo\":11,\"filter\":0,\"level\":90,\"glide\":0,\"speech\":{\"rate\":100},\"ops\":[{\"type\":\"VOICE\",\"level\":100,\"choir\":1,\"env\":{\"a\":5,\"d\":100,\"s\":100,\"r\":60}}]}";
std::string note(int s, int n, int l, const std::string& w = "", const std::string& extra = "") {
    std::string j = "{\"s\":" + std::to_string(s) + ",\"n\":" + std::to_string(n) + ",\"l\":" + std::to_string(l);
    if (!w.empty()) j += ",\"w\":\"" + w + "\"";
    return j + extra + "}";
}
std::string track(const std::string& patterns, const std::string& extra = "", int mode = 1) {
    return "{\"name\":\"T\",\"mode\":" + std::to_string(mode) + ",\"level\":90,\"follow\":\"OFF\",\"patch\":" + VOICE + ",\"patterns\":[" + patterns + "]" + extra + "}";
}
std::string song(const std::string& tracks, int nt = 1, const std::string& extra = "") {
    std::string pats = "[";
    for (int t = 0; t < nt; ++t) pats += (t ? ",0" : "0");
    return "{\"v\":3,\"name\":\"W\",\"bpm\":120,\"key\":0,\"scale\":\"MAJOR\",\"tracks\":[" + tracks + "],\"scenes\":[{\"id\":\"s1\",\"pats\":" + pats +
           "]}],\"sections\":[{\"scene\":\"s1\",\"bars\":64}],\"fx\":[{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}]" + extra + "}";
}
// the syllables track t starts, in order, over some bars of the pattern looping
std::vector<std::string> sing(const std::string& songJson, int t, double seconds) {
    Studio studio;
    studio.prepare(SR, BLOCK);
    studio.setSong(songJson);
    Engine& e = studio.engine();
    std::vector<float> L(BLOCK), R(BLOCK);
    e.process(L.data(), R.data(), nullptr, BLOCK);
    studio.command({ Command::Play });
    std::vector<std::string> out;
    uint32_t n = 0;
    for (int b = 0; b < int(seconds * SR / BLOCK); ++b) {
        e.process(L.data(), R.data(), nullptr, BLOCK);
        studio.idle();
        const Status st = e.status();
        if (st.speechNt[t] != n) out.push_back(st.speechWordT[t]);
        n = st.speechNt[t];
    }
    return out;
}
} // namespace

int main() {
    // ================================================================== the dictionary
    std::printf("the CMU dictionary: %d pronunciations in %zu bytes\n", cmuEntries(), cmuBytes());
    check(cmuEntries() > 130000, "the whole dictionary is embedded (over 130,000 pronunciations)");
    check(cmuBytes() < 450000, "it packs into under 450 KB (only where the rules get a word wrong)");
    // every word of the dictionary (tools/cmudict/cmudict.dict, the file packed) reads back exactly: every pronunciation,
    // in its order. The pronunciations are kept as edits to what the letter-to-sound rules say, so a change to the rules
    // without packing again fails here (tools/make_cmudict.js says how to pack)
    {
        std::FILE* f = std::fopen(S88_CMUDICT_SOURCE, "r");
        check(f != nullptr, std::string("the dictionary's source is there: ") + S88_CMUDICT_SOURCE);
        if (f != nullptr) {
            std::vector<std::pair<std::string, std::vector<std::string>>> src; // a word, its pronunciations in order
            char buf[512];
            while (std::fgets(buf, sizeof buf, f) != nullptr) {
                std::string line(buf);
                const size_t hash = line.find('#');
                if (hash != std::string::npos) line.resize(hash);
                while (!line.empty() && std::isspace((unsigned char)line.back())) line.pop_back();
                const size_t sp = line.find(' ');
                if (sp == std::string::npos) continue;
                std::string w = line.substr(0, sp), ph = line.substr(sp + 1);
                const size_t par = w.find('(');
                if (par != std::string::npos) w.resize(par);
                if (src.empty() || src.back().first != w) src.push_back({ w, {} });
                src.back().second.push_back(ph);
            }
            std::fclose(f);
            size_t words = 0, prons = 0, wrong = 0, rulesRight = 0;
            std::string firstWrong;
            for (const auto& [w, want] : src) {
                const auto got = cmuLookup(w);
                std::vector<std::string> g;
                for (const auto& v : got) g.push_back(join(v));
                ++words; prons += want.size();
                if (g != want) { if (++wrong <= 5) std::printf("  ? %s: %s / %s\n", w.c_str(), join(g, ", ").c_str(), join(want, ", ").c_str()); if (wrong == 1) firstWrong = w + " (" + (g.empty() ? "none" : g[0]) + " for " + want[0] + ")"; }
                if (join(nrlCmu(w)) == want[0] && want.size() == 1) ++rulesRight;
            }
            std::printf("  %zu words, %zu pronunciations read back; the rules alone get %zu words right (%.1f%%)\n", words, prons, rulesRight, 100.0 * double(rulesRight) / double(words));
            check(wrong == 0 && int(prons) == cmuEntries(), "every word of the dictionary reads back exactly as the file has it" + (wrong ? ": not " + firstWrong : std::string()));
        }
    }
    expect(phones("hello"), "HH AH0 L OW1", "hello, the dictionary's first");
    expect(phones("singing"), "S IH1 NG IH0 NG", "singing");
    expect(phones("don't"), "D OW1 N T", "don't (an apostrophe)");
    expect(phones("don\xE2\x80\x99t"), phones("don't"), "don't, as a phone types it");
    expect(phones("\xE2\x80\x9Cheaven\xE2\x80\xA6\xE2\x80\x9D"), phones("heaven"), "curly quotes and three dots are not letters");
    expect(phones("wind"), "W IH1 N D", "the wind, not to wind");
    expect(phones("live"), "L IH1 V", "to live");
    expect(phones("tears"), "T IH1 R Z", "tears are cried");
    expect(phones("fog's"), "F AA1 G Z", "a possessive the dictionary lacks: Z after G");
    expect(phones("breath's"), "B R EH1 TH S", "S after TH, and the word as the dictionary has it");
    expect(phones("frimblish's"), phones("frimblish") + " AX Z", "a vowel first after SH");
    expect(phones("lovin'"), "L AH1 V IH0 N", "lovin' is loving, not the surname");
    expect(phones("runnin'"), "R AH1 N IH0 N", "a dropped g");
    expect(phones("makin'"), "M EY1 K IH0 N", "makin', not the surname");
    {
        const Exceptions ex { { "lovin", "L OW1 V IH0 N" } };
        expect(phones("Lovin's", LANG_EN, &ex), "L OW1 V IH0 N Z", "a name's own, as the song says the name");
        std::string many = "fog";
        for (int i = 0; i < 100000; ++i) many += "'s";
        check(!pronounce(many, LANG_EN).ph.empty(), "a hundred thousand endings are read, not followed");
    }
    expect(phones("cabin"), "K AE1 B AH0 N", "a word that only ends so");
    expect(phones("Zygote!"), "Z AY1 G OW0 T", "a word with capitals and punctuation");
    check(pronounce("hello", LANG_EN).src == 'D', "a word it knows comes from the dictionary");
    {
        const auto alts = cmuLookup("read");
        check(alts.size() == 2 && join(alts[0]) == "R EH1 D" && join(alts[1]) == "R IY1 D", "read: two pronunciations, in the dictionary's order");
        expect(phones("read"), "R EH1 D", "read sings the first");
        Exceptions ex { { "read", "R IY1 D" } };
        expect(phones("read", LANG_EN, &ex), "R IY1 D", "read, as the song says");
        check(pronounce("read", LANG_EN, &ex).src == 'S', "the song's own pronunciation says so");
        check(cmuLookup("record").size() == 3 && cmuLookup("tomato").size() == 2, "record has three, tomato two");
        check(cmuLookup("zzzzz").empty() && cmuLookup("").empty() && cmuLookup("a").size() >= 2, "no entry for a word it lacks; the first and last blocks read");
        check(!cmuLookup("zywicki").empty() && !cmuLookup("'bout").empty(), "the first and the last words of the dictionary");
    }
    // ================================================================== the NRL rules, for words it does not know
    check(pronounce("glorbixate", LANG_EN).src == 'R', "an unknown word falls to the rules");
    expect(phones("frimble"), "F R IH1 M B AX L", "frimble (rules)");
    expect(phones("smorgle"), "S M AO1 R G AX L", "smorgle (rules)");
    expect(phones("glorbixate"), "G L AO1 R B IH0 K S EY0 T", "glorbixate (rules)");
    expect(arpabet(nrlRules("station")), "S T EY1 SH AX N", "station by the rules: -tion");
    expect(arpabet(nrlRules("knight")), "N AY1 T", "knight by the rules: a silent k and gh");
    expect(arpabet(nrlRules("phone")), "F OW1 N", "phone by the rules: ph, a final e");
    expect(arpabet(nrlRules("thinking")), "TH IH1 NG K IH0 NG", "thinking by the rules");
    expect(arpabet(nrlRules("rebuild")), "R IY0 B IH1 L D", "rebuild: a prefix gives the stress to what follows");
    // ================================================================== syllables: the maximal onset in English
    expect(syllablesOf("extra"), "EH1 K . S T R AH0", "extra: STR is an onset");
    expect(syllablesOf("atlas"), "AE1 T . L AH0 S", "atlas: TL is not");
    expect(syllablesOf("pantry"), "P AE1 N . T R IY0", "pantry");
    expect(syllablesOf("strengths"), "S T R EH1 NG K TH S", "strengths: one syllable");
    expect(syllablesOf("hallelujah"), "HH AE2 . L AH0 . L UW1 . Y AH0", "hallelujah: four");
    expect(syllablesOf("rhythm"), "R IH1 . DH AH0 M", "rhythm: two");
    expect(syllablesOf("computer"), "K AH0 M . P Y UW1 . T ER0", "computer: PY before UW");
    expect(syllablesOf("mississippi"), "M IH2 . S IH0 . S IH1 . P IY0", "mississippi");
    // the letters, for the screen
    expect(syllables("hallelujah"), "hal- le- lu- jah", "hallelujah typed whole: four notes");
    expect(syllables("hal-le-lu-jah"), "hal- le- lu- jah", "hal-le-lu-jah: the hyphens are the syllables");
    expect(syllables("listen to the river"), "lis- ten to the ri- ver", "listen to the river");
    expect(syllables("little table"), "lit- tle ta- ble", "-le is a syllable");
    expect(syllables("fire"), "fire", "fire on one note (the dictionary's two syllables sung on it)");
    expect(syllables("Mississippi, oh!"), "mis- sis- sip- pi oh", "punctuation goes");
    // ================================================================== a syllable a note, melismas, breaths
    expect(sung("hal-le-lu-jah"), "HH AE2 | L AH0 | L UW1 | Y AH0", "hal-le-lu-jah on four notes");
    expect(sung("love - - me"), "L AH1 | AH1~ | AH1~ V | M IY1", "a melisma: the vowel carried on, its closing V at the end");
    expect(sung("oh _ my"), "OW1 | _ | M AY1", "a breath");
    expect(sung("fire"), "F AY1 ER0", "a word on one note sings all its syllables");
    expect(sung("/HH AY1/ there"), "HH AY1 | DH EH1 R", "phonemes typed in /slashes/");
    {
        // more notes than the word has syllables: the rest carry its last vowel on
        std::vector<SungIn> in { { "lo-", "" }, { "ve-", "" }, { "ly", "" } };
        const auto o = singLine(in, LANG_EN);
        check(o.size() == 3 && o[0].word == "lovely" && o[2].ev.size() >= 1, "lo- ve- ly: one word over three notes");
        std::vector<SungIn> in2 { { "fi-", "" }, { "re-", "" }, { "man", "" } };
        const auto o2 = singLine(in2, LANG_EN);
        check(o2[0].word == "fireman" && o2[0].src == 'D', "fi- re- man is looked up as fireman");
        std::vector<SungIn> in3 { { "oh", "" }, { "", "" }, { "-", "" } };
        const auto o3 = singLine(in3, LANG_EN);
        check(o3[1].kind == 1 && o3[2].kind == 1 && (o3[2].ev[0].flags & PF_MELISMA), "a note with nothing written carries the vowel on");
        std::vector<SungIn> in4 { { "", "" } };
        check(singLine(in4, LANG_EN)[0].ev[0].ph == PH_AA, "with nothing before it, it sings ah");
    }
    // stress: a stressed syllable's consonants come stronger and longer
    {
        const auto o = singLine({ { "ba-", "" }, { "na-", "" }, { "na", "" } }, LANG_EN);
        check(o[1].ev[0].stress == 1 && o[0].ev[0].stress == 0, "banana: the second syllable is stressed, on the stream");
        const auto a = eventSegs(o[0].ev), b = eventSegs(o[2].ev);
        (void)b;
        SungEvent s = o[1].ev[0], u = o[2].ev[0];
        check(s.ph == PH_N && u.ph == PH_N && s.dur > u.dur, "its N is longer than the unstressed one's");
        std::vector<SungEvent> one { s }, two { u };
        check(eventSegs(one)[0].dur > eventSegs(two)[0].dur, "and so are its targets");
    }
    // ================================================================== church Latin
    expect(sung("ky-ri-e e-le-i-son", LANG_LA), "K IY1 | DX IY0 | E0 | E0 | L E1 | IY0 | Z O0 N", "kyrie eleison: a tapped R, e-LE-i-son");
    expect(phones("gratia", LANG_LA), "G DX AA1 T S IY0 AA0", "gratia: ti before a vowel is tsi");
    expect(phones("excelsis", LANG_LA), "E0 K S CH E1 L S IY0 S", "excelsis: c before e is ch, the penult stressed");
    expect(phones("agnus", LANG_LA), "AA1 N Y UW0 S", "agnus: gn is ny");
    expect(phones("peccata", LANG_LA), "P E0 K K AA1 T AA0", "peccata");
    expect(syllables("dominus", LANG_LA), "do- mi- nus", "dominus: three notes");
    check(pronounce("dona", LANG_LA).ph[1].ph == PH_O, "a Latin O is pure (O, not OW)");
    // ================================================================== Japanese
    expect(syllables("さくら さくら", LANG_JA), "sa- ku- ra sa- ku- ra", "kana: sakura, a mora a note");
    expect(sung("sakura", LANG_JA), sung("さくら", LANG_JA), "kana and romaji sing the same");
    expect(sung("sakura", LANG_JA), "S AA2 | K UW2 | DX AA2", "sakura: r is tapped");
    expect(syllables("ありがとう", LANG_JA), "a- ri- ga- to- -", "arigatou: the long o a melisma");
    expect(syllables("shinbun", LANG_JA), "shi- n- bu- n", "shinbun: the moraic n its own note");
    expect(sung("shinbun", LANG_JA), "SH IY2 | M | B UW2 | N", "shinbun: n before b is m");
    expect(sung("kitte", LANG_JA), "K IY2 T | T E2", "kitte: the doubled t closes the mora before");
    expect(syllables("ラーメン", LANG_JA), "ra- - me- n", "katakana and the long mark");
    // ================================================================== multilingual G2P (ES, KO, FR, DE, IT, PT, IPA)
    check(langFromName("ES") == LANG_ES && langFromName("KO") == LANG_KO && langFromName("FR") == LANG_FR &&
          langFromName("DE") == LANG_DE && langFromName("IT") == LANG_IT && langFromName("PT") == LANG_PT &&
          langFromName("IPA") == LANG_IPA, "langFromName recognizes all 10 languages");
    expect(phones("corazón", LANG_ES), "K O0 DX AA0 S O1 N", "Spanish corazón: acute stress on final syllable");
    expect(phones("llave", LANG_ES), "Y AA1 B E0", "Spanish llave: ll->Y, v->B");
    expect(phones("niño", LANG_ES), "N IY1 N Y O0", "Spanish niño: ñ->N Y");
    check(pronounce("안녕", LANG_KO).src == 'K', "Korean Hangul uses src K");
    expect(phones("안녕", LANG_KO), "AA1 N N Y AO1 NG", "Korean 안녕 Hangul Jamo decomposition");
    expect(syllables("사랑해", LANG_KO), "사- 랑- 해", "Korean splits per Hangul syllable block");
    expect(phones("chanson", LANG_FR), "SH AA0 NG S AO1 NG", "French chanson: ch->SH, nasal vowels");
    expect(phones("beau", LANG_FR), "B O1", "French beau: eau->O");
    expect(phones("schön", LANG_DE), "SH ER1 N", "German schön: sch->SH, ö->ER");
    expect(phones("liebe", LANG_DE), "L IY1 B AX", "German liebe: ie->IY, final e->AX");
    expect(phones("giorno", LANG_IT), "JH O1 DX N O0", "Italian giorno: gi+o->JH O");
    expect(phones("coração", LANG_PT), "K O0 DX AA0 S AW1 NG", "Portuguese coração: ç->S, ão->AW NG");
    expect(phones("/ˈsɪŋɪŋ/", LANG_IPA), "S IH1 NG IH0 NG", "raw IPA singing");
    expect(phones("/tʃaɪld/", LANG_IPA), "CH AY1 L D", "raw IPA affricate + diphthong");
    // ================================================================== the stream, in time
    {
        std::vector<SungIn> in { { "strong", "" }, { "a-", "" }, { "gain", "" } };
        const auto o = singLine(in, LANG_EN);
        std::vector<std::vector<SungEvent>> per;
        for (const auto& x : o) per.push_back(x.ev);
        std::vector<NoteTime> nt { { 1000, 500, -1 }, { 1500, 500, -1 }, { 2000, 1000, 80 } };
        const auto ev = timeStream(per, nt);
        float vowel0 = -1, first0 = 1e9, susEnd2 = -1, last2 = 0, vowel2 = -1, onset2 = 1e9;
        for (const auto& e : ev) {
            if (e.note == 0) { first0 = std::min(first0, e.start); if ((e.flags & PF_NUCLEUS) && vowel0 < 0) vowel0 = e.start; }
            if (e.note == 2) { onset2 = std::min(onset2, e.start); if (e.flags & PF_NUCLEUS) vowel2 = e.start; if (e.flags & PF_SUSTAIN) susEnd2 = e.start + e.dur; last2 = std::max(last2, e.start + e.dur); }
        }
        check(std::fabs(vowel0 - 1000) < 0.01f, "strong: the vowel lands on the beat");
        check(first0 < 1000 - 100, "strong: S T R start before it, by their length (capped at 150 ms)");
        check(std::fabs(vowel2 - 2000) < 0.01f && std::fabs(onset2 - 1920) < 0.01f, "gain with a lead of 80 ms: its G starts 80 ms early, the vowel on the beat");
        check(std::fabs(last2 - 3000) < 0.01f && susEnd2 < 3000, "the held vowel runs to the note's end less its N");
        const auto ev2 = timeStream(per, nt);
        bool same = ev.size() == ev2.size();
        for (size_t q = 0; same && q < ev.size(); ++q) same = ev[q].ph == ev2[q].ph && ev[q].flags == ev2[q].flags && std::memcmp(&ev[q].start, &ev2[q].start, sizeof(float)) == 0 && std::memcmp(&ev[q].dur, &ev2[q].dur, sizeof(float)) == 0;
        check(same && sung("listen to the rhythm of the river") == sung("listen to the rhythm of the river"), "the same syllables give the same stream");
    }
    {
        // the stream VOICE reads (PhonemeStream.h): one held sound a note, a melisma marked, the phrase's first
        const auto o = singLine({ { "love", "" }, { "-", "" }, { "_", "" }, { "me", "" } }, LANG_EN);
        std::vector<NotePhonemes> s;
        for (const auto& x : o) s.push_back(toStream(x.ev, x.word, x.phrase));
        auto nuclei = [](const NotePhonemes& n) { int k = 0; for (int i = 0; i < n.n; ++i) k += (n.ev[i].flags & PE_NUCLEUS) ? 1 : 0; return k; };
        check(nuclei(s[0]) == 1 && nuclei(s[1]) == 1 && nuclei(s[3]) == 1, "the stream: one held sound a note");
        check(s[0].ev[0].ph == PH_L && s[0].ev[0].start < 0 && (s[0].ev[0].flags & PE_PHRASE) && (s[0].ev[0].flags & PE_WORD), "love: L before the beat, the phrase's and the word's first");
        check(s[1].n == 2 && s[1].ev[0].ph == PH_AH && (s[1].ev[0].flags & PE_MELISMA) && s[1].ev[1].ph == PH_V, "the melisma: AH carried on, V at its end");
        check(s[2].n == 1 && s[2].ev[0].ph == PH_SIL && (s[3].ev[0].flags & PE_PHRASE), "a breath, then a new phrase");
        check(std::string(s[0].word) == "love" && s[0].ev[1].stress == 1, "its word and its stress");
    }
    // ================================================================== the engine sings the notes' syllables
    {
        const std::string pat = "{\"name\":\"A\",\"len\":16,\"notes\":[" + note(0, 60, 2, "hal-") + "," + note(4, 62, 2, "le-") + "," + note(8, 64, 2, "lu-") + "," + note(12, 65, 2, "jah") + "]}";
        const auto w = sing(song(track(pat, "", 0)), 0, 4.0);
        check(w.size() >= 4 && join(std::vector<std::string>(w.begin(), w.begin() + 4)) == "hal- le- lu- jah", "a pattern sings its notes' syllables: " + join(w));
    }
    {
        // an older song: the lyric put onto its notes, a syllable an onset (docs/VOICE.md 7.1; a chord sings one)
        const std::string pat = "{\"name\":\"A\",\"len\":16,\"notes\":[" + note(0, 60, 2) + "," + note(0, 64, 2) + "," + note(4, 62, 2) + "," + note(8, 64, 2) + "]}";
        const auto w = sing(song(track(pat, ",\"lyric\":\"listen to the river\"", 0)), 0, 4.2);
        check(w.size() >= 4 && w[0] == "lis-" && w[1] == "ten" && w[2] == "to", "an older lyric: a syllable an onset, the chord on one: " + join(w));
        check(w.size() >= 4 && w[3] == "lis-", "and the pattern sings the same syllables each loop (the rest goes to the next pattern)");
    }
    {
        // a melisma and a breath on a MONO track
        const std::string pat = "{\"name\":\"A\",\"len\":16,\"notes\":[" + note(0, 60, 4, "love") + "," + note(4, 62, 4, "-") + "," + note(8, 64, 4, "_") + "," + note(12, 65, 4, "me") + "]}";
        const auto w = sing(song(track(pat)), 0, 2.0);
        check(w.size() >= 3 && w[0] == "love" && w[1] == "-" && w[2] == "me", "a melisma sings on, a breath rests: " + join(w));
    }
    {
        // SUBs: three variants of one line, the same notes with other words: verse 1, 2, 3 on loops 1 to 3
        auto var = [&](const char* a, const char* b, const char* c, const char* d) {
            return "{\"rep\":1,\"notes\":[" + note(0, 0, 2, a) + "," + note(4, 2, 2, b) + "," + note(8, 4, 2, c) + "," + note(12, 5, 2, d) + "]}";
        };
        const std::string pat = "{\"name\":\"A\",\"len\":16,\"notes\":[" + note(0, 60, 2, "one") + "," + note(4, 62, 2, "two") + "," + note(8, 64, 2, "three") + "," + note(12, 65, 2, "four") +
                                "],\"subs\":[{\"s\":0,\"len\":16,\"lo\":60,\"hi\":72,\"sel\":0,\"vars\":[{\"rep\":1,\"notes\":[]}," + var("ri-", "ver", "car-", "ry") + "," + var("me", "home", "a-", "gain") + "]}]}";
        const auto w = sing(song(track(pat, "", 0)), 0, 8.2);
        const std::string got = join(w);
        check(got.rfind("one two three four ri- ver car- ry me home a- gain one two three four", 0) == 0, "a SUB of three variants sings three lines on loops 1 to 3: " + got);
        // a second part, the same rhythm a third below, singing those words by time: it follows the variant playing
        const std::string alto = "{\"name\":\"A\",\"len\":16,\"notes\":[" + note(0, 57, 2) + "," + note(4, 59, 2) + "," + note(8, 60, 2) + "," + note(12, 62, 2) + "]}";
        const auto w2 = sing(song(track(pat, "", 0) + "," + track(alto, ",\"wordsFrom\":0", 0), 2), 1, 8.2);
        check(join(w2).rfind("one two three four ri- ver car- ry me home a- gain", 0) == 0, "a part singing its words follows the variant playing: " + join(w2));
    }
    {
        // a choir: the alto sings the soprano's words, by time; its extra note carries the vowel on
        const std::string sop = "{\"name\":\"A\",\"len\":16,\"notes\":[" + note(0, 72, 4, "glo-") + "," + note(4, 74, 4, "ri-") + "," + note(8, 76, 8, "a") + "]}";
        const std::string alt = "{\"name\":\"A\",\"len\":16,\"notes\":[" + note(0, 65, 4) + "," + note(4, 67, 4) + "," + note(8, 69, 4) + "," + note(12, 67, 4) + "]}";
        const std::string s = song(track(sop) + "," + track(alt, ",\"wordsFrom\":0"), 2);
        const auto w = sing(s, 1, 2.0);
        check(w.size() >= 4 && w[0] == "glo-" && w[1] == "ri-" && w[2] == "a" && w[3] == "-", "the alto sings the soprano's syllables by time: " + join(w));
        Studio st;
        st.prepare(SR, BLOCK);
        st.setSong(s);
        bool handled = false;
        const Json r = st.call("words", parsedArgs("[1,0,{}]"), handled);
        check(r.size() == 4 && r[size_t(0)]["w"].str() == "glo-" && r[size_t(3)]["kind"].integer() == 1 && r[size_t(0)]["from"].integer() == 0, "the screen is told the same");
    }
    {
        // an ARP over a held chord: its first note sings the chord's syllable, the rest carry the vowel on
        const std::string pat = "{\"name\":\"A\",\"len\":16,\"mangles\":[{\"type\":\"ARP\",\"on\":1,\"p\":{}}],\"notes\":[" + note(0, 60, 8) + "," + note(0, 64, 8, "sing") + "," + note(8, 62, 8, "out") + "]}";
        const auto w = sing(song(track(pat, "", 0)), 0, 2.0);
        bool ok = w.size() >= 3 && w[0] == "sing";
        size_t k = 1;
        while (ok && k < w.size() && w[k] == "-") ++k;
        ok = ok && k > 1 && k < w.size() && w[k] == "out";
        check(ok, "an ARP carries its chord's syllable: " + join(w));
    }
    {
        // the screen's view: each note's syllable, phonemes, where they came from
        Studio st;
        st.prepare(SR, BLOCK);
        const std::string pat = "{\"name\":\"A\",\"len\":16,\"notes\":[" + note(0, 60, 2, "glor-") + "," + note(4, 62, 2, "bix") + "," + note(8, 64, 2, "read", ",\"cl\":40") + "]}";
        st.setSong(song(track(pat), 1, ",\"pron\":{\"read\":\"R IY1 D\"}"));
        bool handled = false;
        const Json r = st.call("words", parsedArgs("[0,0]"), handled);
        check(r.size() == 3 && r[size_t(0)]["unknown"].num() != 0 && r[size_t(0)]["word"].str() == "glorbix", "an unknown word is marked: " + r[size_t(0)]["wph"].str());
        check(r[size_t(2)]["ph"].str() == "R IY1 D" && r[size_t(2)]["src"].str() == "S" && r[size_t(2)]["lead"].integer() == 40, "the song's own pronunciation, and the note's lead");
        const Json p = st.call("pron", parsedArgs("[\"read\",\"EN\"]"), handled);
        check(p["ph"].str() == "R IY1 D" && p["alts"].size() == 2 && p["alts"][size_t(0)].str() == "R EH1 D", "pron: as sung, and the dictionary's own");
        const Json l = st.call("lyricSplit", parsedArgs("[\"glory hal-le-lu-jah\",\"EN\"]"), handled);
        check(l.size() == 6 && l[size_t(0)]["w"].str() == "glo-" && l[size_t(5)]["w"].str() == "jah", "lyricSplit: glo- ry hal- le- lu- jah");
    }
    // ================================================================== chords: a note sings its own syllable, else its chord-mates'
    {
        Studio st;
        st.prepare(SR, BLOCK);
        bool handled = false;
        // one word for a block chord: on the top note; the others share it
        const std::string chord = "{\"name\":\"A\",\"len\":16,\"notes\":[" + note(0, 72, 4, "love") + "," + note(0, 67, 4) + "," + note(0, 64, 4) + "]}";
        st.setSong(song(track(chord, "", 0)));
        Json r = st.call("words", parsedArgs("[0,0]"), handled);
        check(r.size() == 3 && r[size_t(0)]["w"].str() == "love" && r[size_t(1)]["w"].str() == "love" && r[size_t(2)]["w"].str() == "love", "a block chord: one word on the top note, the chord sings it");
        // SATB on one track: the alto has its own words, a line of its own (amen), the soprano's gloria above it
        const std::string satb = "{\"name\":\"A\",\"len\":16,\"notes\":[" + note(0, 72, 4, "glo-") + "," + note(0, 67, 4, "a-") + "," + note(4, 74, 4, "ri-") + "," + note(4, 69, 4, "men") + "," +
                                 note(8, 76, 4, "a") + "," + note(8, 65, 4) + "]}";
        st.setSong(song(track(satb, "", 0)));
        r = st.call("words", parsedArgs("[0,0]"), handled);
        check(r.size() == 6 && r[size_t(0)]["word"].str() == "gloria" && r[size_t(1)]["word"].str() == "amen" && r[size_t(3)]["word"].str() == "amen" && r[size_t(5)]["w"].str() == "a",
              "SATB on one track: the alto sings amen under gloria; a note without a word shares its chord's: " + r[size_t(1)]["word"].str() + " " + r[size_t(5)]["w"].str());
        // a part that sings these words by time takes the same place in the chord: its lower note the alto's
        const std::string part = "{\"name\":\"A\",\"len\":16,\"notes\":[" + note(0, 60, 4) + "," + note(0, 55, 4) + "," + note(4, 62, 4) + "," + note(4, 57, 4) + "]}";
        st.setSong(song(track(satb, "", 0) + "," + track(part, ",\"wordsFrom\":0", 0), 2));
        r = st.call("words", parsedArgs("[1,0,{\"from\":0}]"), handled);
        check(r.size() == 4 && r[size_t(0)]["w"].str() == "glo-" && r[size_t(1)]["w"].str() == "a-" && r[size_t(3)]["w"].str() == "men", "same words as: by time and by place in the chord (the lower note the alto's)");
        // and the engine sings it so: the part's lower notes alone, an octave down, take the alto's line
        const std::string low = "{\"name\":\"A\",\"len\":16,\"notes\":[" + note(0, 40, 4) + "," + note(0, 36, 4) + "," + note(4, 41, 4) + "," + note(4, 38, 4) + "]}";
        const auto w = sing(song(track(satb, "", 0) + "," + track(low, ",\"wordsFrom\":0", 1), 2), 1, 1.2);
        check(w.size() >= 2 && w[0] == "a-" && w[1] == "men", "a MONO part singing the lower place sings the alto's: " + join(w));
        // a strum keeps each note's own syllable
        const std::string strum = "{\"name\":\"A\",\"len\":16,\"mangles\":[{\"type\":\"STRUM\",\"on\":1,\"p\":{\"time\":120,\"dir\":0}}],\"notes\":[" + note(0, 72, 4, "oh") + "," + note(0, 64, 4, "two") + "]}";
        const auto ws = sing(song(track(strum, "", 0)), 0, 0.4);
        check(ws.size() >= 2 && std::find(ws.begin(), ws.end(), "oh") != ws.end() && std::find(ws.begin(), ws.end(), "two") != ws.end(), "a strum: each string its own syllable: " + join(ws));
    }
    std::printf("%s\n", failures ? "STELLATE 88 WORDS TEST FAILED" : "STELLATE 88 WORDS TEST PASSED");
    return failures ? 1 : 0;
}
