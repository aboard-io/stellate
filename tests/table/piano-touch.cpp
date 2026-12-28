// The piano's strings by themselves: what a felt that lies there does to a pluck, what the middle pedal takes, every string plucked at once,
// numbers that are none, and how softly a key goes silent (src/stellate88/PreparedStrings.h). Run by tests/table/piano-touch.test.mjs, which
// has the numbers it prints; the inside of it is looked at for the swing of single strings.
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <memory>
#include <string>
#include <vector>
#define private public
#include "../../src/stellate88/PreparedStrings.h"
#undef private
#include <cassert>
#include "../../src/stellate88/FxPack.h"
#include "../../src/stellate88/table/World.h"
using namespace s88::prepared;
static const int SR = 48000;
static std::unique_ptr<Strings> all = std::make_unique<Strings>();
static Strings& s = *all;
static uint32_t down[4];
static float foot; static bool middle;
typedef std::vector<float> Sound;
static Sound run(double secs, const float* in = nullptr) { const int n = int(secs * SR) / 16 * 16; Sound l(n), r(n); for (int i = 0; i < n; i += 16) { s.keys(down, foot, middle); s.play(&l[i], &r[i], 16, in); } for (int i = 0; i < n; ++i) l[i] = (l[i] + r[i]) / 2; return l; }
static void fresh() { std::memset(down, 0, sizeof down); foot = 0; middle = false; s.lay(nullptr, 0); s.action(0.5f, 0); s.reset(); run(0.05); }
static void on(int key, float how) { s.strike(key, how); down[key >> 5] |= 1u << (key & 31); }
static void off(int key) { down[key >> 5] &= ~(1u << (key & 31)); }
static double level(const Sound& y, double from, double to) { double z = 0; int n = 0; for (int i = int(from * SR); i < std::min(int(to * SR), int(y.size())); ++i, ++n) z += double(y[i]) * y[i]; return 10 * std::log10(z / std::max(1, n) + 1e-24); }
static double high(const Sound& y, double from, double to) { double z = 0, d = 0; for (int i = int(from * SR) + 1; i < int(to * SR); ++i) { z += double(y[i]) * y[i]; d += double(y[i] - y[i - 1]) * (y[i] - y[i - 1]); } return std::sqrt(d / (z + 1e-24)) * SR / 6.2832; }
static double falls(const Sound& y) { const double was = level(y, 0.02, 0.06); for (double t = 0.02; t < 1.9; t += 0.005) if (level(y, t, t + 0.04) < was - 20) return t - 0.02; return 9; }
static double swings(const Strings::String& q, int one) { double e = 0; for (int n = 0; n < q.P; ++n) e += q.zr[one][n] * q.zr[one][n] + q.zi[one][n] * q.zi[one][n]; return 1e6 * std::sqrt(e); }

int main() {
    s.provision(SR);
    for (int key : { 36, 48, 60, 72 }) { // plucked: how bright, Hz, with its damper up and then on it; and how long that lasts
        fresh(); foot = 1; run(2); s.pluck(key, 0.3f, 0.6f); const double open = high(run(0.1), 0, 0.1);
        fresh(); s.pluck(key, 0.3f, 0.6f); const Sound y = run(2);
        std::printf("pluck %d %.0f %.0f %.3f\n", key, open, high(y, 0, 0.1), falls(y));
    }
    for (int key : { 28, 60, 84 }) { fresh(); on(key, 0.63f); run(0.5); off(key); std::printf("release %d %.3f\n", key, falls(run(2))); }
    for (int key : { 21, 60, 88, 90, 108 }) { fresh(); std::printf("damper %d %d\n", key, s.k[key - 21].damp > 0); }
    for (int ms : { 0, 10, 20 }) { fresh(); on(60, 0.6f); run(0.3); off(60); run(ms * 1e-3); const float up = s.lifted(60); middle = true; run(0.3); std::printf("middle %d %.2f %d\n", ms, up, s.k[39].caught); }
    { fresh(); s.strike(60, 0.6f); down[60 >> 5] |= 1u << 28; middle = true; run(0.1); off(60); run(0.3); std::printf("together %d\n", s.k[39].caught); }
    { fresh(); s.action(0.5f, 1); on(60, 0.6f); run(0.02); const auto& q = s.k[39]; const double a = swings(q, 0), b = swings(q, 1); run(0.1); std::printf("soft %.0f %.0f %.0f\n", a, b, swings(q, 0)); }
    for (int hz : { 8, 14, 20 }) { fresh(); int blows = 0; bool was = s.blow(60); double least = 0; for (int i = 0; i < 12; ++i) { on(60, 0.6f); const Sound a = run(0.5 / hz); blows += s.blow(60) != was; was = s.blow(60); off(60); run(0.5 / hz); least = std::min(least, level(a, 0.003, 0.015)); } std::printf("trill %d %d %.1f\n", hz, blows, least); }
    { fresh(); foot = 1; run(1); for (int key = 21; key <= 108; ++key) s.pluck(key, 0.3f, 0.6f); int n = 0, of = 0; std::vector<uint8_t> went(88 * 3); for (int i = 0; i < 40; ++i) { for (int a = 0; a < Strings::PLUCKS; ++a) if (s.pl[a].key >= 0) went[size_t(s.pl[a].key * 3 + s.pl[a].s)] = 1; run(0.0005); } for (uint8_t w : went) n += w; for (const auto& q : s.k) of += q.S; std::printf("plucks %d %d\n", n, of); }
    { // the loudest that a key still is when it is let alone: what it swings, as it is heard
        double most = -200; fresh(); foot = 1; run(1); on(100, 0.6f); for (int i = 0; i < 160 && s.sounding(); ++i) { double was[KEYS]; for (int k = 0; k < KEYS; ++k) was[k] = s.k[k].on ? s.swings(s.k[k]) / 0.6 * s.k[k].o.gain : 0; run(0.05); for (int k = 0; k < KEYS; ++k) if (was[k] > 0 && !s.k[k].on) most = std::max(most, 20 * std::log10(was[k])); }
        std::printf("silent %.1f\n", most);
    }
    const auto well = [&](const char* what) { bool fine = true; for (float x : run(0.1)) fine = fine && std::isfinite(x) && std::fabs(x) < 4; run(0.5); fresh(); on(60, 0.6f); const Sound y = run(0.3); std::printf("none %s %d %.1f\n", what, fine, level(y, 0, 0.3)); fresh(); };
    const float none = NAN, much = INFINITY; float in[16];
    fresh(); s.strike(60, none); well("strike"); s.pluck(60, none, 0.5f); well("pluck"); s.pluck(60, 0.3f, none); well("how"); s.finger(0, 60, none, 0.5f); well("finger"); s.drop(60, 0.4f, much, 2); well("drop"); s.thump(none); well("thump"); s.shake(none); well("shake"); s.action(none, none); well("felt");
    std::fill_n(in, 16, none); run(0.01, in); well("sound"); std::fill_n(in, 16, 1e30f); run(0.01, in); for (float x : run(0.1)) if (!std::isfinite(x)) std::printf("none loud 0 0\n");
    const Laid coin { COIN, none, 0.5f }; fresh(); s.lay(&coin, 1); well("coin");
    { // a coin half on 60, half on 61, where their dampers lie: it holds up both
        const float at = (s.k[39].from + s.k[39].to) / 2; const Laid two { COIN, 60.5f, at }; fresh(); s.lay(&two, 1); run(0.3); std::printf("coin %.2f %.2f\n", s.lifted(60), s.lifted(61));
        const Laid clear { COIN, 60.5f, 0.5f }; fresh(); s.lay(&clear, 1); foot = 1; run(0.5); on(60, 0.7f); float most = 0; for (int i = 0; i < 40; ++i) { run(0.01); most = std::max(most, s.level(61)); } fresh(); foot = 1; run(0.5); on(60, 0.7f); float bare = 0; for (int i = 0; i < 40; ++i) { run(0.01); bare = std::max(bare, s.level(61)); } std::printf("beside %.3f %.3f\n", most, bare);
    }
    { // A posted finger, a live one and two written notes. Clearing the hands leaves both written owners.
        s88::StruckNotes keys;
        keys.open(60, 0x8000003c, 0); keys.open(60, 0x80001000, 0);
        keys.close(60, 0x80001000, false, 0, 64, 0);
        keys.open(60, 1, 0); keys.open(60, 2, 1);
        keys.removeIf([](auto a) { return a.by >= 0x80000000u; });
        keys.close(60, 2, false, 1, 90, 1);
        assert(keys.down[1] && keys.ups == 0);
        keys.close(60, 1, false, 7, 19, 0);
        assert(!keys.down[1] && keys.ups == 1 && keys.up[0].speed == 19 && keys.up[0].at == 7);
        auto w = std::make_unique<s88::tabletop::World>(); w->things = 8;
        for (int i = 0; i < 50; ++i) { w->self = 1 + i / 10; w->press(0, i, 0.2f, 0); }
        w->limbsPress(0, 16);
        assert(w->limbs[0].keys[1] & (1u << 17));
        for (int i = 0; i < 50; ++i) { w->self = 1 + i / 10; w->lift(0, i, 0); }
        w->limbsPress(0, 16);
        assert(!w->limbs[0].any());
    }
    { // An infinite knock used to stay in the case, even after a good note.
        fresh(); Worn w; w.hammer = false; s.ruin.worn(s, 60, w);
        s.strike(60, INFINITY); s.strike(60, 0.8f, NAN); s.press(60, INFINITY);
        s.slack(INFINITY); s.dampers(60, NAN, 1); s.drop(60, 0.4f, 1e30f, 2);
        auto& q = s.k[39];
        assert(s.loose == 0 && std::isfinite(q.from) && !q.held && q.stays == 0 && !q.on);
        s.press(60, 1e30f); assert(q.stays == SR * 60); q.stays = 0;
        on(61, 0.6f); assert(level(run(0.2), 0, 0.2) > -50);
        s.cIn[0] = NAN;
        for (float y : run(0.02)) assert(std::isfinite(y));
        w.hammer = true; s.ruin.worn(s, 60, w);
        on(60, 0.6f); assert(level(run(0.2), 0, 0.2) > -50);
    }
    { // The felt on the actual C4. 20 ms of partial two on either side of the pedal's free play.
        auto& q = s.k[39];
        s.dampers(60, 0.144f, 0.208f);
        auto loss = [&](float pedal) {
            fresh(); foot = pedal; run(0.6); s.pluck(60, 0.3f, 0.6f);
            return 960 * 20 * std::log10(std::hypot(q.pr[0][1], q.pi[0][1]) / std::hypot(q.br[0][1], q.bi[0][1]));
        };
        const double dry = loss(0.2f), edge = loss(0.201f);
        assert(dry < -25 && edge > dry && edge < dry + 1);
        std::printf("contact %.2f %.2f\n", dry, edge);
        fresh(); foot = 64.f / 127; on(60, 0.6f); run(0.2); off(60); run(1);
        assert(std::fabs(q.damp - 0.10239f) < 0.001f && q.fall == 0 && q.lies == Strings::LAIN);
        fresh(); s.slack(0.1f); run(0.6); assert(q.lies == Strings::LAIN && q.fall == 0); s.slack(0);
        fresh(); const Laid coin { COIN, 60, 0.17f }; s.lay(&coin, 1); run(0.3); middle = true; run(0.1);
        assert(q.prop > 0.5f && !q.caught);
        fresh(); foot = 1; run(0.2); on(60, 0.6f); middle = true; run(0.2);
        for (int i = 0; i < 88; ++i) assert(s.k[i].caught == (i == 39));
    }
    {
        fresh(); on(60, 0.7f); run(0.001);
        const bool first = s.blow(60);
        on(60, 0.7f); assert(s.blow(60) == first);
        run(0.05); on(60, 0.7f); assert(s.blow(60) != first);
        const auto depth = [&](int speed) {
            fresh(); on(60, 0.7f); run(0.2); s.keyUp(60, speed); off(60); run(0.006);
            return s.depth(60);
        };
        assert(depth(10) > depth(110));
        fresh(); s.heard = 0.009f; s.control();
        assert(s.k[87].on && std::fabs(s.k[87].answer - 0.5f) < 0.001f);
    }
    { // Let the bridge speak, then take the same string with a hammer.
        fresh();
        foot = 1;
        run(1.5);
        on(60, .7f);
        run(.02);
        const int i = 72 - LOW;
        auto& octave = s.k[i];
        assert(octave.shared && octave.act <= 8 && !s.k[60 - LOW].shared);
        const auto before = s.reply[i];
        assert(std::fabs(before.r[0]) + std::fabs(before.i[0]) > 0);
        on(72, .6f);
        assert(!octave.shared && octave.act == octave.P);
        for (int j = 0; j < octave.S; ++j)
            assert(octave.zr[j][0] == before.r[0] && octave.zi[j][0] == before.i[0]);

        // An isolated note has a narrower reach than a blow on the board.
        fresh();
        foot = 1;
        s.keys(down, foot, false);
        s.control();
        on(60, .6f);
        s.heard = .08f;
        s.control();
        assert(s.k[i].shared && !s.k[i + 1].on);
        // No energy reached this octave. Let it go below the louder
        // note, then feed it again, without another hammer.
        s.masking = 1;
        for (int n = 0; n < 32; ++n) s.control();
        assert(!octave.on);
        s.heard = .25f;
        s.control();
        assert(octave.shared);
        s.thump(2);
        s.control();
        assert(s.k[i + 1].shared && s.k[i + 1].act == 4);
    }
    { // One monotone stroke curve, all the way down to the lightest MIDI touch.
        for (int key : { 21, 60, 108 }) {
            double previous = -200;
            for (int v = 1; v <= 34; ++v) {
                fresh(); on(key, v / 127.f);
                const double db = level(run(0.12), 0.01, 0.12);
                if (v == 5 || v == 27) std::printf("pp %d %d %.2f\n", key, v, db);
                assert(db > -90 && db > previous); previous = db;
            }
        }
        assert(s.bytes() < 1050000);
        fresh(); s.wake(s.k[87]); run(0.004); assert(s.k[87].fade > 0); run(0.01); assert(!s.k[87].on);
    }
}
