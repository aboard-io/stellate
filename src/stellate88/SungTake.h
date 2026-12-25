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

// What was heard in the last few recordings.
struct SungCache {
    struct Heard {
        std::weak_ptr<const Take> source;
        uint32_t hash = 0;
        std::shared_ptr<const intone::Curve> curve;
    };
    std::vector<Heard> heard;
    const intone::Curve& get(const Media&, intone::Progress = {});
};

Json sungFind(SungCache&, const Media*, const Json&, intone::Progress = {});
class SungStore {
public:
    using Sound = std::shared_ptr<const Take>;

private:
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
    bool waits(int ticket) const;
    bool accept(int ticket, int part, const float*, size_t frames);
    bool accept(int ticket, const Sound&);
    static Sound make(SungCache&, const Media&, const Json& job);
};
} // namespace s88
