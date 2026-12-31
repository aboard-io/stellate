// From the root, with B=build/keys-engine/native
// c++ -std=c++17 -ffp-contract=off -O2 -Isrc/stellate88 -Ithird_party/box3d/include tests/struck-keys.cpp src/stellate88/StruckKeys.cpp $B/libs88_musl_math.a -o $B/keys
#include "StruckKeys.h"
#include "Model.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <ctime>
#include <vector>

using namespace s88;
using namespace struckkeys;
namespace {
using namespace kind;
const Model* const models[] = {
    &STRUCK_TINE, &STRUCK_REED, &STRUCK_PLUCKREED, &STRUCK_CLAV, &STRUCK_HARPSICHORD,
    &STRUCK_STAGE_GRAND, &STRUCK_MARIMBA, &STRUCK_VIBES, &STRUCK_XYLOPHONE, &STRUCK_GLOCK,
    &STRUCK_CELESTA, &STRUCK_CROTALES, &STRUCK_CHIMES, &STRUCK_MUSIC_BOX, &STRUCK_KALIMBA,
    &STRUCK_STEEL_PAN, &STRUCK_UPRIGHT, &STRUCK_GRAND
};
int failures = 0;
void check(bool ok, const char* name) {
    if (!ok) { ++failures; std::printf("FAIL %s\n", name); }
}
constexpr int rate = 48000, step = 16;
struct Key {
    alignas(16) float buf[memLen]{}, side = 0;
    Mem m{buf, nullptr};
    Ctl c;
    Op op;
    const Model* model;
    void start(int id, double key, int velocity, int motor, int at, unsigned seed = 42) {
        m.side = &side;
        model = models[id];
        op.type = OP_STRUCK;
        op.wave = id;
        op.cons = float(motor);
        op.snap = op.damp = 50;
        c.op = &op;
        c.note = int(key + .5);
        c.hz = 440 * std::exp2((key - 69.) / 12);
        c.vel = float(velocity) / 127;
        c.pos = c.posY = c.posZ = 64.f / 127;
        c.seed = seed;
        c.now = uint64_t(at);
        c.sr = rate;
        c.n = step;
        model->start(m, c);
    }
    void block(int at) {
        c.now = uint64_t(at);
        model->block(m,c);
    }
};
using Audio = std::vector<float>;
Audio play(int id, double note, int velocity = 90, int gate = rate, int motor = 0, unsigned seed = 42) {
    Key k;
    k.start(id,note,velocity,motor,0,seed);
    Audio a(rate);
    for (int i=0; i<rate; i+=step) {
        k.c.held = i < gate;
        k.block(i);
        for (int j=i; j<i+step; ++j) a[j] = k.model->tick(k.m,0);
    }
    return a;
}
double level(const Audio& a, int start = 0, int end = 12000) {
    double power = 0;
    for (int i=start; i<end; ++i) power += double(a[i])*a[i];
    return 10*std::log10(power/(end-start));
}
void velocity(int id) {
    const auto soft = play(id,84,30), loud = play(id,84,115);
    const double range = level(loud)-level(soft);
    double dot=0, a=0, b=0;
    for (int i=0; i<rate; ++i) {
        dot += double(soft[i])*loud[i];
        a += double(soft[i])*soft[i];
        b += double(loud[i])*loud[i];
    }
    const double corr = dot/std::sqrt(a*b);
    std::printf("%s C6 %.3f dB correlation %.8f C4/90 %.4f dB\n", models[id]->name, range, corr, level(play(id,60)));
    const double reference = id==HARPSICHORD ? -17.691 : id==MUSIC_BOX ? -14.9325 : id==TINES ? -15.1949 : -11.1288;
    check(std::abs(level(play(id,60))-reference)<.2,"middle velocity anchor");
    if (id==HARPSICHORD || id==MUSIC_BOX) check(std::abs(range)<4 && corr>.99999,"mechanical pluck");
    else check(range>=15,"treble dynamics");
}
void release(int id, int note) {
    const auto held = play(id,note), lifted = play(id,note,90,9600);
    const double loss = level(held,31200,33600)-level(lifted,31200,33600);
    std::printf("%s %d damper adds %.2f dB loss\n",models[id]->name,note,loss);
    if (id==CHIMES) check(loss>50 && loss<85,"bell damper");
    else if (note>90) check(held==lifted,"no damper");
    else check(loss>40,"last damper");
}
void pan() {
    double error=0, minMono=1, peak=0, left=0, right=0;
    for (int at : {0, 3767, 17021, 30129}) {
        Key dry, wet;
        dry.start(TINES,60,90,0,at);
        wet.start(TINES,60,90,100,at);
        for (int i=0; i<24000; ++i) {
            if (!(i%step)) { dry.block(at+i); wet.block(at+i); }
            double x=dry.model->tick(dry.m,0), y=wet.model->tick(wet.m,0), s=wet.side;
            if (std::abs(x)<1e-6) continue;
            peak=std::max(peak,std::abs(y/x));
            minMono=std::min(minMono,y/x);
            error=std::max(error,std::abs((y*y+s*s)/(x*x)-1));
            left=std::min(left,s/x);
            right=std::max(right,s/x);
            const double phase=(at+i)*4.2/rate;
            if (std::abs(std::cos(phase*6.283185307))>.9 && s/x*std::cos(phase*6.283185307)<0) {
                check(false,"pan clock"); return;
            }
        }
    }
    std::printf("pan side %.3f..%.3f mono %.3f..%.3f power error %.8g\n",left,right,minMono,peak,error);
    check(error<1e-5 && minMono>.88 && left<-.2 && right>.2,"equal power and mono");
}
void variation(int id) {
    // Cross a nearest-key boundary by a negligible fraction of a cent.
    // The smooth fit and the player's fixed-seed stroke remain the same.
    // Use the registers without a second polarisation on both pianos.
    const double boundary=id==STAGE_GRAND ? 36.5 : id==UPRIGHT ? 89.5 : 64.5;
    const auto a=play(id,boundary-1e-8), b=play(id,boundary+1e-8);
    const double change=level(b)-level(a);
    std::printf("%s key step %.5f dB\n",models[id]->name,change);
    check(std::abs(change)>.0001 && std::abs(change)<1.1,"key scatter");
    check(a==play(id,boundary-1e-8),"repeatable");
    check(a!=play(id,boundary-1e-8,90,rate,0,71),"fresh stroke");
}
void vanes() {
    // Four independent attacks at different clock positions. With the
    // fitted tube at zero, the treble bar must still pulse in phase.
    double worst=0;
    for (int at : {0,3767,17021,30129}) {
        Key k;
        k.start(VIBRAPHONE,92,90,50,at);
        double open=0, shut=0;
        int nOpen=0, nShut=0;
        for(int i=0;i<rate*2;++i) {
            if (!(i%step)) k.block(at+i);
            double x=k.model->tick(k.m,0);
            if (i<rate/8) continue;
            double z=std::cos(6.283185307*(at+i)*2.6/rate);
            // Compare mean power at the two extremes of the motor cycle.
            if(z>.65) {open+=x*x; ++nOpen;}
            if(z<-.65) {shut+=x*x; ++nShut;}
        }
        double swing=10*std::log10(open*nShut/(shut*nOpen));
        std::printf("vane at %d %.3f dB\n",at,swing);
        worst=std::max(worst,std::abs(swing-3.5));
        check(swing>1,"treble motor");
    }
    check(worst<3.5,"shaft phase");
}
void bench() {
    for (int id : {TINES, VIBRAPHONE, UPRIGHT, STAGE_GRAND, CHIMES, MARIMBA, HARPSICHORD, MUSIC_BOX}) {
        Key chord[8];
        for (int j=0;j<8;++j) chord[j].start(id,52+3*j,90,id==TINES || id==VIBRAPHONE ? 70 : 0,0);
        const auto start = std::clock();
        for (int i=0;i<rate;++i) {
            for (auto& k:chord) {
                if (!(i%step)) k.block(i);
                k.model->tick(k.m,0);
            }
        }
        std::printf("%.3f ",1000.*double(std::clock()-start)/CLOCKS_PER_SEC);
    }
    std::puts("");
}
}
int main(int argc, char**) {
    if (argc>1) { bench(); return 0; }
    for (int id : {HARPSICHORD,MUSIC_BOX,TINES,STAGE_GRAND}) velocity(id);
    for (int id : {STAGE_GRAND,UPRIGHT,GRAND}) for (int n : {90,91}) release(id,n);
    release(CHIMES,60);
    pan();
    vanes();
    for(int id:{TINES,STAGE_GRAND,UPRIGHT,CELESTA,CHIMES,MARIMBA,XYLOPHONE,
                CROTALES,GLOCKENSPIEL,KALIMBA,STEEL_PAN}) variation(id);
    return failures ? 1 : 0;
}
