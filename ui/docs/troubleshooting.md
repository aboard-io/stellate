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
| A message says that a fault stopped something | [Sending a fault](#sending-a-fault) |

## No sound

Look first at the song while it plays. A red line moves over it, and the bar counts. When the line does not move, click **Play**.

Table: No sound, while the song plays

| Cause | Remedy |
| --- | --- |
| The computer is turned down, or plays through another device. | Set the volume and the output in the system's sound settings. |
| The browser has silenced the tab. | Open the menu of the tab and let it sound again. |
| An iPhone is on silent. | Turn the silent switch to ring. |
| The browser waits for a click. | Click in the page, then click **Play**. |
| The song is turned down. | Raise **Song level** in **Mix**. |
| A track is on solo. | Click each **S** that is in colour. |
| The track is silenced. | Click its **M**. |
| The track has no notes in this part. | Click **Add notes here** in the tab **Clip**. |
| The song has ended. | Click **Back to start** in the bar. |

To find the cause when the table does not help:

1. Choose **Save** in the menu of the song.
2. Load the page again.
3. Click **Play**.
4. If there is still no sound, open River from **Demo songs** in the Library.
5. Click **Play**.
   If River sounds, the fault is in your song. If it does not, try another browser.

## Sound that breaks up

The sound breaks up when the processor cannot finish its work in time.

To find what takes the time:

1. Play the part of the song that breaks up, with **Loop** on over its bars.
2. Click **M** on one track after another.
   When the sound is whole again, the last track that you silenced asks the most.

Table: Sound that breaks up

| Cause | Remedy |
| --- | --- |
| Other programs or pages use the processor. | Close them. |
| One track needs much of it, such as a sung voice or a model of an instrument. | Choose another sound for the track, or play fewer notes at once. |
| Many effects are on. | Turn off the ones that you do not hear. |
| A laptop saves its battery. | Connect it to power. |
| Wireless headphones play with gaps. | Use a cable, or the speakers. |
| The picture takes the time. | Leave the full-screen picture with Escape. |

If notes are cut short in a full passage and nothing clicks, the song has more notes at once than the engine is set to play. [Memory and the budget](memory.md#choosing-how-many-notes-sound-at-once) says what to do.

## A song that is missing

One song is open, in one browser, at one address.

Table: A song that is missing

| Cause | Remedy |
| --- | --- |
| Another song was opened over it. | Press Command-Z (Control-Z on Windows and Linux) before you load the page again. |
| You kept a copy. | Look in the Library, under **Songs** and **Yours**. |
| The page is open in another browser, another profile or a private window. | Open the browser that you used before. |
| The address is different, or the installed app is open and not the browser. | Open the same address, or the browser page. |
| The site data of the browser was cleared. | Open a disk that you saved. |
| The page was open in two tabs. | Keep one tab. The tab that changed the song last is the one that is kept. |

To move a song out of a browser where you found it:

1. Choose **Save as disk** in the menu of the song.
2. Go to the browser where you want the song.
3. Choose **Open a file** in the menu of the song.
   The browser asks for the file.
4. Choose the picture of the disk.

## A file that does not open

Table: Problems with files, disks and links

| What you see | Cause | Remedy |
| --- | --- | --- |
| "Stellate" and "read" with the name of the file | The file is damaged, or it is of another kind. | Open it in the program that made it, and save it again as MIDI or MusicXML. |
| "is too big to be notes" and a name | The file has more than 30 MB. | Check that it is a score and not a sound. |
| **Not quite the same** on the card | The file has something that STELLATE does not have. | Read the list. The notes are there. |
| A disk that does not open | The picture was made smaller or compressed. | Use the original picture. |
| "This song is too long for a link. Save it as a disk" | An address cannot hold the song. | Send a disk. |
| A link that opens another song | The link is not complete. | Copy the whole link again. |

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
Line 1: There is no command song.speed. Did you mean song.bpm?
```

Table: Messages of scripts and of the command line

| Message | Cause | Remedy |
| --- | --- | --- |
| "Line N: NO COMMAND" and a name | The command does not exist, or this place does not have it. | Look for it in [the index of SPL](ref/index-spl.md). The command line has [a smaller set](ref/ref-repl.md). |
| "Unknown command", with "Did you mean" | A word of the command line is spelt wrong. | Type the word that the message gives. |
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

A MIDI keyboard plays the chosen track when it is turned on in **Devices**.

To play from a MIDI keyboard:

1. Connect the keyboard to the computer.
2. Click the name of the track that it is to play.
3. Open **Devices** and press **More** in the box with the keys.
4. Turn on **MIDI keyboard**.
   The browser asks whether the page can use MIDI.
5. Allow it.

Some browsers have no MIDI. **Play from the keys** in the same tab plays the track from the letters of the computer's keyboard. [MIDI](midi.md) describes the rest.

## Storage that is full

The browser gives each address a limited amount of storage. When it is full, a change can fail to be kept.

Table: Storage that is full

| Sign | Remedy |
| --- | --- |
| A line that ends in "be kept:" and a reason | Free some storage, then keep the song again. |
| "Could not save the genre. Check browser storage." | Free some storage, then save the genre again. |
| A change is gone after the page is loaded again. | Save the song as a disk after each session, and free some storage. |

To free storage and keep your work:

1. Save the open song as a disk.
2. Open each of your copies, and save it as a disk too.
3. Free some space on the disk of the computer.
4. Load the page again.
5. If changes still do not stay, clear the site data of STELLATE in the settings of the browser.
   STELLATE opens on Learn and Compose.
6. Open your songs from their disks.

> **Warning:** Clearing the site data removes the open song, your copies, your own sounds and genres, and your changes to the examples of this manual. Do steps 1 and 2 first.

## A page that does not start

Table: Messages at the start

| Message | Cause | Remedy |
| --- | --- | --- |
| "Loading the instruments…" stays | The network is slow, or a file did not arrive. | Wait a minute, then load the page again. |
| "The page did not load" and a reason | The network broke off, the browser is too old, or it has blocked a part of the page. | Load the page again. If that does not help, update the browser, or turn off its extensions for this address. |
| "A newer Stellate is ready. Reload to use it" | A new version has arrived. | Load the page again. The song is kept. |

## A control that does nothing

Table: Limits that stop a control

| Sign | Cause | Remedy |
| --- | --- | --- |
| **Add a sound** adds nothing. | The song has as many tracks as it can hold. | Remove one that you do not need. |
| "Every insert is taken. Remove one first" | The track has no free place for an effect. | Remove an effect, or use [a group](mixing.md). |
| A button is pale. | The thing cannot be done now. | Hold the pointer over it to read why. |
| A key types a letter. | A field has the keyboard. | Click outside the field. |

## Sending a fault

A fault is a mistake of the program's own. The text of a fault says which part of the program broke, which commands you last used and which browser you use.

To send it with a comment:

1. Click **Feedback** and write what you did. The comment takes up to ten recent faults with it.

To send it yourself:

1. Open the [Script room](spl-tools.md#the-script-room).
2. Type `faults.copy` in the line for commands and press Enter.
3. Paste the text into a message.

The text contains no part of your song, no names and no passwords. The browser's own console shows the same text, where each fault begins with the word STELLATE.

## Related topics

- [Setting up](setting-up.md) says what the browser needs and what it keeps.
- [Files](files.md) describes the ways to save a song.
- [Limits](limits.md) lists the largest number of each thing.
- [The errors of SPL](spl-errors.md) explains the messages of scripts.
