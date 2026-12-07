import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'line-count-'));
const f = path.join(dir, 'a.txt');
fs.writeFileSync(f, 'one\ntwo\nthree\n');
const index = fileURLToPath(new URL('./index.mjs', import.meta.url));
const r = spawnSync(process.execPath, [index, f], { encoding: 'utf8' });
assert.equal(r.stdout.trim(), '3');
fs.rmSync(dir, { recursive: true, force: true });
