// With the Room and mix out of the way, compare the joined instrument
// directly to the track model under the very same player's control.
#include "../src/stellate88/table/TrumpetParts.h"
#include "../src/stellate88/table/BagpipeTrumpetParts.h"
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

static void prepare(World& w) {
    using D = dials::trumpet;
    w.chosen = 0;
    auto* d = w.put[0].dial;
    d[D::LIPS] = 50;
    d[D::BREATH] = 65;
    d[D::LENGTH] = 100;
    d[D::LOUD] = 1;
}

static bool compare(int block) {
    World w, old;
    prepare(w);
    prepare(old);
    Trumpet<parts::TrumpetParts> actual;
    actual.provision(w.sr);
    actual.begin(w);
    Blown reference;
    reference.model = &kind::BRASS_TRUMPET;
    reference.op.type = OP_BRASS;
    reference.op.wave = 0;
    reference.op.env = Env(35, 400, 100, 150);
    reference.op.damp = 50;
    reference.op.snap = reference.op.breath = 0;
    reference.z = 0;
    reference.breath = 65 * .01f;
    reference.provision(old.sr);
    Mouth m;
    Sound in {}, out {};
    guarded = true;
    for (int note : {58, 57, 56, 55, 54, 53, 52, 72}) {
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
    prepare(w);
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
    std::printf("%s, %.2f us per 128 samples\n", name, time * 1e6 / 1500);
}

int main() {
    for (int n : {1, 16, 128}) if (!compare(n)) return 1;
    cost<parts::TrumpetParts>("Trumpet");
    cost<parts::BagpipeTrumpetParts>("Bagpipe trumpet");
    std::printf("%d allocations\n", allocations);
    return allocations != 0;
}
