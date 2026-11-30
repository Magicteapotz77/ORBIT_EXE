// Read every supplied source/asset, inventory embedded behaviors and fingerprint inputs.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const base = path.resolve(process.argv[2] || '../MockupDesign');
const text = html => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const report = fs.readdirSync(base, { withFileTypes: true }).filter(d => d.isDirectory()).map(dir => {
  const files = [];
  function read(folder) {
    for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
      const file = path.join(folder, entry.name);
      if (entry.isDirectory()) { read(file); continue; }
      const bytes = fs.readFileSync(file);
      const row = { file: path.relative(base, file).replaceAll('\\', '/'), bytes: bytes.length, sha256: crypto.createHash('sha256').update(bytes).digest('hex') };
      if (file.endsWith('.html')) {
        const html = bytes.toString('utf8');
        row.headings = [...html.matchAll(/<h[1-4][^>]*>([\s\S]*?)<\/h[1-4]>/g)].map(m => text(m[1]));
        row.labels = [...html.matchAll(/<label[^>]*>([\s\S]*?)<\/label>/g)].map(m => text(m[1]));
        row.columns = [...html.matchAll(/<th[\s>][^>]*>([\s\S]*?)<\/th>/g)].map(m => text(m[1]));
        row.functions = [...html.matchAll(/function\s+(\w+)\s*\(/g)].map(m => m[1]);
        row.inlineHandlers = [...html.matchAll(/on(?:click|submit|change|input)="([^"]*)"/g)].map(m => m[1]);
        row.embeddedScripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map(m => ({ bytes: m[1].length, hash: crypto.createHash('sha256').update(m[1]).digest('hex') }));
        row.styles = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)].map(m => m[1]);
        row.assets = [...html.matchAll(/(?:src|href)="(https?:[^"<>]+)"/g)].map(m => m[1]);
      } else if (file.endsWith('.png')) row.dimensions = [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
      else row.content = bytes.toString('utf8');
      files.push(row);
    }
  }
  read(path.join(base, dir.name)); return { folder: dir.name, files };
});
fs.mkdirSync('test-results', { recursive: true });
fs.writeFileSync('test-results/mockup-audit.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify(report.map(r => ({ folder: r.folder, files: r.files.length, functions: r.files.flatMap(f => f.functions || []), assets: r.files.flatMap(f => f.assets || []).length })), null, 2));
