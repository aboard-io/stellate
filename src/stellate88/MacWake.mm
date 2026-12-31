// macOS standalone app wake observer: forwards NSWorkspaceDidWakeNotification
// to the active Processor's PluginHostManager so workers receive wake grace.
#import <AppKit/AppKit.h>
#include <mutex>
#include <vector>

extern void (*s88RegisterWakeCallback)(void (*)(void*), void*);
extern void (*s88UnregisterWakeCallback)(void*);

namespace {

struct WakeEntry {
    void (*fn)(void*) = nullptr;
    void* ctx = nullptr;
};

std::mutex wakeMu;
std::vector<WakeEntry> wakeEntries;
id wakeObserver = nil;

void ensureObserverLocked() {
    if (wakeObserver != nil) return;
    NSNotificationCenter* nc = [[NSWorkspace sharedWorkspace] notificationCenter];
    wakeObserver = [nc addObserverForName:NSWorkspaceDidWakeNotification
                                   object:nil
                                    queue:nil
                               usingBlock:^(NSNotification*) {
        std::vector<WakeEntry> copy;
        {
            std::lock_guard<std::mutex> lock(wakeMu);
            copy = wakeEntries;
        }
        for (const auto& e : copy) {
            if (e.fn) e.fn(e.ctx);
        }
    }];
}

void removeObserverLocked() {
    if (wakeObserver == nil) return;
    NSNotificationCenter* nc = [[NSWorkspace sharedWorkspace] notificationCenter];
    [nc removeObserver:wakeObserver];
    wakeObserver = nil;
}

void registerWake(void (*fn)(void*), void* ctx) {
    if (!fn) return;
    std::lock_guard<std::mutex> lock(wakeMu);
    for (auto& e : wakeEntries) {
        if (e.ctx == ctx) { e.fn = fn; return; }
    }
    wakeEntries.push_back({ fn, ctx });
    ensureObserverLocked();
}

void unregisterWake(void* ctx) {
    std::lock_guard<std::mutex> lock(wakeMu);
    for (auto it = wakeEntries.begin(); it != wakeEntries.end();) {
        if (it->ctx == ctx) it = wakeEntries.erase(it);
        else ++it;
    }
    if (wakeEntries.empty()) removeObserverLocked();
}

const bool installed = [] {
    s88RegisterWakeCallback = registerWake;
    s88UnregisterWakeCallback = unregisterWake;
    return true;
}();

} // namespace
