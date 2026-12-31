// The photographer can read the part lists here, without shipping another
// copy of them in the Room. Mesh names use the draw index, even after a split.
import { assembleRoom, instruments, readParts } from './instrument.mjs';
import { readFileSync } from 'node:fs';
import { fittings, study } from './shelf_parts.mjs';
import { tinWhistle } from './model-lab-parts.mjs';

const voices = JSON.parse(readFileSync(new URL('model-lab-voices.json', import.meta.url), 'utf8'));

/** @typedef {{mesh:{v:number[],i:number[]},matrix:number[],material:number,colour:number[]}} Part
 * @typedef {{address:string, method:string, entry:string, source:string, kind:string, skip:string[], study?:Part[], extras?:Part[], bell?:number[], meshes?:{material:string,mesh:{v:number[],i:number[]}}[]}} Subject */
/** @param {import('./shelf_raster.mjs').Row[]} rows */
const serialise = rows => rows.map(([mesh, matrix, material, colour]) =>
  ({ mesh, matrix: Array.from(matrix), material, colour }));

/** @param {string} address @returns {Subject} */
export function subject(address) {
  const [, method, encoded, entry = ''] = address.split('/');
  if (!encoded || !method) throw Error(address);
  const source = decodeURIComponent(encoded);
  // The panel variants use the same fitted bodies with different playing
  // techniques. Take the whole body from the same side as the other strings.
  const voice = voices[source];
  /** @type {Record<string,string>} */
  const bodies = { trombone:'tenor-trombone', 'plunger-trombone':'tenor-trombone',
    'alto-sax':'alto-sax', cello:'bowed-cello' };
  const kind = method === 'room-model' ? source :
    method === 'model-panel' ? bodies[source] || voice?.thing || source : '';
  const skip = ['pull', 'mark', 'hand', 'stand', 'mic', 'upright', 'stem', 'socket'];
  if (kind === 'clarinet') {
    skip.push('foot','post','feet','nut','puff','paddle','mouth','skin','cheek','pleat','fold',
      'guide','riser','spout','wheel','jar','water','face');
    for (let i=0; i<10; i++) skip.push('arm'+i, 'tip'+i);
  }
  /** @type {Subject} */
  const plan = { address, method, entry, source, kind, skip };
  // These unmounted bodies live in the shelf workshop. Preserve their
  // material and camera transforms when handing them to the Room.
  if (method === 'model-panel') {
    /** @type {Record<string,string>} */
    const variants = { biwa:'pipa', saz:'bouzouki', tumbi:'bouzouki', 'resonator-guitar':'resonator',
      kaval:'ney', quena:'ney', khaen:'sho' };
    const body = variants[source] || source;
    if (['pipa','bouzouki','tres','theorbo','resonator','guqin','qanun','pedal-steel','melodica','ney','sho',
         'santur','gyil','haegeum','gayageum','janggu','guiro','washboard','sleigh-bells','jaw-harp','cuica',
          'shaker','darbuka','djembe','frame-drum','cajon','claves','triangle'].includes(body))
      return { ...plan, study: serialise(study(body)) };
  }
  if (!instruments.has(kind)) return plan;
  /** @type {Record<string, {type:string,of:string,after?:string,height:number,width:number}>} */
  const parts = readParts(kind);
  /** @type {{family:string, draw:{piece:number,holder?:boolean,of:string,at:number[],axis?:string,size?:number[],rings?:number[][]}[], play?:{kind:string}, stand?:{pose:{x:number,y:number,z:number,tip:number,roll:number}}}} */
  const { family, draw, play, stand } = assembleRoom(parts);
  if (stand && method === 'model-panel' && ['tenor-trombone','violin','steel-guitar','plucked-cello','harmonica'].includes(kind)) {
    const fit = fittings(kind, source, draw, stand.pose, skip);
    plan.extras = serialise(fit.rows);
    if (fit.bell) plan.bell = fit.bell;
  }
  // The Room whistle is a bellows and a short nozzle. Its panel has the
  // instrument's unmounted tube, beak and six open holes, in Room units.
  if (family === 'woodwind' && parts.pump) return { ...plan, meshes: tinWhistle().map(({ mesh, material }) => ({ mesh, material })) };
  // A bow, pick or beater is assembled after the sounding members. Use
  // the breakaway group, including its fixed pivot. Keyboard hammers and
  // the gut frets of a viol are internal members, not percussion sticks.
  const tools = Object.values(parts).filter(p =>
    (family === 'string' && p.type === 'bow') ||
    (family === 'drum' && p.type === 'stick') ||
    (family === 'guitar' && p.type === 'pick') ||
    ((family === 'struck' || family === 'guitar') && p.type === 'mallet'));
  const last = Math.max(...draw.map(q => q.holder ? -1 : q.piece));
  // Some players share the instrument body, so detaching its holder
  // alone won't remove them. Each windfinger group starts with the port
  // itself, followed by a socket, spring and pad.
  const ports = Object.values(parts).filter(p => p.type === 'hole' && parts[p.after || '']?.type === 'windfinger');
  const jets = family === 'woodwind' && play?.kind === 'bars';
  const rack = parts.shuttle && parts.rack;
  const clamp = family === 'struck' && stand && parts.stand;
  // A tall drum stand carries the shell up on a pole. A low cradle
  // belongs to the drum. The bell's clamp sits just above its post.
  const tripod = family === 'drum' && parts.stand && parts.stand.height > parts.stand.width;
  // A spiral on a turntable is a separate solid between its base and
  // the microphone assembly. Keep the complete shell including its lip.
  const shell = parts.mic && draw.find(q => q.of === parts.shell?.of);
  const tether = parts.tether && draw.find(q => q.of === parts.tether?.of);
  draw.forEach((q, i) => {
    if (q.holder) return; // detached in the look
    const n = q.piece, port = ports[n - (last + 1 - ports.length)];
    if (n > last - tools.length ||
        (port && q.of !== port.of) ||
        (jets && (n === last || (parts.rail && n === last - 1) || (parts.shelf && n < 0))) ||
        (shell && n !== shell.piece) ||
        (rack && (n < 0 || n === last)) ||
        (parts.player?.type === 'lips' && n < 0 && !(kind === 'tenor-trombone' && q.of === 'silver')) ||
        (tether && n <= tether.piece) ||
        (tripod && (n < 0 || (parts.bell && n === 0))) ||
        (family === 'struck' && parts.mount && n < 0) ||
        (clamp && (n < 0 || (n === 0 && q.axis === 'z' && q.at[0] === 0))))
      skip.push('near' + i);
  });
  return plan;
}
