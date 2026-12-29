// Lookup is not configured. Do not inspect request bodies or capabilities.
export function onRequest() {
  return new Response(JSON.stringify({error:'Link results are not configured.'}), {
    status:503,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}
  });
}
