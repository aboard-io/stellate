// Generated from parts/look.js and the instrument's part list.
S88TableLook('ocarina', (() => {
'use strict';
const { stand, path, draw, motions, handles, wear, outlets, frames, play } = {
 "draw": [
  {
   "of": "firedClay",
   "at": [-8.8,5.5,0],
   "rings": [
    [0.01,0],
    [0.56,0],
    [1.52635,0.97778],
    [1.87959,1.95556],
    [2.12376,2.93333],
    [2.30341,3.91111],
    [2.43501,4.88889],
    [2.52666,5.86667],
    [2.58297,6.84444],
    [2.60679,7.82222],
    [2.6,8.8],
    [2.56382,9.77778],
    [2.4989,10.75556],
    [2.40532,11.73333],
    [2.28228,12.71111],
    [2.1276,13.68889],
    [1.93629,14.66667],
    [1.69662,15.64444],
    [1.3743,16.62222],
    [0.56,17.6],
    [0.01,17.6],
    [0.8243,16.62222],
    [1.14662,15.64444],
    [1.38629,14.66667],
    [1.5776,13.68889],
    [1.73228,12.71111],
    [1.85532,11.73333],
    [1.9489,10.75556],
    [2.01382,9.77778],
    [2.05,8.8],
    [2.05679,7.82222],
    [2.03297,6.84444],
    [1.97666,5.86667],
    [1.88501,4.88889],
    [1.75341,3.91111],
    [1.57376,2.93333],
    [1.32959,1.95556],
    [0.97635,0.97778],
    [0.01,0.55],
    [0.01,0.55]
   ],
   "axis": "x",
   "motion": null,
   "colour": null,
   "piece": -1
  },
  {
   "of": "firedClay",
   "at": [-0.6,5.25,5.45],
   "size": [2,0.3,6.3],
   "piece": 0
  },
  {
   "of": "firedClay",
   "at": [-1.45,5.5,5.45],
   "size": [0.3,0.2,6.3],
   "piece": 0
  },
  {
   "of": "firedClay",
   "at": [-0.6,5.75,5.45],
   "size": [2,0.3,6.3],
   "piece": 0
  },
  {
   "of": "firedClay",
   "at": [0.25,5.5,5.45],
   "size": [0.3,0.2,6.3],
   "piece": 0
  },
  {
   "of": "ebony",
   "at": [-0.6,5.9,2.9],
   "size": [0.9,0.06,0.7],
   "piece": 0
  },
  {
   "of": "ebony",
   "at": [0,14.4,2.07822],
   "rod": [0.3,0.18],
   "axis": "z",
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 1,
   "turn": -0.9773843811168246
  },
  {
   "of": "nickelSilver",
   "at": [0,15.28,1.97822],
   "rod": [0.11,1],
   "axis": "z",
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 1,
   "turn": -0.9773843811168246
  },
  {
   "of": "nickelSilver",
   "at": [0,15.28,2.27822],
   "rod": [0.15,0.2],
   "axis": "z",
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 1,
   "turn": -0.9773843811168246
  },
  {
   "of": "rubber",
   "at": [0,14.4,2.67822],
   "rod": [0.38,0.28],
   "axis": "z",
   "motion": {
    "channel": 1,
    "move": [0,0,-0.4]
   },
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 1,
   "turn": -0.9773843811168246
  },
  {
   "of": "nickelSilver",
   "at": [0,14.4,2.87822],
   "rod": [0.1,0.88],
   "axis": "y",
   "motion": {
    "channel": 1,
    "move": [0,0,-0.4]
   },
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 1,
   "turn": -0.9773843811168246
  },
  {
   "of": "ebony",
   "at": [0,12.7,2.33626],
   "rod": [0.33333,0.18],
   "axis": "z",
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 2,
   "turn": -0.9773843811168246
  },
  {
   "of": "nickelSilver",
   "at": [0,13.61333,2.23626],
   "rod": [0.11,1],
   "axis": "z",
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 2,
   "turn": -0.9773843811168246
  },
  {
   "of": "nickelSilver",
   "at": [0,13.61333,2.53626],
   "rod": [0.15,0.2],
   "axis": "z",
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 2,
   "turn": -0.9773843811168246
  },
  {
   "of": "rubber",
   "at": [0,12.7,2.93626],
   "rod": [0.41333,0.28],
   "axis": "z",
   "motion": {
    "channel": 2,
    "move": [0,0,-0.4]
   },
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 2,
   "turn": -0.9773843811168246
  },
  {
   "of": "nickelSilver",
   "at": [0,12.7,3.13626],
   "rod": [0.1,0.91333],
   "axis": "y",
   "motion": {
    "channel": 2,
    "move": [0,0,-0.4]
   },
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 2,
   "turn": -0.9773843811168246
  },
  {
   "of": "ebony",
   "at": [0,11,2.47203],
   "rod": [0.36667,0.18],
   "axis": "z",
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 3,
   "turn": -0.9773843811168246
  },
  {
   "of": "nickelSilver",
   "at": [0,11.94667,2.37203],
   "rod": [0.11,1],
   "axis": "z",
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 3,
   "turn": -0.9773843811168246
  },
  {
   "of": "nickelSilver",
   "at": [0,11.94667,2.67203],
   "rod": [0.15,0.2],
   "axis": "z",
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 3,
   "turn": -0.9773843811168246
  },
  {
   "of": "rubber",
   "at": [0,11,3.07203],
   "rod": [0.44667,0.28],
   "axis": "z",
   "motion": {
    "channel": 3,
    "move": [0,0,-0.4]
   },
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 3,
   "turn": -0.9773843811168246
  },
  {
   "of": "nickelSilver",
   "at": [0,11,3.27203],
   "rod": [0.1,0.94667],
   "axis": "y",
   "motion": {
    "channel": 3,
    "move": [0,0,-0.4]
   },
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 3,
   "turn": -0.9773843811168246
  },
  {
   "of": "ebony",
   "at": [0,9.3,2.50721],
   "rod": [0.4,0.18],
   "axis": "z",
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 4,
   "turn": -0.9773843811168246
  },
  {
   "of": "nickelSilver",
   "at": [0,10.28,2.40721],
   "rod": [0.11,1],
   "axis": "z",
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 4,
   "turn": -0.9773843811168246
  },
  {
   "of": "nickelSilver",
   "at": [0,10.28,2.70721],
   "rod": [0.15,0.2],
   "axis": "z",
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 4,
   "turn": -0.9773843811168246
  },
  {
   "of": "rubber",
   "at": [0,9.3,3.10721],
   "rod": [0.48,0.28],
   "axis": "z",
   "motion": {
    "channel": 4,
    "move": [0,0,-0.4]
   },
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 4,
   "turn": -0.9773843811168246
  },
  {
   "of": "nickelSilver",
   "at": [0,9.3,3.30721],
   "rod": [0.1,0.98],
   "axis": "y",
   "motion": {
    "channel": 4,
    "move": [0,0,-0.4]
   },
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 4,
   "turn": -0.9773843811168246
  },
  {
   "of": "ebony",
   "at": [0,7.6,2.45158],
   "rod": [0.45,0.18],
   "axis": "z",
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 5,
   "turn": -0.9773843811168246
  },
  {
   "of": "nickelSilver",
   "at": [0,8.63,2.35158],
   "rod": [0.11,1],
   "axis": "z",
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 5,
   "turn": -0.9773843811168246
  },
  {
   "of": "nickelSilver",
   "at": [0,8.63,2.65158],
   "rod": [0.15,0.2],
   "axis": "z",
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 5,
   "turn": -0.9773843811168246
  },
  {
   "of": "rubber",
   "at": [0,7.6,3.05158],
   "rod": [0.53,0.28],
   "axis": "z",
   "motion": {
    "channel": 5,
    "move": [0,0,-0.4]
   },
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 5,
   "turn": -0.9773843811168246
  },
  {
   "of": "nickelSilver",
   "at": [0,7.6,3.25158],
   "rod": [0.1,1.03],
   "axis": "y",
   "motion": {
    "channel": 5,
    "move": [0,0,-0.4]
   },
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 5,
   "turn": -0.9773843811168246
  },
  {
   "of": "ebony",
   "at": [0,5.9,2.30899],
   "rod": [0.4,0.18],
   "axis": "z",
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 6,
   "turn": -0.9773843811168246
  },
  {
   "of": "nickelSilver",
   "at": [0,6.88,2.20899],
   "rod": [0.11,1],
   "axis": "z",
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 6,
   "turn": -0.9773843811168246
  },
  {
   "of": "nickelSilver",
   "at": [0,6.88,2.50899],
   "rod": [0.15,0.2],
   "axis": "z",
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 6,
   "turn": -0.9773843811168246
  },
  {
   "of": "rubber",
   "at": [0,5.9,2.90899],
   "rod": [0.48,0.28],
   "axis": "z",
   "motion": {
    "channel": 6,
    "move": [0,0,-0.4]
   },
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 6,
   "turn": -0.9773843811168246
  },
  {
   "of": "nickelSilver",
   "at": [0,5.9,3.10899],
   "rod": [0.1,0.98],
   "axis": "y",
   "motion": {
    "channel": 6,
    "move": [0,0,-0.4]
   },
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 6,
   "turn": -0.9773843811168246
  },
  {
   "of": "ebony",
   "at": [0,4.2,2.07681],
   "rod": [0.35,0.18],
   "axis": "z",
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 7,
   "turn": -0.9773843811168246
  },
  {
   "of": "nickelSilver",
   "at": [0,5.13,1.97681],
   "rod": [0.11,1],
   "axis": "z",
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 7,
   "turn": -0.9773843811168246
  },
  {
   "of": "nickelSilver",
   "at": [0,5.13,2.27681],
   "rod": [0.15,0.2],
   "axis": "z",
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 7,
   "turn": -0.9773843811168246
  },
  {
   "of": "rubber",
   "at": [0,4.2,2.67681],
   "rod": [0.43,0.28],
   "axis": "z",
   "motion": {
    "channel": 7,
    "move": [0,0,-0.4]
   },
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 7,
   "turn": -0.9773843811168246
  },
  {
   "of": "nickelSilver",
   "at": [0,4.2,2.87681],
   "rod": [0.1,0.93],
   "axis": "y",
   "motion": {
    "channel": 7,
    "move": [0,0,-0.4]
   },
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 7,
   "turn": -0.9773843811168246
  },
  {
   "of": "ebony",
   "at": [0,2.5,1.7372],
   "rod": [0.3,0.18],
   "axis": "z",
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 8,
   "turn": -0.9773843811168246
  },
  {
   "of": "nickelSilver",
   "at": [0,3.38,1.6372],
   "rod": [0.11,1],
   "axis": "z",
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 8,
   "turn": -0.9773843811168246
  },
  {
   "of": "nickelSilver",
   "at": [0,3.38,1.9372],
   "rod": [0.15,0.2],
   "axis": "z",
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 8,
   "turn": -0.9773843811168246
  },
  {
   "of": "rubber",
   "at": [0,2.5,2.3372],
   "rod": [0.38,0.28],
   "axis": "z",
   "motion": {
    "channel": 8,
    "move": [0,0,-0.4]
   },
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 8,
   "turn": -0.9773843811168246
  },
  {
   "of": "nickelSilver",
   "at": [0,2.5,2.5372],
   "rod": [0.1,0.88],
   "axis": "y",
   "motion": {
    "channel": 8,
    "move": [0,0,-0.4]
   },
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 8,
   "turn": -0.9773843811168246
  },
  {
   "of": "ebony",
   "at": [0,12.5,2.35799],
   "rod": [0.5,0.18],
   "axis": "z",
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 9,
   "turn": -4.118977034706617
  },
  {
   "of": "nickelSilver",
   "at": [0,13.58,2.25799],
   "rod": [0.11,1],
   "axis": "z",
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 9,
   "turn": -4.118977034706617
  },
  {
   "of": "nickelSilver",
   "at": [0,13.58,2.55799],
   "rod": [0.15,0.2],
   "axis": "z",
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 9,
   "turn": -4.118977034706617
  },
  {
   "of": "rubber",
   "at": [0,12.5,2.95799],
   "rod": [0.58,0.28],
   "axis": "z",
   "motion": {
    "channel": 9,
    "move": [0,0,-0.4]
   },
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 9,
   "turn": -4.118977034706617
  },
  {
   "of": "nickelSilver",
   "at": [0,12.5,3.15799],
   "rod": [0.1,1.08],
   "axis": "y",
   "motion": {
    "channel": 9,
    "move": [0,0,-0.4]
   },
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 9,
   "turn": -4.118977034706617
  },
  {
   "of": "ebony",
   "at": [0,6.1,2.33028],
   "rod": [0.5,0.18],
   "axis": "z",
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 10,
   "turn": -4.118977034706617
  },
  {
   "of": "nickelSilver",
   "at": [0,7.18,2.23028],
   "rod": [0.11,1],
   "axis": "z",
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 10,
   "turn": -4.118977034706617
  },
  {
   "of": "nickelSilver",
   "at": [0,7.18,2.53028],
   "rod": [0.15,0.2],
   "axis": "z",
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 10,
   "turn": -4.118977034706617
  },
  {
   "of": "rubber",
   "at": [0,6.1,2.93028],
   "rod": [0.58,0.28],
   "axis": "z",
   "motion": {
    "channel": 10,
    "move": [0,0,-0.4]
   },
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 10,
   "turn": -4.118977034706617
  },
  {
   "of": "nickelSilver",
   "at": [0,6.1,3.13028],
   "rod": [0.1,1.08],
   "axis": "y",
   "motion": {
    "channel": 10,
    "move": [0,0,-0.4]
   },
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 10,
   "turn": -4.118977034706617
  },
  {
   "of": "ebony",
   "at": [0,12.4,2.36824],
   "rod": [0.2,0.18],
   "axis": "z",
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 11,
   "turn": -1.9198621771937625
  },
  {
   "of": "nickelSilver",
   "at": [0,13.18,2.26824],
   "rod": [0.11,1],
   "axis": "z",
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 11,
   "turn": -1.9198621771937625
  },
  {
   "of": "nickelSilver",
   "at": [0,13.18,2.56824],
   "rod": [0.15,0.2],
   "axis": "z",
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 11,
   "turn": -1.9198621771937625
  },
  {
   "of": "rubber",
   "at": [0,12.4,2.96824],
   "rod": [0.28,0.28],
   "axis": "z",
   "motion": {
    "channel": 11,
    "move": [0,0,-0.4]
   },
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 11,
   "turn": -1.9198621771937625
  },
  {
   "of": "nickelSilver",
   "at": [0,12.4,3.16824],
   "rod": [0.1,0.78],
   "axis": "y",
   "motion": {
    "channel": 11,
    "move": [0,0,-0.4]
   },
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 11,
   "turn": -1.9198621771937625
  },
  {
   "of": "ebony",
   "at": [0,7,2.41114],
   "rod": [0.15,0.18],
   "axis": "z",
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 12,
   "turn": -1.9198621771937625
  },
  {
   "of": "nickelSilver",
   "at": [0,7.73,2.31114],
   "rod": [0.11,1],
   "axis": "z",
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 12,
   "turn": -1.9198621771937625
  },
  {
   "of": "nickelSilver",
   "at": [0,7.73,2.61114],
   "rod": [0.15,0.2],
   "axis": "z",
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 12,
   "turn": -1.9198621771937625
  },
  {
   "of": "rubber",
   "at": [0,7,3.01114],
   "rod": [0.23,0.28],
   "axis": "z",
   "motion": {
    "channel": 12,
    "move": [0,0,-0.4]
   },
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 12,
   "turn": -1.9198621771937625
  },
  {
   "of": "nickelSilver",
   "at": [0,7,3.21114],
   "rod": [0.1,0.73],
   "axis": "y",
   "motion": {
    "channel": 12,
    "move": [0,0,-0.4]
   },
   "mount": {
    "x": 8.8,
    "y": 5.5,
    "tip": 1.5707963267948966
   },
   "piece": 12,
   "turn": -1.9198621771937625
  },
  {
   "of": "springSteel",
   "at": [0,0,-2.9966],
   "rings": [
    [0.01,0],
    [17.088622238688814,0],
    [17.088622238688814,0.6],
    [16.388622238688814,0.9],
    [3,1.45],
    [1.55,2.4],
    [0.01,2.4]
   ],
   "axis": "y",
   "holder": true,
   "piece": 0
  },
  {
   "of": "springSteel",
   "at": [0,0,-2.9966],
   "rod": [1,66.72],
   "axis": "y",
   "holder": true,
   "piece": 1
  },
  {
   "of": "springSteel",
   "at": [0,66.72,-2.9966],
   "rod": [0.8,72.28],
   "axis": "y",
   "holder": true,
   "piece": 1
  },
  {
   "of": "rubber",
   "at": [0,65.72,-2.9966],
   "rod": [1.24,2],
   "axis": "y",
   "holder": true,
   "piece": 1
  },
  {
   "of": "springSteel",
   "at": [0,139.5,-2.9966],
   "size": [4.3,1,1.6],
   "holder": true,
   "piece": 2
  },
  {
   "of": "rubber",
   "at": [0,140.5,-2.9966],
   "size": [4.3,1,1.6],
   "holder": true,
   "piece": 2
  }
 ],
 "motions": {},
 "handles": [],
 "wear": {
  "vessel": {
   "channel": 0,
   "note": 0,
   "loss": 1
  }
 },
 "outlets": [
  [-0.6,143.6,-0.6966]
 ],
 "frames": [
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1,8,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,8,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,7,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,6,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,9,1,10,1],
  [0,1,1,1,2,1,4,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1,8,1,9,1,10,1,11,1,12,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1,8,1,9,1,10,1,11,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1,8,1,9,1,10,1,12,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1,8,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,8,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,7,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,6,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,9,1,10,1],
  [0,1,1,1,2,1,4,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1,8,1,9,1,10,1,11,1,12,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1,8,1,9,1,10,1,11,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1,8,1,9,1,10,1,12,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1,8,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,8,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,7,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,6,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,9,1,10,1],
  [0,1,1,1,2,1,4,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1,8,1,9,1,10,1,11,1,12,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1,8,1,9,1,10,1,11,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1,8,1,9,1,10,1,12,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1,8,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,8,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,7,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,6,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,9,1,10,1],
  [0,1,1,1,2,1,4,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1,8,1,9,1,10,1,11,1,12,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1,8,1,9,1,10,1,11,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1,8,1,9,1,10,1,12,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1,8,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,8,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,7,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,6,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,9,1,10,1],
  [0,1,1,1,2,1,4,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1,8,1,9,1,10,1,11,1,12,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1,8,1,9,1,10,1,11,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1,8,1,9,1,10,1,12,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1,8,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,8,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,7,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,6,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,9,1,10,1],
  [0,1,1,1,2,1,4,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1,8,1,9,1,10,1,11,1,12,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1,8,1,9,1,10,1,11,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1,8,1,9,1,10,1,12,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1,8,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,8,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,7,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,6,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,9,1,10,1],
  [0,1,1,1,2,1,4,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,9,1,10,1],
  [0,1,1,1,3,1,9,1,10,1],
  [0,1,1,1,2,1,9,1,10,1],
  [0,1,1,1,9,1,10,1],
  [0,1,1,1,8,1,10,1],
  [0,1,1,1,10,1],
  [0,1,1,1,9,1],
  [0,1,1,1],
  [0,1],
  [0,1,1,1,2,1,3,1,4,1,6,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,9,1,10,1],
  [0,1,1,1,2,1,4,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,9,1,10,1],
  [0,1,1,1,3,1,9,1,10,1],
  [0,1,1,1,2,1,9,1,10,1],
  [0,1,1,1,9,1,10,1],
  [0,1,1,1,8,1,10,1],
  [0,1,1,1,10,1],
  [0,1,1,1,9,1],
  [0,1,1,1],
  [0,1],
  [0,1,1,1,2,1,3,1,4,1,6,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,9,1,10,1],
  [0,1,1,1,2,1,4,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,9,1,10,1],
  [0,1,1,1,3,1,9,1,10,1],
  [0,1,1,1,2,1,9,1,10,1],
  [0,1,1,1,9,1,10,1],
  [0,1,1,1,8,1,10,1],
  [0,1,1,1,10,1],
  [0,1,1,1,9,1],
  [0,1,1,1],
  [0,1],
  [0,1,1,1,2,1,3,1,4,1,6,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,9,1,10,1],
  [0,1,1,1,2,1,4,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,9,1,10,1],
  [0,1,1,1,3,1,9,1,10,1],
  [0,1,1,1,2,1,9,1,10,1],
  [0,1,1,1,9,1,10,1],
  [0,1,1,1,8,1,10,1],
  [0,1,1,1,10,1],
  [0,1,1,1,9,1],
  [0,1,1,1],
  [0,1],
  [0,1,1,1,2,1,3,1,4,1,6,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,9,1,10,1]
 ],
 "stand": {
  "type": "cradle",
  "pose": {
   "x": 0,
   "y": 138.1,
   "z": -2.9966049999999997,
   "tip": 0,
   "roll": 0
  },
  "centre": [0,143.63507,0],
  "span": [17.6,6.63213,11.20679]
 },
 "play": {
  "kind": "winds",
  "player": "winds",
  "wide": 2.4,
  "range": [69,89],
  "mouth": [0,146.62,0],
  "front": [0,0,1],
  "holes": [
   [
    -0.5,
    146.29,
    -1.18,
    0.6,
    0,
    0,
    4,
    null,
    0,
    -0.332,
    -0.224
   ],
   [
    1.2,
    146.25,
    -1.21,
    0.6,
    0,
    1,
    5,
    null,
    0,
    -0.332,
    -0.224
   ],
   [
    -2.2,
    146.26,
    -1.2,
    0.6,
    0,
    2,
    3,
    null,
    0,
    -0.332,
    -0.224
   ],
   [
    2.9,
    146.13,
    -1.29,
    0.6,
    0,
    3,
    6,
    null,
    0,
    -0.332,
    -0.224
   ],
   [
    -3.9,
    146.15,
    -1.28,
    0.6,
    0,
    4,
    2,
    null,
    0,
    -0.332,
    -0.224
   ],
   [
    1.8,
    146.56,
    -4.07,
    0.6,
    0,
    4,
    12,
    null,
    0,
    -0.376,
    0.137
   ],
   [
    4.6,
    145.94,
    -1.42,
    0.6,
    1,
    0,
    7,
    null,
    0,
    -0.332,
    -0.224
   ],
   [
    -3.6,
    146.52,
    -4.06,
    0.6,
    1,
    1,
    11,
    null,
    0,
    -0.376,
    0.137
   ],
   [
    -5.6,
    145.94,
    -1.42,
    0.6,
    1,
    2,
    1,
    null,
    0,
    -0.332,
    -0.224
   ],
   [
    6.3,
    145.65,
    -1.61,
    0.6,
    1,
    3,
    8,
    null,
    0,
    -0.332,
    -0.224
   ],
   [
    2.7,
    141.05,
    -4.71,
    0.6,
    1,
    4,
    10,
    null,
    0,
    0.332,
    0.224
   ],
   [
    -3.7,
    141.03,
    -4.73,
    0.6,
    1,
    4,
    9,
    null,
    0,
    0.332,
    0.224
   ]
  ]
 }
};
const half = Math.PI / 2;
const pinch = Object.values(wear || {}).find(q => q.count);
const bell = path?.at(-1).slice(0, 3);
const motion = key => typeof key === 'object' ? key : motions[key];

const running = t => !t.still && !t.detached?.(0) && !(t.told[2] >= 3);
function value(t, m) {
  if (m.rpm) return !running(t) ? 0 : (t.secs * m.rpm / 60) % 1;
  if (m.centre) {
    if (t.told.length) return (t.action ? t.told[m.told] : t.eased(m.told)) || 0;
    const v = t.v(m.dial);
    return Math.min(1, 8 * Math.abs(v)) * (.5 + .5 * v);
  }
  const live = m.channel != null ? t.more(m.channel) :
    m.raw || (t.action && m.threshold != null) ? t.told[m.told] : m.told != null ? t.eased(m.told) : 0;
  if (m.osc) {
    const dial = m.dial ? (t.v(m.dial) - (m.rest || 0)) * m.factor : 0;
    if (m.min != null && live < m.min) return (m.bias || 0) + dial;
    const hz = m.osc * (m.pitch && t.told[0] ? 2 ** ((t.told[0] - 60) / 12) : 1);
    if (m.wave === 'spin') {
      if (!running(t)) return dial;
      if (live > 0) return (t.told.length ? (t.secs * hz) % 1 : live * .25) + dial;
      return (m.restSpin ? (t.secs * m.restSpin) % 1 : 0) + dial;
    }
    if (!(live > 0)) return (m.bias || 0) + dial;
    const ph = (t.still ? 0 : t.secs * 2 * Math.PI * hz) + (m.phase || 0);
    const w = m.wave === 'pulse' ? .5 + .5 * Math.cos(ph) : Math.cos(ph);
    return (m.bias || 0) + live * (m.gain ?? 1) * w + dial;
  }
  if (m.threshold != null) return (m.bias || 0) + (live >= m.threshold ? 1 : 0);
  return (m.bias || 0) + (live || 0) * (m.gain ?? 1) +
    (m.dial ? (t.v(m.dial) - (m.rest || 0)) * m.factor : 0);
}

function pose(t, at, m) {
  if (!m) return at;
  if (Array.isArray(m)) return m.reduceRight((p, one) => pose(t, p, motion(one)), at);
  const translate = p => m.vector == null ? p : p.map((x, i) => x + t.more(m.vector + i));
  if (!m.pivot && m.vector != null) return translate(at);
  const u = value(t, m);
  if (m.pivot) {
    const [x, y, z] = at.map((v, i) => v - m.pivot[i]);
    // Same order and handedness as K.turn * K.tip * K.roll.
    const rotate = (a, b, angle = 0) => {
      const c = Math.cos(u * angle), s = Math.sin(u * angle);
      return [c*a - s*b, s*a + c*b];
    };
    const [up, near] = rotate(y, z, m.roll);
    const [across, height] = rotate(x, up, m.tip);
    const [left, depth] = rotate(across, near, m.turn);
    return translate([left, height, depth].map((v, i) => v + m.pivot[i]));
  }
  return at.map((v, i) => v + (m.move?.[i] || 0) * u);
}

function along(f) {
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    if (b[3] >= f) return a.slice(0, 3).map((v, k) =>
      v + (b[k] - v) * (f - a[3]) / (b[3] - a[3]));
  }
  return bell;
}
function dents(t) {
  if (!pinch) return [];
  const list = t.lies.map(([, depth, at]) => [at / 100, depth]);
  for (let i = pinch.slot; i < pinch.slot + 2 * pinch.count; i += 2)
    if (t.told[i + 1]) list.push([t.told[i], t.told[i + 1]]);
  return list;
}

// Only damaged meshes need intermediate rings on their straight runs.
function divide(rows, spacing) {
  const out = [rows[0]];
  for (let i = 1; i < rows.length; ++i) {
    const a = rows[i-1], b = rows[i];
    const n = Math.max(1, Math.ceil(Math.hypot(...b.map((v,k) => v-a[k])) / spacing));
    for (let j = 1; j <= n; ++j) out.push(b.map((v,k) => a[k]+(v-a[k])*j/n));
  }
  return out;
}

// A wide part shows its corners first: its sides go by its radius in cm.
const round = (r, least) => Math.max(least, r > 12 ? 36 : r > 5 ? 28 : r > 2 ? 16 : 0);
function shape(K, q, fine, damaged = false, tiny = false) {
  if (q.undercut) {
    // Extrude the milled side profile across the bar. Keep flat ends for
    // the suspension cord and a level striking face along the whole length.
    const [w,h,l] = q.size, mesh = { v:[], i:[] };
    const quad = (a,b,c,d) => {
      const u = b.map((x,i) => x-a[i]), v = d.map((x,i) => x-a[i]);
      const n = u.map((_,i) => u[(i+1)%3]*v[(i+2)%3]-v[(i+1)%3]*u[(i+2)%3]);
      const norm = Math.hypot(...n), j = mesh.v.length/8;
      for (const p of [a,b,c,d]) mesh.v.push(...p,...n.map(x => x/norm),p[0],p[2]);
      mesh.i.push(j,j+1,j+2,j,j+2,j+3);
    };
    const count = fine ? 16 : 6;
    const stations = [-.5,...Array.from({length:count+1},(_,i) => .54*(i/count-.5)),.5];
    let prev;
    for (const t of stations) {
      const y = h*(q.undercut*Math.max(0,1-(t/.27)**2)-.5), z = l*t;
      const row = [[-w/2,y,z],[w/2,y,z],[w/2,h/2,z],[-w/2,h/2,z]];
      if (!prev) quad(row[3],row[2],row[1],row[0]);
      else for (let i=0;i<4;i++) quad(prev[i],prev[(i+1)%4],row[(i+1)%4],row[i]);
      prev = row;
    }
    quad(...prev);
    return mesh;
  }
  if (q.arch) {
    // Split each half of a plate at the edges of the sound hole.
    const mesh = { v: [], i: [] }, n = fine ? 10 : 4;
    for (const side of [-1, 1]) for (const inner of [false, true]) {
      if (inner && !q.arch.some(row => row[3])) continue;
      q.arch.forEach(([x, w, height, lo = 0, hi = 0], i) => {
        const rise = q.side * height;
        const start = inner ? 0 : hi, end = inner ? lo : w;
        for (let j = 0; j <= n; j++) {
          const z = side * (start + (end-start)*j/n), u = z/w;
          const slope = 2 * rise * u / w, scale = q.side / Math.hypot(1, slope);
          const a = mesh.v.length/8;
          mesh.v.push(x, rise * (1 - u*u), z, 0, scale, scale*slope, x, z);
          if (i && j) {
            const b = a - n - 1;
            const face = [a, b, b-1, a, b-1, a-1];
            mesh.i.push(...(side === q.side ? face.reverse() : face));
          }
        }
      });
    }
    return mesh;
  }
  if (q.holder && q.size && !fine) return K.box(...q.size);
  if (q.size) return K.box(...q.size, Math.min(.15, ...q.size.map(v => v / 4)));
  if (q.line) {
    const keep = (_, i) => q.depth || fine || !i || i % (tiny ? 4 : 2) === 1 || i === q.line.length - 1;
    const points = q.line.filter(keep), radii = q.radii?.filter(keep);
    // Sweep the outboard loop in its own plane. The fixed normal in
    // K.tube would otherwise be parallel to both of its straight legs.
    const side = points.every(p => p[0] === points[0][0]);
    const line = side ? points.map(([x,y,z]) => [z,y,-x]) : points;
    const sides = fine ? 16 : 6;
    const run = damaged && !radii ? divide(line, .7) : line;
    const mesh = K.tube(run, q.radius, sides);
    if (q.depth) {
      for (let i = 1; i < mesh.v.length; i += 8) mesh.v[i] =
        run[0][1] + (mesh.v[i] - run[0][1]) * q.depth / (2*q.radius);
    }
    if (radii) {
      for (let i = 0; i < run.length; i++) {
        const scale = radii[i] / q.radius;
        for (let j = 0; j <= sides; j++) for (let k = 0; k < 3; k++) {
          const index = ((sides + 1) * i + j) * 8 + k;
          mesh.v[index] = run[i][k] + (mesh.v[index] - run[i][k]) * scale;
        }
      }
      mesh.v.length = run.length * (sides + 1) * 8;
    } else if (q.inlet) {
      let d = 0;
      const lengths = run.map((p, i) => {
        if (i) d += Math.hypot(...p.map((v, k) => v - run[i-1][k]));
        return d;
      });
      for (let i = 0; i < run.length; i++) {
        const scale = 1 + (q.inlet / q.radius - 1) * (1 - lengths[i] / d);
        for (let j = 0; j <= sides; j++) for (let k = 0; k < 3; k++) {
          const index = ((sides + 1) * i + j) * 8 + k;
          mesh.v[index] = run[i][k] + (mesh.v[index] - run[i][k]) * scale;
        }
      }
    }
    mesh.i.length -= 6 * sides;
    return side ? K.join([mesh, K.turn(half)]) : mesh;
  }
  if (q.rings) {
    const n = q.rings.length;
    const rings = q.rings.filter((_, i) => {
      if (fine || i === 0 || i === n - 1) return true;
      if (n < 20) return !tiny || i % 3 === 2;
      return i % (tiny ? 8 : 6) === 0 || Math.abs(i - (n-1)/2) < 3;
    });
    const mesh = K.lathe(damaged ? divide(rings, .7) : rings, fine ? 40 :
      round(Math.max(...rings.map(p => p[0])), tiny ? 8 : q.holder ? 6 : 12));
    // A raised field follows the same paraboloid as its backing sheet.
    if (q.curvature) {
      const [x,,z] = q.at, v = mesh.v;
      for (let i=0;i<v.length;i+=8) {
        const a = x+v[i], b = z+v[i+2];
        v[i+1] += q.curvature*(a*a+b*b-x*x-z*z);
        v[i+3] -= 2*q.curvature*a*v[i+4];
        v[i+5] -= 2*q.curvature*b*v[i+4];
        const len = Math.hypot(v[i+3],v[i+4],v[i+5]) || 1;
        for (let j=3;j<=5;j++) v[i+j] /= len;
      }
    }
    return mesh;
  }
  const [r, h] = q.rod, e = Math.min(.07, r / 4, h / 4);
  if (!fine) {
    const wall = [[r, 0], [r, h]];
    if (q.colour || r > 1) wall.push([.001, h]);
    if (r > 2) wall.unshift([.001, 0]);
    return K.lathe(wall, round(r, tiny ? 5 : 6));
  }
  return K.lathe([[.001, 0], [r-e, 0], [r, e],
    [r, h-e], [r-e, h], [.001, h]], round(r, r < .6 ? 10 : 18));
}

// The same outer transform carries the action and each detached member.
// The holder has its own bit mask in form 1.
function render(P, t, bits, holder = false) {
  if (stand && bits == null) {
    pieces(P, t, undefined, true);
    P.in(stand.pose, () => pieces(P, t, t.detached?.(0) ? 0 : undefined, false));
    return;
  }
  if (stand && !holder) P.in(stand.pose, () => pieces(P, t, bits, false));
  else pieces(P, t, bits, holder);
}
function pieces(P, t, bits, holder) {
  if (holder && bits == null && t.detached?.(1)) return;
  if (frames && !t.channels && t.told.length) {
    const row = frames[t.told[0]] || [], channels = [];
    for (let i = 0; i < row.length; i += 2) channels[row[i]] = row[i+1] * t.told[1];
    t = { ...t, more: i => channels[i] || 0 };
  }
  const fine = t.px > 7, tiny = t.px < 2.5;
  const damage = dents(t);
  draw.forEach((q, i) => {
    if (!!q.holder !== holder) return;
    // Below 150 pixels, omit the narrow collars, stops and washers.
    if (holder && !fine && q.rod?.[1] === 2) return;
    if (!holder && tiny && q.rod && !q.colour && q.rod[1] < 1.3 && q.rod[0] < 2) return;
    if (bits === 0 ? q.piece >= 0 : bits != null && (q.piece < 0 || !(bits >> q.piece & 1))) return;
    const chain = Array.isArray(q.motion) ? q.motion.map(motion) : null;
    const m = chain ? null : motion(q.motion);
    const [x, y, z] = chain ? q.at : pose(t, q.at, m), pos = { x, y, z };
    if (q.axis === 'x') pos.tip = -half + (q.angle || 0);
    if (q.axis === 'z') pos.roll = half;
    if (q.axis === 'y' && q.angle) pos.roll = q.angle;
    if (m) {
      const u = value(t, m);

      if (m.scale) pos.size = m.scale.map(v => 1 + v * u);
      if (q.stretch) pos.size = [1, 1 - m.move[1] * u / q.rod[1], 1];
    }
    if (q.glow) {
      const g = Math.max(0, Math.min(1, value(t, motion(q.glow))));
      if (g > .005) pos.glow = g;
    }
    let name = (fine ? 'near' : tiny ? 'tiny' : 'far') + i;
    if (!holder && damage.length && (q.line || q.rings) && !m?.scale) {
      for (const [at, depth] of damage)
        name += '/' + Math.round(at * 200) + '/' + Math.round(depth / 5);
    }
    const wrap = (list, fn) => {
      if (!list.length) return fn();
      const step = list[0], rest = list.slice(1), u = value(t, step);
      const dx = (step.move?.[0] || 0) * u, dy = (step.move?.[1] || 0) * u, dz = (step.move?.[2] || 0) * u;
      if (step.pivot) {
        const [px, py, pz] = step.pivot;
        P.in({ x: px + dx, y: py + dy, z: pz + dz, turn: (step.turn || 0) * u, tip: (step.tip || 0) * u, roll: (step.roll || 0) * u },
          () => P.in({ x: -px, y: -py, z: -pz }, () => wrap(rest, fn)));
      } else if (dx || dy || dz) {
        P.in({ x: dx, y: dy, z: dz }, () => wrap(rest, fn));
      } else wrap(rest, fn);
    };
    const part = () => {
      if (chain) return wrap(chain, () => P.part(name, q.of, q.colour, pos));
      if (!m?.roll && !m?.turn && !m?.tip) return P.part(name, q.of, q.colour, pos);
      const u = value(t, m);
      P.in({ x, y, z, roll: u*m.roll || 0, turn: u*m.turn || 0, tip: u*m.tip || 0 },
        () => P.part(name, q.of, q.colour, { ...pos, x: 0, y: 0, z: 0 }));
    };
    const place = () => {
      if (q.turn || q.offset) P.in({ x: q.offset || 0, turn: q.turn || 0 }, part);
      else part();
    };
    if (q.mount) P.in(q.mount, place);
    else place();
  });
  if (!holder && bits == null) {
    for (const h of handles) if (h.shape) {
      const [x, y, z] = pose(t, h.at, motion(h.motion));
      P.part(h.shape, 'rubber', 'blue', { x, y, z });
    }
    if (!path) return;
    for (const [, depth, at] of t.lies) {
      const [x, y, z] = along(at / 100);
      P.part('mark', 'rubber', 'blue', { x, y, z, size: 1 + depth / 200 });
    }
  }
}

return {
  ends: { out: outlets },
  frames,
  ...(play && typeof S88TablePlayMap !== 'undefined' ? S88TablePlayMap.bind(play) : play ? { play } : {}),
  members: true, // use the actual detached members, including the thin bell
  shapes(K) {
    const list = { pull: K.box(1.9, 2.6, 2, .32), mark: K.box(1, 1.8, 1.8, .2) };
    draw.forEach((q, i) => { list['far' + i] = shape(K, q, false); });
    return list;
  },
  more(K, name) {
    const [id, ...marks] = name.split('/');
    const q = draw[+id.replace(/^\D+/, '')];
    const mesh = shape(K, q, id.startsWith('near'), marks.length > 0, id.startsWith('tiny'));
    if (!marks.length) return mesh;
    // Subdivide straight runs through a dent, then pinch the opposing walls.
    mesh.transient = true;
    const v = mesh.v;
    for (let j = 0; j < marks.length; j += 2) {
      const [x, y, z] = along(marks[j] / 200);
      for (let i = 0; i < v.length; i += 8) {
        const upright = q.axis === 'y';
        const dx = q.line ? v[i] - x : v[upright ? i : i+1] + q.at[0] - x;
        const dy = q.line ? v[i+1] - y : (upright ? v[i+1] : -v[i]) + q.at[1] - y;
        const dz = v[i+2] + q.at[2] - z;
        const distance = q.rings?.length > 20 && Math.abs(z-q.at[2]) < 1 ?
          (upright ? dy*dy : dx*dx) : dx*dx + dy*dy + dz*dz;
        const amount = Math.max(0, 1 - distance / 8);
        v[i + (q.line ? 1 : 0)] += (q.line ? -dy : upright ? -dx : dy) * marks[j+1] * .05 * amount;
      }
    }
    return mesh;
  },
  moving: draw.some(q => [q.motion].flat().some(m => motion(m)?.rpm)) ? running :
    draw.some(q => [q.motion].flat().some(m => motion(m)?.osc)) ? (t => running(t) && t.told[1] > .001) : undefined,
  draw: (P, t) => render(P, t),
  piece: (P, b, t) => render(P, t, b.parts, b.form === 'holder'),
  grips(t) {
    const world = ([x,y,z]) => {
      if (!stand) return [x,y,z];
      const p = stand.pose, h = y*Math.cos(p.roll)-z*Math.sin(p.roll);
      return [p.x+x*Math.cos(p.tip)-h*Math.sin(p.tip), p.y+x*Math.sin(p.tip)+h*Math.cos(p.tip),
        p.z+y*Math.sin(p.roll)+z*Math.cos(p.roll)];
    };
    const grips = handles.map(h => ({
      dial: h.dial, by: h.by, at: world(pose(t, h.at, motion(h.motion)))
    }));
    if (!path) return grips;
    t.lies.forEach((q, i) => grips.push({
      lies: i, at: world(along(q[2] / 100)), way: v => world(along(v / 100))
    }));
    for (const at of [.1, .31, .5, .87, .99])
      grips.push({ part: 0, along: at, at: world(along(at)), r: 26 });
    return grips;
  }
};
})());
