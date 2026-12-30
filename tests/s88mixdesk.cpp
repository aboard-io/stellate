// The MXA-88 desk (docs/STELLATE88.md section 35): the sidechain KEY (another track, a kit's pad, the key's
// high-pass), the NOISE GATE, pre-fader sends, the polarity, the two bus buses (their inserts, level, mute, solo), a
// DRUMS track's pad strips (each pad's insert, EQ, level, pan and sends, into the drum track's own strip), the master
// EQ, the phase meter, MONO, the host parameters and the destinations. And the rule: a song that uses none of it, or
// spells out every default, plays sample for sample as before.
#include "../src/stellate88/Studio.h"
#include "../src/stellate88/Dests.h"
#include "../src/stellate88/SmartMix.h"
#include <algorithm>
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
constexpr int BLOCK = 256;

struct Out { std::vector<float> L, R; std::vector<std::vector<float>> t; Status st; };

// renders `secs` of the song playing (its scene looped), with every track's own output
Out render(const std::string& song, double secs, bool mono = false) {
    Studio studio;
    studio.prepare(SR, BLOCK);
    if (!studio.setSong(song)) std::printf("bad song\n");
    studio.setTransport(0, 0, 0, 100);
    if (mono) studio.engine().command({ Command::SetMonitor, 1 });
    std::vector<float> L(BLOCK), R(BLOCK);
    std::vector<std::vector<float>> tb(2 * numTracks, std::vector<float>(BLOCK));
    float* to[2 * numTracks];
    for (int c = 0; c < 2 * numTracks; ++c) to[c] = tb[size_t(c)].data();
    for (int b = 0; b < 4; ++b) { studio.engine().process(L.data(), R.data(), to, BLOCK); studio.idle(); }
    studio.engine().command({ Command::Play });
    Out o;
    o.t.assign(numTracks, {});
    const int blocks = int(secs * SR / BLOCK);
    for (int b = 0; b < blocks; ++b) {
        studio.engine().process(L.data(), R.data(), to, BLOCK);
        studio.idle();
        o.L.insert(o.L.end(), L.begin(), L.end());
        o.R.insert(o.R.end(), R.begin(), R.end());
        for (int t = 0; t < numTracks; ++t) for (int i = 0; i < BLOCK; ++i) o.t[size_t(t)].push_back(tb[size_t(2 * t)][size_t(i)] + tb[size_t(2 * t + 1)][size_t(i)]);
    }
    o.st = studio.engine().status();
    return o;
}
double rms(const std::vector<float>& x, size_t a = 0, size_t b = ~size_t(0)) {
    b = std::min(b, x.size());
    double s = 0;
    for (size_t i = a; i < b; ++i) s += double(x[i]) * x[i];
    return b > a ? std::sqrt(s / double(b - a)) : 0;
}
double db(double x) { return 20 * std::log10(x + 1e-12); }
double diffDb(const std::vector<float>& a, const std::vector<float>& b) { // the difference against a, dB
    double d = 0, s = 0;
    for (size_t i = 0; i < std::min(a.size(), b.size()); ++i) { d += double(a[i] - b[i]) * (a[i] - b[i]); s += double(a[i]) * a[i]; }
    return 10 * std::log10((d + 1e-30) / (s + 1e-30));
}
bool same(const Out& a, const Out& b) { return a.L == b.L && a.R == b.R; }

// ---- songs
std::string drum(const char* name, int model, int decay) {
    return std::string("{\"name\":\"") + name + "\",\"algo\":11,\"filter\":0,\"level\":90,\"note\":60,\"ops\":[{\"type\":\"DRUM\",\"wave\":" + std::to_string(model) +
           ",\"level\":100,\"env\":{\"a\":0,\"d\":" + std::to_string(decay) + ",\"s\":0,\"r\":" + std::to_string(decay) + "}}]}";
}
// a kit: kick, snare, hats; strips: each pad's "strip" (or "")
std::string kit(const std::vector<std::string>& strips = {}) {
    const std::string pads[8] = { drum("KICK", DR_CLUB_KICK, 350), drum("SNARE", DR_CLUB_SNARE, 250), drum("CLAP", DR_CLAP, 250), drum("HAT", DR_CLOSEDHAT, 60),
                                  drum("OPEN", DR_OPENHAT, 500), drum("TOM", DR_TOM, 300), drum("RIM", DR_RIM, 100), drum("RIDE", DR_CYMBAL, 600) };
    std::string k = "[";
    for (int p = 0; p < 8; ++p) {
        std::string s = pads[p];
        if (p < int(strips.size()) && !strips[size_t(p)].empty()) s = s.substr(0, s.size() - 1) + ",\"strip\":" + strips[size_t(p)] + "}";
        k += (p ? "," : "") + s;
    }
    return k + "]";
}
std::string hit(int s, int n, int l = 1) { return "{\"s\":" + std::to_string(s) + ",\"n\":" + std::to_string(n) + ",\"l\":" + std::to_string(l) + ",\"v\":100}"; }
std::string beatNotes() { std::string n; for (int s : { 0, 4, 8, 12 }) n += (n.empty() ? "" : ",") + hit(s, 0); for (int s : { 4, 12 }) n += "," + hit(s, 1); for (int s = 2; s < 16; s += 4) n += "," + hit(s, 3); return n; }
std::string drumTrack(const std::string& extra = "", const std::vector<std::string>& strips = {}) {
    return "{\"name\":\"DRUMS\"" + extra + ",\"mode\":3,\"level\":80,\"pan\":0,\"kit\":" + kit(strips) + ",\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[" + beatNotes() + "]}]}";
}
// a held sine (a bass, or a pad): POLY, a note a bar
std::string sineTrack(const char* name, int note, const std::string& extra = "", int wave = 0) {
    return std::string("{\"name\":\"") + name + "\"" + extra + ",\"mode\":0,\"level\":80,\"pan\":0,\"patch\":{\"algo\":11,\"filter\":0,\"level\":90,\"slop\":0,\"ops\":[{\"type\":\"OSC\",\"wave\":" + std::to_string(wave) +
           ",\"level\":100,\"env\":{\"a\":2,\"d\":100,\"s\":100,\"r\":20}}]}" + ",\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[" + hit(0, note, 16) + "]}]}";
}
std::string song(const std::vector<std::string>& tracks, std::string extra = "", bool hall = false) {
    std::string t, pats;
    for (size_t k = 0; k < tracks.size(); ++k) { t += (k ? "," : "") + tracks[k]; pats += (k ? ",0" : "0"); }
    if(hall && extra.find("\"buses\"")==std::string::npos) {
        extra+=R"(,"buses":[{"name":"Hall","level":80,"inserts":[{"type":"VERBLAB","mix":100}]}])";
    }
    return "{\"v\":5,\"name\":\"T\",\"bpm\":120,\"swing\":50,\"key\":0,\"scale\":\"MINOR\",\"master\":80,\"tracks\":[" + t + "],\"scenes\":[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[" + pats +
           "]}],\"sections\":[{\"scene\":\"s1\",\"bars\":4}],\"machine\":{\"dac\":\"CLEAN\"}" + extra + "}";
}
constexpr bool HALL=true;

// the bass's level just after each kick and late in each beat (dB): the ducking's depth
void duckDepth(const std::vector<float>& x, double& early, double& late) {
    double e = 0, l = 0;
    int k = 0;
    for (double t0 = 2.0; t0 < 3.9; t0 += 0.5, ++k) {
        const size_t i0 = size_t(t0 * SR);
        e += db(rms(x, i0 + size_t(0.015 * SR), i0 + size_t(0.06 * SR)));
        l += db(rms(x, i0 + size_t(0.38 * SR), i0 + size_t(0.48 * SR)));
    }
    early = e / k; late = l / k;
}
} // namespace

int main() {
    // ---------------------------------------------------------------- nothing used: sample for sample
    {
        const std::string plain = song({ drumTrack(), sineTrack("BASS", 36, ",\"inserts\":[{\"type\":\"LIMITLAB\",\"p\":[50,50,50,50]}]") }, "", HALL);
        const std::string spelt = song({ drumTrack(",\"out\":0,\"sendPre\":[0,0,0],\"phase\":0", { "{\"level\":100,\"pan\":0,\"sends\":[0,0,0],\"sendPre\":[0,0,0],\"insert\":null,\"eq\":null}" }),
                                         sineTrack("BASS", 36, ",\"inserts\":[{\"type\":\"LIMITLAB\",\"p\":[50,50,50,50],\"key\":-1,\"keyPad\":-1,\"keyHp\":0}]") },
                                       ",\"buses\":[],\"mix\":{\"eq\":{\"on\":1,\"low\":64,\"mid\":64,\"high\":64}}", HALL);
        const Out a = render(plain, 2), b = render(spelt, 2);
        check(same(a, b), "every desk default spelt out: sample for sample the song without them");
        // a bus that no track uses changes nothing
        const Out c = render(song({ drumTrack(), sineTrack("BASS", 36, ",\"inserts\":[{\"type\":\"LIMITLAB\",\"p\":[50,50,50,50]}]") },
                                  ",\"buses\":[{\"name\":\"VOX\",\"level\":30,\"inserts\":[{\"type\":\"FUZZLAB\"}]}]", HALL), 2);
        double most = 0; // (its inserts may be late, and then every track goes through a line: sums in another order)
        for (size_t i = 0; i < a.L.size(); ++i) most = std::max({ most, std::fabs(double(a.L[i]) - c.L[i]), std::fabs(double(a.R[i]) - c.R[i]) });
        check(a.L.size() == c.L.size() && most < 2e-7, "a bus no track goes to: in time, and the same to a float's last bit");
    }
    // ---------------------------------------------------------------- the KEY: the bass ducked by the kick
    {
        const std::string comp = "{\"type\":\"LIMITLAB\",\"p\":[39,80,1,3],\"mix\":100";
        const Out self = render(song({ drumTrack(), sineTrack("BASS", 33, ",\"inserts\":[" + comp + "}]") }), 4);
        const Out kick = render(song({ drumTrack(), sineTrack("BASS", 33, ",\"inserts\":[" + comp + ",\"key\":0,\"keyPad\":0}]") }), 4);
        const Out snare = render(song({ drumTrack(), sineTrack("BASS", 33, ",\"inserts\":[" + comp + ",\"key\":0,\"keyPad\":1}]") }), 4);
        const Out whole = render(song({ drumTrack(), sineTrack("BASS", 33, ",\"inserts\":[" + comp + ",\"key\":0}]") }), 4);
        double e0, l0, e1, l1, e2, l2, e3, l3;
        duckDepth(self.t[1], e0, l0);
        duckDepth(kick.t[1], e1, l1);
        duckDepth(snare.t[1], e2, l2);
        duckDepth(whole.t[1], e3, l3);
        std::printf("     bass after the kick / late in the beat: own %.1f / %.1f, kick key %.1f / %.1f, snare key %.1f / %.1f, the kit %.1f / %.1f dB\n", e0, l0, e1, l1, e2, l2, e3, l3);
        check(std::fabs(e0 - l0) < 1.5, "the bass compressed on its own: steady through the beat");
        check(l1 - e1 > 8, "keyed by the kick pad: ducked more than 8 dB after each kick");
        check(l2 - e2 < l1 - e1 - 4, "keyed by the snare pad: not pumping on every kick (the snare plays on 2 and 4)");
        check(l3 - e3 > 8, "keyed by the whole kit: ducked on the beat");
        check(kick.st.mix.dynGr[1] >= 0, "the strip's dynamics are in the status");
        // one key, two listeners (ENGINE-REVIEW change 8): the drums key the bass's COMPRESSOR (the kick pad) and a pad's
        // PITCHLAB (the whole kit) at once; each hears what it hears alone
        {
            const std::string voc = "{\"type\":\"PITCHLAB\",\"p\":[50,55,65,50,0,80,36,55,50,67,50,50,50,100],\"mix\":100,\"key\":0}";
            const Out both = render(song({ drumTrack(), sineTrack("BASS", 33, ",\"inserts\":[" + comp + ",\"key\":0,\"keyPad\":0}]"), sineTrack("PAD", 69, ",\"inserts\":[" + voc + "]") }), 2);
            const Out compOnly = render(song({ drumTrack(), sineTrack("BASS", 33, ",\"inserts\":[" + comp + ",\"key\":0,\"keyPad\":0}]"), sineTrack("PAD", 69) }), 2);
            const Out vocOnly = render(song({ drumTrack(), sineTrack("BASS", 33), sineTrack("PAD", 69, ",\"inserts\":[" + voc + "]") }), 2);
            const Out plain = render(song({ drumTrack(), sineTrack("BASS", 33), sineTrack("PAD", 69) }), 2);
            check(diffDb(both.t[1], compOnly.t[1]) < -120, "one key, two listeners: the bass's keyed COMPRESSOR as alone (" + std::to_string(diffDb(both.t[1], compOnly.t[1])) + " dB)");
            check(diffDb(both.t[2], vocOnly.t[2]) < -120, "and the pad's PITCHLAB on the kit as alone (" + std::to_string(diffDb(both.t[2], vocOnly.t[2])) + " dB)");
            check(diffDb(vocOnly.t[2], plain.t[2]) > -40, "the PITCHLAB does hear the kit (it changes the pad)");
        }
        // (49.4) the same KEY a USER insert's second input: a program that plays its KEY alone (BSIDE) is the kit, mono,
        // on the pad; with no KEY, silence; the pad's own note (KNOTE 2) is read as the track's newest
        {
            const std::string side = ",\"micro\":[{\"mc\":2,\"name\":\"SIDE\",\"code\":[[\"BSIDE\",2,0,0,0],[\"BMOV\",0,2],[\"BMOV\",1,2]]},"
                                     "{\"mc\":2,\"name\":\"NOTE\",\"code\":[[\"KNOTE\",8,0,0,2],[\"KMULI\",8,8,0,0.001],[\"BK\",0,8],[\"BK\",1,8]]}]";
            const std::string user = "{\"type\":\"USER\",\"prog\":0,\"p\":[50,50,50,50],\"mix\":100";
            const Out keyed = render(song({ drumTrack(), sineTrack("PAD", 69, ",\"inserts\":[" + user + ",\"key\":0}]") }, side), 2);
            const Out none = render(song({ drumTrack(), sineTrack("PAD", 69, ",\"inserts\":[" + user + ",\"key\":-1}]") }, side), 2);
            const Out note = render(song({ drumTrack(), sineTrack("PAD", 69, ",\"inserts\":[{\"type\":\"USER\",\"prog\":1,\"p\":[50,50,50,50],\"mix\":100}]") }, side), 1);
            const double kr = rms(keyed.t[1], size_t(SR / 2)), nr = rms(none.t[1], size_t(SR / 2));
            const double nv = note.t[1].empty() ? 0 : double(note.t[1][size_t(SR / 2)]);
            std::printf("     a USER insert keyed by the kit: %.1f dB; with no KEY: %.1f dB; its track's note read as %.3f\n", db(kr), db(nr + 1e-12), nv);
            check(kr > 1e-3 && nr < 1e-4, "a USER insert hears its KEY (BSIDE): the kit with a KEY, silence with none");
            check(nv > 0.05, "a USER insert reads its track's newest note (KNOTE 2)");
        }
        // a muted key track: what does it do? (ENGINE-REVIEW 3.2.2: keys are taken before everything)
        {
            const Out muted = render(song({ drumTrack(",\"mute\":1"), sineTrack("BASS", 33, ",\"inserts\":[" + comp + ",\"key\":0,\"keyPad\":0}]") }), 4);
            double em, lm;
            duckDepth(muted.t[1], em, lm);
            std::printf("     keyed by a muted kick: %.1f / %.1f dB; the kick track's level %.1f dB\n", em, lm, db(rms(muted.t[0])));
            check(rms(muted.t[0]) == 0, "a muted key track is silent");
            check(lm - em > 8, "and still keys: the bass ducks on the muted kick (a desk's pre-fader key, spec 35)");
        }
        // the drums themselves are untouched by being a key
        check(diffDb(self.t[0], kick.t[0]) < -120, "the kick track sounds the same for being a key (" + std::to_string(diffDb(self.t[0], kick.t[0])) + " dB)");
        // the key's high-pass: a bass keying a pad's compressor pumps it; high-passed at 500 Hz, much less
        const std::string pcomp = "{\"type\":\"LIMITLAB\",\"p\":[35,80,1,3],\"mix\":100,\"key\":1";
        const std::vector<std::string> bassKick = { drumTrack(), sineTrack("SUB", 33) };
        const Out k0 = render(song({ drumTrack(), sineTrack("SUB", 33, ",\"level\":0"), sineTrack("PAD", 69, ",\"inserts\":[" + pcomp + "}]") }), 2);
        const Out k1 = render(song({ drumTrack(), sineTrack("SUB", 33, ",\"level\":0"), sineTrack("PAD", 69, ",\"inserts\":[" + pcomp + ",\"keyHp\":127}]") }), 2);
        const double r0 = db(rms(k0.t[2], size_t(SR), size_t(2 * SR))), r1 = db(rms(k1.t[2], size_t(SR), size_t(2 * SR)));
        std::printf("     a pad keyed by a 55 Hz sine: %.1f dB; the key high-passed at 500 Hz: %.1f dB\n", r0, r1);
        check(r1 - r0 > 6, "the key's high-pass: the low key no longer squeezes it");
        check(rms(k0.t[1]) == 0, "a key track at level 0 is silent, and still keys (a ghost key)");
    }
    // ---------------------------------------------------------------- NOISE GATE: keyed, the pad opens on the kick
    {
        const Out open = render(song({ drumTrack(), sineTrack("PAD", 69) }), 2);
        const Out gated = render(song({ drumTrack(), sineTrack("PAD", 69, ",\"inserts\":[{\"type\":\"LIMITLAB\",\"p\":[66,100,1,1,0,50,50,50,50,14],\"key\":0,\"keyPad\":0}]") }), 2);
        double e, l;
        duckDepth(std::vector<float>(gated.t[1].begin(), gated.t[1].end()), e, l);
        (void)e; (void)l;
        // over 1..2 s: open after each kick, shut late in each beat
        double eo = 0, lo = 0;
        for (double t0 = 1.0; t0 < 1.9; t0 += 0.5) { const size_t i0 = size_t(t0 * SR); eo += db(rms(gated.t[1], i0 + size_t(0.005 * SR), i0 + size_t(0.04 * SR))); lo += db(rms(gated.t[1], i0 + size_t(0.3 * SR), i0 + size_t(0.45 * SR))); }
        eo /= 2; lo /= 2;
        const double ref = db(rms(open.t[1], size_t(SR), size_t(2 * SR)));
        std::printf("     a pad (%.1f dB) gated by the kick: %.1f dB on the hit, %.1f dB between\n", ref, eo, lo);
        check(std::fabs(eo - ref) < 3 && ref - lo > 40, "the NOISE GATE keyed by the kick: open on the hit, shut between");
        const Out exp = render(song({ drumTrack(), sineTrack("PAD", 69, ",\"inserts\":[{\"type\":\"LIMITLAB\",\"p\":[66,10,1,1,0,50,50,50,50,14],\"key\":0,\"keyPad\":0}]") }), 2);
        double lx = 0;
        for (double t0 = 1.0; t0 < 1.9; t0 += 0.5) { const size_t i0 = size_t(t0 * SR); lx += db(rms(exp.t[1], i0 + size_t(0.3 * SR), i0 + size_t(0.45 * SR))); }
        lx /= 2;
        check(std::fabs(ref - lx - 8) < 1, "RANGE 10: an expander's 8 dB dip (" + std::to_string(ref - lx) + ")");
    }
    // ---------------------------------------------------------------- sends before the fader
    {
        const Out post = render(song({ sineTrack("PAD", 69, ",\"level\":0,\"sends\":[100,0,0]") }, "", HALL), 2);
        const Out pre = render(song({ sineTrack("PAD", 69, ",\"level\":0,\"sends\":[100,0,0],\"sendPre\":[1,0,0]") }, "", HALL), 2);
        const Out muted = render(song({ sineTrack("PAD", 69, ",\"level\":0,\"mute\":1,\"sends\":[100,0,0],\"sendPre\":[1,0,0]") }, "", HALL), 2);
        check(rms(post.L) < 1e-6 && rms(pre.L) > 1e-3, "the fader down: a post-fader send is silent, a pre-fader one still feeds the HALL");
        check(rms(muted.L) < 1e-6, "a pre-fader send follows the mute");
    }
    // ---------------------------------------------------------------- the polarity
    {
        const Out one = render(song({ sineTrack("A", 57) }), 1);
        const Out inv = render(song({ sineTrack("A", 57, ",\"phase\":1") }), 1);
        bool neg = rms(one.t[0]) > 1e-3;
        for (size_t i = 0; i < one.t[0].size(); ++i) neg = neg && inv.t[0][i] == -one.t[0][i];
        check(neg, "the polarity inverted: the track's output, sample for sample, negated");
    }
    // ---------------------------------------------------------------- buses
    {
        const std::string g = ",\"buses\":[{\"name\":\"VOX\",\"level\":100},{\"name\":\"GTR\",\"level\":0}]";
        const Out direct = render(song({ sineTrack("A", 57), drumTrack() }), 2);
        const Out viaG = render(song({ sineTrack("A", 57, ",\"out\":1"), drumTrack() }, g), 2);
        const Out viaG2 = render(song({ sineTrack("A", 57, ",\"out\":2"), drumTrack() }, g), 2);
        check(diffDb(direct.L, viaG.L) < -100, "a track through a bus at level 100: the master hears it as before (" + std::to_string(diffDb(direct.L, viaG.L)) + " dB)");
        const Out drumsOnly = render(song({ sineTrack("A", 57, ",\"mute\":1"), drumTrack() }), 2);
        check(diffDb(drumsOnly.L, viaG2.L) < -100, "through a bus at level 0: only the drums are left");
        const Out mutedG = render(song({ sineTrack("A", 57, ",\"out\":1"), drumTrack() }, ",\"buses\":[{\"name\":\"VOX\",\"level\":100,\"mute\":1}]"), 2);
        check(std::fabs(db(rms(mutedG.L)) - db(rms(viaG2.L))) < 0.1, "a bus muted mutes its tracks");
        const Out soloG = render(song({ sineTrack("A", 57, ",\"out\":1"), drumTrack() }, ",\"buses\":[{\"name\":\"VOX\",\"level\":100,\"solo\":1}]"), 2);
        check(rms(soloG.t[1]) == 0 && rms(soloG.L) > 1e-3, "a bus soloed: its tracks play, the others are cut");
        const Out comp = render(song({ sineTrack("A", 57, ",\"out\":1"), drumTrack(",\"out\":1") }, ",\"buses\":[{\"name\":\"BUS\",\"level\":100,\"inserts\":[{\"type\":\"LIMITLAB\",\"p\":[39,80,1,3],\"mix\":100}]}]"), 2);
        check(comp.st.mix.busDyn[0] > 1 && comp.st.mix.busPeak[0] > 0, "a bus's COMPRESSOR works on what its tracks sum to (" + std::to_string(comp.st.mix.busDyn[0]) + " dB)");
        const Out sendG = render(song({ sineTrack("A", 57, ",\"out\":1") }, ",\"buses\":[{\"name\":\"VOX\",\"level\":0,\"sends\":[0,100],\"sendPre\":[0,1]},{\"name\":\"Hall\",\"level\":80,\"inserts\":[{\"type\":\"VERBLAB\",\"mix\":100}]}]", HALL), 2);
        check(rms(sendG.L) > 1e-3, "a bus's own pre-fader send feeds the HALL with its fader down");
    }
    // ---------------------------------------------------------------- pad strips
    {
        const Out plain = render(song({ drumTrack() }), 2);
        const Out unity = render(song({ drumTrack("", { "{\"level\":100,\"inserts\":[{\"type\":\"LIMITLAB\",\"p\":[50,50,50,50,0,50,50,50,50,43],\"mix\":0}]}" }) }), 2);
        check(diffDb(plain.L, unity.L) < -80, "a pad split out at unity (its insert at MIX 0): the same within " + std::to_string(diffDb(plain.L, unity.L)) + " dB");
        const Out noKick = render(song({ drumTrack("", { "{\"level\":0}" }) }), 2);
        const Out padMute = render(song({ drumTrack(",\"padMute\":1") }), 2);
        std::printf("     plain %.2f, kick strip at 0 %.2f, kick muted %.2f dB\n", db(rms(plain.L)), db(rms(noKick.L)), db(rms(padMute.L)));
        check(std::fabs(db(rms(padMute.L)) - db(rms(noKick.L))) < 0.2, "the kick pad's fader down: as loud as the kick muted (the noise's dice differ)");
        check(noKick.st.mix.padPeak[0][0] == 0 && unity.st.mix.padPeak[0][0] > 0, "a split pad's meter");
        const Out panned = render(song({ drumTrack("", { "{\"pan\":-100}" }) }, ",\"mix\":{\"monoBass\":0}"), 2);
        double kl = 0, kr = 0;
        for (size_t i = size_t(1.0 * SR); i < size_t(1.03 * SR); ++i) { kl += double(panned.L[i]) * panned.L[i]; kr += double(panned.R[i]) * panned.R[i]; }
        std::printf("     the kick panned left, its hit on the third beat: L %.1f, R %.1f dB\n", 10 * std::log10(kl + 1e-30), 10 * std::log10(kr + 1e-30));
        check(kr < kl * 1e-6, "the kick pad panned hard left: its hit in the left alone");
        const Out sent = render(song({ drumTrack("", { "", "{\"sends\":[100,0,0]}" }) }, "", HALL), 3);
        const Out dry = render(song({ drumTrack() }, "", HALL), 3);
        std::printf("     the snare sent: %.2f, dry %.2f dB\n", db(rms(sent.L)), db(rms(dry.L)));
        std::vector<float> wet(sent.L.size());
        for (size_t i = 0; i < wet.size(); ++i) wet[i] = sent.L[i] - dry.L[i];
        check(db(rms(wet)) > db(rms(dry.L)) - 20, "the snare pad's own send into the HALL (its wet " + std::to_string(db(rms(wet))) + " dB)");
        const Out eqd = render(song({ drumTrack("", { "{\"eq\":{\"on\":1,\"cut\":127,\"low\":0}}" }) }), 2);
        check(db(rms(eqd.L)) < db(rms(plain.L)) - 1, "the kick pad's own EQ (LOW CUT at 500 Hz)");
        // a lane on PAD 1 LEVEL splits the pad and moves it
        const std::string lane = ",\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[" + beatNotes() + "],\"lanes\":[{\"dst\":\"PAD 1 LEVEL\",\"vals\":[0],\"play\":\"LOOP\"}]}]";
        std::string tr = drumTrack();
        tr = tr.substr(0, tr.find(",\"patterns\"")) + lane + "}";
        const Out laned = render(song({ tr }), 2);
        check(std::fabs(db(rms(padMute.L, size_t(SR))) - db(rms(laned.L, size_t(SR)))) < 0.3, "a lane on PAD 1 LEVEL at 0: the kick gone (" + std::to_string(db(rms(laned.L))) + " dB)");
        // the pad strips and the track's mute: the pad's send is cut with its track
        const Out mutedSend = render(song({ drumTrack(",\"mute\":1", { "", "{\"sends\":[100,0,0]}" }) }, "", HALL), 2);
        check(rms(mutedSend.L) < 1e-6, "a muted drum track: its pads' sends go silent too");
        // a pad strip in the LADDER converter: its own (the song in LADDER, the pad at unity): within the chips' noise
        std::string pd = song({ drumTrack("", { "{\"level\":100,\"inserts\":[{\"type\":\"LIMITLAB\",\"mix\":0}]}" }) });
        std::string pp = song({ drumTrack() });
        const std::string clean = ",\"machine\":{\"dac\":\"CLEAN\"}";
        pd.replace(pd.find(clean), clean.size(), "");
        pp.replace(pp.find(clean), clean.size(), "");
        const double dp = diffDb(render(pp, 2).L, render(pd, 2).L);
        std::printf("     a pad on its own converter (LADDER) against the kit's: %.1f dB\n", dp);
        check(dp < -40, "LADDER: a split pad through its own converter sounds as through the kit's");
    }
    // ---------------------------------------------------------------- the master EQ, the phase meter, MONO
    {
        const Out flat = render(song({ sineTrack("A", 45) }), 1);
        const Out cut = render(song({ sineTrack("A", 45) }, ",\"mix\":{\"eq\":{\"on\":1,\"low\":0,\"lowF\":127}}"), 1);
        check(db(rms(cut.L)) < db(rms(flat.L)) - 6 && cut.st.mix.masterEq && !flat.st.mix.masterEq, "the master EQ's LOW at -15 dB takes the 110 Hz sine down");
        check(flat.st.mix.corr > 0.99f && flat.st.mix.sideDb < -60, "the phase meter: a centred sine, +1 and no side");
        const Out wide = render(song({ sineTrack("A", 45, ",\"pan\":-100"), sineTrack("B", 46, ",\"pan\":100") }, ",\"mix\":{\"monoBass\":0}"), 2);
        check(std::fabs(wide.st.mix.corr) < 0.2f, "two different notes hard left and right: correlation near 0 (" + std::to_string(wide.st.mix.corr) + ")");
        const Out anti = render(song({ sineTrack("A", 69, ",\"pan\":-100"), sineTrack("B", 69, ",\"pan\":100,\"phase\":1") }, ",\"mix\":{\"monoBass\":0}"), 1);
        check(anti.st.mix.corr < -0.95f, "left against an inverted right: -1 (" + std::to_string(anti.st.mix.corr) + ")");
        const Out mono = render(song({ sineTrack("A", 45, ",\"pan\":-100"), sineTrack("B", 46, ",\"pan\":100") }), 1, true);
        check(mono.L == mono.R && rms(mono.L) > 1e-3, "MONO: the two sides the same");
    }
    // ---------------------------------------------------------------- the host parameters and the destinations
    {
        char a[32], b[32];
        check(paramIndex("b1_level") == P_BUS && paramIndex("b2_vca") == P_BUS + BP_COUNT + BP_VCA && paramIndex("masterEqHigh") == P_MEQ + EP_HIGH, "the buses' and the master EQ's host parameters, appended");
        check(std::string(paramInfo(numLegacyParams - 1, a, b).name) == "MASTER EQ HIGH" && paramIndex("t1_mute") == P_MUTE, "the mutes after them");
        Song s = songFromJson(Json::parse(song({ sineTrack("A", 57) }, ",\"buses\":[{\"name\":\"VOX\"}]")));
        paramToSong(s, P_BUS + BP_LEVEL, 42);
        paramToSong(s, P_MEQ + EP_LOW, 30);
        check(s.buses[0].level == 42 && paramFromSong(s, P_BUS + BP_LEVEL) == 42 && s.mix.eq.low == 30, "a bus's LEVEL and the master EQ from the host");
        Json j = Json::parse(song({ sineTrack("A", 57) }, ",\"buses\":[{\"name\":\"VOX\"}]"));
        paramToJson(j, P_BUS + BP_PAN, 33);
        paramToJson(j, P_BUS + BP_COUNT + BP_LEVEL, 50); // (no second bus: nothing)
        paramToJson(j, P_MEQ + EP_MID, 70);
        check(paramFromJson(j, P_BUS + BP_PAN) == 33 && !j["buses"][size_t(1)].isObject() && paramFromJson(j, P_MEQ + EP_MID) == 70, "and into the song's JSON");
        // (the desk's, then each later block appended after it in turn: FILTER SHAPE, section 50; PLACE's three, 67; a USER
        // insert's P5..P16, 73; VIDEO's four channels; a cube operator's ORIGIN X..Z, docs/CUBE.md; Neural 9's matrix, OP A FROM B on;
        // a rack's twelve; a kit's pads 9 to 16, each pad's DRUM operators; and the second filter's five)
        check(destIndex("INSERT 3 KEY HP") > destIndex("PORTAMENTO") && destIndex("FILTER SHAPE") == destIndex("PAD 8 SEND C") + 1
              && destIndex("TRACK AZIMUTH") == destIndex("FILTER SHAPE") + 1 && destIndex("INSERT 1 P5") == destIndex("TRACK DISTANCE") + 1
              && destIndex("VID 1 FADER") == destIndex("INSERT 3 P16") + 1 && destIndex("OP A ORIGIN X") == destIndex("VID 4 SPEED") + 1
              && destIndex("OP A FROM B") == destIndex("OP D ORIGIN Z") + 1
              && destIndex("RACK 1") == destIndex("OP D FROM C") + 1 && destIndex("PAD 9 MUTE") == destIndex("RACK 12") + 1
              && destIndex("PAD 9 LEVEL") == destIndex("PAD 16 MUTE") + 1 && destIndex("PAD 1 TUNE") == destIndex("PAD 16 SEND C") + 1
              && destIndex("FILTER 2 CUTOFF") == destIndex("PAD 16 DECAY") + 1 && destIndex("INSERT 1 P17") == destIndex("FILTER 2 PUSH") + 1, "the new destinations appended (the indexes before hold)");
    }
    // ---------------------------------------------------------------- SMART MIX reads the desk by rule (it never renders)
    {
        auto est = [&](const std::string& j) { return smart::analyze(songFromJson(Json::parse(j))); };
        // through a bus at level 40: 6 dB under one at 80; a bus muted: nothing
        const std::string g40 = song({ drumTrack(), sineTrack("PAD", 69, ",\"out\":1") }, ",\"buses\":[{\"name\":\"G\",\"level\":40}]");
        const std::string gm = song({ drumTrack(), sineTrack("PAD", 69, ",\"out\":1") }, ",\"buses\":[{\"name\":\"G\",\"level\":80,\"mute\":1}]");
        const std::string g80 = song({ drumTrack(), sineTrack("PAD", 69, ",\"out\":1") }, ",\"buses\":[{\"name\":\"G\",\"level\":80}]");
        const double dg = est(g40).tracks[1].ruleDb - est(g80).tracks[1].ruleDb;
        check(std::fabs(dg - 20 * std::log10(0.5)) < 0.01 && est(gm).tracks[1].ruleDb < -90, "SMART MIX: a bus's level and mute (" + std::to_string(dg) + " dB)");
        const std::string own = song({ drumTrack(), sineTrack("BASS", 33) });
        check(est(own).tracks[1].ruleDb == est(song({ drumTrack(), sineTrack("BASS", 33) })).tracks[1].ruleDb, "SMART MIX: a song without the desk as before");
    }
    std::printf(failures ? "\n%d FAILED\n" : "\nall ok\n", failures);
    return failures ? 1 : 0;
}
