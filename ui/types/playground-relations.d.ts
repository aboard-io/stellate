interface FieldPlayer {
  i:number; role:FieldRole; line:Note[]; starts:number[];
}
interface FieldRelationFrame {
  players:FieldPlayer[];
  turn:{lead:number;answer:number;step:number;bars?:number;position?:number};
}
interface FieldRelationOptions {
  mode:string; amount:number; from:number; to:number;
  bar:number; width:number; practices:string[]; scale:number[];
}
type FieldRelationResult = {
  mode:string; from:number; to:number; step:number; changed:boolean;
}
interface Window {
  S88FieldRelations:{apply(frame:FieldRelationFrame,options:FieldRelationOptions):FieldRelationResult};
}
