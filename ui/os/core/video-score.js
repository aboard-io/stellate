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
     "SOUND",
     "Beam",
     0,
     [
      "Raster",
      "Sound bend",
      "Stereo"
     ]
    ],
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
   "Light",
   "Two curtains",
   {
    "LOCK": 25,
    "RATE": 39,
    "WAVE": 66,
    "SYNC": 0,
    "FORM": 100,
    "FREQ": 63,
    "BEND": 0,
    "MODE": 67,
    "MIX": 100,
    "SOFT": 2,
    "CUT": 50,
    "GAIN": 0,
    "HUE": 49,
    "SLICES": 75
   },
   {
    "CUT": {
     "by": "SLOW",
     "deep": 46
    },
    "PHASE": {
     "by": "TRACK",
     "track": -1,
     "deep": 59
    }
   }
  ],
  [
   "Light",
   "Tide chart",
   {
    "LOCK": 75,
    "WAVE": 100,
    "RATE": 28,
    "DRIFT": 46,
    "SYNC": 100,
    "FREQ": 52,
    "MODE": 83,
    "CUT": 74,
    "SOFT": 3,
    "GAIN": 0,
    "INK": 51,
    "MIDDLE": 54,
    "LIGHT": 93,
    "PEAK": 11
   },
   {
    "CUT": {
     "by": "TRACK",
     "track": -1,
     "deep": -62
    }
   }
  ],
  [
   "Light",
   "Stained steps",
   {
    "LOCK": 0,
    "WAVE": 100,
    "RATE": 8,
    "SYNC": 25,
    "FREQ": 22,
    "BEND": 0,
    "MODE": 0,
    "MIX": 24,
    "SLICES": 100,
    "INK": 6,
    "MIDDLE": 23,
    "LIGHT": 45,
    "PEAK": 54,
    "GAIN": 0,
    "DRIFT": 51
   },
   {
    "HUE": {
     "by": "LEVEL",
     "deep": 63
    }
   }
  ],
  [
   "Light",
   "Night shutter",
   {
    "LOCK": 100,
    "WAVE": 66,
    "RATE": 42,
    "SYNC": 75,
    "FORM": 100,
    "FREQ": 33,
    "BEND": 0,
    "GATE": 100,
    "WIDTH": 87,
    "MODE": 17,
    "MIX": 100,
    "HUE": 22,
    "GAIN": 0
   },
   {
    "WIDTH": {
     "by": "TRACK",
     "track": -1,
     "deep": -75
    }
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
   "Echo",
   "Wind tunnel",
   {
    "LOCK": 0,
    "RATE": 2,
    "WAVE": 100,
    "SYNC": 25,
    "FORM": 66,
    "FREQ": 28,
    "MODE": 17,
    "BEND": 0,
    "MIX": 100,
    "GAIN": 100,
    "TURN": 46,
    "ZOOM": 73,
    "TINT": 60,
    "SLICES": 25,
    "CYCLE": 29,
    "CHROMA": 100
   },
   {
    "TURN": {
     "by": "TRACK",
     "track": -1,
     "deep": 23
    }
   }
  ],
  [
   "Echo",
   "Paper fans",
   {
    "LOCK": 100,
    "RATE": 30,
    "WAVE": 100,
    "SYNC": 0,
    "FORM": 66,
    "FREQ": 5,
    "BEND": 0,
    "MODE": 17,
    "MIX": 92,
    "GAIN": 94,
    "ZOOM": 30,
    "TURN": 63,
    "Y": 73,
    "TINT": 38,
    "NEG": 100
   },
   {
    "PHASE": {
     "by": "TRACK",
     "track": -1,
     "deep": 68
    }
   }
  ],
  [
   "Echo",
   "Pink rain",
   {
    "LOCK": 0,
    "RATE": 61,
    "WAVE": 33,
    "SYNC": 25,
    "FREQ": 48,
    "FORM": 33,
    "GATE": 100,
    "WIDTH": 83,
    "MODE": 17,
    "MIX": 100,
    "GAIN": 96,
    "ZOOM": 51,
    "TURN": 50,
    "X": 50,
    "Y": 42,
    "TINT": 49,
    "HUE": 81
   },
   {
    "BEND": {
     "by": "LEVEL",
     "deep": 66
    }
   }
  ],
  [
   "Echo",
   "Ice floes",
   {
    "LOCK": 75,
    "RATE": 21,
    "SYNC": 75,
    "FORM": 0,
    "FREQ": 40,
    "BEND": 0,
    "MODE": 50,
    "GAIN": 84,
    "TURN": 51,
    "ZOOM": 55,
    "X": 24,
    "TINT": 48,
    "INK": 49,
    "MIDDLE": 55,
    "LIGHT": 46,
    "PEAK": 52,
    "DRIFT": 49,
    "SLIP": 53
   },
   {
    "X": {
     "by": "TRACK",
     "track": -1,
     "deep": 58
    }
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
   "Trace",
   "Twin leads",
   {
    "SOUND": 100,
    "GAIN": 0,
    "GHOST": 28
   }
  ],
  [
   "Trace",
   "Sound pleats",
   {
    "SOUND": 50,
    "LINES": 72,
    "LOCK": 25,
    "WAVE": 100,
    "RATE": 18,
    "SYNC": 25,
    "FREQ": 9,
    "BEND": 0,
    "GAIN": 0,
    "SLICES": 25,
    "HUE": 29,
    "CYCLE": 16
   }
  ],
  [
   "Trace",
   "Falling comb",
   {
    "LINES": 100,
    "PINCH": 17,
    "LOCK": 0,
    "RATE": 55,
    "WAVE": 66,
    "SYNC": 25,
    "MODE": 17,
    "MIX": 100,
    "GAIN": 0,
    "LIFT": 5,
    "SLICES": 0
   },
   {
    "LIFT": {
     "by": "TRACK",
     "track": -1,
     "deep": 90
    }
   }
  ],
  [
   "Trace",
   "Sun dial",
   {
    "LINES": 45,
    "LOCK": 100,
    "RATE": 8,
    "WAVE": 66,
    "SYNC": 100,
    "FREQ": 47,
    "MODE": 17,
    "GAIN": 0,
    "TWIST": 9,
    "INK": 10,
    "MIDDLE": 13,
    "LIGHT": 8,
    "PEAK": 92
   },
   {
    "TWIST": {
     "by": "LEVEL",
     "deep": 66
    }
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
   "Slow roll",
   {
    "LOCK": 25,
    "RATE": 21,
    "WAVE": 66,
    "DRIFT": 50,
    "SYNC": 25,
    "FORM": 100,
    "FREQ": 10,
    "BEND": 0,
    "SLIP": 49,
    "MIX": 74,
    "SYNCLOSS": 4,
    "HUM": 80,
    "GAIN": 0,
    "CHROMA": 15
   },
   {
    "OFFSET": {
     "by": "TRACK",
     "track": -1,
     "deep": 45
    }
   }
  ],
  [
   "Interference",
   "Wire mesh",
   {
    "LOCK": 0,
    "RATE": 69,
    "WAVE": 66,
    "SYNC": 25,
    "FREQ": 70,
    "FORM": 66,
    "MODE": 33,
    "BEND": 2,
    "DRIFT": 51,
    "SLIP": 50,
    "TEAR": 15,
    "GAIN": 0,
    "PEAK": 64,
    "INK": 48
   },
   {
    "BEND": {
     "by": "LEVEL",
     "deep": 45
    }
   }
  ],
  [
   "Interference",
   "Loose spokes",
   {
    "LOCK": 100,
    "RATE": 76,
    "WAVE": 33,
    "SYNC": 100,
    "FREQ": 80,
    "FORM": 0,
    "MODE": 50,
    "BEND": 0,
    "DRIFT": 51,
    "SLIP": 49,
    "GAIN": 0,
    "SLICES": 25,
    "CYCLE": 35,
    "HUE": 33,
    "SYNCLOSS": 12,
    "GHOST": 78
   },
   {
    "OFFSET": {
     "by": "TRACK",
     "track": -1,
     "deep": 66
    }
   }
  ],
  [
   "Interference",
   "Side bands",
   {
    "LOCK": 50,
    "RATE": 18,
    "WAVE": 100,
    "SYNC": 0,
    "FREQ": 8,
    "GATE": 100,
    "WIDTH": 47,
    "BEND": 0,
    "MODE": 83,
    "CUT": 47,
    "SOFT": 1,
    "GAIN": 0,
    "SLICES": 75,
    "CHROMA": 49,
    "HUE": 88,
    "TEAR": 14
   },
   {
    "CUT": {
     "by": "LEVEL",
     "deep": 45
    }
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
  "across": "Across",
  "up": "Up",
  "another": "Another",
  "put": "Put in film",
  "placed": "Added to scene",
  "fill": "Fill window",
  "leave": "Leave full view",
  "picture": "Picture",
  "pick": "Choose",
  "undo": "Undo",
  "redo": "Redo",
  "reset": "Reset",
  "routeClose": "Close movement",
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
 },
 "vary": {
  "PHASE": 16,
  "OFFSET": 14,
  "BEND": 12,
  "MIX": 14,
  "HUE": 18,
  "TURN": 5,
  "ZOOM": 6,
  "LIFT": 9,
  "TWIST": 6,
  "SWING": 8,
  "HEAVE": 8,
  "CUT": 12,
  "GHOST": 10
 },
 "axes": [
  "BEND",
  "HUE"
 ]
};
})(window);
