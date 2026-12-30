// Load the preset afresh before each strike, including between two
// adjacent sweep points. A continuing note would measure its envelope.
static int touches(const std::string &id) {
    Product product(id+"/");
    if(product.bank.empty() || product.labels.size()!=product.bank.size()) return 1;
    // Each position has its own clock. Free-running oscillators would
    // drift between measurements made consecutively on the same clock.
    std::array<std::unique_ptr<Core>,37> hosts;
    for(auto &host:hosts) {
        host=std::make_unique<Core>(product);
        host->prepareToPlay(44100,512);
    }
    struct Event { int samplePosition,numBytes; uint8_t data[3]; };
    struct Events : std::vector<Event> { int getNumEvents() const {return int(size());} };
    using Audio=std::array<float,2048>;
    auto distance=[](const Audio &a,const Audio &b) {
        double sum=0;
        for(size_t j=0;j<a.size();++j) {
            const double d=a[j]-b[j];
            sum+=d*d;
        }
        return std::sqrt(sum/a.size());
    };
    int errors=0,selectors=0;
    double maxNudge=0,maxStep=0;
    for(size_t i=0;i<product.bank.size();++i) {
        // A shared instrument can carry a running oscillator and a long
        // tail across a program reload. Start its whole graph afresh.
        bool shared=false;
        if(id=="rack") {
            const auto &[data,size]=product.bank[i];
            const auto row=Json::parse(std::string(data,size));
            for(const auto &op:row["song"]["tracks"][0]["patch"]["ops"].items()) {
                if(op["type"].str()!="NET" || !op["net"].isString()) continue;
                const auto net=s88::graph::check(op["net"].str());
                if(net.ok && net.prog->anyShared) shared=true;
            }
        }
        size_t index=0;
        auto play=[&](int k,float value) {
            auto &host=hosts[index++];
            if(shared) {
                host=std::make_unique<Core>(product);
                host->prepareToPlay(44100,512);
            }
            host->pick(int(i));
            if(host->program.load()!=i || !host->ready) throw std::runtime_error("load failed");
            if(k>=0) host->params[k]->setValue(value);
            Events events;
            events.push_back({0,3,{144,uint8_t(id=="drums"?36:60),122}});
            Audio audio{};
            for(int j=0;j<2;++j) {
                auto *p=audio.data()+1024*j;
                host->play(Core::Block{512,p,p+512},events,false);
                events.clear();
            }
            return audio;
        };
        for(int k=0;k<8;++k) {
            index=0;
            const auto base=play(-1,0);
            const float home=product.stands[i][k];
            const auto rest=play(k,home);
            const double residual=distance(rest,base);
            const auto small=play(k,home+(home>.5f?-.005f:.005f));
            const double nudge=distance(small,base);
            const auto stops=product.stops.find({i,size_t(k)});
            const bool selector=stops!=product.stops.end();
            const auto count=selector?stops->second.size():0;
            if(selector) {
                if(count<2 || count>32 || nudge) return 1;
                ++selectors;
            }
            const auto tiny=play(k,1e-6f);
            auto prev=play(k,0);
            const double first=distance(tiny,prev);
            double span=0;
            const auto zero=prev;
            double travel=0,step=0;
            int at=0;
            for(int n=1;n<=32;++n) {
                auto next=play(k,float(n)/32);
                const double delta=distance(next,prev);
                span=std::max(span,distance(next,zero));
                if(selector) {
                    auto choice=[count](int j){ return size_t(std::lround(j*(count-1)/32.)); };
                    if(choice(n)==choice(n-1) && delta) return 1;
                    if(product.presets[i]=="Wave cube steps" && choice(n)!=choice(n-1) && !delta) {
                        std::cerr<<"Silent cube step "<<k<<" "<<choice(n)<<"\n";
                        return 1;
                    }
                    if(hosts[index-1]->params[k]->getText(float(n)/32,0)!=stops->second[choice(n)]) return 1;
                } else if(delta>step) { step=delta; at=n; }
                travel+=delta;
                prev=next;
            }
            const double scale=std::max(.000316,travel);
            // Summed sweep travel can hide a switch at zero. Compare the
            // very first movement with the largest excursion from zero.
            const auto &name=product.labels[i][k];
            if ((name=="Feedback" || name=="Converter wear") &&
                !(first<=.002*std::max(.000316,span))) {
                ++errors;
                std::cerr<<id<<" "<<i<<" "<<name<<" first "<<first<<" span "<<span<<"\n";
            }
            maxNudge=std::max(maxNudge,nudge/scale);
            maxStep=std::max(maxStep,step/scale);
            if(std::memcmp(rest.data(),base.data(),sizeof(Audio)) || residual || !std::isfinite(travel+nudge) || nudge>.05*scale || step>.20*scale) {
                ++errors;
                std::cout<<id<<" "<<i<<" "<<k<<" "<<residual<<" "<<nudge/scale<<" "<<step/scale<<" "<<at<<" "<<travel<<" "<<product.labels[i][k]<<std::endl;
            }
        }
    }
    std::cout<<id<<" selectors "<<selectors<<" max nudge "<<maxNudge<<" max step "<<maxStep<<std::endl;
    std::cout<<id<<" jumps "<<errors<<" / "<<product.bank.size()*8<<std::endl;
    return errors!=0;
}
