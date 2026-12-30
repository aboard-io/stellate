// @ts-check
// Voice and screens between the people in one map, on the direct lines of peer-link.js (docs/ZUI-LIVE.md). It has
// no part in notes, chat or who is here: those are the server's, and go on whatever happens to a line.
//
//   const talk = create({ send: m => live.send(m), change: draw, level: drawLevels });
//   const live = source.connectLive({ '*': talk.hear, ...handlers });
//   talk.talk();   // asks for the microphone, and only then
//
// The microphone and the screen are asked for by a press and never before. Nothing is recorded, and nothing goes
// through the server: it goes from page to page, encrypted by the browser, to those whom the server let in.
// A person hears the others without doing anything, and is not heard until they press Talk.
//
// One tab of a browser has the lines (a lock in the browser says which), or one voice would be heard twice.
// MIT
import * as Link from './peer-link.js';

/** @typedef {import('./index.js').Mic} Mic */
/** @typedef {import('./index.js').Voice} Voice */
/** @typedef {import('./index.js').TalkState} TalkState */
/** Why there are no voices now, or '' when there may be. @typedef {TalkState['why']} Why */
/** @typedef {import('./peer-link.js').LinkOpts} LinkOpts */
/** @typedef {import('./peer-link.js').Said} Said */
/** The page, or what stands for one in a test.
 * @typedef {{ S88?: {mic: { acquire(owner: object, media: Partial<MediaDevices>, speech: boolean): Promise<MediaStream | null>, release(owner: object): void }}, navigator?: { mediaDevices?: Partial<MediaDevices>, locks?: LockManager }, isSecureContext?: boolean, crypto?: Crypto,
 *   RTCPeerConnection?: typeof RTCPeerConnection, location?: Location, MediaStream: typeof MediaStream, Audio: typeof Audio,
 *   AudioContext?: typeof AudioContext, webkitAudioContext?: typeof AudioContext, CropTarget?: unknown,
 *   addEventListener: typeof addEventListener, removeEventListener: typeof removeEventListener }} Root */
/** A line that can carry sound. screen: what they show. wants: they listen. player: what plays their voice.
 * @typedef {{ peer: string, who: string, audio: RTCRtpTransceiver, video: RTCRtpTransceiver, say: (msg: Said) => void,
 *   mic: Said['mic'], screen: MediaStream | null, wants: boolean, speaking: boolean, lastLoud: number,
 *   player: HTMLAudioElement | null }} Line */
/** @typedef {{
 *   send: LinkOpts['send'],
 *   change?: () => void,
 *   level?: () => void,
 *   refused?: LinkOpts['refused'],
 *   missed?: LinkOpts['missed'],
 *   root?: Root,
 *   limits?: LinkOpts['limits']
 * }} TalkOpts */

/** The most tabs that talk at once: each sends to every other, so a seventh would cost all of them. */
const MOST = 6;
/** How loud speech is, of 1, and how long after it one is still said to be talking: words have gaps in them. */
const LOUD = 0.012;
const HOLD_MS = 1200;
const LOOK_MS = 150;
/** How long two may take to find a way to each other before it is said that there is none. */
const FAR_MS = 15000;
/** A picture of a screen is sent again to each of the others, so it is kept to what a home line can carry. */
const SCREEN = { width: { max: 1920 }, height: { max: 1200 }, frameRate: { max: 15 } };
const SCREEN_BITS = 2500000;

/** What kind of error the browser gave. @param {unknown} err */
const nameOf = err => (typeof err === 'object' && err && 'name' in err ? err.name : '');

/** @param {TalkOpts} opts */
function create(opts) {
  /** @type {Root} */ const w = opts.root || globalThis;
  const owner = {};
  const media = w.navigator && w.navigator.mediaDevices;
  const change = () => { if (opts.change) opts.change(); };

  /** @type {ReturnType<typeof Link.create> | null} */ let link = null;
  let who = '';
  /** @type {Extract<import('./peer-link.js').ServerWord, { type: 'hello' }> | null} */ let greeting = null;
  let joined = false;
  /** @type {Why} */ let why = w.isSecureContext === false ? 'insecure'
    : !w.RTCPeerConnection || !w.crypto || !w.crypto.subtle ? 'browser' : 'connecting';
  const never = why === 'insecure' || why === 'browser';
  let closed = false;

  /** @type {Mic} */ let mic = 'off';
  /** @type {MediaStream | null} */ let voice = null;
  /** @type {'' | 'asking' | 'screen' | 'tab'} */ let sharing = '';
  /** @type {MediaStream | null} */ let shown = null;
  /** Counts the times one began or left: an answer of the browser to an older press is not taken. */
  let turn = 0;
  let shareTurn = 0;
  let speaking = false;
  let lastLoud = 0;
  /** @type {(() => number) | null} */ let ownLevel = null;
  /** @type {(() => void) | null} */ let endMeter = null;
  /** This person left, and does not hear the others either until there is a new conversation. */
  let apart = false;
  let blocked = false;
  /** What went wrong with the last press, by name; the words are the view's. */
  let problem = '';

  /** @type {Map<string, Line>} the lines that can carry sound, by tab */ const lines = new Map();
  /** @type {Map<string, number>} since when a tab was here with no line to it */ const waiting = new Map();
  /** @type {ReturnType<typeof setInterval> | 0} */ let looking = 0;
  /** @type {ReturnType<typeof setTimeout> | 0} */ let farTimer = 0;

  // ---------------------------------------------------------------- one tab of this browser

  /** @type {(() => void) | null} */ let letGo = null;
  /** @type {AbortController | null} */ let queue = null;

  /** @param {'try' | 'wait' | 'take'} how */
  function hold(how) {
    const locks = w.navigator?.locks;
    if (!locks) {
      begin();
      return;
    }
    if (queue) {
      queue.abort();
      queue = null;
    }
    let mine = false;
    /** @type {LockOptions} */ const ask = how === 'try' ? { ifAvailable: true } : how === 'take' ? { steal: true } : {};
    if (how === 'wait') {
      queue = new AbortController();
      ask.signal = queue.signal;
    }
    locks.request('atlas-talk|' + (w.location ? w.location.pathname : '') + '|' + who, ask, got => {
      if (closed) {
        return undefined;
      }
      if (!got) {
        why = 'elsewhere';
        change();
        hold('wait');
        return undefined;
      }
      mine = true;
      queue = null;
      begin();
      return new Promise((/** @type {(v: undefined) => void} */ ok) => { letGo = () => ok(undefined); });
    }).catch(() => {
      // (a press on Talk in another tab took it: this one is quiet from now on)
      if (mine && !closed) {
        end();
        why = 'elsewhere';
        change();
        hold('wait');
      }
    });
  }

  function begin() {
    const mine = link = Link.create({
      send: opts.send,
      most: MOST,
      limits: opts.limits,
      iceServers: greeting?.ice || [],
      media: { open: lineOpen, heard, gone: lineGone },
      state: linkState,
      refused: opts.refused,
      missed: opts.missed,
    });
    why = 'connecting';
    mine.hear(greeting);
    change();
  }

  /** Give up the lines, and with them the microphone and the screen. */
  function end() {
    quiet();
    if (link) {
      link.close();
    }
    link = null;
    joined = false;
    letGo = null;
    lines.forEach((_, peer) => lineGone(peer));
    waiting.clear();
  }

  /** Every message from the server, as connectLive has it. @param {unknown} said */
  function hear(said) {
    if (closed || never || !said) {
      return;
    }
    const msg = /** @type {import('./peer-link.js').ServerWord} */ (said);
    if (msg.type === 'hello') {
      const first = !greeting;
      greeting = msg;
      who = msg.who || '';
      if (!who) {
        why = 'unable';
        change();
        return;
      }
      if (first) {
        hold('try');
        return;
      }
    }
    if (link) {
      link.hear(msg);
    }
  }

  /** @param {import('./peer-link.js').LinkStatus & { what: string }} s */
  function linkState(s) {
    if (s.what === 'full' || s.what === 'unable') {
      why = s.what;
    } else if (s.mode === 'server') {
      why = 'full';
    } else if (s.server || s.open.length) {
      joined = true;
      why = '';
    } else {
      // (the server went and nobody is on a line)
      why = 'connecting';
    }
    const now = Date.now();
    for (const peer of s.members) {
      if (peer === s.me || s.open.includes(peer)) {
        waiting.delete(peer);
      } else if (!waiting.has(peer)) {
        waiting.set(peer, now);
      }
    }
    for (const peer of [...waiting.keys()]) {
      if (!s.members.includes(peer)) {
        waiting.delete(peer);
      }
    }
    clearTimeout(farTimer);
    if (waiting.size) {
      farTimer = setTimeout(change, FAR_MS + 50);
    }
    change();
  }

  // ---------------------------------------------------------------- what goes on a line

  /** @param {string} peer @param {Pick<Line, 'audio' | 'video' | 'say'>} given */
  function lineOpen(peer, given) {
    const { audio, video, say } = given;
    /** @type {Line} */ const line = { peer, who: Link.whoOf(peer), audio, video, say, mic: 'off', screen: null, wants: false,
      speaking: false, lastLoud: 0, player: null };
    lines.set(peer, line);
    tell(line);
    change();
  }

  /** @param {string} peer */
  function lineGone(peer) {
    const line = lines.get(peer);
    if (!line) {
      return;
    }
    lines.delete(peer);
    stopPlayer(line);
    settle();
    change();
  }

  /** What this page has on now, and whether it wants to hear. @param {Line} line */
  function tell(line) {
    line.say({ mic: mic === 'asking' ? 'off' : mic, screen: !!shown, hear: !apart });
  }

  /** Put into a line what is to go on it, and take out what is not: nothing is sent to one who does not listen. */
  function fill(/** @type {Line} */ line) {
    // (not to this person's other device: it would come back into the microphone here)
    const sound = voice && line.wants && line.who !== who ? voice.getAudioTracks()[0] ?? null : null;
    const picture = shown && line.wants ? shown.getVideoTracks()[0] ?? null : null;
    const fail = (/** @type {unknown} */ err) => {
      if (lines.get(line.peer) === line) console.warn('talk:', String(err));
    };
    line.audio.sender.replaceTrack(sound).catch(fail);
    line.video.sender.replaceTrack(picture).then(() => {
      if (!picture) {
        return undefined;
      }
      const p = line.video.sender.getParameters();
      const [first] = p.encodings || [];
      if (!first) {
        return undefined;
      }
      first.maxBitrate = SCREEN_BITS;
      return line.video.sender.setParameters(p);
    }).catch(fail);
  }

  function tellAll() {
    for (const line of lines.values()) {
      fill(line);
      tell(line);
    }
  }

  /** What another says of theirs. Only known words are taken from it.
   * @param {string} peer @param {import('./peer-link.js').Raw<Said>} msg */
  function heard(peer, msg) {
    const line = lines.get(peer);
    if (!line) {
      return;
    }
    line.mic = msg.mic === 'on' || msg.mic === 'muted' ? msg.mic : 'off';
    const wants = msg.hear === true;
    if (wants !== line.wants) {
      line.wants = wants;
      fill(line);
    }
    if (msg.screen !== true) {
      line.screen = null;
    } else if (!line.screen) {
      line.screen = new w.MediaStream([line.video.receiver.track]);
    }
    settle();
    change();
  }

  // ---------------------------------------------------------------- hearing

  /** @param {Line} line */
  function stopPlayer(line) {
    if (line.player) {
      line.player.pause();
      line.player.srcObject = null;
      line.player = null;
    }
    line.speaking = false;
  }

  /** Bring what is played, and what is looked at for its loudness, in step with what was said. */
  function settle() {
    let any = mic === 'on';
    let theirs = false;
    for (const line of lines.values()) {
      theirs = theirs || line.mic !== 'off' || !!line.screen;
      const plays = line.mic !== 'off' && !apart && line.who !== who;
      any = any || (plays && line.mic === 'on');
      if (!plays) {
        stopPlayer(line);
      } else if (!line.player) {
        line.player = new w.Audio();
        line.player.srcObject = new w.MediaStream([line.audio.receiver.track]);
        play(line.player);
      }
    }
    // (that conversation is over: the next one is heard again)
    if (apart && !theirs) {
      apart = false;
      lines.forEach(tell);
    }
    if (any && !looking) {
      looking = setInterval(look, LOOK_MS);
    } else if (!any && looking) {
      clearInterval(looking);
      looking = 0;
      look();
    }
    if (![...lines.values()].some(l => l.player)) {
      unblock();
    }
  }

  /** @param {HTMLAudioElement} player */
  function play(player) {
    player.play().catch((/** @type {unknown} */ err) => {
      // (a browser plays nothing before the first press on a page. Any press will do)
      if (nameOf(err) === 'NotAllowedError' && !blocked) {
        blocked = true;
        for (const e of ['pointerup', 'keydown']) w.addEventListener(e, playAll, true);
        change();
      }
    });
  }

  function unblock() {
    if (blocked) {
      blocked = false;
      for (const e of ['pointerup', 'keydown']) w.removeEventListener(e, playAll, true);
    }
  }

  function playAll() {
    unblock();
    for (const line of lines.values()) {
      if (line.player) play(line.player);
    }
    change();
  }

  /** Who is talking now: by how loud what comes from them is, not by what they say of themselves. */
  function look() {
    const now = Date.now();
    let turned = false;
    for (const line of lines.values()) {
      const [from] = line.mic === 'on' && line.player ? line.audio.receiver.getSynchronizationSources() : [];
      if ((from?.audioLevel ?? 0) > LOUD) {
        line.lastLoud = now;
      }
      const is = line.mic === 'on' && !!line.player && now - line.lastLoud < HOLD_MS;
      turned = turned || is !== line.speaking;
      line.speaking = is;
    }
    if (mic === 'on' && ownLevel && ownLevel() > LOUD) {
      lastLoud = now;
    }
    const is = mic === 'on' && now - lastLoud < HOLD_MS;
    turned = turned || is !== speaking;
    speaking = is;
    if (turned && opts.level) {
      opts.level();
    }
  }

  /** How loud this microphone is. @param {MediaStream} stream */
  function meter(stream) {
    const Context = w.AudioContext || w.webkitAudioContext;
    if (!Context) {
      return;
    }
    const context = new Context();
    const node = context.createAnalyser();
    node.fftSize = 512;
    context.createMediaStreamSource(stream).connect(node);
    const data = new Float32Array(node.fftSize);
    ownLevel = () => {
      node.getFloatTimeDomainData(data);
      return Math.sqrt(data.reduce((sum, v) => sum + v * v, 0) / data.length);
    };
    endMeter = () => { context.close().catch(() => {}); ownLevel = endMeter = null; };
  }

  // ---------------------------------------------------------------- what a person does

  /** @param {MediaStream | null} stream */
  function stopTracks(stream) {
    for (const t of stream ? stream.getTracks() : []) {
      t.onended = null;
      t.stop();
    }
  }

  /** Let go of the microphone and the screen, and say so to the others. */
  function quiet() {
    ++turn;
    ++shareTurn;
    if (w.S88) w.S88.mic.release(owner); else stopTracks(voice);
    stopTracks(shown);
    voice = shown = null;
    mic = 'off';
    sharing = '';
    speaking = false;
    if (endMeter) {
      endMeter();
    }
    tellAll();
  }

  /** In a tab without the lines a press brings them here. */
  function comeHere() {
    apart = false;
    problem = '';
    if (why === 'elsewhere') {
      hold('take');
    }
  }

  async function talk() {
    if (mic !== 'off' || never || closed) {
      return;
    }
    comeHere();
    if (!media || !media.getUserMedia) {
      problem = 'no-microphone';
      change();
      return;
    }
    mic = 'asking';
    const mine = ++turn;
    change();
    /** @type {MediaStream} */ let stream;
    try {
      // The standalone Atlas also runs without the music application.
      const granted = w.S88 ? await w.S88.mic.acquire(owner, media, true) :
        await media.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      if (!granted) return;
      stream = granted;
    } catch (err) {
      if (mine === turn) {
        mic = 'off';
        const name = nameOf(err);
        problem = name === 'NotAllowedError' ? 'microphone-refused'
          : name === 'NotReadableError' ? 'microphone-busy' : 'no-microphone';
        change();
      }
      return;
    }
    if (mine !== turn || closed) {
      if (!w.S88) stopTracks(stream);
      return;
    }
    voice = stream;
    mic = 'on';
    const track = /** @type {MediaStreamTrack} */ (stream.getAudioTracks()[0]);
    track.onended = () => {
      quietMic();
      problem = 'microphone-lost';
      change();
    };
    try {
      meter(stream);
    } catch (err) {
      // (it is heard all the same; only that one is talking is not shown here)
      console.warn('talk:', String(err));
    }
    tellAll();
    settle();
    if (link) {
      link.again();
    }
    change();
  }

  function quietMic() {
    ++turn;
    if (w.S88) w.S88.mic.release(owner); else stopTracks(voice);
    voice = null;
    mic = 'off';
    speaking = false;
    if (endMeter) {
      endMeter();
    }
    tellAll();
    settle();
  }

  /** @param {boolean} on */
  function mute(on) {
    if (!voice) {
      return;
    }
    mic = on ? 'muted' : 'on';
    for (const t of voice.getAudioTracks()) t.enabled = !on;
    speaking = false;
    tellAll();
    settle();
    change();
  }

  /** @param {'screen' | 'tab'} what the browser asks which screen; this map's own tab where it can offer that */
  async function share(what) {
    if (sharing || never || closed || !media || !media.getDisplayMedia) {
      return;
    }
    comeHere();
    sharing = 'asking';
    const mine = ++shareTurn;
    change();
    /** @type {MediaStream} */ let stream;
    try {
      stream = await media.getDisplayMedia({
        video: SCREEN,
        audio: false,
        ...(what === 'tab' ? { preferCurrentTab: true } : { selfBrowserSurface: 'include' }),
      });
    } catch (err) {
      if (mine === shareTurn) {
        sharing = '';
        // (closing the browser's list says the same as refusing it, and wants no more words than these)
        problem = nameOf(err) === 'NotAllowedError' ? 'screen-refused' : 'no-screen';
        change();
      }
      return;
    }
    if (mine !== shareTurn || closed) {
      stopTracks(stream);
      return;
    }
    shown = stream;
    sharing = what;
    const track = /** @type {MediaStreamTrack} */ (stream.getVideoTracks()[0]);
    // (words are to be sharp, whatever it costs in smoothness)
    track.contentHint = 'detail';
    track.onended = () => stopSharing();
    tellAll();
    change();
  }

  function stopSharing() {
    ++shareTurn;
    stopTracks(shown);
    shown = null;
    sharing = '';
    tellAll();
    change();
  }

  /** Out of it with one press: the microphone and the screen stop, and so do the others here. */
  function leave() {
    quiet();
    problem = '';
    apart = true;
    settle();
    lines.forEach(tell);
    change();
  }

  /** Hear and see the others, or not. @param {boolean} on */
  function listen(on) {
    apart = !on;
    settle();
    lines.forEach(tell);
    change();
  }

  /** @returns {TalkState} */
  function state() {
    const now = Date.now();
    const far = [...waiting].filter(([, since]) => now - since > FAR_MS).map(([peer]) => Link.whoOf(peer));
    return {
      why,
      mic,
      speaking,
      screen: sharing,
      mine: shown,
      apart,
      blocked,
      problem,
      canShare: !!(media && media.getDisplayMedia),
      // (only a browser that can cut out a part of its own tab offers that tab by itself)
      canShareTab: !!(media && media.getDisplayMedia && w.CropTarget),
      others: [...lines.values()].filter(l => l.mic !== 'off' || l.screen).map(l => ({
        peer: l.peer, who: l.who, mine: l.who === who, mic: l.mic, speaking: l.speaking,
        screen: apart ? null : l.screen,
      })),
      reached: joined ? lines.size : 0,
      far: [...new Set(far)],
    };
  }

  return {
    hear,
    state,
    talk,
    mute,
    share,
    stopSharing,
    leave,
    listen,
    /** Whether the page may close and nothing written is lost. */
    saved: () => !link || link.status().saved,
    close() {
      if (closed) {
        return;
      }
      closed = true;
      const free = letGo;
      if (queue) {
        queue.abort();
      }
      end();
      clearInterval(looking);
      clearTimeout(farTimer);
      unblock();
      if (free) {
        free();
      }
    },
  };
}

export { create, MOST };
