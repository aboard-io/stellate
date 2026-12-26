// WHAT THE STUDIO'S PAGE TELLS OF ITSELF TO WHO COMMENTS ON IT (ui/feedback.js): the screen in front and its name, the song that is
// open, and the way back to an address. Defines window.S88SurfaceFeedback.
(function (W) {
'use strict';
const msg = W.S88L10n.t, Places = W.S88SurfacePlaces, Names = W.S88FeedbackNames;

W.S88SurfaceFeedback = g => {
  const surface = () => W.S88Surface, nav = () => W.S88App.nav;
  /** the editor that is in front, with its track; the room; the map; the song; or the page one starts at */
  function screen() {
    if (W.S88Start.open) return { id: 'start', name: msg('feedback-front') };
    const { at, name, view } = nav().where(), t = Places.meaning(at)?.t, track = t == null ? null : W.S88.song.tracks[t];
    if (at === 'all' || !at) return { id: 'all', name: /map/.test(view) ? msg('app-map') : msg('app-song') };
    return { id: at, name: track ? g.nice(track.name) + ', ' + name : name || msg('app-song') };
  }
  /** what a thing's name starts with: the track or the room it is in, or the part of the page */
  function around(el) {
    if (W.S88Start.open) return '';
    let region = null;
    for (let e = el; e; e = Names.above(e)) if (e.matches?.('.za-f')) region = e;
    if (!region) return '';
    const { in: place } = region.dataset;
    if (place === 'bar') return '';
    // (on a phone an editor has the whole page: it is said by its track, as everywhere)
    if (place === 'side' || place === 'main' && !Places.meaning(nav().where().at)) return region.getAttribute('aria-label') || '';
    return screen().name.split(', ')[0];
  }
  /** the thing at a point of the Studio's own map, which the shell knows */
  function there(el, x, y) {
    const map = el.closest('.za-map'), whole = map?.closest('.za');
    if (!whole) return '';
    const a = whole.getBoundingClientRect(), b = el.getBoundingClientRect(), px = x + b.left - a.left, py = y + b.top - a.top;
    const thing = surface().app.shown().filter(s => px >= s.x && px <= s.x + s.w && py >= s.y && py <= s.y + s.h).at(-1)?.thing;
    // (what is in a track has the name of it before its own)
    const track = W.S88.song.tracks[/^t(\d+)\./.exec(thing?.id)?.[1]];
    return [track && g.nice(track.name), thing?.name].filter(Boolean).join(', ');
  }
  function song() {
    const now = W.S88.song;
    if (!now) return null;
    const about = { id: String(now.id || ''), name: g.nice(now.name) };
    // (the recordings in a song are not in its script, only their names, as in a song that is saved so)
    const spl = W.S88SongSpl.write(now);
    return { ...about, ...(spl.length <= W.S88FeedbackNotes.MOST.song ? { spl } : {}) };
  }
  async function go(note) {
    if (note.screen?.id === 'start') return W.S88Start.show();
    if (W.S88Start.open) W.S88Start.hide();
    const { hash, pathname } = new URL(note.page, location.href);
    if (pathname !== location.pathname) return void location.assign(pathname + hash);
    if (!hash) return void nav().song();
    if (location.hash === hash || !surface().arrive(hash.slice(1))) return;
    history.pushState(null, '', hash);
  }
  W.S88Feedback.use({
    screen, around, there, song, go, say: g.say,
    openSong: src => { if (g.openSong(W.S88SongSpl.build(src))) g.leave(); },
  });
  W.S88App.feedback = W.S88Feedback; // (for the commands: ui/os/app/feedback.js)
};
})(window);
