import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const client=await readFile(new URL('../script.js',import.meta.url),'utf8');
assert.ok(!client.includes('/api/metrics'));
assert.ok(!client.includes('recordMetric('));
const source=await readFile(new URL('../functions/api/metrics.js',import.meta.url),'utf8');
const {onRequestPost}=await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
const old=console.log; let calls=0;console.log=()=>calls++;
try { const response=onRequestPost({request:{json(){throw new Error('must not read payload')}}});assert.equal(response.status,204);assert.equal(calls,0); } finally {console.log=old;}
console.log('Retired metrics tests passed.');
