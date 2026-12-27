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
