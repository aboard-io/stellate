# Setting up

<!-- start -->

STELLATE is a music studio that runs in a web browser. This chapter says what you need, how to open it and hear it, what it keeps for you, and how to install it so that it works with no network.

## What you need

Table: Requirements

| Item | Requirement |
| --- | --- |
| Browser | A recent Chrome, Edge, Safari or Firefox. The sound engine needs WebAssembly and audio worklets, which older browsers do not have. |
| Computer | A Mac, a Windows or Linux computer, a tablet or a phone. A song with many tracks and effects needs a faster processor. |
| Address | [https://3.stellate.app/](https://3.stellate.app/), or a copy that runs on your own computer at `localhost`. |
| Sound | Speakers or headphones. |
| Pointer | A mouse, a trackpad or a finger. |
| Network | Needed the first time. After that, STELLATE can work [with no network](#using-stellate-with-no-network). |

You do not need an account. Nothing has to be installed before you start.

## Opening STELLATE

To open STELLATE for the first time:

1. Open [3.stellate.app](https://3.stellate.app/) in the browser.
   The page says "Starting Stellate 88…", and then the Studio appears with a song called RIVER.
2. Wait a few seconds for the sounds to arrive.
3. Click **PLAY** in the top bar.
   The song plays, and the button becomes **STOP**.
4. Click **STOP**.

The sound engine arrives first, and the samples and wave tables follow it. They are about 38 megabytes together. Until they are there, a track that plays samples can be silent while the others sound.

## Turning the sound on

A browser keeps a page silent until you click, tap or press a key in it. The first click anywhere in the Studio starts the sound.

To check the sound:

1. Click **PLAY**.
2. Look at the two meters beside **OUT** in the top bar.
   They move when STELLATE makes sound.
3. If the meters move and you hear nothing, raise the volume of the computer.
4. If you use headphones or an audio interface, choose it as the output in the sound settings of the computer.
5. Drag **OUT** to set the level of the song.

Table: The output controls

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **OUT** | 0 to 100% | 85% | Sets the output level of the song. |
| Meters | None | None | Show the level of the left and right channels. |

STELLATE plays through the output that the system uses. It has no menu for audio devices. If the meters do not move, see [Troubleshooting](troubleshooting.md#no-sound).

## What the browser keeps

The browser keeps your work in a store that belongs to one address, in one browser, on one computer. Nothing is sent to a server.

Table: What is kept, and what is not

| Kept in the browser | Not kept |
| --- | --- |
| The open song, a moment after each change | The list of changes that Undo can take back |
| The picture of the song | The place of the playhead |
| The view of each track, and the look of the page | The lines printed in the console |
| Your own genres | A song that you replaced by opening another |
| Your changes to the examples in this manual | |

The Studio keeps one open song. When you open another, it takes the place of the first. Save a song as a file before you open the next one. [Files](files.md) describes each way to save.

To save the open song as a file:

1. Click **SONG** in the top bar.
2. Choose **Save > As a file (.json)**.
   The browser downloads a file with the name of the song, such as `river.s88.json`.

> **Warning:** Clearing the site data of the browser removes the song that is open in STELLATE. A private window removes it when the window closes. Save a file first.

Another browser, another computer and another address each have a store of their own. To move a song between them, save it as a file and open the file there.

## Installing STELLATE as an app

An installed copy has an icon and a window of its own, with no address bar. It is the same program and works in the same way.

To install it in Chrome or Edge on a computer:

1. Open [3.stellate.app](https://3.stellate.app/).
2. Open the menu of the browser.
3. Choose the command that installs the page as an app.
   The browser asks you to confirm.
4. Confirm the installation.
   STELLATE opens in a window of its own.

To install it in Safari on a Mac:

1. Open [3.stellate.app](https://3.stellate.app/).
2. Open the File menu of Safari.
3. Choose the command "Add to Dock".
   Safari asks for a name.
4. Click the button that adds the app.
   The icon appears in the Dock.

[STELLATE on a phone](phone.md) gives the steps for an iPhone and for Android.

> **Note:** Safari gives an app in the Dock or on the Home Screen a store of its own. The song that is open in the browser does not appear in it. Save the song as a file and open it in the app.

## Using STELLATE with no network

After the first visit, the browser keeps a copy of every file of STELLATE. With that copy, STELLATE opens and plays with no network. The copy is made only at an address that starts with `https://` or at `localhost`.

To prepare a computer for use with no network:

1. Open STELLATE while the computer is on the network.
2. Wait for some minutes, until the browser has read all the files.
3. Turn the network off.
4. Reload the page.
   The Studio opens. If the browser shows an error instead, turn the network on and wait longer.

When a new version is ready, the message "Update ready. Reload to use it." appears. Reload the page to use the new version. The open song is kept.

## Related topics

- [A first song](first-song.md) makes a short song in the Studio.
- [The Studio window](studio-window.md) names each part of the window.
- [STELLATE on a phone](phone.md) describes the narrow window and the Home Screen.
- [Files](files.md) describes the ways to save and open a song.
- [Troubleshooting](troubleshooting.md) gives a remedy for each common problem.
