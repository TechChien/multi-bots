import fs from 'node:fs';

const file = process.argv[2];
if (!file) {
  console.error('usage: line-count <file>');
  process.exit(2);
}
console.log(fs.readFileSync(file, 'utf8').split('\n').filter((l, i, a) => i < a.length - 1 || l !== '').length);
