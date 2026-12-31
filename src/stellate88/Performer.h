// A track has one pair of hands, one breath and one wind chest. Event-time
// integration keeps the result independent of render order and callback size.
#pragma once
#include "Maths.h"
#include "GestureFit.h"
#include "ScorePlayer.h"
#include "Touch.h"
#include "ReedAir.h"
#include <algorithm>
#include <cmath>
#include <cstdint>

namespace s88 {
// Normalized onset measurement. Fade the correction back to the native
// sustain, without extrapolating an isolated attack over a long phrase.
inline float onsetProfile(int family,float velocity,float seconds) {
    const float ms=1000*seconds;
    if(ms>=450) return 1;
    const auto& row=gestureFit[family];
    const float mix=std::clamp((velocity-.32f)*2,0.f,1.f);
    auto at=[&](int i){return row[0][i]+mix*(row[1][i]-row[0][i]);};
    int i=0;
    while(i<7 && ms>gestureMs[i+1]) ++i;
    const float end=i==7?450:gestureMs[i+1];
    return at(i)+((i==7?1.f:at(i+1))-at(i))*(ms-gestureMs[i])/(end-gestureMs[i]);
}

// A fretted hand has four fingers. The index can barre several courses,
// provided there is no open or lower fret inside the barre.
struct Grip {
    int fret[6]={-1,-1,-1,-1,-1,-1};
    bool reaches(int string,int next) const {
        int lo=128, hi=0, fingers=0, a=6,b=-1;
        for(int s=0;s<6;++s){
            const int f=s==string?next:fret[s];
            if(f<=0)continue;
            if(f<lo){lo=f;a=b=s;}
            else if(f==lo)b=s;
            hi=std::max(hi,f);
            ++fingers;
        }
        if(hi-lo>(lo>=7?5:4))return false;
        int saved=0;
        for(int s=a;s<=b;++s){
            const int f=s==string?next:fret[s];
            if(f>=0 && f<lo)return fingers<=4;
            if(s>a && f==lo)++saved;
        }
        return fingers-saved<=4;
    }
};
struct Gesture {
    float length=0, lean=0;     // (as it was thrown)
    uint8_t join=0;
    float scored=0;             // how much of the score player there was, 0..1
    uint32_t arm = 0;
    // A dot asks for a bounce. A short repeated note suggests one too.
    float brisk() const {
        if (join == JOIN_SLUR || travel > 0) return 0;
        if (join == JOIN_LIFTED) return 1;
        if (length <= 0) return 0;
        return std::clamp((.33f - length) * 4, 0.f, .8f);
    }
    touch::Stroke hit; // (what this stroke is like: Touch.h)
    int hand=-1, finger=-1;
    float phrase=0, reach=0;
    // Time to the previous distinct attack. Chord notes share the first
    // stroke's spacing and picking direction, regardless of their order.
    float interval=0, side=0;
    float bowPath(float time) const {return travel+time*speed;}
    float bowPosition(float time) const {
        const float x=bowPath(time);
        const float pos=(int(x)%2)?1-(x-float(int(x))):x-float(int(x));
        return stroke>0?pos:1-pos;
    }
    uint64_t start = 0;
    int slot = -1, previous = -1;
    float connection = 0, stroke = 1, travel = 0, touch = 0, neck = -1, speed = 0;
};
// what a note brings the player: the dice of the track's hands, how many seconds it is written to last (0: not known),
// sixteenths a second, and its place in the song in sixteenths, unrounded (-1: a live note)
// lean: what the score asked of a held note there, dB; scored: how much of the score player there is, 0..1 (ScorePlayer.h)
struct Chest : touch::Bellows {};
struct Throw {
    uint32_t hands = 0;
    float length = 0, rate = 8;
    double at = -1;
    float lean = 0;
    uint8_t join = 0;
    float scored = 0;
    bool reed = false;
    double place = -1; // position within the pass, independent of loop count
};
struct Performer {
    ReedAir reeds;
    touch::Arm arm;
    // One bellows for the instrument, by the place in the song (Engine::windOf), so it is the same wherever playing began and no key
    // moves it: a turn every half bar, bar or two bars, near two and a half seconds. How many it is, is settled once, by the
    // first it is asked for: a tempo that changes under it hurries it, and does not send it elsewhere
    Chest wind;
    uint64_t windAt = ~uint64_t(0);
    float wayLong = 0;          // sixteenths
    const Chest& bellows(uint32_t seed, double at, float rate, float settled, uint64_t now) {
        if (windAt == now) return wind;
        if (wayLong <= 0) wayLong = settled > 9.f ? 32.f : settled > 4.5f ? 16.f : 8.f;
        windAt = now;
        static_cast<touch::Bellows&>(wind) = touch::bellows(seed, at / double(wayLong), wayLong / rate);
        return wind;
    }
    struct Hand {
        uint64_t when=0;
        int last=-1;
        float center=0;
    } hands[2];
    struct Key {int key=-1,hand=-1,finger=-1,pg=-1;} down[32];
    float intensity=0, pace=0, accent=0;
    // Causal two-hand assignment. Held fingers cannot cross. A negative
    // finger marks an unplayable extension, keeping the requested note.
    void keyboard(Gesture& g,int key,uint64_t now,double sr) {
        float best=1e6f;
        for(int h=0;h<2;++h){
            const Hand& hand=hands[h];
            const bool active=hand.last>=0 && double(now-hand.when)<1.2*sr;
            const float center=active?hand.center:(h?67.f:49.f);
            int lo=key,hi=key,count_=0;
            for(auto& k:down)if(k.hand==h && k.finger>=0){
                lo=std::min(lo,k.key);hi=std::max(hi,k.key);
                ++count_;
            }
            const bool outside=count_>=5 || hi-lo>12;
            float cost=std::abs(float(key)-center)+.25f*(float(hi-lo))+(outside?1000.f:0.f);
            if(active)cost+=.18f*float(std::abs(hand.last-key));
            if(cost>=best)continue;
            best=cost;g.hand=h;g.finger=outside?-1:2;
            g.previous=active?hand.last:-1;
            g.connection=active?std::max(0.f,1-float((double(now-hand.when))/sr)/.65f):0;
            g.reach=std::min(1.f,float(hi-lo)/12);
        }
        auto& hand=hands[g.hand];
        down[g.slot]={key,g.hand,g.finger};
        if(g.finger<0)return;
        // Re-evaluate the grip when a finger lands. Never retrigger the
        // hammers already struck. Reserve fingers for the remaining keys.
        int order[5],n=0;
        for(int i=0;i<32;++i)if(down[i].hand==g.hand && down[i].finger>=0){
            int j=n++;
            while(j && down[order[j-1]].key>down[i].key){order[j]=order[j-1];--j;}
            order[j]=i;
        }
        const int low=down[order[0]].key, high=down[order[n-1]].key;
        if(n>1)hand.center=.5f*(float(low+high));
        else if(hand.last<0 || double(now-hand.when)>=sr*1.2)hand.center=float(key);
        else hand.center=std::clamp(hand.center,float(key-5),float(key+5));
        int next=0;
        for(int i=0;i<n;++i){
            auto& k=down[order[i]];
            const int finger=std::clamp(int(2.5f+(float(k.key)-hand.center)/2.6f),next,5-n+i);
            next=finger+1;
            k.finger=g.hand?finger:4-finger;
        }
        g.finger=down[g.slot].finger;
        hand.last=key;hand.when=now;
    }
    int sound = -1, last = -1;
    bool slurred = false; float tied = 0; // (the stroke under way: it goes on from the last, and how closely)
    uint64_t changed = 0, attack = 0;
    unsigned held = 0, count = 0;
    float interval = 0;
    float spent = 0, drop = 0, effort = 0, stroke = 1, travel = 0;
    float speed() const { return .29f+.22f*effort; }

    float seconds(uint64_t now, double sr) const {
        return now > changed ? float((double(now-changed))/sr) : 0.f;
    }
    // how long since the last key was let go, 0 while one is held; a stroke goes on over a gap no longer than a bow's lift
    bool flows(uint64_t now,double sr,int pg,int key,uint8_t join=JOIN_ANY) const {
        if (join>=JOIN_STROKE) return false;
        if (join==JOIN_SLUR) return pg==sound && last>=0 && (held || seconds(now,sr)<=.35f);
        return pg==sound && last>=0 && key!=last && double(now-attack)>=.03*sr && (held || seconds(now,sr)<=.03f);
    }
    float air(float dt) const {
        return held ? std::min(1.f,spent+dt*(.07f+.09f*effort)) : std::max(0.f,spent-1.8f*dt);
    }
    float chest(float dt) const {
        unsigned keys = 0;
        for (unsigned m=held;m;m &= m-1) ++keys;
        return chestDrop(keys, drop, dt);
    }
    static float chestDrop(unsigned keys, float previous, float dt) {
        const float target = .018f*float(std::min(keys,6u));
        const float x = dt / (keys ? .065f : .13f);
        return target+(previous-target)/(1+x*(1+.5f*x));
    }
    void advance(uint64_t now,double sr) {
        const float dt=seconds(now,sr);
        spent=air(dt); drop=chest(dt);
        if (held) travel+=dt*speed();
        changed=now;
    }
    Gesture press(uint64_t now,double sr,int pg,int slot,int key,float vel,bool slur,bool piano=false,const Throw& dice={}) {
        // A sound change cannot close pallets still held in another registration.
        if (now < changed || (pg != sound && reeds.demand == 0)) {
            const auto kept = arm;
            *this = {};
            arm = kept;
        }
        sound = pg;
        if (dice.hands && arm.sound!=pg) { arm={}; arm.sound=pg; }
        const float gap=held ? 0.f : seconds(now,sr);
        const float elapsed = seconds(now,sr);
        advance(now,sr);
        const bool fresh=last<0 || gap>.55f;
        const bool with=!fresh && (dice.hands ? arm.with(dice.at,now,sr) : double(now-attack)<.03*sr);
        // (what is written at one place is one stroke, decided by its first note: a chord under a slur is one step of it)
        const bool chord=with && (!slur || dice.join==JOIN_SLUR);
        if (dice.reed) {
            const bool phrase = last < 0 || gap > .14f;
            const uint32_t place = dice.place >= 0 ? touch::tick(dice.place) : arm.live + 1;
            reeds.open(slot, key, vel, elapsed, now, dice.hands ^ (place * 0x9E3779B9u),
                       phrase, chord && !phrase, dice.place < 0);
        }
        if (!chord) slurred=slur;
        if (fresh) { stroke=1; travel=0; count=0; }
        else if (!chord && !slur) {
            if (int(travel)%2==0) stroke=-stroke;
            travel=0;
        }
        Gesture g;
        g.arm=dice.hands;
        g.length=dice.length; g.lean=dice.lean; g.join=dice.join; g.scored=dice.scored;
        g.start=now; g.slot=slot; g.stroke=stroke; g.travel=travel;
        if (!fresh && !chord) {
            g.previous=last;
            g.connection=tied=std::max(0.f,1-gap/.36f);
        }
        if (chord && slurred) { g.previous=key; g.connection=tied; }
        // A small, repeatable change of touch. No jitter in MIDI or event times.
        if (dice.hands) {
            // (by when the strokes begin alone: when a key was let go is known only to the block)
            g.hit=arm.stroke(dice.hands,dice.at,key,now,sr,chord,dice.length,dice.rate);
            if (chord && slurred) { g.hit.weak=false; g.hit.turn=0; g.hit.carry=arm.sounding.carry; }
            else if (slur) { g.hit.weak=false; g.hit.turn=0; g.hit.carry=arm.sounding.on && now>arm.since ? touch::pushAt(arm.sounding,float(double(now-arm.since)/sr)) : 0.f; }
            arm.sounding=g.hit; arm.since=now;
        }
        if (!chord) {
            interval = fresh ? 0.f : float(double(now-attack)/sr);
            ++count;
        }
        g.interval = interval;
        g.side = interval > 0 ? (count%2 ? 1.f : -1.f) : 0.f;
        const uint32_t h=(count*2654435761u+unsigned(key)*2246822519u);
        g.touch=g.hit.on ? touch::Dice(g.hit.dice^0x7F4Au).bi() : float(h>>24)/127.5f-1;
        if (!chord) {
            if(fresh){intensity=vel;pace=0;}
            const float quick=fresh ? 0.f : std::max(0.f,1-float((double(now-attack))/sr)/.5f);
            // Follow accents and changes in pace without changing event times.
            accent=fresh?0.f:std::clamp(1.6f*(vel-intensity)+.35f*(quick-pace),-1.f,1.f);
            intensity+=.26f*(vel-intensity);
            pace+=.3f*(quick-pace);
            attack=now; effort=vel;
        }
        g.phrase=accent;
        down[slot]={};
        if(piano)keyboard(g,key,now,sr);
        down[slot].pg = pg;
        g.speed=speed();
        last=key;
        held|=1u<<slot;
        return g;
    }
    void lift(uint64_t now,double sr,int pg,int slot) {
        if (slot < 0 || pg != down[slot].pg || !(held & (1u << slot))) return;
        if (reeds.slotLoad[slot] > 0.f) reeds.change(slot, 0, seconds(now,sr));
        advance(now,sr);
        down[slot]={};
        held &= ~(1u<<slot);
    }
};
}
