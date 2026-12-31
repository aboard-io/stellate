# Video

<!-- guide -->

Video is the picture that goes with a song. It is made of scenes, which play one after another with the bars of the song.

## Purpose

Use the editor **Video** to give each part of a song a picture: words, shapes, photographs, clips and moving patterns. The video is saved with the song, and [exported](exporting.md#exporting-a-video) with its sound as a file. Every song has a video already. It is worked out from the song's parts, tempo and genre, so you can use it as it is or change it.

## VideoLab

1. Open *Light Wheel*, press **Play** and choose the **Wheel** track. The city lights fold into seven wedges. After eight beats the view cuts to the camera above the drum wheels. The rings and the title are on a second track. Mute **Rings** to see the camera on its own.
2. Choose **Add track** and **Video track**. In **Clips**, set **Beat** and choose a source. Press the current picture name to replace it with a photo, clip or Room camera. A **Scenes** clip plays the scene editor's film.
3. Drag the middle of a clip to move it or an end to trim it. Shift-drag the right end to stretch. Shift-drag the middle to copy. Alt-drag to slip. The left and right keys move a quarter beat. Hold Shift to trim or Alt to slip.
4. Set **Beat** inside the clip to split there. Overlap two clips and select the earlier one to crossfade. Warp points are pairs of timeline and source beats from the start, such as `[[2,1],[4,4]]`.
5. In **FX**, choose a preset or add up to eight stages. Drag a numbered stage to move it, or focus it and press Alt with Left or Right. Drag its colored handle on the picture. The colored line shows the range of motion. **Wet** mixes the result with the previous stage or an earlier numbered one.
6. In **Output**, move the layer up or down. Set its position, size, rotation, opacity and blend. The first track is the background. The shape applies to the whole movie.

### Signals and motion

Press a socket and choose a picture. **This track** plays its clips. Another track supplies its picture before effects. **Feedback** returns the last frame. Choose **Key** to cut a mask with the brightness of that source. Press the trash can to unplug it.

The header arrows step through presets. **Mix** blends the chain with its input. Compare previews the input without changing the song. The header power switch bypasses all stages together.

Drag an LFO, envelope or beat onto a control. Drag **Lane** to write automation. Press a chip to choose an audio track and a low, middle or high band before dragging Level, Band or Note. Set depth to zero to disconnect.

### Words, Lyrics, Paint and Motion

Select a Words clip or stage to open **Words** or **Lyrics**. Use a slash to start a new line. Try Chrome, Neon, Airbrush or Shadow. In Lyrics, choose a singer and show the pitch bars. The current syllable lights as the song plays. Turn on the microphone to compare your pitch with the notes.

Select a Paint clip, a drawing clip or a Paint stage. **Paint** opens the large drawing surface. Pick a tool in the strip and use the arrow for more settings. Drag to pick up a brush, then flip or turn it. Use Move to fly the brush through a series of frames. The palette sets the two inks and cycling ranges. Photo opens the disk and retouch tools. Keep writes the preview to the current frame.

**Motion** adds shapes, words and pictures to the same drawing. Select a lane, set the time and drag to place a key. Draw a path, pick an easing curve or choose a track and use Wait, Velocity or Pitch. Play to see the composite. The back arrow returns to the Lab.

Changes to the picture go into song undo. Use Undo Brush for pickups and brush changes. The selected tool and onion skin are working settings.

Choose **Words** for a title. Choose a singer’s track for lyrics or **Text** for your own words. Pick a face, a path and a bend. Letter and Word advance after each period in beats. Select a letter starting at zero and move its X or Y.

Choose **Paint** to draw on a sheet. Draw over the live image or switch it off. Add a frame, copy a pose and turn on onion skin to see the previous frame. Set the period in beats. A Paint stage and a clip such as `paint:0` can read the same sheet.

The last pass checks changes in light and saturated red across the picture and holds a frame when changes repeat too quickly. This cannot guarantee flash safety. Review a movie before sharing it.

## The editor Video

To open the editor **Video**, click the name of the song in the bar, and choose **Video**. It has the picture and a row of boxes. Drag the row to the side, or scroll it, to see all of them.

![The first row of the editor Video, in a wide window: 1 the picture, 2 the chosen scene, 3 how it comes in, 4 what is in it, 5 the chosen thing, 6 all scenes in order](img/video-tab.png)

![The second row of the editor Video: 1 the place of the chosen thing, 2 the start or the end of the scene, 3 the layers, 4 pictures to choose from](img/video-place.png)

Table: The boxes of the editor Video

| Box | Function |
| --- | --- |
| The picture | Shows the video at the playhead, or the chosen scene while the song is stopped. |
| **The film** | Sets the look, the first and last words, and the shape of the whole video. |
| The name of the scene | Says why the scene is as it is. Sets its length and how it comes in. Adds, copies and removes scenes. |
| **In this scene** | Lists the things in the scene. **On** hides one, and the cross takes it out. |
| The name of a thing | Sets how the chosen thing moves with the sound, and its own settings. |
| **Order** | Shows all the scenes. Click one to choose it. |
| **Where it is** | Sets the place, the size and the look of the chosen thing. |
| **Front to back** | Shows the four layers, and which thing covers which. |
| **Pictures** | Shows everything that you can add. |

The scenes can also stand over the tracks. [The row **Video**](timeline.md) has a block for each scene, as long as its bars. Drag its right edge to change its length.

After the last scene, the first plays again.

## Changing the whole video

To change every scene in **The film**:

1. Choose a look beside **Look**, such as **Machines** or *The open road*.
   Every scene gets other pictures, colors and letters. What you changed by hand stays.
2. Click **Other pictures** for the same look with other pictures in it.
3. Write the first words beside **Title**, and the last ones beside **Last words**.
   Both are the name of the song until you change them.
4. Choose **Upright** beside **Shape** for a phone, or **Square**.
   The pictures and the words fit themselves to it.

Table: What each part of a song gets

| Part | Picture |
| --- | --- |
| Intro | Quiet pictures that fade into one another, with the title. |
| Build | Cuts that come faster, and a window that opens as the filter of the song opens. |
| Drop or chorus | A flash, a new picture in each bar, and a jump with each kick. |
| Break | Calm pictures that fade into one another. |
| Verse | A picture for two bars. |
| Outro | The pictures of the intro. The last words land on a cut, and the picture stays until the last sound. |

## Adding a scene

To add a scene:

1. Open the song menu at the left of the bar and choose **Video**.
2. Click the scene in **Order** that the new one comes after.
3. Click **Add**.
   A scene of four bars appears, and it is the chosen one.
4. Click its number of bars beside **Bars**.
5. Click **More** in the box **Order**.
6. Write a name for the scene under **This scene**.

The arrows of the box **Order** move the scene earlier or later. **Behind it** sets the color behind everything in it.

## Adding a picture and words

To make a star that moves across a scene:

1. Click **Add something**.
   A menu shows the kinds of things.
2. Choose **Shapes**.
3. Choose *Star*.
   The star is in the scene, and a box with its name appears.
4. Drag the star in the box **Where it is** to the left side.
5. Click **At the end**.
   The box now sets where the star is at the end of the scene.
6. Drag the star to the right side.
   An arrow shows its way.
7. Click **Play** in the bar.

A line is around the chosen thing. The dot at its corner sets the size, and the dot over it turns it. With the picture in focus, the arrow keys move the thing, + and − size it, and `[` and `]` turn it. **Hold still** gives it the same place at the end as at the start.

For words, choose **Words** and then a kind. Write the words in the box with its name. **Lyrics** shows what the singer of the song sings.

A photograph of your own comes in with **Your own** in the box **Pictures**. **In its place** puts the next thing that you choose in place of the chosen one.

Table: Things for a scene

| Group | Things |
| --- | --- |
| **Loops** | The [pictures of the Library](pictures.md#the-pictures-in-the-library). |
| **Moving patterns** | Patterns that fill the screen, such as a road or stars. |
| **Clips**, **Photos** | Moving pictures and photographs. |
| **Words** | Your words, or the words of the song. |
| **Shapes** | Flat shapes such as a box, a ring, a star and a beam. |
| **The sound** | The sound of the song, as a line or as bars. |

**More** in the box **Where it is** has the rest: how the thing comes in and goes, its letters, its color and how it is drawn. **Hidden lines** draws a solid as wires with the back edges covered, **Four tones** shades it in four steps, and **Chrome** gives it bands of reflected light. [Controls](ref/ref-controls.md) lists them all.

## Changing how a scene comes in

To choose a change between two scenes:

1. Click the second of the two scenes in **Order**.
2. Click the button beside **Comes in by**.
   A menu shows the changes in groups, such as **Wipes** and **Shapes**.
3. Under **Shapes**, choose the clock hand wipe.
4. Click **More** in the box **Order**.
   The settings of the change are under **How it comes in**.
5. Drag **Beats** to set how long the change takes.
6. Click **Show it**.
   The change plays in the picture.

**Soft edge** and **Line** set the edge between the two pictures, and **Other way** turns the direction round. **Cut** changes at once and has no settings.

## Making a picture follow a track

To let a thing move with the notes of a track:

1. Click a thing under **In this scene**.
2. Choose a track under **Moves with**.
   Each note of the track makes the thing larger, and it falls back until the next note.
3. Click **Play** in the bar.

Choose **All the sound** to follow the loudness of the whole song. Under **How**, choose what changes, the size, the glow, the turning or the strength of the thing. A [script](#in-spl) can set the other ways in which a note moves a picture.

## Following the parts of the song

The video has one scene for each part of the song. A part that is moved, copied or made longer takes its picture with it, and a new part has one at once. A change of the length of a scene changes the song too.

What you change in a scene stays, whatever look the video has next. To go back to the scene as it was made, click **As it was made** in the box with its name.

A picture that you slowed, colored or gave an effect is yours too, and stays in the next look. To give its color and effects to the pictures of every scene, click **Same in every scene** in **Color** or **Effects**.

To make a whole build longer, open the menu of the part in the Song view and choose a length. The filter that opens over it is drawn out to the drop, and the pictures go on.

A video that a script puts in can have scenes of its own. **Follow the song’s parts** fits those scenes to the parts of the song.

## Watching the film

To watch the video with the song:

1. Click the start button in the bar.
2. Click **Play**.
   The scenes follow the song.
3. Double-click the picture in **Video**.
   It fills the screen, and the song goes on.
4. Press Escape to go back.

## Film and tape

Two places make pictures and sound for a video. **Visual Lab** is on the shelf **Studios** of the Library, and **Videotape** on the shelf **Room**.

Table: The studios for pictures

| Studio | What it does |
| --- | --- |
| [Visual Lab](#lab:visuals/in) | Takes one picture and changes it, step by step: scratches, slips, burns, tears, freezes and bends. |
| [Videotape](studios.md#tape-table) in the Room | A loop of tape has the sound and the picture, and both wear. Televisions show what the heads read. It needs a browser with WebGL 2. |

To make a scene in the **Visual Lab**:

1. Open **Visual Lab**.
2. Choose a picture. It can be a moving picture, a clip, a photo, a pattern, a drawn loop or a scene of the video.
3. Choose a look, or click **Add a step** and choose one.
   The steps are done one after the other. Each can be moved, switched off and taken out.
4. To let the music move a setting, click the curve beside it. Choose the sound, the beat, a track, an LFO or a line of automation.
5. Click **Put in the video**.

To scratch the film, open the step **Scratches** and draw on the picture.

To see what moves between two copies of a picture, add **Two strips**, and choose **Difference**. What is the same in both is black.

To change a scene later, choose its picture in the video and click **Visual Lab** under **Effects**. **Update the video** puts it back where it was.

[Radiophonic Workshop](#lab:radiophonic/in) has three tape decks for sounds. **Keep mix** keeps a sound that any deck can play. These sounds stay until you close the page, so use **Print WAV** to keep one on disk.

## In SPL

Use `video.track` to add a picture layer to the song. The first layer is at the back. The layer has an ID that stays the same when it moves.

### A camera clip

Run this in an empty song. It saves a twelve-beat clip from the camera in Room slot 3. The clip starts on beat 4. The last line puts a two-beat fade on each end.

```spl
video.track action="add" name="Room"
video.clip action="add" track=1 source="camera:3" at=4 length=12
video.clip action="fade" track=1 id=2 fadeIn=2 fadeOut=2
```

### A second layer

Run this after the camera clip. The new layer gets ID 3 and its words get ID 4. The words start four beats after the camera. The last line sets the size to a tenth of the height of the picture.

```spl
video.track action="add" name="Title"
video.clip action="add" track=3 source="words" at=8 length=4
video.set address="vid.lab.3.clip.4.words.text" value="After dark"
video.set address="vid.lab.3.clip.4.words.size" value=0.1
```

Read `song.videoLab.next` to find the next free ID. See [Video commands](ref/cmd-video.md#video-clip) for the edits a clip can take.

## Notes

- Composing a song from a genre or a motif makes scenes for that song, in place of the ones that are there.
- Undo takes back each change to a scene.
- The film export uses the same picture layers as the player at 25 frames per second.

## Related topics

- [Pictures](pictures.md): shapes that move and pictures made by a formula.
- [Picture programs](spl-pictures.md): every rule, node and setting.
- [Video commands](ref/cmd-video.md): layers, cues, titles and clips.
- [Follow along: One picture](play-mirror.md): a mark and its reflection.
