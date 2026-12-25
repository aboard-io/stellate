// Only the message side owns these. A snapshot sees an immutable Take.
#pragma once
#include "Pitch.h"
#include "Json.h"
#include <map>
#include <set>

namespace s88 {
struct Clip;
struct Media;
struct Song;

struct SungEdit {
    long a, b, start, end;
    float was, shift, drift, vib, bend, gain, throat;
    bool operator==(const SungEdit&) const;
};
using Edits = std::vector<SungEdit>;
Edits sungEdits(const Json&, long length);

struct SungCache {
    std::weak_ptr<const Take> source;
    uint32_t hash = 0;
    std::shared_ptr<const pitch::Curve> curve;
    const pitch::Curve& get(const Media&, pitch::Progress = {});
};

Json sungFind(SungCache&, const Media*, const Json&, pitch::Progress = {});
class SungStore {
    using Sound = std::shared_ptr<const Take>;
    struct Version {
        Sound sound;
        Edits edits;
    };
    struct Entry {
        Sound original;
        Version playing, next;
        int ticket = 0, media = 0;
        bool sent = false, used = false;
        Json request;
        std::set<size_t> todo;
        std::shared_ptr<Take> staging;
    };
    std::map<int, Entry> entries;
    int serial = 0;
    long available = 0;

public:
    SungCache cache;
    bool defer = false, failed = false;
    long bytes() const;
    void begin(long room);
    void resolve(Clip&, const Media&, int slot);
    void finish();
    Json job();
    Json state() const;
    void cancel(int ticket);
    bool accept(int ticket, int part, const float*, size_t frames);
    Sound make(const Media&, const Json& job);
};
} // namespace s88
