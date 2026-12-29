// Unwired request-boundary prototype. This is not a Worker export and is not
// connected to the fail-closed Pages routes. A real deployment needs verified
// trusted handlers, authorization, rate/cost controls and privacy review.
const MAX_BODY=1024, TOKEN=/^[A-Za-z0-9_-]{43}$/;
const HEADERS={'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'};
const reply=(status,value)=>new Response(JSON.stringify(value),{status,headers:HEADERS});
const unavailable=()=>reply(503,{error:'Activity service unavailable.'});
const invalid=()=>reply(400,{error:'Invalid request.'});
const exact=(value,keys)=>value && typeof value==='object' && !Array.isArray(value) && Object.keys(value).sort().join(',')===keys;
const count=value=>value===null || (Number.isSafeInteger(value) && value>=10 && value<=1000000000);

async function readJson(request) {
  if (!request.body) throw Error('missing body');
  const declared=request.headers.get('content-length');
  if (declared !== null && (!/^\d+$/.test(declared) || Number(declared)>MAX_BODY)) throw Error('large body');
  const reader=request.body.getReader(), parts=[];
  let length=0;
  try {
    while (true) {
      const {done,value}=await reader.read();
      if (done) break;
      if (!(value instanceof Uint8Array)) throw Error('invalid chunk');
      length+=value.byteLength;
      if (length>MAX_BODY) throw Error('large body');
      parts.push(value);
    }
  } catch (error) { try { void reader.cancel().catch(()=>{}); } catch {} throw error; }
  const bytes=new Uint8Array(length); let offset=0;
  for (const part of parts) { bytes.set(part,offset); offset+=part.byteLength; }
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
}

function linkReport(value) {
  if (!exact(value,'countries,optedInVisits,status') || value.status!=='ready' || !count(value.optedInVisits) || (value.optedInVisits!==null && value.optedInVisits>1000000)) return null;
  const total=value.optedInVisits, countries=value.countries;
  if (countries===null) return {status:'ready',optedInVisits:total,countries:null};
  if (total===null || !countries || typeof countries!=='object' || Array.isArray(countries)) return null;
  const entries=Object.entries(countries);
  if (entries.length>250 || entries.some(([code,n])=>!(/^[A-Z]{2}$/.test(code)||code==='unknown') || !Number.isSafeInteger(n) || n<10 || n>1000000) || entries.reduce((sum,[,n])=>sum+n,0)!==total) return null;
  return {status:'ready',optedInVisits:total,countries:Object.fromEntries(entries)};
}
function globalReport(value) {
  if (!exact(value,'acceptedEmails,end,sharedVisits,start,status,visits') || value.status!=='closed' ||
      !Number.isSafeInteger(value.start) || value.start<0 || !Number.isSafeInteger(value.end) || value.end<=value.start ||
      !count(value.visits) || !count(value.sharedVisits) || !count(value.acceptedEmails) ||
      (value.sharedVisits!==null && (value.visits===null || value.visits-value.sharedVisits<10))) return null;
  return {status:'closed',start:value.start,end:value.end,visits:value.visits,sharedVisits:value.sharedVisits,acceptedEmails:value.acceptedEmails};
}
function creation(value,destination,origin) {
  if (!exact(value,'managementLink,shareLink') || typeof value.shareLink!=='string' || typeof value.managementLink!=='string') return null;
  try {
    const share=new URL(value.shareLink),manage=new URL(value.managementLink);
    if (share.origin!==origin || manage.origin!==origin || share.username || share.password || manage.username || manage.password || share.search || manage.search ||
        share.pathname!==destination || manage.pathname!=='/link-reach' || !/^#ot-share=[A-Za-z0-9_-]{43}$/.test(share.hash) || !/^#ot-manage=[A-Za-z0-9_-]{43}$/.test(manage.hash) || share.hash.slice(10)===manage.hash.slice(11)) return null;
    return {shareLink:share.href,managementLink:manage.href};
  } catch { return null; }
}

export function createActivityGateway(config={}) {
  return async function handle(request) {
    // Do not inspect URL, headers or body when the service is disabled.
    if (config.enabled!==true) return unavailable();
    const {origin,admit,handlers}=config;
    if (typeof origin!=='string' || !origin.startsWith('https://') || typeof admit!=='function' || !handlers) return unavailable();
    let url;
    try { url=new URL(request.url); } catch { return invalid(); }
    if (url.origin!==origin || url.search || url.hash) return invalid();
    const routes={
      '/api/global-activity':request.method==='GET'?'global-report':request.method==='POST'?'global-visit':null,
      '/api/share-impact':request.method==='POST'?'share-visit':null,
      '/api/link-reach':request.method==='POST'?'link-manage':null,
      '/api/share-create':request.method==='POST'?'link-create':null
    };
    const action=routes[url.pathname];
    if (!action) return invalid();
    if (request.method==='POST' && (request.headers.get('origin')!==origin || (request.headers.get('content-type')||'').split(';')[0].trim().toLowerCase()!=='application/json')) return invalid();
    // This admission hook receives only an action label, not request metadata.
    // A real service still needs independently reviewed abuse and cost controls.
    try { if (await admit(action)!==true) return unavailable(); } catch { return unavailable(); }
    if (action==='global-report') {
      try { const result=globalReport(await handlers.readGlobal());return result?reply(200,result):unavailable(); } catch { return unavailable(); }
    }
    let body;
    try { body=await readJson(request); } catch { return invalid(); }
    try {
      if (action==='global-visit') {
        if (!exact(body,'consent') || body.consent!==true) return invalid();
        if ((await handlers.recordPlain())?.status!=='accepted') return unavailable();
        return reply(202,{status:'accepted'});
      }
      if (action==='share-visit') {
        if (!exact(body,'token') || typeof body.token!=='string' || !TOKEN.test(body.token)) return invalid();
        // Only trusted platform metadata may provide country; visitors cannot
        // submit a country. XX/T1 and missing/invalid values become unknown.
        const raw=request.cf?.country;
        const country=typeof raw==='string' && /^[A-Z]{2}$/.test(raw) && raw!=='XX' ? raw : 'unknown';
        if ((await handlers.recordShared({token:body.token,country}))?.status!=='accepted') return unavailable();
        return reply(202,{status:'accepted'});
      }
      if (action==='link-create') {
        if (!exact(body,'destination') || typeof body.destination!=='string' || !/^\/(?:[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*\/?)?$/.test(body.destination)) return invalid();
        const result=creation(await handlers.createLink(body.destination),body.destination,origin);
        return result?reply(201,result):unavailable();
      }
      if (action==='link-manage') {
        if (!exact(body,'action,capability') || !['view','delete'].includes(body.action) || typeof body.capability!=='string' || !TOKEN.test(body.capability)) return invalid();
        const result=body.action==='view' ? linkReport(await handlers.readLink(body.capability)) : await handlers.deleteLink(body.capability);
        if (body.action==='delete') return exact(result,'status') && result.status==='primary-delete-requested' ? reply(200,{status:'primary-delete-requested'}) : unavailable();
        return result?reply(200,result):unavailable();
      }
    } catch { return unavailable(); }
    return unavailable();
  };
}
