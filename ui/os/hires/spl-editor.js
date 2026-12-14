// Shared field adapter for the desktop and touch displays. Language rules
// live in app/spl-editor.js. S88Text owns selection and undo.
(function () {
'use strict';
const A = window.S88App, U = window.S88State.U, V = window.S88V, C = window.S88C;
const K = window.S88K, TX = window.S88Text, Host = window.S88Host;
const inks = /** @type {Colour[]} */ (['ink', 'mQl', 'amberDk', 'mGl', 'g7', 'mB', 'mBl', 'mRl']);
const fields = {
  script: { id: 'sp.src', cmd: 'spl.text', max: 20000 },
  design: { id: 'dz.text', cmd: 'design.textDraft', max: 20000 },
  genre: { id: 'dg.code', cmd: 'design.genre.code', max: 8000 }
};
const find = { seek: 0, at: 0, path: '' };
V.splFindOpts = { get: () => U.spl.find, set: v => { C.exec('spl.find', { value: v }); }, upper: false, max: 60, font: 'ui', cmd: 'spl.find', tip: 'Find', allowEmpty: true, placeholder: 'FIND' };

/** @param {SplEditorMode} mode @param {KeyInfo} e @param {KitEdit} ed */
function key(mode, e, ed) {
  const cmd = e.metaKey || e.ctrlKey, k = String(e.key || '');
  if (cmd && mode === 'script' && k.toLowerCase() === 'f') {
    K.commitEdit(); K.startEdit('sp.find', V.splFindOpts);
    TX.selectAll(/** @type {KitEdit} */ (K.edit)); return true;
  }
  if (cmd && mode === 'script' && k.toLowerCase() === 'g') {
    K.commitEdit(); C.exec('spl.find', { value: U.spl.find }); return true;
  }
  if (cmd && mode === 'design' && k === 'Enter') {
    K.commitEdit(); C.exec('design.text', {}); return true;
  }
  if (k !== 'Tab' && (k !== 'Enter' || cmd)) return false;
  const [a, b] = TX.range(ed);
  const change = A.splChange(ed.value, a, b, k, !!e.shiftKey, mode);
  if (!TX.replaceRange(ed, change.from, change.to, change.text, change.select)) {
    Host.say('This edit would exceed ' + TX.max(ed) + ' characters');
  } else if (change.list?.length) {
    Host.say(change.list.slice(0, 12).join('  ') + (change.list.length > 12 ? '  ...' : ''));
  }
  return true;
}

/** @param {TextOpts} opts */
function findNext(opts) {
  if (find.path !== U.spl.name) { find.path = U.spl.name; find.at = 0; delete K.scrolls['sp.src:text']; }
  if (find.seek === U.spl.seek) return;
  find.seek = U.spl.seek;
  if (!U.spl.find) return;
  if (K.edit?.id !== 'sp.src') {
    K.commitEdit(); K.startEdit('sp.src', opts);
    TX.goTo(/** @type {KitEdit} */ (K.edit), find.at);
  }
  const ed = /** @type {KitEdit} */ (K.edit), source = ed.value.toLowerCase(), want = U.spl.find.toLowerCase();
  let i = source.indexOf(want, TX.range(ed)[1]);
  if (i < 0) i = source.indexOf(want);
  if (i < 0) { Host.say('Not found'); return; }
  find.at = i + want.length;
  TX.select(ed, i, find.at);
}

V.splField = (mode, saved, previous, preview) => {
  const { id, cmd, max } = fields[mode];
  const src = K.edit?.id === id ? K.edit.value : saved;
  const parsed = A.splInspect(src, mode), current = src === saved;
  const face = preview?.(src, parsed);
  // The status text and gutter must always refer to the same revision.
  const issue = !parsed.ok ? parsed : face?.error ? face : current ? previous : undefined;
  const error = issue?.error || '', line = error ? issue?.line || 0 : 0;
  const runtimeError=parsed.ok && current && !!previous?.error;
  const hint=!runtimeError && mode==='script' && K.edit?.id===id ? A.splCallHint(src,K.edit.caret,mode) : '';
  const message = (line ? 'LINE ' + line + ': ' : '') + error;
  /** @type {Record<number,Colour>} */
  const marks={};
  if (line && !hint) marks[line]='rec';
  else if (mode!=='genre' && parsed.ok) {
    const hit=K.drag?.h.id || K.hover?.id || '';
    const knob=/^sp\.(design|effect)\.(\d+)(?:\.|$)/.exec(hit);
    if (knob && (knob[1]==='design')===(mode==='design')) {
      const read=A.effectPlan(src), k=Number(knob[2]);
      if (read?.knobLines[k]) {
        marks[read.knobLines[k]]='mCh';
        for (const n of read.knobUses[k]) marks[n]='mYh';
      }
    }
  }
  /** @type {TextOpts} */
  const opts = {
    cmd, max, multi: true, upper: false, allowEmpty: true, font: 'ui', tip: C.tipOf(cmd, {}),
    title: mode === 'script' ? U.spl.name || 'SPL' : 'SPL',
    get: () => saved, set: value => {
      // The user can commit the last keystroke before the next draw.
      if (mode==='script' && A.testSound.loop) A.scriptAudition(value);
      C.exec(cmd, { value });
    },
    code: {
      kinds: window.S88Spl.paint, inks, marks,
      hint:(value,caret)=>value===saved && previous?.error ? '' : A.splCallHint(value,caret,mode),
      inspect: value => {
        const check = A.splInspect(value, mode);
        if (check.ok && value===saved && previous?.error) return {ok:false,line:previous.line,error:previous.error};
        return { ok: check.ok, line: check.line, error: check.error?.replace(/^NO (NAME|FUNCTION) \w+\. /, '') };
      }
    },
    onKey: (e, ed) => key(mode, e, ed)
  };
  return { src, parsed, current, message, hint, goToLine(n) {
    if (K.edit?.id !== id) {
      K.commitEdit();
      K.startEdit(id, {...opts, get:()=>src});
    }
    const lines = src.split('\n'), text = lines[n-1];
    if (text === undefined) return;
    const start = lines.slice(0,n-1).reduce((sum,s)=>sum+s.length+1,0);
    TX.goTo(/** @type {KitEdit} */ (K.edit),start + text.length - text.trimStart().length);
  }, draw(x, y, w, h) {
    if (mode === 'script') findNext(opts);
    K.textArea(id, x, y, w, h, opts);
  } };
};
/** @type {{ parsed: ReturnType<S88SplApi['parse']>, program: MicroProg, face: ReturnType<S88AppApi['designDraft']> } | null} */
let analysis = null;
V.designField = (p, saved) => {
  const d = A.designBuffer(p);
  const field = V.splField('design',d.text ?? saved,{error:d.terr,line:d.tline},(src,parsed)=>{
    if (src === saved || !['VOICE','MUSIC EFFECT','VIDEO EFFECT'].includes(p.tool || '')) return null;
    if (analysis?.parsed !== parsed || analysis.program !== p) {
      const face = parsed.ok ? A.designDraft(p,src,parsed.prog || []) : {controls:{},error:'Check the highlighted line.'};
      analysis = {parsed, program:p, face};
    }
    return analysis.face;
  });
  const face = analysis?.program === p && analysis.parsed === field.parsed && field.src !== saved ? analysis.face : null;
  return {field,face};
};
V.scriptField = () => V.splField('script', U.spl.src, { error: U.spl.err, line: U.spl.line });
})();
