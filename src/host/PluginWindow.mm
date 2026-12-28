#include "PluginWindow.h"
#import <AppKit/AppKit.h>
#include <unistd.h>

// A panel that can have the keyboard while STELLATE 88 stays the app in front, with its menus: so nothing of the app goes away
// or changes colour when somebody reaches for a plug-in's knob.
@interface S88HostedPluginPanel : NSPanel <NSWindowDelegate>
@property (copy) void (^onKey)(const char*);
@property (copy) void (^onClose)(void);
@property (copy) void (^onSize)(NSSize);
@end

@implementation S88HostedPluginPanel
- (BOOL)canBecomeKeyWindow { return YES; }
- (BOOL)canBecomeMainWindow { return NO; }
// What reaches the window is what nothing in it had a use for: a field that is being written in takes its own spaces
- (void)keyDown:(NSEvent*)e {
    if ([e.charactersIgnoringModifiers isEqualToString:@" "] && !e.isARepeat && self.onKey) self.onKey("space");
}
- (BOOL)performKeyEquivalent:(NSEvent*)e {
    if ([super performKeyEquivalent:e]) return YES;
    const NSEventModifierFlags held = e.modifierFlags & NSEventModifierFlagDeviceIndependentFlagsMask & ~NSEventModifierFlagCapsLock;
    const bool shift = held == (NSEventModifierFlagCommand | NSEventModifierFlagShift);
    if (held != NSEventModifierFlagCommand && !shift) return NO;
    NSString* const k = e.charactersIgnoringModifiers.lowercaseString;
    const bool writing = [self.firstResponder isKindOfClass:NSText.class];
    if ([k isEqualToString:@"z"]) {
        if (writing) return [NSApp sendAction:shift ? @selector(redo:) : @selector(undo:) to:nil from:self];
        if (self.onKey) self.onKey(shift ? "redo" : "undo");
        return YES;
    }
    if (shift) return NO;
    if ([k isEqualToString:@"w"]) { [self performClose:nil]; return YES; }
    // (this process has no menu, which is what does these elsewhere)
    if ([k isEqualToString:@"c"]) return [NSApp sendAction:@selector(copy:) to:nil from:self];
    if ([k isEqualToString:@"v"]) return [NSApp sendAction:@selector(paste:) to:nil from:self];
    if ([k isEqualToString:@"x"]) return [NSApp sendAction:@selector(cut:) to:nil from:self];
    if ([k isEqualToString:@"a"]) return [NSApp sendAction:@selector(selectAll:) to:nil from:self];
    return NO;
}
- (BOOL)windowShouldClose:(NSWindow*)w { if (self.onClose) self.onClose(); return NO; } // (whoever has us takes us down)
- (void)windowDidResize:(NSNotification*)n { if (self.onSize) self.onSize(self.contentView.frame.size); }
@end

namespace s88::host {
namespace {

class Window final : public PluginWindow, private juce::ComponentListener, private juce::Timer {
public:
    Window(std::unique_ptr<juce::AudioProcessorEditor> e, const Asked& a, Told t) : editor(std::move(e)), told(std::move(t)), unseen(a.unseen) {
        const NSRect r = NSMakeRect(0, 0, std::max(80, editor->getWidth()), std::max(40, editor->getHeight()));
        NSWindowStyleMask style = NSWindowStyleMaskTitled | NSWindowStyleMaskClosable | NSWindowStyleMaskNonactivatingPanel;
        if (editor->isResizable()) style |= NSWindowStyleMaskResizable;
        panel = [[S88HostedPluginPanel alloc] initWithContentRect:r styleMask:style backing:NSBackingStoreBuffered defer:NO];
        panel.releasedWhenClosed = NO;
        panel.title = @(a.title.c_str());
        panel.level = NSFloatingWindowLevel;
        panel.hidesOnDeactivate = NO; // (this app is never the active one: whether STELLATE 88 is, see below)
        panel.collectionBehavior = NSWindowCollectionBehaviorCanJoinAllSpaces | NSWindowCollectionBehaviorFullScreenAuxiliary;
        panel.delegate = panel;
        editor->setVisible(true);
        editor->addToDesktop(0, (__bridge void*) panel.contentView);
        editor->setTopLeftPosition(0, 0);
        editor->addComponentListener(this);
        [panel center];
        const int step = int(getpid() % 7) * 24 - 72; // (the windows of several do not lie quite on top of each other)
        [panel setFrameOrigin:NSMakePoint(panel.frame.origin.x + step, panel.frame.origin.y - step)];

        // (blocks of a panel that we own, and that goes before we do)
        Window* const me = this;
        panel.onKey = ^(const char* k) { if (me->told.key) me->told.key(k); };
        panel.onClose = ^{ if (me->told.closed) me->told.closed(); };
        panel.onSize = ^(NSSize s) { me->sized(s); };
        const pid_t app = getppid();
        watch = [NSWorkspace.sharedWorkspace.notificationCenter addObserverForName:NSWorkspaceDidActivateApplicationNotification object:nil
            queue:NSOperationQueue.mainQueue usingBlock:^(NSNotification* n) {
                NSRunningApplication* const now = n.userInfo[NSWorkspaceApplicationKey];
                const bool ours = now.processIdentifier == app || now.processIdentifier == getpid()
                    || [now.bundleIdentifier isEqualToString:NSBundle.mainBundle.bundleIdentifier]; // (another plug-in's process)
                if (me->unseen) return;
                if (ours) [me->panel orderFrontRegardless]; else [me->panel orderOut:nil];
            }];
        startTimerHz(30);
        front();
    }
    ~Window() override {
        stopTimer();
        [NSWorkspace.sharedWorkspace.notificationCenter removeObserver:watch];
        panel.onKey = nil;
        panel.onClose = nil;
        panel.onSize = nil;
        panel.delegate = nil;
        [panel orderOut:nil];
        editor->removeComponentListener(this);
        editor->removeFromDesktop();
        editor.reset();
        [panel close];
    }
    void front() override {
        if (unseen) return;
        [panel orderFrontRegardless];
        [panel makeKeyWindow];
    }

private:
    // its maker made it another size, or a hand did: the one follows the other, and the top left corner stays where it is
    void componentMovedOrResized(juce::Component&, bool, bool resized) override { if (resized) fit(); }
    void fit() {
        const NSSize want = NSMakeSize(editor->getWidth(), editor->getHeight()), is = panel.contentView.frame.size;
        if (sizing || (want.width == is.width && want.height == is.height)) return;
        sizing = true;
        NSRect f = [panel frameRectForContentRect:NSMakeRect(0, 0, want.width, want.height)];
        f.origin = NSMakePoint(panel.frame.origin.x, NSMaxY(panel.frame) - f.size.height);
        [panel setFrame:f display:YES];
        editor->setTopLeftPosition(0, 0);
        sizing = false;
    }
    void sized(NSSize s) {
        if (sizing) return;
        sizing = true;
        editor->setBounds(0, 0, int(s.width), int(s.height));
        sizing = false;
        fit(); // (it may have sizes that it will not be)
    }
    void timerCallback() override { if (told.tick) told.tick(); }

    std::unique_ptr<juce::AudioProcessorEditor> editor;
    Told told;
    S88HostedPluginPanel* panel = nil;
    id watch = nil;
    bool unseen = false, sizing = false;
};

} // namespace

std::unique_ptr<PluginWindow> PluginWindow::open(juce::AudioPluginInstance& p, const Asked& a, Told told, std::string& why) {
    std::unique_ptr<juce::AudioProcessorEditor> e(p.hasEditor() ? p.createEditorIfNeeded() : nullptr);
    if (e == nullptr) { why = "It has no window of its own"; return nullptr; }
    return std::make_unique<Window>(std::move(e), a, std::move(told));
}

} // namespace s88::host
