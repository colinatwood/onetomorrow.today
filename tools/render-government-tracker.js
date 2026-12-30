const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const data = JSON.parse(fs.readFileSync(path.join(root, 'assets/government-actions-v4.json'), 'utf8'));
const file = path.join(root, 'government-tracker.html');
const source = fs.readFileSync(file, 'utf8');
const begin = '<!-- TRACKER RECORDS START -->';
const end = '<!-- TRACKER RECORDS END -->';
const required = ['id','level','jurisdiction','authority','title','stage','action_date','last_reviewed','action','implementation','outcome','open_question','one_tomorrow_connection','record_type','source_url','source_name'];
const levels = ['Local','Provincial','State','National','Regional / supranational','Global'];
const validDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0,10) === value;
if (!validDate(data.reviewed) || !Array.isArray(data.records)) throw Error('Invalid tracker review date or records');
const ids = new Set();
const escape = value => value.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sourceLink = (name, address) => {
  if (typeof name !== 'string' || !name.trim() || typeof address !== 'string') throw Error('Invalid source name or URL');
  const url = new URL(address);
  if (url.protocol !== 'https:' || url.username || url.password) throw Error('Source must be a public HTTPS URL');
  return '<a href="' + escape(address) + '" referrerpolicy="no-referrer">' + escape(name) + '</a>';
};
const rendered = data.records.map(record => {
  for (const field of required) if (typeof record[field] !== 'string' || !record[field].trim()) throw Error((record.id || 'Record') + ' missing ' + field);
  if (!/^[a-z0-9-]+$/.test(record.id) || ids.has(record.id)) throw Error('Invalid or duplicate record ID');
  ids.add(record.id);
  if (!['independent_action','outreach_response'].includes(record.record_type)) throw Error('Invalid record type for ' + record.id);
  if (!levels.includes(record.level) || !validDate(record.last_reviewed)) throw Error('Invalid level or review date for ' + record.id);
  if (record.suggested_recheck && (!validDate(record.suggested_recheck) || record.suggested_recheck < record.last_reviewed)) throw Error('Invalid suggested recheck date for ' + record.id);
  const primary = sourceLink('Source: ' + record.source_name, record.source_url);
  if (record.supporting_sources !== undefined && !Array.isArray(record.supporting_sources)) throw Error('Invalid supporting sources for ' + record.id);
  const supporting = (record.supporting_sources || []).map(item => sourceLink(item.name, item.url));
  if (record.review_note !== undefined && (typeof record.review_note !== 'string' || !record.review_note.trim())) throw Error('Invalid review note for ' + record.id);
  const field = (label,key) => '<p><strong>' + label + '</strong> ' + escape(record[key]) + '</p>';
  return '<section class="charter-panel" aria-labelledby="' + record.id + '"><p>' + escape(record.level) + ' · ' + escape(record.jurisdiction) + '</p><h3 id="' + record.id + '">' + escape(record.title) + '</h3>' +
    field('Authority.', 'authority') + field('Status.', 'stage') + field('Date.', 'action_date') +
    field('Documented action.', 'action') + field('Implementation.', 'implementation') + field('Outcome.', 'outcome') +
    field('Question to follow.', 'open_question') + field('Connection to OneTomorrow.', 'one_tomorrow_connection') +
    '<p><a href="/local-government">Use this question to start a local conversation</a>.</p>' +
    '<p>Reviewed ' + escape(record.last_reviewed) + '. ' + primary + '.</p>' +
    (supporting.length ? '<p><strong>Supporting sources.</strong></p><ul>' + supporting.map(link => '<li>' + link + '</li>').join('') + '</ul>' : '') +
    (record.review_note ? field('Source access.', 'review_note') : '') +
    (record.suggested_recheck ? '<p>Suggested recheck after ' + escape(record.suggested_recheck) + '; no reviewer or review is scheduled.</p>' : '') + '</section>';
});
const cards = levels.map(level => {
  const records = rendered.filter((_, index) => data.records[index].level === level);
  const groupId = 'level-' + level.toLowerCase().replace(/[^a-z]+/g, '-').replace(/-$/, '');
  return '<section aria-labelledby="' + groupId + '"><h2 id="' + groupId + '" tabindex="-1">' + escape(level) + '</h2>' + (records.length ? records.join('\n') : '<p>No verified records are available yet.</p>') + '</section>';
}).join('\n');
if (!source.includes(begin) || !source.includes(end)) throw Error('Tracker render markers missing');
const nav = '<details class="page-sections" lang="en"><summary id="page-sections">Jump to a government level</summary><nav aria-label="Government levels"><ul>' + levels.map(level => { const id = 'level-' + level.toLowerCase().replace(/[^a-z]+/g, '-').replace(/-$/, ''); const count = data.records.filter(record => record.level === level).length; return '<li><a href="#' + id + '">' + escape(level) + ' (' + count + ')</a></li>'; }).join('') + '</ul></nav></details>';
const replacement = begin + '\n' + nav + '\n' + cards + '\n    ' + end;
fs.writeFileSync(file, source.slice(0,source.indexOf(begin)) + replacement + source.slice(source.indexOf(end)+end.length));
console.log('Rendered ' + data.records.length + ' sourced government records.');
