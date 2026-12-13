// Optional design experiment. Run from the repository root with Node, Lua
// and Python 3 installed. No song, samples or third-party libraries needed.
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { strict as assert } from 'node:assert';
import vm from 'node:vm';

const ctx = vm.createContext({ window: { S88App: {} } });
for (const file of ['core/spl', 'app/spl-catalog'])
  vm.runInContext(readFileSync('ui/os/' + file + '.js', 'utf8'), ctx);
const { S88Spl, S88App: { lossPanels } } = ctx.window;

// Render a legal snapshot of each panel for every value of each control.
// Keep all the other controls at the defaults declared in the SPL file.
const cases = [], expected = [];
for (const panel of Object.values(lossPanels)) {
  const controls = panel.map(({key, label, values, options}) => ({key, label, values, options}));
  const defaults = Object.fromEntries(panel.map(c => [c.key, c.initial]));
  for (const changed of controls) for (const value of changed.values) {
    const settings = {...defaults, [changed.key]:value};
    cases.push({controls, settings});
    for (const c of controls) {
      const i = c.values.indexOf(settings[c.key]);
      assert(i >= 0 && typeof c.options[i] === 'string', c.key);
      expected.push(c.label + ' = ' + c.options[i]);
    }
  }
}
assert(cases.length);

const spl = `for control in here.controls
  for value in control.values as i
    if value == here.settings[control.key]
      say control.label + " = " + control.options[i]
    end
  end
end`;
const output = [];
for (const snapshot of cases) {
  const r = await S88Spl.run(spl, {here:() => snapshot, song:() => ({})});
  assert(r.ok, r.error);
  assert.equal(r.cmds, 0);
  output.push(...r.out);
}
assert.deepEqual(output, expected);

// The two external interpreters run only these fixed snippets. Pass the
// catalog as data. Lua reads one UTF-8 field per line with explicit counts.
const lua = `
local function number() return assert(tonumber(io.read())) end
for example = 1, number() do
  local controls, settings = {}, {}
  for row = 1, number() do
    local c = {key=io.read(), label=io.read(), values={}, options={}}
    settings[c.key] = number()
    for i = 1, number() do
      c.values[i] = number()
      c.options[i] = io.read()
    end
    controls[row] = c
  end
  for _, control in ipairs(controls) do
    for i, value in ipairs(control.values) do
      if value == settings[control.key] then
        print(control.label .. " = " .. control.options[i])
      end
    end
  end
end`;
const fields = [cases.length];
for (const {controls,settings} of cases) {
  fields.push(controls.length);
  for (const c of controls) {
    fields.push(c.key, c.label, settings[c.key], c.values.length);
    c.values.forEach((v,i) => fields.push(v,c.options[i]));
  }
}
assert(fields.every(f => !/[\r\n]/.test(String(f))));
const python = `
import json, sys
for snapshot in json.load(sys.stdin):
    for control in snapshot["controls"]:
        current = snapshot["settings"][control["key"]]
        options = dict(zip(control["values"], control["options"], strict=True))
        print(control["label"], "=", options[current])
`;
function compare(name, args, input) {
  const result = execFileSync(name, args, {input, encoding:'utf8'});
  assert.deepEqual(result.trimEnd().split(/\r?\n/), expected, name);
}
compare('lua', ['-E', '-e', lua], fields.join('\n') + '\n');
compare('python3', ['-I', '-c', python], JSON.stringify(cases));
console.log('SPL, Lua and Python agree on %d panels, %d settings, %d displayed labels.',
  Object.keys(lossPanels).length, cases.length, expected.length);

// Can a stock Lua expression build the very same note program? The small
// adapter below runs only this fixed example, never a submitted script.
for (const file of ['micro', 'micro-note', 'spl-mangle'])
  vm.runInContext(readFileSync('ui/os/core/' + file + '.js', 'utf8'), ctx);
const { S88Note, S88Mangle } = ctx.window;
const source = readFileSync('ui/spl/mangles/drop.spl', 'utf8').trim().split('\n');
const start = source.findIndex(line => line.trim() === 'mangle DROP');
assert(start >= 0 && source.at(-1).trim() === 'end');
const lines = source.slice(start + 1, -1).map((s, i) => ({text:s.trim(), line:start + i + 2}));
const reference = S88Mangle.read('DROP', false, lines, start + 1).graph;

const build = `
local count = 0
local function node(kind, inputs)
  count = count + 1
  print("node", count, kind)
  for port, value in pairs(inputs or {}) do
    if type(value) == "number" then
      print("constant", count, port, value)
    else
      print("wire", count, port, value.id)
    end
  end
  return {id = count}
end
local function snap(a) return node("SNAP", {a=a}) end
local function same(a,b) return node("SAME", {a=a, b=b}) end
local function pick(test,a,b) return node("PICK", {["if"]=test, a=a, b=b}) end
local function output(note) node("OUT", {note=note}) end

local note = node("NOTE")
output(pick(same(snap(note), note), note, -1))
`;
const records = execFileSync('lua', ['-E', '-e', build], {encoding:'utf8'});
const graph = {knobs:[], defaults:[], nodes:[], wires:[]};
for (const line of records.trim().split(/\r?\n/)) {
  const [op, id, field, value] = line.split('\t');
  if (op === 'node') graph.nodes.push({id, type:field, p:{}});
  else if (op === 'constant') graph.nodes.at(-1).p[field] = Number(value);
  else {
    assert.equal(op, 'wire');
    graph.wires.push({from:value, out:'v', to:id, in:field});
  }
}
function compile(input) {
  const result = S88Note.compile(input, 'DROP');
  assert(result.ok, result.error);
  return result.prog;
}
const program = compile(graph);
assert.deepEqual(program, compile(reference));
const scale = [0, 2, 4, 5, 7, 9, 11];
for (let key = 0; key < 12; ++key) for (let pitch = 0; pitch < 128; ++pitch) {
  const [out] = S88Note.run(program, [pitch, 100, 0, 12], 0, key, scale, null);
  assert.equal(out, scale.includes((pitch - key + 12) % 12) ? pitch : -1);
}
console.log('DROP matches instruction for instruction (%d instructions), across all 128 pitches and 12 major keys.', program.nm.length);
