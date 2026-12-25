// In the sky. The tape decides what happens. Only the time to read is ours.
(function (root) {
'use strict';

// Nell first, Bert second. Minutes on the kitchen clock, seconds for the pause.
const pairs = [];
function pair(state, minute, wait, nell, bert) {
  pairs.push({ state, minute, wait, nell, bert });
}

pair('KNOCK', 0, 4.5, "Goodnight, Bert.", "I saw you, Nell.");
pair('KNOCK', 1, 5, "You needn't come out.", "I was at the door.");
pair('KNOCK', 4, 6, "That was the first knock.", "I owe it an answer.");
pair('KNOCK', 15, 5, "I only knocked once.", "So did you last time.");

pair('NEARER', 0, 5, "You're coming out again.", "Only my arm.");
pair('NEARER', 1, 4, "I could hardly hear it.", "I could. Thank you.");
pair('NEARER', 4, 6, "Keep one foot indoors.", "I've left a slipper.");
pair('NEARER', 8, 5, "You'll catch cold.", "I'll change hands.");
pair('NEARER', 20, 7, "It's getting faint.", "I'll meet it halfway.");

pair('AWAY', 0, 5, "I've turned it away.", "I'll wave to the back.");
pair('AWAY', 2, 6, "That's loud enough.", "I heard the quiet one.");
pair('AWAY', 5, 5, "It's facing the cows.", "Goodnight to them too.");
pair('AWAY', 15, 6, "It'll wake the farm.", "I'll go across.");
pair('AWAY', 40, 5, "I've tried every way.", "I felt quite included.");

pair('STEPS', 0, 4, "There it is again.", "I'll try the next bit.");
pair('STEPS', 1, 6, "Mind the wet grass.", "I'm on the same blade.");
pair('STEPS', 4, 5, "It was lower over here.", "Excuse me a moment.");
pair('STEPS', 8, 6, "I can hear your feet.", "I'll do one at a time.");
pair('STONE', 0, 5, "I've put a stone there.", "That was my spot.");
pair('STONE', 20, 7, "It still sings there.", "It's much drier.");

pair('AFTERYOU', 0, 4, "One of us ought to go.", "I did. That's me back.");
pair('AFTERYOU', 1, 6, "We've both gone first.", "I'll put mine back.");
pair('AFTERYOU', 4, 5, "I spoke over you.", "I left a little gap.");
pair('AFTERYOU', 10, 7, "You go on ahead.", "I'll wait till you do.");
pair('AFTERYOU', 30, 6, "There were two of you.", "I'll thank you twice.");

pair('WINDING', 0, 4, "Let go on three.", "It keeps saying two.");
pair('WINDING', 1, 5, "It's still going.", "Do rest your arm.");
pair('WINDING', 5, 6, "It sounds urgent now.", "I didn't mean to rush you.");
pair('WINDING', 15, 7, "I meant a short one.", "I liked the rest too.");
pair('WINDING', 40, 5, "I can't let go yet.", "I'll come round.");

pair('POLISH', 0, 6, "Use the cloth, Bert.", "I've started now.");
pair('POLISH', 2, 5, "Your shirt, Bert.", "I'm round the back.");
pair('POLISH', 5, 4, "That's clear enough.", "Just the little bit.");
pair('POLISH', 10, 7, "I can hear you breathe.", "I'll do that indoors.");
pair('POLISH', 30, 5, "You'll wear a hole.", "I've changed corners.");

pair('MOTH', 0, 5, "That same little tap.", "I was expecting it.");
pair('MOTH', 2, 6, "I've got it.", "Mind its wings.");
pair('MOTH', 8, 4, "I can still hear it.", "You left a little.");
pair('MOTH', 25, 7, "There's a click now.", "I know where we are.");

pair('BASKET', 0, 6, "There's nothing left.", "There is down here.");
pair('BASKET', 3, 5, "Don't tip it out.", "I'm listening.");
pair('BASKET', 8, 6, "That's the bit we lost.", "It was quite distinct.");
pair('BASKET', 15, 7, "It's mostly dust.", "I heard my name.");
pair('BASKET', 45, 5, "I'll empty it tomorrow.", "After the last one.");

pair('DRESS1', 0, 4, "Expecting company?", "I heard several of you.");
pair('DRESS2', 0, 5, "That scarf's still wet.", "Only at your end.");
pair('DRESS3', 0, 6, "Where are you going?", "Back to bed. Properly.");
pair('DRESS4', 0, 5, "That's your best one.", "You came to the door.");
pair('DRESS5', 0, 6, "It's only me, Bert.", "Yes, but once an hour.");
pair('DRESS6', 480, 7, "You won't need a hat.", "I'd like to raise it.");

// Each hour has its own business. Some replies need a witness from
// earlier in the night. A late arrival can still join the conversation.
function reply(minute, wait, nell, bert, heardBefore = Infinity) {
  pairs.push({ state: 'REPLY', minute, wait, nell, bert, heardBefore });
}
reply(5, 5, "That was goodnight.", "Yes. Goodnight.");
reply(30, 6, "You have to be up at five.", "Which five?");
reply(60, 5, "You needn't wait for me.", "I was waiting for the end.");
reply(90, 6, "That was the end.", "There's another one.");

reply(120, 5, "That's my first goodnight.", "You sounded wide awake.", 120);
reply(140, 6, "That one's from eight.", "I was going to bed then.", 60);
reply(160, 5, "I was in bed for that one.", "I waved at the window.", 160);

reply(180, 6, "That's you saying Nell.", "I wondered how he knew.");
reply(200, 5, "You've answered yourself.", "I was the only one up.");
reply(220, 6, "Did you get an answer?", "I'm afraid I did.");

reply(240, 7, "That's yesterday's.", "It came this morning.", 240);
reply(260, 5, "Leave it till tomorrow.", "I did.");
reply(280, 6, "He thinks it's bedtime.", "Nobody's told him.", 240);

reply(300, 6, "Let one go by.", "Which one?");
reply(320, 5, "Did you let that one go?", "I said sorry instead.");
reply(340, 6, "No more apologies.", "Sorry.");

reply(360, 5, "Try a nod.", "Did you get it?");
reply(380, 6, "I heard you nod.", "It was the collar.");
reply(400, 5, "Just blink, then.", "Come a little nearer.");

reply(420, 6, "What did you say?", "Nothing. Very distinctly.");
reply(440, 5, "I heard you stop.", "I did it very slowly.");
reply(460, 6, "Keep your hands still.", "One of them's gone numb.");

reply(480, 5, "Your lunch is wrapped.", "I'll take it in.");
reply(505, 5, "Shall I wake you at five?", "If you find me asleep.");
reply(525, 6, "I won't say goodnight.", "I'll listen out for it.");

// After a single knock has died away, he can still worry about it.
// A blank tape has no such history.
function quiet(minute, wait, nell, bert) {
  pairs.push({ state: 'QUIET', minute, wait, nell, bert });
}
quiet(120, 6, "That was the last one.", "I'll give it a minute.");
quiet(180, 5, "How long is a minute?", "I keep starting again.");
quiet(240, 6, "Who are you waiting for?", "Me. I said I'd be back.");
quiet(300, 5, "What if nobody answers?", "Then it'll be my turn.");
quiet(360, 6, "You can stop listening.", "How will I know when?");
quiet(420, 5, "Did I wake you?", "I was lying down awake.");
quiet(505, 6, "Shall I set the alarm?", "It'll expect an answer.");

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
