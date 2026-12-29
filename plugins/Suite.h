// SPDX-License-Identifier: MIT
#pragma once
#include <clap/clap.h>
#include <algorithm>
#include <atomic>
#include <cstring>
#include <memory>
#include <string>
#include <thread>
#include <vector>

// The device host sees one stereo processor. Every window owns an
// independent instance, even when several have the same descriptor.
struct Suite {
    static double windowScale(double width,double height,uint32_t w,uint32_t h) {
        if (width<=32 || height<=64) return 1.;
        return std::min({1.,(width-32)/w,(height-64)/h});
    }
    using Plugin = const clap_plugin_t *;
    struct Voice {
        Plugin p;
        bool active=false;
        const clap_plugin_gui_t *gui;
        const clap_plugin_state_t *state;
        bool effect;
        explicit Voice(Plugin p):p(p),
            gui((const clap_plugin_gui_t*)p->get_extension(p,CLAP_EXT_GUI)),
            state((const clap_plugin_state_t*)p->get_extension(p,CLAP_EXT_STATE)),
            effect(!p->get_extension(p,CLAP_EXT_NOTE_PORTS)) {}
        bool start(double rate,uint32_t frames) {
            if (!rate) return true;
            if (!p->activate(p,rate,1,frames)) return false;
            if ((active=p->start_processing(p))) return true;
            p->deactivate(p);
            return false;
        }
        void stop() {
            if (!active) return;
            p->stop_processing(p);
            p->deactivate(p);
            active=false;
        }
        ~Voice() { stop(); p->destroy(p); }
    };
    using List=std::vector<std::shared_ptr<Voice>>;
    const clap_plugin_factory_t *factory;
    const clap_host_t *host;
    double rate=0;
    uint32_t frames=0;
    std::vector<float> scratch;
    List lists[2];
    std::atomic<List*> playing{&lists[0]};
    std::atomic<uint64_t> blockNumber{0}; // odd inside the device callback
    // Only the control thread retains references between blocks.
    const List &current() const { return *playing.load(); }
    Suite(const clap_plugin_factory_t *factory,const clap_host_t *host):factory(factory),host(host) {}
    // Publish a complete list, then retire the old one on the main thread
    // after any block that saw it has returned. Audio never waits.
    void replace(List next) {
        List &target=playing.load()==&lists[0]?lists[1]:lists[0];
        target=std::move(next);
        auto old=playing.exchange(&target);
        auto n=blockNumber.load();
        if (n&1) while (blockNumber.load()==n) std::this_thread::yield();
        old->clear();
    }
    std::shared_ptr<Voice> make(const char *id) {
        auto p=factory->create_plugin(factory,host,id);
        if (!p) return {};
        if (!p->init(p)) { p->destroy(p); return {}; }
        return std::make_shared<Voice>(p);
    }
    bool start(double hz,uint32_t max) {
        rate=hz;
        frames=max;
        scratch.resize(2*size_t(max));
        for (auto &v:current())
            if (!v->start(hz,max)) { stop(); return false; }
        return true;
    }
    void stop() {
        for (auto &v:current()) v->stop();
        rate=0;
    }
    clap_process_status mix(const clap_process_t &block) {
        const uint32_t n=block.frames_count;
        if (n>frames || !block.audio_outputs_count || !block.audio_outputs[0].data32 ||
            block.audio_outputs[0].channel_count!=2)
            return CLAP_PROCESS_ERROR;
        auto out=block.audio_outputs[0].data32;
        for (int c:{0,1}) std::fill_n(out[c],n,0.f);
        float *pair[]={scratch.data(),scratch.data()+frames};
        clap_audio_buffer_t bus{pair,nullptr,2};
        ++blockNumber;
        for (const auto &v:*playing.load()) {
            auto b=block;
            b.audio_outputs=&bus;
            if (!v->effect) b.audio_inputs_count=0;
            if (v->p->process(v->p,&b)==CLAP_PROCESS_ERROR) continue;
            for (int c:{0,1}) for (uint32_t i=0;i<n;++i) out[c][i]+=pair[c][i];
        }
        ++blockNumber;
        return CLAP_PROCESS_CONTINUE;
    }
    // Length-delimited CLAP blobs keyed by product ID, in window order.
    bool save(const clap_ostream_t *out) const {
        auto write=[&](std::string s) {
            for (size_t i=0;i<s.size();) {
                auto n=out->write(out,s.data()+i,s.size()-i);
                if (n<=0) return false;
                i+=n;
            }
            return true;
        };
        if (!write("Stellate1\n")) return false;
        for (auto &v:current()) {
            std::string data;
            clap_ostream_t dst{&data,[](auto *s,const void *b,uint64_t n)->int64_t {
                static_cast<std::string*>(s->ctx)->append((const char*)b,n);
                return n;
            }};
            if (!v->state->save(v->p,&dst) ||
                !write(std::string(v->p->desc->id)+"\n"+std::to_string(data.size())+"\n") ||
                !write(std::move(data))) return false;
        }
        return write(".\n");
    }
    bool read(const clap_istream_t *in,List &next) {
        auto line=[&] {
            std::string s;
            char c;
            while (s.size()<128 && in->read(in,&c,1)==1) {
                if (c=='\n') return s;
                s+=c;
            }
            return std::string{};
        };
        if (line()!="Stellate1") return false;
        for (;;) {
            auto id=line();
            if (id==".") {
                char extra;
                return in->read(in,&extra,1)==0;
            }
            auto size=line();
            if (id.empty() || id.find('\0')!=std::string::npos || size.empty() || size.size()>8 || size.find_first_not_of("0123456789")!=std::string::npos) return false;
            struct Part { const clap_istream_t *src; uint64_t left; } part{in,std::stoul(size)};
            clap_istream_t src{&part,[](auto *s,void *b,uint64_t n)->int64_t {
                auto &p=*static_cast<Part*>(s->ctx);
                if (!p.left) return 0;
                auto got=p.src->read(p.src,b,std::min(n,p.left));
                if (got>0) p.left-=got;
                return got;
            }};
            // Skip only absent descriptors. Failure to create, load or
            // activate a known product still invalidates the session.
            bool known=false;
            for (uint32_t i=0;i<factory->get_plugin_count(factory);++i) {
                auto desc=factory->get_plugin_descriptor(factory,i);
                if (desc && id==desc->id) { known=true; break; }
            }
            if (!known) {
                char discard[4096];
                while (part.left) if (src.read(&src,discard,sizeof discard)<=0) return false;
                continue;
            }
            auto v=make(id.c_str());
            if (!v || !v->state->load(v->p,&src) || part.left || !v->start(rate,frames)) return false;
            next.push_back(std::move(v));
        }
    }
};
