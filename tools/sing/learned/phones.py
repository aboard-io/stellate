"""The sounds: their names and their kinds."""
VOWELS = 'AA AE AH AO AW AY EH ER EY IH IY OW OY UH UW'.split()
GLIDING = 'AW AY EY OW OY'.split()
STOPS = 'P T K B D G'.split()
AFFRICATES = 'CH JH'.split()
VOICELESS = 'P T K CH F TH S SH HH'.split()
HISSES = 'F TH S SH V DH Z ZH'.split()
NASALS = 'M N NG'.split()
NEAR = 'L R W Y'.split()          # a consonant that is nearly a vowel
ALL = ['PAU'] + VOWELS + STOPS + AFFRICATES + HISSES + ['HH'] + NASALS + NEAR
INDEX = {p: i for i, p in enumerate(ALL)}
PARTS = {'onset': 0, 'nucleus': 1, 'coda': 2, 'none': 3}
BURSTING = STOPS + AFFRICATES


def is_vowel(ph):
    return ph in VOWELS


def rings(ph):
    """Voiced, with an open enough mouth to sing on."""
    return ph in VOWELS or ph in NASALS or ph in NEAR
