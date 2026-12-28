// What the screen's scripts share as globals, for TypeScript's checker (tsconfig.json). Not loaded by the page.
declare var module: { exports: any } | undefined;
declare var S88L10n: { paths: Record<string,string>; t(id: string, args?: Record<string, string | number>): string; has(id:string): boolean };
declare function require(id: string): any;
// the screen's other modules (each file's own window.S88X), and what the hosts give
/** the engine's backend in a browser (ui/web-backend.js) or on the native machine (src/machine/js/host.js); none in the plugin */
declare var S88SoundBuffer: any;
/** what is said when something goes wrong (ui/faults.js): loaded first in every page, room, worker and audio worklet; not in node */
declare var S88Faults: any;
declare var S88SoundCarry: any;
declare var S88Rehearsal: any;
declare var S88Web: S88WebApi | undefined;
/** the VSE-88's calls (ui/os/video/vse.js) */
declare var S88Vse: S88VseApi;
/** the VSE-88's module factory, once ui/vse88.js has loaded */
declare var VSE88: VseFactory | undefined;
/** the plugin's web view (JUCE), only there */
declare var __JUCE__: JuceGlobal | undefined;
/** CPU A's natives, only on the native machine */
declare var __s88: S88Natives;
/** claude.ai's page API, only inside an artifact */
declare var claude: ClaudeHost | undefined;
declare var webkitAudioContext: typeof AudioContext;
