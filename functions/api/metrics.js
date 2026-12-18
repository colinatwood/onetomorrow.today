// Retired endpoint: accept old cached clients without reading or logging their payloads.
export function onRequestPost() {
  return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
}
