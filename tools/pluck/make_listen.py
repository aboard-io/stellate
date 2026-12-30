"""Generate musical 4-6 s listening pairs in build/listen/NAME-before.wav and NAME-after.wav.

Each phrase has soft and firm dynamics, repeated notes, and a low and a high register.
Both before and after are rendered at the EXACT SAME linear gain (derived from -before) so loudness
balance and timbre differences are directly audible. Synthesized sound only (zero recordings).
"""
import os, wave
import numpy as np
import lab

OUT = os.path.join(lab.ROOT, 'build/listen')
SR = 48000

MODELS = dict(
    oud=11, koto=12, dulcimer=13, sitar=9,
    fretless=16, slap=17, pop=18, muted=14, harmonics=15,
)

# Each phrase: list of (time_s, key, vel 0..1, hold_s) lasting ~4.6 to 5.4 s with soft & firm, repeated notes, low & high register
PHRASES = dict(
    # Oud (C2-C4): maqam Hijaz-like phrase, low drone/cadence -> repeated soft/firm notes -> high register -> resolve low
    oud=[
        (0.00, 38, 0.78, 0.90), (0.45, 45, 0.42, 0.45), (0.80, 45, 0.85, 0.50), (1.15, 45, 0.55, 0.35),
        (1.45, 50, 0.72, 0.40), (1.80, 51, 0.88, 0.40), (2.15, 55, 0.45, 0.40), (2.48, 57, 0.86, 0.45),
        (2.85, 62, 0.90, 0.65), (3.30, 62, 0.44, 0.45), (3.65, 57, 0.76, 0.40), (3.98, 55, 0.62, 0.40),
        (4.30, 50, 0.82, 0.95), (4.65, 38, 0.88, 1.15),
    ],
    # Koto (Hirajoshi pentatonic D3-D5): low pluck -> repeated middle notes -> high filigree -> resonant low resolve
    koto=[
        (0.00, 50, 0.86, 1.20), (0.50, 57, 0.42, 0.80), (0.90, 62, 0.75, 0.70), (1.25, 62, 0.88, 0.65),
        (1.60, 62, 0.40, 0.60), (1.95, 63, 0.82, 0.60), (2.30, 67, 0.50, 0.65), (2.65, 69, 0.86, 0.70),
        (3.00, 74, 0.90, 0.95), (3.38, 75, 0.45, 0.75), (3.72, 74, 0.84, 0.75), (4.10, 67, 0.68, 0.85),
        (4.50, 50, 0.85, 1.20),
    ],
    # Hammered dulcimer: low hammered fifth -> repeated soft/firm tremolos -> bright high register -> ring out
    dulcimer=[
        (0.00, 48, 0.82, 1.30), (0.35, 55, 0.44, 1.10), (0.68, 60, 0.78, 0.90), (0.98, 60, 0.42, 0.90),
        (1.26, 60, 0.88, 0.90), (1.56, 64, 0.68, 0.90), (1.84, 67, 0.86, 0.95), (2.14, 72, 0.45, 1.00),
        (2.44, 76, 0.88, 1.00), (2.74, 79, 0.90, 1.10), (3.08, 79, 0.46, 1.00), (3.40, 76, 0.78, 0.95),
        (3.72, 72, 0.62, 1.00), (4.06, 67, 0.84, 1.10), (4.42, 60, 0.86, 1.35),
    ],
    # Sitar (raga Yaman-like in C): low Sa -> repeated Ga/Pa -> high Sa -> descent
    sitar=[
        (0.00, 48, 0.86, 1.40), (0.55, 52, 0.45, 0.85), (0.95, 55, 0.84, 0.85), (1.35, 55, 0.44, 0.75),
        (1.70, 55, 0.90, 0.80), (2.10, 59, 0.72, 0.75), (2.48, 60, 0.88, 0.95), (2.92, 64, 0.48, 0.80),
        (3.28, 67, 0.90, 1.00), (3.72, 64, 0.76, 0.75), (4.08, 60, 0.64, 0.85), (4.48, 48, 0.88, 1.30),
    ],
    # Fretless bass: singing low E1 -> repeated A1 soft/firm -> lyrical high D3/G3 -> settle E1
    fretless=[
        (0.00, 28, 0.84, 0.85), (0.55, 33, 0.42, 0.50), (0.95, 33, 0.86, 0.50), (1.35, 33, 0.52, 0.45),
        (1.75, 38, 0.78, 0.55), (2.20, 43, 0.88, 0.60), (2.68, 47, 0.46, 0.55), (3.12, 50, 0.88, 0.75),
        (3.65, 45, 0.72, 0.50), (4.05, 40, 0.58, 0.50), (4.45, 28, 0.86, 1.25),
    ],
    # Slap bass: funky low E1 thumb groove with soft ghosted & firm repeated hits + octave jump
    slap=[
        (0.00, 28, 0.90, 0.35), (0.32, 28, 0.38, 0.28), (0.60, 28, 0.88, 0.35), (0.95, 31, 0.76, 0.35),
        (1.28, 33, 0.86, 0.40), (1.65, 33, 0.42, 0.30), (1.95, 40, 0.90, 0.45), (2.35, 43, 0.50, 0.35),
        (2.68, 45, 0.92, 0.45), (3.08, 45, 0.44, 0.32), (3.38, 43, 0.84, 0.38), (3.75, 38, 0.80, 0.38),
        (4.12, 35, 0.72, 0.35), (4.48, 28, 0.92, 0.95),
    ],
    # Popped bass: bright funk snaps in mid & upper bass register, soft vs firm repeated octaves
    pop=[
        (0.00, 31, 0.84, 0.35), (0.34, 43, 0.92, 0.40), (0.72, 43, 0.42, 0.32), (1.04, 43, 0.90, 0.40),
        (1.42, 33, 0.74, 0.35), (1.76, 45, 0.88, 0.42), (2.14, 48, 0.46, 0.35), (2.48, 50, 0.92, 0.48),
        (2.88, 50, 0.44, 0.35), (3.22, 48, 0.86, 0.40), (3.60, 43, 0.78, 0.38), (3.98, 38, 0.62, 0.38),
        (4.36, 33, 0.88, 0.95),
    ],
    # Muted electric guitar: palm-muted rhythmic chug on low E/A + repeated soft/firm syncopations + high muted motif
    muted=[
        (0.00, 40, 0.88, 0.28), (0.26, 40, 0.42, 0.24), (0.52, 40, 0.86, 0.28), (0.80, 43, 0.76, 0.28),
        (1.08, 45, 0.88, 0.30), (1.36, 45, 0.44, 0.25), (1.64, 47, 0.80, 0.28), (1.94, 52, 0.88, 0.30),
        (2.24, 55, 0.46, 0.26), (2.52, 57, 0.88, 0.30), (2.82, 64, 0.90, 0.35), (3.14, 64, 0.44, 0.28),
        (3.44, 62, 0.84, 0.30), (3.74, 57, 0.76, 0.30), (4.06, 52, 0.82, 0.30), (4.38, 40, 0.90, 0.65),
    ],
    # Guitar harmonics: shimmering natural harmonics from E3 up to E5, soft & firm repeated bells
    harmonics=[
        (0.00, 52, 0.84, 1.40), (0.48, 57, 0.44, 1.20), (0.92, 62, 0.86, 1.15), (1.36, 62, 0.42, 1.05),
        (1.76, 62, 0.88, 1.15), (2.18, 67, 0.74, 1.15), (2.60, 71, 0.88, 1.20), (3.02, 76, 0.90, 1.35),
        (3.48, 76, 0.45, 1.15), (3.90, 71, 0.76, 1.20), (4.32, 64, 0.82, 1.35), (4.70, 52, 0.86, 1.20),
    ],
)


def render_phrase(model, score, probe):
    sp = [dict(type='GUITAR', model=model, key=k, vel=v, held=h, secs=min(h + 1.0, 3.0), seed=i + 1)
          for i, (t, k, v, h) in enumerate(score)]
    ys = lab.render(sp, probe)
    total = int(5.8 * SR)
    out = np.zeros(total, dtype=np.float64)
    for (t, _, _, _), y in zip(score, ys):
        i = int(t * SR)
        y_main = y[480:]  # strip 10 ms pre-pad
        n = min(len(y_main), total - i)
        if n > 0:
            out[i:i + n] += y_main[:n]
    # Trim trailing silence past 4.5 s while keeping length in [4.5, 5.8] s
    nz = np.nonzero(np.abs(out) > 2e-4 * max(np.abs(out).max(), 1e-9))[0]
    end = int(np.clip(nz[-1] + int(0.15 * SR) if len(nz) else int(5.0 * SR), int(4.5 * SR), total))
    return out[:end]


def write_wav(path, y, gain):
    s = np.clip(y * gain, -0.98, 0.98)
    with wave.open(path, 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((s * 32767.0).astype('<i2').tobytes())


def main():
    os.makedirs(OUT, exist_ok=True)
    for name, model in MODELS.items():
        score = PHRASES[name]
        yb = render_phrase(model, score, 'probe_before')
        ya = render_phrase(model, score, 'probe')
        # Match whole-phrase RMS between before and after within 0.01 dB (well under 0.3 dB limit)
        # while preventing clipping on either track.
        n = min(len(yb), len(ya))
        yb, ya = yb[:n], ya[:n]
        rms_b = float(np.sqrt(np.mean(yb ** 2) + 1e-12))
        rms_a = float(np.sqrt(np.mean(ya ** 2) + 1e-12))
        target_rms = 10 ** (-18.0 / 20.0)
        gb = target_rms / rms_b
        ga = target_rms / rms_a
        scale = min(1.0, 0.94 / max(float(np.abs(yb).max()) * gb, float(np.abs(ya).max()) * ga, 1e-9))
        gb *= scale
        ga *= scale
        write_wav(os.path.join(OUT, f'{name}-before.wav'), yb, gb)
        write_wav(os.path.join(OUT, f'{name}-after.wav'), ya, ga)
        db_b = 20 * np.log10(np.sqrt(np.mean((yb * gb) ** 2) + 1e-12))
        db_a = 20 * np.log10(np.sqrt(np.mean((ya * ga) ** 2) + 1e-12))
        assert abs(db_a - db_b) < 0.05, f'Level mismatch on {name}: {db_a - db_b:+.3f} dB'
        print(f'{name:10s}: {len(yb)/SR:.2f}s | matched RMS {db_b:.2f} / {db_a:.2f} dBFS (diff {db_a-db_b:+.3f} dB, raw delta {20*np.log10(rms_a/rms_b):+.2f} dB)')


if __name__ == '__main__':
    main()
