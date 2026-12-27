# Video synth

Start with **Drum petals** on the Table. The snare bends the second oscillator. Select the console and choose **Open panel**. Press **Play**, then try **Pictures** and **Iris**. Raise **Return** and turn **Distance** slowly through the middle.

## Patch

Follow the pictures from left to right. Tap a **●** output, then a **◉** input further along. The input names its source. **Key** feeds the other side of the mixer. **Deflect** steers the beam. Feedback is the one path back.

The console in these Tables is clip `synth:2`. Choose it in Video or the Visual Lab, or type it into a monitor. A monitor can also take `film`, a clip name or `camera:3` when a camera occupies slot 3. Centre **Vertical hold** to steady the roll.

## Time

The song clock gives 25 frames a second. For each sample of the return we replay up to eight preceding frames from black. Every output, including the module views, eases between pictures six frames apart to limit rapid flashes. This softens fast motion. Film input uses the current scene before its final transition. A synth takes that scene without synth layers to avoid a loop.

## Commands

    tabletop.use preset="drum-petals"
    videosynth.preset slot=2 name="Iris"
    videosynth.set slot=2 key="TURN" value=54
    videosynth.patch slot=2 socket="Deflect" from="In"
    videosynth.move slot=2 key="LIFT" by="TRACK" track=-1 deep=45
    videosynth.source slot=3 key="clip" value="synth:2"
    videosynth.keep slot=2 name="Opening eye"
    film.put scene=0 thing={kind:"CLIP",clip:"synth:2"}

The two SPL files in `ui/video-synth` define the desk, words, pictures and Tables.
Run `node tools/video-synth.mjs` to remake the score, cases, Tables and contact sheet, then `node tools/table-things.mjs` to register them.
