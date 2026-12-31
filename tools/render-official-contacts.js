const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const file = path.join(root, 'find-representatives.html');
const input = JSON.parse(fs.readFileSync(path.join(root, 'assets/official-contact-history-v1.json'), 'utf8'));
const source = fs.readFileSync(file, 'utf8');
const begin = '<!-- OFFICIAL CONTACTS START -->', end = '<!-- OFFICIAL CONTACTS END -->';
const safe = value => value.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const date = value => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0,10) === value;
const text = (value, name) => {if (typeof value !== 'string' || !value.trim()) throw Error('Missing '+name); return value;};
const url = value => {const u=new URL(value); if(u.protocol !== 'https:' || u.username || u.password) throw Error('Invalid official source URL');return value;};
const exactKeys = (object, allowed) => { if (!object || typeof object !== 'object' || Array.isArray(object) || Object.keys(object).sort().join(',') !== [...allowed].sort().join(',')) throw Error('Unexpected contact fields'); };
const email = value => typeof value === 'string' && /^[A-Za-z0-9.!#$%&'*+\/=\?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?$/.test(value) && !value.includes('..');
exactKeys(input,['schema_version','records']);
if (input.schema_version !== 1 || !Array.isArray(input.records)) throw Error('Invalid contact register');
const ids = new Set();
const cards = input.records.map(record => {
  exactKeys(record,['id','jurisdiction','level','role','scope','country_code','events']);
  for(const key of ['id','jurisdiction','level','role','scope']) text(record[key],key);
  if (!/^[a-z0-9-]+$/.test(record.id) || ids.has(record.id)) throw Error('Invalid contact ID');
  ids.add(record.id);
  if (!(record.level==='Global' ? record.country_code==='global' : /^[a-z]{2}$/.test(record.country_code))) throw Error('Invalid country code or global scope');
  if (!['Local','State / provincial','Regional','National','Global'].includes(record.level) || !Array.isArray(record.events) || !record.events.length) throw Error('Invalid contact history');
  let last='';
  for(const event of record.events){
    const fields=['date','status','email','source_url','note','review_after'];
    const hasEvidence=Object.hasOwn(event,'evidence') || Object.hasOwn(event,'reviewers');
    exactKeys(event,hasEvidence ? [...fields,'evidence','reviewers'] : fields);
    if (event.status==='active' && !hasEvidence) throw Error('Active contacts need independent review evidence');
    if (hasEvidence) {
      exactKeys(event.evidence,['authority_url','jurisdiction_url','email_url']);
      for(const link of Object.values(event.evidence)) url(link);
      if(!Array.isArray(event.reviewers)||event.reviewers.length!==2||event.reviewers.some(x=>typeof x!=='string'||!/^[A-Za-z0-9][A-Za-z0-9_.-]{1,38}$/.test(x))||event.reviewers[0].toLowerCase()===event.reviewers[1].toLowerCase()) throw Error('Two distinct reviewers required');
    }
    if (!date(event.date) || event.date < last || !['active','unverified','retired'].includes(event.status)) throw Error('Invalid contact event');
    last=event.date;
    if (!email(event.email) || !date(event.review_after) || event.review_after < event.date) throw Error('Invalid contact or review date');
    url(event.source_url);text(event.note,'event note');
  }
  const latest=record.events.at(-1);
  // Do not emit a mailto link: a static build can become stale while cached.
  const contact=safe(latest.email);
  const emailLabel=latest.status==='retired' ? 'Former public email (historical only)' : 'Public email';
  const emailGuidance=latest.status==='retired' ? 'This address is retained for history; do not use it without a new review.' : 'Confirm against the official source before writing.';
  const state=latest.status === 'active' ? 'Source checked; review date must be checked before use' : latest.status === 'retired' ? 'Retired — do not use' : 'Needs review — do not use until independently verified';
  const evidence=latest.evidence ? '<p>Evidence: <a href="'+safe(latest.evidence.authority_url)+'" referrerpolicy="no-referrer">authority</a> · <a href="'+safe(latest.evidence.jurisdiction_url)+'" referrerpolicy="no-referrer">jurisdiction and role</a> · <a href="'+safe(latest.evidence.email_url)+'" referrerpolicy="no-referrer">public email</a>.</p>' : '';
  const history = record.events.map(event => '<li>'+safe(event.date)+' — '+safe(event.status)+' — '+safe(event.email)+'. '+safe(event.note)+' <a href="'+safe(event.source_url)+'" referrerpolicy="no-referrer">Official source</a>. Suggested recheck after '+safe(event.review_after)+'.</li>').join('');
  const key={'Local':'local','State / provincial':'state','Regional':'regional','National':'national','Global':'global'}[record.level];
  return '<li data-contact-countries="'+safe(record.country_code)+'" data-contact-levels="'+key+'" data-contact-state="'+safe(latest.status)+'"><h3>'+safe(record.role)+'</h3><p>'+safe(record.level)+' · '+safe(record.jurisdiction)+'</p><p>'+safe(record.scope)+'</p><p><span data-contact-status="'+safe(latest.status)+'" data-review-after="'+safe(latest.review_after)+'">'+state+'.</span> <a href="https://github.com/colinatwood/onetomorrow.today/issues/new?template=directory-check.yml" aria-label="Check this contact: '+safe(record.role)+'" referrerpolicy="no-referrer">Check this</a>.</p>'+evidence+'<p>'+emailLabel+': '+contact+'. '+emailGuidance+' <a href="'+safe(latest.source_url)+'" referrerpolicy="no-referrer">Official source</a>.</p><p>Last recorded contact review '+safe(latest.date)+'; suggested recheck after '+safe(latest.review_after)+'. A source check is not independent contact verification.</p><details><summary>Contact history</summary><ol>'+history+'</ol></details></li>';
}).join('\n');
if (!source.includes(begin) || !source.includes(end) || source.indexOf(begin) >= source.indexOf(end)) throw Error('Contact render markers missing');
fs.writeFileSync(file, source.slice(0,source.indexOf(begin))+begin+'\n<ul>'+cards+'</ul>\n    '+end+source.slice(source.indexOf(end)+end.length));
console.log('Rendered '+input.records.length+' public office contacts.');
