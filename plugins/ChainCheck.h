// Serial reference, independent of the plug-in graph and parameter code.
struct ChainCheck {
    struct Stage {
        s88::InsertSlot slot;
        s88::InsertProc proc;
        int delay;
    };
    std::vector<std::unique_ptr<Stage>> stages;
    int delay=0;
    ChainCheck(const s88::Json &inserts,const s88::Song &song,double rate) {
        for(auto &x:inserts.items()) {
            auto &s=*stages.emplace_back(std::make_unique<Stage>());
            s88::insertSlotFromJson(x,s.slot);
            s.delay=s88::insertLatency(s.slot,song,rate);
            delay+=s.delay;
            s.proc.prepare(rate,true,true,true);
            s.proc.provisionPack(s.slot.type);
            s.proc.provisionMicro(s.slot,song);
            s.proc.provisionSteps(s.slot);
            s.proc.atOnce();
        }
    }
    void process(float *work,float *l,float *r,int n,s88::Clock clock,const float *key) {
        for(auto &s:stages) {
            s->proc.routed(work,s->delay,s->slot,l,r,n,clock,1,nullptr,key);
            clock.grid.late+=s->delay;
        }
    }
};
