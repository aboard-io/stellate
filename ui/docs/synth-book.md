# Synth Book

<!-- guide -->

The Synth Book has a page for each instrument it knows: struck, plucked, bowed and blown ones, voices, and 37 synthesizers. Each page names the three things that make the instrument sound like itself. You can hold any of them away while a tune plays, and hear what they do.

## Purpose

Use the Synth Book to find out why something sounds as it does, or to choose what to change in a sound of your own. Nothing you do on its pages changes the song, except in the hand-drawn notebook, whose controls are the song's.

## Opening a page

To open the page of an instrument:

1. In **Learn**, open **Acoustics** and choose **Synth Book**.
2. Click an instrument.
   Its page opens, silent until you play it.

You can also start from the Library. Choose a sound and click **Open in Synth Book**. The button is there when the sound has a page.

## Holding a pin

An instrument that is modeled is drawn to scale, with the place where it is played and its two microphones, **L** and **R**. A synthesizer is drawn as a chain: what makes the sound, what shapes it and where it stands. Three numbered pins mark the three things.

To hear what a thing does:

1. Click **Play**. The instrument's own tune goes round.
2. Hold a pin, in the drawing or in the row under it. The thing is gone, and the tune goes on.
3. Let go.
   The thing is back.

A short press keeps the pin held until you press it again. Both states are played at the same loudness, so that you hear the difference and not the level. When the thing is a part of the body, the drawing changes too.

The picture under **What goes missing** shows both spectra, one over the other: the sound as it is, and the sound without the thing.

## Strange states

Each page has a few states that no player would choose, such as a clarinet bitten shut. Click one to hear it. Click it again to go back.

## The rest of a page

- **How it wants to be played** has the range, the longest side and the cost of one note.
- **Relatives** opens other pages, or plays sounds of the Library.
- **History** says who, where and when. Each line says how sure it is and names its sources. What was worked out for this model is kept apart.
- **Whose it is** stands on the pages of instruments that belong to a living or a sacred practice. Read it before you play.

At the end of the contents is a list of every sound that has no page yet.

## The notebook

The notebook has 37 synthesizers drawn by hand, from 1920 to 1990. Their knobs, pins and steps work, and they are kept in the song. The page of a synthesizer opens its drawing, and **Synth Book** on the drawing goes back.

## In a script

The same can be done with commands:

```spl
synthbook.record value="clarinet" stay=true
synthbook.hold value=1
synthbook.whole
```

`synthbook.hear` plays the tune, `synthbook.hush` stops it, and `synthbook.strange` puts it into a strange state.

## Related topics

- [Models](models.md): the instruments the engine models, and their settings.
- [Library](library.md): where every sound is found.
- [Studios](studios.md): the other labs.
