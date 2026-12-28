// STELLATE 88 core: DESIGN (docs/STELLATE88.md section 49), the design tools, and every command that edits them: no
// drawing. A design is a patch of nodes (S88Micro.NODES) compiled to a program in the DSP-88's microcode (S88Micro);
// the song keeps both in song.micro (the program as the engine reads it, its graph, its price, what is wrong). MUSIC
// EFFECT DESIGN's programs play on a track as a USER insert. GENRE DESIGN, which makes no microcode, is design-genre.js.
// Any surface works the same commands by name.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88, A = window.S88App, U = window.S88State.U, C = window.S88C, O = window.S88Ops, E = window.S88Edits, MC = window.S88Micro, PX = window.S88Pix, R88 = window.S88Racks, NOTE = window.S88Note, D = window.S88D, L = window.S88L;
const clamp = Host.clamp;
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);

// the tools (the roadmap's six), and what each will make; MUSIC EFFECT and GENRE (design-genre.js) are made so far
const TOOLS = [
  { name: 'GENRE DESIGN', icon: 'pBand', ready: true, about: S88L10n.t('ui-design-genres-about') },
  { name: 'VIDEO EFFECT DESIGN', icon: 'pMix', ready: true, about: S88L10n.t('ui-design-video-sources-and-effects-about') },
  { name: 'MUSIC EFFECT DESIGN', icon: 'link', ready: true, about: S88L10n.t('ui-design-insert-effects-about') },
  { name: 'MANGLER DESIGN', icon: 'pMangle', ready: true, about: S88L10n.t('ui-design-note-mangles-about') },
  { name: 'WIPE DESIGN', icon: 'vidSplice', ready: true, about: S88L10n.t('ui-design-video-wipes-about') },
  { name: 'VOICE DESIGN', icon: 'pSound', ready: true, about: S88L10n.t('ui-design-wavetables-about') },
  { name: 'SCRIPT', icon: 'shText', ready: true, about: S88L10n.t('ui-design-scripts-about') }, // (53: os/app/spl.js)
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
  if (tool === 'VOICE') return R88.entry(g, name, about); // a wave (section 49, VOICE DESIGN)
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
    catch { return { controls, error: S88L10n.t('ui-design-check-the-effect-block-error') }; }
  }
  const count = p.tool === 'VOICE' ? 4 : p.tool === 'VIDEO EFFECT' ? 8 : MC.NKNOB;
  for (const s of statements) {
    if (s.k !== 'cmd' || s.id !== 'design.control') continue;
    /** @type {CommandArgs} */ const a = {};
    for (const key of Object.keys(s.args)) {
      const expr = s.args[key];
      if (expr.k === 'lit') a[key] = expr.v;
      else if (expr.k === 'neg' && expr.a.k === 'lit' && typeof expr.a.v === 'number') a[key] = -expr.a.v;
      else return { controls, line: s.line, error: S88L10n.t('ui-design-apply-to-evaluate-calculated-controls-error') };
    }
    const control=panelControl(a,count,p);
    if (!control) return { controls, line: s.line, error: S88L10n.t('ui-design-check-the-knob-number-label-group-error') };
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
const K88 = () => window.S88RackCase, X88 = () => window.S88RackMatrix, NO_LINES = S88L10n.t('ui-design-this-rack-has-no-matrix-reason');
const HELD = /^design\.(add|removeNode|move|wire|unwire|knob|setting|param|formula|look|matrix|side|slider|link|case|place|own|dial)$/;
A.designHold = on => { if (!on) A.designFlush(); holding = on; };
/** @param {string} [id] the command about to run: a graph edit leaves them held */
A.designFlush = id => {
  if (!held || (id && HELD.test(id))) return;
  const { i, graph } = held, p = progs(M.song)[i]; held = null;
  if (!p) return;
  const e = A.designEntry(graph, p.name, p.about, 'VOICE');
  if (p.ported) e.ported = p.ported;
  window.S88Doc.dispatch([O.set(['micro', i], e)].concat(reprint(M.song, i, e)), { label: S88L10n.t('ui-design-design-label') });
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
const NODE_ID = /^[A-Za-z0-9_.]{1,40}$/;
const newId = R88.newId;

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
// The generated SPL catalog has these in @patch order.
const FACTORY = A.DESIGN_FACTORY = /** @type {S88AppApi['DESIGN_FACTORY']} */ (A.splPatches);
/** @param {string} name */
function insertProgram(name) {
  return MC.PORTED?.[name];
}
// Factory effects open as editable SPL. Other inserts open as native
// blocks wired to the insert's own control ranges and defaults.
/** @type {{ name: string, about: string, ported: boolean }[]} */
const MACHINE = MC.NATIVES.map(([name]) => {
  return { name, ported: !!MC.PORTED?.[name], get about() { return insertProgram(name)?.about || S88L10n.t('ui-design-native-block-about'); } };
}).concat(Object.keys(MC.OWN || {}).map(name => ({ name, ported: true, about: MC.OWN[name].about || S88L10n.t('ui-design-spl-about') }))); // (49.4: the factory's own, after the machine's)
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
const voiceNew = R88.blank;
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
const openOpts = () => toolNow() === 'VOICE' ? Object.keys(MC.VOICES).map(k => ({ label: k, hint: MC.readsShape(MC.VOICES[k].graph) ? S88L10n.t('ui-design-16-frames-tip') : S88L10n.t('ui-design-a-wave-tip'), tip: D_(MC.VOICES[k]) }))
  : toolNow() === 'MANGLER' ? MANGLE_OWN.map(k => ({ label: k, hint: MANGLE_FACTORY[k].graph.nodes.some(n => n.type === 'MAKE') ? S88L10n.t('ui-design-makes-tip') : S88L10n.t('ui-design-changes-tip'), tip: D_(MANGLE_FACTORY[k]) }))
  : toolNow() === 'WIPE' ? A.designWipeFamilies().map(([name, , n]) => ({ label: name, hint: String(n), tip: name + ', ' + n })).concat(wipePatches.map(([label,o])=>({label,hint:S88L10n.t('ui-design-spl-tip'),tip:o.about})))
  : toolNow() === 'VIDEO EFFECT' ? PIC_OWN.map(o => ({ label: o.name, hint: o.kind, tip: D_(o.own) }))
  : MACHINE.map(m => ({ label: m.name, hint: m.ported ? S88L10n.t('ui-design-spl-tip') : S88L10n.t('ui-design-native-tip'), tip: D_(m) }));
// a design with a patch to edit (a ported program is hand-written microcode: its listing, no patch)
const patchOf = (/** @type {CommandCtx} */ c) => c.voiceGraph || graphOf(c.s, U.design.prog);
const okPatch = (/** @type {CommandCtx} */ c) => !!patchOf(c);
// a design with SPL to show and edit: a patch, or a program an SPL block wrote (spec 74)
const okText = (/** @type {CommandCtx} */ c) => okPatch(c) || !!(A.designProg(c.s) || { spl: '' }).spl;
// (what design.program's walk adds: a small effect)
const EFFECT_EXAMPLE = 'effect "HALF"\n  knob LEVEL = 50\n  left = left * LEVEL\n  right = right * LEVEL\nend';
const NO_PATCH = S88L10n.t('ui-design-hand-written-no-patch-reason');
const okNode = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => !!nodeOf(patchOf(c), String(a.id));
const someNode = (/** @type {CommandCtx} */ c, /** @type {() => number} */ r, /** @type {(n: MicroNode) => boolean} */ f = () => true) => { const g = graphOf(c.s, U.design.prog); const ns = g ? g.nodes.filter(f) : []; return ns.length ? ns[rnd(r, ns.length)] : null; };
const nodeTypesOf = (tool = toolNow()) => Object.keys(kitOf(tool).NODES).filter(t => t !== 'IN' && t !== 'OUT' && t !== 'MAKE' && t !== 'BLOCK' && !(tool === 'VOICE' && (t === 'NATIVE' || t === 'FEEDBACK' || ['SPECTRAL', 'BANK', 'RATE'].includes(kitOf(tool).NODES[t].group))) && !(tool !== 'VOICE' && (t === 'GATE' || t === 'VELOCITY'))); // (a key only a voice has)
// ---- your BLOCKS (roadmap 4, spec 51): a sound design (MUSIC EFFECT or VOICE) saved as one ('blocks' presets: { name,
// about, graph }), added to any sound design as a BLOCK node carrying the design whole (S88Micro.flatten opens it)
/** @returns {{ name: string, about?: string, graph: MicroGraph, defaults?: number[] }[]} */
const myBlocks = () => (L.user.blocks || []).map(u => { try { return typeof u.json === 'string' ? JSON.parse(u.json) : u.json; } catch (e) { return null; } }).filter(b => b && b.name && b.graph && Array.isArray(b.graph.nodes));
const blockNamed = (/** @type {unknown} */ name) => myBlocks().find(b => b.name === name) || null;
const soundTool = () => kitOf() === MC;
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
      reason=S88L10n.t('ui-design-start-with-design-tool-value-5-reason');
      if (!stage && id==='design.tool' && a.value===5) { stage++; return true; }
      if (stage===1 && id==='design.new' && a.factory==null) { stage++; return true; }
      if (stage!==2) return false;
      if (id==='design.rename' && typeof a.value==='string') {
        name=a.value.toUpperCase().slice(0,24);
        if (a.about!=null) about=String(a.about).toUpperCase().slice(0,160);
        return true;
      }
      reason=S88L10n.t('ui-design-check-this-node-setting-or-connection-reason');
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
  if (!program?.wave || program.error) return {result:{...result,ok:false,error:program?.error || S88L10n.t('ui-design-build-one-voice-error')}};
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
  Host.say(S88L10n.t('ui-design-name-on-name2-insert-value-notice', { name: String(p.name), name2: String(c.tr.name), value: String((U.mix.slot+1)) }));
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
  if (!commitDesign(c,entry,S88L10n.t('ui-design-add-effect-label'),()=>effectInsert(c,entry,i))) return false;
  showInsert(c,entry);
  return true;
};
A.voiceTargetError=(c,i)=>{
  if (!c.tr || c.tr.mode===4) return S88L10n.t('ui-design-choose-a-synth-track-reason');
  if (c.drum && !c.tr.kit?.[U.pad]) return S88L10n.t('ui-design-choose-a-drum-pad-reason');
  if (!A.patch()?.ops?.[U.op]) return S88L10n.t('ui-design-choose-an-operator-reason');
  const sets=tabs(c.s);
  if (sets.length>=64 && (i==null || !sets.some(x=>x.design===i))) return S88L10n.t('ui-design-wavetable-bank-full-reason');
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
  if (!frames) return commitDesign(c,p,S88L10n.t('ui-design-run-label'),()=>[]);
  if (!frames.length || A.voiceTargetError(c)) return false;
  const entry={...p};
  if (!commitDesign(c,entry,S88L10n.t('ui-design-use-voice-label'),()=>printVoice(c,entry,i,frames.map(D.frameToB64)))) return false;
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
/** @type {{ key: string, why: string }} */ let netRefused = { key: '', why: '' };
A.netIssue = d => { // (its shape; the engine says the rest)
  if (netRefused.why && d && JSON.stringify(d) === netRefused.key) return netRefused.why;
  if (!d || typeof d !== 'object' || Array.isArray(d) || !(Array.isArray(d.slots) || Array.isArray(d.cube))) return S88L10n.t('ui-design-give-a-patch-slots-cables-and-reason');
  if (JSON.stringify(d).length > 60000) return S88L10n.t('ui-design-the-patch-is-too-long-to-reason');
  return '';
};
A.builtIssue = d => {
  if (builtRefused.why && d && JSON.stringify(d) === builtRefused.key) return builtRefused.why;
  if (!d || typeof d !== 'object' || Array.isArray(d)) return S88L10n.t('ui-design-give-an-instrument-use-instrument-and-reason');
  if (typeof d.instrument !== 'string' || !d.instrument.trim()) return S88L10n.t('ui-design-give-the-instrument-a-name-reason');
  // (a kit: an instrument a key, or a few keys, each looked at as one alone)
  if (Array.isArray(d.zones) && d.zones.length) {
    for (const z of d.zones) {
      const wrong = z && z.inst && !z.inst.zones ? A.builtIssue(z.inst) : S88L10n.t('ui-design-give-each-zone-an-instrument-reason');
      if (wrong) return wrong;
    }
    return JSON.stringify(d).length > 200000 ? S88L10n.t('ui-design-the-instrument-is-too-long-to-reason') : '';
  }
  if (!Array.isArray(d.parts) || !d.parts.length) return S88L10n.t('ui-design-the-instrument-has-no-parts-reason');
  if (d.parts.length > 32) return S88L10n.t('ui-design-an-instrument-has-at-most-32-reason');
  const cs = Array.isArray(d.controls) ? d.controls : [];
  if (cs.length > 7) return S88L10n.t('ui-design-an-instrument-has-at-most-seven-reason');
  for (const k of cs) {
    if (!k || typeof k.name !== 'string' || !k.name || k.name.length > 8) return S88L10n.t('ui-design-name-each-control-in-one-to-reason');
    if (typeof k.tip === 'string' && k.tip.length > 79) return S88L10n.t('ui-design-the-tip-of-name-is-longer-reason', { name: String(k.name) });
  }
  if (JSON.stringify(d).length > 20000) return S88L10n.t('ui-design-the-instrument-is-too-long-to-reason');
  return '';
};
C.defs('design', [
  { id: 'design.tool', args: { value: 'int' }, copyKeys: 'l', noIcon: 'a choice', tip: (c, a) => a.value != null && TOOLS[a.value] ? D_(TOOLS[a.value]) : S88L10n.t('command-design-tool-tip'),
    get: () => U.design.tool, opts: () => TOOLS.map(t => ({ label: t.name, tip: D_(t) })), gen: (c, r) => ({ value: rnd(r, TOOLS.length) }),
    run: (c, a) => { U.design.tool = clamp(a.value | 0, 0, TOOLS.length - 1); if (!A.designProg(c.s)) { const h = A.designsHere(c.s); if (h.length) U.design.prog = h[0][0]; U.design.sel = ''; U.design.wire = null; } } }, // (a design of the tool's open, if it has any)
  { id: 'design.prog', args: { value: 'int' }, copyKeys: 'lt', noIcon: 'a choice', when: c => progs(c.s).length > 0, whyNot: () => S88L10n.t('command-design-prog-why-1'),
    get: () => U.design.prog, opts: c => progs(c.s).map(p => ({ label: p.name, tip: p.error ? S88L10n.t('ui-design-error-tip') : S88L10n.t('ui-design-value-cycles-tip', { value: String(A.designCost(p)) }) })),
    gen: (c, r) => progs(c.s).length ? { value: rnd(r, progs(c.s).length) } : null,
    run: (c, a) => { U.design.prog = clamp(a.value | 0, 0, progs(c.s).length - 1); U.design.tool = TOOL_AT[toolOfProg(progs(c.s)[U.design.prog])]; U.design.sel = ''; U.design.wire = null; } }, // (its tool with it)
  { id: 'design.palette', args: { value: 'int' }, copyKeys: 'ltw', icon: 'pVid',

    when: (c,a) => !c.voiceGraph && okPatch(c) && A.designProg(c.s)?.kind === 'GEN' &&
      (a.value == null || !!window.S88Pix.PALETTES[a.value]),

    opts: () => window.S88Pix.PALETTES, get: c => A.designProg(c.s)?.pal || 0,
    gen: (c,r) => ({value:rnd(r,window.S88Pix.PALETTES.length)}),
    run: (c,a) => editGraph(c,g => { g.pal=a.value; }) },
  { id: 'design.instrument', args: { inst: 'obj', k: 'int?' }, copyKeys: 'lt', icon: 'T_BUILT',

    gen: () => null,
    when: (c, a) => !!c.tr && c.tr.mode !== 4 && !!A.patch()?.ops?.[a.k != null ? a.k | 0 : U.op | 0] && !A.builtIssue(a.inst),
    whyNot: (c, a) => !c.tr || c.tr.mode === 4 ? S88L10n.t('command-design-instrument-why-1') : !A.patch()?.ops?.[a.k != null ? a.k | 0 : U.op | 0] ? S88L10n.t('command-design-instrument-why-2') : A.builtIssue(a.inst),
    run: async (c, a) => {
      const k = a.k != null ? clamp(a.k | 0, 0, 3) : U.op | 0, inst = JSON.parse(JSON.stringify(a.inst));
      delete inst.slots;
      // the engine's word on it (no engine answering: the shape checked above is all)
      /** @type {any} */ let r = null;
      try { r = await L.api('builtCheck', inst); } catch (e) { r = null; }
      if (r && r.ok === false) { builtRefused = { key: JSON.stringify(a.inst), why: String(r.error || S88L10n.t('ui-design-the-instrument-cannot-be-built-reason')) }; Host.say(builtRefused.why); return false; }
      if (r && r.slots) inst.slots = r.slots | 0;
      await C.exec('op.kind', { k, type: 'BUILT' });
      const tr = A.tr(), at = tr.mode === 3 && tr.kit ? ['tracks', U.track, 'kit', Math.min(U.pad, tr.kit.length - 1), 'ops', k] : ['tracks', U.track, 'patch', 'ops', k];
      const ops = [O.set(at.concat('inst'), inst)];
      // (each knob at its middle: the control at the value the description gives, as the engine reads it)
      (inst.controls || []).slice(0, 7).forEach((/** @type {unknown} */ _ct, /** @type {number} */ i) => { ops.push(O.set(at.concat(BUILT_KEYS[i]), i < 3 ? 64 : 50)); });
      Host.say(S88L10n.t('ui-design-value-on-operator-k-value2-notice', { value: String(String(inst.instrument).toUpperCase()), k: String('ABCD'[k]), value2: String(inst.slots ? ', ' + inst.slots + ' SLOTS A NOTE' : '') }));
      return ops; } },
  { id: 'design.net', args: { net: 'obj', k: 'int?' }, copyKeys: 'lt', icon: 'link',

    gen: () => null,
    when: (c, a) => !!c.tr && !!A.patch()?.ops?.[a.k != null ? a.k | 0 : U.op | 0] && !A.netIssue(a.net),
    whyNot: (c, a) => !c.tr || !A.patch()?.ops?.[a.k != null ? a.k | 0 : U.op | 0] ? S88L10n.t('command-design-net-why-1') : A.netIssue(a.net),
    run: async (c, a) => { // (docs/MODELLER-GUIDE.md; the engine's word on it, net.check)
      const k = a.k != null ? clamp(a.k | 0, 0, 3) : U.op | 0, net = JSON.parse(JSON.stringify(a.net));
      if (net.v == null) net.v = 2;
      /** @type {any} */ let r = null;
      try { r = await L.api('net.check', net); } catch (e) { r = null; }
      if (r && !r.ok) { netRefused = { key: JSON.stringify(a.net), why: String(r.why || S88L10n.t('ui-design-the-patch-cannot-be-played-reason')) }; Host.say(netRefused.why); return false; }
      await C.exec('op.kind', { k, type: 'NET' });
      const tr = A.tr(), at = tr.mode === 3 && tr.kit ? ['tracks', U.track, 'kit', Math.min(U.pad, tr.kit.length - 1), 'ops', k] : ['tracks', U.track, 'patch', 'ops', k];
      Host.say(S88L10n.t('ui-design-value-on-operator-k-value2-notice', { value: String(String(net.name || 'NET').toUpperCase()), k: String('ABCD'[k]), value2: String(r && r.slots ? ', ' + r.slots + ' SLOTS A NOTE' : '') }));
      return [O.set(at.concat('net'), net)]; } },
  { id: 'design.dsp', args: { name:'str', about:'str?', knobs:'list', defaults:'list?', nodes:'list', wires:'list' }, copyKeys: 'lt', icon:'link',

    gen:()=>({name:'THRU',knobs:['P1','P2','P3','P4'],nodes:[['in','IN',30,150],['out','OUT',240,150]],wires:[['in','L','out','L'],['in','R','out','R']]}),
    when:(c,a)=>!patchIssue(c,a), whyNot:patchIssue,
    run:(c,a)=>addDesign(c,A.designEntry(MC.patch(a),a.name,a.about),a.name.toUpperCase()) },
  { id: 'design.pixel', args: { name:'str', nodes:'list', palette:'int|str?', black:'bool?', knobs:'list?', wipe:'bool?' }, copyKeys: 'lt', icon:'pVid',

    gen:()=>({name:'STRIPES',nodes:[['x','X',30,30],['out','OUT',160,30,{v:'x'}]]}),
    when:(c,a)=>{ if (progs(c.s).length>=64) return false; try { PX.patch(a); return true; } catch { return false; } },
    whyNot:(c,a)=>{ if (progs(c.s).length>=64) return S88L10n.t('command-design-pixel-why-1'); try { PX.patch(a); return ''; } catch (e) { return String(/** @type {Error} */ (e).message); } },
    run:(c,a)=>addDesign(c,A.designEntry(PX.patch(a),a.name,undefined,a.wipe?'WIPE':'VIDEO EFFECT'),a.name.toUpperCase()) },
  { id: 'design.new', args: { factory: 'int?' }, copyKeys: 'l', icon: 'plus', when: c => progs(c.s).length < 64, whyNot: () => S88L10n.t('command-design-new-why-1'),
    tip: (c, a) => toolNow() === 'MANGLER' ? (a.factory === 1 ? S88L10n.t('command-design-new-tip') : S88L10n.t('command-design-new-tip-2')) : a.factory != null && FACTORY[a.factory] ? S88L10n.t('command-design-new-tip-3', { name: String(FACTORY[a.factory].name) }) : S88L10n.t('command-design-new-tip-4'),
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
  { id: 'design.open', args: { value: 'int', tool: 'int?' }, copyKeys: 'l', noIcon: 'a choice', when: c => progs(c.s).length < 64, whyNot: () => S88L10n.t('command-design-open-why-1'),
    tip: (c, a) => { const o = openOpts()[a.value | 0]; return o && a.value != null ? S88L10n.t('command-design-open-tip', { label: String(o.label) }) : S88L10n.t('command-design-open-tip-2'); },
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
        return addDesign(c, A.designEntry(wipeGraph(f[1]), 'X', S88L10n.t('ui-design-the-wipe-rom-s-value-its-about', { value: String(f[0]), value2: String(f[2]) }), 'WIPE'), wipeName(f[1])); }
      if (tool === 'VIDEO EFFECT') { const o = PIC_OWN[Math.min(i, PIC_OWN.length - 1)]; return addDesign(c, A.designEntry(JSON.parse(JSON.stringify(o.own.graph)), 'X', o.own.about, 'VIDEO EFFECT'), o.name); }
      const k = clamp(i, 0, MACHINE.length - 1); return addDesign(c, machineEntry(k), MACHINE[k].name);
    } },
  // (a block's script: the SPL a design was written as, kept on it as its SPL view; any edit of the design drops it)
  { id: 'design.source', args: { value: 'str' }, copyKeys: 'lt', noIcon: 'internal', when: okProg, gen: c => ({ value: A.designText(A.designProg(c.s)) }),
    run: (c, a) => [O.set(['micro', U.design.prog, 'spl'], String(a.value).slice(0, 20000))] },
  // (spec 74) an insert effect written in SPL (an `effect` block, os/core/spl-effect.js) put in the song's designs as its
  // program: hand-written microcode, no patch, the block kept as its SPL view; checked as the engine checks it
  { id: 'design.program', args: { prog: 'obj' }, copyKeys: 'lt', noIcon: 'internal', when: (c, a) => progs(c.s).length < 64 && !!a.prog && MC.verify(a.prog).ok,
    whyNot: (c, a) => progs(c.s).length >= 64 ? S88L10n.t('command-design-program-why-1') : !a.prog ? S88L10n.t('command-design-program-why-2') : MC.verify(a.prog).error,
    gen: () => window.S88Effect ? { prog: window.S88Effect.from(EFFECT_EXAMPLE).prog } : null,
    run: (c, a) => {
      const e = effectEntry(a.prog, MC.verify(a.prog).cost);
      return addDesign(c, e, e.name); } },
  { id: 'design.rename', args: { about: 'str?' }, copyKeys: 'lt', icon: 'rename', when: okProg, prompt: { title: S88L10n.t('ui-design-rename-title'), text: S88L10n.t('ui-design-name-text'), value: c => (A.designProg(c.s) || { name: '' }).name || 'DESIGN', max: 24 },
    gen: () => ({ value: 'FX ' + Math.floor(Math.random() * 100) }), run: (c, a) => [O.set(['micro', U.design.prog, 'name'], String(a.value).toUpperCase().slice(0, 24))].concat(a.about != null ? [O.set(['micro', U.design.prog, 'about'], String(a.about).toUpperCase().slice(0, 160))] : []) }, // (about: what it is, in a line; a script's, ui/spl/libraries/mangles.spl)
  { id: 'design.remove', args: {}, copyKeys: 'lt', icon: 'trash', when: okProg, gen: () => ({}),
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
  { id: 'design.add', args: { type: 'str', x: 'int?', y: 'int?', id: 'str?', mod: 'str?', ins: 'obj|str?', outs: 'obj|str?', knobs: 'obj|str?', face: 'str?', row: 'int?', unit: 'str?', port: 'str?', config: 'obj?' }, copyKeys: 'l', icon: 'plus',
    when: (c, a) => okPatch(c) && Object.hasOwn(NT(c),a.type) && a.type !== 'IN' && a.type !== 'OUT' && a.type !== 'MAKE' && (a.id == null || (NODE_ID.test(String(a.id)) && !nodeOf(patchOf(c), String(a.id)))),
    whyNot: (c, a) => !okProg(c) ? S88L10n.t('command-design-add-why-1') : !okPatch(c) ? NO_PATCH : a.id != null && !NODE_ID.test(String(a.id)) ? S88L10n.t('command-design-add-why-2') : a.id != null && NT(c)[a.type] ? S88L10n.t('command-design-add-why-3', { id: String(a.id) }) : S88L10n.t('command-design-add-why-4'), tip: (c, a) => NT(c)[a.type] ? S88L10n.t('command-design-add-tip', { type: String(a.type) }) : S88L10n.t('command-design-add-tip-2'),
    gen: (c, r) => ({ type: nodeTypesOf()[rnd(r, nodeTypesOf().length)], x: 20 + rnd(r, 500), y: 20 + rnd(r, 300) }),
    run: (c, a) => editGraph(c, g => { c.U.design.sel = R88.add(g, NT(c), a).id; }) },
  // (THE RACKS' colourways, 49.12) a look the rack may wear, declared by its SPL (racks.spl's style): NAME, the STYLE
  // it belongs to (east, west) and VALUE {plate: "#111", ink: "#fff", knob: "silver"}: its colours and its knob and jack kinds.
  // Kept with the rack (g.looks); the first is worn until design.rackLook picks another
  { id: 'design.look', args: { name: 'str', style: 'str', value: 'obj|str', wear: 'bool?' }, copyKeys: 'lt', noIcon: 'script declaration',
    when: (c, a) => okPatch(c) && /^[A-Z0-9 ]{1,12}$/.test(String(a.name || '').toUpperCase()) && /^[a-z]{1,8}$/.test(String(a.style || '')), whyNot: c => okPatch(c) ? S88L10n.t('command-design-look-why-1') : NO_PATCH,
    gen: () => ({ name: 'GREY', style: 'east', value: { plate: '#333', ink: '#fff' } }),
    run: (c, a) => editGraph(c, g => R88.addLook(g, a)) },
  // how much of a real rack's parts is in the sound (src/stellate88/Juice.h): 0 none .. 100
  { id: 'design.juice', args: { amount: 'num' }, copyKeys: 'lt', noIcon: 'script declaration', when: okPatch, whyNot: NO_PATCH, gen: (c, r) => ({ amount: rnd(r, 101) }), run: (c, a) => editGraph(c, (/** @type {any} */ g) => { g.juice = Math.max(0, Math.min(100, Number(a.amount) || 0)); }) },
  { id: 'design.select', args: { id: 'str' }, copyKeys: 'lt', icon: 'hand', when: (c, a) => !a.id || okNode(c, a), gen: (c, r) => { const n = someNode(c, r); return n ? { id: n.id } : null; },
    run: (c, a) => { U.design.sel = String(a.id || ''); } },
  { id: 'design.move', args: { id: 'str', x: 'int', y: 'int' }, copyKeys: 'lt', icon: 'hand', when: okNode, gen: (c, r) => { const n = someNode(c, r); return n ? { id: n.id, x: rnd(r, 560), y: rnd(r, 360) } : null; },
    run: (c, a) => editGraph(c, g => { const n = nodeOf(g, a.id); if (n) { n.x = clamp(a.x | 0, 0, 2000); n.y = clamp(a.y | 0, 0, 2000); } }) },
  { id: 'design.block.save', args: {}, copyKeys: 'lt', icon: 'save',
    when: c => soundTool() && okPatch(c) && !!A.designProg(c.s) && !(/** @type {MicroProg} */ (A.designProg(c.s))).error, whyNot: () => soundTool() ? S88L10n.t('command-design-block-save-why-1') : S88L10n.t('command-design-block-save-why-2'),
    prompt: { title: S88L10n.t('ui-design-save-block-title'), text: S88L10n.t('ui-design-name-text'), value: c => { const p = A.designProg(c.s); return p ? p.name : 'BLOCK'; } }, gen: (c, r) => ({ value: 'BLOCK ' + rnd(r, 99) }),
    run: (c, a) => { const p = /** @type {MicroProg} */ (A.designProg(c.s)), name = String(a.value || '').toUpperCase().trim().slice(0, 24); if (!name) return;
      return L.saveUser('blocks', name, { name, about: p.about || '', graph: A.clone(graphOf(c.s, U.design.prog)), defaults: (p.graph && p.graph.defaults) || null }).then(() => { Host.say(S88L10n.t('ui-design-kept-the-block-name-notice', { name: String(name) })); }); } },
  { id: 'design.block.add', args: { name: 'str', x: 'int?', y: 'int?' }, label: (c, a) => a.name ? String(a.name) : S88L10n.t('command-design-block-add-label'), icon: 'plus', tip: (c, a) => S88L10n.t('command-design-block-add-tip', { value: String((a.name || 'block')) }),
    when: (c, a) => soundTool() && okPatch(c) && !!blockNamed(a.name), whyNot: () => soundTool() ? S88L10n.t('command-design-block-add-why-1') : S88L10n.t('command-design-block-add-why-2'),
    needs: () => myBlocks().length ? null : ['design.block.save', { value: 'MY BLOCK' }],
    gen: (c, r) => { const l = myBlocks(); return l.length ? { name: l[rnd(r, l.length)].name } : null; },
    run: (c, a) => { const b = /** @type {NonNullable<ReturnType<typeof blockNamed>>} */ (blockNamed(a.name)), d = b.defaults || [50, 50, 50, 50];
      return editGraph(c, g => { const id = newId(g, 'BLOCK'); g.nodes.push({ id, type: 'BLOCK', x: a.x != null ? a.x : 200, y: a.y != null ? a.y : 60 + (g.nodes.length % 7) * 30,
        p: { K1: (d[0] != null ? d[0] : 50) / 100, K2: (d[1] != null ? d[1] : 50) / 100, K3: (d[2] != null ? d[2] : 50) / 100, K4: (d[3] != null ? d[3] : 50) / 100 }, block: { name: b.name, graph: A.clone(b.graph) } }); U.design.sel = id; }); } },
  { id: 'design.block.remove', args: { name: 'str' }, copyKeys: 'l', icon: 'trash', tip: (c, a) => S88L10n.t('command-design-block-remove-tip', { value: String((a.name || 'block')) }), when: (c, a) => !!blockNamed(a.name),
    confirm: { title: S88L10n.t('ui-design-delete-block-title'), text: (c, a) => S88L10n.t('ui-design-delete-the-block-name-the-designs-text', { name: String(a.name) }), ok: S88L10n.t('ui-design-delete-ok') },
    gen: (c, r) => { const l = myBlocks(); return l.length ? { name: l[rnd(r, l.length)].name } : null; },
    run: (c, a) => L.api('deletePreset', 'blocks', String(a.name)).then(() => L.refreshUser('blocks')).then(() => { Host.say(S88L10n.t('ui-design-deleted-the-block-name-notice', { name: String(a.name) })); }) },
  { id: 'design.removeNode', args: { id: 'str' }, copyKeys: 'lt', icon: 'trash', when: (c, a) => okNode(c, a) && !/^(IN|OUT|MAKE)$/.test((nodeOf(patchOf(c), a.id) || { type: '' }).type), whyNot: () => S88L10n.t('command-design-remove-node-why-1'),
    gen: (c, r) => { const n = someNode(c, r, m => m.type !== 'IN' && m.type !== 'OUT' && m.type !== 'MAKE'); return n ? { id: n.id } : null; },
    run: (c, a) => editGraph(c, g => { R88.remove(g, a.id); if (c.U.design.sel === a.id) c.U.design.sel = ''; }) },
  // EXPR (roadmap 5): the formula a node stands for, written in SPL's expressions (S88Micro.formula)
  { id: 'design.formula', args: { id: 'str' }, copyKeys: 'lt', icon: 'shText', when: (c, a) => okNode(c, a) && (nodeOf(patchOf(c), a.id) || { type: '' }).type === 'EXPR', whyNot: () => S88L10n.t('command-design-formula-why-1'),

    prompt: { title: S88L10n.t('ui-design-formula-title'), text: S88L10n.t('ui-design-a-b-k1-k4-text'), value: (c, a) => String((/** @type {any} */ (nodeOf(patchOf(c), a.id)) || {}).f || 'A'), max: 200 },
    needs: c => okPatch(c) && soundTool() ? ['design.add', { type: 'EXPR' }] : null,
    gen: (c, r) => { const n = someNode(c, r, m => m.type === 'EXPR'); return n ? { id: n.id, value: ['A * 0.5', 'LOWPASS(A, 200 + K1 * 4000)', 'A * (1 + LFO(5) * K2)', 'DRIVE(A, 1 + K1 * 20) * 0.5'][rnd(r, 4)] } : null; },
    run: (c, a) => { const f = String(a.value || '').trim().slice(0, 200); if (!f) return; const ok = window.S88Micro.formula(f);
      if (ok.error && !c.voiceGraph) Host.say(ok.error.charAt(0) + ok.error.slice(1).toLowerCase());
      return editGraph(c, g => { const n = nodeOf(g, a.id); if (n) /** @type {any} */ (n).f = f; }); } },
  { id: 'design.param', args: { id: 'str', name: 'str', value: 'num' }, copyKeys: 'l', noIcon: 'a number', when: (c, a) => okNode(c, a) && !!(NT(c)[(nodeOf(patchOf(c), a.id) || { type: '' }).type] || { params: [] }).params.find(q => q[0] === a.name),
    tip: (c, a) => a.id + ' ' + a.name,
    get: (c, a) => { const n = nodeOf(patchOf(c), a.id), q = n && NT(c)[n.type].params.find(x => x[0] === a.name); return n && n.p && n.p[a.name] != null ? n.p[a.name] : q ? q[1] : 0; },
    gen: (c, r) => { const n = someNode(c, r, m => NT(c)[m.type].params.length > 0); if (!n) return null; const qs = NT(c)[n.type].params, q = qs[rnd(r, qs.length)]; return { id: n.id, name: q[0], value: q[2] + r() * (q[3] - q[2]) }; },
    run: (c, a) => editGraph(c, g => R88.param(g, NT(c), a)) },
  { id: 'design.wire', args: { from: 'str', out: 'int', to: 'str', in: 'int', add: 'int?', cord: 'int?', normal: 'int?' }, copyKeys: 'lt', icon: 'link',
    when: (c, a) => { const g = patchOf(c), f = nodeOf(g, a.from), t = nodeOf(g, a.to); return !!f && !!t && (a.from !== a.to || !!a.cord) && a.out >= 0 && a.out < NT(c)[f.type].outs.length && a.in >= 0 && a.in < NT(c)[t.type].ins.length; },
    gen: (c, r) => { const f = someNode(c, r, n => NT(c)[n.type].outs.length > 0), t = someNode(c, r, n => NT(c)[n.type].ins.length > 0); return f && t && f !== t ? { from: f.id, out: rnd(r, NT(c)[f.type].outs.length), to: t.id, in: rnd(r, NT(c)[t.type].ins.length) } : null; },
    run: (c, a) => editGraph(c, g => { R88.wire(g, NT(c), a); c.U.design.wire = null; }) },
  { id: 'design.unwire', args: { to: 'str', in: 'int', from: 'str?', out: 'int?' }, copyKeys: 'lt', icon: 'del', when: (c, a) => { const g = patchOf(c), t = nodeOf(g, a.to); return !!t && !!g && g.wires.some(w => w.to === a.to && (w.in === a.in || w.in === (NT(c)[t.type].ins[a.in] || [])[0])); },
    gen: (c, r) => { const g = patchOf(c); if (!g || !g.wires.length) return null; const w = g.wires[rnd(r, g.wires.length)], t = nodeOf(g, w.to); return t ? { to: w.to, in: typeof w.in === 'number' ? w.in : NT(c)[t.type].ins.findIndex(q => q[0] === w.in) } : null; },
    run: (c, a) => editGraph(c, g => R88.unwire(g, NT(c), a)) },
  // (THE RACKS' matrix switches, os/core/rack-matrix.js) sliders that join a module's jacks to lines, in place of cords
  { id: 'design.matrix', args: {}, copyKeys: 'lt', noIcon: 'script declaration', when: okPatch, whyNot: NO_PATCH, gen: () => ({}), run: c => editGraph(c, g => X88().start(g)) },
  { id: 'design.side', args: { id: 'str', dir: 'str', port: 'int', side: 'str' }, copyKeys: 'lt', noIcon: 'script declaration', when: okNode,
    gen: () => null, run: (c, a) => editGraph(c, g => { X88().side(g, a); }) },
  { id: 'design.slider', args: { id: 'str', dir: 'str', port: 'int', side: 'str', line: 'int' }, copyKeys: 'lt', icon: 'link', when: (c, a) => okNode(c, a) && !!patchOf(c)?.matrix, whyNot: NO_LINES,
    gen: () => null, run: (c, a) => editGraph(c, g => { X88().slider(g, a); }) },
  { id: 'design.link', args: { row: 'int', side: 'str', line: 'int', on: 'bool?' }, copyKeys: 'lt', icon: 'link', when: c => okPatch(c) && !!patchOf(c)?.matrix, whyNot: NO_LINES,
    gen: () => null, run: (c, a) => editGraph(c, g => { X88().link(g, a); }) },
  // (A EURORACK CASE, os/core/rack-case.js) its size, where a module stands and what it takes, a module's own source
  { id: 'design.case', args: { rows: 'int?', hp: 'int?', depth: 'int?', plus: 'int?', minus: 'int?', five: 'int?' }, copyKeys: 'lt', noIcon: 'script declaration', when: okPatch, whyNot: NO_PATCH, gen: () => ({ rows: 2, hp: 84 }), run: (c, a) => editGraph(c, g => { K88().start(g, a); }) },
  { id: 'design.place', args: { mod: 'str', row: 'int?', x: 'int?', depth: 'int?', plus: 'int?', minus: 'int?', five: 'int?', group: 'str?', plate: 'str?' }, copyKeys: 'lt', noIcon: 'script declaration', when: okPatch, whyNot: NO_PATCH,
    gen: () => null, run: (c, a) => editGraph(c, g => { K88().place(g, a); }) },
  { id: 'design.own', args: { value: 'str' }, copyKeys: 'ltw', noIcon: 'script declaration', when: c => okPatch(c) && !!patchOf(c)?.case, gen: () => null, run: (c, a) => editGraph(c, g => { K88().keep(g, a.value); }) },
  { id: 'design.dial', args: { id: 'str', name: 'str', unit: 'str?', low: 'num?', high: 'num?', kind: 'str?', whole: 'bool?', curve: 'str?', size: 'str?', cap: 'str?' }, copyKeys: 'lt', noIcon: 'script declaration', when: okNode,
    gen: () => null, run: (c, a) => editGraph(c, g => { K88().setDial(g, a); }) },
  // (A RACK AMONG THE MODELS, os/core/rack-net.js) a module that is one of the engine's models: its knobs and jacks are the unit's own
  { id: 'design.model', args: { unit: 'str', mod: 'str', id: 'str', patch: 'int?', config: 'obj?', x: 'int?', y: 'int?', face: 'str?', row: 'int?' }, copyKeys: 'lt', noIcon: 'script declaration', when: (c, a) => okPatch(c) && toolNow() === 'VOICE' && !!window.S88NetUnits.get(String(a.unit)), whyNot: c => okPatch(c) ? S88L10n.t('command-design-model-why-1') : NO_PATCH, gen: () => null,
    run: (c, a) => editGraph(c, g => { const why = window.S88RackNet.add(g, a); if (why) Host.say(why); }) },
  { id: 'design.ride', args: { id: 'str', name: 'str?' }, copyKeys: 'lt', noIcon: 'script declaration', when: okNode, gen: () => null,
    run: (c, a) => editGraph(c, g => { const why = window.S88RackPasses.ride(g, a); if (why) Host.say(why); }) },
  // (A WHOLE INSTRUMENT, os/core/rack-whole.js) the parts made so far are one module from here on, with a face of its own
  { id: 'design.whole', args: { id: 'str', fx: 'list?' }, copyKeys: 'lt', noIcon: 'script declaration', when: (c, a) => (a.fx || []).every((/** @type {any} */ t) => window.S88D.INSERTS.includes(String(t))) && okPatch(c) && toolNow() === 'VOICE' && !!window.S88Wholes.get(a.id), whyNot: c => okPatch(c) ? S88L10n.t('command-design-whole-why-1') : NO_PATCH, gen: () => null,
    run: (c, a) => editGraph(c, g => { const p = window.S88App.designProg(c.s), x = { graph: { ...g }, name: (p && p.name) || String(a.id) }, why = window.S88Wholes.wrap(x, String(a.id), (a.fx || []).map(String)); if (why) { Host.say(why); return; } for (const k of Object.keys(g)) delete /** @type {any} */ (g)[k]; Object.assign(g, x.graph); }) },
  // (A RACK AS A CUBE, os/core/rack-cube.js) the knobs and cords of each of its eight corners
  { id: 'design.cube', args: { value: 'obj|str' }, copyKeys: 'lt', noIcon: 'script declaration', when: okPatch, whyNot: NO_PATCH, gen: () => null,
    run: (c, a) => editGraph(c, g => { window.S88RackCube.read(g, a.value); }) },
  // Display metadata lives beside the graph. Changing it never recompiles the signal or prints a table.
  { id: 'design.control', args: { k: 'int', start: 'int?', label: 'str', group: 'str?', scale: 'str?', low: 'num?', high: 'num?', unit: 'str?', tip: 'str?' },
    copyKeys: 'ltw', noIcon: 'script declaration',
    when: (c, a) => okPatch(c) && (c.voiceGraph || ['VOICE', 'VIDEO EFFECT', 'MUSIC EFFECT'].includes(toolNow())) &&
      !!panelControl(a,knobsHere(c),c.voiceGraph ? null : A.designProg(c.s)),

    gen: () => ({ k: 0, label: S88L10n.t('ui-design-shape-label'), unit: '%' }),
    run: (c, a) => {
      const controls = patchOf(c)?.controls || {};
      const order = controls[a.k]?.order ?? Object.keys(controls).length;
      const control=panelControl(a,knobsHere(c),c.voiceGraph ? null : A.designProg(c.s));
      if (!control) return [];
      const next={ ...controls, [a.k]: { ...control, order } };
      if (c.voiceGraph) { c.voiceGraph.controls=next; return []; }
      return [O.set(['micro', U.design.prog, 'graph', 'controls'], next)];
    } },
  { id: 'design.knob', args: { k: 'int', start: 'int?' }, copyKeys: 'l', icon: 'rename', when: (c, a) => okPatch(c) && a.k >= 0 && a.k < knobsHere(c), whyNot: c => okProg(c) ? NO_PATCH : S88L10n.t('command-design-knob-why-1'), tip: (c, a) => S88L10n.t('command-design-knob-tip', { value: String(((a.k | 0) + 1)) }),
    prompt: { title: S88L10n.t('ui-design-knob-name-title'), text: S88L10n.t('ui-design-name-text'), value: (c, a) => ((A.designProg(c.s) || {}).knobs || [])[a.k] || 'P' + (a.k + 1), max: 10 },
    gen: (c, r) => ({ k: rnd(r, knobsHere(c)), value: 'K' + rnd(r, 100) }),
    run: (c, a) => editGraph(c, g => { const n = knobsHere(c), d = !c.voiceGraph && toolNow() === 'MUSIC EFFECT' ? 'P' : 'K', k = (g.knobs || []).slice(0, n); while (k.length < n) k.push(d + (k.length + 1)); k[a.k] = String(a.value).toUpperCase().slice(0, 10) || d + (a.k + 1); g.knobs = k;
      if (!c.voiceGraph && a.start != null && toolNow() === 'MANGLER') { const s = (g.defaults || []).slice(0, 4); while (s.length < 4) s.push(64); s[a.k] = clamp(a.start | 0, 0, 127); g.defaults = s; } }) }, // (start: where a USER mangle playing it sets this knob)
  // (VOICE DESIGN) 0 selects the initial shape. 1 to 3 are printed into the table.
  { id: 'design.setting', needs: c => toolNow() === 'VOICE' && A.designProg(c.s) ? null : ['design.open', { tool: 5, value: 0 }], args: { k: 'int', value: 'int' }, label: (c, a) => ((A.designProg(c.s) || {}).knobs || VOICE_KNOBS)[clamp(a.k | 0, 0, 3)] || S88L10n.t('command-design-setting-label'), noIcon: 'a number',
    when: (c, a) => okPatch(c) && (c.voiceGraph || toolNow() === 'VOICE') && a.k >= 0 && a.k <= 3, whyNot: c => okProg(c) ? S88L10n.t('command-design-setting-why-1') : S88L10n.t('command-design-setting-why-2'),
    tip: (c, a) => S88L10n.t('command-design-setting-tip', { value: String(((a.k | 0) + 1)) }), range: { min: 0, max: 100 },
    get: (c, a) => ((A.designProg(c.s) || {}).defaults || [0, 50, 50, 50])[clamp(a.k | 0, 0, 3)] | 0,
    gen: (c, r) => ({ k: 1 + rnd(r, 3), value: rnd(r, 101) }),
    run: (c, a) => editGraph(c, g => { const d = (g.defaults || [0, 50, 50, 50]).slice(0, 4); while (d.length < 4) d.push(50); d[clamp(a.k | 0, 0, 3)] = clamp(Math.round(+a.value || 0), 0, 100); g.defaults = d; }) },
  { id: 'design.use', args: {}, copyKeys: 'l', icon: 'link',
    when: c => { const p = A.designProg(c.s); if (!p) return false; const t = toolOfProg(p);
      if (t === 'VOICE') return !p.error && !!p.wave && !A.voiceTargetError(c,U.design.prog);
      return t === 'MUSIC EFFECT' ? !!c.tr : t === 'MANGLER' ? !!c.pat && !p.error && !!p.nm && p.nm.length > 0 && (c.pat.mangles || []).length < 16 : !!p.px && p.px.length > 0 && !p.error; },
    whyNot: c => { const p = A.designProg(c.s); return !p ? S88L10n.t('command-design-use-why-1') : p.error ? S88L10n.t('command-design-use-why-2') : toolOfProg(p) === 'VOICE' ? (A.voiceTargetError(c,U.design.prog) || S88L10n.t('command-design-use-why-3')) : toolOfProg(p) === 'MANGLER' ? (c.pat ? S88L10n.t('command-design-use-why-4') : S88L10n.t('command-design-use-why-5')) : toolOfProg(p) !== 'MUSIC EFFECT' ? S88L10n.t('command-design-use-why-2') : S88L10n.t('command-design-use-why-6'); },
    tip: c => { const p = A.designProg(c.s), ch = (vidApi() ? vidApi().ui().sel : 0) + 1;
      if (p && toolOfProg(p) === 'VOICE') return S88L10n.t('command-design-use-tip', { value: String('ABCD'[U.op]) });
      if (p && toolOfProg(p) === 'MANGLER') return S88L10n.t('command-design-use-tip-2', { value: String(c.pat ? S88L10n.t('ui-design-pattern-name-tip', { name: String(c.pat.name) }) : S88L10n.t('ui-design-the-pattern-tip')) });
      if (!p || toolOfProg(p) === 'MUSIC EFFECT') return S88L10n.t('command-design-use-tip-2', { value: String(c.tr ? c.tr.name : S88L10n.t('ui-design-the-track-tip')) });
      return S88L10n.t('command-design-use-tip-3', { ch: String(ch) }); },
    gen: () => ({}),
    run: c => {
      const p = /** @type {MicroProg} */ (A.designProg(c.s)), i = U.design.prog;
      if (toolOfProg(p) === 'VOICE') {
        const frames=voiceFrames(p);
        if (!frames) return [];
        // (the racks of a track share its four heavy effects; the one it takes the place of is gone)
        const ops = c.tr.patch.ops.map((/** @type {any} */ o, /** @type {number} */ k) => (k === U.op ? null : o));
        const tracks = c.s.tracks.map(x => (x === c.tr ? { ...x, patch: { ...x.patch, ops } } : x));
        const full = p.graph && window.S88RackFx.crowded({ ...c.s, tracks }, i, p.graph, c.t);
        if (full) { Host.say(full + '.'); return false; }
        Host.say(S88L10n.t('ui-design-name-on-name2-operator-value-notice', { name: String(p.name), name2: String(c.tr.name), value: String('ABCD'[U.op]) }));
        return printVoice(c,p,i,frames).concat(window.S88Racks ? window.S88Racks.useOps(c.s,c.t,U.op,i) : []);
      }
      if (toolOfProg(p) === 'MANGLER') { // at the end of the pattern's chain, its settings where the design starts them
        const d = p.defaults || [64, 64, 64, 64], m = { type: 'USER', on: 1, prog: i, p: { k1: d[0], k2: d[1], k3: d[2], k4: d[3] } };
        Host.say(S88L10n.t('ui-design-name-on-name2-mangle-value-notice', { name: String(p.name), name2: String(c.pat.name), value: String(((c.pat.mangles || []).length + 1)) }));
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
  { id: 'design.edit', args: { value: 'int' }, copyKeys: 'lt', icon: 'pencil', when: (c, a) => !!progs(c.s)[a.value], whyNot: () => S88L10n.t('command-design-edit-why-1'), gen: (c, r) => progs(c.s).length ? { value: rnd(r, progs(c.s).length) } : null,
    run: (c, a) => { U.design.prog = a.value | 0; U.design.tool = TOOL_AT[toolOfProg(progs(c.s)[U.design.prog])]; U.design.sel = ''; Host.go('design'); } },
]);
// ======================================================================= THE RACKS (roadmap 6): the patch read as a rack
// A second reading of the same graph: its nodes gathered into modules (a node's `mod`, given by the SPL function that
// made it, ui/spl/libraries/racks.spl; IN and OUT a module each; any other node a module of its own), a module's jacks (the
// sockets its nodes name, `jin` and `jout`, and any socket a cable from another module reaches) and knobs (the settings
// they name, `knobs`), and the cables between modules. A view draws it; what it changes goes through design.wire,
// design.unwire and design.param, by the node and socket each jack and knob stands for.
/** @typedef {{ name: string, nodes: string[], jacks: any[], knobs: any[], face?: string, row?: number }} RackModule */
A.rackOf = (g, tool = toolNow()) => R88.rackOf(g, kitOf(tool).NODES, tool === 'VOICE');
A.rackLook = R88.lookOf;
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
  const heading=dsp ? p.name+' · DSP patch' : pixel ? p.name+' · '+(p.kind==='GEN'?'Picture':p.kind==='WIPE'?'Wipe':S88L10n.t('ui-design-picture-effect-notice')) :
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
  const juice = /** @type {any} */ (g).juice; if (juice != null) out.push('design.juice amount=' + num(juice));
  let mod = '';
  for (const n of g.nodes) {
    const T = NTs[n.type]; if (!T) continue;
    if ((n.mod || '') !== mod) { mod = n.mod || ''; if (mod) out.push('', rem('---- ' + mod)); }
    if (n.type === 'IN' || n.type === 'OUT') out.push('design.move id=' + q(n.id) + ' x=' + (n.x || 0) + ' y=' + (n.y || 0));
    else if (n.type === 'BLOCK') { out.push(rem('(the block ' + (n.block ? n.block.name : '') + ': one of your own, added from ADD A NODE)')); continue; }
    else out.push('design.add type=' + q(n.type) + ' id=' + q(n.id) + ' x=' + (n.x || 0) + ' y=' + (n.y || 0) + (n.mod ? ' mod=' + q(n.mod) : '') + (n.jin ? ' ins=' + face(n.jin) : '') + (n.jout ? ' outs=' + face(n.jout) : '') + (n.knobs ? ' knobs=' + face(n.knobs) : '') + (/** @type {any} */ (n).unit ? ' unit=' + q(/** @type {any} */ (n).unit) : '') + (/** @type {any} */ (n).port ? ' port=' + q(/** @type {any} */ (n).port) : '') + (/** @type {any} */ (n).config ? ' config=' + window.S88SongSpl.value(/** @type {any} */ (n).config, 0) : '') + (n.face ? ' face=' + q(n.face) : '') + (n.row ? ' row=' + n.row : ''));
    for (const [k, d] of Object.entries(/** @type {any} */ (n).dial || {})) out.push('design.dial id=' + q(n.id) + ' name=' + q(k) + (/** @type {any} */ (d).high == null ? '' : ' unit=' + q(/** @type {any} */ (d).unit) + ' low=' + /** @type {any} */ (d).low + ' high=' + /** @type {any} */ (d).high) + ['size', 'cap'].map(z => (/** @type {any} */ (d)[z] ? ' ' + z + '=' + q(/** @type {any} */ (d)[z]) : '')).join('') + (/** @type {any} */ (d).kind ? ' kind=' + q(/** @type {any} */ (d).kind) : '') + (/** @type {any} */ (d).curve ? ' curve=' + q(/** @type {any} */ (d).curve) : '') + (/** @type {any} */ (d).whole ? ' whole=true' : ''));
    if (n.type === 'EXPR' && n.f) out.push('design.formula id=' + q(n.id) + ' value=' + q(n.f));
    for (const d of T.params || []) if (n.p && n.p[d[0]] != null) out.push('design.param id=' + q(n.id) + ' name=' + q(d[0]) + ' value=' + num(n.p[d[0]]));
  }
  out.push('', rem('---- the cables'));
  const R = A.rackOf(g, tool), said = new Map(R.cables.map(c => [c.from.node + ':' + c.from.port + ':' + c.to.node + ':' + c.to.port, c.a + ' ' + c.from.name + ' INTO ' + c.b + ' ' + c.to.name]));
  const by = new Map(g.nodes.map(n => [n.id, n])), lines = /** @type {[boolean, string, string][]} */ ([]);
  for (const w of g.wires) {
    const a = by.get(w.from), b = by.get(w.to); if (!a || !b || !NTs[a.type] || !NTs[b.type] || a.type === 'BLOCK' || b.type === 'BLOCK') continue;
    const oi = typeof w.out === 'number' ? w.out : NTs[a.type].outs.findIndex(x => x[0] === w.out), ii = typeof w.in === 'number' ? w.in : NTs[b.type].ins.findIndex(x => x[0] === w.in);
    if (oi < 0 || ii < 0) continue;
    const s = said.get(a.id + ':' + oi + ':' + b.id + ':' + ii);
    lines.push([!!s, 'design.wire from=' + q(a.id) + ' out=' + oi + ' to=' + q(b.id) + ' in=' + ii + (/** @type {any} */ (w).cord ? ' cord=1' : '') + (/** @type {any} */ (w).normal ? ' normal=1' : '') + (s ? '   ' + rem(s) : ''), b.type === 'JOINT IN' ? '' : b.id + ':' + ii]);
  }
  // (behind the faceplates first, then the cables you see, then the matrix. A second cable into one input says that it adds)
  lines.sort((x, y) => +x[0] - +y[0]); const fed = new Set(); for (const l of lines) { if (l[2] && fed.has(l[2])) l[1] = l[1].replace(/ in=\d+/, x => x + ' add=1'); fed.add(l[2]); }
  return out.concat(lines.filter(l => !l[0]).map(l => l[1]), lines.filter(l => l[0]).map(l => l[1]), X88().script(g), K88().script(g), g.cube ? ['let corners = ' + window.S88SongSpl.value(g.cube, 14), 'design.cube value=corners'] : []).join('\n') + '\n';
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
      add({t,pad}, pd?.strip?.inserts || [], (t+1) + ' PAD ' + (pad+1) + ' ' + A.padName(tr,pad));
    });
  });
  song.groups?.forEach((group,g) => add({g}, group.inserts || [], A.plainBus(group.name, g) ? group.name : 'BUS ' + (g+1) + ' ' + group.name));
  add({g:-1}, song.mix?.inserts || [], 'MASTER');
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
        reason = S88L10n.t('ui-design-edit-one-effect-here-use-script-reason');
        return false;
      }
      const v = MC.verify(args.prog);
      if (!v.ok) { reason = v.error; return false; }
      programs.push(effectEntry(args.prog, v.cost));
      return true;
    },
    whyNot: () => reason,
  });
  if (!result.ok || !programs.length) return {ok:false, error:result.error || S88L10n.t('ui-design-no-effect-error'), line:result.line || 0};
  if (progs(M.song)[i] !== original) return {ok:false, error:S88L10n.t('ui-design-the-design-changed-reopen-it-error'), line:0};
  const next = {...programs[0], name:original.name};
  if (only) {
    const current = A.effectTargets().active;
    if (!target || !current || A.designProg(M.song) !== original || current.item !== target.item ||
        current.where.slot !== target.where.slot || current.where.g !== target.where.g ||
        current.where.t !== target.where.t || current.where.pad !== target.where.pad)
      return {ok:false,error:S88L10n.t('ui-design-pick-the-insert-again-error'),line:0};
    const index = progs(M.song).length;
    if (index >= 64) return {ok:false,error:S88L10n.t('ui-design-design-bank-full-error'),line:0};
    const {where} = target;
    if (!commitDesign(C.ctx(),next,S88L10n.t('ui-design-this-insert-label'),()=>{
      const ops = A.insOps(M.song,where,list=>{
        list[where.slot] = {...list[where.slot], prog:index};
        return list;
      });
      forks.set(ops[0],{from:i,to:index,where});
      return ops;
    })) return {ok:false,error:S88L10n.t('ui-design-could-not-save-the-insert-error'),line:0};
  } else if (!window.S88Doc.dispatch([O.set(['micro', i], next)], {label:S88L10n.t('ui-design-spl-label')}))
    return {ok:false,error:S88L10n.t('ui-design-could-not-update-the-program-error'),line:0};
  return {ok:true, error:'', line:0};
}
// A draft belongs to the program being edited. A bank address can point at
// another program after deletion, undo or opening a different song.
/** @type {WeakMap<MicroProg, string>} */
const drafts = new WeakMap();
/** @type {MicroProg | null} */
let editing = null;
A.designBuffer = p => {
  const d = U.design;
  if (editing !== p) {
    if (editing && d.text != null) drafts.set(editing, d.text);
    const saved = p && drafts.get(p);
    d.text = saved ?? null;
    if (p) drafts.delete(p);
    editing = p;
  }
  return d;
};
const hasDraft = (/** @type {CommandCtx} */ c) => {
  const p = A.designProg(c.s);
  return !!p && (p === editing ? U.design.text : drafts.get(p)) != null;
};
/** the design open made again from its text, in its place (its name kept, what plays it still playing it): the script
 * run, the design it makes put where this one is, one undo step; a script that fails or makes no design changes nothing
 * @param {string} src @returns {Promise<{ ok: boolean, error: string, line: number }>} */
A.designFromText = async (src, only=false) => {
  const Doc = window.S88Doc, i = U.design.prog, p0 = progs(M.song)[i];
  if (!p0 || !(p0.graph || p0.spl)) return { ok: false, error: S88L10n.t('ui-design-no-design-error'), line: 0 };
  if (p0.spl && !p0.graph && toolOfProg(p0) === 'MUSIC EFFECT') return reviseEffect(src, i, p0, only);
  if (only) return {ok:false,error:S88L10n.t('ui-design-pick-an-spl-effect-error'),line:0};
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
  const out = !r.ok ? { ok: false, error: r.error || S88L10n.t('ui-design-error-error'), line: r.line || 0 } : !made || toolOfProg(made) !== toolOfProg(p0) ? { ok: false, error: S88L10n.t('ui-design-it-makes-no-value-design-error', { value: String(toolOfProg(p0)) }), line: 0 } : { ok: true, error: '', line: 0 };
  if (out.ok) Doc.dispatch([O.set(['micro'], list.slice(0, before).map((p, k) => k === i ? Object.assign({}, made, { name: p0.name }) : p))], { label: S88L10n.t('ui-design-spl-label') });
  if (Doc.history.length > h0) { Doc.collapse(h0, 'SPL'); if (!out.ok) { Doc.undo(); Doc.future.pop(); } }
  Object.assign(U.design, keep, { prog: i, sel: '', wire: null });
  return out;
};
/** the graph a rack view shows: an open room's rack, else the design's (a voice's, on RACK) @returns {MicroGraph | null} */
const rackGraph = () => { const room = U.page === 'studios' && U.room.id && A.roomRack ? A.roomRack() : null; if (room) return room;
  const p = A.designProg(M.song); return p && p.graph && U.design.view === 1 && soundTool() ? p.graph : null; };
const rackShown = () => !!rackGraph();
C.defs('global', [
  // the same patch as a rack, as the board, or as text (a view: nothing in the song changes)
  // the rack's view (a view: nothing in the song changes), for a big cabinet: zoomed, fitted whole, or scrolled to a
  // module found by name. The rack drawn next makes the move
  // the colourway the rack wears (49.12): one its SPL declared, kept with the rack
  { id: 'design.rackLook', args: { value: 'str' }, copyKeys: 'l', noIcon: 'a choice', tip: (c, a) => a.value ? S88L10n.t('command-design-rack-look-tip', { value: String(String(a.value).toUpperCase()) }) : S88L10n.t('command-design-rack-look-tip-2'),
    on: (c, a) => A.rackLook(rackGraph()).name === String(a.value || '').toUpperCase(),
    when: (c, a) => { const g = rackGraph(); return !!g && (g.looks || []).some(l => l.name === String(a.value || '').toUpperCase()); }, whyNot: () => rackShown() ? S88L10n.t('command-design-rack-look-why-1') : S88L10n.t('command-design-rack-look-why-2'),
    gen: (c, r) => { const ls = rackGraph()?.looks || []; return ls.length ? { value: ls[rnd(r, ls.length)].name } : null; },
    run: (c, a) => editGraph(c, g => { g.look = String(a.value).toUpperCase(); }) },
  // the text edited (SPL view): kept as typed until APPLY makes the design from it
  { id: 'design.textDraft', args: { value: 'str' }, copyKeys: 'lt', noIcon: 'typed', when: okText, gen: c => ({ value: A.designText(A.designProg(c.s)) }),
    run: (c, a) => { A.designBuffer(A.designProg(c.s)); U.design.text = String(a.value).slice(0, 20000); } },
  { id: 'design.text', args: { value: 'str?', only: 'bool?' }, copyKeys: 'lt', icon: 'check', when: okText, whyNot: c => okProg(c) ? NO_PATCH : S88L10n.t('command-design-text-why-1'),
    gen: c => ({ value: A.designText(A.designProg(c.s)) }),
    run: async (c, a) => {
      const program = A.designProg(c.s), d = A.designBuffer(program);
      const src = a.value != null ? String(a.value) : d.text ?? A.designText(program);
      const before = d.text, r = await A.designFromText(src,!!a.only);
      if (editing === program && d.text === before) {
        d.text = r.ok ? null : src;
      } else if (r.ok && program && drafts.get(program) === before) drafts.delete(program);
      Host.say(r.ok ? S88L10n.t('ui-design-applied-notice') : (r.line ? 'LINE ' + r.line + ': ' : '') + r.error);
      return null;
    } },
  { id: 'design.textRevert', args: {}, copyKeys: 'lt', icon: 'undo', when: hasDraft, needs: c => hasDraft(c) || !okText(c) ? null : ['design.textDraft', { value: A.designText(A.designProg(c.s)) }], whyNot: () => S88L10n.t('command-design-text-revert-why-1'), gen: () => ({}),
    run: c => { const d = A.designBuffer(A.designProg(c.s)); d.text = null; } },
  // the patch as the SPL that makes it, put in SCRIPT to read, keep or change
  { id: 'design.script', args: {}, copyKeys: 'lt', icon: 'shText', when: okText, whyNot: c => okProg(c) ? NO_PATCH : S88L10n.t('command-design-script-why-1'),
    gen: () => ({}), run: c => { const p = A.designProg(c.s); U.spl.src = A.designText(p).slice(0, 20000); U.spl.err = ''; U.spl.out = []; U.spl.name = ''; U.design.tool = TOOLS.findIndex(t => t.name === 'SCRIPT'); Host.say(S88L10n.t('ui-design-value-in-script-notice', { value: String(p ? p.name : S88L10n.t('ui-design-the-patch-notice')) })); } },
]);
function D_(/** @type {{ about: string }} */ t) { const s = t.about.toLowerCase(); return s.charAt(0).toUpperCase() + s.slice(1); }

// the program's listing for the page (S88Micro.listing), and what each node of the graph is
// Saved programs may carry a price from an earlier chip revision.
A.designCost = p => p.px?.length ? PX.cost(p) : p.cost || 0;
})();
