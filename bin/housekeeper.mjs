#!/usr/bin/env node
// Housekeeper: removes expired task grants. Run once, or with --every <minutes> to keep running.
import * as ts from './toolstore.mjs';

const store = ts.defaultStore();
const i = process.argv.indexOf('--every');
const minutes = i < 0 ? 0 : Number(process.argv[i + 1]);
const once = () => console.log(`${new Date().toISOString()} removed ${ts.sweep(store)} expired grants`);

once();
if (minutes > 0) setInterval(once, minutes * 60_000);
