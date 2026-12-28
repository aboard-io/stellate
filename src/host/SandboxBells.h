// What the socket cannot carry between the app and a plug-in's process: two semaphores, and the audio device's workgroup.
// On a Mac both are Mach ports, which only a Mach message can hand over, so the app opens a door under a name of its own,
// the worker knocks once, and from then on the app can send it a port at any time. Elsewhere the semaphores lie in memory
// that both have, and there is no workgroup.
#pragma once
#include "SandboxProtocol.h"

#if S88_HAS_POSIX_IPC
#if defined(__APPLE__)
#include <mach/mach.h>
#else
#include <semaphore.h>
#endif

namespace s88::host {

// One rings and the other waits. Neither call allocates or takes a lock
class Bell {
public:
    Bell() = default;
    ~Bell();
    Bell(const Bell&) = delete;
    Bell& operator=(const Bell&) = delete;
    void ring();
    bool wait(int64_t ns); // false: it was not rung in that time, or the other side is gone
#if defined(__APPLE__)
    bool make();
    void take(mach_port_t p) { port = p; }
    mach_port_t port = MACH_PORT_NULL;
    bool own = false;
#else
    sem_t* sem = nullptr;
#endif
};

// The app's side of the door, and the worker's
class Door {
public:
    Door() = default;
    ~Door();
    Door(const Door&) = delete;
    Door& operator=(const Door&) = delete;
    // the app's
    bool open();                             // name: what the worker is told
    bool meet(int ms);                       // the worker has knocked
    // the worker's
    bool knock(const std::string& at);
    std::string name;
#if defined(__APPLE__)
    bool send(mach_port_t p);
    mach_port_t receive(int ms);             // MACH_PORT_NULL: nothing came
private:
    mach_port_t inbox = MACH_PORT_NULL, peer = MACH_PORT_NULL;
#endif
};

// This thread is one the audio device waits for: it must be done a block after it is woken, every block
void audioThreadPriority(double sampleRate, int block);

// The workgroup of an audio device's own thread, as a port to send (0: there is none). By the device's name as JUCE has
// it; empty: the default output
uint32_t deviceWorkgroupPort(const std::string& deviceName);

// This thread in a workgroup that came as a port. Joined and left by the thread itself
class Membership {
public:
    ~Membership() { leave(); }
    bool join(uint32_t port); // (takes the port over; what it was in before is left)
    void leave();
private:
    void* group = nullptr;
    alignas(16) unsigned char token[128] = {};
    bool in = false;
};

} // namespace s88::host
#endif
