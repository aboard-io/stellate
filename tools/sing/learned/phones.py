"""The sounds: their names and their kinds."""
VOWELS = 'AA AE AH AO AW AY EH ER EY IH IY OW OY UH UW'.split()
GLIDING = 'AW AY EY OW OY'.split()
STOPS = 'P T K B D G'.split()
AFFRICATES = 'CH JH'.split()
VOICELESS = 'P T K CH F TH S SH HH'.split()
HISSES = 'F TH S SH V DH Z ZH'.split()
NASALS = 'M N NG'.split()
NEAR = 'L R W Y'.split()          # a consonant that is nearly a vowel
RINGING = VOWELS + NASALS + NEAR    # an open enough mouth to sing on
ALL = ['PAU'] + VOWELS + STOPS + AFFRICATES + HISSES + ['HH'] + NASALS + NEAR
INDEX = {p: i for i, p in enumerate(ALL)}
PARTS = {'onset': 0, 'nucleus': 1, 'coda': 2, 'none': 3}
BURSTING = STOPS + AFFRICATES


def is_vowel(ph):
    return ph in VOWELS


def rings(ph):
    """Voiced, with an open enough mouth to sing on."""
    return ph in RINGING


def kind(p):
    """What a stop makes of the sound beside it."""
    return 'vowel' if p['ph'] in VOWELS else 'rest' if p['ph'] == 'PAU' else 'near' if p['ph'] in NEAR else \
        'shut' if p['ph'] in BURSTING + NASALS else 'other'


def stop_places(before, stop, after):
    """The names of the place a stop stands in, the most exact first. `before` may be None."""
    near = after['ph'] in NEAR and stop['part'] == 'onset'
    kind = 'vowel' if after['part'] == 'nucleus' else 'rest' if after['ph'] == 'PAU' else 'near' if near else \
        'shut' if after['ph'] in BURSTING + NASALS else 'other'
    ph, stress = stop['ph'], int(stop['stress'] > 0)
    hissed = ' hissed' if before and before['ph'] == 'S' and stop['part'] == 'onset' else ''
    return [f"{ph} {stop['part']} {kind} {stress}{hissed}", f"{ph} {stop['part']} {kind}{hissed}",
            f"{ph} {kind}", ph]
