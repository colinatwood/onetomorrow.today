import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
const html = await readFile(new URL('../start-here.html', import.meta.url), 'utf8');
const source = await readFile(new URL('../assets/action-language-v1.js', import.meta.url), 'utf8');
const fragment = html.match(/<section class="action-path"[\s\S]*?<\/section>/)[0];
const matches = [...fragment.matchAll(/data-action-text="([^"]+)"[^>]*>([^<]*)<\/span>/g)];
// The eyebrow uses a paragraph rather than a span.
const eyebrow = fragment.match(/data-action-text="eyebrow">([^<]*)<\/p>/);
const elements = [{dataset:{actionText:'eyebrow'},textContent:eyebrow[1]}, ...matches.map(m=>({dataset:{actionText:m[1]},textContent:m[2]}))];
assert.equal(elements.length,17);
assert.equal(new Set(elements.map(e=>e.dataset.actionText)).size,17);
const english = elements.map(e=>e.textContent);
const section = {querySelectorAll:()=>elements};
const select = {value:'es',addEventListener:(event,callback)=>{assert.equal(event,'change');select.change=callback}};
vm.runInNewContext(source,{document:{querySelector:()=>section,getElementById:()=>select},Object});
for (const lang of ['es','fr','pt','de','zh-CN','id','ar','hi','ja','vi','ru','ur','bn','sw','ar-EG','pcm','mr','te','ha']) {
  select.value=lang; select.change(); assert.equal(section.lang,lang);
  assert(elements.every(e=>e.textContent && e.lang===lang));
  assert(elements.some((e,i)=>e.textContent!==english[i]));
  assert.equal(section.dir, ['ar','ur','ar-EG'].includes(lang) ? 'rtl' : 'ltr');
}
select.value='en'; select.change();
assert.deepEqual(elements.map(e=>e.textContent),english);
assert.match(fragment,/<ol class="action-path__steps" role="list">/);
assert.match(fragment,/<img [^>]*alt=""/);
console.log('Action translations, fallback language and list semantics checked.');
