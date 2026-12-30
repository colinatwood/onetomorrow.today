(function(){
 'use strict';
 const country=document.getElementById('finderCountry'), status=document.getElementById('quickLookupStatus'), fallback=document.getElementById('quickLookupFallback');
 const routes=Array.from(document.querySelectorAll('[data-quick-country]'));
 if(!country||!status||!fallback||!routes.length)return;
 function render(){
  const selected=country.value;
  let count=0;
  for(const route of routes){const match=!!selected&&route.dataset.quickCountry===selected;route.hidden=!match;if(match)count++;}
  fallback.hidden=!selected||count>0;
  status.classList.toggle('sr-only',count>0);
  status.textContent=!selected?'Choose a country to show an official starting point.':count?'Use a listed starting point that covers your area.':'No verified local locator is listed yet.';
 }
 country.addEventListener('change',render);
 // Only enhance the list if the existing selector is usable; no-script/blocked fallback keeps raw official links.
 if(!country.disabled)render();
 // Preserve deep links to advanced sections, including custom composer and register.
 function revealHash(){
  if(!location.hash)return;
  let id;try{id=decodeURIComponent(location.hash.slice(1));}catch{return;}
  let target=document.getElementById(id);if(!target)return;
  for(let current=target;current;current=current.parentElement)if(current.tagName==='DETAILS')current.open=true;
 }
 window.addEventListener('hashchange',revealHash);revealHash();
 // Clear from the existing composer resets selection programmatically; refresh without new storage/network.
 document.getElementById('clearComposer')?.addEventListener('click',render);
})();
