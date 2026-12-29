// Generated from parts/look.js and the instrument's part list.
S88TableLook('conch', (() => {
'use strict';
const { stand, path, draw, motions, handles, wear, outlets, frames } = {
 "draw": [
  {
   "of": "brass",
   "at": [-8.8,0,-8.8],
   "rod": [0.8,0.6],
   "axis": "y",
   "piece": -1
  },
  {
   "of": "brass",
   "at": [-8.8,0,8.8],
   "rod": [0.8,0.6],
   "axis": "y",
   "piece": -1
  },
  {
   "of": "brass",
   "at": [8.8,0,-8.8],
   "rod": [0.8,0.6],
   "axis": "y",
   "piece": -1
  },
  {
   "of": "brass",
   "at": [8.8,0,8.8],
   "rod": [0.8,0.6],
   "axis": "y",
   "piece": -1
  },
  {
   "of": "walnut",
   "at": [0,2.4,0],
   "size": [22,3.6,22],
   "piece": -1
  },
  {
   "of": "brass",
   "at": [0,4.2,0],
   "rings": [
    [4.6,0],
    [4.6,1],
    [3.8,1.6],
    [1,1.6]
   ],
   "axis": "y",
   "motion": null,
   "colour": null,
   "piece": -1
  },
  {
   "of": "brassLacquered",
   "at": [0,5.8,0],
   "rings": [
    [5.4,0],
    [5.4,1],
    [1.6,1.4],
    [1.6,4.2],
    [0.4,4.2]
   ],
   "axis": "y",
   "motion": {
    "dial": "TURN",
    "rest": 0,
    "factor": 1,
    "pivot": [0,5.8,0],
    "turn": 0.017453292519943295
   },
   "colour": null,
   "piece": 0
  },
  {
   "of": "brass",
   "at": [-1.72332,8.6,1.36754],
   "rod": [0.4,4.2],
   "axis": "y",
   "motion": {
    "dial": "TURN",
    "rest": 0,
    "factor": 1,
    "pivot": [0,5.8,0],
    "turn": 0.017453292519943295
   },
   "piece": 0
  },
  {
   "of": "cork",
   "at": [-1.72332,12.6,1.36754],
   "rod": [0.7,0.5],
   "axis": "y",
   "motion": {
    "dial": "TURN",
    "rest": 0,
    "factor": 1,
    "pivot": [0,5.8,0],
    "turn": 0.017453292519943295
   },
   "piece": 0
  },
  {
   "of": "brass",
   "at": [1.72332,8.6,1.36754],
   "rod": [0.4,4.2],
   "axis": "y",
   "motion": {
    "dial": "TURN",
    "rest": 0,
    "factor": 1,
    "pivot": [0,5.8,0],
    "turn": 0.017453292519943295
   },
   "piece": 0
  },
  {
   "of": "cork",
   "at": [1.72332,12.6,1.36754],
   "rod": [0.7,0.5],
   "axis": "y",
   "motion": {
    "dial": "TURN",
    "rest": 0,
    "factor": 1,
    "pivot": [0,5.8,0],
    "turn": 0.017453292519943295
   },
   "piece": 0
  },
  {
   "of": "brass",
   "at": [0,8.6,-2.2],
   "rod": [0.4,4.2],
   "axis": "y",
   "motion": {
    "dial": "TURN",
    "rest": 0,
    "factor": 1,
    "pivot": [0,5.8,0],
    "turn": 0.017453292519943295
   },
   "piece": 0
  },
  {
   "of": "cork",
   "at": [0,12.6,-2.2],
   "rod": [0.7,0.5],
   "axis": "y",
   "motion": {
    "dial": "TURN",
    "rest": 0,
    "factor": 1,
    "pivot": [0,5.8,0],
    "turn": 0.017453292519943295
   },
   "piece": 0
  },
  {
   "of": "brass",
   "at": [5,6.3,0],
   "rod": [0.4,2.6],
   "axis": "x",
   "motion": {
    "dial": "TURN",
    "rest": 0,
    "factor": 1,
    "pivot": [0,5.8,0],
    "turn": 0.017453292519943295
   },
   "piece": 0
  },
  {
   "of": "rubber",
   "at": [7.4,6.3,0],
   "rings": [
    [0.4,0],
    [1.3,0.3],
    [1.4,1.1],
    [1.2,1.6],
    [0.2,1.8]
   ],
   "axis": "x",
   "motion": {
    "dial": "TURN",
    "rest": 0,
    "factor": 1,
    "pivot": [0,5.8,0],
    "turn": 0.017453292519943295
   },
   "colour": "blue",
   "piece": 0
  },
  {
   "of": "bone",
   "at": [0,0,0],
   "line": [
    [-7.51209,15.61637,-0.45037],
    [-7.49718,15.63719,-0.44408],
    [-7.48095,15.6556,-0.42918],
    [-7.46327,15.66804,-0.4066],
    [-7.44403,15.67132,-0.37872],
    [-7.42308,15.66319,-0.34925],
    [-7.40027,15.64288,-0.32288],
    [-7.37543,15.61158,-0.30463],
    [-7.34839,15.57252,-0.29907],
    [-7.31894,15.53085,-0.30951],
    [-7.28689,15.49312,-0.33714],
    [-7.25198,15.46641,-0.38049],
    [-7.21398,15.45728,-0.43518],
    [-7.1726,15.47052,-0.49407],
    [-7.12755,15.50805,-0.54803],
    [-7.0785,15.56806,-0.58702],
    [-7.0251,15.64458,-0.60171],
    [-6.96695,15.72777,-0.5851],
    [-6.90364,15.80484,-0.5342],
    [-6.83471,15.86166,-0.45123],
    [-6.75966,15.88489,-0.34423],
    [-6.67795,15.86439,-0.22679],
    [-6.58898,15.79549,-0.11678],
    [-6.49211,15.68085,-0.03413],
    [-6.38664,15.53132,0.00214],
    [-6.2718,15.36563,-0.02268],
    [-6.14677,15.20874,-0.11573],
    [-6.01064,15.08874,-0.27398],
    [-5.86242,15.0327,-0.48284],
    [-5.70104,15.06194,-0.71645],
    [-5.52534,15.18735,-0.94003],
    [-5.33403,15.4056,-1.11399],
    [-5.12574,15.69711,-1.19981],
    [-4.89895,16.02632,-1.16666],
    [-4.65203,16.34467,-0.99808],
    [-4.38318,16.59649,-0.69736],
    [-4.09046,16.72696,-0.29072],
    [-3.77176,16.69156,0.1729],
    [-3.42476,16.46552,0.62588],
    [-3.04694,16.0516,0.98987],
    [-2.63559,15.48475,1.18697],
    [-2.18771,14.8322,1.15299],
    [-1.70006,14.18813,0.85081],
    [-1.16912,13.6627,0.28165],
    [-0.59103,13.36655,-0.50803],
    [0.03838,13.39213,-1.42594],
    [0.72368,13.79479,-2.34107],
    [1.46982,14.57657,-3.09856],
    [2.28221,15.67593,-3.54145],
    [3.16673,16.96637,-3.53668],
    [4.12978,18.26571,-3.00205],
    [5.17834,19.35646,-1.92945],
    [6.32,20.016,-0.4]
   ],
   "radius": 4.8,
   "radii": [0.45277,0.45746,0.46256,0.46811,0.47416,0.48075,0.48792,0.49572,0.50422,0.51347,0.52355,0.53452,0.54646,0.55947,0.57363,0.58904,0.60583,0.6241,0.644,0.66566,0.68925,0.71493,0.74289,0.77334,0.80649,0.84258,0.88187,0.92466,0.97124,1.02196,1.07718,1.13731,1.20277,1.27404,1.35165,1.43614,1.52814,1.6283,1.73736,1.8561,1.98539,2.12615,2.27941,2.44628,2.62796,2.82578,3.04116,3.27566,3.53098,3.80897,4.11165,4.44119,4.8],
   "motion": [
    {
     "dial": "TURN",
     "rest": 0,
     "factor": 1,
     "pivot": [0,5.8,0],
     "turn": 0.017453292519943295
    },
    {
     "channel": 0,
     "osc": 0.45,
     "pivot": [0,11.8,0],
     "roll": 0.035
    }
   ],
   "colour": [0.76,0.69,0.56],
   "piece": 1
  },
  {
   "of": "bone",
   "at": [-5.66116,14.63758,-1.6595],
   "rod": [0.25852,0.36193],
   "axis": "y",
   "motion": [
    {
     "dial": "TURN",
     "rest": 0,
     "factor": 1,
     "pivot": [0,5.8,0],
     "turn": 0.017453292519943295
    },
    {
     "channel": 0,
     "osc": 0.45,
     "pivot": [0,11.8,0],
     "roll": 0.035
    }
   ],
   "colour": [0.76,0.69,0.56],
   "piece": 1
  },
  {
   "of": "bone",
   "at": [-5.05959,16.54678,-2.10265],
   "rod": [0.30577,0.42808],
   "axis": "y",
   "motion": [
    {
     "dial": "TURN",
     "rest": 0,
     "factor": 1,
     "pivot": [0,5.8,0],
     "turn": 0.017453292519943295
    },
    {
     "channel": 0,
     "osc": 0.45,
     "pivot": [0,11.8,0],
     "roll": 0.035
    }
   ],
   "colour": [0.76,0.69,0.56],
   "piece": 1
  },
  {
   "of": "bone",
   "at": [-4.28315,18.00551,-0.16675],
   "rod": [0.36675,0.51345],
   "axis": "y",
   "motion": [
    {
     "dial": "TURN",
     "rest": 0,
     "factor": 1,
     "pivot": [0,5.8,0],
     "turn": 0.017453292519943295
    },
    {
     "channel": 0,
     "osc": 0.45,
     "pivot": [0,11.8,0],
     "roll": 0.035
    }
   ],
   "colour": [0.76,0.69,0.56],
   "piece": 1
  },
  {
   "of": "bone",
   "at": [-3.28098,16.53374,2.47374],
   "rod": [0.44546,0.62365],
   "axis": "y",
   "motion": [
    {
     "dial": "TURN",
     "rest": 0,
     "factor": 1,
     "pivot": [0,5.8,0],
     "turn": 0.017453292519943295
    },
    {
     "channel": 0,
     "osc": 0.45,
     "pivot": [0,11.8,0],
     "roll": 0.035
    }
   ],
   "colour": [0.76,0.69,0.56],
   "piece": 1
  },
  {
   "of": "bone",
   "at": [-2.45579,14.04012,2.75512],
   "rod": [0.51028,0.71439],
   "axis": "y",
   "motion": [
    {
     "dial": "TURN",
     "rest": 0,
     "factor": 1,
     "pivot": [0,5.8,0],
     "turn": 0.017453292519943295
    },
    {
     "channel": 0,
     "osc": 0.45,
     "pivot": [0,11.8,0],
     "roll": 0.035
    }
   ],
   "colour": [0.76,0.69,0.56],
   "piece": 1
  },
  {
   "of": "bone",
   "at": [-0.92239,11.16007,-0.61476],
   "rod": [0.63071,0.883],
   "axis": "y",
   "motion": [
    {
     "dial": "TURN",
     "rest": 0,
     "factor": 1,
     "pivot": [0,5.8,0],
     "turn": 0.017453292519943295
    },
    {
     "channel": 0,
     "osc": 0.45,
     "pivot": [0,11.8,0],
     "roll": 0.035
    }
   ],
   "colour": [0.76,0.69,0.56],
   "piece": 1
  },
  {
   "of": "bone",
   "at": [1.05679,13.60016,-5.67313],
   "rod": [0.78616,1.10062],
   "axis": "y",
   "motion": [
    {
     "dial": "TURN",
     "rest": 0,
     "factor": 1,
     "pivot": [0,5.8,0],
     "turn": 0.017453292519943295
    },
    {
     "channel": 0,
     "osc": 0.45,
     "pivot": [0,11.8,0],
     "roll": 0.035
    }
   ],
   "colour": [0.76,0.69,0.56],
   "piece": 1
  },
  {
   "of": "ivorySubstitute",
   "at": [6.92,20.016,-0.8],
   "rings": [
    [3.456,0],
    [4.896,0.89856],
    [6.35904,2.17152],
    [6.624,3.21984],
    [5.9616,3.744],
    [3.936,3.14496],
    [2.688,1.42272],
    [0.4,0.3]
   ],
   "axis": "z",
   "motion": [
    {
     "dial": "TURN",
     "rest": 0,
     "factor": 1,
     "pivot": [0,5.8,0],
     "turn": 0.017453292519943295
    },
    {
     "channel": 0,
     "osc": 0.45,
     "pivot": [0,11.8,0],
     "roll": 0.035
    }
   ],
   "colour": [0.88,0.48,0.52],
   "piece": 1
  },
  {
   "of": "bone",
   "at": [6.92,20.016,-1.2],
   "rings": [
    [3.744,0],
    [5.088,1.04832],
    [6.75648,2.39616],
    [6.49152,3.07008],
    [6.09408,2.9952],
    [4.608,0.97344],
    [3.648,0]
   ],
   "axis": "z",
   "motion": [
    {
     "dial": "TURN",
     "rest": 0,
     "factor": 1,
     "pivot": [0,5.8,0],
     "turn": 0.017453292519943295
    },
    {
     "channel": 0,
     "osc": 0.45,
     "pivot": [0,11.8,0],
     "roll": 0.035
    }
   ],
   "colour": [0.76,0.69,0.56],
   "piece": 1
  },
  {
   "of": "brass",
   "at": [0,0,0],
   "line": [
    [8.4,4.2,8.4],
    [8.4,9.7,10.2],
    [10.32,18.616,8.9208],
    [6.92,20.016,8.1208]
   ],
   "radius": 0.36,
   "piece": 2
  },
  {
   "of": "brassLacquered",
   "at": [6.92,20.016,4.1408],
   "rings": [
    [0.3,0],
    [1.056,0.4],
    [1.2,1],
    [1.2,4.4],
    [0.3,4.4]
   ],
   "axis": "z",
   "motion": null,
   "colour": null,
   "piece": 2
  },
  {
   "of": "chrome",
   "at": [6.92,20.016,2.9408],
   "rings": [
    [0.2,0],
    [0.936,0.3],
    [1.128,0.8],
    [1.128,1.3],
    [0.3,1.3]
   ],
   "axis": "z",
   "motion": null,
   "colour": null,
   "piece": 2
  },
  {
   "of": "brass",
   "at": [6.92,20.016,3.9408],
   "size": [1.8,1.8,0.4],
   "motion": null,
   "colour": [0.95,0.44,0.08],
   "piece": 2,
   "glow": {
    "channel": 0,
    "osc": 0.55,
    "wave": "pulse"
   }
  },
  {
   "of": "springSteel",
   "at": [-1.472,0,0],
   "rings": [
    [0.01,0],
    [14,0],
    [14,0.6],
    [13.3,0.9],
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
   "at": [-1.472,0,0],
   "rod": [1,41.28],
   "axis": "y",
   "holder": true,
   "piece": 1
  },
  {
   "of": "springSteel",
   "at": [-1.472,41.28,0],
   "rod": [0.8,44.72],
   "axis": "y",
   "holder": true,
   "piece": 1
  },
  {
   "of": "rubber",
   "at": [-1.472,40.28,0],
   "rod": [1.24,2],
   "axis": "y",
   "holder": true,
   "piece": 1
  },
  {
   "of": "springSteel",
   "at": [-1.472,86.5,0],
   "size": [24,1,22],
   "holder": true,
   "piece": 2
  },
  {
   "of": "rubber",
   "at": [-1.472,87.5,0],
   "size": [24,1,22],
   "holder": true,
   "piece": 2
  }
 ],
 "motions": {},
 "handles": [
  {
   "dial": "TURN",
   "at": [8.4,6.3,0],
   "by": [0,0,-24],
   "motion": {
    "dial": "TURN",
    "rest": 0,
    "factor": 1,
    "pivot": [0,5.8,0],
    "turn": 0.017453292519943295
   }
  }
 ],
 "wear": {
  "shell": {
   "channel": 0,
   "note": 0,
   "loss": 1
  }
 },
 "outlets": [
  [5.448,108.016,2.2208]
 ],
 "frames": [
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1],
  [0,1]
 ],
 "stand": {
  "type": "stand",
  "pose": {
   "x": -1.4719999999999995,
   "y": 88,
   "z": 0,
   "tip": 0,
   "roll": 0
  },
  "centre": [0,101.52,0],
  "span": [24.944,27.04,22]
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
    if (t.told.length) return t.eased(m.told) || 0;
    const v = t.v(m.dial);
    return Math.min(1, 8 * Math.abs(v)) * (.5 + .5 * v);
  }
  const live = m.channel != null ? t.more(m.channel) :
    m.raw ? t.told[m.told] : m.told != null ? t.eased(m.told) : 0;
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
  if (m.threshold != null) return +(live >= m.threshold);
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
    const keep = (_, i) => fine || !i || i % (tiny ? 4 : 2) === 1 || i === q.line.length - 1;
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
  if (frames && t.told.length) {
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
