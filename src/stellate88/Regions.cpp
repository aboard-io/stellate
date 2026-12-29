// Region maps are compiled when reading a patch. Only the numeric map and fixed
// player state are visible to the audio thread. SFZ ends are inclusive on disk.
#include "Regions.h"
#include "Samples.h"
#include "Json.h"
#include "Maths.h"
#include <algorithm>
#include <array>
#include <cmath>
#include <map>

namespace s88::regions {
namespace {
using Curve = std::array<float,128>;
float unit(float x) { return std::clamp(x, 0.f, 1.f); }
float ratio(float cents) { return s88m::pow(2.f, std::clamp(cents / 1200, -16.f, 16.f)); }
float db(float d) { return s88m::pow(10.f, std::clamp(d / 20, -8.f, 3.f)); }
float value(const Json& j, const std::string& k, float d = 0) {
    return float(std::clamp(j[k].num(d), -1.e8, 1.e8));
}
int suffix(const std::string& k, size_t at, int max=127) {
    int n = 0;
    if (at >= k.size()) return -1;
    for (; at < k.size(); ++at) {
        if (k[at] < '0' || k[at] > '9') return -1;
        n = n * 10 + k[at] - '0';
        if (n > max) return -1;
    }
    return n;
}
Curve curve(const Json& j, const std::string& prefix, bool velocity) {
    Curve v {};
    std::map<int,float> points {{0,0},{127,1}};
    for (auto& [k,x] : j.members()) if (k.compare(0,prefix.size(),prefix)==0) {
        const int i = suffix(k,prefix.size());
        if (i >= 0) points[i] = unit(float(x.num()));
    }
    int a = 0;
    for (auto [b,y] : points) {
        for (int i=a+1; i<b; ++i) v[i] = v[a] + (y-v[a])*float(i-a)/float(b-a);
        v[b] = y;
        a = b;
    }
    if (velocity && points.size()==2 && v[0]==0 && v[127]==1)
        for (float& x : v) x *= x;
    return v;
}
enum { Volume, Gain, Pan, Width, Position, Tune, Delay, Offset, Cut, Res, Cut2, Res2, VelTrack,
       Amp, Pitch=Amp+8, Filter=Pitch+8, Lfo=Filter+8, Count=Lfo+6*9 };
using Values = std::array<float,Count>;
struct Route { int cc, dest, curve; float amount; };
struct Gate { int cc, lo, hi, inLo, inHi, outLo, outHi; };
struct Fade {
    int a,b,c,d;
    bool linear;
    float get(int x) const {
        const float f = unit((float(x)-a)/std::max(1.f,float(b)-a)) * unit((float(d)-x)/std::max(1.f,float(d)-c));
        return linear ? f : std::sqrt(f);
    }
};
struct Region {
    int sample, right, lo, hi, low, high, root, group, offBy, poly, notePoly;
    int length, position, start, stop, end, mode, trigger, sw, swHi, down, up, prev;
    float randomLo, randomHi, decay, track, offsetRandom, ampRandom, crossfade, choke;
    float bendUp, bendDown, keyTrack, keyCenter, velCut, keyTrack2;
    bool pedal, linearCC;
    int type[2] {}, poles[2] {};
    Fade keys, velocities;
    Values base {}, velocity {};
    std::vector<Route> routes;
    std::vector<Gate> gates;
    std::unique_ptr<Curve> response;
    int lfos = 0;
};
}
struct Map {
    std::vector<Region> rows;
    std::vector<int> samples;
    std::array<std::unique_ptr<Curve>,128> curves;
    float initial[1024] {};
    int low = 128, high = -1, first = -1;
};
namespace {
const char* const simple[] = {"volume","amplitude","pan","width","position","tune","delay","offset","cutoff","resonance","cutoff2","resonance2","amp_veltrack"};
const char* const stages[] = {"delay","attack","hold","decay","sustain","release","start","depth"};
const char* const lfos[] = {"freq","delay","fade","phase","wave","pitch","volume","cutoff","pan"};
// Build once per map, never at a note boundary.
std::map<std::string,int> targets() {
    std::map<std::string,int> names;
    for (int i=0;i<Amp;++i) names[simple[i]]=i;
    names["gain"]=Volume;
    names["pitch"]=Tune;
    for (int i=0;i<8;++i) {
        names["ampeg_"+std::string(stages[i])]=Amp+i;
        names["pitcheg_"+std::string(stages[i])]=Pitch+i;
        names["fileg_"+std::string(stages[i])]=Filter+i;
    }
    for (int i=0;i<6;++i) for (int k=0;k<9;++k)
        names["lfo"+std::to_string(i+1)+"_"+lfos[k]]=Lfo+i*9+k;
    return names;
}
void compile(Map& m, Region& r, const Json& j, const std::map<std::string,int>& names) {
    auto i = [&](const std::string& k,int d=0){return j[k].integer(d);};
    auto n = [&](const std::string& k,float d=0){return value(j,k,d);};
    auto fade = [&](const std::string& key) {
        return Fade{i("xfin_lo"+key,-2),i("xfin_hi"+key,-1),i("xfout_lo"+key,128),
                    i("xfout_hi"+key,129),j["xf_"+key+"curve"].str()=="gain"};
    };
    r.sample=i("sample",-1); r.right=i("right",-1);
    r.lo=i("lokey"); r.hi=i("hikey",127); r.root=std::clamp(i("pitch_keycenter",60),0,127);
    r.low=i("lovel"); r.high=i("hivel",127);
    r.keys=fade("key"); r.velocities=fade("vel");
    r.group=i("group"); r.offBy=i("off_by");
    r.poly=i("polyphony"); r.notePoly=i("note_polyphony");
    r.length=std::max(1,i("seq_length",1)); r.position=i("seq_position",1);
    r.randomLo=n("lorand"); r.randomHi=n("hirand",1);
    r.decay=n("rt_decay"); r.track=n("pitch_keytrack",100); r.base[VelTrack]=n("amp_veltrack",100);
    r.offsetRandom=n("offset_random"); r.ampRandom=n("amp_random");
    r.bendUp=n("bend_up",200); r.bendDown=n("bend_down",-200);
    r.keyTrack=n("fil_keytrack"); r.keyTrack2=n("fil2_keytrack"); r.keyCenter=n("fil_keycenter",60); r.velCut=n("fil_veltrack");
    r.start=std::max(0,i("loop_start")); r.stop=i("loop_end",100000000); r.end=i("end",100000000);
    r.crossfade=std::clamp(n("loop_crossfade"),0.f,60.f);
    const auto& mode=j["loop_mode"].str();
    r.mode=mode=="one_shot"?1:mode=="loop_continuous"?2:mode=="loop_sustain"?3:0;
    const auto& trig=j["trigger"].str();
    r.trigger=trig=="release"?2:trig=="release_key"?1:trig=="first"?3:trig=="legato"?4:0;
    r.pedal=j["sustain_sw"].str()!="off" && i("sustain_cc",64)==64;
    const auto& off=j["off_mode"].str();
    r.choke=off=="normal"?-1:off=="time"?n("off_time",.006f):.006f;
    r.sw=i("sw_last",i("sw_lolast",-1)); r.swHi=i("sw_hilast",r.sw); r.down=i("sw_down",-1); r.up=i("sw_up",-1); r.prev=i("sw_previous",-1);
    m.low=std::min(m.low,i("sw_lokey",r.sw<0?128:r.sw));
    m.high=std::max(m.high,i("sw_hikey",r.swHi));
    m.first=i("sw_default",m.first);
    r.linearCC=j["xf_cccurve"].str()=="gain";
    for (int f=0;f<2;++f) {
        const auto& t=j[f?"fil2_type":"fil_type"].str();
        r.type[f]=t.substr(0,3)=="hpf"?1:t.substr(0,3)=="bpf"?2:t.substr(0,3)=="brf"?3:0;
        r.poles[f]=t.find("1p")!=std::string::npos?1:t.find("4p")!=std::string::npos?4:2;
    }
    r.base[Gain]=r.base[Width]=100;
    for (int a=Amp;a<Lfo;a+=8) { r.base[a+4]=100; r.base[a+5]=.001f; }
    for (const auto& [k,x] : j.members()) {
        if (k.compare(0,13,"amp_velcurve_")==0 && !r.response) r.response=std::make_unique<Curve>(curve(j,"amp_velcurve_",true));
        auto target=names.find(k);
        if (target!=names.end()) {
            const int d=target->second;
            r.base[d]=n(k);
            if (d>=Lfo) r.lfos=std::max(r.lfos,(d-Lfo)/9+1);
            continue;
        }
        auto a=k.find("_vel2");
        if (a!=std::string::npos) {
            auto q=names.find(k.substr(0,a+1)+k.substr(a+5));
            if (q!=names.end()) r.velocity[q->second]=n(k);
        }
        a=k.rfind("cc");
        if (a==std::string::npos) continue;
        int cc=suffix(k,a+2,1023);
        if (cc<0) continue;
        auto prefix=k.substr(0,a);
        if (prefix=="lo" || prefix=="hi" || prefix.find("xf")==0) {
            if (std::any_of(r.gates.begin(),r.gates.end(),[&](auto& g){return g.cc==cc;})) continue;
            auto s="cc"+std::to_string(cc);
            r.gates.push_back({cc,i("lo"+s),i("hi"+s,127),i("xfin_lo"+s,-2),i("xfin_hi"+s,-1),i("xfout_lo"+s,128),i("xfout_hi"+s,129)});
            continue;
        }
        const auto stem=prefix.substr(0,prefix.find_last_of('_'));
        auto p=names.find(stem);
        if (p==names.end() || prefix.find("curve")!=std::string::npos) continue;
        const int d=p->second;
        if (d>=Lfo) r.lfos=std::max(r.lfos,(d-Lfo)/9+1);
        r.routes.push_back({cc,d,i(stem+"_curvecc"+std::to_string(cc),-1),n(k)});
    }
    r.base[Tune]+=100*n("transpose");
    r.base[Volume]+=n("group_volume")+n("master_volume")+n("global_volume");
}
int control(const Player& p,const Map& m,int c) {
    return c<128 && p.cc[c]?p.cc[c]-1:int(m.initial[c]*127+.5f);
}
Values settings(const Player& p,const Map& m,const Region& r,float vel,int key,float random) {
    Values a=r.base;
    for (int i=Amp;i<Lfo;++i) a[i]+=vel*r.velocity[i];
    for (auto& mod:r.routes) {
        int v=control(p,m,mod.cc);
        float x=mod.cc==131?vel:mod.cc==133?key/127.f:mod.cc==135?random:mod.cc==136?2*random-1:
            mod.cc>=150?m.initial[mod.cc]:v/127.f;
        v=int(unit(x)*127+.5f);
        if (mod.curve>=0 && mod.curve<128 && m.curves[mod.curve]) x=(*m.curves[mod.curve])[v];
        else if (mod.curve==1) x=2*x-1;
        else if (mod.curve==2) x=1-x;
        else if (mod.curve==3) x=1-2*x;
        else if (mod.curve==4) x=x*x;
        if (mod.dest==Gain) a[Gain]*=x*mod.amount*.01f;
        else a[mod.dest]+=x*mod.amount;
    }
    return a;
}
}
const std::vector<int>& recordings(const Map& m) { return m.samples; }
std::shared_ptr<const Map> read(const Json& doc) {
    if (doc["regions"].items().empty()) return {};
    auto m=std::make_shared<Map>();
    auto names=targets();
    for (auto& c:doc["curves"].items()) {
        int id=c["curve_index"].integer(-1);
        if (id>=0 && id<128) m->curves[id]=std::make_unique<Curve>(curve(c,"v",false));
    }
    const auto& init=doc["control"];
    for (int c=0;c<1024;++c) {
        auto s=std::to_string(c);
        m->initial[c]=unit(value(init,"set_hdcc"+s,value(init,"set_cc"+s)/127));
    }
    for (auto& j:doc["regions"].items()) {
        if (m->rows.size()>=8192) break;
        auto& r=m->rows.emplace_back();
        compile(*m,r,j,names);
        if (r.sample>=0) m->samples.push_back(r.sample);
        if (r.right>=0) m->samples.push_back(r.right);
    }
    std::sort(m->samples.begin(),m->samples.end());
    m->samples.erase(std::unique(m->samples.begin(),m->samples.end()),m->samples.end());
    return m;
}
void Head::end(float seconds) {
    if (time<0) { owner=0; return; }
    if (lift<0 || seconds<tail) { lift=time; tail=std::max(.0001f,seconds); }
}
void Player::reset() {
    std::fill_n(turns,128,0);
    std::fill_n(down,128,false);
    switchKey=previous=-1;
}
// 0 press, 1 physical key up under pedal, 2 damper up, 3 forced release.
void Player::event(const Map& m, Key& k, uint64_t owner, int action, double held) {
    const int key=k.note, vel=k.velocity;
    if (!action) {
        k.turn=turns[key]++;
        k.legato=std::any_of(down,down+128,[](bool x){return x;});
        down[key]=true;
        if (key>=m.low && key<=m.high) switchKey=key;
    } else {
        down[key]=false;
        for (auto& h:heads) if (h.owner==owner && size_t(h.region)<m.rows.size()) {
            const auto& r=m.rows[h.region];
            if (action==3) h.end(.004f);
            else if ((action==2 || !r.pedal) && r.mode!=1 && r.trigger!=1 && r.trigger!=2)
                h.end(settings(*this,m,r,h.velocity,h.key,h.random)[Amp+5]);
        }
        if (action==3) return;
    }
    for (int index=0;index<int(m.rows.size());++index) {
        const auto& r=m.rows[index];
        if (key<r.lo || key>r.hi || vel<r.low || vel>r.high ||
            k.random<r.randomLo || k.random>=r.randomHi || int(k.turn%r.length)+1!=r.position) continue;
        const int trigger=r.trigger==2 && !r.pedal?1:r.trigger;
        if (action ? !(trigger==action || (action==2 && trigger==1 && !k.lifted)) :
            !(trigger==0 || trigger==(k.legato?4:3))) continue;
        const int selected = switchKey<0?m.first:switchKey;
        if ((r.sw>=0 && (selected<r.sw || selected>r.swHi)) || (r.prev>=0 && r.prev!=previous)
            || (r.down>=0 && (r.down>127 || !down[r.down])) || (r.up>=0 && r.up<128 && down[r.up])) continue;
        float gain=r.keys.get(key)*r.velocities.get(vel);
        for (auto& g:r.gates) {
            int x=control(*this,m,g.cc);
            if (x<g.lo || x>g.hi) gain=0;
        }
        if (!gain) continue;
        const float v=vel/127.f, response=r.response?(*r.response)[vel]:v*v;
        auto a=settings(*this,m,r,v,key,k.random);
        const float weight=unit(std::fabs(a[VelTrack])*.01f);
        gain*=1-weight+weight*(a[VelTrack]<0?1-response:response);
        gain*=db((2*k.random-1)*r.ampRandom-float(held)*r.decay);
        Head* slot=nullptr;
        Head *old=nullptr,*same=nullptr;
        int count=0,notes=0;
        for (auto& h:heads) {
            if (!h.owner) { if (!slot) slot=&h; continue; }
            if (h.owner==owner || h.lift>=0) continue;
            if (r.group && h.offBy==r.group) h.end(h.choke);
            if (r.group!=h.group) continue;
            ++count;
            if (!old || h.owner<old->owner) old=&h;
            if (key==h.key) {
                ++notes;
                if (!same || h.owner<same->owner) same=&h;
            }
        }
        if (r.poly>0 && count>=r.poly && old) old->end(.005f);
        if (r.notePoly>0 && notes>=r.notePoly && same) same->end(.005f);
        if (r.sample<0) continue;
        if (!slot) slot=std::min_element(heads,heads+96,[](auto& a,auto& b){return a.owner<b.owner;});
        *slot={};
        slot->owner=owner; slot->region=index; slot->key=key; slot->group=r.group; slot->offBy=r.offBy;
        slot->random=k.random; slot->level=gain; slot->velocity=v; slot->choke=r.choke<0?a[Amp+5]:r.choke;
        slot->pos=std::max(0.f,a[Offset]+k.random*r.offsetRandom);
        slot->time=-std::max(0.f,a[Delay]);
    }
    if (!action) previous=key;
    else k.lifted=true;
}
namespace {
float envelope(const float* a,const Head& h,bool amp=false) {
    float t=float(h.lift<0?h.time:h.lift)-a[0];
    if (t<0) return 0;
    float y=1;
    if (t<a[1]) y=unit(a[6]*.01f)+(1-unit(a[6]*.01f))*t/a[1];
    else if ((t-=std::max(0.f,a[1])+a[2])>=0)
        y=1-(1-unit(a[4]*.01f))*unit(t/std::max(.00001f,a[3]));
    if (h.lift>=0) y*=unit(1-float(h.time-h.lift)/std::max(.0001f,amp?h.tail:a[5]));
    return y;
}
// Hermite with a periodic neighbour on BOTH sides after the first turn.
// Blend into the lead-in to the loop so its period stays exactly the same.
float readAt(FrameRef data, double pos, int stop, int loop, bool wrapped, int cross) {
    auto at=[&](int i) {
        if (loop>=0) {
            if (i>=stop) i=loop+(i-stop)%(stop-loop);
            if (wrapped && i<loop) i=stop-1;
            if (cross && i>=stop-cross) {
                const float x=float(stop-i)/cross;
                return data[i]*x + data[loop+i-stop]*(1-x);
            }
        }
        return data[std::clamp(i,0,stop-1)];
    };
    const int i=int(pos);
    const float f=float(pos-i),a=at(i-1),b=at(i),c=at(i+1),d=at(i+2);
    return b+.5f*f*(c-a+f*(2*a-5*b+4*c-d+f*(3*(b-c)+d-a)));
}
float filter(float x,float* z,float g,float q,int type,int poles) {
    if (poles==1) {
        float v=(x-z[0])*g/(1+g),low=z[0]+v;
        z[0]=low+v;
        return type?x-low:low;
    }
    for (int j=0;j<poles;j+=2) {
        const float band=(z[j]+g*(x-z[j+1]))/(1+g*(g+q)),low=z[j+1]+g*band;
        z[j]=2*band-z[j]; z[j+1]=2*low-z[j+1];
        x=type==0?low:type==1?x-q*band-low:type==2?band:x-q*band;
    }
    return x;
}
float wave(float t,int shape) {
    float x=t-std::floor(t);
    if (shape==0) return 1-4*std::fabs(x-.5f);
    if (shape==2) return x<.5f?1:-1;
    if (shape==3 || shape==4) return (shape==3?1:-1)*(2*x-1);
    return s88m::sin(6.2831853f*x);
}
}
float Player::render(const Map& m,const Bank& bank,uint64_t owner,double sr,float bend,float* l,float* right,
                     int n,float fade,float fadeStep,bool& sounding) {
    float peak=0;
    for (auto& h:heads) {
        if (h.owner!=owner) continue;
        if (size_t(h.region)>=m.rows.size()) { h.owner=0; continue; }
        auto& r=m.rows[h.region];
        if (size_t(r.sample)>=bank.samples.size()) { h.owner=0; continue; }
        const auto& a=bank.samples[r.sample];
        const auto& b=size_t(r.right)<bank.samples.size()?bank.samples[r.right]:a;
        if (!a.data || !b.data) continue;
        const int end=std::min({int(a.length()),int(b.length()),std::min(100000000,r.end)+1});
        const int stop=std::min(end,std::min(100000000,r.stop)+1);
        const int blend=std::min(r.start,int(r.crossfade*a.rate));
        // On pedal-up finish any transition already in progress before playing the tail.
        const bool finishing=h.exitBlend;
        bool loop=r.trigger!=1 && r.trigger!=2 && stop>=2 && r.start<=stop-2 &&
            (r.mode==2 || (r.mode==3 && (h.lift<0 || finishing)));
        int last=loop?stop:end, cross=loop?std::min(blend,stop-r.start):0;
        const auto v=settings(*this,m,r,h.velocity,h.key,h.random);
        float amp=.3f*h.level*v[Gain]*.01f;
        for (auto& g:r.gates) amp*=Fade{g.inLo,g.inHi,g.outLo,g.outHi,r.linearCC}.get(control(*this,m,g.cc));
        const float tuning=(h.key-r.root)*r.track+v[Tune]+std::fabs(bend)*.5f*(bend<0?r.bendDown:r.bendUp);
        const double step=ratio(tuning)*a.rate/sr;
        const float baseGain=amp*db(v[Volume]);
        for (int j=0;j<n;++j,h.time+=1/sr) {
            if (h.lift>=0 && h.time-h.lift>=h.tail) { h.owner=0; break; }
            if (h.time<0) continue;
            if (h.pos>=last) {
                if (!loop) { h.owner=0; break; }
                h.pos=r.start+std::fmod(h.pos-last,last-r.start);
                h.wrapped=true;
                if (h.exitBlend && h.lift>=0) { h.exitBlend=false; loop=false; cross=0; last=end; }
            }
            float pan=v[Pan], volume=v[Volume], pitch=tuning, cut=(h.key-r.keyCenter)*r.keyTrack+h.velocity*r.velCut;
            if (v[Pitch+7]) pitch+=v[Pitch+7]*envelope(&v[Pitch],h);
            if (v[Filter+7]) cut+=v[Filter+7]*envelope(&v[Filter],h);
            for (int k=0;k<r.lfos;++k) {
                const auto* f=&v[Lfo+9*k];
                const float t=float(h.time)-f[1];
                if (t<0 || !f[0]) continue;
                float y=wave(t*f[0]+f[3],int(std::clamp(f[4],0.f,100.f)))*(f[2]>0?unit(t/f[2]):1);
                pitch+=y*f[5]; volume+=y*f[6]; cut+=y*f[7]; pan+=y*f[8];
            }
            auto get=[&](auto& s){return readAt(s.data->data(),h.pos,last,loop?r.start:-1,h.wrapped,cross);};
            float x=get(a),y=&a==&b?x:get(b);
            h.exitBlend=loop && r.mode==3 && cross>0 && h.pos>=stop-cross;
            h.pos+=pitch==tuning?step:ratio(pitch)*a.rate/sr;
            for (int f=0;f<2;++f) if (v[Cut+2*f]>0) {
                const float hz=v[Cut+2*f]*ratio(f?(h.key-r.keyCenter)*r.keyTrack2:cut);
                const float g=s88m::tan(3.14159265f*std::clamp(hz/float(sr),.0001f,.47f));
                const float q=std::clamp(1.4142f/db(v[Res+2*f]),.05f,2.f);
                x=filter(x,h.filter[f][0],g,q,r.type[f],r.poles[f]);
                y=filter(y,h.filter[f][1],g,q,r.type[f],r.poles[f]);
            }
            const float mid=.5f*(x+y),side=.005f*(x-y)*v[Width];
            const float gain=(volume==v[Volume]?baseGain:amp*db(volume))*envelope(&v[Amp],h,true)*std::max(0.f,fade-(j+1)*fadeStep);
            const float pos=v[Position]*.01f;
            x=(mid*(1-pos)+side)*gain*std::sqrt(unit(1-pan*.01f));
            y=(mid*(1+pos)-side)*gain*std::sqrt(unit(1+pan*.01f));
            l[j]+=x; right[j]+=y;
            peak=std::max({peak,std::fabs(x),std::fabs(y)});
        }
        sounding|=h.owner!=0;
    }
    return peak;
}
}
