"""Forecast expressive gestures for the existing Courtyard performance."""
import json
import numpy as np
import torch
from safetensors.torch import load_file
from timestral import TimestralForecaster
from taqsim import OUT, HISTORY, AHEAD, predict, spacing


@torch.no_grad()
def forecast(part, notes, bpm):
    f = TimestralForecaster.from_pretrained(OUT/"checkpoints/base", local_files_only=True)
    f.model.load_state_dict(load_file(OUT/(part+".safetensors")))
    stats = np.load(OUT/(part+".npz"))
    mean, std = stats['mean'], stats['std']
    seconds = np.array([n["s"]*15/bpm for n in notes])
    inputs = spacing(seconds)
    ctx = stats['seed'].copy()
    result = []
    # Re-anchor the running history to the written accents to avoid flattening.
    written = np.array([n['v'] for n in notes])
    accents = (written-written.mean()) / max(written.std(),1)
    for i in range(len(notes)):
        known = np.pad(inputs[i:i+AHEAD], ((0,max(0,i+AHEAD-len(notes))),(0,0)),mode="edge")
        query = np.vstack((ctx, np.column_stack([np.zeros((AHEAD,2)),known])))
        pred = predict(f,torch.tensor(query.T[None],dtype=torch.float32))[0,:,0].numpy()
        result.append(pred)
        feedback = pred.copy()
        feedback[0] = .55*pred[0]+.45*(mean[0]+std[0]*accents[i])
        # Pure recursive decay either goes flat or drifts. Feed back the written
        # gate relative to the next attack, bounded for simultaneous courses.
        gate = notes[i]['l']*15/bpm
        gap = np.exp(known[0,1])
        held = np.clip(np.log2(gate/gap), -2, 1)
        feedback[1] = .4*pred[1]+.6*(mean[1]+std[1]*held)
        ctx = np.vstack([ctx[1:], np.r_[feedback,known[0]]])
    y = np.array(result)
    assert np.isfinite(y).all() and len(ctx)==HISTORY
    print(part, len(y), "forecast std dB", y.std(0), "training std", std)
    # Center per player, with bounded conversion from acoustic dB to model controls.
    out = []
    for n,(attack,ring) in zip(notes,y-y.mean(0)):
        gain = np.clip(attack*3.5,-16,16)
        # Never truncate ornaments or extend a bow into the next stroke.
        hold = 1 if n.get('x') else np.clip(1+.052*ring, .72, 1.15 if part=='oud' else 1)
        out.append(dict(shift=0,gain=float(gain),hold=float(hold)))
    return out


if __name__ == '__main__':
    torch.set_num_threads(2)
    score = json.loads((OUT/'strings-input.json').read_text())
    plans = {name:forecast(name,score[name],score['bpm']) for name in ['oud','violin']}
    (OUT/'strings-plan.json').write_text(json.dumps(plans,allow_nan=False))
