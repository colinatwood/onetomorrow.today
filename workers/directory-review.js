// Fixed public directory flags only. This endpoint is disabled until configured.
const headers = {'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'};
const respond = (status, value) => new Response(JSON.stringify(value), {status, headers});
const allowed = new Set(['maine-local','maine-house','maine-senate','us-house','us-senate']);
async function readBody(request) {
  if (Number(request.headers.get('content-length') || 0) > 256 || !request.body) throw Error('invalid');
  const reader = request.body.getReader();
  const chunks = []; let length = 0;
  try {
    while (true) {
      const {value,done} = await reader.read();
      if (done) break;
      length += value.length;
      if (length > 256) { await reader.cancel(); throw Error('too large'); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(length); let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  return JSON.parse(new TextDecoder('utf-8', {fatal:true}).decode(bytes));
}
export async function onRequest({request, env}) {
  if (request.method !== 'POST') return respond(405,{error:'Method not allowed.'});
  let origin;
  try {
    origin = new URL(env.REVIEW_ORIGIN);
    if (origin.protocol !== 'https:' || origin.origin !== env.REVIEW_ORIGIN || origin.username || origin.password) throw Error('invalid');
  } catch { return respond(503,{error:'Review requests are not configured.'}); }
  if (env.REVIEW_ENABLED !== 'true' || !env.REVIEW_FLAGS || typeof env.REVIEW_FLAGS.put !== 'function' || !env.REVIEW_LIMITER || typeof env.REVIEW_LIMITER.limit !== 'function') return respond(503,{error:'Review requests are not configured.'});
  if (new URL(request.url).origin !== origin.origin || request.headers.get('origin') !== origin.origin) return respond(403,{error:'Request origin not allowed.'});
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type') || '')) return respond(415,{error:'JSON required.'});
  const ip = request.headers.get('cf-connecting-ip');
  if (!ip || ip.length > 64) return respond(503,{error:'Review requests are temporarily unavailable.'});
  try { if (!(await env.REVIEW_LIMITER.limit({key:ip})).success) return respond(429,{error:'Please try again later.'}); }
  catch { return respond(503,{error:'Review requests are temporarily unavailable.'}); }
  let value;
  try { value = await readBody(request); } catch { return respond(400,{error:'Invalid request.'}); }
  if (!value || Array.isArray(value) || typeof value !== 'object' || Object.keys(value).length !== 1 || !allowed.has(value.directory)) return respond(400,{error:'Choose a listed directory.'});
  try { await env.REVIEW_FLAGS.put('pending:' + value.directory, 'pending'); }
  catch { return respond(503,{error:'Review requests are temporarily unavailable.'}); }
  return respond(202,{accepted:true});
}
export default {fetch(request, env) { return onRequest({request, env}); }};
