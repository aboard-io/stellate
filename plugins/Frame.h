// SPDX-License-Identifier: MIT
#pragma once
// Once embedded, AppKit alone follows the parent's bounds. Hosts can
// send set_size on either side of resizing the parent.
namespace native {
void resize(void *p, int w, int h) {
    NSView *view = (__bridge NSView *)p;
    if (!view.superview) [view setFrameSize:NSMakeSize(w, h)];
}
void attach(void *p, void *parent) {
    NSView *host = (__bridge NSView *)parent, *view = (__bridge NSView *)p;
    view.autoresizingMask = NSViewWidthSizable | NSViewHeightSizable;
    view.frame = host.bounds;
    [host addSubview:view];
}
}
