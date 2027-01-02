# Checks ui/samples.json + ui/samples.wav (the trimmed ROM, tools/trim_library.py): the names the presets use are
# there, every group's zones cover 0..127 without gaps, offsets, lengths and loops inside the data, levels sane, and looped zones
# in tune (autocorrelation f0 against the root).   python3 -I tools/check_library.py UI_DIR
import json, os, sys, math
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from audio import read_wav, f0_autocorr

UI = sys.argv[1]
meta = json.load(open(os.path.join(UI, 'samples.json')))
x, _ = read_wav(os.path.join(UI, 'samples.wav'))
N = len(x)
REQUIRED = '''KICK SNARE|HAT CLOSED|HAT OPEN|CLAP|TOM|CYMBAL|CONGA|FRAME DRUM|COWBELL|CLAVES|TAMBOURINE|SHAKER|BONGO|WOODBLOCK|AGOGO|TRIANGLE|CAJON|GUIRO|LOG DRUM|MARIMBA|KALIMBA|GLOCKENSPIEL|HARP|HARMONICA|ORGAN|TENOR SAX|DIDGERIDOO|WINE GLASS|OCEAN DRUM|RATCHET|FLEXATONE|WIND CHIMES|SIREN|BOWED METAL|DIDGE BARK|SLEIGH BELLS|SLAPSTICK|ANVIL|GONG|TOY WHISTLE
GRAND PIANO|UPRIGHT PIANO|FELT PIANO|HONKY TONK
TINE EP|FM EP|HARPSICHORD|CLAV|CELESTA|DRAWBAR ORGAN|ROCK ORGAN|CHURCH ORGAN|REED ORGAN|ACCORDION|VIBRAPHONE|XYLOPHONE|TUBULAR BELLS|MUSIC BOX|DULCIMER|STEEL DRUMS|CHURCH BELL
NYLON GUITAR|STEEL GUITAR|CLEAN GUITAR|JAZZ GUITAR|DIST GUITAR|MUTED GUITAR|SITAR|BANJO|SHAMISEN|KOTO|MANDOLIN
UPRIGHT BASS|FINGER BASS|PICK BASS|SLAP BASS|FRETLESS BASS|SYNTH BASS
STRINGS|SLOW STRINGS|PIZZICATO|TREMOLO STRINGS|VIOLIN|CELLO|FIDDLE|ORCH HIT|TIMPANI
TRUMPET|MUTED TRUMPET|TROMBONE|TUBA|FRENCH HORN|BRASS SECTION|SYNTH BRASS
ALTO SAX|BARITONE SAX|FLUTE|CLARINET|OBOE|RECORDER|PAN FLUTE|SHAKUHACHI|WHISTLE|SHENAI
CHOIR AAH|VOICE OOH
SAW LEAD|SQUARE LEAD|WARM PAD|HALO PAD|SWEEP PAD|FANTASIA|BOWED GLASS|SPACE VOICE|CRYSTAL|SYNTH STRINGS
FRET NOISE|BREATH|SEASHORE|BIRDS|TELEPHONE|HELICOPTER|APPLAUSE|REVERSE CYMBAL'''.replace('KICK SNARE', 'KICK|SNARE').replace('\n', '|').split('|')
groups = {}
for m in meta:
    groups.setdefault(m['group'], []).append(m)
bad = 0
def err(*a):
    global bad
    bad += 1
    print('ERROR', *a)
for n in REQUIRED:
    if n not in groups:
        err('missing', n)
for kit in 'STD ROOM POWER ELEC BOOM JAZZ BRUSH ORCH'.split():
    for part in ['KICK', 'SNARE', 'HAT', 'OPEN HAT', 'TOM MID', 'RIM', 'CLAP', 'RIDE']:  # what a kit plays (tools/trim_library.py)
        if f'{kit} {part}' not in groups:
            print('note: no', kit, part)
CATS = set('DRUM PERC KEYS PIANO GUITAR BASS STRINGS BRASS WIND VOX SYNTH FOUND CRATE'.split())
detune = []
for g, zs in groups.items():
    for vr in sorted(set((z['vel'], z['rr']) for z in zs)):
        layer = sorted([z for z in zs if (z['vel'], z['rr']) == vr], key=lambda z: z['lo'])
        if layer[0]['lo'] != 0 or layer[-1]['hi'] != 127 or any(a['hi'] + 1 != b['lo'] for a, b in zip(layer, layer[1:])):
            err('key gaps', g, [(z['lo'], z['hi']) for z in layer])
    for z in zs:
        if z['cat'] not in CATS: err('cat', g, z['cat'])
        if z['rate'] != (26040 if z['cat'] == 'CRATE' else z['rate']) or z['rate'] not in (26040, 32000, 44100): err('rate', g)
        if z['offset'] < 0 or z['offset'] + z['len'] > N or z['len'] < 16: err('range', g, z)
        if not (z['lo'] <= z['root'] <= z['hi']) and len(zs) > 1 and z['cat'] != 'DRUM': print('note: root outside range', g, z['root'], z['lo'], z['hi'])
        d = x[z['offset']:z['offset'] + z['len']]
        pk = float(np.max(np.abs(d)))
        if pk < 0.05: err('quiet zone', g, z['root'], pk)
        lp = z['loop']
        if lp:
            if not (0 <= lp[0] < lp[1] <= z['len']): err('loop', g, lp, z['len'])
            # the seam: the jump from the end back to the start should be small
            seam = abs(float(d[lp[1] - 1]) - float(d[lp[0] - 1])) if lp[0] > 0 else 0
            if seam > 0.08: print(f'note: loop seam {seam:.3f}', g, z['root'])
            if z['cat'] not in ('DRUM', 'PERC', 'FOUND') and lp[1] - lp[0] > z['rate'] / 50:
                f_root = 440 * 2 ** ((z['root'] - 69) / 12)
                seg = d[lp[0]:lp[1]]
                if len(seg) < 8 * z['rate'] / f_root:
                    seg = np.tile(seg, 8)
                f = f0_autocorr(seg, z['rate'], f_root)
                c = 1200 * math.log2(f / f_root)
                detune.append((abs(c), g, z['root'], round(c, 1)))
detune.sort(reverse=True)
print('pitch: %d looped zones checked; worst:' % len(detune))
for d in detune[:15]:
    print('   %-16s root %3d  %+.1f cents' % (d[1], d[2], d[3]))
print('over 25 cents:', sum(1 for d in detune if d[0] > 25))
print(len(groups), 'groups', len(meta), 'zones', N, 'samples', os.path.getsize(os.path.join(UI, 'samples.wav')) / 1e6, 'MB;', bad, 'errors')
