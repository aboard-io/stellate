// Values accessed by page callbacks in the Table touch tests.
interface TableTestWindow extends Window {
  hands: unknown[][];
  S88Doc: {undo(): void};
  S88App: {tabletop(): {things: [{kind:string,set:Record<string,number>}, ...{kind:string}[]]}};
  S88: {
    status: {tabletop:{more:number[],things:[[number]]}};
    call(name:string,...args:unknown[]):unknown;
    play():void;
    stop():void;
  };
  S88Table: {page:{
    stand:{
      spot(slot:number, at:number[]):number[];
      look(id:string):{spot(what:string,key:number):number[],keyAt(key:number):number,long(key:number):number,on(key:number,cm:number):[number,number],LEGS:number};
      close(slot:number,what:string,at:number,wide:number):void;
      touch(slot:number,x:number,y:number):{is:string,key:number}|null;
    };
    room:{at(point:number[]):[number,number],state:{goal:unknown}};
  }};
}
