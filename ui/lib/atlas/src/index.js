// @ts-check
// zoom-atlas: the public door, with the map. What is not here is not public. types/index.d.ts. MIT
import { FaultError as AtlasError } from '../../command-graph/faults.js';
import { definePlugin } from './core/plugin.js';
import { defineShell } from './core/shell.js';
import { defineTheme } from './look/theme.js';
import { createApp, defaults } from './page/app.js';
import { editor } from './page/commands.js';
import { mountMap } from './page/map.js';
import { fromCommands } from './sources/commands.js';
import { fromPages } from './sources/pages.js';
import { fromRows, fromTree } from './sources/rows.js';
import { fromServer } from './sources/server.js';

/** @type {typeof import('../../../../types/index.js').createAtlas} */
const createAtlas = (el, o) => createApp(el, o, { map: mountMap });

/** @type {typeof import('../../../../types/index.js').createCommandAtlas} */
function createCommandAtlas(el, source, options = {}) {
  const { kind, placements, views, renderers, ...atlas } = options;
  const data = fromCommands(source, options);
  const { commandMap, commandView, commandViews } = data;
  try {
    const use = [editor(data, commandViews, atlas.words), ...atlas.use || []];
    const app = createAtlas(el, { ...source.history && { history: source.history }, ...atlas, data, use });
    const destroy = app.destroy;
    return Object.assign(app, { commandMap, commandView, commandViews, destroy() { data.close(); destroy(); } });
  } catch (error) { data.close(); throw error; }
}
export { AtlasError, createAtlas, createCommandAtlas, defaults, definePlugin, defineShell, defineTheme, fromCommands, fromPages, fromRows, fromServer, fromTree };
