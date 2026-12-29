// Shared mechanism for singing robots in the Room (docs/SINGING-ROBOTS.md). In C++ and not in SPL because it receives
// its standing track's dry voice and timed phone cues directly, drives muscle-smoothed mouth articulators, rings a body's
// chest modes, and models damage and blows without duplicating any singer.
#pragma once
#include "World.h"
#include "../Model.h"
#include "../SingerPlan.h"

namespace s88 {
namespace tabletop {

// Permanent damage faults (bits in Body::broken, persisted via Put::worn indices 18..21).
enum SingingFault : uint8_t {
    FAULT_LEAK   = 1 << 0, // leaking chest/bellows: quieter voice + modulated air hiss
    FAULT_CRACK  = 1 << 1, // cracked shell/throat: detuned chest modes + buzzy crackle on loud vowels
    FAULT_JAW    = 1 << 2, // hanging jaw: jaw drops open, lips cannot shut, hollow cavity colour
    FAULT_TURNED = 1 << 3, // head turned away: head yaws aside, off-axis mouth radiation dims highs
};

// What each singing body sets: up to six chest modes, mouth radiation, and physical build.
struct SingingProfile {
    static constexpr int MAX_MODES = 6;
    struct Mode {
        float hz = 0;      // resonant frequency (Hz); 0 = unused
        float decay = 0.2f;// RT60 decay time (seconds)
        float ring = 0;    // sympathetic voice coupling (0 = transparent; ~0.02..0.08 = subtle chest ring)
        float hit = 0.3f;  // knock/blow impact loudness
    };
    Mode modes[MAX_MODES] = {};
    int nModes = 0;
    float mouthR = 5.5f;       // mouth opening radius (cm) for off-axis radiation corner
    float mouthWide = 65.0f;   // half-clarity angle (degrees) when head turns away
    float mouthTilt = 0.0f;    // optional mouth brightness tilt (dB; 0 = flat)
    float massGrams = 5000.0f; // body mass (g) for blow scaling
    float mouthZ = 70.0f;      // mouth height (cm); hits above favour jaw/head, below favour leak/crack
    float tough = 1.0f;        // wear threshold scale (1 = normal)
};

class SingingBody : public Thing {
public:
    // Mouth articulators, each 0..1, smoothed as muscles are (reported in tell[0..4]).
    struct Mouth { float jaw = 0, lips = 0, tongue = 0, nose = 0, breath = 0; };
    static constexpr int WORN_BASE = 18; // tabletop.js WORN indices: 18=leak, 19=split, 20=hang, 21=turned

    bool voices() const override { return true; }

    void provision(double rate) override {
        sr = std::max(8000.0, rate);
        loudFall = float(s88m::exp(-6.0 / sr));
        envAtk = float(1.0 - s88m::exp(-1.0 / (0.008 * sr)));
        envRel = float(1.0 - s88m::exp(-1.0 / (0.070 * sr)));
        leakLpA = float(1.0 - s88m::exp(-6.2831853 * 4600.0 / sr));
        leakHpA = float(1.0 - s88m::exp(-6.2831853 * 1300.0 / sr));
        jawLpA = float(1.0 - s88m::exp(-6.2831853 * 2200.0 / sr));
        tiltA = float(1.0 - s88m::exp(-6.2831853 * 1800.0 / sr));
        // Hollow open-jaw cavity mode (~680 Hz, broad Q)
        const float jr = float(s88m::exp(-6.907755 / (0.009 * sr)));
        jawA1 = 2.0f * jr * s88m::cos(6.2831853f * 680.f / float(sr));
        jawA2 = -jr * jr;
        jawB0 = 1.0f - jr;
        configureModes(false);
        reset();
    }

    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }

    void reset() override {
        phase=0; written=0;
        open = 0; level = 1; missGain = 1; fresh = true;
        envFollow = loudEnv = 0;
        lowRad = jawLp = jawY1 = jawY2 = jawX1 = jawX2 = 0;
        leakLp = leakHp = tiltLp = 0;
        silent = 1 << 20;
        hitLeft = 0; hitForce = 0; hitPlace = 0.5f; hitSeed = 1;
        rng = 0x51A9u;
        for (auto& m : mode) { m.y1 = m.y2 = m.x1 = m.x2 = 0; }
    }

    void begin(World& w) override { b = {}; restore(w.me()); }
    void seam(World& w) override { restore(w.me()); b.faultWait = 0; }

    void knocked(World& w, float how) override {
        const float h = unit(how);
        if (h < 0.01f) return;
        if (!w.silent) triggerHit(0.18f * h, 0.35f, 0.65f, uint32_t(w.now));
        if (h > 0.45f) b.shock = std::max(b.shock, 0.35f * h);
    }

    bool struck(World& w, const Blow& q) override {
        const float e = q.joules();
        if (!std::isfinite(e) || !std::isfinite(q.grams) || !std::isfinite(q.speed) || q.grams <= 0 || q.speed <= 0) return true;
        if (q.with == WRENCH || e < 0.004f) return true;
        const SingingProfile& p = profile();
        const Vec loc = w.me().local(q.met.at);
        const float shock = std::clamp(std::sqrt(e / 1.5f), 0.12f, 1.0f);
        b.shock = std::max(b.shock, shock);
        // Physical blow timeline: ring chest -> crack (45..75 ms) -> catch breath (90..140 ms) -> miss one syllable (180..360 ms) -> rejoin in place
        if (e > 0.015f) {
            b.crackTimer = std::max(b.crackTimer, 0.045f + 0.030f * shock);
            b.gaspTimer = std::max(b.gaspTimer, 0.085f + 0.055f * shock);
            b.gaspLen = b.gaspTimer;
            b.missTimer = std::max(b.missTimer, 0.18f + 0.18f * shock);
        }
        if (!w.unheard(int(q.when))) {
            const float f = std::min(1.5f, 1.3f * q.grams / (q.grams + p.massGrams) * q.speed / 350.f);
            const float soft = q.with == FELT ? 1.f : q.with == RUBBER ? 0.55f : q.with == WOOD ? 0.16f : 0.04f;
            triggerHit(std::max(0.08f, f), unit(loc.z / std::max(10.f, p.mouthZ * 1.4f)), soft, q.n);
        }
        const float wear = wearDial(w) * 0.02f;
        if (e * wear > 1.2f * p.tough && b.faultWait <= 0.f) {
            uint8_t first = FAULT_CRACK;
            if (loc.z < p.mouthZ * 0.65f) first = FAULT_LEAK;
            else if (loc.z < p.mouthZ * 0.92f) first = FAULT_CRACK;
            else if (std::fabs(loc.y) > 4.f) first = FAULT_TURNED;
            else first = FAULT_JAW;
            const uint8_t order[4] = { first, FAULT_LEAK, FAULT_CRACK, FAULT_JAW };
            uint8_t pick = 0;
            for (uint8_t bit : order) if (!(b.broken & bit)) { pick = bit; break; }
            if (!pick && !(b.broken & FAULT_TURNED)) pick = FAULT_TURNED;
            if (pick) {
                b.broken |= pick;
                if (pick == FAULT_TURNED) b.headSign = loc.y >= 0 ? -1.f : 1.f;
                b.faultWait = 0.35f;
                if (shed(w, pick, q, shock)) return true;
                Loose piece;
                piece.r = pick == FAULT_JAW ? 2.4f : pick == FAULT_TURNED ? 1.8f : 1.3f;
                piece.grams = pick == FAULT_JAW ? 28.f : 12.f;
                piece.bounce = 0.25f; piece.drag = 0.4f;
                piece.at = w.me().place(w.me().mouth().at);
                piece.v = w.me().place({ 35.f, 40.f * (w.dice(++b.serial) * 2 - 1), 45.f }) - w.me().place({});
                w.letGo(piece);
            }
        }
        return true;
    }

    int worn(float* to, int most) const override {
        int n = 0;
        for (int j = 0; j < 4 && n < most; ++j) if (b.broken & (1u << j)) {
            to[3 * n] = float(WORN_BASE + j); to[3 * n + 1] = 0.f; to[3 * n + 2] = 1.f; ++n;
        }
        return n;
    }

    void step(World& w) override {
        if (w.me().wearing != b.wearing) {
            restore(w.me());
            b.shock = b.crackTimer = b.gaspTimer = b.missTimer = b.faultWait = 0;
            Loose old; while (w.takeBack(old)) {}
        }
        const float dt = w.dt;
        b.faultWait = std::max(0.f, b.faultWait - dt);
        b.shock = std::max(0.f, b.shock - 2.6f * dt);
        b.crackTimer = std::max(0.f, b.crackTimer - dt);
        b.gaspTimer = std::max(0.f, b.gaspTimer - dt);
        b.missTimer = std::max(0.f, b.missTimer - dt);
        if (b.crackTimer > 0) b.blowPhase += 95.f * dt;
        else b.blowPhase = 0;
        b.blowPhase -= std::floor(b.blowPhase);

        const auto& reflex=w.reflex();
        if (reflex.strength != 0) {
            if (whoChanged(w)) b.scoop=reflex.first ? 0 : w.driftTo(w.player[w.self].note);
            b.scoop*=1-9*dt;
        } else b.scoop=0;

        // Determine mouth target from live phone cues (normal playback) or Pattern::drum (silent catch-up on jump / fallback)
        const int before = b.phone;
        Mouth goal {};
        const World::Player& who = w.player[w.self];
        if (who.mute) {
            b.phone = singer::PAU;
        } else if (!w.silent && who.cues.active && who.cues.n > 0) {
            const float t = float(double(w.block) / w.sr);
            const PhoneSpan* hit = nullptr;
            for (int i = 0; i < who.cues.n; ++i) {
                const PhoneSpan& s = who.cues.span[i];
                if (t >= s.t0 - 1e-4f && t < s.t1) { hit = &s; break; }
            }
            if (!hit && t >= who.cues.span[who.cues.n - 1].t0 - 1e-4f) hit = &who.cues.span[who.cues.n - 1];
            if (hit) {
                const float u = unit((t - hit->t0) / std::max(0.005f, hit->t1 - hit->t0));
                b.phone = hit->sound;
                goal = targetFor(hit->sound, hit->flags, u);
            } else {
                b.phone = singer::PAU;
            }
        } else if (w.running) {
            goal = readDrum(w, b.phone);
        } else {
            b.phone = singer::PAU;
        }

        // An unaccompanied vowel starts with air before the reed catches.
        // A consonant has already set the lips in motion.
        if (before==singer::PAU && singer::isVowel(b.phone)) b.attack=.014f;
        if (b.attack>0) {
            b.attack=std::max(0.f,b.attack-dt);
            goal.jaw *= unit(1-b.attack/.004f);
        }
        // Apply hanging jaw fault and startled breath catch
        if (b.broken & FAULT_JAW) {
            goal.jaw = std::max(goal.jaw, 0.92f);
            goal.lips *= 0.25f;
        }
        if (b.gaspTimer > 0 && b.gaspLen > 0) {
            const float u = 1.f - b.gaspTimer / b.gaspLen;
            const float env = s88m::sin(3.14159265f * unit(u));
            goal.breath = std::max(goal.breath, 0.95f * env);
            goal.jaw = std::max(goal.jaw, 0.68f * env);
            goal.lips *= (1.f - 0.7f * env);
        }

        // Critically damped muscle springs (agree with sound to < 15 ms, smooth like muscles)
        const float stiff = 1.f + 0.15f * reflex.shock;
        if (reflex.strength != 0) {
            const Catch c=catchAir(reflex);
            goal.jaw=std::max(.5f*c.air,std::max(goal.jaw,.88f*reflex.shock)*c.voice);
            goal.breath=std::max(goal.breath,std::max(c.air,reflex.hiccup));
        }
        b.jaw.move(unit(goal.jaw), dt, 125.f * stiff);
        b.lips.move(unit(goal.lips), dt, 165.f * stiff);
        b.tongue.move(unit(goal.tongue), dt, 175.f * stiff);
        b.nose.move(unit(goal.nose), dt, 110.f * stiff);
        b.breath.move(unit(goal.breath), dt, 85.f * stiff);

        // Attend to the nearest player for a phrase. No glances at individual notes.
        if ((b.watch -= dt) <= 0) {
            b.watch = .65f;
            float best = 1e9f;
            b.glance = 0;
            for (int i=0; i<w.things; ++i) {
                const auto& other = w.player[i];
                if (i==w.self || !other.on || other.mute || !other.held()) continue;
                const Vec q = w.me().local(w.source(i));
                const float d = q.x*q.x + q.y*q.y;
                if (d<best) { best=d; b.glance=.24f*q.y/std::sqrt(1+d); }
            }
        }
        const float bass = who.note<0 ? .45f : unit((float(72-who.note))/28.f);
        b.doors.move(b.phone ? .15f+.85f*bass : 0, dt, 9.f);
        const float bar = float(w.pos16/16 - std::floor(w.pos16/16));
        b.sway.move(b.phone ? s88m::sin(6.2831853f*bar) : 0, dt, 5.f);
        const float yawGoal = (b.broken & FAULT_TURNED) ? b.headSign * 1.35f : b.glance + reflex.look * 0.45f;
        b.headYaw.move(yawGoal, dt, (b.broken & FAULT_TURNED) ? 38.f : 3.4f);
        // Invalidate the Room rays only at audible changes of bearing.
        auto& mouth = w.put[w.self];
        if (std::fabs(mouth.yaw-b.headYaw.x)>.035f || (b.headYaw.x == 0 && mouth.yaw != 0)) {
            mouth.yaw=b.headYaw.x;
            ++w.paths;
        }
    }

    void play(World& w, const Sound&, Sound& out, int n) override {
        const SingingProfile& p = profile();
        const bool cracked = (b.broken & FAULT_CRACK) != 0;
        if (cracked != modesCracked) configureModes(cracked);

        const World::Player& who = w.player[w.self];
        const float *l = who.l ? who.l + w.block : nullptr, *r = who.r ? who.r + w.block : nullptr;
        const float wantLevel = levelDial(w) * 0.02f; // 50 -> 1.0 unity
        const float chestAmt = ringDial(w) * 0.02f;   // 50 -> 1.0 profile ring
        const float shut = float(1.0 / (0.005 * sr));
        if (fresh) { level = wantLevel; open = (l && !who.mute) ? 1.f : 0.f; fresh = false; }

        const bool hasLeak = (b.broken & FAULT_LEAK) != 0;
        const bool hasJaw = (b.broken & FAULT_JAW) != 0;
        const float yawAbs = std::fabs(b.headYaw.x);
        const bool turned = (b.broken & FAULT_TURNED) && yawAbs > 0.02f && p.mouthWide > 0.f && p.mouthR > 0.f;
        float radClarity = 1.f, radCorner = 1.f, radGain = 1.f;
        if (turned) {
            const float off = yawAbs * 57.29578f / p.mouthWide;
            radClarity = s88m::exp2(-off * off);
            radCorner = std::min(1.f, 34300.f / (p.mouthR * float(sr)));
            radGain = 0.72f + 0.28f * radClarity;
        }
        const float tiltGain = p.mouthTilt != 0.f ? s88m::pow(10.f, p.mouthTilt * 0.05f) - 1.f : 0.f;

        const auto& j=w.reflex();
        const Catch c=catchAir(j);
        const bool missing=!j.shaken() && b.missTimer>0 && b.crackTimer<=.01f;
        const float missTarget = missing ? 0.04f : 1.0f;
        const float missRate = missing ? float(1.0 / (0.014 * sr)) : float(1.0 / (0.035 * sr));
        const bool cracking = b.crackTimer > 0.f && !j.shaken();
        const bool gasping = j.shaken() ? c.air>0 : b.gaspTimer>0 && b.gaspLen>0;
        const float gaspEnv = j.shaken() ? c.air : gasping ? s88m::sin(3.14159265f * unit(1.f - b.gaspTimer / b.gaspLen)) * b.shock : 0.f;
        const int nm = std::min(p.nModes, SingingProfile::MAX_MODES);
        float maxOut = 0.f;
        // Across a steady vowel only the three chest modes and meters move.
        const float pitch=j.strength != 0 ? c.pitch+b.scoop : 0;
        const float ratio=pitch != 0 ? s88m::exp2(pitch/12)-1 : 0;
        const float catchBreath=j.strength != 0 ? c.voice*(1-.82f*j.hiccup) : 1;
        const bool steady = j.strength == 0 && nm==3 && !b.broken && !hitLeft && !gasping && !cracking &&
            open==1 && l && !who.mute && level==wantLevel && !missing && missGain==1 && tiltGain == 0;

        for (int x = 0; x < n; ++x) {
            if (steady) {
                const float dry = .5f*(l[x]+(r?r[x]:l[x]))*level;
                const float a = std::fabs(dry);
                envFollow += (a-envFollow)*(a>envFollow ? envAtk : envRel);
                float chest = 0;
                for (int k=0; k<3; ++k)
                    chest += mode[k].tick(dry*(p.modes[k].ring*chestAmt));
                const float v = limit(dry+chest);
                out.l[0][x] = out.r[0][x] = v;
                maxOut = std::max(maxOut, std::fabs(v));
                loudEnv = std::max(std::fabs(v), loudEnv*loudFall);
                continue;
            }
            open = std::clamp(open + (l && !who.mute ? shut : -shut), 0.f, 1.f);
            level += (wantLevel - level) * 0.002f;
            missGain += std::clamp(missTarget - missGain, -missRate, missRate);
            const float g = open * level;
            float dry = l ? 0.5f * (l[x] + (r ? r[x] : l[x])) * g : 0.f;
            if (j.strength != 0) {
                if (j.first && !w.into && !x) { phase=0; written=0; }
                dry=bend(dry,ratio)*catchBreath;
            }
            const float absDry = std::fabs(dry);
            envFollow += (absDry - envFollow) * (absDry > envFollow ? envAtk : envRel);

            float v = dry * missGain;

            // Blow crack: short flutter + harsh nonlinear crack
            if (cracking) {
                const float cAmt = unit(b.crackTimer * 18.f) * b.shock;
                const int sample=x+(w.nerves != 0 ? w.into : 0);
                const float phaseAt=b.blowPhase+float(sample)*95.f/float(sr);
                const float mod=1.f-.55f*cAmt*(.5f+.5f*s88m::sin(6.2831853f*phaseAt));
                v = v * mod + 0.25f * cAmt * v * std::fabs(v) * 4.f;
            }

            // White noise only when needed (leak, gasp, crack)
            float nBand = 0.f;
            if (hasLeak || gasping || cracking) {
                rng = rng * 1664525u + 1013904223u;
                const float wn = float(int32_t(rng)) * (1.f / 2147483648.f);
                leakLp += (wn - leakLp) * leakLpA;
                leakHp += (leakLp - leakHp) * leakHpA;
                nBand = leakLp - leakHp;
            }

            // Blow gasp: audible quick intake of breath
            if (gasping) v += nBand * (0.14f * gaspEnv);

            // Damage: air leak
            if (hasLeak) v = v * 0.74f + nBand * (0.075f * (2.6f * envFollow + 0.55f * b.breath.x));

            // Damage: cracked throat/shell buzz on loud vowels
            if (cracked && std::fabs(v) > 0.03f) {
                const float s = v > 0.f ? 1.f : -1.f;
                const float over = std::fabs(v) - 0.03f;
                v += s * 0.35f * over * over * (v > 0.f ? 1.f : 2.1f);
            }

            // Damage: hanging jaw (hollow cavity resonance + damped consonants)
            if (hasJaw) {
                const float jOut = jawB0 * (v - jawX2) + jawA1 * jawY1 + jawA2 * jawY2;
                jawX2 = jawX1; jawX1 = v; jawY2 = jawY1; jawY1 = jOut;
                jawLp += (v - jawLp) * jawLpA;
                v = 0.65f * jawLp + 0.25f * v + 0.30f * jOut;
            }

            // The kink in a damaged throat colours even its close feed.
            if (turned) {
                lowRad += radCorner * (v - lowRad);
                v = radGain * (lowRad + radClarity * (v - lowRad));
            }

            // Optional static mouth brightness tilt (0 = bypassed)
            if (tiltGain != 0.f) {
                tiltLp += tiltA * (v - tiltLp);
                v += tiltGain * (v - tiltLp);
            }

            // Impact pulse into chest modes
            float pulse = 0.f;
            if (hitLeft > 0) {
                const float u = float(hitLeft) / float(std::max(1, hitLen));
                pulse = hitForce * s88m::sin(3.14159265f * u);
                --hitLeft;
            }

            // Parallel chest modes (at most 6)
            float chest = 0.f;
            for (int k = 0; k < nm; ++k) {
                ModeState& m = mode[k];
                const float inM = dry * (p.modes[k].ring * chestAmt) + pulse * m.hitGain;
                chest += m.tick(inM);
            }
            v = limit(v+chest);
            out.l[0][x] = out.r[0][x] = v;
            const float av = std::fabs(v);
            if (av > maxOut) maxOut = av;
            loudEnv = std::max(av, loudEnv * loudFall);
        }

        silent = (maxOut > 1e-7f || hitLeft > 0) ? 0 : std::min(silent + n, 1 << 20);
        if (w.into + n >= w.span) settleAudio();
    }

    bool quiet() const override {
        if (silent <= 512 || hitLeft > 0) return false;
        if (b.shock > 0 || b.crackTimer > 0 || b.gaspTimer > 0 || b.missTimer > 0) return false;
        if (b.jaw.v != 0 || b.lips.v != 0 || b.tongue.v != 0 || b.nose.v != 0 || b.breath.v != 0 || b.headYaw.v != 0 || b.sway.v != 0 || b.doors.v != 0) return false;
        if (b.jaw.x > 1e-4f || b.lips.x > 1e-4f || b.tongue.x > 1e-4f || b.nose.x > 1e-4f || b.breath.x > 1e-4f) return false;
        for (int k = 0; k < SingingProfile::MAX_MODES; ++k)
            if (mode[k].y1 * mode[k].y1 + mode[k].y2 * mode[k].y2 > 1e-10f) return false;
        return true;
    }

    // Standard tell layout shared by all singing robot looks:
    //   [0] jaw  [1] lips  [2] tongue  [3] nose  [4] breath  (each 0..1)
    //   [5] loud [6] broken (0..15)    [7] headYaw (rad)     [8] shock [9] phone (0..39)
    //   [10..11] bass opening and bar sway
    int tell(float* t) const override {
        t[0] = unit(b.jaw.x);
        t[1] = unit(b.lips.x);
        t[2] = unit(b.tongue.x);
        t[3] = unit(b.nose.x);
        t[4] = unit(b.breath.x);
        t[5] = unit(loudEnv);
        t[6] = float(b.broken);
        t[7] = b.headYaw.x;
        t[8] = unit(b.shock);
        t[9] = float(b.phone);
        t[10] = b.doors.x; t[11] = b.sway.x;
        return 12;
    }

protected:
    // ---- Small interface for each body file to override ----
    virtual const SingingProfile& profile() const = 0;
    virtual float levelDial(const World&) const { return 50.f; } // 50 = unity
    virtual float ringDial(const World&) const { return 50.f; }  // 50 = profile's ring
    virtual float wearDial(const World&) const { return 50.f; }  // 0 = indestructible, 50 = normal


    virtual bool shed(World&, uint8_t, const Blow&, float) { return false; }

    struct Spring {
        float x = 0, v = 0;
        float move(float target, float dt, float rate) {
            if (!std::isfinite(target)) target = 0;
            if (!std::isfinite(x) || !std::isfinite(v)) { x = target; v = 0; }
            rate = std::min(rate, 0.55f / dt);
            v += (target - x - 1.92f * v) * rate * dt;
            x += v * rate * dt;
            if (std::fabs(x - target) + std::fabs(v) < 1e-5f) { x = target; v = 0; }
            return x;
        }
    };

    struct Body {
        // A rolling lid travels with the rest of the body in a checkpoint.
        struct Lid {
            float age = 0, height = 0, rise = 0, along = 0, speed = 0, tilt = 0, spin = 0;
        } lid;
        Spring jaw, lips, tongue, nose, breath, headYaw, doors, sway;
        float watch = 0, glance = 0, attack = 0;
        float scoop=0;
        int last=-1;
        float crackTimer = 0, gaspTimer = 0, gaspLen = 0, missTimer = 0;
        float faultWait = 0, shock = 0, blowPhase = 0, headSign = 1.f;
        uint32_t wearing = 0, serial = 0;
        uint8_t broken = 0, phone = 0, pad[2] = {};
    } b;
    static_assert(sizeof(Body) <= 1024);

    static float unit(float v) { return std::isfinite(v) ? std::clamp(v, 0.f, 1.f) : 0.f; }

private:
    struct Catch { float voice=1, air=0, pitch=0; };
    static Catch catchAir(const Nerves& r) {
        if (r.strength == 0) return {};
        if (!r.shaken()) return {1-r.swallow(),0,r.yelp()};
        // The fold stretches, lets go, then opens for the intake.
        const float t=r.age/r.surprise;
        const auto ease=[](float x) {
            x=Nerves::unit(x);
            return x*x*(3-2*x);
        };
        const float lift=ease(t/.085f)*(1-ease((t-.096f)/.115f));
        const float miss=ease((t-.135f)/.085f)*(1-ease((t-.32f)/.13f));
        const float gasp=ease((t-.13f)/.16f)*(1-ease((t-.29f)/.19f));
        return { (1-.98f*miss)*(1+.23f*r.haste),
                 r.strength*(.23f*lift+gasp)+.45f*r.hiccup,
                 7*r.strength*lift-2*r.hiccup };
    }
    bool whoChanged(const World& w) {
        const int last=b.last;
        b.last=w.player[w.self].note;
        return w.reflex().first || last!=b.last;
    }

    // A standing track has already sung. Two overlapping reads bend that
    // vowel at the mouth. Never re-trigger a voice or move its lyric clock.
    float throat[4096]{}, phase=0;
    unsigned written=0;
    float bend(float x, float rate) {
        const float span=std::min(4092.f,float(sr)*.022f);
        throat[written++ & 4095]=x;
        if (rate == 0) return x;
        phase-=rate/span;
        phase-=std::floor(phase);
        const auto read=[&](float f) {
            const float at=span*f;
            const unsigned i=unsigned(at);
            if (written<=i+1) return x;
            const unsigned k=written-1-i;
            const float a=throat[k&4095];
            return a+(throat[(k-1)&4095]-a)*(at-float(i));
        };
        const float other=phase<.5f ? phase+.5f : phase-.5f;
        const float weight=std::fabs(2*phase-1);
        const float wet=read(phase)*(1-weight)+read(other)*weight;
        return x+(wet-x)*unit(16*std::fabs(rate))*unit((float(written)-span)/(.5f*span));
    }
    static float limit(float v) {
        if (v>2) return 2+s88m::tanh(v-2);
        if (v<-2) return -2+s88m::tanh(v+2);
        return std::isfinite(v) ? v : 0.f;
    }
    struct ModeState {
        float a1 = 0, a2 = 0, b0 = 0, y1 = 0, y2 = 0, x1 = 0, x2 = 0, hitGain = 0;
        float tick(float in) {
            const float y = b0*(in-x2) + a1*y1 + a2*y2;
            x2=x1; x1=in; y2=y1; y1=y;
            return y;
        }
    };
    ModeState mode[SingingProfile::MAX_MODES];
    double sr = 48000.0;
    float open = 0, level = 1, missGain = 1, loudEnv = 0, loudFall = 0.999875f;
    float envFollow = 0, envAtk = 0.002f, envRel = 0.0003f;
    float lowRad = 0, jawLp = 0, jawLpA = 0.25f, jawA1 = 0, jawA2 = 0, jawB0 = 0, jawY1 = 0, jawY2 = 0, jawX1 = 0, jawX2 = 0;
    float leakLp = 0, leakHp = 0, leakLpA = 0.45f, leakHpA = 0.16f, tiltLp = 0, tiltA = 0.2f;
    int silent = 1 << 20, hitLeft = 0, hitLen = 1;
    float hitForce = 0, hitPlace = 0.5f;
    uint32_t hitSeed = 1, rng = 0x51A9u;
    bool fresh = true, modesCracked = false;

    void configureModes(bool cracked) {
        modesCracked = cracked;
        const SingingProfile& p = profile();
        const int nm = std::min(p.nModes, SingingProfile::MAX_MODES);
        for (int k = 0; k < nm; ++k) {
            const float hz = p.modes[k].hz * (cracked ? (k & 1 ? 1.05f : 0.93f) : 1.f);
            if (!(hz > 20.f && hz < float(sr) * 0.45f)) { mode[k].b0 = mode[k].a1 = mode[k].a2 = 0; continue; }
            const float dec = std::max(0.01f, p.modes[k].decay * (cracked ? 0.72f : 1.f));
            const float r = float(s88m::exp(-6.907755 / (double(dec) * sr)));
            mode[k].a1 = 2.f * r * s88m::cos(6.2831853f * hz / float(sr));
            mode[k].a2 = -r * r;
            mode[k].b0 = 1.f - r;
        }
    }

    void triggerHit(float force, float place, float soft, uint32_t seed) {
        const SingingProfile& p = profile();
        const int nm = std::min(p.nModes, SingingProfile::MAX_MODES);
        hitLen = std::max(4, int((0.0004 + 0.004 * double(soft)) * sr));
        hitLeft = hitLen;
        hitForce = std::min(1.8f, force);
        hitPlace = place;
        hitSeed = seed;
        for (int k = 0; k < nm; ++k) {
            const float spatial = s88m::cos(3.14159265f * place * float(k + 1));
            const float vary = 0.75f + 0.5f * World::some(seed * 31u + uint32_t(k));
            mode[k].hitGain = p.modes[k].hit * (0.35f + 0.65f * std::fabs(spatial)) * vary * 3.5f;
        }
        silent = 0;
    }

    void settleAudio() {
        for (float* f : { &envFollow, &loudEnv, &lowRad, &jawLp, &jawY1, &jawY2, &jawX1, &jawX2, &leakLp, &leakHp, &tiltLp })
            if (std::fabs(*f) < 1e-18f) *f = 0;
        for (auto& m : mode) {
            if (std::fabs(m.y1) + std::fabs(m.y2) < 1e-12f) m.y1 = m.y2 = 0;
            if (std::fabs(m.x1) < 1e-18f) m.x1 = 0;
            if (std::fabs(m.x2) < 1e-18f) m.x2 = 0;
        }
    }

    void restore(const Put& p) {
        b.lid = {};
        b.wearing = p.wearing; b.broken = 0;
        for (int i = 0; i < p.wears; ++i) {
            const int idx = p.worn[i].what - WORN_BASE;
            if (idx >= 0 && idx < 4 && p.worn[i].how > 0.f) b.broken |= uint8_t(1u << idx);
        }
    }

    // Deterministic fallback phone lookup from Pattern::drum (used during silent catch-up on jump)
    static Mouth readDrum(const World& w, uint8_t& outPhone) {
        outPhone = singer::PAU;
        const Lyrics& l = w.lyrics[w.self];
        if (!l.pattern || !l.pattern->drum || l.length <= 0) return {};
        const auto& list = *l.pattern->drum;
        if (list.empty()) return {};
        const double clock = w.pos16 - l.origin;
        double pos = clock - std::floor(clock / l.length) * l.length;
        if (pos >= l.length + list.front().start) pos -= l.length;
        auto after = std::upper_bound(list.begin(), list.end(), pos + 1e-6, [](double x, const SungEvent& e) { return x < e.start; });
        if (after == list.begin()) return {};
        const SungEvent& e = *--after;
        if (pos + 1e-6 >= double(e.start) + e.dur) return {};
        const int s = singer::soundOf(e.ph);
        if (s < 0) return {};
        outPhone = uint8_t(s);
        const float u = unit(float(pos - e.start) / std::max(0.0001f, e.dur));
        const uint8_t flags = uint8_t((e.stress > 0 ? 2 : 0) | ((e.flags & PF_BREATH) ? 1 : 0));
        return targetFor(outPhone, flags, u);
    }

public:
    // Articulator target { jaw, lips, tongue, nose, breath } for any ARPAbet SoundName (0..39)
    static Mouth targetFor(uint8_t sound, uint8_t flags, float u) {
        using namespace singer;
        if (sound == PAU) {
            if (flags & 1) {
                const float env = s88m::sin(3.14159265f * unit(u));
                return { 0.17f * env, 0.08f * env, 0.05f * env, 0.15f * env, 0.92f * env };
            }
            return {};
        }
        // Static base poses: { jaw, lips, tongue, nose, breath }
        static constexpr Mouth BASE[SOUNDS] = {
            /* PAU */ { 0.00f, 0.00f, 0.00f, 0.00f, 0.00f },
            /* AA  */ { 0.94f, 0.00f, 0.08f, 0.00f, 0.24f },
            /* AE  */ { 0.84f, 0.04f, 0.24f, 0.00f, 0.24f },
            /* AH  */ { 0.74f, 0.04f, 0.14f, 0.00f, 0.24f },
            /* AO  */ { 0.76f, 0.44f, 0.10f, 0.00f, 0.24f },
            /* AW  */ { 0.90f, 0.06f, 0.10f, 0.00f, 0.24f }, // glides -> UW
            /* AY  */ { 0.90f, 0.02f, 0.12f, 0.00f, 0.24f }, // glides -> IY
            /* EH  */ { 0.62f, 0.06f, 0.28f, 0.00f, 0.24f },
            /* ER  */ { 0.44f, 0.36f, 0.56f, 0.00f, 0.24f },
            /* EY  */ { 0.54f, 0.08f, 0.34f, 0.00f, 0.24f }, // glides -> IY
            /* IH  */ { 0.34f, 0.10f, 0.44f, 0.00f, 0.22f },
            /* IY  */ { 0.22f, 0.12f, 0.54f, 0.00f, 0.22f },
            /* OW  */ { 0.56f, 0.52f, 0.12f, 0.00f, 0.24f }, // glides -> UW
            /* OY  */ { 0.70f, 0.48f, 0.14f, 0.00f, 0.24f }, // glides -> IY
            /* UH  */ { 0.34f, 0.48f, 0.18f, 0.00f, 0.22f },
            /* UW  */ { 0.22f, 0.68f, 0.14f, 0.00f, 0.22f },
            /* P   */ { 0.04f, 1.00f, 0.00f, 0.00f, 0.44f },
            /* T   */ { 0.16f, 0.08f, 0.88f, 0.00f, 0.46f },
            /* K   */ { 0.28f, 0.06f, 0.36f, 0.00f, 0.42f },
            /* B   */ { 0.04f, 1.00f, 0.00f, 0.00f, 0.16f },
            /* D   */ { 0.16f, 0.08f, 0.86f, 0.00f, 0.18f },
            /* G   */ { 0.28f, 0.06f, 0.36f, 0.00f, 0.18f },
            /* CH  */ { 0.16f, 0.46f, 0.72f, 0.00f, 0.48f },
            /* JH  */ { 0.16f, 0.46f, 0.72f, 0.00f, 0.26f },
            /* F   */ { 0.14f, 0.74f, 0.04f, 0.00f, 0.52f },
            /* TH  */ { 0.20f, 0.06f, 0.92f, 0.00f, 0.50f },
            /* S   */ { 0.12f, 0.10f, 0.74f, 0.00f, 0.52f },
            /* SH  */ { 0.16f, 0.52f, 0.68f, 0.00f, 0.54f },
            /* V   */ { 0.14f, 0.72f, 0.04f, 0.00f, 0.28f },
            /* DH  */ { 0.20f, 0.06f, 0.90f, 0.00f, 0.24f },
            /* Z   */ { 0.12f, 0.10f, 0.74f, 0.00f, 0.28f },
            /* ZH  */ { 0.16f, 0.52f, 0.68f, 0.00f, 0.28f },
            /* HH  */ { 0.46f, 0.08f, 0.12f, 0.00f, 0.76f },
            /* M   */ { 0.04f, 1.00f, 0.00f, 1.00f, 0.16f },
            /* N   */ { 0.16f, 0.08f, 0.82f, 1.00f, 0.18f },
            /* NG  */ { 0.30f, 0.06f, 0.34f, 1.00f, 0.18f },
            /* L   */ { 0.34f, 0.08f, 0.95f, 0.00f, 0.22f },
            /* R   */ { 0.28f, 0.38f, 0.60f, 0.00f, 0.22f },
            /* W   */ { 0.20f, 0.70f, 0.10f, 0.00f, 0.20f },
            /* Y   */ { 0.24f, 0.12f, 0.56f, 0.00f, 0.22f },
        };
        if (sound >= SOUNDS) return {};
        Mouth m = BASE[sound];
        // Diphthong second-half glide
        int to = -1;
        if (sound == AW || sound == OW) to = UW;
        else if (sound == AY || sound == EY || sound == OY) to = IY;
        if (to >= 0 && u > 0.45f) {
            const float g = unit((u - 0.45f) / 0.45f);
            const Mouth& e = BASE[to];
            m.jaw += (e.jaw - m.jaw) * g;
            m.lips += (e.lips - m.lips) * g;
            m.tongue += (e.tongue - m.tongue) * g;
        }
        if ((flags & 2) && isVowel(sound)) m.jaw = std::min(1.f, m.jaw + 0.06f);
        return m;
    }
};

// The same three controls are fitted to each shell.
template<class D> class Vessel : public SingingBody {
    float levelDial(const World& w) const override { return w.dial(D::LEVEL); }
    float ringDial(const World& w) const override { return w.dial(D::CHEST); }
    float wearDial(const World& w) const override { return w.dial(D::WEAR); }
};

} // namespace tabletop
} // namespace s88
