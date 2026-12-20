// c++ -std=c++17 -Isrc/stellate88 tests/string-body.cpp -o /tmp/string-body && /tmp/string-body
#include "StringBody.h"
#include <cassert>
#include <array>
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
int main(){
    for(int family=1;family<=6;family++){
        const auto other=response(family,1,-1,.5);
        assert(other==response(family,7,.5,-1));
        assert(other==response(family,16,-1,.5));
        assert(other!=response(family,16,-1,-1));
    }
}
