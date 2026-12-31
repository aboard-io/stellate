// Task 06: Making a tiny music app (SDK App Builder + parseSplApp / blueprintToSpl / validateBlueprint)
import { mountButton, runCreativeRehearsal } from './rehearse-common.mjs';
import { APP_TEMPLATES, blueprintToAppBundle, blueprintToSpl, parseSplApp, validateBlueprint } from '../../kits/spl-kit/index.mjs';

/** @param {import('./rehearse-common.mjs').AppStage} s */
function setup(s) {
  mountButton(s, 'sdk.open', { x: 24, y: 12, w: 112, h: 36 }, () => ['sdk.builder', { template: 'HARMONY', mode: 'design' }]);
  mountButton(s, 'sdk.add.xy', { x: 148, y: 12, w: 96, h: 36 }, () => ['sdk.builder.add', { kind: 'xy_pad', side: 'right' }]);
  mountButton(s, 'sdk.mode.code', { x: 256, y: 12, w: 84, h: 36 }, () => ['sdk.builder.mode', { mode: 'code' }]);
  mountButton(s, 'sdk.mode.live', { x: 352, y: 12, w: 84, h: 36 }, () => ['sdk.builder.mode', { mode: 'live' }]);
  mountButton(s, 'sdk.undo', { x: 448, y: 12, w: 72, h: 36 }, () => ['sdk.builder.undo']);
}

const TINY_APP_SPL = `use "app"
def build_app()
  let meta = app_meta("tiny-dub-pad", "Tiny Dub Pad", "Playable micro-pad with cutoff and echo", "instrument", "#d47f2a", ["app-kit", "spl-kit"])
  let state = {bpm: 118, cutoff: 64, delay: 32, hold: false, notes: 60}
  let voices = [synth_voice("lead", "Warm Keys", "Tine piano, model", 64, 24, 10)]
  let fx = [fx_lab("echo", "DELAYLAB", 32, {time: 40, feedback: 45})]
  let layout = col([
    ui_text("Tiny Dub Pad"),
    row([
      ui_slider("cutoff", "Tone", 0, 100, 1, 64),
      ui_slider("delay", "Echo", 0, 100, 1, 32),
      ui_toggle("hold", "Hold", false)
    ]),
    ui_keyboard("notes", "Keys", 48, 2)
  ])
  let keys = [on_key("space", act_play(118))]
  return app_def(meta, state, voices, fx, layout, [], keys)
end
let app = build_app()`;

/** @type {readonly import('./rehearse-common.mjs').CreativeTask[]} */
const tasks = [
  {
    name: 'tiny-music-app-builder',
    ask: 'Open Studio Builder, pick a starter template, add interactive controls (xy_pad + keyboard), switch to code mode and apply custom SPL, then change your mind twice: refine/undo a widget choice, re-apply clean SPL verified with parseSplApp + validateBlueprint, and save.',
    done(w) {
      const b = w.A.sdkBuilder;
      if (!b) return 'sdkBuilder missing';
      const src = b.state.codeSrc || '';
      if (!src.includes('use "app"') && !src.includes('use "sdk"')) return 'Expected generated/applied SPL app source';
      const parsed = parseSplApp(TINY_APP_SPL);
      if (!parsed.ok || !parsed.blueprint) return `parseSplApp failed: ${parsed.errors.join('; ')}`;
      const valid = validateBlueprint(parsed.blueprint);
      if (!valid.ok) return `validateBlueprint failed: ${valid.errors.join('; ')}`;
      const roundTrip = parseSplApp(blueprintToSpl(parsed.blueprint));
      if (!roundTrip.ok) return `SPL round-trip failed: ${roundTrip.errors.join('; ')}`;
      const leaves = b.flattenLeaves();
      if (leaves.length < 2) return `Expected at least 2 builder panels, got ${leaves.length}`;
      return true;
    },
  },
  {
    name: 'tiny-app-canvas-fx-bundle',
    held: true,
    ask: 'Build a standalone tiny app from an APP_TEMPLATES blueprint with VERBLAB FX, validate it, round-trip SPL, and produce a 4-file AppKit bundle.',
    done() {
      const tpl = APP_TEMPLATES[0];
      if (!tpl) return 'No APP_TEMPLATES available';
      const spl = blueprintToSpl(tpl.blueprint);
      const parsed = parseSplApp(spl);
      if (!parsed.ok || !parsed.blueprint) return `parseSplApp failed: ${parsed.errors.join('; ')}`;
      const valid = validateBlueprint(parsed.blueprint);
      if (!valid.ok) return `validateBlueprint failed: ${valid.errors.join('; ')}`;
      const bundle = blueprintToAppBundle(parsed.blueprint);
      if (!bundle.files['app.spl'] || !bundle.files['index.html'] || !bundle.files['main.mjs'] || !bundle.files['app.json']) {
        return 'Incomplete AppKit bundle files';
      }
      return true;
    },
  },
];

/** @type {readonly import('./rehearse-common.mjs').CreativePlayer[]} */
const players = [
  {
    name: 'maker',
    async play(task, s) {
      if (task.name === 'tiny-app-canvas-fx-bundle') {
        await s.run('sdk.builder', { template: 'TONNETZ', mode: 'code' });
        await s.run('sdk.builder.codeApply', { src: TINY_APP_SPL });
        await s.run('sdk.builder.mode', { mode: 'live' });
        await s.run('sdk.builder.save');
        return;
      }
      s.hand.press('sdk.open');
      await s.run('sdk.builder.template', { name: 'CHIP' });
      s.hand.press('sdk.add.xy');
      await s.run('sdk.builder.add', { kind: 'canvas', side: 'bottom' });
      // Change mind #1: undo the canvas widget, add keyboard instead
      s.hand.press('sdk.undo');
      await s.run('sdk.builder.add', { kind: 'keyboard', side: 'bottom' });
      // Change mind #2: switch to code playground, tweak & apply custom tiny app SPL, test live mode & save
      s.hand.press('sdk.mode.code');
      await s.run('sdk.builder.codeApply');
      s.hand.press('sdk.mode.live');
      await s.run('sdk.builder.save');
    },
  },
  {
    name: 'novice',
    async play(task, s) {
      if (task.name === 'tiny-app-canvas-fx-bundle') {
        const p0 = players[0]; if (p0) await p0.play(task, s);
        return;
      }
      // Novice tries to add a widget before opening Studio Builder -> refused
      await s.run('sdk.builder.add', { kind: 'xy_pad', side: 'right' });
      await s.run('sdk.builder', { template: 'HARMONY', mode: 'design' });
      await s.run('sdk.builder.add', { kind: 'xy_pad', side: 'right' });
      await s.run('sdk.builder.add', { kind: 'knobs', side: 'bottom' });
      // Change mind twice: undo knobs, switch template to BEATPAD, refine & save
      await s.run('sdk.builder.undo');
      await s.run('sdk.builder.template', { name: 'BEATPAD' });
      await s.run('sdk.builder.refine', { idea: 'add reverb and keyboard' });
      await s.run('sdk.builder.save');
    },
  },
];

runCreativeRehearsal({
  id: 'tiny-app',
  title: 'Making a Tiny Music App (App Builder & SPLKit Round-Trip)',
  sheetFilter: /^sdk\./,
  setup,
  tasks,
  players,
});
