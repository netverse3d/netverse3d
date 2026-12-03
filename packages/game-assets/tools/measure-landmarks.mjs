import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { auditLandmarks } from './landmark-audit.mjs';

const root = new URL('../', import.meta.url);
const dimensions = JSON.parse(readFileSync(new URL('pipeline/landmark-proportions.json', root)));
const references = JSON.parse(readFileSync(new URL('landmark-references.json', import.meta.url)));
const content = readFileSync(new URL('exported/landmark-parts.glb', root));
const report = {
  glbSha256: createHash('sha256').update(content).digest('hex'),
  ...auditLandmarks(content, dimensions, references),
};
console.log(JSON.stringify(report, null, 2));
if (report.failed || (process.argv.includes('--require-complete') && !report.complete))
  process.exitCode = 1;
