// Unit tests for SPL Language Infrastructure (tools/spl/{lexer,parser,analyzer}.mjs)
// and closed-loop verification + schema generation (tools/spl_verify.mjs, tools/spl_schema.mjs).
//   node tests/spl-lang.test.mjs

import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { lex } from '../tools/spl/lexer.mjs';
import { parse } from '../tools/spl/parser.mjs';
import { analyze } from '../tools/spl/analyzer.mjs';
import { verifySplSource, verifySplFile } from '../tools/spl_verify.mjs';
import { buildSpec, buildGuide } from '../tools/spl_schema.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let passed = 0;
const T = async (name, fn) => { await fn(); passed++; console.log('ok  ' + name); };

await T('lexer: spans, comments, metadata pragmas, strings, and unclosed string errors', () => {
  const src = '# @title Warm Echo\n# @icon fx:ECHO\nlet x = 1.5e-2\nsay "hello\\nworld"\n';
  const r = lex(src);
  assert.deepStrictEqual(r.diagnostics, []);
  assert.strictEqual(r.meta.title, 'Warm Echo');
  assert.strictEqual(r.meta.icon, 'fx:ECHO');
  const num = r.tokens.find(t => t.type === 'num');
  assert.strictEqual(num.value, 0.015);
  assert.strictEqual(num.line, 3);
  assert.strictEqual(num.col, 9);
  const bad = lex('say "unterminated');
  assert.strictEqual(bad.diagnostics[0].code, 'E_LEX_UNCLOSED_STRING');
  const sq = lex("let s = 'hi'");
  assert.strictEqual(sq.diagnostics[0].code, 'E_LEX_CHAR');
  assert(/double quotes/.test(sq.diagnostics[0].hint));
});

await T('parser: nested control flow, multiline maps/lists, commands, and unclosed block detection', () => {
  const src = `
use "theory"
def add2(a, b)
  if a > 0
    return a + b
  else
    return b
  end
end
let m = {
  items: [1, 2, 3],
  val: add2(2, 3)
}
song.bpm value=124
`;
  const r = parse(src);
  assert.deepStrictEqual(r.diagnostics, []);
  assert.strictEqual(r.ast.body.length, 4);
  assert.strictEqual(r.ast.body[1].kind, 'DefStmt');
  assert.strictEqual(r.ast.body[3].kind, 'CommandStmt');
  assert.strictEqual(r.ast.body[3].command, 'song.bpm');

  const unclosed = parse('if true\n  say 1\n');
  assert(unclosed.diagnostics.some(d => d.code === 'E_SYN_UNCLOSED_BLOCK'));
});

await T('analyzer: catches unknown command, bad library, bad icon, and gives did-you-mean hints', () => {
  const bad = analyze(`
# @icon studioEst
use "theori"
song.bpn value=120
`, { rootDir: ROOT });
  assert(!bad.ok);
  const ic = bad.errors.find(e => e.code === 'E_META_ICON');
  assert(ic && /studioEast/.test(ic.hint || ''), 'suggests studioEast');
  const ul = bad.errors.find(e => e.code === 'E_USE_UNKNOWN');
  assert(ul && /theory/.test(ul.hint || ''), 'suggests theory');
  const cmd = bad.errors.find(e => e.code === 'E_CMD_UNKNOWN');
  assert(cmd && /song\.bpm/.test(cmd.hint || ''), 'suggests song.bpm');
});

await T('analyzer: enforces effect DSP-88 contracts (max knobs, delay line refs, no atan2)', () => {
  const badEff = analyze(`
effect "BROKEN"
  knob GAIN = 150
  line d1 = 30
  let y = tap(d2, 0.1) + atan2(left, right)
  left = y
  right = y
end
`, { rootDir: ROOT });
  assert(!badEff.ok);
  const codes = new Set(badEff.errors.map(e => e.code));
  assert(codes.has('E_EFFECT_KNOB_RANGE'), 'catches knob default > 100');
  assert(codes.has('E_EFFECT_MAX_DELAY'), 'catches > 25.6s delay');
  assert(codes.has('E_EFFECT_LINE_REF'), 'catches undeclared delay line d2');
  assert(codes.has('E_EFFECT_NO_ATAN2'), 'catches disallowed atan2');
});

await T('effects: native control panels can exceed the DSP-88 register limit', async () => {
  const knobs = Array.from({ length: 17 }, (_, i) => '  knob K' + i + ' = 50').join('\n');
  const chip = analyze(`effect LIMIT\n${knobs}\n  left = K0\nend`, { rootDir: ROOT });
  assert(chip.errors.some(e => e.code === 'E_EFFECT_MAX_KNOBS'));

  const file = 'ui/spl/effects/modulation/modlab.spl';
  const native = await verifySplFile(file, { rootDir: ROOT });
  assert.equal(native.ok, true, JSON.stringify(native));
  assert.deepEqual(native.diagnostics, []);
  assert.equal(native.compile.details.native, 'MODLAB');
  assert(native.compile.details.knobs > 16);
  assert.equal(native.audio, null);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 's88-native-'));
  try {
    const audition = path.join(dir, 'audition.wav');
    const result = await verifySplFile(file, { rootDir: ROOT, audition });
    assert.equal(result.ok, false);
    assert.match(result.compile.error, /native engine/);
    assert.equal(fs.existsSync(audition), false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

await T('analyzer: enforces instrument BUILT contracts (part kinds, control length, exp range)', () => {
  const badInst = analyze(`
use "instrument"
let i = instrument("BAD")
part(i, "h", "hamer", {}, [])
part(i, "s", "string.wave", {}, [])
excite(i, "h", "missing")
control(i, "TOOLONGNAME", "tip", 0.5, [move("s", "loss", 0, 1, "exp")])
design.instrument instrument=i
`, { rootDir: ROOT });
  assert(!badInst.ok);
  const codes = new Set(badInst.errors.map(e => e.code));
  assert(codes.has('E_INST_PART_KIND'), 'catches unknown part kind hamer');
  assert(codes.has('E_INST_PART_REF'), 'catches missing part ref');
  assert(codes.has('E_INST_CTRL_NAME'), 'catches >8 char control name');
  assert(codes.has('E_INST_EXP_RANGE'), 'catches exp curve starting at 0');
});

await T('verifier: compiles and audio-probes an LLM-authored effect template and writes WAV audition', async () => {
  const wav = path.join(os.tmpdir(), 's88_test_chorus.wav');
  try {
    const eff = `
# @title Warm Chorus
# @insert WARM CHORUS
# @icon fx:MODLAB
effect "WARM CHORUS"
  about "Stereo modulated delay."
  knob RATE = 35
  knob DEPTH = 45
  knob MIX = 50
  control RATE "Rate" exp 0.1 6 "Hz" "Speed."
  control DEPTH "Depth" linear 0 100 "%" "Depth."
  control MIX "Mix" linear 0 100 "%" "Mix."
  line dL = 0.05
  line dR = 0.05

  let ph = phaseHz(scaled(RATE))
  let mod = sinTurns(ph) * (0.001 + 0.008 * DEPTH)
  let wetL = tap(dL, 0.015 + mod)
  let wetR = tap(dR, 0.015 - mod)
  write(dL, left)
  write(dR, right)
  left = left + (wetL - left) * MIX
  right = right + (wetR - right) * MIX
end
`;
    const r = await verifySplSource(eff, { rootDir: ROOT, audition: wav });
    assert.strictEqual(r.ok, true, JSON.stringify(r, null, 2));
    assert.strictEqual(r.kind, 'effect');
    assert(r.compile.details.instructions > 0);
    assert.strictEqual(r.audio.nanCount, 0);
    assert(r.audio.wetDiffRms > 0.001, 'effect modifies audio');
    assert(fs.existsSync(wav) && fs.statSync(wav).size > 44, 'WAV written');
  } finally {
    if (fs.existsSync(wav)) fs.unlinkSync(wav);
  }
});

await T('verifier: passes real shipped effect, instrument, studio, and genre room files', async () => {
  for (const rel of [
    'ui/spl/effects/string/string.spl',
    'ui/spl/instruments/struck-string.spl',
    'ui/spl/studios/horns.spl',
    'ui/spl/studios/melody.spl',
    'ui/spl/studios/genres.spl',
  ]) {
    const r = await verifySplFile(rel, { rootDir: ROOT });
    assert.strictEqual(r.ok, true, rel + ' failed: ' + JSON.stringify(r.diagnostics.concat(r.compile.error ? [r.compile.error] : [])));
  }
});

await T('effects: oversample blocks, and states and lines of a function, a repeat and a faster block', async () => {
  const body = src => 'effect X\n' + src + '\nend\n';
  const good = parse(body('def comb(x, hz)\n  line loop = 0.03\n  state low = 0\n  low = low + 0.5 * (tapSamples(loop, sr / hz) - low)\n  write(loop, x + low * 0.8)\n  return low\nend\nlet s = 0\nfor i in 0..3\n  state e = 0\n  e = e + 0.1 * (left - e)\n  s = s + comb(e, 200 * (i + 1))\nend\noversample 4\n  state d = 0\n  d = saturate(s * 3 + d * 0.1)\n  left = d\nend'));
  assert.deepStrictEqual(good.diagnostics, []);
  const block = good.ast.body[0].body.find(s => s.kind === 'OversampleStmt');
  assert.strictEqual(block.rate, 4);
  assert.deepStrictEqual(block.body.map(s => s.kind), ['EffectDecl', 'AssignStmt', 'AssignStmt']);
  const r = await verifySplSource(body('def one(x)\n  line d = 0.1\n  let y = tap(d, 0.01)\n  write(d, x)\n  return y\nend\noversample 2\n  state z = 0\n  z = saturate(left + z * 0.5)\n  left = z\nend\nleft = one(left)'), { filename: 'x.spl', rootDir: ROOT });
  assert.strictEqual(r.ok, true, JSON.stringify(r));
  const bad = parse(body('oversample 3\n  left = saturate(left)\nend'));
  assert.strictEqual(bad.diagnostics[0].code, 'E_EFFECT_OVERSAMPLE');
  assert.strictEqual(bad.diagnostics[0].line, 2);
});

await T('schema: kits/spl-kit/spec.json and SPL-LLM-GUIDE.md match live codebase', () => {
  const spec = buildSpec();
  assert(Object.keys(spec.commands).length > 100, 'extracted >100 commands');
  assert(Object.keys(spec.libraries).length > 20, 'extracted >20 libraries');
  assert(spec.domains.effect.chipOps.length > 30, 'extracted >30 effect chip ops');
  assert(spec.domains.instrument.parts.resonators.length >= 10, 'extracted resonators');
  const curSpec = fs.readFileSync(path.join(ROOT, 'kits/spl-kit/spec.json'), 'utf8');
  const curGuide = fs.readFileSync(path.join(ROOT, 'docs/llm/SPL-LLM-GUIDE.md'), 'utf8');
  assert.strictEqual(curSpec, JSON.stringify(spec, null, 2) + '\n', 'SPL kit specification current');
  assert.strictEqual(curGuide, buildGuide(spec), 'SPL-LLM-GUIDE.md current');
});

console.log(`${passed} passed`);
