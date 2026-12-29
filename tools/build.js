#!/usr/bin/env node
/**
 * Assemble the explicit public inventory into dist/; Cloudflare Pages must use
 * npm run build and dist. Functions are compiled separately from functions/.
 * An unreviewed file anywhere in the checkout, including under assets/, must
 * never become public merely because it happens to be present.
 */
const fs = require('fs');
const path = require('path');
const ROOT = fs.realpathSync(path.join(__dirname, '..'));
const OUT = path.join(ROOT, 'dist');
const approved = require('./public-files.json');
const fixed = new Set(['robots.txt','sitemap.xml','site.webmanifest','styles.css','script.js','_redirects','_headers']);
const assetExt = new Set(['.js','.css','.json','.txt','.png','.jpg','.jpeg','.webp','.svg','.woff2','.ico']);
function validPublicPath(name) {
  if (typeof name !== 'string' || name !== path.posix.normalize(name) || name.split('/').some(segment=>segment==='..'||segment==='.'||segment.startsWith('.')) || name.includes('\\')) return false;
  if (fixed.has(name) || /^[a-z0-9-]+\.html$/.test(name)) return true;
  return /^assets\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_.-]+$/.test(name) && assetExt.has(path.extname(name).toLowerCase());
}
if (!Array.isArray(approved) || new Set(approved).size !== approved.length || approved.some(name=>!validPublicPath(name)) || !approved.includes('index.html') || [...fixed].some(name=>!approved.includes(name))) throw new Error('Invalid public file inventory');
for (const name of approved) {
  const src = path.join(ROOT,name);
  if (!fs.existsSync(src) || !fs.lstatSync(src).isFile() || fs.realpathSync(src)!==src) throw new Error(`Invalid or missing approved public file: ${name}`);
}
fs.rmSync(OUT,{recursive:true,force:true});
for (const name of approved) {
  const dest=path.join(OUT,name);
  fs.mkdirSync(path.dirname(dest),{recursive:true});
  fs.copyFileSync(path.join(ROOT,name),dest);
}
console.log(`dist/: ${approved.length} explicitly approved files`);
