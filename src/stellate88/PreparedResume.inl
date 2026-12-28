// Included by PreparedStrings.cpp inside s88::prepared.
// Already in a hole when the paper arrives. Run the hammer alone through contact, then
// advance each unison by repeated squaring of the same bridge step as turnAll. No second
// wear event, attack noise or replay of the intervening seconds on the audio thread.
void Strings::resume(int key, float speed, double age) {
    if (key < LOW || key >= LOW + KEYS || !(speed > 0) || !std::isfinite(age)) return;
    String& q = k[key - LOW];
    if (q.held || ruin.none(key - LOW)) return;
    int samples = int(std::clamp(age, 0., 60.) * sr);
    strike(key, speed);
    for (Hammer& a : ham) if (a.key == key - LOW && !a.own) {
        while (samples && a.key >= 0) { rotate(q); meet(a); --samples; }
    }
    hush();
    if (!samples) return;
    q.bloomNow = 0;
    using C = std::complex<double>;
    for (int n = 0; n < q.P; ++n) {
        const C bridge(q.er[n], q.ei[n]);
        C step[STRINGS][STRINGS], z[STRINGS];
        for (int j = 0; j < q.S; ++j) {
            z[j] = C(q.zr[j][n], q.zi[j][n]);
            for (int i = 0; i < q.S; ++i)
                step[i][j] = (double(i == j) - bridge) * C(q.pr[j][n], q.pi[j][n]);
        }
        for (int left = samples; left; left >>= 1) {
            if (left & 1) {
                C v[STRINGS] = {};
                for (int i = 0; i < q.S; ++i) for (int j = 0; j < q.S; ++j) v[i] += step[i][j] * z[j];
                std::copy_n(v, q.S, z);
            }
            if (left == 1) break;
            C square[STRINGS][STRINGS] = {};
            for (int i = 0; i < q.S; ++i) for (int j = 0; j < q.S; ++j)
                for (int m = 0; m < q.S; ++m) square[i][j] += step[i][m] * step[m][j];
            for (int i = 0; i < q.S; ++i) std::copy_n(square[i], q.S, step[i]);
        }
        for (int g = 0; g < GROUPS; ++g) {
            if (g >= q.S && g < STRINGS) continue;
            C v;
            if (g < STRINGS) v = z[g];
            else {
                v = C(q.zr[g][n], q.zi[g][n]);
                C turn(q.pr[g][n], q.pi[g][n]);
                for (int left = samples; left; left >>= 1) { if (left & 1) v *= turn; turn *= turn; }
            }
            q.zr[g][n] = float(v.real()); q.zi[g][n] = float(v.imag());
        }
    }
}
