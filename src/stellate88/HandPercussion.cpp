#include "AcousticMode.h"
#include "Model.h"
#include <cmath>

namespace s88::kind {
namespace {
// The two tabla heads have a loaded center. Their higher modes approach
// integer multiples. The other skins retain the spacing of membrane modes.
struct Head { double modes[6], decay, shell; };
constexpr Head heads[] = {
    {{1,1.55,2.09,2.33,2.74,3.50},.23,340}, // conga
    {{1,1.59,2.12,2.31,2.68,3.62},.14,620}, // bongo
    {{1,2.01,2.99,4.02,5.01,6.11},.39,410}, // dayan
    {{1,1.94,2.86,3.94,4.81,5.7},.48,180}, // bayan
    {{1,1.51,1.99,2.36,2.92,3.81},.28,210}, // djembe
    {{1,1.60,2.14,2.30,2.65,3.15},.42,270}, // frame
    {{1,1.26,1.67,2.12,2.42,3.22},.004,1050}, // seeds
    {{1,1.17,1.49,1.79,1.94,2.53},.037,390} // jingles
};
struct Drum {
    AcousticMode modes[6], cavity;
    Rng rng;
    float weight[6], strength, hit, roll, velocity, pole, force, energy, motion, rate, fade;
    bool loose;
};
void setDrum(Mem m,const Ctl& c) {
    auto& s=state<Drum>(m);
    const auto& skin=heads[c.wave-16];
    const double base = c.hz*(s.loose ? (c.wave==22?10:7) : 1+(c.wave==19?.46:.18)*c.posZ);
    const float loss=1+16*c.damping*c.damping;
    for(int j=0;j<6;++j) {
        s.modes[j].tune(base*skin.modes[j],c.sr,skin.decay/(loss*(1+.26*j)));
        const float edge=1-c.posY;
        const float shape=j==0 ? .22f+.78f*c.posY :
            float(s88m::sin(double(j+1)*edge*1.45))*(.2f+.95f*c.pos);
        s.weight[j]=s.loose ? .4f+.6f*c.pos : shape/(1+.28f*float(j));
    }
    s.strength=(.14f+.86f*c.pos)*s.velocity;
    s.pole=float(s88m::exp(-6.283185*(450+7500*c.pos*c.pos)/c.sr));
    s.motion=c.motion>=0 ? c.motion : c.op->snap/100;
    if(!c.held) s.motion=0;
}
void startDrum(Mem m,const Ctl& c) {
    auto& s=state<Drum>(m);
    s.loose=c.wave>=22;
    s.velocity=c.vel;
    s.rng.s=c.seed|1;
    s.rate=float(1/c.sr);
    s.fade=float(s88m::exp(-1/(.13*c.sr)));
    s.cavity.tune(heads[c.wave-16].shell,c.sr,.019);
    setDrum(m,c);
    s.hit=s.strength;
    s.energy=s.strength;
}
float stepDrum(Mem m,float pm) {
    auto& s=state<Drum>(m);
    float impulse=s.hit;
    s.hit=0;
    if(s.loose) {
        s.energy=s.energy*s.fade+(1-s.fade)*s.motion*s.strength;
        if(s.rng.uni()<s.rate*(90+950*s.energy)) impulse+=s.rng.bi()*s.energy;
    } else if(s.motion>0) {
        s.roll+=s.rate*(3+20*s.motion);
        if(s.roll>=1) {s.roll-=1;impulse+=s.strength*(.7f+.25f*s.rng.bi());}
    }
    s.force=snap0(s.pole*s.force+(1-s.pole)*impulse);
    float head=0;
    for(int j=0;j<6;++j)
        head+=s.modes[j].tick(s.force*s.weight[j]+.002f*pm);
    return (s.loose?.36f:.63f)*(head+.65f*s.cavity.driven(head)+.24f*impulse);
}
}
const Model CONGA={"CONGA",startDrum,setDrum,stepDrum};
const Model BONGO={"BONGO",startDrum,setDrum,stepDrum};
const Model DAYAN={"DAYAN",startDrum,setDrum,stepDrum};
const Model BAYAN={"BAYAN",startDrum,setDrum,stepDrum};
const Model DJEMBE={"DJEMBE",startDrum,setDrum,stepDrum};
const Model FRAME={"FRAME DRUM",startDrum,setDrum,stepDrum};
const Model SHAKER={"SHAKER",startDrum,setDrum,stepDrum};
const Model TAMBOURINE={"TAMBOURINE",startDrum,setDrum,stepDrum};
}
