/* بيجمع ملفات اللعبة الثابتة جوه www/ عشان Capacitor يلفها في تطبيق أندرويد */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const www = path.join(root, 'www');

fs.rmSync(www, { recursive: true, force: true });
fs.mkdirSync(www, { recursive: true });

for (const item of ['index.html', 'manifest.webmanifest', 'sw.js', 'css', 'js', 'assets']) {
  fs.cpSync(path.join(root, item), path.join(www, item), { recursive: true });
}

console.log('www/ جاهزة —', fs.readdirSync(www).join(', '));
