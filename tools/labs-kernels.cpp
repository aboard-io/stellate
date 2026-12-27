// Link with engine objects and the output of labs-kernels.mjs.
#include "Micro.h"
#include "Json.h"
#include "Maths.h"
#include <chrono>
#include <cstdio>
using namespace s88;
static const char* programs[]={
#include "bench.inc"
};
constexpr int N=128;
struct Audio {float l[N],r[N];};
static float knobs[16]={35};
static volatile double sink;
template<class F> double measure(Audio& in,F run){
    double times[7];
    Audio y;
    for(auto& ns:times) {
        auto start=std::chrono::steady_clock::now();
        for(int i=0;i<8192;i++) {
            in.l[0]=float(i%100)*.001f;
            run(in,y,i);
            sink+=y.l[i%N]+y.r[(i+17)%N];
        }
        ns=std::chrono::duration<double,std::nano>(std::chrono::steady_clock::now()-start).count()/(N*8192);
    }
    std::sort(times,times+7);
    return times[3];
}
int main(){
    for(int k=0;k<5;k++){
        Audio x,a,b;
        for(int j=0;j<N;j++) { x.l[j]=float(.4*sin(.2*j)); x.r[j]=float(.35*cos(.31*j)); }
        auto p=mc::fromJson(Json::parse(programs[k]));
        mc::Machine m;
        if(!p.ok || !m.load(p,48000)) {printf("%s\n",p.error.c_str());return 1;}
        double z[2][2][2]{};
        auto native=[&](const Audio& in,Audio& out,int block) {
            double mix=knobs[0]/100.f;
            if(k==1 || k==4) for(int stage=0;stage<(k==4?2:1);stage++) {
                if(k==4) mix=.30830865;
                double w=M_PI*(k==1?1800:stage?12000:80)/48000,g=w*(15-w*w)/(15-6*w*w),c=1/(1+g*(g+2-1.9*mix)),d=c*g,e=d*g;
                for(int ch=0;ch<2;ch++) for(int j=0;j<N;j++) {
                    auto& u=z[stage][ch][0];auto& v=z[stage][ch][1];
                    double x=stage?(ch?out.r:out.l)[j]:(ch?in.r:in.l)[j];
                    double diff=x-v, band=c*u+d*diff, low=v+d*u+e*diff;
                    u=2*band-u;v=2*low-v;
                    (ch?out.r:out.l)[j]=float(k==4&&!stage?x-(2-1.9*mix)*band-low:low);
                }
            } else for(int j=0;j<N;j++) {
                double l=in.l[j],r=in.r[j];
                if(k==2) mix=s88m::sin(2*M_PI*((block*N+j)%24000)/24000);
                out.l[j]=float(k==3?l*(1-mix)+r*mix:l*mix);
                out.r[j]=float(k==3?r*(1-mix)+l*mix:r*mix);
            }
        };
        auto machine=[&](const Audio& in,Audio& out,int block){
            m.run(in.l,in.r,out.l,out.r,N,knobs,120,block*N/6000.,1./6000);
        };
        double err=0,power=0;
        for(int i=0;i<256;i++){
            native(x,a,i);machine(x,b,i);
            for(int j=0;j<N;j++) {
                err+=pow(a.l[j]-b.l[j],2)+pow(a.r[j]-b.r[j],2);
                power+=a.l[j]*a.l[j]+a.r[j]*a.r[j];
            }
        }
        if(!(power>0 && err<=power*1e-9)) return 2;
        double c=measure(x,native),s=measure(x,machine);
        printf("%d %d cycles %.3f native %.3f SPL %.2fx %.2f dB\n",k,p.cost,c,s,s/c,10*log10(err/power));
    }
}
