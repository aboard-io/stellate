// What Schwung asks of a sound generator: only the declarations this module needs, written for it from Schwung's public
// description (docs/CONTROLS.md, "Checked on the web", says which pages and when). Schwung calls it api_version 2.
//
// Who calls what: every function but create and destroy may run in the audio callback, so none of them may wait, allocate,
// read a file or write a log. create and destroy run on an ordinary thread.
#pragma once
#include <cstdint>

extern "C" {

/** What the host gives. The fields come in this order; we read no further than the last one here. */
struct SchwungHost {
    uint32_t api_version;
    int sample_rate;
    int frames_per_block;
    uint8_t* mapped_memory;
    int audio_out_offset;
    int audio_in_offset;
    void (*log)(const char*);
    int (*midi_send_internal)(const uint8_t*, int);
    int (*midi_send_external)(const uint8_t*, int);
    int (*get_clock_status)();
    void* mod_emit_value;
    void* mod_clear_source;
    void* mod_host_ctx;
    float (*get_bpm)(); // (never moves on a steady tempo; 120 when it knows none)
};

// The table belongs to the library. Handles are opaque. Destroy before unload.
// Arguments are borrowed for the call. Keys and values are NUL-terminated.
// Output lengths count bytes including space for NUL. Results exclude NUL.
// A short or failed answer clears the buffer when possible. Never free it
// in the module. Render takes 1..65536 frames, two int16_t per frame.
// MIDI takes one complete message or its running-status data per call.
struct SchwungPlugin {
    uint32_t api_version; // 2
    void* (*create_instance)(const char* module_dir, const char* json_defaults); // null: it failed
    void (*destroy_instance)(void*);
    void (*on_midi)(void*, const uint8_t* msg, int len, int source);
    void (*set_param)(void*, const char* key, const char* val);
    int (*get_param)(void*, const char* key, char* buf, int len); // how long it is, or -1: no such key
    int (*get_error)(void*, char* buf, int len);                  // how long it is, or 0: none
    void (*render_block)(void*, int16_t* left_right, int frames);
};

/** Where a MIDI message came from. */
enum SchwungSource { FROM_MOVE = 0, FROM_USB = 2, FROM_HOST = 3, FROM_EFFECTS = 4, FROM_TOUCH = 5 };
enum SchwungClock { CLOCK_NONE = 0, CLOCK_STOPPED = 1, CLOCK_RUNNING = 2 };

/** The one name the host looks for. */
__attribute__((visibility("default"))) SchwungPlugin* move_plugin_init_v2(const SchwungHost* host) noexcept;
}
