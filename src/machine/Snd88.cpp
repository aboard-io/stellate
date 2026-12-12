#include "Snd88.h"
#include "Io88.h"
#include "Studio.h"
#include <SDL3/SDL.h>
#include <algorithm>
#include <chrono>
#include <cmath>

namespace s88m {

int64_t steadyNs() { return std::chrono::duration_cast<std::chrono::nanoseconds>(std::chrono::steady_clock::now().time_since_epoch()).count(); }

Snd88::Snd88(s88::Studio& s, MidiRing& m, MidiOut88& o) : Device("ISD-88"), studio(s), midi(m), out(o) {
    L.assign(kBlock, 0.f);
    R.assign(kBlock, 0.f);
    inter.assign(2 * kBlock, 0.f);
    inL.assign(kBlock, 0.f);
    inR.assign(kBlock, 0.f);
    inInter.assign(2 * kBlock, 0.f);
    events.reserve(256);
}
Snd88::~Snd88() { closeLive(); finishWav(); }

void Snd88::reset() { Device::reset(); resetStats(); rendered = 0; }

// n <= kBlock frames, interleaved stereo; MIDI that came in since the last block plays at its start. The block's MIDI
// out goes to the IO-88 (MidiOut88), each message at the time its frame is heard (heardNs: the block's first frame)
void Snd88::render(float* dst, int n, int64_t heardNs) {
    events.clear();
    uint32_t m;
    while (events.size() < 256 && midi.pop(m)) events.push_back({ 0, uint8_t(m), uint8_t(m >> 8), uint8_t(m >> 16) });
    const bool heard = in.pull(inL.data(), inR.data(), n); // the input device's frames for this block (off: none)
    studio.engine().setInput(heard ? inL.data() : nullptr, heard ? inR.data() : nullptr);
    s88::Engine& e = studio.engine();
    e.process(L.data(), R.data(), nullptr, n, events.data(), int(events.size()));
    for (int i = 0; i < n; ++i) { dst[2 * i] = L[size_t(i)]; dst[2 * i + 1] = R[size_t(i)]; }
    const s88::Engine::MidiOut* ev = nullptr;
    const int k = e.midiOut(ev);
    if (k > 0) {
        int off[4];
        for (int p = 0; p < 4; ++p) off[p] = e.outOffsetMs[p].load(std::memory_order_relaxed);
        out.block(ev, k, heardNs, kRate, off);
    }
}

void Snd88::pull(void* self, SDL_AudioStream* s, int additional, int) {
    auto* me = static_cast<Snd88*>(self);
    int want = additional / int(2 * sizeof(float));
    // when this callback's first frame is heard: what waits in the stream and the device's own buffer ahead of it
    int devFrames = 0;
    SDL_AudioSpec got {};
    if (!SDL_GetAudioDeviceFormat(SDL_GetAudioStreamDevice(s), &got, &devFrames)) devFrames = 0;
    const int queued = std::max(0, SDL_GetAudioStreamQueued(s)) / int(2 * sizeof(float));
    int64_t heard = steadyNs() + int64_t(double(queued + std::max(0, devFrames)) * 1e9 / kRate);
    while (want > 0) {
        const int n = std::min(want, int(kBlock));
        me->render(me->inter.data(), n, heard);
        heard += int64_t(double(n) * 1e9 / kRate);
        SDL_PutAudioStreamData(s, me->inter.data(), n * int(2 * sizeof(float)));
        want -= n;
    }
}

bool Snd88::openLive() {
    if (stream) return true;
    SDL_SetHint(SDL_HINT_AUDIO_DEVICE_SAMPLE_FRAMES, "256");
    const SDL_AudioSpec spec { SDL_AUDIO_F32, 2, kRate };
    stream = SDL_OpenAudioDeviceStream(SDL_AUDIO_DEVICE_DEFAULT_PLAYBACK, &spec, &Snd88::pull, this);
    if (!stream) { SDL_Log("STELLATE 88: no audio: %s", SDL_GetError()); return false; }
    SDL_ResumeAudioStreamDevice(stream);
    return true;
}

void Snd88::closeLive() {
    input(false);
    if (stream) { SDL_DestroyAudioStream(stream); stream = nullptr; }
}

// the input device's thread: SDL has new frames in the stream (already at the chips' rate, stereo, float)
void Snd88::push(void* self, SDL_AudioStream* s, int, int) {
    auto* me = static_cast<Snd88*>(self);
    for (;;) {
        const int got = SDL_GetAudioStreamData(s, me->inInter.data(), int(me->inInter.size() * sizeof(float)));
        if (got <= 0) break;
        me->in.push(me->inInter.data(), got / int(2 * sizeof(float)), 2);
    }
}

// the default recording device, opened the first time it is wanted (the system asks the person then) and let go
// when it is not. In machine time (headless) there is no device: false, and DMAOS says there is no input here
bool Snd88::input(bool on) {
    if (!on) {
        in.stop();
        if (inStream) { SDL_DestroyAudioStream(inStream); inStream = nullptr; }
        return false;
    }
    if (inStream) return true;
    if (!live()) return false;
    const SDL_AudioSpec spec { SDL_AUDIO_F32, 2, kRate };
    inStream = SDL_OpenAudioDeviceStream(SDL_AUDIO_DEVICE_DEFAULT_RECORDING, &spec, &Snd88::push, this);
    if (!inStream) { SDL_Log("STELLATE 88: no audio input: %s", SDL_GetError()); return false; }
    in.start();
    SDL_ResumeAudioStreamDevice(inStream);
    // (61.5) the round trip the looper records earlier by: the two devices' buffers, as SDL reports them
    SDL_AudioSpec got {};
    int outFrames = 0, inFrames = 0;
    if (!SDL_GetAudioDeviceFormat(SDL_GetAudioStreamDevice(stream), &got, &outFrames)) outFrames = 0;
    if (!SDL_GetAudioDeviceFormat(SDL_GetAudioStreamDevice(inStream), &got, &inFrames)) inFrames = 0;
    studio.engine().ioLatency = std::max(0, outFrames) + std::max(0, inFrames);
    return true;
}

void Snd88::runUntil(Time t) {
    if (!live()) { // machine time: exactly the frames up to t
        const int64_t want = (t * kRate) / kSecond;
        while (rendered < want) {
            const int n = int(std::min<int64_t>(want - rendered, kBlock));
            render(inter.data(), n, int64_t(double(rendered) * 1e9 / kRate)); // (machine time: no destination hears it)
            for (int i = 0; i < 2 * n; ++i) { const double v = inter[size_t(i)]; sumSquares += v * v; peak = std::max(peak, std::abs(v)); }
            if (wav) {
                for (int i = 0; i < 2 * n; ++i) { const int16_t v = int16_t(std::lround(std::clamp(inter[size_t(i)], -1.f, 1.f) * 32767)); std::fwrite(&v, 2, 1, wav); }
                wavFrames += n;
            }
            frames += n;
            rendered += n;
        }
    }
    clock = t;
}

static void put32(std::FILE* f, uint32_t v) { for (int k = 0; k < 4; ++k) std::fputc(int(v >> (8 * k)) & 255, f); }
static void put16(std::FILE* f, uint16_t v) { std::fputc(v & 255, f); std::fputc(v >> 8, f); }

bool Snd88::recordWav(const std::string& path) {
    finishWav();
    wav = std::fopen(path.c_str(), "wb");
    if (!wav) return false;
    std::fwrite("RIFF\0\0\0\0WAVEfmt ", 1, 16, wav);
    put32(wav, 16); put16(wav, 1); put16(wav, 2); put32(wav, kRate); put32(wav, kRate * 4); put16(wav, 4); put16(wav, 16);
    std::fwrite("data\0\0\0\0", 1, 8, wav);
    wavFrames = 0;
    return true;
}

void Snd88::finishWav() {
    if (!wav) return;
    const uint32_t bytes = uint32_t(wavFrames * 4);
    std::fseek(wav, 4, SEEK_SET); put32(wav, 36 + bytes);
    std::fseek(wav, 40, SEEK_SET); put32(wav, bytes);
    std::fclose(wav);
    wav = nullptr;
}

} // namespace s88m
