// SPDX-License-Identifier: MIT
// Stellate on a Mac: one window, the menus every app has, the two file dialogs, and its settings (Settings.mm).
#import "Settings.h"
#import "Shell.h"
#import "Update.h"
#import <Cocoa/Cocoa.h>
#import <UniformTypeIdentifiers/UniformTypeIdentifiers.h>

@interface S88View : WKWebView
@end
@implementation S88View
- (BOOL)acceptsFirstMouse:(NSEvent *)e { return YES; } // (a click that brings the window forward is a click on what it hits too)
@end
WKWebView *S88MakeView(CGRect frame, WKWebViewConfiguration *c) { return [[S88View alloc] initWithFrame:frame configuration:c]; }

NSString *S88Home(void) {
    NSString *own = NSProcessInfo.processInfo.environment[@"S88_HOME"];
    return own ?: [NSSearchPathForDirectoriesInDomains(NSMusicDirectory, NSUserDomainMask, YES).firstObject stringByAppendingPathComponent:@"Stellate"];
}

NSNotificationName const S88Changed = @"S88Changed";
NSUserDefaults *S88Defaults(void) {
#if S88_APP_TEST
    static NSUserDefaults *own = [] { NSString *name = NSProcessInfo.processInfo.environment[@"S88_DEFAULTS"]; return name ? [[NSUserDefaults alloc] initWithSuiteName:name] : nil; }();
    if (own) return own; // (a test's: the person's choices are left alone)
#endif
    return NSUserDefaults.standardUserDefaults;
}

@interface S88Window : NSWindow
@end
@implementation S88Window
- (void)noResponderFor:(SEL)what { if (what != @selector(keyDown:)) [super noResponderFor:what]; } // (the keys are notes: no beep)
@end

@interface S88Delegate : NSObject <NSApplicationDelegate, NSWindowDelegate, S88Face>
@end
@implementation S88Delegate {
    S88Window *window;
    S88Shell *shell;
    S88Updater *updater;
    S88Settings *settings;
    NSMenuItem *update;
    BOOL left, again;
}

- (void)applicationWillFinishLaunching:(NSNotification *)n {
    NSMenu *bar = [NSMenu new];
    NSMenu * (^menu)(NSString *) = ^(NSString *title) {
        NSMenuItem *i = [bar addItemWithTitle:title action:nil keyEquivalent:@""];
        return i.submenu = [[NSMenu alloc] initWithTitle:title];
    };
    NSMenu *app = menu(@"Stellate");
    [app addItemWithTitle:@"About Stellate" action:@selector(orderFrontStandardAboutPanel:) keyEquivalent:@""];
    update = [app addItemWithTitle:@"Check for Updates…" action:@selector(update:) keyEquivalent:@""];
    [app addItem:NSMenuItem.separatorItem];
    [app addItemWithTitle:@"Settings…" action:@selector(showSettings:) keyEquivalent:@","];
    [app addItemWithTitle:@"Show Songs in Finder" action:@selector(showSongs:) keyEquivalent:@""];
    [app addItem:NSMenuItem.separatorItem];
    [app addItemWithTitle:@"Hide Stellate" action:@selector(hide:) keyEquivalent:@"h"];
    [app addItemWithTitle:@"Hide Others" action:@selector(hideOtherApplications:) keyEquivalent:@"h"].keyEquivalentModifierMask = NSEventModifierFlagCommand | NSEventModifierFlagOption;
    [app addItemWithTitle:@"Show All" action:@selector(unhideAllApplications:) keyEquivalent:@""];
    [app addItem:NSMenuItem.separatorItem];
    [app addItemWithTitle:@"Quit Stellate" action:@selector(terminate:) keyEquivalent:@"q"];
    // (the page hears a key before the menu does, so these are its own undo and copy wherever it has one)
    NSMenu *edit = menu(@"Edit");
    [edit addItemWithTitle:@"Undo" action:@selector(undo:) keyEquivalent:@"z"];
    [edit addItemWithTitle:@"Redo" action:@selector(redo:) keyEquivalent:@"Z"];
    [edit addItem:NSMenuItem.separatorItem];
    [edit addItemWithTitle:@"Cut" action:@selector(cut:) keyEquivalent:@"x"];
    [edit addItemWithTitle:@"Copy" action:@selector(copy:) keyEquivalent:@"c"];
    [edit addItemWithTitle:@"Paste" action:@selector(paste:) keyEquivalent:@"v"];
    [edit addItemWithTitle:@"Select All" action:@selector(selectAll:) keyEquivalent:@"a"];
    NSMenu *view = menu(@"View");
    [view addItemWithTitle:@"Enter Full Screen" action:@selector(toggleFullScreen:) keyEquivalent:@"f"].keyEquivalentModifierMask = NSEventModifierFlagCommand | NSEventModifierFlagControl;
    NSMenu *win = menu(@"Window");
    [win addItemWithTitle:@"Minimize" action:@selector(performMiniaturize:) keyEquivalent:@"m"];
    [win addItemWithTitle:@"Zoom" action:@selector(performZoom:) keyEquivalent:@""];
    [win addItemWithTitle:@"Close" action:@selector(performClose:) keyEquivalent:@"w"];
    NSApp.mainMenu = bar;
    NSApp.windowsMenu = win;
}

- (void)applicationDidFinishLaunching:(NSNotification *)n {
    shell = [[S88Shell alloc] initWithFace:self];
    window = [[S88Window alloc] initWithContentRect:NSMakeRect(0, 0, 1440, 900)
                                          styleMask:NSWindowStyleMaskTitled | NSWindowStyleMaskClosable | NSWindowStyleMaskMiniaturizable | NSWindowStyleMaskResizable
                                            backing:NSBackingStoreBuffered defer:NO];
    window.title = @"Stellate";
    window.releasedWhenClosed = NO;
    window.contentMinSize = NSMakeSize(375, 480);
    window.collectionBehavior = NSWindowCollectionBehaviorFullScreenPrimary;
    window.delegate = self;
    window.contentView = shell.view;
    [window center];
    window.frameAutosaveName = @"Stellate";
    [window makeKeyAndOrderFront:nil];
    [window makeFirstResponder:shell.view];
    [NSApp activate];
    updater = [S88Updater new];
    [NSNotificationCenter.defaultCenter addObserver:self selector:@selector(changed) name:S88Changed object:updater];
    [updater begin];
#if S88_APP_TEST
    [self probe];
#endif
    if (NSError *e = [shell.sound start]) {
        NSAlert *a = [NSAlert new];
        a.messageText = e.localizedDescription;
        a.informativeText = @"Choose another sound output in Settings.";
        [a addButtonWithTitle:@"Open Settings"];
        [a addButtonWithTitle:@"Not Now"];
        [a beginSheetModalForWindow:window completionHandler:^(NSModalResponse r) { if (r == NSAlertFirstButtonReturn) [self openSettings:@"Sound"]; }];
    }
}

- (void)windowWillClose:(NSNotification *)n { [NSApp terminate:nil]; } // (the studio's window, with Settings open or not)

- (void)openSettings:(NSString *)tab {
    __weak S88Delegate *me = self;
    if (!settings) settings = [[S88Settings alloc] initWithSound:shell.sound updater:updater restart:^{ [me restart]; }];
    [settings show:tab];
}
- (void)showSettings:(id)sender { [self openSettings:nil]; }
- (void)update:(id)sender {
    if (updater.state == S88UpdateReady) { [self restart]; return; }
    [self openSettings:@"General"];
    [updater check];
}
- (void)changed {
    update.title = updater.state == S88UpdateReady ? [NSString stringWithFormat:@"Restart to Update to %@", updater.newer] : @"Check for Updates…";
#if S88_APP_TEST
    NSData *d = [NSJSONSerialization dataWithJSONObject:@{ @"state" : @(updater.state), @"newer" : updater.newer ?: @"", @"trouble" : updater.trouble ?: @"", @"version" : updater.version } options:0 error:nil];
    [shell run:[@"window.S88Update = " stringByAppendingString:[[NSString alloc] initWithData:d encoding:NSUTF8StringEncoding]]];
    if (updater.state == S88UpdateReady && NSProcessInfo.processInfo.environment[@"S88_RESTART"]) [self restart];
#endif
}
#if S88_APP_TEST
// A test's page reads the updater's state in S88Update. S88_SETTINGS=Sound opens that tab, and S88_SETTINGS_PNG has its picture.
- (void)probe {
    __weak S88Delegate *me = self;
    shell.loaded = ^{ [me changed]; };
    NSDictionary *env = NSProcessInfo.processInfo.environment;
    if (!env[@"S88_SETTINGS"]) return;
    [self openSettings:env[@"S88_SETTINGS"]];
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, NSEC_PER_SEC), dispatch_get_main_queue(), ^{
        NSView *all = self->settings.window.contentView.superview;
        NSBitmapImageRep *b = [all bitmapImageRepForCachingDisplayInRect:all.bounds];
        [all cacheDisplayInRect:all.bounds toBitmapImageRep:b];
        [[b representationUsingType:NSBitmapImageFileTypePNG properties:@{}] writeToFile:env[@"S88_SETTINGS_PNG"] atomically:YES];
    });
}
#endif
- (void)restart {
    again = YES;
    [NSApp performSelector:@selector(terminate:) withObject:nil afterDelay:0]; // (never from a block on the main queue, which closing waits for)
}
- (BOOL)applicationSupportsSecureRestorableState:(NSApplication *)a { return YES; }
- (NSApplicationTerminateReply)applicationShouldTerminate:(NSApplication *)a {
    if (left || !shell) return NSTerminateNow;
    left = YES;
    [shell.sound stop];
    [shell leave:^{
        [self->updater place];
        if (self->again) [self->updater reopen];
        [NSApp replyToApplicationShouldTerminate:YES];
    }];
    return NSTerminateLater;
}
- (void)showSongs:(id)sender {
    NSURL *songs = [NSURL fileURLWithPath:[S88Home() stringByAppendingPathComponent:@"Songs"] isDirectory:YES];
    [NSFileManager.defaultManager createDirectoryAtURL:songs withIntermediateDirectories:YES attributes:nil error:nil];
    [NSWorkspace.sharedWorkspace openURL:songs];
}

// ------------------------------------------------------------------ S88Face
- (void)pick:(NSArray<NSString *> *)endings several:(BOOL)several done:(S88Picked)done {
    NSOpenPanel *p = [NSOpenPanel openPanel];
    p.allowsMultipleSelection = several;
    NSMutableArray *kinds = [NSMutableArray array];
    for (NSString *e in endings) if (UTType *t = [UTType typeWithFilenameExtension:e]) [kinds addObject:t];
    if (kinds.count) p.allowedContentTypes = kinds;
    [p beginSheetModalForWindow:window completionHandler:^(NSModalResponse r) { done(r == NSModalResponseOK ? p.URLs : @[]); }];
}
- (void)keep:(NSURL *)file done:(void (^)(NSString *))done {
    NSSavePanel *p = [NSSavePanel savePanel];
    NSURL *exports = [NSURL fileURLWithPath:[S88Home() stringByAppendingPathComponent:@"Exports"] isDirectory:YES];
    NSFileManager *disk = NSFileManager.defaultManager;
    [disk createDirectoryAtURL:exports withIntermediateDirectories:YES attributes:nil error:nil];
    p.directoryURL = exports;
    p.nameFieldStringValue = file.lastPathComponent;
    if (UTType *t = [UTType typeWithFilenameExtension:file.pathExtension]) p.allowedContentTypes = @[ t ];
    [p beginSheetModalForWindow:window completionHandler:^(NSModalResponse r) {
        NSData *bytes = [NSData dataWithContentsOfURL:file options:NSDataReadingMappedIfSafe error:nil];
        const BOOL ok = r == NSModalResponseOK && [bytes writeToURL:p.URL options:NSDataWritingAtomic error:nil]; // (the panel has asked about a file there)
        [disk removeItemAtURL:file.URLByDeletingLastPathComponent error:nil];
        done(ok ? p.URL.path : @"");
    }];
}
@end

int main() {
    @autoreleasepool {
        static S88Delegate *d = [S88Delegate new];
        NSApplication.sharedApplication.delegate = d;
        [NSApp setActivationPolicy:NSApplicationActivationPolicyRegular];
        [NSApp run];
    }
    return 0;
}
