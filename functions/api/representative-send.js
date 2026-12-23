// Pages proxy. No body is read when the Worker service binding is absent.
export function onRequest({request,env}) {
  const headers = {'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'};
  if (!['GET','POST'].includes(request.method)) return new Response(JSON.stringify({error:'Method not allowed.'}),{status:405,headers});
  if (!env.REPRESENTATIVE_SENDER || typeof env.REPRESENTATIVE_SENDER.fetch !== 'function') {
    return new Response(JSON.stringify({enabled:false,error:'Sending is not configured.'}),{status:503,headers});
  }
  return env.REPRESENTATIVE_SENDER.fetch(request);
}
