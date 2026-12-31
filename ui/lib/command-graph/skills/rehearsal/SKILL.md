---
name: rehearsal
description: Rehearse a part of an app that has a command graph - simulated hands and guest models do real jobs with no page loaded, the log shows where the work goes, the graph is changed and the same jobs are played again. Use when the user says "rehearse X", "run a rehearsal", or asks to improve how an editor, mixer, menu or other working part of such an app feels to use.
---

# Rehearsal

**Keep the page closed.** Run the real application logic in Node. No screenshots, browser automation or visual inference in a rehearsal. If a hand needs a picture to proceed, the map is missing something. Expose the observation, argument, place, range or refusal reason through the map, then replay the same plan. Keep any separately requested rendering checks outside this loop.

A **goal** states an observable outcome. A **plan** describes one way a person might try, including mistakes. The **map** exposes the application's commands, arguments, effects, availability and help. A **path** is the route through that map from current evidence toward the goal. After an edit or Undo, read the evidence again. Multiple paths can satisfy a goal. A **tour** checks control coverage. A **rehearsal** checks whether the whole job works.

Argument: the part to rehearse ("notes", "chords", "mixer"...). With none, list the parts and say which would gain most.

## Before the first round
1. **A stage with no page.** The app's own logic (commands, places, presses) runs in node; the package's hand works it. Never load the page in the loop: a round takes seconds. If the part has no stage, build one from the page's own code. Never copy its rules into the test.
2. **Three to five real jobs**, as a person would say them ("lay a base, put a tune over it, change your mind twice"), each with a check that says done or what is missing. Changing one's mind is part of every job. **Hold one job back** and play it only at the end.
3. **Numbers first.** Play the jobs on the app as it is and keep the result.

## The round
1. **Play** each job with the scripted hands: one that knows the app, one that finds shortcuts only when the app offers them and sometimes slips.
2. **Read the log**: motions, travel, scrolling, switching of tools and views, commands refused, steps where help had nothing to say. Name the largest cost.
3. **Change the graph**: a command, an argument, a default, a reason, a hint, a tool. The smallest change that takes that cost away. Prefer removing a step to adding a feature.
4. **Play the same jobs again** against the kept numbers. A job that was done and no longer is counts as worse, whatever else improved.
5. **Let guests play** (other models, low effort, seconds each). They get only the sheet written from the graph, never the source. Each does a job and gives three wishes. Then show each its own log and all the wish lists, and ask for a ranking and for faults.
6. **Check every fault in the code** before mending it. A wish counts when a step in a log shows it.

## Rules
- Same jobs before and after. No clock, no dice.
- Stop when a round no longer shortens the work noticeably, then play the job held back.
- Afterwards bring the change to the page and look at it once, at desk and phone size.
- Numbers show effort, not beauty. The person who owns the app judges by ear and eye.
- Work is separable: give guests, page work and reviews to other agents and models.

## Report
The jobs; a small table before and after (motions, switches, refusals, jobs done); what changed; what the guests wished for that was not done, and why; doubts.

## Using command-graph

Import from `command-graph/rehearse` or use the path to `rehearse.js` in a
checkout. Write a `stage()` that makes a fresh app for each task and player.
Return `{ graph, hand, help, world, close }`. The graph is the engine, or
supply its `registry` and `heard` directly on the stage. `world()` gives the
state to judge. Supply `hand` to count motions, `help` to record suggestions
and `close()` to clean up.

Give tasks and players distinct names. Each task has a request and a check
such as `done: w => w.title === 'Shopping' || 'The title is wrong'`. A player's
`play({ name, ask }, stage)` uses the app. It never sees the check.

```js
import { rehearse, compare, sheet } from 'command-graph/rehearse';

const round = stage => rehearse({
  stage, players, tasks: tasks.filter(task => !task.held),
});
const before = await round(originalStage);
const after = await round(changedStage);
console.table(after.table);
const change = compare(before, after);
console.log(change.lost, change.gained, change.shorter, change.longer);
```

Read each entry in `after.takes`. Match the commands in `steps` and their
`next` suggestions to the hand's `log`. Check `refused`, `silent`, `missing`
and `error`. A lost result sets `change.worse`.

At the end run `rehearse({ stage: changedStage, players, tasks: tasks.filter(t => t.held) })`
and check each result. The filter above keeps the held job out of tuning.
On its own, `held: true` runs the job and leaves its effort out of comparisons.

For a guest player, give the guest `ask` and `sheet(stage.graph)`. Show it the
result and help after each request. Return `{ wishes: [{ step: 1, wish: '…' }] }`
from `play`, numbering requests from 1. The caller arranges the guest session.
