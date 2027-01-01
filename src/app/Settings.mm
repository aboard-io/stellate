// SPDX-License-Identifier: MIT
#import "Settings.h"

static const CGFloat Wide = 540, Edge = 24, Field = 300;

@interface S88Tab : NSViewController
@property(copy) void (^fill)(void);
@property(weak) NSGridView *grid;
@end
@implementation S88Tab
- (void)fit { self.preferredContentSize = NSMakeSize(Wide, ceil(_grid.fittingSize.height) + 2 * Edge); } // (the window follows it)
- (void)viewWillAppear { [super viewWillAppear]; if (_fill) _fill(); }
@end

static NSTextField *note(NSString *text) {
    NSTextField *t = [NSTextField wrappingLabelWithString:text];
    t.font = [NSFont systemFontOfSize:NSFont.smallSystemFontSize];
    t.textColor = NSColor.secondaryLabelColor;
    t.selectable = NO;
    t.preferredMaxLayoutWidth = Field;
    return t;
}

@implementation S88Settings {
    S88Sound *sound;
    S88Updater *updater;
    void (^restart)(void);
    NSTabViewController *tabs;
    NSButton *automatic, *act;
    NSTextField *state, *delay;
    NSPopUpButton *output, *input, *rate, *buffer;
    NSStackView *from, *to;
    NSArray *shown[2]; // the ports that are in the lists
}

- (instancetype)initWithSound:(S88Sound *)s updater:(S88Updater *)u restart:(void (^)(void))r {
    tabs = [NSTabViewController new];
    NSWindow *w = [NSWindow windowWithContentViewController:tabs];
    if (!(self = [super initWithWindow:w])) return nil;
    sound = s;
    updater = u;
    restart = r;
    w.styleMask = NSWindowStyleMaskTitled | NSWindowStyleMaskClosable;
    w.toolbarStyle = NSWindowToolbarStylePreference;
    w.collectionBehavior = NSWindowCollectionBehaviorFullScreenAuxiliary | NSWindowCollectionBehaviorMoveToActiveSpace;
    tabs.tabStyle = NSTabViewControllerTabStyleToolbar;
    [self general];
    [self sounds];
    [self midi];
    NSString *last = [S88Defaults() stringForKey:@"settingsTab"];
    [tabs.tabViewItems enumerateObjectsUsingBlock:^(NSTabViewItem *i, NSUInteger n, BOOL *) { if ([i.identifier isEqual:last]) self->tabs.selectedTabViewItemIndex = n; }];
    [w center];
    w.frameAutosaveName = @"Settings";
    [NSNotificationCenter.defaultCenter addObserver:self selector:@selector(fill) name:S88Changed object:nil];
    return self;
}

- (void)show:(NSString *)name {
    if (name) [tabs.tabViewItems enumerateObjectsUsingBlock:^(NSTabViewItem *i, NSUInteger n, BOOL *) { if ([i.identifier isEqual:name]) self->tabs.selectedTabViewItemIndex = n; }];
    [self fill];
    [self showWindow:nil];
    [self.window makeKeyAndOrderFront:nil];
}
- (void)cancelOperation:(id)sender { [self.window performClose:nil]; } // (Escape)

// ------------------------------------------------------------------ the three
/// ROWS are [name, control], and a name may be ""
- (void)tab:(NSString *)name icon:(NSString *)icon rows:(NSArray<NSArray *> *)rows {
    NSMutableArray *all = [NSMutableArray array];
    for (NSArray *r in rows) [all addObject:@[ [NSTextField labelWithString:[r[0] length] ? [r[0] stringByAppendingString:@":"] : @""], r[1] ]];
    NSGridView *g = [NSGridView gridViewWithViews:all];
    g.rowSpacing = 10;
    g.columnSpacing = 10;
    g.rowAlignment = NSGridRowAlignmentFirstBaseline;
    [g columnAtIndex:0].xPlacement = NSGridCellPlacementTrailing;
    [g columnAtIndex:0].width = Wide - Field - 2 * Edge - g.columnSpacing;
    [g columnAtIndex:1].width = Field;
    [rows enumerateObjectsUsingBlock:^(NSArray *r, NSUInteger n, BOOL *) {
        if (r.count > 2) [g rowAtIndex:n].topPadding = [r[2] doubleValue];
        if ([r[1] isKindOfClass:NSPopUpButton.class]) [g cellAtColumnIndex:1 rowIndex:n].xPlacement = NSGridCellPlacementFill;
    }];
    g.translatesAutoresizingMaskIntoConstraints = NO;
    S88Tab *c = [S88Tab new];
    c.view = [NSView new];
    c.title = name;
    [c.view addSubview:g];
    [NSLayoutConstraint activateConstraints:@[
        [g.topAnchor constraintEqualToAnchor:c.view.topAnchor constant:Edge], [g.bottomAnchor constraintLessThanOrEqualToAnchor:c.view.bottomAnchor constant:-Edge],
        [g.leadingAnchor constraintEqualToAnchor:c.view.leadingAnchor constant:Edge], [g.trailingAnchor constraintEqualToAnchor:c.view.trailingAnchor constant:-Edge],
    ]];
    __weak S88Settings *me = self;
    c.grid = g;
    c.fill = ^{ [me fill]; [S88Defaults() setObject:name forKey:@"settingsTab"]; };
    NSTabViewItem *i = [NSTabViewItem tabViewItemWithViewController:c];
    i.identifier = i.label = name;
    i.image = [NSImage imageWithSystemSymbolName:icon accessibilityDescription:name];
    [tabs addTabViewItem:i];
}
- (NSPopUpButton *)choice:(NSString *)name action:(SEL)action {
    NSPopUpButton *p = [NSPopUpButton new];
    p.target = self;
    p.action = action;
    p.accessibilityLabel = name;
    return p;
}

- (void)general {
    automatic = [NSButton checkboxWithTitle:@"Update Stellate automatically" target:self action:@selector(setAutomatic:)];
    state = note(@"");
    act = [NSButton buttonWithTitle:@"Check Now" target:self action:@selector(act:)];
    NSTextField *home = [NSTextField labelWithString:S88Home().stringByAbbreviatingWithTildeInPath];
    home.lineBreakMode = NSLineBreakByTruncatingMiddle;
    [home setContentCompressionResistancePriority:1 forOrientation:NSLayoutConstraintOrientationHorizontal];
    NSButton *songs = [NSButton buttonWithTitle:@"Show in Finder" target:nil action:@selector(showSongs:)]; // (Mac.mm)
    [self tab:@"General" icon:@"gearshape" rows:@[
        @[ @"Updates", automatic ],
        @[ @"", state ],
        @[ @"", act ],
        @[ @"Songs and exports", home, @14 ],
        @[ @"", songs ],
    ]];
}
- (void)sounds {
    output = [self choice:@"Output" action:@selector(setDevice:)];
    input = [self choice:@"Microphone" action:@selector(setDevice:)];
    rate = [self choice:@"Sample rate" action:@selector(setRate:)];
    buffer = [self choice:@"Buffer" action:@selector(setBuffer:)];
    delay = note(@"");
    [self tab:@"Sound" icon:@"speaker.wave.2" rows:@[
        @[ @"Output", output ],
        @[ @"Sample rate", rate ],
        @[ @"Buffer", buffer ],
        @[ @"", delay ],
        @[ @"Microphone", input, @14 ],
    ]];
}
- (void)midi {
    for (NSStackView * __strong *s : { &from, &to }) {
        *s = [NSStackView new];
        (*s).orientation = NSUserInterfaceLayoutOrientationVertical;
        (*s).alignment = NSLayoutAttributeLeading;
        (*s).spacing = 6;
    }
    [self tab:@"MIDI" icon:@"pianokeys" rows:@[
        @[ @"Play Stellate from", from ],
        @[ @"Send notes to", to, @14 ],
        @[ @"", note(@"Other apps can send to, and listen to, the MIDI port named Stellate."), @14 ],
    ]];
}

// ------------------------------------------------------------------ what it shows
static void put(NSPopUpButton *p, NSArray<NSString *> *names, NSArray *values, id now) {
    if (![p.itemTitles isEqual:names] || ![[p.itemArray valueForKey:@"representedObject"] isEqual:values]) {
        [p removeAllItems];
        [names enumerateObjectsUsingBlock:^(NSString *name, NSUInteger n, BOOL *) { // (two devices may have one name)
            [p.menu addItemWithTitle:name action:nil keyEquivalent:@""].representedObject = values[n];
        }];
    }
    [p selectItemAtIndex:[p indexOfItemWithRepresentedObject:now]];
}
- (void)devices:(NSPopUpButton *)p input:(BOOL)in {
    NSMutableArray *names = [NSMutableArray array], *values = [NSMutableArray array];
    for (NSDictionary *d in [sound devices:in]) {
        NSString *name = d[@"name"];
        if (![d[@"id"] length]) name = name.length ? [NSString stringWithFormat:@"System default (%@)", name] : @"System default";
        [names addObject:name];
        [values addObject:d[@"id"]];
    }
    NSString *now = [sound device:in];
    if (![values containsObject:now]) { [names addObject:@"Chosen device (not connected)"]; [values addObject:now]; }
    put(p, names, values, now);
}
- (void)ports:(NSStackView *)s input:(BOOL)in {
    NSArray *all = [sound ports:in];
    if ([all isEqual:shown[in]]) return;
    shown[in] = all;
    for (NSView *v in s.arrangedSubviews.copy) [v removeFromSuperview];
    for (NSDictionary *p in all) {
        NSButton *b = [NSButton checkboxWithTitle:p[@"name"] target:self action:@selector(setPort:)];
        b.state = [p[@"on"] boolValue] ? NSControlStateValueOn : NSControlStateValueOff;
        b.identifier = in ? @"in" : @"out";
        b.cell.representedObject = p[@"id"];
        [s addArrangedSubview:b];
    }
    if (!all.count) [s addArrangedSubview:[NSTextField labelWithString:@"No MIDI device is connected"]];
}
- (NSString *)looked {
    if (!updater.last) return @"";
    NSDateFormatter *f = [NSDateFormatter new];
    f.dateStyle = NSDateFormatterMediumStyle;
    f.timeStyle = NSDateFormatterShortStyle;
    f.doesRelativeDateFormatting = YES;
    return [NSString stringWithFormat:@" Last checked: %@.", [f stringFromDate:updater.last]];
}
- (void)fill {
    automatic.state = updater.automatic ? NSControlStateValueOn : NSControlStateValueOff;
    NSString *title = @"Check Now", *said = @"";
    BOOL can = YES;
    switch (updater.state) {
        case S88UpdateIdle: said = [NSString stringWithFormat:@"%@ %@.%@", updater.last ? @"You have the newest version," : @"You have version", updater.version, self.looked]; break;
        case S88UpdateChecking: said = @"Checking…"; can = NO; break;
        case S88UpdateLoading: said = [NSString stringWithFormat:@"Getting version %@…", updater.newer]; can = NO; break;
        case S88UpdateReady: said = [NSString stringWithFormat:@"Version %@ is ready. It is put in place when you quit.", updater.newer]; title = @"Restart Now"; break;
        case S88UpdateByHand: said = [NSString stringWithFormat:@"There is a version %@. %@", updater.newer, updater.trouble]; title = @"Open GitHub"; break;
        case S88UpdateFailed: said = updater.trouble; break;
    }
    state.stringValue = said;
    act.title = title;
    act.enabled = can;

    [self devices:output input:NO];
    [self devices:input input:YES];
    NSMutableArray *names = [NSMutableArray array];
    for (NSNumber *r in sound.rates) [names addObject:[NSString stringWithFormat:@"%g kHz", r.doubleValue / 1000]];
    put(rate, names, sound.rates, @(sound.rate));
    names = [NSMutableArray array];
    for (NSNumber *b in sound.buffers) [names addObject:[NSString stringWithFormat:@"%@ samples (%.1f ms)", b, 1000 * b.doubleValue / sound.rate]];
    put(buffer, names, sound.buffers, @(sound.buffer));
    rate.enabled = buffer.enabled = sound.running;
    delay.stringValue = sound.running ? [NSString stringWithFormat:@"A note is heard %.0f ms after its key. A smaller buffer is quicker, and may crackle in a large song.", 1000 * sound.delay]
                                      : @"There is no sound output.";
    [self ports:from input:YES];
    [self ports:to input:NO];
    for (NSTabViewItem *i in tabs.tabViewItems) [(S88Tab *)i.viewController fit];
}

// ------------------------------------------------------------------ what it sets
- (void)setAutomatic:(NSButton *)b { updater.automatic = b.state == NSControlStateValueOn; }
- (void)act:(id)sender {
    if (updater.state == S88UpdateReady) restart();
    else if (updater.state == S88UpdateByHand) [updater openPage];
    else [updater check];
}
- (void)setDevice:(NSPopUpButton *)p {
    NSError *e = [sound setDevice:p.selectedItem.representedObject input:p == input];
    [self fill];
    if (e) [[NSAlert alertWithError:e] beginSheetModalForWindow:self.window completionHandler:nil];
}
- (void)setRate:(NSPopUpButton *)p { sound.rate = [p.selectedItem.representedObject doubleValue]; }
- (void)setBuffer:(NSPopUpButton *)p { sound.buffer = [p.selectedItem.representedObject intValue]; }
- (void)setPort:(NSButton *)b { [sound setPort:b.cell.representedObject input:[b.identifier isEqual:@"in"] on:b.state == NSControlStateValueOn]; }
@end
