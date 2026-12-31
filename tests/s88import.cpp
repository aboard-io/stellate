// A sound brought in, resampled or taken off the tape keeps its own rate (Bank::addSample): up to 48 kHz frame for frame,
// above that brought down to 48 with nothing folded back; it plays in tune; and a song's own samples, saved as WAV and
// read back (importWav), are the samples they were.
#include "../src/stellate88/Studio.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <string>
#include <vector>

using namespace s88;
namespace {
int failures = 0;
void check(bool ok, const std::string& what) { std::printf("%s %s\n", ok ? "ok  " : "FAIL", what.c_str()); if (!ok) ++failures; }
constexpr double PI = 3.14159265358979323846;
std::vector<float> tone(double hz, double rate, double secs, double amp = 0.95) {
    std::vector<float> x(static_cast<size_t>(secs * rate));
    for (size_t i = 0; i < x.size(); ++i) x[i] = float(amp * std::sin(2 * PI * hz * double(i) / rate));
    return x;
}
// the level of a frequency in the middle of x (Hann), against a full sine
double at(const std::vector<float>& x, double hz, double rate, size_t from, size_t n) {
    double c = 0, s = 0;
    for (size_t i = 0; i < n; ++i) { const double w = 0.5 - 0.5 * std::cos(2 * PI * double(i) / double(n)), p = 2 * PI * hz * double(i) / rate; c += w * double(x[from + i]) * std::cos(p); s += w * double(x[from + i]) * std::sin(p); }
    return 4 * std::sqrt(c * c + s * s) / double(n);
}
std::vector<uint8_t> wav(const std::vector<int16_t>& x, uint32_t rate) {
    std::vector<uint8_t> b(44 + x.size() * 2);
    const auto u32 = [&](size_t o, uint32_t v) { std::memcpy(&b[o], &v, 4); };
    const auto u16 = [&](size_t o, uint16_t v) { std::memcpy(&b[o], &v, 2); };
    std::memcpy(&b[0], "RIFF", 4); u32(4, uint32_t(36 + x.size() * 2)); std::memcpy(&b[8], "WAVEfmt ", 8); u32(16, 16); u16(20, 1); u16(22, 1);
    u32(24, rate); u32(28, rate * 2); u16(32, 2); u16(34, 16); std::memcpy(&b[36], "data", 4); u32(40, uint32_t(x.size() * 2));
    std::memcpy(&b[44], x.data(), x.size() * 2);
    return b;
}
std::string base64Encode(const uint8_t* d, size_t n) {
    static const char* A = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    std::string o;
    for (size_t i = 0; i < n; i += 3) {
        const uint32_t v = uint32_t(d[i]) << 16 | uint32_t(i + 1 < n ? d[i + 1] : 0) << 8 | uint32_t(i + 2 < n ? d[i + 2] : 0);
        o += A[v >> 18]; o += A[v >> 12 & 63]; o += i + 1 < n ? A[v >> 6 & 63] : '='; o += i + 2 < n ? A[v & 63] : '=';
    }
    return o;
}
} // namespace

int main() {
    Bank bk;
    for (const double rate : { 22050.0, 44100.0, 48000.0 }) {
        const auto x = tone(rate * 0.4, rate, 0.5);
        const Sample& s = bk.samples[size_t(bk.addSample(x.data(), x.size(), rate, "T"))];
        double worst = 0, pk = 0;
        for (const float v : x) pk = std::max(pk, std::fabs(double(v)));
        for (size_t i = 0; i < std::min(x.size(), s.length()); ++i) worst = std::max(worst, std::fabs(double((*s.data)[i]) - double(x[i]) * 0.95 / pk));
        check(s.rate == int(rate) && s.length() == x.size() && worst < 1.0 / 32767, std::to_string(int(rate)) + " Hz: kept frame for frame, to 16 bits");
    }
    {
        auto x = tone(1000, 96000, 0.5, 0.5);
        const auto high = tone(30000, 96000, 0.5, 0.5); // (would fold to 18 kHz)
        for (size_t i = 0; i < x.size(); ++i) x[i] += high[i];
        const Sample& s = bk.samples[size_t(bk.addSample(x.data(), x.size(), 96000, "HI"))];
        const double low = at(s.data->floats(), 1000, 48000, 4000, 9600), fold = at(s.data->floats(), 18000, 48000, 4000, 9600);
        std::printf("     96 kHz: what folds back %.1f dB below\n", 20 * std::log10(low / std::max(fold, 1e-9)));
        check(s.rate == 48000 && s.length() == x.size() / 2 && fold < low * 1e-3, "96 kHz: brought down to 48, nothing folded back");
        auto top = tone(18000, 96000, 0.5, 0.5);
        const auto one = tone(1000, 96000, 0.5, 0.5);
        for (size_t i = 0; i < top.size(); ++i) top[i] += one[i];
        const Sample& t = bk.samples[size_t(bk.addSample(top.data(), top.size(), 96000, "TOP"))];
        check(std::fabs(20 * std::log10(at(t.data->floats(), 18000, 48000, 4000, 9600) / at(t.data->floats(), 1000, 48000, 4000, 9600))) < 0.1, "and 18 kHz is still there, as loud as 1");
        const size_t beforeBad = bk.samples.size();
        const int zero = bk.addSample(x.data(), x.size(), 0, "ZERO");
        const int nan = bk.addSample(x.data(), x.size(), std::nan(""), "NAN");
        for (const int i : {zero, nan})
            check(i >= 0 && size_t(i) < bk.samples.size() && bk.samples[size_t(i)].rate == 32000 &&
                  bk.samples[size_t(i)].length() == x.size(), "a nonsense rate keeps every frame at the library rate");
        const int noneIdx = bk.addSample(x.data(), 0, 96000, "NONE");
        check(noneIdx < 0 && bk.samples.size() == beforeBad + 2, "a rate that makes no sense, or no sound, does no harm");
    }
    {
        Studio st;
        st.prepare(48000, 256);
        const auto x = tone(440, 44100, 1);
        std::vector<int16_t> pcm(x.size());
        for (size_t i = 0; i < x.size(); ++i) pcm[i] = int16_t(std::lround(double(x[i]) * 32767));
        const auto get = [&](const std::vector<int16_t>& p, uint32_t rate) {
            const auto b = wav(p, rate);
            Json a = Json::array(); a.push(base64Encode(b.data(), b.size())); a.push("A TONE");
            bool handled = false;
            return st.call("importWav", a, handled).integer(-1);
        };
        const int i = get(pcm, 44100);
        check(i >= 0 && st.bank().samples[size_t(i)].rate == 44100, "a WAV through importWav keeps its rate");
        // saved and read back
        const Sample& s = st.bank().samples[size_t(i)];
        std::vector<int16_t> saved(s.length());
        for (size_t k = 0; k < saved.size(); ++k) saved[k] = int16_t(std::lround(double((*s.data)[k]) * 32767));
        const int j = get(saved, 44100);
        check(j >= 0 && *st.bank().samples[size_t(j)].data == *st.bank().samples[size_t(i)].data, "and saved with a song and read back it is the same, bit for bit");
        Json junk = Json::array(); junk.push("bm90IGEgd2F2"); junk.push("X");
        bool handled = false;
        check(st.call("importWav", junk, handled).integer(0) == -1 && handled, "what is not a WAV is refused");
        // in tune: A 440 at its root, 69
        st.setSong("{\"v\":5,\"bpm\":120,\"tracks\":[{\"mode\":0,\"level\":80,\"patch\":{\"algo\":11,\"filter\":0,\"slop\":0,\"ops\":[{\"type\":\"SAMPLE\",\"sample\":" + std::to_string(i) + ",\"level\":80,\"env\":{\"a\":0,\"d\":4000,\"s\":100,\"r\":50}}]},\"patterns\":[{\"len\":16,\"notes\":[]}]}],\"limits\":{}}");
        Json z = Json::parse("[" + std::to_string(i) + ",{\"group\":\"TONE\",\"root\":69,\"lo\":0,\"hi\":127,\"loop\":[4410,8820]}]");
        const bool zoned = st.call("sampleZone", z, handled).integer(0) != 0;
        std::vector<float> L(256), R(256), out;
        const auto run = [&](int n, const std::vector<MidiEvent>& m) { for (int k = 0; k < n; ++k) { st.engine().process(L.data(), R.data(), nullptr, 256, k ? nullptr : m.data(), k ? 0 : int(m.size())); out.insert(out.end(), L.begin(), L.end()); st.idle(); } };
        run(8, {}); out.clear();
        run(400, { { 0, 0x90, 69, 100 } }); // (2.1 s: past the sample's end, so the loop holds it)
        const double a = at(out, 440, 48000, out.size() - 24000, 24000), off = at(out, 440 * 44100 / 32000.0, 48000, out.size() - 24000, 24000);
        check(zoned && a > 0.02 && off < a * 0.02, "it plays at its pitch, and its loop, set in its own frames, holds");
    }
    std::printf(failures ? "%d FAILED\n" : "IMPORT TESTS PASSED\n", failures);
    return failures ? 1 : 0;
}
