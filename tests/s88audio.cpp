// The AUDIO track, its editor and its recorder (docs/machine/recording.md section 44). A clip plays sample-exact on
// the grid (its first frame on the sample the song reaches its sixteenth, frame for frame after it), tempo-locked keeps
// its bars at another tempo (stretched, its pitch kept) and free plays its own length; a destructive effect renders as it
// sounds live (the track's insert on the clip against the clip with the insert rendered in); every edit makes a new take
// and the old one keeps its sound (undo returns it); the recorder punches in and out on the bars, counted in; WAV and
// AIFF import at their own rate; a take read at another rate; the takes' room is not the samples' memory.
#include "../src/stellate88/Studio.h"
#include "../src/stellate88/SmartMix.h"
#include "../src/stellate88/SmartEq.h"
#include "../src/stellate88/Mix.h"
#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
#include <vector>

using namespace s88;

namespace {
int failures = 0;
void check(bool ok, const std::string& what) {
    std::printf("%s %s\n", ok ? "ok  " : "FAIL", what.c_str());
    if (!ok) ++failures;
}
constexpr int BLOCK = 64;

struct Rig {
    Studio studio;
    double sr;
    std::vector<float> L = std::vector<float>(BLOCK), R = std::vector<float>(BLOCK);
    std::vector<std::vector<float>> outs = std::vector<std::vector<float>>(2 * numTracks, std::vector<float>(BLOCK));
    std::vector<float> inL = std::vector<float>(BLOCK), inR = std::vector<float>(BLOCK);
    long clock = 0;
    float (*input)(long) = nullptr; // the input's sample at the engine's clock (nullptr: none)
    explicit Rig(double rate) : sr(rate) { studio.prepare(rate, BLOCK); }
    Engine& e() { return studio.engine(); }
    // n samples of track t's own output (its strip), left
    std::vector<float> run(long n, int t = 0, std::vector<float>* right = nullptr) {
        std::vector<float> out;
        float* to[2 * numTracks];
        for (int c = 0; c < 2 * numTracks; ++c) to[c] = outs[size_t(c)].data();
        for (long i = 0; i < n; i += BLOCK) {
            if (input) { for (int k = 0; k < BLOCK; ++k) { inL[size_t(k)] = input(clock + k); inR[size_t(k)] = -input(clock + k); } e().setInput(inL.data(), inR.data()); }
            else e().setInput(nullptr, nullptr);
            e().process(L.data(), R.data(), to, BLOCK);
            clock += BLOCK;
            studio.idle();
            out.insert(out.end(), outs[size_t(t * 2)].begin(), outs[size_t(t * 2)].end());
            if (right) right->insert(right->end(), outs[size_t(t * 2 + 1)].begin(), outs[size_t(t * 2 + 1)].end());
        }
        return out;
    }
    void stopAndClear() { studio.command({ Command::Stop }); studio.command({ Command::AllOff }); run(BLOCK * 4); }
};

// a song: AUDIO track 0 with these clips (JSON), at bpm; its inserts (JSON array text)
std::string song(const std::string& clips, double bpm = 120, const std::string& inserts = "[]", int bars = 8) {
    char b[64];
    std::snprintf(b, sizeof b, "%g", bpm);
    return std::string("{\"v\":3,\"name\":\"A\",\"bpm\":") + b + ",\"swing\":50,\"key\":0,\"scale\":\"MINOR\",\"master\":80,\"seed\":7,"
           "\"tracks\":[{\"name\":\"VOX\",\"mode\":4,\"level\":100,\"pan\":0,\"inserts\":" + inserts + ",\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[]}],"
           "\"clips\":" + clips + "}],"
           "\"scenes\":[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[0]}],\"sections\":[{\"scene\":\"s1\",\"bars\":" + std::to_string(bars) + "}],\"fx\":[{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}]}";
}
std::string clip(int media, double at, const std::string& more = "") {
    char b[128];
    std::snprintf(b, sizeof b, "{\"media\":%d,\"at\":%g", media, at);
    return std::string(b) + more + "}";
}

// a take of n frames: a spike, then a 220 Hz tone with a slow wobble (left), its negative a little quieter (right)
constexpr int audioRate = 44100; // (what these takes are made at)
TakePtr takeOf(const std::vector<float>& x, double rate = audioRate) { return makeTake(x.data(), x.size() / 2, 2, rate); }
TakePtr tone(long n, double hz = 220, bool spike = true) {
    std::vector<float> v(size_t(n) * 2);
    for (long i = 0; i < n; ++i) {
        const double x = i == 0 && spike ? 0.9 : 0.5 * std::sin(2 * M_PI * hz * double(i) / audioRate) * (0.8 + 0.2 * std::sin(double(i) * 0.0007));
        v[size_t(i * 2)] = float(x);
        v[size_t(i * 2 + 1)] = float(-x * 0.7);
    }
    return takeOf(v);
}
long firstAbove(const std::vector<float>& x, float th, long from = 0) {
    for (long i = from; i < long(x.size()); ++i) if (std::fabs(x[size_t(i)]) > th) return i;
    return -1;
}
// zero crossings (rising) a second of x from a to b, at rate
double hzOf(const std::vector<float>& x, long a, long b, double rate) {
    int n = 0;
    long first = -1, last = -1;
    for (long i = std::max(1L, a); i < b && i < long(x.size()); ++i)
        if (x[size_t(i - 1)] < 0 && x[size_t(i)] >= 0) { if (first < 0) first = i; last = i; ++n; }
    return n > 1 ? double(n - 1) / (double(last - first) / rate) : 0;
}
std::string b64(const std::vector<uint8_t>& d) { // (for the commands)
    static const char* A = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    std::string o;
    for (size_t i = 0; i < d.size(); i += 3) {
        const uint32_t v = uint32_t(d[i]) << 16 | (i + 1 < d.size() ? uint32_t(d[i + 1]) << 8 : 0) | (i + 2 < d.size() ? d[i + 2] : 0);
        o += A[v >> 18 & 63]; o += A[v >> 12 & 63]; o += i + 1 < d.size() ? A[v >> 6 & 63] : '='; o += i + 2 < d.size() ? A[v & 63] : '=';
    }
    return o;
}
void put16le(std::vector<uint8_t>& o, int v) { o.push_back(uint8_t(v & 255)); o.push_back(uint8_t((v >> 8) & 255)); }
void put32le(std::vector<uint8_t>& o, uint32_t v) { for (int k = 0; k < 4; ++k) o.push_back(uint8_t(v >> (8 * k))); }
void put16be(std::vector<uint8_t>& o, int v) { o.push_back(uint8_t((v >> 8) & 255)); o.push_back(uint8_t(v & 255)); }
void put32be(std::vector<uint8_t>& o, uint32_t v) { for (int k = 3; k >= 0; --k) o.push_back(uint8_t(v >> (8 * k))); }
} // namespace

int main() {
    {
        bool ok = false;
        auto song = Json::parse(R"({"tracks":[{"freeze":{"media":10}},{"bounce":{"media":20,
            "clips":[{"media":21}],"comps":[{"lanes":[{"media":22}]}]}}]})", &ok);
        check(ok && mediaOfSong(song) == std::set<int>{10,20,21,22}, "freeze, bounce and undo takes survive save and collection");
    }
    // ---------------------------------------------------------------- a clip on the grid, sample-exact
    {
        Rig rig(audioRate);
        const long N = audioRate; // a second
        const int id = rig.studio.addTake(tone(N), "TONE", 120);
        check(id > 0, "a take is kept, by id");
        rig.studio.setSong(song("[" + clip(id, 16) + "]"));
        rig.studio.setTransport(1, 0, 0, 100);
        rig.studio.command({ Command::Play });
        const std::vector<float> out = rig.run(audioRate * 4);
        const long at = firstAbove(out, 1e-6f);
        check(at == 88200, "the clip's first frame on bar 2's first sample at 120 BPM and 44.1 kHz (" + std::to_string(at) + ")");
        // frame for frame: the output over the take is one gain (the strip's), no interpolation, no drift
        const Media* m = rig.studio.media().find(id);
        double g = out[size_t(at)] / (double(m->take->at(0, 0))), worst = 0;
        for (long k = 0; k < N; k += 7) { const double want = double(m->take->at(k, 0)) * g; worst = std::max(worst, std::fabs(out[size_t(at + k)] - want)); }
        check(worst < 1e-5, "frame for frame after it, a second long (worst " + std::to_string(worst) + ")");
        check(std::fabs(out[size_t(at + N + 10)]) < 1e-7 && std::fabs(out[size_t(at - 1)]) < 1e-9, "silent before it and after its end");
        // at 48 kHz: bar 2 is sample 96000, and the take is read at its own pitch
        Rig r48(48000);
        r48.studio.addTake(tone(N), "TONE", 120);
        r48.studio.setSong(song("[" + clip(1, 16) + "]"));
        r48.studio.setTransport(1, 0, 0, 100);
        r48.studio.command({ Command::Play });
        const std::vector<float> o48 = r48.run(48000 * 4);
        const long a48 = firstAbove(o48, 1e-6f);
        check(a48 == 96000, "at 48 kHz on sample 96000 (" + std::to_string(a48) + ")");
        const double hz = hzOf(o48, a48 + 2000, a48 + 40000, 48000);
        check(std::fabs(hz - 220) < 1, "... at its own pitch (" + std::to_string(hz) + " Hz)");
        // its trims and fades: from and len, loops, a fade in
        rig.stopAndClear();
        rig.studio.setSong(song("[" + clip(id, 16, ",\"from\":100,\"len\":4410,\"loops\":3,\"fadeIn\":441,\"gain\":-6") + "]"));
        rig.studio.command({ Command::Play });
        const std::vector<float> o2 = rig.run(audioRate * 4);
        const long a2 = 88200;
        check(std::fabs(o2[size_t(a2)]) < 1e-9 && std::fabs(o2[size_t(a2 + 441 + 50)]) > 1e-4, "a fade in from nothing");
        double lw = 0;
        for (long k = 500; k < 4410; k += 3) lw = std::max(lw, double(std::fabs(o2[size_t(a2 + 4410 + k)] - o2[size_t(a2 + 8820 + k)])));
        check(lw < 1e-6, "looped: the second pass is the third (" + std::to_string(lw) + ")");
        check(std::fabs(o2[size_t(a2 + 3 * 4410 + 5)]) < 1e-9 && std::fabs(o2[size_t(a2 + 3 * 4410 - 5)]) > 1e-6, "three passes, then nothing");
    }
    // ---------------------------------------------------------------- tempo-locked and free
    {
        Rig rig(audioRate);
        const long N = audioRate * 2; // two seconds: a bar at 120
        rig.studio.addTake(tone(N, 300), "TONE", 120);
        rig.studio.setSong(song("[" + clip(1, 0, ",\"lock\":1,\"bpm\":120") + "]", 90));
        rig.studio.setTransport(1, 0, 0, 100);
        rig.run(BLOCK * 4); // (stopped, the engine takes the song's tempo: playing, a change glides)
        rig.studio.command({ Command::Play });
        const std::vector<float> o = rig.run(audioRate * 6);
        const long bar90 = long(audioRate * 60.0 / 90 * 4); // (a bar at 90)
        long end = -1;
        for (long i = long(o.size()) - 1; i > 0; --i) if (std::fabs(o[size_t(i)]) > 1e-6f) { end = i; break; }
        check(std::labs(end - bar90) < 64, "tempo-locked at 90: its bar is the song's bar (ends at " + std::to_string(end) + ", the bar " + std::to_string(bar90) + ")");
        std::vector<float> mid(o.begin() + 20000, o.begin() + 60000);
        const double hz = pitchOf(mid.data(), mid.size(), audioRate, 300);
        check(std::fabs(hz - 300) < 3, "... stretched, its pitch kept (" + std::to_string(hz) + " Hz)");
        rig.stopAndClear();
        rig.studio.setSong(song("[" + clip(1, 0, ",\"lock\":0") + "]", 90));
        rig.studio.command({ Command::Play });
        const std::vector<float> f = rig.run(audioRate * 6);
        end = -1;
        for (long i = long(f.size()) - 1; i > 0; --i) if (std::fabs(f[size_t(i)]) > 1e-6f) { end = i; break; }
        check(std::labs(end - N) < 4, "free: its own two seconds at any tempo (" + std::to_string(end) + ")");
        check(std::fabs(hzOf(f, 5000, N - 5000, audioRate) - 300) < 1, "... at its own pitch");
    }
    // ---------------------------------------------------------------- a destructive effect renders as it sounds live
    {
        const char* effects[] = { "{\"type\":\"FUZZLAB\",\"p\":[70,50,50,50],\"mix\":100}", "{\"type\":\"FILTERLAB\",\"p\":[30,60,50,50],\"mix\":100}",
                                  "{\"type\":\"FREQLAB\",\"p\":[30,60,40,50],\"mix\":100}", "{\"type\":\"MODLAB\",\"p\":[60,60,50,50],\"mix\":100}" };
        for (const char* fxj : effects) {
            Rig live(audioRate);
            const long N = audioRate;
            bool ok = false;
            const int id = live.studio.addTake(tone(N, 220, false), "TONE", 120);
            live.studio.setSong(song("[" + clip(id, 16) + "]", 120, std::string("[") + fxj + "]"));
            live.studio.setTransport(1, 0, 0, 100);
            live.studio.command({ Command::Play });
            const std::vector<float> a = live.run(audioRate * 4);
            const Json opts = Json::parse(std::string("{\"track\":0,\"at\":16,\"effect\":") + fxj + "}", &ok);
            const int nid = live.studio.editAudio(id, AE_EFFECT, 0, N, opts);
            Rig dry(audioRate);
            for (const auto& kv : live.studio.media().items) dry.studio.mediaForRestore().put(kv.second);
            dry.studio.setSong(song("[" + clip(nid, 16) + "]"));
            dry.studio.setTransport(1, 0, 0, 100);
            dry.studio.command({ Command::Play });
            const std::vector<float> b = dry.run(audioRate * 4);
            double err = 0, pk = 0;
            for (long i = 88200; i < 88200 + N; ++i) { err = std::max(err, double(std::fabs(a[size_t(i)] - b[size_t(i)]))); pk = std::max(pk, double(std::fabs(a[size_t(i)]))); }
            const double db = 20 * std::log10(err / pk + 1e-12);
            if (std::getenv("S88_AUDIO_DEBUG")) for (long i = 88200; i < 88200 + 40000; i += 4000) std::printf("  %ld live %g rendered %g\n", i, a[size_t(i)], b[size_t(i)]);
            check(nid > 0 && nid != id && db < -50, std::string(Json::parse(fxj, &ok)["type"].str()) + " rendered in sounds as the insert live (" + std::to_string(db) + " dB)");
        }
        // the EQ rendered in (SMART EQ's, or as set)
        Rig r(audioRate);
        const int id = r.studio.addTake(tone(audioRate), "TONE", 120);
        bool ok = false;
        const int e = r.studio.editAudio(id, AE_EFFECT, 0, audioRate, Json::parse("{\"effect\":{\"eq\":{\"low\":64,\"mid\":64,\"high\":20}}}", &ok));
        const int e2 = r.studio.editAudio(id, AE_EFFECT, 0, audioRate, Json::parse("{\"effect\":{\"eq\":{\"low\":110,\"lowF\":127,\"mid\":64,\"high\":64}}}", &ok));
        double s0 = 0, s1 = 0;
        for (long i = 1000; i < audioRate; ++i) { s0 += std::pow(double(r.studio.media().find(id)->take->at(i, 0)), 2); s1 += std::pow(double(r.studio.media().find(e2)->take->at(i, 0)), 2); }
        if (std::getenv("S88_AUDIO_DEBUG")) std::printf("  eq power %g against %g\n", s1, s0);
        check(e > 0 && e2 > 0 && s1 > s0 * 1.5, "the EQ rendered in (LOW up: a 220 Hz tone louder)");
    }
    // ---------------------------------------------------------------- the editor: every edit a new take, the old one's bytes kept
    {
        Rig rig(audioRate);
        const long N = 10000;
        const int id = rig.studio.addTake(tone(N), "TONE", 120);
        const uint32_t h = mediaHash(*rig.studio.media().find(id));
        Json none = Json::object();
        const int rev = rig.studio.editAudio(id, AE_REVERSE, 2000, 6000, none);
        check(rev > 0 && mediaHash(*rig.studio.media().find(rev)) != h, "REVERSE makes a new take");
        check(mediaHash(*rig.studio.media().find(id)) == h, "... and the old take keeps its bytes (undo finds them)");
        const int back = rig.studio.editAudio(rev, AE_REVERSE, 2000, 6000, none);
        check(mediaHash(*rig.studio.media().find(back)) == h, "REVERSE twice is the take");
        const int cut = rig.studio.editAudio(id, AE_CUT, 3000, 5000, none);
        check(rig.studio.media().find(cut)->frames() == N - 2000 && rig.studio.audioClipboard()->n == 2000, "CUT: 2000 frames out, on the clipboard");
        const int paste = rig.studio.editAudio(cut, AE_PASTE, 3000, 3000, none);
        check(mediaHash(*rig.studio.media().find(paste)) == h, "PASTE where it was cut: the take again, byte for byte");
        const int cp = rig.studio.editAudio(id, AE_COPY, 0, 100, none);
        check(cp == id && rig.studio.audioClipboard()->n == 100, "COPY: the clipboard, no new take");
        const int sil = rig.studio.editAudio(id, AE_SILENCE, 100, 200, none);
        bool zero = true;
        for (long i = 100; i < 200; ++i) zero = zero && rig.studio.media().find(sil)->take->at(i, 0) == 0;
        check(zero, "SILENCE");
        const int nrm = rig.studio.editAudio(id, AE_NORMALISE, 1, N, none);
        float pk = 0;
        for (long i = 1; i < N; ++i) pk = std::max(pk, std::fabs(rig.studio.media().find(nrm)->take->at(i, 0)));
        check(std::fabs(20 * std::log10(pk) + 0.1) < 0.001, "NORMALISE to full scale less 0.1 dB (" + std::to_string(pk) + ")");
        bool ok = false;
        const int gn = rig.studio.editAudio(id, AE_GAIN, 0, N, Json::parse("{\"gain\":-6.0206}", &ok));
        check(std::fabs(rig.studio.media().find(gn)->take->at(1000, 0) * 2 - rig.studio.media().find(id)->take->at(1000, 0)) < 1e-5, "GAIN -6 dB halves it");
        const int up = rig.studio.editAudio(id, AE_GAIN, 0, N, Json::parse("{\"gain\":24}", &ok)), dn = rig.studio.editAudio(up, AE_GAIN, 0, N, Json::parse("{\"gain\":-24}", &ok));
        double wrong = 0;
        for (long i = 0; i < N; ++i) wrong = std::max(wrong, std::fabs(double(rig.studio.media().find(dn)->take->at(i, 0)) - double(rig.studio.media().find(id)->take->at(i, 0))));
        check(std::fabs(rig.studio.media().find(up)->take->at(0, 0)) > 10 && wrong < 1e-6, "GAIN 24 dB up, past full scale, and down again: nothing cut off (" + std::to_string(wrong) + ")");
        const int fo = rig.studio.editAudio(id, AE_FADE_OUT, 0, N, none);
        check(rig.studio.media().find(fo)->take->at(N - 1, 0) == 0, "FADE OUT to nothing");
        const int cr = rig.studio.editAudio(id, AE_CROP, 1000, 3000, none);
        check(rig.studio.media().find(cr)->frames() == 2000, "CROP keeps the region");
        { // STRETCH: a tone at the left and a quieter one at the right, each far longer, in its place and at its pitch
            const long T = audioRate;
            std::vector<float> two(size_t(T) * 2);
            for (long i = 0; i < T; ++i) { two[size_t(i * 2)] = float(0.27 * std::sin(2 * M_PI * 440 * double(i) / audioRate)); two[size_t(i * 2 + 1)] = float(0.09 * std::sin(2 * M_PI * 1000 * double(i) / audioRate)); }
            const TakePtr in = takeOf(two);
            auto stretched = [&](const TakePtr& x, long a, long b, double by, int w) { return takeFrames(stretchTake(*x, a, b, by, w)); };
            const std::vector<float> s = stretched(in, 0, T, 8, 16384), again = stretched(in, 0, T, 8, 16384);
            auto rms = [](const std::vector<float>& x, int side, long a, long b) { double e = 0; for (long i = a; i < b; ++i) e += double(x[size_t(i * 2 + side)]) * x[size_t(i * 2 + side)]; return std::sqrt(e / double(b - a)); };
            auto tone = [&](int side, double hz) { double e = 0; int m = 0; for (long a = T; a + 4096 <= 7 * T; a += 4096, ++m) { double re = 0, im = 0; for (long i = 0; i < 4096; ++i) { const double w = 0.5 - 0.5 * std::cos(2 * M_PI * double(i) / 4096), p = 2 * M_PI * hz * double(i) / audioRate; re += w * s[size_t((a + i) * 2 + side)] * std::cos(p); im += w * s[size_t((a + i) * 2 + side)] * std::sin(p); } e += re * re + im * im; } return std::sqrt(e / m); };
            check(long(s.size() / 2) == T * 8 && s == again, "STRETCH by 8: eight times as long, the same twice");
            const double l = 20 * std::log10(rms(s, 0, T, 7 * T) / rms(two, 0, 0, T)), r = 20 * std::log10(rms(s, 1, T, 7 * T) / rms(two, 1, 0, T));
            check(std::fabs(l) < 1 && std::fabs(r) < 1, "... each side as loud as it was (" + std::to_string(l) + ", " + std::to_string(r) + " dB)");
            check(tone(0, 440) > 50 * tone(0, 1000) && tone(1, 1000) > 50 * tone(1, 440) && tone(0, 440) > 20 * tone(0, 466.2), "... at its pitch, each on its own side");
            const std::vector<float> mid = stretched(in, 1000, 11000, 3, 4096);
            check(long(mid.size() / 2) == T + 20000 && std::equal(two.begin(), two.begin() + 2000, mid.begin()) && std::equal(two.begin() + 22000, two.end(), mid.end() - (T - 11000) * 2), "a region stretched: the take either side as it was");
            std::vector<float> loud(two.size()); for (size_t i = 0; i < loud.size(); ++i) loud[i] = (i / 100) % 2 ? 1.f : -1.f;
            const std::vector<float> lo = stretched(takeOf(loud), 0, T, 4, 16384);
            check(std::fabs(20 * std::log10(rms(lo, 0, T, 3 * T) / rms(loud, 0, 0, T))) < 1, "a full-scale take is as loud stretched, nothing turned down or cut off");
            const TakePtr nine = stretchTake(*in, 0, T, 540, 65536);
            check(nine && nine->n == T * 540, "nine minutes of a second: no limit but the room");
            check(!stretchTake(*in, 5, 5, 8, 16384) && !stretchTake(*in, 0, T, 8, 16384, T * 4) && stretchTake(*in, 0, 40, 100, 65536), "nothing, or no room: refused; forty frames: stretched");
            const int st = rig.studio.editAudio(id, AE_STRETCH, 0, N, Json::parse("{\"by\":3,\"window\":4096}", &ok));
            check(st > 0 && rig.studio.media().find(st)->frames() == N * 3 && audioEditIndex("STRETCH") == AE_STRETCH, "STRETCH as the editor asks for it");
        }
        // undo through the song: the clip pointed back at the old take plays it as before
        rig.studio.setSong(song("[" + clip(id, 0) + "]"));
        rig.studio.setTransport(1, 0, 0, 100);
        rig.studio.command({ Command::Play });
        const std::vector<float> a = rig.run(N + 1000);
        Rig r2(audioRate); // (a machine fresh as the first was: the song pointed at the reversed take, then back)
        for (const auto& kv : rig.studio.media().items) r2.studio.mediaForRestore().put(kv.second);
        r2.studio.setSong(song("[" + clip(rev, 0) + "]"));
        r2.studio.setSong(song("[" + clip(id, 0) + "]")); // (undo: the song as it was)
        r2.studio.setTransport(1, 0, 0, 100);
        r2.studio.command({ Command::Play });
        const std::vector<float> b = r2.run(N + 1000);
        double d = 0;
        for (size_t i = 0; i < a.size() && i < b.size(); ++i) d = std::max(d, double(std::fabs(a[i] - b[i])));
        for (size_t i = 0; i < a.size() && i < b.size() && std::getenv("S88_AUDIO_DEBUG"); ++i) if (a[i] != b[i]) { std::printf("  first differs at %zu: %g %g\n", i, a[i], b[i]); break; }
        check(d == 0, "undo: the old take plays sample for sample as before (" + std::to_string(d) + ")");
        // the history's takes kept, the rest let go
        rig.studio.call("audioGc", Json::parse("[[" + std::to_string(rev) + "]]", &ok), ok);
        check(rig.studio.media().find(id) && rig.studio.media().find(rev) && !rig.studio.media().find(nrm), "audioGc keeps the song's and the history's takes, lets the rest go");
    }
    // ---------------------------------------------------------------- the recorder: counted in, punched in and out
    {
        Rig rig(audioRate);
        rig.input = [](long i) { return float(0.4 * std::sin(double(i) * 0.031) + 0.1 * std::sin(double(i) * 0.0013)); };
        rig.studio.setSong(song("[]"));
        rig.run(BLOCK * 2);
        const long c0 = rig.clock;
        check(rig.studio.recordAudio(0, 1, 2, 1), "armed: punch in at bar 2, out at bar 3, a bar counted in");
        rig.run(audioRate * 7);
        const Json& clips = rig.studio.song()["tracks"][size_t(0)]["clips"];
        check(clips.size() == 1 && clips[size_t(0)]["at"].num(-1) == 16, "the take lands as a clip at bar 2");
        const Media* m = rig.studio.media().find(int(clips[size_t(0)]["media"].integer(-1)));
        check(m && m->frames() == 88200, "punched out at bar 3: a bar's frames (" + std::to_string(m ? m->frames() : -1) + ")");
        // its first frame is the input on the sample bar 2 came (the count-in pre-rolled from bar 1, play's own sample)
        long start = -1;
        for (long s = c0; s < c0 + BLOCK * 4 && m; ++s) { // (play starts at the command's block)
            bool same = true;
            for (long k = 0; k < 64 && same; ++k) same = rig.input(s + 88200 + k) == m->take->at(k, 0);
            if (same) { start = s; break; }
        }
        check(start >= 0, "the take holds the input from the punch-in's own sample");
        // played back: the input at bar 2 again, sample for sample (the round trip)
        rig.input = nullptr;
        rig.stopAndClear();
        rig.studio.command({ Command::Play });
        const std::vector<float> o = rig.run(audioRate * 5);
        const long at = firstAbove(o, 1e-6f);
        check(at == 88200, "... played back on bar 2's first sample (" + std::to_string(at) + ")");
        // counted in at the song's start: clicks alone first, then the song from bar 1
        Rig r2(audioRate);
        r2.input = [](long i) { return float(0.3 * std::sin(double(i) * 0.05)); };
        r2.studio.setSong(song("[]"));
        r2.studio.recordAudio(0, 0, 1, 1);
        r2.run(audioRate);
        check(r2.e().status().audioRec == 1 && !r2.e().status().playing, "at bar 1: the count-in's clicks before the song");
        r2.run(audioRate * 2);
        check(r2.e().status().playing && r2.e().status().audioRec == 2, "... then the song plays and the take records");
        r2.run(audioRate * 2);
        check(r2.studio.song()["tracks"][size_t(0)]["clips"].size() == 1, "... and lands at bar 1");
        // the recorder refuses a track that is not AUDIO
        check(!r2.studio.recordAudio(3, 0, 1, 0), "no take on a track that is not AUDIO");
    }
    // ---------------------------------------------------------------- import: WAV and AIFF, at their own rate
    {
        Rig rig(audioRate);
        std::vector<uint8_t> wav;
        const int n = 48000;
        wav.insert(wav.end(), { 'R', 'I', 'F', 'F' }); put32le(wav, uint32_t(36 + n * 2)); wav.insert(wav.end(), { 'W', 'A', 'V', 'E', 'f', 'm', 't', ' ' });
        put32le(wav, 16); put16le(wav, 1); put16le(wav, 1); put32le(wav, 48000); put32le(wav, 96000); put16le(wav, 2); put16le(wav, 16);
        wav.insert(wav.end(), { 'd', 'a', 't', 'a' }); put32le(wav, uint32_t(n * 2));
        for (int i = 0; i < n; ++i) put16le(wav, int(std::lround(0.5 * std::sin(2 * M_PI * 1000 * i / 48000.0) * 32767)));
        bool ok = false;
        const Json r = rig.studio.call("audioImport", Json::parse("[\"" + b64(wav) + "\",\"take.wav\"]", &ok), ok);
        const Media* m = rig.studio.media().find(int(r.integer(-1)));
        check(m && m->frames() == 48000 && m->rate() == 48000 && m->name == "take", "a 48 kHz mono WAV imported: its own frames at its own rate, both sides");
        std::vector<float> l;
        if (m) for (long i = 0; i < m->frames(); ++i) l.push_back(m->take->at(i, 0));
        check(m && std::fabs(hzOf(l, 100, long(l.size()) - 100, 48000) - 1000) < 1 && m->take->at(500, 0) == m->take->at(500, 1), "... at its pitch, mono on both sides");
        std::vector<uint8_t> aif;
        const int na = 22050;
        aif.insert(aif.end(), { 'F', 'O', 'R', 'M' }); put32be(aif, uint32_t(4 + 26 + 16 + na * 4)); aif.insert(aif.end(), { 'A', 'I', 'F', 'F', 'C', 'O', 'M', 'M' });
        put32be(aif, 18); put16be(aif, 2); put32be(aif, uint32_t(na)); put16be(aif, 16);
        const uint8_t r22[10] = { 0x40, 0x0D, 0xAC, 0x44, 0, 0, 0, 0, 0, 0 }; // 22050 Hz, 80-bit extended
        aif.insert(aif.end(), r22, r22 + 10);
        aif.insert(aif.end(), { 'S', 'S', 'N', 'D' }); put32be(aif, uint32_t(8 + na * 4)); put32be(aif, 0); put32be(aif, 0);
        for (int i = 0; i < na; ++i) { put16be(aif, int(std::lround(0.4 * std::sin(2 * M_PI * 500 * i / 22050.0) * 32767))); put16be(aif, 1000); }
        const Json r2 = rig.studio.call("audioImport", Json::parse("[\"" + b64(aif) + "\",\"take.aiff\"]", &ok), ok);
        const Media* m2 = rig.studio.media().find(int(r2.integer(-1)));
        check(m2 && m2->frames() == na && m2->rate() == 22050 && std::fabs(m2->take->at(4000, 1) - 1000 / 32768.f) < 1e-4, "a 22.05 kHz stereo AIFF imported: its own frames, its sides as they were");
        // another rate (what a paste, or a loop on another machine, asks for): the same sound, to and back
        for (int to : { 44100, 96000, 32000 }) {
            const TakePtr up = m ? takeAt(m->take, to) : nullptr, back = takeAt(up, 48000);
            double worst = 0, wrong = 0;
            for (long i = 1000; up && i < up->n - 1000; ++i) worst = std::max(worst, std::fabs(double(up->at(i, 0)) - 0.5 * std::sin(2 * M_PI * 1000 * double(i) / to)));
            for (long i = 1000; back && i < 47000; ++i) wrong = std::max(wrong, std::fabs(double(back->at(i, 0)) - m->take->at(i, 0)));
            check(up && back && up->n == to && worst < 1e-4 && wrong < 1e-4, "... read at " + std::to_string(to) + " Hz: the sine it was (worst " + std::to_string(20 * std::log10(worst / 0.5 + 1e-12)) + " dB), and back");
        }
        if (m) { // a paste between takes of two rates keeps its pitch and its length in seconds
            Json none = Json::object();
            rig.studio.editAudio(m->id, AE_COPY, 0, 24000, none);
            const int p = rig.studio.editAudio(m2->id, AE_PASTE, 0, 0, none);
            const Media* pm = rig.studio.media().find(p);
            std::vector<float> a;
            for (long i = 0; pm && i < 11025; ++i) a.push_back(pm->take->at(i, 0));
            check(pm && pm->frames() == na + 11025 && std::fabs(hzOf(a, 100, 10900, 22050) - 1000) < 1, "a paste into a take of another rate: half a second still, 1000 Hz still");
        }
        check(rig.studio.call("audioImport", Json::parse("[\"" + b64({ 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13 }) + "\",\"x.flac\"]", &ok), ok).integer(0) == -1, "anything else is the platform's to decode (-1)");
    }
    // ---------------------------------------------------------------- the takes' room is not the samples' memory
    {
        Rig rig(audioRate);
        const auto limited = [](std::string j) { return j.replace(0, 1, "{\"limits\":{\"memory\":2048},"); };
        rig.studio.setSong(limited(song("[]")));
        const MemoryTally was = rig.studio.memory();
        const long big = was.room(MEM_RAM) / 4 + 1000, room = rig.studio.takeRoom(); // (more than the RAM left)
        const int id = rig.studio.addTake(tone(big), "BIG", 120);
        rig.studio.setSong(limited(song("[" + clip(id, 0) + "]")));
        const MemoryTally now = rig.studio.memory();
        check(id > 0 && now.used[MEM_RAM] == was.used[MEM_RAM] && rig.studio.takeRoom() == room - big * 8 && rig.studio.unloaded().empty(), "a take larger than the RAM left: kept, the RAM as it was, its own room less by its bytes");
        rig.studio.setTransport(1, 0, 0, 100);
        rig.studio.command({ Command::Play });
        check(firstAbove(rig.run(BLOCK * 200), 1e-7f) >= 0, "... and it plays");
    }
    // ---------------------------------------------------------------- a scene looping plays the clips of its first section
    {
        Rig rig(audioRate);
        const int id = rig.studio.addTake(tone(audioRate), "TONE", 120);
        rig.studio.setSong(song("[" + clip(id, 16) + "]", 120, "[]", 2));
        rig.studio.setTransport(0, 0, 0, 100);
        bool ok = false;
        rig.studio.call("launchScene", Json::parse("[0]", &ok), ok);
        rig.studio.command({ Command::Play });
        const std::vector<float> o = rig.run(audioRate * 9);
        const long a = firstAbove(o, 1e-6f), b = firstAbove(o, 1e-6f, a + audioRate + 1000);
        check(a >= 0 && b > a && std::labs((b - a) - 2 * 88200) < 8, "looping its scene: the clip at its bar each pass of the section's two bars");
    }
    // ---------------------------------------------------------------- SMART MIX reads the clips (where they are, their gain)
    {
        Rig rig(48000);
        const int id = rig.studio.addTake(tone(audioRate * 8, 220, false), "TONE", 120);
        auto est = [&](const std::string& more) {
            const std::string js = song("[" + clip(id, 0, more) + "]");
            rig.studio.setSong(js);
            bool ok = false;
            Song s = songFromJson(Json::parse(js, &ok));
            resolveAudio(s, rig.studio.media());
            return smart::analyze(s).tracks[0];
        };
        const smart::Part a = est(""), b = est(",\"gain\":-6");
        check(a.sounds && a.role == ROLE_VOICE, "an AUDIO track sounds to SMART MIX, its role from its name (VOX: VOICE)");
        check(std::fabs((a.ruleDb - b.ruleDb) - 6) < 0.01, "... 6 dB down with the clip's gain at -6 (" + std::to_string(a.ruleDb - b.ruleDb) + ")");
    }
    // ---------------------------------------------------------------- RESAMPLE TO CUBE (14.9, section 46): a sound held
    // at 8 keys x 4 velocities, each read at 8 moments, a slice at a time off the audio thread; the cube a table the song
    // plays by name; a take's region made one
    {
        // a frame's harmonic magnitudes (a 1024-point frame is one period) and their centre
        auto harm = [](const std::vector<int16_t>& pcm, int f, int h) {
            double re = 0, im = 0;
            for (int i = 0; i < 1024; ++i) { const double v = pcm[size_t(f) * 1024 + size_t(i)] / 32768.0, a = 2 * M_PI * h * i / 1024; re += v * std::cos(a); im -= v * std::sin(a); }
            return std::hypot(re, im);
        };
        auto centre = [&](const std::vector<int16_t>& pcm, int f) { double a = 0, b = 0; for (int h = 1; h <= 96; ++h) { const double m = harm(pcm, f, h); a += h * m; b += m; } return b > 0 ? a / b : 0; };
        auto F = [](int x, int y, int z) { return x + 8 * (y + 4 * z); };
        Rig rig(48000);
        // a saw through the low-pass: harder opens it (VELOCITY to CUTOFF), the filter's envelope closes it as it sounds
        const std::string patch = "{\"name\":\"S\",\"algo\":11,\"filter\":1,\"cut\":45,\"res\":10,\"fenv\":60,\"menv\":{\"a\":0,\"d\":900,\"s\":0,\"r\":100},"
            "\"ops\":[{\"type\":\"OSC\",\"wave\":2,\"level\":100,\"vel\":0,\"env\":{\"a\":0,\"d\":400,\"s\":100,\"r\":60}}],\"mod\":[{\"src\":5,\"dst\":2,\"amt\":45}]}";
        const std::string sj = "{\"v\":3,\"name\":\"C\",\"bpm\":120,\"master\":80,\"tracks\":[{\"name\":\"LEAD\",\"mode\":0,\"level\":100,\"patch\":" + patch + "}],"
            "\"scenes\":[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[0]}],\"sections\":[],\"fx\":[{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}]}";
        rig.studio.setSong(sj);
        check(!rig.studio.startCube(5, "X") && rig.studio.startCube(0, "SAW CUBE") && !rig.studio.startCube(0, "AGAIN"), "RESAMPLE TO CUBE starts on a POLY track, one at a time");
        int calls = 0;
        double worst = 0;
        while (rig.studio.cubeStatus()["state"].integer(0) == 1 && calls < 100000) {
            const auto t0 = std::chrono::steady_clock::now();
            rig.studio.idle();
            worst = std::max(worst, std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - t0).count());
            ++calls;
        }
        const int id = int(rig.studio.cubeStatus()["id"].integer(0));
        const Media* m = rig.studio.media().find(id);
        std::printf("     the cube: id %d in %d slices (the longest %.1f ms); keys", id, calls, worst);
        for (int x = 0; x < 8; ++x) std::printf(" %d", Studio::cubeKey(x));
        std::printf("\n");
        check(id > 0 && m && m->kind == MEDIA_CUBE && m->pts == 1024 && m->dims[0] == 8 && m->dims[1] == 4 && m->dims[2] == 8 && m->frames() == 256, "a cube: 8 keys x 4 velocities x 8 moments, 1024-point frames");
        check(calls > 32 && worst < 20, "rendered a slice at a time (no idle() longer than 20 ms)");
        if (m) {
            const auto& pcm = *m->cube;
            // pitch-synchronous: a frame is one period, so a saw's harmonics fall away from the first, 1/h (filtered)
            const double h1 = harm(pcm, F(4, 3, 0), 1), h2 = harm(pcm, F(4, 3, 0), 2), off = harm(pcm, F(4, 3, 0), 0) + harm(pcm, F(4, 3, 0), 300);
            std::printf("     key %d, hard, at the start: harmonic 1 %.1f, 2 %.1f (a saw: half); DC and the 300th %.2f\n", Studio::cubeKey(4), h1, h2, off);
            check(h1 > 50 && h2 > 0.3 * h1 && h2 < 0.7 * h1 && off < 0.02 * h1, "read pitch-synchronously: the period is the frame (the first harmonic the strongest, the second about half)");
            const double soft = centre(pcm, F(4, 0, 1)), hard = centre(pcm, F(4, 3, 1)), early = centre(pcm, F(4, 3, 0)), late = centre(pcm, F(4, 3, 7));
            std::printf("     the spectrum's centre: soft %.2f, hard %.2f harmonics; at the start %.2f, at 2.8 s %.2f\n", soft, hard, early, late);
            check(hard > soft * 1.2, "Y: harder is brighter (the velocity opens the filter)");
            check(early > late * 1.2, "Z: later is darker (the filter's envelope closes it)");
        }
        // the song plays it by name: song.cubes, a TABLE operator on it; the tally counts it
        Json doc = Json::parse(sj);
        Json cubes = Json::array(), c = Json::object();
        c.set("name", "SAW CUBE"); c.set("media", id); Json d = Json::array(); d.push(8); d.push(4); d.push(8); c.set("dims", d); cubes.push(c);
        doc.set("cubes", cubes);
        const std::string tpatch = "{\"name\":\"T\",\"algo\":11,\"filter\":0,\"ops\":[{\"type\":\"TABLE\",\"table\":\"SAW CUBE\",\"pos\":64,\"posY\":127,\"posZ\":0,\"level\":100,\"env\":{\"a\":0,\"d\":400,\"s\":100,\"r\":60}}]}";
        doc.find("tracks")->at(0).set("patch", Json::parse(tpatch));
        rig.studio.setSong(doc);
        const MemoryTally mt = rig.studio.memory();
        check(mt.kind[MK_CUBES] == 256L * 1024 * 2 && memStoreOf(MK_CUBES) == MEM_RAM, "the cube in the tally: 512 KB of RAM");
        rig.run(BLOCK * 8);
        rig.e().noteOn(0, 57, 110);
        const std::vector<float> o = rig.run(48000 / 2);
        double e = 0, zc = 0;
        for (size_t i = 4800; i < o.size(); ++i) { e += double(o[i]) * o[i]; if ((o[i - 1] < 0) != (o[i] < 0)) ++zc; }
        const double rms = std::sqrt(e / double(o.size() - 4800)), hz = zc / 2 / (double(o.size() - 4800) / 48000);
        std::printf("     a TABLE operator on SAW CUBE, A3: rms %.3f, %.0f crossings a second over 2\n", rms, hz);
        check(rms > 0.01, "the song's cube plays as a table, by its name");
        rig.e().noteOff(0, 57);
        // an AUDIO region as a cube: one recorded note (X the same across), Y tilted, Z its moments
        std::vector<float> t(size_t(audioRate) * 2 * 2);
        for (size_t i = 0; i < t.size() / 2; ++i) {
            const double ph = 2 * M_PI * 196 * double(i) / audioRate, dec = std::exp(-double(i) / audioRate * 1.2);
            double v = 0; for (int h = 1; h <= 12; ++h) v += std::sin(h * ph) / h * std::exp(-double(i) / audioRate * 0.4 * h);
            t[i * 2] = t[i * 2 + 1] = float(0.4 * v * dec);
        }
        const int tk = rig.studio.addTake(takeOf(t), "PLUCK", 120), tc = rig.studio.cubeFromTake(tk, 0, 0, "PLUCK CUBE");
        const Media* tm = rig.studio.media().find(tc);
        check(tc > 0 && tm && tm->kind == MEDIA_CUBE && tm->frames() == 256 && tm->name == "PLUCK CUBE", "an AUDIO take's region becomes a cube");
        if (tm) {
            const auto& pcm = *tm->cube;
            bool same = true; for (int i = 0; i < 1024; ++i) same = same && pcm[size_t(F(0, 2, 3)) * 1024 + size_t(i)] == pcm[size_t(F(7, 2, 3)) * 1024 + size_t(i)];
            const double soft = centre(pcm, F(0, 0, 0)), hard = centre(pcm, F(0, 3, 0)), early = centre(pcm, F(0, 3, 0)), late = centre(pcm, F(0, 3, 7));
            std::printf("     PLUCK CUBE: soft %.2f, hard %.2f; at the start %.2f, at the end %.2f; harmonic 1 %.1f\n", soft, hard, early, late, harm(pcm, F(0, 3, 0), 1));
            check(same && hard > soft * 1.2 && early > late, "... X the one note across, Y the softer darker, Z its upper partials dying first");
        }
        check(rig.studio.cubeFromTake(tk, 0, 100, "") < 0, "a region too short to have a pitch is refused");
    }
    std::printf(failures ? "%d FAILED\n" : "all passed\n", failures);
    return failures ? 1 : 0;
}
