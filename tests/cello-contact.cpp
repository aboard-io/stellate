// c++ -std=c++17 -O2 -Isrc/stellate88 tests/cello-contact.cpp -o /tmp/cello-contact && /tmp/cello-contact
// Like the bow probe, inspect the travelling waves before the microphone.
#include "Bowed.cpp"
#include <cassert>
extern "C" double s88m_sin(double x){return std::sin(x);}
extern "C" double s88m_cos(double x){return std::cos(x);}
extern "C" double s88m_exp(double x){return std::exp(x);}
extern "C" float s88m_expf(float x){return std::exp(x);}

int main(){
    using namespace s88::kind;
    for(double rate:{44100.,48000.,96000.})for(int direction:{-1,1}){
        Ctl c;
        c.sr=rate;c.wave=11;c.note=57;c.hz=220;c.vel=.65f;
        c.pos=114/127.f;c.posY=18/127.f;c.posZ=88/127.f;
        c.player=.58f;c.handling=.58f;c.seed=13;
        String old{},next{},other{};
        float a[memLen]{},b[memLen]{},d[memLen]{};
        Mem from{a,&old},to{b,&next},cross{d,&other};
        CELLO.start(from,c);
        for(int j=0;j<rate*.2;++j)CELLO.tick(from,0);
        const float speed=old.speed;
        const float point=old.target;
        c.held=false;c.posY=.9f;c.posZ=40/127.f;
        CELLO.block(from,c);
        assert(old.target==point && old.speed==speed);
        c.held=true;c.note=59;c.hz=246.94;c.connection=.58f;
        c.posY=22/127.f;c.posZ=(64+direction*24)/127.f;
        CELLO.start(cross,c);
        assert(!connectCello(cross,from,false));
        assert(!other.caught && other.heat==old.heat);
        for(float x:d)assert(x==0);
        CELLO.start(to,c);
        if(direction<0){
            assert(!connectCello(to,from,true));
            assert(!next.caught && next.heat==old.heat);
        }else{
            assert(connectCello(to,from,true));
            assert(next.caught && next.vel==old.vel && next.pressure==old.pressure);
            assert(b[HALF-1]==.97f*a[(old.w-1)&(HALF-1)]);
        }
        double power=0;
        for(int j=0;j<rate*.2;++j){
            float x=CELLO.tick(to,0);
            assert(std::isfinite(x));
            if(j>rate*.1)power+=x*x;
        }
        assert(next.vel*direction>0 && power>1e-5);
        // A direction lane can arrive just after note-on.
        c.posZ=(64-direction*24)/127.f;
        CELLO.block(to,c);
        for(int j=0;j<rate*.05;++j)assert(std::isfinite(CELLO.tick(to,0)));
        assert(next.direction*direction<0 && next.vel*direction<0);
        c.pos=0;
        CELLO.start(cross,c);
        assert(!connectCello(cross,from,true));
    }
}
