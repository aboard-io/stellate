// Run with -fsanitize=address,undefined. The counters follow coda inside the same object.
#include "../src/stellate88/SingerPlan.h"
#include <cassert>
using namespace s88::singer;

int main() {
    Planner p;
    Habits habits {};
    p.set(&habits, 1, {});
    p.reset();
    Syllable vowel, more;
    vowel.start = 1;
    vowel.end = 2;
    vowel.core[0] = { AA, 1, NUCLEUS };
    vowel.nCore = 1;
    p.push(vowel);
    more.nCoda = 6;
    more.coda.fill({ T, 0, CODA });
    for (int i = 2; i < 102; ++i) {
        p.carry(i, i + 1, 60, &more);
        assert(p.current().nCoda == (i == 2 ? 6 : Syllable::EDGE));
        assert(p.current().nOnset == 0 && p.current().nCore == 1);
    }
}
