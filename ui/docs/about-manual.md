# About this manual

<!-- about -->

This manual describes STELLATE, a music studio that runs in a web browser. It holds the steps for each task, every control, and the whole of SPL, the language in which STELLATE is scripted. Many of its pages can play the examples that they show.

## The parts of the manual

STELLATE is seven products in one window, and the manual has a part for each. [The seven products](products.md) says what each one is for.

Table: The parts, and when to use each one

| Part | Use it to |
| --- | --- |
| Introduction | Learn what the products are, [open STELLATE](setting-up.md) and [make a first song](first-song.md). |
| Composer | Get a song from [a genre](genres.md), and work with chords. |
| Studio | Arrange, write notes, record, mix, add pictures and export. It starts with [the window](studio-window.md). |
| Modeler | Build an instrument and choose its sound. |
| Rack | Join modules with cables. |
| Voice | Make a singer or a speaker from typed words. |
| SPL | Learn [the language](spl.md), follow a tutorial, or settle a question about a rule. |
| SPL Library Reference | Look up one function, library or command. |
| Play | Open a small [studio or room](studios.md) and make a sound at once. |
| Shared by All Products | Find [the library](library.md), files, limits, reference tables, [the cause of a problem](troubleshooting.md) and [the index](ref/index-a-z.md). |

The chapters that describe a task have the same shape. A definition comes first, then the purpose, the window, the procedures, the same work in SPL, the notes and the related topics.

The pages of the reference parts are made from the program itself. They hold the complete lists, so the other chapters link to them and do not repeat them.

## Conventions

Table: How the text is set

| You see | It means |
| --- | --- |
| **PLAY** | A word that you find on the screen: a button, a menu, a field or a row. |
| **SONG > Save** | A path through a menu. Open **SONG**, then choose **Save** in it. |
| `bpm 118` | Text that you type, or a word of SPL. |
| Command-Z | Keys that you hold together. On Windows and Linux, Control takes the place of Command. |
| 1, 2, 3 | Steps to do in order. An indented line under a step says what you then see. |
| **Range**, **Default** | The lowest and highest value of a control, and the value of a new one. |

A **Note** adds a fact that is good to know. A **Tip** gives a shorter way. A **Warning** comes before a step that can lose work.

Table: Words with one meaning in every chapter

| Word | Meaning |
| --- | --- |
| Click | Press and let go with a mouse, or tap with a finger. |
| Select | Click a thing so that the next command works on it. |
| Drag | Press, move and let go. |
| Studio | The window of STELLATE with the timeline. With a small first letter, a studio is one of the [small instruments](studios.md) of the Library. |
| Step | A sixteenth note, one quarter of a beat in 4/4. |
| Pattern, scene, section | The three levels of a song. [The timeline](timeline.md#patterns-scenes-and-sections) describes them. |

Tracks, bars and sections are counted from 1 on the screen and in the console. SPL counts tracks, sections and steps from 0, and its text says so where it matters. [The glossary](glossary.md) defines the other terms.

## Opening the manual

To open the manual from the Studio:

1. Click **LIBRARY** in the top bar.
   The Library opens, with its kinds at the left.
2. Click **Learn**.
3. Click **The manual** under it.
   The contents page opens. It lists every part, with its chapters.
4. Click the name of a chapter.

The tree at the left of a page opens and closes with its plus and minus signs. On a wide window, the list at the right holds the sections of the page. The links at the foot lead to the chapter before and the chapter after.

On a narrow window, click **CONTENTS** to see the tree. Click **TIMELINE** to go back to your song.

## Finding a subject

To search the manual:

1. Press / on any page of the manual.
   The search field takes the keyboard.
2. Type one or more words, such as `sidechain` or `filter cutoff`.
   A list of sections that have all the words appears.
3. Press the down arrow to reach the section that you want.
4. Press Return to open it.

The start of a word is enough. A word with one wrong letter still finds its section. To read all the results, choose the last line of the list. The results page has a button for each part, which leaves out the others.

## Asking about a control

To read what a control does:

1. Click **?** at the right end of the top bar.
2. Click the control.
   A small window shows what the control does and links to its entry in the manual. The control itself does not act.
3. Press Escape to close the window.

You can also hold the pointer over a control and press F1. When the pointer is over no control, F1 opens the manual.

## Sending someone to a page

Every chapter, section and example has an address of its own. The address of a chapter ends in `#/docs/` and its file name. The address of a section adds the words of its heading, and the address of an example adds its number.

To copy the address of a section:

1. Click the heading of the section.
   The address in the browser changes, for example to `#/docs/about-manual/conventions`.
2. Copy the address from the browser's address bar.

An address leads to the same section after the manual is changed, as long as the heading stays the same.

## Printing a chapter

To print a chapter, or to keep it as a PDF:

1. Open the chapter.
2. Click **PRINT** at the top right of the page.
   The browser's print window opens. It shows the chapter alone, in black on white.
3. Choose a printer, or choose to save as a PDF.

An example is printed with its text and with its notes as they are on the screen. The **PRINT** button is not shown on a narrow window. The print command of the browser does the same there.

## Related topics

- [How these documents work](documents.md) describes the examples that you can run and change.
- [Setting up](setting-up.md) says what you need and how to turn the sound on.
- [Index A to Z](ref/index-a-z.md) lists the subjects of the manual in order.
- [Index of SPL](ref/index-spl.md) lists each word of the language.
