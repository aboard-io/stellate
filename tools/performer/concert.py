"""Offline Timestral Concert adapter. Read a 4/4 piano score on stdin, write an aligned plan."""
import json
import sys
from fractions import Fraction as F
from pathlib import Path

import torch
from sheet2midi.realize.dynamics import DynamicCurvePlanner
from sheet2midi.realize.timeline import PlayNote
from sheet2midi.realize.timestral_curves import generate_timestral_curves, load_timestral_forecaster
from sheet2midi.schema import Part, Pitch


def concert(score, checkpoint):
    notes = score["notes"]
    length = max(n["s"] + n["l"] for n in notes)
    if length <= 16 or any(n["hand"] not in (1, 2) for n in notes):
        raise ValueError("Supply more than one bar and a hand (1 right, 2 left) per note")
    events = [
        PlayNote(str(i), str(n["hand"]), n["hand"], F(n["s"])/4, F(n["l"])/4,
                 Pitch(n["n"], "CDEFGAB"[[0,0,1,1,2,3,3,4,4,5,5,6][n["n"]%12]],
                       alter=int(n["n"]%12 in (1,3,6,8,10)), octave=n["n"]//12-1),
                 1 + n["s"]//16, score.get("fifths", -1))
        for i, n in enumerate(notes)
    ]
    model = load_timestral_forecaster(str(checkpoint.resolve(strict=True)), device="cpu")
    plan = generate_timestral_curves(
        sorted(events, key=lambda e: e.onset), [], DynamicCurvePlanner(Part("p", "Piano"), []),
        F(length)/4, forecaster=model, model_name=str(checkpoint), instrument="piano",
        piano_v2=True, tempo_source=score["bpm"], strength=1, init_context=8,
        context_anchor=.65, window_horizon=8, window_stride=4, rubato_scale=1.5, phrase_intensity=.7)
    # Integrate the forecast tempo once for both hands. Keep the ending on the song clock.
    clock = [0.]
    for _, mult in plan.tempo_rubato_multipliers():
        clock.append(clock[-1] + 2/mult)
    def warp(step):
        i = min(int(step//2), len(clock)-2)
        return (clock[i] + (clock[i+1]-clock[i])*(step/2-i))
    scale = length/warp(length)
    take = []
    for n, e in zip(notes, events):
        q = e.onset
        melody = e.staff == 1
        ticks = plan.timing_tick_delta_at(q, 960)
        if not melody:
            ticks += plan.hand_asynchrony_ticks_at(q, 960)
        velocity = plan.velocity_delta_at if melody else plan.accomp_velocity_delta_at
        s = n["s"]
        take.append(dict(shift=scale*warp(s)-s+ticks/240, gain=velocity(q),
                         hold=plan.articulation_scale_at(q)*scale*(warp(s+n["l"])-warp(s))/n["l"]))
    print(plan.window_count, "forecast windows", file=sys.stderr)
    return take


if __name__ == "__main__":
    torch.set_num_threads(2)
    json.dump(concert(json.load(sys.stdin), Path(sys.argv[1])), sys.stdout, allow_nan=False)
