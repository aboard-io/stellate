// @ts-check
// THE BRIDGE: the parts under the names that scripts of a page know them by. It is for the pages of today, and goes when
// they do. A page has it before its own script, which waits with `defer` or is a module itself:
//   <script type="module" src="lib/atlas/bridge.js"></script><script defer src="atlas-page.js"></script>
// MIT
import * as parts from './index.js';

Object.assign(globalThis, {
  S88SurfaceCore: parts.camera,
  S88AtlasMath: parts.math,
  S88AtlasReading: parts.reading,
  S88AtlasSheet: parts.sheet,
  S88AtlasLock: parts.lock,
  S88AtlasSpace: parts.space,
  S88AtlasSpatial: parts.spatial,
  S88AtlasScene: parts.scene,
  S88AtlasCommands: parts.commands,
  S88AtlasModel: parts.model,
  S88AtlasGL: parts.gl,
  S88Atlas: parts.atlas,
  S88AtlasColumns: parts.columns,
  S88AtlasColumnsView: parts.columnsView,
  S88AtlasAccess: parts.access,
  S88AtlasDoc: parts.docView,
  S88AtlasStrip: parts.strip,
  S88AtlasData: parts.dataView,
  S88AtlasSheetView: parts.sheetView,
  S88AtlasLinks: parts.links,
  S88AtlasTies: parts.ties,
  S88AtlasFind: parts.find,
  S88AtlasAbreast: parts.abreast,
  S88AtlasScope: parts.scope,
  S88AtlasSourceHttp: parts.sourceHttp,
  S88AtlasText: parts.textView,
  S88AtlasMarks: parts.marks,
  S88AtlasRich: parts.rich,
  S88AtlasPeers: parts.peers,
  S88AtlasPeerLink: parts.peerLink,
  S88AtlasTalk: parts.talk,
  S88AtlasTalkView: parts.talkView,
  S88AtlasPeople: parts.peopleView,
  S88AtlasTerm: parts.term,
  S88AtlasDensity: parts.density,
  S88AtlasTime: parts.time,
  S88AtlasWhen: parts.when,
  S88AtlasLibrary: parts.library,
  S88AtlasCore: parts.core,
});
