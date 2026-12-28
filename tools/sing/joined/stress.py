"""Recover vowel stress where the dictionary and Arctic agree."""

from difflib import SequenceMatcher
import re

from plan.words import sing


def pronunciation(ph, stress):
    return 'AX' if ph == 'AH' and not stress else ph


def dictionary(slt):
    lines = (slt / 'txt.done.data').read_text().splitlines()
    texts = {s.split()[1]: re.findall("[a-z']+", s.split('"')[1].lower())
             for s in lines}
    vocab = sorted({w for line in texts.values() for w in line})
    lookup = dict(zip(vocab, sing(vocab)))
    return {key: [(pronunciation(ph, stress), stress)
                  for word in line
                  for ph, stress, _ in lookup[word]['phones']]
            for key, line in texts.items()}


def stresses(names, expected):
    # Arctic has no lexical stress and may use a different pronunciation.
    # Leave unmatched sounds unknown. Do not shift the rest of the line.
    result = [None] * len(names)
    match = SequenceMatcher(None, names, [ph for ph, _ in expected])
    for a, b, n in match.get_matching_blocks():
        for k in range(n):
            result[a+k] = expected[b+k][1]
    return result
