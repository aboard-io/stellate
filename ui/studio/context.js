// What SPL is given to draw the page: the song in short, and everything beside it.

import { clamp, Doc, E, H, isPlaying, M, mod, SPL } from './base.js';
import {
  bandState, chordLoop, effectiveRowView, getTrackSoundState, live, presetCache, ui, voxLyricDrafts, wbRuntime,
} from './state.js';
import { AUTO_PARAMS, BUILT_IN_TUNINGS } from './tables.js';
import { saveStatus } from './save.js';
import { chordLetters } from './chords.js';
import { neLyrFlowDraft } from './lyrics.js';
import { flatDeckOps, getTrackOpsState, noteOnsetsForSection } from './row-ops.js';
import { activePatchFor, loadPresetsFor } from './sound.js';
import { N9_LFO_SRCS } from './mod-matrix.js';
import { getOrCreateTfState, tfMemory, tfRuntime } from './transforms.js';
import { buildGenrePickerOptions } from './picker.js';
import { loadCustomGenres, unifiedLibRuntime } from './library.js';
import { getWbItems, wbBuildMacroScript } from './workbench.js';
import { ensureVideoProject, getSolidLibCatalog } from './video.js';
import { vizRuntime } from './visuals.js';

export function buildSongSnapshot(s) {
  const defMix = M.MIX_DEFAULTS ? M.MIX_DEFAULTS() : { gain: 0, monoBass: 1, monoHz: 120, comp: 1, glue: 30, tape: 20, limiter: 1, ceiling: -1, bits: 16, dither: 1 };
  const defEq = M.EQ_DEFAULTS ? M.EQ_DEFAULTS() : { on: 1, low: 64, lowF: 64, mid: 64, midF: 55, midQ: 51, high: 64, highF: 90, cut: 0 };
  const rawMix = Object.assign({}, defMix, s.mix || {});
  const masterEq = Object.assign({}, defEq, (s.mix && s.mix.eq) || {});
  return {
    key: s.key || 0,
    scale: s.scale || 'MAJOR',
    bpm: s.bpm || 120,
    master: s.master != null ? s.master : 85,
    machine: { expanded: clamp(Math.round((s.machine && s.machine.expanded) || 0), 0, 2) },
    mix: {
      gain: rawMix.gain != null ? rawMix.gain : 0,
      monoBass: !!rawMix.monoBass,
      monoHz: rawMix.monoHz != null ? rawMix.monoHz : 120,
      comp: !!rawMix.comp,
      glue: rawMix.glue != null ? rawMix.glue : 30,
      tape: rawMix.tape != null ? rawMix.tape : 20,
      limiter: !!rawMix.limiter,
      ceiling: rawMix.ceiling != null ? rawMix.ceiling : -1,
      bits: rawMix.bits != null ? rawMix.bits : 16,
      dither: !!rawMix.dither,
      eq: {
        on: masterEq.on !== 0 && masterEq.on !== false,
        low: masterEq.low != null ? masterEq.low : 64,
        lowF: masterEq.lowF != null ? masterEq.lowF : 64,
        mid: masterEq.mid != null ? masterEq.mid : 64,
        midF: masterEq.midF != null ? masterEq.midF : 55,
        midQ: masterEq.midQ != null ? masterEq.midQ : 51,
        high: masterEq.high != null ? masterEq.high : 64,
        highF: masterEq.highF != null ? masterEq.highF : 90,
        cut: masterEq.cut != null ? masterEq.cut : 0,
      },
    },
    fx: [0, 1, 2].map(fi => {
      const f = (s.fx && s.fx[fi]) || {};
      return {
        type: f.type || 'OFF',
        ret: f.ret != null ? f.ret : 70,
        feed: f.feed != null ? f.feed : 0,
        sync: !!(f.sync),
        div: f.div != null ? f.div : 3,
        p: Array.isArray(f.p) ? f.p.slice(0, 4) : [50, 50, 50, 50],
      };
    }),
    groups: (Array.isArray(s.groups) ? s.groups.slice(0, 4) : []).map((g, gi) => ({
      name: (g && g.name) || ('SUB ' + (gi + 1)),
      level: g && g.level != null ? g.level : 80,
      pan: g && g.pan != null ? g.pan : 0,
      out: g && g.out != null ? clamp(Math.round(g.out), 0, 4) : 0,
      fbLoop: g && g.fbLoop != null ? clamp(Math.round(g.fbLoop), 0, 100) : 0,
      mute: !!(g && g.mute),
      solo: !!(g && g.solo),
      sends: g && Array.isArray(g.sends) ? [g.sends[0] || 0, g.sends[1] || 0, g.sends[2] || 0] : [0, 0, 0],
      inserts: g && Array.isArray(g.inserts) ? g.inserts.slice(0, 3).map(ins => ({
        type: (ins && ins.type) || 'OFF',
        on: ins ? (ins.on !== 0 && ins.on !== false) : true,
        mix: ins && ins.mix != null ? ins.mix : 100,
        p: ins && Array.isArray(ins.p) ? ins.p.slice(0, 4) : [50, 50, 50, 50],
      })) : [],
    })),
    sections: (s.sections || []).map(sec => ({
      scene: sec.scene,
      bars: sec.bars || 4,
      repeat: sec.repeat || 1,
      transition: sec.transition && sec.transition.mode ? {
        mode: sec.transition.mode,
        length: sec.transition.length || '1 BAR',
        mix: sec.transition.mix != null ? sec.transition.mix : 100,
        amount: sec.transition.amount != null ? sec.transition.amount : 50,
      } : null,
    })),
    automation: (s.automation || []).map(l => ({
      id: l.id || 'a1',
      name: l.name || '',
      on: l.on !== 0 && l.on !== false,
      target: {
        track: l.target ? (l.target.track | 0) : 0,
        param: (l.target && l.target.param) || 'cutoff',
        label: (l.target && l.target.label) || '',
      },
      points: Array.isArray(l.points) ? l.points.map(p => ({
        bar: Number(p.bar) || 0,
        val: clamp(Number(p.val) || 0, 0, 1),
        curve: p.curve || 'linear',
      })) : [],
    })),
    scenes: (s.scenes || []).map(sc => ({
      id: sc.id, name: sc.name || '', color: sc.color || '', prog: sc.prog || '',
      pats: Array.isArray(sc.pats) ? sc.pats.slice() : [],
    })),
    progs: (s.progs || []).map(pr => ({
      id: pr.id, name: pr.name || '',
      chords: (pr.chords || []).map(ch => ({
        deg: ch.deg || '', root: ch.root || '', q: ch.q || 'MAJ',
        inv: ch.inv || 0, beats: ch.beats || 4,
        label: H && H.name ? H.name(ch, s) : (ch.deg || ch.root || 'I'),
        letters: chordLetters(ch, s),
      })),
    })),
    tracks: (s.tracks || []).map(tr => {
      const teq = Object.assign({}, defEq, tr.eq || {});
      const insList = Array.isArray(tr.inserts)
        ? tr.inserts
        : (tr.insert && tr.insert.type && tr.insert.type !== 'OFF' ? [tr.insert] : []);
      return {
        name: tr.name || '',
        mode: tr.mode || 0,
        mute: !!tr.mute,
        solo: !!tr.solo,
        level: tr.level != null ? tr.level : 80,
        pan: tr.pan != null ? tr.pan : 0,
        width: tr.width != null ? tr.width : 100,
        phase: !!tr.phase,
        out: tr.out != null ? clamp(Math.round(tr.out), 0, 4) : 0,
        sends: Array.isArray(tr.sends) ? [tr.sends[0] || 0, tr.sends[1] || 0, tr.sends[2] || 0] : [0, 0, 0],
        eq: {
          on: teq.on !== 0 && teq.on !== false,
          low: teq.low != null ? teq.low : 64,
          lowF: teq.lowF != null ? teq.lowF : 64,
          mid: teq.mid != null ? teq.mid : 64,
          midF: teq.midF != null ? teq.midF : 55,
          midQ: teq.midQ != null ? teq.midQ : 51,
          high: teq.high != null ? teq.high : 64,
          highF: teq.highF != null ? teq.highF : 90,
          cut: teq.cut != null ? teq.cut : 0,
        },
        inserts: insList.slice(0, 3).map(ins => ({
          type: (ins && ins.type) || 'OFF',
          on: ins ? (ins.on !== 0 && ins.on !== false) : true,
          mix: ins && ins.mix != null ? ins.mix : 100,
          mode: ins && ins.mode != null ? ins.mode : 0,
          p: ins && Array.isArray(ins.p) ? ins.p.slice(0, 4) : [50, 50, 50, 50],
        })),
        follow: tr.follow || 'DEGREE',
        patch_name: (tr.patch && tr.patch.name) || '',
        patch: tr.patch ? {
          mod: Array.isArray(tr.patch.mod)
            ? tr.patch.mod.filter(r => r && r.amt && r.dst && r.dst !== 'OFF').map(r => ({ src: r.src || 0, dst: r.dst, amt: r.amt }))
            : [],
        } : null,
        kit_len: (tr.kit && tr.kit.length) || 8,
        patterns: (tr.patterns || []).map(p => ({
          name: (p && p.name) || '',
          len: (p && p.len) || 16,
          notes: (p && p.notes) ? p.notes.map(n => ({
            s: n.s, n: n.n, l: n.l || 1,
            v: n.v != null ? n.v : 100,
            p: n.p != null ? n.p : 100,
            o: n.o != null ? n.o : 0,
            r: n.r != null ? n.r : 1,
            rv: n.rv != null ? n.rv : 64,
            a: n.a ? 1 : 0,
            g: n.g ? 1 : 0,
            w: n.w || '',
            ph: n.ph || '',
            cl: n.cl != null ? n.cl : -1,
          })) : [],
          subs: Array.isArray(p && p.subs) ? p.subs.map(u => ({
            s: u.s | 0,
            len: Math.max(1, u.len | 0),
            lo: u.lo | 0,
            hi: u.hi | 0,
            sel: u.sel | 0,
            vars: Array.isArray(u.vars) ? u.vars.map(v => ({
              rep: Math.max(1, v && v.rep != null ? v.rep : 1),
              count: Array.isArray(v && v.notes) ? v.notes.length : 0,
            })) : [{ rep: 1, count: 0 }],
          })) : [],
        })),
      };
    }),
  };
}

export function buildHostContext(s) {
  const keyNames = H.rootNames ? H.rootNames(s) : H.ROOTS;
  const curKey = s.key || 0;
  const curScale = s.scale || 'MAJOR';
  const scaleSteps = (M.SCALES && M.SCALES[curScale]) || [0, 2, 4, 5, 7, 9, 11];
  const scaleNotesStr = scaleSteps.map(d => keyNames[mod(curKey + d, 12)]).join(' ');
  const splSt = SPL.stats();

  const ctx = {
    playing: isPlaying(),
    can_undo: !!(Doc.canUndo && Doc.canUndo()),
    can_redo: !!(Doc.canRedo && Doc.canRedo()),
    key_names: keyNames,
    scale_names: M.SCALE_NAMES || ['MAJOR', 'MINOR'],
    scale_steps: scaleSteps,
    scale_notes_str: scaleNotesStr,
    spl_lib_count: splSt.loadedLibs.length,
    spl_runs: splSt.runs,
    spl_last_steps: splSt.lastRenderSteps || splSt.lastSteps,
    save_status: saveStatus,
    next_pat_name: 'A',
    ne_lyr_flow_draft: neLyrFlowDraft,
    ne_playing_vars: (() => {
      const ed = ui.editor;
      if (!ed || !isPlaying() || ed.pat < 0) return [];
      const tr = s.tracks && s.tracks[ed.track];
      const pat = tr && tr.patterns && tr.patterns[ed.pat];
      if (!pat || !Array.isArray(pat.subs) || !pat.subs.length) return [];
      const ts = (M.trackState && M.trackState[ed.track]) || null;
      const pass = ts && ts.pass != null ? ts.pass : 0;
      return pat.subs.map(u => (E.variantAt ? E.variantAt(u, pass) : 0));
    })(),
    drum_pad_names: [],
    sound_patch: null,
    voice_ui: null,
    voice_types: M.VOICE_TYPES || ['BASS', 'TENOR', 'ALTO', 'SOPRANO', 'ROBOT', 'WHISPER'],
    universal_ml: null,
    gm_families: SPL.meta.gmFamilies || [],
    n9_cores: SPL.meta.n9Cores || [],
    n9_recipes: SPL.meta.n9Recipes || [],
    n9_sound_presets: SPL.meta.n9SoundPresets || [],
    n9_core_voices: SPL.meta.n9CoreVoices || [],
    phys_presets: SPL.meta.physPresets || [],
    drum_circuits: SPL.meta.drumCircuits || [],
    acoustic_drums: SPL.meta.acousticDrums || [],
    wavecubes: (() => {
      const rom = Array.isArray(M.TABLE_ROM) ? M.TABLE_ROM : [];
      return rom.map((tb, idx) => {
        const d = Array.isArray(tb.dims) ? tb.dims : [tb.frames ? tb.frames.length : 1, 1, 1];
        const isCube = (d[1] > 1 || d[2] > 1 || /CUBE/i.test(tb.name || ''));
        return {
          idx,
          name: String(tb.name || ('TABLE ' + idx)),
          cat: String(tb.cat || 'ROM'),
          is_cube: isCube,
          dim_str: d[0] + '×' + d[1] + '×' + d[2],
        };
      });
    })(),
    pcm_samples: (() => {
      if (!Array.isArray(M.samples)) return [];
      const seen = new Set();
      const out = [];
      for (let idx = 0; idx < M.samples.length; idx++) {
        const sp = M.samples[idx];
        const key = (sp && (sp.group || sp.name)) ? String(sp.group || sp.name) : ('SMP ' + idx);
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({
          idx,
          name: key.slice(0, 20),
          cat: (sp && sp.cat) || 'PCM',
        });
      }
      return out;
    })(),
    gm_programs: (SPL.meta.gmNames || []).map((nm, p) => {
      const fam = Math.floor(p / 8);
      const fams = SPL.meta.gmFamilies || [];
      return {
        p,
        fam,
        label: nm,
        cat: fams[fam] || ('Family ' + (fam + 1)),
        sub: 'GM ' + String(p + 1).padStart(3, '0'),
      };
    }),
    presets_loaded: false,
    preset_cats: ['ALL'],
    preset_items: [],
    filter_names: M.FILTERS || ['OFF', 'LP', 'LADDER', 'BP', 'HP'],
    wave_names: M.WAVE_NAMES || {},
    algos: (M.ALGOS || []).map(a => ({ name: a.name, mods: a.mods || [], out: a.out || [], ring: a.ring || [] })),
    op_types: M.OPTYPES || ['OFF', 'OSC', 'FM', 'TABLE', 'PD', 'PLUCK', 'SAMPLE', 'VOICE', 'DRUM'],
    lfo_shapes: M.LFO_SHAPES || ['SINE', 'TRIANGLE', 'SAW UP', 'SQUARE'],
    lfo_divs: M.LFO_DIVS || ['FREE', '1/16', '1/8', '1/4', '1/2', '1 BAR'],
    fx_types: M.FX_TYPES || ['OFF', 'HALL', 'PLATE', 'ROOM', 'ECHO', 'PING-PONG', 'ENSEMBLE'],
    fx_params: M.FX_PARAMS || {},
    fx_sync: M.FX_SYNC || {},
    echo_sync: M.ECHO_SYNC || ['1/16', '1/8 T', '1/8', '1/8 DOT', '1/4 T', '1/4', '1/4 DOT', '1/2', '1 BAR'],
    rate_sync: M.RATE_SYNC || ['4 BARS', '2 BARS', '1 BAR', '1/2', '1/4', '1/8', '1/16', '1/32'],
    fx_param_defs: Object.fromEntries(
      Object.entries(M.FX_PARAM_DEFS || {}).map(([k, arr]) => [
        k,
        (arr || []).slice(0, 4).map(p => ({
          label: p.label || p.id || 'P',
          min: p.min != null ? p.min : 0,
          max: p.max != null ? p.max : 100,
          list: Array.isArray(p.list) ? p.list.slice() : null,
        }))
      ])
    ),
    remix_modes: (M.REMIX_MODES && M.REMIX_MODES.length) ? M.REMIX_MODES : ['STUTTER', 'ROLL', 'TAPE STOP', 'WASH', 'FILTER SWEEP', 'HALF TIME', 'REVERSE'],
    remix_lengths: (M.REMIX_LENGTHS && M.REMIX_LENGTHS.length) ? M.REMIX_LENGTHS : ['1/4 BAR', '1/2 BAR', '1 BAR', '2 BARS'],
    auto_params: AUTO_PARAMS.map(p => ({ id: p.id, label: p.label, cat: p.cat, icon: p.icon, sub: p.cc })),
    track_drum_pads: (s.tracks || []).map(tr => {
      if (!tr || tr.mode !== 3) return [];
      const fallback = ['KICK', 'SNARE', 'HAT', 'OHAT', 'CLAP', 'TOM', 'PERC', 'CYM'];
      return Array.isArray(tr.kit) && tr.kit.length
        ? tr.kit.slice(0, 8).map((k, i) => (k && k.name) || fallback[i])
        : fallback;
    }),
    active_drum_pads: (() => {
      const tr = s.tracks && s.tracks[clamp(ui.active_track || 0, 0, Math.max(0, (s.tracks || []).length - 1))];
      if (tr && tr.mode === 3 && Array.isArray(tr.kit)) {
        return tr.kit.slice(0, 8).map((k, i) => (k && k.name) || ('PAD ' + (i + 1)));
      }
      return ['KICK', 'SNARE', 'CLAP', 'HAT', 'OPEN', 'TOM', 'RIM', 'BELL'];
    })(),
    track_ops_summary: (s.tracks || []).map((tr, ti) => (s.sections || []).map((sec, k) => {
      const badges = [];
      const sc = E.sceneOf(s, k);
      const pIdx = sc && sc.pats ? sc.pats[ti] : -1;
      const pat = pIdx >= 0 && tr.patterns && tr.patterns[pIdx];
      if (pat && Array.isArray(pat.mangles)) {
        for (const mg of pat.mangles) {
          if (mg && mg.on !== 0 && mg.type) badges.push(String(mg.type));
        }
      }
      const mem = tfMemory.get(k + ':' + ti);
      if (mem) {
        for (const op of (mem.ops || [])) {
          if (op && op.op) badges.push(String(op.op).toUpperCase());
        }
        for (const ld of (SPL.meta.lanes || [])) {
          const arr = mem.lanes && mem.lanes[ld.op];
          if (Array.isArray(arr) && arr.some(v => v !== ld.ident)) {
            badges.push(String(ld.name || ld.op).toUpperCase());
          }
        }
      }
      return Array.from(new Set(badges)).slice(0, 4);
    })),
    insert_types: (M.INSERT_TYPES || []).filter(x => x && x.name && x.name !== 'OFF' && x.name !== 'USER').map(x => x.name),
    insert_modes: Object.fromEntries(
      (M.INSERT_TYPES || []).filter(x => x && x.name && Array.isArray(x.modes)).map(x => [x.name, x.modes.slice()])
    ),
    insert_param_defs: Object.fromEntries(
      (M.INSERT_TYPES || []).filter(x => x && x.name).map(x => [
        x.name,
        (x.params || []).slice(0, 4).map(p => ({
          label: p.label || p.id || 'P',
          min: p.min != null ? p.min : 0,
          max: p.max != null ? p.max : 100,
          list: Array.isArray(p.list) ? p.list.slice() : null,
        }))
      ])
    ),
    cof_places: [],
    cof_suggestions: [],
    cof_playing_idx: chordLoop.on && ui.chord_pop && chordLoop.progIdx === ui.chord_pop.prog_idx ? chordLoop.chordIdx : -1,
    cof_loop_on: !!(chordLoop.on && ui.chord_pop && chordLoop.progIdx === ui.chord_pop.prog_idx),
    chord_library: (H.LIBRARY || []).map(x => ({ name: x.name })),
    chord_quals: H.QUALS || ['MAJ', 'MIN', '7', 'MAJ7', 'M7'],
    band_error: bandState.error || '',
    genre_count: 0,
    genre_options: [],
    guide_cands: [],
    pro_prog_options: [],
    pro_bar_chord_labels: ['I', 'I', 'I', 'I'],
    pro_bar1_chord_label: 'I',
    pro_bar1_root: curKey,
    pro_bar1_tones: [0, 4, 7],
    pro_motifs: { bass: [], lead: [], drums: [] },
    pro_drum_pads: ['KICK', 'SNARE', 'CLAP', 'HAT', 'OPEN', 'TOM', 'RIM', 'BELL'],
    pro_sections: [],
    pro_sec_preview: null,
    tf_state: null,
    tf_view: null,
    tf_spl_text: '',

    video_proj: ensureVideoProject(),
    vid_photos: vizRuntime.photos,
    vid_clips: (Array.isArray(vizRuntime.clips) && vizRuntime.clips.length)
      ? vizRuntime.clips
      : ((window.S88VideoEngine && window.S88VideoEngine.BUILTIN_CLIPS) || []),
    vid_solid_folders: (window.S88SolidLib && Array.isArray(window.S88SolidLib.FOLDERS))
      ? window.S88SolidLib.FOLDERS
      : ['CREATURES', 'FOOD', 'VEHICLES', 'PRIMITIVES'],
    vid_solids: getSolidLibCatalog(),
    vid_trans_modes: (window.S88VideoEngine && window.S88VideoEngine.TRANS_MODES) || [],
    bus_track_opts: (s.tracks || []).slice(0, 8).map((t2, i2) => ({
      v: 5 + i2,
      label: 'IN:T' + (i2 + 1) + (t2 && t2.name ? '·' + String(t2.name).slice(0, 3).toUpperCase() : ''),
    })),
    host_cores: (typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 1,
    sab_ready: !!(typeof window !== 'undefined' && window.crossOriginIsolated && typeof SharedArrayBuffer !== 'undefined'),
    lib_index: unifiedLibRuntime.index,
    custom_genres: ui.hub_open && ui.hub_tab==='genres'
      ? loadCustomGenres().map(({name,family,bpm,scale})=>({name,family,bpm,scale})) : [],
    tuning_names: BUILT_IN_TUNINGS.map(t => t.name),
    looper: M.looper || null,
    mic_on: unifiedLibRuntime.micOn,
    dj: {
      a: unifiedLibRuntime.dj.a,
      b: unifiedLibRuntime.dj.b,
      xf: unifiedLibRuntime.dj.xf,
    },
    repl_log: wbRuntime.replLog,
    wb_items: getWbItems(ui.wb_cat || 'ui'),
    wb_code: wbRuntime.code,
    wb_symbols: wbRuntime.symbols,
    wb_msg: wbRuntime.msg,
    wb_err: wbRuntime.err,
    macro_rec: wbRuntime.macroRec,
    macro_steps: wbRuntime.macroSteps,
    macro_script: wbBuildMacroScript(),
    driver: wbRuntime.driver,
    karaoke_line: wbRuntime.karaokeLine,
    karaoke_score: wbRuntime.karaokeScore,
    patchbay_tracks: (s.tracks || []).map((tr2, ti2) => {
      const p2 = tr2 && tr2.mode === 3 && Array.isArray(tr2.kit) && tr2.kit[0] ? tr2.kit[0] : (tr2 && tr2.patch);
      const ops2 = (p2 && Array.isArray(p2.ops)) ? p2.ops : [];
      const op0 = ops2[0];
      const dd0 = op0 && op0.inst && Array.isArray(op0.inst.parts) ? op0.inst.parts.find(pt => pt && pt.kind === 'ddsp') : null;
      const dset = dd0 ? (dd0.set || dd0.params || {}) : {};
      return {
        bus_in: dset.busIn != null ? clamp(Math.round(dset.busIn), 0, 12) : 0,
        bus_fx: dset.busFx >= 0.5 ? 1 : 0,
        vec_on: tr2 && tr2.vecOn ? 1 : 0,
        ops: ops2.slice(0, 4).map((o, oi) => ({
          idx: oi,
          active: !!(o && o.type && o.type !== 'OFF'),
          out: o && o.out != null ? clamp(Math.round(o.out), 0, 4) : 0,
        })),
      };
    }),
  };

  if (ui.editor && s.tracks[ui.editor.track]) {
    const tr = s.tracks[ui.editor.track];
    ctx.next_pat_name = E.nextPatternName(tr);
    if (tr.mode === 3 && Array.isArray(tr.kit)) {
      ctx.drum_pad_names = tr.kit.slice(0, 8).map((k, i) => (k && k.name) || ('PAD ' + (i + 1)));
    }
  }

  ctx.track_sound_data = [];
  const gmNames = SPL.meta.gmNames || [];
  let needPatches = false;
  let needKits = false;
  for (let ti = 0; ti < (s.tracks || []).length; ++ti) {
    if (effectiveRowView(ti) !== 'sound') {
      ctx.track_sound_data.push(null);
      continue;
    }
    const tr = s.tracks[ti];
    const tSt = getTrackSoundState(ti);
    const isDrums = tr.mode === 3;
    const padIdx = isDrums ? clamp(tSt.pad || 0, 0, Math.max(0, (tr.kit ? tr.kit.length : 1) - 1)) : 0;
    tSt.pad = padIdx;
    const patch = activePatchFor(tr, padIdx);
    const gatherTrackLyricInfo = trObj => {
      const pats = Array.isArray(trObj.patterns) ? trObj.patterns : [];
      const order = [];
      const addP = p => { if (p >= 0 && p < pats.length && !order.includes(p)) order.push(p); };
      for (const sec of (s.sections || [])) {
        const sc = s.scenes && s.scenes[sec.scene];
        if (sc && Array.isArray(sc.pats)) addP(sc.pats[ti]);
      }
      addP(trObj.cur || 0);
      for (let pi = 0; pi < pats.length; pi++) addP(pi);
      let onsetCount = 0;
      const words = [];
      for (const pi of order) {
        const p = pats[pi];
        if (!p || !Array.isArray(p.notes) || !p.notes.length) continue;
        const steps = new Set();
        for (const nt of p.notes) {
          if (!nt) continue;
          steps.add(nt.s);
          if (nt.w) words.push(nt.w);
        }
        onsetCount += steps.size;
      }
      return { order, onsetCount, fromNotes: words.join(' ') };
    };
    let voiceUi = null;
    if (!isDrums && patch && Array.isArray(patch.ops)) {
      const vIdx = patch.ops.findIndex(o => o && o.type === 'VOICE');
      if (vIdx >= 0) {
        const vo = patch.ops[vIdx];
        const liInfo = gatherTrackLyricInfo(tr);
        if (voxLyricDrafts[ti] == null) {
          voxLyricDrafts[ti] = tr.lyric || liInfo.fromNotes || '';
        }
        voiceUi = {
          op_idx: vIdx,
          op_letter: 'ABCD'[vIdx] || 'A',
          engine: vo.engine != null ? vo.engine : 3,
          voice_type: vo.voiceType != null ? vo.voiceType : 1,
          style: vo.style != null ? Math.round(vo.style) : 0,
          choir: vo.choir != null ? Math.round(vo.choir) : 1,
          harmony: vo.harmony != null ? Math.round(vo.harmony) : 0,
          lang: tr.lang || 'EN',
          effort: Math.round(vo.effort != null ? vo.effort : 50),
          diction: Math.round(vo.diction != null ? vo.diction : 50),
          breath: Math.round(vo.breath != null ? vo.breath : 10),
          vowel: Math.round(vo.vowel != null ? vo.vowel : 0),
          ring: Math.round(vo.singRing != null ? vo.singRing : 15),
          growl: Math.round(vo.growl != null ? vo.growl : 0),
          vib_rate: Math.round((vo.vibRate != null ? vo.vibRate : 5.5) * 10) / 10,
          legato: Math.round(vo.legato != null ? vo.legato : 50),
          lyric_draft: voxLyricDrafts[ti],
          note_count: liInfo.onsetCount,
        };
      }
    }
    let umlUi = null;
    let physUi = null;
    let sampleUi = null;
    let n9Instances = [];
    const physList = SPL.meta.physPresets || [];
    const drumList = SPL.meta.drumCircuits || [];
    const adrumList = SPL.meta.acousticDrums || [];
    const n9Tags = SPL.meta.n9Cores.map(c => c.tag);
    const labelForProg = p => {
      const physical = physList.find(m => m.prog === (p >= 128 && p <= 130 ? 131 : p));
      if (physical) return physical.name;
      if (p >= 159 && adrumList[p - 159]) return adrumList[p - 159].name;
      if (p >= 147 && drumList[p - 147]) return drumList[p - 147].name;
      return gmNames[p] || ('GM ' + (p + 1));
    };
    const shortTagForOp = o => {
      if (!o || o.type !== 'BUILT' || !o.inst || !Array.isArray(o.inst.parts)) return 'OFF';
      const dp = o.inst.parts.find(pt => pt && pt.kind === 'ddsp');
      if (!dp) return 'OFF';
      const s0 = dp.set || dp.params || {};
      if (s0.pcmA != null && Math.round(s0.pcmA) >= 0) return 'PCM';
      const ca = clamp(Math.round(s0.coreA != null ? s0.coreA : 0), 0, 11);
      const pa = clamp(Math.round(s0.program != null ? s0.program : 0), 0, 182);
      if (ca === 0 && pa >= 159 && pa <= 170) return 'ADRUM';
      if (ca === 0 && pa >= 171 && pa <= 173) return 'EP';
      if (ca === 0 && pa >= 174 && pa <= 176) return 'ORGAN';
      if (ca === 0 && pa >= 177 && pa <= 179) return 'BOW';
      if (ca === 0 && pa >= 180 && pa <= 182) return 'MAL';
      if (ca === 0 && pa >= 147) return 'DRUM';
      if (ca === 0 && pa >= 128) {
        if (pa <= 131) return 'PIANO';
        if (pa <= 137) return 'GTR';
        if (pa <= 142) return 'BRASS';
        return 'SAX';
      }
      return n9Tags[ca] || 'N9';
    };
    const coreVoiceLabel = (ca, pa, matter, drive) => {
      if (ca === 0) return pa >= 128 ? labelForProg(pa).replace(/^Model\s+/i, '') : labelForProg(pa);
      const vList = (SPL.meta.n9CoreVoices || [])[ca] || [];
      if (!vList.length) return n9Tags[ca] || ('CORE ' + ca);
      let best = vList[0];
      let bestD = Infinity;
      for (const vc of vList) {
        const d = Math.abs((matter != null ? matter : 50) - (vc.matter != null ? vc.matter : 50))
          + Math.abs((drive != null ? drive : 50) - (vc.drive != null ? vc.drive : 50))
          + (vc.prog === pa ? -0.5 : 0);
        if (d < bestD) { bestD = d; best = vc; }
      }
      return best ? best.name : (n9Tags[ca] || 'N9');
    };
    const targetOpIdx = isDrums ? 0 : clamp(tSt.op || 0, 0, 3);
    const activeOp = (patch && Array.isArray(patch.ops) && patch.ops[targetOpIdx]) || null;
    const voicesArr = [];
    if (!isDrums && patch && Array.isArray(patch.ops)) {
      for (let oi = 0; oi < 4; ++oi) {
        const io = patch.ops[oi];
        const ddP0 = io && io.type === 'BUILT' && io.inst && Array.isArray(io.inst.parts)
          ? io.inst.parts.find(pt => pt && pt.kind === 'ddsp')
          : null;
        const on = !!ddP0;
        const ps = ddP0 ? (ddP0.set || ddP0.params || {}) : {};
        const pcm0 = ps.pcmA != null ? Math.round(ps.pcmA) : -1;
        const pa0 = clamp(Math.round(ps.program != null ? ps.program : 0), 0, 182);
        const ca0 = clamp(Math.round(ps.coreA != null ? ps.coreA : 0), 0, 11);
        const cubeIdx0 = ps.cubeIdx != null ? Math.max(0, Math.round(ps.cubeIdx)) : 0;
        const cubeName = (ca0 === 11 && Array.isArray(M.TABLE_ROM) && M.TABLE_ROM[cubeIdx0] && M.TABLE_ROM[cubeIdx0].name)
          ? String(M.TABLE_ROM[cubeIdx0].name).slice(0, 14)
          : ('CUBE ' + cubeIdx0);
        const dispCore = pcm0 >= 0 ? 9 : ca0;
        const smpName = pcm0 >= 0 && Array.isArray(M.samples) && M.samples[pcm0] && M.samples[pcm0].name
          ? String(M.samples[pcm0].name).slice(0, 14)
          : ('SMP ' + pcm0);
        const lbl = on
          ? (pcm0 >= 0 ? smpName : (ca0 === 11 ? cubeName : coreVoiceLabel(ca0, pa0, io && io.posY, io && io.posZ)))
          : '—';
        n9Instances.push({
          idx: oi,
          on,
          tag: shortTagForOp(io),
          label: on ? (pcm0 >= 0 ? smpName : (ca0 === 11 ? cubeName : (ca0 === 0 && pa0 >= 128 ? labelForProg(pa0).replace(/^Model\s+/i, '') : shortTagForOp(io)))) : '+ ADD',
          level: Math.round(io && io.level != null ? io.level : 85),
          pan: Math.round(io && io.pan != null ? io.pan : 0),
          ratio: Math.round(io && io.ratio != null ? io.ratio : 3),
          fine: Math.round(io && io.fine != null ? io.fine : 0),
        });
        voicesArr.push({
          idx: oi,
          on: on ? 1 : 0,
          core: dispCore,
          prog: pa0,
          pcm: pcm0,
          pcm_start: ps.pcmStart != null ? Number(ps.pcmStart) : 0,
          pcm_loop: ps.pcmLoop != null ? (ps.pcmLoop >= 0.5 ? 1 : 0) : 1,
          pcm_rev: ps.pcmRev != null ? (ps.pcmRev >= 0.5 ? 1 : 0) : 0,
          label: lbl,
          semi: Math.round(io && io.coarse != null ? io.coarse : 0),
          fine: Math.round(io && io.fine != null ? io.fine : 0),
          fixed: io && io.fixed ? 1 : 0,
          hz: Math.round(io && io.hz != null ? io.hz : 440),
          level: Math.round(io && io.level != null ? io.level : 100),
          pan: Math.round(io && io.pan != null ? io.pan : 0),
          env: (io && io.env) ? io.env : { a: 4, d: 300, s: 80, r: 250 },
        });
      }
    }
    if (isDrums && activeOp && activeOp.type === 'SAMPLE') {
      sampleUi = {
        sample: activeOp.sample != null ? String(activeOp.sample) : '',
        level: Math.round(activeOp.level != null ? activeOp.level : 100),
        pan: Math.round(activeOp.pan != null ? activeOp.pan : 0),
        coarse: Math.round(activeOp.coarse != null ? activeOp.coarse : 0),
        fine: Math.round(activeOp.fine != null ? activeOp.fine : 0),
        start: Math.round(activeOp.start != null ? activeOp.start : 0),
        rev: activeOp.rev ? 1 : 0,
      };
    }
    if (!isDrums && activeOp && (activeOp.type === 'PIANO' || activeOp.type === 'GUITAR' || activeOp.type === 'BRASS' || activeOp.type === 'WIND')) {
      physUi = {
        kind: activeOp.type,
        wave: Math.round(activeOp.wave != null ? activeOp.wave : 0),
        pos: Math.round(activeOp.pos != null ? activeOp.pos : 64),
        posY: Math.round(activeOp.posY != null ? activeOp.posY : 64),
        posZ: Math.round(activeOp.posZ != null ? activeOp.posZ : 64),
        damp: Math.round(activeOp.damp != null ? activeOp.damp : 50),
        snap: Math.round(activeOp.snap != null ? activeOp.snap : 50),
        cons: Math.round(activeOp.cons != null ? activeOp.cons : 60),
        breath: Math.round(activeOp.breath != null ? activeOp.breath : 0),
        detune: Math.round(activeOp.detune != null ? activeOp.detune : 12),
        sub: Math.round(activeOp.sub != null ? activeOp.sub : 0),
      };
    }
    // Resolve active Neural9 instance (melodic ops[opIdx] OR drum pad kit[padIdx].ops[0])
    const umlOp = (activeOp && activeOp.type === 'BUILT' && activeOp.inst && Array.isArray(activeOp.inst.parts)
      && activeOp.inst.parts.some(pt => pt && pt.kind === 'ddsp'))
      ? activeOp
      : ((!isDrums && patch && Array.isArray(patch.ops)) ? patch.ops.find(io => io && io.type === 'BUILT' && io.inst && Array.isArray(io.inst.parts) && io.inst.parts.some(pt => pt && pt.kind === 'ddsp')) : null);
    if (umlOp) {
      const ddPart = umlOp.inst.parts.find(pt => pt && pt.kind === 'ddsp');
      const ddP = ddPart.set || ddPart.params || {};
      const prog = clamp(Math.round(ddP.program != null ? ddP.program : 0), 0, 182);
      const target = clamp(Math.round(ddP.morphTarget != null ? ddP.morphTarget : 56), 0, 182);
      const coreA = clamp(Math.round(ddP.coreA != null ? ddP.coreA : (ddP.chipMode != null ? ddP.chipMode : 0)), 0, 11);
      const coreB = clamp(Math.round(ddP.coreB != null ? ddP.coreB : coreA), 0, 11);
      const actualOpIdx = (patch && Array.isArray(patch.ops)) ? Math.max(0, patch.ops.indexOf(umlOp)) : 0;
      if (!isDrums && tSt.op !== actualOpIdx) { tSt.op = actualOpIdx; tSt.env = actualOpIdx; }
      umlUi = {
        op_idx: isDrums ? 0 : actualOpIdx,
        level: Math.round(umlOp.level != null ? umlOp.level : 100),
        pan: Math.round(umlOp.pan != null ? umlOp.pan : 0),
        ratio: Math.round(umlOp.ratio != null ? umlOp.ratio : 3),
        coarse: Math.round(umlOp.coarse != null ? umlOp.coarse : 0),
        fine: Math.round(umlOp.fine != null ? umlOp.fine : 0),
        fixed: umlOp.fixed ? 1 : 0,
        hz: Math.round(umlOp.hz != null ? umlOp.hz : 440),
        prog,
        target,
        core_a: coreA,
        core_b: coreB,
        couple: clamp(Math.round(ddP.couple != null ? ddP.couple : 0), 0, 4),
        pcm_a: ddP.pcmA != null ? Math.round(ddP.pcmA) : -1,
        pcm_b: ddP.pcmB != null ? Math.round(ddP.pcmB) : -1,
        pcm_start: ddP.pcmStart != null ? Number(ddP.pcmStart) : 0,
        pcm_loop: ddP.pcmLoop != null ? (ddP.pcmLoop >= 0.5 ? 1 : 0) : 1,
        pcm_rev: ddP.pcmRev != null ? (ddP.pcmRev >= 0.5 ? 1 : 0) : 0,
        bus_in: ddP.busIn != null ? clamp(Math.round(ddP.busIn), 0, 12) : 0,
        bus_fx: ddP.busFx != null ? (ddP.busFx >= 0.5 ? 1 : 0) : 0,
        cube_idx: ddP.cubeIdx != null ? Math.round(ddP.cubeIdx) : 0,
        cube_name: (() => {
          const ci = ddP.cubeIdx != null ? Math.max(0, Math.round(ddP.cubeIdx)) : 0;
          const set = Array.isArray(M.TABLE_ROM) ? M.TABLE_ROM[ci] : null;
          return set && set.name ? String(set.name).slice(0, 16) : ('CUBE ' + ci);
        })(),
        cube_dims: (() => {
          const ci = ddP.cubeIdx != null ? Math.max(0, Math.round(ddP.cubeIdx)) : 0;
          const set = Array.isArray(M.TABLE_ROM) ? M.TABLE_ROM[ci] : null;
          if (!set) return '';
          const d = Array.isArray(set.dims) && set.dims.length >= 3 ? set.dims : [Array.isArray(set.frames) ? set.frames.length : 1, 1, 1];
          return d[0] + '×' + d[1] + '×' + d[2];
        })(),
        inst_out: clamp(Math.round(umlOp.out != null ? umlOp.out : 0), 0, 4),
        vec_on: tr.vecOn ? 1 : 0,
        vec_x: tr.vecX != null ? clamp(Math.round(tr.vecX), 0, 100) : 50,
        vec_y: tr.vecY != null ? clamp(Math.round(tr.vecY), 0, 100) : 50,
        vec_orbit: tr.vecOrbit != null ? clamp(Math.round(tr.vecOrbit), 0, 3) : 0,
        prog_name: labelForProg(prog),
        target_name: labelForProg(target),
        morph: Math.round(umlOp.pos != null ? umlOp.pos : 0),
        matter: Math.round(umlOp.posY != null ? umlOp.posY : 0),
        brass: Math.round(umlOp.posZ != null ? umlOp.posZ : 64),
        matter_b: Math.round(umlOp.pw != null ? umlOp.pw : 50),
        drive_b: Math.round(umlOp.fb != null ? umlOp.fb : 50),
        unison: Math.round(umlOp.damp != null ? umlOp.damp : 50),
        strike: Math.round(umlOp.snap != null ? umlOp.snap : 0),
        bright: Math.round(umlOp.cons != null ? umlOp.cons : 58),
        space: Math.round(umlOp.breath != null ? umlOp.breath : 45),
        active_count: isDrums ? 8 : n9Instances.filter(x => x.on).length,
      };
      // Populate voice_ui whenever Neural9 VOX (core 7) is active on Core A or Core B!
      if (!isDrums && (coreA === 7 || coreB === 7)) {
        const liInfoV = gatherTrackLyricInfo(tr);
        if (voxLyricDrafts[ti] == null) {
          voxLyricDrafts[ti] = tr.lyric || liInfoV.fromNotes || '';
        }
        voiceUi = {
          op_idx: actualOpIdx,
          op_letter: 'ABCD'[actualOpIdx] || 'A',
          engine: umlOp.engine != null ? umlOp.engine : 3,
          voice_type: umlOp.voiceType != null ? umlOp.voiceType : 2,
          style: umlOp.style != null ? Math.round(umlOp.style) : 1,
          choir: umlOp.choir != null ? Math.round(umlOp.choir) : 1,
          harmony: umlOp.harmony != null ? Math.round(umlOp.harmony) : 0,
          lang: tr.lang || 'EN',
          effort: Math.round(umlOp.effort != null ? umlOp.effort : 60),
          diction: Math.round(umlOp.diction != null ? umlOp.diction : 72),
          breath: Math.round(umlOp.breath != null ? umlOp.breath : 28),
          vowel: Math.round(umlOp.vowel != null ? umlOp.vowel : 0),
          ring: Math.round(umlOp.singRing != null ? umlOp.singRing : 28),
          growl: Math.round(umlOp.growl != null ? umlOp.growl : 0),
          vib_rate: Math.round((umlOp.vibRate != null ? umlOp.vibRate : 5.5) * 10) / 10,
          legato: Math.round(umlOp.legato != null ? umlOp.legato : 50),
          lyric_draft: voxLyricDrafts[ti],
          note_count: liInfoV.onsetCount,
        };
      }
    }
    const drumPads = isDrums && Array.isArray(tr.kit)
      ? tr.kit.slice(0, 8).map((k, i) => (k && k.name) || ('PAD ' + (i + 1)))
      : [];
    const list = isDrums ? presetCache.kits : presetCache.patches;
    let cats = ['ALL'];
    let items = [];
    if (list) {
      cats = ['ALL'].concat(Array.from(new Set(list.map(x => x.cat || 'OTHER'))));
      if (!cats.includes(tSt.cat)) tSt.cat = 'ALL';
      const filtered = tSt.cat === 'ALL' ? list : list.filter(x => (x.cat || 'OTHER') === tSt.cat);
      items = filtered.map(p => ({ name: p.name || '', cat: p.cat || '' }));
    } else {
      if (isDrums) needKits = true; else needPatches = true;
    }
    const n9MatGrid = Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => ({ mode: 0, amt: 0 })));
    if (patch && Array.isArray(patch.n9Mat)) {
      for (const e of patch.n9Mat) {
        if (Array.isArray(e) && e.length >= 4) {
          const sr = clamp(Math.round(Number(e[0]) || 0), 0, 3);
          const ds = clamp(Math.round(Number(e[1]) || 0), 0, 3);
          if (sr !== ds) {
            n9MatGrid[sr][ds] = {
              mode: clamp(Math.round(Number(e[2]) || 0), 0, 6),
              amt: clamp(Math.round(Number(e[3]) || 0), -100, 100),
            };
          }
        }
      }
    }
    const lfoIdxFromSrc = src => Math.max(0,N9_LFO_SRCS.indexOf(src));
    const findVecMod = dstName => {
      if (!patch || !Array.isArray(patch.mod)) return { lfo: 0, amt: 0 };
      const r = patch.mod.find(x => x && x.dst === dstName && Math.abs(Number(x.amt) || 0) > 0);
      return r ? { lfo: lfoIdxFromSrc(r.src), amt: Math.round(Number(r.amt) || 0) } : { lfo: 0, amt: 0 };
    };
    ctx.track_sound_data.push({
      pad: padIdx,
      op: isDrums ? 0 : (umlUi ? umlUi.op_idx : clamp(tSt.op || 0, 0, 3)),
      env: isDrums ? 0 : clamp(tSt.env != null ? tSt.env : (umlUi ? umlUi.op_idx : 0), 0, 4),
      lfo_sel: clamp(tSt.lfo_sel || 0, 0, 3),
      cat: tSt.cat || 'ALL',
      gm_fam: tSt.gm_fam || 'ALL',
      n9_slot: tSt.n9_slot === 'B' ? 'B' : 'A',
      patch,
      drum_pads: drumPads,
      n9_instances: n9Instances,
      voices: voicesArr,
      n9_mat: n9MatGrid,
      vec_mod_x: findVecMod('VEC X'),
      vec_mod_y: findVecMod('VEC Y'),
      voice_ui: voiceUi,
      universal_ml: umlUi,
      phys_ui: physUi,
      sample_ui: sampleUi,
      pad_level: isDrums && activeOp && activeOp.level != null ? Math.round(activeOp.level) : 100,
      pad_pan: isDrums && activeOp && activeOp.pan != null ? Math.round(activeOp.pan) : 0,
      pad_fine: isDrums && activeOp && activeOp.fine != null ? Math.round(activeOp.fine) : 0,
      presets_loaded: !!list,
      preset_cats: cats,
      preset_items: items,
    });
  }
  if (needPatches) loadPresetsFor(false);
  if (needKits) loadPresetsFor(true);

  ctx.track_ops_data = [];
  for (let ti = 0; ti < (s.tracks || []).length; ++ti) {
    if (effectiveRowView(ti) !== 'ops') {
      ctx.track_ops_data.push(null);
      continue;
    }
    const tr = s.tracks[ti];
    const opsSt = getTrackOpsState(s, ti);
    const bySec = (s.sections || []).map((sec, k) => {
      const sc = E.sceneOf(s, k);
      const pIdx = sc && sc.pats ? sc.pats[ti] : -1;
      const hasPat = pIdx != null && pIdx >= 0 && tr && tr.patterns && !!tr.patterns[pIdx];
      if (!hasPat) return { has_pat: false };
      const tfSt = getOrCreateTfState(s, k, ti);
      return {
        has_pat: true,
        n_bars: tfSt.nBars,
        lanes: tfSt.lanes,
        grids: tfSt.grids || {},
        cycle: tfSt.cycle,
        locked: tfSt.locked,
        fit_on: tfSt.fitOn,
        ops: tfSt.ops,
        note_ts: noteOnsetsForSection(tfSt.baseNotes, tfSt.baseLen, tfSt.nBars),
      };
    });
    const fallbackPads = ['KICK', 'SNARE', 'HAT', 'OHAT', 'CLAP', 'TOM', 'PERC', 'CYM'];
    const drumPads = (tr && tr.mode === 3 && Array.isArray(tr.kit) && tr.kit.length)
      ? tr.kit.slice(0, 8).map((k, i) => (k && k.name) || fallbackPads[i])
      : fallbackPads;
    ctx.track_ops_data.push({
      sec: opsSt.sec,
      comb_voice: opsSt.comb_voice != null ? opsSt.comb_voice : -1,
      drum_pads: drumPads,
      active_layers: opsSt.active_layers.map(ly => ({ key: ly.key, op: ly.op, voice: ly.voice != null ? ly.voice : -1 })),
      by_sec: bySec,
      deck_ops: flatDeckOps(!!(tr && tr.mode === 3)),
    });
  }

  if (ui.chord_pop && s.progs && s.progs[ui.chord_pop.prog_idx]) {
    const pr = s.progs[ui.chord_pop.prog_idx];
    const path = H.pathOf(pr.chords, s);
    ctx.cof_places = path.map(e => ({
      pc: mod(curKey + H.latticePc(e.at[0], e.at[1]), 12),
      z: e.at[2] ? 1 : 0,
    }));
    const sel = ui.chord_pop.sel >= 0 && ui.chord_pop.sel < pr.chords.length ? ui.chord_pop.sel : pr.chords.length - 1;
    ui.chord_pop.sel = sel;
    if (sel >= 0 && pr.chords[sel] && H.suggest) {
      ctx.cof_suggestions = H.suggest(pr.chords[sel], s).slice(0, 4).map(sg => ({ label: chordLetters(sg, s) }));
    }
  }

  if(ui.hub_open && ui.hub_tab==='genres' && M.band)ctx.genre_options=buildGenrePickerOptions(M.band.genres(),'');
  if (ui.guide && bandState.ready && M.band) {
    const allG = M.band.genres();
    ctx.genre_count = allG.length;
    ctx.genre_options = buildGenrePickerOptions(allG, ui.guide.search);
    ctx.guide_cands = (live.guideRuntime ? live.guideRuntime.cands : []).map(c => ({
      label: c.label, sub: c.sub || '', badge: c.badge || '', preview: c.preview,
    }));
  }

  if (ui.pro && live.proRuntime) {
    if (bandState.ready && M.band) {
      const allG = M.band.genres();
      ctx.genre_count = allG.length;
      ctx.genre_options = buildGenrePickerOptions(allG, ui.pro.search);
    }
    ctx.pro_prog_options = (live.proRuntime.progOptions || []).map(o => ({
      label: o.name + (o.text ? ' — ' + o.text : ''),
    }));
    const gs = live.proRuntime.genreSong || s;
    const pr0 = gs.progs && gs.progs[0];
    const chs = (pr0 && pr0.chords) || [];
    const barLabels = [];
    for (let b = 0; b < 4; ++b) {
      const ch = chs.length ? chs[b % chs.length] : null;
      barLabels.push(ch && H && H.name ? H.name(ch, gs) : 'I');
    }
    ctx.pro_bar_chord_labels = barLabels;
    ctx.pro_bar1_chord_label = barLabels[0] || 'I';
    const c0Info = chs[0] ? SPL.chordInfoFor(gs, chs[0]) : null;
    if (c0Info) {
      ctx.pro_bar1_root = c0Info.root;
      ctx.pro_bar1_tones = c0Info.tones;
    }
    const dIdx = live.proRuntime.roleTracks.drums;
    const dTr = dIdx >= 0 && gs.tracks[dIdx];
    if (dTr && Array.isArray(dTr.kit)) {
      ctx.pro_drum_pads = dTr.kit.slice(0, 8).map((k, i) => (k && k.name) || ('PAD ' + (i + 1)));
    }
    ctx.pro_motifs = live.proRuntime.motifs;
    ctx.pro_sections = live.proRuntime.sections;
    ctx.pro_sec_preview = live.proRuntime.secPreview;
  }

  if (ui.tf && s.sections[ui.tf.sec] && s.tracks[ui.tf.track]) {
    const st = getOrCreateTfState(s, ui.tf.sec, ui.tf.track);
    ctx.tf_state = {
      n_bars: st.nBars,
      lanes: st.lanes,
      cycle: st.cycle,
      locked: st.locked,
      fit_on: st.fitOn,
      ops: st.ops,
    };
    ctx.tf_view = tfRuntime.view;
    ctx.tf_spl_text = ui.tf.spl_lib === 'live' ? tfRuntime.splCode : SPL.getLibrarySource(ui.tf.spl_lib);
  }

  return ctx;
}
