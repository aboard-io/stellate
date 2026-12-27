// Render each choice through the actual insert host, including the last short block.
#include "../src/stellate88/FxLib.h"
#include <cassert>
#include <cmath>
#include <cstdio>

using namespace s88;
using Params = std::array<float,insertCapacity>;
static Params start(int type) {
    Params p{};
    for (int i=0;i<insertKnobs(type);++i) p[i]=lab::start(type,i);
    return p;
}
int main() {
    float l[256],r[256],a[256],b[256],u[256],v[256];
    for (int i=0;i<256;++i) {
        l[i]=float(.11*sin(i*.13));
        r[i]=float(.09*sin(i*.17));
    }
    for (int type:{INS_FUZZLAB,INS_FILTERLAB}) {
        auto host=fxl::makeLab(type);
        const int last=type==INS_FUZZLAB?28:57;
        for (int sr:{44100,48000,96000,192000}) {
            host->prepare(sr);
            for (int k=1;k<=last;++k) {
                Params p=start(type);
                p[9]=std::round(100.f*k/last);
                p[16]=0;
                if (type==INS_FUZZLAB) p[11]=25;
                host->reset();
                double energy=0;
                for (int n:{1,16,63,128,256,256,256,256,256,256,256,256,256,256}) {
                    host->process(p.data(),l,r,a,b,n,{});
                    for (int j=0;j<n;++j) {
                        assert(std::abs(a[j])<=1 && std::abs(b[j])<=1);
                        energy+=a[j]*a[j]+b[j]*b[j];
                    }
                }
                if (!(energy>0)) std::fprintf(stderr,"Silent choice %d at %d\n",k,sr);
                assert(energy>0);
            }
        }
        std::printf("ok   %d choices at four rates\n",last);
    }
    for (int type:{INS_FUZZLAB,INS_FILTERLAB}) {
        auto host=fxl::makeLab(type);
        host->prepare(48000);
        for (int mode:{0,1,2}) for (int side=1;side<=4;++side) {
            Params p=start(type);
            p[type==INS_FUZZLAB?156:142]=25.f*side;
            p[4]=float(mode)*(type==INS_FUZZLAB?25.f:50.f);
            host->reset();
            for (int i=0;i<12;++i) host->process(p.data(),l,r,a,b,256,{});
            const auto* x=host->lateDry(0);
            const auto* y=host->lateDry(1);
            double diff=0;
            for (int i=0;i<256;++i) {
                if (side==1) assert(b[i]==y[i]);
                if (side==2) assert(a[i]==x[i]);
                if (side==3) assert(std::abs((a[i]-b[i])-(x[i]-y[i]))<1e-6);
                if (side==4) assert(std::abs((a[i]+b[i])-(x[i]+y[i]))<1e-6);
                diff+=std::abs(a[i]-x[i])+std::abs(b[i]-y[i]);
            }
            assert(diff>.001);
        }
    }
    std::puts("ok   channel partner matches the dry reference in series, parallel and a split");
    {
        auto host=fxl::makeLab(INS_FUZZLAB);
        host->prepare(48000);
        Params p=start(INS_FUZZLAB);
        p[9]=p[58]=0; // straight wire, Even off
        p[157]=76;
        p[158]=float(100*std::log(110.)/std::log(1000.));
        float impulse[256]{}, zero[256]{};
        InsertSlot slot; slot.type=INS_FUZZLAB;
        std::copy_n(p.data(),160,slot.p);
        host->provision(slot);
        impulse[0]=.1f;
        host->process(p.data(),impulse,zero,a,b,256,{});
        assert(host->waiting() && a[0]==impulse[0]);
        host->process(p.data(),zero,zero,a,b,256,{});
        const double sum=a[180]+a[181];
        assert(std::abs(sum-.1*.76*.95/1.01)<1e-6);
        assert(std::abs(436+a[181]/sum-48000./110)<.001);
        for (float sample:b) assert(sample==0);
        host->reset();
        assert(!host->waiting());
        std::puts("ok   tuned 110 Hz return through the insert, silent partner, reset");
    }
    for(int sr:{48000,96000}) {
        auto eq=fxl::makeLab(INS_FREQLAB);
        eq->prepare(sr);
        auto p=start(INS_FREQLAB);
        p[12]=50;
        for(int n:{1,16,63,128,256}) {
            eq->process(p.data(),l,r,a,b,n,{});
            for(int j=0;j<n;j++) assert(a[j]==l[j] && b[j]==r[j]);
        }
        p[4]=100;
        eq->reset();
        eq->process(p.data(),l,r,a,b,256,{});
        for(int j=0;j<256;j++) assert(a[j]==eq->lateDry(0)[j] && b[j]==eq->lateDry(1)[j]);
        for(int k=9;k<69;k+=10) p[k]=8;
        assert(lab::cost(INS_FREQLAB,p.data())>1536);
        for(int id=1;id<=13;id++) {
            eq->reset();
            p=start(INS_FREQLAB);
            p[9]=100.f*id/13;
            p[14]=p[15]=0;
            for(int i=0;i<20;i++) {
                eq->process(p.data(),l,r,a,b,256,{});
                for(int j=0;j<256;j++) assert(std::isfinite(a[j]) && std::isfinite(b[j]));
            }
            float m[16];
            eq->meters(m);
            if(id<=11) assert(m[4]<-.1);
        }
        auto echo=fxl::makeLab(INS_DELAYLAB);
        echo->prepare(sr);
        p=start(INS_DELAYLAB);
        p[1]=p[3]=0;
        for(int block:{1,16,63,128,256}) {
            echo->reset();
            int first=-1;
            for(int i=0;i<sr/2;i+=block) {
                float impulse[256]={},zero[256]={};
                if(!i) impulse[0]=.25f;
                echo->process(p.data(),impulse,zero,a,b,block,{});
                for(int j=0;j<block;j++) {
                    assert(!b[j]);
                    if(first<0 && a[j]>.001f) first=i+j;
                }
                assert(echo->waiting());
            }
            assert(first==sr*3/8);
        }
        echo->reset();
        assert(!echo->waiting());
        p[1]=100; p[3]=50; p[0]=10;
        for(int k=9;k<89;k+=5) {p[k]=k%2?100:50; p[k+2]=2; p[k+4]=float(k);}
        p[5]=100; p[6]=50; p[7]=67; p[8]=17;
        assert(lab::cost(INS_DELAYLAB,p.data())<=1536);
        float zero[256]={};
        for(int i=0;i<sr*18;i+=256) {
            if(i<sr/4) {p[209]=float((i/256)%16)*100/15; p[0]=float((i/256)%20);}
            echo->process(p.data(),i<sr/4?l:zero,i<sr/4?r:zero,a,b,256,{});
            for(int j=0;j<256;j++) {
                assert(std::abs(a[j])<=8 && std::abs(b[j])<=8);
                if(i>sr*7) assert(std::abs(a[j])+std::abs(b[j])<1e-5);
            }
        }
        assert(!echo->waiting());
        std::printf("ok   %d Hz flat, matched Isolator, dynamic sections, late impulse, 16 moving heads and sleep\n",sr);
    }
    for(int sr:{44100,48000,96000,192000}) {
        auto fx=fxl::makeLab(INS_VERBLAB);
        fx->prepare(sr);
        InsertSlot slot;
        slot.type=INS_VERBLAB;
        auto run=[&](Params& p,int blocks,int audio) {
            fx->reset();
            std::copy(p.begin(),p.end(),slot.p);
            fx->provision(slot);
            double power=0;
            float zero[256]{};
            for(int i=0;i<blocks;i++) {
                const int sizes[]={1,16,63,128,256};
                int n=sizes[i%5];
                fx->process(p.data(),i<audio?l:zero,i<audio?r:zero,a,b,n,{});
                for(int j=0;j<n;j++) {
                    assert(std::abs(a[j])<=8 && std::abs(b[j])<=8);
                    if(audio==blocks || i>blocks/2) power+=a[j]*a[j]+b[j]*b[j];
                }
            }
            return power;
        };
        auto p=start(INS_VERBLAB);
        int length=sr/100;
        for(int j=0;j<12;j++) {
            p[4]=float(std::round(j*100./11));
            p[9]=0; // no early path to mask a silent tank
            assert(run(p,12,0)==0);
            assert(run(p,length,length)>1e-8);
        }
        if(sr==48000) {
            p[4]=91;
            for(int i=0;i<=5;i++) {
                p[53]=i*20;
                if(i==5) {
                    slot.irData=std::make_shared<std::vector<float>>(std::initializer_list<float>{1,0,.4f});
                    slot.irRate=48000;
                }
                assert(run(p,length,0)==0);
                assert(run(p,length,length)>1e-8);
            }
        }
        p=start(INS_VERBLAB);
        p[9]=p[14]=0;
        assert(run(p,length,5)>0);
        p[8]=0;
        assert(run(p,length,5)==0);
        p[9]=11;
        assert(run(p,length,length)>0);
        p[9]=p[14]=11;
        assert(lab::cost(slot.type,p.data())>1536);
        p=start(INS_VERBLAB);
        p[19]=67; p[20]=100; p[24]=78;
        assert(run(p,3*length,length/3)>1e-5);
        p[20]=0;
        float zero[256]{};
        for(int i=0;i<sr*4;i+=256) fx->process(p.data(),zero,zero,a,b,256,{});
        for(int i=0;i<256;i++) assert(std::abs(a[i])+std::abs(b[i])<1e-7);
        assert(!fx->waiting());
        std::printf("ok   %d Hz twelve spaces, separate walls and tail, freeze and release\n",sr);
    }
    auto edited=fxl::makeLab(INS_FUZZLAB), reference=fxl::makeLab(INS_FUZZLAB);
    edited->prepare(48000); reference->prepare(48000);
    Params p=start(INS_FUZZLAB), heavy=p;
    for (int k=9;k<37;k+=7) heavy[k]=46;
    assert(lab::cost(INS_FUZZLAB,heavy.data())>1536);
    for (int n=0;n<60;++n) {
        edited->process((n<10?p:heavy).data(),l,r,a,b,128,{});
        reference->process(p.data(),l,r,u,v,128,{});
        for (int j=0;j<128;++j) assert(a[j]==u[j] && b[j]==v[j]);
    }
    std::puts("ok   last admitted sound continues sample for sample");
}
