// Retired endpoint: never read or store submitted data.
export function onRequest() {
  return new Response("The reply form has been retired.", {status: 410, headers: {"content-type": "text/plain; charset=utf-8", "cache-control": "no-store"}});
}
