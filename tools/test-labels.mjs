import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
let checked=0;
for (const f of readdirSync('.').filter(x=>x.endsWith('.html'))) {
  const html=readFileSync(f,'utf8');
  if(!html.includes('id="languageSelect"')) continue;
  assert.match(html,/<label\b[^>]*for="languageSelect"[^>]*data-i18n="language_label"/i,`${f}: translated associated label missing`);
  assert.doesNotMatch(html,/<select\b[^>]*id="languageSelect"[^>]*aria-label=/i,`${f}: fixed aria-label overrides translated label`);
  checked++;
}
assert.ok(checked>0);
console.log(`Language selector labels checked on ${checked} pages.`);
