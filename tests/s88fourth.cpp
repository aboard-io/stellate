// The Fourth Hand's movement and its sound (docs/FOURTH-HAND.md): each part of it makes a difference that can be
// measured, and the answer never depends on where or how it was asked for.
#include "../src/stellate88/FourthHand.h"
#include "../src/stellate88/FxPack.h"
#include "../src/stellate88/Insert.h"
#include <cstdio>
#include <string>

using namespace s88;
using namespace s88::fourth;

static int failed = 0;
static void check(bool ok, const char* what, double got = 0) {
    std::printf("%s  %s  (%.4g)\n", ok ? "ok  " : "FAIL", what, got);
    if (!ok) ++failed;
}

// a chord with one loud pin and two quiet ones, then a quiet one alone; two blows of the hammer
static const char* PINS_ = "\"wheels\":[{\"teeth\":16,\"pins\":["
    "{\"turn\":0,\"tongue\":0,\"high\":0.34},{\"turn\":0,\"tongue\":4,\"high\":0.12},{\"turn\":0,\"tongue\":7,\"high\":0.12},"
    "{\"turn\":0.5,\"tongue\":9,\"high\":0.12},"
    "{\"turn\":0.25,\"drum\":1,\"high\":0.3},{\"turn\":0.8125,\"drum\":1,\"high\":0.3}]},"
    "{\"teeth\":15,\"pins\":[{\"turn\":0.2,\"tongue\":12,\"high\":0.2},{\"turn\":0.7,\"tongue\":14,\"high\":0.3}]}]";
static std::shared_ptr<const Spec> with(const std::string& more = "") { return read("{" + std::string(PINS_) + more + "}"); }
static int count(const std::vector<Event>& v, Kind k) {
    int n = 0;
    for (const Event& e : v) n += e.kind == k;
    return n;
}
static const Event* first(const std::vector<Event>& v, Kind k, int lane) {
    for (const Event& e : v) if (e.kind == k && e.lane == lane) return &e;
    return nullptr;
}
static double late(const Event* e) { return e ? (e->at - e->meant) * 125 : 1e9; } // (ms at 120 a minute)

static std::vector<float> play(const Spec& s, double from, double sixteenths, int block, double bpm = 120, double sr = 48000) {
    Unit u;
    u.provision(s, sr);
    Clock clk {};
    clk.bpm = bpm; clk.sr = sr; clk.inc16 = bpm / 15 / sr; clk.running = true;
    FxCtx c;
    c.held = true; c.note = 0; c.velocity = 1; c.running = true;
    const long n = long(sixteenths / clk.inc16);
    std::vector<float> L(size_t(n + block)), R(size_t(n + block));
    for (long i = 0; i < n; i += block) {
        clk.pos16 = from + double(i) * clk.inc16;
        u.process(s, &L[size_t(i)], &R[size_t(i)], block, clk, c);
    }
    L.resize(size_t(n));
    return L;
}
static double apart(const std::vector<float>& a, size_t skip, const std::vector<float>& b, size_t from) { // dB under a
    double d = 0, e = 1e-20;
    for (size_t i = from; i < b.size() && i + skip < a.size(); ++i) {
        d += double(a[i + skip] - b[i]) * double(a[i + skip] - b[i]);
        e += double(a[i + skip]) * double(a[i + skip]);
    }
    return 10 * std::log10((d + 1e-20) / e);
}
static double loud(const std::vector<float>& a) {
    double e = 0;
    for (float v : a) e += double(v) * double(v);
    return 10 * std::log10(e / double(a.size()) + 1e-20);
}

int main() {
    // ---- the comb gives
    const auto free = with(), held = with(",\"comb\":{\"held\":1}");
    const auto a = happens(*free, 15.9, 31.9), b = happens(*held, 16, 32);
    check(count(a, MISS) == 2, "a loud pin beside two quiet ones: the comb rises and both miss", count(a, MISS));
    check(first(a, PLUCK, 9) != nullptr, "the same quiet pin alone is heard");
    check(count(b, MISS) == 0 && count(b, PLUCK) == count(a, PLUCK) + 2, "held in a clamp, both come back", count(b, PLUCK));
    check(first(b, PLUCK, 0)->how > 1.2f * first(a, PLUCK, 0)->how, "and the loud one is louder", double(first(b, PLUCK, 0)->how / first(a, PLUCK, 0)->how));

    // ---- the spring in the drive
    const auto direct = with(",\"drive\":{\"direct\":1}");
    const auto c = happens(*direct, 15.9, 31.9);
    const auto full = [](const char* how) { // five pins and a blow
        return happens(*read(std::string("{\"wheels\":[{\"teeth\":16,\"pins\":[{\"turn\":0,\"tongue\":0,\"high\":0.3},{\"turn\":0,\"tongue\":4,\"high\":0.3},{\"turn\":0,\"tongue\":7,\"high\":0.3},"
            "{\"turn\":0,\"tongue\":12,\"high\":0.3},{\"turn\":0,\"tongue\":16,\"high\":0.3},{\"turn\":0,\"drum\":1,\"high\":0.3}]}],\"drive\":{") + how + "}}"), 15.9, 31.9);
    };
    const double springy = late(first(full("\"fly\":50"), PLUCK, 0)), stiff = late(first(full("\"direct\":1"), PLUCK, 0)), alone = late(first(a, PLUCK, 9));
    check(springy - stiff > 3 && springy - stiff < 15, "a chord holds a sprung wheel back, ms at 120", springy - stiff);
    check(springy - alone > 2.5, "a quiet pin alone does not: the difference, ms", springy - alone);
    // teeth 15 against a sixteenth: its pins fall between releases, where a wheel with no flywheel stands still
    check(std::fabs(late(first(c, PLUCK, 14)) - late(first(a, PLUCK, 14))) > 20, "between releases a stiff drive waits for the next tooth, ms", late(first(c, PLUCK, 14)) - late(first(a, PLUCK, 14)));

    // ---- the hammer's spring
    const auto slack = with(",\"hammer\":{\"spring\":0}");
    const auto d = happens(*slack, 15.9, 31.9);
    const Event *hit = first(a, STRIKE, DRUM), *soft = first(d, STRIKE, DRUM);
    check(hit && soft && hit->how > 4 * soft->how, "with no spring the hammer lands far more softly", hit && soft ? double(hit->how / soft->how) : 0);
    check(late(soft) - late(hit) > 20, "and later, ms", late(soft) - late(hit));
    const auto drum = [](const char* spring) {
        return play(*read(std::string("{\"wheels\":[{\"teeth\":16,\"pins\":[{\"turn\":0.25,\"drum\":1,\"high\":0.3}]}],\"hammer\":{\"spring\":") + spring + "}}"), 0, 32, 128);
    };
    const double fell = loud(drum("100")) - loud(drum("0"));
    check(fell > 12, "which is heard, dB", fell);

    // ---- beat error is swing, and a heavy flywheel irons it out
    const auto swing = [](const char* fly) {
        const auto s = read(std::string("{\"wheels\":[{\"teeth\":16,\"pins\":[{\"turn\":0,\"tongue\":3},{\"turn\":0.0625,\"tongue\":5}]}],\"drive\":{\"error\":90,\"fly\":") + fly + "}}");
        const auto v = happens(*s, 15.9, 31.9);
        return late(first(v, PLUCK, 5)) - late(first(v, PLUCK, 3));
    };
    const double light = swing("0"), heavy = swing("100");
    check(std::fabs(light - 27.04) < 1.5, "90 degrees of beat error is 60.8% swing on a light flywheel, ms late", light);
    check(std::fabs(heavy) < 5, "and is gone on a heavy one", heavy);

    // ---- one answer
    {
        const auto same = [&](const Spec& s) {
            std::vector<Event> run, pieces = happens(s, 0, 256);
            const auto p = std::make_unique<Piece>();
            Train::through(s.works, 0, 256, *p, [&](const Event& e) { if (e.at < 256) run.push_back(e); });
            const auto less = [](const Event& x, const Event& y) { return x.at < y.at; };
            std::stable_sort(run.begin(), run.end(), less);
            run.erase(std::remove_if(run.begin(), run.end(), [](const Event& e) { return e.kind < PLUCK; }), run.end());
            pieces.erase(std::remove_if(pieces.begin(), pieces.end(), [](const Event& e) { return e.kind < PLUCK; }), pieces.end());
            if (run.size() != pieces.size()) return 1e9;
            double most = 0;
            for (size_t i = 0; i < run.size(); ++i) most = std::max(most, std::fabs(run[i].at - pieces[i].at) * 125000);
            return most;
        };
        double worst = std::max(same(*free), std::max(same(*held), same(*direct)));
        for (const char* fly : { "0", "50", "100" }) worst = std::max(worst, same(*with(std::string(",\"drive\":{\"error\":90,\"fly\":") + fly + "}")));
        check(worst < 21, "sixteen bars in one go and in pieces agree, microseconds", worst);
    }
    const auto whole = play(*free, 0, 96, 128);
    for (int block : { 37, 64, 512 }) check(apart(whole, 0, play(*free, 0, 96, block), 0) < -100, "any block size, dB apart", apart(whole, 0, play(*free, 0, 96, block), 0));
    const auto from = play(*free, 37, 48, 128);
    check(apart(whole, 37 * 6000, from, 9600) < -25, "from the middle, the same after 0.2 s, dB apart", apart(whole, 37 * 6000, from, 9600));
    {
        const auto x = play(*free, 0, 32, 128, 60), y = play(*free, 0, 32, 128, 180);
        check(loud(x) < 0 && loud(y) < 0 && loud(x) > -60, "at any tempo", loud(y));
    }
    // a pin on the first beat is heard when the song starts there
    {
        const auto v = play(*read("{\"wheels\":[{\"teeth\":16,\"pins\":[{\"turn\":0,\"tongue\":3,\"high\":0.3}]}]}"), 0, 4, 128);
        check(loud(v) > -60, "the first beat is there at the start", loud(v));
    }
    // the fullest machine there is, for a long time: it stays finite and in range
    {
        std::string t = "{\"wheels\":[";
        for (int q = 0; q < 2; ++q) {
            t += std::string(q ? "," : "") + "{\"teeth\":" + (q ? "5" : "32") + ",\"pins\":[";
            for (int i = 0; i < PINS; ++i) t += std::string(i ? "," : "") + "{\"turn\":" + std::to_string(double(i) / PINS) + ",\"tongue\":" + std::to_string(i % 25) + ",\"high\":0.4" + (i % 9 ? "" : ",\"drum\":1") + "}";
            t += "]}";
        }
        const auto v = play(*read(t + "],\"hammer\":{\"spring\":150},\"comb\":{\"held\":1,\"gap\":0}}"), 0, 256, 128);
        float most = 0;
        for (float x : v) most = std::max(most, std::fabs(x));
        check(most < 3 && most > 0.05f, "full and loud, it stays in range", double(most));
    }
    for (const char* junk : { "", "[]", "7", "{\"wheels\":7}", "{\"wheels\":[{\"teeth\":\"x\",\"pins\":[null,3]}]}", "{\"wheels\":[{\"teeth\":-1,\"pins\":[{\"turn\":9e99}]}]}" })
        play(*read(junk), 0, 8, 128);
    std::printf(failed ? "%d FAILED\n" : "all good\n", failed);
    return failed ? 1 : 0;
}
