# First play

## Composer feedback, December 12

The project owner enjoyed making a piece and found it hard to keep the layout in mind. It was unclear how a small idea could grow, what a scene represented, how to add one or how to move material between scenes.

The Return now starts with two notes. It teaches the player to read down a column for the ensemble and across a row for one instrument. The middle leaves a voice out. The return gives it a new ending. Notes shows how far an edit reaches when there is space beside the pattern tools.

In Notes, Uses now offers three choices. Add Section captures four bars from the unmuted tracks. Use In shares the current pattern with another section. Copy Notes For lets one appearance change independently. The desktop and touch tests cover all three choices. We still need to see whether a new player finds Place on an unused pattern.

In Arrange, point at a pattern to see where else it plays. A white line marks the cell under the pointer. Amber lines mark the same notes elsewhere on that track. The guide lists which sections would change if you chose another pattern or Rest. On touch, the current pattern shows its use count and each choice says how many sections it affects.

Choose Edit Notes to work on the original while the song plays, or Copy Notes to give one appearance a different ending. In Uses, the first section listed takes you back to the cell you opened with Edit Notes.

Arrange now offers Edit Notes in an empty opening. The guide counts full loops and leftover steps at the selected track speed. Ask the player to predict where a 12-step pattern will end after three bars and after four. Copy Scene keeps the pattern shared. The guide then names the track and offers Copy Notes for the selected section. Check whether the player can predict the result before they press it.

After Edit Notes, Copy for Section makes a private version at the section you opened. On touch, tap Draw or the drum pattern name. Undo returns the editor to the shared notes even when another pattern is playing. Redo returns to the copy. Check whether the player can change one ending and find the opening again.

### Finding the next step

The Return is available from the Arrange and Notes chapters as well as Learn. The tutorial strip offers a shortcut when a step needs another page. In Arrange, amber marks the next control, heading or cell. Hovering a pattern shows where an edit will be heard.

The automated browser check followed the strip between pages, used the scene and cell menus, undid Copy Notes and returned from the opening to the ending. The [tutorial test](../tests/ui/help.js) checks that a note drawn in the opening cannot complete the ending step. During an independent session, watch whether the player notices the shortcut and can explain what will happen before choosing Copy Notes.

### Following the song by touch

In LO-RES, open More, Help, then Learn. Choose The Return. Tap the amber prompt for the relevant picker, section or pattern. Play, Stop and Undo stay available throughout. X leaves the song in place. The [touch test](../tests/ui/lores.js) follows all thirteen steps, reverses Copy Notes, restores a separate ending and opens Save As. It cancels before writing a file.

## Independent session still needed

Use a fresh profile. Record the build and display size. Give the player this invitation and let them choose where to start.

> Make a short piece you would like to hear again. Change something by ear. Give the piece a name, then find it again after restarting.

Record their first action, the first sound, any pauses or unexpected changes, what they saved and what they heard on reopening. Write down any help given. Afterward, ask them to bring the opening back with one small change. Before they edit, ask which parts they expect to change. Let them explain the difference in their own words.

Keep observations from an independent player separate from the owner's feedback and automated tests.
