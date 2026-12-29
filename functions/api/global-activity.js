// Deliberately fail closed: no backing service, request-body access or counts.
export function onRequest() {
  return new Response(JSON.stringify({error:'Global activity counting is not configured.'}), {
    status:503,
    headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}
  });
}
