// SPDX-License-Identifier: MIT
#include <clap/clap.h>
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdio>
#include "Notes.h"

int main() {
    Notes notes;
    int ends = 0;
    clap_output_events_t output{&ends, [](auto *out, auto *event) {
        auto &n = *reinterpret_cast<const clap_event_note_t *>(event);
        if (n.header.type == CLAP_EVENT_NOTE_END && n.key == 60 && n.channel == 3 &&
            (n.note_id == 11 || n.note_id == 12)) ++*static_cast<int *>(out->ctx);
        return true;
    }};
    auto convert = [&](const auto &event) {
        Notes::Batch batch;
        notes.convert(&event.header, batch, &output, true);
        return batch;
    };
    clap_event_note_t n{{sizeof n, 17, 0, CLAP_EVENT_NOTE_ON, 0}, 11, 0, 3, 60, .6};
    auto a = convert(n);
    ++n.note_id;
    auto b = convert(n);
    if (a.messages[2].data[2] != 64 || a.size != 4 || b.size != 4 || a.messages[3].data[0] != 0x91 || b.messages[3].data[0] != 0x92)
        return 1;
    clap_event_note_expression_t e{{sizeof e, 29, 0, CLAP_EVENT_NOTE_EXPRESSION, 0},
                                  CLAP_NOTE_EXPRESSION_TUNING, 12, 0, 3, 60, 24};
    auto bend = convert(e);
    using Bytes = std::array<uint8_t, 3>;
    if (bend.size != 1 || bend.messages[0].samplePosition != 29 ||
        bend.messages[0].data != Bytes{0xe2, 0, 96}) return 2;
    e.expression_id = CLAP_NOTE_EXPRESSION_BRIGHTNESS;
    // Ableton Live's resting-at-0 MPE Slide at the note-on timestamp must not slam CC 74 down from 64.
    e.header.time = 17;
    e.value = 0.0;
    if (convert(e).size != 0) return 3;
    // Subsequent brightness updates (including returning to 0.0 later) must still forward.
    e.header.time = 29;
    e.value = .5;
    if (convert(e).messages[0].data != Bytes{0xb2, 74, 64}) return 3;
    e.value = 0.0;
    if (convert(e).messages[0].data != Bytes{0xb2, 74, 0}) return 3;
    e.expression_id = CLAP_NOTE_EXPRESSION_PRESSURE;
    e.value = .5;
    if (convert(e).messages[0].data != Bytes{0xd2, 64, 0}) return 4;
    n.header.type = CLAP_EVENT_NOTE_OFF;
    if (convert(n).messages[0].data[0] != 0x82 || convert(e).size || ends != 1) return 5;
    n.header.type = CLAP_EVENT_NOTE_CHOKE;
    n.note_id = n.key = n.channel = -1;
    if (convert(n).messages[0].data[0] != 0x81 || ends != 2) return 6;
    std::puts("Independent same-key notes, three expressions, release and wildcard choke passed");
}
