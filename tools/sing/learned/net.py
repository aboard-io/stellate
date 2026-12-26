"""The net: what is sung, to 5 ms frames. Convolutions only: it has no memory to drift.

The mouth and the pitch are apart. `mouth` never hears the pitch. `pitched` hears nothing else, and may only bend the
spectrum by a few dB, in a few broad curves, and only inside the pitches she speaks at: above and below them it
holds still, so a note she never spoke is still her.
"""
import math

import torch
from torch import nn

from phones import ALL
from sheet import AROUND, NUMBERS

BINS, BANDS = 64, 20
MOVES, MANNERS = 6, 3        # her small quick movements, and her slow ways of speaking
WIDTH = 160
REACH = (1, 2, 4, 1, 2, 4, 1)
CURVES = 5
MOST = 3.0                   # dB: the most the pitch may do to any one curve
LOWEST, HIGHEST = math.log2(150), math.log2(260)


class Block(nn.Module):
    def __init__(self, wide, step):
        super().__init__()
        self.hear = nn.Conv1d(wide, 2 * wide, 5, padding=2 * step, dilation=step)
        self.say = nn.Conv1d(wide, wide, 1)

    def forward(self, x):
        a, b = self.hear(x).chunk(2, 1)
        return x + self.say(torch.tanh(a) * torch.sigmoid(b))


class Net(nn.Module):
    def __init__(self):
        super().__init__()
        self.sound = nn.Embedding(len(ALL), 24)
        self.stress = nn.Embedding(2, 4)
        self.part = nn.Embedding(4, 4)
        wide = 32 * len(AROUND) + NUMBERS + MOVES + MANNERS
        self.begin = nn.Conv1d(wide, WIDTH, 1)
        self.blocks = nn.ModuleList(Block(WIDTH, s) for s in REACH)
        self.end = nn.Sequential(nn.GELU(), nn.Conv1d(WIDTH, WIDTH, 1), nn.GELU(),
                                 nn.Conv1d(WIDTH, BINS + BANDS + 1, 1))
        self.pitched = nn.Sequential(nn.Linear(1, 16), nn.Tanh(), nn.Linear(16, 2 * CURVES))
        step = lambda n: torch.arange(n) / (n - 1)
        waves = lambda n: torch.stack([torch.cos(math.pi * k * step(n)) for k in range(CURVES)])
        self.register_buffer('env_curves', waves(BINS))
        self.register_buffer('noise_curves', waves(BANDS))
        # dB an octave: 8 up to 1.5 kHz, falling to -4 at 4.5 kHz. The women of VocalSet differ by more than that
        # between their low and high harmonics (17 to 23 dB against 4), but they sing louder as they climb.
        at = torch.linspace(0, 1, BINS)
        self.register_buffer('climb', 8 - 12 * ((at - 0.494) / 0.272).clamp(0, 1), persistent=False)
        for name, n in (('env', BINS), ('noise', BANDS)):
            self.register_buffer(f'{name}_mean', torch.zeros(n))
            self.register_buffer(f'{name}_spread', torch.ones(n))

    def pitch(self, f0):
        """What the pitch does, in dB: (env, noise).

        Past her own pitches one plain rule goes on (`climb`): the low harmonics grow and the top ones do not, as
        in six women of VocalSet. Without it a voice fades as it climbs, and is shrill."""
        true = torch.log2(f0)
        high = true.clamp(LOWEST, HIGHEST)
        climb = (true - high)[..., None] * self.climb
        x = (high - (LOWEST + HIGHEST) / 2) / (HIGHEST - LOWEST) * 2
        bend = MOST * torch.tanh(self.pitched(x[..., None]))
        return bend[..., :CURVES] @ self.env_curves + climb, bend[..., CURVES:] @ self.noise_curves

    def forward(self, names, numbers, moves, manner, f0):
        """All (batch, frames, ...). Gives env and noise in dB, and the voice as a logit."""
        n = torch.cat([self.sound(names[..., 0]), self.stress(names[..., 1]), self.part(names[..., 2])], -1)
        before, after = numbers[..., -2:-1], numbers[..., -1:]
        near = torch.cat([before, before, torch.ones_like(before), after, after], -1)
        n = n * near[..., None]
        x = torch.cat([n.flatten(2), numbers, moves, manner], 2).transpose(1, 2)
        x = self.begin(x)
        for block in self.blocks:
            x = block(x)
        x = self.end(x).transpose(1, 2)
        env = x[..., :BINS] * self.env_spread + self.env_mean
        noise = x[..., BINS:BINS + BANDS] * self.noise_spread + self.noise_mean
        more, breath = self.pitch(f0)
        return env + more, noise + breath, x[..., -1]


class Critic(nn.Module):
    """Tells her frames from the net's, a small patch of time and pitch at a time, knowing which sound it is."""

    def __init__(self, tall):
        super().__init__()
        self.sound = nn.Embedding(len(ALL), 16)
        self.told = nn.Conv1d(16 * 3, tall, 1)
        norm = nn.utils.parametrizations.weight_norm
        sizes = [2, 32, 64, 128, 128]
        self.layers = nn.ModuleList(norm(nn.Conv2d(a, b, (5, 5), stride=(1, 2), padding=(2, 2)))
                                    for a, b in zip(sizes, sizes[1:]))
        self.last = norm(nn.Conv2d(sizes[-1], 1, (3, 3), padding=1))

    def forward(self, x, names):
        """x (batch, frames, tall): (a mark for each patch, what each layer heard)."""
        n = self.sound(names[:, :, 1:4, 0]).flatten(2).transpose(1, 2)
        y = torch.stack([x, self.told(n).transpose(1, 2)], 1)
        heard = []
        for layer in self.layers:
            y = nn.functional.leaky_relu(layer(y), 0.2)
            heard.append(y)
        return self.last(y), heard
