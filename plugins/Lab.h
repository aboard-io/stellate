// SPDX-License-Identifier: MIT
// One native insert. Only the control thread builds slots (including Beat
// rows) or provisions algorithms. Producer owns back, consumer owns front.
// A dirty middle slot transfers ownership in either direction in one swap.
struct Lab {
    const Product &product;
    const int type, count;
    Json song;
    struct Snapshot {
        s88::InsertSlot slot;
        float original[s88::insertCapacity]{};
    } slots[3];
    int front = 0, back = 2;
    static constexpr int dirty = 4;
    std::atomic<int> middle{1};
    std::unique_ptr<s88::InsertProc> proc;
    std::unique_ptr<s88::Song> context = std::make_unique<s88::Song>();
    s88::TapBank taps;
    s88::TapGrSink sink;
    std::vector<float> scratch;
    // The editor reads only a completed snapshot, including on reopen.
    s88::LoopPicture trace, pictures[3];
    int writing=2, reading=0;
    std::atomic<int> pending{1};
    std::atomic<float> hot{0};
    std::atomic<int> listen{0};
    std::atomic<float> readings[s88::insertCapacity + 17]{};
    std::atomic<double> tempo{120}, position{0}, bar{16};
    std::atomic<unsigned> blocks{0};
    std::atomic<bool> playing{false}, infinite{false}, hears{false};
    double next = 0, previousRate = 0;
    explicit Lab(const Product &p) : product(p), type(s88::insertTypeIndex(p.insert)),
        count(s88::insertKnobs(type)) { infinite = type == s88::INS_LOOPLAB; }

    static const Json &insert(const Json &s) { return s["tracks"][0]["inserts"][0]; }
    bool valid(const Json &s) const {
        auto &x = insert(s);
        return x["type"].str() == product.insert && x["p"].isArray() &&
               x["p"].size() <= s88::insertCapacity && x["rows"].size() <= 8;
    }
    Json &control() { return song.find("tracks")->at(0).find("inserts")->at(0); }
    bool keep(size_t k) const {
        // A palette must never clear, arm or resize an existing deck.
        if (type != s88::INS_LOOPLAB) return false;
        const int index = product.knobs[k].slot;
        return index < 0 || (index < 48 && (index%12 < 2 || index%12 == 8 || index%12 == 11));
    }
    template<class Params> void apply(Snapshot &state, const Params &params) const {
        auto &s = state.slot;
        for (size_t i=0; i<params.size(); ++i) {
            const auto &q = product.knobs[i];
            const auto &t = q.moves[0].t;
            float x = params[i]->get();
            if (q.wave >= 0) {
                int mask = q.shift ? 15 : 7;
                auto &word = s.labClock[q.wave];
                word = (word & ~(mask << q.shift)) | (int(std::lround(t.back()*x)) << q.shift);
                continue;
            }
            if (q.slot < 0) {
                if (q.key == "mix") s.mix = 100*x;
                else s.on = x >= .5f;
                continue;
            }
            // A normalized float cannot represent every source value.
            // Do not round an untouched knob through the host scale.
            const float raw = state.original[q.slot];
            if (t.size()>2) {
                s.p[q.slot] = float(t[size_t(std::lround((t.size()-1)*x))]);
                continue;
            }
            const double norm = (raw-t.front())/(t.back()-t.front());
            s.p[q.slot] = std::abs(norm-x) < .0000006 ? raw :
                float(t.front() + (t.back()-t.front())*q.snap(x));
        }
    }
    template<class Params> void publish(const Params &params) {
        auto &state = slots[back];
        s88::insertSlotFromJson(insert(song), state.slot);
        std::copy_n(state.slot.p,count,state.original);
        apply(state,params);
        if (proc) proc->provisionSteps(state.slot);
        back = middle.exchange(back | dirty) & ~dirty;
    }
    template<class Params> s88::InsertSlot &read(const Params &params) {
        if (middle.load() & dirty) front = middle.exchange(front) & ~dirty;
        apply(slots[front],params);
        return slots[front].slot;
    }
    template<class Params> std::string saved(const Params &params) {
        Snapshot state;
        s88::insertSlotFromJson(insert(song),state.slot);
        std::copy_n(state.slot.p,count,state.original);
        apply(state,params);
        auto &x = control();
        Json values = Json::array();
        for (int k=0;k<count;++k) values.push(state.slot.p[k]);
        Json words=Json::array(), timing=Json::object();
        for (int word:state.slot.labClock) words.push(word);
        for (auto &q:product.knobs) if (q.wave>=0)
            timing.set(q.key,(state.slot.labClock[q.wave]>>q.shift)&(q.shift?15:7));
        song.set("timing",std::move(timing));
        x.set("labClock",std::move(words));
        x.set("p",std::move(values));
        x.set("on",int(state.slot.on));
        x.set("mix",state.slot.mix);
        return song.dump();
    }
    template<class Params> int prepare(double rate,int room,const Params &params) {
        auto &s = read(params);
        infinite = held(s.p);
        if (type==s88::INS_LOOPLAB && proc && previousRate==rate) {
            scratch.resize(2*room);
            taps.prepare(rate,room);
            sink.prepare(room);
            return 0;
        }
        previousRate=rate;
        proc = std::make_unique<s88::InsertProc>();
        proc->prepare(rate,true,true,true);
        proc->provisionPack(type);
        // A host can change tempo without calling prepare again.
        if (type==s88::INS_LOOPLAB) context->bpm=60;
        proc->provisionMicro(s,*context);
        proc->provisionSteps(s);
        proc->atOnce();
        scratch.resize(2*room);
        taps.prepare(rate,room);
        sink.prepare(room);
        next = 0;
        return s88::insertLatency(s,*context,rate);
    }
    void process(s88::InsertSlot &s, float *l, float *r, const float *key,
                 int n, const s88::Clock &clock, int delay) {
        const s88::TapPlace place{0,0,0};
        taps.beginBlock(clock.pos16,clock.inc16);
        const bool watch = taps.placeWatched(place);
        if (watch) {
            taps.capturePre(place,l,r,n);
            sink.reset(clock.pos16,clock.inc16,taps.placeNeedsKey(place),
                       taps.placeNeedsHits(place),taps.placeNeedsPitch(place));
        }
        proc->listen(listen.load());
        proc->routed(scratch.data(),delay,s,l,r,n,clock,1,nullptr,key,watch?&sink:nullptr);
        if (watch) taps.capturePost(place,l,r,n,key,&sink);
        taps.endBlock();
        if (type==s88::INS_LOOPLAB) {
            const auto before=std::array<unsigned,4>{trace.version[0],trace.version[1],trace.version[2],trace.version[3]};
            proc->loopPicture(trace);
            hot.store(trace.hot);
            if (!std::equal(before.begin(),before.end(),trace.version)) {
                pictures[writing]=trace;
                writing=pending.exchange(writing|dirty)&~dirty;
            }
        }
        ++blocks;
        float data[s88::insertCapacity+16]{};
        std::copy_n(s.p,count,data);
        proc->bandMeters(data+count,count);
        readings[0].store(s.mix,std::memory_order_relaxed);
        for (int i=0;i<count+16;++i) readings[i+1].store(data[i],std::memory_order_relaxed);
        next = clock.pos16 + n*clock.inc16;
        position = next;
        playing = clock.running;
        tempo = clock.bpm;
        bar = clock.grid.bar;
        hears = key != nullptr;
        infinite = held(data);
    }
    bool held(const float *p) const {
        if (type==s88::INS_LOOPLAB || (type==s88::INS_BEATLAB && p[8]>=50)) return true;
        if (type==s88::INS_VERBLAB)
            for (int i=9;i<49;i+=5)
                if (std::lround(p[i]*.09)==6 && p[i+1]>=50) return true;
        return false;
    }
    void look(Json &out, unsigned* seen=nullptr) {
        if (type==s88::INS_LOOPLAB) {
            if (pending.load()&dirty) reading=pending.exchange(reading)&~dirty;
            const auto& pic=pictures[reading];
            out.set("hot",double(hot.load()));
            Json changes=Json::array();
            for(int i=0;i<4;++i) if (!seen || seen[i]!=pic.version[i]) {
                if (seen) seen[i]=pic.version[i];
                Json line=Json::array();
                line.push(i); line.push(double(pic.version[i]));
                for(auto bin:pic.rings[i]) line.push(int(bin));
                changes.push(std::move(line));
            }
            if(changes.size()) out.set("rings",std::move(changes));
        }
        Json row=Json::array();
        row.push(0); row.push(0);
        for (int i=0;i<count+17;++i) row.push(double(readings[i].load()));
        out.set("row",std::move(row));
        out.set("bpm",tempo.load());
        out.set("bar",bar.load());
        out.set("hears",hears.load());
        out.set("pos",position.load());
        out.set("blocks",double(blocks.load()));
        out.set("playing",playing.load());
    }
};
