// What the screen's scripts share as globals, for TypeScript's checker (tsconfig.json). Not loaded by the page.
declare var module: { exports: any } | undefined;
declare function require(id: string): any;
// the screen's other modules (each file's own window.S88X), and what the hosts give
/** the engine's backend in a browser (ui/web-backend.js) or on the native machine (src/machine/js/host.js); none in the plugin */
declare var S88SoundBuffer: any;
declare var S88Ahead: any;
declare var S88Status: any;
declare var S88Automation: any;
declare var S88StickyData: { fxStickies: any[]; modStickies: any[] };
/** what is said when something goes wrong (ui/faults.js): loaded first in every page, room, worker and audio worklet; not in node */
declare var S88Faults: any;
interface GlitchRow {
  ms: number; time: string; release: string; browser: string;
  kind: 'gap' | 'slow' | 'jump' | 'silence'; count: number; amount: number;
  blocks: number; call: string; callMs: number; bar: number | null;
  view: string; size: string; press: number | null; scroll: number | null;
  scrolling: boolean; command: string; commandAgo: number | null; songAgo: number | null;
  stall: number; avg: number; peak: number; heap: number | null;
}
declare var S88Glitches: {
  list: GlitchRow[]; text(): string; reset(): void; stood(state: string): void; command(id: string): void;
  status(at: number, data: any, bar?: number): void;
};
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
