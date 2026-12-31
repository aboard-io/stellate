// Standalone control-state checks, no audio or external dependencies.
#include "../src/stellate88/Performer.h"
#include <cassert>
#include <cmath>

int main() {
    for (int sr : {44100,48000,96000}) {
        s88::Performer hands;
        auto left=hands.press(0,sr,0,0,43,.6f,false,true);
        auto right=hands.press(0,sr,0,1,72,.6f,false,true);
        assert(left.hand==0 && right.hand==1);
        auto low=hands.press(sr/5,sr,0,2,47,.8f,false,true);
        assert(low.previous==43 && low.hand==0 && low.finger<left.finger && low.phrase>0);
        hands.lift(sr/3,sr,0,2);
        assert(hands.down[2].hand==-1);
        s88::Grip shape;
        shape.fret[0]=1;shape.fret[1]=3;shape.fret[2]=3;shape.fret[3]=2;
        assert(shape.reaches(4,1) && !shape.reaches(4,7));
        shape.fret[4]=0;
        assert(!shape.reaches(5,1));
        assert(s88::onsetProfile(2,.4f,0)<s88::onsetProfile(2,.4f,.2f));
        assert(s88::onsetProfile(2,.4f,.5f)==1);
        // Two registrations can share the chest. An old note-off cannot
        // lift a replacement in the same slot.
        s88::Performer reeds;
        s88::Throw air;
        air.reed = true;
        reeds.press(0,sr,0,0,40,.5f,false,false,air);
        const float lowLoad = reeds.reeds.demand;
        reeds.press(sr/5,sr,1,1,72,.5f,false,false,air);
        assert(reeds.held == 3 && reeds.reeds.demand > lowLoad && reeds.reeds.start == 0);
        reeds.lift(sr/4,sr,0,0);
        assert(reeds.held == 2 && reeds.reeds.demand == reeds.reeds.slotLoad[1]);
        reeds.lift(sr/3,sr,0,1);
        assert(reeds.held == 2);
        reeds.lift(sr/2,sr,1,1);
        assert(!reeds.held && reeds.reeds.demand == 0);
        s88::Performer pool;
        for(int i=0;i<32;++i)pool.press(0,sr,1,i,40+i,.5f,false,true);
        assert(pool.held==0xffffffffu);
        for(int i=0;i<32;++i){
            pool.lift(sr,sr,1,i);
            pool.press(sr,sr,1,i,50+i,.5f,false,true);
        }
        for(int i=0;i<32;++i)pool.lift(sr*2,sr,1,i);
        assert(!pool.held);
        s88::Performer p;
        const auto first=p.press(0,sr,0,0,60,.8f,false);
        assert(first.previous<0 && p.air(0)==0);
        const auto next=p.press(sr/100,sr,0,1,64,.8f,false);
        assert(next.stroke==first.stroke && next.previous<0);
        const float loaded=p.chest(.2f);
        assert(loaded>.018f && loaded<=.036f);
        p.lift(sr/4,sr,0,1);
        assert(p.chest(.2f)<loaded && p.held==1);
        const auto slur=p.press(sr/2,sr,0,0,62,.7f,true);
        assert(slur.previous==64 && slur.stroke==first.stroke && slur.travel>0);
        assert(slur.connection==1 && p.air(8)==1);
        p.lift(sr,sr,0,0);
        assert(p.held==0 && p.air(.7f)==0);
        auto near=p.press(sr+sr/12,sr,0,0,60,.6f,false);
        assert(near.stroke==-slur.stroke && near.connection>0);
        p.lift(2*sr,sr,0,0);
        auto rest=p.press(3*sr,sr,0,0,60,.8f,false);
        assert(rest.touch==first.touch && rest.previous<0 && rest.travel==0);
        p.press(4*sr,sr,2,1,61,.8f,false);
        assert(p.held==2 && p.spent==0 && p.drop==0);
        p.lift(5*sr,sr,0,1);
        assert(p.held==2);
    }
}
