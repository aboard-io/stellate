/** Product ID, name, component subtype and knob addresses in the native bank. */
declare var S88PartsMap: Record<string,[string,string,string,[string,string,number,number[],number][]]>;
declare var S88PluginBank: {macros:Record<string,Record<string,string>>,count:number,samples:string[],tables:string[]};
declare var S88AudioTemplate: string;
declare var S88SetPlugins: typeof import('../os/export/plugins.js');
