/// <reference path="./desks.d.ts" />
/// <reference path="./gesture-host.d.ts" />
// jobs.cjs builds this eight-track band before each rehearsal.
type Band = DeskSong & { tracks: [DeskTrack, DeskTrack, DeskTrack, DeskTrack, DeskTrack, DeskTrack, DeskTrack, DeskTrack] };
export type Player = Omit<Awaited<ReturnType<typeof import('./page.cjs').page>>, 'S'> & { S(): Band; first?:string; heard?:number[] };
export type Step = (p: Player, phone:boolean) => Promise<unknown>;
export interface Job {
  id:string; asks:string; held?:boolean; way:[string,Step][];
  lacks(song:Band, before:Band, player:Player): (string|false)[];
}
export function rehearse(jobs:Job[]):Promise<void>;
export function band(b:Pick<DeskSession,"C"|"M">):Promise<void>;
