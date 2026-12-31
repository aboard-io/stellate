// @ts-check
// zoom-atlas/core: what needs no page. Sources, themes and layouts, and marks as SVG or as letters. types/core.d.ts. MIT
import { FaultError as AtlasError } from '../../command-graph/faults.js';
import { read } from './core/data.js';
import { laid } from './core/laid.js';
import { definePlugin } from './core/plugin.js';
import { defineShell } from './core/shell.js';
import { drawing } from './draw/pen.js';
import { svg } from './draw/svg.js';
import { check } from './look/check.js';
import { compile } from './look/compile.js';
import { sheetOf } from './look/css.js';
import { defineTheme } from './look/theme.js';
import { layouts } from './plugins/layouts.js';
import { fromCommands } from './sources/commands.js';
import { fromPages } from './sources/pages.js';
import { fromRows, fromTree } from './sources/rows.js';
import { fromServer } from './sources/server.js';
import { default as circuit } from './themes/circuit.js';
import { black, white } from './themes/grounds.js';
import { default as newspaper } from './themes/newspaper.js';
import { default as paper } from './themes/paper.js';
import { default as storybook } from './themes/storybook.js';

/** the themes that come with it, by name */
const themes = Object.freeze({ paper, white, black, newspaper, circuit, storybook });

export {
  AtlasError, check, compile as look, definePlugin, defineShell, defineTheme, drawing as pen, fromCommands, fromPages, fromRows, fromServer, fromTree, laid,
  layouts, read, sheetOf as css, svg, themes,
};
