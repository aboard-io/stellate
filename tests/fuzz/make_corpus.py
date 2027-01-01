# Seeds the STELLATE 88 fuzzers' corpora from the content: the demo songs, every patch and kit preset as a song of
# its own, the insert, effect and mangle presets on a track, cube songs with morphs, the ROM and library loaders' files
# cut small, and a call of every command the screen sends. Also the songs' dictionary (their keys and names).
#
#   python3 -I tests/fuzz/make_corpus.py UI_DIR OUT_DIR
import json, os, struct, sys

UI, OUT = sys.argv[1], sys.argv[2]
J = lambda *p: json.load(open(os.path.join(UI, *p)))
for d in ('json', 'song', 'loaders', 'commands'):
    os.makedirs(os.path.join(OUT, d), exist_ok=True)
n = [0]
def put(kind, data, name=None):
    n[0] += 1
    if isinstance(data, (dict, list)): data = json.dumps(data, separators=(',', ':'))
    if isinstance(data, str): data = data.encode()
    open(os.path.join(OUT, kind, name or '%05d' % n[0]), 'wb').write(data)

songs = [f for f in sorted(os.listdir(os.path.join(UI, 'songs'))) if f.endswith('.json') and f != 'index.json']
# The band's built songs and engine fixtures.
FIX = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'fixtures')
for sub in ('fold', 'smarteq', 'band'):
    d = os.path.join(FIX, sub)
    if os.path.isdir(d):
        for f in sorted(os.listdir(d)):
            if f.endswith('.json'): put('song', open(os.path.join(d, f), 'rb').read(), sub + '-' + f)
small = None
for f in songs:
    s = J('songs', f)
    put('song', s, f)
    put('json', s, f)
    if f == 'init.json': small = s
def track(**o):
    t = {'name': 'T', 'mode': 0, 'level': 90, 'pan': 0, 'sends': [10, 10, 0], 'midiCh': 1, 'cur': 0, 'div': 1,
         'patterns': [{'name': 'A', 'len': 16, 'notes': [{'s': s, 'n': 48 + (s * 7) % 24, 'l': 2, 'v': 100, 'p': 100, 'c': 0, 'r': 1, 'o': 0, 'g': s % 3 == 0, 'a': s % 4 == 0} for s in range(0, 16, 2)],
                       'lanes': [{'dst': 'CUTOFF', 'vals': [(i * 9) % 128 for i in range(16)]}], 'mangles': o.pop('mangles', [])}]}
    t.update(o)
    return t
def song(tracks, **o):
    s = {'v': 5, 'name': 'FUZZ', 'bpm': 128, 'key': 2, 'scale': 'DORIAN', 'tracks': tracks,
         'scenes': [{'id': 'a', 'pats': [0] * len(tracks), 'prog': 'p'}],
         'sections': [{'scene': 'a', 'bars': 4}],
         'progs': [{'id': 'p', 'chords': [{'deg': d, 'beats': 4, 'tr': 2 if i >= 2 else 0}
                                           for i, d in enumerate(['i', 'iv', 'VII', 'III'])]}],
         'buses': [{'name': name, 'level': level, 'inserts': [{'type': name, 'mix': 100}]}
                   for name, level in [('VERBLAB', 50), ('DELAYLAB', 40), ('MODLAB', 30)]]}
    s.update(o)
    return s
patches = J('presets', 'patches.json')
for i, p in enumerate(patches):
    put('song', song([track(patch=p['patch'], mode=[0, 1][i % 2])]))
for k in J('presets', 'kits.json'):
    put('song', song([track(mode=3, kit=k['kit'], patch=k['kit'][0], patterns=[{'name': 'A', 'len': 16, 'notes': [{'s': s, 'n': s % 8, 'l': 1, 'v': 110} for s in range(16)]}])]))
inserts = [x['insert'] for x in J('presets', 'inserts.json')]
mangles = J('presets', 'mangles.json')
for i in range(0, len(inserts), 3):
    put('song', song([track(patch=patches[i % len(patches)]['patch'], inserts=inserts[i:i + 3])]))
for i, m in enumerate(mangles):
    mode = {'MONO': 1, 'DRUMS': 3}.get(m.get('tracks'), 0)
    put('song', song([track(patch=patches[(i * 5) % len(patches)]['patch'], mode=mode, mangles=m.get('mangles', []))]))
for i, fx in enumerate(J('presets', 'fx.json')):
    f = fx.get('fx', fx)
    put('song', song([track(patch=patches[i % len(patches)]['patch'])], buses=[{'name': f['type'], 'level': f.get('ret', 50), 'inserts': [{k: v for k, v in f.items() if k != 'ret'}]} for _ in range(3)]))
# cubes with morphs through them
tabs = J('tables.json')
for i, t in enumerate(x for x in tabs if 'dims' in x):
    op = {'type': 'TABLE', 'table': t['name'], 'pos': 20, 'posY': 64, 'posZ': 100, 'level': 100, 'unison': 3,
          'morph': {'on': 1, 'from': 0, 'loop': i % 3, 'stages': [{'to': t['frames'] - 1, 'time': 300}, {'x': 1, 'y': 0.5, 'z': 2, 'time': 200, 'sync': i % 2}]}}
    put('song', song([track(patch={'name': 'C', 'algo': 11, 'ops': [op], 'mod': [{'src': 2, 'dst': 21, 'amt': 50}, {'src': 1, 'dst': 22, 'amt': -40}]})],
                     tables=[{'name': 'USER 1', 'dims': [2, 2, 1], 'frames': ['AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8=' * 8] * 4}]))
# LIMITS (src/stellate88/SongLimits.h), and a song of sixteen tracks
for i, l in enumerate([{}, {'voices': 3, 'tracks': 2}, {'operators': 5, 'effects': 100, 'rate': 26040, 'bits': 12, 'memory': 768, 'converter': 'LADDER'},
                       {'rate': 1000, 'bits': 1, 'converter': '8-BIT'}, {'voices': -1, 'rate': 1e300, 'bits': 'x', 'memory': 1e9}]):
    put('song', song([track(patch=patches[(i + k) % len(patches)]['patch']) for k in range(16 if i == 1 else 3)], limits=l))
# MPE (src/stellate88/Mpe.h): notes with curves, a link between operators opened by a route
put('song', song([track(patch={'name': 'X', 'algo': 11, 'ops': [{'type': 'OSC', 'wave': 0}, {'type': 'FM', 'ratio': 2}], 'opLinks': [[1, 0, 1, 0], [0, 1, 5, 40]],
                               'mod': [{'src': 15, 'dst': 'OP A FROM B', 'amt': 100}, {'src': 28, 'dst': 'CUTOFF', 'amt': 50}, {'src': 29, 'dst': 'OP B FROM A', 'amt': -50}]},
                        patterns=[{'name': 'A', 'len': 16, 'mangles': [{'type': 'CHORD', 'on': 1}], 'notes': [
                            {'s': 0, 'n': 60, 'l': 4, 'v': 100, 'x': {'b': [0, 0, 1, 2, 3, -12], 'p': [0, 0, 2, 127], 'y': [0, 64, 4, 0]}},
                            {'s': 4, 'n': 64, 'l': 2, 'v': 90, 'r': 3, 'x': {'b': [5, 1, 3, 1e99, 'a', None], 'p': 7}}, {'s': 8, 'n': 67, 'x': [1, 2]}]}])]))
for d in ('song',):
    for f in os.listdir(os.path.join(OUT, d))[:40]:
        open(os.path.join(OUT, 'json', 'from_' + f), 'wb').write(open(os.path.join(OUT, d, f), 'rb').read())

# loaders: [mode][u16 json length][json][wav]
def wav16(samples):
    data = struct.pack('<%dh' % len(samples), *samples)
    return b'RIFF' + struct.pack('<I', 36 + len(data)) + b'WAVEfmt ' + struct.pack('<IHHIIHH', 16, 1, 1, 44100, 88200, 2, 16) + b'data' + struct.pack('<I', len(data)) + data
def loader(mode, js, wav):
    b = js.encode()
    return bytes([mode]) + struct.pack('<H', len(b)) + b + wav
import math
frames = [int(30000 * math.sin(2 * math.pi * (1 + (i // 256) % 5) * (i % 256) / 256)) for i in range(256 * 12)]
put('loaders', loader(0, json.dumps([{'name': 'A', 'cat': 'X', 'frames': 8, 'offset': 0}, {'name': 'C', 'cat': 'CUBE', 'frames': 8, 'offset': 2, 'dims': [2, 2, 2]},
                                      {'name': 'B', 'cat': 'X', 'frames': 4, 'offset': 8, 'dims': [4, 1, 1]}]), wav16(frames)))
put('loaders', loader(1, json.dumps([{'name': 'S', 'group': 'S', 'cat': 'X', 'vel': 1, 'rr': 1, 'rate': 32000, 'root': 60, 'loop': [100, 2000], 'offset': 0, 'len': 3000, 'lo': 0, 'hi': 127},
                                      {'name': 'S2', 'group': 'S', 'cat': 'X', 'vel': 2, 'rr': 1, 'rate': 22050, 'root': 48, 'loop': None, 'offset': 10, 'len': 2000, 'lo': 0, 'hi': 127, 'zone': 'z'}]), wav16(frames)))
put('loaders', loader(2, json.dumps({'name': 'USER 1', 'dims': [2, 1, 2], 'frames': ['AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8=', [0.1, -0.5, 1], 'gICA', '']}), b''))
put('loaders', loader(3, '', wav16(frames[:500])))

# commands: the name, a newline, the arguments as JSON
cmds = [('mpe', []), ('mpe', [{'lower': 15, 'bend': 48, 'masterBend': 2}]), ('mpe', [{'lower': 9, 'upper': 9}]), ('mpe', [{'lower': -5, 'bend': 1e9}]), ('limits', []), ('limits', [{'voices': 4, 'bits': 8, 'rate': 8000}]), ('limits', ['12 BIT 26 KHZ']), ('limits', [{'memory': 0, 'converter': 'CLEAN'}]),
        ('setSong', [json.dumps(small or song([track()]))]), ('getSong', []), ('status', []), ('play', []), ('stop', []), ('allOff', []), ('allOffSoft', []),
        ('noteOn', [0, 60, 100]), ('noteOff', [0, 60]), ('liveNoteOn', [2, 64, 90]), ('liveNoteOff', [2, 64]), ('queuePattern', [1, 2]), ('say', [0]),
        ('transport', {'mode': 'SONG', 'rec': True, 'metro': True, 'quant': 50}), ('fill', [True]), ('modWheel', [0.5]), ('select', [3]),
        ('settings', [{'follow': True, 'syncToHost': False, 'selected': 2}]), ('startResample', [-1, 1]), ('finishResample', []), ('grabTape', [2, 1]),
        ('chop', [0, 'AUTO']), ('chop', [0, 16]), ('slicesToKit', [1, 0]), ('importWav', ['UklGRjQAAABXQVZFZm10IBAAAAABAAEAAHcBAADuAgACABAAZGF0YRAAAAAAACgjgD4oIwAA2NyAwdjc', 'WAV']), ('importPcm', ['AAAAAAAAgD8AAIC/AAAAAA==', 44100, 'PCM']), ('getSamples', []),
        ('getSample', [3]), ('launchScene', [1]), ('ramp', ['t1_cutoff', 20, '2 BARS']), ('ramp', [5, 0, 0]), ('stutter', [True, 2, 80]), ('bake', [0, 0]),
        ('mangles', []), ('params', []), ('launchScene', ['s2']), ('locate', [1]), ('locate', [{'bar': 3}]), ('loopScene', [True]), ('loopScene', [False]),
        ('motion', ['t1_cutoff', [{'t': 0, 'v': 20}, {'t': 4, 'v': 120}], 'PINGPONG']), ('motion', [3, [[0, 10], [250, 90], [600, 30]], 'LOOP']), ('motionStop', [-1]),
        ('recordLane', [0, 0, 'CUTOFF', [10, 20, 30], 'ONCE']), ('recordLane', [1, 0, 'MANGLE 0 hits', [1, 2], 'LOOP']), ('render', [0, 0, 4]), ('render', [2, 1]),
        ('spell', [{'deg': 'ii', 'q': 'M7', 'inv': 2}, [60, 64], 40]), ('spell', [{'root': 'F#', 'q': '13', 'bass': 'C'}]), ('adoptFollow', [song([track()])]), ('settings', [])]
for c, a in cmds:
    put('commands', c + '\n' + json.dumps(a if isinstance(a, list) else [a]))

# audio clips (recording.md 44.9 to 44.11) over the takes fuzz_common.h puts in: each mode, forwards, back, looped, marked
def clips(l, comps=None, **o):
    put('song', song([track(mode=4, patterns=[], clips=l, **({'comps': comps} if comps else {}))], sections=[{'scene': 's1', 'bars': 8}], scenes=[{'id': 's1', 'name': 'A', 'pats': [-1]}], **o))
for m in ('BEATS', 'TONES', 'TEXTURE', 'FULL', 'REPITCH'):
    for media in (1, 2, 3):
        clips([{'media': media, 'at': 0, 'mode': m, 'lock': 1, 'bpm': 97.3, 'pitch': 4.7, 'grain': 60, 'flux': 80, 'hits': [0, 6000, 12000, 18000], 'marks': [[0, 0], [6000, 1.5], [18000, 4]], 'fadeIn': 100, 'fadeOut': 100, 'curve': 1},
               {'media': media, 'at': 7.3, 'from': 500, 'len': 9000, 'mode': m, 'rev': 1, 'loops': 3, 'lock': 1, 'bpm': 160, 'pitch': -12, 'curve': 2, 'gain': -6}])
        clips([{'media': media, 'at': 0.1, 'mode': m, 'lock': 0, 'pitch': 48, 'loops': 64, 'len': 3}, {'media': media, 'at': 1, 'mode': m, 'bpm': 20, 'marks': [[5, 5], [5, 5], [4, 6]], 'hits': [9, 3, 3, -1, 1e12], 'mute': 0}], bpm=300)
clips([{'media': 1, 'at': 0, 'comp': 'k', 'from': 0, 'len': 9000, 'passes': [9000, 18000, 7]}, {'media': 1, 'at': 4, 'comp': 'k', 'from': 9000, 'fadeIn': 480}],
      [{'id': 'k', 'name': 'COMP', 'at': 0, 'len': 16, 'fade': 10, 'lock': 1, 'bpm': 120, 'lanes': [{'media': 1, 'from': 0}, {'media': 1, 'from': 9000}], 'parts': [{'lane': 0, 'q': 0}, {'lane': 1, 'q': 4}]}])
import base64
f32 = base64.b64encode(struct.pack('<8f', 0, 0.5, -0.5, 1, 2, -3, 0, 0)).decode()
for c, a in (('audioPut', [0, {'name': 'A', 'rate': 44100, 'open': 1}, f32]), ('audioPut', [1, {'rate': 44100, 'more': 1}, f32]), ('audioPut', [0, {'rate': 1e9}, f32[:-5]]),
             ('audioRecord', [0, 0, -1, 0]), ('audioPcm', [1, 0, 8]), ('audioPcm', [1, -5, 2 ** 40]), ('audioPeaks', [1, 0, 8, 4]), ('audioNext', [1000000]), ('audioNext', [2 ** 31 - 1]), ('audioList', [])):
    put('commands', c + '\n' + json.dumps(a))
for op in ('CUT', 'COPY', 'PASTE', 'SILENCE', 'REVERSE', 'NORMALISE', 'FADE IN', 'FADE OUT', 'GAIN', 'CROP', 'EFFECT', 'STRETCH'):
    for media in (1, 2, 3):
        put('commands', 'audioEdit\n' + json.dumps([media, op, 2, 9000, {'gain': 24, 'by': 3, 'window': 2048, 'effect': {'type': 'DRIVE', 'p': [70, 40, 50, 50], 'mix': 100}}]))
for c, a in (('audioPut', [0, {'kind': 'CUBE', 'name': 'C', 'pts': 1024, 'dims': [2, 1, 1]}, f32]), ('audioCubeTake', [1, 0, 0, 'K']), ('audioCubeTake', [3, -5, 1e12, '']), ('audioImportPcm', [f32, 22050, 3, 'X.WAV'])):
    put('commands', c + '\n' + json.dumps(a))

# the dictionary: keys and names the songs use
words = set()
def walk(x):
    if isinstance(x, dict):
        for k, v in x.items(): words.add(k); walk(v)
    elif isinstance(x, list):
        for v in x: walk(v)
    elif isinstance(x, str) and len(x) < 20 and x.isupper(): words.add(x)
for f in songs: walk(J('songs', f))
walk(patches[:40]); walk(mangles); walk(inserts)
words.update(['limits', 'tracks', 'voices', 'operators', 'slots', 'effects', 'rate', 'bits', 'memory', 'converter', 'LADDER', '8-BIT', 'x', 'b', 'p', 'y', 'lower', 'upper', 'bend', 'masterBend', 'OP A FROM B', 'opLinks'])
words.update(['clips', 'media', 'marks', 'hits', 'passes', 'curve', 'rev', 'pitch', 'grain', 'flux', 'loops', 'lock', 'from', 'fadeIn', 'fadeOut', 'comps', 'lanes', 'parts', 'BEATS', 'TONES', 'TEXTURE', 'FULL', 'REPITCH', 'AUTO', 'float', 'rate', 'more', 'open'])
words.update(['shape', 'intensity', 'STEP', 'GLIDE', 'CURVE', 'RISE', 'FALL']) # (lane shapes, 14.1: no demo song has them yet)
with open(os.path.join(OUT, 'song.dict'), 'w') as f:
    for w in sorted(words):
        if all(32 <= ord(c) < 127 and c not in '"\\' for c in w): f.write('"%s"\n' % ('\\"' + w + '\\"'))
    for t in ('{', '}', '[', ']', ':', ',', '-1e300', '1e308', 'NaN', 'Infinity', '-0', '1e-320', 'null', 'true', '65536', '2147483648', '-2147483649'):
        f.write('"%s"\n' % t.replace('"', '\\"'))
print('corpus:', n[0], 'inputs,', len(words), 'dictionary words', file=sys.stderr)
