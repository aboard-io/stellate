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
    for (const auto& q : s.k) size += size_t(q.P) * Strings::GROUPS * 2;
    mem.assign(size, 0.f);
    float* m = mem.data();
    for (int i = 0; i < KEYS; ++i) {
        const auto& q = s.k[i];
        const size_t n = size_t(q.P) * Strings::GROUPS;
        turn[i] = m; m += n; stay[i] = m; m += n;
        for (int g = 0; g < Strings::GROUPS; ++g) for (int p = 0; p < q.P; ++p) { const float a = q.br[g][p], b = q.bi[g][p]; turn[i][g * q.P + p] = std::atan2(b, a); stay[i][g * q.P + p] = std::sqrt(a * a + b * b); }
        now[i] = Worn {}; left[i] = q.S;
    }
    lowK = float(1 - s88m::exp(-2 * PI * 210 / s.sr));
    crack = 0;
    reset();
}
void Ruin::reset() {
    for (Whip& a : whips) a.key = -1;
    if (remaining) for (auto& group : modes) for (auto& bank : group) bank = {};
    fractured = false; remaining = untilTurn = 0;
    spent = bang = clap = low[0] = low[1] = 0; leap = ticks = 0;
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
        for (int n = 0; n < q.P; ++n) { const float a = std::min(turn[i][g * q.P + n] * by, 3.f), m = stay[i][g * q.P + n]; q.br[g][n] = m * s88m::cos(a); q.bi[g][n] = m * s88m::sin(a); }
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
    if (remaining) for (int m = 0; m < (fractured ? MODES : s.k[i].S); ++m) {
        const int j = wireOf(m);
        auto& bank = modes[i/4][m];
        auto& a = bank.pin[i%4];
        if (gone(i,j)) bank.stop(i%4);
        else if (was.cents[j] != w.cents[j]) {
            a.target = turn[i][j * s.k[i].P + partialOf(m)] * s88m::exp2(w.cents[j] / 1200);
        }
    }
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
    p->kg = made.kg; p->turn = made.turn; p->k = made.k; p->back = made.back; p->spring = made.spring; p->drag = made.drag;
    const int S = s.k[next].S;
    // Under a heavy load only the closest unison catches the loose end.
    const int first = s.compact() && now[i].over < 0 ? S - 1 : 0;
    for (int j = first; j < (s.compact() ? first + 1 : S); ++j) s.port(*p, next, j, std::clamp(now[i].at, 0.05f, 0.95f), float(made.wide), (float(j) - float(S - 1) / 2) * float(APART[next >= 41 - LOW]));
    s.ready(*p); s.leans(next);
}

void Ruin::snap(Strings& s, int key, int one, float how, uint32_t n) {
    const int i = key - LOW;
    if (i < 0 || i >= KEYS || mem.empty() || one < 0 || one >= s.k[i].S || gone(i, one)) return;
    auto& q = s.k[i];
    s.wake(q); q.act = q.P;
    // (what it held is how much is heard of it: a long one in the bass is a cannon, a top one a tick)
    how = std::clamp(how, 0.2f, 1.f) * std::clamp(std::sqrt(held(s, key).joules / 1.6f), 0.10f, 1.5f);
    // seven hundred newtons let go of the bridge at once
    const double T = q.o.key.T;
    how /= 1 + 1.6f * spent; spent += 1;
    bang = std::min(60.f, bang + float(T * 0.05) * how); bangs = float(q.o.board * q.o.gain * 0.5);
    for (int j = 0; j < Strings::CASE; ++j) s.cIn[j] += float((j < 5 ? 0.12 : 0.05) * T * q.o.gain * q.o.knock[j]) * how;
    s.thump(2.6f * how * how); // (and the board, that it held down, springs up)
    s.ring = 1.5;
    for (Whip& a : whips) if (a.key < 0) {
        a = { i, one, 0, int((0.10 + 0.08 * some(n * 31u + 977u)) * s.sr) };
        if (q.P > 40) { std::fill_n(q.pr[one] + 40, q.P - 40, 0.f); std::fill_n(q.pi[one] + 40, q.P - 40, 0.f); }
        for (int p = 0; p < std::min(q.P, 40); ++p) q.zi[one][p] += 0.5e-3f * how * (some(n * 31u + (20 + uint32_t(p)) * 977u) - 0.3f) / (1 + 0.8f * float(p));
        break;
    }
    // the others of its key hang on the same bridge, and are shaken by it; those beside it less
    for (int to = std::max(0, i - 3); to <= std::min(KEYS - 1, i + 3); ++to) if (left[to]) {
        auto& o = s.k[to]; const float near = to == i ? 1.f : 0.22f / float(std::abs(to - i));
        s.wake(o); o.act = o.P;
        for (int j = 0; j < o.S; ++j) if (!gone(to, j) && !(to == i && j == one)) for (int p = 0; p < std::min(o.P, 30); ++p)
            o.zi[j][p] += 0.22e-3f * how * near * (some(n * 17u + uint32_t(to * 131 + j * 37 + p) * 977u) - 0.5f) / (1 + 0.5f * float(p));
    }
    for (auto& p : s.part) if (p.n && !p.both) { // (what lies on them is thrown up, and what is light the farthest)
        const int far = std::abs(s.ports[p.first].key - i); if (far > 6) continue;
        if (!p.moves) { p.moves = true; s.settle(p); }
        const double up = 2.2 * how * (1 - far / 7.0) / (1 + p.kg / 0.012);
        p.v += up; p.va += up * 15 * (p.object & 1 ? 1 : -1);
    }
}
Ruin::Held Ruin::held(const Strings& s, int key) {
    const auto& o = s.k[std::clamp(key - LOW, 0, KEYS - 1)].o; const double c = 2 * o.key.L * o.f0, st = std::max(20.0, double(o.key.esT));
    return { float(o.key.T * o.key.L / (2 * st)), float(100 * c / std::sqrt(st)), float(1000 * o.key.T / (c * c) * o.key.L), float(100 * o.key.L), float(o.key.T) };
}
// its pitch falls away with its tension
void Ruin::whip(Strings& s, Whip& w) {
    auto& q = s.k[w.key];
    const float u = float(w.t) / float(w.secs);
    if (u >= 1 || !gone(w.key, w.s)) {
        std::fill_n(q.zr[w.s], q.P, 0.f); std::fill_n(q.zi[w.s], q.P, 0.f);
        if (gone(w.key, w.s)) { std::fill_n(q.pr[w.s], q.P, 0.f); std::fill_n(q.pi[w.s], q.P, 0.f); }
        w.key = -1; return;
    }
    const float by = s88m::exp2(-3.2f * u), fall = s88m::exp(-float(s.h) * (12 + 90 * u));
    for (int n = 0; n < std::min(q.act, 40); ++n) { const float a = turn[w.key][w.s * q.P + n] * by; q.pr[w.s][n] = fall * s88m::cos(a); q.pi[w.s][n] = fall * s88m::sin(a); }
    w.t += 16;
}
void Ruin::control(Strings& s) {
    if (leap > 0) leap -= 16;
    if (spent > 0 && (spent *= 0.9985f) < 0.01f) spent = 0; // (gone by in a quarter of a second)
    for (Whip& a : whips) if (a.key >= 0) whip(s, a);
    if (++ticks % 16) return;
    // (a string without its damper rings for minutes, one with a loose end on it is never let go, and its high partials would get so small that they are slow)
    if (hurt) for (auto& q : s.k) if (q.on) {
        bool sideways = false;
        for (int g = 0; g < Strings::GROUPS; ++g) for (int n = 0; n < q.act; ++n) {
            if (std::fabs(q.zr[g][n]) + std::fabs(q.zi[g][n]) < 1e-15f)
                q.zr[g][n] = q.zi[g][n] = 0;
            else if (g >= STRINGS) sideways = true;
        }
        if (q.act == q.P) q.sideways = sideways;
    }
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

void Ruin::jolt(Strings& s, float how) {
    if (mem.empty()) return;
    how = std::clamp(how, 0.f, 1.f);
    leap = std::max(leap, int((0.05 + 0.22 * how) * s.sr));
    const auto& deep = s.k[46 - LOW].o;
    bang = std::min(60.f, bang + 4.f * how); bangs = float(deep.board * deep.gain * 0.6);
    for (int j = 0; j < Strings::CASE; ++j) s.cIn[j] += how * (j < 5 ? 4.5f : 2.f) * float(deep.gain * deep.knock[j]);
    uint32_t x = 77777u + uint32_t(how * 1000);
    for (int i = 0; i < KEYS; ++i) {
        auto& q = s.k[i];
        if (!left[i]) continue;
        if (!q.on && !s.admitted(i)) continue;
        if (q.open) continue; // (nothing would stop them again: one high tone would hang on over nothing)
        s.wake(q); q.act = q.P;
        for (int j = 0; j < q.S; ++j) for (int n = 0; n < std::min(q.P, 24); ++n) { x ^= x << 13; x ^= x >> 17; x ^= x << 5; if (!gone(i, j)) q.zi[j][n] += how * 0.045e-3f * (float(x >> 8) * (1.f / 8388608.f) - 1) / (float(1 + n) * (1 + 0.12f * float(n)) * (i > 50 ? 2.f : 1.f)); }
    }
    s.ring = 2;
    s.shake(how);
}
void Ruin::burst(Strings& s, float how, uint32_t plate, bool broken, int first, int end, float lift) {
    // A loaded span hits the soundboard once per excursion past the
    // clearance. Lost tension lowers pitch as sqrt(T) and closes the gap.
    const bool again = remaining > 0;
    fractured |= broken;
    untilTurn = 0;
    for (int i = first; i < end; ++i) {
        const auto& q = s.k[i];
        // In a broken frame retain the first wire's second and third
        // partials as well. Use its actual stiffness stretch and pin slip.
        for (int m = 0; m < (fractured ? MODES : UNISON); ++m) {
            const int j = wireOf(m), partial = partialOf(m);
            auto& bank = modes[i/4][m];
            const int lane = i%4;
            auto& a = bank.pin[lane];
            if (!again || j >= q.S || gone(i,j)) bank.stop(lane);
            if (j >= q.S || gone(i,j)) continue;
            const uint32_t seed = 7919u * uint32_t(i) + uint32_t(j) + 977u * plate;
            const float cents = now[i].cents[j] + lift * (14 + 60*some(seed+57));
            const float base = turn[i][j * q.P + partial];
            // The broken bridge cannot transmit short bending waves.
            if (partial && (base <= 0 || q.o.f0*(partial+1) > 1350)) continue;
            // T/T0 = (f/f0)^2. A loose wire only rattles if its sag
            // exceeds its clearance. Taut neighbours can still beat.
            const float tension = s88m::exp2(cents / 600);
            const float sag = 1 / tension - 1;
            const bool slack = sag > .55f + 1.68f * some(seed + 21);
            const float loss = fractured ?
                (.282f + .000225f * float(q.o.f0) + .09f*std::fabs(sag) + .094f*float(partial))
                * (.76f + .56f*some(seed + 83)) + (slack ? 1.1f : 0.f) :
                (.24f + .00029f * float(q.o.f0) + .15f*std::fabs(sag))
                * (.68f + .85f*some(seed + 83)) + (slack ? 3.f : 0.f);
            bank.c[lane] = 0;
            a.samples = std::min(int(38*s.sr), int(10 * s.sr / loss));
            remaining = std::max(remaining,a.samples);
            bank.life = std::max(bank.life, a.samples);
            a.radius = float(s88m::exp(-loss / s.sr));
            if (a.angle == 0) a.angle = base;
            a.target = base * std::sqrt(tension);
            // Short speaking lengths follow a pin slip almost at once.
            // Keep phase continuous even for the fastest change.
            const double slip = fractured ? (.006 + .056*some(seed+7)) / (1 + q.o.f0/260) :
                .008 + .084*some(seed+7);
            a.glide = float(1 - s88m::exp(-32 / (s.sr * slip)));
            // The fractured bridge exposes short spans. Their upper
            // partials radiate more efficiently than the long bass waves.
            const float kick = fractured ?
                (.013f + .24f * 330 / (330 + float(q.o.f0))) * how *
                    (partial == 0 ? 1.f : partial == 1 ? .96f : .79f) :
                .125f * how / std::sqrt(1 + float(q.o.f0) / 550);
            a.push += kick * (some(seed + 17) - .5f);
            // With a dragging rail the hammer line sweeps in order.
            // Unisons share an onset to within a few milliseconds.
            const float across = float(plate & 1 ? i-first : end-1-i);
            const double onset = lift > 0 ? across*(.006 + .029*some(plate+7)) + .005*some(seed+23) :
                (fractured ? .105 : .029) * some(seed + 23);
            const int delay = int(s.sr * (.001 + onset));
            a.delay = fractured && a.delay > 0 ? std::min(delay,a.delay) : delay;
            bank.gap[lane] = kick * (.015f + .08f * some(seed + 29));
            // Contact acts on displacement of the wire, once per
            // swing. Its higher modes do not hit separate stops.
            bank.buzz[lane] = !slack ? 0 : !fractured ? 1.6f :
                (!partial && q.o.f0 < 680 ? .86f : 0);
        }
    }
}
void Ruin::damp(const Strings& s) {
    for (int i = 0; i < KEYS; ++i) {
        const auto& q = s.k[i];
        if (!q.open && !q.held && !q.caught && s.lifted(LOW+i) < .1f) choke(LOW+i);
    }
}
void Ruin::choke(int key) {
    if (key < LOW || key >= LOW + KEYS) return;
    const int lane = (key-LOW)%4;
    for (auto& bank : modes[(key-LOW)/4]) {
        auto& a = bank.pin[lane];
        if (a.radius > .9991f) {
            const float scale = .9991f / a.radius;
            a.radius = .9991f;
            bank.c[lane] *= scale;
            bank.sn[lane] *= scale;
        }
        a.samples = std::min(a.samples, 12000);
    }
}
void Ruin::resonate(float* l, float* r, int n) {
    // Turn the pins on an internal clock. Lifetime is quantized to
    // that clock too, so a host block boundary never changes a decay.
    for (int start = 0; start < n && remaining > 0;) {
        const int count = std::min({n - start, remaining, untilTurn ? untilTurn : 32});
        Four mono[32] = {}, side[32] = {};
        for (int i = 0; i < KEYS/4; ++i) for (auto& bank : modes[i]) {
            if (bank.life <= 0) continue;
            if (!untilTurn) {
                bank.life = 0;
                for (int lane = 0; lane < 4; ++lane) {
                    auto& a = bank.pin[lane];
                    if (a.samples <= 0) { bank.stop(lane); continue; }
                    bank.life = std::max(bank.life, a.samples);
                    a.samples -= 32;
                    if (a.push != 0 && (a.delay -= 32) <= 0) {
                        bank.y[lane] += a.push;
                        a.push = 0;
                    }
                    const float delta = a.target - a.angle;
                    if (bank.c[lane] != 0 && std::fabs(delta) < 1.e-6f) continue;
                    a.angle += a.glide * delta;
                    bank.c[lane] = a.radius * s88m::cos(a.angle);
                    bank.sn[lane] = a.radius * s88m::sin(a.angle);
                }
            }
            const Four c = at4(bank.c), sn = at4(bank.sn);
            const Four gap = at4(bank.gap), buzz = at4(bank.buzz);
            const Four pan = ((Four{0,1,2,3} + float(i*4)) / float(KEYS) - .5f) * .6f;
            Four x = at4(bank.x), y = at4(bank.y);
            // A bank of taut wires never reaches a stop. Omit the
            // contact calculation for the whole vector in that case.
            if (sum4(buzz) == 0) for (int k = 0; k < count; ++k) {
                const Four next = x*c - y*sn;
                y = x*sn + y*c;
                x = next;
                mono[k] += x;
                side[k] += x*pan;
            } else for (int k = 0; k < count; ++k) {
                const Four next = x*c - y*sn;
                y = x*sn + y*c;
                const Four stop = buzz * (next > gap ? next-gap : Four{});
                x = next - stop;
                const Four out = next + 3.f*stop;
                mono[k] += out;
                side[k] += out*pan;
            }
            to4(bank.x,x);
            to4(bank.y,y);
        }
        for (int k = 0; k < count; ++k) {
            const float m = sum4(mono[k]), p = sum4(side[k]);
            l[start+k] += m-p;
            r[start+k] += m+p;
        }
        untilTurn = (untilTurn ? untilTurn : 32) - count;
        start += count;
        remaining -= count;
    }
}
void Ruin::tap(Strings& s, float how) {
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
void Ruin::cracked(Strings& s, float how) {
    how = std::clamp(how, 0.f, 1.f);
    if (mem.empty() || (std::fabs(how - crack) < 0.01f && (how > 0) == (crack > 0))) return;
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
