interface FieldFormSection {
  name:string;
  bars:number;
  role?:string|undefined;
  with?:string[]|undefined;
  level?:number|undefined;
}
interface FieldFormOptions {
  bars:number;
  width:number;
  phrase:number;
  sections:FieldFormSection[];
  scale:number[];
}
type FieldFormEvent = {
  section:string;
  stage:'statement'|'development'|'contrast'|'return'|'resolution';
  recall:number;
  from:number;
  to:number;
}
interface Window {
  S88FieldForm:{create(options:FieldFormOptions):(frame:FieldRelationFrame,bar:number)=>FieldFormEvent};
}
