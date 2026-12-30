// SPDX-License-Identifier: MIT
#pragma once
namespace native {
// An explicit CLAP size is authoritative even in a fixed host container.
void resize(void *p, int w, int h) {
    NSView *view = (__bridge NSView *)p;
    [view setFrameSize:NSMakeSize(w, h)];
}
// AppKit's default autoresizing adds the parent's delta to the child's
// current size. That counts a plug-in-first resize twice. Fit absolutely.
void follow(NSView *view) {
    NSRect bounds = view.superview.bounds;
    if (!NSIsEmptyRect(bounds)) view.frame = bounds;
}
void attach(void *p, void *parent) {
    NSView *host = (__bridge NSView *)parent, *view = (__bridge NSView *)p;
    view.autoresizingMask = NSViewWidthSizable | NSViewHeightSizable;
    // create() or a pre-attachment set_size() already chose the size.
    [view setFrameOrigin:host.bounds.origin];
    [host addSubview:view];
}
}
