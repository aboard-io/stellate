// SPDX-License-Identifier: MIT
#import "Shell.h"
#import <AVFoundation/AVFoundation.h>
#import <TargetConditionals.h>
#import <UniformTypeIdentifiers/UniformTypeIdentifiers.h>
#if TARGET_OS_IPHONE
#import <UIKit/UIKit.h>
#else
#import <AppKit/AppKit.h>
#endif
#include "Files.h"

using s88::Json;
using s88::app::App;
using s88::app::Bytes;

static NSString *const scheme = @"stellate";
static NSString *const start = @"stellate://app/index.html";

// The page has an object to talk to before any of its own scripts run (ui/bridge.js). A page inside the page (the Room)
// talks to the same one. What is called before the page listens cannot happen: it asks first.
static NSString *const native = @R"js((() => {
  if (window !== window.top) { try { if (window.top.__S88_APP__) window.__S88_APP__ = window.top.__S88_APP__; } catch { /* not ours */ } return; }
  const on = new Map(), send = x => window.webkit.messageHandlers.s88.postMessage(JSON.stringify(x));
  const tell = (name, data) => { for (const fn of on.get(name) || []) { try { fn(data); } catch (e) { console.error(name, e); } } };
  window.__S88_APP__ = {
    initialisationData: {},
    backend: {
      addEventListener(name, fn) { if (!on.has(name)) on.set(name, []); on.get(name).push(fn); },
      emitEvent(name, e) { if (name === 's88invoke') send([e.resultId, ...e.params]); },
    },
    tell, done: (promiseId, json) => tell('s88complete', { promiseId, result: json === '' ? undefined : JSON.parse(json) }),
  };
})();)js";

static NSString *text(const std::string &s) {
    NSString *t = [[NSString alloc] initWithBytes:s.data() length:s.size() encoding:NSUTF8StringEncoding];
    return t ?: @"";
}

/// Where a file waits while the person says where it goes: a place of its own, so that it is in nothing's way
static NSURL *waiting(NSString *name) {
    const std::string dir = s88::exportDirFromEnv(); // (a test has no dialog, which nobody could press)
    NSURL *at = [NSURL fileURLWithPath:dir.empty() ? [NSTemporaryDirectory() stringByAppendingPathComponent:NSUUID.UUID.UUIDString] : text(dir) isDirectory:YES];
    [NSFileManager.defaultManager createDirectoryAtURL:at withIntermediateDirectories:YES attributes:nil error:nil];
    return [at URLByAppendingPathComponent:text(App::safeName(name.UTF8String))];
}

static NSURL *pages() { return [NSBundle.mainBundle.resourceURL URLByAppendingPathComponent:@"ui" isDirectory:YES]; }

static bool readPage(const std::string &path, Bytes &out) {
    NSData *d = [NSData dataWithContentsOfURL:[pages() URLByAppendingPathComponent:text(path)]];
    if (!d) return false;
    const auto *b = static_cast<const uint8_t *>(d.bytes);
    out.assign(b, b + d.length);
    return true;
}

/// Any sound file the system reads, as floats. Empty: it reads none of it.
static std::vector<float> decode(const Bytes &file, NSString *name, int most, int &channels, double &rate) {
    std::vector<float> x;
    NSString *ending = name.pathExtension.length ? name.pathExtension : @"wav";
    NSURL *at = [[NSURL fileURLWithPath:NSTemporaryDirectory()]
        URLByAppendingPathComponent:[NSString stringWithFormat:@"%@.%@", NSUUID.UUID.UUIDString, ending]];
    if (![[NSData dataWithBytesNoCopy:(void *)file.data() length:file.size() freeWhenDone:NO] writeToURL:at atomically:NO]) return x;
    @autoreleasepool {
        AVAudioFile *f = [[AVAudioFile alloc] initForReading:at commonFormat:AVAudioPCMFormatFloat32 interleaved:NO error:nil];
        AVAudioPCMBuffer *part = f ? [[AVAudioPCMBuffer alloc] initWithPCMFormat:f.processingFormat frameCapacity:65536] : nil;
        const int have = int(f.processingFormat.channelCount);
        rate = f.processingFormat.sampleRate;
        channels = std::min(most, have);
        const double longest = rate * s88::takeSecsMost;
        while (part && channels > 0 && double(x.size() / size_t(channels)) < longest && [f readIntoBuffer:part error:nil] && part.frameLength > 0)
            for (AVAudioFrameCount i = 0; i < part.frameLength; ++i)
                for (int c = 0; c < channels; ++c) x.push_back(part.floatChannelData[c][i]);
    }
    [NSFileManager.defaultManager removeItemAtURL:at error:nil];
    return x;
}

@interface S88Shell () <WKScriptMessageHandler, WKURLSchemeHandler, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate>
@end

@implementation S88Shell {
    std::unique_ptr<App> app;
    __weak id<S88Face> face;
    dispatch_queue_t studio, slow, disk; // the page's calls in their order; what takes long; keeping the work
    dispatch_source_t clock;
    NSMutableSet<id<WKURLSchemeTask>> *asking;
    NSString *work;
    NSURL *saved;
    BOOL talking, picking;
    int still; // ticks with nothing to hear
    std::atomic<bool> behind; // the page has not had the last status yet
}

- (instancetype)initWithFace:(id<S88Face>)f {
    if (!(self = [super init])) return nil;
    face = f;
    asking = [NSMutableSet set];
    studio = dispatch_queue_create("stellate.studio", dispatch_queue_attr_make_with_qos_class(DISPATCH_QUEUE_SERIAL, QOS_CLASS_USER_INTERACTIVE, 0));
    slow = dispatch_queue_create("stellate.slow", dispatch_queue_attr_make_with_qos_class(DISPATCH_QUEUE_SERIAL, QOS_CLASS_USER_INITIATED, 0));
    disk = dispatch_queue_create("stellate.disk", dispatch_queue_attr_make_with_qos_class(DISPATCH_QUEUE_SERIAL, QOS_CLASS_UTILITY, 0));
    app = std::make_unique<App>(readPage, std::string(S88Home().UTF8String));
    NSURL *support = [NSFileManager.defaultManager URLForDirectory:NSApplicationSupportDirectory inDomain:NSUserDomainMask
                                                 appropriateForURL:nil create:YES error:nil];
    NSString *own = NSProcessInfo.processInfo.environment[@"S88_WORK_DIR"]; // (a test's: the person's work is left alone)
    work = own ?: [support URLByAppendingPathComponent:@"Stellate/Work"].path;
    app->restore(work.fileSystemRepresentation);

    _sound = [[S88Sound alloc] initWithApp:app.get()];

    WKWebViewConfiguration *c = [WKWebViewConfiguration new];
    [c setURLSchemeHandler:self forURLScheme:scheme];
    // a song goes on when the window is behind another
    if (@available(macOS 14.0, iOS 17.0, *)) c.preferences.inactiveSchedulingPolicy = WKInactiveSchedulingPolicyNone;
    c.mediaTypesRequiringUserActionForPlayback = WKAudiovisualMediaTypeNone;
#if TARGET_OS_IPHONE
    c.allowsInlineMediaPlayback = YES;
#endif
    [c.userContentController addScriptMessageHandler:self name:@"s88"];
    [c.userContentController addUserScript:[[WKUserScript alloc] initWithSource:native injectionTime:WKUserScriptInjectionTimeAtDocumentStart
                                                                forMainFrameOnly:NO]];
    _view = S88MakeView(CGRectMake(0, 0, 1280, 800), c);
    _view.navigationDelegate = self;
    _view.UIDelegate = self;
#if DEBUG
    if (@available(macOS 13.3, iOS 16.4, *)) _view.inspectable = YES;
#endif
    if (@available(macOS 13.3, iOS 16.4, *)) if (NSProcessInfo.processInfo.environment[@"S88_INSPECT"]) _view.inspectable = YES;
    [_view loadRequest:[NSURLRequest requestWithURL:[NSURL URLWithString:start]]];

    clock = dispatch_source_create(DISPATCH_SOURCE_TYPE_TIMER, 0, 0, studio);
    dispatch_source_set_timer(clock, DISPATCH_TIME_NOW, NSEC_PER_SEC / 30, NSEC_PER_MSEC * 4);
    __weak S88Shell *me = self;
    __block int turn = 0;
    dispatch_source_set_event_handler(clock, ^{
        [me tick];
        if (++turn % 300 == 0) [me saveSoon]; // (every ten seconds, if there is anything new)
    });
    dispatch_resume(clock);
    return self;
}

// ------------------------------------------------------------------ to the page
- (void)tell:(NSString *)name text:(NSString *)data then:(void (^)(void))then {
    dispatch_async(dispatch_get_main_queue(), ^{
        [self->_view callAsyncJavaScript:@"window.__S88_APP__?.tell(name, data)" arguments:@{ @"name" : name, @"data" : data }
                                 inFrame:nil inContentWorld:WKContentWorld.pageWorld
                       completionHandler:^(id, NSError *) { if (then) then(); }];
    });
}

- (void)tick {
    const std::string status = app->tick();
    if (++still, !app->resting()) still = 0;
    if (still == 60) { still = 0; dispatch_async(dispatch_get_main_queue(), ^{ [self->_sound rest]; if (self->_hidden) [self->_sound stop]; }); }
    if (!talking || behind.exchange(true)) return; // (a page that is busy gets the next one, never a queue of old ones)
    [self tell:@"s88status" text:text(status) then:^{ self->behind = false; }];
    Bytes meters;
    if (app->taps(meters)) [self tell:@"s88tap" text:text(s88::app::base64(meters.data(), meters.size())) then:nil];
}

- (void)answer:(NSNumber *)call with:(const std::string &)json {
    NSString *t = text(json);
    dispatch_async(dispatch_get_main_queue(), ^{
        [self->_view callAsyncJavaScript:@"window.__S88_APP__?.done(id, json)" arguments:@{ @"id" : call, @"json" : t }
                                 inFrame:nil inContentWorld:WKContentWorld.pageWorld completionHandler:nil];
    });
}

- (void)run:(NSString *)script { [_view evaluateJavaScript:script completionHandler:nil]; }

// ------------------------------------------------------------------ from the page
- (void)userContentController:(WKUserContentController *)c didReceiveScriptMessage:(WKScriptMessage *)m {
    if (![m.body isKindOfClass:NSString.class] || ![m.frameInfo.securityOrigin.protocol isEqual:scheme]) return;
    const std::string body = ((NSString *)m.body).UTF8String;
    dispatch_async(studio, ^{
        bool ok = false;
        const Json said = Json::parse(body, &ok);
        if (!ok || !said.isArray() || said.size() < 2 || !said[1].isString()) return;
        self->talking = YES;
        Json args = Json::array();
        for (size_t i = 2; i < said.size(); ++i) args.push(said[i]);
        [self call:said[1].str() args:args id:@(said[0].num())];
    });
}

/// On the studio's queue.
- (void)call:(const std::string &)cmd args:(const Json &)args id:(NSNumber *)call {
    if (cmd == "exportFile") { [self exportFile:text(args[0].str()) bytes:args[1].str() id:call]; return; }
    if (cmd == "importFile" || cmd == "importFiles") {
        NSMutableArray *endings = [NSMutableArray array];
        for (size_t i = 0; i < args[0].size(); ++i) [endings addObject:text(args[0][i].str())];
        [self importFiles:endings several:cmd == "importFiles" id:call];
        return;
    }
    if (cmd == "clipboardSet") {
        NSString *t = text(args[0].str());
        dispatch_async(dispatch_get_main_queue(), ^{
#if TARGET_OS_IPHONE
            UIPasteboard.generalPasteboard.string = t;
#else
            [NSPasteboard.generalPasteboard clearContents];
            [NSPasteboard.generalPasteboard setString:t forType:NSPasteboardTypeString];
#endif
            [self answer:call with:"true"];
        });
        return;
    }
    if (cmd == "clipboardGet") {
        dispatch_async(dispatch_get_main_queue(), ^{
#if TARGET_OS_IPHONE
            NSString *t = UIPasteboard.generalPasteboard.string;
#else
            NSString *t = [NSPasteboard.generalPasteboard stringForType:NSPasteboardTypeString];
#endif
            [self answer:call with:Json(t ? t.UTF8String : "").dump()];
        });
        return;
    }
    if (cmd == "audioInput") {
        const BOOL on = args[0].num() != 0;
        dispatch_async(dispatch_get_main_queue(), ^{ [self->_sound listen:on done:^(BOOL is) { [self answer:call with:is ? "true" : "false"]; }]; });
        return;
    }
#if !TARGET_OS_IPHONE
    if (cmd == "io.devices" || cmd == "io.configure") {
        const Json want = cmd == "io.configure" ? args[0] : Json();
        dispatch_async(dispatch_get_main_queue(), ^{ [self device:want id:call]; });
        return;
    }
#endif
    if (cmd == "keyFocus") { [self answer:call with:"true"]; return; } // (the keys are always the page's here)
    if (cmd == "sungFind" || cmd == "importSample" || cmd == "audioImport") {
        const std::string what = cmd;
        const Json a = args;
        dispatch_async(slow, ^{ [self slow:what args:a id:call]; });
        return;
    }
    bool handled = false;
    const Json r = app->call(cmd, args, handled);
    [self answer:call with:handled ? r.dump() : ""];
}

#if !TARGET_OS_IPHONE
/// What the page asks of the sound device, {output, sampleRate, bufferSize}, and what there is
- (void)device:(const Json &)want id:(NSNumber *)call {
    Json o = Json::object();
    NSError *e = nil;
    if (want["output"].isString()) e = [_sound setDevice:text(want["output"].str()) input:NO];
    if (!e && want["bufferSize"].isNumber()) _sound.buffer = want["bufferSize"].integer(512);
    const bool later = !e && want["sampleRate"].isNumber() && want["sampleRate"].num() != _sound.rate;
    if (later) _sound.rate = want["sampleRate"].num();
    o.set("ok", !e);
    if (e) o.set("error", e.localizedDescription.UTF8String);
    for (const bool in : { false, true }) {
        Json all = Json::array();
        for (NSDictionary *d in [_sound devices:in]) {
            if (![d[@"id"] length]) continue; // (the page has a name for the system's)
            Json x = Json::object();
            x.set("id", [d[@"id"] UTF8String]);
            x.set("name", [d[@"name"] UTF8String]);
            all.push(std::move(x));
        }
        o.set(in ? "inputs" : "outputs", std::move(all));
    }
    Json rates = Json::array(), sizes = Json::array(), now = Json::object();
    for (NSNumber *r in _sound.rates) rates.push(r.doubleValue);
    for (NSNumber *b in _sound.buffers) sizes.push(b.intValue);
    o.set("sampleRates", std::move(rates));
    o.set("bufferSizes", std::move(sizes));
    now.set("output", [_sound device:NO].UTF8String);
    now.set("sampleRate", _sound.rate);
    now.set("bufferSize", _sound.buffer);
    o.set("config", std::move(now));
    const std::string json = o.dump();
    // (a device takes a moment to have another rate, and the page asks what it is when it has this answer)
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, later ? NSEC_PER_SEC / 2 : 0), dispatch_get_main_queue(), ^{ [self answer:call with:json]; });
}
#endif

- (void)slow:(const std::string &)cmd args:(const Json &)a id:(NSNumber *)call {
    if (cmd == "sungFind") {
        const int media = a[0]["media"].integer(-1);
        const Json found = app->findNotes(a[0], [&](int percent) {
            Json o = Json::object();
            o.set("media", media);
            o.set("progress", percent * .01);
            [self tell:@"sungProgress" text:text(o.dump()) then:nil];
        });
        [self answer:call with:found.dump()];
        return;
    }
    const bool take = cmd == "audioImport";
    int id = -1;
    if (take) { // (WAV and AIFF by the engine, which keeps what they say of their tempo)
        bool handled = false;
        id = app->call(cmd, a, handled).integer(-1);
    }
    Bytes file;
    if (id < 0 && s88::decodeBase64(a[0].str(), file)) {
        int channels = 0;
        double rate = 0;
        const auto x = decode(file, text(a[1].str()), take ? 2 : 16, channels, rate);
        if (!x.empty()) id = take ? app->importTake(x, channels, rate, a[1].str()) : app->importSample(x, channels, rate, a[1].str());
    }
    [self answer:call with:Json(id).dump()];
}

- (void)exportFile:(NSString *)name bytes:(const std::string &)base64 id:(NSNumber *)call {
    NSURL *file = waiting(name);
    if (!s88::writeBase64File(file.fileSystemRepresentation, base64)) { [self answer:call with:"\"\""]; return; }
    if (!s88::exportDirFromEnv().empty()) { [self answer:call with:Json(file.path.UTF8String).dump()]; return; }
    dispatch_async(dispatch_get_main_queue(), ^{
        if (self->picking || !self->face) { [self answer:call with:"\"\""]; return; }
        self->picking = YES;
        [self->face keep:file done:^(NSString *where) {
            self->picking = NO;
            [self answer:call with:Json(where.UTF8String).dump()];
        }];
    });
}

- (void)importFiles:(NSArray *)endings several:(BOOL)several id:(NSNumber *)call {
    dispatch_async(dispatch_get_main_queue(), ^{
        if (self->picking || !self->face) { [self answer:call with:several ? "[]" : "null"]; return; }
        self->picking = YES;
        [self->face pick:endings several:several done:^(NSArray<NSURL *> *urls) {
            self->picking = NO;
            dispatch_async(self->slow, ^{
                Json all = Json::array();
                for (NSURL *u in urls) {
                    const BOOL open = [u startAccessingSecurityScopedResource];
                    NSData *d = [NSData dataWithContentsOfURL:u options:NSDataReadingMappedIfSafe error:nil];
                    if (d) {
                        Json o = Json::object();
                        o.set("name", std::string(u.lastPathComponent.UTF8String));
                        o.set("base64", s88::app::base64(static_cast<const uint8_t *>(d.bytes), d.length));
                        all.push(std::move(o));
                    }
                    if (open) [u stopAccessingSecurityScopedResource];
                }
                [self answer:call with:several ? all.dump() : all[0].dump()];
            });
        }];
    });
}

// ------------------------------------------------------------------ the page's own files
- (void)webView:(WKWebView *)v startURLSchemeTask:(id<WKURLSchemeTask>)task {
    [asking addObject:task];
    dispatch_async(dispatch_get_global_queue(QOS_CLASS_USER_INITIATED, 0), ^{
        NSURL *url = task.request.URL;
        NSString *path = url.path.stringByStandardizingPath;
        if (path.length < 2) path = @"/index.html";
        NSURL *at = [pages() URLByAppendingPathComponent:[path substringFromIndex:1]];
        NSData *d = [path containsString:@".."] ? nil : [NSData dataWithContentsOfURL:at options:NSDataReadingMappedIfSafe error:nil];
        NSMutableDictionary *head = [@{ @"Content-Type" : [S88Shell kind:path.pathExtension.lowercaseString], @"Cache-Control" : @"no-cache",
                                        @"Access-Control-Allow-Origin" : @"stellate://app", @"Accept-Ranges" : @"bytes" } mutableCopy];
        NSInteger status = d ? 200 : 404;
        // (films and sounds are asked for in pieces)
        NSString *range = [task.request valueForHTTPHeaderField:@"Range"];
        unsigned long long from = 0, to = 0;
        if (d.length && range && sscanf(range.UTF8String, "bytes=%llu-%llu", &from, &to) >= 1 && from < d.length) {
            if (to < from || to >= d.length) to = d.length - 1;
            head[@"Content-Range"] = [NSString stringWithFormat:@"bytes %llu-%llu/%lu", from, to, (unsigned long)d.length];
            d = [d subdataWithRange:NSMakeRange(from, to - from + 1)];
            status = 206;
        }
        head[@"Content-Length"] = [NSString stringWithFormat:@"%lu", (unsigned long)d.length];
        dispatch_async(dispatch_get_main_queue(), ^{
            if (![self->asking containsObject:task]) return; // (the page no longer wants it, and it is an error to answer)
            [self->asking removeObject:task];
            [task didReceiveResponse:[[NSHTTPURLResponse alloc] initWithURL:url statusCode:status HTTPVersion:@"HTTP/1.1" headerFields:head]];
            if (d) [task didReceiveData:d];
            [task didFinish];
        });
    });
}
- (void)webView:(WKWebView *)v stopURLSchemeTask:(id<WKURLSchemeTask>)task { [asking removeObject:task]; }

+ (NSString *)kind:(NSString *)ending {
    static NSDictionary *kinds = @{
        @"html" : @"text/html; charset=utf-8", @"js" : @"text/javascript; charset=utf-8", @"mjs" : @"text/javascript; charset=utf-8",
        @"css" : @"text/css; charset=utf-8", @"json" : @"application/json; charset=utf-8", @"webmanifest" : @"application/manifest+json",
        @"wasm" : @"application/wasm", @"spl" : @"text/plain; charset=utf-8", @"txt" : @"text/plain; charset=utf-8", @"ftl" : @"text/plain; charset=utf-8",
        @"glsl" : @"text/plain; charset=utf-8", @"md" : @"text/plain; charset=utf-8",
    };
    return kinds[ending] ?: [UTType typeWithFilenameExtension:ending].preferredMIMEType ?: @"application/octet-stream";
}

// ------------------------------------------------------------------ the web view's own business
- (void)webView:(WKWebView *)v decidePolicyForNavigationAction:(WKNavigationAction *)a decisionHandler:(void (^)(WKNavigationActionPolicy))decide {
    NSURL *url = a.request.URL;
    if (a.shouldPerformDownload) { decide(WKNavigationActionPolicyDownload); return; }
    if ([@[ scheme, @"about", @"blob", @"data" ] containsObject:url.scheme] && a.targetFrame) { decide(WKNavigationActionPolicyAllow); return; }
    decide(WKNavigationActionPolicyCancel);
    if ([@[ @"https", @"http", @"mailto" ] containsObject:url.scheme] && a.navigationType == WKNavigationTypeLinkActivated) [self openOutside:url];
}
// a link on the page that saves a file
- (void)webView:(WKWebView *)v navigationAction:(WKNavigationAction *)a didBecomeDownload:(WKDownload *)d { d.delegate = self; }
- (void)download:(WKDownload *)d decideDestinationUsingResponse:(NSURLResponse *)r suggestedFilename:(NSString *)name
    completionHandler:(void (^)(NSURL *))done {
    saved = waiting(name);
    [NSFileManager.defaultManager removeItemAtURL:saved error:nil];
    done(saved);
}
- (void)downloadDidFinish:(WKDownload *)d {
    if (picking || !face || !s88::exportDirFromEnv().empty()) return;
    picking = YES;
    [face keep:saved done:^(NSString *) { self->picking = NO; }];
}
- (WKWebView *)webView:(WKWebView *)v createWebViewWithConfiguration:(WKWebViewConfiguration *)c
    forNavigationAction:(WKNavigationAction *)a windowFeatures:(WKWindowFeatures *)f {
    if ([@[ @"https", @"http" ] containsObject:a.request.URL.scheme]) [self openOutside:a.request.URL];
    return nil;
}
#if !TARGET_OS_IPHONE
// a file button on the page (a phone's web view has its own)
- (void)webView:(WKWebView *)v runOpenPanelWithParameters:(WKOpenPanelParameters *)o initiatedByFrame:(WKFrameInfo *)f
    completionHandler:(void (^)(NSArray<NSURL *> *))done {
    if (picking || !face) { done(nil); return; }
    picking = YES;
    [face pick:@[] several:o.allowsMultipleSelection done:^(NSArray<NSURL *> *urls) { self->picking = NO; done(urls.count ? urls : nil); }];
}
#endif
- (void)openOutside:(NSURL *)url {
#if TARGET_OS_IPHONE
    [UIApplication.sharedApplication openURL:url options:@{} completionHandler:nil];
#else
    [NSWorkspace.sharedWorkspace openURL:url];
#endif
}
- (void)webView:(WKWebView *)v requestMediaCapturePermissionForOrigin:(WKSecurityOrigin *)o initiatedByFrame:(WKFrameInfo *)f
                                                                 type:(WKMediaCaptureType)t
                                                      decisionHandler:(void (^)(WKPermissionDecision))decide {
    decide([o.protocol isEqual:scheme] ? WKPermissionDecisionGrant : WKPermissionDecisionDeny); // (the system still asks the person)
}
- (void)webView:(WKWebView *)v didFinishNavigation:(WKNavigation *)n {
    if (_loaded) _loaded();
#if S88_APP_TEST
    // (a build for tests, never a release: S88_PROBE names a script, which runs in the page. What it returns is written
    // out, and a picture of the page beside it, and the app closes as it would for a person)
    NSString *at = NSProcessInfo.processInfo.environment[@"S88_PROBE"];
    NSString *script = at ? [NSString stringWithContentsOfFile:at encoding:NSUTF8StringEncoding error:nil] : nil;
    if (!script) return;
    [v callAsyncJavaScript:script arguments:@{} inFrame:nil inContentWorld:WKContentWorld.pageWorld completionHandler:^(id result, NSError *e) {
        NSString *said = e ? [NSString stringWithFormat:@"ERROR %@", e.userInfo] : [NSString stringWithFormat:@"%@", result];
        [said writeToFile:[at stringByAppendingString:@".out"] atomically:YES encoding:NSUTF8StringEncoding error:nil];
#if !TARGET_OS_IPHONE
        [v takeSnapshotWithConfiguration:nil completionHandler:^(NSImage *i, NSError *) {
            NSBitmapImageRep *r = [NSBitmapImageRep imageRepWithData:i.TIFFRepresentation];
            [[r representationUsingType:NSBitmapImageFileTypePNG properties:@{}] writeToFile:[at stringByAppendingString:@".png"] atomically:YES];
            [NSApp terminate:nil];
        }];
#endif
    }];
#endif
}
- (void)webViewWebContentProcessDidTerminate:(WKWebView *)v { // the engine plays on; the page comes back to it
    behind = false;
    [v loadRequest:[NSURLRequest requestWithURL:[NSURL URLWithString:start]]];
}

// ------------------------------------------------------------------ the work
- (void)saveSoon {
    dispatch_async(disk, ^{ [self keep]; });
}
- (void)leave:(void (^)(void))done {
    [self run:@"window.S88?.tellHost?.()"];
    // (the page's answer comes as a call, which is through the studio's queue by then)
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, NSEC_PER_SEC / 2), studio, ^{
        dispatch_async(self->disk, ^{
            [self keep];
            dispatch_async(dispatch_get_main_queue(), done);
        });
    });
}
- (void)keep {
    if (app->changed() && !app->save(work.fileSystemRepresentation)) NSLog(@"Stellate: the work could not be saved in %@", work);
}
@end
