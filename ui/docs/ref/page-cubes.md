# The CUBES page

<!-- reference -->

The machine has several cubes. A cube oscillator on SOUND holds waves. The harmony cube on CHORDS holds the 24 major and minor triads. The rhythm cube on NOTES holds drum bars. The sung vowels of VOICE are a cube too. Each is drawn the same way, and each works the same way.,To learn them, open STUDIOS and choose CUBES. Seven short steps take you from moving the point to driving a cube from the chip.

## Draw a path through a wave cube

To do this:

1. On SOUND, press EXPAND on an oscillator that plays a cube.
2. Press NEW under ITS PATH. A path starts where the point stands.
3. Click in the cube to add places. Drag a place to move it.
4. Play a note. The point walks your path.

## Learn the cubes step by step

To do this:

1. Open STUDIOS and choose CUBES.
2. Press SHOW ME to watch a step, or START to try it yourself.
3. Each step draws its cube in the view it is about. The dot on a tab marks it.

## Areas and controls

### A CUBE

SOUND, CUBE, CHORDS, NOTES, VOICE.

The dots of a cube are its corners. Each corner holds one thing. A wave cube might have four waves along X, four along Y and two along Z: thirty-two waves in all. FRAMES lays the corners out flat, so you can see each one.

### THE POINT

the bright dot in the cube.

The point is where the cube is read now. Drag it and the sound changes. Between corners you hear a blend of the nearest ones, more of the corner you are closer to. Its three values are like any setting: a route, a lane or an envelope can move them.

### A PATH

a line through the cube.

A path is a list of places and the time between them. The point walks it by itself with every note. A path has a loop point, where it goes round from, and a release point, where a held note waits. Click in the cube to add a place, drag one to move it, double-click to take it off.

See also: [`cube.path`](cmd-op.md#cube-path), [`cube.wander`](cmd-op.md#cube-wander).

### PLAYING A PATH

REC and RETRACE, at the top of a cube.

Arm REC, or hold Cmd, and drag the point: let go and what your hand did is a path, its timing kept, going round and round. RETRACE makes one of where the point has just been. Hold the point still to hear it. Drag empty space in WIRE to turn the cube; let go and it drifts to a stop. A double-click squares it on again.

See also: [`paths.record`](cmd-paths.md#paths-record), [`cube.rec`](cmd-op.md#cube-rec).

### LARGER

the square at the top right of a cube; on LO-RES, EXPAND beside it.

EXPAND, or Enter on a cube you last touched, lays the cube over the page large: WIRE to turn, SLICES to place the point, the RIBBON of its paths. Down the right a field for each direction, what is read, the page's settings and the PATHS. Shift drags at a tenth. The square, Escape or a click outside closes it. On LO-RES it fills the screen and BACK goes back; named places are a list to tap.

See also: [`cube.focus`](cmd-op.md#cube-focus).

### ON LO-RES

SOUND, CUBE, NOTES, MOD, CHIP on the small screen.

On LO-RES every cube is one screen: its slices under your finger, its named places as big buttons beside it (tap one to go there, hold it to add it to the path), REC and WANDER under them, and the sound's paths in a row below: tap one to walk it, tap it again to stop. MOD's PATHS view keeps the song's paths.

### THE PATHS

PATHS on CUBE and MOD.

Every path is kept in the song with a name and a colour. Drag one onto a cube and it walks it; lay it on several and they all walk it. Change it on any cube and it changes everywhere. MAKE gives a new path from the chosen one: mirrored, backwards, slid, stretched, late or snapped to the corners. KEEP puts a sound's own path in the list.

See also: [`paths.new`](cmd-paths.md#paths-new), [`paths.pick`](cmd-paths.md#paths-pick), [`paths.name`](cmd-paths.md#paths-name), [`paths.edit`](cmd-paths.md#paths-edit), [`paths.place`](cmd-paths.md#paths-place), [`paths.addPlace`](cmd-paths.md#paths-addplace), [`paths.delPlace`](cmd-paths.md#paths-delplace), [`paths.point`](cmd-paths.md#paths-point).

### A PATH'S CLOCK

under the chosen path.

BARS sets how long one round takes: 0 keeps the times as drawn. RATIO makes it faster or slower. RESET starts the path from its first place with every note; FREE lets a note pick it up where the last one left it, so it keeps travelling across the notes.

See also: [`paths.clock`](cmd-paths.md#paths-clock), [`paths.free`](cmd-paths.md#paths-free).

### MIX OR STEP

how a cube is read.

MIX blends the corners round the point. STEP plays only the nearest corner, so a sweep comes in jumps. Waves sound best mixed. Chords are always stepped: there is no chord halfway between two chords.

### WRAP

an axis that is a circle.

An axis can wrap. Then it has no ends: past the last corner comes the first again. The harmony cube wraps two of its axes, because thirds come round to where they started. TORUS shows a wrapped cube tiled, so you can see the edges join.

### THE ORIGIN

where the cube is moved to.

The origin moves the whole cube under the point. The point stays where it is and reads somewhere else. On the harmony cube the origin is the key: move HOME and every chord moves with it, which is a key change.

### THE VIEWS

the small button at the top right of a cube.

Five ways to look at the same cube. WIRE turns in space: drag empty space to turn it. SLICES shows three flat squares to drag the point in. FRAMES lays out every corner. RIBBON shows a path in time. TORUS appears when an axis wraps. Each cube remembers its view.

See also: [`cube.view`](cmd-op.md#cube-view).

### THE HARMONY CUBE

CHORDS, its CUBE view.

Major thirds go across, minor thirds go up, and major or minor is the depth. Every triad has one place. P, L and R keep two notes and move one. A fifth up or down keeps one. Your chords are a path through the cube, so a progression is a walk.

### THE RHYTHM CUBE

NOTES, RHYTHM.

Each place is a bar of one drum row. DENSITY is how many hits, SYNCOPATION how far they lean off the beat, TURN where the bar starts. Adding density keeps the hits already there, so a groove grows without falling apart.

### THE COLOUR CUBE

PAINT, PALETTE.

The drawing colour is a point in a cube: RED across, GREEN up, BLUE deep, 0 to 15 each. Its corners are black, the three colours, their mixes and white. Drag the point to mix the colour; one drag, one undo. The line through it is the gradient, the run of colours to the background colour: drag a place to change that colour, double-click one to even it out. MORE gives the three bars.

### THE FEEL OF A GENRE

DESIGN, GENRE, PARTS.

A genre is a place: TEMPO across, SWING up, DENSITY (drum hits a bar) deep. The stones are other genres, a line its tradition through the years. Drag the point to set the tempo and swing; along DENSITY its own drums lose their weakest hit or gain one, a hit a step. A path through the genres is a set list: click genres, or WANDER. The strip names the genre under the pointer.

### THE CHIP

CHIP, the CUBE registers.

A chip can set the point a tick at a time, with three registers: CUBE for X, CUBE Y and CUBE Z. A register jumps and never glides. Set the chip to STEPPED and every cube is read a frame at a time, like an old sound chip changing waves.
