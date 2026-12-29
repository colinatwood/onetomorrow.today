import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
async function load(path) {
  const code = await readFile(new URL(path, import.meta.url), 'utf8');
  return import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
}
const {createPeriod,recordVisit,recordAcceptedEmail,closePeriod,reportPeriod} = await load('../workers/global-activity-policy.js');
const initial = createPeriod(100, 200);
assert.deepEqual(Object.keys(initial).sort(), ['acceptedEmails','end','sharedVisits','start','state','visits']);
assert.deepEqual(recordVisit(initial, 100, false, true), initial);
assert.throws(() => recordVisit(initial, 100, 'yes', false));
assert.throws(() => recordVisit(initial, 200, true, false));
assert.throws(() => recordVisit({...initial,ip:'192.0.2.1'}, 100, true, false));
assert.throws(() => createPeriod(200, 100));
assert.throws(() => closePeriod(initial, 199));
let state = initial;
for (let i=0;i<10;i++) state=recordVisit(state,101,true,true);
for (let i=0;i<9;i++) state=recordVisit(state,101,true,false);
for (let i=0;i<9;i++) state=recordAcceptedEmail(state,101);
assert.deepEqual(reportPeriod(state),{status:'not-available'});
let report=reportPeriod(closePeriod(state,200));
assert.equal(report.visits,19);
assert.equal(report.sharedVisits,null); // 19 - 10 would reveal a small group
assert.equal(report.acceptedEmails,null);
state=recordVisit(state,101,true,false);
state=recordAcceptedEmail(state,101);
const closed=closePeriod(state,200);
report=reportPeriod(closed);
assert.deepEqual(report,{status:'closed',start:100,end:200,visits:20,sharedVisits:10,acceptedEmails:10});
assert.throws(() => recordVisit(closed,201,true,false));
assert.throws(() => recordAcceptedEmail({...state,sharedVisits:21},101));
assert.throws(() => recordVisit({...state,visits:1000000000},101,true,false));
const {onRequest}=await load('../functions/api/global-activity.js');
let bodyRead=false;
const response=onRequest({request:{get body(){bodyRead=true;throw Error('body read');}}});
assert.equal(response.status,503);
assert.equal(response.headers.get('cache-control'),'no-store');
assert.equal(bodyRead,false);
console.log('Global activity policy: consent, fixed periods, suppression and fail-closed route passed.');
