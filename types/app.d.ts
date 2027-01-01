// zoom-atlas/app: mount an Atlas shell without the zoomable map canvas. `shell` is required.
import type { Atlas, AtlasOptions } from './atlas.js';
import type { Shell } from './shell.js';

export { AtlasError, defaults, definePlugin, defineShell, defineTheme, fromPages, fromRows, fromServer, fromTree } from './index.js';
export function createApp(el: string | HTMLElement, o: Omit<AtlasOptions, 'shell'> & { shell: Shell | string }): Atlas;
