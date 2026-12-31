// Native engine regression tests, including the track workers absent from single-thread wasm.
#include "../src/stellate88/Engine.h"
#include "../src/stellate88/Built.h"
#include "../src/stellate88/Json.h"
#include "../src/stellate88/Struck.h"
#include "../src/stellate88/StruckKeys.h"
#include "../src/stellate88/Touch.h"
#include "../src/stellate88/Guitar.h"
#include "../src/stellate88/SlideHand.h"
#include "../src/stellate88/StringBody.h"
#include "../src/stellate88/FitTables.h"
#include "../src/stellate88/ExternalNode.h"
#include "../src/stellate88/Dests.h"
#include "../src/stellate88/FilterLib.h"
#include <cstdio>
#include <cmath>
#include <cstring>

using namespace s88;
namespace {
int failures;
void check(bool ok, const char* what) {
    if (!ok) { ++failures; std::printf("FAIL %s\n", what); }
}

Patch factory(const std::string& id) {
    if (id == "tinkle-bell")
        return patchFromJson(Json::parse(R"({"instrument":{"family":"model","id":"crotales"},"tinkleBell":1})"));
    const std::string family = id == "gm-kit" ? "drums" : "model";
    return patchFromJson(Json::parse("{\"instrument\":{\"family\":\"" + family + "\",\"id\":\"" + id + "\"}}"));
}

struct Player {
    kind::State voice;
    alignas(16) float buf[kind::memLen] {};
    kind::Ctl c;
    Player(const Op& op, int key, double sr, float vel = 1) {
        c.sr = sr; c.op = &op; c.wave = op.wave; c.note = key; c.hz = c.keyHz(key); c.vel = vel;
        c.pos = c.posY = c.posZ = .5f;
        kind::noteOn(voice, buf, c);
        block();
    }
    ~Player() { if (voice.opType == OP_BUILT) kind::dropBuilt(voice); }
    void block() { kind::control(voice, buf, c); }
    float tick() { return voice.tick({buf, voice.st}, 0); }
    double energy(int n) {
        double sum = 0;
        while (n--) { double y = tick(); sum += y * y; }
        return sum;
    }
};

int occupied(const built::Pool& pool) {
    int n = 0;
    for (const auto& s : pool.slot) if (s.owner) ++n;
    return n;
}

void kit(int sr) {
    auto engine = std::make_unique<Engine>();
    engine->prepare(sr, 128);
    engine->setParallelTracks(true, 1);
    auto snap = std::make_unique<Snapshot>();
    snap->song = songFromJson(Json::parse(R"({"v":5,"tracks":[{},{}]})"));
    for (int t : {0,1}) {
        auto& tr = snap->song.tracks[t];
        tr.patch = factory("gm-kit");
        tr.patch.voices = 2;
    }
    engine->setSnapshot(std::move(snap));
    auto run = [&](double ms) {
        float l[128], r[128];
        for (int i = 0; i < sr * ms / 1000; i += 128) engine->process(l, r, nullptr, 128);
    };
    run(1);
    const auto& tracks = engine->current()->song.tracks;
    const Op& op = tracks[0].patch.ops[0];
    auto a = op.built, b = tracks[1].patch.ops[0].built;
    check(a && b && a != b && engine->parallelWorkerCount() == 1, "two workers have separate kit slots");
    if (!a || !b) return;
    if (a != b) engine->noteOn(1, 46, 96);
    engine->noteOn(0, 46, 96);
    run(50);
    engine->noteOn(0, 42, 106);
    run(180);
    check(occupied(*a) <= 1 && engine->pitchNow(0,46) < 0, "held choked hat retires");
    if (a != b) check(occupied(*b) == 1, "other track still rings");
    engine->allOff();
    check(!occupied(*a) && !occupied(*b) && !a->playing && !b->playing, "allOff returns kit slots");
    engine->noteOn(0, 49, 120);
    engine->noteOn(0, 51, 120);
    run(12);
    engine->noteOn(0, 46, 120);
    check(occupied(*a) == 3, "stolen cymbal keeps its slot through the fade");
    run(6);
    check(occupied(*a) == 2, "ghost returns slot at fade end");
    engine->allOff();

    engine->noteOn(0,42,96);
    run(1500);
    check(!occupied(*a) && !a->playing, "a naturally finished skin returns its slot while held");

    Player hat(op,46,sr);
    hat.energy(sr/20);
    hat.c.hz = hat.c.keyHz(39);
    hat.block();
    bool open = false;
    for (const auto& s : a->slot) if (s.owner == hat.voice.st) open = s.chokeGroup == 1;
    check(open, "bend across clap does not start another zone");

    Player kick(op,35,sr);
    struck::Play p;
    p.sr = sr; p.vel = 1; p.hard = .1f + .8f; p.noise = .25f + .30f; p.loose = .8f;
    p.hit = p.seed = kick.c.gesture();
    const float level = 1 + .09f * .5f * touch::Dice(p.hit).throw_();
    alignas(16) float mem[kind::memLen] {};
    struck::start(mem, struck::skinOf(8), p);
    double error = 0;
    for (int i=0; i<sr/10; ++i) {
        float x = struck::tick(mem) * level;
        float y = kick.tick();
        if (std::abs(x) < 2) error += std::abs(y-x);
    }
    check(error < .001 && kick.energy(sr/20) > 0, "kick follows fitted skin at native rate");
}
void pedals(const std::string& lane, bool bells=false) {
    auto e = std::make_unique<Engine>();
    e->prepare(48000,128);
    auto snap = std::make_unique<Snapshot>();
    snap->song = songFromJson(Json::parse(R"({"v":5,"bpm":120,"tracks":[{"patterns":[{"len":16,"lanes":[{"dst":")" + lane +
        R"(","vals":[0,127,127,127,127,127,0,0,0,0,0,0,0,0,0,0]}]}]}]})"));
    auto& tr = snap->song.tracks[0];
    tr.patch = factory(bells ? "concert-grand" : "upright-piano");
    // A lifted operator retains its original slot in the layer patch.
    for (const char* id : {bells ? "tubular-bells" : "tine-piano","harpsichord"}) {
        OpLayer layer;
        layer.type = OP_STRUCK; layer.op = 1 + int(tr.layers.size());
        tr.patch.ops[layer.op] = factory(id).ops[0];
        tr.patch.ops[layer.op].type = OP_OFF;
        tr.layers.push_back(layer);
    }
    refreshLayers(tr);
    e->setSnapshot(std::move(snap));
    auto run = [&](int count) {
        float l[128], r[128];
        while (count--) e->process(l,r,nullptr,128);
    };
    run(2); e->play(); run(12);
    e->noteOn(0,60,95);
    e->noteOnLayer(0,0,61,95);
    e->noteOnLayer(0,1,62,95);
    run(80);
    e->noteOff(0,60);
    e->noteOffLayer(0,0,61);
    e->noteOffLayer(0,1,62);
    run(30);
    auto held = [&](int key) {
        const auto st = e->status();
        int n = 0;
        for (auto k : st.heldNotes[0]) n += k == key+1;
        return n;
    };
    check(held(60)==1, "lane holds piano");
    check(held(61)==1 && !held(62), "only pedal-equipped layers wait");
    e->noteOn(0,60,95);
    e->noteOnLayer(0,0,61,95);
    run(25);
    check(held(60)==1 && held(61)==1, "restrike retires previous pedal voice");
    e->noteOff(0,60);
    e->noteOffLayer(0,0,61);
    run(30);
    check(held(60)==(lane=="SUSTAIN PEDAL"), "sostenuto cannot catch a later stroke");
    if (bells) {
        e->allOff();
        e->noteOn(0,64,95); e->noteOff(0,64); run(1);
        check(!held(64),"panic clears lane sustain");
    }
    run(170);
    check(!held(60) && !held(61), "both banks release on pedal up");
}

double board(bool pedal) {
    auto e = std::make_unique<Engine>();
    e->prepare(48000,128);
    auto snap = std::make_unique<Snapshot>();
    snap->song = songFromJson(Json::parse(R"({"v":5,"tracks":[{"patterns":[{"len":16,"lanes":[{"dst":"SUSTAIN PEDAL","vals":[0,127,127,127,127,127,127,127]}]}]}]})"));
    auto& tr = snap->song.tracks[0];
    tr.patch = factory("harpsichord");
    tr.patch.sympathy = 80;
    if (!pedal) tr.patterns[0].lanes.clear();
    e->setSnapshot(std::move(snap));
    float l[128], r[128];
    e->process(l,r,nullptr,128);
    e->play();
    e->noteOn(0,60,90);
    double sum = 0;
    for (int i=0;i<160;i++) {
        e->process(l,r,nullptr,128);
        for (float x : l) sum += x*x;
    }
    e->noteOff(0,60);
    for (int i=0;i<30;i++) e->process(l,r,nullptr,128);
    check(!e->status().heldNotes[0][0], "no pedal on a jack");
    return sum;
}

void motors() {
    auto op = factory("tine-piano").ops[0];
    op.cons = 70;
    Player a(op,60,48000),b(op,60,48000);
    for (int i=0;i<4096;i++) {
        float side = 0;
        kind::Mem m{a.buf,a.voice.st};
        m.side = &side;
        if (a.voice.tick(m,0)!=b.tick() || side!=0) { check(false,"saved tine tremolo stays mono"); break; }
    }
    op.cons = 0;
    a.block();
    check(a.energy(8192) != b.energy(8192), "tine motor follows a live depth edit");
    auto bar = factory("vibraphone").ops[0];
    bar.cons = 0;
    Player dry(bar,72,48000);
    dry.c.posZ=0; kind::noteOn(dry.voice,dry.buf,dry.c); dry.block();
    bar.cons = 90;
    Player wet(bar,72,48000);
    wet.c.posZ=0; kind::noteOn(wet.voice,wet.buf,wet.c); wet.block();
    check(dry.energy(8192)==wet.energy(8192), "no fan on a bare bar");
}

void silentRepeat(bool choke) {
    auto e = std::make_unique<Engine>();
    e->prepare(48000,128);
    auto s = std::make_unique<Snapshot>();
    s->song = songFromJson(Json::parse(R"({"v":5,"bpm":120,"tracks":[{"sends":[0,0,0],"patterns":[{"len":16,
        "notes":[{"s":0,"n":64,"l":2,"v":115},{"s":1,"n":64,"l":1,"v":10}]}]}]})"));
    auto& p = s->song.tracks[0].patch;
    p = factory("vibraphone");
    p.player = 0;
    if (choke) { p.drv.on = true; p.drv.hr = 1; }
    else {
        auto& m = p.ops[0].env.m;
        m.n = 2; m.sus = 1;
        m.t[0] = 1; m.l[0] = 1;
        m.t[1] = 10; m.l[1] = .01f;
    }
    e->setSnapshot(std::move(s));
    float l[128], r[128];
    e->process(l,r,nullptr,128);
    e->play();
    float attack = 0, repeat = 0;
    const int at = 6000 + e->latencySamples(); // second sixteenth at 120 bpm
    for (int i = 0; i < at+96; i += 128) {
        e->process(l,r,nullptr,128);
        for (int j = 0; j < 128; ++j) {
            if (i+j < at) attack = std::max(attack,std::abs(l[j]));
            else if (i+j < at+96) repeat = std::max(repeat,std::abs(l[j]));
        }
    }
    check(attack > .05f && repeat < .02f, "soft repeat cannot revive a silenced bar");
}

void midiPedal() {
    for (auto id : {"concert-grand", "tubular-bells", "upright-piano", "vibraphone"}) {
        auto e = std::make_unique<Engine>();
        e->prepare(48000,128);
        auto s = std::make_unique<Snapshot>();
        s->song = songFromJson(Json::parse(R"({"v":5,"tracks":[{"midiCh":1}]})"));
        s->song.tracks[0].patch = factory(id);
        e->setSnapshot(std::move(s));
        float l[128], r[128];
        const MidiEvent notes[] = {{0,176,64,127}, {0,144,60,96}, {96,128,60,64}};
        for (int i = 0; i < 3; ++i) e->process(l,r,nullptr,128,notes,3);
        const auto st = e->status();
        int held = 0;
        for (auto n : st.heldNotes[0]) held += n == 61;
        check(held == 1, "one pedal-held voice after live MIDI repeats");
        const MidiEvent up {0,176,64,0};
        e->process(l,r,nullptr,128,&up,1);
        const auto released = e->status();
        for (auto n : released.heldNotes[0]) check(n != 61, "pedal up releases the last repeat");
    }
}
void repeated() {
    for (auto id : {"upright-piano", "harpsichord", "tine-piano", "marimba", "steel-pan", "tubular-bells",
                    "electric-grand","honky-tonk-piano","music-box","celesta","xylophone","glockenspiel","kalimba",
                    "crotales","vibraphone","clav-keys","tinkle-bell"}) {
        const std::string name = id;
        const bool carries = name == "vibraphone" || name == "clav-keys" || name == "tinkle-bell";
        auto op = factory(id).ops[0];
        op.snap = 0;
        for (int sr : {44100, 192000}) {
            Player old(op,60,sr,.62f), fresh(op,60,sr,.62f), again(op,60,sr,.62f), replay(op,60,sr,.62f);
            old.energy(sr/8);
            Player other(op,67,sr);
            check(!struckkeys::inherit(other.buf,old.buf), "different pitch cannot take the old motion");
            check(struckkeys::inherit(again.buf,old.buf) == carries, id);
            struckkeys::inherit(replay.buf,old.buf);
            const auto n = sr/20;
            const double energy = again.energy(n);
            check(energy > 0 && std::isfinite(energy) && energy == replay.energy(n), "same moving strike repeats exactly");
            check((energy != fresh.energy(n)) == carries, "only eligible strikes inherit motion");
        }
    }
}

void writtenPedal() {
    for (auto id : {"concert-grand","tubular-bells","upright-piano","electric-grand","honky-tonk-piano",
                    "tine-piano","vibraphone","celesta"}) {
        auto e = std::make_unique<Engine>();
        e->prepare(48000,128);
        auto s = std::make_unique<Snapshot>();
        s->song = songFromJson(Json::parse(R"({"v":5,"bpm":120,"tracks":[{"patterns":[{"len":16,
            "notes":[{"s":0,"n":60,"l":1,"v":97},{"s":2,"n":60,"l":1,"v":97},
                     {"s":4,"n":60,"l":1,"v":97},{"s":6,"n":60,"l":1,"v":97}],
            "lanes":[{"dst":"SUSTAIN PEDAL","vals":[127,127,127,127,127,127,127,127]}]}]}]})"));
        s->song.tracks[0].patch = factory(id);
        e->setSnapshot(std::move(s));
        float l[128], r[128];
        e->process(l,r,nullptr,128);
        e->play();
        for (int i=0;i<305;++i) e->process(l,r,nullptr,128);
        const auto st = e->status();
        const auto& keys = st.heldNotes[0];
        check(std::count(std::begin(keys),std::end(keys),61)==1,id);
    }
}

void descriptionLifetime() {
    // Keep the result the way a caller does while another load evicts it.
    const auto& result = built::check(built::libraryJson(0));
    std::weak_ptr<const inst::Instrument> instrument = result.inst;
    for (int i = 0; i < 70; ++i) built::check(std::to_string(i));
    check(!instrument.expired(), "checked description survives cache eviction");
}

void builtLayer() {
    auto e = std::make_unique<Engine>();
    e->prepare(48000,128);
    auto s = std::make_unique<Snapshot>();
    s->song = songFromJson(Json::parse(R"({"v":5,"tracks":[{"patch":{"ops":[{"type":"OFF"},
        {"type":"BUILT","wave":0,"mangles":[{"type":"ECHO"}]}]}}]})"));
    const auto& layers = s->song.tracks[0].layers;
    e->setSnapshot(std::move(s));
    float l[128], r[128];
    e->process(l,r,nullptr,128);
    check(layers.size() == 1 && layers[0].patch.ops[1].built, "first audio block retains the built layer pool");
    if (layers.empty() || !layers[0].patch.ops[1].built) return;
    e->noteOnLayer(0,0,60,96);
    e->process(l,r,nullptr,128);
    check(occupied(*layers[0].patch.ops[1].built) == 1, "built layer plays through another refresh");
}

void operatorEnds() {
    auto e = std::make_unique<Engine>();
    e->prepare(48000,128);
    auto s = std::make_unique<Snapshot>();
    s->song = songFromJson(Json::parse(R"({"v":5,"tracks":[{}]})"));
    auto& tr = s->song.tracks[0];
    tr.patch = factory("gm-kit");

    tr.sounds.emplace_back();
    auto& layer = tr.sounds.back().patch;
    layer = tr.patch;
    layer.source = PatchVoice::Source::Operators;
    layer.algo = ALGO_LAYER;
    layer.ops[1] = factory("tine-piano").ops[0];
    auto& m = layer.ops[0].env.m;
    m.n = 2; m.t[0]=1; m.l[0]=1; m.t[1]=6;
    e->setSnapshot(std::move(s));
    float l[128],r[128];
    e->process(l,r,nullptr,128);
    auto pool = e->current()->song.tracks[0].patch.ops[0].built;
    e->noteOn(0,49,105,0,1);
    check(occupied(*pool)==1,"drawn graph began");
    e->noteOff(0,49);
    for (int i=0;i<20;i++) e->process(l,r,nullptr,128);

    check(!occupied(*pool) && !pool->playing && e->status().voices>0,"graph ends before sibling");
}

void lifecycle() {
    for (auto change : {"shrink","audio","free","external","say","program","description"}) {
        auto e = std::make_unique<Engine>();
        e->prepare(48000,128);
        auto song = [] {
            auto s = std::make_unique<Snapshot>();
            s->song = songFromJson(Json::parse(R"({"v":5,"tracks":[{},{}]})"));
            auto& p = s->song.tracks[1].patch;
            p = factory("gm-kit");
            p.voices = 1;
            return s;
        };
        auto run = [&](int n) {
            float l[128],r[128];
            while (n--) e->process(l,r,nullptr,128);
        };
        e->setSnapshot(song());
        run(1);
        e->play();
        const auto pool = e->current()->song.tracks[1].patch.ops[0].built;
        e->noteOn(1,49,108);
        run(8);
        e->noteOn(1,51,108);
        check(occupied(*pool)==2,"live edit begins with voice and ghost");
        std::string action = change;
        if (action=="say") e->say(1);
        else if (action=="external") e->setExternalInstrumentSlot(1,std::make_shared<ExternalHostSlot>());
        else {
            auto s = song();
            auto& tr = s->song.tracks[1];
            if (action=="shrink") { s->song.nTracks = 1; s->song.tracks.size(1); }
            if (action=="audio") tr.mode = MODE_AUDIO;
            if (action=="free") { tr.free = true; tr.freeKind = FREE_AUDIO; }
            if (action=="program") tr.patch = factory("concert-grand");
            if (action=="description") tr.patch.ops[0].inst = Name{};
            e->setSnapshot(std::move(s));
        }
        run(12);
        if (action=="say") {
            check(occupied(*pool)<=1 && pool->playing==occupied(*pool),"say leaves only its own voice");
            e->allOff();
        }
        check(!occupied(*pool) && !pool->playing,change);
    }
}

void budget() {
    auto s = std::make_unique<Song>();
    s->nTracks = 16;
    s->tracks.size(s->nTracks);
    const Patch p = factory("gm-kit");
    for (int t=0;t<s->nTracks;++t) s->tracks[t].patch = p;
    built::Registry r;
    r.provision(*s,48000,0);
    for (const auto& pool : r.pools) {
        for (int j=0;j<4;++j) check(pool->claim(pool.get(),j)!=nullptr,"four notes per kit");
        check(occupied(*pool)==4,"independent kit voices");
    }
    auto& first = *r.pools.front();
    auto old = std::find_if(std::begin(first.slot),std::end(first.slot),[](auto& x){return x.owner && !x.taken;});
    if (old == std::end(first.slot)) { check(false,"first track owns a voice"); return; }
    const auto gen = old->gen;
    auto* taken = first.claim(&first,5);
    first.release(old,&first,gen);
    check(taken==old && taken->owner==&first,"stale release leaves replacement alone");
    check(occupied(first)==4,"at the instrument budget only the requesting track steals");
    std::vector<inst::Voice*> seen;
    for (const auto& pool : r.pools) for (auto& slot : pool->slot) if (slot.owner) {
        check(std::find(seen.begin(),seen.end(),slot.v)==seen.end(),"each active note has exclusive storage");
        seen.push_back(slot.v);
        pool->release(&slot,slot.owner,slot.gen);
    }
    check(seen.size()==built::maxVoices,"sixteen kits share one budget");
}

void section() {
    const Json doc = Json::parse(R"({"v":5,"tracks":[{"patch":{"instrument":{"family":"model","id":"brass-section"},"tuningCents":7}}]})");
    auto s = std::make_unique<Song>(songFromJson(doc));
    auto& ops = s->tracks[0].patch.ops;
    for (auto name : {"trumpets","air","tune","attack","brass","tension"}) {
        ModelRange range;
        const auto path = modelPath(doc,Json::parse(std::string(R"(["tracks",0,"patch","instrument","controls",")")+name+R"("])"),&range);
        laneWrite(*s,lanePlace(path),range.apply(75));
    }
    check(ops[0].type == OP_BRASS && ops[0].sub == 100 && ops[1].type == OP_BRASS &&
          ops[1].sub == 66 && ops[2].type == OP_OFF, "trumpet and trombone sections");
    check(ops[0].level == 75 && ops[0].posY == 75 && ops[0].pos == 75 &&
          ops[0].cons == 75 && ops[0].damp == 75 && ops[1].level == 88, "trumpet controls leave the trombones alone");
}

void continuity() {
    for (int sr : {44100,48000,96000,192000}) for (auto id : {"vibraphone","clav-keys","tinkle-bell","steel-pan","tine-piano","upright-piano","harpsichord","music-box"}) {
        auto op = factory(id).ops[0];
        op.snap = 0;
        if (op.wave==struckkeys::VIBRAPHONE) op.cons=44;
        Player old(op,64,sr), next(op,64,sr);
        old.energy(sr/5);
        // The engine transfers motion before the first control block.
        next.c.now = sr/5;
        next.c.vel = .64f;
        kind::noteOn(next.voice,next.buf,next.c);
        if (struckkeys::inherit(next.buf,old.buf)) {
            next.block();
            check(std::abs(next.tick()-old.tick())<1e-4f,id);
        }
        for (int i=0;i<3*sr;i+=64) { old.block(); old.energy(64); }
        // Skip small integer counters in the untyped model storage.
        bool tiny = false;
        for (float x : old.buf) if (std::fpclassify(x)==FP_SUBNORMAL && std::abs(x)>1.e-39f) tiny=true;
        check(!tiny,"no subnormal tail in held model");
    }
}

// Listen after the output delay. An operator can pass continuity() and
// still be summed twice if its stolen voice continues through the fade.
std::array<float,2> nextSample(const char* id, int sr, bool repeat, int chain = 0) {
    auto e = std::make_unique<Engine>();
    e->prepare(sr,128);
    auto s = std::make_unique<Snapshot>();
    s->song = songFromJson(Json::parse(R"({"v":5,"tracks":[{"sends":[0,0,0]}]})"));
    auto& p = s->song.tracks[0].patch;
    p = factory(id);
    if (chain == 1) { p.filter = 1; p.cut = 55; p.res = 40; }
    if (chain == 2) p.drive = 70;
    if (chain == 3) p.micPair = 1;
    if (chain == 4) { p.panMode = 1; p.width = 100; }
    if (chain == 5) { p.filter = isd::FILTER_COMBP; p.filter2 = isd::FILTER_LP12; p.cut2 = 70; }
    if (p.ops[0].wave == struckkeys::VIBRAPHONE) p.ops[0].cons = 44;
    e->setSnapshot(std::move(s));
    float l[128], r[128];
    auto render = [&](int samples) {
        while (samples > 0) {
            e->process(l,r,nullptr,std::min(samples,128));
            samples -= 128;
        }
    };
    render(128);
    e->noteOn(0,64,100);
    render(sr/30);
    if (repeat) { e->noteOff(0,64); e->noteOn(0,64,115); }
    const int delay = e->latencySamples();
    render(delay+1);
    return {l[delay%128], r[delay%128]};
}

struct Level { double peak=0, power=0; float reduction=0, first=0; };
Level roll(const char* id,int key,int rate,int sr=48000,int velocity=115) {
    auto e = std::make_unique<Engine>();
    e->prepare(sr,128);
    auto s = std::make_unique<Snapshot>();
    s->song = songFromJson(Json::parse(R"({"v":5,"tracks":[{"sends":[0,0,0]}]})"));
    s->song.tracks[0].patch = factory(id);
    auto& op = s->song.tracks[0].patch.ops[0];
    if (op.wave==struckkeys::VIBRAPHONE) op.cons=44;
    e->setSnapshot(std::move(s));
    float l[128],r[128];
    e->process(l,r,nullptr,128);
    Level level;
    for (int hit=0;hit<2*rate;++hit) {
        e->noteOn(0,key,velocity);
        for (int i=0;i<sr/rate;i+=128) {
            int n=std::min(128,sr/rate-i);
            e->process(l,r,nullptr,n);
            float gr=std::abs(e->status().reduction);
            if (hit>=4) level.reduction=std::max(level.reduction,gr);
            else level.first=std::max(level.first,gr);
            for (int j=0;j<n;++j) if (hit>=4) {
                level.peak=std::max(level.peak,double(std::max(std::abs(l[j]),std::abs(r[j]))));
                level.power+=l[j]*l[j]+r[j]*r[j];
            }
        }
        e->noteOff(0,key);
    }
    level.power/=(2*rate-4)*(sr/rate);
    return level;
}

void rolls() {
    auto low = roll("xylophone",48,30,48000,127);
    check(low.first==0 && low.reduction==0,"hard low xylophone stays out of limiter");
    for (int sr : {44100,48000,96000,192000}) {
        for (auto id : {"vibraphone","clav-keys","tinkle-bell"}) {
            for (int chain = 0; chain <= (sr == 48000 ? 5 : 0); ++chain) {
                const auto sound = nextSample(id,sr,false,chain), repeat = nextSample(id,sr,true,chain);
                check(std::abs(sound[0])+std::abs(sound[1])>1.e-6f &&
                      std::abs(repeat[0]-sound[0])<1.e-5f && std::abs(repeat[1]-sound[1])<1.e-5f,
                      "first sample radiates once through the mixer");
            }
        }
    }
    for (auto id : {"vibraphone","clav-keys","tinkle-bell"}) {
        const auto a=roll(id,64,8), b=roll(id,64,30);
        const double peak=20*std::log10(b.peak/a.peak), rms=10*std::log10(b.power/a.power);
        std::printf("%s %.4f %.4f peak %+.2f rms %+.2f dB gr %.2f %.2f\n",id,a.peak,b.peak,peak,rms,b.first,b.reduction);
        check(peak<=3 && rms<=3 && b.reduction==0 && b.first==0,id);
    }
}

void plucked() {
    const auto& bass = guitar::profOf(factory("upright-bass").ops[0].wave);
    for (int i = 0; i < 4; ++i) check(bass.open[i] == 28 + 5*i, "E A D G");
    for (int k = 24; k < 28; ++k)
        check(guitar::placeOf(bass,k,0).fret == k-28, "low C extension below E");
    const auto& dulcimer = guitar::profOf(factory("dulcimer").ops[0].wave);
    check(dulcimer.fc[2] > dulcimer.fc[1], "dulcimer opens up at ff");
    for (int wave : {2,3,4,14,16,17,18,33}) {
        Op o;
        o.type = OP_GUITAR;
        o.wave = wave;
        check(!strings::Body::profile(o), "no plate under a pickup");
    }
    // First difference power relative to the note, independent of level.
    const auto bright = [](const Op& op, int velocity, int skip = 0) {
        Player p(op, 31, 48000, velocity / 127.f);
        p.energy(skip);
        double power = 0, high = 0, prev = p.tick();
        for (int i = 0; i < 2400; ++i) {
            const double y = p.tick();
            high += (y-prev)*(y-prev);
            power += y*y;
            prev = y;
        }
        return high / power;
    };
    for (auto id : {"slap-bass", "popped-bass"}) {
        const auto op = factory(id).ops[0];
        check(guitar::profOf(op.wave).buzz[1] == 1 &&
              bright(op,112) > 1.5*bright(op,80), "hard stroke strikes frets");
        Player zero(op, 40, 48000, 0), soft(op, 40, 48000, 1.f/127);
        check(zero.energy(2400) > .8*soft.energy(2400), "continuous soft stroke");
        Player high(op, 127, 44100);
        check(high.energy(512) > 0, "keep the highest fundamental");
    }
    const auto fretless = factory("fretless-bass");
    const auto& op = fretless.ops[0];
    bool open = false;
    const auto* manner = hand::mannerOf(fretless,31,open);
    check(manner && !open && !manner->under && !manner->shake, "plain fretless attack");
    if (!manner) return;
    const auto slide = hand::slide(*manner, {47,50,.15f,1,0,false,false}, 7);
    check(slide.past < 0 && slide.at(1,50) == 50, "slide scoops up to pitch");
    const double soft = bright(op,80,17000), hard = bright(op,115,17000);
    check(guitar::profOf(op.wave).buzz[1] == 2 && hard > 1.5*soft &&
          hard < 3*soft && bright(op,115,4800) < 1.2*soft, "subtle late board contact");
}

void saved() {
    Json kit = Json::parse(std::string(factory("gm-kit").ops[0].inst));
    for (auto& z : kit.find("zones")->items()) {
        auto& m = z.members();
        m.erase(std::remove_if(m.begin(),m.end(),[](const auto& pair) {
            return pair.first=="struck" || pair.first=="chokeGroup" || pair.first=="player";
        }),m.end());
    }
    const auto load = [&]() -> std::string {
        return patchFromJson(Json::parse("{\"ops\":[{\"type\":\"BUILT\",\"inst\":"+kit.dump()+"}]}")).ops[0].inst;
    };
    check(load()==std::string(factory("gm-kit").ops[0].inst), "legacy factory kit gains skins");
    kit.find("zones")->at(0).find("inst")->set("gain", .42);
    check(Json::parse(load())["zones"][size_t(0)]["inst"]["gain"].num()==.42, "preserve edited drum");
    check(fitted::WIND_LIPHOLD[2].lo <= 1, "tenor feedback at most unity");
    for (int key : {0,127}) {
        auto op = factory("tenor-sax").ops[0];
        Player a(op,key,48000), b(op,key,48000);
        b.c.hz *= 1.01; b.block();
        check(std::memcmp(a.voice.st,b.voice.st,kind::stateBytes)!=0, "bend reaches bore past old frequency clamp");
    }
}
}

int main() {
    descriptionLifetime(); builtLayer();
    budget(); writtenPedal(); operatorEnds(); lifecycle(); section(); continuity(); rolls();
    for (int sr : {44100, 96000, 192000}) kit(sr);
    pedals("SUSTAIN PEDAL",true); pedals("SUSTAIN PEDAL"); pedals("SOSTENUTO"); saved(); plucked();
    silentRepeat(true); silentRepeat(false); midiPedal();
    repeated(); motors(); check(board(true)!=board(false),"lane opens sympathetic strings");
    return failures != 0;
}
