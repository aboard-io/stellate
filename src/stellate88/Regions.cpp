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
// Equal power with unity gain at center, including modulated pan.
std::pair<float,float> panGains(float pan) {
    if (pan==0) return {1,1};
    const float angle=std::clamp(pan,-100.f,100.f)*.007853981634f;
    const float c=s88m::cos(angle), s=s88m::sin(angle);
    return {c-s,c+s};
}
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
       Amp, Pitch=Amp+8, Filter=Pitch+8, Lfo=Filter+8, Eq=Lfo+6*9, Count=Eq+9 };
using Values = std::array<float,Count>;
struct Route { int cc, dest, curve; float amount; };
struct Gate { int cc, lo, hi, inLo, inHi, outLo, outHi; };
struct Fade {
    int a,b,c,d;
    bool linear;
    float get(int x) const {
        const float f = (b<=a?1:unit((float(x)-float(a))/(float(b)-float(a)))) * (d<=c?1:unit((float(d)-float(x))/(float(d)-float(c))));
        return linear ? f : std::sqrt(f);
    }
};
struct Region {
    int sample, right, lo, hi, low, high, root, group, offBy, poly, notePoly;
    int length, position, start, stop, end, mode, trigger, sw, swHi, down, up, prev;
    float randomLo, randomHi, decay, track, offsetRandom, ampRandom, crossfade, choke;
    float bendUp, bendDown, keyTrack, keyCenter, velCut, keyTrack2;
    int swLoKey, swHiKey, first, pedalLo, pedalHi;
    float shapes[3][3] {}, offShape;
    int eqType[3] {};
    bool pedalOnly, pedal, linearCC, explicitGain, decayZero;
    int type[2] {}, poles[2] {};
    Fade keys, velocities;
    Values base {}, velocity {};
    std::vector<Route> routes;
    std::vector<Gate> gates;
    std::unique_ptr<Curve> response;
    int lfos = 0;
};
}
// A page covers 64 consecutive regions. Intersect the key and velocity
// masks before fetching any DSP data, in file order even for wide splits.
struct SwitchRange {
    int lo, hi;
    uint64_t rows;
};
struct Page {
    std::shared_ptr<const Region> rows[64];
    // Each explicit switch range remembers its own last press. Rows
    // without an explicit range share the player's implicit switch.
    std::vector<SwitchRange> ranges;
    uint64_t selected[128] {}, defaults = 0;
    uint64_t attack[128] {}, release[128] {}, velocity[128] {}, pedals = 0;
};
struct Map {
    size_t size = 0;
    std::vector<std::shared_ptr<const Page>> pages;
    const Region& row(size_t n) const { return *pages[n/64]->rows[n%64]; }
    std::vector<int> samples;
    std::array<std::shared_ptr<const Curve>,128> curves;
    float initial[1024] {};
    int switchKey[128] {}, implicit[128] {};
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
    for (int i=0;i<3;++i) {
        const auto band="eq"+std::to_string(i+1);
        names[band+"_freq"]=Eq+3*i;
        names[band+"_bw"]=Eq+3*i+1;
        names[band+"_gain"]=Eq+3*i+2;
    }
    return names;
}
void compile(Region& r, const Json& j, const std::map<std::string,int>& names) {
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
    r.length=std::clamp(i("seq_length",1),1,65536); r.position=i("seq_position",1);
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
    r.swLoKey=std::max(0,i("sw_lokey"));
    r.swHiKey=std::min(127,i("sw_hikey",127));
    r.first=i("sw_default",-1);
    if (!j.has("sw_lokey") && !j.has("sw_hikey")) r.swLoKey=-1;
    r.pedalOnly=j.has("on_locc64") || j.has("on_hicc64");
    r.pedalLo=i("on_locc64"); r.pedalHi=i("on_hicc64",127);
    r.offShape=n("off_shape",-10.3616f);
    r.decayZero=i("ampeg_decay_zero",1)!=0;
    r.explicitGain=j.has("amplitude");
    for (int k=0;k<3;++k) {
        const std::string eg=k==0?"ampeg_":k==1?"pitcheg_":"fileg_";
        r.shapes[k][0]=n(eg+"attack_shape");
        r.shapes[k][1]=n(eg+"decay_shape",k?0:-10.3616f);
        r.shapes[k][2]=n(eg+"release_shape",k?0:-10.3616f);
        const auto type=j["eq"+std::to_string(k+1)+"_type"].str();
        r.eqType[k]=type=="lshelf"?1:type=="hshelf"?2:0;
        r.base[Eq+3*k]=k==0?50:k==1?500:5000;
        r.base[Eq+3*k+1]=1;
    }
    r.linearCC=j["xf_cccurve"].str()=="gain";
    for (int f=0;f<2;++f) {
        const auto& t=j[f?"fil2_type":"fil_type"].str();
        r.type[f]=t.substr(0,3)=="hpf"?1:t.substr(0,3)=="bpf"?2:t.substr(0,3)=="brf"?3:0;
        r.poles[f]=t.find("1p")!=std::string::npos?1:t.find("4p")!=std::string::npos?4:2;
    }
    r.base[Gain]=r.base[Width]=100;
    r.base[Amp+4]=100;
    for (int a=Amp;a<Lfo;a+=8) r.base[a+5]=.001f;
    for (const auto& [k,x] : j.members()) {
        if (k.compare(0,13,"amp_velcurve_")==0 && !r.response) r.response=std::make_unique<Curve>(curve(j,"amp_velcurve_",true));
        auto target=names.find(k);
        if (target!=names.end()) {
            const int d=target->second;
            r.base[d]=n(k);
            if (d>=Lfo && d<Eq) r.lfos=std::max(r.lfos,(d-Lfo)/9+1);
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
        if (d>=Lfo && d<Eq) r.lfos=std::max(r.lfos,(d-Lfo)/9+1);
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
        float x=mod.cc==131?vel:mod.cc==133?float(key)/127.f:mod.cc==135?random:mod.cc==136?2*random-1:
            mod.cc>=150?m.initial[mod.cc]:float(v)/127.f;
        v=int(unit(x)*127+.5f);
        if (mod.curve>=0 && mod.curve<128 && m.curves[mod.curve]) x=(*m.curves[mod.curve])[v];
        else if (mod.curve==1) x=2*x-1;
        else if (mod.curve==2) x=1-x;
        else if (mod.curve==3) x=1-2*x;
        else if (mod.curve==4) x=x*x;
        if (mod.dest==Gain && !r.explicitGain) a[Gain]*=x*mod.amount*.01f;
        else a[mod.dest]+=x*mod.amount;
    }
    return a;
}
}
static void indexRow(Map& m, Page& page, unsigned slot, const Region& r, bool add) {
    const int delta=add?1:-1;
    if (r.swLoKey>=0) {
        for (int k=r.swLoKey;k<=r.swHiKey;++k) m.switchKey[k]+=delta;
    } else {
        for (int k=std::max(0,r.sw);k<=std::min(127,r.swHi);++k) {
            m.switchKey[k]+=delta;
            m.implicit[k]+=delta;
        }
    }
    const uint64_t bit=uint64_t(1)<<slot;
    if (r.sw>=0) {
        for (int k=r.sw;k<=std::min(127,r.swHi);++k) page.selected[k]^=bit;
        if (r.first>=r.sw && r.first<=r.swHi) page.defaults^=bit;
        auto& ranges=page.ranges;
        const auto it=std::find_if(ranges.begin(),ranges.end(),[&](const SwitchRange& s){
            return s.lo==r.swLoKey && s.hi==r.swHiKey;
        });
        if (it==ranges.end()) ranges.push_back({r.swLoKey,r.swHiKey,bit});
        else if (!(it->rows^=bit)) ranges.erase(it);
    }
    if (r.pedalOnly) page.pedals^=bit;
    else {
        auto& keys=(r.trigger==1 || r.trigger==2)?page.release:page.attack;
        for (int k=std::max(0,r.lo);k<=std::min(127,r.hi);++k) keys[k]^=bit;
    }
    for (int v=std::max(0,r.low);v<=std::min(127,r.high);++v) page.velocity[v]^=bit;
}
static void samples(Map& m) {
    m.samples.clear();
    for (size_t i=0;i<m.size;++i) {
        const auto& r=m.row(i);
        if (r.sample>=0) m.samples.push_back(r.sample);
        if (r.right>=0) m.samples.push_back(r.right);
    }
    std::sort(m.samples.begin(),m.samples.end());
    m.samples.erase(std::unique(m.samples.begin(),m.samples.end()),m.samples.end());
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
    if (doc["regions"].items().size()>maxRegions) return {};
    std::shared_ptr<Page> page;
    for (const auto& j:doc["regions"].items()) {
        const unsigned slot=m->size++%64;
        if (!slot) { page=std::make_shared<Page>(); m->pages.push_back(page); }
        auto row=std::make_shared<Region>();
        compile(*row,j,names);
        page->rows[slot]=row;
        indexRow(*m,*page,slot,*row,true);
    }
    samples(*m);
    return m;
}

std::shared_ptr<const Map> edited(const Json& doc, const std::shared_ptr<const Map>& old,
                                  const Json& edits, int track) {
    if (!old || !edits.isArray() || old->size!=doc["regions"].size()) return read(doc);
    std::vector<size_t> changed;
    for (const auto& e:edits.items()) {
        const auto& p=e[0];
        if (p[0].str()!="tracks" || p[1].integer(-1)!=track) continue;
        if (p.size()>2 && p[2].str()!="patch") continue;
        if (p.size()>3 && p[3].str()!="sampler") continue;
        const size_t i=size_t(p[5].integer(-1));
        if (p[4].str()!="regions" || i>=old->size) return read(doc);
        changed.push_back(i);
    }
    if (changed.empty()) return old;
    std::sort(changed.begin(),changed.end());
    changed.erase(std::unique(changed.begin(),changed.end()),changed.end());
    auto m=std::make_shared<Map>(*old);
    const auto names=targets();
    bool remap=false;
    std::shared_ptr<Page> page;
    for (size_t i:changed) {
        auto& at=m->pages[i/64];
        if (page!=at) { page=std::make_shared<Page>(*at); at=page; }
        const auto& was=old->row(i);
        auto row=std::make_shared<Region>();
        compile(*row,doc["regions"][i],names);
        indexRow(*m,*page,i%64,was,false);
        page->rows[i%64]=row;
        indexRow(*m,*page,i%64,*row,true);
        remap|=was.sample!=row->sample || was.right!=row->right;
    }
    if (remap) samples(*m);
    return m;
}
void Head::end(float seconds, bool chokeNow) {
    if (time<0) { owner=0; return; }
    if (lift>=0 && seconds>=tail-(time-lift)) return;
    // A choke may interrupt an existing release. Continue from the actual
    // sounding level, never from the sustain level a second time.
    releaseLevel=amp;
    choked=chokeNow;
    lift=time;
    tail=std::max(chokeNow?.001f:.0001f,seconds);
}
void Player::reset() {
    std::fill(turns.begin(),turns.end(),0);
    std::fill_n(switches,128,0);
    std::fill_n(down,128,false);
    implicit=previous=-1;
}
void Player::stop(uint64_t owner) {
    for (auto& h:heads) if (h.owner==owner) {
        if (h.last[0]!=0 || h.last[1]!=0) {
            for (int c=0;c<2;++c) residual[c]+=h.last[c];
            remaining=-1;
        }
        h.owner=0;
    }
}
bool Player::pedal(const Map& m,int before,int after) const {
    for (const auto& page:m.pages) for (auto mask=page->pedals;mask;mask&=mask-1) {
        const auto& r=*page->rows[__builtin_ctzll(mask)];
        if (after>=r.pedalLo && after<=r.pedalHi && (before<r.pedalLo || before>r.pedalHi)) return true;
    }
    return false;
}
// 0 press, 1 physical key up under pedal, 2 damper up, 3 forced release, 4 pedal noise.
void Player::event(const Map& m, Key& k, uint64_t owner, int action, double held) {
    const int key=k.note, vel=k.velocity;
    const bool solo=k.preview>=0;
    if (!action && !solo) {
        if (m.switchKey[key]) switches[key]=owner;
        if (m.implicit[key]) implicit=key;
        k.legato=std::any_of(down,down+128,[](bool x){return x;});
        down[key]=true;
    } else if (action && action!=4) {
        if (!solo) down[key]=false;
        for (auto& h:heads) if (h.owner==owner && size_t(h.region)<m.size) {
            const auto& r=m.row(h.region);
            if (action==3) h.end(.004f,true);
            else if ((action==2 || !r.pedal) && r.mode!=1 && (solo || (r.trigger!=1 && r.trigger!=2)))
                h.end(settings(*this,m,r,h.velocity,h.key,h.random)[Amp+5]);
        }
        if (action==3 || solo) return;
    }
    if (solo && size_t(k.preview)>=m.size) return;
    bool mapped=false;
    size_t next=solo?size_t(k.preview)/64:0;
    uint64_t mask=0;
    while (mask || next<m.pages.size()) {
        if (!mask) {
            const auto& page=*m.pages[next++];
            if (solo) mask=uint64_t(1)<<(k.preview%64);
            else {
                const auto keys=action==4?page.pedals:action?page.release[key]:page.attack[key];
                mapped|=keys!=0;
                mask=keys & page.velocity[vel];
                for (const auto& range:page.ranges) if (mask & range.rows) {
                    int selected=implicit;
                    if (range.lo>=0) {
                        selected=-1;
                        uint64_t latest=0;
                        for (int j=range.lo;j<=range.hi;++j)
                            if (switches[j]>latest) { latest=switches[j]; selected=j; }
                    }
                    mask&=~range.rows | (selected<0?page.defaults:page.selected[selected]);
                }
                if (!mask) continue;
            }
        }
        const int index=int((next-1)*64)+__builtin_ctzll(mask);
        mask&=mask-1;
        if (solo) next=m.pages.size();
        const auto& r=m.row(index);
        float gain=1;
        if (!solo) {
            const int trigger=r.trigger==2 && !r.pedal?1:r.trigger;
            if (action==4) {
                const int x=control(*this,m,64);
                if (x<r.pedalLo || x>r.pedalHi) continue;
            } else if (action ? !(trigger==action || (action==2 && trigger==1 && !k.lifted)) :
                !(trigger==0 || trigger==(k.legato?4:3))) continue;
            if ((r.prev>=0 && r.prev!=previous)
                || (r.down>=0 && (r.down>127 || !down[r.down])) || (r.up>=0 && r.up<128 && down[r.up])) continue;
            gain=r.keys.get(key)*r.velocities.get(vel);
            for (auto& g:r.gates) {
                int x=control(*this,m,g.cc);
                if (x<g.lo || x>g.hi) gain=0;
            }
            if (gain==0) continue;
            if (r.length>1) {
                auto& turn=turns[index];
                const int position=turn+1;
                turn=position>=r.length?0:uint16_t(position);
                if (position!=r.position) continue;
            } else if (r.position!=1) continue;
            if (k.random<r.randomLo || k.random>=r.randomHi) continue;
        }
        const float v=float(vel)/127.f, response=r.response?(*r.response)[vel]:v*v;
        auto a=settings(*this,m,r,v,key,k.random);
        const float weight=unit(std::fabs(a[VelTrack])*.01f);
        gain*=1-weight+weight*(a[VelTrack]<0?1-response:response);
        gain*=db((2*k.random-1)*r.ampRandom-float(held)*r.decay);
        Head* slot=nullptr;
        Head *old=nullptr,*same=nullptr;
        int count=0,notes=0;
        for (auto& h:heads) {
            if (!h.owner) { if (!slot) slot=&h; continue; }
            if (h.owner==owner) continue;
            if (r.group && h.offBy==r.group) h.end(h.choke,true);
            if (h.lift>=0) continue;
            if (r.group!=h.group) continue;
            ++count;
            if (!old || h.owner<old->owner) old=&h;
            if (key==h.key) {
                ++notes;
                if (!same || h.owner<same->owner) same=&h;
            }
        }
        if (r.poly>0 && count>=r.poly && old) old->end(.005f,true);
        if (r.notePoly>0 && notes>=r.notePoly && same) same->end(.005f,true);
        if (r.sample<0) continue;
        if (!slot) slot=&*std::min_element(heads.begin(),heads.end(),[](auto& a,auto& b){
            if ((a.lift>=0)!=(b.lift>=0)) return a.lift>=0;
            // A new head has not rendered its first amplitude yet.
            const float x=a.strength*(a.time>0?a.amp:1), y=b.strength*(b.time>0?b.amp:1);
            return x!=y?x<y:a.owner<b.owner;
        });
        if (slot->owner) {
            remaining=-1;
            for (int c=0;c<2;++c) residual[c]+=slot->last[c];
        }
        *slot={};
        slot->owner=owner; slot->region=index; slot->key=action==4?r.root:key; slot->group=r.group; slot->offBy=r.offBy;
        slot->random=k.random; slot->level=gain; slot->velocity=v; slot->choke=r.choke<0?a[Amp+5]:r.choke;
        slot->strength=std::fabs(gain*a[Gain]*.01f*db(a[Volume]));
        slot->pos=std::max(0.f,a[Offset]+k.random*r.offsetRandom);
        slot->time=-std::max(0.f,a[Delay]);
    }
    if (!action && !solo && (!m.switchKey[key] || mapped)) previous=key;
    if (action) k.lifted=true;
}
namespace {
float shaped(float x,float shape) {
    if (x<=0 || x>=1 || std::fabs(shape)<.0001f) return unit(x);
    const float s=std::clamp(shape,-20.f,20.f);
    return s88m::expm1(x*s)/s88m::expm1(s);
}
float envelope(const float* a,const Head& h,const Region& r,int eg) {
    const float* shape=r.shapes[eg];
    if (!eg && h.lift>=0)
        return h.releaseLevel*(1-shaped(float(h.time-h.lift)/h.tail,h.choked?r.offShape:shape[2]));
    float t=float(h.lift<0?h.time:h.lift)-a[0];
    if (t<0) return 0;
    float y=1;
    if (t<a[1]) y=unit(a[6]*.01f)+(1-unit(a[6]*.01f))*shaped(t/a[1],shape[0]);
    else if ((t-=std::max(0.f,a[1])+a[2])>=0) {
        const float decay=a[3]>0?shaped(t/a[3],shape[1]):1;
        const float sustain=unit(a[4]*.01f);
        y=!eg && r.decayZero?std::max(sustain,1-decay):1-(1-sustain)*decay;
    }
    if (h.lift>=0) y*=1-shaped(float(h.time-h.lift)/std::max(.0001f,a[5]),shape[2]);
    return y;
}
// Bell and shelves in topology-preserving state-variable form. Coefficients
// are constant over the span, integrators are private to each head/channel.
struct Band {
    float g,q,band,low,dry;
    Band() = default;
    Band(const float* v,int type,float sr) {
        const float a=db(std::clamp(v[2],-48.f,48.f)*.5f);
        g=s88m::tan(3.14159265f*std::clamp(v[0]/sr,.0001f,.47f));
        q=2*s88m::sinh(.34657359f*std::clamp(v[1],.001f,4.f));
        dry=1;
        if (!type) { q/=a; band=q*(a*a-1); low=0; }
        else if (type==1) { g/=std::sqrt(a); band=q*(a-1); low=a*a-1; }
        else { g*=std::sqrt(a); dry=a*a; band=q*(a-dry); low=1-dry; }
    }
    float apply(float x,float* z) const {
        const float b=(z[0]+g*(x-z[1]))/(1+g*(g+q)), l=z[1]+g*b;
        z[0]=2*b-z[0]; z[1]=2*l-z[1];
        return dry*x+band*b+low*l;
    }
};
// Hermite with a periodic neighbour on BOTH sides after the first turn.
// Blend into the lead-in to the loop so its period stays exactly the same.
float readAt(FrameRef data, double pos, int stop, int loop, bool wrapped, int cross) {
    auto at=[&](int i) {
        if (loop>=0) {
            if (i>=stop) i=loop+(i-stop)%(stop-loop);
            if (wrapped && i<loop) i=stop-1;
            if (cross && i>=stop-cross) {
                const float x=float(stop-i)/float(cross);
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
float wave(float t,int shape,float random) {
    float x=t-std::floor(t);
    if (shape==0) return 1-4*std::fabs(x-.5f);
    constexpr float width[]={.75f,.5f,.25f,.125f};
    if (shape>=2 && shape<=5) return x<width[shape-2]?1:-1;
    if (shape==6 || shape==7) return (shape==6?1:-1)*(2*x-1);
    if (shape==12) {
        uint32_t u=uint32_t(std::fabs(std::fmod(std::floor(t),16777216.f)))+uint32_t(random*16777216);
        u^=u>>16; u*=0x7feb352du; u^=u>>15;
        return float(u>>8)/8388608-1;
    }
    return s88m::sin(6.2831853f*x);
}
}
float Player::render(const Map& m,const Bank& bank,uint64_t owner,double sr,float pitchBend,float* l,float* right,
                     int n,float fade,float fadeStep,bool& sounding,float* output) {
    output[0]=output[1]=0;
    float peak=0;
    for (auto& h:heads) {
        if (h.owner!=owner) continue;
        if (size_t(h.region)>=m.size) { h.owner=0; continue; }
        auto& r=m.row(h.region);
        if (size_t(r.sample)>=bank.samples.size()) { h.owner=0; continue; }
        const auto& a=bank.samples[r.sample];
        const auto& b=size_t(r.right)<bank.samples.size()?bank.samples[r.right]:a;
        if (!a.data || !b.data) continue;
        // A separate SFZ right-hand recording takes precedence over a stereo bank entry.
        const auto& other = r.right < 0 && a.right ? a.right : b.data;
        const int end=std::min({int(a.length()),int(b.length()),std::min(100000000,r.end)+1});
        const int stop=std::min(end,std::min(100000000,r.stop)+1);
        const int blend=std::min(r.start,int(r.crossfade*float(a.rate)));
        // On release, fade the periodic signal back into the unwrapped recording.
        if (h.exitBlend && h.lift>=0 && h.exitAt<0) h.exitAt=h.pos;
        bool loop=r.trigger!=1 && r.trigger!=2 && stop>=2 && r.start<=stop-2 &&
            (r.mode==2 || (r.mode==3 && h.lift<0));
        int last=loop?stop:end, cross=loop?std::min(blend,stop-r.start):0;
        const auto v=settings(*this,m,r,h.velocity,h.key,h.random);
        float amp=.3f*h.level*v[Gain]*.01f;
        for (auto& g:r.gates) amp*=Fade{g.inLo,g.inHi,g.outLo,g.outHi,r.linearCC}.get(control(*this,m,g.cc));
        const float tuning=float(h.key-r.root)*r.track+v[Tune]+std::fabs(pitchBend)*(pitchBend<0?r.bendDown:r.bendUp);
        const double step=ratio(tuning)*float(a.rate)/sr;
        const float baseGain=amp*db(v[Volume]);
        h.strength=std::fabs(baseGain)/.3f;
        const auto balance=panGains(v[Pan]);
        Band bands[3];
        for (int i=0;i<3;++i) if (v[Eq+3*i+2]!=0) bands[i]=Band(&v[Eq+3*i],r.eqType[i],float(sr));
        for (int j=0;j<n;++j,h.time+=1/sr) {
            if (h.lift>=0 && h.time-h.lift>=h.tail) { h.owner=0; break; }
            if (h.time<0) continue;
            if (h.pos>=last) {
                if (!loop) { h.owner=0; break; }
                h.pos=r.start+std::fmod(h.pos-last,last-r.start);
                h.wrapped=true;
            }
            float pan=v[Pan], volume=v[Volume], pitch=tuning, cut=(float(h.key)-r.keyCenter)*r.keyTrack+h.velocity*r.velCut;
            if (v[Pitch+7]!=0) pitch+=v[Pitch+7]*envelope(&v[Pitch],h,r,1);
            if (v[Filter+7]!=0) cut+=v[Filter+7]*envelope(&v[Filter],h,r,2);
            for (int k=0;k<r.lfos;++k) {
                const auto* f=&v[Lfo+9*k];
                const float t=float(h.time)-f[1];
                if (t<0 || f[0]==0) continue;
                float y=wave(t*f[0]+f[3],int(std::clamp(f[4],0.f,100.f)),h.random)*(f[2]>0?unit(t/f[2]):1);
                pitch+=y*f[5]; volume+=y*f[6]; cut+=y*f[7]; pan+=y*f[8];
            }
            auto get=[&](FrameRef frames){
                float out=readAt(frames,h.pos,last,loop?r.start:-1,h.wrapped,cross);
                if (h.exitAt>=0 && stop>=2 && r.start<=stop-2 && h.pos<h.exitAt+blend) {
                    const float mix=1-unit(float(h.pos-h.exitAt)/float(blend));
                    const double periodic=h.pos<stop?h.pos:r.start+std::fmod(h.pos-stop,stop-r.start);
                    out+=mix*(readAt(frames,periodic,stop,r.start,h.wrapped || h.pos>=stop,std::min(blend,stop-r.start))-out);
                }
                return out;
            };
            float x=get(a.data->data()),y=other==a.data?x:get(other->data());
            h.exitBlend=loop && r.mode==3 && cross>0 && h.pos>=stop-cross;
            h.pos+=pitch==tuning?step:ratio(pitch)*float(a.rate)/sr;
            for (int f=0;f<2;++f) if (v[Cut+2*f]>0) {
                const float hz=v[Cut+2*f]*ratio(f?(float(h.key)-r.keyCenter)*r.keyTrack2:cut);
                const float g=s88m::tan(3.14159265f*std::clamp(hz/float(sr),.0001f,.47f));
                const float q=std::clamp(1.4142f/db(v[Res+2*f]),.05f,2.f);
                x=filter(x,h.filter[f][0],g,q,r.type[f],r.poles[f]);
                y=filter(y,h.filter[f][1],g,q,r.type[f],r.poles[f]);
            }
            for (int i=0;i<3;++i) if (v[Eq+3*i+2]!=0) {
                x=bands[i].apply(x,h.eq[i][0]); y=bands[i].apply(y,h.eq[i][1]);
            }
            h.amp=envelope(&v[Amp],h,r,0);
            const float mid=.5f*(x+y),side=.005f*(x-y)*v[Width];
            const float gain=(volume==v[Volume]?baseGain:amp*db(volume))*h.amp*std::max(0.f,fade-float(j+1)*fadeStep);
            const float pos=v[Position]*.01f;
            const auto gains=pan==v[Pan]?balance:panGains(pan);
            x=(mid*(1-pos)+side)*gain*gains.first;
            y=(mid*(1+pos)-side)*gain*gains.second;
            l[j]+=x; right[j]+=y;
            h.last[0]=x; h.last[1]=y;
            if (j==n-1) { output[0]+=x; output[1]+=y; }
            peak=std::max({peak,std::fabs(x),std::fabs(y)});
        }
        sounding|=h.owner!=0;
    }
    return peak;
}
}
