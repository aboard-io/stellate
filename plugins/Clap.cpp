// SPDX-License-Identifier: MIT
// One CLAP entry for all bundles. Product data lives next to the binary.
#include <clap/clap.h>
#include <clap/ext/audio-ports-activation.h>
#include <clap/ext/configurable-audio-ports.h>
#include "../third_party/clap-wrapper/include/clapwrapper/wrapper_host.h"
#include <chrono>
#include <sstream>
#include <utility>
#include "Mac.h"
#include "AudioUnit.h"
#include "Core.h"
#include <zlib.h>

namespace {
#include "Page.h"
std::string resource(const char *name) {
    return native::file(name);
}
using P = const clap_plugin_t *;
constexpr clap_id byps = 0x62797073;
bool same(const char *a, const char *b) {
    return a && !strcmp(a, b);
}
struct Entry {
    Product product;
    mutable std::mutex mutex;
    mutable std::unique_ptr<Product> loaded;
    const Product *bank() const {
        std::lock_guard lock(mutex);
        if(!loaded) {
            auto next=std::make_unique<Product>(product.id+"/");
            const bool valid=next->id==product.id && !next->knobs.empty() && next->presets==product.presets;
            if(!valid || next->bank.size()!=product.presets.size()) {
                std::fprintf(stderr,"Stellate: missing or invalid %s/%s\n",product.id.c_str(),valid?"bank.txt":"plugin.json");
                return nullptr;
            }
            loaded=std::move(next);
        }
        return loaded.get();
    }
    const char *features[3];
    clap_plugin_descriptor_t desc;
    clap_preset_discovery_provider_descriptor_t provider;
    explicit Entry(const std::string &id)
        : product(id + "/",true),
          features{product.effect() ? CLAP_PLUGIN_FEATURE_AUDIO_EFFECT : CLAP_PLUGIN_FEATURE_INSTRUMENT,
                   CLAP_PLUGIN_FEATURE_STEREO, nullptr},
          desc{CLAP_VERSION, product.uid.c_str(), product.name.c_str(), "Stellate", "", "", "",
               product.version.c_str(), "", features},
          provider{CLAP_VERSION, desc.id, desc.name, desc.vendor} {}
};
const auto &entries() {
    static std::mutex mutex;
    static std::deque<Entry> all;
    static const std::deque<Entry> empty;
    std::lock_guard lock(mutex);
    if(all.empty()) {
        std::deque<Entry> items;
        std::istringstream names(native::file("products"));
        for (std::string id; names >> id;) {
            auto &p = items.emplace_back(id).product;
            if (p.id != id || p.presets.empty()) {
                std::fprintf(stderr,"Stellate: missing or invalid %s/index.json\n",id.c_str());
                return empty;
            }
        }
        if(items.empty()) {
            std::fprintf(stderr,"Stellate: missing product list in Stellate.data\n");
            return empty;
        }
        all.swap(items);
    }
    return all;
}
const Entry *lookup(const char *id) {
    for (auto &e : entries()) if (same(id, e.desc.id)) return &e;
    return nullptr;
}
#include "Notes.h"
struct Plugin {
    clap_plugin_t api{};
    Core core;
    Notes voices;
    Page editor{core};
    const clap_host_t *host;
    const clap_host_params_t *params = nullptr;
    const clap_host_state_t *state = nullptr;
    void *timer = nullptr;
    void *view = nullptr;
    uint32_t width = core.is.width, height = core.is.height;
    std::atomic<int> latency{0};
    std::atomic<bool> keyActive{true};
    std::atomic<bool> active{false}, inAU{false}, restart{false};
    const clap_host_latency_t *hostLatency = nullptr;
    bool destroyed = false;
    std::atomic<bool> vst{false};
    // The device app has no parallel path to compensate. It must never
    // restart its device in response to an insert latency change.
    const bool device;
    const clap_host_tail_t *hostTail = nullptr;
    std::atomic<bool> tailPending{false};
    uint32_t reportedTail=0;
    // Keep storage alive across synchronous callbacks into the host.
    std::shared_ptr<Plugin> lifetime;
    std::array<uint32_t, 2> inputs{2, 2};
    std::vector<clap_id> ids;
    struct Change {
        char kind;
        int index;
        float value;
    };
    std::array<Change, 8192> queue{};
    std::atomic<unsigned> read{0}, write{0};
    bool reporting = false;
    struct Strike { int at, key, velocity; };
    std::array<Strike, 1024> strikes{};
    int count = 0, slice = 0;
    double nextSixteenth = 0;
    // Absolute sample deadlines. stop_processing and reset have no event
    // sink, so retain releases until the next output queue accepts them.
    std::array<uint64_t,128> held{};
    std::bitset<128> releases;
    uint64_t frame=0;
    void endNotes() {
        for(int k=0;k<128;++k) if(std::exchange(held[k],0)) releases.set(k);
        count=0;
    }
    void sendStrikes(const clap_process_t &b) {
        if(!b.frames_count) return;
        auto emit=[&](int at,int key,int velocity) {
            clap_event_midi_t msg{{sizeof msg,uint32_t(at),0,CLAP_EVENT_MIDI,0},0,
                                  {uint8_t(velocity?0x90:0x80),uint8_t(key),uint8_t(velocity)}};
            return b.out_events && b.out_events->try_push(b.out_events,&msg.header);
        };
        for(int k=0;k<128;++k) if(releases[k] && emit(0,k,0)) releases.reset(k);
        auto until=[&](uint64_t last) {
            for(;;) {
                int next=-1;
                for(int k=0;k<128;++k) if(held[k] && held[k]<=last &&
                    (next<0 || held[k]<held[next])) next=k;
                if(next<0) break;
                if(!emit(int(held[next]-frame),next,0)) releases.set(next);
                held[next]=0;
            }
        };
        const auto length=uint64_t(std::max(1.,std::round(core.getSampleRate()*.010)));
        std::sort(strikes.begin(),strikes.begin()+count,[](auto a,auto b){return a.at<b.at;});
        for(int i=0;i<count;++i) {
            auto [at,key,v]=strikes[i];
            at=std::clamp(at,0,int(b.frames_count)-1);
            until(frame+at);
            if(releases[key]) continue;
            if(held[key] && !emit(at,key,0)) continue;
            held[key]=emit(at,key,v)?frame+at+length:0;
        }
        until(frame+b.frames_count-1);
        frame+=b.frames_count;
    }
    Plugin(const clap_host_t *h, const Product &product)
        : core(product), host(h), device(core.lab && h->name && same(h->name,"CLAP-Wrapper-As-Standalone")) {
        for (auto &k : core.is.knobs) {
            // The installed formats have always used this hash of the stable ASCII key.
            uint32_t id = 0;
            for (unsigned char c : k.id)
                id = id * 31 + c;
            ids.push_back(id & 0x7fffffff);
        }
        ids.push_back(byps);
        if (core.is.id == "clockwork") {
            auto &e = core.studio->engine();
            e.strikeTarget = this;
            e.strikeOut = [](void *context, int at, int key, float strength) {
                auto &p = *static_cast<Plugin *>(context);
                if (key >= 0 && key < 128 && strength > 0 && p.count < int(p.strikes.size()))
                    p.strikes[p.count++] = {p.slice + p.core.strikeOffset + at, key, std::clamp(int(strength*127+.5f),1,127)};
            };
        }
    }
    int index(clap_id id) const {
        auto i = std::find(ids.begin(), ids.end(), id);
        return i == ids.end() ? -1 : int(i - ids.begin());
    }
    int scale(int i) const { return ids[i] == byps ? 1 : std::max(1, core.is.knobs[i].steps - 1); }
    void tick() {
        reporting = true;
        core.timerCallback();
        reporting = false;
    }
    // AU idle runs every 10 ms. Preserve the editor's 60 Hz gesture clock
    // without a second timer holding a raw Plugin pointer past worker close.
    std::chrono::steady_clock::time_point nextTick{};
    void idleAU(const clap_output_events_t *out) {
        const auto now = std::chrono::steady_clock::now();
        if (now >= nextTick) {
            using namespace std::chrono;
            const auto period = active || view ? nanoseconds(1000000000 / 60) : 250ms;
            nextTick = (now - nextTick < period ? nextTick : now) + period;
            tick();
        }
        drain(out);
    }
    void init() {
        hostTail = static_cast<const clap_host_tail_t *>(host->get_extension(host, CLAP_EXT_TAIL));
        hostLatency = static_cast<const clap_host_latency_t *>(host->get_extension(host, CLAP_EXT_LATENCY));
        params = static_cast<const clap_host_params_t *>(host->get_extension(host, CLAP_EXT_PARAMS));
        state = static_cast<const clap_host_state_t *>(host->get_extension(host, CLAP_EXT_STATE));
        core.notify = [this](char kind, int k, float value) {
            if (!reporting || destroyed)
                return;
            if (kind == 'p') {
                rescan();
                return;
            }
            unsigned at = write.load();
            if (at - read.load() >= queue.size()) {
                rescan();
                return;
            }
            queue[at % queue.size()] = {kind, k, value};
            write.store(at + 1);
            if (params)
                params->request_flush(host);
        };
        auto *wrapper = static_cast<const clap_wrapper_host_information_t *>(
            host->get_extension(host, CLAP_WRAPPER_HOST_INFORMATION));
        if (wrapper && same(wrapper->get_wrapper_flavor(host), CLAP_WRAPPER_HOST_FLAVOR_AUV2))
            return; // InstrumentAU::drain runs under the wrapper's idle pin.
        timer = native::timer(this, [](void *p) {
            auto &s = *static_cast<Plugin *>(p);
            auto keep = s.lifetime;
            s.tick();
            if (!s.destroyed && s.device) s.latency = s.core.getLatencySamples();
            else if (!s.destroyed && s.vst && s.core.lab) {
                // The linked VST3 wrapper can invalidate PDC on the main
                // thread without tearing down buses or resetting the DSP.
                bool tail = s.tailPending.exchange(false);
                const int samples = s.core.getLatencySamples();
                if ((s.latency.exchange(samples) != samples || tail)
                    && s.hostLatency) s.hostLatency->changed(s.host);
            } else if (!s.destroyed && !s.inAU && s.active && s.latency != s.core.getLatencySamples() &&
                       !s.restart.exchange(true))
                s.host->request_restart(s.host);
            return s.active || s.view;
        });
    }
    void rescan() {
        if (params) {
            unsigned flags=CLAP_PARAM_RESCAN_VALUES;
            if(!core.is.labels.empty()) flags |= CLAP_PARAM_RESCAN_INFO | CLAP_PARAM_RESCAN_TEXT;
            params->rescan(host,flags);
        }
    }
    bool hidden = false;
    void suspendEditor() {
        auto keep = lifetime;
        hidden = true;
        reporting = true;
        core.endEditing();
        reporting = false;
    }
    void close() {
        if (!view)
            return;
        native::close(std::exchange(view, nullptr));
        suspendEditor();
    }
    void destroy() {
        auto keep = std::move(lifetime);
        destroyed = true;
        if (timer) native::stop(timer);
        close();
    }
    bool set(clap_id id, double value) {
        int k = index(id);
        if (k < 0 || !std::isfinite(value)) return false;
        if (id == byps) core.bypass = value >= .5;
        else core.params[k]->setValue(float(value / scale(k)));
        return true;
    }
    void flush(const clap_input_events_t *in, const clap_output_events_t *out) {
        apply(in, 0, in ? in->size(in) : 0);
        if (!inAU) drain(out);
        if(out && releases.any()) {
            clap_process_t block{};
            block.out_events=out;
            block.frames_count=1;
            count=0;
            sendStrikes(block);
        }
    }
    void apply(const clap_input_events_t *in, uint32_t first, uint32_t n) {
        // A host may group points by parameter index. The bank defines
        // the starting positions for the other changes in this block.
        for (bool bank : {true, false})
            for (uint32_t j = first; j < n; ++j) {
                const auto *h = in->get(in, j);
                if (!h || h->space_id || h->type != CLAP_EVENT_PARAM_VALUE ||
                    h->size < sizeof(clap_event_param_value_t))
                    continue;
                auto &e = *reinterpret_cast<const clap_event_param_value_t *>(h);
                if (bank != (e.param_id == 0x70727374))
                    continue;
                if (bank && e.value >= 0 && e.value < core.getNumPrograms()) {
                    core.setCurrentProgram(int(std::lround(e.value)), true);
                    continue;
                }
                set(e.param_id, e.value);
            }
    }
    void drain(const clap_output_events_t *out) {
        unsigned at = read.load(), end = write.load();
        while (out && at != end) {
            auto c = queue[at % queue.size()];
            clap_event_param_value_t v{};
            clap_event_param_gesture_t g{};
            if (c.kind == '=') {
                v.header = {sizeof v, 0, 0, CLAP_EVENT_PARAM_VALUE, CLAP_EVENT_IS_LIVE};
                v.param_id = ids[c.index];
                v.value = c.value * scale(c.index);
                v.channel = v.key = v.port_index = v.note_id = -1;
                if (!out->try_push(out, &v.header))
                    break;
            } else {
                g.header = {
                    sizeof g, 0, 0,
                    uint16_t(c.kind == '(' ? CLAP_EVENT_PARAM_GESTURE_BEGIN : CLAP_EVENT_PARAM_GESTURE_END),
                    CLAP_EVENT_IS_LIVE};
                g.param_id = ids[c.index];
                if (!out->try_push(out, &g.header))
                    break;
            }
            read.store(++at);
        }
    }
    clap_process_status process(const clap_process_t &b) {
        if (!inAU) drain(b.out_events);
        Core::Block audio{int(b.frames_count), nullptr, nullptr};
        if (b.audio_outputs_count && b.audio_outputs[0].channel_count == 2 && b.audio_outputs[0].data32) {
            audio.l = b.audio_outputs[0].data32[0];
            audio.r = b.audio_outputs[0].data32[1];
            b.audio_outputs[0].constant_mask = 0;
        } else if (b.frames_count)
            return CLAP_PROCESS_ERROR;
        auto channel = [&](unsigned bus, unsigned ch) -> float * {
            if (bus >= b.audio_inputs_count)
                return nullptr;
            auto &p = b.audio_inputs[bus];
            return p.data32 && p.channel_count > ch ? p.data32[ch] : nullptr;
        };
        audio.left = channel(0, 0);
        audio.right = channel(0, 1);
        if (keyActive) {
            audio.key = channel(1, 0);
            audio.keyR = channel(1, 1);
        }
        audio.rolls = core.is.effect() && !b.transport; // free-running device clock
        if (auto t = b.transport) {
            audio.rolls = t->flags & CLAP_TRANSPORT_IS_PLAYING;
            if (t->flags & CLAP_TRANSPORT_HAS_TEMPO)
                audio.bpm = t->tempo;
            if ((t->flags & CLAP_TRANSPORT_HAS_TIME_SIGNATURE) && t->tsig_denom && t->tsig_num)
                audio.bar = 16. * t->tsig_num / t->tsig_denom;
            audio.located = t->flags & CLAP_TRANSPORT_HAS_BEATS_TIMELINE;
            if (audio.located)
                audio.sixteenth = 4. * t->song_pos_beats / CLAP_BEATTIME_FACTOR;
        }
        if (core.is.id == "clockwork" && b.transport) {
            if (!std::isfinite(audio.bpm) || audio.bpm <= 0) audio.bpm = 120;
            if (!audio.located) audio.sixteenth = nextSixteenth;
            nextSixteenth = audio.sixteenth;
            if (audio.rolls) nextSixteenth += audio.n * audio.bpm / (15 * core.getSampleRate());
        }
        // While a CLAP restart is pending, the dry path still owes the
        // exact latency currently visible through the host extension.
        if (core.lab && !inAU && !device) audio.reported = latency;

        count = 0;
        // CLAP events are ordered by sample. Split only on parameter changes,
        // preserving typed note IDs and their host-relative end timestamps.
        const auto *events = b.in_events;
        const uint32_t total = events ? events->size(events) : 0;
        uint32_t first = 0;
        slice = 0;
        do {
            uint32_t end = first, sameTime = first;
            int stop = audio.n;
            for (; end < total; ++end) {
                const auto *h = events->get(events, end);
                if (!h || h->space_id || h->type != CLAP_EVENT_PARAM_VALUE) continue;
                if (h->time > uint32_t(slice) && h->time < b.frames_count) {
                    stop = int(h->time);
                    while (end > first) {
                        const auto *prev = events->get(events, end - 1);
                        if (!prev || prev->time != h->time) break;
                        --end;
                    }
                    break;
                }
                sameTime = end + 1;
            }
            apply(events, first, sameTime);
            auto part = audio;
            part.n = stop - slice;
            if (slice) {
                part.l += slice;
                part.r += slice;
                if (part.left) part.left += slice;
                if (part.right) part.right += slice;
                if (part.key) part.key += slice;
                if (part.keyR) part.keyR += slice;
                if (part.rolls) part.sixteenth += slice * part.bpm / (15 * core.getSampleRate());
            }
            core.play(part, Notes::Stream{voices, events, b.out_events, core.is.poly(), end, first, slice},
                      core.bypass.load());
            first = end;
            slice = stop;
        } while (slice < audio.n);
        if (core.is.id == "clockwork") {
            if (core.bypass.load() || !audio.rolls) endNotes();
            sendStrikes(b);
        }
        if (auto tail=core.tailSamples(); tail!=reportedTail) {
            reportedTail=tail;
            if (vst) tailPending = true;
            else if (!inAU && hostTail) hostTail->changed(host);
        }
        return CLAP_PROCESS_CONTINUE;
    }
};
Plugin &self(P p) {
    return *static_cast<Plugin *>(p->plugin_data);
}
const clap_plugin_params_t params{
    [](P p) { return uint32_t(self(p).ids.size()); },
    [](P p, uint32_t i, clap_param_info_t *q) {
        auto &s = self(p);
        if (i >= s.ids.size())
            return false;
        *q = {};
        q->id = s.ids[i];
        q->flags = CLAP_PARAM_IS_AUTOMATABLE | CLAP_PARAM_REQUIRES_PROCESS;
        q->max_value = s.scale(i);
        if (q->id == byps) {
            strcpy(q->name, "Bypass");
            q->flags |= CLAP_PARAM_IS_BYPASS | CLAP_PARAM_IS_STEPPED;
        } else {
            const auto &k = s.core.is.knobs[i];
            if (k.steps > 1)
                q->flags |= CLAP_PARAM_IS_STEPPED;
            const size_t row=s.core.getCurrentProgram();
            const size_t stand=row<s.core.is.stands.size()?row:0;
            q->default_value = k.snap(s.core.is.stands[stand][i]) * q->max_value;
            const auto &labels=s.core.is.labels;
            const auto &name=s.core.lab?s.core.params[i]->is().name:row<labels.size() && i<labels[row].size()?labels[row][i]:k.name;
            snprintf(q->name, sizeof q->name, "%s", name.c_str());
            snprintf(q->module, sizeof q->module, "%s", k.group.c_str());
        }
        return true;
    },
    [](P p, clap_id id, double *v) {
        auto &s = self(p);
        int i = s.index(id);
        if (i < 0)
            return false;
        *v = id == byps ? double(s.core.bypass.load())
                        : s.core.is.knobs[i].snap(s.core.params[i]->get()) * s.scale(i);
        return true;
    },
    [](P p, clap_id id, double v, char *b, uint32_t n) {
        auto &s = self(p);
        int i = s.index(id);
        if (i < 0 || !n || !std::isfinite(v))
            return false;
        std::string t = id == byps ? (v >= .5 ? "On" : "Off") : s.core.params[i]->getText(float(v / s.scale(i)),0);
        snprintf(b, n, "%s", t.c_str());
        return true;
    },
    [](P p, clap_id id, const char *b, double *v) {
        auto &s = self(p);
        int i = s.index(id);
        if (i < 0 || !b)
            return false;
        *v = id == byps ? double(!strcasecmp(b, "on") || !strcasecmp(b, "true") || same(b, "1"))
                        : s.core.params[i]->getValueForText(b) * s.scale(i);
        return true;
    },
    [](P p, const clap_input_events_t *in, const clap_output_events_t *out) { self(p).flush(in, out); }};
const clap_plugin_audio_ports_t ports{
    [](P p, bool in) -> uint32_t {
        auto &d = self(p).core.is;
        return in ? (d.effect() ? (d.keyed ? 2 : 1) : 0) : 1;
    },
    [](P p, uint32_t i, bool in, clap_audio_port_info_t *q) {
        if (i >= ports.count(p, in))
            return false;
        *q = {};
        q->id = i;
        q->flags = i ? 0 : CLAP_AUDIO_PORT_IS_MAIN;
        q->channel_count = in ? self(p).inputs[i] : 2;
        q->port_type = q->channel_count == 1 ? CLAP_PORT_MONO : CLAP_PORT_STEREO;
        const bool pair = !i && self(p).core.is.effect() && self(p).inputs[0] == 2;
        q->in_place_pair = pair ? 0 : CLAP_INVALID_ID;
        strcpy(q->name, i ? "Hears" : in ? "Input" : "Output");
        return true;
    },
};
using Layout = clap_audio_port_configuration_request_t;
bool canRoute(P p, const Layout *changes, uint32_t n) {
    for (uint32_t i = 0; i < n; ++i) {
        const auto &q = changes[i];
        if (q.port_index >= ports.count(p, q.is_input))
            return false;
        const bool mono = q.channel_count == 1 && q.is_input;
        if (!mono && q.channel_count != 2)
            return false;
        if (q.port_type && !same(q.port_type, mono ? CLAP_PORT_MONO : CLAP_PORT_STEREO))
            return false;
    }
    return true;
}
const clap_plugin_configurable_audio_ports_t routing{
    canRoute,
    [](P p, const Layout *changes, uint32_t n) {
        if (!canRoute(p, changes, n))
            return false;
        for (uint32_t i = 0; i < n; ++i)
            if (changes[i].is_input)
                self(p).inputs[changes[i].port_index] = changes[i].channel_count;
        return true;
    },
};
const clap_plugin_note_ports_t notes{[](P p, bool in) { return in || self(p).core.is.id == "clockwork" ? 1u : 0u; },
                                     [](P p, uint32_t i, bool in, clap_note_port_info_t *q) {
                                         if (i || (!in && self(p).core.is.id != "clockwork"))
                                             return false;
                                         *q = {};
                                         q->supported_dialects = q->preferred_dialect =
                                             CLAP_NOTE_DIALECT_MIDI;
                                         if (self(p).core.is.poly())
                                             q->supported_dialects |= CLAP_NOTE_DIALECT_MIDI_MPE | CLAP_NOTE_DIALECT_CLAP;
                                         strcpy(q->name, "Notes");
                                         return true;
                                     }};
// Size prefix bounds decompression. Streams may transfer a single byte per call.
constexpr unsigned limit = 16 << 20;
const clap_plugin_state_t state{
    [](P p, const clap_ostream_t *out) {
        auto json = self(p).core.save();
        if (json.size() > limit)
            return false;
        uLongf n = compressBound(json.size());
        std::vector<uint8_t> b(n + 8);
        memcpy(b.data(), "S88\1", 4);
        for (int i = 0; i < 4; ++i)
            b[i + 4] = uint8_t(json.size() >> (i * 8));
        if (compress(b.data() + 8, &n, (const Bytef *)json.data(), json.size()) != Z_OK)
            return false;
        for (size_t i = 0; i < n + 8;) {
            auto w = out->write(out, b.data() + i, n + 8 - i);
            if (w <= 0)
                return false;
            i += w;
        }
        return true;
    },
    [](P p, const clap_istream_t *in) {
        std::vector<uint8_t> b;
        uint8_t buf[4096];
        for (;;) {
            auto n = in->read(in, buf, sizeof buf);
            if (!n)
                break;
            if (n < 0 || n > sizeof buf || b.size() + n > compressBound(limit) + 8)
                return false;
            b.insert(b.end(), buf, buf + n);
        }
        if (b.size() < 8 || memcmp(b.data(), "S88\1", 4))
            return false;
        uLongf n = 0;
        for (int i = 7; i >= 4; --i)
            n = n * 256 + b[i];
        if (!n || n > limit)
            return false;
        std::string json(n, 0);
        if (uncompress((Bytef *)json.data(), &n, b.data() + 8, b.size() - 8) != Z_OK || n != json.size() ||
            !self(p).core.restore(json))
            return false;
        self(p).rescan();
        return true;
    }};
bool supports(P, const char *api, bool floating) {
    return !floating && same(api, CLAP_WINDOW_API_COCOA);
}
bool adjust(P p, uint32_t *w, uint32_t *h) {
    auto &d = self(p).core.is;
    *w = std::clamp(*w, uint32_t(d.width * (d.effect() || d.id == "model" ? 3 : 4) / 5),
                    uint32_t(d.width * 2));
    *h = uint32_t(std::round(double(*w) * d.height / d.width));
    return true;
}
const clap_plugin_gui_t gui{
    supports,
    [](P, const char **api, bool *floating) {
        *api = CLAP_WINDOW_API_COCOA;
        *floating = false;
        return true;
    },
    [](P p, const char *api, bool floating) {
        auto &s = self(p);
        if (s.view || !supports(p, api, floating))
            return false;
        if (s.core.width > 0)
            s.width = s.core.width;
        adjust(p, &s.width, &s.height);
        s.hidden = false;
        s.view = native::page(s.core.is.id, &s, [](void *v, const std::string &text) {
            auto &s = *static_cast<Plugin *>(v);
            auto keep = s.lifetime;
            if (s.hidden) return std::string("null");
            auto a = Json::parse(text);
            s.reporting = a[0].str() != "preset";
            auto r = s.editor.answer(a);
            s.reporting = false;
            const auto &cmd = a[0].str();
            if (cmd == "preset") {
                s.core.acknowledgePreset();
                s.rescan();
                if (s.destroyed || !s.view) return r.dump();
                if (auto *ext = static_cast<const clap_host_preset_load_t *>(
                        s.host->get_extension(s.host, CLAP_EXT_PRESET_LOAD))) {
                    char key[64];
                    snprintf(key, sizeof key, "%s/%08d", s.core.is.id.c_str(), s.core.getCurrentProgram());
                    ext->loaded(s.host, CLAP_PRESET_DISCOVERY_LOCATION_PLUGIN, nullptr, key);
                }
            }
            if (!s.destroyed && s.view && s.state && (cmd == "preset" || cmd == "change" || cmd == "hold" || cmd == "wdSetState"))
                s.state->mark_dirty(s.host);
            return r.dump();
        });
        if (s.view)
            native::resize(s.view, s.width, s.height);
        return s.view != nullptr;
    },
    [](P p) { self(p).close(); },
    [](P, double) { return false; },
    [](P p, uint32_t *w, uint32_t *h) {
        *w = self(p).width;
        *h = self(p).height;
        return true;
    },
    [](P) { return true; },
    [](P p, clap_gui_resize_hints_t *h) {
        auto &d = self(p).core.is;
        *h = {true, true, true, uint32_t(d.width), uint32_t(d.height)};
        return true;
    },
    adjust,
    [](P p, uint32_t w, uint32_t h) {
        auto &s = self(p);
        if (!s.view)
            return false;
        const auto &d = s.core.is;
        if (s.inAU && h) w = std::min(w, uint32_t(std::round(double(h) * d.width / d.height)));
        adjust(p, &w, &h);
        s.width = s.core.width = w;
        s.height = h;
        native::resize(s.view, w, h);
        return true;
    },
    [](P p, const clap_window_t *w) {
        if (!self(p).view || !w || !w->cocoa || !supports(p, w->api, false))
            return false;
        native::attach(self(p).view, w->cocoa);
        return true;
    },
    [](P, const clap_window_t *) { return false; },
    [](P, const char *) {},
    [](P p) {
        if (!self(p).view) return false;
        self(p).hidden = false;
        native::show(self(p).view, true);
        return true;
    },
    [](P p) {
        if (!self(p).view) return false;
        native::show(self(p).view, false);
        self(p).suspendEditor();
        return true;
    }};
constexpr auto internal = CLAP_PRESET_DISCOVERY_LOCATION_PLUGIN;
const clap_plugin_preset_load_t load{[](P p, uint32_t kind, const char *, const char *key) {
    if (kind != internal || !key)
        return false;
    auto &s = self(p);
    const auto &id = s.core.is.id;
    if (strncmp(key, id.c_str(), id.size()) || key[id.size()] != '/') return false;
    const auto digits = key + id.size() + 1;
    if (strlen(digits) != 8 || strspn(digits, "0123456789") != 8) return false;
    const auto i = strtol(digits, nullptr, 10);
    if (i >= s.core.getNumPrograms())
        return false;
    auto keep = s.lifetime;
    if(!s.core.setCurrentProgram(int(i))) return false;
    s.core.acknowledgePreset();
    s.rescan();
    if (s.destroyed) return false;
    if (auto *ext =
            static_cast<const clap_host_preset_load_t *>(s.host->get_extension(s.host, CLAP_EXT_PRESET_LOAD)))
        ext->loaded(s.host, kind, nullptr, key);
    return true;
}};
using Provider = clap_preset_discovery_provider_t;
const clap_preset_discovery_factory_t presets{
    [](auto *) { return uint32_t(entries().size()); }, [](auto *, uint32_t i) { return i < entries().size() ? &entries()[i].provider : nullptr; },
    [](auto *, const clap_preset_discovery_indexer_t *idx, const char *id) -> const Provider * {
        auto *e = lookup(id);
        if (!e)
            return nullptr;
        return new Provider{&e->provider,
                            const_cast<clap_preset_discovery_indexer_t *>(idx),
                            [](const Provider *p) {
                                auto *idx =
                                    static_cast<const clap_preset_discovery_indexer_t *>(p->provider_data);
                                clap_preset_discovery_location_t loc{CLAP_PRESET_DISCOVERY_IS_FACTORY_CONTENT,
                                                                     p->desc->name, internal, nullptr};
                                return idx->declare_location(idx, &loc);
                            },
                            [](const Provider *p) { delete p; },
                            [](const Provider *p, uint32_t kind, const char *,
                               const clap_preset_discovery_metadata_receiver_t *r) {
                                if (kind != internal)
                                    return false;
                                clap_universal_plugin_id_t id{"clap", p->desc->id};
                                unsigned i = 0;
                                const auto &product = lookup(p->desc->id)->product;
                                for (auto &name : product.presets) {
                                    // The wrapper sorts keys as strings before numbering programs.
                                    char key[64];
                                    snprintf(key, sizeof key, "%s/%08u", product.id.c_str(), i++);
                                    if (!r->begin_preset(r, name.c_str(), key))
                                        break;
                                    r->add_plugin_id(r, &id);
                                }
                                return true;
                            },
                            [](const Provider *, const char *) -> const void * { return nullptr; }};
    }};
const clap_plugin_latency_t latency{[](P p) { return uint32_t(self(p).latency); }};
const clap_plugin_tail_t tail{[](P p) {
    auto &c = self(p).core;
    return c.tailSamples();
}};
const clap_plugin_render_t render{[](P) { return false; },
                                  [](P p, int mode) {
                                      self(p).core.setOffline(mode == CLAP_RENDER_OFFLINE);
                                      return true;
                                  }};
const void *extension(P p, const char *id) {
    if (same(id, "com.stellate.vst3-notify/1")) {
        self(p).vst = true;
        return &latency;
    }
    if (same(id, InstrumentAU::id)) {
        static const InstrumentAU bridge{
            [](P p, const clap_output_events_t *out) { self(p).idleAU(out); },
            [](P p, clap_id id, double value) { return self(p).set(id, value); },
            params.get_value,
            [](P p) { return unsigned(self(p).core.getLatencySamples()); },
            [](P p) { return self(p).core.getSampleRate(); }};
        self(p).inAU = true;
        return &bridge;
    }
    if (same(id, CLAP_EXT_PARAMS))
        return &params;
    if (same(id, CLAP_EXT_CONFIGURABLE_AUDIO_PORTS) || same(id, CLAP_EXT_CONFIGURABLE_AUDIO_PORTS_COMPAT))
        return &routing;
    if (self(p).core.is.keyed && (same(id, CLAP_EXT_AUDIO_PORTS_ACTIVATION) ||
                                  same(id, CLAP_EXT_AUDIO_PORTS_ACTIVATION_COMPAT))) {
        static const clap_plugin_audio_ports_activation_t activation{
            [](P) { return true; },
            [](P p, bool in, uint32_t i, bool active, uint32_t bits) {
                if (i >= ports.count(p,in) || (bits && bits != 32)) return false;
                if (in && i == 1) self(p).keyActive = active;
                else if (!active) return false;
                return true;
            }};
        return &activation;
    }
    if (same(id, CLAP_EXT_AUDIO_PORTS))
        return &ports;
    if (same(id, CLAP_EXT_NOTE_PORTS) && !self(p).core.is.effect())
        return &notes;
    if (same(id, CLAP_EXT_STATE))
        return &state;
    if (same(id, CLAP_EXT_LATENCY))
        return &latency;
    if (same(id, CLAP_EXT_TAIL))
        return &tail;
    if (same(id, CLAP_EXT_RENDER))
        return &render;
    if (same(id, CLAP_EXT_GUI))
        return &gui;
    if (same(id, CLAP_EXT_PRESET_LOAD) || same(id, CLAP_EXT_PRESET_LOAD_COMPAT))
        return &load;
    return nullptr;
}
const clap_plugin_factory_t factory{
    [](auto *) { return uint32_t(entries().size()); }, [](auto *, uint32_t i) { return i < entries().size() ? &entries()[i].desc : nullptr; },
    [](auto *, const clap_host_t *h, const char *id) -> P {
        auto *e = lookup(id);
        if (!e || !h || !clap_version_is_compatible(h->clap_version))
            return nullptr;
        auto bank=e->bank();
        if (!bank) return nullptr;
        auto *s = new Plugin(h, *bank);
        if(!s->core.ready) {delete s; return nullptr;}
        s->lifetime.reset(s);
        s->api = {&e->desc,
                  s,
                  [](P p) {
                      self(p).init();
                      return true;
                  },
                  [](P p) {
                      auto &s = self(p);
                      if (!s.timer && !s.view) s.destroy();
                      else native::onMain(&s, [](void *v) { static_cast<Plugin *>(v)->destroy(); });
                  },
                  [](P p, double rate, uint32_t, uint32_t max) {
                      auto &s = self(p);
                      if (!s.restart || !s.core.lab || rate != s.core.getSampleRate())
                          s.core.prepareToPlay(rate, int(std::min(8192u, max)));
                      s.reportedTail=s.core.tailSamples();
                      s.active = true;
                      s.restart = false;
                      auto samples = s.core.getLatencySamples();
                      if (s.latency.exchange(samples) != samples && s.hostLatency && !s.inAU)
                          s.hostLatency->changed(s.host);
                      return true;
                  },
                  [](P p) { self(p).active = false; if (!self(p).restart || !self(p).core.lab) self(p).core.releaseResources(); },
                  [](P) { return true; },
                  [](P p) { self(p).endNotes(); self(p).voices = {}; if (!self(p).restart || !self(p).core.lab) self(p).core.reset(); },
                  [](P p) { self(p).endNotes(); self(p).voices = {}; self(p).core.reset(); },
                  [](P p, const clap_process_t *b) { return self(p).process(*b); },
                  extension,
                  [](P) {}};
        return &s->api;
    }};
} // namespace
extern "C" CLAP_EXPORT const clap_plugin_entry_t clap_entry{
    CLAP_VERSION, [](const char *) { return !entries().empty(); }, []() {},
    [](const char *id) -> const void * {
        if (same(id, CLAP_PLUGIN_FACTORY_ID))
            return &factory;
        if (same(id, CLAP_PRESET_DISCOVERY_FACTORY_ID) || same(id, CLAP_PRESET_DISCOVERY_FACTORY_ID_COMPAT))
            return &presets;
        return nullptr;
    }};
