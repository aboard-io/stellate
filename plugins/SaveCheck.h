// Compare the same strike on two synchronized hosts, one edit at a time.
// Reload both graphs each time so even a shared oscillator has the same history.
static int saves(const std::string &id, int first=0, int stride=1) {
    Product product(id+"/");
    if (product.bank.empty() || product.knobs.empty()) return 1;
    Product analog("analog/"), sampler("sampler/");
    Core waves(analog), samples(sampler);
    struct Event { int samplePosition,numBytes; uint8_t data[3]; };
    struct Events : std::vector<Event> { int getNumEvents() const {return int(size());} };
    int errors=0, count=0, presets=0;
    for (int i=first; i<int(product.bank.size()); i+=stride) {
        auto live=std::make_unique<Core>(product);
        auto copy=std::make_unique<Core>(product);
        for (auto *host:{live.get(),copy.get()}) {
            host->prepareToPlay(44100,512);
            host->setOffline(true);
        }
        ++presets;
        for (size_t k=0; k<product.knobs.size(); ++k) {
            live->pick(i);
            if (!live->ready || live->getCurrentProgram()!=i) return 1;
            const auto &q=product.knobs[k];
            const float home=live->getParameters()[k]->get();
            float value=home>.5f ? .27f : .73f;
            if (q.snap(value)==q.snap(home)) value=home>.5f ? 0 : 1;
            live->getParameters()[k]->setValue(value);
            if (!copy->restore(live->save()) || copy->getCurrentProgram()!=i ||
                copy->getParameters()[k]->get()!=value) {
                std::cerr<<id<<" "<<i<<" "<<q.key<<" lost state\n";
                return 1;
            }
            live->reset();
            copy->reset();
            Events events;
            int key=60;
            if (id=="drums") key=36+(k>=15 ? (k-15)/3 : 0);
            if (!product.effect()) events.push_back({0,3,{144,uint8_t(key),122}});
            bool same=true;
            int blocks=id=="clockwork" ? 128 : product.effect() ? 2 : 4;
            for (int b=0; b<blocks; ++b) {
                float input[512], a[1024]{}, c[1024]{};
                for (int j=0;j<512;++j) input[j]=.2f*std::sin(.05f*(b*512+j));
                auto play=[&](Core &host,float *p) {
                    Core::Block block{512,p,p+512,input,input,input,input};
                    block.rolls=block.located=true;
                    block.bpm=120;
                    block.sixteenth=b*512*8./44100;
                    host.play(block,events,false);
                };
                play(*live,a);
                play(*copy,c);
                events.clear();
                if (std::memcmp(a,c,sizeof a)) same=false;
                for (float x:a) if (!std::isfinite(x)) same=false;
            }
            if (!same && ++errors<=20) std::cerr<<id<<" "<<i<<" "<<q.key<<" mismatch\n";
            ++count;
        }
        if (id=="effects-grid") std::cerr<<"Grid "<<i<<" "<<errors<<std::endl;
    }
    std::cout<<id<<" "<<presets<<" presets, "<<count<<" edits, "<<errors<<" mismatches\n";
    return errors!=0;
}
