import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as ts from '../bin/toolstore.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const example = path.join(root, 'examples', 'line-count');
const cli = path.join(root, 'bin', 'tools.mjs');

function fixture() {
  const store = fs.mkdtempSync(path.join(os.tmpdir(), 'store-'));
  const { hash } = ts.propose(store, {
    name: 'line-count', src: example, description: 'count lines in a file',
    workers: ['coder'], by: 'toolgen',
  });
  ts.mint(store, 'task_coder', 'coder');
  ts.mint(store, 'task_research', 'research');
  return { store, hash };
}
const approved = () => {
  const f = fixture();
  ts.approve(f.store, 'line-count', f.hash.slice(0, 8));
  return f;
};

test('a proposed tool is invisible and unrunnable until a person approves it', () => {
  const { store } = fixture();
  assert.deepEqual(ts.list(store, 'task_coder'), []);
  assert.equal(ts.run(store, 'line-count', 'task_coder', []).error, ts.DENIED);
});

test('only the allowed worker type sees and runs an approved tool', () => {
  const { store } = approved();
  assert.deepEqual(ts.list(store, 'task_coder').map((t) => t.name), ['line-count']);
  assert.deepEqual(ts.list(store, 'task_research'), []);
  assert.equal(ts.describe(store, 'line-count', 'task_research'), null);
  assert.ok(ts.describe(store, 'line-count', 'task_coder'));
});

test('a denied worker gets the same answer as for a tool that does not exist', () => {
  const { store } = approved();
  const denied = ts.run(store, 'line-count', 'task_research', []);
  const missing = ts.run(store, 'nope', 'task_research', []);
  assert.deepEqual(denied, missing);
});

test('a task without a grant sees nothing', () => {
  const { store } = approved();
  assert.deepEqual(ts.list(store, 'task_unknown'), []);
  assert.equal(ts.run(store, 'line-count', 'task_unknown', []).error, ts.DENIED);
});

test('a worker identity cannot be changed once a task is granted', () => {
  const { store } = approved();
  assert.throws(() => ts.mint(store, 'task_coder', 'research'), /already granted/);
});

test('editing an approved tool file stops it running and leaves an audit line', () => {
  const { store } = approved();
  fs.appendFileSync(path.join(store, 'tools', 'line-count', 'index.mjs'), '\n// tampered\n');
  assert.equal(ts.run(store, 'line-count', 'task_coder', []).error, ts.DENIED);
  assert.deepEqual(ts.list(store, 'task_coder').map((t) => t.name), ['line-count']);
  assert.match(fs.readFileSync(path.join(store, 'audit.log'), 'utf8'), /files differ from approved hash/);
});

test('proposing a new version takes the tool back to unapproved', () => {
  const { store } = approved();
  ts.propose(store, { name: 'line-count', src: example, description: 'v2', workers: ['coder'], by: 'toolgen' });
  assert.deepEqual(ts.list(store, 'task_coder'), []);
});

test('approval needs the right hash and a passing test', () => {
  const { store } = fixture();
  assert.throws(() => ts.approve(store, 'line-count', 'deadbeef'), /does not match/);
  const bad = fs.mkdtempSync(path.join(os.tmpdir(), 'bad-'));
  fs.writeFileSync(path.join(bad, 'index.mjs'), '');
  fs.writeFileSync(path.join(bad, 'test.mjs'), 'process.exit(1)');
  const { hash } = ts.propose(store, { name: 'bad-tool', src: bad, description: 'x', workers: ['coder'], by: 'toolgen' });
  assert.throws(() => ts.approve(store, 'bad-tool', hash.slice(0, 8)), /test failed/);
  assert.deepEqual(ts.list(store, 'task_coder'), []);
});

test('allow and deny change who can see an approved tool', () => {
  const { store } = approved();
  ts.allow(store, 'line-count', 'research');
  assert.equal(ts.list(store, 'task_research').length, 1);
  ts.deny(store, 'line-count', 'coder');
  assert.deepEqual(ts.list(store, 'task_coder'), []);
});

test('approving, granting, and retiring refuse to run without a terminal', () => {
  const { store } = fixture();
  for (const args of [['approve', 'line-count'], ['allow', 'line-count', 'research'], ['deny', 'line-count', 'coder'], ['retire', 'line-count'], ['audit']]) {
    const r = spawnSync(process.execPath, [cli, ...args], { env: { ...process.env, TOOLSTORE: store }, encoding: 'utf8' });
    assert.equal(r.status, 2, args[0]);
  }
  assert.deepEqual(ts.list(store, 'task_coder'), []);
});

test('the default tool store sits outside the repository', () => {
  const rel = path.relative(root, ts.defaultStore());
  assert.ok(rel.startsWith('..'), rel);
});

test('an approved tool really runs through the command line', () => {
  const { store } = approved();
  const f = path.join(store, 'in.txt');
  fs.writeFileSync(f, 'a\nb\n');
  const r = spawnSync(process.execPath, [cli, 'run', 'line-count', '--task', 'task_coder', '--', f], { env: { ...process.env, TOOLSTORE: store }, encoding: 'utf8' });
  assert.equal(r.stdout.trim(), '2');
  const no = spawnSync(process.execPath, [cli, 'run', 'line-count', '--task', 'task_research', '--', f], { env: { ...process.env, TOOLSTORE: store }, encoding: 'utf8' });
  assert.equal(no.status, 1);
  assert.match(no.stderr, /no such tool/);
});

test('only a toolgen task can see the full catalog, including tools hidden from its own worker type', () => {
  const { store } = approved();
  ts.mint(store, 'task_toolgen', 'toolgen');
  const all = ts.catalog(store, 'task_toolgen');
  assert.deepEqual(all.map((t) => t.name), ['line-count']);
  assert.deepEqual(all[0].workers, ['coder']);
  assert.equal(ts.catalog(store, 'task_research'), null);
  assert.equal(ts.catalog(store, 'task_coder'), null);
  assert.equal(ts.catalog(store, 'task_unknown'), null);
});

test('the catalog command lists tools for toolgen and refuses a coder task', () => {
  const { store } = approved();
  ts.mint(store, 'task_toolgen', 'toolgen');
  const env = { ...process.env, TOOLSTORE: store };
  const ok = spawnSync(process.execPath, [cli, 'catalog', '--task', 'task_toolgen'], { env, encoding: 'utf8' });
  assert.match(ok.stdout, /line-count\s+\[approved\]\s+workers=coder/);
  const no = spawnSync(process.execPath, [cli, 'catalog', '--task', 'task_coder'], { env, encoding: 'utf8' });
  assert.equal(no.status, 1);
});

test('a grant lasts 2 hours, then stops working and the housekeeper removes it', () => {
  const { store } = approved();
  const grant = path.join(store, 'grants', 'task_coder.json');
  const g = JSON.parse(fs.readFileSync(grant, 'utf8'));
  assert.equal(Date.parse(g.expires_at) - Date.parse(g.minted_at), 2 * 60 * 60 * 1000);
  assert.equal(ts.sweep(store, Date.parse(g.expires_at) - 1), 0);
  assert.equal(ts.sweep(store, Date.parse(g.expires_at) + 60_000), 2);
  assert.equal(fs.existsSync(grant), false);
  assert.deepEqual(ts.list(store, 'task_coder'), []);
});

test('an expired grant can be minted again, and a grant without expires_at is dead', () => {
  const { store } = approved();
  const grant = path.join(store, 'grants', 'task_coder.json');
  fs.writeFileSync(grant, JSON.stringify({ task: 'task_coder', worker: 'coder' }));
  assert.deepEqual(ts.list(store, 'task_coder'), []);
  ts.mint(store, 'task_coder', 'research');
  assert.equal(JSON.parse(fs.readFileSync(grant, 'utf8')).worker, 'research');
});
