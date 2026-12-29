// c++ -std=c++17 -O2 -Isrc/stellate88 tests/cello-contact.cpp -o /tmp/cello-contact && /tmp/cello-contact
// Like the bow probe, inspect the travelling waves before the microphone: the four instruments, at three rates, both ways.
#include "Bowed.cpp"
#include <cassert>
extern "C" double s88m_sin(double x){return std::sin(x);}
extern "C" double s88m_cos(double x){return std::cos(x);}
extern "C" double s88m_exp(double x){return std::exp(x);}
extern "C" float s88m_expf(float x){return std::exp(x);}
extern "C" double s88m_exp2(double x){return std::exp2(x);}
extern "C" double s88m_log2(double x){return std::log2(x);}
extern "C" double s88m_atan2(double y,double x){return std::atan2(y,x);}
extern "C" double s88m_tan(double x){return std::tan(x);}
extern "C" double s88m_pow(double x,double y){return std::pow(x,y);}

int main(){
    using namespace s88::kind;
    // the wave, the preset's force and contact, and two notes on one string
    struct Case{const Model& model;int wave,note;float pos,posY,posZ;};
    for(const Case& k:{Case{VIOLIN,9,69,48,54,88},Case{VIOLA,10,62,98,54,105},Case{CELLO,11,57,114,18,88},Case{ARCO_BASS,12,45,48,72,118}})
    for(double rate:{44100.,48000.,96000.})for(int direction:{-1,1}){
        Ctl c;
        c.sr=rate;c.wave=k.wave;c.note=k.note;c.hz=440*std::exp2((k.note-69)/12.);c.vel=.65f;
        c.pos=k.pos/127.f;c.posY=k.posY/127.f;c.posZ=k.posZ/127.f;
        c.player=.58f;c.handling=.58f;c.seed=13;
        // The track's bow, as the engine keeps it from note to note (BowPlayer.h).
        s88::bow::BowHand hand;
        c.hand=&hand;c.n=16;c.env=.8f;
        String one{},two{};
        float a[memLen]{},b[memLen]{};
        Mem first{a,&one},other{b,&two};
        const auto play=[&](Mem m,double seconds){
            double power=0;const int n=int(rate*seconds/16);
            for(int i=0;i<n;++i){
                c.now+=16;k.model.block(m,c);
                for(int j=0;j<16;++j){const float x=k.model.tick(m,0);assert(std::isfinite(x));if(i>n/2)power+=x*x;}
            }
            return power;
        };
        k.model.start(first,c);
        assert(play(first,.2)>1e-5);
        // Lifted, the bow stays where it was: the lanes no longer reach it.
        const float speed=one.speed,point=one.target;
        c.held=false;c.posY=.9f;c.posZ=40/127.f;
        k.model.block(first,c);
        assert(one.target==point && one.speed==speed);
        c.posY=k.posY/127.f;c.connection=.58f;
        // Another string: its waves start from nothing, the arm goes on, if it is still going the same way.
        c.now+=16;c.note=k.note+2;c.hz*=std::exp2(2/12.);c.held=true;
        c.posZ=(64+direction*24)/127.f;
        const auto was=hand;
        k.model.start(other,c);
        assert(!two.caught);
        for(float x:b)assert(x==0);
        assert(hand.taken==(direction>0));
        if(direction>0)assert(two.heat==was.heat && two.carried==was.up);
        // The same string: the voice goes on with its own waves, or turns the bow on them.
        assert(play(first,.2)>1e-5);
        assert(one.vel*direction>0 && one.caught);
        // Too late: the arm has left the string.
        String late{};float d[memLen]{};
        c.now+=uint64_t(.05*rate);
        k.model.start(Mem{d,&late},c);
        assert(!hand.taken && late.carried==0);
        // A direction lane can arrive just after note-on.
        c.posZ=(64-direction*24)/127.f;
        // The hand crosses zero without erasing or reseeding either line.
        k.model.block(first,c);
        bool crossed = false;
        for (int i=0; i<int(.02*rate); ++i) {
            const float before=one.vel;
            const double wave=bowedWaves(first);
            k.model.tick(first,0);
            if (before*direction>=0 && one.vel*direction<0) {
                assert(std::abs(one.vel)<.01f);
                assert(wave>0 && bowedWaves(first)>.65*wave);
                crossed=true;
                break;
            }
        }
        assert(crossed);
        play(first,.05);
        assert(one.direction*direction<0 && one.vel*direction<0);
        // Held then let go for long enough, the next stroke is a new one.
        c.held=false;play(first,.1);
        assert(!one.caught);
    }
}
