/** Read-only health check. Never sends visitor data, form submissions, credentials,
 * application mutation requests, or response bodies to logs. */
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
const origin = 'https://onetomorrow.today';
const approved = JSON.parse(await readFile(new URL('./public-files.json', import.meta.url), 'utf8'));
export const pagePaths = approved.filter(x => x.endsWith('.html')).map(x => x === 'index.html' ? '/' : x === '404.html' ? '/404' : '/' + x.slice(0,-5));
const internalPaths = ['/README.md','/package.json','/tools/check-site.js','/docs/BACKLOG.md'];
const endpoints = [
 ['/api/join',410,'text/plain','retired'],['/api/representative-send',503,'application/json','Sending is not configured.'],
 ['/api/directory-review',405,'application/json','Method not allowed.'],
 ['/api/share-create',503,'application/json','Tracked share link creation is not configured.'],
 ['/api/share-impact',503,'application/json','Share counting is not configured.'],
 ['/api/global-activity',503,'application/json','Global activity counting is not configured.'],
 ['/api/link-reach',503,'application/json','Link results are not configured.'],
];
const assets = ['/assets/government-actions-v4.json','/assets/official-contact-history-v1.json'];
export const contract = [
 ...pagePaths.map(path=>({path,method:'GET',status:200,kind:'page'})),
 ...internalPaths.flatMap(path=>[false,true].map(fresh=>({path,method:'HEAD',status:404,kind:'internal',fresh}))),
 ...endpoints.map(([path,status,type,message])=>({path,method:'GET',status,type,message,kind:'endpoint'})),
 ...assets.map(path=>({path,method:'GET',status:200,kind:'asset'})),
];
const directives = value => {
 const out=new Map();
 for(const [name,...values] of (value||'').split(';').map(x=>x.trim().split(/\s+/)).filter(x=>x[0])){
  const key=name.toLowerCase();
  if(out.has(key)||values.some(x=>x.includes(',')))throw Error('ambiguous Content-Security-Policy');
  out.set(key,values);
 }
 return out;
};
const jsonBody = async response => {
 try{return await response.json();}catch{throw Error('expected valid JSON response');}
};
const sameSet = (a=[],b=[]) => a.length === b.length && b.every(x=>a.includes(x));
function inspectPage(response, html, pathname) {
 const csp=directives(response.headers.get('content-security-policy'));
 if (!sameSet(csp.get('script-src'),["'self'",'https://challenges.cloudflare.com']) ||
     (csp.has('script-src-elem') && !sameSet(csp.get('script-src-elem'),["'self'",'https://challenges.cloudflare.com'])) ||
     !sameSet(csp.get('connect-src'),["'self'",'https://challenges.cloudflare.com']) ||
     !sameSet(csp.get('frame-ancestors'),["'none'"]) ||
     !sameSet(csp.get('object-src'),["'none'"]) ||
     !sameSet(csp.get('form-action'),["'self'"])) throw Error('unexpected Content-Security-Policy');
 if (response.headers.get('x-content-type-options')?.toLowerCase()!=='nosniff' ||
     !/max-age=[1-9]\d{4,}/i.test(response.headers.get('strict-transport-security')||'')) throw Error('security header absent');
 if (/<script\b[^>]*\bstatic\.cloudflareinsights\.com\b/i.test(html)) throw Error('unexpected analytics beacon');
 if (!/<main\b[^>]*\bid=["']main["']/i.test(html) || !/<h1(?:\s|>)/i.test(html) || (pathname!=='/404'&&!/<link\b[^>]*\brel=["']canonical["']/i.test(html))) throw Error('expected page landmarks absent');
}
// Only an explicit provider challenge marker establishes a challenge. A bare
// 403 is access denied, not evidence of a particular WAF rule or an outage.
class UnverifiedResponse extends Error {
 constructor(classification,message){super(message);this.classification=classification;}
}
export async function check(probe,{fetcher=fetch,stamp=new Date().toISOString().slice(0,10),timeout=10000}={}) {
 const url=new URL(probe.path,origin);
 if (probe.fresh) url.searchParams.set('healthcheck',stamp);
 const response=await fetcher(url.href,{method:probe.method,redirect:'manual',headers:{'Cache-Control':'no-cache','User-Agent':'OneTomorrow production health check'},signal:AbortSignal.timeout(timeout)});
 if (response.headers.get('cf-mitigated')==='challenge') {
  await response.body?.cancel();
  throw new UnverifiedResponse('challenge',`Cloudflare challenge (HTTP ${response.status}); destination contract not verified`);
 }
 if (response.status!==probe.status) {
  // Never read an unexpectedly exposed internal document or log a response body.
  await response.body?.cancel();
  const detail=`expected HTTP ${probe.status}, received ${response.status}`;
  if (response.status===403) throw new UnverifiedResponse('access_denied',`${detail}; access denied, cause unverified`);
  if (response.status===429) throw new UnverifiedResponse('rate_limited',`${detail}; rate limited, destination contract not verified`);
  throw Error(detail);
 }
 if (probe.kind==='internal') return;
 const type=response.headers.get('content-type')||'';
 if (probe.kind==='page') {
  if (!type.startsWith('text/html')) throw Error('expected HTML');
  inspectPage(response,await response.text(),probe.path); return;
 }
 if (probe.kind==='endpoint') {
  if (!type.startsWith(probe.type)||!/(?:^|,)\s*no-store(?:,|$)/i.test(response.headers.get('cache-control')||'')) throw Error('expected no-store disabled response');
  if (probe.type==='application/json') {
   const body=await jsonBody(response);
   if(body.error!==probe.message || (probe.path==='/api/representative-send'&&body.enabled!==false)) throw Error('expected disabled-service marker');
  } else if (!(await response.text()).includes(probe.message)) throw Error('expected retirement marker');
  return;
 }
 if (!type.includes('json')) throw Error('expected JSON asset');
 const body=await jsonBody(response);
 if (!Array.isArray(body.records)||body.records.length===0||!body.records.every(row=>typeof row.id==='string'&&row.id.length>0)) throw Error('invalid public evidence inventory');
}
export async function run({probes=contract,fetcher=fetch,stamp,timeout=10000,workers=4}={}) {
 const results=new Array(probes.length); let next=0;
 await Promise.all(Array.from({length:Math.min(workers,probes.length)},async()=>{
  for(;;) {
   const index=next++; if (index>=probes.length)return;
   const probe=probes[index];
   const label=`${probe.method} ${probe.path}${probe.fresh?' (fresh)':''}`;
   try{ await check(probe,{fetcher,stamp,timeout});results[index]={label,ok:true}; }
   catch(error){ results[index]={label,ok:false,classification:error instanceof UnverifiedResponse?error.classification:'failed',reason:error instanceof Error?error.message:'request failed'}; }
  }
 }));
 return results;
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
 const results=await run();
 const failed=results.filter(x=>!x.ok);
 console.log(`OneTomorrow production health: ${results.length-failed.length}/${results.length} read-only checks passed.`);
 for(const row of failed)console.error(`${row.label} [${row.classification}]: ${row.reason}`);
 const inaccessible=failed.filter(row=>row.classification!=='failed').length;
 if(inaccessible)console.error(`${inaccessible} access-limited checks are unresolved, not passes. Independently verify public reachability before declaring an origin outage; do not bypass edge protections.`);
 if(failed.length) process.exitCode=1;
 console.log('Limits: no POST requests; directory-review GET checks method restriction, not binding absence. Historical logs/deployments, actual email, costs, accessibility and program outcomes are outside scope.');
}
