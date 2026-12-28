#include "SandboxBells.h"

#if S88_HAS_POSIX_IPC
#include <algorithm>
#include <cerrno>
#include <cstring>
#include <ctime>
#include <pthread.h>
#include <unistd.h>

#if defined(__APPLE__)
#include <CoreAudio/CoreAudio.h>
#include <mach/mach_time.h>
#include <mach/semaphore.h>
#include <mach/thread_policy.h>
#include <os/workgroup.h>
#include <servers/bootstrap.h>
#endif

namespace s88::host {

#if defined(__APPLE__)
// ================================================================ a Mac
Bell::~Bell() {
    if (port == MACH_PORT_NULL) return;
    if (own) semaphore_destroy(mach_task_self(), port);
    else mach_port_deallocate(mach_task_self(), port);
}
bool Bell::make() {
    own = semaphore_create(mach_task_self(), &port, SYNC_POLICY_FIFO, 0) == KERN_SUCCESS;
    return own;
}
void Bell::ring() { if (port != MACH_PORT_NULL) semaphore_signal(port); }
bool Bell::wait(int64_t ns) {
    if (port == MACH_PORT_NULL) return false;
    const int64_t until = externalNow() + ns;
    for (;;) {
        const int64_t left = std::max<int64_t>(0, until - externalNow());
        const mach_timespec_t t { unsigned(left / 1000000000), clock_res_t(left % 1000000000) };
        const kern_return_t r = semaphore_timedwait(port, t);
        if (r != KERN_ABORTED) return r == KERN_SUCCESS;
        if (left == 0) return false;
    }
}

namespace {
struct PortOut {
    mach_msg_header_t head;
    mach_msg_body_t body;
    mach_msg_port_descriptor_t port;
};
struct PortIn : PortOut { mach_msg_trailer_t trailer; char more[64]; };

bool sendPort(mach_port_t to, mach_port_t what, mach_msg_type_name_t how) {
    PortOut m {};
    m.head.msgh_bits = MACH_MSGH_BITS(MACH_MSG_TYPE_COPY_SEND, 0) | MACH_MSGH_BITS_COMPLEX;
    m.head.msgh_size = sizeof m;
    m.head.msgh_remote_port = to;
    m.body.msgh_descriptor_count = 1;
    m.port.name = what;
    m.port.disposition = how;
    m.port.type = MACH_MSG_PORT_DESCRIPTOR;
    return mach_msg(&m.head, MACH_SEND_MSG | MACH_SEND_TIMEOUT, sizeof m, 0, MACH_PORT_NULL, 1000, MACH_PORT_NULL) == KERN_SUCCESS;
}
mach_port_t receivePort(mach_port_t at, int ms) {
    PortIn m {};
    if (mach_msg(&m.head, MACH_RCV_MSG | MACH_RCV_TIMEOUT, 0, sizeof m, at, mach_msg_timeout_t(ms), MACH_PORT_NULL) != KERN_SUCCESS) return MACH_PORT_NULL;
    if ((m.head.msgh_bits & MACH_MSGH_BITS_COMPLEX) != 0 && m.body.msgh_descriptor_count == 1 && m.port.type == MACH_MSG_PORT_DESCRIPTOR) return m.port.name;
    mach_msg_destroy(&m.head);
    return MACH_PORT_NULL;
}
} // namespace

Door::~Door() {
    if (inbox != MACH_PORT_NULL) mach_port_mod_refs(mach_task_self(), inbox, MACH_PORT_RIGHT_RECEIVE, -1);
    if (peer != MACH_PORT_NULL) mach_port_deallocate(mach_task_self(), peer);
}
bool Door::open() {
    static std::atomic<uint32_t> made { 0 };
    name = "com.stellate88.plugin." + std::to_string(::getpid()) + "." + std::to_string(++made);
    return bootstrap_check_in(bootstrap_port, name.c_str(), &inbox) == KERN_SUCCESS;
}
bool Door::meet(int ms) {
    if (peer == MACH_PORT_NULL) peer = receivePort(inbox, ms);
    return peer != MACH_PORT_NULL;
}
bool Door::knock(const std::string& at) {
    mach_port_t app = MACH_PORT_NULL;
    if (bootstrap_look_up(bootstrap_port, at.c_str(), &app) != KERN_SUCCESS) return false;
    const bool ok = mach_port_allocate(mach_task_self(), MACH_PORT_RIGHT_RECEIVE, &inbox) == KERN_SUCCESS
        && sendPort(app, inbox, MACH_MSG_TYPE_MAKE_SEND);
    mach_port_deallocate(mach_task_self(), app);
    return ok;
}
bool Door::send(mach_port_t p) { return peer != MACH_PORT_NULL && p != MACH_PORT_NULL && sendPort(peer, p, MACH_MSG_TYPE_COPY_SEND); }
mach_port_t Door::receive(int ms) { return receivePort(inbox, ms); }

void audioThreadPriority(double sampleRate, int block) {
    mach_timebase_info_data_t tb {};
    mach_timebase_info(&tb);
    const double period = 1e9 * std::max(16, block) / std::max(8000.0, sampleRate) * double(tb.denom) / double(tb.numer);
    thread_time_constraint_policy_data_t p {};
    p.period = uint32_t(period);
    p.computation = uint32_t(std::min(period * 0.5, 50e6 * double(tb.denom) / double(tb.numer))); // (the kernel takes no more than 50 ms)
    p.constraint = uint32_t(period * 0.75);
    p.preemptible = 1;
    thread_policy_set(pthread_mach_thread_np(pthread_self()), THREAD_TIME_CONSTRAINT_POLICY,
                      reinterpret_cast<thread_policy_t>(&p), THREAD_TIME_CONSTRAINT_POLICY_COUNT);
}

uint32_t deviceWorkgroupPort(const std::string& deviceName) {
    if (__builtin_available(macOS 11.0, *)) {
        AudioObjectPropertyAddress a { kAudioHardwarePropertyDefaultOutputDevice, kAudioObjectPropertyScopeGlobal, kAudioObjectPropertyElementMain };
        AudioDeviceID id = kAudioObjectUnknown;
        UInt32 size = sizeof id;
        if (deviceName.empty()) AudioObjectGetPropertyData(kAudioObjectSystemObject, &a, 0, nullptr, &size, &id);
        else {
            a.mSelector = kAudioHardwarePropertyDevices;
            AudioObjectGetPropertyDataSize(kAudioObjectSystemObject, &a, 0, nullptr, &size);
            std::vector<AudioDeviceID> all(size / sizeof(AudioDeviceID));
            AudioObjectGetPropertyData(kAudioObjectSystemObject, &a, 0, nullptr, &size, all.data());
            for (const AudioDeviceID d : all) {
                CFStringRef s = nullptr;
                UInt32 n = sizeof s;
                const AudioObjectPropertyAddress named { kAudioObjectPropertyName, kAudioObjectPropertyScopeGlobal, kAudioObjectPropertyElementMain };
                if (AudioObjectGetPropertyData(d, &named, 0, nullptr, &n, &s) != noErr || s == nullptr) continue;
                char text[512] = {};
                CFStringGetCString(s, text, sizeof text, kCFStringEncodingUTF8);
                CFRelease(s);
                if (deviceName == text) { id = d; break; }
            }
        }
        if (id == kAudioObjectUnknown) return 0;
        os_workgroup_t wg = nullptr;
        UInt32 n = sizeof wg;
        const AudioObjectPropertyAddress group { kAudioDevicePropertyIOThreadOSWorkgroup, kAudioObjectPropertyScopeGlobal, kAudioObjectPropertyElementMain };
        if (AudioObjectGetPropertyData(id, &group, 0, nullptr, &n, &wg) != noErr || wg == nullptr) return 0;
        mach_port_t port = MACH_PORT_NULL;
        const int r = os_workgroup_copy_port(wg, &port);
        os_release(wg);
        return r == 0 ? port : 0;
    }
    return 0;
}

bool Membership::join(uint32_t port) {
    leave();
    if (port == 0) return false;
    if (__builtin_available(macOS 11.0, *)) {
        static_assert(sizeof(os_workgroup_join_token_s) <= sizeof token, "a workgroup's token fits");
        os_workgroup_t wg = os_workgroup_create_with_port("STELLATE 88 plug-in", port);
        mach_port_deallocate(mach_task_self(), port);
        if (wg == nullptr) return false;
        in = os_workgroup_join(wg, reinterpret_cast<os_workgroup_join_token_t>(token)) == 0;
        if (in) group = wg;
        else os_release(wg);
    }
    return in;
}
void Membership::leave() {
    if (!in) return;
    if (__builtin_available(macOS 11.0, *)) {
        auto wg = static_cast<os_workgroup_t>(group);
        os_workgroup_leave(wg, reinterpret_cast<os_workgroup_join_token_t>(token));
        os_release(wg);
    }
    group = nullptr;
    in = false;
}

#else
// ================================================================ elsewhere
Bell::~Bell() = default;
void Bell::ring() { if (sem != nullptr) ::sem_post(sem); }
bool Bell::wait(int64_t ns) {
    if (sem == nullptr) return false;
    timespec t {};
    ::clock_gettime(CLOCK_REALTIME, &t);
    const int64_t at = int64_t(t.tv_nsec) + std::max<int64_t>(0, ns);
    t.tv_sec += time_t(at / 1000000000);
    t.tv_nsec = long(at % 1000000000);
    int r = 0;
    while ((r = ::sem_timedwait(sem, &t)) != 0 && errno == EINTR) {}
    return r == 0;
}
Door::~Door() = default;
bool Door::open() { return true; }
bool Door::meet(int) { return true; }
bool Door::knock(const std::string&) { return true; }
void audioThreadPriority(double, int) {}
uint32_t deviceWorkgroupPort(const std::string&) { return 0; }
bool Membership::join(uint32_t) { return false; }
void Membership::leave() {}
#endif

} // namespace s88::host
#endif
