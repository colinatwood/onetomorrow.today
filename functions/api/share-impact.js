// Explicitly unavailable until an independently reviewed service exists.
// The request body is never read or stored by this endpoint.
export function onRequest() {
  return new Response(JSON.stringify({error:'Share counting is not configured.'}), {
    status:503, headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}
  });
}
