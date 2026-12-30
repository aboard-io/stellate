# Setting up

<!-- start -->

STELLATE is a music studio that runs in a web browser. This chapter says what you need, how to open it and hear it, what it keeps for you, and how to install it so that it works with no network.

## What you need

Table: Requirements

| Item | Requirement |
| --- | --- |
| Browser | A recent Chrome, Edge, Safari or Firefox. The sound engine needs WebAssembly and audio worklets, which older browsers do not have. |
| Computer | A Mac, a Windows or Linux computer, a tablet or a phone. A song with many tracks and effects needs a faster processor. |
| Address | [https://stellate.app/daw/](https://stellate.app/daw/), or a copy that runs on your own computer at `localhost`. |
| Sound | Speakers or headphones. |
| Pointer | A mouse, a trackpad or a finger. |
| Network | Needed the first time. After that, STELLATE can work [with no network](#using-stellate-with-no-network). |

You do not need an account. Nothing has to be installed before you start.

## Opening STELLATE

To open STELLATE for the first time:

1. Open [stellate.app/daw](https://stellate.app/daw/) in the browser.
   Choose **Learn** for step-by-step lessons or **Compose** to start from an idea, a genre or an empty song.
2. To hear the finished example River, choose **Open a default song**.
3. Click **Play** in the bar at the top.
   The song plays. It starts with a voice that speaks, and the instruments come in under it.
4. Click the same button to stop.

The next time you visit in this browser, the page opens where you left off. To return, choose **Start page** in the song menu. Open it with the song name or the menu button at the left on a phone.

The sound engine arrives first, and the samples and wave cubes follow it. They are about 38 megabytes together. Until they are there, a track that plays samples can be silent while the others sound.

## Turning the sound on

A browser keeps a page silent until you click, tap or press a key in it. The first click anywhere starts the sound.

To check the sound:

1. Click **Play**.
   The red line moves over the song, and the bar counts the bars and beats.
2. If the line moves and you hear nothing, raise the volume of the computer.
3. If you use headphones or an audio interface, choose it as the output in the sound settings of the computer.

STELLATE plays through the output that the system uses. It has no menu for audio devices. If you still hear nothing, see [Troubleshooting](troubleshooting.md#no-sound).

## Play a note

Choose **Compose**, then **Start from scratch**. In **Arrange**, select the Keys track. On a phone, tap **Tracks** first. Open **Clip** and turn on **Keys**. Tap the piano or press A, S and D on a computer. A through L play white keys. Z and X move down and up an octave. Turn **Keys** off to use letter shortcuts again.

For a MIDI keyboard, connect it first. Open the song menu and choose **MIDI setup…**. Turn on **Web MIDI** and allow access. Under **Keys**, leave **Keys by channel** off. Choose your track under **All inputs play**. See [MIDI setup](midi-setup.md).

Press Command-Z on a Mac or Ctrl-Z on Windows or Linux to undo. Escape closes a menu or leaves a room. Press / to search the Library, including the manual. On a phone, open **Browser** to search.

## What the browser keeps

The browser keeps your work in a store that belongs to one address, in one browser, on one computer. Nothing is sent to a server.

Table: What is kept, and what is not

| Kept in the browser | Not kept |
| --- | --- |
| The open song, a moment after each change | The list of changes that Undo can take back |
| The songs that you saved with **Save** and **Save as…** | A song that you replaced and did not save |
| Your own sounds, scripts and genres | The place of the play line |
| Your changes to the examples in this manual | |

One song is open at a time. When you open another, it takes the place of the first. Save it before you open the next one.

To save the open song:

1. Click the name of the song at the left of the bar.
2. Choose **Save** to have it in the browser.
3. Choose **Save as disk** in the same menu to have it as a file.
   The browser downloads a picture of a floppy disk. The whole song is in it.

> **Warning:** Clearing the site data of the browser removes the open song and all your saved songs. A private window removes them when the window closes. Save a disk first.

Another browser, another computer and another address each have a store of their own. To move a song between them, save it as a disk and open the disk there: see [Songs and files](files.md).

## Installing STELLATE as an app

An installed copy has an icon and a window of its own, with no address bar. It is the same program and works in the same way.

To install it in Chrome or Edge on a computer:

1. Open [stellate.app/daw](https://stellate.app/daw/).
2. Open the menu of the browser.
3. Choose the command that installs the page as an app.
   The browser asks you to confirm.
4. Confirm the installation.
   STELLATE opens in a window of its own.

To install it in Safari on a Mac:

1. Open [stellate.app/daw](https://stellate.app/daw/).
2. Open the File menu of Safari.
3. Choose the command "Add to Dock".
   Safari asks for a name.
4. Click the button that adds the app.
   The icon appears in the Dock.

[STELLATE on a phone](phone.md) gives the steps for an iPhone and for Android.

> **Note:** Safari gives an app in the Dock or on the Home Screen a store of its own. The song that is open in the browser does not appear in it. Save the song as a disk and open it in the app.

## Using STELLATE with no network

After the first visit, the browser keeps a copy of every file of STELLATE. With that copy, STELLATE opens and plays with no network. The copy is made only at an address that starts with `https://` or at `localhost`.

To prepare a computer for use with no network:

1. Open STELLATE while the computer is on the network.
2. Wait for some minutes, until the browser has read all the files.
3. Turn the network off.
4. Reload the page.
   STELLATE opens. If the browser shows an error instead, turn the network on and wait longer.

When a new version is ready, you see “A newer Stellate is ready” beside a **Reload** button. Reload the page to use the new version. The open song is kept.

## Related topics

- [A first song](first-song.md) makes a short song.
- [The window](studio-window.md) names each part of the window.
- [STELLATE on a phone](phone.md) describes the narrow window and the Home Screen.
- [Files](files.md) describes the ways to keep and open a song.
- [Troubleshooting](troubleshooting.md) gives a remedy for each common problem.
