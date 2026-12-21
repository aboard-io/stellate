"""An S88VOX4 card read into its parts and written again (the layout: src/stellate88/PlayerNet.h Vox4Model)."""
import struct
import numpy as np

def read(path):
    b = open(path, 'rb').read(); assert b[:7] == b'S88VOX4'
    h = list(struct.unpack('<16H', b[8:40])); at = [40]
    def f(n): v = np.frombuffer(b, '<f4', n, at[0]).copy(); at[0] += 4 * n; return v
    def q(r, c):
        s = struct.unpack_from('<f', b, at[0])[0]; at[0] += 4
        v = np.frombuffer(b, 'i1', r * c, at[0]).reshape(r, c).astype(np.float32) * s; at[0] += r * c; return v
    ver, role, pd, enc, proj, nconv, k, din, dhid, layers, out, nh, nn, spk, rate, flags = h
    m = [('f', f(nh)), ('f', f(nn)), ('f', f(spk))]
    for l in range(nconv): m += [('q', q(enc, k * (pd if l == 0 else enc))), ('f', f(enc))]
    m += [('q', q(proj, enc)), ('f', f(proj)), ('q', q(1, enc)), ('f', f(1))]
    wih0 = len(m)
    for l in range(layers):
        for g in range(3): m += [('q', q(dhid, din if l == 0 else dhid)), ('q', q(dhid, dhid)), ('f', f(dhid))]
    wout = len(m); m += [('q', q(out, dhid)), ('f', f(out)), ('f', f(out)), ('f', f(out))]
    assert at[0] == len(b), (at[0], len(b))
    return b[:40], h, m, wih0, wout

def write(path, head, m):
    b = bytearray(head)
    for kind, v in m:
        if kind == 'f': b += v.astype('<f4').tobytes(); continue
        s = max(float(np.abs(v).max()) / 127, 1e-9)
        b += struct.pack('<f', s) + np.clip(np.round(v / s), -127, 127).astype('i1').tobytes()
    open(path, 'wb').write(b)
