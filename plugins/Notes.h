// SPDX-License-Identifier: MIT
#pragma once

// A typed note owns one member channel until release. Expand just one
// event at a time, so a dense host list never needs a bigger buffer.
struct Notes {
    struct Voice {
        clap_event_note_t note{};
        bool held = false;
        bool movedSlide = false;
        template<class E> bool matches(const E &e) const {
            return held && (e.port_index < 0 || e.port_index == note.port_index) &&
                   (e.channel < 0 || e.channel == note.channel) &&
                   (e.key < 0 || e.key == note.key) &&
                   (e.note_id < 0 || e.note_id == note.note_id);
        }
    };
    std::array<Voice, 15> voices{};
    unsigned next = 0;

    struct Message {
        int numBytes, samplePosition;
        std::array<uint8_t, 3> data;
    };
    struct Batch {
        std::array<Message, 15> messages{};
        unsigned size = 0;
        int time = 0;
        void add(int status, int a, int b = 0) {
            messages[size++] = {3, time, {uint8_t(status), uint8_t(a), uint8_t(b)}};
        }
    };

    void convert(const clap_event_header_t *h, Batch &batch, const clap_output_events_t *out, bool poly) {
        if (!h || h->space_id) return;
        batch.time = int(h->time);
        if (h->type == CLAP_EVENT_MIDI && h->size >= sizeof(clap_event_midi_t)) {
            auto &m = *reinterpret_cast<const clap_event_midi_t *>(h);
            if (!m.port_index) batch.add(m.data[0], m.data[1], m.data[2]);
            return;
        }
        auto seven = [](double x) { return int(std::lround(127 * std::clamp(x, 0., 1.))); };
        if (poly && h->type == CLAP_EVENT_NOTE_EXPRESSION && h->size >= sizeof(clap_event_note_expression_t)) {
            auto &e = *reinterpret_cast<const clap_event_note_expression_t *>(h);
            if (!std::isfinite(e.value)) return;
            for (unsigned i = 0; i < voices.size(); ++i) {
                if (!voices[i].matches(e)) continue;
                const int channel = i + 1;
                if (e.expression_id == CLAP_NOTE_EXPRESSION_TUNING) {
                    int bend = std::min(16383, int(std::lround(8192 * (1 + std::clamp(e.value / 48, -1., 1.)))));
                    batch.add(0xe0 | channel, bend & 127, bend >> 7);
                } else if (e.expression_id == CLAP_NOTE_EXPRESSION_PRESSURE)
                    batch.add(0xd0 | channel, seven(e.value));
                else if (e.expression_id == CLAP_NOTE_EXPRESSION_BRIGHTNESS) {
                    // Ableton Live emits MPE Slide resting at 0.0 on note-on; the engine rests at 64.
                    if (e.header.time == voices[i].note.header.time && e.value <= 0.0 && !voices[i].movedSlide)
                        continue;
                    voices[i].movedSlide = true;
                    batch.add(0xb0 | channel, 74, seven(e.value));
                }
            }
            return;
        }
        if ((h->type != CLAP_EVENT_NOTE_ON && h->type != CLAP_EVENT_NOTE_OFF &&
             h->type != CLAP_EVENT_NOTE_CHOKE) || h->size < sizeof(clap_event_note_t)) return;
        auto &n = *reinterpret_cast<const clap_event_note_t *>(h);
        bool on = h->type == CLAP_EVENT_NOTE_ON;
        if (on && (n.key < 0 || n.key > 127 || n.channel < 0 || n.channel > 15 ||
                   n.port_index != 0 || !std::isfinite(n.velocity))) return;
        int velocity = std::isfinite(n.velocity) ? seven(n.velocity) : 0;
        if (!poly) {
            if (n.key >= 0 && n.key <= 127)
                batch.add(on ? 0x90 : 0x80, n.key, on ? std::max(1, velocity) : velocity);
            return;
        }
        auto release = [&](unsigned i) {
            auto &v = voices[i];
            batch.add(0x81 + i, v.note.key, on ? 0 : velocity);
            v.held = false;
            v.note.header.type = CLAP_EVENT_NOTE_END;
            v.note.header.time = h->time;
            if (out) out->try_push(out, &v.note.header);
        };
        if (!on) {
            for (unsigned i = 0; i < voices.size(); ++i)
                if (voices[i].matches(n)) release(i);
            return;
        }
        unsigned i = next;
        for (unsigned j = 0; j < voices.size() && voices[i].held; ++j) i = (i + 1) % voices.size();
        if (voices[i].held) release(i);
        next = (i + 1) % voices.size();
        voices[i] = {n, true, false};
        // An old bend or pressure must not follow a reused channel.
        batch.add(0xe1 + i, 0, 64);
        batch.add(0xd1 + i, 0);
        batch.add(0xb1 + i, 74, 64); // Engine slide rests at the midpoint.
        batch.add(0x91 + i, n.key, std::max(1, velocity));
    }

    struct Stream {
        Notes &owner;
        const clap_input_events_t *list;
        const clap_output_events_t *out;
        bool poly;
        uint32_t count = list ? list->size(list) : 0;
        uint32_t first = 0;
        int offset = 0;
        int getNumEvents() const { return int(count - first); }
        struct Cursor {
            const Stream &stream;
            uint32_t index = 0;
            Batch batch{};
            unsigned at = 0;
            void fill() {
                while (at >= batch.size && index < stream.count) {
                    batch.size = at = 0;
                    stream.owner.convert(stream.list->get(stream.list, index++), batch, stream.out, stream.poly);
                }
            }
            bool operator!=(int) const { return at < batch.size; }
            void operator++() { ++at; fill(); }
            Message operator*() const {
                auto message = batch.messages[at];
                message.samplePosition -= stream.offset;
                return message;
            }
        };
        Cursor begin() const { Cursor c{*this, first}; c.fill(); return c; }
        int end() const { return 0; }
    };
};
