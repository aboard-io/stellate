// A VST3 bundle whose factory never comes: it crashes, or (BAD_HANGS) it hangs. For the scanner, tests/s88pluginhost.cpp
#include <stdlib.h>
#include <unistd.h>
#define OUT __attribute__((visibility("default")))
OUT int bundleEntry(void* b) { (void) b; return 1; }
OUT int bundleExit(void) { return 1; }
OUT void* GetPluginFactory(void) {
#ifdef BAD_HANGS
    for (;;) sleep(1);
#else
    abort();
#endif
}
