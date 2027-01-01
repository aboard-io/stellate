// SPDX-License-Identifier: MIT
// What the Mac and the phone have alike: the page in a web view, its calls, the sound and the MIDI. Mac.mm and Phone.mm
// have the window, the menus and the dialogs.
#import <TargetConditionals.h>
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
#if !TARGET_OS_IPHONE
// What a person chooses on a Mac (Settings.mm, and the page's In and out). Kept in S88Defaults(); S88Changed is posted after.
/// {id, name} of each device. The one with the id "" is the system's own choice, and its name says which that is now.
- (NSArray<NSDictionary<NSString *, NSString *> *> *)devices:(BOOL)input;
/// The id that was chosen, "" for the system's. It stays chosen while it is unplugged; the system's is used until it is back.
- (NSString *)device:(BOOL)input;
/// nil, or why it cannot be used. The one before it is used then.
- (NSError *)setDevice:(NSString *)uid input:(BOOL)input;
/// Frames in a block, and frames a second: what the output can have, and has.
@property(readonly) NSArray<NSNumber *> *buffers, *rates;
@property int buffer;
@property double rate;
/// Seconds from a key to the ear, as the output tells it
@property(readonly) double delay;
/// {id, name, on} of each MIDI device that is connected
- (NSArray<NSDictionary *> *)ports:(BOOL)input;
- (void)setPort:(NSNumber *)port input:(BOOL)input on:(BOOL)on;
#endif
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
#if !TARGET_OS_IPHONE
/// What a person has chosen for the app itself
NSUserDefaults *S88Defaults(void);
/// Something that Settings shows is another
extern NSNotificationName const S88Changed;
#endif
