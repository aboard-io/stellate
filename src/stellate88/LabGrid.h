#pragma once
#include "Insert.h"

namespace s88 {

// The message thread sizes these arrays. Only the renderer touches their contents.
// Each destination accumulates its inputs in topological order, then borrows
// the normal strip buffers for the duration of its processor.
struct GridMemory {
    struct Pair {
        std::vector<float> l,r;
        explicit Pair(int n):l(n),r(n) {}
        void copy(const float* a,const float* b,int n) {
            std::copy_n(a,n,l.data());
            std::copy_n(b,n,r.data());
        }
        void add(float* a,float* b,int n) const {
            for (int i=0;i<n;++i) { a[i]+=l[i]; b[i]+=r[i]; }
        }
    };
    struct Edge {
        PdcLine line;
        float low[2]{}, env=0, gate=0, gain=-1, cut=-1;
        bool fresh=true, muted=false;
        explicit Edge(int cap):line(2,cap) {}
        void align(Pair& x,int n,int lag) {
            if (fresh) line.hold(x.l.data(),x.r.data(),n,lag);
            else line.run(x.l.data(),x.r.data(),n,lag);
            fresh=false;
        }
        bool silent(const LabJoin& j) {
            muted=j.level==0 && j.levels.empty() && j.levelDepth==0 && gain<=0;
            if (muted) gain=0;
            return muted;
        }
        void process(const LabJoin& j,Pair& x,int n,const Clock& clk,int late) {
            const bool band=j.kind==JoinKind::Lows || j.kind==JoinKind::Highs;
            const bool dynamics=j.kind==JoinKind::Loud || j.kind==JoinKind::Quiet;
            const float decay=float(s88m::exp(-20/clk.sr)), slew=float(250/clk.sr);
            float target=0, corner=0;
            for (int i=0;i<n;++i) {
                if (!(i%16)) {
                    double pos=clk.pos16+(i-late)*clk.inc16;
                    double wave=(j.levelDepth!=0 || j.splitDepth!=0)
                        ? s88m::sin(6.283185307*j.rate*pos*15/clk.bpm) : 0;
                    auto value=[&](const std::vector<float>& lane,float v,float depth) {
                        if (!lane.empty()) {
                            int len=int(lane.size());
                            v=lane[(int(std::floor(pos))%len+len)%len];
                        }
                        return clampf(v+float(wave*depth),0,100);
                    };
                    target=value(j.levels,j.level,j.levelDepth)*.01f;
                    float split=value(j.splits,j.split,j.splitDepth);
                    if (band) corner=float(1-s88m::exp(-125.663706*s88m::pow(1000.,split*.01)/clk.sr));
                    if (dynamics) corner=float(s88m::pow(10.,(split-100)*.03));
                    if (gain<0) gain=target;
                    if (cut<0) cut=corner;
                }
                gain+=clampf(target-gain,-slew,slew);
                cut+=(corner-cut)*slew;
                if (dynamics) {
                    env=std::max({std::abs(x.l[i]),std::abs(x.r[i]),env*decay});
                    float u=clampf((env/cut-.7f)/.7f,0,1);
                    gate+=clampf(u*u*(3-2*u)-gate,-slew,slew);
                }
                auto one=[&](float& v,int c) {
                    if (band) {
                        low[c]+=(v-low[c])*cut;
                        v=j.kind==JoinKind::Lows ? low[c] : v-low[c];
                    }
                    if (dynamics) v=j.kind==JoinKind::Loud ? v*gate : v-v*gate;
                    v*=gain;
                };
                one(x.l[i],0); one(x.r[i],1);
            }
        }
    };
    Pair source, scratch, dry;
    std::vector<Pair> outputs, signals;
    std::vector<Edge> edges, ends, reference, roots;
    std::vector<float> key;
    const int block, cap;
    const uint64_t shape;
    GridMemory(const InsertRow& row,int n,int room):
        source(n),scratch(n),dry(n),key(n),block(n),cap(room),shape(row.shape) {
        for (int i=0;i<row.size();++i) {
            outputs.emplace_back(n);
            ends.emplace_back(room);
            reference.emplace_back(room);
            roots.emplace_back(room);
        }
        for (size_t i=0;i<row.joins.size();++i) { edges.emplace_back(room); signals.emplace_back(n); }
    }
    void reset() {
        for (auto* bank:{&edges,&ends,&reference,&roots}) for (auto& e:*bank) {
            e.line.reset();
            e.low[0]=e.low[1]=e.env=e.gate=0;
            e.cut=e.gain=-1;
            e.fresh=true;
        }
    }
};

class GridBlock {
    const InsertRow& row;
    GridMemory* m;
    int n, index=0, prev=-1, base, longest=0;
    int before[15]{}, after[15]{};
    bool sink[15]{}, difference[15]{};
    float *l,*r;
    const Clock& clk;
    void complete() {
        if (prev<0) return;
        auto& out=m->outputs[prev];
        out.copy(l,r,n);
        if (difference[prev]) {
            m->reference[prev].align(m->dry,n,after[prev]-before[prev]);
            for (int i=0;i<n;++i) {
                // The dry reference is needed by every difference edge.
                m->dry.l[i]-=l[i]; m->dry.r[i]-=r[i];
            }
        }
        for (size_t i=0;i<row.joins.size();++i) {
            auto& j=row.joins[i];
            if (j.from!=prev) continue;
            auto& e=m->edges[i];
            if (e.silent(j)) continue;
            auto& v=signals(i);
            auto& x=j.kind==JoinKind::Removed ? m->dry : out;
            v.copy(x.l.data(),x.r.data(),n);
            e.process(j,v,n,clk,base+after[prev]);
            e.align(v,n,before[j.to]-after[prev]);
        }
    }
    GridMemory::Pair& signals(size_t i) { return m->signals[i]; }
    void finish() {
        if (m) {
            std::fill_n(l,n,0.f); std::fill_n(r,n,0.f);
            for (int k:row.order) if (sink[k]) {
                auto& out=m->outputs[k];
                m->ends[k].align(out,n,longest-after[k]);
                out.add(l,r,n);
            }
        }
        if (auto* f=row.transition.get(); f && n) {
            if (f->shape && f->shape!=row.shape) {
                f->left=PDC_FADE;
                f->delta[0]=f->last[0]-l[0]; f->delta[1]=f->last[1]-r[0];
            }
            for (int i=0;i<n && f->left;++i,--f->left) {
                float g=float(f->left)/PDC_FADE;
                l[i]+=g*f->delta[0]; r[i]+=g*f->delta[1];
            }
            f->last[0]=l[n-1]; f->last[1]=r[n-1]; f->shape=row.shape;
        }
    }
public:
    const float* key=nullptr;
    template<class Delay>
    GridBlock(const InsertRow& row,float* l,float* r,int n,const Clock& clk,int base,Delay delay)
        :row(row),m(row.memory.get()),n(n),base(base),l(l),r(r),clk(clk) {
        if (!m) return;
        m->source.copy(l,r,n);
        for (int k:row.order) {
            sink[k]=true;
            for (auto& j:row.joins) if (j.to==k) {
                before[k]=std::max(before[k],after[j.from]);
                if (j.kind!=JoinKind::Listens) sink[j.from]=false;
                if (j.kind==JoinKind::Removed) difference[j.from]=true;
            }
            after[k]=before[k]+delay(row[k]);
            longest=std::max(longest,after[k]);
        }
    }
    int next(int& late) {
        if (!m) {
            if (index==row.size()) finish();
            return index++;
        }
        complete();
        if (index==int(row.order.size())) { finish(); return row.size(); }
        int k=prev=row.order[index++];
        late=base+before[k];
        key=nullptr;
        bool input=false;
        std::fill_n(l,n,0.f); std::fill_n(r,n,0.f);
        for (size_t i=0;i<row.joins.size();++i) {
            const auto& j=row.joins[i];
            if (j.to!=k) continue;
            if (m->edges[i].muted) {
                if (j.kind!=JoinKind::Listens) input=true;
                else if (!key) {
                    std::fill_n(m->key.data(),n,0.f);
                    key=m->key.data();
                }
                continue;
            }
            auto& v=signals(i);
            if (j.kind==JoinKind::Listens) {
                if (!key) std::fill_n(m->key.data(),n,0.f);
                key=m->key.data();
                for (int q=0;q<n;++q) m->key[q]+=.5f*(v.l[q]+v.r[q]);
            } else { v.add(l,r,n); input=true; }
        }
        if (!input) {
            auto& x=m->scratch;
            x.copy(m->source.l.data(),m->source.r.data(),n);
            m->roots[k].align(x,n,before[k]);
            x.add(l,r,n);
        }
        if (difference[k]) m->dry.copy(l,r,n);
        return k;
    }
};
}
