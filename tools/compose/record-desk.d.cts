export type Played = {n:number; at:number};
export interface Recording {
  p: {press(k:string):Promise<void>; find(k:string):unknown; pick(k:string,word:string):Promise<void>};
  M: {transport:{quant:number}};
  hand: DeskHand;
  run(id:string, args:object): unknown;
  pat(): DeskPattern;
  read(line:string): Played[];
  now(): Played[];
  fresh(line?:string): Promise<void>;
  perform(notes:Played[], opts?:{wrong?:number[]; early?:number; sloppy?:number}): Promise<unknown>;
  cut(keys:string,id:string): Promise<void>;
  rub(which:(note:DeskNote)=>boolean): Promise<void>;
  nudge(i:number,to:number): Promise<void>;
  until(step:number): Promise<void>;
}
export function recordDesk(): Promise<Recording>;
