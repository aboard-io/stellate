"""A local speech check when PocketSphinx isn't installed.

Fit phone scores on slt speech, then find the best sequence of dictionary
words. No tune, timings, word order or reference length go to the search.
"""

import json

import numpy as np
from scipy.io import wavfile
from scipy.signal import resample_poly

from inventory import OUT, SLT, labels
from trial import CONTROLS, counts, phrases, words


def samples(path):
    rate, x = wavfile.read(path)
    if rate != 16000:
        x = resample_poly(x.astype(float), 16000, rate)
    return x.clip(-32768, 32767).astype('<i2')


def features(path):
    x = samples(path).astype(float)
    x = np.diff(x, prepend=0)
    windows = np.lib.stride_tricks.sliding_window_view(np.pad(x, 200), 400)
    power = abs(np.fft.rfft(windows[::160] * np.hanning(400), 512)) ** 2
    hz = np.linspace(0, 8000, power.shape[1])
    mel = 41 * np.log1p(hz / 700) / np.log1p(8000 / 700)
    filters = np.maximum(0, 1 - abs(mel[:, None] - np.arange(1, 41)))
    energy = np.log(1 + power @ filters)
    return ((energy - energy.mean(0)) / 4).astype('f')


def train():
    import torch
    from torch import nn

    torch.manual_seed(88)
    torch.set_num_threads(4)
    examples = []
    phones = ['PAU']
    skip = {f'arctic_a{n:04d}' for n in CONTROLS}
    for path in sorted((SLT / 'lab').glob('*.lab')):
        if path.stem in skip:
            continue
        x = features(SLT / 'wav' / path.with_suffix('.wav').name)
        names, edges = labels(path, len(x) * 2)
        y = np.zeros(len(x), dtype=int)
        for ph, a, b in zip(names, edges, edges[1:]):
            if ph not in phones:
                phones.append(ph)
            y[(a+1)//2:(b+1)//2] = phones.index(ph)
        examples.append((torch.from_numpy(x), torch.from_numpy(y)))

    layers = []
    width = 40
    for kernel in (5, 5, 5, 5, 5):
        layers.extend([nn.Conv1d(width, 96, kernel, padding=kernel//2),
                       nn.BatchNorm1d(96), nn.ReLU(), nn.Dropout(.2)])
        width = 96
    net = nn.Sequential(*layers, nn.Conv1d(width, len(phones), 1))
    optimizer = torch.optim.AdamW(net.parameters(), lr=.003)
    loss = nn.CrossEntropyLoss(ignore_index=-1)
    pad = nn.utils.rnn.pad_sequence
    for epoch in range(24):
        if epoch == 18:
            optimizer.param_groups[0]['lr'] = .0006
        for ids in torch.randperm(len(examples)).split(24):
            x, y = zip(*(examples[i] for i in ids))
            batch = pad(x, batch_first=True).transpose(1, 2)
            target = pad(y, batch_first=True, padding_value=-1)
            optimizer.zero_grad()
            error = loss(net(batch), target)
            error.backward()
            optimizer.step()
        print(epoch+1, round(error.item(), 3), flush=True)
    model = torch.jit.trace(net.eval(), batch[:1])
    model.save(str(OUT / 'phones.pt'))
    (OUT / 'phones.json').write_text(json.dumps(phones))


class Search:
    def __init__(self):
        import torch
        from plan import words as lexicon

        torch.set_num_threads(2)
        self.model = torch.jit.load(str(OUT / 'phones.pt'))
        phones = json.loads((OUT / 'phones.json').read_text())
        lines = (SLT / 'txt.done.data').read_text().splitlines()
        vocab = set(words(' '.join(s.split('"')[1] for s in lines)))
        for _, _, line in phrases():
            vocab.update(words(line))
        for path in OUT.glob('*.plan.json'):
            vocab.update(p['word'] for p in json.loads(path.read_text())['phones'])
        self.names = ['']
        sequence = [phones.index('PAU')]
        ends = [0]
        for word, entry in zip(sorted(vocab), lexicon.sing(sorted(vocab))):
            if not entry['phones']:
                continue
            self.names.append(word)
            for ph, stress, _ in entry['phones']:
                if ph == 'AH' and stress == 0:
                    ph = 'AX'
                sequence.append(phones.index(ph))
            ends.append(len(sequence)-1)
        self.sequence = np.array(sequence)
        self.ends = np.array(ends)
        self.starts = np.r_[0, self.ends[:-1]+1]
        print(len(self.names)-1, 'words')

    def __call__(self, path):
        import torch
        x = torch.from_numpy(features(path).T[None])
        with torch.no_grad():
            scores = self.model(x)[0].log_softmax(0).numpy().T
        # Each state is one phone of one word. Stay, move a phone,
        # or start a word from the best completed word so far.
        score = np.full(len(self.sequence), -np.inf)
        start = np.zeros(len(score), int)
        history = [[]]
        best = 0
        for i, frame in enumerate(scores):
            advance = np.roll(score, 1) - 2
            advance[self.starts] = best - 9
            advance[0] = best
            move = advance > score
            start = np.where(move, np.roll(start, 1), start)
            new = self.starts[move[self.starts]]
            start[new] = i
            score = np.maximum(advance, score) + frame[self.sequence]
            j = score[self.ends].argmax()
            best = score[self.ends[j]]
            prev = history[start[self.ends[j]]]
            history.append(prev + [self.names[j]] if j else prev)
        return ' '.join(history[-1])


def sphinx(path):
    from pocketsphinx import Decoder
    decoder = Decoder()
    decoder.start_utt()
    decoder.process_raw(samples(path).tobytes(), False, True)
    decoder.end_utt()
    return decoder.hyp().hypstr if decoder.hyp() else ''


def evaluate(folder, texts, decode, tag):
    results = {}
    for name, text in texts.items():
        guess = decode(folder / (name + '.wav'))
        row = counts(words(text), words(guess))
        results[name] = dict(expected=text, heard=guess, **row)
        print(name, row['correct'], '/', row['total'], guess, flush=True)
    (folder / (tag + '.json')).write_text(json.dumps(results, indent=2))


def run(tag):
    decode = Search() if tag == 'local' else sphinx
    if (OUT / 'words.json').exists():
        first = json.loads((OUT / 'words.json').read_text())
        evaluate(OUT, {k: v['expected'] for k, v in first.items()}, decode, tag)
    for root in [OUT / 'before', OUT]:
        for case in ['ladder', 'shared', 'original']:
            folder = root / case
            path = folder / 'texts.json'
            if path.exists():
                evaluate(folder, json.loads(path.read_text()), decode, tag)
