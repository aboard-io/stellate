// In the sky. The tape decides what happens. Only the time to read is ours.
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;

// Nell first, Bert second. Minutes on the kitchen clock, seconds for the pause.
const pairs = [];
function pair(state, minute, wait, nell, bert, heardBefore) {
  pairs.push({ state, minute, wait, heardBefore,
    get nell() { return nell(); }, get bert() { return bert(); } });
}

pair('KNOCK', 0, 4.5, () => msg('goodnight-knock-0-nell'), () => msg('goodnight-knock-0-bert'));
pair('KNOCK', 1, 5, () => msg('goodnight-knock-1-nell'), () => msg('goodnight-knock-1-bert'));
pair('KNOCK', 4, 6, () => msg('goodnight-knock-4-nell'), () => msg('goodnight-knock-4-bert'));
pair('KNOCK', 15, 5, () => msg('goodnight-knock-15-nell'), () => msg('goodnight-knock-15-bert'));

pair('NEARER', 0, 5, () => msg('goodnight-nearer-0-nell'), () => msg('goodnight-nearer-0-bert'));
pair('NEARER', 1, 4, () => msg('goodnight-nearer-1-nell'), () => msg('goodnight-nearer-1-bert'));
pair('NEARER', 4, 6, () => msg('goodnight-nearer-4-nell'), () => msg('goodnight-nearer-4-bert'));
pair('NEARER', 8, 5, () => msg('goodnight-nearer-8-nell'), () => msg('goodnight-nearer-8-bert'));
pair('NEARER', 20, 7, () => msg('goodnight-nearer-20-nell'), () => msg('goodnight-nearer-20-bert'));

pair('AWAY', 0, 5, () => msg('goodnight-away-0-nell'), () => msg('goodnight-away-0-bert'));
pair('AWAY', 2, 6, () => msg('goodnight-away-2-nell'), () => msg('goodnight-away-2-bert'));
pair('AWAY', 5, 5, () => msg('goodnight-away-5-nell'), () => msg('goodnight-away-5-bert'));
pair('AWAY', 15, 6, () => msg('goodnight-away-15-nell'), () => msg('goodnight-away-15-bert'));
pair('AWAY', 40, 5, () => msg('goodnight-away-40-nell'), () => msg('goodnight-away-40-bert'));

pair('STEPS', 0, 4, () => msg('goodnight-steps-0-nell'), () => msg('goodnight-steps-0-bert'));
pair('STEPS', 1, 6, () => msg('goodnight-steps-1-nell'), () => msg('goodnight-steps-1-bert'));
pair('STEPS', 4, 5, () => msg('goodnight-steps-4-nell'), () => msg('goodnight-steps-4-bert'));
pair('STEPS', 8, 6, () => msg('goodnight-steps-8-nell'), () => msg('goodnight-steps-8-bert'));
pair('STONE', 0, 5, () => msg('goodnight-stone-0-nell'), () => msg('goodnight-stone-0-bert'));
pair('STONE', 20, 7, () => msg('goodnight-stone-20-nell'), () => msg('goodnight-stone-20-bert'));

pair('AFTERYOU', 0, 4, () => msg('goodnight-afteryou-0-nell'), () => msg('goodnight-afteryou-0-bert'));
pair('AFTERYOU', 1, 6, () => msg('goodnight-afteryou-1-nell'), () => msg('goodnight-afteryou-1-bert'));
pair('AFTERYOU', 4, 5, () => msg('goodnight-afteryou-4-nell'), () => msg('goodnight-afteryou-4-bert'));
pair('AFTERYOU', 10, 7, () => msg('goodnight-afteryou-10-nell'), () => msg('goodnight-afteryou-10-bert'));
pair('AFTERYOU', 30, 6, () => msg('goodnight-afteryou-30-nell'), () => msg('goodnight-afteryou-30-bert'));

pair('WINDING', 0, 4, () => msg('goodnight-winding-0-nell'), () => msg('goodnight-winding-0-bert'));
pair('WINDING', 1, 5, () => msg('goodnight-winding-1-nell'), () => msg('goodnight-winding-1-bert'));
pair('WINDING', 5, 6, () => msg('goodnight-winding-5-nell'), () => msg('goodnight-winding-5-bert'));
pair('WINDING', 15, 7, () => msg('goodnight-winding-15-nell'), () => msg('goodnight-winding-15-bert'));
pair('WINDING', 40, 5, () => msg('goodnight-winding-40-nell'), () => msg('goodnight-winding-40-bert'));

pair('POLISH', 0, 6, () => msg('goodnight-polish-0-nell'), () => msg('goodnight-polish-0-bert'));
pair('POLISH', 2, 5, () => msg('goodnight-polish-2-nell'), () => msg('goodnight-polish-2-bert'));
pair('POLISH', 5, 4, () => msg('goodnight-polish-5-nell'), () => msg('goodnight-polish-5-bert'));
pair('POLISH', 10, 7, () => msg('goodnight-polish-10-nell'), () => msg('goodnight-polish-10-bert'));
pair('POLISH', 30, 5, () => msg('goodnight-polish-30-nell'), () => msg('goodnight-polish-30-bert'));

pair('MOTH', 0, 5, () => msg('goodnight-moth-0-nell'), () => msg('goodnight-moth-0-bert'));
pair('MOTH', 2, 6, () => msg('goodnight-moth-2-nell'), () => msg('goodnight-moth-2-bert'));
pair('MOTH', 8, 4, () => msg('goodnight-moth-8-nell'), () => msg('goodnight-moth-8-bert'));
pair('MOTH', 25, 7, () => msg('goodnight-moth-25-nell'), () => msg('goodnight-moth-25-bert'));

pair('BASKET', 0, 6, () => msg('goodnight-basket-0-nell'), () => msg('goodnight-basket-0-bert'));
pair('BASKET', 3, 5, () => msg('goodnight-basket-3-nell'), () => msg('goodnight-basket-3-bert'));
pair('BASKET', 8, 6, () => msg('goodnight-basket-8-nell'), () => msg('goodnight-basket-8-bert'));
pair('BASKET', 15, 7, () => msg('goodnight-basket-15-nell'), () => msg('goodnight-basket-15-bert'));
pair('BASKET', 45, 5, () => msg('goodnight-basket-45-nell'), () => msg('goodnight-basket-45-bert'));

pair('DRESS1', 0, 4, () => msg('goodnight-dress1-0-nell'), () => msg('goodnight-dress1-0-bert'));
pair('DRESS2', 0, 5, () => msg('goodnight-dress2-0-nell'), () => msg('goodnight-dress2-0-bert'));
pair('DRESS3', 0, 6, () => msg('goodnight-dress3-0-nell'), () => msg('goodnight-dress3-0-bert'));
pair('DRESS4', 0, 5, () => msg('goodnight-dress4-0-nell'), () => msg('goodnight-dress4-0-bert'));
pair('DRESS5', 0, 6, () => msg('goodnight-dress5-0-nell'), () => msg('goodnight-dress5-0-bert'));
pair('DRESS6', 480, 7, () => msg('goodnight-dress6-480-nell'), () => msg('goodnight-dress6-480-bert'));

// Each hour has its own business. Some replies need a witness from
// earlier in the night. A late arrival can still join the conversation.
function reply(minute, wait, nell, bert, heardBefore = Infinity) {
  pair('REPLY', minute, wait, nell, bert, heardBefore);
}
reply(5, 5, () => msg('goodnight-reply-5-nell'), () => msg('goodnight-reply-5-bert'));
reply(30, 6, () => msg('goodnight-reply-30-nell'), () => msg('goodnight-reply-30-bert'));
reply(60, 5, () => msg('goodnight-reply-60-nell'), () => msg('goodnight-reply-60-bert'));
reply(90, 6, () => msg('goodnight-reply-90-nell'), () => msg('goodnight-reply-90-bert'));

reply(120, 5, () => msg('goodnight-reply-120-nell'), () => msg('goodnight-reply-120-bert'), 120);
reply(140, 6, () => msg('goodnight-reply-140-nell'), () => msg('goodnight-reply-140-bert'), 60);
reply(160, 5, () => msg('goodnight-reply-160-nell'), () => msg('goodnight-reply-160-bert'), 160);

reply(180, 6, () => msg('goodnight-reply-180-nell'), () => msg('goodnight-reply-180-bert'));
reply(200, 5, () => msg('goodnight-reply-200-nell'), () => msg('goodnight-reply-200-bert'));
reply(220, 6, () => msg('goodnight-reply-220-nell'), () => msg('goodnight-reply-220-bert'));

reply(240, 7, () => msg('goodnight-reply-240-nell'), () => msg('goodnight-reply-240-bert'), 240);
reply(260, 5, () => msg('goodnight-reply-260-nell'), () => msg('goodnight-reply-260-bert'));
reply(280, 6, () => msg('goodnight-reply-280-nell'), () => msg('goodnight-reply-280-bert'), 240);

reply(300, 6, () => msg('goodnight-reply-300-nell'), () => msg('goodnight-reply-300-bert'));
reply(320, 5, () => msg('goodnight-reply-320-nell'), () => msg('goodnight-reply-320-bert'));
reply(340, 6, () => msg('goodnight-reply-340-nell'), () => msg('goodnight-reply-340-bert'));

reply(360, 5, () => msg('goodnight-reply-360-nell'), () => msg('goodnight-reply-360-bert'));
reply(380, 6, () => msg('goodnight-reply-380-nell'), () => msg('goodnight-reply-380-bert'));
reply(400, 5, () => msg('goodnight-reply-400-nell'), () => msg('goodnight-reply-400-bert'));

reply(420, 6, () => msg('goodnight-reply-420-nell'), () => msg('goodnight-reply-420-bert'));
reply(440, 5, () => msg('goodnight-reply-440-nell'), () => msg('goodnight-reply-440-bert'));
reply(460, 6, () => msg('goodnight-reply-460-nell'), () => msg('goodnight-reply-460-bert'));

reply(480, 5, () => msg('goodnight-reply-480-nell'), () => msg('goodnight-reply-480-bert'));
reply(505, 5, () => msg('goodnight-reply-505-nell'), () => msg('goodnight-reply-505-bert'));
reply(525, 6, () => msg('goodnight-reply-525-nell'), () => msg('goodnight-reply-525-bert'));

// After a single knock has died away, he can still worry about it.
// A blank tape has no such history.
function quiet(minute, wait, nell, bert) {
  pair('QUIET', minute, wait, nell, bert);
}
quiet(120, 6, () => msg('goodnight-quiet-120-nell'), () => msg('goodnight-quiet-120-bert'));
quiet(180, 5, () => msg('goodnight-quiet-180-nell'), () => msg('goodnight-quiet-180-bert'));
quiet(240, 6, () => msg('goodnight-quiet-240-nell'), () => msg('goodnight-quiet-240-bert'));
quiet(300, 5, () => msg('goodnight-quiet-300-nell'), () => msg('goodnight-quiet-300-bert'));
quiet(360, 6, () => msg('goodnight-quiet-360-nell'), () => msg('goodnight-quiet-360-bert'));
quiet(420, 5, () => msg('goodnight-quiet-420-nell'), () => msg('goodnight-quiet-420-bert'));
quiet(505, 6, () => msg('goodnight-quiet-505-nell'), () => msg('goodnight-quiet-505-bert'));

// Only clothes wait their turn. A trick is funny when it happens.
function evening() {
  const used = new Set(), clothes = [];
  let next = 0, current = null, start = 0, last = {}, knocked = false;
  let firstKnock = true, firstReply = Infinity, heardLap = -1;
  let lastReply = -1, tipAt = -Infinity;

  function read(n, seconds) {
    if (!n || n.asleep || n.clock >= 540) {
      current = null;
      knocked = false;
      return [];
    }
    const states = [];
    const greeting = knocked && firstKnock;
    if (knocked) {
      states.push('KNOCK');
      firstKnock = false;
    }
    knocked = false;

    // On joining halfway through, only the newest garment is news.
    for (let i = (last.dress ?? n.dress - 1) + 1; i <= n.dress; i++) {
      if (i > 0) clothes.push('DRESS' + i);
    }
    if (n.stone != null && last.stone == null) states.push('STONE');
    for (const who of ['nell', 'bert']) {
      const act = n[who];
      if (act?.do && (act.do !== last[who]?.do || act.since !== last[who]?.since))
        states.push(act.do);
    }
    // The sound can pass the microphone well after the splice.
    const lap = Math.floor(n.laps);
    if (!n.stay && n.heard > 0.001 && lap !== heardLap) {
      firstReply = Math.min(firstReply, n.clock);
      heardLap = lap;
      states.push('REPLY');
    } else if (!n.stay && heardLap >= 0 && lap > heardLap + 1
        && lap !== Math.floor(last.laps) && !states.length) {
      states.push('QUIET');
    }
    last = n;
    if (current && seconds >= start + current.wait + 5) current = null;
    // Give the hat the first clear patch of sky before dawn.
    const hat = clothes[0] === 'DRESS6' && n.clock >= 480;
    if (!current && (greeting || hat || seconds >= next)) {
      if (clothes.length && (!greeting || hat)) states.unshift(clothes[0]);
      for (const state of states) {
        const minute = greeting && state === 'KNOCK' ? 0 : n.clock;
        const ready = p => p.state === state && p.minute <= minute && !used.has(p);
        const thisHour = p => ready(p) && p.minute > lastReply
          && Math.floor(p.minute / 60) === Math.floor(minute / 60);
        let line;
        if (state === 'REPLY')
          line = pairs.findLast(p => thisHour(p) && firstReply < p.heardBefore);
        else if (state === 'QUIET') line = pairs.find(thisHour);
        else line = pairs.findLast(ready);
        if (!line) continue;
        if (state === 'REPLY' || state === 'QUIET') lastReply = line.minute;
        if (state === clothes[0]) clothes.shift();
        used.add(line);
        current = line;
        start = seconds + (state === 'KNOCK' ? 0.8 : 0.35);
        if (state === 'DRESS6') tipAt = start + line.wait;
        next = start + line.wait + 22;
        break;
      }
    }
    if (!current || seconds < start) return [];
    if (seconds < start + current.wait) return [current.nell];
    return [current.nell, current.bert];
  }
  return { read, knock() { knocked = true; }, hat: seconds => seconds - tipAt };
}
root.S88GoodnightLines = { pairs, evening };
})(window);
