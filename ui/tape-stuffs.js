// Written by tools/materials.mjs from ui/table/materials.json. What the things of the Table are made of: docs/MATERIALS.md.
// S88TableMaterials.NUMBER: a material's number in the shader. COLOUR: what it looks like unless a look says otherwise. OF: all that is known of it.
(function (root) {
'use strict';
const OF = {
 spruce: { number: 34, is: 'wood', colour: [0.36, 0.129, 0.028], density: 460, along: 15, across: 1.17, loss: 0.007, slope: 0.3, hard: 17, wet: 0.7, swell: 12, stiffens: 1.5, ruin: 'dents cracks' },
 maple: { number: 35, is: 'wood', colour: [0.265, 0.065, 0.018], density: 705, along: 12.6, across: 1.66, loss: 0.012, slope: 0.2, hard: 64, wet: 0.7, swell: 14.7, stiffens: 1.5, ruin: 'dents cracks' },
 beech: { number: 36, is: 'wood', colour: [0.5, 0.3, 0.165], density: 710, along: 14.3, across: 2.2, loss: 0.013, slope: 0.2, hard: 64, wet: 0.65, swell: 17.9, stiffens: 1.5, ruin: 'dents cracks' },
 birch: { number: 37, is: 'wood', colour: [0.6, 0.43, 0.25], density: 690, along: 13.9, across: 1.08, loss: 0.012, slope: 0.2, hard: 56, wet: 0.7, swell: 16.8, stiffens: 1.5, ruin: 'dents cracks' },
 walnut: { number: 38, is: 'wood', colour: [0.2, 0.1, 0.052], density: 610, along: 11.6, across: 1.23, loss: 0.012, slope: 0.2, hard: 45, wet: 0.7, swell: 12.8, stiffens: 1.5, ruin: 'dents cracks' },
 cedar: { number: 39, is: 'wood', colour: [0.37, 0.18, 0.085], density: 470, along: 9.1, across: 0.7, loss: 0.01, slope: 0.2, hard: 26, wet: 0.7, swell: 10.2, stiffens: 1.5, ruin: 'dents cracks' },
 rosewood: { number: 40, is: 'wood', colour: [0.155, 0.052, 0.026], density: 835, along: 13.9, across: 1.7, loss: 0.006, slope: 0.2, hard: 124, wet: 0.8, swell: 8.5, stiffens: 1.5, ruin: 'dents cracks' },
 grenadilla: { number: 41, is: 'wood', colour: [0.021, 0.0125, 0.0095], density: 1280, along: 16.4, across: 2.6, loss: 0.006, slope: 0.2, hard: 163, wet: 0.85, swell: 7.7, stiffens: 1.5, ruin: 'cracks' },
 ebony: { number: 42, is: 'wood', colour: [0.0125, 0.0105, 0.0098], density: 1120, along: 16.9, across: 2.4, loss: 0.008, slope: 0.2, hard: 141, wet: 0.8, swell: 18, stiffens: 1.5, ruin: 'cracks' },
 birchPly: { number: 43, is: 'ply', colour: [0.6, 0.43, 0.25], density: 680, along: 10.5, across: 7, loss: 0.02, slope: 0.1, hard: 50, wet: 0.6, swell: 9, stiffens: 1.5, ruin: 'dents cracks' },
 maplePly: { number: 44, is: 'ply', colour: [0.56, 0.37, 0.195], density: 720, along: 12.6, across: 1.7, loss: 0.014, slope: 0.2, hard: 64, wet: 0.7, swell: 14.7, stiffens: 1.5, ruin: 'dents cracks' },
 cane: { number: 45, is: 'wood', colour: [0.62, 0.44, 0.155], density: 700, along: 5, across: 0.5, loss: 0.02, slope: 0.1, hard: 25, wet: 0.6, swell: 10, stiffens: 1.5, ruin: 'cracks' },
 castIron: { number: 46, is: 'cast', colour: [0.21, 0.205, 0.195], density: 7300, along: 110, across: 110, loss: 0.01, slope: 0, hard: 1960, wet: 1, swell: 0, stiffens: 1.5, ruin: 'cracks rusts' },
 springSteel: { number: 47, is: 'metal', colour: [0.6, 0.61, 0.635], density: 7800, along: 210, across: 210, loss: 0.0006, slope: 0, hard: 5900, wet: 1, swell: 0, stiffens: 1.5, ruin: 'rusts' },
 iron: { number: 48, is: 'metal', colour: [0.3, 0.295, 0.3], density: 7800, along: 200, across: 200, loss: 0.0006, slope: 0, hard: 1200, wet: 1, swell: 0, stiffens: 1.5, ruin: 'dents rusts' },
 copper: { number: 49, is: 'wound', colour: [0.7, 0.345, 0.2], density: 8940, along: 117, across: 117, loss: 0.002, slope: 0, hard: 490, wet: 1, swell: 0, stiffens: 1.5, ruin: 'dents tarnishes' },
 brass: { number: 50, is: 'metal', colour: [0.8, 0.565, 0.235], density: 8500, along: 104, across: 104, loss: 0.001, slope: 0, hard: 1080, wet: 1, swell: 0, stiffens: 1.5, ruin: 'dents tarnishes' },
 brassLacquered: { number: 51, is: 'metal', colour: [0.86, 0.6, 0.215], density: 8500, along: 104, across: 104, loss: 0.001, slope: 0, hard: 1080, wet: 1, swell: 0, stiffens: 1.5, ruin: 'dents tarnishes' },
 brassTarnished: { number: 52, is: 'metal', colour: [0.36, 0.225, 0.095], density: 8500, along: 104, across: 104, loss: 0.001, slope: 0, hard: 1080, wet: 1, swell: 0, stiffens: 1.5, ruin: 'dents tarnishes' },
 nickelSilver: { number: 53, is: 'metal', colour: [0.66, 0.62, 0.53], density: 8700, along: 128, across: 128, loss: 0.001, slope: 0, hard: 1200, wet: 1, swell: 0, stiffens: 1.5, ruin: 'dents tarnishes' },
 silver: { number: 54, is: 'metal', colour: [0.88, 0.86, 0.81], density: 10490, along: 83, across: 83, loss: 0.001, slope: 0, hard: 250, wet: 1, swell: 0, stiffens: 1.5, ruin: 'tarnishes' },
 bronze: { number: 55, is: 'metal', colour: [0.62, 0.375, 0.175], density: 8800, along: 116, across: 116, loss: 0.001, slope: 0, hard: 1500, wet: 1, swell: 0, stiffens: 1.5, ruin: 'cracks tarnishes' },
 aluminium: { number: 56, is: 'metal', colour: [0.76, 0.77, 0.785], density: 2700, along: 69, across: 69, loss: 0.0001, slope: 0, hard: 590, wet: 1, swell: 0, stiffens: 1.5, ruin: 'dents' },
 chrome: { number: 57, is: 'metal', colour: [0.6, 0.605, 0.62], density: 7800, along: 210, across: 210, loss: 0.0006, slope: 0, hard: 8500, wet: 1, swell: 0, stiffens: 1.5, ruin: 'rusts' },
 glass: { number: 30, is: 'glass', colour: [0.7, 0.86, 0.8], density: 2500, along: 70, across: 70, loss: 0.0015, slope: 0, hard: 5500, wet: 1, swell: 0, stiffens: 1.5, ruin: 'cracks' },
 hammerFelt: { number: 58, is: 'felt', colour: [0.5, 0.45, 0.35], density: 1000, along: 0.0006, across: 0.0006, loss: 0.3, slope: 0, hard: 0.6, wet: 0.5, swell: 5, stiffens: 3, ruin: 'wears' },
 damperFelt: { number: 59, is: 'felt', colour: [0.54, 0.51, 0.44], density: 200, along: 0.0001, across: 0.0001, loss: 0.4, slope: 0, hard: 0.05, wet: 0.5, swell: 5, stiffens: 2.5, ruin: 'wears' },
 redFelt: { number: 60, is: 'felt', colour: [0.17, 0.01, 0.016], density: 200, along: 0.0001, across: 0.0001, loss: 0.4, slope: 0, hard: 0.05, wet: 0.5, swell: 5, stiffens: 2.5, ruin: 'wears' },
 yarn: { number: 61, is: 'yarn', colour: [0.45, 0.42, 0.35], density: 350, along: 0.0003, across: 0.0003, loss: 0.35, slope: 0, hard: 0.15, wet: 0.6, swell: 5, stiffens: 2.5, ruin: 'wears' },
 leather: { number: 62, is: 'leather', colour: [0.21, 0.095, 0.042], density: 900, along: 0.05, across: 0.03, loss: 0.1, slope: 0, hard: 8, wet: 0.4, swell: 8, stiffens: 2, ruin: 'wears' },
 cork: { number: 63, is: 'cork', colour: [0.43, 0.265, 0.135], density: 180, along: 0.02, across: 0.013, loss: 0.15, slope: 0, hard: 1, wet: 0.9, swell: 1, stiffens: 1.7, ruin: 'dents' },
 gut: { number: 64, is: 'plain', colour: [0.62, 0.45, 0.225], density: 1320, along: 6, across: 2, loss: 0.024, slope: 0.1, hard: 60, wet: 0.4, swell: 20, stiffens: 1.5, ruin: 'tears' },
 nylon: { number: 65, is: 'plain', colour: [0.7, 0.71, 0.7], density: 1070, along: 5.5, across: 2, loss: 0.02, slope: 0, hard: 100, wet: 0.7, swell: 3, stiffens: 1.5, ruin: 'tears' },
 polyester: { number: 66, is: 'skin', colour: [0.56, 0.555, 0.52], density: 1390, along: 4.3, across: 4.3, loss: 0.015, slope: 0.1, hard: 120, wet: 1, swell: 0.1, stiffens: 1.5, ruin: 'dents tears' },
 calfskin: { number: 67, is: 'skin', colour: [0.7, 0.575, 0.385], density: 1200, along: 3, across: 3, loss: 0.04, slope: 0.1, hard: 40, wet: 0.3, swell: 20, stiffens: 1.5, ruin: 'tears' },
 rubber: { number: 68, is: 'plain', colour: [0.045, 0.043, 0.043], density: 1100, along: 0.005, across: 0.005, loss: 0.1, slope: 0.1, hard: 3, wet: 1, swell: 0, stiffens: 1.6, ruin: 'wears' },
 celluloid: { number: 69, is: 'plain', colour: [0.24, 0.085, 0.022], density: 1380, along: 2.1, across: 2.1, loss: 0.03, slope: 0, hard: 100, wet: 1, swell: 1, stiffens: 1.5, ruin: 'cracks' },
 ivorySubstitute: { number: 70, is: 'plain', colour: [0.57, 0.53, 0.43], density: 1190, along: 3.1, across: 3.1, loss: 0.05, slope: 0, hard: 190, wet: 1, swell: 0.4, stiffens: 1.5, ruin: 'cracks' },
 bone: { number: 71, is: 'plain', colour: [0.66, 0.6, 0.455], density: 1900, along: 18, across: 11, loss: 0.015, slope: 0, hard: 400, wet: 0.8, swell: 2, stiffens: 1.5, ruin: 'cracks' },
 horsehair: { number: 72, is: 'yarn', colour: [0.62, 0.56, 0.42], density: 1300, along: 6, across: 2, loss: 0.05, slope: 0, hard: 40, wet: 0.5, swell: 10, stiffens: 1.5, ruin: 'tears' },
 blackLacquer: { number: 73, is: 'plain', colour: [0.0045, 0.0045, 0.005], density: 1200, along: 3.5, across: 3.5, loss: 0.04, slope: 0, hard: 180, wet: 1, swell: 0.3, stiffens: 1.5, ruin: 'cracks dents' },
 shellac: { number: 74, is: 'wood', colour: [0.36, 0.125, 0.03], density: 1150, along: 4, across: 4, loss: 0.05, slope: 0, hard: 150, wet: 0.6, swell: 1, stiffens: 1.5, ruin: 'cracks' },
 card: { number: 75, is: 'paper', colour: [0.5, 0.37, 0.225], density: 750, along: 4, across: 2, loss: 0.03, slope: 0, hard: 5, wet: 0.1, swell: 15, stiffens: 1.5, ruin: 'tears' },
 tissue: { number: 76, is: 'paper', colour: [0.8, 0.77, 0.69], density: 500, along: 2, across: 1, loss: 0.04, slope: 0, hard: 2, wet: 0.05, swell: 15, stiffens: 1.5, ruin: 'tears' },
 firedClay: { number: 77, is: 'plain', colour: [0.48, 0.17, 0.084], density: 2100, along: 30, across: 30, loss: 0.006, slope: 0, hard: 950, wet: 1, swell: 0, stiffens: 1.5, ruin: 'cracks' },
};
const all = f => Object.fromEntries(Object.entries(OF).map(([name, m]) => [name, f(m)]));
/** four vec4 each, for materials 34 and on (tools/materials.mjs says which is which) */
const DRAWN = [
 [[0, 0.32, 0, 0], [0.4667, 0.3256, 0.3214, 0.34], [0.68, 0.16, 0, 0], [0.62, 5, 0, 0]], // spruce
 [[0, 0.31, 0, 0], [0.3887, 0.2923, 0.2778, 0.58], [0.73, 0.15, 0, 0], [0.2, 2.45, 0, 0]], // maple
 [[0, 0.52, 0, 0], [0.46, 0.35, 0.2727, 0.5], [0.25, 0.32, 0, 0], [0.14, 1.9, 0, 0]], // beech
 [[0, 0.46, 0, 0], [0.7333, 0.6279, 0.52, 0.38], [0.4, 0.26, 0, 0], [0.24, 3.135, 0, 0]], // birch
 [[0, 0.46, 0, 0], [0.375, 0.33, 0.3462, 0.36], [0.5, 0.24, 0, 0], [0.55, 2, 0.45, 0]], // walnut
 [[0, 0.48, 0, 0], [0.5405, 0.4444, 0.4, 0.28], [0.5, 0.24, 0, 0], [0.4, 2, 0.5, 0]], // cedar
 [[0, 0.36, 0, 0], [0.129, 0.1346, 0.2308, 0.55], [0.55, 0.16, 0, 0], [0.95, 2, 0.9, 0]], // rosewood
 [[0, 0.34, 0, 0], [0.2857, 0.36, 0.4211, 0.3], [0.62, 0.13, 0, 0], [0.85, 1, 0.55, 0]], // grenadilla
 [[0, 0.38, 0, 0], [0.48, 0.4762, 0.4796, 0.3], [0.35, 0.2, 0, 0], [0.45, 0, 0.35, 0]], // ebony
 [[1, 0.5, 0, 0], [0.6, 0.5, 0.42, 0.14], [0.35, 0.26, 0, 0], [0.24, 2, 0, 0]], // birchPly
 [[1, 0.44, 0, 0], [0.6071, 0.5135, 0.4359, 0.16], [0.5, 0.18, 0, 0], [0.18, 2, 0, 0]], // maplePly
 [[0, 0.42, 0, 0], [0.5806, 0.4886, 0.3871, 0.045], [0.25, 0.3, 0.1, 0], [0.8, 0, 0.25, 0]], // cane
 [[2, 0.54, 0, 0.72], [0.3095, 0.2927, 0.2821, 0.16], [0.35, 0.42, 0, 0], [0.5, 0, 0, 0.15]], // castIron
 [[3, 0.24, 0.85, 1], [0.5667, 0.541, 0.5197, 0.05], [0, 0.2, 0, 0], [0.05, 0, 0, 0.04]], // springSteel
 [[3, 0.44, 0.3, 1], [0.3333, 0.2881, 0.2667, 0.2], [0, 0.2, 0, 0], [0.55, 0, 0, 0.3]], // iron
 [[4, 0.3, 0.7, 1], [0.3429, 0.2464, 0.225, 0.11], [0, 0.2, 0, 0], [0.35, 0, 0, 0.8]], // copper
 [[3, 0.27, 0.8, 1], [0.525, 0.4425, 0.383, 0.06], [0, 0.2, 0, 0], [0.3, 0, 0, 0.35]], // brass
 [[3, 0.2, 0.45, 1], [0.7209, 0.6333, 0.5581, 0.05], [0.9, 0.04, 0, 0], [0.06, 0, 0, 0.08]], // brassLacquered
 [[3, 0.46, 0.4, 1], [0.2361, 0.2667, 0.4, 0.08], [0, 0.2, 0, 0], [0.9, 0, 0, 0.15]], // brassTarnished
 [[3, 0.22, 0.6, 1], [0.6061, 0.5645, 0.5094, 0.05], [0, 0.2, 0, 0], [0.15, 0, 0, 0.15]], // nickelSilver
 [[3, 0.13, 0.3, 1], [0.5114, 0.4651, 0.4074, 0.05], [0, 0.2, 0, 0], [0.1, 0, 0, 0.05]], // silver
 [[3, 0.3, 0.7, 1], [0.3871, 0.3333, 0.3143, 0.07], [0, 0.2, 0, 0], [0.35, 0, 0, 0.4]], // bronze
 [[3, 0.4, 0.85, 1], [0.7895, 0.7922, 0.8025, 0.05], [0, 0.2, 0, 0], [0.12, 0, 0, 0.3]], // aluminium
 [[3, 0.05, 0.05, 1], [0.8333, 0.8264, 0.8387, 0.05], [0, 0.2, 0, 0], [0.03, 0, 0, 0]], // chrome
 [[5, 1, 0, 0], [0.6, 0.5556, 0.5, 0.05], [0, 0.2, 0, 0.55], [0.35, 0, 0, 0.18]], // hammerFelt
 [[5, 1, 0, 0], [0.7037, 0.6863, 0.6477, 0.11], [0, 0.2, 0, 0.9], [0.4, 0, 0, 0.42]], // damperFelt
 [[5, 1, 0, 0], [0.4412, 0.4, 0.5, 0.05], [0, 0.2, 0, 0.7], [0.4, 0, 0, 0.22]], // redFelt
 [[6, 1, 0, 0], [0.3556, 0.3333, 0.3143, 0.17], [0, 0.2, 0, 0.8], [0.8, 0, 0, 0.7]], // yarn
 [[7, 0.68, 0, 0], [0.4048, 0.3579, 0.3571, 0.07], [0.12, 0.4, 0, 0.25], [0.55, 0, 0, 0.5]], // leather
 [[8, 0.92, 0, 0], [0.3023, 0.2075, 0.1852, 0.13], [0, 0.2, 0, 0.12], [0.75, 0, 0, 0.2]], // cork
 [[9, 0.45, 0, 0], [0.6774, 0.5778, 0.4889, 0.1], [0.3, 0.28, 0.35, 0], [0.4, 0, 0, 0]], // gut
 [[9, 0.3, 0, 0], [0.8571, 0.8732, 0.8857, 0.3], [0.5, 0.12, 0.55, 0], [0.05, 0, 0, 0]], // nylon
 [[10, 0.55, 0, 0], [0.8929, 0.9009, 0.9135, 0.03], [0.35, 0.32, 0.55, 0.1], [0.12, 0, 0, 0]], // polyester
 [[10, 0.62, 0, 0], [0.6571, 0.5478, 0.4286, 2.4], [0.2, 0.38, 0.75, 0.25], [0.75, 0, 0, 0]], // calfskin
 [[9, 0.82, 0, 0], [0.8, 0.814, 0.814, 0.2], [0, 0.2, 0, 0.45], [0.2, 0, 0, 0]], // rubber
 [[9, 0.3, 0, 0], [0.125, 0.1176, 0.2727, 0.55], [0.8, 0.07, 0.4, 0], [1, 0, 0, 0]], // celluloid
 [[9, 0.42, 0, 0], [0.8947, 0.8774, 0.8372, 0.16], [0.7, 0.09, 0.1, 0], [0.35, 0, 0, 0]], // ivorySubstitute
 [[9, 0.42, 0, 0], [0.7879, 0.7333, 0.6593, 0.05], [0.4, 0.18, 0.1, 0], [0.5, 0, 0, 0]], // bone
 [[6, 0.42, 1, 0.05], [0.6452, 0.6071, 0.5238, 0.02], [0, 0.2, 0, 0.3], [0.4, 0, 0, 0.8]], // horsehair
 [[9, 0.5, 0, 0], [1, 1, 1, 1], [1, 0.012, 0, 0], [0, 0, 0, 0]], // blackLacquer
 [[0, 0.36, 0, 0], [0.4722, 0.4, 0.4, 0.14], [1, 0.05, 0, 0], [0.4, 5.18, 0, 0]], // shellac
 [[11, 1, 0, 0], [0.72, 0.6757, 0.6222, 0.05], [0, 0.2, 0.03, 0.08], [0.4, 0, 0, 0]], // card
 [[11, 1, 0, 0], [0.85, 0.8312, 0.7971, 0.08], [0, 0.2, 0.65, 0.05], [0.45, 0, 0, 0]], // tissue
 [[9, 0.54, 0, 0], [1, 1, 1, 0.1], [0.28, 0.19, 0, 0], [0, 0, 0, 0]], // firedClay
];
root.S88TableMaterials = { FIRST: 34, KINDS: ['wood', 'ply', 'cast', 'metal', 'wound', 'felt', 'yarn', 'leather', 'cork', 'plain', 'skin', 'paper', 'glass'], OF, NUMBER: all(m => m.number), COLOUR: all(m => m.colour), DRAWN };
})(window);
