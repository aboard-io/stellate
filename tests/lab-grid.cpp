// Link against s88_musl_math. Count heap traffic in the routing layer only.
#include "../src/stellate88/LabGrid.h"
#include <cassert>
#include <cstdio>
#include <cstdlib>
#include <new>
using namespace s88;

static bool rendering;
static int allocations;
void* operator new(std::size_t n) {
    if (rendering) ++allocations;
    if (void* p=std::malloc(n)) return p;
    throw std::bad_alloc();
}
void operator delete(void* p) noexcept { std::free(p); }

// A coherent window after settling, with the split at 1500 Hz.
static double response(int hz,JoinKind kind,bool sum=false,bool direct=false) {
    GridMemory::Edge lo(0),hi(0);
    GridMemory::Pair x(128),y(128);
    Clock clk;
    clk.sr=48000;
    LabJoin left{0,1,kind}, right{0,2,JoinKind::Highs};
    left.split=right.split=float(100*std::log10(75.)/3);
    double power=0;
    for (int b=0;b<64;++b) {
        for (int i=0;i<128;++i)
            x.l[i]=y.l[i]=float(std::sin(6.283185307179586*hz*(b*128+i)/48000));
        lo.process(left,x,128,clk,0);
        hi.process(right,y,128,clk,0);
        if (b>=32) for (int i=0;i<128;++i) {
            double v=x.l[i]+(sum ? y.l[i] : 0);
            double dry=std::sin(6.283185307179586*hz*(b*128+i)/48000);
            if (direct) v=(v+dry)*.5;
            power+=v*v;
        }
    }
    return 10*std::log10(power/2048);
}
int main() {
    for (int hz:{375,750,1500,3000,6000}) {
        assert(std::abs(response(hz,JoinKind::Lows,true))<.001);
        assert(std::abs(response(hz,JoinKind::All))<.001);
    }
    double worst=0;
    for (int hz=375;hz<=12000;hz+=375) {
        double db=response(hz,JoinKind::Lows,true,true);
        worst=std::min(db,worst);
        assert(std::abs(db)<1);
        // With just one band the response must never dip below Direct alone.
        for (auto kind:{JoinKind::Lows,JoinKind::Highs})
            assert(response(hz,kind,false,true)>=-6.021);
    }
    std::printf("Direct and split: worst %.6f dB\n",worst);
    auto low=response(3000,JoinKind::Lows);
    auto high=response(750,JoinKind::Highs);
    std::printf("one octave: %.2f / %.2f dB\n",low,high);
    assert(low< -6.9 && low> -7.2 && high< -6.9 && high> -7.2);
    InsertRow row;
    row.size(4);
    row.order={2,1,3,0};
    row.joins={{2,3,JoinKind::Loud},{2,1,JoinKind::Quiet},
               {1,0,JoinKind::All},{3,0,JoinKind::All}};
    for (auto& j:row.joins) {
        j.levels={100,75,100}; // unity on both sides of the initial downbeat
        j.splitDepth=30;
    }
    const int lag[]={11,16,23,127};
    for (int k:row.order) row[k].cell=k;
    auto delay=[&](const InsertSlot& slot) { return lag[slot.cell]; };
    constexpr int block=64;
    row.memory=std::make_shared<GridMemory>(row,block,GridMemory::Plan(row,delay));
    assert(row.memory->edges[0]->line.size()==0);
    assert(row.memory->edges[2]->line.size()==256);
    for (auto& e:row.memory->reference) assert(!e->line.size());
    PdcLine lines[]={PdcLine(2),PdcLine(2),PdcLine(2),PdcLine(2)};
    Clock clock;
    clock.inc16=1./6000;
    float l[block]{},r[block]{};
    l[0]=1;
    r[0]=-1;
    rendering=true;
    const int latency=row.latency(delay);
    assert(latency==161);
    for (int b=0;b<1024;++b) {
        int late=0;
        GridBlock graph(row,l,r,block,clock,0,delay);
        for (int k:row.order) {
            assert(graph.next(late)==k);
            if (k==0) assert(late==150);
            lines[k].hold(l,r,block,lag[k]);
        }
        assert(graph.next(late)==row.size());
        for (int i=0;i<block;++i) {
            float expected=b*block+i==latency ? 1.f : 0.f;
            assert(std::abs(l[i]-expected)<1e-6);
            assert(std::abs(r[i]+expected)<1e-6);
            l[i]=r[i]=0;
        }
        clock.pos16+=block*clock.inc16;
    }
    // No DSP work in a cold, muted branch, even with a live source.
    rendering=false;
    InsertRow muted;
    muted.size(2);
    muted.order={0,1};
    muted[1].type=INS_FUZZLAB;
    muted[1].cell=1;
    muted.joins={{0,1,JoinKind::All}};
    muted.joins[0].level=0;
    muted.memory=std::make_shared<GridMemory>(muted,block,GridMemory::Plan(muted,delay));
    l[0]=1;
    GridBlock graph(muted,l,r,block,clock,0,delay);
    int late=0;
    assert(graph.next(late)==0);
    assert(graph.next(late)==1 && !graph.run(1));
    assert(graph.next(late)==2 && l[0]==0);
    std::printf("%d samples, %d allocations in 1024 blocks\n",latency,allocations);
    assert(allocations==0);
}
