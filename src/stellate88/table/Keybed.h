// The fronts of the keys, in the frame of the player (or the room).
#pragma once
#include "World.h"
#include "PianoScale.h"

namespace s88::tabletop {
struct Keybed {
    Vec middle{54,0,73.1f}, along{0,1,0}, raised{7,0,1.5f};
    Vec point(float cm, bool black=false) const {
        return middle+along*cm+(black?raised:Vec{});
    }
    Vec key(int k) const {
        return point(PIANO_SCALE[k-21].key,(0x54a>>(k%12))&1);
    }
    // Roll, then pitch, about the foot of the case. The slopes and
    // vertical displacement come from the same three feet as the lid.
    static Keybed from(const Put& piano, Vec hang, const Put& player) {
        const float c=1/std::sqrt(1+hang.y*hang.y), s=c*hang.y;
        const float a=1/std::sqrt(1+hang.z*hang.z), b=a*hang.z;
        auto at=[&](float x,float y,float z) {
            const float h=a*z+b*y;
            return player.local(piano.place({c*x-s*h,a*y-b*z,hang.x+s*x+c*h}));
        };
        const Vec mid=at(-130,0,73.1f);
        return {mid,(at(-130,60,73.1f)-mid)*(1.f/60),at(-123,0,74.6f)-mid};
    }
};
}
