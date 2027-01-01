// SPDX-License-Identifier: MIT
// The sound device through an output unit, and MIDI through Core MIDI.
#import "Shell.h"
#import <AVFoundation/AVFoundation.h>
#import <AudioToolbox/AudioToolbox.h>
#import <CoreMIDI/CoreMIDI.h>
#import <TargetConditionals.h>
#include "Input.h"
#include <mach/mach_time.h>

using s88::app::App;
using s88::app::Timed;

static double seconds(uint64_t host) {
    static const double unit = [] { mach_timebase_info_data_t t; mach_timebase_info(&t); return double(t.numer) / t.denom * 1e-9; }();
    return double(host) * unit;
}
static uint64_t host(double s) {
    static const double unit = 1 / seconds(1);
    return uint64_t(std::max(0.0, s) * unit);
}

@interface S88Sound ()
- (void)again;
@end

namespace {
#if !TARGET_OS_IPHONE
struct Mic { // (on a Mac it is a device of its own)
    AudioUnit unit = nullptr;
    std::vector<float> part[2];
    s88::app::Input sound;

    static OSStatus take(void *ctx, AudioUnitRenderActionFlags *flags, const AudioTimeStamp *t, UInt32 bus, UInt32 n, AudioBufferList *) {
        auto &m = *static_cast<Mic *>(ctx);
        if (n > m.part[0].size()) return noErr;
        struct { AudioBufferList list; AudioBuffer second; } b;
        b.list.mNumberBuffers = 2;
        for (int c = 0; c < 2; ++c) b.list.mBuffers[c] = { 1, UInt32(n * sizeof(float)), m.part[c].data() };
        if (const OSStatus e = AudioUnitRender(m.unit, flags, t, bus, n, &b.list)) return e;
        m.sound.write(m.part[0].data(), m.part[1].data(), int(n));
        return noErr;
    }
};
#endif

struct Wire {
    App *app = nullptr;
    AudioUnit unit = nullptr;
    std::atomic<bool> input {false};
    double wait = 0; // from a block's time to the ear, beyond what its time says
    std::vector<float> in[2];
    double rate = 48000;
#if !TARGET_OS_IPHONE
    Mic mic;
#endif
    std::atomic<uint64_t> blocks {0};
    dispatch_semaphore_t sent = nullptr;
};

OSStatus render(void *ctx, AudioUnitRenderActionFlags *flags, const AudioTimeStamp *at, UInt32, UInt32 frames, AudioBufferList *out) {
    auto &w = *static_cast<Wire *>(ctx);
    auto *L = static_cast<float *>(out->mBuffers[0].mData), *R = static_cast<float *>(out->mBuffers[out->mNumberBuffers > 1].mData);
    const float *inL = nullptr, *inR = nullptr;
    if (w.input && frames <= w.in[0].size()) {
#if TARGET_OS_IPHONE
        struct { AudioBufferList list; AudioBuffer second; } b;
        b.list.mNumberBuffers = 2;
        for (int c = 0; c < 2; ++c) b.list.mBuffers[c] = { 1, UInt32(frames * sizeof(float)), w.in[c].data() };
        AudioUnitRenderActionFlags f = 0;
        const bool got = AudioUnitRender(w.unit, &f, at, 1, frames, &b.list) == noErr;
#else
        const bool got = w.mic.sound.read(w.in[0].data(), w.in[1].data(), int(frames), w.rate);
#endif
        if (got) { inL = w.in[0].data(); inR = w.in[1].data(); }
    }
    const double now = seconds(mach_absolute_time());
    const double heard = (at->mFlags & kAudioTimeStampHostTimeValid ? std::max(now, seconds(at->mHostTime)) : now) + w.wait;
    w.app->render(inL, inR, L, R, int(frames), now, heard);
    for (UInt32 c = 2; c < out->mNumberBuffers; ++c) std::memset(out->mBuffers[c].mData, 0, out->mBuffers[c].mDataByteSize);
    *flags &= ~kAudioUnitRenderAction_OutputIsSilence;
    w.blocks.fetch_add(1, std::memory_order_relaxed);
    dispatch_semaphore_signal(w.sent);
    return noErr;
}
} // namespace

@implementation S88Sound {
    Wire wire;
    MIDIClientRef client;
    MIDIPortRef in, out;
    MIDIEndpointRef source, destination;
    std::atomic<bool> closing;
    NSThread *sender;
    BOOL wants, listening, letGo;
}

- (instancetype)initWithApp:(App *)app {
    if (!(self = [super init])) return nil;
    wire.app = app;
    wire.sent = dispatch_semaphore_create(0);
    [self openMidi];
#if TARGET_OS_IPHONE
    NSNotificationCenter *n = NSNotificationCenter.defaultCenter;
    [n addObserver:self selector:@selector(interrupted:) name:AVAudioSessionInterruptionNotification object:nil];
    [n addObserver:self selector:@selector(routed:) name:AVAudioSessionRouteChangeNotification object:nil];
    [n addObserver:self selector:@selector(again) name:AVAudioSessionMediaServicesWereResetNotification object:nil];
#endif
    return self;
}

- (void)dealloc {
    [self stop];
    [NSNotificationCenter.defaultCenter removeObserver:self];
    closing = true;
    dispatch_semaphore_signal(wire.sent);
    if (client) MIDIClientDispose(client);
}

- (BOOL)running { return wire.unit != nullptr; }

static NSError *why(OSStatus s, NSString *what) {
    return s == noErr ? nil : [NSError errorWithDomain:NSOSStatusErrorDomain code:s userInfo:@{ NSLocalizedDescriptionKey : what }];
}

- (NSError *)start {
    [self stop];
    wants = YES;
    double rate = 48000;
#if TARGET_OS_IPHONE
    NSError *bad = nil;
    AVAudioSession *s = AVAudioSession.sharedInstance;
    const BOOL mic = listening;
    const auto with = AVAudioSessionCategoryOptionMixWithOthers;
    if (mic) [s setCategory:AVAudioSessionCategoryPlayAndRecord mode:AVAudioSessionModeDefault
                    options:with | AVAudioSessionCategoryOptionDefaultToSpeaker | AVAudioSessionCategoryOptionAllowBluetoothA2DP error:&bad];
    else [s setCategory:AVAudioSessionCategoryPlayback mode:AVAudioSessionModeDefault options:with error:&bad];
    [s setPreferredSampleRate:48000 error:nil];
    [s setPreferredIOBufferDuration:0.01 error:nil];
    if (![s setActive:YES error:&bad]) return bad;
    rate = s.sampleRate;
    const bool input = mic && s.inputAvailable;
    AudioComponentDescription d { kAudioUnitType_Output, kAudioUnitSubType_RemoteIO, kAudioUnitManufacturer_Apple, 0, 0 };
#else
    const bool input = listening && [self openMic];
    AudioComponentDescription d { kAudioUnitType_Output, kAudioUnitSubType_DefaultOutput, kAudioUnitManufacturer_Apple, 0, 0 };
#endif
    AudioUnit u = nullptr;
    AudioComponent c = AudioComponentFindNext(nullptr, &d);
    OSStatus e = c ? AudioComponentInstanceNew(c, &u) : kAudioUnitErr_NoConnection;
    if (e != noErr) return why(e, @"There is no sound output");
    const UInt32 on = 1;
#if TARGET_OS_IPHONE
    if (input) AudioUnitSetProperty(u, kAudioOutputUnitProperty_EnableIO, kAudioUnitScope_Input, 1, &on, sizeof on);
#else
    (void)on;
    AudioStreamBasicDescription now {};
    UInt32 size = sizeof now;
    if (AudioUnitGetProperty(u, kAudioUnitProperty_StreamFormat, kAudioUnitScope_Output, 0, &now, &size) == noErr && now.mSampleRate > 0) rate = now.mSampleRate;
#endif
    AudioStreamBasicDescription f {};
    f.mSampleRate = rate;
    f.mFormatID = kAudioFormatLinearPCM;
    f.mFormatFlags = kAudioFormatFlagsNativeFloatPacked | kAudioFormatFlagIsNonInterleaved;
    f.mBytesPerPacket = f.mBytesPerFrame = sizeof(float);
    f.mFramesPerPacket = 1;
    f.mChannelsPerFrame = 2;
    f.mBitsPerChannel = 32;
    e = AudioUnitSetProperty(u, kAudioUnitProperty_StreamFormat, kAudioUnitScope_Input, 0, &f, sizeof f);
    if (e == noErr && input) e = AudioUnitSetProperty(u, kAudioUnitProperty_StreamFormat, kAudioUnitScope_Output, 1, &f, sizeof f);
    UInt32 most = 4096; // (a phone with its screen off asks for this many at once)
    if (e == noErr) e = AudioUnitSetProperty(u, kAudioUnitProperty_MaximumFramesPerSlice, kAudioUnitScope_Global, 0, &most, sizeof most);
    AURenderCallbackStruct cb { render, &wire };
    if (e == noErr) e = AudioUnitSetProperty(u, kAudioUnitProperty_SetRenderCallback, kAudioUnitScope_Input, 0, &cb, sizeof cb);
    if (e != noErr) { AudioComponentInstanceDispose(u); return why(e, @"The sound output refused the format"); }
    for (auto &x : wire.in) x.assign(most, 0.f);
    wire.rate = rate;
    wire.unit = u;
    wire.input = input;
    wire.app->prepare(rate, 512);
#if TARGET_OS_IPHONE
    wire.wait = s.outputLatency;
    wire.app->deviceLatency(int(std::lround((s.inputLatency + s.outputLatency + 2 * s.IOBufferDuration) * rate)));
#else
    double late = 0;
    UInt32 n = sizeof late;
    if (AudioUnitGetProperty(u, kAudioUnitProperty_Latency, kAudioUnitScope_Global, 0, &late, &n) == noErr) wire.wait = late;
    [self measure];
    AudioUnitAddPropertyListener(u, kAudioUnitProperty_StreamFormat, [](void *me, AudioUnit unit, AudioUnitPropertyID, AudioUnitScope scope, AudioUnitElement) {
        if (scope != kAudioUnitScope_Output) return;
        S88Sound *s = (__bridge S88Sound *)me;
        dispatch_async(dispatch_get_main_queue(), ^{ if (s->wire.unit == unit) [s again]; }); // (another device, or its rate was changed)
    }, (__bridge void *)self);
#endif
    e = AudioUnitInitialize(u);
    if (e == noErr) e = AudioOutputUnitStart(u);
    if (e != noErr) { [self stop]; wants = YES; return why(e, @"The sound output would not start"); }
    return nil;
}

- (void)stop {
    wants = NO;
    if (!wire.unit) return;
    AudioOutputUnitStop(wire.unit);
    AudioUnitUninitialize(wire.unit);
    AudioComponentInstanceDispose(wire.unit);
    wire.unit = nullptr;
#if !TARGET_OS_IPHONE
    [self closeMic];
#endif
}

- (void)listen:(BOOL)on done:(void (^)(BOOL))done {
    if (!on) {
#if TARGET_OS_IPHONE
        letGo = listening; // (the one unit does both, and would be heard to stop: it waits for a rest)
#else
        listening = NO;
        wire.input = false;
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW, NSEC_PER_SEC / 10), dispatch_get_main_queue(), ^{ if (!self->listening) [self closeMic]; });
#endif
        done(YES);
        return;
    }
    letGo = NO;
    [AVCaptureDevice requestAccessForMediaType:AVMediaTypeAudio completionHandler:^(BOOL yes) {
        dispatch_async(dispatch_get_main_queue(), ^{
            if (!yes) { done(NO); return; }
            if (self->listening && self->wire.input) { done(YES); return; }
            self->listening = YES;
#if TARGET_OS_IPHONE
            NSError *e = [self start];
            if (e) NSLog(@"Stellate: %@ (%ld)", e.localizedDescription, (long)e.code);
#else
            if ([self openMic]) { self->wire.input = true; [self measure]; }
#endif
            const BOOL is = self->wire.input;
            if (!is) self->listening = NO;
            done(is);
        });
    }];
}

- (void)rest {
    if (!letGo) return;
    letGo = listening = NO;
    if (wants) [self start];
}

#if !TARGET_OS_IPHONE
static UInt32 number(AudioObjectID o, AudioObjectPropertySelector what, AudioObjectPropertyScope scope) {
    const AudioObjectPropertyAddress a { what, scope, kAudioObjectPropertyElementMain };
    UInt32 x = 0, size = sizeof x;
    return AudioObjectGetPropertyData(o, &a, 0, nullptr, &size, &x) == noErr ? x : 0;
}
static double late(AudioObjectID device, AudioObjectPropertyScope scope) { // in frames
    return double(number(device, kAudioDevicePropertyLatency, scope)) + number(device, kAudioDevicePropertySafetyOffset, scope) +
        number(device, kAudioDevicePropertyBufferFrameSize, scope);
}
// how long a sound takes from the app, through the air, and back into it
- (void)measure {
    const AudioObjectID to = number(kAudioObjectSystemObject, kAudioHardwarePropertyDefaultOutputDevice, kAudioObjectPropertyScopeGlobal);
    const AudioObjectID from = number(kAudioObjectSystemObject, kAudioHardwarePropertyDefaultInputDevice, kAudioObjectPropertyScopeGlobal);
    double s = late(to, kAudioObjectPropertyScopeOutput) / wire.rate;
    if (wire.input) s += (late(from, kAudioObjectPropertyScopeInput) + wire.mic.sound.slack()) / wire.mic.sound.rate() + 512 / wire.rate;
    wire.app->deviceLatency(int(std::lround(s * wire.rate)));
}
- (BOOL)openMic { // (only while wire.input is false, or the output is stopped)
    [self closeMic];
    AudioComponentDescription d { kAudioUnitType_Output, kAudioUnitSubType_HALOutput, kAudioUnitManufacturer_Apple, 0, 0 };
    AudioComponent c = AudioComponentFindNext(nullptr, &d);
    AudioObjectID device = number(kAudioObjectSystemObject, kAudioHardwarePropertyDefaultInputDevice, kAudioObjectPropertyScopeGlobal);
    AudioUnit u = nullptr;
    if (!device || !c || AudioComponentInstanceNew(c, &u) != noErr) return NO;
    Mic &m = wire.mic;
    const UInt32 on = 1, off = 0;
    OSStatus e = AudioUnitSetProperty(u, kAudioOutputUnitProperty_EnableIO, kAudioUnitScope_Input, 1, &on, sizeof on);
    if (!e) e = AudioUnitSetProperty(u, kAudioOutputUnitProperty_EnableIO, kAudioUnitScope_Output, 0, &off, sizeof off);
    if (!e) e = AudioUnitSetProperty(u, kAudioOutputUnitProperty_CurrentDevice, kAudioUnitScope_Global, 0, &device, sizeof device);
    AudioStreamBasicDescription f {};
    UInt32 size = sizeof f;
    if (!e) e = AudioUnitGetProperty(u, kAudioUnitProperty_StreamFormat, kAudioUnitScope_Input, 1, &f, &size);
    const UInt32 have = f.mChannelsPerFrame;
    if (!e && (!have || f.mSampleRate <= 0)) e = kAudioUnitErr_FormatNotSupported;
    const int block = int(std::max<UInt32>(64, number(device, kAudioDevicePropertyBufferFrameSize, kAudioObjectPropertyScopeInput)));
    if (!e) m.sound.begin(f.mSampleRate, block);
    f = { m.sound.rate(), kAudioFormatLinearPCM, kAudioFormatFlagsNativeFloatPacked | kAudioFormatFlagIsNonInterleaved, 4, 1, 4, 2, 32, 0 };
    if (!e) e = AudioUnitSetProperty(u, kAudioUnitProperty_StreamFormat, kAudioUnitScope_Output, 1, &f, sizeof f);
    if (!e && have == 1) { // (one microphone is heard in both ears)
        const SInt32 both[2] = { 0, 0 };
        e = AudioUnitSetProperty(u, kAudioOutputUnitProperty_ChannelMap, kAudioUnitScope_Output, 1, both, sizeof both);
    }
    for (auto &x : m.part) x.assign(8192, 0.f);
    AURenderCallbackStruct cb { Mic::take, &m };
    if (!e) e = AudioUnitSetProperty(u, kAudioOutputUnitProperty_SetInputCallback, kAudioUnitScope_Global, 0, &cb, sizeof cb);
    m.unit = u;
    if (!e) e = AudioUnitInitialize(u);
    if (!e) e = AudioOutputUnitStart(u);
    if (e) { NSLog(@"Stellate: the microphone would not start (%d)", int(e)); [self closeMic]; return NO; }
    return YES;
}
- (void)closeMic {
    Mic &m = wire.mic;
    if (!m.unit) return;
    AudioOutputUnitStop(m.unit);
    AudioUnitUninitialize(m.unit);
    AudioComponentInstanceDispose(m.unit);
    m.unit = nullptr;
}
#endif

- (void)again {
    dispatch_async(dispatch_get_main_queue(), ^{
        if (!self->wants) return;
#if !TARGET_OS_IPHONE
        // Only when the rate is another: the unit follows a change of device by itself.
        AudioStreamBasicDescription now {}, was {};
        UInt32 a = sizeof now, b = sizeof was;
        if (self->wire.unit && AudioUnitGetProperty(self->wire.unit, kAudioUnitProperty_StreamFormat, kAudioUnitScope_Output, 0, &now, &a) == noErr &&
            AudioUnitGetProperty(self->wire.unit, kAudioUnitProperty_StreamFormat, kAudioUnitScope_Input, 0, &was, &b) == noErr && now.mSampleRate == was.mSampleRate) return;
#endif
        if (NSError *e = [self start]) NSLog(@"Stellate: %@ (%ld)", e.localizedDescription, (long)e.code);
    });
}

#if TARGET_OS_IPHONE
- (void)interrupted:(NSNotification *)n { // (a telephone call)
    if ([n.userInfo[AVAudioSessionInterruptionTypeKey] unsignedIntegerValue] == AVAudioSessionInterruptionTypeEnded) [self again];
}
- (void)routed:(NSNotification *)n {
    const auto reason = [n.userInfo[AVAudioSessionRouteChangeReasonKey] unsignedIntegerValue];
    if (reason == AVAudioSessionRouteChangeReasonNewDeviceAvailable || reason == AVAudioSessionRouteChangeReasonOldDeviceUnavailable) [self again];
}
#endif

// ------------------------------------------------------------------ MIDI
// Every keyboard there is plays the app, and other apps can send to "Stellate". What the tracks play goes to every output
// that is a device, and from "Stellate" to any app that listens.
- (void)openMidi {
    __weak S88Sound *me = self;
    if (MIDIClientCreateWithBlock(CFSTR("Stellate"), &client, ^(const MIDINotification *n) {
        if (n->messageID == kMIDIMsgSetupChanged) dispatch_async(dispatch_get_main_queue(), ^{ [me connect]; });
    }) != noErr) { client = 0; return; }
    App *app = wire.app;
    // Core MIDI calls this on one thread of its own, whatever the source.
    MIDIReadBlock read = ^(const MIDIPacketList *list, void *) {
        const MIDIPacket *p = &list->packet[0];
        for (UInt32 i = 0; i < list->numPackets; ++i, p = MIDIPacketNext(p)) {
            const double at = p->timeStamp ? seconds(p->timeStamp) : seconds(mach_absolute_time());
            uint8_t status = 0;
            for (int k = 0; k < p->length;) {
                const uint8_t b = p->data[k];
                if (b >= 0xF8) { ++k; continue; }
                if (b >= 0xF0) { status = 0; ++k; while (k < p->length && p->data[k] < 0x80) ++k; continue; }
                if (b >= 0x80) { status = b; ++k; }
                const int need = (status & 0xE0) == 0xC0 ? 1 : 2;
                if (!status || k + need > p->length) break;
                Timed t;
                t.at = at;
                t.n = uint8_t(need + 1);
                t.b[0] = status;
                t.b[1] = p->data[k] & 127;
                t.b[2] = need > 1 ? p->data[k + 1] & 127 : 0;
                app->keys.push(t);
                k += need;
            }
        }
    };
    MIDIInputPortCreateWithBlock(client, CFSTR("In"), &in, read);
    MIDIDestinationCreateWithBlock(client, CFSTR("Stellate"), &destination, read);
    MIDIOutputPortCreate(client, CFSTR("Out"), &out);
    MIDISourceCreate(client, CFSTR("Stellate"), &source);
    [self connect];
    dispatch_semaphore_t sent = wire.sent;
    sender = [[NSThread alloc] initWithBlock:^{
        for (;;) {
            dispatch_semaphore_wait(sent, DISPATCH_TIME_FOREVER);
            S88Sound *s = me;
            if (!s || s->closing) return;
            [s send];
        }
    }];
    sender.qualityOfService = NSQualityOfServiceUserInteractive;
    [sender start];
}

- (void)connect {
    for (ItemCount i = 0; i < MIDIGetNumberOfSources(); ++i) {
        const MIDIEndpointRef e = MIDIGetSource(i);
        if (e != source) MIDIPortConnectSource(in, e, nullptr); // (one that is connected already stays so)
    }
}

- (void)send {
    Timed t;
    while (wire.app->notes.pop(t)) {
        MIDIPacketList list;
        MIDIPacket *p = MIDIPacketListInit(&list);
        if (!MIDIPacketListAdd(&list, sizeof list, p, host(t.at), t.n, t.b)) continue;
        for (ItemCount i = 0; i < MIDIGetNumberOfDestinations(); ++i) {
            const MIDIEndpointRef e = MIDIGetDestination(i);
            MIDIEntityRef device = 0;
            if (e != destination && MIDIEndpointGetEntity(e, &device) == noErr && device) MIDISend(out, e, &list);
        }
        MIDIReceived(source, &list);
    }
}
@end
