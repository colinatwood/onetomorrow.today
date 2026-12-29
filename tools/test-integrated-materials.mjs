import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const read=p=>readFile(new URL('../'+p,import.meta.url),'utf8');
const responses=await read('responses.html');
assert.match(responses,/id="mycity-case"/);
assert.match(responses,/\$250,000 in fiscal year 2026 and \$500,000 in each fiscal year 2027–2030/);
assert.match(responses,/not realized savings, original development cost or the full cost of a replacement/);
assert.match(responses,/wider MyCity program, not just the chatbot/);
assert.match(responses,/disputed findings and recommendations/);
assert.match(responses,/status of audit recommendations remain open questions/);
const tomorrow=await read('tomorrow.html');
assert.match(tomorrow,/id="voluntary-adaptation"/);
assert.match(tomorrow,/No adoption target, pressure or shame/);
assert.match(tomorrow,/Current AI outputs alone do not establish consciousness/);
assert.match(tomorrow,/separate research, governance and data/);
const today=await read('today.html');
assert.match(today,/id="reserve-evidence"/);
assert.match(today,/constructed cases, not forecasts/);
assert.match(today,/allocation decision remains open/);
const topics=JSON.parse(await read('data/topics.json')).topics;
for (const [id,href] of [['shared-mycity-learning','/responses#mycity-case'],['tomorrow-voluntary-adaptation','/tomorrow#voluntary-adaptation'],['today-reserve-evidence','/today#reserve-evidence']]) assert.equal(topics.find(x=>x.id===id)?.href,href);
for (const page of [responses,tomorrow,today]) {assert.doesNotMatch(page,/<form\b|<iframe\b|<video\b|<script[^>]+src="https?:/i);assert.doesNotMatch(page,/IMG_2449|Entity_Project_Complete_Export/);}
const unreadable=new Proxy({},{get(){throw Error('Disabled route inspected data');}});
for (const [path,status] of [['join',410],['global-activity',503],['share-impact',503],['link-reach',503],['share-create',503]]) {
  const {onRequest}=await import(`../functions/api/${path}.js`);
  assert.equal((await onRequest(unreadable)).status,status);
}
console.log('Integrated case, model limits, freedom to refuse, topics and no-collection gates passed.');
