// Public outreach is mailto or an office's own contact form only.
// Fail closed regardless of any leftover or mistakenly added service binding.
export function onRequest({request}) {
  const headers = {'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'};
  if (!['GET','POST'].includes(request.method)) return new Response(JSON.stringify({error:'Method not allowed.'}),{status:405,headers});
  return new Response(JSON.stringify({enabled:false,error:'Sending is not configured.'}),{status:503,headers});
}
