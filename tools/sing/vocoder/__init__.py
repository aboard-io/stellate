"""Frames and f0 to sound, and a recording to frames (docs/SINGER.md, "The frames, exactly").

    from vocoder import analyse, render, load, save     (numpy)
    from vocoder.torch_render import render_torch       (the same sound, differentiable)
"""
from .analyse import analyse
from .files import load, read_wav, save, write_wav
from .grid import BANDS, BINS, HOP, RATE
from .render import render

__all__ = ['analyse', 'render', 'load', 'save', 'read_wav', 'write_wav',
           'BANDS', 'BINS', 'HOP', 'RATE']
