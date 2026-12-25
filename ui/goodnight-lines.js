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
pair('KNOCK', 15, 5, "It's only me.", "I was hoping it was.");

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

pair('AFTERYOU', 0, 4, "After you.", "No, please.");
pair('AFTERYOU', 1, 6, "We've both gone first.", "I'll put mine back.");
pair('AFTERYOU', 4, 5, "I spoke over you.", "I left a little gap.");
pair('AFTERYOU', 10, 7, "You go on ahead.", "I'll wait till you do.");
pair('AFTERYOU', 30, 6, "There were two of you.", "I'll thank you twice.");

pair('WINDING', 0, 4, "Hold your end, Bert.", "With pleasure.");
pair('WINDING', 1, 5, "It's still going.", "Do rest your arm.");
pair('WINDING', 5, 6, "It's gone rather high.", "I'll stoop.");
pair('WINDING', 15, 7, "I meant a short one.", "I liked the rest too.");
pair('WINDING', 40, 5, "I can't let go yet.", "I'll come round.");

pair('POLISH', 0, 6, "Use the cloth, Bert.", "I've started now.");
pair('POLISH', 2, 5, "Your shirt, Bert.", "I'm round the back.");
pair('POLISH', 5, 4, "That's clear enough.", "Just the little bit.");
pair('POLISH', 10, 7, "The top's come back.", "I missed the birds.");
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

pair('DRESS1', 0, 4, "You've got up.", "I've put a gown on.");
pair('DRESS2', 0, 5, "That scarf's still wet.", "Only at your end.");
pair('DRESS3', 0, 6, "You're half dressed.", "I'm half ready for bed.");
pair('DRESS4', 0, 5, "That's your best one.", "You came to the door.");
pair('DRESS5', 0, 6, "You can take that off.", "I've just done it up.");
pair('DRESS6', 0, 7, "You won't need a hat.", "I'd like to raise it.");

pair('REPLY', 1, 5, "That was goodnight.", "Yes. Goodnight.");
pair('REPLY', 8, 6, "You have to be up at five.", "I remember. Thank you.");
pair('REPLY', 30, 7, "I'll stop waving.", "I'll wait.");
pair('REPLY', 60, 5, "It's quite late.", "I saw you straight away.");
pair('REPLY', 120, 6, "There's no need to wait.", "You were still there.");
pair('REPLY', 240, 7, "That's yesterday's.", "It came this morning.");
pair('REPLY', 480, 5, "Your lunch is wrapped.", "I'll take it in.");
pair('REPLY', 530, 6, "I may shut my eyes.", "I'll see you in.");

// A trick may last less than a second. Catch the start, never queue a backlog
// to read over something else. Leave a long stretch of clear sky afterwards.
function evening() {
  const used = new Set();
  let next = 0, current = null, start = 0, last = {}, knocked = false;
  let firstKnock = true;
  function read(n, seconds) {
    if (!n || n.asleep) {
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
    if (n.dress !== last.dress && n.dress) states.push('DRESS' + n.dress);
    if (n.stone != null && last.stone == null) states.push('STONE');
    for (const who of ['nell', 'bert']) {
      const act = n[who];
      if (act?.do && (act.do !== last[who]?.do || act.since !== last[who]?.since))
        states.push(act.do);
    }
    if (n.heard > 0 && Math.floor(n.laps) !== last.lap) states.push('REPLY');
    last = { ...n, lap: Math.floor(n.laps) };
    if (greeting || seconds >= next) {
      for (const state of states) {
        // Prefer the most timely thing they can say at this hour.
        const minute = greeting ? 0 : n.clock;
        const line = pairs.findLast(p => p.state === state && p.minute <= minute && !used.has(p));
        if (!line) continue;
        used.add(line);
        current = line;
        start = seconds + (state === 'KNOCK' ? 0.8 : 0.35);
        next = start + line.wait + 22;
        break;
      }
    }
    if (!current || seconds < start) return [];
    if (seconds < start + current.wait) return [current.nell];
    if (seconds < start + current.wait + 5) return [current.nell, current.bert];
    current = null;
    return [];
  }
  return { read, knock() { knocked = true; } };
}
root.S88GoodnightLines = { pairs, evening };
})(window);
