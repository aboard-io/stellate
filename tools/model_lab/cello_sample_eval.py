"""Evaluate the Stellate 88 cello model against local solo cello WAV recordings.

Zero third-party dependencies (stdlib only: wave, struct, cmath, math).
Never copies or commits audio. Reads local WAV files from <samples_dir> and compares
against <probe_raw> produced by `node tools/model_lab/cello_probe.mjs <dir>`.

Usage:
    python3 tools/model_lab/cello_sample_eval.py "<STR_Vc Arco Solo dir>" <probe.raw>
"""
from pathlib import Path
import cmath
import math
import statistics
import struct
import sys
import wave

SR = 48000
KEYS = list(range(36, 77))
SUBDIRS = ("STR_Vc Arc mf nv", "STR_Vc Arco p nv")


def read_wav_mono(path: Path) -> tuple[list[float], int]:
    with wave.open(str(path), "rb") as w:
        nch = w.getnchannels()
        sw = w.getsampwidth()
        sr = w.getframerate()
        raw = w.readframes(w.getnframes())
    if sw == 2:
        fmt = f"<{len(raw) // 2}h"
        vals = struct.unpack(fmt, raw)
        scale = 1.0 / 32768.0
    elif sw == 3:
        vals = []
        for i in range(0, len(raw), 3):
            b = raw[i:i + 3]
            v = int.from_bytes(b, "little", signed=True)
            vals.append(v)
        scale = 1.0 / 8388608.0
    elif sw == 4:
        fmt = f"<{len(raw) // 4}i"
        vals = struct.unpack(fmt, raw)
        scale = 1.0 / 2147483648.0
    elif sw == 1:
        vals = [b - 128 for b in raw]
        scale = 1.0 / 128.0
    else:
        return [], sr
    if nch == 1:
        return [v * scale for v in vals], sr
    out = []
    inv = scale / nch
    for i in range(0, len(vals) - nch + 1, nch):
        out.append(sum(vals[i:i + nch]) * inv)
    return out, sr


def resample_linear(x: list[float], src_sr: int, dst_sr: int) -> list[float]:
    if src_sr == dst_sr or not x:
        return x
    ratio = src_sr / dst_sr
    n_out = int(len(x) / ratio)
    last = len(x) - 1
    out = [0.0] * n_out
    for i in range(n_out):
        pos = i * ratio
        idx = int(pos)
        if idx >= last:
            out[i] = x[last]
        else:
            f = pos - idx
            out[i] = x[idx] + (x[idx + 1] - x[idx]) * f
    return out


def fft_mag(x: list[float], nfft: int) -> list[float]:
    """Iterative radix-2 Cooley-Tukey FFT magnitude (returns bins 0..nfft//2)."""
    a = [complex(v, 0.0) for v in x] + [0j] * (nfft - len(x))
    # Bit-reversal permutation
    j = 0
    for i in range(1, nfft):
        bit = nfft >> 1
        while j & bit:
            j ^= bit
            bit >>= 1
        j ^= bit
        if i < j:
            a[i], a[j] = a[j], a[i]
    length = 2
    while length <= nfft:
        half = length >> 1
        wlen = cmath.exp(-2j * math.pi / length)
        for i in range(0, nfft, length):
            w = 1.0 + 0j
            for k in range(half):
                u = a[i + k]
                v = a[i + k + half] * w
                a[i + k] = u + v
                a[i + k + half] = u - v
                w *= wlen
        length <<= 1
    return [abs(a[i]) for i in range(nfft // 2 + 1)]


def hann_window(x: list[float]) -> list[float]:
    n = len(x)
    if n <= 1:
        return x
    k = 2.0 * math.pi / (n - 1)
    return [x[i] * (0.5 - 0.5 * math.cos(k * i)) for i in range(n)]


def detect_pitch(x: list[float], sr: int) -> float | None:
    """Time-domain autocorrelation pitch detector covering MIDI 36..76."""
    start = min(len(x) // 4, 4000)
    seg = x[start:] if len(x) - start >= 4096 else x
    # Downsample by 4
    yd = seg[:12000:4]
    n = len(yd)
    if n < 600:
        return None
    mu = sum(yd) / n
    yd = [v - mu for v in yd]
    sr_d = sr / 4.0
    min_lag = int(sr_d / 750.0)
    max_lag = min(n // 2, int(sr_d / 55.0))
    if max_lag <= min_lag + 2:
        return None
    m = n - max_lag - 2
    if m < 100:
        return None
    e0 = sum(v * v for v in yd[:m])
    if e0 < 1e-6:
        return None
    ac = [0.0] * (max_lag + 2)
    for lag in range(min_lag - 1, max_lag + 1):
        s = 0.0
        for i in range(m):
            s += yd[i] * yd[i + lag]
        ac[lag] = s
    peaks = []
    mx = 0.0
    for lag in range(min_lag, max_lag):
        if ac[lag] > ac[lag - 1] and ac[lag] >= ac[lag + 1]:
            peaks.append(lag)
            if ac[lag] > mx:
                mx = ac[lag]
    if not peaks or mx < 0.45 * e0:
        return None
    p = next(lg for lg in peaks if ac[lg] > 0.88 * mx)
    denom = ac[p - 1] + ac[p + 1] - 2.0 * ac[p]
    frac = 0.5 * (ac[p - 1] - ac[p + 1]) / denom if abs(denom) > 1e-12 else 0.0
    return sr_d / (p + frac)


def measure_metrics(x: list[float], expected_hz: float | None = None, trim: bool = True):
    if len(x) < 19800:
        return None
    peak = max(abs(v) for v in x)
    if peak < 1e-5:
        return None
    if trim:
        thresh = 0.05 * peak
        start = 0
        for i, v in enumerate(x):
            if abs(v) > thresh:
                start = i
                break
        if start > 0 and len(x) - start >= 19800:
            x = x[start:]
    steady = x[10000:18192]  # 8192 samples (170.7 ms)
    nfft = 16384
    spec = fft_mag(hann_window(steady), nfft)
    bin_hz = SR / nfft

    tot_lo, tot_hi = int(50 / bin_hz), int(12000 / bin_hz)
    b_lo, b_hi = int(1300 / bin_hz), int(1800 / bin_hz)
    tot_pow = sum(spec[i] * spec[i] for i in range(tot_lo, tot_hi + 1)) + 1e-18
    band_pow = sum(spec[i] * spec[i] for i in range(b_lo, b_hi + 1))
    band_db = 10.0 * math.log10(max(band_pow / tot_pow, 1e-9))

    hz = detect_pitch(x[10000:19800], SR)
    if hz is None:
        if expected_hz is None:
            return None
        hz = expected_hz
    ref_hz = expected_hz if expected_hz is not None else hz
    cents = 1200.0 * math.log2(hz / ref_hz) if expected_hz is not None else 0.0

    harms = []
    for h in range(1, 13):
        fc = h * ref_hz
        hw = max(8.0, 0.03 * fc)
        i0 = max(1, int((fc - hw) / bin_hz))
        i1 = min(len(spec) - 1, int((fc + hw) / bin_hz))
        harms.append(max(spec[i0:i1 + 1]) if i1 >= i0 else 1e-9)
    hmx = max(harms) + 1e-12
    hdb = [20.0 * math.log10(max(v / hmx, 1e-4)) for v in harms]
    base = sum(hdb[:4]) / 4.0
    hdb_rel = [v - base for v in hdb]

    rms_atk = math.sqrt(sum(v * v for v in x[:3000]) / 3000.0)
    rms_sus = math.sqrt(sum(v * v for v in x[7000:10000]) / 3000.0) + 1e-9
    return {
        "hz": hz,
        "midi": 69.0 + 12.0 * math.log2(hz / 440.0),
        "cents": cents,
        "band_db": band_db,
        "harms": hdb_rel,
        "atk_ratio": rms_atk / rms_sus,
    }


def load_real_samples(samples_dir: Path):
    by_key = {k: [] for k in KEYS}
    found = 0
    for sub in SUBDIRS:
        d = samples_dir / sub
        if not d.exists():
            continue
        for wav in sorted(d.glob("*.wav")):
            mono, sr = read_wav_mono(wav)
            if not mono:
                continue
            if sr != SR:
                mono = resample_linear(mono, sr, SR)
            m = measure_metrics(mono, trim=True)
            if m is None:
                continue
            k = int(round(m["midi"]))
            if 36 <= k <= 76:
                by_key[k].append(m)
                found += 1
    return by_key, found


def load_probe(probe_path: Path):
    data = probe_path.read_bytes()
    floats = struct.unpack(f"<{len(data) // 4}f", data)
    stride = 20480
    by_key = {}
    for i, k in enumerate(KEYS):
        exp_hz = 440.0 * 2.0 ** ((k - 69) / 12.0)
        ms = []
        for v in range(2):
            off = (i * 2 + v) * stride
            seg = list(floats[off:off + stride])
            m = measure_metrics(seg, expected_hz=exp_hz, trim=False)
            if m is not None:
                ms.append(m)
        by_key[k] = ms
    return by_key


def main():
    if len(sys.argv) < 3:
        print(__doc__.strip())
        sys.exit(2)
    samples_dir = Path(sys.argv[1])
    probe_path = Path(sys.argv[2])

    real, count = load_real_samples(samples_dir)
    eng = load_probe(probe_path)

    print(f"Loaded {count} local solo cello reference WAVs across "
          f"{sum(1 for v in real.values() if v)} keys")

    def avg_field(d, lo, hi, field):
        vals = [m[field] for k in range(lo, hi + 1) for m in d.get(k, [])]
        return sum(vals) / len(vals) if vals else float("nan")

    print("\n1.3-1.8 kHz energy share (dB rel. total):")
    for label, lo, hi in [("Low  (MIDI 36-52)", 36, 52), ("Mid  (MIDI 53-64)", 53, 64), ("High (MIDI 65-76)", 65, 76)]:
        re_v = avg_field(real, lo, hi, "band_db")
        en_v = avg_field(eng, lo, hi, "band_db")
        print(f"  {label}: engine {en_v:6.2f} dB  |  real {re_v:6.2f} dB  |  diff {en_v - re_v:+6.2f} dB")

    errs = []
    h_diffs = [[] for _ in range(12)]
    for k in KEYS:
        rk = real.get(k, [])
        if not rk or not eng.get(k):
            continue
        r_med = [statistics.median(m["harms"][h] for m in rk) for h in range(12)]
        e_mean = [sum(m["harms"][h] for m in eng[k]) / len(eng[k]) for h in range(12)]
        diff = [e_mean[h] - r_med[h] for h in range(12)]
        errs.append(sum(abs(d) for d in diff) / 12.0)
        for h in range(12):
            h_diffs[h].append(diff[h])
    if errs:
        print(f"\nHarmonic 1..12 MAE vs local solo cello ({len(errs)} matched keys): {sum(errs) / len(errs):.2f} dB")
        mean_diff = [sum(hd) / len(hd) for hd in h_diffs]
        print("  Mean error by harmonic (eng - real, dB):")
        print("   " + " ".join(f"H{i+1}:{d:+5.1f}" for i, d in enumerate(mean_diff)))

    print("\nAttack RMS ratio (0..62.5 ms / 145..208 ms):")
    for label, lo, hi in [("Low  (MIDI 36-52)", 36, 52), ("All  (MIDI 36-76)", 36, 76)]:
        print(f"  {label}: engine {avg_field(eng, lo, hi, 'atk_ratio'):.3f}  |  real {avg_field(real, lo, hi, 'atk_ratio'):.3f}")

    cents_vals = [m["cents"] for k in KEYS for m in eng.get(k, [])]
    max_abs = max(abs(c) for c in cents_vals)
    mean_c = sum(cents_vals) / len(cents_vals)
    print(f"\nEngine pitch accuracy (MIDI 36-76): mean {mean_c:+.2f} cents, max |err| {max_abs:.2f} cents")
    worst = sorted(((k, sum(m["cents"] for m in eng[k]) / len(eng[k])) for k in KEYS if eng.get(k)),
                   key=lambda t: abs(t[1]), reverse=True)[:5]
    print("  Worst keys: " + ", ".join(f"MIDI {k}:{c:+.1f}c" for k, c in worst))


if __name__ == "__main__":
    main()
