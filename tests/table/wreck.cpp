// WITH="src/stellate88/PreparedStrings.cpp src/stellate88/Piano.cpp" MAIN=tests/table/wreck.cpp OUT=build/next/wreck sh tests/table/bodies.sh build/next/bodies
#include "../../src/stellate88/table/Rings.h"
#include "../../src/stellate88/PreparedStrings.h"
#include <cassert>
#include <cstdio>
using namespace s88::tabletop;

struct Energy {
    double power = 0, difference = 0;
    float previous = 0;
    void add(const float* x) {
        for (int k = 0; k < STEP; ++k) {
            assert(std::isfinite(x[k]));
            power += x[k] * x[k];
            difference += (x[k] - previous) * (x[k] - previous);
            previous = x[k];
        }
    }
};
template<class Source>
Energy measure(int ms, Source play) {
    Energy e;
    for (int i = 0; i < ms*48; i += STEP) {
        float l[STEP] = {}, r[STEP] = {};
        play(l,r);
        e.add(l);
    }
    return e;
}
int main() {
    Vec ears[2] = {};
    Rings rings;
    rings.provision(48000);
    rings.listens(ears,900,800);
    auto frames = [&](float* l, float* r) {
        rings.step(STEP);
        rings.frames(l,r,STEP,0);
    };
    // The floor under the frame loses its low modes quickly.
    Moving m;
    m.launched = true; m.grams = 80000;
    Strike hit;
    hit.normal.z = 1; hit.push = 1e6f; hit.speed = 250;
    hit.slot = hit.other = -1; hit.on = 0;
    rings.bears(hit,m,true);
    auto floor = [&](float* l, float* r) { rings.step(STEP); rings.play(l,r,STEP,0); };
    const auto first = measure(100,floor);
    assert(first.power > 0 && first.difference < .01*first.power);
    assert(measure(200,floor).power < .001*first.power);
    // Speed and load both do work. The same rim gives continuous
    // roughness over fractions of a turn, and stops when lifted.
    auto friction = [&](float speed, float force, bool tube) {
        Wreck w;
        w.setup(48000);
        w.listen(ears);
        auto rub = [&](float* l, float* r) {
            w.rub(1,{},speed,force,tube ? 660.f : 0.f,220);
            w.play(l,r,STEP);
        };
        double sum = 0;
        for (int i = 0; i < 20; ++i) {
            const Energy e = measure(10,rub);
            assert(e.power > 0 && e.difference > .001*e.power);
            sum += e.power;
        }
        measure(110,[&](float* l,float* r) { w.play(l,r,STEP); });
        assert(w.quiet());
        return sum;
    };
    assert(friction(40,200,false) > 2*friction(10,200,false));
    assert(friction(40,200,false) > 2*friction(40,50,false));
    assert(friction(60,6,true) > 4*friction(20,6,true));
    // A dented bell has more high-frequency energy on impact and
    // stops sooner on the slab than when the same part is in the air.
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
    auto bell = [&](bool contact) {
        rings.reset();
        rings.listens(ears,900,800);
        hit.other = contact ? -1 : 1;
        rings.collision(room,hit,m,Moving{},35);
        auto start = measure(100,frames);
        const auto end = measure(450,frames);
        assert(start.power > 0 && start.difference > .003*start.power);
        assert(measure(200,frames).power < start.power*.00001);
        return end.difference;
    };
    const double free = bell(false);
    assert(bell(true) < free);
    bellKind.id = "another";
    assert(bell(false) == free);

    // A saved mount retains its detached pickup and sleeps on load.
    room.self = 0;
    room.things = 1;
    bodies.bare(room);
    Shard saved {0,-1,1u | (3u << 24),0,true,{},3500};
    bodies.breaks(room,&saved,1,0);
    bodies.restore(room);
    assert(bodies.thrownFrame(0));
    assert(bodies.settled(0));
    rings.reset();
    rings.listens(ears,900,800);
    rings.fracture({},1);
    // Do not advance the fragment clock until the casting alone dies out.
    auto plate = [&](float* l,float* r) { rings.frames(l,r,STEP,0); };
    const auto iron = measure(60,plate);
    assert(iron.power > 1 && iron.difference > .04*iron.power);
    measure(200,plate);
    assert(measure(40,plate).power < iron.power*.00001);
    // Wood comes in bursts, including a few much larger splits.
    double mean = 0, largest = 0, previous = 0;
    int cracks = 0;
    for (int i = 0; i < 200; ++i) {
        const double high = measure(2,frames).difference;
        if (high > 2*previous && high > .5) ++cracks;
        previous = high;
        mean += high/200;
        largest = std::max(largest,high);
    }
    assert(cracks > 15 && largest > 4*mean);
    // A shower driven by one release thins away even with no further
    // solved contacts. Count distinct attacks after ten seconds.
    Wreck w;
    w.setup(48000);
    w.listen(ears);
    w.release({},1);
    auto shower = [&](float* l, float* r) { w.advance(STEP); w.play(l,r,STEP); };
    const auto early = measure(1000,shower);
    measure(9000,shower);
    int hits = 0;
    double last = 0, late = 0;
    for (int i = 0; i < 200; ++i) {
        const auto e = measure(5,shower);
        if (e.difference > .01 && e.difference > 5*last) ++hits;
        late += e.power;
        last = e.difference;
    }
    assert(hits > 1 && late < .2*early.power && w.quiet());

    // Leave a single bass wire. Check the displaced stop, the loaded
    // span and the absence of residual radiation from a severed wire.
    using namespace s88::prepared;
    static Strings piano;
    piano.provision(48000);
    Worn cut;
    cut.gone = 7;
    for (int key = LOW+1; key < LOW+KEYS; ++key) piano.ruin.worn(piano,key,cut);
    auto wire = [&](float* l,float* r) { piano.ruin.resonate(l,r,STEP); };
    piano.ruin.burst(piano,1,1);
    const Energy open = measure(100,wire);
    assert(open.power > .01);
    piano.ruin.choke(LOW);
    measure(200,wire);
    assert(measure(100,wire).power < open.power*1e-5);
    Worn slack;
    slack.cents[0] = -850;
    piano.ruin.worn(piano,LOW,slack);
    piano.ruin.burst(piano,1,1);
    const auto buzzing = measure(100,wire);
    assert(buzzing.power > 0 && buzzing.power < open.power);
    piano.ruin.snap(piano,LOW,0,1,79);
    assert(piano.ruin.flies(0,0));
    piano.ruin.worn(piano,LOW,cut);
    assert(measure(250,wire).power == 0);
    std::puts("floor, slip, rolling, fracture, shower and wires passed");
}
