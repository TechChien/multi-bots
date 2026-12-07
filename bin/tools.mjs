#!/usr/bin/env node
import readline from 'node:readline/promises';
import fs from 'node:fs';
import path from 'node:path';
import * as ts from './toolstore.mjs';

const argv = process.argv.slice(2);
const sep = argv.indexOf('--');
const [cmd, ...rest] = sep < 0 ? argv : argv.slice(0, sep);
const passthrough = sep < 0 ? [] : argv.slice(sep + 1);
const store = ts.defaultStore();
const opt = (n) => { const i = rest.indexOf(`--${n}`); return i < 0 ? undefined : rest[i + 1]; };
const fail = (msg, code = 1) => { console.error(msg); process.exit(code); };
const humanOnly = () => {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    fail(`'${cmd}' needs a person at an interactive terminal. Ask the owner to run it.`, 2);
  }
};

try {
  switch (cmd) {
    case 'list': {
      const tools = ts.list(store, opt('task'));
      console.log(tools.length ? tools.map((t) => `${t.name}  ${t.description}`).join('\n') : 'no tools available');
      break;
    }
    case 'describe': {
      const d = ts.describe(store, rest[0], opt('task'));
      if (!d) fail(ts.DENIED);
      console.log(`${d.name}\n${d.description}\n${d.usage}`);
      break;
    }
    case 'run': {
      const r = ts.run(store, rest[0], opt('task'), passthrough);
      if (r.error) fail(r.error);
      process.exit(r.code);
      break;
    }
    case 'propose': {
      const out = ts.propose(store, {
        name: rest[0], src: path.resolve(opt('dir')), description: opt('desc') ?? '',
        usage: opt('usage') ?? '', workers: (opt('workers') ?? '').split(',').filter(Boolean), by: opt('by') ?? 'unknown',
      });
      console.log(`proposed ${out.name} hash ${out.hash.slice(0, 8)}. The owner must run: node bin/tools.mjs approve ${out.name}`);
      break;
    }
    case 'catalog': {
      const c = ts.catalog(store, opt('task'));
      if (!c) fail(ts.DENIED);
      console.log(c.length ? c.map((x) => `${x.name}  [${x.status}]  workers=${x.workers.join(',')}  ${x.description}`).join('\n') : 'no tools yet');
      break;
    }
    case 'pending': {
      const p = ts.pending(store);
      console.log(p.length ? p.map((x) => `${x.name}  workers=${x.workers.join(',')}  hash=${x.hash.slice(0, 8)}`).join('\n') : 'nothing pending');
      break;
    }
    case 'mint':
      ts.mint(store, opt('task'), opt('worker'));
      console.log('ok');
      break;
    case 'housekeep':
      console.log(`removed ${ts.sweep(store)} expired grants`);
      break;
    case 'approve': {
      humanOnly();
      const i = ts.inspect(store, rest[0]);
      console.log(`Tool: ${rest[0]}\nPurpose: ${i.description}\nProposed by: ${i.proposed_by}\nWorkers allowed: ${i.allowed_workers.join(', ')}\nHash: ${i.hash}\nFiles:\n  ${i.files.join('\n  ')}\nRead these files in ${path.join(store, 'tools', rest[0])} before approving. Approval runs test.mjs.`);
      const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
      const ans = await rl.question(`Type the first 8 characters of the hash to approve (${i.hash.slice(0, 8)}): `);
      rl.close();
      ts.approve(store, rest[0], ans.trim());
      console.log('approved');
      break;
    }
    case 'allow': humanOnly(); ts.allow(store, rest[0], rest[1]); console.log('ok'); break;
    case 'deny': humanOnly(); ts.deny(store, rest[0], rest[1]); console.log('ok'); break;
    case 'retire': humanOnly(); ts.retire(store, rest[0]); console.log('ok'); break;
    case 'audit': {
      humanOnly();
      const f = path.join(store, 'audit.log');
      console.log(fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n').slice(-40).join('\n') : 'empty');
      break;
    }
    default:
      fail('usage: tools.mjs list|describe|run|catalog|propose|pending|mint|housekeep|approve|allow|deny|retire|audit');
  }
} catch (e) {
  fail(e.message);
}
