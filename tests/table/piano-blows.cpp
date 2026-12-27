// What a blow meets on the piano, and what is heard of it (src/stellate88/table/PreparedPiano.h). Run by tests/table/piano-blows.test.mjs
#include "../../src/stellate88/table/PreparedPiano.h"
#include <cassert>
#include <cstdio>
using namespace s88::tabletop;
using P = PreparedPiano;
static World w;
static P piano;
static void lid(int n) { w.put[0].dial[dials::piano::LID] = float(n); }
// so loud, and how much of that is over about 2 kHz. Then it is still again
static float loud(float secs, float* bright = nullptr) {
    double all = 0, high = 0; float was = 0;
    const int n = int(secs * 48000 / STEP);
    for (int i = 0; i < n; ++i) {
        static Sound in, out;
        in = Sound {}; out = Sound {};
        w.dt = STEP / 48000.f;
        piano.step(w); piano.play(w, in, out, STEP);
        for (int j = 0; j < STEP; ++j) { const float v = out.l[0][j]; assert(std::isfinite(v) && std::fabs(v) < 16); all += double(v) * v; high += double(v - was) * (v - was); was = v; }
    }
    if (bright) *bright = float(high / (all + 1e-12));
    return float(std::sqrt(all / (n * STEP)));
}
static bool blow(Vec at, With with, float grams, float speed, float sharp, float wide, Vec way = { 0, 0, -1 }) {
    piano.reset();
    Blow b; b.at = at; b.way = way; b.grams = grams; b.speed = speed; b.sharp = sharp; b.wide = wide; b.with = with;
    return piano.struck(w, b);
}
int main() {
    static const Kind kind { "piano", nullptr, 0, 274, 156, 101, 100, 0, 0, nullptr, 0, nullptr };
    w.things = 1; w.put[0].kind = &kind; w.thing[0] = &piano; w.self = 0;
    w.put[0].dial[dials::piano::LOUD] = 1; w.put[0].dial[dials::piano::HAMMER] = 50; lid(3);
    piano.provision(48000); piano.reset();
    const auto at = [](int key, float a) { const PianoLine& q = PIANO_SCALE[key - 21]; return Vec { q.x0 + (q.x1 - q.x0) * a, q.y0 + (q.y1 - q.y0) * a, 0 }; };
    // every part is where it is seen
    for (int key : { 21, 40, 54, 60, 72, 88, 108 }) { const P::Place q = P::part({ at(key, 0.5f).x, at(key, 0.5f).y, 90 }, 3); if (q.part != P::STRING || std::abs(q.key - key) > 1) std::printf("key %d: part %d key %d\n", key, q.part, q.key); assert(q.part == P::STRING); }
    assert(P::part({ -124, PIANO_SCALE[61 - 21].key, 75 }, 3).key == 61 && P::part({ -131, PIANO_SCALE[60 - 21].key, 75 }, 3).key == 60);
    assert(P::part({ PIANO_BARS[1].x0 + 40, PIANO_BARS[1].y0 + 40 * 0.012f, 90 }, 3).part == P::PLATE);
    assert(P::part({ 0, 0, 105 }, 0).part == P::TOPLID && P::part({ -133, 70, 80 }, 3).part == P::CASE && P::part({ 90, 40, 80 }, 3).part == P::NOTHING);
    // a brick on the keys: they go down, and are down for a while
    const float mid = PIANO_SCALE[60 - 21].key;
    assert(blow({ -128, mid, 75 }, WOOD, 2500, 300, 0.4f, 21));
    loud(0.03f); uint8_t told[MOST_MORE]; piano.more(told, MOST_MORE); int down = 0; for (int i = 0; i < 88; ++i) down += told[i] & 64 ? 1 : 0;
    assert(down >= 12 && down <= 18); const float brick = loud(0.5f); assert(brick > 0.01f);
    piano.more(told, MOST_MORE); for (int i = 0; i < 88; ++i) assert(!(told[i] & 64)); // and come up again
    // a coin moves no key
    blow({ -130, mid, 75 }, BRASS, 5, 100, 0.6f, 1); assert(loud(0.3f) < brick * 0.1f);
    // on the strings a ball is dull and steel is bright
    const Vec s = at(48, 0.4f); float dull, bright;
    assert(blow({ s.x, s.y, 89 }, RUBBER, 57, 400, 0.05f, 3)); const float ball = loud(0.5f, &dull);
    assert(blow({ s.x, s.y, 89 }, STEEL, 57, 400, 1, 0.5f)); const float steel = loud(0.5f, &bright);

    assert(ball > 1e-3f && steel > 1e-3f && bright > dull * 2);
    // an open lid is met first, and air is not met at all
    lid(2); const float over = 101.5f + (s.y + 78.4f) * 0.7265f;
    assert(blow({ s.x, s.y, over + 1 }, WOOD, 500, 300, 0.4f, 5)); assert(loud(0.4f) > 1e-4f); piano.more(told, MOST_MORE); assert(!blow({ 100, 60, 90 }, WOOD, 500, 300, 0.4f, 5, { 1, 0, 0 }));
    // the plate, the board, the case: heard, and still in the end
    lid(3); for (Vec q : { Vec { -109, 40, 88 }, Vec { 60, -5, 85 }, Vec { -100, 77, 100 }, Vec { -115, -67, 20 } }) { assert(blow(q, STEEL, 1500, 600, 1, 4)); const float now = loud(0.3f); assert(now > 0.01f); loud(4); assert(loud(0.2f) < now * 0.02f); }
    std::puts("ok");
}
