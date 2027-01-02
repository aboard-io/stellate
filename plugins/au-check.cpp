// SPDX-License-Identifier: MIT
// Exercise the shipped factory and SDK dispatch table without registration.
#include <AudioToolbox/AudioToolbox.h>
#include <dlfcn.h>
#include <filesystem>
#include <iostream>
#include <string>
#include <vector>

#define CHECK(x) do { if (!(x)) { std::cerr << __LINE__ << ": " #x "\n"; return 1; } } while (0)

int main(int argc, char **argv) {
    CHECK(argc > 2);
    auto lib = dlopen(argv[1], RTLD_LOCAL | RTLD_NOW);
    if (!lib) std::cerr << dlerror() << "\n";
    CHECK(lib);
    CHECK((argc-2)%3 == 0);
    for (int i = 2; i < argc; i+=3) {
        std::string code(argv[i]);
        auto factory = reinterpret_cast<AudioComponentFactoryFunction>(
            dlsym(lib, ("wrapAsAUV2_" + code + "Factory").c_str()));
        CHECK(factory);
        AudioComponentDescription desc{};
        desc.componentType = std::string(argv[i+1]) == "aufx" ? 'aufx' : 'aumu';
        desc.componentManufacturer = 'Stlt';
        for (char c : code) desc.componentSubType = desc.componentSubType * 256 + c;
        auto unit = factory(&desc);
        CHECK(unit && unit->Open(unit, nullptr) == noErr);
        constexpr auto scope = kAudioUnitScope_Global;
        using Info = OSStatus (*)(void *, UInt32, UInt32, UInt32, UInt32 *, Boolean *);
        using Get = OSStatus (*)(void *, UInt32, UInt32, UInt32, void *, UInt32 *);
        using Set = OSStatus (*)(void *, UInt32, UInt32, UInt32, const void *, UInt32);
        using Read = OSStatus (*)(void *, UInt32, UInt32, UInt32, float *);
        using Write = OSStatus (*)(void *, UInt32, UInt32, UInt32, float, UInt32);
        using Schedule = OSStatus (*)(void *, const AudioUnitParameterEvent *, UInt32);
        auto info = reinterpret_cast<Info>(unit->Lookup(kAudioUnitGetPropertyInfoSelect));
        auto get = reinterpret_cast<Get>(unit->Lookup(kAudioUnitGetPropertySelect));
        auto set = reinterpret_cast<Set>(unit->Lookup(kAudioUnitSetPropertySelect));
        auto read = reinterpret_cast<Read>(unit->Lookup(kAudioUnitGetParameterSelect));
        auto write = reinterpret_cast<Write>(unit->Lookup(kAudioUnitSetParameterSelect));
        auto schedule = reinterpret_cast<Schedule>(unit->Lookup(kAudioUnitScheduleParametersSelect));
        CHECK(info && get && set && read && write && schedule);
        double tail=0;
        UInt32 tailSize=sizeof tail;
        CHECK(!get(unit,kAudioUnitProperty_TailTime,scope,0,&tail,&tailSize));
        CHECK(tail>0 && (tail>1000 || tail==int(tail)));
        Boolean writable = true;
        UInt32 size = 0;
        CHECK(!info(unit,kAudioUnitProperty_ParameterList,scope,0,&size,&writable) && size);
        std::vector<UInt32> ids(size/sizeof(UInt32));
        CHECK(!get(unit,kAudioUnitProperty_ParameterList,scope,0,ids.data(),&size));
        const auto id = ids.front();
        float value = 0, after = 0;
        CHECK(!read(unit,id,scope,0,&value));
        CHECK(write(unit,id,scope,1,value ? 0 : 1,0) == kAudioUnitErr_InvalidElement);
        CHECK(!read(unit,id,scope,0,&after) && value == after);
        AudioUnitParameterEvent event{};
        event.scope = scope;
        event.parameter = UINT32_MAX;
        event.eventType = kParameterEvent_Immediate;
        CHECK(schedule(unit,&event,1) == kAudioUnitErr_InvalidParameter);
        event.eventType = kParameterEvent_Ramped;
        event.eventValues.ramp.durationInFrames = 64;
        CHECK(schedule(unit,&event,1) == kAudioUnitErr_InvalidParameter);
        event.parameter = id;
        CHECK(!schedule(unit,&event,1));

        constexpr auto text = kAudioUnitProperty_ParameterStringFromValue;
        AudioUnitParameterStringFromValue current{id,nullptr,nullptr}, exact{id,&value,nullptr};
        CHECK(!info(unit,text,scope,0,&size,&writable) && size == sizeof(current) && !writable);
        CHECK(!get(unit,text,scope,0,&current,&size) && current.outString);
        CHECK(!get(unit,text,scope,0,&exact,&size) && exact.outString);
        CHECK(CFEqual(current.outString,exact.outString));
        CFRelease(current.outString);
        CFRelease(exact.outString);

        AudioUnitCocoaViewInfo ui{};
        size = sizeof(ui);
        CHECK(!get(unit,kAudioUnitProperty_CocoaUI,scope,0,&ui,&size));
        UInt8 path[4096];
        CHECK(CFURLGetFileSystemRepresentation(ui.mCocoaAUViewBundleLocation,true,path,sizeof(path)));
        CHECK(std::filesystem::equivalent(reinterpret_cast<char *>(path),
            std::filesystem::path(argv[1]).parent_path().parent_path().parent_path()));
        CFRelease(ui.mCocoaAUViewBundleLocation);
        CFRelease(ui.mCocoaAUViewClass[0]);
        CFArrayRef presets = nullptr;
        size = sizeof(presets);
        CHECK(!get(unit,kAudioUnitProperty_FactoryPresets,scope,0,&presets,&size) && presets);
        CHECK(CFArrayGetCount(presets) == std::stoi(argv[i+2]));
        CFRelease(presets);

        constexpr auto midi = kAudioUnitProperty_MIDIOutputCallbackInfo;
        CFArrayRef ports = nullptr;
        size = sizeof(ports);
        if (code == "StCw") {
            CHECK(!info(unit,midi,scope,0,&size,&writable) && size == sizeof(ports));
            CHECK(!get(unit,midi,scope,0,&ports,&size) && ports && CFArrayGetCount(ports)==1);
            CFRelease(ports);
        } else {
            CHECK(info(unit,midi,scope,0,&size,&writable) == kAudioUnitErr_InvalidProperty);
            size = sizeof(ports);
            CHECK(get(unit,midi,scope,0,&ports,&size) == kAudioUnitErr_InvalidProperty);
            CHECK(set(unit,midi,scope,0,&ports,sizeof(ports)) == kAudioUnitErr_PropertyNotWritable);
            AUMIDIOutputCallbackStruct callback{};
            CHECK(set(unit,kAudioUnitProperty_MIDIOutputCallback,scope,0,&callback,sizeof(callback)) == kAudioUnitErr_InvalidProperty);
        }
        UInt32 mpe = 0;
        CHECK(!info(unit,kAudioUnitProperty_SupportsMPE,scope,0,&size,&writable) && !writable && size == 4);
        CHECK(!get(unit,kAudioUnitProperty_SupportsMPE,scope,0,&mpe,&size));
        CHECK(mpe == (std::string(" StMo StVo ").find(" "+code+" ") != std::string::npos));

        AUPreset before{}, later{};
        size = sizeof(before);
        CHECK(!get(unit,kAudioUnitProperty_PresentPreset,scope,0,&before,&size));
        auto restore = [&](CFPropertyListRef state) {
            return set(unit,kAudioUnitProperty_ClassInfo,scope,0,&state,sizeof(state));
        };
        CHECK(restore(CFSTR("bad")) == kAudioUnitErr_InvalidPropertyValue);
        auto state = CFDictionaryCreateMutable(nullptr,0,&kCFTypeDictionaryKeyCallBacks,&kCFTypeDictionaryValueCallBacks);
        CHECK(restore(state) == kAudioUnitErr_InvalidPropertyValue);
        auto corrupt = CFDataCreate(nullptr,reinterpret_cast<const UInt8 *>("broken"),6);
        CFDictionarySetValue(state,CFSTR("data"),corrupt);
        CFDictionarySetValue(state,CFSTR("name"),CFSTR("Rejected"));
        CHECK(restore(state) == kAudioUnitErr_InvalidPropertyValue);
        CHECK(!get(unit,kAudioUnitProperty_PresentPreset,scope,0,&later,&size));
        CHECK(before.presetNumber == later.presetNumber && CFEqual(before.presetName,later.presetName));
        CFRelease(before.presetName);
        CFRelease(later.presetName);
        CFRelease(corrupt);
        CFRelease(state);
        CFPropertyListRef saved = nullptr;
        size = sizeof(saved);
        CHECK(!get(unit,kAudioUnitProperty_ClassInfo,scope,0,&saved,&size) && saved);
        CHECK(!restore(saved));
        CFRelease(saved);
        if (code == "StMo") {
            // Render real audio for Model (preset 0) through the AUv2 dispatch table.
            using Init = OSStatus (*)(void *);
            using Uninit = OSStatus (*)(void *);
            using Render = OSStatus (*)(void *, AudioUnitRenderActionFlags *, const AudioTimeStamp *, UInt32, UInt32, AudioBufferList *);
            using Midi = OSStatus (*)(void *, UInt32, UInt32, UInt32, UInt32);
            auto init = reinterpret_cast<Init>(unit->Lookup(kAudioUnitInitializeSelect));
            auto uninit = reinterpret_cast<Uninit>(unit->Lookup(kAudioUnitUninitializeSelect));
            auto render = reinterpret_cast<Render>(unit->Lookup(kAudioUnitRenderSelect));
            auto midiEvt = reinterpret_cast<Midi>(unit->Lookup(kMusicDeviceMIDIEventSelect));
            CHECK(init && uninit && render && midiEvt);
            CHECK(!init(unit));
            CHECK(!midiEvt(unit, 0x90, 60, 100, 0));
            constexpr UInt32 frames = 512;
            std::vector<float> left(frames, 0.f), right(frames, 0.f);
            double energy = 0;
            AudioTimeStamp ts{};
            ts.mFlags = kAudioTimeStampSampleTimeValid;
            for (int blk = 0; blk < 16; ++blk) {
                ts.mSampleTime = blk * frames;
                AudioUnitRenderActionFlags flags = 0;
                // Allocate room for 2 non-interleaved buffers.
                alignas(AudioBufferList) unsigned char raw[sizeof(AudioBufferList) + sizeof(AudioBuffer)]{};
                auto *abl = reinterpret_cast<AudioBufferList *>(raw);
                abl->mNumberBuffers = 2;
                abl->mBuffers[0] = {1, frames * sizeof(float), left.data()};
                abl->mBuffers[1] = {1, frames * sizeof(float), right.data()};
                CHECK(!render(unit, &flags, &ts, 0, frames, abl));
                for (UInt32 k = 0; k < frames; ++k) energy += left[k] * left[k] + right[k] * right[k];
            }
            CHECK(!uninit(unit));
            std::cout << "StMo AU render energy: " << energy << "\n";
            CHECK(energy > 1e-4);
        }
        CHECK(!unit->Close(unit));
        std::cout << code << " passed\n";
    }
}
