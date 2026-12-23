const fs = require('node:fs');
const code = fs.readFileSync('script.js', 'utf8');
const copy = JSON.parse(code.split('const copy = ')[1].split(';\n  const translations')[0]);
const list = JSON.parse(code.match(/const partialLocales = (\[[^;]+\]);/)[1]);
const indices = JSON.parse(code.match(/const defaultPartialIndices = new Set\((\[[^;]+\])\);/)[1]);
const fullCoreDraft = new Set(JSON.parse(code.match(/const fullCoreDraftLocales = (\[[^;]+\]);/)[1]));
const partial = new Set(list);
const translated = new Set(indices.map(Number));
const used = new Set();
for (const page of ['index.html', 'start-here.html', 'direction.html']) {
  for (const [, id] of fs.readFileSync(page, 'utf8').matchAll(/data-copy="(\d+)"/g)) used.add(Number(id));
}
used.add(12);
used.add(40);
const output = {
  basis: 'Declared translation status for numbered core strings, not an assessment of translation quality.',
  numberedCoreStringsUsed: used.size,
  languages: Object.keys(copy).map(language => ({
    language,
    declaredStatus: partial.has(language) ? 'partial' : 'draft',
    translatedCoreStrings: partial.has(language) && !fullCoreDraft.has(language) ? [...used].filter(index => translated.has(index)).length : used.size,
    englishFallbackIndices: partial.has(language) && !fullCoreDraft.has(language) ? [...used].filter(index => !translated.has(index)).sort((a,b)=>a-b) : [],
    reviewedByFluentSpeaker: false,
    additionalDetailedSections: 'English',
    supportingPages: 'English content with partial interface translation'
  }))
};
console.log(JSON.stringify(output, null, 2));
