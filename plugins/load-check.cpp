// Fresh process per product. Sample resident bytes before and after create + init.
#include <clap/clap.h>
#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <dlfcn.h>
#include <mach/mach.h>

using Timer = std::chrono::steady_clock;
static double memory() {
    mach_task_basic_info_data_t info{};
    mach_msg_type_number_t count = MACH_TASK_BASIC_INFO_COUNT;
    if (task_info(mach_task_self(), MACH_TASK_BASIC_INFO, (task_info_t)&info, &count)) std::abort();
    return info.resident_size / 1e6;
}
int main(int argc, char **argv) {
    if (argc != 3) return 2;
    auto lib = dlopen(argv[1], RTLD_LOCAL | RTLD_NOW);
    if (!lib) { puts(dlerror()); return 2; }
    auto entry = (const clap_plugin_entry_t *)dlsym(lib, "clap_entry");
    double mb = memory();
    auto start = Timer::now();
    if (!entry || !entry->init(argv[1])) return 2;
    auto f = (const clap_plugin_factory_t *)entry->get_factory(CLAP_PLUGIN_FACTORY_ID);
    for (unsigned i=0; i<f->get_plugin_count(f); ++i)
        if (!f->get_plugin_descriptor(f,i)) return 2;
    auto show = [&] {
        double ms = std::chrono::duration<double,std::milli>(Timer::now()-start).count();
        printf(" %.3f %.3f", memory()-mb, ms);
    };
    auto d=f->get_plugin_descriptor(f,atoi(argv[2]));
    printf("%s", d->name);
    show();
    auto ignore = [](const clap_host_t *) {};
    clap_host_t host{CLAP_VERSION,nullptr,"Probe","","","1",
        [](auto *,const char *) -> const void * { return nullptr; },ignore,ignore,ignore};
    const clap_plugin_t *instances[10];
    double extra=0;
    for (int i=0;i<10;++i) {
        mb=memory();
        start=Timer::now();
        auto p=instances[i]=f->create_plugin(f,&host,d->id);
        if (!p || !p->init(p)) return 2;
        if (i==0 || i==9) show();
        if (i==9) extra=memory()-mb;
    }
    puts("");
    for(auto p:instances) p->destroy(p);
    entry->deinit();
    return extra>=50;
}
