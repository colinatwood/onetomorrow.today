// Unwired prototype. Trusted server code must authorize creation, decide which
// public paths are eligible, atomically store the index mappings, and return ONLY
// the client object. Never log the result, URLs, raw capabilities or mappings.
// There is no persistence, endpoint, lookup, abuse protection or deployment here.
const ORIGIN='https://onetomorrow.today';
const TOKEN=/^[A-Za-z0-9_-]{43}$/;
const PATH=/^\/(?:[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*\/?)?$/;
function encode(bytes) {
  let binary='';
  for (const byte of bytes) binary+=String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
function checkCrypto(cryptoImpl) {
  if (!cryptoImpl || typeof cryptoImpl.getRandomValues !== 'function' || typeof cryptoImpl.subtle?.digest !== 'function') throw Error('Secure random source unavailable');
}
export async function capabilityIndex(cryptoImpl,kind,token) {
  checkCrypto(cryptoImpl);
  if (!['share','manage'].includes(kind) || typeof token !== 'string' || !TOKEN.test(token)) throw Error('Invalid capability');
  const input=new TextEncoder().encode('OneTomorrow/v1/'+kind+'/'+token);
  return encode(new Uint8Array(await cryptoImpl.subtle.digest('SHA-256',input)));
}
export async function prepareShareLinks({cryptoImpl,destination,isEligiblePath}) {
  checkCrypto(cryptoImpl);
  if (typeof destination !== 'string' || !PATH.test(destination) || typeof isEligiblePath !== 'function' || isEligiblePath(destination) !== true) throw Error('Ineligible destination');
  const randomToken=()=>encode(cryptoImpl.getRandomValues(new Uint8Array(32)));
  const share=randomToken(), manage=randomToken(), recordId=randomToken();
  if (new Set([share,manage,recordId]).size !== 3) throw Error('Capability generation failed');
  const [shareIndex,manageIndex]=await Promise.all([
    capabilityIndex(cryptoImpl,'share',share),capabilityIndex(cryptoImpl,'manage',manage)
  ]);
  return {
    client:{shareLink:ORIGIN+destination+'#ot-share='+share,managementLink:ORIGIN+'/link-reach#ot-manage='+manage},
    mapping:{recordId,shareIndex,manageIndex}
  };
}
