// SPDX-License-Identifier: MIT
#pragma once
#include <clap/clap.h>

// Private connection between the two halves of our statically linked AU.
// Only idle drains editor output, even if the host stops rendering. Plain
// host writes set the same atomic parameters as CLAP. Scheduled events
// still travel with their render block.
struct InstrumentAU {
    static constexpr auto id = "com.stellate.instrument-au/1";
    void (*drain)(const clap_plugin_t *, const clap_output_events_t *);
    bool (*set)(const clap_plugin_t *, clap_id, double);
    bool (*get)(const clap_plugin_t *, clap_id, double *);
    unsigned (*latency)(const clap_plugin_t *);
    double (*sampleRate)(const clap_plugin_t *);
};
