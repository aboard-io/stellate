// @ts-check
// The part of the People panel for voices and screens: who is on, and the few buttons of it. What they do is
// talk.js. It is the same on every tab of the panel, so that one can always mute and leave. MIT
/** @typedef {import('./index.js').TalkState} TalkState */
/** @typedef {import('./index.js').Voice} Voice */
/** What it needs of talk.js. @typedef {Pick<ReturnType<typeof import('./talk.js').create>,
 *   'state' | 'talk' | 'mute' | 'share' | 'stopSharing' | 'leave' | 'listen'>} Talk */
/** One in the list, with what is said of a screen. @typedef {Voice & { shares: string }} Shown */
/** @typedef {{ li: HTMLElement, mark: HTMLElement, who: HTMLElement, says: HTMLElement,
 *   view: HTMLButtonElement | null, video: HTMLVideoElement | null }} Row */
/** @typedef {keyof typeof SIGNS} Sign */

const works = ' Notes, chat and who is here work as they are.';
/** Why there are no voices, each with what there still is. */
const WHY = {
  '': '',
  insecure: 'Voice and screens need a secure address (https), or the map opened on its own computer.' + works,
  browser: 'This browser cannot carry voice or screens.' + works,
  unable: 'Your invitation does not include voice and screens.' + works,
  full: 'Six tabs are connected, the most that can talk at once. You are let in when one leaves.' + works,
  elsewhere: 'Voices are on in another tab of this browser. Talk brings them here.',
  connecting: '',
};
const PROBLEM = /** @type {Record<string, string>} */ ({
  'microphone-refused': 'The browser did not allow the microphone. You can still hear the others. ' +
    'To be heard, allow it for this page in the browser’s settings and press Talk again.',
  'microphone-busy': 'Another program has the microphone. You can still hear the others.',
  'no-microphone': 'No microphone was found. You can still hear the others.',
  'microphone-lost': 'The microphone was taken away, so the others no longer hear you.',
  'screen-refused': 'No screen was chosen, so nothing is shared.',
  'no-screen': 'This screen could not be shared. Another window or tab may work.',
});

const SIGNS = {
  mic: 'M12 3a3 3 0 00-3 3v5a3 3 0 006 0V6a3 3 0 00-3-3zM5 11a7 7 0 0014 0M12 18v3',
  muted: 'M9 9v2a3 3 0 005 2M15 11V6a3 3 0 00-6-1M5 11a7 7 0 0011 5.700M19 11a7 7 0 01-.5 2.500M12 18v3M4 3l16 18',
  talking: 'M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4',
  screen: 'M3 5h18v11H3zM9 20h6',
};
/** @param {Sign} name */
function sign(name) {
  const at = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(at, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(at, 'path');
  path.setAttribute('d', SIGNS[name]);
  svg.append(path);
  return svg;
}
/** @template {keyof HTMLElementTagNameMap} T
 * @param {T} tag @param {string} [cls] @param {string} [text] */
function el(tag, cls = '', text = '') {
  const node = document.createElement(tag);
  node.className = cls;
  node.textContent = text;
  return node;
}
/** @param {() => unknown} press */
function button(press) {
  const b = el('button');
  b.type = 'button';
  b.onclick = press;
  return b;
}
/** Say it only when it is new, so that a reader of the screen is not told again. @param {Node} node @param {string} text */
function put(node, text) {
  if (node.textContent !== text) node.textContent = text;
}
/** @param {HTMLElement} node @param {string} text @param {Sign} name */
function label(node, text, name) {
  if (node.dataset['is'] === text + name) return;
  node.dataset['is'] = text + name;
  node.replaceChildren(sign(name), text);
}

/** @param {{ talk: Talk, name: (who: string) => string, say: (text: string) => void }} options */
function create({ talk, name, say }) {
  const strip = el('section', 'pp-talk');
  strip.setAttribute('aria-label', 'Voice and screens');
  const controls = el('div', 'pp-tools');
  const main = button(() => {
    const { mic } = talk.state();
    if (mic === 'on' || mic === 'muted') talk.mute(mic === 'on');
    else talk.talk();
  });
  const share = button(() => talk.state().screen ? talk.stopSharing() : talk.share('screen'));
  const map = button(() => {
    talk.share('tab');
    share.focus();
  });
  const hear = button(() => talk.listen(talk.state().apart));
  const leave = button(() => {
    talk.leave();
    main.focus();
  });
  put(map, 'Share this map');
  put(leave, 'Leave');
  // (any press lets the browser play: talk.js listens for it)
  const wake = button(() => {});
  put(wake, 'Hear them');
  // (voice with voice and screens with screens: when they are not all in one row, each kind has its own)
  const voice = el('div', 'pp-tools');
  const screens = el('div', 'pp-tools');
  voice.append(main, hear, wake, leave);
  screens.append(share, map);
  controls.append(voice, screens);
  const list = el('ul', 'pp-voices');
  const note = el('p', 'pp-why');
  strip.append(controls, list, note);

  // ---- the large picture: a window of its own, over all, that Escape closes
  const large = el('dialog', 'pp-large');
  const title = el('strong');
  const film = el('video');
  const scale = button(() => {
    const on = large.classList.toggle('pp-actual');
    put(scale, on ? 'Fit to window' : 'Actual size');
  });
  const shut = button(() => large.close());
  shut.className = 'pp-close';
  shut.setAttribute('aria-label', 'Close the screen');
  put(shut, '×');
  const bar = el('header');
  bar.append(shut, title, scale);
  const stage = el('div', 'pp-stage');
  stage.tabIndex = 0;
  stage.setAttribute('role', 'group');
  quietly(film);
  stage.append(film);
  large.append(bar, stage);
  large.addEventListener('keydown', e => e.stopPropagation());
  let seen = '';
  large.addEventListener('close', () => {
    film.srcObject = null;
    (rows.get(seen)?.view || main).focus();
    seen = '';
  });
  strip.append(large);

  /** Sound never comes from a picture, and it plays in its place on a phone. @param {HTMLVideoElement} v */
  function quietly(v) {
    v.muted = true;
    v.autoplay = true;
    v.playsInline = true;
    v.disablePictureInPicture = true;
  }
  /** @param {HTMLVideoElement} v @param {MediaStream} stream */
  function show(v, stream) {
    if (v.srcObject === stream) return;
    v.srcObject = stream;
    v.play().catch(() => { /* (another took its place, or it plays at the next press) */ });
  }
  /** @param {string} peer @param {string} words @param {MediaStream} stream */
  function enlarge(peer, words, stream) {
    seen = peer;
    put(title, words);
    stage.setAttribute('aria-label', words);
    large.classList.remove('pp-actual');
    put(scale, 'Actual size');
    show(film, stream);
    large.showModal();
  }

  /** @type {Map<string, Row>} */
  const rows = new Map();
  /** @param {string} peer */
  function row(peer) {
    const li = el('li');
    const mark = el('span', 'pp-sign');
    const who = el('strong');
    const says = el('small');
    li.append(mark, who, says);
    /** @type {Row} */ const r = { li, mark, who, says, view: null, video: null };
    rows.set(peer, r);
    return r;
  }

  /** @param {Shown} v @param {string} called */
  function paint(v, called) {
    const r = rows.get(v.peer) || row(v.peer);
    const on = v.speaking ? 'talking' : v.mic === 'on' ? 'microphone on' : v.mic === 'muted' ? 'muted' : '';
    const words = [on, v.shares,
      v.mine ? 'your other device, not played here' : ''].filter(Boolean).join(', ');
    /** @type {Sign} */ const is = v.speaking ? 'talking' : v.mic === 'off' ? 'screen' : v.mic === 'on' ? 'mic' : 'muted';
    if (r.mark.dataset['is'] !== is) {
      r.mark.dataset['is'] = is;
      r.mark.replaceChildren(sign(is));
    }
    put(r.who, called);
    put(r.says, words);
    if (!v.screen) {
      if (seen && seen === v.peer) large.close();
      if (r.view) r.view.remove();
      r.view = r.video = null;
      return r.li;
    }
    const caption = (called === 'You' ? 'Your' : called + '’s') + ' screen';
    let { view, video } = r;
    if (!view || !video) {
      const film = r.video = video = el('video');
      quietly(film);
      /** @type {HTMLButtonElement} */ const shows = r.view = view = button(() => enlarge(v.peer, shows.dataset['words'] ?? '',
        /** @type {MediaStream} */ (film.srcObject)));
      view.className = 'pp-view';
      view.append(film, el('span', '', 'Enlarge'));
      r.li.append(view);
    }
    view.dataset['words'] = caption;
    view.setAttribute('aria-label', 'Enlarge ' + caption.replace(/^Your/, 'your'));
    show(video, v.screen);
    return r.li;
  }

  /** @param {string[]} names */
  const together = names => names.length < 2 ? names.join('')
    : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];

  /** What is to be said in words, one thing at a time, the most pressing first. @param {TalkState} s */
  function words(s) {
    const isOn = s.mic !== 'off' || !!s.screen;
    if (WHY[s.why]) return WHY[s.why];
    if (s.problem) return PROBLEM[s.problem] || '';
    if (s.blocked) return 'The browser plays no sound before a press on the page.';
    if (!isOn || s.mic === 'asking') return '';
    if (s.why === 'connecting') {
      return 'Not connected yet. Voice and screens need a live connection to the map; notes and chat do not.';
    }
    if (s.far.length) {
      const them = together(s.far.map(name));
      return `No direct connection to ${them}, so you cannot hear or see each other. Notes and chat still work.`;
    }
    if (!s.reached) return 'You are the only one here. Whoever comes will hear you and see what you share.';
    if (!s.canShare) return 'This browser cannot share a screen. You see what the others share.';
    return '';
  }

  /** @type {Map<string, string>} */ let before = new Map();
  /** Tell those who do not see the list who came on, once. @param {TalkState} s */
  function announce(s) {
    /** @type {Map<string, string>} */ const now = new Map();
    for (const v of s.others) {
      const is = (v.mic === 'off' ? '' : 'mic ') + (v.screen ? 'screen' : '');
      const was = before.get(v.peer) || '';
      now.set(v.peer, is);
      if (is.includes('mic') && !was.includes('mic')) say(name(v.who) + ' turned the microphone on.');
      if (is.includes('screen') && !was.includes('screen')) say(name(v.who) + ' is sharing a screen.');
    }
    before = now;
  }

  let said = '';
  function update() {
    const s = talk.state();
    const none = ['insecure', 'browser', 'unable', 'full'].includes(s.why);
    const isOn = s.mic !== 'off' || !!s.screen;
    controls.hidden = none;
    label(main, { off: 'Talk', asking: 'Asking for the microphone', on: 'Mute', muted: 'Unmute' }[s.mic],
      s.mic === 'on' ? 'muted' : 'mic');
    main.classList.toggle('pp-send', s.mic === 'off' || s.mic === 'muted');
    label(share, !s.screen ? 'Share screen' : s.screen === 'asking' ? 'Choosing a screen' : 'Stop sharing', 'screen');
    share.hidden = screens.hidden = !s.canShare;
    map.hidden = !s.canShareTab || !!s.screen;
    hear.hidden = isOn || !s.others.length;
    put(hear, s.apart ? 'Listen' : 'Stop listening');
    wake.hidden = !s.blocked;
    leave.hidden = !isOn;

    /** @type {Shown[]} */ const voices = s.others.map(v => ({ ...v, shares: v.screen ? 'sharing a screen' : '' }));
    if (s.mic === 'on' || s.mic === 'muted' || s.mine) {
      // (the picture of this map would have itself in it, and that one itself again)
      const own = s.screen === 'tab';
      voices.unshift({ peer: '', who: '', mine: false, mic: s.mic, speaking: s.speaking,
        screen: own ? null : s.mine, shares: own ? 'sharing this map' : s.mine ? 'sharing your screen' : '' });
    }
    const nodes = voices.map(v => paint(v, v.peer === '' ? 'You' : name(v.who)));
    for (const [peer, r] of rows) {
      if (voices.some(v => v.peer === peer)) continue;
      if (seen === peer && large.open) large.close();
      r.li.remove();
      rows.delete(peer);
    }
    // (moved only when the order is another: a picture that is moved in the page stops)
    nodes.forEach((n, i) => { if (list.children[i] !== n) list.insertBefore(n, list.children[i] || null); });
    list.hidden = !nodes.length;
    const text = words(s);
    put(note, text);
    note.hidden = !text;
    if (text && text !== said && (isOn || s.problem)) say(text);
    said = text;
    announce(s);
  }

  /** What the People button says of it, so that it is known with the panel closed: a sign, a word, a sentence.
   * @returns {{ sign: Sign, word: string, words: string } | null} */
  function short() {
    const s = talk.state();
    if (s.mic === 'on') return { sign: 'mic', word: 'On', words: 'your microphone is on' };
    if (s.mic === 'muted') return { sign: 'muted', word: 'Muted', words: 'you are muted' };
    if (s.mine) return { sign: 'screen', word: 'Sharing', words: 'you are sharing your screen' };
    const n = s.apart ? 0 : s.others.filter(v => v.mic !== 'off').length;
    if (n) return { sign: 'talking', word: 'Voices', words: n === 1 ? 'one microphone on' : n + ' microphones on' };
    return s.others.some(v => v.screen) ? { sign: 'screen', word: 'Screen', words: 'a screen is shared' } : null;
  }
  return { el: strip, update, short, sign };
}

export { create };
