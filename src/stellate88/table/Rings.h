// THE ONE ROAD FROM A CONTACT TO WHAT IS HEARD (docs/PHYSICS.md, "Sound"). Two things meet (Strike): how hard, for how long and where is
// the engine's. What sounds is what each of them is:
//
//   its modes   a bar, a plate or a tube of that size and that stuff has its own frequencies, and each loses what the stuff loses. The blow
//               wakes them, the higher the less the longer it lasts: felt wakes only the low ones, steel all of them. What lies on something
//               is damped by it, what flies is not
//   the start   what is pushed off so quickly pushes the air: a small hard ball has no mode that anyone can hear, and this is its click
//   the table   is a board of oak three centimetres thick, with modes of its own, and is struck by all that comes down on it
// Small objects cross individual bumps. Frame friction and rolling resonators use the rough surface in Wreck.h.
#pragma once
#include "World.h"
#include "Rough.h"
#include "Crash.h"

namespace s88 {
namespace tabletop {

class Rings : public Crash {
    static constexpr int VOICES = 32, MODES = 8, BOARD = 48, DUE = 96, CLICKS = 24;
    static constexpr float AIR = 0.0012f, SOUND = 34300; // grams a cubic centimetre; cm a second
    static constexpr float LOUD = 0.012f;                // what a pressure of one dyn a square centimetre, 30 cm off, is on the way out
    struct Voice {
        int who = -1, many = 0; float l = 1, r = 1, loud = 0; int like = -1; bool lies = false; Vec size; float grams = 0;
        float re[MODES] = {}, im[MODES] = {}, c[MODES] = {}, s[MODES] = {}, hz[MODES] = {}, gain[MODES] = {}; uint32_t used = 0;
    } voice[VOICES];
    float bre[BOARD] = {}, bim[BOARD] = {}, bc[BOARD] = {}, bs[BOARD] = {}, bhz[BOARD] = {}, bgain[BOARD] = {}, bl[BOARD] = {}, br[BOARD] = {};
    struct Click { float at = -1, all = 1, l = 0, r = 0; } click[CLICKS];
    struct Due { int at = -1; Strike s; int who = -1; Vec size; float grams = 0; Of of = Of::OAK; bool lies = false; int what = 0; } due[DUE];
    Vec mic[2], half { 1800, 1800, 0 };
    float sr = 48000, board = 0;
    int nextClick = 0, lasted = STEP;
    double cluster = -1;
    float strongest = 0;

    // A loose brass washer from a heavy frame. Like the small screws
    // in Rough, it carries too little momentum to move the frame back.
    // cm, seconds. One rim defect taps the floor once per revolution.
    struct Washer {
        Vec at, way;
        float up = 0, speed = 0, phase = 0, tilt = 0;
        bool down = false;
        float wear = 0;
        uint32_t turn = 0;
    } disc;
    Some lost = 0;
    // Thrown frames hit a short-ringing slab. Keep the joists for
    // the ordinary board and mechanical contacts.
    Rough<11, 32, 150> joists;
    Rough<11, 32, 96> slab;
    StatBand statBody, statFloor;
    float bend = 0, relax = 0;
    float nearL = 0, nearR = 0;
    uint32_t bearCount = 0;
    void roll(int span) {
        if (!(disc.speed > 0)) return;
        constexpr float r = 2.1f, g = Bodies::G, grams = 21;
        const float dt = float(span) / sr;
        const auto tap = [&](float speed, float late) {
            Strike hit;
            hit.at = disc.at;
            hit.at.z = 0;
            hit.when = std::clamp(late, 0.f, float(span - 1));
            hit.push = speed * grams;
            hit.secs = .00008f;
            hit.of = Of::BRASS;
            hit.stuff = Of::OAK;
            // Resting/rolling brass washer on oak floor is contact-damped by the wood
            strike(hit, 998, { 2*r, 2*r, .12f }, grams, hit.of, true);
            onTable(hit);
        };
        if (!disc.down) {
            disc.at = disc.at + disc.way * (dt * disc.speed);
            disc.phase += dt * disc.speed / r;
            disc.up -= g * dt;
            disc.at.z += disc.up * dt;
            if (disc.at.z <= r && disc.up < 0) {
                // The face and the edge return different amounts.
                const float rim = std::fabs(s88m::sin(disc.phase));
                const float back = .19f + .29f * rim;
                tap(-disc.up * back, float(span) - sr * (disc.at.z - r) / disc.up);
                disc.at.z = r;
                disc.up *= -back;
                disc.speed *= .91f + .08f * rim;
                disc.down = disc.up < 8;
                if (disc.down) disc.phase -= 6.2831853f * std::floor(disc.phase / 6.2831853f);
            }
            return;
        }
        if (disc.tilt == 0) {
            // Rolling resistance. Below the balance speed it tips.
            disc.speed = std::max(0.f, disc.speed - (.017f + .013f * disc.wear) * g * dt);
            disc.at = disc.at + disc.way * (dt * disc.speed);
            disc.phase += dt * disc.speed / r;
            if (disc.speed < .56f * std::sqrt(g * r)) disc.tilt = 1.1f;
        } else {
            // Precession of a disc about its contact point. As the
            // centre drops, each circuit loses energy and takes less time.
            const float omega = std::sqrt(4 * g / (r * disc.tilt));
            disc.phase += omega * dt;
            disc.tilt -= (.012f + .013f * disc.wear) * omega * dt;
            if (disc.tilt < .025f) {
                tap(std::sqrt(2 * g * r * .025f), 0);
                disc = {};
                return;
            }
        }
        const auto edge = [&](float& x, float& d, float width) {
            if (std::fabs(x) > width && x * d > 0) {
                d = -d;
                disc.speed *= .7f;
                tap(0.45f * disc.speed, 0);
            }
        };
        edge(disc.at.x, disc.way.x, half.x);
        edge(disc.at.y, disc.way.y, half.y);
        if (disc.phase >= 6.2831853f) {
            disc.phase -= 6.2831853f;
            // One rough patch per turn. The rougher the patch,
            // the louder the knock and the more momentum it takes.
            disc.wear = World::some(++disc.turn * 977u);
            const float rough = .15f + 1.45f * disc.wear;
            tap(rough * (disc.tilt != 0 ? 9 * std::sqrt(disc.tilt) : .09f * disc.speed), 0);
            disc.speed *= 1 - .036f * rough;
            disc.phase += .65f * (disc.wear - .5f);
        }
    }

    // A brick is sand that was baked: where it lands its corner crumbles, and that takes the edge off all it does over the lowest sounds.
    // Its weight stays, and the click, which is nothing but edge, loses the most
    static constexpr float DULL = 0.33f, CLICKS_LESS = 0.25f;
    static float crumbs(const Strike& s, float hz) { if (s.of != Of::BRICK) return 1; const float x = std::clamp((hz - 110) / 110, 0.f, 1.f); return 1 + (DULL - 1) * x; }
    // how much of a push that lasts so long is left at that frequency (half a sine)
    static float left(float hz, float secs) {
        const float x = 2 * hz * secs;
        if (std::fabs(x - 1) < 0.02f) return 0.7854f;
        if (x > 9) return 1 / (x * x);
        return std::fabs(s88m::cos(1.5707963f * x) / (1 - x * x)) + 0.02f / (1 + x * x);
    }
    void turn(float hz, float dies, float& c, float& s) const { const float a = 6.2831853f * hz / sr, k = s88m::exp(-dies / sr); c = s88m::cos(a) * k; s = s88m::sin(a) * k; }
    // the modes of a bar, a plate or a tube: its longest side, the next and the thinnest, cm
    void shape(Voice& v, Vec size, const Stuff& m, Of of, float grams, bool lies) {
        float l = std::max({ size.x, size.y, size.z }), t = std::min({ size.x, size.y, size.z }), w = std::max(0.1f, size.x + size.y + size.z - l - t);
        t = std::max(0.05f, t);
        const float speed = std::sqrt(m.stiff * 1e10f / m.dense), wide = speed * std::sqrt(m.across), bendScale = 1.028f * t;
        const float thick = 1 / std::sqrt(1 + 12 * t * t / (l * l)), stout = 1 / std::sqrt(1 + 12 * t * t / (w * w)); // (what is as thick as it is long does not bend like a bar, nor what is as thick as it is wide across that)
        const float hz[MODES] = { bendScale * speed / (l * l) * thick, 2.757f * bendScale * speed / (l * l) * thick, bendScale * wide / (w * w) * stout, 5.404f * bendScale * speed / (l * l) * thick,
            0.61f * t / (l * w) * std::sqrt(speed * wide) , 8.933f * bendScale * speed / (l * l) * thick, 2.757f * bendScale * wide / (w * w) * stout, 1.35f * t / (l * w) * std::sqrt(speed * wide) };
        v.many = 0;
        const float area = l * w;
        const bool isWood = m.across < 0.9f;
        const uint32_t idHash = uint32_t(v.who) * 2654435761u + uint32_t(int(l * 10)) * 31u;
        for (int i = 0; i < MODES; ++i) {
            // Deterministic per-part geometric irregularity (breaks identical ratios & l==w degeneracy)
            const float jitter = 1.f + 0.085f * (World::some(idHash + uint32_t(i) * 131u) - 0.5f);
            const float f = hz[i] * jitter;
            if (!(f > 25 && f < 0.44f * sr && f < 15000)) continue;
            const int k = v.many++;
            // Frequency-dependent material loss + realistic support/contact damping on a floor
            const float matEta = int(of) < stuff::MANY ? stuff::loss(int(of), f) : m.loses * s88m::pow(std::max(0.05f, f * 0.001f), 0.2f);
            const float supEta = lies ? (isWood ? 0.032f : 0.016f) : (isWood ? 0.008f : 0.0035f);
            const float group = 2.f * std::sqrt(6.2831853f * f * t * speed / 3.4641f);
            const float dies = 3.14159265f * f * (matEta + supEta) + (lies ? std::min(140.f, group / (3.f * l)) + 16.f : 7.f);
            v.hz[k] = f; turn(f, dies, v.c[k], v.s[k]);
            // a push of one: how fast that mode moves then, how much air it moves, and what of that is left 30 cm off
            const float ka = 6.2831853f * f / SOUND * std::sqrt(area) * 0.5f, sheds = ka * ka / (1 + ka * ka);
            v.gain[k] = LOUD * 4 / std::max(0.5f, grams) * AIR * area * 6.2831853f * f / (12.566371f * 30) * sheds * (i & 1 ? 0.7f : 1.f);
        }
    }
    void hears(Vec at, float& l, float& r) const { l = 30 / std::max(30.f, length(at - mic[0])); r = 30 / std::max(30.f, length(at - mic[1])); }
    void wakes(const Due& d) {
        Voice* v = nullptr;
        for (Voice& q : voice) if (q.who == d.who) v = &q;
        if (!v) { v = &voice[0]; for (Voice& q : voice) if (q.who < 0) { v = &q; break; } else if (q.loud < v->loud) v = &q; *v = {}; v->who = d.who; }
        if (v->like != int(d.of) || v->lies != d.lies || v->grams != d.grams || length(v->size - d.size) > 0.01f || !v->many) { shape(*v, d.size, made(d.of), d.of, d.grams, d.lies); v->like = int(d.of); v->lies = d.lies; v->size = d.size; v->grams = d.grams; }
        hears(d.s.at, v->l, v->r);
        const uint32_t n = uint32_t(int(d.s.at.x * 8)) * 31u + uint32_t(int(d.s.at.y * 8)) * 131u + uint32_t(int(d.s.at.z * 8)) * 911u;
        float modalScale = 0.f;
        for (int k = 0; k < v->many; ++k) { // (where it is hit decides how much of each it wakes: never the same share of two)
            const float share = World::some(n + uint32_t(k) * 977u), a = v->gain[k] * d.s.push * left(v->hz[k], d.s.secs) * crumbs(d.s, v->hz[k]) * (0.25f + 0.75f * share);
            v->im[k] += share > 0.5f ? a : -a;
            v->loud = std::max(v->loud, std::fabs(a));
            modalScale += a * a;
        }
        // Drive the shared statistical band continuum & contact noise from the same contact impulse
        float statLvl = std::sqrt(modalScale);
        if (v->many == 0) {
            const float lMax = std::max({ d.size.x, d.size.y, d.size.z, 1.f }), tMin = std::max(0.05f, std::min({ d.size.x, d.size.y, d.size.z })), wMid = std::max(0.5f, d.size.x + d.size.y + d.size.z - lMax - tMin);
            statLvl = std::min(0.45f, LOUD * 4 / std::max(0.5f, d.grams) * AIR * (lMax * wMid) * 6.2831853f * 420.f / (12.566371f * 30) * d.s.push);
        }
        statBody.strike(std::min(1.5f, statLvl), d.s.secs, d.size, d.grams, d.of, d.lies, v->l, v->r, n ^ uint32_t(d.who), d.s.of == Of::BRICK ? DULL : 1.f);
    }
    void table(const Strike& s) {
        float modalScale = 0.f;
        // The 48 board modes share eight shapes along it and six across.
        float x[8], y[BOARD / 8];
        for (int i = 0; i < 8; ++i)
            x[i] = s88m::sin(3.14159265f * float(i + 1) * (0.5f + s.at.x / 220));
        for (int i = 0; i < BOARD / 8; ++i)
            y[i] = s88m::sin(3.14159265f * float(i + 1) * (0.5f + s.at.y / 130));
        for (int k = 0; k < BOARD; ++k) {
            const float a = LOUD * bgain[k] * s.push * left(bhz[k], s.secs) * crumbs(s, bhz[k]);
            const float where = x[k % 8] * y[k / 8];
            bim[k] += a * where;
            board = std::max(board, std::fabs(a));
            modalScale += a * a * where * where;
        }
        hears(s.at, bl[0], br[0]);
        // Oak floor statistical continuum above 986 Hz + contact crunch
        const uint32_t n = uint32_t(int(s.at.x * 8)) * 31u + uint32_t(int(s.at.y * 8)) * 131u;
        statFloor.strike(std::min(1.6f, std::sqrt(modalScale) * 1.15f), s.secs, { 220.f, 130.f, 3.f }, 60060.f, Of::OAK, true, bl[0], br[0], n, s.of == Of::BRICK ? DULL : 1.f);
    }
    // The tabletop and each piece run the same oscillators. Keep
    // summing in mode order, including an incomplete final group.
    static float resonate(float* re, float* im, const float* c, const float* s,
                          int modes, float* out, int n, bool ends) {
        typedef float Four __attribute__((vector_size(16)));
        const auto load = [](const float* p) { Four f; std::memcpy(&f, p, sizeof f); return f; };
        static_assert(MODES % 4 == 0 && BOARD % 4 == 0);
        std::fill_n(out, n, 0.f);
        float most = 0;
        for (int k = 0; k < modes; k += 4) {
            Four a = load(re + k), b = load(im + k);
            const Four x = load(c + k), y = load(s + k);
            const int lanes = std::min(4, modes - k);
            for (int i = 0; i < n; ++i) {
                const Four p = a * x - b * y;
                b = a * y + b * x;
                a = p;
                out[i] += b[0];
                if (lanes > 1) out[i] += b[1];
                if (lanes > 2) out[i] += b[2];
                if (lanes > 3) out[i] += b[3];
            }
            for (int j = 0; j < lanes; ++j) {
                re[k+j] = a[j]; im[k+j] = b[j];
                if (ends) {
                    World::settle(re[k+j]); World::settle(im[k+j]);
                    most = std::max(most, std::fabs(re[k+j]) + std::fabs(im[k+j]));
                }
            }
        }
        return most;
    }
    void sounds(float* l, float* r, int n, int into) {
        for (int from = 0; from < n;) {
            int to = n;
            for (Due& d : due) if (d.at >= 0) {
                if (d.at > into + from) { to = std::min(to, d.at - into); continue; }
                d.at = -1;
                if (d.what == 0) wakes(d);
                else if (d.what == 1) table(d.s);
                else { // (its speed changes by push / grams in so many seconds: the pressure goes as the change of that)
                    Click& c = click[nextClick++ % CLICKS];
                    float a, b_; hears(d.s.at, a, b_);
                    // (the air at its far side hears of it later: what is as wide as that cannot click any shorter)
                    const float late = 3 * s88m::pow(d.size.x * 0.2387f, 1 / 3.f) / SOUND, secs = std::max(1.3f * std::sqrt(d.s.secs * d.s.secs + late * late), 2.5f / sr);
                    c.all = secs * sr;
                    const float jerk = d.s.push / std::max(0.1f, d.grams) * 6.2831853f / (secs * secs);
                    const float p = LOUD * AIR * d.size.x / (12.566371f * 30 * SOUND) * jerk * (d.s.of == Of::BRICK ? CLICKS_LESS : 1.f);
                    c.at = 0; c.l = p * a; c.r = p * b_;
                }
            }
            const int m = to - from;
            const bool ends = into + to >= lasted; // (what has died away is let go where the step ends, and not where the host happens to cut it)
            float y[STEP];
            for (Voice& v : voice) if (v.who >= 0) {
                const float most = resonate(v.re, v.im, v.c, v.s, v.many, y, m, ends);
                if (ends) v.loud = most;
                for (int i = 0; i < m; ++i) { l[from + i] += y[i] * v.l; r[from + i] += y[i] * v.r; }
                if (ends && most < 1e-6f) v = {};
            }
            if (board > 0) {
                const float most = resonate(bre, bim, bc, bs, BOARD, y, m, ends);
                if (ends) board = most < 1e-6f ? 0 : most;
                for (int i = 0; i < m; ++i) { l[from + i] += y[i] * bl[0]; r[from + i] += y[i] * br[0]; }
            }
            for (Click& c : click) if (c.at >= 0) for (int i = 0; i < m; ++i) {
                if (c.at >= c.all) { c.at = -1; break; }
                const float x = s88m::sin(6.2831853f * (c.at + 0.5f) / c.all);
                l[from + i] += c.l * x; r[from + i] += c.r * x; c.at += 1;
            }
            statBody.play(l + from, r + from, m);
            statFloor.play(l + from, r + from, m);
            from = to;
        }
    }
public:
    void provision(double sampleRate) {
        sr = float(sampleRate);
        joists.provision(sr, .32f); slab.provision(sr, .14f);
        statBody.provision(sr);
        statFloor.provision(sr);
        relax = s88m::exp(-1.f / (.096f * sr));
        const Stuff m = made(Of::OAK); // a top of 220 by 130, 3 cm thick, of boards that run along it, on legs
        const float t = 3, weighs = m.dense * t * 220 * 130;
        const float along_ = m.stiff * 1e10f * t * t * t / 12, across_ = along_ * m.across, dense = m.dense * t;
        for (int k = 0; k < BOARD; ++k) {
            const float a = float(1 + k % 8) / 220, b_ = float(1 + k / 8) / 130, a2 = a * a, b2 = b_ * b_;
            const float f = 1.5707963f * std::sqrt((along_ * a2 * a2 + across_ * b2 * b2 + 2 * std::sqrt(along_ * across_) * a2 * b2 * 0.6f) / dense) * (1 + 0.04f * (World::some(uint32_t(k) * 71u) - 0.5f));
            bhz[k] = f; turn(std::min(f, 0.44f * sr), 18 + 3.14159265f * f * 0.035f, bc[k], bs[k]);
            const float ka = 6.2831853f * f / SOUND * 20, sheds = ka * ka / (1 + ka * ka); // (a piece of it as large as one swelling)
            bgain[k] = 4 / weighs * AIR * 1400 * 6.2831853f * f / (12.566371f * 30) * sheds;
        }
        reset();
    }
    void reset() { Crash::reset(sr); cluster = -1; joists.reset(); slab.reset(); statBody.reset(); statFloor.reset(); bend = 0; bearCount = 0; disc = {}; lost = 0; nextClick = 0; for (Voice& v : voice) v = {}; for (Click& c : click) c.at = -1; for (Due& d : due) d.at = -1; std::fill_n(bre, BOARD, 0.f); std::fill_n(bim, BOARD, 0.f); board = 0; lasted = STEP; }
    void listens(const Vec* m, float width, float depth) {
        listen(m); mic[0] = m[0]; mic[1] = m[1];
        half = { width / 2, depth / 2, 0 };
    }
    void seam() {
        newRound();
        cluster = -1; strongest = 0;
        lost = 0; bearCount = 0;
    }
    // the step before is over
    void step(int span) { for (Due& d : due) if (d.at >= 0) d.at = std::max(0, d.at - lasted); lasted = span; advance(span); roll(span); }
    // A chip hitting a board already ringing under it contributes
    // only the increase in excitation within one 50 ms auditory window.
    // Above 50 mJ (100 g falling 5 cm) keep separate landings.
    bool debris(Strike& s, double time) {
        const float energy = .5e-7f * s.push * s.speed / (1 + s.back);
        if (energy >= .05f) return true;
        if (time < cluster || time - cluster >= .05) { cluster = time; strongest = 0; }
        if (energy <= strongest) return false;
        s.push *= std::sqrt((energy - strongest) / energy);
        strongest = energy;
        return true;
    }
    // A flying panel may already be ringing when it comes to bear
    // against another. Change its decay without restarting its modes.
    void rests(int id) {
        for (Voice& v : voice) if (v.who == id && !v.lies) {
            v.lies = true;
            shape(v, v.size, made(Of(v.like)), Of(v.like), v.grams, true);
        }
    }
    void bears(const Strike& s, const Moving& m, bool thrown) {
        if (!m.launched || s.rub || s.on || s.slot >= 0 || s.other >= 0 ||
            s.normal.z < .6f || m.grams < 2500 || s.push < 6500) return;
        const float impulse = s.push * 1e-5f * s.normal.z; // N s
        const float vel = s.speed * 0.01f;                 // m/s
        // Vertical kinetic energy transferred to the floor joists (Joules): E = 0.5 * J * v / (1 + e).
        // Real floor boom scales with sqrt(E), so a 440 kg grand at 6 m/s shakes the joists
        // while tiny settling rocks at 5-20 cm/s are proportional, varied, and never louder than the crash.
        const float energy = 0.5f * impulse * vel / (1.f + s.back);
        if (energy < 0.015f) return;
        hears(s.at, nearL, nearR);
        const uint32_t seq = ++bearCount;
        const uint32_t grain = uint32_t(int(s.at.x * 3)) * 31u + uint32_t(int(s.at.y * 2)) * 131u + seq * 7919u;
        const float jitter = 0.65f + 0.70f * World::some(grain + 17u);
        const float high = 0.25f + 0.55f * World::some(grain + 53u);
        const float amp = 0.72f * std::sqrt(energy) * (energy < 2.f ? jitter : (0.88f + 0.24f * World::some(grain + 17u)));
        const float damp = 1.f + std::min(2.5f, bend * 0.35f);
        const auto strikeFloor = [&](auto& floor) { floor.contact(amp / damp, high, 0.16f, std::min(1.f, 0.4f + 0.08f * std::sqrt(energy)), grain, int(s.when)); };
        if (thrown) slab.contact(.03f * amp / (damp + amp), high, .16f, 1.f, grain, int(s.when));
        else strikeFloor(joists);
        bend = std::min(8.f, bend + std::min(2.f, 0.12f * std::sqrt(energy)));
    }
    void loosen(const Strike& s, const Moving& m) {
        if (!m.launched || m.slot < 0 || m.grams < 20000 || s.rub ||
            s.speed < 90 || s.push < 9 * m.grams || (lost >> m.slot & 1) || disc.speed > 0) return;
        if (m.grams < 300000 && s.at.z > 4) return;
        lost |= Some(1) << m.slot;
        const float angle = 6.2831853f * World::some(31u * uint32_t(m.slot) + uint32_t(std::fabs(s.at.x)));
        disc.turn = uint32_t(std::fabs(s.at.x * 19 + s.at.y)) + uint32_t(m.slot);
        disc.at = s.at;
        disc.way = { s88m::cos(angle), s88m::sin(angle), 0 };
        disc.up = .12f * s.speed;
        const float speed = .22f * s.speed;
        disc.speed = std::clamp(speed, 30.f, m.grams < 300000 ? 47.f : 155.f);
    }
    // what met, on the side of one that it met: who (any number of its own), how large it is, cm, what it weighs and is made of, and whether it lies on something
    void strike(const Strike& s, int who, Vec size, float grams, Of of, bool lies) { for (Due& d : due) if (d.at < 0) { d = { int(s.when), s, who, size, grams, of, lies, 0 }; return; } }
    void onTable(const Strike& s) { for (Due& d : due) if (d.at < 0) { d = { int(s.when), s, -1, {}, 0, s.stuff, false, 1 }; return; } }
    // a ball, or whatever is small: the air it pushes as it is sent off
    void pushes(const Strike& s, float grams, float cube) { for (Due& d : due) if (d.at < 0) { d = { int(s.when), s, -1, { cube, 0, 0 }, grams, s.of, false, 2 }; return; } }
    // Keep the 0.4/0.8 soft knee on small-body/board sounds (exact light-object curves for coins, marbles, bricks),
    // then add uncapped heavy floor-joist boom (>= 2.5 kg, sqrt(E_z)) straight to Tabletop.cpp's end limiter.
    static float takes(float v) { const float a = std::fabs(v); return a <= 0.4f ? v : std::copysign(0.4f + 0.4f * (a - 0.4f) / a, v); }
    void play(float* outL, float* outR, int n, int into) {
        float l[STEP] = {}, r[STEP] = {};
        sounds(l, r, n, into);
        for (int i = 0; i < n; ++i) { l[i] = takes(l[i]); r[i] = takes(r[i]); }
        if (!joists.quiet()) joists.play(l, r, n, nearL * 0.45f, nearR * 0.45f);
        if (!slab.quiet()) slab.play(l, r, n, nearL * .45f, nearR * .45f);
        if (bend > 0) {
            for (int i = 0; i < n; ++i) bend *= relax;
            if (bend < .0001f) bend = 0;
        }
        for (int i = 0; i < n; ++i) { outL[i] += l[i]; outR[i] += r[i]; }
    }
    void frames(float* l, float* r, int n, int into) {
        Crash::play(l, r, n, into + n >= lasted, resonate);
    }
    bool quiet() const { if (!Crash::quiet() || !joists.quiet() || !slab.quiet() || !statBody.quiet() || !statFloor.quiet() || disc.speed > 0 || board > 0) return false; for (const Due& d : due) if (d.at >= 0) return false; for (const Voice& v : voice) if (v.who >= 0) return false; for (const Click& c : click) if (c.at >= 0) return false; return true; }
};

} // namespace tabletop
} // namespace s88
