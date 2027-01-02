# Setting up

<!-- start -->

STELLATE is a music studio that runs in a web browser. This chapter says what you need, how to open it and hear it, what it keeps for you, and how to install it so that it works with no network.

## What you need

Table: Requirements

| Item | Requirement |
| --- | --- |
| Browser | One that supports WebAssembly and audio worklets. |
| Computer | A desktop, laptop, tablet or phone. |
| Address | [https://stellate.app/daw/](https://stellate.app/daw/), or a copy that runs on your own computer at `localhost`. |
| Sound | Speakers or headphones. |
| Pointer | A mouse, a trackpad or a finger. |
| Network | Needed the first time. After that, STELLATE can work [with no network](#using-stellate-with-no-network). |

You do not need an account. Nothing has to be installed before you start.

## Opening STELLATE

To open STELLATE for the first time:

1. Open [stellate.app/daw](https://stellate.app/daw/) in the browser.
   It opens on an empty song. The Stellate button at the left of the bar opens the menu and the Library.
2. To hear the finished example River, open the Library, choose **Songs**, then **Demo songs**, and open *River*.
3. Click **Play** in the bar at the top.
   The song plays. It starts with a voice that speaks, and the instruments come in under it.
4. Click the same button to stop.

The next time you visit in this browser, the page opens where you left off. For an empty song, click the Stellate button at the left of the bar and choose **New > New song**.

Samples and wave cubes load after the sound engine. A track may stay silent until its sounds arrive.

## Turning the sound on

A browser keeps a page silent until you click, tap or press a key in it. The first click anywhere starts the sound.

To check the sound:

1. Click **Play**.
   The red line moves over the song, and the bar counts the bars and beats.
2. If the line moves and you hear nothing, raise the volume of the computer.
3. If you use headphones or an audio interface, choose it as the output in the sound settings of the computer.

Check the system output. For more help, see [Troubleshooting](troubleshooting.md#no-sound).

## Play and change a note

Click the Stellate button at the left of the bar and choose **New > New song**. In **Arrange**, select the Keys track. On a phone, tap **Arrange** first. Open **Clip** and turn on **Keys**. Tap the piano or press A, S and D on a computer. A through L play white keys. Z and X move down and up an octave. Turn **Keys** off to use letter shortcuts again.

To write and change a note in the grid, select **Pencil** and click an empty square. Drag the note up or down to change its pitch, then click **Play** to hear it.

For a MIDI keyboard, connect it first. Open the song menu and choose **Settings > MIDI setup…**. Turn on **Web MIDI** and allow access. Under **Keys**, leave **Keys by channel** off. Choose your track under **All inputs play**. See [MIDI setup](midi-setup.md).

Press Command-Z or Ctrl-Z to undo. Escape closes a menu or leaves a room. Press / to search the Library, including the manual. On a phone, open **Browser** to search.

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

1. Click the Stellate button at the left of the bar.
2. Choose **Save** to have it in the browser.
3. Choose **Share > Save as disk** in the same menu to save it as a file.
   The browser downloads a picture of a floppy disk. The whole song is in it.

> **Warning:** Clearing the site data of the browser removes the open song and all your saved songs. A private window removes them when the window closes. Save a disk first.

Another browser, another computer and another address each have a store of their own. To move a song between them, save it as a disk and open the disk there: see [Songs and files](files.md).

## Installing STELLATE as an app

To install the studio in a browser that offers installation:

1. Open [the studio](https://stellate.app/daw/).
2. Look in the browser menu for the option to install the page or add it to the dock.
3. Confirm the installation.
   The studio gets its own icon.

For a touch screen, see [STELLATE on a phone](phone.md).

> **Note:** The installed app may have separate storage. Save your song as a disk before switching. Open the disk in the app.

## Using STELLATE with no network

At an `https://` address or on `localhost`, the browser can save files for offline use. Check the sounds you need before disconnecting.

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
