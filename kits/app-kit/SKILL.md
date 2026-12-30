# AppKit

Mount a standalone app with history, persistence and resource cleanup.

```js
import { createApp } from 'stellate88/app-kit';
const app = createApp({manifest:{id:'example',title:'Example',shell:'instrument',entry:'./main.mjs',kits:['app-kit']},initial:{pitch:60}});
app.edit({pitch:64});
app.dispose();
```

Use JSON state. Register resource release with onClose and dispose the session on exit. Invalid input throws a typed SDK error. See the [declarations](repo:kits/app-kit/index.d.ts) for units and ownership.

## Standalone examples

Run `node tools/build.mjs apps --check` and serve `dist/apps` over HTTP. Visit `/apps/` for Instrument Factory, Trading Fours, Foley Department, A Very Small Opera and Playable Records. Each app supplies a manifest, editable initial state, a panel and a function that creates a [CompositionKit](#/composition-kit) song. The player in `apps/player.mjs` owns the controls and the worker in `apps/render.mjs` renders the same song for playback and WAV export. [PublishKit](#/publish-kit) carries the song to the studio.

Check imported state with `accept` before using it. The app ID and version protect the envelope only. Invalid edits leave the previous snapshot in place. Optional storage failures go to `onError` and the in-memory session stays usable. Use `acquire` in a user gesture for a device or other asynchronous resource. If the session closes during the request, the release handler still runs and the promise rejects with `DISPOSED`.

## Browser controls

Call `mountShell` once with an app-owned element. The shell loads the Stellate theme, [ControlKit](#/control-kit) controls and [LocaleKit](#/locale-kit) direction. Supply translated labels and use `shell.plain.action` for icon buttons. Put selectors in `tools`, playback in `transport`, and model controls in `panel`. Pass the gesture ID through to `edit` so a slider drag takes one Undo.

```js
import { createApp, mountShell } from 'stellate88/app-kit';
const session = createApp({
  manifest: {id:'tone',title:'Tone',shell:'instrument',entry:'./main.mjs',kits:['app-kit']},
  initial: {level: 50}
});
if (typeof document !== 'undefined') {
  const shell = await mountShell(document.body, {
    title: 'Tone',
    change(key, value, gesture) {
      if (key === 'level' && typeof value === 'number') session.edit({level:value}, gesture);
    }
  });
  session.onClose(() => shell.dispose());
  shell.panel.append(shell.slider('level', {
    label:'Level', value:session.state.level, min:0, max:100, step:1, def:50
  }));
} else session.dispose();
```

Use `shell.keyboard('awsedftgyhujk')` for the workstation piano. Its buttons expose MIDI pitches in `data-pn`. Keep the same controls mounted during drags. Call `session.dispose()` when leaving the app.
