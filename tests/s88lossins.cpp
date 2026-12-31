// The Loss Studio's loop inserts (src/stellate88/LossInserts.h): a loop's generations copied through its inserts.
//   a song's loss route reads its inserts; a route without them is as it was
//   without an insert a copy is exact; with one the difference from the take grows pass after pass
//   a late chain (a LIMITLAB's look-ahead) gives each frame back where it was taken: the onset stays put
//   a boosting insert (FUZZLAB at full) stays within full scale and settles, and the level match is measured after it
//   the result does not depend on the block size
#include "../src/stellate88/LossInserts.h"
#include "../src/stellate88/Json.h"
#include <cmath>
#include <cstdio>
#include <string>
#include <vector>

using namespace s88;

namespace {
int failures = 0;
void check(bool ok, const std::string& what) {
    std::printf("%s %s\n", ok ? "ok  " : "FAIL", what.c_str());
    if (!ok) ++failures;
}
constexpr double SR = 48000;
constexpr long FRAMES = 4800; // a loop of 0.1 s: one bar at the clock below
constexpr double STEPS = 16;

Song songWith(const std::string& inserts) {
    return songFromJson(Json::parse("{\"v\":5,\"loss\":[{\"on\":1,\"copy\":2,\"inserts\":[" + inserts + "]}]}"));
}

struct Run {
    std::vector<std::vector<int16_t>> gens; // each generation's frames, as it was when the next one began
    std::vector<float> gain;                // the level match (LISTEN 4) after each
    std::vector<int16_t> dry;
};

// the take through the loop's copy (RECOPY) count times, the song's route 0 inserts on it
Run generations(const Song& song, const std::vector<int16_t>& dry, int count, int block) {
    Looper lp;
    std::vector<uint64_t> mem(Looper::bytes(FRAMES) / 8 + 1);
    lp.setBuffers(0, mem.data(), FRAMES);
    lp.load(0, dry.data(), FRAMES, STEPS, 0, false, 1);
    LossRoute r = song.loss[0];
    for (int k = 0; k < r.inserts.size(); ++k) {
        InsertSlot& s = r.inserts[size_t(k)];
        auto p = std::make_unique<InsertProc>();
        p->prepare(SR, true, true, true);
        p->provisionRing(s.type);
        p->provisionPack(s.type);
        s.at = std::make_shared<InsertPlace>();
        s.at->proc.put(1, std::move(p));
        s.at->proc.take();
    }
    LossInserts chain;
    chain.make(block);
    Looper::Ctx c;
    c.lossPass = c.playing = c.bus[0].active = true;
    c.bus[0].copy.mode = 2;
    c.sr = SR;
    c.sps = double(FRAMES) / STEPS;
    std::vector<float> left(static_cast<size_t>(block)), right(static_cast<size_t>(block));
    float* ol[numLoops] = { left.data() };
    float* orr[numLoops] = { right.data() };
    Run out;
    out.dry = dry;
    unsigned seen = 0;
    const auto& l = lp.loop(0);
    FxCtx ctx;
    for (long done = 0; done < long(count + 1) * FRAMES + 2;) {
        c.n = int(std::min<long>(block, long(count + 1) * FRAMES + 2 - done));
        chain.attach(lp.memory(0), r.inserts.size() > 0);
        lp.process(c, nullptr, nullptr, ol, orr);
        chain.run(lp.memory(0), l, r.inserts, song, ctx, SR, 7);
        c.p0 += c.n / c.sps;
        done += c.n;
        // a generation is read once the next pass has given back what the inserts still held (two blocks on)
        if (l.memory.generation > seen && done % FRAMES >= 2 * size_t(block) + 1024) {
            seen = l.memory.generation;
            const int16_t* p = l.memory.latest(l.buf);
            out.gens.emplace_back(p, p + 2 * FRAMES);
            out.gain.push_back(l.memory.gain(4));
        }
    }
    return out;
}

std::vector<int16_t> sine(double hz, double amp) {
    std::vector<int16_t> d(2 * FRAMES);
    for (long f = 0; f < FRAMES; ++f) {
        const double v = amp * std::sin(2 * M_PI * hz * double(f) / SR) * 32767;
        d[size_t(2 * f)] = d[size_t(2 * f + 1)] = int16_t(std::lround(v));
    }
    return d;
}
std::vector<int16_t> click(long at, double amp) {
    std::vector<int16_t> d(2 * FRAMES, 0);
    d[size_t(2 * at)] = d[size_t(2 * at + 1)] = int16_t(amp * 32767);
    return d;
}
double rmsDiff(const std::vector<int16_t>& a, const std::vector<int16_t>& b) {
    double e = 0;
    for (size_t i = 0; i < a.size(); ++i) { const double d = (double(a[i]) - b[i]) / 32768; e += d * d; }
    return std::sqrt(e / double(a.size()));
}
double rms(const std::vector<int16_t>& a) {
    double e = 0;
    for (int16_t v : a) e += double(v) / 32768 * v / 32768;
    return std::sqrt(e / double(a.size()));
}
// the first frame past a tenth of the loudest: where the click begins
long onset(const std::vector<int16_t>& a) {
    int pk = 0;
    for (long f = 0; f < FRAMES; ++f) pk = std::max(pk, std::abs(int(a[size_t(2 * f)])));
    for (long f = 0; f < FRAMES; ++f) if (std::abs(int(a[size_t(2 * f)])) * 10 > pk) return f;
    return -1;
}
long loudest(const std::vector<int16_t>& a) {
    long at = 0;
    for (long f = 0; f < FRAMES; ++f) if (std::abs(a[size_t(2 * f)]) > std::abs(a[size_t(2 * at)])) at = f;
    return at;
}
std::string f3(double v) { char b[32]; std::snprintf(b, sizeof b, "%.4f", v); return b; }
} // namespace

int main() {
    // the song's route
    const Song none = songFromJson(Json::parse("{\"v\":5,\"loss\":[{\"on\":1,\"copy\":2}]}"));
    check(none.loss[0].inserts.size() == 0, "a loss route without \"inserts\" has none");
    const Song filt = songWith("{\"type\":\"FILTERLAB\",\"p\":[75,10,0,50],\"mode\":0},{\"type\":\"OFF\"}");
    check(filt.loss[0].inserts.size() == 2 && filt.loss[0].inserts[0].type == INS_FILTERLAB, "a loss route reads its inserts with the slots' own reader");

    // exact without, growing with
    const auto dry = sine(2000, .5);
    const Run plain = generations(none, dry, 12, 128);
    bool exact = plain.gens.size() >= 12;
    for (const auto& g : plain.gens) exact = exact && g == dry;
    check(exact, "without an insert every generation is the take, exactly (" + std::to_string(plain.gens.size()) + " passes)");
    const Run lp = generations(filt, dry, 12, 128);
    // (a sine shifted in phase differs by an amount that comes and goes: its level is what a low-pass takes, pass by pass)
    const double r0 = rms(dry), d2 = r0 - rms(lp.gens[1]), d6 = r0 - rms(lp.gens[5]), d11 = r0 - rms(lp.gens[10]);
    check(lp.gens.size() >= 12 && d2 > 0.005 && d6 > d2 * 1.5 && d11 > d6 * 1.2 && rmsDiff(lp.gens[0], dry) > 0.01,
          "with a low-pass FILTER the level it takes grows: pass 2 " + f3(d2) + ", pass 6 " + f3(d6) + ", pass 11 " + f3(d11) + " of " + f3(r0));

    // no drift
    const auto imp = click(1000, .25);
    Song lim = songWith(R"({"type":"LIMITLAB"})");
    auto& ceiling = lim.loss[0].inserts[0];
    ceiling.p[150] = 100; // Wet ceiling on
    check(insertLatency(ceiling, lim, SR) == 32, "Limitlab wet ceiling has 32 samples of lookahead");
    const auto drive = songWith(R"({"type":"FUZZLAB","p":[30,50,50,50]})");
    const auto crusher = songWith(R"({"type":"FUZZLAB","p":[30,50,50,50,0,39,50,50,60,50]})");
    const auto filter = songWith(R"({"type":"FILTERLAB","p":[95,10,0,50]})");
    for (const auto& [name, song] : std::vector<std::pair<std::string,const Song*>>{
             {"LIMITLAB",&lim}, {"FUZZLAB",&drive}, {"Crusher",&crusher}, {"FILTERLAB",&filter}}) {
        const Run g = generations(*song, imp, 10, 128);
        long worst = 0;
        for (const auto& x : g.gens) worst = std::max(worst, std::labs(onset(x) - 1000));
        // (a late insert is given back exactly; one that is not smears the click a little later each pass, its sound:
        // a FUZZLAB's filters are 4 samples late in the bass, given back, and a few more at the very top)
        check(g.gens.size() >= 10 && (name == "LIMITLAB" ? worst == 0 : worst <= long(g.gens.size()) * 3 / 2), name + ": after " + std::to_string(g.gens.size()) + " passes the onset has moved " + std::to_string(worst) +
              " frames (its loudest frame " + std::to_string(loudest(g.gens.back()) - 1000) + ", the insert's own smear)");
    }

    // no runaway, and the level match measured after the inserts
    const Song hot = songWith("{\"type\":\"FUZZLAB\",\"p\":[100,100,0,100]}");
    const Run h = generations(hot, sine(220, .5), 20, 128);
    bool inRange = h.gens.size() >= 20;
    float worstHeard = 0;
    for (size_t i = 0; i < h.gens.size(); ++i) {
        float pk = 0;
        for (int16_t v : h.gens[i]) pk = std::max(pk, std::abs(float(v)) / 32767.f);
        worstHeard = std::max(worstHeard, pk * h.gain[i]);
        inRange = inRange && pk <= 1.0001f;
    }
    const double r19 = rms(h.gens[18]), r20 = rms(h.gens[19]);
    check(inRange && std::fabs(r20 - r19) < .01 * r19, "FUZZLAB at full over 20 passes stays within full scale and settles (rms " + f3(r19) + " then " + f3(r20) + ")");
    check(worstHeard <= 1.0001f, "the level match after FUZZLAB never pushes a peak past full scale (" + f3(worstHeard) + ")");
    const double want = rms(sine(220, .5)) / rms(h.gens[19]);
    float pk20 = 0;
    for (int16_t v : h.gens[19]) pk20 = std::max(pk20, std::abs(float(v)) / 32767.f);
    const double expect = std::min({ 4.0, 1.0 / pk20, want });
    check(std::fabs(h.gain[19] - expect) < .02 * expect, "the level match is the inserts' output's: " + f3(h.gain[19]) + " (from the pass " + f3(expect) + ")");

    // block size
    const Run a = generations(filt, dry, 6, 128), b = generations(filt, dry, 6, 37);
    check(a.gens.size() >= 6 && b.gens.size() >= 6 && a.gens[5] == b.gens[5], "the same passes in blocks of 128 and of 37");

    // the seam: an aged loop (TAPE, its wow moving each generation a few samples) heard across its wraps without a step
    {
        Looper lp;
        std::vector<uint64_t> mem(Looper::bytes(FRAMES) / 8 + 1);
        lp.setBuffers(0, mem.data(), FRAMES);
        const auto tone = sine(500, .5); // (500 Hz: whole cycles round the loop, so the take itself has no step)
        lp.load(0, tone.data(), FRAMES, STEPS, 0, false, 1);
        Looper::Ctx c;
        c.lossPass = c.playing = c.bus[0].active = true;
        c.bus[0].copy.mode = 2;
        c.bus[0].copy.medium = 1;
        c.bus[0].copy.tape.wow = 100;
        c.bus[0].copy.tape.wear = 60;
        c.sr = SR;
        c.sps = double(FRAMES) / STEPS;
        std::vector<float> outL;
        float left[128], right[128];
        float* ol[numLoops] = { left };
        float* orr[numLoops] = { right };
        for (int b = 0; b < int(12 * FRAMES / 128); ++b) {
            std::fill_n(left, 128, 0.f);
            std::fill_n(right, 128, 0.f);
            c.n = 128;
            lp.process(c, nullptr, nullptr, ol, orr);
            c.p0 += c.n / c.sps;
            outL.insert(outL.end(), left, left + 128);
        }
        // the largest step from one sample to the next at the seams, against the largest anywhere else
        float atSeam = 0, elsewhere = 0;
        for (size_t i = size_t(2 * FRAMES); i + 1 < outL.size(); ++i) {
            const float d = std::fabs(outL[i + 1] - outL[i]);
            const long into = long((i + 1) % size_t(FRAMES));
            if (into < 4 || into > FRAMES - 4) atSeam = std::max(atSeam, d); else elsewhere = std::max(elsewhere, d);
        }
        check(lp.loop(0).memory.generation >= 10 && atSeam < elsewhere * 1.05f, "an aged loop's seam is no steeper than the rest of it: " + f3(atSeam) + " at the seams, " + f3(elsewhere) + " elsewhere (" + std::to_string(lp.loop(0).memory.generation) + " generations)");
    }

    if (failures) std::printf("%d FAILED\n", failures);
    else std::printf("loop inserts: all passed\n");
    return failures ? 1 : 0;
}
