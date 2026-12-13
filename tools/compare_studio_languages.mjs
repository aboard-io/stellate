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
