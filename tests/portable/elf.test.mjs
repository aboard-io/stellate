import assert from 'node:assert/strict';
import test from 'node:test';
import { checkElf } from '../../tools/targets/portable.mjs';

const report = `
  Class: ELF64
  Data: 2's complement, little endian
  Machine: AArch64
  0x0001 (NEEDED) Shared library: [libc.so.6]
  0x0001 (NEEDED) Shared library: [libm.so.6]
  0x0020: Name: GLIBC_2.17 Flags: none Version: 2
  0x0030: Name: GLIBC_2.35 Flags: none Version: 3
  1: 0000000000000000   0 FUNC GLOBAL DEFAULT UND free@GLIBC_2.17 (2)
  2: 0000000000001abc  20 FUNC GLOBAL DEFAULT 12 move_plugin_init_v2
`;

test('only a compatible ARM library with one exported entry can be packed', () => {
  checkElf('dsp.so', report);
  for (const bad of ['GLIBC_2.36', 'GLIBC_PRIVATE', 'GLIBCXX_3.4', 'CXXABI_1.3', 'GCC_3.0']) {
    assert.throws(() => checkElf('dsp.so', report.replace('GLIBC_2.35', bad)));
  }
  for (const lib of ['libstdc++.so.6', 'libgcc_s.so.1']) {
    assert.throws(() => checkElf('portable_host', report.replace('libm.so.6', lib)));
  }
  assert.throws(() => checkElf('dsp.so', report.replace('AArch64', 'X86-64')));
  assert.throws(() => checkElf('dsp.so', report.replace('move_plugin_init_v2', 'other')));
  assert.throws(() => checkElf('dsp.so', report + ' 3: 0001 30 FUNC WEAK DEFAULT 12 other\n'));
  assert.throws(() => checkElf('portable_host', report.replaceAll('Name:', '')));
});
