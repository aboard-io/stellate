// One sample clock, also when the host cuts the song into odd blocks.
#include "Insert.h"
#include "LabBlocks.h"
#include "LabBeat.h"
#include <cassert>
#include <cstdio>
using namespace s88;

static std::vector<float> capture(int sr,int size,int bar,int swing) {
    lab::Beat b;
    b.prepare(sr);
    double v[224];
    float p[224];
    for(int i=0;i<224;i++) v[i]=p[i]=insertUnset(INS_BEATLAB,i);
    int order[]={0,1,2,3,4,5,6,7};
    SongGrid grid;
    grid.bar=bar; grid.swing=swing;
    FxCtx c;
    c.running=true; c.grid=&grid;
    const int change=sr+137;
    double place=0;
    int last=-1,played=0;
    std::vector<float> answer;
    float a[256]{};
    for(int i=0;i<sr*7;) {
        c.bpm=i<change?113:161;
        c.inc16=c.bpm/15/sr; c.pos16=place;
        int n=std::min(size,(i<change?change:sr*7)-i);
        b.begin(c,n,a,a);
        b.set(v,p,order);
        for(int k=0;k<n;k++) {
            lab::Stereo x{.25*std::sin(.014*(i+k)),0};
            b.push(k,x);
            if(b.step!=last) {
                assert(grid.swayed(b.step)<=place+1e-7);
                assert(grid.swayed(b.step)>=place-c.inc16-1e-7);
                assert(b.play==((b.step+1)%(2*bar)==0));
                last=int(b.step);
            }
            b.part(0,x);
            if(b.play) ++played;
            assert(std::isfinite(x.l));
            if(!answer.empty()) assert(std::abs(answer.back()-x.l)<.03);
            answer.push_back(float(x.l));
            place+=c.inc16;
        }
        i+=n;
    }
    assert(played>sr*.068);
    c.running=false;
    b.begin(c,64,a,a);
    assert(!b.w && !b.tail && !b.play);
    return answer;
}
static void drum() {
    lab::Beat b;
    b.prepare(48000);
    b.reset();
    double v[224]; float p[224];
    for(int i=0;i<224;i++) v[i]=p[i]=insertUnset(INS_BEATLAB,i);
    int order[]={0,1,2,3,4,5,6,7};
    SongGrid grid;
    FxCtx c; c.grid=&grid; c.running=true; c.bpm=120; c.inc16=1./6000;
    float silent[1]{};
    b.begin(c,1,silent,silent);
    b.set(v,p,order);
    for(int i=0;i<=31*6000;i++) {
        lab::Stereo x{i==30*6000?.75:0.,0};
        b.push(i,x);
        b.part(0,x);
        if(i==31*6000) assert(x.l>.74);
    }
}
// On one side of a closed gate the throw sees the hit. On the other
// it gets nothing. The return stays audible over the closed gate.
static double throwPeak(bool before) {
    lab::Beat b;
    b.prepare(48000);
    double v[224]; float p[224];
    for(int i=0;i<224;i++) v[i]=p[i]=insertUnset(INS_BEATLAB,i);
    v[4]=25; v[9]=92; v[11]=0; v[16]=25; v[19]=0;
    int order[]={0,1,2,3,4,5,6,7};
    if(!before) std::swap(order[0],order[1]);
    SongGrid grid;
    FxCtx c; c.grid=&grid; c.running=true; c.bpm=120; c.inc16=1./6000;
    float block[128]{};
    double peak=0;
    for(int i=0;i<20000;i+=128) {
        c.pos16=i*c.inc16;
        b.begin(c,128,block,block);
        b.set(v,p,order);
        for(int j=0;j<128;j++) {
            lab::Stereo x{i+j==16000?.75:0.,0};
            b.push(j,x);
            b.part(order[0],x); b.part(order[1],x);
            b.finish(x);
            if(i+j>16000) peak=std::max(peak,std::abs(x.l));
        }
    }
    return peak;
}

static void pad() {
    lab::Beat b;
    b.prepare(48000);
    StruckNotes hits;
    hits.add(31,60); hits.add(36,37);
    hits.up[0]={40,60,2}; hits.up[1]={43,37,2}; hits.ups=2;
    FxCtx c;
    c.struck=&hits; c.struckFrom=20; c.running=true;
    float block[37]{};
    b.begin(c,37,block,block);
    double v[224]{}; float p[224]{};
    int order[]={0,1,2,3,4,5,6,7};
    v[4]=100;
    b.set(v,p,order);
    for(int i=0;i<37;i++) {
        b.push(i,{});
        assert(b.manual==(i>=11 && i<23));
    }
}
int main() {
    drum();
    pad();
    assert(throwPeak(true)>.7 && throwPeak(false)<.001);
    for(int sr:{44100,48000,96000}) for(int bar:{14,16,20}) {
        auto ref=capture(sr,128,bar,63);
        assert(ref==capture(sr,37,bar,63));
        assert(ref==capture(sr,1,bar,63));
    }
    rhythm::Rows rows;
    rows.arrange("2 4 1 3");
    rhythm::readRow(". . . .",0,rows.at[0]);
    assert(rows.has(0) && !rows.has(1));
    rhythm::readRow("100_ . 30/ 90?60",0,rows.at[0]);
    lab::Beat b;
    FxCtx c; c.seed=272; c.beatRows=&rows;
    double v[224]{}; float p[224]{}; p[217]=20;
    b.ctx=&c; b.v=v; b.p=p;
    b.step=1; b.lanes(); assert(b.values[0]==100);
    b.step=2; b.lanes(); assert(b.values[0]==30);
    assert(rows.source[3]==3);
    int played=0;
    for(int k=0;k<500;k++) {
        b.step=k;
        const bool yes=b.falls(3,k,43);
        b.step=0;
        assert(yes==b.falls(3,k,43));
        played+=yes;
    }
    assert(played>170 && played<260);
    std::puts("Beatlab: tempo change, swing, joins, stop, ties, order and seeded chance");
}
