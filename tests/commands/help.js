// HELP, the machine's manual (roadmap 11; ui/os/app/help.js, ui/os/hires/pages/v-help.js, ui/manual): every command a
// person can run is explained in one chapter's area, so the manual cannot fall behind the machine; each chapter is
// well formed (its words within their lengths, plain ASCII); the HELP page draws every chapter cleanly (the lints);
// F1 over a control opens the manual at it, lit, and BACK returns; the icon glossary is every icon there is; and each
// tutorial, played step by step, makes its song.
'use strict';
module.exports = (H, assert) => {
  const { M, K, V, U, L } = H, C = window.S88C, A = window.S88App;
  const T = {};
  const lints = what => { K.lint.clear(); K.cmdless.clear(); K.tipless.clear(); H.frames(1); K.overlaps.clear(); K.bounds.clear(); H.frames(1);
    assert.deepStrictEqual([[...K.lint.keys()], [...K.cmdless], [...K.tipless], [...K.overlapCheck()], [...K.boundsCheck()]], [[], [], [], [], []], 'the lints hold on ' + what); };
  const ready = async () => { await A.help.load(); H.frames(1); };

  T['help: checked notes reject impossible SPL targets before opening a guide'] = () => {
    const sample=A.help.tuts.find(t=>t.key==='rock').steps.find(s=>s.part?.check==='notes').try.notes;
    const src=(check,notes)=>'tutorial("Check")\nwatch("note.add","Try.",{part:{k:0,t:2,check:"'+check+'"},try:{notes:'+JSON.stringify(notes)+'}})';
    for(const [check,notes] of [['notes',[]],['notes',[sample[0],sample[0]]],['beats',sample],['other',sample],
        ['notes',[{...sample[0],l:0}]],['notes',[{...sample[0],n:128}]],['beats',[{...sample[0],s:1}]]]) {
      const bad=A.splInspect(src(check,notes));
      assert(!bad.ok && bad.line===2,bad.error);
    }
    assert(A.splInspect(src('notes',sample)).ok);
  };
  T['help: The Return validates one-based step ranges in SPL'] = () => {
    const src=range=>'tutorial("When")\nwatch("note.add","Draw.",{part:{k:0,t:2,range:'+range+'}})';
    for(const invalid of ['[0,1]','[1]','[4,2]','[1,257]','[1,2.5]','"early"']) {
      const check=A.splInspect(src(invalid));
      assert(!check.ok && check.line===2 && /range/.test(check.error),invalid);
    }
    assert(!A.splInspect(src('[1,4]').replace('note.add','track.select')).ok);
    assert(A.splInspect(src('[1,1]')).ok);
  };
  return T;
};
