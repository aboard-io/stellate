#!/usr/bin/env node
// tools/ableton/export-als.js — CLI for exporting a Stellate 88 song JSON to an Ableton Live 12 .als set
// using the restored donor-splicing engine (ui/os/export/als.js + live-devices.js + s88-to-als.js).
// Zero external dependencies (Node built-in zlib + fs only).
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const require = createRequire(import.meta.url);
const S88Als = require("../../ui/os/export/als.js");
const S88LiveDevices = require("../../ui/os/export/live-devices.js");
const S88AlsDonor = require("../../ui/os/export/donor.js");
const S88AlsDrumRack = require("../../ui/os/export/drumrack.js");
const S88AlsFxRack = require("../../ui/os/export/fxrack.js");
const S88AlsFxRack2 = require("../../ui/os/export/fxrack2.js");
const S88AlsMasterRack = require("../../ui/os/export/masterrack.js");
const S88SubTypes = require("../../ui/os/doc/sub-types.js");
const S88ToAls = require("../../ui/os/export/s88-to-als.js");
Object.assign(globalThis, { S88Als, S88LiveDevices, S88AlsDonor, S88AlsDrumRack, S88AlsFxRack, S88AlsFxRack2, S88AlsMasterRack, S88SubTypes, S88ToAls });

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const DONOR = path.join(HERE, "donor", "Generic.als");

const USAGE = `usage: node tools/ableton/export-als.js --song <file.json> --out <file.als> [--no-gate] [--first-only]
  --song        Stellate 88 song JSON (e.g. ui/songs/river.json)
  --out         output .als path
  --first-only  export only the first section / first lane
  --no-gate     skip strict Live 12 donor/int-param/ID-uniqueness gates`;

function parseArgs(argv) {
  const a = { song: null, out: null, all: true, gate: true, help: false };
  for (let i = 0; i < argv.length; i++) {
    const v = argv[i];
    if (v === "--song" || v === "--s88") a.song = argv[++i];
    else if (v === "--out") a.out = argv[++i];
    else if (v === "--first-only") a.all = false;
    else if (v === "--all") a.all = true;
    else if (v === "--no-gate") a.gate = false;
    else if (v === "-h" || v === "--help") a.help = true;
    else throw new Error("unknown argument: " + v);
  }
  return a;
}

export async function main(argv) {
  const a = parseArgs(argv);
  if (a.help || !a.song || !a.out) { console.log(USAGE); return a.help ? 0 : 2; }
  const song = JSON.parse(readFileSync(a.song, "utf8"));
  const res = await S88ToAls.exportAls(song, { all: a.all });
  writeFileSync(a.out, res.bytes);
  console.log(`Stellate 88 -> Ableton Live 12: ${a.out} (${res.tracks} track(s), ${res.clips} clip(s), ${res.bytes.length} bytes gz)`);
  for (const l of res.left || []) console.log("  note  " + l);
  if (a.gate) {
    const { runStellateGates } = await import("./als-gate.js");
    const totalNotes = res.score.boxes.reduce((sum, b) => sum + b.lanes.reduce((s, l) => s + l.notes.length, 0), 0);
    const g = await runStellateGates(res.bytes, { expectedTracks: res.tracks, expectedNotes: totalNotes });
    for (const r of g.results) console.log(`  ${r.ok ? "pass" : "FAIL"}  ${r.name} — ${r.msg}`);
    if (!g.ok) return 1;
  }
  console.log(`\nGATE 4 — Open "${path.resolve(a.out)}" in Ableton Live 12 to confirm live load.`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).then(c => process.exit(c), e => { console.error("export failed:", e.message); process.exit(1); });
}
