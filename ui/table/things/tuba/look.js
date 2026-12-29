// Generated from parts/look.js and the instrument's part list.
S88TableLook('tuba', (() => {
'use strict';
const { stand, path, draw, motions, handles, wear, outlets, frames, play } = {
 "path": [
  [-31,69,0,0],
  [-16,69,0,0.027212],
  [-4.6,69,0,0.0478931],
  [-4.4,63,-4.5,0.0615039],
  [-4.6,31.98381,-4.5,0.1177726],
  [-4.53851,31.35953,-4.5,0.1189106],
  [-4.35641,30.75923,-4.5,0.1200486],
  [-4.0607,30.20599,-4.5,0.1211866],
  [-3.66274,29.72107,-4.5,0.1223247],
  [-3.17782,29.32311,-4.5,0.1234627],
  [-2.62459,29.0274,-4.5,0.1246007],
  [-2.02429,28.8453,-4.5,0.1257387],
  [-1.4,28.78381,-4.5,0.1268767],
  [-0.77571,28.8453,-4.5,0.1280148],
  [-0.17541,29.0274,-4.5,0.1291528],
  [0.37782,29.32311,-4.5,0.1302908],
  [0.86274,29.72107,-4.5,0.1314288],
  [1.2607,30.20599,-4.5,0.1325669],
  [1.55641,30.75923,-4.5,0.1337049],
  [1.73851,31.35953,-4.5,0.1348429],
  [1.8,31.98381,-4.5,0.1359809],
  [1.8,53,-4.5,0.1741071],
  [1.67703,54.24858,-4.5,0.1763831],
  [1.31283,55.44917,-4.5,0.1786592],
  [0.72141,56.55565,-4.5,0.1809352],
  [-0.07452,57.52548,-4.5,0.1832112],
  [-1.04435,58.32141,-4.5,0.1854873],
  [-2.15083,58.91283,-4.5,0.1877633],
  [-3.35142,59.27703,-4.5,0.1900394],
  [-4.6,59.4,-4.5,0.1923154],
  [-5.84858,59.27703,-4.5,0.1945915],
  [-7.04917,58.91283,-4.5,0.1968675],
  [-8.15565,58.32141,-4.5,0.1991436],
  [-9.12548,57.52548,-4.5,0.2014196],
  [-9.92141,56.55565,-4.5,0.2036957],
  [-10.51283,55.44917,-4.5,0.2059717],
  [-10.87703,54.24858,-4.5,0.2082478],
  [-11,53,-4.5,0.2105238],
  [-11,31.98381,-4.5,0.2486499],
  [-10.81554,30.11095,-4.5,0.252064],
  [-10.26924,28.31005,-4.5,0.2554781],
  [-9.38211,26.65034,-4.5,0.2588921],
  [-8.18823,25.19559,-4.5,0.2623062],
  [-6.73347,24.00171,-4.5,0.2657203],
  [-5.07376,23.11457,-4.5,0.2691343],
  [-3.27287,22.56828,-4.5,0.2725484],
  [-1.4,22.38381,-4.5,0.2759625],
  [0.47287,22.56828,-4.5,0.2793766],
  [2.27376,23.11457,-4.5,0.2827906],
  [3.93347,24.00171,-4.5,0.2862047],
  [5.38823,25.19559,-4.5,0.2896188],
  [6.58211,26.65034,-4.5,0.2930328],
  [7.46924,28.31005,-4.5,0.2964469],
  [8.01554,30.11095,-4.5,0.299861],
  [8.2,31.98381,-4.5,0.303275],
  [8.2,53,-4.5,0.3414012],
  [7.95405,55.49716,-4.5,0.3459533],
  [7.22566,57.89835,-4.5,0.3505054],
  [6.04281,60.1113,-4.5,0.3550575],
  [4.45097,62.05097,-4.5,0.3596095],
  [2.5113,63.64281,-4.5,0.3641616],
  [0.29835,64.82566,-4.5,0.3687137],
  [-2.10284,65.55405,-4.5,0.3732658],
  [-4.6,65.8,-4.5,0.3778179],
  [-7.09716,65.55405,-4.5,0.38237],
  [-9.49835,64.82566,-4.5,0.3869221],
  [-11.7113,63.64281,-4.5,0.3914742],
  [-13.65097,62.05097,-4.5,0.3960263],
  [-15.24281,60.1113,-4.5,0.4005784],
  [-16.42566,57.89835,-4.5,0.4051305],
  [-17.15405,55.49716,-4.5,0.4096825],
  [-17.4,53,-4.5,0.4142346],
  [-17.4,31.98381,-4.5,0.4523608],
  [-17.09256,28.86237,-4.5,0.4580509],
  [-16.18207,25.86088,-4.5,0.463741],
  [-14.70351,23.09469,-4.5,0.4694311],
  [-12.71371,20.67011,-4.5,0.4751212],
  [-10.28912,18.6803,-4.5,0.4808113],
  [-7.52293,17.20174,-4.5,0.4865015],
  [-4.52145,16.29125,-4.5,0.4921916],
  [-1.4,15.98381,-4.5,0.4978817],
  [1.72145,16.29125,-4.5,0.5035718],
  [4.72293,17.20174,-4.5,0.5092619],
  [7.48912,18.6803,-4.5,0.514952],
  [9.91371,20.67011,-4.5,0.5206421],
  [11.90351,23.09469,-4.5,0.5263323],
  [13.38207,25.86088,-4.5,0.5320224],
  [14.29256,28.86237,-4.5,0.5377125],
  [14.6,31.98381,-4.5,0.5434026],
  [14.6,53,-4.5,0.5815287],
  [14.23108,56.74573,-4.5,0.5883569],
  [13.13849,60.34752,-4.5,0.595185],
  [11.36422,63.66695,-4.5,0.6020132],
  [8.97645,66.57645,-4.5,0.6088413],
  [6.06695,68.96422,-4.5,0.6156694],
  [2.74752,70.73849,-4.5,0.6224976],
  [-0.85427,71.83108,-4.5,0.6293257],
  [-4.6,72.2,-4.5,0.6361538],
  [-8.34573,71.83108,-4.5,0.642982],
  [-11.94752,70.73849,-4.5,0.6498101],
  [-15.26695,68.96422,-4.5,0.6566383],
  [-18.17645,66.57645,-4.5,0.6634664],
  [-20.56422,63.66695,-4.5,0.6702945],
  [-22.33849,60.34752,-4.5,0.6771227],
  [-23.43108,56.74573,-4.5,0.6839508],
  [-23.8,53,-4.5,0.6907789],
  [-23.8,31.98381,-4.5,0.7289051],
  [-23.36959,27.61379,-4.5,0.7368712],
  [-22.0949,23.41171,-4.5,0.7448374],
  [-20.02492,19.53904,-4.5,0.7528036],
  [-17.23919,16.14462,-4.5,0.7607697],
  [-13.84477,13.3589,-4.5,0.7687359],
  [-9.97211,11.28891,-4.5,0.776702],
  [-5.77002,10.01422,-4.5,0.7846682],
  [-1.4,9.58381,-4.5,0.7926344],
  [2.97002,10.01422,-4.5,0.8006005],
  [7.17211,11.28891,-4.5,0.8085667],
  [11.04477,13.3589,-4.5,0.8165328],
  [14.43919,16.14462,-4.5,0.824499],
  [17.22492,19.53904,-4.5,0.8324652],
  [19.2949,23.41171,-4.5,0.8404313],
  [20.56959,27.61379,-4.5,0.8483975],
  [21,31.98381,-4.5,0.8563636],
  [21,110.98381,-4.5,1]
 ],
 "draw": [
  {
   "of": "rubber",
   "at": [-37.5,69,0],
   "rod": [2.1,5.5],
   "axis": "x",
   "piece": -1
  },
  {
   "of": "copper",
   "at": [-37.5,69,0],
   "rod": [2.4,0.4],
   "axis": "x",
   "piece": -1
  },
  {
   "of": "copper",
   "at": [-36.6,69,0],
   "rod": [2.4,0.4],
   "axis": "x",
   "piece": -1
  },
  {
   "of": "copper",
   "at": [-35.7,69,0],
   "rod": [2.4,0.4],
   "axis": "x",
   "piece": -1
  },
  {
   "of": "copper",
   "at": [-34.8,69,0],
   "rod": [2.4,0.4],
   "axis": "x",
   "piece": -1
  },
  {
   "of": "copper",
   "at": [-33.9,69,0],
   "rod": [2.4,0.4],
   "axis": "x",
   "piece": -1
  },
  {
   "of": "copper",
   "at": [-33,69,0],
   "rod": [2.4,0.4],
   "axis": "x",
   "piece": -1
  },
  {
   "of": "rubber",
   "at": [-31.7,68.24,-1.8],
   "rod": [0.7,3.6],
   "axis": "z",
   "motion": "lower",
   "colour": "blue",
   "piece": -1
  },
  {
   "of": "rubber",
   "at": [-31.7,69.76,-1.8],
   "rod": [0.7,3.6],
   "axis": "z",
   "motion": "upper",
   "colour": "blue",
   "piece": -1
  },
  {
   "of": "silver",
   "at": [-31,69,0],
   "rings": [
    [1.6,0],
    [2.275,0],
    [2.5,0.2],
    [2.5,0.6],
    [2.15,0.8],
    [1.95,4.3],
    [0.864,5],
    [0.76032,9.5],
    [0.63936,9.5],
    [0.41,4.4],
    [0.41,4],
    [1.408,2.24],
    [1.6,0]
   ],
   "axis": "x",
   "piece": 0
  },
  {
   "of": "silver",
   "at": [-21.5,69,0],
   "rod": [1.2,4.5],
   "axis": "x",
   "piece": 0
  },
  {
   "of": "brassLacquered",
   "at": [0,0,0],
   "line": [
    [-21.5,69,0],
    [-16,69,0]
   ],
   "radius": 1.03,
   "piece": 1
  },
  {
   "of": "brass",
   "at": [-16,61.25,0],
   "rod": [1.65,15.5],
   "axis": "y",
   "piece": 2
  },
  {
   "of": "nickelSilver",
   "at": [-16,61.25,0],
   "rod": [1.7,0.6],
   "axis": "y",
   "piece": 2
  },
  {
   "of": "nickelSilver",
   "at": [-16,76.15,0],
   "rod": [1.7,0.6],
   "axis": "y",
   "piece": 2
  },
  {
   "of": "brass",
   "at": [-16,76.75,0],
   "rod": [1.176,2.9],
   "axis": "y",
   "piece": 2
  },
  {
   "of": "damperFelt",
   "at": [-16,79.65,0],
   "rod": [1,0.2],
   "axis": "y",
   "piece": 2
  },
  {
   "of": "nickelSilver",
   "at": [-16,75.25,0],
   "rod": [0.3,6.5],
   "axis": "y",
   "motion": 0,
   "piece": 2
  },
  {
   "of": "nickelSilver",
   "at": [-16,81.75,0],
   "rod": [1.25,0.3],
   "axis": "y",
   "motion": 0,
   "piece": 2
  },
  {
   "of": "rubber",
   "at": [-16,82.05,0],
   "rod": [1.25,0.6],
   "axis": "y",
   "motion": 0,
   "colour": "blue",
   "piece": 2
  },
  {
   "of": "nickelSilver",
   "at": [-16,40.2159,3.68],
   "rings": [
    [1.03,0],
    [1.105,0],
    [1.105,19.86881],
    [1.03,19.86881]
   ],
   "axis": "y",
   "motion": null,
   "colour": null,
   "piece": 3
  },
  {
   "of": "nickelSilver",
   "at": [-17.5288,40.2159,3.68],
   "rings": [
    [1.03,0],
    [1.105,0],
    [1.105,19.86881],
    [1.03,19.86881]
   ],
   "axis": "y",
   "motion": null,
   "colour": null,
   "piece": 3
  },
  {
   "of": "brassLacquered",
   "at": [0,0,0],
   "line": [
    [-16,64.5,0],
    [-16.1,64.5,3.68],
    [-16,36.90443,3.68],
    [-16.05209,36.50875,3.68],
    [-16.20482,36.14003,3.68],
    [-16.44778,35.82341,3.68],
    [-16.7644,35.58045,3.68],
    [-17.13312,35.42773,3.68],
    [-17.5288,35.37563,3.68],
    [-17.92448,35.42773,3.68],
    [-18.2932,35.58045,3.68],
    [-18.60982,35.82341,3.68],
    [-18.85278,36.14003,3.68],
    [-19.00551,36.50875,3.68],
    [-19.0576,36.90443,3.68],
    [-19.0576,64.5,3.68],
    [-16.1,67.5576,3.68],
    [-16,67.5576,0]
   ],
   "radius": 1.03,
   "piece": 3
  },
  {
   "of": "brassLacquered",
   "at": [0,0,0],
   "line": [
    [-16,69,0],
    [-12.2,69,0]
   ],
   "radius": 1.03,
   "piece": 4
  },
  {
   "of": "brass",
   "at": [-12.2,61.25,0],
   "rod": [1.65,15.5],
   "axis": "y",
   "piece": 4
  },
  {
   "of": "nickelSilver",
   "at": [-12.2,61.25,0],
   "rod": [1.7,0.6],
   "axis": "y",
   "piece": 4
  },
  {
   "of": "nickelSilver",
   "at": [-12.2,76.15,0],
   "rod": [1.7,0.6],
   "axis": "y",
   "piece": 4
  },
  {
   "of": "brass",
   "at": [-12.2,76.75,0],
   "rod": [1.176,2.9],
   "axis": "y",
   "piece": 4
  },
  {
   "of": "damperFelt",
   "at": [-12.2,79.65,0],
   "rod": [1,0.2],
   "axis": "y",
   "piece": 4
  },
  {
   "of": "nickelSilver",
   "at": [-12.2,75.25,0],
   "rod": [0.3,6.5],
   "axis": "y",
   "motion": 1,
   "piece": 4
  },
  {
   "of": "nickelSilver",
   "at": [-12.2,81.75,0],
   "rod": [1.25,0.3],
   "axis": "y",
   "motion": 1,
   "piece": 4
  },
  {
   "of": "rubber",
   "at": [-12.2,82.05,0],
   "rod": [1.25,0.6],
   "axis": "y",
   "motion": 1,
   "colour": "blue",
   "piece": 4
  },
  {
   "of": "nickelSilver",
   "at": [-12.2,57.48546,5.98],
   "rings": [
    [1.03,0],
    [1.105,0],
    [1.105,5.73917],
    [1.03,5.73917]
   ],
   "axis": "y",
   "motion": null,
   "colour": null,
   "piece": 5
  },
  {
   "of": "nickelSilver",
   "at": [-13.7288,57.48546,5.98],
   "rings": [
    [1.03,0],
    [1.105,0],
    [1.105,5.73917],
    [1.03,5.73917]
   ],
   "axis": "y",
   "motion": null,
   "colour": null,
   "piece": 5
  },
  {
   "of": "brassLacquered",
   "at": [0,0,0],
   "line": [
    [-12.2,64.5,0],
    [-12.3,64.5,5.98],
    [-12.2,56.52893,5.98],
    [-12.25209,56.13325,5.98],
    [-12.40482,55.76453,5.98],
    [-12.64778,55.44791,5.98],
    [-12.9644,55.20495,5.98],
    [-13.33312,55.05223,5.98],
    [-13.7288,55.00013,5.98],
    [-14.12448,55.05223,5.98],
    [-14.4932,55.20495,5.98],
    [-14.80982,55.44791,5.98],
    [-15.05278,55.76453,5.98],
    [-15.20551,56.13325,5.98],
    [-15.2576,56.52893,5.98],
    [-15.2576,64.5,5.98],
    [-12.3,67.5576,5.98],
    [-12.2,67.5576,0]
   ],
   "radius": 1.03,
   "piece": 5
  },
  {
   "of": "brassLacquered",
   "at": [0,0,0],
   "line": [
    [-12.2,69,0],
    [-8.4,69,0]
   ],
   "radius": 1.03,
   "piece": 6
  },
  {
   "of": "brass",
   "at": [-8.4,61.25,0],
   "rod": [1.65,15.5],
   "axis": "y",
   "piece": 6
  },
  {
   "of": "nickelSilver",
   "at": [-8.4,61.25,0],
   "rod": [1.7,0.6],
   "axis": "y",
   "piece": 6
  },
  {
   "of": "nickelSilver",
   "at": [-8.4,76.15,0],
   "rod": [1.7,0.6],
   "axis": "y",
   "piece": 6
  },
  {
   "of": "brass",
   "at": [-8.4,76.75,0],
   "rod": [1.176,2.9],
   "axis": "y",
   "piece": 6
  },
  {
   "of": "damperFelt",
   "at": [-8.4,79.65,0],
   "rod": [1,0.2],
   "axis": "y",
   "piece": 6
  },
  {
   "of": "nickelSilver",
   "at": [-8.4,75.25,0],
   "rod": [0.3,6.5],
   "axis": "y",
   "motion": 2,
   "piece": 6
  },
  {
   "of": "nickelSilver",
   "at": [-8.4,81.75,0],
   "rod": [1.25,0.3],
   "axis": "y",
   "motion": 2,
   "piece": 6
  },
  {
   "of": "rubber",
   "at": [-8.4,82.05,0],
   "rod": [1.25,0.6],
   "axis": "y",
   "motion": 2,
   "colour": "blue",
   "piece": 6
  },
  {
   "of": "nickelSilver",
   "at": [-8.4,28.1115,8.28],
   "rings": [
    [1.03,0],
    [1.105,0],
    [1.105,29.77241],
    [1.03,29.77241]
   ],
   "axis": "y",
   "motion": null,
   "colour": null,
   "piece": 7
  },
  {
   "of": "nickelSilver",
   "at": [-6.8712,28.1115,8.28],
   "rings": [
    [1.03,0],
    [1.105,0],
    [1.105,29.77241],
    [1.03,29.77241]
   ],
   "axis": "y",
   "motion": null,
   "colour": null,
   "piece": 7
  },
  {
   "of": "brassLacquered",
   "at": [0,0,0],
   "line": [
    [-8.4,64.5,0],
    [-8.3,64.5,8.28],
    [-8.4,23.14943,8.28],
    [-8.34791,22.75375,8.28],
    [-8.19518,22.38503,8.28],
    [-7.95222,22.06841,8.28],
    [-7.6356,21.82545,8.28],
    [-7.26688,21.67273,8.28],
    [-6.8712,21.62063,8.28],
    [-6.47552,21.67273,8.28],
    [-6.1068,21.82545,8.28],
    [-5.79018,22.06841,8.28],
    [-5.54722,22.38503,8.28],
    [-5.39449,22.75375,8.28],
    [-5.3424,23.14943,8.28],
    [-5.3424,64.5,8.28],
    [-8.3,67.5576,8.28],
    [-8.4,67.5576,0]
   ],
   "radius": 1.03,
   "piece": 7
  },
  {
   "of": "brassLacquered",
   "at": [0,0,0],
   "line": [
    [-8.4,69,0],
    [-4.6,69,0]
   ],
   "radius": 1.03,
   "piece": 8
  },
  {
   "of": "brass",
   "at": [-4.6,61.25,0],
   "rod": [1.65,15.5],
   "axis": "y",
   "piece": 8
  },
  {
   "of": "nickelSilver",
   "at": [-4.6,61.25,0],
   "rod": [1.7,0.6],
   "axis": "y",
   "piece": 8
  },
  {
   "of": "nickelSilver",
   "at": [-4.6,76.15,0],
   "rod": [1.7,0.6],
   "axis": "y",
   "piece": 8
  },
  {
   "of": "brass",
   "at": [-4.6,76.75,0],
   "rod": [1.176,2.9],
   "axis": "y",
   "piece": 8
  },
  {
   "of": "damperFelt",
   "at": [-4.6,79.65,0],
   "rod": [1,0.2],
   "axis": "y",
   "piece": 8
  },
  {
   "of": "nickelSilver",
   "at": [-4.6,75.25,0],
   "rod": [0.3,6.5],
   "axis": "y",
   "motion": 3,
   "piece": 8
  },
  {
   "of": "nickelSilver",
   "at": [-4.6,81.75,0],
   "rod": [1.25,0.3],
   "axis": "y",
   "motion": 3,
   "piece": 8
  },
  {
   "of": "rubber",
   "at": [-4.6,82.05,0],
   "rod": [1.25,0.6],
   "axis": "y",
   "motion": 3,
   "colour": "blue",
   "piece": 8
  },
  {
   "of": "nickelSilver",
   "at": [-4.6,31.80945,10.58],
   "rings": [
    [1.03,0],
    [1.105,0],
    [1.105,26.74681],
    [1.03,26.74681]
   ],
   "axis": "y",
   "motion": null,
   "colour": null,
   "piece": 9
  },
  {
   "of": "nickelSilver",
   "at": [-3.0712,31.80945,10.58],
   "rings": [
    [1.03,0],
    [1.105,0],
    [1.105,26.74681],
    [1.03,26.74681]
   ],
   "axis": "y",
   "motion": null,
   "colour": null,
   "piece": 9
  },
  {
   "of": "nickelSilver",
   "at": [-1.5424,31.80945,10.58],
   "rings": [
    [1.03,0],
    [1.105,0],
    [1.105,26.74681],
    [1.03,26.74681]
   ],
   "axis": "y",
   "motion": null,
   "colour": null,
   "piece": 9
  },
  {
   "of": "nickelSilver",
   "at": [-0.0136,31.80945,10.58],
   "rings": [
    [1.03,0],
    [1.105,0],
    [1.105,26.74681],
    [1.03,26.74681]
   ],
   "axis": "y",
   "motion": null,
   "colour": null,
   "piece": 9
  },
  {
   "of": "brassLacquered",
   "at": [0,0,0],
   "line": [
    [-4.6,64.5,0],
    [-4.5,64.5,10.58],
    [-4.6,27.35165,10.58],
    [-4.54791,26.95597,10.58],
    [-4.39518,26.58725,10.58],
    [-4.15222,26.27063,10.58],
    [-3.8356,26.02767,10.58],
    [-3.46688,25.87494,10.58],
    [-3.0712,25.82285,10.58],
    [-2.67552,25.87494,10.58],
    [-2.3068,26.02767,10.58],
    [-1.99018,26.27063,10.58],
    [-1.74722,26.58725,10.58],
    [-1.59449,26.95597,10.58],
    [-1.5424,27.35165,10.58],
    [-1.5424,64.5,10.58],
    [-1.49031,64.89568,10.58],
    [-1.33758,65.2644,10.58],
    [-1.09462,65.58102,10.58],
    [-0.778,65.82398,10.58],
    [-0.40928,65.97671,10.58],
    [-0.0136,66.0288,10.58],
    [0.38208,65.97671,10.58],
    [0.7508,65.82398,10.58],
    [1.06742,65.58102,10.58],
    [1.31038,65.2644,10.58],
    [1.46311,64.89568,10.58],
    [1.5152,64.5,10.58],
    [1.5152,27.35165,10.58],
    [1.56729,26.95597,10.58],
    [1.72002,26.58725,10.58],
    [1.96298,26.27063,10.58],
    [2.2796,26.02767,10.58],
    [2.64832,25.87494,10.58],
    [3.044,25.82285,10.58],
    [3.43968,25.87494,10.58],
    [3.8084,26.02767,10.58],
    [4.12502,26.27063,10.58],
    [4.36798,26.58725,10.58],
    [4.52071,26.95597,10.58],
    [4.5728,27.35165,10.58],
    [4.5728,64.5,10.58],
    [-4.5,67.5576,10.58],
    [-4.6,67.5576,0]
   ],
   "radius": 1.03,
   "piece": 9
  },
  {
   "of": "brassLacquered",
   "at": [0,0,0],
   "line": [
    [-4.6,69,0],
    [-4.4,63,-4.5],
    [-4.6,31.98381,-4.5],
    [-4.53851,31.35953,-4.5],
    [-4.35641,30.75923,-4.5],
    [-4.0607,30.20599,-4.5],
    [-3.66274,29.72107,-4.5],
    [-3.17782,29.32311,-4.5],
    [-2.62459,29.0274,-4.5],
    [-2.02429,28.8453,-4.5],
    [-1.4,28.78381,-4.5],
    [-0.77571,28.8453,-4.5],
    [-0.17541,29.0274,-4.5],
    [0.37782,29.32311,-4.5],
    [0.86274,29.72107,-4.5],
    [1.2607,30.20599,-4.5],
    [1.55641,30.75923,-4.5],
    [1.73851,31.35953,-4.5],
    [1.8,31.98381,-4.5],
    [1.8,53,-4.5],
    [1.67703,54.24858,-4.5],
    [1.31283,55.44917,-4.5],
    [0.72141,56.55565,-4.5],
    [-0.07452,57.52548,-4.5],
    [-1.04435,58.32141,-4.5],
    [-2.15083,58.91283,-4.5],
    [-3.35142,59.27703,-4.5],
    [-4.6,59.4,-4.5],
    [-5.84858,59.27703,-4.5],
    [-7.04917,58.91283,-4.5],
    [-8.15565,58.32141,-4.5],
    [-9.12548,57.52548,-4.5],
    [-9.92141,56.55565,-4.5],
    [-10.51283,55.44917,-4.5],
    [-10.87703,54.24858,-4.5],
    [-11,53,-4.5],
    [-11,31.98381,-4.5],
    [-10.81554,30.11095,-4.5],
    [-10.26924,28.31005,-4.5],
    [-9.38211,26.65034,-4.5],
    [-8.18823,25.19559,-4.5],
    [-6.73347,24.00171,-4.5],
    [-5.07376,23.11457,-4.5],
    [-3.27287,22.56828,-4.5],
    [-1.4,22.38381,-4.5],
    [0.47287,22.56828,-4.5],
    [2.27376,23.11457,-4.5],
    [3.93347,24.00171,-4.5],
    [5.38823,25.19559,-4.5],
    [6.58211,26.65034,-4.5],
    [7.46924,28.31005,-4.5],
    [8.01554,30.11095,-4.5],
    [8.2,31.98381,-4.5],
    [8.2,53,-4.5],
    [7.95405,55.49716,-4.5],
    [7.22566,57.89835,-4.5],
    [6.04281,60.1113,-4.5],
    [4.45097,62.05097,-4.5],
    [2.5113,63.64281,-4.5],
    [0.29835,64.82566,-4.5],
    [-2.10284,65.55405,-4.5],
    [-4.6,65.8,-4.5],
    [-7.09716,65.55405,-4.5],
    [-9.49835,64.82566,-4.5],
    [-11.7113,63.64281,-4.5],
    [-13.65097,62.05097,-4.5],
    [-15.24281,60.1113,-4.5],
    [-16.42566,57.89835,-4.5],
    [-17.15405,55.49716,-4.5],
    [-17.4,53,-4.5],
    [-17.4,31.98381,-4.5],
    [-17.09256,28.86237,-4.5],
    [-16.18207,25.86088,-4.5],
    [-14.70351,23.09469,-4.5],
    [-12.71371,20.67011,-4.5],
    [-10.28912,18.6803,-4.5],
    [-7.52293,17.20174,-4.5],
    [-4.52145,16.29125,-4.5],
    [-1.4,15.98381,-4.5],
    [1.72145,16.29125,-4.5],
    [4.72293,17.20174,-4.5],
    [7.48912,18.6803,-4.5],
    [9.91371,20.67011,-4.5],
    [11.90351,23.09469,-4.5],
    [13.38207,25.86088,-4.5],
    [14.29256,28.86237,-4.5],
    [14.6,31.98381,-4.5],
    [14.6,53,-4.5],
    [14.23108,56.74573,-4.5],
    [13.13849,60.34752,-4.5],
    [11.36422,63.66695,-4.5],
    [8.97645,66.57645,-4.5],
    [6.06695,68.96422,-4.5],
    [2.74752,70.73849,-4.5],
    [-0.85427,71.83108,-4.5],
    [-4.6,72.2,-4.5],
    [-8.34573,71.83108,-4.5],
    [-11.94752,70.73849,-4.5],
    [-15.26695,68.96422,-4.5],
    [-18.17645,66.57645,-4.5],
    [-20.56422,63.66695,-4.5],
    [-22.33849,60.34752,-4.5],
    [-23.43108,56.74573,-4.5],
    [-23.8,53,-4.5],
    [-23.8,31.98381,-4.5],
    [-23.36959,27.61379,-4.5],
    [-22.0949,23.41171,-4.5],
    [-20.02492,19.53904,-4.5],
    [-17.23919,16.14462,-4.5],
    [-13.84477,13.3589,-4.5],
    [-9.97211,11.28891,-4.5],
    [-5.77002,10.01422,-4.5],
    [-1.4,9.58381,-4.5],
    [2.97002,10.01422,-4.5],
    [7.17211,11.28891,-4.5],
    [11.04477,13.3589,-4.5],
    [14.43919,16.14462,-4.5],
    [17.22492,19.53904,-4.5],
    [19.2949,23.41171,-4.5],
    [20.56959,27.61379,-4.5],
    [21,31.98381,-4.5]
   ],
   "radius": 1.67,
   "inlet": 1.05,
   "piece": 10
  },
  {
   "of": "brassLacquered",
   "at": [21,31.98381,-4.5],
   "rings": [
    [1.6699,-0.00365],
    [1.96324,5.60806],
    [2.25656,11.21965],
    [2.56988,16.8311],
    [2.90515,22.44252],
    [3.26484,28.0538],
    [3.66979,33.66492],
    [4.1262,39.2759],
    [4.64842,44.8866],
    [5.2695,50.49703],
    [5.73097,53.86187],
    [6.29749,57.22681],
    [6.96842,60.59169],
    [7.50998,62.83299],
    [8.17428,65.07424],
    [8.96529,67.31531],
    [9.68903,68.99366],
    [10.58376,70.67217],
    [11.65716,72.35069],
    [12.47875,73.35387],
    [13.50114,74.36004],
    [14.64527,75.36802],
    [15.3487,75.9264],
    [16.14874,76.48541],
    [17.03596,77.04487],
    [17.64208,77.37956],
    [18.3223,77.71533],
    [19.03035,78.05195],
    [19.48847,78.27639],
    [19.9637,78.49969],
    [20.52422,78.72276],
    [20.75441,78.79142],
    [21.03499,78.86157],
    [21.31698,78.93209],
    [21.4,78.9],
    [21.5,79],
    [21.4,79.1],
    [21.3,79],
    [21.01801,78.92948],
    [20.73602,78.85896],
    [20.5,78.78844],
    [19.936,78.56397],
    [19.45819,78.3395],
    [19,78.11503],
    [18.29179,77.77833],
    [17.60972,77.44163],
    [17,77.10493],
    [16.11006,76.54375],
    [15.30694,75.98258],
    [14.6,75.42141],
    [13.45348,74.4113],
    [12.42717,73.4012],
    [11.6,72.39109],
    [10.52338,70.70757],
    [9.62597,69.02406],
    [8.9,67.34055],
    [8.1077,65.09586],
    [7.44238,62.85118],
    [6.9,60.60649],
    [6.22864,57.23946],
    [5.66177,53.87244],
    [5.2,50.50541],
    [4.57878,44.8937],
    [4.05647,39.28199],
    [3.6,33.67027],
    [3.19501,28.05856],
    [2.83528,22.44685],
    [2.5,16.83514],
    [2.18667,11.22342],
    [1.89333,5.61171],
    [1.6,0]
   ],
   "axis": "y",
   "piece": 11
  },
  {
   "of": "springSteel",
   "at": [-3.8,0,0],
   "rings": [
    [0.01,0],
    [14.64806365362368,0],
    [14.64806365362368,0.6],
    [13.94806365362368,0.9],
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
   "at": [-3.8,0,0],
   "rod": [1,39.798628799999996],
   "axis": "y",
   "holder": true,
   "piece": 1
  },
  {
   "of": "springSteel",
   "at": [-3.8,39.79863,0],
   "rod": [0.8,43.1151812],
   "axis": "y",
   "holder": true,
   "piece": 1
  },
  {
   "of": "rubber",
   "at": [-3.8,38.79863,0],
   "rod": [1.24,2],
   "axis": "y",
   "holder": true,
   "piece": 1
  },
  {
   "of": "springSteel",
   "at": [-3.8,83.41381,0],
   "size": [2.6,1,5.82],
   "holder": true,
   "piece": 2
  },
  {
   "of": "rubber",
   "at": [-3.8,84.41381,0],
   "size": [2.6,1,4.62],
   "holder": true,
   "piece": 2
  }
 ],
 "motions": {
  "0": {
   "dial": "FIRST",
   "told": 0,
   "centre": true,
   "move": [0,-1.5,0]
  },
  "1": {
   "dial": "SECOND",
   "told": 1,
   "centre": true,
   "move": [0,-1.5,0]
  },
  "2": {
   "dial": "THIRD",
   "told": 2,
   "centre": true,
   "move": [0,-1.5,0]
  },
  "3": {
   "dial": "FOURTH",
   "told": 12,
   "centre": true,
   "move": [0,-1.5,0]
  },
  "upper": {
   "dial": "LIPS",
   "rest": 100,
   "factor": -0.0022,
   "told": 3,
   "gain": 0.25,
   "move": [0,1,0]
  },
  "lower": {
   "dial": "LIPS",
   "rest": 100,
   "factor": -0.0022,
   "told": 3,
   "gain": 0.25,
   "move": [0,-1,0]
  },
  "slide": {
   "dial": "LENGTH",
   "rest": 100,
   "factor": 2.75,
   "gain": 0,
   "move": [1,0,0]
  },
  "bag": {
   "told": 4,
   "raw": true,
   "gain": 0.42,
   "bias": -0.28,
   "scale": [0,0,1]
  }
 },
 "handles": [
  {
   "dial": "FIRST",
   "at": [-16,82.35,0],
   "by": [0,-3,0],
   "motion": 0
  },
  {
   "dial": "SECOND",
   "at": [-12.2,82.35,0],
   "by": [0,-3,0],
   "motion": 1
  },
  {
   "dial": "THIRD",
   "at": [-8.4,82.35,0],
   "by": [0,-3,0],
   "motion": 2
  },
  {
   "dial": "FOURTH",
   "at": [-4.6,82.35,0],
   "by": [0,-3,0],
   "motion": 3
  },
  {
   "dial": "LIPS",
   "at": [-31,69,0],
   "by": [0,3,0]
  }
 ],
 "wear": {
  "joint": {
   "slot": 5
  },
  "dent": {
   "slot": 6,
   "count": 3,
   "at": 35,
   "depth": 40
  }
 },
 "outlets": [
  [18.6,187.98381,0]
 ],
 "stand": {
  "type": "brass",
  "pose": {
   "x": -2.3999999999999986,
   "y": 77,
   "z": 4.5,
   "tip": 0,
   "roll": 0
  },
  "centre": [0,136.44881,0],
  "span": [80.2,103.07,43]
 },
 "play": {
  "kind": "brass",
  "player": "brass",
  "wide": 3,
  "range": [28,58],
  "mouth": [-33.4,146,4.5],
  "bell": [18.6,187.98,0],
  "hold": [-22.4,153.65,4.5],
  "front": [0,0,1],
  "valves": [
   [-18.4,159.65,4.5,1.5],
   [-14.6,159.65,4.5,1.5],
   [-10.8,159.65,4.5,1.5],
   [-7,159.65,4.5,1.5]
  ],
  "valveTold": [0,1,2,12]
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
