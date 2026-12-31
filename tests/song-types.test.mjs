import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import test from 'node:test';
import ts from 'typescript-api';

test('the checked song, buses, sung notes and written notes expose only declared fields', () => {
  const file = 'song-consumer.ts';
  const probes = [
    'raw.tracks![0]', 'raw.band!', 'raw.scenes![0]', 'raw.sections![0]',
    'bus.buildReturns({tracks:[]}).buses[0]', 'bus.buildReturns({fx:[]}).buses[0]',
    'bus.buildReturns({tracks:[]})', 'sung.notes(null)[0]', 'heard.written([]).notes[0]',
    'heard.written([])', 'heard',
  ];
  const source = [
    'declare const raw:RawSong, bus:S88SendsToBusesApi, sung:S88SungApi, heard:HeardView;',
    'const title:string = bus.buildReturns({name:"song", tracks:[]}).name;',
    'const written:Note[] = heard.written([]).notes, notes:SungNote[] = sung.notes(null);',
    ...probes.map(expr => expr + '.madeUp();'),
  ].join('\n');
  const opts = { strict:true, skipLibCheck:true, types:[], target:ts.ScriptTarget.ES2022 };
  const host = ts.createCompilerHost(opts), read = host.readFile;
  host.readFile = name => name === file ? source : read(name);
  const types = readdirSync('ui/types').filter(n => n.endsWith('.d.ts')).map(n => 'ui/types/'+n);
  const program = ts.createProgram([...types,file],opts,host);
  const errors = program.getSemanticDiagnostics(program.getSourceFile(file));
  assert.deepEqual(errors.map(e => [[2339,2551].includes(e.code),e.start === undefined ? -1 : source.slice(0,e.start).split('\n').length]),
    probes.map((_,i) => [true,i+4]), errors.map(e => e.messageText).join('\n'));
});
