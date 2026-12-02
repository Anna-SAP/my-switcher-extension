#!/usr/bin/env node
// Usage: node scripts/set-version.mjs <major.minor.patch>
// Writes one version into every file that carries it, so the extension
// (shown in the browser's extension page), package.json and the release tag
// always agree.

import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const version = process.argv[2];

// Chrome only accepts dot-separated integers in the manifest version.
if (!/^\d+\.\d+\.\d+$/u.test(version ?? '')) {
  console.error('Usage: node scripts/set-version.mjs <major.minor.patch>');
  process.exit(1);
}

function updateJsonFile(relativePath, update) {
  const filePath = path.join(rootDir, relativePath);
  const json = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  update(json);
  fs.writeFileSync(filePath, `${JSON.stringify(json, null, 2)}\n`);
  console.log(`${relativePath}: ${version}`);
}

for (const manifestPath of ['extension/manifest.json', 'extension/manifest.firefox.json', 'package.json']) {
  updateJsonFile(manifestPath, (json) => {
    json.version = version;
  });
}

updateJsonFile('package-lock.json', (json) => {
  json.version = version;
  if (json.packages?.['']) {
    json.packages[''].version = version;
  }
});
