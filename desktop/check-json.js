const fs = require('node:fs');
const path = require('node:path');

for (const file of ['../package.json', './ohada-plan.json', '../app/src/main/assets/i18n.json']) {
  JSON.parse(fs.readFileSync(path.join(__dirname, file), 'utf8'));
}

console.log('JSON files are valid.');