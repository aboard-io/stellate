// Compare two synchronized hosts, with a null pass to detect unrelated
// variation. Audition a hard strike, pressure, legato and the release.
static int strips(const std::string &id) {
    Product product(id+"/");
    if(product.bank.empty() || product.labels.size()!=product.bank.size()) return 1;
    // Keep the shared data resident while creating isolated hosts.
    Product analog("analog/"), sampler("sampler/");
    auto waves=std::make_unique<Core>(analog), pcm=std::make_unique<Core>(sampler);
    struct Event { int samplePosition,numBytes; uint8_t data[3]; };
    int dead=0;
    for(size_t i=0;i<product.bank.size();++i) {
        if(product.labels[i].size()<8 || product.knobs.size()<8) return 1;
        for(int k=-1;k<8;++k) {
            if(k>=0 && product.labels[i][k].empty()) return 1;
            for(int pass=0;pass<2;++pass) {
                // No previous endpoint's envelope or effect tail can leak
                // into this measurement, even on an autonomous machine.
                auto left=std::make_unique<Core>(product),right=std::make_unique<Core>(product);
                for(auto c:{left.get(),right.get()}) {
                    c->prepareToPlay(44100,512);
                    c->pick(int(i));
                    if(c->program.load()!=i || !c->ready) return 1;
                    if(k>=0) c->params[k]->setValue(c==left.get()?0:1);
                }
                const uint8_t key=id=="drums"?36:pass && id!="rack"?48:60;
                const auto &name=product.labels[i][k<0?0:k];
                const int unit=pass ? (id=="rack" ? 32 : name=="Decay" ? 52 : 12)
                                    : (name=="Release" ? 1 : 3);
                bool heard=false;
                for(int block=0;block<unit*6;++block) {
                    struct Events : std::vector<Event> { int getNumEvents() const {return int(size());} } events;
                    if(!block) events.push_back({0,3,{144,key,uint8_t(pass?(id=="rack"?100:82):122)}});
                    if(block==unit) events.push_back({0,2,{208,110}});
                    if(block==2*unit) events.push_back({0,3,{144,uint8_t(key+7),103}});
                    if(block==3*unit) events.push_back({0,3,{128,key,64}});
                    if(block==4*unit) events.push_back({0,3,{128,uint8_t(key+7),64}});
                    float a[1024]{},b[1024]{};
                    left->play(Core::Block{512,a,a+512},events,false);
                    right->play(Core::Block{512,b,b+512},events,false);
                    double d=0,x=0,y=0;
                    for(int j=0;j<1024;++j) {
                        d+=(a[j]-b[j])*(a[j]-b[j]);
                        x+=a[j]*a[j]; y+=b[j]*b[j];
                    }
                    if(!std::isfinite(d+x+y) || (k<0 && d)) {
                        std::cerr<<id<<" "<<i<<" invalid comparison "<<k<<" "<<d<<"\n";
                        return 1;
                    }
                    // A stereo 11.6 ms window above -70 dBFS and at least
                    // 5% of the louder endpoint (about 0.45 dB in gain).
                    if(d>1024*1e-7 && d>.0025*std::max(x,y)) heard=true;
                    if(heard) break;
                }
                if(heard || k<0) break;
                if(pass) {
                    ++dead;
                    std::cout<<id<<" "<<i<<" "<<k<<" "<<product.labels[i][k]<<" | "<<product.presets[i]<<std::endl;
                }
            }
        }
    }
    std::cout<<id<<" dead "<<dead<<" / "<<product.bank.size()*8<<std::endl;
    return dead!=0;
}
