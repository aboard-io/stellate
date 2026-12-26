// The parts of the map library (ui/lib/atlas) that the Map and the library beside the song are made of, under the names
// that the page's scripts know. S88Rooms.need('atlas-parts.mjs') has them.
import * as access from './lib/atlas/access.js';
import * as atlas from './lib/atlas/atlas.js';
import * as columnsView from './lib/atlas/columns-view.js';
import * as columns from './lib/atlas/columns.js';
import * as commands from './lib/atlas/commands.js';
import * as docView from './lib/atlas/doc-view.js';
import * as sheetView from './lib/atlas/sheet-view.js';
import * as space from './lib/atlas/space.js';

Object.assign(globalThis, {
  S88AtlasAccess: access,
  S88Atlas: atlas,
  S88AtlasColumns: columns,
  S88AtlasColumnsView: columnsView,
  S88AtlasCommands: commands,
  S88AtlasDoc: docView,
  S88AtlasSheetView: sheetView,
  S88AtlasSpace: space
});
