import type { Recording } from './record-desk.cjs';
export interface Job {
  name:string; held?:boolean; begin():Promise<void>; way():Promise<void>; check():string; show?():string;
}
export function play(options:{d:Recording; jobs:Job[]; title:string}):Promise<void>;
