// SPDX-License-Identifier: MIT
// Exercise the real AU dispatch guards, with no component registration.
#include <AudioToolbox/AudioUnitUtilities.h>
#include <AudioUnitSDK/AUBase.h>
#include "detail/auv2/auv2_shared.h"
#include "detail/os/osutil.h"
#include "detail/clap/automation.h"
#include <iostream>
#include <utility>
#include <unistd.h>
#include <algorithm>
#include <functional>
#include <thread>
#include <mutex>
#include <atomic>
#include <vector>

#define CHECK(x) do { if (!(x)) { std::cerr << __LINE__ << ": " #x "\n"; std::abort(); } } while (0)

using ID = AudioUnitPropertyID;
using Listener = std::function<void(ID)>;
constexpr ID list = kAudioUnitProperty_ParameterList, info = kAudioUnitProperty_ParameterInfo,
             preset = kAudioUnitProperty_PresentPreset, state = kAudioUnitProperty_ClassInfo,
             bypass = kAudioUnitProperty_BypassEffect, presets = kAudioUnitProperty_FactoryPresets;
extern "C" void *CHECK_FACTORY(const AudioComponentDescription *);

static std::function<void(const AudioUnitEvent &)> notify;
extern "C" OSStatus AUEventListenerNotify(AUEventListenerRef, void *, const AudioUnitEvent *event) {
    if (notify) notify(*event);
    return noErr;
}

struct Unit {
    AudioComponentPlugInInterface *u;
    ausdk::AUBase *wrapper;
    Clap::IHost &host() { return dynamic_cast<Clap::IHost &>(*wrapper); }
    Clap::IAutomation &edits() { return dynamic_cast<Clap::IAutomation &>(*wrapper); }
    void idle() { dynamic_cast<os::IPlugObject &>(*wrapper).onIdle(); }

    Unit() {
        AudioComponentDescription desc{};
        u = static_cast<AudioComponentPlugInInterface *>(CHECK_FACTORY(&desc));
        CHECK(u);
        // There is no registered component instance in this harness.
        OSStatus (*open)(void *, AudioComponentInstance) = u->Open;
        CHECK(!open(u, nullptr));
        auto *storage = reinterpret_cast<ausdk::AudioComponentPlugInInstance *>(u);
        wrapper = reinterpret_cast<ausdk::AUBase *>(&storage->mInstanceStorage);
    }
    Unit(const Unit &) = delete;
    ~Unit() { if (u) close(); }
    void close() {
        auto *instance = std::exchange(u, nullptr);
        CHECK(!instance->Close(instance));
    }
    template<class T> T get(ID id) {
        using Get = OSStatus (*)(void *, ID, UInt32, UInt32, void *, UInt32 *);
        T result{};
        UInt32 size = sizeof result;
        CHECK(!reinterpret_cast<Get>(u->Lookup(kAudioUnitGetPropertySelect))(u,id,0,0,&result,&size));
        return result;
    }
    // Observe physical reclamation without extending the unit's lifetime.
    std::weak_ptr<ausdk::AUMutex> lifetime() {
        return get<free_audio::auv2_wrapper::ui_connection>(
            kAudioUnitProperty_ClapWrapper_UIConnection_id)._mainThreadMutex;
    }
    template<class T> void set(ID id, T value) {
        using Set = OSStatus (*)(void *, ID, UInt32, UInt32, const void *, UInt32);
        CHECK(!reinterpret_cast<Set>(u->Lookup(kAudioUnitSetPropertySelect))(u,id,0,0,&value,sizeof value));
    }
    std::vector<UInt32> ids() {
        using Get = OSStatus (*)(void *, ID, UInt32, UInt32, void *, UInt32 *);
        auto read = reinterpret_cast<Get>(u->Lookup(kAudioUnitGetPropertySelect));
        UInt32 size = 0;
        CHECK(!read(u,list,0,0,nullptr,&size) && size);
        std::vector<UInt32> values(size / sizeof(UInt32));
        CHECK(!read(u,list,0,0,values.data(),&size) && size == values.size()*sizeof(UInt32));
        return values;
    }
    void write(UInt32 id, float value) {
        using Write = OSStatus (*)(void *, UInt32, UInt32, UInt32, float, UInt32);
        CHECK(!reinterpret_cast<Write>(u->Lookup(kAudioUnitSetParameterSelect))(u,id,0,0,value,0));
    }
    void listen(ID id, Listener &listener, bool remove = false) {
        using Change = OSStatus (*)(void *, ID, AudioUnitPropertyListenerProc, void *);
        auto method = reinterpret_cast<Change>(u->Lookup(remove ?
            kAudioUnitRemovePropertyListenerWithUserDataSelect : kAudioUnitAddPropertyListenerSelect));
        CHECK(!method(u,id,[](void *ctx, AudioUnit, ID property, UInt32 scope, UInt32 element) {
            CHECK(!scope && !element);
            (*static_cast<Listener *>(ctx))(property);
        }, &listener));
    }
};

// The reader owns the host's lock before the setter calls out. It must be
// able to read the list and change the listener set before releasing it.
static void inversion(bool workerSets) {
    Unit unit;
    auto expected = unit.ids();
    auto bank = unit.get<CFArrayRef>(presets);
    CHECK(bank && CFArrayGetCount(bank));
    auto choice = *static_cast<const AUPreset *>(CFArrayGetValueAtIndex(bank,0));
    auto saved = unit.get<CFPropertyListRef>(state);
    std::mutex host;
    std::atomic<bool> ready{}, entered{};
    std::thread::id setter;
    std::vector<ID> seen;
    Listener extra = [](ID) { CHECK(false); };
    Listener record = [&](ID id) {
        CHECK(std::this_thread::get_id() == setter);
        entered = true;
        std::lock_guard lock(host);
        CHECK(unit.ids() == expected);
        std::thread readBack([&] { CHECK(unit.ids() == expected); });
        readBack.join();
        seen.push_back(id);
    };
    for (auto id : {list,info,state,preset,bypass}) unit.listen(id,record);
    auto read = [&] {
        std::lock_guard lock(host);
        ready = true;
        while (!entered) std::this_thread::yield();
        CHECK(unit.ids() == expected);
        for (int i=0;i<80;++i) unit.listen(preset,extra);
        unit.listen(preset,extra,true);
    };
    auto change = [&] {
        setter = std::this_thread::get_id();
        while (!ready) std::this_thread::yield();
        unit.set(preset,choice);
        CHECK(seen == (CHECK_LABELS ? std::vector<ID>{list,info,state,preset} : std::vector<ID>{preset}));
        seen.clear();
        unit.set(state,saved);
        CHECK(seen == (CHECK_LABELS ? std::vector<ID>{list,info,preset} : std::vector<ID>{preset}));
        seen.clear();
        unit.set(bypass,UInt32(1));
        CHECK(seen == std::vector<ID>{bypass});
    };
    std::thread other([&] { if (workerSets) change(); else read(); });
    if (workerSets) read(); else change();
    other.join();
    seen.clear();
    unit.idle();
    CHECK(seen.empty());
    CFRelease(saved);
    CFRelease(bank);
}

static void renderError() {
    Unit unit;
    int calls = 0;
    Listener read = [&](ID id) {
        CHECK(unit.get<OSStatus>(id) == kAudioUnitErr_Uninitialized);
        ++calls;
    };
    unit.listen(kAudioUnitProperty_LastRenderError,read);
    AudioUnitRenderActionFlags flags{};
    AudioBufferList buffers{};
    for (int i=0;i<2;++i) {
        CHECK(unit.wrapper->DoRender(flags,{},0,1,buffers) == kAudioUnitErr_Uninitialized);
        CHECK(calls == i);
        unit.idle();
        unit.idle();
        CHECK(calls == i+1);
    }
}

static void removal() {
    Unit unit;
    int calls = 0;
    Listener removed = [](ID) { CHECK(false); };
    Listener first = [&](ID id) {
        unit.listen(id,removed,true);
        unit.listen(id,removed); // a new registration must not revive the old one
        std::thread worker([&] { unit.listen(info,removed,true); });
        worker.join();
        ++calls;
    };
    unit.listen(list,first);
    unit.listen(list,removed);
    unit.listen(info,removed);
    unit.host().param_rescan(CLAP_PARAM_RESCAN_INFO);
    CHECK(calls == 1);
}

static void scheduled() {
    Unit unit;
    auto ids = unit.ids();
    CHECK(ids.size() > 2);
    size_t count = 0;
    notify = [&](const AudioUnitEvent &event) {
        CHECK(event.mArgument.mParameter.mParameterID != ids.back());
        if (++count != 1) return;
        AudioUnitParameterEvent write{};
        write.parameter = ids.back();
        write.eventType = kParameterEvent_Immediate;
        write.eventValues.immediate = {1,0};
        using Schedule = OSStatus (*)(void *, const AudioUnitParameterEvent *, UInt32);
        CHECK(!reinterpret_cast<Schedule>(unit.u->Lookup(kAudioUnitScheduleParametersSelect))(unit.u,&write,1));
    };
    unit.host().param_rescan(CLAP_PARAM_RESCAN_VALUES);
    notify = {};
    CHECK(count == ids.size()-1);
}

static void throwing() {
    Unit unit;
    size_t calls = 0;
    Listener bad = [](ID) { throw 1; };
    Listener good = [&](ID) { ++calls; };
    unit.listen(list,bad);
    unit.listen(list,good);
    unit.host().param_rescan(CLAP_PARAM_RESCAN_INFO);
    CHECK(calls == 1);
    calls = 0;
    notify = [&](const AudioUnitEvent &) { if (++calls == 1) throw 2; };
    unit.host().param_rescan(CLAP_PARAM_RESCAN_VALUES);
    notify = {};
    CHECK(calls == unit.ids().size());
}

static void nested() {
    Unit unit;
    auto count = unit.ids().size();
    std::vector<size_t> positions;
    size_t values = 0;
    Listener changed = [&](ID) { positions.push_back(values); };
    unit.listen(kAudioUnitProperty_Latency,changed);
    notify = [&](const AudioUnitEvent &event) {
        CHECK(event.mEventType == kAudioUnitEvent_ParameterValueChange);
        ++values;
    };
    {
        // Same recursive entry used by the Cocoa view. Two rescans must
        // survive and retain their positions relative to property events.
        ausdk::AUEntryGuard guard(unit.wrapper->GetMutex());
        unit.host().latency_changed();
        unit.host().param_rescan(CLAP_PARAM_RESCAN_VALUES);
        unit.host().latency_changed();
        unit.host().param_rescan(CLAP_PARAM_RESCAN_VALUES);
        unit.host().latency_changed();
        CHECK(!values && positions.empty());
    }
    CHECK((positions == std::vector<size_t>{0,count,2*count}));
    notify = {};
}

static void events() {
    Unit unit;
    auto ids = unit.ids();
    CHECK(ids.size() > 2);
    auto *w = unit.wrapper;
    std::vector<UInt32> values;
    notify = [&](const AudioUnitEvent &event) {
        CHECK(event.mEventType == kAudioUnitEvent_ParameterValueChange);
        values.push_back(event.mArgument.mParameter.mParameterID);
        if (values.size() == 1) {
            std::thread reader([&] { CHECK(unit.ids() == ids); });
            reader.join();
            unit.write('byps',0);
        }
    };
    unit.host().param_rescan(CLAP_PARAM_RESCAN_VALUES);
    CHECK(values.size() == ids.size()-1 && std::count(values.begin(),values.end(),UInt32('byps')) == 0);
    unit.idle();
    CHECK(values.size() == ids.size()-1);

    std::vector<UInt32> log;
    notify = [&](const AudioUnitEvent &event) {
        CHECK(event.mArgument.mParameter.mParameterID == ids.front());
        std::thread reader([&] { CHECK(unit.ids() == ids); });
        reader.join();
        log.push_back(event.mEventType);
    };
    Listener dirty = [&](ID) { log.push_back(100); };
    unit.listen(state,dirty);
    unit.edits().onBeginEdit(ids.front());
    clap_event_param_value_t edit{};
    edit.param_id = ids.front();
    unit.edits().onPerformEdit(&edit);
    unit.host().param_rescan(CLAP_PARAM_RESCAN_INFO);
    unit.idle();
    CHECK((log == std::vector<UInt32>{kAudioUnitEvent_BeginParameterChangeGesture,
                                     kAudioUnitEvent_ParameterValueChange}));
    unit.edits().onEndEdit(ids.front());
    unit.idle();
    CHECK((log == std::vector<UInt32>{kAudioUnitEvent_BeginParameterChangeGesture,
                                     kAudioUnitEvent_ParameterValueChange,
                                     kAudioUnitEvent_EndParameterChangeGesture,100}));
    notify = {};

    // Exercise the virtual itself, bypassing SDK serialization like a
    // concurrent reader of the tree during a CLAP-initiated refresh.
    std::atomic<bool> running{true}, started{};
    std::thread reader([&] {
        std::vector<UInt32> out(ids.size());
        while (running) {
            started = true;
            UInt32 count = 0;
            CHECK(!w->GetParameterList(0,out.data(),count) && count == ids.size() && out == ids);
        }
    });
    while (!started) std::this_thread::yield();
    for (int i=0;i<32;++i) unit.host().param_rescan(CLAP_PARAM_RESCAN_INFO);
    running = false;
    reader.join();
}

static void tick() { CFRunLoopRunInMode(kCFRunLoopDefaultMode,0.025,false); }

static void closeTiming() {
    Unit workerUnit;
    using Init = OSStatus (*)(void *);
    CHECK(!reinterpret_cast<Init>(workerUnit.u->Lookup(kAudioUnitInitializeSelect))(workerUnit.u));
    auto life = workerUnit.lifetime();
    std::thread worker([&] { workerUnit.close(); });
    worker.join();
    CHECK(life.expired());

    Unit plugin;
    life = plugin.lifetime();
    Listener close = [&](ID) {
        std::thread closer([&] { plugin.close(); });
        closer.join();
    };
    plugin.listen(kAudioUnitProperty_Latency,close);
    plugin.host().latency_changed();
    CHECK(!plugin.u && !life.expired());
    tick();
    CHECK(life.expired());
}

static void disposal() {
    Unit unit;
    int calls = 0;
    Listener late = [](ID) { CHECK(false); };
    Listener first = [&](ID id) {
        CHECK(!unit.ids().empty());
        unit.listen(id,first,true);
        for (int i=0;i<100;++i) unit.listen(id,late);
        ++calls;
    };
    Listener last = [&](ID) { ++calls; unit.close(); };
    unit.listen(preset,first);
    unit.listen(preset,last);
    unit.listen(preset,late);
    unit.set(preset,AUPreset{-1,CFSTR("Custom")});
    CHECK(calls == 2 && !unit.u);

    Unit other;
    auto otherLife = other.lifetime();
    notify = [&](const AudioUnitEvent &) { ++calls; other.close(); };
    other.host().param_rescan(CLAP_PARAM_RESCAN_VALUES);
    notify = {};
    CHECK(calls == 3 && !other.u && !otherLife.expired());
    tick();
    CHECK(otherLife.expired());

    // Main closes during a worker announcement. Neither side can wait
    // for the other to unwind, and no later listener may run.
    Unit busy;
    auto alive = busy.lifetime();
    std::atomic<bool> inside{}, resume{};
    Listener wait = [&](ID) {
        inside = true;
        while (!resume) std::this_thread::yield();
    };
    busy.listen(preset,wait);
    busy.listen(preset,late);
    std::thread setter([&] { busy.set(preset,AUPreset{-1,CFSTR("Worker")}); });
    while (!inside) std::this_thread::yield();
    busy.close();
    CHECK(!alive.expired());
    resume = true;
    setter.join();
    CHECK(alive.expired());

    // One timer snapshot contains both units. Destroy the second from
    // the first callback and close the first off-main during that callback.
    Unit a, b;
    Listener idle = [&](ID id) {
        CHECK(id == bypass && a.get<UInt32>(bypass));
        a.listen(id,idle,true);
        b.close();
        std::thread worker([&] { CHECK(!a.ids().empty()); a.close(); });
        worker.join();
        ++calls;
    };
    a.listen(bypass,idle);
    a.listen(bypass,late);
    b.listen(bypass,late);
    a.write('byps',1);
    b.write('byps',1);
    tick();
    CHECK(calls == 4 && !a.u && !b.u);
}

int main() {
    alarm(20);
    renderError();
    removal();
    scheduled();
    throwing();
    closeTiming();
    inversion(true);
    inversion(false);
    nested();
    events();
    disposal();
    std::atomic<bool> done{};
    std::vector<std::weak_ptr<ausdk::AUMutex>> lifetimes;
    std::thread churn([&] {
        for (int i=0;i<24;++i) {
            Unit unit;
            lifetimes.push_back(unit.lifetime());
            unit.write('byps',1);
        }
        done = true;
    });
    while (!done) tick();
    churn.join();
    tick();
    for (auto &life : lifetimes) CHECK(life.expired());
    std::cout << "AU listener checks passed\n";
}
