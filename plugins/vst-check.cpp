// Check the actual class list, including the class IDs used in existing sessions.
#include <CoreFoundation/CoreFoundation.h>
#include <dlfcn.h>
#include <algorithm>
#include <iostream>
#include <filesystem>
#include <cmath>
#define INIT_CLASS_IID
#include "pluginterfaces/base/ipluginbase.h"
#include "pluginterfaces/vst/ivstaudioprocessor.h"
#include "pluginterfaces/vst/ivstevents.h"
#include "pluginterfaces/vst/ivstprocesscontext.h"
#include "pluginterfaces/vst/ivsteditcontroller.h"
#include "pluginterfaces/vst/ivstmidicontrollers.h"
#include "pluginterfaces/vst/ivstunits.h"

#define CHECK(x) do { if (!(x)) { std::cerr << __LINE__ << ": " #x "\n"; return 1; } } while (0)

// One note, to be played at the head of a block.
struct OneNote : Steinberg::Vst::IEventList {
    bool on = false;
    Steinberg::tresult PLUGIN_API queryInterface(const Steinberg::TUID, void **o) override { *o = nullptr; return Steinberg::kNoInterface; }
    Steinberg::uint32 PLUGIN_API addRef() override { return 1; }
    Steinberg::uint32 PLUGIN_API release() override { return 1; }
    Steinberg::int32 PLUGIN_API getEventCount() override { return on; }
    Steinberg::tresult PLUGIN_API getEvent(Steinberg::int32, Steinberg::Vst::Event &e) override {
        e = {};
        e.type = Steinberg::Vst::Event::kNoteOnEvent;
        e.noteOn = {0, 60, 0, .8f, 0, 7};
        return Steinberg::kResultOk;
    }
    Steinberg::tresult PLUGIN_API addEvent(Steinberg::Vst::Event &) override { return Steinberg::kResultFalse; }
};

// What a host plays of a plug-in, and not only what stands in the buffer. Live keeps its record of a bus
// from block to block, and may ask for a block before it says setProcessing(true). That block is marked
// silent. A mark that nobody takes away mutes the plug-in for good, while its own meter still moves.
static double heard(Steinberg::Vst::IComponent *c, bool &early) {
    using namespace Steinberg;
    using namespace Steinberg::Vst;
    IAudioProcessor *proc = nullptr;
    if (c->queryInterface(IAudioProcessor::iid, (void **)&proc) != kResultOk) return -1;
    ProcessSetup setup{kRealtime, kSample32, 512, 48000};
    const bool takes = c->getBusCount(kAudio, kInput) > 0;
    proc->setupProcessing(setup);
    if (takes) c->activateBus(kAudio, kInput, 0, true);
    c->activateBus(kAudio, kOutput, 0, true);
    c->setActive(true);
    float signal[512]{}, left[512], right[512];
    float *in[] = {signal, signal}, *stereo[] = {left, right};
    AudioBusBuffers input, out;
    input.numChannels = out.numChannels = 2;
    input.channelBuffers32 = in;
    out.channelBuffers32 = stereo;
    OneNote note;
    ProcessContext clock{};
    clock.state = ProcessContext::kPlaying | ProcessContext::kTempoValid | ProcessContext::kProjectTimeMusicValid;
    clock.sampleRate = 48000;
    clock.tempo = 120;
    ProcessData block{};
    block.numSamples = 512;
    block.numInputs = takes;
    block.inputs = takes ? &input : nullptr;
    block.numOutputs = 1;
    block.outputs = &out;
    block.inputEvents = &note;
    block.processContext = &clock;
    std::fill_n(left, 512, 1.f);
    proc->process(block);
    early = out.silenceFlags == 3 && !left[0] && !left[511];
    proc->setProcessing(true);
    double energy = 0;
    for (int j = 0; j < 96; ++j) {
        note.on = j == 1;
        clock.projectTimeMusic = j * 512 / 24000.;
        for (int k = 0; k < 512; ++k) signal[k] = .1f * std::sin(.05f * (512 * j + k));
        if (proc->process(block) != kResultOk) return -1;
        for (int k = 0; k < 512; ++k)
            energy += (out.silenceFlags & 1 ? 0 : left[k] * left[k]) + (out.silenceFlags & 2 ? 0 : right[k] * right[k]);
    }
    proc->setProcessing(false);
    c->setActive(false);
    proc->release();
    return energy;
}

int main(int argc, char **argv) {
    CHECK(argc >= 5 && (argc-2)%3==0);
    auto root = std::filesystem::path(argv[1]).parent_path().parent_path().parent_path();
    auto url = CFURLCreateFromFileSystemRepresentation(nullptr,
        reinterpret_cast<const UInt8 *>(root.c_str()),root.string().size(),true);
    auto bundle = CFBundleCreate(nullptr,url);
    auto lib = dlopen(argv[1], RTLD_LOCAL | RTLD_NOW);
    CHECK(bundle && lib);
    auto enter = reinterpret_cast<bool (*)(CFBundleRef)>(dlsym(lib,"bundleEntry"));
    auto exit = reinterpret_cast<bool (*)()>(dlsym(lib,"bundleExit"));
    auto get = reinterpret_cast<Steinberg::IPluginFactory *(*)()>(dlsym(lib,"GetPluginFactory"));
    CHECK(enter && exit && get && enter(bundle));
    auto factory = get();
    CHECK(factory && factory->countClasses() == (argc-2)/3);
    for (int i=0; i<factory->countClasses(); ++i) {
        Steinberg::PClassInfo info{};
        CHECK(factory->getClassInfo(i,&info) == Steinberg::kResultOk);
        CHECK(std::string(info.name) == argv[3+3*i]);
        using namespace Steinberg;
        using namespace Steinberg::Vst;
        IComponent *c = nullptr;
        CHECK(factory->createInstance(info.cid,IComponent::iid,(void**)&c)==kResultOk && c);
        CHECK(c->initialize(nullptr)==kResultOk);
        IUnitInfo *units = nullptr;
        CHECK(c->queryInterface(IUnitInfo::iid,(void**)&units)==kResultOk && units);
        CHECK(units->getProgramListCount()==1);
        ProgramListInfo list{};
        CHECK(units->getProgramListInfo(0,list)==kResultOk);
        CHECK(list.programCount==std::stoi(argv[4+3*i]));
        UnitInfo unit{};
        CHECK(units->getUnitInfo(0,unit)==kResultOk && unit.programListId==list.id);
        for (int index=0; index<list.programCount; ++index) {
            String128 title{};
            CHECK(units->getProgramName(list.id,index,title)==kResultOk && title[0]);
        }
        units->release();
        if (std::string(info.name)=="Clockwork") CHECK(c->getBusCount(kEvent,kOutput)==1);
        if (c->getBusCount(kAudio,kInput)>1) {
            BusInfo aux{};
            CHECK(c->getBusInfo(kAudio,kInput,1,aux)==kResultOk);
            CHECK(aux.busType==kAux && !(aux.flags & BusInfo::kDefaultActive));
        }
        if (std::string(info.name)=="Model") {
            IEditController *ec=nullptr;
            CHECK(c->queryInterface(IEditController::iid,(void**)&ec)==kResultOk && ec);
            IMidiMapping *mm=nullptr;
            CHECK(ec->queryInterface(IMidiMapping::iid,(void**)&mm)==kResultOk && mm);
            auto checkDefault = [&](CtrlNumber cc, double want) -> int {
                ParamID pid=0;
                if (mm->getMidiControllerAssignment(0,0,cc,pid)!=kResultOk) return 1;
                const int32 count=ec->getParameterCount();
                for (int32 k=0;k<count;++k) {
                    ParameterInfo pi{};
                    if (ec->getParameterInfo(k,pi)!=kResultOk) return 1;
                    if (pi.id==pid) return std::abs(pi.defaultNormalizedValue-want)<1e-4 ? 0 : 1;
                }
                return 1;
            };
            CHECK(checkDefault(kPitchBend,0.5)==0);
            CHECK(checkDefault(kCtrlVolume,1.0)==0);
            CHECK(checkDefault(kCtrlExpression,1.0)==0);
            CHECK(checkDefault(kCtrlPan,64.0/127.0)==0);
            CHECK(checkDefault(74,64.0/127.0)==0);
            mm->release();
            ec->release();
        }
        bool early=false;
        const double energy=heard(c,early);
        std::cout<<info.name<<" as a host hears it: energy "<<energy<<std::endl;
        CHECK(early && std::isfinite(energy) && energy>1e-4);
        if (std::string(info.name)=="Effects Grid") {
            IAudioProcessor *proc=nullptr;
            CHECK(c->queryInterface(IAudioProcessor::iid,(void**)&proc)==kResultOk);
            ProcessSetup setup{kRealtime,kSample32,512,48000};
            CHECK(proc->setupProcessing(setup)==kResultOk);
            CHECK(c->activateBus(kAudio,kInput,0,true)==kResultOk);
            CHECK(c->activateBus(kAudio,kOutput,0,true)==kResultOk);
            CHECK(c->setActive(true)==kResultOk);
            float signal[512],zero[512]{},left[512],right[512];
            float *main[]={signal,signal}, *silent[]={zero,zero}, *stereo[]={left,right};
            AudioBusBuffers in[2],out;
            in[0].numChannels=in[1].numChannels=out.numChannels=2;
            in[0].channelBuffers32=main;
            in[1].channelBuffers32=silent;
            out.channelBuffers32=stereo;
            ProcessData block{};
            block.numSamples=512;
            block.inputs=in;
            block.numOutputs=1;
            block.outputs=&out;
            double reference=0;
            for (int pass=0;pass<5;++pass) {
                bool keyed=pass==2 || pass==4;
                if (pass>=2) CHECK(c->activateBus(kAudio,kInput,1,keyed)==kResultOk);
                block.numInputs=pass?2:1;
                CHECK(proc->setProcessing(true)==kResultOk);
                double energy=0;
                for (int j=0;j<160;++j) {
                    for (int k=0;k<512;++k) signal[k]=.8f*std::sin(.05f*(512*j+k));
                    CHECK(proc->process(block)==kResultOk);
                    if (j>=140) for (float x:left) energy+=x*x;
                }
                CHECK(proc->setProcessing(false)==kResultOk);
                double rms=std::sqrt(energy/(20*512));
                if (!pass) reference=rms;
                std::cout<<"Effects Grid pass "<<pass<<" RMS "<<rms<<"\n";
                CHECK(keyed ? rms>.55 : rms>.3 && rms<.45 && std::abs(rms-reference)<.001);
            }
            c->setActive(false);
            proc->release();
        }
        c->terminate();
        c->release();
        CHECK(std::string(info.cid,16) == std::string("\xAB\xCD\xEF\x01\x91\x82\xFA\xEBStlt")+argv[2+3*i]);
    }
    factory->release();
    CHECK(exit());
    CFRelease(bundle);
    CFRelease(url);
}
