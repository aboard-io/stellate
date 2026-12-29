// Check the actual class list, including the class IDs used in existing sessions.
#include <CoreFoundation/CoreFoundation.h>
#include <dlfcn.h>
#include <iostream>
#include <filesystem>
#include "pluginterfaces/base/ipluginbase.h"

#define CHECK(x) do { if (!(x)) { std::cerr << __LINE__ << ": " #x "\n"; return 1; } } while (0)

int main(int argc, char **argv) {
    CHECK(argc >= 4 && !(argc % 2));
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
    CHECK(factory && factory->countClasses() == (argc-2)/2);
    for (int i=0; i<factory->countClasses(); ++i) {
        Steinberg::PClassInfo info{};
        CHECK(factory->getClassInfo(i,&info) == Steinberg::kResultOk);
        CHECK(std::string(info.name) == argv[3+2*i]);
        CHECK(std::string(info.cid,16) == std::string("\xAB\xCD\xEF\x01\x91\x82\xFA\xEBStlt")+argv[2+2*i]);
    }
    factory->release();
    CHECK(exit());
    CFRelease(bundle);
    CFRelease(url);
}
