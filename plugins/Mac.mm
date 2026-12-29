// SPDX-License-Identifier: MIT
#import <WebKit/WebKit.h>
#include <dlfcn.h>
#include "Mac.h"

extern "C" unsigned s88_asset(const char *, unsigned char *, unsigned);

// Resolve against this binary even when a host has loaded several of our
// formats with the same bundle identifier.
static NSURL *resources() {
    Dl_info info{};
    dladdr((const void *)&resources, &info);
    NSURL *exe = [NSURL fileURLWithPath:@(info.dli_fname)];
    return [[exe.URLByDeletingLastPathComponent URLByDeletingLastPathComponent]
        URLByAppendingPathComponent:@"Resources"];
}
@interface S88WebView : WKWebView
@property BOOL editing;
@property(copy) NSString *notes;
@end
@implementation S88WebView
- (BOOL)owns:(NSEvent *)event {
    if (self.editing) return YES;
    if (event.modifierFlags & (NSEventModifierFlagCommand | NSEventModifierFlagControl |
                               NSEventModifierFlagOption)) return NO;
    NSString *key = event.charactersIgnoringModifiers.lowercaseString;
    return (key.length == 1 && [self.notes containsString:key]) ||
           [@[@36, @48, @53, @115, @116, @119, @121, @123, @124, @125, @126] containsObject:@(event.keyCode)];
}
- (void)keyDown:(NSEvent *)event {
    if ([self owns:event]) [super keyDown:event];
    else [self.nextResponder keyDown:event];
}
- (void)keyUp:(NSEvent *)event {
    if ([self owns:event]) [super keyUp:event];
    else [self.nextResponder keyUp:event];
}
- (BOOL)performKeyEquivalent:(NSEvent *)event {
    if (!self.editing) return NO; // let the host search its remaining shortcuts
    if (event.modifierFlags & NSEventModifierFlagCommand) {
        NSString *key = event.charactersIgnoringModifiers.lowercaseString;
        NSString *action = @{@"a":@"selectAll:", @"c":@"copy:", @"x":@"cut:", @"v":@"paste:"}[key];
        if (action && [self tryToPerform:NSSelectorFromString(action) with:self]) return YES;
        if ([key isEqual:@"z"]) {
            if (event.modifierFlags & NSEventModifierFlagShift) [self.undoManager redo];
            else [self.undoManager undo];
            return YES;
        }
    }
    return [super performKeyEquivalent:event];
}
@end
@interface S88EmbeddedPage
    : NSObject <WKScriptMessageHandlerWithReply, WKURLSchemeHandler, WKNavigationDelegate, WKUIDelegate> {
  @public
    NSOpenPanel *sheet;
    void *instance;
    std::string (*reply)(void *, const std::string &);
}
@end
@implementation S88EmbeddedPage
- (void)userContentController:(WKUserContentController *)controller
      didReceiveScriptMessage:(WKScriptMessage *)message
                 replyHandler:(void (^)(id, NSString *))done {
    if (!instance || !message.frameInfo.mainFrame || ![message.frameInfo.request.URL.scheme isEqual:@"s88"] ||
        ![message.body isKindOfClass:NSArray.class]) {
        done(nil, @"Page closed");
        return;
    }
    NSArray *args = message.body;
    if (![NSJSONSerialization isValidJSONObject:args] || ![args.firstObject isKindOfClass:NSString.class]) {
        done(nil, @"Invalid request");
        return;
    }
    if ([args.firstObject isEqual:@"focus"] && args.count == 3 &&
        [args[1] isKindOfClass:NSNumber.class] && [args[2] isKindOfClass:NSString.class]) {
        S88WebView *v = (S88WebView *)message.webView;
        v.editing = [args[1] boolValue];
        v.notes = args[2];
        done(@YES, nil);
        return;
    }
    NSData *bytes = [NSJSONSerialization dataWithJSONObject:message.body options:0 error:nil];
    if (!bytes) { done(nil, @"Invalid request"); return; }
    auto result = reply(instance, std::string((const char *)bytes.bytes, bytes.length));
    if (!instance) { done(nil, @"Page closed"); return; }
    NSData *data = [NSData dataWithBytes:result.data() length:result.size()];
    done([NSJSONSerialization JSONObjectWithData:data options:NSJSONReadingFragmentsAllowed error:nil], nil);
}
- (void)webView:(WKWebView *)v
    decidePolicyForNavigationAction:(WKNavigationAction *)action
                    decisionHandler:(void (^)(WKNavigationActionPolicy))decide {
    decide([action.request.URL.scheme isEqual:@"s88"] ? WKNavigationActionPolicyAllow
                                                      : WKNavigationActionPolicyCancel);
}
- (void)webView:(WKWebView *)v startURLSchemeTask:(id<WKURLSchemeTask>)task {
    NSURL *url = task.request.URL;
    NSString *path = url.path;
    if (path.length < 2 || [path containsString:@".."]) {
        [task didFailWithError:[NSError errorWithDomain:NSURLErrorDomain code:NSURLErrorBadURL userInfo:nil]];
        return;
    }
    NSString *name = [[path substringFromIndex:1] stringByReplacingOccurrencesOfString:@"/" withString:@"__"];
    const unsigned size = s88_asset(name.UTF8String, nullptr, 0);
    NSData *data = nil;
    if (size) {
        NSMutableData *asset = [NSMutableData dataWithLength:size];
        if (s88_asset(name.UTF8String, (unsigned char *)asset.mutableBytes, size) == size) data = asset;
    } else data = [NSData dataWithContentsOfURL:[resources() URLByAppendingPathComponent:name]];
    if (!data) {
        [task didFailWithError:[NSError errorWithDomain:NSURLErrorDomain
                                                   code:NSURLErrorFileDoesNotExist
                                               userInfo:nil]];
        return;
    }
    NSString *mime = @{
        @"html" : @"text/html",
        @"js" : @"text/javascript",
        @"css" : @"text/css",
        @"json" : @"application/json",
        @"png" : @"image/png",
        @"svg" : @"image/svg+xml",
        @"webp" : @"image/webp",
        @"woff2" : @"font/woff2"
    }[name.pathExtension];
    if (!mime) mime = @"application/octet-stream";
    [task didReceiveResponse:[[NSURLResponse alloc] initWithURL:url
                                                       MIMEType:mime
                                          expectedContentLength:data.length
                                               textEncodingName:@"utf-8"]];
    [task didReceiveData:data];
    [task didFinish];
}
- (void)webView:(WKWebView *)v stopURLSchemeTask:(id<WKURLSchemeTask>)task {
}
- (void)webView:(WKWebView *)v
    runOpenPanelWithParameters:(WKOpenPanelParameters *)p
              initiatedByFrame:(WKFrameInfo *)frame
             completionHandler:(void (^)(NSArray<NSURL *> *))done {
    if (!instance || !v.window || sheet || !frame.mainFrame) { done(nil); return; }
    NSOpenPanel *panel = sheet = [NSOpenPanel openPanel];
    panel.canChooseDirectories = p.allowsDirectories;
    panel.canChooseFiles = !p.allowsDirectories;
    panel.allowsMultipleSelection = p.allowsMultipleSelection;
    [panel beginSheetModalForWindow:v.window
                  completionHandler:^(NSModalResponse r) {
                    self->sheet = nil;
                    done(self->instance && r == NSModalResponseOK ? panel.URLs : nil);
                  }];
}
- (void)webViewWebContentProcessDidTerminate:(WKWebView *)view {
    if (instance) [view reload];
}
@end
namespace native {
std::string file(const char *name) {
    NSData *d = [NSData dataWithContentsOfURL:[resources() URLByAppendingPathComponent:@(name)]];
    return d ? std::string((const char *)d.bytes, d.length) : "";
}
std::string encode(const void *b, size_t n) {
    return [[NSData dataWithBytes:b length:n] base64EncodedStringWithOptions:0].UTF8String;
}
void onMain(void *p, void (*f)(void *)) {
    if (NSThread.isMainThread) f(p);
    else dispatch_sync(dispatch_get_main_queue(), ^{ f(p); });
}
void *timer(void *p, bool (*f)(void *)) {
    NSTimer *t = [NSTimer timerWithTimeInterval:1. / 60 repeats:YES block:^(NSTimer *timer) {
        if (timer.valid && !f(p) && timer.valid)
            timer.fireDate = [NSDate dateWithTimeIntervalSinceNow:0.25];
    }];
    CFRunLoopAddTimer(CFRunLoopGetMain(), (__bridge CFRunLoopTimerRef)t, kCFRunLoopCommonModes);
    return (__bridge_retained void *)t;
}
void stop(void *t) {
    [(__bridge_transfer NSTimer *)t invalidate];
}
void *page(void *p, std::string (*f)(void *, const std::string &)) {
    auto *h = [S88EmbeddedPage new];
    h->instance = p;
    h->reply = f;
    auto *config = [WKWebViewConfiguration new];
    config.websiteDataStore = WKWebsiteDataStore.nonPersistentDataStore;
    [config setURLSchemeHandler:h forURLScheme:@"s88"];
    [config.userContentController addScriptMessageHandlerWithReply:h
                                                      contentWorld:WKContentWorld.pageWorld
                                                              name:@"s88"];
    S88WebView *view = [[S88WebView alloc] initWithFrame:NSZeroRect configuration:config];
    if (@available(macOS 12, *))
        view.underPageBackgroundColor = [NSColor colorWithSRGBRed:220./255 green:223./255 blue:223./255 alpha:1];
    view.autoresizingMask = NSViewWidthSizable | NSViewHeightSizable;
    view.navigationDelegate = h;
    view.UIDelegate = h;
    [view loadRequest:[NSURLRequest requestWithURL:[NSURL URLWithString:@"s88://local/plugin.html"]]];
    return (__bridge_retained void *)view;
}
void close(void *p) {
    WKWebView *v = (__bridge_transfer WKWebView *)p;
    auto *h = (S88EmbeddedPage *)v.navigationDelegate;
    if (h) {
        h->instance = nullptr;
        [h->sheet cancel:nil];
    }
    v.navigationDelegate = nil;
    v.UIDelegate = nil;
    [v stopLoading];
    [v removeFromSuperview];
    [v.configuration.userContentController removeScriptMessageHandlerForName:@"s88"
                                                                contentWorld:WKContentWorld.pageWorld];
}
void resize(void *p, int w, int h) {
    [(__bridge NSView *)p setFrameSize:NSMakeSize(w, h)];
}
void show(void *p, bool on) {
    [(__bridge NSView *)p setHidden:!on];
}
void attach(void *p, void *parent) {
    NSView *host = (__bridge NSView *)parent, *view = (__bridge NSView *)p;
    view.frame = host.bounds;
    [host addSubview:view];
}
} // namespace native
