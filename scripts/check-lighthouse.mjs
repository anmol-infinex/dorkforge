import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const files = process.argv.slice(2);
assert.ok(files.length, 'Pass one or more Lighthouse JSON report paths');
let passed = true;
for (const path of files) {
  const report = JSON.parse(readFileSync(path, 'utf8'));
  for (const category of [
    'performance',
    'accessibility',
    'best-practices',
    'seo',
  ]) {
    const score = report.categories?.[category]?.score;
    console.log(
      path +
        ' ' +
        category +
        ' ' +
        (score == null ? 'unavailable' : score * 100),
    );
    if (typeof score !== 'number' || score < 0.95) passed = false;
  }
}
if (!passed) process.exitCode = 1;
