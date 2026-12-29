// MAIN=tests/table/contacts.cpp sh tests/table/bodies.sh build/next/bodies
#include "../../src/stellate88/table/Rings.h"
#include <cassert>
#include <cfenv>
#include "../../src/stellate88/table/Strung.h"
#include <cstdio>
using namespace s88::tabletop;

template<class Source>
double measure(int ms, Source play) {
    double power = 0;
    for (int i = 0; i < ms*48; i += STEP) {
        float l[STEP] = {}, r[STEP] = {};
        play(l,r);
        for (float v : l) power += double(v)*v;
    }
    assert(std::isfinite(power));
    return power;
}
// Count successive rim contacts in hundredths of a revolution.
// Two dents at different angles repeat with distance, even when
// one pipe turns twice as fast and shares the floor with another.
void rims() {
    Wreck floor;
    floor.setup(48000);
    int at[2][8] {}, count[2] {};
    for (int j = 0; j < 400; ++j) {
        for (int id : {0,1}) {
            const float turn = (id+1)*.01f;
            if (floor.rub(id,{},90,3,610,240,turn) && count[id] < 8)
                at[id][count[id]++] = j;
        }
    }
    for (int id : {0,1}) {
        assert(count[id] == 8);
        for (int j = 2; j < 8; ++j)
            assert(at[id][j]-at[id][j-2] == 100/(id+1));
    }
    assert(at[0][1]-at[0][0] != 2*(at[1][1]-at[1][0]));
}

int main() {
    rims();
    Vec ears[2] = {};
    Rings rings;
    rings.provision(48000);
    rings.listens(ears,900,800);
    auto frames = [&](float* l, float* r) {
        rings.step(STEP);
        rings.frames(l,r,STEP,0);
    };

    Moving m;
    Strike hit;
    hit.normal.z = 1; hit.push = 1e6f; hit.speed = 250;
    hit.slot = hit.other = -1; hit.on = 0;
    static World room;
    Bodies bodies;
    bodies.make();
    bodies.adopt();
    room.bodies = &bodies;
    Solid shell {Solid::CYLINDER,0,0,0,10,55};
    Of metal[] = {Of::BRASS, Of::BRASS};
    Kind bellKind {};
    bellKind.id = "bell";
    bellKind.of = metal;
    bellKind.solids = &shell;
    bellKind.parts = 1;
    bellKind.h = 55;
    bellKind.grams = m.grams = 3500;
    bellKind.w = bellKind.d = 20;
    room.put[0].kind = &bellKind;
    hit.body = m.slot = 0;
    m.whole = m.on = true;

    rings.collision(room,hit,m,Moving{},35);
    const double landing = measure(100,frames);
    measure(900,frames);
    Strike chip;
    chip.push = 100; chip.speed = 100;
    assert(rings.debris(chip,0));
    assert(!rings.debris(chip,0));
    rings.seam();
    assert(rings.debris(chip,0));
    rings.collision(room,hit,m,Moving{},35);
    const double repeat = measure(100,frames);
    measure(900,frames);
    room.rings = &rings;
    Strung<6> strings;
    strings.string(0,110,1,10,0,1,{});
    const auto radius = [&] { return std::hypot(strings.cr[0],strings.ci[0]); };
    const float original = radius();
    for (int i = 0; i < 10000; ++i) {
        strings.contact(0,2);
        strings.contact(0,0);
    }

    // Tiny internal forces must not cause floating point underflow.
    Wreck slab;
    slab.setup(48000);
    slab.crush({},1,0,100,1,true);
    std::feclearexcept(FE_UNDERFLOW);
    const auto recoil = measure(300,[&](float* l,float* r) { slab.play(l,r,STEP); });
    const bool grain = std::fetestexcept(FE_UNDERFLOW);
    std::feclearexcept(FE_UNDERFLOW);
    float transfer[STEP];
    measure(115000,[&](float* l,float* r) {
        rings.pickup(l,r,STEP,1,transfer);
    });
    const bool pickup = std::fetestexcept(FE_UNDERFLOW);
    room.conduct(0,NAN);
    room.conduct(1,256);
    room.conduct(2,-300);

    // A saved mount retains its detached pickup and sleeps on load.
    room.self = 0;
    room.things = 1;
    shell = Solid {Solid::BOX,0,0,0,40,40,8};
    metal[0] = Of::BRONZE;
    bodies.bare(room);
    Shard saved {0,-1,1u | (3u << 24),0,true,{},3500};
    bodies.breaks(room,&saved,1,0);
    bodies.restore(room);
    assert(bodies.thrownFrame(0));
    assert(bodies.settled(0));
    const float rim = bodies.of(0).rim;
    std::fprintf(stderr,"radius %.9g -> %.9g, underflows %d %d, rim %g, contact %g %g %g\n",
        original,radius(),grain,pickup,rim,room.contact[0],room.contact[1],room.contact[2]);

    rings.collision(room,hit,m,Moving{},35);
    const double reused = measure(100,frames);
    std::fprintf(stderr,"landing %g repeat %g reused %g\n",landing,repeat,reused);
    assert(landing > 0 && repeat > 0 && reused > 0);
    assert(radius() == original && original < 1);
    assert(!grain && !pickup && recoil > 0);
    assert(rim == 20);
    assert(!room.contact[0] && !room.contact[1] && !room.contact[2]);
}
