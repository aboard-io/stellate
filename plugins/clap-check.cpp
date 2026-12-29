// Open a built bundle in place, without installing it or loading a host framework.
#include <clap/clap.h>
#include <dlfcn.h>
#include <algorithm>
#include <cmath>
#include <iostream>
#include <set>
#include <string>
#include <vector>
#include <cstring>

#define REQUIRE(x)                                                                                           \
    do {                                                                                                     \
        if (!(x)) {                                                                                          \
            std::cerr << __LINE__ << " failed " << #x << std::endl;                                          \
            return 1;                                                                                        \
        }                                                                                                    \
    } while (false)
static void ignore(const clap_host_t *) {
}
int main(int argc, char **argv) {
    REQUIRE(argc == 2);
    void *lib = dlopen(argv[1], RTLD_LOCAL | RTLD_NOW);
    if (!lib)
        std::cerr << dlerror() << std::endl;
    REQUIRE(lib);
    auto entry = (const clap_plugin_entry_t *)dlsym(lib, "clap_entry");
    REQUIRE(entry && entry->init(argv[1]));
    auto f = (const clap_plugin_factory_t *)entry->get_factory(CLAP_PLUGIN_FACTORY_ID);
    REQUIRE(f && f->get_plugin_count(f) == 1);
    auto d = f->get_plugin_descriptor(f, 0);
    REQUIRE(d && d->id);
    clap_host_t host{CLAP_VERSION,
                     nullptr,
                     "Local check",
                     "Stellate",
                     "",
                     "1",
                     [](auto *, const char *) -> const void * { return nullptr; },
                     ignore,
                     ignore,
                     ignore};
    auto p = f->create_plugin(f, &host, d->id);
    REQUIRE(p && p->init(p));
    auto knobs = (const clap_plugin_params_t *)p->get_extension(p, CLAP_EXT_PARAMS);
    auto state = (const clap_plugin_state_t *)p->get_extension(p, CLAP_EXT_STATE);
    auto ports = (const clap_plugin_audio_ports_t *)p->get_extension(p, CLAP_EXT_AUDIO_PORTS);
    auto bank = (const clap_plugin_preset_load_t *)p->get_extension(p, CLAP_EXT_PRESET_LOAD);
    REQUIRE(knobs && state && ports && bank && ports->count(p, false) == 1);
    std::set<clap_id> ids;
    clap_param_info_t first{};
    for (uint32_t i = 0; i < knobs->count(p); ++i) {
        clap_param_info_t q{};
        REQUIRE(knobs->get_info(p, i, &q) && ids.insert(q.id).second && q.id != CLAP_INVALID_ID);
        REQUIRE(q.name[0] && q.max_value > q.min_value);
        if (!i)
            first = q;
        for (double v : {q.min_value, q.default_value, q.max_value}) {
            char s[256], back[256];
            double t;
            REQUIRE(knobs->value_to_text(p, q.id, v, s, sizeof s));
            REQUIRE(knobs->text_to_value(p, q.id, s, &t) && std::isfinite(t));
            REQUIRE(knobs->value_to_text(p, q.id, t, back, sizeof back) && !strcmp(s, back));
        }
    }
    REQUIRE(ids.size() > 1);
    clap_event_param_value_t e{};
    e.header = {sizeof e, 0, 0, CLAP_EVENT_PARAM_VALUE, 0};
    e.param_id = first.id;
    e.value = first.max_value;
    e.note_id = e.channel = e.key = e.port_index = -1;
    clap_input_events_t events{
        &e, [](auto *) { return 1u; },
        [](auto *l, uint32_t) { return static_cast<const clap_event_header_t *>(l->ctx); }};
    clap_output_events_t out{nullptr, [](auto *, const clap_event_header_t *) { return true; }};
    knobs->flush(p, &events, &out);
    double value;
    REQUIRE(knobs->get_value(p, first.id, &value) && value == first.max_value);
    std::string bytes;
    clap_ostream_t sink{&bytes, [](auto *s, const void *b, uint64_t n) -> int64_t {
                            n = std::min<uint64_t>(n, 17);
                            static_cast<std::string *>(s->ctx)->append((const char *)b, n);
                            return n;
                        }};
    REQUIRE(state->save(p, &sink) && !bytes.empty());
    e.value = first.min_value;
    knobs->flush(p, &events, &out);
    std::string_view rest(bytes);
    clap_istream_t source{&rest, [](auto *s, void *b, uint64_t n) -> int64_t {
                              auto &r = *static_cast<std::string_view *>(s->ctx);
                              n = std::min<uint64_t>({n, r.size(), 13});
                              memcpy(b, r.data(), n);
                              r.remove_prefix(n);
                              return n;
                          }};
    REQUIRE(state->load(p, &source) && knobs->get_value(p, first.id, &value) && value == first.max_value);
    rest = std::string_view(bytes).substr(0, bytes.size() / 2);
    REQUIRE(!state->load(p, &source));
    REQUIRE(bank->from_location(p, CLAP_PRESET_DISCOVERY_LOCATION_PLUGIN, nullptr, "00000001"));
    REQUIRE(p->activate(p, 48000, 1, 512) && p->start_processing(p));
    float l[512]{}, r[512]{}, feed[512]{};
    float *channels[] = {l, r};
    float *input[] = {feed, feed};
    clap_audio_buffer_t audio{channels, nullptr, 2}, ins{input, nullptr, 2};
    clap_event_midi_t note{{sizeof note, 127, 0, CLAP_EVENT_MIDI, 0}, 0, {0x90, 48, 100}};
    events.ctx = &note;
    clap_process_t block{};
    block.frames_count = 512;
    block.in_events = &events;
    block.out_events = &out;
    block.audio_outputs = &audio;
    block.audio_outputs_count = 1;
    if (ports->count(p, true)) {
        block.audio_inputs_count = 1;
        block.audio_inputs = &ins;
    }
    double energy = 0;
    for (int j = 0; j < 96; ++j) {
        block.steady_time = j * 512;
        for (int i = 0; i < 512; ++i)
            feed[i] = float(.1 * std::sin(.013 * (i + j * 512)));
        REQUIRE(p->process(p, &block) != CLAP_PROCESS_ERROR);
        for (int i = 0; i < 512; ++i)
            energy += l[i] * l[i] + r[i] * r[i];
        events.size = [](auto *) { return 0u; };
    }
    REQUIRE(std::isfinite(energy) && energy > 1e-4);
    std::cout << d->name << " " << ids.size() << " parameters including bypass, " << bytes.size()
              << " state bytes, energy " << energy << std::endl;
    p->stop_processing(p);
    p->deactivate(p);
    p->destroy(p);
    entry->deinit();
    dlclose(lib);
}
