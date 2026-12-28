#include "SandboxProtocol.h"

#if S88_HAS_POSIX_IPC
#include <algorithm>
#include <cerrno>
#include <cstring>
#include <fcntl.h>
#include <poll.h>
#include <sys/mman.h>
#include <sys/socket.h>
#include <unistd.h>
#endif

namespace s88::host {

#if S88_HAS_POSIX_IPC
namespace {
// a state may be large; words are not, and anything beyond is nonsense
uint32_t mostBytes(SandboxMsgType t) {
    const bool state = t == SandboxMsgType::Blob || t == SandboxMsgType::StateNow || t == SandboxMsgType::SetState;
    return state ? 128u << 20 : 32u << 20;
}

// one message's time: from the first of it to the last
struct Clock {
    int64_t until;
    const std::atomic<bool>* stop;
    explicit Clock(const Limit& l) : until(externalNow() + int64_t(l.ms) * 1000000), stop(l.stop) {}
    bool ready(int fd, short what) const {
        for (;;) {
            if (stop != nullptr && *stop) return false;
            const int64_t left = (until - externalNow()) / 1000000;
            if (left <= 0) return false;
            pollfd p { fd, what, 0 };
            const int r = ::poll(&p, 1, int(std::min<int64_t>(left, 100)));
            if (r > 0) return true;
            if (r < 0 && errno != EINTR) return false;
        }
    }
    // all of it, or false
    template <class F> bool all(int fd, short what, size_t bytes, F&& some) const {
        for (size_t at = 0; at < bytes;) {
            if (!ready(fd, what)) return false;
            const ssize_t r = some(at, bytes - at);
            if (r < 0 && (errno == EINTR || errno == EAGAIN || errno == EWOULDBLOCK)) continue;
            if (r <= 0) return false;
            at += size_t(r);
        }
        return true;
    }
};

bool sendAll(int fd, const void* data, size_t bytes, const Clock& c) {
    int flags = MSG_DONTWAIT;
#ifdef MSG_NOSIGNAL
    flags |= MSG_NOSIGNAL;
#endif
    return c.all(fd, POLLOUT, bytes, [&](size_t at, size_t n) { return ::send(fd, static_cast<const uint8_t*>(data) + at, n, flags); });
}
bool recvAll(int fd, void* data, size_t bytes, const Clock& c) {
    return c.all(fd, POLLIN, bytes, [&](size_t at, size_t n) { return ::recv(fd, static_cast<uint8_t*>(data) + at, n, MSG_DONTWAIT); });
}
} // namespace

bool sendMsg(int fd, SandboxMsgType type, uint64_t seq, const void* payload, size_t bytes, const Limit& limit) {
    if (fd < 0 || bytes > mostBytes(type)) return false;
    SandboxHeader h;
    h.type = uint32_t(type);
    h.payloadBytes = uint32_t(bytes);
    h.seq = seq;
    const Clock c(limit);
    return sendAll(fd, &h, sizeof h, c) && (bytes == 0 || sendAll(fd, payload, bytes, c));
}

Got recvMsg(int fd, SandboxHeader& h, std::vector<uint8_t>& payload, int ms, const Limit& limit) {
    pollfd p { fd, POLLIN, 0 };
    const int r = ::poll(&p, 1, ms);
    if (r == 0 || (r < 0 && errno == EINTR)) return Got::Nothing;
    const Clock c(limit);
    if (r < 0 || !recvAll(fd, &h, sizeof h, c)) return Got::Gone;
    if (h.magic != kSandboxMagic || h.version != kSandboxVersion || h.payloadBytes > mostBytes(SandboxMsgType(h.type))) return Got::Gone;
    payload.resize(h.payloadBytes);
    return h.payloadBytes == 0 || recvAll(fd, payload.data(), payload.size(), c) ? Got::Message : Got::Gone;
}

void quietPipe(int fd) {
#ifdef SO_NOSIGPIPE
    const int one = 1;
    ::setsockopt(fd, SOL_SOCKET, SO_NOSIGPIPE, &one, sizeof one);
#else
    (void) fd;
#endif
}

int newShm() {
    static std::atomic<uint32_t> made { 0 };
    const std::string name = "/s88p_" + std::to_string(::getpid()) + "_" + std::to_string(++made); // (a Mac's may have 31 letters)
    ::shm_unlink(name.c_str());
    const int fd = ::shm_open(name.c_str(), O_CREAT | O_EXCL | O_RDWR, 0600);
    if (fd < 0) return -1;
    ::shm_unlink(name.c_str()); // (the worker is born with it open: nobody else can find it, and a crash leaves nothing behind)
    if (::ftruncate(fd, off_t(sizeof(ShmLine))) != 0) { ::close(fd); return -1; }
    ::fcntl(fd, F_SETFD, FD_CLOEXEC);
    return fd;
}

ShmLine* mapShm(int fd) {
    void* const p = ::mmap(nullptr, sizeof(ShmLine), PROT_READ | PROT_WRITE, MAP_SHARED, fd, 0);
    if (p == MAP_FAILED) return nullptr;
    (void) ::mlock(p, sizeof(ShmLine)); // (it may be refused: then the first touch of a page is slow, once)
    return static_cast<ShmLine*>(p);
}

void unmapShm(ShmLine* b) {
    if (b != nullptr) ::munmap(b, sizeof(ShmLine));
}
#endif // S88_HAS_POSIX_IPC

Json specToJson(const PluginSlotSpec& s) {
    Json o = Json::object();
    o.set("pluginId", s.pluginId);
    o.set("name", s.name);
    o.set("vendor", s.vendor);
    o.set("bundlePath", s.bundlePath);
    o.set("format", std::string(pluginFormatName(s.format)));
    o.set("isInstrument", s.isInstrument);
    o.set("bypass", s.bypass);
    o.set("latencySamples", s.reportedLatencySamples);
    o.set("state", std::string(pluginStateName(s.state)));
    if (!s.lastError.empty()) o.set("lastError", s.lastError);
    return o;
}

PluginSlotSpec specFromJson(const Json& j) {
    PluginSlotSpec s;
    if (!j.isObject()) return s;
    s.pluginId = j["pluginId"].str("");
    s.name = j["name"].str(s.pluginId);
    s.vendor = j["vendor"].str("");
    s.bundlePath = j["bundlePath"].str("");
    s.format = pluginFormatFrom(j["format"].str("CLAP"));
    s.isInstrument = j["isInstrument"].num(0) != 0;
    s.bypass = j["bypass"].num(0) != 0;
    s.reportedLatencySamples = j["latencySamples"].integer(0);
    return s;
}

Json paramsToJson(const std::vector<PluginParamDesc>& list) {
    Json a = Json::array();
    for (const auto& p : list) {
        Json o = Json::object();
        o.set("id", double(p.id));
        o.set("name", p.name);
        o.set("unit", p.unit);
        o.set("text", p.text);
        o.set("def", p.defVal);
        o.set("value", p.value);
        o.set("steps", p.steps);
        o.set("automatable", p.automatable);
        a.push(o);
    }
    return a;
}

std::vector<PluginParamDesc> paramsFromJson(const Json& j) {
    std::vector<PluginParamDesc> list;
    for (const auto& o : j.items()) {
        PluginParamDesc p;
        p.id = uint32_t(o["id"].num(0));
        p.name = o["name"].str("");
        p.unit = o["unit"].str("");
        p.text = o["text"].str("");
        p.defVal = float(o["def"].num(0));
        p.value = float(o["value"].num(0));
        p.steps = o["steps"].integer(0);
        p.automatable = o["automatable"].num(1) != 0;
        list.push_back(std::move(p));
    }
    return list;
}

namespace {
constexpr const char* whats[] = { "opened", "closed", "moved", "key" };
}
Json windowToJson(const PluginWindowNews& n) {
    Json o = Json::object();
    o.set("what", std::string(whats[n.what]));
    if (n.what == PluginWindowNews::Moved) { o.set("id", double(n.id)); o.set("value", n.value); }
    if (!n.text.empty()) o.set("text", n.text);
    return o;
}
PluginWindowNews windowFromJson(const Json& j) {
    PluginWindowNews n;
    const std::string what = j["what"].str("");
    for (int i = 0; i < 4; ++i) if (what == whats[i]) n.what = PluginWindowNews::What(i);
    n.id = uint32_t(j["id"].num(0));
    n.value = float(j["value"].num(0));
    n.text = j["text"].str("");
    return n;
}

} // namespace s88::host
