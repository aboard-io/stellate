// THE ONE ROAD FROM A CONTACT TO WHAT IS HEARD (docs/PHYSICS.md, "Sound"). Two things meet (Strike): how hard, for how long and where is
// the engine's. What sounds is what each of them is:
//
//   its modes   a bar, a plate or a tube of that size and that stuff has its own frequencies, and each loses what the stuff loses. The blow
//               wakes them, the higher the less the longer it lasts: felt wakes only the low ones, steel all of them. What lies on something
//               is damped by it, what flies is not
//   the start   what is pushed off so quickly pushes the air: a small hard ball has no mode that anyone can hear, and this is its click
//   the table   is a board of oak three centimetres thick, with modes of its own, and is struck by all that comes down on it
// A slide or a roll is a row of such blows, one from every bump gone over. The fine, unresolved grain radiates too.
#pragma once
#include "World.h"
#include "Rough.h"

namespace s88 {
namespace tabletop {

class Rings {
    static constexpr int VOICES = 32, MODES = 8, BOARD = 48, DUE = 96, CLICKS = 24;
    static constexpr float AIR = 0.0012f, SOUND = 34300; // grams a cubic centimetre; cm a second
    static constexpr float LOUD = 0.004f; // 250 dyn/cm² = 25 Pa per signal unit
    // First images of a contact. Direct sound already travels to
    // the pair. Queue only the excess path, with the room's wall loss.
    struct Image {
        struct Path { int delay = 0; float gain = 0; } path[2][3];
        float low = 0;
    };
    RoomIs box;
    std::vector<std::array<float, 2>> returns;
    int head = 0, pending = 0;
    float wallPole = 0;
    void locate(Image& image, Vec a) const {
        const Vec reflected[] = { { std::copysign(box.w, a.x) - a.x, a.y, a.z },
            { a.x, std::copysign(box.d, a.y) - a.y, a.z }, { a.x, a.y, 2 * box.h - a.z } };
        for (int c = 0; c < 2; ++c) {
            const float direct = length(a - mic[c]);
            for (int j = 0; j < 3; ++j) {
                const float cm = length(reflected[j] - mic[c]);
                const int lag = int((cm - direct) * sr / SOUND);
                image.path[c][j] = lag > 0 && lag < int(returns.size()) - STEP ?
                    Image::Path { lag, WALLS[box.walls].back * 30 / std::max(cm, 30.f) } : Image::Path {};
            }
        }
    }
    void reflect(Image& image, int at, float sample) {
        image.low += wallPole * (sample - image.low);
        for (int c = 0; c < 2; ++c) for (auto path : image.path[c]) if (path.delay) {
            int idx = head + at + path.delay;
            if (idx >= int(returns.size())) idx -= int(returns.size());
            returns[idx][c] += image.low * path.gain;
            pending = std::max(pending, at + path.delay + 1);
        }
    }
    Image floorImage;
    struct Grain {
        Image image;
        float l = 0, r = 0, amplitude = 0, phase = 0, step = 0, previous = 0, pole = 0;
        uint32_t seed = 0;
        int slot = -1;
    } grain[CLICKS];
    float shell[MOST_THINGS][STEP] = {};
    Some struck = 0;
    // The normal velocity fluctuation is speed times the rms slope.
    // Use the dissipated work, solid/air impedance and spherical spreading
    // to convert its share of the pulse into rms pressure at 30 cm.
    void scatter(const Strike& s, int slot) {
        const Stuff x = made(s.of), y = made(s.stuff);
        const float pitch = .1f * std::max(x.grain, y.grain);
        const float high = 1e-4f * std::sqrt(x.rough*x.rough + y.rough*y.rough);
        const float speed = std::sqrt(s.slip*s.slip + s.speed*s.speed);
        if (!(speed > 0 && pitch > 0 && high > 0)) return;
        const float loss = s.lost >= 0 ? s.lost : .5e-7f * s.grams * s.speed*s.speed * (1 - s.back*s.back);
        const float shear = s.rub ? 0 : 1e-7f * std::sqrt(x.slides*y.slides) * s.push * s.slip;
        const float slope = high / pitch;
        // A rub is already a resolved bump, so its speed includes the slope.
        const float work = s.rub ? loss : (loss + shear) * slope*slope;
        if (!(work > 0)) return;
        const float z = std::sqrt(std::max(x.dense*x.stiff, y.dense*y.stiff) * 1e10f);
        const float air = AIR * SOUND, trans = 4*air*z / ((air+z)*(air+z));
        const float seconds = std::max({s.secs, pitch / speed, 4 / sr});
        const float rms = std::sqrt(work * trans * (10 * air) / (12.566371f * .3f * .3f * seconds)) / 25;
        Grain* g = grain;
        for (Grain& q : grain) if (q.amplitude < g->amplitude) g = &q;
        if (g->amplitude > rms) return;
        *g = {}; g->slot = slot;
        hears(s.at, g->l, g->r); locate(g->image, s.at);
        g->seed = uint32_t(int(s.at.x / pitch)) * 7919u + uint32_t(int(s.at.y / pitch)) * 31u + ++used;
        g->step = 1 / (seconds * sr);
        // Depth changes over a grain. Its time derivative radiates.
        g->pole = 1 - s88m::exp(-6.2831853f * speed / (pitch * sr));
        g->amplitude = rms * std::sqrt(12.f);
    }
    struct Voice {
        Image image;
        int who = -1, many = 0; float l = 1, r = 1, loud = 0; int like = -1; bool lies = false; Vec size; float grams = 0;
        float re[MODES] = {}, im[MODES] = {}, c[MODES] = {}, s[MODES] = {}, hz[MODES] = {}, gain[MODES] = {}; uint32_t used = 0;
    } voice[VOICES];
    float bre[BOARD] = {}, bim[BOARD] = {}, bc[BOARD] = {}, bs[BOARD] = {}, bhz[BOARD] = {}, bgain[BOARD] = {}, bl[BOARD] = {}, br[BOARD] = {};
    struct Click { float at = -1, all = 1, l = 0, r = 0; } click[CLICKS];
    struct Due { int at = -1; Strike s; int who = -1; Vec size; float grams = 0; Of of = Of::OAK; bool lies = false; int what = 0; } due[DUE];
    Vec mic[2], half { 1800, 1800, 0 };
    float sr = 48000, board = 0;
    uint32_t used = 0;
    int nextClick = 0, lasted = STEP;

    // A loose brass washer from the rack. Like the small screws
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
            // The edge is free to flex as it rolls. Only the flat
            // face bears on the oak over a substantial area.
            hit.speed = speed; hit.grams = grams; hit.slip = disc.speed;
            texture(hit);
            strike(hit, 998, { 2*r, 2*r, .12f }, grams, hit.of, disc.down && disc.tilt > 0 && disc.tilt < .12f / r);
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
                tap(-disc.up * (1 + back), span - sr * (disc.at.z - r) / disc.up);
                disc.at.z = r;
                disc.up *= -back;
                disc.speed *= .91f + .08f * rim;
                disc.down = disc.up < 8;
                if (disc.down) disc.phase -= 6.2831853f * std::floor(disc.phase / 6.2831853f);
            }
            return;
        }
        if (!disc.tilt) {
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
            tap(rough * (disc.tilt ? 9 * std::sqrt(disc.tilt) : .09f * disc.speed), 0);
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
    void shape(Voice& v, Vec size, const Stuff& m, float grams, bool lies) {
        float l = std::max({ size.x, size.y, size.z }), t = std::min({ size.x, size.y, size.z }), w = std::max(0.1f, size.x + size.y + size.z - l - t);
        t = std::max(0.05f, t);
        const float speed = std::sqrt(m.stiff * 1e10f / m.dense), wide = speed * std::sqrt(m.across), bend = 1.028f * t;
        const float thick = 1 / std::sqrt(1 + 12 * t * t / (l * l)), stout = 1 / std::sqrt(1 + 12 * t * t / (w * w)); // (what is as thick as it is long does not bend like a bar, nor what is as thick as it is wide across that)
        const float hz[MODES] = { bend * speed / (l * l) * thick, 2.757f * bend * speed / (l * l) * thick, bend * wide / (w * w) * stout, 5.404f * bend * speed / (l * l) * thick,
            0.61f * t / (l * w) * std::sqrt(speed * wide) , 8.933f * bend * speed / (l * l) * thick, 2.757f * bend * wide / (w * w) * stout, 1.35f * t / (l * w) * std::sqrt(speed * wide) };
        v.many = 0;
        // A bending panel is not a piston. Integrating the first
        // sine mode over each side gives 2/pi per axis. Higher
        // modes have smaller coherent patches. A splinter or an
        // open frame also has less wood than its bounding box.
        const float area = std::min(l * w, grams / (m.dense * t));
        static constexpr int lobes[MODES] = { 1, 2, 1, 3, 1, 4, 2, 2 };
        for (int i = 0; i < MODES; ++i) {
            const float f = hz[i];
            if (!(f > 25 && f < 0.44f * sr && f < 15000)) continue;
            const int k = v.many++;
            // A travelling bend reaches a support in L / group speed.
            // While resting on another part it loses energy into that part.
            const float group = 2 * std::sqrt(6.2831853f * f * t * speed / std::sqrt(12.f));
            const float dies = 3.14159265f * f * m.loses + (lies ? group / (2 * l) : 0);
            v.hz[k] = f; turn(f, dies, v.c[k], v.s[k]);
            // a push of one: how fast that mode moves then, how much air it moves, and what of that is left 30 cm off
            const float ka = 6.2831853f * f / SOUND * std::sqrt(area) * 0.5f, sheds = ka * ka / (1 + ka * ka);
            const float patch = area * (4.f / (3.14159265f * 3.14159265f)) / float(lobes[i]);
            v.gain[k] = LOUD * 4 / std::max(0.5f, grams) * AIR * patch * 6.2831853f * f / (12.566371f * 30) * sheds * (i & 1 ? 0.7f : 1.f);
        }
    }
    void hears(Vec at, float& l, float& r) const { l = 30 / std::max(30.f, length(at - mic[0])); r = 30 / std::max(30.f, length(at - mic[1])); }
    void wakes(const Due& d) {
        Voice* v = nullptr;
        for (Voice& q : voice) if (q.who == d.who) v = &q;
        if (!v) { v = &voice[0]; for (Voice& q : voice) if (q.who < 0) { v = &q; break; } else if (q.loud < v->loud) v = &q; *v = {}; v->who = d.who; }
        // A broken piece can inherit a body index, never its old modal coordinates.
        if (v->like != int(d.of) || v->grams != d.grams || length(v->size - d.size) > 0.01f) {
            *v = {}; v->who = d.who; v->like = int(d.of); v->size = d.size; v->grams = d.grams;
        }
        if (v->lies != d.lies || !v->many) {
            shape(*v, d.size, made(d.of), d.grams, d.lies); v->lies = d.lies;
        }
        locate(v->image, d.s.at);
        hears(d.s.at, v->l, v->r);
        const uint32_t n = uint32_t(int(d.s.at.x * 8)) * 31u + uint32_t(int(d.s.at.y * 8)) * 131u + uint32_t(int(d.s.at.z * 8)) * 911u;
        // Each mode has effective mass M/4. Share one impulse's
        // kinetic energy before filtering it by the contact duration.
        float weights[MODES], norm = 0;
        for (int k = 0; k < v->many; ++k) {
            const float share = World::some(n + uint32_t(k) * 977u);
            weights[k] = (share > .5f ? 1.f : -1.f) * (.25f + .75f * share);
            norm += weights[k] * weights[k];
        }
        const float impulse = d.s.push / std::sqrt(std::max(1.f, 4 * norm));
        for (int k = 0; k < v->many; ++k) {
            const float a = v->gain[k] * impulse * weights[k] * left(v->hz[k], d.s.secs) * crumbs(d.s, v->hz[k]);
            v->im[k] += a;
            v->loud = std::max(v->loud, std::fabs(a));
        }
    }
    void table(const Strike& s) {
        for (int k = 0; k < BOARD; ++k) {
            const float a = LOUD * bgain[k] * (s.push / std::sqrt(float(BOARD))) * left(bhz[k], s.secs) * crumbs(s, bhz[k]);
            const int m = 1 + k % 8, n = 1 + k / 8; // (which of its swellings the place is on)
            const float where = s88m::sin(3.14159265f * float(m) * (0.5f + s.at.x / 220)) * s88m::sin(3.14159265f * float(n) * (0.5f + s.at.y / 130));
            bim[k] += a * where;
            board = std::max(board, std::fabs(a));
        }
        locate(floorImage, s.at);
        hears(s.at, bl[0], br[0]);
    }
    void sounds(float* l, float* r, int n, int into) {
        for (int from = 0; from < n;) {
            int to = n;
            for (Due& d : due) if (d.at >= 0) {
                if (d.at > into + from) { to = std::min(to, d.at - into); continue; }
                d.at = -1;
                if (d.what == 0) wakes(d);
                else if (d.what == 1) table(d.s);
                else if (d.what == 3) scatter(d.s, d.who);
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
                std::fill_n(y, m, 0.f);
                float most = 0;
                for (int k = 0; k < v.many; ++k) {
                    float re = v.re[k], im = v.im[k]; const float c = v.c[k], s = v.s[k];
                    for (int i = 0; i < m; ++i) { const float q = re * c - im * s; im = re * s + im * c; re = q; y[i] += im; }
                    if (ends) { World::settle(re); World::settle(im); }
                    v.re[k] = re; v.im[k] = im; most = std::max(most, std::fabs(re) + std::fabs(im));
                }
                if (ends) v.loud = most;
                for (int i = 0; i < m; ++i) { reflect(v.image, from + i, y[i]); l[from + i] += y[i] * v.l; r[from + i] += y[i] * v.r; }
                if (ends && most < 1e-6f) v = {};
            }
            if (board > 0) {
                std::fill_n(y, m, 0.f);
                float most = 0;
                for (int k = 0; k < BOARD; ++k) {
                    float re = bre[k], im = bim[k]; const float c = bc[k], s = bs[k];
                    for (int i = 0; i < m; ++i) { const float q = re * c - im * s; im = re * s + im * c; re = q; y[i] += im; }
                    if (ends) { World::settle(re); World::settle(im); }
                    bre[k] = re; bim[k] = im; most = std::max(most, std::fabs(re) + std::fabs(im));
                }
                if (ends) board = most < 1e-6f ? 0 : most;
                for (int i = 0; i < m; ++i) { reflect(floorImage, from + i, y[i]); l[from + i] += y[i] * bl[0]; r[from + i] += y[i] * br[0]; }
            }
            for (Grain& g : grain) if (g.amplitude > 0) for (int i = from; i < to; ++i) {
                const float change = g.pole * ((World::some(++g.seed) - .5f) - g.previous);
                g.previous += change;
                const float sample = g.amplitude * change * s88m::sin(3.14159265f * g.phase);
                if (g.slot >= 0) {
                    // The case travels with its own microphone. Its sound
                    // follows that instrument through the room and mixer.
                    if (!(struck & some(g.slot))) {
                        std::fill_n(shell[g.slot], n, 0.f);
                        struck |= some(g.slot);
                    }
                    shell[g.slot][i] += sample;
                    if (!box.on) reflect(g.image, i, sample);
                } else {
                    reflect(g.image, i, sample);
                    l[i] += sample * g.l; r[i] += sample * g.r;
                }
                g.phase += g.step;
                if (g.phase >= 1) { g.amplitude = 0; break; }
            }
            for (Click& c : click) if (c.at >= 0) for (int i = 0; i < m; ++i) {
                if (c.at >= c.all) { c.at = -1; break; }
                const float x = s88m::sin(6.2831853f * (c.at + 0.5f) / c.all);
                l[from + i] += c.l * x; r[from + i] += c.r * x; c.at += 1;
            }
            from = to;
        }
    }
public:
    float fundamental() const { return bhz[0]; }
    void provision(double rate) {
        sr = float(rate);
        returns.resize(int(.12 * sr) + STEP);
        const Stuff m = made(Of::OAK); // a top of 220 by 130, 3 cm thick, of boards that run along it, on legs
        const float t = 3, weighs = m.dense * t * 220 * 130;
        const float along_ = m.stiff * 1e10f * t * t * t / 12, across_ = along_ * m.across, dense = m.dense * t;
        for (int k = 0; k < BOARD; ++k) {
            const float a = float(1 + k % 8) / 220, b_ = float(1 + k / 8) / 130, a2 = a * a, b2 = b_ * b_;
            const float f = 1.5707963f * std::sqrt((along_ * a2 * a2 + across_ * b2 * b2 + 2 * std::sqrt(along_ * across_) * a2 * b2 * 0.6f) / dense) * (1 + 0.04f * (World::some(uint32_t(k) * 71u) - 0.5f));
            // Group velocity of the flexural wave divided by twice
            // the spacing between joists (40 cm).
            const float group = 2 * std::sqrt(6.2831853f * f * std::sqrt(across_ / dense));
            bhz[k] = f; turn(std::min(f, 0.44f * sr), group / 80 + 3.14159265f * f * m.loses, bc[k], bs[k]);
            const float ka = 6.2831853f * f / SOUND * 20, sheds = ka * ka / (1 + ka * ka); // (a piece of it as large as one swelling)
            bgain[k] = 4 / weighs * AIR * 1400 * 6.2831853f * f / (12.566371f * 30) * sheds;
        }
        reset();
    }
    void reset() {
        for (auto& g : grain) g = {};
        floorImage = {}; head = pending = 0; used = 0;
        std::fill(returns.begin(), returns.end(), std::array<float, 2>{});
        disc = {}; lost = 0; nextClick = 0; for (Voice& v : voice) v = {}; for (Click& c : click) c.at = -1; for (Due& d : due) d.at = -1; std::fill_n(bre, BOARD, 0.f); std::fill_n(bim, BOARD, 0.f); board = 0; lasted = STEP; }
    void listens(const Vec* m, const RoomIs& room) {
        box = room;
        wallPole = 1 - s88m::exp(-6.2831853f * WALLS[room.walls].dull / sr);
        const float width = room.on ? room.w : 3600, depth = room.on ? room.d : 3600;
        mic[0] = m[0]; mic[1] = m[1];
        half = { width / 2, depth / 2, 0 };
    }
    void seam() { lost = 0; }
    // the step before is over
    void step(int span) { for (Due& d : due) if (d.at >= 0) d.at = std::max(0, d.at - lasted); lasted = span; roll(span); }
    void loosen(const Strike& s, const Moving& m) {
        if (!m.launched || m.slot < 0 || m.grams < 20000 || s.rub ||
            s.speed < 90 || s.push < 9 * m.grams || (lost >> m.slot & 1) || disc.speed > 0) return;
        if (m.grams < 300000 && s.at.z > 4) return;
        lost |= some(m.slot);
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
    void texture(const Strike& s, int slot = -1) {
        for (Due& d : due) if (d.at < 0) { d = { int(s.when), s, slot, {}, 0, s.stuff, false, 3 }; return; }
    }
    void onTable(const Strike& s) { for (Due& d : due) if (d.at < 0) { d = { int(s.when), s, -1, {}, 0, s.stuff, false, 1 }; return; } }
    // a ball, or whatever is small: the air it pushes as it is sent off
    void pushes(const Strike& s, float grams, float cube) { for (Due& d : due) if (d.at < 0) { d = { int(s.when), s, -1, { cube, 0, 0 }, grams, s.of, false, 2 }; return; } }
    // No intermediate waveshaper ceiling; energy budget holds levels in headroom, final linked true-peak ceiling at output
    void play(float* outL, float* outR, int n, int into) {
        float l[STEP] = {}, r[STEP] = {};
        struck = 0;
        sounds(l, r, n, into);
        for (int i = 0; i < n; ++i) {
            outL[i] += l[i] + returns[head][0]; outR[i] += r[i] + returns[head][1];
            returns[head] = {};
            if (++head == int(returns.size())) head = 0;
        }
        pending = std::max(0, pending - n);
    }
    void surface(int slot, const Put& p, float* l, float* r, int n) const {
        if (!(struck & some(slot))) return;
        float gain = 1;
        for (int i = 0; i < p.kind->many; ++i)
            if (!std::strcmp(p.kind->dials[i].id, "LOUD")) { gain = p.dial[i]; break; }
        for (int i = 0; i < n; ++i) {
            const float sample = shell[slot][i] * gain;
            l[i] += sample; r[i] += sample;
        }
    }
    bool quiet() const { if (pending) return false; for (const Grain& g : grain) if (g.amplitude > 0) return false; if (disc.speed > 0 || board > 0) return false; for (const Due& d : due) if (d.at >= 0) return false; for (const Voice& v : voice) if (v.who >= 0) return false; for (const Click& c : click) if (c.at >= 0) return false; return true; }
};

} // namespace tabletop
} // namespace s88
