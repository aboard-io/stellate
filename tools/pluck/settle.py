"""PLUCK LAB: a fitted skin made ready to play. What the recordings cannot say (each stroke and each instrument had its own
microphone gain): the strokes brought within 3 dB of each other, the dynamics to what a keyboard's velocity is worth
elsewhere in the machine (14 dB under mf to 6 over), and the level at a velocity of .8 set to the voice it replaces."""
import os, copy, numpy as np, lab, drumfit as d
AT = dict(jazzkick=-11.1, roomkick=-10.3, jazzsnare=-13.5, roomsnare=-11.9, jazztom=-8.1, floortom=-8., sidestick=-14.8, closedhat=-26., openhat=-14.3, ride=-19.2, crash=-17.8,
          conga=-17., bongo=-18., dayan=-18.3, bayan=-17.4, djembe=-16., frame=-16., shaker=-19., tambourine=-22., timpani=-14., darbuka=-16., cajon=-15., claves=-21., woodblock=-19., cowbell=-18., triangle=-21., agogo=-19., taiko=-5., tom=-12.,
          guiro=-29., sleighbell=-17., kettle=-16.,
          surdo=-9., timbale=-15., dagga=-11., tilli=-16., pakhawaj_r=-16.5, pakhawaj_l=-15.3, mridangam_r=-19.8, mridangam_l=-16.8,
          janggu_low=-16., janggu_high=-18., kendang_big=-20.2, kendang_small=-23., washboard=-31., saron=-16., gong=-13., tabla_na=-17.4, tabla_tin=-21., tabla_tun=-18.5, tabla_te=-18.6, tabla_re=-21.8, tabla_ta=-19.5, tabla_ge=-17.3, tabla_ke=-18.)
MF = [0, .5, 1]


def settle(name, prof):
    P = copy.deepcopy(prof); S = d.SKIN[name]; n = int(P['nStroke'][0]); f = os.path.join(lab.LAB, 'skin_settle_%s.txt' % name)
    where = [[1], [0, 1], [0, .5, 1]][n - 1]
    def hear(vels, places):
        d.text(dict(P, **{k: [0] for k in ('wander', 'vary', 'varyLoss', 'varyCents') if k in P}), f); return lab.render([dict(type='STRUCK', model=S['at'], key=S['key'], vel=v, posY=127 * p, damp=50, secs=.5, seed=3) for v in vels for p in places], probe='probe_d', args=['--skin', str(S['at']), f])
    # (a drum worked out has shut strokes beside its open ones, over in 20 ms: those are weighed blow and all)
    a = 0 if S['strokes'][0][0] == '' and name != 'taiko' else 480
    rms = lambda y: 10 * np.log10((y[a:5280] ** 2).mean() + 1e-12)
    P['lev'][0], P['lev'][2] = max(P['lev'][0], -14.), min(P['lev'][2], 6.)
    if n > 1:
        for _ in range(2):
            r = np.array([rms(y) for y in hear([.63], where)]); up = np.maximum(r.max() - 3 - r, 0); w = len(P['g']) // 3; b = len(P['band']) // 3
            for i in range(n):
                P['g'][i * w:i * w + w] = [g * 10 ** (up[i] / 20) for g in P['g'][i * w:i * w + w]]
                P['band'][i * b:i * b + b] = [g + up[i] if g > -150 else g for g in P['band'][i * b:i * b + b]]
    kit = 8 <= S['at'] < 20; y = hear([.8], [.5 if kit else 100 / 127])[0]
    P['gain'][0] *= 10 ** ((AT[name] - rms(y)) / 20)
    for _ in range(3): # (the voice's own clip is at 4)
        top = max(np.abs(y).max() for y in hear([1.], [0, .25, .5, .75, 1])); P['gain'][0] *= min(1, (2.8 if kit else 2.0) / top)
    return P
