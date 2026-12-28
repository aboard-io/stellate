// Generated from parts/look.js and the instrument's part list.
S88TableLook('oboe', (() => {
'use strict';
const { path, draw, motions, handles, wear, outlets, frames } = {
 "draw": [
  {
   "of": "beech",
   "at": [0,1,0],
   "size": [14,2,14],
   "piece": -1
  },
  {
   "of": "grenadilla",
   "at": [0,2,0],
   "rings": [
    [1.35,0],
    [0.76,62],
    [0.21,62],
    [0.8,0],
    [1.35,0]
   ],
   "axis": "y",
   "motion": null,
   "colour": null,
   "piece": 0
  },
  {
   "of": "nickelSilver",
   "at": [0,3.24,0],
   "rings": [
    [1.3382,0],
    [1.4382,0],
    [1.4382,0.3],
    [1.3382,0.3]
   ],
   "axis": "y",
   "motion": null,
   "colour": null,
   "piece": 0
  },
  {
   "of": "nickelSilver",
   "at": [0,30.52,0],
   "rings": [
    [1.0786,0],
    [1.1786,0],
    [1.1786,0.3],
    [1.0786,0.3]
   ],
   "axis": "y",
   "motion": null,
   "colour": null,
   "piece": 0
  },
  {
   "of": "nickelSilver",
   "at": [0,60.28,0],
   "rings": [
    [0.7954,0],
    [0.8954,0],
    [0.8954,0.3],
    [0.7954,0.3]
   ],
   "axis": "y",
   "motion": null,
   "colour": null,
   "piece": 0
  },
  {
   "of": "brass",
   "at": [0,64,0],
   "rod": [0.315,2.5],
   "axis": "y",
   "piece": 1
  },
  {
   "of": "cane",
   "at": [0,68.85,-0.0975],
   "size": [0.7,4.7,0.15],
   "motion": {
    "channel": 0,
    "pivot": [0,66.5,-0.0975],
    "roll": 0.008
   },
   "piece": 1
  },
  {
   "of": "cane",
   "at": [0,68.85,0.0975],
   "size": [0.7,4.7,0.15],
   "motion": {
    "channel": 0,
    "pivot": [0,66.5,0.0975],
    "roll": -0.008
   },
   "piece": 1
  },
  {
   "of": "ebony",
   "at": [0,43.5,0.75508],
   "rod": [0.225,0.3],
   "axis": "z",
   "piece": 2,
   "turn": 0
  },
  {
   "of": "rubber",
   "at": [0,43.5,1.55508],
   "rod": [0.279,0.3],
   "axis": "z",
   "motion": {
    "channel": 1,
    "pivot": [0,44.9,1.15508],
    "roll": 0.39
   },
   "piece": 2,
   "turn": 0
  },
  {
   "of": "nickelSilver",
   "at": [-0.5,44.9,1.15508],
   "rod": [0.25,1],
   "axis": "x",
   "piece": 2,
   "turn": 0
  },
  {
   "of": "nickelSilver",
   "at": [0,44.2,1.55508],
   "size": [0.3,1.6,0.2],
   "motion": {
    "channel": 1,
    "pivot": [0,44.9,1.15508],
    "roll": 0.39
   },
   "piece": 2,
   "turn": 0
  },
  {
   "of": "nickelSilver",
   "at": [0,44.9,0.75508],
   "rod": [0.16,0.9],
   "axis": "z",
   "piece": 2,
   "turn": 0
  },
  {
   "of": "ebony",
   "at": [0,40.2,0.78648],
   "rod": [0.25,0.3],
   "axis": "z",
   "piece": 2,
   "turn": 0
  },
  {
   "of": "rubber",
   "at": [0,40.2,1.58648],
   "rod": [0.31,0.3],
   "axis": "z",
   "motion": {
    "channel": 2,
    "pivot": [0,41.6,1.18648],
    "roll": 0.39
   },
   "piece": 2,
   "turn": 0
  },
  {
   "of": "nickelSilver",
   "at": [-0.5,41.6,1.18648],
   "rod": [0.25,1],
   "axis": "x",
   "piece": 2,
   "turn": 0
  },
  {
   "of": "nickelSilver",
   "at": [0,40.9,1.58648],
   "size": [0.3,1.6,0.2],
   "motion": {
    "channel": 2,
    "pivot": [0,41.6,1.18648],
    "roll": 0.39
   },
   "piece": 2,
   "turn": 0
  },
  {
   "of": "nickelSilver",
   "at": [0,41.6,0.78648],
   "rod": [0.16,0.9],
   "axis": "z",
   "piece": 2,
   "turn": 0
  },
  {
   "of": "ebony",
   "at": [0,36.8,0.81884],
   "rod": [0.275,0.3],
   "axis": "z",
   "piece": 2,
   "turn": 0
  },
  {
   "of": "rubber",
   "at": [0,36.8,1.61884],
   "rod": [0.341,0.3],
   "axis": "z",
   "motion": {
    "channel": 3,
    "pivot": [0,38.2,1.21884],
    "roll": 0.39
   },
   "piece": 2,
   "turn": 0
  },
  {
   "of": "nickelSilver",
   "at": [-0.5,38.2,1.21884],
   "rod": [0.25,1],
   "axis": "x",
   "piece": 2,
   "turn": 0
  },
  {
   "of": "nickelSilver",
   "at": [0,37.5,1.61884],
   "size": [0.3,1.6,0.2],
   "motion": {
    "channel": 3,
    "pivot": [0,38.2,1.21884],
    "roll": 0.39
   },
   "piece": 2,
   "turn": 0
  },
  {
   "of": "nickelSilver",
   "at": [0,38.2,0.81884],
   "rod": [0.16,0.9],
   "axis": "z",
   "piece": 2,
   "turn": 0
  },
  {
   "of": "ebony",
   "at": [0,30.5,0.87879],
   "rod": [0.3,0.3],
   "axis": "z",
   "piece": 2,
   "turn": 0
  },
  {
   "of": "rubber",
   "at": [0,30.5,1.67879],
   "rod": [0.372,0.3],
   "axis": "z",
   "motion": {
    "channel": 4,
    "pivot": [0,31.9,1.27879],
    "roll": 0.39
   },
   "piece": 2,
   "turn": 0
  },
  {
   "of": "nickelSilver",
   "at": [-0.5,31.9,1.27879],
   "rod": [0.25,1],
   "axis": "x",
   "piece": 2,
   "turn": 0
  },
  {
   "of": "nickelSilver",
   "at": [0,31.2,1.67879],
   "size": [0.3,1.6,0.2],
   "motion": {
    "channel": 4,
    "pivot": [0,31.9,1.27879],
    "roll": 0.39
   },
   "piece": 2,
   "turn": 0
  },
  {
   "of": "nickelSilver",
   "at": [0,31.9,0.87879],
   "rod": [0.16,0.9],
   "axis": "z",
   "piece": 2,
   "turn": 0
  },
  {
   "of": "ebony",
   "at": [0,27.2,0.91019],
   "rod": [0.325,0.3],
   "axis": "z",
   "piece": 2,
   "turn": 0
  },
  {
   "of": "rubber",
   "at": [0,27.2,1.71019],
   "rod": [0.403,0.3],
   "axis": "z",
   "motion": {
    "channel": 5,
    "pivot": [0,28.6,1.31019],
    "roll": 0.39
   },
   "piece": 2,
   "turn": 0
  },
  {
   "of": "nickelSilver",
   "at": [-0.5,28.6,1.31019],
   "rod": [0.25,1],
   "axis": "x",
   "piece": 2,
   "turn": 0
  },
  {
   "of": "nickelSilver",
   "at": [0,27.9,1.71019],
   "size": [0.3,1.6,0.2],
   "motion": {
    "channel": 5,
    "pivot": [0,28.6,1.31019],
    "roll": 0.39
   },
   "piece": 2,
   "turn": 0
  },
  {
   "of": "nickelSilver",
   "at": [0,28.6,0.91019],
   "rod": [0.16,0.9],
   "axis": "z",
   "piece": 2,
   "turn": 0
  },
  {
   "of": "ebony",
   "at": [0,23.8,0.94255],
   "rod": [0.35,0.3],
   "axis": "z",
   "piece": 2,
   "turn": 0
  },
  {
   "of": "rubber",
   "at": [0,23.8,1.74255],
   "rod": [0.434,0.3],
   "axis": "z",
   "motion": {
    "channel": 6,
    "pivot": [0,25.2,1.34255],
    "roll": 0.39
   },
   "piece": 2,
   "turn": 0
  },
  {
   "of": "nickelSilver",
   "at": [-0.5,25.2,1.34255],
   "rod": [0.25,1],
   "axis": "x",
   "piece": 2,
   "turn": 0
  },
  {
   "of": "nickelSilver",
   "at": [0,24.5,1.74255],
   "size": [0.3,1.6,0.2],
   "motion": {
    "channel": 6,
    "pivot": [0,25.2,1.34255],
    "roll": 0.39
   },
   "piece": 2,
   "turn": 0
  },
  {
   "of": "nickelSilver",
   "at": [0,25.2,0.94255],
   "rod": [0.16,0.9],
   "axis": "z",
   "piece": 2,
   "turn": 0
  },
  {
   "of": "ebony",
   "at": [0,52.5,0.66944],
   "rod": [0.175,0.3],
   "axis": "z",
   "piece": 3,
   "turn": -3.141592653589793
  },
  {
   "of": "leather",
   "at": [0,52.5,1.46944],
   "rod": [0.217,0.3],
   "axis": "z",
   "motion": {
    "channel": 7,
    "pivot": [0,53.9,1.06944],
    "roll": 0.39
   },
   "piece": 3,
   "turn": -3.141592653589793
  },
  {
   "of": "nickelSilver",
   "at": [-0.5,53.9,1.06944],
   "rod": [0.25,1],
   "axis": "x",
   "piece": 3,
   "turn": -3.141592653589793
  },
  {
   "of": "nickelSilver",
   "at": [0,53.2,1.46944],
   "size": [0.3,1.6,0.2],
   "motion": {
    "channel": 7,
    "pivot": [0,53.9,1.06944],
    "roll": 0.39
   },
   "piece": 3,
   "turn": -3.141592653589793
  },
  {
   "of": "nickelSilver",
   "at": [0,53.9,0.66944],
   "rod": [0.16,0.9],
   "axis": "z",
   "piece": 3,
   "turn": -3.141592653589793
  },
  {
   "of": "ebony",
   "at": [0,47.5,0.71702],
   "rod": [0.175,0.3],
   "axis": "z",
   "piece": 3,
   "turn": -3.141592653589793
  },
  {
   "of": "leather",
   "at": [0,47.5,1.51702],
   "rod": [0.217,0.3],
   "axis": "z",
   "motion": {
    "channel": 8,
    "pivot": [0,48.9,1.11702],
    "roll": 0.39
   },
   "piece": 3,
   "turn": -3.141592653589793
  },
  {
   "of": "nickelSilver",
   "at": [-0.5,48.9,1.11702],
   "rod": [0.25,1],
   "axis": "x",
   "piece": 3,
   "turn": -3.141592653589793
  },
  {
   "of": "nickelSilver",
   "at": [0,48.2,1.51702],
   "size": [0.3,1.6,0.2],
   "motion": {
    "channel": 8,
    "pivot": [0,48.9,1.11702],
    "roll": 0.39
   },
   "piece": 3,
   "turn": -3.141592653589793
  },
  {
   "of": "nickelSilver",
   "at": [0,48.9,0.71702],
   "rod": [0.16,0.9],
   "axis": "z",
   "piece": 3,
   "turn": -3.141592653589793
  },
  {
   "of": "ebony",
   "at": [0,48.5,0.7075],
   "rod": [0.45,0.3],
   "axis": "z",
   "piece": 3,
   "turn": -1.0821041362364843
  },
  {
   "of": "leather",
   "at": [0,48.5,1.5075],
   "rod": [0.558,0.3],
   "axis": "z",
   "motion": {
    "channel": 9,
    "pivot": [0,49.9,1.1075],
    "roll": 0.39
   },
   "piece": 3,
   "turn": -1.0821041362364843
  },
  {
   "of": "nickelSilver",
   "at": [-0.5,49.9,1.1075],
   "rod": [0.25,1],
   "axis": "x",
   "piece": 3,
   "turn": -1.0821041362364843
  },
  {
   "of": "nickelSilver",
   "at": [0,49.2,1.5075],
   "size": [0.3,1.6,0.2],
   "motion": {
    "channel": 9,
    "pivot": [0,49.9,1.1075],
    "roll": 0.39
   },
   "piece": 3,
   "turn": -1.0821041362364843
  },
  {
   "of": "nickelSilver",
   "at": [0,49.9,0.7075],
   "rod": [0.16,0.9],
   "axis": "z",
   "piece": 3,
   "turn": -1.0821041362364843
  },
  {
   "of": "ebony",
   "at": [0,44.9,0.74176],
   "rod": [0.45,0.3],
   "axis": "z",
   "piece": 3,
   "turn": -1.0821041362364843
  },
  {
   "of": "leather",
   "at": [0,44.9,1.54176],
   "rod": [0.558,0.3],
   "axis": "z",
   "motion": {
    "channel": 10,
    "pivot": [0,46.3,1.14176],
    "roll": 0.39
   },
   "piece": 3,
   "turn": -1.0821041362364843
  },
  {
   "of": "nickelSilver",
   "at": [-0.5,46.3,1.14176],
   "rod": [0.25,1],
   "axis": "x",
   "piece": 3,
   "turn": -1.0821041362364843
  },
  {
   "of": "nickelSilver",
   "at": [0,45.6,1.54176],
   "size": [0.3,1.6,0.2],
   "motion": {
    "channel": 10,
    "pivot": [0,46.3,1.14176],
    "roll": 0.39
   },
   "piece": 3,
   "turn": -1.0821041362364843
  },
  {
   "of": "nickelSilver",
   "at": [0,46.3,0.74176],
   "rod": [0.16,0.9],
   "axis": "z",
   "piece": 3,
   "turn": -1.0821041362364843
  },
  {
   "of": "ebony",
   "at": [0,41.3,0.77602],
   "rod": [0.45,0.3],
   "axis": "z",
   "piece": 3,
   "turn": -1.0821041362364843
  },
  {
   "of": "leather",
   "at": [0,41.3,1.57602],
   "rod": [0.558,0.3],
   "axis": "z",
   "motion": {
    "channel": 11,
    "pivot": [0,42.7,1.17602],
    "roll": 0.39
   },
   "piece": 3,
   "turn": -1.0821041362364843
  },
  {
   "of": "nickelSilver",
   "at": [-0.5,42.7,1.17602],
   "rod": [0.25,1],
   "axis": "x",
   "piece": 3,
   "turn": -1.0821041362364843
  },
  {
   "of": "nickelSilver",
   "at": [0,42,1.57602],
   "size": [0.3,1.6,0.2],
   "motion": {
    "channel": 11,
    "pivot": [0,42.7,1.17602],
    "roll": 0.39
   },
   "piece": 3,
   "turn": -1.0821041362364843
  },
  {
   "of": "nickelSilver",
   "at": [0,42.7,0.77602],
   "rod": [0.16,0.9],
   "axis": "z",
   "piece": 3,
   "turn": -1.0821041362364843
  },
  {
   "of": "ebony",
   "at": [0,37.7,0.81027],
   "rod": [0.45,0.3],
   "axis": "z",
   "piece": 3,
   "turn": -1.0821041362364843
  },
  {
   "of": "leather",
   "at": [0,37.7,1.61027],
   "rod": [0.558,0.3],
   "axis": "z",
   "motion": {
    "channel": 12,
    "pivot": [0,39.1,1.21027],
    "roll": 0.39
   },
   "piece": 3,
   "turn": -1.0821041362364843
  },
  {
   "of": "nickelSilver",
   "at": [-0.5,39.1,1.21027],
   "rod": [0.25,1],
   "axis": "x",
   "piece": 3,
   "turn": -1.0821041362364843
  },
  {
   "of": "nickelSilver",
   "at": [0,38.4,1.61027],
   "size": [0.3,1.6,0.2],
   "motion": {
    "channel": 12,
    "pivot": [0,39.1,1.21027],
    "roll": 0.39
   },
   "piece": 3,
   "turn": -1.0821041362364843
  },
  {
   "of": "nickelSilver",
   "at": [0,39.1,0.81027],
   "rod": [0.16,0.9],
   "axis": "z",
   "piece": 3,
   "turn": -1.0821041362364843
  },
  {
   "of": "ebony",
   "at": [0,34.1,0.84453],
   "rod": [0.45,0.3],
   "axis": "z",
   "piece": 4,
   "turn": -1.0821041362364843
  },
  {
   "of": "leather",
   "at": [0,34.1,1.64453],
   "rod": [0.558,0.3],
   "axis": "z",
   "motion": {
    "channel": 13,
    "pivot": [0,35.5,1.24453],
    "roll": 0.39
   },
   "piece": 4,
   "turn": -1.0821041362364843
  },
  {
   "of": "nickelSilver",
   "at": [-0.5,35.5,1.24453],
   "rod": [0.25,1],
   "axis": "x",
   "piece": 4,
   "turn": -1.0821041362364843
  },
  {
   "of": "nickelSilver",
   "at": [0,34.8,1.64453],
   "size": [0.3,1.6,0.2],
   "motion": {
    "channel": 13,
    "pivot": [0,35.5,1.24453],
    "roll": 0.39
   },
   "piece": 4,
   "turn": -1.0821041362364843
  },
  {
   "of": "nickelSilver",
   "at": [0,35.5,0.84453],
   "rod": [0.16,0.9],
   "axis": "z",
   "piece": 4,
   "turn": -1.0821041362364843
  },
  {
   "of": "ebony",
   "at": [0,30.5,0.87879],
   "rod": [0.45,0.3],
   "axis": "z",
   "piece": 4,
   "turn": -1.0821041362364843
  },
  {
   "of": "leather",
   "at": [0,30.5,1.67879],
   "rod": [0.558,0.3],
   "axis": "z",
   "motion": {
    "channel": 14,
    "pivot": [0,31.9,1.27879],
    "roll": 0.39
   },
   "piece": 4,
   "turn": -1.0821041362364843
  },
  {
   "of": "nickelSilver",
   "at": [-0.5,31.9,1.27879],
   "rod": [0.25,1],
   "axis": "x",
   "piece": 4,
   "turn": -1.0821041362364843
  },
  {
   "of": "nickelSilver",
   "at": [0,31.2,1.67879],
   "size": [0.3,1.6,0.2],
   "motion": {
    "channel": 14,
    "pivot": [0,31.9,1.27879],
    "roll": 0.39
   },
   "piece": 4,
   "turn": -1.0821041362364843
  },
  {
   "of": "nickelSilver",
   "at": [0,31.9,0.87879],
   "rod": [0.16,0.9],
   "axis": "z",
   "piece": 4,
   "turn": -1.0821041362364843
  },
  {
   "of": "ebony",
   "at": [0,29,0.89306],
   "rod": [0.55,0.3],
   "axis": "z",
   "piece": 4,
   "turn": 1.0821041362364843
  },
  {
   "of": "leather",
   "at": [0,29,1.69306],
   "rod": [0.682,0.3],
   "axis": "z",
   "motion": {
    "channel": 15,
    "pivot": [0,30.4,1.29306],
    "roll": 0.39
   },
   "piece": 4,
   "turn": 1.0821041362364843
  },
  {
   "of": "nickelSilver",
   "at": [-0.5,30.4,1.29306],
   "rod": [0.25,1],
   "axis": "x",
   "piece": 4,
   "turn": 1.0821041362364843
  },
  {
   "of": "nickelSilver",
   "at": [0,29.7,1.69306],
   "size": [0.3,1.6,0.2],
   "motion": {
    "channel": 15,
    "pivot": [0,30.4,1.29306],
    "roll": 0.39
   },
   "piece": 4,
   "turn": 1.0821041362364843
  },
  {
   "of": "nickelSilver",
   "at": [0,30.4,0.89306],
   "rod": [0.16,0.9],
   "axis": "z",
   "piece": 4,
   "turn": 1.0821041362364843
  },
  {
   "of": "ebony",
   "at": [0,25.5,0.92637],
   "rod": [0.55,0.3],
   "axis": "z",
   "piece": 4,
   "turn": 1.0821041362364843
  },
  {
   "of": "leather",
   "at": [0,25.5,1.72637],
   "rod": [0.682,0.3],
   "axis": "z",
   "motion": {
    "channel": 16,
    "pivot": [0,26.9,1.32637],
    "roll": 0.39
   },
   "piece": 4,
   "turn": 1.0821041362364843
  },
  {
   "of": "nickelSilver",
   "at": [-0.5,26.9,1.32637],
   "rod": [0.25,1],
   "axis": "x",
   "piece": 4,
   "turn": 1.0821041362364843
  },
  {
   "of": "nickelSilver",
   "at": [0,26.2,1.72637],
   "size": [0.3,1.6,0.2],
   "motion": {
    "channel": 16,
    "pivot": [0,26.9,1.32637],
    "roll": 0.39
   },
   "piece": 4,
   "turn": 1.0821041362364843
  },
  {
   "of": "nickelSilver",
   "at": [0,26.9,0.92637],
   "rod": [0.16,0.9],
   "axis": "z",
   "piece": 4,
   "turn": 1.0821041362364843
  },
  {
   "of": "ebony",
   "at": [0,22,0.95968],
   "rod": [0.55,0.3],
   "axis": "z",
   "piece": 4,
   "turn": 1.0821041362364843
  },
  {
   "of": "leather",
   "at": [0,22,1.75968],
   "rod": [0.682,0.3],
   "axis": "z",
   "motion": {
    "channel": 17,
    "pivot": [0,23.4,1.35968],
    "roll": 0.39
   },
   "piece": 4,
   "turn": 1.0821041362364843
  },
  {
   "of": "nickelSilver",
   "at": [-0.5,23.4,1.35968],
   "rod": [0.25,1],
   "axis": "x",
   "piece": 4,
   "turn": 1.0821041362364843
  },
  {
   "of": "nickelSilver",
   "at": [0,22.7,1.75968],
   "size": [0.3,1.6,0.2],
   "motion": {
    "channel": 17,
    "pivot": [0,23.4,1.35968],
    "roll": 0.39
   },
   "piece": 4,
   "turn": 1.0821041362364843
  },
  {
   "of": "nickelSilver",
   "at": [0,23.4,0.95968],
   "rod": [0.16,0.9],
   "axis": "z",
   "piece": 4,
   "turn": 1.0821041362364843
  },
  {
   "of": "ebony",
   "at": [0,18.5,0.99298],
   "rod": [0.55,0.3],
   "axis": "z",
   "piece": 4,
   "turn": 1.0821041362364843
  },
  {
   "of": "leather",
   "at": [0,18.5,1.79298],
   "rod": [0.682,0.3],
   "axis": "z",
   "motion": {
    "channel": 18,
    "pivot": [0,19.9,1.39298],
    "roll": 0.39
   },
   "piece": 4,
   "turn": 1.0821041362364843
  },
  {
   "of": "nickelSilver",
   "at": [-0.5,19.9,1.39298],
   "rod": [0.25,1],
   "axis": "x",
   "piece": 4,
   "turn": 1.0821041362364843
  },
  {
   "of": "nickelSilver",
   "at": [0,19.2,1.79298],
   "size": [0.3,1.6,0.2],
   "motion": {
    "channel": 18,
    "pivot": [0,19.9,1.39298],
    "roll": 0.39
   },
   "piece": 4,
   "turn": 1.0821041362364843
  },
  {
   "of": "nickelSilver",
   "at": [0,19.9,0.99298],
   "rod": [0.16,0.9],
   "axis": "z",
   "piece": 4,
   "turn": 1.0821041362364843
  },
  {
   "of": "ebony",
   "at": [0,15,1.02629],
   "rod": [0.55,0.3],
   "axis": "z",
   "piece": 5,
   "turn": 1.0821041362364843
  },
  {
   "of": "leather",
   "at": [0,15,1.82629],
   "rod": [0.682,0.3],
   "axis": "z",
   "motion": {
    "channel": 19,
    "pivot": [0,16.4,1.42629],
    "roll": 0.39
   },
   "piece": 5,
   "turn": 1.0821041362364843
  },
  {
   "of": "nickelSilver",
   "at": [-0.5,16.4,1.42629],
   "rod": [0.25,1],
   "axis": "x",
   "piece": 5,
   "turn": 1.0821041362364843
  },
  {
   "of": "nickelSilver",
   "at": [0,15.7,1.82629],
   "size": [0.3,1.6,0.2],
   "motion": {
    "channel": 19,
    "pivot": [0,16.4,1.42629],
    "roll": 0.39
   },
   "piece": 5,
   "turn": 1.0821041362364843
  },
  {
   "of": "nickelSilver",
   "at": [0,16.4,1.02629],
   "rod": [0.16,0.9],
   "axis": "z",
   "piece": 5,
   "turn": 1.0821041362364843
  },
  {
   "of": "ebony",
   "at": [0,11.5,1.0596],
   "rod": [0.55,0.3],
   "axis": "z",
   "piece": 5,
   "turn": 1.0821041362364843
  },
  {
   "of": "leather",
   "at": [0,11.5,1.8596],
   "rod": [0.682,0.3],
   "axis": "z",
   "motion": {
    "channel": 20,
    "pivot": [0,12.9,1.4596],
    "roll": 0.39
   },
   "piece": 5,
   "turn": 1.0821041362364843
  },
  {
   "of": "nickelSilver",
   "at": [-0.5,12.9,1.4596],
   "rod": [0.25,1],
   "axis": "x",
   "piece": 5,
   "turn": 1.0821041362364843
  },
  {
   "of": "nickelSilver",
   "at": [0,12.2,1.8596],
   "size": [0.3,1.6,0.2],
   "motion": {
    "channel": 20,
    "pivot": [0,12.9,1.4596],
    "roll": 0.39
   },
   "piece": 5,
   "turn": 1.0821041362364843
  },
  {
   "of": "nickelSilver",
   "at": [0,12.9,1.0596],
   "rod": [0.16,0.9],
   "axis": "z",
   "piece": 5,
   "turn": 1.0821041362364843
  }
 ],
 "motions": {},
 "handles": [],
 "wear": {
  "bore": {
   "channel": 0,
   "note": 0,
   "loss": 1
  }
 },
 "outlets": [
  [0,2,0]
 ],
 "frames": [
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,9,1,10,1,11,1,15,1,16,1,17,1,18,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,9,1,10,1,11,1,14,1,15,1,16,1,17,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,9,1,10,1,11,1,15,1,16,1,17,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,9,1,10,1,11,1,13,1,15,1,16,1,17,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,9,1,10,1,11,1,15,1,16,1],
  [0,1,1,1,2,1,3,1,5,1,9,1,10,1,11,1,16,1],
  [0,1,1,1,2,1,3,1,4,1,9,1,10,1,11,1,15,1],
  [0,1,1,1,2,1,3,1,9,1,10,1,11,1],
  [0,1,1,1,2,1,3,1,9,1,10,1,11,1,12,1],
  [0,1,1,1,2,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,9,1,10,1,11,1,15,1,16,1,17,1,20,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,9,1,10,1,11,1,15,1,16,1,17,1,19,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,9,1,10,1,11,1,15,1,16,1,17,1,18,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,9,1,10,1,11,1,14,1,15,1,16,1,17,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,9,1,10,1,11,1,15,1,16,1,17,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,9,1,10,1,11,1,13,1,15,1,16,1,17,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,9,1,10,1,11,1,15,1,16,1],
  [0,1,1,1,2,1,3,1,5,1,9,1,10,1,11,1,16,1],
  [0,1,1,1,2,1,3,1,4,1,9,1,10,1,11,1,15,1],
  [0,1,1,1,2,1,3,1,9,1,10,1,11,1],
  [0,1,1,1,2,1,3,1,9,1,10,1,11,1,12,1],
  [0,1,1,1,2,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,9,1,10,1,11,1,15,1,16,1,17,1,20,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,9,1,10,1,11,1,15,1,16,1,17,1,19,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,9,1,10,1,11,1,15,1,16,1,17,1,18,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,9,1,10,1,11,1,14,1,15,1,16,1,17,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,9,1,10,1,11,1,15,1,16,1,17,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,9,1,10,1,11,1,13,1,15,1,16,1,17,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,9,1,10,1,11,1,15,1,16,1],
  [0,1,1,1,2,1,3,1,5,1,9,1,10,1,11,1,16,1],
  [0,1,1,1,2,1,3,1,4,1,9,1,10,1,11,1,15,1],
  [0,1,1,1,2,1,3,1,9,1,10,1,11,1],
  [0,1,1,1,2,1,3,1,9,1,10,1,11,1,12,1],
  [0,1,1,1,2,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,9,1,10,1,11,1,15,1,16,1,17,1,20,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,9,1,10,1,11,1,15,1,16,1,17,1,19,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,9,1,10,1,11,1,15,1,16,1,17,1,18,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,9,1,10,1,11,1,14,1,15,1,16,1,17,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,9,1,10,1,11,1,15,1,16,1,17,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,9,1,10,1,11,1,13,1,15,1,16,1,17,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,9,1,10,1,11,1,15,1,16,1],
  [0,1,1,1,2,1,3,1,5,1,9,1,10,1,11,1,16,1],
  [0,1,1,1,2,1,3,1,4,1,9,1,10,1,11,1,15,1],
  [0,1,1,1,2,1,3,1,9,1,10,1,11,1],
  [0,1,1,1,2,1,3,1,9,1,10,1,11,1,12,1],
  [0,1,1,1,2,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,9,1,10,1,11,1,15,1,16,1,17,1,20,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,9,1,10,1,11,1,15,1,16,1,17,1,19,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,9,1,10,1,11,1,15,1,16,1,17,1,18,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,9,1,10,1,11,1,14,1,15,1,16,1,17,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,9,1,10,1,11,1,15,1,16,1,17,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,9,1,10,1,11,1,13,1,15,1,16,1,17,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,9,1,10,1,11,1,15,1,16,1],
  [0,1,1,1,2,1,3,1,5,1,9,1,10,1,11,1,16,1],
  [0,1,1,1,2,1,3,1,4,1,9,1,10,1,11,1,15,1],
  [0,1,1,1,2,1,3,1,9,1,10,1,11,1],
  [0,1,1,1,2,1,3,1,9,1,10,1,11,1,12,1],
  [0,1,1,1,2,1,9,1,10,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,9,1,10,1,11,1,15,1,16,1,17,1,20,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,9,1,10,1,11,1,15,1,16,1,17,1,19,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,9,1,10,1,11,1,15,1,16,1,17,1,18,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,9,1,10,1,11,1,14,1,15,1,16,1,17,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,9,1,10,1,11,1,15,1,16,1,17,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,9,1,10,1,11,1,13,1,15,1,16,1,17,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,9,1,10,1,11,1,15,1,16,1],
  [0,1,1,1,2,1,3,1,5,1,9,1,10,1,11,1,16,1],
  [0,1,1,1,2,1,3,1,4,1,9,1,10,1,11,1,15,1],
  [0,1,1,1,2,1,3,1,9,1,10,1,11,1],
  [0,1,1,1,2,1,3,1,9,1,10,1,11,1,12,1],
  [0,1,1,1,2,1,9,1,10,1],
  [0,1,2,1,10,1],
  [0,1,1,1,9,1],
  [0,1],
  [0,1,1,1,9,1,14,1],
  [0,1,2,1,3,1,4,1,5,1,6,1,7,1,10,1,11,1,15,1,16,1,17,1],
  [0,1,2,1,3,1,4,1,5,1,6,1,7,1,10,1,11,1,13,1,15,1,16,1,17,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,7,1,9,1,10,1,11,1,15,1,16,1],
  [0,1,1,1,2,1,3,1,5,1,7,1,9,1,10,1,11,1,16,1],
  [0,1,1,1,2,1,3,1,4,1,7,1,9,1,10,1,11,1,15,1],
  [0,1,1,1,2,1,3,1,7,1,9,1,10,1,11,1],
  [0,1,1,1,2,1,3,1,7,1,9,1,10,1,11,1,12,1],
  [0,1,1,1,2,1,8,1,9,1,10,1],
  [0,1,2,1,8,1,10,1],
  [0,1,1,1,8,1,9,1],
  [0,1,8,1],
  [0,1,1,1,8,1,9,1,14,1],
  [0,1,2,1,3,1,4,1,5,1,6,1,8,1,10,1,11,1,15,1,16,1,17,1],
  [0,1,2,1,3,1,4,1,5,1,6,1,8,1,10,1,11,1,13,1,15,1,16,1,17,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,8,1,9,1,10,1,11,1,15,1,16,1],
  [0,1,1,1,2,1,3,1,5,1,8,1,9,1,10,1,11,1,16,1],
  [0,1,1,1,2,1,3,1,4,1,8,1,9,1,10,1,11,1,15,1],
  [0,1,1,1,2,1,3,1,8,1,9,1,10,1,11,1],
  [0,1,1,1,2,1,3,1,8,1,9,1,10,1,11,1,12,1],
  [0,1,1,1,2,1,8,1,9,1,10,1,12,1],
  [0,1,2,1,8,1,10,1],
  [0,1,1,1,8,1,9,1],
  [0,1,8,1],
  [0,1,1,1,8,1,9,1,14,1],
  [0,1,2,1,3,1,4,1,5,1,6,1,8,1,10,1,11,1,15,1,16,1,17,1],
  [0,1,2,1,3,1,4,1,5,1,6,1,8,1,10,1,11,1,13,1,15,1,16,1,17,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,8,1,9,1,10,1,11,1,15,1,16,1],
  [0,1,1,1,2,1,3,1,5,1,8,1,9,1,10,1,11,1,16,1],
  [0,1,1,1,2,1,3,1,4,1,8,1,9,1,10,1,11,1,15,1],
  [0,1,1,1,2,1,3,1,8,1,9,1,10,1,11,1],
  [0,1,1,1,2,1,3,1,8,1,9,1,10,1,11,1,12,1],
  [0,1,1,1,2,1,8,1,9,1,10,1,12,1],
  [0,1,2,1,8,1,10,1],
  [0,1,1,1,8,1,9,1],
  [0,1,8,1],
  [0,1,1,1,8,1,9,1,14,1],
  [0,1,2,1,3,1,4,1,5,1,6,1,8,1,10,1,11,1,15,1,16,1,17,1],
  [0,1,2,1,3,1,4,1,5,1,6,1,8,1,10,1,11,1,13,1,15,1,16,1,17,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,8,1,9,1,10,1,11,1,15,1,16,1],
  [0,1,1,1,2,1,3,1,5,1,8,1,9,1,10,1,11,1,16,1],
  [0,1,1,1,2,1,3,1,4,1,8,1,9,1,10,1,11,1,15,1],
  [0,1,1,1,2,1,3,1,8,1,9,1,10,1,11,1],
  [0,1,1,1,2,1,3,1,8,1,9,1,10,1,11,1,12,1],
  [0,1,1,1,2,1,8,1,9,1,10,1,12,1],
  [0,1,2,1,8,1,10,1],
  [0,1,1,1,8,1,9,1],
  [0,1,8,1],
  [0,1,1,1,8,1,9,1,14,1],
  [0,1,2,1,3,1,4,1,5,1,6,1,8,1,10,1,11,1,15,1,16,1,17,1],
  [0,1,2,1,3,1,4,1,5,1,6,1,8,1,10,1,11,1,13,1,15,1,16,1,17,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,8,1,9,1,10,1,11,1,15,1,16,1],
  [0,1,1,1,2,1,3,1,5,1,8,1,9,1,10,1,11,1,16,1],
  [0,1,1,1,2,1,3,1,4,1,8,1,9,1,10,1,11,1,15,1],
  [0,1,1,1,2,1,3,1,8,1,9,1,10,1,11,1]
 ]
};
const half = Math.PI / 2;
const pinch = Object.values(wear || {}).find(q => q.count);
const bell = path?.at(-1).slice(0, 3);
const motion = key => typeof key === 'object' ? key : motions[key];

function value(t, m) {
  if (m.centre) {
    if (t.told.length) return t.eased(m.told) || 0;
    const v = t.v(m.dial);
    return Math.min(1, 8 * Math.abs(v)) * (.5 + .5 * v);
  }
  const live = m.channel != null ? t.more(m.channel) :
    m.raw ? t.told[m.told] : m.told != null ? t.eased(m.told) : 0;
  if (m.threshold != null) return +(live >= m.threshold);
  return (m.bias || 0) + (live || 0) * (m.gain ?? 1) +
    (m.dial ? (t.v(m.dial) - (m.rest || 0)) * m.factor : 0);
}

function pose(t, at, m) {
  if (!m) return at;
  if (m.vector != null) return at.map((x, i) => x + t.more(m.vector + i));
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
    return [left, height, depth].map((v, i) => v + m.pivot[i]);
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

function shape(K, q, fine, damaged = false, tiny = false) {
  if (q.arch) {
    // A strip between each pair of stations. The arch falls to the
    // rib on either side and flattens at the two ends.
    const mesh = { v: [], i: [] }, n = fine ? 16 : 6;
    q.arch.forEach(([x, w], i) => {
      const rise = q.rise * Math.sin(Math.PI * i / (q.arch.length - 1));
      for (let j = 0; j <= n; j++) {
        const u = 2*j/n - 1, a = mesh.v.length/8;
        const slope = 2 * rise * u / w, scale = Math.sign(q.rise) / Math.hypot(1, slope);
        mesh.v.push(x, rise * (1 - u*u), w*u, 0, scale, scale*slope, x, w*u);
        if (i && j) {
          const b = a - n - 1;
          const face = [a, b, b-1, a, b-1, a-1];
          mesh.i.push(...(q.rise > 0 ? face.reverse() : face));
        }
      }
    });
    return mesh;
  }
  if (q.size) return K.box(...q.size, Math.min(.15, ...q.size.map(v => v / 4)));
  if (q.line) {
    const points = fine ? q.line : q.line.filter((_, i) =>
      !i || i % (tiny ? 4 : 2) === 1 || i === q.line.length - 1);
    // Sweep the outboard loop in its own plane. The fixed normal in
    // K.tube would otherwise be parallel to both of its straight legs.
    const side = points.every(p => p[0] === points[0][0]);
    const line = side ? points.map(([x,y,z]) => [z,y,-x]) : points;
    const sides = fine ? 16 : 6;
    const run = damaged ? divide(line, .7) : line;
    const mesh = K.tube(run, q.radius, sides);
    if (q.depth) {
      for (let i = 1; i < mesh.v.length; i += 8) mesh.v[i] =
        run[0][1] + (mesh.v[i] - run[0][1]) * q.depth / (2*q.radius);
    }
    if (q.inlet) {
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
    return K.lathe(damaged ? divide(rings, .7) : rings, fine ? 40 : tiny ? 8 : 12);
  }
  const [r, h] = q.rod, e = Math.min(.07, r / 4, h / 4);
  if (!fine) {
    const wall = [[r, 0], [r, h]];
    if (q.colour || r > 1) wall.push([.001, h]);
    return K.lathe(wall, tiny ? 5 : 6);
  }
  return K.lathe([[.001, 0], [r-e, 0], [r, e],
    [r, h-e], [r-e, h], [.001, h]], r < .6 ? 10 : 18);
}

function render(P, t, bits) {
  if (frames && t.told.length) {
    const row = frames[t.told[0]] || [], channels = [];
    for (let i = 0; i < row.length; i += 2) channels[row[i]] = row[i+1] * t.told[1];
    t = { ...t, more: i => channels[i] || 0 };
  }
  const fine = t.px > 7, tiny = t.px < 2.5;
  const damage = dents(t);
  draw.forEach((q, i) => {
    // Below 150 pixels, omit the narrow collars, stops and washers.
    if (tiny && q.rod && !q.colour && q.rod[1] < 1.3) return;
    if (bits != null && (q.piece < 0 || !(bits >> q.piece & 1))) return;
    const m = motion(q.motion);
    const [x, y, z] = pose(t, q.at, m), pos = { x, y, z };
    if (q.axis === 'x') pos.tip = -half + (q.angle || 0);
    if (q.axis === 'z') pos.roll = half;
    if (q.axis === 'y' && q.angle) pos.roll = q.angle;
    if (m) {
      const u = value(t, m);

      if (m.scale) pos.size = m.scale.map(v => 1 + v * u);
      if (q.stretch) pos.size = [1, 1 - m.move[1] * u / q.rod[1], 1];
    }
    let name = (fine ? 'near' : tiny ? 'tiny' : 'far') + i;
    if (damage.length && (q.line || q.rings) && !m?.scale) {
      for (const [at, depth] of damage)
        name += '/' + Math.round(at * 200) + '/' + Math.round(depth / 5);
    }
    const part = () => {
      if (!m?.roll && !m?.turn && !m?.tip) return P.part(name, q.of, q.colour, pos);
      const u = value(t, m);
      P.in({ x, y, z, roll: u*m.roll || 0, turn: u*m.turn || 0, tip: u*m.tip || 0 },
        () => P.part(name, q.of, q.colour, { ...pos, x: 0, y: 0, z: 0 }));
    };
    if (q.turn) P.in({ turn: q.turn }, part);
    else part();
  });
  if (bits == null) {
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
  draw: (P, t) => render(P, t),
  piece: (P, b, t) => render(P, t, b.parts),
  grips(t) {
    const grips = handles.map(h => ({
      dial: h.dial, by: h.by, at: pose(t, h.at, motion(h.motion))
    }));
    if (!path) return grips;
    t.lies.forEach((q, i) => grips.push({
      lies: i, at: along(q[2] / 100), way: v => along(v / 100)
    }));
    for (const at of [.1, .31, .5, .87, .99])
      grips.push({ part: 0, along: at, at: along(at), r: 26 });
    return grips;
  }
};
})());
