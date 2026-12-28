// The sums of PreparedRuin.h. Taken in by PreparedStrings.cpp, at its end, and by nothing else.
namespace s88 {
namespace prepared {
namespace {
inline float tiny(float x) { return std::fabs(x) < 1e-20f ? 0.f : x; }
inline float some(uint32_t x) { x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu; x ^= x >> 16; return float(x >> 8) * (1.f / 16777216.f); }
}
static_assert(Ruin::MANY == KEYS);

void Ruin::provision(Strings& s) {
    size_t size = 0;
    for (const auto& q : s.k) size += size_t(q.P) * Strings::GROUPS * 3;
    mem.assign(size, 0.f);
    float* m = mem.data();
    for (int i = 0; i < KEYS; ++i) {
        const auto& q = s.k[i];
        const size_t n = size_t(q.P) * Strings::GROUPS;
        turn[i] = m; m += n; baseR[i] = m; m += n; baseI[i] = m; m += n;
        for (int g = 0; g < Strings::GROUPS; ++g) for (int p = 0; p < q.P; ++p) { const float a = q.br[g][p], b = q.bi[g][p]; turn[i][g * q.P + p] = std::atan2(b, a); baseR[i][g * q.P + p] = a; baseI[i][g * q.P + p] = b; }
        now[i] = Worn {}; left[i] = q.S;
    }
    lowK = float(1 - s88m::exp(-2 * PI * 210 / s.sr));
    bangFall = float(s88m::exp(-1.0 / (0.00045 * s.sr))); // crisp ~0.45 ms mechanical bridge step release
    crack = 0;
    reset();
}
void Ruin::reset() {
    for (Whip& a : whips) a = {};
    count = 0;
    fragActive = false;
    bang = clap = low[0] = low[1] = 0;
    plateImpulse = fragments = 0;
    leap = ticks = 0;
}

// each string's partials turn as much slower or faster as it has gone out of tune; what swings sideways goes with their mean
void Ruin::retune(Strings& s, int i) {
    auto& q = s.k[i];
    if (q.shared) s.wake(q);
    float mean = 0;
    for (int j = 0; j < q.S; ++j) if (!gone(i, j)) mean += now[i].cents[j] / float(std::max(1, left[i]));
    for (int g = 0; g < Strings::GROUPS; ++g) {
        if (g < STRINGS && (g >= q.S || gone(i, g))) continue;
        const float by = s88m::exp2((g < STRINGS ? now[i].cents[g] : mean) / 1200);
        // The original coefficients must come back bit for bit after
        // a mend or a restart. Rotate by the change in phase only.
        for (int n = 0; n < q.P; ++n) {
            const int p = g * q.P + n;
            const float r = baseR[i][p], im = baseI[i][p];
            if (by == 1) { q.br[g][n] = r; q.bi[g][n] = im; continue; }
            const float a = std::min(turn[i][p] * by, 3.f) - turn[i][p];
            const float c = s88m::cos(a), sn = s88m::sin(a);
            q.br[g][n] = r * c - im * sn; q.bi[g][n] = r * sn + im * c;
        }
    }
}
void Ruin::worn(Strings& s, int key, const Worn& w) {
    const int i = key - LOW;
    if (i < 0 || i >= KEYS || mem.empty() || now[i] == w) return;
    const Worn was = now[i];
    now[i] = w; hurt = true;
    left[i] = 0;
    for (int j = 0; j < s.k[i].S; ++j) left[i] += !gone(i, j);
    if (was.cents[0] != w.cents[0] || was.cents[1] != w.cents[1] || was.cents[2] != w.cents[2] || was.gone != w.gone) { retune(s, i); s.turns(s.k[i]); }
    if (was.over != w.over || was.at != w.at) wires(s, i);
}
void Ruin::wires(Strings& s, int i) {
    const int object = -100 - i;
    for (auto& p : s.part) if (p.n && p.object == object) { const int on = s.ports[p.first].key; p.n = 0; s.leans(on); }
    const int next = i + now[i].over;
    if (!now[i].over || next < 0 || next >= KEYS) return;
    int many = 0;
    for (const auto& p : s.part) many += p.n && p.object <= -100;
    auto* p = many < (s.listen == 2 ? 2 : WIRES) ? s.spare() : nullptr;
    if (!p) return;
    const Made& made = MADE[WIRE];
    p->object = object; p->what = WIRE; p->x = now[i].at;
    // Resting loose-wire mass from the snapped string's own mass (~30% draped on neighbour)
    const double wireKg = std::clamp(double(held(s, LOW + i).grams) * 0.30 * 1e-3, 0.0005, 0.08);
    p->kg = wireKg; p->turn = made.turn * (wireKg / made.kg); p->k = made.k; p->back = made.back; p->spring = made.spring; p->drag = made.drag;
    const int S = s.k[next].S;
    // Under a heavy load only the closest unison catches the loose end.
    const int first = s.compact() && now[i].over < 0 ? S - 1 : 0;
    for (int j = first; j < (s.compact() ? first + 1 : S); ++j) s.port(*p, next, j, std::clamp(now[i].at, 0.05f, 0.95f), float(made.wide), (float(j) - float(S - 1) / 2) * float(APART[next >= 41 - LOW]));
    s.ready(*p); s.leans(next);
}

void Ruin::schedule(const Pending& p) {
    if (count == int(sizeof pending / sizeof *pending)) return;
    // Earliest at the back. Preserve contact order within each sample.
    int i = count++;
    while (i && pending[i-1].at <= p.at) { pending[i] = pending[i-1]; --i; }
    pending[i] = p;
}
void Ruin::snap(Strings& s, int key, int one, uint32_t n, float preCents, float breakAt, int when, const Worn& after) {
    const int i = key - LOW;
    if (i < 0 || i >= KEYS || mem.empty() || one < 0 || one >= s.k[i].S || gone(i, one)) return;
    const Pending ps { when, i, one, preCents, std::clamp(breakAt, 0.02f, 0.98f), 0, n, after };
    if (when > 0) schedule(ps);
    else fireSnap(s, ps);
}
int Ruin::fireDue(Strings& s, int into) {
    while (count && pending[count-1].at <= into) {
        const Pending& p = pending[--count];
        if (p.one >= 0) fireSnap(s, p);
        else if (p.one == CRACK) cracked(s, std::max(crack, p.amount));
        else tap(s, p.amount, 0, p.key);
    }
    return count ? pending[count-1].at : -1;
}

void Ruin::fireSnap(Strings& s, const Pending& ps) {
    const int i = ps.key, one = ps.one;
    Worn after = ps.after;
    after.gone = uint8_t(now[i].gone | (1 << one));
    auto& q = s.k[i];
    s.wake(q); q.act = q.P;
    // ONE stored elastic strain energy budget U = T^2 L / (2 EA) using actual pre-break tension T = T0 * 2^(preCents/600)
    const double tRatio = s88m::exp2(double(ps.preCents) / 600.0);
    const Held h0 = held(s, LOW + i);
    const float U = std::max(1e-4f, h0.joules * float(tRatio * tRatio));
    const float rootU = std::sqrt(U);
    // The wire leaves the bridge at the downbearing angle. Releasing
    // its tension unloads both the bridge and the plate. The axial
    // reaction at each bearing lasts for the round trip along its end.
    const float vertical = float(q.o.key.T * tRatio * 0.0348995); // sin(2 degrees)
    ringPlate(rootU * std::sqrt(0.15f));
    const float rootFrag = rootU * std::sqrt(0.10f);
    s.ring = 1.5;

    // Two clamped-free fragments from actual break point x_b: L1 = x_b * L (pin), L2 = (1 - x_b) * L (bridge)
    const double c = 2 * q.o.key.L * q.o.f0, cL = std::max(500.0, c * std::sqrt(std::max(20.0, double(q.o.key.esT))));
    const double L1 = double(ps.breakAt) * q.o.key.L;
    const double L2 = q.o.key.L - L1;
    const float bridgeWait = std::clamp(float((L2 / cL) * s.sr), 1.f, float(0.0025 * s.sr));

    // Clamped-free cantilever flexural eigenvalues beta_n (exact Euler-Bernoulli for m<6, asymptotic (m+0.5)*pi for m>=6)
    static constexpr double BETA[6] = { 1.875104, 4.694091, 7.854757, 10.995541, 14.137165, 17.278760 };
    const double fFlexBase = q.o.f0 * std::sqrt(std::max(1e-6, double(q.o.key.B)));
    const double Lfrac[2] = { q.o.key.L / L1, q.o.key.L / L2 };

    Whip* slot = &whips[0];
    for (Whip& a : whips) if (a.key < 0) { slot = &a; break; }
    *slot = Whip {};
    slot->key = i; slot->s = one;
    // Vertical downbearing T*sin(2 deg) release arrives at bridge after L2 / cL (~0.2-1.2 ms)
    slot->bridgeWait = bridgeWait;
    // The bridge loses the static downbearing once. The pulse lasts
    // until the return from the free end, twice the one-way travel time.
    // Integrate the pulse in samples. The discrete exponential must
    // deliver the same impulse at all rates. Reserve at most 15% of U
    // for the bearing (plate 15%, flexure 10%, recoil 60%).
    const float duration = float(2 * L2 / cL);
    const float bridgeKg = 0.001f * h0.grams * 0.5f;
    const float impulse = std::min(vertical * duration, std::sqrt(2 * bridgeKg * 0.15f * U));
    slot->release = float(s88m::exp(-1.0 / (duration * s.sr)));
    slot->bridgeStep = impulse * float(s.sr) * (1 - slot->release);
    // Neither bearing sees the per-key voicing boost used to balance
    // the hammers. Use the bridge pressure reference in PreparedPiano.
    constexpr float pickup = 1.f / 96;
    // Same structural pickup as a jolt of the frame. The per-key
    // hammer path deliberately removes the low bank below C2.
    const auto& bridge = s.k[46 - LOW].o;
    slot->boardScale = float(bridge.board * bridge.gain);
    for (int f = 0; f < 2; ++f) {
        const double invL2 = Lfrac[f] * Lfrac[f];
        // Start from the lowest audible Euler-Bernoulli flexural mode (>= 60 Hz) so long bass fragments excite real metallic modes
        int m0 = 0;
        while (m0 < 40) {
            const double bPi = m0 < 6 ? BETA[m0] / PI : (double(m0) + 0.5);
            if (fFlexBase * bPi * bPi * invL2 >= 60.0) break;
            ++m0;
        }
        for (int k = 0; k < 6; ++k) {
            // One actual bending mode per octave. Frequency rises
            // quadratically with order. Use each eigenvalue only once.
            const int m = std::max(m0 + k, int((m0 + .5) * s88m::exp2(.5 * k))), idx = f * 6 + k;
            const double bPi = m < 6 ? BETA[m] / PI : (double(m) + 0.5);
            // Exact clamped-free cantilever frequency f_{f,m} = f0 * sqrt(B) * (beta_m/pi)^2 * (L/L_f)^2
            const double hz = fFlexBase * bPi * bPi * invL2;
            if (hz < 45.0 || hz > 0.43 * s.sr) { slot->c[idx] = 0; slot->sn[idx] = 0; continue; }
            // The steel still has internal loss, and the wrapping
            // and air drag of the original string remain after unloading.
            const double omega = 2 * PI * hz;
            const double gamma = q.o.key.sigma + q.o.key.eps + q.o.key.b3 * omega * omega +
                                 PI * hz * stuff::loss(stuff::SPRING_STEEL, float(hz));
            const double w = 2.0 * PI * hz / s.sr, r = s88m::exp(-gamma / s.sr);
            slot->c[idx] = float(r * s88m::cos(w));
            slot->sn[idx] = float(r * s88m::sin(w));
            // A tip-normalised cantilever has modal mass m/4.
            // Its clamp shear is EI beta^3 / L^3 times tip excursion
            // (the root third derivative contributes the factor below).
            const double kg = .001 * h0.grams / Lfrac[f];
            const double beta = bPi * PI;
            const double ratio = m == 0 ? .7341 : m == 1 ? 1.0185 : 1;
            // Same radiation corner as the tensioned string. The
            // stress release has a finite travel time along this end.
            const double corner = q.o.key.radHz / hz;
            const double travel = omega * (f ? L2 : L1) / cL;
            const double response = 1 / std::sqrt((1 + corner*corner*corner*corner) * (1 + travel*travel));
            // A uniform release projects onto this mode as 2*ratio/beta.
            // Energy divides by length, then between the two transverse
            // planes. Omitting inaudible modes does not redistribute it.
            const double fraction = 2 * ratio / beta / std::sqrt(2 * Lfrac[f]);
            const double reaction = ratio * std::sqrt(8 * kg) * omega / beta;
            slot->re[idx] = float(rootFrag * fraction * reaction * pickup * response);
        }
    }
    fragActive = true;
    worn(s, LOW + i, after);

    // The other strings take the impulse through the shared bridge.
    // Setting equal displacements directly would put energy proportional
    // to m*w² into each partial, especially high up the scale.
    for (auto& p : s.part) if (p.n && !p.both) {
        const int far = std::abs(s.ports[p.first].key - i); if (far > 6) continue;
        if (!p.moves) { p.moves = true; s.settle(p); }
        const double up = 1.6 * rootU * (1 - far / 7.0) / (1 + p.kg / 0.012);
        p.v += up; p.va += up * 15 * (p.object & 1 ? 1 : -1);
    }
}
Ruin::Held Ruin::held(const Strings& s, int key) {
    const auto& o = s.k[std::clamp(key - LOW, 0, KEYS - 1)].o; const double c = 2 * o.key.L * o.f0, st = std::max(20.0, double(o.key.esT));
    return { float(o.key.T * o.key.L / (2 * st)), float(100 * c / std::sqrt(st)), float(1000 * o.key.T / (c * c) * o.key.L), float(100 * o.key.L),
             float(o.key.B * o.key.T * o.key.L * o.key.L / (PI * PI)) }; // EI from the same inharmonicity as the flexural modes
}
float Ruin::push(Strings& s, float& board) {
    float out = 0;
    if (bang > 1e-4f) { out = bang; board += out * bangs; bang *= bangFall; if (bang < 1e-4f) bang = 0; }
    fragments = 0;
    if (!fragActive) return out;
    bool any = false;
    for (Whip& w : whips) if (w.key >= 0) {
        auto& q = s.k[w.key];
        // Sample-accurate bridge unloading arrival (L2 / cL): sudden loss of intact string tension
        if (w.bridgeWait > 0) {
            w.bridgeWait -= 1.f;
            if (w.bridgeWait <= 0) {
                // Kill intact tensioned modes immediately once unloading wave crosses the string (no intact bass hum!)
                std::fill_n(q.zr[w.s], q.P, 0.f); std::fill_n(q.zi[w.s], q.P, 0.f);
                std::fill_n(q.pr[w.s], q.P, 0.f); std::fill_n(q.pi[w.s], q.P, 0.f);
            }
        } else if (w.bridgeStep > 0) {
            out += w.bridgeStep;
            board += w.bridgeStep * w.boardScale;
            w.bridgeStep *= w.release;
            if (w.bridgeStep < 1e-4f) w.bridgeStep = 0;
        }
        // Advance the two clamped-free fragments' real cantilever flexural modes at sample rate
        float sum = 0, mag = 0;
        for (int idx = 0; idx < FRAG_MODES; ++idx) {
            const float re = w.re[idx], im = w.im[idx], c = w.c[idx], sn = w.sn[idx];
            if (c == 0 && sn == 0) continue;
            const float nr = re * c - im * sn, ni = re * sn + im * c;
            w.re[idx] = tiny(nr); w.im[idx] = tiny(ni);
            sum += ni; mag += std::fabs(nr) + std::fabs(ni);
        }
        fragments += sum;
        if (w.bridgeStep == 0 && mag < 1e-6f) {
            std::fill_n(q.zr[w.s], q.P, 0.f); std::fill_n(q.zi[w.s], q.P, 0.f);
            std::fill_n(q.pr[w.s], q.P, 0.f); std::fill_n(q.pi[w.s], q.P, 0.f);
            w.key = -1;
        } else any = true;
    }
    fragActive = any;
    return out;
}
void Ruin::control(Strings& s) {
    if (leap > 0) leap -= 16;
    if (++ticks % 16) return;
    // (a string without its damper rings for minutes, one with a loose end on it is never let go, and its high partials would get so small that they are slow)
    if (hurt) for (int i = 0; i < KEYS; ++i) if (s.k[i].on) { auto& q = s.k[i]; for (int g = 0; g < Strings::GROUPS; ++g) for (int n = 0; n < q.act; ++n) if (std::fabs(q.zr[g][n]) + std::fabs(q.zi[g][n]) < 1e-15f) q.zr[g][n] = q.zi[g][n] = 0; }
}

bool Ruin::mute(Strings& s, int i, float how) {
    if (left[i] && now[i].hammer) return false;
    const auto& o = s.k[i].o;
    const float t = float(o.gain) * how * how * (now[i].hammer ? 26 : 9);
    for (int j = 0; j < Strings::CASE; ++j) s.cIn[j] += t * float(o.knock[j]);
    s.ring = std::max(s.ring, 0.4);
    return true;
}
void Ruin::meets(int i, double* hit, int many, double& K, double& mu, double& kg) const {
    if (const double bare = now[i].bare; bare > 0) { K *= s88m::pow(10.0, bare * 1.9); mu *= 1 - 0.7 * bare; kg *= 1 - 0.3 * bare; } // (worn down to the wood)
    if (!now[i].gone) return;
    double all = 0;
    for (int j = 0; j < many; ++j) all += hit[j] = gone(i, j) ? 0 : hit[j];
    for (int j = 0; j < many; ++j) hit[j] = all > 1e-3 ? hit[j] / all : gone(i, j) ? 0 : 1. / std::max(1, left[i]); // (moved over, and what is left is where the hammer is not: it brushes it)
}

void Ruin::jolt(Strings& s, float how, float seconds) {
    if (mem.empty()) return;
    how = std::clamp(how, 0.f, 3.f);
    leap = std::max(leap, int((0.06 + 0.28 * std::min(how, 1.8f)) * s.sr));
    const auto& deep = s.k[46 - LOW].o;
    bang = std::min(16.f, bang + 3.2f * how); bangs = float(deep.board * deep.gain * 0.45);
    for (int j = 0; j < Strings::CASE; ++j) s.cIn[j] += how * (j < 5 ? 4.5f : 2.8f) * float(deep.gain * deep.knock[j]);
    // Project the velocity of the stopped frame onto pinned modes.
    // Uniform translation excites the odd modes (4/n*pi). A contact
    // lasting several periods cannot drive them like an impulse.
    for (int i = 0; i < KEYS; ++i) {
        auto& q = s.k[i];
        // A base acceleration acts on every surviving course. The
        // sympathetic listening budget only limits pickup from the air.
        if (!left[i]) continue;
        const bool asleep = !q.on;
        s.wake(q);
        if (asleep && s.compact()) q.act = 4;
        for (int n = 0; n < q.act; n += 2) {
            const double k = n + 1;
            const double hz = q.o.f0 * k * std::sqrt(1 + q.o.key.B * k * k);
            const double x = 2 * hz * seconds;
            const double response = std::fabs(x - 1) < 1e-4 ? PI / 4 : s88m::cos(PI * x / 2) / (1 - x*x);
            const float amp = float(4 * how * response / (PI * k * 2 * PI * hz));
            for (int j = 0; j < q.S; ++j) if (!gone(i,j)) q.zi[j][n] += amp;
        }
    }
    s.ring = 2;
    s.shake(std::min(how, 2.f));
}
void Ruin::tap(Strings& s, float how, int when, int pluck) {
    if (when > 0) { schedule({ when, pluck, TAP, 0, 0, how }); return; }
    if (pluck >= 0) s.pluck(pluck, 0.3f, 0.34f);
    if (mem.empty()) return;
    const auto& mid = s.k[66 - LOW].o;
    for (int j = 2; j < Strings::CASE; ++j) s.cIn[j] += how * float(mid.gain * mid.knock[j]);
    s.ring = std::max(s.ring, 0.3);
}

void Ruin::board(Strings& s, float how) {
    const piano::OpenBoard B = piano::openBoard();
    for (int j = 0; j < Strings::BOARD; ++j) {
        const double lower = 1 - how * (0.10 + 0.22 * double((j * 37) % 12) / 12), w = 2 * PI * B.hz[j] * lower / s.sr, r = j < B.modes ? s88m::pow(10.0, -3 / (std::max(B.t60[j] * (1 - 0.7 * how), 0.01) * s.sr)) : 0;
        s.gA1[j] = float(2 * r * s88m::cos(w)); s.gA2[j] = float(-r * r); s.gB[j] = j < B.modes ? float(B.level[j] * s88m::sin(w) / s.sr) : 0.f;
    }
}
void Ruin::cracked(Strings& s, float how, int when) {
    how = std::clamp(how, 0.f, 1.f);
    if (mem.empty() || (std::fabs(how - crack) < 0.01f && (how > 0) == (crack > 0))) return;
    if (when > 0) { schedule({ when, 0, CRACK, 0, 0, how }); return; }
    crack = how; board(s, how);
}
// the edges touch when the board swings one way: a buzz, and a clap as they meet
float Ruin::buzz(Strings& s, float x) {
    const float over = x - (0.20f - 0.17f * crack);
    if (over > 0 && clap <= 0) for (int j = 3; j < Strings::CASE; ++j) s.cIn[j] += std::min(0.5f, over) * crack * 0.8f;
    clap = over;
    return over > 0 ? over * 0.75f * crack : 0;
}
void Ruin::thin(float* o) { for (int c = 0; c < 2; ++c) { low[c] = tiny(low[c] + lowK * (o[c] - low[c])); o[c] -= 0.72f * crack * low[c]; } }

} // namespace prepared
} // namespace s88
