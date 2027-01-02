interface FieldPlayer {
  i:number; role:FieldRole; line:Note[]; starts:number[];
}
interface FieldRelationFrame {
  players:FieldPlayer[];
  turn:{lead:number;answer:number;step:number;bars?:number;position?:number};
}
interface FieldRelationOptions {
  mode:string; amount:number; from:number; to:number;
  silent?:boolean;
  scales?:(number[]|undefined)[];
  register?:(role:FieldRole,n:number)=>number;
  bar:number; width:number; practices:string[]; scale:number[];
}
type FieldRelationResult = {
  mode:string; from:number; to:number; step:number; changed:boolean;
}
interface FieldRecommendation {
  mode:string; changed:number; windows:number; start:number; score:number; reason:string;
  edits:{timing:number;pitch:number;length:number;level:number};
}
interface Window {
  S88FieldRelations:{
    modes:string[];
    rank(frames:FieldRelationFrame[],options:FieldRelationOptions):FieldRecommendation[];
    apply(frame:FieldRelationFrame,options:FieldRelationOptions):FieldRelationResult;
  };
}
