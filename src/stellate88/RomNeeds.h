#pragma once
#include "Model.h"

namespace s88 {
// A host with separately packed resources can run the engine lookups
// against a scratch Song before admitting a new program.
struct RomNeeds {
    bool samples = false, tables = false, singers = false;
};
RomNeeds romNeeds(const Json& document);
void sampleNeeds(Song& song, RomNeeds& needs);
void tableNeeds(Song& song, RomNeeds& needs);

inline bool borrowsSample(const Op& o) {
    return o.type == OP_ADD || o.type == OP_SPECTRA || o.type == OP_SPLICE || (o.type == OP_FORMANT && o.wave == 3);
}
}
