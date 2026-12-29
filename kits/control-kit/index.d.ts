export * from './bind.d.ts';
export * from '../../ui/lib/audio-visuals/index.d.ts';
export declare function loadPlain(): Promise<typeof import('../../ui/lib/plain/index.d.ts')>;
export declare const HUES: Readonly<Record<'level' | 'tone' | 'pitch' | 'time' | 'space' | 'grit' | 'move' | 'voice' | 'plain', string>>;
