// Do not read the body if the review service has not been configured.
export function onRequest({request, env}) {
  const headers = {'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'};
  if (request.method !== 'POST') return new Response(JSON.stringify({error:'Method not allowed.'}),{status:405,headers});
  if (!env.DIRECTORY_REVIEW || typeof env.DIRECTORY_REVIEW.fetch !== 'function') return new Response(JSON.stringify({error:'Review requests are not configured.'}),{status:503,headers});
  return env.DIRECTORY_REVIEW.fetch(request);
}
