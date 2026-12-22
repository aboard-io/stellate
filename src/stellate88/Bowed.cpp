// PHYS: a bowed string (Kinds.h). Two delay lines, the string either side of the bow; where they meet, the bow's
// friction: it grips the string while their speeds are close and lets it slip when they part (the stick and slip
// that makes the tone). The bow moves while the operator's envelope holds, so the note sustains.
#include "Kinds.h"
#include "AcousticMode.h"
#include "StringContact.h"
#include "Model.h"

namespace s88 {
namespace kind {
namespace {

// Air, two plate modes and bridge hill. Approximate centers in Hz.
struct Body {
    int low;
    double centers[4];
    float loss;
    double decay[4] = {.009,.009,.009,.00045};
    float gain[4] = {.7f,.6f,.6f,1.8f};
    float level = 1.6f;
};
constexpr Body bodies[] = {
    // Philharmonia + solo strings calibration. See tools/model_lab/acoustic_calibration.md.
    {55,{286.47,481.63,592.87,2776.21},.002f,
     {.017982,.010468,.003544,.00018},{.38f,2.75f,1.65f,2.95f},1.85f},
    {48,{263.76,347.01,426.29,2808.93},.004f,
     {.014982,.015089,.01018,.00018},{2.2f,2.15f,2.55f,2.25f},1.18f},
    // Cello refined on Bach suite spectra and solo cello references. See tools/model_lab/fit_cello.py.
    {36,{75,191.854,470,1376.676},.006f,
     {.009497,.008,.00123,.0001},{.6318f,2.7958f,3.2723f,1.25f},.94f},
    {28,{79,105.67,295,608.08},.011f,
     {.00282,.005575,.002072,.000193},{5.f,4.6f,3.2f,.14f},1.05f}
};
#include "CelloRadiation.inc"
// Radiation measured relative to the uncorrected body, sampled around
// each harmonic. These are driven filters, separate from bridge feedback.
struct Radiation {
    float a, b, g, x, y;
    void set(double hz,double width,double sr,float gain) {
        retune(hz, width, sr, gain);
        x=y=0;
    }
    void retune(double hz,double width,double sr,float gain) {
        const double phase=6.283185307179586*hz/sr;
        const double alpha=s88m::sin(phase)*width/hz;
        if(hz>=.45*sr){a=b=g=0;return;}
        a=float(2*s88m::cos(phase)/(1+alpha));
        b=float((alpha-1)/(1+alpha));
        g=float(gain*alpha/(1+alpha));
    }
    float tick(float change) {
        const float z=a*x+b*y+g*change;
        y=x; x=snap0(z);
        return x;
    }
};
inline int celloCourse(int note) { return std::clamp((note - 36) / 7, 0, 3); }
inline bool isOpenCello(int note) { return note == 36 || note == 43 || note == 50 || note == 57; }
struct String {
    Radiation radiators[12];
    float previous, older;
    strings::Contact touch;
    Rng rosin;
    float roughness, lastGrain;
    AcousticMode body[4];
    AcousticMode plate, bridgeHill;
    float grainBand, roll, rollRate, warmth, hand, wander, jitter;
    const Body* profile;
    bool orchestral, cello, caught, sameSlur;
    int lastNote;
    float direction, connected, catchRate, hair, wood, treble, bite;
    float heat, autoForce, bridgeLoad, bridgeRate;
    float speed, contact, target, smoothing, pressure, force;
    double neck, neckTarget, bridge; // the two parts' delays, in samples
    int w;
    float vel, envT, envS, slope, pole, pole2, gain, lp, lp2, dcX, dcY;
};
void tuneCelloRadiation(String& s, double hz, int note, double sr, bool reset) {
    // Adjacent fingerings share a plate. Smooth single-note peaks in
    // the isolated fits so crossing a semitone keeps the same body.
    const int k = std::clamp(note - 36, 0, 40);
    // Reduce upper-line nasality on A3 (MIDI 57) and B3 (MIDI 59) without
    // shifting G3 (55) or C4 (60): the raw table attenuates H1 while leaving
    // H2 and H3..H12 overly prominent over the 470 Hz body resonance.
    const float d57 = float(note - 57) / 1.0f;
    const float d59 = float(note - 59) / 1.0f;
    const float w57 = float(s88m::exp(-0.5f * d57 * d57));
    const float w59 = float(s88m::exp(-0.5f * d59 * d59));
    for (int j = 0; j < 12; j++) {
        const float neighbors = celloRadiation[std::max(k - 1, 0)][j] + celloRadiation[std::min(k + 1, 40)][j];
        float gain = .68f * celloRadiation[k][j] + .16f * neighbors;
        if (j == 0) gain += 0.28f * w57 + 0.62f * w59;
        else if (j == 1) gain -= 0.22f * w57 + 0.26f * w59;
        else if (gain > 0.f) gain *= std::max(0.25f, 1.f - 0.35f * w57 - 0.65f * w59);
        if (reset) s.radiators[j].set(hz * (j + 1), hz * (.075 + .004 * j), sr, gain);
        else s.radiators[j].retune(hz * (j + 1), hz * (.075 + .004 * j), sr, gain);
    }
}
constexpr int HALF = memLen / 2;

inline float tap(const float* b, int w, double d) {
    const int i = int(d);
    const float f = float(d - i);
    const float a = b[(w - i) & (HALF - 1)], c = b[(w - i - 1) & (HALF - 1)];
    return a + (c - a) * f;
}
void set(Mem m, const Ctl& c) {
    String& s = state<String>(m);
    double base = c.sr / (c.hz > 1 ? c.hz : 1) - 3.0;
    base = base < 8 ? 8 : base > HALF - 8 ? HALF - 8 : base;
    const double beta = 0.03 + 0.22 * double(c.posY); // the bow's place, from the bridge
    if (s.orchestral) {
        const Body& body = bodies[c.wave-9];
        // A higher string has less winding loss. The contact taps move together
        // so that moving the bow does not change the string length.
        const int spacing = c.wave == 12 ? 5 : 7;
        const float course = clip(float((c.note-body.low)/spacing),0,3);
        s.touch.prepare(c,.5f,c.posY);
        // Once lifted, keep this contact at its last location. Moving the
        // reading tap to the next string's contact bends the release pitch.
        if(!s.cello || c.held)s.target = float(beta);
        // A player's bow needs less load farther from the bridge.
        // Drawn force remains absolute, including a full lift.
        s.autoForce = (!c.lanes || c.lanes[LD_BOW_FORCE]<0) ? clip(2*c.player,0,1) : 0;
        s.force = c.pos;
        if(!s.cello || c.held)s.speed = ((127*c.posZ-64)/64) * (.10f+.20f*c.vel)*c.bowMotion;
        s.roughness=.013f*c.handling;
        s.gain = .998f - body.loss*(1-.18f*course) - .08f*c.damping;
        s.pole = .52f + .045f*float(c.wave-9) - .035f*course;
        if (s.cello && c.note != s.lastNote) {
            const bool sameString = celloCourse(s.lastNote) == celloCourse(c.note);
            s.warmth = clip((60 - c.note) / 12.f, 0, 1);
            s.rollRate = float(1 - s88m::exp(-6.28318530718 * (4400 - 3100 * s.warmth) / c.sr));
            s.hand = isOpenCello(c.note) ? 0 : c.player;
            tuneCelloRadiation(s, c.hz, c.note, c.sr, false);
            s.sameSlur = s.envT > 0 && sameString && !isOpenCello(c.note);
            s.lastNote = c.note;
        }
        s.pole2 = s.cello ? (.24f * s.warmth) : (c.wave == 12 ? .42f : 0.f);
        base += 1 - s.pole/(1-s.pole);
        if (s.pole2 > 0.f) base -= s.pole2 / (1.f - s.pole2);
        // Subtle high-register delay rounding keeps upper cello keys within +-2.6 cents.
        if (s.cello && c.note > 64) base += .018 * (c.note - 64);
        s.neckTarget = base;
        if (!s.sameSlur) s.neck = base;
        s.envT = c.held ? 1.f : 0.f;
        return;
    }
    s.bridge = base * beta;
    s.neckTarget = base * (1 - beta);
    if (s.bridge < 1) { s.neckTarget -= 1 - s.bridge; s.bridge = 1; }
    s.neck = s.neckTarget;
    s.vel = (0.03f + 0.2f * (0.3f + 0.7f * c.vel));
    s.envT = c.held ? (c.env > 0.02f ? 1.f : c.env * 50) : c.env * 0.5f;
    s.slope = 5 - 4 * c.pos;
    s.pole = 0.75f - 0.2f * float(22050 / c.sr);
    s.gain = 0.995f - 0.08f * clip(c.op->damp / 100, 0, 1);
}
void start(Mem m, const Ctl& c) {
    String& s = state<String>(m);
    s.cello = c.wave==11;
    if (s.cello) {
        // The lower courses lose more energy in the windings. The measured
        // plate band near 310 Hz is stronger than the broad upper bridge.
        s.warmth = clip((60-c.note)/12.f,0,1);
        s.direction=0;
        s.previous=s.older=0;
        tuneCelloRadiation(s, c.hz, c.note, c.sr, true);
        s.plate.tune(310,c.sr,.0021);
        s.bridgeHill.tune(1580,c.sr,.00036);
        s.rollRate = float(1-s88m::exp(-6.28318530718*(4400-3100*s.warmth)/c.sr));
        s.grainBand=s.roll=s.wander=s.jitter=s.lp2=0;
        s.hand = isOpenCello(c.note) ? 0 : c.player;
        const bool crossString = c.previous >= 0 && celloCourse(c.previous) != celloCourse(c.note);
        const bool openCross = isOpenCello(c.note) && crossString;
        s.connected = clip(2*c.connection,0,1) * (openCross ? 0.25f : 1.f);
        s.lastNote = c.note;
        s.sameSlur = false;
        s.catchRate = float(1/(.003*c.sr));
        s.treble = float(1-s88m::exp(-6.28318530718*650/c.sr));
        s.hair = s.wood = s.bite = 0; s.caught=false;
    }
    s.orchestral = c.wave >= 9 && c.wave <= 12;
    if (s.orchestral) {
        s.heat=s.bridgeLoad=0;
        s.bridgeRate=float(1-s88m::exp(-6.28318530718*950/c.sr));
        s.rosin.s=c.seed|1u; s.lastGrain=0;
        s.smoothing = float(1/(.004*c.sr));
        s.profile = &bodies[c.wave-9];
        for (int i=0;i<4;++i) s.body[i].tune(s.profile->centers[i],c.sr,s.profile->decay[i]);
    }
    set(m,c);
    s.neck = s.neckTarget;
    s.contact = s.target;
    s.pressure = s.cello ? (.28f+.64f*s.connected)*s.force : s.force;
}

float tick(Mem m, float pm) {
    String& s = state<String>(m);
    float* neck = m.buf;
    float* bridge = m.buf + HALF;
    s.envS += (s.envT - s.envS) * (s.cello && s.envT>0 ? s.catchRate : 0.001f);
    if (s.cello && s.sameSlur) s.neck += (s.neckTarget - s.neck) * double(s.smoothing);
    double neckDelay = s.neck;
    if (s.orchestral) {
        s.contact += (s.target-s.contact)*s.smoothing;
        const float offBridge=clip((s.contact-.115f)/.032f,0,1);
        // A released bow lifts away instead of braking the old string
        // as subsequent lane events reverse the next stroke.
        const float load=s.cello && !s.envT ? 0.f : s.force*(1-.43f*s.autoForce*offBridge);
        const float rise=s.cello && load>s.pressure ? .17f : 1.f;
        s.pressure += (load-s.pressure)*s.smoothing*rise;
        s.vel += (s.speed-s.vel)*s.smoothing;
        s.bridge = s.contact*s.neck;
        if (s.bridge<1) s.bridge=1;
        neckDelay -= s.bridge;
        if(s.cello) {
            // Smooth finger motion changes speaking length on stopped notes.
            s.jitter += s.smoothing*(s.rosin.bi()-s.jitter);
            s.wander += .13f*s.smoothing*(s.jitter-s.wander);
            neckDelay *= 1+s.hand*(.23f*s.wander-.012f*s.bite);
        }

    }
    // A speed lane can reverse immediately after the key arrives, or
    // pass through zero during a held note. Unload the old corner as the
    // hairs slow down. Leave the body ringing through the change of grip.
    if(s.cello && s.envT && s.caught && s.speed*s.direction<0 &&
       s.vel*s.direction<=.015f && s.force>0){
        for(int i=0;i<=int(s.bridge)+1;i++)bridge[(s.w-1-i)&(HALF-1)]*=.09f;
        for(int i=0;i<=int(neckDelay)+1;i++)neck[(s.w-1-i)&(HALF-1)]*=.09f;
        s.lp*=.09f;
        s.lp2*=.09f;
        s.caught=false;
    }
    // Initialize a fraction of the travelling Helmholtz corner on first
    // contact. The two paths differ by one bridge delay, so the velocity
    // difference along the ramp equals the hair speed during sticking.
    if (s.cello && !s.caught && s.envT>0 && s.force>0 && std::abs(s.speed)>.0001f) {
        s.caught = true;
        s.direction=s.speed>0 ? 1.f : -1.f;
        // Between connected notes the bow is already under load. Start
        // nearer the running velocity without a second hard scrape.
        s.bite = 1-.9f*s.connected;
        const float startSpeed=.38f+.44f*s.connected;
        const float height = startSpeed*s.speed*clip(5*s.force,0,1)/s.contact;
        for (int i=0;i<=int(s.bridge);++i)
            bridge[(s.w-1-i)&(HALF-1)] += height*float(.5-i/s.neck);
        for (int i=0;i<=int(neckDelay);++i)
            neck[(s.w-1-i)&(HALF-1)] += height*float((i+s.bridge)/s.neck-.5);
        s.vel = s.speed;
        s.envS = startSpeed;
    }
    const float bow = s.envS * s.vel;
    const float br = tap(bridge, s.w - 1, s.bridge);
    s.lp = (1 - s.pole) * br + s.pole * s.lp;       // the bridge: the top of the string lost
    // Wound C/G strings lose additional high-frequency energy per period and
    // under the finite bow ribbon width (phase-compensated in set()).
    float brF = s.lp;
    if (s.pole2 > 0.f) {
        s.lp2 = (1.f - s.pole2) * s.lp + s.pole2 * s.lp2;
        brF = s.lp2;
    }
    // At a fixed end velocity reverses. At a mobile end part of the
    // reflected wave follows the common bridge instead. Keep this separate
    // from external excitation so that a lifted bow can still resonate.
    float bridgeRefl = -s.gain * brF;
    if(s.orchestral && m.incident){
        *m.incident=brF;
        s.bridgeLoad+=s.bridgeRate*(m.returning-s.bridgeLoad);
        bridgeRefl+=(s.cello ? .018f : .012f)*s.gain*(brF+s.bridgeLoad);
    }
    const float nutRefl = -tap(neck, s.w - 1, neckDelay);
    const float d = bow - (bridgeRefl + nutRefl);    // the bow's speed against the string's
    float v = pm * .05f;
    if (s.orchestral) {
        float slip=d;
        if (s.cello) {
            // Short, correlated disturbances of the contact as the hairs catch.
            s.hair += s.treble*(s.rosin.bi()-s.hair);
            slip += bow*s.hair*(.028f+5*s.roughness)*(1.45f-s.pressure);
        } else if (s.roughness>0) {
            const float grain=s.rosin.bi();
            slip+=s.roughness*bow*(grain-s.lastGrain);
            s.lastGrain=grain;
        }
        // A slip warms the rosin, lowering grip until contact cools.
        // Estimate dissipated work from relative velocity and traction.
        const float grip=s.pressure*(1-.09f*s.heat);
        const float traction=strings::Contact::friction(slip,grip);
        const float work=clip(70*std::abs((slip-traction)*traction),0,1);
        s.heat+=(work-s.heat)*s.smoothing*(work>s.heat ? 1.6f : .19f);
        v += traction;
        v += s.touch.impact(bridgeRefl+nutRefl,s.touch.dt);
    } else {
        const float x = std::abs((d+.001f)*s.slope)+.75f;
        v += d*clip(1/((x*x)*(x*x)),.01f,.98f);
    }
    neck[s.w & (HALF - 1)] = snap0(bridgeRefl + v);
    bridge[s.w & (HALF - 1)] = snap0(nutRefl + v);
    s.w = (s.w + 1) & (HALF - 1);
    const float dc = br - s.dcX + 0.995f * s.dcY;
    s.dcX = br;
    s.dcY = snap0(dc);
    if (s.orchestral) {
        float drive = dc + .32f*s.bridgeLoad;
        if (s.cello) {
            // The bridge also carries softened hair noise during the initial catch.
            s.bite -= s.bite*s.smoothing*.11f;
            s.grainBand += s.rollRate*(s.rosin.bi()-s.grainBand);
            drive += (s.grainBand-s.hair)*bow*s.pressure*(.09f+14*s.roughness)*(1+2.2f*s.bite);
        }
        float out = drive;
        for (int i=0;i<4;++i) out += s.profile->gain[i]*s.body[i].driven(drive);
        if (s.cello) {
            s.wood += s.treble*(out-s.wood);
            // The plate radiates less efficiently below its main modes, while
            // thick lower courses tame the 1.3-1.8 kHz bridge glare without
            // dulling mid/upper singing registers.
            const float plate=s.plate.driven(out);
            const float upper=s.bridgeHill.driven(out);
            const float hillCut = .06f + .54f * s.warmth;
            const float radiated=out-.40f*s.wood+.36f*plate-hillCut*upper;
            s.roll+=s.rollRate*(radiated-s.roll);
            const float change=s.roll-s.older;
            s.older=s.previous;
            s.previous=s.roll;
            float corr=0;
            for(auto& mode:s.radiators)corr+=mode.tick(change);
            out = .88f*(s.roll+.92f*corr);
        }
        return s.profile->level*out;
    }
    return dc * 4.f;
}

} // namespace
// The bow follows the hand between courses. On the same course, map each
// path by fractional distance from the bow to the new finger or bridge.
// Only the incoming waves still in flight are needed, never the whole ring.
bool connectCello(Mem current,Mem prior,bool sameString){
    auto& s=state<String>(current);
    const auto& p=state<String>(prior);
    if(!p.caught || p.envS<.25f || p.pressure<.05f || s.force<=0 ||
       std::abs(s.speed)<.0001f || p.bridge<1 || p.neck<=p.bridge)return false;
    s.heat=p.heat;
    s.hair=p.hair;
    s.grainBand=p.grainBand;
    // Reversing the bow releases its old grip. The residual wave rings
    // through the release while the hair catches in the new direction.
    // Forcing the old corner backwards produces a prolonged double slip.
    if(!sameString || p.vel*s.speed<=0)return false;
    const double bridge=std::max(1.,s.contact*s.neck);
    const float carry=std::min(.97f,s.connected);
    auto inherit=[&](int offset,double before,double after){
        for(int j=0;j<=int(after)+1;j++){
            const double age=std::min(before,j*before/after);
            current.buf[offset+((-1-j)&(HALF-1))]=carry*tap(prior.buf+offset,p.w-1,age);
        }
    };
    inherit(0,p.neck-p.bridge,s.neck-bridge);
    inherit(HALF,p.bridge,bridge);
    s.lp=p.lp*carry;
    s.lp2=p.lp2*carry;
    s.dcX=p.dcX*carry;
    s.dcY=p.dcY*carry;
    s.bridgeLoad=p.bridgeLoad;
    s.direction=p.direction;
    s.vel=p.vel;
    s.envS=p.envS;
    s.pressure=p.pressure;
    s.caught=true;
    return true;
}
const Model VIOLIN = { "VIOLIN", start, set, tick };
const Model VIOLA = { "VIOLA", start, set, tick };
const Model CELLO = { "CELLO", start, set, tick };
const Model ARCO_BASS = { "ARCO BASS", start, set, tick };
const Model BOWED = { "BOWED", start, set, tick };
} // namespace kind
} // namespace s88
