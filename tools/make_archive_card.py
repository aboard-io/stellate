# Builds THE ARCHIVE CARD (docs/STELLATE88.md section 76): old spoken word and dance one-shots, every one cut from a
# recording on archive.org that is free to use (public domain in the US, a Public Domain Mark, or CC0; each source and
# its basis below, in the card's JSON and in ui/CREDITS.txt). A card as THE GM CARD is (section 58): ui/cards/archive.json
# (what is on it) + ui/cards/archive.bin (the frames, 8-bit mu-law, a byte a frame), fetched only when it is put in.
#
#   python3 -I tools/make_archive_card.py SRC_DIR [OUT_DIR] [--fetch]      (OUT_DIR: ui/cards)
#
# SRC_DIR holds the source files as SRC_DIR/<archive.org item>/<file> ('/' in a file's name as '__'); --fetch downloads
# the ones missing from archive.org (the files named below and nothing else, with a generic User-Agent). Needs ffmpeg
# (decoding, the old records' light clean-up) and numpy.
#
# Each cut: a window of a source (seconds), decoded at the card's rate, cleaned by its source's chain (the 78s: a
# high-pass under the voice, a low-pass over the surface noise, a light FFT de-noise), then for speech trimmed to where
# the voice is (an energy gate over the window, the gaps inside a phrase kept), faded at both ends and peak-normalised
# to -1 dBFS. A loop (a bar of a drum machine or a kit) is kept whole and loops end to end.
# The build is deterministic for the same sources and ffmpeg (tests/archive_card.test.mjs holds the pack's hashes).
import hashlib, json, os, re, subprocess, sys, urllib.parse, urllib.request
import numpy as np

ARGS = [a for a in sys.argv[1:] if not a.startswith('--')]
SRC = ARGS[0]
OUT = ARGS[1] if len(ARGS) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'ui', 'cards')
FETCH = '--fetch' in sys.argv
PEAK = 0.89  # -1 dBFS
SPOKEN_RATE, DANCE_RATE = 22050, 32000  # (the old recordings carry nothing over 8 kHz)

PD_US = 'Public domain in the US: a sound recording published before 1926 (17 U.S.C. 1401, the Music Modernization Act)'
PD_GOV = 'Public domain: a work of the United States government (17 U.S.C. 105)'
# the sources: archive.org item -> (title, date, by, licence as the item marks it, the basis we rely on, the chain)
SOURCES = {
    'SpokenWordSamples': ('Thomas Park - Spoken Word Samples [treetrunk 370] (the NASA and Apollo clips only)', '1970/1969 (compiled 2017)', 'NASA; compiled by Thomas Park',
                          'Public Domain Mark 1.0', PD_GOV + ': NASA mission audio and NASA science features; the item is marked Public Domain Mark', 'nasa'),
    'loc-jukebox-721123-auction-sale-of-a-pawnbroker-s-goods': ('Auction sale of a pawnbroker\'s goods', '1904', 'Harry Spencer (Columbia)', 'Public Domain Mark 1.0', PD_US, 'old'),
    'loc-jukebox-62543-victor-records-for-health-exercises': ('Victor records for health exercises', '1922-06-22', 'Victor', 'Public Domain Mark 1.0', PD_US, 'old'),
    'loc-jukebox-817492-u-s-army-calls': ('U. S. Army calls', '1920-01-26', 'Victor', 'Public Domain Mark 1.0', PD_US, 'old'),
    'loc-jukebox-133400-the-raven': ('The raven', '1913-06-05', 'Victor (recitation)', 'Public Domain Mark 1.0', PD_US, 'old'),
    'loc-jukebox-127159-charge-of-the-light-brigade': ('Charge of the Light Brigade', '1909-01-30', 'Victor (recitation)', 'Public Domain Mark 1.0', PD_US, 'old'),
    'loc-jukebox-132149-why-the-trusts-and-bosses-oppose-the-progressive-party': ('Why the trusts and bosses oppose the Progressive Party', '1912-09-22', 'Theodore Roosevelt (Victor)', 'Public Domain Mark 1.0', PD_US, 'old'),
    'loc-jukebox-132128-woodrow-wilson-on-democratic-principles': ('Woodrow Wilson on democratic principles', '1912-09-24', 'Woodrow Wilson (Victor)', 'Public Domain Mark 1.0', PD_US, 'old'),
    'loc-jukebox-62295-address-at-hoboken-on-return-for-burial-of-5-212-american-so': ('Address at Hoboken on return for burial of 5,212 American soldiers', '1922-05-24', 'Warren G. Harding (Victor)', 'Public Domain Mark 1.0', PD_US, 'old'),
    'loc-jukebox-661592-train-time-at-pumpkin-center': ('Train-time at Pumpkin Center', '1919-07-19', 'Cal Stewart (Victor)', 'Public Domain Mark 1.0', PD_US, 'old'),
    '78_tuning-in-on-the-radio_broadway-comedy-players_gbia0468885a': ('Tuning In On The Radio', '1924-04', 'Broadway Comedy Players', 'none marked (Great 78 Project)', PD_US, 'old'),
    '78_the-okeh-laughing-record_gbia0046783a': ('The Okeh Laughing Record', '1922', 'OKeh', 'none marked (Great 78 Project)', PD_US, 'old'),
    'gov.ntis.ava11109vnb1': ('Duck and Cover', '1951', 'Federal Civil Defense Administration (Archer Productions)', 'Public Domain (FedFlix, NTIS AVA11109VNB1)', PD_GOV + ': made for the Federal Civil Defense Administration; the item is marked public domain', 'film'),
    'loc-jukebox-186254-livery-stable-blues': ('Livery stable blues', '1917-02-26', 'Original Dixieland Jazz Band (Victor)', 'Public Domain Mark 1.0', PD_US, 'old'),
    'loc-jukebox-28588-tiger-rag': ('Tiger rag', '1918-03-25', 'Original Dixieland Jazz Band (Victor)', 'Public Domain Mark 1.0', PD_US, 'old'),
    'AceToneRhythmAceDrumLoopsForDownload': ('ace tone rhythm ace drum loops for download', 'n.d.', 'sounds of pure destruction', 'CC0 1.0', 'CC0 1.0: dedicated to the public domain by the recordist (an analog rhythm box, recorded by the uploader)', 'clean'),
    'BeatLoopsVol01': ('beat loops vol 01', 'n.d.', 'sounds of pure destruction', 'CC0 1.0', 'CC0 1.0: dedicated to the public domain by the recordist', 'clean'),
    'BeatLoopsVolume02': ('beat loops volume 02', 'n.d.', 'sounds of pure destruction', 'CC0 1.0', 'CC0 1.0: dedicated to the public domain by the recordist', 'clean'),
    'HeatDish': ('Mailbox Badger: Public Domain Drum Samples: Volume 1', '2015-05-20', 'Patrick Callan', 'Public Domain Mark 1.0', 'Public Domain Mark 1.0: the drummer\'s own recordings, marked public domain by him (the preset drums of home keyboards in it are left out)', 'clean'),
    'producer-space-cc0-sample-library': ('Producer Space - Complete CC0 Sample Library (Dance Vocal Shouts; Vocal Percussion FX)', '2016', 'Producer Space', 'CC0 1.0', 'CC0 1.0: dedicated to the public domain by Producer Space (its LICENSE.txt in the item)', 'clean'),
}
FILES = {  # a short name -> (item, file)
    'A13': ('SpokenWordSamples', '1Apollo13.flac'), 'A11L': ('SpokenWordSamples', '1Apollo11.flac'), 'A11S': ('SpokenWordSamples', '3Apollo11.flac'),
    'A11H': ('SpokenWordSamples', '4Apollo11.flac'), 'A11G': ('SpokenWordSamples', '6Apollo11.flac'), 'A11B': ('SpokenWordSamples', '63Apollo11.flac'),
    'A11P': ('SpokenWordSamples', '50Apollo11.flac'), 'A11N': ('SpokenWordSamples', '24Apollo11.flac'), 'A11R': ('SpokenWordSamples', '73Apollo11.flac'),
    'A11U': ('SpokenWordSamples', '112Apollo11.flac'), 'A11W': ('SpokenWordSamples', '95Apollo11.flac'), 'A13P': ('SpokenWordSamples', '21Apollo13.flac'),
    'A13C': ('SpokenWordSamples', '11Apollo13.flac'), 'A13F': ('SpokenWordSamples', '16Apollo13.flac'),
    'N15': ('SpokenWordSamples', '15NASA.flac'), 'N21': ('SpokenWordSamples', '21NASA.flac'), 'N34': ('SpokenWordSamples', '34NASA.flac'),
    'AUC': ('loc-jukebox-721123-auction-sale-of-a-pawnbroker-s-goods', 'jukebox-721123_auction-sale-of-a-pawnbroker-s-goods.mp3'),
    'EX9': ('loc-jukebox-62543-victor-records-for-health-exercises', 'jukebox-62543_victor-records-for-health-exercises.mp3'),
    'ARMY': ('loc-jukebox-817492-u-s-army-calls', 'jukebox-817492_u-s-army-calls.mp3'),
    'RAVEN': ('loc-jukebox-133400-the-raven', 'jukebox-133400_the-raven.mp3'),
    'CHARGE': ('loc-jukebox-127159-charge-of-the-light-brigade', 'jukebox-127159_charge-of-the-light-brigade.mp3'),
    'TR': ('loc-jukebox-132149-why-the-trusts-and-bosses-oppose-the-progressive-party', 'jukebox-132149_why-the-trusts-and-bosses-oppose-the-progressive.mp3'),
    'WW': ('loc-jukebox-132128-woodrow-wilson-on-democratic-principles', 'jukebox-132128_woodrow-wilson-on-democratic-principles.mp3'),
    'WH': ('loc-jukebox-62295-address-at-hoboken-on-return-for-burial-of-5-212-american-so', 'jukebox-62295_address-at-hoboken-on-return-for-burial-of-5-212.mp3'),
    'TRAIN': ('loc-jukebox-661592-train-time-at-pumpkin-center', 'jukebox-661592_train-time-at-pumpkin-center.mp3'),
    'RADIO': ('78_tuning-in-on-the-radio_broadway-comedy-players_gbia0468885a', 'Tuning In On The Radio - Broadway Comedy Players.mp3'),
    'LAUGH': ('78_the-okeh-laughing-record_gbia0046783a', 'The Okeh Laughing Record.mp3'),
    'DUCK': ('gov.ntis.ava11109vnb1', 'ava11109vnb1_512kb.mp4'),
    'LIVERY': ('loc-jukebox-186254-livery-stable-blues', 'jukebox-186254_livery-stable-blues.mp3'),
    'TIGER': ('loc-jukebox-28588-tiger-rag', 'jukebox-28588_tiger-rag.mp3'),
}
def _ace(f): return ('AceToneRhythmAceDrumLoopsForDownload', f)
def _bl1(f): return ('BeatLoopsVol01', f)
def _bl2(f): return ('BeatLoopsVolume02', f)
def _md(f): return ('HeatDish', f)
def _ps(pack, f): return ('producer-space-cc0-sample-library', 'Producer Space/Packs/' + pack + '/' + f)

# the cuts: (group, cat, sub, source (a FILES name or an (item, file)), window [s, e] in seconds or None for the whole
# file, how ('speech': trimmed to the voice; 'cut': the window as it is (for speech: found by transcribing candidate
# cuts between a window's quiet points, the one that says the words); 'shot': the whole sound, its silence trimmed;
# 'loop': whole, looped), what it says or is)
S, D = 'SPOKEN', 'DANCE'
CUTS = [
    # ---- COUNTS: the Apollo 13 launch, 11 April 1970 (NASA). Seven is under "ignition sequence has started"
    ('COUNT 10', S, 'COUNTS', 'A13', [4.40, 5.05], 'speech', '10'),
    ('COUNT 9', S, 'COUNTS', 'A13', [4.95, 6.25], 'speech', '9'),
    ('COUNT 8', S, 'COUNTS', 'A13', [6.20, 7.25], 'speech', '8'),
    ('COUNT 6', S, 'COUNTS', 'A13', [9.20, 10.15], 'speech', '6'),
    ('COUNT 5', S, 'COUNTS', 'A13', [10.08, 10.40], 'speech', '5'),
    ('COUNT 4', S, 'COUNTS', 'A13', [10.45, 11.18], 'speech', '4'),
    ('COUNT 3', S, 'COUNTS', 'A13', [11.25, 11.97], 'speech', '3'),
    ('COUNT 2', S, 'COUNTS', 'A13', [11.95, 13.25], 'speech', '2'),
    ('COUNT 1', S, 'COUNTS', 'A13', [13.20, 14.45], 'speech', '1'),
    ('COUNT ZERO', S, 'COUNTS', 'A13', [14.40, 15.55], 'speech', 'zero'),
    # ---- ANNOUNCER
    ('ANN IGNITION SEQUENCE', S, 'ANNOUNCER', 'A13', [7.17, 8.86], 'cut', 'ignition sequence has started'),
    ('ANN WE HAVE LIFTOFF', S, 'ANNOUNCER', 'A13', [16.24, 17.33], 'cut', 'we have liftoff'),
    ('ANN CLEAR THE TOWER', S, 'ANNOUNCER', 'A13', [23.80, 24.90], 'speech', 'clear the tower'),
    ('ANN LADIES AND GENTLEMEN', S, 'ANNOUNCER', 'AUC', [6.54, 7.47], 'cut', 'ladies and gentlemen'),
    ('ANN STAND BY', S, 'ANNOUNCER', 'RADIO', [21.50, 24.63], 'cut', 'stand by for a moment, please'),
    ('ANN WILL NOW SING', S, 'ANNOUNCER', 'RADIO', [26.37, 29.83], 'cut', 'Miss Alexandra will now sing O Sole Mio'),
    ('ANN THIS IS HOUSTON', S, 'ANNOUNCER', 'A11H', None, 'speech', 'Columbia, this is Houston, over'),
    ('ANN BREAK BREAK', S, 'ANNOUNCER', 'A11B', None, 'speech', 'break, break, break'),
    ('ANN ROGER', S, 'ANNOUNCER', 'A11R', None, 'speech', 'Roger'),
    ('ANN OFFICIAL FILM', S, 'ANNOUNCER', 'DUCK', [48.01, 50.27], 'cut', 'this is an official Civil Defense film'),
    ('ANN EXERCISE NUMBER 9', S, 'ANNOUNCER', 'EX9', [0.35, 2.95], 'speech', 'exercise number nine'),
    ('ANN READY BEGIN', S, 'ANNOUNCER', 'EX9', [27.90, 29.30], 'speech', 'ready, begin'),
    ('ANN REVEILLE', S, 'ANNOUNCER', 'ARMY', [11.06, 12.27], 'cut', 'Reveille'),
    ('ANN ASSEMBLY', S, 'ANNOUNCER', 'ARMY', [28.64, 30.01], 'cut', 'Assembly'),
    ('ANN DRILL', S, 'ANNOUNCER', 'ARMY', [47.44, 48.47], 'cut', 'Drill'),
    ('ANN RECALL', S, 'ANNOUNCER', 'ARMY', [76.81, 78.07], 'cut', 'Recall'),
    ('ANN GOING AT SEVEN', S, 'ANNOUNCER', 'AUC', [42.10, 43.60], 'speech', 'going at seven dollars'),
    # ---- PHRASES
    ('PHRASE EAGLE HAS LANDED', S, 'PHRASES', 'A11L', [103.55, 105.45], 'speech', 'the Eagle has landed'),
    ('PHRASE ONE SMALL STEP', S, 'PHRASES', 'A11S', [14.50, 17.82], 'cut', 'that\'s one small step for man'),
    ('PHRASE ONE GIANT LEAP', S, 'PHRASES', 'A11S', [18.05, 22.95], 'cut', 'one giant leap for mankind'),
    ('PHRASE HAD A PROBLEM', S, 'PHRASES', 'A13P', [0.45, 1.57], 'cut', 'we\'ve had a problem'),
    ('PHRASE UNDER CONTROL', S, 'PHRASES', 'A13C', [2.75, 4.10], 'speech', 'everything is under control'),
    ('PHRASE FAREWELL AQUARIUS', S, 'PHRASES', 'A13F', [0.05, 1.28], 'cut', 'farewell, Aquarius'),
    ('PHRASE BEAUTIFUL PICTURE', S, 'PHRASES', 'A11P', None, 'speech', 'we\'ve got a beautiful picture now'),
    ('PHRASE UH OH', S, 'PHRASES', 'A11U', None, 'speech', 'uh oh'),
    ('PHRASE WAIT A MINUTE', S, 'PHRASES', 'A11W', None, 'speech', 'ah, wait a minute, wait a minute'),
    ('PHRASE FLUFFY SNOWBALL', S, 'PHRASES', 'N15', None, 'speech', 'is it a fluffy snowball?'),
    ('PHRASE 65 MILLION YEARS', S, 'PHRASES', 'N21', None, 'speech', '65 million years ago'),
    ('PHRASE AND YOU WONDER', S, 'PHRASES', 'N34', None, 'speech', 'and you wonder'),
    ('PHRASE DUCK AND COVER', S, 'PHRASES', 'DUCK', [46.38, 47.58], 'cut', 'duck and cover'),
    ('PHRASE BE SURE', S, 'PHRASES', 'DUCK', [37.07, 38.85], 'cut', 'be sure and remember'),
    ('PHRASE WHEN THERE\'S DANGER', S, 'PHRASES', 'DUCK', [73.64, 74.52], 'cut', 'when there\'s danger'),
    ('PHRASE MIDNIGHT DREARY', S, 'PHRASES', 'RAVEN', [0.0, 5.35], 'speech', 'once upon a midnight dreary'),
    ('PHRASE NOTHING MORE', S, 'PHRASES', 'RAVEN', [34.78, 37.45], 'cut', 'only this and nothing more'),
    ('PHRASE DARKNESS THERE', S, 'PHRASES', 'RAVEN', [119.45, 123.0], 'speech', 'darkness there, and nothing more'),
    ('PHRASE HALF A LEAGUE', S, 'PHRASES', 'CHARGE', [0.0, 5.40], 'speech', 'half a league, half a league, half a league onward'),
    ('PHRASE VALLEY OF DEATH', S, 'PHRASES', 'CHARGE', [7.05, 9.30], 'speech', 'all in the valley of death'),
    ('PHRASE FORWARD', S, 'PHRASES', 'CHARGE', [14.6, 16.6], 'speech', 'forward, the Light Brigade!'),
    ('PHRASE CHARGE', S, 'PHRASES', 'CHARGE', [19.6, 21.5], 'speech', 'charge for the guns!'),
    ('PHRASE RIGHTS OF THE PEOPLE', S, 'PHRASES', 'TR', [125.95, 130.30], 'speech', 'we stand for the rights of the people'),
    ('PHRASE AWAKENED NATION', S, 'PHRASES', 'WW', [2.80, 5.0], 'speech', 'an awakened nation'),
    ('PHRASE AT WAR BEFORE', S, 'PHRASES', 'WH', [6.30, 8.45], 'speech', 'our republic has been at war before'),
    ('PHRASE HERE IT COMES', S, 'PHRASES', 'TRAIN', [46.05, 48.0], 'speech', 'well, here it comes'),
    # ---- LAUGHS (the Okeh Laughing Record, 1922: a cornet tries to play, and a room of people cannot stop laughing)
    ('LAUGH 1', S, 'LAUGHS', 'LAUGH', [65.5, 68.5], 'cut', 'laughter'),
    ('LAUGH 2', S, 'LAUGHS', 'LAUGH', [149.5, 152.5], 'cut', 'laughter'),
    ('LAUGH 3', S, 'LAUGHS', 'LAUGH', [155.5, 158.0], 'cut', 'laughter'),
    # ---- BREAKS: a bar of a drum kit or a drum machine, looped (the tempo first in the file's name)
    ('BREAK 90 A', D, 'BREAKS', _bl1('090Drumkit01-001.flac'), None, 'loop', 'a bar of a drum machine (the recordist\'s kit 1), 90 BPM'),
    ('BREAK 97 B', D, 'BREAKS', _bl2('097Drumkit06-001.flac'), None, 'loop', 'a bar of a drum machine (kit 6), 97 BPM'),
    ('BREAK 105 C', D, 'BREAKS', _bl1('105Drumkit03-001.flac'), None, 'loop', 'a bar of a drum machine (kit 3), 105 BPM'),
    ('BREAK 110 D', D, 'BREAKS', _bl1('110Drumloop01-2012-001.flac'), None, 'loop', 'a bar of a drum loop, 110 BPM'),
    ('BREAK 125 E', D, 'BREAKS', _bl2('125Drumkit04-001.flac'), None, 'loop', 'a bar of a drum machine (kit 4), 125 BPM'),
    ('BREAK 140 F', D, 'BREAKS', _bl1('140Drumkit02-001.flac'), None, 'loop', 'a bar of a drum machine (kit 2), 140 BPM'),
    ('BREAK ORGAN BOX 120', D, 'BREAKS', _ace('120RhythmAce001.flac'), None, 'loop', 'a bar of a 1960s organ-top rhythm box, 120 BPM'),
    ('BREAK ORGAN BOX 135', D, 'BREAKS', _ace('135RhythmAce001.flac'), None, 'loop', 'a bar of a 1960s organ-top rhythm box, 135 BPM'),
    ('BREAK 115 G', D, 'BREAKS', _bl1('115Drumkit02-001.flac'), None, 'loop', 'a bar of a drum machine (kit 2), 115 BPM'),
    ('BREAK RHYTHM BOXES 124', D, 'BREAKS', _bl2('124RhythmKingPlusRhythmMaster001.flac'), None, 'loop', 'a bar of two 1970s rhythm boxes together, 124 BPM'),
    ('BREAK 130 H', D, 'BREAKS', _bl2('130Drumkit04-001.flac'), None, 'loop', 'a bar of a drum machine (kit 4), 130 BPM'),
    ('BREAK MODULE 125', D, 'BREAKS', _bl1('125Xe8001.flac'), None, 'loop', 'a bar of a 1980s drum module, 125 BPM'),
    # ---- HITS: one drum at a time, a drummer's own (Mailbox Badger, 2015)
    ('HIT KICK', D, 'HITS', _md('Kick 1.wav'), None, 'shot', 'kick drum'),
    ('HIT KICK TIGHT', D, 'HITS', _md('Kick-52.wav'), None, 'shot', 'kick drum'),
    ('HIT SINE KICK', D, 'HITS', _md('sine kick.wav'), None, 'shot', 'a sine kick'),
    ('HIT SNARE', D, 'HITS', _md('Snare-52.wav'), None, 'shot', 'snare drum'),
    ('HIT SNARE 2', D, 'HITS', _md('snare 1.wav'), None, 'shot', 'snare drum'),
    ('HIT HAT', D, 'HITS', _md('Hihat-52.wav'), None, 'shot', 'closed hi-hat'),
    ('HIT RIDE', D, 'HITS', _md('Ride 1.wav'), None, 'shot', 'ride cymbal'),
    ('HIT CYMBAL', D, 'HITS', _md('Cymbal-52.wav'), [0, 1.8], 'shot', 'crash cymbal'),
    ('HIT TOM LOW', D, 'HITS', _md('Low Tom.wav'), None, 'shot', 'floor tom'),
    ('HIT TOM HIGH', D, 'HITS', _md('HiTom-52.wav'), None, 'shot', 'rack tom'),
    ('HIT STICK', D, 'HITS', _md('Stick 3.wav'), None, 'shot', 'sticks'),
    ('HIT TIN CAN', D, 'HITS', _md('Tin Can 1.wav'), None, 'shot', 'a tin can'),
    ('HIT HAND DRUM', D, 'HITS', _md('Native Drum 1.wav'), None, 'shot', 'a hand drum'),
    ('HIT SHAKER', D, 'HITS', _md('shaker.wav'), None, 'shot', 'shaker'),
    ('HIT BEATBOX KICK', D, 'HITS', _md('beat box-Kick.wav'), None, 'shot', 'a beatboxed kick'),
    ('HIT BEATBOX SNARE', D, 'HITS', _md('beat box-snare3.wav'), None, 'shot', 'a beatboxed snare'),
    ('HIT BEATBOX HAT', D, 'HITS', _md('beat box-hihat.wav'), None, 'shot', 'a beatboxed hi-hat'),
    # ---- SHOUTS (Producer Space, Dance Vocal Shouts)
] + [('SHOUT ' + w.upper(), D, 'SHOUTS', _ps('Dance Vocal Shouts', 'DVS - %s 1.wav' % w), None, 'shot', w.lower())
     for w in ['Hey', 'Yeah', 'Ho', 'Uh', 'Oww', 'Come On', 'Lets Go', 'Here We Go', 'Everybody', 'Alright', 'Check It Out', 'Hit It',
               'Drop The Beat', 'Turn it Up', 'Break it Down', 'Rock On', 'One', 'Two', 'Three', 'Four']] + [
    # ---- STABS: the Original Dixieland Jazz Band, 1917 and 1918 (no free dance stabs were to be had; these are a band's own)
    ('STAB LIVERY END', D, 'STABS', 'LIVERY', [184.15, 186.4], 'cut', 'the band\'s last chord'),
    ('STAB TIGER END', D, 'STABS', 'TIGER', [188.55, 190.6], 'cut', 'the band\'s last chord'),
    ('FX LIVERY BREAK 1', D, 'FX', 'LIVERY', [79.45, 82.95], 'cut', 'a stop-time break: the horns\' barnyard calls'),
    ('FX LIVERY BREAK 2', D, 'FX', 'LIVERY', [97.45, 100.3], 'cut', 'a stop-time break: the horns\' barnyard calls'),
    ('FX LIVERY BREAK 3', D, 'FX', 'LIVERY', [150.45, 153.75], 'cut', 'a stop-time break: the horns\' barnyard calls'),
    ('FX BUGLE REVEILLE', D, 'FX', 'ARMY', [12.85, 16.6], 'cut', 'a bugle: Reveille, its first phrase'),
    ('FX BUGLE ASSEMBLY', D, 'FX', 'ARMY', [31.0, 35.0], 'cut', 'a bugle: Assembly, its first phrase'),
    ('FX WHOOSH 1', D, 'FX', _ps('Vocal Percussion FX', 'VPFX - Air 5.wav'), None, 'shot', 'a breath swept up'),
    ('FX WHOOSH 2', D, 'FX', _ps('Vocal Percussion FX', 'VPFX - Air 7.wav'), None, 'shot', 'a breath swept up'),
    ('FX WHOOSH 3', D, 'FX', _ps('Vocal Percussion FX', 'VPFX - Air 11.wav'), None, 'shot', 'a breath swept up'),
]

# the chains, by source: ffmpeg filters before the cut is trimmed
CHAINS = {
    'old': 'highpass=f=90,lowpass=f=7000,afftdn=nf=-30',
    'nasa': 'highpass=f=100,lowpass=f=8000,afftdn=nf=-36',
    'film': 'highpass=f=80,lowpass=f=8000,afftdn=nf=-36',
    'clean': 'highpass=f=20',
}
PAD = 0.25  # (decoded around a window, so the filters settle before it)
UA = {'User-Agent': 'Mozilla/5.0 (compatible; sample-card-builder)'}


def path_of(item, f):
    return os.path.join(SRC, item, f.replace('/', '__'))


def fetch(item, f):
    p = path_of(item, f)
    if os.path.exists(p) or not FETCH:
        return p
    os.makedirs(os.path.dirname(p), exist_ok=True)
    url = 'https://archive.org/download/' + urllib.parse.quote(item) + '/' + urllib.parse.quote(f)
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r, open(p + '.part', 'wb') as o:
        o.write(r.read())
    os.replace(p + '.part', p)
    return p


def decode(p, rate, chain, win):
    """The file's frames (mono float) at `rate`, through `chain`, from win[0] - PAD to win[1] + PAD (None: all); and the
    offset of win[0] in them."""
    cmd = ['ffmpeg', '-v', 'error', '-nostdin']
    pre = 0.0
    if win:
        pre = min(PAD, win[0])
        cmd += ['-ss', '%.3f' % (win[0] - pre), '-t', '%.3f' % (win[1] - win[0] + pre + PAD)]
    cmd += ['-i', p, '-ac', '1', '-af', chain + ',aresample=%d:resampler=soxr' % rate if chain else 'aresample=%d' % rate, '-f', 'f32le', '-']
    raw = subprocess.run(cmd, check=True, capture_output=True).stdout
    return np.frombuffer(raw, dtype='<f4').astype(np.float64), int(round(pre * rate))


def envelope(y, rate, hop=0.01):
    n = max(1, int(rate * hop))
    k = len(y) // n
    return np.sqrt(np.mean(y[:k * n].reshape(k, n) ** 2, axis=1) + 1e-12), n


def speech_span(y, rate, a, b):
    """Where the voice is in y[a:b] (the window), its pauses kept: an energy gate over the window, and the stretch of
    loud runs that the window's middle touches."""
    env, n = envelope(y, rate)
    fa, fb = a // n, max(a // n + 1, b // n)
    w = env[fa:fb]
    floor, peak = np.percentile(w, 15), np.max(w)
    thr = max(floor * 3.0, peak * 0.07)
    on = w > thr
    runs, i = [], 0
    while i < len(on):  # runs of loud frames, joined over gaps of under 0.2 s
        if on[i]:
            j = i
            while j < len(on) and on[j]: j += 1
            if runs and i - runs[-1][1] < 20: runs[-1][1] = j
            else: runs.append([i, j])
            i = j
        else: i += 1
    runs = [r for r in runs if r[1] - r[0] >= 4] or runs  # (no clicks)
    if not runs:
        return a, b
    m0, m1 = len(on) * 0.12, len(on) * 0.88  # (the window's middle: the words it was cut for, not a neighbour's tail)
    keep = [r for r in runs if r[1] > m0 and r[0] < m1] or [max(runs, key=lambda r: r[1] - r[0])]
    s = max(0, (fa + keep[0][0]) * n - int(0.02 * rate))
    e = min(len(y), (fa + keep[-1][1]) * n + int(0.06 * rate))
    return s, e


def shot_span(y, rate):
    """A one-shot's sound: from its first frame over -50 dB of its peak to its last over -60 dB."""
    pk = np.max(np.abs(y)) or 1
    idx = np.nonzero(np.abs(y) > pk * 10 ** (-50 / 20))[0]
    tail = np.nonzero(np.abs(y) > pk * 10 ** (-60 / 20))[0]
    return (int(max(0, idx[0] - int(0.002 * rate))), int(tail[-1]) + 1) if len(idx) else (0, len(y))


def finish(y, rate, how):
    """Faded at both ends (a loop: not at all, it joins end to start), peak-normalised to -1 dBFS, as 16-bit frames."""
    y = y - np.mean(y)
    if how != 'loop':
        fi, fo = int(rate * (0.001 if how == 'shot' else 0.004)), int(rate * (0.01 if how == 'shot' else 0.03))
        fo = min(fo, len(y) // 3)
        y[:fi] *= np.linspace(0, 1, fi)
        y[len(y) - fo:] *= np.linspace(1, 0, fo) ** 2
    pk = np.max(np.abs(y)) or 1
    return np.clip(np.round(y * PEAK / pk * 32767), -32767, 32767).astype('<i2')


def mulaw(y16):  # (G.711, as tools/make_gm_card.py and Bank::loadCard have it)
    x = y16.astype(np.int32)
    sign = np.where(x < 0, 0x80, 0)
    m = np.minimum(np.abs(x), 32635) + 0x84
    exp = np.floor(np.log2(m)).astype(np.int32) - 7
    man = (m >> (exp + 3)) & 0x0F
    return ((~(sign | (exp << 4) | man)) & 0xFF).astype(np.uint8).tobytes()


def main():
    pool, meta, used, pos = [], [], [], 0
    names = set()
    for group, cat, sub, src, win, how, text in CUTS:
        assert group not in names, group
        names.add(group)
        item, f = FILES[src] if isinstance(src, str) else src
        rate = SPOKEN_RATE if cat == 'SPOKEN' else DANCE_RATE
        chain = CHAINS[SOURCES[item][5]]
        p = fetch(item, f)
        y, a = decode(p, rate, chain, win)
        if win:
            b = min(len(y), a + int(round((win[1] - win[0]) * rate)))
        else:
            a, b = 0, len(y)
        if how == 'speech':
            s, e = speech_span(y, rate, a, b)
        elif how == 'shot':
            s, e = shot_span(y[a:b], rate)
            s, e = s + a, e + a
        elif how == 'loop':  # whole bars at the tempo its name gives (a file's tail past the bar left off, so it loops in time)
            bar = 240.0 / float(re.search(r'(\d+) BPM', text).group(1)) * rate
            s, e = a, a + min(b - a, int(round(max(1, int((b - a) / bar + 0.1)) * bar)))
        else:  # (a stab or a call from a record: its lead-in of surface noise left off, from 30 dB under its peak)
            s, e = a, b
            if cat == 'DANCE':
                pk = np.max(np.abs(y[a:b])) or 1
                s = a + max(0, int(np.argmax(np.abs(y[a:b]) > pk * 10 ** (-30 / 20))) - int(0.003 * rate))
        d = finish(y[s:e].copy(), rate, how)
        at = (win[0] if win else 0) + (s - a) / rate
        m = dict(name=group, group=group, cat=cat, sub=sub, card='ARCHIVE', vel=1, rr=1, rate=rate, root=60,
                 loop=[0, len(d)] if how == 'loop' else None, offset=pos, len=len(d), lo=0, hi=127,
                 src=item, file=f, at=round(at, 3), secs=round(len(d) / rate, 3), what=text)
        if how == 'loop': m['bpm'] = int(re.search(r'(\d+) BPM', text).group(1))
        b8 = mulaw(d)
        pool.append(b8)
        pos += len(b8)
        meta.append(m)
        if item not in used: used.append(item)
        print('%-28s %-9s %5.2f s  %s' % (group, sub, len(d) / rate, text), file=sys.stderr)
    data = b''.join(pool)
    sources = [dict(id=i, url='https://archive.org/details/' + i, title=SOURCES[i][0], date=SOURCES[i][1], by=SOURCES[i][2],
                    marked=SOURCES[i][3], basis=SOURCES[i][4]) for i in used]
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, 'archive.bin'), 'wb') as fo:
        fo.write(data)
    subs = []
    for m in meta:
        if (m['cat'], m['sub']) not in subs: subs.append((m['cat'], m['sub']))
    card = dict(card='ARCHIVE', name='THE ARCHIVE CARD', year=1990,
                data=dict(file='archive.bin', format='MULAW', bytes=len(data), sha256=hashlib.sha256(data).hexdigest()),
                cats=[dict(cat=c, sub=s, groups=[m['group'] for m in meta if m['sub'] == s]) for c, s in subs],
                env=dict(a=0, d=8000, s=100, r=60))
    with open(os.path.join(OUT, 'archive.json'), 'w') as fo:
        fo.write('{' + ',\n'.join(json.dumps(k) + ':' + json.dumps(v, separators=(',', ':')) for k, v in card.items()))
        fo.write(',\n"sources":[\n' + ',\n'.join(json.dumps(x, separators=(',', ':')) for x in sources) + '\n]')
        fo.write(',\n"samples":[\n' + ',\n'.join(json.dumps(m, separators=(',', ':')) for m in meta) + '\n]}\n')
    frames = sum(m['len'] for m in meta)
    print('THE ARCHIVE CARD: %d samples from %d recordings, %.1f s, %.2f MB; archive.bin sha256 %s' %
          (len(meta), len(sources), sum(m['secs'] for m in meta), len(data) / 1e6, card['data']['sha256']), file=sys.stderr)


if __name__ == '__main__':
    main()
