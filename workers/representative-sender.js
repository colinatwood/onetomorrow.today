// OneTomorrow direct send. Disabled until every required service and safeguard is configured.
// No application database, file, queue, analytics, or message logging is used here.
const noStore = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' };
const reply = (code, body) => new Response(JSON.stringify(body), {status: code, headers: noStore});
const address = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?$/;
function validEmail(value) {
  return typeof value === 'string' && value.length <= 254 && address.test(value) && !value.includes('..');
}
function settings(env) {
  if (env.MAIL_ENABLED !== 'true' || env.MAIL_PREVIEW_OFF_ACK !== 'true' || !env.EMAIL || !env.SEND_LIMITER || !env.TURNSTILE_SITE_KEY || !env.TURNSTILE_SECRET || !env.SITE_ORIGIN || !validEmail(env.MAIL_FROM) || !env.MAIL_RECIPIENTS) return null;
  let origin;
  try {
    origin = new URL(env.SITE_ORIGIN);
    if (origin.protocol !== 'https:' || origin.origin !== env.SITE_ORIGIN || origin.username || origin.password) return null;
  } catch { return null; }
  const recipients = env.MAIL_RECIPIENTS.split(',').map(v => v.trim().toLowerCase()).filter(Boolean);
  if (!recipients.length || recipients.some(v => !validEmail(v))) return null;
  return {origin, recipients};
}
async function readLimited(request, max) {
  if (Number(request.headers.get('content-length') || 0) > max) throw Error('too large');
  if (!request.body) throw Error('missing body');
  const reader = request.body.getReader();
  let total = 0;
  const chunks = [];
  try {
    while (true) {
      const {done,value} = await reader.read();
      if (done) break;
      total += value.length;
      if (total > max) { await reader.cancel(); throw Error('too large'); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const part of chunks) { bytes.set(part, offset); offset += part.length; }
  return JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(bytes));
}
async function onRequestGet({request,env}) {
  const config = settings(env);
  if (!config || new URL(request.url).origin !== config.origin.origin) return reply(503, {enabled:false});
  return reply(200, {enabled:true, siteKey:env.TURNSTILE_SITE_KEY, recipients:config.recipients});
}
async function onRequestPost({request,env}) {
  const config = settings(env);
  if (!config) return reply(503, {error:'Sending is not configured.'});
  if (request.headers.get('origin') !== config.origin.origin || new URL(request.url).origin !== config.origin.origin) return reply(403, {error:'Request origin not allowed.'});
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type') || '')) return reply(415, {error:'JSON required.'});
  const ip = request.headers.get('cf-connecting-ip');
  if (!ip || ip.length > 64) return reply(403, {error:'Verification unavailable.'});
  try {
    const result = await env.SEND_LIMITER.limit({key:ip});
    if (!result.success) return reply(429, {error:'Please try again later.'});
  } catch { return reply(503, {error:'Sending is temporarily unavailable.'}); }
  let data;
  try { data = await readLimited(request, 16000); } catch { return reply(400, {error:'Invalid request.'}); }
  if (!data || typeof data !== 'object' || Array.isArray(data) || !validEmail(data.to) || !validEmail(data.replyTo) ||
      !config.recipients.includes(data.to.toLowerCase()) ||
      typeof data.subject !== 'string' || !data.subject.trim() || data.subject.length > 180 || /[\r\n\x00-\x1f\x7f]/.test(data.subject) ||
      typeof data.message !== 'string' || !data.message.trim() || data.message.length > 6000 || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(data.message) ||
      typeof data.token !== 'string' || !data.token || data.token.length > 2048) return reply(400, {error:'Check the fields and approved recipient.'});
  let verified;
  try {
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method:'POST', headers:{'content-type':'application/json'},
      body:JSON.stringify({secret:env.TURNSTILE_SECRET,response:data.token})
    });
    if (!response.ok) throw Error('verification unavailable');
    verified = await response.json();
  } catch { return reply(503, {error:'Verification is temporarily unavailable.'}); }
  if (!verified.success || verified.hostname !== config.origin.hostname || verified.action !== 'representative_send') return reply(403, {error:'Verification failed. Please try again.'});
  try {
    const result = await env.EMAIL.send({
      to:data.to, from:env.MAIL_FROM, replyTo:data.replyTo,
      subject:data.subject.trim(),
      text:data.message.trim() + '\n\n---\nSent via OneTomorrow.Today. The reply address was supplied by the visitor and has not been independently verified.'
    });
    // The reference is returned once to the visitor, never logged or stored by this application.
    const reference = result && typeof result.messageId === 'string' && /^[A-Za-z0-9._@:+/-]{1,255}$/.test(result.messageId) ? result.messageId : null;
    return reply(202, {accepted:true, message:'Accepted by the sending service. Delivery is not guaranteed.', reference});
  } catch { return reply(502, {error:'The sending service could not confirm acceptance. Check before retrying.'}); }
}
export function onRequest({request,env}) {
  if (request.method === 'GET') return onRequestGet({request,env});
  if (request.method === 'POST') return onRequestPost({request,env});
  return reply(405,{error:'Method not allowed.'});
}

// Pages forwards to this Worker through a service binding.
export default { fetch(request, env) { return onRequest({request, env}); } };
