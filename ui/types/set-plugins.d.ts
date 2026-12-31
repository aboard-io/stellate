/** Product ID, name, component subtype and knob addresses in the native bank. */
declare var S88PartsMap: Record<string,[string,string,string,[string,string,number,number[],number][]]>;
declare var S88PluginBank: {macros:Record<string,Record<string,string>>,count:number,samples:string[],tables:string[]};
declare var S88AudioTemplate: string;
declare var S88SetPlugins: typeof import('../os/export/plugins.js');

/** The cards of hosted plug-ins (ui/daw-plugins.js), as the DAW page's grid uses them */
interface S88PluginCards {
  buildModule(g: { U: { t: number } }): object[];
  heard(event: S88PluginHostEvent): void;
}
declare var S88Plugins: S88PluginCards;
