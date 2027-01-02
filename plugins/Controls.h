// Resolve paths once, on the producer. Each destination belongs to one
// Snapshot, including its private copies of otherwise shared insert specs.
using Destination = std::function<void(float)>;

uint8_t fmByte(float value) {
    return uint8_t(std::clamp(std::round(value),0.f,255.f));
}

Destination patchControl(s88::Song &song, const Json &doc, const Json &path) {
    using namespace s88;
    ModelRange range;
    const Json bound = modelPath(doc,path,&range);
    const Json &p = bound.isArray() ? bound : path;
    if (!song.nTracks || p[0].str()!="tracks" || p[1].integer(-1)!=0) return {};
    auto &track=song.tracks[0];
    if(p[2].str()=="inserts" && p[3].integer(-1)==0 && p[4].str()=="p" && track.inserts.has(0)) {
        const int at=p[5].integer(-1);
        if(at>=4 && at<16) return [&x=track.inserts[0],at](float v){x.p[at]=v;};
        return {};
    }
    const bool kit=p[2].str()=="kit";
    const int pad=kit?p[3].integer(-1):-1;
    if (kit && (pad<0 || pad>=int(track.kit.size()))) return {};
    auto &patch=kit?track.kit[pad]:track.patch;
    auto &base=track.base[pad+1];
    const size_t at=kit?4:3;
    const auto &key=p[at].str();
    if (key=="rack" && !bound.isArray()) {
        const int slot=p[at+1].integer(-1);
        if (slot<0 || slot>=12) return {};
        // A polyphonic graph reads the patch, a shared instrument reads
        // the snapshot's graph::Use. Both belong to this audio thread.
        return [&patch,slot](float v) {
            patch.rack[slot]=v;
            for (auto &op:patch.ops) if (op.netUse) op.netUse->knob[3+slot]=v/100;
            ++patch.turns;
        };
    }
    // The public modelVelocity override belongs to the first voice (readModelVoice).
    if (key=="modelVelocity")
        return [&patch](float v){ patch.ops[0].vel=std::round(v); ++patch.turns; };
    if (key=="tuningCents") {
        const float zero=patch.ops[0].fine-float(doc["tracks"][0]["patch"]["tuningCents"].num());
        return [&patch,zero](float v){ patch.ops[0].fine=zero+std::round(v); ++patch.turns; };
    }
    if (key=="filter" || key=="filter2") {
        auto &filter=key=="filter"?patch.filter:patch.filter2;
        return [&patch,&filter](float v){filter=int(v>=.5f); ++patch.turns;};
    }
    if (key=="accent") return [&patch](float v){patch.accent=v; ++patch.turns;};
    if (key=="speech" && p[at+1].str()=="vib")
        return [&patch](float v){patch.speech.vib=v; ++patch.turns;};
    if (key=="crush") return [&patch](float v){patch.crush=v; ++patch.turns;};
    if (key=="ops") {
        const int i=p[at+1].integer(-1);
        if (i<0 || i>=numOps) return {};
        auto &op=patch.ops[i];
        const auto &field=p[at+2].str();
        if (field=="env") {
            const auto &part=p[at+3].str();
            if (part=="over") return [&patch,&op](float v){op.env.over=v>=.5f; ++patch.turns;};
            if (part=="a") return [&patch,&op](float v){op.env.a=v; ++patch.turns;};
            auto &value=part=="r"?base.r[i]:part=="s"?base.s[i]:base.d[i];
            return [&track,&value](float v){value=v; applyDecay(track);};
        }
        if (field=="fm") {
            const int j=p[at+3].integer(-1);
            if (j<0 || j>=int(op.fm.size())) return {};
            return [&patch,&op,j](float v){op.fm[j]=fmByte(v); ++patch.turns;};
        }
        if (field=="unison") return [&patch,&op](float v){op.unison=int(v); ++patch.turns;};
        float *value=field=="vel"?&op.vel:field=="vibDelay"?&op.vibDelay:
            field=="start"?&op.start:field=="effort"?&op.effort:
            field=="singRing"?&op.singRing:field=="singFine"?&op.singFine:nullptr;
        if (value) return [&patch,value](float v){*value=v; ++patch.turns;};
    }
    const auto place=lanePlace(p);
    if (place.kind==LK_NONE) return {};
    return [&song,place,range](float v){
        laneWrite(song,place,range.apply(range.high>=range.low?std::round(v):v));
    };
}

struct InsertControls {
    s88::drone::Spec *drone=nullptr;
    s88::tabletop::Spec *table=nullptr;
    s88::fourth::Spec *gear=nullptr;
    std::array<bool,4> mute{},solo{};
    template<class T> static T *detach(std::shared_ptr<const T> &slot) {
        if (!slot) return nullptr;
        auto copy=std::make_shared<T>(*slot);
        slot=copy;
        return copy.get();
    }
    explicit InsertControls(s88::InsertSlot &x) :
        drone(detach(x.drone)), table(detach(x.tabletop)), gear(detach(x.fourth)) {
        if(drone) drone->tuning.reserve(s88::drone::MOST_RATIOS);
    }
    Destination bind(const Move &m,const Json &data) {
        using namespace s88::drone;
        const auto &p=m.sub;
        const auto &a=p[0].str();
        if(table) return [this,level=a=="level"](float v){
            if(level) table->level=v*.01f;
            else table->cloth=std::clamp(v,0.f,1.f);
        };
        if(gear) return [this,level=a=="level"](float v){
            if(level) gear->level=v/80.f;
            else gear->felt=v/100.f;
        };
        if(!drone) return {};
        auto &s=*drone;
        const int i=p[1].integer();
        const auto &b=p[2].str();
        std::string name=a;
        if(a=="voices" && i>=0 && i<VOICES) {
            if(b=="mute" || b=="solo") {
                auto &flag=(b=="mute"?mute:solo)[i];
                flag=data[a][i][b].integer()!=0;
                return [this,&flag](float v){
                    flag=v>=.5f;
                    const bool alone=std::find(solo.begin(),solo.end(),true)!=solo.end();
                    for(int j=0;j<VOICES;++j) drone->value[AT_HEARD+j]=alone?solo[j]:!mute[j];
                };
            }
            if(b=="cube") {
                std::vector<const s88::WaveSet*> sets;
                for(auto &word:m.words) {
                    auto set=s.rom?s.rom->find(word.str()):nullptr;
                    if(set) set->ensure();
                    sets.push_back(set);
                }
                return [&s,i,sets](float v){if(auto *to=sets[size_t(v)]) s.set[i]=to;};
            }
            if(b=="holes") return [&s,i](float v){s.holes[i]=std::clamp(int(std::round(v)),1,HOLES);};
            if(b=="orbit" || b=="back" || b=="still") {
                auto &flag=(b=="orbit"?s.orbit:b=="back"?s.back:s.still)[i];
                return [&flag](float v){flag=v>=.5f;};
            }
            if(b=="ratio") return [&s,i](float v){
                const float n=float(s.tuning.size()-1);
                s.value[i*V_COUNT+V_RATIO]=std::round(v*n)/n;
            };
            name="v"+std::to_string(i+1)+"."+(b=="pegs"?"peg"+std::to_string(p[3].integer()+1):b);
        } else if(a=="modules" && i>=0 && i<MODULES) {
            if(b=="kind") return [&s,i](float v){s.kind[i]=int(v);};
            name="f"+std::to_string(i+1)+"."+b;
        } else if(a=="lfos" && i>=0 && i<LFOS) {
            if(b=="shape") return [&s,i](float v){s.lfo[i].shape=int(v);};
            if(b=="div") return [&s,i](float v){s.lfo[i].div=int(v);};
            name="lfo"+std::to_string(i+1)+"."+b;
        } else if(a=="inserts") {
            const int id=p[1]["id"].integer();
            if(id<1 || id>INSERTS) return {};
            if(b=="on") return [&s,id](float v){s.insert[id-1].on=v>=.5f;};
            name="i"+std::to_string(id)+"."+(b=="p"?"p"+std::to_string(p[3].integer()+1):b);
        } else if(a=="ratios") {
            std::vector<std::vector<double>> rows;
            for(auto &word:m.words) {
                auto &row=rows.emplace_back();
                for(auto &ratio:word.items()) if(ratio.num()>1./64 && ratio.num()<64 && row.size()<MOST_RATIOS)
                    row.push_back(s88m::log2(ratio.num()));
                std::sort(row.begin(),row.end());
            }
            return [&s,rows](float v){
                const auto &row=rows[size_t(v)];
                if(row.size()>1) {
                    s.tuning.resize(row.size());
                    std::copy(row.begin(),row.end(),s.tuning.begin());
                }
            };
        } else if(a=="root") return [&s](float v){s.root=std::floor(s.root/12)*12+v;};
        else if(a=="oct") return [&s](float v){s.root=(v+1)*12+std::fmod(s.root,12.f);};
        else if(a=="glide") return [&s](float v){s.glide=v;};
        else if(a=="spread") return [&s](float v){s.value[AT_SPREAD]=v/360;};
        else if(a=="bank") name+="."+std::to_string(i+1);
        else if(p.size()==2) {
            if(p[1].str()=="div") {
                auto &div=a=="pulse"?s.pulseDiv:s.echoDiv;
                return [&div](float v){div=int(v);};
            }
            if(a=="orbit" && p[1].str()=="for")
                return [&s](float v){s.render=v>=.5f?s88::PLACE_SPEAKERS:s88::PLACE_PHONES;};
            name+="."+p[1].str();
        }
        const int at=place(name);
        if(at<0) return {};
        float lo,hi;
        range(at,lo,hi);
        return [&s,at,lo,hi](float v){s.value[at]=std::clamp((v-lo)/(hi-lo),0.f,1.f);};
    }
};
