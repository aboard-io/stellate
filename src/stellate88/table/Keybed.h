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
    // A fallen case and a free one already include the tilt of the feet.
    static Pose pose(const World& w, int slot) {
        if (w.bodies && w.bodies->hangs(slot)) return w.bodies->stood(w, slot);
        const Put& p = w.put[slot];
        return { {p.x, p.y, 0}, about({0,0,1}, p.turn) };
    }
    static Keybed from(Pose pose, const Put& player) {
        auto at=[&](float x,float y,float z) {
            return player.local(tabletop::point(pose, {x,y,z}));
        };
        const Vec mid=at(-130,0,73.1f);
        return {mid,(at(-130,60,73.1f)-mid)*(1.f/60),at(-123,0,74.6f)-mid};
    }
};
}
