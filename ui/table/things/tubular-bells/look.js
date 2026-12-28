// Generated from parts/look.js and the instrument's part list.
S88TableLook('tubular-bells', (() => {
'use strict';
const { path, draw, motions, handles, wear, outlets, frames } = {
 "draw": [
  {
   "of": "iron",
   "at": [0,6.5,0],
   "size": [90,4.6,6.4],
   "piece": -1
  },
  {
   "of": "iron",
   "at": [-44.9,6.5,0],
   "size": [5.4,4.8,54],
   "piece": -1
  },
  {
   "of": "rubber",
   "at": [-44.9,0.1,-25],
   "rod": [3.4,4.8],
   "axis": "y",
   "piece": -1
  },
  {
   "of": "iron",
   "at": [-44.9,7,-25],
   "size": [5.8,3.6,5.8],
   "piece": -1
  },
  {
   "of": "rubber",
   "at": [-44.9,0.1,25],
   "rod": [3.4,4.8],
   "axis": "y",
   "piece": -1
  },
  {
   "of": "iron",
   "at": [-44.9,7,25],
   "size": [5.8,3.6,5.8],
   "piece": -1
  },
  {
   "of": "iron",
   "at": [44.9,6.5,0],
   "size": [5.4,4.8,54],
   "piece": -1
  },
  {
   "of": "rubber",
   "at": [44.9,0.1,-25],
   "rod": [3.4,4.8],
   "axis": "y",
   "piece": -1
  },
  {
   "of": "iron",
   "at": [44.9,7,-25],
   "size": [5.8,3.6,5.8],
   "piece": -1
  },
  {
   "of": "rubber",
   "at": [44.9,0.1,25],
   "rod": [3.4,4.8],
   "axis": "y",
   "piece": -1
  },
  {
   "of": "iron",
   "at": [44.9,7,25],
   "size": [5.8,3.6,5.8],
   "piece": -1
  },
  {
   "of": "iron",
   "at": [-44.9,106.25,0],
   "size": [4.2,195.5,4.2],
   "piece": 0
  },
  {
   "of": "iron",
   "at": [-40.4,22.5,0],
   "size": [2.8,28,2.8],
   "piece": 0
  },
  {
   "of": "iron",
   "at": [44.9,106.25,0],
   "size": [4.2,195.5,4.2],
   "piece": 1
  },
  {
   "of": "iron",
   "at": [40.4,22.5,0],
   "size": [2.8,28,2.8],
   "piece": 1
  },
  {
   "of": "iron",
   "at": [0,201.2,0],
   "size": [94,5.6,16],
   "piece": 2
  },
  {
   "of": "iron",
   "at": [0,93.84,-10],
   "size": [85.6,3.4,2.8],
   "piece": 2
  },
  {
   "of": "iron",
   "at": [0,178,-9.2],
   "size": [82,2.2,1.6],
   "motion": {
    "channel": 21,
    "move": [0,0,-2.4]
   },
   "piece": 2
  },
  {
   "of": "redFelt",
   "at": [0,178,-7.8],
   "size": [82,2.8,1.4],
   "motion": {
    "channel": 21,
    "move": [0,0,-2.4]
   },
   "piece": 2
  },
  {
   "of": "springSteel",
   "at": [31,11.7,14],
   "size": [9,1.4,24],
   "motion": {
    "channel": 21,
    "pivot": [31,9.5,2],
    "roll": 0.26
   },
   "colour": "blue",
   "piece": 3
  },
  {
   "of": "rubber",
   "at": [31,12.7,21],
   "size": [9.5,1,9],
   "motion": {
    "channel": 21,
    "pivot": [31,9.5,2],
    "roll": 0.26
   },
   "colour": "blue",
   "piece": 3
  },
  {
   "of": "springSteel",
   "at": [40.5,14.5,-2],
   "rod": [0.55,165.5],
   "axis": "y",
   "motion": {
    "channel": 21,
    "move": [0,-2.2,0]
   },
   "colour": "blue",
   "piece": 3
  },
  {
   "of": "nylon",
   "at": [-38,192.8,4.4],
   "rod": [0.2,6.4],
   "axis": "y",
   "motion": {
    "channel": 0,
    "pivot": [-38,199,4.4],
    "roll": 0.035
   },
   "piece": 4
  },
  {
   "of": "brassLacquered",
   "at": [-38,38,4.4],
   "rings": [
    [1.9,0],
    [1.9,154],
    [1.72,154],
    [1.72,0],
    [1.9,0]
   ],
   "axis": "y",
   "motion": {
    "channel": 0,
    "pivot": [-38,199,4.4],
    "roll": 0.035
   },
   "colour": null,
   "piece": 4
  },
  {
   "of": "brass",
   "at": [-38,190.6,4.4],
   "rod": [2,2.2],
   "axis": "y",
   "motion": {
    "channel": 0,
    "pivot": [-38,199,4.4],
    "roll": 0.035
   },
   "piece": 4
  },
  {
   "of": "nylon",
   "at": [-34.2,192.8,-4.4],
   "rod": [0.2,6.4],
   "axis": "y",
   "motion": {
    "channel": 1,
    "pivot": [-34.2,199,-4.4],
    "roll": 0.035
   },
   "piece": 5
  },
  {
   "of": "brassLacquered",
   "at": [-34.2,42,-4.4],
   "rings": [
    [1.9,0],
    [1.9,150],
    [1.72,150],
    [1.72,0],
    [1.9,0]
   ],
   "axis": "y",
   "motion": {
    "channel": 1,
    "pivot": [-34.2,199,-4.4],
    "roll": 0.035
   },
   "colour": null,
   "piece": 5
  },
  {
   "of": "brass",
   "at": [-34.2,190.6,-4.4],
   "rod": [2,2.2],
   "axis": "y",
   "motion": {
    "channel": 1,
    "pivot": [-34.2,199,-4.4],
    "roll": 0.035
   },
   "piece": 5
  },
  {
   "of": "nylon",
   "at": [-30.4,192.8,4.4],
   "rod": [0.2,6.4],
   "axis": "y",
   "motion": {
    "channel": 2,
    "pivot": [-30.4,199,4.4],
    "roll": 0.035
   },
   "piece": 6
  },
  {
   "of": "brassLacquered",
   "at": [-30.4,46,4.4],
   "rings": [
    [1.9,0],
    [1.9,146],
    [1.72,146],
    [1.72,0],
    [1.9,0]
   ],
   "axis": "y",
   "motion": {
    "channel": 2,
    "pivot": [-30.4,199,4.4],
    "roll": 0.035
   },
   "colour": null,
   "piece": 6
  },
  {
   "of": "brass",
   "at": [-30.4,190.6,4.4],
   "rod": [2,2.2],
   "axis": "y",
   "motion": {
    "channel": 2,
    "pivot": [-30.4,199,4.4],
    "roll": 0.035
   },
   "piece": 6
  },
  {
   "of": "nylon",
   "at": [-26.6,192.8,-4.4],
   "rod": [0.2,6.4],
   "axis": "y",
   "motion": {
    "channel": 3,
    "pivot": [-26.6,199,-4.4],
    "roll": 0.035
   },
   "piece": 7
  },
  {
   "of": "brassLacquered",
   "at": [-26.6,50,-4.4],
   "rings": [
    [1.9,0],
    [1.9,142],
    [1.72,142],
    [1.72,0],
    [1.9,0]
   ],
   "axis": "y",
   "motion": {
    "channel": 3,
    "pivot": [-26.6,199,-4.4],
    "roll": 0.035
   },
   "colour": null,
   "piece": 7
  },
  {
   "of": "brass",
   "at": [-26.6,190.6,-4.4],
   "rod": [2,2.2],
   "axis": "y",
   "motion": {
    "channel": 3,
    "pivot": [-26.6,199,-4.4],
    "roll": 0.035
   },
   "piece": 7
  },
  {
   "of": "nylon",
   "at": [-22.8,192.8,4.4],
   "rod": [0.2,6.4],
   "axis": "y",
   "motion": {
    "channel": 4,
    "pivot": [-22.8,199,4.4],
    "roll": 0.035
   },
   "piece": 8
  },
  {
   "of": "brassLacquered",
   "at": [-22.8,54,4.4],
   "rings": [
    [1.9,0],
    [1.9,138],
    [1.72,138],
    [1.72,0],
    [1.9,0]
   ],
   "axis": "y",
   "motion": {
    "channel": 4,
    "pivot": [-22.8,199,4.4],
    "roll": 0.035
   },
   "colour": null,
   "piece": 8
  },
  {
   "of": "brass",
   "at": [-22.8,190.6,4.4],
   "rod": [2,2.2],
   "axis": "y",
   "motion": {
    "channel": 4,
    "pivot": [-22.8,199,4.4],
    "roll": 0.035
   },
   "piece": 8
  },
  {
   "of": "nylon",
   "at": [-15.2,192.8,4.4],
   "rod": [0.2,6.4],
   "axis": "y",
   "motion": {
    "channel": 5,
    "pivot": [-15.2,199,4.4],
    "roll": 0.035
   },
   "piece": 9
  },
  {
   "of": "brassLacquered",
   "at": [-15.2,58,4.4],
   "rings": [
    [1.9,0],
    [1.9,134],
    [1.72,134],
    [1.72,0],
    [1.9,0]
   ],
   "axis": "y",
   "motion": {
    "channel": 5,
    "pivot": [-15.2,199,4.4],
    "roll": 0.035
   },
   "colour": null,
   "piece": 9
  },
  {
   "of": "brass",
   "at": [-15.2,190.6,4.4],
   "rod": [2,2.2],
   "axis": "y",
   "motion": {
    "channel": 5,
    "pivot": [-15.2,199,4.4],
    "roll": 0.035
   },
   "piece": 9
  },
  {
   "of": "nylon",
   "at": [-11.4,192.8,-4.4],
   "rod": [0.2,6.4],
   "axis": "y",
   "motion": {
    "channel": 6,
    "pivot": [-11.4,199,-4.4],
    "roll": 0.035
   },
   "piece": 10
  },
  {
   "of": "brassLacquered",
   "at": [-11.4,62,-4.4],
   "rings": [
    [1.9,0],
    [1.9,130],
    [1.72,130],
    [1.72,0],
    [1.9,0]
   ],
   "axis": "y",
   "motion": {
    "channel": 6,
    "pivot": [-11.4,199,-4.4],
    "roll": 0.035
   },
   "colour": null,
   "piece": 10
  },
  {
   "of": "brass",
   "at": [-11.4,190.6,-4.4],
   "rod": [2,2.2],
   "axis": "y",
   "motion": {
    "channel": 6,
    "pivot": [-11.4,199,-4.4],
    "roll": 0.035
   },
   "piece": 10
  },
  {
   "of": "nylon",
   "at": [-7.6,192.8,4.4],
   "rod": [0.2,6.4],
   "axis": "y",
   "motion": {
    "channel": 7,
    "pivot": [-7.6,199,4.4],
    "roll": 0.035
   },
   "piece": 11
  },
  {
   "of": "brassLacquered",
   "at": [-7.6,66,4.4],
   "rings": [
    [1.9,0],
    [1.9,126],
    [1.72,126],
    [1.72,0],
    [1.9,0]
   ],
   "axis": "y",
   "motion": {
    "channel": 7,
    "pivot": [-7.6,199,4.4],
    "roll": 0.035
   },
   "colour": null,
   "piece": 11
  },
  {
   "of": "brass",
   "at": [-7.6,190.6,4.4],
   "rod": [2,2.2],
   "axis": "y",
   "motion": {
    "channel": 7,
    "pivot": [-7.6,199,4.4],
    "roll": 0.035
   },
   "piece": 11
  },
  {
   "of": "nylon",
   "at": [-3.8,192.8,-4.4],
   "rod": [0.2,6.4],
   "axis": "y",
   "motion": {
    "channel": 8,
    "pivot": [-3.8,199,-4.4],
    "roll": 0.035
   },
   "piece": 12
  },
  {
   "of": "brassLacquered",
   "at": [-3.8,70,-4.4],
   "rings": [
    [1.9,0],
    [1.9,122],
    [1.72,122],
    [1.72,0],
    [1.9,0]
   ],
   "axis": "y",
   "motion": {
    "channel": 8,
    "pivot": [-3.8,199,-4.4],
    "roll": 0.035
   },
   "colour": null,
   "piece": 12
  },
  {
   "of": "brass",
   "at": [-3.8,190.6,-4.4],
   "rod": [2,2.2],
   "axis": "y",
   "motion": {
    "channel": 8,
    "pivot": [-3.8,199,-4.4],
    "roll": 0.035
   },
   "piece": 12
  },
  {
   "of": "nylon",
   "at": [0,192.8,4.4],
   "rod": [0.2,6.4],
   "axis": "y",
   "motion": {
    "channel": 9,
    "pivot": [0,199,4.4],
    "roll": 0.035
   },
   "piece": 13
  },
  {
   "of": "brassLacquered",
   "at": [0,74,4.4],
   "rings": [
    [1.9,0],
    [1.9,118],
    [1.72,118],
    [1.72,0],
    [1.9,0]
   ],
   "axis": "y",
   "motion": {
    "channel": 9,
    "pivot": [0,199,4.4],
    "roll": 0.035
   },
   "colour": null,
   "piece": 13
  },
  {
   "of": "brass",
   "at": [0,190.6,4.4],
   "rod": [2,2.2],
   "axis": "y",
   "motion": {
    "channel": 9,
    "pivot": [0,199,4.4],
    "roll": 0.035
   },
   "piece": 13
  },
  {
   "of": "nylon",
   "at": [3.8,192.8,-4.4],
   "rod": [0.2,6.4],
   "axis": "y",
   "motion": {
    "channel": 10,
    "pivot": [3.8,199,-4.4],
    "roll": 0.035
   },
   "piece": 14
  },
  {
   "of": "brassLacquered",
   "at": [3.8,78,-4.4],
   "rings": [
    [1.9,0],
    [1.9,114],
    [1.72,114],
    [1.72,0],
    [1.9,0]
   ],
   "axis": "y",
   "motion": {
    "channel": 10,
    "pivot": [3.8,199,-4.4],
    "roll": 0.035
   },
   "colour": null,
   "piece": 14
  },
  {
   "of": "brass",
   "at": [3.8,190.6,-4.4],
   "rod": [2,2.2],
   "axis": "y",
   "motion": {
    "channel": 10,
    "pivot": [3.8,199,-4.4],
    "roll": 0.035
   },
   "piece": 14
  },
  {
   "of": "nylon",
   "at": [7.6,192.8,4.4],
   "rod": [0.2,6.4],
   "axis": "y",
   "motion": {
    "channel": 11,
    "pivot": [7.6,199,4.4],
    "roll": 0.035
   },
   "piece": 15
  },
  {
   "of": "brassLacquered",
   "at": [7.6,82,4.4],
   "rings": [
    [1.9,0],
    [1.9,110],
    [1.72,110],
    [1.72,0],
    [1.9,0]
   ],
   "axis": "y",
   "motion": {
    "channel": 11,
    "pivot": [7.6,199,4.4],
    "roll": 0.035
   },
   "colour": null,
   "piece": 15
  },
  {
   "of": "brass",
   "at": [7.6,190.6,4.4],
   "rod": [2,2.2],
   "axis": "y",
   "motion": {
    "channel": 11,
    "pivot": [7.6,199,4.4],
    "roll": 0.035
   },
   "piece": 15
  },
  {
   "of": "nylon",
   "at": [15.2,192.8,4.4],
   "rod": [0.2,6.4],
   "axis": "y",
   "motion": {
    "channel": 12,
    "pivot": [15.2,199,4.4],
    "roll": 0.035
   },
   "piece": 16
  },
  {
   "of": "brassLacquered",
   "at": [15.2,86,4.4],
   "rings": [
    [1.9,0],
    [1.9,106],
    [1.72,106],
    [1.72,0],
    [1.9,0]
   ],
   "axis": "y",
   "motion": {
    "channel": 12,
    "pivot": [15.2,199,4.4],
    "roll": 0.035
   },
   "colour": null,
   "piece": 16
  },
  {
   "of": "brass",
   "at": [15.2,190.6,4.4],
   "rod": [2,2.2],
   "axis": "y",
   "motion": {
    "channel": 12,
    "pivot": [15.2,199,4.4],
    "roll": 0.035
   },
   "piece": 16
  },
  {
   "of": "nylon",
   "at": [19,192.8,-4.4],
   "rod": [0.2,6.4],
   "axis": "y",
   "motion": {
    "channel": 13,
    "pivot": [19,199,-4.4],
    "roll": 0.035
   },
   "piece": 17
  },
  {
   "of": "brassLacquered",
   "at": [19,90,-4.4],
   "rings": [
    [1.9,0],
    [1.9,102],
    [1.72,102],
    [1.72,0],
    [1.9,0]
   ],
   "axis": "y",
   "motion": {
    "channel": 13,
    "pivot": [19,199,-4.4],
    "roll": 0.035
   },
   "colour": null,
   "piece": 17
  },
  {
   "of": "brass",
   "at": [19,190.6,-4.4],
   "rod": [2,2.2],
   "axis": "y",
   "motion": {
    "channel": 13,
    "pivot": [19,199,-4.4],
    "roll": 0.035
   },
   "piece": 17
  },
  {
   "of": "nylon",
   "at": [22.8,192.8,4.4],
   "rod": [0.2,6.4],
   "axis": "y",
   "motion": {
    "channel": 14,
    "pivot": [22.8,199,4.4],
    "roll": 0.035
   },
   "piece": 18
  },
  {
   "of": "brassLacquered",
   "at": [22.8,94,4.4],
   "rings": [
    [1.9,0],
    [1.9,98],
    [1.72,98],
    [1.72,0],
    [1.9,0]
   ],
   "axis": "y",
   "motion": {
    "channel": 14,
    "pivot": [22.8,199,4.4],
    "roll": 0.035
   },
   "colour": null,
   "piece": 18
  },
  {
   "of": "brass",
   "at": [22.8,190.6,4.4],
   "rod": [2,2.2],
   "axis": "y",
   "motion": {
    "channel": 14,
    "pivot": [22.8,199,4.4],
    "roll": 0.035
   },
   "piece": 18
  },
  {
   "of": "nylon",
   "at": [26.6,192.8,-4.4],
   "rod": [0.2,6.4],
   "axis": "y",
   "motion": {
    "channel": 15,
    "pivot": [26.6,199,-4.4],
    "roll": 0.035
   },
   "piece": 19
  },
  {
   "of": "brassLacquered",
   "at": [26.6,98,-4.4],
   "rings": [
    [1.9,0],
    [1.9,94],
    [1.72,94],
    [1.72,0],
    [1.9,0]
   ],
   "axis": "y",
   "motion": {
    "channel": 15,
    "pivot": [26.6,199,-4.4],
    "roll": 0.035
   },
   "colour": null,
   "piece": 19
  },
  {
   "of": "brass",
   "at": [26.6,190.6,-4.4],
   "rod": [2,2.2],
   "axis": "y",
   "motion": {
    "channel": 15,
    "pivot": [26.6,199,-4.4],
    "roll": 0.035
   },
   "piece": 19
  },
  {
   "of": "nylon",
   "at": [30.4,192.8,4.4],
   "rod": [0.2,6.4],
   "axis": "y",
   "motion": {
    "channel": 16,
    "pivot": [30.4,199,4.4],
    "roll": 0.035
   },
   "piece": 20
  },
  {
   "of": "brassLacquered",
   "at": [30.4,102,4.4],
   "rings": [
    [1.9,0],
    [1.9,90],
    [1.72,90],
    [1.72,0],
    [1.9,0]
   ],
   "axis": "y",
   "motion": {
    "channel": 16,
    "pivot": [30.4,199,4.4],
    "roll": 0.035
   },
   "colour": null,
   "piece": 20
  },
  {
   "of": "brass",
   "at": [30.4,190.6,4.4],
   "rod": [2,2.2],
   "axis": "y",
   "motion": {
    "channel": 16,
    "pivot": [30.4,199,4.4],
    "roll": 0.035
   },
   "piece": 20
  },
  {
   "of": "nylon",
   "at": [38,192.8,4.4],
   "rod": [0.2,6.4],
   "axis": "y",
   "motion": {
    "channel": 17,
    "pivot": [38,199,4.4],
    "roll": 0.035
   },
   "piece": 21
  },
  {
   "of": "brassLacquered",
   "at": [38,106,4.4],
   "rings": [
    [1.9,0],
    [1.9,86],
    [1.72,86],
    [1.72,0],
    [1.9,0]
   ],
   "axis": "y",
   "motion": {
    "channel": 17,
    "pivot": [38,199,4.4],
    "roll": 0.035
   },
   "colour": null,
   "piece": 21
  },
  {
   "of": "brass",
   "at": [38,190.6,4.4],
   "rod": [2,2.2],
   "axis": "y",
   "motion": {
    "channel": 17,
    "pivot": [38,199,4.4],
    "roll": 0.035
   },
   "piece": 21
  },
  {
   "of": "maple",
   "at": [0,197.5,14],
   "rod": [0.6,31],
   "axis": "z",
   "motion": {
    "vector": 18
   },
   "piece": 22
  },
  {
   "of": "leather",
   "at": [0,197.5,10.2],
   "rod": [2.2,7.6],
   "axis": "z",
   "motion": {
    "vector": 18
   },
   "colour": "blue",
   "piece": 22
  }
 ],
 "motions": {},
 "handles": [],
 "wear": {
  "tubes0": {
   "channel": 0,
   "note": 60,
   "loss": 1
  },
  "tubes1": {
   "channel": 1,
   "note": 61,
   "loss": 1
  },
  "tubes2": {
   "channel": 2,
   "note": 62,
   "loss": 1
  },
  "tubes3": {
   "channel": 3,
   "note": 63,
   "loss": 1
  },
  "tubes4": {
   "channel": 4,
   "note": 64,
   "loss": 1
  },
  "tubes5": {
   "channel": 5,
   "note": 65,
   "loss": 1
  },
  "tubes6": {
   "channel": 6,
   "note": 66,
   "loss": 1
  },
  "tubes7": {
   "channel": 7,
   "note": 67,
   "loss": 1
  },
  "tubes8": {
   "channel": 8,
   "note": 68,
   "loss": 1
  },
  "tubes9": {
   "channel": 9,
   "note": 69,
   "loss": 1
  },
  "tubes10": {
   "channel": 10,
   "note": 70,
   "loss": 1
  },
  "tubes11": {
   "channel": 11,
   "note": 71,
   "loss": 1
  },
  "tubes12": {
   "channel": 12,
   "note": 72,
   "loss": 1
  },
  "tubes13": {
   "channel": 13,
   "note": 73,
   "loss": 1
  },
  "tubes14": {
   "channel": 14,
   "note": 74,
   "loss": 1
  },
  "tubes15": {
   "channel": 15,
   "note": 75,
   "loss": 1
  },
  "tubes16": {
   "channel": 16,
   "note": 76,
   "loss": 1
  },
  "tubes17": {
   "channel": 17,
   "note": 77,
   "loss": 1
  }
 },
 "outlets": [
  [-38,192,4.4],
  [-34.2,192,-4.4],
  [-30.4,192,4.4],
  [-26.6,192,-4.4],
  [-22.8,192,4.4],
  [-15.2,192,4.4],
  [-11.4,192,-4.4],
  [-7.6,192,4.4],
  [-3.8,192,-4.4],
  [0,192,4.4],
  [3.8,192,-4.4],
  [7.6,192,4.4],
  [15.2,192,4.4],
  [19,192,-4.4],
  [22.8,192,4.4],
  [26.6,192,-4.4],
  [30.4,192,4.4],
  [38,192,4.4]
 ],
 "frames": [
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [0,1,18,-38,19,-4.5,20,-4.1,21,1],
  [1,1,18,-34.2,19,-4.5,20,-12.9,21,1],
  [2,1,18,-30.4,19,-4.5,20,-4.1,21,1],
  [3,1,18,-26.6,19,-4.5,20,-12.9,21,1],
  [4,1,18,-22.8,19,-4.5,20,-4.1,21,1],
  [5,1,18,-15.2,19,-4.5,20,-4.1,21,1],
  [6,1,18,-11.4,19,-4.5,20,-12.9,21,1],
  [7,1,18,-7.6,19,-4.5,20,-4.1,21,1],
  [8,1,18,-3.8,19,-4.5,20,-12.9,21,1],
  [9,1,19,-4.5,20,-4.1,21,1],
  [10,1,18,3.8,19,-4.5,20,-12.9,21,1],
  [11,1,18,7.6,19,-4.5,20,-4.1,21,1],
  [12,1,18,15.2,19,-4.5,20,-4.1,21,1],
  [13,1,18,19,19,-4.5,20,-12.9,21,1],
  [14,1,18,22.8,19,-4.5,20,-4.1,21,1],
  [15,1,18,26.6,19,-4.5,20,-12.9,21,1],
  [16,1,18,30.4,19,-4.5,20,-4.1,21,1],
  [17,1,18,38,19,-4.5,20,-4.1,21,1],
  [17,1,18,38,19,-4.5,20,-4.1,21,1],
  [17,1,18,38,19,-4.5,20,-4.1,21,1],
  [17,1,18,38,19,-4.5,20,-4.1,21,1],
  [17,1,18,38,19,-4.5,20,-4.1,21,1],
  [17,1,18,38,19,-4.5,20,-4.1,21,1],
  [17,1,18,38,19,-4.5,20,-4.1,21,1],
  [17,1,18,38,19,-4.5,20,-4.1,21,1],
  [17,1,18,38,19,-4.5,20,-4.1,21,1],
  [17,1,18,38,19,-4.5,20,-4.1,21,1],
  [17,1,18,38,19,-4.5,20,-4.1,21,1],
  [17,1,18,38,19,-4.5,20,-4.1,21,1],
  [17,1,18,38,19,-4.5,20,-4.1,21,1],
  [17,1,18,38,19,-4.5,20,-4.1,21,1],
  [17,1,18,38,19,-4.5,20,-4.1,21,1],
  [17,1,18,38,19,-4.5,20,-4.1,21,1],
  [17,1,18,38,19,-4.5,20,-4.1,21,1],
  [17,1,18,38,19,-4.5,20,-4.1,21,1],
  [17,1,18,38,19,-4.5,20,-4.1,21,1],
  [17,1,18,38,19,-4.5,20,-4.1,21,1],
  [17,1,18,38,19,-4.5,20,-4.1,21,1],
  [17,1,18,38,19,-4.5,20,-4.1,21,1],
  [17,1,18,38,19,-4.5,20,-4.1,21,1],
  [17,1,18,38,19,-4.5,20,-4.1,21,1],
  [17,1,18,38,19,-4.5,20,-4.1,21,1],
  [17,1,18,38,19,-4.5,20,-4.1,21,1],
  [17,1,18,38,19,-4.5,20,-4.1,21,1],
  [17,1,18,38,19,-4.5,20,-4.1,21,1],
  [17,1,18,38,19,-4.5,20,-4.1,21,1],
  [17,1,18,38,19,-4.5,20,-4.1,21,1],
  [17,1,18,38,19,-4.5,20,-4.1,21,1],
  [17,1,18,38,19,-4.5,20,-4.1,21,1],
  [17,1,18,38,19,-4.5,20,-4.1,21,1],
  [17,1,18,38,19,-4.5,20,-4.1,21,1],
  [17,1,18,38,19,-4.5,20,-4.1,21,1],
  [17,1,18,38,19,-4.5,20,-4.1,21,1],
  [17,1,18,38,19,-4.5,20,-4.1,21,1],
  [17,1,18,38,19,-4.5,20,-4.1,21,1],
  [17,1,18,38,19,-4.5,20,-4.1,21,1],
  [17,1,18,38,19,-4.5,20,-4.1,21,1],
  [17,1,18,38,19,-4.5,20,-4.1,21,1],
  [17,1,18,38,19,-4.5,20,-4.1,21,1],
  [17,1,18,38,19,-4.5,20,-4.1,21,1],
  [17,1,18,38,19,-4.5,20,-4.1,21,1],
  [17,1,18,38,19,-4.5,20,-4.1,21,1],
  [17,1,18,38,19,-4.5,20,-4.1,21,1],
  [17,1,18,38,19,-4.5,20,-4.1,21,1],
  [17,1,18,38,19,-4.5,20,-4.1,21,1],
  [17,1,18,38,19,-4.5,20,-4.1,21,1],
  [17,1,18,38,19,-4.5,20,-4.1,21,1],
  [17,1,18,38,19,-4.5,20,-4.1,21,1]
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
