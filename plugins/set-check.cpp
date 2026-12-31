// SPDX-License-Identifier: MIT
// set-check CLAP_BINARY VST3_BINARY AU_BINARY MANIFEST
// The manifest and raw chunks are read back from sets by plugins/export-check.mjs.
#include "Studio.h"
#include "Insert.h"
#include <clap/clap.h>
#include <AudioToolbox/AudioToolbox.h>
#include <CoreFoundation/CoreFoundation.h>
#include <dlfcn.h>
#include <fstream>
#include <iostream>
#include <filesystem>
#include <cmath>
#include <cstring>
#define INIT_CLASS_IID
#include "pluginterfaces/base/ipluginbase.h"
#include "pluginterfaces/base/ibstream.h"
#include "pluginterfaces/vst/ivstaudioprocessor.h"
#include "pluginterfaces/vst/ivstevents.h"

#define CHECK(x) do { if (!(x)) { std::cerr << __LINE__ << ": " #x "\n"; std::exit(1); } } while (0)
static std::string file(const std::string& path) {
    std::ifstream input(path,std::ios::binary);
    CHECK(input);
    return {std::istreambuf_iterator<char>(input),{}};
}
namespace vst {
using namespace Steinberg;
using namespace Steinberg::Vst;
struct Events : IEventList, IBStream {
    std::vector<Event> list;
    std::string state;
    int64 at=0;
    tresult queryInterface(const TUID,void **p) override { *p=nullptr; return kNoInterface; }
    uint32 addRef() override { return 1; }
    uint32 release() override { return 1; }
    int32 getEventCount() override { return int32(list.size()); }
    tresult getEvent(int32 i,Event &e) override { e=list.at(i); return kResultOk; }
    tresult addEvent(Event&) override { return kNotImplemented; }
    tresult write(void*,int32,int32*) override { return kNotImplemented; }
    tresult read(void *dst,int32 n,int32 *got) override {
        int32 len=std::min<int64>(n,int64(state.size())-at);
        memcpy(dst,state.data()+at,len);
        if (got) *got=len;
        at+=len;
        return len?kResultOk:kResultFalse;
    }
    tresult tell(int64 *p) override { *p=at; return kResultOk; }
    tresult seek(int64 offset,int32 mode,int64 *p) override {
        auto to=offset+(mode==kIBSeekSet?0:mode==kIBSeekCur?at:int64(state.size()));
        if (to<0 || to>int64(state.size())) return kResultFalse;
        at=to;
        if(p) *p=at;
        return kResultOk;
    }
};
}
constexpr int N=256, rate=48000;
int main(int argc,char **argv) {
    CHECK(argc==5);
    auto cl=dlopen(argv[1],RTLD_LOCAL|RTLD_NOW);
    auto vl=dlopen(argv[2],RTLD_LOCAL|RTLD_NOW);
    auto au=dlopen(argv[3],RTLD_LOCAL|RTLD_NOW);
    CHECK(cl && vl && au);
    auto entry=(const clap_plugin_entry_t*)dlsym(cl,"clap_entry");
    CHECK(entry && entry->init(argv[1]));
    auto factory=(const clap_plugin_factory_t*)entry->get_factory(CLAP_PLUGIN_FACTORY_ID);
    clap_host_t host{CLAP_VERSION,nullptr,"Set check","Stellate","","1",
        [](auto*,auto*)->const void*{return nullptr;},[](auto*){},[](auto*){},[](auto*){}};
    auto root=std::filesystem::path(argv[2]).parent_path().parent_path().parent_path();
    auto url=CFURLCreateFromFileSystemRepresentation(nullptr,(const UInt8*)root.c_str(),root.string().size(),true);
    auto bundle=CFBundleCreate(nullptr,url);
    CHECK(((bool(*)(CFBundleRef))dlsym(vl,"bundleEntry"))(bundle));
    auto vf=((vst::IPluginFactory*(*)())dlsym(vl,"GetPluginFactory"))();
    auto manifest=s88::Json::parse(file(argv[4]));
    CHECK(manifest.size()>0);
    for (auto &row:manifest.items()) {
        std::cout<<row["name"].str()<<" "<<std::flush;
        const bool fx=row["fx"].integer();
        const auto code=row["code"].str(), fmt=row["format"].str();
        const auto bytes=file(row["path"].str());
        auto studio=std::make_unique<s88::Studio>();
        auto context=std::make_unique<s88::Song>();
        std::vector<std::unique_ptr<s88::InsertProc>> refs;
        std::vector<s88::InsertSlot> slots;
        std::vector<s88::PdcLine> lines;
        int longest=0;

        if (fx) {
            for (const auto &item:row["reference"]["inserts"].items()) {
            auto &ref=refs.emplace_back(std::make_unique<s88::InsertProc>());
            auto &slot=slots.emplace_back();
            s88::insertSlotFromJson(item,slot);
            longest=std::max(longest,s88::insertLatency(slot,*context,rate));
            lines.emplace_back(2);
            ref->prepare(rate,true,true,true);
            ref->provisionPack(slot.type);
            ref->provisionMicro(slot,*context);
            ref->provisionSteps(slot);
            ref->atOnce();
            }
            CHECK(!slots.empty());
        } else {
            auto samples=file("ui/samples.wav"), tables=file("ui/tables.wav");
            CHECK(studio->loadLibrary(file("ui/samples.json"),(const uint8_t*)samples.data(),samples.size()));
            CHECK(studio->loadTables(file("ui/tables.json"),(const uint8_t*)tables.data(),tables.size()));
            if (row["singer"].integer()) {
                const auto card=file("ui/cards/singer-baritone.bin");
                CHECK(studio->loadSinger((const uint8_t*)card.data(),card.size()));
            }
            studio->setSong(row["reference"], true);
            studio->prepare(rate,N);
            studio->idle();
        }
        const clap_plugin_t *p=nullptr;
        vst::IComponent *component=nullptr;
        vst::IAudioProcessor *proc=nullptr;
        vst::Events stream;
        AudioComponentPlugInInterface *unit=nullptr;
        float a[N],b[N],l[N],r[N],u[N],v[N],scratch[2*N];
        float *src[]={a,b}, *dst[]={l,r};
        if (fmt=="clap") {
            p=factory->create_plugin(factory,&host,row["id"].str().c_str());
            CHECK(p && p->init(p));
            auto state=(const clap_plugin_state_t*)p->get_extension(p,CLAP_EXT_STATE);
            std::string_view data(bytes);
            clap_istream_t in{&data,[](auto*s,void*b,uint64_t n)->int64_t{
                auto &v=*static_cast<std::string_view*>(s->ctx);
                n=std::min<uint64_t>(n,v.size());
                memcpy(b,v.data(),n); v.remove_prefix(n); return n;
            }};
            CHECK(state->load(p,&in));
            CHECK(p->activate(p,rate,1,N) && p->start_processing(p));
        } else if (fmt=="vst3") {
            using namespace vst;
            auto cid=row["id"].str();
            CHECK(cid.size()==32);
            TUID key;
            for(int k=0;k<16;k++) key[k]=char(std::stoi(cid.substr(2*k,2),nullptr,16));
            CHECK(!vf->createInstance(key,IComponent::iid,(void**)&component));
            CHECK(!component->initialize(nullptr));
            stream.state=bytes;
            CHECK(!component->setState(&stream));
            CHECK(!component->queryInterface(IAudioProcessor::iid,(void**)&proc));
            ProcessSetup setup{kRealtime,kSample32,N,rate};
            CHECK(!proc->setupProcessing(setup));
            if(fx) CHECK(!component->activateBus(kAudio,kInput,0,true));
            CHECK(!component->activateBus(kAudio,kOutput,0,true));
            CHECK(!component->setActive(true) && !proc->setProcessing(true));
        } else {
            auto make=(AudioComponentFactoryFunction)dlsym(au,("wrapAsAUV2_"+code+"Factory").c_str());
            AudioComponentDescription desc{OSType(fx?'aufx':'aumu'),0,'Stlt',0,0};
            for(char c:code) desc.componentSubType=desc.componentSubType*256+c;
            CHECK(make);
            unit=make(&desc);
            CHECK(unit && !unit->Open(unit,nullptr));
            auto data=CFDataCreate(nullptr,(const UInt8*)bytes.data(),bytes.size());
            auto state=CFPropertyListCreateWithData(nullptr,data,kCFPropertyListImmutable,nullptr,nullptr);
            CHECK(state);
            auto set=(OSStatus(*)(void*,UInt32,UInt32,UInt32,const void*,UInt32))unit->Lookup(kAudioUnitSetPropertySelect);
            CHECK(!set(unit,kAudioUnitProperty_ClassInfo,0,0,&state,sizeof(state)));
            CFRelease(state); CFRelease(data);
            const double hz=rate;
            CHECK(!set(unit,kAudioUnitProperty_SampleRate,kAudioUnitScope_Output,0,&hz,sizeof(hz)));
            if(fx) CHECK(!set(unit,kAudioUnitProperty_SampleRate,kAudioUnitScope_Input,0,&hz,sizeof(hz)));
            if(fx) {
                AURenderCallbackStruct callback{[](void* ctx,AudioUnitRenderActionFlags*,const AudioTimeStamp*,UInt32,UInt32 n,AudioBufferList* dst)->OSStatus{
                    for (UInt32 i=0;i<dst->mNumberBuffers;i++) {
                        auto& b=dst->mBuffers[i];
                        auto data=static_cast<float**>(ctx)[i];
                        if (b.mData) memcpy(b.mData,data,n*sizeof(float));
                        else b.mData=data;
                        b.mDataByteSize=n*sizeof(float);
                    }
                    return noErr;
                },src};
                CHECK(!set(unit,kAudioUnitProperty_SetRenderCallback,kAudioUnitScope_Input,0,&callback,sizeof(callback)));
            }
            CHECK(!((OSStatus(*)(void*))unit->Lookup(kAudioUnitInitializeSelect))(unit));
        }
        double power=0,reference=0,error=0;
        bool exact=true;
        for(int t=0;t<rate;t+=N) {
            std::vector<clap_event_midi_t> events;
            std::vector<s88::MidiEvent> midi;
            stream.list.clear();
            for (auto &m:row["events"].items()) {
                const int offset=m[0].integer()-t;
                if(offset<0 || offset>=N) continue;
                const uint8_t key=m[1].integer(), vel=m[2].integer(), status=vel?0x90:0x80;
                events.push_back({{sizeof(clap_event_midi_t),unsigned(offset),0,CLAP_EVENT_MIDI,0},0,{status,key,vel}});
                midi.push_back({offset,status,key,vel});
                vst::Event e{};
                e.sampleOffset=offset;
                e.type=vel?vst::Event::kNoteOnEvent:vst::Event::kNoteOffEvent;
                if(vel) {e.noteOn.pitch=key; e.noteOn.velocity=vel/127.f; e.noteOn.noteId=-1;}
                else {e.noteOff.pitch=key; e.noteOff.noteId=-1;}
                stream.list.push_back(e);
                if(unit) CHECK(!((OSStatus(*)(void*,UInt32,UInt32,UInt32,UInt32))unit->Lookup(kMusicDeviceMIDIEventSelect))(unit,status,key,vel,offset));
            }
            // Read the actual host ID and stepped points from the project.
            for (const auto &move:row["moves"].items()) {
                if(move[0].integer()!=t) continue;
                CHECK(p && fx);
                clap_event_param_value_t knob{};
                knob.header={sizeof knob,0,0,CLAP_EVENT_PARAM_VALUE,0};
                knob.param_id=move[1].integer();
                knob.note_id=knob.port_index=knob.channel=knob.key=-1;
                knob.value=move[2].num();
                clap_input_events_t input{&knob,[](auto*){return 1u;},
                    [](auto *in,uint32_t)->const clap_event_header_t*{return &static_cast<clap_event_param_value_t*>(in->ctx)->header;}};
                auto knobs=(const clap_plugin_params_t*)p->get_extension(p,CLAP_EXT_PARAMS);
                knobs->flush(p,&input,nullptr);
                double actual=0;
                CHECK(knobs->get_value(p,knob.param_id,&actual) && std::abs(actual-knob.value)<1e-6);
                slots.front().mix=100*float(knob.value);
            }
            if(fx) {
                for(int i=0;i<N;i++) a[i]=u[i]=.14f*sin(.05*(t+i)),b[i]=v[i]=.15f*sin(.03*(t+i));
                s88::Clock clock{t*8./rate,8./rate,120,rate,true};
                // Independent reference for these serial and two-root parallel examples.
                const bool parallel=row["reference"]["joins"].isArray();
                float x[N]{},y[N]{};
                for(size_t k=0;k<slots.size();++k) {
                    if(parallel) {std::copy_n(a,N,u); std::copy_n(b,N,v);}
                    auto &slot=slots[k];
                    refs[k]->routed(scratch,s88::insertLatency(slot,*context,rate),slot,u,v,N,clock,1,nullptr,nullptr);
                    if(parallel) lines[k].hold(u,v,N,longest-s88::insertLatency(slot,*context,rate));
                    if(parallel) for(int j=0;j<N;++j) {x[j]+=u[j];y[j]+=v[j];}
                }
                if(parallel) {std::copy_n(x,N,u);std::copy_n(y,N,v);}
            } else studio->engine().process(u,v,nullptr,N,midi.data(),int(midi.size()));
            if(p) {
                using List=decltype(events);
                clap_input_events_t ev{&events,[](auto*q){return unsigned(((List*)q->ctx)->size());},
                    [](auto*q,uint32_t i)->const clap_event_header_t*{return &((List*)q->ctx)->at(i).header;}};
                clap_audio_buffer_t input{src,nullptr,2},output{dst,nullptr,2};
                clap_process_t block{};
                block.audio_inputs=&input; block.audio_inputs_count=fx; block.audio_outputs=&output;
                block.audio_outputs_count=1; block.frames_count=N; block.in_events=&ev;
                CHECK(p->process(p,&block)!=CLAP_PROCESS_ERROR);
            } else if(proc) {
                vst::AudioBusBuffers in,out;
                in.numChannels=out.numChannels=2;
                in.channelBuffers32=src; out.channelBuffers32=dst;
                vst::ProcessData block{};
                block.numSamples=N; block.inputs=&in; block.numInputs=fx;
                block.outputs=&out; block.numOutputs=1; block.inputEvents=&stream;
                CHECK(!proc->process(block));
            } else {
                AudioTimeStamp stamp{};
                stamp.mFlags=kAudioTimeStampSampleTimeValid;
                stamp.mSampleTime=t;
                AudioUnitRenderActionFlags flags=0;
                struct Pair {UInt32 n; AudioBuffer buffers[2];};
                Pair audio{2,{{1,sizeof(l),l},{1,sizeof(r),r}}};
                {
                    using Render=OSStatus(*)(void*,UInt32*,AudioTimeStamp*,UInt32,UInt32,Pair*);
                    CHECK(!((Render)unit->Lookup(kAudioUnitRenderSelect))(unit,&flags,&stamp,0,N,&audio));
                }
            }
            exact &= !memcmp(u,l,sizeof l) && !memcmp(v,r,sizeof r);
            for(int i=0;i<N;i++) {
                reference+=u[i]*u[i]+v[i]*v[i];
                power+=l[i]*l[i]+r[i]*r[i];
                error+=pow(u[i]-l[i],2)+pow(v[i]-r[i],2);
            }
        }
        std::cout<<10*log10(power/(2*48128))<<" dBFS, delta "<<10*log10(power/reference)<<" dB, error "<<sqrt(error/reference)<<", bit exact "<<exact<<std::endl;
        CHECK(exact && reference>1e-8 && std::abs(10*log10(power/reference))<.1 && error<1e-10*reference);
        if(p) { p->stop_processing(p);p->deactivate(p);p->destroy(p); }
        if(proc) { proc->setProcessing(false);component->setActive(false);proc->release();component->terminate();component->release(); }
        if(unit) CHECK(!unit->Close(unit));
    }
    entry->deinit();
    vf->release();
    CHECK(((bool(*)())dlsym(vl,"bundleExit"))());
    CFRelease(bundle); CFRelease(url);
}
