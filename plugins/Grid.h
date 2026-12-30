// Same InsertRow and GridBlock as a Studio strip. Build a whole replacement
// on the producer, then transfer ownership with Lab's three-slot exchange.
struct Grid {
    static constexpr int width=9, capacity=15;
    static constexpr int field(int macro) { return macro==8 ? 8 : macro-2; }
    std::unique_ptr<s88::Song> song;
    std::vector<std::unique_ptr<s88::InsertProc>> procs;
    float original[capacity][width]{};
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
        for (int i=0;i<r.size();++i) {
            auto &s=r[i];
            original[i][0]=s.mix;
            for(int j=2;j<width;++j) original[i][j]=s.p[field(j)];
            auto &p=procs.emplace_back(std::make_unique<s88::InsertProc>());
            p->prepare(hz,true,true,true);
            p->provisionPack(s.type);
            p->provisionMicro(s,*song);
            p->provisionSteps(s);
            p->atOnce();
        }
    }
    template<class Params> void apply(const Params &params) {
        for(int i=0;i<row().size();++i) applySlot(row()[i],original[i],params,i);
    }
    template<class Params> static void applySlot(s88::InsertSlot &s,const float *source,const Params &params,int i) {
            auto read=[&](int j) {
                const float x=params[i*width+j]->get(), raw=source[j];
                return std::abs(std::clamp(raw/100.f,0.f,1.f)-x)<.0000006f?raw:100*x;
            };
            s.mix=read(0);
            s.on=params[i*width+1]->get()>=.5f;
            for(int j=2;j<width;++j) s.p[field(j)]=read(j);
    }
    template<class Bank> void process(Bank &active,float *scratch,float *l,float *r,const float *key,int n,s88::Clock clk) {
        int late=0;
        s88::GridBlock routing(row(),l,r,n,clk,0,[this](const auto &s){return delay(s);});
        for (;;) {
            const int i=routing.next(late);
            if(i==row().size()) break;
            const auto &s=row()[i];
            if(s.type==s88::INS_OFF) continue;
            clk.grid.late=late;
            active[i]->routed(scratch,delay(s),s,l,r,n,clk,1,nullptr,routing.key?routing.key:key);
            late+=delay(s);
        }
    }
};
