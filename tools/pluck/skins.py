"""PLUCK LAB, the struck instruments: where each is in StruckTables.h, the recordings it is fitted to, stroke by stroke from
the rim (PLACE 0) to the middle (1), and what is known of it. A stroke: (pattern under ~/dev/stellate-ref/drums, regex
whose group 1 is the layer). loud: the level a mf stroke is set to (rms of its first 100 ms, dB).
contact: ms the hand is on the skin (Struck.h). rumble: for each stroke, Hz under which its recordings hold the table and not the drum."""
import math
V, K, W, I = 'vcsl/', 'kit-virtuosity/Samples/', 'worldpercussion-freepats/*/samples/', 'handpercussion-iowa/'
C = 'cymbals-iowa/'


def short(sr=48000, bands=16):
    """dB each noise band (125 Hz up by half octaves) used to fall short of its number at 48 kHz, when Struck.cpp reckoned its
    filter's width roughly. The bands of what was worked out by ear and eye then are written less this, and sound as they did"""
    out = []
    for b in range(bands):
        f = 125 * 2 ** (b / 2); al = math.sin(2 * math.pi * min(f, .42 * sr) / sr) / (2 * 2.87)
        out.append(20 * math.log10(1 / math.sqrt(math.pi * (f / 2.87) / (sr / 2)) / math.sqrt((1 + al) / (2 * al))) if f < .46 * sr else 0.)
    return out

SKIN = dict(
    conga=dict(at=0, key=53, strokes=[(V + 'conga/Conga_HitFM_*.wav', r'_v(\d)_'), (V + 'conga/Conga_HitN_*.wav', r'_v(\d)_')]),
    bongo=dict(at=1, key=68, strokes=[(V + 'bongos/BongoH_HitMuted1_*.wav', r'_v(\d)_'), (V + 'bongos/BongoH_Hit1_*.wav', r'_v(\d)_')]),
    dayan=dict(hum=1, contact=.4, at=2, key=61, strokes=[('tabla-zenodo/Na_Test*.wav', None), ('tabla-zenodo/Tin_Test*.wav', None), ('tabla-zenodo/Te_Test*.wav|tabla-zenodo/Ti_Test*.wav', None)], secs=.9),
    bayan=dict(hum=1, contact=.4, rumble=[70, 0], at=3, key=40, strokes=[('tabla-zenodo/Ka_Test*.wav', None), ('tabla-zenodo/Ge_Test*.wav', None)], secs=.9),
    djembe=dict(at=4, key=60, strokes=[(V + 'darbuka/Darbuka_3_*.wav', r'_vl(\d)_'), (V + 'darbuka/Darbuka_2_*.wav', r'_vl(\d)_'), (V + 'darbuka/Darbuka_1_*.wav', r'_vl(\d)_')], scale=.62),
    frame=dict(at=5, key=50, strokes=[(V + 'frame-drum/HDrumL_HitMuted_*.wav', r'_v(\d)_'), (V + 'frame-drum/HDrumL_Hit_*.wav', r'_v(\d)_')]),
    shaker=dict(low=500, leastslow=16, at=6, glide=0, key=60, strokes=[(V + 'shaker-small/Mid_ShakerHighFaster_*.wav', None)], modes=0, quiet=.25),
    tambourine=dict(low=250, leastslow=7, at=7, glide=0, key=60, strokes=[(I + 'tambourine1.normal.*.aif', r'\.(pp|mf|ff)\.')], modes=24),
    jazzkick=dict(at=8, key=60, strokes=[(K + 'kickmic/kick/*snoff*.flac', r'_vl(\d+)_|_vl(\d+)\.')], secs=1.5),
    roomkick=dict(at=9, key=60, strokes=[(V + 'bass-drum-1/*.wav', r'_v(\d)_')], secs=2.5),
    jazzsnare=dict(at=10, key=60, strokes=[(K + 'snaremic/snare/*_offcenter_*.flac', r'_vl(\d+)'), (K + 'snaremic/snare/*_center_*.flac', r'_vl(\d+)')], secs=1.5),
    roomsnare=dict(at=11, key=60, strokes=[(V + 'snare-drum-modern-1/Snare2_HitSN_*.wav', r'_v(\d)_')], secs=1.5),
    jazztom=dict(at=13, key=60, strokes=[(K + 'snaremic/htom/*_offcenter_*.flac', r'_vl(\d+)'), (K + 'snaremic/htom/*_center_*.flac', r'_vl(\d+)')], secs=2),
    floortom=dict(at=14, key=60, strokes=[(K + 'snaremic/ltom/*_offcenter_*.flac', r'_vl(\d+)'), (K + 'snaremic/ltom/*_center_*.flac', r'_vl(\d+)')], secs=2),
    sidestick=dict(at=15, glide=0, key=60, strokes=[(K + 'snaremic/snare/*_crossstick_*.flac', r'_vl(\d+)')], secs=1),
    closedhat=dict(low=150, at=16, glide=0, key=60, strokes=[(V + 'hi-hat-cymbal/HiHat_HitC_*.wav', r'_v(\d)_')], secs=1, modes=40),
    openhat=dict(low=150, leastslow=.4, at=17, glide=0, key=60, strokes=[(V + 'hi-hat-cymbal/HiHat_HitO_*.wav', None)], secs=2.6),
    ride=dict(low=60, leastslow=.4, at=18, glide=0, key=60, strokes=[(C + '21ride.stick.normal.*.aif', r'\.(pp|mf|ff)\.'), (C + '21ride.stick.bell.*.aif', r'\.(pp|mf|ff)\.')], secs=2.6),
    crash=dict(low=60, leastslow=.4, at=19, glide=0, key=60, strokes=[(C + '18crash.stick.shoulder.*.aif', r'\.(pp|mf|ff)\.'), (C + '18crash.stick.normal.*.aif', r'\.(pp|mf|ff)\.')], secs=2.6),
    timpani=dict(at=20, key=45, strokes=[(V + 'timpani-2/Timpani*3A_hit_*.wav|' + V + 'timpani-2/**/Timpani3A_hit_*.wav', r'_v(\d)_')], secs=2.6),
    darbuka=dict(at=21, key=60, strokes=[(V + 'darbuka/Darbuka_3_*.wav', r'_vl(\d)_'), (V + 'darbuka/Darbuka_2_*.wav', r'_vl(\d)_'), (V + 'darbuka/Darbuka_1_*.wav', r'_vl(\d)_')]),
    cajon=dict(at=22, glide=0, key=60, strokes=[(V + 'cajon/Cajon_hit3_*.wav', r'_(pp|p|mp|f|fff)_'), (V + 'cajon/Cajon_hit1_*.wav', r'_(pp|p|mp|f|fff)_')]),
    claves=dict(low=500, at=23, glide=0, key=60, strokes=[(I + 'clave2.*.aif', r'\.(pp|mf|ff)\.')], modes=24, quiet=.1),
    woodblock=dict(low=400, at=24, glide=0, key=60, strokes=[(V + 'woodblock/wood_click_*.wav', r'click_(pp|mp|ff|f)')], modes=24, quiet=.1),
    cowbell=dict(low=200, at=25, glide=0, key=60, strokes=[(V + 'cowbells/Cowbell1_Muted*.wav', r'_v(\d)_'), (V + 'cowbells/Cowbell1_Hit*.wav|' + V + 'cowbells/Cowbell1_Normal*.wav', r'_v(\d)_')], modes=48),
    triangle=dict(low=400, leastslow=.4, at=26, glide=0, key=60, strokes=[(I + '8triangle.??.aif', r'\.(pp|mf|ff)\.')], secs=2.6, modes=48),
    # General MIDI's three (docs/GM-MODELS.md): each is fitted to one bell or drum. onkey.py then puts it on its key;
    # the agogo's soft and loud (lev, -8 and +3 dB) are set by hand, its five recordings being all loud
    agogo=dict(low=300, leastslow=2, at=27, glide=0, key=77, strokes=[(V + 'agogo-bells/Legacy/agogoBell3_*.wav', r'_(ff|f)_')], modes=40),
    taiko=dict(at=28, key=36, strokes=[('', None)] * 3),  # (worked out: taiko.py)
    tom=dict(at=29, key=45, strokes=[(V + 'tom-1/Stick/TomH_HitS_*.wav', r'_v(\d)_')], secs=2),
    # Hands, sticks and shaken things (HandKind.cpp; docs/HANDS.md). The tabla's other strokes, a stick
    # on a gourd, sleigh bells struck once, bossed gongs
    tablaopen=dict(hum=1, at=30, key=61, strokes=[('tabla-zenodo/Tu_Test*.wav', None), ('tabla-zenodo/N_Test*.wav', None)], secs=.9),
    tablashut=dict(hum=1, at=31, key=61, strokes=[('tabla-zenodo/Ti_Test*.wav', None), ('tabla-zenodo/Ta_Test*.wav', None), ('tabla-zenodo/T_Test*.wav', None)], secs=.5, glide=0),
    guiro=dict(at=33, glide=0, low=250, key=60, strokes=[(V + 'guiro/Guiro_Hit_*.wav|' + V + 'guiro/Legacy/guiro_short*.wav', None)], secs=.5, modes=24, quiet=.2),
    sleighbell=dict(at=34, glide=0, low=600, leastslow=2, key=60, strokes=[(V + 'sleigh-bells/sleighbell2_hit_*.wav|' + V + 'sleigh-bells/Sleighbells_Hit_*.wav', None)], secs=2, modes=60),
    kettle=dict(at=35, glide=0, low=100, leastslow=.4, key=60, strokes=[('gongs-iowa/thaigong.C4.*.aif', r'\.(pp|mf|ff)\.')], secs=2.6, modes=48),
    # (32 and 36 to 38 were claps, a snap and shoes: they are HandBlows.cpp's now.) Worked out: handmade.py. Their strokes in the order of PLACE
    surdo=dict(at=39, key=36, strokes=[('', None)] * 3),
    timbale=dict(at=40, key=57, strokes=[('', None)] * 3),
    dagga=dict(at=41, key=41, strokes=[('', None)] * 3),
    tilli=dict(at=42, key=41, strokes=[('', None)] * 3),
    pakhawaj_r=dict(at=43, key=50, strokes=[('', None)] * 3),
    pakhawaj_l=dict(at=44, key=50, strokes=[('', None)] * 3),
    mridangam_r=dict(at=45, key=52, strokes=[('', None)] * 3),
    mridangam_l=dict(at=46, key=52, strokes=[('', None)] * 3),
    kendang_big=dict(at=47, key=50, strokes=[('', None)] * 3),
    kendang_small=dict(at=48, key=50, strokes=[('', None)] * 3),
    washboard=dict(at=49, key=60, strokes=[('', None)] * 1),
    saron=dict(at=50, key=60, strokes=[('', None)] * 1),
    gong=dict(at=51, key=43, strokes=[('', None)] * 2),
    tabla_tap=dict(at=52, key=61, strokes=[('', None)] * 3),
)
