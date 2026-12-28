// The panels a scripted studio asks for by name (ui/spl/libraries/sdk.spl: fifths, chord_lane, sound_stage ...), drawn from
// the open song. S88SdkPanels.draw(node, song) is HTML, or '' for a panel nobody has drawn: the studio leaves it out.
// A chord's button carries data-sdk-chord, its MIDI notes; a place in the song is an ordinary link.
(function (root) {
'use strict';
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const FLAT = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'], COLS = ['#E52521', '#F07C00', '#D4A000', '#00A859', '#0099CC', '#1D5BFF', '#7B2CBF', '#D91E85'];
const said = t => root.S88MusicLabels.sentence(String(t));
const MINOR = /MINOR|DORIAN|PHRYG|AEOL|LOCR/i;
const hear = (notes, label, body, cls = '', style = '') => `<button type="button" class="${cls}" data-sdk-chord="${notes.join(',')}" aria-label="Hear ${esc(label)}" style="${style}">${body}</button>`;
/** a chord's letters after its root, from the notes it has */
const kind = t => { const has = n => t.some(x => ((x % 12) + 12) % 12 === n), low = has(3) && !has(4), third = has(3) || has(4); return (low ? (has(6) && !has(7) ? '°' : 'm') : has(8) && !has(7) && has(4) ? '+' : '') + (has(11) ? 'M7' : has(10) ? '7' : has(9) && has(7) ? '6' : '') + (!third ? (has(5) ? 'sus4' : has(2) ? 'sus2' : '5') : ''); };
/** the chords of a progression: [{deg, name, notes, beats}], each voiced near the one before */
function chordsOf(song, n) {
  const M = root.S88, p = (song.progs || [])[n || 0]; let near = []; if (!p || !M || !M.spellChord) return [];
  return (p.chords || []).map((c, i) => { let notes = []; try { notes = M.spellChord(c, near, 48, song.key, song.scale, song) || []; } catch (e) { /* a chord the model cannot spell */ } near = notes; const pcs = M.chordPcs(c, song.key, song.scale);
    return { i, deg: c.deg || c.root || '', name: pcs ? FLAT[((pcs.root % 12) + 12) % 12] + kind(pcs.tones || []) : '', beats: c.beats || 4, notes }; });
}
const sectionsOf = song => (song.sections || []).map((s, i) => ({ i, bars: (s.bars || 4) * (s.repeat || 1), name: said(s.name || ((song.scenes || []).find(x => x.id === s.scene) || {}).name || 'Section ' + (i + 1)) }));

const DRAW = {
  fifths(node, song) { // the keys a fifth apart; the song's own at its place, those beside it nearest in sound
    const home = song.key || 0, minor = MINOR.test(song.scale || ''), at = i => { const a = (i / 12) * 2 * Math.PI - Math.PI / 2; return [50 + 40 * Math.cos(a), 50 + 40 * Math.sin(a)]; };
    return '<div class="sdk-fifths" role="group" aria-label="Circle of fifths">' + Array.from({ length: 12 }, (_, i) => { const pc = (i * 7) % 12, [x, y] = at(i), far = Math.min((i - (home * 7) % 12 + 12) % 12, ((home * 7) % 12 - i + 12) % 12), low = 48 + pc;
      return hear([low, low + (minor ? 3 : 4), low + 7], S88L10n.t('ui-sdk-panels-pc-value-yes-minor-no-major-label', { pc: String(FLAT[pc]), value: (minor) ? 'yes' : 'no', value2: (pc === home) ? 'yes' : 'no' }), FLAT[pc] + (minor ? 'm' : ''), 'sdk-key' + (pc === home ? ' is-home' : far === 1 ? ' is-near' : ''), `left:${x.toFixed(1)}%;top:${y.toFixed(1)}%`); }).join('') + '</div>';
  },
  chord_lane(node, song) { // as wide as they last
    const c = chordsOf(song, node.prog); if (!c.length) return '<p class="k-empty-txt">This song has no chords yet.</p>';
    return '<div class="sdk-lane" role="group" aria-label="The song’s chords">' + c.map(x => hear(x.notes, S88L10n.t('ui-sdk-panels-name-beats-beats-label', { name: String(x.name), beats: String(x.beats) }), `<b>${esc(x.name)}</b><small>${esc(x.deg)}</small>`, 'sdk-chord', `flex-grow:${x.beats}`)).join('') + '</div>';
  },
  chord_voices(node, song) { // each chord's notes as marks, so the voices can be followed across
    const c = chordsOf(song, node.prog), all = c.flatMap(x => x.notes); if (!all.length) return ''; const lo = Math.min(...all) - 1, hi = Math.max(...all) + 1, y = n => 100 - ((n - lo) / (hi - lo)) * 100, w = 100 / c.length;
    return `<svg class="sdk-voices" viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="${esc(c.map(x => x.name + ': ' + x.notes.map(n => FLAT[n % 12]).join(' ')).join('; '))}">` + c.map((x, i) => x.notes.map((n, v) => { const next = c[i + 1] && c[i + 1].notes[v]; return `<path d="M${i * w + 1} ${y(n)}H${(i + 1) * w - 3}" class="is-note"/>` + (next != null ? `<path d="M${(i + 1) * w - 3} ${y(n)}L${(i + 1) * w + 1} ${y(next)}" class="is-step"/>` : ''); }).join('')).join('') + '</svg>';
  },
  chord_editor() { return '<a class="p-btn" href="#/?over=chords/1/1">Open the chords</a>'; },
  actions(node) { return (node.items || []).some(x => x.cmd === 'chord.add') ? DRAW.chord_editor() : ''; },
  sound_stage(node, song) { // across is each track's pan; the louder stand nearer, one behind another, so none hides
    const t = song.tracks || [], rank = t.map((_, i) => i).sort((a, b) => (t[a].level || 0) - (t[b].level || 0));
    return '<div class="sdk-stage" style="height:' + Math.max(120, t.length * 24 + 16) + 'px" role="img" aria-label="' + esc(t.map(x => said(x.name) + (x.pan ? (x.pan < 0 ? ' left ' : ' right ') + Math.abs(x.pan) : ' centre') + ', level ' + Math.round(x.level || 0)).join('; ')) + '">' + rank.map((i, n) => `<span style="left:${Math.max(3, Math.min(97, 50 + (t[i].pan || 0) * .47)).toFixed(1)}%;top:${n * 24 + 14}px;--col:${COLS[i % 8]}"${t[i].mute ? ' class="is-mute"' : ''}><i></i><b>${esc(said(t[i].name))}</b></span>`).join('') + '<em>L</em><em>R</em></div>';
  },
  song_form(node, song) { const s = sectionsOf(song); return '<nav class="sdk-form" aria-label="Sections">' + s.map(x => `<a href="#/?section=${x.i + 1}" style="flex-grow:${x.bars};--col:${COLS[x.i % 8]}" title="${esc(x.name)}, ${x.bars} bars"><b>${esc(x.name)}</b><small>${x.bars}</small></a>`).join('') + '</nav>'; },
  note_editor(node, song) { // the pattern the track is on, and the way to change it
    const n = Number(node.track) || 0, t = (song.tracks || [])[n], p = t && (t.patterns || [])[t.cur || 0]; if (!t) return ''; const ns = (p && p.notes) || [], len = (p && p.len) || 16, lo = Math.min(...ns.map(x => x.n)) - 1, hi = Math.max(...ns.map(x => x.n)) + 1;
    const sec = Math.max(0, (song.sections || []).findIndex(q => { const sc = (song.scenes || []).find(x => x.id === q.scene); return sc && sc.pats && sc.pats[n] >= 0; }));
    return `<a class="sdk-notes" href="#/?over=notes/${sec + 1}/${n + 1}/${(t.cur || 0) + 1}" aria-label="Open the notes of ${esc(said(t.name))}">` + (ns.length ? `<svg viewBox="0 0 ${len} 100" preserveAspectRatio="none" aria-hidden="true">${ns.map(x => `<rect x="${x.s}" y="${(96 - ((x.n - lo) / Math.max(1, hi - lo)) * 92).toFixed(1)}" width="${Math.max(.5, x.l - .2)}" height="4"/>`).join('')}</svg>` : '') + `<span>${esc(said(t.name))}: ${ns.length ? 'open the notes' : 'write the first notes'}</span></a>`;
  },
  video() { return '<a class="p-btn" href="#/video">Open the video</a>'; },
  text(node) { return '<p class="k-empty-txt">' + (node.lines || []).map(esc).join('<br>') + '</p>'; },
};
root.S88SdkPanels = { has: k => !!DRAW[k], draw: (node, song) => (DRAW[node.kind] ? DRAW[node.kind](node, song || {}) : ''), chordsOf, keyName: pc => FLAT[((pc % 12) + 12) % 12] };
})(window);
