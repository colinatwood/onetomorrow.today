// Fail closed until an independently reviewed activity service is authorized.
// Never read the request, create a link, or initialize storage here.
export function onRequest() {
  return new Response(JSON.stringify({error:'Tracked share link creation is not configured.'}), {
    status:503,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'}
  });
}
