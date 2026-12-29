// Compile through the public export map, with the same strict options as a consumer.
import { AudioKit, CommandKit, MusicKit, RoomKit, loadManifest } from 'stellate88/kits';
import { transposeNotes, type MidiNote } from 'stellate88/music-kit';
import { createAudioEngine } from 'stellate88/audio-kit';
import { parsePlayableDoc } from 'stellate88/doc-kit';

const notes = [{ s: 0, n: MusicKit.nameToMidi('Eb4'), l: 1, color: 'blue' }];
const shifted = transposeNotes(notes, 1);
const color: string = shifted[0].color;
const quantized: MidiNote[] = MusicKit.quantizeNotes(shifted);
const engine: AudioKit.AudioEngine = createAudioEngine(AudioKit.createMockHost());
const room = await RoomKit.loadStudioTemplate('house');
if (room) {
  const report = await RoomKit.verifyStudioTemplate(room);
  if (report.ok) console.log(RoomKit.templateToSpl(room));
}
const manifest = await loadManifest();
const help = parsePlayableDoc('# ' + manifest.name);
const part = CommandKit.definePart({ name: 'example', state: { volume: 1 } });
const volume: number = part.state.volume;
engine.dispose();

// @ts-expect-error The template can be absent.
RoomKit.templateToSpl(room);
// @ts-expect-error A pitch alone does not specify a note.
transposeNotes([{ n: 60 }], 2);
