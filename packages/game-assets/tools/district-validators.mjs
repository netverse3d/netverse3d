import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { Ajv2020 } from 'ajv/dist/2020.js';
import standaloneCode from 'ajv/dist/standalone/index.js';
import equalModule from 'ajv/dist/runtime/equal.js';
import lengthModule from 'ajv/dist/runtime/ucs2length.js';
import { format } from 'prettier';

const output = new URL('../runtime/generated/district-validators.mjs', import.meta.url);

export async function districtValidatorsSource() {
  const ajv = new Ajv2020({
    strict: false,
    strictNumbers: true,
    code: { source: true, esm: true, lines: true },
  });
  const schemas = {};
  for (const [name, file] of [
    ['validateCityMap', 'city-map'],
    ['validateStreetBlock', 'street-block'],
  ]) {
    const schema = JSON.parse(
      readFileSync(new URL(`../../contracts/world/v1/${file}.schema.json`, import.meta.url)),
    );
    ajv.addSchema(schema);
    schemas[name] = schema.$id;
  }
  const length = lengthModule.default ?? lengthModule;
  const code = standaloneCode(ajv, schemas)
    .replaceAll(
      'require("ajv/dist/runtime/ucs2length").default',
      `(${length.toString().replace(/\/\/[^\n]*/g, '')})`,
    )
    .replaceAll(
      'require("ajv/dist/runtime/equal").default',
      `(${(equalModule.default ?? equalModule).toString().replace(/\/\/[^\n]*/g, '')})`,
    );
  if (/\brequire\s*\(/.test(code)) throw new Error(code.match(/require\([^)]*\)[^;]*/g).join('\n'));
  return format(
    '/* eslint-disable no-unused-vars, no-unreachable, no-redeclare, no-useless-assignment */\n' +
      code,
    { parser: 'babel', singleQuote: true, printWidth: 100 },
  );
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const source = await districtValidatorsSource();
  if (process.argv.includes('--check')) {
    if (readFileSync(output, 'utf8') !== source)
      throw new Error('District validators are stale; run validators:generate');
  } else writeFileSync(output, source);
}
