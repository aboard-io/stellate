// @ts-check
// zoom-atlas/app: an atlas without the map, for shells of lists and open places. types/app.d.ts. MIT
import { FaultError as AtlasError } from '../../command-graph/faults.js';
import { definePlugin } from './core/plugin.js';
import { defineShell } from './core/shell.js';
import { defineTheme } from './look/theme.js';
import { createApp as make, defaults } from './page/app.js';
import { fromPages } from './sources/pages.js';
import { fromRows, fromTree } from './sources/rows.js';
import { fromServer } from './sources/server.js';

/** @type {typeof import('../../../../types/app.js').createApp} */
const createApp = (el, o) => make(el, o);
export { AtlasError, createApp, defaults, definePlugin, defineShell, defineTheme, fromPages, fromRows, fromServer, fromTree };
