// c++ -std=c++17 -Isrc/stellate88 tests/string-body.cpp -o /tmp/string-body && /tmp/string-body
#include "StringBody.h"
#include <cassert>
#include <array>
#include <cmath>
#include <limits>
extern "C" double s88m_sin(double x){return std::sin(x);}
extern "C" double s88m_cos(double x){return std::cos(x);}
extern "C" double s88m_exp(double x){return std::exp(x);}

using s88::strings::Body;
static auto response(int family,int block,float drive,float listen){
    Body body;
    body.prepare(family,48000);
    std::array<float,34000> output{};
    for(int i=0;i<34000;i+=block){
        body.start=i;
        const int n=std::min(block,34000-i);
        for(int j=i;j<i+n;j++){
            auto& f=body.frame(j);
            output[j]=f.centre+listen*f.rock;
            if(!j){f.sum=1; f.torque=drive; f.weight=1;}
        }
        body.finish(n);
    }
    for(int i=0;i<Body::span;i++)assert(output[i]==0);
    assert(output[Body::span]!=0 && body.tail==0 && output.back()==0);
    return output;
}
static auto unisonResponse(int family,int block,int copies,float pos){
    Body body;
    body.prepare(family,48000);
    std::array<float,34000> output{};
    for(int i=0;i<34000;i+=block){
        body.start=i;
        const int n=std::min(block,34000-i);
        for(int j=i;j<i+n;j++){
            auto& f=body.frame(j);
            output[j]=f.centre+pos*f.rock;
            if(!j){
                const float share=1.f/float(copies);
                for(int u=0;u<copies;++u)body.couple(j,share,pos,share);
            }
        }
        body.finish(n);
    }
    return output;
}
static auto transfer(int bodyFamily,int block,float srcNotch,float srcWeight,float dstNotch,float dstWeight){
    Body body;
    body.prepare(bodyFamily,48000);
    std::array<float,34000> output{};
    for(int i=0;i<34000;i+=block){
        const int total=std::min(block,34000-i);
        // Mirror Engine::renderTrackVoices chunking at Body::span (16).
        for(int off=0;off<total;off+=Body::span){
            const int begin=i+off;
            const int n=std::min(Body::span,total-off);
            body.start=begin;
            for(int j=begin;j<begin+n;j++){
                auto& f=body.frame(j);
                output[j]=dstWeight*(f.centre+dstNotch*f.rock);
                if(!j){
                    // Both voices present simultaneously on the plate; only src injects an impulse.
                    body.couple(j,srcWeight,srcNotch,srcWeight);
                    body.couple(j,0.f,dstNotch,dstWeight);
                }
            }
            body.finish(n);
        }
    }
    for(float x:output)assert(std::isfinite(x));
    assert(body.tail==0 && output.back()==0);
    return output;
}
int main(){
    for(int family=1;family<=6;family++){
        const auto other=response(family,1,-1,.5);
        assert(other==response(family,7,.5,-1));
        assert(other==response(family,16,-1,.5));
        assert(other!=response(family,16,-1,-1));

        // Unison copy scaling: N copies sharing 1/N force and weight match 1 copy identically.
        const auto single=unisonResponse(family,16,1,.4f);
        for(int copies:{2,4,8}){
            const auto uni=unisonResponse(family,16,copies,.4f);
            float maxDiff=0;
            for(size_t i=0;i<uni.size();++i)maxDiff=std::max(maxDiff,std::fabs(uni[i]-single[i]));
            assert(maxDiff<1e-6f);
        }
    }

    // Out-of-bounds notch safety.
    assert(Body::notch(0,60)==0.f);
    assert(Body::notch(7,60)==0.f);

    // Mixed-family reciprocity, passivity, block-size invariance, and non-finite rejection.
    struct Pair{int bf,fa,ka;float wa;int fb,kb;float wb;};
    const Pair pairs[]={
        {1,1,60,1.f,6,48,1.f},     // Violin + Piano
        {3,3,50,1.f,5,55,1.f},     // Cello + Guitar
        {3,3,57,1.f,3,62,.35f},    // Cello + partial-weight Material
        {5,5,52,1.f,6,64,.6f},     // Guitar + partial-weight Material piano
    };
    for(const auto& p:pairs){
        const float na=Body::notch(p.fa,p.ka), nb=Body::notch(p.fb,p.kb);
        const auto ab1=transfer(p.bf,1,na,p.wa,nb,p.wb);
        const auto ba1=transfer(p.bf,1,nb,p.wb,na,p.wa);
        const auto ab16=transfer(p.bf,16,na,p.wa,nb,p.wb);
        const auto ab128=transfer(p.bf,128,na,p.wa,nb,p.wb);
        assert(ab1==ab16 && ab1==ab128);
        double peak=0, energy=0;
        for(size_t i=0;i<ab1.size();++i){
            assert(std::fabs(ab1[i]-ba1[i])<1e-6f);
            peak=std::max(peak,double(std::fabs(ab1[i])));
            energy+=double(ab1[i])*ab1[i];
        }
        assert(peak>0 && peak<1.0 && std::isfinite(energy));
    }

    // Reject NaN/Inf/zero-weight drives without corrupting body state.
    {
        Body body;
        body.prepare(3,48000);
        body.start=0;
        const float nan=std::numeric_limits<float>::quiet_NaN();
        const float inf=std::numeric_limits<float>::infinity();
        body.couple(0,nan,.2f,1.f);
        body.couple(0,1.f,.2f,0.f);
        body.couple(0,inf,.2f,1.f);
        body.couple(0,1.f,.2f,nan);
        body.finish(16);
        assert(body.tail==0);
    }

    // Passivity under sustained mixed-family feedback at worst-case resonant drive.
    {
        Body body;
        body.prepare(3,48000);
        float maxOut=0;
        for(int i=0;i<60000;i+=16){
            body.start=i;
            for(int j=i;j<i+16;++j){
                auto& f=body.frame(j);
                const float ret=f.centre+0.5f*f.rock;
                maxOut=std::max(maxOut,std::fabs(ret));
                assert(std::isfinite(ret) && std::fabs(ret)<1.5f);
                if(j<24000){
                    const float drive=0.8f*ret+(j==0?1.f:0.f);
                    body.couple(j,drive,0.5f,1.f);
                    body.couple(j,0.5f*drive,-0.5f,0.5f);
                }
            }
            body.finish(16);
        }
        assert(maxOut>0 && maxOut<1.0f && body.tail==0);
    }
    return 0;
}
