// SPDX-License-Identifier: MIT
// Clang emits a guarded initializer in *each* object including Forms.h.
// For the plug-in build only, give the arrays one definition and expose
// their exact bounds everywhere else (several users call std::size).
import fs from 'node:fs';
import path from 'node:path';
const [source, out] = process.argv.slice(2);
if (!source || !out) throw Error('Expected source and output paths');
const original = fs.readFileSync(source, 'utf8');
const header = path.join(out, 'PlugForms.h');
/** @param {string} file @param {string} data */
const write = (file, data) => {
  if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== data) fs.writeFileSync(file, data);
};
const declarations = original.replace(/inline const (\w+ \w+)\[\] = \{([^;]+)\};/g, (_, name, body) => {
  let depth = 0, n = 0;
  for (const c of body.trim().replace(/,$/, '')) {
    if ('({'.includes(c)) depth++;
    if (')}'.includes(c)) depth--;
    if (c === ',' && !depth) n++;
  }
  if (depth) throw Error(name);
  return 'extern const ' + name + '[' + (n + 1) + '];';
});
if (declarations.includes('inline const') || declarations === original) throw Error('Unexpected Forms.h');
write(header, declarations.replace('#include "Bodies.h"', '#include "table/Bodies.h"'));
write(path.join(out, 'PlugForms.cpp'), original.replace('#pragma once', '')
  .replace('#include "Bodies.h"', '#include "PlugForms.h"')
  .replaceAll('inline const ', 'const ')
  .replace(/^\s*enum .*$/gm, ''));
write(path.join(out, 'forms.json'), JSON.stringify({version: 0, roots: [
  {type: 'file', name: source, 'external-contents': header},
]}));
