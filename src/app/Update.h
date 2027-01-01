// SPDX-License-Identifier: MIT
// The Mac app brings itself up to date from the tagged releases of its repository on GitHub (docs/TARGETS.md).
#import <Cocoa/Cocoa.h>

typedef NS_ENUM(NSInteger, S88UpdateState) {
    S88UpdateIdle,     // nothing is known of a newer one
    S88UpdateChecking,
    S88UpdateLoading,
    S88UpdateReady,    // the new one is beside this one, checked, and takes its place when the app closes
    S88UpdateByHand,   // there is a newer one, and this one cannot be replaced: `trouble` says why
    S88UpdateFailed,   // `trouble` says why
};

/// Posts S88Changed (Shell.h) whenever what it says is another. Of the main thread.
@interface S88Updater : NSObject
@property(readonly) S88UpdateState state;
/// The version of this app, and of the newer one when there is one
@property(readonly) NSString *version, *newer;
@property(readonly) NSString *trouble;
/// When GitHub last answered, or nil
@property(readonly) NSDate *last;
/// Looks each day, and gets what is new. A person's choice, kept in S88Defaults().
@property BOOL automatic;
- (void)begin;
/// Looks now, and gets a newer one, whatever `automatic` is.
- (void)check;
/// The app is about to close, and its work is kept: puts the new one in its place. Whether it did
- (BOOL)place;
/// Has the app that is in this one's place opened when this one has closed.
- (void)reopen;
- (void)openPage;
@end
