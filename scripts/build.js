// Plain HTML/CSS/ES modules are served directly by Express: no framework bundler.
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
for (const file of ['src/server.js', 'src/auth.js', 'public/access/app.js', 'public/access/components.js', 'public/access/api.js', 'public/access/routes.js']) {
  execFileSync(process.execPath, ['--check', file], { stdio: 'inherit' });
}
for (const file of ['public/index.html', 'public/access/styles.css']) if (!fs.statSync(file).size) throw new Error(`Empty asset: ${file}`);
console.log('Frontend assets and server syntax verified. Build does not mutate the database.');
