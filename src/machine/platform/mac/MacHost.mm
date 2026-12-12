// The machine's host on a Mac: folders, NSOpenPanel / NSSavePanel, AudioToolbox to decode audio files, the menu bar,
// CoreMIDI in and out. See Host.h.
#include "Host.h"
#import <AudioToolbox/AudioToolbox.h>
#import <Cocoa/Cocoa.h>
#import <CoreMIDI/CoreMIDI.h>
#import <UniformTypeIdentifiers/UniformTypeIdentifiers.h>
#include <algorithm>
#include <chrono>
#include <cstdlib>
#include <mach/mach_time.h>
#include <map>
#include <mutex>
#include <filesystem>

namespace s88m::host {

static std::string ensure(const std::string& p) {
    std::error_code ec;
    std::filesystem::create_directories(p, ec);
    return p;
}

std::string userFolder(const std::string& sub) {
    std::string root;
    if (const char* h = std::getenv("S88_HOME")) root = h;
    else root = std::string([NSHomeDirectory() UTF8String]) + "/Music/STELLATE 88";
    return ensure(sub.empty() ? root : root + "/" + sub);
}

std::string supportFolder() {
    if (const char* h = std::getenv("S88_HOME")) return ensure(std::string(h) + "/Support");
    return ensure(std::string([NSHomeDirectory() UTF8String]) + "/Library/Application Support/STELLATE 88");
}

std::string resourcesDir() {
    NSString* r = [[NSBundle mainBundle] resourcePath];
    if (!r || ![[[NSBundle mainBundle] bundlePath] hasSuffix:@".app"]) return {};
    return [r UTF8String];
}

bool saveDialog(const std::string& title, const std::string& dir, const std::string& name, std::string& path) {
    @autoreleasepool {
        NSSavePanel* p = [NSSavePanel savePanel];
        p.title = [NSString stringWithUTF8String:title.c_str()];
        p.directoryURL = [NSURL fileURLWithPath:[NSString stringWithUTF8String:dir.c_str()]];
        p.nameFieldStringValue = [NSString stringWithUTF8String:name.c_str()];
        p.allowedContentTypes = @[ UTTypePNG ];
        NSWindow* key = [NSApp keyWindow];
        const NSModalResponse r = [p runModal];
        [key makeKeyAndOrderFront:nil];
        if (r != NSModalResponseOK || !p.URL) return false;
        path = [p.URL.path UTF8String];
        return true;
    }
}

bool openDialog(const std::string& title, const std::string& dir, const std::vector<std::string>& exts, std::string& path) {
    @autoreleasepool {
        NSOpenPanel* p = [NSOpenPanel openPanel];
        p.title = [NSString stringWithUTF8String:title.c_str()];
        p.directoryURL = [NSURL fileURLWithPath:[NSString stringWithUTF8String:dir.c_str()]];
        p.canChooseDirectories = NO;
        p.allowsMultipleSelection = NO;
        NSMutableArray* types = [NSMutableArray array];
        for (const auto& e : exts)
            if (UTType* t = [UTType typeWithFilenameExtension:[NSString stringWithUTF8String:e.c_str()]]) [types addObject:t];
        if (types.count) p.allowedContentTypes = types;
        NSWindow* key = [NSApp keyWindow];
        const NSModalResponse r = [p runModal];
        [key makeKeyAndOrderFront:nil];
        if (r != NSModalResponseOK || !p.URL) return false;
        path = [p.URL.path UTF8String];
        return true;
    }
}

bool decodeAudio(const std::vector<uint8_t>& bytes, double maxSecs, std::vector<float>& mono, double& rate) {
    // through a temporary file: ExtAudioFile reads every format Core Audio knows
    char tmpl[] = "/tmp/s88importXXXXXX";
    const int fd = mkstemp(tmpl);
    if (fd < 0) return false;
    const bool wrote = write(fd, bytes.data(), bytes.size()) == ssize_t(bytes.size());
    close(fd);
    bool ok = false;
    ExtAudioFileRef f = nullptr;
    CFURLRef url = CFURLCreateFromFileSystemRepresentation(nullptr, reinterpret_cast<const UInt8*>(tmpl), CFIndex(strlen(tmpl)), false);
    if (wrote && ExtAudioFileOpenURL(url, &f) == noErr) {
        AudioStreamBasicDescription in {};
        UInt32 sz = sizeof in;
        ExtAudioFileGetProperty(f, kExtAudioFileProperty_FileDataFormat, &sz, &in);
        rate = in.mSampleRate > 0 ? in.mSampleRate : 44100;
        const UInt32 ch = std::max<UInt32>(1, in.mChannelsPerFrame);
        AudioStreamBasicDescription out {};
        out.mSampleRate = rate;
        out.mFormatID = kAudioFormatLinearPCM;
        out.mFormatFlags = kAudioFormatFlagIsFloat | kAudioFormatFlagIsPacked;
        out.mChannelsPerFrame = ch;
        out.mBitsPerChannel = 32;
        out.mBytesPerFrame = out.mBytesPerPacket = 4 * ch;
        out.mFramesPerPacket = 1;
        if (ExtAudioFileSetProperty(f, kExtAudioFileProperty_ClientDataFormat, sizeof out, &out) == noErr) {
            const size_t maxFrames = size_t(rate * maxSecs) + 16;
            std::vector<float> buf(4096 * ch);
            mono.clear();
            while (mono.size() < maxFrames) {
                AudioBufferList bl;
                bl.mNumberBuffers = 1;
                bl.mBuffers[0].mNumberChannels = ch;
                bl.mBuffers[0].mDataByteSize = UInt32(buf.size() * 4);
                bl.mBuffers[0].mData = buf.data();
                UInt32 frames = 4096;
                if (ExtAudioFileRead(f, &frames, &bl) != noErr || frames == 0) break;
                for (UInt32 i = 0; i < frames && mono.size() < maxFrames; ++i) {
                    float s = 0;
                    for (UInt32 c = 0; c < ch; ++c) s += buf[i * ch + c];
                    mono.push_back(s / float(ch));
                }
            }
            ok = !mono.empty();
        }
        ExtAudioFileDispose(f);
    }
    if (url) CFRelease(url);
    unlink(tmpl);
    return ok;
}

} // namespace s88m::host

// ---------------------------------------------------------------- the menu bar
@interface S88MenuTarget : NSObject
@property(nonatomic) std::function<void(const std::string&)> onItem;
- (void)pick:(NSMenuItem*)item;
@end
@implementation S88MenuTarget
- (void)pick:(NSMenuItem*)item {
    if (self.onItem) self.onItem([(NSString*)item.representedObject UTF8String]);
}
@end

namespace s88m::host {

static S88MenuTarget* target = nil;

static NSMenuItem* item(NSMenu* m, NSString* title, NSString* key, NSEventModifierFlags mods, const char* name) {
    NSMenuItem* i = [[NSMenuItem alloc] initWithTitle:title action:@selector(pick:) keyEquivalent:key];
    i.keyEquivalentModifierMask = mods;
    i.target = target;
    i.representedObject = [NSString stringWithUTF8String:name];
    [m addItem:i];
    return i;
}

void installMenu(std::function<void(const std::string&)> onItem) {
    @autoreleasepool {
        target = [S88MenuTarget new];
        target.onItem = std::move(onItem);
        NSMenu* bar = [NSApp mainMenu];
        if (!bar) { bar = [NSMenu new]; [NSApp setMainMenu:bar]; }
        const NSEventModifierFlags cmd = NSEventModifierFlagCommand;
        auto add = [&](NSString* title, NSInteger at) {
            NSMenu* m = [[NSMenu alloc] initWithTitle:title];
            NSMenuItem* top = [[NSMenuItem alloc] initWithTitle:title action:nil keyEquivalent:@""];
            top.submenu = m;
            [bar insertItem:top atIndex:std::min(at, bar.numberOfItems)];
            return m;
        };
        NSMenu* file = add(@"File", 1);
        item(file, @"New Song…", @"n", cmd, "file.new");
        item(file, @"Open Floppy…", @"o", cmd, "file.openFloppy");
        item(file, @"Disk Box…", @"o", cmd | NSEventModifierFlagShift, "file.open");
        [file addItem:[NSMenuItem separatorItem]];
        item(file, @"Save", @"s", cmd, "file.save");
        item(file, @"Export Floppy…", @"e", cmd, "file.export");
        NSMenu* edit = add(@"Edit", 2);
        item(edit, @"Undo", @"z", cmd, "edit.undo");
        item(edit, @"Redo", @"z", cmd | NSEventModifierFlagShift, "edit.redo");
        // (a text field's while one is open; else the keys they stand for: host.js)
        [edit addItem:[NSMenuItem separatorItem]];
        item(edit, @"Cut", @"x", cmd, "edit.cut");
        item(edit, @"Copy", @"c", cmd, "edit.copy");
        item(edit, @"Paste", @"v", cmd, "edit.paste");
        item(edit, @"Select All", @"a", cmd, "edit.selectAll");
        NSMenu* view = add(@"View", 3);
        item(view, @"Actual Size (1x)", @"1", cmd, "view.scale1");
        item(view, @"Double Size (2x)", @"2", cmd, "view.scale2");
        item(view, @"Triple Size (3x)", @"3", cmd, "view.scale3");
        [view addItem:[NSMenuItem separatorItem]];
        item(view, @"LO-RES", @"", 0, "view.lores"); // DMAOS's view.lores: toggles LO-RES and HI-RES 1024 x 640
        [view addItem:[NSMenuItem separatorItem]];
        item(view, @"Fullscreen", @"f", cmd, "view.fullscreen");
        item(view, @"Enter Full Screen", @"f", cmd | NSEventModifierFlagControl, "view.fullscreen");
    }
}

// ---------------------------------------------------------------- CoreMIDI in
static std::function<void(uint8_t, uint8_t, uint8_t)> midiCb;
static MIDIClientRef client = 0;
static MIDIPortRef port = 0;

static MIDIPortRef outPort = 0;
static std::mutex destLock;
static std::map<std::string, MIDIEndpointRef> destByName; // (made when first asked, again after the setup changes)
static bool destKnown = false;
static void forgetDestinations() { const std::lock_guard<std::mutex> g(destLock); destKnown = false; }
static std::string nameOf(MIDIObjectRef o) {
    CFStringRef s = nullptr;
    if (MIDIObjectGetStringProperty(o, kMIDIPropertyDisplayName, &s) != noErr || !s) return {};
    char b[256] = {};
    CFStringGetCString(s, b, sizeof b, kCFStringEncodingUTF8);
    CFRelease(s);
    return b;
}
static void learnDestinations() { // (destLock held)
    destByName.clear();
    const ItemCount n = MIDIGetNumberOfDestinations();
    for (ItemCount i = 0; i < n; ++i) { const MIDIEndpointRef d = MIDIGetDestination(i); const std::string nm = nameOf(d); if (!nm.empty() && !destByName.count(nm)) destByName[nm] = d; }
    destKnown = true;
}

static void connectAll() {
    const ItemCount n = MIDIGetNumberOfSources();
    for (ItemCount i = 0; i < n; ++i) MIDIPortConnectSource(port, MIDIGetSource(i), nullptr);
}

void startMidi(std::function<void(uint8_t, uint8_t, uint8_t)> in) {
    midiCb = std::move(in);
    if (MIDIClientCreateWithBlock(CFSTR("STELLATE 88"), &client, ^(const MIDINotification* note) {
            if (note->messageID == kMIDIMsgSetupChanged) { connectAll(); forgetDestinations(); }
        }) != noErr) return;
    MIDIOutputPortCreate(client, CFSTR("out"), &outPort); // (MIDI out: midiSend)
    if (MIDIInputPortCreateWithProtocol(client, CFSTR("in"), kMIDIProtocol_1_0, &port, ^(const MIDIEventList* list, void*) {
            const MIDIEventPacket* p = &list->packet[0];
            for (UInt32 k = 0; k < list->numPackets; ++k) {
                for (UInt32 w = 0; w < p->wordCount; ++w) {
                    const UInt32 u = p->words[w];
                    if ((u >> 28) == 0x2) { // a MIDI 1.0 channel voice message in a UMP
                        const uint8_t s = uint8_t(u >> 16), a = uint8_t(u >> 8) & 0x7F, b = uint8_t(u) & 0x7F;
                        if (s >= 0x80 && s < 0xF0 && midiCb) midiCb(s, a, b);
                    }
                }
                p = MIDIEventPacketNext(p);
            }
        }) != noErr) return;
    connectAll();
}

// ---------------------------------------------------------------- CoreMIDI out
std::vector<std::string> midiDestinations() {
    const std::lock_guard<std::mutex> g(destLock);
    learnDestinations();
    std::vector<std::string> out;
    for (const auto& kv : destByName) out.push_back(kv.first);
    return out;
}

// a message as a MIDI 1.0 UMP (a channel voice message: type 2; the clock, start, stop, song position: type 1), at
// its time in the host's clock (the steady clock's distance from now, in mach ticks)
void midiSend(const std::string& dest, const uint8_t* b, int n, int64_t ns) {
    if (outPort == 0 || n < 1) return;
    MIDIEndpointRef to = 0;
    {
        const std::lock_guard<std::mutex> g(destLock);
        if (!destKnown) learnDestinations();
        const auto it = destByName.find(dest);
        if (it == destByName.end()) return;
        to = it->second;
    }
    static mach_timebase_info_data_t tb = [] { mach_timebase_info_data_t t {}; mach_timebase_info(&t); return t; }();
    const int64_t now = std::chrono::duration_cast<std::chrono::nanoseconds>(std::chrono::steady_clock::now().time_since_epoch()).count();
    const int64_t ahead = std::max<int64_t>(0, ns - now);
    const MIDITimeStamp at = mach_absolute_time() + MIDITimeStamp(double(ahead) * tb.denom / tb.numer);
    const uint32_t word = (b[0] < 0xF0 ? 0x20000000u : 0x10000000u) | uint32_t(b[0]) << 16 | uint32_t(n > 1 ? b[1] & 0x7F : 0) << 8 | uint32_t(n > 2 ? b[2] & 0x7F : 0);
    MIDIEventList list {};
    MIDIEventPacket* p = MIDIEventListInit(&list, kMIDIProtocol_1_0);
    p = MIDIEventListAdd(&list, sizeof list, p, at, 1, &word);
    if (p) MIDISendEventList(outPort, to, &list);
}

} // namespace s88m::host
