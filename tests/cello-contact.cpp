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
        String old{},next{},other{};
        float a[memLen]{},b[memLen]{},d[memLen]{};
        Mem from{a,&old},to{b,&next},cross{d,&other};
        k.model.start(from,c);
        for(int j=0;j<rate*.2;++j)k.model.tick(from,0);
        const float speed=old.speed;
        const float point=old.target;
        c.held=false;c.posY=.9f;c.posZ=40/127.f;
        k.model.block(from,c);
        assert(old.target==point && old.speed==speed);
        c.held=true;c.note=k.note+2;c.hz*=std::exp2(2/12.);c.connection=.58f;
        c.posY=(k.posY+4)/127.f;c.posZ=(64+direction*24)/127.f;
        k.model.start(cross,c);
        assert(!connectBow(cross,from,false));
        assert(!other.caught && other.heat==old.heat);
        for(float x:d)assert(x==0);
        k.model.start(to,c);
        if(direction<0){
            assert(!connectBow(to,from,true));
            assert(!next.caught && next.heat==old.heat);
        }else{
            assert(connectBow(to,from,true));
            assert(next.caught && next.vel==old.vel && next.pressure==old.pressure);
            assert(b[HALF-1]==.97f*a[(old.w-1)&(HALF-1)]);
        }
        double power=0;
        for(int j=0;j<rate*.2;++j){
            float x=k.model.tick(to,0);
            assert(std::isfinite(x));
            if(j>rate*.1)power+=x*x;
        }
        assert(next.vel*direction>0 && power>1e-5);
        // A direction lane can arrive just after note-on.
        c.posZ=(64-direction*24)/127.f;
        k.model.block(to,c);
        for(int j=0;j<rate*.05;++j)assert(std::isfinite(k.model.tick(to,0)));
        assert(next.direction*direction<0 && next.vel*direction<0);
        c.pos=0;
        k.model.start(cross,c);
        assert(!connectBow(cross,from,true));
    }
}
