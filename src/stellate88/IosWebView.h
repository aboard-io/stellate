// What the editor asks of iOS (IosWebView.mm).
#pragma once

struct S88IosEdges {
    float left = 0, right = 0, camLeft = 0, camRight = 0;
    // (to a half point: less than that moves nothing)
    bool sameAs(const S88IosEdges& o) const {
        const auto near = [](float a, float b) { return a - b < 0.5f && b - a < 0.5f; };
        return near(left, o.left) && near(right, o.right) && near(camLeft, o.camLeft) && near(camRight, o.camRight);
    }
};

bool s88TuneIosWebView(void* view);
// wholeScreen: the app itself, and not a view inside another app, whose corners are its host's.
S88IosEdges s88IosEdges(void* view, bool wholeScreen);
