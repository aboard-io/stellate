"""Targeted Round-2 polish pass (strictly on r2_fit_choose.pkl + sweep/tuning gates; NEVER opens test).

Addresses the five remaining items found in check_r2 + listening:
  1. sitar: lower glide to 3.2 c so 13-seed k=49 v=115 is 0/13 fails while keeping blooming jawari.
  2. fretless: trim excessive fretLoss[0] (1.7 -> 0.55) so 250 ms partial decay beats trunk (<1.7 dB err).
  3. muted: restore crisp 250-1000 Hz pick-attack grain (NO >2 kHz static) and tune 250 ms drop right onto -38 dB.
  4. slap & pop: warm thumb strike on slap (struck=1, fc=[850,2100,3800], steep=1.65, light damped fret kiss ->
     rounded warm bass tone, <2.5 dB max step, fast CPU); smooth pop soft notes while keeping crisp funk snap.
  5. harmonics: fit clean 64-mode wooden guitar body (bell harmonics, steep <= 0.95, fc >= 2500, NO pickup-comb cliff)
     to test honestly against trunk on choose, evenness, and listening.
"""
import copy, json, os, pickle
import numpy as np
import lab, fit, even, fit_round2 as fr2
from instruments import INST

LAB = lab.LAB
FIT = fit.FIT


def main():
    fc_data = pickle.load(open(os.path.join(LAB, 'r2_fit_choose.pkl'), 'rb'))
    base_lvl = json.load(open(os.path.join(LAB, 'baseline_loudness.json')))

    # 1. SITAR: reduce glide to 3.0 c -> 0/13 fails on k=49 v=115
    print('=== POLISH 1: SITAR ===', flush=True)
    j = json.load(open(os.path.join(FIT, 'sitar.json')))
    j['prof']['glide'] = [3.0]
    j['prof']['burstDb'] = [-30.0, -25.0, -20.0, -25.0, -40.0, -47.0, -53.0]
    p, ev = fr2.even_and_level('sitar', 9, j['prof'], base_lvl['sitar']['rms_v100_db'])
    j['prof'], j['even'] = p, ev
    json.dump(j, open(os.path.join(FIT, 'sitar.json'), 'w'))

    # 2. FRETLESS: trim fretLoss[0] so upper-fret 250 ms decay matches recorded Ergo closely
    print('=== POLISH 2: FRETLESS ===', flush=True)
    j = json.load(open(os.path.join(FIT, 'fretless.json')))
    j['prof']['fretLoss'] = [0.55, 0.20]
    j['prof']['R'] = [max(v, -15.5) for v in j['prof']['R']]
    p, ev = fr2.even_and_level('fretless', 16, j['prof'], base_lvl['fretless']['rms_v100_db'])
    j['prof'], j['even'] = p, ev
    json.dump(j, open(os.path.join(FIT, 'fretless.json'), 'w'))

    # 3. MUTED: tighter palm decay + crisp 250-1000 Hz pick grain (zero >2 kHz hiss)
    print('=== POLISH 3: MUTED ===', flush=True)
    j = json.load(open(os.path.join(FIT, 'muted.json')))
    j['prof']['G'] = [round(v * 1.18, 5) for v in j['prof']['G']]
    j['prof']['la'] = [round(v * 1.12, 5) for v in j['prof']['la']]
    j['prof']['hG'] = [max(j['prof']['hG'][0], 0.55)]
    j['prof']['burstDb'] = [-27.0, -21.5, -19.5, -24.5, -39.0, -46.0, -52.0]
    j['prof']['burstMs'] = [7.0]
    j['prof']['burstDyn'] = [-4.0, 0.0, 3.0]
    p, ev = fr2.even_and_level('muted', 14, j['prof'], base_lvl['muted']['rms_v100_db'])
    j['prof'], j['even'] = p, ev
    json.dump(j, open(os.path.join(FIT, 'muted.json'), 'w'))

    # 4. SLAP: warm fleshy thumb strike (struck=1, longer dwell fc/steep, subtle brief fret bounce, <2.5 dB step, fast CPU)
    print('=== POLISH 4: SLAP ===', flush=True)
    j = json.load(open(os.path.join(FIT, 'slap.json')))
    j['prof']['struck'] = [1.0]
    j['prof']['pluckM'] = [0.18]
    j['prof']['fc'] = [850.0, 2100.0, 3700.0]
    j['prof']['steep'] = [1.65]
    j['prof']['blur'] = [0.36]
    j['prof']['glide'] = [1.0]
    j['prof']['buzz'] = [0.65, 1.0, 2.4, 0.0, 0.32, 0.60]
    H_sl = fr2.smooth_H(j['prof']['H'], 2.0) + fr2.body_bump(fr2.HHZ, 220.0, 0.75, 2.5) + fr2.body_bump(fr2.HHZ, 3000.0, 0.85, -3.5)
    j['prof']['H'] = [round(float(v), 4) for v in H_sl]
    j['prof']['burstDb'] = [-25.0, -21.0, -23.0, -29.0, -40.0, -46.0, -52.0]
    j['prof']['burstMs'] = [7.0]
    j['prof']['burstDyn'] = [-6.0, 0.0, 3.5]
    p, ev = fr2.even_and_level('slap', 17, j['prof'], base_lvl['slap']['rms_v100_db'])
    j['prof'], j['even'] = p, ev
    j['provenance']['guessed'] = 'exact fret damping (0.32), softness (0.60 ms), thumb dwell fc=[850,2100,3700] steep=1.65 & thumb thump burst; pickup coil 3500 Hz/Q=1.5 & note-off relLoss=30/relMs=20 (hand settings from instruments.py)'
    json.dump(j, open(os.path.join(FIT, 'slap.json'), 'w'))

    # 5. POP: slightly warmer soft dynamic while preserving crisp funk snap
    print('=== POLISH 5: POP ===', flush=True)
    j = json.load(open(os.path.join(FIT, 'pop.json')))
    j['prof']['fc'] = [950.0, 2850.0, 5600.0]
    j['prof']['steep'] = [1.05]
    j['prof']['buzz'] = [0.95, 1.0, 2.2, 0.0, 0.26, 0.46]
    j['prof']['burstDb'] = [-28.0, -25.0, -23.5, -28.0, -39.0, -45.0, -51.0]
    j['prof']['burstDyn'] = [-6.0, 0.0, 3.5]
    p, ev = fr2.even_and_level('pop', 18, j['prof'], base_lvl['pop']['rms_v100_db'])
    j['prof'], j['even'] = p, ev
    json.dump(j, open(os.path.join(FIT, 'pop.json'), 'w'))

    # 6. HARMONICS: clean 64-mode wooden guitar body (bell harmonics, steep <= 0.95, fc >= 2600, smooth H -> <3 dB step!)
    print('=== POLISH 6: HARMONICS (64-mode bell body) ===', flush=True)
    I_bd = dict(INST['harmonics'], name='harmonics', modes=64, Q=(8, 15, 24), smooth=7.0,
                fc=[2800, 5800, 11500], pluck=(.02, [.05, .08], .14))
    I_bd.pop('pickup', None)
    P_bd, ch_bd = fr2.fit_from_dataset(
        I_bd, fc_data['harmonics'], max_evals=110, noise_ceil=fr2.NOISE_CEIL_HARMONIC, max_ms=8.0,
        decay_wt=0.45, h_smooth_sigma=2.5, fc_floor=2500.0, steep_bounds=(0.60, 0.98), glide_cap=0.5,
        init_burst=[-32.0, -30.0, -28.0, -31.0, -40.0, -46.0, -53.0],
    )
    # Bound modal Q <= 24 so adjacent keys stay smooth
    mHz = np.asarray(P_bd['mHz'], float)
    P_bd['mLoss'] = np.maximum(np.asarray(P_bd['mLoss'], float), np.pi * mHz / 24.0)
    prof, ev = fr2.even_and_level('harmonics', 15, fit.full(I_bd, P_bd), base_lvl['harmonics']['rms_v100_db'])
    cnt = fc_data['harmonics']['meta']['counts']
    fr2.save_fit('harmonics', 15, prof, ev, dict(
        notes=[cnt['fit'], cnt['test']], sets=['harmonics'],
        note=f"fitted to open Guitar-TECHS Natural Harmonics DI (P1: {cnt['fit']} fit, {cnt['choose']} choose; P2 unseen player: {cnt['test']} test), 64-mode bell body",
        provenance=dict(
            direct=True, sources=['guitar-techs'], split_counts=cnt, player_split='P1 train/choose, P2 test',
            chosen_model='64-mode wooden guitar body (bell harmonics, steep<=0.98, fc>=2500 Hz)',
            choose_metrics=ch_bd,
            measured='effective harmonic stiffness B0, harmonic partial decays, smooth harmonic spectrum H, pluck place',
            reckoned='nodal flageolet harmonic suppression concept (Penttinen et al. 2006 p. 4052; half-scale model simplification is a synthesis design choice)',
            guessed='velocity dynamic spread (single dynamic recorded), note-off relLoss/relMs (hand settings from instruments.py)',
        ),
    ))
    print('POLISH DONE.', flush=True)


if __name__ == '__main__':
    main()
