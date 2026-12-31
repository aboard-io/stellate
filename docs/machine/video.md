# 43. VideoLab

The song stores `videoLab` beside the film. The [design](../VIDEOLAB.md) describes
the addresses and signal path. The [manual](../../ui/docs/video.md) gives a first edit.

A clip supplies a dry picture at its local beat. Room slots supply a live view at
song time. Stage inputs may read the dry result of another track or the previous
frame. Layers composite from first to last. The output guard sees the whole image.
The default export is 1920 by 1080. Live pictures fit the available display.

The track controls `vid.lab.T.mix` and `vid.lab.T.power` default to 1 when
absent. Mix blends the combined socket picture with the chain output before
layer placement. Power at zero bypasses all stages and leaves their settings intact.

The document validates sources, stage parameters, time maps and references.
Commands write undoable operations. The player keeps its canvases, texture history
and motion values out of the document and off the audio thread.

Paint frames and Motion paths share slots in `song.drawings`. A `drawing:N` source
renders the animation at slot N. A `paint:N` source draws the strokes of sheet N
at the output resolution. Neither sets the size of the film.
