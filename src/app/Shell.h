// SPDX-License-Identifier: MIT
// What the Mac and the phone have alike: the page in a web view, its calls, the sound and the MIDI. Mac.mm and Phone.mm
// have the window, the menus and the dialogs.
#import <WebKit/WebKit.h>
#include "App.h"

/// The sound device and the MIDI (Sound.mm)
@interface S88Sound : NSObject
- (instancetype)initWithApp:(s88::app::App *)app;
/// Starts, or starts again on what the device is now. nil, or why it cannot.
- (NSError *)start;
- (void)stop;
/// The microphone, when the page wants it. The system asks the person the first time.
- (void)listen:(BOOL)on done:(void (^)(BOOL is))done;
/// Nothing sounds: a time to stop what would be heard to stop.
- (void)rest;
@property(readonly) BOOL running;
@end

/// What a dialog gives back: the files' addresses, or none
typedef void (^S88Picked)(NSArray<NSURL *> *urls);
@protocol S88Face
/// Lets the person choose files with these endings (none: any).
- (void)pick:(NSArray<NSString *> *)endings several:(BOOL)several done:(S88Picked)done;
/// Lets the person say where FILE goes. Its path or name there, or "" if they did not.
- (void)keep:(NSURL *)file done:(void (^)(NSString *where))done;
@end

@interface S88Shell : NSObject
- (instancetype)initWithFace:(id<S88Face>)face;
@property(readonly) WKWebView *view;
@property(readonly) S88Sound *sound;
/// Called each time the page has loaded.
@property(copy) void (^loaded)(void);
/// Keeps the work: what the page has not told yet, then all of it. The app may close after.
- (void)leave:(void (^)(void))done;
/// The app is out of sight (a phone): it plays on, and lets the sound go when there is none.
@property BOOL hidden;
- (void)run:(NSString *)script;
@end

/// The web view, which the two make differently (Mac.mm: keys)
WKWebView *S88MakeView(CGRect frame, WKWebViewConfiguration *configuration);
/// Where songs, presets and exports are
NSString *S88Home(void);
