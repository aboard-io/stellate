// STELLATE 88 core: DESIGN (docs/STELLATE88.md section 49), the design tools, and every command that edits them: no
// drawing. A design is a patch of nodes (S88Micro.NODES) compiled to a program in the DSP-88's microcode (S88Micro);
// the song keeps both in song.micro (the program as the engine reads it, its graph, its price, what is wrong). MUSIC
// EFFECT DESIGN's programs play on a track as a USER insert. GENRE DESIGN, which makes no microcode, is design-genre.js.
// HI-RES draws it in hires/pages/v-design.js; any other surface works the same commands by name.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88, A = window.S88App, U = window.S88State.U, C = window.S88C, O = window.S88Ops, E = window.S88Edits, MC = window.S88Micro, PX = window.S88Pix, NOTE = window.S88Note, D = window.S88D, L = window.S88L;
const clamp = Host.clamp;
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);

// the tools (the roadmap's six), and what each will make; MUSIC EFFECT and GENRE (design-genre.js) are made so far
const TOOLS = [
  { name: 'GENRE DESIGN', icon: 'pBand', ready: true, about: 'GENRES' },
  { name: 'VIDEO EFFECT DESIGN', icon: 'pMix', ready: true, about: 'VIDEO SOURCES AND EFFECTS' },
  { name: 'MUSIC EFFECT DESIGN', icon: 'link', ready: true, about: 'INSERT EFFECTS' },
  { name: 'MANGLER DESIGN', icon: 'pMangle', ready: true, about: 'NOTE MANGLES' },
  { name: 'WIPE DESIGN', icon: 'vidSplice', ready: true, about: 'VIDEO WIPES' },
  { name: 'VOICE DESIGN', icon: 'pSound', ready: true, about: 'WAVETABLES' },
  { name: 'SCRIPT', icon: 'shText', ready: true, about: 'SCRIPTS' }, // (53: os/app/spl.js)
];
A.DESIGN_TOOLS = TOOLS;
// the tools that make microcode, by what their designs say they are (song.micro's `tool`): MUSIC EFFECT DESIGN's for
// the DSP-88 (S88Micro), VIDEO EFFECT and WIPE DESIGN's for the VSE-88 (S88Pix, 43.20)
const TOOL_OF = /** @type {Record<number, string>} */ ({ 1: 'VIDEO EFFECT', 2: 'MUSIC EFFECT', 3: 'MANGLER', 4: 'WIPE', 5: 'VOICE' });
const TOOL_AT = /** @type {Record<string, number>} */ ({ 'VIDEO EFFECT': 1, 'MUSIC EFFECT': 2, MANGLER: 3, WIPE: 4, VOICE: 5 });
const toolNow = () => TOOL_OF[U.design.tool] || 'MUSIC EFFECT';
const toolOfProg = (/** @type {MicroProg | null | undefined} */ p) => (p && p.tool) || 'MUSIC EFFECT';
/** @type {(tool?: string) => { NODES: Record<string, MicroNodeType>, listing: (p: Partial<MicroProg>) => string[] }} */
const kitOf = tool => { const t = tool || toolNow(); return t === 'MUSIC EFFECT' || t === 'VOICE' ? MC : t === 'MANGLER' ? NOTE : PX; };
A.designKit = () => kitOf();
A.designTool = toolNow;
const K8 = ['K1', 'K2', 'K3', 'K4', 'K5', 'K6', 'K7', 'K8'];
const VOICE_KNOBS = ['SHAPE', 'K2', 'K3', 'K4'];

// ---- the song's designs
/** @type {(s: Song) => MicroProg[]} */
const progs = s => /** @type {MicroProg[]} */ (/** @type {any} */ (s).micro || []);
/** @type {(s: Song) => MicroProg | null} */
A.designProg = s => { const p = progs(s)[U.design.prog]; return p && toolOfProg(p) === toolNow() ? p : null; }; // (the design open: one of the tool's)
/** the tool's designs, each with its place in song.micro */
A.designsHere = s => progs(s).map((p, i) => /** @type {[number, MicroProg]} */ ([i, p])).filter(([, p]) => toolOfProg(p) === toolNow());
/** @type {(s: Song, i: number) => MicroGraph | null} */
// (a script building a voice, a rack of hundreds of nodes: its edits held on one copy of the graph and written to the
// song together, compiled once, when it does anything else or ends: A.designHold, A.designFlush)
/** @type {{ i: number, graph: MicroGraph } | null} */ let held = null; let holding = false;
const graphOf = (s, i) => { if (held && held.i === i && toolNow() === 'VOICE') return held.graph; const p = progs(s)[i]; return p && p.graph && toolOfProg(p) === toolNow() ? p.graph : null; };
const IO = () => ({ nodes: [{ id: 'in', type: 'IN', x: 30, y: 150 }, { id: 'out', type: 'OUT', x: 560, y: 150 }],
  wires: [{ from: 'in', out: 'L', to: 'out', in: 'L' }, { from: 'in', out: 'R', to: 'out', in: 'R' }] });
// a design compiled: the program the engine reads, with its graph, price and error kept beside it
/** @type {(g: MicroGraph, name: string, about?: string, tool?: string) => MicroProg} */
A.designEntry = (g, name, about, tool) => {
  if (tool === 'MANGLER') { // a mangle (section 49, MANGLER DESIGN): its note program beside the graph; no DSP program
    const r = NOTE.compile(g, name);
    /** @type {MicroProg} */
    const e = { mc: MC.VERSION, name: String(name).toUpperCase().slice(0, 24), knobs: (g.knobs || ['K1', 'K2', 'K3', 'K4']).slice(0, 4), tool, graph: g, cost: 0, lines: [], init: [], code: [],
      kind: r.prog ? r.prog.kind : 'REW', nm: r.ok && r.prog ? r.prog.nm : [] };
    if (about) e.about = about;
    if (g.defaults) e.defaults = g.defaults.slice(0, 4); // (where a USER mangle playing it sets its four settings)
    if (!r.ok) e.error = r.error;
    return e;
  }
  if (tool === 'VOICE') { // a wave (section 49, VOICE DESIGN): its DSP-88 program kept as `wave`, to print it; no insert's
    // program (code empty: an insert pointed at it plays dry), and no machine block (the core prints it)
    const r = MC.compile(g, name), knobs = (g.knobs || VOICE_KNOBS).slice(0, 4);
    /** @type {MicroProg} */
    const e = { mc: MC.VERSION, name: String(name).toUpperCase().slice(0, 24), knobs, tool, graph: g, cost: r.cost, lines: [], init: [], code: [],
      defaults: (g.defaults || [0, 50, 50, 50]).slice(0, 4) };
    if (r.prog) e.wave = { mc: r.prog.mc, name: e.name, lines: r.prog.lines, init: r.prog.init, code: r.prog.code };
    if (about) e.about = about;
    const err = !r.ok ? r.error : r.prog && r.prog.natives && r.prog.natives.length ? 'A VOICE CALLS NO MACHINE BLOCK' : '';
    if (err) { e.error = err; e.cost = 0; delete e.wave; }
    else if (e.wave) e.gain = +MC.voiceGain(e.wave, MC.readsShape(g), e.defaults.slice(1)).toPrecision(6); // (52, LIVE: played as loud as the print)
    return e;
  }
  if (tool && tool !== 'MUSIC EFFECT') { // a picture design (43.20): its pixel program beside the graph; no DSP program (code empty: an insert pointed at it plays dry)
    const r = PX.compile(g, name, tool === 'WIPE' ? 'WIPE' : undefined);
    /** @type {MicroProg} */
    const e = { mc: MC.VERSION, name: String(name).toUpperCase().slice(0, 24), knobs: (g.knobs || K8).slice(0, 8), tool, graph: g, cost: r.cost, lines: [], init: [], code: [],
      pix: 1, kind: r.prog ? r.prog.kind : tool === 'WIPE' ? 'WIPE' : 'GEN', pal: g.pal || 0, ...(g.black ? {black:true} : {}), px: r.ok && r.prog ? r.prog.px : [] };
    if (about) e.about = about;
    if (!r.ok) { e.error = r.error; e.cost = 0; }
    return e;
  }
  return A.effectEntry(g,name,about);
};
/** the knobs the open design has: a MUSIC EFFECT's four to sixteen, a mangle's and a voice's four, a picture's eight @param {CommandCtx} c */
const knobsHere = c => c.voiceGraph ? 4 : toolNow() === 'MUSIC EFFECT' ? A.designKnobs(graphOf(c.s, U.design.prog)) : toolNow() === 'MANGLER' || toolNow() === 'VOICE' ? 4 : 8;
const panelControl = window.S88Effect.panelControl;

// Read declarations from the parser. Never run a draft command, function or import.
A.designDraft = (p, source, statements) => {
  /** @type {Record<number, FaceControl>} */
  const controls = {};
  if (p.spl && p.tool === 'MUSIC EFFECT') {
    try {
      const {face,prog,sourceLines} = window.S88Effect.from(source,true);
      const trace = {prog,sourceLines};
      // The signal, MIDI and automation all address the knob by number.
      const k = p.knobs?.findIndex((name,i)=>name !== prog.knobs?.[i]) ?? -1;
      if (k < 0) return {...face,trace};
      const changed = prog.knobs?.[k] ? 'now controls ' + prog.knobs[k] : 'is no longer connected';
      return { ...face, trace, warning: 'P' + (k+1) + ' (' + p.knobs?.[k] + ') ' + changed + '. Values stay at their numbers.' };
    }
    catch { return { controls, error: 'Check the effect block.' }; }
  }
  const count = p.tool === 'VOICE' ? 4 : p.tool === 'VIDEO EFFECT' ? 8 : MC.NKNOB;
  for (const s of statements) {
    if (s.k !== 'cmd' || s.id !== 'design.control') continue;
    /** @type {CommandArgs} */ const a = {};
    for (const key of Object.keys(s.args)) {
      const expr = s.args[key];
      if (expr.k === 'lit') a[key] = expr.v;
      else if (expr.k === 'neg' && expr.a.k === 'lit' && typeof expr.a.v === 'number') a[key] = -expr.a.v;
      else return { controls, line: s.line, error: 'Apply to evaluate calculated controls.' };
    }
    const control=panelControl(a,count,p);
    if (!control) return { controls, line: s.line, error: 'Check the knob number, label, group and scale.' };
    controls[a.k] = { ...control, order: controls[a.k]?.order ?? Object.keys(controls).length };
  }
  return { controls };
};
// a graph edited: fn changes a copy; the design written back, compiled again
/** @type {(c: CommandCtx, fn: (g: MicroGraph) => void) => Op[]} */
const editGraph = (c, fn) => {
  // A preview owns its graph. Compile once after the last construction command.
  if (c.voiceGraph) { fn(c.voiceGraph); return []; }
  if (holding && toolNow() === 'VOICE') {
    if (held && held.i !== U.design.prog) A.designFlush();
    if (!held) held = { i: U.design.prog, graph: A.clone(graphOf(M.song, U.design.prog) || IO()) };
    fn(held.graph); return [];
  }
  const i = U.design.prog, p = progs(c.s)[i], g = /** @type {MicroGraph} */ (JSON.parse(JSON.stringify(graphOf(c.s, i) || IO())));
  fn(g);
  const e = A.designEntry(g, p ? p.name : 'EFFECT', p && p.about, toolOfProg(p));
  if (p?.tool==='VOICE' && p.ported) e.ported=p.ported;
  return [O.set(['micro', i], e)].concat(toolOfProg(p) === 'VOICE' ? reprint(c.s, i, e) : []);
};
// the edits a script made to a voice, while they were held, into the song
const HELD = /^design\.(add|removeNode|move|wire|unwire|knob|setting|param|formula|look)$/;
A.designHold = on => { if (!on) A.designFlush(); holding = on; };
/** @param {string} [id] the command about to run: a graph edit leaves them held */
A.designFlush = id => {
  if (!held || (id && HELD.test(id))) return;
  const { i, graph } = held, p = progs(M.song)[i]; held = null;
  if (!p) return;
  const e = A.designEntry(graph, p.name, p.about, 'VOICE');
  if (p.ported) e.ported = p.ported;
  window.S88Doc.dispatch([O.set(['micro', i], e)].concat(reprint(M.song, i, e)), { label: 'DESIGN' });
};
// ---- VOICE DESIGN (section 49): a design printed into a wavetable set of the song's, its frames as the core's DSP-88
// runs it over a cycle (S88Micro.voiceFrames), the set marked with the design it came from
/** @type {(p: MicroProg) => string[] | null} */
const voiceFrames = p => p.wave && !p.error ? A.designVoiceFrames(p).map(D.frameToB64) : null;
A.designVoiceFrames = (/** @type {MicroProg} */ p) => p.wave && !p.error ? MC.voiceFrames(p.wave, MC.readsShape(p.graph), (p.defaults || [0, 50, 50, 50]).slice(1)) : [];
/** the sets printed from design i, printed again from e (a design that no longer compiles leaves them as they were) */
const reprint = (/** @type {Song} */ s, /** @type {number} */ i, /** @type {MicroProg} */ e) => {
  const fr = voiceFrames(e); if (!fr) return [];
  /** @type {Op[]} */ const ops = [];
  ((/** @type {any} */ (s)).tables || []).forEach((/** @type {any} */ t, k) => { if (t.design === i) ops.push(O.set(['tables', k, 'frames'], fr)); });
  return ops;
};
const nodeOf = (/** @type {MicroGraph | null} */ g, /** @type {string} */ id) => g ? g.nodes.find(n => n.id === id) || null : null;
const NODE_ID = /^[A-Za-z0-9_.]{1,24}$/;
// {hz: "FM", depth: "LEVEL"}: names by what they name (scripts from before maps wrote "hz=FM,depth=LEVEL")
const namedPairs = (/** @type {unknown} */ spec) => /** @type {[string, string][]} */ (spec && typeof spec === 'object' ? Object.entries(spec).map(([k, v]) => [k, String(v ?? '').trim()])
  : String(spec || '').split(',').map(p => { const [k, v] = p.split('='); return [k.trim(), (v || '').trim()]; }));
// a node's sockets or settings named on its module's faceplate (those the node has; a name 10 long)
const faceNames = (/** @type {unknown} */ spec, /** @type {string[]} */ have) => { /** @type {Record<string, string>} */ const o = {};
  for (const [k, v] of namedPairs(spec)) { if (k && have.includes(k)) o[k] = String(v || k).toUpperCase().slice(0, 10); }
  return Object.keys(o).length ? o : null; };
const newId = (/** @type {MicroGraph} */ g, /** @type {string} */ type) => { const base = type.toLowerCase().replace(/[^a-z]/g, '') || 'n'; let k = 1; while (g.nodes.some(n => n.id === base + k)) ++k; return base + k; };

/** @param {CommandCtx} c @param {CommandArgs} a */
function patchIssue(c,a) {
  if (progs(c.s).length>=64) return '64 designs at most';
  try {
    const r=MC.compile(MC.patch(a),a.name);
    return r.ok ? '' : r.error;
  } catch (e) { return String(/** @type {Error} */ (e).message); }
}
// Check literal patches in the editor without running the script. A
// computed patch is checked at Run when its arguments become available.
A.designPatchIssue=(parsed,hints)=>{
  for (const cmd of parsed.prog || []) {
    if (cmd.id!=='design.dsp') continue;
    let args;
    try { args=PX.literalArgs(cmd.args); } catch { continue; }
    const trace={list:'',index:-1};
    let graph;
    try { graph=MC.patch(args,trace); }
    catch (e) {
      const row=cmd.args[trace.list]?.items?.[trace.index];
      return {line:row?.line || cmd.line,error:/** @type {Error} */ (e).message};
    }
    const compiled=MC.compile(graph,args.name);
    if (!compiled.ok) return {line:cmd.line,error:compiled.error};
    if (!hints) continue;
    const note=(/** @type {number} */ line,/** @type {string} */ hint)=>hints.set(line,hints.has(line)?'':hint);
    for (const [i,n] of graph.nodes.entries()) {
      const spec=MC.NODES[n.type];
      const words=spec.params.map(([k])=>k).join(', ');
      note(cmd.args.nodes.items[i].line,n.id+'  '+n.type+'  '+(words || spec.about));
    }
    for (const [i,w] of graph.wires.entries()) {
      const socket=(/** @type {string|number} */ port,/** @type {string} */ id,/** @type {'ins'|'outs'} */ side)=>{
        const node=graph.nodes.find(n=>n.id===id);
        return id+'.'+(typeof port==='number' && node ? MC.NODES[node.type][side][port][0] : port);
      };
      note(cmd.args.wires.items[i].line,socket(w.out,w.from,'outs')+' to '+socket(w.in,w.to,'ins')+'  '+compiled.cost+' cycles');
    }
  }
  return null;
};
// The generated SPL catalog fills these in @patch order after Design loads.
const FACTORY = A.DESIGN_FACTORY = /** @type {S88AppApi['DESIGN_FACTORY']} */ ([]);
/** @param {string} name */
function insertProgram(name) {
  const revision=M.song.machine?.dsp;
  const variant=revision==='C' || revision===1 ? MC.REV_C?.[name] : undefined;
  return variant || MC.PORTED?.[name];
}
// Factory effects open as editable SPL. Other inserts open as native
// blocks wired to the insert's own control ranges and defaults.
/** @type {{ name: string, about: string, ported: boolean }[]} */
const MACHINE = MC.NATIVES.map(([name]) => {
  return { name, ported: !!MC.PORTED?.[name], get about() { return insertProgram(name)?.about || 'NATIVE BLOCK'; } };
}).concat(Object.keys(MC.OWN || {}).map(name => ({ name, ported: true, about: MC.OWN[name].about || 'SPL' }))); // (49.4: the factory's own, after the machine's)
A.DESIGN_MACHINE = MACHINE;
/** @type {(i: number) => MicroProg} */
const machineEntry = i => {
  const m = MACHINE[i];
  if (m.ported) { // Copy both source and microcode into the song.
    const p = /** @type {MicroProg} */ (JSON.parse(JSON.stringify(insertProgram(m.name) || MC.OWN[m.name])));
    return Object.assign(p, { tool: 'MUSIC EFFECT', about: m.about, cost: MC.verify(p).cost, ported: m.name });
  }
  const t = M.INSERT_TYPES.find(x => x.name === m.name) || { params: [] }, ps = /** @type {any[]} */ (t.params || []).slice(0, 4);
  const lbl = (/** @type {any} */ q, /** @type {number} */ k) => q ? String(q.label).slice(0, 10) : 'P' + (k + 1);
  /** @type {MicroGraph} */
  const g = { knobs: [0, 1, 2, 3].map(k => lbl(ps[k], k)), defaults: [0, 1, 2, 3].map(k => { const q = ps[k]; return q ? Math.round(((q.def != null ? q.def : q.min) - q.min) / Math.max(1e-9, q.max - q.min) * 100) : 50; }),
    nodes: [{ id: 'in', type: 'IN', x: 30, y: 240 }, { id: 'out', type: 'OUT', x: 310, y: 150 }, { id: 'fx', type: 'NATIVE', x: 170, y: 110, p: { fx: i } }], wires: [] };
  ps.forEach((q, k) => { g.nodes.push({ id: 'k' + (k + 1), type: 'KNOB', x: 30, y: 16 + k * 52, p: { knob: k, lo: q.min, hi: q.max } }); g.wires.push({ from: 'k' + (k + 1), out: 'v', to: 'fx', in: 'p' + (k + 1) }); });
  g.wires.push({ from: 'in', out: 'L', to: 'fx', in: 'L' }, { from: 'in', out: 'R', to: 'fx', in: 'R' }, { from: 'fx', out: 'L', to: 'out', in: 'L' }, { from: 'fx', out: 'R', to: 'out', in: 'R' });
  return A.designEntry(g, m.name, m.about);
};

// the VSE-88's own (43.20): its sources and the clip's effects as patches (S88Pix.GEN_OWN, FX_OWN, held to the chip's
// C++), and for WIPE DESIGN the wipe ROM's families, each opened at its first wipe (the WIPE node's number moves on)
const PIC_OWN = Object.keys(PX.GEN_OWN).map(name => ({ name, kind: 'SOURCE', own: PX.GEN_OWN[name] })).concat(Object.keys(PX.FX_OWN).map(name => ({ name, kind: 'EFFECT', own: PX.FX_OWN[name] })));
A.DESIGN_PIC_OWN = PIC_OWN;
const wipePatches = Object.entries(PX.WIPE_OWN);
const vidApi = () => /** @type {VidApi & Record<string, any>} */ (A.vid);
/** the wipe ROM's families: [name, first wipe, how many] (17 with the chip in; CLASSIC alone until it is) */
A.designWipeFamilies = () => {
  const v = vidApi(), n = v && v.wipeFamilies ? v.wipeFamilies() : 1, out = /** @type {[string, number, number][]} */ ([]);
  for (let f = 0; f < n; ++f) { const l = v && v.familyOf ? v.familyOf(f) : []; out.push([v && v.familyName ? v.familyName(f) : 'CLASSIC', l.length ? l[0] : 0, l.length || 32]); }
  return out;
};
const wipeName = (/** @type {number} */ i) => { const v = vidApi(); return v && v.wipeName ? v.wipeName(i) : (v && v.WIPES[i]) || 'WIPE ' + (i + 1); };
A.designWipeName = wipeName;
/** a ROM wipe as a design: its WIPE node into OUT */
const wipeGraph = (/** @type {number} */ w) => /** @type {MicroGraph} */ ({ knobs: K8.slice(), nodes: [{ id: 'w', type: 'WIPE', x: 40, y: 60, p: { wipe: w } }, { id: 'out', type: 'OUT', x: 220, y: 60 }], wires: [{ from: 'w', out: 'v', to: 'out', in: 'v' }] });
/** a new picture design: a source of X XOR Y, or a wipe from the left (X x 255 / WIDTH) */
const picNew = (/** @type {string} */ tool) => /** @type {MicroGraph} */ (tool === 'WIPE'
  ? { knobs: K8.slice(), nodes: [{ id: 'x', type: 'X', x: 30, y: 30 }, { id: 'k', type: 'NUMBER', x: 30, y: 90, p: { v: 255 } }, { id: 'm', type: 'MULT', x: 150, y: 50 }, { id: 'w', type: 'WIDTH', x: 150, y: 130 }, { id: 'd', type: 'DIV', x: 270, y: 80 }, { id: 'out', type: 'OUT', x: 390, y: 80 }],
    wires: [{ from: 'x', out: 'v', to: 'm', in: 'a' }, { from: 'k', out: 'v', to: 'm', in: 'b' }, { from: 'm', out: 'v', to: 'd', in: 'a' }, { from: 'w', out: 'v', to: 'd', in: 'b' }, { from: 'd', out: 'v', to: 'out', in: 'v' }] }
  : { knobs: K8.slice(), nodes: [{ id: 'x', type: 'X', x: 30, y: 30 }, { id: 'y', type: 'Y', x: 30, y: 90 }, { id: 'xo', type: 'XOR', x: 160, y: 60 }, { id: 'out', type: 'OUT', x: 290, y: 60 }],
    wires: [{ from: 'x', out: 'v', to: 'xo', in: 'a' }, { from: 'y', out: 'v', to: 'xo', in: 'b' }, { from: 'xo', out: 'v', to: 'out', in: 'v' }] });
/** a new mangle: one that changes each note going past (as it came, to start), or makes one on each step (none, to start) */
const mangleNew = (/** @type {boolean} */ makes) => /** @type {MicroGraph} */ ({ knobs: ['K1', 'K2', 'K3', 'K4'], defaults: [64, 64, 64, 64], nodes: makes
  ? [{ id: 'nt', type: 'NUMBER', x: 30, y: 40, p: { v: 60 } }, { id: 'i', type: 'INDEX', x: 30, y: 100 }, { id: 'm', type: 'MOD', x: 150, y: 100, p: { b: 4 } }, { id: 'on', type: 'SAME', x: 270, y: 100, p: { b: 0 } },
    { id: 'p', type: 'PICK', x: 390, y: 60, p: { b: -1 } }, { id: 'out', type: 'MAKE', x: 510, y: 60 }]
  : [{ id: 'n', type: 'NOTE', x: 30, y: 40 }, { id: 'out', type: 'OUT', x: 260, y: 40 }],
  wires: makes ? [{ from: 'i', out: 'v', to: 'm', in: 'a' }, { from: 'm', out: 'v', to: 'on', in: 'a' }, { from: 'on', out: 'v', to: 'p', in: 'if' }, { from: 'nt', out: 'v', to: 'p', in: 'a' }, { from: 'p', out: 'v', to: 'out', in: 'note' }]
    : [{ from: 'n', out: 'v', to: 'out', in: 'note' }] });
const MANGLE_FACTORY = /** @type {Record<string, { graph: MicroGraph, about: string, defaults: number[], spl?: string }>} */ (Object.assign({}, NOTE.OWN, NOTE.PORTS)); // (the seven patched, then the five written in SPL that the machine plays: 55)
const MANGLE_OWN = Object.keys(MANGLE_FACTORY);
/** a new voice: the phase into a SINE, to start from */
const voiceNew = () => /** @type {MicroGraph} */ ({ knobs: VOICE_KNOBS.slice(), defaults: [0, 50, 50, 50], nodes: [{ id: 'in', type: 'IN', x: 30, y: 150 }, { id: 's', type: 'SINE', x: 250, y: 150 }, { id: 'out', type: 'OUT', x: 480, y: 150 }],
  wires: [{ from: 'in', out: 'L', to: 's', in: 'in' }, { from: 's', out: 'out', to: 'out', in: 'L' }] });
const VOICE_OWN = Object.keys(MC.VOICES);
A.DESIGN_MANGLE_OWN = MANGLE_OWN;
/** Normalize verified DSP programs the same way on Run and Apply.
 * @param {MicroProg} q @param {number} cost */
function effectEntry(q, cost) {
  /** @type {MicroProg} */
  const e = { mc: q.mc, name: String(q.name || 'EFFECT').toUpperCase().slice(0, 24), knobs: (q.knobs || []).slice(0, MC.NKNOB).map(k => String(k).toUpperCase().slice(0, 10)), defaults: (q.defaults || []).slice(0, MC.NKNOB).map(x => clamp(Math.round(+x || 0), 0, 100)),
    lines: (q.lines || []).slice(), init: (q.init || []).slice(), code: JSON.parse(JSON.stringify(q.code || [])), tool: 'MUSIC EFFECT', cost };
  if (q.late!=null) e.late=typeof q.late==='object'?{...q.late}:q.late;
  if (q.automation!=null) e.automation=q.automation;
  if (q.about) e.about = String(q.about).toUpperCase().slice(0, 160);
  if (q.spl) e.spl = String(q.spl).slice(0, 20000);
  return e;
}
/** a design added to the song's, its name made unique, opened */
const addDesign = (/** @type {CommandCtx} */ c, /** @type {MicroProg} */ e, /** @type {string} */ base) => {
  const list = progs(c.s), used = new Set(list.map(p => p.name));
  let name = base.slice(0, 24);
  for (let k = 2; used.has(name); k++) {
    const suffix = ' ' + k;
    name = base.slice(0, 24 - suffix.length) + suffix;
  }
  e.name = name; U.design.tool = TOOL_AT[toolOfProg(e)]; U.design.prog = list.length; U.design.sel = ''; U.design.wire = null;
  return [O.set(['micro'], list.concat([e]))];
};
const okProg = (/** @type {CommandCtx} */ c) => !!A.designProg(c.s);
/** the song's wavetable sets (song.tables) */
const tabs = (/** @type {Song} */ s) => /** @type {{ name: string, frames: string[], dims?: number[], design?: number }[]} */ ((/** @type {any} */ (s)).tables || []);
/** what OPEN THE MACHINE'S offers, by tool: its effects (MUSIC), its sources and the clip's effects (VIDEO), the wipe ROM's families (WIPE) */
const openOpts = () => toolNow() === 'VOICE' ? Object.keys(MC.VOICES).map(k => ({ label: k, hint: MC.readsShape(MC.VOICES[k].graph) ? '16 FRAMES' : 'A WAVE', tip: D_(MC.VOICES[k]) }))
  : toolNow() === 'MANGLER' ? MANGLE_OWN.map(k => ({ label: k, hint: MANGLE_FACTORY[k].graph.nodes.some(n => n.type === 'MAKE') ? 'MAKES' : 'CHANGES', tip: D_(MANGLE_FACTORY[k]) }))
  : toolNow() === 'WIPE' ? A.designWipeFamilies().map(([name, , n]) => ({ label: name, hint: String(n), tip: name + ', ' + n })).concat(wipePatches.map(([label,o])=>({label,hint:'SPL',tip:o.about})))
  : toolNow() === 'VIDEO EFFECT' ? PIC_OWN.map(o => ({ label: o.name, hint: o.kind, tip: D_(o.own) }))
  : MACHINE.map(m => ({ label: m.name, hint: m.ported ? 'SPL' : 'NATIVE', tip: D_(m) }));
A.designOpenOpts = openOpts;
// a design with a patch to edit (a ported program is hand-written microcode: its listing, no patch)
const patchOf = (/** @type {CommandCtx} */ c) => c.voiceGraph || graphOf(c.s, U.design.prog);
const okPatch = (/** @type {CommandCtx} */ c) => !!patchOf(c);
// a design with SPL to show and edit: a patch, or a program an SPL block wrote (spec 74)
const okText = (/** @type {CommandCtx} */ c) => okPatch(c) || !!(A.designProg(c.s) || { spl: '' }).spl;
// (what design.program's walk adds: a small effect)
const EFFECT_EXAMPLE = 'effect "HALF"\n  knob LEVEL = 50\n  left = left * LEVEL\n  right = right * LEVEL\nend';
const NO_PATCH = 'Hand-written: no patch';
const okNode = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => !!nodeOf(patchOf(c), String(a.id));
const someNode = (/** @type {CommandCtx} */ c, /** @type {() => number} */ r, /** @type {(n: MicroNode) => boolean} */ f = () => true) => { const g = graphOf(c.s, U.design.prog); const ns = g ? g.nodes.filter(f) : []; return ns.length ? ns[rnd(r, ns.length)] : null; };
const nodeTypesOf = (tool = toolNow()) => Object.keys(kitOf(tool).NODES).filter(t => t !== 'IN' && t !== 'OUT' && t !== 'MAKE' && t !== 'BLOCK' && !(tool === 'VOICE' && (t === 'NATIVE' || t === 'FEEDBACK' || ['SPECTRAL', 'BANK', 'RATE'].includes(kitOf(tool).NODES[t].group))) && !(tool !== 'VOICE' && (t === 'GATE' || t === 'VELOCITY'))); // (a key only a voice has)
A.designNodeTypes = () => nodeTypesOf();
// ---- your BLOCKS (roadmap 4, spec 51): a sound design (MUSIC EFFECT or VOICE) saved as one ('blocks' presets: { name,
// about, graph }), added to any sound design as a BLOCK node carrying the design whole (S88Micro.flatten opens it)
/** @returns {{ name: string, about?: string, graph: MicroGraph, defaults?: number[] }[]} */
const myBlocks = () => (L.user.blocks || []).map(u => { try { return typeof u.json === 'string' ? JSON.parse(u.json) : u.json; } catch (e) { return null; } }).filter(b => b && b.name && b.graph && Array.isArray(b.graph.nodes));
const blockNamed = (/** @type {unknown} */ name) => myBlocks().find(b => b.name === name) || null;
const soundTool = () => kitOf() === MC;
A.designBlocks = () => { L.loadPresets('blocks'); return myBlocks(); };
const NT = (/** @type {CommandCtx=} */ c) => c?.voiceGraph ? MC.NODES : kitOf().NODES; // (the node kinds of the tool open)

// The catalogue and Script use the same small SPL host. Only graph edits can
// reach the private context. It has no track, history, imports or playback.
const voiceEdits=new Set('add removeNode move wire unwire knob setting control param formula'.split(' ').map(k=>'design.'+k));
A.buildVoice=async src=>{
  const graph=voiceNew();
  const ctx=/** @type {CommandCtx} */ ({voiceGraph:graph,U:{design:{}}});
  let stage=0, name='VOICE 1', about=/** @type {string|undefined} */ (undefined), reason='';
  const result=await window.S88Spl.run(src,{
    song:()=>({}),steps:window.S88Spl.MAX_STEPS_LIVE,
    has:id=>voiceEdits.has(id) || ['design.tool','design.new','design.rename'].includes(id),
    check:(id,a)=>C.checkArgs(id,a), whyNot:()=>reason,
    exec(id,a) {
      reason='Start with design.tool value=5 and design.new.';
      if (!stage && id==='design.tool' && a.value===5) { stage++; return true; }
      if (stage===1 && id==='design.new' && a.factory==null) { stage++; return true; }
      if (stage!==2) return false;
      if (id==='design.rename' && typeof a.value==='string') {
        name=a.value.toUpperCase().slice(0,24);
        if (a.about!=null) about=String(a.about).toUpperCase().slice(0,160);
        return true;
      }
      reason='Check this node, setting or connection.';
      if (!voiceEdits.has(id) || !C.when(id,a,ctx)) return false;
      if ((id==='design.formula' || id==='design.knob') && typeof a.value!=='string') return false;
      const cmd=C.get(id);
      if (!cmd?.run) return false;
      cmd.run(ctx,a);
      return true;
    }
  });
  if (!result.ok) return {result};
  const program=stage===2 ? A.designEntry(graph,name,about,'VOICE') : null;
  if (!program?.wave || program.error) return {result:{...result,ok:false,error:program?.error || 'Build one voice.'}};
  const checked=MC.verify(program.wave);
  if (!checked.ok) return {result:{...result,ok:false,error:checked.error}};
  return {result,program};
};
// Use the program in hand. During installation its index is still one
// past the end of the bank until both edits pass document validation.
/** @param {CommandCtx} c @param {MicroProg} p @param {number} i */
function effectInsert(c,p,i) {
  const x = A.userInsert(c.s,i,p.defaults);
  return A.insertOps(c.t,list=>list.concat([x]));
}
/** @param {CommandCtx} c @param {MicroProg} p */
function showInsert(c,p) {
  U.mix.sel = null;
  U.mix.slot = A.inserts(c.tr).length;
  Host.say(p.name+' on '+c.tr.name+', insert '+(U.mix.slot+1));
}
// Commit the new design and any destinations as one validated edit.
/** @param {CommandCtx} c @param {MicroProg} p @param {string} label
 * @param {() => Op[]} route */
function commitDesign(c,p,label,route) {
  if (progs(c.s).length>=64) return false;
  const previous={...U.design};
  const ops=[...addDesign(c,p,p.name),...route()];
  window.S88Doc.seal();
  if (window.S88Doc.dispatch(ops,{label})) return true;
  Object.assign(U.design,previous);
  return false;
}
A.installEffect=(c,p)=>{
  const check = MC.verify(p), i = progs(c.s).length;
  if (!check.ok || !c.tr || A.inserts(c.tr).length>=3) return false;
  const entry=effectEntry(p,check.cost);
  if (!commitDesign(c,entry,'ADD EFFECT',()=>effectInsert(c,entry,i))) return false;
  showInsert(c,entry);
  return true;
};
A.voiceTargetError=(c,i)=>{
  if (!c.tr || c.tr.mode===4) return 'Choose a synth track';
  if (c.drum && !c.tr.kit?.[U.pad]) return 'Choose a drum pad';
  if (!A.patch()?.ops?.[U.op]) return 'Choose an operator';
  const sets=tabs(c.s);
  if (sets.length>=64 && (i==null || !sets.some(x=>x.design===i))) return 'Wavetable bank full';
  return '';
};
/** @param {CommandCtx} c @param {MicroProg} p @param {number} i @param {string[]} frames */
function printVoice(c,p,i,frames) {
  const sets=tabs(c.s), k=sets.findIndex(x=>x.design===i);
  let name=k>=0 ? sets[k].name : p.name.slice(0,24);
  if (k<0) {
    // Operators look up a table by name, including the factory bank.
    const taken=new Set([...D.romTables(),...sets].map(x=>x.name));
    for (let n=2; taken.has(name); n++) {
      const suffix=' '+n;
      name=p.name.slice(0,24-suffix.length)+suffix;
    }
  }
  const set={name,frames,design:i};
  const op={...A.patch().ops[U.op],type:'TABLE',table:name};
  if (MC.readsShape(p.graph)) op.pos=Math.round((p.defaults?.[0] ?? 0)*127/100);
  if (!op.morph) op.morph=D.newMorph();
  return [k>=0 ? O.set(['tables',k],set) : O.insert(['tables'],sets.length,set),O.set(A.tableOpPath(),op)];
}
A.keepVoice=(p,frames)=>{
  const c=C.ctx(), i=progs(c.s).length;
  if (!p.wave || p.error || p.tool!=='VOICE') return false;
  if (!frames) return commitDesign(c,p,'RUN',()=>[]);
  if (!frames.length || A.voiceTargetError(c)) return false;
  const entry={...p};
  if (!commitDesign(c,entry,'USE VOICE',()=>printVoice(c,entry,i,frames.map(D.frameToB64)))) return false;
  const op=A.patch().ops[U.op], set=tabs(M.song).findIndex(x=>x.design===i);
  Object.assign(U.table,{aim:false,fresh:false,set:D.romTables().length+set,frame:Math.round((op.pos||0)*(frames.length-1)/127),page:0,view:frames.length>1?1:0});
  return true;
};

// BUILT (docs/INSTRUMENT.md 11): a modelled instrument from a script. The description an SPL script builds (use
// "instrument"; ui/spl/instruments has the shipped ones) is checked here for its shape, then by the engine as it will
// build it (Instrument::load, the cost: builtCheck), and given to the selected operator, which becomes BUILT
const BUILT_KEYS = ['pos', 'posY', 'posZ', 'damp', 'snap', 'cons', 'breath'];
/** @param {any} d @returns {string} */
// the engine's last refusal and the description it refused, in its words (why design.instrument did not run, and does
// not for that description again)
let builtRefused = { key: '', why: '' };
A.builtIssue = d => {
  if (builtRefused.why && d && JSON.stringify(d) === builtRefused.key) return builtRefused.why;
  if (!d || typeof d !== 'object' || Array.isArray(d)) return 'Give an instrument: use "instrument" and build one';
  if (typeof d.instrument !== 'string' || !d.instrument.trim()) return 'Give the instrument a name';
  if (!Array.isArray(d.parts) || !d.parts.length) return 'The instrument has no parts';
  if (d.parts.length > 32) return 'An instrument has at most 32 parts';
  const cs = Array.isArray(d.controls) ? d.controls : [];
  if (cs.length > 7) return 'An instrument has at most seven controls';
  for (const k of cs) {
    if (!k || typeof k.name !== 'string' || !k.name || k.name.length > 8) return 'Name each control in one to eight letters';
    if (typeof k.tip === 'string' && k.tip.length > 79) return 'The tip of ' + k.name + ' is longer than 79 letters';
  }
  if (JSON.stringify(d).length > 20000) return 'The instrument is too long to keep in the song';
  return '';
};
C.defs('design', [
  { id: 'design.tool', args: { value: 'int' }, label: 'TOOL', noIcon: 'a choice', tip: (c, a) => a.value != null && TOOLS[a.value] ? D_(TOOLS[a.value]) : 'Design tool',
    get: () => U.design.tool, opts: () => TOOLS.map(t => ({ label: t.name, tip: D_(t) })), gen: (c, r) => ({ value: rnd(r, TOOLS.length) }),
    run: (c, a) => { U.design.tool = clamp(a.value | 0, 0, TOOLS.length - 1); if (!A.designProg(c.s)) { const h = A.designsHere(c.s); if (h.length) U.design.prog = h[0][0]; U.design.sel = ''; U.design.wire = null; } } }, // (a design of the tool's open, if it has any)
  { id: 'design.prog', args: { value: 'int' }, label: 'DESIGN', noIcon: 'a choice', when: c => progs(c.s).length > 0, whyNot: () => 'No designs', tip: 'Design',
    get: () => U.design.prog, opts: c => progs(c.s).map(p => ({ label: p.name, tip: p.error ? 'Error' : A.designCost(p) + ' cycles' })),
    gen: (c, r) => progs(c.s).length ? { value: rnd(r, progs(c.s).length) } : null,
    run: (c, a) => { U.design.prog = clamp(a.value | 0, 0, progs(c.s).length - 1); U.design.tool = TOOL_AT[toolOfProg(progs(c.s)[U.design.prog])]; U.design.sel = ''; U.design.wire = null; } }, // (its tool with it)
  { id: 'design.palette', args: { value: 'int' }, label: 'PALETTE', icon: 'pVid',
    tip: 'Change the colours of this picture design',
    when: (c,a) => !c.voiceGraph && okPatch(c) && A.designProg(c.s)?.kind === 'GEN' &&
      (a.value == null || !!window.S88Pix.PALETTES[a.value]),
    whyNot: 'Choose a picture generator and one of its palettes',
    opts: () => window.S88Pix.PALETTES, get: c => A.designProg(c.s)?.pal || 0,
    gen: (c,r) => ({value:rnd(r,window.S88Pix.PALETTES.length)}),
    run: (c,a) => editGraph(c,g => { g.pal=a.value; }) },
  { id: 'design.instrument', args: { inst: 'obj', k: 'int?' }, label: 'INSTRUMENT', icon: 'T_BUILT',
    tip: 'Give the selected operator the instrument a script built',
    gen: () => null,
    when: (c, a) => !!c.tr && c.tr.mode !== 4 && !!A.patch()?.ops?.[a.k != null ? a.k | 0 : U.op | 0] && !A.builtIssue(a.inst),
    whyNot: (c, a) => !c.tr || c.tr.mode === 4 ? 'Choose a synth track' : !A.patch()?.ops?.[a.k != null ? a.k | 0 : U.op | 0] ? 'Choose an operator' : A.builtIssue(a.inst),
    run: async (c, a) => {
      const k = a.k != null ? clamp(a.k | 0, 0, 3) : U.op | 0, inst = JSON.parse(JSON.stringify(a.inst));
      delete inst.slots;
      // the engine's word on it (no engine answering: the shape checked above is all)
      /** @type {any} */ let r = null;
      try { r = await L.api('builtCheck', inst); } catch (e) { r = null; }
      if (r && r.ok === false) { builtRefused = { key: JSON.stringify(a.inst), why: String(r.error || 'The instrument cannot be built') }; Host.say(builtRefused.why); return false; }
      if (r && r.slots) inst.slots = r.slots | 0;
      await C.exec('op.kind', { k, type: 'BUILT' });
      const tr = A.tr(), at = tr.mode === 3 && tr.kit ? ['tracks', U.track, 'kit', Math.min(U.pad, tr.kit.length - 1), 'ops', k] : ['tracks', U.track, 'patch', 'ops', k];
      const ops = [O.set(at.concat('inst'), inst)];
      // (each knob at its middle: the control at the value the description gives, as the engine reads it)
      (inst.controls || []).slice(0, 7).forEach((/** @type {unknown} */ _ct, /** @type {number} */ i) => { ops.push(O.set(at.concat(BUILT_KEYS[i]), i < 3 ? 64 : 50)); });
      Host.say(String(inst.instrument).toUpperCase() + ' ON OPERATOR ' + 'ABCD'[k] + (inst.slots ? ', ' + inst.slots + ' SLOTS A NOTE' : ''));
      return ops; } },
  { id: 'design.dsp', args: { name:'str', about:'str?', knobs:'list', defaults:'list?', nodes:'list', wires:'list' }, label:'DSP PATCH', icon:'link',
    tip:'Build an editable DSP patch from nodes and cables.',
    gen:()=>({name:'THRU',knobs:['P1','P2','P3','P4'],nodes:[['in','IN',30,150],['out','OUT',240,150]],wires:[['in','L','out','L'],['in','R','out','R']]}),
    when:(c,a)=>!patchIssue(c,a), whyNot:patchIssue,
    run:(c,a)=>addDesign(c,A.designEntry(MC.patch(a),a.name,a.about),a.name.toUpperCase()) },
  { id: 'design.pixel', args: { name:'str', nodes:'list', palette:'int|str?', black:'bool?', knobs:'list?', wipe:'bool?' }, label:'PIXEL PATCH', icon:'pVid',
    tip:'Build a VSE pixel program from named nodes and sockets',
    gen:()=>({name:'STRIPES',nodes:[['x','X',30,30],['out','OUT',160,30,{v:'x'}]]}),
    when:(c,a)=>{ if (progs(c.s).length>=64) return false; try { PX.patch(a); return true; } catch { return false; } },
    whyNot:(c,a)=>{ if (progs(c.s).length>=64) return '64 designs at most'; try { PX.patch(a); return ''; } catch (e) { return String(/** @type {Error} */ (e).message); } },
    run:(c,a)=>addDesign(c,A.designEntry(PX.patch(a),a.name,undefined,a.wipe?'WIPE':'VIDEO EFFECT'),a.name.toUpperCase()) },
  { id: 'design.new', args: { factory: 'int?' }, label: 'NEW DESIGN', icon: 'plus', when: c => progs(c.s).length < 64, whyNot: () => '64 designs at most',
    tip: (c, a) => toolNow() === 'MANGLER' ? (a.factory === 1 ? 'New maker' : 'New changer') : a.factory != null && FACTORY[a.factory] ? 'New ' + FACTORY[a.factory].name : 'New design',
    gen: (c, r) => toolNow() === 'MANGLER' ? { factory: rnd(r, 2) } : r() < 0.5 || toolNow() !== 'MUSIC EFFECT' ? {} : { factory: rnd(r, FACTORY.length) },
    run: (c, a) => {
      if (toolNow() === 'MANGLER') return addDesign(c, A.designEntry(mangleNew(a.factory === 1), 'X', undefined, 'MANGLER'), a.factory === 1 ? 'MAKER 1' : 'MANGLE 1');
      if (toolNow() === 'VOICE' && a.factory == null) return addDesign(c, A.designEntry(voiceNew(), 'X', undefined, 'VOICE'), 'VOICE 1');
      const tool = a.factory != null ? 'MUSIC EFFECT' : toolNow();
      if (tool !== 'MUSIC EFFECT') return addDesign(c, A.designEntry(picNew(tool), 'X', undefined, tool), tool === 'WIPE' ? 'WIPE 1' : 'PICTURE 1');
      const f = a.factory != null ? FACTORY[clamp(a.factory | 0, 0, FACTORY.length - 1)] : null;
      return addDesign(c, A.designEntry(f ? MC.patch(f) : Object.assign(IO(), { knobs: ['P1', 'P2', 'P3', 'P4'] }), 'X', f ? f.about : undefined), f ? f.name : 'EFFECT 1');
    } },
  // (the two menus on the page: a press opens the list, a pick runs design.new or design.open)
  { id: 'design.newMenu', args: { open: 'fn?' }, label: 'NEW', icon: 'plus', when: c => progs(c.s).length < 64, whyNot: () => '64 designs at most', tip: 'New design', gen: () => ({}), run: (c, a) => { if (a.open) a.open(); } },
  { id: 'design.openMenu', args: { open: 'fn?' }, label: 'FACTORY', icon: 'folder', when: c => progs(c.s).length < 64, whyNot: () => '64 designs at most', tip: 'Factory designs', gen: () => ({}), run: (c, a) => { if (a.open) a.open(); } },
  { id: 'design.open', args: { value: 'int', tool: 'int?' }, label: 'FACTORY', noIcon: 'a choice', when: c => progs(c.s).length < 64, whyNot: () => '64 designs at most',
    tip: (c, a) => { const o = openOpts()[a.value | 0]; return o && a.value != null ? 'Open ' + o.label : 'Factory designs'; },
    opts: () => openOpts(), gen: (c, r) => ({ value: rnd(r, openOpts().length) }),
    run: (c, a) => {
      if (a.tool != null && TOOL_OF[a.tool]) U.design.tool = a.tool | 0; // (a tool named: the walk's way in, from VID)
      const tool = toolNow(), i = Math.max(0, a.value | 0);
      if (tool === 'VOICE') { const k = VOICE_OWN[Math.min(i, VOICE_OWN.length - 1)], o = MC.VOICES[k]; return addDesign(c, {...A.designEntry(JSON.parse(JSON.stringify(o.graph)), 'X', o.about, 'VOICE'),ported:k}, k); }
      if (tool === 'MANGLER') { const k = MANGLE_OWN[Math.min(i, MANGLE_OWN.length - 1)], o = MANGLE_FACTORY[k], g = JSON.parse(JSON.stringify(o.graph)); g.defaults = o.defaults.slice(); const e = A.designEntry(g, 'X', o.about, 'MANGLER'); if (o.spl) e.spl = o.spl; return addDesign(c, e, k); } // (one written in SPL: its script, comments and all)
      if (tool === 'WIPE') {
        const families=A.designWipeFamilies(), patch=wipePatches[i-families.length];
        if (patch) return addDesign(c,A.designEntry(JSON.parse(JSON.stringify(patch[1].graph)),'X',patch[1].about,'WIPE'),patch[0]);
        const f=families[Math.min(i,families.length-1)];
        return addDesign(c, A.designEntry(wipeGraph(f[1]), 'X', 'THE WIPE ROM\'S ' + f[0] + ': ITS WIPE NUMBER PICKS ONE OF ' + f[2], 'WIPE'), wipeName(f[1])); }
      if (tool === 'VIDEO EFFECT') { const o = PIC_OWN[Math.min(i, PIC_OWN.length - 1)]; return addDesign(c, A.designEntry(JSON.parse(JSON.stringify(o.own.graph)), 'X', o.own.about, 'VIDEO EFFECT'), o.name); }
      const k = clamp(i, 0, MACHINE.length - 1); return addDesign(c, machineEntry(k), MACHINE[k].name);
    } },
  // (a block's script: the SPL a design was written as, kept on it as its SPL view; any edit of the design drops it)
  { id: 'design.source', args: { value: 'str' }, label: 'SOURCE', noIcon: 'internal', when: okProg, tip: 'Keep its SPL', gen: c => ({ value: A.designText(A.designProg(c.s)) }),
    run: (c, a) => [O.set(['micro', U.design.prog, 'spl'], String(a.value).slice(0, 20000))] },
  // (spec 74) an insert effect written in SPL (an `effect` block, os/core/spl-effect.js) put in the song's designs as its
  // program: hand-written microcode, no patch, the block kept as its SPL view; checked as the engine checks it
  { id: 'design.program', args: { prog: 'obj' }, label: 'PROGRAM', noIcon: 'internal', when: (c, a) => progs(c.s).length < 64 && !!a.prog && MC.verify(a.prog).ok,
    whyNot: (c, a) => progs(c.s).length >= 64 ? '64 designs at most' : !a.prog ? 'No program' : MC.verify(a.prog).error, tip: 'Add a program',
    gen: () => window.S88Effect ? { prog: window.S88Effect.from(EFFECT_EXAMPLE).prog } : null,
    run: (c, a) => {
      const e = effectEntry(a.prog, MC.verify(a.prog).cost);
      return addDesign(c, e, e.name); } },
  { id: 'design.rename', args: { about: 'str?' }, label: 'RENAME', icon: 'rename', when: okProg, tip: 'Rename', prompt: { title: 'RENAME', text: 'Name:', value: c => (A.designProg(c.s) || { name: '' }).name || 'DESIGN', max: 24 },
    gen: () => ({ value: 'FX ' + Math.floor(Math.random() * 100) }), run: (c, a) => [O.set(['micro', U.design.prog, 'name'], String(a.value).toUpperCase().slice(0, 24))].concat(a.about != null ? [O.set(['micro', U.design.prog, 'about'], String(a.about).toUpperCase().slice(0, 160))] : []) }, // (about: what it is, in a line; a script's, ui/spl/libraries/mangles.spl)
  { id: 'design.remove', args: {}, label: 'DELETE', icon: 'trash', when: okProg, tip: 'Delete design', gen: () => ({}),
    run: c => {
      const i = U.design.prog, list = progs(c.s).filter((_, k) => k !== i);
      /** @type {Op[]} */
      const ops = [O.remove(['micro'], i)];
      const re = (/** @type {number | undefined} */ k) => k == null || k < i ? k : k === i ? -1 : k - 1;
      ops.push(...A.remapInserts(c.s, x => x.type === 'USER' && x.prog >= i ? { ...x, prog: re(x.prog) } : x));
      const v = vidApi();
      if (v && c.s.video) [0, 1, 2, 3].forEach(ch => ['prog', 'fx', 'wprog'].forEach(key => { const k = /** @type {number | undefined} */ (v.get(c.s, ch, key)); if (k != null && k >= i) ops.push(...v.ops(c.s, ch, key, re(k))); }));
      // and every USER mangle, in the patterns' chains and the operators' (section 49, MANGLER DESIGN)
      const walk = (/** @type {any} */ o, /** @type {Path} */ path, /** @type {number} */ depth) => {
        if (!o || typeof o !== 'object' || depth > 6) return;
        if (Array.isArray(o.mangles) && o.mangles.some((/** @type {any} */ m) => m && m.type === 'USER' && m.prog != null && m.prog >= i))
          ops.push(O.set(path.concat('mangles'), o.mangles.map((/** @type {any} */ m) => m && m.type === 'USER' && m.prog != null && m.prog >= i ? Object.assign({}, m, { prog: re(m.prog) }) : m)));
        for (const k of Object.keys(o)) if (k !== 'mangles' && k !== 'notes' && o[k] && typeof o[k] === 'object') walk(o[k], path.concat(Array.isArray(o) ? +k : k), depth + 1);
      };
      c.s.tracks.forEach((t, k) => walk(t, ['tracks', k], 0));
      // and every wavetable set printed from a voice: its frames kept, a drawn set now (-1), the later ones one down
      tabs(c.s).forEach((t, k) => { if (t.design != null && t.design >= i) ops.push(O.set(['tables', k, 'design'], re(t.design))); });
      U.design.prog = Math.max(0, i - 1); U.design.sel = '';
      const h = A.designsHere({ ...c.s, micro: list }); if (h.length && !h.some(([k]) => k === U.design.prog)) U.design.prog = h[h.length - 1][0];
      return ops;
    } },
  // (THE RACKS, roadmap 6: a module's node, added by its SPL function, says so. id: the node's own name, where the script
  // wants to cable it without reading the song; mod: the module it belongs to; ins, outs: its sockets that are jacks on
  // the faceplate, {hz: "FM", depth: "LEVEL"} (a socket and its name); knobs: its settings that are knobs there, the same way)
  { id: 'design.add', args: { type: 'str', x: 'int?', y: 'int?', id: 'str?', mod: 'str?', ins: 'obj|str?', outs: 'obj|str?', knobs: 'obj|str?', face: 'str?', row: 'int?' }, label: 'ADD NODE', icon: 'plus',
    when: (c, a) => okPatch(c) && Object.hasOwn(NT(c),a.type) && a.type !== 'IN' && a.type !== 'OUT' && a.type !== 'MAKE' && (a.id == null || (NODE_ID.test(String(a.id)) && !nodeOf(patchOf(c), String(a.id)))),
    whyNot: (c, a) => !okProg(c) ? 'No design' : !okPatch(c) ? NO_PATCH : a.id != null && !NODE_ID.test(String(a.id)) ? 'Letters, digits, a dot' : a.id != null && NT(c)[a.type] ? a.id + ' exists' : 'No such node', tip: (c, a) => NT(c)[a.type] ? 'Add ' + a.type : 'Add node',
    gen: (c, r) => ({ type: nodeTypesOf()[rnd(r, nodeTypesOf().length)], x: 20 + rnd(r, 500), y: 20 + rnd(r, 300) }),
    run: (c, a) => editGraph(c, g => { const id = a.id != null ? String(a.id) : newId(g, a.type), T = NT(c)[a.type];
      /** @type {MicroNode} */ const n = Object.assign({ id, type: a.type, x: a.x != null ? a.x : 200 + (g.nodes.length % 5) * 20, y: a.y != null ? a.y : 60 + (g.nodes.length % 7) * 30, p: {} }, a.type === 'EXPR' ? { f: 'A' } : {});
      if (a.mod) n.mod = String(a.mod).toUpperCase().slice(0, 16);
      if (a.face && /^[a-z]{0,8}(:[a-z]{1,8})?$/.test(String(a.face))) n.face = String(a.face);
      if ((a.row | 0) > 0) n.row = Math.min(32, a.row | 0); // (the cabinet's row its module is on, after the first: racks.spl's row)
      const ji = faceNames(a.ins, T.ins.map(q => String(q[0]))), jo = faceNames(a.outs, T.outs.map(q => String(q[0]))), kn = faceNames(a.knobs, (T.params || []).map(q => String(q[0])));
      if (ji) n.jin = ji; if (jo) n.jout = jo; if (kn) n.knobs = kn;
      g.nodes.push(n); c.U.design.sel = id; }) },
  // (THE RACKS' colourways, 49.12) a look the rack may wear, declared by its SPL (racks.spl's style): NAME, the STYLE
  // it belongs to (east, west) and VALUE {plate: "#111", ink: "#fff", knob: "silver"}: its colours and its knob and jack kinds.
  // Kept with the rack (g.looks); the first is worn until design.rackLook picks another
  { id: 'design.look', args: { name: 'str', style: 'str', value: 'obj|str', wear: 'bool?' }, label: 'COLOURWAY', noIcon: 'script declaration', tip: 'Declare a colourway the rack can wear',
    when: (c, a) => okPatch(c) && /^[A-Z0-9 ]{1,12}$/.test(String(a.name || '').toUpperCase()) && /^[a-z]{1,8}$/.test(String(a.style || '')), whyNot: c => okPatch(c) ? 'A name of 12 letters and a style' : NO_PATCH,
    gen: () => ({ name: 'GREY', style: 'east', value: { plate: '#333', ink: '#fff' } }),
    run: (c, a) => editGraph(c, g => { const look = A.rackLookParse(a.value), name = String(a.name).toUpperCase();
      g.looks = (g.looks || []).filter(l => l.name !== name).concat([Object.assign(look, { name, style: String(a.style) })]).slice(-8); if (a.wear) g.look = name; }) },
  { id: 'design.addMenu', args: { open: 'fn?' }, label: 'ADD NODE', icon: 'plus', when: okPatch, whyNot: c => okProg(c) ? NO_PATCH : 'No design', tip: 'Add node', gen: () => ({}), run: (c, a) => { if (a.open) a.open(); } },
  { id: 'design.select', args: { id: 'str' }, label: 'NODE', icon: 'hand', when: (c, a) => !a.id || okNode(c, a), tip: 'Select node', gen: (c, r) => { const n = someNode(c, r); return n ? { id: n.id } : null; },
    run: (c, a) => { U.design.sel = String(a.id || ''); } },
  { id: 'design.move', args: { id: 'str', x: 'int', y: 'int' }, label: 'MOVE NODE', icon: 'hand', when: okNode, tip: 'Move node', gen: (c, r) => { const n = someNode(c, r); return n ? { id: n.id, x: rnd(r, 560), y: rnd(r, 360) } : null; },
    run: (c, a) => editGraph(c, g => { const n = nodeOf(g, a.id); if (n) { n.x = clamp(a.x | 0, 0, 2000); n.y = clamp(a.y | 0, 0, 2000); } }) },
  { id: 'design.block.save', args: {}, label: 'SAVE BLOCK…', icon: 'save', tip: 'Save as block',
    when: c => soundTool() && okPatch(c) && !!A.designProg(c.s) && !(/** @type {MicroProg} */ (A.designProg(c.s))).error, whyNot: () => soundTool() ? 'Fix the error first' : 'Sound designs only',
    prompt: { title: 'SAVE BLOCK', text: 'Name:', value: c => { const p = A.designProg(c.s); return p ? p.name : 'BLOCK'; } }, gen: (c, r) => ({ value: 'BLOCK ' + rnd(r, 99) }),
    run: (c, a) => { const p = /** @type {MicroProg} */ (A.designProg(c.s)), name = String(a.value || '').toUpperCase().trim().slice(0, 24); if (!name) return;
      return L.saveUser('blocks', name, { name, about: p.about || '', graph: A.clone(graphOf(c.s, U.design.prog)), defaults: (p.graph && p.graph.defaults) || null }).then(() => { Host.say('Kept the block ' + name); }); } },
  { id: 'design.block.add', args: { name: 'str', x: 'int?', y: 'int?' }, label: (c, a) => a.name ? String(a.name) : 'ADD BLOCK', icon: 'plus', tip: (c, a) => 'Add ' + (a.name || 'block'),
    when: (c, a) => soundTool() && okPatch(c) && !!blockNamed(a.name), whyNot: () => soundTool() ? 'No blocks' : 'Sound designs only',
    needs: () => myBlocks().length ? null : ['design.block.save', { value: 'MY BLOCK' }],
    gen: (c, r) => { const l = myBlocks(); return l.length ? { name: l[rnd(r, l.length)].name } : null; },
    run: (c, a) => { const b = /** @type {NonNullable<ReturnType<typeof blockNamed>>} */ (blockNamed(a.name)), d = b.defaults || [50, 50, 50, 50];
      return editGraph(c, g => { const id = newId(g, 'BLOCK'); g.nodes.push({ id, type: 'BLOCK', x: a.x != null ? a.x : 200, y: a.y != null ? a.y : 60 + (g.nodes.length % 7) * 30,
        p: { K1: (d[0] != null ? d[0] : 50) / 100, K2: (d[1] != null ? d[1] : 50) / 100, K3: (d[2] != null ? d[2] : 50) / 100, K4: (d[3] != null ? d[3] : 50) / 100 }, block: { name: b.name, graph: A.clone(b.graph) } }); U.design.sel = id; }); } },
  { id: 'design.block.remove', args: { name: 'str' }, label: 'DELETE BLOCK', icon: 'trash', tip: (c, a) => 'Delete ' + (a.name || 'block'), when: (c, a) => !!blockNamed(a.name),
    confirm: { title: 'DELETE BLOCK', text: (c, a) => 'Delete the block ' + a.name + '? The designs using it keep their copy.', ok: 'DELETE' },
    gen: (c, r) => { const l = myBlocks(); return l.length ? { name: l[rnd(r, l.length)].name } : null; },
    run: (c, a) => L.api('deletePreset', 'blocks', String(a.name)).then(() => L.refreshUser('blocks')).then(() => { Host.say('Deleted the block ' + a.name); }) },
  { id: 'design.removeNode', args: { id: 'str' }, label: 'REMOVE NODE', icon: 'trash', when: (c, a) => okNode(c, a) && !/^(IN|OUT|MAKE)$/.test((nodeOf(patchOf(c), a.id) || { type: '' }).type), whyNot: () => 'IN and OUT stay', tip: 'Remove node',
    gen: (c, r) => { const n = someNode(c, r, m => m.type !== 'IN' && m.type !== 'OUT' && m.type !== 'MAKE'); return n ? { id: n.id } : null; },
    run: (c, a) => editGraph(c, g => { g.nodes = g.nodes.filter(n => n.id !== a.id); g.wires = g.wires.filter(w => w.from !== a.id && w.to !== a.id); if (c.U.design.sel === a.id) c.U.design.sel = ''; }) },
  // EXPR (roadmap 5): the formula a node stands for, written in SPL's expressions (S88Micro.formula)
  { id: 'design.formula', args: { id: 'str' }, label: 'FORMULA', icon: 'shText', when: (c, a) => okNode(c, a) && (nodeOf(patchOf(c), a.id) || { type: '' }).type === 'EXPR', whyNot: () => 'Pick a FORMULA node',
    tip: 'Edit formula',
    prompt: { title: 'FORMULA', text: 'A, B, K1-K4:', value: (c, a) => String((/** @type {any} */ (nodeOf(patchOf(c), a.id)) || {}).f || 'A'), max: 200 },
    needs: c => okPatch(c) && soundTool() ? ['design.add', { type: 'EXPR' }] : null,
    gen: (c, r) => { const n = someNode(c, r, m => m.type === 'EXPR'); return n ? { id: n.id, value: ['A * 0.5', 'LOWPASS(A, 200 + K1 * 4000)', 'A * (1 + LFO(5) * K2)', 'DRIVE(A, 1 + K1 * 20) * 0.5'][rnd(r, 4)] } : null; },
    run: (c, a) => { const f = String(a.value || '').trim().slice(0, 200); if (!f) return; const ok = window.S88Micro.formula(f);
      if (ok.error && !c.voiceGraph) Host.say(ok.error.charAt(0) + ok.error.slice(1).toLowerCase());
      return editGraph(c, g => { const n = nodeOf(g, a.id); if (n) /** @type {any} */ (n).f = f; }); } },
  { id: 'design.param', args: { id: 'str', name: 'str', value: 'num' }, label: 'SETTING', noIcon: 'a number', when: (c, a) => okNode(c, a) && !!(NT(c)[(nodeOf(patchOf(c), a.id) || { type: '' }).type] || { params: [] }).params.find(q => q[0] === a.name),
    tip: (c, a) => a.id + ' ' + a.name,
    get: (c, a) => { const n = nodeOf(patchOf(c), a.id), q = n && NT(c)[n.type].params.find(x => x[0] === a.name); return n && n.p && n.p[a.name] != null ? n.p[a.name] : q ? q[1] : 0; },
    gen: (c, r) => { const n = someNode(c, r, m => NT(c)[m.type].params.length > 0); if (!n) return null; const qs = NT(c)[n.type].params, q = qs[rnd(r, qs.length)]; return { id: n.id, name: q[0], value: q[2] + r() * (q[3] - q[2]) }; },
    run: (c, a) => editGraph(c, g => { const n = nodeOf(g, a.id), q = n && NT(c)[n.type].params.find(x => x[0] === a.name); if (n && q) {
      const value=n.slider ? clamp(Math.round(a.value),n.slider[1],n.slider[2]) : clamp(+a.value,q[2],q[3]);
      n.p={...n.p,[a.name]:value};
    } }) },
  { id: 'design.wire', args: { from: 'str', out: 'int', to: 'str', in: 'int' }, label: 'CABLE', icon: 'link', tip: 'Plug cable',
    when: (c, a) => { const g = patchOf(c), f = nodeOf(g, a.from), t = nodeOf(g, a.to); return !!f && !!t && a.from !== a.to && a.out >= 0 && a.out < NT(c)[f.type].outs.length && a.in >= 0 && a.in < NT(c)[t.type].ins.length; },
    gen: (c, r) => { const f = someNode(c, r, n => NT(c)[n.type].outs.length > 0), t = someNode(c, r, n => NT(c)[n.type].ins.length > 0); return f && t && f !== t ? { from: f.id, out: rnd(r, NT(c)[f.type].outs.length), to: t.id, in: rnd(r, NT(c)[t.type].ins.length) } : null; },
    run: (c, a) => editGraph(c, g => { const t = /** @type {MicroNode} */ (nodeOf(g, a.to)), inName = NT(c)[t.type].ins[a.in][0], f = /** @type {MicroNode} */ (nodeOf(g, a.from)), outName = NT(c)[f.type].outs[a.out][0];
      g.wires = g.wires.filter(w => !(w.to === a.to && (w.in === a.in || w.in === inName))); g.wires.push({ from: a.from, out: outName, to: a.to, in: inName }); c.U.design.wire = null; }) },
  { id: 'design.unwire', args: { to: 'str', in: 'int' }, label: 'UNPLUG', icon: 'del', when: (c, a) => { const g = patchOf(c), t = nodeOf(g, a.to); return !!t && !!g && g.wires.some(w => w.to === a.to && (w.in === a.in || w.in === (NT(c)[t.type].ins[a.in] || [])[0])); },
    tip: 'Unplug', gen: (c, r) => { const g = patchOf(c); if (!g || !g.wires.length) return null; const w = g.wires[rnd(r, g.wires.length)], t = nodeOf(g, w.to); return t ? { to: w.to, in: typeof w.in === 'number' ? w.in : NT(c)[t.type].ins.findIndex(q => q[0] === w.in) } : null; },
    run: (c, a) => editGraph(c, g => { const t = nodeOf(g, a.to), nm = t ? (NT(c)[t.type].ins[a.in] || [])[0] : ''; g.wires = g.wires.filter(w => !(w.to === a.to && (w.in === a.in || w.in === nm))); }) },
  // Display metadata lives beside the graph. Changing it never recompiles the signal or prints a table.
  { id: 'design.control', args: { k: 'int', start: 'int?', label: 'str', group: 'str?', scale: 'str?', low: 'num?', high: 'num?', unit: 'str?', tip: 'str?' },
    label: 'PANEL CONTROL', noIcon: 'script declaration', tip: 'Describe a knob on the playing surface',
    when: (c, a) => okPatch(c) && (c.voiceGraph || ['VOICE', 'VIDEO EFFECT', 'MUSIC EFFECT'].includes(toolNow())) &&
      !!panelControl(a,knobsHere(c),c.voiceGraph ? null : A.designProg(c.s)),
    whyNot: 'Choose a voice, insert or video knob. Use a short label and a rising range. Exponential ranges start above zero. Switches take no range or unit.',
    gen: () => ({ k: 0, label: 'Shape', unit: '%' }),
    run: (c, a) => {
      const controls = patchOf(c)?.controls || {};
      const order = controls[a.k]?.order ?? Object.keys(controls).length;
      const control=panelControl(a,knobsHere(c),c.voiceGraph ? null : A.designProg(c.s));
      if (!control) return [];
      const next={ ...controls, [a.k]: { ...control, order } };
      if (c.voiceGraph) { c.voiceGraph.controls=next; return []; }
      return [O.set(['micro', U.design.prog, 'graph', 'controls'], next)];
    } },
  { id: 'design.knob', args: { k: 'int', start: 'int?' }, label: 'NAME KNOB', icon: 'rename', when: (c, a) => okPatch(c) && a.k >= 0 && a.k < knobsHere(c), whyNot: c => okProg(c) ? NO_PATCH : 'No design', tip: (c, a) => 'Name knob ' + ((a.k | 0) + 1),
    prompt: { title: 'KNOB NAME', text: 'Name:', value: (c, a) => ((A.designProg(c.s) || {}).knobs || [])[a.k] || 'P' + (a.k + 1), max: 10 },
    gen: (c, r) => ({ k: rnd(r, knobsHere(c)), value: 'K' + rnd(r, 100) }),
    run: (c, a) => editGraph(c, g => { const n = knobsHere(c), d = !c.voiceGraph && toolNow() === 'MUSIC EFFECT' ? 'P' : 'K', k = (g.knobs || []).slice(0, n); while (k.length < n) k.push(d + (k.length + 1)); k[a.k] = String(a.value).toUpperCase().slice(0, 10) || d + (a.k + 1); g.knobs = k;
      if (!c.voiceGraph && a.start != null && toolNow() === 'MANGLER') { const s = (g.defaults || []).slice(0, 4); while (s.length < 4) s.push(64); s[a.k] = clamp(a.start | 0, 0, 127); g.defaults = s; } }) }, // (start: where a USER mangle playing it sets this knob)
  // (VOICE DESIGN) 0 selects the initial shape. 1 to 3 are printed into the table.
  { id: 'design.setting', needs: c => toolNow() === 'VOICE' && A.designProg(c.s) ? null : ['design.open', { tool: 5, value: 0 }], args: { k: 'int', value: 'int' }, label: (c, a) => ((A.designProg(c.s) || {}).knobs || VOICE_KNOBS)[clamp(a.k | 0, 0, 3)] || 'SETTING', noIcon: 'a number',
    when: (c, a) => okPatch(c) && (c.voiceGraph || toolNow() === 'VOICE') && a.k >= 0 && a.k <= 3, whyNot: c => okProg(c) ? 'Knobs 1 to 4' : 'No design',
    tip: (c, a) => 'Knob ' + ((a.k | 0) + 1), range: { min: 0, max: 100 },
    get: (c, a) => ((A.designProg(c.s) || {}).defaults || [0, 50, 50, 50])[clamp(a.k | 0, 0, 3)] | 0,
    gen: (c, r) => ({ k: 1 + rnd(r, 3), value: rnd(r, 101) }),
    run: (c, a) => editGraph(c, g => { const d = (g.defaults || [0, 50, 50, 50]).slice(0, 4); while (d.length < 4) d.push(50); d[clamp(a.k | 0, 0, 3)] = clamp(Math.round(+a.value || 0), 0, 100); g.defaults = d; }) },
  { id: 'design.use', args: {}, label: 'USE', icon: 'link',
    when: c => { const p = A.designProg(c.s); if (!p) return false; const t = toolOfProg(p);
      if (t === 'VOICE') return !p.error && !!p.wave && !A.voiceTargetError(c,U.design.prog);
      return t === 'MUSIC EFFECT' ? !!c.tr && A.inserts(c.tr).length < 3 : t === 'MANGLER' ? !!c.pat && !p.error && !!p.nm && p.nm.length > 0 && (c.pat.mangles || []).length < 16 : !!p.px && p.px.length > 0 && !p.error; },
    whyNot: c => { const p = A.designProg(c.s); return !p ? 'No design to put on' : p.error ? 'It does not compile' : toolOfProg(p) === 'VOICE' ? (A.voiceTargetError(c,U.design.prog) || 'No compiled voice') : toolOfProg(p) === 'MANGLER' ? (c.pat ? 'The pattern has sixteen mangles' : 'No pattern to put it on') : toolOfProg(p) !== 'MUSIC EFFECT' ? 'It does not compile' : 'The track has three inserts'; },
    tip: c => { const p = A.designProg(c.s), ch = (vidApi() ? vidApi().ui().sel : 0) + 1;
      if (p && toolOfProg(p) === 'VOICE') return 'Use on operator ' + 'ABCD'[U.op];
      if (p && toolOfProg(p) === 'MANGLER') return 'Use on ' + (c.pat ? 'pattern ' + c.pat.name : 'the pattern');
      if (!p || toolOfProg(p) === 'MUSIC EFFECT') return 'Use on ' + (c.tr ? c.tr.name : 'the track');
      return 'Use on channel ' + ch; },
    gen: () => ({}),
    run: c => {
      const p = /** @type {MicroProg} */ (A.designProg(c.s)), i = U.design.prog;
      if (toolOfProg(p) === 'VOICE') {
        const frames=voiceFrames(p);
        if (!frames) return [];
        Host.say(p.name+' on '+c.tr.name+', operator '+'ABCD'[U.op]);
        return printVoice(c,p,i,frames);
      }
      if (toolOfProg(p) === 'MANGLER') { // at the end of the pattern's chain, its settings where the design starts them
        const d = p.defaults || [64, 64, 64, 64], m = { type: 'USER', on: 1, prog: i, p: { k1: d[0], k2: d[1], k3: d[2], k4: d[3] } };
        Host.say(p.name + ' on ' + c.pat.name + ', mangle ' + ((c.pat.mangles || []).length + 1));
        return E.addMangle(c.s, c.t, c.p, m);
      }
      if (toolOfProg(p) !== 'MUSIC EFFECT') { // (43.20) on VID's channel picked
        const v = vidApi(), ch = v.ui().sel | 0;
        Host.say(p.name + (p.kind === 'WIPE' ? ': channel ' + (ch + 1) + '\'s own wipe' : p.kind === 'FX' ? ' over channel ' + (ch + 1) : ' on channel ' + (ch + 1)));
        if (p.kind === 'WIPE') { if (v.tryWipe) v.tryWipe(-2, ch, Host.now()); return v.ops(c.s, ch, 'wprog', i); }
        if (p.kind === 'FX') return v.ops(c.s, ch, 'fx', i);
        const channel=v.chan(c.s,ch);
        // The eight settings are shared with the channel effect. Leave unused
        // addresses alone and keep the player's edits on a second Use.
        if (channel.gen!=='USER' || channel.prog!==i) {
          const starts=PX.starts(p);
          if (Object.keys(starts).length) channel.k=Object.assign(v.knobs(c.s,ch),starts);
        }
        return v.setOps(c.s,['channels',ch],{...channel,gen:'USER',prog:i,fader:channel.fader || 255});
      }
      showInsert(c,p);
      return effectInsert(c,p,i); } },
  { id: 'design.edit', args: { value: 'int' }, label: 'EDIT', icon: 'pencil', when: (c, a) => !!progs(c.s)[a.value], whyNot: () => 'No design chosen', tip: 'Edit design', gen: (c, r) => progs(c.s).length ? { value: rnd(r, progs(c.s).length) } : null,
    run: (c, a) => { U.design.prog = a.value | 0; U.design.tool = TOOL_AT[toolOfProg(progs(c.s)[U.design.prog])]; U.design.sel = ''; Host.go('design'); } },
]);
// ======================================================================= THE RACKS (roadmap 6): the patch read as a rack
// A second reading of the same graph: its nodes gathered into modules (a node's `mod`, given by the SPL function that
// made it, ui/spl/libraries/racks.spl; IN and OUT a module each; any other node a module of its own), a module's jacks (the
// sockets its nodes name, `jin` and `jout`, and any socket a cable from another module reaches) and knobs (the settings
// they name, `knobs`), and the cables between modules. A view draws it; what it changes goes through design.wire,
// design.unwire and design.param, by the node and socket each jack and knob stands for.
/** @typedef {{ name: string, dir: 'in' | 'out', node: string, port: number, kind: string, wired: boolean }} RackJack */
/** @typedef {{ name: string, node: string, param: string, value: number, min: number, max: number, def: number }} RackKnob */
/** @typedef {{ name: string, nodes: string[], jacks: RackJack[], knobs: RackKnob[], face?: string, row?: number }} RackModule */
/** @typedef {{ from: RackJack, to: RackJack, a: string, b: string, kind: string }} RackCable */
/** @type {(g: MicroGraph | null | undefined, tool?: string) => { modules: RackModule[], cables: RackCable[] }} */
A.rackOf = (g, tool = toolNow()) => {
  /** @type {RackModule[]} */ const modules = []; /** @type {RackCable[]} */ const cables = [];
  if (!g) return { modules, cables };
  const NTs = kitOf(tool).NODES, voice = tool === 'VOICE', at = /** @type {Map<string, RackModule>} */ (new Map()), by = new Map(g.nodes.map(n => [n.id, n]));
  const up = (/** @type {unknown} */ x) => String(x).toUpperCase();
  const nameOf = (/** @type {MicroNode} */ n) => n.mod || (n.type === 'IN' ? (voice ? 'KEYS' : 'IN') : n.type === 'OUT' ? 'OUT' : up(n.id));
  const modOf = (/** @type {MicroNode} */ n) => { const nm = nameOf(n); let m = modules.find(x => x.name === nm); if (!m) { m = { name: nm, nodes: [], jacks: [], knobs: [] }; modules.push(m); } at.set(n.id, m); return m; };
  /** a module's jack for a node's socket: the one there, or made (named as the socket, or as the faceplate names it) */
  const jack = (/** @type {MicroNode} */ n, /** @type {'in' | 'out'} */ dir, /** @type {number} */ port, as = '') => {
    const m = /** @type {RackModule} */ (at.get(n.id)), have = m.jacks.find(j => j.node === n.id && j.dir === dir && j.port === port); if (have) return have;
    const T = NTs[n.type], q = (dir === 'in' ? T.ins : T.outs)[port]; let name = as || (voice && n.type === 'IN' && port === 0 ? 'PHASE' : up(q[0])), k = 1;
    const base = name; while (m.jacks.some(j => j.name === name && j.dir === dir)) name = base + ' ' + (++k);
    /** @type {RackJack} */ const j = { name, dir, node: n.id, port, kind: String(q[1]), wired: false }; m.jacks.push(j); return j;
  };
  for (const n of g.nodes) {
    const T = NTs[n.type]; if (!T) continue;
    const m = modOf(n), own = !n.mod; m.nodes.push(n.id); if (n.face && !m.face) m.face = n.face; if (n.row && m.row == null) m.row = n.row;
    T.ins.forEach((q, i) => { const as = n.jin && n.jin[String(q[0])]; if (as || (own && !(voice && n.type === 'OUT' && i > 0))) jack(n, 'in', i, as || ''); });
    T.outs.forEach((q, i) => { const as = n.jout && n.jout[String(q[0])]; if (as || (own && !(voice && n.type === 'IN' && i > 0))) jack(n, 'out', i, as || ''); });
    for (const q of T.params || []) { const as = n.knobs && n.knobs[String(q[0])]; if (as || (own && n.type !== 'IN' && n.type !== 'OUT'))
      m.knobs.push({ name: as || up(q[0]), node: n.id, param: String(q[0]), value: n.p && n.p[q[0]] != null ? +n.p[q[0]] : +q[1], min: +q[2], max: +q[3], def: +q[1] }); }
  }
  for (const w of g.wires) {
    const a = by.get(w.from), b = by.get(w.to); if (!a || !b || !NTs[a.type] || !NTs[b.type]) continue;
    const oi = typeof w.out === 'number' ? w.out : NTs[a.type].outs.findIndex(q => q[0] === w.out), ii = typeof w.in === 'number' ? w.in : NTs[b.type].ins.findIndex(q => q[0] === w.in);
    if (oi < 0 || ii < 0) continue;
    const ma = /** @type {RackModule} */ (at.get(a.id)), mb = /** @type {RackModule} */ (at.get(b.id));
    if (ma === mb) { const j = mb.jacks.find(x => x.node === b.id && x.dir === 'in' && x.port === ii); if (j) j.wired = true; continue; } // (a cable inside the module: behind the faceplate)
    // (between two modules' nodes neither of whose faceplates names that socket: behind the panels, as the 962 reads its
    // 960 or a 921B its driver's DRIFT, so not a jack and not a cable)
    if (a.mod && b.mod && !(a.jout && a.jout[String(NTs[a.type].outs[oi][0])]) && !(b.jin && b.jin[String(NTs[b.type].ins[ii][0])])) continue;
    const from = jack(a, 'out', oi), to = jack(b, 'in', ii); from.wired = to.wired = true;
    cables.push({ from, to, a: ma.name, b: mb.name, kind: from.kind });
  }
  const o = modules.findIndex(m => m.name === 'OUT' && m.nodes.some(id => (by.get(id) || { type: '' }).type === 'OUT')); if (o >= 0) modules.push(modules.splice(o, 1)[0]); // (OUT at the end of the rails)
  return { modules, cables };
};
// THE RACKS' colourways (49.12): a look a rack wears, as its SPL declared it (racks.spl's style: design.look), each
// one of LOOK_KEYS; a colour as #rgb or #rrggbb, KNOB silver (a silver cap on a black skirt, a chicken-head
// pointer for a switch), caps (a coloured cap by the knob's job) or plain, JACK ring (quarter-inch, silver) or banana
// (coloured by the signal: CV, PULSE, small black AUDIO)
const LOOK_KEYS = ['plate', 'ink', 'head', 'rail', 'knob', 'skirt', 'cap', 'pointer', 'jack', 'ring', 'out', 'outInk', 'pitch', 'timbre', 'time', 'level', 'cv', 'pulse', 'audio'];
/** @type {(spec: unknown) => Record<string, string>} */
A.rackLookParse = spec => { /** @type {Record<string, string>} */ const o = {};
  for (const [k, v] of namedPairs(spec)) { if (!LOOK_KEYS.includes(k) || !v) continue;
    if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(v) || /^[a-z]{1,8}$/.test(v)) o[k] = v.toLowerCase(); }
  return o; };
// (a rack that declares none: its style's first look, as racks.spl declares it)
const LOOK_BASE = /** @type {Record<string, Record<string, string>>} */ ({
  east: { name: 'BLACK', style: 'east', plate: '#141518', ink: '#f2f1ea', head: '#1d1f23', rail: '#8d9096', knob: 'silver', skirt: '#050505', cap: '#c9ccd2', pointer: '#ffffff', jack: 'ring', ring: '#b9bcc2', out: '#2b2d32', outInk: '#f2f1ea' },
  west: { name: 'CREAM', style: 'west', plate: '#ece3c9', ink: '#1c2d6b', head: '#e1d5b3', rail: '#8d9096', knob: 'caps', skirt: '#1a1a1a', cap: '#f4f2ea', pointer: '#111111', jack: 'banana', ring: '#d8d2c0', out: '#d9ccaa', outInk: '#1c2d6b', pitch: '#2c5ad0', timbre: '#cf3326', time: '#eea21b', level: '#f4f2ea', cv: '#2c5ad0', pulse: '#d42a20', audio: '#141414' },
});
/** the look a rack wears for a module's STYLE: the one picked (g.look) if it is of that style, else the style's first
 * @type {(g: MicroGraph | null | undefined, style?: string) => Record<string, string>} */
A.rackLook = (g, style) => { const ls = (g && g.looks) || [], st = style || (ls[0] && ls[0].style) || '';
  const mine = ls.filter(l => !st || l.style === st), pick = mine.find(l => l.name === (g && g.look)) || mine[0];
  return pick || LOOK_BASE[st] || { name: '', style: st }; };
/** the rack read aloud, a line a cable: "VCO 1 SAW INTO MIXER IN 1" @type {(g: MicroGraph | null | undefined, tool?: string) => string[]} */
A.rackSay = (g, tool) => A.rackOf(g, tool).cables.map(c => c.a + ' ' + c.from.name + ' INTO ' + c.b + ' ' + c.to.name);
/** @param {MicroGraph} g @param {string} name @param {boolean} wipe */
function pixelText(g,name,wipe) {
  const rows=[];
  for (const n of g.nodes) {
    // Keep the full cable script for modules and disconnected experiments.
    if (n.mod || n.jin || n.jout || n.knobs) return '';
    const settings=/** @type {Record<string,string|number>} */ ({...n.p});
    for (const w of g.wires) if (w.to===n.id) {
      const key=typeof w.in==='number' ? PX.NODES[n.type].ins[w.in]?.[0] : w.in;
      if (!key || key in settings) return '';
      settings[key]=w.from;
    }
    rows.push([n.id,n.type,n.x||0,n.y||0,...(Object.keys(settings).length?[settings]:[]),...(n.slider?[n.slider]:[])]);
  }
  try { PX.patch({name,nodes:rows,palette:g.pal,black:g.black,knobs:g.knobs,wipe}); } catch { return ''; }
  return 'design.pixel name='+JSON.stringify(name)+(wipe?' wipe=true':'')+(g.pal?' palette='+JSON.stringify(PX.PALETTES[g.pal]):'')+(g.black?' black=true':'')+' knobs='+JSON.stringify(g.knobs||[])+' nodes=[\n  '+
    rows.map(row=>JSON.stringify(row)).join(',\n  ')+'\n]';
}
// Keep the board's wire order and knob defaults. Racks with named jacks,
// nested blocks and formulas still need their individual editing commands.
/** @param {MicroGraph} g @param {MicroProg} p */
function dspText(g,p) {
  if (!g.knobs || g.nodes.some(n=>n.mod || n.jin || n.jout || n.knobs || n.block || n.ir || n.f || n.slider)) return '';
  const nodes=g.nodes.map(n=>{
    const settings=/** @type {Record<string,number|string>} */ ({...n.p});
    const fx=n.p?.fx;
    if (n.type==='NATIVE' && fx!=null && MC.NATIVES[fx]) settings.fx=MC.NATIVES[fx][0];
    return [n.id,n.type,n.x??0,n.y??0,...(Object.keys(settings).length?[settings]:[])];
  });
  const wires=g.wires.map(w=>[w.from,w.out,w.to,w.in]);
  try { MC.patch({name:p.name,about:p.about,knobs:g.knobs,defaults:g.defaults,nodes,wires}); }
  catch { return ''; }
  const rows=(/** @type {unknown[][]} */ list)=>'[\n  '+list.map(row=>JSON.stringify(row)).join(',\n  ')+'\n]';
  return 'design.dsp name='+JSON.stringify(p.name)+(p.about?' about='+JSON.stringify(p.about):'')+
    ' knobs='+JSON.stringify(g.knobs)+(g.defaults?' defaults='+JSON.stringify(g.defaults):'')+
    ' nodes='+rows(nodes)+' wires='+rows(wires);
}
/** the patch written back as an SPL script (a hand re-patch kept: RUN makes it again, from nothing): each node with its
 * module, jacks and knobs, its settings, then the cables, each said in a comment
 * @type {(p: MicroProg | null | undefined) => string} */
A.rackScript = p => {
  const g = p && p.graph; if (!p || !g) return '';
  const tool = toolOfProg(p), NTs = kitOf(tool).NODES, q = (/** @type {unknown} */ x) => JSON.stringify(String(x)), num = (/** @type {number} */ v) => String(+v);
  const face = (/** @type {Record<string, string> | undefined} */ m) => m ? '{' + Object.keys(m).map(k => k + ': ' + q(m[k])).join(', ') + '}' : '';
  const rem = (/** @type {string} */ t) => ['#', t].join(' '); // (an SPL comment: the script's, not the screen's copy)
  const pixel=tool==='VIDEO EFFECT' || tool==='WIPE' ? pixelText(g,p.name,tool==='WIPE') : '';
  const dsp=tool==='MUSIC EFFECT' ? dspText(g,p) : '';
  const heading=dsp ? p.name+' · DSP patch' : pixel ? p.name+' · '+(p.kind==='GEN'?'Picture':p.kind==='WIPE'?'Wipe':'Picture effect') :
    p.name + ': a ' + (tool === 'VOICE' ? 'rack (a voice design)' : tool.toLowerCase() + ' design') + ', written back as the script that makes it.';
  const out = [rem(heading), 'design.tool value=' + TOOL_AT[tool], pixel || dsp || 'design.new'];
  if (tool === 'VOICE') out.push('design.removeNode id="s"');
  if (!dsp && tool === 'MUSIC EFFECT') out.push('design.unwire to="out" in=0', 'design.unwire to="out" in=1');
  if (!pixel && (tool === 'VIDEO EFFECT' || tool === 'WIPE')) out.push('for n in song.micro[len(song.micro) - 1].graph.nodes', '  if n.type != "OUT"', '    design.removeNode id=n.id', '  end', 'end');
  if (!dsp) out.push('design.rename value=' + q(p.name));
  if (!pixel && !dsp) (g.knobs || []).forEach((k, i) => { if (k !== (tool === 'VOICE' ? VOICE_KNOBS : ['P1', 'P2', 'P3', 'P4'])[i]) out.push('design.knob k=' + i + ' value=' + q(k)); });
  for (const [k, c] of Object.entries(g.controls || {}).sort((a,b) => (a[1].order ?? +a[0]) - (b[1].order ?? +b[0]))) {
    const range = c.scale === 'switch' ? '' : ' low=' + num(c.low) + ' high=' + num(c.high) + ' unit=' + q(c.unit);
    out.push('design.control k=' + k + ' label=' + q(c.label) + (c.group ? ' group=' + q(c.group) : '') + ' scale=' + q(c.scale) + range + (c.start==null?'':' start='+c.start) + ' tip=' + q(c.tip));
  }
  if (pixel || dsp) return out.join('\n')+'\n';
  if (tool === 'VOICE') (g.defaults || []).forEach((v, i) => { if (v !== (i ? 50 : 0)) out.push('design.setting k=' + i + ' value=' + v); });
  for (const l of g.looks || []) out.push('design.look name=' + q(l.name) + ' style=' + q(l.style) + ' value=' + face(Object.fromEntries(Object.entries(l).filter(([k]) => k !== 'name' && k !== 'style'))) + (g.look === l.name ? ' wear=true' : ''));
  let mod = '';
  for (const n of g.nodes) {
    const T = NTs[n.type]; if (!T) continue;
    if ((n.mod || '') !== mod) { mod = n.mod || ''; if (mod) out.push('', rem('---- ' + mod)); }
    if (n.type === 'IN' || n.type === 'OUT') out.push('design.move id=' + q(n.id) + ' x=' + (n.x || 0) + ' y=' + (n.y || 0));
    else if (n.type === 'BLOCK') { out.push(rem('(the block ' + (n.block ? n.block.name : '') + ': one of your own, added from ADD A NODE)')); continue; }
    else out.push('design.add type=' + q(n.type) + ' id=' + q(n.id) + ' x=' + (n.x || 0) + ' y=' + (n.y || 0) + (n.mod ? ' mod=' + q(n.mod) : '') + (n.jin ? ' ins=' + face(n.jin) : '') + (n.jout ? ' outs=' + face(n.jout) : '') + (n.knobs ? ' knobs=' + face(n.knobs) : '') + (n.face ? ' face=' + q(n.face) : '') + (n.row ? ' row=' + n.row : ''));
    if (n.type === 'EXPR' && n.f) out.push('design.formula id=' + q(n.id) + ' value=' + q(n.f));
    for (const d of T.params || []) if (n.p && n.p[d[0]] != null) out.push('design.param id=' + q(n.id) + ' name=' + q(d[0]) + ' value=' + num(n.p[d[0]]));
  }
  out.push('', rem('---- the cables'));
  const R = A.rackOf(g, tool), said = new Map(R.cables.map(c => [c.to.node + ':' + c.to.port, c.a + ' ' + c.from.name + ' INTO ' + c.b + ' ' + c.to.name]));
  const by = new Map(g.nodes.map(n => [n.id, n])), lines = /** @type {[boolean, string][]} */ ([]);
  for (const w of g.wires) {
    const a = by.get(w.from), b = by.get(w.to); if (!a || !b || !NTs[a.type] || !NTs[b.type] || a.type === 'BLOCK' || b.type === 'BLOCK') continue;
    const oi = typeof w.out === 'number' ? w.out : NTs[a.type].outs.findIndex(x => x[0] === w.out), ii = typeof w.in === 'number' ? w.in : NTs[b.type].ins.findIndex(x => x[0] === w.in);
    if (oi < 0 || ii < 0) continue;
    const s = said.get(b.id + ':' + ii);
    lines.push([!!s, 'design.wire from=' + q(a.id) + ' out=' + oi + ' to=' + q(b.id) + ' in=' + ii + (s ? '   ' + rem(s) : '')]);
  }
  // (behind the faceplates first, then the cables you see)
  return out.concat(lines.filter(l => !l[0]).map(l => l[1]), lines.filter(l => l[0]).map(l => l[1])).join('\n') + '\n';
};
/** a design as the SPL that makes it: one made by a block (a `mangle`, an `effect`) as that block was written, its
 * comments too (p.spl, kept until the design is edited); else a mangle as its block of formulas (spec 55), any other as its commands */
A.designText = (/** @type {MicroProg | null | undefined} */ p) => !p ? '' : p.spl ? p.spl + '\n' : !p.graph ? '' : toolOfProg(p) === 'MANGLER'
  ? window.S88Mangle.text(p.graph, p.name, p.about, p.defaults).join('\n') + '\n' : A.rackScript(p);
// A program is shared. Its knobs, bypass and meters belong to one insert.
A.effectTargets = () => {
  const song = M.song, sel = A.deskSel();
  /** @type {EffectTarget[]} */
  const list = [];
  /** @param {InsWhere} owner @param {Insert[]} chain @param {string} name */
  function add(owner, chain, name) {
    chain.forEach((item, slot) => {
      if (item.type === 'USER' && item.prog === U.design.prog)
        list.push({where:{...owner,slot}, item, label: name + (owner.pad == null ? ' · SLOT ' + (slot+1) : '')});
    });
  }
  song.tracks.forEach((tr,t) => {
    const name = (t+1) + ' ' + tr.name;
    add({t}, A.inserts(tr), name);
    if (tr.mode === 3) tr.kit?.forEach((pd,pad) => {
      const item = pd?.strip?.insert;
      if (item) add({t,pad}, [item], (t+1) + ' PAD ' + (pad+1) + ' ' + A.padName(tr,pad));
    });
  });
  song.groups?.forEach((group,g) => add({g}, group.inserts || [], A.plainBus(group.name, g) ? group.name : 'BUS ' + (g+1) + ' ' + group.name));
  const picked = list.find(q => q.where.t === sel.t && q.where.pad === sel.pad &&
    q.where.g === sel.g && q.where.slot === U.mix.slot);
  const active = picked || list.find(q => q.where.t === U.track && q.where.pad == null);
  return {list, active};
};

// Follow a private insert through undo and redo while it is still selected.
const forks = /** @type {WeakMap<Op,{from:number,to:number,where:EffectTarget['where']}>} */ (new WeakMap());
window.S88Doc.listeners.push((why, applied, recorded) => {
  const undo = why === 'undo', replay = undo || why === 'redo';
  (replay ? recorded : applied).forEach((op,k)=>{
    const fork = forks.get(op);
    if (!fork) return;
    if (!replay) {
      if (recorded[k]) forks.set(recorded[k],fork);
      return;
    }
    const {from,to,where} = fork, sel = A.deskSel();
    if (toolNow() === 'MUSIC EFFECT' && U.design.prog === (undo ? to : from) &&
        sel.g === where.g && sel.t === where.t && sel.pad === where.pad && U.mix.slot === where.slot)
      U.design.prog = undo ? from : to;
  });
});

// A saved effect already has an address. Capture its compiler output before
// touching the song, so Apply works with all 64 slots in use. A failed edit
// has no document operations, even if compilation fails after the block.
/** @param {string} src @param {number} i @param {MicroProg} original @param {boolean} only */
async function reviseEffect(src, i, original, only) {
  const target = only ? A.effectTargets().active : undefined;
  /** @type {MicroProg[]} */
  const programs = [];
  let reason = '';
  const result = await window.S88Spl.run(src, {
    ...A.splHost,
    exec(id, args) {
      if (id !== 'design.program' || programs.length) {
        reason = 'Edit one effect here. Use Script to run other commands.';
        return false;
      }
      const v = MC.verify(args.prog);
      if (!v.ok) { reason = v.error; return false; }
      programs.push(effectEntry(args.prog, v.cost));
      return true;
    },
    whyNot: () => reason,
  });
  if (!result.ok || !programs.length) return {ok:false, error:result.error || 'NO EFFECT', line:result.line || 0};
  if (progs(M.song)[i] !== original) return {ok:false, error:'THE DESIGN CHANGED. REOPEN IT.', line:0};
  const next = {...programs[0], name:original.name};
  if (only) {
    const current = A.effectTargets().active;
    if (!target || !current || A.designProg(M.song) !== original || current.item !== target.item ||
        current.where.slot !== target.where.slot || current.where.g !== target.where.g ||
        current.where.t !== target.where.t || current.where.pad !== target.where.pad)
      return {ok:false,error:'Pick the insert again.',line:0};
    const index = progs(M.song).length;
    if (index >= 64) return {ok:false,error:'Design bank full.',line:0};
    const {where} = target;
    if (!commitDesign(C.ctx(),next,'THIS INSERT',()=>{
      const ops = A.insOps(M.song,where,list=>{
        list[where.slot] = {...list[where.slot], prog:index};
        return list;
      });
      forks.set(ops[0],{from:i,to:index,where});
      return ops;
    })) return {ok:false,error:'Could not save the insert.',line:0};
  } else if (!window.S88Doc.dispatch([O.set(['micro', i], next)], {label:'SPL'}))
    return {ok:false,error:'Could not update the program.',line:0};
  return {ok:true, error:'', line:0};
}
// A draft belongs to the program being edited. A bank address can point at
// another program after deletion, undo or opening a different song.
/** @type {WeakMap<MicroProg, {text:string|null, terr:string, tline:number}>} */
const drafts = new WeakMap();
/** @type {MicroProg | null} */
let editing = null;
A.designBuffer = p => {
  const d = U.design;
  if (editing !== p) {
    if (editing && (d.text != null || d.terr)) drafts.set(editing, {text:d.text, terr:d.terr, tline:d.tline});
    const saved = p && drafts.get(p);
    d.text = saved?.text ?? null;
    d.terr = saved?.terr || '';
    d.tline = saved?.tline || 0;
    if (p) drafts.delete(p);
    editing = p;
  }
  return d;
};
const hasDraft = (/** @type {CommandCtx} */ c) => {
  const p = A.designProg(c.s);
  return !!p && (p === editing ? U.design.text : drafts.get(p)?.text) != null;
};
/** the design open made again from its text, in its place (its name kept, what plays it still playing it): the script
 * run, the design it makes put where this one is, one undo step; a script that fails or makes no design changes nothing
 * @param {string} src @returns {Promise<{ ok: boolean, error: string, line: number }>} */
A.designFromText = async (src, only=false) => {
  const Doc = window.S88Doc, i = U.design.prog, p0 = progs(M.song)[i];
  if (!p0 || !(p0.graph || p0.spl)) return { ok: false, error: 'NO DESIGN', line: 0 };
  if (p0.spl && !p0.graph && toolOfProg(p0) === 'MUSIC EFFECT') return reviseEffect(src, i, p0, only);
  if (only) return {ok:false,error:'Pick an SPL effect.',line:0};
  if (src.includes('design.dsp')) {
    const issue=A.designPatchIssue(window.S88Spl.parse(src));
    if (issue) return {ok:false,...issue};
  }
  if (src.includes('design.pixel')) {
    const issue=PX.inspectPictures(window.S88Spl.parse(src));
    if (issue) return {ok:false,...issue};
  }
  const keep = { tool: U.design.tool, view: U.design.view }, before = progs(M.song).length, h0 = Doc.history.length;
  Doc.seal(); Doc.begin();
  let r; try { r = await window.S88Spl.run(src, A.splHost); } finally { Doc.end(); }
  const list = progs(M.song), made = list.length === before + 1 ? list[before] : null;
  const out = !r.ok ? { ok: false, error: r.error || 'ERROR', line: r.line || 0 } : !made || toolOfProg(made) !== toolOfProg(p0) ? { ok: false, error: 'IT MAKES NO ' + toolOfProg(p0) + ' DESIGN', line: 0 } : { ok: true, error: '', line: 0 };
  if (out.ok) Doc.dispatch([O.set(['micro'], list.slice(0, before).map((p, k) => k === i ? Object.assign({}, made, { name: p0.name }) : p))], { label: 'SPL' });
  if (Doc.history.length > h0) { Doc.collapse(h0, 'SPL'); if (!out.ok) { Doc.undo(); Doc.future.pop(); } }
  Object.assign(U.design, keep, { prog: i, sel: '', wire: null });
  return out;
};
/** the graph a rack view shows: an open room's rack, else the design's (a voice's, on RACK) @returns {MicroGraph | null} */
const rackGraph = () => { const room = U.page === 'studios' && U.room.id && A.roomRack ? A.roomRack() : null; if (room) return room;
  const p = A.designProg(M.song); return p && p.graph && U.design.view === 1 && soundTool() ? p.graph : null; };
const rackShown = () => !!rackGraph();
/** a module of the rack shown, by its name: the whole name, else the first that starts so, else one that has it @param {string} name */
const rackModule = name => { const up = name.trim().toUpperCase(), ms = A.rackOf(rackGraph(), 'VOICE').modules; if (!up) return null;
  return ms.find(m => m.name === up) || ms.find(m => m.name.startsWith(up)) || ms.find(m => m.name.includes(up)) || null; };
C.defs('global', [
  // the same patch as a rack, as the board, or as text (a view: nothing in the song changes)
  { id: 'design.view', args: { value: 'int' }, label: (c, a) => ['BOARD', 'RACK', 'SPL'][a.value | 0] || 'BOARD', noIcon: 'a choice', on: (c, a) => (U.design.view | 0) === (a.value | 0), when: (c, a) => a.value === 0 || (a.value === 1 && soundTool()) || (a.value === 2 && okText(c)),
    tip: (c, a) => ['Board', 'Rack', 'As SPL'][a.value | 0] || 'Board',
    gen: (c, r) => ({ value: rnd(r, 3) }), run: (c, a) => { U.design.view = a.value | 0; U.design.wire = null; A.designBuffer(A.designProg(c.s)); } },
  // the rack's view (a view: nothing in the song changes), for a big cabinet: zoomed, fitted whole, or scrolled to a
  // module found by name. The rack drawn next makes the move (hires/pages/v-design.js, the rack)
  { id: 'design.rackZoom', args: { value: 'int' }, label: 'ZOOM', noIcon: 'a number', tip: 'Make the rack bigger or smaller, in per cent', range: { min: 25, max: 200 },
    when: () => rackShown(), whyNot: () => 'No rack shown', gen: (c, r) => ({ value: 25 + rnd(r, 176) }),
    run: (c, a) => { U.design.rackDo = { z: clamp(a.value | 0, 25, 200) / 100 }; } },
  { id: 'design.rackFit', args: {}, label: 'FIT', noIcon: 'a gesture', tip: 'Show the whole rack at once', when: () => rackShown(), whyNot: () => 'No rack shown', gen: () => ({}),
    run: () => { U.design.rackDo = { fit: true }; } },
  { id: 'design.rackWide', args: {}, label: 'WIDE', noIcon: 'a choice', on: () => !!U.design.rackWide, tip: 'Give the rack the whole width of the page', when: () => U.page === 'design' && rackShown(), whyNot: () => 'No rack shown', gen: () => ({}),
    run: () => { U.design.rackWide = U.design.rackWide ? 0 : 1; } },
  // the colourway the rack wears (49.12): one its SPL declared, kept with the rack
  { id: 'design.rackLook', args: { value: 'str' }, label: 'COLOURWAY', noIcon: 'a choice', tip: (c, a) => a.value ? 'Wear the ' + String(a.value).toUpperCase() + ' colourway' : 'Choose the colours of the rack',
    on: (c, a) => A.rackLook(rackGraph()).name === String(a.value || '').toUpperCase(),
    when: (c, a) => { const g = rackGraph(); return !!g && (g.looks || []).some(l => l.name === String(a.value || '').toUpperCase()); }, whyNot: () => rackShown() ? 'No colourway by that name' : 'No rack shown',
    gen: (c, r) => { const ls = rackGraph()?.looks || []; return ls.length ? { value: ls[rnd(r, ls.length)].name } : null; },
    run: (c, a) => editGraph(c, g => { g.look = String(a.value).toUpperCase(); }) },
  { id: 'design.rackTake', args: { from: 'str', out: 'int' }, label: 'TAKE', icon: 'link', tip: 'Take a cable from this output, then choose an input', when: () => rackShown(), whyNot: () => 'No rack shown',
    gen: (c, r) => { const outs = A.rackOf(rackGraph(), 'VOICE').modules.flatMap(m => m.jacks.filter(j => j.dir === 'out')); const j = outs.length ? outs[rnd(r, outs.length)] : null; return j ? { from: j.node, out: j.port } : null; },
    run: (c, a) => { const w = U.design.wire; U.design.wire = w && w.from === a.from && w.out === (a.out | 0) ? null : { from: String(a.from), out: a.out | 0 }; } },
  { id: 'design.rackFindMenu', args: { open: 'fn?' }, label: 'FIND', icon: 'magnifier', tip: 'Go to a module by its name', when: () => rackShown(), whyNot: () => 'No rack shown', gen: () => ({}),
    run: (c, a) => { if (a.open) a.open(); } },
  { id: 'design.rackFind', args: { name: 'str' }, label: 'FIND', icon: 'magnifier', tip: (c, a) => a.name ? 'Go to ' + String(a.name).toUpperCase() : 'Go to a module by its name',
    when: (c, a) => !!rackModule(String(a.name || '')), whyNot: c => rackShown() ? 'No module by that name' : 'No rack shown',
    gen: (c, r) => { const R = A.rackOf(rackGraph(), 'VOICE'); return R.modules.length ? { name: R.modules[rnd(r, R.modules.length)].name } : null; },
    // (and on LO-RES's list of modules, opened to its knobs and jacks, or closed again)
    run: (c, a) => { const m = /** @type {RackModule} */ (rackModule(String(a.name))); U.design.rackDo = { find: m.name }; U.design.rackOpen = U.design.rackOpen === m.name ? '' : m.name;
      if (!U.room.id || U.page !== 'studios') U.design.sel = m.nodes[0]; } },
  // the text edited (SPL view): kept as typed until APPLY makes the design from it
  { id: 'design.textDraft', args: { value: 'str' }, label: 'SPL', noIcon: 'typed', tip: 'The design as SPL', when: okText, gen: c => ({ value: A.designText(A.designProg(c.s)) }),
    run: (c, a) => { A.designBuffer(A.designProg(c.s)); U.design.text = String(a.value).slice(0, 20000); U.design.terr = ''; U.design.tline = 0; } },
  { id: 'design.text', args: { value: 'str?', only: 'bool?' }, label: 'APPLY', icon: 'check', when: okText, whyNot: c => okProg(c) ? NO_PATCH : 'No design', tip: 'Make the design from the text',
    gen: c => ({ value: A.designText(A.designProg(c.s)) }),
    run: async (c, a) => {
      const program = A.designProg(c.s), d = A.designBuffer(program);
      const src = a.value != null ? String(a.value) : d.text ?? A.designText(program);
      const before = d.text, r = await A.designFromText(src,!!a.only);
      if (editing === program && d.text === before) {
        d.terr = r.error; d.tline = r.line;
        d.text = r.ok ? null : src;
      } else if (r.ok && program && drafts.get(program)?.text === before) drafts.delete(program);
      Host.say(r.ok ? 'Applied' : (r.line ? 'LINE ' + r.line + ': ' : '') + r.error);
      return null;
    } },
  { id: 'design.textRevert', args: {}, label: 'REVERT', icon: 'undo', when: hasDraft, needs: c => hasDraft(c) || !okText(c) ? null : ['design.textDraft', { value: A.designText(A.designProg(c.s)) }], whyNot: () => 'Nothing changed', tip: 'Back to the design', gen: () => ({}),
    run: c => { const d = A.designBuffer(A.designProg(c.s)); d.text = null; d.terr = ''; d.tline = 0; } },
  // the patch as the SPL that makes it, put in SCRIPT to read, keep or change
  { id: 'design.script', args: {}, label: 'TO SCRIPT', icon: 'shText', when: okText, whyNot: c => okProg(c) ? NO_PATCH : 'No design', tip: 'Open in SCRIPT',
    gen: () => ({}), run: c => { const p = A.designProg(c.s); U.spl.src = A.designText(p).slice(0, 20000); U.spl.err = ''; U.spl.line = 0; U.spl.out = []; U.spl.name = ''; U.design.tool = TOOLS.findIndex(t => t.name === 'SCRIPT'); Host.say((p ? p.name : 'The patch') + ' in SCRIPT'); } },
]);
function D_(/** @type {{ about: string }} */ t) { const s = t.about.toLowerCase(); return s.charAt(0).toUpperCase() + s.slice(1); }

// the program's listing for the page (S88Micro.listing), and what each node of the graph is
// Saved programs may carry a price from an earlier chip revision.
A.designCost = p => p.px?.length ? PX.cost(p) : p.cost || 0;
A.designListing = s => { const p = A.designProg(s); return !p ? [] : toolOfProg(p) === 'VOICE' ? (p.wave ? MC.listing(p.wave) : []) : kitOf(toolOfProg(p)).listing(p); };
})();
