// STELLATE 88 on iOS: the few things about the plugin's WKWebView that JUCE's WebBrowserComponent does not set.
//  - The page gets the whole screen (no automatic safe-area insets on its scroll view): ui/index.html keeps the screen
//    clear of the notch and the home indicator itself (viewport-fit=cover and env(safe-area-inset-*)), so it is
//    centred in what is left instead of pushed to one side.
//  - Nothing scrolls, bounces or zooms: the screen is a canvas the size of the view.
//  - In a Debug build, Safari's Web Inspector can see the page (Develop > the simulator or the phone > STELLATE 88).
#include <TargetConditionals.h>
#if TARGET_OS_IPHONE
#import <UIKit/UIKit.h>
#import <WebKit/WebKit.h>

static WKWebView* s88FindWebView(UIView* v) {
    if ([v isKindOfClass:[WKWebView class]]) return (WKWebView*) v;
    for (UIView* s in v.subviews)
        if (WKWebView* w = s88FindWebView(s)) return w;
    return nil;
}

// view: the UIView of the editor's window (ComponentPeer::getNativeHandle). True once the web view was found and set.
bool s88TuneIosWebView(void* view) {
    WKWebView* w = view != nullptr ? s88FindWebView((UIView*) view) : nil;
    if (w == nil) return false;
    w.scrollView.contentInsetAdjustmentBehavior = UIScrollViewContentInsetAdjustmentNever;
    w.scrollView.scrollEnabled = NO;
    w.scrollView.bounces = NO;
    w.scrollView.bouncesZoom = NO;
    w.scrollView.minimumZoomScale = 1;
    w.scrollView.maximumZoomScale = 1;
    w.opaque = NO;
    UIColor* face = [UIColor colorWithRed:0.894 green:0.906 blue:0.906 alpha:1]; // (the page's #e4e7e7)
    w.backgroundColor = face;
    w.scrollView.backgroundColor = face;
#if DEBUG || JUCE_DEBUG
    if (@available(iOS 16.4, *)) w.inspectable = YES;
#endif
    [w setNeedsLayout];
    return true;
}
#endif
