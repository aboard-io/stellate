export * from './bind.js';
export * from '../../ui/lib/audio-visuals/index.js';
/** Load the Plain DOM controls. Rejects outside a browser. */
export declare function loadPlain(): Promise<typeof import('../../ui/lib/plain/index.js')>;
/** Shared colors for audio parameters by role. */
export declare const HUES: Readonly<Record<'level' | 'tone' | 'pitch' | 'time' | 'space' | 'grit' | 'move' | 'voice' | 'plain', string>>;
