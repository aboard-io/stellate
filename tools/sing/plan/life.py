"""What a singer does without being asked: nothing comes twice the same.

The sizes are from twenty singers (VocalSet) in Row your boat. A cycle of their vibrato differs from the next by 6%
in rate and 19% in depth, and the depth grows from four fifths to the whole. A held note without vibrato strays by
18 cents, 9 in the steadiest; we take the steadiest. Their vowels are 25 to 50 ms off an even beat, some of which is
our own error in finding them; we take less.

The numbers come from a small generator of our own, started from the words and the notes: the same phrase is always
sung the same, a word sung twice is not, and another program can make the same numbers."""
import math

WANDER = ((6.0, 0.12), (5.0, 1.0))     # cents, and the seconds in which it forgets itself
RATE, DEPTH = 0.06, 0.19               # of a vibrato, as shares
SLOWLY = 0.35                          # s: in which those forget themselves
GROWS = 0.78, 0.8                      # a vibrato begins at this share of its depth, and has it all after this long
BEAT, FURTHEST = 0.012, 0.025          # s: how far a vowel is off its beat, and never further
PACE = 0.03                            # nor more than this share of the shorter note beside it
CONSONANT = 0.10                       # how much a consonant's length differs, as a share


class Chance:
    """Numbers that look like chance. 32 bits: s = 1664525 s + 1013904223."""

    def __init__(self, words):
        self.s = 2166136261
        for c in words.encode():
            self.s = (self.s ^ c) * 16777619 & 0xffffffff

    def even(self):
        """0 to 1."""
        self.s = (1664525 * self.s + 1013904223) & 0xffffffff
        return (self.s >> 8) / 2 ** 24

    def normal(self):
        """About 0, with a spread of 1, and never past 3.5: twelve even ones."""
        return max(-3.5, min(3.5, sum(self.even() for _ in range(12)) - 6))

    def wander(self, count, hop, spread, forgets):
        """A walk that forgets itself."""
        keep = math.exp(-hop / forgets)
        push = spread * math.sqrt(1 - keep * keep)
        out, x = [], spread * self.normal()
        for _ in range(count):
            out.append(x)
            x = keep * x + push * self.normal()
        return out


def off_the_beat(notes, chance):
    """The notes, each begun a little early or late. A note that met the one before still does."""
    moves = []
    for i, n in enumerate(notes):
        before = n['start'] - notes[i - 1]['start'] if i else n['dur']
        most = min(FURTHEST, PACE * min(before, n['dur']) * 2)
        moves.append(max(-most, min(most, min(BEAT, most / 2) * chance.normal())) if i else 0.0)
    out = []
    for i, n in enumerate(notes):
        end = n['start'] + n['dur']
        if i + 1 < len(notes) and abs(notes[i + 1]['start'] - end) < 1e-6:
            end += moves[i + 1]
        start = n['start'] + moves[i]
        out.append({**n, 'start': start, 'dur': end - start})
    return out
