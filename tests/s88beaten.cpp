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
    // the block is sawn in two: a blow to one side is another note than a blow to the other, and both are as loud
    const auto told = [](float where) {
        auto body = std::make_unique<beaten::Body>();
        body->ready(48000);
        body->strike(beaten::objectOf(beaten::BLOCK), 0.8f, 0, 0.5f, 0.5f, 5, { where, 0, 0 });
        // (how much there is of the thin lip's own note, 1129 Hz, and of the thick one's, four semitones under it)
        double sum = 0, part[2][2] = {};
        for (int i = 0; i < 4800; ++i) {
            const double v = body->tick(); sum += v * v;
            for (int k = 0; k < 2; ++k) { const double a = 6.283185307 * (k ? 896 : 1129) * i / 48000; part[k][0] += v * std::cos(a); part[k][1] += v * std::sin(a); }
        }
        return std::pair<double, double>(std::sqrt(sum), std::hypot(part[1][0], part[1][1]) / std::hypot(part[0][0], part[0][1]));
    };
    const auto thin = told(-1), thick = told(1);
    check(thin.second < 0.6 && thick.second > 1.6, "each lip has its own note", thin.second / thick.second);
    check(std::fabs(20 * std::log10(thin.first / thick.first)) < 3, "and is as loud", thin.first / thick.first);
    if (!failed) std::printf("ok: struck again and again, what rang goes on\n");
    return failed ? 1 : 0;
}
