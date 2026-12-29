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

int main() {
    InsertRow row;
    row.size(4);
    row.order={2,1,3,0};
    row.joins={{2,3,JoinKind::Lows},{2,1,JoinKind::Highs},
               {1,0,JoinKind::All},{3,0,JoinKind::All}};
    for (auto& j:row.joins) {
        j.levels={100,75,100}; // unity on both sides of the initial downbeat
        j.splitDepth=30;
    }
    const int lag[]={11,16,23,127};
    for (int k:row.order) row[k].cell=k;
    auto delay=[&](const InsertSlot& slot) { return lag[slot.cell]; };
    constexpr int block=64;
    row.memory=std::make_shared<GridMemory>(row,block,1024);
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
    rendering=false;
    std::printf("%d samples, %d allocations in 1024 blocks\n",latency,allocations);
    assert(allocations==0);
}
