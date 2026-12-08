import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import os from 'node:os';

export const defaultStore = () =>
  process.env.TOOLSTORE ?? path.join(os.homedir(), '.multi-bots-toolstore');

export const DENIED = 'no such tool';
const NAME = /^[a-z][a-z0-9-]{1,40}$/;
const WORKER = /^[a-z][a-z0-9-]{1,30}$/;
const TASK = /^[A-Za-z0-9_-]{1,80}$/;

const regPath = (s) => path.join(s, 'registry.json');
const readReg = (s) =>
  fs.existsSync(regPath(s)) ? JSON.parse(fs.readFileSync(regPath(s), 'utf8')) : { tools: {} };
const writeReg = (s, reg) => {
  fs.mkdirSync(s, { recursive: true });
  fs.writeFileSync(regPath(s), JSON.stringify(reg, null, 2));
};
const toolDir = (s, name) => path.join(s, 'tools', name);

export function audit(store, line) {
  fs.mkdirSync(store, { recursive: true });
  fs.appendFileSync(path.join(store, 'audit.log'), `${new Date().toISOString()} ${line}\n`);
}

function files(dir, base = dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isSymbolicLink()) throw new Error(`symlink not allowed: ${p}`);
    return e.isDirectory() ? files(p, base) : [path.relative(base, p).split(path.sep).join('/')];
  }).sort();
}

export function dirHash(dir) {
  const h = crypto.createHash('sha256');
  for (const f of files(dir)) {
    h.update(`${f}\0`);
    h.update(fs.readFileSync(path.join(dir, f)));
    h.update('\0');
  }
  return h.digest('hex');
}

export const listFiles = (store, name) => files(toolDir(store, name));

export function propose(store, { name, src, description, workers, by, usage = '' }) {
  if (!NAME.test(name)) throw new Error('bad tool name');
  if (!workers.length || !workers.every((w) => WORKER.test(w))) throw new Error('bad worker list');
  for (const f of ['index.mjs', 'test.mjs']) {
    if (!fs.existsSync(path.join(src, f))) throw new Error(`${f} missing in ${src}`);
  }
  files(src);
  const dest = toolDir(store, name);
  fs.rmSync(dest, { recursive: true, force: true });
  fs.cpSync(src, dest, { recursive: true });
  const reg = readReg(store);
  reg.tools[name] = {
    description, usage, allowed_workers: [...new Set(workers)], status: 'proposed',
    proposed_by: by, approved_hash: null, approved_at: null,
  };
  writeReg(store, reg);
  audit(store, `propose ${name} by=${by} workers=${workers.join(',')}`);
  return { name, hash: dirHash(dest) };
}

export function inspect(store, name) {
  const t = readReg(store).tools[name];
  if (!t) throw new Error(DENIED);
  return { ...t, hash: dirHash(toolDir(store, name)), files: listFiles(store, name) };
}

export function pending(store) {
  return Object.entries(readReg(store).tools)
    .filter(([, t]) => t.status === 'proposed')
    .map(([name, t]) => ({ name, workers: t.allowed_workers, hash: dirHash(toolDir(store, name)) }));
}

// Tools must behave the same in any terminal: no inherited colour settings.
const plainEnv = () => {
  const { FORCE_COLOR, NODE_DISABLE_COLORS, ...rest } = process.env;
  return { ...rest, NO_COLOR: '1' };
};

export function approve(store, name, confirm) {
  const reg = readReg(store);
  const t = reg.tools[name];
  if (!t || t.status === 'retired') throw new Error(DENIED);
  const dir = toolDir(store, name);
  const before = dirHash(dir);
  if (confirm !== before.slice(0, 8)) throw new Error('confirmation does not match the tool hash');
  const r = spawnSync(process.execPath, ['test.mjs'], { cwd: dir, encoding: 'utf8', timeout: 30000, env: plainEnv() });
  if (r.status !== 0) throw new Error(`tool test failed\n${(r.stdout + r.stderr).slice(-2000)}`);
  if (dirHash(dir) !== before) throw new Error('tool files changed while testing');
  t.status = 'approved';
  t.approved_hash = before;
  t.approved_at = new Date().toISOString();
  writeReg(store, reg);
  audit(store, `approve ${name} hash=${before.slice(0, 8)}`);
}

function mutate(store, name, fn, line) {
  const reg = readReg(store);
  const t = reg.tools[name];
  if (!t) throw new Error(DENIED);
  fn(t);
  writeReg(store, reg);
  audit(store, line);
}

export function allow(store, name, worker) {
  if (!WORKER.test(worker)) throw new Error('bad worker');
  mutate(store, name, (t) => { t.allowed_workers = [...new Set([...t.allowed_workers, worker])]; },
    `allow ${name} worker=${worker}`);
}
export function deny(store, name, worker) {
  mutate(store, name, (t) => { t.allowed_workers = t.allowed_workers.filter((w) => w !== worker); },
    `deny ${name} worker=${worker}`);
}
export function retire(store, name) {
  mutate(store, name, (t) => { t.status = 'retired'; }, `retire ${name}`);
}

export const GRANT_TTL_MS = 2 * 60 * 60 * 1000;

// A grant with no readable expires_at (including files from before expiry existed) counts as expired.
function readGrant(f, now) {
  if (!fs.existsSync(f)) return null;
  try {
    const g = JSON.parse(fs.readFileSync(f, 'utf8'));
    return Date.parse(g.expires_at) > now ? g : null;
  } catch {
    return null;
  }
}

export function mint(store, task, worker, now = Date.now()) {
  if (!TASK.test(task) || !WORKER.test(worker)) throw new Error('bad task or worker');
  const f = path.join(store, 'grants', `${task}.json`);
  const live = readGrant(f, now);
  if (live) {
    if (live.worker !== worker) throw new Error('task already granted to another worker');
    return;
  }
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify({
    task, worker, minted_at: new Date(now).toISOString(), expires_at: new Date(now + GRANT_TTL_MS).toISOString(),
  }));
  audit(store, `mint task=${task} worker=${worker}`);
}

// Housekeeper: delete expired or unreadable grant files. Returns how many were removed.
export function sweep(store, now = Date.now()) {
  const dir = path.join(store, 'grants');
  if (!fs.existsSync(dir)) return 0;
  let removed = 0;
  for (const name of fs.readdirSync(dir)) {
    const f = path.join(dir, name);
    if (!name.endsWith('.json') || readGrant(f, now)) continue;
    fs.rmSync(f, { force: true });
    removed++;
  }
  if (removed) audit(store, `sweep removed=${removed} expired grants`);
  return removed;
}

function workerOf(store, task) {
  if (!TASK.test(task ?? '')) return null;
  return readGrant(path.join(store, 'grants', `${task}.json`), Date.now())?.worker ?? null;
}

export function list(store, task) {
  const worker = workerOf(store, task);
  if (!worker) return [];
  return Object.entries(readReg(store).tools)
    .filter(([, t]) => t.status === 'approved' && t.allowed_workers.includes(worker))
    .map(([name, t]) => ({ name, description: t.description }));
}

function usable(store, name, task) {
  const worker = workerOf(store, task);
  if (!worker) return { reason: 'no grant for task' };
  const t = readReg(store).tools[name];
  if (!t) return { reason: 'unknown tool' };
  if (t.status !== 'approved') return { reason: `status ${t.status}` };
  if (!t.allowed_workers.includes(worker)) return { reason: `worker ${worker} not allowed` };
  const dir = toolDir(store, name);
  if (!fs.existsSync(dir) || dirHash(dir) !== t.approved_hash) return { reason: 'files differ from approved hash' };
  return { t, dir };
}

export function describe(store, name, task) {
  const u = usable(store, name, task);
  if (!u.t) { audit(store, `denied describe ${name} task=${task} reason=${u.reason}`); return null; }
  return { name, description: u.t.description, usage: u.t.usage };
}

export function run(store, name, task, args) {
  const u = usable(store, name, task);
  if (!u.t) { audit(store, `denied run ${name} task=${task} reason=${u.reason}`); return { code: 1, error: DENIED }; }
  audit(store, `run ${name} task=${task}`);
  const r = spawnSync(process.execPath, [path.join(u.dir, 'index.mjs'), ...args], { stdio: 'inherit', env: plainEnv() });
  return { code: r.status ?? 1 };
}

export function catalog(store, task) {
  if (workerOf(store, task) !== 'toolgen') {
    audit(store, `denied catalog task=${task}`);
    return null;
  }
  return Object.entries(readReg(store).tools).map(([name, t]) => ({
    name, description: t.description, status: t.status, workers: t.allowed_workers,
  }));
}
