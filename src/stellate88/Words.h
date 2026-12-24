// The words side of the singer (spec 21.x "Words"): a syllable on each note, to a pronunciation, to the phoneme stream.
//
// A note's text (note.w in the song):
//   "love"   a whole word (all its syllables sung on this note)
//   "hal-"   a syllable whose word goes on in the next sung note ("hal-" "le-" "lu-" "jah": one word on four notes)
//   "-"      a melisma: the vowel before carried on over this note
//   "_"      a breath: the singer rests on this note
//   ""       nothing written: as a melisma (the first such note in a line sings "ah")
// and its own pronunciation (note.ph, optional): ARPAbet, "HH AE1 L", sung as written.
//
// The pronunciation of a word: the song's own (song.pron, a word to ARPAbet), then by the track's language: English
// from the CMU Pronouncing Dictionary (the first of its pronunciations), else from the NRL letter-to-sound rules (1976)
// with a guess at the stress; church Latin by its rules (and a short lexicon for the stress); Japanese from kana or
// romaji, a mora a note. The word's syllables (the maximal onset, in English phonotactics) are spread over its notes.
#pragma once
#include "PhonemeStream.h"
#include <map>
#include <string>
#include <vector>

namespace s88 {

// The phones are the stream's (PhonemeStream.h: ARPAbet, DX, E and O the pure vowels of Latin and Japanese, AX ...).
constexpr int PH_NONE = PH_SIL;
inline const char* phoneName(int ph) { return ph == PH_SIL ? "" : phonemeName(ph); } // "" for a silence
int phoneFromName(const std::string& name);  // the letters only ("AH0" is AH): -1 when unknown
inline bool phoneVowel(int ph) { return phonemeIsVowel(ph); }
float phoneMs(int ph, int stress);           // the nominal length a phone is sung for (today's synthesis's targets)

// An event of a note as WORDS works with it: the stream's, with where it sits in its syllable and the note it is on.
enum WordFlag : uint16_t {
    PF_SYLLABLE = 1 << 0, PF_WORD = 1 << 1, PF_ONSET = 1 << 2, PF_NUCLEUS = 1 << 3, PF_CODA = 1 << 4,
    PF_SUSTAIN = 1 << 5,  // the sound the note holds (the stream's PE_NUCLEUS: one a note)
    PF_MELISMA = 1 << 6,  // the vowel before, carried on (PE_MELISMA)
    PF_BREATH = 1 << 7,   // a rest: the singer breathes (a SIL with PE_PHRASE on what follows)
    PF_LONG = 1 << 9,     // held long: a Japanese long vowel or doubled consonant, a Latin double consonant
    PF_WORD_END = 1 << 10
};
struct SungEvent { uint8_t ph = PH_SIL, stress = 0; uint16_t flags = 0; int32_t note = 0; float start = 0, dur = 0; };
// a note's events as the stream VOICE reads (PhonemeStream.h)
NotePhonemes toStream(const std::vector<SungEvent>& ev, const std::string& word, bool phrase);

// A note's place in time, for timing a stream: its start and length in ms, and an override of how early its
// consonants come (ms before the beat; < 0: as the phonemes ask)
struct NoteTime { double start = 0, len = 0; float lead = -1; };
// The events of a line of notes placed in time: each note's onset before its beat (its consonants' length, or the
// note's lead), the sustained vowel stretched to the note's end less its closing consonants. Starts in ms from 0.
std::vector<SungEvent> timeStream(const std::vector<std::vector<SungEvent>>& perNote, const std::vector<NoteTime>& notes, float rate = 100);

enum Lang {
    LANG_EN = 0,
    LANG_LA = 1,
    LANG_JA = 2,
    LANG_ES = 3,
    LANG_KO = 4,
    LANG_FR = 5,
    LANG_DE = 6,
    LANG_IT = 7,
    LANG_PT = 8,
    LANG_IPA = 9,
    LANG_COUNT
};
int langFromName(const std::string& s); // "EN" "LA" "JA" "ES" "KO" "FR" "DE" "IT" "PT" "IPA" (anything else: EN)
extern const char* const LANG_NAMES[LANG_COUNT];

using Exceptions = std::map<std::string, std::string>; // a word (lower case) -> ARPAbet ("HH AH0 L OW1")

// a phone with its stress and flags (PF_LONG)
struct Ph { uint8_t ph = PH_NONE, stress = 0; uint16_t flags = 0; };
// where a pronunciation came from: D the dictionary, R the rules (a word the dictionary does not know), L Latin,
// J Japanese, S the song's own, N the note's own phonemes
struct Pron { std::vector<Ph> ph; char src = 'R'; };

Pron pronounce(const std::string& word, int lang, const Exceptions* ex = nullptr);
std::vector<std::vector<std::string>> cmuLookup(const std::string& word); // every pronunciation the dictionary has
int cmuEntries();
size_t cmuBytes();
std::vector<Ph> nrlRules(const std::string& word); // the NRL letter-to-sound rules, with the stress guessed
std::vector<std::string> nrlCmu(const std::string& word); // the same, spelled as the dictionary spells it (AX: AH0)
std::vector<Ph> parseArpabet(const std::string& s, bool* ok = nullptr); // "HH AH0 L OW1" (or with /slashes/)
std::string arpabet(const std::vector<Ph>& ph); // "HH AH0 L OW1"
// the syllables of a pronunciation: [begin, end) ranges into ph, by the maximal onset
std::vector<std::pair<int, int>> syllabify(const std::vector<Ph>& ph, int lang = LANG_EN);
// the word a lyric's token spells: lower case, letters and apostrophes (kana kept)
std::string cleanWord(const std::string& s);

// Typed text to the syllables a note each (the LYRIC pop-up): words split into syllables ("hallelujah" ->
// "hal-" "le-" "lu-" "jah"), a typed hyphen forcing a break, "-" and "_" kept, /phonemes/ kept as one, Japanese
// as moras in romaji
struct TypedSyl { std::string w, ph; char src = 'R'; bool unknown = false; std::string word; };
std::vector<TypedSyl> splitLyric(const std::string& text, int lang, const Exceptions* ex = nullptr);

// A line's notes (one per onset: a chord is one), in time order, to what each sings
struct SungIn { std::string w, ph; };
struct SungOut {
    std::vector<SungEvent> ev; // untimed: starts from the note's beat
    std::string word;             // the whole word this note is part of ("" for a melisma or a breath)
    std::string wordPh;           // the word's pronunciation (ARPAbet)
    char src = 'R';
    int kind = 0;                 // 0 sings, 1 melisma, 2 breath
    bool unknown = false;         // the word came from the rules
    float onsetMs = 0;            // its consonants before the beat
    bool phrase = false;          // the first note of the line, or the first after a breath
};
std::vector<SungOut> singLine(const std::vector<SungIn>& notes, int lang, const Exceptions* ex = nullptr);

// Old songs: a track's lyric flowed onto notes, a word a note
std::vector<std::string> lyricTokens(const std::string& lyric);

} // namespace s88
