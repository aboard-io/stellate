// PHYS: bowed strings (Kinds.h). Two delay lines, the string either side of the bow; where they meet, the bow's
// friction: it grips the string while their speeds are close and lets it slip when they part (the stick and slip
// that makes the tone). BOWED is the small first model. VIOLIN, VIOLA, CELLO and ARCO BASS are one string and one bow
// with four sets of constants, fitted to recordings (docs/BOWED-STRINGS.md; tools/fit/fitted/BOWED.json).
#include "Bore.h"
#include "Deeds.h"
#include "Kinds.h"
#include "StringContact.h"
#include "StringTuning.h"
#include "BridgeMute.h"
#include "Model.h"
#include "Radiation.h"
#include "FiddleTune.h"
#include "Touch.h"

namespace s88 {
namespace kind {
namespace {

constexpr int HALF = memLen / 2;
inline float tap(const float* b, int w, double d) {
    const int i = int(d);
    const float f = float(d - i);
    const float a = b[(w - i) & (HALF - 1)], c = b[(w - i - 1) & (HALF - 1)];
    return a + (c - a) * f;
}
// The same between four samples, so that a string's brightness does not follow the fraction of its length.
inline float smoothTap(const float* b, int w, double d) {
    const int i = int(d);
    if (i < 1) return tap(b, w, d);
    const float t = float(d - i);
    const float p = b[(w - i + 1) & (HALF - 1)], q = b[(w - i) & (HALF - 1)], r = b[(w - i - 1) & (HALF - 1)], u = b[(w - i - 2) & (HALF - 1)];
    const float a = t + 1, b1 = t - 1, c = t - 2;
    return q * a * b1 * c * .5f - r * a * t * c * .5f + (u * a * b1 - p * b1 * c) * t * (1.f / 6);
}

// ---- BOWED, the first model
struct Plain {
    double neck, bridge; // the two parts' delays, in samples
    int w;
    float vel, envT, envS, slope, pole, gain, lp, dcX, dcY;
};
void plainSet(Mem m, const Ctl& c) {
    Plain& s = state<Plain>(m);
    double base = c.sr / safeHz(c.hz) - 3.0;
    base = base < 8 ? 8 : base > HALF - 8 ? HALF - 8 : base;
    const double beta = 0.03 + 0.22 * double(c.posY); // the bow's place, from the bridge
    s.bridge = base * beta;
    s.neck = base * (1 - beta);
    if (s.bridge < 1) { s.neck -= 1 - s.bridge; s.bridge = 1; }
    s.vel = (0.03f + 0.2f * (0.3f + 0.7f * c.vel));
    s.envT = c.held ? (c.env > 0.02f ? 1.f : c.env * 50) : c.env * 0.5f;
    s.slope = 5 - 4 * c.pos;
    s.pole = 0.75f - 0.2f * float(22050 / c.sr);
    s.gain = 0.995f - 0.08f * clip(c.op->damp / 100, 0, 1);
}
void plainStart(Mem m, const Ctl& c) { plainSet(m, c); }
float plainTick(Mem m, float pm) {
    Plain& s = state<Plain>(m);
    float* neck = m.buf;
    float* bridge = m.buf + HALF;
    s.envS = snap0(s.envS + (s.envT - s.envS) * 0.001f);
    const float bow = s.envS * s.vel;
    const float br = tap(bridge, s.w - 1, s.bridge);
    s.lp = snap0((1 - s.pole) * br + s.pole * s.lp);       // the bridge: the top of the string lost
    const float bridgeRefl = -s.gain * s.lp;
    const float nutRefl = -tap(neck, s.w - 1, s.neck);
    const float d = bow - (bridgeRefl + nutRefl);    // the bow's speed against the string's
    const float x = std::abs((d+.001f)*s.slope)+.75f;
    const float v = finiteSample(pm) * .05f + d*clip(1/((x*x)*(x*x)),.01f,.98f);
    neck[s.w & (HALF - 1)] = snap0(bridgeRefl + v);
    bridge[s.w & (HALF - 1)] = snap0(nutRefl + v);
    s.w = (s.w + 1) & (HALF - 1);
    const float dc = br - s.dcX + 0.995f * s.dcY;
    s.dcX = br;
    s.dcY = snap0(dc);
    return dc * 4.f;
}

// ---- the violin family
// The lowest open string, the semitones between strings, the keys the fitted lines run over, and where the preset sets
// the bow (force, contact and speed): there the bow is as fitted, and the sliders and lanes move it from there.
struct Build { int open[6], strings, span; float force, point, speed; int low() const { return open[0]; } };
constexpr Build builds[BOWED_ALL] = {
    { { 55, 62, 69, 76 }, 4, 43, 48 / 127.f, 54 / 127.f, 24 / 64.f },
    { { 48, 55, 62, 69 }, 4, 38, 98 / 127.f, 54 / 127.f, 41 / 64.f },
    { { 36, 43, 50, 57 }, 4, 45, 114 / 127.f, 18 / 127.f, 24 / 64.f },
    { { 28, 33, 38, 43 }, 4, 39, 48 / 127.f, 72 / 127.f, 54 / 64.f },
    { { 38, 43, 48, 52, 57, 62 }, 6, 43, 64 / 127.f, 54 / 127.f, 24 / 64.f }, // a bass viol: D G c e a d'
    { { 48, 55, 60 }, 3, 36, 64 / 127.f, 54 / 127.f, 24 / 64.f },             // a sarangi: sa pa sa, on C here
    { { 69, 76 }, 2, 28, 64 / 127.f, 54 / 127.f, 24 / 64.f },                 // a jinghu: a' e'' (the xipi tuning)
    { { 62, 69 }, 2, 36, 64 / 127.f, 54 / 127.f, 24 / 64.f },                 // an erhu: d' a'
};
inline int courseOf(const Build& b, int note) { int s = 0; while (s + 1 < b.strings && note >= b.open[s + 1]) ++s; return s; }

// The four after the violin's family have the hand of the one they are most like (Kinds.h bowedLike), and these against it.
// Nothing was measured here: there was no recording of any of them (docs/MORE-INSTRUMENTS.md).
// weight: 0 a stroke begins as the violin's does, light, and the corner grows; 1 the arm's weight is on the string from the
// first and the corner is whole. The viol began light, on a string too slack for it: up to nineteen slips a cycle in the
// first 40 ms of a note and two to four until 200 ms, where there should be one, which was heard as static. TinySOL's cellos are as clean as they
// get in 80 to 120 ms.
struct Manner { float cut, loss, lean, rise, hiss, grit, near, weight; }; // the string's top, its losses, the bow's weight, its bite's time, the hairs' two roughnesses, how near the bridge, the start
constexpr Manner manners[BOWED_ALL] = {
    { 1, 1, 1, 1, 1, 1, 1, 0 }, { 1, 1, 1, 1, 1, 1, 1, 0 }, { 1, 1, 1, 1, 1, 1, 1, 0 }, { 1, 1, 1, 1, 1, 1, 1, 0 },
    { .50f, 1.f, .8f, 1.5f, .60f, .5f, 1.26f, 1 }, // gut under little tension, the bow held from below, laid on well up the string and drawn from the first
    { .60f, 1.3f, 1.1f, .9f, .6f, .5f, 1.1f, 0 },  // thick gut stopped by the root of a nail at its side
    { 1.5f, .8f, 1.2f, .6f, .8f, .8f, .8f, 0 },    // short steel, the hair between the strings
    { 1.1f, 1.f, 1.f, .9f, .6f, .6f, 1.05f, 0 },   // steel, stopped by a finger with no board behind it
};
constexpr radiation::Table FIDDLE_RAD[4] = { // the broad answer under the modes of FiddleTables.h
    { 9, .14f, { { 1, 95.f, -22.f, .7f }, { 2, 12000.f, -5.f, .7f }, { 0, 108.f, 11.f, 1.3f }, { 0, 192.f, 9.f, .75f }, { 0, 600.f, 6.f, .8f }, { 0, 1500.f, 1.f, 1.6f }, { 0, 2400.f, 7.f, .85f }, { 0, 5000.f, -5.f, .5f }, { 0, 245.f, -3.f, 4.f } } },
    { 6, .16f, { { 1, 190.f, -16.f, .7f }, { 2, 6500.f, -9.f, .7f }, { 0, 430.f, 8.f, .9f }, { 0, 1150.f, 10.f, 1.1f }, { 0, 2500.f, 11.f, .9f }, { 0, 720.f, -4.f, 2.f } } },
    { 6, .12f, { { 1, 620.f, -14.f, .7f }, { 2, 8000.f, -9.f, .7f }, { 0, 1050.f, 7.f, 1.4f }, { 0, 1900.f, 9.f, 1.2f }, { 0, 3100.f, 13.f, 1.1f }, { 0, 1400.f, -4.f, 2.5f } } },
    { 6, .20f, { { 1, 330.f, -13.f, .7f }, { 2, 6500.f, -9.f, .7f }, { 0, 510.f, 8.f, 1.5f }, { 0, 1080.f, 7.f, 1.5f }, { 0, 2400.f, 9.f, 1.f }, { 0, 740.f, -4.f, 2.5f } } },
};

// Friction as sliding speeds up: from `still` down to `moving` over about `v0` (Smith and Woodhouse's steady curve). The bow
// can hold the string while it need not push harder than still * force; past that the string slides, and goes on sliding
// until no sliding speed balances the push (McIntyre, Schumacher and Woodhouse's rule, the hysteresis of Friedlander).
constexpr float STILL = .8f;
struct Rosin {
    float moving, v0;
    // the change of speed the bow gives the string's surface: want is what would make them move together
    float pull(float want, float force, bool& sliding) const {
        const float a = std::abs(want);
        if (sliding || a > force * STILL) {
            const float b = v0 - a + force * moving, c = v0 * (force * STILL - a), q = b * b - 4 * c;
            sliding = q >= 0 && (c < 0 || b < 0);
            if (sliding) {
                const float u = .5f * (std::sqrt(q) - b);
                return want < 0 ? u - a : a - u;
            }
        }
        return want;
    }
};

// The player's ear for pitch. High up, a string of a few dozen samples settles a few cents off from key to key and touch to
// touch, by how the slip falls in its period; no table holds that. So the note is followed by a wave of the pitch asked
// for. Compare phases in successive windows to correct the sustained pitch without flattening deliberate bends.
struct Tuner {
    static constexpr double FROM = 1000; // (lower than this the table is within three cents)
    static constexpr int WINDOW = 512;
    float re, im, wasRe, wasIm, c, s, dc, ds, mend; // the sum and the last one, the wave and its step; cents put right
    int n, span;
    bool on, known;
    void begin() { known = false; mend = 0; n = 0; re = im = 0; c = 1; s = 0; }
    void hear(float x) {
        // Taper the longer bass windows to reject the upper partials.
        if (span > WINDOW) {
            const float u = std::min(1.f, float(n) / float(span));
            x *= u*u*(1-u)*(1-u)*16;
        }
        re += x * c; im -= x * s;
        const float t = c * dc - s * ds; s = c * ds + s * dc; c = t;
        ++n;
    }
    void set(double hz, double sr, bool bowed) {
        on = bowed;
        // Below 1 kHz the fitted table alone can leave a sustained
        // note several cents out. Integrate over at least eight cycles.
        if (!n) span = hz > FROM ? WINDOW : std::max(WINDOW+1, int(sr*std::max(.035,8./hz)));
        if (!on) { known = false; n = 0; re = im = 0; return; }
        const double w = 6.283185307179586 * hz / sr;
        if (n == 0 && c == 0 && s == 0) c = 1;
        dc = float(s88m::cos(w)); ds = float(s88m::sin(w));
        if (n < span) return;
        if (known) {
            const double turned = s88m::atan2(double(im * wasRe - re * wasIm), double(re * wasRe + im * wasIm));
            const float error = float(1731.234 * turned / (w * n));
            mend = span > WINDOW ? clip(mend + .32f * clip(error,-5,5), -8,8)
                                 : clip(mend + .25f * clip(error,-40,40), -45,45);
        }
        wasRe = re; wasIm = im; known = true;
        const float k = 1 / std::sqrt(c * c + s * s);
        c *= k; s *= k; n = 0; re = im = 0;
    }
};
struct String {
    Tuner tuner;
    double neck, neckTarget, bridge;  // the whole string and its part to the bridge, in samples
    double cents;                     // the key's tuning
    int w, lastNote, course;
    double lastHz, from;              // a finger on its way along the string: from where, octaves
    float onWay, landing;             // how far it has to go, 1 .. 0, and how much of that in a second
    float stop;                       // where the hand stands on the strings, semitones over the nut and one more (0: not yet known)
    float stayed;                     // how long the finger has been where it is, seconds
    bool shifts;                      // the hand goes with the finger
    const Build* build;
    Rng rosin;
    Rosin rub;
    bool caught, sliding;
    float direction, connected, bite;
    float envT, envS, riseTime, target, contact, speed, vel, force, most, pressure; // the bow: where, how fast, how hard
    float weight;                     // how much of the bow's weight and of the corner a stroke begins with (Manner)
    float beta, betaV, phi, phiV, pace, paceV, level, twist, warmth, heat;    // the player's and the rosin's constants
    float smoothing, catchRate, bridgeRate, noiseRate;
    float grit, hiss, rough, soft;    // the hairs' unevenness
    float lands, light;               // how much of the sound a landing finger keeps back
    float bites;                      // and by how much more as they catch
    float deep, slowly, slowRate;     // how much of its slow part is not heard, that part, and what is slow
    bow::Listener ear;                // how far the player has moved the force to keep one slip a cycle
    uint32_t thrown;                  // the stroke these are of (Touch.h): how long its bow takes to catch, and how it digs in, about one
    float catches, digs;
    float carried;                    // how fast the bow came from another string
    float lastVel;
    float br;                         // the wave at an open bridge, read a sample early
    float leaves;                     // how fast a lifted bow goes, a sample
    float coupling, normal, quick;    // bridge admittance, hair load and rebound
    float stays;                      // how much of its speed a bow let go loses before it is off, 0 none .. 1 all
    float airTime;                    // seconds since the hair left the string
    bool ringing;                     // a lifted bow left a moving string
    bool lifts;                       // it goes while it is still moving
    bool frees;                       // the hand leans past its heaviest to free a string that slips twice a cycle (Listener)
    bool own;                         // the force is the player's own, not a drawn lane's
    float fitted, dull, gain, nut, pole, lp, bridgeLoad, dcX, dcY, out;
    float shine, knee, low;           // how much of the top a touch of this weight brings, from where
    float round, fresh, settling, under, corner; // how round a stroke's corner begins, how much of that is left, and how fast it goes
    strings::Contact touch;           // a hammer or a finger's pluck, where a lane asks for one
    strings::BridgeMute mute;
    radiation::RadiatorOf<radiation::BANDS> body;
    // ---- on the Table (Deeds.h): what hands have done to it. Nothing of this is touched while `deeds` is null
    const Deeds* deeds;
    Walls walls;
    int shook;
    float soft_, hollow, holed, holeK, away;
    wind::Biquad lowerPlate, upperPlate, bridgeHill;
    wind::Biquad airWas, airIs;       // the air in the body, as it was made and as it is now
};
static_assert(sizeof(String) <= size_t(stateBytes));

// What the fit knows of a key (its string and place on it) and of a touch.
void study(String& s, const Ctl& c) {
    const int who = bowedOf(c.wave), m = bowedLike(who);
    const Build& b = *s.build;
    const Manner& hand = manners[who];
    const double x = double(c.note - b.low()) / b.span;
    const auto fit = [&](const fitted::Line (&t)[4]) { return fitted::at(t[m], x); };
    s.course = courseOf(b, c.note);
    const double touch = s88m::log2(std::max(.06, double(c.vel)) / .63);
    s.beta = hand.near * float(FITP("beta", fit(fitted::BOWED_BETA)) * s88m::exp2(-FITP("betav", fit(fitted::BOWED_BETAV)) * touch));
    s.weight = hand.weight;
    s.phi = hand.lean * float(FITP("phi", fit(fitted::BOWED_PHI)) * s88m::exp2(FITP("phiv", fit(fitted::BOWED_PHIV)) * touch));
    s.pace = float(.2 * s88m::exp2(FITP("pacev", fit(fitted::BOWED_PACEV)) * touch));
    s.level = float(s88m::exp2(FITP("lvlv", fit(fitted::BOWED_LVLV)) * touch));
    // A harder bow draws a sharper corner, and the top of the tone grows faster than the bottom.
    s.shine = float(s88m::exp2(FITP("shine", fit(fitted::BOWED_SHINE)) * touch));
    s.knee = float(1 - s88m::exp(-6.283185307179586 * FITP("knee", fit(fitted::BOWED_KNEE)) / c.sr));
    s.rub.v0 = float(FITP("v0", fit(fitted::BOWED_V0)));
    s.rub.moving = float(FITP("slide", fit(fitted::BOWED_SLIDE)));
    s.twist = float(1 - FITP("twist", fit(fitted::BOWED_TWIST)));
    s.warmth = float(FITP("warm", fit(fitted::BOWED_WARM)));
    s.grit = hand.grit * float(FITP("grit", fit(fitted::BOWED_GRIT)));
    s.hiss = hand.hiss * float(FITP("hiss", fit(fitted::BOWED_HISS)));
    s.riseTime = hand.rise * float(FITP("rise", fit(fitted::BOWED_RISE)) * s88m::exp2(-FITP("risev", fit(fitted::BOWED_RISEV)) * touch));
    // The string's losses a round trip: the top by a corner a number of harmonics up, duller as the finger climbs a string.
    const double open = double(c.note - b.open[s.course]) / 12;
    const double corner = hand.cut * safeHz(c.hz) * FITP("cut", fit(fitted::BOWED_CUT)) * s88m::exp2(FITP("climb", fit(fitted::BOWED_CLIMB)) * open);
    const double k = 6.283185307179586 * std::min(corner, .45 * c.sr) / c.sr;
    s.dull = float(s88m::exp(-k));
    s.fitted = float(1 - hand.loss * FITP("loss", fit(fitted::BOWED_LOSS)));
    s.cents = who < 4 ? FITP("tune", fitted::keyAt(fitted::BOWED_TUNE, m, c.note - b.low())) : FIDDLE_TUNE[who - 4][std::clamp(c.note - b.low() + 12, 0, 59)];
    s.lastNote = c.note;
    s.lastVel = c.vel;
}
// A finger lands or lifts on a string that sounds: each part's waves are drawn out to its new length, so the stick and slip
// go on at the new pitch and do not have to begin again. In place: read from the longer side.
void refit(float* b, const float* from, int w, int fw, double before, double after, float carry) {
    const int n = std::min(int(after) + 2, HALF - 2);
    const double r = before / after;
    const auto put = [&](int j) { b[(w - 1 - j) & (HALF - 1)] = carry * tap(from, fw - 1, std::min(j * r, double(HALF - 4))); };
    if (r >= 1) for (int j = 0; j < n; ++j) put(j);
    else for (int j = n; j-- > 0;) put(j);
}
// The left hand stands somewhere, and its fingers reach a fourth or so from there. A note within reach is a finger that falls. Any
// other the hand must go to. Semitones it goes, 0: it stays.
float reaches(String& s, const Ctl& c) {
    static constexpr float REACH[4] = { 5.5f, 5.5f, 4, 2.5f };
    float& stop = c.hand != nullptr ? c.hand->stop : s.stop;
    const float at = float(c.note - s.build->open[s.course]), reach = REACH[bowedOf(c.wave)] + (at > 12 ? 1.5f : 0.f);
    if (at <= 0) return 0; // (an open string)
    const float was = stop - 1;
    if (stop <= 0) { stop = 1 + std::max(1.f, at - 2); return 0; }
    if (at >= was - .5f && at <= was + reach) return 0;
    touch::Dice d(c.dice ^ 0x4a5du);
    const float to = std::max(1.f, at - (at > was ? .2f + .5f * d.uni() : .4f * d.uni()) * reach);
    stop = 1 + to;
    return std::abs(to - was);
}
void grips(String& s, const Ctl& c) {
    s.catches = s.digs = 1;
    if (c.loose > 0 && bowedOf(c.wave) < 3) { // (the viol and the fiddles were not measured)
        touch::Dice d(c.dice ^ 0x6217u);
        const float k = std::min(1.5f, c.loose) * (1 - .7f * s.connected);
        const float slow = d.throw_(), deep = d.throw_();
        s.catches = float(s88m::exp2(double(k * .8f * slow)));
        s.digs = float(s88m::exp2(double(k * .3f * (deep - .3f * slow))));
    }
    s.catchRate = float(1 / (std::max(.0015f, s.riseTime * s.catches * (1 - .65f * s.connected) * (1 - .74f * s.quick)) * c.sr));
    s.thrown = c.dice;
}
void set(Mem m, const Ctl& c) {
    String& s = state<String>(m);
    const Build& b = *s.build;
    const int before = s.course;
    const bool moved = c.note != s.lastNote;
    s.quick = c.brisk;
    s.normal = c.grip;
    if (moved || c.vel != s.lastVel) study(s, c);
    if (moved) s.tuner.begin();
    const double pitch = safeHz(c.hz);
    // Retain the recorded offsets of ordinary concert tuning. A mapped
    // microtonal scale needs the same pitch tracking in the lower register.
    s.tuner.set(pitch, c.sr, c.held && (pitch > Tuner::FROM || stringTuning::alteredIntervals(c.keys)));
    s.connected = clip(2 * c.connection, 0, 1);
    if (c.loose > 0 && c.dice != s.thrown && bowedOf(c.wave) < 3) grips(s, c);
    s.envT = c.held ? 1.f : 0.f;
    if (c.held) s.airTime = 0;
    else s.airTime += float(c.n / c.sr);
    // Unload the hair before the arm stops. Once free, losses at the
    // bridge and finger are per second, not a fixed fraction per cycle.
    const float lift = clip(c.lifts, 0, 1);
    s.lifts = lift > 0;
    s.frees = c.loose > 0 && bowedOf(c.wave) < 3;
    s.stays = 1 - lift;
    const float free = c.held ? 0.f : lift;
    const float period = float(1 / std::max(30., pitch));
    const bool open = c.note == b.open[s.course];
    if (s.airTime > (open ? .65f : .28f)) s.ringing = false;
    // A released neighbour is touched lightly as the next bow speaks.
    // The loop loses energy over time, without cutting the bow or body.
    const float stop = c.nextString ? 32.f * clip(2 * c.player, 0, 1) : 0.f;
    const float finger = (open ? .5f : 4.5f + 13 * c.damping) + stop;
    s.coupling = .015f + free * (std::min(.015f, 2 * period) - .015f);
    s.gain = s.fitted + free * (1 - 1.6f * period - s.fitted);
    s.pole = s.dull * (1 - free * (1 - s.dull));
    s.leaves = float(1 / ((.004 - .0025 * lift) * c.sr));
    // Once lifted, the bow is where it was: the string rings on at its own pitch. (A voice let go under another patch begins
    // here with the key up: it needs a place too, or the note that takes it up finds the bow on the bridge itself, and roars.)
    if (c.held || s.target <= 0) {
        s.target = clip(s.beta + .22f * (c.posY - b.point), .025f, .3f);
        const float slow = (127 * c.posZ - 64) / 64;
        s.speed = s.pace * slow / b.speed * c.bowMotion;
        // Schelleng: the most force that still lets the string go once a cycle grows with the bow's speed and falls with its
        // distance from the bridge. The fit says how near to it the player leans; FORCE leans more or less; 0 lifts.
        const float most = s.pace * std::sqrt(std::max(.1f, std::abs(slow) / b.speed)) / (s.target * STILL);
        s.own = c.lanes == nullptr || c.lanes[LD_BOW_FORCE] < 0;
        s.most = s.own ? .62f * most : 4 * most;
        s.force = most * s.phi * float(s88m::exp(1.6 * (c.pos - b.force))) * clip(12 * c.pos, 0, 1);
    }
    // The hairs are never steady. Between the partials of a violin's tune they lay 7 dB over recorded legato at 200 Hz and 5 at 400, a
    // steady low noise behind it, and only there: a viola and a cello were level with theirs. And where a note goes on from the last
    // they catch by a third less than afresh.
    const bool one = c.loose > 0 && bowedOf(c.wave) < 4;
    const float hands = (.25f + 1.3f * c.handling) * (one ? float(s88m::exp2(.7 * double(bow::restless(c.dice ^ 0x4a13u, 2.6 * c.clock)))) : 1.f);
    s.deep = one && bowedOf(c.wave) == 0 ? .9f : 0.f;
    s.bites = one ? 2 * (1 - s.connected) : 2.f;
    // More hair catches on the initial pull, less on a connected bow.
    if (bowedOf(c.wave) == 0) s.bites += 1.4f * (1 - s.connected);
    s.rough = s.grit * hands;
    s.soft = s.hiss * hands;
    // A stroke's corner is round until the bow has settled, so the top of the tone comes with its body or after it, 1 to 4 dB over its
    // share at the most (a recorded violin, tools/model_lab/alive.py). Ours came 20 to 30 ms before and 10 dB over, a pip in front of
    // every note. A hard stroke keeps some of that. (Only where the score player plays.)
    s.round = bowedOf(c.wave) < 4 ? .95f * clip(c.scored, 0, 1) * (1.2f - .7f * c.vel) : 0.f;
    s.deeds = c.deeds;
    if (s.deeds) {
        const Deeds& d = *s.deeds;
        s.soft_ = float(s88m::exp2(-double(d.slack) / 12)); // (what a string gives way with goes as its pitch does)
        s.force /= std::max(.1f, s.soft_);
        s.rough += .5f * d.rough; s.soft += .35f * d.rough;
        static constexpr double AIR[4] = { 275, 220, 102, 62 };
        const double f = AIR[bowedLike(bowedOf(c.wave)) & 3], left = std::clamp(double(d.air), .03, 1.);
        s.hollow = 1 - float(left); s.airWas.bandpass(f, 5, 1, c.sr); s.airIs.bandpass(f / std::sqrt(left), 6, 1, c.sr);
        s.holed = clip(d.cut, 0, 1); s.holeK = float(1 - s88m::exp(-6.283185307179586 * f * (1 + 2.2 * double(s.holed)) / c.sr));
    }
    s.touch.prepare(c, .5f, c.posY);
    s.mute.set(c.muted, bowedLike(bowedOf(c.wave)), c.sr, false);
    const float loss = .06f * c.damping * (1 - free) + free * finger * period;
    s.nut = (1 - loss) * (1 - .3f * s.touch.mute);
    const float far = moved && bowedOf(c.wave) < 4 && c.player > 0 ? reaches(s, c) : 0.f;
    // The loop's length: a period, less the filter's delay at the note and the sample between writing and reading.
    // A finger under one bow takes a moment to land: at once or in 40 ms, and never twice alike, and the tone gives way as it does. A
    // leap is another finger or another string and is over in a few ms, in recorded legato 72 times of 75. Now and then, more after a long
    // note than in a run, the hand is heard to go: most of the way quickly, and the rest slower. (Ours all slid, on one curve, at a
    // level that did not move, which up high was a synthesiser's portamento. Cut to its new length in one sample, a leap was a new key.)
    const auto still = [&s] { // how much of the way is still to go
        const double x = s.onWay;
        return s.shifts ? x * x * x * x * x : x * x * (3 - 2 * x);
    };
    if (moved && s.caught && s.envT > 0 && s.course == before && bowedOf(c.wave) < 4 && c.player > 0 && s.lastHz > 0) {
        static constexpr double SLOWER[4] = { 1, 1.4, 1.5, 1.8 }; // (a longer string is a longer way)
        const double way = s88m::log2(s.lastHz / pitch);
        const bool leap = std::abs(way) > .21, turns = s.speed * s.direction <= 0; // (a bow that turns finds the finger there)
        touch::Dice d(c.dice ^ 0x51a7u);
        const float slow = d.throw_();
        s.from = way + (s.onWay > 0 ? s.from * still() : 0);
        s.shifts = far > 0 && !turns && (!leap || d.uni() < std::min(.5f, .5f * s.stayed));
        s.onWay = 1;
        const double takes = s.shifts ? .045 * s88m::exp2(.45 * double(slow)) : leap || turns ? .012 * s88m::exp2(.4 * double(slow))
            : std::min(.045, .015 * (1 + std::min(1.f, s.stayed)) * s88m::exp2(.8 * double(slow)));
        s.landing = float(1 / (double(clip(c.player, 0, 1)) * takes * SLOWER[bowedOf(c.wave)]));
    } else if (moved) s.onWay = 0;
    s.stayed = (moved ? 0 : s.stayed) + float(double(c.n) / c.sr);
    s.lastHz = pitch;
    s.lands = s.onWay > 0 && s.speed * s.direction > 0 ? .3f : 0.f; // (3 dB, under a bow that goes on: one that turns has its own. Of what leaves the string: taken from the wave on it, the bow lost the string and caught it again with a scrape)
    const double going = s.onWay > 0 ? s.from * still() : 0;
    s.onWay = std::max(0.f, s.onWay - s.landing * float(double(c.n) / c.sr));
    const double hz = pitch * s88m::exp2(going - (s.cents + double(s.tuner.mend)) / 1200), a = 6.283185307179586 * hz / c.sr;
    double base = c.sr / hz - s88m::atan2(s.pole * s88m::sin(a), 1 - s.pole * s88m::cos(a)) / a - 2;
    base = base < 5 ? 5 : base > HALF - 8 ? HALF - 8 : base;
    if (moved && (s.caught || s.ringing) && s.envT > 0 && std::abs(base / s.neck - 1) > .02) {
        const float carry = s.course == before ? .95f : .7f;
        refit(m.buf, m.buf, s.w, s.w, s.neck - s.bridge, base * (1 - s.contact), carry);
        refit(m.buf + HALF, m.buf + HALF, s.w, s.w, s.bridge, std::max(1., base * s.contact), carry);
        s.neck = base;
        s.bite = std::max(s.bite, s.course == before ? .1f : .3f);
    }
    s.neckTarget = base;
    if (s.deeds) { const double L = std::min(1., s88m::exp2(-double(c.note - b.open[s.course]) / 12)); s.walls.set(*s.deeds, base * (1 - s.target), s.target * L, L, 1, c.sr); }
    if (c.hand != nullptr && c.held && c.n > 0 && s.caught) { const float handStop = c.hand->stop; *c.hand = { bowedOf(c.wave), c.now, s.vel, s.envS, s.most > 0 ? s.pressure / s.most : 0, s.heat, c.env, false }; c.hand->stop = handStop; }
}
void start(Mem m, const Ctl& c) {
    String& s = state<String>(m);
    // Two silk strings under a bow threaded between them. Use the
    // two-string solver with a lighter grip and a wooden radiating face.
    static constexpr Build haegeumBuild = {{60, 67}, 2, 36, .42f, .48f, .51f};
    const bool haegeum = c.op->construction == Op::Construction::Haegeum;
    s.build = haegeum ? &haegeumBuild : &builds[std::max(0, bowedOf(c.wave))];
    s.rosin.s = c.seed | 1u;
    s.lastNote = -1;
    s.smoothing = float(1 / (.004 * c.sr));
    s.bridgeRate = float(1 - s88m::exp(-6.28318530718 * 950 / c.sr));
    s.corner = float(1 - s88m::exp(-6.28318530718 * 1600 / c.sr));
    s.settling = float(1 / (.045 * c.sr));
    s.noiseRate = float(1 - s88m::exp(-6.28318530718 * 5500 / c.sr));
    s.slowRate = float(1 - s88m::exp(-6.28318530718 * 900 / c.sr));
    s.quick = c.brisk;
    s.connected = clip(2 * c.connection, 0, 1);
    grips(s, c);
    s.ear.lean = (1.5f - .5f * s.connected) * s.digs; // (a fresh stroke bites, then eases)
    const int which = std::max(0, bowedOf(c.wave));
    if (which == 0) {
        // Relative radiation of the violin plates and bridge. These follow
        // the body, not the finger, even when the note bends across strings.
        s.lowerPlate.bandpass(730, 2., -.43, c.sr);
        s.upperPlate.bandpass(1420, 1.65, .92, c.sr);
        s.bridgeHill.bandpass(2870, 1.3, -.52, c.sr);
    }
    // Keep the wooden face broad below 1 kHz. The short bridge carries
    // the bow's edge above it, even with little of the shared fiddle body.
    static constexpr radiation::Table wood = {6, .20f, {
        {1, 265.f, -12.f, .7f}, {2, 6200.f, -9.f, .7f}, {0, 438.f, 6.f, .95f},
        {0, 930.f, 8.f, 1.1f}, {0, 2080.f, 9.f, .95f}, {0, 3550.f, 4.f, 1.1f}
    }};
    s.body.set(haegeum ? wood : which < 4 ? radiation::BOWED_RAD[which] : FIDDLE_RAD[which - 4], c.sr);
    study(s, c);
    set(m, c);
    s.mute.set(c.muted, bowedLike(bowedOf(c.wave)), c.sr, true);
    s.neck = s.neckTarget;
    s.contact = s.target;
    s.bridge = std::max(1., s.contact * s.neck);
    grips(s, c);
    s.pressure = std::max(s.weight, .35f + .5f * s.connected) * std::min(s.most, s.force * s.ear.lean);
    // The bow comes from another string, moving: this one starts afresh (the old one rings), the arm does not.
    if (bow::BowHand* h = c.hand; h != nullptr && h->moving(bowedOf(c.wave), c.now, c.sr) && h->vel * s.speed > 0 && s.force > 0) {
        h->taken = true;
        s.carried = h->up; s.heat = h->heat; s.pressure = std::max(s.pressure, h->load * s.most);
    }
}

// the waves on the string now, in squares: what is on its way from the bow to the nut, and from the bow to the bridge
double onString(const String& s, const float* neck, const float* bridge) {
    double e = 0;
    for (int i = 1; i <= int(s.neck - s.bridge); ++i) { const double x = neck[(s.w - i) & (HALF - 1)]; e += x * x; }
    for (int i = 1; i <= int(s.bridge); ++i) { const double x = bridge[(s.w - i) & (HALF - 1)]; e += x * x; }
    return e;
}
float tick(Mem m, float pm) {
    String& s = state<String>(m);
    float* neck = m.buf;
    float* bridge = m.buf + HALF;
    s.envS = snap0(s.envS + (s.envT - s.envS) * (s.envT > 0 ? s.catchRate : s.smoothing * s.stays));
    s.neck += (s.neckTarget - s.neck) * double(s.smoothing);
    s.contact += (s.target - s.contact) * s.smoothing;
    // The weight comes on with the speed, so that the string slips once a cycle from the first. A released bow lifts away
    // instead of braking the string.
    const float most = s.frees ? s.most * (1 + s.ear.beyond) : s.most;
    const float crossing = s.caught && s.own ?
        clip(std::abs(s.vel) / std::max(.02f, s.pace), .14f, 1.f) : 1.f;
    const float load = s.envT > 0 ? std::min(most, s.force * s.ear.lean) * crossing * s.normal * (s.weight + (1 - s.weight) * (.1f + .9f * s.envS)) : 0.f;
    s.pressure = snap0(s.pressure + (load - s.pressure) * (s.envT > 0 ? s.smoothing : s.leaves));
    if (s.caught && s.envT == 0 && (s.lifts ? s.pressure < .002f * s.most : s.envS < .02f)) {
        s.ringing = s.lifts;
        s.caught = false;
    }
    if (s.ringing && s.envT > 0 && s.force > 0) {
        s.caught = true;
        s.ringing = false;
        s.ear.begin(s.neck);
        s.ear.lean = s.digs;
        s.bite = s.digs;
    }
    s.vel = snap0(s.vel + (s.speed - s.vel) * s.smoothing);
    s.bridge = std::max(m.bridge ? 2. : 1., s.contact * s.neck);
    const double neckDelay = s.neck - s.bridge;
    const double had = m.put ? onString(s, neck, bridge) : 0;
    // A reversal changes the sign of traction. Both waves and the
    // bridge keep moving while the unloaded bow crosses zero.
    if (s.caught && s.envT > 0 && s.vel * s.direction < 0) {
        s.direction = -s.direction;
        s.bite = .55f * s.digs;
        s.ear.begin(s.neck);
        s.ear.lean = s.digs;
    }
    // The first grip: part of the travelling corner a settled bow keeps going, its edge as round as the string will leave it,
    // so a note is on its pitch at once. The two paths differ by a bridge's delay, so the speeds agree with the hairs'.
    if (!s.caught && s.envT > 0 && s.force > 0 && std::abs(s.speed) > .0001f) {
        s.caught = true;
        s.fresh = std::min(.95f, s.round);
        s.direction = s.speed > 0 ? 1.f : -1.f;
        s.bite = (1 - .8f * s.connected) * s.digs;
        const float first = std::max(std::max(s.weight, (.29f + .39f * s.connected + .24f * s.quick) * clip(.5f + .5f * s.digs / s.catches, .3f, 2)), s.carried);
        s.carried = 0;
        const float height = first * s.speed / s.contact;
        s.ear.begin(s.neck);
        const float edge = 1.f / float(1 + 2 / (1 - s.pole));
        for (int i = 0; i <= int(s.bridge); ++i)
            bridge[(s.w - 1 - i) & (HALF - 1)] += height * float(.5 - i / s.neck) * std::min(1.f, float(i + .5) * edge);
        for (int i = 0; i <= int(neckDelay); ++i)
            neck[(s.w - 1 - i) & (HALF - 1)] += height * float((i + s.bridge) / s.neck - .5) * std::min(1.f, float(neckDelay - i + .5) * edge);
        s.vel = s.speed;
        s.envS = first;
    }
    if (m.put) *m.put += std::max(0., onString(s, neck, bridge) - had); // (what is let go is lost)
    const float drawn = s.envS * s.vel;
    if (!m.bridge) { s.br = smoothTap(bridge, s.w - 1, s.bridge); s.lp = snap0((1 - s.pole) * s.br + s.pole * s.lp); } // the top of the string lost, at both ends and along it
    const float br = s.br;
    if (s.deeds) s.walls.run([&](int k) -> float& { return neck[(s.w - k) & (HALF - 1)]; }, -1);
    // At a mobile end part of the wave follows the common bridge (StringBody.h).
    float bridgeRefl = m.bridge ? finiteSample(m.bridge->back) : -s.gain * s.lp;
    if (m.incident) {
        *m.incident = s.lp;
        s.bridgeLoad = snap0(s.bridgeLoad + s.bridgeRate * (m.returning - s.bridgeLoad));
        bridgeRefl += s.coupling * s.gain * (s.lp + s.bridgeLoad);
    }
    const float nutRefl = -s.nut * smoothTap(neck, s.w - 1, neckDelay);
    // The hairs are uneven: the pull varies as the string slides under them, and a little of them slips as it sticks.
    const float grain = s.rosin.bi();
    s.out += s.noiseRate * (grain - s.out);
    s.bite = snap0(s.bite - s.bite * s.smoothing * .11f);
    s.slowly += s.slowRate * (s.out - s.slowly);
    const float hair = s.out - s.deep * s.slowly, lively = .12f + (1 + s.bites) * s.bite;
    const float want = drawn * (1 + s.soft * lively * hair) - (bridgeRefl + nutRefl);
    const bool slid = s.sliding;
    const float grip = s.pressure * (1 - s.warmth * s.heat) * (slid ? 1 + s.rough * lively * hair : 1.f) * (s.deeds && s.deeds->shake ? std::max(0.f, 1 + s.deeds->shake[s.deeds->clock ? *s.deeds->clock : 0]) : 1.f);
    // A lifted bow approaches zero pressure from above. Keep solving the
    // sliding branch at its limit when the pressure has snapped to zero.
    const float pull = grip > 0 || (s.pressure <= 0 && s.force > 0 && s.envT <= 0) ? s.rub.pull(want, grip, s.sliding) : 0.f;
    // The Room player can deliberately overload the bow. Do not
    // have the ear relieve that pressure as soon as a slip is missed.
    if (!(s.deeds && s.normal > 1.05f) && s.envT > 0 && s.force > 0 && std::abs(drawn) > .02f && s.ear.hear(s.sliding && !slid, s.sliding, s.neck + 3, s.own) == bow::Listener::Fast) s.caught = false;
    // Sliding warms the rosin, which holds less until it cools (Smith and Woodhouse).
    const float work = clip(4 * std::abs((want - pull) * pull), 0, 1);
    s.heat = snap0(s.heat + (work - s.heat) * s.smoothing * (work > s.heat ? 1.6f : .19f));
    // Part of the pull twists the string, and is lost in it.
    float v = finiteSample(pm) * .05f + s.twist * pull;
    v += s.touch.impact(bridgeRefl + nutRefl, s.touch.dt);
    if (m.put) *m.put += 2. * v * (double(bridgeRefl) + nutRefl + v);
    neck[s.w & (HALF - 1)] = snap0(bridgeRefl + v);
    bridge[s.w & (HALF - 1)] = snap0(nutRefl + v);
    s.w = (s.w + 1) & (HALF - 1);
    // An open bridge: the wave that reaches it next sample is known now (the bow sits two samples off at least), so whatever
    // holds the bridge answers it exactly and in time (UnitsKind.cpp).
    if (m.bridge) { s.br = smoothTap(bridge, s.w - 1, s.bridge); s.lp = snap0((1 - s.pole) * s.br + s.pole * s.lp); m.bridge->arrive = s.gain * s.lp; }
    if (s.tuner.on) s.tuner.hear(br);
    const float drive = br + .32f * s.bridgeLoad;
    const float dc = drive - s.dcX + 0.9975f * s.dcY;
    s.dcX = drive;
    s.dcY = snap0(dc);
    float y = s.body.run(s.mute.run(dc));
    if (s.build == &builds[0])
        y += s.lowerPlate.run(y) + s.upperPlate.run(y) + s.bridgeHill.run(y);
    if (s.deeds) {
        y += s.hollow * ((1.2f - s.hollow) * s.airIs.run(y) - .8f * s.airWas.run(y)); y *= 1 - .55f * s.hollow * s.hollow; // (what fills it lies against the wood)
        s.away = snap0(s.away + s.holeK * (y - s.away)); y = s.soft_ * (y - s.holed * s.away);
    }
    s.under = snap0(s.under + s.corner * (y - s.under));
    if (s.fresh > 1e-4f) { y -= s.fresh * (y - s.under); s.fresh -= s.fresh * s.settling; }
    s.low = snap0(s.low + s.knee * (y - s.low));
    s.light = snap0(s.light + (s.lands - s.light) * s.smoothing);
    return s.level * (1 - s.light) * (s.low + s.shine * (y - s.low));
}

} // namespace
double bowedWaves(Mem m) { return onString(state<String>(m), m.buf, m.buf + HALF); }
const Model VIOLIN = { "VIOLIN", start, set, tick };
const Model VIOLA = { "VIOLA", start, set, tick };
const Model CELLO = { "CELLO", start, set, tick };
const Model ARCO_BASS = { "ARCO BASS", start, set, tick };
const Model VIOL = { "VIOL", start, set, tick };
const Model SARANGI = { "SARANGI", start, set, tick };
const Model JINGHU = { "JINGHU", start, set, tick };
const Model ERHU = { "ERHU", start, set, tick };
const Model BOWED = { "BOWED", plainStart, plainSet, plainTick };
} // namespace kind
} // namespace s88
