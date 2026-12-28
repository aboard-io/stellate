#include "ClapHost.h"
#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstring>

#if defined(__unix__) || defined(__APPLE__)
#include <dlfcn.h>
#include <sys/stat.h>
#define S88_HAS_DLOPEN 1
#else
#define S88_HAS_DLOPEN 0
#endif

namespace s88::host::clap {

namespace {

std::string resolveClapBinary(const std::string& bundlePath) {
#if defined(__APPLE__)
    struct stat st {};
    if (::stat(bundlePath.c_str(), &st) == 0 && S_ISDIR(st.st_mode)) {
        const size_t slash = bundlePath.find_last_of('/');
        std::string name = slash == std::string::npos ? bundlePath : bundlePath.substr(slash + 1);
        const size_t dot = name.rfind(".clap");
        if (dot != std::string::npos) name = name.substr(0, dot);
        const std::string macosBin = bundlePath + "/Contents/MacOS/" + name;
        if (::stat(macosBin.c_str(), &st) == 0 && S_ISREG(st.st_mode)) return macosBin;
    }
#endif
    return bundlePath;
}

bool hasFeature(const char* const* features, const char* needle) {
    if (!features || !needle) return false;
    for (int i = 0; features[i] != nullptr && i < 32; ++i) {
        if (std::strcmp(features[i], needle) == 0) return true;
    }
    return false;
}

const void* hostGetExtension(const clap_host_t*, const char*) { return nullptr; }
void hostRequestRestart(const clap_host_t*) {}
void hostRequestProcess(const clap_host_t*) {}
void hostRequestCallback(const clap_host_t*) {}

struct EventListCtx {
    std::vector<clap_event_midi_t> midi;
    std::vector<clap_event_param_value_t> params;
    std::vector<const clap_event_header_t*> order;
};

uint32_t inEventsSize(const clap_input_events_t* list) {
    auto* c = static_cast<const EventListCtx*>(list->ctx);
    return uint32_t(c->order.size());
}

const clap_event_header_t* inEventsGet(const clap_input_events_t* list, uint32_t idx) {
    auto* c = static_cast<const EventListCtx*>(list->ctx);
    return idx < c->order.size() ? c->order[idx] : nullptr;
}

bool outEventsTryPush(const clap_output_events_t*, const clap_event_header_t*) { return true; }

struct VecOutStream {
    std::vector<uint8_t>* bytes;
};

int64_t ostreamWrite(const clap_ostream_t* s, const void* buf, uint64_t size) {
    auto* ctx = static_cast<VecOutStream*>(s->ctx);
    if (!ctx || !ctx->bytes || !buf) return -1;
    const auto* p = static_cast<const uint8_t*>(buf);
    ctx->bytes->insert(ctx->bytes->end(), p, p + size);
    return int64_t(size);
}

struct VecInStream {
    const std::vector<uint8_t>* bytes;
    size_t pos = 0;
};

int64_t istreamRead(const clap_istream_t* s, void* buf, uint64_t size) {
    auto* ctx = static_cast<VecInStream*>(s->ctx);
    if (!ctx || !ctx->bytes || !buf) return -1;
    const size_t avail = ctx->bytes->size() - ctx->pos;
    const size_t take = std::min(avail, size_t(size));
    if (take > 0) {
        std::memcpy(buf, ctx->bytes->data() + ctx->pos, take);
        ctx->pos += take;
    }
    return int64_t(take);
}

class ClapPluginInstance final : public ExternalPluginInstance {
public:
    ClapPluginInstance(void* handle, const clap_plugin_entry_t* entry,
                       const clap_plugin_t* plugin, PluginSlotSpec spec)
        : dlHandle(handle), entry(entry), plugin(plugin), info(std::move(spec)) {
        if (plugin && plugin->get_extension) {
            paramsExt = static_cast<const clap_plugin_params_t*>(plugin->get_extension(plugin, "clap.params"));
            latencyExt = static_cast<const clap_plugin_latency_t*>(plugin->get_extension(plugin, "clap.latency"));
            stateExt = static_cast<const clap_plugin_state_t*>(plugin->get_extension(plugin, "clap.state"));
            audioPortsExt = static_cast<const clap_plugin_audio_ports_t*>(plugin->get_extension(plugin, "clap.audio-ports"));
        }
        if (paramsExt && paramsExt->count && paramsExt->get_info) {
            const uint32_t cnt = std::min<uint32_t>(paramsExt->count(plugin), 128u);
            paramCache.reserve(cnt);
            for (uint32_t i = 0; i < cnt; ++i) {
                clap_param_info_t pi {};
                if (paramsExt->get_info(plugin, i, &pi)) {
                    PluginParamDesc d;
                    d.id = pi.id;
                    d.name = pi.name;
                    d.minVal = float(pi.min_value);
                    d.maxVal = float(pi.max_value);
                    d.defVal = float(pi.default_value);
                    d.value = d.defVal;
                    paramCache.push_back(std::move(d));
                }
            }
            set = std::make_unique<Set[]>(paramCache.size());
            for (size_t i = 0; i < paramCache.size(); ++i) set[i].value = paramCache[i].defVal;
            for (size_t i = 0; i < paramCache.size() && i < kMaxPluginMacros; ++i) {
                info.macroNames[i] = paramCache[i].name;
            }
        }
        info.state = PluginState::Live;
    }

    ~ClapPluginInstance() override {
        if (plugin) {
            if (processing && plugin->stop_processing) plugin->stop_processing(plugin);
            if (activated && plugin->deactivate) plugin->deactivate(plugin);
            if (plugin->destroy) plugin->destroy(plugin);
            plugin = nullptr;
        }
        if (entry && entry->deinit) entry->deinit();
#if S88_HAS_DLOPEN
        if (dlHandle) ::dlclose(dlHandle);
#endif
    }

    const PluginSlotSpec& spec() const override { return info; }

    void prepare(double sampleRate, int maxBlock) override {
        if (!plugin) return;
        const uint32_t bs = uint32_t(std::clamp(maxBlock, 16, 8192));
        if (processing && plugin->stop_processing) { plugin->stop_processing(plugin); processing = false; }
        if (activated && plugin->deactivate) { plugin->deactivate(plugin); activated = false; }
        if (plugin->activate && plugin->activate(plugin, sampleRate, 1, bs)) {
            activated = true;
            if (plugin->start_processing && plugin->start_processing(plugin)) processing = true;
        }
        info.reportedLatencySamples = latencySamples();
        const int inPorts = audioPortsExt && audioPortsExt->count ? int(audioPortsExt->count(plugin, true)) : 1;
        const int outPorts = audioPortsExt && audioPortsExt->count ? int(audioPortsExt->count(plugin, false)) : 1;
        hasAudioIn = inPorts > 0;
        hasAudioOut = outPorts > 0;
        inScratch[0].assign(bs, 0.f);
        inScratch[1].assign(bs, 0.f);
        events.midi.reserve(maxMidi);
        events.params.reserve(maxParams);
        events.order.reserve(maxMidi + maxParams);
    }

    void reset() override {
        if (plugin && plugin->reset) plugin->reset(plugin);
    }

    bool finish(const ExternalBlock& b) override {
        if (!plugin || !plugin->process || !activated || b.frames <= 0) return false;
        const uint32_t frames = uint32_t(b.frames);
        events.midi.clear();
        events.params.clear();
        events.order.clear();
        const auto at = [&](int offset) { return std::min(uint32_t(std::max(0, offset - b.base)), frames - 1); };
        // (each at most as many as there is room for, so that nothing is allocated here)
        for (size_t i = 0; i < paramCache.size(); ++i)
            if (set[i].waits.exchange(false, std::memory_order_acquire)) paramEvent(i, set[i].value.load(std::memory_order_relaxed), 0);
        for (int i = 0; i < b.numParams && events.params.size() < maxParams; ++i)
            if (const size_t k = placeOf(b.params[i].id); k < paramCache.size()) {
                set[k].value.store(plain(k, b.params[i].value), std::memory_order_relaxed);
                paramEvent(k, plain(k, b.params[i].value), at(b.params[i].offset));
            }
        for (int i = 0; i < std::min(b.numMidi, int(maxMidi)); ++i) {
            const ExternalMidiMsg& m = b.midi[i];
            clap_event_midi_t em {};
            em.header = { uint32_t(sizeof em), at(m.offset), CLAP_CORE_EVENT_SPACE_ID, CLAP_EVENT_MIDI, 0 };
            em.data[0] = m.status;
            em.data[1] = m.d1;
            em.data[2] = m.d2;
            events.midi.push_back(em);
        }
        // both lists are in order already: one from them, a setting before a note of the same moment
        for (size_t p = 0, m = 0; p < events.params.size() || m < events.midi.size();) {
            const bool setting = m == events.midi.size() || (p < events.params.size() && events.params[p].header.time <= events.midi[m].header.time);
            events.order.push_back(setting ? &events.params[p++].header : &events.midi[m++].header);
        }
        clap_input_events_t inEv { &events, inEventsSize, inEventsGet };
        clap_output_events_t outEv { nullptr, outEventsTryPush };

        float* inPtrs[2] = { inScratch[0].data(), inScratch[1].data() }; // (its own to write in, if it likes)
        for (int c = 0; c < 2; ++c) {
            if (b.in[c] != nullptr) std::copy_n(b.in[c], b.frames, inPtrs[c]);
            else std::fill_n(inPtrs[c], b.frames, 0.f);
        }
        float* outPtrs[2] = { b.out[0], b.out[1] };
        clap_audio_buffer_t inBuf { inPtrs, nullptr, 2, 0, 0 };
        clap_audio_buffer_t outBuf { outPtrs, nullptr, 2, 0, 0 };
        clap_process_t proc {};
        proc.steady_time = steadyTime;
        proc.frames_count = frames;
        proc.audio_inputs = hasAudioIn ? &inBuf : nullptr;
        proc.audio_inputs_count = hasAudioIn ? 1u : 0u;
        proc.audio_outputs = hasAudioOut ? &outBuf : nullptr;
        proc.audio_outputs_count = hasAudioOut ? 1u : 0u;
        proc.in_events = &inEv;
        proc.out_events = &outEv;
        if (!hasAudioOut) for (float* x : outPtrs) std::fill_n(x, b.frames, 0.f);
        plugin->process(plugin, &proc);
        steadyTime += b.frames;
        return true;
    }

    int latencySamples() const override {
        if (plugin && latencyExt && latencyExt->get) return int(latencyExt->get(plugin));
        return info.reportedLatencySamples;
    }

    bool setParam(uint32_t id, float normalized01) override {
        const size_t k = placeOf(id);
        if (k >= paramCache.size()) return false;
        set[k].value.store(plain(k, normalized01), std::memory_order_relaxed);
        set[k].waits.store(true, std::memory_order_release); // (it goes with the next block: the last word is the last)
        return true;
    }

    float getParam(uint32_t id) const override {
        const size_t k = placeOf(id);
        if (k >= paramCache.size()) return 0.f;
        double v = double(set[k].value.load(std::memory_order_relaxed));
        if (!set[k].waits && plugin && paramsExt && paramsExt->get_value) paramsExt->get_value(plugin, id, &v);
        const double lo = double(paramCache[k].minVal), span = std::max(1e-9, double(paramCache[k].maxVal) - lo);
        return float(std::clamp((v - lo) / span, 0.0, 1.0));
    }

    bool keeps() const override { return stateExt != nullptr && stateExt->save != nullptr; }
    bool getState(std::vector<uint8_t>& out) const override {
        out.clear();
        if (!plugin || !stateExt || !stateExt->save) return false;
        VecOutStream ctx { &out };
        clap_ostream_t os { &ctx, ostreamWrite };
        return stateExt->save(plugin, &os);
    }

    bool setState(const std::vector<uint8_t>& data) override {
        if (!plugin || !stateExt || !stateExt->load) return false;
        VecInStream ctx { &data, 0 };
        clap_istream_t is { &ctx, istreamRead };
        return stateExt->load(plugin, &is);
    }

    std::vector<PluginParamDesc> parameters() const override {
        auto list = paramCache;
        for (auto& d : list) d.value = getParam(d.id);
        return list;
    }

private:
    static constexpr size_t maxMidi = 1024, maxParams = 512;
    size_t placeOf(uint32_t id) const {
        size_t k = 0;
        while (k < paramCache.size() && paramCache[k].id != id) ++k;
        return k;
    }
    float plain(size_t k, float normalized01) const { return paramCache[k].minVal + std::clamp(normalized01, 0.f, 1.f) * (paramCache[k].maxVal - paramCache[k].minVal); }
    void paramEvent(size_t k, float value, uint32_t time) {
        clap_event_param_value_t ev {};
        ev.header = { uint32_t(sizeof ev), time, CLAP_CORE_EVENT_SPACE_ID, CLAP_EVENT_PARAM_VALUE, 0 };
        ev.param_id = paramCache[k].id;
        ev.value = double(value);
        events.params.push_back(ev);
    }

    void* dlHandle = nullptr;
    const clap_plugin_entry_t* entry = nullptr;
    const clap_plugin_t* plugin = nullptr;
    const clap_plugin_params_t* paramsExt = nullptr;
    const clap_plugin_latency_t* latencyExt = nullptr;
    const clap_plugin_state_t* stateExt = nullptr;
    const clap_plugin_audio_ports_t* audioPortsExt = nullptr;
    PluginSlotSpec info;
    std::vector<PluginParamDesc> paramCache;
    struct Set { std::atomic<float> value { 0.f }; std::atomic<bool> waits { false }; }; // one from outside, on its way to the audio thread
    std::unique_ptr<Set[]> set;
    std::vector<float> inScratch[2];
    EventListCtx events;
    bool activated = false;
    bool processing = false;
    bool hasAudioIn = true;
    bool hasAudioOut = true;
    int64_t steadyTime = 0;
};

static clap_host_t gClapHost {
    { 1, 2, 0 },
    nullptr,
    "STELLATE 88",
    "STELLATE",
    "",
    "0.1.0",
    hostGetExtension,
    hostRequestRestart,
    hostRequestProcess,
    hostRequestCallback,
};

} // namespace

std::vector<PluginSlotSpec> scanClapBundle(const std::string& bundlePath, std::string* errorOut) {
    std::vector<PluginSlotSpec> out;
#if !S88_HAS_DLOPEN
    (void)bundlePath;
    if (errorOut) *errorOut = "Dynamic plugin loading not supported on this platform";
    return out;
#else
    const std::string bin = resolveClapBinary(bundlePath);
    void* handle = ::dlopen(bin.c_str(), RTLD_LOCAL | RTLD_NOW);
    if (!handle) {
        if (errorOut) { const char* why = ::dlerror(); *errorOut = why ? why : "dlopen failed"; } // (asked once: the second answer is null)
        return out;
    }
    const auto* entry = static_cast<const clap_plugin_entry_t*>(::dlsym(handle, "clap_entry"));
    if (!entry || !entry->init || !entry->get_factory) {
        if (errorOut) *errorOut = "Missing clap_entry symbol";
        ::dlclose(handle);
        return out;
    }
    if (!entry->init(bundlePath.c_str())) {
        if (errorOut) *errorOut = "clap_entry->init failed";
        ::dlclose(handle);
        return out;
    }
    const auto* factory = static_cast<const clap_plugin_factory_t*>(entry->get_factory("clap.plugin-factory"));
    if (factory && factory->get_plugin_count && factory->get_plugin_descriptor) {
        const uint32_t count = std::min<uint32_t>(factory->get_plugin_count(factory), 256u);
        for (uint32_t i = 0; i < count; ++i) {
            const clap_plugin_descriptor_t* d = factory->get_plugin_descriptor(factory, i);
            if (!d || !d->id) continue;
            PluginSlotSpec spec;
            spec.pluginId = d->id;
            spec.name = d->name ? d->name : d->id;
            spec.vendor = d->vendor ? d->vendor : "";
            spec.bundlePath = bundlePath;
            spec.format = PluginFormat::CLAP;
            spec.isInstrument = hasFeature(d->features, "instrument");
            spec.state = PluginState::Empty;
            out.push_back(std::move(spec));
        }
    }
    if (entry->deinit) entry->deinit();
    ::dlclose(handle);
    return out;
#endif
}

std::shared_ptr<ExternalPluginInstance> loadClapPlugin(const std::string& bundlePath,
                                                       const std::string& pluginId,
                                                       std::string* errorOut) {
#if !S88_HAS_DLOPEN
    (void)bundlePath; (void)pluginId;
    if (errorOut) *errorOut = "Dynamic plugin loading not supported on this platform";
    return nullptr;
#else
    const std::string bin = resolveClapBinary(bundlePath);
    void* handle = ::dlopen(bin.c_str(), RTLD_LOCAL | RTLD_NOW);
    if (!handle) {
        if (errorOut) { const char* why = ::dlerror(); *errorOut = why ? why : "dlopen failed"; } // (asked once: the second answer is null)
        return nullptr;
    }
    const auto* entry = static_cast<const clap_plugin_entry_t*>(::dlsym(handle, "clap_entry"));
    if (!entry || !entry->init || !entry->get_factory || !entry->init(bundlePath.c_str())) {
        if (errorOut) *errorOut = "CLAP entry init failed";
        ::dlclose(handle);
        return nullptr;
    }
    const auto* factory = static_cast<const clap_plugin_factory_t*>(entry->get_factory("clap.plugin-factory"));
    if (!factory || !factory->create_plugin) {
        if (errorOut) *errorOut = "Missing clap.plugin-factory";
        if (entry->deinit) entry->deinit();
        ::dlclose(handle);
        return nullptr;
    }
    const clap_plugin_t* plug = factory->create_plugin(factory, &gClapHost, pluginId.c_str());
    if (!plug || (plug->init && !plug->init(plug))) {
        if (plug && plug->destroy) plug->destroy(plug);
        if (errorOut) *errorOut = "Failed to instantiate CLAP plugin: " + pluginId;
        if (entry->deinit) entry->deinit();
        ::dlclose(handle);
        return nullptr;
    }
    PluginSlotSpec spec;
    spec.pluginId = pluginId;
    spec.name = (plug->desc && plug->desc->name) ? plug->desc->name : pluginId;
    spec.vendor = (plug->desc && plug->desc->vendor) ? plug->desc->vendor : "";
    spec.bundlePath = bundlePath;
    spec.format = PluginFormat::CLAP;
    spec.isInstrument = plug->desc && hasFeature(plug->desc->features, "instrument");
    spec.state = PluginState::Live;
    return std::make_shared<ClapPluginInstance>(handle, entry, plug, std::move(spec));
#endif
}

} // namespace s88::host::clap
