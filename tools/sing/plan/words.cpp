// The app's own words side (src/stellate88/Words.h) for the planner: which phones each note sings.
//   words < LINES
// One note a line: its text as in a song ("love", "hal-", "-" to carry the vowel on, "_" for a breath), or ARPAbet
// between slashes. Out, one note a line: kind, word, where its pronunciation came from, then PHONE:STRESS:PART.
#include "../../../src/stellate88/Words.h"
#include <cmath>
#include <cstdio>
#include <iostream>

using namespace s88;

// The words side uses one of the engine's maths functions, for lengths that are not read here. With it, three files
// of the app are enough to build this, not the engine.
extern "C" float s88m_logf(float x) { return std::log(x); }

int main() {
    std::vector<SungIn> notes;
    for (std::string s; std::getline(std::cin, s);) {
        const bool spelled = s.size() > 2 && s.front() == '/' && s.back() == '/';
        notes.push_back(spelled ? SungIn{ "", s.substr(1, s.size() - 2) } : SungIn{ s, "" });
    }
    const char* const KINDS[] = { "sing", "carry", "breath" };
    for (const SungOut& o : singLine(notes, LANG_EN)) {
        std::printf("%s\t%s\t%c\t", KINDS[o.kind], o.word.c_str(), o.src);
        for (const SungEvent& e : o.ev) {
            const char* part = e.flags & PF_ONSET ? "onset" : e.flags & PF_CODA ? "coda" : "nucleus";
            if (e.ph != PH_SIL) std::printf("%s:%d:%s ", phoneName(e.ph), e.stress, part);
        }
        std::printf("\n");
    }
}
