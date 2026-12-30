// @ts-check
// zoom-atlas: the public door, with the map. What is not here is not public. types/index.d.ts. MIT
import { FaultError as AtlasError } from '../../command-graph/faults.js';
import { definePlugin } from './core/plugin.js';
import { defineShell } from './core/shell.js';
import { defineTheme } from './look/theme.js';
import { createApp, defaults } from './page/app.js';
import { mountMap } from './page/map.js';
import { fromPages } from './sources/pages.js';
import { fromRows, fromTree } from './sources/rows.js';
import { fromServer } from './sources/server.js';

/** @type {typeof import('../../../../types/index.js').createAtlas} */
const createAtlas = (el, o) => createApp(el, o, { map: mountMap });
export { AtlasError, createAtlas, defaults, definePlugin, defineShell, defineTheme, fromPages, fromRows, fromServer, fromTree };
