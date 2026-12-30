#pragma once
#include "InsertPlace.h"
#include "Reckon.h"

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
        // Bilinear one-pole, with the residual as the high band.
        // The two outputs sum to the input even while the corner moves.
        double state[2]{};
        float env=0, gate=0, gain=-1, cut=-1;
        int warm=0, fade=0, drain=0;
        bool fresh=true, muted=false;
        explicit Edge(int cap):line(2,cap) {}
        void align(Pair& x,int n,int lag,const Pair* subtract=nullptr) {
            if (line.size()) {
                if (fresh) {
                    line.hold(x.l.data(),x.r.data(),n,lag);
                    warm=lag;
                } else line.run(x.l.data(),x.r.data(),n,lag);
                fresh=false;
            }
            // A newly added Removed path has no valid difference until
            // the reference arrives. Fade the difference, never dry alone.
            if (subtract) for (int i=0;i<n;++i) {
                x.l[i]-=subtract->l[i]; x.r[i]-=subtract->r[i];
            }
            if (fade) for (int i=0;i<n && fade;++i) {
                if (warm>0) { x.l[i]=x.r[i]=0; --warm; continue; }
                float u=1-float(fade--)/PDC_FADE;
                float g=u*u*(3-2*u);
                x.l[i]*=g; x.r[i]*=g;
            }
        }
        bool silent(const LabJoin& j,int n) {
            muted=j.level==0 && j.levels.empty() && j.levelDepth==0 && gain<=0;
            if (!muted) drain=line.size();
            else {
                gain=0;
                if (drain>0) { drain-=n; muted=false; }
            }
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
                    if (band) corner=float(s88m::tan(3.141592654*
                        std::min(.45,20*s88m::pow(1000.,split*.01)/clk.sr)));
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
                        double low=(state[c]+cut*v)/(1.+cut);
                        state[c]=2*low-state[c];
                        v=j.kind==JoinKind::Highs ? v-float(low) : float(low);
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
    // Reuse a surviving path by identity, even if its index changed.
    // Only the audio thread ever reads or changes its filter and delay state.
    using Path=std::shared_ptr<Edge>;
    std::vector<Path> edges, ends, reference, roots;
    std::vector<float> key;
    int tail[15]{};
    struct Plan {
        std::vector<int> end,ref,root,edge,id;
        template<class Delay>
        Plan(const InsertRow& row,Delay delay):
            end(row.size()),ref(row.size()),root(row.size()) {
            int after[15]{}, before[15]{}, longest=0;
            bool fed[15]{}, sent[15]{};
            for (int k:row.order) {
                for (auto& j:row.joins) if (j.to==k && j.from>=0) {
                    before[k]=std::max(before[k],after[j.from]);
                    if (j.kind!=JoinKind::Listens) fed[k]=sent[j.from]=true;
                }
                after[k]=before[k]+delay(row[k]);
                longest=std::max(longest,after[k]);
            }
            // A path can be early only relative to another arrival.
            for (int k:row.order) {
                if (!fed[k]) root[k]=before[k];
                if (!sent[k]) for (int other:row.order)
                    if (other!=k && !sent[other]) end[k]=std::max(end[k],after[other]);
            }
            for (auto& j:row.joins) {
                int lag=j.to<0 ? longest : 0;
                if (j.to>=0) for (auto& other:row.joins)
                    if (other.to==j.to && other.from>=0 && other.from!=j.from)
                        lag=std::max(lag,after[other.from]);
                edge.push_back(lag);
                id.push_back(((j.from+1)*16+j.to+1)*8+int(j.kind));
                if (j.kind==JoinKind::Removed) ref[j.from]=after[j.from]-before[j.from];
            }
            for (auto* bank:{&end,&root,&ref,&edge}) for (int& d:*bank) {
                int cap=0;
                if (d) { cap=2; while (cap<=d && cap<PDC_CAP) cap*=2; }
                d=cap;
            }
        }
        bool same(const Plan& x) const {
            return end==x.end && ref==x.ref && root==x.root && edge==x.edge && id==x.id;
        }
        Need need(int n) const {
            size_t bytes=sizeof(GridMemory)+2048+size_t(n)*28;
            bytes+=(end.size()+edge.size())*(sizeof(Pair)+128+n*8);
            size_t piece=n*4;
            for (auto* bank:{&end,&root,&ref,&edge}) for (int cap:*bank) {
                bytes+=sizeof(Edge)+192+8*cap;
                piece=std::max(piece,size_t(cap)*4);
            }
            return {bytes,std::max(piece,edge.size()*sizeof(Pair))};
        }
    };
    const Plan plan;
    const int block;
    const uint64_t shape;
    GridMemory(const InsertRow& row,int n,const Plan& p,const GridMemory* old=nullptr):
        source(n),scratch(n),dry(n),key(n),plan(p),block(n),shape(row.shape) {
        auto path=[&](int cap,const std::vector<Path>* bank,size_t k) {
            if (bank && k<bank->size() && (*bank)[k]->line.size()==cap) return (*bank)[k];
            return std::make_shared<Edge>(cap);
        };
        outputs.reserve(row.size());
        signals.reserve(row.joins.size());
        for (int i=0;i<row.size();++i) {
            outputs.emplace_back(n);
            ends.push_back(path(p.end[i],old?&old->ends:nullptr,i));
            reference.push_back(path(p.ref[i],old?&old->reference:nullptr,i));
            roots.push_back(path(p.root[i],old?&old->roots:nullptr,i));
        }
        for (size_t i=0;i<row.joins.size();++i) {
            auto k=old ? std::find(old->plan.id.begin(),old->plan.id.end(),p.id[i])-old->plan.id.begin() : 0;
            edges.push_back(path(p.edge[i],old?&old->edges:nullptr,k));
            signals.emplace_back(n);
        }
    }
    void reset() {
        std::fill_n(tail,15,0);
        for (auto* bank:{&edges,&ends,&reference,&roots}) for (auto& path:*bank) {
            auto& e=*path;
            e.line.reset();
            e.state[0]=e.state[1]=0;
            e.env=e.gate=0;
            e.cut=e.gain=-1;
            e.fade=e.warm=e.drain=0;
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
        if (difference[prev])
            m->reference[prev]->align(m->dry,n,after[prev]-before[prev],&out);
        for (size_t i=0;i<row.joins.size();++i) {
            auto& j=row.joins[i];
            if (j.from!=prev) continue;
            auto& e=*m->edges[i];
            if (e.silent(j,n)) continue;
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
                m->ends[k]->align(out,n,longest-after[k]);
                out.add(l,r,n);
            }
            for (size_t i=0;i<row.joins.size();++i)
                if (row.joins[i].to<0 && !m->edges[i]->muted) signals(i).add(l,r,n);
        }
        overlap(row.transition.get(),row.shape);
    }
    void overlap(GridFade* f,uint64_t shape) {
        // Overlap with the outgoing waveform. Match a short stereo
        // window to avoid a splice at the start of the overlap.
        if (f && n) {
            constexpr int mask=GridFade::size-1;
            if (f->shape && f->shape!=shape) {
                // If playback began less than 64 frames ago, the unused
                // part of the ring is silent. Ease into it from the last sample.
                f->period=PDC_FADE;
                double best=1e30;
                for (int d=32;d<=f->valid-32;++d) {
                    double err=0;
                    for (auto& x:f->past) for (int j=1;j<=32;j+=3) {
                        double v=x[(f->head-j)&mask]-x[(f->head-j-d)&mask];
                        err+=v*v;
                    }
                    if (err<best) { best=err; f->period=d; }
                }
                // The best integer period still leaves a small value and
                // slope error, especially with a modulated or diffuse tail.
                // Match both at the splice and ease the correction to zero.
                for (auto& x:f->past) {
                    int k=f->head-f->period;
                    float delta=x[(f->head-1)&mask]-x[(k-1)&mask];
                    float slope=delta-(x[(f->head-2)&mask]-x[(k-2)&mask]);
                    for (int j=0;j<24;++j) {
                        float u=float(j+1)/24, v=1-u;
                        x[(k+j)&mask]+=v*v*((1+2*u)*delta+float(j+1)*slope);
                    }
                }
                f->left=PDC_FADE;
            }
            for (int i=0;i<n;++i) {
                if (f->left) {
                    float u=float(f->left--)/PDC_FADE, g=u*u*(3-2*u);
                    int k=(f->head-f->period)&mask;
                    l[i]+=g*(f->past[0][k]-l[i]);
                    r[i]+=g*(f->past[1][k]-r[i]);
                }
                f->past[0][f->head]=l[i]; f->past[1][f->head]=r[i];
                f->head=(f->head+1)&mask;
            }
            f->valid=std::min(GridFade::size,f->valid+n);
            f->shape=shape;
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
            for (auto& j:row.joins) if (j.to==k && j.from>=0) {
                before[k]=std::max(before[k],after[j.from]);
                if (j.kind!=JoinKind::Listens) sink[j.from]=false;
                if (j.kind==JoinKind::Removed) difference[j.from]=true;
            }
            after[k]=before[k]+delay(row[k]);
            longest=std::max(longest,after[k]);
        }
        if (row.transition && row.transition->shape && row.transition->shape!=row.shape)
            for (auto* bank:{&m->edges,&m->ends,&m->roots,&m->reference})
                for (auto& e:*bank) if (e->fresh && e->line.size()) e->fade=PDC_FADE;
        for (size_t i=0;i<row.joins.size();++i) {
            auto& j=row.joins[i];
            auto& e=*m->edges[i];
            if (j.from>=0 || e.silent(j,n)) continue;
            auto& v=signals(i);
            v.copy(l,r,n);
            e.process(j,v,n,clk,base);
            e.align(v,n,j.to<0 ? longest : before[j.to]);
        }
    }
    // Called after any departing processor has faded into this input.
    bool run(int k) {
        // A discontinuity here could emerge from a delay long after the
        // strip fade. Include the serial shortcut and implicit dry input.
        if (insertWide(row[k].type)) if (auto* p=procOf(row[k])) {
            // Listens can change the delay of the dry input too. A
            // serial join becoming a gain-controlled edge starts cold.
            uint64_t route=1;
            for (auto& j:row.joins) if (j.to==k)
                route=route*257+(j.from+1)*8+int(j.kind)+(m ? 128 : 0);
            auto* history=p->gridInput.get();
            if (history && !history->valid && m && row.transition && row.transition->valid && row.transition->shape!=row.shape) {
                // The new parallel branch has no previous signal.
                history->period=history->left=PDC_FADE;
            }
            overlap(history,route);
        }
        if (!m) return true;
        if (difference[k]) m->dry.copy(l,r,n);
        if (!isLab(row[k].type)) return true;
        for (int i=0;i<n;++i) if (l[i]!=0 || r[i]!=0) {
            m->tail[k]=int(clk.sr)+after[k]-before[k];
            return true;
        }
        auto p=procOf(row[k]);
        if (p && p->waiting()) return true;
        if (m->tail[k]<=0) return false;
        m->tail[k]-=n;
        return true;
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
            if (m->edges[i]->muted) {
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
            m->roots[k]->align(x,n,before[k]);
            x.add(l,r,n);
        }
        return k;
    }
};
}
