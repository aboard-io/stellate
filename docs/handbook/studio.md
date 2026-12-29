# Open a studio

A Studio Template brings a desk, microphones, players and a timeline together. Try the house template, check its references and inspect the song it produces.

## Load and check the room

Run this in Node 24 at the root of the checkout. A missing template and a broken preset reference need different fixes. Check for both before you make the song.

```js
const { loadStudioTemplate, verifyStudioTemplate, templateToSpl } =
  await import('stellate88/room-kit')

const room = await loadStudioTemplate('house')
if (!room) throw new Error('Check the template ID')

const result = await verifyStudioTemplate(room)
if (!result.ok) throw new Error(result.errors.join('\n'))

const script = templateToSpl(room)
console.log(script.split('\n').slice(0, 6).join('\n'))
```

Look for `Chicago House Studio` and `song.init`. Change `house` to `string-quartet` and compare the tracks. Generating the text leaves playback and your current song alone.

## Check a template you changed

```include
room-kit#verifystudiotemplate
```

Run `npm run kits:check` after editing a file in `library/studio-templates/`. The checker compares the directory with its index and runs the SPL analyzer on each script.

## Put the room in an app

Use [StudioKit](#/studio-kit) to select views and [CommandKit](#/command-kit) to give each edit an undo step. The [app layout](#/architecture) shows where the pieces fit.
