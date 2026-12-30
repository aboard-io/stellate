// THE LYRICS EDITOR (docs/DAW.md): every section of the song with the words that a track sings there, and beside it what becomes of
// more than one note at a time. The words are on the notes and nowhere else (ui/os/app/words.js), so the note editor shows the same
// ones, and what is typed in either is seen in the other. Two cards of the tab Devices. Defines window.S88DawLyrics: a function of
// the page's helpers (g), the track, and the cards' own command (act).
(function () {
'use strict';
const msg = window.S88L10n.t;
const M = window.S88, A = window.S88App, C = window.S88C, P = window.S88Plain, E = window.S88Edits, { h, icon, choice } = P;
const S = () => M.song, W = A.W;
const LANGS = {
  EN: () => msg('voice-lang-en'), LA: () => msg('voice-lang-la'), JA: () => msg('voice-lang-ja'), ES: () => msg('voice-lang-es'),
  KO: () => msg('voice-lang-ko'), FR: () => msg('voice-lang-fr'), DE: () => msg('voice-lang-de'), IT: () => msg('voice-lang-it'),
  PT: () => msg('voice-lang-pt'), IPA: () => msg('voice-lang-ipa'),
};
const HOWS = {
  TOGETHER: () => msg('voice-how-together'), DOUBLE: () => msg('voice-how-double'), ECHO: () => msg('voice-how-echo'), THIRD: () => msg('voice-how-third'),
  TOP: () => msg('voice-how-top'), HUM: () => msg('voice-how-hum'),
};
/** @type {Record<string, () => string>} */
const VOWEL_LABELS = {
  WORDS: () => msg('voice-vowel-words'), AH: () => msg('voice-vowel-ah'), EH: () => msg('voice-vowel-eh'),
  EE: () => msg('voice-vowel-ee'), OH: () => msg('voice-vowel-oh'), OO: () => msg('voice-vowel-oo'),
};
/** @param {string} v */
const vowelWord = v => VOWEL_LABELS[v]?.() || v;
/** the section that is open, by its track; and whether a whole lyric is being put in */
const open = new Map(), whole = new Set();
let typing = 0, pending = null;

window.S88DawLyrics = (g, t, act) => {
/** the section in front, open to type in (words.open) */
W.openLyric = () => {
  const at = g.U.t = A.U.track;
  open.set(at, g.U.k);
  g.U.tab = 'sound'; g.U.shut = false; g.paint();
  requestAnimationFrame(() => document.querySelector(`[data-k="vocal.words.${g.U.k}"]`)?.focus());
};
const tr = S().tracks[t], { nice, secName, secStart } = g;
const button = (k, words, go, more) => h('button', { type: 'button', class: 'pl-b', 'data-k': k, onclick: go, ...more }, words);
const line = (words, more) => h('p', { class: 'ly-say', ...more }, words);

/** a field for words keeps its place while the song changes under it: the page is made again when it is left */
const field = (props, { write, leave }) => {
  const e = h('textarea', { class: 'pl-in words', spellcheck: 'false', autocapitalize: 'off', ...props });
  let wait = 0, writing;
  // Pronunciation can finish asynchronously. Keep writes in order and let Hear
  // take the last edit even before the debounce timer or blur.
  const now = () => {
    clearTimeout(wait); wait = 0;
    const value = e.value;
    return writing = Promise.resolve(writing).then(() => write(value));
  };
  const flush = () => wait ? now() : writing;
  e.addEventListener('focus', () => { P.typing = e; });
  e.addEventListener('input', () => { pending = flush; clearTimeout(wait); wait = setTimeout(now, 350); });
  e.addEventListener('blur', async () => {
    await flush();
    if (pending === flush) pending = null;
    if (P.typing === e) P.typing = null;
    e.dispatchEvent(new Event('typed'));
    g.paint();
  });
  e.addEventListener('keydown', ev => {
    ev.stopPropagation();
    if (ev.key === 'Escape' || (ev.key === 'Enter' && leave)) { ev.preventDefault(); e.blur(); if (ev.key === 'Enter') leave(); }
  });
  return e;
};

// ======================================================================= the sections
const name = k => msg('voice-section-at', { name: secName(k), bar: secStart(k) + 1 });
const listed = ks => new Intl.ListFormat(document.documentElement.lang || 'en', { type: 'conjunction' }).format(ks.map(name));
/** words as they are read: a syllable that goes on is not divided, and what is held or silent is left out */
const plain = text => text.replace(/(^| )[-_](?= |$)/g, '').replace(/(\S)-(?=\S)/g, '$1').replace(/\s+/g, ' ').trim();
/** what a section has too few or too many of, in a few words */
const short = x => x.left ? msg('voice-words-left', { count: W.split(x.left, W.lang(tr)).length })
  : x.over ? msg(x.silent ? 'voice-notes-silent' : 'voice-notes-hold', { count: x.over }) : '';

function sheet() {
  const all = W.sections(S(), t), rows = new Map(), show = open.get(t);
  /** what is said of each row, after the words of one of them have changed */
  const told = () => W.sections(S(), t).forEach(x => rows.get(x.k)?.tell(x));
  const go = k => { typing++; open.set(t, k); P.typing = null; g.paint(); requestAnimationFrame(() => {
    const e = document.querySelector(`[data-k="vocal.words.${k}"]`), li = e?.closest('li');
    if (!e) return;
    // (all of the open one is seen, where the list is what scrolls)
    li.parentElement.scrollTop = li.offsetTop;
    e.focus({ preventScroll: true });
    e.setSelectionRange(e.value.length, e.value.length);
  }); };
  const next = k => all.find(x => x.k > k && (x.notes || x.k === k + 1))?.k;
  const row = x => {
    const on = x.k === show, said = h('span', { class: 'ly-words' }), tag = h('small', { class: 'ly-tag' });
    const same = W.sharing(S(), t, x.p).filter(k => k !== x.k);
    const secOwn = S().sections[x.k]?.vowel?.[t] || '', eff = M.vowelAt(S(), t, x.k);
    const vtag = (secOwn || eff !== 'WORDS') && x.notes ? h('span', { class: 'ly-vtag' + (secOwn ? ' own' : '') }, vowelWord(eff)) : null;
    const head = h('button', { type: 'button', class: 'ly-row', 'data-k': 'vocal.sec.' + x.k, 'aria-expanded': String(on), onclick: () => {
      if (on) { open.delete(t); g.paint(); } else go(x.k);
    } }, icon(on ? 'up' : 'down', 12), h('span', { class: 'ly-name' }, h('b', null, secName(x.k)), h('small', null, msg('voice-bar', { bar: secStart(x.k) + 1 }))), said, vtag, tag);
    const more = on ? editor(x, same, told, () => { const k = next(x.k); if (k == null) { open.delete(t); g.paint(); } else go(k); }) : null;
    const tell = now => {
      said.textContent = on ? '' : plain(now.text) || msg(now.notes ? 'voice-no-words' : 'voice-no-notes-here');
      said.classList.toggle('bare', !now.text);
      said.classList.toggle('dim', !!now.text && eff !== 'WORDS');
      tag.textContent = short(now) || (same.length && (same[0] ?? Infinity) < x.k ? msg('voice-same-as', { name: name(same[0]) }) : '');
      tag.classList.toggle('left', !!now.left);
      more?.tell(now);
    };
    rows.set(x.k, { tell });
    tell(x);
    return h('li', { class: on ? 'on' : '' }, head, more);
  };
  /** sections without notes: those of one name that follow each other are one line */
  const alike = x => all.slice(x.k).findIndex(q => q.notes || secName(q.k) !== secName(x.k)), begins = x => !x.k || all[x.k - 1].notes || secName(x.k - 1) !== secName(x.k);
  const bars = x => { const n = alike(x), l = all.slice(x.k, n < 0 ? undefined : x.k + n).map(q => secStart(q.k) + 1); return l.length > 1 ? msg('voice-bars', { bars: l.join(', ') }) : msg('voice-bar', { bar: l[0] }); };
  // (a press on its name takes words, and they get a tune to be sung on)
  const silent = x => h('li', { class: 'ly-rest' }, h('button', { type: 'button', class: 'ly-row', 'data-k': 'vocal.sec.' + x.k, 'aria-expanded': 'false', onclick: () => go(x.k) }, icon('down', 12),
    h('span', { class: 'ly-name' }, h('b', null, secName(x.k)), h('small', null, bars(x))), h('span', { class: 'ly-words bare' }, msg('voice-no-notes-here'))),
    button('vocal.notes.' + x.k, msg('voice-add-notes'), e => x.p >= 0 ? notes(x.k) : g.addHere(e.currentTarget, x.k, t), { class: 'pl-b pl-q' }));
  return h('ol', { class: 'ly-list', 'data-scroll': 'lyrics' + t }, all.map(x => x.notes || x.k === show ? row(x) : begins(x) && silent(x)));
}
const notes = k => { g.U.k = k; g.U.t = t; g.U.tab = 'notes'; g.paint(); };

/** one section open: its words, what is wrong with them, and who else sings them */
function editor(x, same, told, leave) {
  // (one step to take back, for as long as the section is open: the card is made again under it)
  const id = `words${typing}.${t}.${x.k}`, state = h('div', { class: 'ly-state', role: 'status' });
  const write = async (text, more) => {
    const clean = text.replace(/\s+/g, ' ').trim();
    if (fresh() && clean) {
      const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
      act('words.tune', { k: x.k, text, syl: await Promise.all(lines.map(l => W.splitNow(l, W.lang(tr)))) }, id);
    } else act('words.section', { k: x.k, text: clean, syl: clean ? await W.splitNow(clean, W.lang(tr)) : [], ...more }, id);
    told();
  };
  /** it has no notes yet, or only the tune that was made for its words */
  const fresh = () => { const c = { s: S(), t, tr: S().tracks[t] }, now = W.sections(c.s, t)[x.k]; return !now.notes || W.tuned(c, x.k); };
  const eff = M.vowelAt(S(), t, x.k), secOwn = S().sections[x.k]?.vowel?.[t] || '', trV = W.vowel(tr);
  const area = field({ rows: 2, class: 'pl-in words' + (eff !== 'WORDS' ? ' dim' : ''), 'data-k': 'vocal.words.' + x.k, 'aria-label': msg('voice-words-of', { name: name(x.k) }), placeholder: msg('voice-type-words'), maxlength: 2000 }, { write, leave });
  area.value = x.text;
  // (a press here must not take the focus first: the page would be made again under it)
  const keep = { onmousedown: e => e.preventDefault() };
  const secPick = h('div', { class: 'ly-vowel ly-secvowel', role: 'radiogroup', 'aria-label': msg('voice-sing-section') },
    h('span', { class: 'ly-vlabel' }, msg('voice-sing-section')),
    W.VOWELS.map(v => h('button', { type: 'button', role: 'radio', class: 'pl-b', 'data-k': 'vocal.secvowel.' + x.k + '.' + v,
      'aria-checked': String(v === eff), ...keep, onclick: () => {
        const want = v === trV ? '' : v;
        if (want !== secOwn) { P.typing = null; area.blur(); act('section.vowel', { k: x.k, t, value: want }); g.paint(); }
      } }, vowelWord(v))),
    secOwn && h('small', { class: 'ly-vnote' }, msg('voice-sing-own')));
  const vowelNote = secOwn && eff !== 'WORDS' && x.text ? line(msg('voice-vowel-kept', { vowel: vowelWord(eff) }), { class: 'ly-say ly-vkept' })
    : secOwn === 'WORDS' ? line(msg('voice-vowel-words-here'), { class: 'ly-say ly-vkept' }) : null;
  const tell = now => state.replaceChildren(...[
    now.notes > 0 && line(now.text ? msg('voice-notes-have-words', { count: now.notes, words: now.notes - now.over }) : msg('voice-notes-wait', { count: now.notes })),
    now.over > 0 && h('div', { class: 'ly-over' }, h('span', null, msg('voice-the-rest', { count: now.over })),
      choice(msg('voice-the-rest', { count: now.over }), [[false, msg('voice-hold')], [true, msg('voice-silent')]], now.silent, v => write(area.value, { silent: v }))),
    now.left && line([h('b', null, msg('voice-left-over')), ' ', plain(now.left)], { class: 'ly-say left' }),
    now.notes > 0 && fresh() && button('vocal.tune', [icon('again', 14), msg('voice-another-tune')], () => { if (act('words.tune', { k: x.k })) g.paint(); }, keep),
    now.left && now.over > 0 && button('vocal.again', msg('voice-put-on-notes'), () => write(area.value), keep),
  ].filter(Boolean));
  const own = same.length > 0 && h('div', { class: 'ly-same' }, line(msg('voice-same-notes', { names: listed(same) })),
    button('vocal.own', msg('voice-own-words'), () => { if (act('cell.copyNotes', { k: x.k, t, open: false })) { g.say(msg('voice-own-words-now', { name: name(x.k) })); g.paint(); } }, { title: msg('voice-own-words-about'), disabled: !C.can('cell.copyNotes', { k: x.k, t, open: false }) }));
  const e = h('div', { class: 'ly-open' }, secPick, vowelNote, own, area, state, button('vocal.show', msg('voice-show-notes'), () => notes(x.k), { class: 'pl-b pl-q' }));
  e.tell = tell;
  return e;
}

/** a whole lyric at once, a verse a section */
function verses() {
  const area = h('textarea', { class: 'pl-in words', rows: 7, 'data-k': 'vocal.lyric', 'aria-label': msg('voice-whole-lyric'), placeholder: msg('voice-whole-lyric-example'), maxlength: 8000 });
  area.addEventListener('keydown', ev => ev.stopPropagation());
  area.addEventListener('focus', () => { P.typing = area; });
  const done = () => { whole.delete(t); P.typing = null; area.dispatchEvent(new Event('typed')); g.paint(); };
  const put = async () => {
    const list = W.verses(area.value);
    if (!list.length) return done();
    const syl = await Promise.all(list.map(v => W.splitNow(v, W.lang(tr))));
    if (!await act('words.flow', { text: area.value, syl })) return;
    g.say(msg('voice-verses-put', { count: list.length }));
    done();
  };
  return h('div', { class: 'ly-whole' }, line(msg('voice-whole-lyric-about')), area,
    h('div', { class: 'ly-do' }, button('vocal.cancel', msg('voice-cancel'), done, { class: 'pl-b pl-q' }), button('vocal.apply', msg('voice-put-in'), put)));
}

/** Offer a retry for each missing card, including a mixed group's second line. */
function whoSings() {
  const ids = M.trackSingers(tr), state = ['missing', 'loading'].find(q => ids.some(id => M.singerCards[id]?.state === q));
  if (!state) return null;
  const who = ids.filter(id => M.singerCards[id]?.state === state), load = window.S88Web?.loadSinger;
  return h('p', { class: 'v-her', role: 'status', 'data-k': 'vocal.her' }, msg(state === 'loading' ? 'voice-singer-loading' : 'voice-singer-missing'),
    state === 'missing' && load && button('vocal.load', msg('voice-singer-load'), async () => { for (const id of who) await load(id); }, { class: 'pl-b pl-q' }));
}

function language() {
  const now = W.lang(tr);
  return h('select', { class: 'pl-pick', 'data-k': 'vocal.lang', 'aria-label': msg('voice-singing-lang'), title: msg('voice-singing-lang'), onchange: e => { act('track.lang', { value: W.LANGS[e.target.selectedIndex] || 'EN' }); g.paint(); } },
    W.LANGS.map(code => h('option', { value: code, selected: code === now }, LANGS[code]?.() || code)));
}

function vowelBar() {
  const now = W.vowel(tr), hasWords = W.sections(S(), t).some(x => x.text);
  return h('div', { class: 'ly-vwrap' },
    h('div', { class: 'ly-vowel', role: 'radiogroup', 'aria-label': msg('voice-sing-as') },
      h('span', { class: 'ly-vlabel' }, msg('voice-sing-as')),
      W.VOWELS.map(v => h('button', { type: 'button', role: 'radio', class: 'pl-b', 'data-k': 'vocal.vowel.' + v,
        'aria-checked': String(v === now), onclick: () => {
          if (v !== now) { act('track.vowel', { value: v }); g.paint(); }
        } }, vowelWord(v)))),
    now !== 'WORDS' && hasWords && line(msg('voice-vowel-kept', { vowel: vowelWord(now) }), { class: 'ly-say ly-vkept' }));
}

const lyrics = () => ({
  id: 'lyrics' + t, first: 1, name: msg('voice-lyrics'), icon: window.S88SynthIcons.of(tr).id, cls: 'lyr', actsW: 296,
  acts: [language(), !whole.has(t) && button('vocal.whole', msg('voice-whole-lyric'), () => { whole.add(t); g.paint(); requestAnimationFrame(() => document.querySelector('[data-k="vocal.lyric"]')?.focus()); })],
  sections: [{ w: [4, 5, 6], fits: true, body: () => h('div', { class: 'ly' }, whoSings(), !whole.has(t) && vowelBar(), whole.has(t) ? verses() : sheet()) }],
});

// ======================================================================= more than one note at a time
const BEATS = [0.5, 1, 1.5, 2, 3, 4, 8];
/** what the choice has to set, and what it does, in a sentence */
function about(how) {
  const m = tr.manyVoices || {}, set = more => act('words.voices', { how, ...more }) && g.paint(), f = W.second(S(), t), second = f >= 0 ? nice(S().tracks[f].name) : '';
  if (how === 'DOUBLE') return [line(msg('voice-double-about')), choice(msg('voice-second-singer'), [['SAME', msg('voice-same-note')], ['OCTAVE', msg('voice-an-octave')]], m.apart || 'SAME', v => set({ apart: v }))];
  if (how === 'ECHO') {
    const now = m.beats ?? 2, all = [...new Set([...BEATS, now])].sort((a, b) => a - b), lost = W.echoLoses(tr);
    return [line(msg('voice-echo-about', { name: second })), line(msg('voice-later-by')),
      h('div', { class: 'vp-pick', role: 'group', 'aria-label': msg('voice-later-by') }, all.map(b =>
        button('vocal.beats.' + b, String(b), () => set({ beats: b }), {
          'aria-pressed': String(b === now), 'aria-label': msg('voice-beats', { count: b }), title: msg('voice-beats', { count: b })
        }))),
      lost > 0 && line(msg('voice-echo-loses', { count: lost }))];
  }
  if (how === 'THIRD') return [line(msg('voice-third-about', { name: second })), choice(msg('voice-a-third'), [['ABOVE', msg('voice-above')], ['BELOW', msg('voice-below')]], m.third || 'BELOW', v => set({ third: v }))];
  if (how === 'HUM') return [line(msg('voice-hum-about', { name: second })), choice(msg('voice-hum-on'), [['OO', msg('voice-hum-oo')], ['AH', msg('voice-hum-ah')]], m.hum || 'OO', v => set({ hum: v }))];
  return [line(msg(how === 'TOP' ? 'voice-top-about' : 'voice-together-about'))];
}
const voices = () => {
  const now = W.how(tr);
  const pick = how => { if (!C.can('words.voices', { how })) return g.say(C.whyNot('words.voices', { how })); act('words.voices', { how }); g.paint(); };
  const second = () => { const at = t + 1; if (!act('words.track')) return; g.U.t = A.U.track = at; g.paint(); };
  return { id: 'lyrics.voices' + t, icon: 'voice', first: 1, name: msg('voice-more-than-one'), cls: 'lyr', sections: [{ w: [3, 3, 4], fits: true, body: () => h('div', { class: 'ly-many' },
    h('div', { class: 'ly-hows', role: 'radiogroup', 'aria-label': msg('voice-more-than-one') }, W.HOWS.map(how => h('button', { type: 'button', role: 'radio', class: 'pl-b', 'data-k': 'vocal.how.' + how, 'aria-checked': String(how === now), onclick: () => pick(how) }, HOWS[how]()))),
    h('div', { class: 'ly-about' }, about(now), h('div', { class: 'ly-two' }, line(msg('voice-two-tracks')), button('vocal.second', msg('voice-make-second'), second)))) }] };
};

/** a track that follows another has no words of its own to write */
const follower = () => {
  const lead = S().tracks[tr.voiceOf];
  return { id: 'lyrics' + t, first: 1, name: msg('voice-lyrics'), icon: window.S88SynthIcons.of(tr).id, cls: 'lyr', sections: [{ w: [3, 3, 4], fits: true, body: () => h('div', { class: 'ly' },
    whoSings(), line(msg('voice-follows', { name: nice(lead.name) })), button('vocal.lead', msg('voice-go-to', { name: nice(lead.name) }), () => { g.U.t = A.U.track = tr.voiceOf; g.paint(); })) }] };
};
if (!W.sings(tr)) return [];
return (tr.voiceOf ?? -1) >= 0 && S().tracks[tr.voiceOf] ? [follower()] : [voices(), lyrics()]; // (each goes in front of the one before it)
};
window.S88DawLyrics.section = t => open.get(t);
window.S88DawLyrics.flush = () => pending?.();
})();
