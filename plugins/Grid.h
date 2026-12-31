// Keep the original nine addresses per slot. Extended controls follow all
// fifteen strips. The slot ID is independent of both row order and cell.
struct Grid {
    static constexpr int width=9, capacity=15, extra=42;
    static constexpr int pan=width+extra, taps=pan+4, end=taps+16;
    static int id(size_t k) {
        if(k>=capacity*taps) return (k-capacity*taps)/16;
        if(k>=capacity*pan) return (k-capacity*pan)/4;
        return k<capacity*width?k/width:(k-capacity*width)/extra;
    }
    static int address(int slot,int j) {
        if(j>=taps) return capacity*taps+slot*16+j-taps;
        if(j>=pan) return capacity*pan+slot*4+j-pan;
        return j<width?slot*width+j:capacity*width+slot*extra+j-width;
    }
    static bool uses(int type,int j) {
        if(j<width) return true;
        if(j>=taps) return type==s88::INS_DELAYLAB;
        return j==50 ? type==s88::INS_FUZZLAB : type==s88::INS_LOOPLAB;
    }
    static int field(int j) { return j>=taps?213+j-taps:j>=pan?48+j-pan:j==8?8:j==9?6:j==10?7:j==50?157:j-2; }
    static int number(const Json &x,int i) {return x["slotId"].integer(i);}
    static float normalized(int type,int k,float v) {
        if(type!=s88::INS_LOOPLAB || k<0) return v/100;
        if(k>=48) return (v+100)/200;
        switch(k%12) {
            case 0:return v/4;
            case 1:case 10:return (v-1)/63;
            case 2:return v/5;
            case 5:return v/150;
            case 6:case 7:case 8:case 11:return v;
            default:return v/100;
        }
    }
    static float value(int type,int k,float raw,float x) {
        if(std::abs(std::clamp(normalized(type,k,raw),0.f,1.f)-x)<.0000006f) return raw;
        if(type!=s88::INS_LOOPLAB || k<0) return 100*x;
        if(k>=48) return 200*x-100;
        switch(k%12) {
            case 0:return std::round(x*4);
            case 1:case 10:return 1+std::round(x*63);
            case 2:return std::round(x*5);
            case 5:return x*150;
            case 6:case 7:case 8:case 11:return std::round(x);
            default:return 100*x;
        }
    }
    using Raw=std::array<float,end>;
    static Raw capture(const s88::InsertSlot &s) {
        Raw a{};
        a[0]=s.mix;
        for(int j=2;j<int(a.size());++j) a[j]=s.p[field(j)];
        return a;
    }
    template<class Params> static void applySlot(s88::InsertSlot &s,const Raw &raw,const Params &params,int id) {
        auto read=[&](int j){return value(s.type,field(j),raw[j],params[address(id,j)]->get());};
        s.mix=read(0);
        s.on=params[address(id,1)]->get()>=.5f;
        for(int j=2;j<end;++j)
            if(uses(s.type,j)) s.p[field(j)]=read(j);
    }

    using Proc=std::unique_ptr<s88::InsertProc>;
    // Space can change at an audio timestamp. Prepare each distinct
    // algorithm on the producer. Fuzz has one optional return buffer.
    struct Variants {
        std::vector<Proc> pool;
        void make(s88::InsertSlot &s,s88::Song &song,double hz) {
            if(s.type==s88::INS_FUZZLAB) s.labReturn=true;
            auto add=[&] {
                for(auto &p:pool) if(p->madeFor(s,song)) return;
                auto &p=pool.emplace_back(std::make_unique<s88::InsertProc>());
                p->prepare(hz,true,true,true);
                p->provisionPack(s.type);
                // The host can slow down after setup. Reserve the same
                // 60 BPM capacity as the standalone Loop Lab.
                const auto bpm=song.bpm;
                if(s.type==s88::INS_LOOPLAB) song.bpm=60;
                p->provisionMicro(s,song);
                song.bpm=bpm;
                p->provisionSteps(s);
                p->atOnce();
            };
            add();
            if(s.type==s88::INS_VERBLAB) {
                const auto old=s.p[4];
                for(int j=0;j<=11;++j) {s.p[4]=100.f*j/11; add();}
                s.p[4]=old;
            }
        }
        void fit(Proc &active,const s88::InsertSlot &s,const s88::Song &song) {
            if(s.type!=s88::INS_VERBLAB || active->madeFor(s,song)) return;
            for(auto &p:pool) if(p && p->madeFor(s,song)) {active.swap(p);return;}
        }
    };
    std::unique_ptr<s88::Song> song;
    std::array<Variants,capacity> variants;
    std::array<Proc,capacity> procs;
    Raw original[capacity]{};
    int ids[capacity]{};
    double rate;
    s88::InsertRow &row() { return song->tracks[0].inserts; }
    int delay(const s88::InsertSlot &s) const { return s88::insertLatency(s,*song,rate); }
    int latency() { return row().latency([this](const auto &s){return delay(s);}); }
    Grid(const Json &source,double hz,int room):song(new s88::Song(s88::songFromJson(source))),rate(hz) {
        auto &r=row();
        if (r.parallel()) {
            s88::GridMemory::Plan plan(r,[this](const auto &s){return delay(s);});
            r.memory=std::make_shared<s88::GridMemory>(r,room,plan);
        }
        for(int i=0;i<r.size();++i) {
            ids[i]=number(source["tracks"][0]["inserts"][i],i);
            auto &s=r[i];
            original[i]=capture(s);
            variants[i].make(s,*song,hz);
            procs[ids[i]].swap(variants[i].pool.front());
        }
    }
    template<class Params,class Bank> void apply(const Params &params,Bank &active) {
        for(int i=0;i<row().size();++i) {
            applySlot(row()[i],original[i],params,ids[i]);
            variants[i].fit(active[ids[i]],row()[i],*song);
        }
    }
    void reset() {
        if(row().memory) row().memory->reset();
        for(auto &v:variants) for(auto &p:v.pool) if(p) {p->reset();p->atOnce();}
    }
    template<class Bank> void process(Bank &active,float *scratch,float *l,float *r,const float *key,int n,s88::Clock clk) {
        int late=0;
        s88::GridBlock routing(row(),l,r,n,clk,0,[this](const auto &s){return delay(s);});
        for (;;) {
            const int i=routing.next(late);
            if(i==row().size()) break;
            const auto &s=row()[i];
            if(s.type==s88::INS_OFF) continue;
            // The plug-in owns the processors outside InsertRow, so the
            // router cannot see a waiting tail or a playing deck itself.
            if(!routing.run(i) && s.type!=s88::INS_LOOPLAB && !active[ids[i]]->waiting()) continue;
            clk.grid.late=late;
            active[ids[i]]->routed(scratch,delay(s),s,l,r,n,clk,1,nullptr,routing.key?routing.key:key);
            late+=delay(s);
        }
    }
};
