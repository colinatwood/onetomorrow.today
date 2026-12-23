const assert = require('node:assert/strict');
const {missingFragments} = require('./check-fragments.js');
const pages = {
  'index.html':'<h1 id="main">Home</h1><a href="#main">Home</a><a href="/guide#next">Next</a><a href="https://example.org/#outside">External</a>',
  'guide.html':'<h2 id="next">Next</h2><a href="/#main">Home</a>'
};
assert.deepEqual(missingFragments(pages), []);
assert.match(missingFragments({...pages,'guide.html':'<h2 id="elsewhere">Next</h2>'})[0], /missing target \/guide#next/);
assert.match(missingFragments({'index.html':'<a href="#missing">Missing</a>'})[0], /#missing/);
assert.match(missingFragments({'index.html':'<a href="#%ZZ">Bad</a>'})[0], /invalid fragment encoding/);
console.log('Internal fragment regression checks passed.');
