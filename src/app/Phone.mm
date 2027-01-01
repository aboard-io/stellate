// SPDX-License-Identifier: MIT
// Stellate on an iPhone or an iPad: the page on the whole screen, and the system's file browser.
#import "Shell.h"
#import <UIKit/UIKit.h>
#import <UniformTypeIdentifiers/UniformTypeIdentifiers.h>

WKWebView *S88MakeView(CGRect frame, WKWebViewConfiguration *c) {
    WKWebView *v = [[WKWebView alloc] initWithFrame:frame configuration:c];
    // The page keeps clear of the notch itself (viewport-fit=cover), and it is the page that scrolls, not the view.
    v.scrollView.contentInsetAdjustmentBehavior = UIScrollViewContentInsetAdjustmentNever;
    v.scrollView.scrollEnabled = NO;
    v.scrollView.bounces = NO;
    v.allowsLinkPreview = NO;
    return v;
}

NSString *S88Home(void) { // (what the Files app shows as On My iPhone > Stellate)
    return NSSearchPathForDirectoriesInDomains(NSDocumentDirectory, NSUserDomainMask, YES).firstObject;
}

@interface S88Stage : UIViewController <S88Face, UIDocumentPickerDelegate>
@property(readonly) S88Shell *shell;
@end
@implementation S88Stage {
    S88Picked picked;
    NSLayoutConstraint *left, *right;
}
- (void)loadView {
    _shell = [[S88Shell alloc] initWithFace:self];
    __weak S88Stage *me = self;
    _shell.loaded = ^{ [me sides]; };
    self.view = [UIView new];
    self.view.backgroundColor = [UIColor colorWithRed:0xf4 / 255. green:0xf3 / 255. blue:0xee / 255. alpha:1]; // (the page's)
    WKWebView *v = _shell.view;
    v.opaque = NO;
    v.backgroundColor = UIColor.clearColor;
    v.translatesAutoresizingMaskIntoConstraints = NO;
    [self.view addSubview:v];
    [NSLayoutConstraint activateConstraints:@[
        [v.topAnchor constraintEqualToAnchor:self.view.topAnchor], [v.bottomAnchor constraintEqualToAnchor:self.view.bottomAnchor],
        left = [v.leftAnchor constraintEqualToAnchor:self.view.leftAnchor], right = [self.view.rightAnchor constraintEqualToAnchor:v.rightAnchor],
    ]];
}
- (UIRectEdge)preferredScreenEdgesDeferringSystemGestures { return UIRectEdgeBottom; } // (a drag at the foot of the page is the page's first)

// A camera in the middle of a side takes that side, and the page keeps clear of it. One in a corner takes only the end of
// the bar along the top, which makes room (--cam-l, --cam-r: ui/daw-tracks.css).
- (void)sides {
    const UIEdgeInsets e = self.view.safeAreaInsets;
    const BOOL phone = UIDevice.currentDevice.userInterfaceIdiom == UIUserInterfaceIdiomPhone, corner = phone && e.left > 0 && e.right == 0;
    left.constant = corner ? 0 : e.left;
    right.constant = corner ? 0 : e.right;
    [_shell run:[NSString stringWithFormat:@"document.documentElement.style.setProperty('--cam-l','%.1fpx')", corner ? e.left : 0]];
}
- (void)viewSafeAreaInsetsDidChange { [super viewSafeAreaInsetsDidChange]; [self sides]; }

// ------------------------------------------------------------------ S88Face
- (void)show:(UIDocumentPickerViewController *)p done:(S88Picked)done {
    picked = done;
    p.delegate = self;
    [self presentViewController:p animated:YES completion:nil];
}
- (void)finish:(NSArray<NSURL *> *)urls {
    S88Picked done = picked;
    picked = nil;
    if (done) done(urls);
}
- (void)documentPicker:(UIDocumentPickerViewController *)p didPickDocumentsAtURLs:(NSArray<NSURL *> *)urls { [self finish:urls]; }
- (void)documentPickerWasCancelled:(UIDocumentPickerViewController *)p { [self finish:@[]]; }

- (void)pick:(NSArray<NSString *> *)endings several:(BOOL)several done:(S88Picked)done {
    NSMutableArray *kinds = [NSMutableArray array];
    for (NSString *e in endings) if (UTType *t = [UTType typeWithFilenameExtension:e]) [kinds addObject:t];
    UIDocumentPickerViewController *p = [[UIDocumentPickerViewController alloc] initForOpeningContentTypes:kinds.count ? kinds : @[ UTTypeItem ]];
    p.allowsMultipleSelection = several;
    [self show:p done:done];
}
- (void)keep:(NSURL *)file done:(void (^)(NSString *))done {
    UIDocumentPickerViewController *p = [[UIDocumentPickerViewController alloc] initForExportingURLs:@[ file ] asCopy:YES];
    [self show:p done:^(NSArray<NSURL *> *urls) {
        [NSFileManager.defaultManager removeItemAtURL:file.URLByDeletingLastPathComponent error:nil];
        done(urls.firstObject.lastPathComponent ?: @"");
    }];
}
@end

@interface S88Scene : UIResponder <UIWindowSceneDelegate>
@property(nonatomic, strong) UIWindow *window;
@end
@implementation S88Scene {
    S88Stage *stage;
}
- (void)scene:(UIScene *)scene willConnectToSession:(UISceneSession *)s options:(UISceneConnectionOptions *)o {
    stage = [S88Stage new];
    _window = [[UIWindow alloc] initWithWindowScene:(UIWindowScene *)scene];
    _window.rootViewController = stage;
    [_window makeKeyAndVisible];
}
- (void)sceneDidBecomeActive:(UIScene *)scene {
    stage.shell.hidden = NO;
    if (stage.shell.sound.running) return;
    if (NSError *e = [stage.shell.sound start]) NSLog(@"Stellate: %@ (%ld)", e.localizedDescription, (long)e.code);
}
- (void)sceneDidEnterBackground:(UIScene *)scene {
    stage.shell.hidden = YES; // (it plays on with the screen off, until there is nothing to hear)
    UIApplication *app = UIApplication.sharedApplication;
    __block UIBackgroundTaskIdentifier t = [app beginBackgroundTaskWithExpirationHandler:^{ [app endBackgroundTask:t]; t = UIBackgroundTaskInvalid; }];
    [stage.shell leave:^{ if (t != UIBackgroundTaskInvalid) [app endBackgroundTask:t]; }];
}
@end

@interface S88Phone : UIResponder <UIApplicationDelegate>
@end
@implementation S88Phone
@end

int main(int argc, char **argv) {
    @autoreleasepool { return UIApplicationMain(argc, argv, nil, NSStringFromClass(S88Phone.class)); }
}
