// The AUDIO track and the hard-disk recorder (docs/machine/recording.md section 44). See Audio.h.
#include "Audio.h"
#include "SampleImport.h"
#include "Studio.h"
#include "SungTake.h"
#include "S88Fft.h"
#include "Warp.h"
#include <algorithm>
#include <cmath>
#include <complex>
#include <cstring>
#include "Maths.h"

#if defined(__clang__)
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wshadow"
#pragma clang diagnostic ignored "-Wconversion"
#pragma clang diagnostic ignored "-Wsign-conversion"
#pragma clang diagnostic ignored "-Wunused-function"
#pragma clang diagnostic ignored "-Wunused-parameter"
#pragma clang diagnostic ignored "-Wunused-but-set-variable"
#pragma clang diagnostic ignored "-Wimplicit-fallthrough"
#pragma clang diagnostic ignored "-Wdeprecated-declarations"
#elif defined(__GNUC__)
#pragma GCC diagnostic push
#pragma GCC diagnostic ignored "-Wshadow"
#pragma GCC diagnostic ignored "-Wconversion"
#pragma GCC diagnostic ignored "-Wsign-conversion"
#pragma GCC diagnostic ignored "-Wunused-function"
#pragma GCC diagnostic ignored "-Wunused-parameter"
#pragma GCC diagnostic ignored "-Wunused-but-set-variable"
#pragma GCC diagnostic ignored "-Wimplicit-fallthrough"
#endif

#define DR_WAV_NO_STDIO
#define DR_WAV_IMPLEMENTATION
#include "../../third_party/dr_libs/dr_wav.h"

#define DR_FLAC_NO_STDIO
#define DR_FLAC_IMPLEMENTATION
#include "../../third_party/dr_libs/dr_flac.h"

#define DR_MP3_NO_STDIO
#define DR_MP3_IMPLEMENTATION
#include "../../third_party/dr_libs/dr_mp3.h"

#if defined(__clang__)
#pragma clang diagnostic pop
#elif defined(__GNUC__)
#pragma GCC diagnostic pop
#endif

namespace s88 {

namespace {
constexpr double PI_A = 3.14159265358979323846;
inline uint32_t be32(const uint8_t* p) { return uint32_t(p[3]) | uint32_t(p[2]) << 8 | uint32_t(p[1]) << 16 | uint32_t(p[0]) << 24; }
inline uint16_t be16(const uint8_t* p) { return uint16_t(p[1] | p[0] << 8); }
inline int16_t q16(float v) { return int16_t(std::lround(std::clamp(v, -1.f, 1.f) * 32767.f)); }

// samples of `bits` at p, as floats: little or big endian, integer or float (used by decodeAiff)
bool readPcm(const uint8_t* p, size_t bytes, int bits, bool isFloat, bool big, bool u8, std::vector<float>& out) {
    const int w = bits / 8;
    if (w < 1 || w > 8 || bits % 8 != 0) return false;
    const size_t n = bytes / size_t(w);
    out.resize(n);
    for (size_t i = 0; i < n; ++i, p += w) {
        uint8_t b[8];
        for (int k = 0; k < w; ++k) b[k] = big ? p[w - 1 - k] : p[k]; // (little endian in b)
        float v = 0;
        if (isFloat && w == 4) { float f; std::memcpy(&f, b, 4); v = f; }
        else if (isFloat && w == 8) { double d; std::memcpy(&d, b, 8); v = float(d); }
        else if (w == 1) v = u8 ? (float(b[0]) - 128.f) / 128.f : float(int8_t(b[0])) / 128.f;
        else {
            int64_t x = 0;
            for (int k = 0; k < w; ++k) x |= int64_t(b[k]) << (8 * k);
            const int sh = 64 - bits;
            x = int64_t(uint64_t(x) << sh) >> sh; // (sign extended)
            v = float(double(x) / double(int64_t(1) << (bits - 1)));
        }
        out[i] = std::isfinite(v) ? v : 0.f;
    }
    return true;
}

double extended80(const uint8_t* p) { // an AIFF's sample rate: IEEE 754 80-bit extended, big endian
    const int e = ((p[0] & 0x7F) << 8 | p[1]) - 16383;
    uint64_t m = 0;
    for (int k = 0; k < 8; ++k) m = m << 8 | p[2 + k];
    const double v = std::ldexp(double(m), e - 63);
    return p[0] & 0x80 ? -v : v;
}

bool decodeWav(const uint8_t* b, size_t n, std::vector<float>& x, int& ch, double& rate) {
    if (b == nullptr || n < 12) return false;
    drwav wav;
    if (!drwav_init_memory(&wav, b, n, nullptr)) return false;
    if (wav.channels == 0 || wav.channels > 16 || wav.sampleRate == 0 || wav.totalPCMFrameCount == 0) {
        drwav_uninit(&wav);
        return false;
    }
    const drwav_uint64 frames = wav.totalPCMFrameCount;
    if (frames > (drwav_uint64(1) << 28) / wav.channels) {
        drwav_uninit(&wav);
        return false;
    }
    x.resize(size_t(frames) * size_t(wav.channels));
    const drwav_uint64 got = drwav_read_pcm_frames_f32(&wav, frames, x.data());
    ch = int(wav.channels);
    rate = double(wav.sampleRate);
    drwav_uninit(&wav);
    if (got == 0) { x.clear(); return false; }
    x.resize(size_t(got) * size_t(ch));
    for (float& v : x) if (!std::isfinite(v)) v = 0.f;
    return true;
}

bool decodeFlac(const uint8_t* b, size_t n, std::vector<float>& x, int& ch, double& rate) {
    if (b == nullptr || n < 4 || std::memcmp(b, "fLaC", 4) != 0) return false;
    unsigned int channels = 0, sampleRate = 0;
    drflac_uint64 totalFrames = 0;
    float* pcm = drflac_open_memory_and_read_pcm_frames_f32(b, n, &channels, &sampleRate, &totalFrames, nullptr);
    if (pcm == nullptr || channels == 0 || channels > 16 || sampleRate == 0 || totalFrames == 0) {
        if (pcm != nullptr) drflac_free(pcm, nullptr);
        return false;
    }
    x.assign(pcm, pcm + size_t(totalFrames) * size_t(channels));
    drflac_free(pcm, nullptr);
    for (float& v : x) if (!std::isfinite(v)) v = 0.f;
    ch = int(channels);
    rate = double(sampleRate);
    return true;
}

// the length in bytes of the MPEG Layer III frame whose header is at p, or 0 where there is none
size_t mp3Frame(const uint8_t* p) {
    if (p[0] != 0xFF || (p[1] & 0xE0) != 0xE0) return 0;
    const int version = p[1] >> 3 & 3, layer = p[1] >> 1 & 3, bitrate = p[2] >> 4, hz = p[2] >> 2 & 3; // (version: 3 is MPEG-1, 2 is 2, 0 is 2.5)
    if (version == 1 || layer != 1 || bitrate == 0 || bitrate == 15 || hz == 3) return 0;
    static const int KBPS1[15] = { 0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320 };
    static const int KBPS2[15] = { 0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160 };
    static const int HZ[3] = { 44100, 48000, 32000 };
    const bool one = version == 3;
    const int sr = HZ[hz] >> (one ? 0 : version == 2 ? 1 : 2), kbps = (one ? KBPS1 : KBPS2)[bitrate];
    return size_t((one ? 144 : 72) * kbps * 1000 / sr + (p[2] >> 1 & 1));
}

// an MP3 says so nowhere but in its frames. dr_mp3 looks for one anywhere, and finds one by chance in most large files; here
// the first must stand at the start (past an ID3 tag and its padding), with the next where it ends (or the file ending there)
bool isMp3(const uint8_t* b, size_t n) {
    size_t at = 0;
    if (n >= 10 && std::memcmp(b, "ID3", 3) == 0)
        at = 10 + (size_t(b[6] & 127) << 21 | size_t(b[7] & 127) << 14 | size_t(b[8] & 127) << 7 | size_t(b[9] & 127)) + ((b[5] & 0x10) != 0 ? 10 : 0);
    while (at < n && b[at] == 0) ++at;
    if (at + 4 > n) return false;
    const size_t len = mp3Frame(b + at);
    if (len < 4) return false;
    const size_t next = at + len;
    if (next + 4 > n) return true;
    return mp3Frame(b + next) != 0 && (b[at + 1] & 0xFE) == (b[next + 1] & 0xFE) && (b[at + 2] & 0x0C) == (b[next + 2] & 0x0C);
}

bool decodeMp3(const uint8_t* b, size_t n, std::vector<float>& x, int& ch, double& rate) {
    if (b == nullptr || !isMp3(b, n)) return false;
    drmp3_config cfg {};
    drmp3_uint64 totalFrames = 0;
    float* pcm = drmp3_open_memory_and_read_pcm_frames_f32(b, n, &cfg, &totalFrames, nullptr);
    if (pcm == nullptr || cfg.channels == 0 || cfg.channels > 16 || cfg.sampleRate == 0 || totalFrames == 0) {
        if (pcm != nullptr) drmp3_free(pcm, nullptr);
        return false;
    }
    x.assign(pcm, pcm + size_t(totalFrames) * size_t(cfg.channels));
    drmp3_free(pcm, nullptr);
    for (float& v : x) if (!std::isfinite(v)) v = 0.f;
    ch = int(cfg.channels);
    rate = double(cfg.sampleRate);
    return true;
}

bool decodeAiff(const uint8_t* b, size_t n, std::vector<float>& x, int& ch, double& rate) {
    if (n < 12 || std::memcmp(b, "FORM", 4) != 0 || (std::memcmp(b + 8, "AIFF", 4) != 0 && std::memcmp(b + 8, "AIFC", 4) != 0)) return false;
    int bits = 0;
    bool little = false, isFloat = false;
    ch = 0; rate = 0;
    for (size_t at = 12; at + 8 <= n;) {
        const uint8_t* c = b + at;
        const size_t len = be32(c + 4), body = at + 8, end = std::min(n, body + len);
        if (std::memcmp(c, "COMM", 4) == 0 && end - body >= 18) {
            ch = be16(b + body);
            bits = be16(b + body + 6);
            rate = extended80(b + body + 8);
            if (end - body >= 22) {
                const uint8_t* k = b + body + 18;
                if (std::memcmp(k, "sowt", 4) == 0) little = true;
                else if (std::memcmp(k, "fl32", 4) == 0 || std::memcmp(k, "FL32", 4) == 0) { isFloat = true; bits = 32; }
                else if (std::memcmp(k, "fl64", 4) == 0 || std::memcmp(k, "FL64", 4) == 0) { isFloat = true; bits = 64; }
                else if (std::memcmp(k, "NONE", 4) != 0 && std::memcmp(k, "twos", 4) != 0 && std::memcmp(k, "in24", 4) != 0 && std::memcmp(k, "in32", 4) != 0) return false;
            }
        } else if (std::memcmp(c, "SSND", 4) == 0 && ch > 0 && end - body >= 8) {
            const size_t off = be32(b + body), from = body + 8 + off;
            if (from > end || rate <= 0) return false;
            const int wb = (bits + 7) / 8 * 8; // (a 12-bit file stores 16)
            if (!readPcm(b + from, end - from, wb, isFloat, !little, false, x)) return false;
            x.resize(x.size() / size_t(ch) * size_t(ch));
            return !x.empty();
        }
        at = body + len + (len & 1);
    }
    return false;
}

// the 4-point cubic through y0..y3 at f in [0, 1) between y1 and y2
inline float cubic(float y0, float y1, float y2, float y3, float f) {
    return y1 + 0.5f * f * (y2 - y0 + f * (2.f * y0 - 5.f * y1 + 4.f * y2 - y3 + f * (3.f * (y1 - y2) + y3 - y0)));
}
} // namespace

namespace {
// Seekable view of the caller's base64. A codec can skip metadata and
// rewind for the second pass without materializing a second file.
struct Encoded {
    std::string_view text;
    size_t bytes = 0, at = 0;
    uint8_t digit[256] {};
    explicit Encoded(std::string_view s) : text(s) {
        constexpr char alphabet[] = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        std::fill_n(digit, 256, 255);
        for (int i = 0; i < 64; ++i) digit[unsigned(alphabet[i])] = uint8_t(i);
        digit['-'] = 62;
        digit['_'] = 63;
        while (!text.empty() && text.back() == '=') text.remove_suffix(1);
        if (text.size() % 4 == 1) return;
        for (unsigned char c : text) if (digit[c] == 255) return;
        bytes = text.size() * 3 / 4;
    }
    static size_t read(void* user, void* dst, size_t count) {
        auto& s = *static_cast<Encoded*>(user);
        count = std::min(count, s.bytes - s.at);
        auto* out = static_cast<uint8_t*>(dst);
        const auto* in = reinterpret_cast<const uint8_t*>(s.text.data());
        for (size_t i = 0; i < count; ++i) {
            const size_t pos = s.at + i, j = pos + pos / 3;
            const unsigned shift = unsigned(pos % 3) * 2;
            out[i] = uint8_t((s.digit[in[j]] << (shift + 2)) | (s.digit[in[j+1]] >> (4 - shift)));
        }
        s.at += count;
        return count;
    }
    template<class Origin>
    static unsigned seek(void* user, int offset, Origin origin) {
        auto& s = *static_cast<Encoded*>(user);
        // The three dr_libs codecs use SET, CUR, END in that order.
        const int64_t next = int64_t(origin == 0 ? 0 : origin == 1 ? s.at : s.bytes) + offset;
        if (next < 0 || uint64_t(next) > s.bytes) return 0;
        s.at = size_t(next);
        return 1;
    }
    template<class Int>
    static unsigned tell(void* user, Int* out) {
        *out = Int(static_cast<Encoded*>(user)->at);
        return 1;
    }
};

struct Import {
    size_t room;
    double kept = 0;
    SamplePcm pcm;

    // -1 lets the browser try an unknown format. -2 is a final refusal.
    template<class Read, class Rewind>
    int decode(uint64_t frames, double rate, unsigned channels, Read read, Rewind rewind) {
        if (!frames || frames > (1u << 28) || !channels || channels > 16 || !(rate >= 1000 && rate <= 768000)) return -2;
        kept = Bank::storedRate(rate);
        const size_t len = size_t(double(frames) / (rate / kept) + 1e-9);
        const size_t width = channels == 2 ? 2 : 1;
        if (!len || len > room / width || double(len) > kept * sampleSecsFree ||
            !heap::more(2 * len * width + 64 * heap::KB, 2 * len)) return -2;
        std::vector<float> interleaved(channels > 2 ? 8192 : 0);
        bool started = false;
        pcm = samplePcm([&](size_t at, size_t count, float* out) {
            if (!at && started && !rewind()) return false;
            started = true;
            if (channels <= 2) {
                if (read(count, out) != count) return false;
                for (size_t i = 0; i < count * channels; ++i) if (!std::isfinite(out[i])) out[i] = 0;
                return true;
            }
            while (count) {
                const size_t n = std::min(count, size_t(8192 / channels));
                float* p = interleaved.data();
                if (read(n, p) != n) return false;
                for (size_t i = 0; i < n; ++i) {
                    float sum = 0;
                    for (unsigned c = 0; c < channels; ++c) {
                        const float v = p[i * channels + c];
                        if (std::isfinite(v)) sum += v;
                    }
                    out[i] = sum / float(channels);
                }
                count -= n;
                out += n;
            }
            return true;
        }, size_t(frames), rate, len, channels == 2);
        return pcm.left.empty() ? -2 : 0;
    }

    int file(Encoded& src) {
        drwav wav;
        if (drwav_init(&wav, Encoded::read, Encoded::seek, Encoded::tell, &src, nullptr)) {
            const int status = decode(wav.totalPCMFrameCount, wav.sampleRate, wav.channels,
                [&](size_t n, float* out) { return drwav_read_pcm_frames_f32(&wav, n, out); },
                [&] { return drwav_seek_to_pcm_frame(&wav, 0); });
            drwav_uninit(&wav);
            return status;
        }
        uint8_t head[10] {};
        src.at = 0;
        if (Encoded::read(&src, head, sizeof head) < sizeof head) return -1;
        src.at = 0;
        if (!std::memcmp(head, "fLaC", 4)) {
            auto* flac = drflac_open(Encoded::read, Encoded::seek, Encoded::tell, &src, nullptr);
            if (!flac) return -1;
            const int status = decode(flac->totalPCMFrameCount, flac->sampleRate, flac->channels,
                [&](size_t n, float* out) { return drflac_read_pcm_frames_f32(flac, n, out); },
                [&] { return drflac_seek_to_pcm_frame(flac, 0); });
            drflac_close(flac);
            return status;
        }
        if (std::memcmp(head, "ID3", 3) && !mp3Frame(head)) return -1;
        drmp3 mp3;
        if (!drmp3_init(&mp3, Encoded::read, Encoded::seek, Encoded::tell, nullptr, &src, nullptr)) return -1;
        const int status = decode(drmp3_get_pcm_frame_count(&mp3), mp3.sampleRate, mp3.channels,
            [&](size_t n, float* out) { return drmp3_read_pcm_frames_f32(&mp3, n, out); },
            [&] { return drmp3_seek_to_pcm_frame(&mp3, 0); });
        drmp3_uninit(&mp3);
        return status;
    }
};
} // namespace

int importEncoded(Studio& studio, std::string_view encoded, bool raw, const Json& args) {
    if (!heap::more(128 * heap::KB)) return -2;
    Import job { studio.ramRoom(), 0, {} };
    Encoded src(encoded);
    const int channels = raw ? args[3].integer(1) : 1;
    if (!src.bytes || channels < 1 || channels > 2) return -1;
    const size_t stride = 4 * size_t(channels);
    if (raw && src.bytes % stride) return -1;
    const int status = raw ? job.decode(src.bytes / stride, args[1].num(44100), channels,
        [&](size_t n, float* out) { return Encoded::read(&src, out, n * stride) / stride; },
        [&] { src.at = 0; return true; }) : job.file(src);
    if (status < 0) return status;
    // Codec and scratch are gone before publishing the new bank.
    const int id = storeSample(studio.bankForRestore(), std::move(job.pcm), job.kept,
                               sampleName(args[raw ? 2 : 1].str("SAMPLE")), raw && args[4].integer(0));
    studio.samplesChanged();
    return id;
}

std::set<int> mediaOfSong(const Json& song) {
    std::set<int> ids;
    const auto takes = [&ids](const Json& t) {
        auto add = [&](const Json& x) { if (int id = x["media"].integer(0); id > 0) ids.insert(id); };
        auto plugin = [&](const Json& p) {
            if (int id = p["frozenMediaId"].integer(); id > 0) ids.insert(id);
        };
        for (const auto& p : t["extPlugins"].items()) plugin(p);
        for (const auto& i : t["inserts"].items()) plugin(i["ext"]);
        add(t["freeze"]); add(t["bounce"]);
        for (const auto& c : t["bounce"]["clips"].items()) add(c);
        for (const Json* source : { &t, &t["bounce"] })
            for (const auto& comp : (*source)["comps"].items())
                for (const auto& lane : comp["lanes"].items()) add(lane);
        if (t["mode"].integer(0) == MODE_AUDIO)
            for (const auto& c : t["clips"].items()) if (c["media"].isNumber()) ids.insert(int(c["media"].integer(-1)));
        if (t["freeClips"].isArray())
            for (const auto& c : t["freeClips"].items()) if (c["media"].isNumber() && c["media"].integer(-1) > 0) ids.insert(int(c["media"].integer(-1)));
    };
    for (const auto& t : song["tracks"].items()) {
        takes(t);
        if (t["kindWas"].isObject()) takes(t["kindWas"]["AUDIO"]); // (the recordings it had, in the page's own song: Studio::pageSong)
    }
    for (const auto& c : song["cubes"].items()) if (c["media"].isNumber()) ids.insert(int(c["media"].integer(-1))); // (14.9)
    for (const auto& l : song["loops"].items())
        for (const char* key : {"media", "firstMedia", "latestMedia"})
            if (l[key].integer(0) > 0) ids.insert(l[key].integer(0));
    for (const char* key : { "media", "worn" }) if (const int id = song["tapeTable"]["tape"][key].integer(0); id > 0) ids.insert(id);
    return ids;
}

uint32_t mediaHash(const Media& m) {
    uint32_t h = 2166136261u;
    auto mix = [&h](uint32_t u) { h ^= u; h *= 16777619u; h ^= h >> 15; };
    if (m.take) { for (long f = 0; f < m.take->n; ++f) for (int k = 0; k < 2; ++k) { const float x = m.take->at(f, k); uint32_t u; std::memcpy(&u, &x, 4); mix(u); } mix(uint32_t(m.take->rate)); }
    if (m.cube) for (int16_t v : *m.cube) mix(uint16_t(v));
    return h;
}

bool decodeAudioFile(const uint8_t* b, size_t n, std::vector<float>& x, int& ch, double& rate) {
    if (b == nullptr) return false;
    if (!decodeWav(b, n, x, ch, rate) && !decodeAiff(b, n, x, ch, rate) &&
        !decodeFlac(b, n, x, ch, rate) && !decodeMp3(b, n, x, ch, rate)) {
        return false;
    }
    return ch > 0 && rate >= 1000 && rate <= 384000;
}

void resolveAudio(Song& s, const MediaStore& m, WarpPools* pools, SungStore* sung, long room) {
    SungStore local;
    if (!sung) sung=&local;
    sung->begin(room);
    for (int t = 0; t < s.nTracks; ++t) {
        Track& tr = s.tracks[size_t(t)];
        if (tr.free && tr.freeKind == FREE_AUDIO) {
            for (FreeClip& fc : tr.freeClips) {
                const Media* md = fc.media > 0 ? m.find(fc.media) : nullptr;
                fc.take = md != nullptr ? md->take : nullptr;
            }
        }
        if (tr.mode != MODE_AUDIO) { tr.clips.clear(); if (pools) (*pools)[size_t(t)] = nullptr; continue; }
        std::shared_ptr<std::vector<ClipWarp::Tempo>> tempo;
        if (!s.tempo.empty() && !s.curve.on()) {
            tempo = std::make_shared<std::vector<ClipWarp::Tempo>>();
            tempo->push_back({0, 0, 15 / s.bpm});
            for (auto [bar, bpm] : s.tempo) {
                const auto prev = tempo->back();
                const double at = 16. * bar;
                tempo->push_back({at, prev.seconds + (at - prev.at) * prev.speed, 15 / bpm});
            }
        }
        for (Clip& c : tr.clips) {
            const Media* md = m.find(c.media);
            c.take = md != nullptr ? md->take : nullptr;
            if (c.sung && c.take) {
                int slot=t*Track::maxClips+int(&c-tr.clips.data());
                sung->resolve(c,*md,slot);
            }
            resolveWarp(c);
            if (c.warp) {
                auto w = std::const_pointer_cast<ClipWarp>(c.warp);
                w->tempo = tempo;
            }
        }
        // Join on the playback copy only. A split must share the original
        // analysis windows, grain clock, source bounds and envelope.
        for (int pass = 0; pass < 2; ++pass) for (auto& a : tr.clips) while (a.warp && !a.mute && !a.sung && !a.fadeOut) {
            const auto& w = *a.warp;
            const double end = a.at + clipSteps(a, 15 / s.bpm);
            bool joined = false;
            for (auto& b : tr.clips) {
                if (&a == &b || !b.warp || b.mute || b.sung || b.fadeIn || a.media != b.media ||
                    a.gain != b.gain || a.lock != b.lock || (a.lock && a.bpm != b.bpm)) continue;
                const auto& z = *b.warp;
                if (w.rev != z.rev || w.mode != z.mode || w.pitch != z.pitch || w.envelope != z.envelope ||
                    w.grain != z.grain || w.flux != z.flux || w.seam != z.seam || w.curve != z.curve ||
                    w.curveIn != z.curveIn || w.curveOut != z.curveOut || w.gainEnv != z.gainEnv ||
                    w.marks != z.marks || w.hits != z.hits || w.cuts != z.cuts) continue;
                const double gap = w.freeRun && tempo ? w.seconds(b.at) - w.seconds(a.at) - w.q1 * a.loops : w.freeRun && s.curve.on() ?
                    (s.curve.at(b.at) - s.curve.at(a.at)) / (s.curve.perBpm() ? s.bpm : 1) - w.q1 * a.loops : b.at - end;
                if (std::fabs(gap) > 1e-7) continue;
                if (pass == 0) {
                    if (a.loops != 1 || b.loops != 1 ||
                        (w.rev ? b.from + b.playLen() != a.from : a.from + a.playLen() != b.from)) continue;
                    a.len = a.playLen() + b.playLen();
                    a.from = std::min(a.from, b.from);
                } else {
                    // After joining the two halves of a cut pass, restore
                    // its neighbours only for an explicitly split loop.
                    if (!w.splitLoop || !z.splitLoop || a.from != b.from || a.playLen() != b.playLen() ||
                        a.loops + b.loops > 64) continue;
                    a.loops += b.loops;
                }
                a.fadeOut = b.fadeOut;
                b.warp.reset();
                resolveWarp(a);
                std::const_pointer_cast<ClipWarp>(a.warp)->tempo = tempo;
                joined = true;
                break;
            }
            if (!joined) break;
        }
        tr.clips.erase(std::remove_if(tr.clips.begin(), tr.clips.end(),
            [](const Clip& c) { return c.take && !c.warp; }), tr.clips.end());
        if (pools == nullptr) continue;
        auto& p = (*pools)[size_t(t)];
        warpPoolFor(p, tr.clips, pools->rate);
        if (!p) continue;
        for (Clip& c : tr.clips) if (warpNeedsPool(c)) {
            auto w = std::const_pointer_cast<ClipWarp>(c.warp);
            w->pool = p;
            w->phase = t % 8; // independent of which other tracks are active
        }
    }
    if (pools) for (size_t t = size_t(s.nTracks); t < numTracks; ++t) (*pools)[t] = nullptr;
    sung->finish();
}

// ---- 14.9: cubes
double pitchOf(const float* x, size_t n, double rate, double expectHz) {
    if (x == nullptr || n < 64 || rate <= 0) return 0;
    const double lo = expectHz > 0 ? expectHz / 1.5 : 40, hi = expectHz > 0 ? expectHz * 1.5 : 2000;
    const long lagMin = std::max(2L, long(rate / hi)), lagMax = std::min(long(n / 2), long(rate / lo) + 1);
    if (lagMax <= lagMin || n < size_t(lagMax) + 2) return 0;
    const size_t w = std::min(n - size_t(lagMax) - 2, size_t(rate * 0.1) + size_t(lagMax)), L = size_t(lagMax) + 2;
    if (w < 32) return 0;
    double best = -1e300, bestLag = 0;
    // r[lag] = sum over i < w of x[i] x[i + lag], normalised by both windows' energies: the cross terms by FFT (the
    // window against itself and the lags after it, no wrap at N >= w + L), the energies by running sums
    size_t N = 1;
    while (N < w + L) N <<= 1;
    std::vector<std::complex<double>> A(N), Bf(N);
    for (size_t i = 0; i < w; ++i) A[i] = x[i];
    for (size_t i = 0; i < w + L && i < n; ++i) Bf[i] = x[i];
    const FftPlan plan(static_cast<int>(N));
    plan.run(A, false, false);
    plan.run(Bf, false, false);
    for (size_t k = 0; k < N; ++k) A[k] = std::conj(A[k]) * Bf[k];
    plan.run(A, true, false);
    double e0 = 0;
    for (size_t i = 0; i < w; ++i) e0 += double(x[i]) * double(x[i]);
    double e1 = e0; // (the window at lag 0, slid along: one sample in, one out)
    std::vector<double> r(L, 0);
    for (size_t lag = 0; lag < L; ++lag) {
        if (lag > 0) { const double out = x[lag - 1], in = x[lag + w - 1]; e1 += in * in - out * out; }
        r[lag] = A[lag].real() / double(N) / std::sqrt(e0 * std::max(e1, 0.0) + 1e-30);
    }
    // the first peak near the best (an octave up is preferred to an octave down when they are close)
    for (long lag = lagMin; lag <= lagMax; ++lag) if (r[size_t(lag)] > best) { best = r[size_t(lag)]; bestLag = double(lag); }
    for (long lag = lagMin; lag <= lagMax; ++lag)
        if (r[size_t(lag)] > 0.9 * best && r[size_t(lag)] >= r[size_t(lag - 1)] && r[size_t(lag)] >= r[size_t(lag + 1)]) { bestLag = double(lag); break; }
    const long L0 = long(bestLag);
    if (L0 > lagMin && L0 < lagMax) { // a parabola through the peak
        const double a = r[size_t(L0 - 1)], b = r[size_t(L0)], c = r[size_t(L0 + 1)], den = a - 2 * b + c;
        if (std::fabs(den) > 1e-12) bestLag = double(L0) + 0.5 * (a - c) / den;
    }
    return bestLag > 0 ? rate / bestLag : 0;
}

std::vector<float> cubeFrame(const float* x, size_t n, double rate, double f0, double t, int pts, double soft) {
    std::vector<float> out(size_t(pts), 0.f);
    if (x == nullptr || n < 8 || f0 <= 0 || pts < 64) return out;
    const int HM = pts / 2 - 1, NP = 4;
    const double P = rate / f0;
    const double start = std::max(0.0, std::min(t * rate, double(n) - NP * P - 40));
    // four periods resampled to NP * pts points (each period pts points), under a Hann window
    const size_t M = size_t(NP * pts);
    std::vector<std::complex<double>> s(M);
    for (size_t i = 0; i < M; ++i) {
        const double p = start + double(i) * P / pts;
        const long k = long(std::floor(p));
        const float f = float(p - double(k));
        auto at = [&](long j) { return j < 0 || size_t(j) >= n ? 0.f : x[size_t(j)]; };
        const double v = cubic(at(k - 1), at(k), at(k + 1), at(k + 2), f);
        s[i] = v * (0.5 - 0.5 * s88m::cos(2 * PI_A * double(i) / double(M)));
    }
    fftComplex(s, false, false);
    const int top = int(std::min({ double(HM), 20000 / f0, rate / 2 * 0.95 / f0 }));
    // the harmonics' magnitudes (every NP-th bin), one set of low-peak phases (a quadratic law) for every frame
    std::vector<std::complex<double>> fr(size_t(pts), 0);
    for (int h = 1; h <= HM && h <= top; ++h) {
        // (the size and the turn by the machine's own maths, not the platform's hypot, sine and cosine)
        const double m = s88m::hypot(s[size_t(h * NP)].real(), s[size_t(h * NP)].imag()) * (soft > 0 ? s88m::pow(double(h), -1.1 * soft) : 1.0), ph = -PI_A * double(h) * double(h) / HM;
        fr[size_t(h)] = std::complex<double>(m * s88m::cos(ph), m * s88m::sin(ph));
        fr[size_t(pts - h)] = std::conj(fr[size_t(h)]);
    }
    fftComplex(fr, true, false);
    double mx = 0;
    for (int i = 0; i < pts; ++i) mx = std::max(mx, std::fabs(fr[size_t(i)].real()));
    for (int i = 0; i < pts; ++i) out[size_t(i)] = mx > 0 ? float(fr[size_t(i)].real() * 0.95 / mx) : 0.f;
    return out;
}

std::vector<int16_t> cubePcm(const std::vector<std::vector<float>>& frames) {
    std::vector<int16_t> out;
    for (const auto& f : frames) for (float v : f) out.push_back(q16(v));
    return out;
}

WaveSet cubeSet(const Media& m, const std::string& name) {
    if (m.kind != MEDIA_CUBE || !m.cube) return {};
    return cubeWaveSet(name, "CUBE", m.pts, m.dims, *m.cube);
}

} // namespace s88
