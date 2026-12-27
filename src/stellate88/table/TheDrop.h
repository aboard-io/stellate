// The Drop (ui/table/things/the-drop): a grand piano on a rope. In C++ and not in SPL because it is seven hundred modes that
// are tuned from the grand's own tables (Piano.h), and because its fall is timed back from a bar line and heard on a sample.
//
// The strings are the grand's: piano::stringMode says where each partial lies, what it loses and what the bridge gives it.
// They hear what is played beneath them through the bridge, one way, as the open strings of PianoField.h do. When the piano
// lands nothing is played back: the frame stops and the strings do not, so each starts off as a string does that moves all
// along at once, and every hammer is thrown at its string. The board and the iron plate are struck with them. What was
// ringing before rings on.
//
// The fall is the bodies' engine's (Bodies.h): until then it is led, and then let go of, sqrt(2 h / g) before the bar line. When it lands, on what,
// how hard and how often is what the engine tells (met). The bar is the song's (LANDS), or the first there is time for after it was let go by hand.
#pragma once
#include "World.h"
#include "../BodyField.h"
#include "../Piano.h"
#include <vector>

namespace s88 {
namespace tabletop {

class TheDrop : public Thing {
    using D = dials::the_drop;
    static constexpr float G = 981, HIGHEST = 180;        // cm a second a second; cm
    static constexpr float AGAIN = 0.12f;                 // of its speed, thrown back by the wood: a case full of joints that give
    static constexpr float GRAMS = 290000;
    static constexpr float HALF = 74;                     // cm: half as broad as it is
    static constexpr double PAST = -1e9;
    static constexpr float CEILING = 0.66f;               // the most that the two together come to: the mixer's filters may raise a peak by half
    static constexpr float SWING = 1.57f;                 // a rope of four metres, radians a second
    enum { HANGS, WAITS, FALLS, DOWN };

    struct Body {
        double land = PAST;          // the place it lands on, in sixteenths, when it was let go by hand
        double left = 0;             // seconds until it lands (or, below 0, since)
        float was = 0, z = 0;        // cm between it and the wood, at this step's start and end
        float from = 0, takes = 0;   // where it was let go, and how long until the beat
        float hard = 0;              // the blow in this step, 1 from the highest place there is
        float owed = 0;              // the knock that the wood has still to be given
        float tap = 0, tapped = 0;   // a knock felt through the wood, and in this step
        float gust = 0;              // cm a second of air from under it
        float x = 0, y = 0, vx = 0, vy = 0; // the rope's sway, cm
        float shake = 0, wet = 0;
        int hit = -1;                // the sample of this step it lands on
        int state = HANGS, on = 0, byHand = 0;
        int body = -1; Vec at;       // it, as the table's bodies have it, and where that was led to
        int loose = 0;               // it goes its own way: it has been let go, and falls, lands and lies as the bodies' engine says
        float lie[2] = {};           // how it lies, if it came down on something: how much higher along it and across
        int told = 0;                // the blow of that sample has been heard
        int struck = 0, fresh = 1;   // the notes played, as twelve bits, and whether the next begins a new chord
    } b;

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }

    // ---- movement
    void begin(World& w) override {
        const double at = w.pos16;
        // (let go by hand near the end of a round: the next round begins under it, and it goes on falling)
        const bool on = w.dial(D::DROP) > 0, goes = on && byHandAt >= at - 1e-6 && at <= wouldBe + 1e-9 && at > wouldBe - 17 * w.inc16;
        b = {};
        b.on = on;
        if (goes) { b.byHand = 1; b.land = byHandAt; }
        b.z = b.was = w.dial(D::HEIGHT);
        if (on && place(w) < at - 1e-6) { b.state = DOWN; b.z = b.was = 0; b.left = -9; }
    }
    void step(World& w) override {
        if (b.owed > 0) { // (the rest of the table feels all of it. The wood's own sound is kept under the strings')
            const float was = w.thump, owing = b.owed;
            b.owed = 0;
            w.knock(owing);
            w.thump = was + (w.silent ? 0.f : 0.10f * owing * std::min(1.f, w.dial(D::CRASH) * 0.0125f)); // (catching up, nobody hears it)
        }
        b.was = b.z;
        if (b.hit >= 0 && b.told) { b.hit = -1; b.told = 0; }
        if (b.hit >= 0) b.told = 1;  // (told of after the last step, and heard in that)
        b.tapped = b.tap;
        b.tap = 0;
        const double at = w.pos16, secs = 1 / std::max(1e-12, w.inc16 * w.sr); // seconds in a sixteenth
        const bool on = w.dial(D::DROP) > 0;
        if (on && !b.on) { // let go, now
            const double soonest = at + falls(b.z) / secs;
            b.byHand = !(w.running && chosen(w) >= soonest);
            if (b.byHand) b.land = std::ceil(soonest / 16 - 1e-6) * 16;
            b.state = WAITS;
        } else if (!on && b.on) { b.state = HANGS; b.byHand = 0; b.gust = 0; hoists(w); }
        b.on = on;

        if (on && b.state != DOWN) {
            const double to = place(w);
            // (with the song stopped, what the song is to do waits for the song)
            const bool holds = !w.running && !b.byHand && b.state != FALLS;
            b.left = holds ? 9 : (to - at) * secs;
            if (!holds) {
                if (b.state == HANGS) b.state = WAITS;
                if (b.state == WAITS && b.left <= falls(b.z)) lets(w);
            }
        }
        if (b.state == DOWN) b.left = std::max(-9., b.left - w.dt);
        if (b.loose) {
            const Moving& m = w.bodies->of(b.body);
            const Vec x = along(m.is.turn, { 1, 0, 0 }), y = along(m.is.turn, { 0, 1, 0 });
            b.z = std::max(0.f, m.is.at.z); b.x = m.is.at.x - w.me().x; b.y = m.is.at.y - w.me().y; b.lie[0] = x.z; b.lie[1] = y.z;
        } else if (b.state != FALLS && b.state != DOWN) { // hoisted, or on its way to where it is to hang
            const float to = w.dial(D::HEIGHT), more = (to - b.z) * std::min(1.f, w.dt * 5);
            b.z = std::fabs(to - b.z) < 0.02f ? to : b.z + more;
        }

        // the air from under it, and what the rope does in a wind
        b.gust = b.state == FALLS ? std::min(900.f, (b.was - b.z) / w.dt * 0.5f * HALF / (b.z + 12)) : b.gust * (1 - std::min(1.f, w.dt * 9));
        if (b.gust < 1) b.gust = 0;
        if (b.state == DOWN && !b.loose) { b.x = b.y = b.vx = b.vy = 0; }
        else if (!b.loose) {
            const Vec v = w.wind({ w.me().x, w.me().y, b.z + 20 }, w.self);
            b.vx += (v.x * 0.02f - SWING * SWING * b.x - 0.25f * b.vx) * w.dt; b.vy += (v.y * 0.02f - SWING * SWING * b.y - 0.25f * b.vy) * w.dt;
            b.x += b.vx * w.dt; b.y += b.vy * w.dt;
            if (std::fabs(b.x) + std::fabs(b.y) + std::fabs(b.vx) + std::fabs(b.vy) < 1e-3f) b.x = b.y = b.vx = b.vy = 0;
        }
        b.shake *= 1 - std::min(1.f, w.dt * 7);
        if (b.shake < 1e-3f) b.shake = 0;
        b.wet = std::max(0.f, b.wet - w.dt / 24);
        if (const Vec to = there(w); !b.loose && b.body >= 0 && length(to - b.at) > 1e-3f) { b.at = to; w.bodies->lead(b.body, { to, about({ 0, 0, 1 }, w.me().turn) }); }
        byHandAt = b.byHand ? b.land : PAST;
        wouldBe = at + STEP * w.inc16;
    }

    Vec there(const World& w) const { Vec p = w.me().place({ 0, 0, b.z }); p.x += b.x; p.y += b.y; return p; }
    void builds(World& w) override {
        if (b.state == DOWN) { frees(w, 0, {}, 0); w.bodies->sleeps(b.body); return; }
        b.loose = 0;
        b.at = there(w);
        b.body = w.bodies->put(w, forms::the_drop::LIST[forms::the_drop::PIANO], { b.at, about({ 0, 0, 1 }, w.me().turn) }, Held::LED);
        w.bodies->faces(b.body);
    }
    // it has come down on something: on the table, or on what stood there
    bool met(World& w, const Strike& s) override {
        if (s.body != b.body || !b.loose || s.rub) return false;
        const float hard = std::min(1.f, s.push / (GRAMS * (1 + AGAIN) * fastest()));
        if (hard < 0.004f) return true;
        const int at = std::clamp(int(s.when), 0, STEP - 1);
        if (b.hit >= 0 && !b.told) { b.hard = std::min(1.f, b.hard + hard); b.hit = std::min(b.hit, at); } // (several of its corners at once)
        else { b.hit = at; b.told = 0; b.hard = hard; }
        if (b.state == FALLS) { b.state = DOWN; b.left = 0; b.shake = 1; b.owed = std::min(1.f, 0.3f + 0.7f * b.hard); }
        else b.owed = std::max(b.owed, b.hard);
        return true;
    }

    // ---- the five questions
    void knocked(World& w, float force) override {
        if (b.state != DOWN) return;
        b.tap = std::min(1.f, b.tap + force);
        b.shake = std::min(1.f, b.shake + 0.3f * force);
        const float was = w.thump;
        w.knock(0.3f * force, w.deep);
        if (w.silent) w.thump = was;
    }
    Vec blows(World&, Vec p) const override {
        if (b.gust <= 0) return {};
        const float far = std::sqrt(p.x * p.x + p.y * p.y);
        if (far < 1 || p.z > 80) return {};
        const float u = b.gust * std::min(far / HALF, HALF / far) * (1 - p.z / 80);
        return { u * p.x / far, u * p.y / far, 0 };
    }
    void wetted(World&, float grams) override { b.wet = std::min(1.f, b.wet + grams / 400); }
    // what rolls passes beneath it. What it comes down on is pressed out at the side
    bool meets(World& w, Loose& q) override {
        if (b.state == HANGS || b.state == WAITS) return false;
        const float dx = q.at.x - w.me().x, dy = q.at.y - w.me().y, d = std::sqrt(dx * dx + dy * dy);
        if (d > HALF - 6) return false;
        const float c = d > 0.1f ? dx / d : 1, s = d > 0.1f ? dy / d : 0;
        q.v = { 320 * c, 320 * s, 0 };
        return true;
    }

    // ---- played: the notes of the last chord are the ones without felt
    void key(World&, int note, float) override {
        const int one = 1 << (((note % 12) + 12) % 12);
        b.struck = b.fresh ? one : b.struck | one;
        b.fresh = 0;
    }
    void held(World&, bool down) override { if (!down) b.fresh = 1; }

    // ---- sound
    void provision(double sr_) override {
        sr = sr_;
        many = 0;
        const auto some = [&](int what) { return World::some(uint32_t(many) * 97u + uint32_t(what) * 7919u + 11u); };
        const auto add = [&](double f, double loses, double hears, double felt, double hit, double side, int key) {
            if (many >= MOST) return;
            Mode& m = mode[many];
            m.hz = float(f); m.loses = float(loses); m.felt = float(felt); m.key = key;
            // knocked out of tune by the fall: a few cents, each string its own way
            m.off = key < 0 ? 0.f : float(f * (some(1) * 2 - 1) * 5 * 0.00057762);
            // the wood gives way in about a millisecond, so little is started above a few thousand
            m.hit = float(hit * (0.55 + 0.9 * some(2)) * (some(3) < 0.5f ? -1 : 1) / std::sqrt(1 + f * f / 5.8e6));
            const float p = float(std::clamp(side + 0.5 * (some(4) * 2 - 1), -1.0, 1.0));
            bank.gl[many] = std::sqrt(0.5f * (1 - p)); bank.gr[many] = std::sqrt(0.5f * (1 + p));
            bank.g[many] = field::ModalBank<MOST>::drive(hears, sr);
            if (f > 0.42 * sr) m.hz = 0;
            ++many;
        };
        for (int key = 21; key <= 108; ++key) {
            const piano::Key d = piano::design(key, {});
            const double f1 = 440 * s88m::pow(2.0, (key - 69) / 12.0), side = std::clamp((key - 64) / 40.0, -1.0, 1.0) * 0.7;
            const int to = key < 48 ? 8 : key < 60 ? 6 : key < 72 ? 4 : key < 90 ? 3 : 2;
            // (a string moving all along at once has its odd partials, a share n; the hammer adds its own from where it hits)
            const auto blow = [&](int n) { return ((n & 1 ? 1. : 0.25) / n + 0.35 * std::fabs(s88m::sin(3.14159265 * n * d.x0))) * (key < 40 ? 1.15 : key < 76 ? 1. : 0.7); };
            for (int n = 1; n <= to; ++n) {
                const piano::StringMode s = piano::stringMode(key, n);
                const bool two = n <= 2 && key >= 44 && key < 90; // the unison's other strings: they beat
                const double share = two ? 0.6 : 1, damper = std::max(18., s.damper);
                add(f1 * s.ratio, s.loss, s.couple * share, damper, blow(n) * share, side, key);
                if (two) add(f1 * s.ratio * (1 + (0.6 + 1.2 * some(5)) * 0.00057762), s.loss * 0.7, s.couple * share, damper, blow(n) * share, side, key);
            }
            // the wound strings' high partials: nothing beneath can reach them, a fall does. They are the clang
            if (key <= 56) for (int k = 0; k < 5; ++k) {
                const int n = to + 2 + int((float(k) + some(6)) * 1500 / f1);
                const double nn = double(n) * n, ratio = n * std::sqrt((1 + d.B * nn) / (1 + d.B)), f = f1 * ratio, turn = 6.283185307 * f;
                if (f < 9000) add(f, d.sigma + d.b3 * turn * turn + 0.4, 0, 30, 0.42, side, key);
            }
        }
        strings = many;
        // the soundboard's low modes: Piano.cpp's BODY, hertz, Q and how far each lifts the bridge
        static constexpr double BOARD[][3] = { { 52, 6, 0.9 }, { 88, 8, 1.3 }, { 117, 16, 1.0 }, { 151, 18, 1.5 }, { 194, 20, 0.9 }, { 238, 22, 1.2 },
                                               { 293, 24, 0.8 }, { 357, 26, 1.0 }, { 438, 28, 0.7 }, { 536, 30, 0.8 }, { 664, 30, 0.6 }, { 815, 30, 0.5 } };
        for (const auto& q : BOARD) add(q[0], 3.14159265 * q[0] / q[1], 0, 0, 13 * q[2] * (1 + 12100 / (q[0] * q[0])), 0, -1); // (whole, as the wood it lies on gives it)
        // the iron plate: a square metre and a half, 12 mm thick, has a mode every 130 Hz or so. Bolted down, it dies in under a second
        for (int k = 1; k < 58; ++k) { const double f = 130 * (k + 0.8 * some(7)); add(f, 8 + f * 0.0045, 0, 0, 4.4, 0, -1); }
        // two high-passes at 110 Hz: a board says little of the lowest strings
        thin = float(s88m::exp(-6.283185307 * 110 / sr));
        fall = float(s88m::exp(-1 / (0.05 * sr)));
        eases = float(s88m::exp(-1 / (0.04 * sr)));
        tuned = false;
    }
    void reset() override {
        for (int m = 0; m < MOST; ++m) bank.clear(m);
        bank.nLive = 0;
        for (auto& c : thinned) for (float& v : c) v = 0;
        loud = most = 0; until = 0; fed = false; age = -1; next = 0;
    }
    void play(World& w, const Sound& in, Sound& out, int n) override {
        const float dry = w.dial(D::DRY) * 0.01f, sings = w.dial(D::STRINGS) * 0.01f * 0.9f, crash = w.dial(D::CRASH) * 0.01f;
        const float g0 = near(b.was), g1 = near(b.z);
        if (b.tapped > 0 && w.into == 0) strike(w, 0.05f * b.tapped, false);
        float x[STEP], level[STEP], sung[2][STEP] = {};
        for (int i = 0; i < n; ++i) {
            const float l = in.l[0][i], r = in.r[0][i];
            loud = std::max(std::max(std::fabs(l), std::fabs(r)), loud * fall);
            if (loud < 1e-7f) loud = 0;
            level[i] = loud;
            x[i] = (l + r) * 0.5f * sings * (g0 + (g1 - g0) * (float(w.into + i) * (1.f / STEP)));
        }
        for (int i = 0; i < n;) { // from one thing that happens to the next
            if (w.into + i == b.hit) { strike(w, b.hard * crash, true); if (b.hard > 0.2f) { age = 0; next = 0; how = b.hard * crash; } }
            if (age >= 0) { // its joints give way after the blow, in a tenth of a second
                while (next < GIVES && age >= int(sr * 0.1 * World::some(uint32_t(next) + 501) * (0.2 + 0.8 * next / GIVES))) {
                    body(how * 0.55f * World::some(uint32_t(next) + 601) * (1 - 0.8f * float(next) / GIVES), next);
                    ++next;
                }
                if (next >= GIVES) age = -1; else ++age;
            }
            const bool feeds = level[i] > 1e-6f && sings > 0;
            if (until <= 0 || feeds != fed) look(w, feeds);
            int to = i + 1;
            while (to < n && age < 0 && w.into + to != b.hit && to - i < until && (level[to] > 1e-6f && sings > 0) == fed) ++to;
            ring(x + i, sung[0] + i, sung[1] + i, to - i);
            until -= to - i;
            i = to;
        }
        for (int i = 0; i < n; ++i) {
            float q[2];
            for (int e = 0; e < 2; ++e) {
                float* h = thinned[e];
                const float p = thin * (h[1] + sung[e][i] - h[0]); h[0] = sung[e][i]; h[1] = snap(p);
                q[e] = thin * (h[3] + p - h[2]); h[2] = p; h[3] = snap(q[e]);
            }
            // as it is while it is soft, and never over the room there is. It is turned down as a whole, not cut off
            most = std::max(most * eases, std::max(std::fabs(q[0]), std::fabs(q[1])));
            const float k = most / std::max(0.2f, CEILING - level[i] * dry), k2 = k * k, less = k2 > 1e-3f ? 1 / std::sqrt(std::sqrt(1 + k2 * k2)) : 1.f;
            out.l[0][i] = in.l[0][i] * dry + q[0] * less;
            out.r[0][i] = in.r[0][i] * dry + q[1] * less;
        }
    }
    bool quiet() const override {
        return bank.nLive == 0 && loud < 1e-6f && b.state != FALLS && !(b.state == WAITS && b.left < 8.5) && !(b.state == DOWN && b.left > -1)
            && b.x == 0 && b.y == 0 && b.owed <= 0 && b.gust <= 0 && b.shake <= 0 && b.z == b.was && std::fabs(thinned[0][3]) + std::fabs(thinned[1][3]) < 1e-6f;
    }
    // where it is and what it does; the clock its picture falls by: turns of eight seconds, half a turn as it lands
    int tell(float* t) const override {
        const bool lets = b.on != 0;
        const double left = std::clamp(b.left, -3.5, 3.5);
        t[0] = b.z; t[1] = float(b.state);
        t[2] = lets ? float(0.5 - left / 8) : 0; t[3] = lets && left > -3.5 && left < 3.5 ? 0.125f : 0;
        t[4] = b.takes; t[5] = b.from; t[6] = b.x; t[7] = b.y; t[8] = float(~openNow & 0xFFF); t[9] = b.shake; t[10] = b.lie[0]; t[11] = b.lie[1];
        return 12;
    }

private:
    static constexpr int MOST = 960, GIVES = 14, LOOK = 256;
    struct Mode { float hz = 0, off = 0, loses = 1, felt = 0, hit = 0, c = 0, s = 0; int key = -1; } mode[MOST];
    field::ModalBank<MOST> bank;
    int many = 0, strings = 0, live[MOST] = {};
    double sr = 48000;
    float thin = 0, fall = 0, eases = 0, loud = 0, most = 0, thinned[2][4] = {};
    int until = 0, age = -1, next = 0, openNow = 0xFFF;
    float how = 0;
    bool fed = false, tuned = false;
    float ringWas = 0, wetWas = 0;
    int openWas = 0, outWas = 0;
    double byHandAt = PAST, wouldBe = PAST; // (not of the body: only what plays straight on may use them)

    static float snap(float v) { return v < 1e-12f && v > -1e-12f ? 0.f : v; }
    static float fastest() { return std::sqrt(2 * G * HIGHEST); }
    static float falls(float z) { return std::sqrt(2 * std::max(0.f, z) / G); }
    static float near(float z) { return 1 / (1 + z / 40); }
    // the place the song says, or none
    double chosen(const World& w) const { const float bar = w.dial(D::LANDS); return bar > 0 ? 16. * (double(bar) - 1) : PAST; }
    double place(const World& w) const { return b.byHand ? b.land : chosen(w); }
    // the rope is let go of: from so high, that fast. late: samples into this step
    void frees(World& w, float high, Vec v, float late) {
        w.bodies->take(b.body);
        const Vec p { w.me().x + b.x, w.me().y + b.y, high };
        b.body = w.bodies->put(w, forms::the_drop::LIST[forms::the_drop::PIANO], { p, about({ 0, 0, 1 }, w.me().turn) }, Held::FREE, v, {}, late);
        w.bodies->weighs(b.body, GRAMS); w.bodies->drags(b.body, 0, AGAIN); w.bodies->faces(b.body);
        b.loose = b.body >= 0;
        if (!b.loose) { b.state = DOWN; b.z = 0; } // (there is no room for one more)
    }
    // now, so that it is down on the beat: a little faster than from rest where there is less time than that
    void lets(World& w) {
        const float t = std::max(0.f, float(b.left));
        b.state = FALLS; b.takes = t; b.from = b.z;
        if (t < 0.02f) { const float fast = std::sqrt(2 * G * b.z); frees(w, 0.5f, { 0, 0, -fast }, std::max(0.f, (t - 0.5f / std::max(1.f, fast)) * float(sr))); }
        else frees(w, b.z, { b.vx, b.vy, std::min(0.f, 0.5f * G * t - b.z / t) }, 0);
    }
    void hoists(World& w) {
        if (!b.loose) return;
        w.bodies->take(b.body); b.loose = 0; b.lie[0] = b.lie[1] = 0; b.vx = b.vy = 0;
        builds(w);
    }
    // the notes whose strings have no felt between them, as twelve bits
    int open(const World& w) const {
        const int felt = int(w.dial(D::FELT)), root = (w.key + int(w.dial(D::ROOT))) % 12;
        const auto from = [](int bits, int by) { return ((bits << by) | (bits >> (12 - by))) & 0xFFF; };
        switch (felt) {
            case 1: return from(int(w.scale & 0xFFF), w.key);
            case 2: return from(1 | 1 << 4 | 1 << 7, root);
            case 3: return from(1 | 1 << 3 | 1 << 7, root);
            case 4: return b.struck ? b.struck : 0xFFF;
            default: return 0xFFF;
        }
    }
    void tune(const World& w) {
        const float ring = w.dial(D::RING);
        const int o = open(w), out = b.state == DOWN;
        if (tuned && ring == ringWas && b.wet == wetWas && o == openWas && out == outWas) return;
        const float k = 6 / ring; // (the grand's own middle strings ring for six seconds)
        for (int i = 0; i < many; ++i) {
            Mode& m = mode[i];
            if (m.hz <= 0) { bank.pr[i] = bank.pi[i] = 0; continue; }
            if (!tuned || (out != outWas && m.off != 0)) {
                const double turn = 6.283185307179586 * (m.hz + (out ? m.off : 0)) / sr;
                m.c = float(s88m::cos(turn)); m.s = float(s88m::sin(turn));
            }
            const bool felted = m.key >= 0 && !(o >> (m.key % 12) & 1);
            const float loses = m.key < 0 ? m.loses : m.loses * k + b.wet * 5 + (felted ? m.felt : 0), r = s88m::exp(-loses / float(sr));
            bank.pr[i] = r * m.c; bank.pi[i] = r * m.s;
        }
        tuned = true; ringWas = ring; wetWas = b.wet; openWas = openNow = o; outWas = out;
    }
    // every so often: what has rung out is let go of, and what may ring is taken up
    void look(const World& w, bool feeds) {
        until = LOOK;
        fed = feeds;
        bank.scatter();
        tune(w);
        int n = 0;
        for (int i = 0; i < many; ++i) {
            const Mode& m = mode[i];
            const bool hears = fed && bank.g[i] > 0 && m.hz > 0 && (openNow >> (m.key % 12) & 1);
            if (hears || !bank.quiet(i, 3e-6f)) live[n++] = i; else bank.clear(i);
        }
        bank.gather(live, n);
    }
    // the blow, to all that can ring. Each begins at nothing and moves at once, as a struck thing does: so there is no step
    void strike(const World& w, float hard, bool whole) {
        if (hard <= 0) return;
        bank.scatter();
        for (int i = 0; i < strings; ++i) if (mode[i].hz > 0 && (openNow >> (mode[i].key % 12) & 1 || whole)) bank.zi[i] += mode[i].hit * 0.027f * hard;
        gatherAll();
        if (whole) body(hard, 99);
        look(w, fed);
    }
    void body(float hard, int which) {
        bank.scatter();
        for (int i = strings; i < many; ++i) if (mode[i].hz > 0) bank.zi[i] += mode[i].hit * 0.042f * hard * (which == 99 ? 1.f : World::some(uint32_t(which * 131 + i)) * 2 - 1);
        gatherAll();
    }
    // the bank's tick (BodyField.h), n samples of it: eight modes are kept in hand through all of them, which is half the work
    void ring(const float* x, float* l, float* r, int n) {
        if (!bank.nLive) return;
        float al[STEP][8] = {}, ar[STEP][8] = {};
        for (int j = 0; j < bank.nLive; j += 8) {
            float zr[8], zi[8], pr[8], pi[8], g[8], gl[8], gr[8];
            for (int k = 0; k < 8; ++k) { zr[k] = bank.lzr[j + k]; zi[k] = bank.lzi[j + k]; pr[k] = bank.lpr[j + k]; pi[k] = bank.lpi[j + k]; g[k] = bank.lg[j + k]; gl[k] = bank.lgl[j + k]; gr[k] = bank.lgr[j + k]; }
            for (int i = 0; i < n; ++i) for (int k = 0; k < 8; ++k) {
                const float a = zr[k] * pr[k] - zi[k] * pi[k] + g[k] * x[i], c = zr[k] * pi[k] + zi[k] * pr[k];
                zr[k] = a; zi[k] = c;
                al[i][k] += a * gl[k]; ar[i][k] += a * gr[k];
            }
            for (int k = 0; k < 8; ++k) { bank.lzr[j + k] = zr[k]; bank.lzi[j + k] = zi[k]; }
        }
        for (int i = 0; i < n; ++i) for (int k = 0; k < 8; ++k) { l[i] += al[i][k]; r[i] += ar[i][k]; }
    }
    void gatherAll() {
        int n = 0;
        for (int i = 0; i < many; ++i) if (!bank.quiet(i, 3e-6f) || (fed && bank.g[i] > 0 && mode[i].hz > 0)) live[n++] = i; else bank.clear(i);
        bank.gather(live, n);
    }
};

} // namespace tabletop
} // namespace s88
