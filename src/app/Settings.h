// SPDX-License-Identifier: MIT
// The Mac app's Settings window: General, Sound and MIDI. It shows and sets what S88Sound and S88Updater keep.
#import "Shell.h"
#import "Update.h"

@interface S88Settings : NSWindowController
- (instancetype)initWithSound:(S88Sound *)sound updater:(S88Updater *)updater restart:(void (^)(void))restart;
/// "General", "Sound" or "MIDI"; nil: the one that was open last
- (void)show:(NSString *)tab;
@end
