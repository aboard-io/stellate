// Generated from parts/look.js and the instrument's part list.
S88TableLook('flute', (() => {
'use strict';
const { path, draw, motions, handles, wear, outlets, frames } = {
 "draw": [
  {
   "of": "beech",
   "at": [0,0.6,0],
   "size": [50,1.2,8],
   "piece": -1
  },
  {
   "of": "beech",
   "at": [-21,2.95,0],
   "size": [1.2,3.5,1.8],
   "piece": 0
  },
  {
   "of": "beech",
   "at": [21,2.95,0],
   "size": [1.2,3.5,1.8],
   "piece": 1
  },
  {
   "of": "silver",
   "at": [0,0,0],
   "rings": [
    [0.99,0],
    [0.99,67],
    [0.95,67],
    [0.95,0],
    [0.99,0]
   ],
   "axis": "y",
   "motion": null,
   "colour": null,
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 2
  },
  {
   "of": "nickelSilver",
   "at": [0,0.67,0],
   "rings": [
    [0.99,0],
    [1.09,0],
    [1.09,0.3],
    [0.99,0.3]
   ],
   "axis": "y",
   "motion": null,
   "colour": null,
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 2
  },
  {
   "of": "nickelSilver",
   "at": [0,12.73,0],
   "rings": [
    [0.99,0],
    [1.09,0],
    [1.09,0.3],
    [0.99,0.3]
   ],
   "axis": "y",
   "motion": null,
   "colour": null,
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 2
  },
  {
   "of": "nickelSilver",
   "at": [0,45.56,0],
   "rings": [
    [0.99,0],
    [1.09,0],
    [1.09,0.3],
    [0.99,0.3]
   ],
   "axis": "y",
   "motion": null,
   "colour": null,
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 2
  },
  {
   "of": "nickelSilver",
   "at": [0,66.33,0],
   "rings": [
    [0.99,0],
    [1.09,0],
    [1.09,0.3],
    [0.99,0.3]
   ],
   "axis": "y",
   "motion": null,
   "colour": null,
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 2
  },
  {
   "of": "silver",
   "at": [0,66.2,0],
   "rod": [1.1484,0.8],
   "axis": "y",
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 3
  },
  {
   "of": "silver",
   "at": [0,66.8,0],
   "rod": [1.26324,0.2],
   "axis": "y",
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 3
  },
  {
   "of": "silver",
   "at": [0,62,1.09],
   "size": [2.7,1.2,0.1],
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 4
  },
  {
   "of": "ebony",
   "at": [0,62,1.09],
   "rod": [0.42,0.1],
   "axis": "z",
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 4
  },
  {
   "of": "ebony",
   "at": [0,41.5,0.79],
   "rod": [0.65,0.3],
   "axis": "z",
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 5,
   "turn": 0
  },
  {
   "of": "leather",
   "at": [0,41.5,1.59],
   "rod": [0.806,0.3],
   "axis": "z",
   "motion": {
    "channel": 1,
    "pivot": [0,42.9,1.19],
    "roll": 0.39
   },
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 5,
   "turn": 0
  },
  {
   "of": "silver",
   "at": [0,41.5,1.89],
   "rod": [0.897,0.14],
   "axis": "z",
   "motion": {
    "channel": 1,
    "pivot": [0,42.9,1.19],
    "roll": 0.39
   },
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 5,
   "turn": 0
  },
  {
   "of": "silver",
   "at": [-0.5,42.9,1.19],
   "rod": [0.25,1],
   "axis": "x",
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 5,
   "turn": 0
  },
  {
   "of": "silver",
   "at": [0,42.2,1.59],
   "size": [0.3,1.6,0.2],
   "motion": {
    "channel": 1,
    "pivot": [0,42.9,1.19],
    "roll": 0.39
   },
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 5,
   "turn": 0
  },
  {
   "of": "silver",
   "at": [0,42.9,0.79],
   "rod": [0.16,0.9],
   "axis": "z",
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 5,
   "turn": 0
  },
  {
   "of": "ebony",
   "at": [0,37.4,0.79],
   "rod": [0.65,0.3],
   "axis": "z",
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 5,
   "turn": 0
  },
  {
   "of": "leather",
   "at": [0,37.4,1.59],
   "rod": [0.806,0.3],
   "axis": "z",
   "motion": {
    "channel": 2,
    "pivot": [0,38.8,1.19],
    "roll": 0.39
   },
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 5,
   "turn": 0
  },
  {
   "of": "silver",
   "at": [0,37.4,1.89],
   "rod": [0.897,0.14],
   "axis": "z",
   "motion": {
    "channel": 2,
    "pivot": [0,38.8,1.19],
    "roll": 0.39
   },
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 5,
   "turn": 0
  },
  {
   "of": "silver",
   "at": [-0.5,38.8,1.19],
   "rod": [0.25,1],
   "axis": "x",
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 5,
   "turn": 0
  },
  {
   "of": "silver",
   "at": [0,38.1,1.59],
   "size": [0.3,1.6,0.2],
   "motion": {
    "channel": 2,
    "pivot": [0,38.8,1.19],
    "roll": 0.39
   },
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 5,
   "turn": 0
  },
  {
   "of": "silver",
   "at": [0,38.8,0.79],
   "rod": [0.16,0.9],
   "axis": "z",
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 5,
   "turn": 0
  },
  {
   "of": "ebony",
   "at": [0,33.3,0.79],
   "rod": [0.65,0.3],
   "axis": "z",
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 5,
   "turn": 0
  },
  {
   "of": "leather",
   "at": [0,33.3,1.59],
   "rod": [0.806,0.3],
   "axis": "z",
   "motion": {
    "channel": 3,
    "pivot": [0,34.7,1.19],
    "roll": 0.39
   },
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 5,
   "turn": 0
  },
  {
   "of": "silver",
   "at": [0,33.3,1.89],
   "rod": [0.897,0.14],
   "axis": "z",
   "motion": {
    "channel": 3,
    "pivot": [0,34.7,1.19],
    "roll": 0.39
   },
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 5,
   "turn": 0
  },
  {
   "of": "silver",
   "at": [-0.5,34.7,1.19],
   "rod": [0.25,1],
   "axis": "x",
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 5,
   "turn": 0
  },
  {
   "of": "silver",
   "at": [0,34,1.59],
   "size": [0.3,1.6,0.2],
   "motion": {
    "channel": 3,
    "pivot": [0,34.7,1.19],
    "roll": 0.39
   },
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 5,
   "turn": 0
  },
  {
   "of": "silver",
   "at": [0,34.7,0.79],
   "rod": [0.16,0.9],
   "axis": "z",
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 5,
   "turn": 0
  },
  {
   "of": "ebony",
   "at": [0,29.2,0.79],
   "rod": [0.65,0.3],
   "axis": "z",
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 5,
   "turn": 0
  },
  {
   "of": "leather",
   "at": [0,29.2,1.59],
   "rod": [0.806,0.3],
   "axis": "z",
   "motion": {
    "channel": 4,
    "pivot": [0,30.6,1.19],
    "roll": 0.39
   },
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 5,
   "turn": 0
  },
  {
   "of": "silver",
   "at": [0,29.2,1.89],
   "rod": [0.897,0.14],
   "axis": "z",
   "motion": {
    "channel": 4,
    "pivot": [0,30.6,1.19],
    "roll": 0.39
   },
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 5,
   "turn": 0
  },
  {
   "of": "silver",
   "at": [-0.5,30.6,1.19],
   "rod": [0.25,1],
   "axis": "x",
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 5,
   "turn": 0
  },
  {
   "of": "silver",
   "at": [0,29.9,1.59],
   "size": [0.3,1.6,0.2],
   "motion": {
    "channel": 4,
    "pivot": [0,30.6,1.19],
    "roll": 0.39
   },
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 5,
   "turn": 0
  },
  {
   "of": "silver",
   "at": [0,30.6,0.79],
   "rod": [0.16,0.9],
   "axis": "z",
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 5,
   "turn": 0
  },
  {
   "of": "ebony",
   "at": [0,25.1,0.79],
   "rod": [0.65,0.3],
   "axis": "z",
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 5,
   "turn": 0
  },
  {
   "of": "leather",
   "at": [0,25.1,1.59],
   "rod": [0.806,0.3],
   "axis": "z",
   "motion": {
    "channel": 5,
    "pivot": [0,26.5,1.19],
    "roll": 0.39
   },
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 5,
   "turn": 0
  },
  {
   "of": "silver",
   "at": [0,25.1,1.89],
   "rod": [0.897,0.14],
   "axis": "z",
   "motion": {
    "channel": 5,
    "pivot": [0,26.5,1.19],
    "roll": 0.39
   },
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 5,
   "turn": 0
  },
  {
   "of": "silver",
   "at": [-0.5,26.5,1.19],
   "rod": [0.25,1],
   "axis": "x",
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 5,
   "turn": 0
  },
  {
   "of": "silver",
   "at": [0,25.8,1.59],
   "size": [0.3,1.6,0.2],
   "motion": {
    "channel": 5,
    "pivot": [0,26.5,1.19],
    "roll": 0.39
   },
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 5,
   "turn": 0
  },
  {
   "of": "silver",
   "at": [0,26.5,0.79],
   "rod": [0.16,0.9],
   "axis": "z",
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 5,
   "turn": 0
  },
  {
   "of": "ebony",
   "at": [0,21,0.79],
   "rod": [0.65,0.3],
   "axis": "z",
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 5,
   "turn": 0
  },
  {
   "of": "leather",
   "at": [0,21,1.59],
   "rod": [0.806,0.3],
   "axis": "z",
   "motion": {
    "channel": 6,
    "pivot": [0,22.4,1.19],
    "roll": 0.39
   },
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 5,
   "turn": 0
  },
  {
   "of": "silver",
   "at": [0,21,1.89],
   "rod": [0.897,0.14],
   "axis": "z",
   "motion": {
    "channel": 6,
    "pivot": [0,22.4,1.19],
    "roll": 0.39
   },
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 5,
   "turn": 0
  },
  {
   "of": "silver",
   "at": [-0.5,22.4,1.19],
   "rod": [0.25,1],
   "axis": "x",
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 5,
   "turn": 0
  },
  {
   "of": "silver",
   "at": [0,21.7,1.59],
   "size": [0.3,1.6,0.2],
   "motion": {
    "channel": 6,
    "pivot": [0,22.4,1.19],
    "roll": 0.39
   },
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 5,
   "turn": 0
  },
  {
   "of": "silver",
   "at": [0,22.4,0.79],
   "rod": [0.16,0.9],
   "axis": "z",
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 5,
   "turn": 0
  },
  {
   "of": "ebony",
   "at": [0,18,0.79],
   "rod": [0.55,0.3],
   "axis": "z",
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 6,
   "turn": -0.8203047484373349
  },
  {
   "of": "leather",
   "at": [0,18,1.59],
   "rod": [0.682,0.3],
   "axis": "z",
   "motion": {
    "channel": 7,
    "pivot": [0,19.4,1.19],
    "roll": 0.39
   },
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 6,
   "turn": -0.8203047484373349
  },
  {
   "of": "silver",
   "at": [0,18,1.89],
   "rod": [0.759,0.14],
   "axis": "z",
   "motion": {
    "channel": 7,
    "pivot": [0,19.4,1.19],
    "roll": 0.39
   },
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 6,
   "turn": -0.8203047484373349
  },
  {
   "of": "silver",
   "at": [-0.5,19.4,1.19],
   "rod": [0.25,1],
   "axis": "x",
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 6,
   "turn": -0.8203047484373349
  },
  {
   "of": "silver",
   "at": [0,18.7,1.59],
   "size": [0.3,1.6,0.2],
   "motion": {
    "channel": 7,
    "pivot": [0,19.4,1.19],
    "roll": 0.39
   },
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 6,
   "turn": -0.8203047484373349
  },
  {
   "of": "silver",
   "at": [0,19.4,0.79],
   "rod": [0.16,0.9],
   "axis": "z",
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 6,
   "turn": -0.8203047484373349
  },
  {
   "of": "ebony",
   "at": [0,14.5,0.79],
   "rod": [0.55,0.3],
   "axis": "z",
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 6,
   "turn": -0.8203047484373349
  },
  {
   "of": "leather",
   "at": [0,14.5,1.59],
   "rod": [0.682,0.3],
   "axis": "z",
   "motion": {
    "channel": 8,
    "pivot": [0,15.9,1.19],
    "roll": 0.39
   },
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 6,
   "turn": -0.8203047484373349
  },
  {
   "of": "silver",
   "at": [0,14.5,1.89],
   "rod": [0.759,0.14],
   "axis": "z",
   "motion": {
    "channel": 8,
    "pivot": [0,15.9,1.19],
    "roll": 0.39
   },
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 6,
   "turn": -0.8203047484373349
  },
  {
   "of": "silver",
   "at": [-0.5,15.9,1.19],
   "rod": [0.25,1],
   "axis": "x",
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 6,
   "turn": -0.8203047484373349
  },
  {
   "of": "silver",
   "at": [0,15.2,1.59],
   "size": [0.3,1.6,0.2],
   "motion": {
    "channel": 8,
    "pivot": [0,15.9,1.19],
    "roll": 0.39
   },
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 6,
   "turn": -0.8203047484373349
  },
  {
   "of": "silver",
   "at": [0,15.9,0.79],
   "rod": [0.16,0.9],
   "axis": "z",
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 6,
   "turn": -0.8203047484373349
  },
  {
   "of": "ebony",
   "at": [0,11,0.79],
   "rod": [0.55,0.3],
   "axis": "z",
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 6,
   "turn": -0.8203047484373349
  },
  {
   "of": "leather",
   "at": [0,11,1.59],
   "rod": [0.682,0.3],
   "axis": "z",
   "motion": {
    "channel": 9,
    "pivot": [0,12.4,1.19],
    "roll": 0.39
   },
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 6,
   "turn": -0.8203047484373349
  },
  {
   "of": "silver",
   "at": [0,11,1.89],
   "rod": [0.759,0.14],
   "axis": "z",
   "motion": {
    "channel": 9,
    "pivot": [0,12.4,1.19],
    "roll": 0.39
   },
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 6,
   "turn": -0.8203047484373349
  },
  {
   "of": "silver",
   "at": [-0.5,12.4,1.19],
   "rod": [0.25,1],
   "axis": "x",
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 6,
   "turn": -0.8203047484373349
  },
  {
   "of": "silver",
   "at": [0,11.7,1.59],
   "size": [0.3,1.6,0.2],
   "motion": {
    "channel": 9,
    "pivot": [0,12.4,1.19],
    "roll": 0.39
   },
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 6,
   "turn": -0.8203047484373349
  },
  {
   "of": "silver",
   "at": [0,12.4,0.79],
   "rod": [0.16,0.9],
   "axis": "z",
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 6,
   "turn": -0.8203047484373349
  },
  {
   "of": "ebony",
   "at": [0,46,0.79],
   "rod": [0.55,0.3],
   "axis": "z",
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 6,
   "turn": 1.0471975511965976
  },
  {
   "of": "leather",
   "at": [0,46,1.59],
   "rod": [0.682,0.3],
   "axis": "z",
   "motion": {
    "channel": 10,
    "pivot": [0,47.4,1.19],
    "roll": 0.39
   },
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 6,
   "turn": 1.0471975511965976
  },
  {
   "of": "silver",
   "at": [0,46,1.89],
   "rod": [0.759,0.14],
   "axis": "z",
   "motion": {
    "channel": 10,
    "pivot": [0,47.4,1.19],
    "roll": 0.39
   },
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 6,
   "turn": 1.0471975511965976
  },
  {
   "of": "silver",
   "at": [-0.5,47.4,1.19],
   "rod": [0.25,1],
   "axis": "x",
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 6,
   "turn": 1.0471975511965976
  },
  {
   "of": "silver",
   "at": [0,46.7,1.59],
   "size": [0.3,1.6,0.2],
   "motion": {
    "channel": 10,
    "pivot": [0,47.4,1.19],
    "roll": 0.39
   },
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 6,
   "turn": 1.0471975511965976
  },
  {
   "of": "silver",
   "at": [0,47.4,0.79],
   "rod": [0.16,0.9],
   "axis": "z",
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 6,
   "turn": 1.0471975511965976
  },
  {
   "of": "ebony",
   "at": [0,40.33333,0.79],
   "rod": [0.55,0.3],
   "axis": "z",
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 6,
   "turn": 1.0471975511965976
  },
  {
   "of": "leather",
   "at": [0,40.33333,1.59],
   "rod": [0.682,0.3],
   "axis": "z",
   "motion": {
    "channel": 11,
    "pivot": [0,41.73333,1.19],
    "roll": 0.39
   },
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 6,
   "turn": 1.0471975511965976
  },
  {
   "of": "silver",
   "at": [0,40.33333,1.89],
   "rod": [0.759,0.14],
   "axis": "z",
   "motion": {
    "channel": 11,
    "pivot": [0,41.73333,1.19],
    "roll": 0.39
   },
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 6,
   "turn": 1.0471975511965976
  },
  {
   "of": "silver",
   "at": [-0.5,41.73333,1.19],
   "rod": [0.25,1],
   "axis": "x",
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 6,
   "turn": 1.0471975511965976
  },
  {
   "of": "silver",
   "at": [0,41.03333,1.59],
   "size": [0.3,1.6,0.2],
   "motion": {
    "channel": 11,
    "pivot": [0,41.73333,1.19],
    "roll": 0.39
   },
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 6,
   "turn": 1.0471975511965976
  },
  {
   "of": "silver",
   "at": [0,41.73333,0.79],
   "rod": [0.16,0.9],
   "axis": "z",
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 6,
   "turn": 1.0471975511965976
  },
  {
   "of": "ebony",
   "at": [0,34.66667,0.79],
   "rod": [0.55,0.3],
   "axis": "z",
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 6,
   "turn": 1.0471975511965976
  },
  {
   "of": "leather",
   "at": [0,34.66667,1.59],
   "rod": [0.682,0.3],
   "axis": "z",
   "motion": {
    "channel": 12,
    "pivot": [0,36.06667,1.19],
    "roll": 0.39
   },
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 6,
   "turn": 1.0471975511965976
  },
  {
   "of": "silver",
   "at": [0,34.66667,1.89],
   "rod": [0.759,0.14],
   "axis": "z",
   "motion": {
    "channel": 12,
    "pivot": [0,36.06667,1.19],
    "roll": 0.39
   },
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 6,
   "turn": 1.0471975511965976
  },
  {
   "of": "silver",
   "at": [-0.5,36.06667,1.19],
   "rod": [0.25,1],
   "axis": "x",
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 6,
   "turn": 1.0471975511965976
  },
  {
   "of": "silver",
   "at": [0,35.36667,1.59],
   "size": [0.3,1.6,0.2],
   "motion": {
    "channel": 12,
    "pivot": [0,36.06667,1.19],
    "roll": 0.39
   },
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 6,
   "turn": 1.0471975511965976
  },
  {
   "of": "silver",
   "at": [0,36.06667,0.79],
   "rod": [0.16,0.9],
   "axis": "z",
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 6,
   "turn": 1.0471975511965976
  },
  {
   "of": "ebony",
   "at": [0,29,0.79],
   "rod": [0.55,0.3],
   "axis": "z",
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 7,
   "turn": 1.0471975511965976
  },
  {
   "of": "leather",
   "at": [0,29,1.59],
   "rod": [0.682,0.3],
   "axis": "z",
   "motion": {
    "channel": 13,
    "pivot": [0,30.4,1.19],
    "roll": 0.39
   },
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 7,
   "turn": 1.0471975511965976
  },
  {
   "of": "silver",
   "at": [0,29,1.89],
   "rod": [0.759,0.14],
   "axis": "z",
   "motion": {
    "channel": 13,
    "pivot": [0,30.4,1.19],
    "roll": 0.39
   },
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 7,
   "turn": 1.0471975511965976
  },
  {
   "of": "silver",
   "at": [-0.5,30.4,1.19],
   "rod": [0.25,1],
   "axis": "x",
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 7,
   "turn": 1.0471975511965976
  },
  {
   "of": "silver",
   "at": [0,29.7,1.59],
   "size": [0.3,1.6,0.2],
   "motion": {
    "channel": 13,
    "pivot": [0,30.4,1.19],
    "roll": 0.39
   },
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 7,
   "turn": 1.0471975511965976
  },
  {
   "of": "silver",
   "at": [0,30.4,0.79],
   "rod": [0.16,0.9],
   "axis": "z",
   "mount": {
    "x": 33.5,
    "y": 5.69,
    "tip": 1.5707963267948966
   },
   "piece": 7,
   "turn": 1.0471975511965976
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
  [33.5,5.69,0]
 ],
 "frames": [
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1,8,1,9,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1,8,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1],
  [0,1,1,1,2,1,3,1,4,1,5,1],
  [0,1,1,1,2,1,3,1,4,1],
  [0,1,1,1,2,1,3,1,5,1],
  [0,1,1,1,2,1,3,1],
  [0,1,1,1,2,1,3,1,10,1],
  [0,1,1,1,2,1],
  [0,1,1,1,2,1,11,1],
  [0,1,1,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1,8,1,9,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1,8,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1],
  [0,1,1,1,2,1,3,1,4,1,5,1],
  [0,1,1,1,2,1,3,1,4,1],
  [0,1,1,1,2,1,3,1,5,1],
  [0,1,1,1,2,1,3,1],
  [0,1,1,1,2,1,3,1,10,1],
  [0,1,1,1,2,1],
  [0,1,1,1,2,1,11,1],
  [0,1,1,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1,8,1,9,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1,8,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1],
  [0,1,1,1,2,1,3,1,4,1,5,1],
  [0,1,1,1,2,1,3,1,4,1],
  [0,1,1,1,2,1,3,1,5,1],
  [0,1,1,1,2,1,3,1],
  [0,1,1,1,2,1,3,1,10,1],
  [0,1,1,1,2,1],
  [0,1,1,1,2,1,11,1],
  [0,1,1,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1,8,1,9,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1,8,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1],
  [0,1,1,1,2,1,3,1,4,1,5,1],
  [0,1,1,1,2,1,3,1,4,1],
  [0,1,1,1,2,1,3,1,5,1],
  [0,1,1,1,2,1,3,1],
  [0,1,1,1,2,1,3,1,10,1],
  [0,1,1,1,2,1],
  [0,1,1,1,2,1,11,1],
  [0,1,1,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1,8,1,9,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1,8,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1],
  [0,1,1,1,2,1,3,1,4,1,5,1],
  [0,1,1,1,2,1,3,1,4,1],
  [0,1,1,1,2,1,3,1,5,1],
  [0,1,1,1,2,1,3,1],
  [0,1,1,1,2,1,3,1,10,1],
  [0,1,1,1,2,1],
  [0,1,1,1,2,1,11,1],
  [0,1,1,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1,8,1,9,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1,8,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1],
  [0,1,1,1,2,1,3,1,4,1,5,1,6,1,7,1],
  [0,1,1,1,2,1,3,1,4,1,5,1],
  [0,1,1,1,2,1,3,1,4,1],
  [0,1,1,1,2,1,3,1,5,1],
  [0,1,1,1,2,1,3,1],
  [0,1,1,1,2,1,3,1,10,1],
  [0,1,1,1,2,1],
  [0,1,1,1,2,1,11,1],
  [0,1,1,1],
  [0,1,2,1],
  [0,1,1,1,12,1],
  [0,1,2,1,3,1,4,1,5,1,6,1],
  [0,1,2,1,3,1,4,1,5,1,6,1,7,1],
  [0,1,1,1,2,1,3,1,4,1,5,1],
  [0,1,1,1,2,1,3,1,4,1],
  [0,1,1,1,2,1,3,1,5,1],
  [0,1,1,1,2,1,3,1],
  [0,1,1,1,2,1,3,1,10,1],
  [0,1,1,1,2,1],
  [0,1,1,1,2,1,11,1],
  [0,1,1,1],
  [0,1,2,1],
  [0,1,1,1,12,1],
  [0,1,2,1,3,1],
  [0,1,2,1,3,1,13,1],
  [0,1,1,1,3,1,4,1,5,1],
  [0,1,1,1,3,1,4,1],
  [0,1,1,1,3,1,5,1],
  [0,1,1,1,3,1],
  [0,1,1,1,3,1,10,1],
  [0,1,1,1,2,1,4,1],
  [0,1,1,1,2,1,4,1,11,1],
  [0,1,1,1,4,1],
  [0,1,2,1,4,1],
  [0,1,1,1,12,1],
  [0,1,2,1,3,1],
  [0,1,2,1,3,1,13,1],
  [0,1,1,1,3,1,4,1,5,1],
  [0,1,1,1,3,1,4,1],
  [0,1,1,1,3,1,5,1],
  [0,1,1,1,3,1],
  [0,1,1,1,3,1,10,1],
  [0,1,1,1,2,1,4,1],
  [0,1,1,1,2,1,4,1,11,1],
  [0,1,1,1,4,1],
  [0,1,2,1,4,1],
  [0,1,1,1,12,1],
  [0,1,2,1,3,1],
  [0,1,2,1,3,1,13,1],
  [0,1,1,1,3,1,4,1,5,1],
  [0,1,1,1,3,1,4,1],
  [0,1,1,1,3,1,5,1],
  [0,1,1,1,3,1],
  [0,1,1,1,3,1,10,1],
  [0,1,1,1,2,1,4,1],
  [0,1,1,1,2,1,4,1,11,1],
  [0,1,1,1,4,1],
  [0,1,2,1,4,1],
  [0,1,1,1,12,1],
  [0,1,2,1,3,1],
  [0,1,2,1,3,1,13,1],
  [0,1,1,1,3,1,4,1,5,1],
  [0,1,1,1,3,1,4,1],
  [0,1,1,1,3,1,5,1],
  [0,1,1,1,3,1]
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
    const place = () => {
      if (q.turn || q.offset) P.in({ x: q.offset || 0, turn: q.turn || 0 }, part);
      else part();
    };
    if (q.mount) P.in(q.mount, place);
    else place();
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
