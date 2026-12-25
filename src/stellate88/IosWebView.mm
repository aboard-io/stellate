// STELLATE 88 on iOS: the few things about the plugin's WKWebView that JUCE's WebBrowserComponent does not set.
//  - The page gets the whole height (no automatic safe-area insets on its scroll view) and keeps clear of the notch and
//    the home indicator itself (viewport-fit=cover and env(safe-area-inset-*)). The sides are kept clear by the editor,
//    and a camera in a corner is told to the page, whose top bar makes room (--cam-l, --cam-r).
//  - Nothing scrolls, bounces or zooms: the screen is a canvas the size of the view.
//  - In a Debug build, Safari's Web Inspector can see the page (Develop > the simulator or the phone > STELLATE 88).
#include <TargetConditionals.h>
#if TARGET_OS_IPHONE
#import <UIKit/UIKit.h>
#import <WebKit/WebKit.h>

#include "IosWebView.h"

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

// Where the screen is not ours, in points. left, right: the sides kept clear of the notch. camLeft, camRight: what a
// camera in a top corner takes from a bar along the top, beyond those.
S88IosEdges s88IosEdges(void* view, bool wholeScreen) {
    S88IosEdges e;
    UIView* v = (UIView*) view;
    if (v == nil) return e;
    const UIEdgeInsets safe = v.safeAreaInsets;
    e.left = float(safe.left);
    e.right = float(safe.right);
    if (!wholeScreen) return e;
#if defined(__IPHONE_26_0) && __IPHONE_OS_VERSION_MAX_ALLOWED >= __IPHONE_26_0
    if (@available(iOS 26.0, *)) {
        UIViewLayoutRegion* region =
            [UIViewLayoutRegion safeAreaLayoutRegionWithCornerAdaptation:UIViewLayoutRegionAdaptivityAxisHorizontal];
        const UIEdgeInsets corner = [v edgeInsetsForLayoutRegion:region];
        e.camLeft = float(MAX(0, corner.left - safe.left));
        e.camRight = float(MAX(0, corner.right - safe.right));
    }
#endif
    // A notch makes both sides of a phone on its side unsafe. One unsafe side is a camera in a corner: at the top when
    // the phone is upright, or on its side with the camera on the left. There only the bar steps aside. (With the camera
    // on the right it is at the bottom, by the buttons, so that side stays clear.)
    const bool upright = v.bounds.size.height > v.bounds.size.width;
    const bool phone = UIDevice.currentDevice.userInterfaceIdiom == UIUserInterfaceIdiomPhone;
    if (phone && (upright || (e.left > 0 && e.right == 0))) {
        e.camLeft += e.left;
        e.camRight += e.right;
        e.left = e.right = 0;
    }
    return e;
}
#endif
