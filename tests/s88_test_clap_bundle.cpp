// Self-contained multi-plug-in CLAP test bundle built for s88host.
// Exposes 3 distinct plug-ins in a single bundle (no installed Mac plug-ins needed):
//   1. test.s88.bundle.gain  (effect, 0 latency, arbitrary-size state blob support)
//   2. test.s88.bundle.synth (instrument, MIDI sine synth)
//   3. test.s88.bundle.delay (effect, 256-sample fixed latency)
#include <clap/clap.h>
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <vector>

namespace {

enum class Kind : int { Gain = 0, Synth = 1, Delay = 2 };

struct TestPlug {
    clap_plugin_t plugin {};
    const clap_host_t* host = nullptr;
    Kind kind = Kind::Gain;
    double sr = 48000.0;
    float p0 = 0.5f; // gain (0..1 -> 0..2x)
    float p1 = 0.5f; // brightness / misc
    bool offline = false;
    std::vector<uint8_t> opaqueState;
    // Synth voice
    bool noteOn = false;
    int note = 60;
    float vel = 0.f;
    double phase = 0.0;
    // Delay line (256 samples)
    static constexpr int kDelay = 256;
    float ringL[kDelay] {};
    float ringR[kDelay] {};
    int wr = 0;
};

static const char* kFxFeatures[] = { CLAP_PLUGIN_FEATURE_AUDIO_EFFECT, CLAP_PLUGIN_FEATURE_STEREO, nullptr };
static const char* kInstFeatures[] = { CLAP_PLUGIN_FEATURE_INSTRUMENT, CLAP_PLUGIN_FEATURE_SYNTHESIZER, CLAP_PLUGIN_FEATURE_STEREO, nullptr };

static const clap_plugin_descriptor_t kDescs[3] = {
    { CLAP_VERSION_INIT, "test.s88.bundle.gain", "Test Bundle Gain", "S88Test", "", "", "", "1.0", "Multi-plugin gain", kFxFeatures },
    { CLAP_VERSION_INIT, "test.s88.bundle.synth", "Test Bundle Synth", "S88Test", "", "", "", "1.0", "Multi-plugin synth", kInstFeatures },
    { CLAP_VERSION_INIT, "test.s88.bundle.delay", "Test Bundle Delay", "S88Test", "", "", "", "1.0", "Multi-plugin delay", kFxFeatures },
};

static TestPlug* selfOf(const clap_plugin_t* p) { return static_cast<TestPlug*>(p->plugin_data); }

static uint32_t portCount(const clap_plugin_t* p, bool isInput) {
    return (selfOf(p)->kind == Kind::Synth && isInput) ? 0u : 1u;
}
static bool portGet(const clap_plugin_t* p, uint32_t idx, bool isInput, clap_audio_port_info_t* info) {
    if (idx > 0 || (selfOf(p)->kind == Kind::Synth && isInput)) return false;
    std::memset(info, 0, sizeof(*info));
    info->id = isInput ? 1 : 2;
    std::snprintf(info->name, sizeof(info->name), "%s", isInput ? "In" : "Out");
    info->channel_count = 2;
    info->flags = CLAP_AUDIO_PORT_IS_MAIN;
    info->port_type = CLAP_PORT_STEREO;
    return true;
}
static const clap_plugin_audio_ports_t kAudioPorts { portCount, portGet };

static uint32_t notePortCount(const clap_plugin_t* p, bool isInput) {
    return (selfOf(p)->kind == Kind::Synth && isInput) ? 1u : 0u;
}
static bool notePortGet(const clap_plugin_t* p, uint32_t idx, bool isInput, clap_note_port_info_t* info) {
    if (idx > 0 || !isInput || selfOf(p)->kind != Kind::Synth) return false;
    std::memset(info, 0, sizeof(*info));
    info->id = 1;
    info->supported_dialects = CLAP_NOTE_DIALECT_MIDI;
    info->preferred_dialect = CLAP_NOTE_DIALECT_MIDI;
    std::snprintf(info->name, sizeof(info->name), "MIDI In");
    return true;
}
static const clap_plugin_note_ports_t kNotePorts { notePortCount, notePortGet };

static uint32_t latencyGet(const clap_plugin_t* p) {
    return selfOf(p)->kind == Kind::Delay ? uint32_t(TestPlug::kDelay) : 0u;
}
static const clap_plugin_latency_t kLatency { latencyGet };

static bool renderHasHardRealtime(const clap_plugin_t*) { return false; }
static bool renderSet(const clap_plugin_t* p, clap_plugin_render_mode mode) {
    selfOf(p)->offline = (mode == CLAP_RENDER_OFFLINE);
    return true;
}
static const clap_plugin_render_t kRender { renderHasHardRealtime, renderSet };

static uint32_t paramCount(const clap_plugin_t*) { return 3; }
static bool paramInfo(const clap_plugin_t*, uint32_t idx, clap_param_info_t* info) {
    if (idx >= 3) return false;
    std::memset(info, 0, sizeof(*info));
    info->id = idx;
    info->flags = idx < 2 ? CLAP_PARAM_IS_AUTOMATABLE : CLAP_PARAM_IS_READONLY;
    std::snprintf(info->name, sizeof(info->name), "%s", idx == 0 ? "Gain" : (idx == 1 ? "Tone" : "Offline"));
    info->min_value = 0.0;
    info->max_value = 1.0;
    info->default_value = idx < 2 ? 0.5 : 0.0;
    return true;
}
static bool paramValue(const clap_plugin_t* p, clap_id id, double* out) {
    auto* s = selfOf(p);
    if (id == 0) { *out = s->p0; return true; }
    if (id == 1) { *out = s->p1; return true; }
    if (id == 2) { *out = s->offline ? 1.0 : 0.0; return true; }
    return false;
}
static bool paramValueToText(const clap_plugin_t*, clap_id, double val, char* buf, uint32_t sz) {
    std::snprintf(buf, sz, "%.2f", val);
    return true;
}
static bool paramTextToValue(const clap_plugin_t*, clap_id, const char*, double*) { return false; }
static void paramFlush(const clap_plugin_t* p, const clap_input_events_t* in, const clap_output_events_t*) {
    auto* s = selfOf(p);
    if (!in) return;
    const uint32_t n = in->size(in);
    for (uint32_t i = 0; i < n; ++i) {
        const auto* h = in->get(in, i);
        if (h && h->space_id == CLAP_CORE_EVENT_SPACE_ID && h->type == CLAP_EVENT_PARAM_VALUE) {
            const auto* ev = reinterpret_cast<const clap_event_param_value_t*>(h);
            if (ev->param_id == 0) s->p0 = float(std::clamp(ev->value, 0.0, 1.0));
            else if (ev->param_id == 1) s->p1 = float(std::clamp(ev->value, 0.0, 1.0));
        }
    }
}
static const clap_plugin_params_t kParams { paramCount, paramInfo, paramValue, paramValueToText, paramTextToValue, paramFlush };

static bool stateSave(const clap_plugin_t* p, const clap_ostream_t* stream) {
    auto* s = selfOf(p);
    if (!s->opaqueState.empty()) {
        size_t sent = 0;
        while (sent < s->opaqueState.size()) {
            const int64_t w = stream->write(stream, s->opaqueState.data() + sent, s->opaqueState.size() - sent);
            if (w <= 0) return false;
            sent += size_t(w);
        }
        return true;
    }
    float vals[2] = { s->p0, s->p1 };
    return stream->write(stream, vals, sizeof(vals)) == int64_t(sizeof(vals));
}
static bool stateLoad(const clap_plugin_t* p, const clap_istream_t* stream) {
    auto* s = selfOf(p);
    std::vector<uint8_t> buf;
    uint8_t chunk[65536];
    for (;;) {
        const int64_t r = stream->read(stream, chunk, sizeof(chunk));
        if (r < 0) return false;
        if (r == 0) break;
        buf.insert(buf.end(), chunk, chunk + r);
    }
    if (buf.size() == 8) {
        s->opaqueState.clear();
        std::memcpy(&s->p0, buf.data(), 4);
        std::memcpy(&s->p1, buf.data() + 4, 4);
        return true;
    }
    if (buf.size() > 8) {
        s->opaqueState = std::move(buf);
        return true;
    }
    return false;
}
static const clap_plugin_state_t kState { stateSave, stateLoad };

static bool plugInit(const clap_plugin_t*) { return true; }
static void plugDestroy(const clap_plugin_t* p) { delete selfOf(p); }
static bool plugActivate(const clap_plugin_t* p, double sr, uint32_t, uint32_t) {
    auto* s = selfOf(p);
    s->sr = sr > 0.0 ? sr : 48000.0;
    std::memset(s->ringL, 0, sizeof(s->ringL));
    std::memset(s->ringR, 0, sizeof(s->ringR));
    s->wr = 0;
    return true;
}
static void plugDeactivate(const clap_plugin_t*) {}
static bool plugStartProcessing(const clap_plugin_t*) { return true; }
static void plugStopProcessing(const clap_plugin_t*) {}
static void plugReset(const clap_plugin_t* p) {
    auto* s = selfOf(p);
    s->noteOn = false;
    s->phase = 0.0;
    std::memset(s->ringL, 0, sizeof(s->ringL));
    std::memset(s->ringR, 0, sizeof(s->ringR));
    s->wr = 0;
}
static clap_process_status plugProcess(const clap_plugin_t* p, const clap_process_t* pr) {
    auto* s = selfOf(p);
    if (pr->in_events) {
        const uint32_t ne = pr->in_events->size(pr->in_events);
        for (uint32_t i = 0; i < ne; ++i) {
            const auto* h = pr->in_events->get(pr->in_events, i);
            if (!h || h->space_id != CLAP_CORE_EVENT_SPACE_ID) continue;
            if (h->type == CLAP_EVENT_PARAM_VALUE) {
                const auto* ev = reinterpret_cast<const clap_event_param_value_t*>(h);
                if (ev->param_id == 0) s->p0 = float(std::clamp(ev->value, 0.0, 1.0));
                else if (ev->param_id == 1) s->p1 = float(std::clamp(ev->value, 0.0, 1.0));
            } else if (h->type == CLAP_EVENT_MIDI) {
                const auto* me = reinterpret_cast<const clap_event_midi_t*>(h);
                const uint8_t st = me->data[0] & 0xF0;
                if (st == 0x90 && me->data[2] > 0) { s->noteOn = true; s->note = me->data[1] & 127; s->vel = me->data[2] / 127.f; }
                else if (st == 0x80 || (st == 0x90 && me->data[2] == 0)) { s->noteOn = false; }
            }
        }
    }
    const uint32_t n = pr->frames_count;
    float* outL = pr->audio_outputs_count > 0 ? pr->audio_outputs[0].data32[0] : nullptr;
    float* outR = pr->audio_outputs_count > 0 ? pr->audio_outputs[0].data32[1] : nullptr;
    const float* inL = pr->audio_inputs_count > 0 ? pr->audio_inputs[0].data32[0] : nullptr;
    const float* inR = pr->audio_inputs_count > 0 ? pr->audio_inputs[0].data32[1] : nullptr;
    if (!outL || !outR) return CLAP_PROCESS_CONTINUE;
    const float gain = s->p0 * 2.f;
    if (s->kind == Kind::Gain) {
        for (uint32_t i = 0; i < n; ++i) {
            outL[i] = (inL ? inL[i] : 0.f) * gain;
            outR[i] = (inR ? inR[i] : 0.f) * gain;
        }
    } else if (s->kind == Kind::Delay) {
        for (uint32_t i = 0; i < n; ++i) {
            const float xL = inL ? inL[i] : 0.f;
            const float xR = inR ? inR[i] : 0.f;
            outL[i] = s->ringL[s->wr] * gain;
            outR[i] = s->ringR[s->wr] * gain;
            s->ringL[s->wr] = xL;
            s->ringR[s->wr] = xR;
            s->wr = (s->wr + 1) % TestPlug::kDelay;
        }
    } else {
        const double hz = 440.0 * std::pow(2.0, (double(s->note) - 69.0) / 12.0);
        for (uint32_t i = 0; i < n; ++i) {
            float y = 0.f;
            if (s->noteOn) {
                y = std::sin(float(s->phase * 6.28318530717958647692)) * s->vel * 0.25f * gain;
                s->phase += hz / s->sr;
                if (s->phase >= 1.0) s->phase -= 1.0;
            }
            outL[i] = outR[i] = y;
        }
    }
    return CLAP_PROCESS_CONTINUE;
}
static const void* plugGetExt(const clap_plugin_t* p, const char* id) {
    if (std::strcmp(id, CLAP_EXT_AUDIO_PORTS) == 0) return &kAudioPorts;
    if (std::strcmp(id, CLAP_EXT_NOTE_PORTS) == 0) return &kNotePorts;
    if (std::strcmp(id, CLAP_EXT_PARAMS) == 0) return &kParams;
    if (std::strcmp(id, CLAP_EXT_STATE) == 0) return &kState;
    if (std::strcmp(id, CLAP_EXT_RENDER) == 0) return &kRender;
    if (std::strcmp(id, CLAP_EXT_LATENCY) == 0 && selfOf(p)->kind == Kind::Delay) return &kLatency;
    return nullptr;
}
static void plugOnMainThread(const clap_plugin_t*) {}

static uint32_t facCount(const clap_plugin_factory_t*) { return 3; }
static const clap_plugin_descriptor_t* facDesc(const clap_plugin_factory_t*, uint32_t idx) {
    return idx < 3 ? &kDescs[idx] : nullptr;
}
static const clap_plugin_t* facCreate(const clap_plugin_factory_t*, const clap_host_t* host, const char* pluginId) {
    for (int i = 0; i < 3; ++i) {
        if (std::strcmp(kDescs[i].id, pluginId) == 0) {
            auto* s = new TestPlug();
            s->host = host;
            s->kind = static_cast<Kind>(i);
            s->plugin = { &kDescs[i], s, plugInit, plugDestroy, plugActivate, plugDeactivate,
                          plugStartProcessing, plugStopProcessing, plugReset, plugProcess, plugGetExt, plugOnMainThread };
            return &s->plugin;
        }
    }
    return nullptr;
}
static const clap_plugin_factory_t kFactory { facCount, facDesc, facCreate };

// (a plug-in may print what it likes: it must not spoil the answer of a scan)
static bool entryInit(const char*) { std::puts("[bundle] hello from a plug-in"); return true; }
static void entryDeinit() {}
static const void* entryGetFactory(const char* id) {
    return std::strcmp(id, CLAP_PLUGIN_FACTORY_ID) == 0 ? &kFactory : nullptr;
}

} // namespace

extern "C" CLAP_EXPORT const clap_plugin_entry_t clap_entry = {
    CLAP_VERSION_INIT, entryInit, entryDeinit, entryGetFactory,
};
