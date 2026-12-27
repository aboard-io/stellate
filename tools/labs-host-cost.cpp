// c++ -std=c++17 -O3 -ffp-contract=off -Isrc/stellate88 tools/labs-host-cost.cpp src/stellate88/{Labs,Furnace,Filter,FilterLib}.cpp build/mine/native/libs88_musl_math.a -Wl,-dead_strip -o build/mine/host-cost
#include "FxLib.h"
#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstdio>
using namespace s88;
static void timeLab(int type,int kind,const char* title) {
    auto host=fxl::makeLab(type);
    host->prepare(48000);
    float p[insertCapacity]{};
    for (int i=0;i<insertKnobs(type);i++) p[i]=lab::start(type,i);
    if (kind>0) p[9]=std::round(kind*100.f/28);
    if (kind<0) {
        p[4]=75; p[157]=76;
        p[16]=57; p[17]=33; p[23]=64; p[24]=67;
        for (int i=60;i<156;i+=3) { p[i]=1; p[i+1]=2; p[i+2]=51; }
    }
    float l[128],r[128],a[128],b[128];
    for (int i=0;i<128;++i) { l[i]=float(.11*std::sin(.147262*i)); r[i]=float(.07*std::cos(.245437*i)); }
    double times[7]{},sum=0;
    for (auto& ns:times) {
        auto start=std::chrono::steady_clock::now();
        for (int j=0;j<1024;++j) {
            host->process(p,l,r,a,b,128,{});
            sum+=a[j%128]+b[(j+7)%128];
        }
        ns=std::chrono::duration<double,std::nano>(std::chrono::steady_clock::now()-start).count()/(128*1024);
    }
    std::sort(times,times+7);
    std::printf("%s  %.1f ns/frame  %.2f us/block  %d cycles  check %.3f\n",title,times[3],times[3]*.128,lab::cost(type,p),sum);
}
int main() {
    timeLab(INS_FILTERLAB,0,"Open sweep");
    timeLab(INS_FUZZLAB,0,"Warm the take");
    timeLab(INS_FUZZLAB,15,"Starve");
    timeLab(INS_FUZZLAB,16,"Twin");
    timeLab(INS_FUZZLAB,17,"Amp");
    timeLab(INS_FUZZLAB,18,"Oxide");
    timeLab(INS_FUZZLAB,19,"Air");
    timeLab(INS_FUZZLAB,20,"Growl");
    timeLab(INS_FUZZLAB,21,"Circuit");
    timeLab(INS_FUZZLAB,-1,"Three bands, three bends, Return, 32 routes");
}
