# Troubleshooting

<!-- appendix -->

This appendix lists problems that can occur in STELLATE, with the cause and the remedy of each. The messages are in the words of the program.

## Finding a problem

Table: Problems, and where to read about them

| What you notice | Read |
| --- | --- |
| Nothing is heard | [No sound](#no-sound) |
| Clicks, gaps or a stopped sound | [Sound that breaks up](#sound-that-breaks-up) |
| Another song is open, or none of your changes | [A song that is missing](#a-song-that-is-missing) |
| A sampled sound is silent | [Samples that do not load](#samples-that-do-not-load) |
| A message starts with "Line" | [A script that is refused](#a-script-that-is-refused) |
| A MIDI keyboard does nothing | [MIDI that is not seen](#midi-that-is-not-seen) |
| Changes do not stay | [Storage that is full](#storage-that-is-full) |
| The page does not open | [A page that does not start](#a-page-that-does-not-start) |

## No sound

Look first at the two meters beside **OUT** while the song plays. When they move, STELLATE makes sound and the fault is after it. When they do not move, the fault is in the song or in the browser.

Table: No sound, with the meters moving

| Cause | Remedy |
| --- | --- |
| The computer is turned down, or plays through another device. | Set the volume and the output in the system's sound settings. |
| The browser has silenced the tab. | Open the menu of the tab and let it sound again. |
| An iPhone is on silent. | Turn the silent switch to ring. |

Table: No sound, with the meters still

| Cause | Remedy |
| --- | --- |
| The browser waits for a click. | Click in the page, then click **PLAY**. |
| **OUT** is at 0. | Double-click it to set its default. |
| A track is on solo. | Click each **S** that is in colour. |
| The track is silenced. | Click its **M**. |
| The section has no pattern for the track. | Click its empty place to write one. |
| The playhead is after the last section. | Click the first button of the top bar. |

To find the cause when the table does not help:

1. Save the open song as a file.
2. Reload the page.
3. Click **PLAY**.
4. If there is still no sound, choose **SONG > Open > The demo song**.
5. Click **PLAY**.
   If the demo song sounds, the fault is in your song. If it does not, try another browser.

## Sound that breaks up

The sound breaks up when the processor cannot finish its work in time. The processor panel shows how near the limit it is.

To find what takes the time:

1. Click the processor button in the top bar.
   The panel opens. "XRUN" counts the times that the sound was late.
2. Click **RESET** in the panel.
3. Play the part of the song that breaks up.
4. Look at the list of tracks at the foot of the panel.
   The track at the top uses the most.

Table: Sound that breaks up

| Cause | Remedy |
| --- | --- |
| Other programs or pages use the processor. | Close them. |
| One track needs much of it, such as a sung voice or a model of an instrument. | Choose another sound for the track, or play fewer notes at once. |
| Many insert effects are on. | Turn off the ones that you do not hear. |
| A laptop saves its battery. | Connect it to power. |
| Wireless headphones play with gaps. | Use a cable, or the speakers. |
| The picture takes the time. | Close **STAGE** and **FULL**. |

If notes are cut short in a full passage while "XRUN" stays at 0, the song has more notes at once than the engine can play. The panel shows this count beside "STOLEN". [Limits](limits.md) gives the numbers.

## A song that is missing

The Studio keeps one open song, in one browser, at one address.

Table: A song that is missing

| Cause | Remedy |
| --- | --- |
| Another song was opened over it. | Press Command-Z (Control-Z on Windows and Linux) before you reload the page. |
| The page is open in another browser, another profile or a private window. | Open the browser that you used before. |
| The address is different, or the installed app is open and not the browser. | Open the same address, or the browser page. |
| The site data of the browser was cleared. | Open a file or a picture that you saved. |
| The page was open in two tabs. | Keep one tab. The tab that changed the song last is the one that is kept. |

To move a song out of a browser where you found it:

1. Choose **SONG > Save > As a file (.json)**.
2. Go to the browser where you want the song.
3. Choose **SONG > Open > A file (.json)**.
   The browser asks for the file.
4. Choose the file.

## A file that does not open

Table: Messages about files, pictures and links

| Message | Cause | Remedy |
| --- | --- | --- |
| None. The open song stays. | The file is not a song of STELLATE, or it is damaged. | Choose a file whose name ends in `.s88.json`. |
| "Floppy decode failed", "Floppy import error" | The picture holds no song, or it was made smaller or compressed. | Use the original picture. |
| "Floppy export failed" | The song could not be put in a picture. | Save the song as a file. |
| "Share URL failed" | The link could not be made. | Save the song as a file and send the file. |
| "Invalid shared song URL", "Could not decode shared URL" | The link is not complete. | Copy the whole link again. |

## Samples that do not load

The samples and wave tables of STELLATE arrive after the page. Until then, the sounds that use them are silent, and the other sounds play.

To load them again:

1. Check that the computer is on the network.
2. Wait half a minute.
3. Play the song again.
4. If the sounds are still silent, reload the page.
   The browser asks for the files again.

Table: Messages about your own samples

| Message | Cause | Remedy |
| --- | --- | --- |
| "Failed to load sample" | The browser cannot read this kind of sound file. | Convert the file to WAV, then import it again. |
| "Could not import" and a name | The file is damaged, or it is not a sound. | Open the file in another program to check it. |

[Samples](samples.md) describes the import.

## A script that is refused

A script that has an error changes nothing in the song. The message gives the line, counted from the first line of the script.

This cell must fail. It names a command that does not exist.

```text wrong
song.speed value=120
```

```result
Line 1: NO COMMAND song.speed
```

Table: Messages of scripts and of the console

| Message | Cause | Remedy |
| --- | --- | --- |
| "Line N: NO COMMAND" and a name | The command does not exist, or this place does not have it. | Look for it in [the index of SPL](ref/index-spl.md). The console has [a smaller set](ref/ref-repl.md). |
| "Unknown command", with "Did you mean" | A word of the console is spelt wrong. | Type the word that the message gives. |
| "No notes parsed from" and your text | The text after `=` has a word that is no note. | Write notes as `c4 e g`, with `~` for a rest. |
| "The machine that runs this script did not start" | The browser was too busy or a file was missing. | Reload the page, then run the script again. |
| "The engine would not take this song" | The script made a song that is not valid. | Take out the last change and run the script again. |

To find the error in a long script:

1. Read the line that the message names.
2. Look also at the line before it, for a bracket or a quotation mark that is not closed.
3. If both look right, make the second half of the script comments.
4. Run the script again.
   If it now runs, the error is in the half that you took out.

[The errors of SPL](spl-errors.md) lists the messages of the language.

## MIDI that is not seen

The Studio has no control for a MIDI keyboard. The full machine has one, and it asks the browser for leave.

Table: MIDI that is not seen

| Cause | Remedy |
| --- | --- |
| The keyboard is used in the Studio. | Use [the full machine](midi.md) for MIDI. |
| The browser has no MIDI. The message is "No MIDI here". | Use Chrome, Edge or Firefox. |
| The browser was told to refuse MIDI. | Allow MIDI for this address in the settings of the browser, then reload the page. |
| Another program holds the keyboard. | Close the program, then connect the keyboard again. |

In the Studio, the piano keyboard at the foot of the window plays notes without MIDI. The keyboard button of the top bar shows it.

## Storage that is full

The browser gives each address a limited amount of storage. When it is full, a change can fail to be kept, and most changes give no message.

Table: Storage that is full

| Sign | Remedy |
| --- | --- |
| "Could not save the genre. Check browser storage." | Free some storage, then save the genre again. |
| A change is gone after the page is reloaded. | Save the song as a file after each session, and free some storage. |

To free storage and keep your work:

1. Save the open song as a file.
2. Save your other work as files, such as genres and scripts that you changed.
3. Free some space on the disk of the computer.
4. Reload the page.
5. If changes still do not stay, clear the site data of STELLATE in the settings of the browser.
   The Studio opens with the demo song.
6. Open your song from its file.

> **Warning:** Clearing the site data removes the open song, your own genres and your changes to the examples of this manual. Do steps 1 and 2 first.

## A page that does not start

Table: Messages at the start

| Message | Cause | Remedy |
| --- | --- | --- |
| "Starting Stellate 88…" stays | The network is slow, or a file did not arrive. | Wait a minute, then reload the page. |
| "Could not load" and a file | The network broke off. | Reload the page. |
| "Could not start Stellate 88" and a reason | The browser is too old, or it has blocked a part of the page. | Update the browser, or turn off its extensions for this address. |
| "Update ready. Reload to use it." | A new version has arrived. | Reload the page. The song is kept. |

## A control that does nothing

Table: Limits that stop a control

| Message | Cause | Remedy |
| --- | --- | --- |
| "Maximum", "Max" and a number | The song has as many tracks or effects as it can hold. | Remove one that you do not need. |
| "Every insert is taken. Remove one first" | The track has no free place for an effect. | Remove an effect, or use [a bus](mixing.md). |
| "Engine not ready" | The sound engine still starts. | Wait some seconds and try again. |
| None. A key types a letter. | A field has the keyboard. | Click outside the field. |

## Related topics

- [Setting up](setting-up.md) says what the browser needs and what it keeps.
- [Files](files.md) describes the ways to save a song.
- [Limits](limits.md) lists the largest number of each thing.
- [The errors of SPL](spl-errors.md) explains the messages of scripts.
