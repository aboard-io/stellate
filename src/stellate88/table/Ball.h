// The trapped ball (ui/table/things/ball). In C++ and not in SPL because its strokes are not on a clock: each one follows
// from the last, at its own moment between two samples, a thousand and more in a second when the bat is low.
//
// The ball goes up from the drum, strikes the bat if it gets that far, and comes down. It is a body of the engine's (Bodies.h), and so are the drum
// and the bat to it: the engine says when it is where and how fast, and the wind has it as it has anything. A thread holds it over the drum, until it is
// pulled too far. Where the bat is so low that there are more than some twenty rounds a second, the ball is a note: the engine steps five hundred
// times a second and cannot follow that. There it only falls between two strokes, so the next one is an exact sum (`fly`), and the engine has it back when it is slower.
// The time of a round is what the height of the bat makes it: 2h / v when it is low. The
// drum works at each stroke, throwing the ball back as fast as that stroke needs, and no harder than PUSH allows. A bat that
// is moving when it is struck adds its own speed, so a bat brought down sweeps the pitch up by itself.
#pragma once
#include "World.h"

namespace s88 {
namespace tabletop {

class Ball : public Thing {
    using D = dials::ball;
    static constexpr float G = 981, R = 2;        // cm: a table tennis ball
    static constexpr float DRUM = 12;             // the drum's height
    static constexpr int MOST = 16, MODES = 6;    // strokes in one step
    static constexpr float QUICK = 0.045f, NEAR = 2.5f; // rounds of so many seconds, and a bat so low, are not for the engine
    static constexpr float THREAD = 3.5f;           // cm: how far it can be pulled to a side

    struct Stroke { float at, how, bat; };        // at: samples into the step
    struct Body {
        float z = 0, v = 0;                       // over the drum, and how fast it goes up
        float bat = 20, batV = 0;                 // how high the bat is over it, and how it moves
        float round = 0.5f;                       // seconds from the last stroke to the next, as thrown
        float since = 0, phase = 0;
        float tone = 0;                           // the note it is on, or 0
        float shake = 0;
        int ball = -1, skin = -1, blade = -1;     // the ball while the engine has it, and what it strikes there
        float lies = -1, from = 0;                // where the bat was when the engine was told; seconds into this step from which `fly` goes on
        int windy = 0, told = 0;
        int note = -1;
        float hard = 0;                           // how hard the key was struck
        int down = 0, rests = 0, gone = 0, strokes = 0;
        Stroke stroke[MOST];
    } b;

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double sr_) override { sr = float(sr_); }
    void reset() override {
        b.down = 0;
        for (int m = 0; m < MODES; ++m) re[m] = im[m] = 0;
        for (Push& p : push) p.left = 0;
        loud = dc[0] = dc[1] = 0;
    }

    // ---- movement
    void begin(World& w) override {
        const int note = b.down ? b.note : -1;
        const float hard = b.hard;
        b = {};
        b.note = note; b.hard = hard; b.down = note >= 0;
        b.bat = height(w);
        if (idle(w)) { b.rests = 1; return; }
        b.v = -throws(w);                         // (it has just come down: the first stroke is on the first beat)
    }
    void step(World& w) override {
        if (!b.told) b.strokes = 0;               // (the engine has told of this step's by now)
        b.told = 0;
        b.shake *= 1 - 12 * w.dt;
        const float to = height(w), was = b.bat;
        const float most = 900 * w.dt;            // (an arm is no faster than that)
        b.bat += std::clamp((to - b.bat) * std::min(1.f, w.dt * 45), -most, most);
        b.batV = (b.bat - was) / w.dt;
        if (b.blade >= 0 && std::fabs(b.bat - b.lies) > 0.001f) { b.lies = b.bat; w.bodies->lead(b.blade, blade(w)); }
        if (w.crushed(w.self)) return; // (there is nothing left to bounce on)
        if (b.gone) return;
        if (b.rests) {
            if (idle(w) && (b.ball < 0 || !w.bodies->of(b.ball).awake)) return;
            if (!idle(w)) { back(w); b.rests = 0; b.z = 0; b.v = -throws(w); }
        }
        if (b.ball >= 0) held(w);
        if (b.gone) return;
        if (b.ball < 0) fly(w, was);
        b.from = 0;
        b.since += w.dt;
        b.phase = std::min(0.999f, b.since / std::max(1e-4f, b.round));
    }

    // ---- the engine's
    void builds(World& w) override {
        const Vec at = w.me().place({ 0, 0, 0 });
        b.ball = -1;
        b.skin = w.bodies->put(w, forms::ball::LIST[forms::ball::DRUM], { at, {} }, Held::STILL);
        b.blade = w.bodies->put(w, forms::ball::LIST[forms::ball::BAT], blade(w), Held::LED);
        b.lies = b.bat;
        if (b.rests && lets(w, 0, 0)) w.bodies->sleeps(b.ball);
    }
    bool met(World& w, const Strike& contact) override {
        if (contact.other == b.ball && b.ball >= 0) return true; // (the drum and the bat, which are told of it too)
        if (contact.body != b.ball || contact.rub || contact.other < 0 || (contact.other != b.skin && contact.other != b.blade)) return false;
        const float when = contact.when / float(w.sr);
        if (!b.told) b.strokes = 0;
        b.told = 1;
        if (contact.other == b.blade) {
            const float hit = contact.v.z - b.batV;
            if (hit <= 0) return true;
            w.bodies->sends(contact, { contact.v.x, contact.v.y, b.batV - BOUNCE * hit });
            stroke(w, when, hit, true);
            return true;
        }
        if (contact.v.z >= 0) return true;
        b.z = 0; b.v = contact.v.z;
        lands(w, when);
        if (!b.rests && quick()) { back(w); b.z = 0; b.from = when; } else w.bodies->sends(contact, { contact.v.x, contact.v.y, b.v });
        return true;
    }

    // ---- the five questions
    void knocked(World& w, float how) override {
        b.shake = std::min(1.f, b.shake + how);
        if (b.ball >= 0) { const Moving m = w.bodies->of(b.ball); if (m.is.at.z < DRUM + R + 3) { w.bodies->sends(b.ball, { m.v.x, m.v.y, std::fabs(m.v.z) + 160 * how }, m.spin); b.rests = 0; } }
        else if (!b.gone && b.z < 3) { b.v = std::fabs(b.v) + 160 * how; b.rests = 0; }
        if (how > 0.02f) w.knock(0.3f * how, w.deep);
    }
    bool meets(World& w, Loose& q) override {     // its own ball, come home by itself
        if (!b.gone || q.from != w.self || q.at.z < DRUM) return false;
        q.on = 0; b.gone = 0; b.z = 0; b.v = -60;
        return true;
    }

    // ---- played: a key is a height of the bat
    void key(World& w, int note, float how) override {
        b.note = note; b.hard = how; b.down = 1;
        if (b.gone) { Loose q; w.takeBack(q); b.gone = 0; b.z = 0; b.v = -throws(w); }
        if (b.rests) { back(w); b.rests = 0; b.z = 0; b.v = -throws(w); }
        b.tone = 0;
    }
    void held(World&, bool on) override { if (!on) b.down = 0; }

    // ---- sound
    void play(World& w, const Sound&, Sound& out, int n) override {
        const int skin = std::clamp(int(w.dial(D::SKIN)), 0, 3);
        tune(w, skin);
        const float hard = w.dial(D::HARD) * 0.01f;
        for (int i = 0; i < n; ++i) {
            const int here = w.into + i;
            for (int j = 0; j < b.strokes; ++j) if (int(b.stroke[j].at) == here) strike(b.stroke[j], hard);
            float f = 0, click = 0;
            for (Push& p : push) if (p.left > 0) { const float ring = s88m::sin(3.14159265f * p.left / p.all) * p.how; if (p.bat) click += ring; else f += ring; p.left -= 1; if (p.left < 0) p.left = 0; }
            float o = 0;
            for (int m = 0; m < MODES; ++m) {
                const float a = re[m] * c[m] - im[m] * s[m] + f * g[m], d = re[m] * s[m] + im[m] * c[m];
                re[m] = a * k[m]; im[m] = d * k[m];
                o += im[m];
            }
            const float raw = o + 0.10f * f + 0.16f * click;
            dc[1] = raw - dc[0] + 0.998f * dc[1]; dc[0] = raw;
            const float y = dc[1] * 0.85f, held_ = y / std::sqrt(1 + 1.1f * y * y);
            // (the drum is as wide as a hand: its higher modes lean a little to each side)
            const float side = 0.18f * (im[1] - im[2] + im[3]);
            out.l[0][i] = held_ + side; out.r[0][i] = held_ - side;
            loud = std::max(std::fabs(held_), loud * 0.9997f);
        }
    }
    bool quiet() const override { return (b.rests || b.gone) && loud < 1e-5f; }
    int tell(float* t) const override {
        t[0] = b.phase; t[1] = b.rests || b.gone ? 0 : 1 / std::max(1e-4f, b.round); t[2] = b.bat; t[3] = b.gone ? -1.f : top(); t[4] = b.shake; t[5] = b.tone; t[6] = b.ball >= 0 ? 1.f : 0.f;
        return 7;
    }

private:
    struct Push { float left = 0, all = 1, how = 0; int bat = 0; } push[12];
    float sr = 48000, loud = 0, dc[2] = {};
    float re[MODES] = {}, im[MODES] = {}, c[MODES] = {}, s[MODES] = {}, k[MODES] = {}, g[MODES] = {};
    float tuned[3] = { -1, -1, -1 }, rings = 1;
    int nextPush = 0;

    static float hz(float note) { return 440 * s88m::exp2((note - 69) / 12); }
    bool idle(const World& w) const { return w.dial(D::PUSH) <= 0.5f || (!w.running && !b.down); }
    float fastest(const World& w) const { return 40 + 3.4f * w.dial(D::PUSH) * (b.down ? 0.6f + 0.5f * b.hard : 1.f); }
    // a held key brings the bat to where the ball would strike as often as the note swings
    float height(const World& w) const { return b.down && b.note >= 0 ? std::max(0.02f, 0.5f * fastest(w) / hz(float(b.note))) : w.dial(D::BAT); }
    float top() const { return std::min(b.bat, G * b.round * b.round / 8); }

    // seconds from a throw at speed v to the next stroke, with the bat where it is
    float takes(float v) const {
        const float up = v * v - 2 * G * b.bat;
        if (up <= 0) return 2 * v / G;
        const float at = std::sqrt(up), back = at * BOUNCE;
        return (v - at) / G + (std::sqrt(back * back + 2 * G * b.bat) - back) / G;
    }
    static constexpr float BOUNCE = 0.94f;        // what the bat gives back
    // the speed that takes so long. A ball that only just reaches the bat takes the longest; harder or softer, it is back
    // sooner. Of the two ways to be on time the harder is taken
    float speedFor(float t, float most) const {
        const float reach = std::sqrt(2 * G * b.bat);
        if (most <= reach) return std::min(most, 0.5f * G * t);
        if (t >= takes(reach)) return reach;
        float lo = reach, hi = most;
        if (takes(hi) >= t) return hi;
        for (int i = 0; i < 18; ++i) { const float m = 0.5f * (lo + hi); (takes(m) > t ? lo : hi) = m; }
        return 0.5f * (lo + hi);
    }
    // how hard the drum throws it back now, and when it will be down again
    float throws(World& w, float when = 0) {
        const float most = fastest(w);
        float t = takes(most);
        b.tone = 0;
        if (b.down && b.note >= 0) { b.tone = float(b.note); t = 1 / hz(float(b.note)); }
        else if (w.dial(D::EASY) > 0) t = easy(w, t, when);
        const float v = speedFor(t, most * 1.25f);
        b.round = takes(v);
        return v;
    }
    // a time near t that is a beat, or a note of the scale
    float easy(World& w, float t, float when) {
        const float often = 1 / t;
        if (often > 32) {
            const float note = 69 + 12 * s88m::log2(often / 440);
            float best = note, far = 0.9f;
            for (int n = int(note) - 2; n <= int(note) + 3; ++n) {
                if (!(w.scale >> (((n - w.key) % 12 + 12) % 12) & 1)) continue;
                const float d = std::fabs(float(n) - note);
                if (d < far) { far = d; best = float(n); }
            }
            b.tone = best;
            return 1 / hz(best);
        }
        static constexpr float BEATS[] = { 8, 4, 3, 2, 1.5f, 1, 2 / 3.f, 0.5f, 1 / 3.f, 0.25f };
        const double a_second = w.inc16 * w.sr;
        if (a_second <= 0) return t;
        const float want = t * float(a_second), longest = takes(std::min(1.25f * fastest(w), std::sqrt(2 * G * b.bat))) * float(a_second);
        float beat = 0.25f, far = 9;
        for (const float q : BEATS) if (q <= longest) { const float d = std::fabs(s88m::log2(want / q)); if (d < far) { far = d; beat = q; } }
        // the next place on that beat, not nearer than half of one
        const double now = w.pos16 + double(when) * a_second;
        const double next = std::ceil((now + 0.5 * double(beat)) / double(beat) - 1e-6) * double(beat);
        return float((next - now) / a_second);
    }

    void stroke(World& w, float when, float how, bool bat) {
        if (b.strokes < MOST) b.stroke[b.strokes++] = { std::clamp(when * float(w.sr), 0.f, float(STEP) - 0.01f), std::min(1.4f, how / 260), bat ? 1.f : 0.f };
        if (bat) return;
        const float often = 1 / std::max(1e-4f, b.round);
        if (often < 30) { w.knock(0.06f * how / 260); w.hit(b.down ? b.note : 60, how / 320, when * float(w.sr)); }
    }
    bool quick() const { return b.round < QUICK || b.bat < NEAR; }
    Pose blade(const World& w) const { return { w.me().place({ 0, 0, DRUM + 2 * R + b.bat }), {} }; }
    // the engine has it from so many samples into this step
    bool lets(World& w, float v, float late) {
        const Vec at = w.me().place({ 0, 0, DRUM + R + b.z });
        b.ball = w.bodies->ball(w, R, 2.7f, Of::NYLON, at, { 0, 0, v }, {}, late);
        b.windy = 0;
        return b.ball >= 0;
    }
    void back(World& w) { if (b.ball >= 0) { w.bodies->take(b.ball); b.ball = -1; } }
    // while the engine has it: the thread, the wind, and whether it is a note by now
    void held(World& w) {
        const Moving& m = w.bodies->of(b.ball);
        const Put& p = w.me();
        if (!m.on) { b.ball = -1; b.z = 0; b.v = -60; return; }
        const float ahead = float(w.bodies->ahead(w)), v = m.v.z + G * ahead;
        b.z = std::clamp(m.is.at.z - DRUM - R - v * ahead + 0.5f * G * ahead * ahead, 0.f, std::max(0.f, b.bat)); b.v = v;
        if (b.bat < NEAR && !b.rests) { back(w); return; }
        const Vec off { m.is.at.x - p.x, m.is.at.y - p.y, 0 };
        if ((w.now & 15) == 0) { // (a low bat keeps the wind from it. In still air it goes up and down as in none)
            const int windy = b.bat >= 9 && length(w.wind(m.is.at, w.self)) > 60;
            if (windy != b.windy) { b.windy = windy; w.bodies->drags(b.ball, windy ? 1.f : 0.f); }
        }
        if (length(off) > THREAD) {
            Loose q;
            q.at = m.is.at; q.v = m.v; q.spin = m.spin; q.r = R; q.grams = 2.7f; q.bounce = 0.8f; q.drag = 1;
            const Vec out = off * (1 / length(off));
            q.at.x = p.x + out.x * 14; q.at.y = p.y + out.y * 14; // (past the drum's rim)
            back(w);
            if (w.letGo(q)) { b.gone = 1; b.strokes = 0; b.tone = 0; } else { b.z = 0; b.v = -60; }
        } else if (length(off) > 0.01f) w.bodies->push(b.ball, (off * -6 - Vec { m.v.x, m.v.y, 0 } * 1.5f) * (2.7f * w.dt), m.is.at);
    }
    // it is on the drum, and came with -b.v: how it leaves
    void lands(World& w, float when) {
        const float came = -b.v, soft = came * 0.86f;
        if (idle(w)) {
            if (came < 5) { b.rests = 1; b.z = b.v = 0; b.round = 1; if (came > 1) stroke(w, when, came, false); return; }
            b.v = soft; b.round = takes(soft); b.tone = 0;
        } else b.v = throws(w, when);
        stroke(w, when, came, false);
        b.z = 0; b.since = -when;
    }
    // the ball's way through one step: from one stroke to the next, each at its own moment
    void fly(World& w, float bat) {
        float left = w.dt - b.from, gone_ = b.from, h = bat + b.batV * b.from;
        const float bv = b.batV;
        for (int turn = 0; turn < MOST && left > 0; ++turn) {
            if (b.z <= 0 && b.v <= 0) {           // on the drum
                lands(w, gone_);
                if (b.rests) { if (lets(w, 0, 0)) w.bodies->sleeps(b.ball); return; }
                if (!quick() && lets(w, b.v, gone_ * float(w.sr))) return;
            }
            // the bat, met on the way: h + bv t = z + v t - G t t / 2. The drum: z + v t - G t t / 2 = 0
            const float ground = (b.v + std::sqrt(std::max(0.f, b.v * b.v + 2 * G * b.z))) / G;
            float roof = 1e9f;
            const float gap = h - b.z, rv = b.v - bv, q = rv * rv - 2 * G * gap;
            if (gap <= 1e-5f) { if (rv > 0) roof = 0; }
            else if (rv > 0 && q > 0) roof = 2 * gap / (rv + std::sqrt(q));
            const float t = std::min(ground, roof);
            if (t > left) { b.z = std::max(0.f, b.z + b.v * left - 0.5f * G * left * left); b.v -= G * left; h += bv * left; if (b.z > h) b.z = std::max(0.f, h); return; }
            b.v -= G * t; left -= t; gone_ += t; h += bv * t;
            if (roof < ground) {
                b.z = std::max(0.f, h);
                const float hit = b.v - bv;
                b.v = bv - BOUNCE * hit;
                stroke(w, gone_, hit, true);
                if (b.z <= 0 && b.v > 0) b.v = -b.v;
            } else { b.z = 0; b.v = std::min(b.v, -0.01f); }
        }
    }
    void strike(const Stroke& q, float hard) {
        Push& p = push[nextPush++ % 12];
        const bool bat = q.bat > 0;
        // a hard stroke is a short one
        const float ms = (bat ? 0.9f : 2.6f) * s88m::exp2(-3.2f * hard) / std::max(0.55f, std::sqrt(std::sqrt(q.how + 0.05f)));
        p.all = p.left = std::max(2.f, ms * 0.001f * sr);
        // (strokes that come before the last has died add up: as many as ring at once share what one has)
        const float at_once = rings / std::max(1e-4f, b.round);
        p.how = q.how * 22 / p.all * (bat ? 0.5f : 1.f) / std::sqrt(1 + 0.3f * at_once);
        p.bat = bat;
    }
    void tune(const World& w, int skin) {
        const float t = w.dial(D::TUNE), r = w.dial(D::RING);
        if (tuned[0] == float(skin) && tuned[1] == t && tuned[2] == r) return;
        tuned[0] = float(skin); tuned[1] = t; tuned[2] = r;
        static constexpr float HZ[4][MODES] = { { 128, 204, 273, 294, 339, 373 }, { 418, 733, 1137, 1722, 2494, 3631 }, { 523, 1371, 2280, 3117, 4020, 5210 }, { 1176, 2903, 5120, 7604, 9900, 12000 } };
        static constexpr float HOW[4][MODES] = { { 1, 0.7f, 0.5f, 0.34f, 0.3f, 0.22f }, { 0.7f, 0.8f, 0.6f, 0.5f, 0.35f, 0.2f }, { 1, 0.6f, 0.34f, 0.2f, 0.1f, 0.05f }, { 0.9f, 0.6f, 0.4f, 0.22f, 0.1f, 0.05f } };
        static constexpr float GAIN[4] = { 0.5f, 0.3f, 0.5f, 0.3f };
        static constexpr float LONG[4] = { 1, 1.2f, 0.3f, 1.8f };
        rings = r * LONG[skin];
        for (int m = 0; m < MODES; ++m) {
            const float f = std::min(HZ[skin][m] * t, sr * 0.42f), a = 6.2831853f * f / sr;
            const float secs = r * LONG[skin] / (1 + 0.45f * float(m));
            c[m] = s88m::cos(a); s[m] = s88m::sin(a); k[m] = s88m::exp(-6.9f / (secs * sr)); g[m] = HOW[skin][m] * GAIN[skin] * std::min(1.f, 0.1f + a * 6);
        }
    }
};

} // namespace tabletop
} // namespace s88
