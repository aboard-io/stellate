# Instrument catalog families, kinds, and track.instrument command strings.

# --- Families (13, in canonical order) ---

# The group names a collection of three-dimensional wavetables.
inst-wave-cube = { $group } wave cube
# General MIDI program number (1–128) and program name.
inst-gm-program = GM { $number }: { $name }

inst-fam-keyboards = Keyboards
inst-fam-guitars = Guitars and plucked strings
inst-fam-basses = Basses
inst-fam-strings = Bowed strings
inst-fam-woodwinds = Woodwinds
inst-fam-brass = Brass
inst-fam-organs = Free reeds and organs
inst-fam-mallets = Mallets and bells
inst-fam-drums = Drums and percussion
# Instrument family name for human singers, choirs, chant, and vocal synthesis.
inst-fam-voices = Voices
inst-fam-synths = Synthesizers
inst-fam-textures = Textures and sound effects
inst-fam-samples = Samples

# --- Kinds: Keyboards ---

inst-kind-acoustic-pianos = Acoustic pianos
inst-kind-electric-pianos = Electric pianos
inst-kind-harpsichords-clavs = Harpsichords and clavs
inst-kind-synth-tape-keys = Synth and tape keyboards

# --- Kinds: Guitars and plucked strings ---

inst-kind-acoustic-guitars = Acoustic guitars
inst-kind-electric-guitars = Electric guitars
inst-kind-lutes-folk = Lutes and folk strings
inst-kind-harps-zithers = Harps and zithers

# --- Kinds: Basses ---

inst-kind-plucked-basses = Acoustic and electric basses
inst-kind-synth-basses = Synth basses
inst-kind-acid-basses = Acid basses

# --- Kinds: Bowed strings ---

inst-kind-solo-strings = Solo orchestral strings
inst-kind-folk-fiddles = Fiddles and bowed lutes
inst-kind-string-sections = String sections
inst-kind-synth-strings = Synth strings

# --- Kinds: Woodwinds ---

inst-kind-flutes = Flutes and whistles
inst-kind-clarinets = Clarinets
inst-kind-double-reeds = Double reeds and bagpipes
inst-kind-saxophones = Saxophones

# --- Kinds: Brass ---

inst-kind-high-brass = Trumpets and high brass
inst-kind-low-brass = Horns, trombones, and tubas
inst-kind-brass-sections = Sections and synth brass

# --- Kinds: Free reeds and organs ---

inst-kind-pipe-reed-organs = Pipe and reed organs
inst-kind-electric-organs = Electric and tonewheel organs
inst-kind-free-reeds = Accordions and free reeds

# --- Kinds: Mallets and bells ---

inst-kind-barred-mallets = Barred mallets
inst-kind-bells-chimes = Bells and chimes
inst-kind-gongs-glass-plates = Gongs, glass, and steel
inst-kind-music-boxes-celestas = Music boxes and celestas

# --- Kinds: Drums and percussion ---

inst-kind-drum-machines = Drum machines
inst-kind-acoustic-kits = Acoustic drum kits
inst-kind-electronic-kits = Electronic and chip kits
inst-kind-single-drums = Single drums and cymbals
inst-kind-world-drums = World and tuned drums
inst-kind-hand-percussion = Hand percussion

# --- Kinds: Voices ---

# Instrument kind name for individual singing voices.
inst-kind-solo-voices = Solo voices
inst-lab-voice-about = Shape a sung vowel with the filter, drive and tuning, or give the singer lyrics.
# Comma-separated search terms for the singing voice controls.
inst-lab-voice-words = voice lab,singing voice,sung vowel,lyrics,vocal controls
inst-kind-choirs = Choirs
inst-kind-chant = Chant and early vocal
inst-kind-speech-mechanical = Speech and mechanical voices

# --- Kinds: Synthesizers ---

inst-kind-whole-synths = Whole-instrument synthesizers
inst-kind-character-racks = Character and polyphonic racks
inst-kind-modular-cabinets = Modular cabinets
inst-kind-wave-cubes = Wave cubes
inst-kind-leads-plucks = Leads, plucks, and stabs
# Instrument kind name for sustained polyphonic synthesizer pad sounds.
inst-kind-synth-pads = Synth pads
inst-kind-chip-synths = Chip synthesizers
inst-kind-song-studios = Song studios and machines

# --- Kinds: Textures and sound effects ---

inst-kind-drones = Drones
inst-kind-atmospheres = Atmospheres and textures
inst-kind-nature = Nature and creatures
inst-kind-machines = Machines and industrial
inst-kind-hits-sweeps = Hits, sweeps, and foley
inst-kind-room-curiosities = Room curiosities and optics

# --- Kinds: Samples ---

inst-kind-samplers = Samplers
inst-kind-synth-labs = Synth labs
inst-kind-sample-keys = Piano and keyboard samples
inst-kind-sample-strings = Guitar, bass, and string samples
inst-kind-sample-winds-brass = Woodwind and brass samples
inst-kind-sample-drums = Drum samples
inst-kind-sample-percussion = Percussion samples
inst-kind-sample-voices-synths = Voice and synth samples
inst-kind-sample-found = Found sounds and field recordings
inst-kind-saved-sounds = Saved sounds

# --- User-saved sound descriptions ---

inst-user-patch-about = Your own saved sound.
inst-user-kit-about = Your own saved drum kit.
inst-user-rack-about = Your own saved rack or studio preset.

# --- Command: track.instrument ---

cmd-track-instrument-label = Choose instrument
cmd-track-instrument-short = Instr
cmd-track-instrument-tip = Put any catalog instrument on a track while keeping its notes, effects, mixer, and sends.
cmd-track-instrument-why-no-track = Choose a track that exists in the song.
cmd-track-instrument-why-not-ready = The instrument catalog is not loaded yet.
cmd-track-instrument-why-no-id = Choose an instrument id from the catalog.
cmd-track-instrument-why-unknown = That instrument is not in the catalog.
cmd-track-instrument-why-bad-sound = That sound index is out of range for this instrument.
cmd-track-instrument-why-designs-full = The song already holds all 64 rack designs.
cmd-track-instrument-why-failed = Could not load that instrument onto the track.

cmd-track-instrument-clips = This track has audio clips, comps or recorded takes. Choose an empty track to keep your recordings.
cmd-track-instrument-lanes =
    { $n ->
        [one] 1 automation lane
       *[other] { $n } automation lanes
    }
cmd-track-instrument-knobs =
    { $n ->
        [one] 1 MIDI knob
       *[other] { $n } MIDI knobs
    }
# Changes made to individual drum pads that cannot follow the new sound.
cmd-track-instrument-pads = pad settings
cmd-track-instrument-plugins = hosted instrument settings
cmd-track-instrument-chip = chip macros
cmd-track-instrument-unmatched = { $items } had no match
