// The harp (ui/table/things/harp). In C++ and not in SPL because its strings are lines of travelling waves which a ring and a
// bottle move through while they sound, all of them on one box that they shake and are shaken by inside the same sample.
//
// A string is three pieces, from the bridge up: to the ring, from the ring to the bottle, and behind the bottle to its pin.
// Each piece is the waves on it, going up and coming down. To slide is to make one piece longer and the next one shorter:
// what is on them stays, and is heard bending. Nothing is ever started again.
//   the ring    a mass on the string: it cannot follow fast waves and sends them back, and lets slow ones by
//   the bottle  a drag on the string: pressed, nothing gets by it. Laid on lightly it stills only what moves under it
//   the box     48 modes of a spruce plate (ModeBank.h), solved together with all the strings, so no more comes back out of
//               it than went in. The strings hear each other, a knock and sound led in
//   the room   a separate damped fundamental per string, so no amount of bridge resonance can feed back through air
//   the wind    eddies leave a string 0.2 U / d times a second. They are a small oscillator (Facchinetti, de Langre and
//               Biolley's wake) that pushes the string and is pushed by it: near an overtone, it falls in with it
//   the tape    the bow's friction (StringContact.h), at the speed of the tape. A finger is that file's pick
// One thing is not as it is: the wind's push is some thirty times what it would be, and a thin string has more than its share
// of it. A real one is heard with an ear to the box.
#pragma once
#include "World.h"
#include "Under.h"
#include "../ModeBank.h"
#include "../StringContact.h"
#include <vector>

namespace s88 {
namespace tabletop {

class Harp : public Thing {
    using D = dials::harp;
    static constexpr int MOST = 7, MODES = 48;
    static constexpr float LONG = 55, OVER = 9;    // cm: a string from the bridge to its pin, and over the table
    static constexpr float WHEEL = 10;             // cm of tape for a turn of its wheel
    static constexpr float HEAVY = 0.42f;          // kg a second: what a string sets against being moved
    static constexpr float SWIFT = 1000;           // cm a second: how fast a string moves at 1

    struct Slid { float was = 0, is = 0, v = 0; }; // what a hand moves: it sets off and arrives gently
    struct Body {
        Slid bar, ring, pin[MOST];  // the bottle, in semitones; the ring, 0..1; each string's pitch when open, as a note
        float press = 0, pressWas = 0, hop = 0;
        float grams = 0, gauge = 0.05f, wind = 0, windWas = 0, breeze = 0, rub = 0, rubWas = 0, wet = 0;
        float there[MOST] = {};     // 0..1: whether it has this string
        float home[MOST] = {}, pull[MOST] = {}; // what it is tuned to, and how far a key has pulled it from there
        float key = 0;              // where a key has sent the bottle
        double tape = 0;            // turns
        float rev = 0, belt = 0;
        int struck[MOST] = {}, chord = 0; // the notes that were struck together
        unsigned used = 0;
        long since = 100000;        // steps since the last of them
    } b;

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }

    void provision(double sr_) override {
        sr = sr_;
        size = 1024;
        while (double(size) < sr / 25) size *= 2;
        mem.assign(size_t(MOST * RAILS) * size, 0.f);
        high = float(1 - 144 / sr); fall = float(1 - 24 / sr);
        box.prepare(MODES, sr);
        plate();
        reset();
    }
    int finger = -1;
    void hand(World&, Touch what, int, float position, float how) override {
        if (what == FINGER) finger = how > 0 ? std::clamp(int(position*float(strung())),0,strung()-1) : -1;
    }
    void reset() override {
        finger = -1;
        std::fill(mem.begin(), mem.end(), 0.f);
        box.rest();
        active = shaped = false;
        for (auto& a : answer) a = {};
        for (auto& q : s) q = String {};
        at = 0; grain = 1; loud = thump = thumpV = scrape = airX[0] = airX[1] = airY[0] = airY[1] = 0;
    }

    // ---------------------------------------------------------------- movement
    void begin(World& w) override {
        b = {};
        tune(w);
        const int n = int(w.dial(D::COUNT));
        for (int i = 0; i < MOST; ++i) { b.there[i] = i < n ? 1.f : 0.f; b.pin[i].was = b.pin[i].is = b.home[i]; }
        b.bar.was = b.bar.is = w.dial(D::BOTTLE);
        b.ring.was = b.ring.is = w.dial(D::RING) * 0.01f;
        b.press = b.pressWas = w.dial(D::PRESS) * 0.01f;
        b.grams = w.dial(D::WEIGHT) * 0.001f; b.gauge = w.dial(D::THICK);
        b.rub = b.rubWas = w.dial(D::TOUCH) * 0.01f;
        b.rev = w.dial(D::TAPE) / WHEEL;
    }
    void step(World& w) override {
        if (tune(w)) { for (float& p : b.pull) p = 0; b.key = 0; b.chord = 0; }
        if (w.dial(D::KEYS) != 1) b.key = 0;
        const float swift = 4.7f / w.dial(D::SLIDE);
        slide(b.bar, std::min(36.f, w.dial(D::BOTTLE) + b.key), swift, w.dt);
        slide(b.ring, w.dial(D::RING) * 0.01f, swift, w.dt);
        const int n = int(w.dial(D::COUNT));
        const float soon = std::min(1.f, w.dt * 40);
        for (int i = 0; i < MOST; ++i) {
            slide(b.pin[i], std::clamp(b.home[i] + b.pull[i], 22.f, 100.f), swift, w.dt);
            b.there[i] = near(b.there[i], i < n ? 1.f : 0.f, soon);
        }
        b.hop = near(b.hop, 0, std::min(1.f, w.dt * 9));
        b.pressWas = b.press;
        b.press = w.dial(D::PRESS) * 0.01f * (1 - b.hop);
        b.grams = w.dial(D::WEIGHT) * 0.001f; b.gauge = w.dial(D::THICK);
        b.wet = b.wet > 1e-3f ? b.wet * (1 - w.dt / 20) : 0;
        if ((w.now & 3) == 0) blow(w);
        // Other things may begin after us. Read their wind only once
        // every body has been put back at the start of the round.
        if (w.now == 0) b.wind = b.breeze;
        b.windWas = b.wind;
        b.wind = near(b.wind, b.breeze, std::min(1.f, w.dt * 25));
        b.rubWas = b.rub;
        b.rub = w.dial(D::TOUCH) * 0.01f;
        b.rev = near(b.rev, b.belt > 0 ? b.belt : w.dial(D::TAPE) / WHEEL, std::min(1.f, w.dt * 12));
        b.tape += double(b.rev) * w.dt;
        if (b.tape > 4096) b.tape -= 4096;
        b.belt = 0;
        shaped = false;
        active = !still();
        if (!w.silent) listen(w);
        b.since = std::min(b.since + 1, 1000000L);
    }

    // ---------------------------------------------------------------- the five questions
    void knocked(World& w, float how) override {
        b.hop = std::min(0.95f, b.hop + how);
        if (!w.silent) thump += how;
        w.knock(0.3f * how, w.deep);
    }
    void wetted(World&, float grams) override { b.wet = std::min(1.f, b.wet + grams / 20); }
    void turned(World&, float rev) override { b.belt = std::fabs(rev); }
    float turns() const override { return b.rev; }
    // what drops on the strings plucks the one it lands on, and is thrown up again
    bool meets(World& w, Loose& q) override {
        if (q.at.z < OVER - 2 || q.at.z > OVER + q.r + 0.5f || q.v.z >= 0) return false;
        const Vec here = w.me().local(q.at);
        if (std::fabs(here.x) > 5.5f + q.r || std::fabs(here.y) > LONG / 2) return false;
        const float a = w.me().turn, x = here.x;
        const int n = int(w.dial(D::COUNT)), i = std::clamp(int((x / 11 + 0.5f) * float(n)), 0, n - 1);
        if (!w.silent) pluck(i, std::min(1.f, -q.v.z * std::sqrt(q.grams) / 500), 0.8f);
        const float up = -0.7f * q.bounce * q.v.z, way = w.dice(uint32_t(w.now)) < 0.5f ? -1.f : 1.f, roll = up < 25 ? 45 : 5; // (it does not come to rest there: it rolls off)
        q.v = { q.v.x + way * roll * s88m::cos(a), q.v.y + way * roll * s88m::sin(a), std::max(up, 25.f) };
        return true;
    }

    // ---------------------------------------------------------------- played
    void transmitted(World& w, const Blow& q, float dv) override {
        thump += .4f*dv;
        const float where = .5f + w.me().local(q.at).x/11;
        const int count = strung();
        for (int i = 0; i < count; ++i) {
            const float distance = std::fabs(where - (float(i)+.5f)/float(count));
            const float u = World::some(q.n + uint32_t(i)*977u);
            answer[i].y += dv*(.23f+.5f*u)*(.6f+.6f/(1+distance*6))*(u>.5f ? 1 : -1);
        }
    }
    void key(World& w, int note, float how) override {
        const int way = int(w.dial(D::KEYS)), n = int(w.dial(D::COUNT));
        if (float(b.since) * w.dt > 0.05f) { b.used = 0; b.chord = 0; }
        b.since = 0;
        if (b.chord < MOST) b.struck[b.chord++] = note;
        int best = -1;
        float least = 1e9f;
        const float bar = w.dial(D::BOTTLE) + b.key;
        const auto ask = [&](int i, float far) { if ((b.used >> i & 1) && b.chord <= n) far += 1000; if (far < least) { least = far; best = i; } };
        if (way == 0) {
            float to = float(note); // (a note its strings do not reach is played an octave or more nearer)
            while (to > b.home[n - 1] + bar + 6 && to > b.home[0] + 12) to -= 12;
            while (to < b.home[0] + bar - 6) to += 12;
            for (int i = 0; i < n; ++i) ask(i, std::fabs(b.home[i] + bar - to));
        } else if (way == 1 && b.chord == 1) { // the bottle goes there, over the highest string that has the note
            for (float& p : b.pull) p = 0;
            for (int i = 0; i < n; ++i) { const float up = float(note) - b.home[i]; ask(i, up < 0 ? 200 - up : up); }
            b.key = std::max(0.f, float(note) - b.home[best]);
            b.pull[best] = std::min(0.f, float(note) - b.home[best]);
        } else { // the string that has the least way to go is pulled to the note
            const float key = way == 1 ? b.key : 0;
            for (int i = 0; i < n; ++i) ask(i, std::fabs(b.home[i] + b.pull[i] + key - float(note)));
            b.pull[best] = float(note) - key - b.home[best];
        }
        b.used |= 1u << best;
        // a chord: the strings that have none of its notes go to the nearest one, so wind and tape sing the same chord
        if (way == 2 && b.chord > 1) for (int i = 0; i < n; ++i) {
            if (b.used >> i & 1) continue;
            float off = 99;
            for (int k = 0; k < b.chord; ++k) { float d = std::fmod(float(b.struck[k]) - b.home[i] + 1200, 12.f); if (d > 6) d -= 12; if (std::fabs(d) < std::fabs(off)) off = d; }
            b.pull[i] = off;
        }
        if (!w.silent) pluck(best, std::clamp(.25f + .75f * how, 0.f, 1.f), w.dial(D::HARD) * .01f);
    }

    // ---------------------------------------------------------------- sound
    void play(World& w, const Sound& in, Sound& out, int n) override {
        const float hears = w.dial(D::HEARS) * 0.01f;
        const float wood = w.dial(D::WOOD) * 0.01f;
        if (!active && !still()) active = true; // a key between steps
        int first = 0;
        if (!active) {
            while (first < n && in.l[0][first] == 0 && in.r[0][first] == 0) ++first;
            active = first < n;
        }
        if (active) bridge(w, in, out, first, n, hears, wood);

        std::array<float, STEP> air {};
        if (hears > 0) air = w.heard({ w.me().x, w.me().y, OVER }, 0.75f);
        for (int k = 0; k < n; ++k) {
            double sum = 0;
            for (int i = 0; i < MOST; ++i)
                sum += b.there[i] * answer[i].tick(hears * air[k]);
            const float reply = float(sum * (0.75 / MOST));
            if (w.thrown()) w.conduct(k,3*reply);
            out.l[0][k] = softTop(out.l[0][k] + reply);
            out.r[0][k] = softTop(out.r[0][k] + reply);
        }
    }
private:
    // Rotation preserves length. Each tick replaces a fraction of it
    // with the incoming sound. Even at unison the averaged reply is
    // at most 3/4 of the largest input, independent of pitch and decay.
    struct Response {
        double x = 0, y = 0, c = 0, s = 0, take = 0;
        double tick(double input) {
            const double next = c * x - s * y + take * input;
            y = s * x + c * y;
            x = next;
            return x;
        }
    } answer[MOST];
    bool active = false, shaped = false;

    void listen(const World& w) {
        // Air loses the note faster than a plucked string does.
        const double loss = std::max(2.5, 6.9 / w.dial(D::RINGS));
        const double keep = s88m::exp(-loss * (1 + 6 * b.wet) / sr);
        for (int i = 0; i < MOST; ++i) {
            Response& a = answer[i];
            if (!(w.now & 15) && a.x*a.x+a.y*a.y > 1e-12 && w.thrown() && i < strung()) {
                const float x = 11*((float(i)+.5f)/float(strung())-.5f);
                if (finger == i || padded(w,{x,0,OVER},{.85f,LONG*.5f,1})) {
                    const double pad = s88m::exp(-16*w.dt*(finger == i ? 90 : 14));
                    a.x *= pad; a.y *= pad;
                }
            }
            const float note = b.pin[i].is + b.press * b.bar.is - 1.4f * b.wet;
            const double angle = 6.283185307 * 440 * s88m::exp2((note - 69) / 12) / sr;
            a.c = keep * s88m::cos(angle);
            a.s = keep * s88m::sin(angle);
            a.take = (1 - keep) * b.there[i];
        }
    }

    void bridge(World& w, const Sound& in, Sound& out, int first, int n,
                float hears, float wood) {
        const int many = strung();
        // A host boundary must not restart the slide or change its slope.
        if (!shaped) {
            for (int i = 0; i < many; ++i) {
                shape(w, i);
                if (s[i].moves)
                    for (int j = 0; j < w.into + first; ++j) s[i].go();
            }
            shaped = true;
        }

        // the strings on the box: each turned to face the bridge at its own place across it
        const float into = 0.35f + wood;
        float z0 = 0, z1 = 0, z2 = 0;
        for (int i = 0; i < many; ++i) { String& q = s[i]; q.lean = many > 1 ? 2 * float(i) / float(MOST - 1) - 1 : 0; q.hold = into * b.there[i]; const float z = q.hold * q.hold; z0 += z; z1 += z * q.lean; z2 += z * q.lean * q.lean; }
        // (1 + Y Z)^-1, for the bridge's two ways to move: up and down, and rocking
        const float m00 = 1 + Y[0][0] * z0 + Y[0][1] * z1, m01 = Y[0][0] * z1 + Y[0][1] * z2, m10 = Y[0][1] * z0 + Y[1][1] * z1, m11 = 1 + Y[0][1] * z1 + Y[1][1] * z2;
        const float det = 1 / (m00 * m11 - m01 * m10);

        const float glassy = std::fabs(b.bar.v) * LONG * s88m::exp2(-b.bar.is / 12) * 0.0578f; // cm a second the bottle slides
        const float grit = std::min(glassy, 150.f) * 1.1e-5f * b.press, corner = std::min(0.6f, 0.04f + glassy * 0.004f);
        const float rub = 0.5f * (b.rubWas + b.rub), run = b.rev * WHEEL * 0.0015f;
        const float wind = 0.5f * (b.windWas + b.wind);
        const bool blown = wind > 8, rubbed = rub > 0.002f;
        if (blown) for (int i = 0; i < many; ++i) eddies(i, wind);
        const float shut = float(1 / sr), bare = 0.45f + 2.0f * (1 - wood);
        const float knockIn = std::min(1.f, float(900 / sr));

        for (int k = first; k < n; ++k) {
            unit::Real f0[3];
            box.free(f0, 3);
            // what is led in, and a blow: a push on the box's top
            thumpV += knockIn * (thump - thumpV); thump *= 1 - 2 * knockIn; if (thump < 1e-6f) thump = 0;
            const float wired = 0.5f * (in.l[0][k] + in.r[0][k]);
            const float led = hears * wired;
            const float push = led * HEARD + thumpV * THUMP;
            const float shake = led * SHAKE; // (it moves the box bodily too, and the strings' ends with it)
            float a0 = 0, a1 = 0, sum = 0, side = 0;
            if (grit > 0) scrape += corner * (w.some(++grain) * 2 - 1 - scrape);
            for (int i = 0; i < many; ++i) { // what arrives, at the bridge and at either side of the ring and the bottle
                String& q = s[i];
                if (q.moves) q.go();
                const float* m = &mem[size_t(i * RAILS) * size];
                q.toBridge = lose(q.la, read(m, q.ta)); q.fromBridge = read(m + size, q.ta);
                q.toRing = lose(q.lb, read(m + 2 * size, q.tb)); q.fromRing = read(m + 3 * size, q.tb);
                q.fromPin = -lose(q.lc, read(m + 4 * size, q.tc));
                const float f = q.hold * (q.toBridge - 0.5f * shake);
                a0 += f; a1 += f * q.lean;
                sum += q.toBridge * b.there[i]; side += q.toBridge * b.there[i] * q.lean;
            }
            // the bridge: its speed with every string on it, exactly
            const float r0 = float(f0[0]) + Y[0][2] * push + 2 * (Y[0][0] * a0 + Y[0][1] * a1), r1 = float(f0[1]) + Y[1][2] * push + 2 * (Y[0][1] * a0 + Y[1][1] * a1);
            const float v0 = (m11 * r0 - m01 * r1) * det, v1 = (m00 * r1 - m10 * r0) * det;
            const unit::Real e[3] = { 2 * a0 - z0 * v0 - z1 * v1, 2 * a1 - z1 * v0 - z2 * v1, push };
            float o[2];
            box.step(e, 3, o, 2, false);

            for (int i = 0; i < many; ++i) {
                String& q = s[i];
                float* m = &mem[size_t(i * RAILS) * size];
                const size_t j = at & (size - 1);
                m[size + j] = snap(q.hold * (v0 + q.lean * v1) + shake - q.toBridge);
                q.ring = (q.fromBridge + q.toRing + q.mass * q.ring) * q.light;
                m[j] = snap(q.ring - q.fromBridge);
                m[3 * size + j] = snap(q.ring - q.toRing);
                const float g = q.by * (q.fromRing + q.fromPin) + (grit > 0 ? grit * scrape * (1 + 0.3f * q.lean) : 0.f);
                m[2 * size + j] = snap(g - q.fromRing);
                m[4 * size + j] = snap(g - q.fromPin);
                if (q.finger.pick > 0 || std::fabs(q.soft) > 1e-7f) {
                    const float step = std::min(1 - q.finger.travel, shut / (.00055f + .0026f * (1 - q.finger.hard)));
                    const float pull = q.finger.pick > 0 && step > 0 ? q.finger.impact(0, shut) / step : 0.f;
                    q.soft += q.flesh * (pull - q.soft);
                    q.soft2 += q.flesh * (q.soft - q.soft2);
                    add(m, q, q.whole * 0.17f, q.soft2 * PLUCK);
                    if (q.finger.pick <= 0 && std::fabs(q.soft) + std::fabs(q.soft2) < 1e-6f) q.soft = q.soft2 = 0;
                }
                if (rubbed) {
                    const float d = q.whole * 0.11f, slip = run - port(m, q, d);
                    add(m, q, d, (0.5f / RUB) * strings::Contact::friction(slip * RUB, rub * 0.75f) * b.there[i]);
                }
                if (blown) { // the wake: q and p go round 0.2 U / d times a second, at a size of about 2
                    const float d = q.whole * q.spot, v = port(m, q, d), dv = v - q.vWas;
                    q.vWas = v;
                    q.wp += q.turn * (-q.wq - 0.3f * (q.wq * q.wq - 1) * q.wp) + std::clamp(q.pushed * dv, -0.3f, 0.3f);
                    q.wq += q.turn * q.wp;
                    q.wp = std::clamp(q.wp, -5.f, 5.f); q.wq = std::clamp(q.wq, -5.f, 5.f);
                    add(m, q, d, (q.lift * q.wp - q.drag * v) * b.there[i]);
                }
                q.swing = std::max(std::fabs(q.toBridge) + std::fabs(q.toRing), q.swing * fall);
                loud = std::max(loud, q.swing);
            }
            // out: the box, and a little of the bridge's own push, which has the top that the box is too heavy for
            const float l = o[0] * BOX + (sum + 0.4f * side) * bare, r = o[1] * BOX + (sum - 0.4f * side) * bare;
            const float hl = l - airX[0] + high * airY[0], hr = r - airX[1] + high * airY[1];
            airX[0] = l; airX[1] = r; airY[0] = snap(hl); airY[1] = snap(hr);
            out.l[0][k] = hl; out.r[0][k] = hr;
            loud = std::max(std::fabs(hl) + std::fabs(hr), loud * fall);
            ++at;
        }
        if (w.into + n == STEP) box.still();
    }
public:
    bool quiet() const override {
        for (const auto& a : answer)
            if (a.x * a.x + a.y * a.y > 1e-12) return false;
        return still();
    }
    // the bottle in semitones; the ring, 0..1; which overtone the wind picks on the thickest string; the tape's turns, and how
    // fast; then how far each string swings, in metres
    int tell(float* t) const override {
        t[0] = b.bar.is; t[1] = std::min(b.ring.is, s88m::exp2(-b.bar.is / 12) - 0.04f); t[2] = b.wind > 8 ? 0.2f * b.wind / (thick(0) * hertz(0)) : 0.f;
        t[3] = float(b.tape - std::floor(b.tape)); t[4] = b.rev;
        for (int i = 0; i < MOST; ++i) {
            const auto& a = answer[i];
            const float swing = s[i].swing + float(std::hypot(a.x, a.y)) / MOST;
            t[5 + i] = b.there[i] < 0.01f ? 0.f :
                swing * (SWIFT * 0.01f / 6.2831853f) / hertz(i);
        }
        return 12;
    }

private:
    static constexpr int RAILS = 5;           // to the bridge, from it; to the ring, from it; behind the bottle, there and back
    static constexpr float PLUCK = 0.16f, HEARD = 14.f, SHAKE = 0.0085f, THUMP = 160.f, BOX = 16.f;

    // a place a while ago, between four samples
    struct Tap {
        int i = 2; float a = 0, b = 1, c = 0, d = 0;
        void to(float len) {
            i = int(len);
            const float t = len - float(i), u = t + 1, v = t - 1, x = t - 2;
            a = -t * v * x * (1.f / 6); b = u * v * x * 0.5f; c = -u * t * x * 0.5f; d = u * t * v * (1.f / 6);
        }
    };
    struct Loss { float gain = 1, dull = 0, y = 0; }; // what the string loses along one piece: of all of it, and of the top
    struct String {
        Tap ta, tb, tc;
        float A = 0, B = 0, C = 0, dA = 0, dB = 0, dC = 0; // the pieces, in samples, and how they change
        int returning = 0;
        Loss la, lb, lc;
        float whole = 100, near = 30;         // from the bridge to the bottle, and to the ring
        float toBridge = 0, fromBridge = 0, toRing = 0, fromRing = 0, fromPin = 0;
        float ring = 0, mass = 0, light = 1, by = 0;
        float hold = 1, lean = 0;
        strings::Contact finger {};
        float soft = 0, soft2 = 0, flesh = 0.3f;
        float wq = 0.1f, wp = 0, vWas = 0, turn = 0, pushed = 0, lift = 0, drag = 0, spot = 0.3f;
        float swing = 0;
        bool moves = false;
        void go() { A += dA; B += dB; C += dC; ta.to(A); tb.to(B); tc.to(C); }
    } s[MOST];

    double sr = 48000;
    size_t size = 1024, at = 0;
    std::vector<float> mem = std::vector<float>(size_t(MOST * RAILS) * 1024);
    unit::ModeBank box;
    float Y[2][3] = {};
    float loud = 0, thump = 0, thumpV = 0, scrape = 0, airX[2] = {}, airY[2] = {}, high = 0, fall = 0;
    uint32_t grain = 1;

    static float near(float is, float to, float k) { return std::fabs(to - is) < 1e-5f ? to : is + (to - is) * k; }
    static void slide(Slid& q, float to, float swift, float dt) {
        q.was = q.is;
        if (q.is == to && q.v == 0) return;
        q.v += ((to - q.is) * swift * swift - 2 * swift * q.v) * dt;
        q.is += q.v * dt;
        if (std::fabs(to - q.is) < 2e-5f && std::fabs(q.v) < 1e-3f) { q.is = to; q.v = 0; }
    }
    static float snap(float v) { return v < 1e-15f && v > -1e-15f ? 0.f : v; }
    static float softTop(float v) { const float a = std::fabs(v); return a < 0.8f ? v : std::copysign(0.8f + (a - 0.8f) / (1 + 0.6f * (a - 0.8f)), v); }
    static float lose(Loss& q, float x) { q.y = snap(x + q.dull * (q.y - x)); return q.gain * q.y; }
    float read(const float* m, const Tap& t) const {
        const size_t k = at - size_t(t.i), z = size - 1;
        return m[(k + 1) & z] * t.a + m[k & z] * t.b + m[(k - 1) & z] * t.c + m[(k - 2) & z] * t.d;
    }
    bool still() const { return loud < 4e-6f && thump <= 0 && b.wind <= 8 && b.windWas <= 8 && b.rub <= 0.002f && b.rubWas <= 0.002f && !plucked(); }
    bool plucked() const { for (const String& q : s) if (q.finger.pick > 0) return true; return false; }
    int strung() const { int n = MOST; while (n > 1 && b.there[n - 1] < 1e-4f) --n; return n; }

    // the open strings, in the song's key and scale. True if they are others than they were
    bool tune(const World& w) {
        const int way = int(w.dial(D::TUNED)), low = 12 * int(w.dial(D::LOW)) + 12 + w.key;
        const auto has = [&](int n) { return (w.scale >> n & 1) != 0; };
        const int third = has(4) ? 4 : has(3) ? 3 : has(5) ? 5 : has(2) ? 2 : 4, fifth = has(7) ? 7 : has(6) ? 6 : has(8) ? 8 : 7;
        int to[MOST];
        if (way == 0) for (int& v : to) v = 0;
        else if (way == 1) for (int i = 0; i < MOST; ++i) to[i] = 12 * (i / 2) + (i & 1 ? fifth : 0);
        else if (way == 2) { const int c[MOST] = { 0, fifth, 12, 12 + third, 12 + fifth, 24, 24 + third }; std::copy_n(c, MOST, to); }
        else {
            const uint32_t from = w.scale == 0xFFF ? 0x295u : w.scale; // (all twelve is no scale to tune to: five of them)
            for (int i = 0, n = 0; i < MOST; ++n) if (from >> (n % 12) & 1) to[i++] = n;
        }
        bool other = false;
        for (int i = 0; i < MOST; ++i) {
            const float v = float(low + to[i]) + (w.dice(uint32_t(40 + i)) - 0.5f) * (way == 0 ? 0.07f : 0.03f);
            if (std::fabs(v - b.home[i]) > 1e-4f) { b.home[i] = v; other = true; }
        }
        return other;
    }
    // the wind across the strings: another's, and its own draught, which comes and goes
    void blow(World& w) {
        const Put& p = w.me();
        const Vec v = w.wind({ p.x, p.y, OVER }, w.self);
        const float over = v.x * s88m::cos(p.turn) + v.y * s88m::sin(p.turn);
        const float own = w.dial(D::DRAUGHT) * (1 + 0.28f * w.drift(21, double(w.now) * w.dt * 0.45) + 0.08f * w.drift(600, double(w.now) * w.dt * 1.9));
        b.breeze = std::sqrt(over * over + v.z * v.z) + own;
    }
    void pluck(int i, float how, float hard) {
        String& q = s[i];
        q.finger.hard = hard; q.finger.pick = how; q.finger.travel = q.finger.load = 0;
        q.flesh = 1 - s88m::exp(float(-6.2831853 * std::min(0.45 * sr, 900. * s88m::exp2(3.6 * hard + 1.2 * how)) / sr));
    }

    // where the ring and the bottle are on string i, at the start of these samples and at their end
    void shape(const World& w, int i) {
        String& q = s[i];
        float A[2], B[2], C[2];
        for (int k = 0; k < 2; ++k) {
            const float bar = k ? b.bar.is : b.bar.was;
            const float ring = k ? b.ring.is : b.ring.was;
            const float press = k ? b.press : b.pressWas;
            const float note = (k ? b.pin[i].is : b.pin[i].was) - 1.4f * b.wet;
            const float all = float(sr) / (880 * s88m::exp2((note - 69) / 12));
            const float open = std::max(s88m::exp2(-bar / 12), std::min(1.f, 8 / all));
            float whole = open * all;
            const float behind = std::max(3.f, all - whole);
            whole -= (1 - press) * std::max(0.f, whole + behind - all); // (lifted, the whole string sounds, and is no longer than it is)
            // At 44.1 kHz a high note can have less than six samples
            // left. Share them equally without flattening the pitch.
            whole = std::max(4.02f, whole);
            const float margin = std::min(3.f, whole * 0.5f);
            const float to = std::clamp(ring * all, margin, whole - margin);
            // it was tuned with its ring on, as long as the ring is light: Rayleigh's rule for a weight on a string
            const float m = 0.5e-3f * b.grams * float(sr) / HEAVY, r = s88m::sin(3.14159265f * to / whole), slow = 1 / std::sqrt(1 + 4 * m / whole * r * r);
            const float mend = 1 + (slow - 1) * std::clamp((slow - 0.7f) * 5, 0.f, 1.f);
            if (k) { q.mass = m; q.light = 1 / (1 + m); q.whole = whole * mend; q.near = to * mend; const float p2 = press * press; q.by = 1 / (1 + 4000 * p2 * p2 * p2 + 3 * p2); }
            A[k] = to * mend; B[k] = (whole - to) * mend; C[k] = 2 * behind;
        }
        const float rings = float(6.9 / (w.dial(D::RINGS) * sr)) * (1 + 6 * b.wet) + (1 - b.there[i]) * 0.004f;
        const float top = TOP * float(sr / 48000) * (0.5f + w.dial(D::THICK) * 10) * (1 + 5 * b.wet) * s88m::pow(5 / w.dial(D::RINGS), 0.4f);
        const float la = lossy(q.la, 2 * A[1], rings, top), lb = lossy(q.lb, 2 * B[1], rings, top), lc = lossy(q.lc, C[1], rings, top);
        for (int k = 0; k < 2; ++k) { A[k] = std::max(2.01f, A[k] - 0.5f * la); B[k] = std::max(2.01f, B[k] - 0.5f * lb); C[k] = std::max(2.01f, C[k] - lc); }
        // A pulled pin or bottle can go home in one step at the round.
        // Bring the three read heads back over 100 ms instead of skipping
        // a piece of a wave. A fresh string has no previous delays.
        const int steps = int(0.100 * sr / STEP);
        if (w.now == 1 && q.A > 0 && (q.A != A[0] || q.B != B[0] || q.C != C[0]))
            q.returning = steps;
        if (q.returning > 0) {
            const auto remaining = [steps](int n) {
                const float f = float(n) / float(steps);
                return f * f * (3 - 2 * f);
            };
            const float keep = remaining(q.returning - 1) / remaining(q.returning);
            const auto glide = [&](float* d, float last) {
                d[0] = last;
                d[1] += (last - d[1]) * keep;
            };
            glide(A, q.A); glide(B, q.B); glide(C, q.C);
            --q.returning;
        }
        const float per = 1.f / STEP;
        q.dA = (A[1] - A[0]) * per; q.dB = (B[1] - B[0]) * per; q.dC = (C[1] - C[0]) * per;
        q.A = A[0]; q.B = B[0]; q.C = C[0];
        q.moves = q.dA != 0 || q.dB != 0 || q.dC != 0;
        q.ta.to(q.A); q.tb.to(q.B); q.tc.to(q.C);
    }
    // a piece this long loses so much of all of it, and more of the top. Gives how late the losing is, in samples
    static constexpr float TOP = 2.0e-4f;
    static float lossy(Loss& q, float len, float rings, float top) {
        const float e = std::max(1e-4f, 2 * top * len), p = (2 * e + 1 - std::sqrt(4 * e + 1)) / (2 * e);
        q.gain = 1 / (1 + rings * len); q.dull = p;
        return p / (1 - p);
    }
    float thick(int i) const { return b.gauge * (1.45f - 0.14f * float(i)); } // cm. The first string is the thickest
    float hertz(int i) const { return 440 * s88m::exp2((b.pin[i].is + b.bar.is - 69) / 12); }
    void eddies(int i, float wind) {
        String& q = s[i];
        const float thick = this->thick(i), turn = 6.2831853f * 0.2f * wind / thick; // radians a second
        q.turn = std::min(0.9f, turn / float(sr));
        q.pushed = 12 * SWIFT / (thick * std::max(200.f, turn));
        q.lift = LIFT * (wind * wind / 40000) * std::sqrt(thick / 0.05f) / (1 + wind * wind / 90000);
        q.drag = 4e-6f * wind;
        q.spot = 0.29f + 0.031f * float(i);
    }
    static constexpr float LIFT = 2.4e-4f, RUB = 4;

    // a place d samples up from the bridge: how fast the string moves there, and a push on it
    struct Spot { float *up, *down; size_t a, b; float f, g; };
    using Thing::spot;
    Spot spot(float* m, const String& q, float d) const {
        const bool low = d < q.near;
        const float far = low ? q.near - d : q.whole - d, here = std::max(0.f, low ? d : d - q.near), f = std::floor(std::max(0.f, far)), g = std::floor(here);
        return { low ? m : m + 2 * size, low ? m + size : m + 3 * size, at - size_t(f), at - size_t(g), std::max(0.f, far) - f, here - g };
    }
    float port(float* m, const String& q, float d) const {
        const Spot p = spot(m, q, d); const size_t z = size - 1;
        return p.up[p.a & z] * (1 - p.f) + p.up[(p.a - 1) & z] * p.f + p.down[p.b & z] * (1 - p.g) + p.down[(p.b - 1) & z] * p.g;
    }
    void add(float* m, const String& q, float d, float v) const {
        const Spot p = spot(m, q, d); const size_t z = size - 1;
        p.up[p.a & z] += v * (1 - p.f); p.up[(p.a - 1) & z] += v * p.f; p.down[p.b & z] += v * (1 - p.g); p.down[(p.b - 1) & z] += v * p.g;
    }

    // the box's top: spruce, 60 by 17 cm, stiff along the grain. Its 48 lowest modes, and how each has hold of the bridge, of
    // what pushes from outside, and of either side of the room
    void plate() {
        struct M { float hz; int m, n; } all[14 * 8];
        int many = 0;
        for (int m = 1; m <= 14; ++m) for (int n = 1; n <= 8; ++n) {
            const float a = 27.f * float(m * m), c = 64.f * float(n * n);
            all[many++] = { std::sqrt(a * a + c * c + 0.7f * a * c) * (1 + 0.05f * (World::some(uint32_t(m * 31 + n * 977)) - 0.5f)) + 22, m, n };
        }
        std::sort(all, all + many, [](const M& x, const M& y) { return x.hz < y.hz; });
        const auto wave = [](int n, float x) { return s88m::sin(3.14159265f * float(n) * x); };
        box.count(MODES);
        for (int k = 0; k < MODES; ++k) {
            const M& q = all[k];
            const float g = box.mode(k, q.hz, 7 + 0.05 * double(q.hz)), along = wave(q.m, 0.13f), out = std::min(1.f, std::sqrt(q.hz / 500));
            box.b[0][k] = GRIP * g * along * wave(q.n, 0.46f);
            box.b[1][k] = GRIP * g * along * 0.5f * (wave(q.n, 0.8f) - wave(q.n, 0.2f));
            box.b[2][k] = GRIP * g * wave(q.m, 0.41f) * wave(q.n, 0.37f);
            box.op[0][k] = out * wave(q.m, 0.27f) * wave(q.n, 0.31f);
            box.op[1][k] = out * wave(q.m, 0.72f) * wave(q.n, 0.36f);
            box.oq[0][k] = box.oq[1][k] = 0;
        }
        for (int i = 0; i < 2; ++i) for (int k = 0; k < 3; ++k) Y[i][k] = float(box.Y(i, k));
    }
    static constexpr float GRIP = 0.45f;
};

} // namespace tabletop
} // namespace s88
