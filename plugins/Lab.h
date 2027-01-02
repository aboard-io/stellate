// SPDX-License-Identifier: MIT
// One native insert. Only the control thread builds slots (including Beat
// rows) or provisions algorithms. Producer owns back, consumer owns front.
// A dirty middle slot transfers ownership in either direction in one swap.
#include "Grid.h"
struct Lab {
    bool grid() const { return product.insert=="GRID"; }
    int room=0;
    // The consumer keeps matched processors alive across a palette change.
    // Retired ones go back in the newly acquired snapshot for reclamation.
    std::array<std::unique_ptr<s88::InsertProc>,Grid::capacity> active;
    int kinds[Grid::capacity]{};
    std::atomic<int> displayed[Grid::capacity]{};
    std::atomic<int> seconds{0};
    static int duration(int kind) {
        switch(kind) {
            case s88::INS_FILTERLAB:case s88::INS_FREQLAB:return 6;
            case s88::INS_LIMITLAB:case s88::INS_FUZZLAB:return 4;
            case s88::INS_MODLAB:return 16;
            case s88::INS_PITCHLAB:return 20;
            case s88::INS_BEATLAB:return 30;
            case s88::INS_LOOPLAB:case s88::INS_OFF:return 0;
            default:return 60;
        }
    }
    void measure(const s88::InsertRow &row) {
        bool holds=false;
        seconds=row.latency([&](const auto &slot) {
            if(!slot.on || !slot.mix) return 0;
            holds |= held(slot.p,slot.type);
            return duration(slot.type);
        });
        infinite=holds;
    }
    void describe() {
        int kinds[Grid::capacity]{};
        int i=0;
        for(const auto &x:song["tracks"][0]["inserts"].items())
            kinds[Grid::number(x,i++)]=s88::insertTypeIndex(x["type"].str());
        for(int k=0;k<Grid::capacity;++k) displayed[k]=kinds[k];
    }
    const Knob &display(size_t k) const {
        const auto &q=product.knobs[k];
        if(!grid() || q.slot<0) return q;
        const auto &sheet=product.effects[displayed[Grid::id(k)].load()];
        auto it=sheet.find(q.slot);
        return it==sheet.end()?q:it->second;
    }
    float standing(const Json &doc,size_t k) const {
        int i=0;
        const int id=Grid::id(k);
        for(const auto &x:doc["tracks"][0]["inserts"].items()) {
            if(Grid::number(x,i++)!=id) continue;
            const auto &q=product.knobs[k];
            if(q.slot<0) return k%9==1?x["on"].integer(1):x["mix"].num(100)/100;
            if(size_t(q.slot)>=x["p"].size())
                return q.slot>=48 && q.slot<52 && x["type"].str()=="LOOPLAB" ? .5f : 0;
            return std::clamp(Grid::normalized(s88::insertTypeIndex(x["type"].str()),q.slot,x["p"][q.slot].num()),0.f,1.f);
        }
        return 0;
    }
    const Product &product;
    const int type, count;
    Json song;
    struct Snapshot {
        std::unique_ptr<Grid> graph;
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
    // The grid's editor shows every effect at once: each slot's settings as they
    // are moved now, then its sixteen meters. The size is 0 where there is none.
    struct Reading {
        std::atomic<int> size{0};
        std::atomic<float> mix{0}, v[s88::insertCapacity + 16]{};
    } cells[Grid::capacity];
    void readCell(int i, const s88::InsertSlot &s, const s88::InsertProc *p) {
        auto &cell=cells[i];
        const int n=p && s.type!=s88::INS_OFF ? s88::insertKnobs(s.type) : 0;
        if (n) {
            float data[s88::insertCapacity+16]{};
            std::copy_n(s.p,n,data);
            p->bandMeters(data+n,n);
            for(int k=0;k<n+16;++k) cell.v[k].store(data[k],std::memory_order_relaxed);
            cell.mix.store(s.mix,std::memory_order_relaxed);
        }
        cell.size.store(n,std::memory_order_release);
    }
    std::atomic<double> tempo{120}, position{0}, bar{16};
    std::atomic<unsigned> blocks{0};
    std::atomic<bool> playing{false}, infinite{false}, hears{false};
    double next = 0, previousRate = 0;
    explicit Lab(const Product &p) : product(p), type(s88::insertTypeIndex(p.insert)),
        count(s88::insertKnobs(type)) { infinite = type == s88::INS_LOOPLAB; }

    static const Json &insert(const Json &s) { return s["tracks"][0]["inserts"][0]; }
    bool valid(const Json &s) const {
        if(grid()) {
            const auto &xs=s["tracks"][0]["inserts"];
            if(!xs.isArray() || !xs.size() || xs.size()>Grid::capacity) return false;
            bool used[Grid::capacity]{};
            int i=0;
            for(const auto &slot:xs.items()) {
                int id=Grid::number(slot,i++);
                if(id<0 || id>=Grid::capacity || used[id]) return false;
                used[id]=true;
                if(!slot.isObject() || !slot["type"].isString() || slot["p"].size()>s88::insertCapacity ||
                   slot["rows"].size()>8) return false;
            }
            return true;
        }
        auto &x = insert(s);
        return x["type"].str() == product.insert && x["p"].isArray() &&
               x["p"].size() <= s88::insertCapacity && x["rows"].size() <= 8;
    }
    Json &control() { return song.find("tracks")->at(0).find("inserts")->at(0); }
    bool keep(size_t k,int program) const {
        // A palette must never clear, arm or resize an existing deck.
        if(grid()) {
            if(Grid::id(k)!=0 || displayed[0]!=s88::INS_LOOPLAB || !product.loop[program]) return false;
        } else if (type != s88::INS_LOOPLAB) return false;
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
        if(grid()) {
            describe();
            if (!room) {
                auto score=std::unique_ptr<s88::Song>(new s88::Song(s88::songFromJson(song)));
                measure(score->tracks[0].inserts);
                return;
            }
            state.graph=std::make_unique<Grid>(song,previousRate,room);
            measure(state.graph->row());
            back=middle.exchange(back | dirty) & ~dirty;
            return;
        }
        s88::insertSlotFromJson(insert(song), state.slot);
        std::copy_n(state.slot.p,count,state.original);
        apply(state,params);
        if (proc) proc->provisionSteps(state.slot);
        back = middle.exchange(back | dirty) & ~dirty;
    }
    // A program event may be the first sample of an offline bounce,
    // before the UI delivers the new graph. Single insert programs share
    // provisioned variants. Chains have independent processors and delays.
    std::vector<s88::InsertSlot> bank;
    std::vector<std::unique_ptr<Grid>> chains;
    std::array<Grid::Variants,s88::INS_COUNT> pool;
    std::vector<Grid::Raw> originals;
    int selected=-1;
    Grid &graph() {return selected>=0 && chains[selected]?*chains[selected]:*slots[front].graph;}
    bool single() const {return selected>=0 && !chains[selected];}
    int latency() {return single()?graph().delay(bank[selected]):graph().latency();}
    void prepareBank() {
        bank.clear();
        originals.clear();
        chains.clear();
        for(auto &v:pool) v.pool.clear();
        for(auto [data,size]:product.bank) {
            auto &s=bank.emplace_back();
            auto doc=Json::parse(std::string_view(data,size));
            auto &source=doc["song"];
            s88::insertSlotFromJson(insert(source),s);
            originals.push_back(Grid::capture(s));
            auto &chain=chains.emplace_back();
            if(source["tracks"][0]["inserts"].size()>1)
                chain=std::make_unique<Grid>(source,previousRate,room);
            else pool[s.type].make(s,*context,previousRate);
        }
    }
    void reset() {
        auto clear=[](auto &p){if(p) {p->reset();p->atOnce();}};
        for(auto &p:active) clear(p);
        slots[front].graph->reset();
        for(auto &v:pool) for(auto &p:v.pool) clear(p);
        for(auto &g:chains) if(g) {g->reset();for(auto &p:g->procs) clear(p);}
    }
    void select(int i) {
        if(i>=0 && size_t(i)<bank.size()) selected=i;
    }
    template<class Params> s88::InsertSlot &read(const Params &params) {
        if (middle.load() & dirty) {
            front = middle.exchange(front) & ~dirty;
            selected=-1;
            if(grid()) {
                auto &g=*slots[front].graph;
                int current[Grid::capacity]{};
                for(int i=0;i<g.row().size();++i) {
                    auto &s=g.row()[i];
                    int id=g.ids[i];
                    current[id]=s.type;
                    if(!active[id] || kinds[id]!=s.type || s.type==s88::INS_USER ||
                       !active[id]->madeFor(s,*g.song))
                        active[id].swap(g.procs[id]);
                }
                std::copy_n(current,Grid::capacity,kinds);
            }
        }
        if(grid()) {
            if(single()) {
                auto &s=bank[selected];
                Grid::applySlot(s,originals[selected],params,0);
                return s;
            }
            auto &g=graph();
            g.apply(params,selected>=0?g.procs:active);
            return g.row()[0];
        }
        apply(slots[front],params);
        return slots[front].slot;
    }
    template<class Params> std::string saved(const Params &params) {
        if(grid()) {
            Json copy=song;
            auto &xs=*copy.find("tracks")->at(0).find("inserts");
            for(size_t i=0;i<xs.size();++i) {
                auto &x=xs.at(i);
                const int id=Grid::number(x,int(i)),kind=s88::insertTypeIndex(x["type"].str());
                x.set("slotId",id);
                auto value=[&](int j,float raw) {
                    return Grid::value(kind,Grid::field(j),raw,params[Grid::address(id,j)]->get());
                };
                x.set("mix",value(0,x["mix"].num(100)));
                x.set("on",int(params[Grid::address(id,1)]->get()>=.5f));
                if(auto *p=x.find("p")) for(int j=2;j<Grid::end;++j) {
                    if(!Grid::uses(kind,j)) continue;
                    if(j>=Grid::taps && p->size()>=213 && p->size()<229) p->push(0);
                    if(kind==s88::INS_LOOPLAB && j>=Grid::pan && p->size()>=48 && p->size()<52) p->push(0);
                    const auto field=size_t(Grid::field(j));
                    if(field<p->size()) p->at(field)=Json(value(j,p->at(field).num()));
                }
            }
            return copy.dump();
        }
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
        if(grid()) {
            bank.clear();
            selected=-1;
            if(rate!=previousRate) for(auto &p:active) p.reset();
            this->room=room;
            previousRate=rate;
            scratch.resize(2*room);
            taps.prepare(rate,room);
            sink.prepare(room);
            next=0;
            publish(params);
            read(params);
            return slots[front].graph->latency();
        }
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
        if(single()) {
            bool hit=false;
            for(auto &p:pool[s.type].pool) if(p->madeFor(s,*context)) {
                p->routed(scratch.data(),delay,s,l,r,n,clock,1,nullptr,key);
                readCell(0,s,p.get());
                hit=true;
                break;
            }
            for(int i=hit?1:0;i<Grid::capacity;++i)
                cells[i].size.store(0,std::memory_order_relaxed);
        } else if(grid()) {
            auto &g=graph();
            auto &procs=selected>=0?g.procs:active;
            g.process(procs,scratch.data(),l,r,key,n,clock);
            for(int i=0;i<Grid::capacity;++i) {
                if(i<g.row().size()) readCell(i,g.row()[i],procs[g.ids[i]].get());
                else cells[i].size.store(0,std::memory_order_relaxed);
            }
        } else {
        proc->listen(listen.load());
        proc->routed(scratch.data(),delay,s,l,r,n,clock,1,nullptr,key,watch?&sink:nullptr);
        }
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
        if (proc) proc->bandMeters(data+count,count);
        readings[0].store(s.mix,std::memory_order_relaxed);
        for (int i=0;i<count+16;++i) readings[i+1].store(data[i],std::memory_order_relaxed);
        next = clock.pos16 + n*clock.inc16;
        position = next;
        playing = clock.running;
        tempo = clock.bpm;
        bar = clock.grid.bar;
        hears = key != nullptr;
        if(single()) {
            seconds=s.on && s.mix ? duration(s.type) : 0;
            infinite=s.on && s.mix && held(s.p,s.type);
        } else if(grid()) measure(graph().row());
        else infinite = held(data);
    }
    bool held(const float *p,int type=-1) const {
        if(type<0) type=this->type;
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
        if(grid()) {
            // (three places are enough for a picture, and a third of the text)
            auto brief=[](float v){return std::round(double(v)*1000)/1000;};
            Json rows=Json::array();
            for(int i=0;i<Grid::capacity;++i) {
                const int n=cells[i].size.load(std::memory_order_acquire);
                if(!n) continue;
                Json row=Json::array();
                row.push(0); row.push(i); row.push(brief(cells[i].mix.load()));
                for(int k=0;k<n+16;++k) row.push(brief(cells[i].v[k].load()));
                rows.push(std::move(row));
            }
            out.set("rows",std::move(rows));
        } else {
            Json row=Json::array();
            row.push(0); row.push(0);
            for (int i=0;i<count+17;++i) row.push(double(readings[i].load()));
            out.set("row",std::move(row));
        }
        out.set("bpm",tempo.load());
        out.set("bar",bar.load());
        out.set("hears",hears.load());
        out.set("pos",position.load());
        out.set("blocks",double(blocks.load()));
        out.set("playing",playing.load());
    }
};
