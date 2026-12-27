// Takes and warped clips (docs/machine/recording.md 44.12, 44.9), through the engine: what is played
// against what was put in. With an argument it prints the measurements of every mode.   build/s88clips [measure]
#include "../src/stellate88/Audio.h"
#include "../src/stellate88/Studio.h"
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <functional>
using namespace s88;

namespace {
int failures = 0;
void check(bool ok, const std::string& what) { std::printf("%s %s\n", ok ? "ok  " : "FAIL", what.c_str()); std::fflush(stdout); if (!ok) ++failures; }
std::string f2(double v, int d = 2) { char b[40]; std::snprintf(b, sizeof b, "%.*f", d, v); return b; }
constexpr int BLOCK = 128;
using Snd = std::function<double(double)>; // seconds -> a sample

struct Rig {
    Studio studio;
    double sr;
    std::vector<float> L = std::vector<float>(BLOCK), R = std::vector<float>(BLOCK), inL = L, inR = R;
    std::vector<std::vector<float>> outs = std::vector<std::vector<float>>(2 * numTracks, std::vector<float>(BLOCK));
    std::function<float(long)> input;
    long clock = 0;
    explicit Rig(double rate) : sr(rate) { studio.prepare(rate, BLOCK); }
    std::vector<float> run(long n, int t = 0) { // n samples of a track's own output, left
        std::vector<float> out; out.reserve(size_t(n + BLOCK));
        float* to[2 * numTracks];
        for (int c = 0; c < 2 * numTracks; ++c) to[c] = outs[size_t(c)].data();
        for (long i = 0; i < n; i += BLOCK) {
            if (input) { for (int k = 0; k < BLOCK; ++k) { inL[size_t(k)] = input(clock + k); inR[size_t(k)] = -input(clock + k); } studio.engine().setInput(inL.data(), inR.data()); }
            else studio.engine().setInput(nullptr, nullptr);
            studio.engine().process(L.data(), R.data(), to, BLOCK);
            clock += BLOCK;
            studio.idle();
            out.insert(out.end(), outs[size_t(t * 2)].begin(), outs[size_t(t * 2)].end());
        }
        return out;
    }
    void engineLate(int n) { bool ok, had; studio.call("loopIo", Json::parse("[{\"io\":" + std::to_string(n) + "}]", &ok), had); }
    int put(const Snd& w, double secs, int rate) {
        std::vector<float> x(size_t(secs * rate) * 2);
        for (size_t i = 0; i < x.size() / 2; ++i) { x[i * 2] = float(w(double(i) / rate)); x[i * 2 + 1] = -x[i * 2]; }
        bool ok; return studio.takePut(0, Json::parse("{\"name\":\"T\",\"rate\":" + std::to_string(rate) + "}", &ok), x.data(), x.size() / 2);
    }
};
std::string song(const std::string& clips, double bpm, int bars = 16, const std::string& more = "") {
    return "{\"v\":4,\"name\":\"A\",\"bpm\":" + f2(bpm, 6) + ",\"swing\":50,\"key\":0,\"scale\":\"MINOR\",\"master\":80,\"seed\":7," + more +
           "\"tracks\":[{\"name\":\"VOX\",\"mode\":4,\"level\":100,\"pan\":0,\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[]}],\"clips\":[" + clips + "]},{\"name\":\"S\",\"mode\":0,\"patch\":{\"cut\":60},\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[]}]}],"
           "\"scenes\":[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[0,0]}],\"sections\":[{\"scene\":\"s1\",\"bars\":" + std::to_string(bars) + "}],\"fx\":[{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}]}";
}
std::string clip(int media, double at, const std::string& more = "") { return "{\"media\":" + std::to_string(media) + ",\"at\":" + f2(at, 9) + more + "}"; }
double gainOf(double sr) { // the strip's gain at level 100, by a steady take
    Rig r(sr); const int id = r.put([](double) { return 0.5; }, 1, int(sr)); r.studio.setSong(song(clip(id, 0, ",\"lock\":0"), 120)); r.studio.setTransport(1, 0, 0, 100); r.run(BLOCK * 2); r.studio.command({ Command::Play }); const auto o = r.run(long(sr / 2)); return o[size_t(sr / 4)] / 0.5; }
std::vector<float> play(Rig& r, const std::string& s, double secs, double gain) { r.studio.command({ Command::Stop }); r.studio.command({ Command::AllOff }); r.run(BLOCK * 4); r.studio.setSong(s); r.studio.setTransport(1, 0, 0, 100); r.run(BLOCK * 2); r.studio.command({ Command::Play }); auto o = r.run(long(secs * r.sr)); for (float& v : o) v = float(v / gain); return o; }
// how much of x[a, b) is not the sine at hz (dB), and the frequency it is at (cents from hz), by least squares
double notSine(const std::vector<float>& x, long a, long b, double hz, double sr) {
    double cc = 0, ss = 0, cs = 0, xc = 0, xs = 0, xx = 0;
    for (long i = a; i < b; ++i) { const double p = 2 * M_PI * hz * double(i) / sr, c = std::cos(p), s = std::sin(p), v = x[size_t(i)]; cc += c * c; ss += s * s; cs += c * s; xc += v * c; xs += v * s; xx += v * v; }
    const double d = cc * ss - cs * cs, A = (xc * ss - xs * cs) / d, B = (xs * cc - xc * cs) / d;
    return 10 * std::log10(std::max(1e-20, (xx - A * xc - B * xs) / (xx + 1e-30)));
}
double centsOff(const std::vector<float>& x, long a, long b, double hz, double sr) { // the peak of the windowed spectrum near hz
    auto mag = [&](double f) { double re = 0, im = 0; for (long i = a; i < b; ++i) { const double w = 0.5 - 0.5 * std::cos(2 * M_PI * double(i - a) / double(b - a)), p = 2 * M_PI * f * double(i) / sr; re += w * x[size_t(i)] * std::cos(p); im += w * x[size_t(i)] * std::sin(p); } return re * re + im * im; };
    double best = 0, bm = -1; for (double c = -60; c <= 60; c += 4) { const double m = mag(hz * std::pow(2, c / 1200)); if (m > bm) { bm = m; best = c; } }
    for (double st = 2; st > 0.02; st /= 2) for (double c : { best - st, best + st }) { const double m = mag(hz * std::pow(2, c / 1200)); if (m > bm) { bm = m; best = c; } }
    return best;
}
double peakErr(const std::vector<float>& a, const std::function<double(long)>& want, long from, long to) { double w = 0; for (long i = from; i < to; ++i) { const double d = std::fabs(a[size_t(i)] - want(i)); if (!(d <= w)) w = d; if (d != d) return 1e9; } return w; }
double rms(const std::vector<float>& x, long a, long b) { double e = 0; for (long i = a; i < b; ++i) e += x[size_t(i)] * x[size_t(i)]; return std::sqrt(e / double(b - a)); }
double db(double x) { return 20 * std::log10(std::max(1e-12, x)); }
double GAIN48, GAIN441; // (main asks for them: before it, the engine's own tables may not be there yet)
// a drum-like hit: noise and a falling tone, gone in 60 ms
double hit(double t) { if (t < 0 || t > 0.25) return 0; const uint32_t n = uint32_t(t * 48000) * 2654435761u; return std::exp(-t / 0.02) * (0.5 * std::sin(2 * M_PI * (90 * t + 3 * (1 - std::exp(-t / 0.01)))) + 0.3 * (double(n >> 8) / 8388608 - 1)); }
} // namespace

int main(int argc, char**) {
    const bool measure = argc > 1;
    GAIN48 = gainOf(48000); GAIN441 = gainOf(44100);
    check(GAIN48 > 0.05 && GAIN441 > 0.05 && std::isfinite(GAIN48), "the rig makes sound (the strip's gain " + f2(GAIN48, 3) + ")");
    if (failures) return 1; // (every comparison below is against it)
    // ---------------------------------------------------------------- a take in floating point plays as it is
    {
        Rig r(48000);
        const Snd w = [](double t) { return 0.4 * std::sin(2 * M_PI * 311 * t) + 0.2 * std::sin(2 * M_PI * 5003 * t); };
        const int id = r.put(w, 3, 48000);
        const auto o = play(r, song(clip(id, 8, ",\"lock\":0"), 120), 3, GAIN48);
        check(peakErr(o, [&](long i) { return i < 48000 ? 0.0 : w(double(i - 48000) / 48000); }, 0, 48000 * 2) < 1e-6, "a float take at the engine's rate: sample for sample, from its own sixteenth");
        Rig q(48000);
        const int id2 = q.put(w, 3, 44100);
        const auto p = play(q, song(clip(id2, 0, ",\"lock\":0"), 120), 2, GAIN48);
        const double e = peakErr(p, [&](long i) { return w(double(i) / 48000); }, 100, 90000);
        check(db(e / 0.6) < -75, "a 44.1 kHz float take in a 48 kHz engine: within " + f2(db(e / 0.6), 1) + " dB of the sound it was taken from");
        // cut in two, it plays across the cut as it did
        const auto cut = play(q, song(clip(id2, 0, ",\"lock\":0,\"len\":22051") + "," + clip(id2, 22051.0 / 44100 * 8, ",\"lock\":0,\"from\":22051"), 120), 2, GAIN48);
        double d = rms(p, 0, 90000) > 0.1 ? 0 : 1e9; for (size_t i = 0; i < 90000; ++i) d = std::max(d, double(std::fabs(cut[i] - p[i])));
        check(d < 1e-4, "... and cut in two between samples, the same across the cut (" + f2(db(d), 0) + " dB)");
    }
    { // turning another track's knob must not silence a clip
        Rig r(48000);
        const int id = r.put([](double t) { return 0.4 * std::sin(2 * M_PI * 311 * t); }, 6, 48000);
        r.studio.setSong(song(clip(id, 0, ",\"lock\":0"), 120)); r.studio.setTransport(1, 0, 0, 100); r.run(BLOCK * 2); r.studio.command({ Command::Play }); r.run(24000);
        bool ok; const bool took = r.studio.setValues(Json::parse("[[[\"tracks\",1,\"patch\",\"cut\"],90]]", &ok));
        const auto o = r.run(24000); double pk = 0; for (size_t i = 12000; i < o.size(); ++i) pk = std::max(pk, double(std::fabs(o[i])));
        check(took && pk > 0.1, "a synth's knob turned while a clip plays: the clip goes on (" + f2(pk) + ")");
    }
    // ---------------------------------------------------------------- recorded: longer than five minutes, in floating point
    {
        Rig r(48000);
        const auto in = [](long i) { return float(0.3 * std::sin(double(i) * 0.031) + 1.1 * std::sin(double(i) * 0.00131)); }; // (past full scale: floating point keeps it)
        r.input = in;
        r.studio.setSong(song("", 240, 512));
        r.run(BLOCK * 2);
        check(r.studio.recordAudio(0, 0, -1, 0), "recording in floating point");
        const long N = 48000L * 400;
        r.run(N);
        r.studio.command({ Command::AudioRecStop }); r.run(BLOCK * 8);
        const Json& cs = r.studio.song()["tracks"][size_t(0)]["clips"];
        const Media* m = cs.size() ? r.studio.media().find(int(cs[size_t(0)]["media"].integer(-1))) : nullptr;
        check(m && m->take && m->take->rate == 48000 && std::labs(m->frames() - N) <= BLOCK * 4, "six minutes and forty seconds in one take (" + std::to_string(m ? m->frames() : 0) + " frames)");
        bool same = m != nullptr; long s = -1;
        for (long k = 0; m && k < 4096 && s < 0; ++k) if (std::fabs(m->take->at(0, 0) - in(k)) < 1e-7 && std::fabs(m->take->at(777, 0) - in(k + 777)) < 1e-7) s = k;
        for (long i = 0; same && i < m->frames(); i += 101) same = m->take->at(i, 0) == in(s + i) && m->take->at(i, 1) == -in(s + i);
        check(same && s >= 0, "... each frame of it the input's own value, past full scale too, with none lost between its parts");
    }
    for (int from : { 2, 0 }) for (int late : { 0, 700 }) { // round a loop, one at the song's first bar too: where each pass begins, and nothing lost at the turn
        Rig r(48000);
        r.studio.setSong(song("", 130, 16)); r.studio.setTransport(1, 0, 0, 100);
        r.engineLate(late); r.run(BLOCK * 2);
        std::vector<long> began; // (the clock when the song is at bar 2 again, as the status says it)
        r.input = [](long i) { return float(i % 1000003) / 1000003.f; };
        r.studio.recordAudio(0, from, -1, 0);
        const long bar = long(48000 * 60.0 / 130 * 4); long done = 0;
        for (int p = 0; p < 4; ++p) { const long till = bar * 2 * (p + 1) - bar / 2 - done; done += (till + BLOCK - 1) / BLOCK * BLOCK; r.run(till); if (p < 3) { Command c { Command::Locate, from }; r.studio.command(c); } }
        r.studio.command({ Command::AudioRecStop }); r.run(BLOCK * 4);
        const Json& c = r.studio.song()["tracks"][size_t(0)]["clips"][size_t(0)]; const Json& p = c["passes"];
        bool ok = p.size() == 3; std::string at; long was = 0;
        for (size_t k = 0; k < p.size(); ++k) { const long f = long(p[k].num()); ok = ok && std::labs(f - was - bar * 2) <= 2; at += " " + std::to_string(f - was); was = f; }
        const Media* m = r.studio.media().find(int(c["media"].integer(-1))); long lost = m && m->take ? 0 : -1;
        for (long i = 1; m && m->take && i < m->frames(); ++i) { const long d = std::lround((double(m->take->at(i, 0)) - m->take->at(i - 1, 0)) * 1000003.0); if (d != 1) lost += std::labs(d - 1); }
        check(lost == 0, "... from bar " + std::to_string(from + 1) + ": every frame that came in is in the take (" + std::to_string(lost) + " lost)");
        check(ok, "round a loop of two bars (" + std::to_string(bar * 2) + " frames), " + std::to_string(late) + " samples late: three passes more, each where it began:" + at);
    }
    { // in pieces, and out
        Rig r(48000); bool ok; std::vector<float> x(200000 * 2); for (size_t i = 0; i < x.size(); ++i) x[i] = float(std::sin(double(i) * 0.01));
        const int id = r.studio.takePut(0, Json::parse("{\"rate\":96000,\"name\":\"P\",\"open\":1}", &ok), x.data(), 70000);
        check(id > 0 && r.studio.media().find(id) == nullptr && r.studio.takePut(id, Json::parse("{\"more\":1,\"open\":1}", &ok), x.data() + 140000, 65536) == id && r.studio.takePut(id, Json::parse("{\"more\":1}", &ok), x.data() + 140000 + 131072, 200000 - 70000 - 65536) == id, "a take put in, in three pieces");
        const Media* m = r.studio.media().find(id); bool same = m && m->frames() == 200000 && m->take->rate == 96000; for (long i = 0; same && i < 200000; ++i) same = m->take->at(i, 1) == x[size_t(i * 2 + 1)];
        check(same, "... is the same frames");
        check(r.studio.takePut(99, Json::parse("{\"more\":1}", &ok), x.data(), 10) == -1 && r.studio.takePut(0, Json::parse("{\"rate\":0}", &ok), x.data(), 10) == -1, "a piece of no take, and a take of no rate, are refused");
    }
    // ---------------------------------------------------------------- reversed, muted, the fades
    {
        Rig r(48000); const Snd w = [](double t) { return 0.3 * std::sin(2 * M_PI * (200 + 100 * t) * t); };
        const int id = r.put(w, 1, 48000);
        const auto o = play(r, song(clip(id, 0, ",\"lock\":0,\"rev\":1,\"from\":4800,\"len\":38400"), 120), 1, GAIN48);
        check(peakErr(o, [&](long i) { return i < 38400 ? w(double(4800 + 38400 - 1 - i) / 48000) : 0.0; }, 0, 45000) < 1e-6, "reversed: the trimmed part backwards, sample for sample");
        const auto z = play(r, song(clip(id, 0, ",\"lock\":0,\"mute\":1"), 120), 0.5, GAIN48); check(peakErr(z, [](long) { return 0.0; }, 0, 20000) == 0, "a muted clip is silent");
        Rig q(48000); const int k = q.put([](double) { return 0.5; }, 2, 48000);
        const auto x = play(q, song(clip(k, 0, ",\"lock\":0,\"curve\":2,\"len\":48000,\"fadeOut\":4800") + "," + clip(k, 43200.0 / 48000 * 8, ",\"lock\":0,\"curve\":2,\"from\":43200,\"fadeIn\":4800"), 120), 1.5, GAIN48);
        check(peakErr(x, [](long) { return 0.5; }, 100, 70000) < 2e-3, "two parts of one take crossfaded straight: no dip and no bump");
    }
    // ---------------------------------------------------------------- the modes
    struct Mode { const char* name; double maxTimeMs, maxCents, maxNoise; };
    // (TEXTURE: its grains are read at the right pitch, but scattered 100 ms pieces spread a tone 10 Hz each way, 39 cents of 440: where the peak is within that is chance)
    const Mode modes[] = { { "BEATS", 0.2, 8, 0 }, { "TONES", 25, 3, -25 }, { "TEXTURE", 60, 39, 0 }, { "FULL", 0.2, 1, -45 } };
    for (const Mode& md : modes) {
        const std::string mode = std::string(",\"mode\":\"") + md.name + "\"";
        // hits played unevenly, marked to the sixteenths they were meant for: each heard on its own
        std::vector<double> at; for (int k = 0; k < 24; ++k) at.push_back(k * 0.25 + (k ? 0.03 * std::sin(k * 2.1) : 0));
        const Snd drums = [&](double t) { double v = 0; for (double a : at) v += hit(t - a); return v; };
        std::string marks = ",\"marks\":[", hits = ",\"hits\":[";
        for (size_t k = 0; k < at.size(); ++k) { marks += (k ? ",[" : "[") + f2(at[k] * 48000, 1) + "," + std::to_string(k * 2) + "]"; hits += (k ? "," : "") + f2(std::round(at[k] * 48000), 0); }
        for (double bpm : { 100.0, 120.0, 150.0 }) {
            Rig r(48000); const int id = r.put(drums, 6.2, 48000);
            const auto o = play(r, song(clip(id, 0, mode + marks + "]" + hits + "]"), bpm), 6 * 120 / bpm, GAIN48);
            const double step = 48000 * 15 / bpm * 2; double worst = 0, pre = 0, body = 1e-12, cor = 1; std::vector<float> ref(2400); for (int i = 0; i < 2400; ++i) ref[size_t(i)] = float(hit(i / 48000.0));
            for (int k = 1; k < 23; ++k) {
                const long c = std::lround(k * step); double best = -1, atb = 0;
                for (long d = -3000; d <= 3000; ++d) { double x = 0, e = 1e-9, f = 1e-9; for (int i = 0; i < 960; i += 2) { const double u = o[size_t(std::max(0L, c + d + i))]; x += u * ref[size_t(i)]; e += u * u; f += ref[size_t(i)] * ref[size_t(i)]; } x /= std::sqrt(e * f); if (x * std::sqrt(std::min(1.0, e / f)) > best) { best = x * std::sqrt(std::min(1.0, e / f)); atb = double(d); } }
                worst = std::max(worst, std::fabs(atb)); cor = std::min(cor, best);
                const long a = c + long(atb); for (long i = a - 960; i < a - 40; ++i) pre += o[size_t(i)] * o[size_t(i)]; for (long i = a; i < a + 960; ++i) body += o[size_t(i)] * o[size_t(i)];
            }
            if (measure) std::printf("     %-8s hits at %3.0f bpm (120): off by %.2f ms at most, attack like the original %.2f at least, the 20 ms before %.0f dB\n", md.name, bpm, worst / 48, cor, 10 * std::log10(pre / body));
            if (bpm != 120) check(worst / 48 <= md.maxTimeMs && cor > 0.3, std::string(md.name) + ": marked hits at " + f2(bpm, 0) + " are on the beat, " + f2(worst / 48) + " ms off at most");
        }
        // a held tone at other speeds and pitches
        for (const auto& [bpm, semi] : std::vector<std::pair<double, double>> { { 120, 0 }, { 96, 0 }, { 60, 0 }, { 160, 0 }, { 120, 5 }, { 90, -7 }, { 120, 12 } }) {
            Rig r(48000); const int id = r.put([](double t) { return 0.4 * std::sin(2 * M_PI * 440 * t); }, 8, 48000);
            const auto o = play(r, song(clip(id, 0, mode + ",\"bpm\":120,\"pitch\":" + f2(semi, 1)), bpm), 3, GAIN48);
            const double hz = 440 * std::pow(2, semi / 12), c = centsOff(o, 24000, 96000, hz, 48000), res = notSine(o, 24000, 96000, hz * std::pow(2, c / 1200), 48000);
            double lo = 1e9, hi = 0; for (long a = 24000; a + 2400 < 120000; a += 2400) { double e = 0; for (long i = a; i < a + 2400; ++i) e += o[size_t(i)] * o[size_t(i)]; e = std::sqrt(e / 2400) / 0.2828; lo = std::min(lo, e); hi = std::max(hi, e); }
            if (measure) std::printf("     %-8s 440 Hz at %3.0f bpm (120) %+3.0f: %+.2f cents, what is not the tone %.0f dB, its level %+.1f to %+.1f dB\n", md.name, bpm, semi, c, res, db(lo), db(hi));
            check(lo > 0.2 && hi < 2.5 && std::fabs(c) <= md.maxCents && res <= std::max(md.maxNoise, md.maxNoise == 0 ? 1.0 : md.maxNoise), std::string(md.name) + ": a tone at " + f2(bpm, 0) + " and " + f2(semi, 0) + " semitones is " + f2(c) + " cents off, " + f2(res, 0) + " dB clean");
        }
        // a chord over a beat, natural speed: untouched; and what it costs
        Rig r(48000); const Snd mix = [&](double t) { double v = 0.5 * drums(t); for (double f : { 110.0, 220.3, 277.1, 329.8, 554.0, 1200.0, 3111.0 }) v += 0.06 * std::sin(2 * M_PI * f * t + f); return v; };
        const int id = r.put(mix, 6.2, 48000);
        const auto o = play(r, song(clip(id, 0, mode + ",\"bpm\":120" + hits + "]"), 120), 3, GAIN48);
        check(peakErr(o, [&](long i) { return mix(double(i) / 48000); }, 0, 140000) < 1e-6, std::string(md.name) + ": at its own tempo the take is untouched");
        double cost[2]; float worstBlock = 0;
        for (int k = 0; k < 2; ++k) {
            r.studio.setSong(song(k ? clip(id, 0, mode + ",\"bpm\":120,\"loops\":8" + hits + "]") : "", 97)); r.studio.setTransport(1, 0, 0, 100); r.run(BLOCK * 2); r.studio.command({ Command::Play });
            const auto t0 = std::chrono::steady_clock::now(); if (measure) for (int b = 0; b < 1500; ++b) { const auto a = std::chrono::steady_clock::now(); r.run(BLOCK); if (k) worstBlock = std::max(worstBlock, std::chrono::duration<float, std::milli>(std::chrono::steady_clock::now() - a).count()); } cost[k] = std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count(); }
        if (measure) std::printf("     %-8s costs %.2f%% of a core, native; its worst block of 128 %.2f ms (2.67 to spend)\n", md.name, (cost[1] - cost[0]) / (1500.0 * BLOCK / 48000) * 100, double(worstBlock));
    }
    { // FULL at its own speed but fitted (a tempo map's bends): what it adds. Marks that change nothing and a hair of stretch
        Rig r(48000); const Snd mix = [&](double t) { double v = 0; for (double f : { 110.0, 220.3, 277.1, 329.8, 554.0, 1200.0, 3111.0 }) v += 0.08 * std::sin(2 * M_PI * f * t + f); return v; };
        const int id = r.put(mix, 6, 48000);
        const auto o = play(r, song(clip(id, 0, ",\"mode\":\"FULL\",\"marks\":[[0,0],[48000,8],[288000,48.0001]]"), 120), 3, GAIN48);
        const double e = peakErr(o, [&](long i) { return mix(double(i) / 48000); }, 1000, 47000);
        check(db(e / 0.56) < -60, "FULL gives back what it is not asked to change (" + f2(db(e / 0.56), 0) + " dB)");
    }
    { // loops, markers with a tempo curve, a jump, a rate that is not the engine's: finite, and there
        Rig r(44100); bool ok = true; double pk = 0;
        const int id = r.put([](double t) { return 0.4 * std::sin(2 * M_PI * 300 * t) + hit(std::fmod(t, 0.5)); }, 4, 48000);
        for (const char* m : { "BEATS", "TONES", "TEXTURE", "FULL", "REPITCH" }) for (int rev = 0; rev < 2; ++rev) {
            const auto o = play(r, song(clip(id, 3.3, std::string(",\"loops\":3,\"pitch\":3,\"rev\":") + std::to_string(rev) + ",\"mode\":\"" + m + "\",\"hits\":[24000,48000,72000,96000],\"marks\":[[1000,0],[60000,9],[130000,30]]"), 120, 16, "\"tempo\":[{\"bar\":0,\"bpm\":80,\"to\":\"LINE\"},{\"bar\":4,\"bpm\":170}],"), 5, GAIN441);
            double e = 0; for (float v : o) { ok = ok && std::isfinite(v); pk = std::max(pk, double(std::fabs(v))); } for (size_t i = 88200; i < o.size(); ++i) e += o[i] * o[i]; ok = ok && e > 100;
            Command c { Command::Locate, 2 }; r.studio.command(c); for (float v : r.run(20000)) ok = ok && std::isfinite(v);
        }
        check(ok && pk < 3, "every mode, forwards and back, looped, on a tempo curve, after a jump: sound, and no more than there should be (peak " + f2(pk) + ")");
    }
    std::printf(failures ? "%d failed\n" : "all passed\n", failures);
    return failures ? 1 : 0;
}
