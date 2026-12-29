#import <WebKit/WebKit.h>
#include <dlfcn.h>
#include "Mac.h"

// Resolve against this binary even when a host has loaded several of our
// formats with the same bundle identifier.
static NSURL *resources() {
    Dl_info info{};
    dladdr((const void *)&resources, &info);
    NSURL *exe = [NSURL fileURLWithPath:@(info.dli_fname)];
    return [[exe.URLByDeletingLastPathComponent URLByDeletingLastPathComponent]
        URLByAppendingPathComponent:@"Resources"];
}
@interface S88EmbeddedPage
    : NSObject <WKScriptMessageHandlerWithReply, WKURLSchemeHandler, WKNavigationDelegate, WKUIDelegate> {
  @public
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
    NSData *bytes = [NSJSONSerialization dataWithJSONObject:message.body options:0 error:nil];
    auto result = reply(instance, std::string((const char *)bytes.bytes, bytes.length));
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
    NSData *data = [NSData dataWithContentsOfURL:[resources() URLByAppendingPathComponent:name]];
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
    NSOpenPanel *panel = [NSOpenPanel openPanel];
    panel.allowsMultipleSelection = p.allowsMultipleSelection;
    [panel beginSheetModalForWindow:v.window
                  completionHandler:^(NSModalResponse r) {
                    done(r == NSModalResponseOK ? panel.URLs : nil);
                  }];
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
void *timer(void *p, void (*f)(void *)) {
    NSTimer *t = [NSTimer timerWithTimeInterval:1. / 60
                                        repeats:YES
                                          block:^(NSTimer *) {
                                            f(p);
                                          }];
    [NSRunLoop.mainRunLoop addTimer:t forMode:NSRunLoopCommonModes];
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
    WKWebView *view = [[WKWebView alloc] initWithFrame:NSZeroRect configuration:config];
    view.navigationDelegate = h;
    view.UIDelegate = h;
    [view loadRequest:[NSURLRequest requestWithURL:[NSURL URLWithString:@"s88://local/plugin.html"]]];
    return (__bridge_retained void *)view;
}
void close(void *p) {
    WKWebView *v = (__bridge_transfer WKWebView *)p;
    auto *h = (S88EmbeddedPage *)v.navigationDelegate;
    if (h)
        h->instance = nullptr;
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
    [(__bridge NSView *)parent addSubview:(__bridge NSView *)p];
}
} // namespace native
