"""Read the same GUITAR settings from a checkout or a pinned Git tree."""
import json
import re
from functools import cache

import table
from writer_evidence import block, numbers


# A string selects one statement, a pair an inclusive span, a singleton
# tuple a braced definition. Select only the plucked paths of shared code.
SITES = {
    'Guitar.h': [('int NG =', 'int KH ='), 'int NBURST ='],
    'Guitar.cpp': [
        'double x = N == NH', 'double stiffness(', ('double up = s88m::pow', 'return { p.scale'),
        ('const auto geo =', 'return { geo(p.len)'), ('int MAXN =', 'int NSYM ='),
        ('int CHUNK =', 'int NHIT ='), 'double bi()', 'n.nM >= MAXM ||', 'reach > n.hit',
        'float swingOf(', ('void setScrape(',), 'void scrape(', ('void kick(',),
        ('void obstacles(',), ('Rub rubOf(',),
        ('float WOUND[', 'float TURNS['), ('const float in =', 'n.pedUp = float'),
        ('void footMoves(',), ('double loaded(',),
        ('double decay = std::clamp', 'double symKnob ='), ('double small =', 'auto finger ='),
        ('double w0 =', 'rr_[k] ='), ('Pair ur =', 'Pair ui ='), 'double sr0 =',
        'const bool paired =', 'double pulled =', ('const int nC =', 'double polar ='),
        ('const double x = double(q.at)', 'boxed(fs) /'), ('if (electric) a *=', 'double y = swing /'),
        ('double off = q ==', 'double r2 = s88m::pow'), ('if (nB) respond(a2', 'double fq = f *'),
        ('double size = s88m::pow', 'n.feedK = P.feed'), ('double tune = c.hz', 'if (mag <'),
        'double h = nB ?', 'addMode(n, -cd.ar', 'double less = P.under', 'double riseS =',
        ('n.hold = nB', 'n.pickA1 = float'), ('if (P.burstDb[', 'n.envEnd ='),
        ('const Rub rub =', 'constexpr int PEDAL_STEEL'), ('if (prev.fret>',),
        ('float g = n.glFast', 'const float t = n.turn[j] * d'), 'float w = float(int32_t(n.nz))',
        ('if (n.scr >', 'float w = dice(n)'), 'if (n.windGTo >', 'n.windPh -=', 'y += n.scrG * n.windG',
        ('out[t] = std::isfinite', 'if (std::fabs(out[t])'), ('if (n.prune <=', 'float floor = std::min(n.level0'),
        ('if (n.held && !c.held',), ('if (c.note != n.key)',), ('double lag =', 'r = std::clamp(r,'),
        ('std::fabs(r - n.windWas)', 'n.windGTo = TURNS_LOUD'),
        'if (!(std::fabs(r - n.bend)', ('if (n.sliding && n.fretted',), ('if (n.turn[j] * (1 + step)', 'double g = is >'),
        ('void bridgeReturn(',), 'if(n.phase==1)bridgeReturn', 'float ang[MAXM]', 'int best = -1; float bd',
        'if (str) { const double f', 'float wr = n.fed[best]'],
    'StringContact.h': [('inline float lane(',), ('struct Contact {',), ('struct Modal {',)],
    'OneSided.h': ['float SOFTEST =', ('float push(',), ('inline OneSided against(',)],
    'SlideHand.h': [('Manner BAR {', 'Manner THUMB {'), 'open = guitar::placeOf',
                    ('float swell = ease', 'return double(deep * swell'), ('void pace(',),
                    ('inline Move slide(',), ('inline void rocking(',), ('inline Move land(',)],
    'Touch.h': ['float bi()', 'float throw_()', ('inline double partial(',), ('void own(',),
                ('static float ago(', 'float QUICK ='), ('Stroke stroke(',)],
    'Performer.h': [('inline float onsetProfile(',), ('if(hi-lo>', 'return fingers-saved'),
                    'g.touch=g.hit.on', ('bool fresh=last', 'bool with=!fresh'), 'g.connection=tied=',
                    ('float quick=fresh', 'pace+=')],
    'Model.cpp': ['case OP_GUITAR: o.pos', 'if (op.type == OP_GUITAR) op.damp'],
    'Synth.cpp': [('void Engine::moveHand(',), 'v.move.pace('],
    'Engine.cpp': ['- r.slidAt <=', 'auto pl=guitar::placeOf(profile', 'bool apart0 =',
                   'double hand=float(profile.frets)', 'bool reachable = std::abs(pl.fret'],
    'KindVoice.cpp': ['bpmNear(rt.nextPos)', ('move(c.pos,p.delta(Hardness))', 'move(c.vel,'),
                      'if (const touch::Ways* w = waysOf(o)) return', 'static float strike(',
                      ('const auto g = p.press(', 'return std::clamp(int(std::lround(127 * strike'),
                      'c.loose = k * w->loose', ('float amount=patch.player', 'c.handling=amount*'),
                      'c.lifts=kind::clip', ('float touch=amount*', 'float attack=amount*'),
                      ('if (g.neck>=0)', '} else if (const int bowed='),
                      ('if (o.type == OP_PIANO || o.type == OP_GUITAR || o.type == OP_STRUCK) {',)]
}


def guitar_code(code):
    # This factor is always one for GUITAR. Keep the complete source line
    # in the CSV, but count only the player scale on the guitar path.
    return code.replace(' * (highShehnai ? .3f : 1.f)', '')


class Sound:
    def __init__(self, read):
        self.read = read
        self.lines = cache(lambda file: read('src/stellate88/'+file).splitlines())

    def find(self, file, needle):
        if needle == 'float amount=patch.player' and any('highShehnai' in s for s in self.lines(file)):
            self.find(file, 'const bool highShehnai = o.type == OP_WIND &&')
            needle = 'float amount = patch.player'
        hits = [i for i,s in enumerate(self.lines(file), 1) if needle in s]
        if len(hits) != 1:
            raise ValueError(f'{file}: expected one {needle!r}, found {hits}')
        return hits[0]

    def selected(self, file):
        seen = set()
        for site in SITES[file]:
            if isinstance(site, str):
                a = b = self.find(file, site)
            elif len(site) == 1:
                a,b = block(self.lines, file, *site)
            else:
                a,b = (self.find(file, s) for s in site)
                if b < a:
                    raise ValueError(f'{file}: reversed span {site}')
            for i in range(a,b+1):
                code = self.lines(file)[i-1].split('//')[0].strip()
                # Seeds, model enums, a no-contact sentinel and a key mask.
                if code.startswith(('Dice d {', 'const uint32_t here =', 'Dice d(here', 'Mark& key_ =',
                                    'n.nz = (c.seed', 'n.catches =', 'enum {', 'constexpr int PEDAL_STEEL',
                                    'if (n.nHit == 0) { n.nHit =')):
                    continue
                if code and i not in seen:
                    yield i, code
                    seen.add(i)

    def array_rows(self, file, name):
        start,end = block(self.lines, file, name)
        for i in range(start+1,end):
            row = numbers(self.lines(file)[i-1])
            if row:
                yield i, row

    def gestures(self):
        file = 'GestureFit.h'
        i = self.find(file, 'float gestureMs[')
        yield 'ms', i, numbers(self.lines(file)[i-1])
        for key,(i,row) in zip(('soft','firm'), self.array_rows(file, '{ // guitar'), strict=True):
            yield key, i, row

    def picks(self):
        i = self.find('KindVoice.cpp', 'Ways PICKS {')
        return i, numbers(self.lines('KindVoice.cpp')[i-1])

    def factory(self, add):
        bank = json.loads(self.read('ui/presets/patches.json'))
        voices = json.loads(self.read('ui/fit-job.js').split('const FIT_VOICES = ')[1]
                            .split(';')[0].replace(',\n}', '\n}'))
        levels = json.loads(self.read('tools/levels.json'))['patches']
        seen = set()
        for entry in bank:
            patch = entry['patch']
            instrument = patch.get('instrument',{})
            fit = voices.get(instrument.get('id'),{})
            ops = [fit['voice']] if fit else patch.get('ops',[])
            for j,op in enumerate(ops):
                net = op.get('net',{})
                drive = any(s['unit']=='GUITAR:ELECTRIC' for s in net.get('slots',[]))
                if op['type'] != 'GUITAR' and not drive:
                    continue
                n = 'electric' if drive else table.GUITARS[op['wave']]
                seen.add(n)
                loc = 'ui/presets/patches.json '+entry['name']
                voice = 'ui/fit-job.js '+instrument['id'] if fit else loc
                prefix = entry['name'].split(',')[0]+'.'
                bound = fit.get('bindings',{}).values()

                def setting(key,x,site=loc):
                    if x and isinstance(x,(int,float)):
                        if key == 'patch.gain':
                            assert levels[entry['name']] == x == entry['level']
                        add(n,prefix+key,x,site,drive)

                if j == 0:
                    for key,x in instrument.get('controls',{}).items():
                        setting(key,x)
                    for key in 'slop player handling gain level width glide accent drive grit'.split():
                        if 'patch.'+key not in bound:
                            setting('patch.'+key,patch.get(key))
                    if patch.get('filter'):
                        for key in ('cut','res','keytrack','fenv'):
                            setting('patch.'+key,patch.get(key))
                    for i,m in enumerate(patch.get('mod',[])):
                        if m['src'] and m['dst'] != 'OFF':
                            setting(f'mod[{i}].amt',m['amt'])
                    for i,lfo in enumerate(patch.get('lfo',[])):
                        if lfo.get('depth'):
                            for key in ('rate','depth','delay'):
                                setting(f'lfo[{i}].'+key,lfo.get(key))
                for key in 'pos posY posZ cons damp snap pan level fine sub vel'.split():
                    if key not in bound and (not drive or key in ('pan','level','fine','vel')):
                        setting(f'op[{j}].'+key,op.get(key),voice)
                for key,x in op.get('env',{}).items():
                    setting(f'op[{j}].env.'+key,x,voice)
                if drive:
                    for slot in net['slots']:
                        for key,x in dict(level=slot['level'],**slot['set']).items():
                            setting(slot['name']+'.'+key,x,voice)
                    for i,cable in enumerate(net['cables']):
                        setting(f'cable[{i}]',cable[2],voice)
        assert seen == set(table.GUITARS), set(table.GUITARS)-seen

    def constants(self):
        """Compare numbers in context, independent of source locations."""
        for file in SITES:
            yield file, [float(x) for _,code in self.selected(file) for x in numbers(guitar_code(code))]
        yield 'nylonVoicing', [list(map(float,row)) for _,row in
                               self.array_rows('Guitar.cpp', 'double nylonVoicing[')]
        yield 'PICKS', list(map(float,self.picks()[1]))
        for key,_,row in self.gestures():
            yield 'gesture.'+key, list(map(float,row))
        settings = {}
        self.factory(lambda n,key,x,site,drive: settings.update({(n,key):x}))
        yield 'factory', settings
        for name in [*table.GUITARS, 'dantranh']:
            fit = json.loads(self.read(f'tools/pluck/fitted/{name}.json'))
            yield name, [fit.get(k) for k in ('prof','even','sets')]


def fitted_table(text):
    """The shipping initializer only, excluding comments and the fit-only section."""
    text = re.sub(r'//[^\n]*|/\*.*?\*/', '', text, flags=re.S)
    match = re.search(r'\bFITTED\s*\[\s*\]\s*=\s*(\{.*?\})\s*;', text, re.S)
    if not match:
        raise ValueError('Missing FITTED initializer')
    data = match[1].replace('{','[').replace('}',']')
    return json.loads(re.sub(r',\s*\]', ']', data))
