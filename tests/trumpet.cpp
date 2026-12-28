// With the Room and mix out of the way, compare the joined instrument
// directly to the track model under the very same player's control.
#include "../src/stellate88/table/TrumpetParts.h"
#include "../src/stellate88/table/BagpipeTrumpetParts.h"
#include "../src/stellate88/table/HornParts.h"
#include "../src/stellate88/table/TubaParts.h"
#include "../src/stellate88/table/FlugelhornParts.h"
#include "../src/stellate88/table/CornettParts.h"
#include "../src/stellate88/table/Trumpet.h"

#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <new>

static bool guarded;
static int allocations;
void* operator new(std::size_t n) {
    if (guarded) ++allocations;
    if (auto* p = std::malloc(n ? n : 1)) return p;
    throw std::bad_alloc();
}
void* operator new[](std::size_t n) { return operator new(n); }
void operator delete(void* p) noexcept { std::free(p); }
void operator delete[](void* p) noexcept { std::free(p); }
void operator delete(void* p, std::size_t) noexcept { std::free(p); }
void operator delete[](void* p, std::size_t) noexcept { std::free(p); }

using namespace s88;
using namespace tabletop;

template<class P>
static void prepare(World& w) {
    using D = typename P::Dials;
    w.chosen = 0;
    auto* d = w.put[0].dial;
    d[D::LIPS] = 50;
    d[D::BREATH] = 65;
    if constexpr (P::slide >= 0) d[P::slide] = 100;
    d[D::LOUD] = 1;
}

template<class P>
static bool compare(int block, const kind::Model& model, int wave) {
    World w, old;
    prepare<P>(w);
    prepare<P>(old);
    Trumpet<P> actual;
    actual.provision(w.sr);
    actual.begin(w);
    Blown reference;
    reference.model = &model;
    reference.op.type = OP_BRASS;
    reference.op.wave = wave;
    reference.op.env = Env(35, 400, 100, 150);
    reference.op.damp = 50;
    reference.op.snap = reference.op.breath = 0;
    reference.z = 0;
    reference.breath = 65 * .01f;
    reference.provision(old.sr);
    Mouth m;
    Sound in {}, out {};
    guarded = true;
    for (int note : {58, 57, 56, 55, 54, 53, 52, 72, 35, 31, 26, 46}) {
        actual.key(w, note, .8f);
        m.key(old, note, .8f);
        reference.begin(old, m);
        for (int offset = 0; offset < 16384; offset += block) {
            for (int i = 0; i < block; i += STEP) {
                const int n = std::min(block, STEP);
                w.into = (offset + i) % STEP;
                if (!w.into) {
                    actual.step(w);
                    const bool other = m.step(old, true, reference.breath);
                    reference.step(old, m, other);
                    ++w.now;
                    ++old.now;
                }
                actual.play(w, in, out, n);
                for (int k = 0; k < n; ++k) {
                    const float want = Blown::top(reference.tick());
                    if (std::memcmp(&out.l[0][k], &want, sizeof want)) {
                        std::printf("Mismatch at note %d sample %d\n", note, offset+i+k);
                        return false;
                    }
                }
            }
        }
    }
    guarded = false;
    return true;
}

template<class P>
static void cost(const char* name) {
    World w;
    prepare<P>(w);
    Trumpet<P> horn;
    horn.provision(w.sr);
    Sound in {}, out {};
    using Clock = std::chrono::steady_clock;
    guarded = true;
    horn.begin(w);
    horn.key(w, 58, .8f);
    auto start = Clock::now();
    for (int block = 0; block < 1500; ++block) {
        if (block == 500) horn.hand(w, HIT, 0, .4f, .65f);
        if (block == 750) horn.key(w, 72, .91f);
        for (int i = 0; i < 128; i += STEP) {
            horn.step(w);
            horn.play(w, in, out, STEP);
            ++w.now;
        }
    }
    const auto time = std::chrono::duration<double>(Clock::now() - start).count();
    guarded = false;
    std::printf("%s, %.2f us per 128 samples, %zu bytes\n", name, time * 1e6 / 1500, sizeof horn);
}

// Increasing cup depth from 16 to 25 mm scales fPop by sqrt(16/25).
struct Deep : parts::TrumpetParts { static constexpr double pop = .8; };

static bool cupSounds() {
    World w;
    prepare<Deep>(w);
    Trumpet<parts::TrumpetParts> usual;
    Trumpet<Deep> deep;
    for (Thing* t : { static_cast<Thing*>(&usual), static_cast<Thing*>(&deep) }) {
        t->provision(w.sr);
        t->begin(w);
        t->key(w, 58, .8f);
    }
    Sound in {}, a {}, b {};
    double difference = 0;
    for (int i = 0; i < 24000; i += STEP) {
        usual.step(w);
        deep.step(w);
        usual.play(w, in, a, STEP);
        deep.play(w, in, b, STEP);
        for (int k = 0; k < STEP; ++k)
            difference += std::abs(a.l[0][k] - b.l[0][k]);
        ++w.now;
    }
    return difference / 24000 > .001;
}

// Without a player there is no lips dial and a key cannot excite
// the bore. A reservoir can still drive any number of fixed reeds.
template<int N>
struct Stocks : parts::CornettParts {
    struct Dials { enum { BREATH, LOUD }; };
    static constexpr bool player = false;
    static constexpr int drones = N;
    static constexpr double volume = .0026;
    static constexpr double drone[] = { .368, .736, .55 };
};

template<int N>
static bool stocks() {
    World w;
    w.chosen = 0;
    w.put[0].dial[0] = 65;
    w.put[0].dial[1] = 1;
    Trumpet<Stocks<N>> stock;
    stock.provision(w.sr);
    stock.begin(w);
    Sound in {}, out {};
    guarded = true;
    stock.key(w, 64, .9f);
    double sum = 0;
    for (int i = 0; i < 24000; i += STEP) {
        stock.step(w);
        stock.play(w, in, out, STEP);
        for (int k = 0; k < STEP; ++k) sum += std::abs(out.l[0][k]);
        ++w.now;
    }
    guarded = false;
    return N ? std::isfinite(sum) && sum > 1 : sum == 0;
}

int main() {
    if (!stocks<0>() || !stocks<1>() || !stocks<3>()) return 1;
    if (!cupSounds()) return 1;
    for (int n : {1, 16, 128}) {
        if (!compare<parts::TrumpetParts>(n, kind::BRASS_TRUMPET, 0) ||
            !compare<parts::FlugelhornParts>(n, kind::BRASS_FLUGEL, 1) ||
            !compare<parts::HornParts>(n, kind::BRASS_HORN, 3) ||
            !compare<parts::TubaParts>(n, kind::BRASS_TUBA, 4) ||
            !compare<parts::CornettParts>(n, kind::BRASS_CORNETT, 5)) return 1;
    }
    cost<parts::FlugelhornParts>("Flugelhorn");
    cost<parts::HornParts>("Horn");
    cost<parts::TubaParts>("Tuba");
    cost<parts::CornettParts>("Cornett");
    cost<parts::TrumpetParts>("Trumpet");
    cost<parts::BagpipeTrumpetParts>("Bagpipe trumpet");
    std::printf("%d allocations\n", allocations);
    return allocations != 0;
}
