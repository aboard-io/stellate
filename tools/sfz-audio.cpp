// Optional decoder for sfz-audit.mjs. Read selected paths on stdin and send
// channel-major PCM straight to the private engine, without staging audio files.
#include <sndfile.h>
#include <iostream>
#include <vector>
#include <string>
#include <cstdint>

int main() {
    std::string path;
    while (std::getline(std::cin,path,'\0')) {
        SF_INFO info {};
        SNDFILE* in = sf_open(path.c_str(), SFM_READ, &info);
        if (!in || info.frames < 1 || info.frames > 12000000 || info.channels < 1 || info.channels > 2) return 1;
        int32_t header[] = {int32_t(info.frames),info.samplerate,info.channels};
        std::cout.write(reinterpret_cast<char*>(header),sizeof header);
        std::vector<short> data(info.frames * info.channels);
        if (sf_readf_short(in,data.data(),info.frames)!=info.frames) return 2;
        sf_close(in);
        if (info.channels==1) std::cout.write(reinterpret_cast<char*>(data.data()),data.size()*2);
        else {
            std::vector<short> ch(info.frames);
            for (int c=0;c<2;++c) {
                for (sf_count_t i=0;i<info.frames;++i) ch[i]=data[2*i+c];
                std::cout.write(reinterpret_cast<char*>(ch.data()),ch.size()*2);
            }
        }
    }
}
