// Render each choice through the actual insert host, including the last short block.
#include "../src/stellate88/FxLib.h"
#include "../src/stellate88/LabImpulses.h"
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
    for(int sr:{44100,48000,96000,192000}) {
        auto host=fxl::makeLab(INS_MODLAB);
        host->prepare(sr);
        const double tau=2*std::acos(-1.);
        Params p=start(INS_MODLAB);
        auto take=[&](int id,int block,int frames,double hz,bool stereo=false,double amp=.1) {
            p[9]=std::round(id*100./12);
            host->reset();
            std::vector<float> out;
            for(int k=0;k<frames;k+=block) {
                int n=std::min(frames-k,block);
                for(int j=0;j<n;j++) {
                    l[j]=!hz?0:float(amp*std::cos(tau*hz*(k+j)/sr));
                    r[j]=stereo?.4f*l[j]:l[j];
                }
                host->process(p.data(),l,r,a,b,n,{});
                for(int j=0;j<n;j++) {
                    assert(std::isfinite(a[j]) && std::isfinite(b[j]));
                    if(id==6) assert(std::abs(a[j]*a[j]+b[j]*b[j]-l[j]*l[j]-r[j]*r[j])<1e-7);
                    if(id==1 && p[16]==100) {
                        auto mid=host->lateDry(0)[j]+host->lateDry(1)[j];
                        assert(std::abs(a[j]+b[j]-mid)<1e-6);
                    }
                    out.push_back(a[j]);
                }
            }
            return out;
        };
        // The motion meter stays parked after a quiet second.
        take(1,63,sr/8,330,true);
        float empty[128]{},meter[16]{};
        for(int i=0;i<2*sr;i+=128) host->process(p.data(),empty,empty,a,b,128,{});
        host->meters(meter);
        assert(meter[4]==0);
        host->process(p.data(),empty,empty,a,b,128,{});
        host->meters(meter);
        assert(meter[4]==0);
        take(1,63,sr,330,true);
        p[10]=50;
        take(1,63,sr,77,true);
        p[10]=p[16]=0;
        for(int id=1;id<=12;id++) {
            auto quiet=take(id,128,4096,0);
            for(float v:quiet) assert(!v);
            auto reference=take(id,1,sr/5,997,true);
            for(int block:{16,63,128,256})
                assert(reference==take(id,block,sr/5,997,true));
        }
        take(6,128,sr,997);
        // Parts Sync takes phase from song time even inside odd blocks.
        p[9]=42; p[209]=62.5; p[1]=100; p[11]=0;
        host->reset();
        FxCtx time;
        time.bpm=120; time.inc16=8./sr; time.running=true;
        for(int pos=0;pos<sr/2;pos+=63) {
            time.pos16=1+time.inc16*pos;
            for(int j=0;j<63;++j) l[j]=r[j]=.2;
            host->process(p.data(),l,r,a,b,63,time);
            for(int j=0;j<63;++j) {
                double phase=tau*(time.pos16+j*time.inc16)/4;
                assert(std::abs(a[j]-.1*(1-std::sin(phase)))<1e-6);
            }
        }
        // A 40 ms copy survives an edit halfway to the read head.
        p=start(INS_MODLAB);
        p[16]=0; p[1]=0; p[11]=80;
        for(int edit:{0,1,2}) {
            host->reset();
            p[19]=edit?42:0; p[28]=p[111]=0;
            double echo=0;
            for(int pos=0;pos<sr/16;pos+=64) {
                if(pos>=sr/50) {
                    if(edit==1) p[111]=100.f/40319;
                    else p[19]=edit?0:42;
                }
                for(int j=0;j<64;++j) l[j]=r[j]=pos+j==0?.2:0;
                host->process(p.data(),l,r,a,b,64,{});
                for(int j=0;j<64;++j) echo+=a[j];
            }
            assert(std::abs(echo-.2)<1e-5);
        }
        // With the delay parked, a mono note sits in the middle.
        p[11]=40; p[28]=100;
        take(2,128,sr/4,500);
        for(int j=0;j<1+(sr/4-1)%128;++j) assert(std::abs(a[j]-b[j])<1e-6);
        p=start(INS_MODLAB);
        p[16]=0;
        // Hold the read position still. The bucket line rolls off the top.
        p[1]=0;
        auto power=[](const std::vector<float>& data) {
            double s=0;
            for(size_t j=data.size()/2;j<data.size();++j) s+=data[j]*data[j];
            return s;
        };
        double clean=power(take(1,128,sr/4,9000));
        p[17]=100;
        double dark=power(take(1,128,sr/4,9000));
        assert(clean>0 && dark>0 && dark<.2*clean);
        // At a shorter delay the clock leaves more treble.
        p[11]=5;
        assert(power(take(1,128,sr/4,9000))>dark*3);
        // Leakage is a copy of the input at the original frequency.
        p[12]=0;
        auto balanced=take(8,128,sr/4,997);
        p[12]=100;
        auto leak=take(8,128,sr/4,997);
        for(size_t j=0;j<leak.size();++j)
            assert(std::abs(leak[j]-balanced[j]-.008*std::cos(tau*997*j/sr))<1e-7);
        p=start(INS_MODLAB);
        p[16]=0;
        // Compare both bearings through acceleration and braking. The horn
        // gets up to speed first and the drum coasts longer.
        p[11]=p[12]=25;
        p[3]=0;
        auto first=take(7,128,sr/4,997);
        p[3]=100;
        auto full=take(7,128,sr/4,997);
        double stereo=0;
        for(int j=0;j<sr/4;++j) assert(std::abs(first[j]-full[j])<1e-6);
        for(int j=0;j<1+(sr/4-1)%128;++j) stereo+=std::abs(a[j]-b[j]);
        assert(stereo>.01);
        auto bearing=[&](int wheel) {
            float m[16]{};
            host->meters(m);
            int packed=int(m[5]);
            return wheel?(4096-packed%4096)%4096:packed/4096;
        };
        assert(bearing(0)>2*bearing(1) && bearing(1)>0);
        auto travel=[&](int frames) {
            int before[2]={bearing(0),bearing(1)};
            for(int j=0;j<frames;j+=128)
                host->process(p.data(),l,r,a,b,std::min(128,frames-j),{});
            return std::array<int,2>{(bearing(0)-before[0]+4096)%4096,
                                     (bearing(1)-before[1]+4096)%4096};
        };
        travel(4*sr);
        auto fast=travel(sr/8);
        assert(fast[0]>fast[1] && fast[1]>300);
        // Adding, moving and removing a neighbour must not stop either wheel.
        for(int op:{1,2,3}) {
            p[19]=op==3?0:42;
            p[111]=op==2?100.f/40319:0;
            auto running=travel(sr/8);
            for(int j=0;j<2;++j) assert(running[j]>300 && running[j]<380);
        }
        p[11]=p[12]=0;
        auto coast=travel(sr/8);
        assert(coast[0]>250 && coast[1]>250);
        travel(2*sr);
        auto slow=travel(sr/8);
        assert(slow[0]<10 && slow[1]>60);
        p=start(INS_MODLAB);
        p[16]=0;
        for(int shift:{-100,100}) {
            p[11]=float(50+shift/10);
            auto out=take(9,63,sr*2,997);
            auto level=[&](int f) {
                double re=0,im=0;
                for(int i=sr;i<2*sr;i++) {
                    re+=out[i]*std::cos(tau*f*i/sr);
                    im+=out[i]*std::sin(tau*f*i/sr);
                }
                return std::hypot(re,im)*2/sr;
            };
            double wanted=level(997+shift);
            double image=20*std::log10(level(997-shift)/wanted);
            std::printf("%d Hz, shift %+d Hz, wanted %.5f, image %.2f dBc\n",sr,shift,wanted,image);
            assert(wanted>.099 && image < -85);
        }
        p[11]=50; p[12]=70;
        auto shifted=take(9,63,sr*2,997);
        double re=0,im=0;
        for(int i=sr;i<2*sr;++i) {
            re+=shifted[i]*std::cos(tau*977*i/sr);
            im+=shifted[i]*std::sin(tau*977*i/sr);
        }
        assert(2*std::hypot(re,im)/sr>.099);
        p[12]=50; p[11]=20; p[17]=100; p[0]=100; p[3]=0;
        auto flange=take(3,63,sr,461);
        assert(std::abs(flange[sr/2])<1e-6);
        // Avoid sampling a second, accidental null of the test cosine.
        for(int sign:{-1,1}) {
            double peak=0;
            for(int i=sr/1000;i<sr/400;i++)
                peak=std::max(peak,std::abs(double(flange[sr/2+sign*i])));
            assert(peak>.01);
        }
        p[17]=0;
        p[1]=0; p[11]=50; p[14]=100;
        for(int j=0;j<4;j++) {
            double g=std::tan(.5*tau*640/sr);
            double f=sr*2/tau*std::atan(g*std::tan((2*j+1)*tau/32));
            for(int amount:{0,50,100}) {
                p[13]=amount;
                // Allow the slowest pole at -95% to settle.
                auto wave=take(4,128,2*sr,f,false,2.);
                for(int i=sr;i<2*sr;++i) assert(std::abs(wave[i])<1e-5);
            }
        }
        for(int amount:{0,100}) {
            p[13]=amount;
            auto top=take(4,63,sr,19800);
            double gain=10*std::log10(power(top)/(.0025*sr));
            std::printf("Phase %d Hz, return %d, 19.8 kHz %.3f dB\n",sr,amount,gain);
            assert(gain<.01);
        }
        p[13]=100; p[1]=100;
        auto loud=take(4,128,sr,640);
        for(float v:loud) assert(std::abs(v)<2);
        float zero[256]{};
        for(int i=0;i<sr*10;i+=256) host->process(p.data(),zero,zero,a,b,256,{});
        for(int i=0;i<256;++i) assert(std::abs(a[i])+std::abs(b[i])<1e-5);
        std::printf("ok   %d Hz, block invariance, mono, power, zero, notches, decay\n",sr);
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
            for(int i=0;i<=lab::VERBLAB_IR_SAMPLE;i++) {
                p[53]=float(i*4);
                if(i==lab::VERBLAB_IR_SAMPLE) {
                    slot.irData=std::make_shared<std::vector<float>>(std::initializer_list<float>{1,0,.4f});
                    slot.irRate=48000;
                } else {
                    auto ir=lab::verblabMakeIr(i,48000);
                    assert(ir.size()==2 && !ir[0].empty() && ir[0].size()==ir[1].size());
                    double eL=0, eR=0, diff=0;
                    for(size_t k=0;k<ir[0].size();k++) {
                        assert(std::isfinite(ir[0][k]) && std::isfinite(ir[1][k]));
                        eL+=double(ir[0][k])*ir[0][k];
                        eR+=double(ir[1][k])*ir[1][k];
                        diff+=std::fabs(double(ir[0][k])-double(ir[1][k]));
                    }
                    assert(std::fabs(eL-1.0)<1e-2 && std::fabs(eR-1.0)<1e-2 && diff>0.0);
                    if(i==22) { // Reverse bloom rises toward the end
                        const size_t half=ir[0].size()/2;
                        double first=0, second=0;
                        for(size_t k=0;k<half;k++) first+=double(ir[0][k])*ir[0][k];
                        for(size_t k=half;k<ir[0].size();k++) second+=double(ir[0][k])*ir[0][k];
                        assert(second>first);
                    }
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
