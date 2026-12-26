// What a clockwork's hammers beat (src/stellate88/Beaten.h): one blow after another on the same thing.
//   what rings of the last blow goes on under the next, the hammer's own knock and the loose lid with it
#include "../src/stellate88/Beaten.h"
#include <cmath>
#include <cstdio>
#include <memory>

using namespace s88;

static int failed = 0;
static void check(bool ok, const char* what, double got) { if (!ok) { ++failed; std::printf("FAILED %s: %g\n", what, got); } }

int main() {
    for (const int what : { beaten::TIN, beaten::BIG, beaten::PLATES, beaten::BAR }) {
        const beaten::Object& o = beaten::objectOf(what);
        // seven loud blows and after each a very soft one: what the soft ones do to what is ringing must be small, whichever voice they come on
        auto body = std::make_unique<beaten::Body>();
        body->ready(48000);
        for (int k = 0; k < 7; ++k) {
            const bool had = k > 0 && body->skin[beaten::Body::VOICES + (body->next + beaten::Body::VOICES - 1) % beaten::Body::VOICES];
            const int last = beaten::Body::VOICES + (body->next + beaten::Body::VOICES - 1) % beaten::Body::VOICES;
            body->strike(o, 0.9f, 0, 1, 0.5f, uint32_t(k));
            check(!had || body->skin[last], "the last blow's knock goes on under the next one", what * 10 + k);
            check(o.also < 0 || k == 0 || body->play[last].seed == uint32_t(k - 1) * 2u + 1 + 77777, "and is the last one's", what * 10 + k);
            for (int i = 0; i < 480; ++i) check(std::isfinite(body->tick()), "a number", k);
        }
        for (int i = 0; i < 48000 * 60 && !body->still(); ++i) body->tick();
        check(body->still(), "it comes to rest", what);
    }
    if (!failed) std::printf("ok: struck again and again, what rang goes on\n");
    return failed ? 1 : 0;
}
