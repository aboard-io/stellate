// Written by tools/video-synth.mjs
(function (/** @type {any} */ root) {
root.S88VideoScore = {
 "modules": [
  [
   "In",
   [
    [
     "SOURCE",
     "Input",
     0,
     [
      "Pattern",
      "Clip",
      "Film",
      "Picture",
      "Sound",
      "Words"
     ]
    ],
    [
     "LOCK",
     "Lock A",
     75,
     [
      "Line",
      "Field",
      "Free",
      "Radius",
      "Angle"
     ]
    ],
    [
     "WAVE",
     "Wave A",
     0,
     [
      "Sine",
      "Triangle",
      "Square",
      "Ramp"
     ]
    ],
    [
     "RATE",
     "Cycles A",
     22
    ],
    [
     "PHASE",
     "Phase A",
     0
    ],
    [
     "DRIFT",
     "Drift A",
     54
    ]
   ]
  ],
  [
   "Shape",
   [
    [
     "SYNC",
     "Lock B",
     100,
     [
      "Line",
      "Field",
      "Free",
      "Radius",
      "Angle"
     ]
    ],
    [
     "FORM",
     "Wave B",
     33,
     [
      "Sine",
      "Triangle",
      "Square",
      "Ramp"
     ]
    ],
    [
     "FREQ",
     "Cycles B",
     30
    ],
    [
     "OFFSET",
     "Phase B",
     0
    ],
    [
     "SLIP",
     "Drift B",
     52
    ],
    [
     "BEND",
     "Phase from in",
     18
    ],
    [
     "GATE",
     "Comparator",
     0
    ],
    [
     "WIDTH",
     "Threshold",
     53
    ]
   ]
  ],
  [
   "Mix",
   [
    [
     "MODE",
     "Combine",
     33,
     [
      "Add",
      "Multiply",
      "Difference",
      "XOR",
      "Wipe",
      "Light key",
      "Colour key"
     ]
    ],
    [
     "MIX",
     "Amount",
     86
    ],
    [
     "CUT",
     "Cut",
     50
    ],
    [
     "SOFT",
     "Soft edge",
     12
    ],
    [
     "KEY",
     "Key hue",
     40
    ]
   ]
  ],
  [
   "Colour",
   [
    [
     "SLICES",
     "Slices",
     50,
     [
      "Pass",
      "Carrier",
      "Four",
      "Eight",
      "Sixteen"
     ]
    ],
    [
     "HUE",
     "Phase",
     8
    ],
    [
     "CHROMA",
     "Saturation",
     89
    ],
    [
     "CYCLE",
     "Phase spread",
     55
    ],
    [
     "INK",
     "Shadows",
     63
    ],
    [
     "MIDDLE",
     "Low",
     86
    ],
    [
     "LIGHT",
     "High",
     47
    ],
    [
     "PEAK",
     "Whites",
     14
    ],
    [
     "NEG",
     "Negative",
     0
    ]
   ]
  ],
  [
   "Feedback",
   [
    [
     "GAIN",
     "Return",
     32
    ],
    [
     "ZOOM",
     "Distance",
     46
    ],
    [
     "TURN",
     "Turn",
     54
    ],
    [
     "X",
     "Across",
     50
    ],
    [
     "Y",
     "Down",
     50
    ],
    [
     "TINT",
     "Hue per trip",
     53
    ]
   ]
  ],
  [
   "Scan",
   [
    [
     "LINES",
     "Line spacing",
     0
    ],
    [
     "LIFT",
     "Lift by light",
     0
    ],
    [
     "TWIST",
     "Twist",
     50
    ],
    [
     "PINCH",
     "Squeeze",
     50
    ],
    [
     "SWING",
     "Signal to X",
     50
    ],
    [
     "HEAVE",
     "Signal to Y",
     50
    ]
   ]
  ],
  [
   "Out",
   [
    [
     "SYNCLOSS",
     "Lost sync",
     0
    ],
    [
     "TEAR",
     "Tearing",
     0
    ],
    [
     "GHOST",
     "Ghost",
     0
    ],
    [
     "HUM",
     "Hum bar",
     0
    ],
    [
     "DROP",
     "Dropout",
     0
    ],
    [
     "BLEED",
     "Colour bleed",
     0
    ],
    [
     "SLOW",
     "Slow wave 1",
     22
    ],
    [
     "SECOND",
     "Slow wave 2",
     39
    ]
   ]
  ]
 ],
 "caps": [
  "RATE",
  "PHASE",
  "FREQ",
  "BEND",
  "MIX",
  "HUE",
  "GAIN",
  "TURN",
  "LIFT",
  "TWIST",
  "TEAR",
  "BLEED"
 ],
 "tube": [
  [
   "BRIGHT",
   "Brightness",
   50
  ],
  [
   "CONTRAST",
   "Contrast",
   50
  ],
  [
   "HUE",
   "Hue",
   50
  ],
  [
   "HOLD",
   "Vertical hold",
   50
  ]
 ],
 "pictures": [
  [
   "Light",
   "Petal wheel",
   {}
  ],
  [
   "Light",
   "Lemon plaid",
   {
    "LOCK": 0,
    "SYNC": 25,
    "FORM": 100,
    "MODE": 17,
    "INK": 62,
    "MIDDLE": 49,
    "LIGHT": 18,
    "PEAK": 12,
    "BEND": 0,
    "GAIN": 0
   }
  ],
  [
   "Light",
   "Satin folds",
   {
    "LOCK": 25,
    "SYNC": 0,
    "BEND": 45,
    "FREQ": 8,
    "SLICES": 25,
    "CYCLE": 22,
    "HUE": 50,
    "TWIST": 61,
    "MIX": 62
   }
  ],
  [
   "Light",
   "Crossed ribbons",
   {
    "LOCK": 0,
    "WAVE": 33,
    "SYNC": 25,
    "FORM": 0,
    "MODE": 50,
    "BEND": 0,
    "TWIST": 35,
    "GAIN": 0,
    "NEG": 100
   }
  ],
  [
   "Light",
   "Half moon",
   {
    "RATE": 3,
    "SYNC": 0,
    "FREQ": 48,
    "MODE": 67,
    "CUT": 49,
    "MIX": 100,
    "INK": 68,
    "MIDDLE": 73,
    "LIGHT": 94,
    "PEAK": 6,
    "GAIN": 0
   }
  ],
  [
   "Light",
   "Spokes in fog",
   {
    "LOCK": 100,
    "RATE": 81,
    "SYNC": 75,
    "FREQ": 12,
    "MODE": 83,
    "SOFT": 50,
    "SLICES": 75,
    "HUE": 28,
    "GAIN": 5
   }
  ],
  [
   "Echo",
   "Green stairwell",
   {
    "LOCK": 0,
    "RATE": 4,
    "WAVE": 66,
    "SYNC": 25,
    "FREQ": 4,
    "MODE": 17,
    "MIX": 100,
    "BEND": 0,
    "GAIN": 93,
    "ZOOM": 27,
    "TURN": 53,
    "TINT": 49,
    "INK": 40,
    "MIDDLE": 34,
    "LIGHT": 40,
    "PEAK": 45
   }
  ],
  [
   "Echo",
   "Coral branches",
   {
    "RATE": 10,
    "SYNC": 100,
    "FREQ": 23,
    "FORM": 66,
    "MODE": 17,
    "MIX": 100,
    "GAIN": 84,
    "ZOOM": 64,
    "TURN": 61,
    "TINT": 46,
    "X": 55
   }
  ],
  [
   "Echo",
   "Iris",
   {
    "LOCK": 100,
    "RATE": 19,
    "SYNC": 75,
    "FREQ": 7,
    "MODE": 17,
    "MIX": 100,
    "GATE": 98,
    "WIDTH": 73,
    "GAIN": 86,
    "ZOOM": 38,
    "TURN": 57,
    "TINT": 56
   }
  ],
  [
   "Echo",
   "Copper coins",
   {
    "RATE": 5,
    "WAVE": 33,
    "SYNC": 75,
    "FREQ": 27,
    "MODE": 83,
    "GAIN": 74,
    "ZOOM": 46,
    "TURN": 50,
    "X": 66,
    "Y": 55,
    "TINT": 50,
    "SLICES": 25,
    "CYCLE": 9,
    "HUE": 2
   }
  ],
  [
   "Echo",
   "Door ajar",
   {
    "LOCK": 0,
    "RATE": 5,
    "WAVE": 100,
    "SYNC": 25,
    "FREQ": 11,
    "MODE": 33,
    "GAIN": 91,
    "ZOOM": 24,
    "TURN": 50,
    "TINT": 59,
    "BEND": 0
   }
  ],
  [
   "Echo",
   "Double helix",
   {
    "LOCK": 25,
    "RATE": 13,
    "SYNC": 0,
    "FREQ": 6,
    "BEND": 35,
    "MODE": 17,
    "GAIN": 78,
    "ZOOM": 57,
    "TURN": 72,
    "TINT": 43,
    "SLICES": 100
   }
  ],
  [
   "Trace",
   "Mountain range",
   {
    "LOCK": 25,
    "RATE": 8,
    "SYNC": 75,
    "FREQ": 12,
    "SLICES": 25,
    "CHROMA": 42,
    "LINES": 70,
    "LIFT": 61,
    "PINCH": 58,
    "GAIN": 0
   }
  ],
  [
   "Trace",
   "Spun glass",
   {
    "LOCK": 100,
    "RATE": 34,
    "MODE": 0,
    "SLICES": 25,
    "LINES": 58,
    "TWIST": 83,
    "PINCH": 35,
    "GAIN": 12,
    "SWING": 57
   }
  ],
  [
   "Trace",
   "Blue bowl",
   {
    "RATE": 9,
    "SYNC": 75,
    "FREQ": 4,
    "BEND": 0,
    "MODE": 17,
    "SLICES": 25,
    "HUE": 51,
    "CYCLE": 14,
    "LINES": 41,
    "LIFT": 74,
    "PINCH": 80,
    "GAIN": 0
   }
  ],
  [
   "Trace",
   "Seismograph",
   {
    "LOCK": 0,
    "RATE": 31,
    "SYNC": 50,
    "SLIP": 51,
    "FREQ": 13,
    "LINES": 85,
    "HEAVE": 62,
    "TWIST": 51,
    "GAIN": 0,
    "CHROMA": 0
   }
  ],
  [
   "Trace",
   "Knotted silk",
   {
    "LOCK": 0,
    "RATE": 14,
    "SYNC": 25,
    "FREQ": 15,
    "FORM": 0,
    "SWING": 80,
    "HEAVE": 61,
    "LINES": 29,
    "TWIST": 58,
    "GAIN": 15,
    "SLICES": 25
   }
  ],
  [
   "Trace",
   "Fish scales",
   {
    "LOCK": 75,
    "RATE": 31,
    "SYNC": 0,
    "FREQ": 31,
    "FORM": 33,
    "HEAVE": 68,
    "LIFT": 20,
    "LINES": 27,
    "GAIN": 0,
    "HUE": 36
   }
  ],
  [
   "Interference",
   "Two fences",
   {
    "LOCK": 0,
    "RATE": 83,
    "SYNC": 0,
    "FREQ": 81,
    "BEND": 0,
    "MODE": 33,
    "MIX": 100,
    "GAIN": 0,
    "CHROMA": 13,
    "GHOST": 51
   }
  ],
  [
   "Interference",
   "Slipping blinds",
   {
    "LOCK": 25,
    "WAVE": 100,
    "RATE": 16,
    "SYNC": 0,
    "FREQ": 5,
    "MODE": 0,
    "SYNCLOSS": 55,
    "TEAR": 52,
    "DROP": 25,
    "GAIN": 0
   }
  ],
  [
   "Interference",
   "Violet ghosts",
   {
    "LOCK": 0,
    "RATE": 17,
    "SYNC": 25,
    "FREQ": 7,
    "MODE": 50,
    "GHOST": 94,
    "HUM": 40,
    "BLEED": 84,
    "INK": 71,
    "MIDDLE": 79,
    "LIGHT": 87,
    "PEAK": 94
   }
  ],
  [
   "Interference",
   "Broken sun",
   {
    "RATE": 8,
    "SYNC": 100,
    "FREQ": 72,
    "MODE": 83,
    "GAIN": 0,
    "DROP": 79,
    "TEAR": 90,
    "HUE": 94,
    "BLEED": 60
   }
  ],
  [
   "Interference",
   "Ripple tank",
   {
    "LOCK": 75,
    "RATE": 54,
    "SYNC": 75,
    "FREQ": 49,
    "BEND": 9,
    "MODE": 33,
    "TURN": 50,
    "X": 59,
    "GAIN": 62,
    "HUM": 35,
    "SLICES": 25
   }
  ],
  [
   "Interference",
   "Rain on neon",
   {
    "LOCK": 50,
    "RATE": 45,
    "SYNC": 25,
    "FREQ": 37,
    "FORM": 66,
    "MODE": 17,
    "BEND": 0,
    "GAIN": 17,
    "TEAR": 34,
    "BLEED": 90,
    "DROP": 56,
    "HUE": 71
   }
  ]
 ],
 "sockets": {
  "Shape": "In",
  "Mix": "In",
  "Colour": "Mix",
  "Feedback": "Colour",
  "Scan": "Feedback",
  "Out": "Scan",
  "Key": "Shape",
  "Deflect": "Shape"
 },
 "words": {
  "lfo": "LFO",
  "nothing": "Nothing.",
  "panel": "Video synth",
  "watch": "Monitor",
  "close": "Close",
  "save": "Save",
  "name": "Patch name",
  "presets": "Pictures",
  "mine": "Mine",
  "route": "Move",
  "depth": "Depth",
  "off": "Still",
  "output": "Send",
  "wire": "Take from",
  "clip": "Clip name",
  "text": "Words",
  "message": "MOON",
  "photo": "Picture",
  "film": "Song film",
  "signal": "Sound",
  "track": "Notes",
  "level": "Level",
  "line": "Lane",
  "one": "Slow 1",
  "two": "Slow 2",
  "beat": "Beat",
  "bar": "Bar",
  "room": "Table track",
  "pitch": "Pitch",
  "key": "Key",
  "deflect": "Deflect",
  "live": "Play",
  "stop": "Stop",
  "error": "Check the connection",
  "set": "Set picture control",
  "patch": "Connect pictures",
  "move": "Move picture control",
  "source": "Choose picture",
  "preset": "Recall picture",
  "keep": "Keep picture",
  "open": "Open panel",
  "missing": "Choose a video synth or monitor on the Table",
  "invalid": "Check the slot, control and range"
 }
};
})(window);
