// Plain HTML/CSS/ES modules are served directly by Express: no framework bundler.
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
function javascriptFiles(folder) {
  return fs.readdirSync(folder, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? javascriptFiles(`${folder}/${entry.name}`) : entry.name.endsWith('.js') ? [`${folder}/${entry.name}`] : []);
}
for (const file of [...javascriptFiles('src'), ...javascriptFiles('public/access')]) {
  execFileSync(process.execPath, ['--check', file], { stdio: 'inherit' });
}
for (const file of ['public/index.html', 'public/access/styles.css', 'public/access/tokens.css', 'public/access/screens.css']) if (!fs.statSync(file).size) throw new Error(`Empty asset: ${file}`);
fs.mkdirSync('public/generated/fonts', { recursive: true });
let fontCss = '';
for (const font of ['manrope', 'be-vietnam-pro']) {
  for (const subset of ['latin', 'vietnamese']) for (const weight of [400, 500, 600, 700]) {
    const name = `${font}-${subset}-${weight}-normal.woff2`;
    fs.copyFileSync(`node_modules/@fontsource/${font}/files/${name}`, `public/generated/fonts/${name}`);
    const range = subset === 'vietnamese' ? 'U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB' : 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';
    fontCss += fs.readFileSync(`node_modules/@fontsource/${font}/${subset}-${weight}.css`, 'utf8').replace(/src:[^;]+;/g, `src: url('./fonts/${name}') format('woff2'); unicode-range: ${range};`) + '\n';
  }
  fs.copyFileSync(`node_modules/@fontsource/${font}/LICENSE`, `public/generated/fonts/${font}-LICENSE.txt`);
}
fs.writeFileSync('public/generated/fonts.css', fontCss);
console.log('Frontend assets and server syntax verified. Build does not mutate the database.');
